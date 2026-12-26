/* Os motores entram PRIMEIRO, pela mesma porta do modelo (ver o topo de modelo.js). */
import { motorDe } from "./motores/index";
import { metade } from "./motores/afty";
import {
  PAPEL, combatenteDe, estadoDoCombatente, comEstado, ehDono, normalizarAutor, idNovo, campoDoEstado, mesmaPessoa,
  PILHA_DO_MESTRE_MAX, normalizarPilhaDoMestre,
} from "./modelo";
import { LOG_TIPOS, LOG_MAX, ENCONTRO_STATUS, LADO } from "./afty-encontro";
import { LOG_MAX as LOG_MAX_SESSAO } from "../ficha/ficha-sessao";
import { APLICADOR_PROPRIO } from "../ficha/ficha-uso-estado";
import { aplicarEfeitoEmAliado } from "../ficha/efeito-em-aliado";

/**
 * ============================================================
 * TODA MUDANÇA É UMA OPERAÇÃO (Encontro Unificado, etapa 3, 2026-11-17)
 * ============================================================
 * Uma operação é JSON puro, do jeito que a Sala grava no banco (etapa 7a) e que a
 * automação da Fase 2 vai pedir:
 *
 *   { id, versao, tipo, autor { conta, papel, combatente }, alvo, entrada,
 *     delta: [{ caminho, antes, depois, soma? }], quando,
 *     grupo?, registros?, pedido? { estado, por?, em? }, desfaz? }
 *
 *   tipo       dano, danoMetade, cura, gastarPe, recuperarPe, descansar, alma,
 *              condicao (os verbos tipados), sessao (a genérica) ou desfazer
 *   entrada    a INTENÇÃO, com a rolagem já feita: `{ valor, rolagem?, modo? }`.
 *              A rolagem viaja como resultado e nunca é rolada de novo.
 *   delta      a diferença ESTRUTURAL que a operação faz no estado do alvo, só
 *              nos caminhos tocados. Cada mudança traz o `antes` e o `depois`
 *              daquele caminho (o plano os chamava de antes e depois da
 *              operação, e eles moram aqui dentro porque uma mudança sem o valor
 *              de antes não se desfaz). Chave que some é `AUSENTE`, porque o JSON
 *              apaga `undefined`.
 *   registros  as entradas novas do registro próprio do estado (a rolagem que a
 *              Ficha anotou), que acompanham a operação e não se desfazem.
 *
 * O DUAS FASES. `prepararOperacao` roda FORA do redutor, onde o derivado existe:
 * ele chama o verbo do motor uma vez e mede o delta. `aplicarOperacao` roda no
 * redutor e é um remendo puro, com pré-condição: cada caminho precisa estar com o
 * `antes` da operação, senão nada é aplicado. É a conferência do PATCH_SESSOES,
 * agora por VALOR e não por referência, para valer depois do JSON e entre
 * aparelhos.
 *
 * O PEDIDO. Jogador mexendo no que não é dele gera um pedido pendente (a
 * intenção, sem delta), que o dono do alvo ou o Mestre aceita. O delta é medido
 * no ACEITE, contra o estado daquela hora. Com Aceitar Sozinho ligado no
 * Encontro, o pedido nasce aceito, menos o que espera o Mestre (`esperaOMestre`).
 *
 * O HISTÓRICO. O que OUTRA pessoa fez num combatente fica em `historico` no
 * estado dele (teto de 500, a mais antiga sai, autor 2026-11-17), separado do
 * `log` da Ficha (teto de 50). Sem Sala, quem decide "outra pessoa" é o papel:
 * o personagem é do jogador e a criatura é do Mestre ("Personagem por Papel").
 * Virada de turno e de rodada nunca entram. O que o Mestre faz no que é dele vai
 * para a PILHA DO MESTRE, no Encontro (rework, etapa 2, ver `comPilhaDoMestre`).
 *
 * O DESFAZER é uma operação nova (`desfaz: id`), nunca uma remoção: o registro
 * da Sala é só de acréscimo. Ele é RELATIVO NOS NÚMEROS (autor, 2026-11-17):
 * Vida, PE, Alma e as cascas voltam pelo delta mesmo com mudança no meio, desde
 * que caibam entre 0 e o máximo. O resto só volta se ainda estiver como a
 * operação deixou, e qualquer caminho que não fecha cancela o Desfazer inteiro,
 * com aviso de qual foi.
 *
 * Guia completo: docs/afty-encontros.md.
 * ============================================================
 */

export const VERSAO_OPERACAO = 1;
export const HISTORICO_MAX = 500;

export const TIPO_OPERACAO = {
  DANO: "dano",
  DANO_METADE: "danoMetade",
  CURA: "cura",
  GASTAR_PE: "gastarPe",
  RECUPERAR_PE: "recuperarPe",
  DESCANSAR: "descansar",
  ALMA: "alma",
  CONDICAO: "condicao",
  /* Perda de Vida (T-46, 2026-12-21, decisão do autor): operação própria, porque ela não passa por RD nem resistência
     (Livro p.316) e o Registro precisa dizer que não foi dano. */
  PERDA_DE_VIDA: "perdaDeVida",
  SESSAO: "sessao",
  DESFAZER: "desfazer",
};
const T = TIPO_OPERACAO;

export const ROTULO_OPERACAO = {
  dano: "Dano",
  danoMetade: "Dano pela Metade",
  cura: "Cura",
  gastarPe: "Gastar PE",
  recuperarPe: "Recuperar PE",
  descansar: "Descansar",
  alma: "Alma",
  condicao: "Condições",
  perdaDeVida: "Perda de Vida",
  sessao: "Mudança na Ficha",
  desfazer: "Desfazer",
};

const TIPADAS = [T.DANO, T.DANO_METADE, T.CURA, T.GASTAR_PE, T.RECUPERAR_PE, T.DESCANSAR, T.ALMA, T.CONDICAO, T.PERDA_DE_VIDA];

/** As ações em grupo, as seis que vieram da Mesa do Mestre. Cada uma vira UMA operação por alvo. */
export const ACOES_DE_GRUPO = [T.DANO, T.DANO_METADE, T.CURA, T.GASTAR_PE, T.RECUPERAR_PE, T.DESCANSAR];

/* Verbo que, sem o derivado, faria a coisa errada calado: a Cura e o Recuperar PE não têm teto, o Descansar não
   tem até onde encher e a Alma do jogador desceria como a da criatura. */
const PRECISA_DERIVADO = new Set([T.CURA, T.RECUPERAR_PE, T.DESCANSAR, T.ALMA]);

export const ESTADO_PEDIDO = { PENDENTE: "pendente", ACEITO: "aceito", RECUSADO: "recusado" };

/** Quem aceita sozinho um pedido quando o Encontro liga Aceitar Sozinho. */
export const AUTOR_SISTEMA = Object.freeze({ conta: null, papel: PAPEL.SISTEMA, combatente: null });

/* ============================================================ */
/* VALORES, CAMINHOS E A DIFERENÇA ESTRUTURAL                    */
/* ============================================================ */

/** A marca de "esta chave não existe". Sobrevive ao JSON, ao contrário de `undefined`. */
export const AUSENTE = Object.freeze({ $ausente: true });

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const ehAusente = (v) => ehObjeto(v) && v.$ausente === true && Object.keys(v).length === 1;

/* Texto estável (chaves em ordem) para comparar por valor: duas sessões iguais montadas por caminhos diferentes têm as
   chaves em ordem diferente, e o `JSON.stringify` cru as daria como diferentes. */
function estavel(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(estavel).join(",")}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort()
    .map((k) => `${JSON.stringify(k)}:${estavel(v[k])}`).join(",")}}`;
}

/** Os dois valores são o mesmo, por valor (com `AUSENTE` igual a `AUSENTE`). */
export const mesmoValor = (a, b) => a === b || estavel(a) === estavel(b);

/* ============================================================ */
/* A MARCA DO TURNO NÃO TRAVA A CONFERÊNCIA (etapa 5)            */
/* ============================================================ */
/*
 * A marca `aguardaFimDoTurno` (ver ficha-uso-estado.js) sai sozinha no fim do turno de quem aplicou. Se a conferência a
 * levasse em conta, a operação deixaria de se desfazer logo depois desse fim de turno, sem nada de jogo ter mudado (autor,
 * 2026-11-17, "Ignorar a Marca"). Só a marca é ignorada: a rodada que DESCE ainda fecha o Desfazer, como fechava na virada.
 */
const MARCA_DO_TURNO = "aguardaFimDoTurno";

function estavelSemMarca(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(estavelSemMarca).join(",")}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined && k !== MARCA_DO_TURNO).sort()
    .map((k) => `${JSON.stringify(k)}:${estavelSemMarca(v[k])}`).join(",")}}`;
}

/** A conferência de um caminho: igual por valor sem olhar a marca do turno. O próprio caminho da marca nunca conflita. */
const confereCaminho = (caminho, atual, esperado) => caminho[caminho.length - 1] === MARCA_DO_TURNO
  || atual === esperado || estavelSemMarca(atual) === estavelSemMarca(esperado);

/**
 * O valor que o Desfazer devolve, com a marca do turno tirada de toda entrada que JÁ a perdeu no estado de agora (casadas
 * pelo `id` nas listas e pela chave nos objetos). Sem isto, desfazer a segunda de duas aplicações do mesmo turno devolveria a
 * primeira com a marca, e ela pularia mais um fim de turno.
 */
export function semMarcasConsumidas(restaurado, atual) {
  if (Array.isArray(restaurado)) {
    const porId = new Map((Array.isArray(atual) ? atual : []).filter((x) => ehObjeto(x) && x.id != null).map((x) => [x.id, x]));
    return restaurado.map((x) => (ehObjeto(x) && x.id != null && porId.has(x.id) ? semMarcasConsumidas(x, porId.get(x.id)) : x));
  }
  if (!ehObjeto(restaurado) || !ehObjeto(atual) || ehAusente(restaurado)) return restaurado;
  const out = {};
  for (const [k, v] of Object.entries(restaurado)) {
    if (k === MARCA_DO_TURNO && v === true && !atual[MARCA_DO_TURNO]) continue;
    out[k] = Object.hasOwn(atual, k) ? semMarcasConsumidas(v, atual[k]) : v;
  }
  return out;
}

/** O valor num caminho, ou `AUSENTE`. */
export function valorEm(obj, caminho) {
  if (caminho[0] === "log" && caminho.length === 2) {
    return obj?.log?.find((linha) => linha?.id === caminho[1]) ?? AUSENTE;
  }
  let o = obj;
  for (const k of caminho) {
    if (!ehObjeto(o) || !Object.hasOwn(o, k) || o[k] === undefined) return AUSENTE;
    o = o[k];
  }
  return o;
}

/** O objeto com o valor posto no caminho (sem mexer no original). `AUSENTE` apaga a chave. */
function comValor(obj, caminho, valor) {
  const [k, ...resto] = caminho;
  if (k === "log" && resto.length === 1) {
    return Array.isArray(obj?.log) ? { ...obj, log: obj.log.map((linha) => linha?.id === resto[0] ? valor : linha) } : obj;
  }
  const base = ehObjeto(obj) ? obj : {};
  if (!resto.length) {
    if (!ehAusente(valor)) return { ...base, [k]: valor };
    if (!Object.hasOwn(base, k)) return base;
    const { [k]: _fora, ...sem } = base;
    return sem;
  }
  return { ...base, [k]: comValor(base[k], resto, valor) };
}

const mudanca = (caminho, antes, depois) => ({
  caminho,
  antes,
  depois,
  ...(typeof antes === "number" && typeof depois === "number" ? { soma: depois - antes } : {}),
});

/**
 * A diferença estrutural entre dois estados, só nos caminhos que mudaram.
 *
 * `regras` vem do motor: `ignorados` nunca entram (o registro próprio, o
 * histórico, o carimbo de gravação), e em `porChave` o diff desce um nível (as
 * cascas por fonte, os usos por habilidade). Listas e o resto são comparados
 * INTEIROS: um diff por índice de lista quebra no Desfazer assim que outro item
 * entra ou sai.
 *
 * A ordem das mudanças é a das chaves do estado NOVO (depois as que só existiam
 * antes): aplicar o delta devolve o objeto com as chaves na ordem que o verbo
 * deixou, e o texto gravado não muda à toa.
 */
const chavesEmOrdem = (antes, depois) => [...new Set([...Object.keys(depois ?? {}), ...Object.keys(antes ?? {})])];

export function diferencaEstrutural(antes, depois, regras = {}) {
  const porChave = new Set(regras.porChave ?? []);
  const ignorados = new Set(regras.ignorados ?? []);
  const delta = [];
  if (regras.registroPorId && antes?.log !== depois?.log) {
    const linhas = new Map((antes?.log ?? []).filter((linha) => linha?.id).map((linha) => [linha.id, linha]));
    for (const linha of depois?.log ?? []) {
      const anterior = linhas.get(linha?.id);
      if (anterior && !mesmoValor(anterior, linha)) delta.push(mudanca(["log", linha.id], anterior, linha));
    }
  }
  for (const k of chavesEmOrdem(antes, depois)) {
    if (ignorados.has(k)) continue;
    const a = valorEm(antes, [k]);
    const d = valorEm(depois, [k]);
    if (mesmoValor(a, d)) continue;
    if (porChave.has(k) && ehObjeto(a) && !ehAusente(a) && ehObjeto(d) && !ehAusente(d)) {
      for (const s of chavesEmOrdem(a, d)) {
        const sa = valorEm(a, [s]);
        const sd = valorEm(d, [s]);
        if (!mesmoValor(sa, sd)) delta.push(mudanca([k, s], sa, sd));
      }
    } else {
      delta.push(mudanca([k], a, d));
    }
  }
  return delta;
}

/**
 * Aplica um delta num estado. Com `conferir` (o padrão), cada caminho precisa
 * estar com o `antes`, e qualquer um que não esteja devolve o estado como estava
 * e a lista de conflitos. Nunca aplica pela metade.
 */
export function aplicarDelta(estado, delta, { conferir = true } = {}) {
  if (conferir) {
    const conflitos = delta
      .filter((m) => !confereCaminho(m.caminho, valorEm(estado, m.caminho), m.antes))
      .map((m) => ({ caminho: m.caminho, motivo: "mudou" }));
    if (conflitos.length) return { estado, conflitos };
  }
  let out = estado;
  for (const m of delta) out = comValor(out, m.caminho, m.depois);
  return { estado: out, conflitos: [] };
}

/* As entradas que o verbo pôs no registro próprio. A Ficha anota a rolagem no `log`, sempre no COMEÇO. A 2.5.2 anota no
   `combatLog` pelo FIM e corta com `slice(-50)`: o motor diz isso em `registroNoFim` (etapa 4). */
function novasEntradas(antes, depois, motor) {
  if (!Array.isArray(depois) || !depois.length) return [];
  const a = Array.isArray(antes) ? antes : [];
  if (!a.length) return depois.slice();
  if (motor.registroPorId) {
    const ids = new Set(a.map((linha) => linha?.id).filter(Boolean));
    return depois.filter((linha) => linha?.id ? !ids.has(linha.id) : !a.some((anterior) => mesmoValor(anterior, linha)));
  }
  if (motor.registroNoFim) {
    const ultima = a[a.length - 1];
    let i = depois.lastIndexOf(ultima);
    if (i === -1) for (let j = depois.length - 1; j >= 0; j--) if (mesmoValor(depois[j], ultima)) { i = j; break; }
    return i >= 0 ? depois.slice(i + 1) : [];
  }
  let i = depois.indexOf(a[0]);
  if (i === -1) i = depois.findIndex((e) => mesmoValor(e, a[0]));
  return i > 0 ? depois.slice(0, i) : [];
}

const comRegistros = (estado, registros, motor) => {
  const atuais = Array.isArray(estado[motor.campoDoRegistro]) ? estado[motor.campoDoRegistro] : [];
  return {
    ...estado,
    [motor.campoDoRegistro]: motor.registroNoFim
      ? [...atuais, ...registros].slice(-LOG_MAX_SESSAO)
      : [...registros, ...atuais].slice(0, LOG_MAX_SESSAO),
  };
};

/* ============================================================ */
/* HISTÓRICO                                                     */
/* ============================================================ */

/** O histórico de um estado, da entrada mais nova para a mais antiga. */
export const historicoDe = (estado) => (Array.isArray(estado?.historico) ? estado.historico : []);

/** Sanea o histórico lido do armazenamento: só entradas com id, no teto. */
export const normalizarHistorico = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((e) => ehObjeto(e) && typeof e.id === "string" && e.id && Array.isArray(e.delta))
  .slice(0, HISTORICO_MAX);

/** Entra no histórico do alvo o que OUTRA pessoa fez. O marcador sem Vida não tem estado. */
export const entraNoHistorico = (op, combatente) =>
  !!combatente && !!campoDoEstado(combatente) && !ehDono(op?.autor, combatente);

/* ---------- a lista do Encontro e o Limpar Histórico (2026-11-27) ---------- */

/*
 * O Limpar Histórico esvazia a LISTA do Mestre neste Encontro e não apaga entrada nenhuma. O histórico mora no estado do
 * combatente, e o do personagem ligado é a sessão da ficha, que vale em outros Encontros e no Histórico do jogador na Sala.
 * Apagar também não ficaria: `historico` está fora do delta, e o `reaplicarSobre` só acrescenta entradas. Por isso o
 * Encontro guarda os ids tirados (`historicoLimpo`), e o combate não muda. O Desfazer segue achando a entrada pelo dado
 * (`prepararDesfazer`), só não há mais o botão dela na lista do Mestre. A pilha do Mestre não entra, porque não é listada.
 * A marca é por id, e não por hora: o pedido aceito depois guarda a hora de quando foi pedido, e a Sala junta relógios de
 * vários aparelhos.
 */
export const HISTORICO_LIMPO_MAX = 2000;

/** O que a lista do Encontro mostra: o histórico de cada combatente (com ele junto), do mais novo para o mais antigo, sem o limpo. */
export function historicoDoEncontro(mundo) {
  const limpo = new Set(mundo?.encontro?.historicoLimpo ?? []);
  const lista = [];
  for (const c of mundo?.encontro?.combatentes ?? []) {
    for (const e of historicoDe(estadoDoCombatente(c, mundo.sessoes))) if (!limpo.has(e.id)) lista.push({ ...e, combatente: c });
  }
  return lista.sort((a, b) => (b.quando ?? 0) - (a.quando ?? 0));
}

/**
 * O mundo com a lista vazia. O que estava à vista entra sempre. O teto corta só ids antigos, que são lembrados para o caso
 * de a sessão de alguém não estar carregada agora, ou de o personagem sair e voltar. Lista já vazia devolve o MESMO mundo.
 */
export function limparHistorico(mundo) {
  const aVista = historicoDoEncontro(mundo).map((e) => e.id);
  if (!aVista.length) return mundo;
  const ids = [...new Set([...aVista, ...(mundo.encontro.historicoLimpo ?? [])])]
    .slice(0, Math.max(aVista.length, HISTORICO_LIMPO_MAX));
  return { ...mundo, encontro: { ...mundo.encontro, historicoLimpo: ids } };
}

/* ---------- a pilha do Mestre (rework, etapa 2, "Desfazer do Mestre") ---------- */
/*
 * O histórico guarda o que OUTRA pessoa fez, e por isso o Mestre não desfazia o próprio erro na criatura dele (no Encontro local
 * ele é o dono de toda criatura). A pilha guarda as operações do Mestre que NÃO entraram num histórico, e só elas: a que ele faz no
 * personagem de um jogador já entra no histórico do personagem. Uma operação mora num lugar só, então se desfaz uma vez só. O
 * Desfazer é o mesmo (`prepararDesfazer`), relativo nos números. A pilha mora no Encontro (`modelo.js`, `PILHA_DO_MESTRE_MAX`).
 */

export const pilhaDoMestreDe = (encontro) => normalizarPilhaDoMestre(encontro?.pilhaDoMestre);

export const entraNaPilhaDoMestre = (op, combatente) =>
  !!combatente && !!campoDoEstado(combatente) && op?.tipo !== T.DESFAZER
  && normalizarAutor(op?.autor).papel === PAPEL.MESTRE && !entraNoHistorico(op, combatente);

/* O Encontro depois de uma operação aplicada: ela entra na pilha, ou o Desfazer dela marca a entrada como desfeita. */
function comPilhaDoMestre(encontro, op, combatente) {
  const pilha = pilhaDoMestreDe(encontro);
  if (op.tipo === T.DESFAZER && op.desfaz) {
    if (!pilha.some((e) => e.id === op.desfaz)) return encontro;
    const marca = { operacaoId: op.id, por: op.autor, em: op.quando };
    return { ...encontro, pilhaDoMestre: pilha.map((e) => (e.id === op.desfaz ? { ...e, desfeita: marca } : e)) };
  }
  if (!entraNaPilhaDoMestre(op, combatente)) return encontro;
  return { ...encontro, pilhaDoMestre: [entradaDoHistorico(op), ...pilha.filter((e) => e.id !== op.id)].slice(0, PILHA_DO_MESTRE_MAX) };
}

const entradaDoHistorico = (op) => {
  const { registros: _registros, ...resto } = op;
  return resto;
};

const comHistorico = (estado, entrada) => ({
  ...estado,
  historico: [entrada, ...historicoDe(estado)].slice(0, HISTORICO_MAX),
});

const marcarDesfeita = (estado, id, marca) => {
  const lista = historicoDe(estado);
  if (!lista.some((e) => e.id === id)) return estado;
  return { ...estado, historico: lista.map((e) => (e.id === id ? { ...e, desfeita: marca } : e)) };
};

/* ============================================================ */
/* A OPERAÇÃO                                                    */
/* ============================================================ */

const inteiroPositivo = (v) => Math.max(0, Math.trunc(Number(v) || 0));

/* A entrada viaja no JSON: o que não é dado (uma função) fica de fora. */
const entradaSerializavel = (entrada) => (ehObjeto(entrada) ? JSON.parse(JSON.stringify(entrada)) : {});

function montarOperacao({ id, tipo, autor, alvo, entrada, delta, quando, grupo, registros, pedido, desfaz }) {
  return {
    id,
    versao: VERSAO_OPERACAO,
    tipo,
    autor: normalizarAutor(autor),
    alvo,
    entrada: entradaSerializavel(entrada),
    delta,
    quando,
    ...(grupo ? { grupo } : {}),
    ...(registros?.length ? { registros } : {}),
    ...(pedido ? { pedido } : {}),
    ...(desfaz ? { desfaz } : {}),
  };
}

function aplicarVerbo(motor, tipo, base, d, entrada, id = null) {
  const v = entrada.valor;
  switch (tipo) {
    // O id da operação vira a marca dela na ficha (o `opId` do CL1), e repetir a mesma operação não aplica duas vezes.
    case T.PERDA_DE_VIDA: return motor.perdaDeVida(base, d, v, { opId: id });
    // `tipoDano` e `ignoraRD` (P6 do Conjurador): o motor Afty abate a RD do alvo no Eclesiastes. A metade vem antes da RD.
    case T.DANO: return motor.aplicarDano(base, d, v, {
      ataqueId: entrada.ataqueId ?? null, tipoDano: entrada.tipoDano ?? null, ignoraRD: entrada.ignoraRD ?? 0,
    });
    case T.DANO_METADE: return motor.aplicarDano(base, d, metade(v), {
      tipoDano: entrada.tipoDano ?? null, ignoraRD: entrada.ignoraRD ?? 0,
    });
    case T.CURA: return motor.aplicarCura(base, d, v, { externa: !!entrada.externa });
    case T.GASTAR_PE: return motor.gastarPe(base, d, v);
    case T.RECUPERAR_PE: return motor.recuperarPe(base, d, v);
    // `descanso` é "curto" ou "longo" (Eclesiastes). Não pode se chamar `tipo`, que é o verbo da operação.
    case T.DESCANSAR: return motor.descansar(base, d, { marioneteId: entrada.marioneteId ?? null, descanso: entrada.descanso });
    case T.ALMA: return motor.alma(base, d, { modo: entrada.modo, valor: v });
    case T.CONDICAO: return motor.condicao(base, d, { modo: entrada.modo, condicao: entrada.condicao, condicoes: entrada.condicoes });
    default: return base;
  }
}

/**
 * QUEM APLICOU (etapa 5, 2026-11-17). A duração em rodadas desce no fim do turno de quem a aplicou, e a operação é o
 * único ponto por onde um combatente põe Efeito, condição ou uso em outro: aqui as entradas com rodadas que NASCERAM no alvo
 * ganham o `aplicadorId` (quando quem aplicou não é o próprio alvo) e a marca do turno (quando entraram no turno de quem
 * aplicou, que só começa a descer no turno seguinte dele). Quem aplicou é `entrada.aplicadorId` (a tela escolhe), senão o
 * `autor.combatente`, senão o próprio alvo (o Mestre sem combatente, autor: "Do Alvo, Salvo Escolha").
 */
function comAplicador(mundo, c, antes, depois, aplicadorId) {
  const m = motorDe(c);
  if (typeof m?.marcarAplicador !== "function") return depois;
  const deFora = typeof aplicadorId === "string" && !!aplicadorId && aplicadorId !== c.id && aplicadorId !== APLICADOR_PROPRIO;
  const quem = deFora ? aplicadorId : c.id;
  const e = mundo?.encontro;
  const noTurno = e?.status === ENCONTRO_STATUS.ATIVO && !!e.ativoId && e.ativoId === quem;
  return m.marcarAplicador(antes, depois, { aplicadorId: deFora ? aplicadorId : APLICADOR_PROPRIO, noTurno });
}

/* O motor que ainda não tem um verbo vira erro de tela, e não exceção solta. */
const comMotor = (fn) => {
  try { return fn(); } catch (e) {
    if (e?.name === "MotorPendente") return { erro: e.message, motorPendente: true };
    throw e;
  }
};

/**
 * Mede uma operação: roda o verbo do motor no estado ATUAL do alvo e devolve a
 * operação com o delta. Roda FORA do redutor, porque precisa do derivado.
 *
 * `intencao`: `{ tipo, alvo, autor, entrada, grupo?, id?, quando? }`. Na
 * operação genérica (`tipo: "sessao"`), `passo` é a função que a Ficha G2
 * embutida manda pelo `onSessao`.
 *
 * `ctx`: `{ derivados, gerarId, agora }`. Devolve `{ operacao }` ou `{ erro }`.
 * Mudança nenhuma não vira operação (`erro: "Nada Mudou"`).
 */
export function prepararOperacao(mundo, intencao, ctx = {}) {
  const { derivados = {}, gerarId = idNovo, agora = Date.now } = ctx;
  const tipo = intencao?.tipo;
  if (!TIPADAS.includes(tipo) && tipo !== T.SESSAO) return { erro: "Operação Desconhecida" };
  const c = combatenteDe(mundo?.encontro, intencao.alvo);
  if (!c) return { erro: "Combatente Ausente" };
  const motor = motorDe(c);
  if (!motor) return { erro: "Combatente sem Ficha" };
  const estado = estadoDoCombatente(c, mundo.sessoes);
  if (!estado) return { erro: "Ficha Ausente" };
  const d = derivados[c.id] ?? null;
  if ((PRECISA_DERIVADO.has(tipo) || motor.sempreDerivado) && !d) return { erro: "Ficha sem Cálculo" };
  const pedida = ehObjeto(intencao.entrada) ? intencao.entrada : {};
  // `rdAbatida` e `calculo` são desta medição, nunca da intenção.
  const { rdAbatida: _medidaAntiga, calculo: _calculoAntigo, ...limpa } = pedida;
  const id = intencao.id ?? gerarId("op");
  if ((tipo === T.DANO || tipo === T.DANO_METADE) && ehObjeto(limpa.recebido) && typeof motor.aplicarDanoRecebido === "function") {
    return medirDanoRecebido(mundo, c, motor, estado, d, { ...intencao, tipo, id, entrada: limpa }, agora);
  }
  const ehDano = tipo === T.DANO || tipo === T.DANO_METADE;
  // Com o tipo do dano, a RD sai do derivado: sem ele o dano entraria cru, calado.
  if (ehDano && limpa.tipoDano && motor.rdDoDano && !d) return { erro: "Ficha sem Cálculo" };
  const rd = ehDano ? motor.rdDoDano?.(d, limpa) ?? null : null;
  const bruto = tipo === T.DANO_METADE ? metade(limpa.valor) : inteiroPositivo(limpa.valor);
  const entrada = rd ? { ...limpa, rdAbatida: { ...rd, final: Math.max(0, bruto - rd.aplicada) } } : limpa;
  if (tipo === T.SESSAO && typeof intencao.passo !== "function") return { erro: "Operação Desconhecida" };
  return comMotor(() => {
    const base = motor.aparar(estado, d);
    const aparado = motor.aparar(tipo === T.SESSAO ? intencao.passo(base) : aplicarVerbo(motor, tipo, base, d, entrada, id), d);
    const depois = comAplicador(mundo, c, estado, aparado, entrada.aplicadorId ?? normalizarAutor(intencao.autor).combatente ?? null);
    const delta = diferencaEstrutural(estado, depois, motor);
    const registros = novasEntradas(estado[motor.campoDoRegistro], depois[motor.campoDoRegistro], motor);
    if (!delta.length) return { erro: rd && bruto > 0 && !entrada.rdAbatida.final ? "Dano Anulado pela RD" : "Nada Mudou", semMudanca: true };
    return {
      operacao: montarOperacao({
        id,
        tipo,
        autor: intencao.autor,
        alvo: c.id,
        entrada,
        delta,
        quando: intencao.quando ?? agora(),
        grupo: intencao.grupo,
        registros,
      }),
    };
  });
}

/* Os campos da entrada completa do CL1 que a operação aceita (`aplicaDanoRecebido`). O resto da intenção não entra na conta. */
const CAMPOS_DO_RECEBIDO = ["total", "tipo", "tr", "desempate", "rdIgnorada", "ataqueId", "acertou", "durao", "fonte", "concentracao",
  "fenomenoAdaptado", "morteDireta", "reducaoReacao", "ataque", "removeResistencia", "ignoraImunidade"];

/**
 * O DANO PELA ENTRADA COMPLETA DA FICHA (T-46, 2026-12-21, decisão do autor). Com `entrada.recebido` (a entrada CRUA do CL1:
 * `{ total, tipo, tr, desempate, rdIgnorada, ataqueId, acertou, durao, fonte, concentracao, ataque? }`) e um motor que tem
 * `aplicarDanoRecebido` (o Afty), o dano passa UMA vez pela ficha do alvo: Imunidade, metade do TR, Resistência,
 * Vulnerabilidade e RD do tipo, Durão (que cobra PE), a proteção do primeiro acerto, o teste de Concentração, o gatilho da
 * Fúria, a Sequência de Ataques (com `recebido.ataque`) e a marca do id da operação na ficha. Nada disso é refeito aqui.
 *
 * DANO PELA METADE CONTINUA DANO (autor, 2026-12-21): a operação gravada é `dano`, a metade entra como o sucesso do TR ANTES das
 * defesas (Livro p.309 e p.365) e `entrada.metade: true` faz o Registro dizer Dano pela Metade, no aparelho e na Sala.
 *
 * A operação medida grava em `entrada.valor` o que entrou na Vida (`calculo.final`, o número que o Registro e a projeção
 * pública da Sala leem) e em `entrada.calculo` a base e os passos da conta. O pedido guarda só a intenção e é medido no aceite.
 */
function medirDanoRecebido(mundo, c, motor, estado, d, intencao, agora) {
  if (!d) return { erro: "Ficha sem Cálculo" };
  const { entrada, id } = intencao;
  const recebido = {};
  for (const k of CAMPOS_DO_RECEBIDO) if (entrada.recebido[k] !== undefined) recebido[k] = entrada.recebido[k];
  if (!Number.isFinite(Number(recebido.total))) recebido.total = inteiroPositivo(entrada.valor);
  const metadeDoTr = intencao.tipo === T.DANO_METADE || entrada.metade === true;
  if (metadeDoTr && !recebido.tr) recebido.tr = { resultado: "sucesso", efeito: "metade" };
  return comMotor(() => {
    const base = motor.aparar(estado, d);
    const r = motor.aplicarDanoRecebido(base, d, recebido, { opId: id });
    if (!r?.aplicado) return { erro: r?.erro ?? (r?.repetida ? "Já Aplicada" : "Nada Mudou"), ...(r?.repetida ? { semMudanca: true, repetida: true } : {}) };
    const calculo = r.calculo ?? { base: recebido.total, final: recebido.total, passos: [] };
    const aparado = motor.aparar(r.sessao, d);
    const depois = comAplicador(mundo, c, estado, aparado, entrada.aplicadorId ?? normalizarAutor(intencao.autor).combatente ?? null);
    const delta = diferencaEstrutural(estado, depois, motor);
    const registros = novasEntradas(estado[motor.campoDoRegistro], depois[motor.campoDoRegistro], motor);
    if (!delta.length) return { erro: calculo.final ? "Nada Mudou" : "Dano Anulado", semMudanca: true };
    // Dano Anulado: com nada além da marca do id na ficha, não há operação (o Registro ganha a linha Dano Anulado de quem
    // chamou). Se a ficha mudou mais que isso (a Fúria, a proteção do primeiro acerto), a operação é gravada e diz Anulado.
    if (!calculo.final) {
      const semMarca = { ...depois, uso: depois.uso ? { ...depois.uso, ops: estado.uso?.ops } : depois.uso };
      if (!diferencaEstrutural(estado, semMarca, motor).length) return { erro: "Dano Anulado", semMudanca: true };
    }
    const medida = {
      ...entrada,
      recebido,
      valor: inteiroPositivo(calculo.final),
      calculo: {
        base: inteiroPositivo(calculo.base), final: inteiroPositivo(calculo.final),
        passos: (calculo.passos ?? []).map((p) => ({ id: p.id, label: p.label, de: p.de, para: p.para })),
      },
      ...(metadeDoTr ? { metade: true } : {}),
      ...(r.sequencia ? { sequencia: r.sequencia } : {}),
    };
    return {
      operacao: montarOperacao({
        id, tipo: T.DANO, autor: intencao.autor, alvo: c.id, entrada: medida, delta,
        quando: intencao.quando ?? agora(), grupo: intencao.grupo, registros,
      }),
    };
  });
}

/**
 * O que a operação faz no estado de UM combatente: o delta (com a pré-condição),
 * os registros, a marca de desfeita e a entrada no histórico. É o mesmo passo que
 * a loja da sessão vai reaplicar sobre a versão de outra aba (ver `passoDaOperacao`).
 */
export function aplicarNoEstado(estado, op, combatente, motor = motorDe(combatente)) {
  const r = aplicarDelta(estado, op.delta ?? []);
  if (r.conflitos.length) return r;
  let out = r.estado;
  if (op.registros?.length) out = comRegistros(out, op.registros, motor);
  if (op.tipo === T.DESFAZER && op.desfaz) {
    out = marcarDesfeita(out, op.desfaz, { operacaoId: op.id, por: op.autor, em: op.quando });
  }
  if (entraNoHistorico(op, combatente)) out = comHistorico(out, entradaDoHistorico(op));
  return { estado: out, conflitos: [] };
}

/**
 * A operação como função de sessão, para a loja (`sessao-loja.atualizar`). Se a
 * versão de outra aba não bate com a pré-condição, a sessão volta como estava e
 * `aoConflito` é chamado com a lista.
 */
export const passoDaOperacao = (op, combatente, aoConflito = null) => (estado) => {
  const r = aplicarNoEstado(estado, op, combatente);
  if (r.conflitos.length) { aoConflito?.(r.conflitos); return estado; }
  return r.estado;
};

/* ============================================================ */
/* O REGISTRO DO ENCONTRO                                        */
/* ============================================================ */

const TIPO_DE_LOG = {
  dano: LOG_TIPOS.DANO, danoMetade: LOG_TIPOS.DANO, alma: LOG_TIPOS.DANO, perdaDeVida: LOG_TIPOS.DANO,
  cura: LOG_TIPOS.CURA, condicao: LOG_TIPOS.CONDICAO,
};

/** A frase do Registro para uma operação. Sem ponto e vírgula e sem travessão, porque vai para a tela. */
export function mensagemDaOperacao(op, combatente) {
  const nome = combatente?.nome ?? "Combatente";
  const v = inteiroPositivo(op?.entrada?.valor);
  // Com RD abatida, o Registro diz o que entrou, o dano antes dela e quanto dela foi ignorado.
  const rd = op?.entrada?.rdAbatida;
  const dano = (rotulo, bruto) => (rd
    ? `${rotulo}: ${rd.final} em ${nome} (Bruto ${bruto}, RD ${rd.aplicada}${rd.ignorada ? `, Ignorada ${rd.ignorada}` : ""}).`
    : `${rotulo}: ${bruto} em ${nome}.`);
  // O dano pela entrada completa da ficha (T-46) traz a conta em `entrada.calculo`: o que entrou e o dano antes das defesas.
  const calculo = op?.entrada?.calculo;
  if (op?.tipo === T.DANO && calculo) {
    const rotulo = op.entrada.metade ? "Dano pela Metade" : "Dano";
    if (!calculo.final) return `Dano Anulado em ${nome}.`;
    return calculo.base !== calculo.final ? `${rotulo}: ${calculo.final} em ${nome} (Bruto ${calculo.base}).` : `${rotulo}: ${calculo.final} em ${nome}.`;
  }
  switch (op?.tipo) {
    case T.DANO: return dano(op?.entrada?.metade ? "Dano pela Metade" : "Dano", v);
    case T.PERDA_DE_VIDA: return `Perda de Vida: ${v} em ${nome}.`;
    case T.DANO_METADE: return dano("Dano pela Metade", metade(v));
    case T.CURA: return `Cura: ${v} em ${nome}.`;
    case T.GASTAR_PE: return `Gastar PE: ${v} em ${nome}.`;
    case T.RECUPERAR_PE: return `Recuperar PE: ${v} em ${nome}.`;
    case T.DESCANSAR:
      if (op.entrada?.descanso) return `Descanso ${op.entrada.descanso === "curto" ? "Curto" : "Longo"}: ${nome}.`;
      return `Descansar: ${nome}.`;
    case T.ALMA:
      if (op.entrada?.modo === "cura") return `Cura na Alma: ${v} em ${nome}.`;
      if (op.entrada?.modo === "definir") return `Alma Definida: ${v} em ${nome}.`;
      return `Dano na Alma: ${v} em ${nome}.`;
    case T.CONDICAO: return `Condições: ${nome}.`;
    case T.DESFAZER: return `Desfazer: ${ROTULO_OPERACAO[op.entrada?.tipoDesfeito] ?? "Operação"} em ${nome}.`;
    default: return `Mudança na Ficha: ${nome}.`;
  }
}

const mensagemDoPedido = (op, combatente, estado) => {
  const nome = combatente?.nome ?? "Combatente";
  const rotulo = ROTULO_OPERACAO[op.tipo] ?? "Operação";
  const v = op.entrada?.valor != null ? ` (${inteiroPositivo(op.entrada.valor)})` : "";
  if (estado === ESTADO_PEDIDO.RECUSADO) return `Pedido Recusado: ${rotulo}${v} em ${nome}.`;
  return `Pedido de ${rotulo}${v} em ${nome}.`;
};

/* Cada chamada é um LOTE do Registro, com a marca em toda linha (ver `registroEmOrdem` em afty-encontro.js). Aqui a marca sai
   da operação, e não de um id novo: a mesma operação aplicada em dois aparelhos dá a mesma linha. */
const comLog = (encontro, entradas, lote) => ({
  ...encontro,
  log: [...entradas.map((e) => (e.lote ? e : { ...e, lote })), ...(encontro.log ?? [])].slice(0, LOG_MAX),
});

const loteDe = (op, momento) => `lote_${op.id}_${momento}`;

/* O id e a hora da entrada saem da própria operação: a mesma operação aplicada em dois aparelhos dá a mesma entrada. */
const entradaDaOperacao = (op, combatente, encontro, mensagem = mensagemDaOperacao(op, combatente)) => ({
  id: `log_${op.id}`,
  rodada: encontro.rodada,
  em: op.quando,
  tipo: TIPO_DE_LOG[op.tipo] ?? LOG_TIPOS.LIVRE,
  mensagem,
  combatenteId: combatente?.id ?? null,
  operacaoId: op.id,
  ...(op.pedido ? { pedido: op.pedido.estado } : {}),
});

/* ============================================================ */
/* APLICAR                                                       */
/* ============================================================ */

/**
 * Aplica uma operação já medida no mundo. Remendo puro, sem derivado: é o que o
 * redutor chama. Devolve `{ mundo, ok, conflitos }`, e com conflito o mundo volta
 * intacto.
 */
export function aplicarOperacao(mundo, op) {
  const c = combatenteDe(mundo?.encontro, op?.alvo);
  if (!c) return { mundo, ok: false, conflitos: [{ caminho: [], motivo: "combatenteAusente" }] };
  const motor = motorDe(c);
  const estado = estadoDoCombatente(c, mundo.sessoes);
  if (!motor || !estado) return { mundo, ok: false, conflitos: [{ caminho: [], motivo: "fichaAusente" }] };
  const r = aplicarNoEstado(estado, op, c, motor);
  if (r.conflitos.length) return { mundo, ok: false, conflitos: r.conflitos };
  const com = comEstado(mundo, c.id, r.estado);
  const comLinha = comLog(com.encontro, [entradaDaOperacao(op, c, com.encontro)], loteDe(op, op.pedido?.estado ?? "op"));
  return { mundo: { ...com, encontro: comPilhaDoMestre(comLinha, op, c) }, ok: true, conflitos: [] };
}

/**
 * Várias operações de uma vez, TUDO OU NADA: é a conferência do PATCH_SESSOES
 * (a origem e o alvo de uma habilidade mudam juntos, ou nenhum muda).
 */
export function aplicarOperacoes(mundo, ops = []) {
  let m = mundo;
  for (const op of ops) {
    const r = aplicarOperacao(m, op);
    if (!r.ok) return { mundo, ok: false, conflitos: r.conflitos, falhou: op?.id ?? null };
    m = r.mundo;
  }
  return { mundo: m, ok: true, conflitos: [] };
}

/* ============================================================ */
/* AUTORIDADE E PEDIDOS                                          */
/* ============================================================ */

/**
 * Como uma mudança chega ao alvo: "direta" (o Mestre, ou o dono do alvo),
 * "pedido" (jogador no que não é dele) ou "recusada" (espectador).
 */
export function autoridade(autor, combatente) {
  const a = normalizarAutor(autor);
  if (a.papel === PAPEL.ESPECTADOR) return "recusada";
  if (a.papel === PAPEL.MESTRE || ehDono(a, combatente)) return "direta";
  return "pedido";
}

/** Quem responde um pedido, e quem desfaz uma entrada do histórico: o dono do alvo ou o Mestre. */
export const podeResponder = (quem, combatente) =>
  normalizarAutor(quem).papel === PAPEL.MESTRE || ehDono(quem, combatente);

export const pedidosDe = (encontro) => (Array.isArray(encontro?.pedidos) ? encontro.pedidos : []);

/** O mundo com um pedido pendente a mais, anotado no Registro. */
export function registrarPedido(mundo, pedido) {
  const c = combatenteDe(mundo.encontro, pedido.alvo);
  const encontro = { ...mundo.encontro, pedidos: [...pedidosDe(mundo.encontro), pedido] };
  return {
    ...mundo,
    encontro: comLog(encontro, [entradaDaOperacao(pedido, c, encontro, mensagemDoPedido(pedido, c))], loteDe(pedido, "pedido")),
  };
}

const semPedido = (mundo, id) => ({
  ...mundo,
  encontro: { ...mundo.encontro, pedidos: pedidosDe(mundo.encontro).filter((p) => p.id !== id) },
});

/* O pedido guarda a INTENÇÃO, e o delta é medido no aceite. A genérica não tem intenção que se meça de novo (a
   função da Ficha não viaja), então ela leva o delta já medido e o aceite só confere a pré-condição. */
function novoPedido(mundo, intencao, ctx) {
  const { gerarId = idNovo, agora = Date.now } = ctx;
  const c = combatenteDe(mundo.encontro, intencao.alvo);
  if (!motorDe(c)) return { erro: "Combatente sem Ficha" };
  const quando = intencao.quando ?? agora();
  if (intencao.tipo === T.SESSAO) {
    const prep = prepararOperacao(mundo, { ...intencao, quando }, ctx);
    if (prep.erro) return prep;
    return { pedido: { ...prep.operacao, pedido: { estado: ESTADO_PEDIDO.PENDENTE, em: quando } } };
  }
  if (!TIPADAS.includes(intencao.tipo)) return { erro: "Operação Desconhecida" };
  return {
    pedido: montarOperacao({
      id: intencao.id ?? gerarId("op"),
      tipo: intencao.tipo,
      autor: intencao.autor,
      alvo: c.id,
      entrada: intencao.entrada,
      delta: [],
      quando,
      grupo: intencao.grupo,
      pedido: { estado: ESTADO_PEDIDO.PENDENTE, em: quando },
    }),
  };
}

/**
 * A entrada de toda mudança num combatente. Decide a autoridade, mede e aplica,
 * ou registra o pedido. Devolve `{ mundo, ok, operacao?, pedido?, pendente?,
 * conflitos?, erro? }`.
 */
export function operar(mundo, intencao, ctx = {}) {
  const c = combatenteDe(mundo?.encontro, intencao?.alvo);
  if (!c) return { mundo, ok: false, erro: "Combatente Ausente" };
  const via = autoridade(intencao.autor, c);
  if (via === "recusada") return { mundo, ok: false, erro: "Sem Permissão" };
  if (via === "pedido" && (!mundo.encontro.config?.aceitarSozinho || esperaOMestre(intencao))) {
    const p = novoPedido(mundo, intencao, ctx);
    if (p.erro) return { mundo, ok: false, erro: p.erro };
    return { mundo: registrarPedido(mundo, p.pedido), ok: true, pendente: true, pedido: p.pedido };
  }
  const prep = prepararOperacao(mundo, intencao, ctx);
  if (prep.erro) return { mundo, ok: false, erro: prep.erro, ...(prep.semMudanca ? { semMudanca: true } : {}) };
  const op = via === "pedido"
    ? { ...prep.operacao, pedido: { estado: ESTADO_PEDIDO.ACEITO, por: AUTOR_SISTEMA, em: prep.operacao.quando, automatico: true } }
    : prep.operacao;
  return { ...aplicarOperacao(mundo, op), operacao: op };
}

/**
 * Aceita um pedido: mede contra o estado de AGORA e aplica. A operação guarda o
 * id e a hora do pedido, e o `pedido` diz quem aceitou e quando. Com conflito
 * (a genérica cujo alvo mudou), o pedido continua pendente.
 */
export function aceitarPedido(mundo, pedidoId, quem, ctx = {}) {
  const { agora = Date.now } = ctx;
  const p = pedidosDe(mundo?.encontro).find((x) => x.id === pedidoId);
  if (!p) return { mundo, ok: false, erro: "Pedido Ausente" };
  const c = combatenteDe(mundo.encontro, p.alvo);
  if (!c) return { mundo, ok: false, erro: "Combatente Ausente" };
  if (!podeResponder(quem, c)) return { mundo, ok: false, erro: "Sem Permissão" };
  let op;
  if (p.tipo === T.SESSAO && Array.isArray(p.entrada?.efeitosAlvo)) {
    const prep = medirPedidoEmAliado(mundo, p, ctx);
    if (prep.erro) return { mundo, ok: false, erro: prep.erro };
    op = prep.operacao;
  } else if (p.tipo === T.SESSAO) {
    if (!p.delta?.length && !p.registros?.length) return { mundo, ok: false, erro: "Pedido sem Efeito" };
    op = p;
  } else {
    const prep = prepararOperacao(mundo, { ...p, id: p.id, quando: p.quando }, ctx);
    if (prep.erro) return { mundo, ok: false, erro: prep.erro, ...(prep.semMudanca ? { semMudanca: true } : {}), ...(prep.repetida ? { repetida: true } : {}) };
    op = prep.operacao;
  }
  op = { ...op, pedido: { estado: ESTADO_PEDIDO.ACEITO, por: normalizarAutor(quem), em: agora(), pedidoEm: p.pedido?.em ?? p.quando } };
  const r = aplicarOperacao(semPedido(mundo, p.id), op);
  if (!r.ok) return { mundo, ok: false, conflitos: r.conflitos };
  return { ...r, operacao: op };
}

/**
 * O Aceitar da tela do Mestre. O pedido que não muda nada (a RD anulou) sai da fila como recusado, e `erro` traz o motivo para o
 * aviso: aberto, ele travava ali. A já aplicada não vira recusa, porque o dano dela entrou. Sem `operacao` na volta: é por ela
 * faltar que a Sala manda a recusa ao banco, sem o motivo.
 */
export function aceitarOuRecusar(mundo, pedidoId, quem, ctx = {}) {
  const r = aceitarPedido(mundo, pedidoId, quem, ctx);
  if (r.ok || !r.semMudanca || r.repetida) return r;
  const fora = recusarPedido(mundo, pedidoId, quem, ctx);
  return fora.ok ? { ...r, mundo: fora.mundo, recusado: true } : r;
}

/* O que o mapa do jogador viu ao pedir, para o Mestre confirmar (seção 2.9 do plano do VTT: o alcance e a cobertura só sugerem).
   O texto vem do aparelho de outra pessoa, então só entra o que está nesta lista. */
export const AVISOS_DO_PEDIDO = Object.freeze(["Fora de Alcance", "Sem Linha de Visão", "Cobertura Total"]);
export const avisosDoPedido = (op) => (Array.isArray(op?.entrada?.avisos) ? AVISOS_DO_PEDIDO.filter((a) => op.entrada.avisos.includes(a)) : []);
/* Com aviso, o Aceitar Sozinho não vale (autor, 2026-12-22). O alvo com dono não recebe o texto, que diria de onde veio o ataque:
   vai só a marca `esperaMestre`, sem o motivo. */
export const esperaOMestre = (op) => op?.entrada?.esperaMestre === true || avisosDoPedido(op).length > 0;

/** A metade do alvo usa o resultado rolado no envio e a sessão vigente no aceite. */
export function medirPedidoEmAliado(mundo, pedido, ctx = {}) {
  const c = combatenteDe(mundo.encontro, pedido.alvo);
  const antes = c && estadoDoCombatente(c, mundo.sessoes);
  const derived = ctx.derivados?.[pedido.alvo];
  if (c?.motor !== "afty" || !antes || !derived) return { erro: "Alvo Indisponível" };
  const { aplicadorId, efeitosAlvo, rotulo, alvoPorResumo } = pedido.entrada ?? {};
  if (!aplicadorId || !efeitosAlvo?.length) return { erro: "Pedido sem Efeito" };
  if (efeitosAlvo.some((e) => e?.tipo === "cura" && (antes.vital?.estado === "morto"
    || (e.reversa && derived.origemEstruturalId === "maldicao")))) return { erro: "Cura Indisponível" };
  const turnoEmCurso = ctx.turnoEmCurso ?? turnoEmCursoDe(mundo);
  let depois = antes;
  let cura = null;
  for (const efeito of efeitosAlvo) {
    let e = efeito;
    if (efeito?.tipo === "cura" && alvoPorResumo && efeito.reversa && derived.origensUso?.heranca) {
      e = { ...efeito, valor: Math.floor(efeito.valor / 2) };
    }
    if (cura && e?.tipo === "registro" && e.linha?.contextoCura?.tipo === "curaAplicada") {
      e = { ...e, linha: { ...e.linha, contextoCura: { ...e.linha.contextoCura, ...cura } } };
    } else if (cura && e?.tipo === "registro" && Number.isFinite(e.linha?.recuperado)) {
      e = { ...e, linha: { ...e.linha, ...cura } };
    }
    const proximo = aplicarEfeitoEmAliado(depois, derived, e, { aplicadorId, turnoEmCurso });
    if (e?.tipo === "cura" && Number.isFinite(e.valor)) cura = { valor: e.valor, recuperado: proximo.hpAtual - depois.hpAtual };
    depois = proximo;
  }
  if (depois === antes) return { erro: "Pedido sem Efeito" };
  const operacao = operacaoDeSessao(c, antes, motorDe(c).aparar(depois, derived), pedido.autor,
    { gerarId: () => pedido.id, agora: () => pedido.quando }, pedido.grupo, { mundo, aplicadorId });
  if (!operacao) return { erro: "Pedido sem Efeito" };
  return { operacao: { ...operacao, entrada: { aplicadorId, rotulo, pedidoAliado: pedido.id } } };
}

/** Recusa um pedido. Ele sai da lista e fica no Registro. */
export function recusarPedido(mundo, pedidoId, quem, ctx = {}) {
  const { agora = Date.now } = ctx;
  const p = pedidosDe(mundo?.encontro).find((x) => x.id === pedidoId);
  if (!p) return { mundo, ok: false, erro: "Pedido Ausente" };
  const c = combatenteDe(mundo.encontro, p.alvo);
  if (c && !podeResponder(quem, c)) return { mundo, ok: false, erro: "Sem Permissão" };
  const op = { ...p, pedido: { estado: ESTADO_PEDIDO.RECUSADO, por: normalizarAutor(quem), em: agora(), pedidoEm: p.pedido?.em ?? p.quando } };
  const sem = semPedido(mundo, p.id);
  const entrada = { ...entradaDaOperacao(op, c, sem.encontro, mensagemDoPedido(op, c, ESTADO_PEDIDO.RECUSADO)), id: `log_${op.id}_recusa`, em: op.pedido.em };
  return { mundo: { ...sem, encontro: comLog(sem.encontro, [entrada], loteDe(op, "recusa")) }, ok: true, operacao: op };
}

/* ============================================================ */
/* DESFAZER                                                      */
/* ============================================================ */

const casaCaminho = (padrao, caminho) =>
  padrao.length === caminho.length && padrao.every((k, i) => k === "*" || k === caminho[i]);

/**
 * O inverso de um delta, RELATIVO NOS NÚMEROS (autor, 2026-11-17).
 *
 * Caminho relativo do motor (Vida, PE, Alma, cada casca por fonte): volta pela
 * diferença da operação, a partir do valor de AGORA. Cabe se fica entre 0 e o
 * teto. O teto da Vida, do PE e da Alma é o do derivado do estado já desfeito
 * (`derivar`, quando vem, senão o derivado de agora): desfazer Dano na Alma do
 * jogador devolve a Alma e com ela o máximo de Vida. O teto de uma casca que
 * volta é o valor que ela tinha antes da operação: se ela já foi reerguida por
 * cima (a Guarda da rodada nova), o Desfazer avisa em vez de dobrá-la.
 *
 * Qualquer outro caminho só volta se ainda estiver como a operação o deixou.
 *
 * Devolve `{ delta, conflitos }`. Com um conflito que seja, o delta vem vazio.
 */
export function inversoDoDelta(delta, estado, motor, { derivado = null, derivar = null } = {}) {
  const relativo = (caminho) => (motor.relativos ?? []).some((p) => casaCaminho(p, caminho));
  const itens = [];
  const conflitos = [];
  for (const m of delta ?? []) {
    // O que o motor diz que o Desfazer não confere nem devolve (na 2.5.2, o `lastDamage`, que só alimenta as reações).
    if ((motor.soltosNoDesfazer ?? []).some((p) => casaCaminho(p, m.caminho))) continue;
    const atual = valorEm(estado, m.caminho);
    if (!relativo(m.caminho)) {
      // Etapa 5: a marca do turno não conta, e o que volta herda dela o estado de agora (ver `semMarcasConsumidas`).
      if (!confereCaminho(m.caminho, atual, m.depois)) { conflitos.push({ caminho: m.caminho, motivo: "mudou" }); continue; }
      itens.push({ item: mudanca(m.caminho, atual, semMarcasConsumidas(m.antes, atual)) });
      continue;
    }
    // Casca: a chave por fonte, e o que o motor declara em `cascas` (a reserva de PV Temporário da 2.5.2).
    const casca = m.caminho.length > 1 || (motor.cascas ?? []).some((p) => casaCaminho(p, m.caminho));
    const num = (v) => (ehAusente(v) ? (casca ? 0 : null) : (typeof v === "number" && Number.isFinite(v) ? v : null));
    const a = num(m.antes);
    const dp = num(m.depois);
    const at = num(atual);
    if (a == null || dp == null || at == null) { conflitos.push({ caminho: m.caminho, motivo: "mudou" }); continue; }
    const alvo = at + (a - dp);
    const depois = casca && alvo === 0 ? AUSENTE : alvo;
    itens.push({ relativo: true, casca, caminho: m.caminho, at, alvo, tetoCasca: a, antes: a, item: mudanca(m.caminho, atual, depois) });
  }
  if (conflitos.length) return { delta: [], conflitos };

  const inverso = itens.map((x) => x.item);
  const tentativo = aplicarDelta(estado, inverso, { conferir: false }).estado;
  const sobe = itens.some((x) => x.relativo && !x.casca && x.alvo > x.at);
  const dCheck = sobe ? (derivar ? derivar(tentativo) : derivado) : derivado;
  for (const x of itens) {
    if (!x.relativo) continue;
    if (x.alvo < 0) { conflitos.push({ caminho: x.caminho, motivo: "foraDoLimite" }); continue; }
    if (x.alvo <= x.at) continue;
    if (x.casca) {
      if (x.alvo > x.tetoCasca) conflitos.push({ caminho: x.caminho, motivo: "foraDoLimite" });
      continue;
    }
    // O quarto argumento é o valor de ANTES da operação: na 2.5.2 o que passa do máximo é PV e PE temporário.
    const teto = motor.limite(x.caminho, tentativo, dCheck, { antes: x.antes });
    if (teto == null) conflitos.push({ caminho: x.caminho, motivo: "semCalculo" });
    else if (x.alvo > teto) conflitos.push({ caminho: x.caminho, motivo: "foraDoLimite" });
  }
  return conflitos.length ? { delta: [], conflitos } : { delta: inverso, conflitos: [] };
}

/**
 * Mede o Desfazer de uma entrada do histórico do alvo. Quem desfaz é o dono do
 * alvo ou o Mestre. `ctx.derivar(combatente, estado)`, quando vem, deriva o
 * estado já desfeito para o teto da Vida (ver `inversoDoDelta`).
 *
 * Devolve `{ operacao }` ou `{ erro, conflitos? }` (com `erro: "Não Fecha"` e os
 * caminhos que não fecharam, para o aviso dizer qual foi).
 */
export function prepararDesfazer(mundo, { alvo, operacaoId } = {}, autor, ctx = {}) {
  const c = combatenteDe(mundo?.encontro, alvo);
  if (!c) return { erro: "Combatente Ausente" };
  const estado = estadoDoCombatente(c, mundo.sessoes);
  // O histórico do alvo primeiro, depois a pilha do Mestre (só a de quem desfaz, e só a entrada deste alvo).
  const original = historicoDe(estado).find((e) => e.id === operacaoId)
    ?? pilhaDoMestreDe(mundo.encontro).find((e) => e.id === operacaoId && e.alvo === c.id && mesmaPessoa(normalizarAutor(autor), e.autor));
  if (!original && motorDe(c) && estado && podeResponder(autor, c)) return { erro: "Operação Ausente" };
  return prepararDesfazerDaOperacao(mundo, original ?? { id: operacaoId, alvo: c.id }, autor, ctx);
}

/**
 * Mede o Desfazer de uma operação que quem chama JÁ TEM (T-46, 2026-12-21): o registro de uma execução de macro guarda cada
 * operação medida com o delta, e a execução inteira se desfaz a partir dele, mesmo quando a pilha do Mestre (teto 50) e o
 * histórico do alvo já não a guardam. A permissão é a mesma do `prepararDesfazer` (dono do alvo ou Mestre). Quem chama
 * confere antes se a operação já foi desfeita (a marca `desfeita` no histórico ou o id determinístico do Desfazer).
 */
export function prepararDesfazerDaOperacao(mundo, original, autor, ctx = {}) {
  const { derivados = {}, gerarId = idNovo, agora = Date.now, derivar = null } = ctx;
  const c = combatenteDe(mundo?.encontro, original?.alvo);
  if (!c) return { erro: "Combatente Ausente" };
  const motor = motorDe(c);
  const estado = estadoDoCombatente(c, mundo.sessoes);
  if (!motor || !estado) return { erro: "Ficha Ausente" };
  if (!podeResponder(autor, c)) return { erro: "Sem Permissão" };
  if (!Array.isArray(original?.delta)) return { erro: "Operação Ausente" };
  // O histórico do alvo é quem diz se ela já foi desfeita, quando ainda a guarda.
  if (original.desfeita || historicoDe(estado).some((e) => e.id === original.id && e.desfeita)) return { erro: "Já Desfeita" };
  if (original.tipo === T.DESFAZER) return { erro: "Não Desfazível" };
  const inv = inversoDoDelta(original.delta, estado, motor, {
    derivado: derivados[c.id] ?? null,
    derivar: derivar ? (s) => derivar(c, s) : null,
  });
  if (inv.conflitos.length) return { erro: "Não Fecha", conflitos: inv.conflitos };
  return {
    original,
    operacao: montarOperacao({
      id: gerarId("op"),
      tipo: T.DESFAZER,
      autor,
      alvo: c.id,
      entrada: { tipoDesfeito: original.tipo, aplicadorId: original.entrada?.aplicadorId },
      delta: inv.delta,
      quando: agora(),
      desfaz: original.id,
    }),
  };
}

/**
 * A última operação de `quem` que ainda se desfaz, ou null: `{ alvo, operacaoId, quando }`. Procura na pilha do Mestre e no
 * histórico de cada combatente (a que o Mestre fez no personagem de um jogador mora lá), sem as desfeitas nem os Desfazer. É o
 * que o Ctrl+Z da Luta vai pedir (etapa 5). Não confere se o delta ainda fecha: isso é o `prepararDesfazer`.
 */
export function ultimaDesfazivel(mundo, quem) {
  const eu = normalizarAutor(quem);
  const encontro = mundo?.encontro;
  const presentes = new Set((encontro?.combatentes ?? []).map((c) => c.id));
  let melhor = null;
  const considerar = (e, alvo) => {
    if (!e || e.desfeita || e.tipo === T.DESFAZER || !presentes.has(alvo) || !mesmaPessoa(eu, e.autor)) return;
    const quando = Number.isFinite(e.quando) ? e.quando : 0;
    if (!melhor || quando > melhor.quando) melhor = { alvo, operacaoId: e.id, quando };
  };
  for (const e of pilhaDoMestreDe(encontro)) considerar(e, e.alvo);
  for (const c of encontro?.combatentes ?? []) {
    for (const e of historicoDe(estadoDoCombatente(c, mundo.sessoes))) considerar(e, c.id);
  }
  return melhor;
}

function rolagemDaDistribuicao(op) {
  return op.delta?.find(({ caminho, antes, depois }) => caminho[0] === "log" && antes?.contextoCuraGrupo
    && !antes.consequenciasAplicadas && depois?.consequenciasAplicadas && Array.isArray(depois.distribuicao))
    ?.antes.contextoCuraGrupo.operacaoId;
}

function cobrouRolagem(op, id) {
  if (!id || op.tipo !== T.SESSAO) return false;
  return op.delta?.some(({ caminho, antes, depois }) => caminho.length === 1 && caminho[0] === "uso"
    && depois?.ops?.some((uso) => uso.id === id) && !antes?.ops?.some((uso) => uso.id === id));
}

/** Mede e aplica o Desfazer. Devolve `{ mundo, ok, operacao?, erro?, conflitos? }`. */
export function desfazer(mundo, alvoEOperacao, autor, ctx = {}) {
  let prep = prepararDesfazer(mundo, alvoEOperacao, autor, ctx);
  const falha = (medida) => ({ mundo, ok: false, erro: medida.erro, conflitos: medida.conflitos ?? [] });
  if (prep.erro && prep.erro !== "Não Fecha") return falha(prep);
  if (prep.original && !prep.original.grupo) return { ...aplicarOperacao(mundo, prep.operacao), operacao: prep.operacao };
  // A cobrança da Cura em Grupo é anterior à distribuição. Mesmo quando o
  // clique vem da cobrança no Histórico, comece desfazendo a distribuição.
  const linhas = [...pilhaDoMestreDe(mundo.encontro), ...mundo.encontro.combatentes.flatMap((c) =>
    historicoDe(estadoDoCombatente(c, mundo.sessoes)))];
  const escolhida = prep.original ?? linhas.find((op) => op.id === alvoEOperacao?.operacaoId && op.alvo === alvoEOperacao?.alvo);
  const distribuicao = escolhida && linhas.find((op) => !op.desfeita && op.alvo === escolhida.alvo && cobrouRolagem(escolhida, rolagemDaDistribuicao(op)));
  if (distribuicao) prep = prepararDesfazer(mundo, { alvo: distribuicao.alvo, operacaoId: distribuicao.id }, autor, ctx);
  if (prep.erro) return falha(prep);
  const { grupo, entrada } = prep.original;
  let membros = [prep.original];
  if (grupo && entrada?.operacoesDoUso > 1) {
    membros = [...new Map(linhas.filter((op) => op.grupo === grupo && op.tipo === T.SESSAO).map((op) => [op.id, op])).values()];
    if (membros.length !== entrada.operacoesDoUso) return falha({ erro: "Operação Ausente" });
  }
  const operacoes = [];
  let atual = mundo;
  for (const op of membros) {
    const medida = op.id === prep.original.id ? prep : prepararDesfazer(atual, { alvo: op.alvo, operacaoId: op.id }, autor, ctx);
    if (medida.erro) return falha(medida);
    const aplicada = aplicarOperacao(atual, medida.operacao);
    if (!aplicada.ok) return { ...aplicada, mundo };
    operacoes.push(medida.operacao);
    atual = aplicada.mundo;
  }
  const origem = membros.find((op) => rolagemDaDistribuicao(op));
  if (origem) {
    const idRolagem = rolagemDaDistribuicao(origem);
    const cobranca = linhas.find((op) => op.alvo === origem.alvo && cobrouRolagem(op, idRolagem));
    if (!cobranca) return falha({ erro: "Operação Ausente" });
    const medida = prepararDesfazer(atual, { alvo: cobranca.alvo, operacaoId: cobranca.id }, autor, ctx);
    if (medida.erro) return falha(medida);
    const aplicada = aplicarOperacao(atual, medida.operacao);
    if (!aplicada.ok) return { ...aplicada, mundo };
    operacoes.push(medida.operacao);
    atual = aplicada.mundo;
  }
  return { mundo: atual, ok: true, conflitos: [], ...(operacoes.length > 1 ? { operacoes } : { operacao: prep.operacao }) };
}

/* ============================================================ */
/* AÇÕES EM GRUPO                                                */
/* ============================================================ */

/**
 * Dano, Dano pela Metade, Cura, Gastar PE, Recuperar PE ou Descansar em vários
 * alvos: UMA operação por alvo, com o mesmo `grupo`. Um alvo que falha (sem
 * ficha, sem cálculo, nada mudou) não impede os outros. Devolve `{ mundo, grupo,
 * resultados: [{ alvo, ok, pendente, erro, operacaoId }] }`.
 */
export function acaoEmGrupo(mundo, { acao, valor = 0, alvos = [], autor, entrada = {} } = {}, ctx = {}) {
  if (!ACOES_DE_GRUPO.includes(acao)) return { mundo, grupo: null, resultados: [], erro: "Operação Desconhecida" };
  const { marionetes, ...entradaComum } = entrada;
  const grupo = (ctx.gerarId ?? idNovo)("grp");
  let m = mundo;
  const resultados = [];
  // As operações e os pedidos medidos, para quem grava o registro fora do Encontro (a Sala, etapa 7b).
  const operacoes = [];
  const pedidos = [];
  for (const alvo of alvos) {
    const dados = { ...entradaComum, valor };
    if (acao === T.DESCANSAR && marionetes?.[alvo]) dados.marioneteId = marionetes[alvo];
    const r = operar(m, { tipo: acao, alvo, autor, entrada: dados, grupo }, ctx);
    m = r.mundo;
    if (r.ok && r.operacao) operacoes.push(r.operacao);
    if (r.ok && r.pedido) pedidos.push(r.pedido);
    resultados.push({
      alvo,
      ok: !!r.ok,
      pendente: !!r.pendente,
      erro: r.erro ?? null,
      operacaoId: r.operacao?.id ?? r.pedido?.id ?? null,
    });
  }
  return { mundo: m, grupo, resultados, operacoes, pedidos };
}

/* ============================================================ */
/* DUAS SESSÕES DE UMA VEZ (o PATCH_SESSOES de hoje)             */
/* ============================================================ */

/* A operação genérica de UM combatente a partir de duas versões do estado dele. */
function operacaoDeSessao(c, antes, depoisBruto, autor, ctx, grupo, { mundo = null, aplicadorId = null } = {}) {
  const { gerarId = idNovo, agora = Date.now } = ctx;
  const motor = motorDe(c);
  // Etapa 5: o que a origem pôs no alvo leva o id da origem (ver `comAplicador`).
  const depois = mundo ? comAplicador(mundo, c, antes, depoisBruto, aplicadorId) : depoisBruto;
  const delta = diferencaEstrutural(antes, depois, motor);
  const registros = novasEntradas(antes[motor.campoDoRegistro], depois[motor.campoDoRegistro], motor);
  if (!delta.length && !registros.length) return null;
  return montarOperacao({
    id: gerarId("op"), tipo: T.SESSAO, autor, alvo: c.id, entrada: { aplicadorId }, delta, quando: agora(), grupo, registros,
  });
}

export const turnoEmCursoDe = (mundo) => {
  const e = mundo.encontro;
  const c = e.status === ENCONTRO_STATUS.ATIVO ? combatenteDe(e, e.ativoId) : null;
  if (!c) return null;
  return { id: c.id, rodada: e.rodada, turno: estadoDoCombatente(c, mundo.sessoes)?.uso?.acoes?.turno ?? 0 };
};

const mesmoTime = (a, b) => (a.flags?.lado === LADO.INIMIGO) === (b.flags?.lado === LADO.INIMIGO);

export function aliadosDisponiveis(mundo, origem, { derivados = {}, erros = {} } = {}) {
  if (!origem || origem.motor !== "afty") return [];
  return mundo.encontro.combatentes.flatMap((c) => {
    const derived = derivados[c.id];
    if (c.id === origem.id || c.motor !== "afty" || erros[c.id] || !derived || !mesmoTime(origem, c)) return [];
    const sessao = estadoDoCombatente(c, mundo.sessoes);
    return sessao ? [{ c, sessao, derived }] : [];
  });
}

function aplicarUsoConjunto(mundo, ops, resultado) {
  const operacoes = ops.filter(Boolean);
  if (operacoes.length > 1) {
    for (const op of operacoes) op.entrada.operacoesDoUso = operacoes.length;
  }
  return { ...aplicarOperacoes(mundo, operacoes), operacoes, resultado };
}

/**
 * Uma habilidade que muda a origem E o alvo (o `operarComAlvo` do Encontro de
 * hoje). `fn(sessaoOrigem, derivadoOrigem, sessaoAlvo, derivadoAlvo, { origemId,
 * turnoEmCurso })` devolve `{ aplicado, sessao, sessaoAlvo }`. As duas mudanças
 * viram duas operações aplicadas juntas, tudo ou nada.
 *
 * ⚠ Só com autoridade direta nos dois. O pedido de uma mudança em dois
 * combatentes é desenho da Sala (etapa 7b).
 */
export function operarComAlvo(mundo, { origem, alvo, autor, fn, soAliados = false } = {}, ctx = {}) {
  const { derivados = {} } = ctx;
  const cO = combatenteDe(mundo?.encontro, origem);
  const cA = combatenteDe(mundo?.encontro, alvo);
  if (!cO || !cA || origem === alvo || cO.motor !== "afty" || cA.motor !== "afty") return { mundo, ok: false, erro: "Alvo Indisponível" };
  if (soAliados && !aliadosDisponiveis(mundo, cO, ctx).some(({ c }) => c.id === alvo)) return { mundo, ok: false, erro: "Alvo Indisponível" };
  const sO = estadoDoCombatente(cO, mundo.sessoes);
  const sA = estadoDoCombatente(cA, mundo.sessoes);
  if (!sO || !sA || !derivados[origem] || !derivados[alvo]) return { mundo, ok: false, erro: "Alvo Indisponível" };
  if (autoridade(autor, cO) !== "direta" || autoridade(autor, cA) !== "direta") return { mundo, ok: false, erro: "Sem Permissão" };
  const r = fn(sO, derivados[origem], sA, derivados[alvo], { origemId: origem, turnoEmCurso: turnoEmCursoDe(mundo) });
  if (!r?.aplicado) return { mundo, ok: false, resultado: r };
  const mO = motorDe(cO);
  const grupo = (ctx.gerarId ?? idNovo)("grp");
  const ops = [
    operacaoDeSessao(cO, sO, mO.aparar(r.sessao, derivados[origem]), autor, ctx, grupo, { mundo, aplicadorId: origem }),
    operacaoDeSessao(cA, sA, mO.aparar(r.sessaoAlvo, derivados[alvo]), autor, ctx, grupo, { mundo, aplicadorId: origem }),
  ];
  return aplicarUsoConjunto(mundo, ops, r);
}

/**
 * O mesmo para uma origem e vários alvos (o `operarComGrupo` de hoje). `fn(sessaoOrigem,
 * derivadoOrigem, [{ id, sessao, derived }])` devolve `{ aplicado, sessao, sessoesAlvo }`.
 */
export function operarComGrupo(mundo, { origem, alvos = [], autor, fn, soAliados = false } = {}, ctx = {}) {
  const { derivados = {} } = ctx;
  const cO = combatenteDe(mundo?.encontro, origem);
  const cs = [...new Set(alvos)].map((id) => combatenteDe(mundo?.encontro, id));
  const sO = cO && estadoDoCombatente(cO, mundo.sessoes);
  const lista = cs.map((c) => (c ? { id: c.id, c, sessao: estadoDoCombatente(c, mundo.sessoes), derived: derivados[c.id] } : null));
  if (!cO || cO.motor !== "afty" || !sO || !derivados[origem]
    || lista.some((a) => !a || a.c.motor !== "afty" || !a.sessao || !a.derived)) {
    return { mundo, ok: false, erro: "Destinatários Indisponíveis" };
  }
  if (soAliados) {
    const elegiveis = new Set(aliadosDisponiveis(mundo, cO, ctx).map(({ c }) => c.id));
    if (alvos.some((id) => id !== origem && !elegiveis.has(id))) return { mundo, ok: false, erro: "Destinatários Indisponíveis" };
  }
  if ([cO, ...cs].some((c) => autoridade(autor, c) !== "direta")) return { mundo, ok: false, erro: "Sem Permissão" };
  const r = fn(sO, derivados[origem], lista.map(({ id, sessao, derived }) => ({ id, sessao, derived })),
    { origemId: origem, turnoEmCurso: turnoEmCursoDe(mundo) });
  if (!r?.aplicado) return { mundo, ok: false, resultado: r };
  const m = motorDe(cO);
  const grupo = (ctx.gerarId ?? idNovo)("grp");
  const ops = [
    ...lista.map((a) => (a.id !== origem && r.sessoesAlvo?.[a.id]
      ? operacaoDeSessao(a.c, a.sessao, m.aparar(r.sessoesAlvo[a.id], a.derived), autor, ctx, grupo, { mundo, aplicadorId: origem }) : null)),
    operacaoDeSessao(cO, sO, m.aparar(r.sessao, derivados[origem]), autor, ctx, grupo, { mundo, aplicadorId: origem }),
  ];
  return aplicarUsoConjunto(mundo, ops, r);
}

/* ============================================================ */
/* O PASSO DA AUTOMAÇÃO DO VTT (T-40, 2026-12-09)                */
/* ============================================================ */
/*
 * O adaptador entre a automação do VTT (`vtt/automacao/`, C-19) e os verbos de cada motor. Os itens devolvem INTENÇÕES
 * (`{ tipo, alvo, entrada }`) e este é o único lugar que as transforma em operação: cada uma passa por `operar`, com a
 * autoridade, o pedido, o delta, o Registro e o Desfazer de sempre. No alvo da 2.5.2, Dano, Cura, Gastar PE, Recuperar PE,
 * Alma, Condições e Descansar são os verbos do `m252` (`aplicarDano` já abate a RD Geral e a Guarda, como o painel). No alvo
 * do Afty, os do `motores/afty.js`.
 *
 * A `sessao` só existe aqui para Buffs em Aliados: `entrada.efeitosAlvo` (os efeitos JSON de `ficha/efeito-em-aliado.js`) são
 * aplicados na sessão do aliado do Afty com quem aplicou carimbado, como no pedido em aliado (`medirPedidoEmAliado`).
 *
 * Toda operação leva `entrada.automacao = { chave, origem, motorDoAtacante, motorDoAlvo }`: é o que a linha do Registro mostra
 * (origem Automático, Sugerido ou Ajustado e o motor que calculou). O passo Desligado não aplica nada.
 *
 * Devolve `{ mundo, grupo, resultados: [{ alvo, tipo, ok, pendente, erro, operacaoId }], operacoes, pedidos }`. Uma
 * intenção que falha (Nada Mudou, Ficha sem Cálculo) não impede as outras.
 */
const TIPOS_DO_PASSO = new Set([...TIPADAS, T.SESSAO]);

export function operarPassoDeAutomacao(mundo, passo, { autor } = {}, ctx = {}) {
  const lista = Array.isArray(passo?.resultado?.operacoes) ? passo.resultado.operacoes : [];
  if (!passo || passo.modoEfetivo === "desligado" || !lista.length) {
    return { mundo, grupo: null, resultados: [], operacoes: [], pedidos: [], erro: lista.length ? "Automação Desligada" : "Nada a Aplicar" };
  }
  const grupo = (ctx.gerarId ?? idNovo)("grp");
  const automacao = {
    chave: passo.chave, origem: passo.origem, motorDoAtacante: passo.motorDoAtacante ?? null, motorDoAlvo: passo.motorDoAlvo ?? null,
  };
  let m = mundo;
  const resultados = [];
  const operacoes = [];
  const pedidos = [];
  for (const bruta of lista) {
    const tipo = bruta?.tipo;
    const alvo = bruta?.alvo;
    const entradaBruta = ehObjeto(bruta?.entrada) ? bruta.entrada : {};
    let r;
    if (!TIPOS_DO_PASSO.has(tipo) || typeof alvo !== "string") {
      r = { ok: false, erro: "Operação Desconhecida" };
    } else if (tipo === T.SESSAO) {
      r = operarEfeitosEmAliado(m, { alvo, autor, entrada: entradaBruta, grupo, automacao }, ctx);
    } else {
      r = operar(m, { tipo, alvo, autor, entrada: { ...entradaBruta, automacao }, grupo }, ctx);
    }
    if (r.mundo) m = r.mundo;
    if (r.ok && r.operacao) operacoes.push(r.operacao);
    if (r.ok && r.pedido) pedidos.push(r.pedido);
    resultados.push({
      alvo: alvo ?? null, tipo: tipo ?? null, ok: !!r.ok, pendente: !!r.pendente, erro: r.erro ?? null,
      operacaoId: r.operacao?.id ?? r.pedido?.id ?? null,
    });
  }
  return { mundo: m, grupo, resultados, operacoes, pedidos };
}

/* Buffs em Aliados: os efeitos JSON na sessão do aliado, pela operação genérica, com quem aplicou e o turno em curso. */
function operarEfeitosEmAliado(mundo, { alvo, autor, entrada, grupo, automacao }, ctx) {
  const c = combatenteDe(mundo?.encontro, alvo);
  const derived = ctx.derivados?.[alvo];
  const { aplicadorId = null, efeitosAlvo, rotulo = null } = entrada;
  if (c?.motor !== "afty" || !derived) return { mundo, ok: false, erro: "Alvo Indisponível" };
  if (typeof aplicadorId !== "string" || !aplicadorId || !Array.isArray(efeitosAlvo) || !efeitosAlvo.length) {
    return { mundo, ok: false, erro: "Pedido sem Efeito" };
  }
  const efeitos = JSON.parse(JSON.stringify(efeitosAlvo));
  const turnoEmCurso = ctx.turnoEmCurso ?? turnoEmCursoDe(mundo);
  const passo = (sessao) => efeitos.reduce((s, e) => aplicarEfeitoEmAliado(s, derived, e, { aplicadorId, turnoEmCurso }), sessao);
  return operar(mundo, { tipo: T.SESSAO, alvo, autor, grupo, passo, entrada: { aplicadorId, rotulo, automacao } }, ctx);
}

/* Os motores entram PRIMEIRO, pela mesma porta do modelo (ver o topo de modelo.js). */
import { motorDe } from "./motores/index";
import {
  MOTOR, TIPO, VISAO_ORDEM, CONFIG_PADRAO, combatenteDe, ehLigado, jogaTurno, proximoTurno, renumerarCopias,
  normalizarDono, normalizarArte, semIniciativa, estadoDoCombatente, comEstado, idNovo, TIPO_DE_VIRADA, normalizarVirada,
} from "./modelo";
import {
  ENCONTRO_STATUS, LADO, podeTransicionar, entradaDeLog, LOG_TIPOS, LOG_MAX, ordenarPorIniciativa, definirIniciativa,
} from "./afty-encontro";
import { aplicarOperacao, aplicarOperacoes, recusarPedido, diferencaEstrutural, aplicarDelta, limparHistorico } from "./operacoes";
import { encerraMobilidadeNoTurnoEmCurso, encerraCortesNoInicioDoTurno } from "../ficha/ficha-conteudo-manobras";
import { encerraProvocacoesDaFonte } from "../ficha/ficha-conteudo-provocar";
import { encerraCurasMedicinaDoTurno } from "../ficha/ficha-conteudo-medicina";
import { encerraCobrirSe } from "../ficha/ficha-conteudo-reacoes";
import { juntarFundamentosPerdidos } from "./fundamento-biblioteca";
import { APLICADOR_PROPRIO } from "../ficha/ficha-uso-estado";
/* A FOLHA da chave do VTT (C-01, zero imports), que o gancho do Encontro já traz. As ações do VTT ficam no fim. */
import {
  normalizarToken, normalizarPosicao, normalizarAvulso, normalizarMovimento, acrescentarNaTrilha,
  normalizarConfMovimento, normalizarConfAutomacao, normalizarConfVisao, TAMANHOS,
} from "./vtt/contrato-chave";

/**
 * ============================================================
 * O REDUTOR DO ENCONTRO UNIFICADO (etapa 3, 2026-11-17)
 * ============================================================
 * Evolui o `redutorDeEncontro` de `usar-encontro-afty.js`, que continua de pé
 * para as telas de hoje até a etapa 6. Três diferenças:
 *
 * 1. O estado é um MUNDO, `{ encontro, sessoes }`: a sessão do personagem ligado
 *    mora fora do Encontro (a da ficha), e o redutor a recebe e a devolve no mapa
 *    `sessoes`, pelo id da ficha. Quem grava o mapa de volta na loja da sessão é
 *    o gancho da etapa 6.
 * 2. O redutor só fala com o ADAPTADOR do motor (`motores/`). A criatura da
 *    2.5.2 passa pelo mesmo fluxo (`motores/m252.js`, etapa 4), com o terceiro
 *    argumento do verbo de turno (`opcoesDe`) e o abate pelo contador de erros.
 * 3. Mudança em combatente chega como OPERAÇÃO já medida (`OPERACAO`,
 *    `OPERACOES`), nunca como estado inteiro. O `PATCH_SESSAO` e o
 *    `PATCH_SESSOES` deram lugar a elas, e a conferência do PATCH_SESSOES
 *    continua: `OPERACOES` aplica tudo ou nada, comparando por valor.
 *
 * O fluxo de turno (começar, passar, virar a rodada, encerrar) repete o de hoje
 * passo a passo, e o `t-encontro-unificado.mjs` roda a mesma luta pelos dois
 * redutores e compara as sessões, com UMA diferença de propósito desde a etapa 5
 * (2026-11-17): a DURAÇÃO. Ver "A DURAÇÃO POR QUEM APLICOU" abaixo.
 *
 * ⚠ Os ajudantes do Afty que encerram efeitos (Cobrir-se, Mobilidade, Medicina,
 * Cortes, Provocar) percorrem `c.sessao` na lista INTEIRA. Para o personagem
 * ligado eles enxergam uma VISTA com a sessão da ficha posta em `sessao`, e o
 * resultado volta para o mapa `sessoes` (ver `vistaDo` e `devolverVista`).
 * ============================================================
 */

const inteiro = (v, padrao = 0) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? n : padrao;
};

const d20 = () => Math.floor(Math.random() * 20) + 1;

/* ============================================================ */
/* A VISTA                                                       */
/* ============================================================ */

/** Cada combatente com o estado à mão: o ligado ganha `sessao` com a sessão da ficha. */
function vistaDo(mundo) {
  return mundo.encontro.combatentes.map((c) => (
    ehLigado(c) ? { ...c, sessao: mundo.sessoes?.[c.fichaRef.id] ?? null } : c
  ));
}

/**
 * Devolve a vista ao mundo: o ligado manda a sessão de volta ao mapa e volta a
 * ser o combatente de antes (a vista só muda sessões). `remover` tira um
 * combatente da lista, mas a sessão dele, se for ligado, volta mesmo assim: ela
 * é a da ficha, e o efeito que acabou acabou para ela também.
 */
function devolverVista(mundo, vista, { remover = null } = {}) {
  const originais = new Map(mundo.encontro.combatentes.map((c) => [c.id, c]));
  let sessoes = mundo.sessoes ?? {};
  const combatentes = [];
  for (const v of vista) {
    if (ehLigado(v)) {
      const atual = sessoes[v.fichaRef.id] ?? null;
      if (v.sessao && v.sessao !== atual) sessoes = { ...sessoes, [v.fichaRef.id]: v.sessao };
      if (v.id !== remover) combatentes.push(originais.get(v.id));
    } else if (v.id !== remover) {
      combatentes.push(v);
    }
  }
  return { ...mundo, sessoes, encontro: { ...mundo.encontro, combatentes } };
}

const estadoNaVista = (v) => (v.motor === MOTOR.M252 ? v.combatState : v.motor === MOTOR.AFTY ? v.sessao : null) ?? null;
const comEstadoNaVista = (v, e) => (v.motor === MOTOR.M252 ? { ...v, combatState: e } : { ...v, sessao: e });

/**
 * O terceiro argumento de todo verbo de turno (etapa 4): `{ abatido, nome, avisar, ... }`. O Afty o ignora. A 2.5.2 o
 * usa para não mexer em quem está Abatido, para dar o nome nas frases e para levar as frases do Registro
 * (`avisar(tipo, mensagem)`) até o Encontro. `entradas` é a lista do Registro que o chamador monta.
 */
function opcoesDe(v, rodada, entradas, extras = {}) {
  return {
    abatido: !!v.flags?.abatido,
    nome: v.nome,
    avisar: entradas ? (tipo, mensagem) => entradas.push(entradaDeLog({ rodada, tipo, combatenteId: v.id, mensagem })) : null,
    ...extras,
  };
}

/** Um verbo do motor num combatente da vista. Sem motor ou sem estado, ele fica como está. */
function verbo(v, nome, d, op = null) {
  const m = motorDe(v);
  const e = estadoNaVista(v);
  if (!m || !e) return v;
  return comEstadoNaVista(v, m[nome](e, d, op));
}

const turnoDe = (vista, id, rodada) => ({
  id, rodada, turno: vista.find((v) => v.id === id)?.sessao?.uso?.acoes?.turno ?? 0,
});

const encerraEfeitosDoTurno = (vista, turno) =>
  encerraCurasMedicinaDoTurno(encerraMobilidadeNoTurnoEmCurso(encerraCobrirSe(vista, turno.id), turno), turno);

const encerraEfeitosDaFonte = (vista, id, motivo) =>
  encerraProvocacoesDaFonte(encerraCortesNoInicioDoTurno(vista, id, motivo), id, motivo);

/* Cada chamada é um LOTE do Registro, com a marca em toda linha (rework, etapa 2, ver `registroEmOrdem` em afty-encontro.js). O
   lote de uma virada é o id dela, para a linha do turno saber que o Voltar Turno a desfaz. */
const comLog = (encontro, entradas, lote = idNovo("lote")) => ({
  ...encontro,
  log: [...entradas.map((e) => (e.lote ? e : { ...e, lote })), ...(encontro.log ?? [])].slice(0, LOG_MAX),
});

const semVirada = (encontro) => {
  if (!Object.hasOwn(encontro, "ultimaVirada")) return encontro;
  const { ultimaVirada: _fora, ...resto } = encontro;
  return resto;
};

const noEncontro = (mundo, fn) => ({ ...mundo, encontro: fn(mundo.encontro) });

const comCombatente = (mundo, id, fn) => noEncontro(mundo, (e) => ({
  ...e, combatentes: e.combatentes.map((c) => (c.id === id ? fn(c) : c)),
}));

/* A virada de rodada de uma vista inteira, com o aviso do que expirou. */
function viraRodadaNaVista(vista, derivados, rodada, entradas, extras = {}) {
  return vista.map((v) => {
    const m = motorDe(v);
    const e = estadoNaVista(v);
    if (!m || !e) return v;
    const { estado, expirou } = m.viraRodada(e, derivados[v.id] ?? null, opcoesDe(v, rodada, entradas, extras));
    for (const item of expirou ?? []) {
      entradas.push(entradaDeLog({
        rodada, tipo: LOG_TIPOS.CONDICAO, combatenteId: v.id, mensagem: `${item.nome} de ${v.nome} chegou ao fim.`,
      }));
    }
    return comEstadoNaVista(v, estado);
  });
}

/* ============================================================ */
/* A DURAÇÃO POR QUEM APLICOU (etapa 5, 2026-11-17)              */
/* ============================================================ */
/*
 * ⚠ REGRA NOVA (autor, 2026-11-17), que revoga "a duração desce para todos na virada da rodada". Só as durações em
 * rodadas (Efeitos, condições, usos, e na criatura da 2.5.2 condições e modificadores) descem, e no FIM DO TURNO DE QUEM
 * APLICOU. A virada faz só o que é por rodada (os motores ligam `descerDuracoes: false`). A tabela do que é cada coisa está
 * em ficha/ficha-sessao.js, acima de `desceDuracoesDe`.
 *
 *   - O fim de cada turno desce, em TODOS os combatentes, as entradas daquele aplicador. Na ficha dele mesmo entram também
 *     as próprias (`"proprio"`) e as de quem não está mais na luta.
 *   - Quem está Abatido ou Fora da Ordem não joga, mas a posição dele na ordem ainda dispara a descida (`pulados`).
 *   - A entrada aplicada no turno de quem aplicou só começa a descer no turno seguinte dele (a marca `aguardaFimDoTurno`,
 *     posta pela operação, ver `comAplicador` em operacoes.js, e pelos próprios verbos de turno, ver `verboDoTurno`).
 *   - Quem sai da luta (`REMOVER`) tem as entradas repassadas para quem as carrega (`repassarAplicador`).
 *   - O Nova Rodada forçado encerra os turnos que faltam: desce a de quem está na vez e a de todos que ainda iam jogar.
 */

/**
 * Um verbo de TURNO (`iniciaTurno`, `encerraTurno`) no próprio combatente. O que o verbo cria (os gatilhos `turn_start` e
 * `turn_end` da 2.5.2 põem condição e modificador) entra no turno dele, então ganha a marca: sem ela, a condição de 1 rodada
 * do `turn_end` sumiria na descida logo em seguida, e a do `turn_start` no fim do mesmo turno.
 */
function verboDoTurno(v, nome, d, op) {
  const m = motorDe(v);
  const antes = estadoNaVista(v);
  const feito = verbo(v, nome, d, op);
  const depois = estadoNaVista(feito);
  if (!m?.marcarAplicador || !antes || !depois || depois === antes) return feito;
  const marcado = m.marcarAplicador(antes, depois, { aplicadorId: APLICADOR_PROPRIO, noTurno: true });
  return marcado === depois ? feito : comEstadoNaVista(feito, marcado);
}

/** A descida do fim do turno de `aplicadorId`, em toda a vista. Combatente sem nada a descer volta o MESMO. */
function desceDoAplicador(vista, aplicadorId, derivados, rodada, entradas) {
  if (!aplicadorId) return vista;
  const presentes = new Set(vista.map((v) => v.id));
  return vista.map((v) => {
    const m = motorDe(v);
    const e = estadoNaVista(v);
    if (!m?.desceDuracoesDe || !e) return v;
    const vale = v.id === aplicadorId
      ? (a) => a === APLICADOR_PROPRIO || a === aplicadorId || !presentes.has(a)
      : (a) => a === aplicadorId;
    const { estado, expirou } = m.desceDuracoesDe(e, derivados[v.id] ?? null, { ...opcoesDe(v, rodada, entradas), vale });
    for (const item of expirou ?? []) {
      entradas.push(entradaDeLog({
        rodada, tipo: LOG_TIPOS.CONDICAO, combatenteId: v.id, mensagem: `${item.nome} de ${v.nome} chegou ao fim.`,
      }));
    }
    return estado === e ? v : comEstadoNaVista(v, estado);
  });
}

/**
 * As posições entre quem encerrou e quem joga agora, na ordem completa: `antes` vêm antes da virada (o fim da ordem) e
 * `depois` depois dela (o começo da ordem seguinte). São os Abatidos e os Fora da Ordem que a busca do próximo pulou.
 */
function puladosNaOrdem(encontro, proximoId, novaRodada) {
  const ordem = ordenarPorIniciativa(encontro.combatentes);
  const atual = ordem.findIndex((c) => c.id === encontro.ativoId);
  if (atual === -1) return { antes: [], depois: [] };
  const alvo = proximoId ? ordem.findIndex((c) => c.id === proximoId) : -1;
  if (!novaRodada) return { antes: ordem.slice(atual + 1, alvo === -1 ? ordem.length : alvo), depois: [] };
  return { antes: ordem.slice(atual + 1), depois: alvo === -1 ? [] : ordem.slice(0, alvo) };
}

/* ============================================================ */
/* A ÚLTIMA VIRADA: VOLTAR TURNO E O REABRIR EXATO (rework, etapa 2, 2026-11-23) */
/* ============================================================ */
/*
 * O Próximo Turno, a Nova Rodada e o Encerrar guardam em `encontro.ultimaVirada` o que mudaram: a Vez e a rodada de antes e de
 * depois e, por combatente, o DELTA do estado (a mesma `diferencaEstrutural` das operações: durações que desceram no fim do turno
 * de quem aplicou, recursos e Guarda de começo de rodada, recargas, a bancada que o Encerrar desliga). Voltar desfaz esses deltas
 * pela conferência ESTRITA (`aplicarDelta` com `conferir`): se qualquer caminho mudou depois da virada (alguém tomou dano, a Ficha
 * gastou um uso), nada volta e o Voltar fica indisponível. NUNCA por retrato: um retrato sobrescreveria a sessão viva da Ficha
 * (`sessao-loja`) e o que o jogador mudou na Sala.
 *
 * Um nível só: a virada nova substitui a anterior, e voltar, começar ou reabrir a apagam. Mora no Encontro, que a Sala não publica.
 */

const momento = (e) => ({ status: e.status, ativoId: e.ativoId ?? null, rodada: e.rodada });

/** A virada entre dois mundos: o delta do estado de cada combatente que mudou. */
function medirVirada(antes, depois, tipo, id) {
  const deltas = [];
  for (const c of antes.encontro.combatentes) {
    const cd = combatenteDe(depois.encontro, c.id);
    const m = motorDe(c);
    const ea = estadoDoCombatente(c, antes.sessoes);
    const ed = cd ? estadoDoCombatente(cd, depois.sessoes) : null;
    if (!m || !ea || !ed || ea === ed) continue;
    const delta = diferencaEstrutural(ea, ed, m);
    if (delta.length) deltas.push({ alvo: c.id, delta });
  }
  return { id, tipo, de: momento(antes.encontro), para: momento(depois.encontro), deltas, quando: Date.now() };
}

/** O mundo com os deltas da virada desfeitos, TUDO OU NADA. Devolve `{ mundo, ok, conflitos }`. */
function desfazerDeltasDaVirada(mundo, virada) {
  let m = mundo;
  const conflitos = [];
  for (const { alvo, delta } of virada.deltas) {
    const c = combatenteDe(m.encontro, alvo);
    const estado = c ? estadoDoCombatente(c, m.sessoes) : null;
    if (!estado) { conflitos.push({ alvo, caminho: [], motivo: c ? "fichaAusente" : "combatenteAusente" }); continue; }
    const inverso = delta.map((x) => ({ caminho: x.caminho, antes: x.depois, depois: x.antes }));
    const r = aplicarDelta(estado, inverso, { conferir: true });
    if (r.conflitos.length) { conflitos.push(...r.conflitos.map((k) => ({ alvo, ...k }))); continue; }
    m = comEstado(m, alvo, r.estado);
  }
  return conflitos.length ? { mundo, ok: false, conflitos } : { mundo: m, ok: true, conflitos: [] };
}

/** O handler com a virada medida: o lote do Registro dele leva o id dela. */
const comVirada = (m, tipo, fazer) => {
  const id = idNovo("vir");
  const depois = fazer(id);
  if (depois === m) return m;
  const virada = medirVirada(m, depois, tipo, id);
  return noEncontro(depois, (e) => ({ ...e, ultimaVirada: virada }));
};

/**
 * VOLTAR TURNO: desfaz o último Próximo Turno ou a última Nova Rodada. Puro. Devolve `{ mundo, ok, erro?, conflitos? }`, e com
 * erro o mundo volta intacto. `erro` é "Nada a Voltar", "Turno Mudou" (a Vez ou a rodada já não são as da virada),
 * "Combatente Ausente" (quem tinha a Vez saiu da luta) ou "Não Fecha" (com os caminhos que mudaram depois).
 */
export function voltarTurno(mundo) {
  const e = mundo?.encontro;
  const v = normalizarVirada(e?.ultimaVirada);
  if (!v || (v.tipo !== TIPO_DE_VIRADA.TURNO && v.tipo !== TIPO_DE_VIRADA.RODADA)) return { mundo, ok: false, erro: "Nada a Voltar" };
  if (e.status !== ENCONTRO_STATUS.ATIVO || (e.ativoId ?? null) !== v.para.ativoId || e.rodada !== v.para.rodada) {
    return { mundo, ok: false, erro: "Turno Mudou" };
  }
  const quem = v.de.ativoId ? combatenteDe(e, v.de.ativoId) : null;
  if (v.de.ativoId && !quem) return { mundo, ok: false, erro: "Combatente Ausente" };
  const r = desfazerDeltasDaVirada(mundo, v);
  if (!r.ok) return { mundo, ok: false, erro: "Não Fecha", conflitos: r.conflitos };
  const outraRodada = v.de.rodada !== v.para.rodada;
  const mensagem = quem
    ? (outraRodada ? `Turno voltado para ${quem.nome}, Rodada ${v.de.rodada}.` : `Turno voltado para ${quem.nome}.`)
    : `Turno voltado, Rodada ${v.de.rodada}.`;
  const out = noEncontro(r.mundo, (x) => comLog({ ...semVirada(x), ativoId: v.de.ativoId, rodada: v.de.rodada }, [
    entradaDeLog({ rodada: v.de.rodada, tipo: LOG_TIPOS.TURNO, combatenteId: v.de.ativoId, mensagem }),
  ]));
  return { mundo: out, ok: true, conflitos: [] };
}

/** O Voltar Turno está disponível agora? `{ pode, erro? }`, com o mesmo `erro` de `voltarTurno`. */
export function podeVoltarTurno(mundo) {
  const r = voltarTurno(mundo);
  return r.ok ? { pode: true } : { pode: false, erro: r.erro };
}

/* ============================================================ */
/* OS HANDLERS                                                   */
/* ============================================================ */

/**
 * O contador de erros da 2.5.2 (`missCounter` em 3 ou mais) derruba a criatura sozinha: o motor diz (`abateAutomatico`) e
 * o redutor liga o Abatido, que mora no combatente. Só olha os alvos da operação, como o `UPDATE_COMBAT_STATE` de hoje
 * olhava só o combatente que mudou, e só liga (nunca desliga).
 */
function abatidosPeloContador(mundo, alvos) {
  const ids = new Set((alvos ?? []).filter(Boolean));
  if (!ids.size) return mundo;
  let mudou = false;
  const combatentes = mundo.encontro.combatentes.map((c) => {
    if (!ids.has(c.id) || c.flags.abatido) return c;
    const m = motorDe(c);
    const e = estadoNaVista(c);
    if (!m?.abateAutomatico || !e || !m.abateAutomatico(e)) return c;
    mudou = true;
    return { ...c, flags: { ...c.flags, abatido: true } };
  });
  return mudou ? { ...mundo, encontro: { ...mundo.encontro, combatentes } } : mundo;
}

/** O Registro diz que a ficha foi atualizada, só se o combatente mudou. */
const registrarAtualizacao = (antes, id, depois) => {
  if (depois === antes) return antes;
  const c = combatenteDe(depois.encontro, id);
  const mudou = c && c !== combatenteDe(antes.encontro, id);
  return mudou
    ? noEncontro(depois, (e) => comLog(e, [entradaDeLog({ rodada: e.rodada, tipo: LOG_TIPOS.LIVRE, combatenteId: id, mensagem: `Ficha de ${c.nome} atualizada.` })]))
    : antes;
};

/**
 * O Encontro sem o que mede o estado ANTIGO de um combatente que trocou de estado: a pilha do Mestre e a última virada guardam
 * deltas, e o Desfazer de um dano no marcador escreveria a Vida dele por cima da sessão da ficha.
 */
function semDeltasDe(e, id) {
  const { pilhaDoMestre, ultimaVirada, ...resto } = e;
  const pilha = (pilhaDoMestre ?? []).filter((op) => op?.alvo !== id);
  return {
    ...resto,
    ...(pilha.length ? { pilhaDoMestre: pilha } : {}),
    ...(ultimaVirada ? { ultimaVirada: { ...ultimaVirada, deltas: (ultimaVirada.deltas ?? []).filter((d) => d?.alvo !== id) } } : {}),
  };
}

const FLAGS = { abatido: "abatido", foraDaOrdem: "foraDaOrdem", oculto: "foraDaOrdem" };
const LADOS = Object.values(LADO);

const HANDLERS = {
  RENOMEAR: (m, { nome }) => noEncontro(m, (e) => ({ ...e, nome })),

  /* O combatente chega PRONTO (`criarPersonagem`, `criarCriatura`, `criarMarcador`), porque nascer com os recursos
     cheios pede o derivado. A mesma ficha ligada não entra duas vezes. O ligado pode trazer a sessão da ficha. */
  ADICIONAR: (m, { combatente, sessao = null, iniciativa = null }) => {
    if (!combatente?.id || combatenteDe(m.encontro, combatente.id)) return m;
    if (ehLigado(combatente) && m.encontro.combatentes.some((c) => ehLigado(c) && c.fichaRef.id === combatente.fichaRef.id)) return m;
    const pronto = iniciativa != null ? definirIniciativa(combatente, iniciativa) : combatente;
    const comEle = noEncontro(m, (e) => ({ ...e, combatentes: renumerarCopias([...e.combatentes, pronto]) }));
    return ehLigado(pronto) && sessao ? { ...comEle, sessoes: { ...(comEle.sessoes ?? {}), [pronto.fichaRef.id]: sessao } } : comEle;
  },

  REMOVER: (m, { id }) => {
    const e = m.encontro;
    if (!combatenteDe(e, id)) return m;
    let vista = vistaDo(m);
    if (e.ativoId === id) vista = encerraEfeitosDoTurno(vista, turnoDe(vista, id, e.rodada));
    vista = encerraEfeitosDaFonte(vista, id, "fonteRemovida");
    // Etapa 5: o que ele aplicou passa a descer no turno de quem carrega.
    vista = vista.map((v) => {
      const mo = motorDe(v);
      const es = estadoNaVista(v);
      if (v.id === id || !mo?.repassarAplicador || !es) return v;
      const novo = mo.repassarAplicador(es, id);
      return novo === es ? v : comEstadoNaVista(v, novo);
    });
    const sem = devolverVista(m, vista, { remover: id });
    return noEncontro(sem, (x) => ({
      ...x, combatentes: renumerarCopias(x.combatentes), ativoId: e.ativoId === id ? null : e.ativoId,
    }));
  },

  /* A ARTE do token, em qualquer tipo de combatente (2026-12-29). Troca a arte INTEIRA (`{ midia?, forma? }`): quem muda só uma das
     duas manda a outra junto. Sem arte válida, tira a que havia. */
  DEFINIR_ARTE: (m, { id, arte = null }) => comCombatente(m, id, (c) => {
    const { arte: _antes, ...resto } = c;
    const nova = normalizarArte(arte);
    return nova ? { ...resto, arte: nova } : resto;
  }),

  /* LIGAR FICHA A UM TOKEN (2026-12-29), o inverso de adicionar e pôr no mapa. O marcador vira o `combatente` da ficha NO LUGAR: o
     mesmo id, e com ele o token, a Vez e tudo que aponta para ele. Ficam do marcador a iniciativa, o lado e as flags, a visão (a
     criatura não esconde o que já aparecia nem revela o oculto) e a arte. Vêm da ficha o nome, a Vida, a sessão e o dono. O combate
     dela não começa aqui, como no reforço. A cópia vai para o fim da lista para o Goblin #1 continuar o #1. */
  LIGAR_FICHA: (m, { id, combatente, sessao = null }) => {
    const e = m.encontro;
    const c = combatenteDe(e, id);
    if (c?.tipo !== TIPO.MARCADOR || !combatente || combatente.tipo === TIPO.MARCADOR) return m;
    if (ehLigado(combatente) && e.combatentes.some((x) => ehLigado(x) && x.fichaRef.id === combatente.fichaRef.id)) return m;
    const daFicha = combatente.iniciativa;
    const iniciativa = semIniciativa(c) ? daFicha
      : e.status === ENCONTRO_STATUS.ATIVO ? c.iniciativa : { ...c.iniciativa, mod: daFicha.mod };
    const criatura = combatente.tipo === TIPO.CRIATURA;
    const ligado = {
      ...combatente, id, iniciativa, flags: c.flags, visao: criatura ? c.visao : null, ...(c.arte ? { arte: c.arte } : {}),
    };
    const combatentes = criatura
      ? renumerarCopias([...e.combatentes.filter((x) => x.id !== id), ligado])
      : e.combatentes.map((x) => (x.id === id ? ligado : x));
    const com = noEncontro(m, (x) => ({ ...semDeltasDe(x, id), combatentes }));
    return ehLigado(ligado) && sessao ? { ...com, sessoes: { ...(com.sessoes ?? {}), [ligado.fichaRef.id]: sessao } } : com;
  },

  /* O outro caso: o personagem JÁ está no Encontro. Ele fica com a arte do marcador (se havia), e o marcador sai. O token passa antes,
     em vtt/tokens.js. Na luta, quem chegou sem iniciativa herda a do marcador, com a Vez se era dele. Quem tem a própria fica no lugar
     dela, e a Vez do marcador passa adiante, em vez de ficar vazia como no Remover. */
  LIGAR_PERSONAGEM: (m, { id, personagemId, derivados = {} }) => {
    const c = combatenteDe(m.encontro, id);
    const p = combatenteDe(m.encontro, personagemId);
    if (c?.tipo !== TIPO.MARCADOR || p?.tipo !== TIPO.PERSONAGEM) return m;
    const herda = m.encontro.status === ENCONTRO_STATUS.ATIVO && semIniciativa(p) && !semIniciativa(c);
    let com = comCombatente(m, personagemId, (x) => ({
      ...x, ...(herda ? { iniciativa: c.iniciativa } : {}), ...(c.arte ? { arte: c.arte } : {}),
    }));
    if (com.encontro.ativoId === id) {
      com = herda && jogaTurno(p) ? noEncontro(com, (e) => ({ ...e, ativoId: personagemId })) : passarTurno(com, { derivados });
    }
    return HANDLERS.REMOVER(com, { id });
  },

  DEFINIR_INICIATIVA: (m, { id, total }) => comCombatente(m, id, (c) => definirIniciativa(c, total)),

  DEFINIR_MOD: (m, { id, mod }) => comCombatente(m, id, (c) => ({ ...c, iniciativa: { ...c.iniciativa, mod: inteiro(mod, 0) } })),

  /* A rolagem chega FEITA (`rolagem`, o d20), como toda rolagem do Encontro novo. Sem ela, rola aqui, como hoje. */
  ROLAR_UMA: (m, { id, rolagem = null }) => comCombatente(m, id, (c) => {
    const r = rolagem != null ? inteiro(rolagem, 0) : d20();
    return { ...c, iniciativa: { ...c.iniciativa, rolagem: r, total: r + c.iniciativa.mod, manual: false } };
  }),

  ROLAR_TODAS: (m, { soVazias = false, rolagens = {} } = {}) => noEncontro(m, (e) => ({
    ...e,
    combatentes: e.combatentes.map((c) => {
      // Quem digitou a iniciativa à mão não é sorteado de novo.
      if (c.iniciativa.manual) return c;
      if (soVazias && c.iniciativa.rolagem > 0) return c;
      const r = rolagens[c.id] != null ? inteiro(rolagens[c.id], 0) : d20();
      return { ...c, iniciativa: { ...c.iniciativa, rolagem: r, total: r + c.iniciativa.mod, manual: false } };
    }),
  })),

  DEFINIR_LADO: (m, { id, lado }) => (LADOS.includes(lado)
    ? comCombatente(m, id, (c) => ({ ...c, flags: { ...c.flags, lado } })) : m),

  /* Só as duas flags de turno. O `oculto` antigo é lido como Fora da Ordem. */
  DEFINIR_FLAG: (m, { id, chave, valor }) => (FLAGS[chave]
    ? comCombatente(m, id, (c) => ({ ...c, flags: { ...c.flags, [FLAGS[chave]]: !!valor } })) : m),

  /* O personagem não tem visão (ver modelo.js). */
  DEFINIR_VISAO: (m, { id, visao }) => (VISAO_ORDEM.includes(visao)
    ? comCombatente(m, id, (c) => (c.tipo === TIPO.PERSONAGEM ? c : { ...c, visao })) : m),

  DEFINIR_DONO: (m, { id, dono }) => comCombatente(m, id, (c) => ({ ...c, dono: normalizarDono(dono, c.tipo) })),

  CONFIGURAR: (m, { chave, valor }) => (Object.hasOwn(CONFIG_PADRAO, chave)
    ? noEncontro(m, (e) => ({ ...e, config: { ...CONFIG_PADRAO, ...(e.config ?? {}), [chave]: !!valor } })) : m),

  /* As operações já medidas (operacoes.js). Com conflito, o mundo fica como estava. */
  OPERACAO: (m, { operacao }) => abatidosPeloContador(aplicarOperacao(m, operacao).mundo, [operacao?.alvo]),
  OPERACOES: (m, { operacoes }) => abatidosPeloContador(aplicarOperacoes(m, operacoes).mundo, (operacoes ?? []).map((o) => o?.alvo)),

  /* O aceite chega MEDIDO (`aceitarPedido` mede contra o estado da hora e devolve a operação). Se a operação não
     aplica, o pedido fica. */
  RESOLVER_PEDIDO: (m, { pedidoId, operacao }) => {
    const sem = noEncontro(m, (e) => ({ ...e, pedidos: (e.pedidos ?? []).filter((p) => p.id !== pedidoId) }));
    const r = aplicarOperacao(sem, operacao);
    return r.ok ? abatidosPeloContador(r.mundo, [operacao?.alvo]) : m;
  },
  RECUSAR_PEDIDO: (m, { pedidoId, por, em }) => {
    const r = recusarPedido(m, pedidoId, por, { agora: () => em ?? Date.now() });
    return r.ok ? r.mundo : m;
  },

  /* A MORTE DO FUNDAMENTO (DA-07) na cópia que o Encontro guarda, como hoje. O personagem ligado grava na ficha
     dele, que é trabalho do gancho (etapa 6). */
  REGISTRAR_FUNDAMENTO_PERDIDO: (m, { id, registro }) => comCombatente(m, id, (c) => {
    if (!c.ficha || ehLigado(c) || typeof registro?.invocacaoId !== "string" || !registro.invocacaoId) return c;
    const antes = c.ficha.fundamentosPerdidos;
    const fundamentosPerdidos = juntarFundamentosPerdidos(antes, [registro]);
    return fundamentosPerdidos === antes ? c : { ...c, ficha: { ...c.ficha, fundamentosPerdidos } };
  }),

  /* O ATUALIZAR DA FICHA (etapa 6b, 2026-11-17), no lugar do `EncounterSyncModal`. A ficha nova vem do inventário da lista e o
     estado da cópia fica. Na 2.5.2 é a conta do `handleSyncConfirm` do `App.jsx` (a ficha vira o `snapshot`, o máximo de Vida
     vira `hpMaxBase` e a Vida atual não passa do novo máximo). No Afty a ficha clonada é refeita, as perdas de Fundamento que a
     cópia já tinha continuam, e a sessão é aparada pelo derivado novo (`derivado`, que a tela calcula). Personagem ligado e
     marcador não têm cópia. */
  ATUALIZAR_FICHA: (m, { id, ficha, derivado = null }) => registrarAtualizacao(m, id, comCombatente(m, id, (c) => {
    if (!ficha || typeof ficha !== "object" || c.tipo !== TIPO.CRIATURA || ehLigado(c)) return c;
    const nova = JSON.parse(JSON.stringify(ficha));
    if (c.motor === MOTOR.M252) {
      const cs = c.combatState ?? {};
      const hpMax = Math.max(0, inteiro(nova.stats?.hpMax, 0));
      const ajustes = nova.combatSettings ?? c.snapshot?.combatSettings;
      return {
        ...c, snapshot: ajustes ? { ...nova, combatSettings: ajustes } : nova,
        combatState: { ...cs, hpMaxBase: hpMax, hpCurrent: Math.min(cs.hpCurrent ?? hpMax, hpMax) },
      };
    }
    const perdidos = juntarFundamentosPerdidos(nova.fundamentosPerdidos, c.ficha?.fundamentosPerdidos);
    const fichaNova = perdidos === nova.fundamentosPerdidos ? nova : { ...nova, fundamentosPerdidos: perdidos };
    const m2 = motorDe(c);
    const sessao = m2 && derivado && c.sessao ? m2.aparar(c.sessao, derivado) : c.sessao;
    return { ...c, ficha: fichaNova, sessao };
  })),

  /* Os Ajustes de Combate da 2.5.2 (Guarda Absorve Primeiro, RD Reduz o Dano) moram no `snapshot.combatSettings` da cópia, como no
     `CombatantPanel` (:1553-1559, `handleSettingsChange`). Só as duas chaves conhecidas, e só na criatura da 2.5.2. */
  AJUSTAR_COMBATE: (m, { id, ajustes }) => comCombatente(m, id, (c) => {
    if (c.motor !== MOTOR.M252 || !c.snapshot || !ajustes || typeof ajustes !== "object") return c;
    const limpos = {};
    for (const k of ["guardaAbsorbsFirst", "rdReducao"]) if (typeof ajustes[k] === "boolean") limpos[k] = ajustes[k];
    if (!Object.keys(limpos).length) return c;
    return { ...c, snapshot: { ...c.snapshot, combatSettings: { ...(c.snapshot.combatSettings ?? {}), ...limpos } } };
  }),

  RESULTADO_FUNDAMENTOS_BIBLIOTECA: (m, { falhas }) => noEncontro(m, (e) => (
    JSON.stringify(e.fundamentosSemGravar ?? []) === JSON.stringify(falhas) ? e : { ...e, fundamentosSemGravar: falhas }
  )),

  /* COMEÇAR ROLA AS VAZIAS (rework, etapa 2, autor 2026-11-18): quem está sem iniciativa (`semIniciativa`, a mesma conta do
     `validarInicio`) é sorteado aqui, antes da ordem. A rolagem chega FEITA em `rolagens` (por id), como no ROLAR_TODAS, e sem
     ela o d20 rola aqui. O Registro diz quem foi rolado e com quanto. */
  COMECAR: (m0, { derivados = {}, rolagens = {} } = {}) => {
    if (!podeTransicionar(m0.encontro.status, ENCONTRO_STATUS.ATIVO)) return m0;
    const vazias = new Set(m0.encontro.combatentes.filter(semIniciativa).map((c) => c.id));
    const m = vazias.size ? noEncontro(m0, (x) => ({
      ...x,
      combatentes: x.combatentes.map((c) => {
        if (!vazias.has(c.id)) return c;
        const r = Math.max(1, rolagens?.[c.id] != null ? inteiro(rolagens[c.id], 0) : d20());
        return { ...c, iniciativa: { ...c.iniciativa, rolagem: r, total: r + c.iniciativa.mod, manual: false } };
      }),
    })) : m0;
    const e = m.encontro;
    const roladas = e.combatentes.filter((c) => vazias.has(c.id)).map((c) => `${c.nome} (${c.iniciativa.total})`);
    const primeiro = ordenarPorIniciativa(e.combatentes).find(jogaTurno) ?? null;
    const avisos = [];
    // A rodada da sessão de cada um zera junto, e a cena começa aqui (as cascas de PE de `combate` e de `rodada`).
    const vista = encerraEfeitosDaFonte(vistaDo(m), primeiro?.id).map((v) => {
      const d = derivados[v.id] ?? null;
      const comecou = verbo(v, "iniciaCombate", d, opcoesDe(v, 1, avisos));
      return v.id === primeiro?.id ? verboDoTurno(comecou, "iniciaTurno", d, opcoesDe(v, 1, avisos, { comecoDoCombate: true })) : comecou;
    });
    const com = devolverVista(m, vista);
    return noEncontro(com, (x) => comLog({ ...semVirada(x), status: ENCONTRO_STATUS.ATIVO, rodada: 1, ativoId: primeiro?.id ?? null }, [
      ...(roladas.length ? [entradaDeLog({
        rodada: 1, tipo: LOG_TIPOS.LIVRE,
        mensagem: roladas.length === 1 ? `Iniciativa rolada no começo: ${roladas[0]}.` : `Iniciativas roladas no começo: ${roladas.join(", ")}.`,
      })] : []),
      entradaDeLog({ rodada: 1, tipo: LOG_TIPOS.RODADA, mensagem: "Combate iniciado. Rodada 1." }),
      ...avisos,
      ...(primeiro ? [entradaDeLog({ rodada: 1, tipo: LOG_TIPOS.TURNO, mensagem: `Turno de ${primeiro.nome}.`, combatenteId: primeiro.id })] : []),
    ]));
  },

  PROXIMO_TURNO: (m, acao) => comVirada(m, TIPO_DE_VIRADA.TURNO, (lote) => passarTurno(m, acao, lote)),

  NOVA_RODADA: (m, acao) => comVirada(m, TIPO_DE_VIRADA.RODADA, (lote) => forcarRodada(m, acao, lote)),

  VOLTAR_TURNO: (m) => {
    const r = voltarTurno(m);
    return r.ok ? r.mundo : m;
  },

  ENCERRAR: (m) => comVirada(m, TIPO_DE_VIRADA.ENCERRAR, (lote) => encerrar(m, lote)),

  /* REABRIR VOLTA À LUTA (rework, etapa 2, autor 2026-11-18). Do Finalizado, volta a Em Combate na MESMA rodada e na MESMA Vez.
     Primeiro tenta desfazer o Encerrar pelos deltas da última virada (a bancada volta inteira, com a Expansão e o Invencível que
     o fim desmanchou). Se alguém mexeu depois, ou o Encontro é de antes desta etapa, cada motor só religa o combate
     (`retomaCombate`), e a Vez é a de quando encerrou ou, sem ela, a do primeiro da ordem que joga. Em Combate, o Reabrir de
     sempre volta ao Planejamento. */
  REABRIR: (m) => {
    const e = m.encontro;
    if (e.status === ENCONTRO_STATUS.FINALIZADO) return reabrirALuta(m);
    return podeTransicionar(e.status, ENCONTRO_STATUS.PLANEJANDO)
      ? noEncontro(m, (x) => ({ ...semVirada(x), status: ENCONTRO_STATUS.PLANEJANDO, ativoId: null })) : m;
  },

  LEVANTAR_TODOS: (m) => noEncontro(m, (e) => ({
    ...e, combatentes: e.combatentes.map((c) => ({ ...c, flags: { ...c.flags, abatido: false } })),
  })),

  REGISTRAR: (m, { tipoLog, mensagem, combatenteId = null }) => noEncontro(m, (e) => comLog(e, [
    entradaDeLog({ rodada: e.rodada, tipo: tipoLog, mensagem, combatenteId }),
  ])),

  /* Esvazia a lista do Histórico deste Encontro (ver `limparHistorico` em operacoes.js). Não mexe em sessão nem no Registro. */
  LIMPAR_HISTORICO: (m) => limparHistorico(m),
};

/* ---------- os passos de turno, com o lote da virada ---------- */

function passarTurno(m, { derivados = {} } = {}, lote) {
  const e = m.encontro;
  if (e.status !== ENCONTRO_STATUS.ATIVO) return m;
  const { proximoId, rodada, novaRodada } = proximoTurno(e);
  const entradas = [];
  let vista = vistaDo(m);
  const turno = turnoDe(vista, e.ativoId, e.rodada);
  vista = vista.map((v) => (v.id === e.ativoId ? verboDoTurno(v, "encerraTurno", derivados[v.id] ?? null, opcoesDe(v, e.rodada, entradas)) : v));
  vista = encerraEfeitosDoTurno(vista, turno);
  /* Etapa 5: o fim do turno de quem jogou desce as durações que ele aplicou, e cada posição pulada dispara a dela no
     lugar certo da ordem. A virada não desce duração nenhuma. */
  const pulados = puladosNaOrdem(e, proximoId, novaRodada);
  vista = desceDoAplicador(vista, e.ativoId, derivados, e.rodada, entradas);
  for (const p of pulados.antes) vista = desceDoAplicador(vista, p.id, derivados, e.rodada, entradas);
  if (novaRodada) {
    vista = viraRodadaNaVista(vista, derivados, rodada, entradas);
    entradas.push(entradaDeLog({ rodada, tipo: LOG_TIPOS.RODADA, mensagem: `Rodada ${rodada} iniciada.` }));
  }
  for (const p of pulados.depois) vista = desceDoAplicador(vista, p.id, derivados, rodada, entradas);
  if (proximoId) {
    vista = encerraEfeitosDaFonte(vista, proximoId);
    vista = vista.map((v) => (v.id === proximoId ? verboDoTurno(v, "iniciaTurno", derivados[v.id] ?? null, opcoesDe(v, rodada, entradas)) : v));
    const alvo = vista.find((v) => v.id === proximoId);
    entradas.push(entradaDeLog({ rodada, tipo: LOG_TIPOS.TURNO, combatenteId: proximoId, mensagem: `Turno de ${alvo?.nome ?? "Combatente"}.` }));
  }
  const com = devolverVista(m, vista);
  return noEncontro(com, (x) => comLog({ ...x, rodada, ativoId: proximoId }, entradas, lote));
}

function forcarRodada(m, { derivados = {} } = {}, lote) {
  const e = m.encontro;
  if (e.status !== ENCONTRO_STATUS.ATIVO) return m;
  const rodada = e.rodada + 1;
  const entradas = [];
  let vista = vistaDo(m);
  const turno = turnoDe(vista, e.ativoId, e.rodada);
  vista = encerraCurasMedicinaDoTurno(encerraCobrirSe(vista, turno.id), turno);
  /* Etapa 5 (autor, 2026-11-17, "Encerra os Turnos que Faltam"): o forçado conta como o fim do turno de quem está na vez
     e de todos que ainda iam jogar nesta rodada, na ordem. Quem já jogou não desce de novo. */
  const ordem = ordenarPorIniciativa(e.combatentes);
  const atual = ordem.findIndex((c) => c.id === e.ativoId);
  if (atual !== -1) for (const c of ordem.slice(atual)) vista = desceDoAplicador(vista, c.id, derivados, e.rodada, entradas);
  vista = viraRodadaNaVista(vista, derivados, rodada, entradas, { forcada: true });
  entradas.push(entradaDeLog({ rodada, tipo: LOG_TIPOS.RODADA, mensagem: `Rodada ${rodada} forçada.` }));
  const com = devolverVista(m, vista);
  return noEncontro(com, (x) => comLog({ ...x, rodada }, entradas, lote));
}

function encerrar(m, lote) {
  const e = m.encontro;
  if (!podeTransicionar(e.status, ENCONTRO_STATUS.FINALIZADO)) return m;
  const vista = encerraCobrirSe(vistaDo(m)).map((v) => verbo(v, "encerraCombate", null));
  const com = devolverVista(m, vista);
  return noEncontro(com, (x) => comLog({ ...x, status: ENCONTRO_STATUS.FINALIZADO, ativoId: null }, [
    entradaDeLog({ rodada: e.rodada, tipo: LOG_TIPOS.RODADA, mensagem: "Combate encerrado." }),
  ], lote));
}

function reabrirALuta(m) {
  const e = m.encontro;
  const v = normalizarVirada(e.ultimaVirada);
  const doEncerrar = v?.tipo === TIPO_DE_VIRADA.ENCERRAR ? v : null;
  const exato = doEncerrar ? desfazerDeltasDaVirada(m, doEncerrar) : null;
  const base = exato?.ok ? exato.mundo : devolverVista(m, vistaDo(m).map((x) => verbo(x, "retomaCombate", null)));
  const daVez = doEncerrar?.de.ativoId ? combatenteDe(e, doEncerrar.de.ativoId) : null;
  const vez = daVez ?? ordenarPorIniciativa(e.combatentes).find(jogaTurno) ?? null;
  return noEncontro(base, (x) => comLog({ ...semVirada(x), status: ENCONTRO_STATUS.ATIVO, ativoId: vez?.id ?? null }, [
    entradaDeLog({ rodada: e.rodada, tipo: LOG_TIPOS.RODADA, mensagem: `Combate reaberto. Rodada ${e.rodada}.` }),
    ...(vez ? [entradaDeLog({ rodada: e.rodada, tipo: LOG_TIPOS.TURNO, combatenteId: vez.id, mensagem: `Turno de ${vez.nome}.` })] : []),
  ]));
}

/** As ações que o redutor conhece. */
export const ACOES_DO_REDUTOR = Object.keys(HANDLERS);

/** O mundo de um Encontro: o Encontro, as sessões das fichas ligadas e (para derivar) as fichas delas. */
export const mundoDe = (encontro, sessoes = {}, fichas = {}) => ({ encontro, sessoes, fichas });

/**
 * O redutor: `(mundo, acao) -> mundo`. Ação desconhecida devolve o mundo como
 * estava. Puro, salvo o d20 de quem rola iniciativa sem mandar a rolagem.
 */
export function redutorDoEncontro(mundo, acao) {
  const h = HANDLERS[acao?.tipo];
  return h ? h(mundo, acao) : mundo;
}

/**
 * ============================================================
 * AS AÇÕES DO VTT (tarefa T-13, 2026-12-09)
 * ============================================================
 * Plano PLANO-VTT-GRIMORIO-v1.2, seções 1.8, 2.4, 4.2, 4.4 (C-01 e C-09), 4.5 e 4.6.
 *
 * As ações do VTT mudam SÓ a chave do VTT do Encontro (`afty_vtt_v1:<encontroId>`), e as ações do Encontro
 * (lá em cima) nunca a mudam. São dois redutores com listas separadas (`ACOES_DO_REDUTOR` e `ACOES_DO_VTT`,
 * sem nome em comum): nada do VTT entra no Encontro, em `config` ou no combatente.
 *
 * O CAMINHO DA GRAVAÇÃO. A tela manda `acoes.vtt(passoDoVtt(acao))`, o encaixe do gancho (T-04): ele lê a
 * chave de agora, aplica o passo e grava no mesmo passo, sobe a `versao` de cada token que mudou e grava a
 * remoção de cada token que saiu. Por isso nenhuma ação daqui escreve `versao` nem `removidos`, e token de
 * combatente que saiu (o órfão) cai na gravação, pelo gancho.
 *
 * VOLTAR TURNO E DESFAZER NÃO MOVEM TOKEN (seções 4.5 e 4.6). Os dois são ações do Encontro e a posição não
 * mora nele, então a chave fica igual byte a byte. O movimento tem o Desfazer próprio (`DESFAZER_MOVIMENTO`),
 * pela trilha (C-09), com a precondição de valor: só volta se o token ainda está onde o movimento o deixou.
 *
 * SEM VOLTA PARA ESTE ARQUIVO (seção 6.3: depois de T-13, ninguém). Por isso estão aqui também as ações que as
 * vizinhas vão chamar: a trilha e o Desfazer do movimento (T-14), `TROCAR_PISO` (T-18), a luz presa ao token
 * (T-16, por `AJUSTAR_TOKEN`), `versaoEsperada` para Movido por Outra Pessoa (T-32), os avulsos e
 * `CONFIGURAR_VTT` (as configurações da mesa, T-14, T-17, T-37 e T-44). Quem precisar de outra forma pede ao
 * autor. A regra de quem pode mover (Livre, Só na Vez, Com Aprovação) é de T-14, nunca deste redutor.
 *
 * Recusa é erro com o texto do aviso: `aplicarAcaoDoVtt` devolve `{ ok: false, erro }`, e `passoDoVtt` lança o
 * texto, que o gancho mostra no aviso. Ação que não muda nada devolve a MESMA chave, e o gancho não grava.
 * ============================================================
 */

export const AVISOS_DO_VTT = Object.freeze({
  COMBATENTE_AUSENTE: "Combatente Ausente",
  FORA_DO_MAPA: "Token Fora do Mapa",
  POSICAO_INVALIDA: "Posição Inválida",
  /* O mesmo texto de RECUSAS_SALA.MOVIDO_POR_OUTRA_PESSOA (vtt/contrato-sala.js), que o assert confere. */
  MOVIDO_POR_OUTRA_PESSOA: "Movido por Outra Pessoa",
  MOVIMENTO_INVALIDO: "Movimento Inválido",
  NADA_A_DESFAZER: "Nada a Desfazer",
  TOKEN_MUDOU: "Token Mudou",
  AJUSTE_INVALIDO: "Ajuste Inválido",
  AVULSO_INVALIDO: "Avulso Inválido",
  AVULSO_AUSENTE: "Avulso Ausente",
  CENA_INVALIDA: "Cena Inválida",
  CONFIGURACAO_INVALIDA: "Configuração Inválida",
  MAPA_INDISPONIVEL: "Mapa Indisponível",
  ACAO_DESCONHECIDA: "Ação Desconhecida",
});
const AV = AVISOS_DO_VTT;

const recusar = (erro) => {
  throw new Error(erro);
};

const ehObjetoVtt = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/* O mesmo teto de id da C-01 (ID_MAX), e `__proto__` nunca vira chave. */
const idDoVtt = (v) => typeof v === "string" && v.length > 0 && v.length <= 128 && v !== "__proto__";
const idsDaAcao = (acao) => [...new Set((Array.isArray(acao?.ids) ? acao.ids : [acao?.id]).filter(idDoVtt))];
const tokensDa = (k) => (ehObjetoVtt(k?.tokens) ? k.tokens : {});
const tokenDe = (k, id) => (idDoVtt(id) && Object.hasOwn(tokensDa(k), id) ? tokensDa(k)[id] : null);
const avulsosDa = (k) => (Array.isArray(k?.avulsos) ? k.avulsos : []);
const trilhaDa = (k) => (Array.isArray(k?.trilha) ? k.trilha : []);
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* O combatente existe no Encontro de agora? Sem o Encontro no contexto (o Finalizado, a recuperação) quem decide é
   o gancho, pela regra do órfão. */
const noEncontroDeAgora = (ctx, id) => !ctx?.encontro || !!combatenteDe(ctx.encontro, id);

const posicaoDoToken = (t) => ({ cenaId: t.cenaId, piso: t.piso ?? null, x: t.x, y: t.y });
const mesmaPosicao = (a, b) => a.cenaId === b.cenaId && (a.piso ?? null) === (b.piso ?? null) && a.x === b.x && a.y === b.y;

/** `versaoEsperada` (a Sala, T-32): o token mudou desde que a tela o leu, e o movimento cai. */
function conferirVersao(token, acao) {
  if (acao?.versaoEsperada == null) return;
  if (!Number.isInteger(acao.versaoEsperada) || (token?.versao ?? 0) !== acao.versaoEsperada) recusar(AV.MOVIDO_POR_OUTRA_PESSOA);
}

/**
 * A posição nova em px da cena: o que a ação traz e, faltando, a cena e o piso do token de agora. Trocar de cena sem
 * dizer o piso vai para o primeiro piso (`piso` null).
 */
function posicaoNova(acao, atual = null) {
  if (acao.cenaId != null && !idDoVtt(acao.cenaId)) recusar(AV.POSICAO_INVALIDA);
  if (acao.piso != null && !idDoVtt(acao.piso)) recusar(AV.POSICAO_INVALIDA);
  const cenaId = acao.cenaId ?? atual?.cenaId ?? null;
  const piso = acao.piso !== undefined ? acao.piso : cenaId === atual?.cenaId ? atual?.piso ?? null : null;
  const p = normalizarPosicao({ cenaId, piso, x: acao.x, y: acao.y });
  if (!p) recusar(AV.POSICAO_INVALIDA);
  return { cenaId: p.cenaId, piso: p.piso, x: p.x, y: p.y };
}

/* Os campos que se ajustam no token sem mexer na posição. Posição só muda por COLOCAR, MOVER e TROCAR_PISO. */
const AJUSTES_DO_TOKEN = Object.freeze({
  escondido: (v) => typeof v === "boolean",
  elevacao: (v) => typeof v === "number" && Number.isFinite(v), // em metros, como a régua de grade.js
  tamanhoManual: (v) => v === null || TAMANHOS.includes(v),
  luzId: (v) => v === null || idDoVtt(v),
});
export const CAMPOS_AJUSTAVEIS_DO_TOKEN = Object.freeze(Object.keys(AJUSTES_DO_TOKEN));

function ajustesValidos(campos) {
  if (!ehObjetoVtt(campos)) recusar(AV.AJUSTE_INVALIDO);
  const out = {};
  for (const [k, v] of Object.entries(campos)) {
    if (!Object.hasOwn(AJUSTES_DO_TOKEN, k) || !AJUSTES_DO_TOKEN[k](v)) recusar(AV.AJUSTE_INVALIDO);
    out[k] = v;
  }
  return out;
}

const comToken = (k, id, token) => ({ ...k, tokens: { ...tokensDa(k), [id]: token } });

/* O movimento (C-09) entra no topo da trilha, com `tokenId`, `de` e `para` daqui: a tela manda o resto (opId,
   caminho, custoM, autor, modo, publico, em). O mesmo `opId` de novo é o reenvio, que não move outra vez. */
const jaNaTrilha = (k, movimento) => ehObjetoVtt(movimento) && trilhaDa(k).some((m) => m.opId === movimento.opId);
function comMovimento(k, id, de, para, movimento) {
  if (movimento == null) return k;
  if (!ehObjetoVtt(movimento)) recusar(AV.MOVIMENTO_INVALIDO);
  const n = normalizarMovimento({ ...movimento, tokenId: id, de, para, desfeito: false });
  if (!n) recusar(AV.MOVIMENTO_INVALIDO);
  return { ...k, trilha: acrescentarNaTrilha(trilhaDa(k), n) };
}

/** O Desfazer do movimento está disponível agora? `{ pode, erro?, movimento? }`. */
export function podeDesfazerMovimento(chave, opId) {
  const m = typeof opId === "string" ? trilhaDa(chave).find((x) => x.opId === opId) : null;
  if (!m || m.desfeito) return { pode: false, erro: AV.NADA_A_DESFAZER };
  const t = tokenDe(chave, m.tokenId);
  if (!t) return { pode: false, erro: AV.FORA_DO_MAPA };
  if (!mesmaPosicao(posicaoDoToken(t), m.para)) return { pode: false, erro: AV.TOKEN_MUDOU };
  return { pode: true, movimento: m };
}

/* As configurações da mesa (C-01): cada seção com os campos simples e os mapas por id (um ou dois níveis). Valor que o
   normalizador não aceita RECUSA, em vez de voltar ao padrão por baixo do pano. `null` num mapa tira a entrada. */
const CONFIG_DA_MESA = Object.freeze({
  movimento: { campos: ["modo", "limitar", "diagonal"], mapas: { excecoes: 1 }, normalizar: normalizarConfMovimento },
  automacao: { campos: ["pausada"], mapas: { itens: 1, excecoes: 2 }, normalizar: normalizarConfAutomacao },
  visao: { campos: ["revelarAoSerVisto", "compartilhadaEntreJogadores"], mapas: {}, normalizar: normalizarConfVisao },
});
export const SECOES_DA_MESA = Object.freeze(Object.keys(CONFIG_DA_MESA));

function configurarSecao(atualBruto, patch, regra) {
  if (!ehObjetoVtt(patch)) recusar(AV.CONFIGURACAO_INVALIDA);
  const atual = regra.normalizar(atualBruto);
  const nova = { ...atual };
  const conferir = [];
  for (const [campo, valor] of Object.entries(patch)) {
    if (regra.campos.includes(campo)) {
      nova[campo] = valor;
      conferir.push([[campo], valor]);
      continue;
    }
    const nivel = regra.mapas[campo];
    if (!nivel || !ehObjetoVtt(valor)) recusar(AV.CONFIGURACAO_INVALIDA);
    const mapa = { ...(ehObjetoVtt(atual[campo]) ? atual[campo] : {}) };
    for (const [id, v] of Object.entries(valor)) {
      if (!idDoVtt(id)) recusar(AV.CONFIGURACAO_INVALIDA);
      if (v === null) { delete mapa[id]; conferir.push([[campo, id], undefined]); continue; }
      if (nivel === 1) { mapa[id] = v; conferir.push([[campo, id], v]); continue; }
      if (!ehObjetoVtt(v)) recusar(AV.CONFIGURACAO_INVALIDA);
      const dentro = { ...(ehObjetoVtt(mapa[id]) ? mapa[id] : {}) };
      for (const [sub, vv] of Object.entries(v)) {
        if (!idDoVtt(sub)) recusar(AV.CONFIGURACAO_INVALIDA);
        if (vv === null) delete dentro[sub];
        else dentro[sub] = vv;
        conferir.push([[campo, id, sub], vv === null ? undefined : vv]);
      }
      if (Object.keys(dentro).length) mapa[id] = dentro;
      else delete mapa[id];
    }
    nova[campo] = mapa;
  }
  const normal = regra.normalizar(nova);
  for (const [caminho, esperado] of conferir) {
    const lido = caminho.reduce((o, k) => (ehObjetoVtt(o) && Object.hasOwn(o, k) ? o[k] : undefined), normal);
    if (lido !== esperado) recusar(AV.CONFIGURACAO_INVALIDA);
  }
  return igual(normal, atual) ? atualBruto : normal;
}

const HANDLERS_DO_VTT = {
  /* Da bandeja para o mapa (ou de volta a um lugar, se o token já está). O combatente precisa estar no Encontro.
     Reforço com a luta ativa pede iniciativa: quem pede é a tela, pelo `colocarDaBandeja` de vtt/tokens.js. */
  COLOCAR_TOKEN: (k, acao, ctx) => {
    const id = idDoVtt(acao.id) ? acao.id : null;
    if (!id || !noEncontroDeAgora(ctx, id)) recusar(AV.COMBATENTE_AUSENTE);
    const atual = tokenDe(k, id);
    if (atual) conferirVersao(atual, acao);
    if (acao.cenaId == null) recusar(AV.POSICAO_INVALIDA);
    const pos = posicaoNova({ ...acao, piso: acao.piso ?? null });
    const ajustes = ajustesValidos(Object.fromEntries(CAMPOS_AJUSTAVEIS_DO_TOKEN
      .filter((c) => acao[c] !== undefined).map((c) => [c, acao[c]])));
    const token = normalizarToken({ ...(atual ?? {}), ...ajustes, ...pos });
    return atual && igual(token, atual) ? k : comToken(k, id, token);
  },

  /* Arrastar e soltar, o teclado e a passagem para outra cena. Com `movimento`, entra na trilha (C-09). */
  MOVER_TOKEN: (k, acao, ctx) => {
    const id = idDoVtt(acao.id) ? acao.id : null;
    const atual = tokenDe(k, id);
    if (!atual) recusar(AV.FORA_DO_MAPA);
    if (!noEncontroDeAgora(ctx, id)) recusar(AV.COMBATENTE_AUSENTE);
    if (jaNaTrilha(k, acao.movimento)) return k;
    conferirVersao(atual, acao);
    const de = posicaoDoToken(atual);
    const para = posicaoNova(acao, atual);
    if (mesmaPosicao(de, para) && acao.movimento == null) return k;
    return comToken(comMovimento(k, id, de, para, acao.movimento), id, normalizarToken({ ...atual, ...para }));
  },

  /* Tirar da Cena: o combatente fica no Encontro e vai para a bandeja. Remover do Encontro chama esta também. */
  TIRAR_TOKEN: (k, acao) => {
    const ids = idsDaAcao(acao).filter((id) => tokenDe(k, id));
    if (!ids.length) return k;
    if (ids.length === 1) conferirVersao(tokenDe(k, ids[0]), acao);
    const tokens = { ...tokensDa(k) };
    for (const id of ids) delete tokens[id];
    return { ...k, tokens };
  },

  /* Esconder no Mapa, Elevação, Tamanho Manual e a luz presa ao token. `campos` só com CAMPOS_AJUSTAVEIS_DO_TOKEN. */
  AJUSTAR_TOKEN: (k, acao) => {
    const campos = ajustesValidos(acao.campos);
    if (!Object.keys(campos).length) recusar(AV.AJUSTE_INVALIDO);
    const ids = idsDaAcao(acao).filter((id) => tokenDe(k, id));
    if (!ids.length) recusar(AV.FORA_DO_MAPA);
    if (ids.length === 1) conferirVersao(tokenDe(k, ids[0]), acao);
    let saida = k;
    for (const id of ids) {
      const atual = tokenDe(saida, id);
      const novo = normalizarToken({ ...atual, ...campos });
      if (!igual(novo, atual)) saida = comToken(saida, id, novo);
    }
    return saida;
  },

  /* A cena que o Encontro está usando. `null` volta à escolha da cena. Uma cena serve a vários Encontros (D-10). */
  TROCAR_CENA: (k, { cenaId = null }) => {
    if (cenaId !== null && !idDoVtt(cenaId)) recusar(AV.CENA_INVALIDA);
    return (k.cenaAtiva ?? null) === cenaId ? k : { ...k, cenaAtiva: cenaId };
  },

  /* Um ou mais tokens para outro piso da MESMA cena (escada, alçapão, a passagem de T-18). Sem posição nova, cada um
     fica no mesmo x e y. `posicoes` (por id) ou `x` e `y` (um token só) dão o lugar de chegada, e `movimentos` (por id)
     ou `movimento` (um token só) a trilha. Trocar de cena é um MOVER_TOKEN com outra `cenaId`. */
  TROCAR_PISO: (k, acao, ctx) => {
    if (acao.piso === undefined || (acao.piso !== null && !idDoVtt(acao.piso))) recusar(AV.POSICAO_INVALIDA);
    const ids = idsDaAcao(acao);
    if (!ids.length || ids.some((id) => !tokenDe(k, id))) recusar(AV.FORA_DO_MAPA);
    if (ids.some((id) => !noEncontroDeAgora(ctx, id))) recusar(AV.COMBATENTE_AUSENTE);
    const um = ids.length === 1;
    if (um) conferirVersao(tokenDe(k, ids[0]), acao);
    let saida = k;
    for (const id of ids) {
      const atual = tokenDe(saida, id);
      const lugar = ehObjetoVtt(acao.posicoes) && Object.hasOwn(acao.posicoes, id) ? acao.posicoes[id]
        : um && acao.x !== undefined ? { x: acao.x, y: acao.y } : { x: atual.x, y: atual.y };
      const mov = ehObjetoVtt(acao.movimentos) && Object.hasOwn(acao.movimentos, id) ? acao.movimentos[id] : um ? acao.movimento : undefined;
      if (jaNaTrilha(saida, mov)) continue;
      const de = posicaoDoToken(atual);
      const para = posicaoNova({ cenaId: atual.cenaId, piso: acao.piso, x: lugar?.x, y: lugar?.y }, atual);
      if (mesmaPosicao(de, para) && mov == null) continue;
      saida = comToken(comMovimento(saida, id, de, para, mov), id, normalizarToken({ ...atual, ...para }));
    }
    return saida;
  },

  /* O Desfazer do movimento (seção 4.5): volta ao `de` só se o token está no `para`, e marca `desfeito`. */
  DESFAZER_MOVIMENTO: (k, { opId }) => {
    const r = podeDesfazerMovimento(k, opId);
    if (!r.pode) recusar(r.erro);
    const mv = r.movimento;
    const comMarca = { ...k, trilha: trilhaDa(k).map((m) => (m.opId === opId ? { ...m, desfeito: true } : m)) };
    return comToken(comMarca, mv.tokenId, normalizarToken({ ...tokenDe(k, mv.tokenId), ...posicaoDoToken(mv.de) }));
  },

  /* Imagem solta no mapa, sem combatente (C-01, `avulsos`). O mesmo id troca o que estava. */
  COLOCAR_AVULSO: (k, { avulso }) => {
    const n = normalizarAvulso(avulso);
    if (!n || !idDoVtt(n.id)) recusar(AV.AVULSO_INVALIDO);
    const lista = avulsosDa(k);
    const i = lista.findIndex((a) => a.id === n.id);
    if (i >= 0 && igual(lista[i], n)) return k;
    return { ...k, avulsos: i >= 0 ? lista.map((a, j) => (j === i ? n : a)) : [...lista, n] };
  },
  MOVER_AVULSO: (k, acao) => {
    const a = avulsosDa(k).find((x) => x.id === acao.id);
    if (!a) recusar(AV.AVULSO_AUSENTE);
    const para = posicaoNova(acao, a);
    if (mesmaPosicao(posicaoDoToken(a), para)) return k;
    return { ...k, avulsos: avulsosDa(k).map((x) => (x.id === a.id ? normalizarAvulso({ ...x, ...para }) : x)) };
  },
  AJUSTAR_AVULSO: (k, { id, campos }) => {
    const a = avulsosDa(k).find((x) => x.id === id);
    if (!a) recusar(AV.AVULSO_AUSENTE);
    if (!ehObjetoVtt(campos) || !Object.keys(campos).length) recusar(AV.AJUSTE_INVALIDO);
    const valido = { nome: (v) => typeof v === "string", escala: (v) => typeof v === "number" && v > 0 && Number.isFinite(v),
      midia: (v) => v === null || (typeof v === "string" && /^[0-9a-f]{64}$/.test(v)) };
    for (const [c, v] of Object.entries(campos)) if (!Object.hasOwn(valido, c) || !valido[c](v)) recusar(AV.AJUSTE_INVALIDO);
    const novo = normalizarAvulso({ ...a, ...campos });
    return igual(novo, a) ? k : { ...k, avulsos: avulsosDa(k).map((x) => (x.id === id ? novo : x)) };
  },
  TIRAR_AVULSO: (k, acao) => {
    const ids = new Set(idsDaAcao(acao));
    const lista = avulsosDa(k).filter((a) => !ids.has(a.id));
    return lista.length === avulsosDa(k).length ? k : { ...k, avulsos: lista };
  },

  /* As configurações da mesa: `{ movimento?, automacao?, visao? }`, cada uma com só o que muda. Exemplos:
     `{ movimento: { modo: "livre" } }`, `{ movimento: { excecoes: { [combatenteId]: "aprovacao" | null } } }`,
     `{ automacao: { pausada: true, itens: { [chave]: "sugerir" | null }, excecoes: { [combatenteId]: { [usoId]: modo | null } } } }`
     e `{ visao: { revelarAoSerVisto: "automatico" } }`. As funções `com*` de vtt/automacao/catalogo.js (T-37) também
     valem como passo direto de `acoes.vtt`. */
  CONFIGURAR_VTT: (k, acao) => {
    const secoes = Object.keys(acao).filter((c) => c !== "tipo");
    if (!secoes.length || secoes.some((s) => !Object.hasOwn(CONFIG_DA_MESA, s))) recusar(AV.CONFIGURACAO_INVALIDA);
    let saida = k;
    for (const s of secoes) {
      const nova = configurarSecao(k[s], acao[s], CONFIG_DA_MESA[s]);
      if (nova !== k[s]) saida = { ...saida, [s]: nova };
    }
    return saida;
  },
};

/** As ações do VTT. Nenhum nome em comum com `ACOES_DO_REDUTOR`. */
export const ACOES_DO_VTT = Object.freeze(Object.keys(HANDLERS_DO_VTT));

/**
 * Aplica uma ação do VTT na chave (já lida e normalizada pelo gancho). Puro. Devolve `{ ok, chave, mudou }` ou
 * `{ ok: false, chave, erro }`, com a chave de entrada intacta. Sem mudança, `chave` é o MESMO objeto da entrada.
 * `contexto.encontro` é o Encontro de agora, que o gancho manda.
 */
export function aplicarAcaoDoVtt(chave, acao, contexto = {}) {
  const h = HANDLERS_DO_VTT[acao?.tipo];
  if (!h) return { ok: false, chave, erro: AV.ACAO_DESCONHECIDA };
  if (!ehObjetoVtt(chave)) return { ok: false, chave, erro: AV.MAPA_INDISPONIVEL };
  try {
    const nova = h(chave, acao, contexto ?? {});
    return { ok: true, chave: nova, mudou: nova !== chave };
  } catch (e) {
    return { ok: false, chave, erro: e?.message ?? String(e) };
  }
}

/** O redutor do VTT: `(chave, acao, contexto) -> chave`. Ação desconhecida ou recusada devolve a chave como estava. */
export function redutorDoVtt(chave, acao, contexto = {}) {
  return aplicarAcaoDoVtt(chave, acao, contexto).chave;
}

/** O passo para `acoes.vtt` do gancho (T-04). A recusa vira o aviso da tela. */
export const passoDoVtt = (acao) => (chave, contexto) => {
  const r = aplicarAcaoDoVtt(chave, acao, contexto);
  if (!r.ok) throw new Error(r.erro);
  return r.chave;
};

/* VTT dos Encontros, MACROS: o intérprete da macro (C-12), o disparo por evento (C-14) e a macro Explosão em Área.
   Tarefa T-46, 2026-12-20. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.10, 4.4 (C-12 a C-14, C-19) e 4.5.

   MACRO É DADO, nunca JavaScript. A forma, os ids e o normalizador são de T-03 (./contrato-macro.js), e este módulo só os
   usa: macro que não passa em `normalizarMacro` não roda. O intérprete lê os passos e chama as operações de hoje
   (../operacoes.js) e os itens da automação (T-39 para a área, T-40 para o dano no alvo). Nenhum número de regra mora
   aqui: a RD, a Resistência, a metade do TR e o tipo entre as edições vêm do item Dano e Cura Aplicados de T-40.

   ============================================================
   UMA EXECUÇÃO POR EVENTO CANÔNICO E VERSÃO DA MACRO
   ============================================================
   - O id da execução é `idDaExecucao(origem, macro)`: a origem é o id do evento canônico (`<opId>:<tipo>:<posicao>`) na
     macro de evento e o `opId` do clique na macro manual. Nunca sorteado.
   - Cada passo grava com o id `opIdDoPasso(execucao, passo)`, e o passo que age em cada alvo com
     `opIdDoPasso(execucao, passo, alvo)`, a posição do alvo na escolha. A operação aplicada TEM esse id, e o `grupo` dela é
     o id da execução.
   - GRAVAR. O intérprete não fala com o banco: quem chama passa `gravar(opId, resultado, { especie })`, que devolve
     `{ resultado, repetido }`. É a forma de `gravar_operacao` no modelo 2 (T-28): o primeiro a gravar vence, e o repetido
     devolve a qualquer Mestre o resultado gravado. Erro ou exceção em `gravar` para a execução ali (a queda), e o mundo
     volta com os passos já aplicados. Sem `gravar`, `gravadorEmMemoria(execucao)` guarda no próprio registro da execução.
   - O QUE GRAVA. Escolher (a lista de alvos, NA ORDEM, porque a posição vira o sufixo do id) e Rolar (os dados de cada
     rolagem), os dois na espécie `rolagem`, com o objeto `rolagem` que o SQL exige, e Operar (a operação medida, na espécie
     `operacao`, ou o pedido, na `pedido`, que o SQL guarda sem o campo `pedido`). Se e Registrar não gravam: saem do que
     já foi gravado. EXCETO (T-46, 2026-12-21): Registrar e a linha Dano Anulado (o alvo cujo dano as defesas absorveram
     inteiro, sem operação) gravam como rolagem informativa (`rolagem: { tipo: "info", rotulo, total: 0 }`), a forma que o
     Registro da Sala já mostra. A Escolha do Mestre grava escondida. A definição da macro e os parâmetros são do
     MESTRE, e a operação chega a quem é dono do alvo (T-47, 2026-12-22): nunca vão nela. Vão na Escolha, que é escondida, ou,
     na macro que não começa por Escolher, na ABERTURA, uma linha escondida com o id do passo seguinte ao último. É por elas
     que outro Mestre retoma sem ter a macro. Na de um jogador a definição é dele e segue no primeiro registro. A execução com
     `execucao.desfeita` não roda de novo, a operação desfeita nunca é reaplicada pelo reenvio, e a origem fora do
     alfabeto da Sala (`origemDaSala`) recusa a execução.
   - RETOMAR. Outro Mestre que roda a mesma execução recebe os passos gravados como repetidos e segue com os mesmos alvos, os
     mesmos dados e os mesmos parâmetros (`parametros` viaja em todo registro, e o gravado vence o local). Quem não sabe os
     parâmetros (não foi ele quem clicou) passa em `execucao` o registro relido, e eles saem de lá antes da conferência. A operação
     gravada que o mundo dele já tem (no histórico do alvo, na pilha do Mestre ou nos pedidos) não é aplicada de novo. A
     que ele não tem (a resposta se perdeu depois da gravação) é aplicada pela pré-condição do delta, que recusa o caminho
     que não está mais como o `antes`: assim uma operação já aplicada e fora da pilha (teto de 50) não entra duas vezes.

   ============================================================
   OS PASSOS (a forma é a de T-03)
   ============================================================
   escolher   alvos: `contexto.alvos` (a seleção). token: `contexto.token`. gabarito: as células de
              `celulasDoGabarito` (T-15) a partir de `contexto.origem` (`{ c, l, lado }`, o espaço) ou `contexto.ponto`
              (`{ c, l }`, um quadrado) e, no Cone e na Linha, `contexto.ate`. Os alvos saem de `alvosDaArea` (T-39) com
              os `contexto.tokens` do piso e a `contexto.grade` da cena. O `raioM` da macro é o `tamanhoM` de T-15, que conta
              da borda do espaço de origem.
   rolar      fórmula: a notação de dados (`6d6`, `2d8+3`), pelo rolador da 2.5.2 com o `rng` do contexto. uso:
              `tr_<teste>` rola o Teste de Resistência pelo motor dono (a resistência do derivado no Afty, o painel na 2.5.2),
              do alvo com `porAlvo` e de quem executa sem ele. Alvo sem aquele teste fica de fora da execução, com o aviso
              Teste Indisponível. `ataque:<uso>` e `dano:<uso>` rolam o Acerto e o Dano de um uso da ficha de quem executa
              (`linha:<id>` do Afty, `acao:<id>` da 2.5.2, os ids de `usosDoCombatente`), Uso Indisponível sem ele.
   operar     a operação real, com o valor pela DSL de automação, arredondado para baixo e nunca negativo. Valor zero não
              opera (é como a macro escolhe o ramo de cada alvo). `porAlvo` opera em cada alvo, e sem ele em quem executa
              (`autor.combatente`). `dano` e `danoMetade` passam pelo item Dano e Cura Aplicados de T-40, com o tipo nas
              chaves do Afty (DR-18 para alvo da 2.5.2) e a metade como o sucesso no TR: sai a operação `dano` (ou `alma`) que
              o motor do alvo mede. `cura`, `gastarPe`, `recuperarPe`, `descansar` e `alma` (em dano) vão direto ao verbo.
              O dano no alvo do Afty vai com a entrada completa da ficha (`entrada.recebido`, operacoes.js): Concentração,
              Fúria, primeiro acerto, Durão e a marca do id. `danoMetade` sai como `dano` com `metade: true` (autor).
              `perdaDeVida` vai ao verbo próprio (sem RD nem resistência). `condicao` leva `condicao` e `modo` (C-12,
              T-46), convertida pelo motor do alvo e barrada pela Imunidade a Condições da 2.5.2.
   se         a condição pela DSL. Falsa, pula os próximos `pular` passos. Depois de uma escolha com alvos, vale para cada
              alvo, e o passo que não é por alvo só é pulado quando todos os alvos o pulam.
   registrar  uma linha no Registro do Encontro, com o id derivado do passo (a mesma execução não a repete).

   AS VARIÁVEIS DA DSL, conferidas antes do primeiro passo (expressão com variável desconhecida recusa a macro inteira):
     os `parametros` da execução (números, como a `cd`), `alvos` (quantos), `rolagem_<n>` (o total do Rolar do passo n,
     o do alvo quando o passo foi por alvo) e `rolagem` (o total do último Rolar).

   PERMISSÕES. A macro roda com as de quem executa: `operar` de ../operacoes.js já transforma em pedido a mudança no que
   não é de quem executa, e recusa o espectador. Ela lê só o que quem executa recebe: os `tokens` do contexto são os da
   vista dele (no jogador, a vista projetada).

   DESFAZER DA EXECUÇÃO (`desfazerExecucao`): todas as operações dela, da última para a primeira, num mundo só. Tudo ou
   nada, e desfazer de novo não faz nada. O id de cada Desfazer é derivado do id da operação desfeita. Com o registro
   guardado (`{ execucao }`) as operações saem dele, e a pilha do Mestre (teto 50) não corta a execução.

   Este módulo não grava no aparelho nem na nuvem e não guarda as execuções: quem guarda é macros-execucoes.js. */

/* Os motores entram PRIMEIRO, pela mesma porta do modelo e das operações (o afty-derive resolve o ciclo). */
import { motorDe, motor252 } from "../motores/index";
import {
  operar, aplicarOperacao, registrarPedido, prepararDesfazerDaOperacao, historicoDe, pilhaDoMestreDe, pedidosDe, ESTADO_PEDIDO,
  TIPO_OPERACAO,
} from "../operacoes";
import { combatenteDe, estadoDoCombatente, normalizarAutor } from "../modelo";
import { LOG_TIPOS, LOG_MAX } from "../afty-encontro";
import { evalNumber, evalBoolean, validateExpression, normalizarVariavel } from "../../afty-dsl";
import { rolarTeste } from "../../ficha/ficha-rolagem";
import { gruposDaNotacao } from "../../ui/rolagem-252";
import {
  normalizarMacro, normalizarExecucao, idDaExecucao, opIdDoPasso, eventosDoLance, GATILHO_MANUAL, origemDaSala,
} from "./contrato-macro.js";
import { celulasDoGabarito } from "./ferramentas/gabaritos.js";
import { alvosDaArea } from "./automacao/area.js";
import {
  ITENS_DO_ATAQUE, rolarDanoDoUso, rolarAtaqueDoUso, rolarTRDoAlvo252, rolagemParaPasso, condicaoNoMotorDoAlvo, AVISO_CONDICAO_SEM_PAR,
} from "./automacao/ataque.js";
import { consumirUso, usosDoCombatente } from "./automacao/ataque-no-mapa.js";
import { TIPOS_DANO } from "../../afty-equipamentos";

const T = TIPO_OPERACAO;

/* ============================================================ */
/* TEXTOS DE TELA (Title Case, sem ponto e vírgula)              */
/* ============================================================ */

export const AVISOS_DA_MACRO = Object.freeze({
  MACRO_INVALIDA: "Macro Inválida",
  SEM_ORIGEM: "Execução Sem Origem",
  EXPRESSAO_INVALIDA: "Expressão Inválida",
  FORMULA_INVALIDA: "Fórmula Inválida",
  USO_INDISPONIVEL: "Uso Indisponível",
  OPERACAO_SEM_DADOS: "Operação Sem Dados",
  TESTE_INDISPONIVEL: "Teste Indisponível",
  SEM_COMBATENTE: "Sem Combatente de Quem Executa",
  SEM_ALVOS: "Sem Alvos",
  PASSO_NAO_FECHA: "Passo Gravado Não Fecha",
  GRAVACAO_FALHOU: "Gravação Falhou",
  NADA_A_DESFAZER: "Nada a Desfazer",
  ORIGEM_FORA_DO_ALFABETO: "Origem Fora do Alfabeto",
  EXECUCAO_DESFEITA: "Execução Desfeita",
  IMUNE_A_CONDICAO: "Imune a Condição",
});

/** Teto de parâmetros de uma execução. */
export const PARAMETROS_MAX = 32;
/** Os nomes que a execução escreve, e que um parâmetro não pode tomar. */
const RESERVADAS = /^(alvos|rolagem(_\d+)?)$/;
const USO_DE_TR = /^tr_([a-z]{1,32})$/;
/* Rolar pelo uso da ficha (T-46, aprovado pelo autor): `ataque:<uso>` rola o Acerto e `dano:<uso>` o Dano da linha do Afty
   (`linha:<id>`) ou da Ação da 2.5.2 (`acao:<id>`) de quem executa, com o id de `usosDoCombatente` (automacao/ataque-no-mapa.js). */
const USO_DA_FICHA = /^(ataque|dano):([A-Za-z0-9_.:-]{1,120})$/;
const usoValido = (uso) => USO_DE_TR.test(uso) || USO_DA_FICHA.test(uso);

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehInteiro = (v) => Number.isInteger(v);
const clonar = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const valorNaoNegativo = (v) => Math.max(0, Math.floor(Number.isFinite(v) ? v : 0));

/* ============================================================ */
/* PARÂMETROS E VARIÁVEIS                                        */
/* ============================================================ */

/** Os parâmetros da execução: só número finito, nome de variável da DSL, sem os nomes reservados. */
export function normalizarParametros(bruto) {
  const out = {};
  if (!ehObjeto(bruto)) return out;
  for (const [k, v] of Object.entries(bruto)) {
    if (Object.keys(out).length >= PARAMETROS_MAX) break;
    const nome = normalizarVariavel(k);
    if (!nome || nome === "__proto__" || RESERVADAS.test(nome) || typeof v !== "number" || !Number.isFinite(v)) continue;
    out[nome] = v;
  }
  return out;
}

/* Os parâmetros que um registro gravado traz: no próprio registro, ou na `entrada.macro` da operação. */
function parametrosDe(gravado) {
  if (ehObjeto(gravado?.parametros)) return normalizarParametros(gravado.parametros);
  if (ehObjeto(gravado?.entrada?.macro?.parametros)) return normalizarParametros(gravado.entrada.macro.parametros);
  return null;
}

/** Os parâmetros do primeiro passo gravado da execução que os traz, ou null. */
export function parametrosDoRegistro(execucao) {
  const e = normalizarExecucao(execucao);
  for (const p of e?.passos ?? []) {
    const lidos = parametrosDe(p.resultado);
    if (lidos) return lidos;
  }
  return null;
}

/* As variáveis conhecidas em cada passo, para a conferência antes da execução. */
function conferirExpressoes(macro, parametros) {
  const conhecidas = new Set([...Object.keys(parametros), "alvos"]);
  let rolou = false;
  for (let i = 0; i < macro.passos.length; i++) {
    const p = macro.passos[i];
    const tipo = Object.keys(p)[0];
    const b = p[tipo];
    const expressao = tipo === "operar" ? b.valor : tipo === "se" ? b.condicao : null;
    if (expressao !== null) {
      const conhecidasAqui = rolou ? new Set([...conhecidas, "rolagem"]) : conhecidas;
      const v = validateExpression(expressao, conhecidasAqui);
      if (!v.ok) return { passo: i, aviso: AVISOS_DA_MACRO.EXPRESSAO_INVALIDA, detalhe: v.error ?? null };
    }
    if (tipo === "rolar") {
      if (b.formula && !gruposDaNotacao(b.formula)) return { passo: i, aviso: AVISOS_DA_MACRO.FORMULA_INVALIDA };
      if (b.uso && !usoValido(b.uso)) return { passo: i, aviso: AVISOS_DA_MACRO.USO_INDISPONIVEL };
      conhecidas.add(`rolagem_${i}`);
      rolou = true;
    }
    if (tipo === "operar" && b.tipo === T.CONDICAO && !b.condicao) return { passo: i, aviso: AVISOS_DA_MACRO.OPERACAO_SEM_DADOS };
  }
  return null;
}

/* ============================================================ */
/* GRAVAÇÃO                                                      */
/* ============================================================ */

/**
 * O gravador sem Sala: guarda no registro da execução (C-12, `{ idExecucao, passos: [{ opId, resultado }] }`). O primeiro a
 * gravar vence e o repetido devolve o gravado, como `gravar_operacao`. `registro()` devolve o registro atual.
 */
export function gravadorEmMemoria(execucao = null) {
  const base = normalizarExecucao(execucao);
  const passos = new Map((base?.passos ?? []).map((p) => [p.opId, p.resultado]));
  return {
    gravar(opId, resultado) {
      if (passos.has(opId)) return { resultado: clonar(passos.get(opId)), repetido: true };
      passos.set(opId, clonar(resultado));
      return { resultado: clonar(resultado), repetido: false };
    },
    registro: (idExecucao) => ({ idExecucao, passos: [...passos].map(([opId, resultado]) => ({ opId, resultado: clonar(resultado) })) }),
  };
}

/* ============================================================ */
/* O MUNDO                                                       */
/* ============================================================ */

/** A operação (ou o pedido) com este id que o mundo já tem: no histórico de um alvo, na pilha do Mestre ou nos pedidos. */
export function operacaoNoMundo(mundo, id) {
  const encontro = mundo?.encontro;
  if (!encontro || typeof id !== "string") return null;
  const naPilha = pilhaDoMestreDe(encontro).find((e) => e.id === id);
  if (naPilha) return naPilha;
  const pedido = pedidosDe(encontro).find((p) => p.id === id);
  if (pedido) return pedido;
  for (const c of encontro.combatentes ?? []) {
    const e = historicoDe(estadoDoCombatente(c, mundo.sessoes)).find((x) => x.id === id);
    if (e) return e;
  }
  // Um pedido já respondido sai da lista e fica no Registro.
  if ((encontro.log ?? []).some((l) => l?.operacaoId === id)) return { id };
  return null;
}

const motorDoCombatente = (c) => motorDe(c)?.motor ?? null;

/* O lado do combatente como o item de T-40 o lê: `{ id, motor, derivado, estado }`. */
function ladoDe(mundo, id, derivados) {
  const c = combatenteDe(mundo?.encontro, id);
  if (!c) return null;
  return { id, motor: motorDoCombatente(c), derivado: derivados?.[id] ?? null, estado: estadoDoCombatente(c, mundo.sessoes) ?? {} };
}

/* A linha de Registrar, com o id do passo. */
function comLinhaDoRegistro(mundo, opId, mensagem, em) {
  const encontro = mundo.encontro;
  const id = `log_${opId}`;
  if ((encontro.log ?? []).some((l) => l?.id === id)) return { mundo, repetido: true };
  const linha = { id, rodada: encontro.rodada, em, tipo: LOG_TIPOS.LIVRE, mensagem, combatenteId: null, operacaoId: null, lote: `lote_${opId}` };
  return { mundo: { ...mundo, encontro: { ...encontro, log: [linha, ...(encontro.log ?? [])].slice(0, LOG_MAX) } }, repetido: false };
}

/* ============================================================ */
/* AS ROLAGENS                                                   */
/* ============================================================ */

const rolarFormula = (formula, rotulo, rng) =>
  rolagemParaPasso(rolarDanoDoUso({ motor: "252", rotulo, dano: { notacao: formula } }, {}, rng));

/* O Teste de Resistência de um combatente pelo motor dono. Null quando a ficha não tem aquele teste. */
function rolarTR(lado, tipo, rng) {
  if (!lado?.derivado) return null;
  if (lado.motor === "252") return rolagemParaPasso(rolarTRDoAlvo252(lado.derivado, tipo, {}, rng));
  if (lado.motor === "afty") {
    const r = (lado.derivado.testes?.resistencias ?? []).find((x) => x?.value === tipo);
    if (!r) return null;
    return rolagemParaPasso(rolarTeste({
      rotulo: r.label ?? tipo, bonus: r.bonus ?? 0, dados: r.dadosExtras ?? [], margem: r.margemCritico ?? 20, resistenciaId: tipo,
    }, rng));
  }
  return null;
}

/* O Acerto ou o Dano de um uso da ficha de quem executa, pela mesma rolagem da automação. Null sem o uso. */
function rolarUsoDaFicha(mundo, combatenteId, derivados, uso, rng) {
  const [, tipo, id] = USO_DA_FICHA.exec(uso) ?? [];
  const c = combatenteDe(mundo?.encontro, combatenteId);
  if (!tipo || !c) return null;
  const usos = usosDoCombatente({ combatente: c, derivado: derivados?.[combatenteId] ?? null, estado: estadoDoCombatente(c, mundo.sessoes) });
  const u = usos.find((x) => x.id === id)?.uso;
  if (!u) return null;
  return rolagemParaPasso(tipo === "ataque" ? rolarAtaqueDoUso(u, {}, rng) : rolarDanoDoUso(u, {}, rng));
}

/* Rolar de um passo: a fórmula, o TR (do alvo com `porAlvo`, senão de quem executa) ou o uso da ficha de quem executa. */
function rolarDoPasso(b, { mundo, alvoId, autor, derivados, rotulo, rng }) {
  if (b.formula) return rolarFormula(b.formula, rotulo, rng);
  if (USO_DA_FICHA.test(b.uso)) return autor.combatente ? rolarUsoDaFicha(mundo, autor.combatente, derivados, b.uso, rng) : null;
  return rolarTR(ladoDe(mundo, alvoId ?? autor.combatente, derivados), USO_DE_TR.exec(b.uso)[1], rng);
}

/* ============================================================ */
/* A ESCOLHA                                                     */
/* ============================================================ */

function escolher(b, contexto) {
  const ctx = ehObjeto(contexto) ? contexto : {};
  if (b.tipo === "alvos") return { alvos: (Array.isArray(ctx.alvos) ? ctx.alvos : []).filter((a) => typeof a === "string") };
  if (b.tipo === "token") return { alvos: typeof ctx.token === "string" ? [ctx.token] : [] };
  const origem = ehObjeto(ctx.origem) ? ctx.origem : ehObjeto(ctx.ponto) ? { c: ctx.ponto.c, l: ctx.ponto.l, lado: 1 } : null;
  const gabarito = { tipo: b.gabarito.forma, origem, tamanhoM: b.gabarito.raioM, ...(ehObjeto(ctx.ate) ? { ate: ctx.ate } : {}) };
  const celulas = celulasDoGabarito(gabarito, ctx.grade);
  const area = { tipo: gabarito.tipo, alturaM: null, celulas: celulas.celulas, aviso: celulas.aviso, manual: celulas.manual, ok: celulas.ok };
  const r = alvosDaArea({ area, tokens: ctx.tokens, grade: ctx.grade, excluir: ctx.excluir, incluirEscondidos: ctx.incluirEscondidos !== false });
  if (!r.ok) return { alvos: [], aviso: r.avisos[0] ?? AVISOS_DA_MACRO.SEM_ALVOS };
  return { alvos: r.ids, origem: { c: origem.c, l: origem.l, lado: origem.lado ?? 1 } };
}

/* ============================================================ */
/* A OPERAÇÃO DE UM PASSO                                        */
/* ============================================================ */

/*
 * A intenção da operação num alvo, ou `{ falta }`. Dano e Dano pela Metade passam pelo item Dano e Cura Aplicados de T-40
 * (as defesas do alvo, a metade antes delas, a RD uma vez), e o resto vai direto ao verbo do motor.
 */
function intencaoNoAlvo(b, valor, lado, nome) {
  if (b.tipo === T.DANO || b.tipo === T.DANO_METADE) {
    const metade = b.tipo === T.DANO_METADE;
    const r = ITENS_DO_ATAQUE.danoECura({
      entrada: { alvos: [lado.id] },
      contexto: {
        alvo: lado,
        uso: { motor: "afty", rotulo: nome, dano: { tipo: b.tipoDano ?? null }, tr: metade ? { cd: 0, efeito: "metade" } : null },
        rolagens: { dano: { total: valor } },
        ...(metade ? { trResultado: "sucesso" } : {}),
      },
    });
    if (r?.faltaDado) return { falta: typeof r.faltaDado === "string" ? r.faltaDado : AVISOS_DA_MACRO.OPERACAO_SEM_DADOS };
    const ops = r?.resultado?.operacoes ?? [];
    if (ops.length !== 1) return ops.length ? { falta: AVISOS_DA_MACRO.OPERACAO_SEM_DADOS } : { nada: true, avisos: r?.avisos ?? [] };
    // Dano pela Metade continua Dano (autor, 2026-12-21): a operação é `dano` com a metade antes das defesas, e a marca
    // `metade` faz o Registro (o do aparelho e o da Sala) dizer Dano pela Metade.
    const entrada = { ...(ops[0].entrada ?? {}), ...(metade && ops[0].tipo === T.DANO ? { metade: true } : {}) };
    return { tipo: ops[0].tipo, entrada, avisos: r.avisos ?? [] };
  }
  if (b.tipo === T.ALMA) return { tipo: T.ALMA, entrada: { modo: "dano", valor }, avisos: [] };
  if (b.tipo === T.CONDICAO) return condicaoNoAlvo(b, lado);
  // Perda de Vida é operação própria: sem RD, sem resistência (Livro p.316).
  return { tipo: b.tipo, entrada: { valor }, avisos: [] };
}

/*
 * Operar Condição (T-46, decisão do autor): a condição da macro, escrita na forma do Afty, vai ao verbo `condicao` do motor do
 * alvo pela mesma conversão do uso da ficha (`condicaoNoMotorDoAlvo`). A Imunidade a Condições da 2.5.2 barra, com o aviso.
 * Condição sem par na 2.5.2 não opera e avisa. Remover usa o nome no motor do alvo.
 */
function condicaoNoAlvo(b, lado) {
  if (!b.condicao) return { falta: AVISOS_DA_MACRO.OPERACAO_SEM_DADOS };
  const par = condicaoNoMotorDoAlvo(b.condicao, "afty", lado.motor);
  if (par.semPar) return { falta: AVISO_CONDICAO_SEM_PAR };
  if (b.modo !== "remover" && lado.motor === "252") {
    if (!lado.derivado) return { falta: "Ficha sem Cálculo" };
    if (motor252.condicaoImune(lado.derivado, lado.estado ?? {}, par.condicao.name)) return { nada: true, avisos: [AVISOS_DA_MACRO.IMUNE_A_CONDICAO] };
  }
  return { tipo: T.CONDICAO, entrada: { modo: b.modo === "remover" ? "remover" : "adicionar", condicao: par.condicao }, avisos: [] };
}

/* ============================================================ */
/* O INTÉRPRETE                                                  */
/* ============================================================ */

/*
 * O intérprete é um gerador: a cada gravação ele entrega `{ opId, resultado, especie }` e recebe a resposta de `gravar`.
 * `executarMacro` o conduz com um `gravar` síncrono e `executarMacroAssincrona` com um que devolve Promise (a Sala).
 */
function* correr(mundoInicial, args, ctx) {
  const { macro: bruta, origem, autor: autorBruto, parametros: paramsBrutos = {}, contexto = {} } = args ?? {};
  const { derivados = {}, rng = Math.random, agora = Date.now } = ctx ?? {};
  const macro = normalizarMacro(bruta);
  const vazio = (erro, extra = {}) => ({
    mundo: mundoInicial, ok: false, erro, idExecucao: null, execucao: null, operacoes: [], pedidos: [], linhas: [],
    repetidos: [], aplicados: [], avisos: [], ...extra,
  });
  if (!macro) return vazio(AVISOS_DA_MACRO.MACRO_INVALIDA);
  const idExecucao = idDaExecucao(origem, macro);
  if (!idExecucao) return vazio(AVISOS_DA_MACRO.SEM_ORIGEM);
  // O id de cada passo vai à Sala, e `gravar_operacao` só aceita a origem neste alfabeto (T-46).
  if (!origemDaSala(origem)) return vazio(AVISOS_DA_MACRO.ORIGEM_FORA_DO_ALFABETO, { idExecucao });
  // A execução desfeita não roda de novo: o reenvio depois do Desfazer reaplicaria o que já se desfez.
  const desfeitas = new Set(Array.isArray(args?.execucao?.desfeitas) ? args.execucao.desfeitas.filter((x) => typeof x === "string") : []);
  if (args?.execucao?.desfeita === true) return vazio(AVISOS_DA_MACRO.EXECUCAO_DESFEITA, { idExecucao });
  const gravadosAntes = new Map((normalizarExecucao(args?.execucao)?.passos ?? []).map((p) => [p.opId, p.resultado]));
  // Quem retoma lê os parâmetros do registro gravado (`execucao`, relido da Sala), que vencem os locais.
  let parametros = parametrosDoRegistro(args?.execucao) ?? normalizarParametros(args?.execucao?.parametros ?? paramsBrutos);
  const conferencia = conferirExpressoes(macro, parametros);
  if (conferencia) return vazio(conferencia.aviso, { idExecucao, passo: conferencia.passo, detalhe: conferencia.detalhe ?? null });

  const autor = normalizarAutor(autorBruto);
  const doMestre = autor.papel === "mestre";
  let mundo = mundoInicial;
  const registro = [];
  const operacoes = [];
  const pedidos = [];
  const linhas = [];
  const repetidos = [];
  const aplicados = [];
  const avisos = new Set();
  let parametrosAdotados = false;

  /* Grava um passo. Volta `{ resultado, repetido }` ou `{ erro }` (a queda). O primeiro gravado de quem começou fixa os
     parâmetros: quem retoma adota os dele. */
  function* gravarPasso(opId, resultadoBruto, especie, { escondida = false } = {}) {
    // O primeiro registro leva a definição da macro, para outro Mestre retomar. A do Mestre só vai em registro escondido.
    // Os parâmetros dele também: na linha que a mesa lê, saem.
    const { parametros: numeros, ...semNumeros } = resultadoBruto;
    const privado = escondida || !doMestre;
    const resultado = {
      ...semNumeros, ...(privado && numeros ? { parametros: numeros } : {}), ...(privado && !registro.length && especie === "rolagem" ? { macro } : {}),
    };
    let resposta;
    try {
      resposta = yield { opId, resultado, especie, escondida };
    } catch (e) {
      return { erro: e?.message || AVISOS_DA_MACRO.GRAVACAO_FALHOU };
    }
    if (!ehObjeto(resposta) || resposta.erro) return { erro: resposta?.erro || AVISOS_DA_MACRO.GRAVACAO_FALHOU };
    const gravado = resposta.repetido ? resposta.resultado : resultado;
    if (resposta.repetido) repetidos.push(opId);
    registro.push({ opId, resultado: clonar(gravado) });
    if (!parametrosAdotados) {
      parametrosAdotados = true;
      const p = parametrosDe(gravado);
      if (p) parametros = p;
    }
    return { resultado: gravado, repetido: !!resposta.repetido };
  }

  /* A linha escondida que guarda a definição e os parâmetros. Não é passo: não entra em `execucao.passos` nem em `repetidos`. */
  function* abrir() {
    const opId = opIdDoPasso(idExecucao, macro.passos.length);
    let resposta;
    try {
      resposta = yield {
        opId, especie: "rolagem", escondida: true,
        resultado: { tipo: "info", abertura: true, rolagem: { tipo: "info", rotulo: "Macros", total: 0 }, macro, parametros },
      };
    } catch (e) {
      return { erro: e?.message || AVISOS_DA_MACRO.GRAVACAO_FALHOU, parouEm: opId };
    }
    if (!ehObjeto(resposta) || resposta.erro) return { erro: resposta?.erro || AVISOS_DA_MACRO.GRAVACAO_FALHOU, parouEm: opId };
    if (resposta.repetido) parametros = parametrosDe(resposta.resultado) ?? parametros;
    parametrosAdotados = true;
    return {};
  }

  const fim = (extra = {}) => ({
    mundo, ok: !extra.erro, idExecucao, execucao: normalizarExecucao({ idExecucao, passos: registro }), operacoes, pedidos, linhas,
    repetidos, aplicados, avisos: [...avisos], parametros, ...extra,
  });

  let alvos = null; // a escolha, na ordem
  const fora = new Set(); // alvos que ficaram de fora (Teste Indisponível)
  const globais = {}; // rolagem_<n> e rolagem
  const doAlvo = {}; // id -> { rolagem_<n>, rolagem }
  let pularGlobal = -1;
  const pularAlvo = {}; // id -> último passo pulado

  const ativos = (i) => (alvos ?? []).map((id, idx) => ({ id, idx })).filter(({ id }) => !fora.has(id) && !((pularAlvo[id] ?? -1) >= i));
  const variaveis = (id = null) => ({
    ...parametros, alvos: (alvos ?? []).length, ...globais, ...(id && doAlvo[id] ? doAlvo[id] : {}),
  });

  /* A operação desta execução que já foi desfeita (no registro guardado ou pelo Desfazer de id determinístico que o mundo tem). */
  const foiDesfeita = (id) => desfeitas.has(id) || !!operacaoNoMundo(mundo, idDoDesfazer(id));

  /* A linha Dano Anulado de um alvo, gravada como rolagem informativa com o id do passo (o Registro da Sala a mostra). */
  function* anular(opId, alvoId, linha) {
    const nome = combatenteDe(mundo.encontro, alvoId)?.nome ?? "Combatente";
    const texto = `Dano Anulado em ${nome}`;
    // Com o combatente, a Sala dá o nome dele pela visão de quem lê, e o rótulo não repete o nome. Só o Mestre o põe: a
    // rolagem com combatente que o jogador não controla é recusada.
    const info = { tipo: "info", anulado: true, alvo: alvoId, ...(doMestre ? { combatente: alvoId } : {}),
      rolagem: { tipo: "info", rotulo: doMestre ? "Dano Anulado" : texto, total: 0 }, parametros };
    const g = yield* gravarPasso(opId, info, "rolagem");
    if (g.erro) return { erro: g.erro };
    // Quem gravou primeiro mediu uma operação (o mundo dele era outro): vale a dele.
    if (g.repetido && ehObjeto(g.resultado) && g.resultado.id === opId && Array.isArray(g.resultado.delta)) {
      const ap = aplicarGravada(g.resultado);
      Object.assign(linha, { ok: ap.ok, repetido: true, erro: ap.ok ? null : AVISOS_DA_MACRO.PASSO_NAO_FECHA });
      if (ap.ok && !ap.jaTinha) { operacoes.push(g.resultado); aplicados.push(opId); }
      return {};
    }
    linha.ok = true;
    linha.anulado = true;
    linha.erro = null;
    mundo = comLinhaDoRegistro(mundo, opId, `${texto}.`, agora()).mundo;
    return {};
  }

  /* Aplica uma operação (ou registra um pedido) já medida ou gravada. */
  const aplicarGravada = (op) => {
    if (operacaoNoMundo(mundo, op.id) || foiDesfeita(op.id)) return { ok: true, jaTinha: true };
    if (op.pedido?.estado === ESTADO_PEDIDO.PENDENTE) {
      mundo = registrarPedido(mundo, op);
      return { ok: true };
    }
    const r = aplicarOperacao(mundo, op);
    if (!r.ok) return { ok: false };
    mundo = r.mundo;
    return { ok: true };
  };

  /* Um Operar num combatente, com o id do passo. */
  function* operarEm(b, i, alvoId, idx, valor, custo = null) {
    const opId = opIdDoPasso(idExecucao, i, idx) + (custo ? ":custo" : "");
    const linha = { passo: i, alvo: alvoId, opId, tipo: b.tipo, ok: false, repetido: false, pendente: false, erro: null, avisos: [] };
    linhas.push(linha);
    const ja = operacaoNoMundo(mundo, opId) ?? (foiDesfeita(opId) ? gravadosAntes.get(opId) ?? { id: opId } : null);
    if (ja) {
      Object.assign(linha, { ok: true, repetido: true });
      repetidos.push(opId);
      registro.push({ opId, resultado: clonar(ja) });
      return {};
    }
    const lado = ladoDe(mundo, alvoId, derivados);
    if (!lado) { linha.erro = "Combatente Ausente"; return {}; }
    let intencao;
    if (custo) {
      let pago;
      try { pago = consumirUso(lado.estado, lado.derivado, custo, mundo.encontro.rodada, opId); }
      catch (erro) { return { erro: erro.message }; }
      if (pago === lado.estado) { linha.ok = true; return {}; }
      intencao = { tipo: T.SESSAO, passo: () => pago, entrada: { rotulo: custo.rotulo } };
    } else intencao = intencaoNoAlvo(b, valor, lado, macro.nome || macro.id);
    if (intencao.falta) { linha.erro = intencao.falta; avisos.add(intencao.falta); return {}; }
    linha.avisos = [...(intencao.avisos ?? [])];
    for (const a of linha.avisos) avisos.add(a);
    if (intencao.nada) { linha.ok = true; return {}; }
    // O registro guardado já disse que o dano deste alvo foi anulado: a mesma linha, sem medir de novo.
    if (gravadosAntes.get(opId)?.anulado) return yield* anular(opId, alvoId, linha);
    const meta = {
      execucao: idExecucao, passo: i, alvo: idx, tipo: b.tipo,
      ...(doMestre ? {} : { parametros, ...(!registro.length ? { definicao: macro } : {}) }),
    };
    const r = operar(mundo, {
      tipo: intencao.tipo, passo: intencao.passo, alvo: alvoId, autor, id: opId, quando: agora(), grupo: idExecucao,
      entrada: { ...intencao.entrada, macro: meta },
    }, { derivados, agora });
    if (!r.ok) {
      linha.erro = r.erro ?? "Nada Mudou";
      // O dano todo absorvido não vira operação, mas o alvo ganha a linha dele no Registro, com o id do passo, gravada.
      if (r.semMudanca && (b.tipo === T.DANO || b.tipo === T.DANO_METADE)) return yield* anular(opId, alvoId, linha);
      return {};
    }
    const medida = r.operacao ?? r.pedido;
    const g = yield* gravarPasso(opId, medida, r.pedido ? "pedido" : "operacao");
    if (g.erro) return { erro: g.erro };
    if (!g.repetido) {
      mundo = r.mundo;
      linha.ok = true;
      linha.pendente = !!r.pendente;
      if (r.pedido) pedidos.push(r.pedido);
      else { operacoes.push(r.operacao); aplicados.push(opId); }
      return {};
    }
    // Repetido: vale o gravado, não o medido agora. O SQL guarda o pedido sem o campo `pedido`: a espécie diz que era pedido.
    const gravada = r.pedido && ehObjeto(g.resultado) && !g.resultado.pedido
      ? { ...g.resultado, pedido: { estado: ESTADO_PEDIDO.PENDENTE, em: g.resultado.quando ?? null } }
      : g.resultado;
    linha.repetido = true;
    // Quem gravou primeiro viu o dano anulado: vale a linha dele.
    if (ehObjeto(gravada) && gravada.anulado) {
      Object.assign(linha, { repetido: true, ok: true, anulado: true, erro: null });
      mundo = comLinhaDoRegistro(mundo, opId, `Dano Anulado em ${combatenteDe(mundo.encontro, alvoId)?.nome ?? "Combatente"}.`, agora()).mundo;
      return {};
    }
    if (!ehObjeto(gravada) || gravada.id !== opId) { linha.erro = AVISOS_DA_MACRO.PASSO_NAO_FECHA; avisos.add(linha.erro); return {}; }
    const ap = aplicarGravada(gravada);
    if (!ap.ok) { linha.erro = AVISOS_DA_MACRO.PASSO_NAO_FECHA; avisos.add(linha.erro); return {}; }
    linha.ok = true;
    linha.pendente = gravada.pedido?.estado === ESTADO_PEDIDO.PENDENTE;
    if (!ap.jaTinha) { if (linha.pendente) pedidos.push(gravada); else { operacoes.push(gravada); aplicados.push(opId); } }
    return {};
  }

  if (doMestre && !macro.passos[0].escolher) {
    const aberta = yield* abrir();
    if (aberta.erro) return fim(aberta);
  }
  const ataquesPagos = new Set();
  for (let i = 0; i < macro.passos.length; i++) {
    const passo = macro.passos[i];
    const tipo = Object.keys(passo)[0];
    const b = passo[tipo];
    const temAlvos = alvos !== null && alvos.length > 0;
    const ativosAqui = ativos(i);
    const pulado = pularGlobal >= i || (temAlvos && !ativosAqui.length && (alvos ?? []).some((id) => !fora.has(id)));

    if (tipo === "escolher") {
      if (pulado) continue;
      const opId = opIdDoPasso(idExecucao, i);
      const e = escolher(b, contexto);
      // Vai como rolagem: o `gravar_operacao` exige o objeto `rolagem` nessa espécie.
      const escolha = { tipo: "escolha", alvos: e.alvos, ...(e.origem ? { origem: e.origem } : {}) };
      // A escolha diz quem estava na área, inclusive o escondido: só o Mestre a lê (`escondida`, que só o Mestre grava).
      const g = yield* gravarPasso(opId, { tipo: "escolha", rolagem: escolha, parametros }, "rolagem", { escondida: doMestre });
      if (g.erro) return fim({ erro: g.erro, parouEm: opId });
      const lidos = g.resultado?.rolagem?.alvos;
      const gravados = Array.isArray(lidos) ? lidos.filter((a) => typeof a === "string") : [];
      alvos = [...new Set(gravados)];
      if (!alvos.length) avisos.add(g.repetido ? AVISOS_DA_MACRO.SEM_ALVOS : e.aviso ?? AVISOS_DA_MACRO.SEM_ALVOS);
      continue;
    }

    if (tipo === "rolar") {
      const nome = `rolagem_${i}`;
      const ficha = USO_DA_FICHA.exec(b.uso);
      if (ficha && !pulado && (!b.porAlvo || ativosAqui.length)) {
        const [, parte, id] = ficha;
        const c = combatenteDe(mundo.encontro, autor.combatente);
        const uso = c && usosDoCombatente({ combatente: c, derivado: derivados[c.id], estado: estadoDoCombatente(c, mundo.sessoes) }).find((u) => u.id === id)?.uso;
        if (!uso || !uso[parte]) return fim({ erro: AVISOS_DA_MACRO.USO_INDISPONIVEL });
        const junto = parte === "dano" && ataquesPagos.delete(id);
        if (parte === "ataque") ataquesPagos.delete(id);
        if (b.consumir !== false && !junto) {
          const r = yield* operarEm({ tipo: T.SESSAO }, i, c.id, null, null, uso);
          const linha = linhas.at(-1);
          if (r.erro || !linha.ok || linha.pendente) return fim({ erro: r.erro ?? linha.erro ?? "Custo Pendente", parouEm: linha.opId });
          if (parte === "ataque") ataquesPagos.add(id);
        }
      }
      if (b.porAlvo) {
        for (const { id, idx } of ativosAqui) {
          const opId = opIdDoPasso(idExecucao, i, idx);
          // O uso da ficha é sempre o de quem executa: com `porAlvo`, uma rolagem dele por alvo.
          const rolagem = rolarDoPasso(b, { mundo, alvoId: USO_DA_FICHA.test(b.uso ?? "") ? null : id, autor, derivados, rotulo: macro.nome || macro.id, rng });
          // Sem o teste, nada a gravar: o alvo sai da execução (a mesma ficha dá o mesmo resultado para quem retoma).
          if (!rolagem && !b.formula) {
            const aviso = USO_DA_FICHA.test(b.uso) ? AVISOS_DA_MACRO.USO_INDISPONIVEL : AVISOS_DA_MACRO.TESTE_INDISPONIVEL;
            fora.add(id); avisos.add(aviso);
            linhas.push({ passo: i, alvo: id, opId, tipo: "rolar", ok: false, repetido: false, pendente: false, erro: aviso, avisos: [] });
            continue;
          }
          const g = yield* gravarPasso(opId, { tipo: "rolagem", alvo: id, rolagem, parametros }, "rolagem");
          if (g.erro) return fim({ erro: g.erro, parouEm: opId });
          const total = g.resultado?.rolagem?.total;
          if (!ehInteiro(total)) { fora.add(id); avisos.add(AVISOS_DA_MACRO.PASSO_NAO_FECHA); continue; }
          doAlvo[id] = { ...(doAlvo[id] ?? {}), [nome]: total, rolagem: total };
        }
        continue;
      }
      if (pulado) continue;
      const opId = opIdDoPasso(idExecucao, i);
      const rolagem = rolarDoPasso(b, { mundo, alvoId: null, autor, derivados, rotulo: macro.nome || macro.id, rng });
      if (!rolagem) {
        const aviso = USO_DA_FICHA.test(b.uso ?? "") ? AVISOS_DA_MACRO.USO_INDISPONIVEL : AVISOS_DA_MACRO.TESTE_INDISPONIVEL;
        avisos.add(aviso);
        return fim({ erro: aviso, parouEm: opId });
      }
      const g = yield* gravarPasso(opId, { tipo: "rolagem", rolagem, parametros }, "rolagem");
      if (g.erro) return fim({ erro: g.erro, parouEm: opId });
      const total = g.resultado?.rolagem?.total;
      if (!ehInteiro(total)) return fim({ erro: AVISOS_DA_MACRO.PASSO_NAO_FECHA, parouEm: opId });
      globais[nome] = total;
      globais.rolagem = total;
      // O total do passo global vale também como o último Rolar de cada alvo.
      for (const id of alvos ?? []) if (doAlvo[id]) doAlvo[id].rolagem = total;
      continue;
    }

    if (tipo === "se") {
      if (temAlvos) {
        for (const { id } of ativosAqui) if (!evalBoolean(b.condicao, variaveis(id), false)) pularAlvo[id] = Math.max(pularAlvo[id] ?? -1, i + b.pular);
      } else if (!pulado && !evalBoolean(b.condicao, variaveis(), false)) {
        pularGlobal = Math.max(pularGlobal, i + b.pular);
      }
      continue;
    }

    if (tipo === "operar") {
      if (b.porAlvo) {
        if (!temAlvos) { avisos.add(AVISOS_DA_MACRO.SEM_ALVOS); continue; }
        for (const { id, idx } of ativosAqui) {
          const valor = valorNaoNegativo(evalNumber(b.valor, variaveis(id), 0));
          if (!valor) continue;
          const r = yield* operarEm(b, i, id, idx, valor);
          if (r.erro) return fim({ erro: r.erro, parouEm: opIdDoPasso(idExecucao, i, idx) });
        }
        continue;
      }
      if (pulado) continue;
      if (!autor.combatente) { avisos.add(AVISOS_DA_MACRO.SEM_COMBATENTE); continue; }
      const valor = valorNaoNegativo(evalNumber(b.valor, variaveis(), 0));
      if (!valor) continue;
      const r = yield* operarEm(b, i, autor.combatente, null, valor);
      if (r.erro) return fim({ erro: r.erro, parouEm: opIdDoPasso(idExecucao, i) });
      continue;
    }

    if (tipo === "registrar") {
      if (pulado) continue;
      const opId = opIdDoPasso(idExecucao, i);
      // Gravado como rolagem informativa (`tipo: "info"`), a forma que o Registro da Sala já mostra, com o id do passo.
      const g = yield* gravarPasso(opId, { tipo: "info", rolagem: { tipo: "info", rotulo: b.texto, total: 0 }, parametros }, "rolagem");
      if (g.erro) return fim({ erro: g.erro, parouEm: opId });
      const texto = typeof g.resultado?.rolagem?.rotulo === "string" ? g.resultado.rolagem.rotulo : b.texto;
      mundo = comLinhaDoRegistro(mundo, opId, texto, agora()).mundo;
      continue;
    }
  }
  return fim();
}

/* O gerador conduzido por um `gravar` síncrono. */
function conduzir(gen, gravar) {
  let passo = gen.next();
  while (!passo.done) {
    let resposta;
    try {
      resposta = gravar(passo.value.opId, passo.value.resultado, { especie: passo.value.especie, escondida: !!passo.value.escondida });
    } catch (e) {
      passo = gen.throw(e);
      continue;
    }
    passo = gen.next(resposta);
  }
  return passo.value;
}

/**
 * Executa uma macro, do começo, sobre o mundo do Encontro. Passos já gravados voltam como repetidos (reenvio e retomada).
 *
 * `args`: `{ macro, origem, autor, parametros?, contexto?, gravar?, execucao? }`. `origem` é o id do evento canônico ou o
 * `opId` do clique. `gravar(opId, resultado, { especie })` devolve `{ resultado, repetido }` ou `{ erro }`. Sem ele, a
 * execução grava em memória a partir de `execucao` (o registro guardado da mesma execução, para o reenvio local).
 * `contexto`: `{ alvos?, token?, origem?, ponto?, ate?, tokens?, grade?, excluir?, incluirEscondidos? }`.
 * `ctx`: `{ derivados, rng, agora }`.
 *
 * Devolve `{ mundo, ok, erro?, parouEm?, idExecucao, execucao, operacoes, pedidos, linhas, repetidos, aplicados, avisos,
 * parametros }`. Com a queda (`erro` vindo de `gravar`), o mundo traz os passos aplicados até ali.
 */
export function executarMacro(mundo, args = {}, ctx = {}) {
  const gravador = typeof args.gravar === "function" ? null : gravadorEmMemoria(args.execucao);
  const gravar = typeof args.gravar === "function" ? args.gravar : gravador.gravar;
  return conduzir(correr(mundo, args, ctx), gravar);
}

/** A mesma execução com um `gravar` que devolve Promise (a RPC `gravar_operacao` da Sala). */
export async function executarMacroAssincrona(mundo, args = {}, ctx = {}) {
  if (typeof args.gravar !== "function") return executarMacro(mundo, args, ctx);
  const gen = correr(mundo, args, ctx);
  let passo = gen.next();
  while (!passo.done) {
    let resposta;
    try {
      resposta = await args.gravar(passo.value.opId, passo.value.resultado, { especie: passo.value.especie, escondida: !!passo.value.escondida });
    } catch (e) {
      passo = gen.throw(e);
      continue;
    }
    passo = gen.next(resposta);
  }
  return passo.value;
}

/* ============================================================ */
/* O DISPARO POR EVENTO                                          */
/* ============================================================ */

/**
 * As execuções que um lance dispara: para cada evento canônico (C-14) e cada macro de evento com aquele gatilho, uma
 * execução com o id derivado. Dois eventos do mesmo tipo no mesmo lance dão duas execuções, e o mesmo lance relido dá as
 * mesmas, que `concluidas` (ids de execução já completas) tira. Versão nova da macro é outra execução.
 * Devolve `[{ idExecucao, evento, macro }]`, na ordem dos eventos e, dentro de cada um, na ordem das macros.
 */
export function execucoesDoLance(lance, macros, { encontroId = null, cenaId = null, autor = null, em = null, concluidas = [] } = {}) {
  const feitas = new Set(concluidas instanceof Set ? concluidas : Array.isArray(concluidas) ? concluidas : []);
  const deEvento = (Array.isArray(macros) ? macros : []).map(normalizarMacro).filter((m) => m && m.gatilho !== GATILHO_MANUAL);
  const out = [];
  const vistas = new Set();
  for (const evento of eventosDoLance(lance, { encontroId, cenaId, autor, em })) {
    for (const macro of deEvento) {
      if (macro.gatilho !== evento.tipo) continue;
      const idExecucao = idDaExecucao(evento.id, macro);
      if (!idExecucao || feitas.has(idExecucao) || vistas.has(idExecucao)) continue;
      vistas.add(idExecucao);
      out.push({ idExecucao, evento, macro });
    }
  }
  return out;
}

/* ============================================================ */
/* DESFAZER DA EXECUÇÃO                                          */
/* ============================================================ */

/* Um id curto e determinístico (FNV-1a de 64 bits em duas metades), no alfabeto que `gravar_operacao` aceita. */
function resumo(texto) {
  let a = 0x811c9dc5;
  let b = 0x01000193;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** O id do Desfazer de uma operação de macro: o mesmo em todo aparelho. */
export const idDoDesfazer = (operacaoId) => `dfz_${resumo(String(operacaoId))}`;

/* A posição de uma operação na execução (passo e alvo), para desfazer de trás para a frente. */
function posicaoNaExecucao(idExecucao, id) {
  const resto = id.slice(idExecucao.length + 1).replace(/:custo$/, "").split(":").map(Number);
  return { passo: resto[0] ?? 0, alvo: resto[1] ?? -1 };
}

/* As operações de uma execução que o registro guardado traz (medidas, com o delta), sem os pedidos e os Desfazer. */
function operacoesDoRegistro(execucao, idExecucao) {
  const prefixo = `${idExecucao}:`;
  const out = [];
  for (const p of normalizarExecucao(execucao)?.passos ?? []) {
    const op = p.resultado;
    if (!ehObjeto(op) || op.id !== p.opId || !p.opId.startsWith(prefixo) || typeof op.alvo !== "string") continue;
    if (!Array.isArray(op.delta) || op.tipo === T.DESFAZER || op.pedido) continue;
    out.push(op);
  }
  return out;
}

/**
 * As operações aplicadas de uma execução, da última para a primeira: as que o mundo tem (no histórico de cada alvo e na pilha
 * do Mestre) e, com `execucao`, as do registro guardado, que seguem lá depois que a pilha (teto de 50) e o histórico as
 * deixaram. A versão do mundo vence, porque ela traz a marca de desfeita.
 */
export function operacoesDaExecucao(mundo, idExecucao, { execucao = null } = {}) {
  const encontro = mundo?.encontro;
  if (!encontro || typeof idExecucao !== "string" || !idExecucao) return [];
  const prefixo = `${idExecucao}:`;
  const porId = new Map();
  const considerar = (e, alvo) => {
    if (!ehObjeto(e) || typeof e.id !== "string" || !e.id.startsWith(prefixo) || e.tipo === T.DESFAZER) return;
    if (!porId.has(e.id)) porId.set(e.id, { ...e, alvo: e.alvo ?? alvo });
  };
  for (const e of pilhaDoMestreDe(encontro)) considerar(e, e.alvo);
  for (const c of encontro.combatentes ?? []) for (const e of historicoDe(estadoDoCombatente(c, mundo.sessoes))) considerar(e, c.id);
  for (const op of operacoesDoRegistro(execucao, idExecucao)) considerar(op, op.alvo);
  return [...porId.values()]
    .map((op) => ({ op, pos: posicaoNaExecucao(idExecucao, op.id) }))
    .sort((x, y) => y.pos.passo - x.pos.passo || y.pos.alvo - x.pos.alvo)
    .map((x) => x.op);
}

/**
 * Desfaz a execução inteira: cada operação dela, da última para a primeira, num mundo só. Tudo ou nada: qualquer uma que
 * não fecha devolve o mundo de antes, com o erro e o id dela. Já desfeitas ficam como estão (a marca no histórico, o
 * Desfazer de id determinístico que o mundo tem ou `execucao.desfeitas`), então desfazer de novo não faz nada
 * (`nada: true`). Os pedidos pendentes da execução ficam para quem responde.
 *
 * `opcoes.execucao` é o registro guardado da execução (T-46): com ele a execução se desfaz inteira mesmo com mais de 50
 * operações, que a pilha do Mestre não guarda, e em outro aparelho, que nunca as teve na pilha.
 * Devolve `{ mundo, ok, operacoes, desfeitas, nada?, erro?, operacaoId?, conflitos? }`, com `desfeitas` os ids desfeitos agora.
 */
export function desfazerExecucao(mundo, idExecucao, autor, ctx = {}, { execucao = null } = {}) {
  const jaDesfeitas = new Set(Array.isArray(execucao?.desfeitas) ? execucao.desfeitas : []);
  const lista = operacoesDaExecucao(mundo, idExecucao, { execucao });
  const pendentes = lista.filter((op) => !op.desfeita && !jaDesfeitas.has(op.id) && !operacaoNoMundo(mundo, idDoDesfazer(op.id)));
  if (!pendentes.length) return { mundo, ok: true, operacoes: [], desfeitas: [], nada: true, avisos: [AVISOS_DA_MACRO.NADA_A_DESFAZER] };
  let atual = mundo;
  const operacoes = [];
  for (const op of pendentes) {
    const prep = prepararDesfazerDaOperacao(atual, op, autor, { ...ctx, gerarId: () => idDoDesfazer(op.id) });
    if (prep.erro) return { mundo, ok: false, operacoes: [], desfeitas: [], erro: prep.erro, operacaoId: op.id, conflitos: prep.conflitos ?? [] };
    const r = aplicarOperacao(atual, prep.operacao);
    if (!r.ok) return { mundo, ok: false, operacoes: [], desfeitas: [], erro: "Não Fecha", operacaoId: op.id, conflitos: r.conflitos };
    atual = r.mundo;
    operacoes.push(prep.operacao);
  }
  return { mundo: atual, ok: true, operacoes, desfeitas: pendentes.map((op) => op.id) };
}

/* ============================================================ */
/* A MACRO EXPLOSÃO EM ÁREA                                      */
/* ============================================================ */

/**
 * Explosão em Área (seção 3.10): Esfera num ponto, alvos pelo gabarito, TR de Reflexos de cada alvo contra a CD informada
 * (o parâmetro `cd` da execução), Dano na falha e Dano pela Metade no sucesso, uma linha por alvo no Registro. O dano é
 * rolado uma vez para todos. Os valores são de exemplo e editáveis: `macroExplosaoEmArea({ dano, tipoDano, raioM })`.
 *
 * Passos: 0 Escolher (Esfera), 1 Rolar o dano, 2 Rolar o TR de cada alvo, 3 Dano onde `rolagem_2 < cd`, 4 Dano pela Metade
 * onde `rolagem_2 >= cd` (o sucesso do CL1, `resolveTR`), 5 Registrar.
 */
export function macroExplosaoEmArea({ id = "explosao_em_area", versao = 1, dano = "6d6", tipoDano = "queimante", raioM = 6 } = {}) {
  return normalizarMacro({
    id,
    nome: "Explosão em Área",
    versao,
    gatilho: GATILHO_MANUAL,
    passos: [
      { escolher: { tipo: "gabarito", gabarito: { forma: "esfera", raioM } } },
      { rolar: { formula: dano } },
      { rolar: { uso: "tr_reflexos", porAlvo: true } },
      { operar: { tipo: T.DANO, valor: "rolagem_1 * (rolagem_2 < cd)", tipoDano, porAlvo: true } },
      { operar: { tipo: T.DANO_METADE, valor: "rolagem_1 * (rolagem_2 >= cd)", tipoDano, porAlvo: true } },
      { registrar: { texto: "Explosão em Área" } },
    ],
  });
}

export const MACRO_EXPLOSAO_EM_AREA = Object.freeze(macroExplosaoEmArea());

/** Os tipos de dano que o formulário da Explosão oferece (`[chave, nome]`), sem o Dano na Alma, que é outra operação. A tela
    lê daqui porque as telas do VTT não importam o motor (t-vtt-telas). */
export const TIPOS_DE_DANO_DA_MACRO = Object.freeze(Object.entries(TIPOS_DANO).filter(([chave]) => chave !== "alma"));

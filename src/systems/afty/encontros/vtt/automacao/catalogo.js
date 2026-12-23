/* VTT dos Encontros, AUTOMAÇÃO: o catálogo, os modos e a precedência (seção 2.9).
   Tarefa T-37, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9 e 4.4 (C-19).

   Importa só a folha do contrato C-19 (../contrato-automacao.js), que não importa nada, então este
   módulo não tem como entrar no ciclo do motor. Nada de modelo.js, operacoes.js ou motores/: o motor
   chega como texto ("afty" ou "252"), lido do combatente por quem chama.

   O VTT NÃO GUARDA NÚMERO DE REGRA. Este módulo decide só o MODO de cada item (Desligado, Sugerir,
   Automático) e monta o passo do Registro. O resultado (dados, crítico, RD, operações) vem do item, que
   chama o motor dono do número, e o item mora em arquivo próprio registrado em ./registro.js.

   PRECEDÊNCIA, da mais forte para a mais fraca: Pausa, Exceção por Ação, Configuração da Mesa, Padrão do
   Item. Depois dela, o item que precisa de verbo ou dado que o motor não tem cai para Desligado sozinho,
   qualquer que seja o modo calculado.

   - A Pausa só troca Automático por Sugerir. Sugerir e Desligado ficam. Como ela é a camada mais forte,
     nenhuma exceção sobe algo para Automático durante a pausa.
   - A Exceção por Ação mora em `automacao.excecoes[combatenteId][usoId]` (C-01). Ela não tem chave de
     item: vale para todos os itens daquele uso daquele combatente, e só para itens de uso (`porUso`).
     Itens do mapa (alvos, reações, revelar) nunca a veem.
   - A Mesa mora em `automacao.itens[chave]`, salvo Revelar ao Ser Visto, que a C-01 já guarda em
     `visao.revelarAoSerVisto`. Esse item lê e grava só lá.

   Nada aqui grava no aparelho nem na nuvem: as funções `com*` devolvem uma chave do VTT nova, e quem
   grava é o gancho do Encontro (T-04), pelo caminho da guarda (C-22). */

import { MODO, MOTORES, ORIGEM, CHAVE_DO_ITEM, normalizarPassoDeAutomacao } from "../contrato-automacao.js";

export { MODO, MOTORES, ORIGEM };

/** De que lado vem o motor que o item precisa. */
export const LADO = Object.freeze({ ATACANTE: "atacante", ALVO: "alvo", AMBOS: "ambos", NENHUM: "nenhum" });

/** De onde veio o modo calculado, antes da disponibilidade. */
export const CAMADA = Object.freeze({ PADRAO: "padrao", MESA: "mesa", EXCECAO: "excecao", PAUSA: "pausa" });

/** Por que o item ficou Desligado mesmo com outro modo calculado. */
export const MANUAL_PORQUE = Object.freeze({
  ITEM_DESCONHECIDO: "itemDesconhecido",
  MOTOR_DESCONHECIDO: "motorDesconhecido",
  SEM_VERBO: "semVerbo",
  SEM_DADO: "semDado",
  SEM_IMPLEMENTACAO: "semImplementacao",
  FALHA_DO_ITEM: "falhaDoItem",
});

/** O que a tela faz com cada modo efetivo. */
export const ACAO_DO_MODO = Object.freeze({
  [MODO.AUTOMATICO]: "aplicar",
  [MODO.SUGERIR]: "previa",
  [MODO.DESLIGADO]: "nada",
});

/* ============================================================ */
/* TEXTOS DE TELA (Title Case, sem ponto e vírgula)              */
/* ============================================================ */

export const ROTULOS_DE_MODO = Object.freeze({
  [MODO.DESLIGADO]: "Desligado",
  [MODO.SUGERIR]: "Sugerir",
  [MODO.AUTOMATICO]: "Automático",
});

/** Exceção por Ação, na prévia. A ordem é a da seção 2.9. */
export const EXCECOES_DE_ACAO = Object.freeze([
  Object.freeze({ modo: MODO.AUTOMATICO, rotulo: "Sempre Automático Aqui" }),
  Object.freeze({ modo: MODO.SUGERIR, rotulo: "Sempre Perguntar Aqui" }),
  Object.freeze({ modo: MODO.DESLIGADO, rotulo: "Nunca Aqui" }),
]);

export const ROTULOS_DA_PAUSA = Object.freeze({ pausar: "Pausar Automação", retomar: "Retomar", pausada: "Automação Pausada" });

export const ROTULO_ASSUMIR = "Assumir";

export const ROTULOS_DE_ORIGEM = Object.freeze({
  [ORIGEM.AUTOMATICO]: "Automático",
  [ORIGEM.SUGERIDO]: "Sugerido",
  [ORIGEM.MANUAL]: "Manual",
  [ORIGEM.AJUSTADO]: "Ajustado",
});

/* ============================================================ */
/* O CATÁLOGO                                                    */
/* ============================================================ */

/*
 * Um item por linha da tabela da seção 2.9, na mesma ordem. Tipo de Dano Entre Motores saiu da lista (autor, 2026-12-22):
 * a tradução acontece sempre, dentro do dano. Encontro salvo com `automacao.itens.tipoEntreMotores` segue abrindo, a
 * chave fica guardada e ninguém a lê.
 * - `padrao`: o Padrão Sugerido. "Manual" é Desligado. O "ligado" de Alvos pelo Mapa vira Automático
 *   (não há quarto modo, e é o que liga a escolha pelo mapa sem prévia).
 * - `lado` e `semVerboEm`: qual motor o item consulta e em que motor falta o verbo hoje. O 252 não aplica
 *   buff em aliado. Ataque, crítico e TR do 252 saíram desta lista em T-40 (2026-12-09): o motor expõe as Ações ao vivo,
 *   os TRs e a RD (`motores/m252.js`), e a rolagem é a de `ui/rolagem-252.js`, chamada por `./ataque.js`.
 * - `porUso`: a Exceção por Ação alcança o item.
 * - `rotulo`: os quatro itens que já estavam em AUTOMACOES_FUTURAS (EncontroTela.jsx) guardam o texto de
 *   lá, para a troca de T-19 não mudar a tela.
 * - `tarefa`: quem escreve o item e o registra. Buffs em Aliados ficou com T-40 (autor, 2026-12-08).
 */
const item = (chave, rotulo, padrao, lado, extra = {}) => Object.freeze({
  chave,
  rotulo,
  padrao,
  lado,
  semVerboEm: Object.freeze(extra.semVerboEm || []),
  porUso: extra.porUso !== false,
  mesaEm: extra.mesaEm || "automacao",
  avisoSemDado: extra.avisoSemDado || null,
  tarefa: extra.tarefa || null,
});

export const ITENS_DE_AUTOMACAO = Object.freeze([
  item("alvosPeloMapa", "Alvos pelo Mapa", MODO.AUTOMATICO, LADO.NENHUM, { porUso: false, tarefa: "T-39" }),
  item("alcance", "Alcance", MODO.SUGERIR, LADO.ATACANTE, { tarefa: "T-38" }),
  item("linhaDeVisao", "Linha de Visão", MODO.SUGERIR, LADO.NENHUM, { tarefa: "T-38" }),
  item("areaEmVariosAlvos", "Área em Vários Alvos", MODO.SUGERIR, LADO.NENHUM, { tarefa: "T-39" }),
  item("ataqueContraDefesa", "Rolar Contra a Defesa", MODO.SUGERIR, LADO.ATACANTE, { tarefa: "T-40" }),
  item("critico", "Crítico", MODO.AUTOMATICO, LADO.ATACANTE, { tarefa: "T-40" }),
  item("trDoAlvo", "TR do Alvo Contra a CD", MODO.SUGERIR, LADO.ALVO, { tarefa: "T-40" }),
  item("danoPorTipo", "Dano por Tipo pelas Defesas", MODO.SUGERIR, LADO.ALVO, { tarefa: "T-40" }),
  item("danoECura", "Dano e Cura Aplicados", MODO.SUGERIR, LADO.ALVO, { tarefa: "T-40" }),
  item("custosDePe", "Custos de PE", MODO.DESLIGADO, LADO.ATACANTE, { tarefa: "T-40" }),
  item("cobertura", "Cobertura, Camuflagem e Flanco", MODO.SUGERIR, LADO.ALVO, { tarefa: "T-41" }),
  item("reacoes", "Reações", MODO.SUGERIR, LADO.NENHUM, { porUso: false, tarefa: "T-42" }),
  item("buffsEmAliados", "Buffs em Aliados", MODO.SUGERIR, LADO.ATACANTE, { semVerboEm: ["252"], tarefa: "T-40" }),
  item("revelarAoSerVisto", "Revelar ao Ser Visto", MODO.SUGERIR, LADO.NENHUM, { porUso: false, mesaEm: "visao", tarefa: "T-17" }),
]);

export const ITEM_POR_CHAVE = Object.freeze(Object.fromEntries(ITENS_DE_AUTOMACAO.map((i) => [i.chave, i])));

/** Os textos de AUTOMACOES_FUTURAS e o que responde a cada um. "Confirmar Antes com Desfazer" é o modo Sugerir. */
export const EQUIVALENCIA_FUTURAS = Object.freeze({
  "Rolar Contra a Defesa": Object.freeze({ item: "ataqueContraDefesa" }),
  "Dano por Tipo pelas Defesas": Object.freeze({ item: "danoPorTipo" }),
  "Área em Vários Alvos": Object.freeze({ item: "areaEmVariosAlvos" }),
  "Buffs em Aliados": Object.freeze({ item: "buffsEmAliados" }),
  "Confirmar Antes com Desfazer": Object.freeze({ modo: MODO.SUGERIR }),
});

/** Manutenção que nunca pausa nem desliga (seção 2.9). Nenhuma destas chaves pode entrar no catálogo. */
export const MANUTENCAO_FORA_DO_CATALOGO = Object.freeze([
  "verbosDeTurno", "duracao", "iniciativaAoComecar", "abateAutomatico", "aceitarSozinho", "voltarTurno",
]);

/* ============================================================ */
/* LEITURA DA CHAVE DO VTT                                       */
/* ============================================================ */

const MODOS = Object.values(MODO);
const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const modoOuNull = (v) => (MODOS.includes(v) ? v : null);
const motorOuNull = (v) => (MOTORES.includes(v) ? v : null);
const idValido = (v) => typeof v === "string" && v.length > 0 && v !== "__proto__";
const proprio = (obj, k) => (ehObjeto(obj) && Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : undefined);

/** O modo que a mesa escolheu para o item, ou null (vale o padrão). */
function modoGravadoNaMesa(chaveVtt, it) {
  if (it.mesaEm === "visao") return modoOuNull(proprio(proprio(chaveVtt, "visao"), "revelarAoSerVisto"));
  return modoOuNull(proprio(proprio(proprio(chaveVtt, "automacao"), "itens"), it.chave));
}

/** O modo da mesa para a tela de Configurações: `{ modo, camada }`. Item desconhecido volta null. */
export function modoDaMesa(chaveVtt, chave) {
  const it = ITEM_POR_CHAVE[chave];
  if (!it) return null;
  const gravado = modoGravadoNaMesa(chaveVtt, it);
  return gravado ? { modo: gravado, camada: CAMADA.MESA } : { modo: it.padrao, camada: CAMADA.PADRAO };
}

export function automacaoPausada(chaveVtt) {
  return proprio(proprio(chaveVtt, "automacao"), "pausada") === true;
}

/** A Exceção por Ação daquele uso daquele combatente, ou null. */
export function excecaoDaAcao(chaveVtt, combatenteId, usoId) {
  if (!idValido(combatenteId) || !idValido(usoId)) return null;
  return modoOuNull(proprio(proprio(proprio(proprio(chaveVtt, "automacao"), "excecoes"), combatenteId), usoId));
}

/* ============================================================ */
/* ESCRITA (devolve uma chave nova, não grava)                   */
/* ============================================================ */

const baseDe = (chaveVtt) => (ehObjeto(chaveVtt) ? chaveVtt : {});
const automacaoDe = (chaveVtt) => {
  const a = proprio(chaveVtt, "automacao");
  return ehObjeto(a) ? a : { pausada: false, itens: {}, excecoes: {} };
};

/** Troca o modo da mesa de um item. `null` volta ao padrão. Item ou modo desconhecido devolve a mesma chave. */
export function comModoDaMesa(chaveVtt, chave, modo) {
  const it = ITEM_POR_CHAVE[chave];
  if (!it || (modo !== null && !modoOuNull(modo))) return chaveVtt;
  const base = baseDe(chaveVtt);
  if (it.mesaEm === "visao") {
    const visao = ehObjeto(base.visao) ? base.visao : {};
    return { ...base, visao: { ...visao, revelarAoSerVisto: modo || it.padrao } };
  }
  const a = automacaoDe(base);
  const itens = { ...(ehObjeto(a.itens) ? a.itens : {}) };
  if (modo === null) delete itens[chave];
  else itens[chave] = modo;
  return { ...base, automacao: { ...a, itens } };
}

/** Pausar Automação (true) e Retomar (false). */
export function comPausa(chaveVtt, pausada) {
  const base = baseDe(chaveVtt);
  return { ...base, automacao: { ...automacaoDe(base), pausada: pausada === true } };
}

/** Grava a Exceção por Ação. `null` tira. Ids ou modo inválidos devolvem a mesma chave. */
export function comExcecao(chaveVtt, combatenteId, usoId, modo) {
  if (!idValido(combatenteId) || !idValido(usoId) || (modo !== null && !modoOuNull(modo))) return chaveVtt;
  const base = baseDe(chaveVtt);
  const a = automacaoDe(base);
  const excecoes = { ...(ehObjeto(a.excecoes) ? a.excecoes : {}) };
  const porUso = { ...(ehObjeto(excecoes[combatenteId]) ? excecoes[combatenteId] : {}) };
  if (modo === null) delete porUso[usoId];
  else porUso[usoId] = modo;
  if (Object.keys(porUso).length) excecoes[combatenteId] = porUso;
  else delete excecoes[combatenteId];
  return { ...base, automacao: { ...a, excecoes } };
}

/* ============================================================ */
/* PRECEDÊNCIA                                                   */
/* ============================================================ */

/** O item tem o verbo nos motores que consulta? `{ ok, manualPorque }`. */
export function disponibilidade(it, { motorDoAtacante = null, motorDoAlvo = null } = {}) {
  const lados = it.lado === LADO.ATACANTE ? [motorOuNull(motorDoAtacante)]
    : it.lado === LADO.ALVO ? [motorOuNull(motorDoAlvo)]
      : it.lado === LADO.AMBOS ? [motorOuNull(motorDoAtacante), motorOuNull(motorDoAlvo)] : [];
  if (lados.some((m) => m === null)) return { ok: false, manualPorque: MANUAL_PORQUE.MOTOR_DESCONHECIDO };
  if (lados.some((m) => it.semVerboEm.includes(m))) return { ok: false, manualPorque: MANUAL_PORQUE.SEM_VERBO };
  return { ok: true, manualPorque: null };
}

/**
 * O modo efetivo de um item, pela precedência da seção 2.9.
 * `faltaDado`: true ou o texto do aviso, quando o item não achou o dado de que precisa.
 * `semImplementacao`: o item ainda não tem arquivo registrado (o registro passa).
 * Devolve `{ modo, calculado, camada, manualPorque, aviso }`: `calculado` é o modo antes da
 * disponibilidade, e `modo` é o que vale.
 */
export function resolverModo({
  chave, chaveVtt = null, combatenteId = null, usoId = null,
  motorDoAtacante = null, motorDoAlvo = null, faltaDado = false, semImplementacao = false,
} = {}) {
  const it = ITEM_POR_CHAVE[chave];
  if (!it) {
    return { modo: MODO.DESLIGADO, calculado: MODO.DESLIGADO, camada: CAMADA.PADRAO, manualPorque: MANUAL_PORQUE.ITEM_DESCONHECIDO, aviso: null };
  }
  let calculado = it.padrao;
  let camada = CAMADA.PADRAO;
  const mesa = modoGravadoNaMesa(chaveVtt, it);
  if (mesa) { calculado = mesa; camada = CAMADA.MESA; }
  const excecao = it.porUso ? excecaoDaAcao(chaveVtt, combatenteId, usoId) : null;
  if (excecao) { calculado = excecao; camada = CAMADA.EXCECAO; }
  if (automacaoPausada(chaveVtt) && calculado === MODO.AUTOMATICO) { calculado = MODO.SUGERIR; camada = CAMADA.PAUSA; }

  const disp = disponibilidade(it, { motorDoAtacante, motorDoAlvo });
  let manualPorque = disp.manualPorque;
  let aviso = null;
  if (!manualPorque && semImplementacao) manualPorque = MANUAL_PORQUE.SEM_IMPLEMENTACAO;
  if (!manualPorque && faltaDado) {
    manualPorque = MANUAL_PORQUE.SEM_DADO;
    aviso = typeof faltaDado === "string" && faltaDado ? faltaDado : it.avisoSemDado;
  }
  return { modo: manualPorque ? MODO.DESLIGADO : calculado, calculado, camada, manualPorque, aviso };
}

/* ============================================================ */
/* O PASSO (C-19)                                                */
/* ============================================================ */

/** A origem da linha do Registro. Assumir só existe na prévia (Sugerir). */
export function origemDoModo(modo, ajustado = false) {
  if (modo === MODO.AUTOMATICO) return ORIGEM.AUTOMATICO;
  if (modo === MODO.SUGERIR) return ajustado ? ORIGEM.AJUSTADO : ORIGEM.SUGERIDO;
  return ORIGEM.MANUAL;
}

/**
 * Monta o passo da C-19 com o modo efetivo e a origem que ele dá. O `resultado` vem do item, que o pediu
 * ao motor: aqui nada é calculado. Chave fora do catálogo volta null.
 */
export function montarPasso({ chave, modo, motorDoAtacante = null, motorDoAlvo = null, entrada = {}, resultado = {}, ajustado = false } = {}) {
  if (!ITEM_POR_CHAVE[chave] || !CHAVE_DO_ITEM.test(chave)) return null;
  const m = modoOuNull(modo) || MODO.DESLIGADO;
  return normalizarPassoDeAutomacao({
    chave,
    modoEfetivo: m,
    motorDoAtacante,
    motorDoAlvo,
    entrada,
    resultado,
    origem: origemDoModo(m, ajustado),
  });
}

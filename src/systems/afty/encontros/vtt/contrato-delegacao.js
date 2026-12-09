/* VTT dos Encontros, CONTRATO C-11: a delegação de um combatente na Sala.
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.7, 2.8 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-28 (`sala_delegacoes` e
   `sala_interno.controla`), e T-34 e T-55 usam. Toda conferência vale no SERVIDOR: este espelho
   serve para a tela e para os asserts, nunca no lugar do banco.

   O dono (ou um Mestre) delega a um jogador ativo, sem redelegação, com uma delegação ativa por
   combatente. Ativa é a que não tem `encerradaEm`. A ficha continua do dono.

   CAMPO DESCONHECIDO SAI: a delegação atravessa a fronteira com o servidor, que confere uma forma
   fechada. Padrões de D-18: Mover e Agir, até o Fim do Encontro. */

export const ESCOPO = Object.freeze({ MOVER: "mover", MOVER_E_AGIR: "moverEAgir" });
export const ATE = Object.freeze({
  FIM_DO_TURNO: "fimDoTurno", FIM_DA_RODADA: "fimDaRodada", FIM_DO_ENCONTRO: "fimDoEncontro", REVOGAR: "revogar",
});
export const MOTIVO = Object.freeze({ RETOMADA: "retomada", REVOGADA: "revogada", DEVOLVIDA: "devolvida", EXPIRADA: "expirada" });
export const PADRAO_DELEGACAO = Object.freeze({ escopo: ESCOPO.MOVER_E_AGIR, ate: ATE.FIM_DO_ENCONTRO });

const ESCOPOS = Object.values(ESCOPO);
const ATES = Object.values(ATE);
const MOTIVOS = Object.values(MOTIVO);
const ID_MAX = 128;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const idOuNull = (v) => (typeof v === "string" && v.length > 0 && v.length <= ID_MAX && v !== "__proto__" ? v : null);
const instanteOuNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 8.64e15 ? v : null);
const opcao = (v, lista, padrao) => (lista.includes(v) ? v : padrao);

/**
 * Normaliza uma delegação. Volta null sem id, combatente, quem concede e quem recebe, e quando as
 * duas contas são a mesma. O motivo só existe na encerrada.
 */
export function normalizarDelegacao(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const combatente = idOuNull(bruto.combatente);
  const de = idOuNull(bruto.de);
  const para = idOuNull(bruto.para);
  if (!id || !combatente || !de || !para || de === para) return null;
  const desde = ehObjeto(bruto.desde) ? bruto.desde : {};
  const encerradaEm = instanteOuNull(bruto.encerradaEm);
  return {
    id,
    combatente,
    de,
    para,
    escopo: opcao(bruto.escopo, ESCOPOS, PADRAO_DELEGACAO.escopo),
    ate: opcao(bruto.ate, ATES, PADRAO_DELEGACAO.ate),
    desde: {
      rodada: Number.isInteger(desde.rodada) && desde.rodada >= 0 ? desde.rodada : 0,
      vez: idOuNull(desde.vez),
    },
    encerradaEm,
    motivo: encerradaEm === null ? null : opcao(bruto.motivo, MOTIVOS, null),
    intervencao: bruto.intervencao === true,
  };
}

/** Uma lista de delegações, uma por id (a primeira fica). */
export function normalizarDelegacoes(lista) {
  const vistos = new Set();
  const out = [];
  for (const d of Array.isArray(lista) ? lista : []) {
    const n = normalizarDelegacao(d);
    if (!n || vistos.has(n.id)) continue;
    vistos.add(n.id);
    out.push(n);
  }
  return out;
}

export const delegacaoAtiva = (d) => !!d && d.encerradaEm === null;

/** A lista respeita a regra de uma ativa por combatente? O banco garante, e o assert e a tela conferem. */
export function umaAtivaPorCombatente(lista) {
  const vistos = new Set();
  for (const d of normalizarDelegacoes(lista)) {
    if (!delegacaoAtiva(d)) continue;
    if (vistos.has(d.combatente)) return false;
    vistos.add(d.combatente);
  }
  return true;
}

/** O escopo concedido cobre o pedido? Mover e Agir cobre os dois, Mover cobre só mover. */
export const escopoCobre = (escopo, pedido) => (
  escopo === ESCOPO.MOVER_E_AGIR ? ESCOPOS.includes(pedido) : escopo === ESCOPO.MOVER && pedido === ESCOPO.MOVER
);

/**
 * A parte da delegação de `controla()`: a conta controla o combatente por esta delegação? Precisa estar
 * ativa, sem Intervenção do Mestre, ser para a conta e cobrir o pedido. Mestre e dono são conferidos à parte.
 */
export function controlaPorDelegacao(delegacao, conta, pedido) {
  const d = normalizarDelegacao(delegacao);
  return !!d && delegacaoAtiva(d) && !d.intervencao && d.para === conta && escopoCobre(d.escopo, pedido);
}

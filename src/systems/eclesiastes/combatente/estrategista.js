import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { emCombateNaSessao, gastaPe, peTempTotal } from "../../afty/ficha/ficha-sessao";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { combateCombatente, temPoderCombatente } from "./combate";

export const ACOES_ESTRATEGISTA = [
  { id: "c049", acao: "reacao", pe: 3 },
  { id: "comando_ataque", acao: "bonus", pe: 2 },
  { id: "orientacao_tatica", acao: "reacao", pe: 2 },
  { id: "explorar_fraquezas", acao: "bonus", pe: 2 },
  { id: "c198", acao: "bonus", pe: 2 },
  { id: "c196", pe: 3, umaPorRodada: true },
  { id: "c199", pe: 4, umaPorRodada: true },
];

export function penalidadeDeFlanco(derived) {
  if (!temPoderCombatente(derived, "c050")) return null;
  return temPoderCombatente(derived, "flanqueador_mestre") ? -Math.floor(derived.maestria / 2) : -2;
}

export function registraAcaoEstrategista(sessao, derived, { id, evento, alvo, confirmado, evolucao = false }) {
  const poder = ACOES_ESTRATEGISTA.find((p) => p.id === id);
  const estado = combateCombatente(sessao);
  const acoes = estado.acoesEstrategista ?? [];
  const evolucaoId = id === "c049" ? "ofensiva_coordenada" : id === "c198" ? "c200" : null;
  if (!poder || !evento || !alvo.trim() || !confirmado || !emCombateNaSessao(sessao)
    || !temPoderCombatente(derived, id) || (evolucao && (!evolucaoId || !temPoderCombatente(derived, evolucaoId)))
    || acoes.some((uso) => uso.evento === evento || (poder.umaPorRodada && uso.id === id && uso.rodada === sessao.rodada))
    || saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) < poder.pe) return sessao;
  const uso = poder.acao ? gastaAcao(sessao, derived, poder.acao, { id }) : { sessao };
  if (uso.erro) return sessao;
  return {
    ...gastaPe(uso.sessao, poder.pe),
    combatenteEcl: {
      ...estado, acoesEstrategista: [...acoes, { id, evento, alvo: alvo.trim(), rodada: sessao.rodada, evolucao }],
    },
  };
}

export const FONTE_DISCURSO_MOTIVADOR = "Discurso Motivador";
export const valorDiscursoMotivador = (nivelTotal, presenca) => nivelTotal + 2 * presenca;

export function recebeDiscursoMotivador(sessao, origem, valor) {
  const estado = combateCombatente(sessao);
  const discursos = estado.discursosRecebidos ?? [];
  if (!origem || valor <= 0 || !Number.isFinite(valor) || discursos.includes(origem)) return sessao;
  const atual = sessao.pvTempFontes?.[FONTE_DISCURSO_MOTIVADOR] ?? 0;
  return {
    ...sessao,
    pvTempFontes: { ...sessao.pvTempFontes, [FONTE_DISCURSO_MOTIVADOR]: Math.max(atual, valor) },
    combatenteEcl: { ...estado, discursosRecebidos: [...discursos, origem] },
  };
}

export function iniciaDiscursoMotivador(sessao, derived) {
  const valor = valorDiscursoMotivador(derived.nd, derived.attrEff.presenca);
  const recebe = recebeDiscursoMotivador(sessao, "proprio", valor);
  return { ...recebe, combatenteEcl: { ...combateCombatente(recebe), discursoEntrada: { rodada: sessao.rodada, valor } } };
}

export function distribuiDiscursoMotivador(sessao, derived, alvos, origem, confirmado) {
  const entrada = combateCombatente(sessao).discursoEntrada;
  if (!confirmado || !entrada || !emCombateNaSessao(sessao) || !temPoderCombatente(derived, "c184") || entrada.rodada !== sessao.rodada) {
    return { aplicado: false, erro: "Discurso Fora da Entrada em Combate" };
  }
  const sessoesAlvo = Object.fromEntries(alvos.flatMap((a) => {
    if (a.id === origem) return [];
    const recebeu = recebeDiscursoMotivador(a.sessao, origem, entrada.valor);
    return recebeu === a.sessao ? [] : [[a.id, recebeu]];
  }));
  return Object.keys(sessoesAlvo).length ? { aplicado: true, sessao, sessoesAlvo }
    : { aplicado: false, erro: "Nenhum Aliado Elegível Recebe o Discurso" };
}

export function coordenaRetirada(sessao, derived, alvos, { evento, padrao, grupo, confirmado }) {
  const selecao = alvos.filter((a) => a.derived.movimento > 0 && Number.isFinite(padrao[a.id]) && padrao[a.id] > 0);
  if ((!grupo && alvos.length !== 1) || !confirmado || !selecao.length) {
    return { aplicado: false, erro: "Nenhum Aliado Elegível para Retirada" };
  }
  const sessoesAlvo = Object.fromEntries(selecao.flatMap(({ id, sessao: alvo, derived: d }) => {
    const reacao = gastaAcao(alvo, d, "reacao", { id: "ecl_cmb_retirada_coordenada" });
    if (reacao.erro) return [];
    return [[id, { ...reacao.sessao, combatenteEcl: { ...combateCombatente(reacao.sessao), retiradaRecebida: {
      evento, metros: grupo ? padrao[id] : padrao[id] / 2,
    } } }]];
  }));
  if (!Object.keys(sessoesAlvo).length) return { aplicado: false, erro: "Aliados Sem Reação Disponível" };
  const paga = registraAcaoEstrategista(sessao, derived, { id: "c198", evento, alvo: Object.keys(sessoesAlvo).join(", "),
    confirmado, evolucao: grupo });
  return paga === sessao ? { aplicado: false, erro: "Retirada Indisponível" } : { aplicado: true, sessao: paga, sessoesAlvo };
}

export function registraPlanejamentoMarcial(sessao, derived, ids, horaConfirmada) {
  const estado = combateCombatente(sessao);
  const maximo = temPoderCombatente(derived, "grande_estrategista") ? 2 : 1;
  const custo = ids.length === 2 ? 5 : 3;
  if (!horaConfirmada || estado.planejamento || !temPoderCombatente(derived, "c152") || !ids.length || ids.length > maximo
    || new Set(ids).size !== ids.length || !ids.every((id) => derived.habilidades.planejamentoDisponiveis?.includes(id))
    || saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) < custo) return sessao;
  return { ...gastaPe(sessao, custo), combatenteEcl: { ...estado, planejamento: { ids: [...ids] } } };
}

export function registraDiaSeguintePlanejamento(sessao) {
  const estado = combateCombatente(sessao);
  return estado.planejamento ? { ...sessao, combatenteEcl: { ...estado, planejamento: null } } : sessao;
}

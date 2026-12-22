import { pertenceALinhagem } from "./requisitos";

/**
 * Vazia desde a revisão de 09/12/2026: Especialização Avançada (17), Maestria
 * Marcial (21) e Domínio Absoluto (26) saíram. Os N17 que tomaram o lugar são
 * poderes comuns do catálogo (Recuo Impune e Desvio de Lâmina). O mecanismo de
 * fonte continua aqui para uma faixa nova, se o autor quiser uma.
 */
export const APRIMORAMENTOS_COMBATENTE = [];

const metadePositiva = (valor) => Math.max(0, Math.floor(valor / 2));

export function faixasCombatente(nivel, bt, modTecnica) {
  return {
    T: nivel >= 9 ? metadePositiva(modTecnica) : 0,
    B: nivel >= 13 ? metadePositiva(bt) : 0,
    E: nivel >= 17 ? 2 : 0,
    M: nivel >= 21 ? 2 : 0,
    A: nivel >= 26 ? 2 : 0,
  };
}

export function fonteDeAprimoramentoValida(aprimoramento, fonte, poderes, nivel) {
  if (!aprimoramento || !fonte || nivel < aprimoramento.nivel
    || !poderes.some((p) => p.id === fonte.id)
    || !fonte.fontes?.[aprimoramento.estatistica]?.some((faixa) => faixa === "T" || faixa === "B")) return false;
  return poderes.filter((p) => p.tipo === "nivel" && !p.aprimoramento
    && (fonte.acessoGeral ? p.acessoGeral : pertenceALinhagem(p, fonte.linhagem))).length >= aprimoramento.antecedentes;
}

/** A ficha já soma cada fonte. As melhorias entram uma vez por aquisição, enquanto a fonte escolhida estiver ativa. */
export function bonusAprimoramentosCombatente(parcelas, faixas, aprimoramentos) {
  const fontesAtivas = new Set(parcelas.filter((p) => p.faixaCombatente && p.valor > 0).map((p) => p.origem));
  return aprimoramentos.reduce((total, { faixa, fonte }) => total + (fontesAtivas.has(fonte) ? faixas[faixa] ?? 0 : 0), 0);
}

import { pertenceALinhagem } from "./requisitos";

export const APRIMORAMENTOS_COMBATENTE = [
  { faixa: "E", nivel: 17, idNivel: 17, antecedentes: 4, nome: "Especialização Avançada" },
  { faixa: "M", nivel: 17, idNivel: 21, antecedentes: 5, nome: "Maestria Marcial" },
  { faixa: "A", nivel: 17, idNivel: 26, antecedentes: 6, nome: "Domínio Absoluto" },
];

const metadePositiva = (valor) => Math.max(0, Math.floor(valor / 2));

export function faixasCombatente(nivel, bt, modTecnica) {
  return {
    T: nivel >= 9 ? metadePositiva(modTecnica) : 0,
    B: nivel >= 13 ? metadePositiva(bt) : 0,
    E: nivel >= 17 ? 2 : 0,
    M: nivel >= 17 ? 2 : 0,
    A: nivel >= 17 ? 2 : 0,
  };
}

export function fonteDeAprimoramentoValida(aprimoramento, fonte, poderes, nivel) {
  if (!aprimoramento || !fonte || nivel < aprimoramento.nivel
    || !poderes.some((p) => p.id === fonte.id)
    || !fonte.fontes?.[aprimoramento.estatistica]?.some((faixa) => faixa === "T" || faixa === "B")) return false;
  return new Set(poderes.filter((p) => p.tipo === "nivel" && !p.aprimoramento
    && (fonte.acessoGeral ? p.acessoGeral : pertenceALinhagem(p, fonte.linhagem))).map((p) => p.id))
    .size >= aprimoramento.antecedentes;
}

export function fonteDaCadeiaCombatente(aprimoramento, catalogo, escolhas) {
  return catalogo[escolhas?.[aprimoramento.inicialId]?.[0]];
}

/** A ficha já soma cada fonte. As melhorias entram uma vez por aquisição, enquanto a fonte escolhida estiver ativa. */
export function bonusAprimoramentosCombatente(parcelas, faixas, aprimoramentos) {
  const fontesAtivas = new Set(parcelas.filter((p) => p.faixaCombatente && p.valor > 0).map((p) => p.origem));
  return aprimoramentos.reduce((total, { faixa, fonte }) => total + (fontesAtivas.has(fonte) ? faixas[faixa] ?? 0 : 0), 0);
}

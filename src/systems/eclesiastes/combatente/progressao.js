import { pertenceALinhagem } from "./requisitos";

export const APRIMORAMENTOS_COMBATENTE = [
  { faixa: "E", nivel: 17, antecedentes: 4, nome: "Especialização Avançada" },
  { faixa: "M", nivel: 21, antecedentes: 5, nome: "Maestria Marcial" },
  { faixa: "A", nivel: 26, antecedentes: 6, nome: "Domínio Absoluto" },
];

const tetoMetade = (valor, teto) => Math.min(teto, Math.max(0, Math.floor(valor / 2)));

export function faixasCombatente(nivel, bt, modTecnica) {
  return {
    T: nivel >= 9 ? tetoMetade(modTecnica, 3) : 0,
    B: nivel >= 13 ? tetoMetade(bt, 4) : 0,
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

/** Ajuste sobre parcelas que a ficha já somou. Penalidades ficam na soma original. */
export function ajustarAcertoDefesaEcl(parcelas, {
  especializacaoDe, tetoLutador = Infinity, faixas = null, aprimoramentos = [],
} = {}) {
  const porClasse = new Map();
  const origensCombatente = new Set();
  const porFaixa = {};
  let somado = 0;
  for (const linha of parcelas) {
    if (!(linha.valor > 0)) continue;
    const classe = especializacaoDe(linha);
    if (!classe) continue;
    somado += linha.valor;
    if (classe === "combatente" && faixas) {
      const faixa = linha.faixaCombatente;
      if (faixa && faixas[faixa] > 0) {
        porFaixa[faixa] = Math.max(porFaixa[faixa] ?? 0, Math.min(linha.valor, faixas[faixa]));
        origensCombatente.add(linha.origem);
      }
    } else {
      porClasse.set(classe, (porClasse.get(classe) ?? 0) + linha.valor);
    }
  }
  if (faixas) {
    for (const { faixa, fonte } of aprimoramentos) {
      if (origensCombatente.has(fonte)) porFaixa[faixa] = Math.max(porFaixa[faixa] ?? 0, faixas[faixa]);
    }
    porClasse.set("combatente", Object.values(porFaixa).reduce((soma, valor) => soma + valor, 0));
  }
  if (porClasse.has("lutador")) porClasse.set("lutador", Math.min(porClasse.get("lutador"), tetoLutador));
  return Math.max(0, ...porClasse.values()) - somado;
}

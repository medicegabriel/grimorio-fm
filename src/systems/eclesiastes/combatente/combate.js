import { COMBATENTE_ECL_POR_ID, ESTILO_UNICO_ID, idCombatenteEcl } from "./catalogo";
import { faixasCombatente } from "./progressao";
import { pertenceALinhagem } from "./requisitos";

export const temPoderCombatente = (derived, ref) => {
  const id = idCombatenteEcl(ref);
  return derived?.habilidades?.efetivas?.includes(id) && !derived.habilidades.inacessiveis?.includes(id);
};

export const ARTES_COMBATENTE = [
  { id: "arremesso", nome: "Arremesso Ágil", custo: 1, nivel: 1 },
  { id: "distracao", nome: "Distração Letal", custo: 1, nivel: 9 },
  { id: "silenciosa", nome: "Execução Silenciosa", custo: 1, nivel: 1 },
  { id: "descendente", nome: "Golpe Descendente", custo: 1, nivel: 9 },
  { id: "investida", nome: "Investida Imediata", custo: 2, nivel: 1 },
];

export const maximoDuelo = (nivel) => 2 + Math.floor(nivel / 5);
export const combateCombatente = (sessao) => sessao?.combatenteEcl ?? {};

export function posturasDisponiveis(derived) {
  return (derived?.habilidades?.efetivas ?? []).map((id) => COMBATENTE_ECL_POR_ID[id]).filter((p) =>
    p?.postura && !derived.habilidades.inacessiveis?.includes(p.id));
}

/**
 * PP para assumir a postura (revisão de 09/12/2026, tabela A12.2). Estilo Único
 * tira 2 PP da postura escolhida, com mínimo zero. Sem `entrada` vale o 1 PP antigo.
 */
export function entradaDaPostura(derived, id) {
  const base = COMBATENTE_ECL_POR_ID[id]?.entrada ?? 1;
  const escolhida = derived?.habilidades?.escolhas?.mapa?.[ESTILO_UNICO_ID] ?? [];
  const desconto = temPoderCombatente(derived, "n205") && escolhida.includes(id) ? 2 : 0;
  return Math.max(0, base - desconto);
}

/** Castigo de Ferro se encerra depois da retaliação, salvo se pagar 1 PP na hora. */
export const MANTER_CASTIGO_PP = 1;

export function proximasPosturas(estado, derived, id) {
  const anteriores = Array.isArray(estado.posturas) ? estado.posturas : [];
  if (anteriores.includes(id)) return anteriores.filter((p) => p !== id);
  if (!posturasDisponiveis(derived).some((p) => p.id === id)) return null;
  if (!temPoderCombatente(derived, "c191")) return [id];
  // Armamento Pesado exige atacar, mas não determina deslocamento. Torre e Aríete
  // são a combinação explicitamente incompatível, parada e movimento por turno.
  if (anteriores.length >= 2
    || (id === idCombatenteEcl("c039") && anteriores.includes(idCombatenteEcl("c085")))
    || (id === idCombatenteEcl("c085") && anteriores.includes(idCombatenteEcl("c039")))) return null;
  return [...anteriores, id];
}

export function passarTurnoCombatente(sessao) {
  const estado = combateCombatente(sessao);
  const posturas = (estado.posturas ?? []).filter((id) =>
    (id !== idCombatenteEcl("c039") || estado.moveu) && (id !== idCombatenteEcl("c086") || estado.atacou));
  return { ...estado, posturas, trocouPostura: false, moveu: false, atacou: false,
    arte: null, descendente: false, impeto: false, ataqueExtra: false, arremessoUsado: false };
}

export function variaveisCombatenteEcl({ estado, habilidades, nivel, bt, modTecnica, imovel, armaduraPesada, incapacitado }) {
  const faixas = faixasCombatente(nivel, bt, modTecnica);
  const posturas = incapacitado ? [] : estado?.posturas ?? [];
  const ativas = posturas.filter((id) => habilidades.efetivas.includes(id));
  // Desde 09/12/2026 só poderes de Guardião contam para o B de Defesa da Torre.
  const antecedentesDaTorre = habilidades.efetivas.map((id) => COMBATENTE_ECL_POR_ID[id]).filter((p) =>
    p?.tipo === "nivel" && !p.aprimoramento && p.id !== idCombatenteEcl("c085")
    && pertenceALinhagem(p, "Guardião")).length;
  return {
    nivel_combatente: nivel,
    ecl_cmb_armadura_pesada: Number(armaduraPesada),
    ecl_cmb_imovel: Number(imovel),
    ecl_cmb_descendente: Number(!!estado?.descendente),
    ecl_cmb_silenciosa: Number(estado?.arte === "silenciosa"),
    ecl_cmb_impeto: Number(!!estado?.impeto),
    ecl_cmb_torre_antecedentes: Number(antecedentesDaTorre >= 3),
    ...Object.fromEntries(Object.entries(faixas).map(([letra, valor]) => [`ecl_cmb_faixa_${letra.toLowerCase()}`, valor])),
    ...Object.fromEntries(["c042", "c085", "c086", "c115", "c129", "c130", "c131", "c172"].map((ref) =>
      [`ecl_cmb_postura_${ref}`, Number(ativas.includes(idCombatenteEcl(ref)))])),
  };
}

import { COMBATENTE_ECL_POR_ID, idCombatenteEcl } from "./catalogo";
import { faixasCombatente } from "./progressao";
import { pertenceALinhagem } from "./requisitos";

export const temPoderCombatente = (derived, ref) => {
  const id = idCombatenteEcl(ref);
  return derived?.habilidades?.efetivas?.includes(id) && !derived.habilidades.inacessiveis?.includes(id);
};

export const custoDurao = (sessao, derived) =>
  6 - Number(temPoderCombatente(derived, "c151") && sessao.hpAtual <= derived.hp / 2);

export const ARTES_COMBATENTE = [
  { id: "arremesso", nome: "Arremesso Ágil", custo: 1, nivel: 1 },
  { id: "distracao", nome: "Distração Letal", custo: 1, nivel: 9 },
  { id: "silenciosa", nome: "Execução Silenciosa", custo: 1, nivel: 1 },
  { id: "descendente", nome: "Golpe Descendente", custo: 1, nivel: 9 },
  { id: "investida", nome: "Investida Imediata", custo: 2, nivel: 1 },
];

export const maximoDuelo = (nivel) => 2 + Math.floor(Math.max(0, nivel - 5) / 4);
export const danoDuelo = (pe) => 15 + 2 * Math.max(0, pe - 2);
export const combateCombatente = (sessao) => sessao?.combatenteEcl ?? {};

export function registraAtaqueCombatente(sessao, derived) {
  const estado = combateCombatente(sessao);
  if (!estado.duelo && !temPoderCombatente(derived, "c016")) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, ataques: (estado.ataques ?? 0) + 1 } };
}

export function confirmaAcertosCombatente(sessao) {
  const estado = combateCombatente(sessao);
  return { ...sessao, combatenteEcl: { ...estado, acertosConfirmados: estado.ataques ?? 0 } };
}

export function encerraPreparoCombatente(sessao, derived) {
  if (!sessao.combatenteEcl) return sessao;
  const estado = combateCombatente(sessao);
  const ataques = estado.ataques ?? 0;
  const fluxo = ataques > 0 && temPoderCombatente(derived, "c016");
  const perfeito = fluxo && estado.acertosConfirmados === ataques && temPoderCombatente(derived, "fluxo_perfeito");
  const fluxoPendente = fluxo ? (derived.habilidades.combatenteEcl.nivel >= 13 ? 2 : 1) + (perfeito ? 3 : 0) : 0;
  return { ...sessao, combatenteEcl: {
    ...estado, fluxoPendente, fluxoTemp: 0, ataques: 0, acertosConfirmados: 0, acaoAtacar: null, golpeEmCurso: null,
    ultimaDeclaracaoDuelo: null,
  } };
}

export function iniciaPreparoCombatente(sessao) {
  const estado = combateCombatente(sessao);
  if (!estado.fluxoPendente) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, fluxoTemp: estado.fluxoPendente, fluxoPendente: 0 } };
}

export function posturasDisponiveis(derived) {
  return (derived?.habilidades?.efetivas ?? []).map((id) => COMBATENTE_ECL_POR_ID[id]).filter((p) =>
    p?.postura && !derived.habilidades.inacessiveis?.includes(p.id));
}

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
    arte: null, descendente: false, impeto: false, acaoAtacar: null, arremessoUsado: false };
}

export function variaveisCombatenteEcl({ estado, habilidades, nivel, bt, modTecnica, imovel, armaduraPesada, incapacitado }) {
  const faixas = faixasCombatente(nivel, bt, modTecnica);
  const posturas = incapacitado ? [] : estado?.posturas ?? [];
  const ativas = posturas.filter((id) => habilidades.efetivas.includes(id));
  const antecedentesDaTorre = habilidades.efetivas.map((id) => COMBATENTE_ECL_POR_ID[id]).filter((p) =>
    p?.tipo === "nivel" && !p.aprimoramento && p.id !== idCombatenteEcl("c085")
    && (pertenceALinhagem(p, "Posturas") || pertenceALinhagem(p, "Guardião"))).length;
  return {
    nivel_combatente: nivel,
    ecl_cmb_armadura_pesada: Number(armaduraPesada),
    ecl_cmb_imovel: Number(imovel),
    ecl_cmb_descendente: Number(!!estado?.descendente),
    ecl_cmb_silenciosa: Number(estado?.arte === "silenciosa"),
    ecl_cmb_impeto: Number(!!estado?.impeto),
    ecl_cmb_torre_antecedentes: Number(antecedentesDaTorre >= 3),
    ...Object.fromEntries(Object.entries(faixas).map(([letra, valor]) => [`ecl_cmb_faixa_${letra.toLowerCase()}`, valor])),
    ...Object.fromEntries(["c085", "c129", "c130", "c131", "c172"].map((ref) =>
      [`ecl_cmb_postura_${ref}`, Number(ativas.includes(idCombatenteEcl(ref)))])),
  };
}

import { COMBATENTE_ECL_POR_ID, idCombatenteEcl } from "./catalogo";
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
export const adversarioCombatente = (nome) => String(nome ?? "").trim().toLocaleLowerCase("pt-BR");
export const combateCombatente = (sessao) => sessao?.combatenteEcl ?? {};

export function encerrarCenaCombatente(sessao) {
  const { armadilhas } = combateCombatente(sessao);
  const peTempFontes = Object.fromEntries(Object.entries(sessao.peTempFontes ?? {}).filter(([chave]) => !chave.startsWith("ecl_cmb:")));
  return { ...sessao, preparoTemp: 0, peTempFontes, combatenteEcl: armadilhas ? { armadilhas } : {} };
}

export function iniciaCenaCombatente(sessao, derived) {
  if (!temPoderCombatente(derived, "c014") || combateCombatente(sessao).iniciouFirmeza) return sessao;
  const nivel = derived.habilidades.combatenteEcl?.nivel ?? 0;
  const base = 10 + 5 * [5, 9, 13, 17].filter((faixa) => nivel >= faixa).length;
  const presenca = Math.min(5, derived.mods?.presenca ?? 0);
  return { ...sessao, combatenteEcl: { ...combateCombatente(sessao), iniciouFirmeza: true, pvFirmeza: Math.max(0, base + presenca) } };
}

export function registraPrimeiroNaIniciativa(sessao, derived) {
  const estado = combateCombatente(sessao);
  if (sessao.rodada !== 1 || estado.primeiroNaIniciativa
    || !(temPoderCombatente(derived, "c064") || temPoderCombatente(derived, "c184"))) return sessao;
  return { ...sessao, combatenteEcl: {
    ...estado, primeiroNaIniciativa: true,
    ...(temPoderCombatente(derived, "c184") ? { pvTriunfal: Math.floor(derived.hp / 2) } : {}),
  } };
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

function contarAntecedentes(habilidades, fora, linhagens) {
  const efetivas = new Set(habilidades.efetivas);
  return new Set((habilidades.selecionadas ?? habilidades.efetivas)
    .filter((id) => efetivas.has(id) && id !== fora && id !== habilidades.almaLivre?.habilidadeId)
    .map((id) => COMBATENTE_ECL_POR_ID[id])
    .filter((p) => p?.tipo === "nivel" && !p.aprimoramento && linhagens.some((l) => pertenceALinhagem(p, l)))
    .map((p) => p.id)).size;
}

export function reforcosDePostura(id, habilidades, faixas) {
  if (id === idCombatenteEcl("c086") || id === idCombatenteEcl("c087")) return { extra: 3 };
  if (id === idCombatenteEcl("c039")) {
    return { T: contarAntecedentes(habilidades, id, ["Investidas", "Posturas"]) >= 2 ? faixas.T : 0 };
  }
  if (id === idCombatenteEcl("c042")) {
    const outros = contarAntecedentes(habilidades, id, ["Guardião", "Posturas"]);
    return { T: outros >= 2 ? faixas.T : 0, B: outros >= 3 ? faixas.B : 0 };
  }
  return {};
}

export function custoReforcoPostura(reforco) {
  return (reforco.extra ?? 0) + 2 * ((reforco.T ?? 0) + (reforco.B ?? 0));
}

export function limitarReforcoPostura(valores, limites) {
  return Object.fromEntries(Object.entries(limites).map(([chave, teto]) =>
    [chave, Math.max(0, Math.min(teto, Math.trunc(Number(valores?.[chave]) || 0)))]));
}

export const dadosAtaqueFurtivo = (nivel, almaLivre = false) =>
  almaLivre ? 2 : [2, 5, 9, 13, 17, 21, 26].filter((degrau) => nivel >= degrau).length + Number(nivel >= 2);

export const maximoMarcaDaPresa = (nivel, almaLivre = false) =>
  almaLivre ? 1 : [2, 5, 9, 13, 17].filter((degrau) => nivel >= degrau).length;

export function grupoAtaqueFurtivo(estado, derived, { humanoide = false, imune = false, alvo = "" } = {}) {
  if (!temPoderCombatente(derived, "c018") || estado.ataqueFurtivo) return null;
  const { nivel, almaLivre } = derived.habilidades.combatenteEcl;
  const dobra = !almaLivre && estado.assassinar?.alvo === alvo;
  if (imune && !(dobra && estado.assassinar.ignoraImunidade && temPoderCombatente(derived, "c154"))) return null;
  const faces = !almaLivre && humanoide && temPoderCombatente(derived, "c067") ? 8 : 6;
  return { nome: "Ataque Furtivo", dados: dadosAtaqueFurtivo(nivel, almaLivre) * (dobra ? 2 : 1), faces,
    multiplica: false, momento: "depois", estouraUmaVez: !almaLivre && temPoderCombatente(derived, "c066") };
}

export function grupoMarcaDaPresa(estado, alvo) {
  const marca = estado.marca;
  if (!marca || !alvo || adversarioCombatente(marca.alvo) !== adversarioCombatente(alvo)) return null;
  return { nome: "Marca da Presa", dados: marca.pe, faces: 4, multiplica: false, momento: "depois" };
}

export function modoDuasArmasCombatente(derived, primeira, segunda) {
  if (!primeira || !segunda || primeira.id === segunda.id || !primeira.corpo || !segunda.corpo
    || primeira.duasMaos || segunda.duasMaos) return null;
  const ambidestria = temPoderCombatente(derived, "c033");
  if (temPoderCombatente(derived, "c116") && (primeira.agil || primeira.leve) && (segunda.agil || segunda.leve)) {
    return { custo: ambidestria ? 0 : 1, penalidade: false, esgrima: true };
  }
  return ambidestria && (primeira.leve || segunda.leve) ? { custo: 0, penalidade: true, esgrima: false } : null;
}

export function registrarAcaoAtacar(estado, alvo, {
  duasArmas = false, penalidade = duasArmas, armaId = null, secundariaId = null, concentrado = false,
} = {}) {
  return {
    ...estado, atacou: true, alvoAtacar: alvo, armaId, secundariaId,
    duelo: adversarioCombatente(estado.duelo?.alvo) === adversarioCombatente(alvo) ? estado.duelo : null,
    ataquesDaAcao: {}, acertosDaAcao: {}, ambidestria: !!estado.ambidestria || penalidade, duasArmas,
    ...(concentrado ? { ataqueExtra: true } : {}),
  };
}

const fontesAdicionais = [
  { id: "ambidestria", ref: "c033", nome: "Ambidestria", custo: 0, secundaria: true, exige: "duasArmas" },
  { id: "chuva", ref: "c167", nome: "Chuva de Lâminas", custo: 2, anterior: "ambidestria" },
  { id: "tempestade", ref: "c189", nome: "Tempestade de Lâminas", custo: 0, secundaria: true, anterior: "chuva" },
  { id: "extra", ref: "ataque_extra", nome: "Ataque Extra", custo: 2 },
  { id: "remise", ref: "c158", nome: "Remise", custo: 2, postura: "c115" },
  { id: "blindada", ref: "c128", nome: "Sequência Blindada", custo: 0, postura: "c128", basico: true },
  { id: "disparo", ref: "c186", nome: "Mestre do Disparo", custo: 0, escolhaDeAlvo: true },
];

export function ataquesAdicionaisCombatente(estado, derived) {
  if (!estado.atacou) return [];
  const destaAcao = estado.ataquesDaAcao ?? {};
  const usados = estado.ataquesAdicionais ?? {};
  const arma = derived.habilidades.combatenteEcl?.armas?.find((a) => a.id === estado.armaId);
  return fontesAdicionais.filter((f) => (temPoderCombatente(derived, f.ref)
    || (f.id === "ambidestria" && temPoderCombatente(derived, "c116")))
    && !destaAcao[f.id] && (f.id === "ambidestria" || f.id === "blindada" || !usados[f.id])
    && (f.id !== "extra" || !estado.ataqueExtra)
    && (!f.exige || estado[f.exige]) && (!f.anterior || destaAcao[f.anterior])
    && (!f.postura || estado.posturas?.includes(idCombatenteEcl(f.postura)))
    && (!f.escolhaDeAlvo || (["arco", "besta"].includes(arma?.grupo)
      && (estado.marca?.alvo === estado.alvoAtacar || estado.mirou === estado.alvoAtacar))));
}

export function registrarAtaqueAdicional(estado, fonte, derived) {
  if (!ataquesAdicionaisCombatente(estado, derived).some((f) => f.id === fonte)) return null;
  return { ...estado, ataquesDaAcao: { ...estado.ataquesDaAcao, [fonte]: true },
    ataquesAdicionais: { ...estado.ataquesAdicionais, [fonte]: true } };
}

export function passarTurnoCombatente(sessao, derived = null) {
  const estado = combateCombatente(sessao);
  const posturas = derived?.habilidades?.combatenteEcl?.incapacitado ? [] : (estado.posturas ?? []).filter((id) =>
    (id !== idCombatenteEcl("c039") || estado.moveu) && (id !== idCombatenteEcl("c086") || estado.atacou));
  const rodada = (sessao.rodada ?? 0) + 1;
  return { ...estado, posturas, trocouPostura: false, moveu: false, atacou: false,
    arte: null, descendente: false, impeto: false, ataqueExtra: false, arremessoUsado: false,
    ataqueFurtivo: false, movimentoEscaramuca: false, pirouette: false, ataquesAdicionais: {}, ambidestria: false,
    ataquesDaAcao: {}, duasArmas: false, mirou: null, oportunismo: false, reagiuLua: false,
    ataqueAmaldicoado: null, aparouTecnica: false, conjuracoes: {},
    ataqueDeAlvo: null, distracoes: {}, arremessoPerfurante: false,
    ...(estado.fogoAco?.expira < rodada ? { fogoAco: null } : {}),
    ...(estado.assassinar?.expira < rodada ? { assassinar: null } : {}),
  };
}

export function variaveisCombatenteEcl({
  estado, habilidades, nivel, bt, modTecnica, imovel, armaduraPesada, incapacitado, escudo, armas = [], rodada,
}) {
  const faixas = faixasCombatente(nivel, bt, modTecnica);
  const posturas = incapacitado ? [] : estado?.posturas ?? [];
  const ativas = posturas.filter((id) => habilidades.efetivas.includes(id));
  const ativa = (ref) => ativas.includes(idCombatenteEcl(ref));
  const tem = (ref) => habilidades.efetivas.includes(idCombatenteEcl(ref));
  const reforco = (ref) => {
    const id = idCombatenteEcl(ref);
    return ativa(ref) ? limitarReforcoPostura(estado?.reforcos?.[id], reforcosDePostura(id, habilidades, faixas)) : {};
  };
  const muralha = reforco("c042");
  const escaramuca = !!estado?.movimentoEscaramuca && tem("c137") && !armaduraPesada;
  const estilos = habilidades.escolhas?.mapa?.[idCombatenteEcl("c088")] ?? [];
  const armaAgil = armas.some((a) => !a.distancia && a.propriedades.some((p) => ["leve", "fineza", "acuidade"].includes(p.id)));
  return {
    nivel_combatente: nivel,
    ecl_cmb_armadura_pesada: Number(armaduraPesada),
    ecl_cmb_imovel: Number(imovel),
    ecl_cmb_descendente: Number(!!estado?.descendente),
    ecl_cmb_silenciosa: Number(estado?.arte === "silenciosa"),
    ecl_cmb_impeto: Number(!!estado?.impeto),
    ecl_cmb_torre_antecedentes: Number(contarAntecedentes(habilidades, idCombatenteEcl("c085"), ["Posturas", "Guardião"]) >= 3),
    ecl_cmb_alma: 0,
    ecl_cmb_primeira_rodada: Number(rodada === 1),
    ecl_cmb_arma_agil: Number(armaAgil),
    ecl_cmb_arma_corpo: Number(armas.some((a) => !a.distancia)),
    ecl_cmb_reforco_amaldicoado: Number(estilos.includes(idCombatenteEcl("reforco_amaldicoado"))),
    ecl_cmb_danca_marcial: Number(estilos.includes(idCombatenteEcl("danca_marcial"))),
    ecl_cmb_danca_antecedentes: Number(contarAntecedentes(habilidades, idCombatenteEcl("c088"), ["Guerreiro Amaldiçoado"]) >= 2),
    ecl_cmb_lanca_antecedentes: Number(contarAntecedentes(habilidades, idCombatenteEcl("c100"), ["Mestre de Armas"]) >= 3),
    ecl_cmb_pirouette: Number(!!estado?.pirouette),
    ecl_cmb_escaramuca: Number(escaramuca),
    ecl_cmb_escaramuca_superior: Number(escaramuca && tem("c179")),
    ecl_cmb_muralha_t: muralha.T ?? 0,
    ecl_cmb_muralha_b: muralha.B ?? 0,
    ecl_cmb_armamento_pesado: ativa("c086") ? 2 + (reforco("c086").extra ?? 0) : 0,
    ecl_cmb_fogo_aco: Math.max(0, Math.min(5, Number(estado?.fogoAco?.nivel) || 0)),
    ecl_cmb_mirou: Number(!!estado?.mirou),
    ecl_cmb_primeiro_na_iniciativa: Number(!!estado?.primeiroNaIniciativa),
    ecl_cmb_arremesso_perfurante: Number(!!estado?.arremessoPerfurante),
    ecl_cmb_rd_duelo: escudo && tem("c004") ? Math.max(0, Math.min(maximoDuelo(nivel), Number(estado?.duelo?.pe) || 0)) : 0,
    ecl_cmb_ambidestria: Number(!!estado?.ambidestria && tem("c033")),
    ...Object.fromEntries(Object.entries(faixas).map(([letra, valor]) => [`ecl_cmb_faixa_${letra.toLowerCase()}`, valor])),
    ...Object.fromEntries(["c042", "c085", "c115", "c129", "c130", "c131", "c172"].map((ref) =>
      [`ecl_cmb_postura_${ref}`, Number(ativas.includes(idCombatenteEcl(ref)))])),
  };
}

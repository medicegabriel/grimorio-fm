import dados from "./catalogo.json" with { type: "json" };
import { ehFichaEclesiastes } from "../regras";
import { APRIMORAMENTOS_COMBATENTE } from "./progressao";
import { chaveCombatente, requisitosCombatente } from "./requisitos";

export const idCombatenteEcl = (ref) => `ecl_cmb_${ref.toLowerCase()}`;
export const ehHabilidadeCombatenteEcl = (id) => typeof id === "string" && id.startsWith("ecl_cmb_");
export const ehHabilidadeCombatenteAntiga = (id) => typeof id === "string" && id.startsWith("cmb_");

const pericia = (alvo, expr = "2", extras = {}) => ({ canal: "bonusPericia", alvo, expr, ...extras });
const faixa = (canal, chave, extras = {}) => ({
  canal, expr: `ecl_cmb_faixa_${chave.toLowerCase()}`, faixaCombatente: chave, ...extras,
});
const armasCorpo = "atq:corpo";
const lancas = "arm_lanca|arm_lanca_grande";
const armasTradicionais = "arm_espada_longa|arm_alabarda|esc_leve|esc_pesado";
const armasAgeis = "prop:leve|prop:acuidade|prop:fineza";
const dado = (faces, expr, escopoLinha, quando) => ({
  canal: "dadosNomeados", alvo: faces, expr, escopoLinha, ...(quando ? { quando, duracao: "temporaria" } : {}),
});
const reflexos = (chave, quando, expr = "ecl_cmb_faixa_" + chave.toLowerCase()) => ({
  canal: "bonusTR", alvo: "reflexos", expr, quando, duracao: "temporaria", grupoNaoAcumula: "ecl_cmb_reflexos_" + chave,
});
const semArmaduraPesada = "nao ecl_cmb_armadura_pesada e nao ecl_cmb_imovel";

const efeitos = {
  c007: [
    { canal: "pontosPreparo", expr: "max(0, nivel_combatente + mod_sabedoria)" },
    faixa("defesa", "T", { quando: "ecl_cmb_descendente", duracao: "temporaria" }),
    { canal: "dadosNomeados", alvo: "d6", quando: "ecl_cmb_silenciosa", expr: "max(1, 1 + piso(mod_sabedoria / 2))", duracao: "temporaria" },
  ],
  c010: [{ canal: "alcanceArma", alvo: armasCorpo, expr: "1.5" }],
  c011: [{ canal: "movimento", quando: "ecl_cmb_impeto", expr: "5", duracao: "temporaria" }],
  c015: [pericia("atletismo")],
  c091: [pericia("acrobacia"), pericia("atletismo")],
  c019: [{ canal: "margemCritico", expr: "1", grupoNaoAcumula: "ecl_cmb_critico" }],
  c020: [{ canal: "dadosCritico", expr: "1" }],
  c114: [{ canal: "margemCritico", expr: "2", grupoNaoAcumula: "ecl_cmb_critico" }],
  c047: [pericia("furtividade", "2", { grupoNaoAcumula: "ecl_cmb_sombra" })],
  c060: [pericia("prestidigitacao", "max(0, mod_inteligencia)"), pericia("furtividade", "max(0, mod_inteligencia)")],
  c061: [pericia("furtividade", "2", { grupoNaoAcumula: "ecl_cmb_sombra" })],
  c092: [
    faixa("defesa", "T", { quando: semArmaduraPesada }),
    reflexos("T", semArmaduraPesada),
  ],
  c025: [{ canal: "danoBonus", alvo: "grupo:tiro", expr: "2" }],
  c027: [pericia("sobrevivencia")],
  c052: [
    dado("d8", "1", "cat:arremesso"),
    { canal: "ignoraRD", alvo: "cat:arremesso", expr: "5", quando: "ecl_cmb_arremesso_perfurante", duracao: "temporaria" },
  ],
  c057: [{ canal: "defesaAtributo", alvo: "presenca", expr: "1", quando: semArmaduraPesada }],
  c064: [
    { canal: "iniciativa", expr: "mod_presenca" },
    { canal: "acoesComuns", expr: "1", quando: "ecl_cmb_primeira_rodada e ecl_cmb_primeiro_na_iniciativa", duracao: "temporaria" },
  ],
  c144: [{ canal: "rdGeral", expr: "ecl_cmb_rd_duelo", duracao: "temporaria" }],
  c161: [{ canal: "margemCritico", alvo: "grupo:tiro", expr: "1" }],
  c035: [
    { canal: "danoBonus", alvo: "treinada", expr: "2" },
    { canal: "nivelDano", alvo: "treinada", expr: "1" },
  ],
  c100: [
    { canal: "danoBonus", alvo: lancas, expr: "2" },
    faixa("acertoArma", "B", { alvo: lancas, quando: "ecl_cmb_lanca_antecedentes" }),
  ],
  c101: [
    { canal: "danoBonus", alvo: armasTradicionais, expr: "2" },
    faixa("acertoArma", "B", { alvo: armasTradicionais }),
  ],
  c104: [
    { canal: "alcanceArma", alvo: armasCorpo, expr: "1.5" },
    faixa("acertoArma", "B", { alvo: armasCorpo }),
  ],
  c085: [
    faixa("defesa", "B", { quando: "ecl_cmb_postura_c085 e ecl_cmb_torre_antecedentes", duracao: "temporaria" }),
    { canal: "imunidadeMovimentoForcado", expr: "1", quando: "ecl_cmb_postura_c085", duracao: "temporaria" },
  ],
  c129: [
    faixa("bonusAcerto", "T", { quando: "ecl_cmb_postura_c129", duracao: "temporaria" }),
    { canal: "defesa", quando: "ecl_cmb_postura_c129", expr: "-4", duracao: "temporaria" },
    dado("d8", "1", "arma|basico|tecnica_marcial", "ecl_cmb_postura_c129"),
  ],
  c130: [
    faixa("defesa", "T", { quando: "ecl_cmb_postura_c130", duracao: "temporaria" }),
    { canal: "bonusAcerto", quando: "ecl_cmb_postura_c130", expr: "-4", duracao: "temporaria" },
    { canal: "semAtributoDano", quando: "ecl_cmb_postura_c130", expr: "1", duracao: "temporaria" },
  ],
  c131: [
    { canal: "bonusTR", alvo: "fortitude", quando: "ecl_cmb_postura_c131", expr: "4", duracao: "temporaria" },
    { canal: "imunidadeMovimentoForcado", quando: "ecl_cmb_postura_c131", expr: "1", duracao: "temporaria" },
  ],
  c172: [
    { canal: "alcanceArmaMult", quando: "ecl_cmb_postura_c172", expr: "2", duracao: "temporaria" },
    { canal: "bonusPericia", quando: "ecl_cmb_postura_c172", expr: "2", duracao: "temporaria" },
    { canal: "preparoTemporario", quando: "ecl_cmb_postura_c172", expr: "2", duracao: "temporaria" },
  ],
  c180: [faixa("defesa", "B"), { canal: "bonusTR", expr: "2" }],
  c146: [{ canal: "rdGeral", expr: "5", quando: "ecl_cmb_armadura_pesada" }],
  c190: [dado("d10", "1", "arma")],
  c021: [
    { canal: "ataqueAtributo", alvo: "inteligencia", escopoLinha: armasAgeis, soAcerto: true, expr: "1" },
    { canal: "danoBonus", alvo: armasAgeis, expr: "max(0, min(6 - 4 * ecl_cmb_alma, mod_inteligencia))" },
  ],
  c023: [
    { canal: "ataqueAtributo", alvo: "sabedoria", escopoLinha: "atq:distancia", soAcerto: true, expr: "1" },
    { canal: "danoBonus", alvo: "atq:distancia", expr: "max(0, min(6 - 4 * ecl_cmb_alma, mod_sabedoria))" },
  ],
  c033: [{ canal: "bonusAcerto", expr: "-2", quando: "ecl_cmb_ambidestria", duracao: "temporaria" }],
  c113: [
    faixa("bonusAcerto", "T", { quando: "ecl_cmb_primeira_rodada", duracao: "temporaria" }),
    dado("d8", "2", "arma|basico|tecnica_marcial", "ecl_cmb_primeira_rodada"),
  ],
  c115: [
    faixa("defesa", "T", { quando: "ecl_cmb_postura_c115 e ecl_cmb_arma_agil", duracao: "temporaria" }),
    { canal: "margemCritico", alvo: armasAgeis, expr: "2", quando: "ecl_cmb_postura_c115", duracao: "temporaria" },
  ],
  c157: [faixa("defesa", "B", { quando: "ecl_cmb_postura_c115 e ecl_cmb_pirouette", duracao: "temporaria" })],
  c137: [
    faixa("defesa", "T", { quando: "ecl_cmb_escaramuca", duracao: "temporaria" }),
    reflexos("T", "ecl_cmb_escaramuca"),
    dado("d8", "1", "atq:corpo", "ecl_cmb_escaramuca e nao ecl_cmb_escaramuca_superior"),
  ],
  c179: [
    faixa("defesa", "B", { quando: "ecl_cmb_escaramuca", duracao: "temporaria" }),
    reflexos("B", "ecl_cmb_escaramuca"),
    dado("d12", "1", "atq:corpo", "ecl_cmb_escaramuca_superior"),
  ],
  c042: [
    faixa("defesa", "T", { expr: "ecl_cmb_muralha_t", duracao: "temporaria" }),
    faixa("defesa", "B", { expr: "ecl_cmb_muralha_b", duracao: "temporaria" }),
    reflexos("T", "ecl_cmb_postura_c042", "ecl_cmb_muralha_t"),
    reflexos("B", "ecl_cmb_postura_c042", "ecl_cmb_muralha_b"),
  ],
  c086: [
    { canal: "bonusTR", alvo: "fortitude", expr: "ecl_cmb_armamento_pesado", duracao: "temporaria" },
    { canal: "danoBonus", alvo: "arma", expr: "ecl_cmb_armamento_pesado", duracao: "temporaria" },
  ],
  c159: [
    faixa("acertoArma", "B", { alvo: "atq:distancia", quando: "ecl_cmb_mirou", duracao: "temporaria" }),
    { canal: "margemCritico", alvo: "atq:distancia", expr: "1", quando: "ecl_cmb_mirou", duracao: "temporaria" },
  ],
  c043: [{ canal: "danoBonus", alvo: "feitico", expr: "2", quando: "ecl_cmb_arma_corpo" }],
  c088: [
    { canal: "bonusTR", expr: "2", quando: "ecl_cmb_reforco_amaldicoado e armadura_equipada" },
    { canal: "danoBonus", alvo: "arma", expr: "3", quando: "ecl_cmb_danca_marcial" },
    faixa("defesa", "T", { quando: "ecl_cmb_danca_marcial e ecl_cmb_danca_antecedentes" }),
  ],
  c135: [
    faixa("acertoArma", "T", { alvo: "arma", expr: "min(ecl_cmb_faixa_t, ecl_cmb_fogo_aco)", duracao: "temporaria" }),
    { canal: "danoBonus", alvo: "arma", expr: "ecl_cmb_fogo_aco", duracao: "temporaria" },
  ],
};

const etapas = new Map(APRIMORAMENTOS_COMBATENTE.flatMap((marco, indice, cadeia) =>
  ["acerto", "defesa"].map((estatistica) => [
    idCombatenteEcl("aprimorar_" + marco.idNivel + "_" + estatistica),
    { ...marco, estatistica, inicialId: idCombatenteEcl("aprimorar_17_" + estatistica),
      anteriorId: indice ? idCombatenteEcl("aprimorar_" + cadeia[indice - 1].idNivel + "_" + estatistica) : null },
  ])));

const entradas = dados.map((p) => ({
  ...p,
  especializacaoId: "combatente",
  automatica: p.tipo === "base",
  acessoGeral: p.acessoGeral || p.linhagem === "Gerais",
  postura: p.nome === "En Garde" || /^Postura (de Combate:|d[aoe] )/.test(p.nome),
  almaLivre: p.almaLivreTexto.startsWith("Permitido"),
  efeitos: efeitos[p.id.slice(8)] ?? [],
}));

const nomes = new Map(entradas.map((p) => [chaveCombatente(p.nome), p.id]));
nomes.set("regra armadilhas", idCombatenteEcl("c006"));
const estiloId = idCombatenteEcl("c088");
const estilo = {
  id: "ecl_cmb_estilo_amaldicoado", label: "Estilo",
  opcoes: [
    { id: idCombatenteEcl("reforco_amaldicoado"), nome: "Reforço Amaldiçoado", efeitos: [] },
    { id: idCombatenteEcl("danca_marcial"), nome: "Dança Marcial", efeitos: [] },
  ],
};
const aptidoesId = entradas.find((p) => p.nome === "Aptidões de Combate").id;
const aptidoes = {
  id: "ecl_cmb_aptidao", label: "Aptidão", repetivel: true,
  opcoes: [["au", "Aura"], ["cl", "Controle e Leitura"]].map(([alvo, nome]) => ({
    id: idCombatenteEcl(`aptidao_${alvo}`), nome,
    naoAcumulaEntreFontes: true,
    efeitos: [{ canal: "nivelAptidao", alvo, expr: "1", grupoNaoAcumula: `ecl_aptidao_marcial_${alvo}` }],
  })),
};

export const HABILIDADES_COMBATENTE_ECL = entradas.map((p) => {
  const aprimoramento = etapas.get(p.id);
  if (!aprimoramento) {
    const escolha = p.id === aptidoesId ? aptidoes : p.id === estiloId ? estilo : null;
    return { ...p, requisitos: requisitosCombatente(p.requisitosTexto, nomes), ...(escolha ? { escolha } : {}) };
  }
  const { anteriorId, estatistica, nivel } = aprimoramento;
  return {
    ...p, aprimoramento, nivelMin: nivel,
    requisitos: anteriorId ? [{ tipo: "cmbEclPoder", ids: [anteriorId], label: entradas.find((base) => base.id === anteriorId).nome }] : [],
    ...(!anteriorId ? { escolha: {
      id: "ecl_cmb_fonte_aprimorada", label: "Fonte", niveis: [nivel],
      opcoes: entradas.filter((fonte) => fonte.fontes?.[estatistica]?.some((f) => f === "T" || f === "B"))
        .map((fonte) => ({ id: fonte.id, nome: fonte.nome })),
    } } : {}),
  };
});
export const COMBATENTE_ECL_POR_ID = Object.fromEntries(HABILIDADES_COMBATENTE_ECL.map((p) => [p.id, p]));

export function migrarCombatenteEcl(ficha) {
  if (!ehFichaEclesiastes(ficha) || !Array.isArray(ficha.habilidades)
    || !ficha.habilidades.some(ehHabilidadeCombatenteAntiga)) return ficha;
  const habilidades = new Set(ficha.habilidades.filter((id) => !ehHabilidadeCombatenteAntiga(id)));
  const anteriores = new Set(ficha.especializacaoConfig?.combatentePoderesAnteriores ?? []);
  const escolhasHabilidade = { ...ficha.escolhasHabilidade };
  for (const antiga of ficha.habilidades.filter(ehHabilidadeCombatenteAntiga)) {
    const nome = antiga.slice(4).replaceAll("_", " ");
    const nova = COMBATENTE_ECL_POR_ID[nomes.get(chaveCombatente(nome))];
    if (nova?.tipo === "nivel") habilidades.add(nova.id);
    else if (!nova) anteriores.add(antiga);
    if (nova?.id === aptidoesId && Array.isArray(escolhasHabilidade[antiga])) {
      const opcoes = escolhasHabilidade[antiga].map((id) => id.endsWith("_aura") ? idCombatenteEcl("aptidao_au")
        : id.endsWith("_controle_leitura") ? idCombatenteEcl("aptidao_cl") : null).filter(Boolean);
      escolhasHabilidade[nova.id] = [...new Set([...(escolhasHabilidade[nova.id] ?? []), ...opcoes])];
    }
    if (antiga === "cmb_assumir_postura") {
      for (const postura of escolhasHabilidade[antiga] ?? []) {
        const id = nomes.get(chaveCombatente(postura.slice(4).replaceAll("_", " ")));
        if (id) habilidades.add(id);
      }
    }
    delete escolhasHabilidade[antiga];
  }
  return {
    ...ficha, habilidades: [...habilidades], escolhasHabilidade,
    especializacaoConfig: { ...ficha.especializacaoConfig, combatentePoderesAnteriores: [...anteriores] },
  };
}

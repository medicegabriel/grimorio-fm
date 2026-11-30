import dados from "./catalogo.json" with { type: "json" };
import { ehFichaEclesiastes } from "../regras";
import { APRIMORAMENTOS_COMBATENTE } from "./progressao";
import { chaveCombatente, requisitosCombatente } from "./requisitos";

export const idCombatenteEcl = (ref) => `ecl_cmb_${ref.toLowerCase()}`;
export const ehHabilidadeCombatenteEcl = (id) => typeof id === "string" && id.startsWith("ecl_cmb_");
export const ehHabilidadeCombatenteAntiga = (id) => typeof id === "string" && id.startsWith("cmb_");

const niveisBase = { c004: 2, c005: 3, c007: 1, c008: 4 };
const ataqueExtra = {
  id: idCombatenteEcl("ataque_extra"), nome: "Ataque Extra", tipo: "base", nivel: 5,
  linhagem: "Gerais", requisitosTexto: "-.",
  descricao: "Você consegue atacar mais rápido, otimizando seus golpes. Ao realizar a ação Atacar, você pode gastar 2 PE para atacar duas vezes ao invés de uma.",
};

const fontes = {
  c004: { acerto: ["T"] }, c013: { acerto: ["T"] }, c039: { acerto: ["T"] },
  c089: { acerto: ["T"] }, c113: { acerto: ["T"] }, c125: { acerto: ["T"] },
  c129: { acerto: ["T"] }, c133: { acerto: ["T"] }, c135: { acerto: ["T"] },
  c142: { acerto: ["T"] }, c104: { acerto: ["B"] }, c083: { acerto: ["B"] },
  c100: { acerto: ["B"] }, c101: { acerto: ["B"] }, c159: { acerto: ["B"] },
  c185: { acerto: ["E"] }, c007: { defesa: ["T"], acerto: ["T"] },
  c042: { defesa: ["T", "B"] }, c073: { defesa: ["T"] }, c088: { defesa: ["T"] },
  c092: { defesa: ["T"] }, c115: { defesa: ["T"] }, c130: { defesa: ["T"] },
  c137: { defesa: ["T"] }, c141: { defesa: ["T"] }, c079: { defesa: ["B"] },
  c085: { defesa: ["B"] }, c157: { defesa: ["B"] }, c179: { defesa: ["B"] }, c180: { defesa: ["B"] },
};

const pericia = (alvo, expr = "2", extras = {}) => ({ canal: "bonusPericia", alvo, expr, ...extras });
const faixa = (canal, chave, extras = {}) => ({
  canal, expr: `ecl_cmb_faixa_${chave.toLowerCase()}`, faixaCombatente: chave, ...extras,
});
const armasCorpo = "atq:corpo";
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
    { canal: "bonusTR", alvo: "reflexos", quando: semArmaduraPesada, expr: "ecl_cmb_faixa_t" },
  ],
  c027: [pericia("sobrevivencia")],
  c035: [
    { canal: "danoBonus", alvo: "treinada", expr: "2" },
    { canal: "nivelDano", alvo: "treinada", expr: "1" },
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
    { canal: "dadosDano", quando: "ecl_cmb_postura_c129", expr: "1", duracao: "temporaria" },
  ],
  c130: [
    faixa("defesa", "T", { quando: "ecl_cmb_postura_c130", duracao: "temporaria" }),
    { canal: "bonusAcerto", quando: "ecl_cmb_postura_c130", expr: "-4", duracao: "temporaria" },
    { canal: "semAtributoDano", quando: "ecl_cmb_postura_c130", expr: "1", duracao: "temporaria" },
  ],
  c131: [
    { canal: "bonusTR", alvo: "fortitude", quando: "ecl_cmb_postura_c131", expr: "bt", duracao: "temporaria" },
    { canal: "imunidadeMovimentoForcado", quando: "ecl_cmb_postura_c131", expr: "1", duracao: "temporaria" },
  ],
  c172: [
    { canal: "alcanceArmaMult", quando: "ecl_cmb_postura_c172", expr: "2", duracao: "temporaria" },
    { canal: "bonusPericia", quando: "ecl_cmb_postura_c172", expr: "2", duracao: "temporaria" },
    { canal: "preparoTemporario", quando: "ecl_cmb_postura_c172", expr: "2", duracao: "temporaria" },
  ],
  c180: [faixa("defesa", "B"), { canal: "bonusTR", expr: "2" }],
  c146: [{ canal: "rdGeral", expr: "5", quando: "ecl_cmb_armadura_pesada" }],
  c190: [{ canal: "dadosDano", alvo: "arma", expr: "1" }],
};

const entradas = [...dados, ataqueExtra].map((p) => {
  const ref = p.id.slice(8);
  const tipo = ref === "c006" ? "nivel" : p.tipo;
  return {
    ...p, tipo,
    nivel: niveisBase[ref] ?? p.nivel ?? 2,
    especializacaoId: "combatente", automatica: tipo === "base",
    acessoGeral: p.linhagem === "Gerais" || /acesso geral/i.test(p.requisitosTexto),
    ...(fontes[ref] ? { fontes: fontes[ref] } : {}),
    postura: /^Postura (de Combate:|d[aoe] )/.test(p.nome),
    efeitos: efeitos[ref] ?? [],
  };
});

const nomes = new Map(entradas.map((p) => [chaveCombatente(p.nome), p.id]));
nomes.set("regra armadilhas", idCombatenteEcl("c006"));
const aptidoesId = entradas.find((p) => p.nome === "Aptidões de Combate").id;
const aptidoes = {
  id: "ecl_cmb_aptidao", label: "Aptidão", repetivel: true,
  opcoes: [["au", "Aura"], ["cl", "Controle e Leitura"]].map(([alvo, nome]) => ({
    id: idCombatenteEcl(`aptidao_${alvo}`), nome,
    naoAcumulaEntreFontes: true,
    efeitos: [{ canal: "nivelAptidao", alvo, expr: "1", grupoNaoAcumula: `ecl_aptidao_marcial_${alvo}` }],
  })),
};

const aprimoramentos = APRIMORAMENTOS_COMBATENTE.flatMap((marco) => ["acerto", "defesa"].map((estatistica) => ({
  id: idCombatenteEcl(`aprimorar_${marco.nivel}_${estatistica}`),
  nome: `${marco.nome} (${estatistica === "acerto" ? "Acerto" : "Defesa"})`,
  descricao: `A fonte aprimorada fornece a faixa ${marco.faixa} de ${estatistica} enquanto estiver ativa.`,
  tipo: "nivel", nivel: 17, nivelMin: marco.nivel, especializacaoId: "combatente", linhagem: "Gerais",
  requisitos: [],
  aprimoramento: {
    ...marco, estatistica,
    efeito: faixa(estatistica === "defesa" ? "defesa" : "bonusAcerto", marco.faixa),
  },
  escolha: {
    id: "ecl_cmb_fonte_aprimorada", label: "Fonte", niveis: [marco.nivel],
    opcoes: entradas.filter((p) => p.fontes?.[estatistica]?.some((f) => f === "T" || f === "B"))
      .map((p) => ({ id: p.id, nome: p.nome })),
  },
})));

export const HABILIDADES_COMBATENTE_ECL = [
  ...entradas.map((p) => ({
    ...p,
    requisitos: requisitosCombatente(p.requisitosTexto, nomes),
    ...(p.id === aptidoesId ? { escolha: aptidoes } : {}),
  })),
  ...aprimoramentos,
];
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

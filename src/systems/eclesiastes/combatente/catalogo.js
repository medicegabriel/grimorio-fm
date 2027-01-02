import dados from "./catalogo.json" with { type: "json" };
import { ehFichaEclesiastes } from "../regras";
import { APRIMORAMENTOS_COMBATENTE } from "./progressao";
import { chaveCombatente, requisitosCombatente } from "./requisitos";

export const idCombatenteEcl = (ref) => `ecl_cmb_${ref.toLowerCase()}`;
export const ehHabilidadeCombatenteEcl = (id) => typeof id === "string" && id.startsWith("ecl_cmb_");
export const ehHabilidadeCombatenteAntiga = (id) => typeof id === "string" && id.startsWith("cmb_");
export const ID_FUNDAMENTO_ARMADILHAS = idCombatenteEcl("c006");
export const ehModeloArmadilha = (id) => ["c028", "c029", "c030", "c031"].some((ref) => id === idCombatenteEcl(ref));
export const AMBIENTES_EXPLORADOR = [
  ["urbano", "Urbano"], ["deserto", "Deserto"], ["floresta", "Floresta"],
  ["gelo", "Gelo"], ["montanha", "Montanha"], ["aguas", "Lagos e Mares"],
].map(([id, nome]) => ({ id: idCombatenteEcl(`ambiente_${id}`), nome }));
const escolhaAmbiente = { id: idCombatenteEcl("ambiente"), label: "Ambiente", opcoes: AMBIENTES_EXPLORADOR };

const niveisBase = { c004: 5, c005: 13, c007: 1, c190: 20 };

const fontes = {
  // Revisão de 09/12/2026: Muralha, En Garde, Sol, Lua, Devastação, Aríete e
  // Mestre da Infiltração deixaram as faixas e passaram a valores fixos.
  c013: { acerto: ["T"] },
  c089: { acerto: ["T"] }, c113: { acerto: ["T"] }, c125: { acerto: ["T"] },
  c135: { acerto: ["T"] },
  c142: { acerto: ["T"] }, c104: { acerto: ["B"] }, c083: { acerto: ["B"] },
  c100: { acerto: ["B"] }, c101: { acerto: ["B"] }, c159: { acerto: ["B"] },
  c007: { defesa: ["T"], acerto: ["T"] },
  c073: { defesa: ["T"] }, c088: { defesa: ["T"] },
  c092: { defesa: ["T"] },
  c137: { defesa: ["T"] }, c141: { defesa: ["T"] }, c079: { defesa: ["B"] },
  c085: { defesa: ["B"] }, c157: { defesa: ["B"] }, c179: { defesa: ["B"] }, c180: { defesa: ["B"] },
};

const pericia = (alvo, expr = "2", extras = {}) => ({ canal: "bonusPericia", alvo, expr, ...extras });
const faixa = (canal, chave, extras = {}) => ({
  canal, expr: `ecl_cmb_faixa_${chave.toLowerCase()}`, faixaCombatente: chave, ...extras,
});
const armasCorpo = "atq:corpo";
const metadeBT = "piso(bt / 2)";
const semArmaduraPesada = "nao ecl_cmb_armadura_pesada e nao ecl_cmb_imovel";
/** Degraus de quatro níveis depois do nível de aquisição: 0 até lá, 1 aos +4, 2 aos +8... */
const aCada4 = (desde) => `piso(max(0, nivel_combatente - ${desde}) / 4)`;
const naPostura = (ref, efeito) => ({ ...efeito, quando: `ecl_cmb_postura_${ref}`, duracao: "temporaria" });

const efeitos = {
  c007: [{ canal: "pontosPreparo", expr: "nivel_combatente + bt" }],
  c010: [{ canal: "alcanceArma", alvo: armasCorpo, expr: "1.5" }],
  c011: [{ canal: "movimento", quando: "ecl_cmb_impeto", expr: "5", duracao: "temporaria" }],
  c015: [pericia("atletismo", metadeBT)],
  c017: [pericia("guerra", metadeBT)],
  c064: [{ canal: "iniciativa", expr: "piso(mod_presenca / 2)" }],
  c074: ["acrobacia", "atletismo", "furtividade", "percepcao", "sobrevivencia"].map((id) =>
    pericia(id, metadeBT, { quando: "ecl_cmb_ambiente_explorado" })),
  c091: [
    pericia("acrobacia", metadeBT),
    { canal: "resistirManobra", alvo: "agarrar", expr: "2" },
    { canal: "resistirManobra", alvo: "derrubar", expr: "2" },
  ],
  passos_evasivos: [{ canal: "defesa", quando: "ecl_cmb_escaramuca", expr: metadeBT }],
  reflexos_acrobaticos: [{ canal: "bonusTR", alvo: "reflexos", quando: "ecl_cmb_escaramuca", expr: `3 + ${aCada4(13)}` }],
  c095: [{ canal: "nivelDano", quando: "ecl_cmb_sucesso_ativo", expr: `4 + 2 * ${aCada4(9)}` }],
  c019: [{ canal: "margemCritico", expr: "1", grupoNaoAcumula: "ecl_cmb_critico" }],
  c020: [{ canal: "dadosCritico", expr: "1" }],
  c025: [{ canal: "danoBonus", alvo: "grupo:tiro", expr: "6" }],
  c114: [{ canal: "margemCritico", expr: "2", grupoNaoAcumula: "ecl_cmb_critico" }],
  c047: [pericia("furtividade")],
  c060: [pericia("prestidigitacao", "max(0, mod_inteligencia)"), pericia("furtividade", "max(0, mod_inteligencia)")],
  c061: [pericia("furtividade")],
  c092: [
    faixa("defesa", "T", { quando: semArmaduraPesada }),
    { canal: "bonusTR", alvo: "reflexos", quando: semArmaduraPesada, expr: "ecl_cmb_faixa_t" },
  ],
  c027: [pericia("sobrevivencia", metadeBT)],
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
  c042: [
    naPostura("c042", { canal: "defesa", expr: "2" }),
    naPostura("c042", { canal: "rdGeral", expr: "4" }),
  ],
  c086: [
    naPostura("c086", { canal: "bonusTR", alvo: "fortitude", expr: "2" }),
    naPostura("c086", { canal: "danoBonus", expr: `3 + 3 * ${aCada4(5)}` }),
  ],
  c115: [
    naPostura("c115", { canal: "defesa", expr: metadeBT }),
    naPostura("c115", { canal: "margemCritico", expr: "min(2, 1 + piso(nivel_combatente / 13))" }),
  ],
  c128: [{ canal: "nivelDano", alvo: "basico", expr: `2 + 2 * ${aCada4(13)}`,
    quando: "ecl_cmb_postura_c128 e ecl_cmb_armadura_pesada", duracao: "temporaria" }],
  c129: [
    naPostura("c129", { canal: "bonusAcerto", expr: `3 + ${aCada4(13)}` }),
    naPostura("c129", { canal: "defesa", expr: "-4" }),
    naPostura("c129", { canal: "dadosDano", expr: "1" }),
  ],
  c130: [
    naPostura("c130", { canal: "defesa", expr: `2 + ${aCada4(5)}` }),
    naPostura("c130", { canal: "bonusAcerto", expr: `-(2 + ${aCada4(5)})` }),
  ],
  c131: [
    naPostura("c131", { canal: "rdGeral", expr: `6 + 2 * ${aCada4(13)}` }),
    naPostura("c131", { canal: "resistirManobra", alvo: "empurrar", expr: "2" }),
  ],
  c172: [
    naPostura("c172", { canal: "alcanceArmaMult", expr: "2" }),
    naPostura("c172", { canal: "bonusPericia", expr: `2 + ${aCada4(13)}` }),
    naPostura("c172", { canal: "preparoTemporario", expr: "2" }),
  ],
  c180: [faixa("defesa", "B"), { canal: "bonusTR", expr: "2" }],
  c146: [{ canal: "rdGeral", expr: `10 + 5 * ${aCada4(13)}`, quando: "ecl_cmb_armadura_pesada" }],
  c190: [{ canal: "dadosDano", alvo: "arma", expr: "1" }],
};

const entradas = dados.filter((p) => p.id !== idCombatenteEcl("c008")).map((p) => {
  const ref = p.id.slice(8);
  const tipo = p.tipo;
  return {
    ...p, tipo,
    nivel: niveisBase[ref] ?? p.nivel ?? 2,
    especializacaoId: "combatente", automatica: tipo === "base" || tipo === "fundamento",
    acessoGeral: p.linhagem === "Gerais" || /acesso geral/i.test(p.requisitosTexto),
    ...(fontes[ref] ? { fontes: fontes[ref] } : {}),
    // A entrada em PP marca a postura (En Garde é postura sem o nome).
    postura: typeof p.entrada === "number" || /^Postura (de Combate:|d[aoe] )/.test(p.nome),
    efeitos: efeitos[ref] ?? [],
  };
});

const nomes = new Map(entradas.map((p) => [chaveCombatente(p.nome), p.id]));
nomes.set("golpe especial", idCombatenteEcl("c007"));
nomes.set("golpe pessoal", idCombatenteEcl("c007"));
nomes.set("regra armadilhas", idCombatenteEcl("c006"));
for (const [antigo, ref] of Object.entries({
  "Audácia": "c045", "Escaramuça": "c137", "Escaramuça Superior": "c179",
  "Cobrir de Pólvora": "c096", "Estampido Ensurdecedor": "c160",
  "Entrada Triunfal": "c184", "Armadilha: Cabo de Contenção": "c030",
})) nomes.set(chaveCombatente(antigo), idCombatenteEcl(ref));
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

// Estilo Único: uma postura com entrada 2 PP mais barata, escolhida no 9º nível.
export const ESTILO_UNICO_ID = idCombatenteEcl("n205");
const estiloUnico = {
  id: "ecl_cmb_estilo_unico", label: "Postura", niveis: [9],
  opcoes: entradas.filter((p) => p.postura).map((p) => ({ id: p.id, nome: p.nome })),
};

export const HABILIDADES_COMBATENTE_ECL = [
  ...entradas.map((p) => ({
    ...p,
    requisitos: requisitosCombatente(p.requisitosTexto, nomes),
    ...(p.id === aptidoesId ? { escolha: aptidoes } : {}),
    ...(p.id === ESTILO_UNICO_ID ? { escolha: estiloUnico } : {}),
    ...(p.id === idCombatenteEcl("c073") ? { escolha: escolhaAmbiente } : {}),
    ...(p.id === idCombatenteEcl("c074") ? { escolha: { ...escolhaAmbiente, distintaDe: idCombatenteEcl("c073") } } : {}),
  })),
  ...aprimoramentos,
];
export const COMBATENTE_ECL_POR_ID = Object.fromEntries(HABILIDADES_COMBATENTE_ECL.map((p) => [p.id, p]));

/**
 * Poderes que a revisão de 09/12/2026 tirou do catálogo: a Postura do Dragão e os
 * seis aprimoramentos de Acerto e Defesa (17, 21 e 26). A ficha que os tinha os
 * perde, a vaga volta a ficar livre e o criador avisa pelo mesmo selo dos
 * poderes antigos sem correspondência.
 */
const ehRemovidoNaRevisao = (id) => typeof id === "string"
  && (id === idCombatenteEcl("c132") || id.startsWith(idCombatenteEcl("aprimorar_")));

const NOMES_REMOVIDOS = {
  c132: "Postura do Dragão",
  aprimorar_17: "Especialização Avançada", aprimorar_21: "Maestria Marcial", aprimorar_26: "Domínio Absoluto",
};
/** Nome legível de um poder tirado pela revisão, para o aviso do criador. */
export function nomeCombatenteRemovido(id) {
  if (!ehRemovidoNaRevisao(id)) return null;
  const ref = id.slice(8);
  if (ref === "c132") return NOMES_REMOVIDOS.c132;
  const [, nivel, estatistica] = ref.split("_");
  return `${NOMES_REMOVIDOS[`aprimorar_${nivel}`] ?? "Aprimoramento"} (${estatistica === "defesa" ? "Defesa" : "Acerto"})`;
}

export function migrarCombatenteEcl(ficha) {
  if (!ehFichaEclesiastes(ficha) || !Array.isArray(ficha.habilidades)
    || !ficha.habilidades.some((id) => ehHabilidadeCombatenteAntiga(id) || ehRemovidoNaRevisao(id))) return ficha;
  const removidos = ficha.habilidades.filter(ehRemovidoNaRevisao);
  const habilidades = new Set(ficha.habilidades.filter((id) => !ehHabilidadeCombatenteAntiga(id) && !ehRemovidoNaRevisao(id)));
  const anteriores = new Set([...(ficha.especializacaoConfig?.combatentePoderesAnteriores ?? []), ...removidos]);
  const escolhasHabilidade = { ...ficha.escolhasHabilidade };
  for (const antiga of ficha.habilidades.filter(ehHabilidadeCombatenteAntiga)) {
    const nome = antiga.slice(4).replaceAll("_", " ");
    const nova = COMBATENTE_ECL_POR_ID[nomes.get(chaveCombatente(nome))];
    if (nova?.tipo === "nivel" || nova?.tipo === "fundamento") habilidades.add(nova.id);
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
  for (const removido of removidos) delete escolhasHabilidade[removido];
  return {
    ...ficha, habilidades: [...habilidades], escolhasHabilidade,
    especializacaoConfig: { ...ficha.especializacaoConfig, combatentePoderesAnteriores: [...anteriores] },
  };
}

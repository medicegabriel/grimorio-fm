/* A CONSULTA DA CRIATURA DA 2.5.2 NO ENCONTRO (feedback do Lucky, 2026-12-23): o que a ficha do `/` mostra e o painel do Encontro
   não trazia. Só leitura. Origem das contas e dos textos: `CombatantPanel.jsx` (`DefensesList`, Atributos Base, Níveis de Aptidão,
   Perícias, Aptidões, Características, Dotes, Treinamentos e Notas do Narrador). */
import { getAptidaoByKey, resolveAptidaoDescription } from "../../../../components/fm-aptidoes";
import { getCaracteristicaByKey, getCaracteristicaTabelaDestaque, resolveCaracteristicaDescription } from "../../../../components/fm-caracteristicas";
import { getDoteByKey, resolveDoteDescription } from "../../../../components/fm-dotes";
import { getBarreiraAptidaoBonus, getTreinamentoByKey } from "../../../../components/fm-treinamentos";
import { getModifier } from "../../../../components/fm-tables";
import { exigirDerivado, normCond, semTravessao } from "./m252-vital";
import { CONDICAO_TEXTOS } from "../../afty-condicoes";

const ATRIBUTOS = [
  ["forca", "Força"], ["destreza", "Destreza"], ["constituicao", "Constituição"],
  ["inteligencia", "Inteligência"], ["sabedoria", "Sabedoria"], ["presenca", "Presença"],
];
const NIVEIS = [["au", "Aura"], ["cl", "Controle e Leitura"], ["bar", "Barreira"], ["dom", "Domínio"], ["er", "Energia Reversa"]];
const NIVEL_MAX = 5;
const DEFESAS = [["imunidades", "Imunidades"], ["resistencias", "Resistências"], ["vulnerabilidades", "Vulnerabilidades"]];

/* A ficha da 2.5.2 grava a condição sem acento ("caido"). O nome de tela é o do catálogo, e o que ele não tem fica aqui. */
const ROTULOS = new Map([
  ...Object.keys(CONDICAO_TEXTOS).map((n) => [normCond(n), n]),
  ["doenca", "Doença"], ["sangramento medio", "Sangramento Médio"],
]);
export const rotuloDaCondicao = (c) => ROTULOS.get(normCond(c)) ?? c;

const limpo = (texto) => semTravessao(texto ?? "").trim();
const lista = (v) => (Array.isArray(v) ? v.filter(Boolean) : []);
const tabelaDe = (tabela, destaque = null) => (tabela ? {
  titulo: limpo(tabela.titulo), colunas: lista(tabela.colunas).map(limpo), linhas: lista(tabela.linhas).map((l) => l.map(limpo)), destaque,
} : null);

/** `imunesAgora` são as condições das automações ligadas (`extrasDoPainel(...).imunes`), que entram junto das fixas da ficha. */
export function consultaDaFicha(d, imunesAgora = []) {
  const { snapshot: f, attributes, skills } = exigirDerivado(d);
  const ctx = { core: f.core, attributes: f.attributes, aptidoes: f.aptidoes };
  const itens = (campo, monta) => lista(f[campo]).map((x, i) => ({ id: x.id ?? `${campo}:${i}`, nome: limpo(x.nome), grupo: limpo(x.categoria), tabela: null, ...monta(x) }));

  const fixas = lista(f.defenses?.condicoesImunes);
  const daFicha = new Set(fixas.map(normCond));
  const condicoes = [...fixas, ...lista(imunesAgora).filter((c) => !daFicha.has(normCond(c)))].map((c) => limpo(rotuloDaCondicao(c)));

  return {
    atributos: ATRIBUTOS.map(([id, nome]) => {
      const valor = attributes?.[id] ?? f.attributes?.[id] ?? 10;
      return { id, nome, valor, mod: getModifier(valor) };
    }),
    pericias: lista(skills).filter((p) => p.name?.trim()).map((p) => ({ id: p.id ?? p.name, nome: limpo(p.name), mod: p.mod ?? 0, treinada: !!p.mastered }))
      .sort((a, b) => b.mod - a.mod),
    niveis: NIVEIS.map(([id, nome]) => {
      const base = Number(f.aptidoes?.[id]) || 0;
      return { id, nome, nivel: id === "bar" ? Math.min(base + getBarreiraAptidaoBonus(lista(f.treinamentos)), NIVEL_MAX) : base };
    }).filter((n) => n.nivel > 0),
    defesas: [
      ...DEFESAS.map(([id, nome]) => ({ id, nome, itens: lista(f.defenses?.[id]).map((r) => [limpo(r.tipo), r.nivel].filter((x) => x != null && x !== "").join(" ")) })),
      { id: "condicoes", nome: "Imune a Condições", itens: condicoes },
    ].filter((g) => g.itens.length),
    aptidoes: itens("aptidoesEspeciais", (a) => {
      const cat = a.key ? getAptidaoByKey(a.key) : null;
      return { texto: limpo(cat ? resolveAptidaoDescription(cat, { ...ctx, subChoice: a.subChoice }) : a.descricao), tabela: tabelaDe(cat?.tabela) };
    }),
    caracteristicas: itens("caracteristicas", (c) => {
      const cat = c.key ? getCaracteristicaByKey(c.key) : null;
      const doItem = { ...ctx, subChoice: c.subChoice, notaPersonalizada: c.notaPersonalizada };
      return {
        texto: limpo(cat ? resolveCaracteristicaDescription(cat, doItem) : c.descricao),
        tabela: tabelaDe(cat?.tabela, cat ? getCaracteristicaTabelaDestaque(cat, doItem) : null),
      };
    }),
    dotes: itens("dotes", (x) => {
      const cat = x.key ? getDoteByKey(x.key) : null;
      return { texto: limpo(cat ? resolveDoteDescription(cat, { ...ctx, subChoice: x.subChoice }) : x.descricao) };
    }),
    treinos: itens("treinamentos", (x) => {
      const cat = x.key ? getTreinamentoByKey(x.key) : null;
      return { texto: limpo(cat ? (typeof cat.descriptionFn === "function" ? cat.descriptionFn(ctx) : cat.descricao) : x.descricao) };
    }),
    notas: limpo(f.narratorNotes),
  };
}

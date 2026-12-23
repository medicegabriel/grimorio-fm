/* A CONSULTA DA CRIATURA DA 2.5.2 NO ENCONTRO, 2026-12-23 (`encontros/motores/m252-consulta.js`): Atributos, Perícias, Níveis de
   Aptidão, defesas, Aptidões, Características, Dotes, Treinos e Notas do Narrador, com os textos da própria 2.5.2. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const SRC = new URL("../src/", import.meta.url).href;
await import(SRC + "systems/afty/afty-derive.js");
const V = await import(SRC + "systems/afty/encontros/motores/m252-vital.js");
const { consultaDaFicha, rotuloDaCondicao } = await import(SRC + "systems/afty/encontros/motores/m252-consulta.js");
const { normalizeDraft } = await import(SRC + "components/fm-creature-ops.js");
const { deriveStats } = await import(SRC + "components/fm-derive.js");
const { getDoteByKey, resolveDoteDescription } = await import(SRC + "components/fm-dotes.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const TRAVESSAO = String.fromCharCode(0x2014);
const criatura = (extra = {}) => {
  const f = normalizeDraft({ name: "Teste", core: { nd: 8, patamar: "desafio" }, attributes: { forca: 20, sabedoria: 8 }, ...extra });
  const d = deriveStats(f);
  return { ...f, stats: d.stats, saves: d.saves, critMargins: d.critMargins, skills: f.skills.map((k) => ({ ...k, mod: d.skillDerivations[k.id].finalMod })) };
};
const consulta = (f, imunes) => {
  const cs = V.estadoInicial?.(f) ?? { hpCurrent: f.stats.hpMax, peCurrent: f.stats.peMax, activeConditions: [], activeModifiers: [] };
  return consultaDaFicha(V.derivarVivo(f, cs), imunes);
};

const vazia = consulta(criatura());
t("ficha sem nada só tem os atributos", [vazia.atributos.length, vazia.pericias, vazia.niveis, vazia.defesas, vazia.aptidoes, vazia.caracteristicas, vazia.dotes, vazia.treinos, vazia.notas], [6, [], [], [], [], [], [], [], ""]);
t("atributo com o modificador", vazia.atributos.filter((a) => ["forca", "sabedoria"].includes(a.id)).map((a) => [a.valor, a.mod]), [[20, 5], [8, -1]]);

const cheia = consulta(criatura({
  aptidoes: { au: 2, bar: 0 },
  skills: [{ id: "a", name: "Percepção", attribute: "sabedoria" }, { id: "b", name: "Atletismo", attribute: "forca", mastered: true }, { id: "c", name: "  " }],
  defenses: { imunidades: [{ tipo: "venenoso" }], resistencias: [{ tipo: "cortante", nivel: 2 }], condicoesImunes: ["caido"] },
  aptidoesEspeciais: [{ id: "x", nome: "Própria", categoria: "Aura", descricao: `Texto ${TRAVESSAO} da mesa` }],
  caracteristicas: [{ id: "y", key: "aura", nome: "Aura" }],
  dotes: [{ id: "z", key: "aparar_ataque", nome: "Aparar Ataque" }],
  treinamentos: [{ id: "w", key: "agilidade", nome: "Agilidade" }],
  narratorNotes: "Foge na metade.",
}), ["Caído", "Cego"]);
t("perícias da maior para a menor, sem a de nome vazio", cheia.pericias.map((p) => [p.nome, p.treinada]), [["Atletismo", true], ["Percepção", false]]);
t("só os níveis de aptidão que a criatura tem", cheia.niveis, [{ id: "au", nome: "Aura", nivel: 2 }]);
t("defesas, com a condição da automação ligada sem repetir a fixa", cheia.defesas.map((g) => [g.id, g.itens]), [["imunidades", ["venenoso"]], ["resistencias", ["cortante 2"]], ["condicoes", ["Caído", "Cego"]]]);
t("condição gravada sem acento sai com o rótulo", consulta(criatura({ defenses: { condicoesImunes: ["doenca", "enfeiticado", "sangramento medio", "imovel"] } })).defesas[0].itens,
  ["Doença", "Enfeitiçado", "Sangramento Médio", "Imóvel"]);
t("aptidão própria usa o texto gravado, sem travessão", cheia.aptidoes[0].texto, "Texto : da mesa".replace(" :", ":"));
t("dote do livro traz o texto do catálogo", cheia.dotes[0].texto.length > 20 && cheia.dotes[0].texto.slice(0, 20) === resolveDoteDescription(getDoteByKey("aparar_ataque"), {}).slice(0, 20), true);
t("característica traz a tabela", [cheia.caracteristicas[0].tabela?.colunas.length, cheia.caracteristicas[0].tabela?.linhas.length], [7, 5]);
t("treino com texto", cheia.treinos[0].texto.length > 0, true);
t("notas do narrador", cheia.notas, "Foge na metade.");
t("nenhum travessão na consulta", JSON.stringify(cheia).includes(TRAVESSAO), false);

/* O painel também abre para o jogador com a ficha delegada na Sala: a consulta só com `doMestre`, que só a tela do Mestre passa. */
const ler = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
t("as Notas pedem doMestre", ler("systems/afty/encontros/telas/PainelCriatura252.jsx").includes("{doMestre && consulta.notas && ("), true);
for (const trecho of ["{doMestre && consulta.defesas.length", '{doMestre && <div className="ec-p252-grade">', '{doMestre && [["Aptidões Amaldiçoadas"'])
  t(`só o Mestre: ${trecho}`, ler("systems/afty/encontros/telas/PainelCriatura252.jsx").includes(trecho), true);
t("a luta do Mestre passa e a Sala não", [/\sdoMestre\s/.test(ler("systems/afty/encontros/telas/LutaDoMestre.jsx")), ler("nuvem/sala-ui/TelaDoJogador.jsx").includes("doMestre")], [true, false]);

t("condição com o nome do catálogo", ["caido", "imovel", "enfeiticado", "sangramento medio"].map(rotuloDaCondicao), ["Caído", "Imóvel", "Enfeitiçado", "Sangramento Médio"]);

if (bad.length) { console.log(`FALHAS (${bad.length}):`); for (const b of bad) console.log("  " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

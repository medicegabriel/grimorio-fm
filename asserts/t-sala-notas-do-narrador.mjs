/* As Notas do Narrador só para os Mestres (2026-12-23). O corte é do banco, provado em
   supabase/prova-notas-do-narrador-pglite.mjs. Aqui é a volta delas para dentro da ficha, no aparelho do Mestre. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}",
);
await import("../src/systems/afty/afty-derive.js");
const { comNotasDoMestre, estavel } = await import("../src/nuvem/sala-cliente.js");
const { fichaParaSubir } = await import("../src/nuvem/sala-encontro.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ficha = { parte: "ficha", versao: 2, dados: { name: "Orc" } };
const mestre = { parte: "mestre", versao: 1, dados: { narratorNotes: "Segredo" } };
const junta = comNotasDoMestre({ ficha, mestre });
t("a nota volta à ficha", junta.ficha.dados, { name: "Orc", narratorNotes: "Segredo" });
t("a versão da ficha não muda", junta.ficha.versao, 2);
t("juntar de novo devolve o mesmo objeto", comNotasDoMestre(junta) === junta, true);
const semLinha = { ficha };
t("quem não lê a linha do Mestre fica sem a nota", comNotasDoMestre(semLinha) === semLinha, true);
const soMestre = { mestre };
t("sem ficha, nada a juntar", comNotasDoMestre(soMestre) === soMestre, true);
t("nota apagada vale sobre a que estava junta",
  comNotasDoMestre({ ficha: junta.ficha, mestre: { ...mestre, dados: { narratorNotes: "" } } }).ficha.dados.narratorNotes, "");
const vazia = { ficha: { ...ficha, dados: { name: "Orc", narratorNotes: "" } }, mestre: { ...mestre, dados: { narratorNotes: "" } } };
t("nota vazia não cria objeto novo", comNotasDoMestre(vazia) === vazia, true);
t("a ficha do aparelho não sobe de novo só pela nota",
  fichaParaSubir({ name: "Orc", narratorNotes: "Segredo" }, junta.ficha.dados), false);
t("a nota editada sobe", fichaParaSubir({ name: "Orc", narratorNotes: "Outra" }, junta.ficha.dados), true);
t("estavel não liga para a ordem", estavel({ a: 1, b: 2 }) === estavel({ b: 2, a: 1 }), true);

if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

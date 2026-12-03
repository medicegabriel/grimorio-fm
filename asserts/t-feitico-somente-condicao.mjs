import { register } from "node:module";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const { createBlankFeitico, resumoFeiticos } = await import("../src/systems/afty/afty-feiticos.js");
const veu = {
  ...createBlankFeitico(), nome: "Véu de Névoa", nivel: 3, focoCondicao: true,
  condicoes: [
    { nome: "Abalado", forca: "fraca" },
    { nome: "Amedrontado", forca: "media" },
    { nome: "Paralisado", forca: "extrema" },
  ],
};
const prolongada = { liberacao: { melhorias: ["duracao_prolongada"] } };
let ok = 0;
let falhas = 0;

function testa(nome, mudancas, esperado, contexto) {
  const feiticos = [{ ...veu, ...mudancas }];
  const [linha] = resumoFeiticos({ feiticos }, { nd: 20, ...contexto });
  const real = linha.propriedades.find((p) => p.id === "condicoes")?.valor;
  if (real === esperado) {
    ok += 1;
    console.log(`OK ${nome}: ${real}`);
  } else {
    falhas += 1;
    console.error(`FALHOU ${nome}\n  Real: ${real}\n  Esperado: ${esperado}`);
  }
}

testa("Véu de Névoa, nível 3", {},
  "Abalado (Fraca, 4 rodadas), Amedrontado (Média, 3 rodadas), Paralisado (Extrema, 1 rodada)");
testa("Extrema disponível no nível normal", { nivel: 4 },
  "Abalado (Fraca, 5 rodadas), Amedrontado (Média, 4 rodadas), Paralisado (Extrema, 1 rodada)");
testa("Condição não Extrema acima do nível normal", {
  nivel: 2, condicoes: [{ nome: "Cego", forca: "forte" }],
}, "Cego (Forte, 1 rodada)");
testa("Duração normal sem Somente Condição", { nivel: 4, focoCondicao: false },
  "Abalado (Fraca, 4 rodadas), Amedrontado (Média, 3 rodadas), Paralisado (Extrema, 1 rodada)");
testa("Condição com duração de cena", { nivel: "max" },
  "Abalado (Fraca, cena), Amedrontado (Média, 6 rodadas), Paralisado (Extrema, 1 rodada)");
testa("Duração Prolongada soma às condições do nível normal", {},
  "Abalado (Fraca, 5 rodadas), Amedrontado (Média, 4 rodadas), Paralisado (Extrema, 1 rodada)", prolongada);

if (falhas) process.exitCode = 1;
else console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

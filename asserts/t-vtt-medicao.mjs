/* VTT dos Encontros, T-12 (2026-12-09): a grade e a medição com a diagonal da mesa (DR-01, E-05).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 1.7 e 3.2. O que se prende aqui: o exemplo de DR-01 (3 quadrados na
   diagonal) dá 4,5, 6 e 6,36 m nos três modos, Chebyshev é o padrão, a Alternada conta as diagonais do caminho
   inteiro, o terreno dobra o custo sem mexer na distância, e o arquivo é folha. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync } from "node:fs";

const V = new URL("../src/systems/afty/encontros/vtt/", import.meta.url).href;
const G = await import(V + "grade.js");
const K = await import(V + "contrato-chave.js");
const C = await import(V + "contrato-cena.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const m2 = (r) => G.arredondar2(r.metros);
const em = (pts, diagonal, extra = {}) => G.medirCaminho(pts, { diagonal, ...extra });

/* 1. O EXEMPLO DE DR-01 */
const DIAG3 = [[0, 0], [3, 3]];
t("Chebyshev, 3 na diagonal", m2(em(DIAG3, "chebyshev")), 4.5);
t("Alternada, 3 na diagonal", m2(em(DIAG3, "alternada")), 6);
t("Euclidiana, 3 na diagonal", m2(em(DIAG3, "euclidiana")), 6.36);
t("o padrão é Chebyshev", G.DIAGONAL_PADRAO, "chebyshev");
t("sem modo, mede em Chebyshev", m2(G.medirCaminho(DIAG3)), 4.5);
t("modo desconhecido volta ao padrão", em(DIAG3, "manhattan").diagonal, "chebyshev");
t("a mesa padrão do contrato é a mesma", K.PADRAO_MOVIMENTO.diagonal, G.DIAGONAL_PADRAO);
t("o texto do exemplo", ["chebyshev", "alternada", "euclidiana"].map((d) => G.textoMetros(em(DIAG3, d).metros)), ["4,5 m", "6 m", "6,36 m"]);
t("em células", ["chebyshev", "alternada"].map((d) => em(DIAG3, d).celulas), [3, 4]);

/* 2. A CONTA DA DISTÂNCIA SOLTA */
t("reta é igual nos três", ["chebyshev", "alternada", "euclidiana"].map((d) => G.distanciaEmCelulas(5, 0, d)), [5, 5, 5]);
t("3 por 1", ["chebyshev", "alternada", "euclidiana"].map((d) => G.arredondar2(G.distanciaEmCelulas(3, 1, d))), [3, 3, 3.16]);
t("4 por 4 na Alternada", G.distanciaEmCelulas(4, 4, "alternada"), 6);
t("5 por 5 na Alternada", G.distanciaEmCelulas(5, 5, "alternada"), 7);
t("o sinal não importa", G.distanciaEmCelulas(-3, 3, "alternada"), 4);
t("número inválido", G.distanciaEmCelulas(NaN, 1), null);

/* 3. CAMINHOS COM PONTOS DE PASSAGEM */
t("Alternada conta as diagonais do caminho inteiro", em([[0, 0], [1, 1], [2, 2]], "alternada").celulas, 3);
t("a mesma soma em um trecho só", em([[0, 0], [2, 2]], "alternada").celulas, 3);
t("a primeira diagonal custa 1 e a segunda 2", em([[0, 0], [1, 1], [2, 2]], "alternada").trechos.map((x) => x.celulas), [1, 2]);
t("trecho e volta somam", em([[0, 0], [4, 0], [4, 3]], "chebyshev").celulas, 7);
t("em L na Euclidiana", m2(em([[0, 0], [4, 0], [4, 3]], "euclidiana")), 10.5);
t("a trilha traz de, para, celulas, metros e custoM", Object.keys(em(DIAG3, "chebyshev").trechos[0]), ["de", "para", "celulas", "metros", "custoM"]);
t("metros por célula editável", m2(em(DIAG3, "chebyshev", { metrosPorCelula: 1 })), 3);
t("metros por célula inválido volta a 1,5", m2(em(DIAG3, "chebyshev", { metrosPorCelula: -2 })), 4.5);
t("ponto como objeto", m2(G.medirCaminho([{ x: 0, y: 0 }, { x: 3, y: 3 }])), 4.5);
t("um ponto só", G.medirCaminho([[0, 0]]), null);
t("ponto inválido", G.medirCaminho([[0, 0], [NaN, 1]]), null);
t("não é lista", G.medirCaminho(null), null);
t("parado mede zero", m2(G.medirCaminho([[2, 2], [2, 2]])), 0);
t("a reta de 7 quadrados", m2(G.medirCaminho([[0, 0], [7, 0]])), 10.5);
t("3 por 1 passa por 3 quadrados", em([[0, 0], [3, 1]], "chebyshev").celulas, 3);

/* 4. CUSTO DE TERRENO (p.292) */
const dificil = (c, l) => (c >= 2 && c <= 3 && l === 0 ? 2 : 1);
const comTerreno = em([[0, 0], [5, 0]], "chebyshev", { custoCelula: dificil });
t("o terreno dobra o custo", comTerreno.custoM, 10.5);
t("a distância não muda", comTerreno.metros, 7.5);
t("custo em células", comTerreno.custoCelulas, 7);
t("sem terreno custo é a distância", [em([[0, 0], [5, 0]]).custoM, em([[0, 0], [5, 0]]).metros], [7.5, 7.5]);
t("terreno na Euclidiana, reta", em([[0, 0], [5, 0]], "euclidiana", { custoCelula: dificil }).custoCelulas, 7);
t("terreno na Alternada", em([[0, 0], [5, 0]], "alternada", { custoCelula: dificil }).custoCelulas, 7);
t("custo inválido conta 1", em([[0, 0], [3, 0]], "chebyshev", { custoCelula: () => NaN }).custoCelulas, 3);
t("a célula de partida não conta", em([[0, 0], [1, 0]], "chebyshev", { custoCelula: (c) => (c === 0 ? 9 : 1) }).custoCelulas, 1);
t("diagonal em terreno na Alternada", em([[0, 0], [2, 2]], "alternada", { custoCelula: (c, l) => (c === 2 ? 2 : 1) }).custoCelulas, 5);

/* 5. PIXELS E GRADES */
const grade = { tipo: "quadrada", celulaPx: 100, deslocX: 50, deslocY: 0, metrosPorCelula: 1.5 };
t("célula do ponto com deslocamento", G.celulaDoPonto(149, 99, grade), { c: 0, l: 0 });
t("célula do ponto, depois da borda", G.celulaDoPonto(150, 100, grade), { c: 1, l: 1 });
t("célula antes da origem", G.celulaDoPonto(0, -1, grade), { c: -1, l: -1 });
t("o centro da célula", G.centroDaCelula(1, 2, grade), { x: 200, y: 250 });
t("canto mais próximo", G.cantoMaisProximo(160, 40, grade), { x: 150, y: 0 });
t("sem calibração não há célula", [G.celulaDoPonto(10, 10, { tipo: "quadrada", celulaPx: null }), G.cantoMaisProximo(1, 1, null)], [null, null]);
t("pixels na quadrada", m2(G.medirPixels([{ x: 60, y: 10 }, { x: 360, y: 310 }], grade)), 4.5);
t("pixels na Alternada", m2(G.medirPixels([[60, 10], [360, 310]], grade, { diagonal: "alternada" })), 6);
t("pixels na Euclidiana", m2(G.medirPixels([[60, 10], [360, 310]], grade, { diagonal: "euclidiana" })), 6.36);
t("a escala da cena vale", m2(G.medirPixels([[60, 10], [360, 310]], { ...grade, metrosPorCelula: 3 })), 9);
t("quadrada sem calibração", G.medirPixels([[0, 0], [100, 100]], { tipo: "quadrada", celulaPx: null }), null);
t("grade livre mede a reta", m2(G.medirPixels([[0, 0], [300, 400]], { tipo: "livre", celulaPx: 100, metrosPorCelula: 1.5 }, { diagonal: "chebyshev" })), 7.5);
t("grade livre sem calibração", G.medirPixels([[0, 0], [300, 400]], { tipo: "livre", celulaPx: null }), null);
t("hex não mede", [G.medirPixels([[0, 0], [300, 400]], { tipo: "hexColunas", celulaPx: 100 }), G.medirPixels([[0, 0], [300, 400]], { tipo: "hexLinhas", celulaPx: 100 })], [null, null]);
t("os tipos que medem existem no contrato da cena", G.TIPOS_QUE_MEDEM.every((x) => Object.values(C.TIPO_GRADE).includes(x)), true);
t("sem tipo é quadrada", m2(G.medirPixels([[0, 0], [300, 300]], { celulaPx: 100 })), 4.5);

/* 6. ELEVAÇÃO (DR-09) */
t("6 m de altura e 6 m de distância", G.arredondar2(G.distancia3dM(6, 6)), 8.49);
t("elevação inválida", G.distancia3dM(6, undefined), null);

/* 7. TEXTO E ARREDONDAMENTO */
t("textos", [G.textoMetros(4.5), G.textoMetros(6), G.textoMetros(0), G.textoMetros(10.499999), G.textoMetros(NaN)], ["4,5 m", "6 m", "0 m", "10,5 m", null]);
t("sem -0", G.arredondar2(-0.001), 0);

/* 8. ELO COM OS CONTRATOS E FOLHA */
t("os modos são os do contrato da chave", Object.values(G.DIAGONAL), Object.values(K.DIAGONAL));
t("os metros por célula são os da cena", G.METROS_POR_CELULA, C.METROS_POR_CELULA_PADRAO);
t("a grade da cena normalizada alimenta a medição", m2(G.medirPixels([[10, 10], [310, 310]], C.normalizarGrade({ celulaPx: 100 }))), 4.5);
{
  const fonte = readFileSync(new URL("../src/systems/afty/encontros/vtt/grade.js", import.meta.url), "utf8");
  t("grade.js é folha, sem import", /^\s*(import\s|export\s.*\sfrom\s)/m.test(fonte), false);
  t("nenhum travessão", fonte.includes(String.fromCharCode(0x2014)), false);
  t("nenhum ponto e vírgula em texto de tela", /textoMetros[^\n]*;\s*["'`]/.test(fonte), false);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

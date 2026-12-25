/* Camadas, desenho, notas e gabaritos do VTT (T-15, 2026-12-09, E-08, plano PLANO-VTT-GRIMORIO-v1.2, seções 1.7 (DR-02 a
   DR-05), 3.3 e 4.4 (C-06), decisões D-14 e D-15 de docs/a-fazer.md), em src/systems/afty/encontros/vtt/ferramentas/.

   O critério de aceite é a TABELA DE CASOS dos gabaritos, que o plano não trazia e T-15 escreveu a partir das
   recomendações de DR-02 a DR-05 (o desenho de cada caso está no próprio assert, um # por quadrado):
     Esfera de 3 m em Médio cobre 5 quadrados de lado sem os 4 cantos (21), a de 4,5 m dá 37, em Grande 32, e a de 1,5 m dá 9.
     Cone de 9 m: largura final igual ao comprimento, 18 quadrados na direção reta e 20 na diagonal (a mesma conta do
     avesso, conferida por simetria). Linha de 9 m: 6 quadrados na reta e só 4 na diagonal (a geometria é euclidiana e
     a régua em Chebyshev diria 6, e o autor decidiu em 2026-12-09 manter euclidiano). Cilindro de 6 m: 69 quadrados, e a altura só avisa.
     Colossal (6 por 6, autor em 2026-12-09): Esfera de 3 m dá 80, Cone de 9 m para o leste 18 e Linha de 9 m duas fileiras de 6.
   Depois: as recusas (grade que não é quadrada, sem calibração, sem direção, sem tamanho), a grade deslocada, os passos de
   edição com os tetos, quem apaga e edita o quê, as camadas, e as ferramentas e o painel registrados nos encaixes, com
   os gestos de cada uma contra uma cena de mentira. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync, readdirSync } from "node:fs";

const V = new URL("../src/systems/afty/encontros/vtt/", import.meta.url).href;
const G = await import(V + "ferramentas/gabaritos.js");
const E = await import(V + "ferramentas/edicao.js");
const CAM = await import(V + "ferramentas/camadas.js");
const EST = await import(V + "ferramentas/estado.js");
const C = await import(V + "contrato-cena.js");
const ENC = await import(V + "telas/encaixes.js");
const PRI = await import(V + "telas/primitivas.js");
await import(V + "ferramentas/itens.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};

/* ============================================================ */
/* 1. A TABELA DE CASOS DOS GABARITOS                            */
/* ============================================================ */

const GRADE = { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 };
const MEDIO = { c: 10, l: 10 }; // o quadrado 10,10, com centro em 1050,1050
const CENTRO = 1050;
const LONGE = 500;

/** O desenho dos quadrados: # dentro, . fora, na caixa que os contém, de cima para baixo. */
function arte(celulas) {
  if (!celulas.length) return [];
  const cs = celulas.map((q) => q.c);
  const ls = celulas.map((q) => q.l);
  const dentro = new Set(celulas.map((q) => `${q.c},${q.l}`));
  const linhas = [];
  for (let l = Math.min(...ls); l <= Math.max(...ls); l++) {
    let s = "";
    for (let c = Math.min(...cs); c <= Math.max(...cs); c++) s += dentro.has(`${c},${l}`) ? "#" : ".";
    linhas.push(s);
  }
  return linhas;
}
const roda = (g, grade = GRADE) => G.celulasDoGabarito(g, grade);
const caso = (nome, g, esperado, grade = GRADE) => {
  const r = roda(g, grade);
  t(`${nome}: o desenho`, arte(r.celulas), esperado);
  t(`${nome}: a conta`, r.celulas.length, esperado.join("").replace(/\./g, "").length);
  return r;
};

const ESFERA_3M = [".###.", "#####", "#####", "#####", ".###."];
caso("Esfera de 3 m em Médio (DR-02)", { tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, ESFERA_3M);
t("Esfera de 3 m: cobre 5 quadrados de lado", [Math.max(...roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }).celulas.map((q) => q.c))
  - Math.min(...roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }).celulas.map((q) => q.c)) + 1], [5]);
caso("Esfera de 1,5 m", { tipo: "esfera", origem: MEDIO, tamanhoM: 1.5 }, ["###", "###", "###"]);
caso("Esfera de 4,5 m", { tipo: "esfera", origem: MEDIO, tamanhoM: 4.5 },
  ["..###..", ".#####.", "#######", "#######", "#######", ".#####.", "..###.."]);
caso("Esfera de 3 m em Grande (o raio conta da borda do espaço)", { tipo: "esfera", origem: { ...MEDIO, lado: 2 }, tamanhoM: 3 },
  [".####.", "######", "######", "######", "######", ".####."]);
t("Esfera: o quadrado de origem sempre está dentro", roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 1.5 }).celulas.some((q) => q.c === 10 && q.l === 10), true);
t("Esfera: a origem vem do centro do quadrado, o ponto onde cai não muda nada", [
  G.origemDoPonto(1010, 1090, GRADE), G.origemDoPonto(1099, 1001, GRADE), G.origemDoPonto(1000, 1000, GRADE),
], [{ c: 10, l: 10, lado: 1 }, { c: 10, l: 10, lado: 1 }, { c: 10, l: 10, lado: 1 }]);
t("origem de Grande: o ponto é o centro do espaço, no canto entre quatro quadrados", G.origemDoPonto(1100, 1100, GRADE, 2), { c: 10, l: 10, lado: 2 });
t("origem de Enorme", G.origemDoPonto(1050, 1050, GRADE, 3), { c: 9, l: 9, lado: 3 });

const CONE_LESTE = ["....##", "..####", "######", "..####", "....##"];
caso("Cone de 9 m para o leste (DR-03: largura final igual ao comprimento)", { tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE, y: CENTRO } }, CONE_LESTE);
caso("Cone de 9 m para o sul", { tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO, y: CENTRO + LONGE } },
  ["..#..", "..#..", ".###.", ".###.", "#####", "#####"]);
const diag = caso("Cone de 9 m na diagonal", { tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE, y: CENTRO + LONGE } },
  ["##....", "#####.", ".#####", ".####.", ".###..", "..#..."]);
{
  const s = new Set(diag.celulas.map((q) => `${q.c - 10},${q.l - 10}`));
  t("Cone na diagonal: simétrico em torno da diagonal", diag.celulas.every((q) => s.has(`${q.l - 10},${q.c - 10}`)), true);
}
{
  const oeste = roda({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO - LONGE, y: CENTRO } });
  const leste = roda({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE, y: CENTRO } });
  t("Cone: o oeste é o espelho do leste", oeste.celulas.map((q) => `${20 - q.c},${q.l}`).sort(), leste.celulas.map((q) => `${q.c},${q.l}`).sort());
  const a53 = Math.atan2(0.5, 1) * 2 * (180 / Math.PI);
  t("Cone: a largura final igual ao comprimento é o ângulo de 53 graus", Math.round(a53), 53);
  t("Cone: o contorno é um triângulo da borda ao fim, com a largura final igual ao comprimento", G.formaEmPx(leste), {
    tipo: "poligono", pontos: [[1100, 1050], [1100 + 600, 1050 + 300], [1100 + 600, 1050 - 300]],
  });
}
t("Cone na borda do espaço Grande: a origem sai do quadrado de 2", roda({ tipo: "cone", origem: { ...MEDIO, lado: 2 }, tamanhoM: 3, ate: { x: 3000, y: 1100 } }).celulas
  .every((q) => q.c >= 12), true);

caso("Linha de 9 m para o leste (DR-04: 1,5 m de largura)", { tipo: "linha", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE, y: CENTRO } }, ["######"]);
caso("Linha de 9 m para o oeste", { tipo: "linha", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO - LONGE, y: CENTRO } }, ["######"]);
caso("Linha de 9 m para o sul", { tipo: "linha", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO, y: CENTRO + LONGE } }, ["#", "#", "#", "#", "#", "#"]);
const linhaDiag = caso("Linha de 9 m na diagonal (geometria euclidiana: 4 quadrados, a régua em Chebyshev diria 6)",
  { tipo: "linha", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE, y: CENTRO + LONGE } }, ["#...", ".#..", "..#.", "...#"]);
t("Linha na diagonal: do quadrado vizinho em diagonal ao quarto", linhaDiag.celulas.map((q) => [q.c, q.l]), [[11, 11], [12, 12], [13, 13], [14, 14]]);
caso("Linha de 3 m para o leste", { tipo: "linha", origem: MEDIO, tamanhoM: 3, ate: { x: 5000, y: CENTRO } }, ["##"]);
caso("Linha de 4,5 m com 3 m de largura (a meia largura de um quadrado inteiro pega as duas fileiras vizinhas)", { tipo: "linha", origem: MEDIO, tamanhoM: 4.5, larguraM: 3, ate: { x: 5000, y: CENTRO } }, ["###", "###", "###"]);
caso("Linha de Grande para o leste (o empate no meio vai para os dois lados)", { tipo: "linha", origem: { ...MEDIO, lado: 2 }, tamanhoM: 9, ate: { x: 2000, y: 1100 } }, ["######", "######"]);

/* Colossal: espaço de 6 por 6 (autor, 2026-12-09), com o centro num canto da grade como todo lado par. */
const COLOSSAL = { ...MEDIO, lado: 6 };
const MEIO_C = 1300; // o centro do espaço de 6 que começa no quadrado 10,10
t("origem de Colossal", G.origemDoPonto(MEIO_C, MEIO_C, GRADE, 6), { c: 10, l: 10, lado: 6 });
caso("Esfera de 3 m em Colossal", { tipo: "esfera", origem: COLOSSAL, tamanhoM: 3 },
  ["...####...", ".########.", ".########.", "##########", "##########", "##########", "##########", ".########.", ".########.", "...####..."]);
caso("Cone de 9 m em Colossal para o leste", { tipo: "cone", origem: COLOSSAL, tamanhoM: 9, ate: { x: MEIO_C + LONGE, y: MEIO_C } },
  ["....#", "..###", "#####", "#####", "..###", "....#"]);
caso("Linha de 9 m em Colossal para o leste (empate no meio)", { tipo: "linha", origem: COLOSSAL, tamanhoM: 9, ate: { x: MEIO_C + 1000, y: MEIO_C } }, ["######", "######"]);

const CILINDRO_6M = ["..#####..", ".#######.", "#########", "#########", "#########", "#########", "#########", ".#######.", "..#####.."];
const cil = caso("Cilindro de 6 m (DR-05: círculo no plano)", { tipo: "cilindro", origem: MEDIO, tamanhoM: 6, alturaM: 9 }, CILINDRO_6M);
t("Cilindro tem o mesmo círculo da Esfera", cil.celulas, roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 6 }).celulas);
t("Cilindro de 9 m de altura e alvo voando a 12 m: avisa", G.alturaDoCilindro(9, 12), { dentro: false, aviso: "Acima do Cilindro" });
t("Cilindro: elevação igual à altura ainda é dentro", G.alturaDoCilindro(9, 9), { dentro: true, aviso: null });
t("Cilindro: alvo no chão", G.alturaDoCilindro(9, 0), { dentro: true, aviso: null });
t("Cilindro: elevação desconhecida não avisa", [G.alturaDoCilindro(9, null), G.alturaDoCilindro(null, 12), G.alturaDoCilindro(9, undefined)],
  [{ dentro: true, aviso: null }, { dentro: true, aviso: null }, { dentro: true, aviso: null }]);

/* A grade deslocada, os metros por célula e a saída */
{
  const deslocada = { ...GRADE, deslocX: 30, deslocY: 40 };
  const a = roda({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE + 30, y: CENTRO + 40 } }, deslocada);
  t("grade deslocada: os mesmos quadrados, no mesmo lugar da grade", a.celulas, roda({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO + LONGE, y: CENTRO } }).celulas);
  t("grade deslocada: o contorno sai em px da cena, com o deslocamento", G.formaEmPx(a).pontos[0], [1130, 1090]);
  const curta = { ...GRADE, metrosPorCelula: 1 };
  t("metros por célula 1: a Esfera de 3 m tem 3 quadrados de raio (a de 4,5 m com 1,5 m por célula)", arte(roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, curta).celulas), arte(roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 4.5 }).celulas));
  t("metros por célula inválido volta a 1,5", roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, { ...GRADE, metrosPorCelula: -2 }).celulas.length, 21);
  t("célula de 70 px: a mesma conta", roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, { ...GRADE, celulaPx: 70 }).celulas.length, 21);
  t("o círculo da Esfera em px", G.formaEmPx(roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 })), { tipo: "circulo", pontos: [[1050, 1050], [1300, 1050]] });
}

/* As recusas: nunca um palpite */
const sem = (g, grade = GRADE) => {
  const r = roda(g, grade);
  return [r.ok, r.celulas.length, r.manual, r.aviso];
};
t("grade hexagonal em colunas é manual", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, { ...GRADE, tipo: "hexColunas" }), [false, 0, true, "Grade Sem Gabarito"]);
t("grade hexagonal em linhas é manual", sem({ tipo: "cone", origem: MEDIO, tamanhoM: 3, ate: { x: 5, y: 5 } }, { ...GRADE, tipo: "hexLinhas" })[3], "Grade Sem Gabarito");
t("grade livre é manual", sem({ tipo: "linha", origem: MEDIO, tamanhoM: 3, ate: { x: 5, y: 5 } }, { ...GRADE, tipo: "livre" })[3], "Grade Sem Gabarito");
t("sem calibração é manual", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, { ...GRADE, celulaPx: null }), [false, 0, true, "Cena Sem Calibração"]);
t("sem grade nenhuma", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }, null)[3], "Cena Sem Calibração");
caso("Quadrado de 4,5 m", { tipo: "quadrado", origem: MEDIO, tamanhoM: 4.5 }, ["###", "###", "###"]);
t("o Quadrado tem o tamanho de lado, arredonda para baixo e nunca some", [1, 1.5, 3, 4, 9].map((tamanhoM) => roda({ tipo: "quadrado", origem: MEDIO, tamanhoM }).celulas.length), [1, 1, 4, 4, 36]);
t("a ordem dos botões", Object.values(G.TIPO_GABARITO), ["cone", "linha", "esfera", "cilindro", "quadrado"]);
t("Cone sem mira", sem({ tipo: "cone", origem: MEDIO, tamanhoM: 9 }), [false, 0, true, "Direção Indefinida"]);
t("Linha com a mira no centro do espaço", sem({ tipo: "linha", origem: MEDIO, tamanhoM: 9, ate: { x: CENTRO, y: CENTRO } })[3], "Direção Indefinida");
t("mira inválida", sem({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: NaN, y: 1 } })[3], "Direção Indefinida");
t("tamanho zero", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: 0 })[3], "Tamanho Inválido");
t("tamanho negativo", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: -3 })[3], "Tamanho Inválido");
t("tamanho texto", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: "3" })[3], "Tamanho Inválido");
t("tipo desconhecido", sem({ tipo: "pirâmide", origem: MEDIO, tamanhoM: 3 })[3], "Gabarito Inválido");
t("sem gabarito", sem(null)[3], "Gabarito Inválido");
t("origem sem quadrado inteiro", sem({ tipo: "esfera", origem: { c: 1.5, l: 2 }, tamanhoM: 3 })[3], "Gabarito Inválido");
t("origem ausente", sem({ tipo: "esfera", tamanhoM: 3 })[3], "Gabarito Inválido");
t("área grande demais recusa em vez de travar", sem({ tipo: "esfera", origem: MEDIO, tamanhoM: 100000 }), [false, 0, true, "Área Grande Demais"]);
t("o teto de quadrados", G.TETO_DE_CELULAS, 20000);
t("a avaliação rápida da grade", [G.avisoDaGrade(GRADE), G.avisoDaGrade({ tipo: "livre" }), G.avisoDaGrade({ celulaPx: 0 })], [null, "Grade Sem Gabarito", "Cena Sem Calibração"]);
t("o espaço de origem por tamanho (DR-10)", G.LADO_POR_TAMANHO, { medio: 1, grande: 2, enorme: 3, colossal: 6 });
t("a largura da Linha do Livro", G.LARGURA_DA_LINHA_M, 1.5);
t("gabarito inválido não tem forma", G.formaEmPx(roda(null)), null);

/* Faixas e conjunto, que T-39 e a prévia usam */
{
  const f = G.faixasDasCelulas(roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }).celulas);
  t("faixas da Esfera de 3 m", f, [
    { c: 9, l: 8, n: 3 }, { c: 8, l: 9, n: 5 }, { c: 8, l: 10, n: 5 }, { c: 8, l: 11, n: 5 }, { c: 9, l: 12, n: 3 },
  ]);
  t("faixas somam os quadrados", f.reduce((s, x) => s + x.n, 0), 21);
  t("faixa parte quando há buraco", G.faixasDasCelulas([{ c: 1, l: 0 }, { c: 2, l: 0 }, { c: 5, l: 0 }]), [{ c: 1, l: 0, n: 2 }, { c: 5, l: 0, n: 1 }]);
  t("faixas sem entrada", [G.faixasDasCelulas([]), G.faixasDasCelulas(null)], [[], []]);
  const s = G.conjuntoDeCelulas(roda({ tipo: "esfera", origem: MEDIO, tamanhoM: 3 }).celulas);
  t("conjunto: o canto fica fora, a ponta fica dentro", [s.has(G.chaveDaCelula(8, 8)), s.has(G.chaveDaCelula(8, 9)), s.has(G.chaveDaCelula(12, 10))], [false, true, true]);
  const antes = JSON.stringify(roda({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: 1550, y: 1050 } }));
  t("as mesmas entradas dão a mesma saída", JSON.stringify(roda({ tipo: "cone", origem: MEDIO, tamanhoM: 9, ate: { x: 1550, y: 1050 } })), antes);
}

/* ============================================================ */
/* 2. OS PASSOS DE EDIÇÃO: DESENHO E NOTA                        */
/* ============================================================ */

const cenaVazia = () => C.normalizarCena({ id: "c1", pisos: [{ id: "p1", ordem: 0 }, { id: "p2", ordem: 1 }] });
const congelar = (o) => JSON.stringify(o);
{
  const cena = cenaVazia();
  const antes = congelar(cena);
  const r = E.montarDesenho({ id: "d1", autor: "u1", forma: "linha", cor: "#ff0000", pontos: [[0, 0], [10, 10]], piso: "p1" });
  t("desenho de linha monta", [r.ok, r.desenho.forma, r.desenho.publico, r.desenho.camada, r.desenho.cor], [true, "linha", "todos", "publica", "#ff0000"]);
  const n1 = E.passoAdicionarDesenho(r.desenho)(cena);
  t("o passo não muda a cena recebida", congelar(cena), antes);
  t("o passo acrescenta", n1.desenhos.map((d) => d.id), ["d1"]);
  t("o mesmo id não duplica e devolve a mesma cena", E.passoAdicionarDesenho(r.desenho)(n1) === n1, true);
  t("apagar tira só o id", E.passoApagarDesenhos(["d1"])(n1).desenhos, []);
  t("apagar um id que não existe devolve a mesma cena", E.passoApagarDesenhos(["x"])(n1) === n1, true);

  const doMestre = E.montarDesenho({ id: "d2", camada: "mestre", forma: "retangulo", pontos: [[0, 0], [5, 5]], publico: "todos" });
  t("camada do Mestre sempre tem o público do Mestre", doMestre.desenho.publico, "mestre");
  t("cor inválida vira branco", E.montarDesenho({ id: "d3", forma: "linha", cor: "vermelho", pontos: [[0, 0], [1, 1]] }).desenho.cor, "#ffffff");
  t("forma desconhecida", E.montarDesenho({ id: "d4", forma: "estrela", pontos: [[0, 0], [1, 1]] }).aviso, "Desenho Inválido");
  t("linha com um ponto só", E.montarDesenho({ id: "d5", forma: "linha", pontos: [[0, 0]] }).aviso, "Desenho Inválido");
  t("linha com três pontos", E.montarDesenho({ id: "d5", forma: "linha", pontos: [[0, 0], [1, 1], [2, 2]] }).aviso, "Desenho Inválido");
  t("polígono com dois pontos", E.montarDesenho({ id: "d6", forma: "poligono", pontos: [[0, 0], [1, 1]] }).aviso, "Desenho Inválido");
  t("polígono com três pontos", E.montarDesenho({ id: "d6", forma: "poligono", pontos: [[0, 0], [1, 1], [2, 0]] }).ok, true);
  t("polígono com 65 pontos", E.montarDesenho({ id: "d6", forma: "poligono", pontos: Array.from({ length: 65 }, (_, i) => [i, i % 7]) }).aviso, "Desenho Inválido");
  t("polígono com 64 pontos", E.montarDesenho({ id: "d6", forma: "poligono", pontos: Array.from({ length: 64 }, (_, i) => [i, i % 7]) }).ok, true);
  t("ponto que não é número sai", E.montarDesenho({ id: "d7", forma: "linha", pontos: [[0, 0], [NaN, 1], [3, 3]] }).desenho.pontos, [[0, 0], [3, 3]]);
  t("texto sem texto", E.montarDesenho({ id: "d8", forma: "texto", pontos: [[1, 1]], texto: "   " }).aviso, "Desenho Inválido");
  t("texto aparado", E.montarDesenho({ id: "d8", forma: "texto", pontos: [[1, 1]], texto: "  Aqui  " }).desenho.texto, "Aqui");
  t("texto de 200 passa", E.montarDesenho({ id: "d8", forma: "texto", pontos: [[1, 1]], texto: "a".repeat(200) }).ok, true);
  t("texto de 201 recusa", E.montarDesenho({ id: "d8", forma: "texto", pontos: [[1, 1]], texto: "a".repeat(201) }).aviso, "Texto Grande Demais");
  t("só o texto leva texto", E.montarDesenho({ id: "d9", forma: "linha", pontos: [[0, 0], [1, 1]], texto: "x" }).desenho.texto, null);
}

/* O traço é simplificado antes de gravar, e o teto nunca corta calado */
{
  const reta = Array.from({ length: 1000 }, (_, i) => [i, 0]);
  const s = E.simplificarTraco(reta);
  t("reta de mil pontos vira dois", s, [[0, 0], [999, 0]]);
  const onda = Array.from({ length: 2000 }, (_, i) => [i, Math.sin(i / 20) * 100]);
  const so = E.simplificarTraco(onda);
  t("a onda cabe no teto", so.length <= 400, true);
  t("a onda guarda as pontas", [so[0], so[so.length - 1]], [onda[0], onda[onda.length - 1]]);
  const ruido = Array.from({ length: 3000 }, (_, i) => [i * 7 % 13, i * 11 % 17]);
  const sr = E.simplificarTraco(ruido);
  t("ruído também cabe", sr.length <= 400, true);
  t("traço curto não muda", E.simplificarTraco([[0, 0], [1, 1]]), [[0, 0], [1, 1]]);
  t("o traço longo passa por montarDesenho e cabe", E.montarDesenho({ id: "t", forma: "traco", pontos: onda }).desenho.pontos.length <= 400, true);
  t("traço de um ponto só", E.montarDesenho({ id: "t", forma: "traco", pontos: [[1, 1]] }).aviso, "Desenho Inválido");
}

{
  let cena = cenaVazia();
  const base = (i) => E.montarDesenho({ id: `d${i}`, forma: "linha", pontos: [[0, 0], [1, 1]] }).desenho;
  cena = { ...cena, desenhos: Array.from({ length: 999 }, (_, i) => base(i)) };
  cena = E.passoAdicionarDesenho(base(999))(cena);
  t("o desenho 1000 passa", cena.desenhos.length, 1000);
  let erro = null;
  try { E.passoAdicionarDesenho(base(1000))(cena); } catch (e) { erro = e.message; }
  t("o desenho 1001 recusa com aviso", erro, "Desenhos Demais");
  t("o limite está escrito", E.LIMITES_DE_EDICAO, {
    desenhos: 1000, notas: 500, pontosDoTraco: 400, pontosDaForma: 64, textoDoDesenho: 200, tituloDaNota: 120, textoDaNota: 4000, bytesDasSoltas: 65536,
  });
}

/* Notas */
{
  const cena = cenaVazia();
  const r = E.montarNota({ id: "n1", x: 10, y: 20, titulo: "Cofre", texto: "Trancado", publico: "todos", piso: "p1", autor: "u9" });
  t("nota monta com o autor como extra", [r.ok, r.nota.titulo, r.nota.autor, r.nota.publico], [true, "Cofre", "u9", "todos"]);
  t("o normalizador de C-06 guarda o autor", C.normalizarNota(r.nota).autor, "u9");
  const n1 = E.passoAdicionarNota(r.nota)(cena);
  t("acrescentar nota", n1.notas.map((n) => n.id), ["n1"]);
  t("o mesmo id não duplica", E.passoAdicionarNota(r.nota)(n1) === n1, true);
  const n2 = E.passoEditarNota("n1", { titulo: "Cofre Antigo", x: 30 })(n1);
  t("editar muda só o pedido", [n2.notas[0].titulo, n2.notas[0].x, n2.notas[0].y, n2.notas[0].texto], ["Cofre Antigo", 30, 20, "Trancado"]);
  t("editar não muda a cena recebida", n1.notas[0].titulo, "Cofre");
  t("editar com o mesmo valor devolve a mesma cena", E.passoEditarNota("n1", { titulo: "Cofre" })(n1) === n1, true);
  t("editar nota que não existe", E.passoEditarNota("zz", { titulo: "x" })(n1) === n1, true);
  t("editar não troca o id", E.passoEditarNota("n1", { id: "outro", titulo: "x" })(n1).notas[0].id, "n1");
  let erro = null;
  try { E.passoEditarNota("n1", { texto: "a".repeat(4001) })(n1); } catch (e) { erro = e.message; }
  t("texto de nota de 4001 recusa", erro, "Texto Grande Demais");
  t("texto de nota de 4000 passa", E.passoEditarNota("n1", { texto: "a".repeat(4000) })(n1).notas[0].texto.length, 4000);
  t("título de 121 recusa", E.montarNota({ id: "x", x: 0, y: 0, titulo: "a".repeat(121) }).aviso, "Texto Grande Demais");
  t("título de 120 passa", E.montarNota({ id: "x", x: 0, y: 0, titulo: "a".repeat(120) }).ok, true);
  t("nota sem posição", E.montarNota({ id: "x", x: "a", y: 0 }).aviso, "Nota Inválida");
  t("nota sem público é só do Mestre", E.montarNota({ id: "x", x: 0, y: 0 }).nota.publico, "mestre");
  t("apagar nota", E.passoApagarNota("n1")(n1).notas, []);
  t("apagar nota que não existe", E.passoApagarNota("zz")(n1) === n1, true);
  let cheia = { ...cena, notas: Array.from({ length: 500 }, (_, i) => E.montarNota({ id: `n${i}`, x: i, y: 0 }).nota) };
  erro = null;
  try { E.passoAdicionarNota(E.montarNota({ id: "extra", x: 0, y: 0 }).nota)(cheia); } catch (e) { erro = e.message; }
  t("a nota 501 recusa com aviso", erro, "Notas Demais");
  cheia = null;
}

/* Quem pode o quê (D-15) */
{
  const dele = { id: "d", autor: "u1", camada: "publica" };
  const mestre = { id: "d", autor: "u1", camada: "mestre" };
  t("o Mestre apaga qualquer desenho", [E.podeApagarDesenho(dele, { papel: "mestre" }), E.podeApagarDesenho(mestre, { papel: "mestre" })], [true, true]);
  t("o jogador apaga o próprio", E.podeApagarDesenho(dele, { papel: "jogador", conta: "u1" }), true);
  t("o jogador não apaga o dos outros", E.podeApagarDesenho(dele, { papel: "jogador", conta: "u2" }), false);
  t("o jogador não apaga a camada do Mestre nem a própria autoria", E.podeApagarDesenho(mestre, { papel: "jogador", conta: "u1" }), false);
  t("o jogador sem conta não apaga", E.podeApagarDesenho({ id: "d", autor: null }, { papel: "jogador", conta: null }), false);
  t("o espectador nunca apaga", E.podeApagarDesenho(dele, { papel: "espectador", conta: "u1" }), false);
  const nota = { id: "n", autor: "u1", publico: "mestre" };
  t("nota: o Mestre edita qualquer uma", E.podeEditarNota(nota, { papel: "mestre" }), true);
  t("nota: o jogador edita a própria", E.podeEditarNota(nota, { papel: "jogador", conta: "u1" }), true);
  t("nota: o jogador não edita a dos outros", E.podeEditarNota(nota, { papel: "jogador", conta: "u2" }), false);
  t("nota: o espectador nunca edita", E.podeEditarNota(nota, { papel: "espectador", conta: "u1" }), false);
  t("quem vê a nota: o Mestre tudo", E.notaVisivel({ publico: "mestre", autor: "u1" }, { papel: "mestre" }), true);
  t("quem vê a nota: público todos", E.notaVisivel({ publico: "todos" }, { papel: "jogador", conta: "u2" }), true);
  t("quem vê a nota: a do Mestre não chega ao jogador", E.notaVisivel({ publico: "mestre", autor: "u1" }, { papel: "jogador", conta: "u2" }), false);
  t("quem vê a nota: a própria", E.notaVisivel({ publico: "mestre", autor: "u2" }, { papel: "jogador", conta: "u2" }), true);
  t("quem vê a nota: a lista de contas", [E.notaVisivel({ publico: ["u2"] }, { papel: "jogador", conta: "u2" }), E.notaVisivel({ publico: ["u2"] }, { papel: "jogador", conta: "u3" })], [true, false]);
  t("quem vê a nota: o espectador sem conta só vê as públicas", [E.notaVisivel({ publico: ["u2"] }, { papel: "espectador" }), E.notaVisivel({ publico: "todos" }, { papel: "espectador" })], [false, true]);
}

/* Acerto: qual desenho está no ponto */
{
  const d = (id, forma, pontos, extra = {}) => ({ id, forma, pontos, camada: "publica", publico: "todos", autor: null, piso: null, ...extra });
  const lista = [
    d("traco", "traco", [[0, 0], [100, 0], [100, 100]]),
    d("ret", "retangulo", [[300, 300], [400, 400]]),
    d("cir", "circulo", [[600, 600], [700, 600]]),
    d("pol", "poligono", [[900, 0], [1000, 0], [950, 80]]),
    d("txt", "texto", [[1200, 100]], { texto: "Armadilha" }),
  ];
  const ach = (x, y, extra = {}) => E.desenhoNoPonto(lista, x, y, { tolerancia: 10, primeiroPiso: "p1", ...extra })?.id ?? null;
  t("acerta o traço", ach(50, 4), "traco");
  t("longe do traço", ach(50, 30), null);
  t("a quina do traço, dentro da tolerância", ach(104, 104), "traco");
  t("longe da quina do traço", ach(130, 130), null);
  t("acerta a borda do retângulo", ach(300, 350), "ret");
  t("dentro do retângulo, longe da borda, não acerta", ach(350, 350), null);
  t("acerta a borda do círculo", ach(600, 705), "cir");
  t("o centro do círculo não acerta", ach(600, 600), null);
  t("acerta o polígono fechado (o lado que fecha)", ach(950, 0), "pol");
  t("o lado que fecha o polígono", ach(925, 40), "pol");
  t("acerta o texto pela caixa", ach(1250, 90), "txt");
  t("fora da caixa do texto", ach(1250, 200), null);
  t("o filtro `pode` esconde", ach(50, 4, { pode: () => false }), null);
  t("outro piso não acerta", ach(50, 4, { piso: "p2" }), null);
  t("o do piso certo acerta", E.desenhoNoPonto([d("x", "linha", [[0, 0], [100, 0]], { piso: "p2" })], 50, 3, { piso: "p2", primeiroPiso: "p1" })?.id, "x");
  t("empate: o de cima, o último da lista", E.desenhoNoPonto([d("a", "linha", [[0, 0], [100, 0]]), d("b", "linha", [[0, 0], [100, 0]])], 50, 0, { primeiroPiso: "p1" })?.id, "b");
  t("distância ao segmento parado", E.distanciaAoDesenho(d("p", "linha", [[5, 5], [5, 5]]), 8, 9), 5);
  t("sem pontos", E.distanciaAoDesenho({ forma: "linha", pontos: [] }, 0, 0), Infinity);
}

/* ============================================================ */
/* 3. AS CAMADAS                                                 */
/* ============================================================ */
{
  t("a ordem do plano, de baixo para cima", CAM.CAMADAS.map((c) => c.id), ["mapa", "grade", "regioes", "desenhos", "areas", "tokens", "luz", "notas", "mestre", "interface"]);
  t("os nomes de tela", CAM.CAMADAS.map((c) => c.rotulo), ["Mapa", "Grade", "Regiões", "Desenhos", "Áreas", "Tokens", "Luz e Névoa", "Notas", "Camada do Mestre", "Interface"]);
  t("a chave é do aparelho e nunca sobe", /_aparelho_v1$/.test(CAM.CHAVE_DAS_CAMADAS), true);
  t("o jogador não esconde a Luz e Névoa nem a Camada do Mestre, nem a Interface", CAM.camadasDoPapel("jogador").map((c) => c.id), ["mapa", "grade", "regioes", "desenhos", "areas", "tokens", "notas"]);
  t("o espectador tem as mesmas", CAM.camadasDoPapel("espectador").length, 7);
  t("o Mestre esconde todas menos a Interface", CAM.camadasDoPapel("mestre").map((c) => c.id), ["mapa", "grade", "regioes", "desenhos", "areas", "tokens", "luz", "notas", "mestre"]);

  const mem = new Map();
  const armazem = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const c = CAM.criarCamadas({ armazem });
  t("começa tudo visível", [c.ocultas().size, c.visivel("notas"), mem.size], [0, true, 0]);
  let avisos = 0;
  const parar = c.assinar(() => avisos++);
  const antes = c.ocultas();
  c.alternar("notas");
  t("esconder muda o conjunto e avisa", [c.visivel("notas"), c.ocultas() === antes, avisos], [false, false, 1]);
  t("o conjunto não muda sem mudança", (() => { const a = c.ocultas(); return a === c.ocultas(); })(), true);
  t("grava no aparelho", JSON.parse(mem.get(CAM.CHAVE_DAS_CAMADAS)), ["notas"]);
  c.alternar("mapa");
  t("gravado na ordem do plano", JSON.parse(mem.get(CAM.CHAVE_DAS_CAMADAS)), ["mapa", "notas"]);
  c.alternar("interface");
  c.alternar("camada-que-nao-existe");
  t("a Interface e o desconhecido não se escondem", [c.ocultas().size, avisos], [2, 2]);
  c.alternar("mapa");
  t("mostrar de novo", JSON.parse(mem.get(CAM.CHAVE_DAS_CAMADAS)), ["notas"]);
  c.mostrarTodas();
  t("mostrar todas apaga a chave", [c.ocultas().size, mem.has(CAM.CHAVE_DAS_CAMADAS)], [0, false]);
  const n = avisos;
  c.mostrarTodas();
  t("mostrar todas sem nada escondido não avisa", avisos, n);
  parar();
  c.alternar("grade");
  t("depois de parar de ouvir não avisa", avisos, n);
  t("lê o que o aparelho guardou", [...CAM.criarCamadas({ armazem }).ocultas()], ["grade"]);
  mem.set(CAM.CHAVE_DAS_CAMADAS, "{ não é json");
  t("texto ilegível volta tudo visível", CAM.lerOcultas(armazem).size, 0);
  mem.set(CAM.CHAVE_DAS_CAMADAS, JSON.stringify(["interface", "luz", "x", 3, "__proto__"]));
  t("só ids que existem e não são fixos", [...CAM.lerOcultas(armazem)], ["luz"]);
  t("armazenamento que lança não derruba", (() => {
    const ruim = { getItem() { throw new Error("x"); }, setItem() { throw new Error("x"); }, removeItem() { throw new Error("x"); } };
    const k = CAM.criarCamadas({ armazem: ruim });
    k.alternar("notas");
    return k.visivel("notas");
  })(), false);

  // O corte sobre a saída de `primitivasDaCena`
  const cena = C.normalizarCena({
    id: "c", grade: { celulaPx: 100 },
    pisos: [{ id: "p", paredes: [{ id: "w", a: [0, 0], b: [100, 0] }], regioes: [{ id: "r", forma: { tipo: "retangulo", pontos: [[0, 0], [50, 50]] } }] }],
    desenhos: [{ id: "d1", forma: "linha", pontos: [[0, 0], [9, 9]] }, { id: "d2", camada: "mestre", forma: "linha", pontos: [[0, 0], [9, 9]] }],
    notas: [{ id: "n", x: 1, y: 1, publico: "todos" }],
  });
  const prim = PRI.primitivasDaCena(cena, cena.pisos[0], { papel: "mestre", celula: 100 });
  t("sem nada escondido devolve o mesmo objeto", CAM.filtrarPrimitivas(prim, new Set()) === prim, true);
  t("as listas de cada camada", [prim.paredes.length > 0, prim.regioes.length, prim.desenhos.length, prim.desenhosDoMestre.length, prim.notas.length], [true, 1, 1, 1, 1]);
  const f = CAM.filtrarPrimitivas(prim, new Set(["notas", "mestre"]));
  t("esconder Notas e Camada do Mestre", [f.notas.length, f.paredes.length, f.desenhosDoMestre.length, f.desenhos.length, f.regioes.length], [0, 0, 0, 1, 1]);
  t("filtrar não muda a entrada", [prim.notas.length, prim.paredes.length > 0], [1, true]);
  t("Desenhos e Regiões", (() => { const g = CAM.filtrarPrimitivas(prim, new Set(["desenhos", "regioes"])); return [g.desenhos.length, g.regioes.length, g.notas.length]; })(), [0, 0, 1]);
  t("sem primitivas", CAM.filtrarPrimitivas(null, new Set(["notas"])), null);
}

/* ============================================================ */
/* 4. O ESTADO DAS FERRAMENTAS                                   */
/* ============================================================ */
{
  const e = EST.criarEstado();
  let avisos = 0;
  e.assinar(() => avisos++);
  const antes = e.ler();
  e.mudar({ ativa: "area" });
  t("mudar troca o objeto e avisa", [e.ler() === antes, e.ler().ativa, avisos], [false, "area", 1]);
  e.mudar({ ativa: "area" });
  t("mudança nenhuma não avisa", avisos, 1);
  e.mudar({ area: { tamanhoM: 6 } });
  t("o grupo mistura por dentro", [e.ler().area.tamanhoM, e.ler().area.tipo, e.ler().area.lado], [6, "cone", 1]);
  t("o inicial não foi tocado", EST.ESTADO_INICIAL.area.tamanhoM, 9);
  e.mudar({ resultadoDaArea: { celulas: [] } });
  e.mudar({ resultadoDaArea: null });
  t("um grupo volta a nulo", e.ler().resultadoDaArea, null);
  t("as seis formas do Desenhar, e o modo que seleciona no lugar do antigo Apagar", [EST.FORMAS_DA_FERRAMENTA.map((f) => f.rotulo), EST.MODO_SELECIONAR.id], [["Traço", "Linha", "Retângulo", "Círculo", "Polígono", "Texto"], "selecionar"]);
  const pedidos = [];
  const parar = e.atender((p, v) => pedidos.push([p, v]));
  e.mandar("cor", "#000000");
  parar();
  e.mandar("apagar");
  t("o botão das opções fala com a ferramenta em uso, e sem ela nada acontece", pedidos, [["cor", "#000000"]]);
  t("os espaços de origem", EST.ESPACOS_DE_ORIGEM.map((x) => [x.lado, x.rotulo]), [[1, "Médio"], [2, "Grande"], [3, "Enorme"], [6, "Colossal"]]);
}

/* ============================================================ */
/* 5. OS ENCAIXES E OS GESTOS                                    */
/* ============================================================ */

const porId = (id) => ENC.ferramentas().find((f) => f.id === id);
t("as quatro ferramentas, na ordem da barra", ENC.ferramentas().map((f) => f.id).filter((id) => ["medir", "area", "desenhar", "notas", "ping"].includes(id)), ["medir", "area", "desenhar", "ping"]);
t("o Prender no Mapa não tem botão, e é a única assim", ENC.ferramentas().filter((f) => f.oculta).map((f) => [f.id, f.rotulo, f.papeis]), [["prender-nota", "Prender no Mapa", ["mestre", "jogador"]]]);
t("os papéis", ["medir", "area", "desenhar", "ping"].map((id) => porId(id).papeis), [
  ["mestre", "jogador", "espectador"], ["mestre", "jogador"], ["mestre", "jogador"], ["mestre", "jogador", "espectador"],
]);
t("os rótulos de tela", ["medir", "area", "desenhar", "ping"].map((id) => porId(id).rotulo), ["Medir", "Área", "Desenhar", "Ping"]);
t("nenhuma é só do computador", ENC.ferramentas().filter((f) => ["medir", "area", "desenhar", "notas", "ping"].includes(f.id)).every((f) => !f.soNoComputador), true);
t("o painel entra pelo encaixe e só carrega ao abrir", [ENC.paineis().find((p) => p.id === "ferramentas-do-mapa")?.titulo, typeof ENC.paineis().find((p) => p.id === "ferramentas-do-mapa")?.carregar], ["Ferramentas", "function"]);
t("o painel é de todos os papéis", ENC.paineis().find((p) => p.id === "ferramentas-do-mapa").papeis, ["mestre", "jogador", "espectador"]);

const ev = (x, y, extra = {}) => ({ mundo: { x, y }, tela: { x, y }, tokenId: null, botao: 0, shift: false, ctrl: false, alt: false, toque: false, ...extra });

/** Uma `api` de mentira, com a cena na mão de quem a edita pelo contexto (o caminho da Sala). */
function montar(id, { papel = "mestre", conta = null, grade = GRADE, extra = {}, cenaInicial = null, tokens = [], selecao = [] } = {}) {
  let cena = cenaInicial ?? C.normalizarCena({ id: "c1", grade, pisos: [{ id: "p1", ordem: 0 }] });
  const registro = { formas: [], regua: null, edicoes: [], marcadas: [], pings: [], erro: null };
  const api = {
    get cena() { return cena; },
    piso: { id: "p1" },
    papel,
    contexto: {
      conta,
      editarCena: (passo) => {
        try {
          const n = passo(cena);
          registro.edicoes.push(n === cena ? "igual" : "mudou");
          cena = n;
          return { ok: true };
        } catch (e) {
          return { ok: false, erro: e.message };
        }
      },
      aoMarcarArea: (r) => registro.marcadas.push(r),
      aoPing: (p) => registro.pings.push(p),
      ...extra,
    },
    camera: { estado: { z: 1 } },
    desenhar: (f) => { registro.formas = f; },
    regua: (r) => { registro.regua = r; },
    fechar() { registro.fechou = (registro.fechou ?? 0) + 1; },
    abrirPainel(id) { registro.abriu = id; },
    selecao,
    tokens,
  };
  const estado = EST.estadoDasFerramentas();
  estado.mudar({ aviso: null, resultadoDaArea: null, nota: { selecionada: null, prendendo: null, recusa: null }, desenho: { forma: "traco", cor: "#ffffff", camada: "publica", texto: "" }, area: { tipo: "cone", tamanhoM: 9, alturaM: 9, lado: 1 } });
  const ferramenta = porId(id).criar(api);
  return { api, ferramenta, registro, estado, cena: () => cena };
}

const clicar = (m, x, y, extra = {}) => { m.ferramenta.aoApertar(ev(x, y, extra)); m.ferramenta.aoSoltar(ev(x, y, extra)); };
const arrastar = (m, [x0, y0], [x1, y1], extra = {}) => {
  m.ferramenta.aoApertar(ev(x0, y0, extra));
  m.ferramenta.aoMover(ev((x0 + x1) / 2, (y0 + y1) / 2, extra));
  m.ferramenta.aoMover(ev(x1, y1, extra));
  m.ferramenta.aoSoltar(ev(x1, y1, extra));
};
const tecla = (m, key, extra = {}) => m.ferramenta.aoTecla({ key, ...extra });

/* Área */
const areaDe = (m) => m.estado.ler().resultadoDaArea;
const temCasa = (m, c, l) => areaDe(m).celulas.some((q) => q.c === c && q.l === l);
/** A ponta do contorno na tela: o meio da ponta do Cone ou da Linha. */
const pontaNaTela = (m) => { const f = m.registro.formas.filter((x) => x.tipo === "poligono").at(-1); return f && [1, 2].reduce(([x, y], i) => [x + f.pontos[i][0] / 2, y + f.pontos[i][1] / 2], [0, 0]); };
const anguloDe = ([x, y], [x0, y0] = [CENTRO, CENTRO]) => Math.atan2(y - y0, x - x0);
{
  // Apertar, arrastar e soltar num gesto só.
  const m = montar("area");
  t("a ferramenta ativa aparece no estado", m.estado.ler().ativa, "area");
  t("apertar toma o gesto", m.ferramenta.aoApertar(ev(CENTRO, CENTRO)), true);
  m.ferramenta.aoMover(ev(CENTRO + LONGE, CENTRO));
  const casas = m.registro.formas.filter((f) => f.camada === "areas");
  t("a prévia pinta as casas por baixo dos tokens", [casas.length, casas.every((f) => f.tipo === "retangulo")], [5, true]);
  t("as faixas são retângulos de quadrados inteiros", casas[2].pontos, [[1100, 1000], [1700, 1100]]);
  t("o contorno da mira é tracejado e fica por cima de tudo", m.registro.formas.filter((f) => f.tipo === "poligono").map((f) => [f.camada ?? null, f.tracejado]).at(-1), [null, true]);
  t("o tamanho aparece junto do cursor", m.registro.formas.filter((f) => f.tipo === "etiqueta").map((f) => [f.texto, f.pontos[0]]), [["9 m", [CENTRO + LONGE, CENTRO]]]);
  t("nada fixado enquanto aperta", [areaDe(m), m.registro.marcadas.length], [null, 0]);
  m.ferramenta.aoSoltar(ev(CENTRO + LONGE, CENTRO));
  const r = areaDe(m);
  t("soltar fixa o gabarito", [r.tipo, r.tamanhoM, r.celulas.length, r.manual], ["cone", 9, 18, false]);
  t("e avisa o contexto uma vez", [m.registro.marcadas.length, m.registro.marcadas[0].celulas.length], [1, 18]);
  t("a colocada fica selecionada, com o contorno claro e o botão Apagar", [m.estado.ler().marcados, m.registro.formas.some((f) => f.tipo === "poligono" && f.cor === "#f8fafc" && !f.tracejado)], [1, true]);
  t("o gabarito não grava nada na cena", m.registro.edicoes, []);
  m.estado.mudar({ area: { tipo: "linha" } });
  t("mudar o tipo nas opções refaz o gabarito no mapa", [areaDe(m).tipo, areaDe(m).celulas.length], ["linha", 6]);
  m.estado.mudar({ area: { tamanhoM: 3 } });
  t("mudar o tamanho refaz, sem avisar o contexto de novo", [areaDe(m).celulas.length, m.registro.marcadas.length], [2, 1]);
  t("Esc limpa e toma a tecla", [tecla(m, "Escape"), areaDe(m), m.registro.formas], [true, null, []]);
  t("Esc sem gabarito deixa a moldura fechar a ferramenta", tecla(m, "Escape"), false);
  m.ferramenta.desmontar();
  t("desmontar solta o estado", [m.estado.ler().ativa, areaDe(m), m.estado.ler().marcados], [null, null, 0]);
}
{
  // Dois cliques: a origem e a direção. O eixo passa sempre pelo cursor.
  const m = montar("area");
  m.ferramenta.aoMover(ev(CENTRO + 10, CENTRO + 10));
  t("antes do clique o mouse mostra o espaço de origem", m.registro.formas.at(-1).pontos, [[1000, 1000], [1100, 1100]]);
  clicar(m, CENTRO + 20, CENTRO - 10);
  t("o primeiro clique só escolhe a origem", [areaDe(m), m.registro.marcadas.length, m.estado.ler().aviso], [null, 0, null]);
  const erros = [];
  for (const tipo of ["cone", "linha"]) {
    m.estado.mudar({ area: { tipo } });
    if (tipo === "linha") clicar(m, CENTRO, CENTRO);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12 + 0.05;
      m.ferramenta.aoMover(ev(CENTRO + Math.cos(a) * 700, CENTRO + Math.sin(a) * 700));
      const d = Math.abs(anguloDe(pontaNaTela(m)) - Math.atan2(Math.sin(a), Math.cos(a)));
      erros.push(Math.min(d, Math.PI * 2 - d));
    }
  }
  t("o eixo segue o cursor nas 24 direções, no Cone e na Linha", [erros.length, Math.max(...erros) < 1e-6], [48, true]);
  m.ferramenta.aoMover(ev(CENTRO + 700, CENTRO + 100, { shift: true }));
  t("Shift trava em passos de 15 graus", Math.round(anguloDe(pontaNaTela(m)) * 180 / Math.PI * 1e6) / 1e6, 15);
  m.ferramenta.aoMover(ev(CENTRO + 700, CENTRO));
  clicar(m, CENTRO + 700, CENTRO);
  t("o segundo clique confirma", [areaDe(m).tipo, areaDe(m).celulas.length, m.registro.marcadas.length], ["linha", 6, 1]);
  // Girar pela alça e mover por dentro.
  const alcas = m.registro.formas.filter((f) => f.tipo === "circulo" && f.raioNaTela);
  t("a alça fica na ponta", [alcas.length, alcas.at(-1).pontos[0]], [2, [1700, CENTRO]]);
  arrastar(m, [1700, CENTRO], [CENTRO, CENTRO + 700]);
  t("arrastar a alça gira em volta da origem", [temCasa(m, 10, 11), temCasa(m, 11, 10), m.registro.marcadas.length], [true, false, 2]);
  arrastar(m, [CENTRO, CENTRO + 200], [CENTRO + 300, CENTRO + 200]);
  t("arrastar por dentro move, casa por casa", [temCasa(m, 13, 11), temCasa(m, 10, 11), areaDe(m).celulas.length, m.registro.marcadas.length], [true, false, 6, 3]);
  const parada = JSON.stringify(areaDe(m));
  m.ferramenta.aoApertar(ev(CENTRO + 300, CENTRO + 200));
  m.ferramenta.aoMover(ev(CENTRO + 600, CENTRO + 200));
  m.ferramenta.aoCancelar();
  t("uma pinça no meio devolve a área ao lugar", [JSON.stringify(areaDe(m)) === parada, m.registro.marcadas.length, m.registro.formas.filter((f) => f.camada === "areas")[0].pontos[0]], [true, 3, [1300, 1100]]);
  clicar(m, CENTRO + 300, CENTRO + 200);
  t("clicar nela parado não muda nem avisa", [JSON.stringify(areaDe(m)) === parada, m.registro.marcadas.length], [true, 3]);
  t("Delete apaga", [tecla(m, "Delete"), areaDe(m), m.estado.ler().marcados, m.registro.formas], [true, null, 0, []]);
  t("Delete sem área não toma a tecla", tecla(m, "Delete"), false);
  arrastar(m, [CENTRO, CENTRO], [CENTRO + 400, CENTRO]);
  clicar(m, CENTRO, CENTRO + 900);
  t("clicar fora começa outra", [areaDe(m), m.estado.ler().marcados], [null, 0]);
  tecla(m, "Escape");
  arrastar(m, [CENTRO, CENTRO], [CENTRO + 400, CENTRO]);
  m.estado.mandar("apagar");
  t("o botão Apagar tira a área", areaDe(m), null);
  m.ferramenta.desmontar();
}
{
  // O token selecionado é a origem, com o tamanho dele, e a seleção dos alvos não troca quem conjura.
  const tokens = [{ id: "a", nome: "Lia", x: 1100, y: 1100, lado: 2 }, { id: "b", nome: "Orc", x: 2050, y: 2050, lado: 1 }];
  const m = montar("area", { tokens, selecao: ["a"] });
  t("as opções trazem o nome do token", m.estado.ler().origem, { nome: "Lia", usando: true });
  m.ferramenta.aoMover(ev(1100, 2000));
  t("a mira já começa nele", anguloDe(pontaNaTela(m), [1100, 1100]).toFixed(6), (Math.PI / 2).toFixed(6));
  clicar(m, 1100, 2000, { tokenId: "b" });
  t("um clique confirma, mesmo em cima de outro token", [areaDe(m).celulas.every((q) => q.l >= 12), m.registro.marcadas.length], [true, 1]);
  m.api.selecao = ["b"];
  m.ferramenta.aoMudar();
  t("os alvos selecionados pela área não a mexem", [areaDe(m) !== null, m.estado.ler().origem.nome], [true, "Lia"]);
  clicar(m, 2500, 1100);
  t("a próxima mira ainda sai de quem conjura", areaDe(m).celulas.every((q) => q.c >= 12), true);
  t("Esc tira a área, depois larga o token, depois deixa fechar", [tecla(m, "Escape"), m.estado.ler().origem.usando, tecla(m, "Escape"), m.estado.ler().origem.usando, tecla(m, "Escape")], [true, true, true, false, false]);
  m.estado.mandar("origem", "token");
  t("a lista volta para o token", m.estado.ler().origem.usando, true);
  m.api.tokens = [{ ...tokens[0], x: 1300 }, tokens[1]];
  m.ferramenta.aoMudar();
  clicar(m, 1300, 2500);
  t("se o token anda, a origem anda junto", areaDe(m).celulas[0].c >= 10 && areaDe(m).celulas.filter((q) => q.l === 12).every((q) => q.c === 12 || q.c === 13), true);
  m.ferramenta.desmontar();
  const n = montar("area", { tokens });
  t("sem token selecionado a lista não o oferece", n.estado.ler().origem, null);
  arrastar(n, [1060, 1060], [1100, 2000], {});
  tecla(n, "Escape");
  clicar(n, 1010, 1010, { tokenId: "a" });
  clicar(n, 1100, 2000);
  t("clicar num token faz dele a origem, com o lado dele", areaDe(n).celulas.every((q) => q.l >= 12), true);
  n.ferramenta.desmontar();
}
{
  // Esfera, Cilindro e Quadrado seguem o cursor, já no tamanho, e um clique confirma.
  const m = montar("area");
  m.estado.mudar({ area: { tipo: "esfera", tamanhoM: 3 } });
  m.ferramenta.aoMover(ev(CENTRO, CENTRO));
  t("a prévia aparece antes de apertar", [m.registro.formas.filter((f) => f.camada === "areas").length, areaDe(m)], [5, null]);
  m.ferramenta.aoSair();
  t("e some quando o mouse sai do mapa", m.registro.formas, []);
  m.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  m.ferramenta.aoMover(ev(CENTRO + 200, CENTRO));
  t("com o botão ou o dedo apertado a forma inteira segue", [m.registro.formas.filter((f) => f.camada === "areas").length, m.registro.formas.filter((f) => f.tipo === "etiqueta").length], [5, 1]);
  m.ferramenta.aoCancelar();
  clicar(m, CENTRO, CENTRO);
  t("um clique coloca", [areaDe(m).celulas.length, temCasa(m, 12, 10)], [21, true]);
  arrastar(m, [CENTRO, CENTRO], [CENTRO + 300, CENTRO]);
  t("e arrastar move", [areaDe(m).celulas.length, temCasa(m, 15, 10), temCasa(m, 10, 10)], [21, true, false]);
  m.estado.mudar({ area: { tipo: "cilindro", tamanhoM: 6, alturaM: 9 } });
  t("o Cilindro guarda a altura para T-39", [areaDe(m).celulas.length, areaDe(m).alturaM], [69, 9]);
  m.estado.mudar({ area: { tipo: "esfera" } });
  t("a Esfera não guarda altura", areaDe(m).alturaM, null);
  m.estado.mudar({ area: { tipo: "quadrado", tamanhoM: 3 } });
  tecla(m, "Escape");
  clicar(m, 1210, 1190);
  t("o Quadrado de 3 m fica em volta do cursor", areaDe(m).celulas, [{ c: 11, l: 11 }, { c: 12, l: 11 }, { c: 11, l: 12 }, { c: 12, l: 12 }]);
  m.ferramenta.desmontar();
}
{
  const m = montar("area", { extra: { aoMarcarArea: (r, o) => m.registro.marcadas.push(o.somar) } });
  arrastar(m, [CENTRO, CENTRO], [CENTRO + 400, CENTRO], { shift: true });
  tecla(m, "Escape");
  arrastar(m, [CENTRO, CENTRO], [CENTRO + 400, CENTRO], { ctrl: true });
  tecla(m, "Escape");
  m.estado.mudar({ area: { tipo: "esfera" } });
  clicar(m, CENTRO, CENTRO, { shift: true });
  t("Ctrl soma os alvos, e Shift só onde não trava o ângulo", m.registro.marcadas, [false, true, true]);
  m.ferramenta.desmontar();
  const h = montar("area", { grade: { ...GRADE, tipo: "hexColunas" } });
  t("em grade hexagonal a ferramenta avisa e não mede", [h.ferramenta.aoApertar(ev(CENTRO, CENTRO)), h.estado.ler().aviso, h.registro.formas.length], [true, "Grade Sem Gabarito", 0]);
  h.ferramenta.desmontar();
  const s = montar("area", { grade: { ...GRADE, celulaPx: null } });
  s.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  t("sem calibração", s.estado.ler().aviso, "Cena Sem Calibração");
  s.ferramenta.desmontar();
  const j = montar("area", { papel: "jogador", conta: "u1" });
  j.estado.mudar({ area: { tipo: "esfera", tamanhoM: 1.5 } });
  j.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  j.ferramenta.aoCancelar();
  t("cancelar a mira limpa", [areaDe(j), j.registro.formas], [null, []]);
  clicar(j, CENTRO, CENTRO);
  t("o jogador também marca área", areaDe(j).celulas.length, 9);
  j.ferramenta.desmontar();
}

/* Desenhar */
{
  const m = montar("desenhar", { conta: "u1" });
  m.ferramenta.aoApertar(ev(0, 0));
  for (let i = 1; i <= 50; i++) m.ferramenta.aoMover(ev(i * 10, Math.sin(i / 4) * 40));
  t("a prévia do traço aparece enquanto desenha", [m.registro.formas.length, m.registro.formas[0].tipo], [1, "linha"]);
  m.ferramenta.aoSoltar(ev(510, 0));
  const d = m.cena().desenhos;
  t("soltar grava um desenho", [d.length, d[0].forma, d[0].autor, d[0].camada, d[0].publico, d[0].piso], [1, "traco", "u1", "publica", "todos", "p1"]);
  t("e deixa a prévia até a cena chegar", m.registro.formas.length, 1);
  m.ferramenta.aoApertar(ev(2000, 2000));
  m.ferramenta.aoSoltar(ev(2000, 2000));
  t("toque sem arrastar não grava", m.cena().desenhos.length, 1);
  m.estado.mudar({ desenho: { forma: "retangulo", cor: "#f43f5e" } });
  m.ferramenta.aoApertar(ev(100, 100));
  m.ferramenta.aoMover(ev(300, 250));
  m.ferramenta.aoSoltar(ev(300, 250));
  t("retângulo de dois pontos", [m.cena().desenhos[1].forma, m.cena().desenhos[1].pontos, m.cena().desenhos[1].cor], ["retangulo", [[100, 100], [300, 250]], "#f43f5e"]);
  m.estado.mudar({ desenho: { forma: "circulo" } });
  m.ferramenta.aoApertar(ev(500, 500));
  m.ferramenta.aoSoltar(ev(560, 500));
  t("círculo: centro e ponto da borda", m.cena().desenhos[2].pontos, [[500, 500], [560, 500]]);
  m.estado.mudar({ desenho: { forma: "linha" } });
  m.ferramenta.aoApertar(ev(0, 0));
  m.ferramenta.aoSoltar(ev(100, 0));
  t("linha", m.cena().desenhos[3].forma, "linha");
  t("o desenho da cena passa pelo desenhista do mapa", PRI.primitivasDaCena(m.cena(), m.cena().pisos[0], { papel: "jogador", conta: "u2", celula: 100 }).desenhos.length, 4);
  m.estado.mudar({ desenho: { forma: "selecionar" } });
  clicar(m, 640, 440);
  tecla(m, "Delete");
  t("clicar longe não seleciona nem apaga", [m.cena().desenhos.length, m.estado.ler().marcados], [4, 0]);
  clicar(m, 560, 503);
  t("clicar na borda do círculo só o seleciona", [m.cena().desenhos.length, m.estado.ler().marcados, m.estado.ler().corDosMarcados], [4, 1, "#f43f5e"]);
  tecla(m, "Delete");
  t("Delete apaga só ele", m.cena().desenhos.map((x) => x.forma), ["traco", "retangulo", "linha"]);
  m.ferramenta.desmontar();
}
{
  const m = montar("desenhar", { conta: "u1" });
  m.estado.mudar({ desenho: { forma: "poligono" } });
  m.ferramenta.aoApertar(ev(0, 0));
  m.ferramenta.aoSoltar(ev(0, 0));
  m.ferramenta.aoMover(ev(100, 0));
  m.ferramenta.aoApertar(ev(100, 0));
  m.ferramenta.aoSoltar(ev(100, 0));
  t("o polígono mostra os vértices e a linha até o cursor", m.registro.formas.length >= 3, true);
  m.ferramenta.aoApertar(ev(50, 80));
  m.ferramenta.aoSoltar(ev(50, 80));
  t("ainda aberto, nada gravado", m.cena().desenhos.length, 0);
  t("Backspace tira o último vértice", [m.ferramenta.aoTecla({ key: "Backspace" })], [true]);
  m.ferramenta.aoApertar(ev(50, 80));
  m.ferramenta.aoSoltar(ev(50, 80));
  t("Enter fecha e grava", [m.ferramenta.aoTecla({ key: "Enter" }), m.cena().desenhos[0].forma, m.cena().desenhos[0].pontos.length], [true, "poligono", 3]);
  m.ferramenta.aoApertar(ev(0, 0));
  m.ferramenta.aoSoltar(ev(0, 0));
  m.ferramenta.aoApertar(ev(100, 0));
  m.ferramenta.aoSoltar(ev(100, 0));
  m.ferramenta.aoApertar(ev(50, 80));
  m.ferramenta.aoSoltar(ev(50, 80));
  m.ferramenta.aoApertar(ev(3, 2));
  t("tocar perto do primeiro vértice fecha", [m.cena().desenhos.length, m.cena().desenhos[1].pontos.length], [2, 3]);
  m.ferramenta.aoApertar(ev(0, 0));
  m.ferramenta.aoSoltar(ev(0, 0));
  t("Esc cancela o que está em curso", [m.ferramenta.aoTecla({ key: "Escape" }), m.cena().desenhos.length], [true, 2]);
  t("Esc sem nada em curso deixa a moldura fechar a ferramenta", m.ferramenta.aoTecla({ key: "Escape" }), false);
  m.ferramenta.desmontar();
}
{
  const m = montar("desenhar", { conta: "u1" });
  m.estado.mudar({ desenho: { forma: "texto", texto: "" } });
  m.ferramenta.aoApertar(ev(10, 10));
  t("texto sem texto avisa", [m.cena().desenhos.length, m.estado.ler().aviso], [0, "Texto Vazio"]);
  m.estado.mudar({ desenho: { texto: "Armadilha Aqui" } });
  m.ferramenta.aoApertar(ev(10, 10));
  t("texto grava na posição", [m.cena().desenhos[0].forma, m.cena().desenhos[0].texto, m.cena().desenhos[0].pontos, m.estado.ler().aviso], ["texto", "Armadilha Aqui", [[10, 10]], null]);
  m.ferramenta.desmontar();
}
{
  const m = montar("desenhar", { papel: "jogador", conta: "u1" });
  m.estado.mudar({ desenho: { forma: "linha", camada: "mestre" } });
  m.ferramenta.aoApertar(ev(0, 0));
  m.ferramenta.aoSoltar(ev(100, 0));
  t("o jogador não desenha na camada do Mestre, mesmo que o estado diga", [m.cena().desenhos[0].camada, m.cena().desenhos[0].publico], ["publica", "todos"]);
  m.ferramenta.desmontar();
  const o = montar("desenhar", { papel: "jogador", conta: "u2", cenaInicial: C.normalizarCena({ id: "c1", grade: GRADE, pisos: [{ id: "p1" }], desenhos: [{ id: "d", autor: "u1", forma: "linha", pontos: [[0, 0], [100, 0]] }] }) });
  o.estado.mudar({ desenho: { forma: "selecionar" } });
  clicar(o, 50, 2);
  tecla(o, "Delete");
  o.estado.mandar("apagar");
  t("o jogador não seleciona nem apaga o desenho de outro", [o.cena().desenhos.length, o.estado.ler().marcados], [1, 0]);
  o.ferramenta.desmontar();
  const mm = montar("desenhar", { papel: "mestre", cenaInicial: C.normalizarCena({ id: "c1", grade: GRADE, pisos: [{ id: "p1" }], desenhos: [{ id: "d", autor: "u1", forma: "linha", pontos: [[0, 0], [100, 0]] }] }) });
  mm.estado.mudar({ desenho: { forma: "selecionar" } });
  clicar(mm, 50, 2);
  mm.estado.mandar("apagar");
  t("o Mestre apaga o de qualquer um", mm.cena().desenhos.length, 0);
  mm.ferramenta.desmontar();
  const c = montar("desenhar", { papel: "mestre" });
  c.estado.mudar({ desenho: { forma: "linha", camada: "mestre" } });
  c.ferramenta.aoApertar(ev(0, 0));
  c.ferramenta.aoSoltar(ev(100, 0));
  t("o Mestre desenha na camada dele", [c.cena().desenhos[0].camada, c.cena().desenhos[0].publico], ["mestre", "mestre"]);
  t("e o jogador não a vê", PRI.primitivasDaCena(c.cena(), c.cena().pisos[0], { papel: "jogador", conta: "u1", celula: 100 }).desenhos.length + PRI.primitivasDaCena(c.cena(), c.cena().pisos[0], { papel: "jogador", conta: "u1", celula: 100 }).desenhosDoMestre.length, 0);
  c.ferramenta.desmontar();
}
{
  // Teto estourado: o aviso chega à tela, nada é cortado
  const cheia = C.normalizarCena({
    id: "c1", grade: GRADE, pisos: [{ id: "p1" }],
    desenhos: Array.from({ length: 1000 }, (_, i) => ({ id: `d${i}`, forma: "linha", pontos: [[0, 0], [1, 1]] })),
  });
  const m = montar("desenhar", { cenaInicial: cheia, conta: "u1" });
  m.estado.mudar({ desenho: { forma: "linha" } });
  m.ferramenta.aoApertar(ev(0, 0));
  m.ferramenta.aoSoltar(ev(100, 0));
  t("o desenho 1001 vira aviso e a cena fica como estava", [m.cena().desenhos.length, m.estado.ler().aviso], [1000, "Desenhos Demais"]);
  m.ferramenta.desmontar();
  // Sem o gancho, a ferramenta cai na loja do aparelho, que sem a chave dev_vtt recusa
  const sem = montar("desenhar", { conta: "u1", extra: { editarCena: undefined } });
  sem.estado.mudar({ desenho: { forma: "linha" } });
  sem.ferramenta.aoApertar(ev(0, 0));
  sem.ferramenta.aoSoltar(ev(100, 0));
  t("sem gancho e sem dev_vtt a loja recusa, e a tela avisa", sem.estado.ler().aviso, "VTT Desligado");
  sem.ferramenta.desmontar();
}

/* Desenhar: selecionar, mover, mudar a cor, apagar e desfazer (autor, 2026-12-25) */
{
  const linha = (id, y, extra = {}) => ({ id, autor: "gm", forma: "linha", cor: "#ffffff", pontos: [[0, y], [400, y]], piso: "p1", ...extra });
  const cenaDe = (...desenhos) => C.normalizarCena({ id: "c1", grade: GRADE, pisos: [{ id: "p1", ordem: 0 }, { id: "p2", ordem: 1 }], desenhos });
  const abrir = (cenaInicial, extra = {}) => {
    const m = montar("desenhar", { conta: "gm", cenaInicial, ...extra });
    m.estado.mudar({ desenho: { forma: "selecionar" } });
    return m;
  };
  const ids = (m) => m.cena().desenhos.map((d) => d.id);
  const y = (m, id) => m.cena().desenhos.find((d) => d.id === id)?.pontos[0][1];

  const m = abrir(cenaDe(linha("a", 100), linha("b", 300), linha("c", 500, { cor: "#000000" })));
  clicar(m, 200, 100 + 12);
  t("a linha fina tem folga no mouse", m.estado.ler().marcados, 1);
  clicar(m, 200, 100 + 20);
  t("e fora da folga o clique larga a seleção", m.estado.ler().marcados, 0);
  clicar(m, 200, 100 + 21, { toque: true });
  t("no dedo a folga é de um alvo de 44 px", m.estado.ler().marcados, 1);
  const contorno = m.registro.formas;
  t("o contorno é claro, com base escura, e com a espessura da tela", [contorno.length, contorno.at(-1).cor, contorno.every((f) => f.larguraNaTela && f.tipo === "retangulo" && f.preenchimento === 0)], [2, "#f8fafc", true]);
  clicar(m, 200, 300, { shift: true });
  t("Shift soma", m.estado.ler().marcados, 2);
  clicar(m, 200, 300, { shift: true });
  t("e Shift de novo tira", m.estado.ler().marcados, 1);
  clicar(m, 200, 500, { shift: true });
  t("cores diferentes não acendem cor nenhuma", m.estado.ler().corDosMarcados, null);
  const edicoes = m.registro.edicoes.length;
  arrastar(m, [200, 100], [260, 140]);
  t("arrastar um dos selecionados move todos, com uma gravação só", [y(m, "a"), y(m, "b"), y(m, "c"), m.registro.edicoes.length - edicoes], [140, 300, 540, 1]);
  t("e a forma não muda", m.cena().desenhos[0].pontos, [[60, 140], [460, 140]]);
  m.estado.mandar("cor", "#34d399");
  t("a cor das opções muda a dos selecionados, e não a do próximo desenho", [m.cena().desenhos.map((d) => d.cor), m.estado.ler().desenho.cor, m.estado.ler().corDosMarcados], [["#34d399", "#ffffff", "#34d399"], "#ffffff", "#34d399"]);
  t("Backspace apaga os selecionados", [tecla(m, "Backspace"), ids(m), m.estado.ler().marcados, m.registro.formas], [true, ["b"], 0, []]);
  t("Ctrl+Z traz os dois de volta", [tecla(m, "z", { ctrlKey: true }), ids(m).sort()], [true, ["a", "b", "c"]]);
  m.estado.mandar("desfazer");
  t("Desfazer volta a cor", m.cena().desenhos.find((d) => d.id === "c").cor, "#000000");
  m.estado.mandar("desfazer");
  t("e depois o lugar", [y(m, "a"), y(m, "c"), m.estado.ler().desfazer], [100, 500, false]);
  t("sem o que desfazer, nada acontece", [m.estado.mandar("desfazer"), ids(m).length], [undefined, 3]);
  clicar(m, 200, 100);
  m.ferramenta.aoApertar(ev(200, 100));
  m.ferramenta.aoMover(ev(200, 220));
  t("Esc com o botão apertado devolve o desenho ao lugar", [tecla(m, "Escape"), y(m, "a"), m.estado.ler().marcados], [true, 100, 1]);
  m.ferramenta.aoSoltar(ev(200, 220));
  t("e soltar depois não grava", y(m, "a"), 100);
  t("Esc larga a seleção, e o seguinte deixa a moldura fechar", [tecla(m, "Escape"), m.estado.ler().marcados, tecla(m, "Escape")], [true, 0, false]);
  clicar(m, 200, 100);
  m.estado.mudar({ desenho: { forma: "linha" } });
  t("trocar para uma forma larga a seleção", [m.estado.ler().marcados, m.registro.formas], [0, []]);
  arrastar(m, [0, 700], [300, 700]);
  t("desenhar pode ser desfeito, sem deixar a prévia", [ids(m).length, tecla(m, "z", { ctrlKey: true }), ids(m).length, m.registro.formas], [4, true, 3, []]);
  m.ferramenta.desmontar();
  t("desmontar limpa o estado dos botões", [m.estado.ler().marcados, m.estado.ler().desfazer], [0, false]);

  const outro = abrir(cenaDe(linha("a", 100)));
  clicar(outro, 200, 100);
  outro.api.contexto.editarCena(E.passoApagarDesenhos(["a"]));
  outro.ferramenta.aoMudar();
  t("o que outra pessoa apagou deixa de estar selecionado", [outro.estado.ler().marcados, outro.registro.formas], [0, []]);
  outro.ferramenta.desmontar();

  const piso = abrir(cenaDe(linha("a", 100, { piso: "p2" })));
  clicar(piso, 200, 100);
  t("o desenho de outro piso não se seleciona", piso.estado.ler().marcados, 0);
  piso.ferramenta.desmontar();

  const camadas = CAM.camadasDoAparelho();
  camadas.alternar("desenhos");
  const oculto = abrir(cenaDe(linha("a", 100)));
  clicar(oculto, 200, 100);
  camadas.mostrarTodas();
  t("o da camada escondida também não", oculto.estado.ler().marcados, 0);
  oculto.ferramenta.desmontar();

  const eu = abrir(cenaDe(linha("meu", 100, { autor: "u1" }), linha("dele", 300, { autor: "u2" })), { papel: "jogador", conta: "u1" });
  clicar(eu, 200, 100);
  clicar(eu, 200, 300, { shift: true });
  arrastar(eu, [200, 100], [200, 150]);
  t("o jogador seleciona e move só o dele", [y(eu, "meu"), y(eu, "dele"), eu.estado.ler().marcados], [150, 300, 1]);
  eu.ferramenta.desmontar();

  const sala = abrir(cenaDe(linha("meu", 100), linha("dela", 300, { autor: "u1" })), { extra: { naSala: true } });
  clicar(sala, 200, 300);
  arrastar(sala, [200, 300], [200, 350]);
  tecla(sala, "Delete");
  clicar(sala, 200, 100);
  tecla(sala, "Delete");
  tecla(sala, "z", { ctrlKey: true });
  tecla(sala, "z", { ctrlKey: true });
  const volta = sala.cena().desenhos.find((d) => d.id !== "meu");
  t("na Sala, o desenho de quem joga que o Mestre apagou volta com id novo e em nome dele, e o próprio volta igual",
    [ids(sala).includes("meu"), volta.id === "dela", volta.autor, volta.pontos[0][1]], [true, false, "gm", 350]);
  tecla(sala, "z", { ctrlKey: true });
  t("e o desfazer anterior acha o id novo", sala.cena().desenhos.find((d) => d.id === volta.id).pontos[0][1], 300);
  sala.ferramenta.desmontar();

  const c = cenaDe(linha("a", 100));
  t("editar um id que não existe, ou para o mesmo valor, devolve a mesma cena", [
    E.passoEditarDesenhos({ x: { cor: "#000000" } })(c) === c, E.passoEditarDesenhos({ a: { cor: "#ffffff" } })(c) === c,
    E.passoEditarDesenhos({ __proto__: null, a: { cor: "nao-e-cor" } })(c).desenhos[0].cor,
  ], [true, true, "#ffffff"]);
  t("as caixas", [E.caixaDoDesenho({ forma: "circulo", pontos: [[10, 10], [13, 14]] }), E.caixaDoDesenho({ forma: "traco", pontos: [[5, 9], [1, 2], [7, 3]] })], [[5, 5, 15, 15], [1, 2, 7, 9]]);
}

/* As marcas por cima do mapa */
{
  const { lugarDaEtiqueta } = await import(V + "ferramentas/marcas.js");
  const area = { largura: 800, altura: 600 };
  t("a etiqueta fica longe do cursor, e vira na borda", [[400, 300], [780, 300], [400, 10]].map(([x, yy]) => lugarDaEtiqueta({ x, y: yy }, area)),
    [{ dx: 14, dy: -20, alinha: "esquerda" }, { dx: -14, dy: -20, alinha: "direita" }, { dx: 14, dy: 32, alinha: "esquerda" }]);
  t("no dedo ela fica bem acima, ou ao lado quando não cabe", [[400, 300], [400, 50], [780, 50], [20, 300]].map(([x, yy]) => lugarDaEtiqueta({ x, y: yy }, area, true)),
    [{ dx: 0, dy: -60, alinha: "centro" }, { dx: 44, dy: 0, alinha: "esquerda" }, { dx: -44, dy: 0, alinha: "direita" }, { dx: 0, dy: -60, alinha: "esquerda" }]);
}

/* Prender no Mapa */
const notaDaCena = (id, extra = {}) => ({ id, titulo: id, texto: "t", publico: "todos", autor: "gm", piso: "p1", ...extra });
const cenaComNotas = () => C.normalizarCena({
  id: "c1", grade: GRADE, pisos: [{ id: "p1", ordem: 0 }],
  notas: [notaDaCena("solta", { publico: "mestre" }), notaDaCena("de-u1", { publico: ["u1"], autor: "u1", piso: "p9" }), notaDaCena("presa", { x: 300, y: 300 })],
});
const lugar = (m, id) => { const n = m.cena().notas.find((x) => x.id === id); return [n.x, n.y, n.piso]; };
const prender = (m, id) => m.estado.mudar({ nota: { selecionada: id, prendendo: id } });
{
  const m = montar("prender-nota", { cenaInicial: cenaComNotas() });
  prender(m, "solta");
  m.ferramenta.aoMover(ev(200, 200));
  t("o anel anda com o mouse", m.registro.formas[0].pontos[0], [200, 200]);
  m.ferramenta.aoSoltar(ev(200, 200));
  t("soltar sem ter apertado não prende", lugar(m, "solta"), [null, null, "p1"]);
  m.ferramenta.aoApertar(ev(500, 500));
  t("apertar ainda não grava", m.registro.edicoes, []);
  m.ferramenta.aoMover(ev(520, 540));
  m.ferramenta.aoSoltar(ev(520, 540));
  t("a nota fica onde a pessoa soltou, com um gravar só, e a ferramenta fecha e volta à nota",
    [lugar(m, "solta"), m.registro.edicoes, m.registro.fechou, m.registro.abriu, m.estado.ler().nota.selecionada], [[520, 540, "p1"], ["mudou"], 1, "notas-do-mapa", "solta"]);
  t("e o público e o autor não mudam", [m.cena().notas[0].publico, m.cena().notas[0].autor], ["mestre", "gm"]);
  m.ferramenta.desmontar();
  t("desmontar esquece quem estava prendendo e mantém a nota aberta", [m.estado.ler().ativa, m.estado.ler().nota.prendendo, m.estado.ler().nota.selecionada], [null, null, "solta"]);
}
{
  const m = montar("prender-nota", { cenaInicial: cenaComNotas() });
  prender(m, "solta");
  m.ferramenta.aoApertar(ev(500, 500));
  m.ferramenta.aoCancelar();
  m.ferramenta.aoSoltar(ev(500, 500));
  t("a pinça no meio não prende nada", [lugar(m, "solta"), m.registro.formas], [[null, null, "p1"], []]);
  t("Esc desiste, volta à nota e não grava", [m.ferramenta.aoTecla({ key: "Escape" }), m.registro.edicoes, m.registro.abriu], [true, [], "notas-do-mapa"]);
  m.ferramenta.desmontar();
}
{
  const m = montar("prender-nota", { papel: "jogador", conta: "u1", cenaInicial: cenaComNotas() });
  prender(m, "de-u1");
  m.ferramenta.aoApertar(ev(100, 100));
  m.ferramenta.aoSoltar(ev(100, 100));
  t("a do jogador é presa no piso que está na tela", lugar(m, "de-u1"), [100, 100, "p1"]);
  prender(m, "solta");
  m.ferramenta.aoApertar(ev(100, 100));
  m.ferramenta.aoSoltar(ev(100, 100));
  t("a dos outros não prende, e avisa", [lugar(m, "solta"), m.estado.ler().nota.recusa], [[null, null, "p1"], "Sem Permissão"]);
  m.ferramenta.desmontar();
  m.estado.mudar({ nota: { recusa: null, selecionada: null } });
}

/* A nota solta nos passos */
{
  const cena = cenaComNotas();
  const nova = E.montarNota({ id: "n", titulo: "Nova", publico: "todos", piso: "p1" });
  t("a nota nasce sem lugar", [nova.ok, nova.nota.x, nova.nota.y], [true, null, null]);
  t("uma coordenada só é recusada", [E.montarNota({ id: "n", x: 1 }).ok, E.montarNota({ id: "n", x: "a", y: "b" }).ok], [false, false]);
  const solta = E.passoEditarNota("presa", { x: null, y: null })(cena).notas[2];
  t("soltar tira só o lugar", [solta.x, solta.y, solta.titulo, solta.publico], [null, null, "presa", "todos"]);
  t("e prender de novo a põe no mapa", E.passoEditarNota("solta", { x: 5, y: 6 })(cena).notas[0].x, 5);
  const texto = "ã".repeat(4000); // 8 KB cada
  let cheia = { ...cena, notas: [] };
  let recusa = null;
  for (let i = 0; i < 20 && !recusa; i++) {
    try { cheia = E.passoAdicionarNota(E.montarNota({ id: `g${i}`, texto, publico: "todos" }).nota)(cheia); } catch (e) { recusa = e.message; }
  }
  t("as soltas compartilhadas param antes do teto da vista", [cheia.notas.length, recusa, E.bytesDasSoltas(cheia.notas) <= 65536], [8, "Notas Compartilhadas Grandes Demais", true]);
  const tenta = (passo) => { try { return passo(cheia).notas.length; } catch (e) { return e.message; } };
  t("a do Mestre e a presa não contam, e encurtar passa", [
    tenta(E.passoAdicionarNota(E.montarNota({ id: "m", texto }).nota)), tenta(E.passoAdicionarNota(E.montarNota({ id: "p", x: 1, y: 1, texto, publico: "todos" }).nota)),
    tenta(E.passoEditarNota("g0", { texto: "curto" })),
  ], [9, 9, 8]);
  const comDoMestre = E.passoAdicionarNota(E.montarNota({ id: "m", texto }).nota)(cheia);
  let abriu = null;
  try { E.passoEditarNota("m", { publico: "todos" })(comDoMestre); } catch (e) { abriu = e.message; }
  t("abrir o público de uma também confere", abriu, "Notas Compartilhadas Grandes Demais");
}

/* Medir */
{
  const m = montar("medir");
  t("apertar toma o gesto", m.ferramenta.aoApertar(ev(CENTRO, CENTRO)), true);
  m.ferramenta.aoMover(ev(CENTRO + 300, CENTRO + 300));
  t("a régua mostra a diagonal da mesa (3 quadrados em Chebyshev)", m.registro.regua.texto, "4,5 m");
  m.ferramenta.aoMover(ev(CENTRO + 330, CENTRO + 270));
  t("as pontas vão ao centro das casas, e o texto acompanha o cursor", [m.registro.regua.pontos, m.registro.regua.pontas, m.registro.regua.rotulo], [[[CENTRO, CENTRO], [CENTRO + 300, CENTRO + 300]], true, [CENTRO + 330, CENTRO + 270]]);
  t("e fica fora do cursor", Math.abs(m.registro.regua.lugar.dy) >= 20, true);
  m.ferramenta.aoSoltar(ev(CENTRO + 330, CENTRO + 270));
  t("soltar apaga a régua", m.registro.regua, null);
  m.ferramenta.aoMover(ev(CENTRO + 500, CENTRO));
  t("e ela não volta com o mouse solto", [m.registro.regua, tecla(m, "Escape")], [null, false]);
  clicar(m, CENTRO, CENTRO);
  t("um clique parado não deixa nada", m.registro.regua, null);
  arrastar(m, [CENTRO, CENTRO], [CENTRO + 300, CENTRO + 300], { shift: true });
  m.ferramenta.aoMover(ev(CENTRO + 300, CENTRO + 700));
  t("soltar com Shift guarda a passagem: 3 na diagonal e 4 em linha, 10,5 m", [m.registro.regua.pontos.length, m.registro.regua.texto], [3, "10,5 m"]);
  clicar(m, CENTRO + 300, CENTRO + 700);
  t("e soltar sem ele encerra", m.registro.regua, null);
  m.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  m.ferramenta.aoMover(ev(CENTRO + 300, CENTRO));
  t("Esc no meio do arrasto apaga a régua e toma a tecla", [tecla(m, "Escape"), m.registro.regua], [true, null]);
  m.ferramenta.aoMover(ev(CENTRO + 400, CENTRO));
  m.ferramenta.aoSoltar(ev(CENTRO + 400, CENTRO));
  t("e o resto do gesto não a traz de volta", m.registro.regua, null);
  m.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  m.ferramenta.aoMover(ev(CENTRO + 300, CENTRO));
  m.ferramenta.aoCancelar();
  t("uma pinça no meio também apaga", m.registro.regua, null);
  m.api.tokens = [{ id: "g", x: 1100, y: 1100, lado: 2 }];
  const doGrande = [[1250, 1050], [950, 1050], [1050, 1250], [1050, 950]].map(([x, y]) => {
    m.ferramenta.aoApertar(ev(1040, 1060, { tokenId: "g" }));
    m.ferramenta.aoMover(ev(x, y));
    const { pontos, texto } = m.registro.regua;
    m.ferramenta.aoSoltar(ev(x, y));
    return [pontos[0], texto];
  });
  t("partindo de um token sai do centro dele, e o Grande mede igual para os quatro lados", doGrande, Array(4).fill([[1100, 1100], "1,5 m"]));
  m.ferramenta.desmontar();
  const a = montar("medir", { extra: { diagonal: "alternada" } });
  a.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  a.ferramenta.aoMover(ev(CENTRO + 300, CENTRO + 300));
  t("o modo da mesa vem do contexto (Alternada: 6 m)", a.registro.regua.texto, "6 m");
  a.ferramenta.desmontar();
  const e = montar("medir", { extra: { diagonal: "euclidiana" } });
  e.ferramenta.aoApertar(ev(CENTRO, CENTRO));
  e.ferramenta.aoMover(ev(CENTRO + 300, CENTRO + 300));
  t("Euclidiana: 6,36 m", e.registro.regua.texto, "6,36 m");
  e.ferramenta.desmontar();
  const s = montar("medir", { grade: { ...GRADE, celulaPx: null } });
  s.ferramenta.aoApertar(ev(0, 0));
  s.ferramenta.aoMover(ev(100, 100));
  t("sem calibração a régua não escreve metros e avisa", [s.registro.regua.texto, s.estado.ler().aviso], [undefined, "Cena Sem Calibração"]);
  s.ferramenta.desmontar();
  const h = montar("medir", { grade: { ...GRADE, tipo: "hexLinhas" } });
  arrastar(h, [5, 5], [95, 5], { shift: true });
  t("no hexágono a ponta vai ao centro da casa", h.registro.regua.pontos.map((p) => p.map(Math.round)), [[0, 0], [100, 0]]);
  h.ferramenta.desmontar();
  t("o espectador também mede", porId("medir").papeis.includes("espectador"), true);
}

/* Ping */
{
  const m = montar("ping");
  t("apertar emite o ping no ponto", [m.ferramenta.aoApertar(ev(10, 20)), m.registro.pings], [true, [{ x: 10, y: 20 }]]);
  m.ferramenta.aoApertar(ev(30, 40));
  t("no máximo um por meio segundo", m.registro.pings.length, 1);
  t("o intervalo", (await import(V + "ferramentas/ping.js")).INTERVALO_DO_PING_MS, 500);
  m.ferramenta.desmontar();
  const s = montar("ping", { extra: { aoPing: undefined } });
  t("sem gancho avisa em vez de fingir", [s.ferramenta.aoApertar(ev(1, 1)), s.estado.ler().aviso], [true, "Ping Indisponível"]);
  s.ferramenta.desmontar();
}

/* ============================================================ */
/* 6. O TEXTO DAS FONTES                                         */
/* ============================================================ */
{
  const pasta = new URL("../src/systems/afty/encontros/vtt/ferramentas/", import.meta.url);
  const arquivos = readdirSync(pasta).filter((f) => /\.(js|jsx|css)$/.test(f));
  const proprios = ["gabaritos.js", "edicao.js", "camadas.js", "estado.js", "comum.js", "marcas.js", "OpcoesDaFerramenta.jsx", "area.js", "desenhar.js", "notas.js", "medir.js", "ping.js", "painel.js", "PainelDasFerramentas.jsx", "ferramentas.css"];
  t("todos os arquivos da tarefa estão na pasta", proprios.every((f) => arquivos.includes(f)), true);
  const ler = (f) => readFileSync(new URL(f, pasta), "utf8");
  t("nenhum travessão", arquivos.filter((f) => ler(f).includes(String.fromCharCode(0x2014))), []);
  t("nenhum caractere de aviso U+26A0 (o ícone é o AlertTriangle)", arquivos.filter((f) => ler(f).includes(String.fromCharCode(0x26a0))), []);
  const importa = (f) => [...ler(f).matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm)].map((m) => m[1] ?? m[2]);
  t("gabaritos.js é folha: zero imports", importa("gabaritos.js"), []);
  t("camadas.js é folha", importa("camadas.js"), []);
  t("estado.js é folha", importa("estado.js"), []);
  t("edicao.js só importa a folha do contrato da cena", importa("edicao.js"), ["../contrato-cena.js"]);
  t("os painéis só entram pelo import() do registro", /import\("\.\/PainelDasFerramentas\.jsx"\)/.test(ler("painel.js")) && /import\("\.\/OpcoesDaFerramenta\.jsx"\)/.test(ler("painel.js")) && !importa("painel.js").some((i) => i.includes("PainelDas")), true);
  t("o painel usa o ícone de aviso, nunca o caractere", /AlertTriangle/.test(ler("OpcoesDaFerramenta.jsx")), true);
  t("a nota só se escreve no painel Notas", /[Nn]ota/.test(ler("PainelDasFerramentas.jsx") + ler("OpcoesDaFerramenta.jsx")), false);
  t("o texto de tela fica em Title Case: nenhuma legenda em caixa alta pelo CSS", /text-transform:\s*uppercase/.test(ler("ferramentas.css")), false);
  t("nada do VTT entra em config nem no combatente: as ferramentas não importam o motor, o modelo nem a chave", arquivos.flatMap((f) => importa(f)).filter((i) => /modelo|operacoes|redutor|motores|contrato-chave|usar-encontro|nuvem/.test(i)), []);
  const textos = [
    ...Object.values(G.AVISOS_GABARITO), ...Object.values(E.AVISOS_EDICAO), "Cena Sem Calibração", "Ping Indisponível",
    ...CAM.CAMADAS.map((c) => c.rotulo), ...EST.FORMAS_DA_FERRAMENTA.map((f) => f.rotulo), ...Object.values(G.ROTULO_GABARITO),
    "Mostrar Todas", "Apagar Nota", "Público da Nota Nova", "Raio em Metros", "Comprimento em Metros", "Altura em Metros", "Espaço de Origem",
  ];
  const titulo = (s) => s.split(" ").every((p, i) => i === 0 || ["de", "do", "da", "em", "e", "sem", "ao"].includes(p) || p[0] === p[0].toUpperCase());
  t("todo texto de tela em Title Case", textos.filter((s) => !titulo(s)), []);
  t("nenhum texto de tela com ponto e vírgula", textos.filter((s) => s.includes(";")), []);
  const painel = ler("PainelDasFerramentas.jsx") + ler("OpcoesDaFerramenta.jsx");
  t("o painel não escreve ponto e vírgula nem travessão em texto de tela", [...painel.matchAll(/>\s*([^<>{}\n]*[A-Za-zÀ-ú][^<>{}\n]*?)\s*</g)].map((m) => m[1]).filter((s) => s.includes(";")), []);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

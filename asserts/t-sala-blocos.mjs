/* A GRADE DOS BLOCOS ENTRE PROJEÇÃO, CLIENTE E ARMAZENAMENTO (VTT, Onda 7, T-56, 2026-12-21).

   `gradeDaMidia` e `blocoDoPonto` de `src/nuvem/sala-midia.js` contra `gradeDeBlocos` e `projetarVista` de
   `encontros/vtt/projecao.js`, `nivelDosJogadores` de `encontros/vtt/telas/mapas.js`, o caminho do Worker (`caminhoDoBloco`,
   `lerCaminho`) e a remontagem da recuperação (`posicaoDoBloco` vezes 512 px):
     1. o nível da grade é o mesmo de `nivelDosJogadores` em imagens de vários tamanhos e com nível faltando;
     2. num mapa em escala e com origem deslocada, o índice que a projeção concede com a grade da Sala é o do bloco que
        cobre o mesmo ponto da imagem no nível dos jogadores, e a remontagem põe esse bloco no lugar certo;
     3. sem a grade da Sala, a regra padrão da projeção erra o índice nesse mapa (por isso a Sala passa sempre a grade);
     4. o índice passa pelo caminho do Worker e volta igual, de 0 a 63. */
import { register } from "node:module";
register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../src/systems/afty/afty-derive.js");
const vtt = new URL("../src/systems/afty/encontros/vtt/", import.meta.url).href;
const P = await import(`${vtt}projecao.js`);
const { normalizarCena } = await import(`${vtt}contrato-cena.js`);
const { nivelDosJogadores } = await import(`${vtt}telas/mapas.js`);
const M = await import("../src/nuvem/sala-midia.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const SALA = "00000000-0000-4000-8000-000000000009";
const manifesto = (largura, altura, niveis) => ({ largura, altura, niveis: Array.from({ length: niveis }, (_, n) => ({
  colunas: Math.ceil(Math.ceil(largura / 2 ** n) / 512), linhas: Math.ceil(Math.ceil(altura / 2 ** n) / 512) })) });

/* ================================================================ 1. o nível */

for (const [l, a, n] of [[3200, 2000, 1], [4096, 4096, 1], [4097, 1000, 2], [8192, 6000, 2], [9000, 9000, 3], [16384, 2000, 3]]) {
  const m = manifesto(l, a, n);
  const g = M.gradeDaMidia({ x: 0, y: 0, largura: l, altura: a }, m);
  t(`nível de ${l} x ${a}: o mesmo de nivelDosJogadores`, g?.nivel, nivelDosJogadores(m));
  t(`${l} x ${a}: cabe em 8 por 8`, !!g && g.colunas <= 8 && g.linhas <= 8, true);
}
t("8192 px sem o nível reduzido: null (o índice passaria de 63)", M.gradeDaMidia({ x: 0, y: 0, largura: 8192, altura: 8192 }, manifesto(8192, 8192, 1)), null);
t("sem dado: null", [M.gradeDaMidia(null, manifesto(10, 10, 1)), M.gradeDaMidia({ largura: 10 }, { largura: 0, altura: 0, niveis: [] })], [null, null]);

/* ================================================================ 2 e 3. projeção, imagem e remontagem */

{
  // Mapa de 3200 x 3200 px de imagem posto em 800 x 800 px da cena, a partir de (100, 50): 4 px de imagem por px de cena.
  const mapa = { x: 100, y: 50, largura: 800, altura: 800 };
  const img = manifesto(3200, 3200, 1);
  const grade = M.gradeDaMidia(mapa, img);
  t("a grade em px da cena: origem no mapa, bloco de 128 px", [grade.x, grade.y, grade.pxPorBloco, grade.colunas], [100, 50, 128, 7]);
  const cena = normalizarCena({
    id: "c1", nome: "Teste", largura: 1000, altura: 1000, grade: { celulaPx: 100, metrosPorCelula: 1 }, ambiente: { luz: "plena" },
    pisos: [{ id: "p1", nome: "Térreo", ordem: 0, paredes: [{ id: "meio", a: [500, 0], b: [500, 1000], tipo: "parede" }], mapas: [mapa] }],
  });
  const tokens = [{ id: "a", cenaId: "c1", piso: "p1", x: 250, y: 250, tipo: "personagem", nome: "A", pv: 20, pvMax: 20 }];
  const entrada = (extra = {}) => ({ cena, piso: "p1", tokens, visoes: {}, donos: { a: "a" }, ...extra });
  const jogador = { conta: "a", papel: "jogador", controla: [] };

  const comGrade = P.projetarVista(entrada({ blocos: { x: grade.x, y: grade.y, pxPorBloco: grade.pxPorBloco } }), jogador, {});
  const doToken = M.blocoDoPonto(grade, 250, 250);
  t("o bloco do ponto do token", doToken, 9);
  t("a projeção com a grade da Sala concede o bloco do token", comGrade.blocos.includes(doToken), true);
  // O mesmo ponto na imagem, no nível dos jogadores: (250 - 100) * 4 = 600 e (250 - 50) * 4 = 800.
  const naImagem = { x: (250 - mapa.x) * 4 / 2 ** grade.nivel, y: (250 - mapa.y) * 4 / 2 ** grade.nivel };
  t("o índice é o do bloco que cobre o mesmo ponto da imagem", M.indiceDoBloco(Math.floor(naImagem.x / 512), Math.floor(naImagem.y / 512)), doToken);
  const { coluna, linha } = M.posicaoDoBloco(doToken);
  t("a remontagem põe o bloco no lugar do ponto", [coluna * 512 <= naImagem.x && naImagem.x < (coluna + 1) * 512, linha * 512 <= naImagem.y && naImagem.y < (linha + 1) * 512],
    [true, true]);
  t("a projeção usa a grade dada tal como vem", P.gradeDeBlocos(cena, cena.pisos[0], grade), { x: 100, y: 50, pxPorBloco: 128 });
  t("os índices concedidos cabem no Worker", comGrade.blocos.every((b) => Number.isInteger(b) && b >= 0 && b <= 63), true);
  const semGrade = P.projetarVista(entrada(), jogador, {});
  t("sem a grade da Sala a regra padrão erra o índice neste mapa (bloco de 512 px da cena)",
    [P.gradeDeBlocos(cena, cena.pisos[0]).pxPorBloco, semGrade.blocos.includes(doToken)], [512, false]);
}

/* ================================================================ 4. o caminho do Worker */

for (const b of [0, 9, 63]) {
  const caminho = M.caminhoDoBloco(SALA, "c1", "p1", b);
  t(`bloco ${b} vai e volta pelo caminho do Worker`, M.lerCaminho(caminho)?.bloco, b);
}
t("o 64 não tem caminho", M.caminhoDoBloco(SALA, "c1", "p1", 64), null);
t("as mesmas constantes nos dois lados", [M.LADO_DO_BLOCO, M.BLOCOS_POR_LINHA, P.LADO_DO_BLOCO, P.BLOCOS_POR_LINHA, P.LADO_PARA_JOGADORES],
  [512, 8, 512, 8, 4096]);

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

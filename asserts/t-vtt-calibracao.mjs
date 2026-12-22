/* A imagem estática com calibração manual do VTT (T-24, 2026-12-13).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.8 e 6.2. O módulo é
   src/systems/afty/encontros/vtt/importar/imagem.js.

   CRITÉRIO DE ACEITE: numa imagem de grade conhecida, depois de Marcar Três Células, o erro acumulado em 20
   células fica abaixo de 0,1 célula.

   O MODELO DE ERRO. Marca exata passa sempre e não prova nada. Aqui cada uma das quatro bordas do arrasto erra
   um valor uniforme em [-e, +e] px, com e igual a 1 e 2, semente fixa. A imagem tem linhas com antialias, em
   célula inteira e fracionária, deslocamento diferente de zero, textura e ruído. O erro é medido na `grade` já
   normalizada (arredondada a 0,01 px), nos dois eixos, até 20 células para cada lado da marca.

   As imagens são calculadas aqui, pixel a pixel: nenhum binário no repositório. A leitura dos pixels no
   navegador (`lerFaixas`) e a decodificação não passam por este arquivo. */

import { readFileSync } from "node:fs";

const PASTA = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const I = await import(new URL("importar/imagem.js", PASTA).href);
const M = await import(new URL("midia.js", PASTA).href);
const L = await import(new URL("cena-loja.js", PASTA).href);
const C = await import(new URL("contrato-cena.js", PASTA).href);
const G = await import(new URL("grade.js", PASTA).href);
const LIM = await import(new URL("contrato-limites.js", PASTA).href);

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)?.slice(0, 300)} != ${JSON.stringify(esp)?.slice(0, 300)}`);
};
const A = LIM.AVISOS_IMPORTACAO;
const aviso = (r) => (r.ok ? "ok" : r.aviso);
const { TRES, UMA } = I.MARCAR;

/* ============================================================ */
/* 1. O MÓDULO                                                   */
/* ============================================================ */

const fonte = readFileSync(new URL("importar/imagem.js", PASTA), "utf8");
t("os imports", [...fonte.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]).sort(),
  ["../cena-loja.js", "../contrato-cena.js", "../contrato-limites.js", "../midia.js", "./limites.js"]);
t("sem travessão", fonte.includes(String.fromCharCode(0x2014)), false);
t("sem atob, localStorage e window", /\batob\(|localStorage\.|\bwindow\./.test(fonte), false);
t("o documento só entra para criar a tela de leitura", fonte.match(/\bdocument\.\w+/g), ["document.createElement"]);

/* ============================================================ */
/* 2. A MARCA E A GRADE                                          */
/* ============================================================ */

const marca = I.marcaDoArrasto({ x: 100, y: 200 }, { x: 310, y: 410 }, TRES);
t("o arrasto vira canto, lado e células", marca, { x: 100, y: 200, lado: 210, n: 3 });
t("arrastar ao contrário dá o mesmo", I.marcaDoArrasto({ x: 310, y: 410 }, { x: 100, y: 200 }, TRES), marca);
t("arrasto torto: o lado é a média, em torno do meio", I.marcaDoArrasto({ x: 100, y: 200 }, { x: 312, y: 408 }, TRES),
  { x: 101, y: 199, lado: 210, n: 3 });
t("a marca guarda a fração de px", I.marcaDoArrasto({ x: 0.25, y: 0.5 }, { x: 70.75, y: 71 }, UMA), { x: 0.25, y: 0.5, lado: 70.5, n: 1 });
t("clique sem arrasto não marca", [
  I.marcaDoArrasto({ x: 10, y: 10 }, { x: 10, y: 10 }, UMA), I.marcaDoArrasto({ x: 0, y: 0 }, { x: 11, y: 11 }, TRES),
  I.marcaDoArrasto(null, { x: 1, y: 1 }), I.marcaDoArrasto({ x: 0, y: NaN }, { x: 90, y: 90 }),
], [null, null, null, null]);

t("as setas de deslocamento movem 1 px", I.ajustarMarca(marca, { dx: 1, dy: -1 }), { x: 101, y: 199, lado: 210, n: 3 });
t("a seta de tamanho move a borda: a célula muda 1/3 px", I.gradeDaMarca(I.ajustarMarca(marca, { dLado: 1 })).celulaPx, 70.33);
t("em Uma Célula a seta muda 1 px", I.gradeDaMarca(I.ajustarMarca(I.marcaDoArrasto({ x: 0, y: 0 }, { x: 70, y: 70 }, UMA), { dLado: -1 })).celulaPx, 69);
t("as setas não fecham a marca", I.ajustarMarca(marca, { dLado: -1000 }).lado, 3 * I.CELULA_MINIMA_PX);

t("a grade da marca", I.gradeDaMarca(marca),
  { tipo: "quadrada", celulaPx: 70, deslocX: 30, deslocY: 60, metrosPorCelula: 1.5 });
t("Metros por Célula", [I.gradeDaMarca(marca, { metrosPorCelula: 3 }).metrosPorCelula,
  I.gradeDaMarca(marca, { metrosPorCelula: 0 }).metrosPorCelula], [3, 1.5]);
const fracionaria = I.gradeDaMarca({ x: -12.3, y: 4000.7, lado: 211, n: 3 });
t("célula a 0,01 px e deslocamento dentro da célula", [
  fracionaria.celulaPx, fracionaria.deslocX >= 0 && fracionaria.deslocX < fracionaria.celulaPx,
  fracionaria.deslocY >= 0 && fracionaria.deslocY < fracionaria.celulaPx,
], [70.33, true, true]);
t("a grade é a que a cena guarda", C.normalizarGrade(fracionaria), fracionaria);
t("a régua de T-12 lê a grade: 4 células são 6 m",
  G.medirPixels([{ x: 40, y: 70 }, { x: 320, y: 70 }], I.gradeDaMarca(marca)).metros, 6);
t("o canto da marca é um cruzamento da grade",
  G.cantoMaisProximo(marca.x + 2, marca.y - 3, I.gradeDaMarca(marca)), { x: 100, y: 200 });

const livre = I.gradeLivre({ x: 100, y: 100 }, { x: 280, y: 340 }, 6);
t("Livre: 300 px valendo 6 m", livre, { tipo: "livre", celulaPx: 75, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 });
t("a régua devolve a distância informada",
  G.medirPixels([{ x: 100, y: 100 }, { x: 280, y: 340 }], livre).metros, 6);
t("Livre sem distância ou sem medida não vale", [
  I.gradeLivre({ x: 0, y: 0 }, { x: 100, y: 0 }, 0), I.gradeLivre({ x: 0, y: 0 }, { x: 1, y: 0 }, 6), I.gradeLivre(null, { x: 1, y: 1 }, 6),
], [null, null, null]);

/* ============================================================ */
/* 3. IMAGENS DE GRADE CONHECIDA                                 */
/* ============================================================ */

function sorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const ruidoEm = (x, y) => {
  let h = Math.imul(x + 374761393, 668265263) ^ Math.imul(y + 2246822519, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5;
};
const cobertura = (i, centro, largura) => Math.max(0, Math.min(i + 1, centro + largura / 2) - Math.max(i, centro - largura / 2));
/* Cobertura do pixel `i` pelas linhas em `inicio + j * passo`. */
function linhas(i, inicio, passo, largura) {
  if (!(passo > 0)) return 0;
  const j = Math.round((i + 0.5 - inicio) / passo);
  return Math.min(1, cobertura(i, inicio + j * passo, largura));
}

function imagemSintetica({ celula, celulaY = celula, offX = 0, offY = 0, traco = 2, claro = 30, fundo = 150, ruido = 40, ladrilho = 0, transparente = false, largura = 4000, altura = 3000, parede = null }) {
  const pixel = (x, y) => {
    if (ladrilho) {
      /* Dois pisos alternados, sem linha nenhuma: a borda é um degrau. */
      const par = (Math.floor((x + 0.5 - offX) / celula) + Math.floor((y + 0.5 - offY) / celulaY)) % 2 === 0;
      const v = fundo + (par ? ladrilho : -ladrilho) + ruidoEm(x, y) * ruido;
      return [v, v, v, 255];
    }
    const cx = linhas(x, offX, celula, traco);
    const cy = linhas(y, offY, celulaY, traco);
    let cobre = 1 - (1 - cx) * (1 - cy);
    if (parede !== null) cobre = Math.max(cobre, Math.min(1, cobertura(x, parede, 6)));
    if (transparente) return [0, 0, 0, Math.round(cobre * 255)];
    const v = (fundo + ruidoEm(x, y) * ruido) * (1 - cobre) + claro * cobre;
    return [v, v, v, 255];
  };
  return {
    largura,
    altura,
    ler(faixas) {
      return faixas.map((f) => {
        const data = new Uint8ClampedArray(f.largura * f.altura * 4);
        for (let l = 0; l < f.altura; l++) {
          for (let c = 0; c < f.largura; c++) data.set(pixel(f.x + c, f.y + l), (l * f.largura + c) * 4);
        }
        return { ...f, data };
      });
    },
  };
}

const ajustar = (img, m) => I.refinarMarca(m, img.ler(I.faixasDaMarca(m, img.largura, img.altura)));

/* O erro em 20 células, em células: a pior das linhas de -20 a +20 a partir da primeira linha marcada. */
function erroEm20(grade, inicioVerdadeiro, desloc, celula) {
  const indice = Math.round((inicioVerdadeiro - desloc) / grade.celulaPx);
  let pior = 0;
  for (let j = -20; j <= 20; j++) {
    const previsto = desloc + (indice + j) * grade.celulaPx;
    pior = Math.max(pior, Math.abs(previsto - (inicioVerdadeiro + j * celula)) / celula);
  }
  return pior;
}
const erroDaGrade = (grade, verdade) => Math.max(
  erroEm20(grade, verdade.x, grade.deslocX, verdade.celula),
  erroEm20(grade, verdade.y, grade.deslocY, verdade.celula),
);

/* ============================================================ */
/* 4. O CRITÉRIO DE ACEITE                                       */
/* ============================================================ */

const CASOS = [
  { celula: 70, offX: 13.7, offY: 41.2 },
  { celula: 70.4, offX: 0.5, offY: 27 },
  { celula: 100.3, offX: 66.6, offY: 5.25 },
  { celula: 140, offX: 33, offY: 99.9 },
  { celula: 50, offX: 21.3, offY: 8 },
  { celula: 256.25, offX: 100, offY: 3 },
];
const TENTATIVAS = 25;
const sortear = sorteio(20261213);
let piorComAjuste = 0;
let reprovadasSemAjuste = 0;

for (const caso of CASOS) {
  for (const traco of [1, 2, 4]) {
    for (const erro of [1, 2]) {
      const img = imagemSintetica({ ...caso, traco });
      const verdade = { x: caso.offX + 3 * caso.celula, y: caso.offY + 2 * caso.celula, celula: caso.celula };
      let pior = 0;
      let ajustadas = 0;
      for (let n = 0; n < TENTATIVAS; n++) {
        const e = () => (sortear() * 2 - 1) * erro;
        const crua = I.marcaDoArrasto(
          { x: verdade.x + e(), y: verdade.y + e() },
          { x: verdade.x + 3 * caso.celula + e(), y: verdade.y + 3 * caso.celula + e() }, TRES,
        );
        if (erroDaGrade(I.gradeDaMarca(crua), verdade) >= 0.1) reprovadasSemAjuste++;
        const r = ajustar(img, crua);
        if (r.ajustada) ajustadas++;
        pior = Math.max(pior, erroDaGrade(I.gradeDaMarca(r.marca), verdade));
      }
      piorComAjuste = Math.max(piorComAjuste, pior);
      t(`célula ${caso.celula}, traço ${traco}, erro de ${erro} px: todas ajustadas`, ajustadas, TENTATIVAS);
      t(`célula ${caso.celula}, traço ${traco}, erro de ${erro} px: abaixo de 0,1 célula em 20`, pior < 0.1 ? true : pior, true);
    }
  }
}
t("o modelo de erro discrimina: sem o ajuste há casos que reprovam", reprovadasSemAjuste > 100, true);

{
  const exata = I.marcaDoArrasto({ x: 223.7, y: 181.2 }, { x: 433.7, y: 391.2 }, TRES);
  t("marca exata passa sem ajuste nenhum", erroDaGrade(I.gradeDaMarca(exata), { x: 223.7, y: 181.2, celula: 70 }) < 0.1, true);
}

/* Outros desenhos de grade, todos com 2 px de erro. */
const comErro = (verdade, celula) => I.marcaDoArrasto(
  { x: verdade.x + 2, y: verdade.y - 1.5 }, { x: verdade.x + 3 * celula + 1.5, y: verdade.y + 3 * celula - 2 }, TRES,
);
for (const [nome, extra] of [
  ["linha clara em fundo escuro", { claro: 220, fundo: 60 }],
  ["pisos alternados, sem linha", { ladrilho: 30, ruido: 20 }],
  ["linhas em fundo transparente", { transparente: true }],
  ["linha fraca em textura forte", { claro: 110, fundo: 150, ruido: 90, traco: 1 }],
]) {
  const img = imagemSintetica({ celula: 70, offX: 13.7, offY: 41.2, ...extra });
  const verdade = { x: 223.7, y: 181.2, celula: 70 };
  const r = ajustar(img, comErro(verdade, 70));
  const erro = erroDaGrade(I.gradeDaMarca(r.marca), verdade);
  t(`${nome}: ajusta e fica abaixo de 0,1`, [r.ajustada, erro < 0.1 ? true : erro], [true, true]);
}

{
  /* A primeira célula do mapa: as linhas da borda da imagem ficam de fora, e sobram três de quatro. */
  const img = imagemSintetica({ celula: 70 });
  const crua = I.marcaDoArrasto({ x: 1, y: -1 }, { x: 212, y: 209 }, TRES);
  t("a linha na borda da imagem não é lida", I.faixasDaMarca(crua, img.largura, img.altura).map((f) => `${f.eixo}${f.k}`),
    ["x1", "x2", "x3", "y1", "y2", "y3"]);
  const r = ajustar(img, crua);
  t("marca no canto da imagem ainda passa", [r.ajustada, erroDaGrade(I.gradeDaMarca(r.marca), { x: 0, y: 0, celula: 70 }) < 0.1], [true, true]);
}

/* ============================================================ */
/* 5. QUANDO O AJUSTE NÃO MEXE                                   */
/* ============================================================ */

{
  const crua = I.marcaDoArrasto({ x: 225, y: 180 }, { x: 435, y: 390 }, TRES);
  for (const [nome, extra] of [["liso", { celula: 0, ruido: 0 }], ["só textura", { celula: 0, ruido: 60 }]]) {
    const r = ajustar(imagemSintetica(extra), crua);
    t(`fundo ${nome}: a marca volta como veio`, [r.ajustada, r.marca === crua, r.eixos], [false, true, []]);
  }
  /* Grade retangular: os eixos discordam e a célula quadrada não é inventada. */
  const retangular = imagemSintetica({ celula: 70, celulaY: 73, offX: 15, offY: 34 });
  const m = I.marcaDoArrasto({ x: 225, y: 180 }, { x: 435, y: 395 }, TRES);
  t("eixos que discordam não ajustam", ajustar(retangular, m).ajustada, false);
  /* Sem arrasto de três células sobre a grade: marca de tamanho errado não é puxada para longe. */
  const img = imagemSintetica({ celula: 70, offX: 13.7, offY: 41.2 });
  const torta = I.marcaDoArrasto({ x: 250, y: 210 }, { x: 440, y: 400 }, TRES);
  t("marca longe das linhas fica como está", ajustar(img, torta).ajustada, false);
  t("célula pequena demais não tem faixa", I.faixasDaMarca({ x: 10, y: 10, lado: 30, n: 3 }, 500, 500), []);
}

{
  /* Uma parede escura ao lado de uma linha, de 2 a 9 px: a linha contaminada sai da conta e a grade continua certa. */
  const verdade = { x: 223.7, y: 181.2, celula: 70 };
  const crua = I.marcaDoArrasto({ x: 224.2, y: 180.7 }, { x: 434.2, y: 390.7 }, TRES);
  for (let afastada = 2; afastada <= 9; afastada++) {
    const img = imagemSintetica({ celula: 70, offX: 13.7, offY: 41.2, parede: verdade.x + 70 + afastada });
    const erro = erroDaGrade(I.gradeDaMarca(ajustar(img, crua).marca), verdade);
    t(`parede a ${afastada} px de uma linha não puxa a grade`, erro < 0.1 ? true : erro, true);
  }
}

{
  const img = imagemSintetica({ celula: 70, offX: 13.7, offY: 41.2 });
  const crua = comErro({ x: 223.7, y: 181.2 }, 70);
  const ficha = { largura: img.largura, altura: img.altura };
  const r = await I.refinarMarcaNoArquivo(null, crua, ficha, { ler: async (_, faixas) => img.ler(faixas) });
  t("o ajuste direto do arquivo lê só as faixas", r.ajustada, true);
  const falha = await I.refinarMarcaNoArquivo(null, crua, ficha, { ler: async () => { throw new Error("sem tela"); } });
  t("leitura que falha deixa a calibração manual", [falha.ajustada, falha.marca === crua], [false, true]);
  t("lerFaixas devolve null quando a fila recusa", await I.lerFaixas(null, [], async () => ({ ok: false })), null);
}

/* ============================================================ */
/* 6. O ARQUIVO                                                  */
/* ============================================================ */

const txt = (s) => Buffer.from(s, "latin1");
const be32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le16 = (n) => [n & 255, (n >>> 8) & 255];
const le24 = (n) => [...le16(n), (n >>> 16) & 255];
const le32 = (n) => [...le16(n), ...le16(n >>> 16)];
const juntar = (...partes) => Buffer.concat(partes.map((p) => Buffer.from(p)));
const blocoPng = (nome, corpo) => juntar(be32(corpo.length), txt(nome), corpo, be32(0));
const png = (l, a, antes = [], sobra = "a") => juntar(txt("\x89PNG\r\n\x1a\n"),
  blocoPng("IHDR", juntar(be32(l), be32(a), [8, 2, 0, 0, 0])), ...antes, blocoPng("IDAT", txt(sobra)));
const jpeg = (l, a) => juntar([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, (a >> 8) & 255, a & 255, (l >> 8) & 255, l & 255, 3,
  1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1, 0xff, 0xda, 0, 2]);
const bloco = (nome, corpo) => juntar(txt(nome), le32(corpo.length), corpo, corpo.length % 2 ? [0] : []);
const riff = (...blocos) => {
  const corpo = juntar(txt("WEBP"), ...blocos);
  return juntar(txt("RIFF"), le32(corpo.length), corpo);
};
const vp8x = (l, a, marcas) => bloco("VP8X", juntar([marcas, 0, 0, 0], le24(l - 1), le24(a - 1)));
const vp8l = (l, a) => bloco("VP8L", juntar([0x2f], le32((l - 1) + (a - 1) * 16384), [0, 0]));
const arquivo = (bytes, nome = "Mapa da Caverna.png", tipoDito = "") => new File([bytes], nome, { type: tipoDito });

const ficha = async (bytes, nome) => I.inspecionarMapa(arquivo(bytes, nome));
for (const [nome, bytes, tipo] of [["PNG", png(1400, 1000), "image/png"], ["JPEG", jpeg(1400, 1000), "image/jpeg"],
  ["WEBP", riff(vp8l(1400, 1000)), "image/webp"], ["WEBP parado com VP8X", riff(vp8x(1400, 1000, 0x10), vp8l(1400, 1000)), "image/webp"]]) {
  const r = await ficha(bytes);
  t(`${nome} entra e pede a calibração`, [r.ok, r.tipo, r.largura, r.altura, r.calibrar, r.bytes], [true, tipo, 1400, 1000, true, bytes.length]);
}
for (const [nome, bytes] of [
  ["vídeo MP4", juntar([0, 0, 0, 0x18], txt("ftypisom"), [0, 0, 2, 0], txt("isomiso2"))],
  ["vídeo WebM", juntar([0x1a, 0x45, 0xdf, 0xa3], new Uint8Array(40))],
  ["GIF", juntar(txt("GIF89a"), new Uint8Array(40))],
  ["WEBP animado", riff(vp8x(400, 300, 0x02), bloco("ANIM", new Uint8Array(6)))],
  ["PNG animado", png(400, 300, [blocoPng("acTL", new Uint8Array(8))])],
  ["PNG animado com bloco grande antes", png(400, 300, [blocoPng("iCCP", new Uint8Array(100_000)), blocoPng("acTL", new Uint8Array(8))])],
  ["arquivo vazio", new Uint8Array(0)],
  ["texto", txt("isto não é um mapa")],
]) {
  t(`${nome} é recusado`, aviso(await ficha(bytes, "mapa.webp")), A.IMAGEM_INVALIDA);
}
t("lado acima do teto", aviso(await ficha(png(LIM.LIMITES_IMPORTACAO.ladoPx + 1, 100))), A.IMAGEM_GRANDE);
t("arquivo acima do teto recusa antes de ler",
  aviso(await I.inspecionarMapa({ size: LIM.LIMITES_IMPORTACAO.arquivoBytes + 1, slice: () => { throw new Error("leu"); } })), A.ARQUIVO_GRANDE);

/* ============================================================ */
/* 7. IMPORTAR: TUDO OU NADA                                     */
/* ============================================================ */

function armazemDeMentira({ dev = true } = {}) {
  const m = new Map(dev ? [["dev_vtt", "1"]] : []);
  const s = {
    m,
    cheio: false,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (s.cheio) throw new Error("cota"); m.set(k, String(v)); },
    removeItem(k) { m.delete(k); },
  };
  return s;
}
const gerarFalso = async (blob, { largura, altura }) => ({
  largura, altura, blocos: [],
  miniatura: { blob: new Blob([juntar(txt("RIFF"), [0, 0, 0, 0], txt("WEBPmini"), txt(String(blob.size)))]), largura: 320, altura: 200 },
});
function aparelho(opcoes) {
  const armazem = armazemDeMentira(opcoes);
  const adaptador = M.adaptadorEmMemoria();
  const deposito = M.criarDepositoDeMidia({ adaptador, gerar: gerarFalso, estimar: () => null, referencias: () => new Set() });
  const loja = L.criarLojaDeCenas({ armazem, deposito: () => deposito, estadoDoArmazem: () => undefined, ponte: () => undefined });
  const midias = () => [...adaptador.dados[M.LOJAS.BLOBS].keys()].filter((k) => !k.includes("/")).length;
  const cenas = () => [...armazem.m.keys()].filter((k) => k.startsWith(C.PREFIXO_CENA));
  return { armazem, deposito, loja, midias, cenas };
}
const GRADE = I.gradeDaMarca(marca);
const MAPA = png(1400, 1000);

{
  const a = aparelho();
  const etapas = [];
  const sem = await I.importarImagem(arquivo(MAPA), { loja: a.loja, deposito: a.deposito });
  t("sem calibrar nada é gravado", [sem.ok, sem.calibrar, a.midias(), a.cenas().length], [false, true, 0, 0]);

  const r = await I.importarImagem(arquivo(MAPA), {
    grade: GRADE, grupo: "afty", loja: a.loja, deposito: a.deposito, agora: () => 1_800_000_000_000,
    aoAvancar: (e) => etapas.push(e),
  });
  t("importa", [r.ok, etapas, a.midias(), a.cenas().length], [true, ["conferindo", "gravando"], 2, 1]);
  const cena = a.loja.lerCena(r.cenaId);
  t("a cena leva o nome do arquivo, o grupo e o tamanho", [cena.nome, cena.grupo, cena.largura, cena.altura],
    ["Mapa da Caverna", "afty", 1400, 1000]);
  t("a grade calibrada", cena.grade, GRADE);
  t("um piso com a imagem em (0, 0) no tamanho natural", [cena.pisos.length, cena.pisos[0].mapas],
    [1, [{ midia: r.sha256, x: 0, y: 0, largura: null, altura: null, rotacao: 0 }]]);
  t("a origem", cena.origem, {
    formato: "imagem", versaoFormato: null, produtor: null, arquivo: "Mapa da Caverna.png", sha256: r.sha256, importadoEm: 1_800_000_000_000,
  });
  const registro = await a.deposito.registroDe(r.sha256);
  t("a miniatura é a do depósito", [cena.miniatura === registro.miniatura, cena.miniatura !== r.sha256], [true, true]);

  const de_novo = await I.importarImagem(arquivo(MAPA), { grade: GRADE, nome: "  Outra  ", loja: a.loja, deposito: a.deposito });
  const outra = a.loja.lerCena(de_novo.cenaId);
  t("a mesma imagem não entra duas vezes", [de_novo.ok, de_novo.novas, a.midias(), a.cenas().length], [true, [], 2, 2]);
  t("e a cena nova leva o nome pedido e a mesma miniatura", [outra.nome, outra.miniatura === cena.miniatura], ["Outra", true]);

  const video = await I.importarImagem(arquivo(txt("GIF89a ......"), "x.gif"), { grade: GRADE, loja: a.loja, deposito: a.deposito });
  t("o que não é imagem parada não grava", [aviso(video), a.midias(), a.cenas().length], [A.IMAGEM_INVALIDA, 2, 2]);

  a.armazem.cheio = true;
  const cheio = await I.importarImagem(arquivo(png(900, 900, [], "outra")), { grade: GRADE, loja: a.loja, deposito: a.deposito });
  t("cena que não grava recolhe a mídia que este lote gravou", [cheio.ok, typeof cheio.aviso, cheio.sobras, a.midias(), a.cenas().length],
    [false, "string", undefined, 2, 2]);
}
{
  const a = aparelho({ dev: false });
  const r = await I.importarImagem(arquivo(MAPA), { grade: GRADE, loja: a.loja, deposito: a.deposito });
  t("sem a chave dev_vtt nada fica", [aviso(r), a.midias(), a.cenas().length], ["VTT Desligado", 0, 0]);
}

console.log(`pior erro em 20 células com o ajuste: ${piorComAjuste.toFixed(4)} célula. Sem o ajuste, ${reprovadasSemAjuste} marcas reprovariam.`);
if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const b of bad) console.log(`  - ${b}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

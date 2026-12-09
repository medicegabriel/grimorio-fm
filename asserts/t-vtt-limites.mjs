/* A guarda de importação do VTT dos Encontros, C-20 (T-59, 2026-12-08).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.6, 3.9, 4.4 (C-20) e 4.6. O módulo é
   src/systems/afty/encontros/vtt/importar/limites.js.

   Este assert prende o critério de aceite:
   1. cada teto recusa antes de decodificar ou gravar (igual passa, um a mais recusa);
   2. os cabeçalhos de PNG, JPEG e WEBP são lidos sem decodificar;
   3. pacote acima de 400 MB descomprimidos aborta (com o teto de verdade, e a fonte não é drenada);
   4. o orçamento é do lote inteiro;
   5. uma imagem decodificada por vez, com a anterior liberada antes;
   6. nenhuma cena parcial;
   7. dado crítico inválido recusa, ou abre a calibração.

   As imagens são cabeçalhos montados aqui, sem pixels: nenhum binário no repositório. A decodificação
   de verdade, no navegador, não passa por este arquivo (a fila recebe um decodificador de mentira). */

import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { randomBytes } from "node:crypto";

const BASE = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const G = await import(new URL("importar/limites.js", BASE).href);
const L = await import(new URL("contrato-limites.js", BASE).href);
const C = await import(new URL("contrato-cena.js", BASE).href);
const PA = await import(new URL("contrato-pacote.js", BASE).href);

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const { MB, LIMITES_IMPORTACAO: LIM, AVISOS_IMPORTACAO: A } = L;
const aviso = (r) => (r.ok ? "ok" : r.aviso);
const SHA = (letra) => letra.repeat(64);

/* ============================================================ */
/* O MÓDULO                                                      */
/* ============================================================ */

const fonte = readFileSync(new URL("importar/limites.js", BASE), "utf8");
t("só importa as duas folhas de contrato", [...fonte.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1]).sort(),
  ["../contrato-cena.js", "../contrato-limites.js"]);
t("sem travessão", fonte.includes(String.fromCharCode(0x2014)), false);
t("sem atob, localStorage, document e window", /\batob\(|localStorage\.|\bdocument\.|\bwindow\./.test(fonte), false);

/* ============================================================ */
/* IMAGENS DE MENTIRA: SÓ O CABEÇALHO                            */
/* ============================================================ */

const juntar = (...partes) => new Uint8Array(Buffer.concat(partes.map((p) => Buffer.from(p))));
const be16 = (n) => [(n >> 8) & 255, n & 255];
const be32 = (n) => [...be16(Math.floor(n / 65536)), ...be16(n % 65536)];
const le16 = (n) => [n & 255, (n >> 8) & 255];
const le24 = (n) => [...le16(n % 65536), Math.floor(n / 65536) & 255];
const le32 = (n) => [...le16(n % 65536), ...le16(Math.floor(n / 65536))];
const txt = (s) => Buffer.from(s, "latin1");

const blocoPng = (nome, corpo) => juntar(be32(corpo.length), txt(nome), corpo, be32(0));
const png = (l, a, sobra = 4, antes = []) => juntar(txt("\x89PNG\r\n\x1a\n"),
  blocoPng("IHDR", juntar(be32(l), be32(a), [8, 2, 0, 0, 0])), ...antes, blocoPng("IDAT", new Uint8Array(sobra)));

const segmento = (marcador, corpo) => juntar([0xff, marcador], be16(corpo.length + 2), corpo);
const sof = (marcador, l, a) => segmento(marcador, [8, ...be16(a), ...be16(l), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
const tiff = (orientacao, pequeno = true) => {
  const n16 = pequeno ? le16 : be16;
  const n32 = pequeno ? le32 : be32;
  return juntar(txt(pequeno ? "II" : "MM"), n16(42), n32(8), n16(1), n16(0x0112), n16(3), n32(1), n16(orientacao), n16(0), n32(0));
};
const exif = (orientacao, pequeno) => segmento(0xe1, juntar(txt("Exif\0\0"), tiff(orientacao, pequeno)));
const jpeg = (l, a, { antes = [], marcador = 0xc0 } = {}) => juntar([0xff, 0xd8], ...antes, sof(marcador, l, a), [0xff, 0xda, 0, 2]);

const bloco = (nome, corpo) => juntar(txt(nome), le32(corpo.length), corpo, corpo.length % 2 ? [0] : []);
const riff = (...blocos) => {
  const corpo = juntar(txt("WEBP"), ...blocos);
  return juntar(txt("RIFF"), le32(corpo.length), corpo);
};
const vp8 = (l, a) => bloco("VP8 ", juntar([0x10, 0, 0, 0x9d, 0x01, 0x2a], le16(l), le16(a), [0, 0]));
const vp8l = (l, a) => bloco("VP8L", juntar([0x2f], le32((l - 1) + (a - 1) * 16384), [0, 0]));
const vp8x = (l, a, flags = 0) => bloco("VP8X", juntar([flags, 0, 0, 0], le24(l - 1), le24(a - 1)));

/* ============================================================ */
/* CABEÇALHOS                                                    */
/* ============================================================ */

const lido = (b) => G.lerCabecalho(b);
const m = (tipo, largura, altura) => ({ tipo: `image/${tipo}`, largura, altura });

t("PNG pelo IHDR", lido(png(4000, 3000)), m("png", 4000, 3000));
t("PNG com lado grande não vira número negativo", lido(png(0xfffffff0, 2)).largura, 0xfffffff0);
t("PNG sem IHDR na frente é inválido", lido(juntar(txt("\x89PNG\r\n\x1a\n"), be32(4), txt("CgBI"), new Uint8Array(30))), null);
t("PNG de lado zero é inválido", lido(png(0, 10)), null);
t("PNG cortado pede mais", lido(png(10, 10).subarray(0, 18)), { faltam: true });
t("PNG sem chegar aos pixels pede mais", lido(png(10, 10).subarray(0, 33)), { faltam: true });
t("PNG deitado pelo eXIf antes dos pixels", lido(png(300, 200, 4, [blocoPng("eXIf", tiff(6))])), m("png", 200, 300));
t("PNG com eXIf depois dos pixels fica em pé", lido(juntar(png(300, 200), blocoPng("eXIf", tiff(6)))), m("png", 300, 200));
t("WEBP com EXIF não gira", lido(riff(vp8x(300, 200, 0x08), vp8(300, 200), bloco("EXIF", tiff(6)))), m("webp", 300, 200));
t("JPEG baseline pelo SOF0", lido(jpeg(1234, 567)), m("jpeg", 1234, 567));
t("JPEG progressivo pelo SOF2", lido(jpeg(1234, 567, { marcador: 0xc2 })), m("jpeg", 1234, 567));
t("JPEG: DHT antes do SOF não é confundido", lido(jpeg(8, 9, { antes: [segmento(0xc4, new Uint8Array(20))] })), m("jpeg", 8, 9));
t("JPEG: preenchimento 0xFF e marcador sem corpo", lido(jpeg(8, 9, { antes: [new Uint8Array([0xff, 0xff, 0xff, 0x01])] })), m("jpeg", 8, 9));
t("JPEG deitado pelo EXIF (II)", lido(jpeg(300, 200, { antes: [exif(6, true)] })), m("jpeg", 200, 300));
t("JPEG deitado pelo EXIF (MM)", lido(jpeg(300, 200, { antes: [exif(8, false)] })), m("jpeg", 200, 300));
t("JPEG com EXIF em pé", lido(jpeg(300, 200, { antes: [exif(3, true)] })), m("jpeg", 300, 200));
t("JPEG que chega ao SOS sem SOF é inválido", lido(juntar([0xff, 0xd8, 0xff, 0xda, 0, 2], new Uint8Array(20))), null);
t("JPEG de altura zero é inválido", lido(jpeg(10, 0)), null);
t("WEBP com perda (VP8)", lido(riff(vp8(640, 480))), m("webp", 640, 480));
t("WEBP sem perda (VP8L)", lido(riff(vp8l(16000, 9000))), m("webp", 16000, 9000));
t("WEBP estendido (VP8X)", lido(riff(vp8x(5000, 4000), vp8(5000, 4000))), m("webp", 5000, 4000));
t("WEBP estendido com VP8L dentro", lido(riff(vp8x(500, 400), bloco("ICCP", new Uint8Array(33)), vp8l(500, 400))), m("webp", 500, 400));
t("WEBP animado usa a tela do VP8X", lido(riff(vp8x(500, 400, 0x02))), m("webp", 500, 400));
t("WEBP que anuncia menos do que carrega é inválido", lido(riff(vp8x(10, 10), vp8(9000, 9000))), null);
t("GIF não é imagem aceita", lido(juntar(txt("GIF89a"), new Uint8Array(30))), null);
t("vídeo MP4 não é imagem aceita", lido(juntar(be32(24), txt("ftypisom"), new Uint8Array(30))), null);

/* Cabeçalho longe do começo: o começo lido cresce. */
const app = () => segmento(0xe2, new Uint8Array(65000));
const jpegLongo = jpeg(3000, 2000, { antes: [app(), app()], marcador: 0xc2 });
const webpLongo = riff(vp8x(700, 600), bloco("ICCP", new Uint8Array(200_000)), vp8(700, 600));
const ficha = (r) => (r.ok ? [r.tipo, r.largura, r.altura, r.bytes] : r.aviso);
t("JPEG com 130 KB antes do SOF, por arquivo", ficha(await G.inspecionarImagem(new Blob([jpegLongo]))), ["image/jpeg", 3000, 2000, jpegLongo.length]);
t("o mesmo, em base64", ficha(G.inspecionarBase64(Buffer.from(Buffer.from(jpegLongo).toString("base64")))), ["image/jpeg", 3000, 2000, jpegLongo.length]);
t("WEBP com o bloco dos pixels depois de 200 KB", ficha(await G.inspecionarImagem(webpLongo)), ["image/webp", 700, 600, webpLongo.length]);
t("JPEG que acaba antes do SOF é inválido", aviso(await G.inspecionarImagem(juntar([0xff, 0xd8], app()))), A.IMAGEM_INVALIDA);

/* ============================================================ */
/* BASE64                                                        */
/* ============================================================ */

const enc = (s) => new TextEncoder().encode(s);
const b64 = (b) => Buffer.from(b).toString("base64");
const imagem = png(300, 200, 400);
const cru = b64(imagem);
const barra = String.fromCharCode(92);

for (const [nome, valor] of [
  ["puro", cru],
  ["data URI", `data:image/png;base64,${cru}`],
  ["barras escapadas", cru.replaceAll("/", `${barra}/`)],
  ["data URI com barra escapada", `data:image${barra}/png;base64,${cru}`],
  ["mais escapado como u002B", cru.replaceAll("+", `${barra}u002B`)],
  ["quebras de linha", cru.replace(/(.{76})/g, `$1${barra}r${barra}n`)],
]) {
  t(`base64 ${nome}`, ficha(G.inspecionarBase64(enc(valor))), ["image/png", 300, 200, imagem.length]);
  const aberto = G.abrirImagemBase64(enc(valor));
  t(`base64 ${nome} decodifica igual`, b64(new Uint8Array(await aberto.blob.arrayBuffer())), cru);
}
const pngComBarra = png(300, 200, 0);
const misto = juntar(pngComBarra, randomBytes(3000));
t("bytes aleatórios voltam iguais", b64(new Uint8Array(await G.abrirImagemBase64(enc(b64(misto))).blob.arrayBuffer())), b64(misto));
t("blob leva o tipo do cabeçalho, não o do data URI", G.abrirImagemBase64(enc(`data:image/jpeg;base64,${cru}`)).blob.type, "image/png");
for (const [nome, valor] of [["vazio", ""], ["com lixo", `${cru.slice(0, 40)}!!!!`], ["data URI sem base64", "data:image/png,abc"],
  ["caminho de arquivo", "mapas/andar.jpg"], ["texto depois do preenchimento", `${cru}==AAAA`], ["um caractere sobrando", "iVBORw0KG"]]) {
  t(`base64 ${nome} é Imagem Inválida`, aviso(G.inspecionarBase64(enc(valor))), A.IMAGEM_INVALIDA);
}

/* ============================================================ */
/* JSON SEM AS IMAGENS                                           */
/* ============================================================ */

const uvtt = {
  format: 0.3,
  resolution: { map_size: { x: 10, y: 10 } },
  nota: `a palavra "image": dentro de um texto, com chave { e barra ${barra}`,
  extra: { image: "esta não é a do topo" },
  lista: ["image", { image: "nem esta" }],
  image: cru,
  portals: [],
};
const lidoUvtt = G.abrirJson(enc(JSON.stringify(uvtt)), [["image"]]);
t("só o image do topo sai", [lidoUvtt.dados.image, lidoUvtt.dados.extra.image, lidoUvtt.trechos.length], ["00000000", uvtt.extra.image, 1]);
t("o resto do JSON fica igual", { ...lidoUvtt.dados, image: cru }, uvtt);
t("o trecho é a imagem", ficha(G.inspecionarBase64(lidoUvtt.trechos[Number(lidoUvtt.dados.image)])), ["image/png", 300, 200, imagem.length]);
t("jsonBytes desconta a imagem", lidoUvtt.jsonBytes, Buffer.byteLength(JSON.stringify(uvtt)) - cru.length);
t("chave image escrita com escape também sai", G.abrirJson(enc(`{"${barra}u0069mage":"${cru}"}`), [["image"]]).dados.image, "00000000");
t("BOM no começo", G.abrirJson(juntar([0xef, 0xbb, 0xbf], enc(`{"image":"${cru}","a":"é"}`)), [["image"]]).dados, { image: "00000000", a: "é" });
t("image que não é texto fica como veio", G.abrirJson(enc(`{"image":null}`), [["image"]]).dados, { image: null });
const foundry = G.abrirJson(enc(JSON.stringify({ img: "mapa.jpg", background: { src: cru }, walls: [] })), [["img"], ["background", "src"]]);
t("Foundry: os dois caminhos, e o nome do arquivo à parte continua legível",
  [foundry.dados.img, foundry.dados.background.src, new TextDecoder().decode(foundry.trechos[0])], ["00000000", "00000001", "mapa.jpg"]);
const pacoteCru = {
  formato: "grimorio-cena", versao: 1, cenas: [],
  midia: [{ sha256: SHA("a"), tipo: "image/png", largura: 300, altura: 200, dados: cru },
    { sha256: SHA("b"), tipo: "image/png", largura: 300, altura: 200, dados: b64(png(300, 200)) }],
};
const aberto = G.abrirJson(enc(JSON.stringify(pacoteCru)), [["midia", "*", "dados"]]);
const envelope = PA.lerPacote(aberto.dados);
t("o marcador passa pelo lerPacote de C-10", [envelope.ok, envelope.pacote.midia.map((x) => x.dados)], [true, ["00000000", "00000001"]]);
t("e leva de volta ao trecho certo", new TextDecoder().decode(aberto.trechos[Number(envelope.pacote.midia[0].dados)]), cru);
t("JSON cortado é recusado", aviso(G.abrirJson(enc(`{"image":"abc`), [["image"]])), A.ARQUIVO_INVALIDO);
t("JSON quebrado é recusado", aviso(G.abrirJson(enc(`{"a":}`), [["image"]])), A.ARQUIVO_INVALIDO);
t("aninhamento sem fim é recusado", aviso(G.abrirJson(enc("[".repeat(5000)), [["image"]])), A.ARQUIVO_INVALIDO);

/* ============================================================ */
/* CADA TETO                                                     */
/* ============================================================ */

const arq = (size) => ({ size });
t("arquivo no teto", G.conferirArquivos([arq(150 * MB)]).ok, true);
t("arquivo um byte acima", G.conferirArquivos([arq(10), arq(150 * MB + 1)]), { ok: false, aviso: A.ARQUIVO_GRANDE, indice: 1 });
t("soma no teto", G.conferirArquivos([arq(150 * MB), arq(150 * MB)]), { ok: true, bytes: 300 * MB });
t("soma um byte acima", aviso(G.conferirArquivos([arq(150 * MB), arq(150 * MB), arq(1)])), A.IMPORTACAO_GRANDE);
t("arquivo sem tamanho é recusado", aviso(G.conferirArquivos([{}])), A.ARQUIVO_GRANDE);

/* JSON sem a imagem: o corpo acima do teto é inválido de propósito. Recusar por tamanho prova que
   nem se chegou ao parse. */
const corpo = (n, fim) => {
  const b = new Uint8Array(n).fill(32);
  b.set(enc(`{"image":"${cru}"`), 0);
  b.set(enc(fim), n - fim.length);
  return b;
};
t("JSON no teto, sem contar a imagem", G.abrirJson(corpo(LIM.jsonSemImagemBytes + cru.length, "}"), [["image"]]).jsonBytes, LIM.jsonSemImagemBytes);
t("JSON um byte acima recusa antes do parse", aviso(G.abrirJson(corpo(LIM.jsonSemImagemBytes + cru.length + 1, "]"), [["image"]])), A.ARQUIVO_GRANDE);

const grande = (bytes, comeco) => {
  const simbolos = Math.ceil((bytes * 4) / 3);
  const trecho = new Uint8Array(Math.ceil(simbolos / 4) * 4).fill(65);
  trecho.fill(61, simbolos);
  trecho.set(enc(comeco), 0);
  return trecho;
};
const cabeca = b64(png(100, 100, 2)).slice(0, 56);
t("imagem de 50 MB exatos passa", ficha(G.inspecionarBase64(grande(50 * MB, cabeca))), ["image/png", 100, 100, 50 * MB]);
t("um byte acima recusa", aviso(G.inspecionarBase64(grande(50 * MB + 1, cabeca))), A.IMAGEM_GRANDE);
t("e recusa antes de ler o cabeçalho", aviso(G.inspecionarBase64(grande(50 * MB + 1, "AAAA"))), A.IMAGEM_GRANDE);
t("arquivo de imagem acima de 50 MB não é nem lido",
  aviso(await G.inspecionarImagem({ size: 50 * MB + 1, slice: () => { throw new Error("leu"); } })), A.IMAGEM_GRANDE);

const dim = async (l, a) => aviso(await G.inspecionarImagem(png(l, a)));
t("67 MP exatos (8192 x 8192)", await dim(8192, 8192), "ok");
t("um pixel de coluna acima", await dim(8193, 8192), A.IMAGEM_GRANDE);
t("lado de 16.384", await dim(16384, 100), "ok");
t("lado de 16.385", await dim(16385, 1), A.IMAGEM_GRANDE);
t("altura de 16.385", await dim(1, 16385), A.IMAGEM_GRANDE);

const sem = { paredes: 0, portais: 0, luzes: 0 };
for (const [chave, teto] of [["paredes", 20_000], ["portais", 2_000], ["luzes", 500]]) {
  const o = G.criarOrcamento();
  t(`${chave}: o teto em dois arquivos passa`, [
    o.somar({ imagens: [], elementos: { ...sem, [chave]: teto - 1 } }),
    o.somar({ imagens: [], elementos: { ...sem, [chave]: 1 } }),
  ], [null, null]);
  t(`${chave}: um a mais no lote recusa`, o.somar({ imagens: [], elementos: { ...sem, [chave]: 1 } }), A.ELEMENTOS_DEMAIS);
}
const quatro = Array.from({ length: 4 }, () => ({ largura: 10_000, altura: 5_000 }));
const orcamento = G.criarOrcamento();
t("200 MP no lote passam", orcamento.somar({ imagens: quatro, elementos: sem }), null);
t("um pixel a mais recusa o lote", orcamento.somar({ imagens: [{ largura: 1, altura: 1 }], elementos: sem }), A.IMPORTACAO_GRANDE);
const estoura = (v) => { try { G.criarOrcamento().somar(v); return false; } catch { return true; } };
t("esquecer as imagens ou os elementos é erro, não passa calado", [estoura({ elementos: sem }), estoura({ imagens: [] })], [true, true]);

const parede = (id) => ({ id, a: [0, 0], b: [1, 0] });
const cenaCom = (n) => ({ pisos: [{ paredes: Array.from({ length: n }, (_, i) => parede(`p${i}`)), portas: [parede("d")], luzes: [] }, { paredes: [parede("q")] }] });
t("elementos somados em todos os pisos e cenas", G.elementosDasCenas([cenaCom(3), cenaCom(2)]), { paredes: 7, portais: 2, luzes: 0 });

/* ============================================================ */
/* PACOTE                                                        */
/* ============================================================ */

const dados = randomBytes(3 * MB);
const gz = gzipSync(dados);
const bom = await G.descomprimirPacote(new Blob([gz]));
t("o gzip volta igual", [bom.ok, Buffer.compare(Buffer.from(bom.bytes), dados)], [true, 0]);
t("teto exato passa", (await G.descomprimirPacote(new Blob([gz]), { teto: 3 * MB })).ok, true);
t("um byte acima aborta", aviso(await G.descomprimirPacote(new Blob([gz]), { teto: 3 * MB - 1 })), A.PACOTE_GRANDE);
t("arquivo que não é gzip é recusado", aviso(await G.descomprimirPacote(new Blob([enc("{}")]))), A.ARQUIVO_INVALIDO);

/* O Node não segura a fonte do `DecompressionStream` (o Chrome segura), então a parada é provada
   com um descompressor de mentira, que respeita a pressão de volta e dobra o que recebe. */
let entregues = 0;
let cancelada = false;
let maiorFatia = 0;
const PEDACO = 200 * 1024;
const fonteContada = new ReadableStream({
  pull(c) { if (entregues === 100) c.close(); else { entregues++; c.enqueue(new Uint8Array(PEDACO)); } },
  cancel() { cancelada = true; },
}, { highWaterMark: 0 });
const dobrar = () => new TransformStream({
  transform(v, c) { maiorFatia = Math.max(maiorFatia, v.byteLength); c.enqueue(new Uint8Array(v.byteLength * 2)); },
});
t("abortado no começo", aviso(await G.descomprimirPacote(fonteContada, { teto: MB, descompressor: dobrar })), A.PACOTE_GRANDE);
t("a entrada vai em fatias de 4 KB", maiorFatia, 4096);
t("a fonte para de ser lida e é cancelada", [entregues < 10, cancelada], [true, true]);

/* O teto de verdade: 400 MB mais 1 MB de zeros, em menos de 1 MB de gzip. */
const um = new Uint8Array(MB);
let faltam = 401;
const zeros = new ReadableStream({ pull(c) { if (faltam-- === 0) c.close(); else c.enqueue(um); } });
const bomba = await new Response(zeros.pipeThrough(new CompressionStream("gzip"))).blob();
t("a bomba de 401 MB cabe no teto do arquivo", G.conferirArquivos([bomba]).ok, true);
t("e aborta ao passar de 400 MB", await G.descomprimirPacote(bomba), { ok: false, aviso: A.PACOTE_GRANDE });

/* ============================================================ */
/* DADO CRÍTICO                                                  */
/* ============================================================ */

const boa = { ok: true, largura: 300, altura: 200 };
const critico = (extra) => G.conferirDadosCriticos({ imagem: boa, versaoFormato: 0.3, celulaPx: 256, ...extra });
t("tudo certo", critico({}), { ok: true });
t("versão em texto", critico({ versaoFormato: "0.2" }), { ok: true });
for (const [nome, v] of [["ausente", undefined], ["nula", null], ["zero", 0], ["texto zero", "0.0"], ["palavra", "nova"], ["NaN", NaN]]) {
  t(`versão ${nome} recusa`, aviso(critico({ versaoFormato: v })), A.VERSAO_NAO_SUPORTADA);
}
t("imagem solta não tem versão", G.conferirDadosCriticos({ imagem: boa, semVersao: true, celulaPx: 70 }), { ok: true });
t("sem imagem recusa", aviso(critico({ imagem: undefined })), A.IMAGEM_INVALIDA);
t("o aviso da imagem sobe", aviso(critico({ imagem: { ok: false, aviso: A.IMAGEM_GRANDE } })), A.IMAGEM_GRANDE);
t("dimensão que confere", critico({ dimensaoDeclarada: { largura: 300, altura: 200 } }), { ok: true });
t("dimensão trocada recusa", aviso(critico({ dimensaoDeclarada: { largura: 200, altura: 300 } })), A.DIMENSAO_NAO_CONFERE);
t("dimensão declarada e nula recusa", aviso(critico({ dimensaoDeclarada: null })), A.DIMENSAO_NAO_CONFERE);
for (const [nome, v] of [["ausente", undefined], ["zero", 0], ["negativa", -1], ["infinita", Infinity], ["em texto", "70"]]) {
  t(`escala ${nome} abre a calibração`, critico({ celulaPx: v }), { ok: false, aviso: null, calibrar: true });
}

/* ============================================================ */
/* O LOTE INTEIRO                                                */
/* ============================================================ */

let inspecionados = [];
const leitor = (itens) => async (arquivo, i) => { inspecionados.push(i); return itens[i]; };
const item = (extra) => ({ ok: true, imagens: [{ largura: 8192, altura: 8192 }], elementos: sem, ...extra });

const volume = await G.conferirLote([arq(150 * MB), arq(150 * MB), arq(1)], leitor([item(), item(), item()]));
t("volume acima: nenhum arquivo é lido", [aviso(volume), inspecionados], [A.IMPORTACAO_GRANDE, []]);
inspecionados = [];
const dois = await G.conferirLote([arq(1), arq(2)], leitor([item(), item()]));
t("duas imagens de 67 MP cabem", [dois.ok, dois.itens.length, dois.total], [true, 2, { pixels: 134217728, paredes: 0, portais: 0, luzes: 0, bytes: 3 }]);
inspecionados = [];
const tres = await G.conferirLote([arq(1), arq(1), arq(1), arq(1)], leitor([item(), item(), item(), item()]));
t("a terceira passa de 200 MP: recusa o lote e para", [aviso(tres), tres.indice, inspecionados, "itens" in tres], [A.IMPORTACAO_GRANDE, 2, [0, 1, 2], false]);
inspecionados = [];
const ruim = await G.conferirLote([arq(1), arq(1), arq(1)], leitor([item(), { ok: false, aviso: A.IMAGEM_INVALIDA }, item()]));
t("um arquivo recusado derruba o lote", [aviso(ruim), ruim.indice, inspecionados], [A.IMAGEM_INVALIDA, 1, [0, 1]]);
t("recusa sem aviso do leitor ganha um", aviso(await G.conferirLote([arq(1)], async () => null)), A.ARQUIVO_INVALIDO);

/* ============================================================ */
/* UMA IMAGEM POR VEZ                                            */
/* ============================================================ */

const passos = [];
let vivas = 0;
let maximo = 0;
const decodificar = async (blob) => {
  const n = (await G.inspecionarImagem(blob)).largura;
  vivas++;
  maximo = Math.max(maximo, vivas);
  passos.push(`decodifica ${n}`);
  return { width: n, height: 10, close() { vivas--; passos.push(`libera ${n}`); } };
};
const fila = G.criarFilaDeImagens(decodificar);
const espera = () => new Promise((r) => setTimeout(r, 5));
const varias = await Promise.all([1, 2, 3].map((n) => fila(new Blob([png(n, 10)]), async (img) => { await espera(); return img.width; })));
t("três pedidos juntos, uma imagem viva por vez", [maximo, vivas, varias.map((r) => r.valor)], [1, 0, [1, 2, 3]]);
t("a anterior é liberada antes da próxima", passos, ["decodifica 1", "libera 1", "decodifica 2", "libera 2", "decodifica 3", "libera 3"]);
passos.length = 0;
const [erro, depois] = await Promise.allSettled([
  fila(new Blob([png(4, 10)]), () => { throw new Error("falhou no uso"); }),
  fila(new Blob([png(5, 10)]), () => "segue"),
]);
t("erro no uso sobe, libera e não trava a fila", [erro.reason?.message, depois.value, passos], ["falhou no uso", { ok: true, valor: "segue" }, ["decodifica 4", "libera 4", "decodifica 5", "libera 5"]]);
passos.length = 0;
t("imagem grande demais não é decodificada", [aviso(await fila(new Blob([png(20000, 10)]), () => 1)), passos], [A.IMAGEM_GRANDE, []]);
const mentirosa = G.criarFilaDeImagens(async () => ({ width: 9000, height: 9000, close() { passos.push("liberou"); } }));
t("decodificado diferente do cabeçalho recusa e libera", [aviso(await mentirosa(new Blob([png(10, 10)]), () => { throw new Error("usou"); })), passos], [A.DIMENSAO_NAO_CONFERE, ["liberou"]]);
const quebrada = G.criarFilaDeImagens(async () => { throw new Error("corrompida"); });
t("corrompida vira Imagem Inválida", aviso(await quebrada(new Blob([png(10, 10)]), () => 1)), A.IMAGEM_INVALIDA);

t("cópia para a Sala: 8192 vira 4096", G.medidaDaCopiaParaSala(8192, 8192), { largura: 4096, altura: 4096 });
t("cópia para a Sala: o lado manda", G.medidaDaCopiaParaSala(16384, 4096), { largura: 4096, altura: 1024 });
t("cópia para a Sala: imagem pequena não cresce", G.medidaDaCopiaParaSala(800, 600), { largura: 800, altura: 600 });

/* ============================================================ */
/* NENHUMA CENA PARCIAL                                          */
/* ============================================================ */

function deposito({ midias = [], cenas = [], falhar = () => null } = {}) {
  const midia = new Set(midias);
  const cena = new Map(cenas.map((c) => [c.id, c]));
  const escritas = [];
  const passar = (verbo, id) => {
    const r = falhar(verbo, id);
    if (r === "lancar") throw new Error("cota");
    if (r !== null && r !== undefined) return r;
    escritas.push(`${verbo} ${id.slice(0, 1)}`);
    return undefined;
  };
  return {
    midia, cena, escritas,
    temMidia: async (s) => midia.has(s),
    gravarMidia: async (x) => { const r = passar("midia", x.sha256); if (r === undefined) midia.add(x.sha256); return r; },
    apagarMidia: async (s) => { passar("apagaMidia", s); midia.delete(s); },
    lerCena: async (id) => cena.get(id) ?? null,
    gravarCena: async (c) => { const r = passar("cena", c.id); if (r === undefined) cena.set(c.id, c); return r; },
    apagarCena: async (id) => { passar("apagaCena", id); cena.delete(id); },
  };
}
const cena = (id, sha, extra = {}) => C.normalizarCena({ id, grade: { celulaPx: 100 }, pisos: [{ id: "p", mapas: [{ midia: sha }] }], ...extra });
const plano = { midias: [{ sha256: SHA("a") }, { sha256: SHA("b") }], cenas: [cena("1", SHA("a")), cena("2", SHA("b"))] };
const estado = (d) => [[...d.midia].map((s) => s[0]).sort(), [...d.cena.keys()].sort()];

const certo = deposito();
t("lote certo grava tudo", [(await G.gravarLote(plano, certo)).ok, estado(certo)], [true, [["a", "b"], ["1", "2"]]]);
t("mídia primeiro, cena depois", certo.escritas, ["midia a", "midia b", "cena 1", "cena 2"]);

for (const [nome, falha] of [["lança", "lancar"], ["volta false", false], ["volta ok falso", { ok: false, aviso: "Cena no Limite" }]]) {
  const d = deposito({ falhar: (verbo, id) => (verbo === "cena" && id === "2" ? falha : null) });
  const r = await G.gravarLote(plano, d);
  t(`a segunda cena ${nome}: nada fica`, [r.ok, estado(d), r.sobras], [false, [[], []], []]);
}

const comMiniatura = deposito({ falhar: (verbo) => (verbo === "cena" ? "lancar" : null) });
const gravarSimples = comMiniatura.gravarMidia;
comMiniatura.gravarMidia = async (x) => {
  await gravarSimples(x);
  const miniatura = x.sha256[0] === "a" ? SHA("e") : SHA("f");
  comMiniatura.midia.add(miniatura);
  return { ok: true, criadas: [x.sha256, miniatura] };
};
await G.gravarLote(plano, comMiniatura);
t("a miniatura que o depósito criou também é recolhida", estado(comMiniatura), [[], []]);

const velha = cena("1", SHA("a"), { nome: "Antiga" });
const cheio = deposito({ midias: [SHA("a")], cenas: [velha], falhar: (verbo) => (verbo === "midia" ? "lancar" : null) });
await G.gravarLote(plano, cheio);
t("mídia que falha não toca cena nenhuma, e a que já existia fica", [estado(cheio), cheio.cena.get("1").nome, cheio.escritas.includes("apagaMidia a")], [[["a"], ["1"]], "Antiga", false]);

const troca = deposito({ midias: [SHA("a")], cenas: [velha], falhar: (verbo, id) => (verbo === "cena" && id === "2" ? "lancar" : null) });
await G.gravarLote(plano, troca);
t("a cena substituída volta, e só a mídia nova é recolhida", [estado(troca), troca.cena.get("1").nome], [[["a"], ["1"]], "Antiga"]);

const preso = deposito({ falhar: (verbo, id) => ((verbo === "cena" && id === "2") || verbo === "apagaCena" ? "lancar" : null) });
t("o que não dá para desfazer é listado, e o resto é desfeito", [(await G.gravarLote(plano, preso)).sobras, estado(preso)], [["1"], [[], ["1"]]]);

for (const [nome, segunda, esperado] of [
  ["sem célula abre a calibração", cena("2", SHA("b"), { grade: {} }), { ok: false, aviso: null, calibrar: true, cenaId: "2" }],
  ["acima do teto", cena("2", SHA("b"), { nome: "x".repeat(C.TETO_CENA) }), { ok: false, aviso: C.AVISOS_CENA.LIMITE, cenaId: "2" }],
  ["de versão futura", { ...cena("2", SHA("b")), versao: 2 }, { ok: false, aviso: A.VERSAO_NAO_SUPORTADA }],
  ["sem a imagem dela", cena("2", SHA("c")), { ok: false, aviso: A.IMAGEM_INVALIDA, cenaId: "2" }],
]) {
  const d = deposito();
  const r = await G.gravarLote({ ...plano, cenas: [plano.cenas[0], segunda] }, d);
  t(`cena ${nome}: recusa antes da primeira gravação`, [r, d.escritas], [esperado, []]);
}

/* ============================================================ */
/* EXPORTAR                                                      */
/* ============================================================ */

const midia = (largura, altura, bytes = 1000) => ({ largura, altura, bytes });
const exportar = (extra) => aviso(G.conferirExportacao({ midias: [midia(100, 100)], cenas: [cenaCom(1)], jsonBytes: 100, descomprimidoBytes: 2000, ...extra }));
t("exportação dentro dos tetos", exportar({}), "ok");
t("imagem de 50 MB e um byte", exportar({ midias: [midia(10, 10, 50 * MB + 1)] }), A.IMAGEM_GRANDE);
t("imagem de lado grande", exportar({ midias: [midia(16385, 1)] }), A.IMAGEM_GRANDE);
t("lote de pixels", exportar({ midias: [midia(8192, 8192), midia(8192, 8192), midia(8192, 8192)] }), A.IMPORTACAO_GRANDE);
t("paredes demais", exportar({ cenas: [cenaCom(20_000)] }), A.ELEMENTOS_DEMAIS);
t("JSON sem as imagens", exportar({ jsonBytes: 20 * MB + 1 }), A.ARQUIVO_GRANDE);
t("descomprimido", exportar({ descomprimidoBytes: 400 * MB + 1 }), A.PACOTE_GRANDE);
t("sem a medida não passa", exportar({ descomprimidoBytes: undefined }), A.PACOTE_GRANDE);

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

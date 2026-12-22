/** T-26. UVTT, Grimório, UVTT e Grimório, UVTT, Grimório, com o leitor de T-20 de verdade e a tolerância de 0,01 célula. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { register } from "node:module";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
await import("../src/systems/afty/afty-derive.js");
const { normalizarCena, TIPO_PAREDE } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");
const { AVISOS_IMPORTACAO: I, MB } = await import("../src/systems/afty/encontros/vtt/contrato-limites.js");
const { lerLoteUvtt } = await import("../src/systems/afty/encontros/vtt/importar/uvtt.js");
const { sha256De } = await import("../src/systems/afty/encontros/vtt/midia.js");
const { AVISOS_DO_PACOTE_VTT: P } = await import("../src/systems/afty/encontros/vtt/pacote.js");
const {
  AVISOS_EXPORTACAO_UVTT: E, FORA_DO_UVTT: F, exportarUvtt, podeExportarUvtt,
} = await import("../src/systems/afty/encontros/vtt/exportar/uvtt.js");

let ok = 0;
const bad = [];
function t(nome, atual, esperado) {
  try {
    assert.deepEqual(atual, esperado, nome);
    ok++;
  } catch (erro) {
    bad.push(erro.message);
  }
}

/* ------------------------------------------------------------ imagens e depósito */

/* Só o cabeçalho: nada aqui decodifica pixels. */
function png(largura, altura, sobra = 0) {
  const b = Buffer.alloc(45 + sobra);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  b.writeUInt32BE(13, 8);
  b.write("IHDR", 12);
  b.writeUInt32BE(largura, 16);
  b.writeUInt32BE(altura, 20);
  b.write("IDAT", 37);
  return new Blob([b], { type: "image/png" });
}

const estoque = new Map();
const deposito = { original: async (sha) => estoque.get(sha) ?? null };
async function guardar(blob) {
  const sha = await sha256De(blob);
  estoque.set(sha, blob);
  return sha;
}

const convertidos = [];
/* No Node não há canvas: o converter de teste devolve um PNG do mesmo tamanho. */
const converter = async (_, medida) => {
  convertidos.push(medida);
  return png(medida.largura, medida.altura);
};

const exportar = (cena, opcoes = {}) => exportarUvtt(cena, { deposito, converter, ...opcoes });
const jsonDe = async (arquivo) => JSON.parse(await arquivo.blob.text());

async function importar(arquivos) {
  const lido = await lerLoteUvtt(arquivos);
  assert.equal(lido.ok, true, `o importador recusou: ${lido.aviso}`);
  for (const m of lido.midias) estoque.set(m.sha256, m.blob);
  return lido;
}

/* ------------------------------------------------------------ comparação em células */

function corDe(texto) {
  const rgba = /^ffRGBA\((.*)\)$/i.exec(texto);
  if (rgba) {
    const [r, g, b, a] = rgba[1].split(",").map(Number);
    return { rgb: [r, g, b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join(""), alfa: a };
  }
  const hex = texto.replace("#", "").toLowerCase();
  return { rgb: hex.slice(-6), alfa: hex.length === 8 ? parseInt(hex.slice(0, 2), 16) / 255 : 1 };
}

/* Tudo relativo a `map_origin`, que é o canto da imagem. */
function emCelulas(d) {
  const o = d.resolution.map_origin;
  const p = ({ x, y }) => [x - o.x, y - o.y];
  const segmentos = (linhas = []) => linhas.flatMap((l) => l.slice(1).map((b, i) => [...p(l[i]), ...p(b)]));
  return {
    paredes: segmentos(d.line_of_sight),
    objetos: segmentos(d.objects_line_of_sight),
    portas: d.portals.map((x) => [...p(x.bounds[0]), ...p(x.bounds[1]), x.closed ? 1 : 0]),
    luzes: d.lights.map((l) => {
      const { rgb, alfa } = corDe(l.color);
      return [...p(l.position), l.range, l.intensity * alfa, l.shadows ? 1 : 0, parseInt(rgb, 16)];
    }),
  };
}

/* Os dois conjuntos casam um a um, cada número a 0,01. A ordem das listas não conta. */
function casam(a, b) {
  const livres = [...b];
  return a.length === b.length && a.every((item) => {
    const i = livres.findIndex((outro) => outro.length === item.length && outro.every((v, k) => Math.abs(v - item[k]) <= 0.01));
    if (i !== -1) livres.splice(i, 1);
    return i !== -1;
  });
}

function preserva(nome, a, b) {
  const [ca, cb] = [emCelulas(a), emCelulas(b)];
  for (const lista of ["paredes", "objetos", "portas", "luzes"]) {
    t(`${nome}: ${lista} a 0,01 célula`, casam(ca[lista], cb[lista]), true);
  }
}

/* ------------------------------------------------------------ UVTT, Grimório, UVTT */

const fixture = async (nome) => JSON.parse(await readFile(new URL(`./fixtures/uvtt/${nome}`, import.meta.url), "utf8"));
const arquivo = (dados, nome) => new File([JSON.stringify(dados)], nome);

for (const [origem, nome, versao, portasSoltas] of [
  ["dungeondraft.dd2vtt", "Dungeondraft", { format: 0.3 }, [false, true]],
  // A janela do Dungeon Alchemist vira parede na cena, e parede não guarda `freestanding`.
  ["dungeon-alchemist.dd2vtt", "Dungeon Alchemist", { version: "0.2" }, [false, false]],
]) {
  const a = await fixture(origem);
  const lido = await importar([arquivo(a, origem)]);
  const saida = await exportar(lido.cenas[0]);
  t(`${nome}: exporta`, [saida.ok, saida.aviso, saida.arquivos?.map((x) => x.nome)], [true, undefined, [`${origem.split(".")[0]}.dd2vtt`]]);
  const b = await jsonDe(saida.arquivos[0]);
  preserva(nome, a, b);
  t(`${nome}: freestanding das portas`, b.portals.map((x) => x.freestanding), portasSoltas);
  t(`${nome}: mantém a chave de versão do arquivo de origem`, Object.fromEntries(Object.entries(b).slice(0, 1)), versao);
  t(`${nome}: map_size volta ao do arquivo de origem`, b.resolution.map_size, a.resolution.map_size);
  t(`${nome}: image é a última chave`, Object.keys(b).at(-1), "image");
  t(`${nome}: aviso de leitor`, saida.avisos, [E.VARIA_POR_LEITOR]);
  t(`${nome}: nada ficou de fora`, saida.foraDoArquivo, []);

  const de_novo = await importar([saida.arquivos[0].blob]);
  t(`${nome}: a reimportação mantém o produtor`, de_novo.cenas[0].origem.produtor, nome);
  const terceira = await exportar(de_novo.cenas[0]);
  preserva(`${nome}, segunda volta`, b, await jsonDe(terceira.arquivos[0]));
  t(`${nome}: a segunda volta mantém map_size`, (await jsonDe(terceira.arquivos[0])).resolution.map_size, a.resolution.map_size);
}
t("só o JPEG passou pelo converter, e o PNG feito dele não volta a passar", convertidos, [{ largura: 113, altura: 79 }]);

/* ------------------------------------------------------------ Grimório, UVTT, Grimório */

const midiaA = await guardar(png(984, 700));
const midiaB = await guardar(png(500, 400));
const luz = (id, extra) => ({ id, x: 200, y: 150, raioClaroM: 9, raioPenumbraM: 9, cor: "#336699", intensidade: 0.4, ...extra });
const parede = (id, tipo, x, extra) => ({ id, a: [x, 70], b: [x, 280], tipo, ...extra });
const porta = (id, x, estado, extra) => ({ id, a: [x, 350], b: [x + 70, 350], estado, ...extra });
const completa = normalizarCena({
  id: "cena-teste",
  nome: "Cripta do Teste",
  grade: { celulaPx: 984 / 14, deslocX: 10, metrosPorCelula: 3 },
  ambiente: { luz: "escuridao" },
  pisos: [
    // Fora de ordem de propósito: o sufixo segue a `ordem`.
    {
      id: "cima", nome: "Cima", ordem: 1, alturaM: 3,
      // Imagem ao dobro do tamanho e fora do canto da cena.
      mapas: [{ midia: midiaB, x: 140, y: 70, largura: 1000, altura: 800 }],
      paredes: [{ id: "p", a: [140, 70], b: [700, 70] }],
      luzes: [luz("l", { x: 500, y: 400, bloqueadaPorParede: false })],
    },
    {
      id: "baixo", nome: "Baixo", ordem: 0,
      mapas: [{ midia: midiaA }],
      paredes: [
        parede("parede", "parede", 80), parede("janela", "janela", 150), parede("objeto", "objeto", 220),
        parede("alto", "objetoAlto", 290, { bloqueia: { movimento: false } }),
        parede("terreno", "terreno", 360), parede("invisivel", "invisivel", 430),
      ],
      portas: [
        porta("fechada", 80, "fechada"), porta("aberta", 220, "aberta", { solta: true }),
        porta("trancada", 360, "trancada"), porta("secreta", 500, "fechada", { secreta: true }),
      ],
      luzes: [
        luz("normal", { raioClaroM: 3 }), luz("apagada", { ligada: false }), luz("oculta", { escondida: true }), luz("presa", { presaA: "combatente" }),
      ],
      regioes: [{ id: "r", forma: { tipo: "retangulo", pontos: [[0, 0], [70, 70]] }, comportamento: "terrenoDificil" }],
      nevoa: { ligada: true, passos: [] },
    },
  ],
  desenhos: [{ id: "d", pontos: [[10, 10], [20, 20]] }],
  notas: [{ id: "n", x: 10, y: 10, titulo: "Segredo", texto: "Só do Mestre" }],
});
const antes = JSON.stringify(completa);
const chave = { tokens: { c1: { cenaId: "cena-teste", piso: "baixo", x: 1, y: 1 } }, avulsos: [] };
const saida = await exportar(completa, { vtt: chave });
t("um arquivo por piso, com sufixo pela ordem", saida.arquivos?.map((x) => [x.nome, x.piso.id]), [
  ["cripta-do-teste_00.dd2vtt", "baixo"], ["cripta-do-teste_01.dd2vtt", "cima"],
]);
t("a cena de entrada não muda", JSON.stringify(completa), antes);
t("aviso de leitor", saida.avisos, [E.VARIA_POR_LEITOR]);
t("a lista do que ficou de fora", saida.foraDoArquivo, Object.values(F));

const [u0, u1] = await Promise.all(saida.arquivos.map(jsonDe));
t("cena nova sai como format 0.3", [u0.format, u0.version], [0.3, undefined]);
t("parede e porta secreta em line_of_sight, objetos à parte", [u0.line_of_sight.length, u0.objects_line_of_sight.length], [2, 2]);
t("fechada, aberta, trancada e janela em portals", u0.portals.map((x) => [x.closed, x.freestanding]), [
  [false, false], [true, false], [false, true], [true, false],
]);
t("apagada e presa não vão, e o alcance é o de fora em células", u0.lights.map((l) => [l.range, l.color, l.intensity, l.shadows]), [
  [3, "ff336699", 0.4, true],
]);
const c = completa.grade.celulaPx;
t("a origem leva o deslocamento da grade", u0.resolution.map_origin, { x: Number((-10 / (984 / 14)).toFixed(6)), y: 0 });
t("lado que fecha em células sai inteiro e o outro sai exato", [u0.resolution.map_size.x, u0.resolution.map_size.y === 700 / c], [14, true]);
t("pixels por célula é o da imagem, não o da cena esticada", u1.resolution.pixels_per_grid, Number((500 / (1000 / c)).toFixed(6)));
t("o ambiente escuro sai escuro", u0.environment, { baked_lighting: false, ambient_light: "ff000000" });

const volta = await importar(saida.arquivos.map((x) => x.blob));
const origemEsperada = ((-u0.resolution.map_origin.x % 1 + 1) % 1) * (984 / 14);
t("a ida e volta conserva o deslocamento da grade", Math.abs(volta.cenas[0].grade.deslocX - origemEsperada) <= 0.01, true);
const [v0, v1] = volta.cenas.map((x) => x.pisos[0]);
/* Parede da cena original em px da imagem: descontado o canto do mapa e desfeito o esticamento. */
const naImagem = (p, mapa, largura) => [(p.a[0] - mapa.x) * largura, (p.a[1] - mapa.y) * largura,
  (p.b[0] - mapa.x) * largura, (p.b[1] - mapa.y) * largura];
const celulaDe = (i) => volta.cenas[i].grade.celulaPx;
const emCelulaDe = (i, lista) => lista.map((nums) => nums.map((v) => v / celulaDe(i)));
const pontas = (lista) => lista.map((p) => [...p.a, ...p.b]);
const doTipo = (piso, tipo) => pontas(piso.paredes.filter((p) => p.tipo === tipo));
const original = completa.pisos.find((p) => p.id === "baixo");
const esperadas = (ids, lista = original.paredes) => ids.map((id) => naImagem(lista.find((p) => p.id === id), { x: 0, y: 0 }, 1));
t("paredes voltam no mesmo lugar, a secreta como parede", casam(
  emCelulaDe(0, [...esperadas(["parede"]), ...esperadas(["secreta"], original.portas)]),
  emCelulaDe(0, doTipo(v0, TIPO_PAREDE.PAREDE)),
), true);
t("objeto e objeto alto voltam como Objeto Alto", casam(
  emCelulaDe(0, esperadas(["objeto", "alto"])), emCelulaDe(0, doTipo(v0, TIPO_PAREDE.OBJETO_ALTO)),
), true);
const janelaDaPrevia = volta.previas[0].escolhas.portais.find((x) => Math.abs(x.janela.a[0] - 150) < 1);
t("a janela volta como portal com as duas escolhas na prévia", !!janelaDaPrevia, true);
t("portas voltam no mesmo lugar e com o mesmo estado, a trancada como fechada", v0.portas.map((p) => [p.estado, p.solta]).sort(), [
  ["aberta", false], ["aberta", true], ["fechada", false], ["fechada", false],
]);
t("o segundo piso volta a 0,01 célula", casam(
  emCelulaDe(1, [naImagem(completa.pisos.find((p) => p.id === "cima").paredes[0], { x: 140, y: 70 }, 0.5)]),
  emCelulaDe(1, pontas(v1.paredes)),
), true);
t("o alcance da luz volta nas mesmas células", [v0.luzes[0].raioPenumbraM / 1.5, v1.luzes[0].raioPenumbraM / 1.5], [3, 3]);
t("o ambiente volta", volta.cenas.map((x) => x.ambiente.luz), ["escuridao", "escuridao"]);
const segunda = await Promise.all(volta.cenas.map((x) => exportar(x)));
preserva("Grimório, piso de baixo", u0, await jsonDe(segunda[0].arquivos[0]));
preserva("Grimório, piso de cima", u1, await jsonDe(segunda[1].arquivos[0]));

const simples = (extra = {}) => normalizarCena({
  id: "simples", nome: "Sala", grade: { celulaPx: c },
  pisos: [{ id: "p1", mapas: [{ midia: midiaA }], paredes: [{ id: "w", a: [70, 70], b: [350, 70] }], ...extra.piso }],
  ...extra.cena,
});
const lisa = await exportar(simples());
t("cena só com parede não avisa nada", [lisa.ok, lisa.avisos, lisa.foraDoArquivo, lisa.arquivos?.[0].nome], [true, [], [], "sala.dd2vtt"]);
const baseLisa = await lisa.arquivos[0].blob.arrayBuffer();
const comoPisos = await importar([1, 0].map((n) => new File([baseLisa], `Sala_0${n}.dd2vtt`)));
t("UVTT do mesmo mapa agrupa os pisos numerados na ordem e avisa sobre as passagens", [
  comoPisos.cenas.length, comoPisos.cenas[0].pisos.map((p) => p.nome),
  comoPisos.previas[0].avisos.includes("Passagens Entre Pisos Não Vieram"),
], [1, ["Piso 1", "Piso 2"], true]);
for (const [nome, ambiente] of [
  ["penumbra com cor", { luz: "penumbra", cor: "#604020" }],
  ["plena sem cor", { luz: "plena" }],
  ["plena com cor escura, luz pintada", { luz: "plena", cor: "#202020" }],
]) {
  const dados = await jsonDe((await exportar(simples({ cena: { ambiente } }))).arquivos[0]);
  const lido = await importar([arquivo(dados, "Ambiente.dd2vtt")]);
  t(`ambiente ${nome}`, [lido.cenas[0].ambiente.luz, lido.cenas[0].ambiente.cor], [ambiente.luz, ambiente.cor ?? "#ffffff"]);
}

/* ------------------------------------------------------------ recusas */

const recusaDe = async (cena, opcoes) => {
  const r = await exportar(cena, opcoes);
  return r.ok ? "ok" : r.aviso;
};
const comImagem = async (blob) => simples({ piso: { mapas: [{ midia: await guardar(blob) }] } });

for (const tipo of ["hexColunas", "hexLinhas", "livre"]) {
  const hex = simples({ cena: { grade: { celulaPx: c, tipo } } });
  t(`grade ${tipo}: Indisponível`, [podeExportarUvtt(hex), await recusaDe(hex)], [false, E.INDISPONIVEL]);
}
t("grade quadrada pode exportar", podeExportarUvtt(simples()), true);
const semEscala = await exportar(simples({ cena: { grade: {} } }));
t("sem calibração pede calibrar", [semEscala.ok, semEscala.calibrar], [false, true]);
t("versão de cena mais nova", await recusaDe({ ...simples(), versao: 2 }), I.VERSAO_NAO_SUPORTADA);
t("cena ilegível", await recusaDe(null), I.ARQUIVO_INVALIDO);
t("cena no limite", await recusaDe(simples({ cena: { nome: "a".repeat(1_200_000) } })), "Cena no Limite");
t("cena sem piso", await recusaDe(simples({ cena: { pisos: [] } })), E.SEM_IMAGEM);
const semMapa = await exportar(simples({ piso: { mapas: [] } }));
t("piso sem imagem diz qual", [semMapa.aviso, semMapa.piso], [E.SEM_IMAGEM, "p1"]);
t("duas imagens no piso", await recusaDe(simples({ piso: { mapas: [{ midia: midiaA }, { midia: midiaB }] } })), E.VARIAS_IMAGENS);
t("mapa girado", await recusaDe(simples({ piso: { mapas: [{ midia: midiaA, rotacao: 90 }] } })), E.MAPA_GIRADO);
const ausente = await exportar(simples({ piso: { mapas: [{ midia: "a".repeat(64) }] } }));
t("imagem ausente no aparelho", [ausente.aviso, ausente.faltando], [P.IMAGEM_AUSENTE, ["a".repeat(64)]]);
estoque.set("b".repeat(64), png(984, 700));
t("imagem com outro SHA-256", await recusaDe(simples({ piso: { mapas: [{ midia: "b".repeat(64) }] } })), I.IMAGEM_INVALIDA);
t("lado acima do teto", await recusaDe(await comImagem(png(16_385, 10))), I.IMAGEM_GRANDE);
t("pixels acima do teto", await recusaDe(await comImagem(png(8193, 8192))), I.IMAGEM_GRANDE);
t("imagem acima de 50 MB", await recusaDe(await comImagem(png(984, 700, 50 * MB))), I.IMAGEM_GRANDE);
const enorme = await guardar(png(8192, 8192));
const tresPisos = simples({ cena: { pisos: [0, 1, 2].map((n) => ({ id: `p${n}`, ordem: n, mapas: [{ midia: enorme }] })) } });
t("pixels somados dos pisos passam o lote", await recusaDe(tresPisos), I.IMPORTACAO_GRANDE);
const luzes = (n) => Array.from({ length: n }, (_, i) => luz(`l${i}`));
const doisPisos = (n) => simples({ cena: { pisos: [0, 1].map((k) => ({ id: `p${k}`, ordem: k, mapas: [{ midia: midiaA }], luzes: luzes(n) })) } });
t("250 luzes por piso cabem", await recusaDe(doisPisos(250)), "ok");
t("251 luzes por piso passam o teto do lote", await recusaDe(doisPisos(251)), I.ELEMENTOS_DEMAIS);
const portas = Array.from({ length: 2001 }, (_, i) => porta(`x${i}`, 80, "fechada"));
t("portais acima do teto", await recusaDe(simples({ piso: { portas } })), I.ELEMENTOS_DEMAIS);

const jpeg = (await importar([arquivo(await fixture("dungeon-alchemist.dd2vtt"), "J.dd2vtt")])).cenas[0];
for (const [nome, falho] of [
  ["que lança", async () => { throw new Error("sem canvas"); }],
  ["sem resultado", async () => null],
  ["que devolve JPEG", async (blob) => blob],
  ["com outro tamanho", async () => png(10, 10)],
]) {
  t(`converter ${nome}`, await recusaDe(jpeg, { converter: falho }), I.IMAGEM_INVALIDA);
}
t("sem converter informado, o padrão pede o navegador e recusa no Node", await recusaDe(jpeg, { converter: undefined }), I.IMAGEM_INVALIDA);

if (bad.length) {
  console.log("FALHAS (" + bad.length + "):");
  for (const falha of bad) console.log(falha);
  process.exitCode = 1;
} else {
  console.log("TODOS OS " + ok + " ASSERTS PASSARAM");
}

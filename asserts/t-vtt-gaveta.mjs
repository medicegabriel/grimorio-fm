/* A gaveta de baixo e o soltar arquivo no mapa (2026-12-28): a conta pura de `vtt/gaveta.js`, o que a gaveta guarda no depósito do
   aparelho, a arte do marcador e as travas de quem escuta o soltar. A Sala é de t-sala-vtt.mjs. */

import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);

const ENC = new URL("../src/systems/afty/encontros/", import.meta.url);
const G = await import(new URL("vtt/gaveta.js", ENC).href);
const M = await import(new URL("vtt/midia.js", ENC).href);
const { criarEncontro, criarMarcador, normalizarEncontro } = await import(new URL("modelo.js", ENC).href);
const { precisaIniciativa } = await import(new URL("vtt/tokens.js", ENC).href);
const texto = (arq) => readFileSync(new URL(arq, ENC), "utf8").replaceAll("\r", "");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};
const nomes = (o) => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, l.map((a) => a.name)]));

/* ---------- os arquivos ---------- */
t("cada arquivo solto vai para o destino dele", nomes(G.separarArquivos([
  { name: "Templo.PNG", type: "image/png" }, { name: "torre.dd2vtt", type: "" }, { name: "cena.uvtt" }, { name: "foundry.json", type: "application/json" },
  { name: "colada", type: "image/webp" }, { name: "filme.gif", type: "image/gif" }, { name: "regras.pdf", type: "application/pdf" },
])), { imagens: ["Templo.PNG", "colada"], mapas: ["torre.dd2vtt", "cena.uvtt", "foundry.json"], recusados: ["filme.gif", "regras.pdf"] });
t("nada solto não quebra", G.separarArquivos(null), { imagens: [], mapas: [], recusados: [] });
t("o nome de tela sai sem extensão, tamanho e traço baixo", ["Templo_do_Sol [32x32].jpg", "ogro.webp", ".png", null].map((n) => G.nomeDoArquivo(n)), ["Templo do Sol", "ogro", "Imagem", "Imagem"]);
t("o peso em MB nunca some", [0, 10, 1.44 * 1048576, 12.6 * 1048576].map(G.textoMB), ["0 MB", "0,1 MB", "1,4 MB", "13 MB"]);
t("a busca ignora acento e caixa", [G.buscarPorNome([{ nome: "Salão" }, { nome: "Torre" }], "SALAO "), G.buscarPorNome([{ nome: "Torre" }], "  ").length], [[{ nome: "Salão" }], 1]);

/* ---------- a calibração ---------- */
const ficha = { largura: 2240, altura: 1400 };
t("o tamanho dito no nome vence", G.casasDaMarca({ largura: 1600, altura: 1200 }, G.marcaInicial({ largura: 1600, altura: 1200 }, "Cripta 32x24.jpg")), "32 x 24");
t("sem nome, a célula comum que divide os dois lados", [G.marcaInicial(ficha).lado, G.casasDaMarca(ficha, G.marcaInicial(ficha))], [140, "16 x 10"]);
t("o tamanho do nome que não bate com a imagem é ignorado", G.marcaInicial(ficha, "mapa 10x10.png").lado, 140);
t("Casas escritas viram a marca, e o que não dá conta não muda nada", ["20", "16 x 10", "", "900"].map((c) => G.marcaDasCasas(ficha, c, { x: 0, y: 0, lado: 140, n: 1 })?.lado ?? null), [112, 140, null, null]);

/* ---------- a troca da imagem ---------- */
const lugar = G.lugarDaImagemNova({ ficha: { largura: 1000, altura: 1000 }, grade: { tipo: "quadrada", celulaPx: 50, deslocX: 10, deslocY: 0 }, gradeDaCena: { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0 }, antiga: { x: 0, y: 0, largura: 900, altura: 900 } });
t("a casa da imagem nova vira a casa da cena, encostada na mesma linha", [lugar.largura, lugar.altura, (lugar.x + 20) % 100 === 0, lugar.y], [2000, 2000, true, 0]);
t("sem grade marcada ela cabe no lugar da antiga, sem esticar", G.lugarDaImagemNova({ ficha: { largura: 400, altura: 200 }, grade: { tipo: "livre", celulaPx: 50 }, gradeDaCena: { tipo: "quadrada", celulaPx: 100 }, antiga: { x: 5, y: 5, largura: 800, altura: 800 } }), { x: 5, y: 5, largura: 800, altura: 400 });
const cena = { largura: 900, altura: 900, miniatura: "velha", pisos: [{ id: "p1", paredes: [1], mapas: [{ midia: "a" }, { midia: "enfeite" }] }] };
const trocada = G.passoDaTrocaDeImagem({ pisoId: "p1", sha256: "b", lugar: { x: 0, y: 0, largura: 2000, altura: 2000 }, miniatura: "nova" })(cena);
t("a troca só mexe na imagem do piso: paredes e enfeites ficam", [trocada.pisos[0].paredes, trocada.pisos[0].mapas.map((m) => m.midia), trocada.largura, trocada.miniatura], [[1], ["b", "enfeite"], 2000, "nova"]);
t("o piso que não existe não muda a cena", G.passoDaTrocaDeImagem({ pisoId: "x", sha256: "b", lugar })(cena) === cena, true);
t("o clique tremido não vira arrasto", [G.comecouAArrastar({ x: 0, y: 0 }, 3, 3), G.comecouAArrastar({ x: 0, y: 0 }, 5, 5)], [false, true]);

/* ---------- a gaveta no depósito do aparelho ---------- */
{
  let relogio = 1_000_000;
  const adaptador = M.adaptadorEmMemoria();
  const deposito = M.criarDepositoDeMidia({
    adaptador, estimar: () => null, referencias: () => new Set(), agora: () => relogio,
    gerar: async (_blob, { largura, altura }) => ({ largura, altura, blocos: [], miniatura: null }),
  });
  const imagem = (s) => new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), s]);
  const [a, b] = [await deposito.guardar(imagem("a"), { largura: 100, altura: 100 }), await deposito.guardar(imagem("b"), { largura: 100, altura: 100 })];
  t("o depósito guardou as duas", [a.ok, b.ok], [true, true]);
  await deposito.porNaGaveta(a.sha256, { tipo: "token", nome: " Serpente " });
  relogio += 10;
  await deposito.porNaGaveta(b.sha256, { tipo: "qualquer", nome: "" });
  t("a gaveta lista da mais nova para a mais velha", (await deposito.daGaveta()).map((x) => [x.sha256, x.tipo, x.nome]), [[b.sha256, "imagem", "Imagem"], [a.sha256, "token", "Serpente"]]);
  await deposito.tirarDaGaveta(b.sha256);
  t("tirar da gaveta não apaga a imagem", [(await deposito.daGaveta()).length, await deposito.tem(b.sha256)], [1, true]);
  relogio += 10 * M.CARENCIA_PADRAO_MS;
  await deposito.recolher();
  t("a limpeza preserva o que está na gaveta e leva o que ninguém usa", [await deposito.tem(a.sha256), await deposito.tem(b.sha256)], [true, false]);
}

/* ---------- o token com arte ---------- */
const SHA = "a".repeat(64);
const m = criarMarcador({ nome: "Serpente", lado: "inimigo", arte: { midia: SHA }, foraDaOrdem: true });
t("o marcador leva a arte, nasce Oculto como todo inimigo e fora da ordem", [m.arte, m.visao, m.flags.foraDaOrdem], [{ midia: SHA }, "oculta", true]);
t("endereço que não é SHA-256 não entra", [{ midia: "https://x.com/a.png" }, "texto", null].map((arte) => criarMarcador({ nome: "X", arte }).arte ?? null), [null, null, null]);
const lido = normalizarEncontro({ ...criarEncontro({ id: "e" }), combatentes: [m, { ...m, id: "z", arte: { midia: "torta" } }] });
t("a arte sobrevive à leitura do Encontro, e a torta sai", lido.combatentes.map((c) => c.arte ?? null), [{ midia: SHA }, null]);
const luta = (flags) => ({ status: "ativo", combatentes: [{ ...m, flags: { ...m.flags, ...flags } }] });
t("com a luta ativa só quem Entra na Ordem pede a iniciativa", [precisaIniciativa(luta({}), m.id), precisaIniciativa(luta({ foraDaOrdem: false }), m.id)], [false, true]);

/* ---------- as travas ---------- */
t("o mapa e a tela sem cena impedem que o arquivo solto tire a pessoa do site", [texto("vtt/telas/MolduraDoMapa.jsx").includes("useSemSairDaPagina();"), texto("telas/EncontroTela.jsx").includes("useSoltarArquivos(")], [true, true]);
const novos = ["vtt/gaveta.js", "vtt/telas/soltar.js", "vtt/telas/GavetaDoMapa.jsx", "vtt/telas/pecas-da-gaveta.jsx", "vtt/telas/CalibrarMapa.jsx", "vtt/telas/usar-miniatura.js", "vtt/telas/gaveta.css", "telas/usar-gaveta.jsx", "telas/ConviteDeMapa.jsx"];
t("nenhum arquivo da gaveta grava no localStorage, sobe por conta própria ou tem travessão", novos.filter((a) => /localStorage|enviarMidia|registrar_midia|\bfetch\(|\u2014/.test(texto(a))), []);
t("no dedo o convite não oferece arquivo", /\{!noToque && <input ref=\{seletor\}/.test(texto("telas/ConviteDeMapa.jsx")), true);

if (bad.length) { console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`); for (const b of bad) console.log("  - " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

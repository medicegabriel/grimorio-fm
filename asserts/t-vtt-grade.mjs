/* A grade do mapa (2026-12-29): o mapa não entra mais colossal (a primeira marca, as linhas desenhadas, a imagem sem grade) e a
   grade de um mapa já na cena se reajusta mudando SÓ a grade. A conta da calibração manual é de t-vtt-calibracao.mjs. */

import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; },
};
await import("../src/systems/afty/afty-derive.js");

const ENC = new URL("../src/systems/afty/encontros/", import.meta.url);
const G = await import(new URL("vtt/gaveta.js", ENC).href);
const I = await import(new URL("vtt/importar/imagem.js", ENC).href);
const C = await import(new URL("vtt/contrato-cena.js", ENC).href);
const { normalizarChaveVtt } = await import(new URL("vtt/contrato-chave.js", ENC).href);
const { tokensDoMapa } = await import(new URL("vtt/tokens.js", ENC).href);
const V = await import("../src/nuvem/sala-vtt.js");
const { manifestoDaImagem } = await import(new URL("vtt/telas/mapas.js", ENC).href);
const texto = (arq) => readFileSync(new URL(arq, ENC), "utf8").replaceAll("\r", "");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};
const casas = (largura, altura, nome) => G.casasDaMarca({ largura, altura }, G.marcaInicial({ largura, altura }, nome));

/* ---------- a primeira marca ---------- */
t("a célula comum que daria um mapa enorme não vale: o lado maior fica entre 30 e 40 casas",
  [casas(8000, 6000), casas(6000, 4000), casas(7000, 7000), casas(12000, 9000)], ["40 x 30", "30 x 20", "35 x 35", "30 x 23"]);
t("imagem sem célula comum fica com 30 casas no lado maior, deitada ou em pé", [casas(1920, 1081), casas(901, 1600)], ["30 x 17", "17 x 30"]);
t("a célula comum de tamanho usual segue valendo", [casas(2240, 1400), casas(4096, 4096)], ["16 x 10", "32 x 32"]);
t("o lado maior nunca passa de 40 casas sem o nome ou a imagem dizerem",
  [[500, 500], [1000, 1000], [3000, 2000], [5000, 5000], [9000, 9000], [16384, 16384]].every(([l, a]) => Number(casas(l, a).split(" ")[0]) <= 40), true);
t("as medidas em px no nome não viram casas (8000x8000 quebrava a marca)",
  [casas(8000, 8000, "Arena 8000x8000.jpg"), casas(4000, 2800, "mapa_4000x2800.png"), Number.isFinite(G.marcaInicial({ largura: 6000, altura: 4000 }, "6000x4000").lado)], ["40 x 40", "40 x 28", true]);
t("o tamanho em casas no nome segue mandando, mesmo grande", casas(8000, 6000, "Salao_80x60.webp"), "80 x 60");
t("com o nome dizendo as casas não há o que procurar na imagem", G.marcasAConferir({ largura: 1600, altura: 1200 }, "Cripta 32x24"), []);
t("procura só as células que dividem os dois lados, da menor para a maior",
  G.marcasAConferir({ largura: 8400, altura: 5600 }).map((m) => [m.lado / m.n, m.n]), [[50, 3], [70, 3], [100, 3], [140, 3], [200, 3]]);

/* ---------- as linhas desenhadas ---------- */
/* Faixas falsas de uma imagem com grade de `passo` px (linhas escuras de 2 px sobre cinza claro). `passo` 0 é imagem lisa. */
const imagemComGrade = (passo) => async (_arquivo, faixas) => faixas.map((f) => {
  const data = new Uint8ClampedArray(f.largura * f.altura * 4);
  for (let y = 0; y < f.altura; y++) {
    for (let x = 0; x < f.largura; x++) {
      const p = f.eixo === "x" ? f.x + x : f.y + y;
      const linha = passo > 0 && (p % passo === 0 || p % passo === passo - 1);
      const i = (y * f.largura + x) * 4;
      data.set(linha ? [20, 20, 20, 255] : [200, 200, 200, 255], i);
    }
  }
  return { ...f, data };
});
const achar = async (ficha, passo) => {
  const m = await I.marcaPelasLinhas({}, ficha, G.marcasAConferir(ficha), { ler: imagemComGrade(passo) });
  return m && Math.round(m.lado / m.n);
};
const grande = { largura: 8400, altura: 5600 };
t("a grade desenhada confirma a célula, mesmo num mapa grande de verdade", [await achar(grande, 70), await achar(grande, 100), await achar(grande, 140)], [70, 100, 140]);
t("a menor célula confirmada vence o dobro dela", await achar({ largura: 4200, altura: 4200 }, 70), 70);
t("imagem sem grade não confirma nada, e a falha de leitura também não",
  [await achar(grande, 0), await I.marcaPelasLinhas({}, grande, G.marcasAConferir(grande), { ler: async () => { throw new Error("x"); } })], [null, null]);

/* ---------- o reajuste ---------- */
const ficha = { largura: 2000, altura: 1000 };
const idaEVolta = (grade, mapa) => {
  const marca = G.marcaDaGrade(ficha, grade, mapa);
  return G.gradeNaCena(I.gradeDaMarca(marca, { metrosPorCelula: grade.metrosPorCelula }), ficha, mapa);
};
const igualAte = (a, b) => ["celulaPx", "deslocX", "deslocY"].every((k) => {
  const d = Math.abs(a[k] - b[k]);
  return Math.min(d, Math.abs(d - b.celulaPx)) < 0.05 || (k === "celulaPx" && d < 0.05);
});
const gradeA = { tipo: "quadrada", celulaPx: 100, deslocX: 30, deslocY: 70, metrosPorCelula: 1.5 };
t("reabrir e aplicar sem mexer devolve a mesma grade", igualAte(idaEVolta(gradeA, { x: 0, y: 0 }), gradeA), true);
t("com a imagem deslocada e esticada na cena também", igualAte(idaEVolta(gradeA, { x: -240, y: 55, largura: 5000, altura: 2500 }), gradeA), true);
t("a célula marcada na imagem vira a célula da cena pela escala dela",
  [G.gradeNaCena({ tipo: "quadrada", celulaPx: 40, deslocX: 10, deslocY: 0, metrosPorCelula: 1.5 }, ficha, { x: 50, y: 20, largura: 4000, altura: 2000 })]
    .map((g) => [g.celulaPx, g.deslocX, g.deslocY]), [[80, 70, 20]]);
t("sem grade ela só diz o tamanho da casa", G.gradeNaCena({ tipo: "livre", celulaPx: 40, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 }, ficha, { x: 7, y: 7 }).deslocX, 0);

const SHA = "a".repeat(64);
const cena = C.normalizarCena({
  id: "c1", versao: C.VERSAO_CENA, nome: "Salão", grade: { celulaPx: 25 }, largura: 2000, altura: 1000,
  pisos: [{
    id: "p1", mapas: [{ midia: SHA }], paredes: [{ id: "w", a: [10, 10], b: [90, 10], tipo: "parede" }],
    nevoa: { ligada: true, passos: [{ modo: "revelar", forma: { tipo: "retangulo", a: [0, 0], b: [500, 500] } }] },
  }],
});
const depois = C.normalizarCena(G.passoDaGrade({ tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0 })(cena));
t("o reajuste muda a grade e mais nada: imagem, paredes, névoa e tamanho ficam",
  [depois.grade.celulaPx, depois.grade.metrosPorCelula, JSON.stringify(depois.pisos) === JSON.stringify(cena.pisos), depois.largura, depois.altura],
  [100, 1.5, true, 2000, 1000]);

const chave = normalizarChaveVtt({ encontroId: "e", cenaAtiva: "c1", tokens: { m1: { cenaId: "c1", piso: "p1", x: 312, y: 488 } } });
const encontro = { combatentes: [{ id: "m1", nome: "Guarda", tipo: "marcador", flags: {} }] };
const noMapa = (c) => tokensDoMapa({ encontro, chave, cena: c, pisoId: "p1" }).map((k) => [k.x, k.y, k.lado * c.grade.celulaPx]);
t("o token fica no lugar e cresce junto com a casa", [noMapa(cena), noMapa(depois)], [[[312, 488, 25]], [[312, 488, 100]]]);

/* ---------- a imagem sem grade num piso vazio ---------- */
t("Usar Sem Grade num piso sem imagem vale a casa escolhida, e não os px da imagem",
  G.lugarDaImagemNova({ ficha: { largura: 8000, altura: 6000 }, grade: { tipo: "livre", celulaPx: 8000 / 30 }, gradeDaCena: { tipo: "quadrada", celulaPx: 100 }, antiga: null }).largura, 3000);

/* ---------- a Sala: reajustar não envia imagem ---------- */
/* Com o manifesto e os blocos registrados, para a troca de imagem (o controle) enviar de verdade e o reajuste poder falhar. */
{
  const S = "00000000-0000-4000-8000-000000000001";
  const OUTRA = "b".repeat(64);
  const manifesto = manifestoDaImagem(2048, 1024);
  const manifestos = async () => ({ [SHA]: manifesto, [OUTRA]: manifesto });
  const rpcs = [];
  const enviados = [];
  const dados = V.materialDaCena(cena, { [SHA]: manifesto }).dados;
  const tabelas = { salas: [{ id: S, epoca_todos: 0 }], sala_cenas: [{ cena_id: "c1", versao: 1, dados }], sala_midia: [0, 1, 2, 3, 8, 9, 10, 11].map((n) => ({ caminho: `${S}/c1/p1/${n}.webp` })) };
  const transporte = {
    async rpc(nome, args) {
      if (nome === "emitir") return {};
      rpcs.push(nome);
      if (nome === "gravar_cena") { tabelas.sala_cenas = [{ cena_id: "c1", versao: args.p_versao + 1, dados: args.p_dados }]; return { versao: args.p_versao + 1 }; }
      return {};
    },
    async ler(tabela) { return (tabelas[tabela] ?? []).map((l) => ({ ...l })); },
    ouvirTabelas: async () => () => {}, ouvirEventos: async () => () => {},
  };
  const relogio = { agora: () => 1_000_000, depois: (fn) => { const id = setImmediate(fn); return () => clearImmediate(id); }, aCada: () => () => {} };
  const mapa = V.criarMapaDaSala({
    salaId: S, encontroId: "enc1", transporte, relogio, papelDe: () => "mestre", aplicarNoVtt: () => ({ ok: false }),
    lista: { ler: () => ({ encontros: [{ id: "enc1", regras: {}, combatentes: [] }] }), ouvir: () => () => {}, atualizar() {} },
    lojaLocal: { lerCena: () => null, flush: async () => ({ ok: true }) },
    deposito: { manifestos, lerBloco: async () => new Blob(["x"]) }, recortar: async () => ({ ok: true, bytes: new Uint8Array(1) }),
    midia: { ligada: () => true, baixar: async () => null, falta: async () => false, enviar: async (x) => { enviados.push(x); return { ok: true }; } },
  });
  const assentar = async () => { await mapa.lojaDeCenas.flush("c1"); for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
  await mapa.pronto;
  await assentar();
  const [antes, jaEnviados] = [rpcs.length, enviados.length];
  const feito = mapa.lojaDeCenas.editar("c1", G.passoDaGrade({ celulaPx: 100 }));
  await assentar();
  t("na Sala o reajuste grava a cena uma vez, com a grade nova",
    [feito.ok, rpcs.slice(antes).filter((n) => n === "gravar_cena").length, tabelas.sala_cenas[0].dados.grade.celulaPx], [true, 1, 100]);
  t("e não envia imagem nem mexe em token ou névoa", [enviados.length - jaEnviados, rpcs.slice(antes).filter((n) => /token|nevoa|midia/.test(n))], [0, []]);
  mapa.lojaDeCenas.editar("c1", G.passoDaTrocaDeImagem({ pisoId: "p1", sha256: OUTRA, lugar: { x: 0, y: 0, largura: 2048, altura: 1024 } }));
  await assentar();
  t("(o controle) trocar a imagem, na mesma montagem, envia os blocos", enviados.length - jaEnviados, 8);
  mapa.desligar();
}

/* ---------- as telas ---------- */
t("toda imagem comum passa pela mesma calibração: o Importar Mapa não pede Pixels por Célula dela",
  [/<CalibrarMapa/.test(texto("vtt/telas/PreviaImportacao.jsx")), /Origem X \(px\)|Importar Imagem/.test(texto("vtt/telas/PreviaImportacao.jsx"))], [true, false]);
t("o reajuste está na gaveta e no trilho", [texto("vtt/telas/GavetaDoMapa.jsx").includes("Ajustar Grade"), texto("telas/EncontroTela.jsx").includes('daCena("mesa-grade", "Ajustar Grade"')], [true, true]);

if (bad.length) { console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`); for (const b of bad) console.log("  - " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

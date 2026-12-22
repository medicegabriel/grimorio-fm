/* Benchmark T-17 com o Worker do build isolado e a cena de referência de T-08.
   node asserts/playwright/vtt-visao-desktop.mjs <dist isolado> <node_modules/playwright> */
import { createServer } from "node:http";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { criarCenaDoBenchmark, tokensDaCena } from "../../prototipos/vtt-render/src/cena.js";

const dist = resolve(process.argv[2]);
const require = createRequire(import.meta.url);
const { chromium } = require(process.argv[3] ? resolve(process.argv[3]) : "playwright");
const assets = resolve(dist, "assets");
const arquivos = new Set(await readdir(assets));
// O build tem dois arquivos visao-worker-*: o pedaço que a tela importa e o Worker que o Encontro abre com
// `new Worker(new URL(...))`. Mede o segundo, achado pela própria chamada, e não pela ordem dos nomes (que muda com o hash).
let nome = null;
for (const n of arquivos) {
  if (!n.endsWith(".js")) continue;
  const achado = /new Worker\(new URL\(`\/assets\/(visao-worker-[^`]+\.js)`/.exec(await readFile(resolve(assets, n), "utf8"));
  if (achado && arquivos.has(achado[1])) { nome = achado[1]; break; }
}
if (!nome) throw new Error("Worker de visão não encontrado no build");
console.error(`Worker medido: ${nome}`);
const servidor = createServer(async (req, res) => {
  const arquivo = req.url?.slice("/assets/".length);
  if (req.url?.startsWith("/assets/") && arquivos.has(arquivo)) {
    res.writeHead(200, { "Content-Type": "text/javascript" }).end(await readFile(resolve(assets, arquivo)));
  } else res.writeHead(200, { "Content-Type": "text/html" }).end("<!doctype html><title>VTT</title>");
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({ channel: "chrome", headless: true });

const nevoa = {
  ligada: true,
  passos: Array.from({ length: 12 }, (_, i) => ({
    modo: i % 4 === 3 ? "cobrir" : "revelar",
    forma: { tipo: "retangulo", pontos: i ? [[512 + 512 * i, 512], [880 + 512 * i, 700]] : [[40, 40], [8140, 8140]] },
  })),
};
const mapas = [
  ["referencia-escuro", false, "escuridao"],
  ["aberto-escuro", true, "escuridao"],
  ["aberto-claro", true, "plena"],
].map(([nomeDoMapa, aberta, luz]) => {
  const cena = criarCenaDoBenchmark(undefined, 4108, { aberta });
  return { nome: nomeDoMapa, cena: { ...cena, ambiente: { ...cena.ambiente, luz }, pisos: [{ ...cena.pisos[0], nevoa }] } };
});

try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${servidor.address().port}/`);
  const resultados = await page.evaluate(async ({ mapas, tokens, nomeDoWorker }) => {
    const p = (amostras, n) => {
      const valores = [...amostras].sort((a, b) => a - b);
      return Number(valores[Math.ceil(n * valores.length) - 1].toFixed(2));
    };
    const resumo = (a) => ({ p50: p(a, 0.5), p95: p(a, 0.95) });
    const resultados = {};
    for (const { nome, cena } of mapas) {
      const worker = new Worker(`/assets/${nomeDoWorker}`, { type: "module" });
      let id = 0;
      const calcular = (observador) => new Promise((ok, falhou) => {
        worker.onerror = (e) => falhou(new Error(e.message || "Falha ao abrir o Worker"));
        worker.onmessage = ({ data }) => data.resultado?.area ? ok(data.ms) : falhou(new Error(data.erro ?? "Vista ausente"));
        worker.postMessage({
          id: ++id, tipo: "vista", ...(id === 1 ? { cena } : {}),
          entrada: { pisoId: "terreo", tokens, candidatos: tokens, observadores: [observador] },
        });
      });
      const oito = tokens.slice(0, 8).map((t) => ({ ...t, sentidos: { visaoNoEscuro: 12 } }));
      const token = [];
      const ciclo = [];
      const idaEVolta = [];
      for (let rodada = 0; rodada < 26; rodada++) {
        const inicio = performance.now();
        const tempos = [];
        for (const observador of oito) {
          tempos.push(await calcular({ ...observador, x: observador.x + rodada * 3, y: observador.y + rodada }));
        }
        if (rodada >= 6) {
          token.push(...tempos);
          ciclo.push(tempos.reduce((a, b) => a + b));
          idaEVolta.push(performance.now() - inicio);
        }
      }
      worker.terminate();
      resultados[nome] = { token: resumo(token), ciclo: resumo(ciclo), idaEVolta: resumo(idaEVolta) };
    }
    return { navegador: navigator.userAgent, nucleos: navigator.hardwareConcurrency, resultados };
  }, { mapas, tokens: tokensDaCena(), nomeDoWorker: nome });
  console.log(JSON.stringify(resultados, null, 2));
} finally {
  await browser.close();
  servidor.close();
}

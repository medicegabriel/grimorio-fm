/* T-18: configuração e travessia de pisos no Encontro local, pelo fluxo de arrastar e soltar.
   node asserts/playwright/vtt-passagens.mjs <build isolado> [<pasta do playwright>] */
import assert from "node:assert/strict";
import { createRequire, register } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../../src/systems/afty/afty-derive.js");
const { criarEncontro, criarMarcador } = await import("../../src/systems/afty/encontros/modelo.js");
const { CHAVE_LISTA } = await import("../../src/systems/afty/encontros/listas.js");
const { chaveDaCena, normalizarCena } = await import("../../src/systems/afty/encontros/vtt/contrato-cena.js");
const { chaveDoVtt, normalizarChaveVtt } = await import("../../src/systems/afty/encontros/vtt/contrato-chave.js");

const dist = resolve(process.argv[2] ?? "");
assert.ok(process.argv[2] && existsSync(join(dist, "index.html")), "Passe a pasta do build isolado");
const { chromium } = createRequire(import.meta.url)(process.argv[3] ? resolve(process.argv[3]) : "playwright");
const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const servidor = createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  if (caminho.startsWith("/_vercel/")) { res.writeHead(404).end(); return; }
  let arquivo = resolve(dist, "." + caminho);
  if (!arquivo.startsWith(dist) || !existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(dist, "index.html");
  res.setHeader("Content-Type", tipos[extname(arquivo)] ?? "application/octet-stream");
  res.end(readFileSync(arquivo));
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));

const encontroId = "pw_passagens";
const cenaId = "castelo_pw18";
const a = criarMarcador({ id: "viajante", nome: "Viajante", lado: "jogador" });
const encontro = { ...criarEncontro({ nome: "Passagens", grupo: "afty", id: encontroId }), combatentes: [a] };
const cena = normalizarCena({ id: cenaId, nome: "Castelo", grade: { celulaPx: 70 }, pisos: [
  { id: "terreo", nome: "Térreo", ordem: 0, regioes: [{
    id: "escada", comportamento: "passagem", forma: { tipo: "retangulo", pontos: [[85, 15], [125, 55]] },
    destino: { cenaId, piso: "torre", x: 35, y: 35 },
  }] },
  { id: "torre", nome: "Torre", ordem: 1 },
] });
const kVtt = chaveDoVtt(encontroId);
const semente = [
  [CHAVE_LISTA.afty, JSON.stringify([encontro])],
  [chaveDaCena(cena.id), JSON.stringify(cena)],
  [kVtt, JSON.stringify(normalizarChaveVtt({
    encontroId, cenaAtiva: cenaId, tokens: { viajante: { cenaId, piso: "terreo", x: 35, y: 35, versao: 1 } },
  }))],
];

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const contexto = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await contexto.addInitScript((dados) => {
    localStorage.setItem("dev_vtt", "1");
    if (localStorage.getItem("pw18_semente")) return;
    for (const [k, v] of dados) localStorage.setItem(k, v);
    localStorage.setItem("pw18_semente", "1");
  }, semente);
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  await pagina.goto(`http://127.0.0.1:${servidor.address().port}/Afty/Encontros/${encontroId}`, { waitUntil: "load" });
  const mapa = pagina.getByRole("application", { name: "Mapa" });
  await mapa.waitFor({ timeout: 20000 });
  const piso = pagina.getByLabel("Piso", { exact: true });
  const aviso = pagina.getByRole("button", { name: "Atravessar", exact: true });
  const desfazer = pagina.getByRole("button", { name: "Desfazer Movimento", exact: true });
  const ler = () => pagina.evaluate((k) => JSON.parse(localStorage.getItem(k)), kVtt);
  const esperarLocal = (p, x) => pagina.waitForFunction(({ kVtt, p, x }) => {
    const t = JSON.parse(localStorage.getItem(kVtt))?.tokens?.viajante;
    return t?.piso === p && t.x === x && t.y === 35;
  }, { kVtt, p, x }, { timeout: 8000 });
  const abrirConfig = async () => {
    await pagina.getByRole("button", { name: "Configurações do Encontro", exact: true }).click();
    return pagina.getByRole("dialog", { name: "Configurações do Encontro" });
  };
  const configurar = async (modo, anterior) => {
    const dialogo = await abrirConfig();
    const campo = dialogo.getByLabel("Passagens", { exact: true });
    assert.equal(await campo.inputValue(), anterior);
    await campo.selectOption(modo);
    assert.equal((await ler()).automacao.itens.passagens, modo);
    await dialogo.getByText("Fechar", { exact: true }).click();
  };
  const entrar = async () => {
    await pagina.getByRole("button", { name: "Ver o Mapa Inteiro", exact: true }).click();
    const caixa = await mapa.boundingBox();
    assert.ok(caixa);
    const x = caixa.x + caixa.width / 2;
    const y = caixa.y + caixa.height / 2;
    await pagina.mouse.move(x, y);
    await pagina.mouse.down();
    await pagina.mouse.move(x + 56, y, { steps: 8 });
    await pagina.mouse.up();
  };
  const voltarAoInicio = async (passou) => {
    if (passou) {
      await desfazer.click();
      await esperarLocal("terreo", 105);
      await piso.selectOption("terreo");
    }
    await desfazer.click();
    await esperarLocal("terreo", 35);
  };

  let dialogo = await abrirConfig();
  assert.equal(await dialogo.getByLabel("Passagens", { exact: true }).inputValue(), "sugerir");
  await dialogo.getByText("Fechar", { exact: true }).click();
  await entrar();
  await esperarLocal("terreo", 105);
  await aviso.click({ timeout: 8000 });
  await esperarLocal("torre", 35);
  assert.equal(await piso.inputValue(), "torre");
  await voltarAoInicio(true);
  console.log("ok Sugerir é o padrão e atravessa só após confirmação");

  await configurar("desligado", "sugerir");
  await entrar();
  await esperarLocal("terreo", 105);
  assert.equal(await aviso.count(), 0);
  await voltarAoInicio(false);
  console.log("ok Desligado não oferece nem aplica a passagem");

  await configurar("automatico", "desligado");
  await pagina.reload({ waitUntil: "load" });
  await mapa.waitFor({ timeout: 20000 });
  dialogo = await abrirConfig();
  assert.equal(await dialogo.getByLabel("Passagens", { exact: true }).inputValue(), "automatico");
  await dialogo.getByText("Fechar", { exact: true }).click();
  await entrar();
  await esperarLocal("torre", 35);
  assert.equal(await piso.inputValue(), "torre");
  assert.equal(await aviso.count(), 0);
  assert.equal((await ler()).trilha[0].custoM, 0);
  await voltarAoInicio(true);
  console.log("ok Automático persiste ao recarregar e atravessa sem confirmação");

  await pagina.getByRole("button", { name: "Pausar Automação", exact: true }).click();
  assert.equal((await ler()).automacao.pausada, true);
  await entrar();
  await esperarLocal("terreo", 105);
  await aviso.click({ timeout: 8000 });
  await esperarLocal("torre", 35);
  assert.equal((await ler()).automacao.itens.passagens, "automatico");
  console.log("ok Pausa conserva Automático configurado e pede confirmação");
  assert.deepEqual(erros, []);
} finally {
  await browser.close();
  servidor.close();
}

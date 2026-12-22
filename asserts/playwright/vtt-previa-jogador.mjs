/* T-54: a Prévia de Jogador no encaixe, no Encontro local, sobre a projeção da vista (C-16).
   node asserts/playwright/vtt-previa-jogador.mjs <build isolado> [<pasta do playwright>] [<pasta das capturas>] */
import assert from "node:assert/strict";
import { createRequire, register } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../../src/systems/afty/afty-derive.js");
const { criarEncontro, criarMarcador, criarPersonagem } = await import("../../src/systems/afty/encontros/modelo.js");
const { CHAVE_LISTA } = await import("../../src/systems/afty/encontros/listas.js");
const { chaveDaCena, normalizarCena } = await import("../../src/systems/afty/encontros/vtt/contrato-cena.js");
const { chaveDoVtt, normalizarChaveVtt } = await import("../../src/systems/afty/encontros/vtt/contrato-chave.js");

const dist = resolve(process.argv[2] ?? "");
assert.ok(process.argv[2] && existsSync(join(dist, "index.html")), "Passe a pasta do build isolado");
const { chromium } = createRequire(import.meta.url)(process.argv[3] ? resolve(process.argv[3]) : "playwright");
const capturas = process.argv[4] ? resolve(process.argv[4]) : null;
if (capturas) mkdirSync(capturas, { recursive: true });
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

// Salão de 1400 por 700 px com luz plena, uma parede no meio e uma porta secreta nela. Aria à esquerda, Bento à
// direita e o Urso, Escondido, ao lado de Aria.
const encontroId = "pw_previa54";
const cenaId = "salao_pw54";
const longo = "Aria" + "x".repeat(95);
const encontro = { ...criarEncontro({ nome: "Prévia", grupo: "afty", id: encontroId }), combatentes: [
  criarPersonagem({ name: longo, id: "ficha_aria" }, { id: "aria" }),
  criarPersonagem({ name: "Bento", id: "ficha_bento" }, { id: "bento" }),
  criarMarcador({ id: "urso", nome: "Urso", lado: "inimigo" }),
] };
const cena = normalizarCena({ id: cenaId, nome: "Salão", largura: 1400, altura: 700, grade: { celulaPx: 70 }, ambiente: { luz: "plena" }, pisos: [{
  id: "terreo", nome: "Térreo", ordem: 0,
  paredes: [{ id: "p1", a: [700, 0], b: [700, 300] }, { id: "p2", a: [700, 400], b: [700, 700] }],
  luzes: [{ id: "fonte", x: 1015, y: 315, raioClaroM: 1, raioPenumbraM: 3, escondida: true }],
  portas: [{ id: "d1", a: [700, 300], b: [700, 400], secreta: true }],
}] });
const semente = [
  [CHAVE_LISTA.afty, JSON.stringify([encontro])],
  [chaveDaCena(cena.id), JSON.stringify(cena)],
  [chaveDoVtt(encontroId), JSON.stringify(normalizarChaveVtt({ encontroId, cenaAtiva: cenaId, tokens: {
    aria: { cenaId, piso: "terreo", x: 175, y: 315, versao: 1 },
    bento: { cenaId, piso: "terreo", x: 1015, y: 315, versao: 1 },
    urso: { cenaId, piso: "terreo", x: 455, y: 455, versao: 1 },
  } }))],
];
// Blocos de 512 px numa cena de 1400 por 700: três colunas e duas linhas. Metade esquerda = 4, cena inteira = 6.
const esperado = {
  Aria: "Tokens Recebidos Aria Elementos Recebidos Blocos 4 Paredes 3 Portas 0 Luzes 0 Regiões 0 Notas 0",
  Bento: "Tokens Recebidos Bento Elementos Recebidos Blocos 4 Paredes 3 Portas 0 Luzes 0 Regiões 0 Notas 0",
  Espectador: "Tokens Recebidos Aria Bento Elementos Recebidos Blocos 6 Paredes 3 Portas 0 Luzes 0 Regiões 0 Notas 0",
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
let n = 0;
try {
  for (const [rotulo, viewport] of [["computador", { width: 1366, height: 820 }], ["celular", { width: 390, height: 844 }]]) {
    const contexto = await browser.newContext({ viewport });
    await contexto.addInitScript((dados) => {
      localStorage.setItem("dev_vtt", "1");
      if (localStorage.getItem("pw54_semente")) return;
      for (const [k, v] of dados) localStorage.setItem(k, v);
      localStorage.setItem("pw54_semente", "1");
    }, semente);
    const pagina = await contexto.newPage();
    const erros = [];
    pagina.on("pageerror", (e) => erros.push(e.message));
    await pagina.goto(`http://127.0.0.1:${servidor.address().port}/Afty/Encontros/${encontroId}`, { waitUntil: "load" });
    await pagina.getByRole("application", { name: "Mapa" }).waitFor({ timeout: 20000 });
    const seletor = pagina.locator('select[aria-label="Prévia de Jogador"]');
    const lista = pagina.locator('ul[aria-label="Tokens"]');
    for (const [id, nomes] of [["aria", [longo]], ["bento", ["Bento"]], ["espectador", [longo, "Bento"]]]) {
      await seletor.selectOption(id, { timeout: 5000 });
      await pagina.waitForFunction((nomes) => {
        const botoes = document.querySelectorAll('ul[aria-label="Tokens"] button');
        return botoes.length === nomes.length && nomes.every((nome) => [...botoes].some((b) => b.textContent === nome));
      }, nomes, { timeout: 8000 });
      assert(!(await lista.textContent()).includes("Urso")); n++;
    }
    await seletor.selectOption("");
    const aviso = pagina.locator(".ec-aviso-texto .vtt-previa-nome").first();
    await aviso.waitFor({ timeout: 8000 });
    assert(await aviso.evaluate((el) => el.parentElement.scrollWidth <= el.parentElement.clientWidth + 1)); n++;
    // No computador o painel é uma aba da coluna da direita. No celular ele abre pela folha de Ferramentas.
    const aba = pagina.getByRole("tab", { name: "Prévia de Jogador" });
    if (!(await aba.count())) await pagina.getByRole("button", { name: "Ferramentas", exact: true }).click();
    await (await aba.count() ? aba : pagina.getByRole("button", { name: "Prévia de Jogador" }).first()).click();
    const corpo = pagina.getByRole("tabpanel", { name: "Prévia de Jogador" });
    const campo = corpo.getByRole("combobox");
    await campo.waitFor({ timeout: 10000 });
    assert.deepEqual(await campo.locator("option").allTextContents(), [longo, "Bento", "Espectador"], `${rotulo}: participantes`); n++;
    for (const [nome, modelo] of Object.entries(esperado)) {
      const quem = nome === "Aria" ? longo : nome;
      const texto = modelo.replace("Aria", longo);
      await campo.selectOption({ label: quem });
      await pagina.waitForFunction(({ quem, texto }) => {
        const el = [...document.querySelectorAll('[role="tabpanel"]')].find((x) => x.getAttribute("aria-label") === "Prévia de Jogador");
        return el?.querySelector("select")?.selectedOptions?.[0]?.textContent === quem && el.innerText.replace(/\s+/g, " ").includes(texto);
      }, { quem, texto }, { timeout: 8000 }).catch(async () => {
        assert.fail(`${rotulo}, ${quem}: ${(await corpo.innerText()).replace(/\s+/g, " ")}`);
      });
      n++;
      if (nome === "Aria") {
        const elemento = corpo.locator("span.vtt-previa-nome").first();
        assert.equal(await elemento.getAttribute("title"), longo);
        assert(await elemento.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).textOverflow === "ellipsis"
          && el.parentElement.scrollWidth <= el.parentElement.clientWidth));
        assert(await corpo.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
        n += 3;
      }
      if (capturas) await pagina.screenshot({ path: join(capturas, `previa-${rotulo}-${quem}.png`) });
    }
    if (rotulo === "computador") {
      await pagina.getByRole("button", { name: "Luzes", exact: true }).click();
      await pagina.locator('.vtt-painel [data-aba="paredes-e-luzes"]').click();
      const painel = pagina.getByRole("tabpanel", { name: "Paredes e Luzes" });
      await painel.getByLabel("Luz do Piso").selectOption("fonte", { timeout: 5000 });
      await painel.getByLabel("Conceder Visão Compartilhada").check();
      await painel.getByLabel("Esconder Luz").uncheck();
      await painel.getByRole("button", { name: "Salvar Alterações" }).click();
      await pagina.waitForFunction((chave) => {
        const luz = JSON.parse(localStorage.getItem(chave))?.pisos[0].luzes[0];
        return luz?.visaoCompartilhada && !luz.escondida;
      }, chaveDaCena(cena.id), { timeout: 5000 });
      await seletor.selectOption("aria");
      await pagina.waitForFunction(() => document.querySelector('ul[aria-label="Tokens"]')?.textContent.includes("Bento"), null, { timeout: 8000 });
      assert(!(await lista.textContent()).includes("Urso")); n++;
      await painel.getByLabel("Esconder Luz").check();
      await painel.getByRole("button", { name: "Salvar Alterações" }).click();
      await pagina.waitForFunction((longo) => document.querySelector('ul[aria-label="Tokens"]')?.textContent === longo, longo, { timeout: 8000 });
      assert.equal(await lista.textContent(), longo); n++;
    }
    assert.deepEqual(erros, [], `${rotulo}: erros na página`); n++;
    await contexto.close();
  }
  console.log(`TODOS OS ${n} ASSERTS PASSARAM`);
} finally {
  await browser.close();
  servidor.close();
}

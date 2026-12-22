/* T-14: arrastar para fora do alcance durante a luta, com e sem Desengajar.
   node asserts/playwright/vtt-movimento.mjs <build isolado> [<pasta do playwright>] */
import assert from "node:assert/strict";
import { createRequire, register } from "node:module";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
const { deriveAfty } = await import("../../src/systems/afty/afty-derive.js");
const { createBlankAfty } = await import("../../src/systems/afty/afty-schema.js");
const { criarEncontro, criarCriatura } = await import("../../src/systems/afty/encontros/modelo.js");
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
const base = `http://127.0.0.1:${servidor.address().port}`;
const encontroId = "pw_movimento14";
const cenaId = "arena_pw14";
const cena = normalizarCena({ id: cenaId, nome: "Arena", grade: { celulaPx: 70, metrosPorCelula: 1.5 }, pisos: [{ id: "piso" }] });
const kVtt = chaveDoVtt(encontroId);
const chave = normalizarChaveVtt({ encontroId, cenaAtiva: cenaId, tokens: {
  bia: { cenaId, piso: "piso", x: 245, y: 245, versao: 1 },
  cai: { cenaId, piso: "piso", x: 315, y: 245, versao: 1 },
} });

function criatura(id, nome, lado) {
  const ficha = { ...createBlankAfty(), id: `${id}_ficha`, name: nome };
  return { ...criarCriatura(ficha, { id, lado, derived: deriveAfty(ficha) }), iniciativa: { total: 10, mod: 0 } };
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [protegido, celular] of [[false, false], [true, false], [false, true]]) {
    const bia = criatura("bia", "Bia", "jogador");
    const cai = criatura("cai", "Cai", "inimigo");
    if (protegido) bia.sessao.uso.ativos.agil = { id: "agil", origem: "lut_acao_agil", parametros: { comando: "desengajar" }, duracao: { tipo: "fimDoTurno" } };
    const encontro = { ...criarEncontro({ id: encontroId, nome: "Movimento T-14", grupo: "afty" }),
      status: "ativo", rodada: 1, ativoId: "bia", combatentes: [bia, cai] };
    const semente = [[CHAVE_LISTA.afty, JSON.stringify([encontro])], [chaveDaCena(cenaId), JSON.stringify(cena)], [kVtt, JSON.stringify(chave)]];
    const contexto = await browser.newContext({ viewport: celular ? { width: 390, height: 844 } : { width: 1280, height: 800 }, serviceWorkers: "block" });
    try {
      await contexto.route("**/*", (r) => new URL(r.request().url()).origin === base ? r.continue() : r.abort());
      await contexto.addInitScript((dados) => {
        localStorage.setItem("dev_vtt", "1");
        if (localStorage.getItem("pw14_semente")) return;
        for (const [k, v] of dados) localStorage.setItem(k, v);
        localStorage.setItem("pw14_semente", "1");
      }, semente);
      const pagina = await contexto.newPage();
      const erros = [];
      pagina.on("pageerror", (erro) => erros.push(erro.message));
      await pagina.goto(`${base}/Afty/Encontros/${encontroId}`, { waitUntil: "load" });
      const mapa = pagina.getByRole("application", { name: "Mapa" });
      await mapa.waitFor({ timeout: 20000 });
      await pagina.getByRole("button", { name: "Ver o Mapa Inteiro" }).click();
      const caixa = await mapa.boundingBox();
      assert.ok(caixa);
      const x = caixa.x + caixa.width / 2 - 28;
      const y = caixa.y + caixa.height / 2;
      await pagina.mouse.move(x, y);
      await pagina.mouse.down();
      await pagina.mouse.move(x - 112, y, { steps: 8 });
      await pagina.mouse.up();
      await pagina.waitForFunction((k) => JSON.parse(localStorage.getItem(k))?.trilha?.length === 1, kVtt, { timeout: 8000 }).catch(async (erro) => {
        const atual = await pagina.evaluate((k) => JSON.parse(localStorage.getItem(k)), kVtt);
        throw new Error(`Arrasto sem trilha: ${JSON.stringify(atual.tokens)}. Erros: ${erros.join(", ")}`, { cause: erro });
      });
      const lerEncontro = () => pagina.evaluate((k) => JSON.parse(localStorage.getItem(k))[0], CHAVE_LISTA.afty);
      const reacoes = (e) => e.log.filter((l) => l.mensagem.includes("Ataque de Oportunidade"));
      const sessaoAntes = encontro.combatentes.map((c) => [c.sessao.hpAtual, c.sessao.peAtual]);
      if (!protegido) await pagina.waitForFunction((k) => JSON.parse(localStorage.getItem(k))[0].log.some((l) => l.mensagem.includes("Ataque de Oportunidade")), CHAVE_LISTA.afty);
      const atual = await lerEncontro();
      assert.equal(reacoes(atual).length, protegido ? 0 : 1);
      assert.deepEqual(atual.combatentes.map((c) => [c.sessao.hpAtual, c.sessao.peAtual]), sessaoAntes);
      if (!protegido) {
        pagina.setDefaultTimeout(4500);
        const botao = (name) => pagina.getByRole("button", { name, exact: true });
        try {
          if (await botao("Enviar").isVisible()) await botao("Enviar").click();
          await botao("Aceitar").click();
          await botao("Rolar").click();
          await botao("Rolar Dano").click();
          await botao("Confirmar Ataque e Aplicar Dano").click();
          await pagina.getByText("Ataque Confirmado", { exact: true }).first().waitFor();
          assert.ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        } catch (e) {
          console.error(erros, (await pagina.locator("body").innerText()).slice(-700));
          throw e;
        }
      }
      if (protegido || celular) {
        const botao = (name) => pagina.getByRole("button", { name, exact: true });
        if (celular) await pagina.keyboard.press("Escape");
        await botao("Macros").click();
        const painel = pagina.getByRole("dialog", { name: "Macros" });
        await painel.locator("textarea").fill(JSON.stringify({
          id: "treino", nome: "Treino", versao: 1, gatilho: "manual",
          passos: [{ rolar: { uso: "ataque:linha:basico" } }, { rolar: { uso: "dano:linha:basico" } }],
        }));
        await painel.getByRole("button", { name: "Importar", exact: true }).click();
        const gastar = painel.getByLabel("Consumir Recursos no Passo 1");
        assert.ok(await gastar.isChecked());
        const alternar = async (campo, marcado) => {
          await campo.click();
          await pagina.waitForFunction(([texto, estado]) => [...document.querySelectorAll("label")].some((l) =>
            l.innerText.includes(texto) && l.querySelector("input")?.checked === estado), [await campo.evaluate((e) => e.parentElement.innerText), marcado], { timeout: 3000 })
            .catch(async (erro) => { console.error((await lerEncontro()).macros.lista[0], erros); throw erro; });
        };
        await alternar(gastar, false);
        await alternar(painel.getByLabel("Consumir Recursos no Passo 2"), false);
        await painel.getByRole("region", { name: "Macros do Encontro" }).getByRole("button", { name: "Executar", exact: true }).click();
        await painel.getByText(/0 Operações/).first().waitFor({ timeout: 4000 }).catch(async (erro) => { console.error((await painel.innerText()).slice(-500)); throw erro; });
        await alternar(gastar, true);
        await painel.getByRole("region", { name: "Macros do Encontro" }).getByRole("button", { name: "Executar", exact: true }).click();
        await painel.getByText(/1 Operação/).first().waitFor({ timeout: 4000 }).catch(async (erro) => { console.error((await painel.innerText()).slice(-500)); throw erro; });
        await painel.getByRole("button", { name: "Desfazer", exact: true }).first().click();
        assert.ok(await painel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      }
      await pagina.reload({ waitUntil: "load" });
      await mapa.waitFor({ timeout: 20000 });
      assert.equal(reacoes(await lerEncontro()).length, protegido ? 0 : 2);
      assert.deepEqual(erros, []);
      console.log(`ok ${protegido ? "Desengajar suprime a reação" : "Pedido de reação persiste no Registro sem atacar"}`);
    } finally { await contexto.close(); }
  }
} finally {
  await browser.close();
  servidor.close();
}
console.log("3 casos aprovados");

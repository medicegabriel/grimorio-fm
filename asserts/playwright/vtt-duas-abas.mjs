/* VTT dos Encontros, T-58: duas abas do mesmo navegador no mesmo Encontro, no build isolado e servido (seção 4.6, linha
   Duas Abas no Mesmo Encontro). Não faz parte do `npm run asserts` (a pasta é outra e o lançador só lê asserts/t-*.mjs).

   Uso, a partir de grimorio-tracker/:
     1. build isolado, fora do repositório e SEM o Supabase (nunca o build padrão, que reescreve o dist/ do autor):
          VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npx vite build --outDir <pasta> --emptyOutDir
     2. node asserts/playwright/vtt-duas-abas.mjs <pasta> [<pasta do playwright>]
        A segunda pasta é o node_modules/playwright de uma cópia do cache do npx (o Playwright não é dependência do site).

   Duas páginas no MESMO contexto, para dividirem o IndexedDB do armazém e o BroadcastChannel. A chave de aparelho dev_vtt entra
   por um script de início que só a acrescenta: nenhuma chave pesada é semeada a cada carga (o armazém a regravaria por cima do
   que o app salvou). O Encontro e a cena entram UMA vez, antes da primeira abertura do mapa. Sai com código diferente de zero
   se algum caso falhar. As capturas ficam em <pasta do build>/../vtt58-shots. */
import { register } from "node:module";
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}", import.meta.url);

const dist = resolve(process.argv[2] ?? "");
const pwDir = process.argv[3];
if (!process.argv[2] || !existsSync(join(dist, "index.html"))) { console.error("Passe a pasta do build isolado"); process.exit(2); }
const require = createRequire(import.meta.url);
const { chromium } = require(pwDir ? resolve(pwDir) : "playwright");
const prints = join(dist, "..", "vtt58-shots");
mkdirSync(prints, { recursive: true });

const SRC = new URL("../../src/", import.meta.url).href;
await import(SRC + "systems/afty/afty-derive.js");
const M = await import(SRC + "systems/afty/encontros/modelo.js");
const CCENA = await import(SRC + "systems/afty/encontros/vtt/contrato-cena.js");
const CCHAVE = await import(SRC + "systems/afty/encontros/vtt/contrato-chave.js");
const { CHAVE_LISTA } = await import(SRC + "systems/afty/encontros/listas.js");

/* ---------- o servidor estático, com a volta para o index.html das rotas do app ---------- */
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const servidor = createServer((req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (caminho.startsWith("/_vercel/")) { res.statusCode = 404; res.end(); return; } // só existe na Vercel
  let arquivo = join(dist, caminho);
  if (!arquivo.startsWith(dist) || !existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(dist, "index.html");
  res.setHeader("Content-Type", TIPOS[extname(arquivo)] ?? "application/octet-stream");
  res.end(readFileSync(arquivo));
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const BASE = `http://127.0.0.1:${servidor.address().port}`;

/* ---------- o Encontro e a cena que entram uma vez ---------- */
const ID = "enc_pw58";
const marcadores = [["a", "Ana", "jogador"], ["b", "Bia", "inimigo"], ["c", "Cai", "inimigo"]].map(([id, nome, lado], i) =>
  M.normalizarCombatente?.({ ...M.criarMarcador({ id, nome, lado }), iniciativa: { rolagem: 10 - i, mod: 0, total: 10 - i, manual: false } })
  ?? { ...M.criarMarcador({ id, nome, lado }), iniciativa: { rolagem: 10 - i, mod: 0, total: 10 - i, manual: false } });
const encontro = { ...M.criarEncontro({ nome: "Duas Abas", grupo: "afty", id: ID }), combatentes: marcadores };
const cena = CCENA.normalizarCena({ id: "arena", nome: "Arena", criadoEm: 1, atualizadoEm: 1, grade: { celulaPx: 70 } });
const chaveInicial = CCHAVE.normalizarChaveVtt({ encontroId: ID, cenaAtiva: "arena" });
const SEMENTE = {
  lista: [CHAVE_LISTA.afty, JSON.stringify([encontro])],
  cena: [CCENA.chaveDaCena("arena"), JSON.stringify(cena)],
  vtt: [CCHAVE.chaveDoVtt(ID), JSON.stringify(chaveInicial)],
};

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; console.log("ok   " + nome); } else { bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`); console.log("FALHOU " + nome); }
};

const navegador = await chromium.launch({ channel: "chrome", headless: true });
const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 } });
await contexto.addInitScript(() => { try { localStorage.setItem("dev_vtt", "1"); } catch { /* ignora */ } });
const erros = [];
const abrir = async (nome) => {
  const p = await contexto.newPage();
  p.on("response", (r) => { const u = new URL(r.url()); if (r.request().resourceType() !== "document" && /text\/html/.test(r.headers()["content-type"] ?? "")) erros.push(`${nome} recurso ausente: ${u.pathname}`); });
  p.on("pageerror", (e) => erros.push(`${nome}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error" && !/favicon|manifest|status of 404/.test(m.text())) erros.push(`${nome} console: ${m.text()}`); });
  return p;
};
const lerChave = (p) => p.evaluate((k) => localStorage.getItem(k), SEMENTE.vtt[0]).then((x) => (x ? JSON.parse(x) : null));
const tokensDe = (c) => Object.fromEntries(Object.entries(c?.tokens ?? {}).map(([k, v]) => [k, [v.x, v.y, v.versao]]));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const url = `${BASE}/Afty/Encontros/${ID}`;

try {
  // A semente entra uma vez, pela primeira página, e a página recarrega para o app ler.
  const semear = await abrir("semente");
  await semear.goto(`${BASE}/Afty/Encontros`, { waitUntil: "load" });
  await semear.evaluate(async ([lista, cenaK, vttK]) => {
    localStorage.setItem(lista[0], lista[1]);
    localStorage.setItem(cenaK[0], cenaK[1]);
    localStorage.setItem(vttK[0], vttK[1]);
    await new Promise((r) => setTimeout(r, 600));
  }, [SEMENTE.lista, SEMENTE.cena, SEMENTE.vtt]);
  await semear.close();

  const A = await abrir("A");
  const B = await abrir("B");
  await A.goto(url, { waitUntil: "load" });
  await B.goto(url, { waitUntil: "load" });
  const bandeja = (p) => p.getByRole("group", { name: "Fora do Mapa" });
  await A.getByRole("group", { name: "Fora do Mapa" }).waitFor({ timeout: 20000 }).catch(() => {});
  await A.screenshot({ path: join(prints, "a-inicio.png") });
  await B.screenshot({ path: join(prints, "b-inicio.png") });
  t("as duas abas abrem o mapa com os três combatentes na bandeja", [await bandeja(A).getByRole("button").count(), await bandeja(B).getByRole("button").count()], [3, 3]);

  // Cada aba coloca um combatente diferente, sem recarregar.
  await bandeja(A).getByRole("button", { name: /Ana/ }).click();
  await bandeja(B).getByRole("button", { name: /Bia/ }).click();
  await espera(800);
  let chave = await lerChave(A);
  t("tokens diferentes colocados nas duas abas ficam os dois na chave do armazém", Object.keys(chave.tokens).sort(), ["a", "b"]);
  // A outra aba redesenha sem recarregar: o combatente colocado sai da bandeja nas duas.
  await A.waitForFunction(() => !document.querySelector('[role="group"][aria-label="Fora do Mapa"] button[title*="Bia"]'), null, { timeout: 8000 }).catch(() => {});
  await B.waitForFunction(() => !document.querySelector('[role="group"][aria-label="Fora do Mapa"] button[title*="Ana"]'), null, { timeout: 8000 }).catch(() => {});
  t("cada aba redesenha com o token da outra, sem recarregar (a bandeja só guarda quem falta)", [
    await A.locator('[role="group"][aria-label="Fora do Mapa"] button').allTextContents(),
    await B.locator('[role="group"][aria-label="Fora do Mapa"] button').allTextContents(),
  ].map((l) => l.map((x) => x.match(/Ana|Bia|Cai/)?.[0]).sort()), [["Cai"], ["Cai"]]);
  await A.screenshot({ path: join(prints, "a-depois-de-colocar.png") });
  await B.screenshot({ path: join(prints, "b-depois-de-colocar.png") });

  // O mesmo token nas duas: a última gravação vale, e a outra aba mostra o que ficou.
  await bandeja(A).getByRole("button", { name: /Cai/ }).click();
  await espera(600);
  chave = await lerChave(B);
  t("o terceiro token colocado por A aparece na chave lida por B", Object.keys(chave.tokens).sort(), ["a", "b", "c"]);
  const palco = A.getByRole("application", { name: "Mapa" });
  await A.getByRole("button", { name: "Ver o Mapa Inteiro" }).click();
  const caixa = await palco.boundingBox();
  const posicoes = Object.values(chave.tokens);
  const centro = (k) => posicoes.reduce((s, v) => s + v[k], 0) / posicoes.length;
  const x = caixa.x + caixa.width / 2 + (chave.tokens.a.x - centro("x")) * 56 / 70;
  const y = caixa.y + caixa.height / 2 + (chave.tokens.a.y - centro("y")) * 56 / 70;
  await A.mouse.move(x, y);
  await A.mouse.down();
  await A.mouse.move(x + 56, y + 112, { steps: 8 });
  await A.mouse.up();
  await A.getByRole("button", { name: "Desfazer Movimento" }).waitFor({ timeout: 8000 });
  const arrastada = await lerChave(A);
  t("arrastar e soltar aplica a grade e grava custo e trilha",
    [arrastada.tokens.a.x - chave.tokens.a.x, arrastada.tokens.a.y - chave.tokens.a.y, arrastada.trilha[0].custoM],
    [70, 140, 3]);
  await A.getByRole("button", { name: "Desfazer Movimento" }).click();
  const desfeita = await lerChave(A);
  t("Desfazer Movimento restaura o token pelo botão no mapa",
    [desfeita.tokens.a.x, desfeita.tokens.a.y, desfeita.trilha[0].desfeito], [chave.tokens.a.x, chave.tokens.a.y, true]);
  await A.getByRole("button", { name: "Começar", exact: true }).click();
  await A.getByRole("button", { name: "Próximo Turno" }).waitFor({ timeout: 8000 });
  await A.getByRole("button", { name: "Ver o Mapa Inteiro" }).click();
  await A.getByRole("button", { name: "Área", exact: true }).click();
  await A.mouse.move(caixa.x + caixa.width / 2 - 168, caixa.y + caixa.height / 2);
  await A.mouse.down();
  await A.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, { steps: 8 });
  await A.mouse.up();
  const previa = A.getByRole("dialog", { name: "Alvos do Gabarito" });
  await previa.getByRole("button", { name: "Aplicar" }).click({ timeout: 8000 });
  t("o gabarito alimenta a barra de grupo", await A.getByRole("region", { name: "Ações em Grupo" }).isVisible(), true);
  await A.keyboard.press("Escape");
  chave = desfeita;
  const antes = tokensDe(chave);
  // Mexe o token `a` pelo armazém de cada aba, pelo mesmo caminho que o app grava (uma leitura e uma gravação no mesmo passo).
  const mover = (p, x, y) => p.evaluate(([k, x, y]) => {
    const c = JSON.parse(localStorage.getItem(k));
    c.tokens.a = { ...c.tokens.a, x, y, versao: (c.tokens.a.versao ?? 0) + 1 };
    localStorage.setItem(k, JSON.stringify(c));
  }, [SEMENTE.vtt[0], x, y]);
  await mover(A, 111, 112);
  await mover(B, 221, 222);
  await espera(600);
  chave = await lerChave(A);
  t("no mesmo token vale a última gravação (a posição de B)", [chave.tokens.a.x, chave.tokens.a.y], [221, 222]);
  t("os outros tokens não mudam", [tokensDe(chave).b, tokensDe(chave).c], [antes.b, antes.c]);
  t("as duas abas leem o mesmo texto no fim", (await A.evaluate((k) => localStorage.getItem(k), SEMENTE.vtt[0])) === (await B.evaluate((k) => localStorage.getItem(k), SEMENTE.vtt[0])), true);
  t("a lista de Encontros não ganhou campo do VTT", /"(tokens|removidos|trilha|cenaAtiva)"/.test(await A.evaluate((k) => localStorage.getItem(k), SEMENTE.lista[0])), false);
  await A.reload({ waitUntil: "load" });
  await A.waitForTimeout(800);
  chave = await lerChave(A);
  t("depois de recarregar, nada se perdeu", Object.keys(chave.tokens).sort(), ["a", "b", "c"]);

  const mapaA = fileURLToPath(new URL("../../../outputs/RP-1-20261207/A-Universal.dd2vtt", import.meta.url));
  if (existsSync(mapaA)) {
    const C = await abrir("Importação");
    await C.goto(`${BASE}/Afty/Encontros`, { waitUntil: "load" });
    const id = "enc_importacao_etapa6";
    await C.evaluate(([k, e]) => {
      const lista = JSON.parse(localStorage.getItem(k) ?? "[]");
      localStorage.setItem(k, JSON.stringify([e, ...lista]));
    }, [SEMENTE.lista[0], M.criarEncontro({ id, nome: "Importação RP-1", grupo: "afty" })]);
    await C.goto(`${BASE}/Afty/Encontros/${id}`, { waitUntil: "load" });
    await C.getByRole("button", { name: "Importar Mapa", exact: true }).click({ timeout: 8000 });
    await C.locator('input[type="file"][accept*=".dd2vtt"]').setInputFiles(mapaA);
    await C.locator("[data-fase=previa]").waitFor({ timeout: 15000 });
    await C.setViewportSize({ width: 375, height: 812 });
    await C.screenshot({ path: join(prints, "previa-375.png") });
    t("prévia UVTT em 375 px sem rolagem lateral", await C.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await C.getByRole("button", { name: "Importar", exact: true }).click();
    await C.getByRole("button", { name: "Abrir A-Universal", exact: true }).click({ timeout: 20000 });
    await C.setViewportSize({ width: 1280, height: 800 });
    await C.getByRole("button", { name: "Cenas Salvas", exact: true }).click({ timeout: 8000 });
    const cenaA = C.getByRole("listitem").filter({ hasText: "A-Universal" }).filter({ has: C.getByRole("button", { name: "Exportar UVTT" }) });
    await cenaA.getByRole("button", { name: "Exportar UVTT" }).click();
    const saida = C.getByRole("dialog", { name: "Exportar UVTT" });
    const [baixado] = await Promise.all([
      C.waitForEvent("download"), saida.getByRole("button", { name: /\.dd2vtt$/ }).click({ timeout: 20000 }),
    ]);
    await baixado.saveAs(join(prints, "a-uvtt-grimorio.dd2vtt"));
    t("Mapa A real importado e exportado pela tela", existsSync(join(prints, "a-uvtt-grimorio.dd2vtt")), true);
    await C.close();
  }
  const rotas = [
    ["site", "/Criatura"], ["site", "/Jogador"], ["afty", "/Afty"], ["eradeouro", "/EraDeOuro"], ["eclesiastes", "/Eclesiastes"],
  ];
  for (const [grupo, prefixo] of rotas) for (const dev of [false, true]) {
    const perfil = await navegador.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      const antigo = "enc_v1_compat";
      const originais = [[CHAVE_LISTA[grupo], JSON.stringify([M.criarEncontro({ id: antigo, nome: "Encontro Compatível", grupo })])]];
      await perfil.addInitScript(({ originais, dev }) => {
        if (localStorage.getItem("prova_etapa6")) return;
        for (const [k, texto] of originais) localStorage.setItem(k, texto);
        if (dev) localStorage.setItem("dev_vtt", "1");
        localStorage.setItem("prova_etapa6", "1");
      }, { originais, dev });
      const p = await perfil.newPage();
      await p.goto(`${BASE}${prefixo}/Encontros/${antigo}`, { waitUntil: "load" });
      await p.getByText("Encontro Compatível", { exact: true }).first().waitFor({ timeout: 8000 });
      const criar = p.getByRole("button", { name: "Criar Cena", exact: true });
      t(`V1 ${prefixo}: o Encontro antigo abre com dev_vtt ${dev ? "ligado" : "desligado"}`, await criar.count(), dev ? 1 : 0);
      if (dev) {
        await criar.click();
        await p.getByRole("application", { name: "Mapa" }).waitFor({ timeout: 8000 });
        const lista = p.getByRole("button", { name: "Lista", exact: true });
        await lista.click({ timeout: 8000 });
        t(`V1 ${prefixo}: cena local e volta à Lista`, await p.getByRole("button", { name: "Mapa", exact: true }).isVisible(), true);
      }
    } finally { await perfil.close(); }
  }
  t("nenhum erro de página nem de console", erros, []);
} catch (e) {
  bad.push("exceção: " + (e?.stack ?? e));
} finally {
  await navegador.close();
  servidor.close();
}
console.log(bad.length ? `\n${bad.length} FALHA(S), ${ok} passaram\n${bad.join("\n")}` : `\nTODOS OS ${ok} CASOS PASSARAM`);
process.exit(bad.length ? 1 : 0);

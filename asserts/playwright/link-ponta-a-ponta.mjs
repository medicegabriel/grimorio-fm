/* Fichas por Link, etapa 5 (2026-12-02): o lado do VISITANTE contra o banco de verdade, com a URL de um link real.

   Roda os passos do roteiro da etapa 5 que não pedem login (docs/fichas-por-link.md, seção 16, e o registro S-111 em
   docs/afty-status.md): a página do link no celular (375, toque) e no computador (1280), o pedido só com `apikey`, as
   recusas por REST como anon, a conferência de privacidade da resposta e o armazenamento do visitante antes e depois.
   O registro da rodada de 2026-12-02 é a entrada "FICHAS POR LINK" de docs/afty-status.md.
   O dono (criar, mudar, trocar, revogar, apagar) é feito à mão entre uma rodada e outra, e cada rodada diz o que espera.

   ⚠ Fala com o Supabase do `.env.local`, que hoje é o de PRODUÇÃO. Só lê: nenhuma chamada daqui grava (as três funções do
   dono são chamadas como anon justamente para provar que recusam). A chave publicável é lida do `.env.local` e nunca
   impressa, e o token só aparece pelos 8 primeiros caracteres.

   Uso:
     node asserts/playwright/link-ponta-a-ponta.mjs <url do link>                       a ficha abre (padrão)
     node asserts/playwright/link-ponta-a-ponta.mjs <url> --espera indisponivel         revogado, trocado ou apagado
     node asserts/playwright/link-ponta-a-ponta.mjs <url> --nome "Nome Novo"            o nome que a página tem de mostrar
     node asserts/playwright/link-ponta-a-ponta.mjs <url> --desde 2026-12-02T20:00:00Z  o "Atualizada em" tem de ser mais novo
   O servidor da URL (o `npm run dev` ou um `vite preview`) já tem de estar de pé.
   Ambiente: LINK_SAIDA (pasta dos prints e do relatório), PW_PATH (o Playwright). */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PW_PATH
  ?? "file:///C:/Users/gabri/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs");
// As duas folhas do contrato: nenhuma importa o motor.
const C = await import("../../src/nuvem/link-contrato.js");
const { CAMPOS_SAEM } = await import("../../src/nuvem/link-projecao.js");

/* ---------------------------------------------------------------- argumentos */

const args = process.argv.slice(2);
const opcao = (nome) => { const i = args.indexOf(`--${nome}`); return i >= 0 ? args[i + 1] : null; };
const urlDoLink = args.find((a) => /^https?:\/\//.test(a));
const espera = opcao("espera") ?? "pronta";
const nomeEsperado = opcao("nome");
const desde = opcao("desde");
if (!urlDoLink || !["pronta", "indisponivel"].includes(espera)) {
  console.error("Uso: node asserts/playwright/link-ponta-a-ponta.mjs <url do link> [--espera pronta|indisponivel] [--nome <nome>] [--desde <ISO>]");
  process.exit(2);
}
const alvo = new URL(urlDoLink);
const token = C.tokenDoCaminho(alvo.pathname);
const curto = token ? `${token.slice(0, 8)}...` : "(sem token)";
const BASE = alvo.origin;

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const SAIDA = path.resolve(process.env.LINK_SAIDA ?? path.join(os.tmpdir(), "fm-link-ponta-a-ponta"));
const PRINTS = path.join(SAIDA, "prints");
mkdirSync(PRINTS, { recursive: true });
const carimbo = new Date().toISOString().replace(/[:.]/g, "-");

/* A URL e a chave do projeto, do `.env.local`. Nunca impressas. */
function lerEnv() {
  const arq = path.join(RAIZ, ".env.local");
  if (!existsSync(arq)) throw new Error("sem .env.local: este roteiro fala com o banco de verdade");
  const env = {};
  for (const l of readFileSync(arq, "utf8").split(/\r?\n/)) {
    const m = /^\s*(VITE_SUPABASE_\w+)\s*=\s*(.*?)\s*$/.exec(l);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw new Error(".env.local sem as duas variáveis");
  return { url: env.VITE_SUPABASE_URL.replace(/\/+$/, ""), chave: env.VITE_SUPABASE_ANON_KEY };
}
const SB = lerEnv();
const esconder = (texto) => String(texto ?? "").split(SB.chave).join("<chave>").split(token ?? "\u0000").join(`<token ${curto}>`);

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${esconder(JSON.stringify(real))} != ${esconder(JSON.stringify(esp))}`);
};
const relatorio = { url: `${BASE}/Ficha/<token ${curto}>`, espera, rest: {}, privacidade: {}, telas: {}, armazenamento: {} };

/* ---------------------------------------------------------------- REST como anon (passos 8, 9 e 14) */

async function rest(caminho, { metodo = "POST", corpo, bearer = false, cabecalhos = {} } = {}) {
  const h = { apikey: SB.chave, "Content-Type": "application/json", Accept: "application/json", ...cabecalhos };
  if (bearer) h.Authorization = `Bearer ${SB.chave}`;
  const r = await fetch(`${SB.url}${caminho}`, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
  const texto = await r.text();
  let json;
  try { json = JSON.parse(texto); } catch { json = undefined; }
  return { status: r.status, json, texto };
}
const resumo = (r) => ({ status: r.status, corpo: esconder(r.texto).slice(0, 300) });

const rpc = (nome, ...valores) => rest(`/rest/v1/rpc/${nome}`, { corpo: C.corpoDaRpc(nome, ...valores) });

/* A leitura só com `apikey` (passo 14). */
const leitura = await rpc(C.RPC.LER, token);
relatorio.rest.leituraSoApikey = { status: leitura.status, tipo: leitura.json === null ? "null" : typeof leitura.json };
t("leitura só com apikey responde 200", leitura.status, 200);
if (espera === "pronta") t("e devolve a ficha", [leitura.json?.versao, typeof leitura.json?.ficha], [C.VERSAO_CONTRATO, "object"]);
else t("e devolve null (recusa uniforme)", leitura.json, null);

/* A chave publicável como Bearer. O guia (seção 10, E4-1) dizia que ela é recusada no Authorization. No banco real, em
   2026-12-02, o pedido com `apikey` MAIS o Bearer respondeu 200, e só o Bearer, sem `apikey`, respondeu 401. Fica
   registrado, sem passar nem falhar: a página manda só o `apikey`, que é o que o passo 14 prova. */
const comBearer = await rest(`/rest/v1/rpc/${C.RPC.LER}`, { corpo: C.corpoDaRpc(C.RPC.LER, token), bearer: true });
relatorio.rest.leituraApikeyMaisBearer = resumo(comBearer);
const soBearer = await fetch(`${SB.url}/rest/v1/rpc/${C.RPC.LER}`, {
  method: "POST", headers: { Authorization: `Bearer ${SB.chave}`, "Content-Type": "application/json" }, body: JSON.stringify(C.corpoDaRpc(C.RPC.LER, token)),
});
relatorio.rest.leituraSoBearer = { status: soBearer.status, corpo: esconder(await soBearer.text()).slice(0, 300) };

/* As recusas uniformes: token curto e token inexistente dão o mesmo null. */
for (const [nome, tk] of [["curto", "x"], ["inexistente", "A".repeat(43)]]) {
  const r = await rpc(C.RPC.LER, tk);
  relatorio.rest[`leitura ${nome}`] = resumo(r);
  t(`leitura de token ${nome}: 200 e null`, [r.status, r.json], [200, null]);
}

/* As três funções do dono, como anon (passo 8). Chave e id de mentira: mesmo se passassem, não achariam ficha. */
for (const nome of [C.RPC.CRIAR, C.RPC.TROCAR, C.RPC.REVOGAR, C.RPC.LINK_DA_FICHA]) {
  const r = await rpc(nome, "fm_creatures_player_v1", "e5-anon-nao-existe");
  relatorio.rest[nome] = resumo(r);
  t(`${nome} como anon é recusada`, r.status >= 400, true);
}
/* A tabela de fichas como anon: RLS, nenhuma linha (ou recusa). */
const fichas = await rest("/rest/v1/fichas?select=user_id,chave,id&limit=5", { metodo: "GET" });
relatorio.rest.fichas = resumo(fichas);
t("public.fichas como anon: nenhuma linha ou recusa", fichas.status >= 400 || (Array.isArray(fichas.json) && fichas.json.length === 0), true);
/* A tabela interna dos links não é exposta: nem em public, nem pedindo o esquema. */
const linksPublic = await rest("/rest/v1/links?select=token&limit=1", { metodo: "GET" });
const linksInterno = await rest("/rest/v1/links?select=token&limit=1", { metodo: "GET", cabecalhos: { "Accept-Profile": "link_interno" } });
relatorio.rest.linksEmPublic = resumo(linksPublic);
relatorio.rest.linksPedindoEsquema = resumo(linksInterno);
t("links não existe em public", linksPublic.status >= 400, true);
t("link_interno não é exposto", linksInterno.status >= 400, true);

/* A privacidade da resposta (passo 9). */
if (espera === "pronta" && leitura.json?.ficha) {
  const ficha = leitura.json.ficha;
  const texto = JSON.stringify(leitura.json);
  const topo = Object.keys(leitura.json).sort();
  const chaves = Object.keys(ficha).sort();
  relatorio.privacidade = { topoDaResposta: topo, chavesDaFicha: chaves, atualizadoEm: leitura.json.atualizadoEm };
  t("topo da resposta", topo, ["atualizadoEm", "ficha", "versao"]);
  t("nenhum campo de CAMPOS_SAEM", chaves.filter((k) => CAMPOS_SAEM.includes(k)), []);
  t("sem user_id, chave, e-mail ou token em lugar nenhum", [
    /"user_id"|"userId"/.test(texto), /fm_creatures_\w+_v1/.test(texto), /[\w.+-]+@[\w-]+\.[\w.]+/.test(texto), texto.includes(token),
  ], [false, false, false, false]);
  t("sem id real (a ficha chega sem id)", "id" in ficha, false);
  t("sem anotações, combate, pasta e sessão", ["narratorNotes", "combatState", "combate", "folderId", "buffsSessao", "sessao"].filter((k) => k in ficha), []);
  t("rulesVersion aceito", C.VERSOES_ACEITAS.includes(ficha.rulesVersion), true);
  t("hora no formato do contrato", /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(leitura.json.atualizadoEm), true);
  if (nomeEsperado) t("o nome da resposta", ficha.name, nomeEsperado);
  if (desde) t("atualizadoEm mais novo que --desde", Date.parse(leitura.json.atualizadoEm) > Date.parse(desde), true);
}

/* ---------------------------------------------------------------- a página (passos 3, 6, 7, 10, 18 e 19) */

const TELAS = {
  "375": { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  "1280": { viewport: { width: 1280, height: 800 } },
};

/* O armazenamento cru do visitante, lido de uma página sem o JavaScript do site (dentro do app o armazém intercepta). */
async function armazenamento(ctx) {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/favicon.svg`);
  const foto = await page.evaluate(async () => {
    const local = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); local[k] = localStorage.getItem(k); }
    const bancos = (await indexedDB.databases()).map((b) => b.name).sort();
    const idb = {};
    for (const nome of bancos) {
      const db = await new Promise((res, rej) => { const p = indexedDB.open(nome); p.onsuccess = () => res(p.result); p.onerror = () => rej(p.error); });
      for (const loja of db.objectStoreNames) {
        idb[`${nome}/${loja}`] = await new Promise((res, rej) => {
          const p = db.transaction(loja).objectStore(loja).getAll();
          p.onsuccess = () => res(JSON.stringify(p.result));
          p.onerror = () => rej(p.error);
        });
      }
      db.close();
    }
    return { local, bancos, idb };
  });
  await page.close();
  return foto;
}

const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [tela, opcoesTela] of Object.entries(TELAS)) {
    const ctx = await browser.newContext({ ...opcoesTela, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
    const pedidosRpc = [];
    const externos = [];
    ctx.on("request", async (pedido) => {
      const u = new URL(pedido.url());
      if (u.pathname === `/rest/v1/rpc/${C.RPC.LER}` && pedido.method() === "POST") {
        const h = await pedido.allHeaders();
        // O Chrome relata `referer: ""` no pedido sem referência (o primeiro dos dois do StrictMode do dev): vazio é ausente.
        pedidosRpc.push({ apikey: !!h.apikey, authorization: "authorization" in h, cookie: "cookie" in h, referer: h.referer || null });
      } else if (!["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) && !/supabase\.co$/.test(u.hostname) && /^https?:$/.test(u.protocol)) {
        const h = await pedido.allHeaders();
        externos.push({ host: u.hostname, referer: h.referer ?? null });
      }
    });
    const antes = await armazenamento(ctx);
    const page = await ctx.newPage();
    const erros = [];
    page.on("pageerror", (e) => erros.push(`pageerror: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
    await page.goto(urlDoLink);
    const r = { erros };
    if (espera === "pronta") {
      await page.locator(".e-cabeca .e-nome").first().waitFor({ timeout: 90000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      const nome = (await page.locator(".e-cabeca .e-nome").first().innerText()).trim();
      const faixa = (await page.locator(".fl-faixa").innerText()).replace(/\s+/g, " ");
      r.nome = nome;
      r.faixa = faixa;
      if (nomeEsperado) t(`${tela}: o nome na ficha`, nome.toLowerCase(), nomeEsperado.toLowerCase());
      t(`${tela}: Só Leitura e Atualizada em`, [/só leitura/i.test(faixa), faixa.includes(C.TEXTOS.visitante.atualizadaEm)], [true, true]);
      t(`${tela}: sem Editar, Voltar, Aparência nem Encerrar Turno`,
        await page.getByRole("button", { name: /^(Editar|Editar no Criador|Editar no criador|Voltar|Aparência|Encerrar Meu Turno|Encerrar Turno)$/ }).count(), 0);
      t(`${tela}: não indexa`, await page.locator('meta[name="robots"]').last().getAttribute("content"), "noindex, nofollow");
      t(`${tela}: meta no-referrer`, await page.locator('meta[name="referrer"]').last().getAttribute("content"), "no-referrer");
      r.recursos = (await page.locator(".e-cabeca .e-recursos").first().innerText().catch(() => "")).replace(/\s+/g, " ");
      t(`${tela}: as Anotações do narrador não chegam`, /segredo/.test(await page.content()), false);
      const css = leitura.json?.ficha?.aparencia?.css ?? "";
      if (/url\(/.test(css)) {
        t(`${tela}: o CSS do dono entra na página`, await page.evaluate((trecho) => [...document.querySelectorAll("style")].some((s) => s.textContent.includes(trecho)), css.slice(0, 30)), true);
      }
      await page.screenshot({ path: path.join(PRINTS, `visitante-${tela}-${carimbo}.png`) });
      t(`${tela}: sem rolagem lateral`, await page.evaluate(() => document.documentElement.scrollWidth) <= opcoesTela.viewport.width, true);

      /* Passo 19: Densidade, painel de Efeitos e Estatísticas do Cabeçalho, e nada pode ir ao armazenamento. */
      const feito = [];
      await page.getByRole("button", { name: "Mais opções da ficha" }).first().click();
      const itens = await page.getByRole("menuitem").allInnerTexts();
      r.menu = itens;
      t(`${tela}: o menu não edita nem compartilha`, itens.filter((i) => /Editar|Aparência|Recurso Próprio|Compartilhar|Cofre|Protegido por Senha/.test(i)), []);
      const densidade = page.locator("[data-menu-densidade]").first();
      if (await densidade.count()) { await densidade.click(); feito.push("densidade"); } else await page.keyboard.press("Escape");
      const efeitos = page.locator('.fl-ficha button[aria-controls="g-painel"]').first();
      if (await efeitos.count() && await efeitos.isVisible()) { await efeitos.click(); await page.waitForTimeout(300); await efeitos.click(); feito.push("efeitos"); }
      await page.getByRole("button", { name: "Mais opções da ficha" }).first().click();
      const estat = page.locator("[data-menu-estatisticas]").first();
      if (await estat.count()) {
        await estat.click();
        const marca = page.locator("[data-estat-mostrar]").first();
        if (await marca.count()) { await marca.click(); await page.locator("[data-estat-fechar]").first().click(); feito.push("estatisticas"); }
      } else await page.keyboard.press("Escape");
      r.preferenciasMexidas = feito;
      await page.waitForTimeout(800);
    } else {
      await page.getByText(C.TEXTOS.visitante.indisponivel, { exact: true }).waitFor({ timeout: 60000 });
      r.aviso = (await page.locator(".fl-aviso").innerText()).replace(/\s+/g, " ");
      t(`${tela}: Link Indisponível com o ícone`, [r.aviso.includes(C.TEXTOS.visitante.indisponivel), await page.locator(".fl-aviso svg").count() > 0], [true, true]);
      t(`${tela}: nenhuma ficha desenhada`, await page.locator(".e-cabeca").count(), 0);
      await page.screenshot({ path: path.join(PRINTS, `indisponivel-${tela}-${carimbo}.png`) });
    }
    t(`${tela}: console sem erro`, erros, []);
    r.pedidosRpc = pedidosRpc;
    r.externos = externos;
    t(`${tela}: o pedido à leitura saiu`, pedidosRpc.length > 0, true);
    t(`${tela}: o pedido leva apikey e não leva Authorization, cookie nem referer`,
      pedidosRpc.every((p) => p.apikey && !p.authorization && !p.cookie && !p.referer), true);
    t(`${tela}: nenhum pedido externo leva o endereço no referer`, externos.filter((e) => e.referer).length, 0);
    await page.close();

    const depois = await armazenamento(ctx);
    const novas = Object.keys(depois.local).filter((k) => !(k in antes.local));
    const mudadas = Object.keys(antes.local).filter((k) => antes.local[k] !== depois.local[k]);
    const idbNovo = Object.keys(depois.idb).filter((k) => antes.idb[k] !== depois.idb[k]);
    relatorio.armazenamento[tela] = { novas, mudadas, bancosAntes: antes.bancos, bancosDepois: depois.bancos, idbMudou: idbNovo };
    t(`${tela}: nenhuma chave nova no localStorage`, novas, []);
    t(`${tela}: nenhuma chave mudada no localStorage`, mudadas, []);
    t(`${tela}: nenhum banco novo no IndexedDB`, depois.bancos, antes.bancos);
    t(`${tela}: nada mudado no IndexedDB`, idbNovo, []);
    t(`${tela}: nenhuma ficha, sessão ou chave do Afty`, Object.keys(depois.local).filter((k) => /^(fm_creatures_|fm_ficha_sessao_|afty_)/.test(k)), []);
    relatorio.telas[tela] = r;
    await ctx.close();
  }
} finally {
  await browser.close();
}

relatorio.resultado = { passaram: ok, falhas: bad };
const arquivo = path.join(SAIDA, `relatorio-${espera}-${carimbo}.json`);
writeFileSync(arquivo, esconder(JSON.stringify(relatorio, null, 1)));
console.log(esconder(JSON.stringify(relatorio, null, 1)));
console.log(`\nRelatório e prints em ${SAIDA}`);
if (bad.length) {
  console.log(`\nFALHAS (${bad.length}):`);
  for (const b of bad) console.log(`  ${b}`);
  process.exit(1);
}
console.log(`\nTODOS OS ${ok} ASSERTS PASSARAM`);

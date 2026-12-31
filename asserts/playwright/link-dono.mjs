/* Fichas por Link, etapa 3 (2026-12-02): o Compartilhar da Ficha G2 num build de PRODUÇÃO, no Chrome, sem conta.

   O roteiro faz os dois builds em pasta temporária (nunca no `dist/`), sobe o `vite preview` de cada um numa porta livre
   e derruba no fim:
     - "nuvem": `VITE_SUPABASE_*` de mentira, só no processo do build;
     - "local": as duas variáveis vazias, onde o item não pode existir.
   Nada sai para fora: todo pedido que não é do preview é cortado, e o do provedor de login é respondido aqui.
   O caminho COM conta (criar, trocar e revogar) é da etapa 5, contra o banco de verdade.

   Uso: node asserts/playwright/link-dono.mjs
   Ambiente: LINK_SAIDA (pasta de trabalho), LINK_SEM_BUILD=1 (reaproveita os builds), PW_PATH (o Playwright). */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")){for(const x of [\".js\",\".jsx\"]){try{return await n(s+x,c)}catch{}}}throw e}}",
  import.meta.url,
);
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = await import(process.env.PW_PATH
  ?? "file:///C:/Users/gabri/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs");

// A porta do motor primeiro, para montar o Encontro de mentira.
await import("../../src/systems/afty/afty-derive.js");
const { createBlankAfty } = await import("../../src/systems/afty/afty-schema.js");
const M = await import("../../src/systems/afty/encontros/modelo.js");
const C = await import("../../src/nuvem/link-contrato.js");
const { ENCONTRO_STATUS } = await import("../../src/systems/afty/encontros/afty-encontro.js");

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const SAIDA = path.resolve(process.env.LINK_SAIDA ?? path.join(os.tmpdir(), "fm-link-dono"));
const PRINTS = path.join(SAIDA, "prints");
mkdirSync(PRINTS, { recursive: true });
const VITE = path.join(RAIZ, "node_modules", "vite", "bin", "vite.js");
const URL_FALSA = "https://exemplo.supabase.co";
const CHAVE_FALSA = "sb_publishable_teste";
const T = C.TEXTOS.dono;

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* ---------------------------------------------------------------- os builds */

function construir(nome, url, chave) {
  const dir = path.join(SAIDA, `build-${nome}`);
  if (!(process.env.LINK_SEM_BUILD && existsSync(path.join(dir, "index.html")))) {
    const r = spawnSync(process.execPath, [VITE, "build", "--outDir", dir, "--emptyOutDir"], {
      cwd: RAIZ, encoding: "utf8", env: { ...process.env, VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: chave },
    });
    writeFileSync(path.join(SAIDA, `build-${nome}.txt`), `${r.stdout}\n${r.stderr}`);
    if (r.status !== 0) throw new Error(`build ${nome} falhou, ver ${SAIDA}`);
  }
  return dir;
}

const portaLivre = () => new Promise((resolve) => {
  const s = net.createServer();
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

const servidores = [];
async function servir(dir) {
  const porta = await portaLivre();
  const filho = spawn(process.execPath, [VITE, "preview", "--outDir", dir, "--port", String(porta), "--strictPort", "--host", "127.0.0.1"], { cwd: RAIZ, stdio: "ignore" });
  servidores.push(filho);
  const base = `http://127.0.0.1:${porta}`;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${base}/favicon.svg`)).ok) return base; } catch { /* ainda subindo */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("o preview não subiu");
}

/* ---------------------------------------------------------------- as fichas de mentira */

const nova = (id, name, mais = {}) => ({ ...createBlankAfty(), id, name, rulesVersion: "player", folderId: null, especializacoes: [{ id: "lutador", nivel: 5 }], ...mais });
const doJogador = nova("dono-p", "Itadori de Teste");
const gigante = nova("dono-g", "Ficha Gigante", { narratorNotes: "x".repeat(C.LIMITE_FICHA_NUVEM) });
const daGuilda = nova("dono-e", "Guildeira de Teste", { mesa: "eradeouro" });
const importada = nova("dono-r", "Afty na Biblioteca da 2.5.2", { rulesVersion: "afty" });

const combatente = M.criarPersonagem(doJogador, { chave: "fm_creatures_player_v1", id: "cmb-teste" });
const encontro = {
  ...M.criarEncontro({ id: "enc-teste", nome: "Mesa de Teste", grupo: "site" }),
  status: ENCONTRO_STATUS.ATIVO, combatentes: [combatente], ativoId: combatente.id,
};

const SEMENTE = {
  fm_creatures_player_v1: [doJogador, gigante],
  fm_creatures_eradeouro_v1: [daGuilda],
  fm_creatures_v1: [importada],
  afty_encontros_site_v1: [encontro],
};

/* ---------------------------------------------------------------- o navegador */

const browser = await chromium.launch({ channel: "chrome" });
const TELAS = {
  "375": { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  "1280": { viewport: { width: 1280, height: 800 } },
};

const pedidos = { login: [], banco: [], fora: [] };
async function contexto(tela, base) {
  const ctx = await browser.newContext({ ...TELAS[tela], locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block" });
  await ctx.route("**/*", async (rota) => {
    const url = new URL(rota.request().url());
    if (url.hostname === "127.0.0.1" || url.protocol === "data:" || url.protocol === "blob:") return rota.continue();
    if (url.origin === URL_FALSA && url.pathname === "/auth/v1/authorize") {
      pedidos.login.push(Object.fromEntries(url.searchParams));
      return rota.fulfill({ status: 200, contentType: "text/html", body: "<title>provedor</title>" });
    }
    if (url.origin === URL_FALSA) pedidos.banco.push(url.pathname);
    else if (!/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) pedidos.fora.push(url.href);
    return rota.abort();
  });
  // O armazenamento é semeado de uma página sem o JavaScript do site: o armazém migra para o IndexedDB na abertura.
  const page = await ctx.newPage();
  await page.goto(`${base}/favicon.svg`);
  await page.evaluate((semente) => {
    for (const [chave, valor] of Object.entries(semente)) localStorage.setItem(chave, JSON.stringify(valor));
  }, SEMENTE);
  await page.close();
  return ctx;
}

function vigiar(page) {
  const erros = [];
  page.on("pageerror", (e) => erros.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) erros.push(m.text()); });
  return erros;
}

const print = (page, nome, tela) => page.screenshot({ path: path.join(PRINTS, `${nome}-${tela}.png`) });
const largura = (page) => page.evaluate(() => document.documentElement.scrollWidth);
const pilha = (page) => page.evaluate(() => ({ n: history.state?.fm?.n ?? null, camada: !!history.state?.fm?.camada, tela: history.state?.fm?.tela?.name ?? null }));
const espera = (page, ms = 350) => page.waitForTimeout(ms);

const dialogo = (page) => page.locator("[data-compartilhar-estado]");
const menuDaFicha = (page) => page.getByRole("button", { name: "Mais opções da ficha" }).first();
const itens = (page) => page.locator(".e-menu [role=menuitem]").allInnerTexts();

async function abrirFicha(page, base, rota, nome) {
  await page.goto(`${base}${rota}`);
  await page.getByText(nome, { exact: true }).first().click({ timeout: 60000 });
  await page.locator(".e-cabeca .e-nome").first().waitFor({ timeout: 60000 });
  await page.waitForLoadState("networkidle");
}

async function abrirDialogo(page, estado) {
  await menuDaFicha(page).click();
  await page.locator("[data-menu-compartilhar]").click();
  await page.locator(`[data-compartilhar-estado="${estado}"]`).waitFor({ timeout: 20000 });
  await espera(page);
}

const fechou = async (page) => { await dialogo(page).waitFor({ state: "detached", timeout: 5000 }); await espera(page); };

try {
  console.log("Construindo os dois builds...");
  const base = await servir(construir("nuvem", URL_FALSA, CHAVE_FALSA));
  const semNuvem = await servir(construir("local", "", ""));

  for (const tela of Object.keys(TELAS)) {
    const celular = tela === "375";
    const ctx = await contexto(tela, base);
    const page = await ctx.newPage();
    const erros = vigiar(page);
    await abrirFicha(page, base, "/Jogador", doJogador.name);
    const naFicha = await pilha(page);
    t(`${tela}: a ficha está na pilha`, [naFicha.tela, naFicha.camada], ["aftyFicha", false]);

    /* o item do menu */
    await menuDaFicha(page).click();
    const menu = await itens(page);
    t(`${tela}: o item Compartilhar está no menu`, menu.includes(T.botao), true);
    t(`${tela}: o menu de sempre continua`, ["Histórico da Sessão", "Aparência", "Editar no Criador"].every((x) => menu.includes(x)), true);
    await print(page, "menu", tela);
    await page.keyboard.press("Escape");
    await espera(page);

    /* sem conta */
    await abrirDialogo(page, C.ESTADOS_DONO.SEM_CONTA);
    const texto = await dialogo(page).innerText();
    t(`${tela}: título e estado sem conta`, [T.titulo, T.sem_conta, "Entrar com Google", "Entrar com Discord", T.fechar].filter((x) => !texto.includes(x)), []);
    t(`${tela}: sem link e sem criar`, await page.locator("[data-compartilhar-url], [data-compartilhar-criar]").count(), 0);
    t(`${tela}: janela no computador, folha no celular`, await page.locator(".fl-compartilhar").getAttribute("data-modo"), celular ? "folha" : "janela");
    t(`${tela}: mora dentro da raiz da Ficha`, await dialogo(page).evaluate((el) => !!el.closest("#afty-ficha")), true);
    t(`${tela}: é um diálogo modal com nome`, await page.getByRole("dialog", { name: T.titulo }).count(), 1);
    t(`${tela}: o foco está no diálogo`, await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]")), true);
    t(`${tela}: sem rolagem lateral`, (await largura(page)) <= TELAS[tela].viewport.width, true);
    const caixa = await page.getByRole("dialog", { name: T.titulo }).boundingBox();
    t(`${tela}: o diálogo cabe na tela`, caixa.x >= 0 && caixa.x + caixa.width <= TELAS[tela].viewport.width + 0.5 && caixa.y + caixa.height <= TELAS[tela].viewport.height + 0.5, true);
    const alturas = await dialogo(page).locator("button").evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().height)));
    t(`${tela}: alvos de toque`, alturas.every((h) => h >= (celular ? 44 : 36)), true);
    t(`${tela}: nenhum botão quebra em duas linhas`, alturas.every((h) => h <= (celular ? 46 : 38)), true);
    await print(page, "sem-conta", tela);
    const aberto = await pilha(page);
    t(`${tela}: uma camada só, sem sobra do menu`, [aberto.n, aberto.camada], [naFicha.n + 1, true]);

    /* o foco fica preso */
    const fugas = [];
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press(i === 3 ? "Shift+Tab" : "Tab");
      fugas.push(await page.evaluate(() => !!document.activeElement?.closest("[role=dialog]")));
    }
    t(`${tela}: Tab não sai do diálogo`, fugas.every(Boolean), true);

    /* Voltar do aparelho: fecha só o diálogo, e o Voltar seguinte já sai da ficha */
    await page.goBack();
    await fechou(page);
    t(`${tela}: o Voltar fecha o diálogo e a ficha fica`, [await page.locator(".e-cabeca .e-nome").count() > 0, await pilha(page)], [true, naFicha]);
    await page.goBack();
    await page.locator(".e-cabeca").waitFor({ state: "detached", timeout: 10000 });
    t(`${tela}: o Voltar seguinte cai na lista, sem toque morto`, (await pilha(page)).tela, "dashboard");

    /* os outros jeitos de fechar */
    await page.getByText(doJogador.name, { exact: true }).first().click();
    await page.locator(".e-cabeca .e-nome").first().waitFor();
    await espera(page);
    const deNovo = await pilha(page);
    for (const [jeito, fechar] of [
      ["Esc", () => page.keyboard.press("Escape")],
      ["Fechar", () => page.locator("[data-compartilhar-fechar]").click()],
      ["o véu", () => page.mouse.click(8, 8)],
    ]) {
      await abrirDialogo(page, C.ESTADOS_DONO.SEM_CONTA);
      await fechar();
      await fechou(page);
      t(`${tela}: ${jeito} fecha e desfaz a camada`, await pilha(page), deNovo);
      t(`${tela}: ${jeito} devolve o foco ao menu`, await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Mais opções da ficha");
      t(`${tela}: ${jeito} destrava a rolagem`, await page.evaluate(() => document.body.style.overflow), "");
    }

    /* o login vai para o provedor e volta à mesma página */
    const antes = pedidos.login.length;
    await abrirDialogo(page, C.ESTADOS_DONO.SEM_CONTA);
    await page.getByRole("button", { name: "Entrar com Google" }).click();
    await page.waitForURL(/\/auth\/v1\/authorize/, { timeout: 20000 });
    const ida = pedidos.login[antes] ?? {};
    t(`${tela}: o Google volta à mesma página`, [ida.provider, ida.redirect_to], ["google", `${base}/Jogador`]);
    t(`${tela}: console sem erro`, erros, []);
    await page.close();

    /* ficha grande demais: o aviso aparece sem conta, e nenhum link */
    const grande = await ctx.newPage();
    const errosGrande = vigiar(grande);
    await abrirFicha(grande, base, "/Jogador", gigante.name);
    await abrirDialogo(grande, C.ESTADOS_DONO.GRANDE_DEMAIS);
    t(`${tela}: grande demais avisa com ícone`, [(await dialogo(grande).innerText()).includes(T.grande_demais), await dialogo(grande).locator(".fl-aviso svg").count()], [true, 1]);
    t(`${tela}: grande demais não oferece link`, await grande.locator("[data-compartilhar-url], [data-compartilhar-criar]").count(), 0);
    await print(grande, "grande-demais", tela);
    t(`${tela}: grande demais, console sem erro`, errosGrande, []);
    await grande.close();

    /* o Encontro: a Ficha embutida não compartilha */
    const luta = await ctx.newPage();
    const errosLuta = vigiar(luta);
    await luta.goto(`${base}/Jogador/Encontros/${encontro.id}`);
    const embutida = luta.locator('.e-ficha-g2[data-afty-embutida="sim"]');
    await luta.getByText(doJogador.name).first().waitFor({ timeout: 60000 });
    // No celular a Ficha do combatente da vez mora numa das abas da luta.
    if (celular) await luta.getByRole("tab", { name: "Ficha", exact: true }).or(luta.getByRole("button", { name: "Ficha", exact: true })).first().click();
    await embutida.first().waitFor({ timeout: 60000 });
    await luta.waitForLoadState("networkidle");
    await embutida.first().getByRole("button", { name: "Mais opções da ficha" }).click();
    const daLuta = await itens(luta);
    t(`${tela}: embutida no Encontro o menu abre sem Compartilhar`, [daLuta.includes("Histórico da Sessão"), daLuta.includes(T.botao), await luta.locator("[data-menu-compartilhar]").count()], [true, false, 0]);
    await print(luta, "encontro-embutida", tela);
    t(`${tela}: Encontro, console sem erro`, errosLuta, []);
    await luta.close();

    /* ficha do Afty guardada na biblioteca da 2.5.2: sem item */
    const velha = await ctx.newPage();
    const errosVelha = vigiar(velha);
    await abrirFicha(velha, base, "/Criatura", importada.name);
    await menuDaFicha(velha).click();
    t(`${tela}: na biblioteca da 2.5.2 não há item`, await velha.locator("[data-menu-compartilhar]").count(), 0);
    t(`${tela}: biblioteca da 2.5.2, console sem erro`, errosVelha, []);
    await velha.close();

    /* a Ficha Clássica (saída de emergência) recebe a mesma prop e não a usa */
    const classica = await ctx.newPage();
    const errosClassica = vigiar(classica);
    await classica.goto(`${base}/Jogador?ficha-g2=0`);
    await classica.getByText(doJogador.name, { exact: true }).first().click({ timeout: 60000 });
    await classica.locator("#afty-ficha").first().waitFor({ timeout: 60000 });
    await classica.waitForLoadState("networkidle");
    t(`${tela}: a Clássica é a que abriu`, await classica.locator("#afty-ficha:not(.e-ficha-g2)").count(), 1);
    t(`${tela}: a Clássica não tem Compartilhar`, [await classica.locator("[data-menu-compartilhar]").count(), await classica.getByText(T.botao, { exact: true }).count(), await classica.getByRole("button", { name: /Compartilhar/ }).count()], [0, 0, 0]);
    t(`${tela}: Clássica, console sem erro`, errosClassica, []);
    await classica.close();

    /* a Guilda (no celular, com a casca) */
    const guilda = await ctx.newPage();
    const errosGuilda = vigiar(guilda);
    await guilda.goto(`${base}/EraDeOuro`);
    await guilda.getByText(daGuilda.name, { exact: true }).first().waitFor({ timeout: 60000 });
    t(`${tela}: a lista da Guilda veio pela casca só no celular`, await guilda.locator(".fm-barra-inferior").count(), celular ? 1 : 0);
    await guilda.getByText(daGuilda.name, { exact: true }).first().click();
    await guilda.locator(".e-cabeca .e-nome").first().waitFor({ timeout: 60000 });
    await guilda.waitForLoadState("networkidle");
    const naGuilda = await pilha(guilda);
    await abrirDialogo(guilda, C.ESTADOS_DONO.SEM_CONTA);
    t(`${tela}: a Guilda tem o item e o diálogo abre`, (await dialogo(guilda).innerText()).includes(T.sem_conta), true);
    t(`${tela}: Guilda sem rolagem lateral`, (await largura(guilda)) <= TELAS[tela].viewport.width, true);
    await print(guilda, "guilda-sem-conta", tela);
    await guilda.goBack();
    await fechou(guilda);
    t(`${tela}: Guilda, o Voltar fecha o diálogo`, await pilha(guilda), naGuilda);
    t(`${tela}: Guilda, console sem erro`, errosGuilda, []);
    await guilda.close();
    await ctx.close();

    /* build sem a nuvem: nenhum item */
    const ctxLocal = await contexto(tela, semNuvem);
    const local = await ctxLocal.newPage();
    const errosLocal = vigiar(local);
    await abrirFicha(local, semNuvem, "/Jogador", doJogador.name);
    await menuDaFicha(local).click();
    t(`${tela}: sem as variáveis da nuvem não há item`, [(await itens(local)).includes("Editar no Criador"), await local.locator("[data-menu-compartilhar]").count()], [true, 0]);
    t(`${tela}: sem nuvem, console sem erro`, errosLocal, []);
    await ctxLocal.close();
  }

  t("sem conta, nada foi pedido ao banco", pedidos.banco, []);
  t("nenhum pedido para fora", pedidos.fora.filter((u) => !/vercel|\/_vercel\//.test(u)), []);
} catch (e) {
  bad.push(`o roteiro parou: ${e.stack ?? e}`);
} finally {
  await browser.close();
  for (const s of servidores) s.kill();
}

console.log(`Prints em ${PRINTS}`);
console.log(bad.length ? `FALHAS (${bad.length}), ${ok} passaram:\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;

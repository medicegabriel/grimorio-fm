/* Fichas por Link, etapa 2 (2026-12-02): a página do visitante num build de PRODUÇÃO, no Chrome, com o banco interceptado.

   O roteiro faz os dois builds em pasta temporária (nunca no `dist/`), sobe o `vite preview` de cada um e derruba no fim:
     - "nuvem": `VITE_SUPABASE_*` de mentira, e a RPC respondida por interceptação com os casos da etapa 0;
     - "local": as duas variáveis vazias, para o link sem nuvem e para a passada rápida nas outras rotas.
   ⚠ As variáveis vão SEMPRE no ambiente do processo do build: elas vencem o `.env.local`, se houver um na pasta.

   Uso: node asserts/playwright/link-pagina.mjs
   Ambiente: LINK_SAIDA (pasta de trabalho), LINK_SEM_BUILD=1 (reaproveita os builds), PW_PATH (o Playwright). */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")){for(const x of [\".js\",\".jsx\"]){try{return await n(s+x,c)}catch{}}}throw e}}",
  import.meta.url,
);
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const { chromium } = await import(process.env.PW_PATH
  ?? "file:///C:/Users/gabri/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs");

// A porta do motor primeiro, para o lado do dono das contas.
const { deriveAfty } = await import("../../src/systems/afty/afty-derive.js");
const { createBlankAfty, mesclaFichaAfty } = await import("../../src/systems/afty/afty-schema.js");
const { aplicarAddons, unirAddons } = await import("../../src/systems/afty/afty-addons.js");
const { sessaoEmBranco } = await import("../../src/systems/afty/ficha/ficha-sessao.js");
const { GUERRA_NATIVA } = await import("../../src/systems/eclesiastes/pacotes-nativos.js");
const { projetarFicha } = await import("../../src/nuvem/link-projecao.js");
const C = await import("../../src/nuvem/link-contrato.js");

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const SAIDA = path.resolve(process.env.LINK_SAIDA ?? path.join(os.tmpdir(), "fm-link-pagina"));
const PRINTS = path.join(SAIDA, "prints");
mkdirSync(PRINTS, { recursive: true });
const VITE = path.join(RAIZ, "node_modules", "vite", "bin", "vite.js");
const URL_FALSA = "https://exemplo.supabase.co";
const CHAVE_FALSA = "sb_publishable_teste";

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

const arquivosDoBuild = (dir) => readdirSync(path.join(dir, "assets")).map((f) => path.join(dir, "assets", f));

/* Nenhum valor de verdade pode estar no pacote. Os do `.env.local` são lidos aqui só para a comparação, e nunca impressos. */
function conferirSemNuvemDeVerdade(nome, dir) {
  const js = arquivosDoBuild(dir).filter((f) => f.endsWith(".js")).map((f) => readFileSync(f, "utf8")).join("\n");
  t(`build ${nome}: nenhum projeto Supabase de verdade`, /https:\/\/[a-z0-9]{15,}\.supabase\.co/.test(js), false);
  const local = path.join(RAIZ, ".env.local");
  if (existsSync(local)) {
    const valores = readFileSync(local, "utf8").split(/\r?\n/).map((l) => /^\s*VITE_SUPABASE_\w+\s*=\s*(.*?)\s*$/.exec(l)?.[1]?.replace(/^["']|["']$/g, "")).filter(Boolean);
    t(`build ${nome}: nada do .env.local`, valores.some((v) => js.includes(v)), false);
  }
  return js;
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

const casos = JSON.parse(readFileSync(new URL("../link-projecao-casos.json", import.meta.url), "utf8"));
const doCaso = (nome) => casos.casos.find((c) => c.nome === nome).esperado;
const resposta = (ficha) => ({ versao: C.VERSAO_CONTRATO, atualizadoEm: "2026-12-01T18:30:00.000Z", ficha });

/* O dono tem a ficha inteira, e o visitante recebe a projeção. As contas dos dois têm de bater. */
const donos = {
  guildaRica: {
    chave: "fm_creatures_eradeouro_v1",
    ficha: { ...createBlankAfty(), id: "dono-g", name: "Guildeira de Nome Comprido do Vale das Cerejeiras", rulesVersion: "player", mesa: "eradeouro", especializacoes: [{ id: "lutador", nivel: 10 }], narratorNotes: "segredo do narrador" },
  },
  eclRica: {
    chave: "fm_creatures_eclesiastes_v1",
    ficha: { ...createBlankAfty(), id: "dono-e", name: "Monge", rulesVersion: "player", edicaoDeRegras: "eclesiastes", especializacoes: [{ id: "lutador", nivel: 10 }], talentos: [`${GUERRA_NATIVA.id}:tal_sentidos_agucados`], narratorNotes: "segredo do narrador" },
  },
};
const contasDoDono = (ficha) => {
  aplicarAddons(unirAddons([ficha]).pacotes);
  const s = sessaoEmBranco(deriveAfty(mesclaFichaAfty(ficha)));
  return { hp: s.hpAtual, pe: s.peAtual };
};

const token = (nome) => nome.padEnd(43, "x").slice(0, 43);
const json = (status, corpo) => ({ status, contentType: "application/json", body: JSON.stringify(corpo) });
const FICHAS = {
  afty: doCaso("criatura do Afty com retrato, tema e addon neutro"),
  guilda: doCaso("ficha da Era de Ouro com mesa"),
  ecl: doCaso("ficha do Eclesiastes com edicaoDeRegras"),
  guildaRica: resposta(projetarFicha(donos.guildaRica.chave, donos.guildaRica.ficha)),
  eclRica: resposta(projetarFicha(donos.eclRica.chave, donos.eclRica.ficha)),
};
/* E4: o Cofre trancado viaja (é o blob cifrado), e o visitante não tem a senha. O tema do dono pinta a página do visitante. */
const CSS_DO_DONO = ".afty-ficha{outline:3px solid lime}";
FICHAS.cofre = resposta({ ...FICHAS.afty.ficha, name: "Cofrinho", cofre: { v: 1, blob: "AAAA", sal: "AAAA", iv: "AAAA" } });
FICHAS.temaDono = resposta({ ...FICHAS.afty.ficha, name: "Tema do Dono", aparencia: { presetId: "padrao", vars: {}, css: CSS_DO_DONO, ligado: true } });

/* Cada token responde pela sua fila: a última resposta se repete. */
const filas = new Map();
const responder = (nome, ...fila) => filas.set(token(nome), fila);
for (const [nome, r] of Object.entries(FICHAS)) responder(nome, json(200, r));
responder("nulo", json(200, null));
responder("volta", json(500, { message: "x" }), json(200, FICHAS.afty));
responder("cabo", "cortar");
responder("limite", json(429, { message: "x" }));
responder("versaoNova", json(200, { ...FICHAS.afty, versao: 2 }));
responder("ficha252", json(200, resposta({ rulesVersion: "2.5.2", name: "Antiga" })));
responder("semFuncao", json(404, { code: "PGRST202", message: "x" }));
responder("recarga", json(200, resposta({ ...FICHAS.afty.ficha, name: "Antes da Mesa" })), json(200, resposta({ ...FICHAS.afty.ficha, name: "Depois da Mesa" })));
responder("lenta", "esperar");

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

/* ---------------------------------------------------------------- o navegador */

const browser = await chromium.launch({ channel: "chrome" });
const TELAS = {
  "375": { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
  "1280": { viewport: { width: 1280, height: 800 } },
};

const pedidos = { rpc: [], retrato: [], fora: [], todos: [] };
async function contexto(tela) {
  const ctx = await browser.newContext({ ...TELAS[tela], locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const abertas = [];
  await ctx.route("**/*", async (rota) => {
    const pedido = rota.request();
    const url = new URL(pedido.url());
    pedidos.todos.push(url.href);
    if (url.hostname === "127.0.0.1" || url.protocol === "data:" || url.protocol === "blob:") return rota.continue();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST" };
    if (url.origin === URL_FALSA && url.pathname === `/rest/v1/rpc/${C.RPC.LER}`) {
      if (pedido.method() === "OPTIONS") return rota.fulfill({ status: 204, headers: cors });
      const { p_token } = JSON.parse(pedido.postData() ?? "{}");
      pedidos.rpc.push({ token: p_token, metodo: pedido.method(), cabecalhos: await pedido.allHeaders() });
      const fila = filas.get(p_token) ?? [json(200, null)];
      const r = fila.length > 1 ? fila.shift() : fila[0];
      if (r === "cortar") return rota.abort("connectionfailed");
      if (r === "esperar") { abertas.push(rota); return undefined; }
      return rota.fulfill({ ...r, headers: cors });
    }
    if (url.hostname === "exemplo.invalid") {
      pedidos.retrato.push({ url: url.href, referer: (await pedido.allHeaders()).referer ?? null });
      return rota.fulfill({ status: 200, contentType: "image/png", body: PNG });
    }
    if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return rota.continue();
    pedidos.fora.push(url.href);
    return rota.abort();
  });
  return ctx;
}

function vigiar(page) {
  const erros = [];
  page.on("pageerror", (e) => erros.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  return erros;
}
const semRecursoFalho = (erros) => erros.filter((e) => !/Failed to load resource/.test(e));

const print = (page, nome, tela) => page.screenshot({ path: path.join(PRINTS, `${nome}-${tela}.png`) });
const largura = (page) => page.evaluate(() => document.documentElement.scrollWidth);

/* O armazenamento CRU, lido de uma página sem JavaScript do site: dentro do app o armazém intercepta o `localStorage`. */
async function armazenamento(ctx, base, semear) {
  const page = await ctx.newPage();
  await page.goto(`${base}/favicon.svg`);
  if (semear) {
    await page.evaluate(() => {
      const tema = JSON.stringify({ presetId: "padrao", vars: {}, css: ".afty-ficha{outline:5px solid magenta}", fonte: null });
      localStorage.setItem("fm_ficha_tema_player_v1:global", tema);
      localStorage.setItem("fm_ficha_tema_afty_v1:global", tema);
      localStorage.setItem("fm_creatures_player_v1", JSON.stringify([{ id: "meu", name: "Ficha do Visitante" }]));
    });
  }
  const foto = await page.evaluate(async () => {
    const local = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); local[k] = localStorage.getItem(k); }
    const bancos = (await indexedDB.databases()).map((b) => b.name).sort();
    const idb = {};
    if (bancos.includes("fichafm")) {
      const db = await new Promise((res, rej) => { const p = indexedDB.open("fichafm"); p.onsuccess = () => res(p.result); p.onerror = () => rej(p.error); });
      for (const loja of db.objectStoreNames) {
        idb[loja] = await new Promise((res, rej) => { const p = db.transaction(loja).objectStore(loja).getAllKeys(); p.onsuccess = () => res(p.result.map(String)); p.onerror = () => rej(p.error); });
      }
      db.close();
    }
    return { local, bancos, idb };
  });
  await page.close();
  return foto;
}

const medidas = {};
try {
  console.log("Construindo os dois builds...");
  const dirNuvem = construir("nuvem", URL_FALSA, CHAVE_FALSA);
  const dirLocal = construir("local", "", "");
  const jsNuvem = conferirSemNuvemDeVerdade("nuvem", dirNuvem);
  const jsLocal = conferirSemNuvemDeVerdade("local", dirLocal);
  t("build nuvem leva a URL de mentira", jsNuvem.includes(URL_FALSA), true);
  t("build local não leva URL nem chave", [jsLocal.includes(URL_FALSA), jsLocal.includes(CHAVE_FALSA)], [false, false]);
  medidas.pedacoDaPagina = arquivosDoBuild(dirNuvem).filter((f) => /FichaPorLink-[^/\\]*\.(js|css)$/.test(f))
    .map((f) => { const b = readFileSync(f); return { arquivo: path.basename(f), bytes: b.length, gzip: gzipSync(b).length }; });
  const base = await servir(dirNuvem);

  /* ---------- as fichas ---------- */
  for (const tela of Object.keys(TELAS)) {
    const ctx = await contexto(tela);
    const antes = await armazenamento(ctx, base, true);
    for (const [nome, r] of Object.entries(FICHAS)) {
      const page = await ctx.newPage();
      const erros = vigiar(page);
      const baixados = [];
      page.on("response", (res) => { if (/\/assets\/.*\.(js|css)$/.test(res.url())) baixados.push(res); });
      await page.goto(`${base}/Ficha/${token(nome)}`);
      const dono = String(r.ficha.name);
      await page.locator(".e-cabeca .e-nome").first().waitFor({ timeout: 60000 });
      await page.waitForLoadState("networkidle");
      const rotulo = `${nome} ${tela}`;
      t(`${rotulo}: nome na ficha`, (await page.locator(".e-cabeca .e-nome").first().innerText()).trim().toLowerCase(), dono.toLowerCase());
      const faixa = await page.locator(".fl-faixa").innerText();
      t(`${rotulo}: a faixa`, [faixa.includes(`Ficha de ${dono}`), /só leitura/i.test(faixa), faixa.includes("Atualizada em"), faixa.includes("01/12/2026") || faixa.includes("30/11/2026"), faixa.includes(C.TEXTOS.visitante.abrirFichaFM)], [true, true, true, true, true]);
      t(`${rotulo}: o link da faixa vai para a raiz`, await page.locator(".fl-faixa a.fl-sair").getAttribute("href"), "/");
      t(`${rotulo}: título`, await page.title(), `${dono} · FichaFM`);
      t(`${rotulo}: não indexa`, await page.locator('meta[name="robots"]').last().getAttribute("content"), "noindex, nofollow");
      t(`${rotulo}: sem Editar, Voltar ou Aparência`, await page.getByRole("button", { name: /^(Editar|Editar no Criador|Editar no criador|Voltar|Aparência|Encerrar Meu Turno)$/ }).count(), 0);
      await print(page, `ficha-${nome}`, tela);
      t(`${rotulo}: sem rolagem lateral`, (await largura(page)) <= TELAS[tela].viewport.width, true);
      t(`${rotulo}: o tema do aparelho não entra`, await page.evaluate(() => [...document.querySelectorAll("style")].some((s) => s.textContent.includes("magenta"))), false);
      if (nome === "temaDono") t(`${rotulo}: o CSS do dono entra`, await page.evaluate(() => [...document.querySelectorAll("style")].some((s) => s.textContent.includes("solid lime"))), true);

      if (donos[nome]) {
        const contas = contasDoDono(donos[nome].ficha);
        const recursos = (await page.locator(".e-cabeca .e-recursos").first().innerText()).replace(/\s+/g, " ");
        medidas[`recursos ${rotulo}`] = { dono: contas, tela: recursos };
        t(`${rotulo}: a Vida é a do dono`, new RegExp(`\\b${contas.hp} ?/ ?${contas.hp}\\b`).test(recursos), true);
        t(`${rotulo}: a Energia é a do dono`, new RegExp(`\\b${contas.pe} ?/ ?${contas.pe}\\b`).test(recursos), true);
        t(`${rotulo}: as Anotações do narrador não chegam`, (await page.content()).includes("segredo do narrador"), false);
      }

      await page.getByRole("button", { name: "Mais opções da ficha" }).first().click();
      const itens = await page.getByRole("menuitem").allInnerTexts();
      medidas[`menu ${rotulo}`] = itens;
      t(`${rotulo}: o menu não edita`, itens.filter((i) => /Editar|Aparência|Recurso Próprio/.test(i)), []);
      t(`${rotulo}: o menu não oferece o Cofre`, itens.filter((i) => /Protegido por Senha|Cofre/.test(i)), []);
      /* Densidade e Efeitos mudam a tela do visitante e não gravam nada: a foto do armazenamento depois do laço confere. */
      const densidade = page.locator("[data-menu-densidade]").first();
      if (await densidade.count()) { await densidade.click(); medidas[`densidade ${rotulo}`] = "clicada"; } else await page.keyboard.press("Escape");
      const efeitos = page.locator('.fl-ficha button[aria-controls="g-painel"]').first();
      if (await efeitos.count() && await efeitos.isVisible()) { await efeitos.click(); await page.waitForTimeout(300); await efeitos.click(); medidas[`efeitos ${rotulo}`] = "clicado duas vezes"; }
      /* Estatísticas do Cabeçalho gravam na ficha pelo onSalvarPreferencias, que a página não passa: mudar uma não pode chegar ao aparelho. */
      await page.getByRole("button", { name: "Mais opções da ficha" }).first().click();
      const estat = page.locator("[data-menu-estatisticas]").first();
      if (await estat.count()) {
        await estat.click();
        const marca = page.locator("[data-estat-mostrar]").first();
        if (await marca.count()) { await marca.click(); await page.locator("[data-estat-fechar]").first().click(); medidas[`estatisticas ${rotulo}`] = "trocada"; }
      } else await page.keyboard.press("Escape");

      /* Todas as abas, com erro e largura conferidos em cada uma. */
      const abas = page.locator('.fl-ficha [role="tab"]');
      const nomes = [];
      const largas = [];
      let texto = "";
      for (let i = 0; i < await abas.count(); i++) {
        const aba = abas.nth(i);
        if (!(await aba.isVisible())) continue;
        const n = (await aba.innerText()).trim() || (await aba.getAttribute("aria-label")) || String(i);
        await aba.click();
        await page.waitForTimeout(350);
        nomes.push(n.replace(/\s+/g, " "));
        texto += `\n${await page.locator(".fl-ficha").innerText()}`;
        if ((await largura(page)) > TELAS[tela].viewport.width) largas.push(n);
      }
      medidas[`abas ${rotulo}`] = nomes;
      t(`${rotulo}: tem abas`, nomes.length > 0, true);
      t(`${rotulo}: nenhuma aba abre rolagem lateral`, largas, []);
      if (nome === "guildaRica") t(`${rotulo}: as perícias nativas da Guilda aparecem`, [/guerra/i.test(texto), /nobreza/i.test(texto)], [true, true]);
      if (nome === "eclRica") t(`${rotulo}: o Talento do pacote nativo do Eclesiastes aparece`, /sentidos aguçados/i.test(texto), true);

      if (nome === "guildaRica") {
        let total = 0;
        let comprimido = 0;
        for (const res of baixados) { const b = await res.body().catch(() => null); if (b) { total += b.length; comprimido += gzipSync(b).length; } }
        medidas[`baixado na visita ${tela}`] = { arquivos: baixados.length, bytes: total, gzip: comprimido, app: baixados.map((x) => x.url().split("/").pop()).filter((x) => /^(App|CentralDeJogo|nuvem-sync|nuvem-mudanca|AftyCreatureBuilder)-/.test(x)) };
        t(`${rotulo}: não baixa o App, a Central, o criador nem a nuvem pessoal`, medidas[`baixado na visita ${tela}`].app, []);
      }
      t(`${rotulo}: console sem erro`, erros, []);
      await page.close();
    }
    const depois = await armazenamento(ctx, base, false);
    const novas = Object.keys(depois.local).filter((k) => !(k in antes.local));
    const mudadas = Object.keys(antes.local).filter((k) => antes.local[k] !== depois.local[k]);
    medidas[`armazenamento ${tela}`] = { novas, mudadas, bancos: [antes.bancos, depois.bancos], idb: depois.idb };
    t(`${tela}: nenhuma chave de ficha, sessão ou afty nova`, novas.filter((k) => /^(fm_creatures_|fm_ficha_sessao_|afty_)/.test(k)), []);
    t(`${tela}: nada do que o aparelho tinha mudou`, mudadas, []);
    t(`${tela}: nenhuma chave nova`, novas, []);
    t(`${tela}: o IndexedDB não ganha nada`, [depois.bancos, depois.idb], [antes.bancos, antes.idb]);
    await ctx.close();
  }

  /* ---------- os estados ---------- */
  const V = C.TEXTOS.visitante;
  for (const tela of Object.keys(TELAS)) {
    const ctx = await contexto(tela);
    const abrir = async (caminho) => {
      const page = await ctx.newPage();
      const erros = vigiar(page);
      await page.goto(`${base}${caminho}`);
      return { page, erros };
    };
    const aviso = async (nome, caminho, texto, botao) => {
      const antesDe = pedidos.rpc.length;
      const { page, erros } = await abrir(caminho);
      await page.getByRole("alert").waitFor({ timeout: 30000 });
      await page.waitForLoadState("networkidle");
      t(`${nome} ${tela}: o texto do contrato`, (await page.getByRole("alert").innerText()).trim(), texto);
      t(`${nome} ${tela}: a saída`, (await page.locator(".fl-botao").innerText()).trim().toLowerCase(), botao.toLowerCase());
      t(`${nome} ${tela}: título`, await page.title(), "FichaFM");
      t(`${nome} ${tela}: ícone de aviso`, await page.locator(".fl-aviso svg.fl-aviso-icone").count(), 1);
      t(`${nome} ${tela}: sem rolagem lateral`, (await largura(page)) <= TELAS[tela].viewport.width, true);
      t(`${nome} ${tela}: console sem erro`, semRecursoFalho(erros), []);
      await print(page, `estado-${nome}`, tela);
      return { page, feitos: pedidos.rpc.length - antesDe };
    };

    let r = await aviso("indisponivel", `/Ficha/${token("nulo")}`, V.indisponivel, V.abrirFichaFM);
    t(`indisponivel ${tela}: um pedido`, r.feitos, 1);
    await r.page.close();
    for (const [nome, caminho] of [["tokenCortado", "/Ficha/cortado"], ["semToken", "/Ficha"], ["minusculo", "/ficha/abc/def"]]) {
      r = await aviso(nome, caminho, V.indisponivel, V.abrirFichaFM);
      t(`${nome} ${tela}: nenhum pedido ao banco`, r.feitos, 0);
      await r.page.close();
    }
    r = await aviso("semFuncao", `/Ficha/${token("semFuncao")}`, V.indisponivel, V.abrirFichaFM);
    await r.page.close();
    r = await aviso("semConexao", `/Ficha/${token("cabo")}`, V.sem_conexao, V.tentarDeNovo);
    await r.page.close();
    r = await aviso("limite", `/Ficha/${token("limite")}`, V.sem_conexao, V.tentarDeNovo);
    await r.page.close();
    responder("volta", json(500, { message: "x" }), json(200, FICHAS.afty));
    r = await aviso("volta", `/Ficha/${token("volta")}`, V.sem_conexao, V.tentarDeNovo);
    const antesDeTentar = pedidos.rpc.length;
    await r.page.getByRole("button", { name: V.tentarDeNovo }).click();
    await r.page.locator(".e-cabeca .e-nome").first().waitFor({ timeout: 60000 });
    t(`volta ${tela}: Tentar de Novo refaz a leitura e abre`, pedidos.rpc.length - antesDeTentar, 1);
    await r.page.close();
    r = await aviso("versaoNova", `/Ficha/${token("versaoNova")}`, V.versao_nova, V.tentarDeNovo);
    await r.page.close();
    r = await aviso("ficha252", `/Ficha/${token("ficha252")}`, V.versao_nova, V.tentarDeNovo);
    await r.page.close();

    responder("recarga", json(200, resposta({ ...FICHAS.afty.ficha, name: "Antes da Mesa" })), json(200, resposta({ ...FICHAS.afty.ficha, name: "Depois da Mesa" })));
    {
      const { page, erros } = await abrir(`/Ficha/${token("recarga")}`);
      await page.waitForFunction(() => document.title === "Antes da Mesa · FichaFM", null, { timeout: 60000 });
      await page.reload();
      await page.waitForFunction(() => document.title === "Depois da Mesa · FichaFM", null, { timeout: 60000 });
      t(`recarregar ${tela}: mostra a última versão`, await page.locator(".e-cabeca .e-nome").first().innerText().then((x) => x.toLowerCase()), "depois da mesa");
      t(`recarregar ${tela}: console sem erro`, erros, []);
      await page.close();
    }
    {
      const { page, erros } = await abrir(`/Ficha/${token("lenta")}`);
      await page.getByRole("status").filter({ hasText: V.carregando }).waitFor({ timeout: 30000 });
      await page.waitForTimeout(500);
      await print(page, "estado-carregando", tela);
      t(`carregando ${tela}: sem rolagem lateral`, (await largura(page)) <= TELAS[tela].viewport.width, true);
      t(`carregando ${tela}: console sem erro`, erros, []);
      await page.close();
    }
    await ctx.close();
  }

  t("o pedido é POST", [...new Set(pedidos.rpc.map((p) => p.metodo))], ["POST"]);
  t("vai com a apikey", [...new Set(pedidos.rpc.map((p) => p.cabecalhos.apikey))], [CHAVE_FALSA]);
  t("sem Authorization, cookie ou referer", pedidos.rpc.filter((p) => p.cabecalhos.authorization || p.cabecalhos.cookie || p.cabecalhos.referer).length, 0);
  t("o retrato externo é pedido", pedidos.retrato.length > 0, true);
  t("e não recebe o endereço com o token", pedidos.retrato.filter((p) => p.referer).length, 0);
  t("nenhum pedido ao Analytics", pedidos.todos.filter((u) => /_vercel\/(insights|speed)|vercel-insights|va\.vercel/.test(u)), []);
  t("nenhum pedido a outro lugar", pedidos.fora, []);

  /* ---------- o build sem nuvem e as outras rotas ---------- */
  const local = await servir(dirLocal);
  {
    const ctx = await contexto("375");
    const page = await ctx.newPage();
    const erros = vigiar(page);
    const antesDe = pedidos.rpc.length;
    await page.goto(`${local}/Ficha/${token("afty")}`);
    await page.getByRole("alert").waitFor({ timeout: 30000 });
    t("sem nuvem: Link Indisponível", (await page.getByRole("alert").innerText()).trim(), V.indisponivel);
    t("sem nuvem: nenhum pedido", pedidos.rpc.length - antesDe, 0);
    t("sem nuvem: console sem erro", erros, []);
    await ctx.close();
  }
  for (const rota of ["/", "/Comunidade", "/Jogador", "/Afty", "/EraDeOuro", "/Eclesiastes", "/Sala/K7QX2M"]) {
    const ctx = await contexto("1280");
    const page = await ctx.newPage();
    const erros = vigiar(page);
    const baixados = [];
    const falhos = [];
    page.on("request", (p) => baixados.push(p.url()));
    page.on("response", (res) => { if (res.status() >= 400) falhos.push(new URL(res.url()).pathname); });
    await page.goto(`${local}${rota}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);
    const texto = (await page.locator("body").innerText()).trim();
    medidas[`rota ${rota}`] = { titulo: await page.title(), inicio: texto.slice(0, 90).replace(/\s+/g, " "), falhos };
    // A Sala sem nuvem é uma tela de duas palavras ("Nuvem Desligada"), as outras têm bem mais que isso.
    t(`rota ${rota}: desenha`, rota.startsWith("/Sala/") ? /Nuvem Desligada/.test(texto) : texto.length > 40, true);
    t(`rota ${rota}: não é a página do link`, [await page.locator(".fl-pagina").count(), baixados.filter((u) => /FichaPorLink/.test(u)).length], [0, 0]);
    // O `/_vercel/insights` só existe na Vercel: no preview, o Analytics do App e da Central dá 404.
    t(`rota ${rota}: só o Analytics falta no preview`, falhos.filter((p) => !p.startsWith("/_vercel/")), []);
    t(`rota ${rota}: console sem erro`, falhos.length ? semRecursoFalho(erros) : erros, []);
    await print(page, `rota${rota.replace(/\W+/g, "-")}`, "1280");
    await ctx.close();
  }
} finally {
  await browser.close();
  for (const s of servidores) s.kill();
}

writeFileSync(path.join(SAIDA, "medidas.json"), JSON.stringify(medidas, null, 2));
console.log(`Saída em ${SAIDA}`);
console.log(bad.length ? `FALHAS (${bad.length}, ${ok} certos):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;

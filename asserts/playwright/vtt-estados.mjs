/* T-48: os cinco estados e a acessibilidade da moldura do mapa (normas de design, seções 7 e 11).
   node asserts/playwright/vtt-estados.mjs <build isolado> [<pasta do playwright>] */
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
  if (caminho.startsWith("/_vercel/")) { res.writeHead(200, { "Content-Type": "text/javascript" }).end(""); return; }
  let arquivo = resolve(dist, "." + caminho);
  if (!arquivo.startsWith(dist) || !existsSync(arquivo) || statSync(arquivo).isDirectory()) arquivo = join(dist, "index.html");
  res.setHeader("Content-Type", tipos[extname(arquivo)] ?? "application/octet-stream");
  res.end(readFileSync(arquivo));
});
await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${servidor.address().port}`;

function semente(nomes, noMapa = nomes.length, { status = null, semCena = false } = {}) {
  const id = "pw_estados";
  const combatentes = nomes.map((nome, i) => criarMarcador({ id: `c${i}`, nome, lado: i % 2 ? "inimigo" : "jogador" }));
  const cena = normalizarCena({ id: "cena_estados", nome: "Pátio", grade: { celulaPx: 70 }, pisos: [{ id: "terreo", nome: "Térreo", ordem: 0 }] });
  const tokens = Object.fromEntries(combatentes.slice(0, noMapa).map((c, i) => [c.id, { cenaId: cena.id, piso: "terreo", x: 35 + 70 * i, y: 35, versao: 1 }]));
  const encontro = { ...criarEncontro({ nome: "Estados", grupo: "afty", id }), combatentes, ...(status && { status }) };
  const outra = normalizarCena({ id: "cena_outra", nome: "Outra", pisos: [{ id: "terreo", nome: "Térreo", ordem: 0 }] });
  return [
    [CHAVE_LISTA.afty, JSON.stringify([encontro])],
    [chaveDaCena(cena.id), JSON.stringify(cena)],
    [chaveDaCena(outra.id), JSON.stringify(outra)],
    ...(semCena ? [] : [[chaveDoVtt(id), JSON.stringify(normalizarChaveVtt({ encontroId: id, cenaAtiva: cena.id, tokens }))]]),
  ];
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
let total = 0;
const ok = (valor, mensagem) => { total += 1; assert.ok(valor, mensagem); };
const igual = (real, esperado, mensagem) => { total += 1; assert.equal(real, esperado, mensagem); };

async function abrir(dados, { viewport = { width: 1280, height: 800 }, toque = false, antes = null, espera = ".vtt-palco", ...resto } = {}) {
  const contexto = await browser.newContext({ viewport, hasTouch: toque, isMobile: toque, serviceWorkers: "block", ...resto });
  await contexto.route("**/*", (r) => (r.request().url().startsWith(base) ? r.continue() : r.abort()));
  await contexto.addInitScript((lista) => {
    localStorage.setItem("dev_vtt", "1");
    if (sessionStorage.getItem("semeado")) return;
    for (const [k, v] of lista) localStorage.setItem(k, v);
    sessionStorage.setItem("semeado", "1");
  }, dados);
  const pagina = await contexto.newPage();
  if (antes) await antes(pagina);
  const erros = [];
  pagina.on("pageerror", (e) => erros.push(e.message));
  pagina.on("console", (m) => { if (m.type() === "error") erros.push(m.text()); });
  await pagina.goto(`${base}/Afty/Encontros/pw_estados`, { waitUntil: "load" });
  await pagina.locator(espera).first().waitFor({ timeout: 20000 });
  await pagina.waitForTimeout(600);
  return { pagina, erros, fechar: () => contexto.close() };
}
const focado = (pagina) => pagina.evaluate(() => {
  const el = document.activeElement;
  return el && el !== document.body ? el.getAttribute("aria-label") || el.textContent.trim() : "(body)";
});
/* Toda aba à vista: nenhuma passa da borda da sua lista. */
const abasCortadas = (pagina) => pagina.evaluate(() => [...document.querySelectorAll(".vtt-abas")].flatMap((lista) => {
  const l = lista.getBoundingClientRect();
  return [...lista.querySelectorAll(".vtt-aba")].filter((a) => { const r = a.getBoundingClientRect(); return r.right > l.right + 1 || r.left < l.left - 1; }).map((a) => a.dataset.aba);
}));

try {
  /* Normal, no computador: teclado, menu do token e abas. */
  for (const largura of [1280, 900]) {
    const { pagina, erros, fechar } = await abrir(semente(["Ana", "Bruno"]), { viewport: { width: largura, height: 800 } });
    const botaoDoPainel = pagina.getByRole("button", { name: "Painel", exact: true });
    if (largura === 900) await botaoDoPainel.click();
    igual((await abasCortadas(pagina)).join(), "", `${largura}: abas cortadas`);
    await pagina.locator('.vtt-painel [role="tab"][aria-selected="true"]').focus();
    await pagina.locator(".vtt-painel").getByRole("button", { name: "Fechar", exact: true }).focus();
    await pagina.keyboard.press("Enter");
    await pagina.waitForTimeout(150);
    igual(await focado(pagina), "Painel", `${largura}: fechar o painel devolve o foco`);

    const token = pagina.locator(".vtt-so-leitor button").first();
    await token.focus();
    const caixa = await token.boundingBox();
    ok(caixa.width > 30 && caixa.height > 20, `${largura}: o token focado pelo teclado aparece`);
    for (const tecla of ["Shift+F10", "ContextMenu"]) {
      await token.focus();
      await pagina.keyboard.press(tecla);
      const menu = pagina.getByRole("menu", { name: "Menu do Token" });
      await menu.waitFor({ timeout: 3000 });
      ok(await pagina.evaluate(() => Boolean(document.activeElement?.closest('[role="menu"]'))), `${largura}: ${tecla} foca o menu`);
      await pagina.keyboard.press("Escape");
      await pagina.waitForTimeout(150);
      igual(await menu.count(), 0, `${largura}: Esc fecha o menu de ${tecla}`);
      ok((await focado(pagina)) !== "(body)", `${largura}: o foco volta depois do menu de ${tecla}`);
    }
    await token.focus();
    await pagina.keyboard.press("Shift+F10");
    await pagina.getByRole("menu", { name: "Menu do Token" }).waitFor({ timeout: 3000 });
    await pagina.getByRole("button", { name: "Começar", exact: true }).dispatchEvent("pointerdown");
    igual(await pagina.getByRole("menu", { name: "Menu do Token" }).count(), 0, `${largura}: toque fora fecha o menu`);
    igual(erros.join(" | "), "", `${largura}: console`);
    await fechar();
  }

  /* Vazio. */
  {
    const { pagina, erros, fechar } = await abrir(semente([]));
    ok(await pagina.getByText("Nenhum Token no Mapa", { exact: true }).isVisible(), "mapa vazio diz que está vazio");
    igual(erros.join(" | "), "", "vazio: console");
    await fechar();
  }

  /* Cheio, no celular: nomes compridos sem rolagem lateral, e o alvo de toque na folha. */
  {
    const nomes = Array.from({ length: 40 }, (_, i) => `Feiticeiro de Nome Extraordinariamente Comprido ${i}`);
    const { pagina, erros, fechar } = await abrir(semente(nomes, 8), { viewport: { width: 375, height: 812 }, toque: true });
    igual(await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, "375: sem rolagem lateral");
    await pagina.getByRole("button", { name: "Ferramentas", exact: true }).click();
    const folha = pagina.getByRole("dialog", { name: "Ferramentas" });
    await folha.waitFor({ timeout: 3000 });
    for (const botao of await folha.locator(".vtt-botao").all()) {
      const r = await botao.boundingBox();
      ok(r.height >= 43.5 && r.width >= 43.5, "375: alvo de toque de 44 px");
    }
    for (let i = 0; i < 40; i++) await pagina.keyboard.press("Tab");
    ok(await pagina.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))), "375: o Tab fica dentro da folha");
    igual(erros.join(" | "), "", "cheio: console");
    await fechar();
  }

  /* Nada cobre nada: a bandeja e o trilho rolam até o último, o menu cabe no mapa e as abas deixam o painel. */
  {
    const nomes = Array.from({ length: 40 }, (_, i) => `Token ${i}`);
    for (const [viewport, toque] of [[{ width: 375, height: 812 }, true], [{ width: 812, height: 375 }, true], [{ width: 1280, height: 800 }, false], [{ width: 900, height: 700 }, false]]) {
      const rotulo = `${viewport.width}x${viewport.height}`;
      const { pagina, erros, fechar } = await abrir(semente(nomes, 8), { viewport, toque });
      const alcanca = (seletor) => pagina.evaluate((s) => [...document.querySelectorAll(s)].filter((b) => {
        b.scrollIntoView({ block: "nearest", inline: "nearest" });
        const r = b.getBoundingClientRect();
        const no = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !(no && b.contains(no));
      }).map((b) => b.getAttribute("aria-label") || b.textContent.trim()), seletor);
      for (const seletor of [".vtt-camera button:not(:disabled)", ".vtt-abrir-folha", ".vtt-trilho button:not(:disabled)", '[aria-label="Fora do Mapa"] button']) {
        igual((await alcanca(seletor)).join(), "", `${rotulo}: coberto ou fora de alcance em ${seletor}`);
      }

      /* O menu do token junto de cada canto do mapa. */
      const area = await pagina.locator(".vtt-area").boundingBox();
      const token = pagina.locator(".vtt-so-leitor button").first();
      /* No meio pelo teclado, e junto do canto de baixo com o mouse (o foco no token centraliza a câmera nele). */
      for (const canto of [false, true]) {
        await token.focus();
        if (!canto) await pagina.keyboard.press("Shift+F10");
        else {
          await token.evaluate((b) => b.blur());
          const centro = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
          const alvo = { x: area.x + area.width - 80, y: area.y + area.height - 90 };
          const inicio = { x: area.x + area.width * 0.25, y: area.y + area.height * 0.2 };
          await pagina.mouse.move(inicio.x, inicio.y);
          await pagina.mouse.down();
          await pagina.mouse.move(inicio.x + alvo.x - centro.x, inicio.y + alvo.y - centro.y, { steps: 8 });
          await pagina.mouse.up();
          await pagina.waitForTimeout(200);
          await pagina.mouse.click(alvo.x, alvo.y, { button: "right" });
        }
        await pagina.waitForTimeout(400);
        const menu = pagina.getByRole("menu", { name: "Menu do Token" });
        const r = await menu.boundingBox();
        ok(r.x >= -0.5 && r.y >= -0.5 && r.x + r.width <= viewport.width + 0.5 && r.y + r.height <= viewport.height + 0.5,
          `${rotulo}: menu fora da janela ${JSON.stringify(r)}`);
        igual((await alcanca('[role="menu"][aria-label="Menu do Token"] [role="menuitem"]:not(:disabled)')).join(), "", `${rotulo}: item do menu fora de alcance`);
        await pagina.keyboard.press("Escape");
        await pagina.waitForTimeout(200);
      }

      if (viewport.width !== 375) {
        const botao = pagina.getByRole("button", { name: "Painel", exact: true });
        if ((await botao.getAttribute("aria-expanded")) !== "true") await botao.click();
        await pagina.waitForTimeout(300);
        const medida = await pagina.evaluate(() => ({
          painel: document.querySelector(".vtt-painel").clientHeight,
          abas: document.querySelector(".vtt-painel-topo").offsetHeight,
        }));
        if (process.env.VTT_VER) { console.log(rotulo, medida); await pagina.screenshot({ path: join(process.env.VTT_VER, `painel-${rotulo}.png`) }); }
        ok(medida.abas <= medida.painel / 2, `${rotulo}: as abas tomam ${medida.abas} de ${medida.painel} px do painel`);
        igual((await alcanca('.vtt-painel [role="tab"]:not(:disabled)')).join(), "", `${rotulo}: aba fora de alcance`);
      }
      igual(erros.join(" | "), "", `${rotulo}: console`);
      await fechar();
    }
  }

  /* Erro: o painel que não baixa, e o mapa sem desenho nenhum. */
  {
    const { pagina, fechar } = await abrir(semente(["Ana"]), { antes: (p) => p.route(/PainelDasFerramentas.*\.js/, (r) => r.abort()) });
    await pagina.locator('[role="tab"][data-aba="ferramentas-do-mapa"]').click();
    const alerta = pagina.getByRole("alert").filter({ hasText: "Não Foi Possível Abrir o Painel" });
    await alerta.waitFor({ timeout: 5000 });
    ok(await alerta.getByRole("button", { name: "Recarregar", exact: true }).isVisible(), "painel com erro oferece Recarregar");
    await fechar();
  }
  {
    const semDesenho = (p) => p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (tipo, o) { return /webgl/.test(tipo) || o?.alpha === false ? null : original.call(this, tipo, o); };
    });
    const { pagina, fechar } = await abrir(semente(["Ana"]), { antes: semDesenho });
    const alerta = pagina.getByRole("alert").filter({ hasText: "Não Foi Possível Desenhar o Mapa" });
    await alerta.waitFor({ timeout: 10000 });
    ok(await alerta.getByRole("button", { name: "Recarregar", exact: true }).isVisible(), "mapa com erro oferece Recarregar");
    /* Indisponível: sem desenho a câmera apaga. */
    ok(await pagina.getByRole("button", { name: "Aproximar", exact: true }).isDisabled(), "sem desenho a câmera apaga");
    await fechar();
  }

  /* Canvas 2D, sem WebGL e com movimento reduzido: desenha e não erra. */
  {
    const semWebgl = (p) => p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (tipo, o) { return /webgl/.test(tipo) ? null : original.call(this, tipo, o); };
    });
    const { pagina, erros, fechar } = await abrir(semente(["Ana", "Bruno"]), { antes: semWebgl, reducedMotion: "reduce" });
    await pagina.getByRole("button", { name: "Ping", exact: true }).click();
    await pagina.locator(".vtt-palco").click({ position: { x: 300, y: 300 } });
    await pagina.waitForTimeout(500);
    igual(await pagina.getByRole("alert").count(), 0, "Canvas 2D: sem alerta");
    igual(erros.filter((e) => !/webgl/i.test(e)).join(" | "), "", "Canvas 2D: console");
    await fechar();
  }
  /* Encontro Finalizado: o mapa só lê (plano 2.2). */
  /* Cena e posições moram no armazém (IndexedDB): só o `getItem` as alcança, e enumerar o localStorage voltaria vazio. */
  const gravado = async (pagina) => {
    const valores = await pagina.evaluate((chaves) => chaves.map((k) => localStorage.getItem(k)), [chaveDaCena("cena_estados"), chaveDaCena("cena_outra"), chaveDoVtt("pw_estados")]);
    ok(valores.every((v) => v && v.length > 20), "a cena e as posições foram lidas");
    return valores.join("\n");
  };
  const botao = (pagina, nome) => pagina.getByRole("button", { name: nome, exact: true });
  const conferirLeitura = async (pagina, rotulo) => {
    for (const nome of ["Desenhar", "Notas", "Paredes", "Luzes", "Névoa", "Importar Mapa"]) {
      ok(await botao(pagina, nome).isDisabled(), `${rotulo}: ${nome} apagado`);
      igual(await botao(pagina, nome).getAttribute("aria-pressed"), "false", `${rotulo}: ${nome} desligado`);
    }
    for (const nome of ["Medir", "Área", "Ping", "Mover"]) ok(await botao(pagina, nome).isEnabled(), `${rotulo}: ${nome} continua`);
    for (const aba of ["paredes-e-luzes", "nevoa"]) ok(await pagina.locator(`.vtt-painel [data-aba="${aba}"]`).isDisabled(), `${rotulo}: aba ${aba} apagada`);
    ok(await botao(pagina, "Configurações do Encontro").isDisabled(), `${rotulo}: configurações apagadas`);
    for (const nome of ["Regiões", "Pausar Automação", "Desfazer Movimento"]) igual(await botao(pagina, nome).count(), 0, `${rotulo}: sem ${nome}`);
    ok(await botao(pagina, "Reabrir").isVisible(), `${rotulo}: Reabrir`);
  };
  {
    const { pagina, erros, fechar } = await abrir(semente(["Ana", "Bruno"], 1, { status: "finalizado" }));
    const antes = await gravado(pagina);
    await conferirLeitura(pagina, "finalizado");
    igual(await pagina.locator('[aria-label="Fora do Mapa"]').count(), 0, "finalizado: sem bandeja");
    const token = pagina.locator(".vtt-so-leitor button").first();
    await token.focus();
    await pagina.keyboard.press("ArrowRight");
    await pagina.keyboard.press("Shift+F10");
    const caixa = await pagina.locator(".vtt-palco").boundingBox();
    const meio = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
    await pagina.mouse.click(meio.x, meio.y, { button: "right" });
    await pagina.mouse.move(meio.x, meio.y);
    await pagina.mouse.down();
    await pagina.mouse.move(meio.x + 160, meio.y + 90, { steps: 6 });
    await pagina.mouse.up();
    await pagina.waitForTimeout(300);
    igual(await pagina.getByRole("menu", { name: "Menu do Token" }).count(), 0, "finalizado: sem menu do token");
    await botao(pagina, "Cenas Salvas").click();
    const cenas = pagina.getByRole("dialog", { name: "Cenas Salvas" });
    await cenas.getByRole("button", { name: "Levar Todos", exact: true }).waitFor({ timeout: 8000 });
    for (const nome of ["Levar Todos", "Levar Selecionados"]) ok(await cenas.getByRole("button", { name: nome, exact: true }).isDisabled(), `finalizado: ${nome} apagado`);
    igual(await gravado(pagina), antes, "finalizado: nada mudou no que está gravado");
    igual(erros.join(" | "), "", "finalizado: console");
    await fechar();
  }
  /* A ferramenta ligada e o painel aberto quando o Encontro é encerrado apagam na hora. */
  {
    const { pagina, erros, fechar } = await abrir(semente(["Ana", "Bruno"]));
    await botao(pagina, "Começar").click();
    await pagina.waitForTimeout(500);
    await botao(pagina, "Desenhar").click();
    await pagina.locator('.vtt-painel [data-aba="nevoa"]').click();
    await botao(pagina, "Encerrar").click();
    await pagina.getByRole("dialog").getByRole("button", { name: "Encerrar", exact: true }).click();
    await pagina.waitForTimeout(700);
    /* A aba aberta era a Névoa: o painel dela fecha. */
    igual(await pagina.locator(".vtt-painel").count(), 0, "ao encerrar: a Névoa fecha");
    await botao(pagina, "Reabrir").click();
    await pagina.waitForTimeout(500);
    igual(await botao(pagina, "Desenhar").getAttribute("aria-pressed"), "false", "ao reabrir: Desenhar não volta sozinho");
    ok(await botao(pagina, "Desenhar").isEnabled(), "ao reabrir: Desenhar volta a funcionar");
    igual(await pagina.locator(".vtt-painel").count(), 0, "ao reabrir: a Névoa não volta sozinha");
    await botao(pagina, "Encerrar").click();
    await pagina.getByRole("dialog").getByRole("button", { name: "Encerrar", exact: true }).click();
    await pagina.waitForTimeout(500);
    await botao(pagina, "Painel").click();
    await conferirLeitura(pagina, "ao encerrar");
    igual(erros.join(" | "), "", "ao encerrar: console");
    await fechar();
  }
  /* Finalizado sem cena: não se cria nem importa mapa depois do fim. */
  {
    const { pagina, erros, fechar } = await abrir(semente(["Ana"], 0, { status: "finalizado", semCena: true }), { espera: ".ec-topo" });
    for (const nome of ["Criar Cena", "Importar Mapa"]) ok(await botao(pagina, nome).isDisabled(), `sem cena: ${nome} apagado`);
    igual(erros.join(" | "), "", "sem cena: console");
    await fechar();
  }
  /* Vazio com ação: sem combatente o mapa leva à Lista, e com combatente fora do mapa a ação é a bandeja. */
  {
    const { pagina, erros, fechar } = await abrir(semente([]));
    await botao(pagina, "Adicionar Combatentes").click();
    ok(await pagina.getByRole("region", { name: "Adicionar ao Encontro" }).isVisible(), "vazio: Adicionar Combatentes abre a Lista");
    igual(erros.join(" | "), "", "vazio: console");
    await fechar();
  }
  {
    const { pagina, fechar } = await abrir(semente(["Ana"], 0));
    igual(await botao(pagina, "Adicionar Combatentes").count(), 0, "vazio: com combatente a ação é a bandeja");
    ok(await pagina.getByRole("group", { name: "Fora do Mapa" }).isVisible(), "vazio: a bandeja aparece");
    await fechar();
  }
  /* Paredes e Luzes sem nenhuma parede ou luz diz que está vazio e oferece as duas ferramentas. */
  {
    const { pagina, erros, fechar } = await abrir(semente(["Ana"]));
    await pagina.locator('.vtt-painel [data-aba="paredes-e-luzes"]').click();
    const painel = pagina.getByRole("tabpanel", { name: "Paredes e Luzes" });
    await painel.getByText("Nenhuma Parede ou Luz no Piso", { exact: true }).waitFor({ timeout: 8000 });
    await painel.getByRole("button", { name: "Paredes", exact: true }).click();
    igual(await botao(pagina, "Paredes").getAttribute("aria-pressed"), "true", "vazio: o botão do painel liga a ferramenta");
    igual(await painel.getByText("Nenhuma Parede ou Luz no Piso").count(), 0, "vazio: com a ferramenta ligada a mensagem sai");
    igual(erros.join(" | "), "", "paredes vazias: console");
    await fechar();
  }
  /* Teclado: o botão dos Livros não é parada do Tab sob o mapa, e as setas no campo Elevação são do campo. */
  {
    const { pagina, erros, fechar } = await abrir(semente(["Ana", "Bruno"]));
    const paradas = [];
    for (let i = 0; i < 60; i++) {
      await pagina.keyboard.press("Tab");
      paradas.push(await focado(pagina));
    }
    ok(!paradas.includes("Abrir documentos"), "teclado: o botão dos Livros sai do Tab sob o mapa");
    await pagina.locator(".vtt-so-leitor button").first().focus();
    await pagina.keyboard.press("Shift+F10");
    await pagina.getByRole("menu", { name: "Menu do Token" }).waitFor({ timeout: 3000 });
    await pagina.getByRole("menuitem", { name: "Elevação" }).click();
    const campo = pagina.locator('.vtt-menu input[type="number"]').first();
    await campo.focus();
    const antes = await campo.inputValue();
    await pagina.keyboard.press("ArrowUp");
    ok((await campo.inputValue()) !== antes, "teclado: a seta muda a Elevação");
    ok(await campo.evaluate((c) => c === document.activeElement), "teclado: o foco fica no campo");
    igual(erros.join(" | "), "", "teclado: console");
    await fechar();
  }
  console.log(`TODOS OS ${total} ASSERTS PASSARAM`);
} finally {
  await browser.close();
  servidor.close();
}

// T-08: o roteiro de medição. Ver LEIA.md.
// node prototipos/vtt-render/medir.mjs --dist <build> --saida <json> [--partes desempenho,folga,cpu,selecao,capturas]
//   [--perfis computador,computador1440,androidEmulado,androidEmuladoInteira] [--repeticoes 3] [--segundos 6] [--capturas <pasta>]
//   [--cdp http://localhost:9222]   (Chrome de um Android pelo adb: mede o aparelho de verdade)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { servir } from "./servir.mjs";

const args = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((p) => {
  const [chave, ...resto] = p.trim().split(" ");
  return [chave, resto.join(" ") || "1"];
}));
if (!args.dist) throw new Error("Passe --dist <pasta do build>");
const DIST = resolve(args.dist);
const SAIDA = args.saida ? resolve(args.saida) : null;
const CAPTURAS = args.capturas ? resolve(args.capturas) : null;
const PARTES = (args.partes ?? (args.cdp ? "desempenho" : "desempenho,folga,cpu,selecao,capturas")).split(",");
const REPETICOES = Number(args.repeticoes ?? 3);
const SEGUNDOS = Number(args.segundos ?? 6);
const PORTA = Number(args.porta ?? 5391);
const URL_BASE = `http://localhost:${PORTA}/`;
const DESENHISTAS = ["canvas2d", "pixijs"];
const OPERACOES = ["arrastar", "zoom", "token", "seguir"];

const PERFIS = {
  computador: { contexto: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }, cpu: 1 },
  computador1440: { contexto: { viewport: { width: 2560, height: 1300 }, deviceScaleFactor: 1 }, cpu: 1 },
  androidEmulado: { contexto: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, cpu: 4, versao: "jogadores" },
};
PERFIS.androidEmuladoInteira = { ...PERFIS.androidEmulado, versao: "inteira" };
// Pelo --cdp: o aparelho de verdade, nas duas versões da imagem.
PERFIS.androidReal = { contexto: {}, cpu: 1, versao: "jogadores" };
PERFIS.androidRealInteira = { contexto: {}, cpu: 1, versao: "inteira" };
const FLAGS_BASE = ["--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "--disable-features=CalculateNativeWinOcclusion"];

function acharPlaywright() {
  if (process.env.PLAYWRIGHT_DIR) return process.env.PLAYWRIGHT_DIR;
  const npx = join(process.env.LOCALAPPDATA ?? "", "npm-cache", "_npx");
  const achado = existsSync(npx) && readdirSync(npx).map((d) => join(npx, d, "node_modules", "playwright")).find((d) => existsSync(join(d, "index.mjs")));
  if (!achado) throw new Error("Playwright não encontrado no cache do npx. Defina PLAYWRIGHT_DIR.");
  return achado;
}
const { chromium } = await import(pathToFileURL(join(acharPlaywright(), "index.mjs")).href);

const erros = [];
const falhas = [];
const conferir = (nome, ok, detalhe) => {
  if (!ok) falhas.push(`${nome}: ${JSON.stringify(detalhe)}`);
};
const mediana = (lista) => {
  const o = lista.filter((v) => typeof v === "number").sort((a, b) => a - b);
  return o.length ? o[Math.floor((o.length - 1) / 2)] : null;
};

const abrirChrome = (flags = []) => chromium.launch({ channel: "chrome", headless: false, args: [...FLAGS_BASE, ...flags] });

async function abrirPagina(contexto, consulta, rotulo) {
  const pagina = await contexto.newPage();
  pagina.on("pageerror", (e) => erros.push(`${rotulo}: ${e.message}`));
  pagina.on("console", (m) => {
    // O aviso do WebGL perdido de propósito não é erro do protótipo.
    if (m.type() === "error") erros.push(`${rotulo}: ${m.text()}`);
  });
  await pagina.goto(`${URL_BASE}?painel=0&${consulta}`);
  await esperarBancada(pagina, rotulo);
  return pagina;
}

async function esperarBancada(pagina, rotulo) {
  await pagina.waitForFunction(() => window.bancada || window.erroDaBancada, null, { timeout: 120000 });
  const erro = await pagina.evaluate(() => window.erroDaBancada ?? null);
  if (erro) throw new Error(`${rotulo}: ${erro}`);
}

async function irPara(pagina, consulta, rotulo) {
  await pagina.goto(`${URL_BASE}?painel=0&${consulta}`);
  await esperarBancada(pagina, rotulo);
  return pagina.evaluate(() => window.bancada.marcas);
}

async function memoriaDosProcessos(navegador) {
  if (process.platform !== "win32") return null;
  const cdp = await navegador.newBrowserCDPSession();
  const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
  await cdp.detach();
  const ids = processInfo.map((p) => p.id).join(",");
  const saida = execFileSync("powershell", ["-NoProfile", "-Command", `Get-Process | Where-Object { @(${ids}) -contains $_.Id } | ForEach-Object { "$($_.Id) $($_.PrivateMemorySize64) $($_.WorkingSet64)" }`], { encoding: "utf8" });
  const porId = new Map(saida.trim().split(/\r?\n/).map((l) => l.split(" ").map(Number)).map(([id, privada, residente]) => [id, { privada, residente }]));
  const somar = (tipo, campo) => Math.round(processInfo.filter((p) => p.type === tipo).reduce((s, p) => s + (porId.get(p.id)?.[campo] ?? 0), 0) / 1048576);
  return {
    abaPrivadaMb: somar("renderer", "privada"),
    abaResidenteMb: somar("renderer", "residente"),
    gpuPrivadaMb: somar("GPU", "privada"),
  };
}

/** Uma aba vazia do mesmo Chrome, para ler o que a mesa acrescenta em cima dele. */
async function memoriaDaAbaVazia() {
  const navegador = await abrirChrome();
  const pagina = await (await navegador.newContext(PERFIS.computador.contexto)).newPage();
  await pagina.goto("about:blank");
  await pagina.waitForTimeout(1500);
  const r = await memoriaDosProcessos(navegador);
  await navegador.close();
  return r;
}

async function gerarMidiaSePreciso() {
  if (existsSync(join(DIST, "midia", "manifesto.json"))) return;
  mkdirSync(join(DIST, "midia"), { recursive: true });
  const navegador = await chromium.launch({ channel: "chrome" });
  const pagina = await navegador.newPage();
  await pagina.exposeFunction("salvar", (nome, base64) => writeFileSync(join(DIST, "midia", nome), Buffer.from(base64, "base64")));
  await pagina.goto(`${URL_BASE}?gerar=1`);
  await pagina.waitForFunction(() => window.gerarMidia);
  await pagina.evaluate(() => window.gerarMidia(window.salvar).then(() => true));
  await navegador.close();
}

/** O peso de cada desenhista no pacote, em KB comprimidos, seguindo o que cada um carrega de fato. */
async function pesoDosDesenhistas() {
  const navegador = await abrirChrome();
  const out = {};
  for (const d of DESENHISTAS) {
    const contexto = await navegador.newContext();
    const pagina = await contexto.newPage();
    const nomes = new Set();
    pagina.on("response", (r) => {
      const m = /\/assets\/([^?]+\.js)$/.exec(r.url());
      if (m) nomes.add(m[1]);
    });
    await pagina.goto(`${URL_BASE}?painel=0&d=${d}`);
    await esperarBancada(pagina, `peso ${d}`);
    out[d] = {
      arquivos: nomes.size,
      kbGzip: Math.round([...nomes].reduce((s, n) => s + gzipSync(readFileSync(join(DIST, "assets", n))).length, 0) / 102.4) / 10,
    };
    await contexto.close();
  }
  await navegador.close();
  return out;
}

async function medirDesenhista({ navegador, contexto, perfil, d, repeticao, primeira }) {
  const rotulo = `${perfil.nome} ${d} #${repeticao + 1}`;
  const base = `d=${d}&versao=${perfil.versao ?? "inteira"}`;
  const frear = async (aba) => {
    if (perfil.cpu <= 1) return;
    const cdp = await contexto.newCDPSession(aba);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: perfil.cpu });
  };
  const pagina = await abrirPagina(contexto, `${base}&vista=perto`, rotulo);
  const preparo = await pagina.evaluate(() => ({ marcas: window.bancada.marcas, daRede: window.bancada.veioDaRede }));
  await frear(pagina);
  const r = { preparoFrio: preparo };
  // Uma recarga fora da conta: a primeira depois de gravar a mídia paga o assentamento do IndexedDB.
  await irPara(pagina, `${base}&vista=perto`, rotulo);
  r.primeiraPintura = {
    perto: (await irPara(pagina, `${base}&vista=perto`, rotulo)),
    inteiro: (await irPara(pagina, `${base}&vista=inteiro`, rotulo)),
  };
  await irPara(pagina, `${base}&vista=perto`, rotulo);
  const info = await pagina.evaluate(() => ({ nome: window.bancada.desenhista.nome, faltas: window.bancada.faltas(), sonda: window.bancada.sonda, dpr: devicePixelRatio, tela: [innerWidth, innerHeight] }));
  conferir(`${rotulo} é o desenhista pedido`, info.nome === d, info.nome);
  conferir(`${rotulo} cumpre C-21`, info.faltas.length === 0, info.faltas);
  Object.assign(r, info);
  for (const op of OPERACOES) {
    r[op] = await pagina.evaluate(([nome, s]) => window.bancada.operacao(nome, s), [op, SEGUNDOS]);
    if (op === "zoom" && navegador) r.processos = await memoriaDosProcessos(navegador);
  }
  r.medidaDoContrato = await pagina.evaluate(() => window.bancada.medida());
  r.memoria = await pagina.evaluate(() => window.bancada.memoria());
  if (navegador) r.processosNoFim = await memoriaDosProcessos(navegador);
  const worker = primeira
    ? { visao: await pagina.evaluate(() => window.bancada.medirVisao(200)), projecao: await pagina.evaluate(() => window.bancada.medirProjecao(40)) }
    : null;
  await pagina.close();
  // Abrir o JPEG inteiro deixa 256 MB para trás: só depois das leituras de memória, numa aba nova.
  if (primeira && perfil.versao !== "jogadores") {
    const aba = await abrirPagina(contexto, `${base}&vista=perto`, rotulo);
    await frear(aba);
    r.primeiraPintura.doOriginal = await irPara(aba, `${base}&vista=perto&origem=original`, rotulo);
    await aba.close();
  }
  return { r, worker };
}

function juntar(corridas, abaVazia) {
  const campo = (f) => mediana(corridas.map(f));
  // Aba mais o que a mesa acrescenta no processo da GPU, o pico de cada corrida.
  const total = (p) => (p ? p.abaPrivadaMb + Math.max(0, p.gpuPrivadaMb - (abaVazia?.gpuPrivadaMb ?? 0)) : 0);
  const totais = corridas.map((c) => Math.max(total(c.processos), total(c.processosNoFim)) || null);
  const abas = corridas.map((c) => Math.max(c.processos?.abaPrivadaMb ?? 0, c.processosNoFim?.abaPrivadaMb ?? 0) || null);
  const out = {
    corridas: corridas.length,
    primeiraPinturaPertoMs: campo((c) => c.primeiraPintura.perto.primeiraPintura),
    primeiraPinturaInteiroMs: campo((c) => c.primeiraPintura.inteiro.primeiraPintura),
    primeiraPinturaDoOriginalMs: campo((c) => c.primeiraPintura.doOriginal?.primeiraPintura),
    imagensDoDesenhistaMb: campo((c) => c.memoria.imagensDoDesenhistaMb),
    medidaDoNavegadorMb: campo((c) => c.memoria.medidaDoNavegadorMb),
    abaPrivadaMb: mediana(abas),
    abaPrivadaPorCorridaMb: abas,
    abaMaisGpuMb: mediana(totais),
    abaMaisGpuPorCorridaMb: totais,
    gpuPrivadaMb: campo((c) => Math.max(c.processos?.gpuPrivadaMb ?? 0, c.processosNoFim?.gpuPrivadaMb ?? 0) || null),
  };
  for (const op of OPERACOES) {
    out[op] = {
      quadrosPorSegundo: campo((c) => c[op].quadrosPorSegundo),
      pior: Math.min(...corridas.map((c) => c[op].quadrosPorSegundo)),
      intervaloP95Ms: campo((c) => c[op].intervaloMs?.p95),
      custoNaTelaP95Ms: campo((c) => c[op].custoNaTelaMs?.p95),
      quadrosAcimaDe33ms: campo((c) => c[op].quadrosAcimaDe33ms),
      visoesPorSegundo: campo((c) => c[op].visoesPorSegundo),
      porCorrida: corridas.map((c) => c[op].quadrosPorSegundo),
      ocultas: corridas.filter((c) => c[op].oculta).length,
      semFoco: corridas.filter((c) => c[op].semFoco).length,
    };
  }
  return out;
}

async function parteDesempenho(resultado) {
  const nomes = (args.perfis ?? (args.cdp ? "androidReal,androidRealInteira" : "computador,computador1440,androidEmulado,androidEmuladoInteira")).split(",");
  for (const nome of nomes) {
    const perfil = { nome, ...PERFIS[nome] };
    const corridas = { canvas2d: [], pixijs: [] };
    let worker = null;
    for (let i = 0; i < REPETICOES; i++) {
      // Alterna a ordem, para o ruído da máquina não cair sempre no mesmo.
      for (const d of i % 2 ? [...DESENHISTAS].reverse() : DESENHISTAS) {
        const navegador = args.cdp ? await chromium.connectOverCDP(args.cdp) : await abrirChrome();
        const contexto = args.cdp ? navegador.contexts()[0] : await navegador.newContext(perfil.contexto);
        const { r, worker: w } = await medirDesenhista({ navegador: args.cdp ? null : navegador, contexto, perfil, d, repeticao: i, primeira: i === 0 });
        corridas[d].push(r);
        // O Worker não é freado pela redução de CPU do DevTools: no emulado o número dele não vale.
        if (w && !worker && perfil.cpu === 1) worker = w;
        resultado.versaoDoChrome = navegador.version();
        await navegador.close();
        console.log(`  ${nome} ${d} #${i + 1}: ${OPERACOES.map((op) => `${op} ${r[op].quadrosPorSegundo}`).join(", ")}, pintura ${r.primeiraPintura.perto.primeiraPintura} ms`);
      }
    }
    resultado.perfis[nome] = {
      emulado: perfil.cpu > 1,
      tela: corridas.canvas2d[0].tela,
      dpr: corridas.canvas2d[0].dpr,
      freioDeCpu: perfil.cpu,
      sonda: corridas.canvas2d[0].sonda,
      versaoDaImagem: perfil.versao ?? "inteira",
      canvas2d: juntar(corridas.canvas2d, resultado.abaVazia),
      pixijs: juntar(corridas.pixijs, resultado.abaVazia),
      worker,
      brutas: corridas,
    };
  }
}

/** Sem o teto de 60 Hz (folga de cada um) e sem GPU (o caso em que o Canvas 2D é a alternativa). */
async function parteQuadros(resultado, nome, flags, lista) {
  const out = {};
  for (const d of lista) {
    const navegador = await abrirChrome(flags);
    const contexto = await navegador.newContext(PERFIS.computador.contexto);
    const pagina = await abrirPagina(contexto, `d=${d}&vista=perto`, `${nome} ${d}`);
    const r = { desenhista: await pagina.evaluate(() => window.bancada.desenhista.nome), sonda: await pagina.evaluate(() => window.bancada.sonda) };
    for (const op of OPERACOES) {
      const m = await pagina.evaluate(([o, s]) => window.bancada.operacao(o, s), [op, SEGUNDOS]);
      r[op] = { quadrosPorSegundo: m.quadrosPorSegundo, intervaloP95Ms: m.intervaloMs?.p95, custoNaTelaP95Ms: m.custoNaTelaMs?.p95 };
    }
    out[d] = r;
    console.log(`  ${nome} ${d}: ${OPERACOES.map((op) => `${op} ${r[op].quadrosPorSegundo}`).join(", ")}`);
    await navegador.close();
  }
  resultado[nome] = out;
}

async function parteSelecao(resultado) {
  const casos = [
    { nome: "automático com aceleração", flags: [], d: "automatico", espera: "pixijs" },
    { nome: "automático com a GPU desligada", flags: ["--disable-gpu"], d: "automatico", espera: "canvas2d" },
    { nome: "automático sem WebGL", flags: ["--disable-3d-apis"], d: "automatico", espera: "canvas2d" },
    { nome: "automático com WebGL em CPU (SwiftShader)", flags: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"], d: "automatico", espera: "canvas2d" },
    { nome: "manual Canvas 2D com aceleração", flags: [], d: "canvas2d", espera: "canvas2d" },
    { nome: "manual PixiJS com aceleração", flags: [], d: "pixijs", espera: "pixijs" },
    { nome: "manual PixiJS sem WebGL", flags: ["--disable-3d-apis"], d: "pixijs", espera: "canvas2d", aviso: true },
  ];
  resultado.selecao = [];
  for (const caso of casos) {
    const navegador = await abrirChrome(caso.flags);
    const contexto = await navegador.newContext(PERFIS.computador.contexto);
    const pagina = await contexto.newPage();
    await pagina.goto(`${URL_BASE}?painel=0&d=${caso.d}`);
    await esperarBancada(pagina, caso.nome);
    const r = await pagina.evaluate(() => ({ usado: window.bancada.desenhista.nome, aviso: window.bancada.desenhista.aviso, sonda: window.bancada.sonda, faltas: window.bancada.faltas() }));
    conferir(caso.nome, r.usado === caso.espera && Boolean(r.aviso) === Boolean(caso.aviso) && r.faltas.length === 0, r);
    resultado.selecao.push({ caso: caso.nome, flags: caso.flags, preferencia: caso.d, ...r });
    console.log(`  ${caso.nome}: ${r.usado}${r.aviso ? ` (${r.aviso})` : ""}`);
    await navegador.close();
  }

  // O contexto WebGL perdido no meio da mesa.
  const navegador = await abrirChrome();
  const contexto = await navegador.newContext(PERFIS.computador.contexto);
  const pagina = await contexto.newPage();
  await pagina.goto(`${URL_BASE}?painel=0&d=automatico`);
  await esperarBancada(pagina, "contexto perdido");
  const antes = await pagina.evaluate(() => ({ nome: window.bancada.desenhista.nome, camera: { ...window.bancada.desenhista.camera.estado } }));
  await pagina.evaluate(() => window.bancada.desenhista.perderContexto());
  await pagina.waitForFunction(() => window.bancada.desenhista.nome === "canvas2d", null, { timeout: 15000 }).catch(() => {});
  await pagina.evaluate(() => window.bancada.blocosProntos());
  const depois = await pagina.evaluate(() => ({ nome: window.bancada.desenhista.nome, aviso: window.bancada.desenhista.aviso, camera: { ...window.bancada.desenhista.camera.estado }, avisoNaTela: !document.getElementById("aviso").hidden }));
  if (CAPTURAS) await pagina.screenshot({ path: join(CAPTURAS, "depois-do-contexto-perdido.png") });
  // Duas voltas: a primeira ainda paga a montagem do desenhista novo, a segunda é o ritmo dele.
  const logoDepois = await pagina.evaluate(() => window.bancada.operacao("arrastar", 4));
  const andou = await pagina.evaluate(() => window.bancada.operacao("arrastar", 4));
  const mesmaCamera = ["x", "y", "z"].every((k) => Math.abs(antes.camera[k] - depois.camera[k]) < 0.01);
  conferir("o contexto perdido cai para o Canvas 2D", antes.nome === "pixijs" && depois.nome === "canvas2d" && mesmaCamera && andou.quadrosPorSegundo > 0, { antes, depois, andou });
  resultado.contextoPerdido = { antes, depois, quadrosPorSegundoLogoDepois: logoDepois.quadrosPorSegundo, quadrosPorSegundoDepois: andou.quadrosPorSegundo, intervaloDepoisMs: andou.intervaloMs };
  console.log(`  contexto perdido: ${antes.nome} -> ${depois.nome}, ${logoDepois.quadrosPorSegundo} e depois ${andou.quadrosPorSegundo} quadros por segundo, ${JSON.stringify(andou.intervaloMs)}`);
  await navegador.close();
}

/** Os dois desenhando a mesma vista, para conferir que a comparação é do mesmo desenho. */
async function parteCapturas(resultado) {
  if (!CAPTURAS) return;
  const navegador = await abrirChrome();
  const contexto = await navegador.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  resultado.capturas = {};
  for (const vista of ["perto", "inteiro"]) {
    const imagens = [];
    for (const d of DESENHISTAS) {
      const pagina = await abrirPagina(contexto, `d=${d}&vista=${vista}`, `captura ${d}`);
      await pagina.waitForTimeout(500);
      const png = await pagina.screenshot({ path: join(CAPTURAS, `${vista}-${d}.png`) });
      imagens.push(png.toString("base64"));
      await pagina.close();
    }
    const pagina = await contexto.newPage();
    resultado.capturas[vista] = await pagina.evaluate(async ([a, b]) => {
      const ler = async (b64) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const c = new OffscreenCanvas(img.width, img.height).getContext("2d");
        c.drawImage(img, 0, 0);
        return c.getImageData(0, 0, img.width, img.height).data;
      };
      const [x, y] = [await ler(a), await ler(b)];
      let soma = 0;
      let grandes = 0;
      for (let i = 0; i < x.length; i += 4) {
        const d = (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2])) / 3;
        soma += d;
        if (d > 40) grandes++;
      }
      return { diferencaMedia: Math.round((soma / (x.length / 4)) * 100) / 100, pixelsMuitoDiferentesPct: Math.round((grandes / (x.length / 4)) * 10000) / 100 };
    }, imagens);
    await pagina.close();
    console.log(`  captura ${vista}: ${JSON.stringify(resultado.capturas[vista])}`);
  }
  await navegador.close();
}

if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });
const servidor = await servir(DIST, PORTA);
const resultado = {
  em: new Date().toISOString(),
  maquina: { cpu: cpus()[0].model.trim(), nucleos: cpus().length, memoriaGb: Math.round(totalmem() / 1073741824) },
  repeticoes: REPETICOES,
  segundos: SEGUNDOS,
  perfis: {},
};
try {
  await gerarMidiaSePreciso();
  const manifesto = JSON.parse(readFileSync(join(DIST, "midia", "manifesto.json"), "utf8"));
  resultado.midia = { sha256: manifesto.sha256, originalMb: Math.round(manifesto.bytesDoOriginal / 104857.6) / 10, blocosMb: Math.round(manifesto.bytesDosBlocos / 104857.6) / 10, blocos: manifesto.arquivos.length - 1 };
  console.log(`mídia: ${JSON.stringify(resultado.midia)}`);
  if (!args.cdp) {
    resultado.pacote = await pesoDosDesenhistas();
    resultado.abaVazia = await memoriaDaAbaVazia();
  }
  if (PARTES.includes("desempenho")) await parteDesempenho(resultado);
  if (PARTES.includes("folga")) await parteQuadros(resultado, "semLimiteDeQuadros", ["--disable-frame-rate-limit", "--disable-gpu-vsync"], DESENHISTAS);
  if (PARTES.includes("cpu")) await parteQuadros(resultado, "semGpu", ["--disable-gpu"], ["canvas2d"]);
  if (PARTES.includes("selecao")) await parteSelecao(resultado);
  if (PARTES.includes("capturas")) await parteCapturas(resultado);
} finally {
  servidor.closeAllConnections();
  servidor.close();
}
resultado.errosDeConsole = erros;
resultado.falhas = falhas;
if (SAIDA) writeFileSync(SAIDA, `${JSON.stringify(resultado, null, 1)}\n`);
console.log(erros.length ? `ERROS DE CONSOLE (${erros.length}):\n${erros.slice(0, 10).join("\n")}` : "sem erro de console");
console.log(falhas.length ? `FALHAS:\n${falhas.join("\n")}` : "todas as conferências passaram");
process.exit(falhas.length ? 1 : 0);

/* CUSTO DA MÍDIA COM AS EXPORTAÇÕES REAIS (VTT, T-60, entrega E-32): WebP dos blocos, Padrão contra Estrito e cota de 40 MB.

     node asserts/medicao/hospedagem-rp1.mjs <pasta do RP-1, fora do repositório> <pasta do playwright> [rico] [4096]
     `4096` leva a imagem ao teto do plano (4096 px de lado na Sala). A exportação real, de 4800 px, cai para 2400 pela
     redução à metade.
     Os mapas do RP-1 são salas de teste, quase lisas. `rico` pinta textura densa por cima deles (mapa cheio de detalhe),
     com as mesmas paredes, para medir o pior caso de compressão.
     (pasta do playwright: a do cache do npx, ...\npm-cache\_npx\<id>\node_modules\playwright. Usa o Chrome instalado.)

   DE VERDADE: o leitor UVTT do site, `gradeDaMidia`, `projetarVista`, `mascarasDosBlocos` e `faixasAApagar`, e o codificador
   WebP do Chrome, no mesmo caminho do site: bloco do depósito de 2048 px em WebP 0.85 (midia.js), bloco da Sala de 512 px
   passando por PNG e de novo WebP 0.85 (sala-vtt.js, `recortarNoNavegador` mais `paraWebp`), e o bloco mascarado direto do
   bloco do depósito (sala-mascara.js).
   SIMULADO: o caminho dos jogadores (passeio aleatório com semente fixa, sem atravessar parede), 5 jogadores e 1 espectador,
   luz plena (o pior caso de área revelada) e cada passo a mais de 1 s do anterior (nenhuma junção de envios). Nada vai à rede. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
const [pasta, playwright, ...modos] = process.argv.slice(2);
const teto4096 = modos.includes("4096");
if (!pasta || !playwright) { console.error("Uso: node asserts/medicao/hospedagem-rp1.mjs <pasta RP-1> <pasta playwright>"); process.exit(2); }

await import("../../src/systems/afty/afty-derive.js");
const VTT = "../../src/systems/afty/encontros/vtt/";
const { lerLoteUvtt } = await import(`${VTT}importar/uvtt.js`);
const { projetarVista, criarCacheDaProjecao } = await import(`${VTT}projecao.js`);
const { manifestoDaImagem, nomeDoBloco } = await import(`${VTT}telas/mapas.js`);
const M = await import("../../src/nuvem/sala-mascara.js");
const S = await import("../../src/nuvem/sala-midia.js");

const JOGADORES = 5;
const PASSOS = 40; // movimentos por jogador em cada piso
const MB = (b) => (b / 1048576).toFixed(2);

/* ---------- os mapas ---------- */

const arquivo = (n) => new File([readFileSync(join(pasta, n))], n);
const pisos = [];
for (const [mapa, nomes] of [["A", ["A-Universal.dd2vtt"]], ["B", ["B-Universal_00.dd2vtt", "B-Universal_01.dd2vtt"]]]) {
  const r = await lerLoteUvtt(nomes.map(arquivo));
  if (!r.ok) throw new Error(`Mapa ${mapa}: ${r.aviso}`);
  for (const cena of r.cenas) for (const piso of cena.pisos) {
    const m = piso.mapas[0];
    const exportada = r.midias.find((x) => x.sha256 === m.midia);
    const midia = teto4096 ? { ...exportada, largura: 4096, altura: 4096 } : exportada;
    const manifesto = manifestoDaImagem(midia.largura, midia.altura);
    const grade = S.gradeDaMidia(m, manifesto);
    const geo = M.geometriaDaArte(m, manifesto);
    if (!grade || !geo) throw new Error(`Mapa ${mapa}: sem grade`);
    pisos.push({ nome: `${mapa} ${piso.nome ?? piso.id}`, mapa, cena: { ...cena, ambiente: { ...cena.ambiente, luz: "plena" } }, piso: piso.id, dados: piso,
      midia, mapaNaCena: m, manifesto, grade, geo, jpeg: Buffer.from(await midia.blob.arrayBuffer()) });
  }
}

/* ---------- o Chrome ---------- */

const { chromium } = await import(pathToFileURL(join(playwright, "index.mjs")).href);
const navegador = await chromium.launch({ channel: "chrome" });
const pagina = await navegador.newPage();

/* Os blocos do depósito (nível dos jogadores) e os blocos da Sala, guardando o depósito na página para o recorte. */
for (const [i, p] of pisos.entries()) {
  const nivel = p.grade.nivel;
  const lado = p.manifesto.lado;
  const tiles = [];
  for (let l = 0; l < p.manifesto.niveis[nivel].linhas; l++) for (let c = 0; c < p.manifesto.niveis[nivel].colunas; c++) {
    const x = c * lado * 2 ** nivel;
    const y = l * lado * 2 ** nivel;
    const w = Math.min(lado * 2 ** nivel, p.midia.largura - x);
    const h = Math.min(lado * 2 ** nivel, p.midia.altura - y);
    tiles.push({ nome: nomeDoBloco(nivel, c, l), x, y, w, h, largura: Math.ceil(w / 2 ** nivel), altura: Math.ceil(h / 2 ** nivel) });
  }
  const blocos = [];
  for (let linha = 0; linha < p.grade.linhas; linha++) for (let coluna = 0; coluna < p.grade.colunas; coluna++) {
    const x = coluna * S.LADO_DO_BLOCO;
    const y = linha * S.LADO_DO_BLOCO;
    blocos.push({ bloco: S.indiceDoBloco(coluna, linha), tile: nomeDoBloco(nivel, Math.floor(x / lado), Math.floor(y / lado)), sx: x % lado, sy: y % lado,
      largura: Math.min(S.LADO_DO_BLOCO, p.geo.largura - x), altura: Math.min(S.LADO_DO_BLOCO, p.geo.altura - y) });
  }
  p.blocos = new Map(blocos.map((b) => [b.bloco, b]));
  const r = await pagina.evaluate(async ({ i, b64, tiles, blocos, q, rico, largura, altura }) => {
    globalThis.deposito ??= {};
    let fonte = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob());
    if (fonte.width !== largura) fonte = await createImageBitmap(fonte, { resizeWidth: largura, resizeHeight: altura, resizeQuality: "high" });
    if (rico) {
      const tela = new OffscreenCanvas(fonte.width, fonte.height);
      const ctx = tela.getContext("2d");
      ctx.drawImage(fonte, 0, 0);
      let s = 11;
      const n = () => (s = (s * 48271) % 2147483647) / 2147483647;
      ctx.globalAlpha = 0.6;
      for (let k = 0; k < (fonte.width * fonte.height) / 100; k++) {
        ctx.fillStyle = `rgb(${n() * 255 | 0},${n() * 255 | 0},${n() * 255 | 0})`;
        ctx.fillRect(n() * fonte.width, n() * fonte.height, 4 + n() * 14, 4 + n() * 14);
      }
      fonte = await createImageBitmap(tela);
    }
    const webp = async (tela) => await tela.convertToBlob({ type: "image/webp", quality: q });
    let bytesDoDeposito = 0;
    for (const t of tiles) {
      const pedaco = await createImageBitmap(fonte, t.x, t.y, t.w, t.h, { resizeWidth: t.largura, resizeHeight: t.altura, resizeQuality: "high" });
      const tela = new OffscreenCanvas(t.largura, t.altura);
      tela.getContext("2d").drawImage(pedaco, 0, 0);
      const blob = await webp(tela);
      bytesDoDeposito += blob.size;
      globalThis.deposito[`${i}/${t.nome}`] = await createImageBitmap(blob);
    }
    const tamanhos = {};
    const t0 = performance.now();
    for (const b of blocos) {
      const tela = new OffscreenCanvas(b.largura, b.altura);
      tela.getContext("2d").drawImage(globalThis.deposito[`${i}/${b.tile}`], -b.sx, -b.sy);
      const png = await createImageBitmap(await tela.convertToBlob());
      const outra = new OffscreenCanvas(b.largura, b.altura);
      outra.getContext("2d").drawImage(png, 0, 0);
      tamanhos[b.bloco] = (await webp(outra)).size;
    }
    return { tamanhos, bytesDoDeposito, ms: performance.now() - t0 };
  }, { i, b64: p.jpeg.toString("base64"), tiles, blocos, q: S.QUALIDADE_WEBP, rico: modos.includes("rico"), largura: p.midia.largura, altura: p.midia.altura });
  p.tamanhos = r.tamanhos;
  p.msDosBlocos = r.ms;
  p.total = Object.values(r.tamanhos).reduce((a, b) => a + b, 0);
}

console.log("\n| Piso | Imagem exportada | JPEG | Versão da Sala | Blocos | WebP da Sala | bits por pixel | Codificar |\n|---|---|---|---|---|---|---|---|");
for (const p of pisos) console.log(`| ${p.nome} | ${p.midia.largura}x${p.midia.altura} | ${MB(p.jpeg.length)} MB | ${p.geo.largura}x${p.geo.altura} | ${p.blocos.size} | ${MB(p.total)} MB | ${(p.total * 8 / (p.geo.largura * p.geo.altura)).toFixed(2)} | ${Math.round(p.msDosBlocos)} ms |`);

/* ---------- o Estrito ---------- */

let semente = 7;
const sorte = () => (semente = (semente * 48271) % 2147483647) / 2147483647;
const cruza = (a, b, c, d) => {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
};

for (const [i, p] of pisos.entries()) {
  const celula = p.cena.grade.celulaPx;
  const barreiras = [...(p.dados.paredes ?? []), ...(p.dados.portas ?? [])];
  const livre = (de, para) => para[0] > 0 && para[1] > 0 && para[0] < p.mapaNaCena.largura && para[1] < p.mapaNaCena.altura
    && !barreiras.some((w) => cruza(de, para, w.a, w.b));
  const centro = () => [celula * (Math.floor(sorte() * (p.mapaNaCena.largura / celula)) + 0.5), celula * (Math.floor(sorte() * (p.mapaNaCena.altura / celula)) + 0.5)];
  const inicio = centro();
  const tokens = Array.from({ length: JOGADORES }, (_, n) => ({ id: `pj${n}`, cenaId: p.cena.id, piso: p.piso, x: inicio[0] + (n % 3) * 4, y: inicio[1] + Math.floor(n / 3) * 4,
    elevacao: 0, lado: 1, escondido: false, abatido: false, tipo: "personagem", nome: `J${n}`, pv: null, pvMax: null, sentidos: null }));
  const contas = [...tokens.map((t, n) => ({ conta: `c${n}`, papel: "jogador", controla: [t.id] })), { conta: "esp", papel: "espectador", controla: [] }];
  const cache = criarCacheDaProjecao();
  const memorias = new Map();
  const noR2 = new Map();   // conta/bloco -> máscara no caminho ("" é o vazio)
  const baixados = new Set(); // conta/bloco inteiro já baixado
  const envios = [];        // { conta, bloco, mascara, passo }
  let downloadsDeBloco = 0;
  let downloadsDeBorda = 0;
  let vazios = 0;
  let msVista = 0;
  for (let passo = 0; passo < PASSOS * JOGADORES; passo++) {
    const quem = tokens[passo % JOGADORES];
    if (passo >= JOGADORES) {
      for (let tentativa = 0; tentativa < 30; tentativa++) {
        const angulo = sorte() * Math.PI * 2;
        const d = celula * (1 + Math.floor(sorte() * 6));
        const para = [quem.x + Math.cos(angulo) * d, quem.y + Math.sin(angulo) * d];
        if (livre([quem.x, quem.y], para)) { [quem.x, quem.y] = para.map(Math.round); break; }
      }
    }
    const canonico = { cena: p.cena, piso: p.piso, tokens, visoes: {}, donos: Object.fromEntries(tokens.map((t, n) => [t.id, `c${n}`])), delegacoes: [] };
    for (const conta of contas) {
      const t0 = performance.now();
      const vista = projetarVista(canonico, conta, { memoriaAnterior: memorias.get(conta.conta) ?? null }, cache);
      msVista += performance.now() - t0;
      if (!vista?.area) continue;
      memorias.set(conta.conta, vista.area.memoria);
      const { inteiros, borda } = M.mascarasDosBlocos(vista.area, p.geo);
      for (const b of inteiros) if (!baixados.has(`${conta.conta}/${b}`)) { baixados.add(`${conta.conta}/${b}`); downloadsDeBloco++; }
      for (const [b, mascara] of borda) {
        const k = `${conta.conta}/${b}`;
        if (noR2.get(k) === mascara) continue;
        noR2.set(k, mascara);
        envios.push({ conta: conta.conta, bloco: b, mascara, passo });
        downloadsDeBorda++;
      }
      for (const [k, v] of noR2) if (v && k.startsWith(`${conta.conta}/`) && !borda.has(Number(k.split("/")[1]))) { noR2.set(k, ""); vazios++; }
    }
  }
  /* Codifica cada envio no Chrome, com o recorte do site: apaga fora da máscara e grava WebP. */
  const pedidos = envios.map((e) => { const b = p.blocos.get(e.bloco); return { ...b, faixas: M.faixasAApagar(e.mascara, b.largura, b.altura) }; });
  const bytes = [];
  let ms = 0;
  for (let de = 0; de < pedidos.length; de += 200) {
    const r = await pagina.evaluate(async ({ i, lote, q }) => {
      const t0 = performance.now();
      const out = [];
      for (const b of lote) {
        const tela = new OffscreenCanvas(b.largura, b.altura);
        const ctx = tela.getContext("2d");
        ctx.drawImage(globalThis.deposito[`${i}/${b.tile}`], -b.sx, -b.sy);
        for (const f of b.faixas) ctx.clearRect(...f);
        out.push((await tela.convertToBlob({ type: "image/webp", quality: q })).size);
      }
      return { out, ms: performance.now() - t0 };
    }, { i, lote: pedidos.slice(de, de + 200), q: S.QUALIDADE_WEBP });
    bytes.push(...r.out);
    ms += r.ms;
  }
  /* Os bytes no R2 ao longo da sessão: cada caminho guarda o último arquivo (ou o vazio). */
  const ultimo = new Map();
  envios.forEach((e, n) => ultimo.set(`${e.conta}/${e.bloco}`, bytes[n]));
  const noFim = [...ultimo].reduce((n, [k, v]) => n + (noR2.get(k) ? v : M.VAZIO_WEBP.length), 0);
  const maiorPorCaminho = new Map();
  envios.forEach((e, n) => { const k = `${e.conta}/${e.bloco}`; maiorPorCaminho.set(k, Math.max(maiorPorCaminho.get(k) ?? 0, bytes[n])); });
  const teto = [...maiorPorCaminho.values()].reduce((a, b) => a + b, 0);
  const soma = bytes.reduce((a, b) => a + b, 0);
  const inteiroBytes = [...baixados].reduce((n, k) => n + p.tamanhos[k.split("/")[1]], 0);
  p.estrito = {
    envios: envios.length, vazios, enviado: soma, noFim, teto, caminhos: ultimo.size, downloadsDeBloco, downloadsDeBorda,
    baixado: inteiroBytes + soma, msPorEnvio: ms / Math.max(1, bytes.length), msVista: msVista / (PASSOS * JOGADORES),
    baixadoPadrao: contas.length * p.total,
  };
}
await navegador.close();
console.log(`\nCena importada, em caracteres de JSON (o que mora em sala_cenas): ${[...new Set(pisos.map((p) => p.cena.id))].map((id) => { const p = pisos.find((x) => x.cena.id === id); return `${p.mapa} ${JSON.stringify(p.cena).length}`; }).join(", ")}.`);

console.log(`\nEstrito, ${JOGADORES} jogadores e 1 espectador, ${PASSOS} movimentos cada, por piso.`);
console.log("\n| Piso | Envios (classe A) | Vazios | Enviado | Bordas no R2 no fim | Teto das bordas | Downloads (bloco + borda) | Baixado no Estrito | Baixado no Padrão (6 aparelhos, piso todo) | Recorte por envio |\n|---|---|---|---|---|---|---|---|---|---|");
for (const p of pisos) {
  const e = p.estrito;
  console.log(`| ${p.nome} | ${e.envios} | ${e.vazios} | ${MB(e.enviado)} MB | ${MB(e.noFim)} MB | ${MB(e.teto)} MB | ${e.downloadsDeBloco} + ${e.downloadsDeBorda} | ${MB(e.baixado)} MB | ${MB(e.baixadoPadrao)} MB | ${e.msPorEnvio.toFixed(1)} ms |`);
}

/* ---------- a cota de 40 MB ---------- */

console.log("\n| Mapa | Pisos | Padrão no R2 | Estrito no R2 (blocos inteiros mais bordas no fim) | Teto do Estrito | Trocas até encher 40 MB (Estrito, teto) |\n|---|---|---|---|---|---|");
for (const mapa of ["A", "B"]) {
  const ps = pisos.filter((p) => p.mapa === mapa);
  const padrao = ps.reduce((n, p) => n + p.total, 0);
  const fim = ps.reduce((n, p) => n + p.total + p.estrito.noFim, 0);
  const teto = ps.reduce((n, p) => n + p.total + p.estrito.teto, 0);
  console.log(`| ${mapa} | ${ps.length} | ${MB(padrao)} MB | ${MB(fim)} MB | ${MB(teto)} MB | ${Math.floor(40 * 1048576 / teto)} |`);
}
const piorPiso = Math.max(...pisos.map((p) => p.total + p.estrito.teto));
console.log(`\nPior piso (inteiros mais teto das bordas): ${MB(piorPiso)} MB. Pisos desse tamanho que cabem em 40 MB: ${Math.floor(40 * 1048576 / piorPiso)}.`);

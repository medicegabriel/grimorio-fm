/* T-17. Visão dinâmica, névoa manual e memória de exploração (plano v1.2, seções 3.5, 4.1 e 4.2, C-07, C-16 e C-21).
   Polígonos de casos fixos, o polígono contra o juiz das paredes (paredes.js, o mesmo da RPC da Sala), a combinação
   R, V, A e M, a luz (DR-11), a memória na loja `exploracao`, o cliente do Worker, a ferramenta Névoa e o item Revelar ao
   Ser Visto. Os tempos da seção 4.1 são medidos no build de produção, fora desta suíte (ver docs/a-fazer.md). */
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../src/systems/afty/afty-derive.js");

// A chave de aparelho dev_vtt, como o navegador a teria: as ferramentas e a memória só agem com ela.
const armazenado = new Map([["dev_vtt", "1"]]);
globalThis.window ??= { localStorage: { getItem: (k) => armazenado.get(k) ?? null, setItem: (k, v) => armazenado.set(k, String(v)), removeItem: (k) => armazenado.delete(k) } };

const vtt = "../src/systems/afty/encontros/vtt/";
const V = await import(`${vtt}visao-worker.js`);
const { BLOQUEIO, normalizarCena } = await import(`${vtt}contrato-cena.js`);
const { bloqueioNoPiso, faixaDaLuz } = await import(`${vtt}paredes.js`);
const { TETO_MEMORIA_LOCAL_BYTES, normalizarMemoria } = await import(`${vtt}contrato-vista.js`);
const { LOJAS, adaptadorEmMemoria, criarDepositoDeMidia } = await import(`${vtt}midia.js`);
const { chaveDaExploracao } = await import(`${vtt}cena-loja.js`);
const CLI = await import(`${vtt}ferramentas/visao.js`);
const NEV = await import(`${vtt}ferramentas/nevoa.js`);
const ENC = await import(`${vtt}telas/encaixes.js`);
const REV = await import(`${vtt}ferramentas/revelar-ao-ser-visto.js`);
const REG = await import(`${vtt}automacao/registro.js`);

const falhas = [];
let ok = 0;
function t(nome, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else falhas.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
}

/* ------------------------------------------------------------------ ajudas */

const L = 1000;
/** Uma cena de 1000 x 1000 px, célula de 100 px e 1 m por célula (100 px por metro). */
function cena({ paredes = [], portas = [], luzes = [], regioes = [], nevoa, luz = "plena", pisos = null } = {}) {
  const piso = { id: "p1", nome: "Térreo", ordem: 0, paredes, portas, luzes, regioes, nevoa };
  return normalizarCena({
    id: "c1", nome: "Teste", largura: L, altura: L, grade: { celulaPx: 100, metrosPorCelula: 1 },
    ambiente: { luz }, pisos: pisos ?? [piso],
  });
}
const parede = (id, a, b, tipo = "parede") => ({ id, a, b, tipo });
const porta = (id, a, b, estado, secreta = false) => ({ id, a, b, estado, secreta });
const luzEm = (id, x, y, claro, penumbra, extra = {}) => ({ id, x, y, raioClaroM: claro, raioPenumbraM: penumbra, ligada: true, intensidade: 1, ...extra });
const olho = (id, x, y, sentidos = {}) => ({ id, x, y, sentidos });
const retangulo = (x0, y0, x1, y1) => ({ tipo: "retangulo", pontos: [[x0, y0], [x1, y1]] });

/** A área com sinal (o areaDoAnel das telas é sem sinal): o anel cheio e o buraco saem do arranjo com sinais opostos. */
function areaComSinal(anel) {
  let soma = 0;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) soma += anel[j][0] * anel[i][1] - anel[i][0] * anel[j][1];
  return soma / 2;
}
/** O anel na forma canônica: sentido positivo e começando pelo menor ponto. Para comparar sem depender de onde começa. */
function canon(aneis) {
  return (aneis ?? []).map((anel) => {
    const a = areaComSinal(anel) < 0 ? [...anel].reverse() : [...anel];
    let i0 = 0;
    for (let i = 1; i < a.length; i++) if (a[i][0] < a[i0][0] || (a[i][0] === a[i0][0] && a[i][1] < a[i0][1])) i0 = i;
    return [...a.slice(i0), ...a.slice(0, i0)];
  }).sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y)));
}
const areaTotal = (aneis) => Math.round(Math.abs((aneis ?? []).reduce((s, a) => s + areaComSinal(a), 0)));
const vista = (c, observadores, extra = {}) => V.calcularVista({ cena: c, observadores, ...extra });
const poligonoDe = (c, ...obs) => canon(vista(c, obs).area.poligono);
const dentro = (aneis, x, y) => V.pontoNosAneis(x, y, aneis);

function sorteio(semente) {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}
function distSeg(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const u = l2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
  return Math.hypot(p[0] - a[0] - u * dx, p[1] - a[1] - u * dy);
}
const pertoDasArestas = (p, aneis, folga) => (aneis ?? []).some((anel) => anel.some((a, i) => distSeg(p, a, anel[(i + 1) % anel.length]) < folga));

/* ============================================================ */
/* 1. POLÍGONOS DE CASOS FIXOS                                   */
/* ============================================================ */

const CAIXA = [[[0, 0], [0, 1000], [1000, 1000], [1000, 0]]];
t("sala vazia: a cena inteira", poligonoDe(cena(), olho("a", 500, 500)), canon(CAIXA));
t("parede que divide a sala: só a metade do token", poligonoDe(cena({ paredes: [parede("w", [500, 0], [500, 1000])] }), olho("a", 250, 500)),
  canon([[[0, 0], [500, 0], [500, 1000], [0, 1000]]]));
// A sombra da ponta (500, 600) vista de (250, 300) chega à borda de baixo em x = 250 + 250 x 700/300 = 833,3.
t("parede com ponta solta: a sombra sai da ponta", poligonoDe(cena({ paredes: [parede("w", [500, 0], [500, 600])] }), olho("a", 250, 300)),
  canon([[[0, 0], [500, 0], [500, 600], [833, 1000], [0, 1000]]]));
const meia = [[[0, 0], [500, 0], [500, 1000], [0, 1000]]];
t("porta fechada é parede", poligonoDe(cena({ portas: [porta("d", [500, 0], [500, 1000], "fechada")] }), olho("a", 250, 500)), canon(meia));
t("porta trancada é parede", poligonoDe(cena({ portas: [porta("d", [500, 0], [500, 1000], "trancada")] }), olho("a", 250, 500)), canon(meia));
t("porta aberta libera", poligonoDe(cena({ portas: [porta("d", [500, 0], [500, 1000], "aberta")] }), olho("a", 250, 500)), canon(CAIXA));
t("porta secreta aberta segue parede para o jogador", poligonoDe(cena({ portas: [porta("d", [500, 0], [500, 1000], "aberta", true)] }), olho("a", 250, 500)), canon(meia));
t("janela deixa ver", poligonoDe(cena({ paredes: [parede("w", [500, 0], [500, 1000], "janela")] }), olho("a", 250, 500)), canon(CAIXA));
t("objeto baixo deixa ver", poligonoDe(cena({ paredes: [parede("w", [500, 0], [500, 1000], "objeto")] }), olho("a", 250, 500)), canon(CAIXA));
t("objeto alto bloqueia", poligonoDe(cena({ paredes: [parede("w", [500, 0], [500, 1000], "objetoAlto")] }), olho("a", 250, 500)), canon(meia));
t("um terreno limita e deixa ver", poligonoDe(cena({ paredes: [parede("w", [300, 0], [300, 1000], "terreno")] }), olho("a", 100, 500)), canon(CAIXA));
t("o segundo terreno bloqueia", poligonoDe(cena({ paredes: [parede("w", [300, 0], [300, 1000], "terreno"), parede("v", [600, 0], [600, 1000], "terreno")] }), olho("a", 100, 500)),
  canon([[[0, 0], [600, 0], [600, 1000], [0, 1000]]]));
{
  const c = cena();
  const ind = V.criarIndice(V.pisoDe(c), V.caixaDoPiso(c, V.pisoDe(c)));
  const p = V.poligonoDeVisao(ind, [500, 500], 200);
  t("alcance em círculo: área do disco a menos de 1%", Math.abs(areaTotal([p]) / (Math.PI * 200 * 200) - 1) < 0.01, true);
  t("alcance em círculo: nenhum ponto passa do raio", p.every(([x, y]) => Math.hypot(x - 500, y - 500) <= 200 + 1e-6), true);
}
t("dois tokens com visões que se sobrepõem: a união, sem buraco no meio (par e ímpar)",
  (() => {
    const c = cena({ paredes: [parede("w", [500, 0], [500, 700])] });
    const a = vista(c, [olho("a", 250, 500), olho("b", 750, 500)]).area.poligono;
    return [dentro(a, 250, 900), dentro(a, 750, 900), dentro(a, 500, 900), dentro(a, 250, 100), dentro(a, 750, 100), areaTotal(a)];
  })(),
  [true, true, true, true, true, 1000 * 1000]);
t("visão desligada: a cena inteira", canon(vista(cena({ paredes: [parede("w", [500, 0], [500, 1000])] }), [olho("a", 250, 500)], { visaoDinamica: false }).area.poligono), canon(CAIXA));
t("sem observador: nada visível", vista(cena(), []).area.poligono, []);
t("sem cena: área nula", vista(null, [olho("a", 1, 1)]).area, null);

/* ============================================================ */
/* 2. O POLÍGONO CONTRA O JUIZ DAS PAREDES (paredes.js)         */
/* ============================================================ */

function cenaSorteada(semente, extra = {}) {
  const r = sorteio(semente);
  const tipos = ["parede", "parede", "parede", "janela", "terreno", "objetoAlto", "objeto"];
  const paredes = [];
  const portas = [];
  for (let i = 0; i < 40; i++) {
    const a = [Math.round(r() * L), Math.round(r() * L)];
    const ang = r() * Math.PI * 2;
    const comp = 60 + r() * 260;
    const b = [Math.round(Math.min(L, Math.max(0, a[0] + Math.cos(ang) * comp))), Math.round(Math.min(L, Math.max(0, a[1] + Math.sin(ang) * comp)))];
    if (a[0] === b[0] && a[1] === b[1]) continue;
    if (i % 8 === 7) portas.push(porta(`d${i}`, a, b, ["aberta", "fechada", "trancada"][i % 3], i % 16 === 15));
    else paredes.push(parede(`w${i}`, a, b, tipos[i % tipos.length]));
  }
  return cena({ paredes, portas, ...extra });
}

{
  let conferidos = 0;
  const erros = [];
  for (let s = 1; s <= 12; s++) {
    const c = cenaSorteada(s);
    const piso = V.pisoDe(c);
    const segs = [...piso.paredes, ...piso.portas];
    const r = sorteio(1000 + s);
    for (let k = 0; k < 4; k++) {
      const o = [20 + r() * 960, 20 + r() * 960];
      if (segs.some((w) => distSeg(o, w.a, w.b) < 3)) continue;
      const area = vista(c, [olho("a", o[0], o[1])]).area.poligono;
      for (let n = 0; n < 150; n++) {
        const p = [r() * L, r() * L];
        if (pertoDasArestas(p, area, 2) || segs.some((w) => distSeg(p, w.a, w.b) < 2)) continue;
        const juiz = bloqueioNoPiso({ a: o, b: p }, piso).visao !== BLOQUEIO.SIM;
        conferidos++;
        if (dentro(area, p[0], p[1]) !== juiz) erros.push([s, o.map(Math.round), p.map(Math.round), juiz]);
      }
    }
  }
  t("o polígono concorda com o juiz das paredes em todos os pontos sorteados", erros.slice(0, 5), []);
  t("pontos conferidos contra o juiz", conferidos > 1500, true);
}

{
  // Luz no escuro: vê quem está no polígono e na penumbra de alguma luz (faixaDaLuz), ou no alcance da Visão no Escuro.
  const erros = [];
  let conferidos = 0;
  for (let s = 11; s <= 20; s++) {
    const r = sorteio(s + 500);
    // A origem exatamente sobre uma parede é o caso em que o juiz e o Worker divergem de propósito (docs/a-fazer.md):
    // o juiz conta a ponta como cruzamento e apagaria a luz inteira. Aqui as luzes ficam longe das paredes.
    const segsDa = (cc) => [...V.pisoDe(cc).paredes, ...V.pisoDe(cc).portas];
    const luzes = Array.from({ length: 5 }, (_, i) => luzEm(`l${i}`, Math.round(r() * L), Math.round(r() * L), 0.5 + r(), 1.5 + r() * 2, { bloqueadaPorParede: i % 4 !== 3 }))
      .filter((l) => !segsDa(cenaSorteada(s)).some((w) => distSeg([l.x, l.y], w.a, w.b) < 3));
    const c = cenaSorteada(s, { luzes, luz: "escuridao" });
    const piso = V.pisoDe(c);
    const segs = [...piso.paredes, ...piso.portas];
    for (let k = 0; k < 3; k++) {
      const o = [20 + r() * 960, 20 + r() * 960];
      if (segs.some((w) => distSeg(o, w.a, w.b) < 3)) continue;
      const dv = k === 1 ? 2 : null;
      const area = vista(c, [olho("a", o[0], o[1], { visaoNoEscuro: dv })]).area.poligono;
      for (let n = 0; n < 150; n++) {
        const p = [r() * L, r() * L];
        if (pertoDasArestas(p, area, 2) || segs.some((w) => distSeg(p, w.a, w.b) < 2)) continue;
        if (luzes.some((l) => Math.abs(Math.hypot(p[0] - l.x, p[1] - l.y) - l.raioPenumbraM * 100) < 2)) continue;
        if (dv && Math.abs(Math.hypot(p[0] - o[0], p[1] - o[1]) - dv * 100) < 2) continue;
        const ve = bloqueioNoPiso({ a: o, b: p }, piso).visao !== BLOQUEIO.SIM;
        const aceso = luzes.some((l) => faixaDaLuz(l, p, { piso, pxPorMetro: 100 }) !== null);
        const noEscuro = dv !== null && Math.hypot(p[0] - o[0], p[1] - o[1]) <= dv * 100;
        conferidos++;
        if (dentro(area, p[0], p[1]) !== (ve && (aceso || noEscuro))) erros.push([s, k, p.map(Math.round)]);
      }
    }
  }
  t("no escuro, a área concorda com paredes, luzes e Visão no Escuro", erros.slice(0, 5), []);
  t("pontos conferidos no escuro", conferidos > 2000, true);
}

{
  // Nenhuma cadeia aberta: o arranjo fecha todos os anéis em cenas sorteadas, no claro, no escuro, com névoa e em grupo.
  let abertas = 0;
  let olhares = 0;
  for (let s = 21; s <= 40; s++) {
    const r = sorteio(s);
    const luzes = Array.from({ length: 6 }, (_, i) => luzEm(`l${i}`, Math.round(r() * L), Math.round(r() * L), r(), 1 + r() * 3, { bloqueadaPorParede: i % 3 !== 2 }));
    const passos = Array.from({ length: 5 }, (_, i) => ({ modo: i % 3 === 2 ? "cobrir" : "revelar", forma: retangulo(Math.round(r() * 600), Math.round(r() * 600), 400 + Math.round(r() * 600), 400 + Math.round(r() * 600)) }));
    const c = cenaSorteada(s, { luzes, luz: ["plena", "escuridao", "penumbra"][s % 3], nevoa: { ligada: s % 2 === 0, passos } });
    const obs = Array.from({ length: 1 + (s % 4) }, (_, i) => olho(`o${i}`, Math.round(r() * L), Math.round(r() * L), { visaoNoEscuro: i % 2 ? 1.5 : null, percepcaoAsCegas: i === 2 ? 1 : null }));
    const olhar = V.montarOlhar({ cena: c, observadores: obs });
    const arr = V.prepararArranjo(olhar.conjuntos);
    arr.classificar(olhar.regraA);
    obs.forEach((_, i) => arr.classificar(olhar.regraDe(i)));
    abertas += arr.abertas;
    olhares++;
  }
  t("nenhuma cadeia aberta em 20 cenas sorteadas", [abertas, olhares], [0, 20]);
}

{
  // As sementes que derrubaram o arranjo no teste de estresse: paredes em X (1044), parede e borda saindo do círculo de
  // uma luz (1013, 1071, 1171), o lado do pedaço preso à grade (5000) e a corrente de pontas a centésimos de px (5195).
  const tipos = ["parede", "parede", "janela", "terreno", "objetoAlto", "objeto"];
  let erros = 0;
  let conferidos = 0;
  const abertasPor = {};
  const diferemSemIsolar = [];
  let isoladas = 0;
  for (const s of [1010, 1013, 1044, 1058, 1071, 1171, 5000, 5070, 5195]) {
    const r = sorteio(s);
    const paredes = [];
    const portas = [];
    const nW = 20 + Math.floor(r() * 60);
    for (let i = 0; i < nW; i++) {
      const a = [Math.round(r() * L), Math.round(r() * L)];
      const ang = r() < 0.5 ? Math.round(r() * 4) * Math.PI / 2 : r() * Math.PI * 2;
      const comp = 40 + r() * 300;
      const b = [Math.round(Math.min(L, Math.max(0, a[0] + Math.cos(ang) * comp))), Math.round(Math.min(L, Math.max(0, a[1] + Math.sin(ang) * comp)))];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      if (i % 9 === 8) portas.push(porta(`d${i}`, a, b, ["aberta", "fechada"][i % 2]));
      else paredes.push(parede(`w${i}`, a, b, tipos[i % tipos.length]));
    }
    for (let i = 0; i < 6; i++) {
      const x = Math.round(r() * 800);
      const y = Math.round(r() * 800);
      const w = 100 + Math.round(r() * 150);
      paredes.push(parede(`s${i}a`, [x, y], [x + w, y]), parede(`s${i}b`, [x + w, y], [x + w, y + w]), parede(`s${i}c`, [x + w, y + w], [x + Math.round(w / 2), y + w]), parede(`s${i}d`, [x, y + w], [x, y]));
    }
    const segs = [...paredes, ...portas];
    const luzes = Array.from({ length: 1 + Math.floor(r() * 8) }, (_, i) => luzEm(`l${i}`, Math.round(r() * L), Math.round(r() * L), r(), 1 + r() * 4, { bloqueadaPorParede: r() < 0.8 }))
      .filter((l) => !segs.some((w) => distSeg([l.x, l.y], w.a, w.b) < 3));
    const luz = ["plena", "escuridao"][s % 2];
    const c = cena({ paredes, portas, luzes, luz });
    const piso = c.pisos[0];
    const nO = 1 + Math.floor(r() * 3);
    const obs = [];
    while (obs.length < nO) {
      const o = [5 + r() * 990, 5 + r() * 990];
      if (!segs.some((w) => distSeg(o, w.a, w.b) < 3)) obs.push(o);
    }
    const sentidos = r() < 0.3 ? { visaoNoEscuro: 1 + r() * 2 } : {};
    const olhar = V.montarOlhar({ cena: c, observadores: obs.map((o, i) => olho(`o${i}`, o[0], o[1], sentidos)) });
    // O caminho do Worker (com as arestas isoladas das luzes fixas) e o arranjo completo dão a mesma área, ponto a ponto.
    const arr = V.prepararArranjo(olhar.conjuntos, olhar.estatico);
    const bruto = arr.classificar(olhar.regraA);
    const A = V.arredondarAneis(bruto);
    if (JSON.stringify(bruto) !== JSON.stringify(V.prepararArranjo(olhar.conjuntos).classificar(olhar.regraA))) diferemSemIsolar.push(s);
    isoladas += arr.isoladas;
    if (arr.abertas) abertasPor[s] = arr.abertas;
    for (let n = 0; n < 200; n++) {
      const p = [r() * L, r() * L];
      if (pertoDasArestas(p, A, 2) || segs.some((w) => distSeg(p, w.a, w.b) < 2)) continue;
      if (luzes.some((l) => Math.abs(Math.hypot(p[0] - l.x, p[1] - l.y) - l.raioPenumbraM * 100) < 2)) continue;
      if (sentidos.visaoNoEscuro && obs.some((o) => Math.abs(Math.hypot(p[0] - o[0], p[1] - o[1]) - sentidos.visaoNoEscuro * 100) < 2)) continue;
      const esperado = obs.some((o) => {
        if (bloqueioNoPiso({ a: o, b: p }, piso).visao === BLOQUEIO.SIM) return false;
        if (luz !== "escuridao") return true;
        if (sentidos.visaoNoEscuro && Math.hypot(p[0] - o[0], p[1] - o[1]) <= sentidos.visaoNoEscuro * 100) return true;
        return piso.luzes.some((l) => faixaDaLuz(l, p, { piso, pxPorMetro: 100 }) !== null);
      });
      conferidos++;
      if (dentro(A, p[0], p[1]) !== esperado) erros++;
    }
  }
  t("as sementes do estresse batem com o juiz", erros, 0);
  t("as sementes do estresse fecham os anéis", Object.keys(abertasPor), []);
  t("as sementes do estresse: isolar as arestas das luzes não muda a área", diferemSemIsolar, []);
  t("as sementes do estresse isolam arestas de luz", isoladas > 0, true);
  t("pontos conferidos nas sementes do estresse", conferidos > 1200, true);
}

/* ============================================================ */
/* 3. LUZ, ESCURIDÃO E SENTIDOS (DR-11, DR-15)                    */
/* ============================================================ */

{
  const escura = cena({ luz: "escuridao", luzes: [luzEm("l", 800, 500, 1, 2)] });
  const a = vista(escura, [olho("a", 200, 500)]).area.poligono;
  t("escuridão: vê só a penumbra da luz", [dentro(a, 800, 500), dentro(a, 650, 500), dentro(a, 200, 500), dentro(a, 450, 500)], [true, true, false, false]);
  const dv = vista(escura, [olho("a", 200, 500, { visaoNoEscuro: 1.5 })]).area.poligono;
  t("Visão no Escuro: vê no alcance", [dentro(dv, 300, 500), dentro(dv, 340, 500), dentro(dv, 360, 500), dentro(dv, 800, 500)], [true, true, false, true]);
  const nulo = vista(escura, [olho("a", 200, 500, { visaoNoEscuro: null, percepcaoAsCegas: 0 })]).area.poligono;
  t("sentido nulo e zero não estendem (DR-15)", dentro(nulo, 210, 500), false);
  const pc = vista(cena({ luz: "escuridao", paredes: [parede("w", [300, 0], [300, 1000])] }), [olho("a", 200, 500, { percepcaoAsCegas: 3 })]).area.poligono;
  t("Percepção às Cegas: percebe no alcance e respeita a parede", [dentro(pc, 100, 500), dentro(pc, 290, 500), dentro(pc, 310, 500)], [true, true, false]);
  const penumbra = vista(cena({ luz: "penumbra" }), [olho("a", 200, 500)]).area.poligono;
  t("ambiente Penumbra (Escuridão Leve) deixa ver", areaTotal(penumbra), 1000 * 1000);
  const presa = cena({ luz: "escuridao", luzes: [luzEm("l", 0, 0, 1, 1, { presaA: "a" })] });
  const comTocha = vista(presa, [olho("a", 600, 600)], { tokens: [{ id: "a", x: 600, y: 600 }] }).area.poligono;
  t("luz presa ao token anda com ele", [dentro(comTocha, 650, 600), dentro(comTocha, 50, 50)], [true, false]);
  t("luz presa a token ausente não acende", vista(presa, [olho("a", 600, 600)]).area.poligono, []);
  const regiao = { id: "r", forma: retangulo(400, 0, 600, 1000), comportamento: "escuridao" };
  const comRegiao = vista(cena({ regioes: [regiao] }), [olho("a", 200, 500)]).area.poligono;
  t("região Escuridão corta a vista em luz plena", [dentro(comRegiao, 300, 500), dentro(comRegiao, 500, 500), dentro(comRegiao, 700, 500)], [true, false, true]);
  const magica = cena({ regioes: [regiao] });
  const olhoNoEscuro = [olho("a", 350, 500, { visaoNoEscuro: 1 })];
  const dvPadrao = vista(magica, olhoNoEscuro).area.poligono;
  const dvRegiao = vista(magica, olhoNoEscuro, { visaoNoEscuroEmEscuridaoMagica: true }).area.poligono;
  t("Escuridão mágica bloqueia Visão no Escuro por padrão", dentro(dvPadrao, 420, 500), false);
  t("com a opção do Mestre, Visão no Escuro alcança parte da escuridão mágica", [dentro(dvRegiao, 420, 500), dentro(dvRegiao, 500, 500)], [true, false]);
  const sobParede = cena({ paredes: [parede("w", [300, 0], [300, 1000])] });
  t("a visão inicia bloqueada sobre a parede", vista(sobParede, [olho("a", 300, 500)]).area.poligono, []);
  t("nível de luz no ponto", [
    V.nivelDeLuz({ cena: escura, piso: V.pisoDe(escura), ponto: [800, 520], luzes: V.luzesDoPiso(V.pisoDe(escura), { pxPorMetro: 100 }) }),
    V.nivelDeLuz({ cena: escura, piso: V.pisoDe(escura), ponto: [650, 500], luzes: V.luzesDoPiso(V.pisoDe(escura), { pxPorMetro: 100 }) }),
    V.nivelDeLuz({ cena: escura, piso: V.pisoDe(escura), ponto: [100, 500], luzes: V.luzesDoPiso(V.pisoDe(escura), { pxPorMetro: 100 }) }),
  ], ["iluminado", "leve", "total"]);
  const desenho = vista(escura, [olho("a", 700, 500)]).area;
  t("a luz que toca A vai ao desenhista com o anel", [desenho.luzes.length, desenho.luzes[0].id, desenho.luzes[0].penumbra, desenho.luzes[0].poligono.length], [1, "l", 200, 1]);
  t("Visão no Escuro vai ao desenhista em px", vista(escura, [olho("a", 200, 500, { visaoNoEscuro: 1.5 })]).area.visaoNoEscuro, [{ x: 200, y: 500, raio: 150 }]);
}

/* ============================================================ */
/* 4. R, V, A E M (seção 3.5)                                    */
/* ============================================================ */

{
  const revela = (forma) => ({ modo: "revelar", forma });
  const cobre = (forma) => ({ modo: "cobrir", forma });
  const comNevoa = (passos, extra = {}) => cena({ nevoa: { ligada: true, passos }, ...extra });
  const mem = (v) => v.memoria.faixas;

  const desligada = vista(cena({ nevoa: { ligada: false, passos: [cobre(retangulo(0, 0, 1000, 1000))] } }), [olho("a", 500, 500)]);
  t("névoa desligada: R é a cena inteira", canon(desligada.revelado), canon(CAIXA));
  const nada = vista(comNevoa([]), [olho("a", 500, 500)], { memoriaAnterior: { celulaPx: 100, faixas: [[0, 0, 9]] } });
  t("névoa ligada sem passo: nada revelado, nada visível, e a memória some", [nada.revelado, nada.area.poligono, mem(nada)], [[], [], []]);
  const buraco = vista(comNevoa([revela(retangulo(0, 0, 600, 600)), cobre(retangulo(200, 200, 400, 400))]), [olho("a", 100, 100)]);
  t("Revelar e depois Cobrir: R com buraco", [areaTotal(buraco.revelado), dentro(buraco.revelado, 300, 300), dentro(buraco.revelado, 500, 500)], [600 * 600 - 200 * 200, false, true]);
  t("A é R ∩ V", [areaTotal(buraco.area.poligono), dentro(buraco.area.poligono, 300, 300), dentro(buraco.area.poligono, 700, 700)], [600 * 600 - 200 * 200, false, false]);
  t("M marca as células com o centro em A", mem(buraco), [[0, 0, 5], [1, 0, 5], [2, 0, 1], [2, 4, 5], [3, 0, 1], [3, 4, 5], [4, 0, 5], [5, 0, 5]]);
  const depois = vista(comNevoa([revela(retangulo(0, 0, 1000, 1000))]), [olho("a", 900, 900)], { memoriaAnterior: buraco.memoria });
  t("M é a união das áreas já vistas", mem(depois), Array.from({ length: 10 }, (_, l) => [l, 0, 9]));
  const coberta = vista(comNevoa([revela(retangulo(0, 0, 1000, 1000)), cobre(retangulo(0, 0, 1000, 500))]), [olho("a", 900, 900)], { memoriaAnterior: depois.memoria });
  t("cobrir de novo apaga a memória (M recortada pelo R atual)", mem(coberta), Array.from({ length: 5 }, (_, l) => [l + 5, 0, 9]));
  const guardada = vista(comNevoa([revela(retangulo(0, 0, 1000, 1000))], { paredes: [parede("w", [500, 0], [500, 1000])] }), [olho("a", 250, 500)], { memoriaAnterior: { celulaPx: 100, faixas: [[9, 9, 9]] } });
  t("M guarda o que A não vê mais", mem(guardada), [...Array.from({ length: 10 }, (_, l) => [l, 0, 4]), [9, 9, 9]]);
  t("memória reamostrada quando a célula muda", mem(vista(comNevoa([revela(retangulo(0, 0, 1000, 1000))]), [], { memoriaAnterior: { celulaPx: 50, faixas: [[0, 0, 3], [1, 0, 3]] } })), [[0, 0, 1]]);
  const individual = vista(comNevoa([revela(retangulo(0, 0, 1000, 1000))], { paredes: [parede("w", [500, 0], [500, 1000])] }), [olho("a", 250, 500)]);
  const compartilhada = vista(comNevoa([revela(retangulo(0, 0, 1000, 1000))], { paredes: [parede("w", [500, 0], [500, 1000])] }), [olho("a", 250, 500), olho("b", 750, 500)]);
  t("visão individual contra a compartilhada (a projeção escolhe os observadores)", [areaTotal(individual.area.poligono), areaTotal(compartilhada.area.poligono)], [500 * 1000, 1000 * 1000]);
  const doisPisos = normalizarCena({
    id: "c2", largura: L, altura: L, grade: { celulaPx: 100, metrosPorCelula: 1 },
    pisos: [{ id: "p1", ordem: 0 }, { id: "p2", ordem: 1, paredes: [parede("w", [500, 0], [500, 1000])] }],
  });
  t("piso de outro não entra: a parede do piso de cima não corta o térreo", [
    areaTotal(V.calcularVista({ cena: doisPisos, pisoId: "p1", observadores: [olho("a", 250, 500)] }).area.poligono),
    areaTotal(V.calcularVista({ cena: doisPisos, pisoId: "p2", observadores: [olho("a", 250, 500)] }).area.poligono),
  ], [1000 * 1000, 500 * 1000]);
  t("piso inexistente: área nula", V.calcularVista({ cena: doisPisos, pisoId: "p9", observadores: [] }).area, null);
  const regras = V.montarOlhar({ cena: comNevoa([revela(retangulo(0, 0, 500, 1000))]), observadores: [olho("a", 250, 500)] });
  const arr = V.prepararArranjo(regras.conjuntos);
  t("as regras R, V e A do mesmo arranjo", [regras.regraR, regras.regraV, regras.regraA].map((r) => areaTotal(V.arredondarAneis(arr.classificar(r)))), [500 * 1000, 1000 * 1000, 500 * 1000]);
}

/* ============================================================ */
/* 5. DETERMINISMO, CACHE E FORMATO                              */
/* ============================================================ */

{
  const c = cenaSorteada(3, { luz: "escuridao", luzes: [luzEm("l1", 300, 300, 1, 3), luzEm("l2", 700, 600, 1, 2), luzEm("l3", 500, 500, 0, 1, { presaA: "a" })], nevoa: { ligada: true, passos: [{ modo: "revelar", forma: retangulo(0, 0, 900, 900) }] } });
  const entrada = { cena: c, observadores: [olho("a", 500, 520, { visaoNoEscuro: 2 }), olho("b", 120, 860)], tokens: [{ id: "a", x: 500, y: 520 }] };
  const cache = V.criarCacheDeIndices();
  const sem = JSON.stringify(V.calcularVista(entrada));
  t("mesma entrada, mesma saída", JSON.stringify(V.calcularVista(entrada)), sem);
  t("com cache, a mesma saída", [JSON.stringify(V.calcularVista(entrada, cache)), JSON.stringify(V.calcularVista(entrada, cache))], [sem, sem]);
  const v = JSON.parse(sem);
  t("formato da vista", Object.keys(v).sort(), ["area", "memoria", "revelado", "versaoAlgoritmo"]);
  t("pontos em px inteiros (C-16)", v.area.poligono.flat().every(([x, y]) => Number.isInteger(x) && Number.isInteger(y)), true);
  t("a memória sai normalizada", v.memoria, normalizarMemoria(v.memoria));
  t("a memória cabe no teto local num piso de 1000 px", JSON.stringify(v.memoria).length < TETO_MEMORIA_LOCAL_BYTES, true);
  t("versão do algoritmo", v.versaoAlgoritmo, V.VERSAO_ALGORITMO_VISAO);
  t("arranjo: regra verdadeira fora de tudo é recusada", (() => { try { V.prepararArranjo([CAIXA]).classificar((d) => !d(0)); return "aceitou"; } catch (e) { return e.message; } })(), "Regra Sem Borda");
  t("faixas de células por linha", V.faixasDoMapa(Uint8Array.from([1, 1, 0, 1, 0, 0, 1, 1]), 4, 2), [[0, 0, 1], [0, 3, 3], [1, 2, 3]]);
}

/* ============================================================ */
/* 6. A MEMÓRIA NA LOJA `exploracao` (C-07)                     */
/* ============================================================ */

{
  const adaptador = adaptadorEmMemoria();
  const deposito = criarDepositoDeMidia({ adaptador, referencias: () => ({}) });
  const loja = deposito.loja(LOJAS.EXPLORACAO);
  const m = CLI.criarMemoriaDeExploracao({ loja, ligado: () => true, agora: () => 7 });
  const olhar = CLI.olharDe("enc1", "mesa");
  const memoria = { celulaPx: 100, faixas: [[0, 0, 3]] };
  t("grava na chave da cena e do piso", [await m.gravar("c1", "p1", olhar, memoria), [...adaptador.dados.exploracao.keys()]], [{ ok: true }, [chaveDaExploracao("c1", "p1")]]);
  t("lê de volta", await m.ler("c1", "p1", olhar), memoria);
  t("outro Encontro não vê a memória", await m.ler("c1", "p1", CLI.olharDe("enc2", "mesa")), null);
  t("o valor guardado", adaptador.dados.exploracao.get(chaveDaExploracao("c1", "p1")), { versao: 1, olhares: { [olhar]: { celulaPx: 100, faixas: [[0, 0, 3]], em: 7 } } });
  const pequena = CLI.criarMemoriaDeExploracao({ loja, ligado: () => true, teto: 200 });
  const grande = { celulaPx: 10, faixas: Array.from({ length: 50 }, (_, l) => [l, 0, 1]) };
  t("passa do teto: recusa com Memória no Limite e guarda a anterior", [await pequena.gravar("c1", "p1", olhar, grande), await m.ler("c1", "p1", olhar)], [{ ok: false, erro: "Memória no Limite" }, memoria]);
  t("o teto local é 64 KB por cena e piso", TETO_MEMORIA_LOCAL_BYTES, 65536);
  t("recusa __proto__ como olhar", await m.gravar("c1", "p1", "__proto__", memoria), { ok: false, erro: "Visão Indisponível" });
  adaptador.dados.exploracao.set(chaveDaExploracao("c1", "p2"), { versao: 1, olhares: JSON.parse(`{"__proto__":{"celulaPx":1,"faixas":[]},"x":{"celulaPx":100,"faixas":[[0,0,0]],"campoNovo":1}}`) });
  t("valor guardado com __proto__ é descartado, o resto lido", [await m.ler("c1", "p2", "x"), Object.getPrototypeOf({}).celulaPx], [{ celulaPx: 100, faixas: [[0, 0, 0]] }, undefined]);
  t("esquecer um olhar", [await m.esquecer("c1", "p1", olhar), await m.ler("c1", "p1", olhar)], [{ ok: true }, null]);
  const desligada = CLI.criarMemoriaDeExploracao({ loja, ligado: () => false });
  t("sem dev_vtt nada é lido nem gravado", [await desligada.gravar("c1", "p1", olhar, memoria), await desligada.ler("c1", "p2", "x")], [{ ok: false, erro: "VTT Desligado" }, null]);

  // O controlador junta o cliente e a memória: a segunda vista lembra a primeira, inclusive de uma página nova.
  const c = cena({ paredes: [parede("w", [500, 0], [500, 1000])] });
  const cliente = CLI.criarClienteDaVisao({ criarWorker: () => null });
  const controle = CLI.criarVisaoDoMapa({ cliente, memoria: m });
  const r1 = await controle.atualizar({ cena: c, encontroId: "enc1", observadores: [olho("a", 250, 500)] });
  const outro = CLI.criarVisaoDoMapa({ cliente: CLI.criarClienteDaVisao({ criarWorker: () => null }), memoria: m });
  const r2 = await outro.atualizar({ cena: c, encontroId: "enc1", observadores: [olho("a", 750, 500)] });
  t("a vista sai na forma de desenharVisao", [Object.keys(r1.visao).sort(), r1.aviso], [["area", "memoria"], null]);
  t("a memória sobrevive a outro controlador (o aparelho lembra)", r2.visao.memoria.faixas, Array.from({ length: 10 }, (_, l) => [l, 0, 9]));
  const semGuardar = CLI.criarVisaoDoMapa({ cliente, memoria: m, guardar: false });
  t("sem guardar (a prévia) não lê nem grava o aparelho", (await semGuardar.atualizar({ cena: c, encontroId: "enc9", observadores: [olho("a", 250, 500)] })).visao.memoria.faixas.length, 10);
  t("e não deixou nada na loja", await m.ler("c1", "p1", CLI.olharDe("enc9", "mesa")), null);
}

/* ============================================================ */
/* 7. O CLIENTE DO WORKER                                        */
/* ============================================================ */

{
  const c = cena({ paredes: [parede("w", [500, 0], [500, 1000])] });
  const esperado = V.calcularVista({ cena: c, observadores: [olho("a", 250, 500)] });
  const linha = CLI.criarClienteDaVisao({ criarWorker: () => null });
  t("sem Worker: a conta na linha, igual", [linha.noWorker(), JSON.stringify((await linha.calcular({ cena: c, observadores: [olho("a", 250, 500)] })).resultado)], [false, JSON.stringify(esperado)]);

  const mensagens = [];
  const falso = () => {
    const w = {
      cena: undefined,
      postMessage(msg) {
        mensagens.push(msg);
        if ("cena" in msg) w.cena = msg.cena;
        setTimeout(() => {
          const entrada = { ...msg.entrada, cena: w.cena };
          const resultado = msg.tipo === "vistos" ? V.vistosPor(entrada, msg.candidatos) : V.calcularVista(entrada);
          w.onmessage?.({ data: { id: msg.id, resultado, ms: 1 } });
        }, 1);
      },
      terminate() { w.encerrado = true; },
    };
    return w;
  };
  const cliente = CLI.criarClienteDaVisao({ criarWorker: falso });
  const p1 = cliente.calcular({ cena: c, observadores: [olho("a", 250, 500)] });
  const p2 = cliente.calcular({ cena: c, observadores: [olho("a", 260, 500)] });
  const p3 = cliente.calcular({ cena: c, observadores: [olho("a", 250, 500)] });
  const [r1, r2, r3] = await Promise.all([p1, p2, p3]);
  t("o pedido mais novo troca o que esperava na fila", [JSON.stringify(r1.resultado) === JSON.stringify(esperado), r2, JSON.stringify(r3.resultado) === JSON.stringify(esperado)], [true, null, true]);
  t("a cena só viaja quando muda", mensagens.map((m) => "cena" in m), [true, false]);
  t("o Worker não recebe a cena dentro da entrada", mensagens.every((m) => !("cena" in m.entrada)), true);
  const vistos = await cliente.vistos({ cena: c, observadores: [olho("a", 250, 500)] }, [{ id: "x", x: 400, y: 500 }, { id: "y", x: 800, y: 500 }]);
  t("vistos pelo Worker", vistos.resultado, [{ combatenteId: "x", vistoPor: ["a"] }]);

  let caiu = null;
  const quebrado = () => {
    const w = { postMessage() { setTimeout(() => w.onerror?.({}), 1); }, terminate() { caiu = true; } };
    return w;
  };
  const fraco = CLI.criarClienteDaVisao({ criarWorker: quebrado });
  const r = await fraco.calcular({ cena: c, observadores: [olho("a", 250, 500)] });
  t("Worker que cai: a conta vai para a linha e o pedido não se perde", [caiu, fraco.noWorker(), JSON.stringify(r.resultado) === JSON.stringify(esperado)], [true, false, true]);
  const lanca = CLI.criarClienteDaVisao({ criarWorker: () => { throw new Error("sem worker"); } });
  t("Worker que nem nasce: conta na linha", lanca.noWorker(), false);
  const erro = await linha.calcular({ cena: { get pisos() { throw new Error("x"); } }, observadores: [] });
  t("falha vira o aviso Visão Indisponível", erro, { erro: "Visão Indisponível" });
  const encerrado = CLI.criarClienteDaVisao({ criarWorker: falso });
  const pendente = encerrado.calcular({ cena: c, observadores: [] });
  encerrado.encerrar();
  t("encerrar resolve o pendente com null", await pendente, null);
}

/* ============================================================ */
/* 8. A FERRAMENTA NÉVOA                                         */
/* ============================================================ */

{
  const ferramenta = ENC.ferramentas().find((f) => f.id === "nevoa");
  const painel = ENC.paineis().find((p) => p.id === "nevoa");
  t("ferramenta e painel registrados, só Mestre e só no computador", [ferramenta?.rotulo, ferramenta?.papeis, ferramenta?.soNoComputador, painel?.titulo, painel?.soNoComputador], ["Névoa", ["mestre"], true, "Névoa", true]);

  let atual = cena({ nevoa: { ligada: true, passos: [] } });
  const desenhos = [];
  const api = {
    get cena() { return atual; },
    get piso() { return atual.pisos[0]; },
    papel: "mestre",
    camera: {},
    contexto: { editarCena: (passo) => { atual = passo(atual); return { ok: true }; } },
    desenhar: (f) => desenhos.push(f),
  };
  const ev = (x, y, extra = {}) => ({ mundo: { x, y }, tela: { x, y }, botao: 0, toque: false, ...extra });
  const espera = () => new Promise((r) => setTimeout(r, 0));
  const f = ferramenta.criar(api);
  const estado = NEV.estadoDaNevoa(api.camera);
  f.aoApertar(ev(0, 0)); f.aoMover(ev(300, 400)); f.aoSoltar(ev(300, 400));
  await espera();
  t("Retângulo revela", atual.pisos[0].nevoa.passos, [{ modo: "revelar", forma: { tipo: "retangulo", pontos: [[0, 0], [300, 400]] } }]);
  estado.mudar({ modo: "cobrir", forma: "poligono" });
  t("Polígono: cada clique é um ponto", [f.aoApertar(ev(10, 10)), f.aoApertar(ev(100, 10)), f.aoApertar(ev(100, 100))], [true, true, true]);
  f.aoApertar(ev(11, 11));
  await espera();
  t("Polígono fecha no primeiro ponto e cobre", atual.pisos[0].nevoa.passos[1], { modo: "cobrir", forma: { tipo: "poligono", pontos: [[10, 10], [100, 10], [100, 100]] } });
  f.aoApertar(ev(500, 500)); f.aoApertar(ev(600, 500)); f.aoApertar(ev(600, 600));
  t("Enter fecha o polígono", f.aoTecla({ key: "Enter" }), true);
  await espera();
  t("três passos", atual.pisos[0].nevoa.passos.length, 3);
  estado.mudar({ modo: "revelar", forma: "pincel", raioM: 1 });
  f.aoApertar(ev(500, 800)); f.aoMover(ev(530, 800)); f.aoMover(ev(560, 800)); f.aoMover(ev(620, 800)); f.aoSoltar(ev(620, 800));
  await espera();
  t("Pincel: um círculo a cada meio raio", atual.pisos[0].nevoa.passos.slice(3).map((p) => [p.forma.tipo, p.forma.pontos[0]]), [["circulo", [500, 800]], ["circulo", [560, 800]], ["circulo", [620, 800]]]);
  t("toque e botão direito não tomam o gesto", [f.aoApertar(ev(1, 1, { toque: true })), f.aoApertar(ev(1, 1, { botao: 2 }))], [false, false]);
  t("o contorno de R vai à tela", desenhos.at(-1).some((d) => d.tipo === "poligono" && d.tracejado), true);
  f.desmontar();
  t("desmontar limpa a ferramenta", estado.ler().ferramenta, false);

  // Compactar: passados os 64 passos, R é escrito de novo e não muda.
  let c = cena({ nevoa: { ligada: true, passos: [] } });
  const r = sorteio(5);
  const passos = Array.from({ length: 70 }, (_, i) => ({ modo: i % 3 === 2 ? "cobrir" : "revelar", forma: { tipo: "circulo", pontos: [[Math.round(r() * 900 + 50), Math.round(r() * 900 + 50)], [0, 0]] } }))
    .map((p) => ({ ...p, forma: { ...p.forma, pontos: [p.forma.pontos[0], [p.forma.pontos[0][0] + 40 + Math.round(r() * 80), p.forma.pontos[0][1]]] } }));
  const antes = V.aneisRevelados({ ...c.pisos[0], nevoa: { ligada: true, passos } }, V.caixaDoPiso(c, c.pisos[0]));
  c = NEV.passoDaNevoa({ cenaId: "c1", pisoId: "p1", passos })(c);
  const depois = V.aneisRevelados(c.pisos[0], V.caixaDoPiso(c, c.pisos[0]));
  t("compactação reduz os passos", c.pisos[0].nevoa.passos.length < 70, true);
  t("compactação guarda R (área a menos de 0,5%)", Math.abs(areaTotal(depois) / areaTotal(antes) - 1) < 0.005, true);
  const pontos = Array.from({ length: 400 }, () => [r() * L, r() * L]).filter((p) => !pertoDasArestas(p, antes, 2));
  t("compactação guarda R ponto a ponto", pontos.filter((p) => dentro(antes, p[0], p[1]) !== dentro(depois, p[0], p[1])).length, 0);
  t("os passos compactados começam por Revelar", c.pisos[0].nevoa.passos[0].modo, "revelar");
  t("passosDoRevelado: buraco vira Cobrir depois do Revelar", NEV.passosDoRevelado([[[0, 0], [100, 0], [100, 100], [0, 100]], [[20, 20], [20, 80], [80, 80], [80, 20]]]).map((p) => p.modo), ["revelar", "cobrir"]);
  const tudo = NEV.passoDeTudo({ cenaId: "c1", pisoId: "p1", modo: "revelar" })(cena({ nevoa: { ligada: false, passos: [] } })).pisos[0].nevoa;
  t("Revelar Tudo liga e revela a caixa", [tudo.ligada, tudo.passos.length, tudo.passos[0].forma.pontos], [true, 1, [[0, 0], [1000, 0], [1000, 1000], [0, 1000]]]);
  t("Cobrir Tudo deixa sem passo", NEV.passoDeTudo({ cenaId: "c1", pisoId: "p1", modo: "cobrir" })(c).pisos[0].nevoa.passos, []);
  const desligar = NEV.passoDeLigarNevoa({ cenaId: "c1", pisoId: "p1", ligada: false })(c).pisos[0].nevoa;
  t("desligar guarda os passos", [desligar.ligada, desligar.passos.length], [false, c.pisos[0].nevoa.passos.length]);
  t("passo de outra cena é recusado", (() => { try { NEV.passoDaNevoa({ cenaId: "x", pisoId: "p1", passos: [] })(c); return "aceitou"; } catch (e) { return e.message; } })(), "Cena Indisponível");
  t("piso inexistente é recusado", (() => { try { NEV.passoDeLigarNevoa({ cenaId: "c1", pisoId: "p9", ligada: true })(c); return "aceitou"; } catch (e) { return e.message; } })(), "Piso Indisponível");
  t("passo vazio não muda a cena", NEV.passoDaNevoa({ cenaId: "c1", pisoId: "p1", passos: [] })(c) === c, true);

  // Jogador não usa a ferramenta.
  const doJogador = ferramenta.criar({ ...api, papel: "jogador", camera: {} });
  t("jogador não pega o gesto", doJogador.aoApertar(ev(1, 1)), false);
}

/* ============================================================ */
/* 9. REVELAR AO SER VISTO (D-08)                                */
/* ============================================================ */

{
  t("registrado na linha principal", REG.itemRegistrado("revelarAoSerVisto"), true);
  const c = cena({ paredes: [parede("w", [500, 0], [500, 1000])] });
  const entrada = { cena: c, observadores: [olho("pc1", 250, 500), olho("pc2", 260, 200)] };
  const vistos = V.vistosPor(entrada, [
    { id: "perto", x: 400, y: 500 },
    { id: "atras", x: 800, y: 500 },
    { id: "rente", x: 550, y: 500, lado: 1 },
    { id: "grande", x: 600, y: 500, lado: 2 },
    { id: "pegada", x: 540, y: 500, lado: 1 }, // a pegada (100 px) passa a parede e toca a área
    { id: "ruim" },
  ]);
  t("vistos: quem está na área de algum personagem, pela pegada", vistos, [
    { combatenteId: "perto", vistoPor: ["pc1", "pc2"] }, { combatenteId: "pegada", vistoPor: ["pc1", "pc2"] },
  ]);
  const comNevoa = cena({ paredes: [parede("w", [500, 0], [500, 1000])], nevoa: { ligada: true, passos: [{ modo: "revelar", forma: retangulo(0, 0, 300, 1000) }] } });
  t("fora de R ninguém é visto", V.vistosPor({ ...entrada, cena: comNevoa }, [{ id: "perto", x: 400, y: 500 }]), []);
  {
    // A vista com `candidatos` traz os mesmos vistos, do mesmo arranjo (o ciclo do projetor numa conta só).
    const cand = [{ id: "perto", x: 400, y: 500 }, { id: "atras", x: 800, y: 500 }, { id: "pegada", x: 540, y: 500, lado: 1 }];
    const iguais = [entrada, { ...entrada, observadores: [olho("pc1", 250, 500)] }, { ...entrada, cena: comNevoa }, { ...entrada, cena: cena({ luz: "escuridao", paredes: [parede("w", [500, 0], [500, 1000])], luzes: [luzEm("l", 420, 500, 1, 2)] }) }]
      .map((e) => [V.calcularVista({ ...e, candidatos: cand }).vistos, V.vistosPor(e, cand)]);
    t("a vista com candidatos traz os vistos de vistosPor", iguais.map(([x, y]) => JSON.stringify(x) === JSON.stringify(y)), [true, true, true, true]);
    t("a vista sem candidatos não traz vistos", "vistos" in V.calcularVista(entrada), false);
  }
  const passo = REV.prepararRevelar({ visto: vistos[0], nomes: { pc1: "Ana", pc2: "Bento" } });
  t("nasce em Sugerir (D-08), com Visto por", [passo.modo, passo.acao, passo.avisos, passo.passo.entrada.alvos], ["sugerir", "previa", ["Visto por Ana", "Visto por Bento"], ["perto"]]);
  t("aplicar é DEFINIR_VISAO para Só Nome", REV.acoesDoRevelar(passo.passo), [{ tipo: "DEFINIR_VISAO", id: "perto", visao: "nome" }]);
  const mesaDesligada = REV.prepararRevelar({ chaveVtt: { visao: { revelarAoSerVisto: "desligado" } }, visto: vistos[0] });
  t("a mesa desligada não revela", [mesaDesligada.modo, REV.acoesDoRevelar(mesaDesligada.passo)], ["desligado", []]);
  const automatico = REV.prepararRevelar({ chaveVtt: { visao: { revelarAoSerVisto: "automatico" } }, visto: vistos[0] });
  t("Automático aplica sem perguntar", [automatico.modo, automatico.acao], ["automatico", "aplicar"]);
  t("sem a linha de vistos falta o dado", REV.prepararRevelar({ visto: { combatenteId: "x", vistoPor: [] } }).modo, "desligado");
  t("candidatos: só criaturas Ocultas com posição", REV.candidatosAoRevelar([
    { id: "a", tipo: "criatura", visao: "oculta" }, { id: "b", tipo: "criatura", visao: "nome" },
    { id: "c", tipo: "personagem", visao: "oculta" }, { id: "d", tipo: "criatura", visao: "oculta" },
  ], { a: { x: 1, y: 2, lado: 2 }, b: { x: 1, y: 1 }, c: { x: 1, y: 1 } }), [{ id: "a", x: 1, y: 2, lado: 2 }]);
}

/* ============================================================ */
/* 10. O TEXTO DAS FONTES                                        */
/* ============================================================ */

{
  const arquivos = ["visao-worker.js", "ferramentas/visao.js", "ferramentas/nevoa.js", "ferramentas/PainelDaNevoa.jsx", "ferramentas/revelar-ao-ser-visto.js"];
  const ler = (f) => readFileSync(new URL(`${vtt}${f}`, import.meta.url), "utf8");
  t("nenhum travessão", arquivos.filter((f) => ler(f).includes(String.fromCharCode(0x2014))), []);
  t("nenhum caractere de aviso U+26A0", arquivos.filter((f) => ler(f).includes(String.fromCharCode(0x26a0))), []);
  t("o painel usa o AlertTriangle", /AlertTriangle/.test(ler("ferramentas/PainelDaNevoa.jsx")), true);
  t("o Worker não importa tela, armazenamento nem React", (ler("visao-worker.js").match(/from\s+"([^"]+)"/g) ?? []).filter((i) => /react|midia|cena-loja|preferencia|nuvem|lucide/.test(i)), []);
  const importa = (f) => [...ler(f).matchAll(/^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm)].map((m) => m[1]);
  t("nada do VTT entra em config nem no combatente", arquivos.flatMap(importa).filter((i) => /modelo|operacoes|redutor|motores|contrato-chave|usar-encontro|nuvem/.test(i)), []);
  const textos = [
    ...Object.values(NEV.FORMAS_DA_NEVOA), ...Object.values(NEV.MODOS_DA_NEVOA), CLI.AVISO_MEMORIA_NO_LIMITE, V.AVISO_VISAO_INDISPONIVEL,
    "Névoa Ligada", "Raio do Pincel", "Revelar Tudo", "Cobrir Tudo", "Visto por Ana",
  ];
  const titulo = (s) => s.split(" ").every((p, i) => i === 0 || ["de", "do", "da", "em", "e", "no", "por", "ao"].includes(p) || p[0] === p[0].toUpperCase());
  t("texto de tela em Title Case", textos.filter((s) => !titulo(s)), []);
  t("nenhum texto de tela com ponto e vírgula", textos.filter((s) => s.includes(";")), []);
}

if (falhas.length) {
  console.error(falhas.join("\n"));
  console.error(`\n${falhas.length} FALHA(S), ${ok} passaram`);
  process.exitCode = 1;
} else console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

/* O toque no mapa do VTT (T-44, 2026-12-13, plano seções 2.4, 2.10 e 3.3).
   Código em src/systems/afty/encontros/vtt/telas/usar-gestos.js. O gancho roda de verdade sobre um `react`, um
   elemento e um relógio de mentira. O que precisa de navegador (a folha, o CSS, o Voltar) é conferido com Playwright.

   Este assert prende:
   1. toque longo: menu no token, ping no vazio;
   2. toque duplo contado pelo próprio gancho (Ficha e Centralizar na Vez), e o `dblclick` só do mouse;
   3. o clique que o navegador sintetiza depois de um toque no mapa é sempre cancelado;
   4. o alvo de 44 px do token no dedo;
   5. a ferramenta só recebe o gesto de dedo quando ele se decide, e a pinça não deixa nada para trás;
   6. Selecionar Vários, arrasto de token, arrasto de câmera e pinça;
   7. o texto que o toque longo mostra num controle. */

import { register } from "node:module";

const MODULO_REACT = "data:text/javascript," + encodeURIComponent(
  "const R = globalThis.__reactFalso; export const { useEffect, useRef, useState } = R; export default R;");
register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s,c,n){if(s==="react")return{url:${JSON.stringify(MODULO_REACT)},shortCircuit:true};`
  + `try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);

let ok = 0;
const bad = [];
const t = (nome, achou, esperado) => {
  if (JSON.stringify(achou) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}: ${JSON.stringify(achou)} != ${JSON.stringify(esperado)}`);
};

let efeitos = [];
globalThis.__reactFalso = {
  useEffect: (f) => { efeitos.push(f); },
  useRef: (valor) => ({ current: valor }),
  useState: (valor) => [valor, () => {}],
};

/* O relógio do toque longo. */
let prazos = new Map();
let proximoPrazo = 0;
globalThis.setTimeout = (f, ms) => { prazos.set(++proximoPrazo, { f, ms }); return proximoPrazo; };
globalThis.clearTimeout = (id) => { prazos.delete(id); };
const vencer = () => {
  const lista = [...prazos.values()];
  prazos = new Map();
  for (const p of lista) p.f();
};

const TELAS = new URL("../src/systems/afty/encontros/vtt/telas/", import.meta.url);
const { useGestos, textoDaDica } = await import(new URL("usar-gestos.js", TELAS).href);
const { criarCamera } = await import(new URL("camera.js", TELAS).href);

/* Uma mesa nova: câmera no meio (tela 200,200 é o mundo 0,0), token `a` no meio e `b` 200 px à direita. */
function mesa({ zoom = 1, ferramenta = null, somando = false, comPing = true, alfinetes = [] } = {}) {
  const chamadas = [];
  const anotar = (nome) => (...args) => { chamadas.push([nome, ...args]); };
  const camera = criarCamera();
  camera.medida(400, 400);
  if (zoom !== 1) camera.zoom(zoom);
  const tokens = [{ id: "a", x: 0, y: 0, lado: 1 }, { id: "b", x: 200 / zoom, y: 0, lado: 1 }];
  const estado = {
    camera, tokens, celula: 100, ferramenta, somando,
    podeMover: () => true,
    selecionar: anotar("selecionar"),
    limpar: anotar("limpar"),
    arrastar: anotar("arrastar"),
    soltar: anotar("soltar"),
    cancelarArrasto: anotar("cancelar"),
    abrirFicha: anotar("ficha"),
    pedirMenu: (id) => chamadas.push(["menu", id]),
    centralizarNaVez: anotar("centralizar"),
    alfineteEm: (p, alcance) => alfinetes.find((n) => Math.hypot(n.x - p.x, n.y - p.y) <= alcance)?.id ?? null,
    abrirNota: anotar("nota"),
    ping: comPing ? (m) => chamadas.push(["ping", Math.round(m.x), Math.round(m.y)]) : null,
  };

  const ouvintes = {};
  const el = {
    dataset: {},
    addEventListener: (n, f) => { (ouvintes[n] ??= []).push(f); },
    removeEventListener: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture: () => {},
    focus: () => {},
  };
  efeitos = [];
  prazos = new Map();
  useGestos({ current: el }, () => estado);
  for (const f of efeitos) f();

  let relogio = 1000;
  let cancelados = 0;
  const prevenidos = [];
  const mandar = (nome, dados) => {
    const e = {
      button: 0, pointerType: "touch", pointerId: 1, timeStamp: relogio, cancelable: true,
      preventDefault: () => { if (nome === "touchend") cancelados += 1; prevenidos.push(nome); }, ...dados,
    };
    for (const f of ouvintes[nome] ?? []) f(e);
  };
  const em = (x, y, extra = {}) => ({ clientX: x, clientY: y, ...extra });
  const descer = (x, y, extra) => mandar("pointerdown", em(x, y, extra));
  const mover = (x, y, extra) => mandar("pointermove", em(x, y, extra));
  const subir = (x, y, extra = {}) => {
    mandar("pointerup", em(x, y, extra));
    if ((extra.pointerType ?? "touch") === "touch") mandar("touchend", {});
  };
  return {
    chamadas, camera, prevenidos, mandar, em, descer, mover, subir,
    tocar: (x, y, extra) => { descer(x, y, extra); subir(x, y, extra); },
    passar: (ms) => { relogio += ms; },
    cancelados: () => cancelados,
    nomes: () => chamadas.map((c) => c[0]),
  };
}

/* ---- 1. toque longo ---- */
{
  const m = mesa();
  m.descer(200, 200); vencer(); m.subir(200, 200);
  t("segurar o token abre o menu e não seleciona ao soltar", m.chamadas, [["menu", "a"]]);
  t("e o clique sintetizado é cancelado", m.cancelados(), 1);
}
{
  const m = mesa();
  m.descer(100, 300); vencer(); m.subir(100, 300);
  t("segurar no vazio faz o ping no ponto, sem limpar a seleção", m.chamadas, [["ping", -100, 100]]);
}
{
  const m = mesa({ comPing: false });
  m.descer(100, 300); vencer(); m.subir(100, 300);
  t("sem quem receba o ping, segurar no vazio vale como um toque", m.nomes(), ["limpar"]);
}
{
  const m = mesa();
  m.descer(100, 300); m.mover(130, 300); vencer(); m.subir(130, 300);
  t("andou antes do prazo: não há ping", m.nomes(), []);
}
{
  const m = mesa();
  m.descer(100, 300, { pointerType: "mouse" });
  t("o mouse não tem toque longo", prazos.size, 0);
}

/* ---- 2. toque duplo ---- */
{
  const m = mesa();
  m.tocar(200, 200); m.passar(120); m.tocar(204, 197);
  t("toque duplo no token abre a Ficha", m.chamadas, [["selecionar", "a", false], ["ficha", "a"]]);
}
{
  const m = mesa();
  m.tocar(100, 300); m.passar(120); m.tocar(100, 300);
  t("toque duplo no vazio centraliza na vez", m.nomes(), ["limpar", "centralizar"]);
  m.passar(120); m.tocar(100, 300);
  t("o terceiro toque começa de novo", m.nomes(), ["limpar", "centralizar", "limpar"]);
}
{
  const m = mesa();
  m.tocar(200, 200); m.passar(500); m.tocar(200, 200);
  t("dois toques lentos são dois toques", m.nomes(), ["selecionar", "selecionar"]);
}
{
  const m = mesa();
  m.tocar(200, 200); m.passar(100); m.tocar(100, 300);
  t("toques em alvos diferentes não são toque duplo", m.nomes(), ["selecionar", "limpar"]);
}
{
  const m = mesa();
  m.tocar(200, 200); m.mandar("dblclick", m.em(200, 200));
  t("o dblclick depois de um toque é ignorado", m.nomes(), ["selecionar"]);
}
{
  const m = mesa();
  m.tocar(200, 200, { pointerType: "mouse" });
  m.mandar("dblclick", m.em(200, 200, { pointerType: "mouse" }));
  t("o duplo clique do mouse abre a Ficha", m.nomes(), ["selecionar", "ficha"]);
}

/* ---- 3. o alvo de 44 px ---- */
{
  const dedo = mesa({ zoom: 0.2 }); // o token fica com 10 px de raio na tela
  dedo.tocar(220, 200);
  t("o dedo pega o token a 20 px do centro", dedo.chamadas, [["selecionar", "a", false]]);
  const rato = mesa({ zoom: 0.2 });
  rato.tocar(220, 200, { pointerType: "mouse" });
  t("o mouse não", rato.nomes(), ["limpar"]);
  const longe = mesa({ zoom: 0.2 });
  longe.tocar(230, 200);
  t("e a 30 px o dedo também não", longe.nomes(), ["limpar"]);
}

/* ---- 4. ferramenta ativa ---- */
const ferramentaDeMentira = (aceita = true) => {
  const passos = [];
  return {
    passos,
    aoApertar: (e) => { passos.push(["apertar", Math.round(e.mundo.x), Math.round(e.mundo.y)]); return aceita; },
    aoMover: (e) => passos.push(["mover", Math.round(e.mundo.x), Math.round(e.mundo.y)]),
    aoSoltar: () => passos.push(["soltar"]),
    aoCancelar: () => passos.push(["cancelar"]),
  };
};
{
  const f = ferramentaDeMentira();
  const m = mesa({ ferramenta: f });
  m.descer(100, 300);
  t("no dedo a ferramenta não recebe nada ao encostar", f.passos, []);
  m.descer(300, 300, { pointerId: 2 });
  m.mover(60, 300); m.mover(340, 300, { pointerId: 2 });
  m.subir(60, 300); m.subir(340, 300, { pointerId: 2 });
  t("a pinça com ferramenta não deixa nada para trás", f.passos, []);
  t("e aproxima o mapa", m.camera.estado.z > 1, true);
}
{
  const f = ferramentaDeMentira();
  const m = mesa({ ferramenta: f });
  m.tocar(100, 300);
  t("o toque chega à ferramenta ao soltar", f.passos, [["apertar", -100, 100], ["soltar"]]);
  t("sem limpar a seleção", m.nomes(), []);
}
{
  const f = ferramentaDeMentira();
  const m = mesa({ ferramenta: f });
  m.descer(100, 300); m.mover(150, 300); m.mover(160, 300); m.subir(160, 300);
  t("o arrasto começa no ponto em que o dedo encostou", f.passos,
    [["apertar", -100, 100], ["mover", -50, 100], ["mover", -40, 100], ["soltar"]]);
}
{
  const f = ferramentaDeMentira();
  const m = mesa({ ferramenta: f });
  m.descer(200, 200); vencer();
  t("segurar entrega o gesto à ferramenta, e não abre o menu", [f.passos, m.nomes()], [[["apertar", 0, 0]], []]);
}
{
  const f = ferramentaDeMentira(false);
  const m = mesa({ ferramenta: f });
  m.descer(100, 300); m.mover(150, 300); m.subir(150, 300);
  t("a ferramenta que recusa deixa a câmera andar", m.camera.estado.x, -50);
  t("e só foi perguntada uma vez", f.passos.length, 1);
}
{
  const f = ferramentaDeMentira(false);
  const m = mesa({ ferramenta: f });
  m.descer(200, 200); vencer(); m.subir(200, 200);
  t("a ferramenta que recusa deixa o menu abrir", m.chamadas, [["menu", "a"]]);
}
{
  const f = ferramentaDeMentira();
  const m = mesa({ ferramenta: f });
  m.descer(100, 300, { pointerType: "mouse" });
  t("no mouse a ferramenta recebe na hora", f.passos, [["apertar", -100, 100]]);
}

/* ---- 5. Selecionar Vários, arrasto e pinça ---- */
{
  const m = mesa({ somando: true });
  m.tocar(200, 200); m.passar(100); m.tocar(200, 200); m.passar(1000); m.tocar(100, 300);
  t("somando, o toque soma, o segundo tira, e o vazio não limpa nem abre a Ficha", m.chamadas,
    [["selecionar", "a", true], ["selecionar", "a", true]]);
}
{
  const m = mesa();
  m.descer(200, 200); m.mover(200, 240); m.mover(200, 260); m.subir(200, 260);
  t("o arrasto que começa no token move o token", m.chamadas.at(-1).slice(2), [{ x: 0, y: 60 }]);
  t("e não move a câmera", [m.camera.estado.x, m.camera.estado.y], [0, 0]);
}
{
  const m = mesa();
  m.descer(100, 300); m.mover(130, 320); m.subir(130, 320);
  t("um dedo no vazio arrasta a câmera", [m.camera.estado.x, m.camera.estado.y], [-30, -20]);
  t("sem limpar a seleção", m.nomes(), []);
}
{
  const m = mesa();
  m.descer(200, 200); m.mover(200, 260);
  m.descer(300, 300, { pointerId: 2 });
  t("o segundo dedo cancela o arrasto do token", m.nomes(), ["arrastar", "cancelar"]);
}

/* ---- o clique do scroll ---- */
{
  const meio = { pointerType: "mouse", button: 1 };
  const m = mesa();
  m.tocar(100, 300, meio); m.tocar(200, 200, meio);
  t("o clique do scroll faz o ping no chão e em cima do token, sem mexer na seleção", m.chamadas, [["ping", -100, 100], ["ping", 0, 0]]);
  const f = ferramentaDeMentira();
  const comFerramenta = mesa({ ferramenta: f });
  comFerramenta.tocar(100, 300, meio);
  t("com uma ferramenta em uso também, e ela não recebe nada", [comFerramenta.chamadas, f.passos], [[["ping", -100, 100]], []]);
  const arrasto = mesa();
  arrasto.descer(200, 200, meio); arrasto.mover(230, 220, meio); arrasto.subir(230, 220, meio);
  t("arrastar com o scroll move o mapa, mesmo saindo de um token, e não faz ping", [arrasto.camera.estado.x, arrasto.camera.estado.y, arrasto.chamadas], [-30, -20, []]);
  const sem = mesa({ comPing: false });
  sem.tocar(100, 300, meio);
  t("sem quem receba, nada acontece", sem.chamadas, []);
  const nav = mesa();
  for (const nome of ["mousedown", "mouseup", "auxclick"]) nav.mandar(nome, { button: 1, pointerType: "mouse" });
  t("a rolagem automática e o colar do navegador são cancelados", nav.prevenidos, ["mousedown", "mouseup", "auxclick"]);
  for (const button of [0, 2]) nav.mandar("mousedown", { button, pointerType: "mouse" });
  t("e só os desse botão", nav.prevenidos.length, 3);
}

/* ---- o alfinete da nota ---- */
{
  const alfinetes = [{ id: "n", x: 0, y: 0 }, { id: "vazio", x: -100, y: 100 }];
  const rato = { pointerType: "mouse" };
  const m = mesa({ alfinetes });
  m.tocar(203, 200, rato); m.mandar("dblclick", m.em(203, 200, rato));
  t("o clique no alfinete abre a nota, mesmo em cima de um token, e o duplo clique não abre a Ficha", m.chamadas, [["nota", "n"]]);
  const lado = mesa({ alfinetes });
  lado.tocar(225, 200, rato);
  t("ao lado do alfinete, o clique é do token", lado.chamadas, [["selecionar", "a", false]]);
  const dedo = mesa({ alfinetes });
  dedo.tocar(120, 300);
  t("no dedo o alfinete sozinho tem 44 px", [dedo.chamadas, dedo.cancelados()], [[["nota", "vazio"]], 1]);
  dedo.tocar(220, 200);
  t("e perto do token o dedo é do token", dedo.chamadas.at(-1), ["selecionar", "a", false]);
  const arrasto = mesa({ alfinetes });
  arrasto.descer(200, 200, rato); arrasto.mover(200, 260, rato); arrasto.subir(200, 260, rato);
  t("arrastar por cima do alfinete move o token", arrasto.nomes(), ["arrastar", "soltar"]);
  const varios = mesa({ alfinetes, somando: true });
  varios.tocar(200, 200);
  t("somando à seleção, o toque é do token", varios.chamadas, [["selecionar", "a", true]]);
}

/* ---- 6. o texto do toque longo num controle ---- */
const controle = (title, textContent, { scrollWidth = 0, clientWidth = 0 } = {}) => (
  { getAttribute: () => title, textContent, scrollWidth, clientWidth });
t("botão de ícone mostra o nome", textoDaDica(controle("Afastar", "")), "Afastar");
t("o que já está escrito não se repete", textoDaDica(controle("Mover", "Mover")), null);
t("o texto cortado aparece inteiro", textoDaDica(controle("Capitão Goblin", "Capitão Goblin", { scrollWidth: 120, clientWidth: 80 })), "Capitão Goblin");
t("Indisponível mostra o motivo", textoDaDica(controle("Sem Iniciativa", "Próximo Turno")), "Sem Iniciativa");
t("sem title não há dica", [textoDaDica(controle(null, "x")), textoDaDica(null)], [null, null]);

/* ---- 7. o celular da moldura flutuante (etapa 16): o toque longo abre o menu na folha ---- */
{
  const [arranjo, moldura] = await Promise.all([
    import("../src/systems/afty/encontros/vtt/telas/arranjo.js"),
    import("node:fs").then((fs) => fs.readFileSync(new URL("../src/systems/afty/encontros/vtt/telas/MolduraDoMapa.jsx", import.meta.url), "utf8").replaceAll("\r", "")),
  ]);
  t("o corte do celular é o mesmo no dedo e no mouse, em 639, 640, 559 e 560", [true, false].map((dedo) => [[639, 900], [640, 900], [900, 559], [900, 560]].map(([largura, altura]) => arranjo.arranjar({ largura, altura, dedo }).leiaute)),
    [["celular", "ilhas", "celular", "ilhas"], ["celular", "ilhas", "celular", "ilhas"]]);
  t("no dedo não há item que só funciona no computador, nem na barra nem no Mais",
    JSON.stringify(arranjo.itensDoCelular?.({ ferramentas: [{ id: "medir" }, { id: "paredes", soNoComputador: true }], abas: [{ id: "nevoa", soNoComputador: true }, { id: "config" }], dedo: true })?.grupos.map((g) => g.itens.map((i) => i.id))), '[["config"]]');
  t("no celular o menu do token toma a folha, e a câmera que anda por baixo não o fecha", [
    moldura.includes('if (noCelular) soNaFolha("menu");'), moldura.includes("if (!noCelular) setMenu(null);"), moldura.includes("const menuFlutuante = !abreEmFolha && Boolean(menu);"),
  ], [true, true, true]);
}

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
} else {
  console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
}
process.exitCode = bad.length ? 1 : 0;

/* T-08: o Worker da visão. Cada resposta leva o tempo de cálculo medido aqui dentro, que é o número
   da seção 4.1, sem o vaivém da mensagem. */

import { CELULA_MEMORIA, criarCenaDoBenchmark, pxDeMetros, segmentosDeVisao, sorteio } from "./cena.js";
import { criarIndice, faixasDoMapa, marcarCelulas, poligonoDeVisao, projetarCiclo } from "./visao.js";

let indice = null;
let piso = null;
let tokens = [];
let memoria = null;
let cols = 0;
let linhas = 0;

function memoriaInicial() {
  memoria = new Uint8Array(cols * linhas);
  // Um pedaço já explorado em volta do começo, para a névoa nascer com os três estados.
  for (let l = 40; l < 88; l++) for (let c = 32; c < 96; c++) memoria[l * cols + c] = 1;
}

function verToken(x, y) {
  const poligono = poligonoDeVisao(indice, x, y);
  marcarCelulas(memoria, poligono, CELULA_MEMORIA, cols, linhas);
  return { poligono, memoria: { celulaPx: CELULA_MEMORIA, faixas: faixasDoMapa(memoria, cols, linhas) } };
}

const resumo = (tempos) => {
  const o = Float64Array.from(tempos).sort();
  const em = (q) => Math.round(o[Math.min(o.length - 1, Math.floor(o.length * q))] * 100) / 100;
  return { n: o.length, mediana: em(0.5), p95: em(0.95), maximo: em(1) };
};

function medirVisao(n) {
  const r = sorteio(99);
  const soPoligono = [];
  const comMemoria = [];
  const alcance = [];
  let vertices = 0;
  for (let i = 0; i < n; i++) {
    const x = 200 + r() * (indice.largura - 400);
    const y = 200 + r() * (indice.altura - 400);
    let t = performance.now();
    const p = poligonoDeVisao(indice, x, y);
    soPoligono.push(performance.now() - t);
    vertices += p.length / 2;
    t = performance.now();
    verToken(x, y);
    comMemoria.push(performance.now() - t);
    t = performance.now();
    poligonoDeVisao(indice, x, y, pxDeMetros(18));
    alcance.push(performance.now() - t);
  }
  memoriaInicial();
  // O pior caso: os mesmos 2.000 segmentos num mapa sem divisas, com linhas de visão longas.
  const aberto = criarIndice(segmentosDeVisao(criarCenaDoBenchmark(undefined, undefined, { aberta: true }).pisos[0]), indice.largura, indice.altura);
  const noAberto = [];
  let verticesNoAberto = 0;
  for (let i = 0; i < n; i++) {
    const x = 200 + r() * (indice.largura - 400);
    const y = 200 + r() * (indice.altura - 400);
    const t = performance.now();
    const p = poligonoDeVisao(aberto, x, y);
    marcarCelulas(memoria, p, CELULA_MEMORIA, cols, linhas);
    faixasDoMapa(memoria, cols, linhas);
    noAberto.push(performance.now() - t);
    verticesNoAberto += p.length / 2;
  }
  memoriaInicial();
  return {
    mapaAbertoComMemoria: resumo(noAberto),
    verticesMediosNoAberto: Math.round(verticesNoAberto / n),
    verticesMedios: Math.round(vertices / n),
    semAlcance: resumo(soPoligono),
    semAlcanceComMemoria: resumo(comMemoria),
    alcance18m: resumo(alcance),
  };
}

function medirProjecao(n) {
  const memorias = new Map();
  const tempos = [];
  let bytes = 0;
  for (let i = 0; i < n; i++) {
    const andados = tokens.map((t, k) => (k < 8 ? { ...t, x: t.x + (i % 5) * 64 } : t));
    const t = performance.now();
    bytes = projetarCiclo({ indice, piso, tokens: andados, memorias, celula: CELULA_MEMORIA }).length;
    tempos.push(performance.now() - t);
  }
  return { ciclo: resumo(tempos), caracteresDoLote: bytes };
}

self.onmessage = ({ data }) => {
  const { id, tipo } = data;
  if (tipo === "cena") {
    piso = data.piso;
    tokens = data.tokens;
    indice = criarIndice(segmentosDeVisao(piso), data.largura, data.altura);
    cols = Math.ceil(data.largura / CELULA_MEMORIA);
    linhas = Math.ceil(data.altura / CELULA_MEMORIA);
    memoriaInicial();
    const luzes = piso.luzes.map((l) => ({
      x: l.x,
      y: l.y,
      claro: pxDeMetros(l.raioClaroM),
      penumbra: pxDeMetros(l.raioPenumbraM),
      cor: l.cor,
      intensidade: l.intensidade,
      poligono: poligonoDeVisao(indice, l.x, l.y, pxDeMetros(l.raioPenumbraM)),
    }));
    self.postMessage({ id, luzes });
  } else if (tipo === "visao") {
    const t = performance.now();
    const vista = verToken(data.x, data.y);
    const ms = performance.now() - t;
    self.postMessage({ id, ms, ...vista }, [vista.poligono.buffer]);
  } else if (tipo === "medirVisao") {
    self.postMessage({ id, ...medirVisao(data.n) });
  } else if (tipo === "medirProjecao") {
    self.postMessage({ id, ...medirProjecao(data.n) });
  }
};

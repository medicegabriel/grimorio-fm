import { BLOQUEIO, NAO_BLOQUEIA, bloqueioDaParede, bloqueioDaPorta } from "./contrato-cena.js";

// Mesma unidade e arredondamento de sala_interno.coord (T-28). A parte decimal evita erro em empates como 1,005 px.
function centesimos(valor) {
  const absoluto = Math.abs(valor);
  if (!Number.isFinite(valor) || absoluto > 100_000_000) return null;
  if (absoluto < 0.005) return 0;
  const [inteiro, fracao = ""] = String(absoluto).split(".");
  const casas = fracao.padEnd(3, "0");
  const arredondado = Number(inteiro) * 100 + Number(casas.slice(0, 2)) + Number(casas[2] >= "5");
  return valor < 0 ? -arredondado : arredondado;
}

function pontoInteiro(ponto) {
  if (!Array.isArray(ponto)) return null;
  const x = centesimos(ponto[0]);
  const y = centesimos(ponto[1]);
  return x === null || y === null ? null : [x, y];
}

function trechoInteiro(trecho) {
  const a = pontoInteiro(trecho?.a);
  const b = pontoInteiro(trecho?.b);
  return a && b && (a[0] !== b[0] || a[1] !== b[1]) ? { a, b } : null;
}

function orientacao(p, q, r) {
  const qx = q[0] - p[0];
  const qy = q[1] - p[1];
  const rx = r[0] - p[0];
  const ry = r[1] - p[1];
  // Abaixo deste limite, o inteiro resultante dos dois produtos cabe com exatidão em Number.
  if (Math.max(Math.abs(qx), Math.abs(qy), Math.abs(rx), Math.abs(ry)) < 67_108_864) {
    return Math.sign(qx * ry - qy * rx);
  }
  const produto = BigInt(qx) * BigInt(ry) - BigInt(qy) * BigInt(rx);
  return Number(produto > 0n) - Number(produto < 0n);
}

const entre = (a, b, v) => v >= Math.min(a, b) && v <= Math.max(a, b);
const naCaixa = (a, b, p) => entre(a[0], b[0], p[0]) && entre(a[1], b[1], p[1]);
const disjuntos = (a, b, c, d) => Math.max(a, b) < Math.min(c, d) || Math.max(c, d) < Math.min(a, b);

function cruzamInteiros(caminho, segmento) {
  if (!caminho || !segmento) return false;
  const { a, b } = caminho;
  const { a: c, b: d } = segmento;
  if (disjuntos(a[0], b[0], c[0], d[0]) || disjuntos(a[1], b[1], c[1], d[1])) return false;
  const o1 = orientacao(a, b, c);
  const o2 = orientacao(a, b, d);
  const o3 = orientacao(c, d, a);
  const o4 = orientacao(c, d, b);
  return (o1 * o2 < 0 && o3 * o4 < 0)
    || (o1 === 0 && naCaixa(a, b, c)) || (o2 === 0 && naCaixa(a, b, d))
    || (o3 === 0 && naCaixa(c, d, a)) || (o4 === 0 && naCaixa(c, d, b));
}

/** Segmentos fechados: pontas, juntas e colineares sobrepostos também cruzam. */
export function segmentosCruzam(caminho, segmento) {
  return cruzamInteiros(trechoInteiro(caminho), trechoInteiro(segmento));
}

export function bloqueioNoCruzamento(caminho, segmento, opcoes) {
  if (!segmentosCruzam(caminho, segmento)) return NAO_BLOQUEIA;
  return segmento.elemento === "porta" ? bloqueioDaPorta(segmento, opcoes) : bloqueioDaParede(segmento);
}

function combinarBloqueios(anterior, atual) {
  if (anterior === BLOQUEIO.SIM || atual === BLOQUEIO.SIM) return BLOQUEIO.SIM;
  if (anterior === BLOQUEIO.LIMITADA && atual === BLOQUEIO.LIMITADA) return BLOQUEIO.SIM;
  return atual === BLOQUEIO.LIMITADA ? atual : anterior;
}

/** Um obstáculo de terreno limita visão e luz. O segundo cruzamento limitado bloqueia o canal. */
export function bloqueioNoPiso(caminho, piso, { paraJogador = true, ignoraMovimento = false } = {}) {
  const trecho = trechoInteiro(caminho);
  if (!trecho) return NAO_BLOQUEIA;
  const resultado = { ...NAO_BLOQUEIA };
  for (const [lista, lerBloqueio] of [[piso?.paredes, bloqueioDaParede], [piso?.portas, bloqueioDaPorta]]) {
    for (const segmento of lista ?? []) {
      if (!cruzamInteiros(trecho, trechoInteiro(segmento))) continue;
      const atual = lerBloqueio(segmento, { paraJogador });
      resultado.movimento ||= !ignoraMovimento && atual.movimento;
      resultado.visao = combinarBloqueios(resultado.visao, atual.visao);
      resultado.luz = combinarBloqueios(resultado.luz, atual.luz);
      if ((ignoraMovimento || resultado.movimento) && resultado.visao === BLOQUEIO.SIM && resultado.luz === BLOQUEIO.SIM) return resultado;
    }
  }
  return resultado;
}

/** C-04. Posição canônica da fonte no piso, sem usar as coordenadas antigas de um token ausente. */
export function posicaoDaLuz(luz, token) {
  if (!luz?.presaA) return luz ? [luz.x, luz.y] : null;
  return token?.id === luz.presaA && Number.isFinite(token.x) && Number.isFinite(token.y) ? [token.x, token.y] : null;
}

/** Intensidade e cor são parâmetros da fonte. Aqui se decide em que faixa o ponto cai. */
export function faixaDaLuz(luz, ponto, { piso, token, pxPorMetro, paraJogador = true } = {}) {
  if (!luz?.ligada || luz.escondida || luz.intensidade <= 0 || luz.raioPenumbraM <= 0 || !(pxPorMetro > 0)) return null;
  const origem = posicaoDaLuz(luz, token);
  if (!origem) return null;
  const distanciaM = Math.hypot(ponto[0] - origem[0], ponto[1] - origem[1]) / pxPorMetro;
  if (distanciaM > luz.raioPenumbraM) return null;
  if (luz.bloqueadaPorParede && bloqueioNoPiso({ a: origem, b: ponto }, piso, { paraJogador, ignoraMovimento: true }).luz === BLOQUEIO.SIM) return null;
  return distanciaM <= luz.raioClaroM ? "clara" : "penumbra";
}

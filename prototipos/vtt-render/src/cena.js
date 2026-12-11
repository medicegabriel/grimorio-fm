/* T-08: a cena do benchmark da seção 4.1, igual para os dois desenhistas e para todo aparelho.
   Imagem de 8192 x 8192, 2.000 segmentos de parede, 60 tokens, 20 luzes e névoa ligada.
   Sai de um gerador com semente, então toda corrida mede a mesma mesa. Passa por `normalizarCena`
   (C-02), para o protótipo desenhar a forma que o app vai guardar. Sem DOM: o Node também lê. */

import { normalizarCena } from "../../../src/systems/afty/encontros/vtt/contrato-cena.js";

export const LADO = 8192;
export const CELULA = 128;
export const METROS_POR_CELULA = 1.5;
export const TOTAL_PAREDES = 2000;
export const TOTAL_TOKENS = 60;
export const TOTAL_LUZES = 20;
export const PARTICIPANTES = 8;
export const CELULA_MEMORIA = 64;
const SALA = 1024;

export const pxDeMetros = (m) => (m / METROS_POR_CELULA) * CELULA;

export function sorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paredesEPortas(r, aberta) {
  const paredes = [];
  const portas = [];
  let n = 0;
  const parede = (ax, ay, bx, by, tipo = "parede") => {
    if (paredes.length >= TOTAL_PAREDES) return;
    paredes.push({ id: `p${paredes.length}`, a: [ax, ay], b: [bx, by], tipo });
  };

  // O contorno do mapa.
  for (let i = 0; i < LADO; i += 256) {
    parede(i, 0, i + 256, 0);
    parede(i, LADO, i + 256, LADO);
    parede(0, i, 0, i + 256);
    parede(LADO, i, LADO, i + 256);
  }
  // Salas de 8 x 8 quadrados, cada divisa com uma passagem, algumas com porta.
  // O mapa aberto (pior caso da visão) fica sem divisas: os 2.000 viram pilar e entulho.
  const salas = aberta ? 0 : LADO / SALA;
  for (let linha = 0; linha < salas; linha++) {
    for (let col = 0; col < salas; col++) {
      for (const vertical of [true, false]) {
        if (vertical ? col === 0 : linha === 0) continue;
        const vao = Math.floor(r() * 4);
        for (let k = 0; k < 4; k++) {
          const ax = vertical ? col * SALA : col * SALA + k * 256;
          const ay = vertical ? linha * SALA + k * 256 : linha * SALA;
          const bx = vertical ? ax : ax + 256;
          const by = vertical ? ay + 256 : ay;
          if (k !== vao) parede(ax, ay, bx, by);
          else if (r() < 0.5) portas.push({ id: `d${n++}`, a: [ax, ay], b: [bx, by], estado: r() < 0.5 ? "aberta" : "fechada" });
        }
      }
    }
  }
  // Pilares (Objeto Alto), um quadrado de meia célula.
  for (let i = 0; i < 190; i++) {
    const x = (1 + Math.floor(r() * (LADO / CELULA - 2))) * CELULA + 32;
    const y = (1 + Math.floor(r() * (LADO / CELULA - 2))) * CELULA + 32;
    parede(x, y, x + 64, y, "objetoAlto");
    parede(x + 64, y, x + 64, y + 64, "objetoAlto");
    parede(x + 64, y + 64, x, y + 64, "objetoAlto");
    parede(x, y + 64, x, y, "objetoAlto");
  }
  // O resto em entulho curto: parede, janela e mata (Terreno, visão limitada).
  while (paredes.length < TOTAL_PAREDES) {
    const x = 64 + Math.floor(r() * (LADO / 64 - 4)) * 64;
    const y = 64 + Math.floor(r() * (LADO / 64 - 4)) * 64;
    const comp = 64 * (1 + Math.floor(r() * 2));
    const sorte = r();
    const tipo = sorte < 0.62 ? "parede" : sorte < 0.76 ? "janela" : sorte < 0.9 ? "terreno" : "objeto";
    if (r() < 0.5) parede(x, y, x + comp, y, tipo);
    else parede(x, y, x, y + comp, tipo);
  }
  return { paredes, portas };
}

const CORES_LUZ = ["#ffd9a0", "#ffb46b", "#a8c8ff", "#c6ffb8", "#ff9ab0"];

function luzes(r) {
  const out = [];
  // 5 x 4, espalhadas, no centro de um quadrado.
  for (let i = 0; i < TOTAL_LUZES; i++) {
    const col = i % 5;
    const linha = Math.floor(i / 5);
    out.push({
      id: `l${i}`,
      x: Math.floor(((col + 0.2 + r() * 0.6) * LADO) / 5 / CELULA) * CELULA + CELULA / 2,
      y: Math.floor(((linha + 0.2 + r() * 0.6) * LADO) / 4 / CELULA) * CELULA + CELULA / 2,
      raioClaroM: 4.5,
      raioPenumbraM: 9,
      cor: CORES_LUZ[i % CORES_LUZ.length],
      intensidade: 1,
    });
  }
  return out;
}

const CORES_TOKEN = ["#c9a6ff", "#7ec8e3", "#f4a261", "#90be6d", "#f28482", "#e9c46a", "#84a59d", "#b5838d"];

/** Os 60 tokens. Os 8 primeiros são os personagens dos participantes, juntos no meio do mapa. */
export function tokensDaCena(semente = 4108) {
  const r = sorteio(semente);
  const out = [];
  for (let i = 0; i < TOTAL_TOKENS; i++) {
    const personagem = i < PARTICIPANTES;
    // Grade quadrada (DR-10): Médio 1 quadrado, Grande 4 (lado 2), Enorme 9 (lado 3).
    const lado = personagem ? 1 : r() < 0.75 ? 1 : r() < 0.8 ? 2 : 3;
    const x = personagem ? 3648 + (i % 4) * CELULA * 2 : (1 + Math.floor(r() * (LADO / CELULA - 4))) * CELULA + (lado * CELULA) / 2;
    const y = personagem ? 3648 + Math.floor(i / 4) * CELULA * 3 : (1 + Math.floor(r() * (LADO / CELULA - 4))) * CELULA + (lado * CELULA) / 2;
    out.push({
      id: `t${i}`,
      x,
      y,
      lado,
      personagem,
      nome: personagem ? `Personagem ${i + 1}` : `Criatura ${i - PARTICIPANTES + 1}`,
      cor: CORES_TOKEN[i % CORES_TOKEN.length],
      vida: 0.25 + r() * 0.75,
    });
  }
  return out;
}

export function criarCenaDoBenchmark(sha256 = "0".repeat(64), semente = 4108, { aberta = false } = {}) {
  const r = sorteio(semente + 1);
  const { paredes, portas } = paredesEPortas(r, aberta);
  return normalizarCena({
    id: "bancada",
    nome: "Bancada",
    grade: { tipo: "quadrada", celulaPx: CELULA, metrosPorCelula: METROS_POR_CELULA },
    largura: LADO,
    altura: LADO,
    ambiente: { luz: "escuridao" },
    pisos: [{
      id: "terreo",
      nome: "Térreo",
      mapas: [{ midia: sha256, x: 0, y: 0, largura: LADO, altura: LADO }],
      paredes,
      portas,
      luzes: luzes(r),
      nevoa: { ligada: true, passos: [] },
    }],
  });
}

/** Os segmentos que cortam a visão: paredes pelo `bloqueia.visao` e portas fechadas. */
export function segmentosDeVisao(piso) {
  const out = [];
  for (const p of piso.paredes) {
    if (p.bloqueia.visao === "nao") continue;
    out.push(p.a[0], p.a[1], p.b[0], p.b[1], p.bloqueia.visao === "limitada" ? 1 : 0);
  }
  for (const d of piso.portas) if (d.estado !== "aberta") out.push(d.a[0], d.a[1], d.b[0], d.b[1], 0);
  return Float64Array.from(out);
}

/** O caminho do token arrastado: um oito pelas salas do meio, em px de mundo, pelo tempo em segundos. */
export function posicaoArrastada(t) {
  return [4096 + Math.sin((t * Math.PI * 2) / 8) * 1100, 4096 + Math.sin((t * Math.PI * 2) / 4) * 700];
}

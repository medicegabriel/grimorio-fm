/* VTT dos Encontros, a VISÃO: o polígono de visão de cada token, a luz (DR-11), a névoa manual, a memória de exploração
   e a combinação R, V, A e M da seção 3.5. Tarefa T-17, 2026-12-14. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.5, 4.1 e
   4.2, contratos C-02 a C-08 e C-16.

   SEM DOM E SEM ARMAZENAMENTO: roda no Worker (a entrada está em visao-worker-mapa.js), na tela quando
   não há Worker, e no Node (asserts/t-vtt-visao.mjs). Só importa folhas e paredes.js. Quem guarda a memória no aparelho é
   ferramentas/visao.js, na linha principal.

   O QUE CADA CONJUNTO É (seção 3.5), para um olhar numa cena e num piso:
     R  o revelado pela névoa manual: os passos de Revelar e Cobrir na ordem. Névoa desligada, a cena inteira.
     V  a união da visão dos observadores (os tokens que o olhar usa). Visão dinâmica desligada, a cena inteira.
     A  R ∩ V, a área visível. É o `poligono` da área de C-16.
     M  a memória: (M anterior ∪ A), recortada pelo R de agora. Cobrir de novo apaga a memória daquela área.
   Quem escolhe os observadores de cada participante (Visão Compartilhada, delegação, espectador) é a projeção (T-54):
   aqui entra a lista pronta.

   A VISÃO DE UM TOKEN sai das paredes que bloqueiam visão no piso dele, com os mesmos bloqueios de paredes.js: porta
   secreta é parede em qualquer estado (o olhar é sempre de jogador), Terreno limita e o segundo Terreno bloqueia. Os raios
   miram as pontas das paredes e andam por baldes (o algoritmo medido na T-08, prototipos/vtt-render/src/visao.js, aqui
   com a borda da cena, o alcance em círculo e o canal da luz). A luz usa o MESMO índice com o canal `luz`.

   LUZ NO PONTO (DR-11): raio claro é Iluminado, raio de penumbra é Escuridão Leve, fora é a luz ambiente da cena (Plena é
   Iluminado, Penumbra é Leve, Escuridão é Total). Dentro de uma região Escuridão (C-05) é Total, e a luz não vale ali.
   Visão no Escuro desce um nível dentro do alcance. Percepção às Cegas percebe tudo no alcance. Os dois respeitam as
   paredes de visão. Sentido nulo (DR-15) não estende nada: nulo nunca vira zero nem erro, só não conta.
   Escuridão Leve deixa ver (o alvo ganha Camuflagem Leve, que é T-41): para a área visível só a Total corta.

   POR QUE A COMBINAÇÃO É CALCULADA. A área de C-16 é uma lista de anéis pela regra par e ímpar: dois polígonos que se
   sobrepõem, só concatenados, viram buraco onde se cruzam. União (dois tokens, o grupo, várias luzes) e interseção (a
   névoa) passam pelo `prepararArranjo`: as arestas de todos os conjuntos são cortadas nos cruzamentos e cada pedaço fica
   se a regra muda de um lado para o outro dele. A saída tem só a borda, com o dentro à esquerda, e por isso o par e ímpar
   e o não zero dão o mesmo desenho. As coordenadas são presas à grade de 1/256 px antes de cortar, o que torna exatos os
   testes de paralelo e de colinear. A saída final sai em px inteiros, como a C-16 pede.

   A MEMÓRIA é a forma de C-16: faixas de células por linha, a partir da origem da cena. A célula é a da grade da cena
   (`celulaDe`, com 100 px sem calibração). Célula marcada é a que tem o centro em A, e a que perde o centro em R sai.
   Grade que muda de tamanho reamostra a memória pelo centro de cada célula nova. */

import { BLOQUEIO, METROS_POR_CELULA_PADRAO, bloqueioDaParede, bloqueioDaPorta } from "./contrato-cena.js";
import { normalizarMemoria } from "./contrato-vista.js";
import { posicaoDaLuz } from "./paredes.js";
import { areaDoAnel, celulaDe } from "./telas/geometria.js";

export const VERSAO_ALGORITMO_VISAO = 1;
export const NIVEL_DE_LUZ = Object.freeze({ ILUMINADO: "iluminado", LEVE: "leve", TOTAL: "total" });
export const AVISO_VISAO_INDISPONIVEL = "Visão Indisponível";

const PASSO_DO_BALDE = 256;
const EPS_ANGULO = 1e-5;
const GRADE_Q = 256;
// Quanto o teste de lado se afasta do meio do pedaço: passa do erro do ponto de corte preso à grade (até 1/512 px em
// cada eixo, então até uns 0,003 px fora da reta) com folga, e é bem menor que o pixel da saída.
const DELTA_LADO = 1 / 64;
/** Erro máximo da corda de um círculo em px (alcance, luz e Visão no Escuro). */
const ERRO_DO_CIRCULO = 1;
/** Acima disso a memória engrossa a célula: uma célula por px numa cena de 16.384 px seria um bitmap de 268 MB. */
const CELULAS_MAX = 4_000_000;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const q = (v) => Math.round(v * GRADE_Q) / GRADE_Q;

/* ============================================================ */
/* A CENA: PISO, CAIXA E ESCALA                                  */
/* ============================================================ */

/** O piso pelo id. Sem id, o primeiro (o de menor `ordem`), como desenhos e notas sem piso (C-06). */
export function pisoDe(cena, pisoId) {
  const pisos = Array.isArray(cena?.pisos) ? cena.pisos : [];
  if (pisoId != null) return pisos.find((p) => p?.id === pisoId) ?? null;
  return [...pisos].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))[0] ?? null;
}

/** px da cena por metro, pela grade (1 célula é 1,5 m por padrão, Livro p.293). */
export function pxPorMetroDa(cena) {
  const metros = cena?.grade?.metrosPorCelula > 0 ? cena.grade.metrosPorCelula : METROS_POR_CELULA_PADRAO;
  return celulaDe(cena) / metros;
}

/* A borda da cena sem tamanho e sem imagem, em px para cada lado da origem (200 casas da Cena em Branco). A cena assim é uma grade
   sem fim, que abria com a origem no meio da tela: os tokens dela também estão em posições negativas. */
const BORDA_SEM_TAMANHO = 20000;

/**
 * A caixa do piso `{ x0, y0, x1, y1 }`: a cena declarada (largura e altura), os mapas e as paredes. A Cena em Branco gravada antes
 * de 2026-12-29 não tem tamanho, e a borda dela é BORDA_SEM_TAMANHO. Com imagem sem tamanho e sem mais nada, null.
 * É a borda do mundo para a visão: com a névoa desligada, R é ela.
 */
export function caixaDoPiso(cena, piso) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const somar = (x, y) => {
    if (!ehNumero(x) || !ehNumero(y)) return;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  };
  if (cena?.largura > 0 && cena?.altura > 0) { somar(0, 0); somar(cena.largura, cena.altura); }
  else if (piso && !piso.mapas?.length) { somar(-BORDA_SEM_TAMANHO, -BORDA_SEM_TAMANHO); somar(BORDA_SEM_TAMANHO, BORDA_SEM_TAMANHO); }
  for (const m of piso?.mapas ?? []) {
    if (m?.largura > 0 && m?.altura > 0) { somar(m.x ?? 0, m.y ?? 0); somar((m.x ?? 0) + m.largura, (m.y ?? 0) + m.altura); }
  }
  for (const s of [...(piso?.paredes ?? []), ...(piso?.portas ?? [])]) { somar(s?.a?.[0], s?.a?.[1]); somar(s?.b?.[0], s?.b?.[1]); }
  return x1 > x0 && y1 > y0 ? { x0, y0, x1, y1 } : null;
}

export const anelDaCaixa = ({ x0, y0, x1, y1 }) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

const ladosDoCirculo = (raio) => Math.min(128, Math.max(16, Math.ceil(Math.PI / Math.acos(Math.max(-1, 1 - ERRO_DO_CIRCULO / raio)))));
const rascunho = { dirs: new Float64Array(0), angulo: new Uint32Array(0), ordemA: new Int32Array(0), ordemB: new Int32Array(0), conta: new Int32Array(2049) };

/** Um círculo como anel, com a corda a no máximo 1 px do arco (de 16 a 128 lados). */
export function anelDoCirculo(cx, cy, raio) {
  if (!(raio > 0)) return [];
  const lados = ladosDoCirculo(raio);
  const out = [];
  for (let i = 0; i < lados; i++) {
    const a = (2 * Math.PI * i) / lados;
    out.push([cx + raio * Math.cos(a), cy + raio * Math.sin(a)]);
  }
  return out;
}

/** A forma de C-05 (região e névoa) como anel: retângulo por dois cantos, círculo por centro e borda, polígono como veio. */
export function anelDaForma(forma) {
  const p = Array.isArray(forma?.pontos) ? forma.pontos : [];
  if (forma?.tipo === "retangulo" && p.length === 2) {
    const [[ax, ay], [bx, by]] = p;
    return ax === bx || ay === by ? [] : [[ax, ay], [bx, ay], [bx, by], [ax, by]];
  }
  if (forma?.tipo === "circulo" && p.length === 2) return anelDoCirculo(p[0][0], p[0][1], Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]));
  if (forma?.tipo === "poligono" && p.length >= 3) return p.map(([x, y]) => [x, y]);
  return [];
}

/* ============================================================ */
/* O ÍNDICE DE SEGMENTOS E OS RAIOS                              */
/* ============================================================ */

/**
 * Os segmentos do piso que bloqueiam o canal (`visao` ou `luz`), em baldes de 256 px. Cada segmento ocupa 5 números:
 * as duas pontas e 1 quando o bloqueio é Limitado (Terreno). O olhar é sempre de jogador (porta secreta é parede).
 */
export function criarIndice(piso, caixa, canal = "visao") {
  return indiceDosSegmentos(segmentosDoCanal(piso, canal), caixa, canal);
}

/* Os segmentos que bloqueiam o canal, 5 números cada, na ordem do piso (paredes, depois portas). O índice é função só
   desta lista e da caixa: é por ela que o cache reconhece um índice já feito, mesmo noutra cópia da cena. */
function segmentosDoCanal(piso, canal) {
  const lista = [];
  const somar = (s, bloqueio) => {
    const b = bloqueio[canal];
    if (b === BLOQUEIO.NAO || !Array.isArray(s?.a) || !Array.isArray(s?.b)) return;
    const [ax, ay] = s.a;
    const [bx, by] = s.b;
    if (![ax, ay, bx, by].every(ehNumero) || (ax === bx && ay === by)) return;
    lista.push(ax, ay, bx, by, b === BLOQUEIO.LIMITADA ? 1 : 0);
  };
  for (const p of piso?.paredes ?? []) somar(p, bloqueioDaParede(p));
  for (const p of piso?.portas ?? []) somar(p, bloqueioDaPorta(p, { paraJogador: true }));
  return Float64Array.from(lista);
}

function indiceDosSegmentos(segmentos, caixa, canal) {
  const total = segmentos.length / 5;
  const c = caixa ?? { x0: 0, y0: 0, x1: 1, y1: 1 };
  const balde = PASSO_DO_BALDE;
  const cols = Math.max(1, Math.ceil((c.x1 - c.x0) / balde));
  const linhas = Math.max(1, Math.ceil((c.y1 - c.y0) / balde));
  const listas = Array.from({ length: cols * linhas }, () => []);
  const limitar = (v, max) => (v < 0 ? 0 : v > max ? max : v);
  const pontas = new Map();
  for (let i = 0; i < total; i++) {
    const ax = segmentos[i * 5];
    const ay = segmentos[i * 5 + 1];
    const bx = segmentos[i * 5 + 2];
    const by = segmentos[i * 5 + 3];
    // O 0,5 de folga põe o segmento nos dois baldes quando ele corre sobre a divisa.
    const c0 = limitar(Math.floor((Math.min(ax, bx) - 0.5 - c.x0) / balde), cols - 1);
    const c1 = limitar(Math.floor((Math.max(ax, bx) + 0.5 - c.x0) / balde), cols - 1);
    const l0 = limitar(Math.floor((Math.min(ay, by) - 0.5 - c.y0) / balde), linhas - 1);
    const l1 = limitar(Math.floor((Math.max(ay, by) + 0.5 - c.y0) / balde), linhas - 1);
    for (let l = l0; l <= l1; l++) for (let k = c0; k <= c1; k++) listas[l * cols + k].push(i);
    pontas.set(`${ax},${ay}`, [ax, ay]);
    pontas.set(`${bx},${by}`, [bx, by]);
  }
  // Onde duas paredes se cruzam (em X) a parede mais próxima troca sem haver ponta ali: o cruzamento também é mirado.
  for (const lista of listas) {
    for (let p = 0; p < lista.length; p++) {
      const i = lista[p] * 5;
      for (let r = p + 1; r < lista.length; r++) {
        const j = lista[r] * 5;
        const rx = segmentos[i + 2] - segmentos[i];
        const ry = segmentos[i + 3] - segmentos[i + 1];
        const sx = segmentos[j + 2] - segmentos[j];
        const sy = segmentos[j + 3] - segmentos[j + 1];
        const den = rx * sy - ry * sx;
        if (den === 0) continue;
        const wx = segmentos[j] - segmentos[i];
        const wy = segmentos[j + 1] - segmentos[i + 1];
        const t = (wx * sy - wy * sx) / den;
        const u = (wx * ry - wy * rx) / den;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const x = segmentos[i] + t * rx;
        const y = segmentos[i + 1] + t * ry;
        pontas.set(`${x},${y}`, [x, y]);
      }
    }
  }
  const inicio = new Int32Array(cols * linhas + 1);
  for (let i = 0; i < listas.length; i++) inicio[i + 1] = inicio[i] + listas[i].length;
  const itens = new Int32Array(inicio[listas.length]);
  for (let i = 0; i < listas.length; i++) itens.set(listas[i], inicio[i]);
  const xy = new Float64Array(pontas.size * 2);
  let k = 0;
  for (const [x, y] of pontas.values()) { xy[k++] = x; xy[k++] = y; }
  // A direção de cada segmento (bx - ax, by - ay), feita uma vez: o raio lê sem refazer a conta.
  const deltas = new Float64Array(total * 2);
  for (let i = 0; i < total; i++) {
    deltas[i * 2] = segmentos[i * 5 + 2] - segmentos[i * 5];
    deltas[i * 2 + 1] = segmentos[i * 5 + 3] - segmentos[i * 5 + 1];
  }
  return { canal, caixa: c, segmentos, deltas, total, balde, cols, linhas, inicio, itens, pontas: xy, marca: new Int32Array(total), raio: 0 };
}

/**
 * Até onde o raio `(ox, oy) + t (dx, dy)` vai, no máximo até `tFim`. O Limitado deixa passar o primeiro e para no
 * segundo (seção 3.5). Pontas contam: o segmento é fechado, como em paredes.js.
 */
export function alcanceDoRaio(ind, ox, oy, dx, dy, tFim) {
  const { segmentos: s, deltas, balde, cols, linhas, inicio, itens, marca, caixa } = ind;
  const n = ++ind.raio;
  let melhor = tFim;
  let limitada = Infinity;
  const rx = ox - caixa.x0;
  const ry = oy - caixa.y0;
  let c = Math.min(cols - 1, Math.max(0, Math.floor(rx / balde)));
  let l = Math.min(linhas - 1, Math.max(0, Math.floor(ry / balde)));
  const pc = dx > 0 ? 1 : -1;
  const pl = dy > 0 ? 1 : -1;
  const passoX = dx === 0 ? Infinity : Math.abs(balde / dx);
  const passoY = dy === 0 ? Infinity : Math.abs(balde / dy);
  let proxX = dx === 0 ? Infinity : ((c + (dx > 0 ? 1 : 0)) * balde - rx) / dx;
  let proxY = dy === 0 ? Infinity : ((l + (dy > 0 ? 1 : 0)) * balde - ry) / dy;
  for (;;) {
    const celula = l * cols + c;
    for (let i = inicio[celula]; i < inicio[celula + 1]; i++) {
      const j = itens[i];
      if (marca[j] === n) continue;
      marca[j] = n;
      const b = j * 5;
      const sx = deltas[j * 2];
      const sy = deltas[j * 2 + 1];
      const den = dx * sy - dy * sx;
      if (den === 0) continue;
      const wx = s[b] - ox;
      const wy = s[b + 1] - oy;
      const t = (wx * sy - wy * sx) / den;
      if (t <= 1e-9 || t >= melhor) continue;
      const u = (wx * dy - wy * dx) / den;
      if (u < -1e-9 || u > 1 + 1e-9) continue;
      if (s[b + 4] === 0) melhor = t;
      else if (t < limitada) {
        const antes = limitada;
        limitada = t;
        if (antes < melhor) melhor = antes;
      } else melhor = t;
    }
    const saida = proxX < proxY ? proxX : proxY;
    if (melhor <= saida) return melhor;
    if (proxX < proxY) {
      c += pc;
      proxX += passoX;
      if (c < 0 || c >= cols) return melhor;
    } else {
      l += pl;
      proxY += passoY;
      if (l < 0 || l >= linhas) return melhor;
    }
  }
}

function observadorSobreParede({ segmentos, balde, cols, linhas, inicio, itens, caixa }, x, y) {
  const col = Math.max(0, Math.min(cols - 1, Math.floor((x - caixa.x0) / balde)));
  const linha = Math.max(0, Math.min(linhas - 1, Math.floor((y - caixa.y0) / balde)));
  const celula = linha * cols + col;
  for (let i = inicio[celula]; i < inicio[celula + 1]; i++) {
    const j = itens[i] * 5;
    if (segmentos[j + 4] !== 0) continue;
    const dx = segmentos[j + 2] - segmentos[j];
    const dy = segmentos[j + 3] - segmentos[j + 1];
    const ax = x - segmentos[j];
    const ay = y - segmentos[j + 1];
    const dot = ax * dx + ay * dy;
    if (dot >= 0 && dot <= dx * dx + dy * dy && Math.abs(ax * dy - ay * dx) <= 1e-9 * Math.hypot(dx, dy)) return true;
  }
  return false;
}

/* A chave do ângulo (até 4 x 2^28) cabe em 31 bits e ordena por radix. Acima de 131.072 raios, o sort com comparador. */
const CHAVE_ANGULO = 2 ** 28;
const CHAVE_INDICE = 2 ** 17;

/* Ordem por ângulo sem trigonometria: o ângulo do losango, de 0 a 4, crescente no mesmo sentido de atan2. */
const anguloDiamante = (dx, dy) => {
  const p = dx / (Math.abs(dx) + Math.abs(dy));
  return dy >= 0 ? 1 - p : 3 + p;
};

/**
 * O polígono visível a partir de `[ox, oy]`, um anel em px da cena (sem arredondar), no sentido do ângulo. `raio` corta
 * pelo círculo (o alcance de um sentido ou de uma luz). Sem raio, vai até as paredes e a borda da cena.
 */
export function poligonoDeVisao(ind, [ox, oy], raio = Infinity) {
  const c = ind.caixa;
  if (!ehNumero(ox) || !ehNumero(oy) || ox < c.x0 || ox > c.x1 || oy < c.y0 || oy > c.y1) return [];
  const comRaio = ehNumero(raio) && raio > 0;
  if (ehNumero(raio) && raio <= 0) return [];
  const x0 = comRaio ? Math.max(c.x0, ox - raio) : c.x0;
  const y0 = comRaio ? Math.max(c.y0, oy - raio) : c.y0;
  const x1 = comRaio ? Math.min(c.x1, ox + raio) : c.x1;
  const y1 = comRaio ? Math.min(c.y1, oy + raio) : c.y1;
  const pontas = ind.pontas;
  const arco = comRaio ? ladosDoCirculo(raio) : 0;
  // Os buffers de direção e de chave são do módulo, reaproveitados entre chamadas (nenhuma chamada se sobrepõe a outra).
  if (rascunho.dirs.length < (pontas.length + 8 + arco) * 2) rascunho.dirs = new Float64Array((pontas.length + 8 + arco) * 2);
  let dirs = rascunho.dirs;
  let n = 0;
  const raioPara = (dx, dy) => {
    if (dx === 0 && dy === 0) return;
    if (n * 2 + 2 > dirs.length) {
      const maior = new Float64Array(dirs.length * 2);
      maior.set(dirs);
      dirs = maior;
      rascunho.dirs = maior;
    }
    dirs[n * 2] = dx;
    dirs[n * 2 + 1] = dy;
    n++;
  };
  const mirar = (px, py) => {
    const dx = px - ox;
    const dy = py - oy;
    raioPara(dx - dy * EPS_ANGULO, dy + dx * EPS_ANGULO);
    raioPara(dx + dy * EPS_ANGULO, dy - dx * EPS_ANGULO);
  };
  for (let i = 0; i < pontas.length; i += 2) {
    const px = pontas[i];
    const py = pontas[i + 1];
    if (px < x0 || px > x1 || py < y0 || py > y1) continue;
    if (comRaio && (px - ox) ** 2 + (py - oy) ** 2 > raio * raio) continue;
    mirar(px, py);
  }
  mirar(x0, y0); mirar(x1, y0); mirar(x1, y1); mirar(x0, y1);
  if (comRaio) {
    // Onde uma parede sai do círculo a borda troca da parede para o arco, sem ponta ali: o ponto também é mirado.
    const { segmentos, balde, cols, linhas, inicio, itens, marca } = ind;
    const n0 = ++ind.raio;
    const c0 = Math.max(0, Math.floor((x0 - c.x0) / balde));
    const c1 = Math.min(cols - 1, Math.floor((x1 - c.x0) / balde));
    const l0 = Math.max(0, Math.floor((y0 - c.y0) / balde));
    const l1 = Math.min(linhas - 1, Math.floor((y1 - c.y0) / balde));
    const extras = [];
    for (let l = l0; l <= l1; l++) {
      for (let k = c0; k <= c1; k++) {
        const celula = l * cols + k;
        for (let i = inicio[celula]; i < inicio[celula + 1]; i++) {
          const j = itens[i];
          if (marca[j] === n0) continue;
          marca[j] = n0;
          const ax = segmentos[j * 5] - ox;
          const ay = segmentos[j * 5 + 1] - oy;
          const rx = segmentos[j * 5 + 2] - segmentos[j * 5];
          const ry = segmentos[j * 5 + 3] - segmentos[j * 5 + 1];
          const qa = rx * rx + ry * ry;
          const qb = 2 * (ax * rx + ay * ry);
          const qc = ax * ax + ay * ay - raio * raio;
          const disc = qb * qb - 4 * qa * qc;
          if (disc < 0) continue;
          const raiz = Math.sqrt(disc);
          for (const t of [(-qb - raiz) / (2 * qa), (-qb + raiz) / (2 * qa)]) {
            if (t > 0 && t < 1) extras.push(ox + ax + t * rx, oy + ay + t * ry);
          }
        }
      }
    }
    // E onde o círculo cruza a borda da cena.
    for (const x of [c.x0, c.x1]) {
      const d = raio * raio - (x - ox) ** 2;
      if (d > 0) for (const y of [oy - Math.sqrt(d), oy + Math.sqrt(d)]) if (y > c.y0 && y < c.y1) extras.push(x, y);
    }
    for (const y of [c.y0, c.y1]) {
      const d = raio * raio - (y - oy) ** 2;
      if (d > 0) for (const x of [ox - Math.sqrt(d), ox + Math.sqrt(d)]) if (x > c.x0 && x < c.x1) extras.push(x, y);
    }
    for (let i = 0; i < extras.length; i += 2) mirar(extras[i], extras[i + 1]);
  }
  for (let i = 0; i < arco; i++) {
    const a = (2 * Math.PI * i) / arco;
    raioPara(Math.cos(a), Math.sin(a));
  }
  // Ordem por ângulo com a chave e o índice no mesmo número: o sort numérico do Float64Array, sem comparador.
  // A chave inteira do ângulo vai de 0 a 2^30: três passadas de 11 bits de um radix estável, a partir da ordem dos
  // índices, dão a mesma ordem que o sort da chave e do índice num número só.
  let ordem;
  if (n < CHAVE_INDICE) {
    if (rascunho.angulo.length < n) {
      rascunho.angulo = new Uint32Array(n * 2);
      rascunho.ordemA = new Int32Array(n * 2);
      rascunho.ordemB = new Int32Array(n * 2);
    }
    const angulo = rascunho.angulo;
    let de = rascunho.ordemA;
    let para = rascunho.ordemB;
    const conta = rascunho.conta;
    for (let i = 0; i < n; i++) {
      angulo[i] = Math.round(anguloDiamante(dirs[i * 2], dirs[i * 2 + 1]) * CHAVE_ANGULO);
      de[i] = i;
    }
    for (let desloca = 0; desloca < 33; desloca += 11) {
      conta.fill(0);
      for (let i = 0; i < n; i++) conta[((angulo[de[i]] >>> desloca) & 2047) + 1] += 1;
      for (let k = 0; k < 2048; k++) conta[k + 1] += conta[k];
      for (let i = 0; i < n; i++) { const v = de[i]; para[conta[(angulo[v] >>> desloca) & 2047]++] = v; }
      const troca = de; de = para; para = troca;
    }
    ordem = de;
  } else {
    const chave = new Float64Array(n);
    for (let i = 0; i < n; i++) chave[i] = anguloDiamante(dirs[i * 2], dirs[i * 2 + 1]);
    ordem = Array.from({ length: n }, (_, i) => i).sort((a, b) => chave[a] - chave[b] || a - b);
  }

  const saida = [];
  for (let k = 0; k < n; k++) {
    const j = ordem[k];
    const dx = dirs[j * 2];
    const dy = dirs[j * 2 + 1];
    const tx = dx > 0 ? (x1 - ox) / dx : dx < 0 ? (x0 - ox) / dx : Infinity;
    const ty = dy > 0 ? (y1 - oy) / dy : dy < 0 ? (y0 - oy) / dy : Infinity;
    let tFim = Math.min(tx, ty);
    if (comRaio) tFim = Math.min(tFim, raio / Math.hypot(dx, dy));
    const t = alcanceDoRaio(ind, ox, oy, dx, dy, tFim);
    const x = ox + dx * t;
    const y = oy + dy * t;
    // Três pontos na mesma reta: o do meio sai (muitos raios batem na mesma parede).
    const m = saida.length;
    if (m >= 2) {
      const [ax, ay] = saida[m - 2];
      const [bx, by] = saida[m - 1];
      const entreOsDois = (bx - ax) * (x - bx) + (by - ay) * (y - by) >= 0;
      if (entreOsDois && Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) <= 1e-6 * (Math.abs(x - ax) + Math.abs(y - ay) + 1)) saida.pop();
    }
    saida.push([x, y]);
  }
  return saida.length >= 3 ? saida : [];
}

/* ============================================================ */
/* PONTO EM ANÉIS (PAR E ÍMPAR)                                   */
/* ============================================================ */

/** Ponto dentro de uma lista de anéis pela regra par e ímpar. */
export function pontoNosAneis(x, y, aneis) {
  let dentro = false;
  for (const anel of aneis ?? []) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [xi, yi] = anel[i];
      const [xj, yj] = anel[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
}

/* Um teste de pertinência por conjunto, com as arestas em faixas de y: o raio para a direita só olha a faixa do ponto.
   Cada faixa guarda as pontas das arestas dela em sequência (um Float64Array só). A aresta que cruza a altura y do ponto
   cai sempre na faixa dele, então o número de faixas muda só o trabalho, nunca a resposta. */
function criarTesteDoConjunto(arestas) {
  const total = arestas.length / 4;
  if (!total) {
    const vazio = () => false;
    vazio.par = () => 0;
    return vazio;
  }
  let y0 = Infinity;
  let y1 = -Infinity;
  let xMax = -Infinity;
  for (let i = 0; i < arestas.length; i += 4) {
    const ay = arestas[i + 1];
    const by = arestas[i + 3];
    if (ay < y0) y0 = ay;
    if (by < y0) y0 = by;
    if (ay > y1) y1 = ay;
    if (by > y1) y1 = by;
    if (arestas[i] > xMax) xMax = arestas[i];
    if (arestas[i + 2] > xMax) xMax = arestas[i + 2];
  }
  let extensao = 0;
  for (let i = 0; i < arestas.length; i += 4) extensao += Math.abs(arestas[i + 3] - arestas[i + 1]);
  // A aresta longa entra em cada faixa que atravessa: o total de cópias fica em até 8 vezes o de arestas.
  const tetoDeCopias = extensao > 0 ? Math.floor((7 * total * (y1 - y0)) / extensao) : FAIXAS_MAX;
  y1 += 1;
  const faixas = Math.max(1, Math.min(FAIXAS_MAX, Math.ceil(total / 2), tetoDeCopias));
  const altura = (y1 - y0) / faixas || 1;
  const de = new Int32Array(total);
  const ate = new Int32Array(total);
  const inicio = new Int32Array(faixas + 1);
  for (let i = 0; i < total; i++) {
    const ay = arestas[i * 4 + 1];
    const by = arestas[i * 4 + 3];
    if (ay === by) { de[i] = 0; ate[i] = -1; continue; }
    de[i] = Math.max(0, Math.min(faixas - 1, Math.floor((Math.min(ay, by) - y0) / altura)));
    ate[i] = Math.max(0, Math.min(faixas - 1, Math.floor((Math.max(ay, by) - y0) / altura)));
    for (let f = de[i]; f <= ate[i]; f++) inicio[f + 1] += 1;
  }
  for (let f = 0; f < faixas; f++) inicio[f + 1] += inicio[f];
  const pos = inicio.slice(0, faixas);
  const xy = new Float64Array(inicio[faixas] * 4);
  for (let i = 0; i < total; i++) {
    for (let f = de[i]; f <= ate[i]; f++) {
      const k = pos[f]++ * 4;
      xy[k] = arestas[i * 4];
      xy[k + 1] = arestas[i * 4 + 1];
      xy[k + 2] = arestas[i * 4 + 2];
      xy[k + 3] = arestas[i * 4 + 3];
    }
  }
  const teste = (x, y) => {
    if (x > xMax) return false;
    const f = Math.floor((y - y0) / altura);
    if (f < 0 || f >= faixas) return false;
    let dentro = false;
    for (let k = inicio[f] * 4, fim = inicio[f + 1] * 4; k < fim; k += 4) {
      const ax = xy[k];
      const ay = xy[k + 1];
      const bx = xy[k + 2];
      const by = xy[k + 3];
      if ((ay > y) !== (by > y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) dentro = !dentro;
    }
    return dentro;
  };
  /* Dois pontos de uma vez (os dois lados de um pedaço, quase sempre na mesma faixa): a mesma conta de `teste` para
     cada um, numa passada só. Volta 1 para o primeiro dentro, 2 para o segundo. */
  teste.par = (xa, ya, xb, yb) => {
    const f = Math.floor((ya - y0) / altura);
    if (f !== Math.floor((yb - y0) / altura)) return (teste(xa, ya) ? 1 : 0) | (teste(xb, yb) ? 2 : 0);
    if (f < 0 || f >= faixas) return 0;
    let da = false;
    let db = false;
    for (let k = inicio[f] * 4, fim = inicio[f + 1] * 4; k < fim; k += 4) {
      const ax = xy[k];
      const ay = xy[k + 1];
      const bx = xy[k + 2];
      const by = xy[k + 3];
      if ((ay > ya) !== (by > ya) && xa < ax + ((ya - ay) * (bx - ax)) / (by - ay)) da = !da;
      if ((ay > yb) !== (by > yb) && xb < ax + ((yb - ay) * (bx - ax)) / (by - ay)) db = !db;
    }
    return (da && xa <= xMax ? 1 : 0) | (db && xb <= xMax ? 2 : 0);
  };
  return teste;
}
const FAIXAS_MAX = 1024;

/* ============================================================ */
/* O ARRANJO: UNIÃO, INTERSEÇÃO E DIFERENÇA DE CONJUNTOS          */
/* ============================================================ */

/**
 * Prepara a combinação de `conjuntos` (cada um, uma lista de anéis pela regra par e ímpar). `classificar(regra)` devolve
 * os anéis do conjunto em que `regra(dentro)` vale, com `dentro(i)` dizendo se o ponto está no conjunto i. A regra
 * precisa ser falsa fora de todos (senão o resultado não teria borda). O mesmo arranjo serve a várias regras.
 */
export function prepararArranjo(conjuntos, estatico = null) {
  const arestas = []; // ax, ay, bx, by
  const donos = []; // o conjunto de cada aresta
  // `estatico` ({ k, limpas }) diz, para cada anel do conjunto k, quais arestas estão longe de todas as outras do mesmo
  // conjunto (`limpezaDosAneis`). Só elas podem ficar ISOLADAS (ver cortarArestas).
  const candidata = [];
  const anelDe = [];
  let nAneis = 0;
  let y0 = Infinity;
  let y1 = -Infinity;
  let x0 = Infinity;
  let x1 = -Infinity;
  conjuntos.forEach((aneis, k) => {
    const limpas = estatico?.k === k ? estatico.limpas : null;
    // `estatico.prontos` (montarOlhar) traz os anéis do conjunto k já presos à grade, guardados com a união.
    const prontos = estatico?.k === k ? estatico.prontos : null;
    (aneis ?? []).forEach((anel, r) => {
      const pronto = prontos?.[r] ?? anelPronto(anel);
      const pts = pronto.pts;
      if (pts.length < 3) return;
      // A limpeza vale só para o anel que entrou como veio (nenhum ponto preso à grade mudou nem saiu).
      const limpa = limpas?.[r] && pronto.comoVeio ? limpas[r] : null;
      for (let i = 0; i < pts.length; i++) {
        const pa = pts[i];
        const pb = pts[(i + 1) % pts.length];
        const ax = pa[0];
        const ay = pa[1];
        const bx = pb[0];
        const by = pb[1];
        arestas.push(ax, ay, bx, by);
        donos.push(k);
        candidata.push(limpa ? limpa[i] : 0);
        anelDe.push(nAneis);
        x0 = Math.min(x0, ax, bx); x1 = Math.max(x1, ax, bx);
        y0 = Math.min(y0, ay, by); y1 = Math.max(y1, ay, by);
      }
      nAneis += 1;
    });
  });
  // O teste de cada conjunto lê os PEDAÇOS dele, já cortados e presos aos pixels quentes, e não os anéis de entrada: o
  // lado de um pedaço é decidido na mesma geometria em que ele foi cortado. Os pedaços de um anel seguem fechados.
  const { pedacos, porConjunto, trecho, nTrechos, isoladas } = cortarArestas(arestas, donos, conjuntos.length, x0, y0, x1, y1,
    estatico ? Uint8Array.from(candidata) : null, Int32Array.from(anelDe));
  // O teste de cada conjunto é feito na primeira pergunta: a regra curta pode nunca perguntar por ele.
  const testes = new Array(porConjunto.length).fill(null);
  // `dentro(k)` testa o conjunto k só quando a regra pergunta, uma vez por ponto: a regra curta poupa os outros testes.
  const valor = new Uint8Array(testes.length);
  const marcado = new Uint32Array(testes.length);
  // Os dois lados de um pedaço: ao avaliar o primeiro, cada conjunto perguntado já responde pelo segundo também.
  const valorDoPar = new Uint8Array(testes.length);
  const marcadoDoPar = new Uint32Array(testes.length);
  let marca = 0;
  let marcaDoPar = 0;
  let lado = 0; // 0 ponto solto, 1 o primeiro lado, 2 o segundo
  let px = 0;
  let py = 0;
  let qx = 0;
  let qy = 0;
  const dentro = (k) => {
    if (marcado[k] !== marca) {
      marcado[k] = marca;
      testes[k] ??= criarTesteDoConjunto(porConjunto[k]);
      if (lado === 1) {
        const b = testes[k].par(px, py, qx, qy);
        valor[k] = b & 1;
        valorDoPar[k] = b >> 1;
        marcadoDoPar[k] = marcaDoPar;
      } else if (lado === 2 && marcadoDoPar[k] === marcaDoPar) valor[k] = valorDoPar[k];
      else valor[k] = testes[k](px, py) ? 1 : 0;
    }
    return valor[k] === 1;
  };
  const avaliar = (regra, x, y) => {
    px = x;
    py = y;
    marca += 1;
    return !!regra(dentro);
  };
  const contagem = { abertas: 0 };
  return {
    conjuntos: conjuntos.length,
    pedacos: pedacos.length / 4,
    /** Quantas arestas ficaram isoladas (fora dos cortes, um pedaço só por trecho na classificação). */
    isoladas,
    /** Quantas cadeias não fecharam e foram descartadas, somando todas as regras já classificadas. */
    get abertas() { return contagem.abertas; },
    classificar(regra) {
      if (avaliar(regra, Infinity, Infinity)) throw new Error("Regra Sem Borda");
      const mantidos = [];
      // Num trecho isolado o primeiro pedaço decide por todos: 1 sai, 2 fica no sentido dele, 3 fica ao contrário.
      const decisao = new Uint8Array(nTrechos);
      for (let i = 0; i < pedacos.length; i += 4) {
        const ax = pedacos[i];
        const ay = pedacos[i + 1];
        const bx = pedacos[i + 2];
        const by = pedacos[i + 3];
        const t = trecho[i / 4];
        if (t >= 0 && decisao[t]) {
          if (decisao[t] === 2) mantidos.push(ax, ay, bx, by);
          else if (decisao[t] === 3) mantidos.push(bx, by, ax, ay);
          continue;
        }
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        const mx = (ax + bx) / 2;
        const my = (ay + by) / 2;
        const nx = (-dy / len) * DELTA_LADO;
        const ny = (dx / len) * DELTA_LADO;
        marcaDoPar += 1;
        qx = mx - nx;
        qy = my - ny;
        lado = 1;
        const esquerda = avaliar(regra, mx + nx, my + ny);
        lado = 2;
        const direita = avaliar(regra, mx - nx, my - ny);
        lado = 0;
        if (t >= 0) decisao[t] = esquerda === direita ? 1 : esquerda ? 2 : 3;
        if (esquerda === direita) continue;
        if (esquerda) mantidos.push(ax, ay, bx, by);
        else mantidos.push(bx, by, ax, ay);
      }
      return encadear(mantidos, contagem);
    },
  };
}

/* Um anel preso à grade de 1/256 px, sem o ponto repetido seguido nem o que fecha o anel, e se ele ficou como veio. */
function anelPronto(anel) {
  const pts = [];
  for (const p of anel ?? []) {
    if (!Array.isArray(p) || !ehNumero(p[0]) || !ehNumero(p[1])) continue;
    const x = q(p[0]);
    const y = q(p[1]);
    const u = pts[pts.length - 1];
    if (!u || u[0] !== x || u[1] !== y) pts.push([x, y]);
  }
  if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  const comoVeio = pts.length === (anel?.length ?? 0) && pts.every((p, i) => p[0] === anel[i][0] && p[1] === anel[i][1]);
  return { pts, comoVeio };
}

/* Corta cada aresta em todos os cruzamentos com as outras (baldes, cada par visto uma vez) e tira as repetidas.
   A aresta entra só nos baldes por onde passa (com a folga do pixel quente), e não em toda a caixa dela: a aresta longa
   e inclinada (a borda de sombra da visão) cruzava centenas de baldes à toa. Os pedaços saem na ordem das arestas, e os
   pontos de uma aresta na ordem da projeção, com o empate decidido pelas coordenadas: o resultado não depende da ordem
   em que os pares são vistos. */
function cortarArestas(arestas, donos, nConjuntos, x0, y0, x1, y1, isolada = null, anelDe = null) {
  const total = arestas.length / 4;
  if (!total) return { pedacos: new Float64Array(0), porConjunto: Array.from({ length: nConjuntos }, () => []), trecho: new Int32Array(0), nTrechos: 0 };
  const lado = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(total))));
  const larg = (x1 - x0) / lado || 1;
  const alt = (y1 - y0) / lado || 1;
  const col = (x) => Math.max(0, Math.min(lado - 1, Math.floor((x - x0) / larg)));
  const lin = (y) => Math.max(0, Math.min(lado - 1, Math.floor((y - y0) / alt)));
  // Os baldes de cada aresta: em cada linha de baldes, o trecho de x que a aresta ocupa nas alturas da linha, com a folga
  // FOLGA_DO_BALDE nos dois eixos. Todo ponto a até essa distância da aresta cai num desses baldes.
  const nBaldes = lado * lado;
  let celulas = new Int32Array(Math.max(16, total * 4));
  let nCelulas = 0;
  const primeira = new Int32Array(total + 1);
  const inicio = new Int32Array(nBaldes + 1);
  for (let i = 0; i < total; i++) {
    const ax = arestas[i * 4];
    const ay = arestas[i * 4 + 1];
    const bx = arestas[i * 4 + 2];
    const by = arestas[i * 4 + 3];
    const xMin = Math.min(ax, bx);
    const xMax = Math.max(ax, bx);
    const yMin = Math.min(ay, by);
    const yMax = Math.max(ay, by);
    const l0 = lin(yMin - FOLGA_DO_BALDE);
    const l1 = lin(yMax + FOLGA_DO_BALDE);
    for (let l = l0; l <= l1; l++) {
      let xa = xMin;
      let xb = xMax;
      if (ay !== by && l0 !== l1) {
        const ya = Math.max(yMin, y0 + l * alt - FOLGA_DO_BALDE);
        const yb = Math.min(yMax, y0 + (l + 1) * alt + FOLGA_DO_BALDE);
        if (l > l0 || l < l1) {
          const pa = ax + ((Math.min(ya, yb) - ay) * (bx - ax)) / (by - ay);
          const pb = ax + ((Math.max(ya, yb) - ay) * (bx - ax)) / (by - ay);
          xa = Math.max(xMin, Math.min(pa, pb));
          xb = Math.min(xMax, Math.max(pa, pb));
          if (l === l0) xa = Math.min(xa, ay < by ? ax : bx), xb = Math.max(xb, ay < by ? ax : bx);
          if (l === l1) xa = Math.min(xa, ay < by ? bx : ax), xb = Math.max(xb, ay < by ? bx : ax);
        }
      }
      const c0 = col(xa - FOLGA_DO_BALDE);
      const c1 = col(xb + FOLGA_DO_BALDE);
      for (let c = c0; c <= c1; c++) {
        if (nCelulas === celulas.length) { const maior = new Int32Array(celulas.length * 2); maior.set(celulas); celulas = maior; }
        const k = l * lado + c;
        celulas[nCelulas++] = k;
        inicio[k + 1] += 1;
      }
    }
    primeira[i + 1] = nCelulas;
  }
  for (let k = 0; k < nBaldes; k++) inicio[k + 1] += inicio[k];
  const itens = new Int32Array(inicio[nBaldes]);
  const pos = inicio.slice(0, nBaldes);
  for (let i = 0; i < total; i++) for (let p = primeira[i]; p < primeira[i + 1]; p++) itens[pos[celulas[p]]++] = i;

  // ARESTA ISOLADA: a candidata (longe das outras do próprio conjunto, ver limpezaDosAneis) que também fica a ISOLAMENTO
  // ou mais de toda aresta dos outros conjuntos. Ela não cruza nada, nenhum pixel quente a alcança e nenhuma outra é igual
  // a ela: o pedaço dela é ela mesma, e ela fica fora dos pares e dos pixels quentes. Quem passa a menos disso divide um
  // balde com ela (a folga do balde é o próprio ISOLAMENTO).
  if (isolada) {
    for (let i = 0; i < total; i++) {
      if (!isolada[i]) continue;
      const ax = arestas[i * 4];
      const ay = arestas[i * 4 + 1];
      const bx = arestas[i * 4 + 2];
      const by = arestas[i * 4 + 3];
      const ex0 = Math.min(ax, bx) - ISOLAMENTO;
      const ex1 = Math.max(ax, bx) + ISOLAMENTO;
      const ey0 = Math.min(ay, by) - ISOLAMENTO;
      const ey1 = Math.max(ay, by) + ISOLAMENTO;
      busca: for (let pc = primeira[i]; pc < primeira[i + 1]; pc++) {
        const k = celulas[pc];
        for (let r = inicio[k]; r < inicio[k + 1]; r++) {
          const j = itens[r];
          if (donos[j] === donos[i]) continue;
          const jx0 = arestas[j * 4];
          const jy0 = arestas[j * 4 + 1];
          const jx1 = arestas[j * 4 + 2];
          const jy1 = arestas[j * 4 + 3];
          if ((jx0 < ex0 && jx1 < ex0) || (jx0 > ex1 && jx1 > ex1) || (jy0 < ey0 && jy1 < ey0) || (jy0 > ey1 && jy1 > ey1)) continue;
          if (distanciaEntreSegmentos(ax, ay, bx, by, arestas[j * 4], arestas[j * 4 + 1], arestas[j * 4 + 2], arestas[j * 4 + 3]) < ISOLAMENTO) {
            isolada[i] = 0;
            break busca;
          }
        }
      }
    }
  }
  const fora = (i) => isolada !== null && isolada[i] === 1;
  // Daqui em diante os baldes listam só as arestas que não ficaram isoladas: nem os pares nem os pixels quentes as olham.
  if (isolada) {
    let n = 0;
    for (let k = 0; k < nBaldes; k++) {
      const de = inicio[k];
      const ate = inicio[k + 1];
      inicio[k] = n;
      for (let r = de; r < ate; r++) if (!isolada[itens[r]]) itens[n++] = itens[r];
    }
    inicio[nBaldes] = n;
  }

  // Os cortes de cada aresta numa lista ligada, na ordem em que chegam.
  let cap = Math.max(16, total * 2);
  let cx = new Float64Array(cap);
  let cy = new Float64Array(cap);
  let prox = new Int32Array(cap);
  let nCortes = 0;
  const cabeca = new Int32Array(total).fill(-1);
  const cauda = new Int32Array(total).fill(-1);
  const quantos = new Int32Array(total);
  const cortar = (i, x, y) => {
    if (nCortes === cap) {
      cap *= 2;
      const ncx = new Float64Array(cap); ncx.set(cx); cx = ncx;
      const ncy = new Float64Array(cap); ncy.set(cy); cy = ncy;
      const np = new Int32Array(cap); np.set(prox); prox = np;
    }
    cx[nCortes] = x;
    cy[nCortes] = y;
    prox[nCortes] = -1;
    if (cauda[i] < 0) cabeca[i] = nCortes;
    else prox[cauda[i]] = nCortes;
    cauda[i] = nCortes;
    quantos[i] += 1;
    nCortes += 1;
  };
  const naReta = (i, x, y) => {
    const ax = arestas[i * 4];
    const ay = arestas[i * 4 + 1];
    const rx = arestas[i * 4 + 2] - ax;
    const ry = arestas[i * 4 + 3] - ay;
    const s = ((x - ax) * rx + (y - ay) * ry) / (rx * rx + ry * ry);
    if (s > 0 && s < 1) cortar(i, x, y);
  };
  // Cada par (i, j) com i < j é visto uma vez, pela aresta i: `visto[j] = i` marca o par já testado.
  const visto = new Int32Array(total).fill(-1);
  for (let i = 0; i < total; i++) {
    if (fora(i)) continue;
    const ax = arestas[i * 4];
    const ay = arestas[i * 4 + 1];
    const rx = arestas[i * 4 + 2] - ax;
    const ry = arestas[i * 4 + 3] - ay;
    const bxMin = Math.min(ax, ax + rx);
    const bxMax = Math.max(ax, ax + rx);
    const byMin = Math.min(ay, ay + ry);
    const byMax = Math.max(ay, ay + ry);
    for (let pc = primeira[i]; pc < primeira[i + 1]; pc++) {
      const k = celulas[pc];
      const fim = inicio[k + 1];
      for (let r = inicio[k]; r < fim; r++) {
        const j = itens[r];
        if (j <= i || visto[j] === i) continue;
        visto[j] = i;
        // Caixas separadas não se cruzam nem se sobrepõem.
        const jx0 = arestas[j * 4];
        const jx1 = arestas[j * 4 + 2];
        const jy0 = arestas[j * 4 + 1];
        const jy1 = arestas[j * 4 + 3];
        if ((jx0 < bxMin && jx1 < bxMin) || (jx0 > bxMax && jx1 > bxMax) || (jy0 < byMin && jy1 < byMin) || (jy0 > byMax && jy1 > byMax)) continue;
        const cx0 = arestas[j * 4];
        const cy0 = arestas[j * 4 + 1];
        const sx = arestas[j * 4 + 2] - cx0;
        const sy = arestas[j * 4 + 3] - cy0;
        const den = rx * sy - ry * sx;
        const wx = cx0 - ax;
        const wy = cy0 - ay;
        if (den === 0) {
          if (wx * ry - wy * rx !== 0) continue; // paralelas
          naReta(i, cx0, cy0);
          naReta(i, cx0 + sx, cy0 + sy);
          naReta(j, ax, ay);
          naReta(j, ax + rx, ay + ry);
          continue;
        }
        const t = (wx * sy - wy * sx) / den;
        const u = (wx * ry - wy * rx) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const px = q(ax + t * rx);
        const py = q(ay + t * ry);
        // O corte na própria ponta (o caso das vizinhas do mesmo anel) daria um pedaço de tamanho zero: fica de fora.
        if (!((px === ax && py === ay) || (px === ax + rx && py === ay + ry))) cortar(i, px, py);
        if (!((px === cx0 && py === cy0) || (px === cx0 + sx && py === cy0 + sy))) cortar(j, px, py);
      }
    }
  }
  // Pixel quente: a aresta que passa a menos de RAIO_QUENTE de uma ponta ou de um corte é cortada ali, mesmo sem a
  // tocar. Sem isso, um vértice a milésimos de px de uma aresta (a luz e a visão encostadas na mesma parede) deixa um
  // pedaço meio dentro e meio fora, e o anel não fecha.
  // Uma ponta ou um corte pode pertencer a várias arestas. Processar o pixel uma vez poupa cortes duplicados.
  // Os pontos numa tabela de endereçamento aberto, pelas coordenadas exatas: o mesmo ponto é a mesma entrada, como na
  // chave exata de antes. O hash só escolhe onde procurar.
  const pontos = criarTabelaDePontos(2 * total + nCortes);
  let proximoId = 0;
  // O número de um ponto (para a chave do pedaço) e o pixel quente são coisas separadas: registrar dá o número sem
  // processar, e o pixel registrado ainda é processado quando chegar a vez dele.
  // O valor na tabela é 2 x número, mais 1 quando o pixel já foi processado.
  const registrar = (x, y) => {
    if (pontos.valor(x, y) < 0) pontos.gravar(x, y, 2 * proximoId++);
  };
  const quente = (x, y) => {
    const v = pontos.valor(x, y);
    if (v >= 0 && v % 2 === 1) return;
    pontos.gravar(x, y, v < 0 ? 2 * proximoId++ + 1 : v + 1);
    const c0 = col(x - RAIO_QUENTE);
    const c1 = col(x + RAIO_QUENTE);
    const l0 = lin(y - RAIO_QUENTE);
    const l1 = lin(y + RAIO_QUENTE);
    for (let l = l0; l <= l1; l++) {
      for (let c = c0; c <= c1; c++) {
        const k = l * lado + c;
        for (let p = inicio[k], fim = inicio[k + 1]; p < fim; p++) {
          const i = itens[p];
          const ax = arestas[i * 4];
          const ay = arestas[i * 4 + 1];
          const bx = arestas[i * 4 + 2];
          const by = arestas[i * 4 + 3];
          if (x < Math.min(ax, bx) - RAIO_QUENTE || x > Math.max(ax, bx) + RAIO_QUENTE) continue;
          if (y < Math.min(ay, by) - RAIO_QUENTE || y > Math.max(ay, by) + RAIO_QUENTE) continue;
          if ((x === ax && y === ay) || (x === bx && y === by)) continue;
          const rx = bx - ax;
          const ry = by - ay;
          const l2 = rx * rx + ry * ry;
          const t = ((x - ax) * rx + (y - ay) * ry) / l2;
          if (t <= 0 || t >= 1) continue;
          const d = (x - ax) * ry - (y - ay) * rx;
          if (d * d < RAIO_QUENTE * RAIO_QUENTE * l2) cortar(i, x, y);
        }
      }
    }
  };
  for (let i = 0; i < total; i++) {
    if (fora(i)) continue;
    quente(arestas[i * 4], arestas[i * 4 + 1]);
    for (let n = quantos[i], c = cabeca[i]; n > 0; n--, c = prox[c]) quente(cx[c], cy[c]);
    // A ponta final é a inicial da aresta seguinte, que pode ser isolada (e não passa por aqui): o pixel dela não corta
    // nada (está na isolada), mas precisa de número para o pedaço desta.
    registrar(arestas[i * 4 + 2], arestas[i * 4 + 3]);
  }
  const indice = new Map();
  const donoDoPedaco = [];
  const vezes = [];
  const varios = new Map(); // pedaço com mais de um dono: idx para Map de dono e vezes
  let out = new Float64Array(Math.max(16, (total + nCortes) * 4));
  let nOut = 0;
  // O trecho de cada pedaço: arestas isoladas seguidas do mesmo anel formam um trecho, e o pedaço comum fica com -1.
  const trechoDoPedaco = [];
  let nTrechos = 0;
  // `a` e `b` são os números das pontas.
  const pedaco = (px, py, qx, qy, a, b, dono) => {
    if (px === qx && py === qy) return;
    const chave = Math.min(a, b) * proximoId + Math.max(a, b);
    const idx = indice.get(chave);
    if (idx === undefined) {
      indice.set(chave, nOut / 4);
      if (nOut + 4 > out.length) { const maior = new Float64Array(out.length * 2); maior.set(out); out = maior; }
      out[nOut] = px; out[nOut + 1] = py; out[nOut + 2] = qx; out[nOut + 3] = qy;
      nOut += 4;
      donoDoPedaco.push(dono);
      vezes.push(1);
      trechoDoPedaco.push(-1);
      return;
    }
    if (donoDoPedaco[idx] === dono && !varios.has(idx)) {
      vezes[idx] += 1;
      return;
    }
    let m = varios.get(idx);
    if (!m) varios.set(idx, (m = new Map([[donoDoPedaco[idx], vezes[idx]]])));
    m.set(dono, (m.get(dono) ?? 0) + 1);
  };
  // Os pontos de uma aresta em ordem ao longo dela: a ponta inicial, os cortes na ordem de chegada e a ponta final, pela
  // projeção e, no empate, pela chegada (o sort estável de antes).
  let ox = new Float64Array(64);
  let oy = new Float64Array(64);
  let op = new Float64Array(64);
  let ord = new Int32Array(64);
  let oid = new Int32Array(64);
  for (let i = 0; i < total; i++) {
    const ax = arestas[i * 4];
    const ay = arestas[i * 4 + 1];
    const bx = arestas[i * 4 + 2];
    const by = arestas[i * 4 + 3];
    if (fora(i)) {
      if (!(i > 0 && fora(i - 1) && anelDe[i - 1] === anelDe[i])) nTrechos += 1;
      if (nOut + 4 > out.length) { const maior = new Float64Array(out.length * 2); maior.set(out); out = maior; }
      out[nOut] = ax; out[nOut + 1] = ay; out[nOut + 2] = bx; out[nOut + 3] = by;
      nOut += 4;
      donoDoPedaco.push(donos[i]);
      vezes.push(1);
      trechoDoPedaco.push(nTrechos - 1);
      continue;
    }
    const n = quantos[i];
    if (!n) {
      pedaco(ax, ay, bx, by, pontos.valor(ax, ay) >> 1, pontos.valor(bx, by) >> 1, donos[i]);
      continue;
    }
    const rx = bx - ax;
    const ry = by - ay;
    const m = n + 2;
    if (m > ox.length) { ox = new Float64Array(m * 2); oy = new Float64Array(m * 2); op = new Float64Array(m * 2); ord = new Int32Array(m * 2); oid = new Int32Array(m * 2); }
    ox[0] = ax; oy[0] = ay; op[0] = -Infinity; ord[0] = 0;
    for (let k = 1, c = cabeca[i]; k <= n; k++, c = prox[c]) {
      ox[k] = cx[c]; oy[k] = cy[c]; op[k] = (cx[c] - ax) * rx + (cy[c] - ay) * ry; ord[k] = k;
    }
    ox[m - 1] = bx; oy[m - 1] = by; op[m - 1] = Infinity; ord[m - 1] = m - 1;
    // Inserção: poucos cortes por aresta. As pontas ficam nas pontas (um corte de projeção 0 vem depois da inicial, como
    // no sort estável de antes), e o empate entre cortes se decide por x e depois por y.
    for (let k = 2; k < m - 1; k++) {
      const v = ord[k];
      let j = k - 1;
      while (j >= 1 && (op[ord[j]] > op[v] || (op[ord[j]] === op[v] && (ox[ord[j]] > ox[v] || (ox[ord[j]] === ox[v] && oy[ord[j]] > oy[v]))))) { ord[j + 1] = ord[j]; j--; }
      ord[j + 1] = v;
    }
    // O número de cada ponto da aresta, uma vez só (cada ponto do meio é ponta de dois pedaços).
    for (let k = 0; k < m; k++) oid[k] = pontos.valor(ox[ord[k]], oy[ord[k]]) >> 1;
    for (let k = 1; k < m; k++) pedaco(ox[ord[k - 1]], oy[ord[k - 1]], ox[ord[k]], oy[ord[k]], oid[k - 1], oid[k], donos[i]);
  }
  // Pedaço repetido (o mesmo trecho em duas arestas) conta para cada dono quantas vezes ele aparece, pela paridade.
  const porConjunto = Array.from({ length: nConjuntos }, () => []);
  for (let idx = 0; idx < donoDoPedaco.length; idx++) {
    const m = varios.get(idx);
    if (!m) {
      if (vezes[idx] % 2 === 1) porConjunto[donoDoPedaco[idx]].push(out[idx * 4], out[idx * 4 + 1], out[idx * 4 + 2], out[idx * 4 + 3]);
      continue;
    }
    for (const [k, n] of m) if (n % 2 === 1) porConjunto[k].push(out[idx * 4], out[idx * 4 + 1], out[idx * 4 + 2], out[idx * 4 + 3]);
  }
  let isoladas = 0;
  if (isolada) for (let i = 0; i < total; i++) isoladas += isolada[i];
  return { pedacos: out.subarray(0, nOut), porConjunto, trecho: Int32Array.from(trechoDoPedaco), nTrechos, isoladas };
}

/* Uma tabela de pontos (x, y) para inteiros não negativos, com endereçamento aberto. A comparação é a das coordenadas
   exatas: dois pontos são a mesma entrada só quando x e y são iguais. `valor` volta -1 para o ponto ausente. */
function criarTabelaDePontos(esperados) {
  let cap = 64;
  while (cap < esperados * 2) cap *= 2;
  let mascara = cap - 1;
  let kx = new Float64Array(cap);
  let ky = new Float64Array(cap);
  let kv = new Int32Array(cap).fill(-1);
  let usados = 0;
  const lugar = (x, y) => {
    let h = Math.imul((x * GRADE_Q) | 0, 0x9e3779b1) + Math.imul((y * GRADE_Q) | 0, 0x85ebca6b);
    h ^= h >>> 15;
    h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 13;
    h &= mascara;
    while (kv[h] !== -1 && (kx[h] !== x || ky[h] !== y)) h = (h + 1) & mascara;
    return h;
  };
  const crescer = () => {
    const [vx, vy, vv] = [kx, ky, kv];
    cap *= 2;
    mascara = cap - 1;
    kx = new Float64Array(cap);
    ky = new Float64Array(cap);
    kv = new Int32Array(cap).fill(-1);
    for (let i = 0; i < vv.length; i++) {
      if (vv[i] === -1) continue;
      const h = lugar(vx[i], vy[i]);
      kx[h] = vx[i]; ky[h] = vy[i]; kv[h] = vv[i];
    }
  };
  return {
    valor: (x, y) => kv[lugar(x, y)],
    gravar(x, y, v) {
      let h = lugar(x, y);
      if (kv[h] === -1) {
        if ((usados + 1) * 2 > cap) { crescer(); h = lugar(x, y); }
        usados += 1;
        kx[h] = x;
        ky[h] = y;
      }
      kv[h] = v;
    },
  };
}

/* A menor distância entre dois segmentos (zero quando se cruzam). */
function distanciaEntreSegmentos(ax, ay, bx, by, cx, cy, dx, dy) {
  const o1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const o2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
  const o3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx);
  const o4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return 0;
  return Math.min(
    distanciaAoSegmento(ax, ay, cx, cy, dx, dy),
    distanciaAoSegmento(bx, by, cx, cy, dx, dy),
    distanciaAoSegmento(cx, cy, ax, ay, bx, by),
    distanciaAoSegmento(dx, dy, ax, ay, bx, by),
  );
}

function distanciaAoSegmento(px, py, ax, ay, bx, by) {
  const rx = bx - ax;
  const ry = by - ay;
  const l2 = rx * rx + ry * ry;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * rx + (py - ay) * ry) / l2)) : 0;
  return Math.hypot(px - ax - t * rx, py - ay - t * ry);
}

/**
 * Para cada anel (um conjunto que não muda entre os olhares, como a união das luzes fixas), as arestas LIMPAS: com pelo
 * menos 4 x ISOLAMENTO de comprimento, a ISOLAMENTO ou mais de toda aresta dos anéis que não é vizinha dela, e com a
 * ponta de longe e o meio a ISOLAMENTO ou mais de cada vizinha. Feita uma vez, guardada com a união.
 */
function limpezaDosAneis(aneis) {
  const lado = 64;
  const baldes = new Map();
  const lista = [];
  aneis.forEach((anel, r) => {
    for (let i = 0; i < anel.length; i++) {
      const a = anel[i];
      const b = anel[(i + 1) % anel.length];
      const e = lista.length;
      lista.push(r, i, a[0], a[1], b[0], b[1]);
      const c0 = Math.floor((Math.min(a[0], b[0]) - ISOLAMENTO) / lado);
      const c1 = Math.floor((Math.max(a[0], b[0]) + ISOLAMENTO) / lado);
      const l0 = Math.floor((Math.min(a[1], b[1]) - ISOLAMENTO) / lado);
      const l1 = Math.floor((Math.max(a[1], b[1]) + ISOLAMENTO) / lado);
      for (let l = l0; l <= l1; l++) {
        for (let c = c0; c <= c1; c++) {
          const k = `${c},${l}`;
          const b2 = baldes.get(k);
          if (b2) b2.push(e);
          else baldes.set(k, [e]);
        }
      }
    }
  });
  return aneis.map((anel, r) => {
    const n = anel.length;
    const limpa = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const [ax, ay] = anel[i];
      const [bx, by] = anel[(i + 1) % n];
      if (Math.hypot(bx - ax, by - ay) < 4 * ISOLAMENTO) continue;
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2;
      const antes = (i + n - 1) % n;
      const depois = (i + 1) % n;
      let ok = true;
      const vistas = new Set();
      const c0 = Math.floor((Math.min(ax, bx) - ISOLAMENTO) / lado);
      const c1 = Math.floor((Math.max(ax, bx) + ISOLAMENTO) / lado);
      const l0 = Math.floor((Math.min(ay, by) - ISOLAMENTO) / lado);
      const l1 = Math.floor((Math.max(ay, by) + ISOLAMENTO) / lado);
      for (let l = l0; l <= l1 && ok; l++) {
        for (let c = c0; c <= c1 && ok; c++) {
          for (const e of baldes.get(`${c},${l}`) ?? []) {
            if (vistas.has(e)) continue;
            vistas.add(e);
            const [r2, i2, cx, cy, dx, dy] = lista.slice(e, e + 6);
            if (r2 === r && i2 === i) continue;
            if (r2 === r && (i2 === antes || i2 === depois)) {
              // A vizinha divide uma ponta: a outra ponta dela e o meio desta ficam longe.
              const longe = i2 === antes ? [cx, cy] : [dx, dy];
              if (distanciaAoSegmento(longe[0], longe[1], ax, ay, bx, by) < ISOLAMENTO
                || distanciaAoSegmento(mx, my, cx, cy, dx, dy) < ISOLAMENTO) ok = false;
            } else if (distanciaEntreSegmentos(ax, ay, bx, by, cx, cy, dx, dy) < ISOLAMENTO) ok = false;
            if (!ok) break;
          }
        }
      }
      if (ok) limpa[i] = 1;
    }
    return limpa;
  });
}

/* Raio em que duas pontas viram uma só ao encadear. O ponto de corte preso à grade e o pedaço curto demais para o teste
   de lado (perto de duas arestas quase na mesma reta, como a visão e a luz sobre a mesma parede) deixam pontas a
   centésimos de px uma da outra: juntas, o anel fecha. Bem menor que o px da saída. */
const RAIO_DA_PONTA = 1 / 16;
/* A distância em que uma aresta passa perto o bastante de um vértice para ser cortada nele (o pixel quente). Maior que o
   teste de lado (DELTA_LADO), menor que o RAIO_DA_PONTA. */
const RAIO_QUENTE = 3 / 64;
/* A folga com que uma aresta entra nos baldes vizinhos do caminho dela: bem maior que o pixel quente, para a conta em
   ponto flutuante da linha de baldes nunca deixar de fora um ponto a RAIO_QUENTE da aresta. */
const FOLGA_DO_BALDE = 1 / 8;
/* A distância mínima entre uma aresta ISOLADA e qualquer outra (cortarArestas). Maior que o pixel quente, que o raio da
   ponta do encadear e que o desvio do teste de lado: nada a essa distância corta, junta ou confunde a isolada. É a
   própria folga do balde, para a busca achar todo vizinho mais perto que isso. */
const ISOLAMENTO = FOLGA_DO_BALDE;

/**
 * Liga as arestas mantidas em anéis: cada uma sai de onde a anterior chegou. As pontas a menos de `RAIO_DA_PONTA` viram
 * uma, a aresta que encolhe a nada sai, a repetida no mesmo sentido fica uma, e ida e volta se anulam. Cadeia que não fecha é descartada
 * (e contada em `abertas`): fechá-la à força inventaria uma borda, e descartar só deixa de mostrar um fiapo.
 */
function encadear(mantidos, contagem = null) {
  // As pontas a menos de RAIO_DA_PONTA umas das outras viram uma, também em corrente (união e busca): um ponto a 0,04 px
  // de outro que está a 0,04 px de um terceiro junta os três. A raiz de cada grupo é sempre o menor índice dele, então o
  // resultado não depende da ordem em que os vizinhos são vistos.
  // `mantidos` é plano: ax, ay, bx, by por aresta.
  const escala = 1 / RAIO_DA_PONTA;
  const raio2 = RAIO_DA_PONTA * RAIO_DA_PONTA;
  const total = mantidos.length / 4;
  // O número de cada ponto pelas coordenadas exatas, e as células de lado RAIO_DA_PONTA (cada uma com a lista ligada dos
  // pontos dela). Dois pontos a até RAIO_DA_PONTA estão sempre em células vizinhas.
  const numero = criarTabelaDePontos(total * 2);
  const celulas = criarTabelaDePontos(total * 2);
  const seguinte = new Int32Array(total * 2);
  const px = new Float64Array(total * 2);
  const py = new Float64Array(total * 2);
  const pai = new Int32Array(total * 2);
  let n = 0;
  const raiz = (i) => {
    while (pai[i] !== i) { pai[i] = pai[pai[i]]; i = pai[i]; }
    return i;
  };
  const ponto = (x, y) => {
    const ja = numero.valor(x, y);
    if (ja >= 0) return ja;
    const i = n++;
    numero.gravar(x, y, i);
    px[i] = x;
    py[i] = y;
    pai[i] = i;
    const cx = Math.floor(x * escala);
    const cy = Math.floor(y * escala);
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        for (let j = celulas.valor(cx + a, cy + b); j >= 0; j = seguinte[j]) {
          const dx = px[j] - x;
          const dy = py[j] - y;
          if (dx * dx + dy * dy <= raio2) {
            const ri = raiz(i);
            const rj = raiz(j);
            if (ri !== rj) pai[Math.max(ri, rj)] = Math.min(ri, rj);
          }
        }
      }
    }
    seguinte[i] = celulas.valor(cx, cy);
    celulas.gravar(cx, cy, i);
    return i;
  };
  const ids = new Int32Array(total * 2);
  for (let e = 0; e < total; e++) {
    ids[e * 2] = ponto(mantidos[e * 4], mantidos[e * 4 + 1]);
    ids[e * 2 + 1] = ponto(mantidos[e * 4 + 2], mantidos[e * 4 + 3]);
  }
  const rep = new Int32Array(n);
  for (let i = 0; i < n; i++) rep[i] = raiz(i);
  // A aresta viva de cada par de pontas (a, b), ou -1.
  const ida = criarTabelaDePontos(total);
  const de = new Int32Array(total);
  const para = new Int32Array(total);
  const viva = new Uint8Array(total);
  let m = 0;
  for (let e = 0; e < total; e++) {
    const a = rep[ids[e * 2]];
    const b = rep[ids[e * 2 + 1]];
    if (a === b) continue;
    const contraria = ida.valor(b, a);
    if (contraria >= 0) { viva[contraria] = 0; ida.gravar(b, a, -1); continue; }
    // Duas arestas no mesmo sentido entre as mesmas pontas são sempre um fiapo mal resolvido (o meio delas teria de estar
    // dentro e fora ao mesmo tempo): fica uma.
    if (ida.valor(a, b) >= 0) continue;
    ida.gravar(a, b, m);
    de[m] = a;
    para[m] = b;
    viva[m] = 1;
    m += 1;
  }
  // As arestas que saem de cada ponta, na ordem delas.
  const inicioSaindo = new Int32Array(n + 1);
  for (let i = 0; i < m; i++) if (viva[i]) inicioSaindo[de[i] + 1] += 1;
  for (let p = 0; p < n; p++) inicioSaindo[p + 1] += inicioSaindo[p];
  const saindo = new Int32Array(inicioSaindo[n]);
  const posSaindo = inicioSaindo.slice(0, n);
  for (let i = 0; i < m; i++) if (viva[i]) saindo[posSaindo[de[i]]++] = i;
  const usada = new Uint8Array(m);
  const aneis = [];
  for (let inicio = 0; inicio < m; inicio++) {
    if (usada[inicio] || !viva[inicio]) continue;
    const anel = [];
    let i = inicio;
    let ultima = inicio;
    while (i >= 0 && !usada[i]) {
      usada[i] = 1;
      ultima = i;
      anel.push([px[de[i]], py[de[i]]]);
      const p = para[i];
      i = -1;
      for (let k = inicioSaindo[p]; k < inicioSaindo[p + 1]; k++) if (!usada[saindo[k]]) { i = saindo[k]; break; }
    }
    const fechou = para[ultima] === de[inicio];
    if (!fechou) { if (contagem) contagem.abertas += 1; continue; }
    const limpo = limparAnel(anel);
    if (limpo.length >= 3) aneis.push(limpo);
  }
  return aneis;
}

/* Tira os pontos repetidos (também na volta) e depois o do meio de três na mesma reta, seguindo em frente ou voltando
   (a ponta de área zero), até não sobrar nenhum. */
function limparAnel(anel) {
  let pts = [];
  for (const p of anel) {
    const u = pts[pts.length - 1];
    if (!u || u[0] !== p[0] || u[1] !== p[1]) pts.push(p);
  }
  while (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
  let mudou = true;
  while (mudou && pts.length >= 3) {
    mudou = false;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = out.length ? out[out.length - 1] : pts[pts.length - 1];
      const b = pts[i];
      const c = pts[(i + 1) % pts.length];
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) === 0) {
        mudou = true;
        continue;
      }
      out.push(b);
    }
    pts = out;
  }
  return pts.length >= 3 ? pts : [];
}

/** Os anéis em px inteiros (C-16): sem ponto repetido, sem três na mesma reta e sem anel de área desprezível. */
export function arredondarAneis(aneis) {
  const out = [];
  for (const anel of aneis ?? []) {
    const r = limparAnel(anel.map(([x, y]) => [Math.round(x) || 0, Math.round(y) || 0]));
    if (r.length >= 3 && areaDoAnel(r) >= 1) out.push(r);
  }
  return out;
}

/* ============================================================ */
/* CÉLULAS: A MEMÓRIA DE C-16                                    */
/* ============================================================ */

/** As células com o centro dentro dos anéis (par e ímpar), numa grade `cols x linhas` de lado `celula` a partir da origem. */
export function marcarCelulas(mapa, aneis, celula, cols, linhas) {
  const cortes = Array.from({ length: linhas }, () => []);
  for (const anel of aneis ?? []) {
    for (let i = 0; i < anel.length; i++) {
      const [ax, ay] = anel[i];
      const [bx, by] = anel[(i + 1) % anel.length];
      if (ay === by) continue;
      const baixo = Math.min(ay, by);
      const alto = Math.max(ay, by);
      const de = Math.max(0, Math.ceil(baixo / celula - 0.5));
      for (let l = de; l < linhas; l++) {
        const y = (l + 0.5) * celula;
        if (y >= alto) break;
        if (y < baixo) continue;
        cortes[l].push(ax + ((y - ay) * (bx - ax)) / (by - ay));
      }
    }
  }
  for (let l = 0; l < linhas; l++) {
    const xs = cortes[l].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const de = Math.max(0, Math.ceil(xs[i] / celula - 0.5));
      const ate = Math.min(cols - 1, Math.ceil(xs[i + 1] / celula - 0.5) - 1);
      for (let c = de; c <= ate; c++) mapa[l * cols + c] = 1;
    }
  }
  return mapa;
}

/** As células marcadas em faixas `[linha, colunaInicial, colunaFinal]`. */
export function faixasDoMapa(mapa, cols, linhas) {
  const out = [];
  for (let l = 0; l < linhas; l++) {
    let de = -1;
    for (let c = 0; c <= cols; c++) {
      const ligada = c < cols && mapa[l * cols + c] === 1;
      if (ligada && de < 0) de = c;
      else if (!ligada && de >= 0) { out.push([l, de, c - 1]); de = -1; }
    }
  }
  return out;
}

/* A memória anterior na grade de agora: célula nova marcada quando o centro dela cai numa célula velha marcada. */
function mapaDaMemoria(memoria, celula, cols, linhas) {
  const mapa = new Uint8Array(cols * linhas);
  const m = normalizarMemoria(memoria);
  if (!m) return mapa;
  if (m.celulaPx === celula) {
    for (const [l, de, ate] of m.faixas) {
      if (l >= linhas) continue;
      for (let c = de; c <= Math.min(ate, cols - 1); c++) mapa[l * cols + c] = 1;
    }
    return mapa;
  }
  const porLinha = new Map();
  for (const f of m.faixas) {
    const l = porLinha.get(f[0]);
    if (l) l.push(f);
    else porLinha.set(f[0], [f]);
  }
  for (let l = 0; l < linhas; l++) {
    const velhaLinha = Math.floor(((l + 0.5) * celula) / m.celulaPx);
    const faixas = porLinha.get(velhaLinha);
    if (!faixas) continue;
    for (let c = 0; c < cols; c++) {
      const velhaColuna = Math.floor(((c + 0.5) * celula) / m.celulaPx);
      if (faixas.some(([, de, ate]) => velhaColuna >= de && velhaColuna <= ate)) mapa[l * cols + c] = 1;
    }
  }
  return mapa;
}

/** A célula da memória da cena (px inteiros, nunca tão pequena que a grade passe de 4 milhões de células). */
export function celulaDaMemoria(cena, caixa) {
  const base = Math.max(1, Math.round(celulaDe(cena)));
  if (!caixa) return base;
  const area = Math.max(1, caixa.x1) * Math.max(1, caixa.y1);
  return Math.max(base, Math.ceil(Math.sqrt(area / CELULAS_MAX)));
}

/* ============================================================ */
/* LUZ (DR-11)                                                   */
/* ============================================================ */

// Cada anel de luz feito ganha um número: a união das luzes fixas se reconhece pelos anéis de que foi feita.
let serieDasLuzes = 0;

const tokenDaLuz = (luz, tokens) => (luz?.presaA ? (tokens ?? []).find((t) => t?.id === luz.presaA) ?? null : null);

/**
 * As luzes acesas do piso, cada uma com a origem (a do token, quando presa a um) e a área que ela alcança: até o raio de
 * penumbra, cortada pelas paredes que bloqueiam luz quando `bloqueadaPorParede`. Luz presa a token ausente não acende.
 * `memo` (um Map do cache, preso ao índice de luz `indiceDeLuz`) guarda o anel de cada luz pela origem e pelo raio: só a
 * luz que andou é refeita, e uma parede ou porta que muda o índice leva a um memo novo. Cada luz sai com a `chave` desse
 * memo e o `teste` de pertinência do anel. `contagem` (do cache) soma as luzes refeitas.
 */
export function luzesDoPiso(piso, { tokens = [], indiceDeLuz, pxPorMetro, memo = null, contagem = null }) {
  const out = [];
  const usadas = new Set();
  for (const luz of piso?.luzes ?? []) {
    if (!luz?.ligada || luz.escondida || !(luz.intensidade > 0) || !(luz.raioPenumbraM > 0)) continue;
    const origem = posicaoDaLuz(luz, tokenDaLuz(luz, tokens));
    if (!origem || !ehNumero(origem[0]) || !ehNumero(origem[1])) continue;
    const penumbra = luz.raioPenumbraM * pxPorMetro;
    const claro = Math.min(penumbra, Math.max(0, luz.raioClaroM) * pxPorMetro);
    const bloqueada = luz.bloqueadaPorParede !== false && !!indiceDeLuz;
    const chave = `${luz.id}|${origem[0]}|${origem[1]}|${penumbra}|${bloqueada}`;
    usadas.add(chave);
    let guardada = memo?.get(chave);
    if (!guardada) {
      const anel = bloqueada ? poligonoDeVisao(indiceDeLuz, origem, penumbra) : anelDoCirculo(origem[0], origem[1], penumbra);
      const teste = anel.length >= 3 ? criarTesteDeAneis([anel]) : () => false;
      guardada = { aneis: [anel], teste, forma: prepararForma([anel], teste), redondo: null, serie: ++serieDasLuzes };
      memo?.set(chave, guardada);
      if (contagem) contagem.luzes++;
    }
    if (guardada.aneis[0].length >= 3) out.push({ luz, chave, origem, claro, penumbra, aneis: guardada.aneis, teste: guardada.teste, guardada });
  }
  if (memo) for (const k of memo.keys()) if (!usadas.has(k)) memo.delete(k);
  return out;
}

const NIVEIS = [NIVEL_DE_LUZ.ILUMINADO, NIVEL_DE_LUZ.LEVE, NIVEL_DE_LUZ.TOTAL];
const NIVEL_DO_AMBIENTE = Object.freeze({ plena: NIVEL_DE_LUZ.ILUMINADO, penumbra: NIVEL_DE_LUZ.LEVE, escuridao: NIVEL_DE_LUZ.TOTAL });

/** A região Escuridão (C-05) que contém o ponto. */
const naEscuridao = (piso, x, y) => (piso?.regioes ?? [])
  .some((r) => r?.comportamento === "escuridao" && pontoNosAneis(x, y, [anelDaForma(r.forma)]));

/**
 * A luz num ponto (DR-11), sem o observador: Iluminado, Leve ou Total. A luz que bate no ponto vale o raio dela (claro
 * ou penumbra) e nunca escurece o ambiente. Região Escuridão é Total.
 */
export function nivelDeLuz({ cena, piso, ponto, luzes }) {
  const [x, y] = ponto;
  if (naEscuridao(piso, x, y)) return NIVEL_DE_LUZ.TOTAL;
  let nivel = NIVEIS.indexOf(NIVEL_DO_AMBIENTE[cena?.ambiente?.luz] ?? NIVEL_DE_LUZ.ILUMINADO);
  for (const l of luzes ?? []) {
    const d = Math.hypot(x - l.origem[0], y - l.origem[1]);
    if (d > l.penumbra || !(l.teste ? l.teste(x, y) : pontoNosAneis(x, y, l.aneis))) continue;
    nivel = Math.min(nivel, d <= l.claro ? 0 : 1);
    if (nivel === 0) break;
  }
  return NIVEIS[nivel];
}

/**
 * A luz num ponto para um observador: Visão no Escuro desce um nível no alcance, e Percepção às Cegas percebe tudo no
 * alcance (vale como Iluminado). Os dois pedem linha de visão (o ponto dentro do polígono do observador).
 */
export function nivelParaObservador({ cena, piso, ponto, luzes, observador, poligono, pxPorMetro }) {
  const base = nivelDeLuz({ cena, piso, ponto, luzes });
  const s = observador?.sentidos ?? {};
  const d = Math.hypot(ponto[0] - observador.x, ponto[1] - observador.y) / pxPorMetro;
  const ve = !poligono || pontoNosAneis(ponto[0], ponto[1], [poligono]);
  if (ve && ehNumero(s.percepcaoAsCegas) && s.percepcaoAsCegas > 0 && d <= s.percepcaoAsCegas) return NIVEL_DE_LUZ.ILUMINADO;
  if (ve && ehNumero(s.visaoNoEscuro) && s.visaoNoEscuro > 0 && d <= s.visaoNoEscuro) return NIVEIS[Math.max(0, NIVEIS.indexOf(base) - 1)];
  return base;
}

/* ============================================================ */
/* A VISTA: R, V, A E M                                          */
/* ============================================================ */

/** Os observadores válidos: `{ id, x, y, sentidos: { visaoNoEscuro, percepcaoAsCegas } }`, sentidos em metros (C-08). */
function observadoresDe(lista) {
  const out = [];
  for (const o of Array.isArray(lista) ? lista : []) {
    if (!ehObjeto(o) || !ehNumero(o.x) || !ehNumero(o.y)) continue;
    const s = ehObjeto(o.sentidos) ? o.sentidos : {};
    const metros = (v) => (ehNumero(v) && v > 0 ? v : null);
    out.push({ id: typeof o.id === "string" ? o.id : null, x: o.x, y: o.y, sentidos: { visaoNoEscuro: metros(s.visaoNoEscuro), percepcaoAsCegas: metros(s.percepcaoAsCegas) } });
  }
  return out;
}

/* Igualdade exata de dados simples (números, textos, listas e objetos). -0 e 0 contam como diferentes: na dúvida o cache
   refaz, nunca reaproveita. */
function mesmoDado(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const lista = Array.isArray(a);
  if (lista !== Array.isArray(b)) return false;
  if (lista) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) if (!mesmoDado(a[i], b[i])) return false;
    return true;
  }
  const chaves = Object.keys(a);
  if (chaves.length !== Object.keys(b).length) return false;
  for (const k of chaves) if (!Object.prototype.hasOwnProperty.call(b, k) || !mesmoDado(a[k], b[k])) return false;
  return true;
}

function mesmosNumeros(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

// Quantos estados de índice (por canal) e de névoa o cache guarda: abrir e fechar a mesma porta volta a um estado guardado.
const ESTADOS_GUARDADOS = 4;

/**
 * O cache de um aparelho (ou do Worker), por PARTE da cena, para que uma edição refaça só o que depende dela:
 * - a caixa do piso, pelo objeto do piso e pelo tamanho declarado da cena (os mapas e as pontas vêm no piso);
 * - cada índice (visão e luz), pela lista exata dos segmentos que bloqueiam o canal e pela caixa;
 * - o anel de cada luz e a união das luzes fixas, presos ao índice de LUZ: parede ou porta que muda esse índice leva a
 *   luzes novas, e a união se reconhece pelos anéis de que foi feita;
 * - o R da névoa, pelo conteúdo da névoa e pela caixa.
 * O piso que chega noutra cópia (a cena que atravessa o postMessage) é comparado uma vez, no primeiro olhar depois da
 * atualização, e os olhares seguintes acham tudo pelo objeto. Os estados ficam numa lista curta, a mais recente primeiro.
 * `contagem` soma o que foi refeito, para a bancada e os asserts.
 */
export function criarCacheDeIndices() {
  const porPiso = new WeakMap();
  const porNevoa = new WeakMap();
  const indicesGuardados = { visao: [], luz: [] };
  const nevoasGuardadas = [];
  const contagem = { caixa: 0, visao: 0, luz: 0, luzes: 0, uniao: 0, nevoa: 0 };
  const chaveDa = (caixa) => `${caixa.x0},${caixa.y0},${caixa.x1},${caixa.y1}`;
  const guardar = (lista, i, item) => {
    if (i > 0) lista.splice(i, 1);
    if (i !== 0) lista.unshift(item);
    if (lista.length > ESTADOS_GUARDADOS) lista.length = ESTADOS_GUARDADOS;
    return item;
  };
  const doPiso = (cena, piso) => {
    const g = porPiso.get(piso);
    if (g && g.largura === cena?.largura && g.altura === cena?.altura) return g;
    contagem.caixa++;
    const novo = { largura: cena?.largura, altura: cena?.altura, caixa: caixaDoPiso(cena, piso), indices: null };
    porPiso.set(piso, novo);
    return novo;
  };
  const indiceDoCanal = (canal, piso, caixa, k) => {
    const segmentos = segmentosDoCanal(piso, canal);
    const lista = indicesGuardados[canal];
    const i = lista.findIndex((e) => e.k === k && mesmosNumeros(e.segmentos, segmentos));
    if (i >= 0) return guardar(lista, i, lista[i]);
    contagem[canal]++;
    return guardar(lista, -1, { k, segmentos, indice: indiceDosSegmentos(segmentos, caixa, canal), luzes: new Map(), uniao: null });
  };
  return {
    contagem,
    caixa: (cena, piso) => doPiso(cena, piso).caixa,
    /** `{ visao, luz, luzes, daLuz }`: os dois índices, o memo das luzes e o estado do índice de luz (onde mora a união). */
    indices(cena, piso, caixa) {
      const g = doPiso(cena, piso);
      const k = chaveDa(caixa);
      if (g.indices?.k === k) return g.indices;
      const visao = indiceDoCanal("visao", piso, caixa, k);
      const luz = indiceDoCanal("luz", piso, caixa, k);
      g.indices = { k, visao: visao.indice, luz: luz.indice, luzes: luz.luzes, daLuz: luz };
      return g.indices;
    },
    revelado(nevoa, caixa, calcular) {
      const k = chaveDa(caixa);
      const guardado = porNevoa.get(nevoa);
      if (guardado?.k === k) return guardado.aneis;
      const i = nevoasGuardadas.findIndex((e) => e.k === k && mesmoDado(e.nevoa, nevoa));
      if (i >= 0) {
        porNevoa.set(nevoa, nevoasGuardadas[i]);
        return guardar(nevoasGuardadas, i, nevoasGuardadas[i]).aneis;
      }
      contagem.nevoa++;
      const item = { k, nevoa, aneis: calcular() };
      porNevoa.set(nevoa, item);
      return guardar(nevoasGuardadas, -1, item).aneis;
    },
  };
}

/**
 * R, os anéis que a névoa manual do piso revela: os passos na ordem, cada Revelar acende e cada Cobrir apaga o que a
 * forma dele cobre, dentro da caixa. Névoa desligada volta null (a cena inteira). Sem nenhum Revelar, volta vazio.
 */
export function aneisRevelados(piso, caixa, cache = null) {
  if (!piso?.nevoa?.ligada || !caixa) return null;
  const calcular = () => {
    const passos = (piso.nevoa.passos ?? []).filter((p) => anelDaForma(p?.forma).length >= 3);
    if (!passos.some((p) => p.modo === "revelar")) return [];
    const conjuntos = [[anelDaCaixa(caixa)], ...passos.map((p) => [anelDaForma(p.forma)])];
    const regra = (d) => {
      if (!d(0)) return false;
      // O último passo que cobre o ponto decide: anda de trás para frente e para no primeiro.
      for (let k = passos.length - 1; k >= 0; k--) if (d(k + 1)) return passos[k].modo === "revelar";
      return false;
    };
    return prepararArranjo(conjuntos).classificar(regra);
  };
  return cache ? cache.revelado(piso.nevoa, caixa, calcular) : calcular();
}

/**
 * Monta os conjuntos e as regras de um olhar. `regraA` é A, `regraR` é R, e `regraDe(i)` é R ∩ V do observador i, para
 * Revelar ao Ser Visto. Entra só a luz e a região Escuridão que tocam o polígono de algum observador: as outras não mudam
 * A. Exportada para a projeção (T-54) e para os asserts.
 */
export function montarOlhar(entrada, cache = null) {
  const { cena, pisoId = null, tokens = [], visaoDinamica = true, visaoNoEscuroEmEscuridaoMagica = false } = entrada ?? {};
  const piso = pisoDe(cena, pisoId);
  const meuCache = cache ?? criarCacheDeIndices();
  const caixa = piso ? meuCache.caixa(cena, piso) : null;
  if (!piso || !caixa) return null;
  const pxPorMetro = pxPorMetroDa(cena);
  const indices = meuCache.indices(cena, piso, caixa);
  const revelados = aneisRevelados(piso, caixa, meuCache);
  // Névoa ligada sem nada revelado: ninguém vê nada, e nada mais precisa ser calculado.
  const nadaRevelado = revelados?.length === 0;
  const ambienteClaro = cena?.ambiente?.luz !== "escuridao";
  const regioesEscuras = (piso.regioes ?? []).filter((r) => r?.comportamento === "escuridao");
  const precisaSentidos = visaoDinamica && (!ambienteClaro || regioesEscuras.length > 0);
  const luzes = nadaRevelado ? [] : luzesDoPiso(piso, { tokens, indiceDeLuz: indices.luz, pxPorMetro, memo: indices.luzes, contagem: meuCache.contagem });

  const conjuntos = [];
  const somar = (aneis) => conjuntos.push(aneis) - 1;
  const iCaixa = somar([anelDaCaixa(caixa)]);
  const iR = revelados ? somar(revelados) : -1;
  const observadores = observadoresDe(entrada?.observadores).map((o) => {
    const poligono = visaoDinamica && !nadaRevelado
      ? (observadorSobreParede(indices.visao, o.x, o.y) ? [] : poligonoDeVisao(indices.visao, [o.x, o.y]))
      : null;
    const disco = (m) => (precisaSentidos && m ? somar([anelDoCirculo(o.x, o.y, m * pxPorMetro)]) : -1);
    return { ...o, poligono, iP: poligono ? somar([poligono]) : iCaixa, iDV: disco(o.sentidos.visaoNoEscuro), iPC: disco(o.sentidos.percepcaoAsCegas) };
  });
  // Cada fonte concede apenas a sua área de iluminação, recortada também pelo canal de visão.
  const fontes = visaoDinamica ? luzes.filter((l) => l.luz.visaoCompartilhada === true).map((l) => {
    const [x, y] = l.origem;
    const anel = observadorSobreParede(indices.visao, x, y) ? [] : poligonoDeVisao(indices.visao, l.origem, l.penumbra);
    return { iLuz: somar(l.aneis), iVisao: somar([anel]) };
  }) : [];
  const testes = observadores.map((o) => (o.poligono?.length ? criarTesteDeAneis([o.poligono]) : null));
  const formas = observadores.map((o, i) => (testes[i] ? prepararForma([o.poligono], testes[i]) : null));
  const tocaAlguem = (forma) => observadores.some((o, i) => o.poligono?.length && formasSeTocam(forma, formas[i]));
  const iLuzes = [];
  let estatico = null;
  if (visaoDinamica && !ambienteClaro) {
    // A luz fixa vai unida num conjunto só, guardado com o índice de luz: o arranjo de cada olhar não refaz os cruzamentos
    // de uma luz com a outra. A união se reconhece pelos anéis de que foi feita (o número de cada anel guardado), então
    // a luz que andou, apagou ou foi refeita por uma parede nova a refaz. A luz presa a token anda com ele e entra sozinha.
    const fixas = luzes.filter((l) => !l.luz.presaA);
    const chave = fixas.map((l) => l.guardada.serie).join(",");
    const daLuz = indices.daLuz;
    if (daLuz.uniao?.chave !== chave) {
      if (meuCache.contagem) meuCache.contagem.uniao++;
      const n = fixas.length;
      const aneis = n ? prepararArranjo(fixas.map((l) => l.aneis)).classificar((d) => {
        for (let k = 0; k < n; k++) if (d(k)) return true;
        return false;
      }) : [];
      const limpas = limpezaDosAneis(aneis);
      daLuz.uniao = { chave, aneis: aneis.map((anel, r) => ({ anel, limpa: limpas[r], forma: prepararForma([anel], criarTesteDeAneis([anel])) })) };
    }
    // Cada anel da união vale sozinho: o buraco fica dentro do anel de fora, então quem toca o buraco toca o de fora.
    const perto = daLuz.uniao.aneis.filter((u) => tocaAlguem(u.forma));
    if (perto.length) {
      iLuzes.push(somar(perto.map((u) => u.anel)));
      estatico = { k: iLuzes[0], limpas: perto.map((u) => u.limpa), prontos: perto.map((u) => (u.pronto ??= anelPronto(u.anel))) };
    }
    for (const l of luzes) if (l.luz.presaA && tocaAlguem(l.guardada.forma)) iLuzes.push(somar(l.aneis));
  }
  const iEscuras = !visaoDinamica ? [] : regioesEscuras
    .map((r) => [anelDaForma(r.forma)])
    .filter((aneis) => aneis[0].length >= 3 && (fontes.length || tocaAlguem(prepararForma(aneis))))
    .map(somar);

  const revelado = (d) => d(iCaixa) && (iR < 0 || d(iR));
  const veFonte = (d) => fontes.some((f) => d(f.iLuz) && d(f.iVisao)) && !iEscuras.some((i) => d(i));
  const ve = (o, d) => {
    if (!d(o.iP)) return false;
    if (o.iPC >= 0 && d(o.iPC)) return true;
    const magica = iEscuras.some((i) => d(i));
    if (o.iDV >= 0 && d(o.iDV) && (!magica || visaoNoEscuroEmEscuridaoMagica)) return true;
    return !magica && (ambienteClaro || iLuzes.some((i) => d(i)));
  };
  const visto = (d) => (visaoDinamica ? observadores.some((o) => ve(o, d)) || veFonte(d) : d(iCaixa));
  return {
    cena, piso, caixa, pxPorMetro, luzes, observadores, conjuntos, visaoDinamica, revelados, estatico,
    simples: !fontes.length && iLuzes.length === 0 && iEscuras.length === 0 && ambienteClaro && !revelados
      && (!visaoDinamica || (observadores.length <= 1 && observadores.every((o) => o.iDV < 0 && o.iPC < 0))),
    regraR: revelado,
    regraV: visto,
    // O polígono de quem olha decide primeiro: fora dele nenhum outro teste é preciso. As regras são puras, então a ordem
    // muda só o trabalho.
    regraA: (d) => visto(d) && revelado(d),
    regraDe: (i) => (d) => (visaoDinamica ? ve(observadores[i], d) || veFonte(d) : d(iCaixa)) && revelado(d),
  };
}

/* Cada anel de luz que toca A vai ao desenhista no formato de T-11 (telas/desenho-comum.js). */
function luzesParaODesenho(luzes, area) {
  if (!area.length) return [];
  const testeDaArea = criarTesteDeAneis(area);
  const formaDaArea = prepararForma(area, testeDaArea);
  const out = [];
  for (const l of luzes) {
    if (!testeDaArea(l.origem[0], l.origem[1]) && !formasSeTocam(l.guardada.forma, formaDaArea, true)) continue;
    // O anel arredondado de cada luz fica guardado com ela: só a luz que andou é refeita.
    l.guardada.redondo ??= arredondarAneis(l.aneis);
    out.push({
      id: l.luz.id,
      x: l.origem[0],
      y: l.origem[1],
      claro: l.claro,
      penumbra: l.penumbra,
      cor: l.luz.cor,
      intensidade: l.luz.intensidade,
      poligono: l.guardada.redondo,
    });
  }
  return out;
}

/** O teste de pertinência de uma lista de anéis (par e ímpar), com as arestas em faixas: para perguntar muitas vezes. */
export function criarTesteDeAneis(aneis) {
  const arestas = [];
  for (const anel of aneis ?? []) {
    for (let i = 0; i < anel.length; i++) {
      const a = anel[i];
      const b = anel[(i + 1) % anel.length];
      arestas.push(a[0], a[1], b[0], b[1]);
    }
  }
  return criarTesteDoConjunto(arestas);
}

/**
 * Os anéis `a` e `b` (par e ímpar) se tocam? Um vértice de um dentro do outro, ou duas arestas que se cruzam. As caixas
 * cortam o trabalho: só o vértice e a aresta que caem na caixa do outro são testados. `testeDeB` é o de
 * `criarTesteDeAneis(b)`, quando quem chama já o tem, e `testeDeA` o mesmo para `a`.
 */
export function aneisSeTocam(a, b, testeDeB = null, testeDeA = null, caixaDeB = null) {
  if (!a?.length || !b?.length) return false;
  const fb = prepararForma(b, testeDeB);
  if (caixaDeB) fb.caixa = caixaDeB;
  return formasSeTocam(prepararForma(a, testeDeA), fb);
}

/* Uma lista de anéis pronta para muitas perguntas de contato: a caixa de cada anel e a de todos. `teste` é o de
   `criarTesteDeAneis`, quando quem chama já o tem. Sem ele, o contato usa `pontoNosAneis`, como antes. */
function prepararForma(aneis, teste = null) {
  const caixas = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const anel of aneis) {
    const c = caixaDoAnel(anel);
    caixas.push(c);
    if (!c) continue;
    if (c.x0 < x0) x0 = c.x0;
    if (c.y0 < y0) y0 = c.y0;
    if (c.x1 > x1) x1 = c.x1;
    if (c.y1 > y1) y1 = c.y1;
  }
  return { aneis, caixas, caixa: x1 >= x0 ? { x0, y0, x1, y1 } : null, teste, blocos: null };
}

/* O anel longo em blocos de vértices seguidos, cada um com a caixa dos seus vértices e do primeiro do bloco seguinte
   (a caixa cobre as arestas do bloco). Feitos uma vez por forma, na primeira pergunta. */
const VERTICES_POR_BLOCO = 16;
function blocosDoAnel(forma, r) {
  forma.blocos ??= [];
  let blocos = forma.blocos[r];
  if (blocos) return blocos;
  const anel = forma.aneis[r];
  blocos = [];
  for (let i0 = 0; i0 < anel.length; i0 += VERTICES_POR_BLOCO) {
    const i1 = Math.min(anel.length, i0 + VERTICES_POR_BLOCO);
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = i0; i <= i1; i++) {
      const [x, y] = anel[i % anel.length];
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
    blocos.push(i0, i1, x0, y0, x1, y1);
  }
  forma.blocos[r] = blocos;
  return blocos;
}

/* Os vértices e as arestas do anel r que podem cair na caixa c, por blocos quando o anel é longo. */
function trechosNaCaixa(forma, r, c) {
  const anel = forma.aneis[r];
  if (anel.length <= 2 * VERTICES_POR_BLOCO) return [0, anel.length];
  const blocos = blocosDoAnel(forma, r);
  const out = [];
  for (let k = 0; k < blocos.length; k += 6) {
    if (blocos[k + 4] < c.x0 || c.x1 < blocos[k + 2] || blocos[k + 5] < c.y0 || c.y1 < blocos[k + 3]) continue;
    if (out.length && out[out.length - 1] === blocos[k]) out[out.length - 1] = blocos[k + 1];
    else out.push(blocos[k], blocos[k + 1]);
  }
  return out;
}

const caixasSeTocam = (a, b) => !(a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0);

/* O mesmo que `aneisSeTocam`, com as formas prontas. O anel cuja caixa não toca a caixa do outro não tem vértice nem
   aresta nela, então pulá-lo não muda a resposta. */
// Para perceber luz é preciso área comum. Nas bordas o teste par e ímpar usa o mesmo
// lado semiaberto nos dois polígonos. Um vértice só conta se pertencer aos dois.
function formasSeTocam(fa, fb, exigirArea = false) {
  const { aneis: a } = fa;
  const { aneis: b } = fb;
  if (!a?.length || !b?.length) return false;
  const ca = fa.caixa;
  const cb = fb.caixa;
  if (!ca || !cb || !caixasSeTocam(ca, cb)) return false;
  const verticeDentro = (fx, c, em) => {
    for (let r = 0; r < fx.aneis.length; r++) {
      if (!fx.caixas[r] || !caixasSeTocam(fx.caixas[r], c)) continue;
      const anel = fx.aneis[r];
      const trechos = trechosNaCaixa(fx, r, c);
      for (let t = 0; t < trechos.length; t += 2) {
        for (let i = trechos[t]; i < trechos[t + 1]; i++) {
          const x = anel[i][0];
          const y = anel[i][1];
          if (x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1 && em(x, y) && (!exigirArea || fx.teste(x, y))) return true;
        }
      }
    }
    return false;
  };
  if (verticeDentro(fa, cb, fb.teste ?? ((x, y) => pontoNosAneis(x, y, b)))) return true;
  if (verticeDentro(fb, ca, fa.teste ?? ((x, y) => pontoNosAneis(x, y, a)))) return true;
  const arestasNa = (fx, c) => {
    const out = [];
    for (let r = 0; r < fx.aneis.length; r++) {
      if (!fx.caixas[r] || !caixasSeTocam(fx.caixas[r], c)) continue;
      const anel = fx.aneis[r];
      const trechos = trechosNaCaixa(fx, r, c);
      for (let t = 0; t < trechos.length; t += 2) {
        for (let i = trechos[t]; i < trechos[t + 1]; i++) {
          const p = anel[i];
          const p2 = anel[(i + 1) % anel.length];
          if (Math.max(p[0], p2[0]) >= c.x0 && Math.min(p[0], p2[0]) <= c.x1 && Math.max(p[1], p2[1]) >= c.y0 && Math.min(p[1], p2[1]) <= c.y1) out.push(p, p2);
        }
      }
    }
    return out;
  };
  const ea = arestasNa(fa, cb);
  if (!ea.length) return false;
  const eb = arestasNa(fb, ca);
  for (let i = 0; i < ea.length; i += 2) for (let j = 0; j < eb.length; j += 2) if (segmentosSeCruzam(ea[i], ea[i + 1], eb[j], eb[j + 1], exigirArea)) return true;
  return false;
}

function caixaDoAnel(anel) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (let i = 0; i < anel.length; i++) { const x = anel[i][0]; const y = anel[i][1]; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
  return x1 >= x0 ? { x0, y0, x1, y1 } : null;
}

function segmentosSeCruzam(a, b, c, d, estrito) {
  const o = (p, q2, r) => Math.sign((q2[0] - p[0]) * (r[1] - p[1]) - (q2[1] - p[1]) * (r[0] - p[0]));
  const o1 = o(a, b, c);
  const o2 = o(a, b, d);
  const o3 = o(c, d, a);
  const o4 = o(c, d, b);
  if (estrito) return o1 * o2 < 0 && o3 * o4 < 0;
  return o1 !== o2 && o3 !== o4;
}

/** A pegada de um token (um quadrado de `lado` células, centrado em `x`, `y`) toca os anéis? */
export function pegadaToca(token, celula, aneis, teste = null, caixa = null) {
  return aneisSeTocam(quadradoDaPegada(token, celula), aneis, teste, null, caixa);
}

// Recuo de 1 px, como na linha de visão. Só encostar na parede não revela o token.
export function meiaPegadaVisivel({ lado }, celula) {
  const meio = ((lado > 0 ? lado : 1) * celula) / 2;
  return meio - Math.min(1, meio / 2);
}

function quadradoDaPegada(token, celula) {
  const { x, y } = token;
  const meio = meiaPegadaVisivel(token, celula);
  return [[[x - meio, y - meio], [x + meio, y - meio], [x + meio, y + meio], [x - meio, y + meio]]];
}

/**
 * A vista de um olhar numa cena e num piso: `{ versaoAlgoritmo, area: { poligono, luzes, visaoNoEscuro }, memoria,
 * revelado }`, na forma que `desenharVisao` (C-21) lê, com a memória de C-16. `entrada`:
 *   cena, pisoId          a cena de C-02 e o piso (sem piso, o primeiro)
 *   observadores          `[{ id, x, y, sentidos }]` em px da cena (os tokens que o olhar usa naquele piso)
 *   tokens                `[{ id, x, y }]` para a luz presa a token (C-04)
 *   memoriaAnterior       a memória de C-16, ou null
 *   visaoDinamica         false: V é a cena inteira (padrão true)
 * `cache` (de `criarCacheDeIndices`) poupa refazer índices, luzes e névoa quando só os tokens andaram.
 */
export function calcularVista(entrada, cache = null) {
  const olhar = montarOlhar(entrada, cache);
  if (!olhar) {
    return { versaoAlgoritmo: VERSAO_ALGORITMO_VISAO, area: null, memoria: normalizarMemoria(entrada?.memoriaAnterior), revelado: [] };
  }
  const { cena, caixa, luzes, observadores, conjuntos, regraA, pxPorMetro, visaoDinamica, revelados } = olhar;
  let aneisA;
  let arranjo = null;
  if (revelados && !revelados.length) aneisA = []; // névoa ligada sem nada revelado
  else if (olhar.simples) {
    // O caso comum vai direto, sem o arranjo: um token com luz, ou a visão dinâmica desligada.
    const poligono = observadores[0]?.poligono;
    aneisA = !visaoDinamica ? [anelDaCaixa(caixa)] : poligono?.length ? [poligono] : [];
  } else {
    arranjo = prepararArranjo(conjuntos, olhar.estatico);
    aneisA = arranjo.classificar(regraA);
  }
  // `entrada.candidatos` pede também quem os observadores veem, no mesmo arranjo (o ciclo do projetor faz os dois).
  const vistos = Array.isArray(entrada?.candidatos)
    ? vistosNoOlhar(olhar, entrada.candidatos, observadores.length === 1 ? [aneisA] : null, arranjo)
    : undefined;

  const celula = celulaDaMemoria(cena, caixa);
  const cols = Math.max(1, Math.ceil(Math.max(0, caixa.x1) / celula));
  const linhas = Math.max(1, Math.ceil(Math.max(0, caixa.y1) / celula));
  const mapa = mapaDaMemoria(entrada?.memoriaAnterior, celula, cols, linhas);
  marcarCelulas(mapa, aneisA, celula, cols, linhas);
  if (revelados) {
    const r = marcarCelulas(new Uint8Array(cols * linhas), revelados, celula, cols, linhas);
    for (let i = 0; i < mapa.length; i++) if (!r[i]) mapa[i] = 0;
  }
  const memoria = { celulaPx: celula, faixas: faixasDoMapa(mapa, cols, linhas) };

  const poligono = arredondarAneis(aneisA);
  const visaoNoEscuro = visaoDinamica ? observadores
    .filter((o) => o.sentidos.visaoNoEscuro)
    .map((o) => ({ x: o.x, y: o.y, raio: o.sentidos.visaoNoEscuro * pxPorMetro })) : [];
  return {
    versaoAlgoritmo: VERSAO_ALGORITMO_VISAO,
    area: { poligono, luzes: luzesParaODesenho(luzes, aneisA), visaoNoEscuro },
    memoria,
    revelado: revelados ? arredondarAneis(revelados) : [arredondarAneis([anelDaCaixa(caixa)])[0]],
    ...(vistos ? { vistos } : {}),
  };
}

/**
 * Revelar ao Ser Visto (D-08): dos `candidatos` (`[{ id, x, y, lado }]`, as criaturas Ocultas com o item ligado), os
 * que têm a pegada em R ∩ V de algum observador. Volta `[{ combatenteId, vistoPor: [id do observador] }]`.
 */
export function vistosPor(entrada, candidatos, cache = null) {
  const olhar = montarOlhar(entrada, cache);
  if (!olhar) return [];
  return vistosNoOlhar(olhar, candidatos);
}

/* Quem os observadores do olhar veem. `areasProntas` (a área de cada observador) e `arranjo` poupam refazer a conta. Com
   um observador só, a área dele é a própria A. */
function vistosNoOlhar(olhar, candidatos, areasProntas = null, arranjoPronto = null) {
  if (!olhar.observadores.length || !Array.isArray(candidatos) || !candidatos.length) return [];
  let areas = areasProntas;
  if (!areas) {
    const arranjo = arranjoPronto ?? prepararArranjo(olhar.conjuntos, olhar.estatico);
    areas = olhar.observadores.map((_, i) => arranjo.classificar(olhar.regraDe(i)));
  }
  const celula = celulaDe(olhar.cena);
  const formas = areas.map((aneis) => prepararForma(aneis, criarTesteDeAneis(aneis)));
  const out = [];
  for (const c of candidatos) {
    if (!ehObjeto(c) || typeof c.id !== "string" || !ehNumero(c.x) || !ehNumero(c.y)) continue;
    const meio = meiaPegadaVisivel(c, celula);
    let quadrado = null;
    const vistoPor = olhar.observadores.filter((o, i) => {
      const cb = formas[i].caixa;
      if (!o.id || !cb) return false;
      // A pegada fora da caixa da área não toca nada nela.
      if (c.x + meio < cb.x0 || cb.x1 < c.x - meio || c.y + meio < cb.y0 || cb.y1 < c.y - meio) return false;
      quadrado ??= prepararForma(quadradoDaPegada(c, celula));
      return formasSeTocam(quadrado, formas[i]);
    }).map((o) => o.id);
    if (vistoPor.length) out.push({ combatenteId: c.id, vistoPor });
  }
  return out;
}

/**
 * Sentido Sísmico: a posição de quem se move (`seMoveu`) na mesma superfície (a mesma elevação), no alcance de algum
 * observador, sem desenhar o token. Sentido nulo não marca nada (DR-15).
 */
export function marcasSismicas({ cena, observadores, tokens }) {
  const pxPorMetro = pxPorMetroDa(cena);
  const out = [];
  for (const t of Array.isArray(tokens) ? tokens : []) {
    if (!t?.seMoveu || !ehNumero(t.x) || !ehNumero(t.y)) continue;
    const sente = (observadores ?? []).some((o) => {
      const alcance = o?.sentidos?.sentidoSismico;
      return ehNumero(alcance) && alcance > 0 && (o.elevacao ?? 0) === (t.elevacao ?? 0) && o.id !== t.id
        && Math.hypot(t.x - o.x, t.y - o.y) <= alcance * pxPorMetro;
    });
    if (sente) out.push({ combatenteId: t.id, x: t.x, y: t.y });
  }
  return out;
}

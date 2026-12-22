/* VTT dos Encontros, a grade e a medição.
   Tarefa T-12, 2026-12-09. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 1.7 (DR-01 e DR-09) e 3.2.

   FOLHA, zero imports. As listas de modos e de tipos de grade são cópia de `contrato-chave.js` (DIAGONAL) e de
   `contrato-cena.js` (TIPO_GRADE), e o assert confere as duas.

   O LIVRO. A p.293 fixa o quadrado em 1,5 m e não diz nada sobre a diagonal (DR-01). A mesa escolhe entre três modos:
   Chebyshev (a diagonal custa um quadrado, padrão), Alternada (a primeira diagonal custa 1, a segunda 2, e assim por
   diante, contadas ao longo do caminho inteiro, também entre pontos de passagem) e Euclidiana (a distância reta).
   Três quadrados na diagonal dão 4,5 m, 6 m e 6,36 m.

   O QUE ESTE ARQUIVO MEDE. Distância e custo em células e em metros, sobre pontos em CÉLULAS ou em PIXELS da cena. A
   Quadrada usa o modo diagonal da mesa. A Hexagonal (Colunas e Linhas) não tem diagonal: todo vizinho está a uma
   célula, e a distância é a de cubo (o maior de |dq|, |dr| e |dq+dr|). Na Livre não há quadrado: a medida é a reta,
   em células de `celulaPx` quando houver.

   HEXAGONAL. As células são coordenadas axiais `{ q, r }` (em `{ x, y }` ou `[q, r]`). `celulaPx` é a distância entre os
   centros de dois vizinhos (entre lados paralelos), e `deslocX` e `deslocY` são o CENTRO da célula (0, 0). Colunas é o
   hexágono de topo reto (colunas verticais) e Linhas o de ponta para cima (linhas horizontais).

   CUSTO DE TERRENO. `custoCelula(coluna, linha)` devolve o multiplicador de entrar naquela célula (1, ou 2 em Terreno
   Difícil, p.292). Sem a função, o custo é a distância. `metros` é sempre a distância sem terreno e `custoM` o que
   gasta do deslocamento (C-09), os dois já sobre `metrosPorCelula`. */

export const DIAGONAL = Object.freeze({ CHEBYSHEV: "chebyshev", ALTERNADA: "alternada", EUCLIDIANA: "euclidiana" });
export const DIAGONAL_PADRAO = DIAGONAL.CHEBYSHEV;
export const METROS_POR_CELULA = 1.5;
export const TIPOS_QUE_MEDEM = Object.freeze(["quadrada", "hexColunas", "hexLinhas", "livre"]);
const RAIZ3 = Math.sqrt(3);

const MODOS = Object.values(DIAGONAL);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);

/** Modo desconhecido volta ao padrão: a mesa nunca fica sem medida. */
export const modoDiagonal = (modo) => (MODOS.includes(modo) ? modo : DIAGONAL_PADRAO);

/** Duas casas, como a régua mostra. Evita 6,359999 e o `-0`. */
export const arredondar2 = (n) => (ehNumero(n) ? Math.round((n + Number.EPSILON) * 100) / 100 || 0 : null);

/** "4,5 m", "6 m", "6,36 m". Sem número vira null. */
export function textoMetros(metros) {
  const n = arredondar2(metros);
  if (n === null) return null;
  return `${String(n).replace(".", ",")} m`;
}

/** Células. Aceita `{ x, y }` ou `[x, y]`. */
function par(p) {
  if (Array.isArray(p)) return ehNumero(p[0]) && ehNumero(p[1]) ? [p[0], p[1]] : null;
  return p && ehNumero(p.x) && ehNumero(p.y) ? [p.x, p.y] : null;
}

/** A célula (coluna e linha) que contém o ponto em pixels. Sem `celulaPx` válido, null: a cena pede calibração. */
export function celulaDoPonto(x, y, grade) {
  const c = grade?.celulaPx;
  if (!(c > 0) || !ehNumero(x) || !ehNumero(y)) return null;
  return { c: Math.floor((x - (grade.deslocX ?? 0)) / c), l: Math.floor((y - (grade.deslocY ?? 0)) / c) };
}

/** O centro da célula, em pixels. */
export function centroDaCelula(c, l, grade) {
  const t = grade?.celulaPx;
  if (!(t > 0)) return null;
  return { x: (grade.deslocX ?? 0) + (c + 0.5) * t, y: (grade.deslocY ?? 0) + (l + 0.5) * t };
}

/** O canto superior esquerdo da célula mais próxima do ponto, para a régua e o gabarito agarrarem a grade. */
export function cantoMaisProximo(x, y, grade) {
  const t = grade?.celulaPx;
  if (!(t > 0) || !ehNumero(x) || !ehNumero(y)) return null;
  const dx = grade.deslocX ?? 0;
  const dy = grade.deslocY ?? 0;
  return { x: dx + Math.round((x - dx) / t) * t, y: dy + Math.round((y - dy) / t) * t };
}

const mult = (custoCelula, c, l) => {
  if (typeof custoCelula !== "function") return 1;
  const v = custoCelula(c, l);
  return ehNumero(v) && v > 0 ? v : 1;
};

/* Os quadrados que a reta de `a` a `b` atravessa, um passo de rei por vez (reto ou diagonal), sem contar o de partida.
   Com n = o maior deslocamento, o passo i fica na posição arredondada do ponto i/n da reta. Reta pura e diagonal pura
   saem exatas, e o resto fica monótono. */
function passosDeRei(a, b) {
  const dc = b[0] - a[0];
  const dl = b[1] - a[1];
  const n = Math.max(Math.abs(dc), Math.abs(dl));
  const lista = [];
  let ant = [a[0], a[1]];
  for (let i = 1; i <= n; i++) {
    const cur = [
      a[0] + Math.sign(dc) * Math.floor((Math.abs(dc) * i) / n + 0.5),
      a[1] + Math.sign(dl) * Math.floor((Math.abs(dl) * i) / n + 0.5),
    ];
    lista.push({ de: ant, para: cur, diagonal: cur[0] !== ant[0] && cur[1] !== ant[1] });
    ant = cur;
  }
  return lista;
}

/* A reta de `a` a `b` (em células, contínuas) cortada em pedaços por célula: [comprimento, coluna, linha]. */
function pedacosPorCelula(a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const total = Math.hypot(dx, dy);
  if (!(total > 0)) return [];
  const cortes = new Set([0, 1]);
  const cruzamentos = (p0, d) => {
    if (d === 0) return;
    const lo = Math.min(p0, p0 + d);
    const hi = Math.max(p0, p0 + d);
    for (let k = Math.floor(lo) + 1; k < hi; k++) cortes.add((k - p0) / d);
  };
  cruzamentos(a[0], dx);
  cruzamentos(a[1], dy);
  const ts = [...cortes].filter((t) => t >= 0 && t <= 1).sort((p, q) => p - q);
  const saida = [];
  for (let i = 1; i < ts.length; i++) {
    const meio = (ts[i - 1] + ts[i]) / 2;
    saida.push([(ts[i] - ts[i - 1]) * total, Math.floor(a[0] + dx * meio), Math.floor(a[1] + dy * meio)]);
  }
  return saida;
}

/**
 * Distância entre dois quadrados em CÉLULAS, sem terreno e sem estado de caminho. Chebyshev é o maior dos dois
 * deslocamentos, Alternada soma as retas a uma diagonal e meia, Euclidiana é a hipotenusa.
 */
export function distanciaEmCelulas(dc, dl, diagonal = DIAGONAL_PADRAO) {
  if (!ehNumero(dc) || !ehNumero(dl)) return null;
  const ac = Math.abs(dc);
  const al = Math.abs(dl);
  const modo = modoDiagonal(diagonal);
  if (modo === DIAGONAL.EUCLIDIANA) return Math.hypot(ac, al);
  if (modo === DIAGONAL.CHEBYSHEV) return Math.max(ac, al);
  const dia = Math.min(ac, al);
  return Math.max(ac, al) + Math.floor(dia / 2);
}

/**
 * Mede o caminho de pontos de passagem, em CÉLULAS inteiras (`{ x: coluna, y: linha }` ou `[coluna, linha]`).
 *
 * Opções: `diagonal` (modo da mesa), `metrosPorCelula` (1,5 se faltar ou for inválido), `custoCelula(coluna, linha)`
 * para o terreno. Devolve `{ diagonal, celulas, metros, custoCelulas, custoM, trechos }` ou null se algum ponto for
 * inválido ou faltar ponto. Cada trecho traz o que a trilha da C-09 grava: `{ de, para, celulas, metros, custoM }`.
 *
 * A Alternada conta as diagonais do caminho inteiro: duas diagonais de trechos diferentes pagam 1 e 2.
 */
export function medirCaminho(pontos, opcoes = {}) {
  if (!Array.isArray(pontos) || pontos.length < 2) return null;
  const ps = pontos.map(par);
  if (ps.some((p) => p === null)) return null;
  const modo = modoDiagonal(opcoes.diagonal);
  const mpc = opcoes.metrosPorCelula > 0 ? opcoes.metrosPorCelula : METROS_POR_CELULA;
  const { custoCelula } = opcoes;
  let diagonais = 0;
  let celulas = 0;
  let custoCelulas = 0;
  const trechos = [];
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1];
    const b = ps[i];
    let dist = 0;
    let custo = 0;
    if (modo === DIAGONAL.EUCLIDIANA) {
      for (const [comp, c, l] of pedacosPorCelula(a, b)) {
        dist += comp;
        custo += comp * mult(custoCelula, c, l);
      }
    } else {
      for (const passo of passosDeRei(a.map(Math.round), b.map(Math.round))) {
        let base = 1;
        if (passo.diagonal) {
          diagonais++;
          if (modo === DIAGONAL.ALTERNADA && diagonais % 2 === 0) base = 2;
        }
        dist += base;
        custo += base * mult(custoCelula, passo.para[0], passo.para[1]);
      }
    }
    celulas += dist;
    custoCelulas += custo;
    trechos.push({ de: a, para: b, celulas: dist, metros: dist * mpc, custoM: custo * mpc });
  }
  return { diagonal: modo, celulas, metros: celulas * mpc, custoCelulas, custoM: custoCelulas * mpc, trechos };
}

/** Distância entre duas células hex axiais, em células. */
export function distanciaHex(dq, dr) {
  if (!ehNumero(dq) || !ehNumero(dr)) return null;
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}

/* Arredonda coordenadas cúbicas fracionárias para a célula mais próxima. */
function arredondarCubo(x, y, z) {
  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);
  const ex = Math.abs(rx - x);
  const ey = Math.abs(ry - y);
  const ez = Math.abs(rz - z);
  if (ex > ey && ex > ez) rx = -ry - rz;
  else if (ey > ez) ry = -rx - rz;
  else rz = -rx - ry;
  return [rx || 0, rz || 0];
}

/** A célula hex (`{ q, r }`) que contém o ponto em pixels. Sem `celulaPx` válido, null. */
export function celulaHexDoPonto(x, y, grade) {
  const s = grade?.celulaPx;
  if (!(s > 0) || !ehNumero(x) || !ehNumero(y)) return null;
  const R = s / RAIZ3;
  const px = x - (grade.deslocX ?? 0);
  const py = y - (grade.deslocY ?? 0);
  const colunas = grade.tipo === "hexColunas";
  const q = colunas ? ((2 / 3) * px) / R : ((RAIZ3 / 3) * px - py / 3) / R;
  const r = colunas ? ((-1 / 3) * px + (RAIZ3 / 3) * py) / R : ((2 / 3) * py) / R;
  const [aq, ar] = arredondarCubo(q, -q - r, r);
  return { q: aq, r: ar };
}

/** O centro da célula hex, em pixels. */
export function centroDaCelulaHex(q, r, grade) {
  const s = grade?.celulaPx;
  if (!(s > 0)) return null;
  const R = s / RAIZ3;
  const colunas = grade.tipo === "hexColunas";
  const x = colunas ? 1.5 * R * q : R * (RAIZ3 * q + (RAIZ3 / 2) * r);
  const y = colunas ? R * ((RAIZ3 / 2) * q + RAIZ3 * r) : 1.5 * R * r;
  return { x: (grade.deslocX ?? 0) + x, y: (grade.deslocY ?? 0) + y };
}

/**
 * Mede o caminho na grade hex, em células axiais inteiras. Mesma saída de `medirCaminho` (`diagonal` não existe aqui).
 * Cada passo da reta entra na célula vizinha na direção do destino, e `custoCelula(q, r)` vale ao entrar nela.
 */
export function medirCaminhoHex(pontos, opcoes = {}) {
  if (!Array.isArray(pontos) || pontos.length < 2) return null;
  const ps = pontos.map(par);
  if (ps.some((p) => p === null)) return null;
  const mpc = opcoes.metrosPorCelula > 0 ? opcoes.metrosPorCelula : METROS_POR_CELULA;
  const { custoCelula } = opcoes;
  let celulas = 0;
  let custoCelulas = 0;
  const trechos = [];
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1].map(Math.round);
    const b = ps[i].map(Math.round);
    const n = distanciaHex(b[0] - a[0], b[1] - a[1]);
    let custo = 0;
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const q = a[0] + (b[0] - a[0]) * t + 1e-6;
      const r = a[1] + (b[1] - a[1]) * t + 1e-6;
      const [pq, pr] = arredondarCubo(q, -q - r, r);
      custo += mult(custoCelula, pq, pr);
    }
    celulas += n;
    custoCelulas += custo;
    trechos.push({ de: a, para: b, celulas: n, metros: n * mpc, custoM: custo * mpc });
  }
  return { diagonal: null, celulas, metros: celulas * mpc, custoCelulas, custoM: custoCelulas * mpc, trechos };
}

/**
 * Mede em PIXELS da cena. Quadrada: cada ponto vira o centro da célula onde caiu e a conta é a de `medirCaminho`.
 * Hex: cada ponto vira a célula axial onde caiu e a conta é a de `medirCaminhoHex`.
 * Livre: reta em pixels, em células de `celulaPx`. Sem calibração, em qualquer tipo, null.
 */
export function medirPixels(pontos, grade, opcoes = {}) {
  if (!Array.isArray(pontos) || pontos.length < 2) return null;
  const tipo = grade?.tipo ?? "quadrada";
  const mpc = grade?.metrosPorCelula > 0 ? grade.metrosPorCelula : METROS_POR_CELULA;
  const comum = { ...opcoes, metrosPorCelula: mpc };
  if (tipo === "quadrada") {
    const cels = pontos.map((p) => {
      const q = par(p);
      return q ? celulaDoPonto(q[0], q[1], grade) : null;
    });
    if (cels.some((c) => c === null)) return null;
    return medirCaminho(cels.map((c) => [c.c, c.l]), comum);
  }
  if (tipo === "hexColunas" || tipo === "hexLinhas") {
    const cels = pontos.map((p) => {
      const q = par(p);
      return q ? celulaHexDoPonto(q[0], q[1], grade) : null;
    });
    if (cels.some((c) => c === null)) return null;
    return medirCaminhoHex(cels.map((c) => [c.q, c.r]), comum);
  }
  if (tipo === "livre") {
    const t = grade?.celulaPx;
    if (!(t > 0)) return null;
    const ps = pontos.map(par);
    if (ps.some((p) => p === null)) return null;
    return medirCaminho(ps.map(([x, y]) => [x / t, y / t]), { ...comum, diagonal: DIAGONAL.EUCLIDIANA, custoCelula: undefined });
  }
  return null;
}

/** Distância em metros com a elevação (DR-09): euclidiana em 3D, `hypot(plano, altura)`. */
export function distancia3dM(planoM, elevacaoM) {
  if (!ehNumero(planoM) || !ehNumero(elevacaoM)) return null;
  return Math.hypot(planoM, elevacaoM);
}

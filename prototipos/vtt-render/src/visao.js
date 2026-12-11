/* T-08: a geometria da visão, pura e sem DOM, para o Worker e para o Node.
   Serve para medir "recalcular a visão de 1 token" e o ciclo de projeção com um custo realista.
   NÃO é o `visao-worker.js` de T-17 nem o `projetarVista` de T-54: é o que T-08 precisa para os números.

   Raios nas pontas das paredes, um de cada lado, e cada raio anda por uma grade de baldes (DDA) até o
   primeiro obstáculo. Varrer os 2.000 segmentos por raio daria dezenas de milhões de testes. */

const EPS_ANGULO = 1e-5;

export function criarIndice(segmentos, largura, altura, balde = 256) {
  const total = segmentos.length / 5;
  const cols = Math.ceil(largura / balde);
  const linhas = Math.ceil(altura / balde);
  const listas = Array.from({ length: cols * linhas }, () => []);
  const pontas = new Map();
  const limitar = (v, max) => (v < 0 ? 0 : v > max ? max : v);
  for (let i = 0; i < total; i++) {
    const [ax, ay, bx, by] = segmentos.subarray(i * 5, i * 5 + 4);
    // O 0.5 de folga põe o segmento nos dois baldes quando ele corre sobre a divisa.
    const c0 = limitar(Math.floor((Math.min(ax, bx) - 0.5) / balde), cols - 1);
    const c1 = limitar(Math.floor((Math.max(ax, bx) + 0.5) / balde), cols - 1);
    const l0 = limitar(Math.floor((Math.min(ay, by) - 0.5) / balde), linhas - 1);
    const l1 = limitar(Math.floor((Math.max(ay, by) + 0.5) / balde), linhas - 1);
    for (let l = l0; l <= l1; l++) for (let c = c0; c <= c1; c++) listas[l * cols + c].push(i);
    pontas.set(`${ax},${ay}`, [ax, ay]);
    pontas.set(`${bx},${by}`, [bx, by]);
  }
  const inicio = new Int32Array(cols * linhas + 1);
  for (let i = 0; i < listas.length; i++) inicio[i + 1] = inicio[i] + listas[i].length;
  const itens = new Int32Array(inicio[listas.length]);
  for (let i = 0; i < listas.length; i++) itens.set(listas[i], inicio[i]);
  const xy = new Float64Array(pontas.size * 2);
  let k = 0;
  for (const [x, y] of pontas.values()) {
    xy[k++] = x;
    xy[k++] = y;
  }
  return { segmentos, largura, altura, balde, cols, linhas, inicio, itens, pontas: xy, marca: new Int32Array(total), raio: 0 };
}

/**
 * Até onde o raio (ox, oy) + t (dx, dy) vai. `tFim` é o teto (a borda da janela). Parede de visão
 * limitada deixa passar a primeira e para na segunda (seção 3.5).
 */
export function alcanceDoRaio(ind, ox, oy, dx, dy, tFim) {
  const { segmentos: s, balde, cols, linhas, inicio, itens, marca } = ind;
  const n = ++ind.raio;
  let melhor = tFim;
  let limitada = Infinity;
  let c = Math.min(cols - 1, Math.max(0, Math.floor(ox / balde)));
  let l = Math.min(linhas - 1, Math.max(0, Math.floor(oy / balde)));
  const pc = dx > 0 ? 1 : -1;
  const pl = dy > 0 ? 1 : -1;
  const passoX = dx === 0 ? Infinity : Math.abs(balde / dx);
  const passoY = dy === 0 ? Infinity : Math.abs(balde / dy);
  let proxX = dx === 0 ? Infinity : ((c + (dx > 0 ? 1 : 0)) * balde - ox) / dx;
  let proxY = dy === 0 ? Infinity : ((l + (dy > 0 ? 1 : 0)) * balde - oy) / dy;
  for (;;) {
    const celula = l * cols + c;
    for (let i = inicio[celula]; i < inicio[celula + 1]; i++) {
      const j = itens[i];
      if (marca[j] === n) continue;
      marca[j] = n;
      const b = j * 5;
      const sx = s[b + 2] - s[b];
      const sy = s[b + 3] - s[b + 1];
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

const anguloDiamante = (dx, dy) => {
  const p = dx / (Math.abs(dx) + Math.abs(dy));
  return dy >= 0 ? 1 - p : 3 + p;
};

/**
 * O polígono visível de (ox, oy), em pares x, y. `raio` corta pela janela quadrada de lado 2·raio
 * (o desenho arredonda com o gradiente). Sem raio, o mapa inteiro, que é o pior caso.
 */
export function poligonoDeVisao(ind, ox, oy, raio = Infinity) {
  const x0 = Math.max(0, ox - raio);
  const y0 = Math.max(0, oy - raio);
  const x1 = Math.min(ind.largura, ox + raio);
  const y1 = Math.min(ind.altura, oy + raio);
  const pontas = ind.pontas;
  const dirs = new Float64Array(pontas.length * 2 + 16);
  const chaves = new Float64Array(pontas.length + 8);
  let n = 0;
  const raioPara = (dx, dy) => {
    if (dx === 0 && dy === 0) return;
    dirs[n * 2] = dx;
    dirs[n * 2 + 1] = dy;
    chaves[n] = Math.round(anguloDiamante(dx, dy) * 1073741824) * 65536 + n;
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
    mirar(px, py);
  }
  mirar(x0, y0);
  mirar(x1, y0);
  mirar(x1, y1);
  mirar(x0, y1);
  const ordem = chaves.subarray(0, n).sort();

  const saida = new Float32Array(n * 2);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const j = ordem[i] % 65536;
    const dx = dirs[j * 2];
    const dy = dirs[j * 2 + 1];
    const tx = dx > 0 ? (x1 - ox) / dx : dx < 0 ? (x0 - ox) / dx : Infinity;
    const ty = dy > 0 ? (y1 - oy) / dy : dy < 0 ? (y0 - oy) / dy : Infinity;
    const t = alcanceDoRaio(ind, ox, oy, dx, dy, Math.min(tx, ty));
    const x = ox + dx * t;
    const y = oy + dy * t;
    // Tira o ponto do meio quando três caem na mesma reta (muitos raios batem na mesma parede).
    if (m >= 4) {
      const ax = saida[m - 4];
      const ay = saida[m - 3];
      const bx = saida[m - 2];
      const by = saida[m - 1];
      if (Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) <= 0.5 * (Math.abs(x - ax) + Math.abs(y - ay))) m -= 2;
    }
    saida[m++] = x;
    saida[m++] = y;
  }
  return saida.slice(0, m);
}

/** Marca em `mapa` as células cujo centro está dentro do polígono (a memória M da seção 3.5). */
export function marcarCelulas(mapa, poligono, celula, cols, linhas) {
  const cortes = Array.from({ length: linhas }, () => []);
  const total = poligono.length / 2;
  for (let i = 0; i < total; i++) {
    const ax = poligono[i * 2];
    const ay = poligono[i * 2 + 1];
    const j = (i + 1) % total;
    const bx = poligono[j * 2];
    const by = poligono[j * 2 + 1];
    if (ay === by) continue;
    const baixo = Math.min(ay, by);
    const alto = Math.max(ay, by);
    const de = Math.max(0, Math.ceil(baixo / celula - 0.5));
    for (let l = de; l < linhas; l++) {
      const y = (l + 0.5) * celula;
      if (y >= alto) break;
      cortes[l].push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    }
  }
  for (let l = 0; l < linhas; l++) {
    const xs = cortes[l].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const de = Math.max(0, Math.ceil(xs[i] / celula - 0.5));
      const ate = Math.min(cols - 1, Math.floor(xs[i + 1] / celula - 0.5));
      for (let c = de; c <= ate; c++) mapa[l * cols + c] = 1;
    }
  }
  return mapa;
}

/** As células marcadas na forma da memória de C-16: `[linha, colunaInicial, colunaFinal]`. */
export function faixasDoMapa(mapa, cols, linhas) {
  const out = [];
  for (let l = 0; l < linhas; l++) {
    let de = -1;
    for (let c = 0; c <= cols; c++) {
      const ligada = c < cols && mapa[l * cols + c] === 1;
      if (ligada && de < 0) de = c;
      else if (!ligada && de >= 0) {
        out.push([l, de, c - 1]);
        de = -1;
      }
    }
  }
  return out;
}

/**
 * Um ciclo do projetor para os 8 participantes (seção 4.9), no lugar do `projetarVista` que T-54
 * ainda vai escrever: visão de cada um, memória, paredes e portas da área, tokens na área, blocos
 * de 512 px e o texto do lote. Os 7 primeiros são jogadores com o próprio token (visão individual,
 * decisão de 2026-12-08) e o 8º é o espectador, com a união do grupo.
 */
export function projetarCiclo({ indice, piso, tokens, memorias, celula }) {
  const cols = Math.ceil(indice.largura / celula);
  const linhas = Math.ceil(indice.altura / celula);
  const grupo = new Uint8Array(cols * linhas);
  const lote = [];
  const vistaDe = (conta, area, poligonos, proprios) => {
    let memoria = memorias.get(conta);
    if (!memoria) memorias.set(conta, (memoria = new Uint8Array(cols * linhas)));
    for (let i = 0; i < area.length; i++) if (area[i]) memoria[i] = 1;
    const na = (mapa, x, y) => mapa[Math.min(linhas - 1, Math.floor(y / celula)) * cols + Math.min(cols - 1, Math.floor(x / celula))] === 1;
    const toca = (s) => na(area, s.a[0], s.a[1]) || na(area, s.b[0], s.b[1]) || na(area, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2);
    const blocos = new Set();
    const porBloco = Math.round(512 / celula);
    const blocosPorLinha = Math.ceil(indice.largura / 512);
    for (let l = 0; l < linhas; l++) {
      for (let c = 0; c < cols; c++) {
        if (memoria[l * cols + c]) blocos.add(Math.floor(l / porBloco) * blocosPorLinha + Math.floor(c / porBloco));
      }
    }
    lote.push({
      conta,
      area: {
        poligono: poligonos.map((p) => Array.from(p, Math.round)),
        memoria: { celulaPx: celula, faixas: faixasDoMapa(memoria, cols, linhas) },
        elementos: {
          paredes: piso.paredes.filter(toca).map((p) => ({ a: p.a, b: p.b, visao: p.bloqueia.visao })),
          portas: piso.portas.filter(toca).map((p) => ({ id: p.id, a: p.a, b: p.b, estado: p.estado })),
          luzes: piso.luzes.filter((luz) => na(area, luz.x, luz.y)),
        },
      },
      tokens: tokens.filter((t) => proprios.has(t.id) || na(area, t.x, t.y)).map((t) => ({ combatenteId: t.id, x: t.x, y: t.y })),
      blocos: [...blocos].sort((a, b) => a - b),
    });
  };
  const doGrupo = [];
  for (let i = 0; i < 7; i++) {
    const token = tokens[i];
    const poligono = poligonoDeVisao(indice, token.x, token.y);
    const area = marcarCelulas(new Uint8Array(cols * linhas), poligono, celula, cols, linhas);
    for (let k = 0; k < area.length; k++) if (area[k]) grupo[k] = 1;
    doGrupo.push(poligono);
    vistaDe(`jogador${i}`, area, [poligono], new Set([token.id]));
  }
  vistaDe("espectador", grupo, doGrupo, new Set());
  return JSON.stringify(lote);
}

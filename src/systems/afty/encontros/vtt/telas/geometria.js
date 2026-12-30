/* VTT dos Encontros, a geometria que os dois desenhistas dividem.
   Tarefa T-11, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.5, 4.1 e 4.9 (C-16).

   FOLHA, zero imports.

   ANÉIS. A área visível (C-16) é uma lista de anéis `[[x, y], ...]` pela regra par e ímpar: um anel dentro de
   outro é buraco, e um dentro do buraco volta a ser área. O Canvas 2D pinta isso direto (`fill("evenodd")`),
   mas o PixiJS precisa saber quem é cheio e quem é buraco de quem. `classificarAneis` responde, e os dois
   desenhistas partem dela. */

export function areaDoAnel(anel) {
  let soma = 0;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) soma += anel[j][0] * anel[i][1] - anel[i][0] * anel[j][1];
  return Math.abs(soma) / 2;
}

export function pontoNoAnel(x, y, anel) {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i];
    const [xj, yj] = anel[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/* Um anel está dentro de outro quando a maioria dos vértices e dos meios de aresta está: anéis de uma união
   podem se tocar num ponto, e um vértice sozinho em cima da borda não decide. */
function contido(menor, maior) {
  let dentro = 0;
  let total = 0;
  for (let i = 0, j = menor.length - 1; i < menor.length; j = i++) {
    for (const [x, y] of [menor[i], [(menor[i][0] + menor[j][0]) / 2, (menor[i][1] + menor[j][1]) / 2]]) {
      total++;
      if (pontoNoAnel(x, y, maior)) dentro++;
    }
  }
  return dentro * 2 > total;
}

/** `[{ anel, buracos: [anel] }]`: os anéis cheios, cada um com os buracos que são dele, do de fora para o de dentro. */
export function classificarAneis(aneis) {
  const itens = (Array.isArray(aneis) ? aneis : [])
    .filter((a) => Array.isArray(a) && a.length >= 3)
    .map((anel) => ({ anel, area: areaDoAnel(anel), pais: [] }))
    .sort((a, b) => b.area - a.area);
  for (let i = 1; i < itens.length; i++) {
    for (let j = 0; j < i; j++) if (contido(itens[i].anel, itens[j].anel)) itens[i].pais.push(itens[j]);
  }
  const cheios = new Map();
  for (const item of itens) {
    if (item.pais.length % 2 === 0) cheios.set(item, { anel: item.anel, buracos: [] });
    else cheios.get(item.pais.findLast((p) => p.pais.length === item.pais.length - 1))?.buracos.push(item.anel);
  }
  return [...cheios.values()];
}

/** As faixas da memória (C-16) em retângulos `[x, y, largura, altura]` em px da cena. */
export function retangulosDaMemoria(memoria) {
  const c = memoria?.celulaPx;
  if (!(c > 0)) return [];
  return memoria.faixas.map(([linha, de, ate]) => [de * c, linha * c, (ate - de + 1) * c, c]);
}

/** Abaixo disto a grade vira um borrão e custa caro: não se desenha. */
export const CELULA_MINIMA_NA_TELA = 6;

/**
 * As linhas da grade que aparecem. Só a grade quadrada é desenhada (decisão D-14 de 2026-12-08 tirou a
 * hexagonal, e a Livre não tem grade). Sem limites (cena vazia) ela cobre a tela inteira.
 */
export function linhasDaGrade(grade, vista, limites, zoom) {
  const passo = grade?.celulaPx;
  if (grade?.tipo !== "quadrada" || !(passo > 0) || passo * zoom < CELULA_MINIMA_NA_TELA) return null;
  const x0 = Math.max(vista.x0, limites?.x0 ?? -Infinity);
  const y0 = Math.max(vista.y0, limites?.y0 ?? -Infinity);
  const x1 = Math.min(vista.x1, limites?.x1 ?? Infinity);
  const y1 = Math.min(vista.y1, limites?.y1 ?? Infinity);
  if (!(x1 > x0) || !(y1 > y0)) return null;
  const serie = (de, ate, desloc) => {
    const out = [];
    for (let k = Math.ceil((de - desloc) / passo); desloc + k * passo <= ate; k++) out.push(desloc + k * passo);
    return out;
  };
  return { x0, y0, x1, y1, verticais: serie(x0, x1, grade.deslocX ?? 0), horizontais: serie(y0, y1, grade.deslocY ?? 0) };
}

/** Sem célula calibrada, o token e o traço usam este tamanho. Não é regra da cena: a grade não é desenhada. */
export const CELULA_DE_EXIBICAO = 100;
export const celulaDe = (cena) => (cena?.grade?.celulaPx > 0 ? cena.grade.celulaPx : CELULA_DE_EXIBICAO);

/** O lado do token em px da cena. `lado` é em quadrados (DR-10: Médio 1, Grande 2, Enorme 3). */
export const ladoDoToken = (token, celula) => (token.lado > 0 ? token.lado : 1) * celula;

/** O ponto está no token, com `folga` em volta? A forma é o círculo, ou o retângulo da imagem inteira (`quadro`, ./retrato-do-token.js). */
function tokenAlcanca(t, x, y, celula, folga) {
  const meio = ladoDoToken(t, celula) / 2;
  if (!t.quadro) return Math.hypot(x - t.x, y - t.y) <= meio + folga;
  const fora = (de, ate, parte) => Math.max(0, Math.abs(de - ate) - meio * parte);
  return Math.hypot(fora(x, t.x, t.quadro.x), fora(y, t.y, t.quadro.y)) <= folga;
}

/** O token do ponto: o de cima (o último desenhado) cuja forma contém o ponto, ou null. */
export function tokenNoPonto(tokens, x, y, celula, folga = 0) {
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i];
    if (tokenAlcanca(t, x, y, celula, folga)) return t.id;
  }
  return null;
}

/**
 * O token que o dedo quis (T-44): o de cima sob o ponto, senão o de centro mais perto entre os que o alvo alcança.
 * O alvo é a forma do token mais `folga`, nunca menor que `raioMinimo` (o mapa afastado deixa o token pequeno).
 */
export function tokenNoToque(tokens, x, y, celula, raioMinimo, folga = 0) {
  let melhor = tokenNoPonto(tokens, x, y, celula);
  if (melhor !== null) return melhor;
  let perto = Infinity;
  for (const t of tokens) {
    const d = Math.hypot(x - t.x, y - t.y);
    if (d < perto && (d <= raioMinimo || tokenAlcanca(t, x, y, celula, folga))) {
      melhor = t.id;
      perto = d;
    }
  }
  return melhor;
}

/** A nota presa mais perto do ponto, até `alcance` px da cena, ou null. O alfinete tem tamanho fixo na tela. */
export function notaNoPonto(notas, x, y, alcance) {
  let melhor = null;
  let perto = alcance;
  for (const n of notas) {
    const d = Math.hypot(x - n.x, y - n.y);
    if (d <= perto) {
      melhor = n.id;
      perto = d;
    }
  }
  return melhor;
}

/** Os pontos de uma forma: retângulo por dois cantos, linha, traço e polígono como vieram. */
export function pontosDaForma(forma) {
  if (forma.tipo === "retangulo") {
    const [[ax, ay], [bx, by]] = forma.pontos;
    return [[ax, ay], [bx, ay], [bx, by], [ax, by]];
  }
  return forma.pontos;
}

/** O raio de um círculo `[centro, ponto da borda]`. */
export const raioDoCirculo = ([[cx, cy], [bx, by]]) => Math.hypot(bx - cx, by - cy);

/**
 * Os pedaços de um traço tracejado, para o desenhista sem tracejado próprio. O padrão atravessa os vértices:
 * num círculo feito de lados curtos, recomeçar a cada lado daria um traço contínuo.
 */
export function tracejar(pontos, fechado, cheio, vazio) {
  const out = [];
  if (pontos.length < 2 || !(cheio > 0) || !(vazio >= 0)) return out;
  const ciclo = cheio + vazio;
  const total = fechado ? pontos.length : pontos.length - 1;
  let fase = 0; // onde o padrão está
  for (let i = 0; i < total; i++) {
    const [ax, ay] = pontos[i];
    const [bx, by] = pontos[(i + 1) % pontos.length];
    const comprimento = Math.hypot(bx - ax, by - ay);
    const em = (d) => [ax + ((bx - ax) * d) / comprimento, ay + ((by - ay) * d) / comprimento];
    for (let andado = 0; comprimento - andado > 1e-9;) {
      const pintando = fase < cheio;
      const passo = Math.min((pintando ? cheio : ciclo) - fase, comprimento - andado);
      if (pintando) out.push([em(andado), em(andado + passo)]);
      andado += passo;
      fase += passo;
      if (ciclo - fase <= 1e-9) fase = 0;
    }
  }
  return out;
}

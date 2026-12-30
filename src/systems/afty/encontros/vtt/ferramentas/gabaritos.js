/* VTT dos Encontros, os GABARITOS DE ÁREA: Cone, Linha, Esfera, Cilindro e Quadrado. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6 e 1.7 (DR-02 a DR-05, Livro p.299) e 3.3.

   FOLHA, zero imports. T-39 (`automacao/area.js`) importa `celulasDoGabarito` para escolher os alvos, então a
   forma da entrada e da saída é CONTRATO entre as duas tarefas (os asserts congelam).

   AS REGRAS (as recomendações de DR-02 a DR-05, aceitas pelo autor em D-14), todas em CÉLULAS e sobre o CENTRO
   de cada quadrado: o quadrado entra na área se o centro dele está dentro da forma.
     Esfera    o raio conta da BORDA do espaço de origem. Centro da área é o centro do espaço, e o alcance é o
               raio mais metade do lado do espaço (3 m de raio em Médio, 2 quadrados mais meio, cobre 5 de lado).
     Cone      a origem fica na borda do espaço, onde a direção da mira o atravessa. Alarga com a distância, e a
               largura final é igual ao comprimento (53 graus). Meia largura a d de distância é d/2.
     Linha     1,5 m de largura (o retângulo), do ponto da borda até o comprimento.
     Quadrado  os quadrados escolhidos, com `tamanhoM` de lado (autor, 2026-12-25, Livro, "Área das Habilidades"). Não tem espaço
               de origem: o centro dele é o centro do espaço dado. Lado que não fecha um quadrado arredonda para baixo.
     Cilindro  círculo no plano, igual à Esfera. A altura só AVISA, quando a elevação do alvo passa dela.

   A GEOMETRIA É EUCLIDIANA, e a régua da mesa pode estar em Chebyshev (a diagonal custa um quadrado). Por isso
   uma Linha de 9 m na diagonal pega 4 quadrados, e a régua diria 6. O autor decidiu em 2026-12-09 que os
   gabaritos ficam EUCLIDIANOS, como DR-04 escreve, sem seguir o modo diagonal da mesa. A Linha de Grande mirada no meio
   cai no empate entre duas fileiras e pega as duas (decidido pelo autor na mesma data).

   ENTRADA  { tipo, origem: { c, l, lado? }, ate?: { x, y }, tamanhoM, alturaM?, larguraM? }
     `origem` é o espaço de origem: coluna e linha do quadrado de cima e da esquerda e `lado` em quadrados
     (Médio 1, Grande 2, Enorme 3, DR-10, e Colossal 6). `ate` é o ponto da mira, em px da cena (Cone e Linha). `tamanhoM` é o
     raio da Esfera e do Cilindro, o comprimento do Cone e da Linha e o lado do Quadrado. `larguraM` vale só para a Linha (1,5 m).
   SAÍDA    { ok, celulas: [{ c, l }], aviso, manual, forma }
     Sem grade quadrada calibrada o resultado é MANUAL, com aviso e sem células: nunca um palpite. `forma` é o
     contorno em px da cena, para a tela desenhar a prévia. */

export const TIPO_GABARITO = Object.freeze({ CONE: "cone", LINHA: "linha", ESFERA: "esfera", CILINDRO: "cilindro", QUADRADO: "quadrado" });
export const ROTULO_GABARITO = Object.freeze({ cone: "Cone", linha: "Linha", esfera: "Esfera", cilindro: "Cilindro", quadrado: "Quadrado" });
export const LARGURA_DA_LINHA_M = 1.5;
export const METROS_POR_CELULA_GABARITO = 1.5;
/** O espaço de origem por tamanho (DR-10): Médio 1 quadrado de lado, Grande 2, Enorme 3. Colossal 6 (autor, 2026-12-09). */
export const LADO_POR_TAMANHO = Object.freeze({ medio: 1, grande: 2, enorme: 3, colossal: 6 });

export const AVISOS_GABARITO = Object.freeze({
  GRADE_MANUAL: "Grade Sem Gabarito",
  SEM_CALIBRACAO: "Cena Sem Calibração",
  SEM_DIRECAO: "Direção Indefinida",
  SEM_TAMANHO: "Tamanho Inválido",
  TIPO_INVALIDO: "Gabarito Inválido",
  FORA_DA_ALTURA: "Acima do Cilindro",
  AREA_GRANDE: "Área Grande Demais",
});

/** Teto de quadrados de um gabarito: uma Esfera de 60 m de raio já passa de 5 mil. */
export const TETO_DE_CELULAS = 20_000;
const FOLGA = 1e-9;

const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const positivo = (v) => ehNumero(v) && v > 0;
export const chaveDaCelula = (c, l) => `${c},${l}`;

function recusa(aviso) {
  return { ok: false, celulas: [], aviso, manual: true, forma: null };
}

/** O que a conta usa: a grade quadrada calibrada. Devolve `{ t, mpc, dx, dy }` ou o aviso que recusa. */
function grade(g) {
  const tipo = g?.tipo ?? "quadrada";
  if (tipo !== "quadrada") return { aviso: AVISOS_GABARITO.GRADE_MANUAL };
  if (!positivo(g?.celulaPx)) return { aviso: AVISOS_GABARITO.SEM_CALIBRACAO };
  return {
    t: g.celulaPx,
    mpc: positivo(g.metrosPorCelula) ? g.metrosPorCelula : METROS_POR_CELULA_GABARITO,
    dx: ehNumero(g.deslocX) ? g.deslocX : 0,
    dy: ehNumero(g.deslocY) ? g.deslocY : 0,
  };
}

/** O aviso que recusa a grade (não quadrada ou sem calibração), ou null quando ela serve ao gabarito. */
export const avisoDaGrade = (gradeDaCena) => grade(gradeDaCena).aviso ?? null;

function espacoDe(origem) {
  if (!origem || !Number.isInteger(origem.c) || !Number.isInteger(origem.l)) return null;
  const lado = Number.isInteger(origem.lado) && origem.lado >= 1 ? origem.lado : 1;
  return { c: origem.c, l: origem.l, lado, mx: origem.c + lado / 2, my: origem.l + lado / 2 };
}

/** Os quadrados cujo centro passa em `dentro(x, y)`, varridos dentro da caixa dada (em células). */
function varrer(caixa, dentro) {
  const celulas = [];
  for (let l = Math.floor(caixa.y0); l <= Math.ceil(caixa.y1); l++) {
    for (let c = Math.floor(caixa.x0); c <= Math.ceil(caixa.x1); c++) {
      if (dentro(c + 0.5, l + 0.5)) celulas.push({ c, l });
    }
  }
  return celulas;
}

/** Círculo: o centro do espaço e o alcance em células. */
function circulo(esp, raioCel) {
  const alcance = raioCel + esp.lado / 2;
  const caixa = { x0: esp.mx - alcance, x1: esp.mx + alcance, y0: esp.my - alcance, y1: esp.my + alcance };
  return {
    celulas: varrer(caixa, (x, y) => Math.hypot(x - esp.mx, y - esp.my) <= alcance + FOLGA),
    forma: { tipo: "circulo", centro: [esp.mx, esp.my], raio: alcance },
  };
}

/** Quantos quadrados de lado tem um Quadrado de `tamanhoM`, no mínimo um. */
export function ladoDoQuadrado(tamanhoM, gradeDaCena) {
  const g = grade(gradeDaCena);
  return g.aviso || !positivo(tamanhoM) ? 1 : Math.max(1, Math.floor(tamanhoM / g.mpc + FOLGA));
}

function quadrado(esp, lado) {
  const [c0, l0] = [Math.round(esp.mx - lado / 2), Math.round(esp.my - lado / 2)];
  const celulas = [];
  for (let l = l0; l < l0 + lado; l++) for (let c = c0; c < c0 + lado; c++) celulas.push({ c, l });
  return { celulas, forma: { tipo: "poligono", pontos: [[c0, l0], [c0 + lado, l0], [c0 + lado, l0 + lado], [c0, l0 + lado]] } };
}

/** O ponto onde a mira sai do espaço quadrado (a borda), e o vetor unitário da mira. Null sem direção. */
function bordaDaMira(esp, ate) {
  const dx = ate.x - esp.mx;
  const dy = ate.y - esp.my;
  const norma = Math.hypot(dx, dy);
  if (!(norma > FOLGA)) return null;
  const ux = dx / norma;
  const uy = dy / norma;
  const t = esp.lado / 2 / Math.max(Math.abs(ux), Math.abs(uy));
  return { ax: esp.mx + ux * t, ay: esp.my + uy * t, ux, uy };
}

/** Cone e Linha: o `meio(along)` devolve a meia largura a essa distância. A caixa vem dos quatro cantos. */
function alongado(esp, ate, comprimento, meia, larguraFinal) {
  const m = bordaDaMira(esp, ate);
  if (!m) return null;
  const { ax, ay, ux, uy } = m;
  const px = -uy;
  const py = ux;
  const cantos = [
    [ax + px * larguraFinal, ay + py * larguraFinal],
    [ax - px * larguraFinal, ay - py * larguraFinal],
    [ax + ux * comprimento + px * larguraFinal, ay + uy * comprimento + py * larguraFinal],
    [ax + ux * comprimento - px * larguraFinal, ay + uy * comprimento - py * larguraFinal],
    [ax, ay],
  ];
  const caixa = {
    x0: Math.min(...cantos.map((p) => p[0])), x1: Math.max(...cantos.map((p) => p[0])),
    y0: Math.min(...cantos.map((p) => p[1])), y1: Math.max(...cantos.map((p) => p[1])),
  };
  const celulas = varrer(caixa, (x, y) => {
    const along = (x - ax) * ux + (y - ay) * uy;
    if (along < -FOLGA || along > comprimento + FOLGA) return false;
    return Math.abs((x - ax) * px + (y - ay) * py) <= meia(along) + FOLGA;
  });
  return { celulas, apice: [ax, ay], dir: [ux, uy] };
}

/**
 * As células de um gabarito. Ver a entrada e a saída no cabeçalho. `grade` é a da cena (C-02). Células em
 * colunas e linhas absolutas da grade da cena (o `deslocX` e o `deslocY` já descontados), a mesma conta de
 * `celulaDoPonto` de `grade.js`.
 */
export function celulasDoGabarito(gabarito, gradeDaCena) {
  const tipo = gabarito?.tipo;
  if (!Object.values(TIPO_GABARITO).includes(tipo)) return recusa(AVISOS_GABARITO.TIPO_INVALIDO);
  const g = grade(gradeDaCena);
  if (g.aviso) return recusa(g.aviso);
  if (!positivo(gabarito.tamanhoM)) return recusa(AVISOS_GABARITO.SEM_TAMANHO);
  const esp = espacoDe(gabarito.origem);
  if (!esp) return recusa(AVISOS_GABARITO.TIPO_INVALIDO);
  const tam = gabarito.tamanhoM / g.mpc;
  // A caixa varrida antes de contar: recusa o que passa do teto sem gastar a conta inteira.
  if ((2 * (tam + esp.lado)) ** 2 > TETO_DE_CELULAS * 4) return recusa(AVISOS_GABARITO.AREA_GRANDE);

  let r;
  if (tipo === TIPO_GABARITO.ESFERA || tipo === TIPO_GABARITO.CILINDRO) {
    r = circulo(esp, tam);
  } else if (tipo === TIPO_GABARITO.QUADRADO) {
    r = quadrado(esp, ladoDoQuadrado(gabarito.tamanhoM, gradeDaCena));
  } else {
    const ate = gabarito.ate && ehNumero(gabarito.ate.x) && ehNumero(gabarito.ate.y)
      ? { x: (gabarito.ate.x - g.dx) / g.t, y: (gabarito.ate.y - g.dy) / g.t }
      : null;
    if (!ate) return recusa(AVISOS_GABARITO.SEM_DIRECAO);
    if (tipo === TIPO_GABARITO.CONE) {
      // Largura final igual ao comprimento (DR-03): a meia largura a d de distância é d / 2.
      const a = alongado(esp, ate, tam, (d) => d / 2, tam / 2);
      if (!a) return recusa(AVISOS_GABARITO.SEM_DIRECAO);
      const [ux, uy] = a.dir;
      const [ax, ay] = a.apice;
      const p = [-uy, ux];
      r = {
        celulas: a.celulas,
        forma: {
          tipo: "poligono",
          pontos: [[ax, ay], [ax + ux * tam + p[0] * tam / 2, ay + uy * tam + p[1] * tam / 2],
            [ax + ux * tam - p[0] * tam / 2, ay + uy * tam - p[1] * tam / 2]],
        },
      };
    } else {
      const largura = positivo(gabarito.larguraM) ? gabarito.larguraM : LARGURA_DA_LINHA_M;
      const meia = largura / g.mpc / 2;
      const a = alongado(esp, ate, tam, () => meia, meia);
      if (!a) return recusa(AVISOS_GABARITO.SEM_DIRECAO);
      const [ux, uy] = a.dir;
      const [ax, ay] = a.apice;
      const p = [-uy, ux];
      r = {
        celulas: a.celulas,
        forma: {
          tipo: "poligono",
          pontos: [[ax + p[0] * meia, ay + p[1] * meia], [ax + ux * tam + p[0] * meia, ay + uy * tam + p[1] * meia],
            [ax + ux * tam - p[0] * meia, ay + uy * tam - p[1] * meia], [ax - p[0] * meia, ay - p[1] * meia]],
        },
      };
    }
  }

  if (r.celulas.length > TETO_DE_CELULAS) return recusa(AVISOS_GABARITO.AREA_GRANDE);
  // As células saem na grade ABSOLUTA da cena: a origem do espaço já vem assim, então nada a somar.
  return { ok: true, celulas: r.celulas, aviso: null, manual: false, forma: r.forma, tipo, celulaPx: g.t, deslocX: g.dx, deslocY: g.dy };
}

/** A forma do gabarito em px da cena, para `desenhar(formas)`. Células e forma ficam em unidades de célula. */
export function formaEmPx(resultado) {
  const f = resultado?.forma;
  if (!resultado?.ok || !f) return null;
  const t = resultado.celulaPx;
  const px = ([x, y]) => [resultado.deslocX + x * t, resultado.deslocY + y * t];
  if (f.tipo === "circulo") return { tipo: "circulo", pontos: [px(f.centro), px([f.centro[0] + f.raio, f.centro[1]])] };
  return { tipo: "poligono", pontos: f.pontos.map(px) };
}

/**
 * As células agrupadas em faixas por linha, `{ c, l, n }` (n quadrados seguidos), para a tela pintar poucos
 * retângulos em vez de um por quadrado.
 */
export function faixasDasCelulas(celulas) {
  const porLinha = new Map();
  for (const { c, l } of celulas ?? []) {
    if (!porLinha.has(l)) porLinha.set(l, []);
    porLinha.get(l).push(c);
  }
  const faixas = [];
  for (const [l, cs] of [...porLinha].sort((a, b) => a[0] - b[0])) {
    cs.sort((a, b) => a - b);
    let inicio = cs[0];
    let n = 1;
    for (let i = 1; i < cs.length; i++) {
      if (cs[i] === cs[i - 1] + 1) n++;
      else {
        faixas.push({ c: inicio, l, n });
        inicio = cs[i];
        n = 1;
      }
    }
    faixas.push({ c: inicio, l, n });
  }
  return faixas;
}

/** O conjunto de chaves `"c,l"` das células, para T-39 perguntar se um quadrado está dentro. */
export const conjuntoDeCelulas = (celulas) => new Set((celulas ?? []).map((q) => chaveDaCelula(q.c, q.l)));

/**
 * A altura do Cilindro (DR-05): o círculo no plano não muda, e a altura só AVISA quando a elevação do alvo, em
 * metros, passa dela. Devolve `{ dentro, aviso }`. Elevação ou altura desconhecida não avisa.
 */
export function alturaDoCilindro(alturaM, elevacaoM) {
  if (!ehNumero(alturaM) || !ehNumero(elevacaoM)) return { dentro: true, aviso: null };
  return elevacaoM > alturaM ? { dentro: false, aviso: AVISOS_GABARITO.FORA_DA_ALTURA } : { dentro: true, aviso: null };
}

/** A origem (espaço) a partir de um ponto em px da cena e do lado em quadrados. O ponto é o centro do espaço. */
export function origemDoPonto(x, y, gradeDaCena, lado = 1) {
  const g = grade(gradeDaCena);
  if (g.aviso || !ehNumero(x) || !ehNumero(y)) return null;
  const l = Number.isInteger(lado) && lado >= 1 ? lado : 1;
  // O quadrado de cima e da esquerda: para lado par o ponto cai num canto, e para ímpar no meio do quadrado.
  const cx = (x - g.dx) / g.t - l / 2;
  const cy = (y - g.dy) / g.t - l / 2;
  return { c: Math.round(cx), l: Math.round(cy), lado: l };
}

/* VTT dos Encontros, os PASSOS de edição da cena para desenho e nota. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.3 e 4.4 (C-06), decisões D-15 e T-03 de `docs/a-fazer.md`.

   Só importa a folha `contrato-cena.js`. Cada `passo*` devolve a função que `loja.editar(id, passo)` pede: recebe a
   cena e devolve a próxima, SEM mudar a recebida (é a mesma que a tela está lendo). Quem passa de um teto LANÇA o
   aviso em Title Case, que a loja devolve como `erro` e recusa tudo. Nunca se corta calado.

   OS TETOS DAQUI. A T-03 manteve os tetos da cena inteira (1.200.000 caracteres, medidos pela loja) e deixou para as
   tarefas donas validarem o que mora nela. T-15 escolheu os de desenho e nota, e o assert congela:
     desenhos por cena 1.000, notas por cena 500, pontos de um traço 400 (o traço é simplificado antes de gravar),
     pontos de forma 64, texto de desenho 200, título de nota 120 e texto de nota 4.000 caracteres.
   As notas soltas (sem alfinete) que não são só do Mestre têm também um teto somado, em bytes: todas vão inteiras a cada um do
   público, sem recorte de visão, e a área de uma conta que passa dos 128 KB do banco derruba o mapa dela inteiro. */

import { CAMADA_DESENHO, FORMAS_DESENHO, PUBLICO, normalizarDesenho, normalizarNota, notaSolta } from "../contrato-cena.js";

export const LIMITES_DE_EDICAO = Object.freeze({
  desenhos: 1000,
  notas: 500,
  pontosDoTraco: 400,
  pontosDaForma: 64,
  textoDoDesenho: 200,
  tituloDaNota: 120,
  textoDaNota: 4000,
  bytesDasSoltas: 64 * 1024,
});

export const AVISOS_EDICAO = Object.freeze({
  DESENHOS_DEMAIS: "Desenhos Demais",
  NOTAS_DEMAIS: "Notas Demais",
  SOLTAS_DEMAIS: "Notas Compartilhadas Grandes Demais",
  TEXTO_GRANDE: "Texto Grande Demais",
  DESENHO_INVALIDO: "Desenho Inválido",
  SEM_TEXTO: "Texto Vazio",
  NOTA_INVALIDA: "Nota Inválida",
  SEM_PERMISSAO: "Sem Permissão",
});

const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);

/* ============================================================ */
/* TRAÇO: SIMPLIFICAR                                            */
/* ============================================================ */

function distanciaAoSegmento(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const q = dx * dx + dy * dy;
  const t = q > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Ramer-Douglas-Peucker, sem recursão (um traço longo estouraria a pilha). Mantém o primeiro e o último ponto. */
function reduzir(pontos, tolerancia) {
  const manter = new Array(pontos.length).fill(false);
  manter[0] = manter[pontos.length - 1] = true;
  const pilha = [[0, pontos.length - 1]];
  while (pilha.length) {
    const [i, j] = pilha.pop();
    let maior = -1;
    let onde = -1;
    for (let k = i + 1; k < j; k++) {
      const d = distanciaAoSegmento(pontos[k], pontos[i], pontos[j]);
      if (d > maior) {
        maior = d;
        onde = k;
      }
    }
    if (maior > tolerancia && onde > 0) {
      manter[onde] = true;
      pilha.push([i, onde], [onde, j]);
    }
  }
  return pontos.filter((_, k) => manter[k]);
}

/**
 * O traço com no máximo `max` pontos. Sobe a tolerância (em px da cena) até caber, e, se ainda assim passar, fica com
 * pontos igualmente espaçados. O primeiro e o último ponto sempre ficam.
 */
export function simplificarTraco(pontos, max = LIMITES_DE_EDICAO.pontosDoTraco) {
  if (!Array.isArray(pontos) || pontos.length <= max) return pontos ?? [];
  let tol = 0.5;
  let r = pontos;
  for (let i = 0; i < 24 && r.length > max; i++, tol *= 1.6) r = reduzir(pontos, tol);
  if (r.length <= max) return r;
  const passo = (pontos.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => pontos[Math.round(i * passo)]);
}

/* ============================================================ */
/* DESENHO                                                       */
/* ============================================================ */

/** Quantos pontos cada forma pede, de e até. O traço já vem simplificado. */
const PONTOS_DA_FORMA = {
  traco: [2, LIMITES_DE_EDICAO.pontosDoTraco],
  linha: [2, 2],
  retangulo: [2, 2],
  circulo: [2, 2],
  poligono: [3, LIMITES_DE_EDICAO.pontosDaForma],
  texto: [1, 1],
};

/**
 * Monta o desenho de C-06 a partir do que a ferramenta captou. Devolve `{ ok, desenho }` ou `{ ok: false, aviso }`.
 * O traço é simplificado, a forma sem os pontos que a definem é recusada, e o texto passa pelo teto.
 */
export function montarDesenho({ id, autor = null, camada = CAMADA_DESENHO.PUBLICA, forma, cor, pontos, publico, piso = null, texto = "" }) {
  if (!FORMAS_DESENHO.includes(forma)) return { ok: false, aviso: AVISOS_EDICAO.DESENHO_INVALIDO };
  let lista = (Array.isArray(pontos) ? pontos : []).filter((p) => Array.isArray(p) && ehNumero(p[0]) && ehNumero(p[1]));
  if (forma === "traco") lista = simplificarTraco(lista);
  const [min, max] = PONTOS_DA_FORMA[forma];
  if (lista.length < min || lista.length > max) return { ok: false, aviso: AVISOS_EDICAO.DESENHO_INVALIDO };
  if (forma === "texto") {
    const t = typeof texto === "string" ? texto.trim() : "";
    if (!t) return { ok: false, aviso: AVISOS_EDICAO.DESENHO_INVALIDO };
    if (t.length > LIMITES_DE_EDICAO.textoDoDesenho) return { ok: false, aviso: AVISOS_EDICAO.TEXTO_GRANDE };
    texto = t;
  }
  const desenho = normalizarDesenho({
    id, autor, camada, forma, cor, pontos: lista, piso, texto: forma === "texto" ? texto : null,
    publico: camada === CAMADA_DESENHO.MESTRE ? PUBLICO.MESTRE : (publico ?? PUBLICO.TODOS),
  });
  return desenho ? { ok: true, desenho } : { ok: false, aviso: AVISOS_EDICAO.DESENHO_INVALIDO };
}

/** Acrescenta o desenho. Id que já existe não duplica. Passa do teto e LANÇA. */
export const passoAdicionarDesenho = (desenho) => (cena) => {
  const lista = cena.desenhos ?? [];
  if (lista.some((d) => d.id === desenho.id)) return cena;
  if (lista.length >= LIMITES_DE_EDICAO.desenhos) throw new Error(AVISOS_EDICAO.DESENHOS_DEMAIS);
  return { ...cena, desenhos: [...lista, desenho] };
};

export const passoApagarDesenhos = (ids) => (cena) => {
  const alvo = new Set(ids);
  const lista = cena.desenhos ?? [];
  const resto = lista.filter((d) => !alvo.has(d.id));
  return resto.length === lista.length ? cena : { ...cena, desenhos: resto };
};

/**
 * Muda a cor ou os pontos dos desenhos. `mudancas` é `{ [id]: { cor?, pontos? } }`, com os pontos finais e nunca o quanto andou:
 * na Sala o mesmo passo roda nas linhas e na cena. Id que não existe mais é ignorado, e sem mudança a cena volta a mesma.
 */
export const passoEditarDesenhos = (mudancas) => (cena) => {
  const lista = cena.desenhos ?? [];
  let mudou = false;
  const nova = lista.map((d) => {
    const m = Object.hasOwn(mudancas, d.id) ? mudancas[d.id] : null;
    if (!m) return d;
    const novo = normalizarDesenho({ ...d, cor: m.cor ?? d.cor, pontos: m.pontos ?? d.pontos });
    if (!novo || (novo.cor === d.cor && JSON.stringify(novo.pontos) === JSON.stringify(d.pontos))) return d;
    mudou = true;
    return novo;
  });
  return mudou ? { ...cena, desenhos: nova } : cena;
};

export const moverPontos = (pontos, dx, dy) => pontos.map(([x, y]) => [x + dx, y + dy]);

/** Quem apaga o quê: o Mestre apaga qualquer um, o jogador só o que ele mesmo desenhou, o espectador nada. */
export function podeApagarDesenho(desenho, { papel, conta = null }) {
  if (papel === "mestre") return true;
  if (papel !== "jogador") return false;
  return conta != null && desenho?.autor === conta && desenho.camada !== CAMADA_DESENHO.MESTRE;
}

/* ============================================================ */
/* ACERTO: QUAL DESENHO ESTÁ NO PONTO                            */
/* ============================================================ */

function distanciaAoPoligono(pontos, x, y, fechado) {
  let melhor = Infinity;
  const n = pontos.length;
  for (let i = 0; i < n - (fechado ? 0 : 1); i++) {
    melhor = Math.min(melhor, distanciaAoSegmento([x, y], pontos[i], pontos[(i + 1) % n]));
  }
  return n === 1 ? Math.hypot(x - pontos[0][0], y - pontos[0][1]) : melhor;
}

/** A distância do ponto ao traço do desenho, em px da cena. O texto conta pela caixa dele. */
export function distanciaAoDesenho(desenho, x, y, { celula = 100 } = {}) {
  const p = desenho.pontos;
  if (!p?.length) return Infinity;
  switch (desenho.forma) {
    case "retangulo": {
      const [[x0, y0], [x1, y1]] = p.length >= 2 ? p : [p[0], p[0]];
      return distanciaAoPoligono([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], x, y, true);
    }
    case "circulo": {
      const [c, b] = p.length >= 2 ? p : [p[0], p[0]];
      return Math.abs(Math.hypot(x - c[0], y - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1]));
    }
    case "poligono": return distanciaAoPoligono(p, x, y, true);
    case "texto": {
      const tam = celula * 0.35;
      const largura = (desenho.texto ?? "").length * tam * 0.6;
      const dx = Math.max(p[0][0] - x, 0, x - (p[0][0] + largura));
      const dy = Math.max(p[0][1] - tam - y, 0, y - p[0][1]);
      return Math.hypot(dx, dy);
    }
    default: return distanciaAoPoligono(p, x, y, false);
  }
}

/** A caixa do desenho, `[x0, y0, x1, y1]` em px da cena. O texto conta como em `distanciaAoDesenho`. */
export function caixaDoDesenho(desenho, { celula = 100 } = {}) {
  const p = desenho.pontos;
  if (desenho.forma === "texto") {
    const tam = celula * 0.35;
    return [p[0][0], p[0][1] - tam, p[0][0] + (desenho.texto ?? "").length * tam * 0.6, p[0][1] + tam * 0.2];
  }
  if (desenho.forma === "circulo" && p.length >= 2) {
    const r = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
    return [p[0][0] - r, p[0][1] - r, p[0][0] + r, p[0][1] + r];
  }
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]; // um traço tem até 400 pontos
  for (const [x, y] of p) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

/** O desenho mais próximo do ponto dentro da tolerância, entre os que `pode` aceita. O de cima (o último) ganha o empate. */
export function desenhoNoPonto(desenhos, x, y, { tolerancia = 10, celula = 100, pode = () => true, piso = null, primeiroPiso = null } = {}) {
  let achado = null;
  let menor = Infinity;
  for (const d of desenhos ?? []) {
    if ((d.piso ?? primeiroPiso) !== (piso ?? primeiroPiso) || !pode(d)) continue;
    const dist = distanciaAoDesenho(d, x, y, { celula });
    if (dist <= tolerancia && dist <= menor) {
      menor = dist;
      achado = d;
    }
  }
  return achado;
}

/* ============================================================ */
/* NOTA                                                          */
/* ============================================================ */

/** Monta a nota de C-06, solta quando `x` e `y` não vêm. `autor` não é campo da C-06: fica como campo extra, que o normalizador guarda. */
export function montarNota({ id, x = null, y = null, titulo = "", texto = "", publico = PUBLICO.MESTRE, piso = null, autor = null }) {
  if (typeof titulo === "string" && titulo.length > LIMITES_DE_EDICAO.tituloDaNota) return { ok: false, aviso: AVISOS_EDICAO.TEXTO_GRANDE };
  if (typeof texto === "string" && texto.length > LIMITES_DE_EDICAO.textoDaNota) return { ok: false, aviso: AVISOS_EDICAO.TEXTO_GRANDE };
  const nota = normalizarNota({ id, x, y, titulo, texto, publico, piso, autor });
  return nota ? { ok: true, nota } : { ok: false, aviso: AVISOS_EDICAO.NOTA_INVALIDA };
}

const BYTES = new TextEncoder();
/** Quanto as notas soltas compartilhadas ocupam na área de quem as recebe todas, em bytes. */
export const bytesDasSoltas = (notas) => (notas ?? [])
  .filter((n) => notaSolta(n) && n.publico !== PUBLICO.MESTRE)
  .reduce((soma, n) => soma + BYTES.encode(JSON.stringify({ id: n.id, x: null, y: null, titulo: n.titulo, texto: n.texto })).length + 12, 0);

/* Só recusa o que faz a soma crescer: encurtar, apagar e prender passam mesmo acima do teto. */
function conferirSoltas(antes, depois) {
  const soma = bytesDasSoltas(depois);
  if (soma > LIMITES_DE_EDICAO.bytesDasSoltas && soma > bytesDasSoltas(antes)) throw new Error(AVISOS_EDICAO.SOLTAS_DEMAIS);
  return depois;
}

export const passoAdicionarNota = (nota) => (cena) => {
  const lista = cena.notas ?? [];
  if (lista.some((n) => n.id === nota.id)) return cena;
  if (lista.length >= LIMITES_DE_EDICAO.notas) throw new Error(AVISOS_EDICAO.NOTAS_DEMAIS);
  return { ...cena, notas: conferirSoltas(lista, [...lista, nota]) };
};

/**
 * Muda uma nota: título, texto, público, alfinete (`x`, `y` e `piso`, com `x` e `y` nulos para soltar). Os campos passam pelo mesmo normalizador e pelos mesmos tetos.
 * Nota que não existe, ou mudança que deixa tudo igual, não toca a cena.
 */
export const passoEditarNota = (id, mudancas) => (cena) => {
  const lista = cena.notas ?? [];
  const i = lista.findIndex((n) => n.id === id);
  if (i < 0) return cena;
  const r = montarNota({ ...lista[i], ...mudancas, id });
  if (!r.ok) throw new Error(r.aviso);
  if (JSON.stringify(r.nota) === JSON.stringify(lista[i])) return cena;
  return { ...cena, notas: conferirSoltas(lista, lista.map((n, k) => (k === i ? r.nota : n))) };
};

export const passoApagarNota = (id) => (cena) => {
  const lista = cena.notas ?? [];
  const resto = lista.filter((n) => n.id !== id);
  return resto.length === lista.length ? cena : { ...cena, notas: resto };
};

/** Quem edita e apaga uma nota: o Mestre qualquer uma, o jogador só a que ele criou (D-15), o espectador nenhuma. */
export function podeEditarNota(nota, { papel, conta = null }) {
  if (papel === "mestre") return true;
  if (papel !== "jogador") return false;
  return conta != null && nota?.autor === conta;
}

/** A nota que o papel enxerga na tela: o Mestre todas, os outros as de público "todos", as que citam a conta e as próprias. */
export function notaVisivel(nota, { papel, conta = null }) {
  if (papel === "mestre") return true;
  if (nota?.publico === PUBLICO.TODOS) return true;
  if (conta == null) return false;
  return nota?.autor === conta || (Array.isArray(nota?.publico) && nota.publico.includes(conta));
}

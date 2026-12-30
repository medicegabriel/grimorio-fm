/* VTT dos Encontros, a REGRA DA ARTE do token: arte com moldura ou contorno próprio aparece inteira, e a
   foto opaca é recortada em círculo. Revisão visual do VTT, etapa 7B, 2026-12-24.

   Isso é do token redondo, o padrão. No de imagem inteira (`livre`, a forma Original do Mestre, 2026-12-29) a arte nunca é recortada, e
   a forma dele é o retângulo da parte visível dela: `quadroDoToken`.

   A medida fica só na memória, uma por imagem carregada: nada vai para a ficha, para a chave do VTT nem para a Sala, e
   nenhuma mídia sobe de novo. */

export const MODO = Object.freeze({ INTEIRA: "inteira", RECORTADA: "recortada", VAZIA: "vazia" });

const LADO_DA_LEITURA = 256;
const LADO_DO_DESENHO = 512; // a foto da ficha pode ter milhares de px, e o token redesenha
const OPACO = 128; // 50% de opacidade
const FORA_DA_ELIPSE = 0.5; // até esta parte opaca fora da elipse, a arte tem contorno próprio

/**
 * A caixa visível e o modo, a partir dos pontos RGBA. A caixa é o menor retângulo com os pontos de 50% ou mais de opacidade.
 * Quem decide é a parte opaca da caixa que fica fora da elipse inscrita nela: a foto a enche (mesmo com margem transparente
 * ou cantos arredondados), e a moldura redonda, a figura e os espinhos não.
 */
export function medirArte(dados, largura, altura) {
  let [x0, y0, x1, y1] = [largura, altura, -1, -1];
  const opaco = (x, y) => dados[(y * largura + x) * 4 + 3] >= OPACO;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (!opaco(x, y)) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = y;
    }
  }
  if (x1 < 0) return { modo: MODO.VAZIA, caixa: null, fora: 0 };
  const caixa = { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
  let total = 0;
  let cheios = 0;
  for (let y = y0; y <= y1; y++) {
    const dy = ((y + 0.5 - y0) / caixa.altura) * 2 - 1;
    for (let x = x0; x <= x1; x++) {
      const dx = ((x + 0.5 - x0) / caixa.largura) * 2 - 1;
      if (dx * dx + dy * dy <= 1) continue;
      total++;
      if (opaco(x, y)) cheios++;
    }
  }
  const fora = total ? cheios / total : 0;
  return { modo: fora <= FORA_DA_ELIPSE ? MODO.INTEIRA : MODO.RECORTADA, caixa, fora };
}

const tamanhoDe = (img) => ({ largura: img.naturalWidth || img.width || 0, altura: img.naturalHeight || img.height || 0 });

function numCanvas(img, lado, qualidade, opcoes) {
  const { largura, altura } = tamanhoDe(img);
  const escala = Math.min(1, lado / Math.max(largura, altura));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(largura * escala));
  canvas.height = Math.max(1, Math.round(altura * escala));
  const c = canvas.getContext("2d", opcoes);
  c.imageSmoothingQuality = qualidade;
  c.drawImage(img, 0, 0, canvas.width, canvas.height);
  return { canvas, c };
}

/** Os pontos da imagem reduzida. Lança quando a imagem não deixa ler (outro site, sem permissão). */
function lerPontos(img) {
  const { canvas, c } = numCanvas(img, LADO_DA_LEITURA, "medium", { willReadFrequently: true });
  return { dados: c.getImageData(0, 0, canvas.width, canvas.height).data, largura: canvas.width, altura: canvas.height };
}

const medidas = new WeakMap(); // imagem -> o que `arteDoRetrato` devolve

/**
 * `{ modo, caixa, imagem, largura, altura, legivel }`, com `caixa` em px de `imagem`, que é a do retrato ou uma redução dela.
 * Uma leitura por imagem, seja qual for o número de tokens. A imagem que não deixa ler vira recorte em círculo.
 */
export function arteDoRetrato(img, ler = lerPontos) {
  if (!img) return null;
  const pronta = medidas.get(img);
  if (pronta) return pronta;
  const inteira = tamanhoDe(img);
  let lida = null;
  try {
    const p = ler(img);
    lida = { ...medirArte(p.dados, p.largura, p.altura), sx: p.largura, sy: p.altura };
  } catch { /* sem os pontos: círculo */ }
  let imagem = img;
  if (Math.max(inteira.largura, inteira.altura) > LADO_DO_DESENHO) {
    try { imagem = numCanvas(img, LADO_DO_DESENHO, "high").canvas; } catch { /* fica a original */ }
  }
  const { largura, altura } = tamanhoDe(imagem);
  const caixa = lida?.caixa ? {
    x: (lida.caixa.x / lida.sx) * largura, y: (lida.caixa.y / lida.sy) * altura,
    largura: (lida.caixa.largura / lida.sx) * largura, altura: (lida.caixa.altura / lida.sy) * altura,
  } : { x: 0, y: 0, largura, altura };
  const arte = Object.freeze({ modo: lida?.modo ?? MODO.RECORTADA, caixa, imagem, largura, altura, legivel: Boolean(lida) });
  medidas.set(img, arte);
  return arte;
}

/**
 * A forma do token de imagem inteira: `{ x, y }`, a parte do lado dele que a imagem ocupa em cada eixo, com o maior em 1. Null quando a
 * forma é o círculo: o token redondo, o que ainda não tem a imagem (aparece a inicial) e a imagem toda transparente.
 */
export function quadroDoToken(t) {
  const arte = t.livre ? arteDoRetrato(t.retrato) : null;
  if (!arte || arte.modo === MODO.VAZIA) return null;
  const { largura, altura } = arte.caixa;
  const maior = Math.max(largura, altura);
  return { x: largura / maior, y: altura / maior };
}

/** Os tokens com o `quadro` de cada um. Sem nenhum de imagem inteira volta a MESMA lista. */
export const comQuadros = (tokens) => (tokens.some((t) => t.livre) ? tokens.map((t) => {
  const quadro = quadroDoToken(t);
  return quadro ? { ...t, quadro } : t;
}) : tokens);

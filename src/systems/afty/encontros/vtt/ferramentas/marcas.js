/* VTT dos Encontros, as MARCAS que as ferramentas põem por cima do mapa: o contorno do que está selecionado, a alça que se
   arrasta e a etiqueta com a medida. Desenhar, Área e Medir usam as mesmas (autor, 2026-12-25).

   Só importa as cores do token selecionado (`telas/medidas-do-token.js`, folha), para a seleção ter uma cara só no mapa
   inteiro. Tudo em px da TELA, e por isso igual em qualquer zoom. */

import { CLARO_DA_MARCA, CONTORNO } from "../telas/medidas-do-token.js";

/** O alcance do clique, em px da tela: a folga da linha fina, no mouse e no dedo (alvo de 44 px). */
export const alcanceDoClique = (toque) => (toque ? 22 : 12);

const linha = (forma, cor, largura, extra) => ({
  tipo: forma.tipo, pontos: forma.pontos, cor, preenchimento: 0, largura, larguraNaTela: true, tracejado: false, ...extra,
});

/** A forma com base escura por baixo, para aparecer em mapa claro e escuro. */
export const comBase = (forma, cor, extra = {}) => [linha(forma, CONTORNO, 5), linha(forma, cor, 2, extra)];

/** O contorno do que está selecionado: fino, claro e neutro, como o do token. */
export const contornoClaro = (forma) => comBase(forma, CLARO_DA_MARCA);

/** Uma alça redonda no ponto. */
export function alca(ponto, tinta = CLARO_DA_MARCA) {
  const bola = (raioNaTela, cor) => ({ tipo: "circulo", pontos: [ponto], raioNaTela, cor, preenchimento: 1, largura: 0 });
  return [bola(8, CONTORNO), bola(5.5, tinta)];
}

const NA_BORDA = 110; // px: menos que isto até a borda, e a etiqueta passa para o outro lado
const NO_TOPO = { mouse: 40, dedo: 100 };

/**
 * Onde a etiqueta fica em volta do ponto que a pessoa aponta: `{ dx, dy, alinha }`, em px da tela. No mouse, acima e à direita,
 * porque a seta do cursor desce para esse lado. No dedo, bem acima dele. Perto da borda ela vira para dentro da tela.
 */
export function lugarDaEtiqueta(tela, tamanho, toque = false) {
  const { x = 0, y = 0 } = tela ?? {};
  const largura = tamanho?.largura > 0 ? tamanho.largura : Infinity;
  const perto = { esquerda: x < NA_BORDA, direita: largura - x < NA_BORDA };
  if (toque) {
    if (y < NO_TOPO.dedo) return perto.direita ? { dx: -44, dy: 0, alinha: "direita" } : { dx: 44, dy: 0, alinha: "esquerda" };
    if (perto.esquerda) return { dx: 0, dy: -60, alinha: "esquerda" };
    return { dx: 0, dy: -60, alinha: perto.direita ? "direita" : "centro" };
  }
  const dy = y < NO_TOPO.mouse ? 32 : -20;
  return perto.direita ? { dx: -14, dy, alinha: "direita" } : { dx: 14, dy, alinha: "esquerda" };
}

/** O texto numa caixa escura, do mesmo tamanho em qualquer zoom. Os dois desenhistas a desenham como a da régua. */
export const etiqueta = (ponto, texto, lugar) => ({ tipo: "etiqueta", pontos: [ponto], texto, lugar });

/* VTT dos Encontros, as MEDIDAS do que o mapa desenha em volta do token: os anéis da vez e da seleção e a ponta.
   Revisão visual do VTT, lote 2, 2026-12-24 (_revisao-visual-vtt-20261222/maquetes/final-arte).

   FOLHA, zero imports. Uma conta só para os dois desenhistas, para a imagem do token e para a câmera, que precisa saber
   quanto o token ocupa. Tudo em px da TELA, a partir do centro do token. `d` é o lado do token na tela. */

export const CONTORNO = "#020617"; // a base escura que separa o desenho do mapa, claro ou escuro
export const CLARO_DA_MARCA = "#f8fafc"; // o tracejado de quem os jogadores não veem

const CIMA = -Math.PI / 2;
const TRACOS_DA_VEZ = 8;
const CHEIO = 0.62; // quanto de cada pedaço da vez é traço

/**
 * O que marca a vez e a seleção, em arcos `{ r, de, ate, largura, contorno }` na ordem de pintar (`contorno` é a base
 * escura, o resto leva a cor de destaque) e a `ponta` da vez, três pontos `[x, y]`, ou null.
 *
 * A seleção é contínua e colada. A vez é tracejada, mais longe, com a ponta em cima. As duas juntas não se tocam.
 * `fora` é o raio da borda de fora do token. `alcance` é até onde os anéis vão, e `topo` inclui a ponta.
 */
export function marcasDoToken({ d, fora = d / 2, vez = false, selecionado = false }) {
  const arcos = [];
  let alcance = fora;
  let topo = fora;
  let ponta = null;
  if (selecionado) {
    const r = fora + 3.5;
    const volta = [CIMA, CIMA + Math.PI * 2];
    arcos.push({ r, de: volta[0], ate: volta[1], largura: 6.6, contorno: true }, { r, de: volta[0], ate: volta[1], largura: 3.2, contorno: false });
    alcance = topo = fora + 7;
  }
  if (vez) {
    const r = fora + (selecionado ? 12 : 8);
    const passo = (Math.PI * 2) / TRACOS_DA_VEZ;
    const meio = (passo * CHEIO) / 2;
    for (const contorno of [true, false]) {
      for (let i = 0; i < TRACOS_DA_VEZ; i++) {
        const centro = CIMA + passo * (i + 0.5); // o vão fica embaixo da ponta
        const sobra = contorno ? 1.7 / r : 0;
        arcos.push({ r, de: centro - meio - sobra, ate: centro + meio + sobra, largura: contorno ? 7 : 3.6, contorno });
      }
    }
    alcance = r + 3.5;
    const q = Math.min(18, Math.max(6, d * 0.16));
    const base = -r - 4;
    ponta = [[-q, base - q * 1.25], [q, base - q * 1.25], [0, base]];
    topo = r + 4 + q * 1.25 + 1.2;
  }
  return { arcos, ponta, alcance, topo };
}

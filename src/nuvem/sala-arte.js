/* A ARTE DO MAPA NA SALA: o modo por Sala e o endereço do bloco mascarado (VTT dos Encontros, T-69, 2026-12-21).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seção 4.9, decisão D-19 = A (Estrito por padrão).

   TOPO LEVE, só `sala-midia.js` (FOLHA): os Controles da Sala e a tela do jogador usam sem baixar o recorte (`sala-mascara.js`).

   O MODO mora em `documento.regras.arteDoMapa`, que só os Mestres leem e que vale para o aparelho que estiver projetando.
   Só o valor "padrao" escrito liga o Padrão. Ausente ou desconhecido, vale o Estrito.

   O CAMINHO do bloco mascarado é FIXO por conta e bloco (docs/a-fazer.md, T-33, saída A): o arquivo novo vai por cima do
   anterior e não soma de novo na cota. Por isso o endereço não diz se a arte mudou: quem mostra nunca guarda por endereço, e
   relê quando chega o evento `EVENTO_DA_MASCARA` no tópico pessoal da conta. */

import { caminhoDaVista } from "./sala-midia.js";

export const ARTE_DO_MAPA = Object.freeze({ ESTRITO: "estrito", PADRAO: "padrao" });

/** O evento de Broadcast que avisa a conta. O corpo é `{ cenaId, piso, blocos: [índices] }`. */
export const EVENTO_DA_MASCARA = "mascara";

/** A parte `<máscara>` do caminho. O banco exige oito hexadecimais ou mais, e ela não muda nunca. */
export const MASCARA_FIXA = "00000000";

/** O caminho do bloco mascarado de uma conta, sempre o mesmo. Null com um id que o banco recusaria. */
export const caminhoMascarado = ({ sala, conta, cenaId, piso, bloco }) => caminhoDaVista(sala, conta, cenaId, piso, bloco, MASCARA_FIXA);

/** O modo de um documento do Encontro. */
export const arteDoMapa = (documento) => (documento?.regras?.arteDoMapa === ARTE_DO_MAPA.PADRAO ? ARTE_DO_MAPA.PADRAO : ARTE_DO_MAPA.ESTRITO);

/**
 * O Encontro com o modo trocado, para o `atualizar` da lista da Sala. O banco recusa `regras` sem um `modo` de movimento
 * válido, então o documento que ainda não tem regras ganha as que o banco já usa por padrão.
 */
export function comArteDoMapa(encontro, modo) {
  if (!encontro || arteDoMapa(encontro) === (modo === ARTE_DO_MAPA.PADRAO ? modo : ARTE_DO_MAPA.ESTRITO)) return encontro;
  const { arteDoMapa: _antes, ...regras } = { modo: "naVez", excecoes: {}, ...encontro.regras };
  return { ...encontro, regras: modo === ARTE_DO_MAPA.PADRAO ? { ...regras, arteDoMapa: modo } : regras };
}

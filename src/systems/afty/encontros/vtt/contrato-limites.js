/* VTT dos Encontros, CONTRATO C-20: os limites da importação e da exportação de cenas.
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.6, 3.9 e 4.4 (a tabela de C-20).

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa a guarda é T-59
   (`importar/limites.js`): ler o cabeçalho da imagem sem decodificar, contar a descompressão, o
   orçamento do lote, uma imagem por vez. T-20, T-23, T-24, T-25 e T-26 usam. Aqui moram só os
   números, os avisos e a regra de comparação, para todos lerem o mesmo valor.

   UNIDADES, escolhidas por T-03 porque a tabela não as fixa: MB é 1.048.576 bytes. 67 MP é
   8192 x 8192 (67.108.864), como os 16,8 MP da Cópia para a Sala são 4096 x 4096 na mesma tabela.
   Um teto literal de 67.000.000 recusaria um mapa de 8192 x 8192. Os 200 MP do lote são o valor
   inicial que T-59 mede, e ficam em 200.000.000.

   Passar de qualquer teto recusa com o aviso do item, e nada é gravado. Valor igual ao teto passa. */

export const MB = 1024 * 1024;

export const LIMITES_IMPORTACAO = Object.freeze({
  /** Arquivo, conferido antes de ler. */
  arquivoBytes: 150 * MB,
  /** Importação somada, antes de ler o primeiro arquivo. */
  importacaoBytes: 300 * MB,
  /** JSON sem a imagem, antes do `JSON.parse`. */
  jsonSemImagemBytes: 20 * MB,
  /** Imagem decodificada, estimada pelo comprimento do base64 vezes 3/4, antes do `atob`. */
  imagemDecodificadaBytes: 50 * MB,
  /** Pixels de uma imagem, pelo cabeçalho, antes de decodificar. */
  pixels: 8192 * 8192,
  /** Lado da imagem, pelo cabeçalho. */
  ladoPx: 16_384,
  /** Paredes, portais e luzes, somados em todos os pisos do lote, depois do parse e antes de gravar. */
  paredes: 20_000,
  portais: 2_000,
  luzes: 500,
  /** Pacote `.grimorio-cena` descomprimido, contado nos bytes que saem do `DecompressionStream`. */
  pacoteDescomprimidoBytes: 400 * MB,
  /** Pixels somados do lote, pelos cabeçalhos, antes da primeira imagem. */
  pixelsDoLote: 200_000_000,
});

/** A Versão para Jogadores que vai para a Sala (não é recusa: é o tamanho a que a cópia é reduzida). */
export const COPIA_PARA_SALA = Object.freeze({ ladoPx: 4096, pixels: 4096 * 4096 });

export const AVISOS_IMPORTACAO = Object.freeze({
  ARQUIVO_GRANDE: "Arquivo Grande Demais",
  IMPORTACAO_GRANDE: "Importação Grande Demais",
  IMAGEM_GRANDE: "Imagem Grande Demais",
  ELEMENTOS_DEMAIS: "Elementos Demais",
  VERSAO_NAO_SUPORTADA: "Versão Não Suportada",
  IMAGEM_INVALIDA: "Imagem Inválida",
  DIMENSAO_NAO_CONFERE: "Dimensão Não Confere",
  PACOTE_GRANDE: "Pacote Grande Demais",
  ARQUIVO_INVALIDO: "Arquivo Inválido",
});

/** O aviso de cada teto. */
export const AVISO_DO_LIMITE = Object.freeze({
  arquivoBytes: AVISOS_IMPORTACAO.ARQUIVO_GRANDE,
  importacaoBytes: AVISOS_IMPORTACAO.IMPORTACAO_GRANDE,
  jsonSemImagemBytes: AVISOS_IMPORTACAO.ARQUIVO_GRANDE,
  imagemDecodificadaBytes: AVISOS_IMPORTACAO.IMAGEM_GRANDE,
  pixels: AVISOS_IMPORTACAO.IMAGEM_GRANDE,
  ladoPx: AVISOS_IMPORTACAO.IMAGEM_GRANDE,
  paredes: AVISOS_IMPORTACAO.ELEMENTOS_DEMAIS,
  portais: AVISOS_IMPORTACAO.ELEMENTOS_DEMAIS,
  luzes: AVISOS_IMPORTACAO.ELEMENTOS_DEMAIS,
  pacoteDescomprimidoBytes: AVISOS_IMPORTACAO.PACOTE_GRANDE,
  pixelsDoLote: AVISOS_IMPORTACAO.IMPORTACAO_GRANDE,
});

/** Os bytes que um base64 de tal comprimento dá ao decodificar, sem decodificar (comprimento vezes 3/4). */
export const bytesDoBase64 = (comprimento) => (Number.isInteger(comprimento) && comprimento > 0 ? Math.floor((comprimento * 3) / 4) : 0);

/**
 * O aviso de um teto passado, ou null. Valor que não é número inteiro e não negativo também recusa,
 * com o aviso do item: dado crítico inválido nunca passa por suposição.
 */
export function avisoDoLimite(chave, valor) {
  const limite = LIMITES_IMPORTACAO[chave];
  if (limite === undefined) return null;
  if (!Number.isInteger(valor) || valor < 0) return AVISO_DO_LIMITE[chave];
  return valor > limite ? AVISO_DO_LIMITE[chave] : null;
}

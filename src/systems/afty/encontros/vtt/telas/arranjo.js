/* VTT dos Encontros, o ARRANJO da moldura flutuante: as contas que dizem que ilha aparece, com o quê e em que tamanho de
   mapa. Revisão visual, etapa 11, 2026-12-24.

   FOLHA, zero imports. Quem mede é ./ilhas.jsx, e a medida é sempre a da raiz da moldura, nunca a da janela nem a de uma
   peça que muda de tamanho com o próprio arranjo. */

/** Abaixo destes tamanhos é celular, que segue na moldura fixa até a etapa 16. */
export const CELULAR = Object.freeze({ largura: 640, altura: 560 });

/**
 * O que muda com o tamanho do mapa, em px. `dedo` é o ponteiro de toque.
 * - `leiaute`: "ilhas" ou "celular"
 * - `painel`: "lado", ou "baixo" (entre as duas colunas, até 40% da altura)
 * - `painelAcima`: o painel termina acima da ilha do turno, mesmo sem cruzar com ela
 * - `turnoInteiro`: Nova Rodada, Configurações do Encontro e Encerrar fora do Mais
 * - `trilhoInteiro`: Importar Mapa, Cenas Salvas, Regiões e Macros fora do Mais
 * - `cameraInteira`: Centralizar na Vez e Seguir Token na ilha da câmera
 */
export function arranjar({ largura, altura, dedo = false }) {
  return {
    leiaute: largura < CELULAR.largura || altura < CELULAR.altura ? "celular" : "ilhas",
    painel: largura < 900 ? "baixo" : "lado",
    painelAcima: largura < 1240,
    duasColunas: largura >= 740 && largura < 900,
    turnoInteiro: largura >= 1360,
    salaInteira: largura >= 900,
    nomeDaCena: largura >= 700,
    trilhoInteiro: altura >= 660,
    cameraInteira: altura >= (dedo ? 720 : 620),
  };
}

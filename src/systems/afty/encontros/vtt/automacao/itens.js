/* VTT dos Encontros, AUTOMAÇÃO: o carregador dos itens. Tarefa T-37, 2026-12-08.

   A tela (T-19) importa ESTE arquivo, uma vez, e nunca os itens um a um: a seção 6.3 fecha
   EncontroTela.jsx e LutaDoMestre.jsx depois de T-19, e os itens (T-38 a T-42) chegam depois dela.
   Cada item se registra sozinho ao ser avaliado (`registrarItem` de ./registro.js).

   REGISTRO COMPARTILHADO, SÓ POR ACRÉSCIMO: cada tarefa de item acrescenta aqui UMA linha com o import
   do próprio arquivo, numa edição só, relendo o arquivo antes, sem tocar a linha de outra tarefa.
   O arquivo do item importa só ./registro.js e o que ele precisar do motor, nunca a tela.

   Revelar ao Ser Visto (T-17) registra de um módulo da linha principal, não de dentro do Worker de
   visão: o Worker tem a própria cópia do registro, e a tela não a enxerga. */

export * from "./registro.js";

/* Itens, um por linha, em ordem de tarefa. */
import "./area.js"; // T-39: área em vários alvos e alvos pelo mapa (o gabarito escolhe os alvos e alimenta a barra de grupo)
import "./alcance.js"; // T-38: alcance e linha de visão (avisam Fora de Alcance e Sem Linha de Visão)
import "./ataque.js"; // T-40: ataque, crítico, TR, dano por tipo, tipo entre motores, dano e cura, custos de PE e buffs em aliados
import "./cobertura.js"; // T-41: cobertura, camuflagem e flanco (sugere a posição do alvo para o ataque)
import "./reacoes.js"; // T-42: reações pelo mapa (o Ataque de Oportunidade vira pedido a quem controla o inimigo, nunca golpe)

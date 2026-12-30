/* VTT dos Encontros, o carregador das FERRAMENTAS do mapa. Tarefa T-11, 2026-12-08.

   A moldura importa ESTE arquivo, uma vez. Cada ferramenta (medir de T-16, névoa manual de T-15, desenhar
   de T-22) mora no próprio arquivo e se registra sozinha ao ser avaliada (`registrarFerramenta` de
   ../telas/encaixes.js).

   REGISTRO COMPARTILHADO, SÓ POR ACRÉSCIMO: cada tarefa acrescenta UMA linha com o import do próprio
   arquivo, numa edição só, relendo antes, sem tocar a linha de outra tarefa. */

export { registrarFerramenta, ferramentas } from "../telas/encaixes.js";

/* Ferramentas, uma por linha, em ordem de tarefa. */
import "./medir.js"; // T-15
import "./area.js"; // T-15
import "./desenhar.js"; // T-15
import "./notas.js"; // T-15, o Prender no Mapa do painel Notas
import "./ping.js"; // T-15
import "./painel.js"; // T-15, o painel Ferramentas
import "./paredes-e-luzes.js"; // T-16
import "./nevoa.js"; import "./revelar-ao-ser-visto.js"; // T-17: a névoa manual e o item Revelar ao Ser Visto

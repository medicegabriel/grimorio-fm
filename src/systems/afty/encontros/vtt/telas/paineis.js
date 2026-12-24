/* VTT dos Encontros, o carregador dos PAINÉIS e das AÇÕES DA BARRA. Tarefa T-11, 2026-12-08.

   A moldura importa ESTE arquivo, uma vez, e nunca os painéis um a um: a seção 6.3 fecha a moldura depois
   de T-48, e painel novo (T-15, T-17, T-22, T-45) chega por aqui. Cada um se registra sozinho ao ser
   avaliado (`registrarPainel` e `registrarAcaoDaBarra` de ./encaixes.js).

   REGISTRO COMPARTILHADO, SÓ POR ACRÉSCIMO: cada tarefa acrescenta UMA linha com o import do próprio
   arquivo de registro, numa edição só, relendo antes, sem tocar a linha de outra tarefa. O arquivo
   registrado fica pequeno: o componente do painel entra por `carregar: () => import(...)`. */

export * from "./encaixes.js";

/* Painéis e ações, um por linha, em ordem de tarefa. */
import "./importacao.js"; // T-22
import "./previa-de-jogador.js"; // T-54
import "./notas-e-materiais.js"; // T-45
import "./livros.js"; // Livros nas ferramentas, 2026-12-24

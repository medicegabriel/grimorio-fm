/* VTT dos Encontros, o carregador dos ITENS DE FORA do menu do token. Tarefa T-13, 2026-12-09.

   O menu (./MenuDoToken.jsx) importa ESTE arquivo, uma vez. Cada item de fora (Delegar Meu Personagem, Retomar
   Controle e Devolver Controle, de T-34) mora no próprio arquivo e se registra sozinho ao ser avaliado
   (`registrarItemDoMenu` de ./menu-do-token.js).

   REGISTRO COMPARTILHADO, SÓ POR ACRÉSCIMO: cada tarefa acrescenta UMA linha com o import do próprio arquivo, numa
   edição só, relendo antes, sem tocar a linha de outra tarefa. */

export { registrarItemDoMenu, itensDoEncaixe, assinarItensDoMenu } from "./menu-do-token.js";

/* Itens, um por linha, em ordem de tarefa. */
import "./item-atacar.js"; // T-38, T-41 e T-42: Atacar abre o ataque no mapa (alcance, cobertura e automação)
import "./item-ligar-ficha.js"; // Ligar Ficha ao token que nasceu sem uma (2026-12-29)
import "./item-imagem.js"; // Formato e Trocar Imagem, em qualquer token (2026-12-29)
import "./item-delegacao.js"; // T-34: Delegar, Retomar Controle, Devolver Controle, Revogar Delegação e Intervir (só na Sala)

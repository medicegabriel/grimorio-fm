/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.12",
    titulo: "Pedidos no Encontro",
    notas: [
      { data: "2026-12-22", texto: "Aceitar um pedido de jogador que não muda nada, como um dano todo absorvido pela Redução de Dano, agora tira o pedido da fila e mostra o motivo." },
    ],
  },
  {
    versao: "0.19.11",
    titulo: "Depois do Fim do Encontro",
    notas: [
      { data: "2026-12-22", texto: "Na Sala, o Encontro Finalizado continua com o botão da Sala, para você poder fechá-la depois de Encerrar." },
      { data: "2026-12-22", texto: "O Registro da Sala agora marca (Crítico) nas rolagens de dano críticas." },
    ],
  },
];

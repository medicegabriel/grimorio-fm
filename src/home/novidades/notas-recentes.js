/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.13",
    titulo: "Limites de Segurança",
    notas: [
      { data: "2026-12-23", texto: "A nuvem da sua conta agora tem um espaço máximo, bem acima do que se usa hoje. Se ele encher, o painel da Conta avisa Nuvem Cheia e o que não subir fica só neste aparelho. Libere espaço antes de sair da conta." },
      { data: "2026-12-23", texto: "Na Sala, cada conta pode abrir até 10 Salas novas por dia e ter até 30 guardadas, e o chat tem um limite de mensagens por pessoa. Isso protege o site contra quem tentar sobrecarregá-lo." },
    ],
  },
  {
    versao: "0.19.12",
    titulo: "Pedidos no Encontro",
    notas: [
      { data: "2026-12-22", texto: "Aceitar um pedido de jogador que não muda nada, como um dano todo absorvido pela Redução de Dano, agora tira o pedido da fila e mostra o motivo." },
    ],
  },
];

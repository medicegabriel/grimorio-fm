/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.21.0",
    titulo: "Apoie o Projeto",
    notas: [
      { data: "2026-12-26", texto: "O menu ganhou o botão Apoie no APOIA.se, que abre a campanha do projeto." },
      { data: "2026-12-26", texto: "Quem apoia o projeto ganha mais espaço para as imagens das Salas. Use Ativar Meu Apoio, entrando com o mesmo e-mail do seu apoio.", onde: "Menu Conta" },
    ],
  },
  {
    versao: "0.19.13",
    titulo: "Limites de Segurança",
    notas: [
      { data: "2026-12-23", texto: "A nuvem da sua conta agora tem um espaço máximo, bem acima do que se usa hoje. Se ele encher, o painel da Conta avisa Nuvem Cheia e o que não subir fica só neste aparelho. Libere espaço antes de sair da conta." },
      { data: "2026-12-23", texto: "Na Sala, cada conta pode abrir até 10 Salas novas por dia e ter até 30 guardadas, e o chat tem um limite de mensagens por pessoa. Isso protege o site contra quem tentar sobrecarregá-lo." },
    ],
  },
];

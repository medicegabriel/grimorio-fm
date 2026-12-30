/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.22.0",
    titulo: "Apoie o Projeto",
    notas: [
      { data: "2026-12-30", texto: "O menu ganhou o botão Apoie no APOIA.se, que abre a campanha do projeto." },
      { data: "2026-12-30", texto: "Quem apoia o projeto ganha mais espaço para as imagens das Salas e pode ter mais Salas abertas. Use Ativar Meu Apoio, entrando com o mesmo e-mail do seu apoio.", onde: "Menu Conta" },
    ],
  },
  {
    versao: "0.21.0",
    titulo: "Mapa nas Salas",
    notas: [
      { data: "2026-12-30", texto: "Encontros e Salas agora ficam juntos na página inicial. Dali você cria uma Sala, copia o convite, vê quanto ela já ocupa e volta para o jogo." },
      { data: "2026-12-30", texto: "O mapa saiu do teste. Toda Sala nova de Jogador ou de Criatura já nasce com ele. Salas abertas antes continuam sem mapa, então crie uma nova para usar." },
      { data: "2026-12-30", texto: "As Salas ficam abertas até você fechar, e cada conta pode ter até 5. Depois de fechada, a Sala é apagada em 14 dias." },
      { data: "2026-12-30", texto: "No computador, solte uma imagem em cima do mapa e escolha se ela vira cenário ou token. A gaveta de baixo guarda os mapas, tokens e imagens do seu aparelho, prontos para arrastar." },
      { data: "2026-12-30", texto: "Um token não precisa mais de ficha. Coloque só o nome, com ou sem imagem, e use Ligar Ficha no menu do token quando quiser." },
      { data: "2026-12-30", texto: "No menu do token você troca a imagem e escolhe entre Redondo e Original, que mostra a imagem inteira." },
      { data: "2026-12-30", texto: "Se o mapa ficou com as casas do tamanho errado, use Ajustar Grade. Não precisa importar de novo, e os tokens, as paredes e a névoa continuam lá." },
      { data: "2026-12-30", texto: "Quem joga ataca direto no mapa, com o botão direito no alvo. O pedido de dano aparece por cima do mapa do Mestre, que aceita ou recusa ali mesmo." },
    ],
  },
];

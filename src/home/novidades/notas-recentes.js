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
    versao: "0.21.2",
    titulo: "Apagar Encontro",
    notas: [
      { data: "2026-12-30", texto: "Ao apagar um Encontro que está em uma Sala com mapa, a confirmação mostrava uma contagem errada, como 0 Combatentes. Agora ela avisa que o Encontro sai da sua lista e que a Sala continua aberta." },
    ],
  },
];

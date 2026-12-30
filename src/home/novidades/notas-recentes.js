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
    versao: "0.21.1",
    titulo: "Salas Fechadas",
    notas: [
      { data: "2026-12-30", texto: "Fechar uma Sala com imagem em algum token ou com imagem em Materiais voltou a trazer o mapa e as imagens para o seu aparelho. Antes isso parava com um aviso errado de falta de espaço. Se uma Sala sua ficou assim, abra Encontros e Salas antes da data que aparece nela." },
    ],
  },
];

/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.9",
    titulo: "Convite do Balanceamento Visível",
    notas: [
      { data: "2026-12-17", texto: "O convite Incluir Fichas Já Salvas, que pede ajuda para balancear o sistema, ficava escondido atrás do menu lateral no computador. Agora ele aparece inteiro ao lado do menu.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.19.8",
    titulo: "Fichas Enviadas Atualizadas Sozinhas",
    notas: [
      { data: "2026-12-16", texto: "Para quem ajuda a balancear o sistema, as fichas de Jogador que já tinham sido enviadas passam sozinhas para o resumo novo na próxima vez que você abrir a página de Jogador, uma por vez e sem atrapalhar o uso. Cada ficha vai uma vez só, e nada sai se você desligou a coleta.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
];

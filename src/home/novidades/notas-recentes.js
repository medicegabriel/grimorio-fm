/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.21.2",
    titulo: "Apagar Encontro",
    notas: [
      { data: "2026-12-30", texto: "Ao apagar um Encontro que está em uma Sala com mapa, a confirmação mostrava uma contagem errada, como 0 Combatentes. Agora ela avisa que o Encontro sai da sua lista e que a Sala continua aberta." },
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

/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.6",
    titulo: "Medidor e Interruptores no Tema da Ficha",
    notas: [
      { data: "2026-12-16", texto: "Na Ficha, um CSS Personalizado agora pode ganhar um medidor: um fio logo abaixo do nome que você arrasta para o visual mudar aos poucos, de uma ponta à outra. A posição fica guardada na ficha e viaja com ela.", onde: { rotulo: "Ficha do Jogador", href: "/Jogador" } },
      { data: "2026-12-16", texto: "O CSS também pode pedir até quatro interruptores, botões ao lado do nome que ligam e desligam partes do tema, como um efeito que só aparece quando você quiser." },
    ],
  },
  {
    versao: "0.19.5",
    titulo: "Piso de Reversão das Salas Modelo 2",
    notas: [
      { data: "2026-12-15", texto: "Esta versão é o piso de reversão das Salas modelo 2. Ela mantém essas Salas jogáveis na Visão Compacta, inclusive quando o mapa estiver desligado. Enquanto houver uma Sala modelo 2 aberta, o site só pode voltar até esta versão." },
    ],
  },
];

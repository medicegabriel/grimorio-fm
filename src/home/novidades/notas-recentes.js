/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.7",
    titulo: "Resumo de Balanceamento Mais Completo",
    notas: [
      { data: "2026-12-16", texto: "Para quem aceitou ajudar a balancear o sistema, o resumo enviado ao salvar uma ficha de Jogador ficou mais completo: agora ele traz as escolhas feitas dentro das habilidades e dos equipamentos, o que a ficha recebe sem escolher, o que ela ainda poderia pegar e os números calculados, como Vida, Energia e Defesa. Continua sem nome, texto, imagem ou a ficha inteira, e a política de privacidade foi atualizada com a lista completa.", onde: { rotulo: "Política de Privacidade", href: "/privacidade.html" } },
      { data: "2026-12-16", texto: "O convite Incluir Fichas Já Salvas aparece mais uma vez, para quem quiser mandar também as fichas antigas no resumo novo." },
    ],
  },
  {
    versao: "0.19.6",
    titulo: "Medidor e Interruptores no Tema da Ficha",
    notas: [
      { data: "2026-12-16", texto: "Na Ficha, um CSS Personalizado agora pode ganhar um medidor: um fio logo abaixo do nome que você arrasta para o visual mudar aos poucos, de uma ponta à outra. A posição fica guardada na ficha e viaja com ela.", onde: { rotulo: "Ficha do Jogador", href: "/Jogador" } },
      { data: "2026-12-16", texto: "O CSS também pode pedir até quatro interruptores, botões ao lado do nome que ligam e desligam partes do tema, como um efeito que só aparece quando você quiser." },
    ],
  },
];

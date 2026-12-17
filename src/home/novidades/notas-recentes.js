/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.8",
    titulo: "Fichas Enviadas Atualizadas Sozinhas",
    notas: [
      { data: "2026-12-16", texto: "Para quem ajuda a balancear o sistema, as fichas de Jogador que já tinham sido enviadas passam sozinhas para o resumo novo na próxima vez que você abrir a página de Jogador, uma por vez e sem atrapalhar o uso. Cada ficha vai uma vez só, e nada sai se você desligou a coleta.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },
  {
    versao: "0.19.7",
    titulo: "Resumo de Balanceamento Mais Completo",
    notas: [
      { data: "2026-12-16", texto: "Para quem aceitou ajudar a balancear o sistema, o resumo enviado ao salvar uma ficha de Jogador ficou mais completo: agora ele traz as escolhas feitas dentro das habilidades e dos equipamentos, o que a ficha recebe sem escolher, o que ela ainda poderia pegar e os números calculados, como Vida, Energia e Defesa. Continua sem nome, texto, imagem ou a ficha inteira, e a política de privacidade foi atualizada com a lista completa.", onde: { rotulo: "Política de Privacidade", href: "/privacidade.html" } },
      { data: "2026-12-16", texto: "O convite Incluir Fichas Já Salvas aparece mais uma vez, para quem quiser mandar também as fichas antigas no resumo novo." },
    ],
  },
];

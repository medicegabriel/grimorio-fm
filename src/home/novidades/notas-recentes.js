/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.4",
    titulo: "Era de Ouro com o Visual do Site e Classe na Identidade",
    notas: [
      { data: "2026-12-10", texto: "No computador, a lista de fichas e os Encontros da Era de Ouro ganharam o mesmo visual de Jogador e Criatura, com a barra lateral do site. No celular nada muda.", onde: { rotulo: "Era de Ouro", href: "/EraDeOuro" } },
      { data: "2026-12-10", texto: "No criador do Jogador, do Afty e da Era de Ouro, a Especialização agora também se escolhe na aba Identidade, logo depois dos Valores Básicos. As Habilidades e o resto da classe continuam na aba Especializações.", onde: { rotulo: "Criador, Identidade", href: "/Jogador" } },
      { data: "2026-12-10", texto: "Enquanto o personagem não tem Especialização, a prévia do criador mostra o aviso Sem Especialização. Um clique nele leva até a escolha." },
    ],
  },
  /* 0.19.3 é o PISO DE REVERSÃO do VTT dos Encontros: o front-end nunca volta para um build anterior a ela. */
  {
    versao: "0.19.3",
    titulo: "Piso de Reversão",
    notas: [
      { data: "2026-12-08", texto: "Uma preparação para as próximas versões do site, sem mudança nas telas. Esta versão passa a ser o piso de reversão: se uma atualização futura precisar ser desfeita, o site não volta para antes dela." },
    ],
  },
];

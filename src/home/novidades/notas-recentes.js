/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  /* 0.19.3 é o PISO DE REVERSÃO do VTT dos Encontros: o front-end nunca volta para um build anterior a ela. */
  {
    versao: "0.19.3",
    titulo: "Piso de Reversão",
    notas: [
      { data: "2026-12-08", texto: "Uma preparação para as próximas versões do site, sem mudança nas telas. Esta versão passa a ser o piso de reversão: se uma atualização futura precisar ser desfeita, o site não volta para antes dela." },
    ],
  },
  {
    versao: "0.19.2",
    titulo: "Mais Proteção para a Conta",
    notas: [
      { data: "2026-12-07", texto: "Mais uma proteção para quem usa conta, pensada para as próximas versões do site: uma aba que já abriu nesta versão, se ficar esquecida aberta quando o site for atualizado de novo, não apaga da sua conta o que só a versão mais nova sabe ler. Quando essa aba é atualizada, ela baixa o que mudou nesse meio tempo. Abas abertas antes desta versão ainda não têm essa proteção." },
      { data: "2026-12-07", texto: "Se numa visita o navegador não conseguir abrir o que o site guarda no aparelho, o que você mudar ainda vai para a sua conta, mas os pedidos para apagar ficam retidos nessa visita e nada some da conta. Antes, uma lista com uma ou duas fichas podia sumir da conta e dos seus outros aparelhos." },
    ],
  },
];

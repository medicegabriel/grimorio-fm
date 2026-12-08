/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.2",
    titulo: "Mais Proteção para a Conta",
    notas: [
      { data: "2026-12-07", texto: "Mais uma proteção para quem usa conta, pensada para as próximas versões do site: uma aba que já abriu nesta versão, se ficar esquecida aberta quando o site for atualizado de novo, não apaga da sua conta o que só a versão mais nova sabe ler. Quando essa aba é atualizada, ela baixa o que mudou nesse meio tempo. Abas abertas antes desta versão ainda não têm essa proteção." },
      { data: "2026-12-07", texto: "Se numa visita o navegador não conseguir abrir o que o site guarda no aparelho, o que você mudar ainda vai para a sua conta, mas os pedidos para apagar ficam retidos nessa visita e nada some da conta. Antes, uma lista com uma ou duas fichas podia sumir da conta e dos seus outros aparelhos." },
    ],
  },
  {
    versao: "0.19.1",
    titulo: "Ficha Mais Rápida e Alma ao Subir de Nível",
    notas: [
      { data: "2026-12-05", texto: "A ficha responde mais rápido ao voltar para a aba Habilidades e ao tocar em botões que mudam o combate, como Em Combate e Encerrar Meu Turno. A diferença aparece mais no celular e em fichas com muitas habilidades." },
      { data: "2026-12-05", texto: "Quando a Alma máxima sobe, como ao ganhar um nível, a Vida máxima e o Estado da Alma já usam o valor novo assim que a ficha abre. Antes a barra mostrava a Alma cheia, mas a Vida e o Estado ainda seguiam o máximo anterior." },
    ],
  },
];

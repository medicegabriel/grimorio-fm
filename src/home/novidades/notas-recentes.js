/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.16",
    titulo: "Ajuda entre Aliados",
    notas: [
      { data: "2026-11-28", texto: "No Encontro, as habilidades que ajudam um aliado, como as curas com alvo, agora deixam escolher quem recebe entre os aliados do seu lado. O Desfazer volta tudo, inclusive o que você gastou.", onde: { rotulo: "Encontros", href: "/Encontros" } },
      { data: "2026-11-28", texto: "O Pacote para Aliados agora pode dar Vida Temporária e Energia Temporária. Quem recebe ganha ao ativar o pacote, e o que sobrar sai quando o pacote acaba.", onde: { rotulo: "Ficha, Efeitos, Para Aliados" } },
      { data: "2026-11-28", texto: "Na Sala, usar uma habilidade no personagem de outro jogador vira um pedido. O dono aceita ou recusa, o Mestre confirma, e o custo só sai depois do aceite." },
    ],
  },
  {
    versao: "0.14.6",
    titulo: "Raio Negro Começa no Primeiro Kokusen",
    notas: [
      { data: "2026-11-27", texto: "No personagem, pegar a aptidão Raio Negro não aumenta mais a Energia sozinho. Use o botão Primeiro Kokusen, junto do Dano na aba Ações da ficha ou na aba Aptidões do criador. Com a aptidão, você ganha Energia igual ao seu Nível e 1 Nível de Aptidão em Aura. Sem ela, ganha metade do Nível em Energia. Se o personagem já tinha a aptidão, marque o botão uma vez e confira os Níveis de Aptidão no criador: o ponto livre que ela dava virou o nível em Aura.", onde: { rotulo: "Jogador", href: "/Jogador" } },
    ],
  },

];

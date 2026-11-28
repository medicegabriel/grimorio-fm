/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.16.1",
    titulo: "Cura na Ficha do Encontro",
    notas: [
      { data: "2026-11-28", texto: "Na aba Ações da ficha do Encontro, o nome das habilidades de Cura fica legível e o seletor de aliado aparece abaixo dos controles da habilidade.", onde: { rotulo: "Encontros", href: "/Encontros" } },
    ],
  },
  {
    versao: "0.16",
    titulo: "Ajuda entre Aliados",
    notas: [
      { data: "2026-11-28", texto: "No Encontro, as habilidades que ajudam um aliado, como as curas com alvo, agora deixam escolher quem recebe entre os aliados do seu lado. O Desfazer volta tudo, inclusive o que você gastou.", onde: { rotulo: "Encontros", href: "/Encontros" } },
      { data: "2026-11-28", texto: "O Pacote para Aliados agora pode dar Vida Temporária e Energia Temporária. Quem recebe ganha ao ativar o pacote, e o que sobrar sai quando o pacote acaba.", onde: { rotulo: "Ficha, Efeitos, Para Aliados" } },
      { data: "2026-11-28", texto: "Na Sala, usar uma habilidade no personagem de outro jogador vira um pedido. O dono aceita ou recusa, o Mestre confirma, e o custo só sai depois do aceite." },
    ],
  },
];

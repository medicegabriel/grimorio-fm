/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.5",
    titulo: "Piso de Reversão das Salas Modelo 2",
    notas: [
      { data: "2026-12-15", texto: "Esta versão é o piso de reversão das Salas modelo 2. Ela mantém essas Salas jogáveis na Visão Compacta, inclusive quando o mapa estiver desligado. Enquanto houver uma Sala modelo 2 aberta, o site só pode voltar até esta versão." },
    ],
  },
  {
    versao: "0.19.4",
    titulo: "Era de Ouro com o Visual do Site e Classe na Identidade",
    notas: [
      { data: "2026-12-10", texto: "No computador, a lista de fichas e os Encontros da Era de Ouro ganharam o mesmo visual de Jogador e Criatura, com a barra lateral do site. No celular nada muda.", onde: { rotulo: "Era de Ouro", href: "/EraDeOuro" } },
      { data: "2026-12-10", texto: "No criador do Jogador, do Afty e da Era de Ouro, a Especialização agora também se escolhe na aba Identidade, logo depois dos Valores Básicos. As Habilidades e o resto da classe continuam na aba Especializações.", onde: { rotulo: "Criador, Identidade", href: "/Jogador" } },
      { data: "2026-12-10", texto: "Enquanto o personagem não tem Especialização, a prévia do criador mostra o aviso Sem Especialização. Um clique nele leva até a escolha." },
    ],
  },
];

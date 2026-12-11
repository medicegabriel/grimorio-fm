/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.19.1",
    titulo: "Era de Ouro com o Visual do Site e Classe na Identidade",
    notas: [
      { data: "2026-12-05", texto: "No computador, a lista de fichas e os Encontros da Era de Ouro ganharam o mesmo visual de Jogador e Criatura, com a barra lateral do site. No celular nada muda.", onde: { rotulo: "Era de Ouro", href: "/EraDeOuro" } },
      { data: "2026-12-05", texto: "No criador do Jogador, do Afty e da Era de Ouro, a Especialização agora também se escolhe na aba Identidade, logo depois dos Valores Básicos. As Habilidades e o resto da classe continuam na aba Especializações.", onde: { rotulo: "Criador, Identidade", href: "/Jogador" } },
      { data: "2026-12-05", texto: "Enquanto o personagem não tem Especialização, a prévia do criador mostra o aviso Sem Especialização. Um clique nele leva até a escolha." },
    ],
  },
  {
    versao: "0.19",
    titulo: "Mercado da Guilda e Temas de Jujutsu Kaisen",
    notas: [
      { data: "2026-12-04", texto: "Na Era de Ouro, a aba Propriedades do personagem ganhou o Mercado. Compre armas, uniformes, escudos, kits de ferramenta e itens pelo preço da Guilda. O valor sai da Carteira e o item vai direto para o inventário.", onde: { rotulo: "Era de Ouro, Propriedades", href: "/EraDeOuro" } },
      { data: "2026-12-04", texto: "No Mercado também dá para subir o Grau de uma arma, escudo ou uniforme que você já tem, inclusive pulando graus. Você paga a soma dos graus do caminho." },
      { data: "2026-12-04", texto: "Embaixo do Mercado fica o Registro de Compras, com busca, filtro por categoria e ordem por data ou valor. Cada compra também aparece nos Gastos da Carteira, e o botão Desfazer devolve o dinheiro e tira o item." },
      { data: "2026-12-04", texto: "Na Era de Ouro, o personagem pode equipar uma quantidade de acessórios igual ao seu Bônus de Treinamento. O Talento Costas Largas continua somando 2." },
      { data: "2026-12-04", texto: "Na Era de Ouro, o painel Aparência da ficha ganhou oito modelos inspirados em Jujutsu Kaisen: Gojo, Sukuna, Itadori, Megumi, Nobara, Nanami, Geto e Yuta. Cada um muda as cores e a fonte e traz efeitos que reagem à ficha, como o Vazio Infinito do Gojo durante a Expansão de Domínio e a borda que avermelha com a Vida baixa. O Itadori vira Sukuna quando a Transformação liga.", onde: { rotulo: "Menu da ficha, Aparência", href: "/EraDeOuro" } },
    ],
  },
];

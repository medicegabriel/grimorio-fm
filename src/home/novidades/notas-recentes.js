/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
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
  {
    versao: "0.18.1",
    titulo: "Ajustes na Ficha, na Sala e na Biblioteca",
    notas: [
      { data: "2026-12-03", texto: "Com conta, a biblioteca mostra Carregando Fichas da Nuvem enquanto suas fichas chegam, em vez de uma lista vazia. Se a leitura falhar, aparece Fichas da Nuvem Não Carregaram com o botão Tentar de Novo. Continuar no Aparelho mostra as fichas que já estão neste aparelho." },
      { data: "2026-12-03", texto: "Na Sala, quem a criou e volta pelo link num aparelho onde o Encontro ainda não chegou vê Carregando o Encontro. Se ele não chegar, aparece Encontro Indisponível Neste Aparelho com o botão Controles da Sala, onde dá para Fechar a Sala." },
      { data: "2026-12-03", texto: "No criador, os efeitos de um Feitiço Auxiliar de Técnica Máxima com vários efeitos agora aceitam a escolha de nível, até o Nível 5.", onde: { rotulo: "Criador, Feitiços" } },
      { data: "2026-12-02", texto: "Na ficha do Lutador, a Vida Temporária do Fluxo agora entra sozinha no começo de cada rodada, já na primeira rodada do combate. O dano gasta essa reserva antes da Vida." },
      { data: "2026-12-02", texto: "No resumo dos Feitiços de Dano com Somente Condição, as condições duram uma rodada a mais, e a condição liberada pelo nível acima dura uma rodada. As condições Extremas não ganham a rodada extra." },
      { data: "2026-12-02", texto: "No criador, a aba Heranças dos Shikigamis agora aparece para quem tem a técnica Dez Sombras, mesmo só com Shikigamis comuns.", onde: { rotulo: "Criador, Invocações" } },
      { data: "2026-12-02", texto: "Abrir uma Criatura Base agora só mostra a ficha do livro, sem criar uma cópia na sua biblioteca. O que você mudar no painel vale até sair da ficha. Para guardar uma cópia, use Duplicar ou Clonar e Editar.", onde: { rotulo: "Criatura, Criaturas Base", href: "/Criatura" } },
      { data: "2026-12-02", texto: "Na ficha da Criatura do Livro 2.5.2 com Imunidades Espirituais, a imunidade agora aparece como Venenos Mundanos, como no livro, no lugar de Venenoso." },
      { data: "2026-12-02", texto: "Na biblioteca, o filtro de Origem ganhou a opção Usuário de Maldições." },
    ],
  },
];

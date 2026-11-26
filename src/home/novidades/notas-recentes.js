/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.15",
    titulo: "Criar Homebrew e Temas que Reagem",
    notas: [
      { data: "2026-11-28", texto: "Na aba Addons do criador, o botão Criar Homebrew monta seu próprio conteúdo por formulário, sem escrever código: talentos, aptidões, armas, escudos, uniformes, origens com clãs, treinamentos e mais.", onde: { rotulo: "Criador, Outros, Addons" } },
      { data: "2026-11-28", texto: "O homebrew avisa quando um número passa do que o livro costuma dar, e pode ser reaberto para editar depois." },
      { data: "2026-11-28", texto: "Temas de duas faces podem virar sozinhos quando uma Transformação é ligada na aba Efeitos, e voltar quando ela desliga." },
      { data: "2026-11-28", texto: "O tema da ficha agora pode mudar de cor, ganhar brilho ou efeito quando a Vida cai, quando a ficha está morrendo, em combate ou com uma Condição.", onde: { rotulo: "Ficha, Aparência" } },
    ],
  },
  {
    versao: "0.14",
    titulo: "Novidades na Página Inicial",
    notas: [
      { data: "2026-11-27", texto: "Agora você acompanha na página inicial o que mudou e o que foi corrigido no site, com a data de cada atualização.", onde: { rotulo: "Novidades", href: "#novidades" } },
    ],
  },
];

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
    versao: "0.15",
    titulo: "Criar Homebrew e Temas que Reagem",
    notas: [
      { data: "2026-11-28", texto: "Na aba Addons do criador, o botão Criar Homebrew monta seu próprio conteúdo por formulário, sem escrever código: talentos, aptidões, armas, escudos, uniformes, origens com clãs, treinamentos e mais.", onde: { rotulo: "Criador, Outros, Addons" } },
      { data: "2026-11-28", texto: "O homebrew avisa quando um número passa do que o livro costuma dar, e pode ser reaberto para editar depois." },
      { data: "2026-11-28", texto: "Temas de duas faces podem virar sozinhos quando uma Transformação é ligada na aba Efeitos, e voltar quando ela desliga." },
      { data: "2026-11-28", texto: "O tema da ficha agora pode mudar de cor, ganhar brilho ou efeito quando a Vida cai, quando a ficha está morrendo, em combate ou com uma Condição.", onde: { rotulo: "Ficha, Aparência" } },
    ],
  },
];

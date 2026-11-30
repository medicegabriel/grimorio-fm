/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.18",
    titulo: "Conjurador do Eclesiastes",
    notas: [
      { data: "2026-11-30", texto: "Personagens e Criaturas do Eclesiastes ganharam novos poderes de Conjurador. Escolha uma Afinidade e veja na ficha como os poderes mudam seus Feitiços.", onde: { rotulo: "Eclesiastes", href: "/Eclesiastes" } },
      { data: "2026-11-30", texto: "No Eclesiastes, os bônus das classes agora somam no Acerto, na Defesa, no Dano e nas Perícias.", onde: { rotulo: "Eclesiastes", href: "/Eclesiastes" } },
      { data: "2026-11-30", texto: "A ficha e o Encontro do Eclesiastes têm Descanso Curto e Descanso Longo. O Curto recupera parte da Vida e da Energia. O Longo recupera mais e devolve todos os usos.", onde: { rotulo: "Eclesiastes", href: "/Eclesiastes" } },
    ],
  },
  {
    versao: "0.17",
    titulo: "Mais Espaço para Fichas",
    notas: [
      { data: "2026-11-28", texto: "O site agora guarda suas fichas, encontros e addons num espaço bem maior do navegador. Quem estava perto do limite de memória ganha folga, e nada precisa ser feito: tudo muda de lugar sozinho na próxima vez que você abrir o site." },
      { data: "2026-11-28", texto: "A barra de Uso de Memória passa a mostrar o espaço real disponível no seu navegador." },
      { data: "2026-11-28", texto: "Rascunhos e anotações de fichas que você já apagou são limpos sozinhos, no aparelho e na sua conta." },
    ],
  },
];

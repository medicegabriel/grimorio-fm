/* As Novidades que aparecem abertas na página inicial (2026-11-27). Entram no pacote da Central, então ficam só as duas
   versões mais novas: ao publicar uma versão, ponha-a no topo daqui e passe a mais antiga para o topo de
   `notas-anteriores.js`. Publicar só mudança confirmada, escrita para quem usa o site. `data` em AAAA-MM-DD, da mais
   nova para a mais antiga. */
export const NOVIDADES_RECENTES = [
  {
    versao: "0.16.2",
    titulo: "Proteção das Fichas na Conta",
    notas: [
      { data: "2026-11-28", texto: "Proteção extra para quem usa conta: se um aparelho mostrar a lista de fichas vazia por engano, nada é apagado da sua conta, e as fichas continuam a salvo nos outros aparelhos." },
    ],
  },
  {
    versao: "0.16.1",
    titulo: "Cura na Ficha do Encontro",
    notas: [
      { data: "2026-11-28", texto: "Na aba Ações da ficha do Encontro, o nome das habilidades de Cura fica legível e o seletor de aliado aparece abaixo dos controles da habilidade.", onde: { rotulo: "Encontros", href: "/Encontros" } },
    ],
  },

];

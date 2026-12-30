/* O livro aberto pelo mapa dos Encontros. FOLHA, zero imports: quem abre é o painel Livros do VTT, e quem mostra é
   `LivrosDoSite.jsx`, fora do mapa, para a leitura continuar quando o mapa fecha. */

let livro = null; // um item de PDF_DOCS, ou null
const ouvintes = new Set();

/** Cada chamada é um pedido novo: escolher de novo o livro minimizado o restaura. */
export function abrirLivro(item) {
  livro = item ? { ...item } : null;
  for (const f of ouvintes) f();
}
export const livroAberto = () => livro;
export function assinarLivro(f) {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

import { useState, useSyncExternalStore } from "react";
import PdfFab from "../components/PdfFab";
import PdfViewerModal from "../components/PdfViewerModal";
import { abrirLivro, assinarLivro, livroAberto } from "./livro-aberto";

/* O botão flutuante dos Livros e o livro aberto pelo mapa dos Encontros. O botão é da 2.5.2 e não muda. Com o mapa aberto
   o CSS esconde só o envoltório, e o `PdfFab` nunca desmonta: ele guarda o livro que a pessoa abriu antes. */
export default function LivrosDoSite() {
  const livro = useSyncExternalStore(assinarLivro, livroAberto);
  const [minimizado, setMinimizado] = useState(null); // o pedido que foi minimizado
  return (
    <>
      <div className="botao-dos-livros"><PdfFab /></div>
      <PdfViewerModal
        doc={livro}
        minimized={livro !== null && minimizado === livro}
        onToggleMinimize={() => setMinimizado((m) => (m === livro ? null : livro))}
        onClose={() => abrirLivro(null)}
      />
    </>
  );
}

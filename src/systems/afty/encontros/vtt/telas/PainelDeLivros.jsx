import { FileText } from "lucide-react";
import { PDF_DOCS } from "../../../../../components/fm-docs.js";
import { abrirLivro } from "../../../../../home/livro-aberto.js";

export default function PainelDeLivros({ fechar }) {
  return (
    <div className="vtt-livros">
      {PDF_DOCS.map((livro) => (
        <button key={livro.id} type="button" className="vtt-botao" onClick={() => { abrirLivro(livro); fechar(); }}>
          <FileText size={18} aria-hidden="true" /><span>{livro.label}</span>
        </button>
      ))}
    </div>
  );
}

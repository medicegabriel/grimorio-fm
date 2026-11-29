import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useCamadaDeVoltar } from "./camadas";
import "./celular.css";

/**
 * A folha de baixo do celular: o painel que sobe da borda inferior, com véu atrás.
 * É o lugar do menu, da escolha e do formulário curto no telefone (D-87), onde um
 * menu suspenso de computador abriria cortado ou longe do dedo.
 *
 * Fecha pelo véu, pelo Esc e pelo Voltar do aparelho (é uma camada da pilha, camadas.js).
 * Ao abrir, o foco vai para a própria folha, e não para um campo, para o teclado do
 * celular não subir sozinho. Ao fechar, o foco volta para quem abriu.
 *
 * `dentro` e `classe` (a Ficha, etapa E5): o portal vai para dentro de outro elemento, embrulhado numa classe, para os tokens e o CSS
 * do tema valerem na folha. Sem eles, vai para o `<body>` com os tokens do tema Padrão como reserva.
 */
export default function FolhaInferior({ aberta, onFechar, titulo, rotulo, children, dentro = null, classe = null, conterFoco = false }) {
  const painel = useRef(null);
  const fechar = useRef(onFechar);
  useEffect(() => { fechar.current = onFechar; });
  useCamadaDeVoltar(aberta, () => fechar.current?.());

  useEffect(() => {
    if (!aberta) return undefined;
    const antes = document.activeElement;
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    painel.current?.focus({ preventScroll: true });
    const tecla = (e) => {
      if (e.key === "Escape") fechar.current?.();
      if (!conterFoco || e.key !== "Tab" || !painel.current) return;
      const alvos = [...painel.current.querySelectorAll("button, a[href], input, select, textarea, [tabindex]")]
        .filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
      const primeiro = alvos[0], ultimo = alvos.at(-1);
      const atual = document.activeElement;
      if (!primeiro || !painel.current.contains(atual) || atual === painel.current
        || (e.shiftKey ? atual === primeiro : atual === ultimo)) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primeiro)?.focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = rolagem;
      if (antes && typeof antes.focus === "function") antes.focus({ preventScroll: true });
    };
  }, [aberta, conterFoco]);

  if (!aberta || typeof document === "undefined") return null;
  const conteudo = (
    <>
      <div className="fm-folha-veu" onClick={() => fechar.current?.()} aria-hidden="true" />
      <div
        ref={painel}
        className="fm-folha"
        role="dialog"
        aria-modal="true"
        aria-label={rotulo ?? titulo}
        tabIndex={-1}
      >
        <div className="fm-folha-alca" aria-hidden="true" />
        {titulo && <div className="fm-folha-titulo">{titulo}</div>}
        {children}
      </div>
    </>
  );
  return createPortal(classe ? <div className={classe}>{conteudo}</div> : conteudo, dentro ?? document.body);
}

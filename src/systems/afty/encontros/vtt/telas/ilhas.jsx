import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";
import { useCamadaDeVoltar } from "../../../../../celular/camadas.js";
import { useDevolverFoco } from "./usar-ilhas.js";

/* VTT dos Encontros, as ILHAS da moldura flutuante do Mestre. Revisão visual, etapa 11, 2026-12-24.

   Só entra com a chave `afty_mapa_moldura_aparelho_v1` em `flutuante` (./preferencia.js). A MolduraDoMapa continua dona do
   estado: aqui moram as peças, e o que as mede fica em ./usar-ilhas.js. O que cada tamanho mostra é conta de ./arranjo.js. */

const VAO = 8; // entre o botão e a lista, e entre a lista e a borda do mapa

/**
 * O Mais de uma ilha: os itens que não couberam, com nome. A lista abre ao `lado` do botão ("direita") ou em "cima" dele, e
 * mora na raiz da moldura, porque a ilha rola e a cortaria. `itens` são `{ id, rotulo, icone, motivo, ativo, fazer }`, e
 * `aoEscolher(sair, fazer)` espera a lista sair do histórico antes de fazer.
 */
export function Mais({ itens, lado, dentro, aoEscolher, rotulo }) {
  const [aberto, setAberto] = useState(false);
  const botao = useRef(null);
  const lista = useRef(null);
  const fechar = () => setAberto(false);
  useCamadaDeVoltar(aberto, fechar);
  useDevolverFoco(aberto, botao);

  useLayoutEffect(() => {
    const el = lista.current;
    if (!aberto || !el || !dentro) return undefined;
    const acertar = () => {
      const r = dentro.getBoundingClientRect();
      const b = botao.current.getBoundingClientRect();
      const [x, y] = lado === "cima"
        ? [b.left + b.width / 2 - r.left - el.offsetWidth / 2, b.top - r.top - el.offsetHeight - VAO]
        : [b.right - r.left + VAO, b.top + b.height / 2 - r.top - el.offsetHeight / 2];
      el.style.left = `${Math.max(VAO, Math.min(x, r.width - el.offsetWidth - VAO))}px`;
      el.style.top = `${Math.max(VAO, Math.min(y, r.height - el.offsetHeight - VAO))}px`;
    };
    acertar();
    el.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
    const observador = new ResizeObserver(acertar);
    observador.observe(el);
    observador.observe(dentro);
    return () => observador.disconnect();
  }, [aberto, lado, dentro]);

  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => {
      if (!lista.current?.contains(e.target) && !botao.current?.contains(e.target)) setAberto(false);
    };
    document.addEventListener("pointerdown", fora, true);
    return () => document.removeEventListener("pointerdown", fora, true);
  }, [aberto]);

  const teclar = (e) => {
    if (e.key !== "Escape" || !aberto) return;
    e.stopPropagation(); // o Esc da moldura limparia a seleção junto
    fechar();
  };
  const sairDoFoco = (e) => {
    if (e.relatedTarget && !lista.current?.contains(e.relatedTarget) && e.relatedTarget !== botao.current) fechar();
  };
  return (
    <>
      <button
        ref={botao} type="button" className="vtt-botao" aria-label={rotulo} title={rotulo} aria-expanded={aberto}
        data-aceso={itens.some((i) => i.ativo) ? "sim" : undefined} onKeyDown={teclar} onClick={() => setAberto(!aberto)}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>
      {aberto && dentro && createPortal(
        <div ref={lista} className="vtt-mais" role="group" aria-label={rotulo} onKeyDown={teclar} onBlur={sairDoFoco}>
          {itens.map((i) => (
            <button
              key={i.id} type="button" className="vtt-botao" title={i.motivo ?? undefined} disabled={Boolean(i.motivo)} aria-pressed={i.ativo}
              onClick={() => aoEscolher(fechar, i.fazer)}
            >
              <i.icone size={18} aria-hidden="true" /><span>{i.rotulo}</span>
            </button>
          ))}
        </div>,
        dentro,
      )}
    </>
  );
}

const Rotulado = ({ item, classe, ...resto }) => (
  <button type="button" className={classe} title={item.motivo ?? undefined} disabled={Boolean(item.motivo)} onClick={item.fazer} {...resto}>
    <item.icone size={18} aria-hidden="true" /><span>{item.rotulo}</span>
  </button>
);

/** A barra do celular (etapa 16): quatro itens com nome. O que abre a folha leva `aberto`, e o que se usa no mapa leva `ativo`. */
export function BarraFixa({ itens }) {
  return (
    <nav className="vtt-fixa vtt-ilha" aria-label="Ferramentas">
      {itens.map((i) => (
        <Rotulado
          key={i.id} item={i} classe="vtt-botao" aria-pressed={i.aberto === undefined ? i.ativo : undefined} aria-expanded={i.aberto}
          data-aceso={i.aberto || i.aceso ? "sim" : undefined}
        />
      ))}
    </nav>
  );
}

/** O Mais do celular, em grupos com título. `daSala` são os botões da Sala, que chegam prontos, no fim do último grupo. */
export function GruposDaFolha({ grupos, daSala = null }) {
  return (
    <div className="vtt-aba-corpo vtt-mais-da-folha">
      {grupos.map((g, i) => (
        <section key={g.titulo} aria-label={g.titulo}>
          <strong>{g.titulo}</strong>
          <div>
            {g.itens.map((x) => <Rotulado key={x.id} item={x} classe="vtt-botao" aria-pressed={x.ativo} />)}
            {i === grupos.length - 1 && daSala}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Os grupos de botões de uma ilha, com um traço entre eles. */
export function Grupos({ grupos, children }) {
  return grupos.map((g, i) => (
    <Fragment key={g[0]?.id ?? i}>
      {i > 0 && <span className="vtt-separador" aria-hidden="true" />}
      {g.map(children)}
    </Fragment>
  ));
}

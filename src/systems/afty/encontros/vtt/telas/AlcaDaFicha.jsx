import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gravarLarguraDaFicha, lerLarguraDaFicha } from "./preferencia.js";

/* VTT dos Encontros, a ALÇA que alarga o painel com a Ficha (2026-12-30): arrastar a borda esquerda, ou as setas com ela em
   foco. Dois cliques voltam ao tamanho de sempre. Vale por aparelho.

   Durante o arrasto a largura vai direto na variável `--vtt-ficha` do painel, sem render: a Ficha inteira desenharia a cada
   passo. Quem a mostra, e só quando o painel tem a Ficha, é o vtt.css. */

export const LARGURA_MINIMA = 430; // a menor com que a Ficha já abria
const SOBRA_DO_MAPA = 420; // o mapa, o trilho e a câmera que continuam à vista (o mesmo número do `max-width` do vtt.css)
const PASSO = 40;

const maxima = () => Math.max(LARGURA_MINIMA, window.innerWidth - SOBRA_DO_MAPA);

/** Põe a largura no painel da alça e devolve o número que coube. Null tira, e volta o tamanho do vtt.css. */
function aplicar(alca, px) {
  const painel = alca?.parentElement;
  if (!painel) return null;
  if (px === null) {
    painel.style.removeProperty("--vtt-ficha");
    return null;
  }
  const certa = Math.round(Math.min(maxima(), Math.max(LARGURA_MINIMA, px)));
  painel.style.setProperty("--vtt-ficha", `${certa}px`);
  return certa;
}

export default function AlcaDaFicha() {
  const alca = useRef(null);
  const arrasto = useRef(null);
  const [largura, setLargura] = useState(() => lerLarguraDaFicha());

  const guardar = (px) => {
    setLargura(px);
    gravarLarguraDaFicha(px);
  };

  useLayoutEffect(() => { aplicar(alca.current, largura); }, [largura]);
  // Sair no meio do arrasto (o painel fechou) guarda o que já estava na tela.
  useEffect(() => () => { if (arrasto.current?.atual) gravarLarguraDaFicha(arrasto.current.atual); }, []);

  const comecar = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    arrasto.current = { x: e.clientX, de: e.currentTarget.parentElement.offsetWidth, atual: null };
  };
  const mover = (e) => {
    const a = arrasto.current;
    if (a) a.atual = aplicar(alca.current, a.de + (a.x - e.clientX)); // o painel mora à direita: puxar para a esquerda alarga
  };
  const soltar = () => {
    const a = arrasto.current;
    arrasto.current = null;
    if (a?.atual) guardar(a.atual);
  };
  const teclar = (e) => {
    const passo = e.key === "ArrowLeft" ? PASSO : e.key === "ArrowRight" ? -PASSO : 0;
    if (!passo) return;
    e.preventDefault();
    e.stopPropagation(); // as setas na moldura andam com o token
    const atual = aplicar(alca.current, e.currentTarget.parentElement.offsetWidth + passo);
    if (atual) guardar(atual);
  };

  return (
    <div
      ref={alca} className="vtt-alca" role="separator" aria-orientation="vertical" aria-label="Largura da Ficha" tabIndex={0}
      title="Arraste para Mudar a Largura" onPointerDown={comecar} onPointerMove={mover} onPointerUp={soltar}
      onPointerCancel={soltar} onDoubleClick={() => { aplicar(alca.current, null); guardar(null); }} onKeyDown={teclar}
    />
  );
}

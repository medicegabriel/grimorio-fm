import { useLayoutEffect, useState } from "react";
import { arranjar } from "./arranjo.js";

/* VTT dos Encontros, o que MEDE a moldura flutuante (./ilhas.jsx). Revisão visual, etapa 11, 2026-12-24. */

/** O arranjo para o tamanho de agora, medido na raiz da moldura. `null` com a moldura fixa. */
export function useArranjo(raizRef, ligada, dedo) {
  const [arranjo, setArranjo] = useState(null);
  useLayoutEffect(() => {
    const el = raizRef.current;
    if (!ligada || !el) {
      setArranjo(null);
      return undefined;
    }
    const medir = () => {
      const { width, height } = el.getBoundingClientRect();
      const novo = arranjar({ largura: width, altura: height, dedo });
      // Arrastar a janela só renderiza de novo quando algum limite é cruzado.
      setArranjo((a) => (JSON.stringify(a) === JSON.stringify(novo) ? a : novo));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [raizRef, ligada, dedo]);
  return arranjo;
}

/* Quem abriu recebe o foco de volta quando a peça some e o foco caiu no corpo da página (norma D-72). O efeito é de
   leiaute para ler o foco antes de a peça aberta levá-lo para dentro dela. */
export function useDevolverFoco(aberto, reserva) {
  useLayoutEffect(() => {
    if (!aberto) return undefined;
    const antes = document.activeElement;
    const deReserva = reserva.current;
    return () => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const alvo = antes && antes !== document.body && antes.isConnected ? antes : deReserva;
      alvo?.focus({ preventScroll: true });
    };
  }, [aberto, reserva]);
}

/**
 * Marca na raiz (`data-turno-cruza`) que o painel e a ilha do turno dividem a mesma faixa de largura. O painel então termina
 * acima dela. Medido, porque a largura da ilha segue o nome de quem está na vez e a do painel segue a aba. A marca não muda
 * largura nenhuma, e por isso não oscila.
 */
export function useCruzamento(raizRef, ligada, painel) {
  useLayoutEffect(() => {
    const raiz = raizRef.current;
    if (!ligada || !raiz) return undefined;
    const pecas = [".vtt-painel", ".vtt-turno"].map((s) => raiz.querySelector(s));
    const medir = () => {
      const [p, t] = pecas.map((e) => e?.getBoundingClientRect());
      raiz.toggleAttribute("data-turno-cruza", Boolean(p && t) && p.left < t.right + 8 && p.right > t.left - 8);
    };
    medir();
    const observador = new ResizeObserver(medir);
    for (const e of [raiz, ...pecas]) if (e) observador.observe(e);
    return () => {
      observador.disconnect();
      raiz.removeAttribute("data-turno-cruza");
    };
  }, [raizRef, ligada, painel]);
}

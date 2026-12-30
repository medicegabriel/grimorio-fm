import { useEffect, useRef, useState } from "react";
import { comecouAArrastar } from "../gaveta.js";

/* VTT dos Encontros, ARRASTAR E SOLTAR (2026-12-28): o arquivo que vem do computador e a peça que sai da gaveta. */

const comArquivos = (e) => [...(e.dataTransfer?.types ?? [])].includes("Files");
/* O campo de arquivo do navegador aceita o soltar sozinho. */
const temDono = (e) => e.defaultPrevented || Boolean(e.target?.closest?.('input[type="file"]'));

/** Um arquivo solto fora do lugar abriria no lugar do site, e a mesa cairia. Só arquivos: texto e link seguem com o navegador. */
export function useSemSairDaPagina() {
  useEffect(() => {
    const segurar = (e) => {
      if (!comArquivos(e) || temDono(e)) return;
      e.preventDefault();
      if (e.type === "dragover") e.dataTransfer.dropEffect = "none";
    };
    window.addEventListener("dragover", segurar);
    window.addEventListener("drop", segurar);
    return () => { window.removeEventListener("dragover", segurar); window.removeEventListener("drop", segurar); };
  }, []);
}

/**
 * Soltar arquivos em qualquer lugar da tela. Volta `true` enquanto um arquivo está por cima dela. Com um diálogo aberto não recebe:
 * o que está embaixo dele não é alvo. `aoSoltar(arquivos, { x, y })` recebe o ponto da janela.
 */
export function useSoltarArquivos(ligado, aoSoltar) {
  const [porCima, setPorCima] = useState(false);
  const receber = useRef(aoSoltar);
  useEffect(() => { receber.current = aoSoltar; });
  useEffect(() => {
    if (!ligado) return undefined;
    const livre = (e) => comArquivos(e) && !temDono(e) && !document.querySelector(".ec-veu, .vtt-calibrar");
    // O `dragover` repete enquanto o arquivo está na janela. Sem ele por um instante, o arquivo saiu ou foi cancelado com Esc.
    let prazo = null;
    const saiu = () => { clearTimeout(prazo); setPorCima(false); };
    const sobre = (e) => {
      if (!livre(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setPorCima(true);
      clearTimeout(prazo);
      prazo = setTimeout(saiu, 400);
    };
    const soltou = (e) => {
      if (!livre(e)) return;
      e.preventDefault();
      saiu();
      const arquivos = [...e.dataTransfer.files];
      if (arquivos.length) receber.current(arquivos, { x: e.clientX, y: e.clientY });
    };
    const fora = (e) => { if (!e.relatedTarget) saiu(); };
    const ouvintes = [["dragenter", sobre], ["dragover", sobre], ["drop", soltou], ["dragleave", fora]];
    for (const [nome, f] of ouvintes) document.addEventListener(nome, f);
    return () => { saiu(); for (const [nome, f] of ouvintes) document.removeEventListener(nome, f); };
  }, [ligado]);
  return ligado && porCima;
}

/**
 * Arrastar uma peça com o mouse ou a caneta. No dedo a fila da gaveta rola, então o toque é outro gesto (tocar na peça e no mapa).
 * `prender(peca)` dá o `onPointerDown` do botão. `aoMover(peca, ponto)`, `aoSoltar(peca, ponto)` e `aoLargar()` recebem pontos da
 * janela, e o clique que o navegador manda depois do arrasto é engolido. Esc e a janela sem foco cancelam. Volta
 * `{ prender, peca, de }`, com a peça na mão e de onde ela saiu.
 */
export function useArrastarPeca({ aoMover, aoSoltar, aoLargar }) {
  const [naMao, setNaMao] = useState(null);
  const fazer = useRef({});
  useEffect(() => { fazer.current = { aoMover, aoSoltar, aoLargar }; });
  const parar = useRef(null);
  useEffect(() => () => parar.current?.(), []);
  const prender = (peca) => (e) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const de = { x: e.clientX, y: e.clientY };
    let andando = false;
    const semClique = (c) => { c.preventDefault(); c.stopPropagation(); };
    const mover = (m) => {
      if (m.pointerId !== e.pointerId) return;
      if (!andando) {
        if (!comecouAArrastar(de, m.clientX, m.clientY)) return;
        andando = true;
        window.addEventListener("click", semClique, true);
        setNaMao({ peca, de });
      }
      m.preventDefault();
      fazer.current.aoMover(peca, { x: m.clientX, y: m.clientY });
    };
    const fim = () => {
      for (const [nome, f] of ouvintes) window.removeEventListener(nome, f, true);
      parar.current = null;
      if (!andando) return;
      setTimeout(() => window.removeEventListener("click", semClique, true), 0);
      setNaMao(null);
      fazer.current.aoLargar();
    };
    const soltar = (s) => {
      if (s.pointerId !== e.pointerId) return;
      const estava = andando;
      fim();
      if (estava) fazer.current.aoSoltar(peca, { x: s.clientX, y: s.clientY });
    };
    const semFoco = (b) => { if (b.target === window) fim(); }; // o blur de um campo também passa por aqui
    const tecla = (t) => { if (t.key === "Escape" && andando) { t.preventDefault(); t.stopPropagation(); fim(); } };
    const ouvintes = [["pointermove", mover], ["pointerup", soltar], ["pointercancel", fim], ["blur", semFoco], ["keydown", tecla]];
    parar.current?.();
    parar.current = fim;
    for (const [nome, f] of ouvintes) window.addEventListener(nome, f, true);
  };
  return { prender, peca: naMao?.peca ?? null, de: naMao?.de ?? null };
}

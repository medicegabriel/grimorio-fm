/* VTT dos Encontros, os gestos sobre o mapa: câmera (arrasto, roda, pinça), token (selecionar, arrastar,
   abrir, menu) e a ferramenta do encaixe. Tarefa T-11, 2026-12-08. Plano: seções 2.4 e 3.2.

   Os refinos do toque são de T-44. Aqui os ouvintes são do próprio elemento (a roda precisa de
   `passive: false`), e tudo o que muda a cada movimento vai direto ao desenhista, sem renderizar o React.

   `ler()` devolve o estado do momento:
   { camera, tokens, celula, podeMover(token), encaixar(ponto, token), ferramenta, selecionar(id, somar),
     limpar(), arrastar(token, ponto), soltar(token, ponto), cancelarArrasto(), abrirFicha(id), pedirMenu(id, tela),
     centralizarNaVez() } */

import { useEffect, useRef } from "react";
import { fatorDaRoda, pinca } from "./camera.js";
import { tokenNoPonto } from "./geometria.js";

const FOLGA_DO_MOUSE = 4; // px antes de um clique virar arrasto
const FOLGA_DO_TOQUE = 9;
const TOQUE_LONGO = 450; // norma D-105

export function useGestos(palco, ler) {
  const leitor = useRef(ler);
  useEffect(() => { leitor.current = ler; });

  useEffect(() => {
    const el = palco.current;
    if (!el) return undefined;
    const dedos = new Map();
    let gesto = null;
    let engolirClique = false;

    const local = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const naMesa = (tela) => {
      const s = leitor.current();
      const mundo = s.camera.paraMundo(tela.x, tela.y);
      const folga = el.dataset.toque === "sim" ? 8 / s.camera.estado.z : 0;
      return { mundo, tokenId: tokenNoPonto(s.tokens, mundo.x, mundo.y, s.celula, folga) };
    };
    const evento = (e, tela) => ({
      ...naMesa(tela), tela, botao: e.button, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey,
      toque: e.pointerType === "touch",
    });
    const soltarTimer = () => {
      if (gesto?.timer) clearTimeout(gesto.timer);
    };
    const cancelar = () => {
      soltarTimer();
      if (gesto?.tipo === "token") leitor.current().cancelarArrasto();
      if (gesto?.tipo === "ferramenta") leitor.current().ferramenta?.aoCancelar?.();
      gesto = null;
    };

    function apertar(e) {
      if (e.pointerType === "mouse" && e.button === 2) return; // o menu vem pelo `contextmenu`
      engolirClique = false;
      el.dataset.toque = e.pointerType === "touch" ? "sim" : "nao";
      el.setPointerCapture?.(e.pointerId);
      el.focus({ preventScroll: true });
      const tela = local(e);
      dedos.set(e.pointerId, tela);
      if (dedos.size === 2) {
        cancelar();
        gesto = { tipo: "pinca" };
        return;
      }
      if (dedos.size > 2) return;
      const s = leitor.current();
      if (e.button === 0 && s.ferramenta?.aoApertar?.(evento(e, tela))) {
        gesto = { tipo: "ferramenta" };
        return;
      }
      const { mundo, tokenId } = naMesa(tela);
      const token = e.button === 0 ? s.tokens.find((t) => t.id === tokenId) ?? null : null;
      gesto = { tipo: "pendente", botao: e.button, inicio: tela, ultimo: tela, mundo, token, somar: e.shiftKey || e.ctrlKey || e.metaKey };
      if (e.pointerType === "touch" && token) {
        gesto.timer = setTimeout(() => {
          gesto = { tipo: "feito" };
          engolirClique = true;
          leitor.current().pedirMenu(token.id, tela);
        }, TOQUE_LONGO);
      }
    }

    function mover(e) {
      const s = leitor.current();
      const tela = local(e);
      if (!dedos.has(e.pointerId)) {
        if (!gesto && s.ferramenta?.aoMover) s.ferramenta.aoMover(evento(e, tela));
        return;
      }
      const antes = dedos.get(e.pointerId);
      dedos.set(e.pointerId, tela);
      if (!gesto || gesto.tipo === "feito") return;
      if (gesto.tipo === "pinca") {
        if (dedos.size < 2) return;
        const [[idA, a], [, b]] = [...dedos];
        const velho = idA === e.pointerId ? [antes, b] : [a, antes];
        const p = pinca(velho[0], velho[1], a, b);
        s.camera.mover(p.dx, p.dy);
        s.camera.zoomEm(p.fator, p.centro.x, p.centro.y);
        return;
      }
      if (gesto.tipo === "ferramenta") {
        s.ferramenta?.aoMover?.(evento(e, tela));
        return;
      }
      if (gesto.tipo === "pendente") {
        const folga = e.pointerType === "touch" ? FOLGA_DO_TOQUE : FOLGA_DO_MOUSE;
        if (Math.hypot(tela.x - gesto.inicio.x, tela.y - gesto.inicio.y) <= folga) return;
        soltarTimer();
        const { token } = gesto;
        if (token && s.podeMover(token)) {
          gesto = { tipo: "token", token, dx: token.x - gesto.mundo.x, dy: token.y - gesto.mundo.y, atual: { x: token.x, y: token.y } };
        } else {
          gesto = { tipo: "camera", ultimo: gesto.inicio };
        }
      }
      if (gesto.tipo === "camera") {
        s.camera.mover(tela.x - gesto.ultimo.x, tela.y - gesto.ultimo.y);
        gesto.ultimo = tela;
        return;
      }
      const m = s.camera.paraMundo(tela.x, tela.y);
      gesto.atual = { x: m.x + gesto.dx, y: m.y + gesto.dy };
      s.arrastar(gesto.token, gesto.atual);
    }

    function soltar(e) {
      if (!dedos.has(e.pointerId)) return;
      dedos.delete(e.pointerId);
      const s = leitor.current();
      if (gesto?.tipo === "pinca") {
        // O dedo que sobrou não vira arrasto de câmera nem clique.
        gesto = dedos.size ? { tipo: "feito" } : null;
        return;
      }
      soltarTimer();
      if (gesto?.tipo === "pendente" && gesto.botao === 0) {
        if (gesto.token) s.selecionar(gesto.token.id, gesto.somar);
        else s.limpar();
      } else if (gesto?.tipo === "token") {
        s.soltar(gesto.token, gesto.atual);
      } else if (gesto?.tipo === "ferramenta") {
        s.ferramenta?.aoSoltar?.(evento(e, local(e)));
      }
      gesto = null;
    }

    /* O menu abre com o dedo ainda na tela: sem isto, o clique que nasce ao soltar cai no véu dele e o fecha. */
    function fimDoToque(e) {
      if (!engolirClique) return;
      engolirClique = false;
      if (e.cancelable) e.preventDefault();
    }

    function perdido(e) {
      dedos.delete(e.pointerId);
      cancelar();
    }

    function roda(e) {
      e.preventDefault();
      const tela = local(e);
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      leitor.current().camera.zoomEm(fatorDaRoda(delta), tela.x, tela.y);
    }

    function menu(e) {
      e.preventDefault();
      if (el.dataset.toque === "sim") return; // no toque, quem abre é o toque longo
      const tela = local(e);
      const { tokenId } = naMesa(tela);
      if (tokenId) leitor.current().pedirMenu(tokenId, tela);
    }

    function duplo(e) {
      const s = leitor.current();
      if (s.ferramenta?.aoApertar) return;
      const { tokenId } = naMesa(local(e));
      if (tokenId) s.abrirFicha(tokenId);
      else s.centralizarNaVez();
    }

    const ouvintes = [
      ["pointerdown", apertar], ["pointermove", mover], ["pointerup", soltar], ["pointercancel", perdido],
      ["contextmenu", menu], ["dblclick", duplo],
    ];
    for (const [nome, f] of ouvintes) el.addEventListener(nome, f);
    el.addEventListener("wheel", roda, { passive: false });
    el.addEventListener("touchend", fimDoToque, { passive: false });
    return () => {
      cancelar();
      for (const [nome, f] of ouvintes) el.removeEventListener(nome, f);
      el.removeEventListener("wheel", roda);
      el.removeEventListener("touchend", fimDoToque);
    };
  }, [palco]);
}

/* VTT dos Encontros, os gestos sobre o mapa: câmera (arrasto, roda, pinça), token (selecionar, arrastar,
   abrir, menu) e a ferramenta do encaixe. Tarefa T-11, 2026-12-08. Toque no celular: T-44, 2026-12-13.
   Plano: seções 2.4, 2.10, 3.2 e 3.3.

   Aqui os ouvintes são do próprio elemento (a roda precisa de `passive: false`), e tudo o que muda a cada
   movimento vai direto ao desenhista, sem renderizar o React.

   NO DEDO:
   - toque longo (450 ms) no token abre o menu, e no vazio faz o ping;
   - toque duplo no token abre a Ficha, e no vazio centraliza na vez. É contado aqui: o `dblclick` do navegador
     não é confiável com `touch-action: none` (o Safari do iPhone não o manda), e no dedo ele é ignorado;
   - o alvo do token tem pelo menos 44 px;
   - a ferramenta só recebe o gesto quando ele se decide (andou, soltou ou segurou). Sem isso o primeiro dedo de
     uma pinça deixava nota, desenho, vértice ou ping para trás.

   O BOTÃO DO MEIO (autor, 2026-12-25): clicar faz o ping no ponto, em cima de token ou do chão e com qualquer ferramenta, e
   arrastar move o mapa. Ele nunca seleciona, move token nem chega à ferramenta. A rolagem automática e o colar que o
   navegador dá a esse botão são cancelados aqui.

   `ler()` devolve o estado do momento:
   { camera, tokens, celula, podeMover(token), encaixar(ponto, token), ferramenta, somando, selecionar(id, somar),
     limpar(), arrastar(token, ponto), soltar(token, ponto), cancelarArrasto(), abrirFicha(id), pedirMenu(id, tela),
     centralizarNaVez(), ping(mundo) ou null, apontar(id ou null), alfineteEm(mundo, alcance) => id ou null, abrirNota(id) }

   `apontar` diz qual token está sob o mouse, para o mapa afastado mostrar o nome dele. No dedo não há hover: tocar no
   token já o seleciona, e o selecionado mostra o nome. */

import { useEffect, useRef, useState } from "react";
import { fatorDaRoda, pinca } from "./camera.js";
import { tokenNoPonto, tokenNoToque } from "./geometria.js";

const FOLGA_DO_MOUSE = 4; // px antes de um clique virar arrasto
const FOLGA_DO_TOQUE = 9;
const BOTAO_DO_MEIO = 1;
const TOQUE_LONGO = 450; // norma D-105
const TOQUE_DUPLO_MS = 300;
const TOQUE_DUPLO_PX = 30;
const RAIO_DO_ALVO = 22; // px de tela: o alvo de 44 px da seção 2.10
const RAIO_DO_ALFINETE = 11; // px de tela: o desenho do alfinete, que fica por cima do token

export function useGestos(palco, ler) {
  const leitor = useRef(ler);
  useEffect(() => { leitor.current = ler; });

  useEffect(() => {
    const el = palco.current;
    if (!el) return undefined;
    const dedos = new Map();
    let gesto = null;
    let toqueAnterior = null; // o toque parado anterior, para o toque duplo
    let depoisDoToque = null; // espera o `touchend`: trocar de tela antes dele solta um clique na tela nova

    const local = (e) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const naMesa = (tela) => {
      const s = leitor.current();
      const mundo = s.camera.paraMundo(tela.x, tela.y);
      const z = s.camera.estado.z;
      const tokenId = el.dataset.toque === "sim"
        ? tokenNoToque(s.tokens, mundo.x, mundo.y, s.celula, RAIO_DO_ALVO / z, 8 / z)
        : tokenNoPonto(s.tokens, mundo.x, mundo.y, s.celula);
      return { mundo, tokenId };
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

    /* O gesto de dedo que a ferramenta ainda não viu. `true` se ela o tomou. */
    function ferramentaToma() {
      const inicial = gesto.daFerramenta;
      if (!inicial) return false;
      gesto.daFerramenta = null;
      if (!leitor.current().ferramenta?.aoApertar?.(inicial)) return false;
      soltarTimer();
      toqueAnterior = null;
      gesto = { tipo: "ferramenta" };
      return true;
    }

    function segurou() {
      if (gesto?.tipo !== "pendente" || ferramentaToma()) return;
      const s = leitor.current();
      const { token, inicio, mundo } = gesto;
      if (token) s.pedirMenu(token.id, inicio);
      else if (s.ping) s.ping(mundo);
      else return;
      gesto = { tipo: "feito" };
      toqueAnterior = null;
    }

    function apertar(e) {
      if (e.pointerType === "mouse" && e.button === 2) return; // o menu vem pelo `contextmenu`
      depoisDoToque = null;
      const toque = e.pointerType === "touch";
      el.dataset.toque = toque ? "sim" : "nao";
      el.setPointerCapture?.(e.pointerId);
      el.focus({ preventScroll: true });
      const tela = local(e);
      dedos.set(e.pointerId, tela);
      if (dedos.size === 2) {
        cancelar();
        toqueAnterior = null;
        gesto = { tipo: "pinca" };
        return;
      }
      if (dedos.size > 2) return;
      const s = leitor.current();
      const comFerramenta = e.button === 0 && Boolean(s.ferramenta?.aoApertar);
      if (comFerramenta && !toque && s.ferramenta.aoApertar(evento(e, tela))) {
        gesto = { tipo: "ferramenta" };
        return;
      }
      const { mundo, tokenId } = naMesa(tela);
      const token = e.button === 0 ? s.tokens.find((t) => t.id === tokenId) ?? null : null;
      gesto = {
        tipo: "pendente", botao: e.button, inicio: tela, mundo, token, somar: e.shiftKey || e.ctrlKey || e.metaKey,
        daFerramenta: comFerramenta && toque ? evento(e, tela) : null,
      };
      if (toque && e.button === 0) gesto.timer = setTimeout(segurou, TOQUE_LONGO);
    }

    function mover(e) {
      const s = leitor.current();
      const tela = local(e);
      if (!dedos.has(e.pointerId)) {
        if (gesto) return;
        const visto = evento(e, tela);
        if (e.pointerType !== "touch") s.apontar?.(visto.tokenId);
        s.ferramenta?.aoMover?.(visto);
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
        toqueAnterior = null;
        if (ferramentaToma()) {
          s.ferramenta?.aoMover?.(evento(e, tela));
          return;
        }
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

    /* O segundo toque parado no mesmo alvo, perto e a tempo. */
    function segundoToque(e) {
      const atual = { quando: e.timeStamp, ...gesto.inicio, alvo: gesto.token?.id ?? null };
      const antes = toqueAnterior;
      toqueAnterior = atual;
      if (!antes || antes.alvo !== atual.alvo || atual.quando - antes.quando > TOQUE_DUPLO_MS
        || Math.hypot(atual.x - antes.x, atual.y - antes.y) > TOQUE_DUPLO_PX) return false;
      toqueAnterior = null;
      return true;
    }

    /* O toque ou o clique que não andou. */
    function tocar(e) {
      const s = leitor.current();
      const { token, somar, mundo } = gesto;
      // Com uma peça da gaveta na mão, o toque diz onde ela vai. No dedo espera o clique cancelado, como o toque duplo.
      if (s.porAqui) {
        toqueAnterior = null;
        if (e.pointerType === "touch") depoisDoToque = () => s.porAqui(mundo);
        else s.porAqui(mundo);
        return;
      }
      // O alfinete fica por cima do token, e o clique em cima dele é da nota. Em volta dele, no dedo, o token vem primeiro.
      const alcance = !token && e.pointerType === "touch" ? RAIO_DO_ALVO : RAIO_DO_ALFINETE;
      const nota = somar || s.somando ? null : s.alfineteEm?.(mundo, alcance / s.camera.estado.z) ?? null;
      if (nota) {
        toqueAnterior = null;
        if (e.pointerType === "touch") depoisDoToque = () => leitor.current().abrirNota(nota);
        else s.abrirNota(nota);
        return;
      }
      // Somando à seleção, dois toques no mesmo token são pôr e tirar, e não abrir a Ficha.
      if (e.pointerType === "touch" && !s.ferramenta?.aoApertar && !(s.somando && token) && segundoToque(e)) {
        depoisDoToque = token ? () => leitor.current().abrirFicha(token.id) : () => leitor.current().centralizarNaVez();
        return;
      }
      if (token) s.selecionar(token.id, somar || s.somando);
      else if (!s.somando) s.limpar();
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
        if (ferramentaToma()) s.ferramenta?.aoSoltar?.(evento(e, local(e)));
        else tocar(e);
      } else if (gesto?.tipo === "pendente" && gesto.botao === BOTAO_DO_MEIO) {
        s.ping?.(gesto.mundo);
      } else if (gesto?.tipo === "token") {
        s.soltar(gesto.token, gesto.atual);
      } else if (gesto?.tipo === "ferramenta") {
        s.ferramenta?.aoSoltar?.(evento(e, local(e)));
      }
      gesto = null;
    }

    /* O mapa trata o toque pelos eventos de ponteiro, então o clique que o navegador sintetiza depois nunca é
       dele, e é perigoso: cai no que apareceu embaixo do dedo (o véu do menu, um botão da barra de grupo). Vale
       para todo toque no mapa. O que o toque duplo abre roda aqui, com o clique já cancelado. */
    function fimDoToque(e) {
      if (e.cancelable) e.preventDefault();
      const fazer = depoisDoToque;
      depoisDoToque = null;
      fazer?.();
    }

    function semRolagemNemColar(e) {
      if (e.button === BOTAO_DO_MEIO) e.preventDefault();
    }

    function saiu() {
      if (gesto) return;
      leitor.current().apontar?.(null);
      leitor.current().ferramenta?.aoSair?.();
    }

    function perdido(e) {
      dedos.delete(e.pointerId);
      toqueAnterior = null;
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
      if (el.dataset.toque === "sim") return; // no dedo o toque duplo é contado em `tocar`
      const s = leitor.current();
      if (s.ferramenta?.aoApertar) return;
      const { mundo, tokenId } = naMesa(local(e));
      if (s.alfineteEm?.(mundo, RAIO_DO_ALFINETE / s.camera.estado.z)) return; // o primeiro clique já abriu a nota
      if (tokenId) s.abrirFicha(tokenId);
      else s.centralizarNaVez();
    }

    const ouvintes = [
      ["pointerdown", apertar], ["pointermove", mover], ["pointerup", soltar], ["pointercancel", perdido],
      ["pointerleave", saiu], ["contextmenu", menu], ["dblclick", duplo],
      ["mousedown", semRolagemNemColar], ["mouseup", semRolagemNemColar], ["auxclick", semRolagemNemColar],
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

/* ---- o que o hover mostra, no toque longo (norma D-82, seção 2.10) ----
   Nos controles do mapa o nome de um botão de ícone e o motivo de um Indisponível moram no `title`, que o dedo não
   alcança. Segurar 450 ms mostra o texto, o clique que o gesto solta não aciona o controle, e o próximo toque
   fecha. Uma escuta só, na raiz da moldura, então vale também para as folhas de baixo e para os painéis de outras
   tarefas. O mapa e os campos ficam de fora (o mapa tem os próprios gestos). O controle é achado pelo ponto
   (`elementFromPoint`), e não pelo alvo do evento, para o desabilitado também valer. */

const TOLERANCIA_DA_DICA = 10;
const SEM_DICA = ".vtt-palco, input, textarea, select, [data-ficha-do-mapa]";

/** O texto que o `title` acrescenta ao que já se lê no controle, ou null. */
export function textoDaDica(el) {
  const texto = el?.getAttribute?.("title")?.trim();
  if (!texto) return null;
  return texto !== (el.textContent ?? "").trim() || el.scrollWidth > el.clientWidth + 1 ? texto : null;
}

/** `{ texto, x, topo, base }` do controle segurado, ou null. `raiz` é o elemento da moldura. */
export function useDicaDeToque(raiz) {
  const [dica, setDica] = useState(null);

  useEffect(() => {
    if (!raiz) return undefined;
    let relogio = null;
    let inicio = null;
    let engolir = false;
    let dedo = false;

    const cancelar = () => {
      clearTimeout(relogio);
      relogio = null;
      inicio = null;
    };
    const controleEm = (e) => {
      const el = raiz.ownerDocument.elementFromPoint(e.clientX, e.clientY)?.closest?.("[title]");
      return el && raiz.contains(el) && !el.closest(SEM_DICA) ? el : null;
    };

    const descer = (e) => {
      engolir = false; // depois de segurar, o Android pode não mandar o clique: um gesto novo zera a trava
      dedo = e.pointerType !== "mouse";
      cancelar();
      setDica(null);
      if (!dedo) return;
      const el = controleEm(e);
      const texto = textoDaDica(el);
      if (!texto) return;
      inicio = { x: e.clientX, y: e.clientY };
      relogio = setTimeout(() => {
        relogio = null;
        engolir = true;
        const r = el.getBoundingClientRect();
        setDica({ texto, x: r.left + r.width / 2, topo: r.top, base: r.bottom });
      }, TOQUE_LONGO);
    };
    const mover = (e) => {
      if (inicio && (Math.abs(e.clientX - inicio.x) > TOLERANCIA_DA_DICA || Math.abs(e.clientY - inicio.y) > TOLERANCIA_DA_DICA)) cancelar();
    };
    const clicar = (e) => {
      if (!engolir) return;
      engolir = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const menu = (e) => { if (dedo && controleEm(e)) e.preventDefault(); };
    const teclar = (e) => { if (e.key === "Escape") setDica(null); };
    const rolar = () => {
      cancelar();
      setDica(null);
    };

    const ouvintes = [
      ["pointerdown", descer], ["pointermove", mover], ["pointerup", cancelar], ["pointercancel", cancelar],
      ["click", clicar], ["contextmenu", menu], ["keydown", teclar], ["scroll", rolar],
    ];
    for (const [nome, f] of ouvintes) raiz.addEventListener(nome, f, true);
    return () => {
      cancelar();
      for (const [nome, f] of ouvintes) raiz.removeEventListener(nome, f, true);
    };
  }, [raiz]);

  return dica;
}

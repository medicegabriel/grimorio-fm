import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCamadaDeVoltar } from "../../../../../celular/camadas.js";
import { VAO, arranjar, bicoDoCartao, cruzaNaLargura, descidaDoCartao, folgaDasIlhas, ordemDasCamadas } from "./arranjo.js";
import { SEM_FOLGA } from "./camera.js";

/* VTT dos Encontros, o que MEDE a moldura flutuante (./ilhas.jsx). Revisão visual, etapa 11, 2026-12-24. */

/** O arranjo para o tamanho de agora, medido na raiz da moldura. `null` com a moldura fixa. */
export function useArranjo(raizRef, ligada, dedo, semTurno = false) {
  const [arranjo, setArranjo] = useState(null);
  useLayoutEffect(() => {
    const el = raizRef.current;
    if (!ligada || !el) {
      setArranjo(null);
      return undefined;
    }
    const medir = () => {
      const { width, height } = el.getBoundingClientRect();
      const novo = arranjar({ largura: width, altura: height, dedo, semTurno });
      // Arrastar a janela só renderiza de novo quando algum limite é cruzado.
      setArranjo((a) => (JSON.stringify(a) === JSON.stringify(novo) ? a : novo));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [raizRef, ligada, dedo, semTurno]);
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

/* Na moldura flutuante, fechar o painel devolve o foco ao ícone dele, e não a quem o abriu: a aba pode ter mudado no caminho. */
export function useFocoNaColuna(raizRef, ligada, aberto) {
  const anterior = useRef(null);
  useLayoutEffect(() => {
    const antes = anterior.current;
    anterior.current = ligada ? aberto : null;
    if (!ligada || !antes || aberto || (document.activeElement && document.activeElement !== document.body)) return;
    raizRef.current?.querySelector(`.vtt-coluna [data-aba="${CSS.escape(antes)}"]`)?.focus({ preventScroll: true });
  }, [raizRef, ligada, aberto]);
}

/**
 * O painel da direita e o cartão da esquerda no Voltar. Cada um é `[aberta, fechar]`, e os dois podem fechar em qualquer ordem.
 * As entradas do histórico contam quantos estão abertos, e não quais: fechar o de baixo tira a de cima, e nenhuma sobra no
 * meio. O Voltar fecha o último que abriu.
 */
export function useDuasCamadas(...camadas) {
  const ordem = useRef([]);
  const abertas = camadas.filter(([aberta]) => aberta).length;
  useEffect(() => { ordem.current = ordemDasCamadas(ordem.current, camadas.map(([aberta]) => aberta)); });
  const fecharUltima = () => camadas[ordem.current.at(-1)]?.[1]();
  useCamadaDeVoltar(abertas >= 1, fecharUltima);
  useCamadaDeVoltar(abertas >= 2, fecharUltima);
}

/* As peças que tomam lugar do mapa. O chip do token focado fica de fora: ele empurra os avisos, que contam. */
const PECAS = [
  [".vtt-ilha:not(.vtt-piso, .vtt-numeros)"], [".vtt-piso", { lado: "cima" }], [".vtt-numeros", { lado: "baixo" }], [".vtt-avisos"], [".vtt-rodape"], [".vtt-corpo > .vtt-painel", { cresce: true }], [".vtt-gaveta", { lado: "esquerda", passageira: true }],
];
/* A folha do celular (etapa 16): embaixo em pé, à direita deitado. Se ela não deixa mapa que chegue, sai da conta. */
const daFolha = (raiz) => [".fm-folha", { lado: raiz.matches('[data-arranjo~="deitado"]') ? "direita" : "baixo", passageira: true }];
const pecasDe = (raiz) => [...PECAS, ...(raiz.matches('[data-arranjo~="celular"]') ? [daFolha(raiz)] : [])]
  .flatMap(([seletor, extra]) => [...raiz.querySelectorAll(seletor)].map((el) => [el, extra]));

/* O que o botão da porta não pode cobrir, em px do mapa: as peças de verdade, e não as caixas que as guardam. */
const COBREM = ".vtt-ilha, .vtt-avisos :is(.ec-aviso, .vtt-aviso), .vtt-rodape > *, .vtt-painel, .vtt-gaveta, .vtt-corpo .fm-folha";
function medirPecas(raiz) {
  const r = raiz.getBoundingClientRect();
  return [...raiz.querySelectorAll(COBREM)].map((el) => el.getBoundingClientRect()).filter((c) => c.width && c.height)
    .map((c) => ({ left: c.left - r.left, top: c.top - r.top, right: c.right - r.left, bottom: c.bottom - r.top }));
}

/** Quanto as ilhas cobrem agora, por lado, para a câmera (`folga`). */
export const medirFolga = (raiz) => folgaDasIlhas(raiz.getBoundingClientRect(), pecasDe(raiz).map(([el, extra]) => {
  const { left, top, right, bottom } = el.getBoundingClientRect();
  return { left, top, right, bottom, ...extra };
}));

/**
 * O que depende do lugar das ilhas: a folga que a câmera guarda, e a marca `data-turno-cruza` na raiz, que diz que o painel e
 * a ilha do turno dividem a mesma faixa de largura (o painel então termina acima dela). Medidas, porque a ilha do turno segue
 * o nome de quem está na vez e o painel segue a aba. A marca não muda largura nenhuma, e por isso não oscila.
 *
 * `aoMedir` recebe os retângulos das peças, para o botão da porta. Precisa ser estável entre renders.
 *
 * `montadas` é um texto que muda quando alguma peça entra ou sai. O tamanho delas é do ResizeObserver, nunca de cada quadro.
 */
export function useIlhas(raizRef, camera, ligada, montadas, aoMedir = null) {
  useLayoutEffect(() => {
    const raiz = raizRef.current;
    if (!ligada || !raiz) return undefined;
    const [painel, turno] = [".vtt-corpo > .vtt-painel", ".vtt-turno"].map((s) => raiz.querySelector(s));
    const [trilho, camada, avisos, piso, cartao] = [".vtt-trilho", ".vtt-camada", ".vtt-avisos", ".vtt-piso", ".vtt-gaveta:not([hidden])"].map((s) => raiz.querySelector(s));
    const numeros = raiz.querySelector(".vtt-numeros");
    const medir = () => {
      // O trilho e o que mora no meio terminam acima do cartão dos números. A altura dele não depende da deles.
      raiz.style.setProperty("--vtt-numeros", `${numeros ? Math.ceil(numeros.getBoundingClientRect().height) + VAO : 0}px`);
      const [p, t] = [painel, turno].map((e) => e?.getBoundingClientRect());
      raiz.toggleAttribute("data-turno-cruza", Boolean(p && t) && cruzaNaLargura(p, t));
      const botao = cartao && trilho?.querySelector('[aria-pressed="true"], [data-aceso]')?.getBoundingClientRect();
      if (botao) {
        const meio = botao.top + botao.height / 2;
        const livre = Math.max(camada.getBoundingClientRect().top, ...[avisos, piso].map((e) => (e?.getBoundingClientRect().bottom || 0) + VAO));
        camada.style.setProperty("--vtt-desce", `${descidaDoCartao(meio, livre)}px`);
        const c = cartao.getBoundingClientRect();
        const bico = bicoDoCartao(meio, c);
        cartao.toggleAttribute("data-bico", bico !== null);
        cartao.style.setProperty("--vtt-bico", `${bico ?? 0}px`);
      }
      camera.guardarFolga(medirFolga(raiz));
      aoMedir?.(medirPecas(raiz));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(raiz);
    for (const [el] of pecasDe(raiz)) observador.observe(el);
    trilho?.addEventListener("scroll", medir);
    return () => {
      observador.disconnect();
      trilho?.removeEventListener("scroll", medir);
    };
  }, [raizRef, camera, ligada, montadas, aoMedir]);

  useLayoutEffect(() => {
    const raiz = raizRef.current;
    if (!ligada || !raiz) return undefined;
    return () => {
      raiz.removeAttribute("data-turno-cruza");
      camera.guardarFolga(SEM_FOLGA);
    };
  }, [raizRef, camera, ligada]);
}

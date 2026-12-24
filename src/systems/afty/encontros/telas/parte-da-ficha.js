/* As partes do painel Ficha que o menu do token abre (revisão visual, etapa 5, 2026-12-24). FOLHA, zero imports.

   Cada item do menu tem uma parte. A criatura da 2.5.2 marca as dela com `data-parte`, e a Ficha G2 embutida já tem as abas e os
   recursos: `aba` é o botão que troca de aba antes, e `alvo` é o que recebe o foco. A Ficha chega por `lazy`, então a espera é pelo DOM. */

export const PARTES_DA_FICHA = Object.freeze({
  abrirFicha: { alvo: '[data-parte="cabeca"]' },
  acoes: { aba: "#afty-aba-acoes", alvo: '[data-parte="acoes"], #afty-aba-acoes' },
  danoECura: { alvo: '[data-parte="vitais"], .e-recursos button' },
  condicoes: { aba: "#afty-aba-buffs", alvo: '[data-parte="condicoes"], [data-adicionar]' },
});

const ESPERA = 4000; // ms: sem a parte (ficha sem cálculo), o foco fica no nome

/** Leva o foco à parte dentro de `raiz`, assim que ela existir. Devolve quem cancela. */
export function mostrarParte(raiz, parte) {
  const { aba = null, alvo } = PARTES_DA_FICHA[parte] ?? PARTES_DA_FICHA.abrirFicha;
  let trocou = !aba;
  let fim = null;
  const focar = (el) => {
    // O cabeçalho da Ficha G2 é grudado: rolar até o alvo o deixaria embaixo dele.
    // E o nome fica quase no começo do painel: no centro, a rolagem para no zero e a arma e o retrato aparecem inteiros.
    const cabeca = el.matches(PARTES_DA_FICHA.abrirFicha.alvo);
    // No painel baixo da moldura flutuante o cabeçalho não gruda, e aí é o próprio alvo que vai para o começo.
    const ficha = el.closest(".ec-g2");
    const topo = ficha?.closest('[data-moldura="flutuante"]') && ficha.querySelector(".afty-cabecalho");
    const solto = topo && getComputedStyle(topo).position === "static";
    ((solto ? null : ficha) ?? el).scrollIntoView({ block: cabeca ? "center" : "start" });
    el.focus({ preventScroll: true });
  };
  const tentar = () => {
    if (!trocou) {
      const botao = raiz.querySelector(aba);
      if (botao && botao.getAttribute("aria-selected") !== "true") botao.click();
      trocou = !!botao;
    }
    const el = raiz.querySelector(alvo);
    if (el) { parar(); focar(el); }
  };
  const observador = new MutationObserver(tentar);
  const parar = () => { observador.disconnect(); clearTimeout(fim); clearTimeout(inicio); };
  // Um passo depois: a folha do celular e o menu que fecha também mexem no foco.
  const inicio = setTimeout(() => { observador.observe(raiz, { childList: true, subtree: true }); tentar(); }, 0);
  fim = setTimeout(() => {
    parar();
    const nome = raiz.querySelector(PARTES_DA_FICHA.abrirFicha.alvo);
    if (nome) focar(nome);
  }, ESPERA);
  return parar;
}

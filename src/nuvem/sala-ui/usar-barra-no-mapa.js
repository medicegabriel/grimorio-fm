import { useCallback, useMemo, useState } from "react";
import { CELULAR } from "../../systems/afty/encontros/vtt/telas/arranjo";

/**
 * O que a Tela do Jogador e o mapa dele dividem na moldura flutuante (revisão visual do VTT, etapa 14A, 2026-12-24).
 *
 * Com o mapa na página inteira, a faixa da luta, os avisos e o painel da Sala ficariam embaixo dele. O estado de cada um segue na
 * Tela do Jogador, e o mapa só entrega o LUGAR (`aoLugar...` recebe o elemento, ou null quando a moldura flutuante sai). Com o
 * lugar em mãos a tela desenha ali dentro, e sem ele desenha onde sempre desenhou.
 */

/** Faz depois que a entrada da camada que está fechando sai do histórico: abrir outra antes deixaria um Voltar morto (norma D-86). */
export function depoisDaCamada(fazer) {
  let prazo = null;
  const ir = () => {
    clearTimeout(prazo);
    window.removeEventListener("popstate", ir);
    fazer();
  };
  window.addEventListener("popstate", ir);
  prazo = setTimeout(ir, 600);
}

/* Fora daqui o painel do mapa não entra no histórico (MolduraDoMapa.jsx). No celular deitado ele é uma folha, seja qual for a largura. */
const PAINEL_COM_CAMADA = `(max-width: 1179.9px), (max-height: ${CELULAR.altura - 0.1}px)`;

export default function useBarraNoMapa() {
  const [mapaAberto, setMapaAberto] = useState(true);
  const [barra, setBarra] = useState(null);
  const [avisos, setAvisos] = useState(null);
  const [painel, setPainel] = useState(null);
  const [painelAberto, setPainelAberto] = useState(false);
  // Sempre a mesma função: como `ref`, uma nova a cada render diria que o lugar saiu e voltou.
  const aoLugarDaBarra = useCallback((el) => {
    setBarra(el);
    if (!el) setPainelAberto(false);
  }, []);
  return useMemo(() => ({
    mapaAberto, setMapaAberto, barra, avisos, painel, painelAberto, setPainelAberto, aoLugarDaBarra,
    aoLugarDosAvisos: setAvisos,
    aoLugarDoPainel: setPainel,
    /** Fecha o painel e o mapa, uma camada de cada vez, e só então faz o que precisa da tela de baixo. */
    fecharMapa: (depois) => {
      const fechar = () => {
        if (depois) depoisDaCamada(depois);
        setMapaAberto(false);
      };
      if (painelAberto && matchMedia(PAINEL_COM_CAMADA).matches) depoisDaCamada(fechar);
      else fechar();
      setPainelAberto(false);
    },
  }), [mapaAberto, barra, avisos, painel, painelAberto, aoLugarDaBarra]);
}

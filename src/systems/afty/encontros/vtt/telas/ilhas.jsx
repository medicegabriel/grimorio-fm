import { useLayoutEffect, useState } from "react";
import { arranjar } from "./arranjo.js";

/* VTT dos Encontros, as ILHAS da moldura flutuante do Mestre. Revisão visual, etapa 11, 2026-12-24.

   Só entra com a chave `afty_mapa_moldura_aparelho_v1` em `flutuante` (./preferencia.js). A MolduraDoMapa continua dona do
   estado: aqui moram as peças e o que as mede. O que cada tamanho mostra é conta de ./arranjo.js. */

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

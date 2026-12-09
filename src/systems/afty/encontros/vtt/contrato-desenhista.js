/* VTT dos Encontros, CONTRATO C-21: o Desenhista, a interface do renderizador do mapa.
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 4.1 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). T-03 fixa só a FORMA. Quem implementa é T-08
   (o benchmark, com o Canvas 2D primeiro) e T-11 (o renderizador, escrito contra esta interface).
   Canvas 2D e PixiJS cumprem o mesmo contrato, então trocar o renderizador não muda o resto.

     Desenhista: {
       montar(elemento, opcoes),
       desenharCena({ cena, piso, blocos }),
       desenharTokens(tokens),
       desenharVisao({ area, memoria }),
       desenharInterface({ regua, selecao, pings }),
       camera: { centrar(x, y), zoom(fator), seguir(tokenId) },
       medir() => { quadrosPorSegundo, memoriaMb },
       desmontar()
     }

   Método a mais não atrapalha (o renderizador pode ter os seus). Método que falta reprova. */

export const METODOS_DESENHISTA = Object.freeze([
  "montar", "desenharCena", "desenharTokens", "desenharVisao", "desenharInterface",
  "camera.centrar", "camera.zoom", "camera.seguir", "medir", "desmontar",
]);

/** Os métodos que o objeto não tem, pelo caminho (`camera.seguir`). Lista vazia: cumpre o contrato. */
export function faltasDoDesenhista(desenhista) {
  return METODOS_DESENHISTA.filter((caminho) => {
    const alvo = caminho.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), desenhista);
    return typeof alvo !== "function";
  });
}

/** O que `medir()` devolve: quadros por segundo e memória em MB, números não negativos ou null. */
export function normalizarMedida(bruto) {
  const n = (v) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null);
  return { quadrosPorSegundo: n(bruto?.quadrosPorSegundo), memoriaMb: n(bruto?.memoriaMb) };
}

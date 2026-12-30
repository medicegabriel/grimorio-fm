/* VTT dos Encontros, o desenho da Régua e da Área que OUTRA pessoa da Sala usa agora (autor, 2026-12-25). Os números saem da mesma
   conta da ferramenta, na grade e no modo diagonal desta tela, e o nome de quem mede vem junto da medida. */

import { textoMetros } from "../grade.js";
import { formasDaArea, pontoDoRotulo } from "./area.js";
import { celulasDoGabarito, formaEmPx } from "./gabaritos.js";
import { alca, comBase, etiqueta } from "./marcas.js";
import { medidaDaRegua } from "./medir.js";

export const COR_DE_OUTRA_PESSOA = "#38bdf8";
const ACIMA = Object.freeze({ dx: 0, dy: -26, alinha: "centro" });

/** As formas de uma medida `{ nome, medida }` na cena e no piso à mostra, ou nada. */
export function formasAoVivo({ nome, medida: m }, { cena, piso, diagonal }) {
  if (!m || m.cenaId !== cena?.id || m.piso !== piso?.id) return [];
  const rotulo = (texto) => (texto ? `${nome}: ${texto}` : nome);
  if (m.tipo === "regua") {
    return [
      ...comBase({ tipo: "linha", pontos: m.pontos }, COR_DE_OUTRA_PESSOA, { largura: 3 }), ...m.pontos.flatMap((p) => alca(p, COR_DE_OUTRA_PESSOA)),
      etiqueta(m.pontos.at(-1), rotulo(medidaDaRegua(m.pontos, cena.grade, diagonal)), ACIMA),
    ];
  }
  const r = celulasDoGabarito({ tipo: m.forma, origem: m.origem, ate: m.ate, tamanhoM: m.tamanhoM }, cena.grade);
  const forma = formaEmPx(r);
  return forma ? [...formasDaArea(r), etiqueta(pontoDoRotulo(forma), rotulo(textoMetros(m.tamanhoM)), ACIMA)] : [];
}

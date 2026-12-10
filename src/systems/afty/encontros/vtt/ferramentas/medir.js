/* VTT dos Encontros, a ferramenta MEDIR: a régua com pontos de passagem. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.2 e 3.3 (R-20), DR-01. A conta é a de `grade.js` (T-12), no modo diagonal da mesa
   (`contexto.diagonal`, Chebyshev quando a tela não diz).

   Todos, inclusive o espectador. Cada toque põe um ponto, e a régua segue o cursor até o próximo. Arrastar de um ponto a
   outro também mede, e soltar fixa o ponto. Esc apaga a régua. A régua é só desta tela: nada vai para a cena nem para a
   Sala (o caminho de quem mexe um token é a trilha de T-14). Sem grade calibrada o texto não aparece, e o aviso diz por quê. */

import { Ruler } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { medirPixels, textoMetros } from "../grade.js";
import { emMundo } from "./comum.js";
import { estadoDasFerramentas } from "./estado.js";

const ARRASTO_MINIMO_PX = 6;
export const AVISO_SEM_REGUA = "Cena Sem Calibração";

/** O texto da régua para o caminho, ou null sem medida. */
export function textoDaRegua(pontos, grade, diagonal) {
  const m = medirPixels(pontos, grade, { diagonal });
  return m ? textoMetros(m.metros) : null;
}

export const FERRAMENTA_MEDIR = registrarFerramenta({
  id: "medir",
  rotulo: "Medir",
  icone: Ruler,
  ordem: 10,
  papeis: ["mestre", "jogador", "espectador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "medir", aviso: null });
    let fixos = []; // os pontos já postos, em px da cena
    let cursor = null;
    let apertado = null; // onde o gesto começou

    const mostrar = () => {
      const lista = cursor ? [...fixos, cursor] : fixos;
      if (lista.length < 2) return api.regua(null);
      const texto = textoDaRegua(lista, api.cena?.grade, api.contexto?.diagonal);
      return api.regua({ pontos: lista, texto: texto ?? undefined });
    };
    const grade = () => api.cena?.grade;
    const semGrade = () => !(grade()?.celulaPx > 0);

    return {
      aoApertar(e) {
        if (semGrade()) estado.mudar({ aviso: AVISO_SEM_REGUA });
        else estado.mudar({ aviso: null });
        apertado = [e.mundo.x, e.mundo.y];
        if (!fixos.length) fixos = [apertado];
        cursor = apertado;
        mostrar();
        return true;
      },
      aoMover(e) {
        cursor = [e.mundo.x, e.mundo.y];
        mostrar();
      },
      aoSoltar(e) {
        const de = apertado;
        apertado = null;
        if (!de) return;
        const fim = e?.mundo ? [e.mundo.x, e.mundo.y] : cursor;
        const arrastou = fim && Math.hypot(fim[0] - de[0], fim[1] - de[1]) >= emMundo(api, ARRASTO_MINIMO_PX);
        // O toque parado já pôs o ponto no apertar quando a régua estava vazia, senão ele entra agora.
        if (arrastou) fixos = [...fixos, fim];
        else if (fixos[fixos.length - 1] !== de) fixos = [...fixos, de];
        cursor = null;
        mostrar();
      },
      aoCancelar() {
        apertado = null;
      },
      aoTecla(ev) {
        if (ev.key !== "Escape" || !fixos.length) return false;
        fixos = [];
        cursor = null;
        api.regua(null);
        return true;
      },
      desmontar() {
        api.regua(null);
        estado.mudar({ ativa: null, aviso: null });
      },
    };
  },
});

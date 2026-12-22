/* VTT dos Encontros, a ferramenta ÁREA: Cone, Esfera, Linha e Cilindro no mapa. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 e DR-02 a DR-05. A conta mora em `gabaritos.js`.

   Esfera e Cilindro: apertar põe o centro (arrastar o move). Cone e Linha: apertar põe a origem, arrastar mira, e o
   tamanho vem das opções (painel Ferramentas). Soltar FIXA o gabarito, que fica no mapa até Esc ou o próximo toque,
   e vai para o estado (`resultadoDaArea`) e para `contexto.aoMarcarArea`, de onde T-39 escolhe os alvos. A prévia
   é desenhada na camada Áreas, por baixo dos tokens. O gabarito nunca grava nada na cena. */

import { Radius } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { COR_DA_PREVIA } from "./comum.js";
import { estadoDasFerramentas } from "./estado.js";
import {
  avisoDaGrade, celulasDoGabarito, faixasDasCelulas, formaEmPx, origemDoPonto, TIPO_GABARITO,
} from "./gabaritos.js";

const COM_MIRA = new Set([TIPO_GABARITO.CONE, TIPO_GABARITO.LINHA]);
const TETO_DE_FAIXAS = 400;

/** As formas da prévia: as faixas de quadrados pintadas e o contorno tracejado. */
export function formasDaArea(resultado) {
  if (!resultado?.ok) return [];
  const { celulaPx: t, deslocX: dx, deslocY: dy } = resultado;
  const faixas = faixasDasCelulas(resultado.celulas);
  const lista = [];
  if (faixas.length <= TETO_DE_FAIXAS) {
    for (const f of faixas) {
      lista.push({
        tipo: "retangulo",
        pontos: [[dx + f.c * t, dy + f.l * t], [dx + (f.c + f.n) * t, dy + (f.l + 1) * t]],
        cor: COR_DA_PREVIA, preenchimento: 0.3, largura: 0, tracejado: false, camada: "areas",
      });
    }
  }
  const contorno = formaEmPx(resultado);
  if (contorno) {
    lista.push({
      ...contorno, cor: COR_DA_PREVIA, preenchimento: faixas.length > TETO_DE_FAIXAS ? 0.2 : 0,
      largura: 2, larguraNaTela: true, tracejado: true, camada: "areas",
    });
  }
  return lista;
}

/** O que o estado e T-39 guardam do gabarito fixado. */
export function resumoDaArea(entrada, resultado) {
  return {
    tipo: entrada.tipo,
    tamanhoM: entrada.tamanhoM,
    alturaM: entrada.tipo === TIPO_GABARITO.CILINDRO ? entrada.alturaM : null,
    celulas: resultado.celulas,
    aviso: resultado.aviso,
    manual: resultado.manual,
  };
}

export const FERRAMENTA_AREA = registrarFerramenta({
  id: "area",
  rotulo: "Área",
  icone: Radius,
  ordem: 20,
  papeis: ["mestre", "jogador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "area", aviso: null });
    let g = null; // { origem, ate }
    let apertado = false;
    let opcoesVistas = JSON.stringify(estado.ler().area);

    const entradaDe = () => ({ ...estado.ler().area, origem: g.origem, ate: g.ate });
    const calcular = () => {
      const entrada = entradaDe();
      const gabarito = { tipo: entrada.tipo, origem: entrada.origem, ate: entrada.ate, tamanhoM: entrada.tamanhoM };
      return { entrada, resultado: celulasDoGabarito(gabarito, api.cena?.grade) };
    };
    const pintar = () => {
      if (!g) return api.desenhar([]);
      const { resultado } = calcular();
      api.desenhar(formasDaArea(resultado));
      return resultado;
    };
    const limpar = () => {
      g = null;
      apertado = false;
      api.desenhar([]);
      estado.mudar({ resultadoDaArea: null });
    };

    // Mudar o tipo ou o tamanho no painel refaz o gabarito que está no mapa.
    const parar = estado.assinar(() => {
      const atual = JSON.stringify(estado.ler().area);
      if (atual === opcoesVistas) return;
      opcoesVistas = atual;
      if (g) fixar(false);
    });

    function fixar(avisar = true, somar = false) {
      const { entrada, resultado } = calcular();
      api.desenhar(formasDaArea(resultado));
      if (!resultado.ok) {
        estado.mudar({ resultadoDaArea: null, aviso: resultado.aviso });
        return;
      }
      const resumo = resumoDaArea(entrada, resultado);
      estado.mudar({ resultadoDaArea: resumo, aviso: null });
      if (avisar) api.contexto?.aoMarcarArea?.(resumo, { somar });
    }

    return {
      aoApertar(e) {
        const o = estado.ler().area;
        const aviso = avisoDaGrade(api.cena?.grade);
        if (aviso) {
          estado.mudar({ aviso });
          return true;
        }
        const origem = origemDoPonto(e.mundo.x, e.mundo.y, api.cena.grade, o.lado);
        g = { origem, ate: null };
        apertado = true;
        estado.mudar({ aviso: null });
        pintar();
        return true;
      },
      aoMover(e) {
        if (!g || !apertado) return;
        if (COM_MIRA.has(estado.ler().area.tipo)) g.ate = { x: e.mundo.x, y: e.mundo.y };
        else g.origem = origemDoPonto(e.mundo.x, e.mundo.y, api.cena.grade, estado.ler().area.lado) ?? g.origem;
        pintar();
      },
      aoSoltar(e) {
        if (!g || !apertado) return;
        apertado = false;
        if (COM_MIRA.has(estado.ler().area.tipo) && e?.mundo) g.ate = { x: e.mundo.x, y: e.mundo.y };
        fixar(true, e?.shift === true);
      },
      aoCancelar() {
        limpar();
      },
      aoTecla(ev) {
        if (ev.key !== "Escape" || !g) return false;
        limpar();
        return true;
      },
      desmontar() {
        parar();
        estado.mudar({ ativa: null, resultadoDaArea: null, aviso: null });
      },
    };
  },
});

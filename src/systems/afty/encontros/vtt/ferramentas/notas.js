/* VTT dos Encontros, o alfinete da NOTA. Tarefa T-15, 2026-12-09, refeito em 2026-12-25.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 e C-06, decisão D-15 (o jogador cria as próprias notas).

   A nota nasce SOLTA no painel Notas, sem lugar no mapa, e o alfinete é opcional (autor, 2026-12-25). Esta ferramenta é o
   Prender no Mapa: `oculta`, sem botão no trilho, só o painel a liga, com a nota em `estado.nota.prendendo`. O ponto em que a
   pessoa toca (ou solta) vira o lugar da nota, no piso que está na tela. Mudar o alfinete de lugar é Prender de novo.

   O público e o autor não mudam aqui, e o corte do que cada um recebe é do banco (T-45), nunca da tela. */

import { MapPin } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { celulaDaApi, contaDaApi, editarCena, pisoDaApi } from "./comum.js";
import { AVISOS_EDICAO, passoEditarNota, podeEditarNota } from "./edicao.js";
import { estadoDasFerramentas } from "./estado.js";

export const PRENDER_NOTA = "prender-nota";
export const PAINEL_DAS_NOTAS = "notas-do-mapa";

export const FERRAMENTA_NOTAS = registrarFerramenta({
  id: PRENDER_NOTA,
  rotulo: "Prender no Mapa",
  icone: MapPin,
  ordem: 40,
  oculta: true,
  papeis: ["mestre", "jogador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: PRENDER_NOTA, aviso: null });
    let apertado = false;

    const pintar = ({ x, y }) => api.desenhar([{
      tipo: "circulo", pontos: [[x, y], [x + celulaDaApi(api) * 0.28, y]], cor: "#fbbf24",
      preenchimento: 0.15, largura: 2, larguraNaTela: true, tracejado: false,
    }]);
    /* A folha do celular fechou para mostrar o mapa: quem prende ou desiste volta à nota. */
    const voltar = (recusa = null) => {
      estado.mudar({ nota: { recusa } });
      api.fechar();
      api.abrirPainel?.(PAINEL_DAS_NOTAS);
    };

    return {
      aoApertar(e) {
        apertado = true;
        pintar(e.mundo);
        return true;
      },
      aoMover(e) {
        if (apertado || !e.toque) pintar(e.mundo);
      },
      aoSoltar(e) {
        if (!apertado) return;
        apertado = false;
        const id = estado.ler().nota.prendendo;
        const nota = (api.cena?.notas ?? []).find((n) => n.id === id);
        if (!nota || !podeEditarNota(nota, { papel: api.papel, conta: contaDaApi(api) })) return voltar(AVISOS_EDICAO.SEM_PERMISSAO);
        const g = editarCena(api, passoEditarNota(id, { x: e.mundo.x, y: e.mundo.y, piso: pisoDaApi(api) }));
        return voltar(g.ok ? null : g.erro ?? AVISOS_EDICAO.NOTA_INVALIDA);
      },
      aoCancelar() {
        apertado = false;
        api.desenhar([]);
      },
      aoTecla(ev) {
        if (ev.key !== "Escape") return false;
        voltar();
        return true;
      },
      desmontar() {
        estado.mudar({ ativa: null, aviso: null, nota: { prendendo: null } });
      },
    };
  },
});

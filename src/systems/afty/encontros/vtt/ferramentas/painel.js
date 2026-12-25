/* VTT dos Encontros, o REGISTRO do painel Ferramentas (camadas) e do cartão de opções da Área e do Desenhar. Tarefa T-15, 2026-12-09.
   O componente só chega quando alguém abre a aba (`carregar`), para não entrar no pedaço da moldura. Todos os papéis o veem:
   o espectador também esconde camadas. */

import { Layers, SlidersHorizontal } from "lucide-react";
import { registrarPainel } from "../telas/encaixes.js";

export const PAINEL_FERRAMENTAS = registrarPainel({
  id: "ferramentas-do-mapa",
  titulo: "Ferramentas",
  icone: Layers,
  lado: "direito",
  ordem: 60,
  papeis: ["mestre", "jogador", "espectador"],
  carregar: () => import("./PainelDasFerramentas.jsx"),
});

/* `soNoCartao`: nunca é uma aba. Abre com a ferramenta, ao lado do trilho, e no celular na folha. */
export const OPCOES_DA_FERRAMENTA = registrarPainel({
  id: "opcoes-da-ferramenta",
  titulo: "Opções",
  icone: SlidersHorizontal,
  lado: "direito",
  ordem: 61,
  papeis: ["mestre", "jogador"],
  ferramentas: ["area", "desenhar"],
  soNoCartao: true,
  soLeitura: true,
  carregar: () => import("./OpcoesDaFerramenta.jsx"),
});

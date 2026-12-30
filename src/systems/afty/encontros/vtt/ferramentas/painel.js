/* VTT dos Encontros, o REGISTRO do painel Ferramentas (camadas) e do cartão de opções da Área, do Desenhar e da Régua. Tarefa T-15, 2026-12-09.
   O componente só chega quando alguém abre a aba (`carregar`), para não entrar no pedaço da moldura. Todos os papéis o veem:
   o espectador também esconde camadas. */

import { Layers, Presentation, SlidersHorizontal } from "lucide-react";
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

/* O cartão da Régua só existe para o Mestre dentro da Sala: é o botão Mostrar à Sala, e no celular ele fica à vista, fora da folha. */
export const OPCOES_DA_REGUA = registrarPainel({
  id: "opcoes-da-regua",
  titulo: "Mostrar à Sala",
  icone: Presentation,
  lado: "direito",
  ordem: 62,
  papeis: ["mestre"],
  ferramentas: ["medir"],
  soNoCartao: true,
  soLeitura: true,
  aVista: true,
  visivel: ({ contexto }) => contexto?.mostrarMedida === "escolha",
  carregar: () => import("./OpcoesDaFerramenta.jsx"),
});

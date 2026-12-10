/* VTT dos Encontros, o REGISTRO do painel Ferramentas (camadas e opções das ferramentas de T-15). Tarefa T-15, 2026-12-09.
   O componente só chega quando alguém abre a aba (`carregar`), para não entrar no pedaço da moldura. Todos os papéis o veem:
   o espectador também esconde camadas. */

import { SlidersHorizontal } from "lucide-react";
import { registrarPainel } from "../telas/encaixes.js";

export const PAINEL_FERRAMENTAS = registrarPainel({
  id: "ferramentas-do-mapa",
  titulo: "Ferramentas",
  icone: SlidersHorizontal,
  lado: "direito",
  ordem: 60,
  papeis: ["mestre", "jogador", "espectador"],
  carregar: () => import("./PainelDasFerramentas.jsx"),
});

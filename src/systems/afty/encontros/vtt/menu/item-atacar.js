/* VTT dos Encontros, o item ATACAR do menu do token (T-38, T-41 e T-42 na tela de T-19). 2026-12-21.

   Entra pelo encaixe de ./menu-do-token.js. O token do menu é o atacante, e a tela que manda \`contexto.aoAtacar\` abre o
   diálogo do ataque no mapa (../telas/AtaqueNoMapa.jsx). Sem ele (outra tela que use o menu) o item não aparece. */
import { Sword } from "lucide-react";
import { registrarItemDoMenu, MOTIVOS_DO_MENU } from "./menu-do-token.js";

registrarItemDoMenu({
  id: "atacar",
  rotulo: "Atacar",
  icone: Sword,
  ordem: 35,
  papeis: ["mestre"],
  visivel: (ctx) => typeof ctx.contexto?.aoAtacar === "function",
  indisponivel: (ctx) => (ctx.combatente?.tipo === "marcador" || !ctx.token ? MOTIVOS_DO_MENU.INDISPONIVEL : null),
  aoAcionar: (ctx) => ctx.contexto.aoAtacar(ctx.id),
});

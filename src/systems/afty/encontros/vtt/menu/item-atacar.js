/* VTT dos Encontros, o item ATACAR do menu do token (T-38, T-41 e T-42 na tela de T-19). 2026-12-21.

   Entra pelo encaixe de ./menu-do-token.js. O token do menu é o atacante, e a tela que manda \`contexto.aoAtacar\` abre o
   diálogo do ataque no mapa (../telas/AtaqueNoMapa.jsx). Sem ele (outra tela que use o menu) o item não aparece. */
import { Sword } from "lucide-react";
import { registrarItemDoMenu, MOTIVOS_DO_MENU } from "./menu-do-token.js";

registrarItemDoMenu({
  id: "atacar",
  rotulo: "Atacar",
  icone: Sword,
  grupo: "agir",
  ordem: 35,
  papeis: ["mestre"],
  visivel: (ctx) => typeof ctx.contexto?.aoAtacar === "function" && ctx.combatente?.tipo !== "marcador",
  indisponivel: (ctx) => (!ctx.token ? MOTIVOS_DO_MENU.INDISPONIVEL : null),
  aoAcionar: (ctx) => ctx.contexto.aoAtacar(ctx.id),
});

/* Quem joga ataca ao contrário (A0, 2026-12-22): o token do menu é o ALVO, e o atacante é o personagem dele. A tela da Sala manda
   `contexto.aoAtacarAlvo` só no que pode ser alvo, e diz em `contexto.motivoDoAtaque(id)` por que não dá agora. */
registrarItemDoMenu({
  id: "atacarAlvo",
  rotulo: "Atacar",
  icone: Sword,
  grupo: "agir",
  ordem: 5,
  papeis: ["jogador"],
  visivel: (ctx) => typeof ctx.contexto?.aoAtacarAlvo === "function" && !ctx.ehDono,
  indisponivel: (ctx) => ctx.contexto.motivoDoAtaque?.(ctx.id) ?? null,
  aoAcionar: (ctx) => ctx.contexto.aoAtacarAlvo(ctx.id),
});

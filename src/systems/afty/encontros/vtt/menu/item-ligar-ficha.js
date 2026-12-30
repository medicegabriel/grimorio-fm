/* VTT dos Encontros, o item LIGAR FICHA do menu do token (2026-12-29): o caminho inverso de adicionar a ficha e pôr no mapa.

   Entra pelo encaixe de ./menu-do-token.js, só para o Mestre e só no token sem ficha. A tela manda `contexto.aoLigarFicha(id)`, que
   abre a escolha (`DialogoLigarFicha` em ../../telas/LutaDoMestre.jsx). Sem ele (o Finalizado, a tela do jogador) o item não aparece. */
import { Link2 } from "lucide-react";
import { registrarItemDoMenu } from "./menu-do-token.js";

registrarItemDoMenu({
  id: "ligarFicha",
  rotulo: "Ligar Ficha",
  icone: Link2,
  grupo: "agir",
  ordem: 10,
  papeis: ["mestre"],
  visivel: (ctx) => typeof ctx.contexto?.aoLigarFicha === "function" && ctx.combatente?.tipo === "marcador",
  aoAcionar: (ctx) => ctx.contexto.aoLigarFicha(ctx.id),
});

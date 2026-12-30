/* VTT dos Encontros, os itens FORMATO e TROCAR IMAGEM do menu do token (2026-12-29), em qualquer combatente.

   Entram pelo encaixe de ./menu-do-token.js, só para o Mestre. A tela manda `contexto.imagemDoToken` (`{ tem, livre, trocar, definirForma }`,
   de ../../telas/usar-gaveta.jsx). Sem ele (o Finalizado, a tela do jogador) nenhum dos dois aparece, e sem imagem não há Formato. */
import { ImageUp, Shapes } from "lucide-react";
import { registrarItemDoMenu } from "./menu-do-token.js";

const daTela = (ctx) => ctx.contexto?.imagemDoToken ?? null;

registrarItemDoMenu({
  id: "formato",
  rotulo: "Formato",
  icone: Shapes,
  ordem: 102,
  papeis: ["mestre"],
  visivel: (ctx) => Boolean(daTela(ctx)?.tem(ctx.id)),
  campos: (ctx) => [{
    id: "forma", rotulo: "Imagem", padrao: daTela(ctx).livre(ctx.id) ? "livre" : "redonda",
    opcoes: [{ valor: "redonda", rotulo: "Redondo" }, { valor: "livre", rotulo: "Original" }],
  }],
  rotuloDoEnvio: "Aplicar",
  aoAcionar: (ctx, { forma }) => daTela(ctx).definirForma(ctx.id, forma === "livre"),
});

registrarItemDoMenu({
  id: "trocarImagem",
  rotulo: "Trocar Imagem",
  icone: ImageUp,
  ordem: 104,
  papeis: ["mestre"],
  visivel: (ctx) => Boolean(daTela(ctx)),
  aoAcionar: (ctx) => daTela(ctx).trocar(ctx.id),
});

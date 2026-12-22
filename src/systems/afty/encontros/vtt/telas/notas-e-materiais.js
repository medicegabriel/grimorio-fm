/* VTT dos Encontros, o REGISTRO dos painéis Lista de Notas e Materiais. Tarefa T-45, 2026-12-22.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.10 e 4.9, decisões D-15 e T-01.

   O QUE OS PAINÉIS LEEM DO `contexto` da moldura, tudo opcional e só na Sala (`src/nuvem/sala-notas.js` monta):
     contexto.notas       `{ ler, ouvir, reler, jogadores(), nomeDe(conta), limparAviso }`
     contexto.materiais   `{ ler, ouvir, reler, jogadores(), mostrar, publicar, imagem, temImagem(), limparAviso }`
   Sem `contexto.notas` a Lista de Notas é o do Mestre no próprio aparelho. Sem `contexto.materiais` o painel Materiais fica
   Indisponível, porque material só existe na Sala. Os dois só chegam quando alguém abre a aba. */

import { ImageIcon, NotebookPen } from "lucide-react";
import { registrarPainel } from "./encaixes.js";

const TODOS_OS_PAPEIS = ["mestre", "jogador", "espectador"];

registrarPainel({
  id: "notas-do-mapa",
  titulo: "Lista de Notas",
  icone: NotebookPen,
  lado: "direito",
  ordem: 45,
  papeis: TODOS_OS_PAPEIS,
  carregar: () => import("./PainelDeNotas.jsx"),
});

registrarPainel({
  id: "materiais",
  titulo: "Materiais",
  icone: ImageIcon,
  lado: "direito",
  ordem: 50,
  papeis: TODOS_OS_PAPEIS,
  indisponivel: (api) => (api?.contexto?.materiais ? null : "Só na Sala"),
  carregar: () => import("./PainelDeMateriais.jsx"),
});

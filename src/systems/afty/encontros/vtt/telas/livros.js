/* VTT dos Encontros, o REGISTRO do item Livros do trilho (decisão do autor, 2026-12-24). Vale nos três papéis: com o mapa
   aberto o botão flutuante dos Livros some, e este é o caminho até eles. O livro abre em `src/home/LivrosDoSite.jsx`. */

import { BookOpen } from "lucide-react";
import { registrarPainel } from "./encaixes.js";

registrarPainel({
  id: "livros",
  titulo: "Livros",
  icone: BookOpen,
  lado: "esquerdo",
  ordem: 200,
  papeis: ["mestre", "jogador", "espectador"],
  soLeitura: true,
  naFaixaEstreita: true,
  carregar: () => import("./PainelDeLivros.jsx"),
});

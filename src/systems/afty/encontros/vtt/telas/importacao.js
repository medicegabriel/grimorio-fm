/* VTT dos Encontros, o REGISTRO do painel Importar Mapa (a Prévia de Importação). Tarefa T-22, 2026-12-14.

   O componente só chega quando alguém abre o painel (`carregar`), para não entrar no pedaço da moldura. Só o
   Mestre importa, e só no computador (seção 2.3): no toque o botão fica Indisponível. Lado esquerdo, a gaveta
   do preparo. */

import { FileUp } from "lucide-react";
import { registrarPainel } from "./encaixes.js";

export const PAINEL_IMPORTACAO = registrarPainel({
  id: "importar-mapa",
  titulo: "Importar Mapa",
  icone: FileUp,
  lado: "esquerdo",
  ordem: 20,
  soNoComputador: true,
  raro: true, // sem altura para o trilho inteiro, vai para o Mais dele
  carregar: () => import("./PreviaImportacao.jsx"),
});

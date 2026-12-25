/* VTT dos Encontros, a ferramenta PING: chamar a atenção da mesa para um ponto do mapa. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.3 e 4.9 (o ping é evento efêmero, nunca gravado).

   Todos, inclusive o espectador. Esta ferramenta só PEDE o ping: quem o emite e quem o mostra é a tela do Encontro e a
   Sala (`contexto.aoPing({ x, y })`, T-19 e T-32). Sem esse gancho o ping não vai a lugar nenhum, e o painel avisa em
   vez de fingir. No máximo um por meio segundo. O toque longo no vazio (T-44) e o clique do
   scroll do mouse fazem o mesmo pela moldura, com qualquer ferramenta (`usar-gestos.js`). */

import { Radio } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { estadoDasFerramentas } from "./estado.js";

export const INTERVALO_DO_PING_MS = 500;
export const AVISO_PING = "Ping Indisponível";

export const FERRAMENTA_PING = registrarFerramenta({
  id: "ping",
  rotulo: "Ping",
  icone: Radio,
  ordem: 50,
  papeis: ["mestre", "jogador", "espectador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "ping", aviso: null });
    let ultimo = -Infinity;
    return {
      aoApertar(e) {
        const agora = Date.now();
        if (typeof api.contexto?.aoPing !== "function") {
          estado.mudar({ aviso: AVISO_PING });
          return true;
        }
        if (agora - ultimo >= INTERVALO_DO_PING_MS) {
          ultimo = agora;
          api.contexto.aoPing({ x: e.mundo.x, y: e.mundo.y });
        }
        estado.mudar({ aviso: null });
        return true;
      },
      desmontar() {
        estado.mudar({ ativa: null, aviso: null });
      },
    };
  },
});

import { useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { camadasDoPapel, camadasDoAparelho } from "./camadas.js";
import OpcoesDaFerramenta, { AvisoDaFerramenta } from "./OpcoesDaFerramenta.jsx";
import "./ferramentas.css";

/* VTT dos Encontros, o painel FERRAMENTAS: as camadas do mapa e, só na moldura fixa, as opções da ferramenta ativa. Na
   flutuante (`opcoesFora`) elas abrem junto da ferramenta (`OpcoesDaFerramenta.jsx`).
   Tarefa T-15, 2026-12-09. Registrado por `painel.js`, que o carrega só quando alguém abre a aba. */

function Camadas({ papel }) {
  const camadas = camadasDoAparelho();
  const ocultas = useSyncExternalStore(camadas.assinar, camadas.ocultas);
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo">Camadas</legend>
      <div className="vtt-fer-grade">
        {camadasDoPapel(papel).map((c) => {
          const visivel = !ocultas.has(c.id);
          const Icone = visivel ? Eye : EyeOff;
          return (
            <button
              key={c.id} type="button" className="vtt-botao" aria-pressed={visivel}
              onClick={() => camadas.alternar(c.id)}
            >
              <Icone size={16} aria-hidden="true" />{c.rotulo}
            </button>
          );
        })}
      </div>
      <button type="button" className="vtt-botao" disabled={ocultas.size === 0} onClick={() => camadas.mostrarTodas()}>
        Mostrar Todas
      </button>
    </fieldset>
  );
}

export default function PainelDasFerramentas({ papel = "mestre", opcoesFora = false, contexto = null }) {
  return (
    <div className="vtt-fer">
      {!opcoesFora && <AvisoDaFerramenta />}
      {!opcoesFora && <OpcoesDaFerramenta papel={papel} contexto={contexto} />}
      <Camadas papel={papel} />
    </div>
  );
}

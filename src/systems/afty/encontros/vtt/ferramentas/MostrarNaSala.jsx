import { useSyncExternalStore } from "react";
import { Eye, EyeOff } from "lucide-react";
import { estadoDasFerramentas } from "./estado.js";

/* O botão Mostrar à Sala, da Régua e da Área do Mestre (autor, 2026-12-25). Nasce desligado, e volta a desligar com a ferramenta. */

const lerMostrar = () => estadoDasFerramentas().ler().mostrarNaSala;

export default function MostrarNaSala({ classe = "" }) {
  const estado = estadoDasFerramentas();
  const ligado = useSyncExternalStore(estado.assinar, lerMostrar);
  const Icone = ligado ? Eye : EyeOff;
  return (
    <button type="button" className={`vtt-botao ${classe}`.trim()} aria-pressed={ligado} onClick={() => estado.mudar({ mostrarNaSala: !ligado })}>
      <Icone size={18} aria-hidden="true" />Mostrar à Sala
    </button>
  );
}

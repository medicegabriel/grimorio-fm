/* VTT dos Encontros, o que a Régua e a Área mandam AO VIVO à Sala (autor, 2026-12-25). FOLHA das ferramentas.

   A tela dá `contexto.aoMedir(medida | null)` só dentro da Sala. Com `contexto.mostrarMedida === "escolha"` (o Mestre) nada sai do
   aparelho até ele ligar Mostrar à Sala, e a escolha volta a desligada quando ele larga a ferramenta. Quem filtra o que cada
   pessoa vê é `src/nuvem/sala-medidas.js`. */

import { pisoDaApi } from "./comum.js";
import { estadoDasFerramentas } from "./estado.js";

export function criarTransmissao(api) {
  const estado = estadoDasFerramentas();
  let atual = null;
  let mostrando = estado.ler().mostrarNaSala;
  const mandar = () => {
    const c = api.contexto;
    c?.aoMedir?.(c.mostrarMedida === "escolha" && !mostrando ? null : atual);
  };
  const parar = estado.assinar(() => {
    if (estado.ler().mostrarNaSala === mostrando) return;
    mostrando = !mostrando;
    mandar();
  });
  const por = (medida) => {
    if (!medida && !atual) return;
    atual = medida && { ...medida, cenaId: api.cena?.id, piso: pisoDaApi(api) };
    mandar();
  };
  return {
    por,
    fim: () => por(null),
    desmontar() {
      por(null);
      parar();
      estado.mudar({ mostrarNaSala: false });
    },
  };
}

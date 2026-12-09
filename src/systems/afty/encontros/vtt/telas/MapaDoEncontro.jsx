import { useEffect, useMemo } from "react";
import { useCelular } from "../../../../../celular/usar-celular.js";
import MolduraDoMapa from "./MolduraDoMapa.jsx";
import { criarFonteDeBlocos } from "./blocos.js";
import { vttLigado } from "./preferencia.js";

/* VTT dos Encontros, a PORTA do mapa: é este componente que a tela do Encontro monta (T-19).
   Tarefa T-11, 2026-12-08.

   Sem a chave de aparelho `dev_vtt` ele não desenha nada (até a liberação, T-52). T-19 o importa por
   `import()`, para o mapa não entrar no pedaço da luta.

   Ele cria a fonte de blocos a partir de quem sabe ler os bytes (`lerBloco(midia, nome) => Blob | null`, o
   depósito de T-09) e dos manifestos (`{ [midia]: manifesto }`). No celular e na Sala a fonte usa a Versão
   para Jogadores (seção 4.1). `lerBloco` e `manifestos` precisam ser estáveis entre renders: trocá-los
   refaz a fonte. Os demais props são os da MolduraDoMapa. */

function ComFonte({ lerBloco, manifestos, naSala = false, ...resto }) {
  const celular = useCelular();
  const jogadores = celular || naSala;
  // Sem quem leia, toda imagem do mapa é Imagem Ausente, e a mesa segue.
  const blocos = useMemo(
    () => criarFonteDeBlocos({ ler: lerBloco ?? (() => null), manifestos: manifestos ?? {}, jogadores }),
    [lerBloco, manifestos, jogadores],
  );
  useEffect(() => {
    blocos.abrir();
    return () => blocos.encerrar();
  }, [blocos]);

  return <MolduraDoMapa {...resto} blocos={blocos} />;
}

export default function MapaDoEncontro(props) {
  if (!vttLigado() || !props.cena) return null;
  return <ComFonte {...props} />;
}

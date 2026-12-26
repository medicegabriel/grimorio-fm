import { useEffect, useState } from "react";

import { tokenDaSessao } from "../sala-encontro";
import { transporteSupabase } from "../sala-lance";
import { cliente as clienteDaNuvem } from "../sala-rede";

/**
 * A loja de notas, desenhos e materiais (`sala-notas.js`) de quem está na Sala (VTT, T-45). Ela nasce no efeito e morre com a
 * tela, com a conta e com o papel. `ligado` é o mapa ligado no grupo (`vttLigado`) com o modelo 2: sem ele nada do mapa é baixado.
 */
export default function useNotasDaSala(cliente, retrato, ligado) {
  const [loja, setLoja] = useState(null);
  const conta = retrato?.eu?.conta ?? null;
  const papel = retrato?.eu?.papel ?? null;
  useEffect(() => {
    if (!ligado || !conta || !papel) return undefined;
    let vivo = true;
    let minha = null;
    Promise.all([import("../sala-notas"), import("../sala-vtt"), import("../sala-recuperacao")]).then(([notas, vtt, { baseDaMidia }]) => {
      if (!vivo) return;
      const { rpc } = transporteSupabase();
      const { salaId } = cliente;
      minha = notas.criarNotasDaSala({
        salaId, conta, papel,
        transporte: vtt.transporteDoMapa({ cliente: clienteDaNuvem, rpc }),
        midia: vtt.criarMidiaDaSala({ salaId, rpc, base: baseDaMidia(), token: tokenDaSessao }),
        membros: () => cliente.ler().membros,
        epocaVista: () => Number(cliente.ler().membros?.[conta]?.epoca_vista) || 0,
      });
      setLoja(minha);
    }).catch((e) => console.warn("[sala] notas", e?.codigo ?? e));
    return () => {
      vivo = false;
      minha?.desligar();
      setLoja(null);
    };
  }, [cliente, conta, papel, ligado]);
  const epoca = retrato?.membros?.[conta]?.epoca_vista;
  useEffect(() => { loja?.conferirEpoca(); }, [loja, epoca]);
  return loja;
}

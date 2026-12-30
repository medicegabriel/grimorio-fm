import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { transporteSupabase } from "../sala-lance";
import { cliente as clienteDaNuvem } from "../sala-rede";

const VAZIO = Object.freeze({ pronto: false, extensoes: Object.freeze([]), aviso: null });
const DESLIGADA = Object.freeze({ ext: null, puro: null }); // a loja, e o módulo das extensões (vtt/extensoes.js)
const semOuvir = () => () => {};
const lerVazio = () => VAZIO;

/**
 * As extensões de quem está na Sala (VTT, T-47). A loja (`sala-extensoes.js`) nasce no efeito e morre com a tela, com a conta e com
 * o papel. `ligado` é o mapa ligado no grupo (`vttLigado`) com o modelo 2. O Mestre passa `mapa`, a `loja` da Sala, e liga `aoExecutar` e `aoEstado`
 * por cima dos que a tela do Encontro já recebia (`daTela`). Quem joga passa só `cliente`, `retrato` e `ligado`. Tudo daqui chega
 * por `import()`: a Sala sem o mapa não baixa nada das extensões.
 */
export default function useExtensoesDaSala({ cliente, retrato, ligado, mapa = null, loja = null, aoExecutar = null, aoEstado = null }) {
  const [{ ext, puro }, setLigada] = useState(DESLIGADA);
  const conta = retrato.eu?.conta ?? null;
  const papel = retrato.eu?.papel ?? null;
  const mestre = papel === "mestre";
  const estadoRef = useRef(null);
  const [daMesa, setDaMesa] = useState("{}");
  const pode = ligado && conta && papel && (!mestre || mapa);
  useEffect(() => {
    if (!pode) return undefined;
    let vivo = true;
    let minha = null;
    Promise.all([
      import("../sala-extensoes"), import("../sala-vtt"), import("../../systems/afty/encontros/vtt/extensoes"),
    ]).then(([m, vtt, doPacote]) => {
      if (!vivo) return;
      minha = m.criarExtensoesDaSala({
        salaId: cliente.salaId, papel, mapa: mestre ? mapa : null,
        transporte: vtt.transporteDoMapa({ cliente: clienteDaNuvem, rpc: transporteSupabase().rpc }),
        encontro: () => estadoRef.current?.encontro ?? null, acoes: () => estadoRef.current?.acoes ?? null,
      });
      setLigada({ ext: minha, puro: doPacote });
    }).catch((e) => console.warn("[sala] extensões", e?.codigo ?? e));
    return () => { vivo = false; minha?.desligar(); setLigada(DESLIGADA); };
  }, [pode, conta, papel, mestre, cliente, mapa]);

  const estado = useSyncExternalStore(ext?.ouvir ?? semOuvir, ext?.ler ?? lerVazio);
  const executou = useCallback((saida, antes) => {
    aoExecutar?.(saida, antes);
    // O passo de uma macro também é uma ação, e macro não dispara macro.
    if (ext && !saida.idExecucao) loja?.depoisDoLance((lance) => { ext.aoLance(lance, saida.mundo?.encontro); });
  }, [aoExecutar, ext, loja]);
  const recebeu = useCallback((e) => {
    aoEstado?.(e);
    estadoRef.current = e;
    setDaMesa(JSON.stringify({
      resumos: puro?.condicoesDosResumos(e?.derivado?.resumos), combatentes: (e?.encontro?.combatentes ?? []).map((c) => ({ id: c.id, nome: c.nome })),
    }));
  }, [aoEstado, puro]);
  const mesa = useMemo(() => JSON.parse(daMesa), [daMesa]);
  const condicoes = useMemo(() => (mestre ? mesa.resumos : puro?.condicoesDosResumos(retrato.resumos)) ?? {}, [mestre, mesa, puro, retrato.resumos]);
  const { extensoes } = estado;
  const marcar = useCallback((marcas) => (puro ? puro.marcasDasExtensoes(extensoes, condicoes, marcas) : marcas), [puro, extensoes, condicoes]);
  const daTela = useMemo(() => ({ aoExecutar: executou, aoEstado: recebeu }), [executou, recebeu]);
  return { loja: ext, estado, combatentes: mesa.combatentes ?? [], daTela, marcar };
}

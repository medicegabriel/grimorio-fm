import React, { useState, useSyncExternalStore } from "react";
import { Aviso } from "../../systems/afty/encontros/telas/pecas-encontro";
import {
  AVISOS_RECUPERACAO, dispensarAviso, estadoDaRecuperacao, ouvirRecuperacao, tentarDeNovo,
} from "../sala-recuperacao";

export default function AvisosDaRecuperacao({ lista }) {
  const { recuperados, aRecuperar, rodando } = useSyncExternalStore(ouvirRecuperacao, estadoDaRecuperacao, estadoDaRecuperacao);
  const [tentando, setTentando] = useState(null);
  const recuperar = async (salaId) => {
    setTentando(salaId);
    try { await tentarDeNovo(salaId, { lista: () => lista }); }
    finally { setTentando(null); }
  };
  return (
    <>
      {recuperados.map(({ salaId, nome }) => (
        <Aviso key={salaId} tom="cura" onFechar={() => dispensarAviso(salaId)}>
          {AVISOS_RECUPERACAO.RECUPERADO} ({nome})
        </Aviso>
      ))}
      {aRecuperar.map(({ salaId, nome, motivo }) => (
        <Aviso
          key={salaId}
          onFechar={() => dispensarAviso(salaId)}
          acao={<button type="button" className="afty-botao" disabled={rodando || tentando !== null} onClick={() => recuperar(salaId)}>{AVISOS_RECUPERACAO.BOTAO}</button>}
        >
          <span title={motivo}>{AVISOS_RECUPERACAO.A_RECUPERAR} ({nome})</span>
        </Aviso>
      ))}
    </>
  );
}

import React, { useMemo, useState } from "react";
import { Send, Swords } from "lucide-react";

import { Aviso, Dialogo } from "../../systems/afty/encontros/telas/pecas-encontro";
import { armasDoPersonagem, cenaDaPrevia, modoDaPrevia, previaDoAtaque, rolarAtaqueDoJogador } from "../sala-ataque";
import "./ataque-do-jogador.css";

/**
 * O ATAQUE DE QUEM JOGA, PELO MAPA (VTT, A0, 2026-12-22). A arma do próprio personagem, a prévia com o que a vista mostra, a
 * rolagem e o pedido de Dano ao dono do alvo ou ao Mestre. As contas e a gravação são de `../sala-ataque.js`.
 *
 * `rolado` mora no mapa, e não aqui: quem fecha a janela depois de rolar ainda manda o mesmo pedido pelo aviso.
 */

const MODOS = { normal: "Normal", vantagem: "Vantagem", desvantagem: "Desvantagem" };

function Linha({ rotulo, children }) {
  return <label className="ec-rotulado ec-rotulado-linha sl-atq-linha"><span>{rotulo}</span>{children}</label>;
}

export default function AtaqueDoJogador({
  retrato, atacantes, lerPersonagem, alvos, alvoInicial, cena, elementos, tokens, diagonal, rolado, aoRolar, aoEnviar, aoFechar,
}) {
  const [escolhido, setAtacanteId] = useState(null);
  const [alvoId, setAlvoId] = useState(alvoInicial ?? alvos[0]?.id ?? "");
  const [usoId, setUsoId] = useState(null);
  const [modo, setModo] = useState("normal");
  const [erro, setErro] = useState(null);

  const atacanteId = atacantes.includes(escolhido) ? escolhido : atacantes[0];
  const meu = atacanteId ? lerPersonagem(atacanteId) : null;
  const armas = useMemo(() => armasDoPersonagem(meu), [meu]);
  const uso = (armas.find((a) => a.id === usoId) ?? armas[0])?.uso ?? null;
  const cenaMedida = useMemo(() => cenaDaPrevia(cena, elementos), [cena, elementos]);
  const alvo = alvos.find((a) => a.id === alvoId) ?? null;
  const previa = useMemo(() => (meu && uso && alvo && cenaMedida
    ? previaDoAtaque({ cena: cenaMedida, tokens, resumos: retrato.resumos, meu, alvoId, uso, diagonal }) : null),
  [cenaMedida, tokens, retrato.resumos, meu, alvo, alvoId, uso, diagonal]);
  const efetivo = uso ? modoDaPrevia(uso, previa, modo) : modo;

  const rolar = () => {
    const r = rolarAtaqueDoJogador({ retrato, meu, uso, alvoId, modo, previa });
    setErro(r.ok ? null : r.erro);
    if (r.ok) aoRolar({ ataque: r.ataque, dano: r.dano, pedido: r.pedido, arma: uso.rotulo, alvoNome: alvo.nome });
  };

  const rodape = rolado ? (
    <button type="button" className="afty-botao" data-afty-tom="dano" disabled={rolado.enviando || !rolado.pedido.entrada.valor} onClick={aoEnviar}>
      <Send aria-hidden="true" />{`Pedir Dano ${rolado.pedido.entrada.valor}`}
    </button>
  ) : (
    <>
      <button type="button" className="afty-botao" onClick={aoFechar}>Cancelar</button>
      <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={!previa} onClick={rolar}>Rolar</button>
    </>
  );

  return (
    <Dialogo titulo="Atacar" icone={Swords} onFechar={aoFechar} rodape={rodape} largura="26rem">
      {rolado ? (
        <div className="sl-atq">
          <Linha rotulo="Alvo"><b>{rolado.alvoNome}</b></Linha>
          <Linha rotulo="Arma"><b>{rolado.arma}</b></Linha>
          <Linha rotulo="Acerto"><b className="afty-valor">{rolado.ataque.total}{rolado.ataque.critico ? " · Crítico" : ""}</b></Linha>
          <Linha rotulo="Dano"><b className="afty-valor">{rolado.dano.total}</b></Linha>
          {rolado.erro && <Aviso>{rolado.erro}</Aviso>}
        </div>
      ) : (
        <div className="sl-atq">
          {atacantes.length > 1 && (
            <Linha rotulo="Atacante">
              <select className="ec-campo" value={atacanteId} onChange={(e) => { setAtacanteId(e.target.value); setUsoId(null); }}>
                {atacantes.map((id) => <option key={id} value={id}>{retrato.resumos[id]?.nome}</option>)}
              </select>
            </Linha>
          )}
          <Linha rotulo="Alvo">
            <select className="ec-campo" value={alvoId} onChange={(e) => setAlvoId(e.target.value)}>
              {!alvo && <option value={alvoId}>Escolha o Alvo</option>}
              {alvos.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </Linha>
          <Linha rotulo="Arma">
            <select className="ec-campo" value={uso?.id ?? ""} disabled={!armas.length} onChange={(e) => setUsoId(e.target.value)} data-foco-inicial>
              {armas.map((a) => <option key={a.id} value={a.id}>{a.rotulo}</option>)}
            </select>
          </Linha>
          <Linha rotulo="Modo">
            <select className="ec-campo" value={modo} onChange={(e) => setModo(e.target.value)}>
              {Object.entries(MODOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </Linha>
          {previa && <Linha rotulo="Distância"><b className="afty-valor">{previa.distanciaM == null ? "Sem Medida" : `${String(previa.distanciaM).replace(".", ",")} m`}</b></Linha>}
          {efetivo !== modo && <Linha rotulo="Rola com"><b>{MODOS[efetivo]}</b></Linha>}
          {!armas.length && <Aviso>Sem Ataque na Ficha</Aviso>}
          {previa?.avisos.map((a) => <Aviso key={a}>{a}</Aviso>)}
          {erro && <Aviso onFechar={() => setErro(null)}>{erro}</Aviso>}
        </div>
      )}
    </Dialogo>
  );
}

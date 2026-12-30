import React, { useState } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";

import { Aviso } from "../../systems/afty/encontros/telas/pecas-encontro";
import { FASE } from "../sala-cliente";
import { estadoDosVitais, vitaisDoMestre } from "../sala-telas";

/**
 * A Vida, o PE e a Alma escondidos dos outros participantes (2026-12-23): o jogador pede, o Mestre aceita ou nega, e os dois
 * voltam a mostrar quando quiserem. O corte é do banco (`ocultar_vitais`, supabase/salas.sql). No banco sem esse SQL o estado
 * vem null e nada disto aparece.
 */

/* Uma ação por vez, com a recusa do banco como aviso ao lado do botão. */
function useAcaoDosVitais(cliente) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);
  const agir = async (combatente, acao) => {
    setOcupado(true);
    setErro(null);
    try { await cliente.ocultarVitais(combatente, acao); } catch (e) { setErro(e?.codigo ?? "Falha na Sala"); } finally { setOcupado(false); }
  };
  return { ocupado, agir, aviso: erro && <Aviso onFechar={() => setErro(null)}>{erro}</Aviso> };
}

/** O controle do jogador no próprio personagem. */
export function EsconderVitais({ retrato, cliente, combatente }) {
  const { ocupado, agir, aviso } = useAcaoDosVitais(cliente);
  const estado = estadoDosVitais(retrato, combatente);
  if (!estado) return null;
  const travado = ocupado || retrato.fase !== FASE.PRONTA;
  const botao = (acao, Icone, rotulo) => (
    <button type="button" className="afty-botao" disabled={travado} onClick={() => agir(combatente, acao)}><Icone aria-hidden="true" />{rotulo}</button>
  );
  return (
    <span className="sl-vitais-jogador">
      {estado === "pedido" && <><span className="sl-estado sl-vitais-estado" role="status"><EyeOff aria-hidden="true" />Esconder Vida, PE e Alma: Pendente</span>{botao("cancelar", X, "Cancelar Pedido")}</>}
      {estado === "oculto" && <><span className="sl-estado sl-vitais-estado" role="status"><EyeOff aria-hidden="true" />Vida, PE e Alma Escondidos</span>{botao("mostrar", Eye, "Voltar a Mostrar")}</>}
      {estado === "negado" && <span className="sl-estado sl-vitais-estado" data-estado="recusado" role="status">Pedido Negado</span>}
      {(estado === "visivel" || estado === "negado") && botao("pedir", EyeOff, "Esconder Vida, PE e Alma")}
      {aviso}
    </span>
  );
}

/** Os pedidos pendentes, no topo da tela de quem é Mestre. */
export function PedidosDeVitais({ retrato, cliente }) {
  const { ocupado, agir, aviso } = useAcaoDosVitais(cliente);
  const pedidos = vitaisDoMestre(retrato).filter((p) => p.estado === "pedido");
  return (
    <>
      {pedidos.map((p) => (
        <Aviso key={p.id} tom="info" acao={<BotoesDoPedido id={p.id} ocupado={ocupado} agir={agir} />}>
          Pedido para Esconder Vida, PE e Alma: <span className="sl-pedido-quem">{p.nome}</span>{p.jogador && p.jogador !== p.nome && <> <span className="sl-pedido-quem">({p.jogador})</span></>}
        </Aviso>
      ))}
      {aviso}
    </>
  );
}

const BotoesDoPedido = ({ id, ocupado, agir }) => (
  <span className="sl-item-botoes sl-decisao">
    <button type="button" className="afty-botao" data-afty-tom="cura" disabled={ocupado} onClick={() => agir(id, "aceitar")}><Check aria-hidden="true" />Aceitar</button>
    <button type="button" className="afty-botao" disabled={ocupado} onClick={() => agir(id, "negar")}><X aria-hidden="true" />Negar</button>
  </span>
);

/** O lado do Mestre num personagem só: o estado e o que dá para fazer. */
export function VitaisDoPersonagem({ retrato, cliente, combatente }) {
  const { ocupado, agir, aviso } = useAcaoDosVitais(cliente);
  const v = vitaisDoMestre(retrato).find((x) => x.id === combatente);
  if (!v) return aviso;
  return (
    <>
      <span className="sl-item-botoes sl-vitais">
        <span className="sl-estado"><EyeOff aria-hidden="true" />{v.estado === "pedido" ? "Pedido para Esconder" : "Escondidos dos Jogadores"}</span>
        {v.estado === "pedido" ? <BotoesDoPedido id={v.id} ocupado={ocupado} agir={agir} /> : (
          <button type="button" className="afty-botao" disabled={ocupado} onClick={() => agir(v.id, "mostrar")}><Eye aria-hidden="true" />Voltar a Mostrar</button>
        )}
      </span>
      {aviso}
    </>
  );
}

/** A seção dos Controles da Sala: quem pediu e quem está escondido. */
export function VitaisNosControles({ retrato, cliente }) {
  const lista = vitaisDoMestre(retrato);
  if (!lista.length) return null;
  return (
    <section className="ec-config-grupo" aria-label="Vida, PE e Alma">
      <h3 className="ec-config-titulo"><EyeOff aria-hidden="true" />Vida, PE e Alma<small className="ec-contagem">{lista.length}</small></h3>
      <ul className="sl-membros">
        {lista.map((v) => (
          <li key={v.id} className="sl-membro">
            <span className="sl-membro-texto">
              <span className="ec-fila-nome" title={v.nome}>{v.nome}</span>
              {v.jogador && v.jogador !== v.nome && <span className="ec-fila-meta"><span>{v.jogador}</span></span>}
            </span>
            <VitaisDoPersonagem retrato={retrato} cliente={cliente} combatente={v.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}

import React from "react";
import { HandHelping } from "lucide-react";

import { Aviso } from "../../systems/afty/encontros/telas/pecas-encontro";
import { horaDe } from "./sala-ui-dados";

/**
 * As peças do mapa na Sala que o Mestre vê fora do mapa em si (VTT, T-32, 2026-12-21): os avisos e os pedidos de movimento, que a
 * tela do Encontro mostra por cima do mapa, e as linhas da delegação (T-34), que ficam com o Registro da Sala.
 */

/**
 * `pedidos` são os pendentes, com o nome de quem anda e de quem pediu. Aceitar move o token pelo banco, que confere a versão: quem
 * já saiu do lugar volta como Pedido Desatualizado. `visto` é o pedido com o caminho à mostra no mapa.
 */
export function AvisosDoMapa({ avisos, onLimparAviso, avisoDaDelegacao, onLimparDelegacao, pedidos, visto, onVer, onResponder }) {
  return (
    <>
      {avisos.map((texto) => <Aviso key={texto} onFechar={() => onLimparAviso(texto)}>{texto}</Aviso>)}
      {avisoDaDelegacao && <Aviso onFechar={onLimparDelegacao}>{avisoDaDelegacao}</Aviso>}
      {pedidos.map((p) => (
        <Aviso key={p.id} tom="info" acao={(
          <>
            <button type="button" className="afty-botao" aria-pressed={visto === p.id} onClick={() => onVer(visto === p.id ? null : p.id)}>Ver</button>
            <button type="button" className="afty-botao" onClick={() => onResponder(p.id, true)}>Aceitar</button>
            <button type="button" className="afty-botao" onClick={() => onResponder(p.id, false)}>Recusar</button>
          </>
        )}>
          {`Pedido de Movimento: ${p.nome} (${p.jogador})`}
        </Aviso>
      ))}
    </>
  );
}

/** Quem controlou o quê durante a Sala, da linha mais antiga à mais nova. */
export function RegistroDaDelegacao({ linhas }) {
  if (!linhas?.length) return null;
  return (
    <section className="afty-card ec-secao" aria-label="Delegações">
      <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><HandHelping aria-hidden="true" />Delegações<small>{linhas.length}</small></h2></div>
      <ol className="sl-fichas">
        {linhas.map((l) => <li key={l.id}><small>{horaDe(l.em)}</small> {l.texto}</li>)}
      </ol>
    </section>
  );
}

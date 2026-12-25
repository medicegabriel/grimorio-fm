import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { deriveAfty } from "../../systems/afty/afty-derive";
import { atualizar, ler } from "../../systems/afty/ficha/sessao-loja";
import { passoDeConsumirReacao } from "../../systems/afty/encontros/vtt/automacao/ataque-no-mapa";
import { Aviso } from "../../systems/afty/encontros/telas/pecas-encontro";
import { aplicarRespostasDaSala, controladorAtual, pedidoRecebido, responderNoControlador } from "../sala-reacoes";

/* `lugar` é a camada de avisos do mapa inteiro. Só o que se desenha muda de lugar: a fila mora aqui e o pedido chega uma vez só, então
   remontar este componente ao abrir ou fechar o mapa perderia a reação. */
export default function ReacoesDoJogador({ cliente, retrato, meus, epoca, conta, lugar = null }) {
  const [fila, definir] = useState([]);
  const [erro, avisar] = useState(null);
  const ocupado = useRef(false);
  useEffect(() => {
    let vivo = true;
    let parar;
    cliente.ouvirReacoes(conta, epoca, (mensagem) => {
      if (!vivo) return;
      const p = pedidoRecebido(mensagem, { conta });
      if (p?.estado !== "pendente" || controladorAtual(cliente.ler(), p.atacanteId) !== conta) return;
      definir((f) => f.some((x) => x.id === p.id) ? f : [...f, p]);
    }).then((fim) => { if (vivo) parar = fim; else fim(); }).catch(() => { if (vivo) avisar("Reações Indisponíveis"); });
    return () => { vivo = false; parar?.(); };
  }, [cliente, conta, epoca]);
  const responder = async (p, ficha, aceitar) => {
    if (ocupado.current || controladorAtual(cliente.ler(), p.atacanteId) !== conta) return;
    ocupado.current = true;
    avisar(null);
    try {
      const r = responderNoControlador(p, { aceitar, conta });
      if (!r.ok) throw Error(r.erro);
      const passo = aceitar && passoDeConsumirReacao(deriveAfty(ficha), { opId: p.id });
      if (passo) passo(ler(ficha.id));
      const gravado = await cliente.registrar("rolagem", r.sinal);
      if (passo && gravado && !gravado.repetido && controladorAtual(cliente.ler(), p.atacanteId) === conta) atualizar(ficha.id, passo);
      definir((f) => f.filter((x) => x.id !== p.id));
    } catch (e) { avisar(e.codigo ?? e.message); }
    finally { ocupado.current = false; }
  };
  const ativos = aplicarRespostasDaSala(fila, retrato.operacoes).fila.filter((p) => p.estado === "pendente" && controladorAtual(retrato, p.atacanteId) === conta);
  if (!ativos.length && !erro) return null;
  const pedidos = <>
    {erro && <Aviso onFechar={() => avisar(null)}>{erro}</Aviso>}
    {ativos.map((p) => {
      const ficha = meus.find((m) => m.resumo.combatente === p.atacanteId)?.ficha;
      return ficha && <Aviso key={p.id} acao={<>
        <button className="afty-botao" type="button" onClick={() => responder(p, ficha, true)}>Aceitar</button>
        <button className="afty-botao" type="button" onClick={() => responder(p, ficha, false)}>Dispensar</button>
      </>}>{p.rotulo} · {ficha.name}</Aviso>;
    })}
  </>;
  return lugar ? createPortal(<div className="ec-avisos">{pedidos}</div>, lugar) : <div className="afty-ficha ec-raiz sl-avisos">{pedidos}</div>;
}

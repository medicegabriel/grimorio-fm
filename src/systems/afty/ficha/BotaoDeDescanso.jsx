import React, { useId, useRef, useState } from "react";
import { Moon, Sunset } from "lucide-react";
import { marionetesParaReparo } from "./ficha-sessao";

const DESCANSO_UNICO = { tipo: undefined, nome: "Descanso", Icone: Moon, title: "Descanso: devolve os recursos e zera a rodada" };
// A ficha do Eclesiastes tem os dois descansos (autor, 2026-11-29). O `curto` leva o nome curto que cabe no cabeçalho.
const DESCANSOS_ECLESIASTES = [
  { tipo: "curto", nome: "Descanso Curto", curto: "Curto", Icone: Sunset, title: "Descanso Curto" },
  { tipo: "longo", nome: "Descanso Longo", curto: "Longo", Icone: Moon, title: "Descanso Longo" },
];

/**
 * A escolha de um reparo por dono, na Ficha e nos descansos do Encontro.
 * Fora do Eclesiastes é um botão só. Com alguma ficha da edição (a própria, ou uma entre os `combatentes`) saem Descanso Curto e
 * Descanso Longo, e o `onDescansar(escolhas, tipo)` recebe qual deles. Quem não é da edição ignora o tipo.
 */
export default function BotaoDeDescanso({ sessao, derived, onDescansar, rotulo = null, combatentes = null }) {
  const dialogo = useRef(null);
  const tituloId = useId();
  const [escolhas, setEscolhas] = useState({});
  const [pedido, setPedido] = useState(DESCANSO_UNICO);
  const donos = (combatentes ?? [{ id: "ficha", sessao, derived }]).filter((c) => c.sessao && c.derived);
  const botoes = donos.some((c) => c.derived.eclesiastes) ? DESCANSOS_ECLESIASTES : [DESCANSO_UNICO];
  const grupos = donos
    .map((c) => ({ ...c, marionetes: marionetesParaReparo(c.sessao, c.derived) }))
    .filter((c) => c.marionetes.length > 0);
  const completas = grupos.every((c) => c.marionetes.some((inv) => inv.id === escolhas[c.id]));
  const abrir = (descanso) => {
    if (!grupos.length) { onDescansar(combatentes ? {} : null, descanso.tipo); return; }
    setEscolhas({});
    setPedido(descanso);
    dialogo.current.showModal();
  };
  const confirmar = (e) => {
    e.preventDefault();
    if (!completas) return;
    dialogo.current.close();
    onDescansar(combatentes ? escolhas : escolhas.ficha, pedido.tipo);
  };
  return (
    <>
      {botoes.map((d) => {
        // Com texto próprio (o Encontro), o botão da edição leva o nome inteiro. No cabeçalho da Ficha, o nome curto.
        const texto = !d.tipo ? rotulo : !rotulo ? d.curto : combatentes ? `${d.nome} em Todos` : d.nome;
        return (
          <button key={d.nome} type="button" className="afty-botao" onClick={() => abrir(d)} data-descanso={d.tipo}
            title={d.title} aria-label={d.tipo ? (combatentes ? `${d.nome} em Todos` : d.nome) : rotulo || "Descanso"}>
            <d.Icone className="w-4 h-4" aria-hidden="true" />
            {d.tipo ? <span data-descanso-texto>{texto}</span> : texto}
          </button>
        );
      })}
      <dialog ref={dialogo} aria-labelledby={tituloId} className="afty-card p-4"
        style={{ width: "min(28rem, calc(100vw - 2rem))", maxHeight: "calc(100dvh - 2rem)", overflowY: "auto", margin: "auto", color: "var(--afty-texto)" }}>
        <form onSubmit={confirmar} className="space-y-4">
          <h2 id={tituloId} className="afty-card-titulo text-sm! m-0!">{pedido.nome}</h2>
          {grupos.map((c, indice) => (
            <label key={c.id} className="block space-y-2">
              <span className="afty-rotulo block">{combatentes ? `Marionete de ${c.nome}` : "Marionete a Reparar"}</span>
              <select value={escolhas[c.id] || ""}
                onChange={(e) => setEscolhas((atual) => ({ ...atual, [c.id]: e.target.value }))}
                className="afty-campo w-full p-2" autoFocus={indice === 0}
                style={{ background: "var(--afty-poco)", border: "1px solid var(--afty-borda)", borderRadius: "var(--afty-raio-peq)" }}>
                <option value="" disabled>Selecionar Marionete</option>
                {c.marionetes.map((inv) => <option key={inv.id} value={inv.id}>{inv.nome || "Marionete Sem Nome"}</option>)}
              </select>
            </label>
          ))}
          <div className="flex justify-end gap-2 flex-wrap">
            <button type="button" className="afty-botao" onClick={() => dialogo.current.close()}>Cancelar</button>
            <button type="submit" className="afty-botao" disabled={!completas}>{pedido.tipo ? pedido.nome : "Descansar"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

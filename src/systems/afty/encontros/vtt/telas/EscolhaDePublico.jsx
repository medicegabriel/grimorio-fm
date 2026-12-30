import { useId } from "react";

import { MODO_DE_PUBLICO as M } from "./publico-da-mesa.js";

/* VTT dos Encontros, a escolha do público (tarefa T-45): só, todos ou jogadores escolhidos. Sem jogador na Sala, a terceira
   opção não aparece. `valor` é `{ modo, contas }`. */

export default function EscolhaDePublico({ valor, aoMudar, jogadores = [], rotuloSo = null, desativado = false }) {
  const nome = useId();
  const opcoes = [
    ...(rotuloSo ? [[M.SO, rotuloSo]] : []),
    [M.TODOS, "Todos"],
    ...(jogadores.length ? [[M.ESCOLHIDOS, "Jogadores Escolhidos"]] : []),
  ];
  const alternar = (id) => aoMudar({
    modo: M.ESCOLHIDOS, contas: valor.contas.includes(id) ? valor.contas.filter((c) => c !== id) : [...valor.contas, id],
  });
  return (
    <fieldset className="vtt-notas-publico" disabled={desativado}>
      <legend>Público</legend>
      {opcoes.map(([modo, rotulo]) => (
        <label key={modo} className="vtt-notas-opcao">
          <input type="radio" name={nome} checked={valor.modo === modo} onChange={() => aoMudar({ ...valor, modo })} />
          {rotulo}
        </label>
      ))}
      {valor.modo === M.ESCOLHIDOS && (
        <div className="vtt-notas-contas" role="group" aria-label="Jogadores Escolhidos">
          {jogadores.map((j) => (
            <label key={j.id} className="vtt-notas-opcao">
              <span className="ec-caixa"><input type="checkbox" checked={valor.contas.includes(j.id)} onChange={() => alternar(j.id)} /></span>
              {j.nome}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

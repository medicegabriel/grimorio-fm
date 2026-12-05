import { useState } from "react";
import { pedidoAcerto } from "../afty/ficha/abas-g2/rolagens-acoes";
import { emCombateNaSessao } from "../afty/ficha/ficha-sessao";
import { CUSTO_ATAQUE_EXTRA_ECL } from "./pacotes-nativos";
import { CUSTO_GOLPE_RELAMPAGO_ECL, executaAtaqueEcl, podeAtaqueExtraEcl, temGolpeRelampagoEcl } from "./ataques";

export default function PainelAtaquesEcl({ derived, sessao, rolar }) {
  const [armaId, setArmaId] = useState("");
  const extra = podeAtaqueExtraEcl(derived);
  const relampago = temGolpeRelampagoEcl(derived);
  const linhas = derived.dano?.entradas ?? [];
  const linha = linhas.find((opcao) => opcao.id === armaId) ?? linhas[0];
  const desarmado = linhas.find((opcao) => opcao.id === "basico");
  if ((!extra && !relampago) || !linha || !emCombateNaSessao(sessao)) return null;

  const botao = (tipo, nome, arma) => {
    const transicao = (atual) => executaAtaqueEcl(atual, derived, arma, tipo);
    return <button type="button" className="afty-botao" disabled={transicao(sessao) === sessao}
      onClick={() => rolar({ ...pedidoAcerto(arma), rotulo: nome }, transicao)}>{nome}</button>;
  };
  return <section className="afty-card mb-3 flex flex-wrap items-center gap-2 p-3" aria-label="Ação Atacar">
    <label className="flex items-center gap-2 text-sm">Ataque
      <select className="afty-input" value={linha.id} onChange={(evento) => setArmaId(evento.target.value)}>
        {linhas.map((opcao) => <option key={opcao.id} value={opcao.id}>{opcao.nome}</option>)}
      </select>
    </label>
    {botao("atacar", "Atacar", linha)}
    {extra && botao("extra", `Ataque Extra · ${CUSTO_ATAQUE_EXTRA_ECL} PE`, linha)}
    {relampago && desarmado && botao("relampago", `Golpe Relâmpago · ${CUSTO_GOLPE_RELAMPAGO_ECL} PE`, desarmado)}
  </section>;
}

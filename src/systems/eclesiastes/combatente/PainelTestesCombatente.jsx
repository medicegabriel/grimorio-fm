import { useState } from "react";
import { pedidoTeste } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { emCombateNaSessao } from "../../afty/ficha/ficha-sessao";
import { desafiaSorte, pagaImproviso, periciaSemTreino, podeDesafiarSorte, testesDaSorte } from "./bucaneiro";
import { temPoderCombatente } from "./combate";
import { pagaCamuflagem, preparaDesarmeInvestigador } from "./explorador";

function TestesExplorador({ derived, sessao, rolar }) {
  const [cd, setCD] = useState("");
  const [pericia, setPericia] = useState("prestidigitacao");
  const testes = derived.testes.pericias;
  const furtividade = testes.find((p) => p.id === "furtividade");
  const desarme = testes.find((p) => p.id === pericia);
  const camuflagem = temPoderCombatente(derived, "c139");
  const investigador = temPoderCombatente(derived, "c098");
  if (!rolar || (!camuflagem && !investigador)) return null;
  return <>
    {camuflagem && furtividade && <button type="button" className="afty-botao justify-self-start"
      disabled={pagaCamuflagem(sessao, derived) === sessao}
      onClick={() => rolar({ ...pedidoTeste({ ...furtividade, periciaId: "furtividade" }), rotulo: "Camuflagem" },
        (s) => pagaCamuflagem(s, derived))}>Camuflagem · 5 PE</button>}
    {investigador && <div className="flex flex-wrap items-end gap-2" role="group" aria-label="Desarmar Armadilha">
      <label className="grid gap-1"><span className="afty-rotulo">Perícia de Desarme</span>
        <select className="afty-campo ecl-campo" value={pericia} onChange={(e) => setPericia(e.target.value)}>
          {testes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label className="grid gap-1"><span className="afty-rotulo">CD de Desarme</span>
        <input className="afty-campo ecl-campo" type="number" min="0" value={cd} onChange={(e) => setCD(e.target.value)} />
      </label>
      <button type="button" className="afty-botao" disabled={!desarme || !cd.trim() || !preparaDesarmeInvestigador(sessao, derived)}
        onClick={() => rolar({ ...pedidoTeste({ ...desarme, periciaId: pericia }), rotulo: "Desarmar Armadilha",
          modo: "vantagem", cd: Number(cd) }, emCombateNaSessao(sessao)
          ? (s) => preparaDesarmeInvestigador(s, derived)?.sessao ?? s : undefined)}>Desarmar · Ação Bônus</button>
    </div>}
  </>;
}

export default function PainelTestesCombatente({ derived, sessao, onSessao, rolar }) {
  const [periciaId, setPericia] = useState("");
  const [testeId, setTeste] = useState("");
  const [falha, setFalha] = useState(false);
  const improviso = temPoderCombatente(derived, "improviso");
  const sorte = temPoderCombatente(derived, "c045");
  const pericias = improviso ? derived.testes.pericias.filter(periciaSemTreino) : [];
  const pericia = pericias.find((p) => p.id === periciaId);
  const testes = sorte ? testesDaSorte(sessao) : [];
  const teste = testes.find((r) => r.id === testeId);
  if (!improviso && !sorte && !temPoderCombatente(derived, "c139") && !temPoderCombatente(derived, "c098")) return null;
  return <section className="grid gap-2" aria-label="Testes do Combatente">
    <TestesExplorador derived={derived} sessao={sessao} rolar={rolar} />
    {improviso && rolar && <div className="flex flex-wrap items-center gap-2">
      <select className="afty-campo ecl-campo" aria-label="Perícia sem Treino" value={periciaId}
        onChange={(e) => setPericia(e.target.value)}>
        <option value="">Perícia sem Treino</option>
        {pericias.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
      </select>
      <button type="button" className="afty-botao" disabled={!pericia || pagaImproviso(sessao, derived, pericia.id) === sessao}
        onClick={() => rolar({ ...pedidoTeste({ ...pericia, periciaId: pericia.id,
          bonus: pericia.bonus + derived.maestria }), fontes: [...(pericia.partes ?? []), { label: "Improviso", valor: derived.maestria }] },
        (s) => pagaImproviso(s, derived, pericia.id))}>Improviso · 2 PE</button>
    </div>}
    {sorte && <div className="flex flex-wrap items-center gap-2">
      <select className="afty-campo ecl-campo" aria-label="Teste de Perícia Falho" value={testeId}
        onChange={(e) => { setTeste(e.target.value); setFalha(false); }}>
        <option value="">Teste de Perícia Falho</option>
        {testes.map((r) => <option key={r.id} value={r.id}>{r.rotulo} · {r.total}</option>)}
      </select>
      {teste && teste.sucesso == null && <label className="flex gap-2 text-sm"><input type="checkbox"
        checked={falha} onChange={(e) => setFalha(e.target.checked)} />Falha Confirmada</label>}
      <button type="button" className="afty-botao" disabled={!podeDesafiarSorte(sessao, derived, testeId, falha)}
        onClick={() => {
          const quantidade = (teste.extras ?? []).reduce((soma, extra) => soma + extra.qtd, 2);
          const resultados = Array.from({ length: quantidade }, () => Math.random());
          onSessao((s) => {
            let indice = 0;
            return desafiaSorte(s, derived, testeId, falha, () => resultados[indice++] ?? 0);
          });
          setTeste(""); setFalha(false);
        }}>Desafiar a Sorte · 2 PE</button>
    </div>}
  </section>;
}

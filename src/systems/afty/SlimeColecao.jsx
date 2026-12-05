import React, { useState } from "react";
import { CAPACIDADES_SLIME, temSlimeHibrido } from "./afty-slime";

export default function SlimeColecao({ creature, patch }) {
  const [nome, setNome] = useState("");
  const [armaNome, setArmaNome] = useState("");
  const [garra, setGarra] = useState(false);
  if (!temSlimeHibrido(creature)) return null;
  const dados = creature.slime ?? {};
  const fontes = Array.isArray(dados.fontes) ? dados.fontes : [];
  const salvar = (lista) => patch({ slime: { ...dados, fontes: lista } });
  return <section className="afty-card p-3 space-y-2">
    <h3>Coleção Biológica</h3>
    <input aria-label="Criatura assimilada" className="afty-input" value={nome} onChange={(e) => setNome(e.target.value)} />
    <button type="button" disabled={!nome.trim()} onClick={() => {
      salvar([...fontes, { id: crypto.randomUUID(), nome: nome.trim(), validada: false, adaptacoes: [] }]); setNome("");
    }}>Registrar Assimilação</button>
    {fontes.map((f, i) => <details key={f.id}>
      <summary>{f.nome} ({f.validada ? "Validada" : "Pendente de revisão"})</summary>
      <label><input type="checkbox" checked={f.validada === true} onChange={(e) => salvar(fontes.map((x, j) => j === i ? { ...x, validada: e.target.checked } : x))} />Validação do Narrador</label>
      <input aria-label={`Observações de ${f.nome}`} value={f.observacoes ?? ""} onChange={(e) => salvar(fontes.map((x, j) => j === i ? { ...x, observacoes: e.target.value } : x))} />
      {CAPACIDADES_SLIME.map((a) => <label className="block text-xs" key={a.id}>
        <input type="checkbox" checked={(f.adaptacoes ?? []).includes(a.id)} onChange={(e) => salvar(fontes.map((x, j) => j === i ? { ...x, adaptacoes: e.target.checked ? [...(x.adaptacoes ?? []), a.id] : (x.adaptacoes ?? []).filter((id) => id !== a.id) } : x))} />{a.nome}
      </label>)}
    </details>)}
    <input aria-label="Arma natural externa e sua fonte" value={armaNome} onChange={(e) => setArmaNome(e.target.value)} />
    <label><input type="checkbox" checked={garra} onChange={(e) => setGarra(e.target.checked)} />Garra externa</label>
    <button type="button" title="Confirmação da mesa de arma natural existente por outra fonte" disabled={!armaNome.trim()} onClick={() => {
      patch({ slime: { ...dados, armas: [...(dados.armas ?? []), { id: crypto.randomUUID(), nome: armaNome.trim(), fonte: armaNome.trim(), validada: true, garra }] } }); setArmaNome("");
    }}>Validar Arma Externa</button>
  </section>;
}

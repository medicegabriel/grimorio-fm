import React, { useState } from "react";
import { EIDS, LITURGIA, temLiturgia } from "../afty-liturgia-modelos";

function Posicao({ combatente: c, onAcao }) {
  const [p, setP] = useState(c.posicaoLiturgia ?? { x: "", y: "", z: "" });
  return <div className="flex flex-wrap items-center gap-2">
    <span className="flex-1 min-w-24 text-xs">{c.nome}</span>
    {["x", "y", "z"].map((k) => <label key={k} className="text-xs">
      {k.toUpperCase()} <input className="afty-campo w-16" type="number" step="0.5" value={p[k]}
        aria-label={`${c.nome} ${k.toUpperCase()} em metros`}
        onChange={(ev) => setP({ ...p, [k]: ev.target.value })} />
    </label>)}
    <button className="afty-botao" disabled={Object.values(p).some((v) => v === "" || !Number.isFinite(Number(v)))}
      onClick={() => onAcao({ tipo: "posicao", origem: c.id, posicao: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Number(v)])) })}>Mover</button>
  </div>;
}

function DanoPendente({ dano, c, derived, onAcao }) {
  const [valor, setValor] = useState("");
  const defesa = derived?.defesasDano?.porTipo?.[dano.tipo];
  return <div className="flex flex-wrap items-center gap-2 text-xs">
    <span>{dano.nome}: {dano.bruto} de dano bruto</span>
    <span title={defesa?.estados?.join(", ")}>RD {defesa?.rd ?? "?"} {defesa?.estados?.join(", ")}</span>
    <input aria-label={`Dano final de ${dano.nome}`} type="number" min="0"
      className="afty-campo w-20" value={valor} onChange={(ev) => setValor(ev.target.value)} />
    <button className="afty-botao" disabled={valor === "" || Number(valor) < 0 || !Number.isInteger(Number(valor))}
      onClick={() => onAcao({ tipo: "dano", origem: c.id, id: dano.id, valor: Number(valor) })}>Aplicar dano</button>
  </div>;
}

export default function PainelLiturgia({ encontro, combatente: c, derived, onAcao }) {
  const [selecionado, setSelecionado] = useState("");
  const [alvo, setAlvo] = useState("");
  const [parceiro, setParceiro] = useState("");
  const [presence, setPresence] = useState("");
  const [centro, setCentro] = useState({ x: "", y: "", z: "" });
  if (!encontro.combatentes.some((x) => temLiturgia(x.ficha))) return null;
  const feiticos = temLiturgia(c.ficha) ? (derived?.feiticos?.lista ?? []).filter((f) => f.liturgia && f.liturgia.chave !== "presence") : [];
  const f = feiticos.find((x) => x.id === selecionado) ?? feiticos[0];
  const chave = f?.liturgia.chave;
  const def = LITURGIA[chave];
  const alvos = encontro.combatentes.filter((x) => x.ficha && x.sessao && !x.flags.abatido && !x.flags.oculto);
  const seletor = (label, valor, mudar) => <label className="flex flex-col gap-1 text-xs">{label}
    <select className="afty-campo" value={valor} onChange={(ev) => mudar(ev.target.value)}>
      <option value="">Selecionar</option>{alvos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
    </select></label>;
  const acao = (tipo) => onAcao({ tipo, origem: c.id, feitico: f?.id, alvo, aliado: parceiro, presence,
    centro: Object.values(centro).some((v) => v === "") ? null : Object.fromEntries(Object.entries(centro).map(([k, v]) => [k, Number(v)])) });
  return <section className="afty-card p-3 mb-3 space-y-3" aria-label="Liturgia da Ressonância">
    <h2 className="afty-card-titulo">Liturgia da Ressonância</h2>
    <details><summary className="cursor-pointer text-xs">Posições em metros</summary>
      <div className="space-y-2 mt-2">{encontro.combatentes.map((a) => <Posicao key={`${a.id}:${JSON.stringify(a.posicaoLiturgia)}`}
        combatente={a} onAcao={onAcao} />)}</div>
    </details>
    {f && <>
      <div className="flex flex-wrap gap-2">
        <label className="flex flex-col gap-1 text-xs">Feitiço
          <select className="afty-campo" value={f.id} onChange={(ev) => setSelecionado(ev.target.value)}>
            {feiticos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select></label>
        <label className="flex flex-col gap-1 text-xs">Eid
          <select className="afty-campo" value={f.liturgia.eid} disabled={chave === "aurora" && !!c.sessao.liturgiaAura}
            onChange={(ev) => onAcao({ tipo: "eid", origem: c.id, feitico: f.id, eid: ev.target.value })}>
            {f.liturgia.modos.map((x) => <option key={x} value={x}>{EIDS[x]}</option>)}
          </select></label>
        <span className="afty-chip self-end">{f.custoPE} PE</span>
        <span className="afty-chip self-end">{f.valor}</span>
      </div>
      <div className="flex flex-wrap gap-3">
        {def.raio ? <fieldset className="flex gap-2"><legend className="text-xs">Centro da área (m)</legend>
          {["x", "y", "z"].map((k) => <label key={k} className="text-xs">{k.toUpperCase()} <input type="number" step="0.5"
            aria-label={`Centro ${k.toUpperCase()}`} className="afty-campo w-16" value={centro[k]}
            onChange={(ev) => setCentro({ ...centro, [k]: ev.target.value })} /></label>)}
        </fieldset> : seletor(chave === "windhose" ? "Inimigo" : "Destinatário", alvo, setAlvo)}
        {chave === "windhose" && seletor("Aliado", parceiro, setParceiro)}
        {def.nivel >= 1 && derived?.feiticos?.lista?.some((x) => x.liturgia?.chave === "presence")
          && seletor("Shining Presence", presence, setPresence)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="afty-botao" disabled={f.bloqueado} onClick={() => acao("conjurar")}>Conjurar</button>
        {chave === "aurora" && c.sessao.liturgiaAura && <>
          <button className="afty-botao" onClick={() => acao("aura")}>Harmonizar neste turno</button>
          <button className="afty-botao" onClick={() => acao("encerrar")}>Encerrar aura</button>
        </>}
      </div>
    </>}
    {encontro.liturgiaAviso && <div role="alert" className="afty-chip" data-afty-tom="aviso">{encontro.liturgiaAviso}</div>}
    {(c.sessao?.liturgiaDanos ?? []).map((dano) => <DanoPendente key={dano.id} dano={dano} c={c} derived={derived} onAcao={onAcao} />)}
  </section>;
}

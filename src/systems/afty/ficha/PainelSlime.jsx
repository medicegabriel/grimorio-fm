import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { ativarSlime, encerrarSlime, resumoSlime, regenerarSlime, registrarAcertoSlime, dispararSlime, sacrificarSlime } from "./slime-sessao";

export default function PainelSlime({ derived, sessao, onSessao }) {
  const [erro, setErro] = useState(null);
  const [selecoes, setSelecoes] = useState([]);
  const [alvo, setAlvo] = useState("");
  const [arma, setArma] = useState("");
  const [slimes, setSlimes] = useState(3);
  const [garra, setGarra] = useState(false);
  const [dano, setDano] = useState(0);
  const [tipoBase, setTipoBase] = useState("ct");
  const [elemento, setElemento] = useState("acido");
  const [vigor, setVigor] = useState(0);
  const [imune, setImune] = useState(false);
  if (!derived.slime) return null;
  const e = resumoSlime(sessao, derived);
  const executar = (fn) => onSessao((s) => { const r = fn(s); setErro(r.erro); return r.sessao; });
  return <section className="afty-card p-3 space-y-2 text-xs">
    <h3>Biologia Slime</h3>
    {derived.slime.aparenciaAlterada != null && <button type="button"
      aria-pressed={derived.slime.aparenciaAlterada}
      title="Assumir outra aparência ou retornar à forma natural exige uma ação comum"
      onClick={() => onSessao((s) => ({ ...s, slimeAparenciaAlterada: !(s.slimeAparenciaAlterada ?? derived.slime.aparenciaAlterada) }))}>
      Metamorfose: Outra Aparência
    </button>}
    <div>{e.modo} · Orçamento {e.ocupado}/{e.limite} PE · Base 2 PE</div>
    {derived.slime.capacidades.map((a) => <div key={a.id} title={a.descricao} className="flex gap-2 flex-wrap">
      <span>{a.nome} · {a.categoria} · {a.custo} PE</span>
      <span>{a.pendente ? "Pendente de revisão" : a.conhecida ? "Conhecida" : "Não assimilada"}</span>
      <span>{a.disponivel ? "Disponível" : a.bloqueio}</span>
      <span>{e.ativos.some((x) => x.id === a.id) ? "Ativa" : "Inativa"}</span>
      {a.id !== "dilacerar" && <button type="button" disabled={!a.disponivel} onClick={() => setSelecoes([...selecoes, { id: a.id, arma, tipo: tipoBase, garra, elemento }])}>Selecionar</button>}
      {e.ativos.some((x) => x.id === a.id) && <button type="button" onClick={() => executar((s) => encerrarSlime(s, a.id))}>Encerrar</button>}
    </div>)}
    <div>Seleção: {selecoes.map((s) => s.id).join(", ") || "Nenhuma"}</div>
    <button type="button" onClick={() => setSelecoes([])}>Limpar Seleção</button>
    <select aria-label="Arma natural alvo" value={arma} onChange={(ev) => setArma(ev.target.value)}>
      <option value="">Escolher arma</option>
      {[...e.armas, ...(!e.armas.some((a) => a.id === "slime:base") ? [{ id: "slime:base", nome: "Arma da Forma Monstruosa" }] : []), ...(!e.armas.some((a) => a.id === "slime:extra") ? [{ id: "slime:extra", nome: "Arma Natural Extra" }] : [])].map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
    </select>
    <label><input type="checkbox" checked={garra} onChange={(ev) => setGarra(ev.target.checked)} />Arma criada é garra</label>
    <select aria-label="Dano físico da arma criada" value={tipoBase} onChange={(ev) => setTipoBase(ev.target.value)}><option value="ct">Cortante</option><option value="pf">Perfurante</option><option value="im">Impacto</option></select>
    <select aria-label="Elemento do órgão" value={elemento} onChange={(ev) => setElemento(ev.target.value)}>{["acido", "chocante", "queimante", "congelante"].map((id) => <option key={id} value={id}>{id}</option>)}</select>
    <label>Vigor (PE)<input type="number" min="0" max={derived.maestria} value={vigor} onChange={(ev) => setVigor(Number(ev.target.value))} /></label>
    <label>Slimes (1d4+2)<input type="number" min="3" max="6" value={slimes} onChange={(ev) => setSlimes(Number(ev.target.value))} /></label>
    <button type="button" onClick={() => executar((s) => ativarSlime(s, derived, { modo: "parcial", selecoes, slimes }))}>Alteração Parcial</button>
    <button type="button" onClick={() => executar((s) => ativarSlime(s, derived, { modo: "completo", selecoes, slimes, garraBase: garra, tipoBase, vigor }))}>Forma Completa</button>
    <button type="button" onClick={() => executar((s) => ativarSlime(s, derived, { adicionar: true, selecoes, slimes }))}>Adicionar Feitiço</button>
    <button type="button" onClick={() => executar(encerrarSlime)}>Encerrar Forma</button>
    <div title="Rolagens, dano, agarrão, comandos e efeitos sobre alvos têm resolução de mesa">Efeitos: resolução de mesa</div>
    {e.armas.map((a) => <div key={a.id}>{a.nome} · {a.dado ?? "Dado da fonte"} · {a.tipo} · x{a.critico ?? 2} · Alcance +{a.alcanceExtra} m{a.elemental ? ` · +1d6 ${a.elemental}` : ""}</div>)}
    <input aria-label="Alvo dos acertos" value={alvo} onChange={(ev) => setAlvo(ev.target.value)} />
    <label><input type="checkbox" checked={imune} onChange={(ev) => setImune(ev.target.checked)} />Alvo imune a veneno</label>
    <button type="button" onClick={() => executar((s) => registrarAcertoSlime(s, derived, { arma, alvo, evento: crypto.randomUUID() }))}>Confirmar Acerto</button>
    {["dilacerar", "agarrar_aprimorado", "arma_natural_extra", "veneno_assimilado"].map((id) => <button type="button" key={id} title="Confirma o gatilho descrito na capacidade, incluindo ação de ataque com outra arma no Ataque Extra" onClick={() => executar((s) => dispararSlime(s, derived, { id, arma, alvo, confirmado: true, imune }))}>{derived.slime.capacidades.find((c) => c.id === id).nome} (1 PE)</button>)}
    <button type="button" onClick={() => executar((s) => regenerarSlime(s, derived, true))}>Início do Turno: Regenerar</button>
    <div>Grupo: {e.grupo} · Regenerado: {e.regenerado}/30 PV</div>
    <input aria-label="Dano recebido para sacrifício" type="number" min="0" value={dano} onChange={(ev) => setDano(Number(ev.target.value))} />
    <button type="button" title="Confirma que um Slime do grupo está em alcance curto" onClick={() => executar((s) => sacrificarSlime(s, derived, { dano, alcanceConfirmado: true }))}>Confirmar Sacrifício</button>
    {e.resultado && <div>{e.resultado}</div>}
    {erro && <div role="alert" className="text-amber-400"><AlertTriangle className="inline w-3 h-3" />{erro}</div>}
  </section>;
}

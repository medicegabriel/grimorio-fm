import { useState } from "react";
import { emCombateNaSessao } from "../../afty/ficha/ficha-sessao";
import { COMBATENTE_ECL_POR_ID, idCombatenteEcl } from "./catalogo";
import { combateCombatente, temPoderCombatente } from "./combate";
import { ACOES_ESTRATEGISTA, coordenaRetirada, distribuiDiscursoMotivador, penalidadeDeFlanco, registraAcaoEstrategista, registraDiaSeguintePlanejamento, registraPlanejamentoMarcial,
  valorDiscursoMotivador } from "./estrategista";

const nome = (id) => COMBATENTE_ECL_POR_ID[idCombatenteEcl(id)]?.nome;

function PlanejamentoMarcial({ derived, sessao, onSessao }) {
  const [primeiro, setPrimeiro] = useState("");
  const [segundo, setSegundo] = useState("");
  const [preparou, setPreparou] = useState(false);
  const ativo = combateCombatente(sessao).planejamento;
  const opcoes = derived.habilidades.planejamentoDisponiveis ?? [];
  const ids = [primeiro, segundo].filter(Boolean);
  const grande = temPoderCombatente(derived, "grande_estrategista");
  return <div className="grid gap-2" role="group" aria-label="Planejamento Marcial">
    {ativo ? <>
      <output className="afty-rotulo">{ativo.ids.map((id) => COMBATENTE_ECL_POR_ID[id]?.nome).filter(Boolean).join(" · ")}</output>
      <button type="button" className="afty-botao justify-self-start"
        onClick={() => onSessao(registraDiaSeguintePlanejamento)}>Registrar Dia Seguinte</button>
    </> : <>
      <select className="afty-campo ecl-campo" aria-label="Primeiro Poder Geral" value={primeiro}
        onChange={(e) => { setPrimeiro(e.target.value); if (e.target.value === segundo) setSegundo(""); }}>
        <option value="">Escolher Poder Geral</option>
        {opcoes.map((id) => <option key={id} value={id}>{COMBATENTE_ECL_POR_ID[id].nome}</option>)}
      </select>
      {grande && primeiro && <select className="afty-campo ecl-campo" aria-label="Segundo Poder Geral"
        value={segundo} onChange={(e) => setSegundo(e.target.value)}>
        <option value="">Adicionar Segundo Poder</option>
        {opcoes.filter((id) => id !== primeiro).map((id) => <option key={id} value={id}>{COMBATENTE_ECL_POR_ID[id].nome}</option>)}
      </select>}
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={preparou}
        onChange={(e) => setPreparou(e.target.checked)} />Uma Hora de Preparação Confirmada</label>
      <button type="button" className="afty-botao justify-self-start"
        disabled={registraPlanejamentoMarcial(sessao, derived, ids, preparou) === sessao}
        onClick={() => {
          onSessao((s) => registraPlanejamentoMarcial(s, derived, ids, preparou)); setPreparou(false);
        }}>Planejamento Marcial · {ids.length === 2 ? 5 : 3} PE</button>
    </>}
  </div>;
}

function AcaoComAliados({ derived, sessao, mesa, discurso, retirada }) {
  const [tipo, setTipo] = useState("");
  const [alvos, setAlvos] = useState({});
  const [confirmado, setConfirmado] = useState(false);
  const [erro, setErro] = useState("");
  const entrada = combateCombatente(sessao).discursoEntrada;
  const opcoes = [discurso && entrada?.rodada === sessao.rodada && ["discurso", "Discurso Motivador"],
    retirada && ["retirada", "Retirada Coordenada"], retirada && temPoderCombatente(derived, "c200")
      && ["grupo", "Comando de Retirada"]].filter(Boolean);
  if (!opcoes.length || !mesa?.onOperacaoGrupo || !mesa.alvos?.length) return null;
  const modo = opcoes.some(([id]) => id === tipo) ? tipo : opcoes[0][0];
  const ids = Object.keys(alvos);
  const executar = () => {
    const evento = globalThis.crypto.randomUUID();
    const r = mesa.onOperacaoGrupo(ids, (s, d, lista, contexto) => modo === "discurso"
      ? distribuiDiscursoMotivador(s, d, lista, contexto?.origemId ?? mesa.voceId, confirmado)
      : coordenaRetirada(s, d, lista, { padrao: Object.fromEntries(ids.map((id) => [id, Number(alvos[id])])),
        grupo: modo === "grupo", confirmado, evento }));
    setErro(r?.erro ?? "");
    if (r?.aplicado) { setAlvos({}); setConfirmado(false); }
  };
  return <div className="grid gap-2" role="group" aria-label="Aliados do Estrategista">
    <select className="afty-campo ecl-campo" aria-label="Ação em Aliados" value={modo}
      onChange={(e) => { setTipo(e.target.value); setAlvos({}); setConfirmado(false); }}>
      {opcoes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
    {mesa.alvos.map((a) => <div key={a.id} className="flex flex-wrap gap-2 items-center text-sm">
      <label className="flex gap-2"><input type="checkbox" checked={Object.hasOwn(alvos, a.id)} onChange={(e) => {
        const { [a.id]: _alvo, ...outros } = alvos;
        setAlvos(e.target.checked ? { ...(modo === "retirada" ? {} : outros), [a.id]: "" } : outros);
        setConfirmado(false);
      }} />{a.nome}</label>
      {modo !== "discurso" && Object.hasOwn(alvos, a.id) && <input type="number" min="0" step="any" value={alvos[a.id]}
        aria-label={`Deslocamento Padrão de ${a.nome}`} placeholder="Deslocamento padrão" className="afty-campo ecl-campo"
        onChange={(e) => setAlvos({ ...alvos, [a.id]: e.target.value })} />}
    </div>)}
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmado}
      onChange={(e) => setConfirmado(e.target.checked)} />Alcance Curto e Aliados Elegíveis Confirmados</label>
    <button type="button" className="afty-botao justify-self-start" disabled={!confirmado || !ids.length
      || (modo !== "discurso" && ids.some((id) => !(Number(alvos[id]) > 0)))} onClick={executar}>
      {modo === "discurso" ? "Conceder Discurso" : "Confirmar Retirada · 2 PE"}</button>
    {erro && <span role="status" className="afty-rotulo">{erro}</span>}
  </div>;
}

export default function PainelEstrategista({ derived, sessao, onSessao, mesa }) {
  const [escolha, setEscolha] = useState("");
  const [alvo, setAlvo] = useState("");
  const [confirmado, setConfirmado] = useState(false);
  const [evolucao, setEvolucao] = useState(false);
  const [deslocamento, setDeslocamento] = useState("");
  const emCombate = emCombateNaSessao(sessao);
  const retirada = emCombate && temPoderCombatente(derived, "c198");
  const opcoes = emCombate ? ACOES_ESTRATEGISTA.filter((p) => temPoderCombatente(derived, p.id)
    && (p.id !== "c198" || !mesa?.onOperacaoGrupo || !mesa.alvos?.length)) : [];
  const discurso = emCombate && temPoderCombatente(derived, "c184");
  const planejamento = temPoderCombatente(derived, "c152");
  const flanco = emCombate ? penalidadeDeFlanco(derived) : null;
  const paralisante = emCombate && sessao.rodada <= 1 && temPoderCombatente(derived, "c064");
  const registro = combateCombatente(sessao).acoesEstrategista?.at(-1);
  if (!opcoes.length && !discurso && !planejamento && !retirada && flanco == null && !paralisante) return null;
  const poder = opcoes.find((p) => p.id === escolha) ?? opcoes[0];
  const evolucaoId = poder?.id === "c049" ? "ofensiva_coordenada" : poder?.id === "c198" ? "c200" : null;
  const temEvolucao = evolucaoId && temPoderCombatente(derived, evolucaoId);
  const pedido = { id: poder?.id, alvo, confirmado, evolucao: !!temEvolucao && evolucao };
  const pode = !!poder && registraAcaoEstrategista(sessao, derived, { ...pedido, evento: "previa" }) !== sessao;
  return <section className="grid gap-2" aria-label="Estrategista">
    <h4 className="afty-card-titulo m-0">Estrategista</h4>
    {discurso && <output className="afty-rotulo">Discurso Motivador · {valorDiscursoMotivador(derived.nd, derived.attrEff.presenca)} PV temporários</output>}
    {flanco != null && <output className="afty-rotulo" title="Aplica-se enquanto você flanqueia o alvo. Múltiplas fontes não se acumulam.">
      Flanquear · {flanco} nos Testes de Resistência</output>}
    {paralisante && <label className="grid gap-1">
      <span className="afty-rotulo" title="Movimento gratuito se você foi o primeiro na Iniciativa, sem ataques de oportunidade">Deslocamento Padrão para Presença Paralisante</span>
      <input className="afty-campo ecl-campo" type="number" min="0" step="any" value={deslocamento} onChange={(e) => setDeslocamento(e.target.value)} />
      {Number(deslocamento) > 0 && <output className="afty-rotulo">Até {Number(deslocamento) / 2} m</output>}
    </label>}
    {planejamento && <PlanejamentoMarcial derived={derived} sessao={sessao} onSessao={onSessao} />}
    <AcaoComAliados derived={derived} sessao={sessao} mesa={mesa} discurso={discurso} retirada={retirada} />
    {poder && <div className="grid grid-cols-2 items-end gap-2">
      <label className="grid min-w-0 gap-1"><span className="afty-rotulo">Poder</span>
        <select className="afty-campo ecl-campo" value={poder.id} onChange={(e) => {
          setEscolha(e.target.value); setConfirmado(false); setEvolucao(false);
        }}>
          {opcoes.map((p) => <option key={p.id} value={p.id}>{nome(p.id)}</option>)}
        </select>
      </label>
      <label className="grid min-w-0 gap-1"><span className="afty-rotulo">Alvo ou Beneficiário</span>
        <input className="afty-campo ecl-campo" value={alvo} maxLength={120} onChange={(e) => { setAlvo(e.target.value); setConfirmado(false); }} />
      </label>
      {temEvolucao && <label className="col-span-full flex gap-2 text-sm">
        <input type="checkbox" checked={evolucao} onChange={(e) => { setEvolucao(e.target.checked); setConfirmado(false); }} />{nome(evolucaoId)}
      </label>}
      <label className="col-span-full flex gap-2 text-sm" title={COMBATENTE_ECL_POR_ID[idCombatenteEcl(poder.id)].descricao}>
        <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />Gatilho e alvos confirmados
      </label>
      <button className="afty-botao col-span-full justify-self-end" type="button" disabled={!pode} onClick={() => {
        const evento = globalThis.crypto.randomUUID();
        onSessao((s) => registraAcaoEstrategista(s, derived, { ...pedido, evento }));
        setConfirmado(false);
      }}>Registrar · {poder.pe} PE</button>
    </div>}
    {registro && <output className="afty-rotulo">{nome(registro.id)} · {registro.alvo}</output>}
  </section>;
}

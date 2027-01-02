import { useState } from "react";
import { APRIMORAMENTOS_ARMADILHA, GRAUS_ARMADILHA, acionaArmadilhaRemota, calcularArmadilha, danificaArmadilha,
  instalaArmadilha, registraAtivacaoArmadilha, registraFugaArmadilha } from "./armadilhas";
import { COMBATENTE_ECL_POR_ID, ehModeloArmadilha } from "./catalogo";
import { combateCombatente, temPoderCombatente } from "./combate";

function RegistroArmadilha({ item, sessao, derived, onSessao }) {
  const [alvo, setAlvo] = useState("");
  const [capturado, setCapturado] = useState(false);
  const [distancia, setDistancia] = useState("");
  const [dano, setDano] = useState("");
  const [fonteContida, setFonteContida] = useState(false);
  const podeCapturar = ["c028", "c030", "c031"].includes(item.modelo?.slice(8));
  const remoto = item.manual && temPoderCombatente(derived, "acionamento_remoto");
  const ativa = item.cargas !== 0 && item.pvAtual !== 0;
  const pedido = { chave: item.chave, alvo, capturado, distancia: distancia === "" ? NaN : Number(distancia) };
  const podeRemoto = remoto && acionaArmadilhaRemota(sessao, derived, { ...pedido, evento: "previa" }) !== sessao;
  const pedidoDano = { chave: item.chave, dano: Number(dano), fonteContida };
  const podeDano = item.pvAtual > 0 && danificaArmadilha(sessao, { ...pedidoDano, evento: "previa" }) !== sessao;
  const ativar = (aDistancia) => {
    const evento = globalThis.crypto.randomUUID();
    onSessao((s) => aDistancia ? acionaArmadilhaRemota(s, derived, { ...pedido, evento })
      : registraAtivacaoArmadilha(s, item.chave, evento, alvo, capturado));
    setAlvo(""); setCapturado(false);
  };
  return <details className="min-w-0">
    <summary className="text-sm wrap-anywhere">{item.nome} · {item.local} · {item.cargas ?? 1} ativações
      {item.pvAtual != null && ` · ${item.pvAtual}/${item.pv} PV`}</summary>
    <div className="grid gap-2 pt-2">
      {ativa && <div className="flex flex-wrap gap-2 items-end">
        {item.modelo && <label className="grid gap-1"><span className="afty-rotulo">Alvo</span>
          <input className="afty-campo ecl-campo" maxLength={120} value={alvo} onChange={(e) => setAlvo(e.target.value)} />
        </label>}
        {podeCapturar && <label className="flex gap-2 text-sm"><input type="checkbox" checked={capturado}
          onChange={(e) => setCapturado(e.target.checked)} />Captura Confirmada</label>}
        <button className="afty-botao" type="button" disabled={!!item.modelo && !alvo.trim()}
          onClick={() => ativar(false)}>Registrar Ativação</button>
        {remoto && <>
          <label className="grid gap-1"><span className="afty-rotulo">Distância em Metros</span>
            <input className="afty-campo ecl-campo" type="number" min="0" step="any" value={distancia}
              onChange={(e) => setDistancia(e.target.value)} />
          </label>
          <button type="button" className="afty-botao" disabled={!podeRemoto} onClick={() => ativar(true)}>Acionar Remotamente</button>
        </>}
      </div>}
      {item.pvAtual > 0 && <div className="flex flex-wrap gap-2 items-end">
        <label className="grid gap-1"><span className="afty-rotulo">Dano Bruto</span>
          <input className="afty-campo ecl-campo" type="number" min="1" value={dano} onChange={(e) => setDano(e.target.value)} />
        </label>
        {item.resistenciaContidos && <label className="flex gap-2 text-sm"><input type="checkbox" checked={fonteContida}
          onChange={(e) => setFonteContida(e.target.checked)} />Fonte Contida</label>}
        <button type="button" className="afty-botao" disabled={!podeDano} onClick={() => {
          const evento = globalThis.crypto.randomUUID();
          onSessao((s) => danificaArmadilha(s, { ...pedidoDano, evento }));
          setDano("");
        }}>Registrar Dano</button>
      </div>}
      {item.capturas?.map((captura) => <div key={captura.nome} className="flex flex-wrap gap-2 items-center text-sm">
        <span>{captura.nome} · {captura.sucessos}/{item.sucessosFuga ?? 1} sucessos</span>
        <button type="button" className="afty-botao" onClick={() => {
          const evento = globalThis.crypto.randomUUID();
          onSessao((s) => registraFugaArmadilha(s, { chave: item.chave, alvo: captura.nome, evento, sucesso: true }));
        }}>Registrar Sucesso de Fuga</button>
      </div>)}
    </div>
  </details>;
}

export default function PainelArmadilhas({ derived, sessao, onSessao }) {
  const [modelo, setModelo] = useState("");
  const [grau, setGrau] = useState("");
  const [local, setLocal] = useState("");
  const [resultado, setResultado] = useState("");
  const [preparoConfirmado, setPreparoConfirmado] = useState(false);
  const [minuciosa, setMinuciosa] = useState(false);
  const [compras, setCompras] = useState({});
  const [manual, setManual] = useState(false);
  const modelos = derived.habilidades.efetivas.filter(ehModeloArmadilha).map((id) => COMBATENTE_ECL_POR_ID[id]);
  const salvo = combateCombatente(sessao).armadilhas ?? [];
  const modeloAtivo = modelos.some((p) => p.id === modelo) ? modelo : modelos[0]?.id;
  const entrada = { modelo: modeloAtivo, grau, local, compras, minuciosa, preparoConfirmado, manual,
    resultado: resultado === "" ? NaN : Number(resultado) };
  const previa = calcularArmadilha(derived, entrada);
  const podeInstalar = instalaArmadilha(sessao, derived, { ...entrada, chave: "previa" }) !== sessao;
  if (!modelos.length && !salvo.length) return null;
  return <section className="grid min-w-0 gap-2" aria-label="Armadilhas">
    <h4 className="afty-card-titulo m-0">Armadilhas</h4>
    {modelos.length > 0 && <div className="grid grid-cols-2 items-end gap-2">
      <label className="grid min-w-0 gap-1"><span className="afty-rotulo">Modelo</span>
        <select className="afty-campo ecl-campo" value={modeloAtivo} onChange={(e) => { setModelo(e.target.value); setCompras({}); }}>
          {modelos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
      <label className="grid min-w-0 gap-1"><span className="afty-rotulo">Grau</span>
        <select className="afty-campo ecl-campo" value={grau} onChange={(e) => setGrau(e.target.value)}>
          <option value="">Escolher</option>
          {GRAUS_ARMADILHA.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="grid min-w-0 gap-1"><span className="afty-rotulo">Local</span>
        <input className="afty-campo ecl-campo" value={local} maxLength={120} onChange={(e) => setLocal(e.target.value)} />
      </label>
      <label className="grid min-w-0 gap-1"><span className="afty-rotulo" title="Resultado de Ofício ou Sobrevivência antes dos bônus de instalação exibidos.">Teste de Instalação</span>
        <input className="afty-campo ecl-campo" type="number" value={resultado} onChange={(e) => setResultado(e.target.value)} />
      </label>
      {temPoderCombatente(derived, "mecanismo_condutor") && <details className="col-span-full">
        <summary className="afty-rotulo">Aprimoramentos</summary>
        <div className="grid grid-cols-2 gap-2">
          {APRIMORAMENTOS_ARMADILHA.filter(([id]) => {
            if (id === "persistencia") return temPoderCombatente(derived, "mecanismos_persistentes");
            if (id === "dano") return modeloAtivo.endsWith("c028") || modeloAtivo.endsWith("c029");
            if (id === "ampliacao") return modeloAtivo.endsWith("c028") || modeloAtivo.endsWith("c031");
            return true;
          }).map(([id, nome]) => <label key={id} className="grid min-w-0 gap-1"><span className="afty-rotulo">{nome}</span>
            <input className="afty-campo ecl-campo" min="0" type="number" value={compras[id] ?? ""}
              onChange={(e) => setCompras({ ...compras, [id]: Number(e.target.value) })} />
          </label>)}
        </div>
      </details>}
      {temPoderCombatente(derived, "preparacao_minuciosa") && <label className="col-span-full flex gap-2 text-sm">
        <input type="checkbox" checked={minuciosa} onChange={(e) => setMinuciosa(e.target.checked)} /> Preparação Minuciosa
      </label>}
      {temPoderCombatente(derived, "gatilho_seletivo") && <label className="col-span-full flex gap-2 text-sm">
        <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} /> Gatilho Manual
      </label>}
      <label className="col-span-full flex gap-2 text-sm">
        <input type="checkbox" checked={preparoConfirmado} onChange={(e) => setPreparoConfirmado(e.target.checked)} /> Materiais e preparo confirmados
      </label>
      {previa ? <output className="col-span-full afty-rotulo">CD {previa.cd} · +{previa.bonusInstalacao} no teste · {previa.cargas} ativações
        {previa.pv != null && ` · ${previa.pv} PV · ${previa.rd} RD`}
      </output> : <span className="col-span-full afty-rotulo">Aprimoramentos indisponíveis</span>}
      <button className="afty-botao col-span-full justify-self-end" type="button" disabled={!podeInstalar} onClick={() => {
        const pedido = { ...entrada, chave: globalThis.crypto.randomUUID() };
        onSessao((s) => instalaArmadilha(s, derived, pedido));
        setResultado("");
        setPreparoConfirmado(false);
      }}>Instalar{previa && ` · ${previa.pe} PE`}</button>
    </div>}
    {salvo.map((item) => <RegistroArmadilha key={item.chave} item={item} derived={derived} sessao={sessao} onSessao={onSessao} />)}
  </section>;
}

import React, { useState } from "react";
import { idCj } from "../../eclesiastes/conjurador/catalogo";
import { novaOperacao } from "./ficha-uso";
import { temPoderConjuradorEcl } from "./ficha-sessao";
import {
  btConjuradorEcl, custoDaInscricaoEcl, desfazInscricaoEcl, feiticosParaInscricaoEcl,
  inscreveFeiticoEcl, inscricoesEclDe, liberaInscricaoEcl,
} from "./ficha-conteudo-conjurador-ecl";

const campo = "afty-input min-w-0 px-2 py-1 text-xs";
const botao = "afty-botao px-2 py-1 text-xs disabled:opacity-40";

export default function PainelInscricaoEcl({ derived, sessao, onSessao, alvos = [], onOperacaoAlvo }) {
  const [objeto, setObjeto] = useState(""), [feiticoId, setFeiticoId] = useState("");
  const [descontarPE, setDescontarPE] = useState(false), [designado, setDesignado] = useState("");
  const [origemId, setOrigemId] = useState(""), [transcendente, setTranscendente] = useState(false);
  const [erro, setErro] = useState(null), [manual, setManual] = useState(0);
  const inscricoes = inscricoesEclDe(sessao), max = btConjuradorEcl(derived);
  const podeInscrever = temPoderConjuradorEcl(derived, idCj(63));
  const podeCompartilhar = onOperacaoAlvo && temPoderConjuradorEcl(derived, idCj(66));
  const podeRessoar = onOperacaoAlvo && temPoderConjuradorEcl(derived, idCj(67));
  const origem = origemId ? alvos.find((a) => a.id === origemId) : null;
  const feiticos = feiticosParaInscricaoEcl(origem ? origem.derived : derived);
  const selecionado = feiticos.find(({ f }) => f.id === feiticoId);
  const custo = selecionado ? custoDaInscricaoEcl(derived, selecionado) : null;
  function executa(fn, alvoId, chaveAlvo) {
    const p = { opId: novaOperacao(), registraAcao: true };
    let resultado;
    if (alvoId && onOperacaoAlvo) {
      resultado = onOperacaoAlvo(alvoId, (s, d, sa, da) => {
        const r = fn(s, d, p, { id: alvoId, sessao: sa, derived: da });
        return r.aplicado ? { ...r, sessaoAlvo: r[chaveAlvo], soDireto: true } : r;
      });
    } else {
      resultado = fn(sessao, derived, p);
      if (resultado.aplicado) onSessao((s) => s === sessao ? resultado.sessao : fn(s, derived, p).sessao);
    }
    setErro(resultado?.erro ?? null);
    setManual(resultado?.custo?.pe.naoDescontado ?? 0);
    return resultado;
  }
  function inscreve() {
    const r = executa((s, d, p, origem) => inscreveFeiticoEcl(s, d, { objeto, feiticoId, designado, descontarPE, origem, transcendente }, p),
      origemId, "sessaoOrigem");
    if (r?.aplicado) setObjeto("");
  }
  return <div className="space-y-2 text-xs">
    <h3 className="font-semibold">Inscrição Amaldiçoada · {inscricoes.length}/{max}</h3>
    {podeInscrever && <div className="flex items-center flex-wrap gap-2">
      <input aria-label="Objeto a Inscrever" placeholder="Objeto" className={campo} value={objeto} onChange={(e) => setObjeto(e.target.value)} />
      {podeRessoar && <select className={campo} aria-label="Conjurador Original" value={origemId}
        onChange={(e) => { setOrigemId(e.target.value); setFeiticoId(""); }}>
        <option value="">Feitiços Próprios</option>
        {alvos.filter((a) => a.derived?.eclesiastes && !a.derived.semEnergia).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
      </select>}
      <select aria-label="Feitiço da Inscrição" className={campo} value={feiticoId} onChange={(e) => setFeiticoId(e.target.value)}>
        <option value="">Feitiço da Inscrição</option>
        {feiticos.map(({ f }) => <option key={f.id} value={f.id}>{f.nome} · ND {f.nd}</option>)}
      </select>
      {podeCompartilhar && !origemId && <select aria-label="Usuário Designado" className={campo} value={designado} onChange={(e) => setDesignado(e.target.value)}>
        <option value="">Usuário Próprio</option>
        {alvos.filter((a) => a.derived?.eclesiastes && !a.derived.semEnergia).map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
      </select>}
      {origemId && temPoderConjuradorEcl(derived, idCj(68)) && <label><input type="checkbox" checked={transcendente}
        onChange={(e) => setTranscendente(e.target.checked)} /> Inscrição Transcendente</label>}
      {custo && <><span>{custo.pe} PE · {custo.dias} {custo.dias === 1 ? "Dia" : "Dias"}</span>
        <label><input type="checkbox" checked={descontarPE} onChange={(e) => setDescontarPE(e.target.checked)} /> Descontar PE</label></>}
      <button type="button" className={botao} disabled={!selecionado || !objeto.trim() || inscricoes.length >= max} onClick={inscreve}>Inscrever</button>
    </div>}
    {inscricoes.map((i) => <InscricaoEcl key={i.id} inscricao={i} executa={executa}
      designado={i.designado && alvos.find((a) => a.id === i.designado)} />)}
    {manual > 0 && <span>PE Não Descontado · {manual}</span>}
    {erro && <p className="text-amber-400" role="alert">{erro}</p>}
  </div>;
}

function InscricaoEcl({ inscricao, executa, designado }) {
  const [cumpriu, setCumpriu] = useState(false);
  const { id, objeto, parametros } = inscricao;
  const rotulo = `${objeto} · ${parametros.linha.nome}`;
  const ativa = (sucesso) => executa((s, d, p, ativador) => liberaInscricaoEcl(s, d, {
    inscricaoId: id, requisitosAtendidos: cumpriu, sucesso, ativador,
  }, p), inscricao.designado, "sessaoAtivadora");
  const requisitos = parametros.requisitos ?? [];
  return <div className="flex items-center flex-wrap gap-2" aria-label={rotulo}>
    <span title={parametros.linha.propriedades.map((p) => `${p.nome} · ${p.valor}`).join("\n")}>{rotulo}</span>
    {designado && <span>{designado.nome}</span>}
    {requisitos.length > 0 && <label><input type="checkbox" checked={cumpriu} onChange={(e) => setCumpriu(e.target.checked)} /> Requisitos Cumpridos</label>}
    <button type="button" className={botao} disabled={(inscricao.designado && !designado) || (requisitos.length > 0 && !cumpriu)} onClick={() => ativa(true)}>Liberar</button>
    <button type="button" className={botao} disabled={inscricao.designado && !designado} onClick={() => ativa(false)}>Registrar Falha</button>
    <button type="button" className={botao} onClick={() => executa((s, d, p) => desfazInscricaoEcl(s, d, id, p))}>Desfazer Inscrição</button>
  </div>;
}

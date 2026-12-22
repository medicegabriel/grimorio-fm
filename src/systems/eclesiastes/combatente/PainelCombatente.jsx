import { useState } from "react";
import { alteraPreparo, emCombateNaSessao, gastaPe, peTempTotal, preparoDe, preparoTempDe } from "../../afty/ficha/ficha-sessao";
import { aplicaDanoRecebido } from "../../afty/ficha/ficha-dano-recebido";
import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { TIPOS_DANO } from "../../afty/afty-equipamentos";
import { pedidoAcerto, pedidoDano } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { NumeroComFontes } from "../../afty/ui/fontes";
import { sinalDe } from "../../afty/ui/formato";
import { COMBATENTE_ECL_POR_ID } from "./catalogo";
import {
  ARTES_COMBATENTE, MANTER_CASTIGO_PP, combateCombatente, confirmaAcertosCombatente, custoDurao, danoDuelo,
  entradaDaPostura, maximoDuelo, posturasDisponiveis, proximasPosturas, registraAtaqueCombatente, temPoderCombatente,
} from "./combate";

const CASTIGO_DE_FERRO = "ecl_cmb_c040";

export function PosturasCombatente({ derived, sessao, onSessao, daRoda = false, ids }) {
  const status = derived.habilidades?.combatenteEcl;
  const emCombate = emCombateNaSessao(sessao);
  if (!status || (!emCombate && !daRoda)) return null;
  const estado = combateCombatente(sessao);
  const ativas = estado.posturas ?? [];
  const daAdaptacao = new Set(derived.habilidades?.concedidasNaRoda ?? []);
  const posturas = [...new Map([...posturasDisponiveis(derived), ...ativas.map((id) => COMBATENTE_ECL_POR_ID[id]).filter(Boolean)]
    .map((p) => [p.id, p])).values()].filter((p) => daAdaptacao.has(p.id) === daRoda && (!ids || ids.includes(p.id)));
  if (!posturas.length) return null;
  const preparo = derived.pontosPreparo;
  const saldo = (s) => preparoDe(s, preparo) + preparoTempDe(s);
  const trocouPostura = (s) => temPoderCombatente(derived, "c134") && s.trocouPostura;
  const muda = (id) => onSessao((atual) => {
    if (!emCombateNaSessao(atual)) return atual;
    const anterior = combateCombatente(atual);
    const desligando = anterior.posturas?.includes(id);
    const proximas = proximasPosturas(anterior, derived, id);
    // Cada postura cobra a própria entrada (revisão de 09/12/2026), com o desconto de Estilo Único.
    const entrada = entradaDaPostura(derived, id);
    if (!proximas || (!desligando && (saldo(atual) < entrada || trocouPostura(anterior)))) return atual;
    const paga = desligando || !entrada ? atual : alteraPreparo(atual, -entrada, preparo);
    return { ...paga, combatenteEcl: { ...anterior, posturas: proximas, trocouPostura: anterior.trocouPostura || !desligando } };
  });
  // Castigo de Ferro: a retaliação encerra a postura, a menos que pague 1 PP para mantê-la.
  const retaliar = (manter) => onSessao((atual) => {
    const anterior = combateCombatente(atual);
    if (!emCombateNaSessao(atual) || !anterior.posturas?.includes(CASTIGO_DE_FERRO)) return atual;
    if (manter) return saldo(atual) < MANTER_CASTIGO_PP ? atual : alteraPreparo(atual, -MANTER_CASTIGO_PP, preparo);
    return { ...atual, combatenteEcl: { ...anterior, posturas: anterior.posturas.filter((p) => p !== CASTIGO_DE_FERRO) } };
  });
  return <div className="flex flex-wrap gap-2" role="group" aria-label="Posturas de Combatente">
    {posturas.map((p) => {
      const ativa = ativas.includes(p.id);
      const entrada = entradaDaPostura(derived, p.id);
      return <button key={p.id} className="afty-botao" type="button" aria-pressed={ativa} title={p.descricao}
        disabled={!emCombate || (!ativa && (status.incapacitado || saldo(sessao) < entrada || !proximasPosturas(estado, derived, p.id)
          || trocouPostura(estado)))} onClick={() => muda(p.id)}>{p.nome}{ativa ? " · ativa" : ` · ${entrada} PP`}</button>;
    })}
    {emCombate && ativas.includes(CASTIGO_DE_FERRO) && posturas.some((p) => p.id === CASTIGO_DE_FERRO) && <>
      <button type="button" className="afty-botao" onClick={() => retaliar(false)}>Retaliar e Encerrar</button>
      <button type="button" className="afty-botao" disabled={saldo(sessao) < MANTER_CASTIGO_PP}
        onClick={() => retaliar(true)}>Retaliar e Manter · {MANTER_CASTIGO_PP} PP</button>
    </>}
    {emCombate && ativas.includes("ecl_cmb_c039") && posturas.some((p) => p.id === "ecl_cmb_c039") && (
      <button type="button" className="afty-botao" disabled={estado.moveu}
        onClick={() => onSessao((s) => ({ ...s, combatenteEcl: { ...combateCombatente(s), moveu: true } }))}>Registrar deslocamento</button>
    )}
  </div>;
}

export default function PainelCombatente({ derived, sessao, onSessao, rolar }) {
  const [alvo, setAlvo] = useState("");
  const [custoDuelo, setCustoDuelo] = useState(2);
  const [danoRecebido, setDanoRecebido] = useState("");
  const [tipoDano, setTipoDano] = useState("im");
  const [desempateDano, setDesempateDano] = useState("");
  const [armaId, setArmaId] = useState("");
  const [localArmadilha, setLocalArmadilha] = useState("");
  const [armadilhaId, setArmadilhaId] = useState("");
  const status = derived.habilidades?.combatenteEcl;
  if (!status) return null;
  const estado = combateCombatente(sessao);
  const emCombate = emCombateNaSessao(sessao);
  const tem = (ref) => temPoderCombatente(derived, ref);
  if (!status.nivel && !tem("c007") && !tem("c006")
    && !(emCombate && ["c016", "c046", "c004", "c005"].some(tem))) return null;
  const preparo = derived.pontosPreparo;
  const saldoPP = (s) => preparoDe(s, preparo) + preparoTempDe(s);
  const saldoPE = (s) => saldoParaUso(s, s.peAtual + peTempTotal(s));
  const armas = derived.dano?.entradas ?? [];
  const arma = armas.find((a) => a.id === armaId) ?? armas[0];
  const mudaEstado = (atual, campos) => ({ ...atual, combatenteEcl: { ...combateCombatente(atual), ...campos } });
  const editaEstado = (campos) => onSessao((atual) => mudaEstado(atual, campos));
  const custoNormal = Math.min(custoDuelo, maximoDuelo(status.nivel));
  const podeAtivarDuelo = (s) => gastaAcao(s, derived, "comum");
  const pendenteDuelo = (estado.ataques ?? 0) > (estado.ultimaDeclaracaoDuelo ?? 0);
  const peDurao = custoDurao(sessao, derived);
  const conflitoDurao = derived.defesasDano?.porTipo?.[tipoDano]?.conflito;
  const armadilhas = (derived.habilidades.efetivas ?? []).map((id) => COMBATENTE_ECL_POR_ID[id])
    .filter((p) => p?.nome.startsWith("Armadilha:") && !derived.habilidades.inacessiveis.includes(p.id));

  const usarArte = (arte) => onSessao((atual) => {
    const anterior = combateCombatente(atual);
    if (anterior.arte || saldoPP(atual) < arte.custo || (arte.id === "arremesso" && anterior.arremessoUsado)) return atual;
    return mudaEstado(alteraPreparo(atual, -arte.custo, preparo), {
      arte: arte.id,
      ...(arte.id === "arremesso" ? { arremessoUsado: true } : {}),
    });
  });

  const iniciarDuelo = () => onSessao((atual) => {
    if (!alvo.trim() || saldoPE(atual) < custoNormal || combateCombatente(atual).duelo) return atual;
    const acao = podeAtivarDuelo(atual);
    if (acao.erro) return atual;
    return mudaEstado(gastaPe(acao.sessao, custoNormal), { duelo: { alvo: alvo.trim(), pe: custoNormal },
      ultimaDeclaracaoDuelo: combateCombatente(atual).ataques ?? 0 });
  });

  const rolarAtaque = (nome) => {
    if (!arma) return;
    rolar({ ...pedidoAcerto(arma), rotulo: nome });
  };

  const rolarDanoDuelo = () => {
    if (!arma || !estado.duelo) return;
    const evento = pedidoDano(arma, "normal");
    const grupo = { nome: "Duelo", dados: 0, faces: 0, fixo: danoDuelo(estado.duelo.pe) };
    rolar({ ...evento, rotulo: `Duelo · ${estado.duelo.alvo}`, grupos: [...(evento.grupos ?? []), grupo] });
  };
  const declararDuelo = (delta) => onSessao((s) => {
    const atual = combateCombatente(s);
    const declarados = atual.ultimaDeclaracaoDuelo ?? 0;
    if (!atual.duelo || (atual.ataques ?? 0) <= declarados) return s;
    return mudaEstado(alteraPreparo(s, delta, preparo), { ultimaDeclaracaoDuelo: declarados + 1 });
  });
  const recuperarPorHostil = (abateu) => onSessao((s) => {
    const renovou = tem("c046") && combateCombatente(s).renovacaoRodada !== s.rodada;
    const ganho = Number(abateu) + Number(renovou);
    if (!ganho) return s;
    const proxima = alteraPreparo(s, ganho, preparo);
    return renovou ? mudaEstado(proxima, { renovacaoRodada: s.rodada }) : proxima;
  });
  const analisarCampo = () => onSessao((s) => {
    if (preparoDe(s, preparo) >= preparo) return s;
    const acao = gastaAcao(s, derived, "comum");
    return acao.erro ? s : alteraPreparo(acao.sessao, 2, preparo);
  });

  return (
    <section className="afty-card mb-3 space-y-3 p-3" aria-label="Combatente unificado">
      <h3 className="m-0 text-sm font-semibold">Combatente</h3>
      {tem("c007") && <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">Preparo {preparoDe(sessao, preparo)} / {preparo}</span>
        {preparoTempDe(sessao) > 0 && <span className="text-xs">+{preparoTempDe(sessao)} temporários</span>}
        <button className="afty-botao" type="button" onClick={analisarCampo}
          disabled={preparoDe(sessao, preparo) >= preparo || !!gastaAcao(sessao, derived, "comum").erro}>Analisar campo · +2 PP</button>
        <button className="afty-botao" type="button" onClick={() => recuperarPorHostil(true)}
          disabled={preparoDe(sessao, preparo) >= preparo}>Abate hostil · +1 PP</button>
        <button className="afty-botao" type="button" onClick={() => onSessao((s) => alteraPreparo(s, Math.floor(preparo / 2), preparo))}
          disabled={emCombate || preparoDe(sessao, preparo) >= preparo || preparo < 2}>Descanso curto · PP</button>
      </div>}

      {emCombate && tem("c007") && <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          {ARTES_COMBATENTE.map((arte) => <button key={arte.id} className="afty-botao" type="button"
            disabled={status.nivel < arte.nivel || saldoPP(sessao) < arte.custo || !!estado.arte || (arte.id === "arremesso" && estado.arremessoUsado)}
            title={status.nivel < arte.nivel ? `Requer Combatente ${arte.nivel}` : undefined}
            onClick={() => usarArte(arte)}>{arte.nome} · {arte.custo} PP</button>)}
        </div>
        {estado.arte && <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{ARTES_COMBATENTE.find((arte) => arte.id === estado.arte)?.nome}</span>
          {estado.arte === "distracao" && <span>Defesa do alvo −{status.faixas.T} no acerto</span>}
          {estado.arte === "investida" && <span>Deslocamento {Math.max(0, Math.floor((derived.attrEff.sabedoria - 10) / 2)) * 1.5} m</span>}
          {estado.arte === "descendente" && <button type="button" className="afty-botao"
            onClick={() => editaEstado({ descendente: true, arte: null })}>Confirmar acerto</button>}
          <button type="button" className="afty-botao" onClick={() => editaEstado({ arte: null })}>Encerrar Arte</button>
        </div>}
      </div>}

      <PosturasCombatente derived={derived} sessao={sessao} onSessao={onSessao} />

      {emCombate && (tem("c016") || tem("c046")) && (
        <div className="flex flex-wrap items-center gap-2">
          {tem("c016") && <button className="afty-botao" type="button"
            onClick={() => onSessao((s) => registraAtaqueCombatente(s, derived))}>Registrar ataque de mesa</button>}
          {tem("fluxo_perfeito") && <button className="afty-botao" type="button"
            disabled={!estado.ataques || estado.ataques === estado.acertosConfirmados}
            onClick={() => onSessao(confirmaAcertosCombatente)}>Confirmar todos os acertos</button>}
          {tem("c046") && <button className="afty-botao" type="button"
            disabled={estado.renovacaoRodada === sessao.rodada}
            onClick={() => recuperarPorHostil(false)}>Crítico hostil · +1 PP</button>}
        </div>
      )}
      {emCombate && tem("c004") && <div className="space-y-2">
        {armas.length > 1 && <label className="flex items-center gap-2 text-sm">Arma
          <select className="afty-input" value={arma?.id ?? ""} onChange={(e) => setArmaId(e.target.value)}>
            {armas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </label>}
        {tem("c004") && <div className="flex flex-wrap items-center gap-2">
          {estado.duelo ? <>
            <span className="text-sm">Duelo · {estado.duelo.alvo}</span>
            {arma ? <NumeroComFontes valor="Acerto" className="afty-botao"
              partes={arma.partesAcerto}
              total={[sinalDe(arma.acerto),
                ...arma.acertoDados.map((d) => `${d.qtd}d${d.faces}`)].join(" + ")}
              onRolar={() => rolarAtaque(`Duelo · ${estado.duelo.alvo}`)} />
              : <button type="button" className="afty-botao" disabled>Acerto</button>}
            <button type="button" className="afty-botao" disabled={!arma} onClick={rolarDanoDuelo}>Dano · +{danoDuelo(estado.duelo.pe)}</button>
            <button type="button" className="afty-botao" disabled={!pendenteDuelo} onClick={() => declararDuelo(1)}>Acertou o alvo · +1 PP</button>
            <button type="button" className="afty-botao" disabled={!pendenteDuelo} onClick={() => declararDuelo(-1)}>Outro alvo · −1 PP</button>
            <button type="button" className="afty-botao" disabled={!pendenteDuelo} onClick={() => declararDuelo(0)}>Errou o alvo</button>
            <button type="button" className="afty-botao" onClick={() => editaEstado({ duelo: null })}>Encerrar Duelo</button>
          </> : <>
            <label className="flex items-center gap-2 text-sm">Alvo de Duelo
              <input className="afty-input" value={alvo} onChange={(e) => setAlvo(e.target.value)} maxLength={120} />
            </label>
            <label className="flex items-center gap-2 text-sm">PE
              <select className="afty-input" value={custoNormal} onChange={(e) => setCustoDuelo(Number(e.target.value))}>
                {Array.from({ length: maximoDuelo(status.nivel) - 1 }, (_, i) => i + 2)
                  .map((valor) => <option key={valor} value={valor}>{valor}</option>)}
              </select>
            </label>
            <button type="button" className="afty-botao" disabled={!alvo.trim() || saldoPE(sessao) < custoNormal || !!podeAtivarDuelo(sessao).erro}
              onClick={iniciarDuelo}>Iniciar Duelo</button>
          </>}
        </div>}
      </div>}
      {emCombate && tem("c005") && <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">Dano total
          <input type="number" min="1" className="afty-input" value={danoRecebido}
            onChange={(e) => setDanoRecebido(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">Tipo
          <select className="afty-input" value={tipoDano} onChange={(e) => {
            setTipoDano(e.target.value);
            setDesempateDano("");
          }}>
            {Object.entries(TIPOS_DANO).filter(([id]) => id !== "alma")
              .map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </select>
        </label>
        {conflitoDurao && <label className="flex items-center gap-2 text-sm">Defesa
          <select className="afty-input" value={desempateDano} onChange={(e) => setDesempateDano(e.target.value)}>
            <option value="">Selecionar</option>
            <option value="nenhum">Nenhuma</option>
            {derived.defesasDano.porTipo[tipoDano].estados
              .map((id) => <option key={id} value={id}>{id}</option>)}
          </select>
        </label>}
        <button type="button" className="afty-botao"
          disabled={Number(danoRecebido) <= 0 || saldoPE(sessao) < peDurao || (conflitoDurao && !desempateDano)}
          onClick={() => {
            const entrada = { total: Number(danoRecebido), tipo: tipoDano,
              desempate: conflitoDurao ? desempateDano : null, durao: true };
            const pedido = { opId: globalThis.crypto.randomUUID() };
            onSessao((s) => aplicaDanoRecebido(s, derived, entrada, pedido).sessao);
            setDanoRecebido("");
          }}>Durão · {peDurao} PE</button>
      </div>}
      {tem("c006") && <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">Armadilha
            <select className="afty-input" value={armadilhaId} onChange={(e) => setArmadilhaId(e.target.value)}>
              <option value="">Armadilha comum</option>
              {armadilhas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">Local
            <input className="afty-input" value={localArmadilha} onChange={(e) => setLocalArmadilha(e.target.value)} maxLength={120} />
          </label>
          <button className="afty-botao" type="button" disabled={!localArmadilha.trim() || saldoPE(sessao) < 3}
            title="Ação completa. Área de 3 m de lado."
            onClick={() => {
              const local = localArmadilha.trim();
              const nome = armadilhas.find((p) => p.id === armadilhaId)?.nome ?? "Armadilha comum";
              const chave = globalThis.crypto.randomUUID();
              onSessao((s) => saldoPE(s) < 3 ? s : mudaEstado(gastaPe(s, 3), {
                armadilhas: [...(combateCombatente(s).armadilhas ?? []), { chave, local, nome }],
              }));
              setLocalArmadilha("");
            }}>Montar · 3 PE</button>
        </div>
        {(estado.armadilhas ?? []).map((p) => <div key={p.chave} className="flex flex-wrap items-center gap-2 text-sm">
          <span>{p.nome} · {p.local}</span>
          <button className="afty-botao" type="button" onClick={() => onSessao((s) =>
            mudaEstado(s, { armadilhas: (combateCombatente(s).armadilhas ?? []).filter((x) => x.chave !== p.chave) }))}>Marcar como acionada</button>
        </div>)}
      </div>}
    </section>
  );
}

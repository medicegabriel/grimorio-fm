import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { alteraPreparo, emCombateNaSessao, gastaPe, peTempTotal, preparoDe, preparoTempDe } from "../../afty/ficha/ficha-sessao";
import { aplicaDanoRecebido } from "../../afty/ficha/ficha-dano-recebido";
import { bloqueioDeAcao, gastaAcao } from "../../afty/ficha/ficha-acoes";
import { TIPOS_DANO } from "../../afty/afty-equipamentos";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { AMBIENTES_EXPLORADOR, COMBATENTE_ECL_POR_ID } from "./catalogo";
import PainelArmadilhas from "./PainelArmadilhas";
import PainelEstrategista from "./PainelEstrategista";
import PainelTestesCombatente from "./PainelTestesCombatente";
import PainelPercursoCombatente from "./PainelPercursoCombatente";
import { preparaArremessosPotentes, situacaoArremessosPotentes } from "./arsenal";
import { preparaSucessoAtraiSucesso, registraPercursoEscaramuca } from "./bucaneiro";
import {
  MANTER_CASTIGO_PP, combateCombatente, confirmaAcertosCombatente, custoDurao, danoDuelo,
  entradaDaPostura, maximoDuelo, posturasDisponiveis, proximasPosturas, registraAtaqueCombatente, temPoderCombatente,
} from "./combate";
import "../controles-combate.css";

const CASTIGO_DE_FERRO = "ecl_cmb_c040";

export function PosturasCombatente({ derived, sessao, onSessao, daRoda = false, ids }) {
  const [substituicao, setSubstituicao] = useState(null);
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
  const muda = (id, substituir) => onSessao((atual) => {
    if (!emCombateNaSessao(atual)) return atual;
    const anterior = combateCombatente(atual);
    const desligando = anterior.posturas?.includes(id);
    const proximas = proximasPosturas(anterior, derived, id, substituir);
    // Cada postura cobra a própria entrada (revisão de 09/12/2026), com o desconto de Estilo Único.
    const entrada = entradaDaPostura(derived, id);
    if (!proximas || (!desligando && (saldo(atual) < entrada || trocouPostura(anterior)))) return atual;
    const acao = desligando ? { sessao: atual }
      : gastaAcao(atual, derived, temPoderCombatente(derived, "c134") ? "livre" : "bonus", { id });
    if (acao.erro) return atual;
    const paga = desligando || !entrada ? acao.sessao : alteraPreparo(acao.sessao, -entrada, preparo);
    return { ...paga, combatenteEcl: { ...anterior, posturas: proximas, trocouPostura: anterior.trocouPostura || !desligando,
      ...(proximas.includes("ecl_cmb_c133") ? {} : { devastacao: null }) } };
  });
  // Castigo de Ferro: a retaliação encerra a postura, a menos que pague 1 PP para mantê-la.
  const retaliar = (manter) => onSessao((atual) => {
    const anterior = combateCombatente(atual);
    if (!emCombateNaSessao(atual) || !anterior.posturas?.includes(CASTIGO_DE_FERRO)) return atual;
    if (manter && saldo(atual) < MANTER_CASTIGO_PP) return atual;
    const acao = gastaAcao(atual, derived, "reacao", { id: CASTIGO_DE_FERRO });
    if (acao.erro) return atual;
    if (manter) return alteraPreparo(acao.sessao, -MANTER_CASTIGO_PP, preparo);
    return { ...acao.sessao, combatenteEcl: { ...anterior, posturas: anterior.posturas.filter((p) => p !== CASTIGO_DE_FERRO) } };
  });
  const podeRetaliar = !bloqueioDeAcao(sessao, derived, "reacao", { id: CASTIGO_DE_FERRO });
  const podeSubstituir = ativas.length === 2 && temPoderCombatente(derived, "c191");
  const nomeCurto = (nome) => nome.replace(/^Postura (?:de Combate:\s*|d[aoe] )/, "");
  return <div className="grid gap-2" role="group" aria-label="Posturas de Combatente">
    {!daRoda && <h4 className="afty-card-titulo m-0">Posturas</h4>}
    <div className="ecl-combatente-opcoes flex flex-wrap gap-2">
      {posturas.map((p) => {
        const ativa = ativas.includes(p.id);
        const entrada = entradaDaPostura(derived, p.id);
        const estadoPostura = ativa ? "Ativa" : `${entrada} PP`;
        const trocas = !ativa && podeSubstituir ? ativas.filter((id) => proximasPosturas(estado, derived, p.id, id)) : [];
        return <button key={p.id} className="afty-botao" type="button" aria-pressed={ativa} title={p.descricao}
          aria-label={`${p.nome} · ${estadoPostura}`} data-afty-tom={ativa ? "destaque" : undefined}
          aria-expanded={trocas.length ? substituicao === p.id : undefined}
          disabled={!emCombate || (!ativa && (status.incapacitado || saldo(sessao) < entrada || trocouPostura(estado)
            || (!trocas.length && !proximasPosturas(estado, derived, p.id))))} onClick={() => {
            if (trocas.length) setSubstituicao(substituicao === p.id ? null : p.id);
            else { setSubstituicao(null); muda(p.id); }
          }}>
          <span>{daRoda ? p.nome : nomeCurto(p.nome)}</span>
          <span className="afty-rotulo whitespace-nowrap">{estadoPostura}</span>
        </button>;
      })}
      {emCombate && podeSubstituir && substituicao && ativas.filter((id) => proximasPosturas(estado, derived, substituicao, id))
        .map((id) => <button type="button" className="afty-botao" key={id} onClick={() => {
          muda(substituicao, id);
          setSubstituicao(null);
        }}>Substituir {nomeCurto(COMBATENTE_ECL_POR_ID[id]?.nome ?? id)}</button>)}
      {emCombate && ativas.includes(CASTIGO_DE_FERRO) && posturas.some((p) => p.id === CASTIGO_DE_FERRO) && <>
        <button type="button" className="afty-botao" disabled={!podeRetaliar} onClick={() => retaliar(false)}>Registrar Retaliação e Encerrar</button>
        <button type="button" className="afty-botao" disabled={!podeRetaliar || saldo(sessao) < MANTER_CASTIGO_PP}
          onClick={() => retaliar(true)}>Registrar Retaliação e Manter · {MANTER_CASTIGO_PP} PP</button>
      </>}
      {emCombate && ativas.includes("ecl_cmb_c039") && posturas.some((p) => p.id === "ecl_cmb_c039") && (
        <button type="button" className="afty-botao" disabled={estado.moveu}
          onClick={() => onSessao((s) => ({ ...s, combatenteEcl: { ...combateCombatente(s), moveu: true } }))}>Registrar Deslocamento</button>
      )}
    </div>
  </div>;
}

export default function PainelCombatente({ derived, sessao, onSessao, rolar, mesa }) {
  const [alvo, setAlvo] = useState("");
  const [custoDuelo, setCustoDuelo] = useState(2);
  const [danoRecebido, setDanoRecebido] = useState("");
  const [tipoDano, setTipoDano] = useState("im");
  const [desempateDano, setDesempateDano] = useState("");
  const [armasPotentes, setArmasPotentes] = useState([]);
  const [percurso, setPercurso] = useState("");
  const status = derived.habilidades?.combatenteEcl;
  const retirada = combateCombatente(sessao).retiradaRecebida;
  const movimentoRetirada = retirada && <button type="button" className="afty-botao" title="Movimento sem ataques de oportunidade"
    onClick={() => onSessao((s) => ({ ...s, combatenteEcl: { ...combateCombatente(s), retiradaRecebida: null } }))}>
    Registrar Retirada · até {retirada.metros} m</button>;
  if (retirada && !status?.nivel) return movimentoRetirada;
  if (!status) return null;
  const estado = combateCombatente(sessao);
  const emCombate = emCombateNaSessao(sessao);
  const tem = (ref) => temPoderCombatente(derived, ref);
  if (!status.nivel && !tem("c007") && !tem("c006")
    && !(emCombate && ["c016", "c046", "c004", "c005"].some(tem))) return null;
  const preparo = derived.pontosPreparo;
  const saldoPE = (s) => saldoParaUso(s, s.peAtual + peTempTotal(s));
  const mudaEstado = (atual, campos) => ({ ...atual, combatenteEcl: { ...combateCombatente(atual), ...campos } });
  const editaEstado = (campos) => onSessao((atual) => mudaEstado(atual, campos));
  const custoNormal = Math.min(custoDuelo, maximoDuelo(status.nivel));
  const podeAtivarDuelo = (s) => gastaAcao(s, derived, "comum");
  const pendenteDuelo = (estado.duelosDeMesa ?? 0) > 0;
  const peDurao = custoDurao(sessao, derived);
  const conflitoDurao = derived.defesasDano?.porTipo?.[tipoDano]?.conflito;
  const arremessos = situacaoArremessosPotentes(sessao, derived);
  const escaramuca = emCombate && !status.armaduraPesada && ["c137", "passos_evasivos", "reflexos_acrobaticos"].some(tem);

  const iniciarDuelo = () => {
    const id = globalThis.crypto.randomUUID();
    onSessao((atual) => {
      if (!alvo.trim() || saldoPE(atual) < custoNormal || combateCombatente(atual).duelo) return atual;
      const acao = podeAtivarDuelo(atual);
      if (acao.erro) return atual;
      return mudaEstado(gastaPe(acao.sessao, custoNormal), { duelo: { id, alvo: alvo.trim(), pe: custoNormal }, duelosDeMesa: 0 });
    });
  };
  const registraAtaqueDeMesa = () => onSessao((s) => {
    const registrado = registraAtaqueCombatente(s, derived);
    const atual = combateCombatente(registrado);
    return atual.duelo ? mudaEstado(registrado, { duelosDeMesa: (atual.duelosDeMesa ?? 0) + 1 }) : registrado;
  });
  const declararDuelo = (delta) => onSessao((s) => {
    const atual = combateCombatente(s);
    if (!atual.duelo || !atual.duelosDeMesa) return s;
    return mudaEstado(alteraPreparo(s, delta, preparo), { duelosDeMesa: atual.duelosDeMesa - 1 });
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
    <details className="afty-card ecl-combatente ecl-apoio" aria-label="Combatente unificado">
      <summary className="ecl-apoio-resumo">
        <ChevronDown aria-hidden="true" size={16} />
        <h3 className="afty-card-titulo m-0">Combatente</h3>
        {tem("c007") && <span className="ecl-apoio-estado">
          <span className="afty-rotulo">Preparo</span>
          <strong className="afty-valor">{preparoDe(sessao, preparo)} / {preparo} PP</strong>
          {preparoTempDe(sessao) > 0 && <span className="afty-rotulo">+{preparoTempDe(sessao)} temporários</span>}
        </span>}
      </summary>
      <div className="ecl-apoio-corpo grid gap-3">
        {tem("c007") && <div className="ecl-combatente-recuperacao ecl-combatente-opcoes flex flex-wrap gap-x-2 gap-y-1" role="group" aria-label="Recuperar Preparo">
          <button className="afty-botao" type="button" onClick={analisarCampo}
            disabled={preparoDe(sessao, preparo) >= preparo || !!gastaAcao(sessao, derived, "comum").erro}>
            <span>Analisar Campo</span><span className="afty-rotulo whitespace-nowrap">+2 PP</span>
          </button>
          <button className="afty-botao" type="button" onClick={() => recuperarPorHostil(true)}
            disabled={preparoDe(sessao, preparo) >= preparo}>
            <span>Abate Hostil</span><span className="afty-rotulo whitespace-nowrap">+1 PP</span>
          </button>
          <button className="afty-botao" type="button" onClick={() => onSessao((s) => alteraPreparo(s, Math.floor(preparo / 2), preparo))}
            disabled={emCombate || preparoDe(sessao, preparo) >= preparo || preparo < 2}>
            <span>Descanso Curto</span><span className="afty-rotulo whitespace-nowrap">PP</span>
          </button>
        </div>}

        <PainelTestesCombatente derived={derived} sessao={sessao} onSessao={onSessao} rolar={rolar} />
        {movimentoRetirada}
        <PainelPercursoCombatente derived={derived} sessao={sessao} onSessao={onSessao} />
        {!emCombate && tem("c073") && <label className="grid min-w-0 gap-1">
          <span className="afty-rotulo">Ambiente Atual</span>
          <select className="afty-campo ecl-campo" value={estado.ambienteAtual ?? ""} onChange={(e) => editaEstado({ ambienteAtual: e.target.value })}>
            <option value="">Escolher</option>
            {AMBIENTES_EXPLORADOR.map((ambiente) => <option key={ambiente.id} value={ambiente.id}>{ambiente.nome}</option>)}
          </select>
        </label>}
        {(emCombate || tem("c006") || tem("c152") || estado.armadilhas?.length > 0) && <div className="ecl-combatente-grid">
          <div className="ecl-combatente-blocos grid gap-4">
            <PosturasCombatente derived={derived} sessao={sessao} onSessao={onSessao} />
            <PainelEstrategista derived={derived} sessao={sessao} onSessao={onSessao} mesa={mesa} />
            {emCombate && (tem("c095") || escaramuca) && <section className="grid gap-2" aria-label="Bucaneiro">
              <h4 className="afty-card-titulo m-0">Bucaneiro</h4>
              {escaramuca && <div className="flex flex-wrap items-end gap-2">
                <label className="grid min-w-0 gap-1"><span className="afty-rotulo">Percurso Voluntário no Turno</span>
                  <input className="afty-campo ecl-campo" type="number" min="0" step="any" value={percurso}
                    onChange={(e) => setPercurso(e.target.value)} />
                </label>
                <button type="button" className="afty-botao" disabled={!(Number(percurso) > 0)} onClick={() => {
                  const evento = globalThis.crypto.randomUUID();
                  onSessao((s) => registraPercursoEscaramuca(s, derived, Number(percurso), evento));
                  setPercurso("");
                }}>Registrar Metros</button>
                <output className="afty-rotulo">{estado.percursoEscaramuca?.metros ?? 0} m</output>
              </div>}
              {tem("c095") && <button type="button" className="afty-botao justify-self-start"
                disabled={preparaSucessoAtraiSucesso(sessao, derived) === sessao}
                onClick={() => onSessao((s) => preparaSucessoAtraiSucesso(s, derived))}>
                Sucesso Atrai Sucesso · {estado.sucessoAtraiSucesso === "ativo" ? "Ativo"
                  : estado.sucessoAtraiSucesso === "preparado" ? "Preparado" : "6 PE"}</button>}
            </section>}
            {arremessos && <section className="grid gap-2" aria-label="Arremessos Potentes">
              <h4 className="afty-card-titulo m-0">Arremessos Potentes</h4>
              {(arremessos.disponivel || arremessos.anterior) && <div className="flex flex-wrap gap-2">
                {derived.dano?.entradas?.filter((arma) => arma.fonte === "arma").map((arma) => {
                  const marcada = (arremessos.anterior?.ids ?? armasPotentes).includes(arma.id);
                  return <label key={arma.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={marcada} disabled={!arremessos.disponivel || (!marcada && armasPotentes.length >= arremessos.maximo)}
                      onChange={(e) => setArmasPotentes(e.target.checked ? [...armasPotentes, arma.id] : armasPotentes.filter((id) => id !== arma.id))} />
                    {arma.nome}
                  </label>;
                })}
              </div>}
              {arremessos.anterior && <output className="afty-rotulo">Ignora {arremessos.ignoraRD} RD</output>}
              {arremessos.disponivel && <button className="afty-botao justify-self-start" type="button"
                disabled={preparaArremessosPotentes(sessao, derived, armasPotentes, true) === sessao}
                title="Confirma o início do turno" onClick={() => {
                  onSessao((s) => preparaArremessosPotentes(s, derived, armasPotentes, true));
                  setArmasPotentes([]);
                }}>Preparar no Início do Turno{armasPotentes.length > 0 && ` · ${armasPotentes.length + 1} PP`}</button>}
            </section>}

            {emCombate && (tem("c016") || tem("c046") || estado.duelo) && (
              <section className="grid gap-2" aria-label="Registro do Turno">
                <h4 className="afty-card-titulo m-0">Registro do Turno</h4>
                <div className="ecl-registro-turno flex flex-wrap items-center gap-2">
                  {(tem("c016") || estado.duelo) && <button className="afty-botao" type="button"
                    onClick={registraAtaqueDeMesa}>Registrar Ataque de Mesa</button>}
                  {tem("fluxo_perfeito") && <button className="afty-botao" type="button"
                    disabled={!estado.ataques || estado.ataques === estado.acertosConfirmados}
                    onClick={() => onSessao(confirmaAcertosCombatente)}>Confirmar Todos os Acertos</button>}
                  {tem("c046") && <button className="afty-botao" type="button"
                    disabled={estado.renovacaoRodada === sessao.rodada}
                    onClick={() => recuperarPorHostil(false)}>Crítico Hostil · +1 PP</button>}
                </div>
              </section>
            )}
          </div>
          <div className="ecl-combatente-situacoes ecl-combatente-blocos grid gap-3">
            {emCombate && tem("c004") && <section className="grid min-w-0 gap-2" aria-label="Duelo">
              <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h4 className="afty-card-titulo m-0">Duelo</h4>
                {estado.duelo && <strong className="min-w-0 wrap-anywhere text-sm">{estado.duelo.alvo}</strong>}
              </header>
              {estado.duelo ? <div className="flex flex-wrap items-center gap-2">
                <span className="afty-rotulo">+{danoDuelo(estado.duelo.pe)} de Dano</span>
                {pendenteDuelo && <>
                  <button type="button" className="afty-botao" onClick={() => declararDuelo(1)}>Acertou o Alvo · +1 PP</button>
                  <button type="button" className="afty-botao" onClick={() => declararDuelo(-1)}>Outro Alvo · −1 PP</button>
                  <button type="button" className="afty-botao" onClick={() => declararDuelo(0)}>Errou o Alvo</button>
                </>}
                <button type="button" className="afty-botao" onClick={() => editaEstado({ duelo: null, duelosDeMesa: 0 })}>Encerrar Duelo</button>
              </div> : <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-end gap-2">
                <label className="grid min-w-0 gap-1">
                  <span className="afty-rotulo">Alvo</span>
                  <input className="afty-campo ecl-campo" value={alvo} onChange={(e) => setAlvo(e.target.value)} maxLength={120} />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="afty-rotulo">Custo</span>
                  <select className="afty-campo ecl-campo" value={custoNormal} onChange={(e) => setCustoDuelo(Number(e.target.value))}>
                    {Array.from({ length: maximoDuelo(status.nivel) - 1 }, (_, i) => i + 2)
                      .map((valor) => <option key={valor} value={valor}>{valor} PE</option>)}
                  </select>
                </label>
                <button type="button" className="afty-botao col-span-full justify-self-end"
                  disabled={!alvo.trim() || saldoPE(sessao) < custoNormal || !!podeAtivarDuelo(sessao).erro}
                  onClick={iniciarDuelo}>Iniciar Duelo</button>
              </div>}
            </section>}
            {emCombate && tem("c005") && <section className="grid min-w-0 gap-2" aria-label="Durão">
              <h4 className="afty-card-titulo m-0">Durão</h4>
              <div className="ecl-durao-campos grid grid-cols-[minmax(5rem,1fr)_minmax(0,2fr)] items-end gap-2">
                <label className="grid min-w-0 gap-1">
                  <span className="afty-rotulo">Dano Total</span>
                  <input type="number" min="1" inputMode="numeric" className="afty-campo ecl-campo" value={danoRecebido}
                    onChange={(e) => setDanoRecebido(e.target.value)} />
                </label>
                <label className="grid min-w-0 gap-1">
                  <span className="afty-rotulo">Tipo de Dano</span>
                  <select className="afty-campo ecl-campo" value={tipoDano} onChange={(e) => {
                    setTipoDano(e.target.value);
                    setDesempateDano("");
                  }}>
                    {Object.entries(TIPOS_DANO).filter(([id]) => id !== "alma")
                      .map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                  </select>
                </label>
                {conflitoDurao && <label className="col-span-full grid min-w-0 gap-1">
                  <span className="afty-rotulo">Defesa</span>
                  <select className="afty-campo ecl-campo" value={desempateDano} onChange={(e) => setDesempateDano(e.target.value)}>
                    <option value="">Selecionar</option>
                    <option value="nenhum">Nenhuma</option>
                    {derived.defesasDano.porTipo[tipoDano].estados
                      .map((id) => <option key={id} value={id}>{id}</option>)}
                  </select>
                </label>}
                <button type="button" className="afty-botao col-span-full justify-self-end" aria-label={`Aplicar Durão · ${peDurao} PE`}
                  disabled={Number(danoRecebido) <= 0 || saldoPE(sessao) < peDurao || (conflitoDurao && !desempateDano)}
                  onClick={() => {
                    const entrada = { total: Number(danoRecebido), tipo: tipoDano,
                      desempate: conflitoDurao ? desempateDano : null, durao: true };
                    const pedido = { opId: globalThis.crypto.randomUUID() };
                    onSessao((s) => aplicaDanoRecebido(s, derived, entrada, pedido).sessao);
                    setDanoRecebido("");
                  }}>Aplicar · {peDurao} PE</button>
              </div>
            </section>}
            {(tem("c006") || estado.armadilhas?.length > 0) && <PainelArmadilhas derived={derived} sessao={sessao} onSessao={onSessao} />}
          </div>
        </div>}
      </div>
    </details>
  );
}

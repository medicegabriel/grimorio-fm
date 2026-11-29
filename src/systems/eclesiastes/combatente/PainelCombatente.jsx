import { useState } from "react";
import { alteraPreparo, aplicaDano, definePreparo, emCombateNaSessao, gastaPe, peTempTotal, preparoDe, preparoTempDe } from "../../afty/ficha/ficha-sessao";
import { bloqueioDeAcao, gastaAcao } from "../../afty/ficha/ficha-acoes";
import { prepararRolagem } from "../../afty/ficha/abas-g2/rolagem-g2";
import { pedidoAcerto, pedidoDano } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { COMBATENTE_ECL_POR_ID } from "./catalogo";
import PainelGuerreiroAmaldicoado from "./PainelGuerreiroAmaldicoado";
import {
  bonusAcertoSituacionalCombatente, confirmarAtaqueDeAlvoCombatente,
  efeitosContraAlvoCombatente, registrarAtaqueDeAlvoCombatente,
} from "./alvos";
import {
  ARTES_COMBATENTE, adversarioCombatente, ataquesAdicionaisCombatente, combateCombatente, custoReforcoPostura, grupoAtaqueFurtivo,
  grupoMarcaDaPresa, limitarReforcoPostura, maximoDuelo, modoDuasArmasCombatente, maximoMarcaDaPresa, posturasDisponiveis, proximasPosturas,
  reforcosDePostura, registraPrimeiroNaIniciativa, registrarAcaoAtacar, registrarAtaqueAdicional, temPoderCombatente,
} from "./combate";

export default function PainelCombatente({ derived, sessao, onSessao, rolar, alvosCombate = [], onOperacaoAlvo, nomeOrigem }) {
  const [alvo, setAlvo] = useState("");
  const [alvoId, setAlvoId] = useState("");
  const [custoDuelo, setCustoDuelo] = useState(2);
  const [danoRestante, setDanoRestante] = useState("");
  const [armaId, setArmaId] = useState("");
  const [localArmadilha, setLocalArmadilha] = useState("");
  const [armadilhaId, setArmadilhaId] = useState("");
  const [reforcos, setReforcos] = useState({});
  const [secundaria, setSecundaria] = useState("");
  const [peMarca, setPeMarca] = useState(1);
  const [humanoide, setHumanoide] = useState(false);
  const [imune, setImune] = useState(false);
  const [ignorarImunidade, setIgnorarImunidade] = useState(false);
  const [imbuir, setImbuir] = useState(false);
  const [vulneravel, setVulneravel] = useState(false);
  const [investida, setInvestida] = useState(false);
  const [construto, setConstruto] = useState(false);
  const [critico, setCritico] = useState(false);
  const [concentrado, setConcentrado] = useState(false);
  const [dilacerar, setDilacerar] = useState(false);
  const status = derived.habilidades?.combatenteEcl;
  if (!status) return null;
  const estado = combateCombatente(sessao);
  const emCombate = emCombateNaSessao(sessao);
  const tem = (ref) => temPoderCombatente(derived, ref);
  const preparo = derived.pontosPreparo;
  const saldoPP = (s) => preparoDe(s, preparo) + preparoTempDe(s);
  const saldoPE = (s) => s.peAtual + peTempTotal(s);
  const posturas = posturasDisponiveis(derived);
  const ativas = estado.posturas ?? [];
  const armas = derived.dano?.entradas ?? [];
  const chaveArma = (a) => a?.chaveArma ?? a?.id;
  const arma = armas.find((a) => chaveArma(a) === armaId) ?? armas[0];
  const armaDaAcao = armas.find((a) => chaveArma(a) === estado.armaId);
  const alvoAtual = alvo.trim();
  const ataqueCorpo = arma?.id === "basico" || !!status.armas?.some((a) => a.id === chaveArma(arma) && a.corpo);
  const corpoAEmpunhar = (status.armas ?? []).filter((a) => a.corpo && !a.duasMaos);
  const prim = corpoAEmpunhar.find((a) => a.id === chaveArma(arma));
  const sec = corpoAEmpunhar.find((a) => a.id === secundaria && a.id !== prim?.id);
  const dupla = modoDuasArmasCombatente(derived, prim, sec);
  const podeConcentrar = tem("c063") && tem("ataque_extra") && !estado.ataqueExtra && !estado.ataquesAdicionais?.extra;
  const podeDilacerar = tem("c166") && !!estado.acertosDaAcao?.principal && !!estado.acertosDaAcao?.ambidestria;
  const limiteMarca = maximoMarcaDaPresa(status.nivel, status.almaLivre);
  const custoMarca = Math.max(1, Math.min(peMarca, limiteMarca));
  const custoAssassinar = 4 + (tem("c154") && ignorarImunidade ? 2 : 0);
  const furtivo = grupoAtaqueFurtivo(estado, derived, { humanoide, imune, alvo: alvoAtual });
  const marca = grupoMarcaDaPresa(estado, alvoAtual);
  const ataqueDeAlvo = estado.ataqueDeAlvo;
  const ataqueAtual = ataqueDeAlvo?.alvo === adversarioCombatente(alvoAtual) ? ataqueDeAlvo : null;
  const ataquePendente = !!ataqueDeAlvo && !ataqueDeAlvo.confirmado;
  const armaDoDano = ataqueAtual?.arma ? armas.find((a) => chaveArma(a) === ataqueAtual.arma) : arma;
  const danoLiberado = !ataqueAtual || (ataqueAtual.acertou === true && !ataqueAtual.danoId);
  const mudaEstado = (atual, campos) => ({ ...atual, combatenteEcl: { ...combateCombatente(atual), ...campos } });
  const editaEstado = (campos) => onSessao((atual) => mudaEstado(atual, campos));
  const custoNormal = Math.min(custoDuelo, maximoDuelo(status.nivel));
  const custoDurao = Math.max(1, 4 - Number(tem("c151") && sessao.hpAtual <= derived.hp / 2));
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

  const acaoPostura = tem("c134") ? "livre" : "movimento";
  const usaAcao = (s, tipo, id) => gastaAcao(s, derived, tipo, { id });
  const motivoAcao = (tipo, id) => bloqueioDeAcao(sessao, derived, tipo, { id });
  const registrarEvento = (tipo, id, aplicar) => onSessao((s) => {
    const acao = usaAcao(s, tipo, id);
    return acao.erro ? s : aplicar(acao.sessao);
  });

  const mudarPostura = (id) => {
    const novaAtivacao = id === "ecl_cmb_c133" ? globalThis.crypto.randomUUID() : null;
    onSessao((atual) => {
      const anterior = combateCombatente(atual);
      const desligando = anterior.posturas?.includes(id);
      const proximas = proximasPosturas(anterior, derived, id);
      const opcoes = limitarReforcoPostura(reforcos[id], reforcosDePostura(id, derived.habilidades, status.faixas));
      const adicional = custoReforcoPostura(opcoes);
      if (!proximas || (!desligando && (status.incapacitado || saldoPP(atual) < 1 + adicional
        || preparoDe(atual, preparo) < adicional || (tem("c134") && anterior.trocouPostura)))) return atual;
      const acao = desligando ? { sessao: atual } : usaAcao(atual, acaoPostura, "ecl-cmb-postura");
      if (acao.erro) return atual;
      const entrada = desligando ? atual : alteraPreparo(acao.sessao, -1, preparo);
      const paga = desligando ? entrada : definePreparo(entrada, preparoDe(entrada, preparo) - adicional, preparo);
      const aplicados = Object.fromEntries(proximas.map((p) => [p, p === id ? opcoes : anterior.reforcos?.[p] ?? {}]));
      return mudaEstado(paga, { posturas: proximas, reforcos: aplicados,
        ...(!proximas.includes("ecl_cmb_c133") ? { devastacao: null, devastacaoAtivacao: null }
          : novaAtivacao && !desligando ? { devastacaoAtivacao: novaAtivacao } : {}),
        trocouPostura: anterior.trocouPostura || !desligando });
    });
  };

  const iniciarDuelo = () => onSessao((atual) => {
    if (!alvo.trim() || saldoPE(atual) < custoNormal || combateCombatente(atual).duelo) return atual;
    return mudaEstado(gastaPe(atual, custoNormal), { duelo: { alvo: alvo.trim(), pe: custoNormal } });
  });

  const rolarAtaqueDeAlvo = (usada, alvoDoAtaque, { nome, penalidade = 0, infusao = false, investindo = false, etapa = null, danoExtra = [] } = {}) => {
    const efeitos = efeitosContraAlvoCombatente(estado, derived, alvoDoAtaque, {
      vulneravel: adversarioCombatente(alvoDoAtaque) === adversarioCombatente(alvoAtual) && vulneravel,
      investida: investindo, construto,
    });
    efeitos.grupos.push(...danoExtra);
    const evento = pedidoAcerto(usada);
    const bonus = bonusAcertoSituacionalCombatente(usada.acertoCombatente, efeitos.parcelas);
    const pedido = { ...evento, tipoTeste: "ataque", rotulo: nome ?? evento.rotulo,
      ...(alvoDoAtaque ? { detalhe: "Alvo: " + alvoDoAtaque } : {}),
      bonus: evento.bonus + bonus + penalidade };
    if (!prepararRolagem(pedido, { sessao, derived }).ok) return null;
    const r = rolar(pedido);
    if (r && alvoDoAtaque) onSessao((s) => {
      const proximo = registrarAtaqueDeAlvoCombatente(combateCombatente(s), derived, alvoDoAtaque, r.id, efeitos, { infusao, arma: chaveArma(usada), etapa });
      return mudaEstado(s, typeof r.sucesso === "boolean"
        ? confirmarAtaqueDeAlvoCombatente(proximo, derived, r.id, r.sucesso)
        : proximo);
    });
    return r;
  };
  const confirmarAtaque = (acertou) => onSessao((s) => mudaEstado(s,
    confirmarAtaqueDeAlvoCombatente(combateCombatente(s), derived, ataqueDeAlvo.id, acertou)));

  const atacar = (duasArmas = false) => {
    if (!arma || ataquePendente || status.incapacitado || motivoAcao("comum") || (duasArmas && !dupla)) return;
    if (concentrado && (!podeConcentrar || !alvoAtual)) return;
    const custo = (duasArmas ? dupla.custo : 0) + Number(concentrado) + (imbuir ? 2 : 0);
    if (saldoPE(sessao) < custo) return;
    if (imbuir && (!tem("c192") || !alvoAtual || !ataqueCorpo || saldoPE(sessao) < 2 || estado.ataqueAmaldicoado)) return;
    if (!prepararRolagem(pedidoAcerto(arma), { sessao, derived }).ok) return;
    registrarEvento("comum", null, (s) => {
      const atual = combateCombatente(s);
      const proximo = registrarAcaoAtacar(atual, alvoAtual, {
        duasArmas, penalidade: duasArmas && dupla.penalidade, concentrado,
        armaId: chaveArma(arma), secundariaId: duasArmas ? sec.id : null,
      });
      if (saldoPE(s) < custo || (imbuir && atual.ataqueAmaldicoado)) return s;
      const paga = custo ? gastaPe(s, custo) : s;
      return mudaEstado(paga, imbuir ? { ...proximo, ataqueAmaldicoado: { fase: "infundido", alvo: alvoAtual, alvoId: alvoId || null } } : proximo);
    });
    rolarAtaqueDeAlvo(arma, alvoAtual, {
      penalidade: duasArmas && dupla.penalidade && !estado.ambidestria ? -2 : 0,
      infusao: imbuir, investindo: investida || estado.arte === "investida", etapa: "principal",
      danoExtra: concentrado ? [{ nome: "Ataque Concentrado", dados: 2, faces: 8, multiplica: false, momento: "depois" }] : [],
    });
    setImbuir(false);
    setInvestida(false);
    setConcentrado(false);
    setDilacerar(false);
  };

  const ataqueAdicional = (fonte) => {
    const usada = fonte.secundaria ? armas.find((a) => chaveArma(a) === estado.secundariaId)
      : fonte.basico ? armas.find((a) => a.id === "basico") : armaDaAcao;
    if (!usada || ataquePendente || saldoPE(sessao) < fonte.custo || status.incapacitado
      || !prepararRolagem(pedidoAcerto(usada), { sessao, derived }).ok) return;
    onSessao((s) => {
      const proximo = registrarAtaqueAdicional(combateCombatente(s), fonte.id, derived);
      return !proximo || saldoPE(s) < fonte.custo ? s : mudaEstado(gastaPe(s, fonte.custo), proximo);
    });
    const destruiu = fonte.id === "ambidestria" && tem("c080");
    rolarAtaqueDeAlvo(usada, estado.alvoAtacar, { nome: fonte.nome, etapa: fonte.id,
      danoExtra: destruiu ? [{ nome: "Destruição Dupla", dados: 1, faces: 8, multiplica: false, momento: "depois" }] : [],
    });
    setDilacerar(false);
  };

  const danoContraAlvo = (comFurtivo) => {
    if (!armaDoDano || !alvoAtual || !danoLiberado || (comFurtivo && !furtivo)) return;
    const usaDilacerar = dilacerar && podeDilacerar && ataqueAtual?.etapa === "ambidestria";
    if (usaDilacerar && saldoPE(sessao) < 1) return;
    const evento = pedidoDano(armaDoDano, critico ? "critico" : "normal");
    const efeitos = ataqueAtual ?? efeitosContraAlvoCombatente(estado, derived, alvoAtual, { vulneravel });
    const marcaMultiplica = marca && tem("c159") && !!estado.mirou
      && ["distancia", "arremesso"].includes(armaDoDano.categoria);
    const dadosDaMarca = marcaMultiplica ? { ...marca, multiplica: true } : marca;
    const detalhe = [alvoAtual, efeitos.ignoraRD > 0 ? "Ignora " + efeitos.ignoraRD + " de RD" : null]
      .filter(Boolean).join(" · ");
    const sequencia = usaDilacerar ? { nome: "Sequência Dilaceradora", dados: 2, faces: 8, multiplica: false, momento: "depois" } : null;
    const rolagem = rolar({ ...evento, detalhe,
      grupos: [...(evento.grupos ?? []), ...efeitos.grupos, ...[dadosDaMarca, comFurtivo ? furtivo : null, sequencia].filter(Boolean)] });
    if (!rolagem || !(comFurtivo || ataqueAtual || usaDilacerar)) return;
    onSessao((s) => {
      const atual = combateCombatente(s);
      if (ataqueAtual && (atual.ataqueDeAlvo?.id !== ataqueAtual.id || atual.ataqueDeAlvo.danoId)) return s;
      if (comFurtivo && !grupoAtaqueFurtivo(atual, derived, { humanoide, imune, alvo: alvoAtual })) return s;
      return mudaEstado(usaDilacerar ? gastaPe(s, 1) : s, {
        ...(ataqueAtual ? { ataqueDeAlvo: { ...atual.ataqueDeAlvo, danoId: rolagem.id } } : {}),
        ...(comFurtivo ? { ataqueFurtivo: true,
          ...(atual.assassinar?.alvo === alvoAtual ? { assassinar: null } : {}) } : {}),
      });
    });
  };

  return (
    <section className="afty-card mb-3 space-y-3 p-3" aria-label="Combatente unificado">
      <h3 className="m-0 text-sm font-semibold">Combatente</h3>
      {tem("c007") && <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">Preparo {preparoDe(sessao, preparo)} / {preparo}</span>
        {preparoTempDe(sessao) > 0 && <span className="text-xs">+{preparoTempDe(sessao)} temporários</span>}
        <button className="afty-botao" type="button" onClick={() => registrarEvento("comum", null, (s) => alteraPreparo(s, 2, preparo))}
          disabled={preparoDe(sessao, preparo) >= preparo || !!motivoAcao("comum")}>Analisar campo · +2 PP</button>
        <button className="afty-botao" type="button" onClick={() => onSessao((s) => alteraPreparo(s, 1, preparo))}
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

      {emCombate && sessao.rodada === 1 && (tem("c064") || tem("c184")) && !estado.primeiroNaIniciativa && <button
        type="button" className="afty-botao" onClick={() => onSessao((s) => registraPrimeiroNaIniciativa(s, derived))}>
        Confirmar primeiro na iniciativa
      </button>}
      {emCombate && tem("c052") && <button type="button" className="afty-botao"
        disabled={estado.arremessoPerfurante || estado.atacou || saldoPE(sessao) < 1}
        onClick={() => onSessao((s) => {
          const atual = combateCombatente(s);
          return atual.arremessoPerfurante || atual.atacou || saldoPE(s) < 1 ? s
            : mudaEstado(gastaPe(s, 1), { arremessoPerfurante: true });
        })}>Arremessos Potentes · Ignora 5 RD · 1 PE</button>}
      {emCombate && !!(posturas.length || ativas.length) && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Posturas de Combatente">
          {[...new Map([...posturas, ...ativas.map((id) => COMBATENTE_ECL_POR_ID[id]).filter(Boolean)]
            .map((p) => [p.id, p])).values()].map((p) => {
            const ativa = ativas.includes(p.id);
            const limites = reforcosDePostura(p.id, derived.habilidades, status.faixas);
            const valores = limitarReforcoPostura(reforcos[p.id], limites);
            const custo = custoReforcoPostura(valores);
            return <div key={p.id} className="flex flex-wrap items-center gap-1">
              <button className="afty-botao" type="button" aria-pressed={ativa} title={p.descricao}
                disabled={!ativa && (status.incapacitado || saldoPP(sessao) < 1 + custo
                  || preparoDe(sessao, preparo) < custo || !proximasPosturas(estado, derived, p.id)
                  || (tem("c134") && estado.trocouPostura) || !!motivoAcao(acaoPostura, "ecl-cmb-postura"))}
                onClick={() => mudarPostura(p.id)}>
                {p.nome}{ativa ? " · ativa" : " · " + (1 + custo) + " PP"}
              </button>
              {!ativa && Object.entries(limites).filter(([, teto]) => teto > 0).map(([faixa, teto]) =>
                <label key={faixa} className="flex items-center gap-1 text-xs">
                  Reforço {faixa === "extra" ? "" : faixa}
                  <select className="afty-input" value={valores[faixa]}
                    onChange={(e) => setReforcos((r) => ({ ...r, [p.id]: { ...r[p.id], [faixa]: Number(e.target.value) } }))}>
                    {Array.from({ length: teto + 1 }, (_, i) => <option key={i} value={i}>+{i}</option>)}
                  </select>
                </label>)}
            </div>;
          })}
          {ativas.includes("ecl_cmb_c039") && <button type="button" className="afty-botao"
            disabled={estado.moveu} onClick={() => editaEstado({ moveu: true })}>Registrar deslocamento</button>}
        </div>
      )}

      {emCombate && (status.nivel >= 2 || tem("c018") || tem("c026") || tem("c033")) && <div className="space-y-2">
        {armas.length > 1 && <label className="flex items-center gap-2 text-sm">Arma
          <select className="afty-input" value={chaveArma(arma) ?? ""} onChange={(e) => setArmaId(e.target.value)}>
            {armas.map((a) => <option key={chaveArma(a)} value={chaveArma(a)}>{a.nome}</option>)}
          </select>
        </label>}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">Alvo
            <input className="afty-input" value={alvo} onChange={(e) => { setAlvo(e.target.value); setAlvoId(""); setVulneravel(false); }} maxLength={120} />
          </label>
          {onOperacaoAlvo && alvosCombate.length > 0 && <label className="flex items-center gap-2 text-sm">Alvo no Encontro
            <select className="afty-input" value={alvoId} onChange={(e) => {
              const vinculado = alvosCombate.find((a) => a.id === e.target.value);
              setAlvoId(vinculado?.id ?? "");
              setAlvo(vinculado?.nome ?? "");
              setVulneravel(false);
            }}>
              <option value="">Escolha um alvo</option>
              {alvosCombate.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>}
          {tem("c013") && alvoAtual && <label className="flex items-center gap-1 text-sm"
            title="Caído, desprevenido, flanqueado ou indefeso">
            <input type="checkbox" checked={vulneravel} onChange={(e) => setVulneravel(e.target.checked)} />Alvo vulnerável
          </label>}
          {ativas.includes("ecl_cmb_c039") && <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={investida} onChange={(e) => setInvestida(e.target.checked)} />Investida
          </label>}
          {ativas.includes("ecl_cmb_c039") && (investida || estado.arte === "investida") && <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={construto} onChange={(e) => setConstruto(e.target.checked)} />Objeto ou construto
          </label>}
          {tem("c192") && ataqueCorpo && alvoAtual && !estado.ataqueAmaldicoado && <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={imbuir} disabled={saldoPE(sessao) < 2} onChange={(e) => setImbuir(e.target.checked)} />
            Infundir Ataque Amaldiçoado · 2 PE
          </label>}
          <button type="button" className="afty-botao" disabled={!arma || ataquePendente || status.incapacitado || !!motivoAcao("comum")
            || (imbuir && (!ataqueCorpo || !alvoAtual || saldoPE(sessao) < 2))}
            onClick={() => atacar()}>Ação Atacar</button>
          {(tem("c033") || tem("c116")) && prim && <label className="flex items-center gap-2 text-sm">Arma secundária
            <select className="afty-input" value={sec?.id ?? ""} onChange={(e) => setSecundaria(e.target.value)}>
              <option value="">Escolher arma</option>
              {corpoAEmpunhar.filter((a) => modoDuasArmasCombatente(derived, prim, a)).map((a) =>
                <option key={a.id} value={a.id}>{armas.find((x) => chaveArma(x) === a.id)?.nome ?? a.id}</option>)}
            </select>
          </label>}
          {dupla && <button type="button" className="afty-botao" disabled={ataquePendente || !!motivoAcao("comum")
            || saldoPE(sessao) < dupla.custo + Number(concentrado) + (imbuir ? 2 : 0)} onClick={() => atacar(true)}>
            {dupla.esgrima ? "Atacar com Esgrima de Duas Lâminas" : "Atacar com Ambidestria"}
            {dupla.custo ? " · 1 PE" : ""}
          </button>}
          {podeConcentrar && alvoAtual && <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={concentrado} onChange={(e) => setConcentrado(e.target.checked)} />
            Ataque Concentrado · +2d8 · 1 PE
          </label>}
          {ataquesAdicionaisCombatente(estado, derived).map((f) =>
            <button key={f.id} type="button" className="afty-botao" disabled={ataquePendente || saldoPE(sessao) < f.custo}
              onClick={() => ataqueAdicional(f)}>{f.nome}{f.custo > 0 ? " · " + f.custo + " PE" : ""}</button>)}
          {tem("c107") && <button type="button" className="afty-botao"
            disabled={!arma || !ataqueCorpo || !alvoAtual || ataquePendente || estado.oportunismo || saldoPE(sessao) < 2 || status.incapacitado
              || !!motivoAcao("reacao", "ecl-cmb-oportunismo")}
            title="Reação. Confirme que um aliado causou dano ao inimigo adjacente."
            onClick={() => {
              registrarEvento("reacao", "ecl-cmb-oportunismo", (s) => combateCombatente(s).oportunismo || saldoPE(s) < 2 ? s
                : mudaEstado(gastaPe(s, 2), { oportunismo: true,
                  duelo: combateCombatente(s).duelo?.alvo === alvoAtual ? combateCombatente(s).duelo : null }));
              rolarAtaqueDeAlvo(arma, alvoAtual, { nome: "Oportunismo" });
            }}>Oportunismo · 2 PE</button>}
          {(tem("c159") || tem("c186")) && <button type="button" className="afty-botao"
            disabled={!alvoAtual} onClick={() => editaEstado({ mirou: alvoAtual })}>Confirmar Mirar</button>}
        </div>
        {tem("c004") && <div className="flex flex-wrap items-center gap-2">
          {estado.duelo ? <>
            <span className="text-sm">Duelo · {estado.duelo.alvo}</span>
            <button type="button" className="afty-botao" onClick={() => editaEstado({ duelo: null })}>Encerrar Duelo</button>
          </> : <>
            <label className="flex items-center gap-2 text-sm">PE
              <select className="afty-input" value={custoNormal} onChange={(e) => setCustoDuelo(Number(e.target.value))}>
                {Array.from({ length: maximoDuelo(status.nivel) - 1 }, (_, i) => i + 2)
                  .map((valor) => <option key={valor} value={valor}>{valor}</option>)}
              </select>
            </label>
            <button type="button" className="afty-botao" disabled={!alvo.trim() || saldoPE(sessao) < custoNormal}
              onClick={iniciarDuelo}>Iniciar Duelo</button>
          </>}
        </div>}
        {ataqueDeAlvo && !ataqueDeAlvo.confirmado && <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{ataqueDeAlvo.nome}</span>
          <button type="button" className="afty-botao" onClick={() => confirmarAtaque(true)}>Confirmar acerto</button>
          <button type="button" className="afty-botao" onClick={() => confirmarAtaque(false)}>Registrar erro</button>
        </div>}
        {ataqueAtual?.acertou && !marca && <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="afty-botao" disabled={!armaDoDano || !danoLiberado} onClick={() => danoContraAlvo(false)}>
            Dano contra o alvo{ataqueAtual.ignoraRD > 0 ? " · ignora " + ataqueAtual.ignoraRD + " RD" : ""}
          </button>
        </div>}
        {podeDilacerar && ataqueAtual?.etapa === "ambidestria" && danoLiberado && <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={dilacerar} disabled={saldoPE(sessao) < 1} onChange={(e) => setDilacerar(e.target.checked)} />
          Sequência Dilaceradora · +2d8 · 1 PE
        </label>}
        {(alvoAtual && (ataqueAtual?.acertou || marca)) && <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" checked={critico} onChange={(e) => setCritico(e.target.checked)} />Dano crítico
        </label>}
        {estado.devastacao?.alvo === adversarioCombatente(alvoAtual) && ativas.includes("ecl_cmb_c133")
          && <output className="text-sm">Devastação · {estado.devastacao.acertos} {estado.devastacao.acertos === 1 ? "acerto" : "acertos"}</output>}
        {estado.distracoes && Object.hasOwn(estado.distracoes, adversarioCombatente(alvoAtual))
          && <output className="text-sm">Distração Letal · Defesa do alvo −{estado.distracoes[adversarioCombatente(alvoAtual)]}</output>}
        {tem("c026") && <div className="flex flex-wrap items-center gap-2">
          {estado.marca && <span className="text-sm">Marca da Presa · {estado.marca.alvo} · {estado.marca.pe}d4</span>}
          <label className="flex items-center gap-2 text-sm">PE da marca
            <select className="afty-input" value={custoMarca} onChange={(e) => setPeMarca(Number(e.target.value))}>
              {Array.from({ length: limiteMarca }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
            </select>
          </label>
          <button type="button" className="afty-botao" disabled={!alvoAtual || saldoPE(sessao) < custoMarca
            || !!motivoAcao(tem("c186") || tem("c188") ? "livre" : "movimento", "ecl-cmb-marca")}
            onClick={() => registrarEvento(tem("c186") || tem("c188") ? "livre" : "movimento", "ecl-cmb-marca",
              (s) => saldoPE(s) < custoMarca ? s
                : mudaEstado(gastaPe(s, custoMarca), { marca: { alvo: alvoAtual, pe: custoMarca } }))}>
            Marcar presa · {custoMarca} PE
          </button>
          {estado.marca && <button type="button" className="afty-botao"
            onClick={() => editaEstado({ marca: null })}>Encerrar marca</button>}
          {marca && <button type="button" className="afty-botao" disabled={!armaDoDano || !danoLiberado}
            onClick={() => danoContraAlvo(false)}>Dano contra a presa · +{marca.dados}d4</button>}
        </div>}
        {tem("c018") && <div className="flex flex-wrap items-center gap-2">
          {tem("c067") && <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={humanoide} onChange={(e) => setHumanoide(e.target.checked)} />Humanoide
          </label>}
          <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={imune} onChange={(e) => setImune(e.target.checked)} />Imune a críticos
          </label>
          {tem("c154") && <label className="flex items-center gap-1 text-sm">
            <input type="checkbox" checked={ignorarImunidade} onChange={(e) => setIgnorarImunidade(e.target.checked)} />
            Ignorar imunidade · +2 PE
          </label>}
          {tem("c065") && <button type="button" className="afty-botao"
            disabled={!alvoAtual || saldoPE(sessao) < custoAssassinar || estado.assassinar?.alvo === alvoAtual || !!motivoAcao("movimento")}
            onClick={() => registrarEvento("movimento", null, (s) => saldoPE(s) < custoAssassinar ? s : mudaEstado(gastaPe(s, custoAssassinar), {
              assassinar: { alvo: alvoAtual, expira: s.rodada + 1, ignoraImunidade: custoAssassinar > 4 },
            }))}>Assassinar · {custoAssassinar} PE</button>}
          <button type="button" className="afty-botao" disabled={!armaDoDano || !alvoAtual || !furtivo || !danoLiberado}
            title="Confirme o acerto e a condição de Ataque Furtivo."
            onClick={() => danoContraAlvo(true)}>Dano furtivo{furtivo ? " · +" + furtivo.dados + "d" + furtivo.faces : ""}</button>
        </div>}
        {tem("c137") && <button type="button" className="afty-botao" disabled={estado.movimentoEscaramuca}
          onClick={() => editaEstado({ movimentoEscaramuca: true, moveu: true })}>Confirmar deslocamento · 6 m</button>}
        {tem("c157") && ativas.includes("ecl_cmb_c115") && <button type="button" className="afty-botao"
          disabled={estado.pirouette || !!motivoAcao("movimento")}
          onClick={() => registrarEvento("movimento", null, (s) => mudaEstado(s, { pirouette: true }))}>Pirouette · ação de movimento</button>}
        <PainelGuerreiroAmaldicoado derived={derived} sessao={sessao} onSessao={onSessao} rolar={rolar} arma={arma}
          onOperacaoAlvo={onOperacaoAlvo} nomeOrigem={nomeOrigem} />
      </div>}
      {emCombate && tem("c005") && <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm">Dano restante
          <input type="number" min="1" className="afty-input" value={danoRestante}
            onChange={(e) => setDanoRestante(e.target.value)} />
        </label>
        <button type="button" className="afty-botao" disabled={Number(danoRestante) <= 0 || saldoPE(sessao) < custoDurao}
          onClick={() => {
            onSessao((s) => saldoPE(s) < custoDurao ? s
              : aplicaDano(gastaPe(s, custoDurao), Math.floor(Number(danoRestante) / 2), derived));
            setDanoRestante("");
          }}>Durão · {custoDurao} PE</button>
        {ativas.includes("ecl_cmb_c130") && <button type="button" className="afty-botao"
          disabled={estado.reagiuLua || !(Number(danoRestante) > 0) || !!motivoAcao("reacao", "ecl-cmb-lua")}
          title="Consome sua reação antes de reduções fracionárias."
          onClick={() => {
            setDanoRestante(String(Math.max(0, Number(danoRestante) - 10)));
            registrarEvento("reacao", "ecl-cmb-lua", (s) => mudaEstado(s, { reagiuLua: true }));
          }}>Reagir com Postura da Lua · −10</button>}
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
          <button className="afty-botao" type="button" disabled={!localArmadilha.trim() || saldoPE(sessao) < 3
            || (emCombate && !!motivoAcao("completa"))}
            title={"Ação completa. Área de 3 m de lado. Investigação CD " + status.cds?.sabedoria}
            onClick={() => {
              const local = localArmadilha.trim();
              const nome = armadilhas.find((p) => p.id === armadilhaId)?.nome ?? "Armadilha comum";
              const chave = globalThis.crypto.randomUUID();
              onSessao((s) => {
                if (saldoPE(s) < 3) return s;
                const acao = emCombate ? usaAcao(s, "completa") : { sessao: s };
                return acao.erro ? s : mudaEstado(gastaPe(acao.sessao, 3), {
                  armadilhas: [...(combateCombatente(s).armadilhas ?? []), { chave, local, nome }],
                });
              });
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

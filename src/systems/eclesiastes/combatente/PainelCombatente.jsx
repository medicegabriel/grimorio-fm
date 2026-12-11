import { useState } from "react";
import { alteraPreparo, aplicaDano, emCombateNaSessao, gastaPe, peTempTotal, preparoDe, preparoTempDe } from "../../afty/ficha/ficha-sessao";
import { pedidoAcerto, pedidoDano } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { saldoParaUso, usandoEmMesa } from "../../afty/ficha/ficha-modo-mesa";
import { NumeroComFontes } from "../../afty/ui/fontes";
import { sinalDe } from "../../afty/ui/formato";
import { COMBATENTE_ECL_POR_ID } from "./catalogo";
import {
  ARTES_COMBATENTE, MANTER_CASTIGO_PP, combateCombatente, entradaDaPostura, maximoDuelo, posturasDisponiveis,
  proximasPosturas, temPoderCombatente,
} from "./combate";

const CASTIGO_DE_FERRO = "ecl_cmb_c040";

export default function PainelCombatente({ derived, sessao, onSessao, rolar }) {
  const [alvo, setAlvo] = useState("");
  const [custoDuelo, setCustoDuelo] = useState(2);
  const [danoRestante, setDanoRestante] = useState("");
  const [armaId, setArmaId] = useState("");
  const [localArmadilha, setLocalArmadilha] = useState("");
  const [armadilhaId, setArmadilhaId] = useState("");
  const status = derived.habilidades?.combatenteEcl;
  if (!status) return null;
  const estado = combateCombatente(sessao);
  const emCombate = emCombateNaSessao(sessao);
  const tem = (ref) => temPoderCombatente(derived, ref);
  const preparo = derived.pontosPreparo;
  const saldoPP = (s) => preparoDe(s, preparo) + preparoTempDe(s);
  const saldoPE = (s) => saldoParaUso(s, s.peAtual + peTempTotal(s));
  const posturas = posturasDisponiveis(derived);
  const ativas = estado.posturas ?? [];
  const armas = derived.dano?.entradas ?? [];
  const arma = armas.find((a) => a.id === armaId) ?? armas[0];
  const mudaEstado = (atual, campos) => ({ ...atual, combatenteEcl: { ...combateCombatente(atual), ...campos } });
  const editaEstado = (campos) => onSessao((atual) => mudaEstado(atual, campos));
  const custoNormal = Math.min(custoDuelo, maximoDuelo(status.nivel));
  // Determinação Inabalável tira 2 PE de Durão com metade dos PV ou menos (revisão de 09/12/2026).
  const custoDurao = Math.max(1, 4 - 2 * Number(tem("c151") && sessao.hpAtual <= derived.hp / 2));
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

  const mudarPostura = (id) => onSessao((atual) => {
    const anterior = combateCombatente(atual);
    const desligando = anterior.posturas?.includes(id);
    const proximas = proximasPosturas(anterior, derived, id);
    const entrada = entradaDaPostura(derived, id);
    if (!proximas || (!desligando && (saldoPP(atual) < entrada || (tem("c134") && anterior.trocouPostura)))) return atual;
    const paga = desligando || !entrada ? atual : alteraPreparo(atual, -entrada, preparo);
    return mudaEstado(paga, { posturas: proximas, trocouPostura: anterior.trocouPostura || !desligando });
  });

  // Castigo de Ferro: a retaliação encerra a postura, a menos que pague 1 PP para mantê-la.
  const retaliarComCastigo = (manter) => onSessao((atual) => {
    const anterior = combateCombatente(atual);
    if (!anterior.posturas?.includes(CASTIGO_DE_FERRO)) return atual;
    if (manter) return saldoPP(atual) < MANTER_CASTIGO_PP ? atual : alteraPreparo(atual, -MANTER_CASTIGO_PP, preparo);
    return mudaEstado(atual, { posturas: anterior.posturas.filter((id) => id !== CASTIGO_DE_FERRO) });
  });

  const iniciarDuelo = () => onSessao((atual) => {
    if (!alvo.trim() || saldoPE(atual) < custoNormal || combateCombatente(atual).duelo) return atual;
    return mudaEstado(gastaPe(atual, custoNormal), { duelo: { alvo: alvo.trim(), pe: custoNormal } });
  });

  const rolarAtaque = (nome, duelo = false) => {
    if (!arma) return;
    const evento = pedidoAcerto(arma);
    rolar({ ...evento, rotulo: nome, bonus: evento.bonus + (duelo ? arma.bonusDueloEcl ?? 0 : 0) });
  };

  const rolarDanoDuelo = () => {
    if (!arma || !estado.duelo) return;
    const evento = pedidoDano(arma, "normal");
    const grupo = { nome: "Duelo", dados: 0, faces: 0, fixo: estado.duelo.pe };
    rolar({ ...evento, rotulo: `Duelo · ${estado.duelo.alvo}`, grupos: [...(evento.grupos ?? []), grupo] });
  };

  return (
    <section className="afty-card mb-3 space-y-3 p-3" aria-label="Combatente unificado">
      <h3 className="m-0 text-sm font-semibold">Combatente</h3>
      {tem("c007") && <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm">Preparo {preparoDe(sessao, preparo)} / {preparo}</span>
        {preparoTempDe(sessao) > 0 && <span className="text-xs">+{preparoTempDe(sessao)} temporários</span>}
        <button className="afty-botao" type="button" onClick={() => onSessao((s) => alteraPreparo(s, 2, preparo))}
          disabled={preparoDe(sessao, preparo) >= preparo}>Analisar campo · +2 PP</button>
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

      {emCombate && !!(posturas.length || ativas.length) && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Posturas de Combatente">
          {[...new Map([...posturas, ...ativas.map((id) => COMBATENTE_ECL_POR_ID[id]).filter(Boolean)]
            .map((p) => [p.id, p])).values()].map((p) => {
            const ativa = ativas.includes(p.id);
            const entrada = entradaDaPostura(derived, p.id);
            return <button key={p.id} className="afty-botao" type="button" aria-pressed={ativa} title={p.descricao}
              disabled={!ativa && (status.incapacitado || saldoPP(sessao) < entrada || !proximasPosturas(estado, derived, p.id)
                || (tem("c134") && estado.trocouPostura))}
              onClick={() => mudarPostura(p.id)}>{p.nome}{ativa ? " · ativa" : ` · ${entrada} PP`}</button>;
          })}
          {ativas.includes(CASTIGO_DE_FERRO) && <>
            <button type="button" className="afty-botao" onClick={() => retaliarComCastigo(false)}>Retaliar e Encerrar</button>
            <button type="button" className="afty-botao" disabled={saldoPP(sessao) < MANTER_CASTIGO_PP}
              onClick={() => retaliarComCastigo(true)}>Retaliar e Manter · {MANTER_CASTIGO_PP} PP</button>
          </>}
          {ativas.includes("ecl_cmb_c039") && <button type="button" className="afty-botao"
            disabled={estado.moveu} onClick={() => editaEstado({ moveu: true })}>Registrar deslocamento</button>}
        </div>
      )}

      {emCombate && (tem("c004") || tem("ataque_extra")) && <div className="space-y-2">
        {armas.length > 1 && <label className="flex items-center gap-2 text-sm">Arma
          <select className="afty-input" value={arma?.id ?? ""} onChange={(e) => setArmaId(e.target.value)}>
            {armas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
          </select>
        </label>}
        {tem("c004") && <div className="flex flex-wrap items-center gap-2">
          {estado.duelo ? <>
            <span className="text-sm">Duelo · {estado.duelo.alvo}</span>
            {arma ? <NumeroComFontes valor="Acerto" className="afty-botao"
              partes={[...arma.partesAcerto, ...(arma.partesAcertoDuelo ?? [])]}
              total={[sinalDe(arma.acerto + (arma.bonusDueloEcl ?? 0)),
                ...arma.acertoDados.map((d) => `${d.qtd}d${d.faces}`)].join(" + ")}
              onRolar={() => rolarAtaque(`Duelo · ${estado.duelo.alvo}`, true)} />
              : <button type="button" className="afty-botao" disabled>Acerto</button>}
            <button type="button" className="afty-botao" disabled={!arma} onClick={rolarDanoDuelo}>Dano</button>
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
            <button type="button" className="afty-botao" disabled={!alvo.trim() || saldoPE(sessao) < custoNormal}
              onClick={iniciarDuelo}>Iniciar Duelo</button>
          </>}
        </div>}
        {tem("ataque_extra") && <div className="flex flex-wrap gap-2">
          <button type="button" className="afty-botao" disabled={(!usandoEmMesa(sessao) && !!estado.ataqueExtra) || !arma || saldoPE(sessao) < 2}
            onClick={() => {
              onSessao((s) => (!usandoEmMesa(s) && combateCombatente(s).ataqueExtra) || saldoPE(s) < 2 ? s
                : mudaEstado(gastaPe(s, 2), { ...(!usandoEmMesa(s) ? { ataqueExtra: true } : {}), atacou: true }));
              rolarAtaque("Ataque Extra");
            }}>Ataque Extra · 2 PE</button>
          {estado.ataqueExtra && <button type="button" className="afty-botao"
            onClick={() => editaEstado({ ataqueExtra: false })}>Nova ação Atacar</button>}
        </div>}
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

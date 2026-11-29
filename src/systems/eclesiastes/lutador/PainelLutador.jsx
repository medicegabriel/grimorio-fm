import { useState } from "react";
import { aplicaPeTemporario, emCombateNaSessao, gastaPe, peTempTotal, registraRolagem } from "../../afty/ficha/ficha-sessao";
import { bloqueioDeAcao, gastaAcao } from "../../afty/ficha/ficha-acoes";
import { saldoParaUso, usandoEmMesa } from "../../afty/ficha/ficha-modo-mesa";
import { rolarDano } from "../../afty/ficha/ficha-rolagem";
import { marcaErroDaArma } from "../../afty/afty-propriedades-armas";
import { pedidoAcerto, pedidoAcertoDeFeitico, pedidoDano } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { habilidadeLutadorEcl, ID_LUTADOR_ECL } from "./catalogo";
import { ATAQUES_ADICIONAIS } from "./operacoes";
import {
  COMBINACOES_LUTADOR, FONTES_CD_MAHOU, acertosDefensivos, bonusCdMahou, combinacoesDaFicha, contagemContra,
  iniciarCombinacao, lerCombateLutador, limiteCombinacoes, podeUsarRitmoIninterrupto, podeUsarSequenciaPerfeita,
  pvTemporarioLutador, resultadoDaCombinacao,
} from "./combate";

const tem = (derived, chave) => derived.habilidades?.efetivas?.includes(ID_LUTADOR_ECL + chave)
  && !derived.habilidades.inacessiveis?.includes(ID_LUTADOR_ECL + chave);

const saldo = (sessao) => saldoParaUso(sessao, Number(sessao.peAtual ?? 0) + peTempTotal(sessao));

export default function PainelLutador({ derived, sessao, onSessao, rolar, poderId }) {
  const [alvo, setAlvo] = useState("");
  const [gastoDanca, setGastoDanca] = useState(2);
  const [fontesCd, setFontesCd] = useState([]);
  const [mahou, setMahou] = useState("mahou_jutsu");
  const [feiticoPalma, setFeiticoPalma] = useState("");
  const [armaCombinacao, setArmaCombinacao] = useState("basico");
  const estado = lerCombateLutador(sessao);
  const emMesa = usandoEmMesa(sessao);
  const mostra = (id) => poderId === id;
  const sequenciaDefensiva = mostra("sequencia_defensiva") && tem(derived, "sequencia_defensiva");
  const aprimoraCombinacao = ["ritmo_ininterrupto", "sequencia_perfeita"].includes(poderId);
  const combinacoes = combinacoesDaFicha(derived).filter((id) => aprimoraCombinacao || mostra(id));
  const ataquesExtras = ATAQUES_ADICIONAIS.filter(([id]) => mostra(id) && tem(derived, id));
  const limite = limiteCombinacoes(derived);
  const alvoAtual = alvo.trim();
  const rodada = sessao.rodada ?? 0;
  const emCombate = emCombateNaSessao(sessao);
  const golpe = derived.dano?.entradas?.find((linha) => linha.id === "basico");
  const linhasCombinacao = (derived.dano?.entradas ?? []).filter((linha) => linha.id === "basico" || linha.maoArmada);
  const golpeCombinacao = linhasCombinacao.find((linha) => linha.id === armaCombinacao) ?? golpe;
  const nivel = derived.habilidades?.lutadorEcl?.nivel ?? 0;
  const gingado = derived.habilidades?.lutadorEcl?.gingado ?? 0;
  const maxDanca = 2 + [6, 11, 16].filter((marco) => nivel >= marco).length;
  const custoDanca = Math.min(gastoDanca, maxDanca);
  const golesMax = mostra("felicidade_engarrafada") && tem(derived, "felicidade_engarrafada") ? 5 + 2 * derived.habilidades.efetivas.filter((id) => {
    const poder = habilidadeLutadorEcl(id);
    return id !== ID_LUTADOR_ECL + "felicidade_engarrafada" && poder?.distincao === "bebado";
  }).length : 0;
  const goles = Math.max(0, golesMax - (estado.golesGastos ?? 0));
  const fontesMahou = FONTES_CD_MAHOU.includes(poderId)
    ? FONTES_CD_MAHOU.filter((chave) => tem(derived, chave)) : [];
  const confluencia = mostra("confluencia_marcial") && tem(derived, "confluencia_marcial");
  const logicaAlcoolica = mostra("logica_alcoolica") && tem(derived, "logica_alcoolica");
  const confiancaDosRingues = mostra("confianca_dos_ringues") && tem(derived, "confianca_dos_ringues");
  const feiticosPalma = (derived.feiticos?.lista ?? []).filter((f) => f.acertoFeitico && !f.bloqueado);
  const palma = feiticosPalma.find((f) => f.id === feiticoPalma) ?? feiticosPalma[0];
  const acertoPalma = derived.habilidades?.lutadorEcl?.acertoPalma ?? 0;
  const bloqueioMovimento = bloqueioDeAcao(sessao, derived, "movimento");
  const bloqueioAquecimento = bloqueioDeAcao(sessao, derived, "completa");
  if (!nivel && !derived.habilidades?.efetivas?.some((id) => id.startsWith(ID_LUTADOR_ECL))) return null;

  const atualizar = (muda) => onSessao((atual) => {
    const proximo = muda(lerCombateLutador(atual));
    return proximo ? { ...atual, lutadorEcl: proximo } : atual;
  });
  const pagar = (custo, muda) => onSessao((atual) => {
    if (saldo(atual) < custo) return atual;
    const proximo = muda(lerCombateLutador(atual));
    return proximo ? { ...gastaPe(atual, custo), lutadorEcl: proximo } : atual;
  });
  const iniciarAtaque = (chave, linha = golpe) => {
    if (!linha) return;
    const evento = { ...pedidoAcerto(linha), rotulo: habilidadeLutadorEcl(ID_LUTADOR_ECL + chave).nome };
    rolar(evento);
  };
  const confirmarCombinacao = (acertou) => onSessao((atual) => {
    const s = lerCombateLutador(atual);
    if (!s.pendente) return atual;
    const registrada = golpeCombinacao ? marcaErroDaArma(atual, golpeCombinacao, !acertou) : atual;
    return { ...registrada, lutadorEcl: resultadoDaCombinacao(s, derived, acertou) };
  });
  const ataqueExtra = (chave, custo) => {
    if (!golpe || saldo(sessao) < custo || (!emMesa && estado.passos?.includes(chave))) return;
    pagar(custo, (s) => !emMesa && s.passos?.includes(chave) ? null : {
      ...s, ...(!emMesa ? { passos: [...(s.passos ?? []), chave] } : {}), manteveFuria: true,
    });
    iniciarAtaque(chave);
  };
  const aquecer = () => onSessao((atual) => {
    const s = lerCombateLutador(atual);
    if (s.aquecimento || (!usandoEmMesa(atual) && atual.rodada > 1) || !emCombateNaSessao(atual)) return atual;
    const acao = gastaAcao(atual, derived, "completa");
    if (acao.erro) return atual;
    return {
      ...acao.sessao,
      lutadorEcl: { ...s, aquecimento: true },
      pvTempFontes: pvTemporarioLutador(atual.pvTempFontes, "Aquecimento", 20),
    };
  });
  const rolarLogica = () => {
    const r = rolarDano({ rotulo: "Lógica Alcoólica", dados: 1, faces: 6 });
    onSessao((atual) => {
      const s = lerCombateLutador(atual);
      return s.logicaAlcoolica || !emCombateNaSessao(atual) ? atual
        : registraRolagem({ ...atual, lutadorEcl: { ...s, logicaAlcoolica: r.total } }, r);
    });
  };
  const beber = () => onSessao((atual) => {
    const s = lerCombateLutador(atual);
    const usados = s.golesGastos ?? 0;
    const pe = atual.peTempFontes?.["Felicidade Engarrafada"] ?? 0;
    if (usados >= golesMax || pe >= 5) return atual;
    const acao = gastaAcao(atual, derived, "movimento");
    if (acao.erro) return atual;
    return aplicaPeTemporario({ ...acao.sessao, lutadorEcl: { ...s, golesGastos: usados + 1 } },
      [{ nome: "Felicidade Engarrafada", valor: pe + 1 }]);
  });
  const registrarErro = () => onSessao((atual) => {
    const s = lerCombateLutador(atual);
    const ganho = s.ringuesGanho ?? 0;
    const pe = atual.peTempFontes?.["Confiança dos Ringues"] ?? 0;
    if (!emCombateNaSessao(atual) || ganho >= 8) return atual;
    return aplicaPeTemporario({ ...atual, lutadorEcl: { ...s, ringuesGanho: ganho + 2 } },
      [{ nome: "Confiança dos Ringues", valor: pe + 2 }]);
  });
  return (
    <div className="space-y-2">
      {golpe && emCombate && ataquesExtras.length > 0 && <div className="flex flex-wrap gap-2">
        {!emMesa && (estado.passos ?? []).some((chave) => chave !== "lutador_superior" && mostra(chave)) && (
          <button className="afty-botao" type="button"
            onClick={() => atualizar((s) => ({ ...s, passos: s.passos?.filter((chave) => chave === "lutador_superior") }))}>
            Nova ação Atacar
          </button>
        )}
        {ataquesExtras.map(([id, custo]) => {
          const poder = habilidadeLutadorEcl(ID_LUTADOR_ECL + id);
          return <button key={id} className="afty-botao" type="button" title={poder.descricao}
            disabled={(!emMesa && estado.passos?.includes(id)) || saldo(sessao) < custo} onClick={() => ataqueExtra(id, custo)}>
            {poder.nome} · {custo} PE
          </button>;
        })}
      </div>}
      {emCombate && mostra("potencia_superior") && tem(derived, "potencia_superior") && (
        <button className="afty-botao" type="button"
          onClick={() => rolar({
            tipo: "dano", rotulo: "Potência Superior",
            grupos: [{ dados: 2, faces: 6, fixo: derived.mods.forca, tipoDano: "im" }],
          })}>Potência Superior · Derrubar com sucesso</button>
      )}
      {(golesMax > 0 || (emCombate && (logicaAlcoolica || confiancaDosRingues))) && (
        <div className="flex flex-wrap items-center gap-2">
          {golesMax > 0 && <>
            <button className="afty-botao" type="button" title={bloqueioMovimento || undefined}
              disabled={!!bloqueioMovimento || !goles || (sessao.peTempFontes?.["Felicidade Engarrafada"] ?? 0) >= 5}
              onClick={beber}>Felicidade Engarrafada · {goles}/{golesMax}</button>
            {goles !== golesMax && !emCombate && <button className="afty-botao" type="button"
              onClick={() => atualizar((s) => ({ ...s, golesGastos: 0 }))}>Registrar Amanhecer</button>}
          </>}
          {emCombate && logicaAlcoolica && (
            <button className="afty-botao" type="button" disabled={!!estado.logicaAlcoolica} onClick={rolarLogica}>
              {estado.logicaAlcoolica ? `Lógica Alcoólica · ${estado.logicaAlcoolica}` : "Rolar Lógica Alcoólica"}
            </button>
          )}
          {emCombate && confiancaDosRingues && (
            <button className="afty-botao" type="button" disabled={estado.ringuesGanho >= 8}
              onClick={registrarErro}>Confiança dos Ringues · {estado.ringuesGanho ?? 0}/8 PE</button>
          )}
        </div>
      )}
      {emCombate && ((mostra("aquecimento") && tem(derived, "aquecimento")) || (mostra("danca_marcial") && tem(derived, "danca_marcial"))) && (
        <div className="flex flex-wrap items-center gap-2">
          {mostra("aquecimento") && tem(derived, "aquecimento") && (emMesa && estado.aquecimento
            ? <button className="afty-botao" type="button" onClick={() => onSessao((s) => {
              const fontes = { ...s.pvTempFontes };
              delete fontes.Aquecimento;
              return { ...s, pvTempFontes: fontes, lutadorEcl: { ...lerCombateLutador(s), aquecimento: false } };
            })}>Encerrar Aquecimento</button>
            : <button className="afty-botao" type="button" title={bloqueioAquecimento || undefined}
              disabled={!!bloqueioAquecimento || estado.aquecimento || (!emMesa && rodada > 1)} onClick={aquecer}>Aquecimento</button>)}
          {mostra("danca_marcial") && tem(derived, "danca_marcial") && (estado.danca > 0
            ? <button className="afty-botao" type="button" onClick={() => atualizar((s) => ({ ...s, danca: 0 }))}>Encerrar Dança Marcial</button>
            : <>
              <span className="inline-flex items-center gap-2" role="group" aria-label="PE da Dança Marcial">
                {maxDanca > 2 && <button type="button" className="afty-passo disabled:opacity-40" aria-label="Diminuir PE da Dança Marcial"
                  disabled={custoDanca <= 2} onClick={() => setGastoDanca(custoDanca - 1)}>−</button>}
                <span className="afty-valor" data-afty-tom="custo" aria-live="polite">{custoDanca} PE</span>
                {maxDanca > 2 && <button type="button" className="afty-passo disabled:opacity-40" aria-label="Aumentar PE da Dança Marcial"
                  disabled={custoDanca >= maxDanca} onClick={() => setGastoDanca(custoDanca + 1)}>+</button>}
              </span>
              <button className="afty-botao" type="button" title={bloqueioMovimento || undefined}
                disabled={!!bloqueioMovimento || saldo(sessao) < custoDanca}
                onClick={() => onSessao((atual) => {
                  const s = lerCombateLutador(atual);
                  if (s.danca || saldo(atual) < custoDanca) return atual;
                  const acao = gastaAcao(atual, derived, "movimento");
                  if (acao.erro) return atual;
                  return { ...gastaPe(acao.sessao, custoDanca), lutadorEcl: { ...s, danca: custoDanca } };
                })}>Dança Marcial</button>
            </>)}
        </div>
      )}
      {mostra("danca_marcial") && gingado > 0 && estado.danca > 0 && (
        <output className="text-xs text-slate-400" title="Gingado Elusivo · 2 PE">Defesa e Reflexos +{gingado}</output>
      )}
      {emCombate && (fontesMahou.length > 0 || confluencia) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {fontesMahou.length > 0 && <output>CD de Mahou Jutsu +{bonusCdMahou(derived, fontesCd)}</output>}
          {fontesMahou.map((chave) => (
            <label key={chave} className="flex min-h-9 items-center gap-2">
              <input type="checkbox" checked={fontesCd.includes(chave)} onChange={(e) => {
                const marcada = e.target.checked;
                setFontesCd((atual) => marcada ? [...atual, chave] : atual.filter((id) => id !== chave));
              }} />
              {habilidadeLutadorEcl(ID_LUTADOR_ECL + chave).nome}
            </label>
          ))}
          {fontesCd.includes("palma_mistica") && acertoPalma > 0 && palma && <>
            <label className="afty-rotulo">Feitiço de Palma Mística
              <select className="afty-campo" value={palma.id} onChange={(e) => setFeiticoPalma(e.target.value)}>
                {feiticosPalma.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
              </select>
            </label>
            <button type="button" className="afty-botao" title="Uma mão livre e alvo em alcance corpo a corpo"
              onClick={() => {
                const pedido = pedidoAcertoDeFeitico(palma);
                rolar({ ...pedido, bonus: pedido.bonus + acertoPalma });
              }}>Rolar Acerto +{acertoPalma}</button>
          </>}
          {confluencia && <>
            <label className="afty-rotulo">Poder de conjuração
              <select className="afty-campo" value={mahou} onChange={(e) => setMahou(e.target.value)}>
                <option value="mahou_jutsu">Mahou-jutsu</option><option value="punho_dos_feiticos">Punho dos Feitiços</option>
              </select>
            </label>
            <button type="button" className="afty-botao" disabled={(!emMesa && estado.mahouRodada === rodada) || saldo(sessao) < 1}
              title={habilidadeLutadorEcl(ID_LUTADOR_ECL + mahou)?.descricao}
              onClick={() => {
                pagar(1, (s) => emMesa ? s : s.mahouRodada === rodada ? null : { ...s, mahouRodada: rodada });
                if (mahou === "punho_dos_feiticos") iniciarAtaque(mahou);
              }}>Registrar uso · 1 PE adicional</button>
          </>}
        </div>
      )}
      {(!!combinacoes.length || sequenciaDefensiva) && emCombate && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm">Alvo
              <input className="afty-input" value={alvo} onChange={(e) => setAlvo(e.target.value)} maxLength={120} />
            </label>
            {!!combinacoes.length && <output className="text-sm">{contagemContra(estado, alvoAtual, limite)} / {limite}</output>}
            {!!combinacoes.length && linhasCombinacao.length > 1 && <label className="afty-rotulo">Ataque da Combinação
              <select className="afty-campo" value={golpeCombinacao?.id} onChange={(e) => setArmaCombinacao(e.target.value)}>
                {linhasCombinacao.map((linha) => <option key={linha.id} value={linha.id}>{linha.nome}</option>)}
              </select>
            </label>}
            {sequenciaDefensiva && <>
              <button type="button" className="afty-botao" disabled={!alvoAtual || acertosDefensivos(estado, alvoAtual) >= 2}
                onClick={() => atualizar((s) => ({ ...s, defensiva: { ...s.defensiva, [alvoAtual]: Math.min(2, acertosDefensivos(s, alvoAtual) + 1) } }))}>
                Registrar acerto desarmado · Sequência Defensiva
              </button>
              {Object.hasOwn(derived.habilidades?.lutadorEcl?.defesasPorAlvo ?? {}, alvoAtual) && <output className="afty-rotulo">
                Defesa contra {alvoAtual} {derived.habilidades.lutadorEcl.defesasPorAlvo[alvoAtual]}
              </output>}
              {acertosDefensivos(estado, alvoAtual) === 2 && !estado.defensivaMovimento && <button type="button" className="afty-botao"
                title={`Primeiro 1,5 m sem reação de ${alvoAtual}`}
                onClick={() => atualizar((s) => ({ ...s, defensivaMovimento: true }))}>Registrar movimento de 1,5 m</button>}
            </>}
          </div>
          <div className="flex flex-wrap gap-2">
            {combinacoes.map((chave) => {
              const poder = habilidadeLutadorEcl(ID_LUTADOR_ECL + chave);
              const custo = COMBINACOES_LUTADOR[chave];
              return <button key={chave} className="afty-botao" type="button" title={poder.descricao}
                disabled={!golpeCombinacao || !alvoAtual || !!estado.pendente || (!emMesa && estado.usadas?.includes(chave)) || saldo(sessao) < custo}
                onClick={() => {
                  pagar(custo, (s) => iniciarCombinacao(s, derived, chave, alvoAtual, { emMesa }));
                  iniciarAtaque(chave, golpeCombinacao);
                }}>{poder.nome} · {custo} PE</button>;
            })}
          </div>
          {estado.pendente && <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">{estado.pendente.alvo} · Contagem antes do ataque {estado.pendente.antes}</span>
            <button className="afty-botao" type="button" onClick={() => confirmarCombinacao(true)}>Acertou</button>
            <button className="afty-botao" type="button" onClick={() => confirmarCombinacao(false)}>Errou</button>
            {(!aprimoraCombinacao || mostra("ritmo_ininterrupto")) && podeUsarRitmoIninterrupto(estado, derived) && (
              <button className="afty-botao" type="button" disabled={saldo(sessao) < 2}
                onClick={() => pagar(2, (s) => podeUsarRitmoIninterrupto(s, derived) ? resultadoDaCombinacao(s, derived, false, "ritmo") : null)}>
                Errou com Ritmo Ininterrupto · 2 PE
              </button>
            )}
            {(!aprimoraCombinacao || mostra("sequencia_perfeita")) && podeUsarSequenciaPerfeita(estado, derived) && (
              <button className="afty-botao" type="button" disabled={saldo(sessao) < 2}
                onClick={() => pagar(2, (s) => podeUsarSequenciaPerfeita(s, derived) ? resultadoDaCombinacao(s, derived, true, "sequencia") : null)}>
                Acertou com Sequência Perfeita · 2 PE
              </button>
            )}
          </div>}
          {estado.ultimaCombinacao?.dano > 0 && golpeCombinacao && (
            <button type="button" className="afty-botao" onClick={() => {
              const pedido = pedidoDano(golpeCombinacao, "normal");
              rolar({ ...pedido, combinacaoLutador: true, grupos: [...pedido.grupos, {
                nome: "Boca do Estômago", dados: 0, faces: 0, fixo: estado.ultimaCombinacao.dano,
                tipoDano: golpeCombinacao.tipoDano ?? "im", multiplica: false, momento: "durante",
              }] });
            }}>Rolar Dano da Combinação +{estado.ultimaCombinacao.dano}</button>
          )}
          {estado.ultimaCombinacao?.penalidade > 0 && (
            <output className="text-sm">Acerto e Dano do Alvo −{estado.ultimaCombinacao.penalidade}</output>
          )}
          {estado.ultimaCombinacao?.dadosImpacto > 0 && (
            <output className="text-sm">Impacto +{estado.ultimaCombinacao.dadosImpacto}d6</output>
          )}
        </div>
      )}
    </div>
  );
}

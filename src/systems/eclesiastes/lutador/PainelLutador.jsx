import { useState } from "react";
import { aplicaCura, aplicaPeTemporario, emCombateNaSessao, gastaPe, peTempTotal, registraRolagem } from "../../afty/ficha/ficha-sessao";
import { rolarDano } from "../../afty/ficha/ficha-rolagem";
import { pedidoAcerto, pedidoAcertoDeFeitico } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { habilidadeLutadorEcl, ID_LUTADOR_ECL } from "./catalogo";
import PassivasLutador from "./PassivasLutador";
import {
  COMBINACOES_LUTADOR, FONTES_CD_MAHOU, acertosDefensivos, bonusCdMahou, combinacoesDaFicha, contagemContra, custoMaximoFuria,
  encerrarFuriaLutador, iniciarCombinacao, lerCombateLutador, limiteCombinacoes,
  podeUsarRitmoIninterrupto, podeUsarSequenciaPerfeita, pvAlmaDeBronze, pvTemporarioLutador, resultadoDaCombinacao,
} from "./combate";

const tem = (derived, chave) => derived.habilidades?.efetivas?.includes(ID_LUTADOR_ECL + chave)
  && !derived.habilidades.inacessiveis?.includes(ID_LUTADOR_ECL + chave);

const saldo = (sessao) => Number(sessao.peAtual ?? 0) + peTempTotal(sessao);

export default function PainelLutador({ derived, sessao, onSessao, rolar }) {
  const [alvo, setAlvo] = useState("");
  const [gastoFuria, setGastoFuria] = useState(2);
  const [gastoDanca, setGastoDanca] = useState(2);
  const [bronzeNaCena, setBronzeNaCena] = useState(false);
  const [fontesCd, setFontesCd] = useState([]);
  const [mahou, setMahou] = useState("mahou_jutsu");
  const [feiticoPalma, setFeiticoPalma] = useState("");
  const [armaCombinacao, setArmaCombinacao] = useState("basico");
  const estado = lerCombateLutador(sessao);
  const combinacoes = combinacoesDaFicha(derived);
  const maxFuria = custoMaximoFuria(derived);
  const limite = limiteCombinacoes(derived);
  const alvoAtual = alvo.trim();
  const rodada = sessao.rodada ?? 0;
  const emCombate = emCombateNaSessao(sessao);
  const golpe = derived.dano?.entradas?.find((linha) => linha.id === "basico");
  const linhasCombinacao = (derived.dano?.entradas ?? []).filter((linha) => linha.id === "basico" || linha.maoArmada);
  const golpeCombinacao = linhasCombinacao.find((linha) => linha.id === armaCombinacao) ?? golpe;
  const nivel = derived.habilidades?.lutadorEcl?.nivel ?? 0;
  const { rdContraFeitico = 0, trMedo = 0, gingado = 0 } = derived.habilidades?.lutadorEcl ?? {};
  const maxDanca = 2 + [6, 11, 16].filter((marco) => nivel >= marco).length;
  const bronzePersistente = tem(derived, "furia_implacavel") && bronzeNaCena;
  const custoFuria = Math.min(gastoFuria, maxFuria);
  const custoTotalFuria = custoFuria + (bronzePersistente ? 2 : 0);
  const golesMax = tem(derived, "felicidade_engarrafada") ? 5 + 2 * derived.habilidades.efetivas.filter((id) => {
    const poder = habilidadeLutadorEcl(id);
    return id !== ID_LUTADOR_ECL + "felicidade_engarrafada" && poder?.distincao === "bebado";
  }).length : 0;
  const goles = Math.max(0, golesMax - (estado.golesGastos ?? 0));
  const fontesMahou = FONTES_CD_MAHOU.filter((chave) => tem(derived, chave));
  const feiticosPalma = (derived.feiticos?.lista ?? []).filter((f) => f.acertoFeitico && !f.bloqueado);
  const palma = feiticosPalma.find((f) => f.id === feiticoPalma) ?? feiticosPalma[0];
  const acertoPalma = derived.habilidades?.lutadorEcl?.acertoPalma ?? 0;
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
  const ataqueExtra = (chave, custo) => {
    if (!golpe || saldo(sessao) < custo || estado.passos?.includes(chave)) return;
    pagar(custo, (s) => s.passos?.includes(chave) ? null : {
      ...s, passos: [...(s.passos ?? []), chave], manteveFuria: true,
    });
    iniciarAtaque(chave);
  };
  const aquecer = () => onSessao((atual) => {
    const s = lerCombateLutador(atual);
    if (s.aquecimento || atual.rodada > 1 || !emCombateNaSessao(atual)) return atual;
    return {
      ...atual,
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
    return aplicaPeTemporario({ ...atual, lutadorEcl: { ...s, golesGastos: usados + 1 } },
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
    <section className="afty-card mb-3 space-y-2 p-3" aria-label="Lutador">
      <h3 className="m-0 text-sm font-semibold">Lutador</h3>
      {golpe && emCombate && <div className="flex flex-wrap gap-2">
        {(estado.passos ?? []).some((chave) => chave !== "lutador_superior") && (
          <button className="afty-botao" type="button"
            onClick={() => atualizar((s) => ({ ...s, passos: s.passos?.filter((chave) => chave === "lutador_superior") }))}>
            Nova ação Atacar
          </button>
        )}
        {[["golpe_relampago", 1], ["ataque_extra", 2], ["lutador_superior", 2]].filter(([id]) => tem(derived, id)).map(([id, custo]) => {
          const poder = habilidadeLutadorEcl(ID_LUTADOR_ECL + id);
          return <button key={id} className="afty-botao" type="button" title={poder.descricao}
            disabled={estado.passos?.includes(id) || saldo(sessao) < custo} onClick={() => ataqueExtra(id, custo)}>
            {poder.nome} · {custo} PE
          </button>;
        })}
      </div>}
      {emCombate && tem(derived, "potencia_superior") && (
        <button className="afty-botao" type="button"
          onClick={() => rolar({
            tipo: "dano", rotulo: "Potência Superior",
            grupos: [{ dados: 2, faces: 6, fixo: derived.mods.forca, tipoDano: "im" }],
          })}>Potência Superior · Derrubar com sucesso</button>
      )}
      {maxFuria > 0 && emCombate && (
        <div className="flex flex-wrap items-center gap-2">
          {estado.furia > 0 ? <>
            <span className="text-sm">Fúria +{Math.min(estado.furia, maxFuria)}</span>
            <button className="afty-botao" type="button" disabled={estado.manteveFuria}
              onClick={() => atualizar((s) => ({ ...s, manteveFuria: true }))}>Registrar ataque ou efeito hostil</button>
            {tem(derived, "furia_raivosa") && !tem(derived, "furia_fria") && (
              <button className="afty-botao" type="button" disabled={estado.manteveFuria || saldo(sessao) < 1}
                onClick={() => pagar(1, (s) => s.manteveFuria ? null : { ...s, manteveFuria: true })}>Fúria Raivosa · 1 PE</button>
            )}
            <button className="afty-botao" type="button" onClick={() => onSessao(encerrarFuriaLutador)}>Encerrar Fúria</button>
            {tem(derived, "furia_indomavel") && !estado.furiaIndomavel && (
              <button className="afty-botao" type="button" disabled={sessao.hpAtual > derived.hp / 2 || saldo(sessao) < 3 || sessao.vital?.estado === "morto"}
                onClick={() => onSessao((atual) => {
                  const s = lerCombateLutador(atual);
                  if (!s.furia || s.furiaIndomavel || atual.hpAtual > derived.hp / 2
                    || saldo(atual) < 3 || atual.vital?.estado === "morto") return atual;
                  const paga = gastaPe(atual, 3);
                  return aplicaCura({ ...paga, lutadorEcl: { ...s, furiaIndomavel: true } }, 25, derived.hp);
                })}>Fúria Indomável · 3 PE</button>
            )}
          </> : <>
            <label className="flex items-center gap-2 text-sm">PE da Fúria
              <select className="afty-input" value={Math.min(gastoFuria, maxFuria)} onChange={(e) => setGastoFuria(Number(e.target.value))}>
                {Array.from({ length: maxFuria - 1 }, (_, i) => i + 2).map((custo) => <option key={custo} value={custo}>{custo}</option>)}
              </select>
            </label>
            {tem(derived, "furia_implacavel") && (
              <label className="flex min-h-9 items-center gap-2 text-sm">
                <input type="checkbox" checked={bronzeNaCena} onChange={(e) => setBronzeNaCena(e.target.checked)} />
                Fúria Implacável · +2 PE
              </label>
            )}
            <button className="afty-botao" type="button" disabled={saldo(sessao) < custoTotalFuria}
              onClick={() => {
                onSessao((atual) => {
                  const s = lerCombateLutador(atual);
                  if (s.furia || saldo(atual) < custoTotalFuria) return atual;
                  const paga = gastaPe(atual, custoTotalFuria);
                  const pv = tem(derived, "alma_de_bronze")
                    ? pvAlmaDeBronze(nivel, derived.mods.constituicao) : 0;
                  return { ...paga, lutadorEcl: { ...s, furia: custoFuria, bronzeNaCena: bronzePersistente },
                    ...(pv ? { pvTempFontes: pvTemporarioLutador(paga.pvTempFontes, "Alma de Bronze", pv) } : {}) };
                });
              }}>Entrar em Fúria</button>
          </>}
        </div>
      )}
      {(golesMax > 0 || (emCombate && (tem(derived, "logica_alcoolica") || tem(derived, "confianca_dos_ringues")))) && (
        <div className="flex flex-wrap items-center gap-2">
          {golesMax > 0 && <>
            <button className="afty-botao" type="button" disabled={!goles || (sessao.peTempFontes?.["Felicidade Engarrafada"] ?? 0) >= 5}
              onClick={beber}>Felicidade Engarrafada · {goles}/{golesMax}</button>
            {goles !== golesMax && !emCombate && <button className="afty-botao" type="button"
              onClick={() => atualizar((s) => ({ ...s, golesGastos: 0 }))}>Registrar Amanhecer</button>}
          </>}
          {emCombate && tem(derived, "logica_alcoolica") && (
            <button className="afty-botao" type="button" disabled={!!estado.logicaAlcoolica} onClick={rolarLogica}>
              {estado.logicaAlcoolica ? `Lógica Alcoólica · ${estado.logicaAlcoolica}` : "Rolar Lógica Alcoólica"}
            </button>
          )}
          {emCombate && tem(derived, "confianca_dos_ringues") && (
            <button className="afty-botao" type="button" disabled={estado.ringuesGanho >= 8}
              onClick={registrarErro}>Confiança dos Ringues · {estado.ringuesGanho ?? 0}/8 PE</button>
          )}
        </div>
      )}
      {emCombate && (tem(derived, "aquecimento") || tem(derived, "danca_marcial")) && (
        <div className="flex flex-wrap items-center gap-2">
          {tem(derived, "aquecimento") && <button className="afty-botao" type="button"
            disabled={estado.aquecimento || rodada > 1} onClick={aquecer}>Aquecimento</button>}
          {tem(derived, "danca_marcial") && (estado.danca > 0
            ? <button className="afty-botao" type="button" onClick={() => atualizar((s) => ({ ...s, danca: 0 }))}>Encerrar Dança Marcial</button>
            : <>
              <label className="flex items-center gap-2 text-sm">PE da Dança Marcial
                <select className="afty-input" value={Math.min(gastoDanca, maxDanca)} onChange={(e) => setGastoDanca(Number(e.target.value))}>
                  {Array.from({ length: maxDanca - 1 }, (_, i) => i + 2).map((custo) => <option key={custo} value={custo}>{custo}</option>)}
                </select>
              </label>
              <button className="afty-botao" type="button" disabled={saldo(sessao) < Math.min(gastoDanca, maxDanca)}
                onClick={() => {
                  const custo = Math.min(gastoDanca, maxDanca);
                  pagar(custo, (s) => s.danca ? null : { ...s, danca: custo });
                }}>Dança Marcial</button>
            </>)}
        </div>
      )}
      {(rdContraFeitico > 0 || trMedo > 0 || (gingado > 0 && estado.danca > 0)) && (
        <div className="flex flex-wrap gap-2 text-xs text-slate-400">
          {rdContraFeitico > 0 && <span title="Superstição">RD específica contra Feitiço +{rdContraFeitico}</span>}
          {trMedo > 0 && <span title="Convencido">TR contra medo +{trMedo}</span>}
          {gingado > 0 && estado.danca > 0 && <span title="Gingado Elusivo · 2 PE">Defesa e Reflexos +{gingado}</span>}
        </div>
      )}
      {emCombate && fontesMahou.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <output>CD de Mahou Jutsu +{bonusCdMahou(derived, fontesCd)}</output>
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
          {tem(derived, "confluencia_marcial") && <>
            <label className="afty-rotulo">Poder de conjuração
              <select className="afty-campo" value={mahou} onChange={(e) => setMahou(e.target.value)}>
                <option value="mahou_jutsu">Mahou-jutsu</option><option value="punho_dos_feiticos">Punho dos Feitiços</option>
              </select>
            </label>
            <button type="button" className="afty-botao" disabled={estado.mahouRodada === rodada || saldo(sessao) < 1}
              title={habilidadeLutadorEcl(ID_LUTADOR_ECL + mahou)?.descricao}
              onClick={() => {
                pagar(1, (s) => s.mahouRodada === rodada ? null : { ...s, mahouRodada: rodada });
                if (mahou === "punho_dos_feiticos") iniciarAtaque(mahou);
              }}>Registrar uso · 1 PE adicional</button>
          </>}
        </div>
      )}
      {(!!combinacoes.length || tem(derived, "sequencia_defensiva")) && emCombate && (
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
            {tem(derived, "sequencia_defensiva") && <>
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
                disabled={!golpeCombinacao || !alvoAtual || !!estado.pendente || estado.usadas?.includes(chave) || saldo(sessao) < custo}
                onClick={() => {
                  pagar(custo, (s) => iniciarCombinacao(s, derived, chave, alvoAtual));
                  iniciarAtaque(chave, golpeCombinacao);
                }}>{poder.nome} · {custo} PE</button>;
            })}
          </div>
          {estado.pendente && <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">{estado.pendente.alvo} · Contagem antes do ataque {estado.pendente.antes}</span>
            <button className="afty-botao" type="button" onClick={() => atualizar((s) => resultadoDaCombinacao(s, derived, true))}>Acertou</button>
            <button className="afty-botao" type="button" onClick={() => atualizar((s) => resultadoDaCombinacao(s, derived, false))}>Errou</button>
            {podeUsarRitmoIninterrupto(estado, derived) && (
              <button className="afty-botao" type="button" disabled={saldo(sessao) < 2}
                onClick={() => pagar(2, (s) => podeUsarRitmoIninterrupto(s, derived) ? resultadoDaCombinacao(s, derived, false, "ritmo") : null)}>
                Errou com Ritmo Ininterrupto · 2 PE
              </button>
            )}
            {podeUsarSequenciaPerfeita(estado, derived) && (
              <button className="afty-botao" type="button" disabled={saldo(sessao) < 2}
                onClick={() => pagar(2, (s) => podeUsarSequenciaPerfeita(s, derived) ? resultadoDaCombinacao(s, derived, true, "sequencia") : null)}>
                Acertou com Sequência Perfeita · 2 PE
              </button>
            )}
          </div>}
          {estado.ultimaCombinacao?.dano > 0 && <output className="text-sm">Dano +{estado.ultimaCombinacao.dano}</output>}
          {estado.ultimaCombinacao?.penalidade > 0 && (
            <output className="text-sm">Acerto e Dano do Alvo −{estado.ultimaCombinacao.penalidade}</output>
          )}
          {estado.ultimaCombinacao?.dadosImpacto > 0 && (
            <output className="text-sm">Impacto +{estado.ultimaCombinacao.dadosImpacto}d6</output>
          )}
        </div>
      )}
      <PassivasLutador derived={derived} sessao={sessao} onSessao={onSessao} rolar={rolar} />
    </section>
  );
}

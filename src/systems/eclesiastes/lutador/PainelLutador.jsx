import { useState } from "react";
import { emCombateNaSessao, gastaPe, peTempTotal } from "../../afty/ficha/ficha-sessao";
import { pedidoAcerto } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { habilidadeLutadorEcl, ID_LUTADOR_ECL } from "./catalogo";
import {
  COMBINACOES_LUTADOR, combinacoesDaFicha, contagemContra, custoMaximoFuria,
  encerrarFuriaLutador, iniciarCombinacao, lerCombateLutador, limiteCombinacoes,
  pvTemporarioLutador, resultadoDaCombinacao,
} from "./combate";

const tem = (derived, chave) => derived.habilidades?.efetivas?.includes(ID_LUTADOR_ECL + chave)
  && !derived.habilidades.inacessiveis?.includes(ID_LUTADOR_ECL + chave);

const saldo = (sessao) => Number(sessao.peAtual ?? 0) + peTempTotal(sessao);

export default function PainelLutador({ derived, sessao, onSessao, rolar }) {
  const [alvo, setAlvo] = useState("");
  const [gastoFuria, setGastoFuria] = useState(2);
  const [gastoDanca, setGastoDanca] = useState(2);
  const estado = lerCombateLutador(sessao);
  const combinacoes = combinacoesDaFicha(derived);
  const maxFuria = custoMaximoFuria(derived);
  const limite = limiteCombinacoes(derived);
  const alvoAtual = alvo.trim();
  const rodada = sessao.rodada ?? 0;
  const emCombate = emCombateNaSessao(sessao);
  const golpe = derived.dano?.entradas?.find((linha) => linha.id === "basico");
  const nivel = derived.habilidades?.lutadorEcl?.nivel ?? 0;
  const { bc = 0, rdContraFeitico = 0, trMedo = 0, gingado = 0 } = derived.habilidades?.lutadorEcl ?? {};
  const maxDanca = 2 + [6, 11, 16].filter((marco) => nivel >= marco).length;
  if (!nivel && !combinacoes.length && !maxFuria) return null;

  const atualizar = (muda) => onSessao((atual) => {
    const proximo = muda(lerCombateLutador(atual));
    return proximo ? { ...atual, lutadorEcl: proximo } : atual;
  });
  const pagar = (custo, muda) => onSessao((atual) => {
    if (saldo(atual) < custo) return atual;
    const proximo = muda(lerCombateLutador(atual));
    return proximo ? { ...gastaPe(atual, custo), lutadorEcl: proximo } : atual;
  });
  const iniciarAtaque = (chave) => {
    if (!golpe) return;
    const evento = { ...pedidoAcerto(golpe), rotulo: habilidadeLutadorEcl(ID_LUTADOR_ECL + chave).nome };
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
    const pv = nivel + Math.max(0, Math.min(bc, Math.floor((derived.attrEff.constituicao - 10) / 2)));
    return {
      ...atual,
      lutadorEcl: { ...s, aquecimento: true },
      pvTempFontes: pvTemporarioLutador(atual.pvTempFontes, "Aquecimento", pv),
    };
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
      {maxFuria > 0 && emCombate && (
        <div className="flex flex-wrap items-center gap-2">
          {estado.furia > 0 ? <>
            <span className="text-sm">Fúria +{estado.furia}</span>
            <button className="afty-botao" type="button" disabled={estado.manteveFuria}
              onClick={() => atualizar((s) => ({ ...s, manteveFuria: true }))}>Registrar ataque ou efeito hostil</button>
            {tem(derived, "furia_raivosa") && !tem(derived, "furia_fria") && (
              <button className="afty-botao" type="button" disabled={estado.manteveFuria || saldo(sessao) < 1}
                onClick={() => pagar(1, (s) => s.manteveFuria ? null : { ...s, manteveFuria: true })}>Fúria Raivosa · 1 PE</button>
            )}
            <button className="afty-botao" type="button" onClick={() => onSessao(encerrarFuriaLutador)}>Encerrar Fúria</button>
          </> : <>
            <label className="flex items-center gap-2 text-sm">PE da Fúria
              <select className="afty-input" value={Math.min(gastoFuria, maxFuria)} onChange={(e) => setGastoFuria(Number(e.target.value))}>
                {Array.from({ length: maxFuria - 1 }, (_, i) => i + 2).map((custo) => <option key={custo} value={custo}>{custo}</option>)}
              </select>
            </label>
            <button className="afty-botao" type="button" disabled={saldo(sessao) < Math.min(gastoFuria, maxFuria)}
              onClick={() => {
                const custo = Math.min(gastoFuria, maxFuria);
                onSessao((atual) => {
                  const s = lerCombateLutador(atual);
                  if (s.furia || saldo(atual) < custo) return atual;
                  const paga = gastaPe(atual, custo);
                  const pv = tem(derived, "alma_de_bronze")
                    ? nivel + Math.max(0, Math.min(Math.floor(nivel / 2), Math.floor((derived.attrEff.forca - 10) / 2))) : 0;
                  return { ...paga, lutadorEcl: { ...s, furia: custo },
                    ...(pv ? { pvTempFontes: pvTemporarioLutador(paga.pvTempFontes, "Alma de Bronze", pv) } : {}) };
                });
              }}>Entrar em Fúria</button>
          </>}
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
      {!!combinacoes.length && emCombate && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm">Alvo da Combinação
              <input className="afty-input" value={alvo} onChange={(e) => setAlvo(e.target.value)} maxLength={120} />
            </label>
            <output className="text-sm">{contagemContra(estado, alvoAtual, limite)} / {limite}</output>
          </div>
          <div className="flex flex-wrap gap-2">
            {combinacoes.map((chave) => {
              const poder = habilidadeLutadorEcl(ID_LUTADOR_ECL + chave);
              const custo = COMBINACOES_LUTADOR[chave];
              return <button key={chave} className="afty-botao" type="button" title={poder.descricao}
                disabled={!golpe || !alvoAtual || !!estado.pendente || estado.usadas?.includes(chave) || saldo(sessao) < custo}
                onClick={() => {
                  pagar(custo, (s) => iniciarCombinacao(s, derived, chave, alvoAtual));
                  iniciarAtaque(chave);
                }}>{poder.nome} · {custo} PE</button>;
            })}
          </div>
          {estado.pendente && <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm">{estado.pendente.alvo} · Contagem antes do ataque {estado.pendente.antes}</span>
            <button className="afty-botao" type="button" onClick={() => atualizar((s) => resultadoDaCombinacao(s, derived, true))}>Acertou</button>
            <button className="afty-botao" type="button" onClick={() => atualizar((s) => resultadoDaCombinacao(s, derived, false))}>Errou</button>
          </div>}
        </div>
      )}
    </section>
  );
}

import { AlertTriangle, Flame, Star } from "lucide-react";
import { bloqueioDeAcao, gastaAcao } from "../../afty/ficha/ficha-acoes";
import { saldoParaUso, usandoEmMesa } from "../../afty/ficha/ficha-modo-mesa";
import { aplicaCura, emCombateNaSessao, gastaPe, peTempTotal, proximaRodada } from "../../afty/ficha/ficha-sessao";
import { ID_LUTADOR_ECL } from "./catalogo";
import {
  bonusDanoFuria, custoMaximoFuria, encerrarFuriaLutador, FURIA_LUTADOR_CHAVE,
  lerCombateLutador, pvAlmaDeBronze, pvTemporarioLutador, registrarGatilhoFuria,
} from "./combate";

const acaoFuria = { id: ID_LUTADOR_ECL + "furia" };
const saldo = (sessao) => saldoParaUso(sessao, Number(sessao.peAtual ?? 0) + peTempTotal(sessao));
const tem = (derived, chave) => derived.habilidades?.efetivas?.includes(ID_LUTADOR_ECL + chave)
  && !derived.habilidades.inacessiveis?.includes(ID_LUTADOR_ECL + chave);

export default function FuriaLutador({ derived, sessao, onSessao, onFavorito, onAbrirEfeitos, atalho = false, noCatalogo = false }) {
  const maximo = custoMaximoFuria(derived);
  const favorito = sessao.favoritos?.includes(FURIA_LUTADOR_CHAVE);
  if (!maximo || (atalho && !favorito)) return null;

  const estado = lerCombateLutador(sessao);
  const ativa = estado.furia >= 2;
  const implacavel = tem(derived, "furia_implacavel");
  const custo = Math.min(maximo, Math.max(2, Number(estado.configFuria?.pe) || 2));
  const bronzePersistente = implacavel && !!estado.configFuria?.bronzePersistente;
  const total = custo + (bronzePersistente ? 2 : 0);
  const bloqueio = ativa ? null : bloqueioDeAcao(sessao, derived, "livre", acaoFuria);
  const semPe = !ativa && saldo(sessao) < total;
  const impedimento = bloqueio || (semPe ? "PE Insuficiente" : "");
  const dano = ativa ? bonusDanoFuria(estado, derived) : 0;

  const atualizar = (muda) => onSessao((atual) => ({ ...atual, lutadorEcl: muda(lerCombateLutador(atual)) }));
  const configurar = (parcial) => atualizar((s) => ({ ...s, configFuria: { ...s.configFuria, ...parcial } }));
  const ativar = () => onSessao((atual) => {
    if (lerCombateLutador(atual).furia || saldo(atual) < total) return atual;
    const combate = emCombateNaSessao(atual) ? atual : proximaRodada(atual, derived).sessao;
    const acao = gastaAcao(combate, derived, "livre", acaoFuria);
    if (acao.erro || saldo(acao.sessao) < total) return atual;
    const paga = gastaPe(acao.sessao, total);
    const nivel = derived.habilidades?.lutadorEcl?.nivel ?? 0;
    const pv = tem(derived, "alma_de_bronze") ? pvAlmaDeBronze(nivel, derived.mods.constituicao) : 0;
    return {
      ...paga,
      lutadorEcl: { ...lerCombateLutador(paga), furia: custo, bronzeNaCena: bronzePersistente },
      ...(pv ? { pvTempFontes: pvTemporarioLutador(paga.pvTempFontes, "Alma de Bronze", pv) } : {}),
    };
  });

  if (atalho) return (
    <button className="afty-botao shrink-0 whitespace-nowrap" type="button" data-afty-atalho-furia
      data-afty-tom="destaque" disabled={!!bloqueio || semPe}
      title={ativa ? "Abrir Fúria em Efeitos" : impedimento || `Ativar Fúria por ${total} PE`}
      onClick={ativa ? onAbrirEfeitos : ativar}>
      <Flame size={14} aria-hidden="true" />
      Furia!! <span className="afty-valor text-xs" data-afty-tom={ativa ? undefined : "custo"}>{ativa ? `+${dano}` : `${total} PE`}</span>
    </button>
  );

  return (
    <section className="afty-linha w-fit max-w-full space-y-2 p-2.5" aria-label="Fúria" data-afty-efeito-furia>
      {onFavorito && (
        <div className="flex items-center justify-between gap-3">
          <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold"><Flame size={14} aria-hidden="true" />Fúria</h3>
          <button className="afty-passo" type="button" aria-pressed={!!favorito}
            aria-label={favorito ? "Tirar Fúria dos Favoritos" : "Favoritar Fúria"}
            title={favorito ? "Tirar Fúria dos Favoritos" : "Favoritar Fúria"}
            onClick={() => onFavorito(FURIA_LUTADOR_CHAVE)}>
            <Star size={14} fill={favorito ? "currentColor" : "none"} aria-hidden="true" />
          </button>
        </div>
      )}
      {ativa ? <>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="afty-chip" data-afty-tom="destaque" role="status">Fúria Ativa</span>
          <span className="afty-rotulo">Dano <strong className="afty-valor">+{dano}</strong></span>
          <button className="afty-botao ml-auto" type="button" onClick={() => onSessao(encerrarFuriaLutador)}>Encerrar Fúria</button>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <button className="afty-botao" type="button" disabled={estado.manteveFuria}
            onClick={() => onSessao((s) => registrarGatilhoFuria(s, derived))}>Registrar Ataque ou Efeito Hostil</button>
          {!usandoEmMesa(sessao) && tem(derived, "furia_raivosa") && !tem(derived, "furia_fria") && (
            <label className="afty-rotulo flex min-h-8 items-center gap-2">
              <input className="scheme-dark accent-[var(--afty-destaque)]" type="checkbox"
                checked={!!estado.manterFuriaRaivosa} disabled={estado.manteveFuria}
                onChange={(e) => {
                  const manterFuriaRaivosa = e.target.checked;
                  atualizar((s) => ({ ...s, manterFuriaRaivosa }));
                }} />
              Fúria Raivosa <span className="afty-valor" data-afty-tom="custo">1 PE</span>
            </label>
          )}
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
        </div>
      </> : <>
        <div className="flex flex-wrap items-center gap-2">
          <button className="afty-botao" data-afty-tom="destaque" type="button" disabled={!!bloqueio || semPe}
            title={impedimento || undefined} onClick={ativar}>{noCatalogo ? "Ativar Fúria" : "Furia!!"}</button>
          <div className="inline-flex items-center gap-1.5" role="group" aria-label="PE da Fúria">
            {maximo > 2 && (
              <button className="afty-passo disabled:opacity-40" type="button" aria-label="Diminuir PE da Fúria"
                title="Diminuir PE da Fúria" disabled={custo <= 2} onClick={() => configurar({ pe: custo - 1 })}>−</button>
            )}
            <span className="afty-valor min-w-10 text-center text-sm" data-afty-tom="custo" aria-live="polite">{custo} PE</span>
            {maximo > 2 && (
              <button className="afty-passo disabled:opacity-40" type="button" aria-label="Aumentar PE da Fúria"
                title="Aumentar PE da Fúria" disabled={custo >= maximo} onClick={() => configurar({ pe: custo + 1 })}>+</button>
            )}
          </div>
        </div>
        {implacavel && (
          <label className="afty-rotulo flex min-h-8 items-center gap-2">
            <input className="scheme-dark accent-[var(--afty-destaque)]" type="checkbox"
              checked={bronzePersistente} onChange={(e) => configurar({ bronzePersistente: e.target.checked })} />
            Fúria Implacável <span className="afty-valor" data-afty-tom="custo">+2 PE</span>
          </label>
        )}
        {impedimento && <p className="afty-rotulo m-0 flex items-center gap-1" role="status">
          <AlertTriangle size={14} aria-hidden="true" />{impedimento}
        </p>}
      </>}
    </section>
  );
}

import { AlertTriangle, Flame, Star } from "lucide-react";
import { bloqueioDeAcao, gastaAcao } from "../../afty/ficha/ficha-acoes";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { emCombateNaSessao, fontesPeElegiveis, gastaPe, peTempTotal, proximaRodada } from "../../afty/ficha/ficha-sessao";
import { habilidadeLutadorEcl, ID_LUTADOR_ECL } from "./catalogo";
import {
  aprimoramentoFuriaAtivo, bonusDanoFuria, CHAVE_INDOMAVEL, configuraFuria, conheceFuria, encerrarFuriaLutador,
  FURIA_LUTADOR_CHAVE, lerCombateLutador, nivelFuriaDoLutador, pvTemporarioLutador, recuperaBronzeImplacavel,
  registrarGatilhoFuria, temFuriaAtiva,
} from "./combate";
import { APRIMORAMENTOS_FURIA, pvAlmaDeBronze } from "./furia-v2";

const acaoFuria = { id: ID_LUTADOR_ECL + "furia" };
const saldo = (sessao) => saldoParaUso(sessao, Number(sessao.peAtual ?? 0) + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) }));
const tem = (derived, chave) => derived.habilidades?.efetivas?.includes(ID_LUTADOR_ECL + chave)
  && !derived.habilidades.inacessiveis?.includes(ID_LUTADOR_ECL + chave);

export default function FuriaLutador({ derived, sessao, onSessao, onFavorito, onAbrirEfeitos, atalho = false, noCatalogo = false }) {
  const favorito = sessao.favoritos?.includes(FURIA_LUTADOR_CHAVE);
  if (!conheceFuria(derived) || (atalho && !favorito)) return null;

  const estado = lerCombateLutador(sessao);
  const ativa = temFuriaAtiva(estado);
  const { intensidade, maxima, custo: total, ativos } = configuraFuria(derived, estado.configFuria);
  const opcionais = APRIMORAMENTOS_FURIA.filter(({ id, custo }) => custo > 0 && tem(derived, id));
  const bloqueio = ativa ? null : bloqueioDeAcao(sessao, derived, "livre", acaoFuria);
  const semPe = !ativa && saldo(sessao) < total;
  const impedimento = bloqueio || (semPe ? "PE Insuficiente" : "");
  const dano = ativa ? bonusDanoFuria(estado, derived) : 0;

  const atualizar = (muda) => onSessao((atual) => ({ ...atual, lutadorEcl: muda(lerCombateLutador(atual)) }));
  const configurar = (parcial) => atualizar((s) => ({ ...s, configFuria: { ...s.configFuria, ...parcial } }));
  const alternar = (id, selecionado) => atualizar((s) => {
    const ativosAtuais = configuraFuria(derived, s.configFuria).ativos;
    const atuais = opcionais.filter(({ id }) => ativosAtuais.includes(id)).map(({ id }) => id);
    const aprimoramentos = selecionado ? [...atuais, id] : atuais.filter((chave) => chave !== id);
    const configFuria = { ...s.configFuria, aprimoramentos };
    return { ...s, configFuria };
  });
  const ativar = () => onSessao((atual) => {
    const anterior = lerCombateLutador(atual);
    const config = configuraFuria(derived, anterior.configFuria);
    if (temFuriaAtiva(anterior) || saldo(atual) < config.custo) return atual;
    const combate = emCombateNaSessao(atual) ? atual : proximaRodada(atual, derived).sessao;
    const acao = gastaAcao(combate, derived, "livre", acaoFuria);
    if (acao.erro || saldo(acao.sessao) < config.custo) return atual;
    const paga = gastaPe(acao.sessao, config.custo);
    const pv = config.ativos.includes("alma_de_bronze")
      ? pvAlmaDeBronze(nivelFuriaDoLutador(derived), derived.mods.constituicao) * (config.ativos.includes("furia_implacavel") ? 2 : 1)
      : 0;
    return {
      ...paga,
      lutadorEcl: { ...lerCombateLutador(paga), furia: config.custo, furiaIntensidade: config.intensidade,
        furiaAprimoramentos: config.ativos, bronzeMaximo: pv },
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
          {aprimoramentoFuriaAtivo(estado, "furia_raivosa") && !aprimoramentoFuriaAtivo(estado, "furia_fria") && (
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
          {aprimoramentoFuriaAtivo(estado, "furia_implacavel") && (
            <button className="afty-botao" type="button"
              disabled={estado.implacavelRodada === sessao.rodada || (sessao.pvTempFontes?.["Alma de Bronze"] ?? 0) >= estado.bronzeMaximo}
              title="Recuperar PV temporários de Alma de Bronze"
              onClick={() => onSessao((s) => recuperaBronzeImplacavel(s, derived))}>Registrar Crítico ou Abate Hostil</button>
          )}
          {aprimoramentoFuriaAtivo(estado, "furia_indomavel") && (
            <label className="afty-rotulo flex min-h-8 items-center gap-2" title="Sobreviver a um ataque fatal">
              <input className="scheme-dark accent-[var(--afty-destaque)]" type="checkbox"
                checked={!!estado.usarIndomavel && !sessao.usos?.[CHAVE_INDOMAVEL]} disabled={!!sessao.usos?.[CHAVE_INDOMAVEL]}
                onChange={(e) => {
                  const usarIndomavel = e.target.checked;
                  atualizar((s) => ({ ...s, usarIndomavel }));
                }} />
              Fúria Indomável <span className="afty-valor" data-afty-tom="custo">3 PE</span>
            </label>
          )}
        </div>
      </> : <>
        <div className="flex flex-wrap items-center gap-2">
          <button className="afty-botao" data-afty-tom="destaque" type="button" disabled={!!bloqueio || semPe}
            title={impedimento || undefined} onClick={ativar}>{noCatalogo ? "Ativar Fúria" : "Furia!!"}</button>
          <div className="inline-flex items-center gap-1.5" role="group" aria-label="Intensidade da Fúria">
            {maxima > 0 && (
              <button className="afty-passo disabled:opacity-40" type="button" aria-label="Diminuir Intensidade"
                title="Diminuir Intensidade" disabled={intensidade === 0} onClick={() => configurar({ intensidade: intensidade - 1 })}>−</button>
            )}
            <span className="afty-rotulo" aria-live="polite">Acerto +{intensidade}</span>
            {maxima > 0 && (
              <button className="afty-passo disabled:opacity-40" type="button" aria-label="Aumentar Intensidade"
                title="Aumentar Intensidade" disabled={intensidade >= maxima} onClick={() => configurar({ intensidade: intensidade + 1 })}>+</button>
            )}
          </div>
          <span className="afty-valor" data-afty-tom="custo" aria-live="polite">{total} PE</span>
        </div>
        {opcionais.length > 0 && <div className="grid gap-x-3 sm:grid-cols-2">
          {opcionais.map(({ id, custo, depende }) => (
            <label key={id} className="afty-rotulo flex min-h-8 items-center gap-2"
              title={depende && !ativos.includes(depende) ? `Requer ${habilidadeLutadorEcl(ID_LUTADOR_ECL + depende).nome}` : undefined}>
              <input className="scheme-dark accent-[var(--afty-destaque)]" type="checkbox"
                checked={ativos.includes(id)} disabled={!!depende && !ativos.includes(depende)}
                onChange={(e) => alternar(id, e.target.checked)} />
              {habilidadeLutadorEcl(ID_LUTADOR_ECL + id).nome}
              <span className="afty-valor whitespace-nowrap" data-afty-tom="custo">{custo} PE</span>
            </label>
          ))}
        </div>}
        {impedimento && <p className="afty-rotulo m-0 flex items-center gap-1" role="status">
          <AlertTriangle size={14} aria-hidden="true" />{impedimento}
        </p>}
      </>}
    </section>
  );
}

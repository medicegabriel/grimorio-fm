import { useState } from "react";
import { AlertTriangle, RotateCcw, RotateCw } from "lucide-react";

import {
  adaptacoesParaGuardar, escolherAdaptacaoMecanica, escolherAdaptacaoNarrativa, girarAdaptacao, guardarAdaptacao, resetarAdaptacao,
  marcarDificuldadeDeAcerto, rodaSemAcertar, vagasParaGuardarAdaptacao,
} from "../afty-adaptacao";
import { FORCAR_GIRO } from "../../eclesiastes/mahoraga";
import { operacaoLutador } from "../../eclesiastes/lutador/operacoes";
import { COMBATENTE_ECL_POR_ID } from "../../eclesiastes/combatente/catalogo";
import { PosturasCombatente } from "../../eclesiastes/combatente/PainelCombatente";
import { bloqueioForcarGiro, usaForcarGiro } from "./ficha-mahoraga";
import { USOS_CONJURADOR_ECL } from "./ficha-conteudo-conjurador-ecl";
import { OperacaoConteudoDoItem } from "./PainelConteudo";
import { aplicaDano, recargaDe } from "./ficha-sessao";
import { novaOperacao } from "./ficha-uso";

const sinal = (n) => (n > 0 ? `+${n}` : String(n));

function Mecanica({ mecanica }) {
  if (!mecanica) return null;
  return (
    <div className="afty-linha px-2.5 py-2 flex items-center gap-2 flex-wrap">
      <span className="text-[12px] font-semibold">Adaptação Mecânica</span>
      <span className="afty-chip">{mecanica.modo === "passiva" ? "Passiva" : "Ativa"}</span>
      <span className="afty-chip">{mecanica.requisitoNome}</span>
      <span className="afty-valor text-[11px]">Acerto {sinal(mecanica.bonusAcerto)}</span>
      {mecanica.ignoraRD > 0 && (
        <span className="afty-valor text-[11px]">Ignora RD {mecanica.ignoraRD}</span>
      )}
      {mecanica.nivelFeitico != null && (
        <span className="afty-rotulo text-[11px]">Feitiço {mecanica.nivelFeitico}</span>
      )}
      {mecanica.nd != null && <span className="afty-chip">ND {mecanica.nd}</span>}
      {mecanica.pontos != null && <span className="afty-chip">{mecanica.pontos} PD</span>}
      {mecanica.melhorias.map((nome) => <span key={nome} className="afty-chip">{nome}</span>)}
    </div>
  );
}

function GeneralDivino({ derived, sessao, onSessao }) {
  const [dano, setDano] = useState("");
  const [fenomenoAdaptado, setAdaptado] = useState(false);
  const [morteDireta, setMorteDireta] = useState(false);
  const { estagio, aguardaTurno, destruido } = derived.mahoraga;
  const motivo = bloqueioForcarGiro(sessao, derived);
  const recarga = recargaDe(sessao, FORCAR_GIRO.id)?.restantes;
  const aplica = () => {
    onSessao((s) => aplicaDano(s, Number(dano), derived, { fenomenoAdaptado, morteDireta }));
    setDano("");
    setAdaptado(false);
    setMorteDireta(false);
  };
  return (
    <div className="afty-linha space-y-2 px-2.5 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="afty-chip">Estágio de Vida {estagio}/3</span>
        {aguardaTurno && <span className="afty-chip">Aguarda o Próximo Turno</span>}
        {destruido && <span className="afty-chip">Destruído</span>}
        {recarga > 0 && <span className="afty-chip">Recarga {recarga}</span>}
        <button type="button" className="afty-botao" disabled={!!motivo}
          title={motivo || FORCAR_GIRO.descricao} onClick={() => {
            const opId = novaOperacao();
            onSessao((s) => usaForcarGiro(s, derived, opId).sessao);
          }}>
          {FORCAR_GIRO.nome} · {FORCAR_GIRO.pe} PE
        </button>
      </div>
      {!aguardaTurno && !destruido && (
        <details>
          <summary className="afty-rotulo cursor-pointer text-xs">Dano ao General Divino</summary>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <input type="number" min="0" aria-label="Dano após reduções" placeholder="Dano após reduções"
              className="afty-campo w-36 px-2 py-1" value={dano} onChange={(e) => setDano(e.target.value)} />
            <label className="flex items-center gap-1"><input type="checkbox" checked={fenomenoAdaptado}
              onChange={(e) => setAdaptado(e.target.checked)} /> Fenômeno Adaptado</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={morteDireta}
              onChange={(e) => setMorteDireta(e.target.checked)} /> Morte Direta</label>
            <button type="button" className="afty-botao" disabled={!(Number(dano) > 0) && !morteDireta} onClick={aplica}>
              Aplicar Dano
            </button>
          </div>
        </details>
      )}
    </div>
  );
}

function GuardarAdaptacoes({ ciclo, derived, onGuardar }) {
  const candidatas = adaptacoesParaGuardar(ciclo);
  if (!candidatas.length) return null;
  const vagas = vagasParaGuardarAdaptacao(derived.orcamentoHabilidades);
  const guardadas = derived.adaptacoesGuardadas.filter((f) => f.adaptacaoDaRoda.chave === ciclo.chave);
  return (
    <details className="afty-linha px-2.5 py-2">
      <summary className="afty-rotulo cursor-pointer text-xs">Guardar Adaptações · {vagas} vagas</summary>
      <div className="mt-2 space-y-2">
        {candidatas.map((a) => {
          const guardada = guardadas.some((f) => f.adaptacaoDaRoda.id === a.id
            || (a.habilidadeId && f.adaptacaoDaRoda.habilidadeId === a.habilidadeId));
          return (
            <div key={a.id} className="flex flex-wrap items-center gap-2 text-xs" title={a.descricao}>
              <span className="flex-1 font-semibold">{a.nome}</span>
              {a.nivel && <span className="afty-chip">Nível {a.nivel}</span>}
              {guardada ? <span className="afty-chip">Guardada</span> : (
                <button type="button" className="afty-botao" disabled={!vagas} aria-label={`Guardar ${a.nome}`}
                  title={vagas ? "Usa uma vaga de Habilidade de Técnica" : "Sem vaga de Habilidade de Técnica"}
                  onClick={() => onGuardar(derived, ciclo.chave, a.id)}>Guardar</button>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}

function AtivacoesDaRoda({ ciclo, derived, sessao, onSessao, rolar }) {
  const efetivasDaRoda = new Set(derived.habilidades?.concedidasNaRoda ?? []);
  const ids = [...new Set([
    ...ciclo.estado.ganhos.map((g) => g.habilidadeId),
    ...(derived.adaptacoesGuardadas ?? []).filter((f) => f.adaptacaoDaRoda.chave === ciclo.chave)
      .map((f) => f.adaptacaoDaRoda.habilidadeId),
  ])].filter((id) => efetivasDaRoda.has(id));
  const operacoes = ids.filter((id) => operacaoLutador(id) || Object.hasOwn(USOS_CONJURADOR_ECL, id));
  const posturas = ids.filter((id) => COMBATENTE_ECL_POR_ID[id]?.postura);
  if (!operacoes.length && !posturas.length) return null;
  return <div className="afty-linha space-y-2 px-2.5 py-2" role="group" aria-label="Ativações da Roda">
    <h3 className="afty-rotulo text-xs">Ativações</h3>
    {posturas.length > 0 && <PosturasCombatente derived={derived} sessao={sessao} onSessao={onSessao} daRoda ids={posturas} />}
    {operacoes.map((id) => <OperacaoConteudoDoItem key={id} item={{ id, grupo: "especializacao" }}
      derived={derived} sessao={sessao} onSessao={onSessao} onRolar={rolar} />)}
  </div>;
}

function Ciclo({ ciclo, derived, sessao, onSessao, onGuardar, rolar }) {
  const [texto, setTexto] = useState("");
  const estado = ciclo.estado;
  const general = derived.mahoraga?.chave === ciclo.chave ? derived.mahoraga : null;
  const rodaIndisponivel = general?.aguardaTurno || general?.destruido;
  const ultimo = estado.ganhos.at(-1) ?? null;
  const faltam = ciclo.intervalo - (estado.giros % ciclo.intervalo);
  const narrativa = () => {
    onSessao((s) => escolherAdaptacaoNarrativa(s, ciclo.chave, texto));
    setTexto("");
  };

  return (
    <section className="afty-card p-3 space-y-2">
      <div className="flex items-center gap-2 flex-wrap">
        <h2 className="afty-card-titulo flex-1 min-w-0">{ciclo.nome}</h2>
        <span className="afty-chip">Giros {estado.giros}</span>
        {estado.ndAdaptativo != null && <span className="afty-chip">ND Adaptativo {estado.ndAdaptativo}</span>}
        <span className="afty-chip">Narrativas {estado.narrativas.length}</span>
        <span className="afty-chip">Próximo marco {faltam}</span>
        <button
          type="button"
          className="afty-botao flex items-center gap-1"
          disabled={estado.giros === 0}
          onClick={() => onSessao((s) => resetarAdaptacao(s, ciclo.chave))}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Resetar
        </button>
        <button
          type="button"
          className="afty-botao flex items-center gap-1"
          disabled={!!rodaIndisponivel}
          onClick={() => onSessao((s) => girarAdaptacao(s, derived, ciclo.chave))}
        >
          <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          Girar
        </button>
      </div>

      {estado.ndAdaptativo != null && estado.giros > 0 && (
        <label className="flex items-center gap-2 px-2.5 py-1 text-xs">
          <input type="checkbox" checked={rodaSemAcertar(sessao, estado)} onChange={(e) => {
            const checked = e.target.checked;
            onSessao((s) => marcarDificuldadeDeAcerto(s, ciclo.chave, checked));
          }} />
          Sem conseguir acertar
        </label>
      )}

      {sessao && general && <GeneralDivino derived={derived} sessao={sessao} onSessao={onSessao} />}
      {sessao && <AtivacoesDaRoda ciclo={ciclo} derived={derived} sessao={sessao} onSessao={onSessao} rolar={rolar} />}
      {general && onGuardar && <GuardarAdaptacoes ciclo={ciclo} derived={derived} onGuardar={onGuardar} />}

      {estado.pendentes > 0 && !rodaIndisponivel && (
        <div className="afty-linha px-2.5 py-2 space-y-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            <span className="text-[12px] font-semibold flex-1">Adaptação Pendente</span>
            <span className="afty-chip">{estado.pendentes}</span>
          </div>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={3}
            placeholder="Descrição"
            aria-label="Descrição da adaptação narrativa"
            className="w-full afty-campo bg-transparent outline-none px-2 py-1.5 text-[12px]"
          />
          <div className="flex items-center gap-2">
            <button type="button" className="afty-botao" onClick={narrativa}>Narrativa</button>
            <button
              type="button"
              className="afty-botao"
              onClick={() => onSessao((s) => escolherAdaptacaoMecanica(s, derived, ciclo.chave))}
            >
              Mecânica
            </button>
          </div>
        </div>
      )}

      {ultimo?.esgotado && (
        <div className="afty-linha px-2.5 py-2 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span className="text-[12px]">Nenhuma habilidade disponível</span>
        </div>
      )}
      {ultimo?.ndAdaptativo != null && (
        <div className="afty-linha px-2.5 py-2 flex items-center gap-2 flex-wrap">
          <span className="afty-rotulo text-[11px]">Giro {ultimo.giro}</span>
          <span className="text-[12px] font-semibold">ND Adaptativo +1</span>
        </div>
      )}
      {ultimo?.nome && (
        <div className="afty-linha px-2.5 py-2 flex items-center gap-2 flex-wrap">
          <span className="afty-rotulo text-[11px]">Giro {ultimo.giro}</span>
          <span className="text-[12px] font-semibold">{ultimo.nome}</span>
          {ultimo.requisito && <span className="afty-chip">Pré-requisito</span>}
        </div>
      )}

      <Mecanica mecanica={estado.mecanica} />

      {estado.narrativas.map((item, indice) => (
        <div key={item.id} className="afty-linha px-2.5 py-2">
          <span className="afty-rotulo text-[11px]">Narrativa {indice + 1}</span>
          {item.texto && <p className="text-[12px] whitespace-pre-wrap mt-1">{item.texto}</p>}
        </div>
      ))}
    </section>
  );
}

export default function PainelDeAdaptacao({ derived, sessao, onSessao, onGuardar, rolar, feiticos = [] }) {
  if (!derived?.primitivas?.includes("adaptacao") || !derived.adaptacoes?.length) return null;
  const guardar = onGuardar && ((d, chave, id) => {
    const anteriores = Array.isArray(feiticos) ? feiticos : [];
    const novos = guardarAdaptacao(anteriores, d, chave, id);
    if (novos !== anteriores) onGuardar(novos);
  });
  return derived.adaptacoes.map((ciclo) => (
    <Ciclo key={ciclo.chave} ciclo={ciclo} derived={derived} sessao={sessao} onSessao={onSessao} onGuardar={guardar} rolar={rolar} />
  ));
}

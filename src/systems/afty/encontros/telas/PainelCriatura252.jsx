import React, { useEffect, useMemo, useState } from "react";
import {
  Heart, Zap, Sparkles, ShieldHalf, Shield, Swords, ScrollText, Activity, Plus, X, Minus, Crosshair, Lock, ShieldAlert, ChevronDown, Dna, Target, StickyNote,
} from "lucide-react";

import * as V from "../motores/m252-vital";
import { consultaDaFicha, rotuloDaCondicao } from "../motores/m252-consulta";
import { Vital } from "../../ui/vital";
import { DicaDeTexto } from "../../ui/fontes";
import { Aviso, BarraCurta, Vazio } from "./pecas-encontro";
import BandejaDeRolagens252 from "../../ui/BandejaDeRolagens252";
import { comExplosaoEmCadeia } from "../../ui/rolagem-252";
import { useRolagens252 } from "../../ui/usar-rolagens-252";

/**
 * ============================================================
 * O PAINEL DA CRIATURA DA 2.5.2 NO ENCONTRO NOVO (etapa 6a, 2026-11-17)
 * ============================================================
 * A criatura do `/` no visual da Ficha G2 (tokens `--afty-*`, `Vital`,
 * `afty-card`), por cima do adaptador da 2.5.2 (`motores/m252.js` e
 * `m252-vital.js`, cópia fiel da conta do `CombatantPanel`). Nada aqui importa de
 * `src/components`, e nenhuma conta mora aqui: cada controle manda uma operação
 * (os verbos tipados para Vida, PE, Alma e condições) ou um passo do motor
 * (`onPasso`, a operação genérica) para as outras chaves do `combatState`.
 *
 * Regiões (a lista do que o `/` não pode perder, etapa 4): Vitais com PV e PE
 * temporário, Guarda Inabalável, Desafiando a Morte com o
 * Suscetível, Defesas e RD com Ignorar RD, Testes de Resistência, Resistência
 * Parcial e Total, Condições com quem aplicou, Modificadores, Ações e
 * Habilidades. Sem campo de Dano Rápido (autor, 2026-11-17): a Vida aceita "-12" e "+5", que passam pelos
 * verbos tipados (com RD e Guarda), e a barra de ações em grupo faz o resto. Desde a 6b (2026-11-17) também: Habilidades Ativáveis
 * (`ativarRegra`, com o retorno de cada uso), Reações ao Sofrer Dano, o formulário de modificador manual, os Ajustes de Combate
 * (Guarda Absorve Primeiro, RD Reduz o Dano, gravados no snapshot pela ação `AJUSTAR_COMBATE`) e o aviso de condição imune.
 * O Atualizar da Ficha mora no cabeçalho do escolhido (`LutaDoMestre.jsx`).
 * ============================================================
 */

/* Origem: src/components/fm-action-calc.js:27 (`ACTION_TYPE_LABELS`), copiado para a tela não importar de src/components. */
const TIPO_DE_ACAO = {
  ...V.ROTULO_DA_ACAO_252, livre: "Livre",
};

const TR = [
  ["astucia", "Astúcia"], ["fortitude", "Fortitude"], ["reflexos", "Reflexos"], ["vontade", "Vontade"], ["integridade", "Integridade"],
];

const titulo = (s) => String(s ?? "").replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const nomeDaCondicao = (c) => titulo(rotuloDaCondicao(c));
const numero = (v) => (typeof v === "number" ? (Number.isInteger(v) ? v : v.toLocaleString("pt-BR")) : v ?? "0");

/* `parte`: aonde o menu do token leva o foco (./parte-da-ficha.js). */
function Secao({ titulo: t, icone: Icone, contagem: n, direita = null, parte, children }) {
  return (
    <section className="afty-card ec-secao" data-parte={parte} tabIndex={parte ? -1 : undefined}>
      <div className="ec-secao-topo">
        <h3 className="afty-card-titulo" data-afty-linha>{Icone && <Icone aria-hidden="true" />}{t}{n != null && <small>{n}</small>}</h3>
        {direita}
      </div>
      {children}
    </section>
  );
}

function Contador({ rotulo, usados, max, onMudar }) {
  const restam = Math.max(0, max - usados);
  return (
    <div className="ec-contador">
      <span className="ec-contador-rotulo">{rotulo}</span>
      <span className="ec-contador-num afty-base"><b>{restam}</b><small>/{max}</small></span>
      <span className="ec-contador-botoes">
        <button type="button" className="afty-botao" onClick={() => onMudar(V.contadorGastar(usados, max))} disabled={restam <= 0}>Gastar</button>
        <button type="button" className="afty-botao" onClick={() => onMudar(V.contadorRecuperar(usados))} disabled={usados <= 0}>Recuperar</button>
      </span>
    </div>
  );
}

function NovaCondicao({ combatentes, alvoId, imunes = [], ativas = [], onAdicionar }) {
  const [nome, setNome] = useState("");
  const [aplicador, setAplicador] = useState("");
  const faixas = V.CONDICOES_252 ?? {};
  const imune = !!nome && imunes.some((i) => V.normCond(i) === V.normCond(nome));
  const repetida = !!nome && ativas.some((a) => V.normCond(a) === V.normCond(nome));
  return (
    <div className="ec-nova-condicao">
      <select className="ec-campo" value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Condição">
        <option value="">Escolher Condição</option>
        {Object.entries(faixas).map(([faixa, nomes]) => (
          <optgroup key={faixa} label={faixa === "medias" ? "Médias" : titulo(faixa)}>
            {nomes.map((n) => <option key={n} value={n}>{nomeDaCondicao(n)}</option>)}
          </optgroup>
        ))}
      </select>
      <select className="ec-campo" value={aplicador} onChange={(e) => setAplicador(e.target.value)} aria-label="Aplicado Por" title="Aplicado Por">
        <option value="">Aplicado Pela Própria</option>
        {combatentes.filter((c) => c.id !== alvoId).map((c) => <option key={c.id} value={c.id}>Aplicado por {c.nome}</option>)}
      </select>
      <button type="button" className="afty-botao" disabled={!nome || repetida} onClick={() => { onAdicionar(nome, aplicador || null); setNome(""); }}>
        <Plus aria-hidden="true" />Adicionar
      </button>
      {imune && <Aviso>{nomeDaCondicao(nome)}: a criatura é imune a esta condição</Aviso>}
      {repetida && <Aviso>{nomeDaCondicao(nome)} já está ativa</Aviso>}
    </div>
  );
}

/* O formulário de modificador à mão. Origem: CombatantPanel.jsx:733-780 e 840-900 (`ModifierManager`), a conta em `novoModificadorManual`. */
function NovoModificador({ onAdicionar }) {
  const [f, setF] = useState({ nome: "", stat: "defesa", op: "add", valor: "2", empilha: "sum", duracao: "manual", rodadas: "3" });
  const muda = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const pronto = V.novoModificadorManual(f, V.rotuloDoAlvo);
  return (
    <div className="ec-novo-modificador">
      <input className="ec-campo" value={f.nome} onChange={muda("nome")} placeholder="Nome" aria-label="Nome do Modificador" />
      <select className="ec-campo" value={f.stat} onChange={muda("stat")} aria-label="Alvo do Modificador">
        {V.ALVOS_DO_MODIFICADOR.map((g) => (
          <optgroup key={g.label} label={g.label}>{g.items.map((t) => <option key={t.key} value={t.key}>{titulo(t.label)}</option>)}</optgroup>
        ))}
      </select>
      <select className="ec-campo ec-campo-curto" value={f.op} onChange={muda("op")} aria-label="Operação">
        {V.OPERACOES_DO_MODIFICADOR.map((o) => <option key={o.key} value={o.key}>{titulo(o.label)}</option>)}
      </select>
      <input className="ec-campo ec-campo-num" inputMode="numeric" value={f.valor} onChange={(e) => setF((x) => ({ ...x, valor: e.target.value.replace(/[^\d-]/g, "") }))} aria-label="Valor do Modificador" />
      <select className="ec-campo ec-campo-curto" value={f.empilha} onChange={muda("empilha")} aria-label="Empilhamento">
        {V.EMPILHAMENTOS.map((o) => <option key={o.key} value={o.key}>{titulo(o.label)}</option>)}
      </select>
      <select className="ec-campo ec-campo-curto" value={f.duracao} onChange={muda("duracao")} aria-label="Duração do Modificador">
        {V.DURACOES_DO_MODIFICADOR.map((o) => <option key={o.key} value={o.key}>{titulo(o.label)}</option>)}
      </select>
      {f.duracao === "rounds" && (
        <input className="ec-campo ec-campo-num" inputMode="numeric" value={f.rodadas} onChange={(e) => setF((x) => ({ ...x, rodadas: e.target.value.replace(/[^\d]/g, "") }))} aria-label="Rodadas do Modificador" />
      )}
      <button type="button" className="afty-botao" disabled={!pronto} onClick={() => { onAdicionar(pronto); setF((x) => ({ ...x, nome: "", valor: "2" })); }}>
        <Plus aria-hidden="true" />Adicionar
      </button>
    </div>
  );
}

/* Os botões de uma regra: Ativar, Desativar ou Usar, com o custo e o motivo do bloqueio. Origem: CombatantPanel.jsx:576-618. */
function BotoesDeRegra({ entidade, grupo, regras, estado, contexto, onAtivar }) {
  return (
    <div className="ec-regras">
      {regras.map((r) => {
        const e = V.estadoDaRegra(r, estado, contexto);
        return (
          <button
            key={r.id} type="button" className="ec-alternar" aria-pressed={e.ativa} disabled={e.bloqueada}
            title={e.motivo ?? e.rotulo} onClick={() => onAtivar(r, entidade, grupo)}
          >
            <Zap aria-hidden="true" />{e.rotulo}: {r.name}{e.custo > 0 && <small>{e.custo} PE</small>}{e.bloqueada && <Lock aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

/* O controle de Vida Temporária, o mesmo do cartão de PV da ficha do `/` (2026-11-27): vale o maior, até metade do PV
   máximo. O aviso vale enquanto o total for o do momento em que nasceu, e um dano depois dele o apaga. */
function VidaTemporaria({ estado, derivado, onPasso }) {
  const [valor, setValor] = useState("");
  const [aviso, setAviso] = useState(null);
  const max = V.maximoDeVida(estado, derivado);
  const total = V.pvTemporarioTotal(estado, max);
  const n = Math.trunc(Number(valor) || 0);
  const dar = () => {
    if (n <= 0) return;
    const texto = V.avisoDePvTemporario(estado, max, n);
    const depois = V.darVidaTemporaria(estado, derivado, n);
    setAviso(texto ? { texto, total: V.pvTemporarioTotal(depois, max) } : null);
    if (depois !== estado) onPasso((x) => V.darVidaTemporaria(x, derivado, n));
    setValor("");
  };
  return (
    <>
      <div className="ec-linha-controles">
        <label className="ec-rotulado ec-rotulado-linha">
          <span>Vida Temporária</span>
          <input
            className="ec-campo ec-campo-num" inputMode="numeric" placeholder="0" value={valor}
            onChange={(e) => { setValor(e.target.value.replace(/[^\d]/g, "")); setAviso(null); }}
            onKeyDown={(e) => { if (e.key === "Enter") dar(); }}
          />
        </label>
        <button type="button" className="afty-botao" disabled={n <= 0} onClick={dar} aria-label="Dar Vida Temporária" title="Vale o maior valor, até metade do PV máximo">Dar</button>
        {total > 0 && (
          <button type="button" className="afty-botao" onClick={() => { setAviso(null); onPasso((x) => V.zerarVidaTemporaria(x, derivado)); }} aria-label="Zerar Vida Temporária" title="Zerar Vida Temporária">
            <X aria-hidden="true" />Zerar
          </button>
        )}
      </div>
      {aviso && aviso.total === total && <Aviso>{aviso.texto}</Aviso>}
    </>
  );
}

/* O retorno de um uso (o toast do painel de antes): some sozinho depois de 2,6 s. */
function Retorno({ retorno, onLimpar }) {
  useEffect(() => {
    if (!retorno) return undefined;
    const t = setTimeout(onLimpar, 2600);
    return () => clearTimeout(t);
  }, [retorno, onLimpar]);
  if (!retorno) return null;
  return retorno.kind === "block"
    ? <Aviso onFechar={onLimpar}>{retorno.text}</Aviso>
    : <p className="ec-retorno" role="status" data-kind={retorno.kind}><Zap aria-hidden="true" />{retorno.text}</p>;
}

/* Uma Ação da ficha. O nome abre o texto dela embaixo, igual ao cartão da ficha da 2.5.2 (CombatantPanel.jsx:1005-1008).

   ⚠ ERA SÓ UMA DICA NO HOVER até 2026-11-23, e lia só o texto gravado. A Ação montada pelos campos (a Expansão do Jogo, o
   Sopro Carbonizador) não tem texto gravado, e a dica nem abria: o mestre precisava sair do Encontro para ler. Agora o
   texto vem do adaptador (`textoDaAcao`), que monta o mesmo da ficha, e abre no clique, que também serve ao toque. */
/* O número que rola no clique (2026-11-23): o valor continua onde estava, com um sublinhado pontilhado que diz que ele
   é botão, igual ao número que rola na Ficha do Afty. */
function BotaoDeRolar({ titulo, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={titulo}
      aria-label={titulo}
      className="bg-transparent border-0 p-0 cursor-pointer underline decoration-dotted underline-offset-4"
      style={{ color: "inherit", font: "inherit" }}
    >
      {children}
    </button>
  );
}

function LinhaDaAcao({ a, nomeDaCriatura, onRolar, margemAtaque }) {
  const [aberta, setAberta] = useState(false);
  const texto = useMemo(() => V.textoDaAcao(a, nomeDaCriatura), [a, nomeDaCriatura]);
  const nome = <span className="ec-acao-nome">{a.name || "Ação"}</span>;
  return (
    <li className="ec-acao">
      <div className="ec-acao-topo">
        {texto ? (
          <button
            type="button"
            onClick={() => setAberta((v) => !v)}
            aria-expanded={aberta}
            className="flex items-center gap-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer"
            style={{ color: "inherit" }}
          >
            <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${aberta ? "" : "-rotate-90"}`} style={{ color: "var(--ec-t2)" }} />
            {nome}
          </button>
        ) : nome}
        <span className="afty-chip">{TIPO_DE_ACAO[a.type] ?? titulo(a.type)}</span>
      </div>
      <div className="ec-acao-numeros afty-base">
        {a.attackType === "acerto" && <span>Acerto <BotaoDeRolar titulo={`Rolar Acerto de ${a.name}`} onClick={() => onRolar({ tipo: "teste", rotulo: `${a.name} · Acerto`, bonus: a.toHit ?? 0, margem: margemAtaque })}><b className="afty-valor">+{a.toHit ?? 0}</b></BotaoDeRolar></span>}
        {a.attackType !== "acerto" && a.cd != null && <span>CD <b className="afty-valor">{a.cd}</b>{a.trType ? ` ${titulo(a.trType)}` : ""}</span>}
        {a.damage?.roll && <span>Dano <BotaoDeRolar titulo={`Rolar Dano de ${a.name}`} onClick={() => onRolar({ tipo: "dano", rotulo: `${a.name} · Dano`, notacao: a.damage.roll })}><b className="afty-valor">{a.damage.roll}</b></BotaoDeRolar>{a.damage.type ? ` ${titulo(a.damage.type)}` : ""}</span>}
        {a.range && <span>{a.range}</span>}
        {a.cost > 0 && <span>Custo <b className="afty-valor ec-pe">{a.cost} PE</b></span>}
      </div>
      {aberta && texto && <p className="afty-base m-0! text-[13px] leading-relaxed whitespace-pre-wrap">{texto}</p>}
    </li>
  );
}

const comSinal = (n) => (n >= 0 ? `+${n}` : `${n}`);

/* Uma Aptidão, Característica, Dote ou Treino da ficha (2026-12-23). O nome abre o texto embaixo, igual à Ação, e serve ao toque. */
function LinhaDaConsulta({ item }) {
  const [aberta, setAberta] = useState(false);
  const { nome, grupo, texto, tabela } = item;
  const temCorpo = !!texto || !!tabela;
  return (
    <li className="ec-acao">
      <button
        type="button" onClick={() => setAberta((v) => !v)} aria-expanded={aberta} disabled={!temCorpo}
        className="flex items-center gap-1 min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer" style={{ color: "inherit" }}
      >
        {temCorpo && <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 flex-shrink-0 transition-transform ${aberta ? "" : "-rotate-90"}`} style={{ color: "var(--ec-t2)" }} />}
        <span className="ec-acao-nome">{nome}</span>
        {grupo && <small className="ec-condicao-meta">{titulo(grupo)}</small>}
      </button>
      {aberta && texto && <p className="afty-base m-0! text-[13px] leading-relaxed whitespace-pre-wrap">{texto}</p>}
      {aberta && tabela && (
        <div className="overflow-x-auto">
          <table className="text-[12px] text-left" aria-label={tabela.titulo || nome}>
            <thead><tr>{tabela.colunas.map((x) => <th key={x} className="pr-4 py-1 whitespace-nowrap">{x}</th>)}</tr></thead>
            <tbody>
              {tabela.linhas.map((l, i) => (
                <tr key={i} style={i === tabela.destaque ? { color: "var(--afty-destaque)", fontWeight: 700 } : undefined}>
                  {l.map((x, j) => <td key={j} className="pr-4 py-1">{x}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}

/* `doMestre` libera a consulta da ficha (Imunidades, Atributos, Perícias, Aptidões, Características, Dotes, Treinos e Notas): este painel
   também abre para o jogador com a ficha delegada na Sala, e o que ele vê disso ainda é decisão do autor. */
export default function PainelCriatura252({ combatente: c, derivado: d, estado: cs, resumo, combatentes, acoes, doMestre = false, rodada = null }) {
  const passo = (fn) => acoes.sessao(c.id, (s) => fn(s));
  const morte = useMemo(() => V.desafiandoAMorte(cs, { abatido: c.flags.abatido }), [cs, c.flags.abatido]);
  const nomes = useMemo(() => new Map(combatentes.map((x) => [x.id, x.nome])), [combatentes]);
  const extras = useMemo(() => (cs && d ? V.extrasDoPainel(d, cs) : null), [d, cs]);
  const consulta = useMemo(() => (extras ? consultaDaFicha(d, extras.imunes) : null), [d, extras]);
  const [retorno, setRetorno] = useState(null);
  /* Rolar direto no painel (2026-11-23, feedback do lançamento): o mesmo rolador da ficha do `/`, com a bandeja grudada no topo. */
  const { rolagens, modo, setModo, rolar, limpar } = useRolagens252();
  const pedeTeste = (rotulo, bonus, margem) => () => rolar({ tipo: "teste", rotulo, bonus: bonus ?? 0, margem });
  const limparRetorno = useMemo(() => () => setRetorno(null), []);
  const ativar = (regra, entidade, grupo) => {
    let feito = null;
    acoes.sessao(c.id, (x) => {
      const r = V.ativarRegra(x, d, regra, entidade, grupo, { combatenteId: c.id });
      feito = r.feedback;
      return r.estado;
    });
    if (feito) setRetorno(feito);
  };

  if (!d || !cs) {
    return (
      <section className="afty-card ec-secao">
        <Aviso>Ficha sem Cálculo: os números de {c.nome} não puderam ser montados</Aviso>
      </section>
    );
  }
  const s = d.stats ?? {};
  const snap = d.snapshot ?? {};
  const acoesDaFicha = snap.actions?.list ?? [];
  const acoesDoTurno = rodada > 0 ? V.TIPOS_DE_ACAO_252
    .map((tipo) => [tipo, V.acoesUsadas252(cs, rodada, tipo) ? V.limiteDeAcoes252(snap, tipo) : snap.actions?.total?.[tipo] ?? 0])
    .filter(([tipo, max]) => max > 0 || V.acoesUsadas252(cs, rodada, tipo) > 0) : [];
  const acimaDoLimite = rodada > 0 ? V.acoesAcimaDoLimite(cs, rodada, snap) : [];
  const habilidades = (snap.features ?? []).filter(Boolean);
  const condicoes = cs.activeConditions ?? [];
  const daAlma = d.almaEstado?.condicoes ?? [];
  const modificadores = (cs.activeModifiers ?? []).filter(Boolean);
  const guardaMax = s.guardaInabavalMax ?? 0;
  const ajustes = d.combatSettings ?? {};
  const rdReduz = ajustes.rdReducao ?? true;
  const guardaAbsorve = ajustes.guardaAbsorbsFirst ?? true;

  return (
    <div className="ec-p252">
      {rolagens.length > 0 && (
        <div className="sticky top-0 z-20">
          <BandejaDeRolagens252 rolagens={rolagens} modo={modo} onModo={setModo} onLimpar={limpar} variante="embutida" />
        </div>
      )}
      <section className="afty-card ec-secao" data-parte="vitais" tabIndex={-1} aria-label="Vida, PE e Alma">
        <div className="ec-p252-vitais">
          <Vital
            tipo="pv" icone={Heart} rotulo="PV"
            atual={resumo?.pv ?? cs.hpCurrent} max={resumo?.pvMax ?? 0} temp={resumo?.pvTemp ?? 0}
            onSet={(v) => passo((x) => V.emVital(x, d, "hp", v))}
            onDelta={(n) => (n < 0 ? acoes.dano(c.id, -n) : acoes.cura(c.id, n))}
          />
          <Vital
            tipo="pe" icone={Zap} rotulo="PE"
            atual={resumo?.pe ?? cs.peCurrent} max={resumo?.peMax ?? 0} temp={resumo?.peTemp ?? 0} rotuloTemp="PE Temporário"
            onSet={(v) => passo((x) => V.emVital(x, d, "pe", v))}
            onDelta={(n) => acoes.operar({ tipo: n < 0 ? "gastarPe" : "recuperarPe", alvo: c.id, entrada: { valor: Math.abs(n) } })}
          />
          <Vital
            tipo="alma" icone={Sparkles} rotulo="Alma"
            atual={resumo?.alma ?? 0} max={resumo?.almaMax ?? 0}
            aviso={d.almaEstado?.penalidade ? `Estado da Alma: ${d.almaEstado.label}` : null}
            onSet={(v) => acoes.operar({ tipo: "alma", alvo: c.id, entrada: { modo: "definir", valor: v } })}
            onDelta={(n) => acoes.operar({ tipo: "alma", alvo: c.id, entrada: { modo: n < 0 ? "dano" : "cura", valor: Math.abs(n) } })}
          />
        </div>
        <VidaTemporaria key={c.id} estado={cs} derivado={d} onPasso={passo} />
        {guardaMax > 0 && (
          <div className="ec-guarda">
            <BarraCurta tipo="guarda" rotulo="Guarda Inabalável" atual={cs.guardaInabavalCurrent ?? 0} max={guardaMax} />
            <span className="ec-guarda-botoes">
              <button type="button" className="afty-passo" onClick={() => passo((x) => V.emVital(x, d, "guarda", (x.guardaInabavalCurrent ?? 0) - 1))} aria-label="Guarda Menos 1" title="Guarda Menos 1"><Minus aria-hidden="true" /></button>
              <button type="button" className="afty-passo" onClick={() => passo((x) => V.emVital(x, d, "guarda", (x.guardaInabavalCurrent ?? 0) + 1))} aria-label="Guarda Mais 1" title="Guarda Mais 1"><Plus aria-hidden="true" /></button>
            </span>
          </div>
        )}
        {morte.ativo && (
          <Aviso acao={(
            <button type="button" className="ec-alternar" aria-pressed={morte.suscetivel} onClick={() => passo((x) => V.emSuscetivel(x, !morte.suscetivel))}>
              Suscetível à Finalização
            </button>
          )}>
            Desafiando a Morte: CD {morte.cd}
          </Aviso>
        )}
      </section>

      {extras.ativaveis.length > 0 && (
        <Secao titulo="Habilidades Ativáveis" icone={Zap} contagem={extras.ativaveis.reduce((n, e) => n + e.regras.length, 0)}>
          <ul className="ec-ativaveis">
            {extras.ativaveis.map((e) => (
              <li key={e.id}>
                <span className="ec-ativavel-nome" title={e.nome}>{e.nome}</span>
                <BotoesDeRegra entidade={e.nome} grupo={e.grupo} regras={e.regras} estado={cs} contexto={extras.contexto} onAtivar={ativar} />
              </li>
            ))}
          </ul>
          <Retorno retorno={retorno} onLimpar={limparRetorno} />
        </Secao>
      )}
      {extras.ativaveis.length === 0 && <Retorno retorno={retorno} onLimpar={limparRetorno} />}

      {extras.reacoes.length > 0 && (cs.lastDamage ?? 0) > 0 && (
        <Secao titulo="Reações ao Sofrer Dano" icone={ShieldAlert} direita={<span className="afty-base">Último Dano <b className="afty-valor">{cs.lastDamage}</b></span>}>
          <div className="ec-regras">
            {extras.reacoes.map(({ rule, entityName, group }) => {
              const fx = V.efeitoDaRegra(rule, extras.contexto);
              return (
                <button key={rule.id} type="button" className="ec-alternar" title={`${entityName}: Reagir`} onClick={() => ativar(rule, entityName, group)}>
                  <Zap aria-hidden="true" />Reagir: {rule.name}{fx && <small>{fx}</small>}
                </button>
              );
            })}
          </div>
        </Secao>
      )}

      <div className="ec-p252-grade">
        <Secao titulo="Defesas" icone={Shield}>
          <dl className="ec-stats">
            {[["Defesa", s.defesa], ["Atenção", s.atencao], ["Iniciativa", s.iniciativa], ["Deslocamento", `${numero(s.deslocamento)}m`],
              ["RD Geral", s.rdGeral], ["RD Irredutível", s.rdIrredutivel],
              ...(rdReduz ? [["RD no Próximo Dano", V.rdNoProximoDano(s, cs)]] : []), ["Acerto", s.acerto], ["CD", s.cdBase]].map(([k, v]) => (
              <div key={k} className="ec-stat"><dt>{k}</dt><dd className="afty-valor">{k === "Iniciativa" ? <BotaoDeRolar titulo="Rolar Iniciativa" onClick={pedeTeste("Iniciativa", v)}>{numero(v)}</BotaoDeRolar> : numero(v)}</dd></div>
            ))}
          </dl>
          <div className="ec-linha-controles">
            <button type="button" className="ec-alternar" aria-pressed={!!cs.ignorarRdAtivo} onClick={() => passo((x) => V.emIgnorarRdAtivo(x, !x.ignorarRdAtivo))}>
              Ignorar RD
            </button>
            <label className="ec-rotulado ec-rotulado-linha">
              <span>Ignorar Parte</span>
              <input
                className="ec-campo ec-campo-num" inputMode="numeric" disabled={!!cs.ignorarRdAtivo}
                value={cs.ignorarRdValor ?? 0}
                onChange={(e) => passo((x) => V.emIgnorarRdValor(x, Math.trunc(Number(e.target.value.replace(/[^\d]/g, "")) || 0)))}
              />
            </label>
          </div>
          <div className="ec-linha-controles">
            <button type="button" className="ec-alternar" aria-pressed={guardaAbsorve} onClick={() => acoes.ajustarCombate(c.id, { guardaAbsorbsFirst: !guardaAbsorve })}>
              Guarda Absorve Primeiro
            </button>
            <button type="button" className="ec-alternar" aria-pressed={rdReduz} onClick={() => acoes.ajustarCombate(c.id, { rdReducao: !rdReduz })}>
              RD Reduz o Dano
            </button>
          </div>
        </Secao>

        <Secao titulo="Testes de Resistência" icone={ShieldHalf}>
          <dl className="ec-stats">
            {TR.map(([k, r]) => <div key={k} className="ec-stat"><dt>{r}</dt><dd className="afty-valor"><BotaoDeRolar titulo={`Rolar ${r}`} onClick={pedeTeste(r, d.saves?.[k], snap.critMargins?.[k])}>+{numero(d.saves?.[k] ?? 0)}</BotaoDeRolar></dd></div>)}
          </dl>
          {(s.resistenciaParcialMax > 0 || s.resistenciaTotalMax > 0) && (
            <div className="ec-contadores">
              {s.resistenciaParcialMax > 0 && (
                <Contador rotulo="Resistência Parcial" usados={cs.resistenciaParcialUsed ?? 0} max={s.resistenciaParcialMax} onMudar={(v) => passo((x) => V.emResistenciaParcial(x, v))} />
              )}
              {s.resistenciaTotalMax > 0 && (
                <Contador rotulo="Resistência Total" usados={cs.resistenciaTotalUsed ?? 0} max={s.resistenciaTotalMax} onMudar={(v) => passo((x) => V.emResistenciaTotal(x, v))} />
              )}
            </div>
          )}
        </Secao>

        {doMestre && consulta.defesas.length > 0 && (
          <Secao titulo="Imunidades e Resistências" icone={ShieldAlert}>
            <dl className="m-0! grid gap-1 text-[13px]">
              {consulta.defesas.map((g) => (
                <div key={g.id}><dt className="inline font-semibold">{g.nome}: </dt><dd className="inline m-0!">{g.itens.map(titulo).join(", ")}</dd></div>
              ))}
            </dl>
          </Secao>
        )}
      </div>

      <Secao titulo="Condições" parte="condicoes" icone={Activity} contagem={condicoes.length + daAlma.length}>
        {condicoes.length + daAlma.length === 0 ? <p className="ec-vazio-linha">Nenhuma Condição</p> : (
          <ul className="ec-condicoes">
            {condicoes.map((x) => (
              <li key={x.id} className="ec-condicao">
                <span className="ec-condicao-nome">{nomeDaCondicao(x.name)}</span>
                <span className="ec-condicao-meta">
                  {x.duracao == null ? "Permanente" : `${x.duracao} ${x.duracao === 1 ? "Rodada" : "Rodadas"}`}
                  {x.aplicadorId && nomes.has(x.aplicadorId) ? ` · De ${nomes.get(x.aplicadorId)}` : ""}
                </span>
                <button type="button" className="afty-passo" onClick={() => acoes.operar({ tipo: "condicao", alvo: c.id, entrada: { modo: "remover", condicao: { id: x.id, name: x.name } } })} aria-label={`Tirar ${nomeDaCondicao(x.name)}`} title={`Tirar ${nomeDaCondicao(x.name)}`}>
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
            {daAlma.map((n) => (
              <li key={`alma:${n}`} className="ec-condicao" data-origem="alma">
                <span className="ec-condicao-nome">{nomeDaCondicao(n)}</span>
                <span className="ec-condicao-meta">Estado da Alma</span>
              </li>
            ))}
          </ul>
        )}
        <NovaCondicao
          combatentes={combatentes} alvoId={c.id}
          imunes={extras.imunes} ativas={[...condicoes.map((x) => x.name), ...daAlma]}
          onAdicionar={(nome, aplicadorId) => acoes.operar({ tipo: "condicao", alvo: c.id, entrada: { modo: "adicionar", condicao: nome, ...(aplicadorId ? { aplicadorId } : {}) } })}
        />
      </Secao>

      <Secao titulo="Modificadores" icone={Crosshair} contagem={modificadores.filter(V.modificadorVisivel).length}>
        <ul className="ec-condicoes">
          {extras.passivos.map((m) => (
            <li key={m.id} className="ec-condicao" data-origem="passivo">
              <span className="ec-condicao-nome">{m.name}</span>
              <span className="ec-condicao-meta afty-base">{V.rotuloDoAlvo(m.stat)} {m.op === "set" ? `= ${m.value}` : `${m.value >= 0 ? "+" : ""}${m.value}`} · Passivo</span>
            </li>
          ))}
          {modificadores.filter(V.modificadorVisivel).map((m) => (
            <li key={m.id} className="ec-condicao">
              <span className="ec-condicao-nome">{m.name || m.stat}</span>
              <span className="ec-condicao-meta afty-base">
                {m.op === "set" ? `= ${m.value}` : `${m.value > 0 ? "+" : ""}${m.value}`} {V.rotuloDoAlvo(m.stat)}
                {m.duration?.kind === "rounds" ? ` · ${m.duration.rounds} ${m.duration.rounds === 1 ? "Rodada" : "Rodadas"}` : m.duration?.kind === "scene" ? " · Combate Inteiro" : ""}
                {m.aplicadorId && nomes.has(m.aplicadorId) ? ` · De ${nomes.get(m.aplicadorId)}` : ""}
              </span>
              <button type="button" className="afty-passo" onClick={() => passo((x) => V.emModificadorRemovido(x, m.id))} aria-label={`Tirar ${m.name || m.stat}`} title={`Tirar ${m.name || m.stat}`}>
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {extras.passivos.length + modificadores.filter(V.modificadorVisivel).length === 0 && <p className="ec-vazio-linha">Nenhum Modificador</p>}
        <NovoModificador onAdicionar={(m) => passo((x) => V.emModificadorAdicionado(x, m))} />
      </Secao>

      <Secao titulo="Ações" parte="acoes" icone={Swords} contagem={acoesDaFicha.length}>
        {acoesDoTurno.length > 0 && (
          <div className="ec-contadores ec-acoes-turno" role="group" aria-label="Ações do Turno">
            {acoesDoTurno.map(([tipo, max]) => (
              <Contador key={tipo} rotulo={TIPO_DE_ACAO[tipo]} usados={V.acoesUsadas252(cs, rodada, tipo)} max={max} onMudar={(v) => passo((x) => V.emAcoesUsadas(x, rodada, tipo, v))} />
            ))}
          </div>
        )}
        {acimaDoLimite.map((a) => <Aviso key={a.tipo}>{V.avisoAcimaDoLimite(a)}</Aviso>)}
        {acoesDaFicha.length === 0 ? <Vazio titulo="Nenhuma Ação na Ficha" /> : (
          <ul className="ec-acoes">
            {acoesDaFicha.map((a) => <LinhaDaAcao key={a.id ?? a.name} a={a} nomeDaCriatura={snap.name ?? c.nome} onRolar={(pedido) => rolar(comExplosaoEmCadeia(pedido, snap, a))} margemAtaque={snap.critMargins?.ataque} />)}
          </ul>
        )}
      </Secao>

      {habilidades.length > 0 && (
        <Secao titulo="Habilidades" icone={ScrollText} contagem={habilidades.length}>
          <ul className="ec-habilidades">
            {habilidades.map((h) => (
              <li key={h.id ?? h.name}>
                <DicaDeTexto titulo={h.name} texto={h.description || ""}>
                  <span className="ec-habilidade">{h.name}</span>
                </DicaDeTexto>
              </li>
            ))}
          </ul>
        </Secao>
      )}

      {doMestre && <div className="ec-p252-grade">
        <Secao titulo="Atributos Base" icone={Dna}>
          <dl className="ec-stats">
            {consulta.atributos.map((a) => <div key={a.id} className="ec-stat"><dt>{a.nome}</dt><dd className="afty-valor">{a.valor} <small>({comSinal(a.mod)})</small></dd></div>)}
          </dl>
        </Secao>

        {consulta.pericias.length > 0 && (
          <Secao titulo="Perícias" icone={Target} contagem={consulta.pericias.length}>
            <dl className="ec-stats">
              {consulta.pericias.map((p) => (
                <div key={p.id} className="ec-stat">
                  <dt>{p.nome}</dt>
                  <dd className="afty-valor"><BotaoDeRolar titulo={`Rolar ${p.nome}`} onClick={pedeTeste(p.nome, p.mod)}>{comSinal(p.mod)}</BotaoDeRolar></dd>
                </div>
              ))}
            </dl>
          </Secao>
        )}

        {consulta.niveis.length > 0 && (
          <Secao titulo="Níveis de Aptidão" icone={Sparkles}>
            <dl className="ec-stats">
              {consulta.niveis.map((n) => <div key={n.id} className="ec-stat"><dt>{n.nome}</dt><dd className="afty-valor">{n.nivel}</dd></div>)}
            </dl>
          </Secao>
        )}
      </div>}

      {doMestre && [["Aptidões Amaldiçoadas", consulta.aptidoes], ["Características", consulta.caracteristicas], ["Dotes Gerais", consulta.dotes], ["Treinamentos", consulta.treinos]]
        .filter(([, itens]) => itens.length > 0).map(([nome, itens]) => (
          <Secao key={nome} titulo={nome} icone={ScrollText} contagem={itens.length}>
            <ul className="ec-acoes">{itens.map((x) => <LinhaDaConsulta key={x.id} item={x} />)}</ul>
          </Secao>
        ))}

      {doMestre && consulta.notas && (
        <Secao titulo="Notas do Narrador" icone={StickyNote}>
          <p className="afty-base m-0! text-[13px] leading-relaxed whitespace-pre-wrap">{consulta.notas}</p>
        </Secao>
      )}
    </div>
  );
}

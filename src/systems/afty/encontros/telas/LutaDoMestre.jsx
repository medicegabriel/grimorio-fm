import React, { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft, UserPlus, Settings, RotateCw, SkipForward, Flag, PanelRightClose, PanelRightOpen, MoreHorizontal,
  Skull, CircleSlash, Trash2, ScrollText, Inbox, History, Undo2, Check, X, Swords, Heart, Activity, Clock, Users,
  ListOrdered, FileText, RefreshCw, Dices, Layers, Link2,
} from "lucide-react";

import { TIPO, MOTOR, ehLigado, estadoDoCombatente, fichaDoCombatente } from "../modelo";
import { aliadosDisponiveis, avisosDoPedido, esperaOMestre, mensagemDaOperacao, ROTULO_OPERACAO, turnoEmCursoDe } from "../operacoes";
import { LOG_TIPOS, LADO } from "../afty-encontro";
import { dadosVidaDoConteudo } from "../../ficha/ficha-conteudo-uso";
import { cdParaEstabilizar } from "../../ficha/ficha-morte-mesa";
import {
  Retrato, RotuloLado, BarraCurta, Aviso, CampoNumero, SeletorDeVisao, MarcaDeVisao, Dialogo, Confirmar, Trilha, Vazio,
} from "./pecas-encontro";
import { useFaixaDeLargura, contagem, larguraDosNumeros } from "./pecas-dados";
import PainelCriatura252 from "./PainelCriatura252";
import AdicionarCombatentes from "./AdicionarCombatentes";

/**
 * ============================================================
 * A LUTA DO MESTRE EM TRÊS COLUNAS (etapa 6a, 2026-11-17)
 * ============================================================
 *   esquerda  a ORDEM: iniciativa, Vida e PE de cada um e a seleção de vários (a
 *             barra de ações em grupo aparece embaixo). O campo de Dano e Cura por
 *             linha saiu (autor, 2026-11-17, "fica efetivamente bem feia"): o dano
 *             vai pela seleção com a barra de grupo, ou pela Vida da Ficha ("-12").
 *   meio      o ESCOLHIDO: a Ficha G2 inteira (modo embutido) para a ficha do
 *             Afty e do Player, o painel da 2.5.2 para a criatura do `/`.
 *   direita   o REGISTRO, recolhível: o que aconteceu, os pedidos e o Histórico
 *             com Desfazer.
 *
 * Sem escolha, o meio segue a VEZ. Clicar numa linha prende o meio nela até o
 * próximo Próximo Turno.
 *
 * ⚠ A LARGURA É A DA TELA DO ENCONTRO, medida por `ResizeObserver`
 * (`useFaixaDeLargura`), e não por `@container`: a coluna do meio carrega a Ficha
 * G2, cujo painel de fontes é `position: fixed` e sairia deslocado dentro de um
 * contêiner. Até 760 px a tela vira três painéis com uma faixa de troca (Ordem,
 * Ficha, Registro). De 760 a 1180, duas colunas e o Registro por cima.
 *
 * O MAPA DO VTT (T-19, 2026-12-13) reaproveita daqui as três colunas, a barra de
 * grupo, o diálogo de Reforços e a confirmação de tirar do Encontro, exportados.
 * Quem os monta no mapa é o `EncontroTela.jsx`.
 * ============================================================
 */

/* Carregada sob demanda, como no `AftyFicha.jsx`: o pedaço da G2 só baixa quando alguém abre uma ficha. */
const AftyFichaG2 = lazy(() => import("../../ficha/AftyFichaG2"));

const FAIXAS = [["estreita", 0], ["media", 760], ["larga", 1180]];

const TIPO_DO_COMBATENTE = (c) => (c.tipo === TIPO.PERSONAGEM ? "Personagem"
  : c.tipo === TIPO.MARCADOR ? "Sem Ficha"
    : c.motor === MOTOR.M252 ? "Criatura da 2.5.2" : "Criatura do Afty");

const ICONE_DO_REGISTRO = {
  [LOG_TIPOS.RODADA]: Clock, [LOG_TIPOS.TURNO]: SkipForward, [LOG_TIPOS.DANO]: Swords,
  [LOG_TIPOS.CURA]: Heart, [LOG_TIPOS.CONDICAO]: Activity,
};

const PAPEL_ROTULO = { mestre: "Mestre", jogador: "Jogador", sistema: "Aceite Automático", espectador: "Espectador" };
const MOTIVO_ROTULO = { mudou: "Mudou Depois", foraDoLimite: "Passa do Limite", semCalculo: "Sem Cálculo" };

const hora = (t) => (t ? new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "");

/* ============================================================ */
/* O TOPO                                                        */
/* ============================================================ */

function MenuMais({ itens }) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef(null);
  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => { if (!raiz.current?.contains(e.target)) setAberto(false); };
    const esc = (e) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);
  return (
    <span className="ec-menu" ref={raiz}>
      <button type="button" className="afty-botao ec-icone" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((v) => !v)} aria-label="Mais Ações" title="Mais Ações">
        <MoreHorizontal aria-hidden="true" />
      </button>
      {aberto && (
        <span className="ec-menu-lista" role="menu">
          {itens.filter(Boolean).map((it) => {
            const Icone = it.icone;
            return (
              <button key={it.rotulo} type="button" role="menuitem" className="ec-menu-item" data-separado={it.separado ? "sim" : undefined} disabled={it.desabilitado || undefined} onClick={() => { setAberto(false); it.onClick?.(); }}>
                <Icone aria-hidden="true" />{it.rotulo}
              </button>
            );
          })}
        </span>
      )}
    </span>
  );
}

/* `itensDoMapa` (T-19): os botões do VTT (Mapa, Criar Cena, Importar Mapa). Sem o VTT vem vazio e o topo é o de sempre. */
function TopoDaLuta({ encontro, ativo, faixa, onVoltar, acoes, onReforcos, onConfig, onEncerrar, registroAberto, onRegistro, acoesSala = null, trilha = null, itensDoMapa = [] }) {
  const estreita = faixa === "estreita";
  return (
    <header className="ec-topo">
      {!trilha && (
        <button type="button" className="afty-botao ec-icone" onClick={onVoltar} aria-label="Voltar aos Encontros" title="Voltar aos Encontros">
          <ArrowLeft aria-hidden="true" />
        </button>
      )}
      <div className="ec-topo-titulo">
        <Trilha itens={trilha} />
        <h1 className="ec-titulo" title={encontro.nome}>{encontro.nome}</h1>
        <p className="ec-subtitulo">
          <span>Rodada <b className="afty-valor">{encontro.rodada}</b></span>
          {ativo ? <span className="ec-vez-de">Vez de <b title={ativo.nome}>{ativo.nome}</b></span> : <span>Ninguém na Vez</span>}
        </p>
      </div>
      <div className="ec-topo-acoes">
        {acoesSala}
        {!estreita && itensDoMapa.map(({ rotulo, icone: Icone, onClick, desabilitado }) => (
          <button key={rotulo} type="button" className="afty-botao" onClick={onClick} disabled={desabilitado}><Icone aria-hidden="true" />{rotulo}</button>
        ))}
        {!estreita && <button type="button" className="afty-botao" onClick={onReforcos}><UserPlus aria-hidden="true" />Reforços</button>}
        {!estreita && <button type="button" className="afty-botao" onClick={acoes.novaRodada} title="Encerra os turnos que faltam e vira a rodada"><RotateCw aria-hidden="true" />Nova Rodada</button>}
        <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={acoes.proximoTurno}>
          <SkipForward aria-hidden="true" />{estreita ? "Próximo" : "Próximo Turno"}
        </button>
        {!estreita && <button type="button" className="afty-botao ec-icone" onClick={onConfig} aria-label="Configurações do Encontro" title="Configurações do Encontro"><Settings aria-hidden="true" /></button>}
        {faixa === "media" && (
          <button type="button" className="afty-botao ec-icone" aria-pressed={registroAberto} onClick={onRegistro} aria-label="Registro" title="Registro">
            {registroAberto ? <PanelRightClose aria-hidden="true" /> : <PanelRightOpen aria-hidden="true" />}
          </button>
        )}
        {!estreita && <span className="ec-topo-sep" aria-hidden="true" />}
        {!estreita && <button type="button" className="afty-botao" data-afty-tom="perigo" onClick={onEncerrar}><Flag aria-hidden="true" />Encerrar</button>}
        {estreita && (
          <MenuMais itens={[
            ...itensDoMapa,
            { rotulo: "Reforços", icone: UserPlus, onClick: onReforcos },
            { rotulo: "Nova Rodada", icone: RotateCw, onClick: acoes.novaRodada },
            { rotulo: "Configurações", icone: Settings, onClick: onConfig },
            { rotulo: "Encerrar Encontro", icone: Flag, onClick: onEncerrar, separado: true },
          ]} />
        )}
      </div>
    </header>
  );
}

/* ============================================================ */
/* A ORDEM                                                       */
/* ============================================================ */

function LinhaDaOrdem({ c, fichas, resumo, erro, vez, foco, selecionado, piso = null, onFocar, onSelecionar }) {
  // Sem cálculo, o resumo degrada (máximos 0) e a barra mentiria: a linha mostra o aviso no lugar dela.
  const temNumero = !!resumo && c.tipo !== TIPO.MARCADOR && !erro;
  const fora = c.flags.abatido ? "abatido" : c.flags.foraDaOrdem ? "ordem" : undefined;
  const ficha = c.motor === MOTOR.M252 ? c.snapshot : fichaDoCombatente(c, fichas); // o personagem é ligado: a ficha vem de fora
  return (
    <li className="ec-fila" data-vez={vez ? "sim" : undefined} data-foco={foco ? "sim" : undefined} data-selecionado={selecionado ? "sim" : undefined} data-fora={fora}>
      <label className="ec-caixa" title={selecionado ? "Tirar da Seleção" : "Selecionar"}>
        <input type="checkbox" checked={selecionado} onChange={(e) => onSelecionar(c.id, e.nativeEvent.shiftKey)} aria-label={`Selecionar ${c.nome}`} />
      </label>
      <button type="button" className="ec-fila-corpo" onClick={() => onFocar(c.id)} aria-current={foco ? "true" : undefined}>
        <span className="ec-ini afty-valor" title="Iniciativa">{c.iniciativa.total}</span>
        <Retrato url={ficha?.portraitUrl} foco={ficha?.portraitFocus} nome={c.nome} tamanho="sm" />
        <span className="ec-fila-texto">
          <span className="ec-fila-nome" title={c.nome}>{c.nome}</span>
          <span className="ec-fila-meta">
            <RotuloLado lado={c.flags.lado} />
            {c.flags.abatido && <span className="ec-estado"><Skull aria-hidden="true" />Abatido</span>}
            {!c.flags.abatido && c.flags.foraDaOrdem && <span className="ec-estado"><CircleSlash aria-hidden="true" />Fora da Ordem</span>}
            <MarcaDeVisao visao={c.visao} />
            {piso && <span className="ec-estado ec-piso" title={`Piso: ${piso}`}><Layers aria-hidden="true" /><span>{piso}</span></span>}
          </span>
        </span>
        {vez && <span className="afty-chip" data-afty-tom="destaque">Vez</span>}
      </button>
      {temNumero ? (
        <div className="ec-fila-barras">
          <BarraCurta tipo="pv" rotulo="PV" atual={resumo.pv} max={resumo.pvMax} temp={resumo.pvTemp} />
          {resumo.peMax > 0 && <BarraCurta tipo="pe" rotulo="PE" atual={resumo.pe} max={resumo.peMax} temp={resumo.peTemp} />}
        </div>
      ) : erro ? (
        <div className="ec-fila-erro"><Aviso>{erro}</Aviso></div>
      ) : null}
    </li>
  );
}

/* `outroPiso` (só o mapa do Mestre passa): o nome do piso de quem não está no piso aberto, por id. `lugarDoTopo` é o cabeçalho
   do cartão flutuante do mapa, que já tem o nome: a contagem e a caixa de todos vão para ele, e a lista rola até quem está na vez. */
export function ColunaOrdem({ encontro, derivado, focoId, selecionados, outroPiso = null, lugarDoTopo = null, fichas, onFocar, onSelecionar, onSelecionarTodos }) {
  const todos = derivado.ordem.filter((c) => c.tipo !== TIPO.MARCADOR);
  const todosMarcados = todos.length > 0 && todos.every((c) => selecionados.has(c.id));
  const lista = useRef(null);
  useLayoutEffect(() => {
    if (lugarDoTopo) lista.current?.querySelector("[data-vez]")?.scrollIntoView({ block: "center" });
  }, [lugarDoTopo, encontro.ativoId]);
  const resumo = (
    <>
      <span className="ec-contagem">{derivado.elegiveis.length} de {contagem(derivado.total, "Combatente", "Combatentes")}</span>
      <label className="ec-caixa ec-caixa-todos" title="Selecionar Todos com Ficha">
        <input type="checkbox" checked={todosMarcados} onChange={() => onSelecionarTodos(!todosMarcados)} aria-label="Selecionar Todos com Ficha" disabled={!todos.length} />
      </label>
    </>
  );
  return (
    <section className="ec-coluna ec-ordem" aria-label="Ordem de Iniciativa">
      {lugarDoTopo ? createPortal(resumo, lugarDoTopo) : (
        <div className="ec-coluna-topo">
          <h2 className="afty-card-titulo" data-afty-linha><ListOrdered aria-hidden="true" />Ordem</h2>
          {resumo}
        </div>
      )}
      {derivado.ordem.length === 0 ? (
        <Vazio icone={Users} titulo="Nenhum Combatente" />
      ) : (
        <ol ref={lista} className="ec-fila-lista" style={lugarDoTopo ? larguraDosNumeros(Object.values(derivado.resumos)) : undefined}>
          {derivado.ordem.map((c) => (
            <LinhaDaOrdem
              key={c.id} c={c} fichas={fichas}
              resumo={derivado.resumos[c.id]} erro={derivado.erros[c.id]}
              vez={c.id === encontro.ativoId} foco={c.id === focoId} selecionado={selecionados.has(c.id)} piso={outroPiso?.[c.id]}
              onFocar={onFocar} onSelecionar={onSelecionar}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

/* ============================================================ */
/* A BARRA DE AÇÕES EM GRUPO                                     */
/* ============================================================ */

const VERBOS_DE_GRUPO = [
  ["dano", "Dano", "dano"], ["danoMetade", "Dano pela Metade", "dano"], ["cura", "Cura", "cura"],
  ["gastarPe", "Gastar PE"], ["recuperarPe", "Recuperar PE"],
];

/* `tiposDeDano` só vem com ficha do Eclesiastes na seleção, e `rolagem` é a última de dano de Feitiço do combatente em
   foco (P6 do Conjurador). Com um tipo escolhido, o Dano abate a RD do alvo, menos a ignorada. */
function BarraDeGrupo({ ids, nomes, eclesiastes, tiposDeDano = [], rolagem = null, acoes, onLimpar }) {
  const [valor, setValor] = useState("");
  const [tipoDano, setTipoDano] = useState("");
  const [ignoraRD, setIgnoraRD] = useState("");
  const [resultado, setResultado] = useState(null);
  // `false`, `true` (o descanso de sempre) ou "curto" e "longo", quando há ficha do Eclesiastes na seleção.
  const [descansar, setDescansar] = useState(false);
  const n = Math.max(0, Math.trunc(Number(valor) || 0));
  const rotuloDoDescanso = typeof descansar === "string" ? `Descanso ${descansar === "curto" ? "Curto" : "Longo"}` : "Descansar";
  const ehDano = (acao) => acao === "dano" || acao === "danoMetade";
  const roda = (acao, entradaDada) => {
    const entrada = entradaDada ?? (ehDano(acao) && tipoDano && tiposDeDano.length
      ? { tipoDano, ignoraRD: Math.max(0, Math.trunc(Number(ignoraRD) || 0)) } : undefined);
    const r = acoes.emGrupo(acao, n, ids, entrada);
    const ok = (r?.resultados ?? []).filter((x) => x.ok).length;
    const falhas = (r?.resultados ?? []).filter((x) => !x.ok);
    const rotulo = entrada?.descanso ? `Descanso ${entrada.descanso === "curto" ? "Curto" : "Longo"}` : ROTULO_OPERACAO[acao];
    const frase = `${rotulo} em ${contagem(ok, "Combatente", "Combatentes")}.`
      + (falhas.length ? ` ${contagem(falhas.length, "Ficou", "Ficaram")} de Fora (${[...new Set(falhas.map((f) => f.erro))].join(", ")})` : "");
    setResultado({ frase, falhou: falhas.length > 0 });
    if (acao !== "descansar") setValor("");
    // O tipo e a RD ignorada são daquele golpe: o próximo dano não herda a penetração.
    if (ehDano(acao)) { setTipoDano(""); setIgnoraRD(""); }
  };
  /* O pulso do Dano Contínuo não passa pela RD, que vale só para o dano inicial do Feitiço: ele vem sem tipo. */
  const puxaDaRolagem = () => {
    const { parte, tipoDano: tipo, ignoraRD: ignorada } = rolagem.feiticoEcl ?? rolagem.golpePessoal ?? rolagem.ataqueEcl;
    setValor(String(rolagem.total));
    setTipoDano(parte === "pulso" ? "" : tipo);
    setIgnoraRD(parte === "pulso" || !ignorada ? "" : String(ignorada));
  };
  return (
    <div className="ec-grupo" role="region" aria-label="Ações em Grupo">
      <span className="ec-grupo-conta"><b>{ids.length}</b> {ids.length === 1 ? "Selecionado" : "Selecionados"}</span>
      <input
        type="text" inputMode="numeric" className="ec-campo ec-campo-num" value={valor} placeholder="0" data-largura="media"
        onChange={(e) => setValor(e.target.value.replace(/[^\d]/g, ""))}
        onKeyDown={(e) => { if (e.key === "Enter" && n) roda("dano"); if (e.key === "Escape") setValor(""); }}
        aria-label="Valor da Ação em Grupo"
      />
      <span className="ec-grupo-verbos">
        {VERBOS_DE_GRUPO.map(([acao, rotulo, tom]) => (
          <button key={acao} type="button" className="afty-botao" data-afty-tom={tom} disabled={!n} onClick={() => roda(acao)}>{rotulo}</button>
        ))}
        {eclesiastes ? (
          <>
            <button type="button" className="afty-botao" onClick={() => setDescansar("curto")}>Descanso Curto</button>
            <button type="button" className="afty-botao" onClick={() => setDescansar("longo")}>Descanso Longo</button>
          </>
        ) : <button type="button" className="afty-botao" onClick={() => setDescansar(true)}>Descansar</button>}
      </span>
      <button type="button" className="afty-botao" onClick={onLimpar}><X aria-hidden="true" />Limpar</button>
      {tiposDeDano.length > 0 && (
        <span className="ec-grupo-rd">
          <label className="ec-rotulado ec-rotulado-linha">
            <span>Tipo</span>
            <select className="ec-campo" value={tipoDano} onChange={(e) => setTipoDano(e.target.value)} aria-label="Tipo de Dano">
              <option value="">Sem Tipo</option>
              {tiposDeDano.map((t) => <option key={t.tipo} value={t.tipo}>{t.label}</option>)}
            </select>
          </label>
          <label className="ec-rotulado ec-rotulado-linha">
            <span>Ignora RD</span>
            <input
              type="text" inputMode="numeric" className="ec-campo ec-campo-num" value={ignoraRD} placeholder="0" data-largura="media"
              onChange={(e) => setIgnoraRD(e.target.value.replace(/[^\d]/g, ""))} disabled={!tipoDano} aria-label="Ignora RD"
            />
          </label>
          <button
            type="button" className="afty-botao" disabled={!rolagem} onClick={puxaDaRolagem}
            title={rolagem ? `${rolagem.rotulo}: ${rolagem.total}` : undefined}
          >
            <Dices aria-hidden="true" />Puxar da Rolagem
          </button>
        </span>
      )}
      {resultado && <p className="ec-grupo-resultado" data-falhou={resultado.falhou ? "sim" : undefined} role="status">{resultado.frase}</p>}
      {descansar && (
        <Confirmar
          titulo={`${rotuloDoDescanso}${eclesiastes ? " em" : ""} ${contagem(ids.length, "Combatente", "Combatentes")}?`}
          rotulo={rotuloDoDescanso}
          onCancelar={() => setDescansar(false)}
          onConfirmar={() => { const descanso = descansar; setDescansar(false); roda("descansar", typeof descanso === "string" ? { descanso } : undefined); }}
        >
          {eclesiastes
            ? <p className="ec-texto">{nomes.join(", ")}</p>
            : <p className="ec-texto">Vida, PE e Alma voltam ao máximo em {nomes.join(", ")}. A criatura da 2.5.2 perde condições e modificadores.</p>}
        </Confirmar>
      )}
    </div>
  );
}

/* A BARRA DE GRUPO DO ECLESIASTES (P6): os tipos de dano da ficha da edição selecionada, e a última rolagem de dano de
   Feitiço do combatente em foco, que o botão Puxar da Rolagem usa. */
function dadosDoGrupo(ids, escolhido, derivado, mundo) {
  const alvoEcl = ids.map((id) => derivado.derivados[id]).find((d) => d?.eclesiastes);
  const tiposDeDano = alvoEcl?.defesasDano?.linhas?.filter((l) => l.tipo !== "alma") ?? [];
  const rolagemDoFoco = alvoEcl && escolhido
    ? estadoDoCombatente(escolhido, mundo.sessoes)?.log?.find((r) => r.tipo === "dano" && r.tom === "dano"
      && (r.feiticoEcl || r.golpePessoal || r.ataqueEcl)) ?? null
    : null;
  return { alvoEcl, tiposDeDano, rolagemDoFoco };
}

export function GrupoDoEncontro({ ids, escolhido, encontro, derivado, mundo, acoes, onLimpar }) {
  const { alvoEcl, tiposDeDano, rolagemDoFoco } = dadosDoGrupo(ids, escolhido, derivado, mundo);
  return (
    <BarraDeGrupo
      ids={ids}
      nomes={ids.map((id) => encontro.combatentes.find((c) => c.id === id)?.nome).filter(Boolean)}
      eclesiastes={!!alvoEcl}
      tiposDeDano={tiposDeDano}
      rolagem={rolagemDoFoco}
      acoes={acoes}
      onLimpar={onLimpar}
    />
  );
}

/* ============================================================ */
/* O ESCOLHIDO                                                   */
/* ============================================================ */

function CabecaDoEscolhido({ c, ficha, vez, acoes, onRemover }) {
  return (
    <div className="ec-escolhido">
      <Retrato url={ficha?.portraitUrl} foco={ficha?.portraitFocus} nome={c.nome} tamanho="md" />
      <div className="ec-escolhido-texto">
        <h2 className="ec-escolhido-nome" title={c.nome} data-parte="cabeca" tabIndex={-1}>{c.nome}</h2>
        <p className="ec-escolhido-meta">
          <RotuloLado lado={c.flags.lado} />
          <span>{TIPO_DO_COMBATENTE(c)}</span>
          {vez && <span className="afty-chip" data-afty-tom="destaque">Vez</span>}
        </p>
      </div>
      <div className="ec-escolhido-controles">
        <label className="ec-rotulado ec-rotulado-linha">
          <span>Iniciativa</span>
          <CampoNumero valor={c.iniciativa.total} rotulo={`Iniciativa de ${c.nome}`} onConfirmar={(v) => acoes.definirIniciativa(c.id, v)} />
        </label>
        <button type="button" className="ec-alternar" aria-pressed={c.flags.abatido} onClick={() => acoes.definirFlag(c.id, "abatido", !c.flags.abatido)}>
          <Skull aria-hidden="true" />Abatido
        </button>
        <button type="button" className="ec-alternar" aria-pressed={c.flags.foraDaOrdem} onClick={() => acoes.definirFlag(c.id, "foraDaOrdem", !c.flags.foraDaOrdem)}>
          <CircleSlash aria-hidden="true" />Fora da Ordem
        </button>
        {c.tipo !== TIPO.PERSONAGEM && <SeletorDeVisao visao={c.visao} compacto onEscolher={(v) => acoes.definirVisao(c.id, v)} />}
        <button type="button" className="afty-botao ec-icone ec-remover" onClick={onRemover} aria-label={`Tirar ${c.nome} do Encontro`} title={`Tirar ${c.nome} do Encontro`}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

/* A coluna da Ficha mede a si mesma: abaixo de 1120 px a placa da G2 usa o leiaute que a Ficha sozinha usa abaixo de 1120 px de
   janela (os recursos descem para a segunda fileira). Sem isto, numa coluna de 760 px dentro de uma janela de 1440 px, o nome
   passava por cima da Vida. */
function FichaEmbutida({ children }) {
  const ref = useRef(null);
  const largura = useFaixaDeLargura(ref, [["estreita", 0], ["larga", 1120]]);
  return <div ref={ref} className="ec-g2" data-largura={largura}>{children}</div>;
}

/* `comTema`: no mapa, a Ficha abre com o tema do dono. Na lista do Encontro fica no padrão. */
export function PainelDoEscolhido({ c, encontro, derivado, mundo, acoes, onRemover, aoLigarFicha = null, comTema = false }) {
  if (!c) return <Vazio icone={FileText} titulo="Escolha um Combatente na Ordem" />;
  const estado = estadoDoCombatente(c, mundo.sessoes);
  const ficha = fichaDoCombatente(c, mundo.fichas);
  const erro = derivado.erros[c.id];
  let corpo;
  if (c.tipo === TIPO.MARCADOR) {
    corpo = (
      <section className="afty-card ec-secao">
        <Vazio icone={Users} titulo="Combatente sem Ficha">
          {aoLigarFicha && <button type="button" className="afty-botao" onClick={() => aoLigarFicha(c.id)}><Link2 aria-hidden="true" />Ligar Ficha</button>}
        </Vazio>
      </section>
    );
  } else if (ehLigado(c) && !ficha) {
    corpo = <section className="afty-card ec-secao"><Aviso>A ficha de {c.nome} não está mais no grimório</Aviso></section>;
  } else if (c.motor === MOTOR.M252) {
    corpo = (
      <PainelCriatura252
        combatente={c} derivado={derivado.derivados[c.id]} estado={estado} resumo={derivado.resumos[c.id]}
        combatentes={encontro.combatentes} acoes={acoes} doMestre rodada={encontro.rodada}
      />
    );
  } else if (erro || !estado) {
    corpo = <section className="afty-card ec-secao"><Aviso>Ficha sem Cálculo: {erro ?? "sessão ausente"}</Aviso></section>;
  } else {
    const alvos = aliadosDisponiveis(mundo, c, derivado).map(({ c: aliado, sessao, derived }) => ({
      id: aliado.id, nome: aliado.nome, cdMedicina: cdParaEstabilizar(sessao), rolagens: sessao.log ?? [], condicoes: derived.condicoes.lista,
      dadosVida: dadosVidaDoConteudo(sessao, derived), conflitoImpacto: derived.defesasDano.porTipo.im.conflito,
      conflitosDano: Object.values(derived.defesasDano.porTipo).filter((d) => d.conflito).map((d) => ({ tipo: d.tipo, label: d.label })),
      podeReceberEnergiaReversa: sessao.vital?.estado !== "morto" && derived.origemEstruturalId !== "maldicao",
    }));
    corpo = (
      <FichaEmbutida>
        <Suspense fallback={null}>
        <AftyFichaG2
          key={c.id}
          creature={ficha}
          comTema={comTema}
          sessao={estado}
          onSessao={(passo) => acoes.sessao(c.id, passo)}
          alvos={alvos}
          onOperacaoAlvo={(id, fn) => acoes.comAlvo(c.id, id, fn)}
          onOperacaoGrupo={(ids, fn) => acoes.comGrupo(c.id, ids, fn)}
          voceId={c.id}
          turnoEmCurso={turnoEmCursoDe(mundo)}
          onVoltar={() => {}}
          onEditar={() => {}}
        />
        </Suspense>
      </FichaEmbutida>
    );
  }
  return (
    <>
      <CabecaDoEscolhido c={c} ficha={c.motor === MOTOR.M252 ? c.snapshot : ficha} vez={c.id === encontro.ativoId} acoes={acoes} onRemover={onRemover} />
      {derivado.desatualizados?.[c.id] && (
        <Aviso acao={(
          <button type="button" className="afty-botao" onClick={() => acoes.atualizarFicha(c.id)} title={`Trazer a ficha nova de ${c.nome} para a luta`}>
            <RefreshCw aria-hidden="true" />Atualizar da Ficha
          </button>
        )}>
          A ficha de {c.nome} mudou na biblioteca
        </Aviso>
      )}
      {corpo}
    </>
  );
}

/* ============================================================ */
/* O REGISTRO                                                    */
/* ============================================================ */

export function ListaDoRegistro({ log }) {
  if (!log.length) return <Vazio icone={ScrollText} titulo="Nada Registrado Ainda" />;
  const itens = [];
  let rodada = null;
  for (const e of log) {
    if (e.rodada !== rodada) {
      rodada = e.rodada;
      itens.push(<li key={`r${rodada}:${e.id}`} className="ec-reg-rodada">Rodada {rodada}</li>);
    }
    const Icone = ICONE_DO_REGISTRO[e.tipo] ?? ScrollText;
    itens.push(
      <li key={e.id} className="ec-reg" data-tipo={e.tipo} data-pedido={e.pedido}>
        <Icone aria-hidden="true" />
        <span className="ec-reg-texto">{e.mensagem}</span>
        <time className="ec-reg-hora">{hora(e.em)}</time>
      </li>,
    );
  }
  return <ol className="ec-reg-lista">{itens}</ol>;
}

/* O personagem de um jogador da Sala: quem responde é ele, e o Mestre aceita no lugar dele (jogador ausente, ou a vez dele demora). */
const doJogador = (alvo) => alvo?.tipo === TIPO.PERSONAGEM && !!alvo?.dono?.conta;
const valorDoPedido = (p) => (p.entrada?.valor != null ? ` ${Math.max(0, Math.trunc(Number(p.entrada.valor) || 0))}` : "");
const PEDIDOS_NO_MAPA = 2;

/** Os pedidos que esperam o Mestre, por cima do mapa. Os que esperam um jogador ficam só na aba Pedidos do Registro. */
export function PedidosNoMapa({ pedidos, encontro, acoes }) {
  const achar = (id) => encontro.combatentes.find((c) => c.id === id);
  const meus = pedidos.filter((p) => !doJogador(achar(p.alvo)));
  const resto = meus.length - PEDIDOS_NO_MAPA;
  return (
    <>
      {meus.slice(0, PEDIDOS_NO_MAPA).map((p) => {
        const conferir = avisosDoPedido(p);
        if (esperaOMestre(p) && !conferir.length) conferir.push("Conferir Ataque");
        const de = achar(p.autor?.combatente)?.nome ?? PAPEL_ROTULO[p.autor?.papel] ?? "Jogador";
        return (
          <Aviso key={p.id} tom="neutro" icone={Inbox} acao={(
            <>
              <button type="button" className="afty-botao" data-afty-tom="cura" onClick={() => acoes.aceitar(p.id)}>Aceitar</button>
              <button type="button" className="afty-botao" onClick={() => acoes.recusar(p.id)}>Recusar</button>
            </>
          )}>
            {`Pedido de ${ROTULO_OPERACAO[p.tipo] ?? "Operação"}${valorDoPedido(p)}: ${de} em ${achar(p.alvo)?.nome ?? "Combatente"}${conferir.length ? ` (${conferir.join(", ")})` : ""}`}
          </Aviso>
        );
      })}
      {resto > 0 && <Aviso tom="neutro" icone={Inbox}>{`Mais ${contagem(resto, "Pedido", "Pedidos")} no Registro`}</Aviso>}
    </>
  );
}

function ListaDePedidos({ pedidos, encontro, acoes }) {
  if (!pedidos.length) return <Vazio icone={Inbox} titulo="Nenhum Pedido Pendente" />;
  return (
    <ul className="ec-pedidos">
      {pedidos.map((p) => {
        const alvo = encontro.combatentes.find((c) => c.id === p.alvo);
        const de = encontro.combatentes.find((c) => c.id === p.autor?.combatente);
        return (
          <li key={p.id} className="ec-pedido">
            <p className="ec-pedido-texto"><b>{ROTULO_OPERACAO[p.tipo] ?? "Operação"}{valorDoPedido(p)}</b> em {alvo?.nome ?? "Combatente"}</p>
            <p className="ec-pedido-meta">De {de?.nome ?? PAPEL_ROTULO[p.autor?.papel] ?? "Jogador"} · {hora(p.quando)}</p>
            {avisosDoPedido(p).map((a) => <Aviso key={a}>{a}</Aviso>)}
            {esperaOMestre(p) && !avisosDoPedido(p).length && <Aviso>Conferir Ataque</Aviso>}
            <span className="ec-pedido-botoes">
              <button type="button" className="afty-botao" data-afty-tom="cura" onClick={() => acoes.aceitar(p.id)}><Check aria-hidden="true" />{doJogador(alvo) ? "Aceitar pelo Jogador" : "Aceitar"}</button>
              <button type="button" className="afty-botao" onClick={() => acoes.recusar(p.id)}><X aria-hidden="true" />Recusar</button>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ListaDoHistorico({ historico, acoes }) {
  const [falhas, setFalhas] = useState({});
  const [limpar, setLimpar] = useState(false);
  if (!historico.length) return <Vazio icone={History} titulo="Nenhuma Mudança de Outra Pessoa" />;
  return (
    <>
    <div className="ec-hist-topo">
      <button type="button" className="afty-botao" onClick={() => setLimpar(true)}><Trash2 aria-hidden="true" />Limpar Histórico</button>
    </div>
    {limpar && (
      <Confirmar
        titulo="Limpar o Histórico?" rotulo="Limpar Histórico"
        onCancelar={() => setLimpar(false)}
        onConfirmar={() => { setLimpar(false); acoes.limparHistorico(); }}
      >
        <p className="ec-texto">As entradas saem da lista e não dá mais para desfazê-las por aqui.</p>
      </Confirmar>
    )}
    <ul className="ec-hist">
      {historico.map((op) => {
        const falha = falhas[op.id];
        const desfazivel = !op.desfeita && op.tipo !== "desfazer";
        return (
          <li key={`${op.combatente.id}:${op.id}`} className="ec-hist-item" data-desfeita={op.desfeita ? "sim" : undefined}>
            <p className="ec-hist-texto">{mensagemDaOperacao(op, op.combatente)}</p>
            <p className="ec-hist-meta">{PAPEL_ROTULO[op.autor?.papel] ?? "Outra Pessoa"} · {hora(op.quando)}</p>
            {op.desfeita ? <span className="afty-chip">Desfeita</span> : desfazivel && (
              <button
                type="button" className="afty-botao ec-hist-desfazer"
                onClick={() => {
                  const r = acoes.desfazer(op.combatente.id, op.id);
                  setFalhas((f) => ({ ...f, [op.id]: r?.ok ? null : r }));
                }}
              >
                <Undo2 aria-hidden="true" />Desfazer
              </button>
            )}
            {falha && (
              <Aviso onFechar={() => setFalhas((f) => ({ ...f, [op.id]: null }))}>
                {falha.erro === "Não Fecha"
                  ? `Não Fecha: ${(falha.conflitos ?? []).map((x) => `${x.caminho?.join(".") || "Estado"} (${MOTIVO_ROTULO[x.motivo] ?? x.motivo})`).join(", ")}`
                  : falha.erro}
              </Aviso>
            )}
          </li>
        );
      })}
    </ul>
    </>
  );
}

export function ColunaRegistro({ encontro, derivado, acoes, onRecolher, recolhivel, painelSala = null }) {
  const [aba, setAba] = useState("registro");
  const abas = [
    { id: "registro", rotulo: "Registro", icone: ScrollText, n: encontro.log.length },
    { id: "pedidos", rotulo: "Pedidos", icone: Inbox, n: derivado.pedidos.length },
    { id: "historico", rotulo: "Histórico", icone: History, n: derivado.historico.length },
    // A Sala online (etapa 7c): o Registro dela com o chat e a rolagem escondida. Quem monta é a página da Sala.
    ...(painelSala ? [{ id: "sala", rotulo: "Sala", icone: Users, n: 0 }] : []),
  ];
  return (
    <section className="ec-coluna ec-registro" aria-label="Registro do Encontro">
      <div className="ec-coluna-topo">
        <div className="ec-abas-mini" role="tablist" aria-label="Registro">
          {abas.map((a) => {
            const Icone = a.icone;
            return (
              <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} className="ec-aba-mini" onClick={() => setAba(a.id)}>
                <Icone aria-hidden="true" />{a.rotulo}{a.n > 0 && <small data-alerta={a.id === "pedidos" ? "sim" : undefined}>{a.n}</small>}
              </button>
            );
          })}
        </div>
        {recolhivel && (
          <button type="button" className="afty-passo" onClick={onRecolher} aria-label="Recolher o Registro" title="Recolher o Registro">
            <PanelRightClose aria-hidden="true" />
          </button>
        )}
      </div>
      {encontro.config?.aceitarSozinho && aba === "pedidos" && <p className="ec-nota-chip"><span className="afty-chip" data-afty-tom="destaque">Aceitar Sozinho Ligado</span></p>}
      <div className="ec-registro-corpo">
        {aba === "registro" && <ListaDoRegistro log={encontro.log} />}
        {aba === "pedidos" && <ListaDePedidos pedidos={derivado.pedidos} encontro={encontro} acoes={acoes} />}
        {aba === "historico" && <ListaDoHistorico historico={derivado.historico} acoes={acoes} />}
        {aba === "sala" && painelSala}
      </div>
    </section>
  );
}

function RegistroRecolhido({ encontro, derivado, onAbrir }) {
  return (
    <aside className="ec-coluna ec-registro-fino" aria-label="Registro Recolhido">
      <button type="button" className="afty-passo" onClick={onAbrir} aria-label="Abrir o Registro" title="Abrir o Registro"><PanelRightOpen aria-hidden="true" /></button>
      <span className="ec-fino-item" title="Registro"><ScrollText aria-hidden="true" /><small>{encontro.log.length}</small></span>
      <span className="ec-fino-item" title="Pedidos" data-alerta={derivado.pedidos.length ? "sim" : undefined}><Inbox aria-hidden="true" /><small>{derivado.pedidos.length}</small></span>
      <span className="ec-fino-item" title="Histórico"><History aria-hidden="true" /><small>{derivado.historico.length}</small></span>
    </aside>
  );
}

/* ============================================================ */
/* REFORÇOS E TIRAR DO ENCONTRO                                  */
/* ============================================================ */

/* `iniciativa` é o texto do campo "Entra com Iniciativa", guardado por quem abre (o diálogo fechado não o esquece). */
export function DialogoDeReforcos({ encontro, inventario, acoes, iniciativa, onIniciativa, onFechar }) {
  const naLuta = useMemo(() => new Set(encontro.combatentes.filter(ehLigado).map((c) => String(c.fichaRef.id))), [encontro.combatentes]);
  const valor = iniciativa === "" ? null : Math.trunc(Number(iniciativa) || 0);
  return (
    <Dialogo titulo="Reforços" icone={UserPlus} onFechar={onFechar} largura="34rem">
      <AdicionarCombatentes
        inventario={inventario} naLuta={naLuta} abaInicial="criatura"
        iniciativa={(
          <label className="ec-rotulado ec-rotulado-linha">
            <span>Entra com Iniciativa</span>
            <input className="ec-campo ec-campo-num" inputMode="numeric" value={iniciativa} placeholder="Mod." data-largura="larga"
              onChange={(e) => onIniciativa(e.target.value.replace(/[^\d+-]/g, ""))} data-foco-inicial />
          </label>
        )}
        onAdicionarFicha={(entrada, { quantidade }) => acoes.adicionarFicha(entrada, { quantidade, iniciativa: valor })}
        onAdicionarMarcador={(m) => acoes.adicionarMarcador({ ...m, iniciativa: valor })}
      />
    </Dialogo>
  );
}

/* LIGAR FICHA (2026-12-29): o token que nasceu sem ficha ganha uma, do inventário ou de um personagem que já está no Encontro (o de um
   jogador na Sala). Fecha quando dá certo, e a recusa fica à vista. */
export function DialogoLigarFicha({ marcador, encontro, inventario, fichas, acoes, onFechar }) {
  const [erro, setErro] = useState(null);
  const naLuta = useMemo(() => new Set(encontro.combatentes.filter(ehLigado).map((c) => String(c.fichaRef.id))), [encontro.combatentes]);
  const presentes = useMemo(() => encontro.combatentes.filter((c) => c.tipo === TIPO.PERSONAGEM).map((c) => {
    const ficha = fichaDoCombatente(c, fichas);
    return { chave: "encontro", motor: c.motor, tipo: "personagem", semFicha: !ficha, ficha: { ...(ficha ?? {}), id: c.id, name: c.nome } };
  }), [encontro.combatentes, fichas]);
  const inimigo = marcador.flags.lado === LADO.INIMIGO;
  return (
    <Dialogo titulo={`Ligar Ficha a ${marcador.nome}`} icone={Link2} onFechar={onFechar} largura="34rem">
      {erro && <Aviso onFechar={() => setErro(null)}>{erro}</Aviso>}
      <AdicionarCombatentes
        inventario={inventario} naLuta={naLuta} presentes={presentes}
        abaInicial={inimigo ? "criatura" : presentes.length ? "presente" : "personagem"}
        aoLigar={(entrada) => {
          const r = entrada.chave === "encontro" ? acoes.ligarPersonagem(marcador.id, entrada.ficha.id) : acoes.ligarFicha(marcador.id, entrada);
          if (r?.ok) onFechar();
          else setErro(r?.erro ?? "Não Foi Possível Ligar a Ficha");
        }}
      />
    </Dialogo>
  );
}

export function ConfirmarRemocao({ combatente, onCancelar, onConfirmar }) {
  return (
    <Confirmar
      titulo={`Tirar ${combatente.nome} do Encontro?`} rotulo="Tirar do Encontro"
      onCancelar={onCancelar} onConfirmar={onConfirmar}
    >
      <p className="ec-texto">
        {combatente.tipo === TIPO.PERSONAGEM ? "Sai da ordem." : "Sai da ordem, e a cópia dele vai junto."}
      </p>
    </Confirmar>
  );
}

/* ============================================================ */
/* A TELA                                                        */
/* ============================================================ */

/* `focoInicial` (T-19): o combatente que o mapa mandou abrir. */
export default function LutaDoMestre({ estado, onVoltar, onConfig, onEncerrar, acoesSala = null, painelSala = null, trilha = null, focoInicial = null, itensDoMapa = [], aoLigarFicha = null }) {
  const { encontro, derivado, acoes, mundo, inventario } = estado;
  const raiz = useRef(null);
  const faixa = useFaixaDeLargura(raiz, FAIXAS);
  const [focoId, setFocoId] = useState(focoInicial);
  const [selecionados, setSelecionados] = useState(() => new Set());
  const ultimoSel = useRef(null);
  const [painel, setPainel] = useState(focoInicial ? "ficha" : "ordem");
  const [registroLargo, setRegistroLargo] = useState(true);
  const [registroMedio, setRegistroMedio] = useState(false);
  const [reforcos, setReforcos] = useState(false);
  const [iniReforco, setIniReforco] = useState("");
  const [aRemover, setARemover] = useState(null);

  /* O meio segue a vez até alguém escolher. O Próximo Turno solta a escolha. */
  const vezAnterior = useRef(encontro.ativoId);
  useEffect(() => {
    if (vezAnterior.current !== encontro.ativoId) { vezAnterior.current = encontro.ativoId; setFocoId(null); }
  }, [encontro.ativoId]);
  const existe = (id) => encontro.combatentes.some((c) => c.id === id);
  const focoEfetivo = focoId && existe(focoId) ? focoId : encontro.ativoId ?? derivado.ordem[0]?.id ?? null;
  const escolhido = encontro.combatentes.find((c) => c.id === focoEfetivo) ?? null;

  const selecionadosVivos = useMemo(() => [...selecionados].filter(existe), [selecionados, encontro.combatentes]); // eslint-disable-line react-hooks/exhaustive-deps
  const selecionar = (id, comShift) => {
    setSelecionados((s) => {
      const n = new Set(s);
      if (comShift && ultimoSel.current) {
        const ordem = derivado.ordem.map((c) => c.id);
        const [a, b] = [ordem.indexOf(ultimoSel.current), ordem.indexOf(id)].sort((x, y) => x - y);
        if (a >= 0 && b >= 0) { ordem.slice(a, b + 1).forEach((x) => n.add(x)); return n; }
      }
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
    ultimoSel.current = id;
  };
  const selecionarTodos = (sim) => setSelecionados(sim ? new Set(derivado.ordem.filter((c) => c.tipo !== TIPO.MARCADOR).map((c) => c.id)) : new Set());
  const focar = (id) => { setFocoId(id); if (faixa === "estreita") setPainel("ficha"); };

  const { alvoEcl } = dadosDoGrupo(selecionadosVivos, escolhido, derivado, mundo); // o `data-grupo` abaixo

  const registroAberto = faixa === "larga" ? registroLargo : faixa === "media" ? registroMedio : painel === "registro";
  const ordem = (
    <ColunaOrdem
      encontro={encontro} derivado={derivado} focoId={focoEfetivo} selecionados={new Set(selecionadosVivos)}
      fichas={mundo.fichas} onFocar={focar} onSelecionar={selecionar} onSelecionarTodos={selecionarTodos}
    />
  );
  const meio = (
    <section className="ec-coluna ec-meio" data-afty-rolagem aria-label="Combatente Escolhido">
      <PainelDoEscolhido c={escolhido} encontro={encontro} derivado={derivado} mundo={mundo} acoes={acoes} onRemover={() => setARemover(escolhido)} aoLigarFicha={aoLigarFicha} />
    </section>
  );
  const registro = (
    <ColunaRegistro
      encontro={encontro} derivado={derivado} acoes={acoes}
      recolhivel={faixa !== "estreita"} painelSala={painelSala}
      onRecolher={() => (faixa === "larga" ? setRegistroLargo(false) : setRegistroMedio(false))}
    />
  );

  return (
    <div ref={raiz} className="ec-luta" data-faixa={faixa} data-registro={registroAberto ? "aberto" : "fechado"} data-grupo={selecionadosVivos.length ? (alvoEcl ? "rd" : "sim") : undefined}>
      <TopoDaLuta
        encontro={encontro} ativo={derivado.ativo} faixa={faixa} onVoltar={onVoltar} acoes={acoes}
        onReforcos={() => setReforcos(true)} onConfig={onConfig} onEncerrar={onEncerrar}
        registroAberto={registroMedio} onRegistro={() => setRegistroMedio((v) => !v)} acoesSala={acoesSala} trilha={trilha}
        itensDoMapa={itensDoMapa}
      />
      {faixa === "estreita" && (
        <div className="ec-paineis" role="tablist" aria-label="Painéis da Luta">
          {[["ordem", "Ordem", ListOrdered, derivado.total], ["ficha", "Ficha", FileText, null], ["registro", "Registro", ScrollText, derivado.pedidos.length || null]].map(([id, rotulo, Icone, n]) => (
            <button key={id} type="button" role="tab" aria-selected={painel === id} className="ec-painel-botao" onClick={() => setPainel(id)}>
              <Icone aria-hidden="true" />{rotulo}{n != null && <small>{n}</small>}
            </button>
          ))}
        </div>
      )}
      <div className="ec-colunas">
        {faixa === "estreita" ? (
          <>
            {painel === "ordem" && ordem}
            {painel === "ficha" && meio}
            {painel === "registro" && registro}
          </>
        ) : (
          <>
            {ordem}
            {meio}
            {faixa === "larga" && (registroLargo ? registro : <RegistroRecolhido encontro={encontro} derivado={derivado} onAbrir={() => setRegistroLargo(true)} />)}
            {faixa === "media" && registroMedio && <div className="ec-registro-flutuante">{registro}</div>}
          </>
        )}
      </div>

      {selecionadosVivos.length > 0 && (
        <GrupoDoEncontro
          ids={selecionadosVivos} escolhido={escolhido} encontro={encontro} derivado={derivado} mundo={mundo}
          acoes={acoes} onLimpar={() => setSelecionados(new Set())}
        />
      )}

      {reforcos && (
        <DialogoDeReforcos
          encontro={encontro} inventario={inventario} acoes={acoes}
          iniciativa={iniReforco} onIniciativa={setIniReforco} onFechar={() => setReforcos(false)}
        />
      )}
      {aRemover && (
        <ConfirmarRemocao
          combatente={aRemover}
          onCancelar={() => setARemover(null)}
          onConfirmar={() => { acoes.remover(aRemover.id); setARemover(null); }}
        />
      )}
    </div>
  );
}

import React, { useId, useState } from "react";
import {
  ArrowLeft, Plus, Search, X, Folder, FolderPlus, FolderOpen, Inbox, Swords, Copy, Trash2, GripVertical,
  Pencil, Check, Clock, Layers, ArrowRight, ChevronDown,
} from "lucide-react";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, useSortable, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import "../../ficha/ficha.css";
import "../encontro-g2.css";
import { ENCONTRO_STATUS } from "../afty-encontro";
import { Aviso, Confirmar, Trilha, Vazio } from "./pecas-encontro";
import { LADO_PECA, contagem } from "./pecas-dados";
import { ORDEM_STATUS, STATUS, quando, useListaNaTela } from "./lista-na-tela";

/**
 * ============================================================
 * A LISTA DE ENCONTROS (etapa 6a, 2026-11-17)
 * ============================================================
 * Pastas próprias da lista (autor, "Pastas Próprias"), filtro por nome e por
 * status, cartões que se arrastam para ordenar (a ordem é a gravada), seleção de
 * vários com a barra de mover e apagar embaixo (D-24). Uma ação de destaque:
 * Novo Encontro.
 *
 * Largura pelo `@container ec-lista` em px (a raiz tem 18 px).
 * ============================================================
 */

/* ---------- as pastas ---------- */

function LinhaDePasta({ pasta, n, ativa, onEscolher, onRenomear, onApagar, desabilitado }) {
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(pasta.name);
  if (editando) {
    const confirma = () => { onRenomear(nome); setEditando(false); };
    return (
      <li className="ec-pasta" data-editando="sim">
        <input className="ec-campo" value={nome} autoFocus aria-label={`Nome da Pasta ${pasta.name}`} onChange={(e) => setNome(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") confirma(); if (e.key === "Escape") { setNome(pasta.name); setEditando(false); } }} />
        <button type="button" className="afty-passo" onClick={confirma} aria-label="Confirmar o Nome" title="Confirmar o Nome"><Check aria-hidden="true" /></button>
      </li>
    );
  }
  return (
    <li className="ec-pasta">
      <button type="button" className="ec-pasta-botao" aria-current={ativa ? "true" : undefined} onClick={onEscolher}>
        {ativa ? <FolderOpen aria-hidden="true" /> : <Folder aria-hidden="true" />}
        <span className="ec-pasta-nome" title={pasta.name}>{pasta.name}</span>
        <small>{n}</small>
      </button>
      <span className="ec-pasta-acoes">
        <button type="button" className="afty-passo" disabled={desabilitado} onClick={() => { setNome(pasta.name); setEditando(true); }} aria-label={`Renomear ${pasta.name}`} title={`Renomear ${pasta.name}`}><Pencil aria-hidden="true" /></button>
        <button type="button" className="afty-passo" disabled={desabilitado} onClick={onApagar} aria-label={`Apagar a Pasta ${pasta.name}`} title={`Apagar a Pasta ${pasta.name}`}><Trash2 aria-hidden="true" /></button>
      </span>
    </li>
  );
}

function Pastas({ lista, filtro, onFiltro, contas, desabilitado, publica }) {
  const [aApagar, setAApagar] = useState(null);
  const [abertas, setAbertas] = useState(false);
  const id = useId();
  const fixos = [
    { id: "__todas__", rotulo: "Todos os Encontros", icone: Layers, n: lista.encontros.length },
    { id: "__sem__", rotulo: "Sem Pasta", icone: Inbox, n: contas.__sem__ ?? 0 },
  ];
  const pastaAtual = fixos.find((p) => p.id === filtro)?.rotulo
    ?? lista.pastas.find((p) => p.id === filtro)?.name
    ?? fixos[0].rotulo;
  const conteudo = (
    <>
      <ul className="ec-pastas-lista">
        {fixos.map((f) => {
          const Icone = f.icone;
          return (
            <li key={f.id} className="ec-pasta">
              <button type="button" className="ec-pasta-botao" aria-current={filtro === f.id ? "true" : undefined} onClick={() => onFiltro(f.id)}>
                <Icone aria-hidden="true" /><span className="ec-pasta-nome">{f.rotulo}</span><small>{f.n}</small>
              </button>
            </li>
          );
        })}
        {lista.pastas.map((p) => (
          <LinhaDePasta
            key={p.id} pasta={p} n={contas[p.id] ?? 0} ativa={filtro === p.id} desabilitado={desabilitado}
            onEscolher={() => onFiltro(p.id)} onRenomear={(nome) => lista.renomearPasta(p.id, nome)}
            onApagar={() => setAApagar(p)}
          />
        ))}
      </ul>
      <button type="button" className="afty-botao ec-nova-pasta" disabled={desabilitado} onClick={() => onFiltro(lista.criarPasta("Nova Pasta").id)}>
        <FolderPlus aria-hidden="true" />Nova Pasta
      </button>
    </>
  );
  return (
    <nav className="ec-pastas" aria-label="Pastas" data-abertas={publica ? abertas : undefined}>
      {publica ? (
        <>
          <h2 className="ec-pastas-titulo">Pastas</h2>
          <button type="button" className="ec-pastas-abrir" aria-expanded={abertas} aria-controls={id}
            onClick={() => setAbertas((valor) => !valor)}>
            <Folder aria-hidden="true" /> Pastas
            <span className="ec-pastas-atual">{pastaAtual}</span>
            <ChevronDown aria-hidden="true" />
          </button>
          <div id={id} className="ec-pastas-corpo">{conteudo}</div>
        </>
      ) : conteudo}
      {aApagar && (
        <Confirmar titulo={`Apagar a Pasta ${aApagar.name}?`} rotulo="Apagar Pasta" onCancelar={() => setAApagar(null)}
          onConfirmar={() => { lista.removerPasta(aApagar.id); if (filtro === aApagar.id) onFiltro("__todas__"); setAApagar(null); }}>
          <p className="ec-texto">A pasta some. {contagem(contas[aApagar.id] ?? 0, "Encontro dela vai", "Encontros dela vão")} para Sem Pasta.</p>
        </Confirmar>
      )}
    </nav>
  );
}

/* ---------- o cartão ---------- */

function SeletorDePasta({ publica, classe = "", children, ...props }) {
  const seletor = <select className={`ec-campo ${classe}`} {...props}>{children}</select>;
  if (!publica) return seletor;
  return <span className="ec-seletor-pasta">{seletor}<ChevronDown aria-hidden="true" /></span>;
}

function Cartao({ encontro: e, pastas, selecionado, onSelecionar, onAbrir, onDuplicar, onMover, onApagar, desabilitado, publica }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: e.id, disabled: desabilitado });
  const s = STATUS[e.status] ?? STATUS.planejando;
  const Icone = s.icone;
  const porLado = {};
  for (const c of e.combatentes) porLado[c.flags.lado] = (porLado[c.flags.lado] ?? 0) + 1;
  const nome = <button type="button" className="ec-cartao-nome" onClick={() => onAbrir(e.id)} title={e.nome}>{e.nome}</button>;
  const estado = (
    <>
      <span className="ec-status" data-status={e.status}><Icone aria-hidden="true" />{s.rotulo}</span>
      {e.status === ENCONTRO_STATUS.ATIVO && <span className="ec-cartao-rodada afty-base"><Clock aria-hidden="true" />Rodada <b className="afty-valor">{e.rodada}</b></span>}
    </>
  );
  return (
    <li
      ref={setNodeRef} className="ec-cartao" data-status={e.status} data-selecionado={selecionado ? "sim" : undefined} data-arrastando={isDragging ? "sim" : undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="ec-cartao-topo">
        <button type="button" className="ec-alca" {...attributes} {...listeners} disabled={desabilitado} aria-label={`Arrastar ${e.nome}`} title="Arrastar para Ordenar">
          <GripVertical aria-hidden="true" />
        </button>
        {publica ? nome : estado}
        <label className="ec-caixa" title={selecionado ? "Tirar da Seleção" : "Selecionar"}>
          <input type="checkbox" checked={selecionado} onChange={(ev) => onSelecionar(e.id, ev.nativeEvent.shiftKey)} aria-label={`Selecionar ${e.nome}`} />
        </label>
      </div>
      {publica ? <div className="ec-cartao-estado">{estado}</div> : nome}
      <p className="ec-cartao-lados">
        {e.combatentes.length === 0 ? <span>Sem Combatentes</span> : ["jogador", "aliado", "inimigo"].filter((l) => porLado[l]).map((l) => {
          const P = LADO_PECA[l];
          const I = P.icone;
          return <span key={l} className="ec-lado"><I aria-hidden="true" />{contagem(porLado[l], P.rotulo, P.plural)}</span>;
        })}
      </p>
      {(!publica || pastas.length > 0) && (
        <div className="ec-cartao-pasta-linha">
          <Folder aria-hidden="true" />
          <SeletorDePasta publica={publica} classe="ec-cartao-pasta" value={e.pastaId ?? ""} disabled={desabilitado || !pastas.length}
            onChange={(ev) => onMover(e.id, ev.target.value || null)} aria-label={`Pasta de ${e.nome}`} title="Pasta">
            <option value="">Sem Pasta</option>
            {pastas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SeletorDePasta>
          {!publica && <span className="ec-cartao-quando">{quando(e.atualizadoEm)}</span>}
        </div>
      )}
      <div className="ec-cartao-rodape">
        <button type="button" className="afty-botao" data-afty-tom={e.status === ENCONTRO_STATUS.ATIVO ? "destaque" : undefined} onClick={() => onAbrir(e.id)}>
          {s.acao}{publica && <ArrowRight aria-hidden="true" />}
        </button>
        <button type="button" className={`afty-botao${publica ? " ec-icone" : ""}`} onClick={() => onDuplicar(e.id)}
          disabled={desabilitado} aria-label={`Duplicar ${e.nome}`} title="Duplicar"><Copy aria-hidden="true" />{!publica && "Duplicar"}</button>
        {publica && <span className="ec-cartao-quando">{quando(e.atualizadoEm)}</span>}
        <button type="button" className="afty-botao ec-icone ec-remover" onClick={() => onApagar(e)} disabled={desabilitado} aria-label={`Apagar ${e.nome}`} title="Apagar"><Trash2 aria-hidden="true" /></button>
      </div>
    </li>
  );
}

/* ---------- a tela ---------- */

/* `semVoltar` (opcional, etapa E8 do app, 2026-11-20): na casca da Guilda no celular a lista é uma aba da barra de baixo, e o
   Voltar ao Grimório some. `trilha` (rework, etapa 1): a trilha do cabeçalho no lugar da seta. Sem as duas, tudo como antes. */
export default function ListaDeEncontros({ lista, titulo = "Encontros", onAbrir, onVoltar, trilha = null, semVoltar = false, publica = false }) {
  const {
    busca, setBusca, status, setStatus, pasta, setPasta, contas, porStatus, visiveis, sensores, aoSoltar, selecionados, selVivos,
    selecionar, limparSelecao, filtrando, limparFiltros, pastaEscolhida,
  } = useListaNaTela(lista);
  const [aApagar, setAApagar] = useState(null);
  const [moverPara, setMoverPara] = useState("");
  const desabilitado = lista.ilegivel;

  const criar = () => {
    const novo = lista.criar({ pastaId: pastaEscolhida });
    onAbrir(novo.id);
  };
  const recusados = lista.migracao?.recusados?.length ?? 0;

  return (
    <div className={`afty-ficha ec-raiz${publica ? " ec-lista-publica" : ""}`} data-tela="lista">
      <header className="ec-topo">
        {!semVoltar && !trilha && <button type="button" className="afty-botao ec-icone" onClick={onVoltar} aria-label="Voltar ao Grimório" title="Voltar ao Grimório"><ArrowLeft aria-hidden="true" /></button>}
        <div className="ec-topo-titulo">
          {!publica && <Trilha itens={trilha} />}
          <h1 className="ec-titulo">{titulo}</h1>
          <p className="ec-subtitulo"><span>{contagem(lista.encontros.length, "Encontro", "Encontros")}</span>{porStatus.ativo ? <span>{porStatus.ativo} Em Combate</span> : null}</p>
        </div>
        <div className="ec-topo-acoes">
          <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={criar} disabled={desabilitado}><Plus aria-hidden="true" />Novo Encontro</button>
        </div>
      </header>

      <div className="ec-avisos">
        {lista.avisosRecuperacao}
        {lista.semGravar && <Aviso papel="alert">Não Foi Possível Gravar: o que mudar agora se perde ao recarregar</Aviso>}
        {lista.ilegivel && <Aviso papel="alert">A Lista de Encontros está ilegível e ficou só para leitura</Aviso>}
        {recusados > 0 && <Aviso>{contagem(recusados, "Ficha de Outro Grimório Ficou", "Fichas de Outro Grimório Ficaram")} Fora dos Encontros Trazidos</Aviso>}
      </div>

      <div className="ec-lista-caixa"><div className="ec-lista">
        <Pastas lista={lista} filtro={pasta} onFiltro={setPasta} contas={contas} desabilitado={desabilitado} publica={publica} />

        <main className="ec-lista-corpo">
          <div className="ec-filtros">
            <label className="ec-busca">
              <Search aria-hidden="true" />
              <input type="text" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setBusca(""); }}
                placeholder="Buscar Encontro" aria-label="Buscar Encontro" />
              {busca && <button type="button" className="afty-passo" onClick={() => setBusca("")} aria-label="Limpar a Busca" title="Limpar a Busca"><X aria-hidden="true" /></button>}
            </label>
            <span className="ec-segmentos" role="group" aria-label="Status">
              <button type="button" className="ec-segmento" aria-pressed={status === "__todos__"} onClick={() => setStatus("__todos__")}>Todos<small>{lista.encontros.length}</small></button>
              {ORDEM_STATUS.map((st) => {
                const I = STATUS[st].icone;
                return (
                  <button key={st} type="button" className="ec-segmento" aria-pressed={status === st} onClick={() => setStatus(st)}>
                    <I aria-hidden="true" />{STATUS[st].rotulo}<small>{porStatus[st] ?? 0}</small>
                  </button>
                );
              })}
            </span>
          </div>

          {visiveis.length === 0 ? (
            lista.encontros.length === 0 ? (
              <Vazio icone={Swords} titulo="Nenhum Encontro Ainda">
                {!publica && <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={criar} disabled={desabilitado}><Plus aria-hidden="true" />Novo Encontro</button>}
              </Vazio>
            ) : (
              <Vazio icone={Search} titulo="Nenhum Encontro com Esses Filtros">
                {filtrando && <button type="button" className="afty-botao" onClick={limparFiltros}><X aria-hidden="true" />Limpar Filtros</button>}
              </Vazio>
            )
          ) : (
            <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoSoltar}>
              <SortableContext items={visiveis.map((e) => e.id)} strategy={rectSortingStrategy}>
                <ul className="ec-cartoes">
                  {visiveis.map((e) => (
                    <Cartao
                      key={e.id} encontro={e} pastas={lista.pastas} selecionado={selecionados.has(e.id)} desabilitado={desabilitado} publica={publica}
                      onSelecionar={selecionar} onAbrir={onAbrir} onDuplicar={lista.duplicar} onMover={lista.moverParaPasta} onApagar={setAApagar}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </main>
      </div></div>

      {selVivos.length > 0 && (
        <div className="ec-grupo" role="region" aria-label="Encontros Selecionados">
          <span className="ec-grupo-conta"><b>{selVivos.length}</b> {selVivos.length === 1 ? "Selecionado" : "Selecionados"}</span>
          <SeletorDePasta publica={publica} value={moverPara} onChange={(e) => setMoverPara(e.target.value)} aria-label="Mover para a Pasta" disabled={desabilitado}>
            <option value="">Escolher Pasta</option>
            <option value="__sem__">Sem Pasta</option>
            {lista.pastas.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SeletorDePasta>
          <button type="button" className="afty-botao" disabled={!moverPara || desabilitado} onClick={() => { lista.moverVarios(selVivos, moverPara === "__sem__" ? null : moverPara); setMoverPara(""); }}>
            <FolderOpen aria-hidden="true" />Mover
          </button>
          <span className="ec-topo-sep" aria-hidden="true" />
          <button type="button" className="afty-botao" data-afty-tom="perigo" disabled={desabilitado} onClick={() => setAApagar({ varios: selVivos })}><Trash2 aria-hidden="true" />Apagar</button>
          <button type="button" className="afty-botao" onClick={limparSelecao}><X aria-hidden="true" />Limpar</button>
        </div>
      )}

      {aApagar && (
        <Confirmar
          titulo={aApagar.varios ? `Apagar ${contagem(aApagar.varios.length, "Encontro", "Encontros")}?` : `Apagar ${aApagar.nome}?`}
          rotulo="Apagar"
          onCancelar={() => setAApagar(null)}
          onConfirmar={() => {
            if (aApagar.varios) { lista.removerVarios(aApagar.varios); limparSelecao(); } else lista.remover(aApagar.id);
            setAApagar(null);
          }}
        >
          <p className="ec-texto">
            {aApagar.varios ? "Os Encontros somem com o Registro deles." : `${contagem(aApagar.combatentes.length, "Combatente", "Combatentes")} e o Registro somem.`}
          </p>
        </Confirmar>
      )}
    </div>
  );
}

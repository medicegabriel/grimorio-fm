import { useState } from "react";
import {
  Check, CopyPlus, DoorOpen, Folder, FolderInput, FolderPlus, GripVertical, ListChecks, ListFilter, Pencil, Plus, Search, Swords, Trash2, X,
} from "lucide-react";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, useSortable, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { contagem } from "../../systems/afty/encontros/telas/pecas-dados";
import { ORDEM_STATUS, SEM_PASTA, STATUS, TODAS, TODOS, contasDasPastas, quando, useListaNaTela } from "../../systems/afty/encontros/telas/lista-na-tela";
import { Confirmar, Dialogo } from "../../systems/afty/encontros/telas/pecas-encontro";
import { Escolha, MenuDoCartao, MetaDoEncontro } from "./pecas";

/* Os Encontros sem Sala da aba Encontros e Salas (2026-12-28): busca, estado, pasta e cartões. O Organizar liga o que é de arrumar a
   lista (arrastar, escolher vários, renomear e apagar pasta), que fora dele não ocupa lugar. */

const ACAO = { ...Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.acao])), planejando: "Preparar" };

function Cartao({ encontro: e, pasta, organizando, selecionado, desabilitado, podeAbrirSala, temSala, onSelecionar, acoes }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: e.id, disabled: desabilitado || !organizando });
  const tempo = quando(e.atualizadoEm);
  return (
    <li
      ref={setNodeRef} className="es-caixa es-cartao" data-selecionado={organizando && selecionado ? "sim" : undefined} data-arrastando={isDragging ? "sim" : undefined}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <div className="es-cartao-topo">
        <h3 className="es-nome"><button type="button" onClick={() => acoes.abrirEncontro(e.id)} title={e.nome}>{e.nome}</button></h3>
        {organizando ? (
          <span className="es-organizar">
            <button type="button" className="es-b es-b-icone es-alca" {...attributes} {...listeners} disabled={desabilitado} aria-label={`Arrastar ${e.nome}`} title="Arrastar para Ordenar"><GripVertical aria-hidden="true" /></button>
            <label className="es-caixa-de-marcar" title={selecionado ? "Tirar da Seleção" : "Selecionar"}>
              <input type="checkbox" checked={selecionado} onChange={() => onSelecionar(e.id)} aria-label={`Selecionar ${e.nome}`} />
            </label>
          </span>
        ) : (
          <MenuDoCartao nome={e.nome} itens={[
            { rotulo: "Mover para Pasta", Icone: FolderInput, desabilitado, onClick: () => acoes.mover([e.id]) },
            { rotulo: "Duplicar Encontro", Icone: CopyPlus, desabilitado, onClick: () => acoes.duplicar(e.id) },
            "-",
            { rotulo: "Apagar Encontro", Icone: Trash2, desabilitado, onClick: () => acoes.apagar(e) },
          ]} />
        )}
        <MetaDoEncontro encontro={e}>
          {pasta && <span className="es-meta-pasta" title={pasta.name}><Folder aria-hidden="true" /><span>{pasta.name}</span></span>}
          {tempo && <span>{tempo}</span>}
        </MetaDoEncontro>
      </div>
      <div className="es-acoes">
        <button type="button" className="es-b" onClick={() => acoes.abrirEncontro(e.id)}>{ACAO[e.status] ?? "Abrir"}</button>
        {e.status !== "finalizado" && (temSala
          ? <button type="button" className="es-b" onClick={() => acoes.entrarNaSala(e.sala.codigo)}><DoorOpen aria-hidden="true" />Entrar na Sala</button>
          : podeAbrirSala !== null && <button type="button" className="es-b" disabled={!podeAbrirSala} onClick={() => acoes.abrirSala(e)}><DoorOpen aria-hidden="true" />Abrir Sala</button>)}
      </div>
    </li>
  );
}

/* ---------- as pastas ---------- */

function LinhaDaPasta({ pasta, n, desabilitado, onRenomear, onApagar }) {
  const [nome, setNome] = useState(null);
  const confirmar = () => { onRenomear(nome); setNome(null); };
  if (nome !== null) {
    return (
      <li>
        <input className="es-campo" value={nome} autoFocus aria-label={`Nome da Pasta ${pasta.name}`} onChange={(e) => setNome(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") confirmar(); if (e.key === "Escape") setNome(null); }} />
        <button type="button" className="es-b es-b-icone" onClick={confirmar} aria-label="Confirmar o Nome" title="Confirmar o Nome"><Check aria-hidden="true" /></button>
      </li>
    );
  }
  return (
    <li>
      <Folder aria-hidden="true" /><span title={pasta.name}>{pasta.name}</span><small>{n}</small>
      <button type="button" className="es-b es-b-icone" disabled={desabilitado} onClick={() => setNome(pasta.name)} aria-label={`Renomear ${pasta.name}`} title={`Renomear ${pasta.name}`}><Pencil aria-hidden="true" /></button>
      <button type="button" className="es-b es-b-icone" disabled={desabilitado} onClick={onApagar} aria-label={`Apagar a Pasta ${pasta.name}`} title={`Apagar a Pasta ${pasta.name}`}><Trash2 aria-hidden="true" /></button>
    </li>
  );
}

function Pastas({ lista, desabilitado, onApagada }) {
  const [aApagar, setAApagar] = useState(null);
  // A pasta é da lista inteira: a conta inclui os Encontros que já têm Sala aberta.
  const contas = contasDasPastas(lista.encontros, lista.pastas);
  return (
    <div className="es-caixa es-pastas" role="group" aria-label="Pastas">
      {lista.pastas.length > 0 && (
        <ul>
          {lista.pastas.map((p) => (
            <LinhaDaPasta key={p.id} pasta={p} n={contas[p.id] ?? 0} desabilitado={desabilitado} onRenomear={(nome) => lista.renomearPasta(p.id, nome)} onApagar={() => setAApagar(p)} />
          ))}
        </ul>
      )}
      <button type="button" className="es-b" disabled={desabilitado} onClick={() => lista.criarPasta("Nova Pasta")}><FolderPlus aria-hidden="true" />Nova Pasta</button>
      {aApagar && (
        <Confirmar titulo={`Apagar a Pasta ${aApagar.name}?`} rotulo="Apagar Pasta" onCancelar={() => setAApagar(null)}
          onConfirmar={() => { lista.removerPasta(aApagar.id); onApagada(aApagar.id); setAApagar(null); }}>
          <p className="ec-texto">A pasta some. {contagem(contas[aApagar.id] ?? 0, "Encontro dela vai", "Encontros dela vão")} para Sem Pasta.</p>
        </Confirmar>
      )}
    </div>
  );
}

/** Escolher a pasta de um ou de vários Encontros. */
export function MoverParaPasta({ lista, ids, onFechar }) {
  const atual = ids.length === 1 ? lista.encontros.find((e) => e.id === ids[0])?.pastaId ?? null : undefined;
  const mover = (pastaId) => { lista.moverVarios(ids, pastaId); onFechar(); };
  return (
    <Dialogo titulo="Mover para Pasta" onFechar={onFechar} largura="400px">
      <div className="es-escolher-pasta">
        {[{ id: null, name: "Sem Pasta" }, ...lista.pastas].map((p) => (
          <button key={p.id ?? "sem"} type="button" className="es-b" aria-pressed={atual === undefined ? undefined : (atual ?? null) === p.id} onClick={() => mover(p.id)}>
            <Folder aria-hidden="true" /><span>{p.name}</span>
          </button>
        ))}
        <button type="button" className="es-b" onClick={() => mover(lista.criarPasta("Nova Pasta").id)}><FolderPlus aria-hidden="true" />Nova Pasta</button>
      </div>
    </Dialogo>
  );
}

/* ---------- a seção ---------- */

/**
 * `encontros` já vem sem os que têm Sala aberta. `podeAbrirSala` é `null` quando o site está sem a nuvem (o botão não aparece) e `false`
 * no limite de Salas. `temSala(encontro)` diz se a Sala dele pode estar aberta e a tela ainda não sabe.
 */
export default function SecaoDeEncontros({ lista, encontros, podeAbrirSala, temSala, acoes }) {
  const tela = useListaNaTela(lista, encontros);
  const { busca, setBusca, status, setStatus, pasta, setPasta, contas, porStatus, visiveis, selVivos } = tela;
  const [organizando, setOrganizando] = useState(false);
  const [filtros, setFiltros] = useState(false);
  const desabilitado = lista.ilegivel;
  const comFiltro = status !== TODOS || pasta !== TODAS;
  const nomeDaPasta = new Map(lista.pastas.map((p) => [String(p.id), p]));
  const novo = () => acoes.novoEncontro(tela.pastaEscolhida);
  const vazia = encontros.length === 0;
  const alternarOrganizar = () => { setOrganizando((v) => !v); tela.limparSelecao(); };

  return (
    <section className="es-secao es-separada" aria-labelledby="es-encontros">
      <div className="es-titulo">
        <h2 id="es-encontros">Encontros sem Sala {!vazia && <small>{encontros.length}</small>}</h2>
        <div className="es-titulo-acoes">
          {(!vazia || lista.pastas.length > 0) && (
            <button type="button" className={vazia ? "es-b" : "es-b es-largo"} aria-pressed={organizando} onClick={alternarOrganizar}><ListChecks aria-hidden="true" />Organizar</button>
          )}
          {!vazia && <button type="button" className="es-b" onClick={novo} disabled={desabilitado}><Plus aria-hidden="true" />Novo Encontro</button>}
        </div>
      </div>

      {organizando && <Pastas lista={lista} desabilitado={desabilitado} onApagada={(id) => { if (pasta === String(id)) setPasta(TODAS); }} />}

      {vazia ? (
        <div className="es-vazio">
          <Swords aria-hidden="true" />
          <p>{lista.encontros.length ? "Nenhum Encontro sem Sala" : "Nenhum Encontro Ainda"}</p>
          <button type="button" className="es-b" onClick={novo} disabled={desabilitado}><Plus aria-hidden="true" />Novo Encontro</button>
        </div>
      ) : (
        <>
          <div className="es-filtros" data-abertos={filtros ? "sim" : undefined}>
            <label className="es-busca">
              <Search aria-hidden="true" />
              <input type="text" value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setBusca(""); }} placeholder="Buscar por Nome" aria-label="Buscar por Nome" />
              {busca && <button type="button" onClick={() => setBusca("")} aria-label="Limpar a Busca" title="Limpar a Busca"><X aria-hidden="true" /></button>}
            </label>
            <Escolha rotulo="Estado" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value={TODOS}>Todos os Estados</option>
              {ORDEM_STATUS.map((s) => <option key={s} value={s}>{STATUS[s].rotulo} ({porStatus[s] ?? 0})</option>)}
            </Escolha>
            <Escolha rotulo="Pasta" value={pasta} onChange={(e) => setPasta(e.target.value)}>
              <option value={TODAS}>Todas as Pastas</option>
              <option value={SEM_PASTA}>Sem Pasta ({contas[SEM_PASTA]})</option>
              {lista.pastas.map((p) => <option key={p.id} value={p.id}>{p.name} ({contas[p.id] ?? 0})</option>)}
            </Escolha>
            <button type="button" className="es-b es-so-estreita" aria-expanded={filtros} aria-pressed={comFiltro} onClick={() => setFiltros((v) => !v)}><ListFilter aria-hidden="true" />Filtros</button>
            {/* No celular o Organizar não cabe ao lado do título: ele desce para a linha da busca. */}
            <button type="button" className="es-b es-so-estreita" aria-pressed={organizando} aria-label="Organizar" title="Organizar" onClick={alternarOrganizar}><ListChecks aria-hidden="true" /></button>
          </div>

          {visiveis.length === 0 ? (
            <div className="es-vazio">
              <Search aria-hidden="true" />
              <p>Nenhum Encontro com Esses Filtros</p>
              <button type="button" className="es-b" onClick={tela.limparFiltros}><X aria-hidden="true" />Limpar Filtros</button>
            </div>
          ) : (
            <DndContext sensors={tela.sensores} collisionDetection={closestCenter} onDragEnd={tela.aoSoltar}>
              <SortableContext items={visiveis.map((e) => e.id)} strategy={rectSortingStrategy}>
                <ul className="es-grade">
                  {visiveis.map((e) => (
                    <Cartao
                      key={e.id} encontro={e} pasta={pasta === String(e.pastaId) ? null : nomeDaPasta.get(String(e.pastaId))} organizando={organizando}
                      selecionado={tela.selecionados.has(e.id)} desabilitado={desabilitado} podeAbrirSala={podeAbrirSala} temSala={temSala(e)}
                      onSelecionar={tela.selecionar} acoes={acoes}
                    />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}
        </>
      )}

      {organizando && selVivos.length > 0 && (
        <div className="es-selecao" role="region" aria-label="Encontros Selecionados">
          <span><b>{selVivos.length}</b> {selVivos.length === 1 ? "Selecionado" : "Selecionados"}</span>
          <button type="button" className="es-b" disabled={desabilitado} onClick={() => acoes.mover(selVivos)}><FolderInput aria-hidden="true" />Mover</button>
          <button type="button" className="es-b" disabled={desabilitado} onClick={() => acoes.apagarVarios(selVivos, tela.limparSelecao)}><Trash2 aria-hidden="true" />Apagar</button>
          <button type="button" className="es-b" onClick={tela.limparSelecao}><X aria-hidden="true" />Limpar</button>
        </div>
      )}
    </section>
  );
}

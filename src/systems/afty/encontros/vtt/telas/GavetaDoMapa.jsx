import { useId, useRef, useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, CircleUserRound, Eye, Ghost, Grid3x3, Images, ImagePlus, Map as IconeDoMapa, Monitor, Plus, Search, Upload, X } from "lucide-react";
import { Retrato } from "../../telas/pecas-encontro.jsx";
import { ABA, buscarPorNome, textoMB } from "../gaveta.js";
import { useMiniatura } from "./usar-miniatura.js";
import "./gaveta.css";

/* VTT dos Encontros, a GAVETA DE BAIXO do mapa do Mestre: Mapas, Tokens, Criaturas e Imagens (2026-12-28).

   Só desenha. Os itens chegam prontos de `encontros/telas/usar-gaveta.jsx`, e tocar, arrastar e enviar voltam para lá. Uma peça é
   `{ chave, tipo, nome, detalhe, url, foco, midia, livre, atual, tirar }`: `url` é o retrato da ficha e `midia` é o SHA-256 da miniatura no
   depósito deste aparelho. No computador ela é a faixa acima da ilha do turno (`data-lugar="turno"`), e no celular uma folha. */

const ABAS = [
  { id: ABA.MAPAS, rotulo: "Mapas", icone: IconeDoMapa, busca: "Buscar Mapa", vazio: "Nenhum Mapa Salvo" },
  { id: ABA.TOKENS, rotulo: "Tokens", icone: CircleUserRound, busca: "Buscar Token", vazio: "Nenhum Token" },
  { id: ABA.CRIATURAS, rotulo: "Criaturas", icone: Ghost, busca: "Buscar Criatura", vazio: "Nenhuma Criatura" },
  { id: ABA.IMAGENS, rotulo: "Imagens", icone: Images, busca: "Buscar Imagem", vazio: "Nenhuma Imagem" },
];

/** A barra do que as imagens da Sala usam: `uso` é { usado, teto } em bytes. */
export function UsoDaSala({ uso }) {
  if (!uso) return null;
  const total = uso.usado;
  const cheia = total > uso.teto;
  return (
    <div className="vtt-uso" data-cheia={cheia || undefined}>
      <span>Sala</span>
      <span className="vtt-uso-barra" role="progressbar" aria-label="Uso da Sala" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((total / uso.teto) * 100))}>
        <i style={{ width: `${Math.min(100, (total / uso.teto) * 100)}%` }} />
      </span>
      {cheia && <AlertTriangle size={14} aria-hidden="true" />}
      <b>{textoMB(total)} de {textoMB(uso.teto)}</b>
    </div>
  );
}

function Peca({ peca, redonda, naMao, aoTocar, prender }) {
  const doDeposito = useMiniatura(peca.midia ?? null);
  const url = peca.url ?? doDeposito;
  const ausente = peca.midia && !peca.url && doDeposito === null;
  return (
    <li className="vtt-gv-peca" data-forma={redonda ? "redonda" : "cartao"} data-livre={peca.livre || undefined} data-atual={peca.atual || undefined} data-na-mao={naMao || undefined}>
      <button
        type="button" className="vtt-gv-pegar" title={peca.titulo ?? peca.nome} disabled={peca.parada} aria-current={peca.atual ? "true" : undefined}
        onClick={() => aoTocar(peca)} onPointerDown={peca.parada ? undefined : prender?.(peca)} onDragStart={(e) => e.preventDefault()}
      >
        {redonda ? <Retrato url={url || null} foco={peca.foco} nome={peca.nome} /> : (
          <span className="vtt-gv-imagem" data-ausente={ausente || undefined}>
            {ausente ? <><AlertTriangle size={18} aria-hidden="true" />Imagem Ausente</> : url ? <img src={url} alt="" draggable={false} /> : <IconeDoMapa size={20} aria-hidden="true" />}
            {peca.atual && <span className="vtt-gv-aberto"><Eye size={12} aria-hidden="true" />Aberto</span>}
          </span>
        )}
        <span className="vtt-gv-nome"><span>{peca.nome}</span>{peca.detalhe && <small>{peca.detalhe}</small>}</span>
      </button>
      {peca.tirar && (
        <button type="button" className="vtt-gv-tirar" aria-label={`Tirar ${peca.nome} da Gaveta`} title="Tirar da Gaveta" onClick={peca.tirar}><X size={14} aria-hidden="true" /></button>
      )}
    </li>
  );
}

/**
 * `grupos` é `{ [aba]: [{ titulo, pecas }] }` e `contagem` o que está Fora do Mapa. `enviar[aba]` é `{ aceita, varios, aoEscolher }`, ou
 * nada quando a aba não recebe arquivo. `ajustar` reabre a grade do mapa aberto, e `semImagem` abre o token sem ficha e sem imagem. `soMapas` é a tela sem cena, que só tem o que abrir. `emFolha` é a folha do celular.
 */
export default function GavetaDoMapa({
  aba, aoEscolherAba, aberta, aoMudar, emFolha = false, soIcones = false, soMapas = false, grupos, contagem = 0, enviar = {}, uso = null,
  noToque = false, aoTocar, prender = null, naMao = null, ajustar = null, semImagem = null,
}) {
  const [busca, setBusca] = useState("");
  const seletor = useRef(null);
  const base = useId();
  const abas = soMapas ? ABAS.slice(0, 1) : ABAS;
  const atual = abas.find((a) => a.id === aba) ?? abas[0];
  const mostrar = aberta || emFolha;
  const todos = grupos[atual.id] ?? [];
  const achados = todos.map((g) => ({ ...g, pecas: buscarPorNome(g.pecas, busca) })).filter((g) => g.pecas.length);
  const envio = enviar[atual.id];
  const redonda = atual.id === ABA.TOKENS || atual.id === ABA.CRIATURAS;
  const teclar = (e) => {
    const salto = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!salto || !mostrar) return;
    e.preventDefault();
    const nova = abas[(abas.indexOf(atual) + salto + abas.length) % abas.length];
    aoEscolherAba(nova.id);
    e.currentTarget.querySelector(`[data-aba="${nova.id}"]`)?.focus();
  };

  const faixaDeAbas = (
    <div className="vtt-gv-abas" role={mostrar ? "tablist" : "group"} aria-label="Mapas e Tokens" onKeyDown={teclar}>
      {abas.map((a) => (
        <button
          key={a.id} type="button" className="vtt-botao" data-aba={a.id} title={a.rotulo}
          {...(mostrar ? { role: "tab", "aria-selected": a === atual, "aria-controls": `${base}-corpo`, tabIndex: a === atual ? 0 : -1 } : { "aria-expanded": false })}
          aria-label={a.id === ABA.TOKENS && contagem ? `${a.rotulo}, ${contagem} Fora do Mapa` : a.rotulo}
          onClick={() => { setBusca(""); aoEscolherAba(a.id); if (!mostrar) aoMudar(true); }}
        >
          <a.icone size={18} aria-hidden="true" />
          {(mostrar || !soIcones) && <span>{a.rotulo}</span>}
          {a.id === ABA.TOKENS && contagem > 0 && <b>{contagem}</b>}
        </button>
      ))}
    </div>
  );
  if (!mostrar) {
    return (
      <section className="vtt-gv vtt-ilha" data-lugar="turno" aria-label="Gaveta">
        {faixaDeAbas}
        <span className="vtt-separador" aria-hidden="true" />
        <button type="button" className="vtt-botao" aria-label="Abrir Gaveta" title="Abrir Gaveta" aria-expanded="false" onClick={() => aoMudar(true)}><ChevronUp size={18} aria-hidden="true" /></button>
      </section>
    );
  }
  const topo = (
    <div className="vtt-gv-linha">
      <label className="ec-busca">
        <Search size={16} aria-hidden="true" />
        <input
          aria-label={atual.busca} placeholder={atual.busca} value={busca} onChange={(e) => setBusca(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape" && busca) { e.preventDefault(); e.stopPropagation(); setBusca(""); } }}
        />
      </label>
      {atual.id === ABA.MAPAS && ajustar && (
        <button type="button" className="vtt-botao vtt-gv-enviar" onClick={ajustar}><Grid3x3 size={18} aria-hidden="true" />Ajustar Grade</button>
      )}
      {atual.id === ABA.TOKENS && semImagem && (
        <button type="button" className="vtt-botao vtt-gv-enviar" onClick={semImagem}><Plus size={18} aria-hidden="true" />Token sem Imagem</button>
      )}
      {envio && (
        <button type="button" className="vtt-botao vtt-gv-enviar" onClick={() => seletor.current?.click()}>
          {noToque ? <ImagePlus size={18} aria-hidden="true" /> : <Upload size={18} aria-hidden="true" />}{noToque ? "Galeria" : "Enviar Arquivo"}
        </button>
      )}
      {!emFolha && !soMapas && (
        <button type="button" className="vtt-botao vtt-gv-recolher" aria-label="Recolher Gaveta" title="Recolher Gaveta" aria-expanded="true" onClick={() => aoMudar(false)}><ChevronDown size={18} aria-hidden="true" /></button>
      )}
    </div>
  );
  return (
    <section className="vtt-gv vtt-gv-aberta" data-lugar={emFolha ? "folha" : "turno"} aria-label="Gaveta">
      {emFolha ? <>{faixaDeAbas}{topo}</> : <header>{faixaDeAbas}{topo}</header>}
      {envio && (
        <input ref={seletor} type="file" hidden multiple={envio.varios} accept={envio.aceita} data-envio={atual.id} onChange={(e) => {
          const arquivos = [...e.target.files];
          e.target.value = "";
          if (arquivos.length) envio.aoEscolher(arquivos);
        }} />
      )}
      <div className="vtt-gv-corpo" id={`${base}-corpo`} role="tabpanel" aria-label={atual.rotulo} data-aba={atual.id}>
        {achados.map((g) => (
          <div key={g.titulo ?? "todos"} className="vtt-gv-grupo" role="group" aria-label={g.titulo ?? atual.rotulo}>
            {g.titulo && <strong>{g.titulo}</strong>}
            <ul>
              {g.pecas.map((p) => <Peca key={p.chave} peca={p} redonda={redonda} naMao={naMao === p.chave} aoTocar={aoTocar} prender={prender} />)}
            </ul>
          </div>
        ))}
        {!achados.length && <span className="vtt-gv-vazio" role="status">{todos.some((g) => g.pecas.length) ? "Nada Encontrado" : atual.vazio}</span>}
      </div>
      <footer>
        <span><Monitor size={14} aria-hidden="true" />Neste Aparelho</span>
        <UsoDaSala uso={uso} />
      </footer>
    </section>
  );
}

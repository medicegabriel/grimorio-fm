import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, WifiOff } from "lucide-react";

import { presencaNaSala } from "../sala-telas";
import { ROTULO_PAPEL } from "./sala-ui-dados";

import "../../systems/afty/ficha/ficha.css";
import "../../systems/afty/encontros/encontro-g2.css";
import "./sala-ui.css";

/**
 * ============================================================
 * AS PEÇAS DAS TELAS DA SALA (etapa 7c, 2026-11-18)
 * ============================================================
 * A casca da página, o campo copiável, o ponto de online e o avatar. Cor só por token, ícone do lucide, texto em Title Case.
 * As peças do Encontro (`Aviso`, `Vazio`, `Dialogo`, `Retrato`) vêm de `systems/afty/encontros/telas/pecas-encontro.jsx`.
 * ============================================================
 */

/** A página da Sala fora da luta (entrar, escolher fichas, Sala fechada). Voltar à esquerda, título no meio, ações à direita. */
export function Casca({ titulo, onVoltar, acoes = null, children, larga = false }) {
  return (
    <div className="afty-ficha ec-raiz sl-pagina">
      <header className="ec-topo">
        <button type="button" className="afty-botao ec-icone" onClick={onVoltar} aria-label="Voltar ao Grimório" title="Voltar ao Grimório"><ArrowLeft aria-hidden="true" /></button>
        <div className="ec-topo-titulo"><h1 className="ec-titulo" title={titulo}>{titulo}</h1></div>
        {acoes && <div className="ec-topo-acoes">{acoes}</div>}
      </header>
      <main className={larga ? "sl-final" : "sl-centro"}>{children}</main>
    </div>
  );
}

/** Copia para a área de transferência e diz que copiou por 1,5 s (o ícone vira o V, e o rótulo também). */
export function BotaoCopiar({ texto, rotulo = "Copiar" }) {
  const [copiado, setCopiado] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      // Sem permissão da área de transferência (página sem https, por exemplo): seleciona o texto numa caixa de apoio.
      const t = document.createElement("textarea");
      t.value = texto;
      t.style.position = "fixed";
      t.style.opacity = "0";
      document.body.appendChild(t);
      t.select();
      try { document.execCommand("copy"); } catch { /* sem como copiar */ }
      t.remove();
    }
    setCopiado(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopiado(false), 1500);
  };
  return (
    <button type="button" className="afty-botao" onClick={copiar} aria-label={`${rotulo}: ${texto}`}>
      {copiado ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copiado ? "Copiado" : rotulo}
    </button>
  );
}

/** Um valor com o botão de copiar (o código da Sala e o link). */
export function CampoCopiavel({ rotulo, valor, copiar = "Copiar" }) {
  return (
    <div className="sl-copiavel">
      <span className="sl-copiavel-rotulo">{rotulo}</span>
      <span className="sl-copiavel-valor" title={valor}>{valor}</span>
      <BotaoCopiar texto={valor} rotulo={copiar} />
    </div>
  );
}

/** Online ou ausente, com a palavra (a cor sozinha não diz). */
export function PontoOnline({ online }) {
  return <span className="sl-online" data-online={online ? "sim" : undefined}>{online ? "Online" : "Ausente"}</span>;
}

const iniciaisDe = (nome) => String(nome ?? "?").replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0] ?? "").join("").toUpperCase() || "?";

/** O avatar que o Google ou o Discord deu (só https), ou as iniciais. */
export function Avatar({ url, nome }) {
  const [falhou, setFalhou] = useState(false);
  if (!url || falhou || !/^https:/.test(url)) return <span className="sl-avatar" aria-hidden="true">{iniciaisDe(nome)}</span>;
  return <img className="sl-avatar" src={url} alt="" referrerPolicy="no-referrer" onError={() => setFalhou(true)} />;
}

const ROSTOS_NO_BOTAO = 3;

/**
 * Quem está com o Encontro aberto agora (o Presence da Sala, uma vez por conta). No botão, os rostos dos presentes e a
 * contagem; no toque, a lista com todos os membros, Online ou Ausente. Sem conexão o botão diz isso e a lista não dá
 * ninguém como ausente, porque quem está fora do canal é este aparelho.
 */
export function Presentes({ retrato }) {
  const [aberto, setAberto] = useState(false);
  const raiz = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!aberto) return undefined;
    const fora = (e) => { if (!raiz.current?.contains(e.target)) setAberto(false); };
    const esc = (e) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);
  /* A lista abre alinhada pela direita do botão, mas nunca sai da janela: no celular o botão pode estar à esquerda (a faixa
     do jogador) e a lista vazaria para fora. Medido antes da pintura. */
  const lista = useRef(null);
  useLayoutEffect(() => {
    const el = lista.current;
    if (!aberto || !el || !raiz.current) return;
    const caixa = raiz.current.getBoundingClientRect();
    const margem = 16;
    const esquerda = Math.max(margem, Math.min(caixa.right - el.offsetWidth, window.innerWidth - margem - el.offsetWidth));
    el.style.left = `${Math.round(esquerda - caixa.left)}px`;
    el.style.right = "auto";
  }, [aberto]);

  const { conectado, presentes, ausentes, total } = presencaNaSala(retrato);
  const nomeDe = (p) => (p.eu ? `${p.nome} (Você)` : p.nome);
  const rostos = presentes.slice(0, ROSTOS_NO_BOTAO);
  const resto = presentes.length - rostos.length;
  const rotulo = conectado ? `Presentes: ${presentes.map(nomeDe).join(", ")}` : "Presentes: Sem Conexão";
  const linha = (p, online) => (
    <li key={p.conta} className="sl-membro">
      <Avatar url={p.avatar} nome={p.nome} />
      <span className="sl-membro-texto">
        <span className="ec-fila-nome" title={nomeDe(p)}>{nomeDe(p)}</span>
        <span className="ec-fila-meta"><span>{ROTULO_PAPEL[p.papel] ?? "Participante"}</span>{conectado && <PontoOnline online={online} />}</span>
      </span>
    </li>
  );

  return (
    <span className="ec-menu sl-presentes" ref={raiz} data-conectado={conectado ? "sim" : undefined}>
      <button
        type="button" className="afty-botao sl-presentes-botao" aria-expanded={aberto} aria-controls={id}
        onClick={() => setAberto((v) => !v)} aria-label={rotulo} title={rotulo}
      >
        {conectado ? (
          <span className="sl-rostos" aria-hidden="true">
            {rostos.map((p) => <Avatar key={p.conta} url={p.avatar} nome={p.nome} />)}
            {resto > 0 && <span className="sl-avatar sl-rosto-mais">+{resto}</span>}
          </span>
        ) : <WifiOff aria-hidden="true" />}
        <small aria-hidden="true">{conectado ? `${presentes.length}/${total}` : "Sem Conexão"}</small>
      </button>
      {aberto && (
        /* `ec-raiz` dá os tokens do Encontro à lista também na faixa do jogador, que fica fora da raiz da página. */
        <div ref={lista} className="ec-raiz ec-menu-lista sl-presentes-lista" id={id} role="group" aria-label="Presentes">
          {!conectado && <p className="sl-presentes-aviso" role="status"><WifiOff aria-hidden="true" />Sem Conexão com a Sala</p>}
          <ul className="sl-membros">
            {presentes.map((p) => linha(p, true))}
            {ausentes.map((p) => linha(p, false))}
          </ul>
        </div>
      )}
    </span>
  );
}


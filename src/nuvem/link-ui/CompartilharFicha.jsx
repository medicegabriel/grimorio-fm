/* Fichas por Link, etapa 3 (2026-12-02): o diálogo "Compartilhar Ficha" do dono. Guia: docs/fichas-por-link.md.

   A tela só desenha: o que acontece mora em ../link-dono.js (banco, espera do envio e a máquina de estados). Chega sob
   demanda pelo App.jsx. No computador é uma janela no meio da tela, no celular a folha de baixo (D-87).

   ⚠ O diálogo vai por portal para DENTRO de `#afty-ficha`, embrulhado em `e-g2 e-portal`: os tokens `--afty-*` do tema
   moram na raiz da Ficha, e um irmão dela sairia com as cores de fora. */
import React, { useEffect, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, Copy, Link2, Link2Off, Loader2, LogIn, RefreshCw, Share2 } from "lucide-react";
import FolhaInferior from "../../celular/FolhaInferior";
import { useCamadaDeVoltar } from "../../celular/camadas";
import { lerEntrada } from "../../celular/pilha";
import { useCelular } from "../../celular/usar-celular";
import { ESTADOS_DONO as D, urlDoLink } from "../link-contrato";
import { ESTADO_INICIAL, ROTULOS as R, executarPedido, prepararParaCompartilhar, proximoEstadoDono } from "../link-dono";
import { entrar, lerEstadoNuvem } from "../nuvem-sync";
import "./compartilhar.css";

const ID_TITULO = "fl-titulo-compartilhar";

/* ⚠ O DIÁLOGO NASCE DE UM ITEM DE MENU, e o menu é uma camada do histórico (camadas.js): ao fechar, ele desfaz a
   própria entrada com um `history.back()` atrasado. Empilhar a do diálogo antes disso deixaria a do menu morta no meio
   da pilha, e o Voltar do aparelho pediria um toque a mais para nada. Então o diálogo só aparece depois que a entrada
   de cima deixa de ser a de um painel (o `popstate` do menu). O prazo cobre o caso de a camada de cima ser outra. */
function useDepoisDoMenu() {
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let prazo = null;
    const liberar = () => setPronto(true);
    const emCamada = typeof history !== "undefined" && !!lerEntrada(history.state)?.camada;
    if (emCamada) window.addEventListener("popstate", liberar, { once: true });
    prazo = setTimeout(liberar, emCamada ? 400 : 0);
    return () => { clearTimeout(prazo); window.removeEventListener("popstate", liberar); };
  }, []);
  return pronto;
}

const dataEHora = (iso) => {
  const d = new Date(iso ?? "");
  return Number.isFinite(d.getTime())
    ? d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : null;
};

function Aviso({ children }) {
  return <p className="fl-aviso" role="alert"><AlertTriangle aria-hidden="true" />{children}</p>;
}

function Espera({ children }) {
  return <p className="fl-estado" role="status"><Loader2 className="fl-gira" aria-hidden="true" />{children}</p>;
}

function Botao({ icone: Icone, tom, children, ...resto }) {
  return (
    <button type="button" className="afty-botao" data-afty-tom={tom} {...resto}>
      {Icone && <Icone aria-hidden="true" />}{children}
    </button>
  );
}

/* O login volta à MESMA página (`destinoDoLogin`). Quando nem a ida ao provedor sai, o aviso fica aqui. */
function Contas() {
  const [falhou, setFalhou] = useState(false);
  const ir = async (provedor) => {
    setFalhou(false);
    try {
      await entrar(provedor);
      if (lerEstadoNuvem().fase === "erro") setFalhou(true);
    } catch {
      setFalhou(true);
    }
  };
  return (
    <>
      <div className="fl-acoes">
        <Botao icone={LogIn} tom="destaque" onClick={() => ir("google")}>{R.entrarGoogle}</Botao>
        <Botao icone={LogIn} onClick={() => ir("discord")}>{R.entrarDiscord}</Botao>
      </div>
      {falhou && <Aviso>{R.erro}</Aviso>}
    </>
  );
}

function LinkAtivo({ nome, link, onTrocar, onRevogar }) {
  const url = urlDoLink(window.location.origin, link.token);
  const campo = useRef(null);
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!copiado) return undefined;
    const t = setTimeout(() => setCopiado(false), 2500);
    return () => clearTimeout(t);
  }, [copiado]);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    } catch {
      // Sem área de transferência (permissão negada, página sem HTTPS): o endereço fica marcado para copiar à mão.
      campo.current?.focus();
      campo.current?.select();
    }
  };
  // Cancelar a folha de envio do aparelho rejeita a promessa, e não é erro.
  const enviar = () => { navigator.share({ title: nome || R.titulo, url }).catch(() => {}); };
  const quando = dataEHora(link.atualizadoEm);
  return (
    <>
      <p className="fl-estado"><Link2 aria-hidden="true" />{R.com_link}</p>
      <input ref={campo} className="afty-campo fl-url" readOnly value={url} aria-label={R.com_link} data-compartilhar-url onFocus={(ev) => ev.target.select()} />
      {quando && <p className="fl-hora">{R.ultimaSincronizacao}<b>{quando}</b></p>}
      <div className="fl-acoes">
        <Botao icone={copiado ? Check : Copy} tom="destaque" onClick={copiar} data-compartilhar-copiar>
          <span aria-live="polite">{copiado ? R.copiado : R.copiar}</span>
        </Botao>
        {typeof navigator.share === "function" && <Botao icone={Share2} onClick={enviar} data-compartilhar-enviar>{R.enviarLink}</Botao>}
      </div>
      <div className="fl-acoes fl-separadas">
        <Botao icone={RefreshCw} onClick={onTrocar} data-compartilhar-trocar>{R.trocar}</Botao>
        <Botao icone={Link2Off} tom="dano" onClick={onRevogar} data-compartilhar-revogar>{R.revogar}</Botao>
      </div>
    </>
  );
}

function Pergunta({ texto, tom, despachar }) {
  return (
    <>
      <Aviso>{texto}</Aviso>
      <div className="fl-acoes">
        <Botao tom={tom} onClick={() => despachar({ tipo: "confirmar" })} data-compartilhar-confirmar>{R.confirmar}</Botao>
        {/* O foco cai no botão seguro (D-28). */}
        <Botao onClick={() => despachar({ tipo: "cancelar" })} data-compartilhar-cancelar data-foco>{R.cancelar}</Botao>
      </div>
    </>
  );
}

function Corpo({ e, nome, despachar }) {
  switch (e.estado) {
    case D.SEM_CONTA:
    case D.CONTA_ANONIMA:
      return (
        <>
          <p className="fl-estado"><LogIn aria-hidden="true" />{e.estado === D.SEM_CONTA ? R.sem_conta : R.conta_anonima}</p>
          <Contas />
        </>
      );
    case D.ENVIANDO: return <Espera>{R.enviando}</Espera>;
    case D.CARREGANDO: return <Espera>{R.carregando}</Espera>;
    case D.GRANDE_DEMAIS: return <Aviso>{R.grande_demais}</Aviso>;
    case D.NAO_SUPORTADA: return <Aviso>{R.nao_suportada}</Aviso>;
    case D.INDISPONIVEL: return <Aviso>{R.indisponivel}</Aviso>;
    case D.SEM_LINK:
      return (
        <>
          <p className="fl-estado" role="status"><Link2Off aria-hidden="true" />{e.revogado ? R.revogado : R.sem_link}</p>
          <div className="fl-acoes">
            <Botao icone={Link2} tom="destaque" onClick={() => despachar({ tipo: "criar" })} data-compartilhar-criar>{R.criar}</Botao>
          </div>
        </>
      );
    case D.COM_LINK:
      return <LinkAtivo key={e.link.token} nome={nome} link={e.link} onTrocar={() => despachar({ tipo: "trocar" })} onRevogar={() => despachar({ tipo: "revogar" })} />;
    case D.CONFIRMAR_TROCA: return <Pergunta texto={R.confirmar_troca} tom="destaque" despachar={despachar} />;
    case D.CONFIRMAR_REVOGACAO: return <Pergunta texto={R.confirmar_revogacao} tom="dano" despachar={despachar} />;
    case D.ERRO:
    default:
      return (
        <>
          <Aviso>{R.erro}</Aviso>
          <div className="fl-acoes">
            <Botao icone={RefreshCw} tom="destaque" onClick={() => despachar({ tipo: "tentar" })} data-compartilhar-tentar>{R.tentarDeNovo}</Botao>
          </div>
        </>
      );
  }
}

function Conteudo({ e, nome, despachar, onFechar }) {
  const raiz = useRef(null);
  /* O botão tocado some quando o estado muda: o foco não pode cair no corpo da página, atrás do véu. ⚠ Na abertura este
     efeito roda ANTES do da janela ou da folha, que guardam quem tinha o foco para devolver no fechamento: por isso ele só
     age quando o foco já caiu, e nunca o toma de quem abriu. */
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const seguro = el.querySelector("[data-foco]");
    if (seguro) seguro.focus({ preventScroll: true });
    else if (!document.activeElement || document.activeElement === document.body) el.focus({ preventScroll: true });
  }, [e.estado]);
  return (
    <div ref={raiz} className="fl-conteudo" tabIndex={-1} data-compartilhar-estado={e.estado}>
      <h2 className="fl-titulo" id={ID_TITULO}>{R.titulo}</h2>
      <Corpo e={e} nome={nome} despachar={despachar} />
      <div className="fl-rodape">
        <Botao onClick={onFechar} data-compartilhar-fechar>{R.fechar}</Botao>
      </div>
    </div>
  );
}

const FOCAVEIS = "button, a[href], input, select, textarea, [tabindex]";

/* A janela do computador: véu, foco preso, Esc e o Voltar do navegador. No celular tudo isso é da `FolhaInferior`. */
function Janela({ dentro, onFechar, children }) {
  const caixa = useRef(null);
  const fechar = useRef(onFechar);
  useEffect(() => { fechar.current = onFechar; });
  useCamadaDeVoltar(true, () => fechar.current?.());

  useEffect(() => {
    const antes = document.activeElement;
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caixa.current?.focus({ preventScroll: true });
    // Na captura da janela, para o Esc daqui não fechar também o que a Ficha tem aberto atrás.
    const tecla = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); fechar.current?.(); return; }
      if (ev.key !== "Tab" || !caixa.current) return;
      const alvos = [...caixa.current.querySelectorAll(FOCAVEIS)].filter((el) => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
      const primeiro = alvos[0];
      const ultimo = alvos.at(-1);
      const atual = document.activeElement;
      if (!primeiro || !caixa.current.contains(atual) || (ev.shiftKey ? atual === primeiro || atual === caixa.current : atual === ultimo)) {
        ev.preventDefault();
        (ev.shiftKey ? ultimo : primeiro)?.focus();
      }
    };
    window.addEventListener("keydown", tecla, true);
    return () => {
      window.removeEventListener("keydown", tecla, true);
      document.body.style.overflow = rolagem;
      if (antes && document.contains(antes)) antes.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="e-g2 e-portal">
      <div className="fl-compartilhar" data-modo="janela">
        <div className="fl-veu" onClick={() => fechar.current?.()} aria-hidden="true" />
        <div ref={caixa} className="fl-caixa" role="dialog" aria-modal="true" aria-labelledby={ID_TITULO} tabIndex={-1}>
          {children}
        </div>
      </div>
    </div>,
    dentro,
  );
}

export default function CompartilharFicha({ chave, ficha, onFechar }) {
  const celular = useCelular();
  const pronto = useDepoisDoMenu();
  const [e, despachar] = useReducer(proximoEstadoDono, ESTADO_INICIAL);
  /* A ficha de agora, sem refazer o pedido a cada gravação dela. */
  const alvo = useRef({ chave, ficha });
  useEffect(() => { alvo.current = { chave, ficha }; });

  useEffect(() => {
    const controle = new AbortController();
    const entregar = (evento) => { if (!controle.signal.aborted) despachar(evento); };
    const agora = alvo.current;
    if (e.estado === D.ENVIANDO) {
      prepararParaCompartilhar(agora, { sinal: controle.signal }).then((resultado) => entregar({ tipo: "preparo", resultado }));
    } else if (e.estado === D.CARREGANDO) {
      executarPedido(e.pedido, { chave: agora.chave, id: agora.ficha.id }).then((resposta) => entregar({ tipo: "resposta", resposta }));
    }
    return () => controle.abort();
  }, [e]);

  if (!pronto || typeof document === "undefined") return null;
  const dentro = document.getElementById("afty-ficha") ?? document.body;
  const conteudo = <Conteudo e={e} nome={ficha.name} despachar={despachar} onFechar={onFechar} />;
  if (celular) {
    return (
      <FolhaInferior aberta onFechar={onFechar} rotulo={R.titulo} dentro={dentro} classe="e-g2 e-portal" conterFoco>
        <div className="fl-compartilhar" data-modo="folha">{conteudo}</div>
      </FolhaInferior>
    );
  }
  return <Janela dentro={dentro} onFechar={onFechar}>{conteudo}</Janela>;
}

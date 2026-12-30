import { useEffect, useRef, useState } from "react";
import {
  ArrowRight, Check, Circle, CircleUserRound, Download, Eye, EyeOff, Image as IconeDaImagem, ImageOff, ImagePlus, ImageUp, Map as IconeDoMapa, MapPin, Plus, RefreshCw,
  Upload, X,
} from "lucide-react";
import { Aviso, Dialogo, Retrato } from "../../telas/pecas-encontro.jsx";
import { LADO_PECA } from "../../telas/pecas-dados.js";
import { IMAGENS_ACEITAS, nomeDoArquivo } from "../gaveta.js";
import { comImagemDecodificada } from "../importar/limites.js";
import { UsoDaSala } from "./GavetaDoMapa.jsx";
import { spriteDoToken } from "./desenho-comum.js";
import { useMiniatura } from "./usar-miniatura.js";
import "./gaveta.css";

/* VTT dos Encontros, as PEÇAS do soltar e da gaveta (2026-12-28): a escolha Mapa ou Token, o Revelar, a peça na mão do dedo, o
   fantasma do arrasto, o convite da Sala sem cena e os dois diálogos. Nenhuma grava nada: quem grava é `encontros/telas/usar-gaveta.jsx`. */

/* A miniatura de um arquivo que ainda não está no depósito, reduzida na fila de uma decodificação por vez. */
function useReduzida(arquivo, lado) {
  const [feita, setFeita] = useState({ arquivo: null, url: null });
  useEffect(() => {
    if (!arquivo) return undefined;
    let vivo = true;
    let url = null;
    comImagemDecodificada(arquivo, async (imagem) => {
      const f = Math.min(1, lado / Math.min(imagem.width, imagem.height));
      const [w, h] = [Math.max(1, Math.round(imagem.width * f)), Math.max(1, Math.round(imagem.height * f))];
      const pequena = await createImageBitmap(imagem, 0, 0, imagem.width, imagem.height, { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" });
      const tela = Object.assign(document.createElement("canvas"), { width: w, height: h });
      tela.getContext("2d").drawImage(pequena, 0, 0);
      pequena.close();
      return new Promise((ok) => { tela.toBlob(ok, "image/webp", 0.85); });
    }).then((r) => {
      if (!vivo || !r.ok || !r.valor) return;
      url = URL.createObjectURL(r.valor);
      setFeita({ arquivo, url });
    }).catch(() => {});
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); };
  }, [arquivo, lado]);
  return feita.arquivo === arquivo ? feita.url : null;
}

/** Soltou uma imagem no mapa: o que ela é. `alvo` é o nome do token embaixo dela, que pode ficar com ela. A que já é token não vira mapa (`aoMapa` null). */
export function EscolhaDaImagem({ arquivo = null, midia = null, nome, largura, altura, alvo = null, ocupado = false, aoAlvo, aoMapa, aoToken, onFechar }) {
  const doArquivo = useReduzida(arquivo, 96);
  const doDeposito = useMiniatura(midia);
  const url = doArquivo ?? doDeposito;
  const caixa = useRef(null);
  useEffect(() => { caixa.current?.querySelector(".vtt-escolha-dois button")?.focus({ preventScroll: true }); }, []);
  return (
    <div ref={caixa} className="vtt-escolha" role="dialog" aria-label={`Usar ${nome}`} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onFechar(); } }}>
      <header>
        {url ? <img className="vtt-escolha-imagem" src={url} alt="" /> : <span className="vtt-escolha-imagem" />}
        <div><strong title={nome}>{nome}</strong><span>{largura} x {altura} px</span></div>
        <button type="button" className="vtt-botao" aria-label="Fechar" title="Fechar" onClick={onFechar}><X size={18} aria-hidden="true" /></button>
      </header>
      <div className="vtt-escolha-dois">
        {alvo !== null && (
          <button type="button" className="vtt-botao vtt-escolha-alvo" disabled={ocupado} title={`Usar em ${alvo}`} onClick={aoAlvo}><ImageUp size={20} aria-hidden="true" /><span>Usar em {alvo}</span></button>
        )}
        {aoMapa && <button type="button" className="vtt-botao" disabled={ocupado} onClick={aoMapa}><IconeDoMapa size={22} aria-hidden="true" />Mapa</button>}
        <button type="button" className="vtt-botao" data-largo={!aoMapa || undefined} disabled={ocupado} onClick={aoToken}><CircleUserRound size={22} aria-hidden="true" />{alvo === null ? "Token" : "Novo Token"}</button>
      </div>
    </div>
  );
}

/** Ao lado do token que acabou de cair no mapa Oculto. */
export function RevelarToken({ aoRevelar }) {
  return (
    <div className="vtt-revelar" role="group" aria-label="Visão dos Jogadores">
      <span><EyeOff size={16} aria-hidden="true" />Oculto</span>
      <button type="button" className="vtt-botao" aria-pressed="true" onClick={aoRevelar}><Eye size={16} aria-hidden="true" />Revelar</button>
    </div>
  );
}

const RetratoDaPeca = ({ peca, tamanho }) => {
  const doDeposito = useMiniatura(peca.midia ?? null);
  return <Retrato url={(peca.url ?? doDeposito) || null} foco={peca.foco} nome={peca.nome} tamanho={tamanho} />;
};

/** A peça escolhida no dedo, até o toque no mapa. */
export function PecaNaMao({ peca, onFechar }) {
  return (
    <div className="vtt-na-mao" role="status">
      <RetratoDaPeca peca={peca} />
      <div><strong>{peca.nome}</strong><span>Toque no Mapa</span></div>
      <button type="button" className="vtt-botao" aria-label="Largar" title="Largar" onClick={onFechar}><X size={18} aria-hidden="true" /></button>
    </div>
  );
}

/** A peça que segue o cursor, com o fio até de onde ela saiu. Anda direto no elemento, sem renderizar. */
export function Fantasma({ peca, de }) {
  const corpo = useRef(null);
  const fio = useRef(null);
  const midia = useMiniatura(peca.midia ?? null);
  useEffect(() => {
    const por = ({ clientX: x, clientY: y }) => {
      corpo.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      const d = `M${de.x} ${de.y}Q${(de.x + x) / 2} ${Math.min(de.y, y) - Math.abs(x - de.x) / 6} ${x} ${y}`;
      for (const p of fio.current.children) p.setAttribute("d", d);
    };
    por({ clientX: de.x, clientY: de.y });
    window.addEventListener("pointermove", por);
    document.documentElement.classList.add("vtt-arrastando-peca");
    return () => {
      window.removeEventListener("pointermove", por);
      document.documentElement.classList.remove("vtt-arrastando-peca");
    };
  }, [de]);
  const cartao = peca.tipo === "mapa" || peca.tipo === "imagem";
  return (
    <>
      <svg className="vtt-fio" aria-hidden="true" ref={fio} style={{ width: "100vw", height: "100vh" }}><path /><path /></svg>
      <div ref={corpo} className="vtt-fantasma" aria-hidden="true">
        {cartao ? (midia ? <img src={midia} alt="" /> : <span className="vtt-gv-imagem"><IconeDoMapa size={20} /></span>) : <RetratoDaPeca peca={peca} />}
      </div>
    </>
  );
}

export function SolteAqui({ rotulo }) {
  return <div className="vtt-solte" role="status"><strong><Download size={20} aria-hidden="true" />{rotulo}</strong></div>;
}

function ImagemDaCena({ arquivo = null, midia = null }) {
  const doArquivo = useReduzida(arquivo, 320);
  const doDeposito = useMiniatura(midia);
  const url = doArquivo ?? doDeposito;
  return <span className="vtt-gv-imagem">{url ? <img src={url} alt="" /> : <IconeDoMapa size={20} aria-hidden="true" />}</span>;
}

function Marcar({ rotulo, marcado, aoMudar, parado = false }) {
  return (
    <label className="vtt-marcar" data-parada={parado || undefined}>
      <span className="ec-caixa"><input type="checkbox" checked={marcado} disabled={parado} onChange={(e) => aoMudar(e.target.checked)} /></span>{rotulo}
    </label>
  );
}

const rotuloDeLevar = (n) => (n === 1 ? "Levar o Token" : `Levar os ${n} Tokens`);

/**
 * O mapa novo com uma cena aberta. Abrir para a Mesa nasce desmarcado: trocar a cena que os jogadores veem é sempre um pedido.
 * `aoCriar({ abrir, levar })` e `aoTrocar()`. `antiga` é a miniatura do piso, ou null com ele sem imagem.
 */
export function DestinoDoMapa({ arquivo, nome, peso, tokens, antiga, uso, ocupado, erro, aoCriar, aoTrocar, onFechar }) {
  const [abrir, setAbrir] = useState(false);
  const [levar, setLevar] = useState(true);
  return (
    <Dialogo titulo={`${nome} (${peso})`} onFechar={() => { if (!ocupado) onFechar(); }} largura="680px">
      {erro && <Aviso papel="alert">{erro}</Aviso>}
      <div className="vtt-destino">
        <section aria-label="Cena Nova">
          <div className="vtt-destino-imagem"><ImagemDaCena arquivo={arquivo} /></div>
          <strong>Cena Nova</strong>
          <Marcar rotulo="Abrir para a Mesa" marcado={abrir} aoMudar={setAbrir} />
          {tokens > 0 && <Marcar rotulo={rotuloDeLevar(tokens)} marcado={levar} aoMudar={setLevar} parado={!abrir} />}
          <UsoDaSala uso={uso} />
          <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={ocupado} onClick={() => aoCriar({ abrir, levar })}><Plus aria-hidden="true" />Criar Cena Nova</button>
        </section>
        <section aria-label={antiga ? "Trocar a Imagem Deste Piso" : "Usar Neste Piso"}>
          <div className="vtt-destino-imagem">{antiga && <><ImagemDaCena midia={antiga} /><ArrowRight size={18} aria-hidden="true" /></>}<ImagemDaCena arquivo={arquivo} /></div>
          <strong>{antiga ? "Trocar a Imagem Deste Piso" : "Usar Neste Piso"}</strong>
          {antiga && <Aviso>Paredes, Luzes e Névoa Continuam</Aviso>}
          <UsoDaSala uso={uso} />
          <button type="button" className="afty-botao" disabled={ocupado} onClick={aoTrocar}><RefreshCw aria-hidden="true" />{antiga ? "Trocar Imagem" : "Usar Imagem"}</button>
        </section>
      </div>
    </Dialogo>
  );
}

/** Um mapa salvo, com outra cena aberta. `aoAbrir({ levar })`. */
export function AbrirMapaSalvo({ nome, midia, tokens, aoAbrir, onFechar }) {
  const [levar, setLevar] = useState(true);
  return (
    <Dialogo titulo={nome} onFechar={onFechar} largura="24rem" rodape={(
      <>
        <button type="button" className="afty-botao" onClick={onFechar}>Cancelar</button>
        <button type="button" className="afty-botao" data-afty-tom="destaque" data-foco-inicial onClick={() => aoAbrir({ levar })}>Abrir para a Mesa</button>
      </>
    )}>
      <div className="vtt-destino-imagem"><ImagemDaCena midia={midia} /></div>
      {tokens > 0 && <Marcar rotulo={rotuloDeLevar(tokens)} marcado={levar} aoMudar={setLevar} />}
    </Dialogo>
  );
}

const LADO_DA_PREVIA = 92;

/* O token como ele vai ficar no mapa: o mesmo desenho dos dois desenhistas. */
function PreviaDoToken({ url, nome, livre }) {
  const lugar = useRef(null);
  const [lida, setLida] = useState({ url: null, imagem: null });
  useEffect(() => {
    if (!url) return undefined;
    let vivo = true;
    const imagem = new Image();
    if (/^https?:/i.test(url)) imagem.crossOrigin = "anonymous";
    imagem.onload = () => { if (vivo) setLida({ url, imagem }); };
    imagem.src = url;
    return () => { vivo = false; };
  }, [url]);
  const imagem = url && lida.url === url ? lida.imagem : null;
  useEffect(() => {
    const { canvas, tamanho } = spriteDoToken({ lado: 1, nome, retrato: imagem, livre }, LADO_DA_PREVIA, {});
    canvas.style.width = canvas.style.height = `${tamanho}px`;
    lugar.current.replaceChildren(canvas);
  }, [imagem, nome, livre]);
  return <div ref={lugar} className="vtt-token-previa" role="img" aria-label="Prévia do Token" />;
}

const FORMATOS = [{ livre: false, rotulo: "Redondo", icone: Circle }, { livre: true, rotulo: "Original", icone: IconeDaImagem }];

function Formato({ livre, aoMudar }) {
  return (
    <div className="ec-rotulado"><span>Formato</span>
      <div className="vtt-lados" data-dois role="group" aria-label="Formato">
        {FORMATOS.map((f) => (
          <button key={f.rotulo} type="button" className="ec-segmento" aria-pressed={livre === f.livre} onClick={() => aoMudar(f.livre)}><f.icone size={16} aria-hidden="true" />{f.rotulo}</button>
        ))}
      </div>
    </div>
  );
}

function Guardada({ peca, marcada, aoEscolher }) {
  const url = useMiniatura(peca.midia);
  return (
    <li>
      <button type="button" aria-pressed={marcada} aria-label={peca.nome} title={peca.nome} onClick={aoEscolher}>{url ? <img src={url} alt="" draggable={false} /> : <IconeDaImagem size={20} aria-hidden="true" />}</button>
    </li>
  );
}

/**
 * A imagem de um token que já existe, de qualquer combatente. `midia` é a arte de agora (ou null), e `daFicha` o retrato que volta sem ela.
 * `guardadas` são as peças deste aparelho. `aoConfirmar({ peca | arquivo | midia, livre })`: `midia` null tira a imagem.
 */
export function ImagemDoToken({ nome, midia, daFicha, livre: inicial, guardadas, noToque, ocupado, erro, aoConfirmar, onFechar }) {
  const [livre, setLivre] = useState(inicial);
  const [nova, setNova] = useState(null); // { peca }, { arquivo } ou { semImagem }
  const seletor = useRef(null);
  const doArquivo = useReduzida(nova?.arquivo ?? null, 256);
  const doDeposito = useMiniatura(nova ? nova.peca?.midia ?? null : midia);
  const temImagem = Boolean(nova?.peca || nova?.arquivo || (!nova && midia) || daFicha);
  const url = nova?.arquivo ? doArquivo : nova?.peca || (!nova && midia) ? doDeposito : daFicha;
  const mudou = nova || livre !== inicial;
  return (
    <Dialogo titulo={`Imagem de ${nome}`} onFechar={() => { if (!ocupado) onFechar(); }} largura="28rem" rodape={(
      <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={!mudou || ocupado} style={{ flex: 1, justifyContent: "center", minHeight: 40 }}
        onClick={() => aoConfirmar({ livre, ...(nova?.peca ? { peca: nova.peca } : nova?.arquivo ? { arquivo: nova.arquivo } : { midia: nova ? null : midia }) })}>
        <Check aria-hidden="true" />Aplicar
      </button>
    )}>
      {erro && <Aviso papel="alert">{erro}</Aviso>}
      <div className="vtt-token-novo">
        <PreviaDoToken url={url ?? null} nome={nome} livre={livre} />
        <div className="vtt-token-botoes">
          <button type="button" className="afty-botao" data-foco-inicial onClick={() => seletor.current?.click()}>
            {noToque ? <ImagePlus aria-hidden="true" /> : <Upload aria-hidden="true" />}{noToque ? "Galeria" : "Enviar Arquivo"}
          </button>
          {(midia || nova?.peca || nova?.arquivo) && !nova?.semImagem && (
            <button type="button" className="afty-botao" onClick={() => setNova(midia ? { semImagem: true } : null)}><ImageOff aria-hidden="true" />Tirar Imagem</button>
          )}
          <input ref={seletor} type="file" hidden accept={IMAGENS_ACEITAS} data-envio="imagem-do-token" onChange={(e) => {
            const [arquivo] = e.target.files;
            e.target.value = "";
            if (arquivo) setNova({ arquivo });
          }} />
        </div>
      </div>
      {temImagem && <Formato livre={livre} aoMudar={setLivre} />}
      {guardadas.length > 0 && (
        <div className="ec-rotulado"><span>Neste Aparelho</span>
          <ul className="vtt-imagens" aria-label="Imagens Guardadas">
            {guardadas.map((p) => (
              <Guardada key={p.chave} peca={p} marcada={nova ? nova.peca?.chave === p.chave : p.sha === midia} aoEscolher={() => setNova(p.sha === midia ? null : { peca: p })} />
            ))}
          </ul>
        </div>
      )}
    </Dialogo>
  );
}

const LADOS = ["jogador", "aliado", "inimigo"];

/**
 * O token sem ficha. `arquivo` é a imagem nova e `midia` a que já é token. Sem nenhuma das duas ele fica com a inicial do nome. Com a luta
 * ativa e Entrar na Ordem, a iniciativa vai junto. `aoConfirmar({ nome, livre, lado, naOrdem, iniciativa })`.
 */
export function NovoToken({ arquivo = null, midia = null, nome: inicial, emLuta, ocupado, erro, aoConfirmar, onFechar }) {
  const [nome, setNome] = useState(inicial ?? nomeDoArquivo(arquivo?.name, "Token"));
  const [livre, setLivre] = useState(false);
  const [lado, setLado] = useState("inimigo");
  const [naOrdem, setNaOrdem] = useState(true);
  const [iniciativa, setIniciativa] = useState("");
  const doArquivo = useReduzida(arquivo, 256);
  const doDeposito = useMiniatura(midia);
  const pede = emLuta && naOrdem;
  const pronto = nome.trim() && (!pede || /\d/.test(iniciativa)) && !ocupado;
  const confirmar = () => { if (pronto) aoConfirmar({ nome: nome.trim(), livre, lado, naOrdem, iniciativa: pede ? Math.trunc(Number(iniciativa) || 0) : null }); };
  return (
    <Dialogo titulo="Novo Token" onFechar={() => { if (!ocupado) onFechar(); }} largura="26rem" rodape={(
      <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={!pronto} onClick={confirmar} style={{ flex: 1, justifyContent: "center", minHeight: 40 }}>
        <MapPin aria-hidden="true" />Colocar no Mapa
      </button>
    )}>
      {erro && <Aviso papel="alert">{erro}</Aviso>}
      <div className="vtt-token-novo">
        <PreviaDoToken url={doArquivo ?? doDeposito ?? null} nome={nome} livre={livre} />
        <label className="ec-rotulado"><span>Nome</span>
          <input className="ec-campo" value={nome} maxLength={60} data-foco-inicial onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") confirmar(); }} />
        </label>
      </div>
      {(arquivo || midia) && <Formato livre={livre} aoMudar={setLivre} />}
      <div className="ec-rotulado"><span>Lado</span>
        <div className="vtt-lados" role="group" aria-label="Lado">
          {LADOS.map((l) => {
            const { rotulo, icone: Icone } = LADO_PECA[l];
            return <button key={l} type="button" className="ec-segmento" aria-pressed={lado === l} onClick={() => setLado(l)}><Icone size={16} aria-hidden="true" />{rotulo}</button>;
          })}
        </div>
      </div>
      <Marcar rotulo="Entrar na Ordem" marcado={naOrdem} aoMudar={setNaOrdem} />
      {pede && (
        <label className="ec-rotulado ec-rotulado-linha"><span>Iniciativa</span>
          <input className="ec-campo ec-campo-num" inputMode="numeric" data-largura="larga" value={iniciativa} onChange={(e) => setIniciativa(e.target.value.replace(/[^\d+-]/g, ""))} />
        </label>
      )}
    </Dialogo>
  );
}

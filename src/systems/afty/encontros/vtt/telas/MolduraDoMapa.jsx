import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle, ArrowLeft, Crosshair, FolderSearch, LocateFixed, Maximize2, MousePointer2, PanelRight, Pause, Play, Settings, Swords,
  Wrench, X, ZoomIn, ZoomOut,
} from "lucide-react";
import "../../../ficha/ficha.css";
import "./vtt.css";
import FolhaInferior from "../../../../../celular/FolhaInferior.jsx";
import { useCamadaDeVoltar } from "../../../../../celular/camadas.js";
import { useCelular } from "../../../../../celular/usar-celular.js";
import { useFaixaDeLargura } from "../../telas/pecas-dados.js";
import { criarCamera } from "./camera.js";
import { acoes as lerAcoes, assinar as assinarEncaixes, doPapel, paineis as lerPaineis } from "./paineis.js";
import { ferramentas as lerFerramentas } from "../ferramentas/itens.js";
import { celulaDe } from "./geometria.js";
import { limitesDaCena, pisoDaCena } from "./mapas.js";
import { gravarPreferencia, lerPreferencia } from "./preferencia.js";
import { NOMES, criarDesenhistaComQueda, sondarAceleracao } from "./selecao.js";
import { useGestos } from "./usar-gestos.js";

/* VTT dos Encontros, a MOLDURA do mapa: barra de cima, trilho de ferramentas, o mapa, a câmera, os painéis e
   os encaixes. Tarefa T-11, 2026-12-08. Plano: seções 2.2, 2.3, 2.4, 3.2 e 6.3.

   Ela não lê o Encontro nem grava nada: recebe a cena, os tokens e a visão prontos e devolve intenções
   (`aoSoltarToken`, `aoSelecionar`, `aoAbrirFicha`). Quem liga os dois lados é T-19.

   Painéis, ações da barra e ferramentas entram pelos encaixes (./encaixes.js), sem editar este arquivo.

   LEIAUTE POR FAIXA (T-43, 2026-12-09, seção 2.3). A faixa vem da largura da própria moldura (as da luta):
   - larga: barra de cima completa, trilho à esquerda, e UM painel à direita, fixo e recolhível, com os
     painéis do lado direito como abas (Ordem, Ficha e Registro entram assim, e as Configurações são a
     última aba). A biblioteca (lado esquerdo) abre numa gaveta sobre o mapa.
   - média: o mesmo, com o trilho compacto e o painel da direita por cima do mapa.
   - estreita (celular): mapa em tela cheia, a faixa da luta embaixo da barra (`faixaDaLuta`), o botão de
     ferramentas no canto de baixo, e o painel das abas numa folha inferior. A biblioteca só abre para o
     Mestre.
   Controle `soNoComputador` fica Indisponível no toque (ponteiro de dedo, e não a largura), sem texto, nunca some do lugar. */

const FAIXAS = [["estreita", 0], ["media", 760], ["larga", 1180]]; // as da luta (seção 2.3)
/* O `soNoComputador` segue o ponteiro (celular e tablet), e não a largura da janela (decisão do autor, 2026-12-09). */
const DE_DEDO = "(pointer: coarse)";
const PASSO_DO_TECLADO = 64; // px de tela por seta
const CELULA_NA_CENA_VAZIA = 56; // px de tela

/* O `import()` mantém cada desenhista fora do pedaço da moldura, e o `pixi.js` só baixa se for usado. */
const CARREGAR = {
  canvas2d: () => import("./desenhista-canvas.js").then((m) => m.criarDesenhistaCanvas),
  pixijs: () => import("./desenhista-pixi.js").then((m) => m.criarDesenhistaPixi),
};

let sondaDoAparelho = null;
const sondar = () => (sondaDoAparelho ??= sondarAceleracao());

const OPCOES_DE_DESENHISTA = [["automatico", "Automático"], ["pixijs", NOMES.pixijs], ["canvas2d", NOMES.canvas2d]];

const componentesDePainel = new Map(); // o `lazy` precisa ser sempre o mesmo por painel
const componenteDe = (painel) => {
  if (componentesDePainel.get(painel.id)?.de !== painel) {
    componentesDePainel.set(painel.id, { de: painel, C: lazy(painel.carregar) });
  }
  return componentesDePainel.get(painel.id).C;
};

function Aviso({ children, acao = null, onFechar = null }) {
  return (
    <div className="vtt-aviso" role="status">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{children}</span>
      {acao}
      {onFechar && (
        <button type="button" className="vtt-botao" onClick={onFechar} aria-label="Fechar Aviso"><X size={16} aria-hidden="true" /></button>
      )}
    </div>
  );
}

class GuardaDoPainel extends Component {
  state = { falhou: false };
  static getDerivedStateFromError() {
    return { falhou: true };
  }
  render() {
    return this.state.falhou ? <Aviso>Não Foi Possível Abrir o Painel</Aviso> : this.props.children;
  }
}

function PainelDeConfiguracoes({ preferencia, aoEscolher, emUso }) {
  return (
    <details className="vtt-avancadas">
      <summary>Avançadas</summary>
      <fieldset className="vtt-opcoes">
        <legend>Desenhista</legend>
        {OPCOES_DE_DESENHISTA.map(([valor, rotulo]) => (
          <label key={valor} className="vtt-opcao">
            <input type="radio" name="vtt-desenhista" value={valor} checked={preferencia === valor} onChange={() => aoEscolher(valor)} />
            {rotulo}
          </label>
        ))}
      </fieldset>
      {emUso && <div className="vtt-em-uso">Em Uso: {NOMES[emUso]}</div>}
    </details>
  );
}

function BotaoDeIcone({ icone: Icone, rotulo, ativo, ...resto }) {
  return (
    <button type="button" className="vtt-botao" aria-label={rotulo} title={rotulo} aria-pressed={ativo} {...resto}>
      <Icone size={18} aria-hidden="true" />
    </button>
  );
}

/** O motivo de um painel ou ação estar Indisponível agora, ou null. No toque o `soNoComputador` apaga sem motivo escrito. */
const motivoDe = (item, consulta, noToque) => (item.soNoComputador && noToque ? item.rotulo ?? item.titulo : item.indisponivel?.(consulta) ?? null);

/** As abas do painel da direita (e da folha do celular). Setas e Home e End trocam de aba, como em toda lista de abas. */
function AbasDoPainel({ abas, ativa, aoEscolher }) {
  const lista = useRef(null);
  const teclar = (e) => {
    const livres = abas.filter((a) => !a.motivo);
    const i = livres.findIndex((a) => a.id === ativa);
    const salto = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let alvo = null;
    if (salto) alvo = livres[(Math.max(i, 0) + salto + livres.length) % livres.length];
    else if (e.key === "Home") alvo = livres[0];
    else if (e.key === "End") alvo = livres.at(-1);
    if (!alvo) return;
    e.preventDefault();
    aoEscolher(alvo.id);
    lista.current?.querySelector(`[data-aba="${CSS.escape(alvo.id)}"]`)?.focus();
  };
  return (
    <div ref={lista} className="vtt-abas" role="tablist" aria-label="Painéis" onKeyDown={teclar}>
      {abas.map((a) => (
        <button
          key={a.id} type="button" role="tab" className="vtt-aba" data-aba={a.id} aria-selected={ativa === a.id}
          tabIndex={ativa === a.id ? 0 : -1} disabled={Boolean(a.motivo)} title={a.motivo ?? a.titulo}
          aria-label={a.soIcone ? a.titulo : undefined} onClick={() => aoEscolher(a.id)}
        >
          <a.icone size={16} aria-hidden="true" />{!a.soIcone && <span>{a.titulo}</span>}
        </button>
      ))}
    </div>
  );
}

function BotaoDeAcao({ acao, consulta, comNome, noToque, aoAcionar }) {
  if (acao.visivel && !acao.visivel(consulta)) return null;
  const motivo = motivoDe(acao, consulta, noToque);
  return (
    <button
      type="button" className="vtt-botao" aria-label={acao.rotulo} title={motivo ?? acao.rotulo}
      aria-pressed={acao.ativa ? Boolean(acao.ativa(consulta)) : undefined} disabled={Boolean(motivo)}
      onClick={() => aoAcionar(acao)}
    >
      <acao.icone size={18} aria-hidden="true" />{comNome && <span>{acao.rotulo}</span>}
    </button>
  );
}

export default function MolduraDoMapa({
  cena, pisoId = null, blocos = null, tokens = [], visao = null, papel = "mestre", conta = null,
  titulo = cena?.nome, subtitulo = null, onVoltar = null, acaoPrincipal = null,
  vezTokenId = null, selecao: selecaoDeFora = null, aoSelecionar = null, ordemDoTeclado = null,
  podeMover = null, aoSoltarToken = null, encaixar = null, reguaDoArrasto = null,
  aoAbrirFicha = null, renderMenuDoToken = null,
  pings = [], regua = null, contexto = null, bandeja = null, barraDeGrupo = null,
  aoProcurarArquivo = null,
  rodada = null, vezNome = null, pausa = null, acoesDaSala = null, faixaDaLuta = null,
}) {
  const [raiz, setRaiz] = useState(null);
  const raizRef = useRef(null);
  const guardarRaiz = useCallback((el) => {
    raizRef.current = el;
    setRaiz(el);
  }, []);
  const faixa = useFaixaDeLargura(raizRef, FAIXAS);
  const estreita = faixa === "estreita";
  const noToque = useCelular(DE_DEDO);

  const palco = useRef(null);
  const [camera] = useState(criarCamera);
  const [preferencia, setPreferencia] = useState(lerPreferencia);
  const [emUso, setEmUso] = useState(null);
  const [avisoDoDesenhista, setAviso] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const [medido, setMedido] = useState(false);
  const [seguindo, setSeguindo] = useState(null);
  const [, setFalhasDeImagem] = useState(0);

  const [selecaoInterna, setSelecaoInterna] = useState([]);
  const selecao = selecaoDeFora ?? selecaoInterna;
  const [painelAberto, setPainelAberto] = useState(null); // id do painel da direita, ou "config"
  const [gaveta, setGaveta] = useState(null); // id do painel da esquerda
  const [folha, setFolha] = useState(false); // a folha de ferramentas da faixa estreita
  const [menu, setMenu] = useState(null); // { id, x, y }
  const [ferramentaId, setFerramentaId] = useState(null);

  const paineis = doPapel(useSyncExternalStore(assinarEncaixes, lerPaineis), papel);
  const acoes = doPapel(useSyncExternalStore(assinarEncaixes, lerAcoes), papel);
  const ferramentas = doPapel(useSyncExternalStore(assinarEncaixes, lerFerramentas), papel);
  const daDireita = paineis.filter((p) => p.lado === "direito");
  // A biblioteca na faixa estreita é só do Mestre (seção 2.3), seja qual for o papel que o painel declarou.
  const daEsquerda = paineis.filter((p) => p.lado === "esquerdo" && !(estreita && papel !== "mestre"));

  const piso = pisoDaCena(cena, pisoId);
  const celula = celulaDe(cena);

  /* O que os ouvintes e as ferramentas leem sem renderizar de novo. */
  const agora = useRef({});
  const arrasto = useRef(null); // { id, x, y, regua }
  const formas = useRef([]);
  const reguaDaFerramenta = useRef(null);
  const instancia = useRef(null);

  const pintarTokens = useCallback(() => {
    const a = arrasto.current;
    const lista = agora.current.tokens ?? [];
    agora.current.desenhista?.desenharTokens(a ? lista.map((t) => (t.id === a.id ? { ...t, x: a.x, y: a.y } : t)) : lista);
  }, []);

  const pintarInterface = useCallback(() => {
    const s = agora.current;
    s.desenhista?.desenharInterface({
      selecao: s.selecao,
      vez: s.vez,
      pings: s.pings,
      formas: formas.current,
      regua: arrasto.current?.regua ?? reguaDaFerramenta.current ?? s.regua,
    });
  }, []);

  /* ---- o desenhista ---- */

  const desenhista = useMemo(() => criarDesenhistaComQueda({
    preferencia,
    sonda: sondar,
    carregar: CARREGAR,
    camera,
    aoTrocar: (nome, aviso) => {
      setEmUso(nome);
      setAviso(aviso);
    },
  }), [preferencia, camera]);

  useEffect(() => {
    let vivo = true;
    desenhista.montar(palco.current, { aoMedir: () => vivo && setMedido(true) })
      .then(() => {
        if (!vivo) return;
        setEmUso(desenhista.nome);
        setAviso(desenhista.aviso);
      })
      .catch(() => vivo && setFalhou(true));
    return () => {
      vivo = false;
      desenhista.desmontar();
    };
  }, [desenhista]);

  useLayoutEffect(() => {
    agora.current = { desenhista, tokens, selecao, vez: vezTokenId, pings, regua, cena, piso, papel, contexto };
  });

  useEffect(() => {
    desenhista.desenharCena({ cena, piso: pisoId, blocos, papel, conta });
  }, [desenhista, cena, pisoId, blocos, papel, conta]);
  useEffect(() => { pintarTokens(); }, [desenhista, tokens, pintarTokens]);
  useEffect(() => {
    desenhista.desenharVisao(visao ?? { area: null, memoria: null });
  }, [desenhista, visao]);
  useEffect(() => { pintarInterface(); }, [desenhista, selecao, vezTokenId, pings, regua, pintarInterface]);

  useEffect(() => blocos?.assinar({ aoFalhar: () => setFalhasDeImagem((n) => n + 1) }), [blocos]);

  /* ---- a câmera ---- */

  const enquadrar = useCallback(() => {
    const s = agora.current;
    const limites = limitesDaCena(s.cena, s.piso, (m) => blocos?.manifestoDe(m) ?? null);
    if (limites) return camera.enquadrar(limites);
    // Cena vazia: os tokens no meio, ou a origem, com a célula num tamanho de dedo.
    const lista = s.tokens ?? [];
    const meio = (k) => (lista.length ? lista.reduce((soma, t) => soma + t[k], 0) / lista.length : 0);
    camera.centrar(meio("x"), meio("y"));
    camera.zoom(CELULA_NA_CENA_VAZIA / celulaDe(s.cena) / camera.estado.z);
    return true;
  }, [camera, blocos]);

  const enquadrada = useRef(null);
  // Imagem sem tamanho na cena só tem limite depois que a fonte diz o tamanho dela.
  const esperaImagem = !blocos && (piso?.mapas?.length ?? 0) > 0 && !limitesDaCena(cena, piso);
  useEffect(() => {
    if (!medido || esperaImagem || enquadrada.current === cena.id) return;
    if (enquadrar()) enquadrada.current = cena.id;
  }, [medido, esperaImagem, cena.id, enquadrar]);

  const centralizarNaVez = useCallback(() => {
    const s = agora.current;
    const t = (s.tokens ?? []).find((x) => x.id === s.vez);
    if (t) camera.centrar(t.x, t.y);
  }, [camera]);

  // A vez mudou: a câmera vai junto (seção 2.2, luta ativa). Quem segue um token continua nele.
  const vezAnterior = useRef(vezTokenId);
  useEffect(() => {
    if (vezAnterior.current === vezTokenId) return;
    vezAnterior.current = vezTokenId;
    if (camera.estado.seguindo === null) centralizarNaVez();
  }, [vezTokenId, camera, centralizarNaVez]);

  useEffect(() => camera.assinar((estado) => {
    setSeguindo(estado.seguindo);
    setMenu(null);
  }), [camera]);

  const alvoDeSeguir = selecao.length === 1 ? selecao[0] : vezTokenId;
  const alternarSeguir = () => camera.seguir(seguindo === null ? alvoDeSeguir : null);

  /* ---- seleção, tokens e menu ---- */

  const selecionar = useCallback((ids) => {
    setSelecaoInterna(ids);
    aoSelecionar?.(ids);
  }, [aoSelecionar]);

  const mover = (token, ponto) => {
    const destino = encaixar ? encaixar(ponto, token) : ponto;
    return aoSoltarToken?.(token.id, destino);
  };
  const posso = (token) => Boolean(aoSoltarToken) && (podeMover ? podeMover(token) : true);

  const limparArrasto = () => {
    arrasto.current = null;
    pintarTokens();
    pintarInterface();
  };

  useGestos(palco, () => ({
    camera,
    tokens,
    celula,
    ferramenta: instancia.current,
    podeMover: posso,
    selecionar: (id, somar) => {
      setMenu(null);
      if (!somar) selecionar([id]);
      else selecionar(selecao.includes(id) ? selecao.filter((x) => x !== id) : [...selecao, id]);
    },
    limpar: () => {
      setMenu(null);
      if (selecao.length) selecionar([]);
    },
    arrastar: (token, ponto) => {
      arrasto.current = { id: token.id, ...ponto, regua: reguaDoArrasto?.(token, { x: token.x, y: token.y }, ponto) ?? null };
      if (!selecao.includes(token.id)) selecionar([token.id]);
      pintarTokens();
      pintarInterface();
    },
    soltar: (token, ponto) => {
      // Se o chamador não mover o token (recusado), ele volta. Movido, a lista nova chega no mesmo quadro.
      mover(token, ponto);
      limparArrasto();
    },
    cancelarArrasto: limparArrasto,
    abrirFicha: (id) => aoAbrirFicha?.(id),
    pedirMenu: (id, tela) => {
      if (!renderMenuDoToken) return;
      if (!selecao.includes(id)) selecionar([id]);
      setMenu({ id, x: tela.x, y: tela.y });
    },
    centralizarNaVez,
  }));

  /* ---- ferramentas e ações ---- */

  const desenharFormas = useCallback((lista) => {
    formas.current = lista ?? [];
    pintarInterface();
  }, [pintarInterface]);
  const porRegua = useCallback((r) => {
    reguaDaFerramenta.current = r ?? null;
    pintarInterface();
  }, [pintarInterface]);

  /* A ferramenta vive entre renders: a api dela lê o momento. */
  const apiDaFerramenta = useCallback((fechar) => ({
    get cena() { return agora.current.cena; },
    get piso() { return agora.current.piso; },
    get papel() { return agora.current.papel; },
    get contexto() { return agora.current.contexto; },
    get selecao() { return agora.current.selecao; },
    camera,
    desenhar: desenharFormas,
    regua: porRegua,
    fechar,
  }), [camera, desenharFormas, porRegua]);

  const ferramenta = ferramentas.find((f) => f.id === ferramentaId && !(f.soNoComputador && noToque)) ?? null;
  useEffect(() => {
    if (!ferramenta) return undefined;
    instancia.current = ferramenta.criar(apiDaFerramenta(() => setFerramentaId(null)));
    return () => {
      instancia.current?.desmontar?.();
      instancia.current = null;
      formas.current = [];
      reguaDaFerramenta.current = null;
      pintarInterface();
    };
  }, [ferramenta, apiDaFerramenta, pintarInterface]);

  /* `visivel`, `ativa` e `indisponivel` só consultam. `aoAcionar` recebe também o que desenha. */
  const consulta = { cena, piso, papel, contexto, selecao, camera };
  const acionar = (acao) => {
    setFolha(false);
    acao.aoAcionar({ ...consulta, desenhar: desenharFormas, regua: porRegua, fechar: () => setPainelAberto("") });
  };

  /* ---- painéis ---- */

  const colunaFixa = faixa === "larga";
  /* Os painéis da direita são as abas de um painel só, e as Configurações são a última aba. Aba Indisponível
     (soNoComputador no toque, ou `indisponivel` do painel) fica apagada no lugar e não abre. */
  const abasDaDireita = [
    ...daDireita.map((p) => ({ id: p.id, titulo: p.titulo, icone: p.icone, motivo: motivoDe(p, consulta, noToque) })),
    { id: "config", titulo: "Configurações", icone: Settings, soIcone: true, motivo: null },
  ];
  const abaLivre = (id) => abasDaDireita.find((a) => a.id === id && !a.motivo)?.id ?? null;
  const ultimaAba = useRef(null);
  // Na faixa larga a primeira aba fica aberta, e `""` é o painel recolhido de propósito.
  const idDireito = abaLivre(painelAberto === null ? (colunaFixa && daDireita.length ? abasDaDireita.find((a) => !a.motivo)?.id : null) : painelAberto);
  const painelDireito = daDireita.find((p) => p.id === idDireito) ?? null;
  const emConfiguracoes = idDireito === "config";
  const fecharDireito = () => setPainelAberto("");
  const escolherAba = (id) => {
    ultimaAba.current = id;
    setPainelAberto(id);
  };
  const alternarPainel = () => {
    setFolha(false);
    if (idDireito) fecharDireito();
    else escolherAba(abaLivre(ultimaAba.current) ?? abasDaDireita.find((a) => !a.motivo)?.id ?? "config");
  };
  const painelEsquerdo = daEsquerda.find((p) => p.id === gaveta) ?? null;
  const abrirPainel = (p) => {
    setFolha(false);
    if (p.lado === "esquerdo") setGaveta((g) => (g === p.id ? null : p.id));
    else escolherAba(p.id);
  };

  useCamadaDeVoltar(!estreita && !colunaFixa && Boolean(idDireito), fecharDireito);
  useCamadaDeVoltar(!estreita && Boolean(painelEsquerdo), () => setGaveta(null));
  useCamadaDeVoltar(!estreita && Boolean(menu), () => setMenu(null));

  const conteudoDoPainel = (painel) => {
    const Painel = componenteDe(painel);
    return (
      <GuardaDoPainel key={painel.id}>
        <Suspense fallback={<div className="vtt-carregando">Carregando</div>}>
          <Painel
            cena={cena} piso={piso} papel={papel} camera={camera} contexto={contexto}
            formas={desenharFormas}
            fechar={() => (painel.lado === "esquerdo" ? setGaveta(null) : fecharDireito())}
          />
        </Suspense>
      </GuardaDoPainel>
    );
  };
  const configuracoes = (
    <PainelDeConfiguracoes
      preferencia={preferencia}
      emUso={emUso}
      aoEscolher={(valor) => {
        gravarPreferencia(valor);
        setEmUso(null);
        setAviso(null);
        setFalhou(false);
        setPreferencia(valor);
      }}
    />
  );

  const abaAtiva = abasDaDireita.find((a) => a.id === idDireito) ?? null;
  const corpoDoPainel = (
    <div className="vtt-aba-corpo" role="tabpanel" aria-label={abaAtiva?.titulo}>
      {painelDireito ? conteudoDoPainel(painelDireito) : emConfiguracoes ? configuracoes : null}
    </div>
  );

  /* ---- teclado ---- */

  const aoTeclar = (e) => {
    if (e.key === "Escape") {
      if (folha || (estreita && (idDireito || gaveta || menu))) return; // a folha fecha a si mesma
      if (menu) setMenu(null);
      else if (instancia.current?.aoTecla?.(e)) return;
      else if (ferramenta) setFerramentaId(null);
      else if (!colunaFixa && idDireito) fecharDireito();
      else if (gaveta) setGaveta(null);
      else if (selecao.length) selecionar([]);
      return;
    }
    if (e.target !== palco.current) return;
    if (instancia.current?.aoTecla?.(e)) {
      e.preventDefault();
      return;
    }
    const setas = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    if (setas[e.key]) camera.mover(setas[e.key][0] * PASSO_DO_TECLADO, setas[e.key][1] * PASSO_DO_TECLADO);
    else if (e.key === "+" || e.key === "=") camera.zoom(1.25);
    else if (e.key === "-") camera.zoom(0.8);
    else if (e.key === "0") enquadrar();
    else return;
    e.preventDefault();
  };

  const teclaNoToken = (e, token) => {
    const passo = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === "Enter") aoAbrirFicha?.(token.id);
    else if (passo && posso(token)) mover(token, { x: token.x + passo[0] * celula, y: token.y + passo[1] * celula });
    else return;
    e.preventDefault();
  };

  const tokensDoTeclado = ordemDoTeclado
    ? ordemDoTeclado.map((id) => tokens.find((t) => t.id === id)).filter(Boolean)
    : tokens;

  /* ---- a tela ---- */

  const imagemAusente = Boolean(blocos) && (piso?.mapas ?? []).some((m) => blocos.ausente(m.midia));

  const botoesDeFerramenta = (comNome) => (
    <>
      {ferramentas.length > 0 && (
        <button
          type="button" className="vtt-botao" aria-pressed={!ferramenta} aria-label="Mover" title="Mover"
          onClick={() => { setFerramentaId(null); setFolha(false); }}
        >
          <MousePointer2 size={18} aria-hidden="true" />{comNome && <span>Mover</span>}
        </button>
      )}
      {ferramentas.map((f) => (
        <button
          key={f.id} type="button" className="vtt-botao" aria-label={f.rotulo} title={f.rotulo}
          aria-pressed={ferramenta?.id === f.id} disabled={f.soNoComputador && noToque}
          onClick={() => { setFerramentaId(ferramentaId === f.id ? null : f.id); setFolha(false); }}
        >
          <f.icone size={18} aria-hidden="true" />{comNome && <span>{f.rotulo}</span>}
        </button>
      ))}
      {daEsquerda.map((p) => (
        <button
          key={p.id} type="button" className="vtt-botao" aria-label={p.titulo} title={motivoDe(p, consulta, noToque) ?? p.titulo}
          aria-pressed={gaveta === p.id} disabled={Boolean(motivoDe(p, consulta, noToque))} onClick={() => abrirPainel(p)}
        >
          <p.icone size={18} aria-hidden="true" />{comNome && <span>{p.titulo}</span>}
        </button>
      ))}
    </>
  );

  const botoesDeAcao = (comNome) => acoes.map((a) => (
    <BotaoDeAcao
      key={a.id} acao={a} consulta={consulta} comNome={comNome} noToque={noToque}
      aoAcionar={acionar}
    />
  ));

  const botaoDePausa = (comNome) => pausa && (
    <button
      type="button" className="vtt-botao" aria-pressed={Boolean(pausa.ativa)} disabled={Boolean(pausa.indisponivel)}
      aria-label="Pausar Automação" title={pausa.indisponivel || "Pausar Automação"} onClick={pausa.aoAlternar}
    >
      {pausa.ativa ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
      {comNome && <span>Pausar Automação</span>}
    </button>
  );

  // O botão da Sala chega pronto, ou como função de `comNome` (a folha do celular mostra o nome de cada botão).
  const daSala = (comNome) => (typeof acoesDaSala === "function" ? acoesDaSala(comNome) : acoesDaSala);

  const IconeDaAcao = acaoPrincipal?.icone;
  const temTrilho = !estreita && (ferramentas.length > 0 || daEsquerda.length > 0);
  // Quando a faixa da luta carrega o Encerrar Meu Turno, a barra de cima não repete a ação principal.
  const principalNaBarra = acaoPrincipal && !(estreita && faixaDaLuta);
  const andamento = rodada != null || vezNome ? (
    <span className="vtt-luta" aria-live="polite">
      {rodada != null && <span><Swords size={14} aria-hidden="true" />Rodada{" "}<b>{rodada}</b></span>}
      {rodada != null && vezNome && " "}
      {vezNome && <span>Vez de{" "}<b title={vezNome}>{vezNome}</b></span>}
    </span>
  ) : null;

  return (
    <div ref={guardarRaiz} className="afty-ficha vtt" data-faixa={faixa} data-papel={papel} onKeyDown={aoTeclar}>
      <header className="vtt-topo">
        {onVoltar && <BotaoDeIcone icone={ArrowLeft} rotulo="Voltar" onClick={onVoltar} />}
        <div className="vtt-titulo">
          <strong>{titulo}</strong>
          {subtitulo && <span>{subtitulo}</span>}
        </div>
        {!(estreita && faixaDaLuta) && andamento}
        {principalNaBarra && (
          <button
            type="button" className="vtt-botao vtt-principal" onClick={acaoPrincipal.onClick} disabled={acaoPrincipal.desabilitada}
          >
            {IconeDaAcao && <IconeDaAcao size={16} aria-hidden="true" />}
            {acaoPrincipal.rotulo}
          </button>
        )}
        {!estreita && botoesDeAcao(false)}
        {!estreita && botaoDePausa(false)}
        {!estreita && daSala(false)}
        {!estreita && (
          <BotaoDeIcone
            icone={PanelRight} rotulo="Painel" ativo={Boolean(idDireito)} aria-expanded={Boolean(idDireito)}
            onClick={alternarPainel}
          />
        )}
      </header>
      {estreita && faixaDaLuta}

      <div className="vtt-corpo">
        {temTrilho && <nav className="vtt-trilho" aria-label="Ferramentas">{botoesDeFerramenta(false)}</nav>}

        <div className="vtt-area">
          <div
            ref={palco} className="vtt-palco" tabIndex={0} role="application" aria-label="Mapa"
            data-ferramenta={ferramenta ? "sim" : "nao"} data-desenhista={emUso ?? ""}
          />

          <div className="vtt-avisos">
            {falhou && <Aviso>Não Foi Possível Desenhar o Mapa</Aviso>}
            {avisoDoDesenhista && <Aviso onFechar={() => setAviso(null)}>{avisoDoDesenhista}</Aviso>}
            {imagemAusente && (
              <Aviso acao={aoProcurarArquivo && (
                <button type="button" className="vtt-botao" onClick={aoProcurarArquivo}>
                  <FolderSearch size={16} aria-hidden="true" />Procurar Arquivo
                </button>
              )}
              >
                Imagem Ausente
              </Aviso>
            )}
          </div>

          {painelEsquerdo && !estreita && (
            <aside className="vtt-gaveta" aria-label={painelEsquerdo.titulo}>
              <div className="vtt-painel-topo">
                <strong>{painelEsquerdo.titulo}</strong>
                <BotaoDeIcone icone={X} rotulo="Fechar" onClick={() => setGaveta(null)} />
              </div>
              {conteudoDoPainel(painelEsquerdo)}
            </aside>
          )}

          <div className="vtt-camera" role="group" aria-label="Câmera">
            <BotaoDeIcone icone={ZoomIn} rotulo="Aproximar" onClick={() => camera.zoom(1.25)} />
            <BotaoDeIcone icone={ZoomOut} rotulo="Afastar" onClick={() => camera.zoom(0.8)} />
            <BotaoDeIcone icone={Maximize2} rotulo="Ver o Mapa Inteiro" onClick={enquadrar} />
            <BotaoDeIcone icone={Crosshair} rotulo="Centralizar na Vez" onClick={centralizarNaVez} disabled={!tokens.some((t) => t.id === vezTokenId)} />
            <BotaoDeIcone icone={LocateFixed} rotulo="Seguir Token" ativo={seguindo !== null} onClick={alternarSeguir} disabled={seguindo === null && !alvoDeSeguir} />
          </div>

          {estreita && (
            <button type="button" className="vtt-botao vtt-abrir-folha" aria-label="Ferramentas" onClick={() => setFolha(true)}>
              <Wrench size={20} aria-hidden="true" />
            </button>
          )}

          {(bandeja || (barraDeGrupo && selecao.length > 0)) && (
            <div className="vtt-rodape">
              {barraDeGrupo && selecao.length > 0 && barraDeGrupo(selecao)}
              {bandeja}
            </div>
          )}

          {menu && !estreita && (
            <div
              className="vtt-menu" role="menu"
              style={{ left: Math.max(8, Math.min(menu.x, (camera.tamanho().largura || 0) - 232)), top: Math.max(8, Math.min(menu.y, (camera.tamanho().altura || 0) - 240)) }}
            >
              {renderMenuDoToken(menu.id, () => setMenu(null))}
            </div>
          )}

          <ul className="vtt-so-leitor" aria-label="Tokens">
            {tokensDoTeclado.map((t) => (
              <li key={t.id}>
                <button
                  type="button" aria-pressed={selecao.includes(t.id)}
                  onFocus={() => { selecionar([t.id]); camera.centrar(t.x, t.y); }}
                  onKeyDown={(e) => teclaNoToken(e, t)}
                  onClick={() => selecionar([t.id])}
                >
                  {t.nome}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {!estreita && idDireito && (
          <aside className="vtt-painel" data-por-cima={colunaFixa ? "nao" : "sim"} aria-label="Painel">
            <div className="vtt-painel-topo">
              <AbasDoPainel abas={abasDaDireita} ativa={idDireito} aoEscolher={escolherAba} />
              <BotaoDeIcone icone={X} rotulo="Fechar" onClick={fecharDireito} />
            </div>
            {corpoDoPainel}
          </aside>
        )}
      </div>

      {estreita && (
        <>
          <FolhaInferior aberta={folha} onFechar={() => setFolha(false)} titulo="Ferramentas" dentro={raiz} classe="vtt-folha">
            <div className="vtt-grade-de-botoes">
              {botoesDeFerramenta(true)}
              {botoesDeAcao(true)}
              {botaoDePausa(true)}
              {daSala(true)}
              {abasDaDireita.map((a) => (
                <button
                  key={a.id} type="button" className="vtt-botao" disabled={Boolean(a.motivo)} title={a.motivo ?? a.titulo}
                  onClick={() => { setFolha(false); escolherAba(a.id); }}
                >
                  <a.icone size={18} aria-hidden="true" /><span>{a.titulo}</span>
                </button>
              ))}
            </div>
          </FolhaInferior>
          <FolhaInferior aberta={Boolean(idDireito)} onFechar={fecharDireito} rotulo="Painel" dentro={raiz} classe="vtt-folha">
            <AbasDoPainel abas={abasDaDireita} ativa={idDireito} aoEscolher={escolherAba} />
            {corpoDoPainel}
          </FolhaInferior>
          <FolhaInferior aberta={Boolean(painelEsquerdo)} onFechar={() => setGaveta(null)} titulo={painelEsquerdo?.titulo} dentro={raiz} classe="vtt-folha">
            {painelEsquerdo && conteudoDoPainel(painelEsquerdo)}
          </FolhaInferior>
          <FolhaInferior aberta={Boolean(menu)} onFechar={() => setMenu(null)} rotulo="Menu do Token" dentro={raiz} classe="vtt-folha">
            {menu && renderMenuDoToken(menu.id, () => setMenu(null))}
          </FolhaInferior>
        </>
      )}
    </div>
  );
}

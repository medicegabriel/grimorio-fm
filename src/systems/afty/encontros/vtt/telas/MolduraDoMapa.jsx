import { Component, Suspense, lazy, useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle, ArrowLeft, ChevronRight, Crosshair, FolderSearch, ListChecks, LocateFixed, Maximize2, MoreHorizontal, MousePointer2, PanelRight, Pause, Play,
  RotateCw, Settings, SlidersHorizontal, Swords, Trash2, Wrench, X, ZoomIn, ZoomOut,
} from "lucide-react";
import "../../../ficha/ficha.css";
import "./vtt.css";
import FolhaInferior from "../../../../../celular/FolhaInferior.jsx";
import { useCamadaDeVoltar } from "../../../../../celular/camadas.js";
import { useCelular } from "../../../../../celular/usar-celular.js";
import { useFaixaDeLargura } from "../../telas/pecas-dados.js";
import BotoesDasPortas from "./BotoesDasPortas.jsx";
import { criarAndarNoTeclado, direcaoDaTecla } from "./andar-no-teclado.js";
import { criarCamera } from "./camera.js";
import { acesoNoTrilho, acoes as lerAcoes, assinar as assinarEncaixes, doPapel, paineis as lerPaineis } from "./paineis.js";
import { ferramentas as lerFerramentas } from "../ferramentas/itens.js";
import { formasAoVivo } from "../ferramentas/ao-vivo.js";
import { camadasDoAparelho } from "../ferramentas/camadas.js";
import { estadoDasFerramentas } from "../ferramentas/estado.js";
import MostrarNaSala from "../ferramentas/MostrarNaSala.jsx";
import { PAINEL_DAS_NOTAS } from "../ferramentas/notas.js";
import { INTERVALO_DO_PING_MS } from "../ferramentas/ping.js";
import { celulaDe, ladoDoToken, notaNoPonto, tokenNoPonto } from "./geometria.js";
import { limitesDaCena, pisoDaCena } from "./mapas.js";
import { CLARO_DA_MARCA, faixaDoToken, marcasDoToken } from "./medidas-do-token.js";
import { comQuadros } from "./retrato-do-token.js";
import AlcaDaFicha from "./AlcaDaFicha.jsx";
import { alfinetesDaCena } from "./primitivas.js";
import { comBase } from "../ferramentas/marcas.js";
import { itensDoCelular, itensDoTrilho, itensDoTurno, marcasDoArranjo } from "./arranjo.js";
import { BarraFixa, Grupos, GruposDaFolha, Mais } from "./ilhas.jsx";
import { medirFolga, useArranjo, useDevolverFoco, useDuasCamadas, useFocoNaColuna, useIlhas } from "./usar-ilhas.js";
import { useSemSairDaPagina } from "./soltar.js";
import { gravarMoldura, gravarPreferencia, lerMoldura, lerPreferencia } from "./preferencia.js";
import { NOMES, criarDesenhistaComQueda, sondarAceleracao } from "./selecao.js";
import { useDicaDeToque, useGestos } from "./usar-gestos.js";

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
   MOLDURA FLUTUANTE (revisão visual, etapa 11, 2026-12-24): com a chave de aparelho em `flutuante`, o mapa ocupa a área toda e as peças ficam por cima dele (./ilhas.jsx e ./arranjo.js). Aí `estreita` é
   sempre falso e `data-faixa` some, para nenhuma regra das faixas valer. O palco é o mesmo elemento nos dois casos.
   Quem joga e quem assiste (etapa 14A) não têm a ilha do turno nem as duas de cima: uma barra só, em que a tela da Sala põe a
   faixa da luta (`aoLugarDaBarra`), com o piso numa ilha logo abaixo e o painel da Sala no lugar do da direita (`painelDaSala`).
   No celular (etapa 16, `noCelular`) o trilho e a coluna dão lugar à barra fixa de quatro itens, e tudo o que abre (o Mais, os
   painéis, a gaveta, o menu do token e o painel da Sala) mora em UMA folha, uma coisa por vez (`naFolha`). Trocar o que ela
   mostra não a fecha, e por isso ela é uma camada só no histórico.

   Controle `soNoComputador` fica Indisponível no toque (ponteiro de dedo, e não a largura), sem texto, nunca some do lugar.

   TOQUE (T-44, 2026-12-13, seção 2.10). Os gestos do mapa moram em ./usar-gestos.js e o texto que o hover mostraria,
   no mesmo arquivo. No dedo, com barra de grupo, o botão Selecionar Vários faz o toque pôr e tirar da
   seleção (o mouse usa Shift ou Ctrl).

   ESTADOS E ACESSIBILIDADE (T-48, 2026-12-20, normas seções 7 e 11):
   - Vazio: sem token, o mapa diz Nenhum Token no Mapa. A ação que resolve é a bandeja do rodapé, e sem nenhum
     combatente o botão que a tela entrega em `acaoDoVazio`.
   - Erro: o mapa que não desenha e o painel que não abre oferecem Recarregar. Recarregar, e não repetir, porque o
     navegador guarda a falha de um `import()`.
   - Indisponível: sem desenho, a câmera e as ferramentas apagam. Com um painel gravando (`aoOcupar`), ele não fecha.
     Com `somenteLeitura` (o motivo, no Encontro Finalizado), o que grava apaga e só o que está em SO_LE continua.
   - Teclado: setinhas e WASD movem o token selecionado, ou a câmera quando não há nenhum que a pessoa possa mover
     (./andar-no-teclado.js). Tab percorre os tokens logo depois do mapa, e a tecla Menu ou Shift+F10 abre o menu do token. Menu,
     painel e gaveta devolvem o foco a quem os abriu. */

const FAIXAS = [["estreita", 0], ["media", 760], ["larga", 1180]]; // as da luta (seção 2.3)
/* O `soNoComputador` segue o ponteiro (celular e tablet), e não a largura da janela (decisão do autor, 2026-12-09). */
const DE_DEDO = "(pointer: coarse)";
const PASSO_DO_TECLADO = 64; // px de tela por seta
const CELULA_NA_CENA_VAZIA = 56; // px de tela
const ESPERA_DO_AVISO = 1500; // ms em que um aviso que chega ainda move a câmera

/* O `import()` mantém cada desenhista fora do pedaço da moldura, e o `pixi.js` só baixa se for usado. */
const CARREGAR = {
  canvas2d: () => import("./desenhista-canvas.js").then((m) => m.criarDesenhistaCanvas),
  pixijs: () => import("./desenhista-pixi.js").then((m) => m.criarDesenhistaPixi),
};

let sondaDoAparelho = null;
const sondar = () => (sondaDoAparelho ??= sondarAceleracao());

const OPCOES_DE_DESENHISTA = [["automatico", "Automático"], ["pixijs", NOMES.pixijs], ["canvas2d", NOMES.canvas2d]];
const OPCOES_DE_MOLDURA = [["fixa", "Fixa"], ["flutuante", "Flutuante"]];

const componentesDePainel = new Map(); // o `lazy` precisa ser sempre o mesmo por painel
const componenteDe = (painel) => {
  if (componentesDePainel.get(painel.id)?.de !== painel) {
    componentesDePainel.set(painel.id, { de: painel, C: lazy(painel.carregar) });
  }
  return componentesDePainel.get(painel.id).C;
};

/* Os desenhistas leem pontos `[x, y]`. Quem mede o arrasto recebe (e devolve) `{ x, y }`, então a régua passa por aqui. */
const emPares = (regua) => regua && {
  ...regua,
  pontos: (regua.pontos ?? [regua.de, regua.ate]).map((p) => (Array.isArray(p) ? p : [p.x, p.y])),
};

/* `tom="neutro"` é o que não é problema (D-33), com o ícone do assunto no lugar do triângulo. */
function Aviso({ children, acao = null, onFechar = null, erro = false, tom = "aviso", icone: Icone = AlertTriangle }) {
  return (
    <div className="vtt-aviso" data-tom={tom} role={erro ? "alert" : "status"}>
      <Icone size={16} aria-hidden="true" />
      <span>{children}</span>
      {acao}
      {onFechar && (
        <button type="button" className="vtt-botao" onClick={onFechar} aria-label="Fechar Aviso"><X size={16} aria-hidden="true" /></button>
      )}
    </div>
  );
}

/* O navegador guarda a falha de um `import()`: só recarregar busca o pedaço de novo. */
const botaoDeRecarregar = (
  <button type="button" className="vtt-botao" onClick={() => window.location.reload()}>
    <RotateCw size={16} aria-hidden="true" />Recarregar
  </button>
);

class GuardaDoPainel extends Component {
  state = { falhou: false };
  static getDerivedStateFromError() {
    return { falhou: true };
  }
  render() {
    return this.state.falhou ? <Aviso erro acao={botaoDeRecarregar}>Não Foi Possível Abrir o Painel</Aviso> : this.props.children;
  }
}

function PainelDeConfiguracoes({ preferencia, aoEscolher, emUso, moldura = null, aoEscolherMoldura = null }) {
  return (
    <details className="vtt-avancadas">
      <summary><ChevronRight size={16} aria-hidden="true" />Avançadas</summary>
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
      {moldura && (
        <fieldset className="vtt-opcoes">
          <legend>Moldura</legend>
          {OPCOES_DE_MOLDURA.map(([valor, rotulo]) => (
            <label key={valor} className="vtt-opcao">
              <input type="radio" name="vtt-moldura" value={valor} checked={moldura === valor} onChange={() => aoEscolherMoldura(valor)} />
              {rotulo}
            </label>
          ))}
        </fieldset>
      )}
    </details>
  );
}

/* O texto do controle segurado, por cima dele (por baixo quando não cabe em cima). */
function DicaDeToque({ dica }) {
  const caixa = useRef(null);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const { offsetWidth: largura, offsetHeight: altura } = el;
    el.style.left = `${Math.max(8, Math.min(dica.x - largura / 2, window.innerWidth - largura - 8))}px`;
    el.style.top = `${dica.topo - altura - 8 >= 8 ? dica.topo - altura - 8 : dica.base + 8}px`;
  }, [dica]);
  return <div ref={caixa} className="vtt-dica" role="tooltip">{dica.texto}</div>;
}

/* O menu do token no computador e no tablet: junto do dedo ou do cursor, e inteiro dentro do mapa. O tamanho é medido
   (os itens têm 44 px no dedo, a largura vem do maior rótulo, e o submenu troca de tamanho sem a moldura renderizar). */
function MenuFlutuante({ x, y, area, children }) {
  const caixa = useRef(null);
  useLayoutEffect(() => {
    const el = caixa.current;
    const { largura, altura } = area();
    const acertar = () => {
      el.style.left = `${Math.max(8, Math.min(x, largura - el.offsetWidth - 8))}px`;
      el.style.top = `${Math.max(8, Math.min(y, altura - el.offsetHeight - 8))}px`;
    };
    acertar();
    const observador = new ResizeObserver(acertar);
    observador.observe(el);
    return () => observador.disconnect();
  }, [x, y, area]);
  return (
    <div ref={caixa} className="vtt-menu" role="menu" aria-label="Menu do Token">
      {children}
    </div>
  );
}


/* O que a tela prende a um ponto da cena (a escolha do arquivo solto, o Revelar do token recém-posto). Segue a câmera sem renderizar
   e fica inteiro dentro do mapa. `raio` é a meia largura do que está no ponto, em px da cena. */
function PresoAoPonto({ x, y, raio = 0, camera, embaixo, children }) {
  const caixa = useRef(null);
  useLayoutEffect(() => {
    const el = caixa.current;
    const acertar = () => {
      const p = camera.paraTela(x, y);
      const { largura, altura } = camera.tamanho();
      const r = raio * camera.estado.z + 12;
      const [w, h] = [el.offsetWidth, el.offsetHeight];
      const aDireita = p.x + r + w <= largura - 8 ? p.x + r : p.x - r - w;
      const [esquerda, topo] = embaixo ? [p.x - w / 2, p.y + r + 20] : [aDireita, p.y - h / 2];
      el.style.left = `${Math.max(8, Math.min(esquerda, largura - w - 8))}px`;
      el.style.top = `${Math.max(8, Math.min(topo, altura - h - 8))}px`;
    };
    acertar();
    const observador = new ResizeObserver(acertar);
    observador.observe(el);
    const sair = camera.assinar(acertar);
    return () => { observador.disconnect(); sair(); };
  }, [x, y, raio, camera, embaixo]);
  return <div ref={caixa} className="vtt-preso">{children}</div>;
}

const TECLA_DO_MENU = (e) => e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey);

function BotaoDeIcone({ icone: Icone, rotulo, ativo, botaoRef, ...resto }) {
  return (
    <button ref={botaoRef} type="button" className="vtt-botao" aria-label={rotulo} title={rotulo} aria-pressed={ativo} {...resto}>
      <Icone size={18} aria-hidden="true" />
    </button>
  );
}

/* O nome do token na lista do teclado, com o que o mapa só mostra em desenho (norma D-32). */
const estadoDoToken = (t, vez, alvo) => [t.nome, t.id === vez && "Na Vez", t.id === alvo && "Alvo", t.abatido && "Abatido", t.escondido && "Escondido", t.oculto && "Oculto"]
  .filter(Boolean).join(", ");

/* O que só lê, e continua de pé no mapa só de leitura (`somenteLeitura`, o Encontro Finalizado, plano 2.2).
   O resto apaga. Quem se registrar depois e só ler declara `soLeitura: true` no encaixe: o padrão é não gravar. */
const SO_LE = new Set(["medir", "area", "ping", "mesa-ordem", "mesa-ficha", "mesa-registro", "previa-de-jogador", "ferramentas-do-mapa"]);

/** O motivo de um painel ou ação estar Indisponível agora, ou null. No toque o `soNoComputador` apaga sem motivo escrito. */
const motivoDe = (item, consulta, noToque) => (item.soNoComputador && noToque ? item.rotulo ?? item.titulo : item.indisponivel?.(consulta) ?? null);

/**
 * As abas do painel da direita (e da folha do celular). Setas e Home e End trocam de aba, como em toda lista de abas.
 * Com `coluna` são os ícones da moldura flutuante: aí o painel pode estar fechado, e as setas só andam entre eles.
 */
function AbasDoPainel({ abas, ativa, aoEscolher, base, coluna = false }) {
  const lista = useRef(null);
  const [focada, setFocada] = useState(null);
  const livre = (id) => abas.find((a) => a.id === id && !a.motivo)?.id;
  const noTab = ativa ?? livre(focada) ?? abas.find((a) => !a.motivo)?.id; // a única que o Tab alcança
  // Onde as abas rolam, a que está aberta fica à vista.
  useLayoutEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [ativa]);
  const teclar = (e) => {
    const livres = abas.filter((a) => !a.motivo);
    const i = livres.findIndex((a) => a.id === noTab);
    const salto = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let alvo = null;
    if (salto) alvo = livres[(Math.max(i, 0) + salto + livres.length) % livres.length];
    else if (e.key === "Home") alvo = livres[0];
    else if (e.key === "End") alvo = livres.at(-1);
    if (!alvo) return;
    e.preventDefault();
    if (ativa) aoEscolher(alvo.id);
    lista.current?.querySelector(`[data-aba="${CSS.escape(alvo.id)}"]`)?.focus();
  };
  return (
    <div
      ref={lista} className={coluna ? "vtt-coluna vtt-ilha" : "vtt-abas"} role="tablist" aria-label="Painéis"
      aria-orientation={coluna ? "vertical" : undefined} onKeyDown={teclar}
    >
      {abas.map((a) => (
        <button
          key={a.id} type="button" role="tab" className={coluna ? "vtt-botao" : "vtt-aba"} data-aba={a.id} aria-selected={ativa === a.id}
          id={`${base}-${a.id}`} aria-controls={ativa === a.id ? `${base}-corpo` : undefined}
          tabIndex={noTab === a.id ? 0 : -1} disabled={Boolean(a.motivo)} title={coluna && a.motivo ? `${a.titulo}: ${a.motivo}` : a.motivo ?? a.titulo}
          aria-label={coluna || a.soIcone ? a.titulo : undefined} onFocus={() => setFocada(a.id)} onClick={() => aoEscolher(a.id)}
        >
          <a.icone size={coluna ? 18 : 16} aria-hidden="true" />{!coluna && !a.soIcone && <span>{a.titulo}</span>}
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

const SEM_PORTAS = Object.freeze([]);
const lerNotaAberta = () => estadoDasFerramentas().ler().nota.selecionada;
const lerAvisoDaFerramenta = () => estadoDasFerramentas().ler().aviso;
const lerMarcados = () => estadoDasFerramentas().ler().marcados;

export default function MolduraDoMapa({
  cena, pisoId = null, blocos = null, tokens: tokensDeFora = [], visao = null, papel = "mestre", conta = null,
  titulo = cena?.nome, subtitulo = null, onVoltar = null, acaoPrincipal = null,
  vezTokenId = null, alvoTokenId = null, selecao: selecaoDeFora = null, aoSelecionar = null, ordemDoTeclado = null,
  podeMover = null, aoSoltarToken = null, encaixar = null, reguaDoArrasto = null,
  movendo = false, // um movimento desta tela ainda espera a resposta: a tecla de andar fica na fila
  mostrar = null, aoAbrirFicha = null, renderMenuDoToken = null,
  pings = [], regua = null, contexto = null, bandeja = null, barraDeGrupo = null,
  aoProcurarArquivo = null, controlesDaCena = null, avisosDaCena = null,
  aoLugarDosAvisos = null, // recebe o elemento em que a tela põe os avisos dela na moldura flutuante, ou null
  aoLugarDaBarra = null, // o mesmo para a barra de quem joga, que toma o lugar das ilhas de cima e da do turno
  numeros = null, // o cartão do canto de baixo, só com a barra de quem joga
  painelDaSala = null, aoLugarDoPainel = null, // { aberto, fechar }: o painel de fora, que divide o lugar com o da direita, e o elemento dele
  aoMudarMoldura = null,
  portas = SEM_PORTAS, aoAcionarPorta = null, // as que quem joga alcança agora, com `nome` e `por`. Só a barra dele tem os botões delas
  /* A gaveta de baixo (2026-12-28), só do Mestre: { titulo, aberta, arrastando, aoMudar(aberta), render({ emFolha, aberta }) }. `naMao` é a peça
     escolhida nela no dedo: { por(ponto), aoMover(ponto), largar }. `preso` é { x, y, raio, conteudo }, junto de um ponto da cena.
     `mapaRef` recebe o que a tela de fora pergunta ao mapa: noPonto, tokenEm, marcar, meioLivre. */
  gavetaDeBaixo = null, naMao = null, preso = null, mapaRef = null,
  rodada = null, vezNome = null, pausa = null, acoesDaSala = null, faixaDaLuta = null, somenteLeitura = null, acaoDoVazio = null,
}) {
  // A forma de cada token de imagem inteira, para o desenho, o clique e a câmera medirem a mesma.
  const tokens = useMemo(() => comQuadros(tokensDeFora), [tokensDeFora]);
  const [raiz, setRaiz] = useState(null);
  const raizRef = useRef(null);
  const [corpo, setCorpo] = useState(null); // a folha do celular é uma peça da grade dele
  const guardarRaiz = useCallback((el) => {
    raizRef.current = el;
    setRaiz(el);
  }, []);
  const faixa = useFaixaDeLargura(raizRef, FAIXAS);
  const noToque = useCelular(DE_DEDO);
  const [moldura, setMoldura] = useState(lerMoldura);
  const arranjo = useArranjo(raizRef, moldura === "flutuante", noToque, Boolean(aoLugarDaBarra));
  const flutuante = Boolean(arranjo);
  const noCelular = arranjo?.leiaute === "celular";
  const emIlhas = flutuante && !noCelular;
  const comBarra = flutuante && Boolean(aoLugarDaBarra);
  const salaAberta = comBarra && Boolean(painelDaSala?.aberto);
  const estreita = !flutuante && faixa === "estreita";
  const abreEmFolha = estreita || noCelular;

  // A marca que esconde o botão flutuante dos Livros (biblioteca-publica.css): com o mapa aberto eles ficam no trilho.
  useLayoutEffect(() => {
    document.documentElement.dataset.mapaAberto = "sim";
    return () => { delete document.documentElement.dataset.mapaAberto; };
  }, []);

  useSemSairDaPagina();
  const palco = useRef(null);
  /* Os botões das portas: a conta do lugar roda a cada quadro e quando uma ilha muda de tamanho. */
  const pintarPortas = useRef(null);
  const pecasNaTela = useRef([]);
  const [portaNaIlha, setPortaNaIlha] = useState(false);
  const [lugarDaPorta, setLugarDaPorta] = useState(null);
  const guardarPecas = useCallback((pecas) => {
    pecasNaTela.current = pecas;
    pintarPortas.current?.();
  }, []);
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
  const [folha, setFolha] = useState(false); // a folha de ferramentas da faixa estreita, e o Mais do celular
  const [doMais, setDoMais] = useState(false); // o que a folha do celular mostra saiu do Mais, e a seta volta a ele
  const [menu, setMenu] = useState(null); // { id, x, y }
  const [ferramentaId, setFerramentaId] = useState(null);
  const [somar, setSomar] = useState(false); // Selecionar Vários, no dedo
  const [ocupado, setOcupado] = useState(false); // um painel do lado esquerdo está gravando
  const [cartaoFechado, setCartaoFechado] = useState(null); // a ferramenta em uso cujo cartão foi fechado
  const [opcoesNaFolha, setOpcoesNaFolha] = useState(false); // as opções da ferramenta, na folha do celular
  const idDasAbas = useId();
  const botaoDoPainel = useRef(null);
  const [topoDoPainel, setTopoDoPainel] = useState(null); // onde o painel aberto põe a contagem dele, nas ilhas
  const dica = useDicaDeToque(raiz);
  const podeSomar = noToque && Boolean(barraDeGrupo);
  const somando = somar && podeSomar;

  const paineis = doPapel(useSyncExternalStore(assinarEncaixes, lerPaineis), papel);
  const acoes = doPapel(useSyncExternalStore(assinarEncaixes, lerAcoes), papel);
  const todasAsFerramentas = doPapel(useSyncExternalStore(assinarEncaixes, lerFerramentas), papel);
  const ferramentas = todasAsFerramentas.filter((f) => !f.oculta); // as que têm botão
  const daDireita = paineis.filter((p) => p.lado === "direito" && (p.visivel?.({ papel, contexto }) ?? true));
  // A biblioteca na faixa estreita é só do Mestre (seção 2.3), salvo o painel que declara `naFaixaEstreita`.
  const daEsquerda = paineis.filter((p) => p.lado === "esquerdo" && (!estreita || papel === "mestre" || p.naFaixaEstreita));

  const piso = pisoDaCena(cena, pisoId);
  const celula = celulaDe(cena);

  /* Os alfinetes à vista, o que o toque alcança, e o anel de quem está aberto no painel Notas. */
  const notaAberta = useSyncExternalStore(estadoDasFerramentas().assinar, lerNotaAberta);
  const avisoDaFerramenta = useSyncExternalStore(estadoDasFerramentas().assinar, lerAvisoDaFerramenta);
  const marcados = useSyncExternalStore(estadoDasFerramentas().assinar, lerMarcados);
  const ocultas = useSyncExternalStore(camadasDoAparelho().assinar, camadasDoAparelho().ocultas);
  const alfinetes = useMemo(
    () => (ocultas.has("notas") ? [] : alfinetesDaCena(cena, piso, { papel, conta })), [cena, piso, papel, conta, ocultas],
  );
  const anelDaNota = useMemo(() => {
    const n = painelAberto === PAINEL_DAS_NOTAS && alfinetes.find((a) => a.id === notaAberta);
    return n ? { tipo: "circulo", pontos: [[n.x, n.y], [n.x + celula * 0.5, n.y]], cor: CLARO_DA_MARCA, preenchimento: 0, largura: 2, larguraNaTela: true } : null;
  }, [alfinetes, painelAberto, notaAberta, celula]);

  /* `somenteLeitura` é o motivo escrito nos controles que apagam, ou null. */
  const travado = (item) => (somenteLeitura && item && !item.soLeitura && !SO_LE.has(item.id) ? somenteLeitura : null);
  const motivo = (item, consulta) => travado(item) ?? motivoDe(item, consulta, noToque);
  // O painel Notas apaga, e a nota que estava aberta nele deixa de ter o anel no mapa.
  useEffect(() => {
    if (somenteLeitura) estadoDasFerramentas().mudar({ nota: { selecionada: null } });
  }, [somenteLeitura]);

  /* O que os ouvintes e as ferramentas leem sem renderizar de novo. */
  const agora = useRef({});
  const arrasto = useRef(null); // { id, x, y, regua }
  const sobre = useRef(null); // o token sob o mouse
  const formas = useRef([]);
  const marcaDeFora = useRef(null); // a casa em que a peça arrastada da gaveta vai cair
  const reguaDaFerramenta = useRef(null);
  const aoVivo = useRef([]); // a régua e a mira dos outros da Sala, que chegam várias vezes por segundo e não passam pelo React
  const instancia = useRef(null);
  /* O jeito de quem está fora abrir um painel da direita: o menu do token e o toque duplo recebem `{ abrirPainel }`. No celular o
     menu é uma folha, e o painel espera a entrada dela sair do histórico. */
  const [pedidoDePainel, setPedidoDePainel] = useState(null);
  const paraFora = { abrirPainel: (id) => setPedidoDePainel({ id, doMenu: false }) };
  const paraOMenu = { abrirPainel: (id) => setPedidoDePainel({ id, doMenu: abreEmFolha }) };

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
      alvo: s.alvo,
      sobre: sobre.current,
      pings: s.pings,
      formas: [...aoVivo.current, ...formas.current, ...(s.anel ? [s.anel] : []), ...(marcaDeFora.current ?? [])],
      regua: emPares(arrasto.current?.regua ?? reguaDaFerramenta.current ?? s.regua),
    });
  }, []);

  /* O ponto da cena embaixo do cursor, ou null fora do mapa e em cima de uma ilha. */
  const noPonto = useCallback((x, y) => {
    const el = document.elementFromPoint(x, y);
    if (!el || !palco.current?.contains(el)) return null;
    const r = palco.current.getBoundingClientRect();
    return camera.paraMundo(x - r.left, y - r.top);
  }, [camera]);

  useImperativeHandle(mapaRef, () => ({
    noPonto,
    /** O id do token embaixo do cursor, ou null. */
    tokenEm: (x, y) => {
      const p = noPonto(x, y);
      return p && tokenNoPonto(agora.current.tokens ?? [], p.x, p.y, celulaDe(agora.current.cena));
    },
    /** Marca a casa: `{ x, y, lado }` com o centro e o lado em px da cena, ou null. */
    marcar: (m) => {
      const meia = (m?.lado ?? 0) / 2;
      marcaDeFora.current = m && comBase({ tipo: "retangulo", pontos: [[m.x - meia, m.y - meia], [m.x + meia, m.y + meia]] }, CLARO_DA_MARCA, { largura: 2.5, preenchimento: 0.25 });
      pintarInterface();
    },
    meioLivre: camera.meioLivre,
  }), [camera, noPonto, pintarInterface]);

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
    desenhista.montar(palco.current, { aoMedir: () => vivo && setMedido(true), aoPintar: () => pintarPortas.current?.() })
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
    agora.current = { desenhista, tokens, selecao, vez: vezTokenId, alvo: alvoTokenId, pings, regua, cena, piso, papel, contexto, anel: anelDaNota };
  });

  useEffect(() => {
    desenhista.desenharCena({ cena, piso: pisoId, blocos, papel, conta });
  }, [desenhista, cena, pisoId, blocos, papel, conta]);
  useEffect(() => { pintarTokens(); }, [desenhista, tokens, pintarTokens]);
  useEffect(() => {
    desenhista.desenharVisao(visao ?? { area: null, memoria: null });
  }, [desenhista, visao]);
  useEffect(() => { pintarInterface(); }, [desenhista, selecao, vezTokenId, alvoTokenId, pings, regua, anelDaNota, pintarInterface]);

  const medidas = contexto?.medidas ?? null;
  const diagonal = contexto?.diagonal;
  useEffect(() => {
    if (!medidas) return undefined;
    const refazer = () => {
      aoVivo.current = medidas.ler().flatMap((m) => formasAoVivo(m, { cena, piso, diagonal }));
      pintarInterface();
    };
    refazer();
    const parar = medidas.ouvir(refazer);
    return () => { parar(); aoVivo.current = []; pintarInterface(); };
  }, [medidas, cena, piso, diagonal, desenhista, pintarInterface]);

  useEffect(() => blocos?.assinar({ aoFalhar: () => setFalhasDeImagem((n) => n + 1) }), [blocos]);

  /* ---- a câmera ---- */

  const limitesDeAgora = useCallback(() => {
    const s = agora.current;
    return limitesDaCena(s.cena, s.piso, (m) => blocos?.manifestoDe(m) ?? null);
  }, [blocos]);
  const enquadrar = useCallback(() => {
    const s = agora.current;
    const limites = limitesDeAgora();
    if (limites) return camera.enquadrar(limites);
    // Cena vazia: os tokens no meio, ou a origem, com a célula num tamanho de dedo.
    const lista = s.tokens ?? [];
    const meio = (k) => (lista.length ? lista.reduce((soma, t) => soma + t[k], 0) / lista.length : 0);
    camera.centrar(meio("x"), meio("y"));
    camera.zoom(CELULA_NA_CENA_VAZIA / celulaDe(s.cena) / camera.estado.z);
    return true;
  }, [camera, limitesDeAgora]);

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

  const mostrado = useRef(null); // o último token que a câmera foi mostrar: { id, x, y, z, ate }
  /* Só anda se o token não estiver à vista. Centralizar na Vez e o toque duplo no vazio são pedidos diretos e sempre centralizam. */
  const mostrarToken = useCallback((t) => {
    // Token embaixo do painel que abre por cima do mapa, ou da gaveta, não está à vista.
    const larguraDe = (seletor) => raizRef.current?.querySelector(seletor)?.offsetWidth ?? 0;
    // Nem o que está embaixo dos avisos do topo (o Visto por, a imagem ausente).
    const avisos = raizRef.current?.querySelector(".vtt-avisos");
    const s = agora.current;
    const lado = ladoDoToken(t, celulaDe(s.cena));
    const d = lado * camera.estado.z;
    const foco = { vez: t.id === s.vez, selecionado: (s.selecao ?? []).includes(t.id), quadro: t.quadro };
    const { topo } = marcasDoToken({ d, ...foco });
    const { baixo, lados } = faixaDoToken({ d, casa: celulaDe(s.cena) * camera.estado.z, nome: t.nome, vida: t.vida, abatido: t.abatido, ...foco });
    camera.mostrar(t.x, t.y, {
      raio: 0, volta: { cima: topo, direita: lados, baixo, esquerda: lados }, limites: limitesDeAgora(),
      // Com as ilhas, o que elas cobrem é medido na hora: o aviso pode ter acabado de voltar.
      folga: raizRef.current?.dataset.moldura === "flutuante" ? medirFolga(raizRef.current) : {
        cima: avisos?.offsetHeight ? avisos.offsetTop + avisos.offsetHeight : 0,
        direita: larguraDe('.vtt-painel[data-por-cima="sim"]'), esquerda: larguraDe(".vtt-gaveta"),
      },
    });
    const { x, y, z } = camera.estado;
    mostrado.current = { id: t.id, x, y, z, ate: performance.now() + ESPERA_DO_AVISO };
  }, [camera, limitesDeAgora]);

  /* O foco do teclado numa porta fora da tela, ou embaixo de uma ilha: a câmera a traz, com espaço em volta para o botão. */
  const mostrarPorta = useCallback((p) => {
    camera.mostrar((p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, {
      volta: { cima: 60, direita: 60, baixo: 60, esquerda: 60 }, limites: limitesDeAgora(), folga: medirFolga(raizRef.current),
    });
  }, [camera, limitesDeAgora]);

  /* O Visto por some e volta a cada turno, às vezes no mesmo quadro (o ResizeObserver não veria). Se ele volta por cima do token que a câmera acabou
     de mostrar, ela confere de novo, menos quando a pessoa já mexeu no mapa. */
  useEffect(() => {
    const avisos = raizRef.current?.querySelector(".vtt-avisos");
    if (!avisos) return undefined;
    const observador = new MutationObserver(() => {
      const m = mostrado.current;
      const { x, y, z } = camera.estado;
      if (!m || !avisos.offsetHeight || performance.now() > m.ate || m.x !== x || m.y !== y || m.z !== z) return;
      const t = (agora.current.tokens ?? []).find((o) => o.id === m.id);
      if (t) mostrarToken(t);
    });
    observador.observe(avisos, { childList: true, subtree: true });
    return () => observador.disconnect();
  }, [camera, mostrarToken]);

  // A vez mudou: a câmera mostra quem está nela (seção 2.2, luta ativa). Quem segue um token continua nele.
  const vezAnterior = useRef(vezTokenId);
  useEffect(() => {
    if (vezAnterior.current === vezTokenId) return;
    vezAnterior.current = vezTokenId;
    const t = (agora.current.tokens ?? []).find((x) => x.id === vezTokenId);
    if (t && camera.estado.seguindo === null) mostrarToken(t);
  }, [vezTokenId, camera, mostrarToken]);

  // O pedido de fora ({ id }, um objeto novo a cada vez): espera o token chegar à lista, porque o piso pode ter trocado junto.
  const pedidoAtendido = useRef(mostrar);
  useEffect(() => {
    if (!mostrar || pedidoAtendido.current === mostrar) return;
    const t = tokens.find((x) => x.id === mostrar.id);
    if (!t) return;
    pedidoAtendido.current = mostrar;
    mostrarToken(t);
  }, [mostrar, tokens, mostrarToken]);

  // O menu flutuante está preso a um lugar do mapa. O da folha do celular não, e abri-la já move a câmera de quem segue um token.
  useEffect(() => camera.assinar((estado) => {
    setSeguindo(estado.seguindo);
    if (!noCelular) setMenu(null);
  }), [camera, noCelular]);

  const alvoDeSeguir = selecao.length === 1 ? selecao[0] : vezTokenId;
  const alternarSeguir = () => camera.seguir(seguindo === null ? alvoDeSeguir : null);

  /* ---- seleção, tokens e menu ---- */

  const selecionar = useCallback((ids) => {
    setSelecaoInterna(ids);
    aoSelecionar?.(ids);
  }, [aoSelecionar]);

  const mover = (token, ponto) => {
    const destino = encaixar ? encaixar(ponto, token) : ponto;
    return aoSoltarToken?.(token.id, destino, token);
  };
  const posso = (token) => Boolean(aoSoltarToken) && (podeMover ? podeMover(token) : true);

  // Fechar no meio de uma gravação perderia o fim dela (a cena salva sem o Abrir Cena).
  const fecharGaveta = () => {
    if (!ocupado) setGaveta(null);
  };
  /* A folha do celular mostra uma coisa por vez: quem entra tira as outras no mesmo render, e ela nem fecha. */
  const soNaFolha = (id) => {
    if (id !== "mais") setFolha(false);
    if (id !== "menu") setMenu(null);
    if (id !== "painel") setPainelAberto("");
    if (id !== "gaveta") fecharGaveta();
    if (id !== "sala" && salaAberta) painelDaSala.fechar();
    if (id !== "opcoes") setOpcoesNaFolha(false);
    if (id !== "baixo" && gavetaDeBaixo?.aberta) gavetaDeBaixo.aoMudar(false);
    setDoMais(false);
  };
  const fecharFolha = () => soNaFolha(null);

  const abrirMenuDoToken = (id, tela) => {
    // Token em que a pessoa não pode nada: o menu não abre, e a folha do celular não entra no histórico à toa.
    if (!renderMenuDoToken?.(id, () => {})) return;
    if (!selecao.includes(id)) selecionar(somando ? [...selecao, id] : [id]);
    if (noCelular) soNaFolha("menu");
    setMenu({ id, x: tela.x, y: tela.y });
  };
  // Sem cursor, o menu nasce junto do token.
  const abrirMenuPeloTeclado = (token) => abrirMenuDoToken(token.id, camera.paraTela(token.x, token.y));

  const limparArrasto = () => {
    arrasto.current = null;
    raizRef.current?.removeAttribute("data-arrastando");
    pintarTokens();
    pintarInterface();
  };

  const previaDoArrasto = (token, ponto) => {
    arrasto.current = { id: token.id, ...ponto, regua: reguaDoArrasto?.(token, { x: token.x, y: token.y }, ponto) ?? null };
    raizRef.current?.setAttribute("data-arrastando", "sim"); // direto no elemento: o arrasto não renderiza a cada passo
    pintarTokens();
    pintarInterface();
  };

  /* Andar pelo teclado. O arrasto é de um token só, e com vários selecionados anda o último que a pessoa pode mover. */
  const [gravacoes, setGravacoes] = useState(0);
  const lerParaAndar = useRef(null);
  useLayoutEffect(() => {
    lerParaAndar.current = () => ({
      token: selecao.map((id) => tokens.find((t) => t.id === id)).findLast((t) => t && posso(t)) ?? null,
      vez: vezTokenId,
      ocupado: movendo && selecao.length > 0,
      celula,
      dentro: (p) => {
        const l = limitesDeAgora();
        return !l || (p.x > l.x0 && p.x < l.x1 && p.y > l.y0 && p.y < l.y1);
      },
      encaixar: (ponto, token) => (encaixar ? encaixar(ponto, token) : ponto),
      regua: (token, ponto) => reguaDoArrasto?.(token, { x: token.x, y: token.y }, ponto) ?? null,
      mostrar: (token, ponto) => {
        previaDoArrasto(token, ponto);
        if (camera.estado.seguindo === null) mostrarToken({ ...token, ...ponto });
      },
      limpar: limparArrasto,
      mover: (token, ponto) => {
        aoSoltarToken?.(token.id, ponto, token);
        setGravacoes((n) => n + 1);
      },
    });
  });
  const andar = useRef(null);
  useEffect(() => {
    const teclas = criarAndarNoTeclado(() => lerParaAndar.current());
    andar.current = teclas;
    const soltou = (e) => teclas.soltar(e.code);
    const largou = () => teclas.largar();
    const ouvintes = [["keyup", soltou], ["blur", largou], ["pointerdown", largou]];
    for (const [nome, f] of ouvintes) window.addEventListener(nome, f, true);
    return () => {
      for (const [nome, f] of ouvintes) window.removeEventListener(nome, f, true);
      teclas.desmontar();
    };
  }, []);
  useEffect(() => { if (!movendo) andar.current.chegou(); }, [gravacoes, movendo]);
  useEffect(() => { andar.current.conferir(); });

  const ultimoPing = useRef(-Infinity); // o toque longo e o clique do scroll, um por meio segundo como na ferramenta
  useGestos(palco, () => ({
    camera,
    tokens,
    celula,
    ferramenta: naMao ? { aoMover: (e) => naMao.aoMover?.(e.mundo), aoSair: () => naMao.aoMover?.(null) } : instancia.current,
    porAqui: naMao?.por ?? null,
    somando,
    ping: typeof contexto?.aoPing === "function" ? (p) => {
      if (Date.now() - ultimoPing.current < INTERVALO_DO_PING_MS) return;
      ultimoPing.current = Date.now();
      contexto.aoPing({ x: p.x, y: p.y });
    } : null,
    podeMover: (token) => !naMao && posso(token),
    selecionar: (id, junto) => {
      setMenu(null);
      if (!junto) selecionar([id]);
      else selecionar(selecao.includes(id) ? selecao.filter((x) => x !== id) : [...selecao, id]);
    },
    limpar: () => {
      setMenu(null);
      if (selecao.length) selecionar([]);
    },
    arrastar: (token, ponto) => {
      if (!selecao.includes(token.id)) selecionar(somando ? [...selecao, token.id] : [token.id]);
      previaDoArrasto(token, ponto);
    },
    soltar: (token, ponto) => {
      // Se o chamador não mover o token (recusado), ele volta. Movido, a lista nova chega no mesmo quadro.
      mover(token, ponto);
      limparArrasto();
    },
    cancelarArrasto: limparArrasto,
    abrirFicha: (id) => aoAbrirFicha?.(id, paraFora),
    pedirMenu: abrirMenuDoToken,
    centralizarNaVez,
    alfineteEm: (mundo, alcance) => (somenteLeitura ? null : notaNoPonto(alfinetes, mundo.x, mundo.y, alcance)), // o painel Notas apaga no só leitura,
    abrirNota: (id) => {
      setMenu(null);
      estadoDasFerramentas().mudar({ nota: { selecionada: id, recusa: null } });
      setPedidoDePainel({ id: PAINEL_DAS_NOTAS, doMenu: false });
    },
    apontar: (id) => {
      if (sobre.current === id) return;
      sobre.current = id;
      pintarInterface();
    },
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
  /* Um painel que oferece a ferramenta dele (Paredes e Luzes vazio) pede por aqui, e o que está travado não liga. */
  const escolherFerramenta = (id) => {
    const f = todasAsFerramentas.find((x) => x.id === id);
    if (f && !travado(f) && !(f.soNoComputador && noToque)) {
      setFerramentaId(id);
      setSomar(false);
      if (f.oculta && abreEmFolha) fecharFolha(); // a folha cobre o mapa
      else fecharGaveta();
    }
  };
  const apiDaFerramenta = useCallback((fechar) => ({
    get cena() { return agora.current.cena; },
    get piso() { return agora.current.piso; },
    get papel() { return agora.current.papel; },
    get contexto() { return agora.current.contexto; },
    get selecao() { return agora.current.selecao; },
    get tokens() { return agora.current.tokens; },
    camera,
    desenhar: desenharFormas,
    regua: porRegua,
    fechar,
    focar: () => palco.current?.focus({ preventScroll: true }),
    abrirPainel: (id) => setPedidoDePainel({ id, doMenu: false }),
  }), [camera, desenharFormas, porRegua]);

  const ferramenta = todasAsFerramentas.find((f) => f.id === ferramentaId && !(f.soNoComputador && noToque) && !travado(f)) ?? null;
  useEffect(() => {
    if (!ferramenta) return undefined;
    instancia.current = ferramenta.criar(apiDaFerramenta(() => setFerramentaId(null)));
    return () => {
      instancia.current?.desmontar?.();
      instancia.current = null;
      setCartaoFechado(null);
      formas.current = [];
      reguaDaFerramenta.current = null;
      pintarInterface();
    };
  }, [ferramenta, apiDaFerramenta, pintarInterface]);
  useEffect(() => { instancia.current?.aoMudar?.(); }, [cena, piso, tokens, selecao]);

  /* Na moldura flutuante o painel que é de uma ferramenta (campo `ferramentas`) mora num cartão ao lado do trilho, e não na
     coluna. Fechar o cartão só o esconde: desmontá-lo apagaria o desenho das paredes e o que não foi salvo. */
  const painelDaFerramenta = (emIlhas && ferramenta && daDireita.find((p) => p.ferramentas?.includes(ferramenta.id))) || null;
  const opcoesDoCelular = (id) => (noCelular && daDireita.find((p) => p.soNoCartao && p.ferramentas.includes(id))) || null;
  const opcoes = opcoesDoCelular(ferramenta?.id);
  useEffect(() => painelDaFerramenta?.aoEscolher?.(camera, () => setCartaoFechado(null)), [painelDaFerramenta, camera]);

  /* `visivel`, `ativa` e `indisponivel` só consultam. `aoAcionar` recebe também o que desenha. */
  const consulta = { cena, piso, papel, contexto, selecao, camera };

  /* Fechar a folha de Ferramentas (ou a do menu do token) e abrir outra camada no mesmo quadro deixaria a entrada dela no histórico, e um
     Voltar depois não faria nada (norma D-86). O que sai dela espera a entrada sair, e o prazo cobre o app sem a
     pilha de telas. */
  function depoisDeSair(aberta, sair, fazer) {
    if (!aberta) {
      fazer();
      return;
    }
    let prazo = null;
    const ir = () => {
      clearTimeout(prazo);
      window.removeEventListener("popstate", ir);
      fazer();
    };
    window.addEventListener("popstate", ir);
    prazo = setTimeout(ir, 600);
    sair();
  }
  const depoisDaFolha = (fazer) => depoisDeSair(folha, () => setFolha(false), fazer);
  const acionar = (acao) => depoisDaFolha(() => {
    acao.aoAcionar({ ...consulta, desenhar: desenharFormas, regua: porRegua, fechar: () => setPainelAberto("") });
  });

  /* ---- painéis ---- */

  const colunaFixa = !noCelular && faixa === "larga"; // aberta desde o começo, e nem o Voltar nem o Esc a fecham
  const painelPorCima = flutuante || !colunaFixa;
  /* Os painéis da direita são as abas de um painel só, e as Configurações são a última aba. Aba Indisponível
     (soNoComputador no toque, ou `indisponivel` do painel) fica apagada no lugar e não abre. */
  const abasDaDireita = [
    ...daDireita.filter((p) => !p.soNoCartao && (!emIlhas || !p.ferramentas)).map((p) => ({ id: p.id, titulo: p.titulo, icone: p.icone, soNoComputador: p.soNoComputador, motivo: motivo(p, consulta) })),
    { id: "config", titulo: "Configurações", icone: Settings, soIcone: true, motivo: null },
  ];
  const abaLivre = (id) => abasDaDireita.find((a) => a.id === id && !a.motivo)?.id ?? null;
  const ultimaAba = useRef(null);
  // Na faixa larga a primeira aba fica aberta, e `""` é o painel recolhido de propósito.
  const idDireito = abaLivre(painelAberto === null ? (colunaFixa && !comBarra && daDireita.length ? abasDaDireita.find((a) => !a.motivo)?.id : null) : painelAberto);
  const painelDireito = daDireita.find((p) => p.id === idDireito) ?? null;
  const emConfiguracoes = idDireito === "config";
  const fecharDireito = () => setPainelAberto("");
  if (salaAberta && painelAberto) setPainelAberto("");
  // O painel da Sala abre pela barra de cima, que é de fora.
  if (noCelular && salaAberta && (folha || menu || opcoesNaFolha || (gaveta && !ocupado))) {
    setFolha(false);
    setOpcoesNaFolha(false);
    setMenu(null);
    setGaveta(null);
  }
  // O que está aberto num arranjo não passa para o outro: a folha e o painel ao lado não são a mesma camada do histórico.
  const [arranjoAntes, setArranjoAntes] = useState(noCelular);
  if (arranjoAntes !== noCelular) {
    setArranjoAntes(noCelular);
    setPainelAberto(noCelular ? "" : null);
    setFolha(false);
    setOpcoesNaFolha(false);
    setMenu(null);
    if (!ocupado) setGaveta(null);
  }
  const recolherGaveta = useRef(null);
  useEffect(() => { recolherGaveta.current = gavetaDeBaixo?.aberta ? () => gavetaDeBaixo.aoMudar(false) : null; });
  // Só na virada para a folha: a primeira medida ainda não é a da tela.
  const abriaEmFolha = useRef(abreEmFolha);
  useEffect(() => {
    if (abreEmFolha && !abriaEmFolha.current) recolherGaveta.current?.();
    abriaEmFolha.current = abreEmFolha;
  }, [abreEmFolha]);
  const escolherAba = (id) => {
    if (noCelular) soNaFolha("painel");
    if (salaAberta) painelDaSala.fechar();
    ultimaAba.current = id;
    setPainelAberto(id);
  };
  const abrirDeFora = useRef(null);
  useEffect(() => { abrirDeFora.current = (id) => abaLivre(id) && escolherAba(id); });
  useEffect(() => {
    if (pedidoDePainel) depoisDeSair(pedidoDePainel.doMenu, () => {}, () => abrirDeFora.current(pedidoDePainel.id));
  }, [pedidoDePainel]);
  const alternarPainel = () => {
    setFolha(false);
    if (idDireito) fecharDireito();
    else escolherAba(abaLivre(ultimaAba.current) ?? abasDaDireita.find((a) => !a.motivo)?.id ?? "config");
  };
  // A gaveta que está gravando fica até terminar, mesmo que o Encontro seja encerrado no meio.
  const painelEsquerdo = daEsquerda.find((p) => p.id === gaveta && (ocupado || !travado(p))) ?? null;
  // Ao virar só leitura, o que grava fecha de vez: Reabrir não o traz de volta sozinho.
  if (travado(todasAsFerramentas.find((f) => f.id === ferramentaId))) setFerramentaId(null);
  if (travado(daDireita.find((p) => p.id === painelAberto))) setPainelAberto("");
  if (!ocupado && travado(daEsquerda.find((p) => p.id === gaveta))) setGaveta(null);
  const abrirPainel = (p) => (noCelular ? (fazer) => fazer() : depoisDaFolha)(() => {
    if (noCelular && p.lado === "esquerdo") soNaFolha("gaveta");
    if (p.lado === "esquerdo") {
      // A gaveta toma o lugar da ferramenta, e escolher outra coisa no trilho a fecha.
      setFerramentaId(null);
      setSomar(false);
      setGaveta((g) => (g === p.id ? null : p.id));
    } else escolherAba(p.id);
  });

  const cartaoAberto = Boolean(painelDaFerramenta) && !painelEsquerdo && cartaoFechado !== ferramenta.id;
  const fecharCartao = () => {
    const dentroDele = document.activeElement?.closest?.(".vtt-gaveta");
    setCartaoFechado(ferramenta.id);
    if (dentroDele) raizRef.current.querySelector('.vtt-trilho [aria-pressed="true"]')?.focus({ preventScroll: true });
  };

  // Os dois cartões do lado esquerdo são uma camada só: trocar um pelo outro não deixa uma entrada sobrando no histórico.
  useDuasCamadas(
    [!abreEmFolha && !colunaFixa && (Boolean(idDireito) || salaAberta), () => (salaAberta ? painelDaSala.fechar() : fecharDireito())],
    [!abreEmFolha && (Boolean(painelEsquerdo) || cartaoAberto), () => (painelEsquerdo ? fecharGaveta() : fecharCartao())],
  );
  useCamadaDeVoltar(!abreEmFolha && Boolean(menu), () => setMenu(null));
  // No computador a gaveta aberta faz parte da mesa. No tablet o Voltar a recolhe.
  useCamadaDeVoltar(!abreEmFolha && noToque && Boolean(gavetaDeBaixo?.aberta), () => gavetaDeBaixo.aoMudar(false));
  useCamadaDeVoltar(Boolean(naMao), () => naMao.largar());

  useDevolverFoco(!estreita && !flutuante && Boolean(idDireito), botaoDoPainel);
  useFocoNaColuna(raizRef, emIlhas, idDireito);
  useDevolverFoco(salaAberta && !noCelular, palco);
  useDevolverFoco(!abreEmFolha && Boolean(painelEsquerdo), palco);
  useDevolverFoco(!abreEmFolha && Boolean(menu), palco);

  /* O que a folha do celular mostra agora. */
  const naFolha = !noCelular ? null : salaAberta ? "sala" : painelEsquerdo ? "gaveta" : menu ? "menu" : idDireito ? "painel" : folha ? "mais" : opcoes && opcoesNaFolha ? "opcoes" : gavetaDeBaixo?.aberta ? "baixo" : null;
  // Trocar o que está na folha tira da página o botão tocado, e o foco cairia no corpo dela.
  const oQueMostra = naFolha && [naFolha, painelEsquerdo?.id, idDireito].join();
  useEffect(() => {
    if (oQueMostra && document.activeElement === document.body) raizRef.current?.querySelector(".fm-folha")?.focus({ preventScroll: true });
  }, [oQueMostra]);

  // O menu flutuante fecha no clique fora dele, e não só no clique no mapa (norma D-28).
  const menuFlutuante = !abreEmFolha && Boolean(menu);
  useEffect(() => {
    if (!menuFlutuante) return undefined;
    const fora = (e) => {
      if (!e.target.closest?.(".vtt-menu")) setMenu(null);
    };
    document.addEventListener("pointerdown", fora, true);
    return () => document.removeEventListener("pointerdown", fora, true);
  }, [menuFlutuante]);

  const conteudoDoPainel = (painel) => {
    const Painel = componenteDe(painel);
    return (
      <GuardaDoPainel key={painel.id}>
        <Suspense fallback={<div className="vtt-carregando" role="status">Carregando</div>}>
          <Painel
            cena={cena} piso={piso} papel={papel} camera={camera} contexto={contexto}
            formas={desenharFormas} escolherFerramenta={escolherFerramenta} cartao={painel === painelDaFerramenta} opcoesFora={flutuante} lugarDoTopo={flutuante ? topoDoPainel : null}
            aoOcupar={painel.lado === "esquerdo" ? setOcupado : undefined}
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
      moldura={moldura}
      aoEscolherMoldura={(valor) => {
        gravarMoldura(valor);
        setMoldura(valor);
        aoMudarMoldura?.(valor);
      }}
    />
  );

  const abaAtiva = abasDaDireita.find((a) => a.id === idDireito) ?? null;
  const corpoDoPainel = (
    <div className="vtt-aba-corpo" role="tabpanel" id={`${idDasAbas}-corpo`} aria-label={abaAtiva?.titulo}>
      {painelDireito ? conteudoDoPainel(painelDireito) : emConfiguracoes ? configuracoes : null}
    </div>
  );

  /* ---- teclado ---- */

  const andarOuCamera = (e) => {
    const direcao = direcaoDaTecla(e);
    if (!direcao) return false;
    if (arrasto.current && !andar.current.andando) return true; // o mouse está com um token na mão
    if (!andar.current.apertar(e.code, direcao, e.repeat)) camera.mover(-direcao[0] * PASSO_DO_TECLADO, -direcao[1] * PASSO_DO_TECLADO);
    return true;
  };

  const aoTeclar = (e) => {
    if (e.key === "Escape") {
      if (naMao) { naMao.largar(); return; }
      if (folha || naFolha || (estreita && (idDireito || gaveta || menu || gavetaDeBaixo?.aberta))) return; // a folha fecha a si mesma
      if (menu) setMenu(null);
      else if (instancia.current?.aoTecla?.(e)) return;
      else if (cartaoAberto) fecharCartao();
      else if (ferramenta) setFerramentaId(null);
      else if (!colunaFixa && idDireito) fecharDireito();
      else if (salaAberta) painelDaSala.fechar();
      else if (gaveta) fecharGaveta();
      else if (gavetaDeBaixo?.aberta) gavetaDeBaixo.aoMudar(false);
      else if (selecao.length) selecionar([]);
      return;
    }
    // Nos botões do cartão da ferramenta, apagar e desfazer continuam valendo.
    const noCartao = e.target !== palco.current && e.target.closest?.(".vtt-gaveta") && !e.target.matches("input, select, textarea");
    const daFerramenta = e.key === "Delete" || e.key === "Backspace" || e.key.toLowerCase() === "z";
    if (noCartao && daFerramenta && instancia.current?.aoTecla?.(e)) e.preventDefault();
    if (e.target !== palco.current) return;
    if (TECLA_DO_MENU(e)) {
      const marcado = tokens.find((t) => t.id === selecao.at(-1));
      if (marcado) abrirMenuPeloTeclado(marcado);
      e.preventDefault();
      return;
    }
    if (instancia.current?.aoTecla?.(e)) {
      e.preventDefault();
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return; // atalho do navegador
    if (andarOuCamera(e)) { /* andou o token ou o mapa */ }
    else if (e.key === "+" || e.key === "=") camera.zoom(1.25);
    else if (e.key === "-") camera.zoom(0.8);
    else if (e.key === "0") enquadrar();
    else return;
    e.preventDefault();
  };

  const teclaNoToken = (e, token) => {
    if (e.key === "Enter") aoAbrirFicha?.(token.id, paraFora);
    else if (TECLA_DO_MENU(e)) abrirMenuPeloTeclado(token);
    else if (!andarOuCamera(e)) return;
    e.preventDefault();
  };

  const tokensDoTeclado = ordemDoTeclado
    ? ordemDoTeclado.map((id) => tokens.find((t) => t.id === id)).filter(Boolean)
    : tokens;

  /* ---- a tela ---- */

  const imagemAusente = Boolean(blocos) && (piso?.mapas ?? []).some((m) => blocos.ausente(m.midia));

  const aceso = acesoNoTrilho({ gaveta: painelEsquerdo?.id, somando, ferramenta: ferramenta?.id });
  const botaoDeSomar = (comNome) => (
    <button
      type="button" className="vtt-botao" aria-pressed={aceso === "somar"} aria-label="Selecionar Vários" title="Selecionar Vários"
      disabled={falhou}
      onClick={() => { setSomar(!somando); setFerramentaId(null); fecharGaveta(); setFolha(false); }}
    >
      <ListChecks size={18} aria-hidden="true" />{comNome && <span>Selecionar Vários</span>}
    </button>
  );

  const botaoDeMover = (comNome) => (
    <button
      key="mover" type="button" className="vtt-botao" aria-pressed={aceso === "mover"} aria-label="Mover" title="Mover"
      disabled={falhou}
      onClick={() => { setFerramentaId(null); setSomar(false); fecharGaveta(); setFolha(false); }}
    >
      <MousePointer2 size={18} aria-hidden="true" />{comNome && <span>Mover</span>}
    </button>
  );
  const botaoDeFerramenta = (f, comNome) => (
    <button
      key={f.id} type="button" className="vtt-botao" aria-label={f.rotulo} title={travado(f) ?? f.rotulo}
      aria-pressed={aceso === f.id} disabled={falhou || (f.soNoComputador && noToque) || Boolean(travado(f))}
      onClick={() => {
        // Com o cartão fechado, o botão da ferramenta em uso o abre de novo.
        if (ferramentaId === f.id && cartaoFechado === f.id) setCartaoFechado(null);
        else setFerramentaId(ferramentaId === f.id ? null : f.id);
        setSomar(false); fecharGaveta(); setFolha(false);
      }}
    >
      <f.icone size={18} aria-hidden="true" />{comNome && <span>{f.rotulo}</span>}
    </button>
  );
  const botaoDePainel = (p, comNome) => (
    <button
      key={p.id} type="button" className="vtt-botao" aria-label={p.titulo} title={motivo(p, consulta) ?? p.titulo}
      aria-pressed={aceso === p.id} disabled={ocupado || Boolean(motivo(p, consulta))} onClick={() => abrirPainel(p)}
    >
      <p.icone size={18} aria-hidden="true" />{comNome && <span>{p.titulo}</span>}
    </button>
  );
  const botoesDeFerramenta = (comNome) => (
    <>
      {ferramentas.length > 0 && botaoDeMover(comNome)}
      {podeSomar && botaoDeSomar(comNome)}
      {ferramentas.map((f) => botaoDeFerramenta(f, comNome))}
      {daEsquerda.map((p) => botaoDePainel(p, comNome))}
    </>
  );

  const botaoDeAcao = (a, comNome) => (
    <BotaoDeAcao
      key={a.id} acao={a} consulta={consulta} comNome={comNome} noToque={noToque}
      aoAcionar={acionar}
    />
  );
  // Na moldura fixa as ações do trilho são os botões que a tela põe em `controlesDaCena`.
  const botoesDeAcao = (comNome) => acoes.filter((a) => a.lugar !== "trilho").map((a) => botaoDeAcao(a, comNome));

  const botaoDePausa = (comNome) => pausa && (
    <button
      type="button" className="vtt-botao" aria-pressed={Boolean(pausa.ativa)} disabled={Boolean(pausa.indisponivel)}
      key="pausa" aria-label="Pausar Automação" title={pausa.indisponivel || "Pausar Automação"} onClick={pausa.aoAlternar}
    >
      {pausa.ativa ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
      {comNome && <span>Pausar Automação</span>}
    </button>
  );

  // O botão da Sala chega pronto, ou como função de `comNome` (a folha do celular mostra o nome de cada botão).
  const daSala = (comNome) => (typeof acoesDaSala === "function" ? acoesDaSala(comNome) : acoesDaSala);

  /* ---- as ilhas da moldura flutuante ---- */

  const acoesAVista = acoes.filter((a) => !a.visivel || a.visivel(consulta));
  const trilho = emIlhas && itensDoTrilho({
    ferramentas, paineis: daEsquerda, acoes: acoesAVista, podeSomar, dedo: noToque, inteiro: arranjo.trilhoInteiro,
  });
  const botaoDaIlha = ({ tipo, item }) => ({
    mover: () => botaoDeMover(false), somar: () => botaoDeSomar(false), ferramenta: () => botaoDeFerramenta(item, false),
    painel: () => botaoDePainel(item, false), acao: () => botaoDeAcao(item, false), pausa: () => botaoDePausa(false),
  })[tipo]();
  const naCamera = {
    vez: { rotulo: "Centralizar na Vez", icone: Crosshair, apagado: falhou || !tokens.some((t) => t.id === vezTokenId) },
    seguir: { rotulo: "Seguir Token", icone: LocateFixed, apagado: falhou || (seguindo === null && !alvoDeSeguir), ativo: seguindo !== null },
  };
  const mexerNaCamera = (id) => (id === "vez" ? centralizarNaVez() : alternarSeguir());
  const noMais = ({ tipo, id, item }) => {
    if (tipo === "painel") return { id, rotulo: item.titulo, icone: item.icone, motivo: ocupado ? item.titulo : motivo(item, consulta), ativo: aceso === id, fazer: () => abrirPainel(item) };
    if (tipo === "camera") return { id, ...naCamera[id], motivo: naCamera[id].apagado ? naCamera[id].rotulo : null, fazer: () => mexerNaCamera(id) };
    return { id, rotulo: item.rotulo, icone: item.icone, motivo: motivoDe(item, consulta, noToque), fazer: () => acionar(item) };
  };
  const escolherNoMais = (sair, fazer) => depoisDeSair(true, sair, fazer);
  const ilhaDoTrilho = trilho && (
    <nav className="vtt-trilho vtt-ilha" aria-label="Ferramentas">
      <Grupos grupos={trilho.grupos}>{botaoDaIlha}</Grupos>
      {trilho.mais.length > 0 && <Mais rotulo="Mais" lado="direita" dentro={raiz} itens={trilho.mais.map(noMais)} aoEscolher={escolherNoMais} />}
    </nav>
  );

  /* ---- o celular: a barra fixa e a folha ---- */

  const celular = noCelular && itensDoCelular({
    ferramentas, paineis: daEsquerda, abas: abasDaDireita, acoes: acoesAVista, pausa: Boolean(pausa), podeSomar, dedo: noToque, cameraInteira: arranjo.cameraInteira,
  });
  // Escolher uma ferramenta com opções troca o Mais por elas, na mesma folha: o mapa segue livre por cima.
  const abrirOpcoes = () => { soNaFolha("opcoes"); setOpcoesNaFolha(true); };
  const usar = (id, juntos) => () => { setFerramentaId(id); setSomar(juntos); const com = opcoesDoCelular(id); if (com && !com.aVista) abrirOpcoes(); else fecharFolha(); };
  const emUsoAgora = somando ? "somar" : ferramenta?.id ?? "mover";
  const itemDoCelular = (x) => {
    const { tipo, id, item } = x;
    const semMapa = (rotulo) => (falhou ? rotulo : null);
    if (tipo === "mover") return { id, rotulo: "Mover", icone: MousePointer2, motivo: semMapa("Mover"), ativo: emUsoAgora === id, fazer: usar(null, false) };
    if (tipo === "somar") return { id, rotulo: "Selecionar Vários", icone: ListChecks, motivo: semMapa("Selecionar Vários"), ativo: somando, fazer: usar(null, !somando) };
    if (tipo === "pausa") return { id, rotulo: "Pausar Automação", icone: pausa.ativa ? Play : Pause, motivo: pausa.indisponivel || null, ativo: Boolean(pausa.ativa), fazer: pausa.aoAlternar };
    if (tipo === "ferramenta") return { id, rotulo: item.rotulo, icone: item.icone, motivo: motivo(item, consulta) ?? semMapa(item.rotulo), ativo: emUsoAgora === id, fazer: usar(ferramentaId === id ? null : id, false) };
    if (tipo === "aba") return { id, rotulo: item.titulo, icone: item.icone, motivo: item.motivo ?? (ocupado ? item.titulo : null), ativo: idDireito === id, fazer: () => { escolherAba(id); setDoMais(true); } };
    if (tipo === "painel") return { ...noMais(x), fazer: () => { abrirPainel(item); setDoMais(true); } };
    if (tipo === "mais") {
      return {
        id, rotulo: "Mais", icone: MoreHorizontal, motivo: ocupado ? "Mais" : null, aberto: naFolha === "mais" || doMais,
        aceso: !celular.barra.some((b) => b.id === emUsoAgora) && emUsoAgora !== "mover" && !ferramenta?.oculta,
        fazer: () => { if (naFolha === "mais") fecharFolha(); else { soNaFolha("mais"); setFolha(true); } },
      };
    }
    return noMais(x);
  };
  // A Ordem na barra abre e fecha o cartão dela.
  const naBarra = (x) => (x.tipo !== "aba" ? itemDoCelular(x)
    : { ...itemDoCelular(x), ativo: undefined, aberto: idDireito === x.id, fazer: () => (idDireito === x.id ? fecharFolha() : escolherAba(x.id)) });

  const botoesDaSala = daSala(noCelular);
  const controles = typeof controlesDaCena === "function" ? controlesDaCena(flutuante) : controlesDaCena;
  // Com vários selecionados a barra de grupo toma o lugar da gaveta, que volta como estava.
  const comGrupo = barraDeGrupo && selecao.length > 1;
  const gavetaNoPe = gavetaDeBaixo && !naMao && !comGrupo;
  const temRodape = !naFolha && (bandeja || gavetaNoPe || naMao?.faixa || (barraDeGrupo && selecao.length > 0) || (abreEmFolha && somando) || opcoes);
  useIlhas(raizRef, camera, flutuante, [idDireito, painelEsquerdo?.id, cartaoAberto && ferramenta.id, Boolean(temRodape), Boolean(gavetaNoPe), Boolean(gavetaDeBaixo?.aberta), Boolean(naMao), Boolean(botoesDaSala), salaAberta, comBarra && Boolean(numeros), comBarra && Boolean(controles), portaNaIlha, oQueMostra, arranjo && marcasDoArranjo(arranjo)].join(), comBarra ? guardarPecas : null);

  const IconeDaAcao = acaoPrincipal?.icone;
  const temTrilho = !estreita && !flutuante && (ferramentas.length > 0 || daEsquerda.length > 0 || podeSomar);
  // Quando a faixa da luta carrega o Encerrar Meu Turno, a barra de cima não repete a ação principal.
  const principalNaBarra = acaoPrincipal && !(estreita && faixaDaLuta);
  const botaoPrincipal = acaoPrincipal && (
    <button type="button" className="vtt-botao vtt-principal" onClick={acaoPrincipal.onClick} disabled={acaoPrincipal.desabilitada}>
      {IconeDaAcao && <IconeDaAcao size={16} aria-hidden="true" />}
      {acaoPrincipal.rotulo}
    </button>
  );
  const andamento = rodada != null || vezNome ? (
    <span className="vtt-luta" aria-live="polite">
      {rodada != null && <span><Swords size={14} aria-hidden="true" />Rodada{" "}<b>{rodada}</b></span>}
      {rodada != null && vezNome && " "}
      {vezNome && <span>Vez de{" "}<b title={vezNome}>{vezNome}</b></span>}
    </span>
  ) : null;

  const turno = flutuante && !comBarra && itensDoTurno(noCelular ? {} : {
    acoes: acoesAVista, pausa: Boolean(pausa), inteiro: arranjo.turnoInteiro, cameraInteira: arranjo.cameraInteira,
  });
  const ilhaDoTurno = turno && (
    <section className="vtt-turno vtt-ilha" aria-label="Turno">
      {(rodada != null || vezNome) && (
        <div className="vtt-vez" aria-live="polite">
          {rodada != null && <span>Rodada{" "}<b>{rodada}</b></span>}
          {vezNome && <strong title={vezNome}>Vez de{" "}{vezNome}</strong>}
        </div>
      )}
      {botaoPrincipal}
      {acaoPrincipal && turno.itens.length > 0 && <span className="vtt-separador" aria-hidden="true" />}
      {turno.itens.map(botaoDaIlha)}
      {turno.mais.length > 0 && <Mais rotulo="Mais" lado="cima" dentro={raiz} itens={turno.mais.map(noMais)} aoEscolher={escolherNoMais} />}
    </section>
  );
  const camadaDaCamera = (
    <div className={`vtt-camera${flutuante ? " vtt-ilha" : ""}`} role="group" aria-label="Câmera">
      <BotaoDeIcone icone={ZoomIn} rotulo="Aproximar" onClick={() => camera.zoom(1.25)} disabled={falhou} />
      <BotaoDeIcone icone={ZoomOut} rotulo="Afastar" onClick={() => camera.zoom(0.8)} disabled={falhou} />
      <BotaoDeIcone icone={Maximize2} rotulo="Ver o Mapa Inteiro" onClick={enquadrar} disabled={falhou} />
      {(!flutuante || arranjo.cameraInteira) && (
        <>
          <BotaoDeIcone icone={Crosshair} rotulo="Centralizar na Vez" onClick={centralizarNaVez} disabled={naCamera.vez.apagado} />
          <BotaoDeIcone icone={LocateFixed} rotulo="Seguir Token" ativo={seguindo !== null} onClick={alternarSeguir} disabled={naCamera.seguir.apagado} />
        </>
      )}
    </div>
  );

  const botaoPainel = (
    <BotaoDeIcone
      icone={PanelRight} rotulo="Painel" ativo={Boolean(idDireito)} aria-expanded={Boolean(idDireito)} botaoRef={botaoDoPainel}
      onClick={alternarPainel}
    />
  );
  // Com a folha do celular aberta, a entrada dela sai do histórico antes de a tela mudar.
  const voltar = onVoltar && <BotaoDeIcone icone={ArrowLeft} rotulo="Voltar" onClick={() => depoisDeSair(Boolean(naFolha), fecharFolha, onVoltar)} />;
  const nome = (
    <div className="vtt-titulo">
      <strong title={titulo}>{titulo}</strong>
      {subtitulo && <span title={subtitulo}>{subtitulo}</span>}
    </div>
  );
  const ilhasDeCima = flutuante && (comBarra ? (
    <div className="vtt-cima">
      <div className="vtt-ilha vtt-barra">
        {voltar}
        <div ref={aoLugarDaBarra} className="vtt-lugar" />
      </div>
    </div>
  ) : (
    <div className="vtt-cima">
      <section className="vtt-ilha vtt-cena" aria-label="Cena">
        {voltar}
        {arranjo.nomeDaCena && nome}
        {controles}
      </section>
      {botoesDaSala && !noCelular && <section className="vtt-ilha vtt-sala" aria-label="Sala">{botoesDaSala}</section>}
    </div>
  ));
  const abas = (coluna) => (
    <AbasDoPainel
      abas={abasDaDireita} ativa={idDireito} base={idDasAbas} coluna={coluna}
      aoEscolher={(id) => (coluna && id === idDireito ? fecharDireito() : escolherAba(id))}
    />
  );

  const topoDaFolha = (nomeDela) => (
    <div className="vtt-painel-topo">
      {doMais && <BotaoDeIcone icone={ArrowLeft} rotulo="Voltar ao Mais" onClick={() => { soNaFolha("mais"); setFolha(true); }} disabled={ocupado} />}
      <strong>{nomeDela}</strong>
      <div ref={setTopoDoPainel} className="vtt-painel-resumo" />
      <BotaoDeIcone icone={X} rotulo="Fechar" onClick={fecharFolha} disabled={ocupado} />
    </div>
  );
  const conteudoDaFolha = {
    mais: () => (
      <>
        {topoDaFolha("Mais")}
        <GruposDaFolha
          grupos={celular.grupos.map((g) => ({ ...g, itens: g.itens.map(itemDoCelular) }))}
          daSala={!comBarra && botoesDaSala}
        />
      </>
    ),
    painel: () => <>{topoDaFolha(abaAtiva?.titulo)}{corpoDoPainel}</>,
    opcoes: () => <>{topoDaFolha(ferramenta.rotulo)}<div className="vtt-aba-corpo">{conteudoDoPainel(opcoes)}</div></>,
    gaveta: () => <>{topoDaFolha(painelEsquerdo.titulo)}<div className="vtt-aba-corpo">{conteudoDoPainel(painelEsquerdo)}</div></>,
    baixo: () => <>{topoDaFolha(gavetaDeBaixo.titulo)}<div className="vtt-aba-corpo">{gavetaDeBaixo.render({ emFolha: true, aberta: true })}</div></>,
    menu: () => (
      <>
        <BotaoDeIcone icone={X} rotulo="Fechar" onClick={fecharFolha} />
        <div className="vtt-aba-corpo" role="menu" aria-label="Menu do Token">{renderMenuDoToken(menu.id, () => setMenu(null), paraOMenu)}</div>
      </>
    ),
  };
  const nomeDaFolha = { mais: "Mais", painel: abaAtiva?.titulo, gaveta: painelEsquerdo?.titulo, menu: "Menu do Token", opcoes: ferramenta?.rotulo, sala: "Sala", baixo: gavetaDeBaixo?.titulo }[naFolha];

  return (
    <div ref={guardarRaiz} className="afty-ficha vtt" data-faixa={flutuante ? undefined : faixa} data-moldura={flutuante ? "flutuante" : undefined} data-barra={comBarra ? "sim" : undefined} data-arranjo={flutuante ? marcasDoArranjo(arranjo) : undefined} data-folha={naFolha ? "sim" : undefined} data-papel={papel} onKeyDown={aoTeclar}>
      {!flutuante && (
        <header className="vtt-topo">
          {voltar}
          {nome}
          {!(estreita && faixaDaLuta) && andamento}
          {principalNaBarra && botaoPrincipal}
          {!estreita && botoesDeAcao(false)}
          {!estreita && botaoDePausa(false)}
          {!estreita && botoesDaSala}
          {!estreita && botaoPainel}
        </header>
      )}
      {ilhasDeCima}
      {!flutuante && controles}
      {estreita && faixaDaLuta}

      <div ref={setCorpo} className="vtt-corpo">
        {temTrilho && <nav className="vtt-trilho" aria-label="Ferramentas">{botoesDeFerramenta(false)}</nav>}
        {ilhaDoTrilho}

        <div className="vtt-area">
          <div
            ref={palco} className="vtt-palco" tabIndex={0} role="application" aria-label="Mapa"
            data-ferramenta={ferramenta || naMao ? "sim" : "nao"} data-desenhista={emUso ?? ""}
          />

          {comBarra && aoAcionarPorta && (
            <BotoesDasPortas
              portas={portas} aoAcionar={aoAcionarPorta} camera={camera} cena={cena} tokens={tokens} vez={vezTokenId} selecao={selecao} toque={noToque}
              ilhasRef={pecasNaTela} pintarRef={pintarPortas} palcoRef={palco} lugarNaIlha={lugarDaPorta} aoPrecisarDaIlha={setPortaNaIlha}
              mostrar={mostrarPorta}
            />
          )}

          {/* Na moldura flutuante é a coluna livre entre as ilhas, que deixa o gesto passar para o mapa. Na fixa é como se não existisse. */}
          <div className="vtt-camada">
            {comBarra && (controles || portaNaIlha) && (
              <section className="vtt-ilha vtt-piso" aria-label={controles ? "Piso" : "Portas"}>
                {controles}
                {portaNaIlha && <span ref={setLugarDaPorta} className="vtt-lugar" />}
              </section>
            )}
            {/* Escondida até ganhar o foco: aí o token da vez do Tab aparece no canto do mapa. */}
            <ul className="vtt-so-leitor" aria-label="Tokens">
              {tokensDoTeclado.map((t) => (
                <li key={t.id}>
                  <button
                    type="button" className="vtt-botao" aria-pressed={selecao.includes(t.id)}
                    onFocus={() => { selecionar([t.id]); mostrarToken(t); }}
                    onKeyDown={(e) => teclaNoToken(e, t)}
                    onClick={() => selecionar([t.id])}
                  >
                    {estadoDoToken(t, vezTokenId, alvoTokenId)}
                  </button>
                </li>
              ))}
            </ul>

            {tokens.length === 0 && !naFolha && !naMao && !preso && !gavetaDeBaixo?.arrastando && (
              <div className="vtt-vazio">
                <span role="status">Nenhum Token no Mapa</span>
                {acaoDoVazio && (
                  <button type="button" className="vtt-botao" onClick={acaoDoVazio.aoAcionar}>
                    {acaoDoVazio.icone && <acaoDoVazio.icone size={18} aria-hidden="true" />}{acaoDoVazio.rotulo}
                  </button>
                )}
              </div>
            )}

            <div className="vtt-avisos">
              {flutuante && aoLugarDosAvisos && <div ref={aoLugarDosAvisos} className="vtt-avisos-da-tela" />}
              {avisosDaCena}
              {falhou && <Aviso erro acao={botaoDeRecarregar}>Não Foi Possível Desenhar o Mapa</Aviso>}
              {ferramenta?.oculta && (
                <Aviso
                  tom="neutro" icone={ferramenta.icone}
                  acao={(
                    <button type="button" className="vtt-botao" onClick={() => { setFerramentaId(null); if (abreEmFolha) setPedidoDePainel({ id: PAINEL_DAS_NOTAS, doMenu: false }); }}>
                      Cancelar
                    </button>
                  )}
                >
                  {ferramenta.rotulo}
                </Aviso>
              )}
              {flutuante && avisoDaFerramenta && (
                <Aviso onFechar={() => estadoDasFerramentas().mudar({ aviso: null })}>{avisoDaFerramenta}</Aviso>
              )}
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

            {painelEsquerdo && !abreEmFolha && (
              <aside className="vtt-gaveta" aria-label={painelEsquerdo.titulo}>
                <div className="vtt-painel-topo">
                  <strong>{painelEsquerdo.titulo}</strong>
                  <BotaoDeIcone icone={X} rotulo="Fechar" onClick={fecharGaveta} disabled={ocupado} />
                </div>
                <div className="vtt-gaveta-corpo">{conteudoDoPainel(painelEsquerdo)}</div>
              </aside>
            )}
            {painelDaFerramenta && (
              <aside className="vtt-gaveta" aria-label={ferramenta.rotulo} hidden={!cartaoAberto}>
                <div className="vtt-painel-topo">
                  <strong>{ferramenta.rotulo}</strong>
                  <BotaoDeIcone icone={X} rotulo="Fechar" onClick={fecharCartao} />
                </div>
                <div className="vtt-gaveta-corpo">{conteudoDoPainel(painelDaFerramenta)}</div>
              </aside>
            )}

            {!flutuante && camadaDaCamera}

            {estreita && (
              <button type="button" className="vtt-botao vtt-abrir-folha" aria-label="Ferramentas" title="Ferramentas" onClick={() => setFolha(true)}>
                <Wrench size={20} aria-hidden="true" />
              </button>
            )}

            {temRodape && (
              <div className="vtt-rodape">
                {/* No celular o botão mora na folha: ligado, ele fica à vista para desligar. */}
                {abreEmFolha && somando && botaoDeSomar(true)}
                {opcoes && (
                  <div className="vtt-opcoes-do-celular">
                    {opcoes.aVista ? <MostrarNaSala /> : <button type="button" className="vtt-botao" onClick={abrirOpcoes}><SlidersHorizontal size={18} aria-hidden="true" />Opções</button>}
                    {marcados > 0 && (
                      <button type="button" className="vtt-botao" onClick={() => estadoDasFerramentas().mandar("apagar")}><Trash2 size={18} aria-hidden="true" />Apagar</button>
                    )}
                  </div>
                )}
                {barraDeGrupo && selecao.length > 0 && barraDeGrupo(selecao)}
                {bandeja}
                {naMao?.faixa}
                {gavetaNoPe && gavetaDeBaixo.render({ emFolha: false, aberta: gavetaDeBaixo.aberta && !abreEmFolha, soIcones: abreEmFolha })}
              </div>
            )}
          </div>

          {preso && !naFolha && <PresoAoPonto x={preso.x} y={preso.y} raio={preso.raio} camera={camera} embaixo={abreEmFolha}>{preso.conteudo}</PresoAoPonto>}
          {menu && !abreEmFolha && (
            <MenuFlutuante x={menu.x} y={menu.y} area={camera.tamanho}>
              {renderMenuDoToken(menu.id, () => setMenu(null), paraOMenu)}
            </MenuFlutuante>
          )}
        </div>

        {emIlhas && ilhaDoTurno}
        {noCelular && (
          <div className="vtt-base">
            {ilhaDoTurno}
            <BarraFixa itens={celular.barra.map(naBarra)} />
          </div>
        )}

        {emIlhas && abas(true)}
        {!abreEmFolha && idDireito && (
          <aside className="vtt-painel" data-por-cima={painelPorCima ? "sim" : "nao"} aria-label={flutuante ? abaAtiva.titulo : "Painel"}>
            {flutuante && emIlhas && <AlcaDaFicha />}
            <div className="vtt-painel-topo">
              {flutuante ? <strong>{abaAtiva.titulo}</strong> : abas(false)}
              {flutuante && <div ref={setTopoDoPainel} className="vtt-painel-resumo" />}
              <BotaoDeIcone icone={X} rotulo="Fechar" onClick={fecharDireito} />
            </div>
            {corpoDoPainel}
          </aside>
        )}
        {salaAberta && !noCelular && <div ref={aoLugarDoPainel} id="painel-da-sala" className="vtt-painel vtt-painel-da-sala" data-por-cima="sim" />}
        {comBarra && numeros && !naFolha && <section className="vtt-ilha vtt-numeros" aria-label="Números">{numeros}</section>}
        {flutuante && !naFolha && camadaDaCamera}
      </div>

      {noCelular && corpo && (
        <FolhaInferior aberta={Boolean(naFolha)} onFechar={fecharFolha} rotulo={nomeDaFolha} dentro={corpo} classe="vtt-folha">
          {naFolha === "sala" ? <div ref={aoLugarDoPainel} id="painel-da-sala" className="vtt-painel vtt-painel-da-sala" />
            : naFolha && <div key={oQueMostra} className="vtt-painel" data-mostra={naFolha}>{conteudoDaFolha[naFolha]()}</div>}
        </FolhaInferior>
      )}

      {estreita && (
        <>
          <FolhaInferior aberta={folha} onFechar={() => setFolha(false)} titulo="Ferramentas" dentro={raiz} classe="vtt-folha" conterFoco>
            <div className="vtt-grade-de-botoes">
              {botoesDeFerramenta(true)}
              {botoesDeAcao(true)}
              {botaoDePausa(true)}
              {daSala(true)}
              {abasDaDireita.map((a) => (
                <button
                  key={a.id} type="button" className="vtt-botao" disabled={Boolean(a.motivo)} title={a.motivo ?? a.titulo}
                  onClick={() => depoisDaFolha(() => escolherAba(a.id))}
                >
                  <a.icone size={18} aria-hidden="true" /><span>{a.titulo}</span>
                </button>
              ))}
            </div>
          </FolhaInferior>
          <FolhaInferior aberta={Boolean(idDireito)} onFechar={fecharDireito} rotulo="Painel" dentro={raiz} classe="vtt-folha" conterFoco>
            {abas(false)}
            {corpoDoPainel}
          </FolhaInferior>
          <FolhaInferior aberta={Boolean(painelEsquerdo)} onFechar={fecharGaveta} titulo={painelEsquerdo?.titulo} dentro={raiz} classe="vtt-folha" conterFoco>
            {painelEsquerdo && conteudoDoPainel(painelEsquerdo)}
          </FolhaInferior>
          {gavetaDeBaixo && (
            <FolhaInferior aberta={gavetaDeBaixo.aberta} onFechar={() => gavetaDeBaixo.aoMudar(false)} titulo={gavetaDeBaixo.titulo} dentro={raiz} classe="vtt-folha" conterFoco>
              {gavetaDeBaixo.aberta && gavetaDeBaixo.render({ emFolha: true, aberta: true })}
            </FolhaInferior>
          )}
          <FolhaInferior aberta={Boolean(menu)} onFechar={() => setMenu(null)} rotulo="Menu do Token" dentro={raiz} classe="vtt-folha" conterFoco>
            {menu && <div role="menu" aria-label="Menu do Token">{renderMenuDoToken(menu.id, () => setMenu(null), paraOMenu)}</div>}
          </FolhaInferior>
        </>
      )}

      {dica && <DicaDeToque dica={dica} />}
    </div>
  );
}

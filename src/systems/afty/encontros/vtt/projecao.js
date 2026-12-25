/* VTT dos Encontros, a PROJEÇÃO DA VISTA de um participante (C-16, `projetarVista`). Tarefa T-54, 2026-12-20.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.4, 3.5 e 4.9, e as decisões do autor no bloco da T-01 (`docs/a-fazer.md`).

   FUNÇÃO PURA, sem DOM, sem armazenamento e sem o motor: roda no projetor da Sala (T-55, num Worker), na Prévia de
   Jogador do aparelho do Mestre e no Node (asserts/t-vtt-projecao.mjs). O plano a chama de FOLHA, mas ela não tem zero
   imports: usa a visão da T-17 (visao-worker.js, que só importa folhas e paredes.js) e os contratos, para R, V, A e M
   saírem da MESMA conta da tela. Por isso mora na lista dos módulos do VTT que carregam sozinhos em t-ordem-modulos.
   A entrada do Worker local é visao-worker-mapa.js. A Sala instala a própria entrada e envia só a C-16.

   A MESMA ENTRADA DÁ A MESMA SAÍDA. Nada de relógio, sorteio ou ordem de chegada: as listas saem ordenadas por id e a
   saída passa por `normalizarVista` (px inteiros na área, duas casas nos tokens). O cache (`criarCacheDaProjecao`) só
   poupa trabalho, nunca muda a resposta.

   A ENTRADA (a forma da C-16, com os campos que ela não detalhava):
     canonico.cena        a cena de C-02 (contrato-cena.js), com a camada do Mestre
     canonico.piso        o id do piso projetado (null é o primeiro)
     canonico.tokens      [{ id, cenaId, piso, x, y, elevacao, lado, escondido, abatido, tipo, nome, pv, pvMax,
                          retrato, sentidos: { visaoNoEscuro, percepcaoAsCegas } }], posições em px da cena e sentidos em
                          metros. `tipo` é personagem, criatura ou marcador, `lado` o lado da pegada em quadrados e
                          `escondido` o Esconder no Mapa (corte do servidor). Token sem cena fica de fora
     canonico.nevoa       a névoa manual do piso (`{ ligada, passos }`). Na Sala ela mora em tabela própria e vence a da
                          cena. Ausente, vale a do piso
     canonico.visoes      { [combatenteId]: "oculta" | "nome" | "barra" | "aberta" }. Criatura sem nível é Oculta
     canonico.donos       { [combatenteId]: conta }
     canonico.delegacoes  as delegações de C-11 (contrato-delegacao.js). Só a ativa conta, e ela dá o controle ao `para`
     canonico.blocos      opcional, `{ x, y, pxPorBloco }`: onde começa a grade de blocos da Versão para Jogadores e quantos
                          px da cena cada bloco de 512 px cobre (ver BLOCOS, abaixo)
     participante         `{ conta, papel, controla }` (normalizarParticipante). O Mestre não é projetado
     opcoes               `{ visaoCompartilhada, memoriaAnterior, versaoAlgoritmo }` de C-16, mais `visaoDinamica`
                          (padrão ligada), `visaoNoEscuroEmEscuridaoMagica` (padrão desligada), `levado` (o Mestre trouxe o
                          participante a esta cena e piso) e `elementosAnteriores` (os elementos da última vista dele, para
                          a porta em M fora de A manter o último estado visto) e `regrasDeMovimento` (a Diagonal e o Limitar
                          ao Deslocamento da mesa, que saem na área como vieram)

   VISÃO COMPARTILHADA começa desligada. Uma luz com visaoCompartilhada concede visão até a penumbra
   mesmo no modo individual. Ela não concede presença nem controle.
   CONTROLE: donos e participante.controla identificam personagens próprios. Delegação vem só da C-11.
   O espectador não controla nada. A leitura da ficha é autorizada à parte por controlaPorDelegacao
   com MOVER_E_AGIR e pelo servidor. A ficha nunca faz parte da vista.

   QUEM OLHA (V, seção 3.5), sempre só no piso projetado e sem quem está Abatido:
     jogador, Visão Compartilhada desligada   os tokens que ele controla
     jogador, Visão Compartilhada ligada      os que ele controla mais os personagens de todos os jogadores. A criatura
                                              delegada soma visão só para quem a controla
     espectador                               os personagens de todos os jogadores (D-06)
   PRESENÇA: o jogador está no piso do token que controla, e o espectador no piso de algum personagem. `levado` põe os
   dois no piso para onde o Mestre os levou. Sem presença, `area` é null e nada do piso sai.

   OS TOKENS ENTREGUES, só os do piso projetado (de outro piso não sai nem linha com posição nula):
     - os que o participante controla, sempre. A criatura Oculta delegada chega só ao delegado (D-12);
     - Escondido no Mapa e criatura Oculta, nunca;
     - os outros, se a pegada toca A;
     - com Visão Compartilhada ligada (e para o espectador), os personagens que estão em R, mesmo fora de A.
   A barra segue o nível de visão (`resumo_por_visao`): personagem e Aberta, a Vida exata, Barra de Vida, a faixa, Só
   Nome e marcador, nada. Mover e Agir dá PV exatos da criatura delegada. Mover mantém o nível público.

   OS ELEMENTOS DA ÁREA:
     - paredes: os segmentos que bloqueiam algo, recortados por A ∪ M (modo Estrito, D-19). A porta secreta entra aqui,
       como parede, sem o id. Parede Invisível não sai;
     - portas: a não secreta que toca A, com o estado atual. A que toca só M sai com o último estado que o participante
       viu (`elementosAnteriores`), ou Fechada sem ele;
     - luzes: a acesa cuja área (até a penumbra) toca A. O id local da vista não identifica a fonte canônica nem o portador;
     - regiões: as que não são só do Mestre e tocam A ∪ M;
     - notas da cena: só com o participante no público. A presa, no piso dela e com o ponto em A ∪ M. A solta não tem lugar,
       e chega em todo piso que ele recebe;
   Desenhos e notas de jogador não passam por aqui: o público deles é a política de `sala_desenhos` (seção 4.9).

   A MEMÓRIA PRÓPRIA (A11, 2026-12-22). `projetarLote` com `proprias` devolve também, ao lado da vista e nunca dentro dela, o que
   cada um viu com os PRÓPRIOS personagens: é o que sobra quando acaba a delegação ou a Visão Compartilhada. A luz do grupo conta
   como própria para quem tem personagem no piso. O espectador vê sempre pelo grupo, então tudo o que é dele é próprio.

   BLOCOS. Os blocos de 512 px da Versão para Jogadores que tocam A ∪ M, 8 por linha, de 0 a 63 (`indiceDoBloco` de
   src/nuvem/sala-midia.js). Sem `canonico.blocos`, a grade começa no canto do primeiro mapa do piso (ou na origem da
   cena) e cada bloco cobre 512 px da cena vezes a redução da Versão para Jogadores (a menor potência de 2 que põe o lado
   maior em 4096 px, como `nivelDosJogadores` de telas/mapas.js). Nenhum código monta ainda os blocos de `gravar_cena`,
   então quem montar (T-32 e T-55) confere esta regra (docs/a-fazer.md). */

import { normalizarDelegacoes, controlaPorDelegacao, umaAtivaPorCombatente, ESCOPO } from "./contrato-delegacao.js";
import {
  FAIXAS, normalizarMemoria, normalizarOpcoesDaVista, normalizarParticipante, normalizarVista,
} from "./contrato-vista.js";
import { celulaDe } from "./telas/geometria.js";
import {
  aneisSeTocam, anelDaForma, meiaPegadaVisivel, calcularVista, criarCacheDeIndices, criarTesteDeAneis, pisoDe,
} from "./visao-worker.js";

/** A versão do algoritmo de projeção. O projetor e a Prévia de Jogador que pedem outra recebem null. */
export const VERSAO_ALGORITMO_PROJECAO = 1;
/** O lado do bloco da Versão para Jogadores e o lado máximo dela (src/nuvem/sala-midia.js e telas/mapas.js). */
export const LADO_DO_BLOCO = 512;
export const BLOCOS_POR_LINHA = 8;
export const LADO_PARA_JOGADORES = 4096;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const idOuNull = (v) => (typeof v === "string" && v.length > 0 && v.length <= 128 && v !== "__proto__" ? v : null);
const porId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const NIVEIS_DE_VISAO = ["oculta", "nome", "barra", "aberta"];
const TIPOS = ["personagem", "criatura", "marcador"];

/* ============================================================ */
/* O CACHE                                                       */
/* ============================================================ */

/**
 * O cache de um lote (o ciclo do projetor ou a Prévia): o da visão (índices de paredes, luzes e névoa) e a cena com a
 * névoa da Sala por cima, para o mesmo objeto chegar à visão em todos os participantes.
 */
export function criarCacheDaProjecao() {
  return { visao: criarCacheDeIndices(), cenas: new WeakMap() };
}

/* A cena com a névoa canônica no piso projetado. Mesma cena e mesma névoa dão o mesmo objeto. */
function cenaComNevoa(cena, piso, nevoa, cache) {
  if (!ehObjeto(nevoa) || piso.nevoa === nevoa) return cena;
  const guardada = cache?.cenas.get(cena);
  if (guardada && guardada.piso === piso && guardada.nevoa === nevoa) return guardada.cena;
  const nova = { ...cena, pisos: cena.pisos.map((p) => (p === piso ? { ...p, nevoa } : p)) };
  cache?.cenas.set(cena, { piso, nevoa, cena: nova });
  return nova;
}

/* ============================================================ */
/* A ENTRADA                                                     */
/* ============================================================ */

function sentidosDe(s) {
  const metros = (v) => (ehNumero(v) && v > 0 ? v : null);
  return ehObjeto(s) ? { visaoNoEscuro: metros(s.visaoNoEscuro), percepcaoAsCegas: metros(s.percepcaoAsCegas) } : {};
}

/* Os tokens do piso projetado, com o necessário para a vista. Repetido sai (fica o primeiro). */
function tokensDoPiso(brutos, cena, pisoId, primeiro) {
  const vistos = new Set();
  const out = [];
  for (const t of Array.isArray(brutos) ? brutos : []) {
    const id = idOuNull(t?.id ?? t?.combatenteId);
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    if (t.cenaId !== cena.id || (idOuNull(t.piso) ?? primeiro) !== pisoId || !ehNumero(t.x) || !ehNumero(t.y)) continue;
    out.push({
      id,
      x: t.x,
      y: t.y,
      elevacao: ehNumero(t.elevacao) ? t.elevacao : 0,
      lado: ehNumero(t.lado) && t.lado > 0 ? t.lado : 1,
      escondido: t.escondido === true,
      abatido: t.abatido === true,
      tipo: TIPOS.includes(t.tipo) ? t.tipo : "criatura",
      nome: typeof t.nome === "string" ? t.nome : null,
      pv: Number.isInteger(t.pv) ? t.pv : null,
      pvMax: Number.isInteger(t.pvMax) ? t.pvMax : null,
      retrato: t.retrato ?? null,
      sentidos: sentidosDe(t.sentidos),
      vitaisOcultos: t.vitaisOcultos === true,
    });
  }
  return out.sort(porId);
}

/** C-11 é a única concessão para uma criatura, mesmo que uma lista anterior ainda a mencione. `proprios` são os sem delegação. */
export function controlesDaVista(canonico, bruto, tokens = canonico.tokens) {
  const participante = normalizarParticipante(bruto);
  const meus = new Set();
  const agir = new Set();
  const proprios = new Set();
  if (participante?.papel !== "jogador") return { meus, agir, proprios };
  const { conta, controla } = participante;
  for (const t of tokens) {
    if (t.tipo !== "personagem") continue;
    const dono = canonico.donos?.[t.id];
    if (dono ? dono === conta : controla.includes(t.id)) { meus.add(t.id); proprios.add(t.id); }
  }
  // A fronteira não pode promover um escopo desconhecido nem reabrir uma revogação malformada.
  const lista = Array.isArray(canonico.delegacoes) ? canonico.delegacoes : [];
  if (!lista.length || !umaAtivaPorCombatente(lista)) return { meus, agir, proprios };
  const validas = lista.filter((d) => d && d.encerradaEm == null && !d.motivo && !d.intervencao
    && (d.escopo === undefined || Object.values(ESCOPO).includes(d.escopo)));
  for (const d of normalizarDelegacoes(validas)) {
    if (!controlaPorDelegacao(d, conta, ESCOPO.MOVER)) continue;
    meus.add(d.combatente);
    if (controlaPorDelegacao(d, conta, ESCOPO.MOVER_E_AGIR)) agir.add(d.combatente);
  }
  return { meus, agir, proprios };
}

/* ============================================================ */
/* A BARRA (cópia de `faixaDeVida` de src/nuvem/sala-projecao.js) */
/* ============================================================ */

/** A faixa da Barra de Vida, como o banco corta. O assert confere contra a original. */
export function faixaDaVida(pv, max) {
  if (max == null || max <= 0) return null;
  if (pv <= 0) return FAIXAS[4];
  if (pv * 4 <= max) return FAIXAS[3];
  if (pv * 2 <= max) return FAIXAS[2];
  if (pv < max) return FAIXAS[1];
  return FAIXAS[0];
}

function barraDe(t, nivel) {
  if (t.tipo === "marcador") return null;
  const exata = t.pv !== null && t.pvMax !== null && t.pvMax >= 0 ? { pv: t.pv, pvMax: t.pvMax } : null;
  if (t.tipo === "personagem" || nivel === "aberta") return exata;
  if (nivel === "barra" && exata) {
    const faixa = faixaDaVida(t.pv, t.pvMax);
    return faixa ? { faixa } : null;
  }
  return null;
}

/* ============================================================ */
/* A ZONA A ∪ M                                                  */
/* ============================================================ */

const anelDoRetangulo = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function caixaDosAneis(aneis) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const anel of aneis) for (const [x, y] of anel) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x1 >= x0 ? { x0, y0, x1, y1 } : null;
}

const caixasSeTocam = (a, b) => !!a && !!b && a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

/* O lado das células do índice de arestas de A. Só muda o trabalho: uma aresta entra em toda célula que a caixa dela
   toca, e o segmento pergunta a todas as células que a caixa dele toca. */
const BANDA_PX = 128;
const chaveDaCelula = (c, l) => l * 65536 + c;

/**
 * A ∪ M para as perguntas de contato: A são os anéis da área (par e ímpar) e M as células da memória, uma caixa por
 * faixa. As faixas de uma linha não se sobrepõem, então cada caixa responde sozinha. As arestas de A ficam num índice
 * por altura e as faixas de M por linha, para o recorte das paredes olhar só o que está perto de cada uma.
 */
function criarZona(aneisA, memoria) {
  const testeA = aneisA.length ? criarTesteDeAneis(aneisA) : null;
  const caixaA = aneisA.length ? caixaDosAneis(aneisA) : null;
  const cel = memoria?.celulaPx ?? 1;
  const faixas = (memoria?.faixas ?? []).map(([linha, c0, c1]) => ({ linha, x0: c0 * cel, y0: linha * cel, x1: (c1 + 1) * cel, y1: (linha + 1) * cel }));
  const porLinha = new Map();
  for (const fx of faixas) {
    if (!porLinha.has(fx.linha)) porLinha.set(fx.linha, []);
    porLinha.get(fx.linha).push(fx);
  }
  const arestas = [];
  const bandas = new Map();
  for (const anel of aneisA) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const k = arestas.length;
      arestas.push([anel[j], anel[i]]);
      const ca = Math.floor(Math.min(anel[j][0], anel[i][0]) / BANDA_PX);
      const cb = Math.floor(Math.max(anel[j][0], anel[i][0]) / BANDA_PX);
      const la = Math.floor(Math.min(anel[j][1], anel[i][1]) / BANDA_PX);
      const lb = Math.floor(Math.max(anel[j][1], anel[i][1]) / BANDA_PX);
      for (let l = la; l <= lb; l++) {
        for (let c = ca; c <= cb; c++) {
          const chave = chaveDaCelula(c, l);
          if (!bandas.has(chave)) bandas.set(chave, []);
          bandas.get(chave).push(k);
        }
      }
    }
  }
  const marcas = new Uint32Array(arestas.length);
  let geracao = 0;
  let caixaZona = caixaA;
  for (const fx of faixas) {
    caixaZona = caixaZona
      ? { x0: Math.min(caixaZona.x0, fx.x0), y0: Math.min(caixaZona.y0, fx.y0), x1: Math.max(caixaZona.x1, fx.x1), y1: Math.max(caixaZona.y1, fx.y1) }
      : { x0: fx.x0, y0: fx.y0, x1: fx.x1, y1: fx.y1 };
  }
  const naMemoria = (x, y) => faixas.some((f) => x >= f.x0 && x <= f.x1 && y >= f.y0 && y <= f.y1);
  /* As células (do tamanho das de M) que a zona pode ocupar: as de M e as da caixa de cada aresta de A. Uma célula com
     um ponto de A ou tem o centro em A (e está em M, porque A fica dentro de R) ou é cortada pela borda de A. A pergunta
     olha a caixa com uma célula de folga, então só descarta o que não pode tocar a zona. */
  const ocupacao = (() => {
    if (!caixaZona) return null;
    const c0 = Math.floor(caixaZona.x0 / cel) - 1;
    const l0 = Math.floor(caixaZona.y0 / cel) - 1;
    const cols = Math.floor(caixaZona.x1 / cel) - c0 + 2;
    const linhas = Math.floor(caixaZona.y1 / cel) - l0 + 2;
    if (cols * linhas > 4_000_000) return null;
    const mapa = new Uint8Array(cols * linhas);
    const marcar = (x0, y0, x1, y1) => {
      for (let l = Math.floor(y0 / cel) - l0; l <= Math.floor(y1 / cel) - l0; l++) {
        for (let c = Math.floor(x0 / cel) - c0; c <= Math.floor(x1 / cel) - c0; c++) mapa[l * cols + c] = 1;
      }
    };
    for (const fx of faixas) marcar(fx.x0, fx.y0, fx.x1 - cel / 2, fx.y1 - cel / 2);
    for (const [p, q] of arestas) marcar(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]));
    return { mapa, c0, l0, cols, linhas };
  })();
  const tocaA = (aneis, caixa) => !!testeA && caixasSeTocam(caixa, caixaA) && aneisSeTocam(aneis, aneisA, testeA);
  const tocaM = (aneis, caixa) => faixas.some((f) => caixasSeTocam(caixa, f) && aneisSeTocam(aneis, [anelDoRetangulo(f.x0, f.y0, f.x1, f.y1)]));
  return {
    aneisA,
    faixas,
    caixa: caixaZona,
    caixaA,
    /** A caixa pode tocar a zona? Falso só quando nenhuma célula ocupada fica a uma célula dela. */
    pode(c) {
      if (!ocupacao) return true;
      const { mapa, c0, l0, cols, linhas } = ocupacao;
      const ca = Math.max(0, Math.floor(c.x0 / cel) - c0 - 1);
      const cb = Math.min(cols - 1, Math.floor(c.x1 / cel) - c0 + 1);
      const la = Math.max(0, Math.floor(c.y0 / cel) - l0 - 1);
      const lb = Math.min(linhas - 1, Math.floor(c.y1 / cel) - l0 + 1);
      for (let l = la; l <= lb; l++) for (let k = ca; k <= cb; k++) if (mapa[l * cols + k]) return true;
      return false;
    },
    /** As arestas de A cuja caixa toca a caixa dada, cada uma uma vez, na ordem do anel. */
    arestasPerto(c) {
      geracao++;
      const achadas = [];
      for (let l = Math.floor(c.y0 / BANDA_PX); l <= Math.floor(c.y1 / BANDA_PX); l++) {
        for (let cc = Math.floor(c.x0 / BANDA_PX); cc <= Math.floor(c.x1 / BANDA_PX); cc++) {
          for (const k of bandas.get(chaveDaCelula(cc, l)) ?? []) {
            if (marcas[k] === geracao) continue;
            marcas[k] = geracao;
            const [p, q] = arestas[k];
            if (Math.max(p[0], q[0]) >= c.x0 && Math.min(p[0], q[0]) <= c.x1 && Math.max(p[1], q[1]) >= c.y0 && Math.min(p[1], q[1]) <= c.y1) achadas.push(k);
          }
        }
      }
      return achadas.sort((x, y) => x - y).map((k) => arestas[k]);
    },
    /** As faixas de M das linhas que a caixa dada toca. */
    faixasPerto(c) {
      const out = [];
      if (!faixas.length) return out;
      // A linha l cobre de l x cel a (l + 1) x cel, com as duas bordas: a de cima também toca a altura y0.
      for (let l = Math.ceil(c.y0 / cel) - 1; l <= Math.floor(c.y1 / cel); l++) for (const fx of porLinha.get(l) ?? []) out.push(fx);
      return out;
    },
    /** O retângulo (caixa) toca A? Um ponto dele em A, ou uma aresta de A que passa por ele com algum comprimento. */
    retanguloTocaA(c) {
      if (!testeA || !caixasSeTocam(c, caixaA)) return false;
      if (testeA(c.x0, c.y0) || testeA((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)) return true;
      for (const [p, q] of this.arestasPerto(c)) if (trechoNaCaixa(p, q, c)) return true;
      return false;
    },
    pontoEmA: (x, y) => !!testeA && testeA(x, y),
    pontoNaZona: (x, y) => (!!testeA && testeA(x, y)) || naMemoria(x, y),
    tocaA: (aneis) => tocaA(aneis, caixaDosAneis(aneis)),
    toca: (aneis) => {
      const caixa = caixaDosAneis(aneis);
      return tocaA(aneis, caixa) || tocaM(aneis, caixa);
    },
  };
}

/* Um segmento como anel de contato (dois pontos: o teste de arestas o trata como o traço). */
const anelDoSegmento = (a, b) => [[a[0], a[1]], [b[0], b[1]], [a[0], a[1]]];

/* O parâmetro t (0 a 1) em que o segmento a-b cruza a aresta c-d, ou null. */
function corte(a, b, c, d) {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (den === 0) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : null;
}

/* Liang e Barsky: o trecho [t0, t1] do segmento dentro da caixa, ou null. */
function trechoNaCaixa(a, b, f) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  // Os quatro lados, sem criar lista: p é o passo no eixo e q a folga até o lado.
  for (let lado = 0; lado < 4; lado++) {
    const p = lado === 0 ? -dx : lado === 1 ? dx : lado === 2 ? -dy : dy;
    const q = lado === 0 ? a[0] - f.x0 : lado === 1 ? f.x1 - a[0] : lado === 2 ? a[1] - f.y0 : f.y1 - a[1];
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  return t1 > t0 ? [t0, t1] : null;
}

/** Os pedaços do segmento a-b dentro de A ∪ M (modo Estrito), em px da cena. */
function recortarSegmento(a, b, zona) {
  const trechos = [];
  const caixa = { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), x1: Math.max(a[0], b[0]), y1: Math.max(a[1], b[1]) };
  if (!caixasSeTocam(caixa, zona.caixa) || !zona.pode(caixa)) return trechos;
  if (zona.aneisA.length && caixasSeTocam(caixa, zona.caixaA)) {
    const ts = [0, 1];
    for (const [c, d] of zona.arestasPerto(caixa)) {
      const t = corte(a, b, c, d);
      if (t !== null) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) {
      if (ts[k + 1] - ts[k] <= 0) continue;
      const m = (ts[k] + ts[k + 1]) / 2;
      if (zona.pontoEmA(a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m)) trechos.push([ts[k], ts[k + 1]]);
    }
  }
  for (const f of zona.faixasPerto(caixa)) {
    if (!caixasSeTocam(caixa, f)) continue;
    const t = trechoNaCaixa(a, b, f);
    if (t) trechos.push(t);
  }
  trechos.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const unidos = [];
  for (const t of trechos) {
    const ultimo = unidos[unidos.length - 1];
    if (ultimo && t[0] <= ultimo[1] + 1e-9) ultimo[1] = Math.max(ultimo[1], t[1]);
    else unidos.push([...t]);
  }
  const ponto = (t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)];
  return unidos.map(([t0, t1]) => ({ a: ponto(t0), b: ponto(t1) })).filter((s) => s.a[0] !== s.b[0] || s.a[1] !== s.b[1]);
}

/* ============================================================ */
/* OS ELEMENTOS                                                  */
/* ============================================================ */

const bloqueiaAlgo = (p) => p.tipo !== "invisivel" && (p.bloqueia?.movimento !== false || p.bloqueia?.visao !== "nao" || p.bloqueia?.luz !== "nao");

function paredesDaVista(piso, zona) {
  const out = [];
  for (const p of piso.paredes ?? []) {
    if (!bloqueiaAlgo(p)) continue;
    const visao = p.bloqueia?.visao ?? "sim";
    for (const s of recortarSegmento(p.a, p.b, zona)) out.push({ ...s, visao });
  }
  // A porta secreta é parede para o jogador, em qualquer estado, sem o id dela.
  for (const d of piso.portas ?? []) {
    if (d.secreta !== true) continue;
    for (const s of recortarSegmento(d.a, d.b, zona)) out.push({ ...s, visao: "sim" });
  }
  // Ordem pelos números do segmento e pelo bloqueio, sem montar texto a cada comparação.
  return out.sort((x, y) => x.a[0] - y.a[0] || x.a[1] - y.a[1] || x.b[0] - y.b[0] || x.b[1] - y.b[1] || (x.visao < y.visao ? -1 : x.visao > y.visao ? 1 : 0));
}

/* A porta fechada que cai inteira numa aresta reta de A é colinear a ela, e o teste de contato não a acha do lado de fora do par e
   ímpar (a direita e o pé). Com meio px para cada lado ela a cruza, e a porta rente, a 1 px, não. Sem isto, a porta à vista saía com o estado de antes. */
function portaTocaA({ a, b }, zona) {
  if (zona.tocaA([anelDoSegmento(a, b)])) return true;
  const longo = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!longo) return false;
  const [nx, ny] = [(a[1] - b[1]) / longo / 2, (b[0] - a[0]) / longo / 2];
  return zona.tocaA([[[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]]);
}

function portasDaVista(piso, zona, anteriores) {
  const out = [];
  const vistas = new Map((Array.isArray(anteriores?.portas) ? anteriores.portas : []).filter((p) => idOuNull(p?.id)).map((p) => [p.id, p.estado]));
  for (const d of piso.portas ?? []) {
    if (d.secreta === true) continue;
    if (portaTocaA(d, zona)) out.push({ id: d.id, a: d.a, b: d.b, estado: d.estado });
    else if (zona.toca([anelDoSegmento(d.a, d.b)])) out.push({ id: d.id, a: d.a, b: d.b, estado: vistas.get(d.id) ?? "fechada" });
  }
  return out.sort(porId);
}

// Só as luzes recortadas pela T-17. Nem o id original (que pode conter o id do token) atravessa a fronteira.
function luzesDaVista(piso, visiveis) {
  const fontes = new Map((piso.luzes ?? []).map((l) => [l.id, l]));
  return visiveis.map(({ id, x, y, cor, intensidade }, i) => {
    const { raioClaroM, raioPenumbraM } = fontes.get(id);
    return { id: "luz-" + i, x, y, raioClaroM, raioPenumbraM, cor, intensidade };
  });
}

function regioesDaVista(piso, zona) {
  return (piso.regioes ?? [])
    .filter((r) => r.visivelPara !== "mestre" && r.forma)
    .filter((r) => {
      const anel = anelDaForma(r.forma);
      return anel.length >= 3 && zona.toca([anel]);
    })
    .map((r) => ({ id: r.id, forma: { tipo: r.forma.tipo, pontos: r.forma.pontos }, comportamento: r.comportamento }))
    .sort(porId);
}

const semLugar = (n) => (n.x ?? null) === null && (n.y ?? null) === null;

function notasDaVista(cena, pisoId, primeiro, zona, conta) {
  const noPublico = (p) => p === "todos" || (Array.isArray(p) && p.includes(conta));
  return (cena.notas ?? [])
    .filter((n) => noPublico(n.publico) && (semLugar(n) || ((idOuNull(n?.piso) ?? primeiro) === pisoId && zona.pontoNaZona(n.x, n.y))))
    .map((n) => ({ id: n.id, x: n.x, y: n.y, titulo: n.titulo, texto: n.texto }))
    .sort(porId);
}

function cabecalhoDa(cena, pisoId) {
  return { cenaId: cena.id, piso: pisoId, nome: cena.nome, grade: cena.grade, ambiente: cena.ambiente, largura: cena.largura, altura: cena.altura };
}

/* ============================================================ */
/* OS BLOCOS                                                     */
/* ============================================================ */

/** A grade de blocos do piso: `{ x, y, pxPorBloco }` em px da cena. Ver BLOCOS no cabeçalho. */
export function gradeDeBlocos(cena, piso, dada = null) {
  if (ehObjeto(dada) && ehNumero(dada.x) && ehNumero(dada.y) && ehNumero(dada.pxPorBloco) && dada.pxPorBloco > 0) {
    return { x: dada.x, y: dada.y, pxPorBloco: dada.pxPorBloco };
  }
  const mapa = (piso?.mapas ?? []).find((m) => m?.largura > 0 && m?.altura > 0) ?? null;
  const largura = mapa?.largura ?? cena?.largura ?? 0;
  const altura = mapa?.altura ?? cena?.altura ?? 0;
  let reducao = 1;
  while (Math.max(largura, altura) / reducao > LADO_PARA_JOGADORES) reducao *= 2;
  return { x: mapa?.x ?? 0, y: mapa?.y ?? 0, pxPorBloco: LADO_DO_BLOCO * reducao };
}

const MEIO_PX = 0.5;

function blocosDaZona(grade, zona) {
  const out = [];
  const { x, y, pxPorBloco: lado } = grade;
  for (let linha = 0; linha < BLOCOS_POR_LINHA; linha++) {
    for (let coluna = 0; coluna < BLOCOS_POR_LINHA; coluna++) {
      const f = { x0: x + coluna * lado, y0: y + linha * lado, x1: x + (coluna + 1) * lado, y1: y + (linha + 1) * lado };
      const naMemoria = zona.faixas.some((m) => m.x0 < f.x1 && f.x0 < m.x1 && m.y0 < f.y1 && f.y0 < m.y1);
      // O bloco que só encosta na borda de A não entra: o contato é testado no bloco meio px para dentro.
      const dentro = { x0: f.x0 + MEIO_PX, y0: f.y0 + MEIO_PX, x1: f.x1 - MEIO_PX, y1: f.y1 - MEIO_PX };
      if (naMemoria || zona.retanguloTocaA(dentro)) out.push(linha * BLOCOS_POR_LINHA + coluna);
    }
  }
  return out;
}

/* ============================================================ */
/* A MEMÓRIA PRÓPRIA                                             */
/* ============================================================ */

const lembrancaDe = (bruto) => ({ memoria: normalizarMemoria(bruto?.memoria), portas: Array.isArray(bruto?.portas) ? bruto.portas : [] });
const soOEstado = (portas) => portas.map(({ id, estado }) => ({ id, estado }));

/* As células de `a` que também estão em `b`, as duas com as faixas ordenadas e fundidas (normalizarMemoria). */
function memoriaEmComum(a, b) {
  const porLinha = new Map();
  for (const f of b.faixas) porLinha.set(f[0], [...(porLinha.get(f[0]) ?? []), f]);
  const faixas = [];
  for (const [linha, c0, c1] of a.faixas) {
    for (const [, d0, d1] of porLinha.get(linha) ?? []) if (d0 <= c1 && c0 <= d1) faixas.push([linha, Math.max(c0, d0), Math.min(c1, d1)]);
  }
  return { celulaPx: b.celulaPx, faixas };
}

/* O que o participante lembra só pelos próprios olhos. A conta da vista inteira serve quando não há olho alheio nem lembrança alheia. */
function lembrancaPropria({ anterior, totalAnterior, entrada, vista, zona, piso, presente, soProprios, olhosProprios }, cache) {
  if (!vista.memoria) return anterior;
  if (!presente) {
    // Sem personagem próprio aqui nada se soma. O que a névoa cobriu sai, como sai do resto.
    const mesmaGrade = anterior.memoria?.celulaPx === vista.memoria.celulaPx;
    return mesmaGrade ? { ...anterior, memoria: memoriaEmComum(anterior.memoria, vista.memoria) } : anterior;
  }
  if (soProprios && JSON.stringify(anterior.memoria) === JSON.stringify(totalAnterior)) {
    return { memoria: vista.memoria, portas: soOEstado(portasDaVista(piso, zona, anterior)) };
  }
  const minha = calcularVista({ ...entrada, observadores: olhosProprios, memoriaAnterior: anterior.memoria }, cache?.visao ?? null);
  const memoria = memoriaEmComum(minha.memoria, vista.memoria);
  return { memoria, portas: soOEstado(portasDaVista(piso, criarZona(minha.area?.poligono ?? [], memoria), anterior)) };
}

/* ============================================================ */
/* A VISTA                                                       */
/* ============================================================ */

const VAZIA = Object.freeze({ area: null, tokens: [], blocos: [] });

// Só no aparelho do Mestre. Reaproveita os anéis do cálculo para desenhar sem uma segunda visão.
export function calcularParaMapa(entrada, cache = criarCacheDaProjecao()) {
  if (!entrada.previa) return calcularVista(entrada, cache.visao);
  const { canonico, participante, opcoes } = entrada.previa;
  const desenho = {};
  const vista = projetar({ ...canonico, cena: entrada.cena }, participante,
    { ...opcoes, memoriaAnterior: entrada.memoriaAnterior }, cache, desenho);
  if (!vista) throw new Error("Prévia Indisponível");
  const area = vista.area;
  return {
    area: { poligono: area?.poligono ?? [], luzes: desenho.luzes ?? [], visaoNoEscuro: desenho.visaoNoEscuro ?? [] },
    memoria: area?.memoria ?? null,
    projetados: vista.tokens,
    observadores: desenho.observadores ?? [],
  };
}

/**
 * A vista de um participante numa cena e num piso (C-16): `{ area: { poligono, memoria, elementos }, tokens, blocos }`,
 * já normalizada por `normalizarVista`. `area` null quando ele não tem presença no piso. Volta null quando a entrada
 * não vale (sem cena, sem piso, participante inválido) ou quando a versão do algoritmo pedida não é a daqui. `cache` (de
 * `criarCacheDaProjecao`) é o mesmo para todos os participantes de um lote.
 */
export function projetarVista(canonico, participanteBruto, opcoesBrutas = {}, cache = null) {
  return projetar(canonico, participanteBruto, opcoesBrutas, cache);
}

function projetar(canonico, participanteBruto, opcoesBrutas, cache, desenho = null, lembranca = null) {
  const opcoes = ehObjeto(opcoesBrutas) ? opcoesBrutas : {};
  const contrato = normalizarOpcoesDaVista(opcoes);
  if (contrato.versaoAlgoritmo !== VERSAO_ALGORITMO_PROJECAO) return null;
  const participante = normalizarParticipante(participanteBruto);
  const cenaCanonica = ehObjeto(canonico?.cena) ? canonico.cena : null;
  if (!participante || !idOuNull(cenaCanonica?.id)) return null;
  const piso = pisoDe(cenaCanonica, canonico.piso ?? null);
  if (!piso) return null;
  const primeiro = pisoDe(cenaCanonica, null)?.id ?? null;
  const espectador = participante.papel === "espectador";
  const compartilhada = espectador || contrato.visaoCompartilhada;

  const tokens = tokensDoPiso(canonico.tokens, cenaCanonica, piso.id, primeiro);
  const { meus, agir, proprios } = controlesDaVista(canonico, participante, tokens);
  const controla = (id) => meus.has(id);

  const presente = opcoes.levado === true
    || tokens.some((t) => (espectador ? t.tipo === "personagem" : controla(t.id)));
  if (!presente) return normalizarVista(VAZIA);

  const olhos = tokens.filter((t) => !t.abatido && (controla(t.id) || (compartilhada && t.tipo === "personagem")));
  const cena = cenaComNevoa(cenaCanonica, piso, canonico.nevoa, cache);
  const observadorDe = (t) => ({ id: t.id, x: t.x, y: t.y, sentidos: t.sentidos });
  const entrada = {
    cena,
    pisoId: piso.id,
    observadores: olhos.map(observadorDe),
    tokens: tokens.map((t) => ({ id: t.id, x: t.x, y: t.y })),
    memoriaAnterior: normalizarMemoria(contrato.memoriaAnterior),
    visaoDinamica: opcoes.visaoDinamica !== false,
    visaoNoEscuroEmEscuridaoMagica: opcoes.visaoNoEscuroEmEscuridaoMagica === true,
  };
  const vista = calcularVista(entrada, cache?.visao ?? null);
  if (desenho) {
    desenho.luzes = vista.area?.luzes.map((l, i) => ({ ...l, id: "luz-" + i }));
    desenho.visaoNoEscuro = vista.area?.visaoNoEscuro;
    desenho.observadores = olhos.map((t) => t.id);
  }
  const aneisA = vista.area?.poligono ?? [];
  const zona = criarZona(aneisA, vista.memoria);
  if (lembranca) {
    const ehProprio = (t) => espectador || proprios.has(t.id);
    const olhosProprios = olhos.filter(ehProprio);
    lembranca.propria = lembrancaPropria({
      anterior: lembrancaDe(lembranca.anterior), totalAnterior: entrada.memoriaAnterior, entrada, vista, zona, piso,
      presente: espectador || opcoes.levado === true || tokens.some(ehProprio), soProprios: olhosProprios.length === olhos.length,
      olhosProprios: olhosProprios.map(observadorDe),
    }, cache);
  }
  const revelado = vista.revelado ?? [];
  let testeR;
  const emR = () => (testeR === undefined ? (testeR = revelado.length ? criarTesteDeAneis(revelado) : null) : testeR);
  const celula = celulaDe(cena);
  const meio = (t) => meiaPegadaVisivel(t, celula);
  const pegada = (t) => [anelDoRetangulo(t.x - meio(t), t.y - meio(t), t.x + meio(t), t.y + meio(t))];
  const caixaDaPegada = (t) => ({ x0: t.x - meio(t), y0: t.y - meio(t), x1: t.x + meio(t), y1: t.y + meio(t) });

  const visoes = ehObjeto(canonico.visoes) ? canonico.visoes : {};
  const entregues = [];
  for (const t of tokens) {
    const nivel = t.tipo === "personagem" ? "aberta" : NIVEIS_DE_VISAO.includes(visoes[t.id]) ? visoes[t.id] : "oculta";
    let vai;
    if (controla(t.id)) vai = true;
    else if (t.escondido || nivel === "oculta") vai = false;
    else if (compartilhada && t.tipo === "personagem") vai = !!emR() && (emR()(t.x, t.y) || aneisSeTocam(pegada(t), revelado, emR()));
    else vai = zona.retanguloTocaA(caixaDaPegada(t));
    if (!vai) continue;
    const efetivo = agir.has(t.id) ? "aberta" : nivel;
    entregues.push({
      combatenteId: t.id,
      x: t.x,
      y: t.y,
      elevacao: t.elevacao,
      nome: t.nome,
      // O personagem que escondeu a Vida (2026-12-23): a barra só vai a quem é dono ou age por ele, como no banco.
      barra: t.vitaisOcultos && !proprios.has(t.id) && !agir.has(t.id) ? null : barraDe(t, efetivo),
      retrato: t.retrato,
    });
  }

  const elementos = {
    // Onde a grade dos blocos começa (T-32): o jogador tem a concessão do bloco e precisa saber onde desenhar a imagem.
    cabecalho: { ...cabecalhoDa(cena, piso.id), blocos: canonico.blocos },
    paredes: paredesDaVista(piso, zona),
    portas: portasDaVista(piso, zona, opcoes.elementosAnteriores),
    luzes: luzesDaVista(piso, vista.area?.luzes ?? []),
    regioes: regioesDaVista(piso, zona),
    notas: notasDaVista(cena, piso.id, primeiro, zona, participante.conta),
  };
  return normalizarVista({
    area: { poligono: aneisA, memoria: vista.memoria, elementos, regrasDeMovimento: opcoes.regrasDeMovimento },
    tokens: entregues,
    blocos: blocosDaZona(gradeDeBlocos(cena, piso, canonico.blocos), zona),
  });
}

/**
 * O lote do projetor: a vista de cada participante no mesmo piso, com um cache só. `memorias` é `{ [conta]: memória }`
 * e `anteriores` `{ [conta]: elementos }`. A vista que não vale sai null, e só ela (seção 4.9: erro num participante
 * não grava nada para ele). Com `proprias` (`{ [conta]: { memoria, portas } }`, o que cada um lembra pelos próprios olhos), cada
 * resultado com área traz também a `propria` de agora.
 */
export function projetarLote(canonico, participantes, opcoes = {}, { memorias = {}, anteriores = {}, proprias = null, cache = criarCacheDaProjecao() } = {}) {
  const out = [];
  for (const p of Array.isArray(participantes) ? participantes : []) {
    const conta = idOuNull(p?.conta);
    const lembranca = proprias && conta ? { anterior: proprias[conta] ?? null, propria: null } : null;
    let vista = null;
    try {
      vista = projetar(canonico, p, {
        ...opcoes,
        memoriaAnterior: conta ? memorias[conta] ?? null : null,
        elementosAnteriores: conta ? anteriores[conta] ?? null : null,
      }, cache, null, lembranca);
    } catch {
      vista = null;
    }
    out.push({ conta, vista, ...(vista?.area && lembranca?.propria ? { propria: lembranca.propria } : {}) });
  }
  return out;
}

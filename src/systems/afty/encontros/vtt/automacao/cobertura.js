/* VTT dos Encontros, AUTOMAÇÃO: Cobertura, Camuflagem e Flanco (seção 2.9). Tarefa T-41, 2026-12-20.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4 (C-19), DR-06, DR-07, DR-11 e DR-17. Livro 2.5.2, p.294 e p.295.

   Registra um item do catálogo (./catalogo.js): `cobertura`. Ele SÓ SUGERE: nunca bloqueia e nunca mexe em nada, então a
   lista `operacoes` do passo sai sempre vazia. A C-19 não tem campo de posição, então a sugestão sai pelo `posicao` de
   `passoDaCobertura` (o mesmo padrão do `distanciaM` de `passoDoAlcance`), na forma que `./ataque.js` já lê de
   `contexto.posicao`: `{ cobertura, camuflagem, flanqueado, ajusteDefesa }`. A mesa confirma, e quem aplica é a tela.

   NENHUM NÚMERO DE REGRA MORA AQUI. O +2 e o +4 de cobertura, os 20% e 50% de falha e o -2 do flanco são os de
   `ficha/ficha-ataque.js` (`COBERTURA`, `PERCENTUAL_DE_CAMUFLAGEM`, `FLANCO`), que `resolveAtaque` aplica. Este módulo só
   decide QUAL nível a geometria do mapa sugere e entrega o número para a tela mostrar.

   O CONTEXTO, o mesmo de ./alcance.js:
     cena, pisoId, tokens, diagonal, cacheDeVisao, atacante { id, espaco }, alvo { id }, ponto { x, y, elevacao }
   mais `alcancesCorpoM` ({ [id]: metros }, a forma do movimento de T-14) para o Flanco. O `ponto` é a origem de um uso em
   ÁREA: ele faz o papel do atacante, e a Camuflagem e o Flanco (que são da jogada de ataque) não se aplicam.

   COBERTURA (DR-06, p.294). Cobertura é fração do corpo coberta, vista do lado do atacante. O mapa é plano, então o corpo
   são os QUATRO CANTOS da pegada do alvo, e a fração é quantas das quatro linhas, saindo de um ponto do atacante, ficam
   bloqueadas. O atacante escolhe o ponto mais favorável (os quatro cantos e o centro da pegada dele). Duas linhas bloqueadas
   são "pelo menos metade" (Meia), três são "pelo menos três quartos" (3/4) e quatro são Total. Uma linha só não chega a
   metade e não dá nada. Como a linha parte do atacante e vai ao alvo, a cobertura só vale do lado oposto (o atacante do
   mesmo lado da parede não a vê).
     - Decisão do autor (2026-12-21): o obstáculo só concede cobertura ao alvo quando está MAIS PERTO DO ALVO que do
       atacante. O ponto em que a linha cruza a parede (ou o centro da criatura no caminho) é medido até a pegada de cada
       um, e o empate não cobre. A parede curta colada no atacante, que ele contorna com um passo, não cobre o alvo.
     - O que bloqueia por completo (Parede, Objeto Alto, porta fechada ou trancada) dá os três níveis, e o Total.
     - O que cobre só parte do corpo (Objeto: mesa, caixote, muro baixo) e outra criatura dão no máximo Meia, "como o Livro
       diz". A criatura abatida não conta, e a elevação conta: ela só cobre se estiver na altura da linha.
     - Janela e Invisível não dão cobertura. Terreno dá camuflagem, não cobertura (ver abaixo).
     - Cobertura não acumula (p.294): vale o maior nível entre todas as fontes.
     - Elevação não passa por cima de parede (decisão do autor em 2026-12-20, T-38).
   A tabela por tipo é `COBERTURA_POR_TIPO`, em um lugar só, e ela e as frações de `LINHAS_PARA_NIVEL` são a referência atual
   (autor, 2026-12-21: preservar).
   A Linha de Visão de ./alcance.js segue as regras dela (autor, 2026-12-21): quem vê parte do alvo fica no máximo em 3/4, mas
   a falta de linha de visão NÃO sobe a cobertura para Total. Ela é o aviso Sem Linha de Visão, do item vizinho.
   COBERTURA TOTAL EM ÁREA fica MANUAL (DR-17, autor 2026-12-08): a estrutura perde Vida antes e o Mestre resolve à mão.

   CAMUFLAGEM (DR-11, p.294 e p.295). Cada fonte contribui uma vez para a Chance de Falha:
     - a luz no centro do alvo (`nivelParaObservador` da visão do mapa): Escuridão Leve dá Camuflagem Leve e Escuridão Total
       dá Total, com a Visão no Escuro do atacante descendo um nível e a Percepção às Cegas percebendo tudo no alcance;
     - Terreno (mata alta, folhagem) na linha entre os dois centros: um cruzamento é Leve, dois ou mais são Total.
     - a que a própria ficha do alvo concede (Aura Embaçada, p.175), que chega pronta em `contexto.alvo.camuflagemPropria`
       ("leve" ou "total"). Quem lê a ficha é a ponte (./ataque-no-mapa.js), e este módulo só compara.
   O nível descreve a maior fonte. A chance soma origens distintas, limitada a 75% (1 a 3 no d4).

   FLANCO (DR-07, p.295). "Uma criatura que possua dois inimigos atacando corpo a corpo de direções opostas está
   flanqueada." Decisão do autor (2026-12-21): o flanco beneficia SÓ o atacante corpo a corpo que participa dele. O alvo fica
   flanqueado para o atacante da vez quando ele mesmo está engajado e outro inimigo engajado está na direção oposta, e o uso
   é corpo a corpo (`contexto.uso.ataque.categoria`). Ataque a distância, ataque amaldiçoado e quem não está no par não
   recebem o -2. Categoria desconhecida com o par formado sai nula (não mediu).
   Entram os inimigos do alvo (jogador e aliado contra inimigo, como no Ataque de Oportunidade), de pé, que não são
   marcador, e ENGAJADOS (dentro do alcance corpo a corpo deles, DR-08). Direções opostas: a linha entre os centros dos dois
   entra por um lado da pegada do alvo e sai pelo lado oposto (ou por cantos opostos). Alcance desconhecido tira o token da
   conta: nulo nunca vira zero.

   NULO NUNCA VIRA ZERO. Token fora do mapa ou em outro piso, grade sem calibração ou hexagonal, motor do alvo desconhecido:
   o item pede Manual (`faltaDado`), sem sugerir o que não mediu. O que só um dos três não consegue medir (o lado da mesa de
   quem flanqueia, a luz) sai nulo naquele campo e não derruba o resto. */

import { registrarItem, prepararPasso } from "./registro.js";
import { distanciaEntreTokens, temLinhaDeVisao } from "./alcance.js";
import { bloqueioDaParede, bloqueioDaPorta } from "../contrato-cena.js";
import { segmentosCruzam } from "../paredes.js";
import {
  criarIndice, luzesDoPiso, nivelParaObservador, pisoDe, poligonoDeVisao, pxPorMetroDa, caixaDoPiso,
  NIVEL_DE_LUZ,
} from "../visao-worker.js";
import { AVISOS_GABARITO } from "../ferramentas/gabaritos.js";
import { celulaDe } from "../telas/geometria.js";
import { COBERTURA, PERCENTUAL_DE_CAMUFLAGEM, FLANCO } from "../../../ficha/ficha-ataque.js";

/* ============================================================ */
/* TEXTOS E TABELAS                                              */
/* ============================================================ */

export const AVISOS_DE_COBERTURA = Object.freeze({
  MEIA: "Meia Cobertura",
  TRES_QUARTOS: "Cobertura 3/4",
  TOTAL: "Cobertura Total",
  CAMUFLAGEM_LEVE: "Camuflagem Leve",
  CAMUFLAGEM_TOTAL: "Camuflagem Total",
  FLANQUEADO: "Flanqueado",
  TOTAL_EM_AREA: "Cobertura Total em Área, Resolver à Mão",
});

/** Os níveis de cobertura, do menor para o maior. As chaves são as de `COBERTURA` (e `total`, que impede o ataque). */
export const NIVEIS_DE_COBERTURA = Object.freeze([null, "meia", "tres_quartos", "total"]);
/** Quantas das quatro linhas bloqueadas dão cada nível (metade, três quartos e tudo). */
export const LINHAS_PARA_NIVEL = Object.freeze({ meia: 2, tres_quartos: 3, total: 4 });
export const NIVEIS_DE_CAMUFLAGEM = Object.freeze([null, "leve", "total"]);

export const CLASSE = Object.freeze({ CHEIA: "cheia", BAIXA: "baixa", FOLHAGEM: "folhagem" });

/**
 * O que cada tipo de parede (C-02) faz com a cobertura e a camuflagem. CHEIA bloqueia o corpo todo, BAIXA cobre só parte
 * (no máximo Meia), FOLHAGEM só dá camuflagem, e null não faz nada. A parede com `bloqueia.visao` "sim" é sempre CHEIA, e a
 * "limitada" é sempre FOLHAGEM, porque o que a parede bloqueia de fato manda mais que o nome do tipo. A porta fechada ou
 * trancada é CHEIA, e a aberta não faz nada.
 */
export const COBERTURA_POR_TIPO = Object.freeze({
  parede: CLASSE.CHEIA,
  objetoAlto: CLASSE.CHEIA,
  objeto: CLASSE.BAIXA,
  janela: null,
  invisivel: null,
  terreno: CLASSE.FOLHAGEM,
});

/** Folga de ponto flutuante nos testes de lado do pé da pegada. */
const EPS = 1e-6;
/** Quanto os cantos encolhem para dentro, em px: encostar numa parede pelo outro lado não é ser coberto por ela. */
const RECUO_PX = 1;
const EPS_M = 0.005;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const ladoDe = (t) => (Number.isInteger(t.lado) && t.lado >= 1 ? t.lado : 1);
const tokenValido = (t) => ehObjeto(t) && ehNumero(t.x) && ehNumero(t.y);
const elevacaoDe = (t) => (ehNumero(t?.elevacao) ? t.elevacao : 0);

/* ============================================================ */
/* GEOMETRIA                                                     */
/* ============================================================ */

/** A pegada quadrada do token, com o recuo para dentro. */
function pegadaDe(token, celula, recuo = RECUO_PX) {
  const meio = (ladoDe(token) * celula) / 2;
  const r = Math.min(recuo, meio * 0.1);
  return { x0: token.x - meio + r, y0: token.y - meio + r, x1: token.x + meio - r, y1: token.y + meio - r };
}

const cantosDe = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];

/** O trecho do segmento p a q (parâmetros de 0 a 1) que fica dentro do retângulo, ou null (Liang e Barsky). */
function recortar(p, q, r) {
  let t0 = 0;
  let t1 = 1;
  const dx = q[0] - p[0];
  const dy = q[1] - p[1];
  for (const [pp, qq] of [[-dx, p[0] - r.x0], [dx, r.x1 - p[0]], [-dy, p[1] - r.y0], [dy, r.y1 - p[1]]]) {
    if (Math.abs(pp) < EPS) {
      if (qq < 0) return null;
    } else {
      const t = qq / pp;
      if (pp < 0) {
        if (t > t1) return null;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }
  return { t0, t1 };
}

/** A classe de uma parede do piso. Ver `COBERTURA_POR_TIPO`. */
function classeDaParede(parede) {
  const b = bloqueioDaParede(parede);
  if (b.visao === "sim") return CLASSE.CHEIA;
  if (b.visao === "limitada") return CLASSE.FOLHAGEM;
  // O resto só cobre se for o Objeto (mesa, caixote) e ainda barrar o movimento. Parede com a visão liberada pelo Mestre
  // não cobre, como a Janela.
  return COBERTURA_POR_TIPO[parede?.tipo] === CLASSE.BAIXA && b.movimento ? CLASSE.BAIXA : null;
}

/** Os segmentos do piso que importam, cada um com a classe. A porta secreta é parede em qualquer estado, como na visão do mapa e em ./alcance.js. */
function segmentosDoPiso(piso) {
  const out = [];
  for (const p of piso?.paredes ?? []) {
    const classe = classeDaParede(p);
    if (classe && Array.isArray(p.a) && Array.isArray(p.b)) out.push({ a: p.a, b: p.b, classe });
  }
  for (const p of piso?.portas ?? []) {
    if (bloqueioDaPorta(p, { paraJogador: true }).visao === "sim" && Array.isArray(p.a) && Array.isArray(p.b)) {
      out.push({ a: p.a, b: p.b, classe: CLASSE.CHEIA });
    }
  }
  return out;
}

/** O ponto em que a linha p a q cruza o segmento. Colinear: a ponta do segmento mais perto de p (a leitura que não cobre). */
function pontoDoCruzamento(p, q, s) {
  const rx = q[0] - p[0];
  const ry = q[1] - p[1];
  const sx = s.b[0] - s.a[0];
  const sy = s.b[1] - s.a[1];
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < EPS) {
    const d = (pt) => (pt[0] - p[0]) ** 2 + (pt[1] - p[1]) ** 2;
    return d(s.a) <= d(s.b) ? s.a : s.b;
  }
  const t = Math.max(0, Math.min(1, ((s.a[0] - p[0]) * sy - (s.a[1] - p[1]) * sx) / den));
  return [p[0] + rx * t, p[1] + ry * t];
}

/** A distância do ponto ao retângulo (zero dentro dele). */
const distanciaAoRetangulo = (pt, r) => Math.hypot(Math.max(r.x0 - pt[0], 0, pt[0] - r.x1), Math.max(r.y0 - pt[1], 0, pt[1] - r.y1));

/**
 * O teste da decisão do autor (2026-12-21): o obstáculo naquele ponto está mais perto do alvo que do atacante? As pegadas
 * são as inteiras, sem recuo. O empate não cobre.
 */
export function maisPertoDoAlvo(ponto, atacante, alvo, celula) {
  const dAlvo = distanciaAoRetangulo(ponto, pegadaDe(alvo, celula, 0));
  const dAtacante = distanciaAoRetangulo(ponto, pegadaDe(atacante, celula, 0));
  return dAlvo < dAtacante - EPS * Math.max(1, celula);
}

/** A pior classe entre os segmentos que a linha cruza do lado do alvo: CHEIA, BAIXA ou null. FOLHAGEM não é cobertura. */
function bloqueioDaLinha(p, q, segmentos, perto = () => true) {
  let achou = null;
  for (const s of segmentos) {
    if (s.classe === CLASSE.FOLHAGEM || !segmentosCruzam({ a: p, b: q }, s) || !perto(pontoDoCruzamento(p, q, s))) continue;
    if (s.classe === CLASSE.CHEIA) return CLASSE.CHEIA;
    achou = CLASSE.BAIXA;
  }
  return achou;
}

/** Quantas vezes o segmento centro a centro cruza folhagem (Terreno). */
function cruzamentosDeFolhagem(p, q, segmentos) {
  let n = 0;
  for (const s of segmentos) if (s.classe === CLASSE.FOLHAGEM && segmentosCruzam({ a: p, b: q }, s)) n++;
  return n;
}

/* ============================================================ */
/* COBERTURA                                                     */
/* ============================================================ */

/**
 * A cobertura que a geometria sugere. `atacante` e `alvo` são tokens (`{ x, y, lado, elevacao }`), `segmentos` os de
 * `segmentosDoPiso` e `criaturas` os outros tokens do piso. Volta
 * `{ nivel, linhasBloqueadas, porCriatura }`: `nivel` é null, "meia", "tres_quartos" ou "total", e `porCriatura` diz se
 * uma criatura no caminho foi o que decidiu.
 */
export function coberturaPorGeometria({ atacante, alvo, segmentos = [], criaturas = [], celula, metrosPorCelula = 1.5 }) {
  const destinos = cantosDe(pegadaDe(alvo, celula));
  const pegadaAtacante = pegadaDe(atacante, celula);
  const origens = [...cantosDe(pegadaAtacante), [atacante.x, atacante.y]];
  // Decisão do autor (2026-12-21): só o obstáculo mais perto do alvo que do atacante cobre. A criatura é medida pelo centro.
  const perto = (ponto) => maisPertoDoAlvo(ponto, atacante, alvo, celula);
  const obstaculos = criaturas.filter((c) => perto([c.x, c.y])).map((c) => ({ c, caixa: pegadaDe(c, celula) }));

  const altura = (p, q, c) => {
    // A linha vai da elevação do atacante à do alvo, e a criatura cobre se estiver na altura em que a linha passa por ela.
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const tam = dx * dx + dy * dy;
    const t = tam > 0 ? Math.max(0, Math.min(1, ((c.x - p[0]) * dx + (c.y - p[1]) * dy) / tam)) : 0;
    const na = elevacaoDe(atacante) + (elevacaoDe(alvo) - elevacaoDe(atacante)) * t;
    return Math.abs(elevacaoDe(c) - na) <= ladoDe(c) * metrosPorCelula + EPS;
  };

  let melhor = null;
  for (const o of origens) {
    let cheias = 0;
    let quaisquer = 0;
    let porCriatura = false;
    for (const d of destinos) {
      const b = bloqueioDaLinha(o, d, segmentos, perto);
      if (b === CLASSE.CHEIA) { cheias++; quaisquer++; continue; }
      const criatura = obstaculos.some(({ c, caixa }) => recortar(o, d, caixa) && altura(o, d, c));
      if (b === CLASSE.BAIXA || criatura) { quaisquer++; porCriatura = b !== CLASSE.BAIXA; }
    }
    const daCheia = cheias >= LINHAS_PARA_NIVEL.total ? 3 : cheias >= LINHAS_PARA_NIVEL.tres_quartos ? 2 : cheias >= LINHAS_PARA_NIVEL.meia ? 1 : 0;
    const dasBaixas = quaisquer >= LINHAS_PARA_NIVEL.meia ? 1 : 0;
    const nivel = Math.max(daCheia, dasBaixas);
    const item = { nivel, linhasBloqueadas: quaisquer, porCriatura: nivel > 0 && daCheia < dasBaixas && porCriatura };
    // O atacante fica com o ponto mais favorável: o menor nível, e no empate o de menos linhas bloqueadas.
    if (!melhor || nivel < melhor.nivel || (nivel === melhor.nivel && quaisquer < melhor.linhasBloqueadas)) melhor = item;
  }
  return { nivel: NIVEIS_DE_COBERTURA[melhor.nivel], linhasBloqueadas: melhor.linhasBloqueadas, porCriatura: melhor.porCriatura };
}

/* ============================================================ */
/* CAMUFLAGEM                                                    */
/* ============================================================ */

const NIVEL_DE_CAMUFLAGEM_DA_LUZ = Object.freeze({
  [NIVEL_DE_LUZ.ILUMINADO]: null, [NIVEL_DE_LUZ.LEVE]: "leve", [NIVEL_DE_LUZ.TOTAL]: "total",
});

/**
 * A luz no centro do alvo, para o atacante como observador (DR-11): Visão no Escuro desce um nível dentro do alcance e
 * Percepção às Cegas percebe tudo. Volta "iluminado", "leve" ou "total", ou null quando a cena não dá para medir.
 */
export function luzNoAlvo({ cena, piso, tokens = [], atacante, alvo, sentidos = null, cache = null }) {
  const pxPorMetro = pxPorMetroDa(cena);
  if (!piso || !(pxPorMetro > 0)) return null;
  const celula = celulaDe(cena);
  // A borda do mundo cobre o piso e as duas pegadas, como em ./alcance.js.
  let { x0, y0, x1, y1 } = caixaDoPiso(cena, piso) ?? { x0: atacante.x, y0: atacante.y, x1: atacante.x, y1: atacante.y };
  for (const t of [atacante, alvo]) {
    const meio = (ladoDe(t) * celula) / 2;
    x0 = Math.min(x0, t.x - meio); y0 = Math.min(y0, t.y - meio);
    x1 = Math.max(x1, t.x + meio); y1 = Math.max(y1, t.y + meio);
  }
  const caixa = { x0, y0, x1, y1 };
  const borda = cache?.caixa(cena, piso);
  const cabe = borda && [atacante, alvo].every((t) => t.x >= borda.x0 && t.x <= borda.x1 && t.y >= borda.y0 && t.y <= borda.y1);
  const indices = cabe
    ? cache.indices(cena, piso, borda)
    : { visao: criarIndice(piso, caixa, "visao"), luz: criarIndice(piso, caixa, "luz"), luzes: null };
  const luzes = luzesDoPiso(piso, { tokens, indiceDeLuz: indices.luz, pxPorMetro, memo: indices.luzes, contagem: cabe ? cache.contagem : null });
  const poligono = poligonoDeVisao(indices.visao, [atacante.x, atacante.y]);
  return nivelParaObservador({
    cena, piso, ponto: [alvo.x, alvo.y], luzes, pxPorMetro, poligono,
    observador: { x: atacante.x, y: atacante.y, sentidos: ehObjeto(sentidos) ? sentidos : {} },
  });
}

/** A camuflagem que o Terreno entre os dois centros dá: um cruzamento é Leve, dois ou mais são Total. */
export function camuflagemDoTerreno(atacante, alvo, segmentos) {
  const n = cruzamentosDeFolhagem([atacante.x, atacante.y], [alvo.x, alvo.y], segmentos);
  return n >= 2 ? "total" : n === 1 ? "leve" : null;
}

const maiorCamuflagem = (a, b) => (NIVEIS_DE_CAMUFLAGEM.indexOf(a) >= NIVEIS_DE_CAMUFLAGEM.indexOf(b) ? a : b);

/* ============================================================ */
/* FLANCO                                                        */
/* ============================================================ */

/** Inimigos do alvo, como no movimento (T-14): jogador e aliado contra inimigo. */
export function saoInimigos(a, b) {
  const doGrupo = (lado) => lado === "jogador" || lado === "aliado";
  return (a === "inimigo" && doGrupo(b)) || (b === "inimigo" && doGrupo(a));
}

/** Os lados da pegada em que o ponto está. */
function ladosDoPonto(p, r, tol) {
  const lados = new Set();
  if (Math.abs(p[0] - r.x0) <= tol) lados.add("e");
  if (Math.abs(p[0] - r.x1) <= tol) lados.add("d");
  if (Math.abs(p[1] - r.y0) <= tol) lados.add("c");
  if (Math.abs(p[1] - r.y1) <= tol) lados.add("b");
  return lados;
}

const OPOSTO = Object.freeze({ e: "d", d: "e", c: "b", b: "c" });

/**
 * A linha entre os centros dos dois cruza lados (ou cantos) opostos da pegada do alvo? Os dois ficam fora da pegada, um
 * de cada lado, e a linha entra por um lado e sai pelo oposto.
 */
export function direcoesOpostas(a, b, alvo, celula) {
  const r = pegadaDe(alvo, celula, 0);
  const p = [a.x, a.y];
  const q = [b.x, b.y];
  const corte = recortar(p, q, r);
  if (!corte || !(corte.t0 > EPS) || !(corte.t1 < 1 - EPS)) return false;
  const na = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const tol = EPS * Math.max(1, celula);
  const entrada = ladosDoPonto(na(corte.t0), r, tol);
  const saida = ladosDoPonto(na(corte.t1), r, tol);
  return [...entrada].some((l) => saida.has(OPOSTO[l]));
}

/**
 * O alvo está flanqueado? `{ flanqueado, flanqueadores }`, ou `{ flanqueado: null }` sem o lado da mesa do alvo. Entram os
 * inimigos de pé e engajados: dentro do alcance corpo a corpo deles (`alcancesCorpoM[id]`, senão `token.alcanceCorpoM`).
 * Com `atacanteId` (decisão do autor, 2026-12-21), só vale o par em que o atacante está: quem não participa não flanqueia.
 */
export function estaFlanqueado({ alvo, tokens = [], celula, grade, diagonal, alcancesCorpoM = null, atacanteId = undefined }) {
  if (!alvo?.ladoDaMesa) return { flanqueado: null, flanqueadores: [] };
  const alcances = ehObjeto(alcancesCorpoM) ? alcancesCorpoM : {};
  const engajados = [];
  for (const t of tokens) {
    if (!tokenValido(t) || t.id === alvo.id || t.abatido || t.marcador || !saoInimigos(t.ladoDaMesa, alvo.ladoDaMesa)) continue;
    const alcance = Object.hasOwn(alcances, t.id) ? alcances[t.id] : t.alcanceCorpoM;
    // Alcance que falta não vira zero: o token sai da conta.
    if (!ehNumero(alcance) || !(alcance > 0)) continue;
    const d = distanciaEntreTokens({ atacante: t, alvo, grade, diagonal });
    if (d.faltaDado || d.distanciaM > alcance + EPS_M) continue;
    engajados.push(t);
  }
  const participa = (t) => atacanteId === undefined || t.id === atacanteId;
  for (let i = 0; i < engajados.length; i++) {
    for (let j = i + 1; j < engajados.length; j++) {
      if (!participa(engajados[i]) && !participa(engajados[j])) continue;
      if (direcoesOpostas(engajados[i], engajados[j], alvo, celula)) {
        return { flanqueado: true, flanqueadores: [engajados[i].id, engajados[j].id] };
      }
    }
  }
  return { flanqueado: false, flanqueadores: [] };
}

/* ============================================================ */
/* A SUGESTÃO                                                    */
/* ============================================================ */

function tokensDoPasso(contexto, entrada) {
  const lista = Array.isArray(contexto?.tokens) ? contexto.tokens : [];
  const piso = pisoDe(contexto?.cena, contexto?.pisoId ?? null)?.id ?? null;
  const achar = (id) => (typeof id === "string"
    ? lista.find((t) => t?.id === id && (t.piso == null || t.piso === piso) && (t.cenaId == null || t.cenaId === contexto.cena?.id)) ?? null
    : null);
  const p = contexto?.ponto;
  const emArea = ehObjeto(p) && ehNumero(p.x) && ehNumero(p.y);
  return {
    emArea,
    atacante: emArea ? { id: null, x: p.x, y: p.y, elevacao: p.elevacao, lado: 1 } : achar(contexto?.atacante?.id),
    alvo: achar(contexto?.alvo?.id ?? (Array.isArray(entrada?.alvos) ? entrada.alvos[0] : null)),
  };
}

/** A categoria do ataque do uso ("corpo", "distancia", "amaldicoado") ou null. O arremesso é a distância, como na Ficha. */
export function categoriaDoUso(contexto) {
  const c = contexto?.uso?.ataque?.categoria ?? contexto?.categoria ?? null;
  return c === "arremesso" ? "distancia" : typeof c === "string" ? c : null;
}

const textoDe = (nivel, camuflagem, flanqueado) => [
  nivel === "meia" ? AVISOS_DE_COBERTURA.MEIA : null,
  nivel === "tres_quartos" ? AVISOS_DE_COBERTURA.TRES_QUARTOS : null,
  nivel === "total" ? AVISOS_DE_COBERTURA.TOTAL : null,
  camuflagem === "leve" ? AVISOS_DE_COBERTURA.CAMUFLAGEM_LEVE : null,
  camuflagem === "total" ? AVISOS_DE_COBERTURA.CAMUFLAGEM_TOTAL : null,
  flanqueado === true ? AVISOS_DE_COBERTURA.FLANQUEADO : null,
].filter(Boolean);

/**
 * A posição que a geometria sugere para o ataque (ou o efeito) do atacante contra o alvo. Volta `{ posicao, avisos }` ou
 * `{ faltaDado }` (true, ou o texto do aviso).
 *
 * `posicao` tem a forma que `./ataque.js` lê: `cobertura` (null, "meia", "tres_quartos" ou "total"), `camuflagem` (null,
 * "leve" ou "total"), `flanqueado` (true, false, ou null quando não deu para medir) e `ajusteDefesa` (0, é da mesa). Os
 * números vêm de `ficha-ataque.js`: `bonusDefesa` e `bonusReflexos` são o da cobertura, `d10Falha` é até onde o d10 da
 * camuflagem faz o ataque errar e `penalidadeFlanco` é o do flanco. `motivos` diz de onde veio cada um.
 */
export function sugerirPosicao(contexto, entrada = null) {
  const { emArea, atacante, alvo } = tokensDoPasso(contexto, entrada);
  const piso = pisoDe(contexto?.cena, contexto?.pisoId ?? null);
  if (!piso || !tokenValido(atacante) || !tokenValido(alvo)) return { faltaDado: true };
  const grade = contexto.cena?.grade;
  if (!(grade?.celulaPx > 0)) return { faltaDado: AVISOS_GABARITO.SEM_CALIBRACAO };
  if (!["quadrada", "livre"].includes(grade.tipo ?? "quadrada")) return { faltaDado: true };
  const celula = celulaDe(contexto.cena);
  const mpc = grade.metrosPorCelula > 0 ? grade.metrosPorCelula : 1.5;
  const tokens = Array.isArray(contexto.tokens) ? contexto.tokens : [];
  const segmentos = segmentosDoPiso(piso);
  const motivos = { cobertura: null, camuflagem: null };

  if (atacante.id != null && atacante.id === alvo.id) {
    return { posicao: posicaoDe({ cobertura: null, camuflagem: null, flanqueado: false, motivos }), avisos: [] };
  }

  // A cobertura. Os outros tokens do piso (menos os dois, os abatidos e os marcadores) podem estar no caminho.
  const criaturas = tokens.filter((t) => tokenValido(t) && t.id !== atacante.id && t.id !== alvo.id && !t.abatido && !t.marcador);
  const geo = coberturaPorGeometria({ atacante, alvo, segmentos, criaturas, celula, metrosPorCelula: mpc });
  let cobertura = geo.nivel;
  // Quem vê parte do alvo alcança o alvo: a cobertura fica no máximo em 3/4. O contrário não vale (autor, 2026-12-21): a
  // linha de visão segue as regras dela, e sem ela o aviso é Sem Linha de Visão, do item vizinho, não a Cobertura Total.
  const ldv = temLinhaDeVisao({ cena: contexto.cena, pisoId: contexto.pisoId ?? null, atacante, alvo, cache: contexto.cacheDeVisao ?? null });
  if (ldv.ve === true && cobertura === "total") cobertura = "tres_quartos";
  if (cobertura) motivos.cobertura = geo.porCriatura ? "criatura" : "obstaculo";
  if (emArea && cobertura === "total") return { faltaDado: AVISOS_DE_COBERTURA.TOTAL_EM_AREA };

  let camuflagem = null;
  const fontesFalha = {};
  let flanqueado = false;
  let podeFurtividade = false;
  if (!emArea) {
    // A camuflagem é da jogada de ataque: a luz no alvo, o Terreno entre os dois centros e a da ficha do alvo, uma vez por origem.
    const luz = luzNoAlvo({
      cena: contexto.cena, piso, tokens, atacante, alvo, sentidos: contexto.atacante?.espaco?.sentidosM ?? null, cache: contexto.cacheDeVisao ?? null,
    });
    const fontes = [
      ["ficha", NIVEIS_DE_CAMUFLAGEM.includes(contexto.alvo?.camuflagemPropria) ? contexto.alvo.camuflagemPropria : null],
      ["luz", luz ? NIVEL_DE_CAMUFLAGEM_DA_LUZ[luz] ?? null : null],
      ["terreno", camuflagemDoTerreno(atacante, alvo, segmentos)],
    ];
    for (const [motivo, nivel] of fontes) {
      if (nivel) fontesFalha[motivo] = PERCENTUAL_DE_CAMUFLAGEM[nivel] * 10;
      if (nivel && NIVEIS_DE_CAMUFLAGEM.indexOf(nivel) >= NIVEIS_DE_CAMUFLAGEM.indexOf(camuflagem)) {
        camuflagem = maiorCamuflagem(nivel, camuflagem);
        motivos.camuflagem = motivo;
      }
    }
    const d = contexto.alvo?.derivado;
    if (d?.habilidades?.efetivas?.includes("res_ponto_cego") && !d.habilidades.inacessiveis?.includes("res_ponto_cego")) {
      const ocupa = (t) => tokenValido(t) && t.id !== alvo.id && !t.marcador && saoInimigos(t.ladoDaMesa, alvo.ladoDaMesa)
        && (t.elevacao ?? 0) === (alvo.elevacao ?? 0)
        && Math.max(Math.abs(t.x - alvo.x), Math.abs(t.y - alvo.y)) < (ladoDe(t) + ladoDe(alvo)) * celula / 2;
      if (tokens.some(ocupa)) fontesFalha.pontoCego = 20;
      podeFurtividade = ocupa(atacante) && (d.habilidades.nivelPorHabilidade?.res_ponto_cego ?? d.habilidades.niveisPorEspec?.restringido ?? 0) >= 10;
      if (podeFurtividade && contexto.alvo.furtividadeSuperior) fontesFalha.pontoCego = 40;
    }
    // O flanco só beneficia o atacante corpo a corpo que participa dele (autor, 2026-12-21).
    const par = estaFlanqueado({
      alvo, tokens, celula, grade, diagonal: contexto.diagonal, alcancesCorpoM: contexto.alcancesCorpoM, atacanteId: atacante.id,
    }).flanqueado;
    const categoria = categoriaDoUso(contexto);
    flanqueado = par !== true ? par : categoria === "corpo" ? true : categoria == null ? null : false;
  }
  const posicao = posicaoDe({ cobertura, camuflagem, flanqueado, motivos, fontesFalha });
  if (podeFurtividade) posicao.podeFurtividade = true;
  return { posicao, avisos: textoDe(cobertura, camuflagem, flanqueado) };
}

export function chanceDeFalha(fontes) {
  return Math.min(75, Object.values(fontes).reduce((s, n) => s + n, 0));
}

function posicaoDe({ cobertura, camuflagem, flanqueado, motivos, fontesFalha = {} }) {
  const chance = chanceDeFalha(fontesFalha);
  return {
    cobertura,
    camuflagem,
    flanqueado,
    ajusteDefesa: 0,
    bonusDefesa: cobertura && cobertura !== "total" ? COBERTURA[cobertura] : 0,
    bonusReflexos: cobertura && cobertura !== "total" ? COBERTURA[cobertura] : 0,
    fontesFalha, chanceFalha: chance, d10Falha: chance === 75 ? null : chance / 10,
    penalidadeFlanco: flanqueado === true ? FLANCO : 0,
    motivos,
  };
}

/* ============================================================ */
/* O ITEM DO CATÁLOGO                                            */
/* ============================================================ */

const RESULTADO_VAZIO = Object.freeze({ dados: [], critico: false, raioNegro: false, tipo: null, rdAplicada: null, operacoes: [] });
/* A posição calculada no `calcular` fica presa ao contexto, para o passo devolvê-la sem refazer a geometria. */
const GUARDADAS = new WeakMap();

registrarItem("cobertura", {
  calcular({ entrada, contexto }) {
    const r = sugerirPosicao(contexto, entrada);
    if (r.faltaDado) return { faltaDado: r.faltaDado, avisos: [], resultado: { ...RESULTADO_VAZIO } };
    if (ehObjeto(contexto)) GUARDADAS.set(contexto, r.posicao);
    return { avisos: r.avisos, resultado: { ...RESULTADO_VAZIO } };
  },
});

/**
 * O passo do item Cobertura, Camuflagem e Flanco, um por alvo. Além do passo, `posicao` (a forma de `sugerirPosicao`) para
 * a tela entregar ao `contexto.posicao` de `./ataque.js`, ou null quando o item está Desligado ou pediu Manual.
 */
export function passoDaCobertura({ contexto = null, usoId = null, ...resto } = {}) {
  const alvoId = contexto?.alvo?.id;
  const passo = prepararPasso({
    ...resto,
    chave: "cobertura",
    combatenteId: contexto?.atacante?.id ?? null,
    entrada: { usoId, alvos: typeof alvoId === "string" ? [alvoId] : [], rolagem: null },
    contexto,
  });
  if (!passo) return null;
  return { ...passo, posicao: passo.acao !== "nada" && ehObjeto(contexto) ? GUARDADAS.get(contexto) ?? null : null };
}

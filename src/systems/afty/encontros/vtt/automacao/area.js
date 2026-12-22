/* VTT dos Encontros, AUTOMAÇÃO: Área em Vários Alvos e Alvos pelo Mapa (seção 2.9). Tarefa T-39, 2026-12-15.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9, 3.3 e 4.4 (C-19), DR-02 a DR-05 e DR-10.

   Registra dois itens do catálogo (./catalogo.js): areaEmVariosAlvos e alvosPeloMapa. Nenhum número de regra mora
   aqui: as células do gabarito vêm de `celulasDoGabarito` (ferramentas/gabaritos.js, folha da T-15) e este módulo só
   diz QUAIS tokens ficam dentro delas. Os dois itens escolhem alvos e nunca mexem em Vida, condição ou PE, então a
   lista `operacoes` do passo sai sempre vazia: quem aplica o efeito nos alvos é a barra de grupo (`acoes.emGrupo`).

   O QUE A TELA FAZ COM O RESULTADO. O gabarito fixado chega em `contexto.aoMarcarArea(resumo)` (ferramentas/area.js,
   T-15). A tela chama `passoDaArea` com o resumo e os tokens do mapa, e o `acao` do passo manda:
     "aplicar"  Automático: `selecionar(ids)` direto, a barra de grupo já abre com os alvos.
     "previa"   Sugerir: a lista com os alvos marcados e os avisos, e Aplicar chama `selecionar(ids)`.
     "nada"     Desligado: o gabarito fica no mapa e a escolha dos alvos é à mão.
   `ids` é o `entrada.alvos` do passo, na ordem em que os tokens chegaram (a ordem da iniciativa, `tokensDoMapa`).

   A PEGADA. O token ocupa `lado` por `lado` quadrados (DR-10) em volta do centro `x, y` (px da cena, como
   `tokensDoMapa` entrega). Ele está na área se QUALQUER quadrado que ocupa tem o centro dentro da forma (o mesmo
   critério do gabarito, quadrado a quadrado). Um Grande no limite da Esfera entra, e a lista diz em quantos
   quadrados dele a área pega, para a mesa tirar da marcação o que achar que escapou.

   O Cilindro, DR-05: o círculo no plano não muda, e a altura só AVISA. O alvo acima da altura continua na lista,
   marcado com Acima do Cilindro, porque a regra de quem manda é da mesa.

   Sem grade quadrada calibrada o gabarito é manual (nunca um palpite), e daqui sai o mesmo aviso, sem alvos. */

import { registrarItem, prepararPasso } from "./registro.js";
import {
  alturaDoCilindro, AVISOS_GABARITO, chaveDaCelula, conjuntoDeCelulas, TIPO_GABARITO,
} from "../ferramentas/gabaritos.js";

export const AVISOS_DA_AREA = Object.freeze({
  SEM_ALVOS: "Sem Alvos na Área",
  SEM_GABARITO: "Sem Gabarito Fixado",
  SEM_TOKENS: "Sem Tokens no Piso",
  FORA_DO_MAPA: "Alvo Fora do Mapa",
  ACIMA_DO_CILINDRO: AVISOS_GABARITO.FORA_DA_ALTURA,
});

/** Tetos: a conta é linear nos tokens e nas células do gabarito, e a lista da tela precisa caber. */
export const TETO_DE_TOKENS = 500;
export const TETO_DE_ALVOS = 200;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const idValido = (v) => typeof v === "string" && v.length > 0 && v.length <= 128 && v !== "__proto__";

/**
 * Os quadrados que o token ocupa, na grade absoluta da cena. O token fica centrado em `x, y` (px), então o quadrado de
 * cima e da esquerda é o do centro menos metade do lado. Posição entre quadrados arredonda para o mais perto.
 */
export function quadradosDoToken(token, grade) {
  const t = grade?.celulaPx;
  if (!ehObjeto(token) || !(t > 0) || !ehNumero(token.x) || !ehNumero(token.y)) return [];
  const lado = Number.isInteger(token.lado) && token.lado >= 1 ? token.lado : 1;
  const dx = ehNumero(grade.deslocX) ? grade.deslocX : 0;
  const dy = ehNumero(grade.deslocY) ? grade.deslocY : 0;
  const c0 = Math.round((token.x - dx) / t - lado / 2);
  const l0 = Math.round((token.y - dy) / t - lado / 2);
  const out = [];
  for (let l = l0; l < l0 + lado; l++) for (let c = c0; c < c0 + lado; c++) out.push({ c, l });
  return out;
}

/** O resultado de quem não tem como escolher: manual, com o aviso, sem alvos. */
const recusa = (aviso) => ({ ok: false, manual: true, alvos: [], ids: [], avisos: aviso ? [aviso] : [] });

/**
 * Os alvos de um gabarito fixado.
 *
 * `area` é o resumo que `aoMarcarArea` entrega (`resumoDaArea` de ferramentas/area.js): `{ tipo, alturaM, celulas, aviso,
 * manual }`. `tokens` são os de `tokensDoMapa`, JÁ do piso e da cena do gabarito (a tela filtra). `grade` é a da cena.
 * Opções: `excluir` (ids que ficam de fora, como o conjurador numa Linha) e `incluirEscondidos` (falso na vista do jogador,
 * que nunca deve ver nem marcar quem está Escondido).
 *
 * Volta `{ ok, manual, alvos: [{ id, quadrados, de, abatido, aviso }], ids, avisos }`. `ok` é falso quando o gabarito
 * é manual ou não tem células. `avisos` é a lista do passo inteiro, sem repetição.
 */
export function alvosDaArea({ area, tokens, grade, excluir = [], incluirEscondidos = true } = {}) {
  if (!ehObjeto(area)) return recusa(AVISOS_DA_AREA.SEM_GABARITO);
  if (area.manual === true || area.ok === false) return recusa(typeof area.aviso === "string" && area.aviso ? area.aviso : AVISOS_DA_AREA.SEM_GABARITO);
  if (!Array.isArray(area.celulas) || !area.celulas.length) return recusa(AVISOS_DA_AREA.SEM_GABARITO);
  if (!(grade?.celulaPx > 0)) return recusa(AVISOS_GABARITO.SEM_CALIBRACAO);
  const lista = Array.isArray(tokens) ? tokens.slice(0, TETO_DE_TOKENS) : [];
  if (!lista.length) return { ok: true, manual: false, alvos: [], ids: [], avisos: [AVISOS_DA_AREA.SEM_TOKENS] };

  const dentro = conjuntoDeCelulas(area.celulas);
  const fora = new Set((Array.isArray(excluir) ? excluir : []).filter(idValido));
  const avisos = new Set();
  const alvos = [];
  const vistos = new Set();
  for (const token of lista) {
    if (!ehObjeto(token) || !idValido(token.id) || vistos.has(token.id) || fora.has(token.id)) continue;
    vistos.add(token.id);
    if (token.escondido === true && !incluirEscondidos) continue;
    const quadrados = quadradosDoToken(token, grade);
    if (!quadrados.length) continue;
    const pegos = quadrados.filter((q) => dentro.has(chaveDaCelula(q.c, q.l))).length;
    if (!pegos) continue;
    let aviso = null;
    if (area.tipo === TIPO_GABARITO.CILINDRO) {
      const alt = alturaDoCilindro(area.alturaM, ehNumero(token.elevacao) ? token.elevacao : null);
      if (alt.aviso) { aviso = alt.aviso; avisos.add(alt.aviso); }
    }
    alvos.push({ id: token.id, quadrados: pegos, de: quadrados.length, abatido: token.abatido === true, aviso });
    if (alvos.length >= TETO_DE_ALVOS) break;
  }
  if (!alvos.length) avisos.add(AVISOS_DA_AREA.SEM_ALVOS);
  return { ok: true, manual: false, alvos, ids: alvos.map((a) => a.id), avisos: [...avisos] };
}

/* ============================================================ */
/* ALVOS PELO MAPA: O LAÇO                                       */
/* ============================================================ */

/** Ponto dentro de um polígono (regra par-ímpar), pontos como `[x, y]` ou `{ x, y }`. */
function pontoNoPoligono(x, y, pontos) {
  let dentro = false;
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const [xi, yi] = pontos[i];
    const [xj, yj] = pontos[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}

/**
 * Os tokens cujo CENTRO está dentro do laço. `laco` é `{ tipo: "retangulo", de: {x, y}, ate: {x, y} }` ou
 * `{ tipo: "livre", pontos: [{x, y}] }` (pelo menos 3). Mesmos `excluir` e `incluirEscondidos` de `alvosDaArea`.
 * Volta `{ ok, ids, avisos }`, na ordem dos tokens.
 */
export function alvosDoLaco({ laco, tokens, excluir = [], incluirEscondidos = true } = {}) {
  const par = (p) => (Array.isArray(p) ? (ehNumero(p[0]) && ehNumero(p[1]) ? [p[0], p[1]] : null)
    : ehObjeto(p) && ehNumero(p.x) && ehNumero(p.y) ? [p.x, p.y] : null);
  let teste = null;
  if (ehObjeto(laco) && laco.tipo === "retangulo") {
    const a = par(laco.de);
    const b = par(laco.ate);
    if (a && b) {
      const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
      const [y0, y1] = [Math.min(a[1], b[1]), Math.max(a[1], b[1])];
      teste = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    }
  } else if (ehObjeto(laco) && laco.tipo === "livre" && Array.isArray(laco.pontos)) {
    const pontos = laco.pontos.slice(0, 2000).map(par).filter(Boolean);
    if (pontos.length >= 3) teste = (x, y) => pontoNoPoligono(x, y, pontos);
  }
  if (!teste) return { ok: false, ids: [], avisos: [AVISOS_DA_AREA.SEM_GABARITO] };
  const fora = new Set((Array.isArray(excluir) ? excluir : []).filter(idValido));
  const ids = [];
  for (const t of (Array.isArray(tokens) ? tokens : []).slice(0, TETO_DE_TOKENS)) {
    if (!ehObjeto(t) || !idValido(t.id) || fora.has(t.id) || ids.includes(t.id)) continue;
    if (t.escondido === true && !incluirEscondidos) continue;
    if (ehNumero(t.x) && ehNumero(t.y) && teste(t.x, t.y)) ids.push(t.id);
    if (ids.length >= TETO_DE_ALVOS) break;
  }
  return { ok: true, ids, avisos: ids.length ? [] : [AVISOS_DA_AREA.SEM_ALVOS] };
}

/**
 * O que vai para a barra de grupo (`selecionar(ids)` de MolduraDoMapa). `somar` junta aos já selecionados, sem
 * repetir, e a ordem é a da seleção atual seguida dos novos.
 */
export function selecaoDaArea(ids, { atual = [], somar = false } = {}) {
  const novos = (Array.isArray(ids) ? ids : []).filter(idValido);
  if (!somar) return [...new Set(novos)];
  return [...new Set([...(Array.isArray(atual) ? atual : []).filter(idValido), ...novos])];
}

/* ============================================================ */
/* OS ITENS DO CATÁLOGO                                          */
/* ============================================================ */

/*
 * `contexto` do item de área: `{ area, tokens, grade, excluir?, incluirEscondidos? }`. O item recalcula os alvos e
 * confere com `entrada.alvos`: o que a entrada traz que a área não pega vira o aviso Alvo Fora do Mapa. A conta é a
 * mesma de `alvosDaArea`, e a tela passa a mesma entrada, então o passo nunca diverge do que a prévia mostra.
 * Sem gabarito válido, o item pede Manual (`faltaDado`) com o aviso do gabarito.
 */
const RESULTADO_VAZIO = Object.freeze({ dados: [], critico: false, raioNegro: false, tipo: null, rdAplicada: null, operacoes: [] });

registrarItem("areaEmVariosAlvos", {
  calcular({ contexto }) {
    const r = alvosDaArea(ehObjeto(contexto) ? contexto : {});
    if (!r.ok) return { faltaDado: r.avisos[0] || true, avisos: r.avisos, resultado: { ...RESULTADO_VAZIO } };
    return { avisos: r.avisos, resultado: { ...RESULTADO_VAZIO } };
  },
});

registrarItem("alvosPeloMapa", {
  calcular({ entrada, contexto }) {
    const ctx = ehObjeto(contexto) ? contexto : {};
    const noMapa = new Set((Array.isArray(ctx.tokens) ? ctx.tokens : []).filter((t) => ehObjeto(t) && idValido(t.id)).map((t) => t.id));
    const pedidos = ehObjeto(entrada) && Array.isArray(entrada.alvos) ? entrada.alvos : [];
    const fora = pedidos.some((id) => !noMapa.has(id));
    return { avisos: fora ? [AVISOS_DA_AREA.FORA_DO_MAPA] : [], resultado: { ...RESULTADO_VAZIO } };
  },
});

/**
 * O passo da automação de uma área já fixada, pelo registro (modo efetivo, prévia ou aplicar). O `entrada.alvos` do
 * passo traz os ids que a barra de grupo recebe. Volta `{ ...prepararPasso, alvos }` com a lista detalhada, ou null
 * com o registro sem o item (a tela nem pergunta).
 */
export function passoDaArea(args = {}) {
  const { area, tokens, grade, excluir, incluirEscondidos, ...resto } = args;
  const calculo = alvosDaArea({ area, tokens, grade, excluir, incluirEscondidos });
  const saida = prepararPasso({
    ...resto,
    chave: "areaEmVariosAlvos",
    entrada: { usoId: resto.usoId ?? null, alvos: calculo.ids, rolagem: null },
    contexto: { area, tokens, grade, excluir, incluirEscondidos },
  });
  return saida ? { ...saida, alvos: calculo.alvos } : null;
}

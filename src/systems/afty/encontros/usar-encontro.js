import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

/* Os motores entram PRIMEIRO: o do Afty puxa o `afty-derive.js` antes de tudo (ver o topo de modelo.js). */
import { motorDe, MOTORES } from "./motores/index";
import { deriveAfty } from "../afty-derive";
import { aplicarAddons, unirAddons, epocaAddons } from "../afty-addons";
import {
  MOTOR, TIPO, PAPEL, ehLigado, fichaDoCombatente, estadoDoCombatente, comEstado,
  criarPersonagem, criarCriatura, criarMarcador, resumoDoCombatente, validarInicio, jogaTurno, combatenteDe,
} from "./modelo";
import { redutorDoEncontro, mundoDe } from "./redutor";
import {
  operar, operarComAlvo, operarComGrupo, acaoEmGrupo, desfazer, aceitarOuRecusar, operarPassoDeAutomacao,
  diferencaEstrutural, aplicarDelta, historicoDoEncontro, valorEm, mesmoValor,
} from "./operacoes";
import { inventarioDoGrupo, fichasDoInventario, fichaNovaDe, CHAVES_INVENTARIO } from "./listas";
import { ordenarPorIniciativa, LADO } from "./afty-encontro";
import { ler as lerDaLoja, ouvir as ouvirDaLoja, atualizar as atualizarNaLoja } from "../ficha/sessao-loja";
import { sincronizarFundamentosNaBiblioteca } from "./fundamento-biblioteca";
import {
  chaveDoVtt, normalizarChaveVtt, versaoFutura, semOrfaos, medirChaveVtt, criarChaveVtt, tokensDoEncontro,
  normalizarRemovidos, limitarRemovidos,
} from "./vtt/contrato-chave";
import { vttLigado } from "./vtt/telas/preferencia";
export { normalizarRemovidos, REMOVIDOS_MAX } from "./vtt/contrato-chave";

/**
 * ============================================================
 * UM ENCONTRO DO MODELO UNIFICADO NA TELA (etapa 6a, 2026-11-17)
 * ============================================================
 * Monta o MUNDO (`{ encontro, sessoes, fichas }`, ver modelo.js) a partir de três
 * fontes e devolve as ações da tela:
 *
 *   encontro  a lista da rota (`usar-lista-encontros.js`)
 *   sessoes   a sessão de cada personagem LIGADO, pela loja da sessão
 *             (`ficha/sessao-loja.js`): a mesma que a Ficha do jogador lê
 *   fichas    a ficha de cada personagem ligado, do inventário da lista
 *
 * ⚠ TODA ESCRITA SAI DO ESTADO DE AGORA. A ação roda dentro do `atualizar` da
 * lista, que entrega o Encontro de agora, e as sessões são lidas da loja na mesma
 * hora. Dois cliques no mesmo quadro não se apagam.
 *
 * ⚠ A SESSÃO DO PERSONAGEM VOLTA PELA LOJA, NUNCA PELO `salvarSessao`. Cada sessão
 * que a ação mudou vai por `atualizar(id, passo)`, e o passo, se a loja tiver uma
 * versão mais nova (outra aba, a Ficha do jogador), reaplica a DIFERENÇA da ação
 * sobre ela em vez de gravar por cima.
 *
 * ⚠ O REDUTOR PODE LANÇAR ("Ficha sem Cálculo", na criatura da 2.5.2 que não
 * derivou). A ação que lança não muda nada e vira um aviso na tela.
 *
 * Sem Sala, quem opera é o Mestre do aparelho (`AUTOR_LOCAL`). O histórico do
 * personagem guarda o que o Mestre fez nele (autor, "Personagem por Papel").
 * ============================================================
 */

export const AUTOR_LOCAL = Object.freeze({ conta: null, papel: PAPEL.MESTRE, combatente: null });

/* ---------- o derive, com cache ---------- */

/* A 2.5.2 não tem cache próprio (`derivarVivo` refaz modificadores e `resolveLiveStats`). A chave é o `combatState`,
   que todo verbo devolve novo, mais o `snapshot`. WeakMap de módulo pelo mesmo motivo do `derivarComCache` do Afty. */
const CACHE_252 = new WeakMap();
function derivar252(snapshot, combatState) {
  const anterior = CACHE_252.get(combatState);
  if (anterior && anterior.snapshot === snapshot) return anterior.d;
  const d = MOTORES[MOTOR.M252].derivar(snapshot, combatState);
  CACHE_252.set(combatState, { snapshot, d });
  return d;
}

/** Um derivado por combatente, como o `derivarEncontro` do modelo, com o cache da 2.5.2 e o erro de cada um. */
export function derivarMundo({ encontro, sessoes = {}, fichas = {} }) {
  const combatentes = encontro?.combatentes ?? [];
  const doAfty = combatentes.filter((c) => c.motor === MOTOR.AFTY).map((c) => fichaDoCombatente(c, fichas)).filter(Boolean);
  const { pacotes, divergencias } = unirAddons(doAfty);
  aplicarAddons(pacotes);
  const epoca = epocaAddons();
  const mapa = {};
  const erros = {};
  for (const c of combatentes) {
    const m = motorDe(c);
    if (!m) { mapa[c.id] = null; continue; }
    const ficha = fichaDoCombatente(c, fichas);
    const estado = estadoDoCombatente(c, sessoes);
    try {
      /* A ficha da 2.5.2 sem stats (ou sem PV máximo) deriva tudo em zero, calada: a Vida inteira viraria "temporária". Melhor o
         aviso de que ela não tem cálculo. */
      if (c.motor === MOTOR.M252 && !(Number(ficha?.stats?.hpMax) > 0)) throw new Error("Ficha sem Cálculo");
      mapa[c.id] = c.motor === MOTOR.M252 ? derivar252(ficha, estado) : m.derivar(ficha, estado, epoca);
      if (!mapa[c.id]) erros[c.id] = ficha ? "Ficha sem Cálculo" : "Ficha Ausente";
    } catch (e) {
      mapa[c.id] = null;
      erros[c.id] = e?.message ?? String(e);
    }
  }
  return { mapa, divergencias, erros, epoca };
}

/* ---------- a escrita da sessão do personagem ---------- */

const motorAfty = MOTORES[MOTOR.AFTY];
const porId = (lista) => new Map((Array.isArray(lista) ? lista : []).map((x) => [x?.id ?? x, x]));

/**
 * A ação levou a sessão de `s0` a `s1`. Se a loja ainda tem `s0`, entra `s1`. Se tem outra versão (gravada por fora
 * no meio), a diferença da ação é aplicada sobre ela, junto com as linhas novas e as marcas do histórico.
 */
export function reaplicarSobre(atual, s0, s1, motor = motorAfty) {
  if (atual === s0 || !atual) return s1;
  /* RELATIVO NOS NÚMEROS (a regra do Desfazer, autor 2026-11-17): Vida, PE, Alma e as cascas por fonte levam a SOMA da ação
     por cima do valor de agora. Sem isto, o Mestre tirando 5 de Vida e o jogador tirando 1 ao mesmo tempo dava -1, e o
     dano do Mestre sumia (etapa 7b, a Sala). O resto vai pelo valor, como antes. */
  const relativo = (c) => (motor.relativos ?? []).some((p) => p.length === c.length && p.every((k, i) => k === "*" || k === c[i]));
  const delta = diferencaEstrutural(s0, s1, motor).map((m) => {
    if (typeof m.soma !== "number" || !relativo(m.caminho)) return m;
    const agora = valorEm(atual, m.caminho);
    return typeof agora === "number" ? { ...m, depois: agora + m.soma } : m;
  });
  let out = aplicarDelta(atual, delta, { conferir: false }).estado;
  for (const campo of ["historico", "log"]) {
    const antes = porId(s0?.[campo]);
    const depois = porId(s1?.[campo]);
    const novas = [...depois].filter(([id]) => !antes.has(id));
    const atuais = out?.[campo] ?? [];
    const linhas = campo === "historico" ? atuais.map((linha) => {
      const antiga = antes.get(linha.id), nova = depois.get(linha.id);
      return antiga && nova && !mesmoValor(antiga, nova) && mesmoValor(linha, antiga) ? nova : linha;
    }) : atuais;
    if (novas.length) {
      const ja = porId(linhas);
      out = { ...out, [campo]: [...novas.filter(([id]) => !ja.has(id)).map(([, linha]) => linha), ...linhas] };
    } else if (linhas.some((linha, i) => linha !== atuais[i])) {
      out = { ...out, [campo]: linhas };
    }
  }
  return out;
}

export function resultadoDoUsoEmAliado(saida) {
  const r = saida?.resultado;
  if (saida?.ok) return { ...r, aplicado: !!r?.aplicado, erro: r?.erro ?? null, janelaReacao: r?.janelaReacao ?? null };
  return { aplicado: false, erro: saida?.erro ?? r?.erro ?? (r?.aplicado ? "Não Fecha" : null), janelaReacao: r?.aplicado ? null : r?.janelaReacao ?? null };
}

/* A sessão que é da FONTE (o personagem de um jogador na Sala, etapa 7b) volta para ela, e nunca para a loja: a loja
   grava em `fm_ficha_sessao_afty_v1:<id>`, que iria para a nuvem pessoal do Mestre. */
function gravarSessoes(antes, depois, fonte = null) {
  for (const [id, s1] of Object.entries(depois.sessoes ?? {})) {
    const s0 = antes.sessoes?.[id] ?? null;
    if (s1 === s0 || !s1) continue;
    const passo = (atual) => reaplicarSobre(atual, s0, s1);
    if (fonte?.tem(id)) fonte.atualizar(id, passo, s1);
    else atualizarNaLoja(id, passo);
  }
}

/* ---------- a chave do VTT (C-01, T-04) ---------- */

/**
 * ============================================================
 * A CHAVE DO VTT DE UM ENCONTRO (tarefa T-04, 2026-12-09)
 * ============================================================
 * Plano PLANO-VTT-GRIMORIO-v1.2, seções 4.2, 4.4 (C-01) e 4.6. A posição dos tokens e a configuração da
 * mesa moram em `afty_vtt_v1:<encontroId>`, FORA da lista de Encontros: a lista não cresce com o VTT,
 * e nenhum caminho da lista (redutor, migração, Duplicar, Finalizado, importação) toca nesta chave.
 *
 * ⚠ SÓ `gravarVttDoEncontro` GRAVA. Ele lê o texto de AGORA no armazém, aplica o passo e grava no mesmo
 * passo, como a lista faz com o Encontro: duas abas que mexem em tokens diferentes ficam as duas. O
 * `executar` das ações do Encontro nunca grava esta chave (Remover não tira o token: o token órfão é
 * ignorado na leitura e sai na próxima gravação, seção 4.6).
 *
 * ⚠ NADA É REGRAVADO AO ABRIR. A leitura normaliza e filtra na memória, e só uma ação grava.
 *
 * ⚠ A NUVEM PESSOAL RECEBE A CHAVE SÓ PELA RPC DO VTT (C-22). Este módulo não importa `src/nuvem/`: grava
 * no armazém, e o caminho do VTT de `nuvem-sync.js` (`enviarVtt`) a leva por `gravar_chave_vtt`. A
 * sincronia genérica deixa os prefixos do VTT de fora. Apagar é sempre explícito, pela ponte
 * `globalThis.__fmNuvemVtt` (`apagarVttDoEncontro`), nunca pela ausência no aparelho.
 *
 * VERSÃO DO TOKEN E REMOÇÃO (decisão aprovada da C-01, 2026-12-08). Todo token que muda numa gravação
 * sobe a `versao` para uma acima da maior conhecida (a dele e a da remoção). Todo token que some (Tirar,
 * ou órfão de combatente que saiu) deixa `removidos[combatenteId] = { versao, em }`, com a versão uma
 * acima da que ele tinha. Na leitura, token com `versao` menor ou igual à da remoção é ignorado: uma cópia
 * igual ou anterior que volte por outro aparelho não ressuscita. Só uma recolocação deliberada, que nasce
 * com a versão seguinte à da remoção, restaura o token e apaga a remoção. O campo `removidos` passa pelo
 * normalizador da C-01 como campo desconhecido (guardado), até T-03 o incorporar.
 *
 * Recusas, sem gravar nada: a chave de versão mais nova (`versaoFutura`, Mapa de Versão Mais Nova), o
 * texto que não é chave (Mapa Ilegível, como a lista ilegível) e a chave acima de 200.000 caracteres
 * (Mapa no Limite). Fora do grupo com o mapa ligado (`vttLigado`, rota-encontros.js), nada é lido nem gravado.
 * ============================================================
 */

export const AVISOS_VTT_DO_ENCONTRO = Object.freeze({
  LIMITE: "Mapa no Limite",
  VERSAO_NOVA: "Mapa de Versão Mais Nova",
  ILEGIVEL: "Mapa Ilegível",
  DESLIGADO: "VTT Desligado",
  INDISPONIVEL: "Encontro Indisponível",
  SEM_ESPACO: "Sem Espaço",
  ARMAZEM: "Mapas Indisponíveis",
});

/**
 * O aparelho já migrou para o armazém e o armazém não está de pé: as chaves pesadas estão fora da vista e o `setItem` iria
 * para o `localStorage` nativo, lendo o mapa como vazio e subindo isso para a nuvem. Mesma regra de `armazemFaltandoNoMigrado`
 * (nuvem-sync.js, decisão do autor de 2026-12-09). A marca é cópia de MARCA_MIGRADO de src/armazem/armazem.js.
 */
function armazemFaltandoNoMigrado(armazem) {
  try {
    return armazem.getItem("armazem_migrado_aparelho_v1") === "1" && globalThis.__fmArmazem?.ligado?.() !== true;
  } catch {
    return false;
  }
}

const ehObjetoVtt = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const versaoDe = (v) => (Number.isInteger(v?.versao) && v.versao >= 0 ? v.versao : 0);
const textoDoToken = (t) => {
  const { versao: _versao, ...resto } = t ?? {};
  return JSON.stringify(resto);
};

/* O aviso desta aba: o armazém só manda o evento `storage` para as OUTRAS abas, e a aba que gravou (ou um
   segundo gancho no mesmo Encontro) precisa redesenhar também. */
const ouvintesDoVtt = new Map();
function ouvirChaveVtt(chave, fn) {
  if (!ouvintesDoVtt.has(chave)) ouvintesDoVtt.set(chave, new Set());
  ouvintesDoVtt.get(chave).add(fn);
  return () => {
    const s = ouvintesDoVtt.get(chave);
    s?.delete(fn);
    if (s && !s.size) ouvintesDoVtt.delete(chave);
  };
}
function avisarChaveVtt(chave) {
  for (const fn of [...(ouvintesDoVtt.get(chave) ?? [])]) {
    try { fn(); } catch (e) { console.warn("[encontro] aviso do VTT", e); }
  }
}

const lerTextoDoVtt = (armazem, chave) => {
  try { return armazem?.getItem(chave) ?? null; } catch { return null; }
};

/* Os tokens que uma remoção igual ou mais nova esconde saem da leitura. */
function semRemovidos(chave) {
  const removidos = normalizarRemovidos(chave.removidos);
  const tokens = Object.fromEntries(Object.entries(chave.tokens ?? {})
    .filter(([id, t]) => !Object.hasOwn(removidos, id) || versaoDe(t) > removidos[id].versao));
  const { removidos: _r, ...resto } = chave;
  return Object.keys(removidos).length ? { ...resto, tokens, removidos } : { ...resto, tokens };
}

/**
 * O texto gravado, lido como a chave do Encontro. `chave` null com `futura` e `ilegivel` falsos é a falta
 * da chave (Visão Compacta). O nome da chave manda no `encontroId`.
 */
export function interpretarVtt(texto, encontroId) {
  if (texto == null) return { chave: null, futura: false, ilegivel: false };
  let bruto;
  try { bruto = JSON.parse(texto); } catch { return { chave: null, futura: false, ilegivel: true }; }
  if (!ehObjetoVtt(bruto)) return { chave: null, futura: false, ilegivel: true };
  if (versaoFutura(bruto)) return { chave: null, futura: true, ilegivel: false };
  const n = normalizarChaveVtt({ ...bruto, encontroId }, { encontroId });
  if (!n) return { chave: null, futura: false, ilegivel: true };
  return { chave: semRemovidos(n), futura: false, ilegivel: false };
}

/** Lê a chave do VTT de um Encontro no armazém. Só leitura. */
export function lerVttDoEncontro(encontroId, armazem = globalThis.localStorage) {
  const chave = chaveDoVtt(encontroId);
  if (!chave) return { chave: null, futura: false, ilegivel: false };
  return interpretarVtt(lerTextoDoVtt(armazem, chave), encontroId);
}

/**
 * O passo sobre o texto de agora, sem gravar. `passo(chave, contexto)` recebe a chave lida (ou a nova,
 * quando não há) e devolve a próxima. Devolver a mesma chave (ou nada) não grava. Volta
 * `{ ok, chave, texto, mudou }` ou `{ ok: false, erro }`.
 */
export function aplicarNoVtt(texto, passo, { encontroId, idsDosCombatentes = null, contexto = {}, agora = Date.now } = {}) {
  if (!chaveDoVtt(encontroId)) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.INDISPONIVEL };
  const lido = interpretarVtt(texto, encontroId);
  if (lido.futura) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.VERSAO_NOVA };
  if (lido.ilegivel) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.ILEGIVEL };
  const base = lido.chave ?? criarChaveVtt(encontroId);
  let proposta;
  try {
    proposta = passo(base, contexto);
  } catch (e) {
    return { ok: false, erro: e?.message ?? String(e) };
  }
  if (proposta == null || proposta === base) return { ok: true, chave: base, texto, mudou: false };
  if (!ehObjetoVtt(proposta) || versaoFutura(proposta)) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.VERSAO_NOVA };
  const lida = normalizarChaveVtt({ ...proposta, encontroId }, { encontroId });
  const normal = Array.isArray(idsDosCombatentes) ? semOrfaos(lida, idsDosCombatentes) : lida;
  if (!normal) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.ILEGIVEL };

  /* As remoções vêm da chave lida: o passo não as escreve. */
  const removidos = normalizarRemovidos(base.removidos);
  const antes = base.tokens ?? {};
  const tokens = {};
  for (const [id, t] of Object.entries(normal.tokens)) {
    const anterior = Object.hasOwn(antes, id) ? antes[id] : null;
    const mudou = !anterior || textoDoToken(anterior) !== textoDoToken(t);
    const versao = mudou
      ? Math.max(versaoDe(anterior), Object.hasOwn(removidos, id) ? removidos[id].versao : 0) + 1
      : versaoDe(anterior);
    tokens[id] = { ...t, versao };
    if (Object.hasOwn(removidos, id) && versao > removidos[id].versao) delete removidos[id];
  }
  const em = agora();
  for (const [id, t] of Object.entries(antes)) {
    if (!Object.hasOwn(tokens, id)) removidos[id] = { versao: versaoDe(t) + 1, em };
  }
  const guardados = limitarRemovidos(removidos);
  const { removidos: _r, ...resto } = normal;
  const final = guardados.length ? { ...resto, tokens, removidos: Object.fromEntries(guardados) } : { ...resto, tokens };
  const medida = medirChaveVtt(final);
  if (!medida.cabe) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.LIMITE, caracteres: medida.caracteres };
  const textoNovo = JSON.stringify(final);
  return { ok: true, chave: final, texto: textoNovo, mudou: textoNovo !== texto };
}

/**
 * O ÚNICO caminho que grava a chave do VTT de um Encontro no armazém. Também serve a quem traz a chave
 * pronta (o Finalizado da Sala, T-31 e T-66): `passo` devolve a chave inteira. `grupo` é o da lista do Encontro (sem ele, o da
 * página), e com o mapa desligado nele não grava.
 */
export function gravarVttDoEncontro(encontroId, passo, {
  armazem = globalThis.localStorage, idsDosCombatentes = null, contexto = {}, agora = Date.now, grupo,
} = {}) {
  const chave = chaveDoVtt(encontroId);
  if (!chave) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.INDISPONIVEL };
  if (!vttLigado(armazem, grupo)) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.DESLIGADO };
  if (armazemFaltandoNoMigrado(armazem)) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.ARMAZEM };
  const r = aplicarNoVtt(lerTextoDoVtt(armazem, chave), passo, { encontroId, idsDosCombatentes, contexto, agora });
  if (!r.ok || !r.mudou) return r;
  try {
    armazem.setItem(chave, r.texto);
  } catch {
    return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.SEM_ESPACO };
  }
  avisarChaveVtt(chave);
  return r;
}

/**
 * Apaga a chave do VTT de um Encontro, por ação explícita (Apagar Encontro). Vai pela ponte da nuvem
 * pessoal (`apagar_chave_vtt` com lápide, C-22) e, sem ela, só tira a chave do aparelho. A cena fica na
 * biblioteca. Com o mapa desligado no grupo, não apaga: a chave fica para quando ele ligar.
 */
export function apagarVttDoEncontro(encontroId, { armazem = globalThis.localStorage, grupo } = {}) {
  const chave = chaveDoVtt(encontroId);
  if (!chave || !vttLigado(armazem, grupo) || armazemFaltandoNoMigrado(armazem)) return false;
  const ponte = globalThis.__fmNuvemVtt;
  let ok = true;
  try {
    if (armazem === globalThis.localStorage && typeof ponte?.apagar === "function") ok = ponte.apagar(chave) !== false;
    else armazem.removeItem(chave);
  } catch {
    return false;
  }
  avisarChaveVtt(chave);
  return ok;
}

const VTT_DESLIGADO = Object.freeze({
  ativo: false, chave: null, futura: false, ilegivel: false, tokens: Object.freeze({}), bandeja: Object.freeze([]),
});

/* ---------- o gancho ---------- */

const vazio = Object.freeze({});

/**
 * `fonte` (a Sala, etapa 7b, `src/nuvem/sala-encontro.js`): o personagem de um jogador na Sala é ligado a uma ficha que não
 * está no aparelho do Mestre. `fonte.tem(id)` diz quais `fichaRef.id` são dela, `fonte.ler(id)` dá a sessão, `fonte.fichas`
 * as fichas, `fonte.ouvir(fn)` avisa, e `fonte.atualizar(id, passo, s1)` grava a diferença da ação. `aoExecutar(saida,
 * antes)` recebe cada ação que mudou o mundo (o registro da Sala).
 *
 * `fonteVtt` (o encaixe da Sala para o mapa, T-31 e T-32): com ela, a chave do VTT vem e vai por ela, e o armazém não é
 * tocado. `fonteVtt.ler()` dá a chave já normalizada (ou null), sempre o MESMO objeto enquanto nada mudar, `fonteVtt.ouvir(fn)`
 * avisa, e `fonteVtt.gravar(passo, { encontro })` grava e devolve `{ ok, erro? }`. A versão dos tokens e as remoções são do
 * servidor. Na Sala sem `fonteVtt` (o modelo 1) o VTT fica desligado, e a chave local do Encontro não muda.
 */
export default function useEncontro(encontroId, lista, {
  armazem = globalThis.localStorage, autor = AUTOR_LOCAL, onAtualizarBiblioteca = null, namespaceDaBiblioteca = null,
  fonte = null, aoExecutar = null, fonteVtt = null,
} = {}) {
  const fonteRef = useRef(fonte);
  const aoExecutarRef = useRef(aoExecutar);
  const fonteVttRef = useRef(fonteVtt);
  useLayoutEffect(() => { fonteRef.current = fonte; aoExecutarRef.current = aoExecutar; fonteVttRef.current = fonteVtt; });
  const grupo = lista.grupo;
  const encontro = useMemo(() => lista.encontros.find((e) => e.id === encontroId) ?? null, [lista.encontros, encontroId]);

  /* O inventário da lista, relido quando outra aba grava uma das chaves dele. A leitura é memorizada pelo texto
     (`lerInventario`), então a mesma ficha devolve o mesmo objeto e o cache do derive vale. */
  const [versaoInventario, setVersaoInventario] = useState(0);
  useEffect(() => {
    const chaves = new Set(CHAVES_INVENTARIO[grupo] ?? []);
    const aoMudar = (e) => { if (e.key == null || chaves.has(e.key)) setVersaoInventario((v) => v + 1); };
    window.addEventListener("storage", aoMudar);
    return () => window.removeEventListener("storage", aoMudar);
  }, [grupo]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const inventario = useMemo(() => inventarioDoGrupo(grupo, armazem), [grupo, armazem, versaoInventario]);
  const fichasDaFonte = fonte?.fichas ?? null;
  const fichas = useMemo(() => {
    const locais = fichasDoInventario(encontro, inventario);
    return fichasDaFonte ? { ...locais, ...fichasDaFonte } : locais;
  }, [encontro, inventario, fichasDaFonte]);
  const fichasRef = useRef(fichas);
  useEffect(() => { fichasRef.current = fichas; }, [fichas]);
  const inventarioRef = useRef(inventario);
  useEffect(() => { inventarioRef.current = inventario; }, [inventario]);

  /* As sessões dos ligados, numa assinatura só. A fotografia é o MESMO objeto enquanto nenhuma sessão mudar, que é o
     que o `useSyncExternalStore` exige. */
  const ids = useMemo(() => (encontro?.combatentes ?? []).filter(ehLigado).map((c) => c.fichaRef.id), [encontro]);
  const chaveIds = ids.join("|");
  const comFonte = !!fonte;
  const loja = useMemo(() => {
    const lista = chaveIds ? chaveIds.split("|") : [];
    const memo = { ultimo: null };
    const derivadoInicial = (id) => () => {
      const f = fichasRef.current?.[id];
      /* Os addons da ficha antes do derive (2026-11-21), como no `sala-espelho.js`: são os máximos da sessão nova, e sem eles o PV
         vindo de addon nascia como "Dano na Alma" na Guilda. */
      try { return f ? (aplicarAddons(unirAddons([f]).pacotes), deriveAfty(f)) : null; } catch { return null; }
    };
    const daFonte = (id) => !!fonteRef.current?.tem(id);
    return {
      assinar: (fn) => {
        const saidas = lista.filter((id) => !daFonte(id)).map((id) => ouvirDaLoja(id, fn));
        if (comFonte && fonteRef.current) saidas.push(fonteRef.current.ouvir(fn));
        return () => saidas.forEach((s) => s());
      },
      foto: () => {
        const valores = lista.map((id) => (daFonte(id) ? fonteRef.current.ler(id) : lerDaLoja(id, derivadoInicial(id))));
        const u = memo.ultimo;
        if (u && u.valores.length === valores.length && u.valores.every((v, i) => v === valores[i])) return u.obj;
        const obj = lista.length ? Object.fromEntries(lista.map((id, i) => [id, valores[i]])) : vazio;
        memo.ultimo = { valores, obj };
        return obj;
      },
    };
  }, [chaveIds, comFonte]);
  const sessoes = useSyncExternalStore(loja.assinar, loja.foto);

  const mundo = useMemo(() => (encontro ? mundoDe(encontro, sessoes, fichas) : null), [encontro, sessoes, fichas]);
  const calculo = useMemo(() => (mundo ? derivarMundo(mundo) : { mapa: {}, divergencias: [], erros: {}, epoca: 0 }), [mundo]);
  const derivados = calculo.mapa;

  const [aviso, setAviso] = useState(null);
  const limparAviso = useCallback(() => setAviso(null), []);

  /* A chave do VTT, lida do armazém pelo TEXTO (a fotografia é a string, estável por valor) e relida quando outra aba
     ou esta grava. Só com o mapa ligado no grupo da lista, ou pela `fonteVtt`. Na Sala sem `fonteVtt` fica desligada. */
  const comFonteVtt = !!fonteVtt;
  const vttDoAparelho = useMemo(() => !fonte && vttLigado(armazem, grupo), [fonte, armazem, grupo]);
  const vttAtivo = comFonteVtt || vttDoAparelho;
  /* As macros (T-46) chegam por `import()`, só com o VTT ligado ou num Encontro que já tem macros: o gancho não puxa o
     intérprete, a automação e o mapa para quem não usa (t-vtt-preserva). O painel que chama as ações também chega assim, então
     o módulo já está aqui quando o Mestre clica. */
  const macrosRef = useRef(null);
  const precisaDasMacros = fonte ? vttLigado(armazem, grupo) : vttAtivo || !!encontro?.macros;
  useEffect(() => {
    if (!precisaDasMacros || macrosRef.current) return;
    import("./vtt/macros-execucoes").then((m) => { macrosRef.current = m; }).catch((e) => console.warn("[encontro] macros", e));
  }, [precisaDasMacros]);
  const nomeVtt = chaveDoVtt(encontroId);
  const lojaVtt = useMemo(() => ({
    assinar: (fn) => {
      if (!vttAtivo || !nomeVtt) return () => {};
      if (comFonteVtt) return fonteVttRef.current?.ouvir?.(fn) ?? (() => {});
      const aoMudar = (e) => { if (e.key == null || e.key === nomeVtt) fn(); };
      const janela = typeof window === "undefined" ? null : window;
      janela?.addEventListener("storage", aoMudar);
      const sair = ouvirChaveVtt(nomeVtt, fn);
      return () => { janela?.removeEventListener("storage", aoMudar); sair(); };
    },
    foto: () => {
      if (!vttAtivo || !nomeVtt) return null;
      if (comFonteVtt) return fonteVttRef.current?.ler?.() ?? null;
      return lerTextoDoVtt(armazem, nomeVtt);
    },
  }), [vttAtivo, nomeVtt, comFonteVtt, armazem]);
  const fotoVtt = useSyncExternalStore(lojaVtt.assinar, lojaVtt.foto);
  const vtt = useMemo(() => {
    if (!vttAtivo) return VTT_DESLIGADO;
    const lido = comFonteVtt
      ? { chave: ehObjetoVtt(fotoVtt) ? fotoVtt : null, futura: false, ilegivel: false }
      : interpretarVtt(fotoVtt, encontroId);
    const { tokens, bandeja } = tokensDoEncontro(lido.chave, (encontro?.combatentes ?? []).map((c) => c.id));
    return { ativo: true, ...lido, tokens, bandeja };
  }, [vttAtivo, comFonteVtt, fotoVtt, encontroId, encontro]);

  /* O contexto das operações: os derivados de agora e o derive do estado já desfeito, para o teto do Desfazer. */
  const ctxDe = useCallback((m) => {
    const d = derivarMundo(m);
    return {
      derivados: d.mapa,
      erros: d.erros,
      derivar: (c, estado) => {
        const ficha = fichaDoCombatente(c, m.fichas);
        const mo = motorDe(c);
        if (!mo || !ficha || !estado) return null;
        try { return c.motor === MOTOR.M252 ? derivar252(ficha, estado) : mo.derivar(ficha, estado, d.epoca); } catch { return null; }
      },
    };
  }, []);

  /**
   * O núcleo: `fn(mundo de agora) -> { mundo, ...resultado }`. Grava o Encontro na lista e as sessões na loja, e
   * devolve o resultado. Exceção vira aviso, sem mudar nada.
   */
  const autorRef = useRef(autor);
  const ctxDeRef = useRef(ctxDe);
  useLayoutEffect(() => { autorRef.current = autor; ctxDeRef.current = ctxDe; }, [autor, ctxDe]);
  const executar = useCallback((fn) => {
    let antes = null;
    let saida = null;
    lista.atualizar(encontroId, (eAtual) => {
      const sessoesAgora = {};
      const f = fonteRef.current;
      for (const c of eAtual.combatentes) {
        if (!ehLigado(c)) continue;
        sessoesAgora[c.fichaRef.id] = f?.tem(c.fichaRef.id) ? f.ler(c.fichaRef.id) : lerDaLoja(c.fichaRef.id);
      }
      antes = mundoDe(eAtual, sessoesAgora, fichasRef.current ?? {});
      try {
        saida = fn(antes) ?? { mundo: antes };
        // As macros de evento (T-46) rodam no MESMO passo da ação que gerou o evento, e ficam guardadas no Encontro.
        const mx = macrosRef.current;
        if (mx && !fonteRef.current) saida = mx.comMacrosDeEvento(antes, saida, { autor: autorRef.current, ctxDe: ctxDeRef.current });
      } catch (e) {
        saida = { mundo: antes, ok: false, erro: e?.message ?? String(e), lancou: true };
      }
      return saida.mundo?.encontro ?? eAtual;
    });
    if (!saida) return { ok: false, erro: "Encontro Indisponível" };
    if (antes && saida.mundo && saida.mundo !== antes) {
      gravarSessoes(antes, saida.mundo, fonteRef.current);
      try { aoExecutarRef.current?.(saida, antes); } catch (e) { console.warn("[encontro] aoExecutar", e); }
    }
    if (saida.lancou) setAviso({ texto: saida.erro });
    return saida;
  }, [lista, encontroId]);

  const despachar = useCallback((acao) => executar((m) => {
    const precisa = ["COMECAR", "PROXIMO_TURNO", "NOVA_RODADA"].includes(acao.tipo);
    const comDerivados = precisa ? { ...acao, derivados: derivarMundo(m).mapa } : acao;
    return { mundo: redutorDoEncontro(m, comDerivados), ok: true };
  }), [executar]);

  /* Uma operação. "Nada Mudou" com o registro mexido (uma rolagem) ainda grava o registro: a rolagem não é operação,
     mas não pode sumir. */
  const operarIntencao = useCallback((intencao) => executar((m) => {
    const r = operar(m, { autor, ...intencao }, ctxDe(m));
    if (r.ok || !r.semMudanca || intencao.tipo !== "sessao") return r;
    const c = combatenteDe(m.encontro, intencao.alvo);
    const estado = estadoDoCombatente(c, m.sessoes);
    const proximo = estado ? intencao.passo(estado) : null;
    if (!proximo || proximo === estado) return r;
    return { mundo: comEstado(m, c.id, proximo), ok: true, soRegistro: true };
  }), [executar, ctxDe, autor]);

  /* A ação do VTT (o encaixe de T-13 e das tarefas do mapa): `passo(chave, { encontro }) -> chave`. O Encontro é o de AGORA
     (a lista entrega, sem gravar nada), e a chave é lida e gravada no mesmo passo por `gravarVttDoEncontro`. Nada aqui passa
     pelo `executar`: o Encontro não muda. */
  const operarVtt = useCallback((passo) => {
    if (!vttAtivo) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.DESLIGADO };
    let agora = null;
    lista.atualizar(encontroId, (e) => { agora = e; return e; });
    if (!agora) return { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.INDISPONIVEL };
    const contexto = { encontro: agora };
    let r;
    try {
      r = comFonteVtt
        ? fonteVttRef.current?.gravar?.(passo, contexto) ?? { ok: false, erro: AVISOS_VTT_DO_ENCONTRO.INDISPONIVEL }
        : gravarVttDoEncontro(encontroId, passo, { armazem, grupo, idsDosCombatentes: agora.combatentes.map((c) => c.id), contexto });
    } catch (e) {
      r = { ok: false, erro: e?.message ?? String(e) };
    }
    if (!r?.ok && r?.erro) setAviso({ texto: r.erro });
    return r;
  }, [vttAtivo, comFonteVtt, lista, encontroId, armazem, grupo]);

  const acoes = useMemo(() => {
    const comMacros = (fn) => (macrosRef.current ? fn(macrosRef.current) : { ok: false, erro: "Macros Carregando" });
    const novoCombatente = (entrada, { lado, id } = {}) => {
      const { ficha, chave, motor, tipo } = entrada;
      let derived = null;
      // Os addons da ficha antes do derive (2026-11-21): é ele que fixa os máximos do combatente novo e da sessão dele.
      if (motor === MOTOR.AFTY) { try { aplicarAddons(unirAddons([ficha]).pacotes); derived = deriveAfty(ficha); } catch { derived = null; } }
      if (tipo === TIPO.PERSONAGEM) {
        const c = criarPersonagem(ficha, { chave, derived, lado: lado ?? LADO.JOGADOR, id });
        return { combatente: c, sessao: lerDaLoja(String(ficha.id), () => derived) };
      }
      return { combatente: criarCriatura(ficha, { chave, motor, derived, lado: lado ?? LADO.INIMIGO, id }) };
    };
    return {
      despachar,
      renomear: (nome) => despachar({ tipo: "RENOMEAR", nome }),
      /* Uma ficha do inventário, `quantidade` vezes (criatura). O personagem entra uma vez só. Quem vai pôr o token em seguida dá o
         `id` de antes, e vale para um só. */
      adicionarFicha: (entrada, { quantidade = 1, lado, iniciativa = null, id } = {}) => executar((m) => {
        let mm = m;
        const n = entrada.tipo === TIPO.PERSONAGEM ? 1 : Math.max(1, Math.min(20, Math.trunc(Number(quantidade) || 1)));
        for (let i = 0; i < n; i += 1) mm = redutorDoEncontro(mm, { tipo: "ADICIONAR", ...novoCombatente(entrada, { lado, id: n === 1 ? id : undefined }), iniciativa });
        return { mundo: mm, ok: true };
      }),
      adicionarMarcador: ({ nome, mod = 0, lado = LADO.JOGADOR, iniciativa = null, id, arte = null, foraDaOrdem = false }) =>
        despachar({ tipo: "ADICIONAR", combatente: criarMarcador({ nome, mod, lado, id, arte, foraDaOrdem }), iniciativa }),
      /* A arte inteira do token (`{ midia?, forma? }`, null tira), em qualquer combatente. */
      definirArte: (id, arte) => despachar({ tipo: "DEFINIR_ARTE", id, arte }),
      /* Ligar a ficha a um token (2026-12-29): o marcador vira a ficha do inventário, no lugar. Com mapa, a tela chama estas duas pelo
         `acoesComMapa` de vtt/tokens.js, que cuida do token antes. */
      ligarFicha: (id, entrada) => executar((m) => {
        if (combatenteDe(m.encontro, id)?.tipo !== TIPO.MARCADOR) return { mundo: m, ok: false, erro: "Combatente Ausente" };
        const mundo = redutorDoEncontro(m, { tipo: "LIGAR_FICHA", id, ...novoCombatente(entrada, { id }) });
        return mundo === m ? { mundo, ok: false, erro: "Ficha Já no Encontro" } : { mundo, ok: true };
      }),
      /* O personagem que já está no Encontro fica com a arte do marcador, e o marcador sai. */
      ligarPersonagem: (id, personagemId) => executar((m) => {
        const derivados = m.encontro.ativoId === id ? derivarMundo(m).mapa : {};
        const mundo = redutorDoEncontro(m, { tipo: "LIGAR_PERSONAGEM", id, personagemId, derivados });
        return mundo === m ? { mundo, ok: false, erro: "Combatente Ausente" } : { mundo, ok: true };
      }),
      remover: (id) => despachar({ tipo: "REMOVER", id }),
      ajustarCombate: (id, ajustes) => despachar({ tipo: "AJUSTAR_COMBATE", id, ajustes }),
      /* O Atualizar da Ficha (6b): traz a ficha do inventário para a cópia, no estado de agora. */
      atualizarFicha: (id) => executar((m) => {
        const c = combatenteDe(m.encontro, id);
        const nova = fichaNovaDe(c, inventarioRef.current);
        if (!nova) return { mundo: m, ok: false, erro: "Ficha em Dia" };
        let derivado = null;
        if (c.motor === MOTOR.AFTY) { try { derivado = deriveAfty(nova); } catch { derivado = null; } }
        return { mundo: redutorDoEncontro(m, { tipo: "ATUALIZAR_FICHA", id, ficha: nova, derivado }), ok: true };
      }),
      definirIniciativa: (id, total) => despachar({ tipo: "DEFINIR_INICIATIVA", id, total }),
      definirMod: (id, mod) => despachar({ tipo: "DEFINIR_MOD", id, mod }),
      rolarUma: (id) => despachar({ tipo: "ROLAR_UMA", id, rolagem: Math.floor(Math.random() * 20) + 1 }),
      rolarTodas: (soVazias = false) => despachar({ tipo: "ROLAR_TODAS", soVazias }),
      definirLado: (id, lado) => despachar({ tipo: "DEFINIR_LADO", id, lado }),
      definirFlag: (id, chave, valor) => despachar({ tipo: "DEFINIR_FLAG", id, chave, valor }),
      definirVisao: (id, visao) => despachar({ tipo: "DEFINIR_VISAO", id, visao }),
      definirVisaoDeTodas: (visao) => executar((m) => {
        let mm = m;
        for (const c of m.encontro.combatentes) if (c.tipo !== TIPO.PERSONAGEM) mm = redutorDoEncontro(mm, { tipo: "DEFINIR_VISAO", id: c.id, visao });
        return { mundo: mm, ok: true };
      }),
      configurar: (chave, valor) => despachar({ tipo: "CONFIGURAR", chave, valor }),
      comecar: () => despachar({ tipo: "COMECAR" }),
      proximoTurno: () => despachar({ tipo: "PROXIMO_TURNO" }),
      novaRodada: () => despachar({ tipo: "NOVA_RODADA" }),
      encerrar: () => despachar({ tipo: "ENCERRAR" }),
      reabrir: () => despachar({ tipo: "REABRIR" }),
      levantarTodos: () => despachar({ tipo: "LEVANTAR_TODOS" }),
      operar: operarIntencao,
      dano: (alvo, valor, entrada = {}) => operarIntencao({ tipo: "dano", alvo, entrada: { ...entrada, valor } }),
      cura: (alvo, valor, entrada = {}) => operarIntencao({ tipo: "cura", alvo, entrada: { ...entrada, valor } }),
      /* A mudança que a Ficha G2 embutida (ou o painel da 2.5.2) manda: `passo(estado) -> estado`. */
      sessao: (alvo, passo, entrada = {}) => operarIntencao({ tipo: "sessao", alvo, passo, entrada }),
      emGrupo: (acao, valor, alvos, entrada) => executar((m) => acaoEmGrupo(m, { acao, valor, alvos, autor, entrada }, ctxDe(m))),
      ataqueComAlvo: (origem, alvo, fn) => resultadoDoUsoEmAliado(executar((m) => operarComAlvo(m, { origem, alvo, fn, autor }, ctxDe(m)))),
      comAlvo: (origem, alvo, fn) => resultadoDoUsoEmAliado(executar((m) => operarComAlvo(m, { origem, alvo, fn, autor, soAliados: true }, ctxDe(m)))),
      comGrupo: (origem, alvos, fn) => resultadoDoUsoEmAliado(executar((m) => operarComGrupo(m, { origem, alvos, fn, autor, soAliados: true }, ctxDe(m)))),
      desfazer: (alvo, operacaoId) => executar((m) => desfazer(m, { alvo, operacaoId }, autor, ctxDe(m))),
      limparHistorico: () => despachar({ tipo: "LIMPAR_HISTORICO" }),
      aceitar: (pedidoId) => {
        const r = executar((m) => aceitarOuRecusar(m, pedidoId, autor, ctxDe(m)));
        if (r?.recusado) setAviso({ texto: r.erro });
        return r;
      },
      /* Um passo da automação do VTT (C-19): as operações do resultado, medidas contra o estado de agora (T-38 a T-42). */
      automacao: (passo) => executar((m) => operarPassoDeAutomacao(m, passo, { autor }, ctxDe(m))),
      recusar: (pedidoId) => despachar({ tipo: "RECUSAR_PEDIDO", pedidoId, por: autor, em: Date.now() }),
      vtt: operarVtt,
      /* As macros (T-46). `macro({ macro, parametros, contexto, origem? })`: o clique ganha a origem aqui, fora do passo, para o
         mesmo clique reenviado dar a mesma execução. */
      macro: ({ origem = null, executor = null, ...args } = {}) => comMacros((mx) => {
        const clique = origem ?? mx.idDoClique();
        return executar((m) => mx.executarNoEncontro(m, { ...args, origem: clique, autor: executor && autor.papel === "mestre" ? { ...autor, combatente: executor } : autor }, ctxDe(m)));
      }),
      retomarMacro: (idExecucao, contexto = {}) => comMacros((mx) => executar((m) => mx.retomarNoEncontro(m, idExecucao, autor, ctxDe(m), { contexto }))),
      desfazerMacro: (idExecucao) => comMacros((mx) => executar((m) => mx.desfazerNoEncontro(m, idExecucao, autor, ctxDe(m)))),
      /* `passo(macros) -> macros`: a lista de macros do Encontro e a chave das de evento. */
      configurarMacros: (passo) => comMacros((mx) => executar((m) => ({
        mundo: { ...m, encontro: mx.comMacros(m.encontro, passo(mx.macrosDoEncontro(m.encontro))) }, ok: true,
      }))),
    };
  }, [despachar, executar, operarIntencao, ctxDe, autor, operarVtt]);

  /* A MORTE DO FUNDAMENTO (DA-07), trazida do gancho de antes (`usar-encontro-afty.js`): o derivado diz o que registrar,
     a cópia do Encontro grava (`REGISTRAR_FUNDAMENTO_PERDIDO`, só na criatura copiada) e a biblioteca de origem recebe a
     perda. O personagem ligado grava na própria ficha pela Ficha dele, não por aqui. */
  /* Pelo TEXTO, e não pela identidade: o derivado muda a cada ação, e a mesma perda não pode ser despachada de novo a cada render. */
  const fundamentosAGravar = JSON.stringify(Object.entries(derivados)
    .filter(([, d]) => d?.tecnicaInata?.aRegistrar)
    .map(([id, d]) => [id, d.tecnicaInata.aRegistrar]));
  useEffect(() => {
    for (const [id, r] of JSON.parse(fundamentosAGravar)) despachar({ tipo: "REGISTRAR_FUNDAMENTO_PERDIDO", id, registro: { ...r, em: new Date().toISOString() } });
  }, [fundamentosAGravar, despachar]);
  const perdasDaBiblioteca = JSON.stringify((encontro?.combatentes ?? [])
    .filter((c) => !ehLigado(c) && c.ficha?.fundamentosPerdidos?.length)
    .map((c) => ({
      criaturaId: c.criaturaId, nome: c.nome,
      ficha: { id: c.ficha.id, name: c.ficha.name, rulesVersion: c.ficha.rulesVersion, fundamentosPerdidos: c.ficha.fundamentosPerdidos },
    })));
  const falhasDaBiblioteca = JSON.stringify(encontro?.fundamentosSemGravar ?? []);
  useEffect(() => {
    if (perdasDaBiblioteca === "[]") return;
    const r = sincronizarFundamentosNaBiblioteca(JSON.parse(perdasDaBiblioteca), undefined, namespaceDaBiblioteca);
    const bibliotecas = new Map(r.gravadas.map(({ sistema, namespace, biblioteca }) => [namespace ?? sistema, biblioteca]));
    for (const [sistema, biblioteca] of bibliotecas) onAtualizarBiblioteca?.(sistema, biblioteca);
    if (JSON.stringify(r.falhas) !== falhasDaBiblioteca) despachar({ tipo: "RESULTADO_FUNDAMENTOS_BIBLIOTECA", falhas: r.falhas });
  }, [perdasDaBiblioteca, falhasDaBiblioteca, onAtualizarBiblioteca, namespaceDaBiblioteca, despachar]);

  const derivado = useMemo(() => {
    if (!encontro || !mundo) return null;
    const ordem = ordenarPorIniciativa(encontro.combatentes);
    const resumos = {};
    for (const c of encontro.combatentes) {
      try { resumos[c.id] = resumoDoCombatente(c, { sessoes, derivados }); } catch { resumos[c.id] = null; }
    }
    const historico = historicoDoEncontro(mundo);
    const desatualizados = {};
    for (const c of encontro.combatentes) if (fichaNovaDe(c, inventario)) desatualizados[c.id] = true;
    return {
      ordem,
      desatualizados,
      elegiveis: ordem.filter(jogaTurno),
      ativo: combatenteDe(encontro, encontro.ativoId),
      validacao: validarInicio(encontro),
      total: encontro.combatentes.length,
      abatidos: encontro.combatentes.filter((c) => c.flags.abatido).length,
      derivados,
      erros: calculo.erros,
      divergencias: calculo.divergencias,
      resumos,
      historico,
      pedidos: encontro.pedidos ?? [],
    };
  }, [encontro, mundo, sessoes, derivados, calculo, inventario]);

  return { encontro, mundo, sessoes, fichas, inventario, derivado, acoes, aviso, limparAviso, vtt };
}

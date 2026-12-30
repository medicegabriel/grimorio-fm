/* A RÉGUA E A ÁREA AO VIVO NA SALA (autor, 2026-12-25). Enquanto alguém mede ou mira, os outros veem, com o nome de quem mede.

   O CAMINHO. Quem mede envia ao tópico dele (`sala:<id>:m:<conta>:<época dos Mestres>`), que só os Mestres leem. O aparelho do
   Mestre que calcula a visão confere, conta por conta, o que ela pode ver, e só então repassa ao tópico daquela conta
   (`sala:<id>:v:<conta>:<época da vista>:<época dos Mestres>`). Um jogador nunca escreve para outro, e o que não pode ser visto não
   sai do aparelho do Mestre. É o cliente que envia, sem gravação no banco (`pode_medir`, supabase/salas.sql).

   O QUE VAI. Os pontos da régua, ou o tipo, o tamanho, a origem e a direção da Área. Nome de token, texto e número de metros não
   vão: quem recebe refaz a conta, e tira o nome de quem mede da lista da Sala. A Área já colocada não vai.

   O QUE NÃO VAI A QUEM NÃO VÊ (`podeVerMedida`). A régua precisa ter todos os trechos na área da conta, e a Área todos os
   quadrados. Ponto da régua, ou origem da Área, em cima de token que a conta não recebe cala a medida ATÉ O FIM do gesto: se ela
   voltasse na casa seguinte, o buraco diria onde o token está. Só contam os tokens que QUEM MEDE conhece. Calar por um que nem ele
   vê contaria aos outros que há algo ali. Sem a vista de agora de quem mede, ninguém recebe.

   O FIM. Soltar, cancelar, trocar de ferramenta ou de piso e esconder a aba mandam o fim. Quem cai para de repetir, e a medida some
   em `SOME_EM_MS` na tela de todos. Parada por `PARADA_MS`, ela também sai, e volta quando mudar. */

import { celulasDoGabarito, TIPO_GABARITO } from "../systems/afty/encontros/vtt/ferramentas/gabaritos.js";

export const EVENTO_DA_MEDIDA = "medida";
export const RITMO_MS = 200; // 5 por segundo
export const REPETIR_MS = 1200;
export const SOME_EM_MS = 4000;
export const PARADA_MS = 60_000;
export const TETO_DE_PONTOS = 24;
export const TETO_DE_REPASSES = 12; // por segundo e por pessoa
const TETO_DE_METROS = 120;
const TETO_DE_PX = 1e6;
const VALE_A_ORDEM_MS = 30_000; // depois disso, o relógio de quem mede pode ter voltado, e a contagem recomeça
const TIPOS = new Set(Object.values(TIPO_GABARITO));

const RELOGIO = Object.freeze({
  agora: () => Date.now(),
  aCada: (fn, ms) => { const t = setInterval(fn, ms); return () => clearInterval(t); },
});

/* ---------- a medida ---------- */

const px = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= TETO_DE_PX;
const id = (v) => typeof v === "string" && v.length > 0 && v.length <= 120;
const cem = (v) => Math.round(v * 100) / 100;

/** A medida só com o que ela pode ter, ou null. Vale para a que sai e para a que chega: quem envia pode ser qualquer um. */
export function normalizarMedida(m) {
  if (!m || typeof m !== "object" || !id(m.cenaId) || !id(m.piso)) return null;
  const base = { tipo: m.tipo, cenaId: m.cenaId, piso: m.piso };
  if (m.tipo === "regua") {
    const p = m.pontos;
    if (!Array.isArray(p) || p.length < 2 || p.length > TETO_DE_PONTOS || !p.every((q) => Array.isArray(q) && q.length === 2 && q.every(px))) return null;
    return { ...base, pontos: p.map((q) => q.map(cem)) };
  }
  if (m.tipo !== "area" || !TIPOS.has(m.forma) || !(m.tamanhoM > 0 && m.tamanhoM <= TETO_DE_METROS)) return null;
  const o = m.origem;
  if (!o || ![o.c, o.l, o.lado].every((v) => Number.isInteger(v) && Math.abs(v) <= TETO_DE_PX) || o.lado < 1 || o.lado > 200) return null;
  if (m.ate && !(px(m.ate.x) && px(m.ate.y))) return null;
  const comMira = m.forma === TIPO_GABARITO.CONE || m.forma === TIPO_GABARITO.LINHA;
  if (comMira && !m.ate) return null;
  return { ...base, forma: m.forma, tamanhoM: m.tamanhoM, origem: { c: o.c, l: o.l, lado: o.lado }, ate: comMira ? { x: cem(m.ate.x), y: cem(m.ate.y) } : null };
}

/* ---------- quem pode ver ---------- */

function dentroDosAneis(aneis, x, y) {
  let dentro = false;
  for (const anel of aneis ?? []) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [[ax, ay], [bx, by]] = [anel[i], anel[j]];
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro;
    }
  }
  return dentro;
}

/**
 * Se uma conta pode ver a medida inteira: "sim", "nao" (algum pedaço fora da área dela) ou "token" (aponta um token que ela não
 * recebe). `aneis` é a área da conta, `recebe` os ids que ela recebe, `tokens` os do piso `{ id, x, y, lado }` e `conhece(id)` diz se
 * quem mede sabe do token.
 */
export function podeVerMedida(medida, { aneis, recebe, tokens = [], grade, conhece = () => true }) {
  const t = grade?.celulaPx > 0 ? grade.celulaPx : 0;
  if (!t || !aneis?.length) return "nao";
  const [dx, dy] = [grade.deslocX || 0, grade.deslocY || 0];
  const ocultos = tokens.filter((k) => !recebe.has(k.id) && conhece(k.id));
  const toca = (x0, y0, x1, y1) => ocultos.some((k) => {
    const m = ((k.lado > 0 ? k.lado : 1) * t) / 2;
    return x1 >= k.x - m && x0 <= k.x + m && y1 >= k.y - m && y0 <= k.y + m;
  });
  if (medida.tipo === "regua") {
    if (medida.pontos.some(([x, y]) => toca(x, y, x, y))) return "token";
    for (let i = 1; i < medida.pontos.length; i++) {
      const [[ax, ay], [bx, by]] = [medida.pontos[i - 1], medida.pontos[i]];
      const partes = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (t / 4)));
      if (partes > 4000) return "nao";
      for (let k = 0; k <= partes; k++) if (!dentroDosAneis(aneis, ax + ((bx - ax) * k) / partes, ay + ((by - ay) * k) / partes)) return "nao";
    }
    return "sim";
  }
  const { c, l, lado } = medida.origem;
  // O Quadrado é a própria origem: conta o centro dele, e não o que está dentro. A folga tira o vizinho que só encosta.
  const meio = medida.forma === TIPO_GABARITO.QUADRADO ? lado / 2 : 0.05;
  if (toca(dx + (c + meio) * t, dy + (l + meio) * t, dx + (c + lado - meio) * t, dy + (l + lado - meio) * t)) return "token";
  const r = celulasDoGabarito({ tipo: medida.forma, origem: medida.origem, ate: medida.ate, tamanhoM: medida.tamanhoM }, grade);
  if (!r.ok || !r.celulas.length) return "nao";
  for (let i = 0; i < lado; i++) for (let j = 0; j < lado; j++) if (!dentroDosAneis(aneis, dx + (c + i + 0.5) * t, dy + (l + j + 0.5) * t)) return "nao";
  return r.celulas.every((q) => dentroDosAneis(aneis, dx + (q.c + 0.5) * t, dy + (q.l + 0.5) * t)) ? "sim" : "nao";
}

/* ---------- a loja ---------- */

/**
 * `abrir(topico, { aoReceber, aoEntrar })` devolve a promessa de `{ enviar(payload), sair() }`. `membros()` é o do retrato e `online()`
 * a lista de contas presentes. `olhos` é do Mestre que projeta: `vistaDe(conta, cenaId, piso)` -> `{ aneis, recebe, epoca } | null` e
 * `tokensEm(cenaId, piso)` -> `{ grade, tokens }`. Sem o mandato `vistaDe` só devolve null, e nada é repassado.
 */
export function criarMedidasDaSala({ salaId, conta, mestre, abrir, membros, online, nomeDe, olhos = () => null, relogio = RELOGIO }) {
  const canais = new Map(); // tópico -> { canal, dentro, espera }
  const vivas = new Map(); // conta -> { medida, texto, ate }
  const ordens = new Map(); // conta -> { n, em }
  const repasses = new Map(); // conta -> { calados, vendo, janela, usados }
  const ouvintes = new Set();
  let lista = [];
  let epoca = null;
  let desligado = false;
  let n = 0;

  const membro = (c) => { const m = membros()?.[c]; return m && !m.removido_em ? m : null; };
  const ehMestre = (c) => membro(c)?.papel === "mestre";
  const presentes = () => (online() ?? []).filter((c) => c !== conta && membro(c));
  const meuTopico = (c) => `sala:${salaId}:m:${c}:${epoca}`;
  const topicoDaVista = (c) => `sala:${salaId}:v:${c}:${Number(membro(c)?.epoca_vista) || 0}:${epoca}`;

  /* ---- os canais ---- */

  function entrar(topico, aoReceber = null) {
    const c = { canal: null, dentro: false, espera: null };
    canais.set(topico, c);
    const minha = () => canais.get(topico) === c;
    abrir(topico, {
      aoReceber: (p) => { if (minha()) aoReceber?.(p); },
      aoEntrar: () => {
        if (!minha()) return;
        c.dentro = true;
        // O que esperava o canal só vale se ainda for de agora.
        if (c.espera && relogio.agora() - c.espera.em < SOME_EM_MS) c.canal?.enviar(c.espera.payload);
        if (c.canal) c.espera = null;
      },
    }).then((canal) => {
      if (!minha()) { canal.sair(); return; }
      c.canal = canal;
      if (c.dentro && c.espera) { canal.enviar(c.espera.payload); c.espera = null; }
    }).catch((e) => { console.warn("[sala] medida ao vivo", e?.codigo ?? e?.message ?? e); });
    return c;
  }
  function enviar(topico, payload) {
    if (!payload.m && !canais.has(topico)) return; // o fim não abre canal
    const c = canais.get(topico) ?? entrar(topico);
    if (c.dentro && c.canal) c.canal.enviar(payload);
    else c.espera = { payload, em: relogio.agora() };
  }
  const largar = (topico) => { const c = canais.get(topico); canais.delete(topico); c?.canal?.sair(); };

  /** Confere os canais com a época de agora e com quem está na Sala. Quem escuta fica sempre aberto, e o de envio abre no primeiro uso. */
  function ajustar(novaEpoca = epoca) {
    if (desligado) return;
    epoca = novaEpoca;
    const escuta = epoca === null ? [] : mestre
      ? Object.keys(membros() ?? {}).filter((c) => c !== conta && membro(c)).map((c) => [meuTopico(c), (p) => receberDe(c, p)])
      : membro(conta) ? [[topicoDaVista(conta), (p) => receberDe(p?.de, p)]] : [];
    const validos = new Set(escuta.map(([t]) => t));
    if (epoca !== null) {
      validos.add(meuTopico(conta));
      if (mestre) for (const c of Object.keys(membros() ?? {})) if (membro(c) && !ehMestre(c)) validos.add(topicoDaVista(c));
    }
    for (const t of [...canais.keys()]) if (!validos.has(t)) largar(t);
    for (const [t, fn] of escuta) if (!canais.has(t)) entrar(t, fn);
    let mudou = false;
    for (const c of [...vivas.keys()]) if (!membro(c)) mudou = tirar(c) || mudou;
    if (mudou) avisar();
  }

  /* ---- o que chega ---- */

  function avisar() {
    lista = [...vivas].map(([c, v]) => ({ conta: c, nome: nomeDe(c), medida: v.medida }));
    for (const fn of [...ouvintes]) { try { fn(); } catch (e) { console.warn("[sala] medida ao vivo", e); } }
  }
  function tirar(c) {
    repassar(c, ordens.get(c)?.n ?? 0, null);
    return vivas.delete(c);
  }
  function receberDe(de, payload) {
    if (desligado || !id(de) || de === conta || !membro(de) || !Number.isSafeInteger(payload?.n)) return;
    const agora = relogio.agora();
    const antes = ordens.get(de);
    if (antes && payload.n <= antes.n && agora - antes.em < VALE_A_ORDEM_MS) return; // atrasada: não revive o que acabou
    const medida = payload.m === null ? null : normalizarMedida(payload.m);
    if (payload.m !== null && !medida) return;
    ordens.set(de, { n: payload.n, em: agora });
    if (!medida) { if (tirar(de)) avisar(); return; }
    repassar(de, payload.n, medida);
    const texto = JSON.stringify(medida);
    const igual = vivas.get(de)?.texto === texto;
    vivas.set(de, { medida, texto, ate: agora + SOME_EM_MS });
    if (!igual) avisar();
  }

  /* ---- o repasse, só no aparelho que calcula a visão ---- */

  function repassar(de, ordem, medida) {
    if (!mestre || epoca === null) return;
    const agora = relogio.agora();
    const r = repasses.get(de) ?? { calados: new Set(), vendo: new Set(), janela: 0, usados: 0 };
    if (!medida && !repasses.has(de)) return;
    repasses.set(de, r);
    if (medida) {
      if (agora - r.janela >= 1000) Object.assign(r, { janela: agora, usados: 0 });
      if (++r.usados > TETO_DE_REPASSES) return;
    }
    const o = medida && olhos();
    const daMesa = o?.tokensEm(medida.cenaId, medida.piso) ?? null;
    const deMestre = ehMestre(de);
    const doAutor = o && !deMestre ? o.vistaDe(de, medida.cenaId, medida.piso) : null;
    // Sem a vista de agora de quem mede não se sabe que tokens ele conhece, e então ninguém recebe.
    const sabe = deMestre || (!!doAutor && doAutor.epoca === (Number(membro(de)?.epoca_vista) || 0));
    const conhece = (t) => deMestre || doAutor.recebe.has(t);
    const la = new Set(presentes());
    for (const c of new Set([...la, ...r.vendo])) {
      if (c === de || ehMestre(c) || !membro(c)) { r.vendo.delete(c); continue; }
      const v = daMesa && sabe && la.has(c) && !r.calados.has(c) ? o.vistaDe(c, medida.cenaId, medida.piso) : null;
      const pode = v && v.epoca === (Number(membro(c).epoca_vista) || 0) ? podeVerMedida(medida, { ...v, ...daMesa, conhece }) : "nao";
      if (pode === "token") r.calados.add(c);
      if (pode === "sim") {
        r.vendo.add(c);
        enviar(topicoDaVista(c), { de, n: ordem, m: medida });
      } else if (r.vendo.delete(c)) enviar(topicoDaVista(c), { de, n: ordem, m: null });
    }
    if (!medida) repasses.delete(de);
  }

  /* ---- o que esta tela mede ---- */

  const minha = { atual: null, texto: null, sujo: false, saiu: false, enviadaEm: -Infinity, mudouEm: 0, dormindo: false };
  function mandar(medida) {
    n = Math.max(n + 1, relogio.agora());
    if (medida) { minha.enviadaEm = relogio.agora(); minha.sujo = false; }
    minha.saiu = !!medida;
    if (presentes().some(ehMestre)) enviar(meuTopico(conta), { n, m: medida });
    repassar(conta, n, medida);
  }
  const calar = () => { if (minha.saiu) mandar(null); minha.sujo = false; };
  /** O que esta tela mede agora, ou null. Igual ao de antes não faz nada. */
  function medir(m) {
    if (desligado) return;
    const medida = normalizarMedida(m);
    const texto = medida && JSON.stringify(medida);
    if (texto === minha.texto) return;
    Object.assign(minha, { atual: medida, texto, mudouEm: relogio.agora(), dormindo: false });
    if (!medida) { calar(); return; }
    minha.sujo = true;
    if (relogio.agora() - minha.enviadaEm >= RITMO_MS) bater();
  }
  function bater() {
    const agora = relogio.agora();
    if (minha.atual && epoca !== null && !minha.dormindo) {
      if (agora - minha.mudouEm >= PARADA_MS || globalThis.document?.visibilityState === "hidden") {
        minha.dormindo = true;
        calar();
      } else if (minha.sujo ? agora - minha.enviadaEm >= RITMO_MS : agora - minha.enviadaEm >= REPETIR_MS) mandar(minha.atual);
    }
    let mudou = false;
    for (const [c, v] of [...vivas]) if (v.ate <= agora) mudou = tirar(c) || mudou;
    if (mudou) avisar();
  }
  const pararDeBater = relogio.aCada(bater, RITMO_MS / 2);
  const escondeu = () => { if (globalThis.document.visibilityState === "hidden") bater(); };
  globalThis.document?.addEventListener?.("visibilitychange", escondeu);

  return {
    ajustar,
    medir,
    ler: () => lista,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    desligar() {
      if (desligado) return;
      calar();
      desligado = true;
      pararDeBater();
      globalThis.document?.removeEventListener?.("visibilitychange", escondeu);
      for (const t of [...canais.keys()]) largar(t);
      ouvintes.clear();
    },
  };
}

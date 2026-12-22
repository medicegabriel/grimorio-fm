/* VTT dos Encontros, AS EXECUÇÕES DE MACRO NO ENCONTRO (T-46, 2026-12-21).

   O intérprete (./macros.js) não guarda nada. Este módulo é quem guarda, no próprio Encontro, o que é preciso para retomar e
   desfazer uma execução, dispara as macros de evento no mesmo passo da ação que gerou o evento, e traz as peças puras da Sala
   (o gravador por `gravar_operacao` e a leitura do registro a partir das linhas de `sala_operacoes`).

   ============================================================
   O QUE O ENCONTRO GUARDA (`encontro.macros`)
   ============================================================
   { lista, eventos, seq, execucoes }
   - `lista`: as macros do Mestre neste Encontro (`normalizarMacro`, teto MACROS_MAX). A Explosão em Área não mora aqui: a tela a
     monta na hora com os valores do formulário.
   - `eventos`: as macros de evento só disparam com ele ligado (o Mestre liga na tela).
   - `seq`: o contador do `opId` local dos lances (`ev_<seq>`), para o id do evento ser o mesmo quando a ação é relida.
   - `execucoes`: as últimas EXECUCOES_MAX execuções, cada uma `{ idExecucao, macroId, versao, nome, origem, gatilho, autor, em,
     parametros, contexto, passos, estado, erro, desfeitas, desfeita, macro }`. `passos` é o registro de C-12 (o resultado de
     cada passo, as operações medidas COM o delta): é ele que desfaz a execução inteira quando a pilha do Mestre (teto 50) e o
     histórico do alvo já não a guardam. `contexto` guarda só a parte da escolha que não sai do mapa (alvos, token, ponto,
     origem, ate). O todo tem teto de bytes (EXECUCOES_BYTES_MAX), e a mais velha já concluída sai primeiro.
   O Encontro duplicado não leva as execuções (`semExecucoes`), e o documento que vai à Sala não leva nada disto
   (sala-lance.js): na Sala a fonte do registro são as linhas de `sala_operacoes`, e a lista do Mestre espera T-47.

   ============================================================
   OS EVENTOS LOCAIS
   ============================================================
   `lanceLocal(antes, depois, seq)`: os eventos de uma ação do aparelho, na forma do lance (C-18) com `opId: ev_<seq>`.
   O turno que passa dá `fimDoTurno` (de quem saiu) e `inicioDoTurno` (de quem entrou), a rodada nova dá `novaRodada`, a operação
   nova no Registro dá `operacaoAplicada` e o pedido novo dá `pedidoCriado`. A operação de uma macro (id com `#`) não gera
   evento: macro não dispara macro. Os eventos de sistema (`comecar`, `turno`, ...) entram também, para a posição ser a da Sala.

   PERMISSÕES. Só o Mestre executa macro de evento (C-14). A execução manual roda com as permissões de quem clicou, pelo
   intérprete. */

import { executarMacro, desfazerExecucao, execucoesDoLance, idDoDesfazer, AVISOS_DA_MACRO } from "./macros.js";
import { normalizarMacro, normalizarExecucao, idDaExecucao, GATILHO_MANUAL } from "./contrato-macro.js";

export const MACROS_MAX = 32;
export const EXECUCOES_MAX = 20;
export const EXECUCOES_BYTES_MAX = 512 * 1024;
export const ESTADO_EXECUCAO = Object.freeze({ CONCLUIDA: "concluida", INTERROMPIDA: "interrompida", DESFEITA: "desfeita" });

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const clonar = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const bytes = (v) => new TextEncoder().encode(JSON.stringify(v ?? null)).length;
const idCurto = (v) => (typeof v === "string" && v && v.length <= 600 && v !== "__proto__" ? v : null);

/* ============================================================ */
/* O QUE O ENCONTRO GUARDA                                       */
/* ============================================================ */

/* Só a parte do contexto que não sai do mapa na hora: quem estava escolhido e onde foi o clique. */
function contextoGuardado(contexto) {
  const c = ehObjeto(contexto) ? contexto : {};
  const ponto = (p) => (ehObjeto(p) && Number.isFinite(p.c) && Number.isFinite(p.l) ? { c: p.c, l: p.l, ...(Number.isFinite(p.lado) ? { lado: p.lado } : {}) } : null);
  const out = {};
  if (Array.isArray(c.alvos)) out.alvos = c.alvos.filter((a) => typeof a === "string").slice(0, 200);
  if (typeof c.token === "string") out.token = c.token;
  for (const k of ["ponto", "origem", "ate"]) { const p = ponto(c[k]); if (p) out[k] = p; }
  return out;
}

function normalizarRegistro(bruto) {
  if (!ehObjeto(bruto)) return null;
  const base = normalizarExecucao(bruto);
  if (!base) return null;
  const desfeitas = [...new Set((Array.isArray(bruto.desfeitas) ? bruto.desfeitas : []).filter((x) => typeof x === "string"))];
  return {
    idExecucao: base.idExecucao,
    macroId: idCurto(bruto.macroId),
    versao: Number.isInteger(bruto.versao) ? bruto.versao : null,
    nome: typeof bruto.nome === "string" ? bruto.nome.slice(0, 80) : "",
    origem: idCurto(bruto.origem),
    gatilho: typeof bruto.gatilho === "string" ? bruto.gatilho : GATILHO_MANUAL,
    autor: ehObjeto(bruto.autor) ? clonar(bruto.autor) : null,
    em: Number.isFinite(bruto.em) ? bruto.em : 0,
    parametros: ehObjeto(bruto.parametros) ? clonar(bruto.parametros) : {},
    contexto: contextoGuardado(bruto.contexto),
    passos: base.passos,
    estado: Object.values(ESTADO_EXECUCAO).includes(bruto.estado) ? bruto.estado : ESTADO_EXECUCAO.INTERROMPIDA,
    erro: typeof bruto.erro === "string" ? bruto.erro : null,
    desfeitas,
    desfeita: bruto.desfeita === true,
    macro: normalizarMacro(bruto.macro),
  };
}

/** `encontro.macros` normalizado: `{ lista, eventos, seq, execucoes }`. */
export function macrosDoEncontro(encontro) {
  const b = ehObjeto(encontro?.macros) ? encontro.macros : {};
  const vistas = new Set();
  const lista = [];
  for (const m of Array.isArray(b.lista) ? b.lista : []) {
    const n = normalizarMacro(m);
    if (!n || vistas.has(n.id) || lista.length >= MACROS_MAX) continue;
    vistas.add(n.id);
    lista.push(n);
  }
  const execucoes = [];
  const ids = new Set();
  for (const e of Array.isArray(b.execucoes) ? b.execucoes : []) {
    const n = normalizarRegistro(e);
    if (!n || ids.has(n.idExecucao)) continue;
    ids.add(n.idExecucao);
    execucoes.push(n);
  }
  return { lista, eventos: b.eventos === true, seq: Number.isInteger(b.seq) && b.seq >= 0 ? b.seq : 0, execucoes };
}

/* Guarda as execuções com os dois tetos. A recém-gravada nunca sai, e as concluídas ou desfeitas mais velhas saem primeiro. */
function comTetos(execucoes, manter) {
  let lista = [...execucoes].sort((a, b) => b.em - a.em);
  const podeSair = (e) => e.idExecucao !== manter;
  const ordemDeSaida = () => [...lista].filter(podeSair)
    .sort((a, b) => (a.estado === ESTADO_EXECUCAO.INTERROMPIDA) - (b.estado === ESTADO_EXECUCAO.INTERROMPIDA) || a.em - b.em);
  while (lista.length > EXECUCOES_MAX || (bytes(lista) > EXECUCOES_BYTES_MAX && lista.length > 1)) {
    const sai = ordemDeSaida()[0];
    if (!sai) break;
    lista = lista.filter((e) => e !== sai);
  }
  return lista;
}

/** O Encontro com `macros` trocado (normalizado, com os tetos). */
export function comMacros(encontro, macros, { manter = null } = {}) {
  const m = macrosDoEncontro({ macros });
  return { ...encontro, macros: { ...m, execucoes: comTetos(m.execucoes, manter) } };
}

/** O Encontro com uma execução gravada (nova ou substituindo a de mesmo id). */
export function comExecucao(encontro, registro) {
  const atual = macrosDoEncontro(encontro);
  const n = normalizarRegistro(registro);
  if (!n) return encontro;
  const execucoes = [n, ...atual.execucoes.filter((e) => e.idExecucao !== n.idExecucao)];
  return comMacros(encontro, { ...atual, execucoes }, { manter: n.idExecucao });
}

/** A execução guardada, ou null. */
export const execucaoGuardada = (encontro, idExecucao) => macrosDoEncontro(encontro).execucoes.find((e) => e.idExecucao === idExecucao) ?? null;

/** O Encontro sem as execuções (a cópia de `duplicarEncontro`): as macros e a chave de eventos ficam. */
export function semExecucoes(encontro) {
  if (!ehObjeto(encontro?.macros)) return encontro;
  const { execucoes: _e, seq: _s, ...resto } = encontro.macros;
  return { ...encontro, macros: resto };
}

/* ============================================================ */
/* O CLIQUE                                                      */
/* ============================================================ */

/** O `opId` do clique de uma macro manual: curto e no alfabeto da Sala (`[A-Za-z0-9_:.-]`). */
export function idDoClique({ agora = Date.now, rng = Math.random } = {}) {
  const sorte = Math.floor(rng() * 36 ** 6).toString(36).padStart(6, "0");
  return `clq_${Math.max(0, Math.floor(agora())).toString(36)}_${sorte}`;
}

/* ============================================================ */
/* EXECUTAR, RETOMAR E DESFAZER NO ENCONTRO                      */
/* ============================================================ */

/* O registro guardado a partir do resultado do intérprete. */
function registroDe(r, { macro, origem, autor, em, contexto, anterior }) {
  const m = normalizarMacro(macro);
  return {
    idExecucao: r.idExecucao,
    macroId: m?.id ?? null,
    versao: m?.versao ?? null,
    nome: m?.nome || m?.id || "",
    origem,
    gatilho: m?.gatilho ?? GATILHO_MANUAL,
    autor,
    em: anterior?.em ?? em,
    parametros: r.parametros ?? anterior?.parametros ?? {},
    contexto: contextoGuardado(contexto ?? anterior?.contexto),
    passos: r.execucao?.passos ?? anterior?.passos ?? [],
    estado: r.ok ? ESTADO_EXECUCAO.CONCLUIDA : ESTADO_EXECUCAO.INTERROMPIDA,
    erro: r.ok ? null : r.erro ?? null,
    desfeitas: anterior?.desfeitas ?? [],
    desfeita: false,
    macro: m,
  };
}

/**
 * Executa (ou reexecuta) uma macro no Encontro e guarda o registro. `args`: `{ macro, origem, autor, parametros?, contexto?, gravar? }`.
 * `gravar` (síncrono) troca o gravador em memória pelo de quem chama: a Sala usa `executarMacroAssincrona` com
 * `gravadorDaSala` e guarda com `comExecucao` (a ligação viva espera T-32).
 * A execução que o Encontro já guarda com o mesmo id volta pelos passos gravados (o reenvio não repete nada). A execução que
 * não passa da conferência (macro inválida, expressão, origem) não é guardada. Devolve o retorno de `executarMacro`, com o
 * mundo que já traz o registro.
 */
export function executarNoEncontro(mundo, args = {}, ctx = {}) {
  const { macro, origem, autor, parametros = {}, contexto = {}, gravar = null } = args;
  const m = normalizarMacro(macro);
  const idPrevisto = idDaExecucao(origem, m);
  const anterior = idPrevisto ? execucaoGuardada(mundo?.encontro, idPrevisto) : null;
  const r = executarMacro(mundo, {
    macro: m ?? macro, origem, autor, parametros, contexto, execucao: anterior, ...(typeof gravar === "function" ? { gravar } : {}),
  }, ctx);
  if (!r.idExecucao || (!r.execucao && !r.ok)) return r;
  const em = (ctx.agora ?? Date.now)();
  const encontro = comExecucao(r.mundo.encontro, registroDe(r, { macro: m, origem, autor, em, contexto, anterior }));
  return { ...r, mundo: { ...r.mundo, encontro } };
}

/**
 * Retoma uma execução guardada (a interrompida, ou a reexecução de qualquer uma): a mesma macro do registro, os mesmos
 * parâmetros e os passos gravados como repetidos. O mapa de agora entra por `contexto` (tokens e grade), e a escolha guardada
 * vence. Devolve o retorno de `executarNoEncontro`, ou `{ ok: false, erro }`.
 */
export function retomarNoEncontro(mundo, idExecucao, autor, ctx = {}, { contexto = {}, gravar = null } = {}) {
  const e = execucaoGuardada(mundo?.encontro, idExecucao);
  if (!e) return { mundo, ok: false, erro: "Execução Ausente" };
  if (e.desfeita) return { mundo, ok: false, erro: AVISOS_DA_MACRO.EXECUCAO_DESFEITA };
  if (!e.macro) return { mundo, ok: false, erro: AVISOS_DA_MACRO.MACRO_INVALIDA };
  return executarNoEncontro(mundo, {
    macro: e.macro, origem: e.origem, autor: autor?.papel === "mestre" && e.autor?.combatente ? { ...autor, combatente: e.autor.combatente } : autor, parametros: e.parametros, contexto: { ...contexto, ...e.contexto }, gravar,
  }, ctx);
}

/**
 * Desfaz a execução inteira a partir do registro guardado (T-46): passa do teto de 50 da pilha do Mestre, e uma segunda vez
 * não faz nada. A execução fica marcada como desfeita, e reexecutar o mesmo id é recusado. Devolve o retorno de
 * `desfazerExecucao`, com o mundo que já traz a marca.
 */
export function desfazerNoEncontro(mundo, idExecucao, autor, ctx = {}) {
  const e = execucaoGuardada(mundo?.encontro, idExecucao);
  const r = desfazerExecucao(mundo, idExecucao, autor, ctx, { execucao: e });
  if (!r.ok || !e) return r;
  const desfeitas = [...new Set([...e.desfeitas, ...(r.desfeitas ?? [])])];
  const encontro = comExecucao(r.mundo.encontro, { ...e, desfeitas, desfeita: true, estado: ESTADO_EXECUCAO.DESFEITA });
  return { ...r, mundo: { ...r.mundo, encontro } };
}

/* ============================================================ */
/* OS EVENTOS LOCAIS E AS MACROS DE EVENTO                       */
/* ============================================================ */

const ATIVO = "ativo";
const FINALIZADO = "finalizado";

/**
 * Os eventos de uma ação local, na forma do lance (C-18): `{ opId, eventos: [{ tipo, dados }] }`, ou null sem evento.
 * A ordem é a dos eventos de sistema (a mesma de `eventosEntre`, sala-lance.js) seguida dos de macro.
 */
export function lanceLocal(antes, depois, seq) {
  if (!ehObjeto(antes) || !ehObjeto(depois)) return null;
  const eventos = [];
  const statusMudou = antes.status !== depois.status;
  if (statusMudou) {
    const reabriu = antes.status === FINALIZADO && depois.status !== FINALIZADO;
    if (reabriu) eventos.push({ tipo: "reabrir", dados: { rodada: depois.rodada } });
    else if (depois.status === ATIVO) eventos.push({ tipo: "comecar", dados: { rodada: depois.rodada } });
    if (depois.status === FINALIZADO) eventos.push({ tipo: "encerrar", dados: { rodada: depois.rodada } });
  }
  const rodadaNova = depois.status === ATIVO && antes.status === ATIVO && depois.rodada !== antes.rodada;
  if (rodadaNova) eventos.push({ tipo: "rodada", dados: { rodada: depois.rodada } });
  const turnoNovo = depois.ativoId && depois.ativoId !== antes.ativoId;
  if (turnoNovo) eventos.push({ tipo: "turno", dados: { rodada: depois.rodada, combatente: depois.ativoId } });
  // Os de macro (C-14).
  if (turnoNovo && antes.ativoId && antes.status === ATIVO) eventos.push({ tipo: "fimDoTurno", dados: { combatente: antes.ativoId, rodada: antes.rodada } });
  if (rodadaNova) eventos.push({ tipo: "novaRodada", dados: { rodada: depois.rodada } });
  if (turnoNovo && depois.status === ATIVO) eventos.push({ tipo: "inicioDoTurno", dados: { combatente: depois.ativoId, rodada: depois.rodada } });
  const vistos = new Set((antes.log ?? []).map((l) => l?.id));
  const novas = (depois.log ?? []).filter((l) => l?.id && !vistos.has(l.id) && typeof l.operacaoId === "string").reverse();
  for (const l of novas) {
    if (l.operacaoId.includes("#") || l.pedido) continue;
    eventos.push({ tipo: "operacaoAplicada", dados: { operacaoId: l.operacaoId, combatente: l.combatenteId ?? null } });
  }
  const pedidosAntes = new Set((antes.pedidos ?? []).map((p) => p?.id));
  for (const p of depois.pedidos ?? []) {
    if (!p?.id || pedidosAntes.has(p.id) || p.id.includes("#")) continue;
    eventos.push({ tipo: "pedidoCriado", dados: { operacaoId: p.id, combatente: p.alvo ?? null } });
  }
  if (!eventos.length) return null;
  return { opId: `ev_${seq}`, eventos };
}

/**
 * Depois de uma ação do aparelho: com as macros de evento ligadas, as execuções que os eventos dela disparam rodam no mesmo
 * mundo, com o `opId` local do lance, e ficam guardadas. Só o Mestre. `saida` é o retorno da ação (`{ mundo, ... }`), e a
 * volta é a mesma saída com o mundo novo e `macros: [resultados]`. Sem macro de evento, devolve `saida` como veio.
 * `ctxDe(mundo)` dá o contexto das operações (os derivados de agora). `contextoDoEvento(evento)` dá o do mapa (tokens, grade).
 */
export function comMacrosDeEvento(antes, saida, { autor, ctxDe, contextoDoEvento = null } = {}) {
  const depois = saida?.mundo;
  if (!depois?.encontro || !antes?.encontro || depois === antes || autor?.papel !== "mestre") return saida;
  const m = macrosDoEncontro(depois.encontro);
  if (!m.eventos || !m.lista.some((x) => x.gatilho !== GATILHO_MANUAL)) return saida;
  const lance = lanceLocal(antes.encontro, depois.encontro, m.seq);
  if (!lance) return saida;
  let mundo = { ...depois, encontro: { ...depois.encontro, macros: { ...depois.encontro.macros, seq: m.seq + 1 } } };
  const concluidas = m.execucoes.map((e) => e.idExecucao);
  const resultados = [];
  for (const { evento, macro } of execucoesDoLance(lance, m.lista, { encontroId: depois.encontro.id ?? null, autor, concluidas })) {
    const combatente = evento.dados?.combatente ?? null;
    const contexto = {
      ...(combatente ? { token: combatente, alvos: [combatente] } : {}),
      ...(typeof contextoDoEvento === "function" ? contextoDoEvento(evento) ?? {} : {}),
    };
    const r = executarNoEncontro(mundo, { macro, origem: evento.id, autor, parametros: {}, contexto }, ctxDe(mundo));
    resultados.push(r);
    mundo = r.mundo ?? mundo;
  }
  return { ...saida, mundo, macros: resultados };
}

/* ============================================================ */
/* A SALA (as peças puras; a ligação viva espera T-32)           */
/* ============================================================ */

/**
 * O `gravar` do intérprete pela RPC `gravar_operacao` (src/nuvem/sala-rede.js, `gravarOperacao(sala, especie, dados,
 * escondida)`). O id do passo vai em `dados.id`, o repetido devolve o que o primeiro Mestre gravou, e o erro vira a queda.
 */
export function gravadorDaSala(gravarOperacao, salaId) {
  return async (opId, resultado, { especie, escondida = false } = {}) => {
    try {
      const linha = await gravarOperacao(salaId, especie, { ...resultado, id: opId }, escondida);
      if (!linha) return { erro: AVISOS_DA_MACRO.GRAVACAO_FALHOU };
      return linha.repetido ? { resultado: linha.dados, repetido: true } : { resultado, repetido: false };
    } catch (e) {
      return { erro: e?.message || AVISOS_DA_MACRO.GRAVACAO_FALHOU };
    }
  };
}

/** O padrão do LIKE para as linhas de uma execução: `_`, `%` e a barra escapados (o id do passo tem `_`). */
export const padraoDaExecucao = (idExecucao) => `${String(idExecucao).replace(/[\\%_]/g, (c) => `\\${c}`)}:%`;

/**
 * O registro de uma execução a partir das linhas de `sala_operacoes` (`{ operacao_id, especie, dados }`), para outro Mestre
 * retomar ou desfazer sem repetir nada: os passos gravados (o pedido volta com o campo `pedido`, que o SQL tira), a macro do
 * primeiro registro, os parâmetros e as operações já desfeitas (os Desfazer gravados com `desfaz` apontando para ela).
 */
export function execucaoDasLinhas(linhas, idExecucao) {
  const prefixo = `${idExecucao}:`;
  const passos = [];
  let abertura = null; // a linha escondida do Mestre, com a definição e os parâmetros (não é passo)
  const desfeitas = new Set();
  const ordenadas = [...(Array.isArray(linhas) ? linhas : [])].sort((a, b) => (a?.seq ?? 0) - (b?.seq ?? 0));
  for (const l of ordenadas) {
    const id = l?.operacao_id;
    const dados = ehObjeto(l?.dados) ? l.dados : null;
    if (!dados || typeof id !== "string") continue;
    if (l.especie === "operacao" && dados.tipo === "desfazer" && typeof dados.desfaz === "string" && dados.desfaz.startsWith(prefixo)) {
      desfeitas.add(dados.desfaz);
      continue;
    }
    if (!id.startsWith(prefixo)) continue;
    if (dados.abertura === true) { abertura = dados; continue; }
    const resultado = l.especie === "pedido" ? { ...dados, pedido: { estado: "pendente", em: dados.quando ?? null } } : dados;
    passos.push({ opId: id, resultado });
  }
  const base = normalizarExecucao({ idExecucao, passos });
  if (!base) return null;
  // Em qualquer linha, e não só na primeira: na Sala a operação entra antes da Escolha, que é quem traz os dois. Por último a
  // `entrada.macro` da operação: as linhas de um jogador, e as gravadas antes de 2026-12-22.
  const lidos = [abertura, ...base.passos.map((p) => p.resultado)];
  const doMeta = (campo) => lidos.map((r) => r?.entrada?.macro?.[campo]).find(Boolean);
  const macro = normalizarMacro(lidos.map((r) => r?.macro).find(Boolean) ?? doMeta("definicao"));
  const parametros = lidos.map((r) => r?.parametros).find(Boolean) ?? doMeta("parametros") ?? {};
  return { ...base, macro, parametros, desfeitas: [...desfeitas], macroId: macro?.id ?? null, versao: macro?.versao ?? null };
}

/**
 * Lê da Sala o registro de uma execução. `lerTabela` é o de src/nuvem/sala-rede.js (a RLS deixa o Mestre ler todas as linhas).
 * Duas leituras: os passos pelo prefixo do id e os Desfazer pelo `desfaz`.
 */
export async function lerExecucaoDaSala(lerTabela, salaId, idExecucao) {
  const padrao = padraoDaExecucao(idExecucao);
  const [passos, desfazer] = await Promise.all([
    lerTabela("sala_operacoes", salaId, { filtro: (q) => q.like("operacao_id", padrao), ordem: "seq" }),
    lerTabela("sala_operacoes", salaId, { filtro: (q) => q.eq("especie", "operacao").like("dados->>desfaz", padrao), ordem: "seq" }),
  ]);
  return execucaoDasLinhas([...passos, ...desfazer], idExecucao);
}

/** As operações de Desfazer de uma execução como a Sala as grava (espécie `operacao`, id determinístico `dfz_...`). */
export const desfazerParaASala = (operacoes) => (operacoes ?? []).map((op) => ({ especie: "operacao", dados: op, id: op.id }));

export { idDoDesfazer };

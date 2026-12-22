/* VTT dos Encontros, AUTOMAÇÃO: Reações pelo mapa (seção 2.9). Tarefa T-42, 2026-12-20.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4 (C-19), DR-08. Livro 2.5.2, p.293.
   Fonte: 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a.

   Registra um item do catálogo (./catalogo.js): reacoes. Livro p.293: "ao sair do espaço de uma criatura com a qual você
   esteja engajado em combate, ela pode realizar um Ataque de Oportunidade, usando sua reação", e a ação Desengajar contorna
   o risco. O item NUNCA ataca: o pedido só OFERECE a reação a quem controla o inimigo. Quem aceita faz o golpe pela
   análise do ataque no mapa (./ataque-no-mapa.js, medido do ponto `saida`), e é o ACEITE que consome a reação (autor,
   2026-12-21). Por isso o resultado do passo sai sempre com `operacoes` vazias (a C-19 nem tem tipo de operação de pedido) e
   nenhum número de regra mora aqui.

   QUEM DECIDE SE HÁ REAÇÃO É O MOVIMENTO (encontros/vtt/movimento.js, T-14). `planejarMovimento` já mede o traçado quadrado a
   quadrado, aplica DR-08 e DR-09 (engajado é estar ao alcance corpo a corpo do inimigo, também na vertical), respeita o
   Desengajar da sessão (`bloqueioDeOportunidadeConteudo`) e só oferece com a luta ativa. Este módulo não repete essa
   geometria: ele recebe a lista `reacoes` do plano e decide, pelo modo do item, o que vira pedido. Assim ele não entra no
   grafo do redutor nem do motor, e importa só ./registro.js e ./catalogo.js.

   OS MODOS. Reações não tem Exceção por Ação (`porUso: false`), e a Pausa troca Automático por Sugerir.
   - Desligado (Manual): nenhum pedido. Quem joga decide à mão.
   - Sugerir: cada reação nasce em `previa`, mostrada ao Mestre ANTES do envio (autor, 2026-12-21). O Mestre envia
     (`pendente`) ou dispensa.
   - Automático: o pedido sai direto ao controlador da criatura (`pendente`), sem prévia ao Mestre, e entra no Registro.
     Automático NUNCA quer dizer ataque automático (plano, linha 425: "nunca ataca sozinho"). É um desvio do texto da tabela
     da seção 2.9, que fala em "aplica e registra": aqui o que se aplica é a oferta da reação.
   - Pendente: quem controla aceita (`aceito`, e só aí a reação é gasta) ou dispensa (`dispensado`). O Mestre também
     responde, porque ele manda na mesa.

   A FILA E A SALA. Os pedidos não vão para `encontro.pedidos` (que são pedidos de operação, ver operacoes.js): a tela guarda a
   fila (`filaComPedidos`), e as transições são `enviarPedidoDeReacao` e `responderPedidoDeReacao`. Para a Sala (T-32) o
   pedido viaja na forma fechada de `pedidoParaSala` e volta por `pedidoDaSala`, e a resposta por `respostaParaSala` e
   `respostaDaSala`. O transporte em si (RPC e canal) é pendência registrada em docs/a-fazer.md.

   O CONTEXTO que a tela monta (e o `passoDasReacoes` repassa do plano):
     reacoes    o `reacoes` de `planejarMovimento`: [{ tipo, opId, atacanteId, alvoId, destinatarios, saida? }]. `saida` é o
                centro do token movente no último ponto ao alcance (`{ x, y, elevacao }`), de onde o golpe é medido
     estado     o `estado` do plano. Só "mover" gera pedido (pedido de mover, recusa e escolha de ação não moveram nada)
     emLuta     false desliga (ataque de oportunidade só existe com a luta ativa). Ausente vale o que o plano disse
     grade      a grade da cena, `{ celulaPx, tipo }`: sem calibração ou hexagonal, o item pede Manual (`faltaDado`)
     mestres    contas dos Mestres: destino do pedido de inimigo sem controlador na Sala
     semReacao  `{ [atacanteId]: true }` de quem já gastou a reação, lido da Ficha pela tela. Esse inimigo não recebe pedido,
                e a lista `descartados` diz quem foi. Ausente não é "sem reação": o pedido sai e quem controla decide

   NULO NUNCA VIRA ZERO. Grade sem número ou hexagonal: o plano devolve zero reações porque não mediu, e zero reações não é
   "ninguém reage". Por isso o item cai para Manual com o aviso do campo, em vez de calar. */

import { registrarItem, prepararPasso } from "./registro.js";
import { MODO } from "./catalogo.js";

export const AVISOS_DE_REACAO = Object.freeze({
  OFERECIDA: "Ataque de Oportunidade Oferecido",
  SEM_REACAO: "Sem Reação Disponível",
  GRADE_SEM_CALIBRACAO: "Grade Sem Calibração",
  GRADE_NAO_QUADRADA: "Grade Não Quadrada",
});

export const TIPO_ATAQUE_DE_OPORTUNIDADE = "ataqueDeOportunidade";
export const ROTULO_ATAQUE_DE_OPORTUNIDADE = "Ataque de Oportunidade";

/** Teto de pedidos de um movimento: o plano de T-14 oferece no máximo um por inimigo do piso. */
const PEDIDOS_MAX = 64;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const idOuNull = (v) => (typeof v === "string" && v.length > 0 && v.length <= 128 && v !== "__proto__" ? v : null);
const contas = (v) => [...new Set((Array.isArray(v) ? v : []).filter((c) => idOuNull(c)))];
const proprio = (obj, k) => (ehObjeto(obj) && Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : undefined);

const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);

export const ESTADOS_DE_REACAO = Object.freeze({ PREVIA: "previa", PENDENTE: "pendente", ACEITO: "aceito", DISPENSADO: "dispensado" });
const E = ESTADOS_DE_REACAO;

/** O ponto de saída, só com números. Fora disso fica de fora (a análise mede da posição atual). */
function saidaValida(v) {
  if (!ehObjeto(v) || !ehNumero(v.x) || !ehNumero(v.y)) return null;
  return { x: v.x, y: v.y, elevacao: ehNumero(v.elevacao) ? v.elevacao : 0 };
}

const RESULTADO_VAZIO = Object.freeze({ dados: [], critico: false, raioNegro: false, tipo: null, rdAplicada: null, operacoes: [] });

/** A grade mede? Só a quadrada calibrada gera reação (o plano de T-14 não mede a hexagonal). Devolve o aviso do campo ou null. */
function faltaDeGrade(grade) {
  if (!ehObjeto(grade) || !(grade.celulaPx > 0)) return AVISOS_DE_REACAO.GRADE_SEM_CALIBRACAO;
  if ((grade.tipo ?? "quadrada") !== "quadrada") return AVISOS_DE_REACAO.GRADE_NAO_QUADRADA;
  return null;
}

/**
 * Os pedidos de reação de um movimento, antes do modo. Puro, e a mesma conta serve ao item e ao `passoDasReacoes`.
 * Devolve `{ faltaDado, pedidos, descartados }`. `faltaDado` é o aviso do campo que faltou, ou null.
 */
export function pedidosDeReacao(contexto, modo = MODO.SUGERIR) {
  const c = ehObjeto(contexto) ? contexto : {};
  const faltaDado = faltaDeGrade(c.grade);
  if (faltaDado) return { faltaDado, pedidos: [], descartados: [] };
  if (c.emLuta === false || (c.estado != null && c.estado !== "mover")) return { faltaDado: null, pedidos: [], descartados: [] };

  const mestres = contas(c.mestres);
  const vistos = new Set();
  const pedidos = [];
  const descartados = [];
  for (const r of (Array.isArray(c.reacoes) ? c.reacoes : []).slice(0, PEDIDOS_MAX)) {
    if (!ehObjeto(r) || r.tipo !== TIPO_ATAQUE_DE_OPORTUNIDADE) continue;
    const atacanteId = idOuNull(r.atacanteId);
    const alvoId = idOuNull(r.alvoId);
    const opId = idOuNull(r.opId);
    if (!atacanteId || !alvoId || !opId || vistos.has(atacanteId)) continue;
    vistos.add(atacanteId);
    if (proprio(c.semReacao, atacanteId) === true) {
      descartados.push({ atacanteId, motivo: AVISOS_DE_REACAO.SEM_REACAO });
      continue;
    }
    const donos = contas(r.destinatarios);
    const saida = saidaValida(r.saida);
    pedidos.push({
      id: `reacao:${opId}:${atacanteId}`,
      tipo: TIPO_ATAQUE_DE_OPORTUNIDADE,
      rotulo: ROTULO_ATAQUE_DE_OPORTUNIDADE,
      // Sugerir passa pela prévia do Mestre. Automático vai direto ao controlador (autor, 2026-12-21).
      estado: modo === MODO.AUTOMATICO ? E.PENDENTE : E.PREVIA,
      modo,
      opId,
      atacanteId,
      alvoId,
      // Sem controlador na Sala, o inimigo é do Mestre. Fora da Sala nenhuma conta existe e a lista fica vazia (o Mestre da mesa).
      destinatarios: donos.length ? donos : mestres,
      ...(saida ? { saida } : {}),
    });
  }
  return { faltaDado: null, pedidos, descartados };
}

function avisosDe({ pedidos, descartados }) {
  return [
    ...(pedidos.length ? [AVISOS_DE_REACAO.OFERECIDA] : []),
    ...(descartados.length ? [AVISOS_DE_REACAO.SEM_REACAO] : []),
  ];
}

registrarItem("reacoes", {
  calcular({ modo, contexto }) {
    const r = pedidosDeReacao(contexto, modo);
    if (r.faltaDado) return { faltaDado: r.faltaDado, resultado: { ...RESULTADO_VAZIO }, avisos: [] };
    return { resultado: { ...RESULTADO_VAZIO }, avisos: avisosDe(r) };
  },
});

/**
 * O passo do item Reações para um movimento. `plano` é o devolvido por `planejarMovimento` (traz `reacoes` e `estado`), e
 * `contexto` o resto (`grade`, `emLuta`, `mestres`, `semReacao`). Devolve o que `prepararPasso` devolve mais `pedidos` e
 * `descartados`, que a C-19 não carrega: Desligado, Manual por falta de dado e item que estoura saem com as duas listas vazias.
 * O pedido nunca ataca: quem golpeia é a Ficha de quem controla o inimigo.
 */
export function passoDasReacoes({ chaveVtt = null, plano = null, contexto = null, combatenteId = null } = {}) {
  const base = ehObjeto(contexto) ? contexto : {};
  const alvoId = idOuNull(combatenteId) ?? idOuNull(plano?.acao?.id) ?? idOuNull(proprio(plano?.reacoes?.[0], "alvoId"));
  const ctx = { ...base, reacoes: plano?.reacoes ?? base.reacoes ?? [], estado: plano?.estado ?? base.estado ?? null };
  const passo = prepararPasso({ chave: "reacoes", chaveVtt, combatenteId: alvoId, entrada: { usoId: null, alvos: alvoId ? [alvoId] : [], rolagem: null }, contexto: ctx });
  if (!passo) return null;
  const liga = passo.modo !== MODO.DESLIGADO;
  const r = liga ? pedidosDeReacao(ctx, passo.modo) : { pedidos: [], descartados: [] };
  return { ...passo, pedidos: r.pedidos, descartados: r.descartados };
}

/* ============================================================ */
/* A FILA: PRÉVIA, ENVIO, ACEITE E DISPENSA                       */
/* ============================================================ */

/** Teto da fila da tela: pedidos resolvidos mais antigos saem primeiro. */
export const FILA_MAX = 32;
const ESTADOS = Object.values(E);
const ehMestre = (autor) => autor?.papel === "mestre" || autor?.papel === "coMestre";

/** Quem pode responder ao pedido: o Mestre (sempre) ou uma conta da lista de destinatários. Lista vazia é só do Mestre. */
export function podeResponderReacao(pedido, autor) {
  if (!ehObjeto(pedido)) return false;
  if (ehMestre(autor)) return true;
  const conta = idOuNull(autor?.conta);
  return !!conta && contas(pedido.destinatarios).includes(conta);
}

/** Junta os pedidos novos à fila, sem duplicar pelo id (o id é estável por movimento e inimigo). Puro. */
export function filaComPedidos(fila, novos) {
  const atual = (Array.isArray(fila) ? fila : []).filter((p) => ehObjeto(p) && idOuNull(p.id));
  const ids = new Set(atual.map((p) => p.id));
  const juntos = [...atual, ...(Array.isArray(novos) ? novos : []).filter((p) => ehObjeto(p) && idOuNull(p.id) && !ids.has(p.id) && ids.add(p.id))];
  if (juntos.length <= FILA_MAX) return juntos;
  const abertos = (p) => p.estado === E.PREVIA || p.estado === E.PENDENTE;
  const sobra = juntos.length - FILA_MAX;
  let tirados = 0;
  return juntos.filter((p) => (tirados < sobra && !abertos(p) ? (tirados++, false) : true)).slice(-FILA_MAX);
}

const recusaDeReacao = (erro) => ({ ok: false, erro });
export const RECUSAS_DE_REACAO = Object.freeze({
  SEM_PEDIDO: "Pedido de Reação Inexistente",
  JA_RESPONDIDO: "Pedido Já Respondido",
  SEM_PERMISSAO: "Sem Permissão para Responder",
  NAO_ENVIADO: "Pedido Ainda na Prévia",
});

/** Sugerir: o Mestre envia o pedido da prévia ao controlador. Devolve `{ ok, pedido }` ou `{ ok: false, erro }`. */
export function enviarPedidoDeReacao(pedido, autor) {
  if (!ehObjeto(pedido)) return recusaDeReacao(RECUSAS_DE_REACAO.SEM_PEDIDO);
  if (!ehMestre(autor)) return recusaDeReacao(RECUSAS_DE_REACAO.SEM_PERMISSAO);
  if (pedido.estado !== E.PREVIA) return recusaDeReacao(RECUSAS_DE_REACAO.JA_RESPONDIDO);
  return { ok: true, pedido: { ...pedido, estado: E.PENDENTE } };
}

/**
 * Aceite ou dispensa. Na prévia só o Mestre dispensa (aceitar exige o envio). Pendente: o controlador ou o Mestre. Devolve
 * `{ ok, pedido, consumir }`: `consumir` true só no aceite, e é a tela quem gasta a reação na Ficha (./ataque-no-mapa.js).
 */
export function responderPedidoDeReacao(pedido, { aceitar, autor } = {}) {
  if (!ehObjeto(pedido)) return recusaDeReacao(RECUSAS_DE_REACAO.SEM_PEDIDO);
  if (pedido.estado === E.ACEITO || pedido.estado === E.DISPENSADO) return recusaDeReacao(RECUSAS_DE_REACAO.JA_RESPONDIDO);
  if (pedido.estado === E.PREVIA) {
    if (!ehMestre(autor)) return recusaDeReacao(RECUSAS_DE_REACAO.SEM_PERMISSAO);
    if (aceitar) return recusaDeReacao(RECUSAS_DE_REACAO.NAO_ENVIADO);
    return { ok: true, pedido: { ...pedido, estado: E.DISPENSADO }, consumir: false };
  }
  if (pedido.estado !== E.PENDENTE) return recusaDeReacao(RECUSAS_DE_REACAO.SEM_PEDIDO);
  if (!podeResponderReacao(pedido, autor)) return recusaDeReacao(RECUSAS_DE_REACAO.SEM_PERMISSAO);
  return { ok: true, pedido: { ...pedido, estado: aceitar ? E.ACEITO : E.DISPENSADO }, consumir: !!aceitar };
}

/** Troca um pedido da fila pelo devolvido de uma transição. Puro. */
export function filaComPedidoTrocado(fila, pedido) {
  return (Array.isArray(fila) ? fila : []).map((p) => (ehObjeto(p) && p.id === pedido?.id ? pedido : p));
}

/* ============================================================ */
/* O TRANSPORTE PELA SALA (forma fechada, T-32)                   */
/* ============================================================ */

export const VERSAO_REACAO_SALA = 1;

/** O pedido na forma que viaja pela Sala: campos conhecidos, ids conferidos, sem o resto da tela. */
export function pedidoParaSala(pedido) {
  const p = pedidoDaSala({ ...pedido, v: VERSAO_REACAO_SALA });
  return p ? { v: VERSAO_REACAO_SALA, ...p } : null;
}

/** O pedido que chegou da Sala, normalizado. Campo desconhecido sai, id inválido descarta o pedido inteiro (null). */
export function pedidoDaSala(bruto) {
  if (!ehObjeto(bruto) || bruto.v !== VERSAO_REACAO_SALA || bruto.tipo !== TIPO_ATAQUE_DE_OPORTUNIDADE) return null;
  const [id, opId, atacanteId, alvoId] = [bruto.id, bruto.opId, bruto.atacanteId, bruto.alvoId].map(idOuNull);
  if (!id || !opId || !atacanteId || !alvoId || id !== `reacao:${opId}:${atacanteId}`) return null;
  if (!ESTADOS.includes(bruto.estado)) return null;
  const saida = saidaValida(bruto.saida);
  return {
    id, tipo: TIPO_ATAQUE_DE_OPORTUNIDADE, rotulo: ROTULO_ATAQUE_DE_OPORTUNIDADE, estado: bruto.estado,
    modo: [MODO.SUGERIR, MODO.AUTOMATICO].includes(bruto.modo) ? bruto.modo : MODO.SUGERIR,
    opId, atacanteId, alvoId, destinatarios: contas(bruto.destinatarios).slice(0, 16), ...(saida ? { saida } : {}),
  };
}

/** A resposta que volta pela Sala: `{ v, id, aceitar, conta }`. */
export function respostaParaSala({ id, aceitar, conta = null } = {}) {
  const pedidoId = idOuNull(id);
  if (!pedidoId) return null;
  return { v: VERSAO_REACAO_SALA, id: pedidoId, aceitar: aceitar === true, conta: idOuNull(conta) };
}

export function respostaDaSala(bruto) {
  if (!ehObjeto(bruto) || bruto.v !== VERSAO_REACAO_SALA) return null;
  return respostaParaSala(bruto);
}

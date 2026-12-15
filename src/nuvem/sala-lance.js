/* O ENCONTRO DA SALA NO BANCO, PELO LANCE (VTT, tarefa T-31, 2026-12-14). Plano v1.2, seções 4.3 e 4.4 (C-15 e C-18).

   Numa Sala do modelo 2 (decisão D-02, A1) o Encontro mora em `sala_encontro`, e o único caminho de escrita é o LANCE
   (`gravar_encontro`): o documento inteiro, sem fichas e sem sessões, com o estado esperado, as sessões que a ação muda
   (cada uma com a versão esperada) e os eventos. O banco recusa tudo ou nada.

   Este módulo é o lado do Mestre (o que criou e o co-Mestre, os dois conduzem):

   - a LISTA DA SALA (`criarListaDaSala`): faz o papel da lista de Encontros para o `useEncontro` e o `EncontroTela`, com um
     Encontro só, montado do documento do banco mais as fichas e as sessões de `sala_fichas`. Cada `atualizar` vira um lance,
     numa fila (um lance por vez), e a tela mostra o resultado na hora, até o banco responder.
   - a RECUSA: a montagem (pôr, tirar, iniciativa, visão) é refeita sobre o documento novo, até 3 vezes. O fluxo (Começar,
     Próximo Turno, Nova Rodada, Voltar, Encerrar, Reabrir) só é refeito enquanto status, rodada e vez são os mesmos, senão o
     aviso é Turno Já Passou. Sem rede, o MESMO lance (o mesmo `opId`) vai de novo.
   - as chamadas do jogador (`trazer_personagem` e `retirar_personagem`) e a publicação do Encontro preparado.

   O que o jogador pode ler segue cortado no banco: a sessão que sobe leva o apelido de toda Oculta (`sessaoParaODono`), e a
   leitura traduz de volta com o segredo da Sala, que agora vem do servidor (`segredo_da_sala`). */

/* Os motores entram PRIMEIRO (ver o topo de encontros/modelo.js). */
import "../systems/afty/encontros/motores/index";
import {
  MOTOR, TIPO, ehLigado, estadoDoCombatente, campoDoEstado, combatenteDe, normalizarEncontro,
} from "../systems/afty/encontros/modelo";
import { ENCONTRO_STATUS } from "../systems/afty/encontros/afty-encontro";
import {
  AVISOS_DO_CLIENTE, MODELO_SALA, RECUSAS, TETOS_SALA, corpoDaRpc, medirDocumento, normalizarLance,
} from "../systems/afty/encontros/vtt/contrato-sala";
import { sessaoDoMestre, sessaoParaODono } from "./sala-oculto";
import { estavel } from "./sala-cliente";
import { ErroDaSala, cliente as clienteDaNuvem } from "./sala-rede";

/** O número deste cliente para `entrar_na_sala` (`p_build`). O servidor recusa Mestre abaixo de `versao_minima_cliente`. */
export const BUILD_DA_SALA = 1;
/** A chave do personagem que entrou pela Sala (a mesma de sala-encontro.js, repetida aqui para não fechar ciclo). */
export const CHAVE_DA_SALA = "sala";
/** O personagem do jogador tem uma ficha que só a Sala conhece. */
const ehDaSala = (c) => c?.tipo === TIPO.PERSONAGEM && c?.fichaRef?.chave === CHAVE_DA_SALA;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const ESPERAS_DE_REDE = [800, 2000, 5000];
const umaLinha = (data) => (Array.isArray(data) ? data[0] ?? null : data ?? null);

/** Um `opId` novo, no alfabeto que o banco aceita. */
export function opNovo(prefixo = "lance") {
  let aleatorio = "";
  try {
    const b = new Uint8Array(8);
    crypto.getRandomValues(b);
    aleatorio = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    aleatorio = Math.random().toString(36).slice(2, 12);
  }
  return `${prefixo}:${Date.now().toString(36)}:${aleatorio}`;
}

/* ============================================================ */
/* O TRANSPORTE (trocável no assert)                             */
/* ============================================================ */

function erroDaResposta(error) {
  const codigo = String(error?.code ?? "");
  if (codigo === "P0001") return new ErroDaSala(error.message, { detalhe: error.details ?? null, original: error });
  const rede = !codigo || codigo === "PGRST301" || /fetch|network|Failed|timeout/i.test(String(error?.message ?? ""));
  return new ErroDaSala(rede ? "Sem Conexão" : String(error?.message ?? "Falha na Sala"), { rede, original: error });
}

/** O transporte de verdade, pelo cliente Supabase da nuvem pessoal (a mesma sessão de login). */
export function transporteSupabase() {
  const sb = async () => {
    const s = await clienteDaNuvem();
    if (!s) throw new ErroDaSala("Nuvem Desligada");
    return s;
  };
  return {
    async rpc(nome, args) {
      const s = await sb();
      let r;
      try { r = await s.rpc(nome, args); } catch (e) { throw new ErroDaSala("Sem Conexão", { rede: true, original: e }); }
      if (r.error) throw erroDaResposta(r.error);
      return r.data;
    },
    /** Uma linha de `tabela` com `coluna = valor`, ou null. */
    async umaLinha(tabela, colunas, coluna, valor) {
      const s = await sb();
      let r;
      try { r = await s.from(tabela).select(colunas).eq(coluna, valor).limit(1); } catch (e) {
        throw new ErroDaSala("Sem Conexão", { rede: true, original: e });
      }
      if (r.error) throw erroDaResposta(r.error);
      return r.data?.[0] ?? null;
    },
    /** As mudanças de `sala_encontro` pelo tópico dos Mestres. Devolve a função que sai. */
    async ouvir(topico, tabela, salaId, fn) {
      const s = await sb();
      await s.realtime.setAuth();
      const c = s.channel(topico, { config: { private: true } });
      c.on("postgres_changes", { event: "*", schema: "public", table: tabela, filter: `sala_id=eq.${salaId}` }, (p) => fn(p?.new ?? null));
      c.subscribe();
      return () => { s.removeChannel(c).catch(() => {}); };
    },
  };
}

/** As chamadas do modelo 2, por cima de um transporte. */
export function criarRede(tr = transporteSupabase()) {
  const modelos = new Map();
  const rpc = (nome, ...valores) => tr.rpc(nome, corpoDaRpc(nome, ...valores));
  const rede = {
    gravarEncontro: (salaId, lance) => rpc("gravar_encontro", salaId, lance),
    trazerPersonagem: (salaId, a) => rpc("trazer_personagem", salaId, a.op, a.combatente, a.fichaRef, a.nome, a.iniciativa),
    retirarPersonagem: (salaId, op, combatente) => rpc("retirar_personagem", salaId, op, combatente),
    recuperarEncontro: (salaId) => tr.rpc("recuperar_encontro", { p_sala: salaId }),
    segredoDaSala: async (salaId) => String((await tr.rpc("segredo_da_sala", { p_sala: salaId }))?.segredo ?? ""),
    gravarFicha: async (salaId, combatente, parte, dados, versao = 0) =>
      Number(await tr.rpc("gravar_ficha", { p_sala: salaId, p_combatente: combatente, p_parte: parte, p_dados: dados, p_versao: versao })),
    criarSala: async (grupo, senha, nome, modelo = MODELO_SALA.VTT) =>
      umaLinha(await tr.rpc("criar_sala", { p_grupo: grupo, p_senha: senha, p_nome: nome, p_modelo: modelo })),
    async entrarNaSala(codigo, senha, papel = "jogador") {
      const linha = umaLinha(await tr.rpc("entrar_na_sala", { p_codigo: codigo, p_senha: senha, p_papel: papel, p_build: BUILD_DA_SALA }));
      if (linha?.erro) throw new ErroDaSala(linha.erro);
      return linha;
    },
    lerSala: (salaId) => tr.umaLinha("salas", "id,modelo,epoca_mestres", "id", salaId),
    lerEncontro: (salaId) => tr.umaLinha("sala_encontro", "sala_id,documento,regras,versao", "sala_id", salaId),
    lerVersao: async (salaId) => {
      const l = await tr.umaLinha("sala_encontro", "versao", "sala_id", salaId);
      return l ? Number(l.versao) : 0;
    },
    ouvirEncontro: (salaId, epoca, fn) => tr.ouvir(`sala:${salaId}:mestres:${Number(epoca) || 0}`, "sala_encontro", salaId, fn),
    /** O modelo da Sala, lido uma vez. Coluna ausente (o SQL do VTT ainda não colado) vale o legado. */
    modeloDaSala(salaId) {
      if (!modelos.has(salaId)) {
        const p = rede.lerSala(salaId).then((s) => (Number(s?.modelo) === MODELO_SALA.VTT ? MODELO_SALA.VTT : MODELO_SALA.LEGADO))
          .catch((e) => { modelos.delete(salaId); if (e?.rede) throw e; return MODELO_SALA.LEGADO; });
        modelos.set(salaId, p);
      }
      return modelos.get(salaId);
    },
  };
  return rede;
}

let redePadrao = null;
/** A rede do modelo 2 com o transporte de verdade (criada na primeira chamada). */
export const redeDaSala = () => (redePadrao ??= criarRede());

/* ============================================================ */
/* AS PEÇAS PURAS                                                */
/* ============================================================ */

/** Onde mora a ficha da criatura, por motor. */
const campoDaFicha = (c) => (c.motor === MOTOR.M252 ? "snapshot" : "ficha");

/**
 * O documento que vai ao banco: o Encontro sem fichas e sem sessões de criatura, sem o segredo da Sala e sem a hora de
 * gravação do aparelho. JSON puro (o `__proto__` não passa pelo JSON.parse como chave própria herdada).
 */
export function documentoDoEncontro(e) {
  const { atualizadoEm: _hora, ...resto } = e;
  const combatentes = (e.combatentes ?? []).map((c) => {
    if (c.tipo !== TIPO.CRIATURA) return c;
    const { ficha: _f, sessao: _s, snapshot: _n, combatState: _e, ...sem } = c;
    return sem;
  });
  const out = { ...resto, combatentes, rodada: Math.max(1, Math.trunc(Number(e.rodada)) || 1) };
  if (ehObjeto(e.sala)) {
    const { segredo: _segredo, ...sala } = e.sala;
    out.sala = sala;
  }
  return JSON.parse(JSON.stringify(out));
}

/** Ficha e estado de cada criatura de um Encontro do aparelho: o que a montagem usa enquanto o banco não tem a ficha. */
export function locaisDoEncontro(e) {
  const out = {};
  for (const c of e?.combatentes ?? []) {
    if (c.tipo !== TIPO.CRIATURA) continue;
    const campo = campoDoEstado(c);
    out[c.id] = { ficha: c[campoDaFicha(c)] ?? null, estado: campo ? c[campo] ?? null : null };
  }
  return out;
}

/**
 * O Encontro montado do documento: a ficha de cada criatura volta (a do banco, senão a do aparelho, senão um marcador de
 * lugar, para o `normalizarCombatente` não rebaixar a criatura a marcador), e a sessão volta na vista do Mestre.
 * `fichas` e `sessoes` são os `dados` de `sala_fichas` por combatente (as sessões ainda com os apelidos).
 */
export function encontroDoDocumento(doc, { fichas = {}, sessoes = {}, locais = {}, segredo = "", traduzir = null } = {}) {
  if (!ehObjeto(doc)) return null;
  const lista = Array.isArray(doc.combatentes) ? doc.combatentes.filter(ehObjeto) : [];
  const ids = lista.map((c) => c.id);
  const vista = traduzir ?? ((dados) => sessaoDoMestre(dados, { segredo, ids }));
  const combatentes = lista.map((c) => {
    if (c.tipo !== TIPO.CRIATURA) return c;
    const local = locais[c.id] ?? null;
    const ficha = fichas[c.id] ?? local?.ficha ?? {};
    const campo = c.motor === MOTOR.M252 ? "combatState" : "sessao";
    const estado = sessoes[c.id] ? vista(sessoes[c.id]) : local?.estado ?? null;
    return { ...c, [campoDaFicha(c)]: ficha, ...(estado ? { [campo]: estado } : {}) };
  });
  return normalizarEncontro({ ...doc, combatentes });
}

/** O momento da luta que o fluxo confere. */
export const momento = (e) => ({
  status: e?.status ?? ENCONTRO_STATUS.PLANEJANDO,
  rodada: Math.max(1, Math.trunc(Number(e?.rodada)) || 1),
  ativoId: e?.ativoId ?? null,
});
export const mesmoMomento = (a, b) => a.status === b.status && a.rodada === b.rodada && a.ativoId === b.ativoId;

/* Os eventos do Mestre que o Registro público mostra, da diferença entre dois Encontros. Exportado para o assert. */
export function eventosEntre(antes, depois) {
  const ev = [];
  if (!antes || !depois) return ev;
  if (antes.status !== depois.status) {
    // O Reabrir volta à luta desde o rework (etapa 2, 2026-11-23): do Finalizado para Em Combate é "reabrir", nunca um Começar novo.
    const reabriu = antes.status === ENCONTRO_STATUS.FINALIZADO
      && (depois.status === ENCONTRO_STATUS.ATIVO || depois.status === ENCONTRO_STATUS.PLANEJANDO);
    if (reabriu) ev.push({ evento: "reabrir", ...(depois.status === ENCONTRO_STATUS.ATIVO ? { rodada: depois.rodada } : {}) });
    else if (depois.status === ENCONTRO_STATUS.ATIVO) ev.push({ evento: "comecar", rodada: depois.rodada });
    if (depois.status === ENCONTRO_STATUS.FINALIZADO) ev.push({ evento: "encerrar", rodada: depois.rodada });
  }
  if (depois.status === ENCONTRO_STATUS.ATIVO && antes.status === ENCONTRO_STATUS.ATIVO && depois.rodada !== antes.rodada) {
    ev.push({ evento: "rodada", rodada: depois.rodada });
  }
  if (depois.ativoId && depois.ativoId !== antes.ativoId) ev.push({ evento: "turno", rodada: depois.rodada, combatente: depois.ativoId });
  return ev;
}

/** Os mesmos eventos no formato do lance. */
export const eventosDoLance = (antes, depois) => eventosEntre(antes, depois).map(({ evento, ...dados }) => ({ tipo: evento, dados }));

const ocultosDe = (e) => (e?.combatentes ?? []).filter((c) => c.tipo !== TIPO.PERSONAGEM && c.visao === "oculta").map((c) => c.id);

/**
 * O lance de uma ação: `base` é o Encontro montado do banco (versão `versao`), `novo` o resultado. A sessão de criatura sobe
 * quando mudou (ou o banco ainda não a tem). A sessão ligada sobe pelos `passos` da ação, aplicados sobre a do banco.
 * `linhaDaSessao(combatente) -> { dados, versao } | null`. Volta null quando não há nada a gravar (salvo `forcar`).
 */
export function montarLance({ opId, base, novo, versao, passos = new Map(), linhaDaSessao = () => null, lerSessaoLocal = null,
  segredo = "", forcar = false }) {
  const documento = documentoDoEncontro(novo);
  const ids = novo.combatentes.map((c) => c.id);
  const ocultos = ocultosDe(novo);
  const sessoes = [];
  for (const c of novo.combatentes) {
    if (c.tipo === TIPO.MARCADOR) continue;
    const linha = linhaDaSessao(c.id);
    if (ehLigado(c)) {
      const lista = passos.get(c.id);
      if (!lista?.length) continue;
      const atual = linha?.dados
        ? sessaoDoMestre(linha.dados, { segredo, ids })
        : (!ehDaSala(c) && lerSessaoLocal ? lerSessaoLocal(c.fichaRef.id) : null);
      if (!ehObjeto(atual)) continue;
      const proxima = lista.reduce((s, p) => p(s) ?? s, atual);
      sessoes.push({ combatente: c.id, versaoEsperada: Number(linha?.versao ?? 0), sessao: sessaoParaODono(proxima, { segredo, ocultos }) });
      continue;
    }
    const estado = estadoDoCombatente(c, {});
    if (!ehObjeto(estado)) continue;
    const antes = combatenteDe(base, c.id);
    if (linha && antes && estadoDoCombatente(antes, {}) === estado) continue;
    const sessao = sessaoParaODono(estado, { segredo, ocultos });
    if (linha && estavel(sessao) === estavel(linha.dados)) continue;
    sessoes.push({ combatente: c.id, versaoEsperada: Number(linha?.versao ?? 0), sessao });
  }
  const eventos = eventosDoLance(base, novo);
  if (!forcar && !sessoes.length && !eventos.length && estavel(documentoDoEncontro(base)) === estavel(documento)) return null;
  return normalizarLance({ opId, esperado: { versao, ...momento(base) }, documento, sessoes, eventos });
}

/**
 * O que fazer depois de uma recusa. `fluxo`: a ação muda status, rodada ou vez. `momentoAgora`: o do documento relido.
 * Volta "reenviar" (rede: o mesmo lance), "reaplicar" (refaz sobre o documento novo), "turnoJaPassou" ou "desistir".
 */
export function decidirAposRecusa(erro, { fluxo = false, momentoEsperado = null, momentoAgora = null, tentativa = 0 } = {}) {
  if (erro?.rede) return "reenviar";
  if (erro?.codigo !== RECUSAS.VERSAO_MUDOU && erro?.codigo !== RECUSAS.SESSAO_MUDOU) return "desistir";
  if (fluxo && momentoEsperado && momentoAgora && !mesmoMomento(momentoEsperado, momentoAgora)) return "turnoJaPassou";
  return tentativa + 1 < TETOS_SALA.tentativasDoLance ? "reaplicar" : "desistir";
}

/**
 * Os argumentos de `trazer_personagem`. A iniciativa escrita vale como manual. Sem ela vale a rolada na hora
 * (`rolagem = { natural, mod, total }`, de `rolarIniciativaDe`).
 */
export function argumentosDeTrazer({ op, combatente, nome, digitado = null, rolagem = null }) {
  const mod = Math.trunc(Number(rolagem?.mod) || 0);
  const manual = digitado !== null && digitado !== undefined && String(digitado).trim() !== "";
  const iniciativa = manual
    ? { rolagem: null, mod, total: Math.trunc(Number(digitado) || 0), manual: true }
    : { rolagem: Math.trunc(Number(rolagem?.natural) || 0), mod, total: Math.trunc(Number(rolagem?.total) || 0), manual: false };
  return { op, combatente, fichaRef: { chave: CHAVE_DA_SALA, id: combatente }, nome: nome || "Personagem", iniciativa };
}

/** Sem rede, a mesma chamada de novo (o `op` igual devolve o que já foi gravado). */
export async function comRede(fn, { esperar = espera, esperas = ESPERAS_DE_REDE } = {}) {
  for (let k = 0; ; k += 1) {
    try {
      return await fn();
    } catch (e) {
      if (!e?.rede || k >= esperas.length) throw e;
      await esperar(esperas[k]);
    }
  }
}

/* ============================================================ */
/* PUBLICAR O ENCONTRO PREPARADO                                 */
/* ============================================================ */

/**
 * O primeiro lance (versão 0): o Encontro do aparelho vai ao banco, com as sessões das criaturas e dos personagens do
 * Mestre, e a Sala abre para os jogadores. Depois sobem as fichas (sem elas o co-Mestre não deriva). O `opId` é o da Sala:
 * publicar duas vezes devolve a primeira.
 */
export async function publicarEncontro({ salaId, rede, encontro, segredo = "", lerSessaoLocal = null, fichasLocais = {} }) {
  const passos = new Map(encontro.combatentes.filter((c) => ehLigado(c) && !ehDaSala(c)).map((c) => [c.id, [(s) => s]]));
  const lance = montarLance({
    opId: `pub:${salaId}`, base: encontro, novo: encontro, versao: 0, passos, lerSessaoLocal, segredo, forcar: true,
  });
  if (!lance) throw new ErroDaSala("Operação Inválida");
  if (!medirDocumento(lance).cabe) throw new ErroDaSala("Operação Grande Demais");
  const r = await comRede(() => rede.gravarEncontro(salaId, lance));
  await subirFichas({ salaId, rede, encontro, fichasLocais });
  return { versao: Number(r?.versao ?? 1), documento: lance.documento };
}

/** A ficha de cada criatura e de cada personagem do Mestre, uma vez. Falha não para nada: a sincronização tenta de novo. */
export async function subirFichas({ salaId, rede, encontro, fichasLocais = {} }) {
  for (const c of encontro.combatentes) {
    if (c.tipo === TIPO.MARCADOR || ehDaSala(c)) continue;
    const ficha = ehLigado(c) ? fichasLocais[c.fichaRef.id] : c[campoDaFicha(c)];
    if (!ehObjeto(ficha)) continue;
    try { await rede.gravarFicha(salaId, c.id, "ficha", ficha, 0); } catch { /* a sincronização sobe depois */ }
  }
}

/* ============================================================ */
/* A LISTA DA SALA                                               */
/* ============================================================ */

/**
 * A lista de Encontros da Sala do modelo 2, para o `useEncontro`: `{ grupo, encontros, atualizar, semGravar, ilegivel }`
 * mais o aviso. `cliente` é o da Sala (sala-cliente.js: as linhas de `sala_fichas` chegam por ele), `rede` a deste módulo.
 * `locais` e `lerSessaoLocal` só no aparelho do Mestre que criou (as fichas e sessões que ainda não subiram).
 */
export function criarListaDaSala({
  salaId, cliente, rede, grupo, locais = {}, lerSessaoLocal = null, agendar = (fn) => queueMicrotask(fn), esperar = espera,
  intervalo = 5000,
} = {}) {
  let segredo = "";
  let confirmado = null; // { doc, versao }
  let carregado = false;
  let otimista = null;
  let aviso = null;
  let silencio = 0;
  let aberto = null;
  let processando = false;
  let desligado = false;
  let vista = null;
  let montagem = { doc: null, partes: [], encontro: null };
  let ultimoVisivel = null;
  let ultimaLista = [];
  const fila = [];
  const ouvintes = new Set();
  const sobrepostas = new Map();
  const memoSessoes = new WeakMap();
  const locaisMap = new Map(Object.entries(locais ?? {}));
  const saidas = [];

  const emitir = () => {
    vista = null;
    for (const fn of [...ouvintes]) { try { fn(); } catch { /* uma tela que quebrou não para as outras */ } }
  };

  function linhaDaSessao(id) {
    const l = cliente.ler().fichas?.[id]?.sessao ?? null;
    const s = sobrepostas.get(id);
    return s && (!l || Number(s.versao) > Number(l.versao)) ? s : l;
  }
  const linhaDaFicha = (id) => cliente.ler().fichas?.[id]?.ficha ?? null;

  function traduzirCom(ids) {
    const chave = ids.join("|");
    return (dados) => {
      if (!ehObjeto(dados)) return dados ?? null;
      const m = memoSessoes.get(dados);
      if (m && m.chave === chave && m.segredo === segredo) return m.valor;
      const valor = sessaoDoMestre(dados, { segredo, ids });
      memoSessoes.set(dados, { chave, segredo, valor });
      return valor;
    };
  }

  function montado() {
    if (!confirmado) return null;
    const doc = confirmado.doc;
    const criaturas = (doc.combatentes ?? []).filter((c) => ehObjeto(c) && c.tipo === TIPO.CRIATURA);
    const partes = [segredo];
    for (const c of criaturas) partes.push(linhaDaFicha(c.id)?.dados, linhaDaSessao(c.id)?.dados, locaisMap.get(c.id));
    if (montagem.doc === doc && montagem.partes.length === partes.length && montagem.partes.every((p, i) => p === partes[i])) {
      return montagem.encontro;
    }
    const fichas = {};
    const sessoes = {};
    for (const c of criaturas) {
      const f = linhaDaFicha(c.id)?.dados;
      const s = linhaDaSessao(c.id)?.dados;
      if (ehObjeto(f)) fichas[c.id] = f;
      if (ehObjeto(s)) sessoes[c.id] = s;
    }
    const ids = (doc.combatentes ?? []).map((c) => c?.id);
    const encontro = encontroDoDocumento(doc, { fichas, sessoes, locais: Object.fromEntries(locaisMap), traduzir: traduzirCom(ids) });
    montagem = { doc, partes, encontro };
    return encontro;
  }

  const visivel = () => otimista ?? montado();

  function ler() {
    if (vista) return vista;
    const e = visivel();
    if (e !== ultimoVisivel) { ultimoVisivel = e; ultimaLista = e ? [e] : []; }
    vista = { grupo, semGravar: false, ilegivel: false, encontros: ultimaLista, atualizar, aviso, carregado, versao: confirmado?.versao ?? 0 };
    return vista;
  }

  /* A ficha que a ação mudou fica no aparelho até subir (o documento não leva ficha). */
  function guardarLocais(novo) {
    for (const c of novo.combatentes) {
      if (c.tipo !== TIPO.CRIATURA) continue;
      const ficha = c[campoDaFicha(c)];
      const doBanco = linhaDaFicha(c.id)?.dados;
      if (ehObjeto(ficha) && ficha !== doBanco && Object.keys(ficha).length) {
        const campo = campoDoEstado(c);
        locaisMap.set(c.id, { ficha, estado: campo ? c[campo] ?? null : null });
      }
    }
  }

  function novoItem(fn, base, novo) {
    const anterior = otimista && fila.length ? fila[fila.length - 1] : null;
    const item = {
      opId: opNovo(), fn, base, novo, passos: new Map(), depois: [], silencioso: silencio > 0,
      baseDe: anterior, versaoBase: anterior ? null : confirmado?.versao ?? 0,
    };
    item.promessa = new Promise((ok) => { item.resolver = ok; });
    fila.push(item);
    aberto = item;
    agendar(() => { if (aberto === item) aberto = null; processar(); });
    return item;
  }

  function atualizar(id, patchOuFn) {
    const atual = visivel();
    if (!atual || atual.id !== id || desligado) return;
    const fn = typeof patchOuFn === "function" ? patchOuFn : (e) => ({ ...e, ...patchOuFn });
    const novo = fn(atual);
    if (!novo || novo === atual) return;
    guardarLocais(novo);
    novoItem(fn, atual, novo);
    otimista = novo;
    emitir();
  }

  /** A sessão ligada que a ação mudou (a `fonte` chama logo depois do `atualizar`, no mesmo passo). */
  function capturarPasso(combatente, passo) {
    let item = aberto;
    if (!item) {
      const atual = visivel();
      if (!atual || desligado) return Promise.resolve(false);
      item = novoItem((e) => e, atual, atual);
    }
    item.passos.set(combatente, [...(item.passos.get(combatente) ?? []), passo]);
    return item.promessa;
  }

  /** Roda `fn` quando o lance da ação de agora for gravado (o Registro só conta o que valeu). Sem ação aberta, já. */
  function depoisDoLance(fn) {
    if (aberto) aberto.depois.push(fn);
    else fn();
  }

  function avisar(codigo, item) {
    if (item?.silencioso) return;
    aviso = { codigo, em: Date.now() };
    emitir();
  }

  async function reler() {
    await Promise.all([lerEncontro(), cliente.relerTudo?.().catch(() => {})]);
  }

  async function enviar(item) {
    const fluxo = !mesmoMomento(momento(item.base), momento(item.novo));
    let opId = item.opId;
    for (let tentativa = 0; tentativa < TETOS_SALA.tentativasDoLance; tentativa += 1) {
      const base = montado();
      if (!base) throw new ErroDaSala("Sala em Preparo");
      if (fluxo && !mesmoMomento(momento(item.base), momento(base))) { avisar(AVISOS_DO_CLIENTE.TURNO_JA_PASSOU, item); return false; }
      const mesmaBase = item.versaoBase !== null && item.versaoBase === confirmado.versao && tentativa === 0;
      const novo = mesmaBase ? item.novo : item.fn(base);
      if (!novo) return false;
      const lance = montarLance({
        opId, base, novo, versao: confirmado.versao, passos: item.passos, linhaDaSessao, lerSessaoLocal, segredo,
      });
      if (!lance) return true;
      if (!medirDocumento(lance).cabe) { avisar("Operação Grande Demais", item); return false; }
      try {
        const r = await comRede(() => rede.gravarEncontro(salaId, lance), { esperar });
        const versao = Number(r?.versao);
        if (r?.repetido || !Number.isFinite(versao)) await reler();
        else {
          confirmado = { doc: lance.documento, versao };
          for (const s of lance.sessoes) sobrepostas.set(s.combatente, { versao: s.versaoEsperada + 1, dados: s.sessao });
          for (const outro of fila) if (outro.baseDe === item) outro.versaoBase = versao;
        }
        return true;
      } catch (e) {
        if (e?.codigo !== RECUSAS.VERSAO_MUDOU && e?.codigo !== RECUSAS.SESSAO_MUDOU) throw e;
        await reler();
        const agora = montado();
        const decisao = decidirAposRecusa(e, { fluxo, momentoEsperado: momento(item.base), momentoAgora: agora ? momento(agora) : null, tentativa });
        if (decisao === "turnoJaPassou") { avisar(AVISOS_DO_CLIENTE.TURNO_JA_PASSOU, item); return false; }
        if (decisao !== "reaplicar") break;
        opId = `${item.opId}.${tentativa + 1}`;
      }
    }
    avisar(RECUSAS.VERSAO_MUDOU, item);
    return false;
  }

  async function processar() {
    if (processando) return;
    processando = true;
    try {
      while (fila.length && !desligado && fila[0] !== aberto) {
        const item = fila[0];
        let ok = false;
        try { ok = await enviar(item); } catch (e) { avisar(e?.codigo ?? "Falha na Sala", item); }
        fila.shift();
        if (!ok) for (const outro of fila) if (outro.baseDe === item) outro.versaoBase = null;
        if (ok) for (const fn of item.depois) { try { fn(); } catch (e) { console.warn("[sala] depois do lance", e); } }
        if (!fila.length) otimista = null;
        item.resolver(ok);
        emitir();
      }
    } finally {
      processando = false;
    }
    if (fila.length && fila[0] !== aberto && !desligado) processar();
  }

  async function lerEncontro() {
    const linha = await rede.lerEncontro(salaId);
    const primeira = !carregado;
    carregado = true;
    if (linha && ehObjeto(linha.documento) && (!confirmado || Number(linha.versao) > confirmado.versao)) {
      confirmado = { doc: linha.documento, versao: Number(linha.versao) };
      emitir();
    } else if (primeira) emitir();
  }

  async function iniciar() {
    const [sala, s] = await Promise.all([rede.lerSala(salaId), rede.segredoDaSala(salaId).catch(() => "")]);
    segredo = s;
    await lerEncontro();
    if (desligado) return;
    try {
      const sair = await rede.ouvirEncontro(salaId, sala?.epoca_mestres, (n) => {
        if (n && ehObjeto(n.documento) && (!confirmado || Number(n.versao) > confirmado.versao)) {
          confirmado = { doc: n.documento, versao: Number(n.versao) };
          emitir();
        } else lerEncontro().catch(() => {});
      });
      if (desligado) sair(); else saidas.push(sair);
    } catch { /* o tempo real é conforto: a leitura periódica segue */ }
    const timer = setInterval(() => {
      rede.lerVersao(salaId).then((v) => { if (!confirmado || v > confirmado.versao) return lerEncontro(); return null; }).catch(() => {});
    }, intervalo);
    saidas.push(() => clearInterval(timer));
  }

  /* As linhas de `sala_fichas` chegam pelo cliente: a montagem muda quando a de uma criatura muda. */
  saidas.push(cliente.ouvir(() => { if (visivel() !== ultimoVisivel) emitir(); }));

  const pronto = iniciar();
  pronto.catch(() => {});

  return {
    salaId,
    pronto,
    ler,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    atualizar,
    capturarPasso,
    depoisDoLance,
    linhaDaSessao,
    segredo: () => segredo,
    confirmado: () => confirmado,
    /** Relê o documento e as linhas da Sala (sem esperar a leitura periódica). */
    reler,
    emSilencio(fn) {
      silencio += 1;
      try { return fn(); } finally { silencio -= 1; }
    },
    limparAviso: () => { aviso = null; emitir(); },
    /** Espera a fila de lances esvaziar (o Fechar Sala espera o Encerrar chegar ao banco). */
    async esperar() {
      while (fila.length) await fila[fila.length - 1].promessa;
    },
    /** A publicação a partir do Encontro do aparelho (Sala Abrindo: o Mestre que criou abre de novo). */
    async publicar(encontro, { lerSessaoLocal: lerLocal = lerSessaoLocal, fichasLocais = {} } = {}) {
      await pronto;
      const r = await publicarEncontro({ salaId, rede, encontro, segredo, lerSessaoLocal: lerLocal, fichasLocais });
      if (!confirmado || r.versao > confirmado.versao) confirmado = { doc: r.documento, versao: r.versao };
      emitir();
      return r;
    },
    desligar() {
      desligado = true;
      for (const s of saidas.splice(0)) { try { s(); } catch { /* já saiu */ } }
      ouvintes.clear();
    },
  };
}

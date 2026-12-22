/* QUEM PERDE O ACESSO NÃO FICA COM O QUE JÁ LEU (VTT, tarefa T-68, entrega E-36, 2026-12-22).

   O lado do aparelho. O corte de verdade é do banco, e está provado em supabase/prova-acesso-pglite.mjs. Aqui roda o `abrirCliente` de
   `src/nuvem/sala-cliente.js` contra um banco de mentira que corta como a RLS e um canal que entrega só o que a conta lê:
     1. o retrato guardado é de UMA conta, e a falha de rede não o apaga;
     2. o co-Mestre rebaixado com a Sala aberta solta a ordem, a ficha e o Registro de Mestre, também quando metade da leitura é de antes;
     3. rebaixado com o aparelho fechado: a leitura de Mestre não aparece nem por um instante;
     4. removido com a Sala aberta: na hora fica sem retrato, sem guardado e fora do canal, e nada que estava a caminho volta;
     5. removido com o aparelho fechado, ou a Sala que sumiu: nada do guardado aparece, e ele não entra em canal nenhum;
     6. a ficha delegada sai do retrato e do guardado quando a delegação acaba, com o aparelho aberto ou fechado, e quem não perdeu
        nada recarrega sem piscar;
     7. o que cada perda apaga do aparelho, sem levar as macros, outra Sala nem o que é de outra conta;
     8. os Mestres que ficam seguem o tópico da época nova (`seguirMestres`, sala-rede.js);
     9. a névoa que só revela vai ao banco com o aviso `soRevela`, com as ferramentas de verdade, e a que cobre nunca;
    10. o mapa do Mestre sai do tópico quando a conta não lê mais a Sala;
    11. a SalaPagina liga as peças;
    12. trocar de conta no mesmo aparelho não é perder o acesso: nada da conta de antes é apagado, com o aviso da outra aba ou sem ele,
        e a perda de verdade continua apagando o que é de quem perdeu. */
import { register } from "node:module";
import { readFileSync } from "node:fs";

const FALSO = `data:text/javascript,${encodeURIComponent(`
  const f = () => globalThis.__redeFalsa;
  export class ErroDaSala extends Error { constructor(codigo, extra) { super(codigo); this.codigo = codigo; Object.assign(this, extra); } }
  globalThis.__ErroFalso = ErroDaSala;
  export const cliente = async () => f().cliente();
  export const lerTabela = async (...a) => f().lerTabela(...a);
  export const lerParte = async () => null;
`)}`;
register(
  `data:text/javascript,${encodeURIComponent(`
    export async function resolve(s, c, n) {
      if (/\\/sala-rede(\\.js)?$/.test(s) && String(c.parentURL).endsWith("/sala-cliente.js")) return { url: ${JSON.stringify(FALSO)}, shortCircuit: true };
      if (/\\/nuvem-sync(\\.js)?$/.test(s) && String(c.parentURL).endsWith("/sala-rede.js")) return { url: "data:text/javascript,export const cliente = async () => globalThis.__sbDaRede;", shortCircuit: true };
      try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !s.endsWith(".js")) return n(s + ".js", c); throw e; }
    }
  `)}`,
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; },
};
await import("../src/systems/afty/afty-derive.js");
const { abrirCliente, CHAVE_CACHE, esquecerNoAparelho, esquecerOPerdido } = await import("../src/nuvem/sala-cliente.js");
const { salasDeQueSai, seguirMestres } = await import("../src/nuvem/sala-rede.js");
const { guardarFila, lerFilasGuardadas } = await import("../src/nuvem/sala-lance.js");
const V = await import("../src/nuvem/sala-vtt.js");
const N = await import("../src/systems/afty/encontros/vtt/ferramentas/nevoa.js");
const { normalizarCena } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");
const { aplicarNoVtt } = await import("../src/systems/afty/encontros/usar-encontro.js");
// Só depois dos imports: o cliente olha a janela quando abre, e os módulos não podem confundir o Node com o navegador.
globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)?.slice(0, 900)}\n    esperado: ${JSON.stringify(esperado)?.slice(0, 900)}`);
};
const avisos = [];
console.warn = (...a) => avisos.push(a.map(String).join(" "));
const respirar = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const GUARDAR_MS = 450; // o cliente guarda o retrato 400 ms depois da última mudança

/* ============================================================ */
/* A Sala de mentira                                             */
/* ============================================================ */

const S = "sala-1";
const [M, K, L] = ["m", "k", "l"]; // a Mestra, o co-Mestre e a jogadora
const novoArmazem = (inicio = {}) => {
  const m = new Map(Object.entries(inicio));
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
};

function novaSala() {
  const b = { versao: 1, delegadas: { [L]: [] }, semRede: false, antesDeLer: null, lidas: 0, canais: new Set(), criados: 0 };
  b.membros = Object.fromEntries([[M, "mestre", "Yuki"], [K, "mestre", "Caio"], [L, "jogador", "Lia"]]
    .map(([conta, papel, nome]) => [conta, { sala_id: S, conta, papel, nome, epoca_vista: 1, removido_em: null }]));
  const estado = () => ({ sala_id: S, status: "ativo", rodada: 1, versao: b.versao });
  const tabelas = () => ({
    salas: [{ id: S, status: "aberta", codigo: "ABCD", dono: M }],
    sala_membros: Object.values(b.membros),
    sala_estado: [estado()],
    sala_ordem_mestre: [{ sala_id: S, ordem: [{ id: "orc", nome: "SO_MESTRE" }] }],
    sala_resumos: [{ sala_id: S, combatente: "pj-lia", nome: "Lia" }, { sala_id: S, combatente: "orc", nome: "DO_ORC" }],
    sala_fichas: [{ sala_id: S, combatente: "pj-lia", parte: "ficha", versao: 1, dados: { de: "DA_LIA" } }, { sala_id: S, combatente: "orc", parte: "ficha", versao: 1, dados: { de: "DO_ORC" } }],
    sala_compartilhamentos: [],
    sala_operacoes: [{ sala_id: S, seq: 1, autor: M, dados: { texto: "SO_MESTRE" } }, { sala_id: S, seq: 2, autor: K, dados: { texto: "do Caio" } }, { sala_id: S, seq: 3, autor: L, dados: { texto: "da Lia" } }],
    sala_operacoes_publicas: [1, 2, 3].map((seq) => ({ sala_id: S, seq, publica: { texto: `p${seq}` } })),
  });
  /* O corte da RLS: o Mestre lê tudo, quem joga lê o dele e o delegado, e o removido só a própria linha de membro. */
  const passa = (conta, tabela, l) => {
    const eu = b.membros[conta];
    if (!eu) return false;
    if (eu.removido_em) return tabela === "sala_membros" && l.conta === conta;
    if (eu.papel === "mestre") return true;
    if (tabela === "sala_ordem_mestre") return false;
    if (tabela === "sala_operacoes") return l.autor === conta;
    const meus = [conta === L ? "pj-lia" : null, ...(b.delegadas[conta] ?? [])];
    return tabela !== "sala_resumos" && tabela !== "sala_fichas" ? true : meus.includes(l.combatente);
  };
  b.mandar = (tabela, linha) => { for (const c of [...b.canais]) if (passa(c.conta, tabela, linha)) for (const fn of c.fns[tabela] ?? []) fn({ new: structuredClone(linha) }); };
  /* A perda sobe a época da conta e a versão da Sala, na mesma transação, e os dois eventos saem dela. */
  b.perder = (conta, mudar, { calado = false } = {}) => {
    mudar(b);
    b.membros[conta] = { ...b.membros[conta], epoca_vista: b.membros[conta].epoca_vista + 1 };
    b.versao += 1;
    if (calado) return;
    b.mandar("sala_membros", b.membros[conta]);
    b.mandar("sala_estado", estado());
  };
  b.rebaixar = (conta, o) => b.perder(conta, () => { b.membros[conta] = { ...b.membros[conta], papel: "jogador" }; }, o);
  b.remover = (conta, o) => b.perder(conta, () => { b.membros[conta] = { ...b.membros[conta], removido_em: "2026-12-22T00:00:00Z" }; }, o);
  b.revogar = (conta, o) => b.perder(conta, () => { b.delegadas[conta] = []; }, o);
  b.mexer = () => { b.versao += 1; b.mandar("sala_estado", estado()); };
  b.ler = async (conta, tabela, { filtro = null } = {}) => {
    b.lidas += 1;
    await b.antesDeLer?.(tabela);
    if (b.semRede) throw new globalThis.__ErroFalso("Sem Conexão", { rede: true });
    if (!conta) throw new globalThis.__ErroFalso(`permission denied for table ${tabela}`); // sem sessão o banco recusa, não devolve lista vazia
    let depoisDe = 0;
    filtro?.({ gt: (_c, n) => { depoisDe = n; } });
    return tabelas()[tabela].filter((l) => passa(conta, tabela, l) && !(l.seq <= depoisDe)).map((l) => structuredClone(l));
  };
  b.sb = (aparelho) => ({
    auth: {
      getSession: async () => ({ data: { session: aparelho.sessao() } }),
      onAuthStateChange: (fn) => { aparelho.ouvintes.add(fn); return { data: { subscription: { unsubscribe: () => aparelho.ouvintes.delete(fn) } } }; },
    },
    realtime: { setAuth: async () => {} },
    channel(nome) {
      const c = {
        get conta() { return aparelho.conta; }, nome, fns: {}, aoStatus: null,
        on(tipo, filtro, fn) { if (tipo === "postgres_changes") (c.fns[filtro.table] ??= []).push(fn); return c; },
        subscribe(fn) { c.aoStatus = fn; b.canais.add(c); setImmediate(() => { if (b.canais.has(c)) fn("SUBSCRIBED"); }); return c; },
        track: async () => {}, presenceState: () => ({}),
      };
      b.criados += 1;
      return c;
    },
    async removeChannel(c) { b.canais.delete(c); await null; c.aoStatus?.("CLOSED"); },
  });
  return b;
}

/**
 * Um aparelho: o que ele guarda e a sessão, que é uma só para todas as abas. `entrar` é o login feito em outra aba (null é a saída), e
 * `calado` é o aviso que não chegou a esta. `abrir` abre a Sala, e `vistos` guarda o texto de TODO retrato que a tela chegou a receber.
 */
function novoAparelho(b, conta, armazem = novoArmazem()) {
  const a = { armazem, conta, ouvintes: new Set(), aoLer: null, sessao: () => (a.conta ? { user: { id: a.conta } } : null) };
  a.avisar = (evento, sessao = a.sessao()) => { for (const fn of [...a.ouvintes]) fn(evento, sessao); };
  a.entrar = (nova, { calado = false } = {}) => { a.conta = nova; if (!calado) a.avisar(nova ? "SIGNED_IN" : "SIGNED_OUT"); };
  const sb = b.sb(a);
  a.abrir = async () => {
    globalThis.__redeFalsa = { cliente: async () => sb, lerTabela: (tabela, _s, o) => { a.aoLer?.(tabela); return b.ler(a.conta, tabela, o); } };
    const c = abrirCliente(S, { armazem });
    const vistos = [JSON.stringify(c.ler())];
    c.ouvir(() => vistos.push(JSON.stringify(c.ler())));
    await c.pronto.catch(() => {});
    await respirar();
    return { c, vistos, r: () => c.ler() };
  };
  return a;
}
const abrir = (b, conta, armazem) => novoAparelho(b, conta, armazem).abrir();
const MARCAS = ["SO_MESTRE", "DO_ORC", "DA_LIA"];
const marcas = (v) => { const texto = typeof v === "string" ? v : JSON.stringify(v ?? null); return MARCAS.filter((x) => texto.includes(x)); };
const viuAlgum = (a) => MARCAS.filter((x) => a.vistos.some((v) => v.includes(x)));
const guardado = (armazem) => armazem.getItem(CHAVE_CACHE(S));
const seqs = (mapa) => Object.keys(mapa).join(" ");

/* ============================================================ */
/* 1. O retrato guardado é de uma conta                          */
/* ============================================================ */
{
  const b = novaSala();
  const armazem = novoArmazem();
  const caio = await abrir(b, K, armazem);
  await espera(GUARDAR_MS);
  t("1. o co-Mestre lê e guarda a Sala de Mestre", [marcas(caio.r()), marcas(guardado(armazem)), caio.r().fase], [["SO_MESTRE", "DO_ORC", "DA_LIA"], ["SO_MESTRE", "DO_ORC", "DA_LIA"], "pronta"]);
  await caio.c.desligar();

  const doCaio = guardado(armazem);
  b.semRede = true;
  const semRede = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  t("1. outra conta no aparelho, sem rede: erro na tela, nada do que ele leu, e o guardado dele inteiro", [semRede.r().fase, viuAlgum(semRede), guardado(armazem) === doCaio], ["erro", [], true]);
  await semRede.c.desligar();
  b.semRede = false;

  const lia = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  t("1. com rede: a Lia só recebeu o que é dela, do começo ao fim", [viuAlgum(lia), marcas(guardado(armazem)), JSON.parse(guardado(armazem)).eu.conta], [["DA_LIA"], ["DA_LIA"], L]);
  await lia.c.desligar();

  const quebrado = await abrir(b, L, novoArmazem({ [CHAVE_CACHE(S)]: "{torto" }));
  t("1. o guardado quebrado não impede a abertura", [quebrado.r().fase, marcas(quebrado.r())], ["pronta", ["DA_LIA"]]);
  await quebrado.c.desligar();
}

/* ============================================================ */
/* 2. Rebaixado com a Sala aberta                                */
/* ============================================================ */
{
  const b = novaSala();
  const armazem = novoArmazem();
  const caio = await abrir(b, K, armazem);
  b.mandar("sala_operacoes", { sala_id: S, seq: 4, autor: M, dados: { texto: "SO_MESTRE ao vivo" } });
  t("2. antes: o Registro completo e a ordem", [seqs(caio.r().operacoes), !!caio.r().ordem, seqs(caio.r().recebidasAoVivo)], ["1 2 3 4", true, "4"]);
  b.rebaixar(K);
  await respirar();
  const r = caio.r();
  t("2. depois: nada de Mestre no retrato", [marcas(r), r.eu.papel, r.ordem, Object.keys(r.fichas), seqs(r.recebidasAoVivo)], [[], "jogador", null, [], ""]);
  t("2. o Registro dele é o próprio e o público", [seqs(r.operacoes), seqs(r.publicas), r.fase], ["2", "1 2 3", "pronta"]);
  await espera(GUARDAR_MS);
  t("2. e no guardado também não", [marcas(guardado(armazem)), JSON.parse(guardado(armazem)).eu.papel], [[], "jogador"]);
  await caio.c.desligar();
}
{
  // A leitura começa com ele Mestre e termina com ele rebaixado: as fichas e o Registro vieram de antes, e a linha de membro de depois.
  const b = novaSala();
  const caio = await abrir(b, K, novoArmazem());
  b.antesDeLer = async (tabela) => {
    if (tabela !== "sala_membros") return;
    b.antesDeLer = null;
    await respirar(3);
    b.rebaixar(K, { calado: true });
  };
  b.mexer();
  await respirar(30);
  t("2. a leitura partida ao meio pelo rebaixamento não deixa nada de Mestre", [marcas(caio.r()), caio.r().eu.papel, seqs(caio.r().operacoes)], [[], "jogador", "2"]);
  await caio.c.desligar();
}
{
  // O outro sentido segue como era: promovido, ele passa a ler a ordem sem reabrir a Sala.
  const b = novaSala();
  const lia = await abrir(b, L, novoArmazem());
  b.membros[L] = { ...b.membros[L], papel: "mestre" };
  b.mandar("sala_membros", b.membros[L]);
  b.mexer();
  await respirar(30);
  t("2. promovida: a ordem e a ficha do Orc chegam", [lia.r().eu.papel, !!lia.r().ordem, marcas(lia.r())], ["mestre", true, ["SO_MESTRE", "DO_ORC", "DA_LIA"]]);
  await lia.c.desligar();
}

/* ============================================================ */
/* 3. Rebaixado com o aparelho fechado                           */
/* ============================================================ */
{
  const b = novaSala();
  const armazem = novoArmazem();
  const antes = await abrir(b, K, armazem);
  await espera(GUARDAR_MS);
  await antes.c.desligar();
  b.rebaixar(K, { calado: true });
  const caio = await abrir(b, K, armazem);
  t("3. na volta, a leitura de Mestre não aparece nem por um instante", [viuAlgum(caio), caio.r().eu.papel, seqs(caio.r().operacoes), seqs(caio.r().publicas)], [[], "jogador", "2", "1 2 3"]);
  await espera(GUARDAR_MS);
  t("3. e o guardado de Mestre foi trocado", marcas(guardado(armazem)), []);
  await caio.c.desligar();
}

/* ============================================================ */
/* 4. Removido com a Sala aberta                                 */
/* ============================================================ */
const VAZIO = (r) => [r.sala, r.estado, r.ordem, r.membros, r.resumos, r.fichas, r.compartilhamentos, r.operacoes, r.publicas, r.recebidasAoVivo, r.online];
const NADA = [null, null, null, {}, {}, {}, [], {}, {}, {}, []];
{
  const b = novaSala();
  const armazem = novoArmazem();
  const lia = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  t("4. antes: a Sala na tela e guardada, num canal só", [marcas(lia.r()), marcas(guardado(armazem)), b.canais.size], [["DA_LIA"], ["DA_LIA"], 1]);
  // Um evento comum deixa a gravação do guardado marcada para daqui a pouco, e uma leitura começa e fica no meio do caminho.
  let soltar;
  const presa = new Promise((r) => { soltar = r; });
  b.antesDeLer = async (tabela) => { if (tabela === "sala_fichas") await presa; };
  b.mexer();
  await respirar();
  const lidas = b.lidas;
  b.remover(L);
  t("4. no próprio evento: sem retrato, sem guardado e fora do canal", [lia.r().fase, lia.r().eu.removido, VAZIO(lia.r()), guardado(armazem), b.canais.size], ["removido", true, NADA, null, 0]);
  b.antesDeLer = null;
  soltar();
  await respirar(30);
  t("4. a leitura que estava a caminho não devolve nada", [VAZIO(lia.r()), lia.r().fase], [NADA, "removido"]);
  const criados = b.criados;
  window.dispatchEvent(new Event("offline"));
  window.dispatchEvent(new Event("online"));
  document.dispatchEvent(new Event("visibilitychange"));
  await espera(GUARDAR_MS);
  t("4. nada é gravado depois, e a volta da rede não reabre o canal nem lê de novo", [guardado(armazem), b.criados - criados, b.lidas - lidas, lia.r().fase], [null, 0, 0, "removido"]);
  await lia.c.desligar();
}
{
  // A remoção que chega pela leitura, e não pelo evento (o canal estava fora): dá no mesmo.
  const b = novaSala();
  const armazem = novoArmazem();
  const lia = await abrir(b, L, armazem);
  b.remover(L, { calado: true });
  for (const c of [...b.canais]) for (const fn of c.fns.sala_estado) fn({ new: { sala_id: S, versao: 99 } });
  await respirar(30);
  await espera(GUARDAR_MS);
  t("4. removido descoberto na leitura", [lia.r().fase, VAZIO(lia.r()), guardado(armazem), b.canais.size], ["removido", NADA, null, 0]);
  await lia.c.desligar();
}

/* ============================================================ */
/* 5. Removido com o aparelho fechado                            */
/* ============================================================ */
{
  const b = novaSala();
  const armazem = novoArmazem();
  const antes = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  await antes.c.desligar();
  const doDela = guardado(armazem);
  const criados = b.criados;
  b.remover(L, { calado: true });
  const lia = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  t("5. nada do guardado aparece, ele some, e nenhum canal abre", [viuAlgum(lia), lia.r().fase, VAZIO(lia.r()), guardado(armazem), b.criados - criados], [[], "removido", NADA, null, 0]);
  await lia.c.desligar();

  // No modelo 1 remover não mexe na época da conta: quem diz é a linha de membro, antes de o guardado voltar à tela.
  b.membros[L] = { ...b.membros[L], epoca_vista: JSON.parse(doDela).membros[L].epoca_vista };
  armazem.setItem(CHAVE_CACHE(S), doDela);
  const semEpoca = await abrir(b, L, armazem);
  t("5. sem a época andar, também", [viuAlgum(semEpoca), semEpoca.r().fase, guardado(armazem)], [[], "removido", null]);
  await semEpoca.c.desligar();

  delete b.membros[L];
  armazem.setItem(CHAVE_CACHE(S), doDela);
  const sumiu = await abrir(b, L, armazem);
  const codigo = await sumiu.c.pronto.then(() => null, (e) => e.codigo);
  t("5. a Sala que não existe mais para a conta: o mesmo", [codigo, viuAlgum(sumiu), sumiu.r().fase, guardado(armazem), b.criados - criados], ["Sala Ausente", [], "removido", null, 0]);
  await sumiu.c.desligar();
}

/* ============================================================ */
/* 6. A ficha delegada                                           */
/* ============================================================ */
{
  const b = novaSala();
  b.delegadas[L] = ["orc"];
  const armazem = novoArmazem();
  const lia = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  t("6. delegada: a ficha do Orc na tela e guardada", [marcas(lia.r()), marcas(guardado(armazem))], [["DO_ORC", "DA_LIA"], ["DO_ORC", "DA_LIA"]]);
  b.revogar(L);
  await respirar();
  t("6. revogada: ela sai do retrato, com o resumo, e a própria fica", [marcas(lia.r()), Object.keys(lia.r().fichas), Object.keys(lia.r().resumos)], [["DA_LIA"], ["pj-lia"], ["pj-lia"]]);
  await espera(GUARDAR_MS);
  t("6. e do guardado", marcas(guardado(armazem)), ["DA_LIA"]);
  await lia.c.desligar();

  // Com o aparelho fechado: a época da conta andou, e o guardado é de antes.
  b.delegadas[L] = ["orc"];
  const deNovo = await abrir(b, L, armazem);
  await espera(GUARDAR_MS);
  await deNovo.c.desligar();
  t("6. delegada de novo, e guardada", marcas(guardado(armazem)), ["DO_ORC", "DA_LIA"]);
  b.revogar(L, { calado: true });
  const volta = await abrir(b, L, armazem);
  t("6. revogada com o aparelho fechado: a ficha do Orc não aparece nem por um instante", [viuAlgum(volta), marcas(volta.r())], [["DA_LIA"], ["DA_LIA"]]);
  const primeiro = JSON.parse(volta.vistos[1]);
  t("6. o Registro guardado fica, e a época já é a de agora", [seqs(primeiro.operacoes), seqs(primeiro.publicas), primeiro.membros[L].epoca_vista, primeiro.fichas], ["3", "1 2 3", b.membros[L].epoca_vista, {}]);
  await espera(GUARDAR_MS);
  await volta.c.desligar();

  const semPerda = await abrir(b, L, armazem);
  t("6. quem não perdeu nada recarrega com a tela cheia desde o primeiro retrato", [JSON.parse(semPerda.vistos[1]).fase, marcas(semPerda.vistos[1])], ["conectando", ["DA_LIA"]]);
  await semPerda.c.desligar();
}

/* ============================================================ */
/* 7. O que cada perda apaga do aparelho                         */
/* ============================================================ */
const PARTES = ["", ":vista", ":retratos", ":fila", ":projetor", ":mestres", ":macros"];
const TODAS = "retrato :vista :retratos :fila :projetor :mestres :macros";
const partesDe = (armazem, id = S) => PARTES.filter((p) => armazem.m.has(CHAVE_CACHE(id) + p)).map((p) => p || "retrato").join(" ");
const lance = (opId) => ({ opId, esperado: { versao: 1, status: "ativo", rodada: 1, ativoId: null }, documento: { nome: "SO_MESTRE" }, sessoes: [], eventos: [] });
/* O que um Mestre deixa no aparelho, cada parte com o dono escrito como o site escreve. A memória do projetor e os retratos não têm dono. */
function encher(armazem, conta, id = S) {
  armazem.setItem(`${CHAVE_CACHE(id)}:vista`, JSON.stringify({ v: 1, conta }));
  for (const p of [":retratos", ":projetor", ":macros"]) armazem.setItem(CHAVE_CACHE(id) + p, "x");
  guardarFila(armazem, id, { conta, lance: lance(`lance_${conta}`), pendentes: 2 });
}
const lancesDe = (armazem) => lerFilasGuardadas(armazem, S).map((x) => `${x.conta} ${x.lance.opId} ${x.pendentes}`);
{
  const cheio = () => {
    const a = novoArmazem();
    for (const id of [S, "sala-2"]) {
      encher(a, M, id);
      a.setItem(CHAVE_CACHE(id), JSON.stringify({ salaId: id, eu: { conta: M, papel: "mestre" } }));
      a.setItem(`${CHAVE_CACHE(id)}:mestres`, JSON.stringify([M]));
    }
    return a;
  };
  const sobra = (fn, a = cheio()) => { fn(a); return [S, "sala-2"].map((id) => partesDe(a, id)); };
  t("7. quem não é Mestre perde o que só um Mestre guarda", sobra((armazem) => esquecerNoAparelho(S, { conta: M, armazem })), ["retrato :vista :macros", TODAS]);
  t("7. quem foi removido perde tudo da Sala, menos as macros", sobra((armazem) => esquecerNoAparelho(S, { conta: M, tudo: true, armazem })), [":macros", TODAS]);
  t("7. a perda de outra conta, ou de ninguém, não leva nada", [L, null, undefined].map((conta) => sobra((armazem) => esquecerNoAparelho(S, { conta, tudo: true, armazem }))[0]), [TODAS, TODAS, TODAS]);
  t("7. a Sala que fechou também leva a memória do projetor", sobra((armazem) => V.esquecerMapa(S, armazem)), ["retrato :macros", TODAS]);
  const semDono = novoArmazem(Object.fromEntries(PARTES.filter((p) => p !== ":mestres").map((p) => [CHAVE_CACHE(S) + p, "x"])));
  t("7. sem saber quem perdeu, nem o que não tem dono sai", sobra((armazem) => esquecerNoAparelho(S, { tudo: true, armazem }), semDono)[0], "retrato :vista :retratos :fila :projetor :macros");
  t("7. o que não diz de quem é sai com quem perdeu", sobra((armazem) => esquecerNoAparelho(S, { conta: M, tudo: true, armazem }), semDono)[0], ":macros");

  // Dois Mestres no mesmo aparelho: cada um leva o lance dele, e o que serve aos dois sai com o último.
  const dois = cheio();
  guardarFila(dois, S, { conta: K, lance: lance("lance_k") });
  dois.setItem(`${CHAVE_CACHE(S)}:mestres`, JSON.stringify([M, K]));
  esquecerNoAparelho(S, { conta: K, armazem: dois });
  t("7. o co-Mestre rebaixado leva o lance dele, e o da Mestra segue inteiro", [lancesDe(dois), partesDe(dois), dois.getItem(`${CHAVE_CACHE(S)}:mestres`)], [["m lance_m 2"], TODAS, '["m"]']);
  esquecerNoAparelho(S, { conta: M, armazem: dois });
  t("7. a memória do projetor sai com o último Mestre", partesDe(dois), "retrato :vista :macros");

  const quebra = { getItem() { throw new Error("sem armazém"); }, setItem() { throw new Error("sem armazém"); }, removeItem() { throw new Error("sem armazém"); } };
  t("7. sem armazém, ninguém quebra", [esquecerNoAparelho(S, { conta: M, tudo: true, armazem: quebra }), esquecerNoAparelho(S, { conta: M, armazem: null })], [undefined, undefined]);
}

/* ============================================================ */
/* 8. Os Mestres que ficam seguem a época                        */
/* ============================================================ */
{
  const membro = (conta, papel, epoca = 1, extra = {}) => [conta, { conta, papel, epoca_vista: epoca, ...extra }];
  /* Um retrato na mão e uma Sala com a época dos Mestres. `diario` conta, em ordem, quem abriu e quem saiu. */
  const cenario = () => {
    const x = { diario: [], lidas: 0, epoca: 1, falhar: false, segurar: null, retrato: { eu: { conta: M, papel: "mestre" }, membros: Object.fromEntries([membro(M, "mestre"), membro(K, "mestre"), membro(L, "jogador")]) } };
    const ouvintes = new Set();
    x.mudar = async (membros) => { x.retrato = { ...x.retrato, membros: { ...x.retrato.membros, ...Object.fromEntries(membros) } }; for (const fn of [...ouvintes]) fn(); await respirar(3); };
    x.sair = async (conta) => { const { [conta]: _fora, ...resto } = x.retrato.membros; x.retrato = { ...x.retrato, membros: resto }; for (const fn of [...ouvintes]) fn(); await respirar(3); };
    x.parar = seguirMestres({
      salaId: S, cliente: { ler: () => x.retrato, ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); } },
      lerSala: async () => { x.lidas += 1; await x.segurar; if (x.falhar) throw Object.assign(new Error("Sem Conexão"), { codigo: "Sem Conexão" }); return { epoca_mestres: x.epoca }; },
      abrir: async (ep) => { x.diario.push(`+${ep}`); return () => x.diario.push(`-${ep}`); },
      aoTrocar: () => x.diario.push("reler"),
    });
    x.ouvintes = ouvintes;
    return x;
  };
  const x = cenario();
  await respirar(3);
  t("8. abre no tópico de agora, sem pedir releitura", [x.diario, x.lidas], [["+1"], 1]);
  await x.mudar([membro(L, "jogador", 2)]);
  t("8. a época de quem joga muda a toda hora, e não custa leitura nenhuma", x.lidas, 1);
  x.epoca = 2;
  await x.sair(L);
  t("8. removida quem só jogava: entra no novo antes de sair do velho, e relê o que passou", x.diario, ["+1", "+2", "-1", "reler"]);
  x.epoca = 3;
  await x.mudar([membro(K, "jogador", 2)]);
  t("8. rebaixado o co-Mestre: troca de novo", x.diario.slice(4), ["+3", "-2", "reler"]);
  await x.mudar([membro(K, "mestre", 2)]);
  t("8. promovido: a época é a mesma, e ninguém troca", [x.diario.length, x.lidas], [7, 4]);
  await x.mudar([membro(M, "jogador", 2)]);
  t("8. quem deixa de ser Mestre sai, e nem pergunta pela época nova", [x.diario.slice(7), x.lidas], [["-3"], 4]);
  x.parar();
  t("8. parar larga o retrato", [x.ouvintes.size, x.diario.length], [0, 8]);

  const y = cenario();
  await respirar(3);
  y.falhar = true;
  y.epoca = 2;
  const antes = avisos.length;
  await y.sair(L);
  t("8. sem rede fica onde está, e não insiste sozinho", [y.diario, y.lidas, avisos.length - antes], [["+1"], 2, 1]);
  y.falhar = false;
  await y.mudar([]);
  t("8. a próxima mudança do retrato confere de novo", y.diario, ["+1", "+2", "-1", "reler"]);
  // Duas mudanças enquanto a leitura anda: uma conferência a mais, e só o último tópico fica aberto.
  let soltar;
  y.segurar = new Promise((r) => { soltar = r; });
  y.epoca = 3;
  await y.mudar([membro(K, "jogador", 2)]);
  await y.sair(K);
  const lidas = y.lidas;
  y.segurar = null;
  y.epoca = 4;
  soltar();
  await respirar(6);
  t("8. duas perdas seguidas: uma leitura a mais, e só o tópico de agora", [y.lidas - lidas, y.diario.slice(4)], [1, ["+4", "-2", "reler"]]);
  y.segurar = new Promise((r) => { soltar = r; });
  y.epoca = 5;
  await y.mudar([membro("nova", "jogador")]);
  y.parar();
  soltar();
  await respirar(6);
  t("8. parar no meio da conferência não abre tópico nenhum", y.diario.slice(7), ["-4"]);
}

/* ============================================================ */
/* 9 e 10. O mapa do Mestre                                      */
/* ============================================================ */
const R1 = { modo: "revelar", forma: { tipo: "retangulo", pontos: [[0, 0], [500, 500]] } };
const C1 = { modo: "cobrir", forma: { tipo: "retangulo", pontos: [[100, 100], [200, 200]] } };
const cenaCom = (nevoa) => normalizarCena({ id: "c1", nome: "Taverna", largura: 4096, altura: 3000, pisos: [
  { id: "p1", ordem: 0, nevoa, paredes: [{ id: "w1", a: [-500, 10], b: [700, 900], tipo: "parede" }] }, { id: "p2", ordem: 1 }] });
const onde = { cenaId: "c1", pisoId: "p1" };
const bola = (x, y, modo) => ({ modo, forma: { tipo: "circulo", pontos: [[x, y], [x + 64, y]] } });
const traco = (n, modo = "revelar") => Array.from({ length: n }, (_, i) => bola(100 + i * 32, 300, modo));
const volta = (n) => Array.from({ length: n }, (_, i) => bola(1500 + 900 * Math.cos((2 * Math.PI * i) / n), 1500 + 900 * Math.sin((2 * Math.PI * i) / n), "revelar"));
const pincelada = (passos) => N.passoDaNevoa({ ...onde, passos });
{
  const sinal = (ligada, edicoes) => {
    const antes = cenaCom({ ligada, passos: [R1, C1] });
    let depois = antes;
    for (const e of edicoes) { try { depois = e(depois) ?? depois; } catch { /* como o envio faz */ } }
    return V.pisosSoRevelados(antes, normalizarCena({ ...depois, id: "c1" }), edicoes).has("p1");
  };
  const REVELAM = {
    "um Revelar": [pincelada([R1])], "um traço curto": [pincelada(traco(10))], "dez traços": Array.from({ length: 10 }, () => pincelada(traco(20))),
    "um traço que o Pincel compacta": [pincelada(traco(100))], "uma volta fechada compactada": [pincelada(volta(200))],
  };
  const COBREM = {
    "um Cobrir": [pincelada([C1])], "um traço de Cobrir compactado": [pincelada(traco(100, "cobrir"))], "nove traços de Revelar e um Cobrir": [...Array.from({ length: 9 }, () => pincelada(traco(20))), pincelada([C1])],
    "Cobrir Tudo": [N.passoDeTudo({ ...onde, modo: "cobrir" })], "a volta a uma cena guardada": [() => cenaCom({ ligada: true, passos: [R1] })], "um piso que não existe mais": [N.passoDaNevoa({ ...onde, pisoId: "p9", passos: [R1] })],
  };
  const comSinal = (ligada, casos) => Object.entries(casos).filter(([, e]) => sinal(ligada, e)).map(([nome]) => nome);
  t("9. ligada: só revela, com as ferramentas de verdade", comSinal(true, REVELAM), Object.keys(REVELAM));
  t("9. ligada: o que cobre nunca leva o aviso", comSinal(true, COBREM), []);
  t("9. ligada: Revelar Tudo e desligar só mostram mais", [sinal(true, [N.passoDeTudo({ ...onde, modo: "revelar" })]), sinal(true, [N.passoDeLigarNevoa({ ...onde, ligada: false })])], [true, true]);
  t("9. desligada: ligar esconde, mesmo pelo Revelar Tudo", [sinal(false, [N.passoDeLigarNevoa({ ...onde, ligada: true })]), sinal(false, [N.passoDeTudo({ ...onde, modo: "revelar" })]), ...comSinal(false, COBREM)], [false, false]);
}
{
  const tabelas = { salas: [{ id: S, epoca_todos: 1 }], sala_cenas: [{ cena_id: "c1", versao: 1, dados: cenaCom({ ligada: true, passos: [R1, C1] }) }], sala_tokens: [], sala_nevoa: [], sala_movimentos: [], sala_pedidos_movimento: [], sala_midia: [] };
  const [nevoas, canais] = [[], []];
  const ErroDaSala = (codigo) => Object.assign(new Error(codigo), { codigo });
  const transporte = {
    async rpc(nome, a) {
      if (nome === "emitir") throw ErroDaSala("Operação Inválida"); // o mapa está ligado no servidor
      if (nome === "gravar_nevoa") nevoas.push(structuredClone(a));
      return { versao: nevoas.length };
    },
    ler: async (tabela) => tabelas[tabela].map((l) => ({ ...l })),
    ouvirTabelas: async (topico) => { const c = { topico }; canais.push(c); return () => { c.saiu = true; }; },
    ouvirEventos: async () => () => {},
  };
  const encontro = { id: "e1", regras: { modo: "livre", mesa: { cenaAtiva: "c1" } }, combatentes: [] };
  const mapa = V.criarMapaDaSala({
    salaId: S, encontroId: "e1", transporte, lista: { ler: () => ({ encontros: [encontro] }), ouvir: () => () => {}, atualizar() {} }, aplicarNoVtt,
    lojaLocal: { lerCena: () => null, flush: async () => ({ ok: true }) }, deposito: { manifestos: async () => ({}), lerBloco: async () => null }, midia: { ligada: () => false, baixar: async () => null },
  });
  await mapa.pronto;
  const editar = async (passo) => { mapa.lojaDeCenas.editar("c1", passo); await mapa.lojaDeCenas.flush("c1"); return nevoas.at(-1)?.p_dados; };
  const revelou = await editar(pincelada(traco(100)));
  t("9. a névoa que só revela vai ao banco com o aviso", [nevoas.length, revelou.soRevela, revelou.passos.length > 0], [1, true, true]);
  t("9. e o aviso não fica na cena", "soRevela" in mapa.lojaDeCenas.lerCena("c1").pisos[0].nevoa, false);
  const cobriu = await editar(pincelada([C1]));
  t("9. a que cobre vai sem ele", [nevoas.length, "soRevela" in cobriu], [2, false]);

  const abertos = () => canais.filter((c) => !c.saiu).map((c) => c.topico);
  t("10. o mapa ouve a Sala na época de agora", abertos(), [`sala:${S}:todos:1`]);
  tabelas.salas = [{ id: S, epoca_todos: 2 }];
  await mapa.reler();
  t("10. a época nova troca o tópico", abertos(), [`sala:${S}:todos:2`]);
  tabelas.salas = [];
  await mapa.reler();
  t("10. a conta que não lê mais a Sala sai do tópico", abertos(), []);
  tabelas.salas = [{ id: S, epoca_todos: 2 }];
  await mapa.reler();
  t("10. e volta a ele se voltar a ler", abertos(), [`sala:${S}:todos:2`]);
  mapa.desligar();
}
{
  // Quem escuta no canal de outra parte (notas e extensões, no do mapa) fica sabendo que ele sumiu, e confere a época na hora.
  const canais = [];
  const abrirCanal = (topico) => { const c = { topic: `realtime:${topico}`, ouvintes: [], on(_t, _f, fn) { c.ouvintes.push(fn); return c; }, subscribe() { return c; } }; canais.push(c); return c; };
  const sb = { realtime: { setAuth: async () => {} }, getChannels: () => canais, channel: abrirCanal, removeChannel: async (c) => { canais.splice(canais.indexOf(c), 1); } };
  const passar = [];
  const deVerdade = [globalThis.setInterval, globalThis.clearInterval];
  globalThis.setInterval = (fn) => passar.push(fn);
  globalThis.clearInterval = () => {};
  const tr = V.transporteDoMapa({ cliente: async () => sb, rpc: async () => {} });
  const ouvidos = [];
  const relogio = () => { for (const f of passar) f(); };
  let avisos = 0;
  abrirCanal("sala:x:todos:1");
  const sair = await tr.ouvirEventos("sala:x:todos:1", ["notas"], (_e, m) => ouvidos.push(m), { soExistente: true, aoReligar: () => { avisos += 1; } });
  relogio();
  t("10. com o canal no lugar ninguém é avisado", [avisos, canais[0].ouvintes.length], [0, 1]);
  canais.length = 0;
  relogio(); relogio(); relogio();
  t("10. o dono saiu do canal: um aviso só, e o canal não nasce aqui", [avisos, canais.length], [1, 0]);
  abrirCanal("sala:x:todos:1");
  relogio(); relogio();
  canais[0].ouvintes.forEach((f) => f({ payload: "oi" }));
  t("10. o mesmo canal de volta: escuta nele, e avisa que algo pode ter passado", [avisos, canais[0].ouvintes.length, ouvidos], [2, 1, ["oi"]]);
  sair();
  await tr.ouvirEventos("sala:x:todos:2", ["notas"], () => {}, { soExistente: true, aoReligar: () => { avisos += 1; } });
  passar.shift();
  relogio();
  t("10. quem chegou antes do canal espera por ele, sem aviso", avisos, 2);
  Object.assign(globalThis, { setInterval: deVerdade[0], clearInterval: deVerdade[1] });
}

/* ============================================================ */
/* 11. As ligações da SalaPagina                                 */
/* ============================================================ */
{
  const pagina = readFileSync(new URL("../src/nuvem/SalaPagina.jsx", import.meta.url), "utf8").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const efeito = /useEffect\(\(\) => \{\n\s*if \(fase === FASE\.FECHADA\)[\s\S]*?\n {2}\}, \[([^\]]*)\]\);/.exec(pagina);
  t("11. a limpeza roda a cada troca de fase e de papel, com ou sem dev_vtt", [efeito?.[1], /vttLigado/.test(efeito?.[0] ?? "vttLigado")], ["fase, papel, cliente", false]);
  t("11. o que a conta do retrato perdeu sai do aparelho, pelo retrato de agora", /\n\s*esquecerOPerdido\(cliente\.ler\(\)\);/.test(efeito?.[0]), true);
  t("11. os dois ouvintes dos Mestres seguem a época", [pagina.split("rede.seguirMestres(").length - 1, /aoTrocar: \(\) => fn\(null\)/.test(pagina), /rede: \{ \.\.\.banco, ouvirEncontro \}/.test(pagina)], [2, true, true]);
  t("11. e o mapa do Mestre troca a época de todos no mesmo passo", /aoTrocar: \(\) => \{ mapa\.reler\(\)\.catch\(\(\) => \{\}\); \}/.test(pagina), true);
  t("11. de fora da Sala, o que ficou de uma Sala de que a conta saiu é apagado, em nome da conta que saiu",
    /salasDeQueSai\(\)\.then\(\(saidas\) => \{ for \(const \{ salaId, conta \} of saidas\) esquecerNoAparelho\(salaId, \{ conta, tudo: true \}\); \}\)/.test(pagina), true);
  t("11. ninguém mais apaga do aparelho na página", pagina.split("esquecerNoAparelho(").length - 1, 1);
}

/* ============================================================ */
/* 12. Trocar de conta não é perder o acesso                     */
/* ============================================================ */
const FORA = "z"; // uma conta que nunca esteve na Sala
const TROCADA = ["erro", "Conta Trocada, Atualize a Página", null, NADA];
const fim = (a) => [a.r().fase, a.r().erro, a.r().eu, VAZIO(a.r())];
const foto = (armazem) => [...armazem.m].sort();
/* A página, no efeito que apaga: o que a conta do retrato perdeu. */
const comoAPagina = (a, armazem) => esquecerOPerdido(a.c.ler(), armazem);
/* A Mestra com a Sala aberta, tudo guardado e um lance que não saiu. */
async function mestraNaSala(b = novaSala(), armazem = novoArmazem()) {
  const ap = novoAparelho(b, M, armazem);
  const dela = await ap.abrir();
  encher(armazem, M);
  await espera(GUARDAR_MS);
  return { b, ap, armazem, dela, antes: foto(armazem) };
}
{
  const { b, ap, armazem, dela, antes } = await mestraNaSala();
  t("12. antes: a Mestra na Sala, e o aparelho sabe quem a conduz daqui", [dela.r().fase, partesDe(armazem), armazem.getItem(`${CHAVE_CACHE(S)}:mestres`)], ["pronta", TODAS, '["m"]']);
  for (const evento of ["TOKEN_REFRESHED", "SIGNED_IN", "USER_UPDATED"]) ap.avisar(evento);
  ap.avisar("INITIAL_SESSION", null); // a rede falhou na renovação: não é uma saída
  t("12. os avisos da própria conta não mudam nada", [dela.r().fase, dela.r().eu?.conta, b.canais.size], ["pronta", M, 1]);

  const [lidas, criados] = [b.lidas, b.criados];
  ap.entrar(FORA);
  t("12. outra conta entrou em outra aba: na hora a tela larga a Sala e o canal, e avisa", [...fim(dela), b.canais.size], [...TROCADA, 0]);
  comoAPagina(dela, armazem);
  b.mexer();
  await dela.c.relerTudo().catch(() => {});
  for (const e of ["offline", "online"]) window.dispatchEvent(new Event(e));
  document.dispatchEvent(new Event("visibilitychange"));
  await respirar(30);
  await espera(GUARDAR_MS);
  t("12. nada do que a Mestra guardou some nem muda, com o lance que não saiu", [foto(armazem), lancesDe(armazem)], [antes, ["m lance_m 2"]]);
  t("12. e a tela não volta sozinha com a outra conta", [...fim(dela), b.criados - criados], [...TROCADA, 0]);
  t("12. depois do aviso nada mais é lido, nem a pedido: sairia em nome da outra", b.lidas - lidas, 0);
  await dela.c.desligar();
  t("12. desligar larga os avisos de conta", ap.ouvintes.size, 0);

  // A conta de fora abre a Sala neste aparelho (a página pode montar outro cliente para ela).
  const deFora = await ap.abrir();
  comoAPagina(deFora, armazem);
  await espera(GUARDAR_MS);
  t("12. a conta de fora não vê nada da Mestra, e não apaga nada", [deFora.r().fase, deFora.r().eu, viuAlgum(deFora), foto(armazem)], ["removido", { conta: FORA, removido: true }, [], antes]);
  await deFora.c.desligar();

  ap.entrar(M);
  const deVolta = await ap.abrir();
  t("12. a Mestra volta com a tela cheia desde o primeiro retrato, e o lance espera por ela", [JSON.parse(deVolta.vistos[1]).fase, marcas(deVolta.vistos[1]), deVolta.r().fase, lancesDe(armazem)],
    ["conectando", ["SO_MESTRE", "DO_ORC", "DA_LIA"], "pronta", ["m lance_m 2"]]);
  await deVolta.c.desligar();
}
{
  // O aviso não chegou (a aba dormia): quem descobre é a leitura seguinte, que já sai com a outra conta.
  for (const [quem, conta] of [["de fora", FORA], ["que joga na mesma Sala", L], ["que também é Mestre dela", K]]) {
    const { b, ap, armazem, dela, antes } = await mestraNaSala();
    dela.vistos.length = 0;
    ap.entrar(conta, { calado: true });
    await dela.c.relerTudo().catch(() => {});
    comoAPagina(dela, armazem);
    await espera(GUARDAR_MS);
    t(`12. sem o aviso, a leitura de uma conta ${quem} não vale para a Mestra, e nada some`, [...fim(dela), b.canais.size, viuAlgum(dela), foto(armazem)], [...TROCADA, 0, [], antes]);
    await dela.c.desligar();
  }
}
{
  // A troca no meio da abertura, antes de a primeira leitura sair.
  const { b, ap, armazem, dela, antes } = await mestraNaSala();
  await dela.c.desligar();
  const criados = b.criados;
  ap.aoLer = () => { ap.conta = FORA; };
  const partida = await ap.abrir();
  comoAPagina(partida, armazem);
  await espera(GUARDAR_MS);
  t("12. trocada no meio da abertura: não vira Sala Ausente, e nada some", [...fim(partida), b.criados - criados, foto(armazem)], [...TROCADA, 0, antes]);
  await partida.c.desligar();
}
{
  // A sessão acabou, sem outra conta no lugar.
  const { b, ap, armazem, dela, antes } = await mestraNaSala();
  ap.entrar(null, { calado: true });
  const recusa = await dela.c.relerTudo().then(() => null, (e) => e.codigo);
  t("12. sem sessão o banco recusa a leitura: a tela fica como estava, e nada some", [recusa, dela.r().fase, marcas(dela.r()), foto(armazem)], ["permission denied for table salas", "pronta", ["SO_MESTRE", "DO_ORC", "DA_LIA"], antes]);
  ap.conta = M;
  b.antesDeLer = async () => { await null; ap.conta = null; }; // saiu com a leitura já no caminho
  b.membros[M] = { ...b.membros[M], nome: "Lida Tarde" };
  const tarde = await dela.c.relerTudo().then(() => null, (e) => e.codigo);
  b.antesDeLer = null;
  t("12. a leitura que chega depois da saída não entra na tela", [tarde, JSON.stringify(dela.r()).includes("Lida Tarde"), foto(armazem)], ["Conta Necessária", false, antes]);
  ap.entrar(null);
  comoAPagina(dela, armazem);
  await espera(GUARDAR_MS);
  t("12. com o aviso da saída, a tela larga a Sala e o guardado espera a conta voltar", [dela.r().fase, dela.r().erro, dela.r().eu, VAZIO(dela.r()), b.canais.size, foto(armazem)], ["erro", "Conta Necessária", null, NADA, 0, antes]);
  await dela.c.desligar();
}
{
  // A Lia joga na mesma Sala, no mesmo aparelho: ela não é Mestre, e o que é da Mestra não é dela para perder.
  const { b, ap, armazem, dela } = await mestraNaSala();
  await dela.c.desligar();
  ap.entrar(L);
  const lia = await ap.abrir();
  comoAPagina(lia, armazem);
  await espera(GUARDAR_MS);
  t("12. outra conta joga aqui: o retrato guardado passa a ser o dela, e o resto da Mestra fica", [lia.r().eu.papel, marcas(guardado(armazem)), partesDe(armazem), lancesDe(armazem)], ["jogador", ["DA_LIA"], TODAS, ["m lance_m 2"]]);
  b.remover(L);
  comoAPagina(lia, armazem);
  await espera(GUARDAR_MS);
  t("12. removida, ela leva só o dela", [lia.r().fase, partesDe(armazem), lancesDe(armazem)], ["removido", ":vista :retratos :fila :projetor :mestres :macros", ["m lance_m 2"]]);
  await lia.c.desligar();

  // E a perda da própria Mestra, quando vier, leva o resto. Aqui ela descobre na volta, pela lista das Salas de que saiu.
  b.remover(M, { calado: true });
  ap.entrar(M);
  globalThis.__sbDaRede = {
    auth: { getSession: async () => ({ data: { session: ap.sessao() } }) },
    from: () => ({ select: () => ({ eq: (_c, conta) => ({ not: async () => ({ data: Object.values(b.membros).filter((m) => m.conta === conta && m.removido_em).map((m) => ({ sala_id: m.sala_id })), error: null }) }) }) }),
  };
  const saidas = await salasDeQueSai();
  for (const { salaId, conta } of saidas) esquecerNoAparelho(salaId, { conta, tudo: true, armazem });
  t("12. a remoção da Mestra, de verdade, leva o que era dela", [saidas, partesDe(armazem)], [[{ salaId: S, conta: M }], ":macros"]);
  ap.conta = FORA;
  const deQuemNuncaEsteve = await salasDeQueSai();
  ap.conta = null;
  t("12. quem nunca esteve na Sala, ou está sem conta, não saiu de nenhuma", [deQuemNuncaEsteve, await salasDeQueSai()], [[], []]);
}
{
  // O co-Mestre rebaixado depois que outras contas passaram pelo aparelho: a perda dele continua levando tudo o que é de Mestre.
  const b = novaSala();
  const ap = novoAparelho(b, K);
  const caio = await ap.abrir();
  encher(ap.armazem, K);
  await espera(GUARDAR_MS);
  await caio.c.desligar();
  ap.entrar(L);
  const lia = await ap.abrir();
  comoAPagina(lia, ap.armazem);
  await lia.c.desligar();
  ap.entrar(K);
  const deVolta = await ap.abrir();
  comoAPagina(deVolta, ap.armazem);
  t("12. o co-Mestre volta, e o que é dele está lá", [partesDe(ap.armazem).includes(":fila :projetor :mestres"), lancesDe(ap.armazem)], [true, ["k lance_k 2"]]);
  b.rebaixar(K);
  await respirar(30);
  comoAPagina(deVolta, ap.armazem);
  await espera(GUARDAR_MS);
  t("12. rebaixado de verdade, ele perde o que só um Mestre guarda", [deVolta.r().eu.papel, marcas(guardado(ap.armazem)), partesDe(ap.armazem)], ["jogador", [], "retrato :vista :macros"]);
  await deVolta.c.desligar();
}
{
  // A Mestra e o co-Mestre conduzem do mesmo aparelho, cada um na sua vez. A perda dele não leva o que ainda serve a ela.
  const { b, ap, armazem, dela } = await mestraNaSala();
  await dela.c.desligar();
  ap.entrar(K);
  const caio = await ap.abrir();
  guardarFila(armazem, S, { conta: K, lance: lance("lance_k") });
  t("12. dois Mestres no aparelho: os dois ficam anotados", armazem.getItem(`${CHAVE_CACHE(S)}:mestres`), '["m","k"]');
  b.rebaixar(K);
  await respirar(30);
  comoAPagina(caio, armazem);
  await espera(GUARDAR_MS);
  t("12. o co-Mestre rebaixado leva só o lance dele, e a memória do projetor segue para a Mestra",
    [caio.r().eu.papel, lancesDe(armazem), partesDe(armazem), armazem.getItem(`${CHAVE_CACHE(S)}:mestres`)], ["jogador", ["m lance_m 2"], TODAS, '["m"]']);
  await caio.c.desligar();
}
{
  // Promovida com a Sala aberta, ela passa a conduzir deste aparelho. A anotação não depende de recarregar.
  const b = novaSala();
  const ap = novoAparelho(b, L);
  const lia = await ap.abrir();
  t("12. quem joga não é anotado como Mestre do aparelho", ap.armazem.getItem(`${CHAVE_CACHE(S)}:mestres`), null);
  b.membros[L] = { ...b.membros[L], papel: "mestre" };
  b.mexer();
  await respirar(30);
  t("12. a promovida é", [lia.r().eu.papel, ap.armazem.getItem(`${CHAVE_CACHE(S)}:mestres`)], ["mestre", '["l"]']);
  await lia.c.desligar();
}
{
  // O aparelho que vem do site de antes não tem a lista `:mestres`. Quem conduzia dele está no retrato guardado.
  const doSiteDeAntes = async () => {
    const x = await mestraNaSala();
    await x.dela.c.desligar();
    x.armazem.removeItem(`${CHAVE_CACHE(S)}:mestres`);
    return x;
  };
  {
    const { ap, armazem, antes } = await doSiteDeAntes();
    ap.entrar(FORA);
    const deFora = await ap.abrir();
    comoAPagina(deFora, armazem);
    await espera(GUARDAR_MS);
    t("12. aparelho do site de antes: a conta de fora não apaga nada da Mestra", [deFora.r().fase, foto(armazem)], ["removido", antes]);
    await deFora.c.desligar();
  }
  {
    const { ap, armazem } = await doSiteDeAntes();
    ap.entrar(L);
    const lia = await ap.abrir();
    await espera(GUARDAR_MS); // o retrato da Lia já está por cima do da Mestra quando a página apaga
    comoAPagina(lia, armazem);
    t("12. aparelho do site de antes: quem joga também não", [lia.r().eu.papel, marcas(guardado(armazem)), partesDe(armazem), lancesDe(armazem)], ["jogador", ["DA_LIA"], TODAS, ["m lance_m 2"]]);
    await lia.c.desligar();
  }
  {
    const { armazem, antes } = await doSiteDeAntes();
    esquecerNoAparelho(S, { conta: FORA, tudo: true, armazem });
    t("12. aparelho do site de antes: nem a lista das Salas de que a outra conta saiu, sem abrir esta", foto(armazem), antes);
  }
  {
    // O site de antes deixava o retrato da Mestra com a conta de fora no lugar da dela: não é prova de que a de fora conduz.
    const { b, ap, armazem } = await doSiteDeAntes();
    const torto = JSON.parse(guardado(armazem));
    armazem.setItem(CHAVE_CACHE(S), JSON.stringify({ ...torto, eu: { ...torto.eu, conta: FORA } }));
    b.rebaixar(M, { calado: true });
    const deVolta = await ap.abrir();
    comoAPagina(deVolta, armazem);
    await espera(GUARDAR_MS);
    t("12. aparelho do site de antes: a perda da Mestra leva o que só um Mestre guarda", [deVolta.r().eu.papel, partesDe(armazem)], ["jogador", "retrato :vista :macros"]);
    await deVolta.c.desligar();
  }
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

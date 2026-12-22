/* A FILA DO LANCE SEM REDE E A VERSÃO DO CLIENTE (VTT, Onda 7, tarefa T-56, 2026-12-21).

   `src/nuvem/sala-lance.js` (a fila de `criarListaDaSala`) e `entrarComBuild` de `src/nuvem/sala-rede.js`, sem rede e sem
   banco, contra um servidor de mentira com as regras do `gravar_encontro` (versão, estado esperado, `opId` repetido):
     1. o registro guardado (`sala_cache_v1:<sala>:fila`): ida e volta, versão, lance inválido, apagar;
     2. a entrada manda `p_build` sempre e cai na assinatura antiga quando o banco não a tem (PGRST202 ou 42883);
     3. a queda: depois das três esperas a fila PARA no lance, guarda o corpo, mostra Sem Conexão, o `esperar` recusa, e a
        rede de volta (evento do navegador, leitura periódica ou o cliente Pronto) manda o MESMO corpo com o MESMO `opId`;
     4. a resposta perdida depois de gravar: o reenvio volta `repetido` e a ação vale uma vez;
     5. a recarga: o lance guardado vai igual, o de outra conta espera por ela, o recusado não é refeito, e as ações que
        ficaram atrás dele avisam Ações Não Enviadas;
     6. a conta trocada ou a tela fechada no meio das esperas: o lance não sai em nome de outra conta e não se perde (T-68).

   A mesma fila contra o `supabase/salas.sql` de verdade está em `supabase/prova-lance-pglite.mjs` (seção 4). */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const memGlobal = new Map();
globalThis.localStorage = {
  getItem: (k) => (memGlobal.has(k) ? memGlobal.get(k) : null),
  setItem: (k, v) => memGlobal.set(k, String(v)),
  removeItem: (k) => memGlobal.delete(k),
  key: (i) => [...memGlobal.keys()][i] ?? null,
  get length() { return memGlobal.size; },
};
const A = new URL("../src/systems/afty/", import.meta.url).href;
const E = A + "encontros/";
const N = new URL("../src/nuvem/", import.meta.url).href;
await import(A + "afty-derive.js");
await import(E + "motores/index.js");
const M = await import(E + "modelo.js");
const L = await import(N + "sala-lance.js");
const { ErroDaSala, entrarComBuild, BUILD_DA_SALA } = await import(N + "sala-rede.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esperado)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const SALA = "00000000-0000-4000-8000-000000000009";
const CHAVE = L.CHAVE_DA_FILA(SALA);
const sem = () => Promise.resolve();
const voltas = async (n = 50) => { for (let i = 0; i < n; i += 1) await new Promise((ok) => setImmediate(ok)); };

function armazem() {
  const m = new Map();
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

function encontroPreparado() {
  const e = M.criarEncontro({ nome: "Mesa", grupo: "site", id: "enc1" });
  return M.normalizarEncontro({
    ...e,
    sala: { id: SALA, codigo: "ABCD", modelo: 2 },
    combatentes: [
      { id: "m1", tipo: "marcador", nome: "Guarda", iniciativa: { rolagem: 10, mod: 0, total: 10 } },
      { id: "m2", tipo: "marcador", nome: "Arqueiro", iniciativa: { rolagem: 5, mod: 0, total: 5 } },
    ],
  });
}
const comecar = (e) => ({ ...e, status: "ativo", rodada: 1, ativoId: "m1" });
const proximo = (e) => ({ ...e, ativoId: e.ativoId === "m1" ? "m2" : "m1", rodada: e.ativoId === "m2" ? e.rodada + 1 : e.rodada });
const renomear = (nome) => (e) => ({ ...e, combatentes: e.combatentes.map((c) => (c.id === "m1" ? { ...c, nome } : c)) });

/* O banco de mentira. `semRede` falha ANTES de gravar, `perderResposta` grava e perde a resposta. */
function servidorFalso() {
  const st = { doc: null, versao: 0, lances: new Map(), corpos: [], semRede: 0, perderResposta: 0, semRedeDepois: 0, gravados: [] };
  return {
    st,
    gravarEncontro(_sala, lance) {
      st.corpos.push(clone(lance));
      if (st.semRede > 0) { st.semRede -= 1; throw new ErroDaSala("Sem Conexão", { rede: true }); }
      if (st.lances.has(lance.opId)) return { versao: st.lances.get(lance.opId), repetido: true };
      const e = lance.esperado;
      if (st.versao !== e.versao || (st.doc && (e.status !== st.doc.status || e.rodada !== st.doc.rodada || (e.ativoId ?? null) !== (st.doc.ativoId ?? null)))) {
        throw new ErroDaSala("Versão Mudou", { detalhe: String(st.versao) });
      }
      st.doc = clone(lance.documento);
      st.versao += 1;
      st.lances.set(lance.opId, st.versao);
      st.gravados.push(lance.opId);
      if (st.perderResposta > 0) { st.perderResposta -= 1; st.semRede = st.semRedeDepois; st.semRedeDepois = 0; throw new ErroDaSala("Sem Conexão", { rede: true }); }
      return { versao: st.versao, repetido: false };
    },
  };
}
function redeDe(srv) {
  return {
    gravarEncontro: async (s, l) => srv.gravarEncontro(s, l),
    gravarFicha: async () => 1,
    lerEncontro: async () => (srv.st.doc ? { documento: clone(srv.st.doc), versao: srv.st.versao } : null),
    lerVersao: async () => srv.st.versao,
    lerSala: async () => ({ id: SALA, modelo: 2, epoca_mestres: 0 }),
    segredoDaSala: async () => "seg",
    ouvirEncontro: async () => () => {},
  };
}
function clienteFalso(conta) {
  let r = { fichas: {}, eu: conta ? { conta } : null, fase: "pronta" };
  const ouvintes = new Set();
  return {
    salaId: SALA,
    ler: () => r,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    async relerTudo() { for (const fn of [...ouvintes]) fn(); },
    mudar(p) { r = { ...r, ...p }; for (const fn of [...ouvintes]) fn(); },
  };
}
/* Um aparelho: a lista da Sala com o armazém e o "evento online" deste aparelho. */
function aparelho(srv, { conta = "mestra", arm = armazem() } = {}) {
  const cliente = clienteFalso(conta);
  let online = null;
  const lista = L.criarListaDaSala({
    salaId: SALA, cliente, rede: redeDe(srv), grupo: "site", esperar: sem, intervalo: 3_600_000, armazem: arm,
    ouvirRede: (fn) => { online = fn; return () => { online = null; }; },
  });
  return { lista, cliente, arm, online: () => online?.() };
}
const docDe = (lista) => lista.ler().encontros[0];
const guardado = (arm) => L.lerFilaGuardada(arm, SALA);

/* ================================================================ 1. o registro guardado */

{
  const arm = armazem();
  const lance = { opId: "lance_abc", esperado: { versao: 3, status: "ativo", rodada: 1, ativoId: "m1" }, documento: { id: "e", combatentes: [] }, sessoes: [], eventos: [] };
  t("a chave fica sob o prefixo pesado da Sala", CHAVE, `sala_cache_v1:${SALA}:fila`);
  t("sem registro: null", guardado(arm), null);
  L.guardarFila(arm, SALA, { conta: "c1", lance, pendentes: 2 });
  const g = guardado(arm);
  t("ida e volta: a conta, o opId e as pendentes", [g.conta, g.lance.opId, g.pendentes, g.lance.esperado.versao], ["c1", "lance_abc", 2, 3]);
  t("o registro leva a versão do formato", JSON.parse(arm.m.get(CHAVE)).v, L.VERSAO_DA_FILA);
  arm.m.set(CHAVE, JSON.stringify({ ...JSON.parse(arm.m.get(CHAVE)), v: 99 }));
  t("outra versão do formato: ignorado", guardado(arm), null);
  arm.m.set(CHAVE, "{quebrado");
  t("JSON quebrado: ignorado", guardado(arm), null);
  arm.m.set(CHAVE, JSON.stringify({ v: 1, itens: { x: { conta: "c1", lance: { opId: "x" }, pendentes: 0 } } }));
  t("lance que não passa pelo normalizarLance: ignorado", guardado(arm), null);
  L.guardarFila(arm, SALA, { conta: "c1", lance, pendentes: -4 });
  t("pendentes negativas viram zero", guardado(arm).pendentes, 0);
  L.guardarFila(arm, SALA, null);
  t("registro null apaga", arm.m.has(CHAVE), false);
  const quebrado = { getItem: () => null, setItem: () => { throw new Error("cheio"); }, removeItem: () => {} };
  const aviso = console.warn;
  console.warn = () => {};
  let caiu = false;
  try { L.guardarFila(quebrado, SALA, { conta: "c1", lance, pendentes: 0 }); } catch { caiu = true; }
  console.warn = aviso;
  t("armazenamento cheio não derruba a Sala", caiu, false);
  t("fluxo do lance: o momento esperado difere do documento", [L.ehFluxoDoLance(lance), L.ehFluxoDoLance({ ...lance, documento: { status: "ativo", rodada: 1, ativoId: "m2" } })],
    [true, true]);
  t("montagem: o mesmo momento", L.ehFluxoDoLance({ ...lance, documento: { status: "ativo", rodada: 1, ativoId: "m1" } }), false);
}

/* ================================================================ 2. a versão do cliente na entrada */

{
  const chamadas = [];
  const novo = async (nome, args) => { chamadas.push(Object.keys(args)); return [{ papel: "mestre" }]; };
  await entrarComBuild(novo, { p_codigo: "ABCD", p_senha: null, p_papel: null });
  t("p_build vai sempre, com ou sem dev_vtt", [chamadas[0].includes("p_build"), BUILD_DA_SALA, L.BUILD_DA_SALA], [true, 1, 1]);
  for (const codigo of ["PGRST202", "42883"]) {
    const vistos = [];
    const velho = async (_n, args) => {
      vistos.push("p_build" in args);
      if ("p_build" in args) throw new ErroDaSala("Falha", { original: { code: codigo } });
      return [{ papel: "jogador" }];
    };
    const r = await entrarComBuild(velho, { p_codigo: "ABCD", p_senha: "x", p_papel: "jogador" });
    t(`banco sem p_build (${codigo}): cai na assinatura antiga`, [vistos, r[0].papel], [[true, false], "jogador"]);
  }
  let erro = null;
  try {
    await entrarComBuild(async () => { throw new ErroDaSala("Atualize a Página"); }, { p_codigo: "ABCD" });
  } catch (e) { erro = e.codigo ?? e.message; }
  t("a recusa de versão não cai na assinatura antiga", erro, "Atualize a Página");
}

/* ================================================================ 3 e 4. a queda, a volta e a resposta perdida */

{
  const srv = servidorFalso();
  const pub = await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  t("publicado na versão 1", pub.versao, 1);
  const ap = aparelho(srv);
  await ap.lista.pronto;
  const id = docDe(ap.lista).id;
  ap.lista.atualizar(id, comecar);
  await ap.lista.esperar();
  t("Começar gravou", [srv.st.versao, srv.st.doc.status], [2, "ativo"]);

  // A rede cai: as quatro tentativas (a primeira e as três esperas) falham e a fila para.
  srv.st.semRede = 4;
  srv.st.corpos = [];
  ap.lista.atualizar(id, proximo);
  await voltas();
  const corpo = srv.st.corpos[0];
  t("quatro tentativas, o mesmo corpo", [srv.st.corpos.length, srv.st.corpos.every((c) => JSON.stringify(c) === JSON.stringify(corpo))], [4, true]);
  t("a fila parou: Sem Conexão", [ap.lista.semConexao(), ap.lista.ler().semConexao, ap.lista.ler().aviso?.codigo], [true, true, "Sem Conexão com a Sala"]);
  t("a ação segue na tela", docDe(ap.lista).ativoId, "m2");
  t("o lance ficou guardado com a conta", [guardado(ap.arm)?.lance.opId, guardado(ap.arm)?.conta, guardado(ap.arm)?.pendentes], [corpo.opId, "mestra", 0]);
  let recusa = null;
  try { await ap.lista.esperar(); } catch (e) { recusa = e.codigo ?? e.message; }
  t("o esperar recusa com Sem Conexão em vez de esperar para sempre", recusa, "Sem Conexão");

  // Outra ação com a fila parada: entra atrás e conta como pendente.
  ap.lista.atualizar(id, renomear("Capitão"));
  await voltas();
  t("a ação de trás conta no registro", [guardado(ap.arm)?.pendentes, ap.lista.ler().pendentes], [1, 2]);
  t("nada saiu enquanto parada", srv.st.corpos.length, 4);

  // A rede volta (evento do navegador): o MESMO corpo, depois a ação de trás.
  ap.online();
  await ap.lista.esperar();
  t("a volta manda o mesmo opId e grava uma vez", [srv.st.corpos[4].opId, JSON.stringify(srv.st.corpos[4]) === JSON.stringify(corpo), srv.st.gravados.filter((o) => o === corpo.opId).length],
    [corpo.opId, true, 1]);
  t("e a ação de trás vai depois", [srv.st.versao, srv.st.doc.ativoId, srv.st.doc.combatentes.find((c) => c.id === "m1").nome], [4, "m2", "Capitão"]);
  t("o aviso some e o registro também", [ap.lista.semConexao(), ap.lista.ler().aviso, ap.arm.m.has(CHAVE)], [false, null, false]);

  // A resposta perdida depois de gravar, e depois a rede cai de vez: a volta pelo cliente Pronto reenvia e vem repetido.
  srv.st.perderResposta = 1;
  srv.st.semRedeDepois = 3;
  const antes = srv.st.versao;
  ap.lista.atualizar(id, proximo);
  await voltas();
  t("gravou antes de perder a resposta, e parou", [srv.st.versao - antes, ap.lista.semConexao()], [1, true]);
  ap.cliente.mudar({ fase: "pronta" });
  await ap.lista.esperar();
  const ultimo = srv.st.corpos[srv.st.corpos.length - 1];
  t("o cliente Pronto solta a fila: repetido, a vez anda uma vez", [srv.st.versao - antes, srv.st.doc.ativoId, srv.st.gravados.filter((o) => o === ultimo.opId).length],
    [1, "m1", 1]);
  t("sem registro no fim", ap.arm.m.has(CHAVE), false);
  ap.lista.desligar();
}

/* ================================================================ 5. a recarga */

async function recarga({ gravouAntes = false, outroMexe = null, conta = "mestra", pendentes = 0 } = {}) {
  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  const arm = armazem();
  const a = aparelho(srv, { arm });
  await a.lista.pronto;
  const id = docDe(a.lista).id;
  a.lista.atualizar(id, comecar);
  await a.lista.esperar();
  if (gravouAntes) { srv.st.perderResposta = 1; srv.st.semRedeDepois = 3; } else srv.st.semRede = 4;
  a.lista.atualizar(id, proximo);
  await voltas();
  for (let i = 0; i < pendentes; i += 1) a.lista.atualizar(id, renomear(`Nome ${i}`));
  await voltas();
  const corpo = guardado(arm)?.lance;
  a.lista.desligar(); // a aba fecha
  if (outroMexe) await outroMexe(srv);
  const v0 = srv.st.versao;
  const n0 = srv.st.corpos.length;
  const b = aparelho(srv, { arm, conta });
  await b.lista.pronto;
  await voltas();
  try { await b.lista.esperar(); } catch { /* recusa avisada */ }
  const r = { srv, corpo, novos: srv.st.corpos.slice(n0), dv: srv.st.versao - v0, aviso: b.lista.ler().aviso?.codigo ?? null, guardou: arm.m.has(CHAVE) };
  b.lista.desligar();
  return r;
}

{
  const r = await recarga();
  t("recarga sem ter gravado: o mesmo corpo vai e grava", [r.novos.map((c) => c.opId), r.dv, r.srv.st.doc.ativoId, r.guardou], [[r.corpo.opId], 1, "m2", false]);
}
{
  const r = await recarga({ gravouAntes: true });
  t("recarga depois de gravar: repetido, nada anda de novo", [r.novos.map((c) => c.opId), r.dv, r.srv.st.doc.ativoId, r.guardou], [[r.corpo.opId], 0, "m2", false]);
}
{
  // O outro Mestre passou a vez enquanto o aparelho estava fora: o fluxo guardado não é refeito.
  const r = await recarga({
    outroMexe: async (srv) => {
      const d = clone(srv.st.doc);
      srv.gravarEncontro(SALA, { opId: "outro", esperado: { versao: srv.st.versao, status: d.status, rodada: d.rodada, ativoId: d.ativoId }, documento: proximo(d), sessoes: [], eventos: [] });
    },
  });
  t("recarga com o turno já passado pelo outro: Turno Já Passou, nada gravado", [r.novos.length, r.dv, r.aviso, r.guardou], [1, 0, "Turno Já Passou", false]);
}
{
  // O outro Mestre só renomeou (o momento é o mesmo): o lance guardado não tem a ação, e nada é refeito.
  const r = await recarga({
    outroMexe: async (srv) => {
      const d = clone(srv.st.doc);
      srv.gravarEncontro(SALA, { opId: "outro", esperado: { versao: srv.st.versao, status: d.status, rodada: d.rodada, ativoId: d.ativoId }, documento: renomear("Outro")(d), sessoes: [], eventos: [] });
    },
  });
  t("recarga com a versão mudada sem a vez: Versão Mudou, nada refeito", [r.novos.length, r.dv, r.aviso, r.guardou], [1, 0, "Versão Mudou", false]);
}
{
  const r = await recarga({ conta: "outra" });
  t("recarga com outra conta no aparelho: o registro não sai, e espera a conta dele", [r.novos.length, r.dv, r.guardou], [0, 0, true]);
}
{
  const r = await recarga({ pendentes: 2 });
  t("recarga com ações atrás do lance: a primeira vai e as outras avisam Ações Não Enviadas", [r.dv, r.srv.st.doc.ativoId, r.aviso], [1, "m2", "Ações Não Enviadas"]);
}
{
  // A conta chega depois (o retrato da Sala ainda não tinha `eu`): o guardado espera por ela.
  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  const arm = armazem();
  const d = clone(srv.st.doc);
  L.guardarFila(arm, SALA, { conta: "mestra", lance: { opId: "lance_guardado", esperado: { versao: 1, status: d.status, rodada: d.rodada, ativoId: d.ativoId },
    documento: renomear("Guardado")(d), sessoes: [], eventos: [] }, pendentes: 0 });
  const b = aparelho(srv, { arm, conta: null });
  await b.lista.pronto;
  await voltas();
  t("sem a conta ainda, nada sai", [srv.st.versao, arm.m.has(CHAVE)], [1, true]);
  b.cliente.mudar({ eu: { conta: "mestra" } });
  await voltas();
  await b.lista.esperar();
  t("a conta chegou: o guardado vai", [srv.st.versao, srv.st.gravados.at(-1), arm.m.has(CHAVE)], [2, "lance_guardado", false]);
  b.lista.desligar();
}

/* ================================================================ 6. a conta trocada ou a tela fechada no meio das esperas */

for (const [nome, { trocar, sair }] of Object.entries({
  "a tela fecha sem rede, com a mesma conta": { sair: true },
  "outra conta entra, e a tela fecha": { trocar: "outra", sair: true },
  "outra conta entra, e a tela ainda não soube": { trocar: "outra", sair: false },
})) {
  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  const arm = armazem();
  const sessao = { conta: "mestra" };
  const enviados = [];
  // O banco recusa quem não é Mestre, como o de verdade.
  const rede = { ...redeDe(srv), contaDaSessao: async () => sessao.conta,
    gravarEncontro: async (s, l) => { enviados.push(sessao.conta); if (sessao.conta !== "mestra") throw new ErroDaSala("Sem Permissão"); return srv.gravarEncontro(s, l); } };
  let soltar = null;
  const abrir = (esperar) => L.criarListaDaSala({ salaId: SALA, cliente: clienteFalso("mestra"), rede, grupo: "site", esperar, intervalo: 3_600_000, armazem: arm, ouvirRede: () => () => {} });
  const lista = abrir(() => new Promise((ok_) => { soltar = ok_; }));
  await lista.pronto;
  srv.st.semRede = trocar ? 1 : 99;
  lista.atualizar(docDe(lista).id, comecar);
  await voltas();
  const op = guardado(arm)?.lance.opId;
  if (trocar) sessao.conta = trocar;
  if (sair) lista.desligar();
  for (let i = 0; i < 5; i += 1) { soltar?.(); await voltas(10); }
  t(`${nome}: o lance segue guardado, e nada saiu em nome de outra`, [!!op, guardado(arm)?.lance.opId === op, enviados.filter((c) => c !== "mestra").length, lista.semConexao()], [true, true, 0, !sair]);
  if (!sair) lista.desligar();
  sessao.conta = "mestra";
  srv.st.semRede = 0;
  const volta = abrir(sem);
  await volta.pronto;
  await voltas();
  t(`${nome}: na volta ele vai uma vez só`, [srv.st.doc.status, srv.st.gravados.filter((x) => x === op).length, arm.m.has(CHAVE)], ["ativo", 1, false]);
  volta.desligar();
}
{
  // Dois Mestres no mesmo aparelho, cada um com um lance parado: o de quem abriu vai, mesmo sendo o mais novo, e o do outro fica.
  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  const arm = armazem();
  const d = clone(srv.st.doc);
  const guardar = (conta, opId) => L.guardarFila(arm, SALA, { conta, pendentes: 0, lance: { opId, esperado: { versao: 1, status: d.status, rodada: d.rodada, ativoId: d.ativoId }, documento: renomear(conta)(d), sessoes: [], eventos: [] } });
  guardar("outra", "lance_da_outra");
  await new Promise((ok_) => { setTimeout(ok_, 5); });
  guardar("mestra", "lance_da_mestra");
  const ap = aparelho(srv, { arm });
  await ap.lista.pronto;
  await voltas();
  t("dois Mestres no aparelho: cada lance espera a conta dele", [srv.st.gravados.at(-1), L.lerFilasGuardadas(arm, SALA).map((g) => g.lance.opId)], ["lance_da_mestra", ["lance_da_outra"]]);
  ap.lista.desligar();
}

/* ================================================================ 5a. duas abas da mesma Sala no mesmo aparelho */

{
  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  const arm = armazem();
  const a = aparelho(srv, { arm });
  const b = aparelho(srv, { arm });
  await a.lista.pronto;
  await b.lista.pronto;
  const id = docDe(a.lista).id;
  srv.st.semRede = 4;
  a.lista.atualizar(id, comecar);
  await voltas();
  const parado = guardado(arm)?.lance.opId;
  t("abas: a primeira parou e guardou o lance", [a.lista.semConexao(), !!parado], [true, true]);
  b.lista.atualizar(id, renomear("Vigia"));
  await b.lista.esperar();
  t("abas: a outra aba gravou e esvaziou a fila dela sem apagar o lance parado", guardado(arm)?.lance.opId, parado);
  a.online();
  await a.lista.esperar().catch(() => {});
  t("abas: na volta, a primeira apaga o próprio registro", arm.m.has(CHAVE), false);
  a.lista.desligar();
  b.lista.desligar();
}

/* ================================================================ 5b. as macros do Mestre na lista da Sala */

{
  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: encontroPreparado(), segredo: "seg" });
  const ap = aparelho(srv);
  await ap.lista.pronto;
  const id = docDe(ap.lista).id;
  const macros = { lista: [{ id: "m_ola", nome: "Olá", versao: 1, passos: [] }], execucoes: [{ idExecucao: "clique_1", passos: [] }] };
  ap.lista.atualizar(id, (e) => ({ ...e, macros }));
  ap.lista.atualizar(id, comecar);
  await ap.lista.esperar();
  t("macros: sem rede de fora, o documento do banco não leva as macros", "macros" in srv.st.doc, false);
  t("macros: depois de a fila esvaziar, a lista e as execuções seguem no aparelho que as fez", docDe(ap.lista).macros, macros);
  t("macros: guardadas no aparelho sob o prefixo da Sala", ap.arm.m.has(L.CHAVE_DAS_MACROS(SALA)), true);
  ap.lista.desligar();
  const recarregada = aparelho(srv, { arm: ap.arm });
  await recarregada.lista.pronto;
  t("macros: a recarga devolve as execuções (Retomar acha a execução)", docDe(recarregada.lista).macros, macros);
  recarregada.lista.desligar();
  const semeada = L.criarListaDaSala({
    salaId: SALA, cliente: clienteFalso("mestra"), rede: redeDe(srv), grupo: "site", esperar: sem, intervalo: 3_600_000,
    armazem: armazem(), ouvirRede: () => () => {}, macros,
  });
  await semeada.pronto;
  t("macros: a lista da Sala começa com as do Encontro preparado", docDe(semeada).macros, macros);
  semeada.desligar();
}

/* ================================================================ 6. o Fechar Sala e a tela */

{
  const { readFileSync } = await import("node:fs");
  const ler = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
  // O Fechar Sala do modelo 2 espera a fila: com ela parada, o `esperar` recusa e o fechamento para ANTES do banco.
  const enc = ler("../src/nuvem/sala-encontro.js");
  const m2 = enc.slice(enc.indexOf("if (m2) {", enc.indexOf("const fechar = useCallback")));
  const [iEsperar, iFechar] = [m2.indexOf("await loja.esperar()"), m2.indexOf("await cliente.fecharSala()")];
  t("o Fechar Sala do modelo 2 espera a fila antes de fechar no banco", iEsperar > 0 && iFechar > iEsperar, true);
  t("e não engole a recusa", /await loja\.esperar\(\)\s*\.catch/.test(m2.slice(0, iFechar)), false);
  const pagina = ler("../src/nuvem/SalaPagina.jsx");
  t("a página mostra Sem Conexão pela fila parada, com Tentar de Novo", [pagina.includes("lista.semConexao"), pagina.includes("onClick={loja.retomar}")], [true, true]);
  t("o aviso da fila parada não é dispensável", pagina.includes("lista.aviso.codigo !== AVISOS_DA_FILA.SEM_CONEXAO"), true);
  const tela = ler("../src/systems/afty/encontros/telas/EncontroTela.jsx");
  t("o mapa mostra Sem Conexão e segue usável (só o Finalizado é somente leitura)",
    [tela.includes("sala?.semConexao && !finalizado && <Aviso>Sem Conexão com a Sala</Aviso>"), tela.includes('somenteLeitura={finalizado ? "Encontro Finalizado" : null}')], [true, true]);
}

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

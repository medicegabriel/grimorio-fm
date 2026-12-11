/* O armazém em IndexedDB (src/armazem/armazem.js), 2026-11-28.

   É a camada que guarda as fichas, então cada caminho tem um caso: a migração grava, relê e só então apaga do
   localStorage; o banco que não abre deixa tudo como estava; a leitura e a escrita passam pelo Map; `key()` e
   `length` enxergam as duas origens; outra aba recebe a escrita; e a cópia dos dois lados se une por id.
   Storage e IndexedDB são falsos, escritos aqui, sem dependência nova. */

import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const A = await import(new URL("../src/armazem/armazem.js", import.meta.url).href);

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const dorme = (ms = 5) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------- Storage falso */
function novoStorage() {
  const dados = new Map();
  class FakeStorage {}
  const proto = FakeStorage.prototype;
  proto.getItem = function (k) { return dados.has(k) ? dados.get(k) : null; };
  proto.setItem = function (k, v) { dados.set(String(k), String(v)); };
  proto.removeItem = function (k) { dados.delete(k); };
  proto.key = function (i) { return [...dados.keys()][i] ?? null; };
  proto.clear = function () { dados.clear(); };
  Object.defineProperty(proto, "length", { configurable: true, enumerable: true, get() { return dados.size; } });
  return { proto, ls: new FakeStorage(), dados };
}

/* ---------------------------------------------------------------- IndexedDB falso */
function novoIDB({ falharAbrir = false, corromperPut = null } = {}) {
  const store = new Map();
  const tarde = (f) => setTimeout(f, 1);
  const req = (calc) => { const r = {}; tarde(() => { try { r.result = calc(); r.onsuccess?.(); } catch (e) { r.error = e; r.onerror?.(); } }); return r; };
  const db = {
    objectStoreNames: { contains: () => true },
    createObjectStore() {},
    transaction() {
      const tx = {};
      tx.objectStore = () => ({
        put: (v, k) => { store.set(k, corromperPut?.(k) ? v + "!" : v); },
        delete: (k) => { store.delete(k); },
        getAllKeys: () => req(() => [...store.keys()]),
        getAll: () => req(() => [...store.values()]),
        get: (k) => req(() => store.get(k)),
      });
      tarde(() => tx.oncomplete?.());
      return tx;
    },
  };
  return {
    store,
    open() {
      const r = {};
      tarde(() => { if (falharAbrir) { r.error = new Error("bloqueado"); r.onerror?.(); return; } r.result = db; r.onupgradeneeded?.(); r.onsuccess?.(); });
      return r;
    },
  };
}

/* ---------------------------------------------------------------- canal falso entre abas */
function novoCanalCompartilhado() {
  const abertos = new Set();
  return class Canal {
    constructor() { abertos.add(this); }
    postMessage(data) { for (const c of abertos) if (c !== this) setTimeout(() => c.onmessage?.({ data }), 1); }
    close() { abertos.delete(this); }
  };
}
class FakeEvento { constructor(tipo, init) { Object.assign(this, { type: tipo }, init); } }

function montar({ idb, Canal = null, eventos = [], esperaMs, s = novoStorage(), escondida } = {}) {
  const arm = A.criarArmazem({ ...s, idb, Canal, Evento: FakeEvento, disparar: (e) => eventos.push(e), esperaMs, escondida });
  arm.instalar();
  return { ...s, arm };
}

const LISTA = "fm_creatures_player_v1";
const fichas = (...ids) => JSON.stringify(ids.map((id) => ({ id, updatedAt: "2026-11-01" })));

// Quais chaves são pesadas.
t("ficha pesada", A.ehChavePesada(LISTA), true);
t("meta leve", A.ehChavePesada("fm_creatures_meta_player_v1"), false);
t("rascunho pesado", A.ehChavePesada("fm_builder_draft_player_v1:abc"), true);
t("sessao pesada", A.ehChavePesada("fm_ficha_sessao_afty_v1:abc"), true);
t("encontro pesado", A.ehChavePesada("afty_encontros_v1"), true);
t("cache da sala pesado", A.ehChavePesada("sala_cache_v1:x"), true);
t("token leve", A.ehChavePesada("sb-abc-auth-token"), false);
t("preferencia leve", A.ehChavePesada("fm_dashboard_view_v1"), false);
t("chave do VTT pesada", A.ehChavePesada("afty_vtt_v1:e1"), true);
t("cena do VTT pesada", A.ehChavePesada("afty_cena_v1:c1"), true);

// Migração.
{
  const idb = novoIDB();
  const { ls, dados, arm } = montar({ idb });
  ls.setItem(LISTA, fichas("a", "b"));
  ls.setItem("fm_dashboard_view_v1", "grade");
  t("antes de pronto le do nativo", ls.getItem(LISTA), fichas("a", "b"));
  const r = await arm.armazemPronto();
  t("ligou", r.ligado, true);
  t("migrou uma", r.migradas, 1);
  t("saiu do nativo", dados.has(LISTA), false);
  t("foi para o banco", idb.store.get(LISTA), fichas("a", "b"));
  t("leve ficou no nativo", dados.get("fm_dashboard_view_v1"), "grade");
  t("leitura pelo Map", ls.getItem(LISTA), fichas("a", "b"));
  t("length enxerga as duas (e a marca)", ls.length, 3);
  t("key enxerga as duas", [0, 1, 2].map((i) => ls.key(i)).sort(), ["armazem_migrado_aparelho_v1", "fm_creatures_player_v1", "fm_dashboard_view_v1"]);

  ls.setItem(LISTA, fichas("a", "b", "c"));
  t("escrita no Map", ls.getItem(LISTA), fichas("a", "b", "c"));
  t("escrita nao volta ao nativo", dados.has(LISTA), false);
  await dorme();
  t("escrita chega ao banco", idb.store.get(LISTA), fichas("a", "b", "c"));
  ls.setItem("fm_builder_draft_player_v1:x", "{}");
  t("chave nova pesada conta no length", ls.length, 4);
  ls.removeItem("fm_builder_draft_player_v1:x");
  await dorme();
  t("remocao sai do banco", idb.store.has("fm_builder_draft_player_v1:x"), false);
  t("remocao sai do Map", ls.getItem("fm_builder_draft_player_v1:x"), null);
  t("bytes contam o Map", arm.bytes() > 0, true);
  ls.clear();
  await dorme();
  t("clear limpa o Map", ls.getItem(LISTA), null);
  t("clear limpa o banco", idb.store.size, 0);
  t("clear limpa o nativo", dados.size, 0);
}

// Banco que não abre: nada muda.
{
  const { ls, dados, arm } = montar({ idb: novoIDB({ falharAbrir: true }) });
  ls.setItem(LISTA, fichas("a"));
  const r = await arm.armazemPronto();
  t("sem banco nao liga", r.ligado, false);
  t("sem banco a chave fica", dados.get(LISTA), fichas("a"));
  ls.setItem(LISTA, fichas("a", "b"));
  t("sem banco escreve no nativo", dados.get(LISTA), fichas("a", "b"));
}

// Releitura que não confere: a cópia nativa fica.
{
  const idb = novoIDB({ corromperPut: (k) => k === LISTA });
  const { ls, dados, arm } = montar({ idb });
  ls.setItem(LISTA, fichas("a"));
  ls.setItem("afty_encontros_v1", "[]");
  await arm.armazemPronto();
  t("nao conferiu: nativo fica", dados.get(LISTA), fichas("a"));
  t("nao conferiu: leitura acha o nativo", ls.getItem(LISTA), fichas("a"));
  t("a outra migrou", dados.has("afty_encontros_v1"), false);
}

// Teto: banco lento demais não migra nem liga.
{
  const idb = novoIDB();
  // O banco abre em 40 ms, e o teto é de 10 ms.
  const lento = { open: () => { const r = {}; setTimeout(() => { const x = idb.open(); x.onsuccess = () => { r.result = x.result; r.onsuccess?.(); }; }, 40); return r; } };
  const s = novoStorage();
  const arm = A.criarArmazem({ ...s, idb: lento, esperaMs: 10 });
  arm.instalar();
  s.ls.setItem(LISTA, fichas("a"));
  const r = await arm.armazemPronto();
  t("teto nao liga", r.ligado, false);
  await dorme(80);
  t("teto nao apaga o nativo", s.dados.get(LISTA), fichas("a"));
  t("teto segue lendo o nativo", s.ls.getItem(LISTA), fichas("a"));
}

// Migração anterior que passou do teto: a cópia igual sai do nativo sem regravar.
{
  const idb = novoIDB();
  idb.store.set(LISTA, fichas("a"));
  const { ls, dados, arm } = montar({ idb });
  ls.setItem(LISTA, fichas("a"));
  const r = await arm.armazemPronto();
  t("igual nao conta como migrada", r.migradas, 0);
  t("igual sai do nativo", dados.has(LISTA), false);
  t("igual le do Map", ls.getItem(LISTA), fichas("a"));
}

// Cópia dos dois lados: fichas se unem por id, o resto fica com o banco e o nativo é guardado à parte.
{
  const idb = novoIDB();
  idb.store.set(LISTA, fichas("a", "b"));
  idb.store.set("afty_encontros_v1", "[1]");
  const { ls, dados, arm } = montar({ idb });
  ls.setItem(LISTA, fichas("b", "c"));
  ls.setItem("afty_encontros_v1", "[]");
  await arm.armazemPronto();
  t("uniao por id", JSON.parse(ls.getItem(LISTA)).map((f) => f.id).sort(), ["a", "b", "c"]);
  t("encontro fica com o banco", ls.getItem("afty_encontros_v1"), "[1]");
  t("copia do conflito guardada", [...idb.store.keys()].some((k) => k.startsWith("armazem_conflito:afty_encontros_v1")), true);
  t("conflito fora do Map", ls.getItem([...idb.store.keys()].find((k) => k.startsWith("armazem_conflito:"))), null);
  t("nativo esvaziado", dados.has(LISTA) || dados.has("afty_encontros_v1"), false);
}

// O diário: escrita com a aba escondida vai também ao nativo, e sai quando o banco confirma.
{
  const idb = novoIDB();
  let escondida = false;
  const { ls, dados, arm } = montar({ idb, escondida: () => escondida });
  await arm.armazemPronto();
  t("marca de migrado", dados.get("armazem_migrado_aparelho_v1"), "1");
  ls.setItem(LISTA, fichas("a"));
  t("aba visivel nao anota", dados.has(A.PREFIXO_DIARIO + LISTA), false);
  escondida = true;
  ls.setItem(LISTA, fichas("a", "b"));
  t("aba escondida anota", JSON.parse(dados.get(A.PREFIXO_DIARIO + LISTA)).v, fichas("a", "b"));
  await dorme();
  t("confirmado, o diario sai", dados.has(A.PREFIXO_DIARIO + LISTA), false);
}

// O diário sobrevive à aba morta: a próxima abertura o aplica por cima do banco e o apaga.
{
  const idb = novoIDB();
  idb.store.set(LISTA, fichas("a"));
  idb.store.set("fm_builder_draft_player_v1:x", "{}");
  const s = novoStorage();
  s.dados.set(A.PREFIXO_DIARIO + LISTA, JSON.stringify({ v: fichas("a", "z") }));
  s.dados.set(A.PREFIXO_DIARIO + "fm_builder_draft_player_v1:x", JSON.stringify({ v: null }));
  s.dados.set(A.PREFIXO_DIARIO + "fm_dashboard_view_v1", JSON.stringify({ v: "lixo" }));
  const { ls, dados, arm } = montar({ idb, s });
  await arm.armazemPronto();
  t("diario vence o banco", ls.getItem(LISTA), fichas("a", "z"));
  t("diario chega ao banco", idb.store.get(LISTA), fichas("a", "z"));
  t("diario de remocao apaga", ls.getItem("fm_builder_draft_player_v1:x"), null);
  t("diario de remocao sai do banco", idb.store.has("fm_builder_draft_player_v1:x"), false);
  t("diario aplicado sai do nativo", dados.has(A.PREFIXO_DIARIO + LISTA), false);
  t("diario de chave leve e ignorado", ls.getItem("fm_dashboard_view_v1"), null);
}

// Duas abas.
{
  const idb = novoIDB();
  const Canal = novoCanalCompartilhado();
  const eventosB = [];
  const a = montar({ idb, Canal });
  const b = montar({ idb, Canal, eventos: eventosB });
  await Promise.all([a.arm.armazemPronto(), b.arm.armazemPronto()]);
  a.ls.setItem(LISTA, fichas("z"));
  await dorme();
  t("outra aba recebe", b.ls.getItem(LISTA), fichas("z"));
  t("outra aba dispara storage", eventosB.map((e) => [e.type, e.key, e.newValue]), [["storage", LISTA, fichas("z")]]);
}

const listadas = (ls) => Array.from({ length: ls.length }, (_, i) => ls.key(i));

/* O piso de reversão do VTT (2026-12-08): a chave do Encontro e a da cena são servidas pelo Map, na carga, na migração,
   na escrita e entre abas. Nunca entram em `desconhecidas`. */
{
  const idb = novoIDB();
  const Canal = novoCanalCompartilhado();
  const eventos = [];
  const VTT = "afty_vtt_v1:e1";
  const CENA = "afty_cena_v1:c1";
  idb.store.set(VTT, "{\"v\":1}");
  const s = novoStorage();
  s.dados.set(CENA, "{\"v\":2}");
  const { ls, dados, arm } = montar({ idb, Canal, eventos, s });
  await arm.armazemPronto();
  t("VTT do banco servido pelo Map", [arm._mapa().get(VTT), ls.getItem(VTT)], ["{\"v\":1}", "{\"v\":1}"]);
  t("cena do nativo migra para o Map", [arm._mapa().get(CENA), ls.getItem(CENA)], ["{\"v\":2}", "{\"v\":2}"]);
  t("cena sai do nativo e vai ao banco", [dados.has(CENA), idb.store.get(CENA)], [false, "{\"v\":2}"]);
  t("VTT e cena na lista", [VTT, CENA].map((k) => listadas(ls).includes(k)), [true, true]);
  t("VTT e cena nao sao desconhecidas", [...arm.desconhecidas()], []);
  ls.setItem(VTT, "{\"v\":3}");
  ls.setItem(CENA, "{\"v\":4}");
  await dorme();
  t("escrita do VTT e da cena fora do nativo", [dados.has(VTT), dados.has(CENA)], [false, false]);
  t("escrita do VTT e da cena no banco", [idb.store.get(VTT), idb.store.get(CENA)], ["{\"v\":3}", "{\"v\":4}"]);
  const outraAba = new Canal();
  outraAba.postMessage({ chave: VTT, valor: "{\"v\":5}" });
  outraAba.postMessage({ chave: CENA, valor: "{\"v\":6}" });
  await dorme();
  t("outra aba atualiza o Map", [ls.getItem(VTT), ls.getItem(CENA)], ["{\"v\":5}", "{\"v\":6}"]);
  t("outra aba dispara storage do VTT e da cena", eventos.map((e) => e.key), [VTT, CENA]);
  ls.removeItem(VTT);
  ls.removeItem(CENA);
  await dorme();
  t("remocao sai do Map e do banco", [ls.getItem(VTT), ls.getItem(CENA), idb.store.has(VTT), idb.store.has(CENA)], [null, null, false, false]);
}

/* A chave de um prefixo que este build não conhece (2026-12-07): veio de um build mais novo, por reversão ou por outra
   aba. Fica só no banco, fora do Map e da lista, anotada em `desconhecidas` para a nuvem não a dar por apagada. */
{
  const idb = novoIDB();
  const NOVA = "afty_prefixo_futuro_v1:e1";
  idb.store.set(LISTA, fichas("a"));
  idb.store.set(NOVA, "{}");
  idb.store.set("armazem_conflito:afty_encontros_v1:1", "[]");
  const { ls, arm } = montar({ idb });
  await arm.armazemPronto();
  t("desconhecida fora da lista", listadas(ls).includes(NOVA), false);
  t("desconhecida lida como nula", ls.getItem(NOVA), null);
  t("desconhecida fica no banco", idb.store.get(NOVA), "{}");
  t("desconhecida anotada, conflito nao", [...arm.desconhecidas()], [NOVA]);
  t("conhecida segue na lista", listadas(ls).includes(LISTA), true);
  t("a ponte devolve uma copia", arm.desconhecidas() !== arm.desconhecidas(), true);
}

// A escrita de outra aba (build mais novo) numa chave que este build não conhece só é anotada. No Map ela ficaria
// listada e lida como nula, e a nuvem desta aba a daria por apagada.
{
  const idb = novoIDB();
  const Canal = novoCanalCompartilhado();
  const eventos = [];
  const { ls, arm } = montar({ idb, Canal, eventos });
  await arm.armazemPronto();
  const abaNova = new Canal();
  const NOVA = "afty_prefixo_futuro_v1:e2";
  abaNova.postMessage({ chave: NOVA, valor: "{}" });
  await dorme();
  t("escrita desconhecida de outra aba fora do Map", arm._mapa().has(NOVA), false);
  t("escrita desconhecida de outra aba fora da lista", listadas(ls).includes(NOVA), false);
  t("escrita desconhecida de outra aba anotada", arm.desconhecidas().has(NOVA), true);
  t("escrita desconhecida de outra aba sem evento", eventos.length, 0);
  abaNova.postMessage({ chave: NOVA, valor: null });
  await dorme();
  t("remocao desconhecida de outra aba sai da nota", arm.desconhecidas().has(NOVA), false);
  abaNova.postMessage({ chave: LISTA, valor: fichas("q") });
  await dorme();
  t("chave conhecida de outra aba segue no Map", ls.getItem(LISTA), fichas("q"));
  t("chave conhecida de outra aba dispara storage", eventos.map((e) => e.key), [LISTA]);
}

// Limpeza de órfãos (src/armazem/limpeza.js).
{
  const { orfaosParaApagar, limparOrfaos } = await import(new URL("../src/armazem/limpeza.js", import.meta.url).href);
  const v = {
    [LISTA]: fichas("mw050r45-t28reoc"),
    fm_creatures_afty_v1: JSON.stringify([{ id: "muvch33a-kt3v7o2", invocacoes: [{ id: "mt4lsyfk-u2z0fa6" }] }]),
    "fm_ficha_sessao_afty_v1:mt4lsyfk-u2z0fa6": "{}", // id aninhado numa ficha: fica
    afty_encontros_v1: JSON.stringify([{ combatentes: [{ fichaRef: { id: "mtk735bv-58j2tcy" } }] }]),
    "fm_builder_draft_player_v1:mw050r45-t28reoc": "{}", // ficha existe
    "fm_builder_draft_player_v1:mun5cksz-lpd8zcc": "{}", // órfão
    "fm_builder_draft_player_v1:new": "{}",
    "fm_builder_draft_player_v1:eclesiastes:player:novo": "{}",
    "fm_builder_draft_afty_v1:muvch33a-kt3v7o2": "{}", // existe em outra lista
    "fm_builder_draft_v1:mqsnelxu-jfoxtuj": "{}", // órfão da 2.5.2
    "fm_ficha_sessao_afty_v1:mtk735bv-58j2tcy": "{}", // citado num Encontro
    "fm_ficha_sessao_afty_v1:msqgwc8s-c52cb0j": "{}", // órfão
    "fm_ficha_sessao_afty_v1:qa-cura-aperfeicoada-player-true": "{}",
    "balanceamento_ficha_mv5xvhd1-3pc1ccm_aparelho_v1": "1", // órfão
    "sala_cache_v1:d4dcbe90-9e61-4cf0-a706-a89153a40bc9": "{}",
    fm_encounters_v1: "[]",
  };
  const apagar = orfaosParaApagar(Object.keys(v), (k) => v[k]);
  t("orfaos certos", apagar.sort(), [
    "balanceamento_ficha_mv5xvhd1-3pc1ccm_aparelho_v1",
    "fm_builder_draft_player_v1:mun5cksz-lpd8zcc",
    "fm_builder_draft_v1:mqsnelxu-jfoxtuj",
    "fm_ficha_sessao_afty_v1:msqgwc8s-c52cb0j",
    "fm_ficha_sessao_afty_v1:qa-cura-aperfeicoada-player-true",
  ]);
  // Texto longo sem hífen (uma anotação enorme) não pode travar: a expressão antiga era quadrática.
  {
    const enorme = JSON.stringify([{ id: "mw050r45-t28reoc", notas: "x".repeat(2_000_000) + "abc" + "9".repeat(500_000) }]);
    const ini = Date.now();
    const r = orfaosParaApagar([LISTA, "fm_builder_draft_player_v1:mw050r45-t28reoc"], (k) => (k === LISTA ? enorme : "{}"));
    t("texto enorme e rapido", Date.now() - ini < 1000, true);
    t("texto enorme ainda acha o id", r, []);
  }
  t("lista ilegivel nao apaga nada", orfaosParaApagar(["fm_creatures_v1", "fm_builder_draft_v1:mqsnelxu-jfoxtuj"],
    (k) => (k === "fm_creatures_v1" ? "{quebrado" : "{}")), []);

  const idb = novoIDB();
  const { ls, arm } = montar({ idb });
  for (const [k, x] of Object.entries(v)) ls.setItem(k, x);
  await arm.armazemPronto();
  t("limpeza no armazem tira cinco", limparOrfaos(ls), 5);
  t("limpeza deixa o rascunho da ficha viva", ls.getItem("fm_builder_draft_player_v1:mw050r45-t28reoc"), "{}");
  await dorme();
  t("limpeza sai do banco", idb.store.has("fm_builder_draft_player_v1:mun5cksz-lpd8zcc"), false);
}

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

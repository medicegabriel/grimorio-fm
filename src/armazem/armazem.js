/* O ARMAZÉM: as chaves pesadas do localStorage moram no IndexedDB (2026-11-28). FOLHA, zero imports.

   O localStorage tem um teto de 5 ou 10 MB POR DOMÍNIO, e as quatro rotas dividem esse teto. Quem tem muitas fichas
   batia nele (o autor chegou a 8,5 MB). O IndexedDB do mesmo navegador comporta centenas de MB.

   COMO FUNCIONA. Dezenas de pontos leem o localStorage de forma SÍNCRONA, inclusive `src/components/` (a 2.5.2,
   somente-leitura). Reescrever cada leitor não é possível, então o armazém INTERCEPTA `getItem`, `setItem`,
   `removeItem`, `key` e `length` do `Storage.prototype`, só para o `localStorage` e só para as chaves pesadas:
   - Na abertura, `armazemPronto()` lê o banco inteiro para um `Map` na memória e migra o que ainda estiver no
     localStorage (grava, RELÊ, compara, e só então apaga do localStorage).
   - Leitura sai do `Map`, síncrona como antes. Escrita atualiza o `Map` na hora e grava no banco em segundo plano.
   - As outras abas recebem cada escrita por `BroadcastChannel` e disparam um evento `storage` sintético, então
     quem ouvia o `storage` de outra aba continua ouvindo.

   ⚠ A INTERCEPÇÃO É INSTALADA AO IMPORTAR este módulo, e ele é o PRIMEIRO import do `main.jsx`. O `nuvem-sync.js`
   guarda `Storage.prototype.setItem` no topo do módulo dele: se ele avaliasse antes, gravaria as chaves pesadas
   direto no localStorage nativo. Até o banco carregar, a intercepção só repassa ao nativo. Ela passa a usar o
   `Map` de uma vez, quando a carga termina; se o banco não abrir (modo privado antigo, bloqueio, demora), ela
   NUNCA liga e o site segue 100% no localStorage. Não existe estado "interceptando sem dados".

   ⚠ Chave nova que pode crescer (lista, ficha, cache) entra em `PREFIXOS_PESADOS`. Guia em docs/nuvem-supabase.md,
   seção "Armazém local (IndexedDB)". A chave de um prefixo que este build não conhece (veio de um build mais novo, numa
   reversão ou por outra aba aberta) fica só no banco, anotada em `desconhecidas`, e a nuvem pessoal a deixa de fora. */

export const NOME_BANCO = "fichafm";
const STORE = "chaves";
const CANAL = "fichafm-armazem";
const ESPERA_ABRIR_MS = 1500;
export const PREFIXO_DIARIO = "armazem_pendente:";
// A cópia nativa guardada numa migração com os dois lados (ver `carregar`). Fica só no banco, fora do Map e da nuvem.
const PREFIXO_CONFLITO = "armazem_conflito:";
/* Este aparelho já ligou o armazém uma vez: as chaves pesadas saíram do localStorage, e desistir pelo teto curto mostraria
   o inventário VAZIO. Daí em diante o teto é longo, e só um erro do banco faz seguir sem ele. Fica no aparelho. */
const MARCA_MIGRADO = "armazem_migrado_aparelho_v1";
const ESPERA_JA_MIGRADO_MS = 15000;

/* Prefixos das chaves pesadas. `fm_creatures_meta_*` fica de fora (é pequeno e lido cedo). */
const PREFIXOS_PESADOS = [
  "fm_creatures", "fm_encounters", "afty_encontros", "fm_addons", "fm_builder_draft", "fm_ficha_sessao",
  "fm_ficha_tema", "sala_cache_v1:", "fm_expansao_templates", "fm_action_templates", "fm_feature_templates",
  "fm_aptidao_templates", "fm_treinamento_templates", "fm_dote_templates",
  /* VTT dos Encontros, PISO DE REVERSÃO (2026-12-08): a chave de cada Encontro e a de cada cena. Publicado antes de
     qualquer build que as grave, e o front-end não volta para antes dele. */
  "afty_vtt_v1:", "afty_cena_v1:",
];
export function ehChavePesada(chave) {
  if (typeof chave !== "string" || chave.startsWith("fm_creatures_meta")) return false;
  return PREFIXOS_PESADOS.some((p) => chave.startsWith(p));
}

/* Ficha vai numa lista com `id` e `updatedAt`. Na migração com cópia dos dois lados, a lista se une por id. */
const ehListaDeFichas = (chave) => /^fm_creatures(_[a-z]+)?_v1$/.test(chave);
function unirListas(a, b) {
  try {
    const la = JSON.parse(a), lb = JSON.parse(b);
    if (!Array.isArray(la) || !Array.isArray(lb)) return null;
    const porId = new Map();
    for (const f of [...la, ...lb]) {
      if (!f || typeof f !== "object" || f.id == null) continue;
      const atual = porId.get(f.id);
      if (!atual || String(f.updatedAt ?? "") > String(atual.updatedAt ?? "")) porId.set(f.id, f);
    }
    return JSON.stringify([...porId.values()]);
  } catch { return null; }
}

const promessa = (req) => new Promise((ok, falha) => {
  req.onsuccess = () => ok(req.result);
  req.onerror = () => falha(req.error);
});
const transacaoFeita = (tx) => new Promise((ok, falha) => {
  tx.oncomplete = () => ok();
  tx.onerror = () => falha(tx.error);
  tx.onabort = () => falha(tx.error ?? new Error("abortada"));
});

/* A fábrica existe para os asserts, que montam um armazém com Storage e IndexedDB falsos. O site usa a instância
   padrão, criada no fim do arquivo. */
export function criarArmazem(amb) {
  const { proto, ls, idb, Canal, Evento, avisar = () => {} } = amb;
  const nativo = {
    get: proto.getItem, set: proto.setItem, remove: proto.removeItem, key: proto.key, clear: proto.clear,
    length: Object.getOwnPropertyDescriptor(proto, "length"),
  };
  const nGet = (k) => nativo.get.call(ls, k);
  const nSet = (k, v) => nativo.set.call(ls, k, v);
  const nRemove = (k) => nativo.remove.call(ls, k);
  const nLength = () => nativo.length.get.call(ls);
  const nKey = (i) => nativo.key.call(ls, i);

  let mapa = null; // Map ligado depois da carga
  let banco = null;
  let canal = null;
  let listaDeChaves = null; // cache de key()/length
  let falhasDeGravacao = 0;
  /* Chaves que o banco deste aparelho guarda e que este build não reconhece como pesadas (2026-12-07): o prefixo veio
     de um build mais novo, numa reversão na Vercel ou por outra aba aberta com o build novo. Elas ficam fora do Map e da
     lista do localStorage, porque este build não sabe lê-las, mas a nuvem pessoal precisa saber que existem para não
     dá-las por apagadas. Ela lê esta lista pela ponte `globalThis.__fmArmazem` (fim do arquivo). */
  const desconhecidas = new Set();

  const ligado = () => mapa !== null;
  const doMapa = (k) => ligado() && ehChavePesada(k);

  function todasAsChaves() {
    if (listaDeChaves) return listaDeChaves;
    const vistas = new Set();
    const n = nLength();
    for (let i = 0; i < n; i++) { const k = nKey(i); if (k != null) vistas.add(k); }
    for (const k of mapa.keys()) vistas.add(k);
    listaDeChaves = [...vistas];
    return listaDeChaves;
  }

  /* O DIÁRIO (2026-11-28). O localStorage gravava na hora, e o IndexedDB grava em segundo plano: uma escrita feita com a
     aba escondida ou fechando (o rascunho do `pagehide`, o Android matando a aba) pode morrer antes de confirmar. Nesses
     casos, e quando a gravação falha, a escrita vai TAMBÉM para `armazem_pendente:<chave>` no localStorage nativo (fora da
     nuvem, que só leva `fm_` e `afty_`). A próxima abertura aplica o diário por cima do banco, porque ele é sempre mais
     novo, e o apaga. Confirmada a gravação, a entrada sai na hora. */
  const anotar = (chave, valor) => {
    try { nSet(PREFIXO_DIARIO + chave, JSON.stringify({ v: valor ?? null })); return true; } catch { return false; }
  };
  const desanotar = (chave, valor) => {
    try {
      const k = PREFIXO_DIARIO + chave;
      const atual = nGet(k);
      if (atual != null && JSON.parse(atual).v === (valor ?? null)) nRemove(k);
    } catch { /* ignora */ }
  };

  function gravarNoBanco(chave, valor) {
    const anotado = amb.escondida?.() ? anotar(chave, valor) : false;
    const falhou = (e) => {
      falhasDeGravacao++;
      avisar("[armazem] gravação falhou", chave, e);
      if (!anotado) anotar(chave, valor); // a próxima abertura tenta de novo
    };
    try {
      const tx = banco.transaction(STORE, "readwrite");
      if (valor == null) tx.objectStore(STORE).delete(chave);
      else tx.objectStore(STORE).put(valor, chave);
      transacaoFeita(tx).then(() => { if (anotado) desanotar(chave, valor); }, falhou);
    } catch (e) {
      falhou(e);
    }
  }

  function aplicar(chave, valor, { daOutraAba = false } = {}) {
    /* Escrita de outra aba numa chave que este build não conhece: a outra aba roda um build mais novo. No Map ela ficaria
       listada e lida como nula, e a nuvem desta aba a daria por apagada. Fica só anotada. */
    if (daOutraAba && !ehChavePesada(chave)) {
      if (valor == null) desconhecidas.delete(chave);
      else desconhecidas.add(chave);
      return;
    }
    const antes = mapa.has(chave) ? mapa.get(chave) : nGet(chave);
    if (valor == null) mapa.delete(chave);
    else mapa.set(chave, valor);
    listaDeChaves = null;
    if (daOutraAba) {
      try {
        amb.disparar?.(new Evento("storage", { key: chave, oldValue: antes ?? null, newValue: valor ?? null, storageArea: ls }));
      } catch { /* sem StorageEvent: segue */ }
      return;
    }
    // Uma cópia que sobrou no nativo (migração que não confirmou) sai na primeira escrita.
    try { if (nGet(chave) != null) nRemove(chave); } catch { /* ignora */ }
    gravarNoBanco(chave, valor);
    try { canal?.postMessage({ chave, valor: valor ?? null }); } catch { /* ignora */ }
  }

  function instalar() {
    proto.getItem = function (k) {
      if (this === ls && doMapa(k)) return mapa.has(k) ? mapa.get(k) : nGet(k);
      return nativo.get.call(this, k);
    };
    proto.setItem = function (k, v) {
      if (this === ls && doMapa(k)) { aplicar(String(k), String(v)); return; }
      nativo.set.call(this, k, v);
      if (this === ls && ligado()) listaDeChaves = null;
    };
    proto.removeItem = function (k) {
      if (this === ls && doMapa(k)) { aplicar(String(k), null); return; }
      nativo.remove.call(this, k);
      if (this === ls && ligado()) listaDeChaves = null;
    };
    // `clear()` limpa as duas origens, como limparia o localStorage inteiro antes do armazém.
    proto.clear = function () {
      if (this === ls && ligado()) for (const k of [...mapa.keys()]) aplicar(k, null);
      nativo.clear.call(this);
      if (this === ls && ligado()) listaDeChaves = null;
    };
    proto.key = function (i) {
      if (this === ls && ligado()) return todasAsChaves()[i] ?? null;
      return nativo.key.call(this, i);
    };
    if (nativo.length?.configurable) {
      Object.defineProperty(proto, "length", {
        configurable: true, enumerable: nativo.length.enumerable,
        get() { return this === ls && ligado() ? todasAsChaves().length : nativo.length.get.call(this); },
      });
    }
  }

  async function abrir() {
    const req = idb.open(NOME_BANCO, 1);
    req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE); };
    return promessa(req);
  }

  async function carregar(desistiu) {
    const db = await abrir();
    if (desistiu()) return { ligado: false };
    // O canal abre ANTES da leitura: o que outra aba gravar durante a carga entra depois, por cima.
    const fila = [];
    try {
      canal = Canal ? new Canal(CANAL) : null;
      if (canal) canal.onmessage = (e) => { if (mapa) aplicar(e.data.chave, e.data.valor, { daOutraAba: true }); else fila.push(e.data); };
    } catch { canal = null; }

    const lerTudo = async () => {
      const tx = db.transaction(STORE, "readonly");
      const st = tx.objectStore(STORE);
      const [chaves, valores] = await Promise.all([promessa(st.getAllKeys()), promessa(st.getAll())]);
      return new Map(chaves.map((k, i) => [k, valores[i]]));
    };
    const doBanco = await lerTudo();
    /* Passou do teto: a página já está lendo do nativo, então nada é migrado nem ligado nesta abertura. */
    if (desistiu()) { try { canal?.close(); } catch { /* ignora */ } canal = null; return { ligado: false }; }

    // Migração: o que ainda está no localStorage nativo.
    const migrar = new Map();
    const iguais = []; // já estão no banco (uma migração anterior que passou do teto): não regravar nem reler
    const conflitos = [];
    const n = nLength();
    for (let i = 0; i < n; i++) {
      const k = nKey(i);
      if (!ehChavePesada(k)) continue;
      const v = nGet(k);
      if (v == null) continue;
      if (doBanco.get(k) === v) { iguais.push(k); continue; }
      if (!doBanco.has(k)) { migrar.set(k, v); continue; }
      // Cópia dos dois lados (um build sem armazém gravou depois da migração): fichas se unem, o resto fica com o
      // banco, e a cópia nativa é guardada à parte no banco, fora da nuvem, para recuperação.
      const unida = ehListaDeFichas(k) ? unirListas(doBanco.get(k), v) : null;
      if (unida != null) migrar.set(k, unida);
      else { conflitos.push([`${PREFIXO_CONFLITO}${k}:${Date.now()}`, v]); migrar.set(k, doBanco.get(k)); }
    }
    // O diário (ver `anotar`): escrita de uma aba que fechou antes de confirmar. É sempre o mais novo, então vence.
    const diario = [];
    const apagarDoBanco = [];
    for (let i = 0; i < n; i++) {
      const kd = nKey(i);
      if (!kd?.startsWith(PREFIXO_DIARIO)) continue;
      const k = kd.slice(PREFIXO_DIARIO.length);
      let v;
      try { v = JSON.parse(nGet(kd)).v; } catch { continue; }
      if (!ehChavePesada(k)) continue;
      diario.push(kd);
      if (v == null) { migrar.delete(k); apagarDoBanco.push(k); } else migrar.set(k, v);
    }
    if (migrar.size || conflitos.length || apagarDoBanco.length) {
      const tx = db.transaction(STORE, "readwrite");
      const st = tx.objectStore(STORE);
      for (const [k, v] of migrar) st.put(v, k);
      for (const [k, v] of conflitos) st.put(v, k);
      for (const k of apagarDoBanco) st.delete(k);
      await transacaoFeita(tx);
      for (const k of apagarDoBanco) doBanco.delete(k);
      // Relê só o que foi gravado.
      const txl = db.transaction(STORE, "readonly");
      const stl = txl.objectStore(STORE);
      const chavesGravadas = [...migrar.keys()];
      const valores = await Promise.all(chavesGravadas.map((k) => promessa(stl.get(k))));
      const relido = new Map(chavesGravadas.map((k, i) => [k, valores[i]]));
      // A cópia nativa só sai se a página vai mesmo ler do Map (ver o teto).
      const vaiLigar = !desistiu();
      let diarioConfirmado = true;
      for (const [k, v] of migrar) {
        if (relido.get(k) !== v) { diarioConfirmado = false; continue; } // não confirmou: a cópia nativa fica
        doBanco.set(k, v);
        // A união e a cópia de conflito já guardaram o que o nativo tinha, então ele sai nos dois casos.
        if (vaiLigar) { try { nRemove(k); } catch { /* ignora */ } }
      }
      if (!vaiLigar) { try { canal?.close(); } catch { /* ignora */ } canal = null; return { ligado: false }; }
      if (diarioConfirmado) for (const kd of diario) { try { nRemove(kd); } catch { /* ignora */ } }
    }
    // Daqui até ligar o Map não há espera, então a página vai mesmo ler do Map: a cópia nativa igual pode sair.
    for (const k of iguais) { try { nRemove(k); } catch { /* ignora */ } }
    try { nSet(MARCA_MIGRADO, "1"); } catch { /* ignora */ }
    // O que este build não reconhece como pesado fica só no banco: as cópias de conflito e a chave de um prefixo mais
    // novo que este build, anotada em `desconhecidas`.
    for (const k of [...doBanco.keys()]) {
      if (ehChavePesada(k)) continue;
      if (!k.startsWith(PREFIXO_CONFLITO)) desconhecidas.add(k);
      doBanco.delete(k);
    }

    banco = db;
    mapa = doBanco; // daqui em diante a intercepção usa o Map
    listaDeChaves = null;
    for (const m of fila) aplicar(m.chave, m.valor, { daOutraAba: true });
    return { migradas: migrar.size };
  }

  let pronto = null;
  function armazemPronto() {
    if (pronto) return pronto;
    if (!idb) { pronto = Promise.resolve({ ligado: false }); return pronto; }
    /* Passou do teto: segue sem armazém NESTA abertura. A carga que terminar depois não migra nem liga o Map (a
       página já leu do nativo). O que ela tiver gravado no banco é reconciliado na próxima abertura. */
    let jaMigrou = false;
    try { jaMigrou = nGet(MARCA_MIGRADO) === "1"; } catch { /* ignora */ }
    const esperaDoTeto = amb.esperaMs ?? (jaMigrou ? ESPERA_JA_MIGRADO_MS : ESPERA_ABRIR_MS);
    let desistiu = false;
    let resolvido = false;
    const trabalho = carregar(() => desistiu).then(
      (r) => ({ ligado: true, ...r }),
      (e) => { avisar("[armazem] sem IndexedDB, segue no localStorage", e); return { ligado: false }; },
    );
    const teto = new Promise((ok) => setTimeout(() => { if (!resolvido) desistiu = true; ok({ ligado: false, teto: true }); }, esperaDoTeto));
    pronto = Promise.race([trabalho, teto]).then((r) => { resolvido = true; return r; });
    return pronto;
  }

  function bytes() {
    let total = 0;
    try {
      const n = nLength();
      for (let i = 0; i < n; i++) { const k = nKey(i); total += (k.length + (nGet(k) ?? "").length) * 2; }
    } catch { /* ignora */ }
    if (mapa) for (const [k, v] of mapa) total += (k.length + v.length) * 2;
    return total;
  }

  return {
    instalar, armazemPronto, bytes,
    ligado, falhas: () => falhasDeGravacao,
    desconhecidas: () => new Set(desconhecidas),
    _mapa: () => mapa,
  };
}

/* A instância do site. Instala ao importar (ver o cabeçalho). */
const temNavegador = typeof Storage !== "undefined" && typeof localStorage !== "undefined";
const padrao = temNavegador
  ? (() => {
    let idb = null;
    try { idb = typeof indexedDB !== "undefined" ? indexedDB : null; } catch { idb = null; }
    const a = criarArmazem({
      proto: Storage.prototype, ls: localStorage, idb,
      Canal: typeof BroadcastChannel !== "undefined" ? BroadcastChannel : null,
      Evento: typeof StorageEvent !== "undefined" ? StorageEvent : null,
      disparar: (e) => window.dispatchEvent(e),
      escondida: () => typeof document !== "undefined" && document.visibilityState === "hidden",
      avisar: (...x) => console.warn(...x),
    });
    try { a.instalar(); } catch (e) { console.warn("[armazem] não instalou", e); }
    return a;
  })()
  : null;

export function armazemPronto() {
  if (!padrao) return Promise.resolve({ ligado: false });
  const p = padrao.armazemPronto();
  p.then((r) => { if (r.ligado) pedirPersistencia(); });
  return p;
}

/* Pede ao navegador para não despejar o banco sob pressão de disco. O Firefox pergunta com uma janela, então lá não. */
let pediu = false;
function pedirPersistencia() {
  if (pediu) return;
  pediu = true;
  try {
    if (/firefox/i.test(navigator.userAgent)) return;
    navigator.storage?.persisted?.().then((ja) => { if (!ja) navigator.storage.persist?.(); }).catch(() => {});
  } catch { /* ignora */ }
}

/* O medidor de `src/components/StorageMeter.jsx` lê isto sem importar o armazém. A nuvem pessoal (`nuvem-sync.js`) lê
   `desconhecidas` daqui pelo mesmo motivo: o grafo de imports dela fica como estava. */
if (padrao && typeof globalThis !== "undefined") {
  globalThis.__fmArmazem = {
    bytes: () => padrao.bytes(), ligado: () => padrao.ligado(), desconhecidas: () => padrao.desconhecidas(),
  };
}

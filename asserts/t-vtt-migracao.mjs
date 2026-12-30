/* VTT dos Encontros, T-58 (2026-12-15): migração, duas abas, reversão e teto. Plano PLANO-VTT-GRIMORIO-v1.2, seção 4.6.
   Cada bloco abaixo é uma linha da tabela de critérios da seção 4.6 e leva o nome dela. Sem rede e sem banco:
     - o gancho do Encontro e a lista rodam sobre um `react` de mentira e armazéns de mentira (o padrão de t-vtt-preserva);
     - a nuvem pessoal roda no `nuvem-sync.js` de verdade (`_lerVtt`, `_enviarVtt`, `_fundirChaveVtt`, `apagarChaveVtt`,
       `_planejarEnvio`), contra uma nuvem de mentira que copia, linha a linha, as regras das três RPCs de
       supabase/migrations/20261208190132_guarda_chaves_vtt.sql (versão base, Conflito com o valor atual, lápide que responde
       Apagada, recriar de propósito com a versão da lápide mais um, cursor);
     - cada aparelho é um armazém próprio mais o `nuvem_vtt_estado_v1` dele, e a conta é uma só (dois retratos simulados).

   PENDENTES. Um caso que o código de hoje não cumpre e que é de arquivo de outra tarefa entra por `pendente(...)`: ele
   NÃO derruba a suíte, aparece no fim com o dono e o que precisa mudar, e vira verde sozinho no dia em que o dono corrige
   (o caso passa a contar como assert comum e a linha do aviso diz RESOLVIDO). Com VTT_MIGRACAO_ESTRITO=1 no ambiente o
   pendente derruba a suíte, para a verificação final do autor. O esperado de cada pendente é o que o plano manda, nunca o
   que o código faz hoje.

   Nada escreve no repositório. */
import { register } from "node:module";

/* O `react` de mentira entra pelo mesmo gancho de resolução que completa o `.js`. */
const NOMES_REACT = ["useCallback", "useEffect", "useLayoutEffect", "useMemo", "useRef", "useState", "useSyncExternalStore",
  "useReducer", "useContext", "createContext", "createElement", "Fragment", "memo", "forwardRef"];
const MODULO_REACT = "data:text/javascript," + encodeURIComponent(
  `const R = globalThis.__reactFalso; export const { ${NOMES_REACT.join(", ")} } = R; export default R;`);
register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s,c,n){if(s==="react")return{url:${JSON.stringify(MODULO_REACT)},shortCircuit:true};`
  + `try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);

import { readFileSync } from "node:fs";
import { setMaxListeners } from "node:events";

let ok = 0;
const bad = [];
const aguarda = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)?.slice(0, 400)} != ${JSON.stringify(esperado)?.slice(0, 400)}`);
};
const ESTRITO = process.env.VTT_MIGRACAO_ESTRITO === "1";
const pendente = (dono, nome, real, esperado, precisa) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) { ok++; console.log(`RESOLVIDO (${dono}): ${nome}. Trocar pendente(...) por t(...).`); return; }
  aguarda.push({ dono, nome, precisa, real: JSON.stringify(real)?.slice(0, 300), esperado: JSON.stringify(esperado)?.slice(0, 300) });
  if (ESTRITO) bad.push(`PENDENTE (${dono}) ${nome}: ${JSON.stringify(real)?.slice(0, 300)} != ${JSON.stringify(esperado)?.slice(0, 300)}`);
};
const aSerFeito = (dono, nome, precisa) => aguarda.push({ dono, nome, precisa, real: "sem código para provar", esperado: "-" });

/* ---------- o React de mentira: um componente é uma lista de ganchos, redesenhado até parar ---------- */
const iguais = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
let atual = null;
const slot = () => atual.i++;
const R = {
  useRef(v) { const i = slot(); if (!(i in atual.slots)) atual.slots[i] = { current: v }; return atual.slots[i]; },
  useState(inicial) {
    const i = slot();
    const c = atual;
    if (!(i in c.slots)) {
      c.slots[i] = { v: typeof inicial === "function" ? inicial() : inicial };
      c.slots[i].set = (n) => { const s = c.slots[i]; const nv = typeof n === "function" ? n(s.v) : n; if (!Object.is(nv, s.v)) { s.v = nv; c.sujo = true; } };
    }
    return [c.slots[i].v, c.slots[i].set];
  },
  useMemo(f, deps) {
    const i = slot();
    const s = atual.slots[i];
    if (s && deps && iguais(deps, s.deps)) return s.v;
    const v = f();
    atual.slots[i] = { v, deps };
    return v;
  },
  useCallback(f, deps) { return R.useMemo(() => f, deps); },
  useEffect(f, deps) {
    const i = slot();
    const c = atual;
    const s = c.slots[i];
    if (s && deps && iguais(deps, s.deps)) return;
    c.slots[i] = { deps, limpar: s?.limpar ?? null };
    c.efeitos.push(() => { const x = c.slots[i]; x.limpar?.(); const l = f(); x.limpar = typeof l === "function" ? l : null; });
  },
  useLayoutEffect(f, deps) { return R.useEffect(f, deps); },
  useSyncExternalStore(assinar, foto) {
    const i = slot();
    const c = atual;
    let s = c.slots[i];
    if (!s || s.assinar !== assinar) { s?.sair?.(); s = c.slots[i] = { assinar, sair: assinar(() => { c.sujo = true; c.avisado = true; }) }; }
    return foto();
  },
  useReducer(r, i0) { const [v, set] = R.useState(i0); return [v, (a) => set((x) => r(x, a))]; },
  useContext: (ctx) => ctx?._v,
  createContext: (v) => ({ _v: v, Provider: () => null }),
  createElement: () => null,
  Fragment: "f",
  memo: (x) => x,
  forwardRef: (x) => x,
};
globalThis.__reactFalso = R;
function componente(corpo) {
  const c = { slots: [], i: 0, efeitos: [], sujo: false, avisado: false, saida: null };
  c.render = () => {
    for (let n = 0; n < 30; n++) {
      atual = c; c.i = 0; c.sujo = false; c.efeitos = [];
      c.saida = corpo();
      atual = null;
      for (const e of c.efeitos) e();
      if (!c.sujo) return c.saida;
    }
    throw new Error("redesenho sem fim");
  };
  return c;
}

/* ---------- o Storage de mentira: o nuvem-sync guarda o setItem do protótipo ao carregar, então a classe entra ANTES ---------- */
class StorageDeMentira {
  constructor(inicial = {}) { this.dados = new Map(Object.entries(inicial)); this.escritas = []; }
  getItem(k) { return this.dados.has(k) ? this.dados.get(k) : null; }
  setItem(k, v) { this.escritas.push(["set", k]); this.dados.set(k, String(v)); }
  removeItem(k) { this.escritas.push(["remove", k]); this.dados.delete(k); }
  key(i) { return [...this.dados.keys()][i] ?? null; }
  get length() { return this.dados.size; }
}
if (typeof globalThis.Storage === "undefined") globalThis.Storage = StorageDeMentira;
const Armazem = StorageDeMentira;

globalThis.window = new EventTarget();
setMaxListeners(200, globalThis.window);
const eventoStorage = (key, storageArea) => Object.assign(new Event("storage"), { key, storageArea });
globalThis.localStorage = new Armazem();

/* ---------- os módulos ---------- */
const SRC = new URL("../src/", import.meta.url).href;
const ENC = SRC + "systems/afty/encontros/";
const VTT = ENC + "vtt/";
await import(SRC + "systems/afty/afty-derive.js");
const M = await import(ENC + "modelo.js");
const U = await import(ENC + "usar-encontro.js");
/* Uma segunda instância do gancho para a outra aba: o aviso de dentro da aba (`ouvintesDoVtt`) é estado do módulo, e duas abas
   de verdade não o dividem. */
const UB = await import(ENC + "usar-encontro.js?aba=b");
const { default: useListaDeEncontros } = await import(ENC + "usar-lista-encontros.js");
const { CHAVE_LISTA } = await import(ENC + "listas.js");
const RED = await import(ENC + "redutor.js");
const C = await import(VTT + "contrato-chave.js");
const CCENA = await import(VTT + "contrato-cena.js");
const LCENA = await import(VTT + "cena-loja.js");
const { criarDepositoDeMidia, adaptadorEmMemoria } = await import(VTT + "midia.js");
const N = await import(SRC + "nuvem/nuvem-sync.js");
const SE = await import(SRC + "nuvem/sala-encontro.js");
const SL = await import(SRC + "nuvem/sala-lance.js");
const { gravarVttDoEncontro, apagarVttDoEncontro, lerVttDoEncontro, aplicarNoVtt, AVISOS_VTT_DO_ENCONTRO: AV } = U;
const { default: useEncontro } = U;
const { default: useEncontroB } = UB;

const lerFonte = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const LIMITE_LINHA = 1_900_000; // cópia do LIMITE_LINHA de nuvem-sync.js, conferida abaixo contra o texto de lá
t("o LIMITE_LINHA copiado é o de nuvem-sync.js", lerFonte("../src/nuvem/nuvem-sync.js").includes("const LIMITE_LINHA = 1_900_000"), true);

const ID = "enc_t58";
const KEY = C.chaveDoVtt(ID);
const LISTA = CHAVE_LISTA.site;
const IDS = ["a", "b", "c"];
const tok = (x, y, extra = {}) => ({ cenaId: "cena_1", piso: null, x, y, ...extra });
const colocar = (id, x = 10, y = 20) => (k) => ({ ...k, tokens: { ...k.tokens, [id]: tok(x, y) } });
const tirar = (id) => (k) => { const { [id]: _fora, ...resto } = k.tokens; return { ...k, tokens: resto }; };
const juntar = (...passos) => (k) => passos.reduce((acc, p) => p(acc), k);
let relogio = 1_000;
const agora = () => (relogio += 10);
const lido = (arm, id = ID) => JSON.parse(arm.getItem(C.chaveDoVtt(id)));

/* ============================================================ */
/* A NUVEM DE MENTIRA E OS APARELHOS                             */
/* ============================================================ */

/* As três RPCs, como a migração. Uma conta só. O relógio do servidor anda 1 minuto por escrita, mais que a folga de 10 s do cursor. */
function criarNuvem() {
  const chaves = new Map(); // chave para { valor, versao, em }
  const lapides = new Map(); // chave para { versao, em }
  const chamadas = [];
  let hora = Date.parse("2026-12-15T10:00:00Z");
  const instante = () => (hora += 60_000);
  const iso = (n) => new Date(n).toISOString();
  const valida = (chave) => {
    if (typeof chave !== "string" || !/^afty_(vtt|cena)_v1:./.test(chave) || chave.length > 300) throw Object.assign(new Error("Chave Inválida"), { code: "22023" });
  };
  const rpc = async (nome, args) => {
    chamadas.push([nome, args.p_chave ?? null, args.p_versao_base ?? null]);
    if (nome === "gravar_chave_vtt") {
      const { p_chave: chave, p_valor: valor, p_versao_base: base } = args;
      valida(chave);
      if (typeof valor !== "string") throw Object.assign(new Error("Valor Inválido"), { code: "22023" });
      if (!Number.isInteger(base) || base < 0) throw Object.assign(new Error("Versão Inválida"), { code: "22023" });
      if (Buffer.byteLength(valor) >= 4_000_000) throw Object.assign(new Error("Chave Grande Demais"), { code: "22001" });
      const linha = chaves.get(chave);
      if (linha) {
        if (base !== linha.versao) return { estado: "conflito", versao: linha.versao, valor: linha.valor };
      } else if (lapides.has(chave)) {
        const l = lapides.get(chave);
        if (l.versao >= base) return { estado: "apagada", versao: l.versao, valor: null };
        if (base !== l.versao + 1) return { estado: "conflito", versao: l.versao, valor: null };
        lapides.delete(chave);
      } else if (base !== 0) return { estado: "conflito", versao: 0, valor: null };
      chaves.set(chave, { valor, versao: base + 1, em: instante() });
      return { estado: "gravada", versao: base + 1, valor: null };
    }
    if (nome === "apagar_chave_vtt") {
      const { p_chave: chave, p_versao_base: base } = args;
      valida(chave);
      const linha = chaves.get(chave);
      if (!linha) return { estado: "apagada", versao: lapides.get(chave)?.versao ?? 0, valor: null };
      if (base !== linha.versao) return { estado: "conflito", versao: linha.versao, valor: linha.valor };
      chaves.delete(chave);
      lapides.set(chave, { versao: linha.versao, em: instante() });
      return { estado: "apagada", versao: linha.versao, valor: null };
    }
    if (nome === "ler_chaves_vtt") {
      const desde = args.p_desde ? Date.parse(args.p_desde) : null;
      const linhas = [...chaves].filter(([, l]) => desde == null || l.em > desde).sort((x, y) => x[1].em - y[1].em || (x[0] < y[0] ? -1 : 1));
      const laps = [...lapides].filter(([, l]) => desde == null || l.em > desde).sort((x, y) => x[1].em - y[1].em);
      const instantes = [...linhas.map(([, l]) => l.em), ...laps.map(([, l]) => l.em), ...(desde == null ? [] : [desde])];
      return {
        linhas: linhas.map(([chave, l]) => ({ chave, valor: l.valor, versao: l.versao, atualizado_em: iso(l.em) })),
        lapides: laps.map(([chave, l]) => ({ chave, versao: l.versao, apagada_em: iso(l.em) })),
        cursor: instantes.length ? iso(Math.max(...instantes)) : null,
        mais: false,
      };
    }
    throw new Error(`RPC desconhecida ${nome}`);
  };
  return {
    rpc, chamadas, chaves, lapides,
    valor: (chave) => chaves.get(chave)?.valor ?? null,
    versao: (chave) => chaves.get(chave)?.versao ?? 0,
    escritas: () => chamadas.filter(([n]) => n === "gravar_chave_vtt" || n === "apagar_chave_vtt").length,
  };
}

const CE = "nuvem_vtt_estado_v1";
const ehDoVtt = (k) => /^afty_(vtt|cena)_v1:/.test(k);
const aparelho = (nome, extra = {}) => ({ nome, arm: new Armazem({ dev_vtt: "1", ...extra }) });
const soVtt = (d) => Object.fromEntries([...d.arm.dados].filter(([k]) => ehDoVtt(k)));
const estadoDe = (d) => N._normalizarEstadoVtt(JSON.parse(d.arm.getItem(CE) ?? "null"), "u1");
function aplicarEscritas(d, escritas) {
  for (const { chave, antes, depois } of escritas) {
    if ((d.arm.getItem(chave) ?? null) !== (antes ?? null)) continue; // mudou aqui durante a rede
    if (depois == null) d.arm.removeItem(chave); else d.arm.setItem(chave, depois);
  }
}
/* Uma conexão do aparelho: a leitura da conexão e depois o envio, na ordem de `prepararNuvem` e `enviar`. */
async function sincronizar(d, nuvem, opcoes = {}) {
  const opts = { sufixo: () => `sx-${d.nome}`, ...opcoes };
  const l = await N._lerVtt(nuvem.rpc, soVtt(d), estadoDe(d), opts);
  aplicarEscritas(d, l.escritas);
  d.arm.setItem(CE, JSON.stringify(l.estado));
  const e = await N._enviarVtt(nuvem.rpc, soVtt(d), estadoDe(d), opts);
  aplicarEscritas(d, e.escritas);
  d.arm.setItem(CE, JSON.stringify(e.estado));
  return { avisos: [...l.avisos, ...e.avisos], recusadas: e.recusadas };
}
const mexer = (d, passo, ids = IDS) => gravarVttDoEncontro(ID, passo, { armazem: d.arm, idsDosCombatentes: ids, agora });
const visiveis = (d) => Object.fromEntries(Object.entries(lerVttDoEncontro(ID, d.arm).chave?.tokens ?? {}).map(([k, v]) => [k, [v.x, v.y, v.versao]]));
const nomes = (d) => Object.keys(visiveis(d)).sort();
/* O mesmo `apagarChaveVtt` que a ponte do Encontro chama, sobre o armazém do aparelho. */
function apagarPelaPonte(d, chave) {
  const guardado = globalThis.localStorage;
  globalThis.localStorage = d.arm;
  try { return N.apagarChaveVtt(chave); } finally { globalThis.localStorage = guardado; }
}

/* Dois aparelhos com a mesma base já sincronizada: a (10,10) e b (20,20) na versão 1 da chave e dos tokens. */
async function baseComum() {
  const nuvem = criarNuvem();
  const A = aparelho("A");
  const B = aparelho("B");
  mexer(A, juntar(colocar("a", 10, 10), colocar("b", 20, 20)));
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  return { nuvem, A, B };
}

/* ============================================================ */
/* O ENCONTRO E O GANCHO                                         */
/* ============================================================ */
const mA = M.criarMarcador({ nome: "Ana", id: "a" });
const mB = M.criarMarcador({ nome: "Bia", id: "b", lado: "inimigo" });
const mC = M.criarMarcador({ nome: "Cai", id: "c", lado: "inimigo" });
const encontroBase = (id = ID) => ({ ...M.criarEncontro({ nome: "Ponte", grupo: "site", id, agora: () => 500 }), combatentes: [mA, mB, mC] });
const armazemComEncontro = (extra = {}) => new Armazem({ dev_vtt: "1", [LISTA]: JSON.stringify([encontroBase()]), ...extra });
function montar(armazem, gancho = useEncontro, opcoes = {}) {
  return componente(() => {
    const lista = useListaDeEncontros("site", { armazem });
    const e = gancho(ID, lista, { armazem, ...opcoes });
    return { lista, e };
  });
}

/* ============================================================ */
/* Duplicar Encontro (T-05, conferido aqui na ponta do aparelho) */
/* ============================================================ */
{
  const arm = armazemComEncontro();
  mexer({ arm }, juntar(colocar("a", 5, 6), colocar("b", 7, 8), colocar("c", 9, 9)));
  const original = arm.getItem(KEY);
  const fonte = lerVttDoEncontro(ID, arm).chave;
  const { encontro: copia, mapaIds } = M.duplicarEncontro(encontroBase(), { comMapaIds: true });
  const proposta = M.remapearVttDaCopia(fonte, copia.id, mapaIds);
  const r = gravarVttDoEncontro(copia.id, () => proposta, { armazem: arm, idsDosCombatentes: copia.combatentes.map((c) => c.id), agora });
  const nova = lido(arm, copia.id);
  t("Duplicar: a chave da cópia nasce com cada token no id novo", [r.ok, Object.keys(nova.tokens).sort()], [true, [...mapaIds.values()].sort()]);
  t("Duplicar: a cena fica a mesma, compartilhada por id", Object.values(nova.tokens).map((x) => x.cenaId), ["cena_1", "cena_1", "cena_1"]);
  t("Duplicar: a chave do original não muda", arm.getItem(KEY), original);
  const semPar = M.remapearVttDaCopia({ ...fonte, tokens: { ...fonte.tokens, fantasma: tok(1, 1, { versao: 1 }) } }, copia.id, mapaIds);
  t("Duplicar: token sem par no mapa sai", Object.keys(semPar.tokens).includes("fantasma"), false);

  // Pelo mesmo gancho que atende o botão da lista.
  const A = montar(arm);
  const s = A.render();
  const copiaDaLista = s.lista.duplicar(ID);
  const chaveDaCopia = copiaDaLista ? arm.getItem(C.chaveDoVtt(copiaDaLista.id)) : null;
  t("Duplicar pela lista grava os tokens com os ids novos",
    Object.keys(JSON.parse(chaveDaCopia ?? "{}").tokens ?? {}).sort(), copiaDaLista.combatentes.map((c) => c.id).sort());
  t("Duplicar pela lista: o original segue intacto", arm.getItem(KEY), original);
}

/* ============================================================ */
/* Apagar Encontro                                               */
/* ============================================================ */
{
  // O caminho do aparelho e da nuvem: apagar pela ponte, a lápide, e a cena na biblioteca.
  const nuvem = criarNuvem();
  const A = aparelho("A");
  const B = aparelho("B");
  const CENA = CCENA.chaveDaCena("arena");
  const textoCena = JSON.stringify({ id: "arena", nome: "Arena", criadoEm: 1, atualizadoEm: 1 });
  A.arm.setItem(CENA, textoCena);
  mexer(A, colocar("a", 1, 1));
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  t("Apagar: o outro aparelho recebeu a chave e a cena", [B.arm.getItem(KEY) === A.arm.getItem(KEY), B.arm.getItem(CENA)], [true, textoCena]);

  const guardado = globalThis.localStorage;
  globalThis.localStorage = A.arm;
  let apagou;
  try { apagou = apagarVttDoEncontro(ID, { armazem: A.arm }); } finally { globalThis.localStorage = guardado; }
  t("Apagar: a ponte da nuvem apagou", [apagou, A.arm.getItem(KEY)], [true, null]);
  t("Apagar: o pedido ficou anotado para o próximo envio", estadoDe(A).apagar[KEY], true);
  t("Apagar: a cena fica na biblioteca", A.arm.getItem(CENA), textoCena);
  await sincronizar(A, nuvem);
  t("Apagar: a nuvem guarda a lápide e a linha some", [nuvem.valor(KEY), nuvem.lapides.get(KEY)?.versao], [null, 1]);
  t("Apagar: a cena segue na nuvem", nuvem.valor(CENA), textoCena);
  const r = await sincronizar(B, nuvem);
  t("Apagar: o outro aparelho, parado, perde a cópia sem aviso", [B.arm.getItem(KEY), r.avisos], [null, []]);
  t("Apagar: a cena do outro aparelho fica", B.arm.getItem(CENA), textoCena);
  await sincronizar(A, nuvem);
  t("Apagar: nada volta sozinho", [A.arm.getItem(KEY), B.arm.getItem(KEY), nuvem.valor(KEY)], [null, null, null]);
  // Sem a ponte (o gancho sem a nuvem): só tira do aparelho.
  const sozinho = aparelho("S", { [KEY]: "{}" });
  const semPonte = globalThis.__fmNuvemVtt;
  delete globalThis.__fmNuvemVtt;
  try { t("Apagar sem a ponte: só tira do aparelho", [apagarVttDoEncontro(ID, { armazem: sozinho.arm }), sozinho.arm.getItem(KEY)], [true, null]); } finally { globalThis.__fmNuvemVtt = semPonte; }

  // O botão da lista: remove o Encontro e, pelo critério, a chave dele.
  const arm = armazemComEncontro();
  mexer({ arm }, colocar("a", 1, 1));
  const L = montar(arm);
  const s = L.render();
  s.lista.remover(ID);
  t("Apagar Encontro pela lista apaga também a chave do VTT",
    [L.render().lista.encontros.length, arm.getItem(KEY)], [0, null]);

  const cheio = armazemComEncontro();
  mexer({ arm: cheio }, colocar("a", 1, 1));
  const originalCheio = cheio.getItem(KEY);
  cheio.setItem = () => { throw new Error("Sem Espaço"); };
  const falha = montar(cheio);
  const listaCheia = falha.render().lista;
  listaCheia.removerVarios([ID]);
  t("Apagar com a lista sem espaço preserva o Encontro e o mapa",
    [falha.render().lista.encontros.length, cheio.getItem(KEY)], [1, originalCheio]);
}

/* ============================================================ */
/* Token órfão                                                   */
/* ============================================================ */
{
  // Outra aba remove o combatente: o token fica ignorado na leitura e sai da próxima gravação.
  const arm = armazemComEncontro();
  mexer({ arm }, juntar(colocar("a", 1, 1), colocar("b", 2, 2), colocar("c", 3, 3)));
  const A = montar(arm);
  const B = montar(arm, useEncontroB);
  let sa = A.render();
  let sb = B.render();
  t("órfão: nas duas abas os três tokens aparecem", [Object.keys(sa.e.vtt.tokens).sort(), Object.keys(sb.e.vtt.tokens).sort()], [["a", "b", "c"], ["a", "b", "c"]]);
  sa.e.acoes.remover("b");
  sa = A.render();
  t("órfão: na aba que removeu o token é ignorado e não há bandeja", [Object.keys(sa.e.vtt.tokens).sort(), sa.e.vtt.bandeja], [["a", "c"], []]);
  t("órfão: o texto da chave ainda guarda o token (nada é regravado ao remover)", Object.keys(lido(arm).tokens).sort(), ["a", "b", "c"]);
  window.dispatchEvent(eventoStorage(LISTA, arm));
  sb = B.render();
  t("órfão: a outra aba, avisada pela lista, também o ignora", Object.keys(sb.e.vtt.tokens).sort(), ["a", "c"]);
  sb.e.acoes.vtt(colocar("c", 30, 30));
  const depois = lido(arm);
  t("órfão: a próxima gravação da chave o remove e deixa a remoção", [Object.keys(depois.tokens).sort(), depois.removidos?.b?.versao], [["a", "c"], 2]);
  // O combatente volta (ADICIONAR com o mesmo id): sem token, na bandeja.
  sa = A.render();
  sa.e.acoes.despachar({ tipo: "ADICIONAR", combatente: mB });
  window.dispatchEvent(eventoStorage(KEY, arm));
  sa = A.render();
  t("órfão: o combatente que volta vai para a bandeja, sem token", [Object.keys(sa.e.vtt.tokens).sort(), sa.e.vtt.bandeja], [["a", "c"], ["b"]]);
  // Combatente sem token vai para a bandeja, na ordem da lista.
  const arm2 = armazemComEncontro();
  mexer({ arm: arm2 }, colocar("c", 3, 3));
  const s2 = montar(arm2).render();
  t("órfão: combatente sem token vai para a bandeja, na ordem da lista", [Object.keys(s2.e.vtt.tokens), s2.e.vtt.bandeja], [["c"], ["a", "b"]]);
}
{
  // Outro aparelho: o token chega pela nuvem de um combatente que este aparelho não tem.
  const { nuvem, A, B } = await baseComum();
  mexer(A, colocar("fantasma", 99, 99), ["a", "b", "c", "fantasma"]);
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  const naLista = ["a", "b", "c"];
  const leitura = C.tokensDoEncontro(lerVttDoEncontro(ID, B.arm).chave, naLista);
  t("órfão vindo de outro aparelho: ignorado na leitura", [Object.keys(leitura.tokens).sort(), leitura.bandeja], [["a", "b"], ["c"]]);
  mexer(B, colocar("c", 5, 5), naLista);
  t("órfão vindo de outro aparelho: sai na próxima gravação, com a remoção", [nomes(B), lido(B.arm).removidos?.fantasma?.versao], [["a", "b", "c"], 2]);
}

/* ============================================================ */
/* Snapshots do próprio Encontro                                 */
/* ============================================================ */
{
  const arm = armazemComEncontro();
  mexer({ arm }, juntar(colocar("a", 1, 1), colocar("b", 2, 2), colocar("c", 3, 3)));
  const textoDaChave = arm.getItem(KEY);
  const A = montar(arm);
  let s = A.render();
  s.e.acoes.comecar();
  s = A.render();
  s.e.acoes.proximoTurno();
  s = A.render();
  const virada = s.e.encontro.ultimaVirada;
  t("snapshot: o Próximo Turno guardou a última virada", !!virada, true);
  const chavesDaVirada = JSON.stringify(virada);
  t("snapshot: a última virada não guarda posição", /"(x|y|tokens|cenaId|piso|removidos)"/.test(chavesDaVirada), false);
  t("snapshot: Começar e Próximo Turno deixam a chave igual byte a byte", arm.getItem(KEY), textoDaChave);
  s.e.acoes.despachar({ tipo: "VOLTAR_TURNO" });
  s = A.render();
  t("snapshot: Voltar Turno restaura a luta e não move token", [arm.getItem(KEY), Object.keys(s.e.vtt.tokens).sort()], [textoDaChave, ["a", "b", "c"]]);
  t("snapshot: nenhuma escrita na chave durante as ações do Encontro", arm.escritas.filter(([, k]) => k === KEY).length, 1);
  // A virada passa pelo normalizador sem levar campo de posição, e mexer no mapa nunca mexe no Encontro (nem na pilha do Mestre).
  const suja = M.normalizarEncontro({ ...s.e.encontro, ultimaVirada: { ...virada, x: 5, tokens: { a: {} } } });
  t("snapshot: o normalizador da última virada não deixa posição entrar", /"(x|y|tokens)"/.test(JSON.stringify(suja.ultimaVirada ?? null)), false);
  const listaAntes = arm.getItem(LISTA);
  s.e.acoes.vtt(colocar("b", 44, 44));
  t("snapshot: mexer no mapa não grava nada no Encontro (virada e pilha do Mestre ficam como estão)", arm.getItem(LISTA), listaAntes);
  // O Desfazer do Mestre e o combatente que volta: a remoção do token segura o token fora, mesmo com uma cópia velha.
  s.e.acoes.remover("c");
  A.render().e.acoes.vtt(colocar("a", 11, 11));
  const comRemocao = lido(arm);
  t("snapshot: o token do removido saiu da chave e a remoção ficou", [Object.keys(comRemocao.tokens).sort(), comRemocao.removidos?.c?.versao], [["a", "b"], 2]);
  s = A.render();
  s.e.acoes.despachar({ tipo: "ADICIONAR", combatente: mC });
  s = A.render();
  t("snapshot: quem volta pela luta volta sem token, na bandeja", [Object.keys(s.e.vtt.tokens).sort(), s.e.vtt.bandeja], [["a", "b"], ["c"]]);
  const velha = JSON.stringify({ ...comRemocao, tokens: { ...comRemocao.tokens, c: tok(3, 3, { versao: 1 }) } });
  arm.setItem(KEY, velha);
  window.dispatchEvent(eventoStorage(KEY, arm));
  s = A.render();
  t("snapshot: uma cópia velha do token não o ressuscita", [Object.keys(s.e.vtt.tokens).sort(), s.e.vtt.bandeja], [["a", "b"], ["c"]]);
}

/* ============================================================ */
/* Encontro gravado por build anterior (T-04, conferido aqui)    */
/* ============================================================ */
{
  const arm = armazemComEncontro();
  const s = montar(arm).render();
  t("build anterior: sem a chave do VTT o Encontro abre na Visão Compacta e nada é gravado", [s.e.vtt.chave, s.e.vtt.futura, s.e.vtt.ilegivel, arm.getItem(KEY), arm.escritas.length], [null, false, false, null, 0]);
  const futura = JSON.stringify({ versao: 2, encontroId: ID, tokens: {}, coisaNova: 1 });
  const arm2 = armazemComEncontro({ [KEY]: futura });
  const s2 = montar(arm2).render();
  t("versão futura: lida como Mapa de Versão Mais Nova e não é tocada", [s2.e.vtt.futura, s2.e.acoes.vtt(colocar("a")).erro, arm2.getItem(KEY)], [true, AV.VERSAO_NOVA, futura]);
}

/* ============================================================ */
/* Duas abas no mesmo Encontro                                   */
/* ============================================================ */
{
  const arm = armazemComEncontro();
  const A = montar(arm);
  const B = montar(arm, useEncontroB);
  let sa = A.render();
  let sb = B.render();
  // Cada aba move um token diferente, sem ter visto a outra.
  sa.e.acoes.vtt(colocar("a", 10, 10));
  sb.e.acoes.vtt(colocar("b", 20, 20));
  t("duas abas: tokens diferentes movidos nas duas ficam os dois", Object.keys(lido(arm).tokens).sort(), ["a", "b"]);
  t("duas abas: cada ação grava a chave inteira de uma vez só (sem leitura velha por cima)", arm.escritas.filter(([, k]) => k === KEY).length, 2);
  // A aba B ainda não foi avisada: o evento storage sintético a redesenha.
  B.render();
  window.dispatchEvent(eventoStorage(KEY, arm));
  t("duas abas: o evento storage acorda a outra aba", B.avisado, true);
  sb = B.render();
  t("duas abas: e ela passa a ver os dois tokens", Object.keys(sb.e.vtt.tokens).sort(), ["a", "b"]);
  // No mesmo token vale a última gravação.
  sa = A.render();
  sa.e.acoes.vtt(colocar("a", 1, 1));
  sb.e.acoes.vtt(colocar("a", 2, 2));
  const fim = lido(arm);
  t("duas abas: no mesmo token vale a última gravação", [fim.tokens.a.x, fim.tokens.a.y], [2, 2]);
  t("duas abas: e a versão do token só sobe", fim.tokens.a.versao, 3);
  window.dispatchEvent(eventoStorage(KEY, arm));
  sa = A.render();
  t("duas abas: a aba que perdeu redesenha com o valor que ficou", [sa.e.vtt.tokens.a.x, sa.e.vtt.tokens.a.y], [2, 2]);
  // Sem o evento, a outra aba só relê no próximo render (o armazém é a verdade): nada some.
  sa.e.acoes.vtt(colocar("c", 3, 3));
  t("duas abas: uma terceira ação não perde as anteriores", Object.keys(lido(arm).tokens).sort(), ["a", "b", "c"]);
}

/* ============================================================ */
/* Dois aparelhos na nuvem pessoal                               */
/* ============================================================ */
{
  // Tokens diferentes nos dois aparelhos: o servidor devolve Conflito, o aparelho funde e os dois ficam.
  const { nuvem, A, B } = await baseComum();
  t("dois aparelhos: a base comum chegou aos dois", [visiveis(A), visiveis(B)], [{ a: [10, 10, 1], b: [20, 20, 1] }, { a: [10, 10, 1], b: [20, 20, 1] }]);
  mexer(A, colocar("a", 11, 11));
  mexer(B, colocar("b", 22, 22));
  await sincronizar(B, nuvem);
  const r = await sincronizar(A, nuvem);
  t("dois aparelhos: base velha volta Conflito, o aparelho funde por token e grava de novo", [nuvem.versao(KEY), r.recusadas ?? 0], [3, 0]);
  t("dois aparelhos: os dois movimentos ficam", visiveis(A), { a: [11, 11, 2], b: [22, 22, 2] });
  await sincronizar(B, nuvem);
  t("dois aparelhos: e o outro aparelho converge para o mesmo texto", [B.arm.getItem(KEY) === A.arm.getItem(KEY), A.arm.getItem(KEY) === nuvem.valor(KEY)], [true, true]);

  // No mesmo token a versão decide, e o empate fica com a remota.
  const c2 = await baseComum();
  mexer(c2.A, colocar("a", 31, 31));
  mexer(c2.B, colocar("a", 32, 32));
  await sincronizar(c2.B, c2.nuvem);
  await sincronizar(c2.A, c2.nuvem);
  t("dois aparelhos: empate de versão fica com a remota (quem subiu primeiro)", visiveis(c2.A).a, [32, 32, 2]);
  const c3 = await baseComum();
  mexer(c3.A, colocar("a", 41, 41));
  mexer(c3.A, colocar("a", 42, 42));
  mexer(c3.B, colocar("a", 43, 43));
  await sincronizar(c3.B, c3.nuvem);
  await sincronizar(c3.A, c3.nuvem);
  t("dois aparelhos: versão maior vence mesmo vinda de quem sobe depois", visiveis(c3.A).a, [42, 42, 3]);
  const c4 = await baseComum();
  mexer(c4.A, colocar("a", 51, 51));
  mexer(c4.A, colocar("a", 52, 52));
  mexer(c4.B, colocar("a", 53, 53));
  await sincronizar(c4.A, c4.nuvem);
  await sincronizar(c4.B, c4.nuvem);
  t("dois aparelhos: versão maior vence quando já está na nuvem", visiveis(c4.B).a, [52, 52, 3]);
}
{
  // A lista de Encontros e a chave do VTT podem divergir, e o órfão e a bandeja deixam isso seguro.
  const { nuvem, A, B } = await baseComum();
  mexer(A, colocar("c", 3, 3));
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  // O aparelho B removeu o combatente `c` da lista antes de receber o token dele.
  const listaDeB = ["a", "b"];
  const leitura = C.tokensDoEncontro(lerVttDoEncontro(ID, B.arm).chave, listaDeB);
  t("lista e chave divergem: o token do combatente que a lista não tem é ignorado", [Object.keys(leitura.tokens).sort(), leitura.bandeja], [["a", "b"], []]);
  // E o contrário: o combatente novo da lista, sem token na chave, vai para a bandeja.
  const leitura2 = C.tokensDoEncontro(lerVttDoEncontro(ID, B.arm).chave, ["a", "b", "c", "d"]);
  t("lista e chave divergem: o combatente sem token vai para a bandeja", leitura2.bandeja, ["d"]);
}
{
  // REMOÇÃO VERSIONADA DA C-01 EM DOIS APARELHOS. Um remove o token, o outro conserva a cópia, depois os dois sincronizam.
  // Há duas ordens e as duas precisam deixar o token fora. A cópia que o outro aparelho conserva é a da versão 1, e a
  // remoção do primeiro nasce na versão 2.

  // Ordem 1: quem removeu sobe primeiro.
  {
    const { nuvem, A, B } = await baseComum();
    mexer(A, tirar("a"));
    t("remoção: o aparelho que tirou grava a remoção versionada", [nomes(A), lido(A.arm).removidos?.a?.versao], [["b"], 2]);
    mexer(B, colocar("b", 22, 22)); // B conserva a cópia de `a` e mexe em outra coisa
    t("remoção: o outro aparelho ainda conserva a cópia", nomes(B), ["a", "b"]);
    await sincronizar(A, nuvem);
    await sincronizar(B, nuvem);
    await sincronizar(A, nuvem);
    t("remoção, quem tirou sobe primeiro: a cópia antiga não restaura o token nos dois aparelhos", [nomes(A), nomes(B)], [["b"], ["b"]]);
    t("remoção, quem tirou sobe primeiro: o movimento do outro token também ficou", [visiveis(A).b, visiveis(B).b], [[22, 22, 2], [22, 22, 2]]);
    t("remoção, quem tirou sobe primeiro: a nuvem e os dois aparelhos têm o mesmo texto", [A.arm.getItem(KEY) === nuvem.valor(KEY), B.arm.getItem(KEY) === nuvem.valor(KEY)], [true, true]);
  }
  // Ordem 2: quem conserva a cópia sobe primeiro, e quem removeu chega com base velha e recebe o Conflito.
  {
    const { nuvem, A, B } = await baseComum();
    mexer(A, tirar("a"));
    mexer(B, colocar("b", 22, 22));
    await sincronizar(B, nuvem);
    await sincronizar(A, nuvem);
    await sincronizar(B, nuvem);
    t("remoção, quem conserva a cópia sobe primeiro: a cópia antiga não restaura o token nos dois aparelhos",
      [nomes(A), nomes(B)], [["b"], ["b"]]);
    t("remoção, quem conserva a cópia sobe primeiro: a nuvem guarda a versão da remoção",
      JSON.parse(nuvem.valor(KEY)).removidos?.a?.versao, 2);
  }
  // O que a fusão faz hoje com a remoção, direto na função (a prova mais curta do mesmo defeito).
  {
    const dela = JSON.stringify({ versao: 1, encontroId: ID, tokens: { b: tok(2, 2, { versao: 1 }) }, removidos: { a: { versao: 2, em: 5 } } });
    const dele = JSON.stringify({ versao: 1, encontroId: ID, tokens: { a: tok(1, 1, { versao: 1 }), b: tok(2, 2, { versao: 1 }) } });
    const fundida = JSON.parse(N._fundirChaveVtt(dela, dele));
    const lida = U.interpretarVtt(JSON.stringify(fundida), ID).chave;
    t("fundirChaveVtt(local com a remoção, remota com a cópia antiga) deixa o token fora",
      [Object.keys(fundida.tokens), Object.keys(lida.tokens)], [["b"], ["b"]]);
    const inverso = JSON.parse(N._fundirChaveVtt(dele, dela));
    t("fundir com a remoção do lado remoto: o token fica fora (o resto vem da nuvem)", Object.keys(U.interpretarVtt(JSON.stringify(inverso), ID).chave.tokens), ["b"]);
  }
  // Recolocação deliberada com versão posterior: restaura o token e apaga a remoção, nas duas ordens.
  for (const ordem of ["quem recolocou sobe primeiro", "quem não recolocou sobe primeiro"]) {
    const { nuvem, A, B } = await baseComum();
    mexer(A, tirar("a"));
    await sincronizar(A, nuvem);
    await sincronizar(B, nuvem);
    t(`recolocação (${ordem}): o outro aparelho recebeu a remoção`, nomes(B), ["b"]);
    mexer(B, colocar("a", 77, 77)); // recolocação deliberada: nasce depois da remoção
    t(`recolocação (${ordem}): nasce na versão seguinte à da remoção e apaga a remoção`, [visiveis(B).a, lido(B.arm).removidos], [[77, 77, 3], undefined]);
    mexer(A, colocar("b", 23, 23)); // A não viu a recolocação
    if (ordem === "quem recolocou sobe primeiro") { await sincronizar(B, nuvem); await sincronizar(A, nuvem); } else { await sincronizar(A, nuvem); await sincronizar(B, nuvem); }
    await sincronizar(A, nuvem);
    await sincronizar(B, nuvem);
    t(`recolocação (${ordem}): o token volta nos dois aparelhos, na posição nova`, [visiveis(A).a, visiveis(B).a], [[77, 77, 3], [77, 77, 3]]);
    t(`recolocação (${ordem}): a remoção antiga some da nuvem e dos dois aparelhos`,
      [lido(A.arm).removidos, lido(B.arm).removidos, JSON.parse(nuvem.valor(KEY)).removidos], [undefined, undefined, undefined]);
    t(`recolocação (${ordem}): e o outro movimento também`, [visiveis(A).b?.slice(0, 2), visiveis(B).b?.slice(0, 2)], [[23, 23], [23, 23]]);
  }
  // A recolocação com versão igual ou anterior à remoção NÃO restaura (é cópia, não decisão).
  {
    const comRemocao = JSON.stringify({ versao: 1, encontroId: ID, tokens: { a: tok(1, 1, { versao: 2 }) }, removidos: { a: { versao: 2, em: 5 } } });
    t("recolocação: cópia de versão igual à remoção não restaura", Object.keys(U.interpretarVtt(comRemocao, ID).chave.tokens), []);
    const posterior = JSON.stringify({ versao: 1, encontroId: ID, tokens: { a: tok(1, 1, { versao: 3 }) }, removidos: { a: { versao: 2, em: 5 } } });
    t("recolocação: versão posterior restaura", Object.keys(U.interpretarVtt(posterior, ID).chave.tokens), ["a"]);
  }
}
{
  // A cena: base velha vira Cópia de Conflito, com o aviso Mudou em Outro Aparelho.
  const nuvem = criarNuvem();
  const A = aparelho("A");
  const B = aparelho("B");
  const CENA = CCENA.chaveDaCena("arena");
  const cena = (nome) => JSON.stringify({ id: "arena", nome, criadoEm: 1, atualizadoEm: 1 });
  A.arm.setItem(CENA, cena("Arena"));
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  A.arm.setItem(CENA, cena("Arena do A"));
  B.arm.setItem(CENA, cena("Arena do B"));
  await sincronizar(B, nuvem);
  const r = await sincronizar(A, nuvem);
  const copiaId = `afty_cena_v1:arena-conflito-sx-A`;
  t("cena em dois aparelhos: o aparelho atrasado recebe a cena da nuvem", A.arm.getItem(CENA), cena("Arena do B"));
  t("cena em dois aparelhos: a edição dele vira Cópia de Conflito com id novo", JSON.parse(A.arm.getItem(copiaId) ?? "null")?.nome, "Arena do A (Cópia de Conflito)");
  t("cena em dois aparelhos: aviso Mudou em Outro Aparelho", r.avisos.map((a) => a.texto), ["Mudou em Outro Aparelho"]);
  t("cena em dois aparelhos: a cópia também sobe, e nada se perde", [nuvem.valor(copiaId) === A.arm.getItem(copiaId), JSON.parse(nuvem.valor(CENA)).nome], [true, "Arena do B"]);
}

/* ============================================================ */
/* Perto do teto                                                 */
/* ============================================================ */
{
  const { nuvem, A, B } = await baseComum();
  const texto = A.arm.getItem(KEY);
  const comExtra = (n) => (k) => ({ ...k, recheio: "x".repeat(n) });
  const medida = aplicarNoVtt(texto, comExtra(0), { encontroId: ID, idsDosCombatentes: IDS, agora }).texto.length;
  const n = C.TETO_CHAVE_VTT - medida;
  const noTeto = mexer(A, comExtra(n));
  t("teto da chave: 200.000 caracteres grava", [noTeto.ok, A.arm.getItem(KEY).length], [true, C.TETO_CHAVE_VTT]);
  await sincronizar(A, nuvem);
  t("teto da chave: sobe pela RPC inteira, com folga do LIMITE_LINHA", [nuvem.valor(KEY).length, nuvem.valor(KEY).length < LIMITE_LINHA], [C.TETO_CHAVE_VTT, true]);
  await sincronizar(B, nuvem);
  t("teto da chave: a volta traz o mesmo texto ao outro aparelho", [B.arm.getItem(KEY) === nuvem.valor(KEY), lerVttDoEncontro(ID, B.arm).chave.recheio.length], [true, n]);
  const antes = A.arm.getItem(KEY);
  const chamadasAntes = nuvem.escritas();
  const acima = mexer(A, comExtra(n + 1));
  t("teto da chave: 200.001 recusa com Mapa no Limite e o número medido", [acima.ok, acima.erro, acima.caracteres], [false, AV.LIMITE, C.TETO_CHAVE_VTT + 1]);
  await sincronizar(A, nuvem);
  t("teto da chave: a recusa não grava, não corta e não sobe nada", [A.arm.getItem(KEY) === antes, nuvem.escritas() - chamadasAntes], [true, 0]);
  t("teto da chave: o aparelho de 200.000 ainda move um token que cabe", mexer(A, (k) => ({ ...k, recheio: "x".repeat(n - 100), tokens: { ...k.tokens, a: tok(9, 9) } })).ok, true);
}
{
  // A cena nas pontas, pela loja de cenas, subindo e voltando pela nuvem.
  const A = aparelho("A");
  const B = aparelho("B");
  const nuvem = criarNuvem();
  const deposito = criarDepositoDeMidia({ adaptador: adaptadorEmMemoria(), referencias: () => new Set() });
  let seq = 0;
  const loja = LCENA.criarLojaDeCenas({
    armazem: A.arm, deposito: () => deposito, estadoDoArmazem: () => undefined, ponte: () => globalThis.__fmNuvemVtt,
    agora: () => 1_800_000_000_000, gerarId: () => `cena-m${++seq}`, esperar: () => null, cancelar: () => {},
  });
  const molde = (id, extra = {}) => ({ id, nome: `Cena ${id}`, criadoEm: 1_800_000_000_000, atualizadoEm: 1_800_000_000_000, grade: { celulaPx: 70 }, ...extra });
  const tamanhoDoMolde = (n) => JSON.stringify(CCENA.normalizarCena(molde("grande", { nome: "x".repeat(n) }))).length;
  const base = tamanhoDoMolde(0);
  const com = (alvo) => molde("grande", { nome: "x".repeat(alvo - base) });
  await loja.criar({ nome: "pequena" });
  const r0 = await loja.gravarCena(com(999_999));
  t("teto da cena: 999.999 sem aviso", [r0.ok, r0.estado], [true, "ok"]);
  const r1 = await loja.gravarCena(com(1_000_000));
  t("teto da cena: 1.000.000 com Cena Perto do Limite", [r1.ok, r1.estado, r1.aviso], [true, "perto", "Cena Perto do Limite"]);
  const r2 = await loja.gravarCena(com(1_200_000));
  const chave = CCENA.chaveDaCena("grande");
  t("teto da cena: 1.200.000 ainda grava, com o aviso", [r2.ok, r2.caracteres, A.arm.getItem(chave).length], [true, 1_200_000, 1_200_000]);
  await sincronizar(A, nuvem);
  t("teto da cena: sobe inteira pela RPC, abaixo do LIMITE_LINHA", [nuvem.valor(chave)?.length, (nuvem.valor(chave)?.length ?? 0) < LIMITE_LINHA], [1_200_000, true]);
  await sincronizar(B, nuvem);
  t("teto da cena: volta inteira para o outro aparelho", B.arm.getItem(chave) === A.arm.getItem(chave), true);
  const antes = A.arm.getItem(chave);
  const chamadas = nuvem.escritas();
  const r3 = await loja.gravarCena(com(1_200_001));
  t("teto da cena: 1.200.001 recusa com Cena no Limite", [r3.ok, r3.erro, r3.caracteres], [false, "Cena no Limite", 1_200_001]);
  await sincronizar(A, nuvem);
  t("teto da cena: a recusa não corta, não grava e não sobe", [A.arm.getItem(chave) === antes, nuvem.escritas() - chamadas], [true, 0]);
  const todas = [...nuvem.chaves.values()].map((l) => l.valor.length);
  t("teto: nenhuma linha chega ao LIMITE_LINHA", todas.every((n) => n < LIMITE_LINHA), true);
}

/* ============================================================ */
/* Reversão do front-end na Vercel                               */
/* ============================================================ */
{
  const agoraIso = "2026-12-15T10:00:00Z";
  const chaveCena = CCENA.chaveDaCena("arena");
  // O que um build ANTERIOR ao piso enxerga: nenhuma chave do VTT no aparelho (o armazém dele não as guarda do jeito certo).
  // O retrato da nuvem pessoal ainda tem as duas famílias de uma sincronia anterior.
  const local = { afty_encontros_site_v1: "[]", fm_creatures_afty_v1: "[]" };
  const retrato = { usuario: "u1", fichas: {}, chaves: { [KEY]: "h1:1", [chaveCena]: "h2:2", afty_encontros_site_v1: "hh:1" } };
  const p = N._planejarEnvioGenerico(local, retrato, "u1", agoraIso);
  t("reversão: o local sem as chaves do VTT não apaga nenhuma na nuvem", p.apagarChaves.filter(ehDoVtt), []);
  t("reversão: e não sobe nenhuma pelo caminho genérico", p.subirChaves.map((l) => l.chave).filter(ehDoVtt), []);
  t("reversão: o retrato esquece as famílias do VTT (elas têm retrato próprio)", Object.keys(p.novo.chaves).filter(ehDoVtt), []);
  const comLocal = N._planejarEnvioGenerico({ ...local, [KEY]: "{}", [chaveCena]: "{}" }, retrato, "u1", agoraIso);
  t("reversão: com as chaves presentes o genérico também não as sobe", comLocal.subirChaves.map((l) => l.chave).filter(ehDoVtt), []);
  const ausente = N._planejarEnvioGenerico({}, retrato, "u1", agoraIso);
  t("reversão: aparelho sem nenhuma chave (build antigo recém-aberto) não apaga as do VTT", ausente.apagarChaves.filter(ehDoVtt), []);
  const lido2 = N._mesclarGenerico({}, [], [{ chave: KEY, valor: "{}", atualizado_em: agoraIso }, { chave: chaveCena, valor: "{}", atualizado_em: agoraIso }], null);
  t("reversão: a leitura genérica não grava as chaves do VTT no aparelho", Object.keys(lido2.gravar).filter(ehDoVtt), []);
  // Os dois pisos, pelo texto: o prefixo pesado do armazém e a guarda do servidor.
  const armazemFonte = lerFonte("../src/armazem/armazem.js");
  t("piso de reversão (T-62): os dois prefixos estão em PREFIXOS_PESADOS", ["afty_vtt_v1:", "afty_cena_v1:"].map((x) => armazemFonte.includes(`"${x}"`)), [true, true]);
  t("piso de reversão: os prefixos do contrato são os mesmos do armazém e da nuvem", [C.PREFIXO_CHAVE_VTT, CCENA.PREFIXO_CENA], ["afty_vtt_v1:", "afty_cena_v1:"]);
  const sql = lerFonte("../supabase/migrations/20261208190132_guarda_chaves_vtt.sql");
  t("guarda do servidor: as duas políticas restritivas e o gatilho estão na migração",
    ["vtt fora da leitura generica", "vtt fora do apagamento generico", "chaves_guarda_vtt"].map((x) => sql.includes(x)), [true, true, true]);
  // O build do piso T-62 (conhece o prefixo e o sincronizaria pelo caminho genérico) é barrado pelo gatilho: o texto dele.
  t("guarda do servidor: a gravação genérica é descartada sem erro", /guarda_chaves_vtt\(\)[\s\S]*return null/.test(sql), true);
}

/* ============================================================ */
/* Finalizado da Sala                                            */
/* ============================================================ */
{
  const A = aparelho("A");
  const sala = "00000000-0000-4000-8000-0000000000aa";
  const e0 = M.normalizarEncontro({
    ...M.criarEncontro({ nome: "Mesa", grupo: "site", id: ID }),
    sala: { id: sala, codigo: "ABCD", modelo: 2 },
    combatentes: [
      { id: "m1", tipo: "marcador", nome: "Guarda", iniciativa: { rolagem: 10, mod: 0, total: 10 } },
      { id: "m2", tipo: "marcador", nome: "Arqueiro", iniciativa: { rolagem: 5, mod: 0, total: 5 } },
    ],
  });
  const doc = { ...SL.documentoDoEncontro({ ...e0, status: "ativo", rodada: 2, ativoId: "m1" }), status: "finalizado", ativoId: null };
  // O aparelho do criador tinha posições velhas, e o servidor traz as finais.
  mexer(A, juntar(colocar("m1", 1, 1), colocar("m2", 2, 2)), ["m1", "m2"]);
  const finais = { versao: 1, movimento: { modo: "livre", excecoes: { m1: "naVez" } }, tokens: { m1: tok(50, 60, { versao: 7 }), m2: tok(70, 80, { versao: 4 }) } };
  const rede = {
    recuperarEncontro: async () => ({ documento: doc, versao: 9, fechadaEm: "2026-12-14T00:00:00Z", fichas: [], chaveVtt: finais }),
    segredoDaSala: async () => "seg",
  };
  const itens = [{ ...e0 }];
  const lista = {
    grupo: "site", encontros: itens,
    atualizar: (id, fn) => { const i = itens.findIndex((x) => x.id === id); itens[i] = fn(itens[i]); },
    importar: (e) => itens.unshift(e),
  };
  const retrato = { eu: { conta: "m" }, sala: { codigo: "ABCD", fechada_em: "2026-12-14T00:00:00Z" }, membros: {}, operacoes: {}, publicas: {} };
  const guardado = globalThis.localStorage;
  globalThis.localStorage = A.arm; // `marcarRecebida` grava no localStorage de agora
  let r;
  try { r = await SE.finalizarDoCriador({ salaId: sala, lista, retrato, rede, armazem: A.arm }); } finally { globalThis.localStorage = guardado; }
  const fim = itens.find((x) => x.id === ID);
  t("Finalizado: o Encontro fica Finalizado na lista do criador", [fim?.status, fim?.ativoId], ["finalizado", null]);
  const chaveFinal = lido(A.arm);
  t("Finalizado: a chave do VTT recebe as posições finais do servidor", [r.vtt.ok, chaveFinal.tokens.m1.x, chaveFinal.tokens.m1.y, chaveFinal.tokens.m2.x], [true, 50, 60, 70]);
  t("Finalizado: e a configuração de movimento da Sala", [chaveFinal.movimento.modo, chaveFinal.movimento.excecoes], ["livre", { m1: "naVez" }]);
  t("Finalizado: o token de cada combatente da lista continua visível na leitura", Object.keys(C.tokensDoEncontro(chaveFinal, fim.combatentes.map((c) => c.id)).tokens).sort(), ["m1", "m2"]);
  // E a chave segue pela nuvem pessoal para o outro aparelho do criador.
  const nuvem = criarNuvem();
  const B = aparelho("B");
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  t("Finalizado: o outro aparelho do criador recebe as posições finais pela nuvem", [lido(B.arm).tokens.m1.x, lido(B.arm).tokens.m2.y], [50, 80]);
  // No grupo sem o mapa, e sem `dev_vtt`, a chave não é gravada.
  const C2 = new Armazem({});
  const guardado2 = globalThis.localStorage;
  globalThis.localStorage = C2;
  let semDev;
  try { semDev = await SE.finalizarDoCriador({ salaId: sala, lista: { ...lista, grupo: "eradeouro", encontros: [{ ...e0 }], atualizar: () => {}, importar: () => {} }, retrato, rede, armazem: C2 }); } finally { globalThis.localStorage = guardado2; }
  t("Finalizado: no grupo sem mapa não grava a chave", [semDev.vtt.ok, C2.getItem(KEY)], [false, null]);
}

/* ============================================================ */
/* Cache da Sala e vtt_mapa desligado                            */
/* ============================================================ */
{
  const sql = lerFonte("../supabase/salas.sql");
  t("cache da Sala: a chave do cache não é do VTT e não passa pelo caminho dele", [N.ehChaveVtt("sala_cache_v1:x"), N.ehChaveVtt(KEY), N.ehChaveVtt(CCENA.chaveDaCena("c"))], [false, true, true]);
  // T-32 (2026-12-22): o cliente do mapa da Sala existe. A prova inteira está em t-sala-vtt.mjs e supabase/prova-mapa-pglite.mjs.
  const VS = await import("../src/nuvem/sala-vtt.js");
  const vistaCom = async ({ epoca, codigo, armazem }) => {
    const linhas = {
      salas: [{ id: "s", epoca_todos: 0 }], sala_vista_tokens: [{ combatente: "lia", cena_id: "c", piso: "p", x: 1, y: 2, versao: 3, nome: "Lia" }],
      sala_vista_area: [], sala_acesso_blocos: [], sala_pedidos_movimento: [],
    };
    const lidas = [];
    const v = VS.criarVistaDaSala({
      salaId: "s", conta: "eu", papel: "jogador", epocaVista: () => epoca.valor, armazem, midia: { ligada: () => false },
      relogio: { agora: () => 0, depois: () => () => {}, aCada: () => () => {} },
      transporte: {
        rpc: async () => { throw Object.assign(new Error(codigo.valor), { codigo: codigo.valor }); },
        ler: async (tabela, _c, { igual }) => { lidas.push([tabela, igual.conta ?? igual.autor ?? null]); return linhas[tabela]; },
        ouvirTabelas: async () => () => {}, ouvirEventos: async () => () => {},
      },
    });
    await v.pronto;
    return { v, lidas };
  };
  const epoca = { valor: 1 };
  const codigo = { valor: "Operação Inválida" };
  const armazem = new Armazem({});
  const { v, lidas } = await vistaCom({ epoca, codigo, armazem });
  t("cache da Sala: a vista guardada é só a da própria conta", [JSON.parse(armazem.getItem(VS.CHAVE_DA_VISTA("s"))).conta, lidas.filter(([tab]) => tab !== "salas").every(([, conta]) => conta === "eu")], ["eu", true]);
  epoca.valor = 2;
  v.conferirEpoca();
  t("cache da Sala: perder o acesso (época nova) limpa a vista da tela e do aparelho", [v.ler().tokens, armazem.getItem(VS.CHAVE_DA_VISTA("s"))], [[], null]);
  v.desligar();
  t("vtt_mapa desligado: a RPC do mapa recusa com Mapa Desligado e só quando pede o mapa", /if p_mapa and not coalesce\(\(select t\.vtt_mapa from sala_interno\.tetos t where t\.id\), false\) then\s+raise exception 'Mapa Desligado'/.test(sql), true);
  t("vtt_mapa desligado: o interruptor nasce desligado", /add column if not exists vtt_mapa boolean not null default false/.test(sql), true);
  // T-56 (Onda 7, 2026-12-21): o banco de verdade está em supabase/prova-lance-pglite.mjs, seções 2 a 4b (o lance com o
  // interruptor desligado, a RPC do mapa com Mapa Desligado, a concessão de bloco recusada ao jogador e lida pelo Mestre).
  const corpo = (nome) => { const i = sql.lastIndexOf(`function ${nome}(`); return i < 0 ? "" : sql.slice(i, sql.indexOf("end $$;", i)); };
  t("vtt_mapa desligado: a vista para (gravar_vistas pede o mapa)", /abrir_vtt\(p_sala, true\)/.test(corpo("public.gravar_vistas")), true);
  t("vtt_mapa desligado: o lance continua (gravar_encontro não pede o mapa)", /abrir_vtt\(p_sala, false\)/.test(corpo("public.gravar_encontro")), true);
  t("vtt_mapa desligado: a política dos blocos recusa quem não é Mestre, com a concessão já gravada",
    /if sala_interno\.mestre\(v_sala\) then return true; end if;[\s\S]*if not coalesce\(\(select t\.vtt_mapa from sala_interno\.tetos t where t\.id\), false\) then return false; end if;[\s\S]*tem_bloco/
      .test(corpo("sala_interno.pode_ler_midia")), true);
  const lance = lerFonte("../src/nuvem/sala-lance.js");
  t("vtt_mapa desligado: o cliente do lance não depende do interruptor nem do dev_vtt", [/vtt_mapa|vttLigado|dev_vtt/.test(lance.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""))], [false]);
  codigo.valor = "Mapa Desligado";
  const semMapa = await vistaCom({ epoca, codigo, armazem: new Armazem({}) });
  t("vtt_mapa desligado com Sala aberta: o jogador cai na Visão Compacta, sem ler vista nenhuma", [semMapa.v.ler().ligado, semMapa.lidas], [false, []]);
  semMapa.v.desligar();
}

/* ============================================================ */
/* Aba de build anterior, apagamento e aparelho atrasado         */
/* ============================================================ */
{
  // O aparelho atrasado: ficou fora enquanto o outro apagava. Chave do VTT e cena, com e sem edição local.
  const nuvem = criarNuvem();
  const A = aparelho("A");
  const B = aparelho("B");
  const CENA = CCENA.chaveDaCena("arena");
  const cena = (nome) => JSON.stringify({ id: "arena", nome, criadoEm: 1, atualizadoEm: 1 });
  A.arm.setItem(CENA, cena("Arena"));
  mexer(A, colocar("a", 1, 1));
  await sincronizar(A, nuvem);
  await sincronizar(B, nuvem);
  apagarPelaPonte(A, KEY);
  apagarPelaPonte(A, CENA);
  await sincronizar(A, nuvem);
  t("aparelho atrasado: a nuvem tem as duas lápides", [nuvem.valor(KEY), nuvem.valor(CENA), nuvem.lapides.size], [null, null, 2]);
  // B volta com a cópia velha da chave e da cena, as duas editadas, e tenta gravar ANTES de ler.
  B.arm.setItem(CENA, cena("Arena editada no B"));
  mexer(B, colocar("b", 5, 5));
  const e = await N._enviarVtt(nuvem.rpc, soVtt(B), estadoDe(B), { sufixo: () => "sx-B" });
  aplicarEscritas(B, e.escritas);
  t("aparelho atrasado: a gravação dele volta Apagada em Outro Aparelho, com aviso", e.avisos.map((a) => [a.texto, a.chave]).sort(), [["Apagada em Outro Aparelho", CENA], ["Apagada em Outro Aparelho", KEY]]);
  t("aparelho atrasado: a chave do VTT sai do aparelho dele", B.arm.getItem(KEY), null);
  const copiaId = "afty_cena_v1:arena-conflito-sx-B";
  t("aparelho atrasado: a cena editada vira Cópia de Conflito e sobe como cena nova", [JSON.parse(B.arm.getItem(copiaId))?.nome, nuvem.valor(copiaId) !== null], ["Arena editada no B (Cópia de Conflito)", true]);
  t("aparelho atrasado: a cena apagada não volta", [B.arm.getItem(CENA), nuvem.valor(CENA)], [null, null]);
  t("aparelho atrasado: a chave apagada não volta", nuvem.valor(KEY), null);

  // Pela leitura da conexão (sem tentar gravar): a lápide tira a cópia parada sem aviso e avisa quando a cópia foi mexida.
  const n2 = criarNuvem();
  const P = aparelho("P");
  const Q = aparelho("Q");
  mexer(P, colocar("a", 1, 1));
  P.arm.setItem(CENA, cena("Arena"));
  await sincronizar(P, n2);
  await sincronizar(Q, n2);
  apagarPelaPonte(P, KEY);
  apagarPelaPonte(P, CENA);
  await sincronizar(P, n2);
  mexer(Q, colocar("b", 6, 6));
  const lq = await N._lerVtt(n2.rpc, soVtt(Q), estadoDe(Q), { sufixo: () => "sx-Q" });
  t("lápide na leitura: a chave mexida no aparelho atrasado some com o aviso e a cena parada some calada", [lq.avisos.map((a) => [a.texto, a.chave]), lq.escritas.filter((x) => x.chave === CENA).map((x) => x.depois)], [[["Apagada em Outro Aparelho", KEY]], [null]]);
  t("lápide na leitura: a escrita de apagar vale só se a chave ainda for a mesma", lq.escritas.filter((x) => x.chave === KEY).map((x) => x.depois), [null]);
  // Recriar de propósito depois da lápide: a base é a versão da lápide mais um.
  const recriar = await n2.rpc("gravar_chave_vtt", { p_chave: KEY, p_valor: "{}", p_versao_base: 2 });
  t("recriar depois da lápide, lendo a lápide, grava com a versão dela mais um", [recriar.estado, recriar.versao], ["gravada", 3]);
  const cega = await criarNuvem().rpc("gravar_chave_vtt", { p_chave: KEY, p_valor: "{}", p_versao_base: 5 });
  t("a nuvem de mentira confere a regra da base (sem linha e base diferente de zero é Conflito)", cega.estado, "conflito");
}

/* ============================================================ */
/* Entrada e saída da build (o que não grava a chave do VTT)     */
/* ============================================================ */
{
  const fonte = lerFonte("../src/systems/afty/encontros/usar-encontro.js");
  t("nenhum travessão no gancho e neste assert", [fonte, readFileSync(new URL(import.meta.url), "utf8")].some((s) => s.includes(String.fromCharCode(0x2014))), false);
}

/* ============================================================ */
/* O RESULTADO                                                   */
/* ============================================================ */
if (aguarda.length) {
  console.log(`\nAGUARDAM OUTRA TAREFA (${aguarda.length}), fora da contagem de falhas:`);
  for (const a of aguarda) {
    console.log(`  [${a.dono}] ${a.nome}`);
    console.log(`      precisa: ${a.precisa}`);
    if (a.esperado !== "-") console.log(`      hoje: ${a.real}   esperado: ${a.esperado}`);
  }
  console.log("");
}
if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

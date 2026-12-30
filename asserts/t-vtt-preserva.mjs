/* VTT dos Encontros, T-04 (2026-12-09): a chave do VTT ligada ao gancho do Encontro, e nenhum caminho de escrita a perde.
   Contrato C-01 do plano PLANO-VTT-GRIMORIO-v1.2 (seções 4.2, 4.4 e 4.6), com a C-22 (a guarda da nuvem) do lado de quem
   usa. O que se prende aqui:
   1. O passo puro (`aplicarNoVtt`): versão de token, remoção versionada (a decisão aprovada da C-01), órfão, recolocação,
      campo desconhecido, `__proto__`, versão futura, texto ilegível e o teto exato de 200.000 caracteres.
   2. O gancho de verdade (`useEncontro` com `useListaDeEncontros`), rodado sobre um `react` de mentira e um armazém de
      mentira: as ações comuns do Encontro e cada caso do redutor preservam a chave, Duplicar preserva a
      toca, a lista não cresce, duas abas mexendo em tokens diferentes ficam as duas, e o aviso da mesma aba redesenha.
   3. Os outros caminhos de escrita, nas funções reais: migração do site, Finalizado e importação da Sala.
   4. O build sem VTT (sem `dev_vtt`, e a Sala sem `fonteVtt`): nada lê, grava ou apaga a chave.
   5. A nuvem pessoal: a sincronia genérica nunca sobe nem apaga a chave, e o caminho do VTT a leva por `gravar_chave_vtt`. */
import { register } from "node:module";

/* O `react` de mentira entra pelo mesmo gancho de resolução que completa o `.js`. Ele só repassa para
   `globalThis.__reactFalso`, montado abaixo ANTES de qualquer import que chegue ao React. */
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
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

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
    if (!s || s.assinar !== assinar) { s?.sair?.(); s = c.slots[i] = { assinar, sair: assinar(() => { c.sujo = true; }) }; }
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
  const c = { slots: [], i: 0, efeitos: [], sujo: false, saida: null };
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

/* ---------- a janela e o armazém de mentira ---------- */
globalThis.window = new EventTarget();
setMaxListeners(100, globalThis.window); // cada gancho montado no teste ouve o storage
class Armazem {
  constructor(inicial = {}) { this.dados = new Map(Object.entries(inicial)); this.escritas = []; }
  getItem(k) { return this.dados.has(k) ? this.dados.get(k) : null; }
  setItem(k, v) { this.escritas.push(["set", k]); this.dados.set(k, String(v)); }
  removeItem(k) { this.escritas.push(["remove", k]); this.dados.delete(k); }
  key(i) { return [...this.dados.keys()][i] ?? null; }
  get length() { return this.dados.size; }
}
const eventoStorage = (key, storageArea) => Object.assign(new Event("storage"), { key, storageArea });
globalThis.localStorage = new Armazem();

/* ---------- os módulos ---------- */
const SRC = new URL("../src/", import.meta.url).href;
const ENC = SRC + "systems/afty/encontros/";
await import(SRC + "systems/afty/afty-derive.js");
const M = await import(ENC + "modelo.js");
const U = await import(ENC + "usar-encontro.js");
const { default: useListaDeEncontros } = await import(ENC + "usar-lista-encontros.js");
const { CHAVE_LISTA, gravarLista } = await import(ENC + "listas.js");
const { executarMigracaoDoSite } = await import(ENC + "migracao.js");
const C = await import(ENC + "vtt/contrato-chave.js");
const SF = await import(SRC + "nuvem/sala-fechamento.js");
const N = await import(SRC + "nuvem/nuvem-sync.js");
const { default: useEncontro, aplicarNoVtt, interpretarVtt, gravarVttDoEncontro, apagarVttDoEncontro, lerVttDoEncontro,
  normalizarRemovidos, AVISOS_VTT_DO_ENCONTRO: AV, REMOVIDOS_MAX } = U;

const ID = "enc_t04";
const KEY = C.chaveDoVtt(ID);
const LISTA = CHAVE_LISTA.site;
const tok = (x, y, extra = {}) => ({ cenaId: "cena_1", piso: null, x, y, ...extra });
const colocar = (id, x = 10, y = 20, extra = {}) => (k) => ({ ...k, tokens: { ...k.tokens, [id]: tok(x, y, extra) } });
const tirar = (id) => (k) => { const { [id]: _fora, ...resto } = k.tokens; return { ...k, tokens: resto }; };
const lido = (arm) => JSON.parse(arm.getItem(KEY));
const agora = () => 1_000;

/* ============================================================ */
/* 1. O PASSO PURO                                               */
/* ============================================================ */
{
  const ids = ["a", "b"];
  let r = aplicarNoVtt(null, colocar("a"), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("sem chave: o primeiro passo cria a chave da C-01", [r.ok, r.mudou, r.chave.versao, r.chave.encontroId, r.chave.tokens.a.versao], [true, true, 1, ID, 1]);
  t("a chave nova já está normalizada (normalizar de novo dá o mesmo)", JSON.stringify(C.normalizarChaveVtt(JSON.parse(r.texto))), r.texto);
  let tx = r.texto;
  r = aplicarNoVtt(tx, (k) => k, { encontroId: ID, idsDosCombatentes: ids, agora });
  t("devolver a mesma chave não grava", [r.ok, r.mudou], [true, false]);
  r = aplicarNoVtt(tx, () => undefined, { encontroId: ID, idsDosCombatentes: ids, agora });
  t("devolver nada não grava", [r.ok, r.mudou], [true, false]);
  r = aplicarNoVtt(tx, colocar("a", 30, 20), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("o token que muda sobe uma versão", r.chave.tokens.a.versao, 2);
  tx = r.texto;
  r = aplicarNoVtt(tx, colocar("b"), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("o token que não muda fica com a versão dele", [r.chave.tokens.a.versao, r.chave.tokens.b.versao], [2, 1]);
  tx = r.texto;
  r = aplicarNoVtt(tx, (k) => ({ ...k, tokens: { ...k.tokens, a: { ...k.tokens.a, versao: 99 } } }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("a versão escrita pelo passo não conta: só a mudança de verdade sobe", [r.mudou, r.chave.tokens.a.versao], [false, 2]);

  r = aplicarNoVtt(tx, tirar("a"), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("Tirar grava a remoção com o id e a versão seguinte", [r.chave.tokens.a, r.chave.removidos], [undefined, { a: { versao: 3, em: 1000 } }]);
  const comRemocao = r.texto;
  const ressuscitado = JSON.stringify({ ...JSON.parse(comRemocao), tokens: { ...JSON.parse(comRemocao).tokens, a: tok(1, 1, { versao: 3 }) } });
  t("cópia igual à remoção não ressuscita na leitura", Object.keys(interpretarVtt(ressuscitado, ID).chave.tokens), ["b"]);
  const anterior = JSON.stringify({ ...JSON.parse(comRemocao), tokens: { ...JSON.parse(comRemocao).tokens, a: tok(1, 1, { versao: 2 }) } });
  t("cópia anterior à remoção também não", Object.keys(interpretarVtt(anterior, ID).chave.tokens), ["b"]);
  r = aplicarNoVtt(anterior, (k) => ({ ...k, cenaAtiva: "cena_1" }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("e sai da próxima gravação, com a remoção guardada", [Object.keys(r.chave.tokens), r.chave.removidos?.a?.versao], [["b"], 3]);
  const posterior = JSON.stringify({ ...JSON.parse(comRemocao), tokens: { ...JSON.parse(comRemocao).tokens, a: tok(1, 1, { versao: 4 }) } });
  t("só a cópia posterior (recolocação) aparece", Object.keys(interpretarVtt(posterior, ID).chave.tokens).sort(), ["a", "b"]);
  r = aplicarNoVtt(comRemocao, colocar("a", 5, 5), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("recolocar de propósito nasce depois da remoção e apaga a remoção", [r.chave.tokens.a.versao, r.chave.removidos], [4, undefined]);

  r = aplicarNoVtt(tx, (k) => ({ ...k, cenaAtiva: "cena_1" }), { encontroId: ID, idsDosCombatentes: ["b"], agora });
  t("o órfão sai na próxima gravação e deixa a remoção", [Object.keys(r.chave.tokens), r.chave.removidos], [["b"], { a: { versao: 3, em: 1000 } }]);
  r = aplicarNoVtt(tx, (k) => ({ ...k, cenaAtiva: "cena_1" }), { encontroId: ID, agora });
  t("sem a lista de combatentes nenhum token é órfão (Finalizado, recuperação)", Object.keys(r.chave.tokens).sort(), ["a", "b"]);
  r = aplicarNoVtt(tx, colocar("zz"), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("token de quem não está no Encontro não entra e não vira remoção", [Object.keys(r.chave.tokens).sort(), r.chave.removidos], [["a", "b"], undefined]);

  // Remoções com teto, a mais velha sai.
  const muitas = Object.fromEntries(Array.from({ length: REMOVIDOS_MAX + 20 }, (_, i) => [`x${i}`, { versao: 1, em: i }]));
  r = aplicarNoVtt(JSON.stringify({ ...JSON.parse(tx), removidos: muitas }), colocar("b", 7, 7), { encontroId: ID, idsDosCombatentes: ids, agora });
  const rem = Object.keys(r.chave.removidos);
  t("remoções guardadas até o teto, as mais novas", [rem.length, rem.includes("x0"), rem.includes(`x${REMOVIDOS_MAX + 19}`)], [REMOVIDOS_MAX, false, true]);
  t("remoções sem __proto__ e sem lixo", Object.keys(normalizarRemovidos(JSON.parse('{"__proto__":{"versao":9},"a":{"versao":2},"b":{"versao":0},"c":3,"d":{"versao":1.5}}'))), ["a"]);
  t("__proto__ das remoções não mexe no protótipo", Object.getPrototypeOf(normalizarRemovidos(JSON.parse('{"__proto__":{"versao":9}}'))) === Object.prototype, true);

  // Campo desconhecido fica, no topo e no token.
  const desconhecido = JSON.stringify({ ...JSON.parse(tx), campoNovo: { a: 1 }, tokens: { ...JSON.parse(tx).tokens, a: { ...JSON.parse(tx).tokens.a, brilho: 3 } } });
  r = aplicarNoVtt(desconhecido, colocar("b", 9, 9), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("campo desconhecido no topo e no token passa pela gravação", [r.chave.campoNovo, r.chave.tokens.a.brilho, r.chave.tokens.a.versao], [{ a: 1 }, 3, 2]);

  // Recusas.
  const futura = JSON.stringify({ versao: 2, encontroId: ID, tokens: {}, coisaNova: true });
  t("versão mais nova: leitura marca e não interpreta", interpretarVtt(futura, ID), { chave: null, futura: true, ilegivel: false });
  t("versão mais nova: gravar recusa", aplicarNoVtt(futura, colocar("a"), { encontroId: ID, idsDosCombatentes: ids }), { ok: false, erro: AV.VERSAO_NOVA });
  t("o passo que escreve versão mais nova é recusado", aplicarNoVtt(tx, (k) => ({ ...k, versao: 2 }), { encontroId: ID, idsDosCombatentes: ids }).erro, AV.VERSAO_NOVA);
  for (const lixo of ["nao e json", "[]", "3", "null"]) {
    t(`texto ilegível (${lixo}) é só leitura`, aplicarNoVtt(lixo, colocar("a"), { encontroId: ID, idsDosCombatentes: ids }), { ok: false, erro: AV.ILEGIVEL });
  }
  t("o passo que lança vira erro, sem gravar", aplicarNoVtt(tx, () => { throw new Error("Falhou"); }, { encontroId: ID }), { ok: false, erro: "Falhou" });
  t("Encontro sem id não tem chave", aplicarNoVtt(null, colocar("a"), { encontroId: "" }).erro, AV.INDISPONIVEL);
  t("o nome da chave manda no encontroId", interpretarVtt(JSON.stringify({ ...JSON.parse(tx), encontroId: "outro" }), ID).chave.encontroId, ID);

  // O teto exato: 200.000 passa, 200.001 recusa.
  const comExtra = (n) => (k) => ({ ...k, recheio: "x".repeat(n) });
  const medir = (n) => aplicarNoVtt(tx, comExtra(n), { encontroId: ID, idsDosCombatentes: ids, agora });
  const base = medir(0);
  const n = C.TETO_CHAVE_VTT - base.texto.length;
  const noTeto = medir(n);
  const acima = medir(n + 1);
  t("chave com 200.000 caracteres grava", [noTeto.ok, noTeto.texto.length], [true, C.TETO_CHAVE_VTT]);
  t("chave com 200.001 caracteres recusa com Mapa no Limite", [acima.ok, acima.erro, acima.caracteres], [false, AV.LIMITE, C.TETO_CHAVE_VTT + 1]);
}

/* ============================================================ */
/* 2. O GANCHO DE VERDADE                                        */
/* ============================================================ */
const m1 = M.criarMarcador({ nome: "Ana", id: "m1" });
const m2 = M.criarMarcador({ nome: "Bia", id: "m2", lado: "inimigo" });
const encontroBase = () => ({ ...M.criarEncontro({ nome: "Ponte", grupo: "site", id: ID, agora: () => 500 }), combatentes: [m1, m2] });

function montar(armazem, { grupo = "site", ...opcoes } = {}) {
  return componente(() => {
    const lista = useListaDeEncontros(grupo, { armazem });
    const e = useEncontro(ID, lista, { armazem, ...opcoes });
    return { lista, e };
  });
}
const camposDoVtt = /"(cenaAtiva|tokens|avulsos|removidos|trilha|afty_vtt_v1:[^"]*)"/;

{
  const arm = new Armazem({ dev_vtt: "1", [LISTA]: JSON.stringify([encontroBase()]) });
  const A = montar(arm);
  let s = A.render();
  t("com dev_vtt e sem chave: VTT ligado, sem chave, todos na bandeja", [s.e.vtt.ativo, s.e.vtt.chave, s.e.vtt.bandeja], [true, null, ["m1", "m2"]]);
  t("abrir o Encontro não grava a chave", arm.escritas.filter(([, k]) => k === KEY), []);

  const listaAntes = arm.getItem(LISTA);
  let r = s.e.acoes.vtt(colocar("m1"));
  t("acoes.vtt grava a chave pelo armazém", [r.ok, lido(arm).tokens.m1.versao], [true, 1]);
  t("a lista de Encontros não cresce com o VTT (byte a byte)", arm.getItem(LISTA), listaAntes);
  t("o aviso da mesma aba marca o redesenho", A.sujo, true);
  s = A.render();
  t("e o redesenho mostra o token e a bandeja", [Object.keys(s.e.vtt.tokens), s.e.vtt.bandeja], [["m1"], ["m2"]]);
  r = s.e.acoes.vtt((k) => ({ ...k, tokens: { ...k.tokens, m2: tok(5, 5) } }));
  s = A.render();
  t("o passo recebe o Encontro de agora", (() => { let visto = null; s.e.acoes.vtt((k, ctx) => { visto = ctx.encontro.combatentes.map((c) => c.id); return k; }); return visto; })(), ["m1", "m2"]);

  // Cada ação do Encontro e cada caso do redutor deixam a chave igual.
  const intacta = arm.getItem(KEY);
  const passos = [
    ["renomear", (a) => a.renomear("Ponte Velha")],
    ["adicionarMarcador", (a) => a.adicionarMarcador({ nome: "Cid" })],
    ["definirIniciativa", (a) => a.definirIniciativa("m1", 15)],
    ["definirMod", (a) => a.definirMod("m2", 3)],
    ["rolarUma", (a) => a.rolarUma("m2")],
    ["rolarTodas", (a) => a.rolarTodas(true)],
    ["definirLado", (a) => a.definirLado("m2", "aliado")],
    ["definirFlag", (a) => a.definirFlag("m2", "abatido", true)],
    ["definirVisao", (a) => a.definirVisao("m2", "barra")],
    ["definirVisaoDeTodas", (a) => a.definirVisaoDeTodas("nome")],
    ["configurar", (a) => a.configurar("aceitarSozinho", true)],
    ["comecar", (a) => a.comecar()],
    ["proximoTurno", (a) => a.proximoTurno()],
    ["novaRodada", (a) => a.novaRodada()],
    ["levantarTodos", (a) => a.levantarTodos()],
    ["ajustarCombate", (a) => a.ajustarCombate("m1", { vida: -2 })],
    ["dano", (a) => a.dano("m1", 3)],
    ["cura", (a) => a.cura("m1", 1)],
    ["encerrar", (a) => a.encerrar()],
    ["reabrir", (a) => a.reabrir()],
    ["limparHistorico", (a) => a.limparHistorico()],
    ["desfazer", (a) => a.desfazer("m1", "op_que_nao_existe")],
    ["aceitar", (a) => a.aceitar("pedido_que_nao_existe")],
    ["recusar", (a) => a.recusar("pedido_que_nao_existe")],
    ["sessao", (a) => a.sessao("m1", (e) => e)],
    ["emGrupo", (a) => a.emGrupo("dano", 1, ["m1", "m2"], {})],
  ];
  const casos = [...new Set([...readFileSync(new URL("../src/systems/afty/encontros/redutor.js", import.meta.url), "utf8").matchAll(/^  ([A-Z_]+): \(/gm)].map((x) => x[1]))];
  // Os casos do redutor agem num marcador descartável (o REMOVER o tira), para m1 e m2 seguirem para o resto do teste.
  passos.push(["marcador descartável", (a) => a.adicionarMarcador({ nome: "Eva" })]);
  const eva = (enc) => enc.combatentes.find((c) => c.nome === "Eva")?.id ?? "nenhum";
  for (const tipo of casos) {
    passos.push([`redutor ${tipo}`, (a, enc) => a.despachar({ tipo, id: eva(enc), nome: "X", valor: 1, chave: "aceitarSozinho", total: 9, mod: 1, lado: "inimigo", visao: "aberta", rolagem: 4 })]);
  }
  let escritasDaLista = 0;
  for (const [nome, fazer] of passos) {
    const antes = arm.escritas.length;
    const agoraNoGancho = A.render().e;
    try { fazer(agoraNoGancho.acoes, agoraNoGancho.encontro); } catch (e) { bad.push(`${nome} lançou: ${e.message}`); }
    s = A.render();
    escritasDaLista += arm.escritas.slice(antes).filter(([, k]) => k === LISTA).length;
    t(`${nome}: a chave do VTT fica igual`, arm.getItem(KEY), intacta);
    t(`${nome}: nenhuma escrita na chave do VTT`, arm.escritas.slice(antes).filter(([, k]) => k === KEY), []);
  }
  t("as ações gravaram a lista de verdade (o teste mexeu no Encontro)", escritasDaLista > 10, true);
  t("nada do VTT entra no Encontro gravado", camposDoVtt.test(arm.getItem(LISTA)), false);
  t(`os ${casos.length} casos do redutor foram rodados`, casos.length > 20, true);

  // Duplicar preserva a chave original e remapeia os tokens que têm combatente na cópia.
  const copia = s.lista.duplicar(ID);
  s = A.render();
  t("Duplicar deixa a chave do original igual", arm.getItem(KEY), intacta);
  const copiada = U.lerVttDoEncontro(copia.id, arm).chave;
  t("Duplicar grava a chave separada da cópia", copiada?.encontroId, copia.id);
  t("Duplicar só usa ids de combatentes da cópia", Object.keys(copiada?.tokens ?? {}).every((id) => copia.combatentes.some((c) => c.id === id)), true);

  // Remover não grava a chave: o token órfão some na leitura e sai na próxima gravação, com a remoção.
  s.e.acoes.remover("m2");
  s = A.render();
  t("Remover não escreve na chave", arm.getItem(KEY), intacta);
  t("o token órfão é ignorado na leitura", Object.keys(s.e.vtt.tokens), ["m1"]);
  const v2 = lido(arm).tokens.m2.versao;
  s.e.acoes.vtt((k) => ({ ...k, cenaAtiva: "cena_1" }));
  s = A.render();
  t("na próxima gravação o órfão sai e deixa a remoção", [lido(arm).tokens.m2, lido(arm).removidos?.m2?.versao], [undefined, v2 + 1]);
  t("a lista segue sem nada do VTT", camposDoVtt.test(arm.getItem(LISTA)), false);

  // Duas abas: cada uma grava sobre o texto de agora, e tokens diferentes ficam os dois.
  const B = montar(arm);
  const sa = A.render();
  const sb = B.render();
  const outro = s.e.encontro.combatentes.find((c) => c.nome === "Cid").id;
  sa.e.acoes.vtt(colocar("m1", 100, 100));
  sb.e.acoes.vtt(colocar(outro, 200, 200)); // B não redesenhou depois da gravação de A
  t("duas abas, tokens diferentes: os dois ficam", [lido(arm).tokens.m1.x, lido(arm).tokens[outro]?.x], [100, 200]);
  t("e a outra aba vê os dois", Object.keys(A.render().e.vtt.tokens).sort(), ["m1", outro].sort());
  const D = montar(arm);
  D.render();
  D.sujo = false;
  window.dispatchEvent(eventoStorage(KEY, arm));
  t("o evento storage da outra aba marca o redesenho", D.sujo, true);
  D.sujo = false;
  window.dispatchEvent(eventoStorage("outra_chave", arm));
  t("evento de outra chave não marca", D.sujo, false);

  // Recusas no gancho, com o aviso na tela e sem gravar.
  arm.setItem(KEY, JSON.stringify({ versao: 2, encontroId: ID, novidade: [1] }));
  const futura = arm.getItem(KEY);
  s = A.render();
  t("versão mais nova no gancho: marcada e sem tokens", [s.e.vtt.futura, s.e.vtt.chave], [true, null]);
  r = s.e.acoes.vtt(colocar("m1"));
  s = A.render();
  t("versão mais nova: acoes.vtt recusa e avisa", [r.erro, s.e.aviso?.texto, arm.getItem(KEY)], [AV.VERSAO_NOVA, AV.VERSAO_NOVA, futura]);
  arm.setItem(KEY, "{quebrado");
  s = A.render();
  r = s.e.acoes.vtt(colocar("m1"));
  t("texto ilegível: só leitura", [s.e.vtt.ilegivel, r.erro, arm.getItem(KEY)], [true, AV.ILEGIVEL, "{quebrado"]);

  // Apagar Encontro: pela ponte da nuvem quando o armazém é o do navegador, senão só tira do aparelho.
  arm.setItem(KEY, intacta);
  t("apagar sem a ponte tira do aparelho", [apagarVttDoEncontro(ID, { armazem: arm }), arm.getItem(KEY)], [true, null]);
  const nav = globalThis.localStorage;
  nav.setItem("dev_vtt", "1");
  nav.setItem(KEY, intacta);
  const pedidos = [];
  globalThis.__fmNuvemVtt = { apagar: (k) => { pedidos.push(k); nav.removeItem(k); return true; } };
  t("apagar com a ponte chama apagar_chave_vtt pela ponte", [apagarVttDoEncontro(ID), pedidos, nav.getItem(KEY)], [true, [KEY], null]);
  delete globalThis.__fmNuvemVtt;
  nav.removeItem("dev_vtt");
}

/* ============================================================ */
/* 3. OS OUTROS CAMINHOS DE ESCRITA                              */
/* ============================================================ */
const CHAVE_PRONTA = JSON.stringify(C.normalizarChaveVtt({ encontroId: ID, cenaAtiva: "cena_1", tokens: { m1: tok(1, 2, { versao: 4 }) }, futuro: { x: 1 } }));
{
  // Migração do site: lê as listas antigas e grava a do site. As chaves do VTT ficam.
  const e252 = { id: "e1", name: "Velho", status: "active", round: 2, combatants: [], log: [] };
  const aftyAntigo = { id: "a1", nome: "Treino", log: [], combatentes: [{ id: "c1", nome: "Ana" }] };
  const chaveA1 = C.chaveDoVtt("site252_e1"); // o id que a migração dá ao Encontro da 2.5.2
  const arm = new Armazem({ dev_vtt: "1", fm_encounters_v1: JSON.stringify([e252]), afty_encontros_v1: JSON.stringify([aftyAntigo]),
    [KEY]: CHAVE_PRONTA, [chaveA1]: CHAVE_PRONTA });
  const r = executarMigracaoDoSite(arm, { agora: () => 9 });
  t("a migração rodou e copiou o Encontro da 2.5.2", [r.ok, r.adicionados, JSON.parse(arm.getItem(LISTA)).map((e) => e.id)], [true, 1, ["site252_e1"]]);
  t("migração: as chaves do VTT ficam byte a byte", [arm.getItem(KEY), arm.getItem(chaveA1)], [CHAVE_PRONTA, CHAVE_PRONTA]);
  t("migração: nada do VTT entra na lista do site", camposDoVtt.test(arm.getItem(LISTA)), false);
  t("migração: nenhuma escrita em chave do VTT", arm.escritas.filter(([, k]) => k.startsWith(C.PREFIXO_CHAVE_VTT)), []);
  t("migração de novo não muda nada", [executarMigracaoDoSite(arm).adicionados, arm.getItem(KEY)], [0, CHAVE_PRONTA]);
}
{
  // Finalizado da Sala e importação, sem e com a lista montada.
  const arm = new Armazem({ dev_vtt: "1", [LISTA]: JSON.stringify([encontroBase()]), [KEY]: CHAVE_PRONTA });
  const finalizado = { ...encontroBase(), status: "finalizado", nome: "Ponte (Sala)" };
  t("Finalizado gravado na lista (sem a lista montada)", SF.gravarNaLista("site", finalizado, { armazem: arm }).ok, true);
  t("Finalizado por cima do mesmo id: a chave fica", arm.getItem(KEY), CHAVE_PRONTA);
  const A = montar(arm);
  let s = A.render();
  SF.gravarNaLista("site", { ...finalizado, nome: "Ponte (Importada)" }, { armazem: arm, importar: s.lista.importar });
  s = A.render();
  t("importar pela lista montada: a chave fica", [s.lista.encontros[0].nome, arm.getItem(KEY)], ["Ponte (Importada)", CHAVE_PRONTA]);
  t("gravarLista direto também não toca", [gravarLista("site", [], arm, { telaAntigaDesligada: true }).ok, arm.getItem(KEY)], [true, CHAVE_PRONTA]);
  t("o gancho lê a chave pronta com o campo desconhecido", [Object.keys(s.e.vtt.tokens), s.e.vtt.chave?.futuro], [["m1"], { x: 1 }]);

  // O Finalizado que traz a chave da Sala (T-31 e T-66) grava por gravarVttDoEncontro, sem podar órfão.
  const daSala = { ...JSON.parse(CHAVE_PRONTA), tokens: { m1: tok(50, 60, { versao: 7 }), m9: tok(1, 1, { versao: 2 }) } };
  const r = gravarVttDoEncontro(ID, () => daSala, { armazem: arm, agora });
  t("a chave do Finalizado grava inteira", [r.ok, Object.keys(lido(arm).tokens).sort()], [true, ["m1", "m9"]]);
  t("e o lerVttDoEncontro devolve a mesma", lerVttDoEncontro(ID, arm).chave.tokens.m1.x, 50);
}

/* ============================================================ */
/* 4. O GRUPO SEM VTT (a Era de Ouro)                            */
/* ============================================================ */
{
  const arm = new Armazem({ [CHAVE_LISTA.eradeouro]: JSON.stringify([{ ...encontroBase(), grupo: "eradeouro" }]), [KEY]: CHAVE_PRONTA });
  const A = montar(arm, { grupo: "eradeouro" });
  let s = A.render();
  t("sem dev_vtt: VTT desligado, sem ler a chave", [s.e.vtt.ativo, s.e.vtt.chave], [false, null]);
  const r = s.e.acoes.vtt(colocar("m1"));
  s = A.render();
  t("sem dev_vtt: acoes.vtt não grava e não avisa", [r.erro, s.e.aviso, arm.getItem(KEY)], [AV.DESLIGADO, null, CHAVE_PRONTA]);
  for (const fazer of [(a) => a.renomear("Sem VTT"), (a) => a.adicionarMarcador({ nome: "Duda" }), (a) => a.comecar(), (a) => a.remover("m1"), (a) => a.encerrar()]) {
    fazer(A.render().e.acoes);
  }
  s.lista.duplicar(ID);
  t("sem dev_vtt: ações, Remover e Duplicar deixam a chave", arm.getItem(KEY), CHAVE_PRONTA);
  t("sem dev_vtt: gravarVttDoEncontro recusa", [gravarVttDoEncontro(ID, colocar("m1"), { armazem: arm, grupo: "eradeouro" }).erro, arm.getItem(KEY)], [AV.DESLIGADO, CHAVE_PRONTA]);
  t("sem dev_vtt: apagar não apaga", [apagarVttDoEncontro(ID, { armazem: arm, grupo: "eradeouro" }), arm.getItem(KEY)], [false, CHAVE_PRONTA]);
  t("sem dev_vtt: nenhuma escrita na chave", arm.escritas.filter(([, k]) => k === KEY), []);
}
{
  // Aparelho migrado com o armazém fora do ar (decisão do autor de 2026-12-09): nem grava nem apaga, e não toca na chave.
  const MARCA = "armazem_migrado_aparelho_v1";
  const antes = globalThis.__fmArmazem;
  const arm = new Armazem({ dev_vtt: "1", [MARCA]: "1", [LISTA]: JSON.stringify([encontroBase()]), [KEY]: CHAVE_PRONTA });
  try {
    globalThis.__fmArmazem = undefined;
    t("migrado sem armazém: gravarVttDoEncontro recusa", [gravarVttDoEncontro(ID, colocar("m1"), { armazem: arm }).erro, arm.getItem(KEY)], [AV.ARMAZEM, CHAVE_PRONTA]);
    t("migrado sem armazém: apagar não apaga", [apagarVttDoEncontro(ID, { armazem: arm }), arm.getItem(KEY)], [false, CHAVE_PRONTA]);
    globalThis.__fmArmazem = { ligado: () => false };
    t("migrado com o armazém desligado também recusa", gravarVttDoEncontro(ID, colocar("m1"), { armazem: arm }).erro, AV.ARMAZEM);
    t("migrado sem armazém: nenhuma escrita na chave", arm.escritas.filter(([, k]) => k === KEY), []);
    globalThis.__fmArmazem = { ligado: () => true };
    t("migrado com o armazém de pé grava", gravarVttDoEncontro(ID, colocar("m1"), { armazem: arm }).ok, true);
  } finally {
    globalThis.__fmArmazem = antes;
  }
  const solto = new Armazem({ dev_vtt: "1", [LISTA]: JSON.stringify([encontroBase()]), [KEY]: CHAVE_PRONTA });
  t("sem a marca de migrado, a conferência não atrapalha", gravarVttDoEncontro(ID, colocar("m1"), { armazem: solto }).ok, true);
}
{
  // A Sala sem `fonteVtt` (modelo 1): desligado mesmo com dev_vtt, e a chave local fica.
  const arm = new Armazem({ dev_vtt: "1", [LISTA]: JSON.stringify([encontroBase()]), [KEY]: CHAVE_PRONTA });
  const fonte = { tem: () => false, ler: () => null, ouvir: () => () => {}, atualizar: () => {}, fichas: null };
  const A = montar(arm, { fonte });
  const s = A.render();
  t("Sala sem fonteVtt: VTT desligado", [s.e.vtt.ativo, s.e.acoes.vtt(colocar("m1")).erro, arm.getItem(KEY)], [false, AV.DESLIGADO, CHAVE_PRONTA]);

  // Com `fonteVtt`, a chave vem e vai por ela, e o armazém não é tocado.
  const daFonte = C.normalizarChaveVtt({ encontroId: ID, tokens: { m2: tok(3, 3, { versao: 5 }) } });
  const chamadas = [];
  const fonteVtt = { ler: () => daFonte, ouvir: () => () => {}, gravar: (passo, ctx) => { chamadas.push([passo(daFonte, ctx).tokens.m1?.x, ctx.encontro.id]); return { ok: true }; } };
  const B = montar(arm, { fonte, fonteVtt });
  const sb = B.render();
  t("fonteVtt: a chave vem dela", [sb.e.vtt.ativo, Object.keys(sb.e.vtt.tokens), sb.e.vtt.bandeja], [true, ["m2"], ["m1"]]);
  t("fonteVtt: acoes.vtt grava por ela com o Encontro de agora", [sb.e.acoes.vtt(colocar("m1", 8, 8)).ok, chamadas], [true, [[8, ID]]]);
  t("fonteVtt: o armazém fica intocado", [arm.getItem(KEY), arm.escritas.filter(([, k]) => k === KEY)], [CHAVE_PRONTA, []]);
}

/* ============================================================ */
/* 5. A NUVEM PESSOAL: SÓ PELA RPC DO VTT (C-22)                 */
/* ============================================================ */
{
  const local = { [KEY]: CHAVE_PRONTA, afty_encontros_site_v1: "[]" };
  const retrato = { usuario: "u1", fichas: {}, chaves: { [KEY]: "hash-de-um-build-anterior" } };
  let p = N._planejarEnvioGenerico(local, retrato, "u1", "2026-12-09T00:00:00Z");
  t("envio genérico: a chave do VTT não sobe", p.subirChaves.map((l) => l.chave).filter((k) => k.startsWith(C.PREFIXO_CHAVE_VTT)), []);
  t("envio genérico: o resto sobe", p.subirChaves.map((l) => l.chave), ["afty_encontros_site_v1"]);
  t("envio genérico: e o retrato esquece a chave do VTT", Object.keys(p.novo.chaves).filter((k) => k.startsWith(C.PREFIXO_CHAVE_VTT)), []);
  p = N._planejarEnvioGenerico({ afty_encontros_site_v1: "[]" }, retrato, "u1", "2026-12-09T00:00:00Z");
  t("envio genérico: ausência no aparelho nunca apaga a chave do VTT", [p.apagarChaves, p.travadas.filter((k) => k.startsWith(C.PREFIXO_CHAVE_VTT))], [[], []]);
  const m = N._mesclarGenerico({}, [], [{ chave: KEY, valor: CHAVE_PRONTA, atualizado_em: "2026-12-09T00:00:00Z" }], null);
  t("leitura genérica: a chave do VTT que viesse da nuvem não entra", Object.keys(m.gravar).filter((k) => k.startsWith(C.PREFIXO_CHAVE_VTT)), []);

  const chamadas = [];
  const rpc = async (nome, args) => { chamadas.push([nome, args.p_chave, args.p_valor === CHAVE_PRONTA, args.p_versao_base]); return { estado: "gravada", versao: 1 }; };
  const r = await N._enviarVtt(rpc, { [KEY]: CHAVE_PRONTA }, N._normalizarEstadoVtt(null, "u1"));
  t("caminho do VTT: a chave gravada pelo gancho sobe por gravar_chave_vtt", chamadas, [["gravar_chave_vtt", KEY, true, 0]]);
  t("caminho do VTT: e fica conhecida com a versão da nuvem", r.estado.chaves[KEY].versao, 1);
  globalThis.localStorage.removeItem("dev_vtt");
  t("sem dev_vtt o caminho do VTT da nuvem fica parado", N._caminhoVttLigado(), false);
}

/* ============================================================ */
/* 6. O CÓDIGO: QUEM GRAVA E O QUE O GANCHO IMPORTA             */
/* ============================================================ */
{
  const fonte = readFileSync(new URL("../src/systems/afty/encontros/usar-encontro.js", import.meta.url), "utf8");
  const imports = [...fonte.matchAll(/^import[^;]*?from\s+"([^"]+)"/gms)].map((x) => x[1]);
  t("o gancho não importa a nuvem nem o supabase", imports.filter((s) => /nuvem|supabase/.test(s)), []);
  t("do VTT o gancho importa só as duas folhas", imports.filter((s) => s.includes("vtt/")), ["./vtt/contrato-chave", "./vtt/telas/preferencia"]);
  t("um único setItem no gancho, o de gravarVttDoEncontro", (fonte.match(/\.setItem\(/g) ?? []).length, 1);
  const corpo = (de, ate) => fonte.slice(fonte.indexOf(de), fonte.indexOf(ate, fonte.indexOf(de)));
  const executar = corpo("const executar = useCallback", "const despachar = useCallback");
  t("o executar das ações do Encontro não mexe no VTT", /vtt|Vtt|VTT/.test(executar), false);
  t("o despachar e as operações também não", /vtt|Vtt|VTT/.test(corpo("const despachar = useCallback", "/* A ação do VTT")), false);
  t("nenhum travessão no gancho e neste assert", [fonte, readFileSync(new URL(import.meta.url), "utf8")].some((s) => s.includes(String.fromCharCode(0x2014))), false);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

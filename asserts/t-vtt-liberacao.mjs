/* ONDE O MAPA (VTT) ESTÁ LIBERADO (T-52, decisões do autor de 2026-12-26 e 2026-12-28).

   Por padrão nos grupos `afty` e `site`: as rotas /Afty, /Criatura e /Jogador e as Salas abertas delas. Nos outros dois
   (`eradeouro` e `eclesiastes`) tudo segue atrás da chave de aparelho `dev_vtt`, que vale em toda parte como exceção de teste.

     1. a folha: grupo por grupo, endereço por endereço, e o grupo que a Sala declara;
     2. a Sala: abrir cria o modelo 2 só nos dois, o Finalizado e o mapa da abertura, e o que a página declara antes de desenhar;
     3. o Encontro com mapa numa lista sem o mapa ligado: abrir, agir, duplicar e remover deixam a chave e a cena intactas;
     4. a recuperação decide pelo grupo da Sala, com a pessoa em qualquer rota, e nada se confirma sem cena e mídia no aparelho;
     5. a nuvem pessoal no `nuvem-sync.js` de verdade, com um Supabase de mentira: quando o caminho do mapa liga, e que nada
        sobe antes da leitura;
     6. a varredura: `vttLigado(` só nos arquivos permitidos, com a conta e o motivo. */
import { register } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { setMaxListeners } from "node:events";

const CONFIG = new URL("../src/nuvem/nuvem-config.js", import.meta.url).href;
const dados = (js) => "data:text/javascript," + encodeURIComponent(js);
const REACT = dados(`const g = () => globalThis.__reactFalso;
export const useCallback=(...a)=>g().useCallback(...a),useEffect=(...a)=>g().useEffect(...a),useLayoutEffect=(...a)=>g().useEffect(...a),
useMemo=(...a)=>g().useMemo(...a),useRef=(...a)=>g().useRef(...a),useState=(...a)=>g().useState(...a),
useSyncExternalStore=(...a)=>g().useSyncExternalStore(...a),createContext=()=>({}),useContext=()=>null,useReducer=()=>[null,()=>{}],
createElement=()=>null,memo=(x)=>x,forwardRef=(x)=>x,lazy=()=>null,Suspense="s",Fragment="f";export default{createElement,lazy,Suspense,memo,Fragment};`);
/* A nuvem dos casos do item 5 (`nuvem-sync.js?caso=N`) roda ligada, com o Supabase trocado. O resto do teste vê a nuvem de sempre. */
const NUVEM_LIGADA = dados(`export * from ${JSON.stringify(CONFIG)};export const nuvemAtiva=true;export const temSessaoOuRetorno=()=>true;`);
const SUPABASE = dados("export const createClient=()=>globalThis.__supabaseFalso;");
register(dados(`export async function resolve(s,c,n){
  if(s==="react")return{url:${JSON.stringify(REACT)},shortCircuit:true};
  if(s==="@supabase/supabase-js")return{url:${JSON.stringify(SUPABASE)},shortCircuit:true};
  if(s==="./nuvem-config"&&/nuvem-sync\\.js\\?caso=/.test(c.parentURL??""))return{url:${JSON.stringify(NUVEM_LIGADA)},shortCircuit:true};
  try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esperado)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const fonteDe = (p) => readFileSync(new URL(p, import.meta.url), "utf8").replace(/\r\n/g, "\n");

/* ---------- o React de mentira: uma lista de ganchos, redesenhada até parar (como no t-vtt-preserva) ---------- */
const iguais = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
let atual = null;
const R = {
  useRef(v) { const i = atual.i++; return (atual.slots[i] ??= { current: v }); },
  useState(v0) {
    const i = atual.i++;
    const c = atual;
    const s = (c.slots[i] ??= { v: typeof v0 === "function" ? v0() : v0, set: (n) => { const nv = typeof n === "function" ? n(s.v) : n; if (!Object.is(nv, s.v)) { s.v = nv; c.sujo = true; } } });
    return [s.v, s.set];
  },
  useMemo(f, deps) {
    const i = atual.i++;
    const s = atual.slots[i];
    if (s && deps && iguais(deps, s.deps)) return s.v;
    const v = f();
    atual.slots[i] = { v, deps };
    return v;
  },
  useCallback: (f, deps) => R.useMemo(() => f, deps),
  useEffect(f, deps) {
    const i = atual.i++;
    const c = atual;
    const s = c.slots[i];
    if (s && deps && iguais(deps, s.deps)) return;
    c.slots[i] = { deps, limpar: s?.limpar ?? null };
    c.efeitos.push(() => { const x = c.slots[i]; x.limpar?.(); const l = f(); x.limpar = typeof l === "function" ? l : null; });
  },
  useSyncExternalStore(assinar, foto) {
    const i = atual.i++;
    const c = atual;
    const s = c.slots[i];
    if (!s || s.assinar !== assinar) { s?.sair?.(); c.slots[i] = { assinar, sair: assinar(() => { c.sujo = true; }) }; }
    return foto();
  },
};
globalThis.__reactFalso = R;
function componente(corpo) {
  const c = { slots: [], i: 0, efeitos: [], sujo: false };
  c.render = () => {
    for (let n = 0; n < 30; n++) {
      atual = c; c.i = 0; c.sujo = false; c.efeitos = [];
      const saida = corpo();
      atual = null;
      for (const e of c.efeitos) e();
      if (!c.sujo) return saida;
    }
    throw new Error("redesenho sem fim");
  };
  return c;
}

/* ---------- a janela e o armazém de mentira. A classe entra ANTES do nuvem-sync, que guarda o setItem do protótipo ---------- */
globalThis.Storage = class {
  constructor(inicial = {}) { this.dados = new Map(Object.entries(inicial)); this.escritas = []; this.lidas = []; }
  getItem(k) { this.lidas.push(k); return this.dados.get(k) ?? null; }
  setItem(k, v) { this.escritas.push(k); this.dados.set(k, String(v)); }
  removeItem(k) { this.escritas.push(k); this.dados.delete(k); }
  key(i) { return [...this.dados.keys()][i] ?? null; }
  get length() { return this.dados.size; }
};
const PROTO = { setItem: Storage.prototype.setItem, removeItem: Storage.prototype.removeItem };
const usar = (inicial = {}) => (globalThis.localStorage = new Storage(inicial));
const naPagina = (pathname) => {
  if (pathname === null) delete globalThis.location;
  else globalThis.location = { pathname, href: `https://site.teste${pathname}`, search: "", hash: "", reload() { this.recarregou = true; } };
};
globalThis.window = new EventTarget();
setMaxListeners(100, globalThis.window);
usar();

const SRC = new URL("../src/", import.meta.url).href;
const ENC = SRC + "systems/afty/encontros/";
await import(SRC + "systems/afty/afty-derive.js");
const RE = await import(ENC + "rota-encontros.js");
const M = await import(ENC + "modelo.js");
const { redutorDoEncontro, mundoDe } = await import(ENC + "redutor.js");
const U = await import(ENC + "usar-encontro.js");
const { default: useListaDeEncontros } = await import(ENC + "usar-lista-encontros.js");
const { CHAVE_LISTA } = await import(ENC + "listas.js");
const { chaveDoVtt } = await import(ENC + "vtt/contrato-chave.js");
const { normalizarCena } = await import(ENC + "vtt/contrato-cena.js");
const { criarLojaDeCenas, lojaDeCenasDoAparelho } = await import(ENC + "vtt/cena-loja.js");
const { criarDepositoDeMidia, adaptadorEmMemoria } = await import(ENC + "vtt/midia.js");
const { importarPacote } = await import(ENC + "vtt/pacote.js");
const SE = await import(SRC + "nuvem/sala-encontro.js");
const SL = await import(SRC + "nuvem/sala-lance.js");
const REC = await import(SRC + "nuvem/sala-recuperacao.js");
const { default: useEncontro, gravarVttDoEncontro, apagarVttDoEncontro, AVISOS_VTT_DO_ENCONTRO: AV } = U;
const { vttLigado, grupoDaPagina, paginaDaSala, definirGrupoDaPagina } = RE;

const GRUPOS = ["site", "afty", "eradeouro", "eclesiastes"];
const SALA = "00000000-0000-4000-8000-000000000001";

/* ================================================================ 1. a folha */
{
  naPagina(null);
  t("sem chave nenhuma, o mapa é do site e do afty", GRUPOS.map((g) => vttLigado(undefined, g)), [true, true, false, false]);
  t("sem location (Node) e sem grupo, desligado", [grupoDaPagina(), vttLigado()], [null, false]);
  t("o grupo desconhecido não liga", [vttLigado(undefined, null), vttLigado(undefined, "Afty"), vttLigado(undefined, "")], [false, false, false]);
  usar({ dev_vtt: "1" });
  t("dev_vtt liga tudo", [...GRUPOS, null].map((g) => vttLigado(undefined, g)), [true, true, true, true, true]);
  usar({ dev_vtt: "" });
  t("dev_vtt vazio não liga os outros", GRUPOS.map((g) => vttLigado(undefined, g)), [true, true, false, false]);
  const quebrado = { getItem: () => { throw new Error("x"); } };
  t("armazenamento bloqueado: vale o grupo", [vttLigado(quebrado, "afty"), vttLigado(quebrado, "site"), vttLigado(quebrado, "eradeouro")], [true, true, false]);
  usar();
  const paginas = {
    "/Afty": "afty", "/afty": "afty", "/AFTY/": "afty", "/Afty/Encontros": "afty", "/afty/encontros/enc_1": "afty", "/Afty/Encontros/enc%201": "afty",
    "/": "site", "/Criatura": "site", "/criatura/Encontros/x": "site", "/Jogador": "site", "/jogador/encontros": "site", "/Player": "site", "/Encontros/x": "site",
    "/EraDeOuro": "eradeouro", "/eradeouro/Encontros/x": "eradeouro", "/Eclesiastes": "eclesiastes", "/ECLESIASTES/Encontros": "eclesiastes",
    "/Aftyx": null, "/Ficha/abc": null, "/Jogador/afty": null, "/Sala/ABCD": null,
  };
  definirGrupoDaPagina(null);
  t("o grupo de cada endereço", Object.keys(paginas).map((p) => grupoDaPagina(p)), Object.values(paginas));
  t("o mapa em cada página, sem chave", Object.keys(paginas).filter((p) => { naPagina(p); return vttLigado(); }), Object.keys(paginas).filter((p) => ["afty", "site"].includes(paginas[p])));
  t("quem lê o mapa na abertura: o /Afty inteiro, e no site só as telas de Encontro", Object.keys(paginas).filter((p) => RE.paginaLeOMapa(p)),
    ["/Afty", "/afty", "/AFTY/", "/Afty/Encontros", "/afty/encontros/enc_1", "/Afty/Encontros/enc%201", "/criatura/Encontros/x", "/jogador/encontros", "/Encontros/x"]);
  t("a página da Sala", ["/Sala/ABCD", "/sala/nova", "/SALA/x/", "/Salame", "/Afty", null].map((p) => paginaDaSala(p)), [true, true, true, false, false, false]);

  const declarado = (g, p = "/Sala/ABCD") => { definirGrupoDaPagina(g); naPagina(p); return vttLigado(); };
  t("a Sala do site e a do afty ligam e as outras não", [...GRUPOS, null, undefined].map((g) => declarado(g)), [true, true, false, false, false, false]);
  t("em /Sala/Nova também", [declarado("afty", "/Sala/Nova"), declarado("eradeouro", "/Sala/Nova")], [true, false]);
  t("o declarado só vale na página da Sala", [declarado("afty", "/EraDeOuro"), declarado("eradeouro", "/Afty")], [false, true]);
  t("quem passa o grupo vence a página", [vttLigado(undefined, "eradeouro"), (naPagina("/EraDeOuro"), vttLigado(undefined, "afty"))], [false, true]);
  definirGrupoDaPagina(null);
  t("a folha segue sem import", [...fonteDe("../src/systems/afty/encontros/rota-encontros.js").matchAll(/^import /gm)].length, 0);
}

/* ================================================================ 2. a Sala */
const encontroDe = (grupo, id = "enc1", extra = {}) => M.normalizarEncontro({
  ...M.criarEncontro({ nome: "Mesa", grupo, id }),
  combatentes: [
    { id: "lobo", tipo: "criatura", motor: "afty", nome: "Lobo", ficha: { name: "Lobo" }, sessao: { dur: 3 }, iniciativa: { rolagem: 15, mod: 0, total: 15 } },
    { id: "m1", tipo: "marcador", nome: "Guarda", iniciativa: { rolagem: 10, mod: 0, total: 10 } },
  ],
  ...extra,
});
const listaFalsa = (grupo, itens = []) => ({
  grupo, encontros: itens,
  atualizar: (id, fn) => { const i = itens.findIndex((e) => e.id === id); itens[i] = fn(itens[i]); },
  importar: (e) => { itens.unshift(e); },
  removerVarios: (ids) => { for (const id of ids) itens.splice(itens.findIndex((e) => e.id === id), 1); },
});
const SHA = (n) => n.toString(16).padStart(2, "0").repeat(32);
const cenaCrua = (id = "c1", nome = "Taverna", midia = SHA(1)) => ({
  id, versao: 1, nome, largura: 1000, altura: 600, grade: { celulaPx: 70 }, atualizadoEm: 5,
  pisos: [{ id: "p1", nome: "Térreo", mapas: [{ midia, x: 0, y: 0, largura: 1000, altura: 600 }], paredes: [], portas: [] }],
});
const chavePronta = (id = "enc1") => JSON.stringify({ versao: 1, encontroId: id, cenaAtiva: "c1", tokens: { lobo: { cenaId: "c1", piso: "p1", x: 70, y: 70, versao: 2 } } });
{
  const abrir = async (grupo, pagina, inicial = {}) => {
    usar(inicial);
    naPagina(pagina);
    const lista = listaFalsa(grupo, [encontroDe(grupo)]);
    const pedidos = [];
    const redeVtt = {
      criarSala: async (g, _s, _n, modelo) => { pedidos.push(["novo", g, modelo]); return { sala_id: SALA, codigo: "WXYZ" }; },
      modeloDaSala: async () => 2, segredoDaSala: async () => "seg", gravarEncontro: async () => ({ versao: 1 }), gravarFicha: async () => 1,
    };
    const criarSala = async (g) => { pedidos.push(["legado", g]); return { sala_id: SALA, codigo: "LEGA" }; };
    let doMapa = null;
    await SE.abrirSalaDoEncontro({ lista, encontroId: "enc1", senha: "abcd", criarSala, redeVtt, lerSessaoLocal: () => null, prepararMapa: async (a) => { doMapa = a.grupo; return a.encontro; } });
    return [pedidos, lista.encontros[0].sala.modelo ?? 1, doMapa];
  };
  for (const g of GRUPOS) {
    t(`abrir a Sala do ${g} sem chave`, await abrir(g, "/Sala/Nova"), ["afty", "site"].includes(g) ? [[["novo", g, 2]], 2, g] : [[["legado", g]], 1, null]);
    t(`abrir a Sala do ${g} com dev_vtt`, await abrir(g, "/Sala/Nova", { dev_vtt: "1" }), [[["novo", g, 2]], 2, g]);
  }
  t("a lista vence a página: a da Era de Ouro aberta em /Afty nasce no modelo 1", (await abrir("eradeouro", "/Afty"))[1], 1);
  t("e a do afty com a página em /EraDeOuro, no 2", (await abrir("afty", "/EraDeOuro"))[1], 2);

  // O Finalizado do Mestre que criou grava a chave do mapa pelo grupo da lista.
  const finalizar = async (grupo) => {
    usar();
    naPagina("/Sala/ABCD");
    const e = encontroDe(grupo, "enc1", { sala: { id: SALA, codigo: "ABCD", modelo: 2 } });
    const rede = {
      recuperarEncontro: async () => ({ documento: SL.documentoDoEncontro(e), fichas: [], fechadaEm: "2026-12-26T00:00:00Z", chaveVtt: { tokens: { lobo: { cenaId: "c1", piso: "p1", x: 9, y: 9, versao: 3 } } } }),
      segredoDaSala: async () => "",
    };
    const r = await SE.finalizarDoCriador({ salaId: SALA, lista: listaFalsa(grupo, [e]), rede, retrato: { eu: { conta: "m" }, sala: {}, membros: {}, operacoes: {}, publicas: {} } });
    return [r.vtt.ok, !!localStorage.dados.get(chaveDoVtt("enc1"))];
  };
  t("o Finalizado do criador grava o mapa só onde ele está ligado", [await finalizar("afty"), await finalizar("site"), await finalizar("eradeouro")], [[true, true], [true, true], [false, false]]);

  usar({ [chaveDoVtt("enc1")]: chavePronta() });
  const semMapa = { id: "enc1" };
  t("o mapa não sobe na abertura de outro grupo", await SE.prepararMapaNaSala({ salaId: SALA, encontro: semMapa, grupo: "eradeouro" }) === semMapa, true);
  t("um pacote só entra no grupo com o mapa", [(await importarPacote(new Blob(["x"]), { grupo: "eradeouro" })).aviso, (await importarPacote(new Blob(["x"]), { grupo: "afty" })).aviso === "VTT Desligado"], ["VTT Desligado", false]);

  // As telas (JSX não carrega no Node): o que cada uma pergunta, pelo texto.
  const pagina = fonteDe("../src/nuvem/SalaPagina.jsx");
  const corpo = pagina.slice(pagina.indexOf("export default function SalaPagina"));
  const declara = corpo.indexOf("  definirGrupoDaPagina(grupoDaSala);");
  t("a página declara o grupo no desenho, antes de devolver qualquer tela", [declara > corpo.indexOf("const grupoDaSala = novo ?"), declara > 0 && declara < corpo.indexOf("return <"), corpo.slice(0, declara).includes("  if (!nuvemAtiva)")], [true, true, false]);
  t("o grupo vem da URL em /Sala/Nova e do banco no resto", corpo.includes('novo ? (new URLSearchParams(location.search).get("grupo") || "site") : info?.grupo'), true);
  t("toda entrada na Sala traz o grupo junto do salaId", [...corpo.matchAll(/setInfo\((?:minha \? )?\{ ([^}]*salaId[^}]*)\}/g)].map((m) => /grupo|\.\.\.info/.test(m[1])), [true, true, true]);
  t("o Mestre e quem joga perguntam pelo grupo da Sala", [pagina.includes("useState(() => vttLigado(undefined, lista.grupo))"), pagina.includes("useState(() => vttLigado(undefined, grupo))"), pagina.includes("const { cliente, retrato, modelo2, grupo } = props;")], [true, true, true]);
  t("quem joga ou assiste no modelo 2 vê o mapa", pagina.includes('const comMapa = modelo2 && vtt && ["jogador", "espectador"].includes(retrato.eu.papel);'), true);
  const esquecer = pagina.slice(pagina.indexOf("const esquecerSala ="), pagina.indexOf("function SalaFechadaDeFora"));
  t("a limpeza da Sala fechada roda sempre, por import()", [esquecer.includes('import("./sala-vtt")'), /vttLigado|if \(/.test(esquecer)], [true, false]);
}

/* ================================================================ 3. o Encontro com mapa numa lista */
{
  const CHAVE = chaveDoVtt("enc1");
  const CENA = JSON.stringify(normalizarCena(cenaCrua()));
  const montar = (grupo, inicial = {}) => {
    const arm = usar({ [CHAVE_LISTA[grupo]]: JSON.stringify([encontroDe(grupo)]), [CHAVE]: chavePronta(), "afty_cena_v1:c1": CENA, ...inicial });
    const lista = componente(() => useListaDeEncontros(grupo));
    let daLista = null;
    const enc = componente(() => useEncontro("enc1", daLista));
    return { arm, lista: () => lista.render(), enc: () => { daLista = lista.render(); return enc.render(); } };
  };
  const mover = (k) => ({ ...k, tokens: { ...k.tokens, lobo: { ...k.tokens.lobo, x: 140 } } });
  const doMapa = (arm) => arm.escritas.filter((k) => /^afty_(vtt|cena)_v1:/.test(k));
  for (const g of ["eradeouro", "eclesiastes"]) {
    naPagina("/Afty"); // a página do afty não liga a lista de outro grupo
    const a = montar(g);
    t(`${g}: abrir não liga o mapa`, [a.enc().vtt.ativo, a.enc().vtt.chave], [false, null]);
    t(`${g}: mover recusa`, a.enc().acoes.vtt(mover).erro, AV.DESLIGADO);
    for (const fazer of [(x) => x.renomear("Outra"), (x) => x.adicionarMarcador({ nome: "Duda" }), (x) => x.comecar(), (x) => x.proximoTurno?.(), (x) => x.remover("m1"), (x) => x.encerrar()]) fazer(a.enc().acoes);
    const copia = a.lista().duplicar("enc1");
    t(`${g}: duplicar copia o Encontro, sem mapa e sem aviso`, [!!copia, a.arm.dados.has(chaveDoVtt(copia.id)), a.lista().semGravar], [true, false, false]);
    a.lista().remover("enc1");
    t(`${g}: remover tira da lista`, a.lista().encontros.map((e) => e.id), [copia.id]);
    t(`${g}: a chave e a cena ficam intactas, sem uma escrita`, [a.arm.dados.get(CHAVE), a.arm.dados.get("afty_cena_v1:c1") === CENA, doMapa(a.arm)], [chavePronta(), true, []]);
  }
  for (const [nome, g, pagina, inicial] of [["afty sem chave", "afty", "/Jogador", {}], ["site sem chave", "site", "/EraDeOuro", {}], ["eradeouro com dev_vtt", "eradeouro", "/EraDeOuro", { dev_vtt: "1" }]]) {
    naPagina(pagina);
    const a = montar(g, inicial);
    t(`${nome}: abre com o mapa`, [a.enc().vtt.ativo, a.enc().vtt.tokens.lobo?.x], [true, 70]);
    t(`${nome}: mover grava`, [a.enc().acoes.vtt(mover).ok, JSON.parse(a.arm.dados.get(CHAVE)).tokens.lobo.x], [true, 140]);
    const copia = a.lista().duplicar("enc1");
    t(`${nome}: duplicar leva o mapa`, Object.keys(JSON.parse(a.arm.dados.get(chaveDoVtt(copia.id)) ?? "{}").tokens ?? {}).length, 1);
    a.lista().remover("enc1");
    t(`${nome}: remover leva a chave e deixa a cena`, [a.arm.dados.has(CHAVE), a.arm.dados.get("afty_cena_v1:c1") === CENA], [false, true]);
  }
  naPagina("/Afty");
  usar({ [CHAVE]: chavePronta() });
  t("gravar e apagar direto, pelo grupo", [gravarVttDoEncontro("enc1", mover, { grupo: "eradeouro" }).erro, apagarVttDoEncontro("enc1", { grupo: "eradeouro" }), gravarVttDoEncontro("enc1", mover, { grupo: "afty" }).ok], [AV.DESLIGADO, false, true]);
}

/* ================================================================ 4. a recuperação, pelo grupo da Sala */
const BLOCO = new Uint8Array(64).map((_, i) => (i * 31) & 255);
BLOCO.set([0x52, 0x49, 0x46, 0x46, 56, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c, 44, 0, 0, 0]);
function aRecuperar(grupo, id = SALA, enc = "enc1", cena = "c1") {
  const e = encontroDe(grupo, enc, { sala: { id, codigo: "ABCD", modelo: 2 } });
  const ativo = redutorDoEncontro(mundoDe(e, {}), { tipo: "COMECAR", rolagens: {} }).encontro;
  return {
    sala: { id, grupo, nome: `Mesa ${grupo}`, codigo: "ABCD" },
    rec: {
      documento: SL.documentoDoEncontro(ativo), encerrarPendente: true, fechadaEm: "2026-12-26T10:00:00Z", recuperadaEm: null, fichas: [],
      chaveVtt: { versao: 1, movimento: { modo: "naVez", excecoes: {} }, tokens: { lobo: { cenaId: cena, piso: "p1", x: 140, y: 70, versao: 4 } } },
      cenas: [{ cenaId: cena, versao: 2, dados: cenaCrua(cena, "Do Banco"), nevoa: {} }],
      midia: [{ caminho: `${id}/${cena}/p1/0.webp`, sha256: SHA(9), largura: 512, altura: 512 }],
    },
  };
}
function bancoDasSalas(esperando) {
  const confirmadas = [];
  const achar = (id) => esperando.find((x) => x.sala.id === id);
  return {
    confirmadas,
    sessao: async () => ({ conta: "dono", token: "tk" }), minhasSalas: async () => [], salasParaRecuperar: async () => esperando.map((x) => x.sala),
    recuperar: async (id) => clone(achar(id).rec), confirmar: async (id) => { confirmadas.push([id, localStorage.dados.has("afty_cena_v1:c1")]); },
    segredo: async () => "", membros: async () => [], operacoes: async () => [], publicas: async () => [],
  };
}
const novoDeposito = () => criarDepositoDeMidia({
  adaptador: adaptadorEmMemoria(), referencias: () => new Set(), estimar: async () => ({ quota: 1e9, usage: 0 }),
  gerar: async (_b, base) => ({ largura: base.largura, altura: base.altura, blocos: [], miniatura: null }),
});
const midiaDeMentira = { base: "https://midia.teste", baixar: async () => ({ ok: true, blob: new Blob([BLOCO]) }), remontar: async () => ({ blob: new Blob([BLOCO]), largura: 512, altura: 512 }) };
const SEM_PONTE = () => undefined;
{
  const recuperar = async (esperando, pagina, { inicial = {}, grupoDaLista = "site", ...extra } = {}) => {
    REC.esquecerParaTeste();
    usar(inicial);
    naPagina(pagina);
    const banco = bancoDasSalas(esperando);
    const deposito = novoDeposito();
    const loja = criarLojaDeCenas({ armazem: localStorage, deposito: () => deposito, estadoDoArmazem: () => undefined, ponte: SEM_PONTE });
    const lista = listaFalsa(grupoDaLista);
    const feitas = await REC.recuperarEncontrosDoCriador({ rede: banco, lista: () => lista, lojaDeCenas: () => loja, deposito, ...midiaDeMentira, ponte: SEM_PONTE, ...extra });
    const avisos = REC.estadoDaRecuperacao();
    return { feitas, banco, lista, deposito, avisos: [avisos.recuperados.map((x) => x.nome), avisos.aRecuperar.map((x) => [x.nome, x.motivo])] };
  };
  const arm = () => localStorage.dados;

  for (const pagina of ["/Jogador", "/Criatura/Encontros", "/EraDeOuro", "/Eclesiastes", "/Afty"]) {
    const r = await recuperar([aRecuperar("afty")], pagina);
    const cena = JSON.parse(arm().get("afty_cena_v1:c1") ?? "{}");
    const chave = JSON.parse(arm().get(chaveDoVtt("enc1")) ?? "{}");
    t(`Sala do afty com a pessoa em ${pagina}: cena, imagem e posição no aparelho`, [r.feitas[0].ok, cena.nome, await r.deposito.tem(cena.pisos?.[0].mapas[0].midia), chave.tokens?.lobo?.x, chave.cenaAtiva], [true, "Do Banco", true, 140, "c1"]);
    t(`${pagina}: o Encontro vai para a lista do afty, e não para a da rota`, [JSON.parse(arm().get(CHAVE_LISTA.afty) ?? "[]").map((e) => [e.id, e.status]), r.lista.encontros.length], [[["enc1", "finalizado"]], 0]);
    t(`${pagina}: confirma uma vez, com a cena já gravada, e avisa`, [r.banco.confirmadas, r.avisos], [[[SALA, true]], [["Mesa afty"], []]]);
  }
  for (const g of ["eradeouro", "eclesiastes"]) {
    const r = await recuperar([aRecuperar(g)], "/Afty", { grupoDaLista: "afty" });
    t(`Sala do ${g} com a pessoa em /Afty, sem chave: só o Finalizado, sem confirmar`, [r.feitas[0].soFinalizado, r.banco.confirmadas, arm().has("afty_cena_v1:c1"), JSON.parse(arm().get(CHAVE_LISTA[g])).length, r.avisos], [true, [], false, 1, [[], []]]);
  }
  const duas = await recuperar([aRecuperar("eradeouro"), aRecuperar("afty", "00000000-0000-4000-8000-000000000002", "enc2", "c1")], "/Jogador");
  t("as duas na mesma rodada: cada uma pelo grupo dela", [duas.feitas.map((f) => !!f.soFinalizado), duas.banco.confirmadas.map(([id]) => id.at(-1)), duas.avisos[0]], [[true, false], ["2"], ["Mesa afty"]]);
  t("a do site volta inteira, sem chave", (await recuperar([aRecuperar("site")], "/EraDeOuro", { grupoDaLista: "eradeouro" })).banco.confirmadas.length, 1);
  t("com dev_vtt a da Era de Ouro volta inteira", (await recuperar([aRecuperar("eradeouro")], "/Jogador", { inicial: { dev_vtt: "1" } })).banco.confirmadas.length, 1);
  const semNuvem = await recuperar([aRecuperar("afty")], "/Jogador", { ponte: () => ({ garantirLeitura: async () => false }) });
  t("sem a leitura da nuvem pessoal: não grava a cena nem confirma, e avisa", [semNuvem.banco.confirmadas, arm().has("afty_cena_v1:c1"), semNuvem.avisos], [[], false, [[], [["Mesa afty", REC.MOTIVOS.SEM_CONEXAO]]]]);
  const semMidia = await recuperar([aRecuperar("afty")], "/Jogador", { baixar: async () => ({ ok: false }) });
  t("sem a imagem: não confirma, e avisa em /Jogador", [semMidia.banco.confirmadas, semMidia.avisos[1]], [[], [["Mesa afty", REC.MOTIVOS.SEM_MIDIA]]]);

  // A loja única da aba, que a recuperação usa de verdade: a edição segue a página, e a cena recuperada, o grupo.
  usar();
  naPagina("/EraDeOuro");
  const unica = criarLojaDeCenas({ armazem: localStorage, deposito: novoDeposito, estadoDoArmazem: () => undefined, ponte: SEM_PONTE });
  t("a loja em /EraDeOuro recusa criar, e aceita a cena do afty recuperada", [(await unica.criar({ nome: "X" })).erro, (await unica.gravarCena(cenaCrua())).erro, (await unica.gravarCena(cenaCrua(), { grupo: "afty" })).ok], ["VTT Desligado", "VTT Desligado", true]);
  t("há uma loja só por aba", lojaDeCenasDoAparelho() === lojaDeCenasDoAparelho(), true);
  t("a rede da recuperação pede o grupo da Sala", /select\("id,codigo,grupo,/.test(fonteDe("../src/nuvem/sala-recuperacao.js")), true);
  const sql = fonteDe("../supabase/salas.sql");
  t("e o banco deixa a conta lê-lo", /grant select \(id, codigo, grupo, [^)]*\)\s+on public\.salas to authenticated/.test(sql), true);
  const adiada = fonteDe("../src/celular/usar-lista-adiada.js");
  t("o aviso na lista sai da rodada, e não da rota", [/vttLigado/.test(adiada), adiada.includes("estadoDaRecuperacao()"), /^import [^\n]*(sala-|encontros\/)/m.test(adiada)], [false, true, false]);
}

/* ================================================================ 5. a nuvem pessoal */
{
  globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  setMaxListeners(100, globalThis.document);
  globalThis.history = { state: null, replaceState() {} };
  let casos = 0;
  /* Um Supabase com as tabelas vazias e as três RPCs do mapa. `nuvem` é o que outro aparelho já subiu. */
  const supabase = (nuvem = {}, falhas = {}) => {
    const chaves = new Map(Object.entries(nuvem).map(([k, valor]) => [k, { valor, versao: 1 }]));
    const chamadas = [];
    const consulta = { select: () => consulta, gt: () => consulta, order: () => consulta, range: async () => ({ data: [], error: null }), upsert: async () => ({ error: null }) };
    const responder = (nome, a) => {
      if (nome === "ler_chaves_vtt") return { linhas: [...chaves].map(([chave, l]) => ({ chave, ...l })), lapides: [], cursor: "2026-12-26T00:00:00.000Z", mais: false };
      const linha = chaves.get(a.p_chave);
      if ((linha?.versao ?? 0) !== a.p_versao_base) return { estado: "conflito", versao: linha?.versao ?? 0, valor: linha?.valor ?? null };
      if (nome === "apagar_chave_vtt") { chaves.delete(a.p_chave); return { estado: "apagada", versao: a.p_versao_base }; }
      chaves.set(a.p_chave, { valor: a.p_valor, versao: a.p_versao_base + 1 });
      return { estado: "gravada", versao: a.p_versao_base + 1 };
    };
    return {
      chaves, chamadas, falhas,
      auth: { getSession: async () => ({ data: { session: { user: { id: "u1", email: "x" } } } }), onAuthStateChange() {} },
      from: () => consulta,
      rpc: async (nome, a) => { chamadas.push([nome, a.p_chave ?? null]); return falhas[nome] ? { data: null, error: falhas[nome] } : { data: responder(nome, a), error: null }; },
    };
  };
  const abrir = async (pagina, inicial = {}, sb = supabase()) => {
    Object.assign(Storage.prototype, PROTO); // cada abertura instala o gancho dela
    globalThis.__supabaseFalso = sb;
    usar(inicial);
    naPagina(pagina);
    const N = await import(`${SRC}nuvem/nuvem-sync.js?caso=${++casos}`);
    await N.prepararNuvem();
    return { N, sb, nomes: () => sb.chamadas.map(([n]) => n), leu: sb.chamadas.some(([n]) => n === "ler_chaves_vtt") };
  };
  definirGrupoDaPagina(null);
  const CENA = JSON.stringify(normalizarCena(cenaCrua()));
  const estadoDe = (e) => ({ nuvem_vtt_estado_v1: JSON.stringify({ usuario: "u1", cursor: null, chaves: {}, apagadas: {}, apagar: {}, ...e }) });
  const casosDeAbertura = [
    ["/Afty", {}, true], ["/afty/encontros/x", {}, true], ["/Sala/ABCD", {}, true], ["/sala/nova", {}, true],
    ["/Jogador", {}, false], ["/Criatura", {}, false], ["/", {}, false], ["/Criatura/Encontros", {}, true], ["/jogador/encontros/x", {}, true], ["/EraDeOuro/Encontros", {}, false], ["/EraDeOuro", {}, false], ["/Eclesiastes/Encontros", {}, false],
    ["/EraDeOuro", { dev_vtt: "1" }, true], ["/Jogador", { dev_vtt: "1" }, false], ["/Jogador", { "afty_cena_v1:c1": CENA }, true], ["/EraDeOuro", { [chaveDoVtt("enc1")]: chavePronta() }, true],
    ["/Jogador", estadoDe({ chaves: { "afty_cena_v1:c1": { versao: 1, hash: "x" } } }), true], ["/Jogador", estadoDe({ apagar: { "afty_cena_v1:c1": true } }), true],
    ["/Jogador", estadoDe({ apagadas: { "afty_cena_v1:c1": 2 } }), false], ["/Jogador", estadoDe({ usuario: "outra", apagar: { "afty_cena_v1:c1": true } }), false],
    ["/Afty", { armazem_migrado_aparelho_v1: "1" }, false], ["/Jogador", { "afty_cena_v1:c1": CENA, armazem_migrado_aparelho_v1: "1" }, false],
  ];
  for (const [pagina, inicial, esperado] of casosDeAbertura) t(`a nuvem do mapa em ${pagina} com ${Object.keys(inicial).join(", ") || "nada"} ${inicial.nuvem_vtt_estado_v1 ?? ""}`, (await abrir(pagina, inicial)).leu, esperado);

  const visita = await abrir("/Afty");
  t("quem só passou pelo /Afty sem mapa não paga nas outras rotas", (await abrir("/Jogador", Object.fromEntries(localStorage.dados))).leu, false);
  t("a RPC ausente cala o caminho na sessão", await (async () => {
    const a = await abrir("/Afty", { "afty_cena_v1:c1": CENA }, supabase({}, { ler_chaves_vtt: { code: "PGRST202" } }));
    return [visita.leu, a.nomes(), a.N._caminhoVttLigado(), a.N.lerEstadoNuvem().fase, localStorage.dados.get("afty_cena_v1:c1") === CENA];
  })(), [true, ["ler_chaves_vtt"], false, "pronta", true]);

  // O custo: sem conta de mapa, saber se há mapa não lê o valor de nenhuma chave a mais.
  const semMapa = await abrir("/Jogador", { fm_creatures_player_v1: "[]" });
  localStorage.lidas = [];
  semMapa.N._caminhoVttLigado();
  t("a pergunta só lê os nomes das chaves", localStorage.lidas.filter((k) => k.startsWith("fm_creatures") || k.startsWith("afty_")), []);

  // O Encontro com mapa sincronizado fora do /Afty: sobe, volta e não some.
  const fora = await abrir("/EraDeOuro", { [chaveDoVtt("enc1")]: chavePronta(), "afty_cena_v1:c1": CENA });
  t("a chave e a cena sobem de outra rota e ficam no aparelho", [[...fora.sb.chaves.keys()].sort(), localStorage.dados.get(chaveDoVtt("enc1")), localStorage.dados.get("afty_cena_v1:c1") === CENA], [["afty_cena_v1:c1", chaveDoVtt("enc1")], chavePronta(), true]);

  /* A RECUPERAÇÃO EM OUTRA ROTA COM A NUVEM DE VERDADE. Este aparelho nunca viu o mapa, e a cena de antes já está na nuvem. */
  const antiga = JSON.stringify(normalizarCena(cenaCrua("c1", "Antiga")));
  const recuperarCom = async (r) => {
    REC.esquecerParaTeste();
    const banco = bancoDasSalas([aRecuperar("afty")]);
    const deposito = novoDeposito();
    const loja = criarLojaDeCenas({ armazem: localStorage, deposito: () => deposito, estadoDoArmazem: () => undefined });
    await REC.recuperarEncontrosDoCriador({ rede: banco, lista: () => listaFalsa("site"), lojaDeCenas: () => loja, deposito, ...midiaDeMentira });
    await r.N.enviar();
    return banco;
  };
  const r1 = await abrir("/Jogador", {}, supabase({ "afty_cena_v1:c1": antiga }));
  t("antes da recuperação a nuvem do mapa está parada em /Jogador", r1.leu, false);
  const b1 = await recuperarCom(r1);
  t("lê a nuvem primeiro, e só depois grava", [r1.nomes()[0], r1.nomes().filter((n) => n === "ler_chaves_vtt").length], ["ler_chaves_vtt", 1]);
  t("a cena recuperada vence na nuvem, sem Cópia de Conflito", [JSON.parse(r1.sb.chaves.get("afty_cena_v1:c1").valor).nome, [...r1.sb.chaves.keys()].sort(), r1.N.lerAvisosVtt()], ["Do Banco", ["afty_cena_v1:c1", chaveDoVtt("enc1")], []]);
  t("e a Sala é confirmada", b1.confirmadas, [[SALA, true]]);
  const r2 = await abrir("/Jogador", {}, supabase({ "afty_cena_v1:c1": antiga }, { ler_chaves_vtt: { code: "08006", message: "rede" } }));
  const b2 = await recuperarCom(r2);
  t("a nuvem fora do ar: nada é confirmado, gravado nem enviado", [b2.confirmadas, localStorage.dados.has("afty_cena_v1:c1"), r2.nomes().includes("gravar_chave_vtt")], [[], false, false]);

  /* ENTRAR NOS ENCONTROS POR DENTRO DO SITE: a abertura em /Criatura não leu, a entrada lê uma vez, grava e avisa esta aba. */
  const avisadas = [];
  globalThis.StorageEvent = class extends Event { constructor(tipo, d) { super(tipo); Object.assign(this, d); } };
  const ouvir = (e) => avisadas.push([e.key, e.newValue === antiga]);
  globalThis.window.addEventListener("storage", ouvir);
  const r4 = await abrir("/Criatura", {}, supabase({ "afty_cena_v1:c1": antiga }));
  localStorage.setItem("fm_creatures_v1", "[]");
  await r4.N.enviar();
  t("no Criador, abrir e gravar uma ficha não chama o mapa", r4.nomes(), []);
  naPagina("/Criatura/Encontros");
  await Promise.all([r4.N.garantirLeituraVtt(), r4.N.garantirLeituraVtt()]);
  await r4.N.garantirLeituraVtt();
  t("a entrada nos Encontros lê uma vez, grava a cena e avisa a tela", [r4.nomes(), localStorage.dados.get("afty_cena_v1:c1") === antiga, avisadas], [["ler_chaves_vtt"], true, [["afty_cena_v1:c1", true]]]);
  naPagina("/Criatura");
  localStorage.setItem("fm_creatures_v1", "[ ]");
  await r4.N.enviar();
  t("de volta ao Criador nada relê", r4.nomes(), ["ler_chaves_vtt"]);
  // Apagar depois da leitura vai com a versão certa, e a chave não volta por conflito.
  r4.N.apagarChaveVtt("afty_cena_v1:c1");
  await r4.N.enviar();
  t("apagar depois da entrada apaga de verdade", [r4.sb.chaves.size, localStorage.dados.has("afty_cena_v1:c1"), r4.N.lerAvisosVtt()], [0, false, []]);
  globalThis.window.removeEventListener("storage", ouvir);
  delete globalThis.StorageEvent;
  const app = fonteDe("../src/App.jsx");
  t("o App lê na tela de Encontro, com o grupo, e nunca pela lista montada no ocioso", [app.includes("useMapaDaNuvem(nosEncontros && vttLigado(undefined, grupoDaRota(rotaId)))"), /garantirLeitura|useMapaDaNuvem/.test(fonteDe("../src/celular/usar-lista-adiada.js"))], [true, false]);

  // Sem passar pela recuperação: a chave que nasce no meio da sessão também espera a leitura.
  const r3 = await abrir("/Jogador", {}, supabase({ "afty_cena_v1:c9": antiga }));
  localStorage.setItem("afty_cena_v1:c1", CENA);
  await r3.N.enviar();
  t("o envio que liga no meio da sessão lê antes de gravar", r3.nomes(), ["ler_chaves_vtt", "gravar_chave_vtt"]);
  Object.assign(Storage.prototype, PROTO);
}

/* ================================================================ 6. a varredura do código */
{
  /* Quem pode perguntar, quantas vezes e por quê. `grupo` passa o grupo que conhece. `pagina` não sabe o grupo e vale o da página.
     Uso novo entra aqui com o motivo. Quem conhece a lista ou a Sala PASSA o grupo. */
  const PERMITIDOS = {
    "App.jsx": [1, "grupo", "a leitura das chaves do mapa na entrada dos Encontros"],
    "nuvem/SalaPagina.jsx": [2, "grupo", "o Mestre e quem joga, pelo grupo da Sala"],
    "nuvem/sala-encontro.js": [4, "grupo", "as macros, a abertura e o mapa dela, pelo grupo da lista"],
    "nuvem/sala-recuperacao.js": [2, "grupo", "pelo grupo da Sala recuperada, com a pessoa em qualquer rota"],
    "nuvem/sala-ui/TelaDoJogador.jsx": [1, "grupo", "as reações, pelo grupo da Sala"],
    "systems/afty/encontros/telas/EncontroTela.jsx": [2, "grupo", "as reações e as macros da Sala, pelo grupo da lista"],
    "systems/afty/encontros/usar-encontro.js": [4, "grupo", "gravar, apagar e o gancho, pelo grupo da lista"],
    "systems/afty/encontros/usar-lista-encontros.js": [1, "grupo", "duplicar com o mapa"],
    "systems/afty/encontros/vtt/cena-loja.js": [1, "grupo", "a página nas edições, o grupo da Sala na recuperação"],
    "systems/afty/encontros/vtt/pacote.js": [2, "grupo", "o grupo em que o pacote entra"],
    "systems/afty/encontros/vtt/ferramentas/paredes-e-luzes.js": [1, "pagina", "folha funda do mapa, já aberto"],
    "systems/afty/encontros/vtt/ferramentas/visao.js": [2, "pagina", "folha funda do mapa, já aberto"],
    "systems/afty/encontros/vtt/telas/MapaDoEncontro.jsx": [1, "pagina", "a porta do mapa"],
  };
  const raiz = new URL("../src/", import.meta.url);
  const achados = {};
  const semGrupo = {};
  const leemAChave = [];
  for (const f of readdirSync(raiz, { recursive: true }).map((x) => String(x).replaceAll("\\", "/")).filter((x) => /\.jsx?$/.test(x)).sort()) {
    if (f === "systems/afty/encontros/rota-encontros.js") continue; // onde a regra mora
    const codigo = readFileSync(new URL(f, raiz), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
    // Conta o nome inteiro fora de import e reexportação: apelido, referência solta e chamada caem todos aqui.
    const corpo = codigo.replace(/^\s*(import|export)\s*\{[^}]*\}\s*from[^\n]*/gm, (m) => (/vttLigado\s+as\b/.test(m) ? m : ""));
    const usos = corpo.match(/\bvttLigado\b/g)?.length ?? 0;
    if (usos) achados[f] = usos;
    if (/vttLigado\((undefined|armazem|opcoes\.armazem)?\)/.test(corpo)) semGrupo[f] = true;
    if (/["'`]dev_vtt["'`]|CHAVE_DEV_VTT/.test(corpo)) leemAChave.push(f);
  }
  t("vttLigado só nos arquivos permitidos, na conta certa", achados, Object.fromEntries(Object.keys(PERMITIDOS).sort().map((f) => [f, PERMITIDOS[f][0]])));
  t("e só as folhas perguntam sem dizer o grupo", Object.keys(semGrupo).sort(), Object.keys(PERMITIDOS).filter((f) => PERMITIDOS[f][1] === "pagina").sort());
  t("ninguém lê a chave dev_vtt por fora da regra", leemAChave, []);
  t("todo permitido tem motivo", Object.values(PERMITIDOS).every(([, , motivo]) => motivo.length > 10), true);
}

console.log(bad.length ? `FALHAS (${bad.length} de ${ok + bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(bad.length ? 1 : 0); // o gancho da nuvem deixa um envio agendado

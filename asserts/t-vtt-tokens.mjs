/* VTT dos Encontros, T-13 (2026-12-09): os tokens ligados aos combatentes, todas as ações do VTT no redutor e o menu
   do token. Plano PLANO-VTT-GRIMORIO-v1.2, seções 1.8, 2.4, 4.4 (C-01 e C-09), 4.5 e 4.6, e DR-10. O que se prende:
   1. O redutor do VTT (`redutorDoVtt`, `aplicarAcaoDoVtt`, `passoDoVtt` em encontros/redutor.js): cada ação, a mesma
      chave quando nada muda, as recusas com o texto do aviso, `versaoEsperada`, a trilha (C-09) com o reenvio que não
      duplica, o Desfazer do movimento com a precondição de valor, `TROCAR_PISO`, avulsos e `CONFIGURAR_VTT`. As duas
      listas de ações (Encontro e VTT) sem nome em comum, e cada redutor ignorando as ações do outro.
   2. O passo do gancho (`aplicarNoVtt`, T-04) sobre as ações: versão, remoção e recolocação.
   3. vtt/tokens.js: a bandeja (sem token e cena que não existe mais), o piso, a pegada da DR-10, e o token montado do
      combatente de agora (nome, Abatido, Vida, lado, ordem da iniciativa).
   4. O gancho de verdade (`useEncontro` com `useListaDeEncontros`), sobre um `react` de mentira copiado de
      t-vtt-preserva: lista e mapa no mesmo estado (Remover tira o token, Abatido aparece, Levantar Todos), Voltar Turno
      e o Desfazer do Mestre não movem token, combatente sem token vai para a bandeja, Tirar da Cena, o reforço que
      pede iniciativa e o aviso da recusa.
   5. O menu do token (vtt/menu/): papéis, o que nunca vale some, o que não dá agora fica Indisponível, Ações primeiro na vez, o encaixe de T-34 e os textos. */
import { register } from "node:module";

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
const TRAVESSAO = String.fromCharCode(0x2014);
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

/* ---------- o React de mentira (cópia do de t-vtt-preserva) ---------- */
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

globalThis.window = new EventTarget();
setMaxListeners(100, globalThis.window);
class Armazem {
  constructor(inicial = {}) { this.dados = new Map(Object.entries(inicial)); this.escritas = []; }
  getItem(k) { return this.dados.has(k) ? this.dados.get(k) : null; }
  setItem(k, v) { this.escritas.push(["set", k]); this.dados.set(k, String(v)); }
  removeItem(k) { this.escritas.push(["remove", k]); this.dados.delete(k); }
  key(i) { return [...this.dados.keys()][i] ?? null; }
  get length() { return this.dados.size; }
}
globalThis.localStorage = new Armazem();

/* ---------- os módulos ---------- */
const SRC = new URL("../src/", import.meta.url);
const ENC = new URL("systems/afty/encontros/", SRC);
const VTT = new URL("vtt/", ENC);
await import(new URL("systems/afty/afty-derive.js", SRC).href);
const M = await import(new URL("modelo.js", ENC).href);
const RED = await import(new URL("redutor.js", ENC).href);
const TK = await import(new URL("tokens.js", VTT).href);
const C = await import(new URL("contrato-chave.js", VTT).href);
const SALA = await import(new URL("contrato-sala.js", VTT).href);
const MENU = await import(new URL("menu/menu-do-token.js", VTT).href);
const U = await import(new URL("usar-encontro.js", ENC).href);
const { default: useListaDeEncontros } = await import(new URL("usar-lista-encontros.js", ENC).href);
const { CHAVE_LISTA } = await import(new URL("listas.js", ENC).href);
const { redutorDoVtt: RV, aplicarAcaoDoVtt: AA, passoDoVtt, podeDesfazerMovimento, ACOES_DO_VTT, ACOES_DO_REDUTOR, AVISOS_DO_VTT: AV } = RED;
const { default: useEncontro, aplicarNoVtt } = U;

const ID = "enc_t13";
const KEY = C.chaveDoVtt(ID);
const vazia = () => C.criarChaveVtt(ID);
const comTokens = (tokens) => C.normalizarChaveVtt({ encontroId: ID, tokens });
const pos = (x, y, extra = {}) => ({ cenaId: "c1", piso: null, x, y, ...extra });
const erro = (k, acao, ctx) => AA(k, acao, ctx).erro ?? null;

/* ============================================================ */
/* 1. O REDUTOR DO VTT                                           */
/* ============================================================ */
{
  t("as ações do plano estão todas no redutor", ["COLOCAR_TOKEN", "MOVER_TOKEN", "TIRAR_TOKEN", "TROCAR_CENA", "TROCAR_PISO", "CONFIGURAR_VTT"]
    .every((a) => ACOES_DO_VTT.includes(a)), true);
  t("e as de T-13 para as vizinhas", ["AJUSTAR_TOKEN", "DESFAZER_MOVIMENTO", "COLOCAR_AVULSO", "MOVER_AVULSO", "AJUSTAR_AVULSO", "TIRAR_AVULSO"]
    .every((a) => ACOES_DO_VTT.includes(a)), true);
  t("nenhum nome em comum entre as ações do Encontro e as do VTT", ACOES_DO_VTT.filter((a) => ACOES_DO_REDUTOR.includes(a)), []);
  const mundo = RED.mundoDe({ ...M.criarEncontro({ id: ID }), combatentes: [M.criarMarcador({ nome: "Ana", id: "a" })] });
  t("o redutor do Encontro ignora toda ação do VTT (o mesmo mundo)", ACOES_DO_VTT.every((tipo) => RED.redutorDoEncontro(mundo, { tipo, id: "a", cenaId: "c1", x: 1, y: 1 }) === mundo), true);
  const k0 = vazia();
  t("o redutor do VTT ignora toda ação do Encontro (a mesma chave)", ACOES_DO_REDUTOR.every((tipo) => RV(k0, { tipo, id: "a" }) === k0), true);
  t("ação desconhecida: a mesma chave e o aviso", [RV(k0, { tipo: "VOAR" }) === k0, erro(k0, { tipo: "VOAR" })], [true, AV.ACAO_DESCONHECIDA]);
  t("sem chave não há o que aplicar", erro(null, { tipo: "TROCAR_CENA", cenaId: "c1" }), AV.MAPA_INDISPONIVEL);
  t("Movido por Outra Pessoa tem o texto do contrato da Sala", AV.MOVIDO_POR_OUTRA_PESSOA, SALA.RECUSAS.MOVIDO_POR_OUTRA_PESSOA);

  // COLOCAR_TOKEN
  const enc = { ...M.criarEncontro({ id: ID }), combatentes: [M.criarMarcador({ nome: "Ana", id: "a" }), M.criarMarcador({ nome: "Bia", id: "b" })] };
  const ctx = { encontro: enc };
  let r = AA(k0, { tipo: "COLOCAR_TOKEN", id: "a", cenaId: "c1", x: 10.123, y: 20 }, ctx);
  t("Colocar põe o token na cena, no primeiro piso, com duas casas", [r.ok, r.chave.tokens.a], [true, { cenaId: "c1", piso: null, x: 10.12, y: 20, elevacao: 0, escondido: false, tamanhoManual: null, luzId: null, versao: 0 }]);
  t("a chave que sai continua normalizada (normalizar de novo dá o mesmo)", JSON.stringify(C.normalizarChaveVtt(r.chave)), JSON.stringify(r.chave));
  t("a chave de entrada não muda", k0.tokens, {});
  let k1 = r.chave;
  t("Colocar no mesmo lugar não muda nada (a mesma chave)", RV(k1, { tipo: "COLOCAR_TOKEN", id: "a", cenaId: "c1", x: 10.12, y: 20 }, ctx) === k1, true);
  t("Colocar com ajustes", AA(k0, { tipo: "COLOCAR_TOKEN", id: "b", cenaId: "c1", piso: "p2", x: 1, y: 2, escondido: true, elevacao: 3, tamanhoManual: "grande" }, ctx).chave.tokens.b,
    { cenaId: "c1", piso: "p2", x: 1, y: 2, elevacao: 3, escondido: true, tamanhoManual: "grande", luzId: null, versao: 0 });
  t("Colocar quem não está no Encontro recusa", erro(k0, { tipo: "COLOCAR_TOKEN", id: "zz", cenaId: "c1", x: 1, y: 1 }, ctx), AV.COMBATENTE_AUSENTE);
  t("Colocar sem cena recusa", erro(k0, { tipo: "COLOCAR_TOKEN", id: "a", x: 1, y: 1 }, ctx), AV.POSICAO_INVALIDA);
  t("Colocar sem posição recusa", erro(k0, { tipo: "COLOCAR_TOKEN", id: "a", cenaId: "c1", x: "1", y: 1 }, ctx), AV.POSICAO_INVALIDA);
  t("Colocar com __proto__ de id recusa", erro(k0, { tipo: "COLOCAR_TOKEN", id: "__proto__", cenaId: "c1", x: 1, y: 1 }, ctx), AV.COMBATENTE_AUSENTE);
  t("Colocar com ajuste inválido recusa", erro(k0, { tipo: "COLOCAR_TOKEN", id: "a", cenaId: "c1", x: 1, y: 1, tamanhoManual: "gigante" }, ctx), AV.AJUSTE_INVALIDO);
  t("sem o Encontro no contexto, quem decide o órfão é o gancho", AA(k0, { tipo: "COLOCAR_TOKEN", id: "zz", cenaId: "c1", x: 1, y: 1 }).ok, true);

  // MOVER_TOKEN e a trilha
  k1 = { ...k1, tokens: { ...k1.tokens, a: { ...k1.tokens.a, piso: "p1", elevacao: 2, escondido: true, versao: 4 } } };
  r = AA(k1, { tipo: "MOVER_TOKEN", id: "a", x: 40, y: 20 }, ctx);
  t("Mover muda só a posição, com o piso de agora", r.chave.tokens.a, { cenaId: "c1", piso: "p1", x: 40, y: 20, elevacao: 2, escondido: true, tamanhoManual: null, luzId: null, versao: 4 });
  t("Mover sem movimento não entra na trilha", r.chave.trilha, []);
  t("Mover para o mesmo lugar devolve a mesma chave", RV(k1, { tipo: "MOVER_TOKEN", id: "a", x: 10.12, y: 20 }, ctx) === k1, true);
  t("Mover para outra cena vai para o primeiro piso dela", AA(k1, { tipo: "MOVER_TOKEN", id: "a", cenaId: "c2", x: 1, y: 1 }, ctx).chave.tokens.a.piso, null);
  t("Mover com o piso dito", AA(k1, { tipo: "MOVER_TOKEN", id: "a", cenaId: "c2", piso: "q", x: 1, y: 1 }, ctx).chave.tokens.a.piso, "q");
  t("Mover quem não tem token recusa", erro(k1, { tipo: "MOVER_TOKEN", id: "b", x: 1, y: 1 }, ctx), AV.FORA_DO_MAPA);
  t("Mover o token de quem saiu do Encontro recusa", erro(k1, { tipo: "MOVER_TOKEN", id: "a", x: 1, y: 1 }, { encontro: { ...enc, combatentes: [] } }), AV.COMBATENTE_AUSENTE);
  t("versaoEsperada igual passa", AA(k1, { tipo: "MOVER_TOKEN", id: "a", x: 5, y: 5, versaoEsperada: 4 }, ctx).ok, true);
  t("versaoEsperada diferente: Movido por Outra Pessoa", erro(k1, { tipo: "MOVER_TOKEN", id: "a", x: 5, y: 5, versaoEsperada: 3 }, ctx), AV.MOVIDO_POR_OUTRA_PESSOA);
  t("piso que não é id recusa", erro(k1, { tipo: "MOVER_TOKEN", id: "a", piso: 3, x: 5, y: 5 }, ctx), AV.POSICAO_INVALIDA);

  const mov = { opId: "op1", caminho: [[10, 20], [40, 20]], custoM: 4.5, autor: { conta: "u1", papel: "mestre" }, modo: "livre", em: 1000 };
  r = AA(k1, { tipo: "MOVER_TOKEN", id: "a", x: 40, y: 20, movimento: mov }, ctx);
  const m1 = r.chave.trilha[0];
  t("com movimento, a trilha ganha o C-09 com de e para daqui", [m1.opId, m1.tokenId, m1.de, m1.para, m1.custoM, m1.desfeito, m1.autor.papel],
    ["op1", "a", { cenaId: "c1", piso: "p1", x: 10.12, y: 20 }, { cenaId: "c1", piso: "p1", x: 40, y: 20 }, 4.5, false, "mestre"]);
  const k2 = r.chave;
  t("o reenvio do mesmo opId não move de novo (a mesma chave)", RV(k2, { tipo: "MOVER_TOKEN", id: "a", x: 90, y: 90, movimento: mov }, ctx) === k2, true);
  t("movimento com caminho acima do teto recusa", erro(k1, { tipo: "MOVER_TOKEN", id: "a", x: 40, y: 20, movimento: { ...mov, opId: "op9", caminho: Array.from({ length: C.CAMINHO_MAX + 1 }, (_, i) => [i, i]) } }, ctx), AV.MOVIMENTO_INVALIDO);
  t("movimento sem opId recusa", erro(k1, { tipo: "MOVER_TOKEN", id: "a", x: 40, y: 20, movimento: { custoM: 1 } }, ctx), AV.MOVIMENTO_INVALIDO);
  const k3 = AA(k2, { tipo: "MOVER_TOKEN", id: "a", x: 70, y: 20, movimento: { ...mov, opId: "op2" } }, ctx).chave;
  t("a trilha guarda o mais novo primeiro", k3.trilha.map((m) => m.opId), ["op2", "op1"]);

  // DESFAZER_MOVIMENTO
  t("Desfazer o mais novo: volta ao de, marca desfeito", (() => { const d = AA(k3, { tipo: "DESFAZER_MOVIMENTO", opId: "op2" }, ctx); return [d.ok, d.chave.tokens.a.x, d.chave.trilha[0].desfeito, d.chave.trilha[1].desfeito]; })(), [true, 40, true, false]);
  t("Desfazer o mais velho com o token já movido depois: Token Mudou", [podeDesfazerMovimento(k3, "op1").erro, erro(k3, { tipo: "DESFAZER_MOVIMENTO", opId: "op1" }, ctx)], [AV.TOKEN_MUDOU, AV.TOKEN_MUDOU]);
  const desfeito = RV(k3, { tipo: "DESFAZER_MOVIMENTO", opId: "op2" }, ctx);
  t("o segundo Desfazer do mesmo movimento não faz nada", erro(desfeito, { tipo: "DESFAZER_MOVIMENTO", opId: "op2" }, ctx), AV.NADA_A_DESFAZER);
  t("e daí o mais velho desfaz", RV(desfeito, { tipo: "DESFAZER_MOVIMENTO", opId: "op1" }, ctx).tokens.a.x, 10.12);
  t("Desfazer sem o token no mapa", erro({ ...k3, tokens: {} }, { tipo: "DESFAZER_MOVIMENTO", opId: "op2" }, ctx), AV.FORA_DO_MAPA);
  t("Desfazer opId que não existe", podeDesfazerMovimento(k3, "nada"), { pode: false, erro: AV.NADA_A_DESFAZER });

  // TIRAR_TOKEN
  const k4 = comTokens({ a: pos(1, 1), b: pos(2, 2) });
  t("Tirar tira só o token", Object.keys(RV(k4, { tipo: "TIRAR_TOKEN", id: "a" }).tokens), ["b"]);
  t("Tirar vários de uma vez", Object.keys(RV(k4, { tipo: "TIRAR_TOKEN", ids: ["a", "b", "zz"] }).tokens), []);
  t("Tirar quem não tem token: a mesma chave", RV(k4, { tipo: "TIRAR_TOKEN", id: "zz" }) === k4, true);
  t("Tirar com versaoEsperada errada recusa", erro(k4, { tipo: "TIRAR_TOKEN", id: "a", versaoEsperada: 7 }), AV.MOVIDO_POR_OUTRA_PESSOA);

  // AJUSTAR_TOKEN
  r = AA(k4, { tipo: "AJUSTAR_TOKEN", id: "a", campos: { escondido: true, elevacao: 4.5, tamanhoManual: "enorme", luzId: "luz1" } });
  t("Ajustar: Esconder, Elevação, Tamanho Manual e a luz presa", [r.chave.tokens.a.escondido, r.chave.tokens.a.elevacao, r.chave.tokens.a.tamanhoManual, r.chave.tokens.a.luzId, r.chave.tokens.a.x], [true, 4.5, "enorme", "luz1", 1]);
  t("Ajustar vários", Object.values(RV(k4, { tipo: "AJUSTAR_TOKEN", ids: ["a", "b"], campos: { escondido: true } }).tokens).map((x) => x.escondido), [true, true]);
  t("Ajustar sem mudar: a mesma chave", RV(k4, { tipo: "AJUSTAR_TOKEN", id: "a", campos: { escondido: false } }) === k4, true);
  t("Tamanho Manual null volta ao do motor", RV(r.chave, { tipo: "AJUSTAR_TOKEN", id: "a", campos: { tamanhoManual: null } }).tokens.a.tamanhoManual, null);
  for (const [nome, campos] of [["posição", { x: 9 }], ["cena", { cenaId: "c9" }], ["piso", { piso: "p9" }], ["versão", { versao: 99 }], ["Tamanho desconhecido", { tamanhoManual: "gigante" }],
    ["elevação que não é número", { elevacao: "3" }], ["Esconder que não é sim ou não", { escondido: 1 }], ["luz __proto__", { luzId: "__proto__" }], ["nada", {}]]) {
    t(`Ajustar recusa ${nome}`, erro(k4, { tipo: "AJUSTAR_TOKEN", id: "a", campos }), AV.AJUSTE_INVALIDO);
  }
  t("Ajustar quem não tem token recusa", erro(k4, { tipo: "AJUSTAR_TOKEN", id: "zz", campos: { escondido: true } }), AV.FORA_DO_MAPA);

  // TROCAR_CENA
  t("Trocar a cena ativa", RV(k4, { tipo: "TROCAR_CENA", cenaId: "c2" }).cenaAtiva, "c2");
  t("Trocar para a mesma: a mesma chave", RV({ ...k4, cenaAtiva: "c2" }, { tipo: "TROCAR_CENA", cenaId: "c2" }).cenaAtiva, "c2");
  t("Trocar para nenhuma", RV({ ...k4, cenaAtiva: "c2" }, { tipo: "TROCAR_CENA", cenaId: null }).cenaAtiva, null);
  t("Trocar a cena não move token", RV(k4, { tipo: "TROCAR_CENA", cenaId: "c2" }).tokens, k4.tokens);
  t("cena inválida recusa", erro(k4, { tipo: "TROCAR_CENA", cenaId: 3 }), AV.CENA_INVALIDA);

  // TROCAR_PISO
  r = AA(k4, { tipo: "TROCAR_PISO", ids: ["a", "b"], piso: "p2" }, { encontro: enc });
  t("Trocar o piso de vários, cada um no mesmo x e y", [r.chave.tokens.a.piso, r.chave.tokens.a.x, r.chave.tokens.b.piso, r.chave.tokens.b.y], ["p2", 1, "p2", 2]);
  t("com posições de chegada", (() => { const k = RV(k4, { tipo: "TROCAR_PISO", ids: ["a", "b"], piso: "p2", posicoes: { a: { x: 50, y: 60 } } }); return [k.tokens.a.x, k.tokens.a.y, k.tokens.b.x]; })(), [50, 60, 2]);
  t("um só, com x e y e o movimento na trilha", (() => { const k = RV(k4, { tipo: "TROCAR_PISO", id: "a", piso: "p2", x: 7, y: 8, movimento: { opId: "esc1" } }); return [k.tokens.a.x, k.trilha[0].para.piso, k.trilha[0].de.piso]; })(), [7, "p2", null]);
  t("Trocar o piso não muda a cena", RV(k4, { tipo: "TROCAR_PISO", id: "a", piso: "p2" }).tokens.a.cenaId, "c1");
  t("Trocar para o piso em que já está: a mesma chave", RV(k4, { tipo: "TROCAR_PISO", id: "a", piso: null }) === k4, true);
  t("piso ausente recusa", erro(k4, { tipo: "TROCAR_PISO", id: "a" }), AV.POSICAO_INVALIDA);
  t("token fora do mapa recusa tudo", erro(k4, { tipo: "TROCAR_PISO", ids: ["a", "zz"], piso: "p2" }), AV.FORA_DO_MAPA);

  // Avulsos
  const sha = "a".repeat(64);
  r = AA(k4, { tipo: "COLOCAR_AVULSO", avulso: { id: "av1", cenaId: "c1", x: 3, y: 4, midia: sha, nome: "Baú" } });
  t("Colocar avulso", r.chave.avulsos.map((a) => [a.id, a.x, a.midia, a.escala]), [["av1", 3, sha, 1]]);
  const k5 = r.chave;
  t("Mover avulso", RV(k5, { tipo: "MOVER_AVULSO", id: "av1", x: 30, y: 40 }).avulsos[0].x, 30);
  t("Ajustar avulso", RV(k5, { tipo: "AJUSTAR_AVULSO", id: "av1", campos: { nome: "Arca", escala: 2 } }).avulsos[0].nome, "Arca");
  t("Ajustar avulso com campo de fora recusa", erro(k5, { tipo: "AJUSTAR_AVULSO", id: "av1", campos: { x: 9 } }), AV.AJUSTE_INVALIDO);
  t("Tirar avulso", RV(k5, { tipo: "TIRAR_AVULSO", id: "av1" }).avulsos, []);
  t("avulso inválido recusa", erro(k4, { tipo: "COLOCAR_AVULSO", avulso: { id: "av1", x: 1, y: 1 } }), AV.AVULSO_INVALIDO);
  t("avulso ausente recusa", erro(k4, { tipo: "MOVER_AVULSO", id: "nada", x: 1, y: 1 }), AV.AVULSO_AUSENTE);
  t("o mesmo avulso de novo: a mesma chave", RV(k5, { tipo: "COLOCAR_AVULSO", avulso: k5.avulsos[0] }) === k5, true);

  // CONFIGURAR_VTT
  r = AA(k0, { tipo: "CONFIGURAR_VTT", movimento: { modo: "livre", diagonal: "alternada", excecoes: { a: "aprovacao" } } });
  t("Configurar o movimento da mesa", [r.chave.movimento.modo, r.chave.movimento.diagonal, r.chave.movimento.limitar, r.chave.movimento.excecoes], ["livre", "alternada", "nao", { a: "aprovacao" }]);
  t("null tira a exceção", RV(r.chave, { tipo: "CONFIGURAR_VTT", movimento: { excecoes: { a: null } } }).movimento.excecoes, {});
  r = AA(k0, { tipo: "CONFIGURAR_VTT", automacao: { pausada: true, itens: { alvosPeloMapa: "sugerir" }, excecoes: { a: { uso1: "desligado" } } }, visao: { revelarAoSerVisto: "automatico", compartilhadaEntreJogadores: false } });
  t("Configurar automação e visão", [r.chave.automacao, r.chave.visao], [{ pausada: true, itens: { alvosPeloMapa: "sugerir" }, excecoes: { a: { uso1: "desligado" } } }, { revelarAoSerVisto: "automatico", compartilhadaEntreJogadores: false }]);
  t("tirar a última exceção de um uso tira o combatente", RV(r.chave, { tipo: "CONFIGURAR_VTT", automacao: { excecoes: { a: { uso1: null } } } }).automacao.excecoes, {});
  t("o mesmo valor: a mesma chave", RV(k0, { tipo: "CONFIGURAR_VTT", movimento: { modo: "naVez" } }) === k0, true);
  for (const [nome, acao] of [["modo desconhecido", { movimento: { modo: "voar" } }], ["campo desconhecido", { movimento: { velocidade: 3 } }],
    ["seção desconhecida", { grade: { tipo: "hex" } }], ["sem seção", {}], ["pausa que não é sim ou não", { automacao: { pausada: "sim" } }],
    ["item com modo desconhecido", { automacao: { itens: { x: "talvez" } } }], ["id __proto__", { movimento: { excecoes: JSON.parse("{\"__proto__\":\"livre\"}") } }],
    ["exceção sem uso", { automacao: { excecoes: { a: "sugerir" } } }]]) {
    t(`Configurar recusa ${nome}`, erro(k0, { tipo: "CONFIGURAR_VTT", ...acao }), AV.CONFIGURACAO_INVALIDA);
  }
  t("a recusa não muda nada", JSON.stringify(k0), JSON.stringify(vazia()));

  // passoDoVtt
  t("passoDoVtt devolve a chave nova", passoDoVtt({ tipo: "TROCAR_CENA", cenaId: "c1" })(k0, {}).cenaAtiva, "c1");
  t("passoDoVtt lança o texto do aviso", (() => { try { passoDoVtt({ tipo: "MOVER_TOKEN", id: "a", x: 1, y: 1 })(k0, {}); return null; } catch (e) { return e.message; } })(), AV.FORA_DO_MAPA);
  t("os avisos em Title Case, sem ponto e vírgula nem travessão", Object.values(AV).filter((s) => (s.includes(";") || s.includes(TRAVESSAO)) || !/^[A-ZÀ-Ú]/.test(s)), []);
}

/* ============================================================ */
/* 2. AS AÇÕES PELO PASSO DO GANCHO (T-04)                       */
/* ============================================================ */
{
  const ids = ["a", "b"];
  const enc = { ...M.criarEncontro({ id: ID }), combatentes: ids.map((id) => M.criarMarcador({ nome: id, id })) };
  const passo = (acao) => (k) => RV(k, acao, { encontro: enc });
  const agora = () => 2000;
  let r = aplicarNoVtt(null, passo({ tipo: "COLOCAR_TOKEN", id: "a", cenaId: "c1", x: 1, y: 1 }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("Colocar pelo gancho cria a chave e o token nasce na versão 1", [r.ok, r.chave.tokens.a.versao], [true, 1]);
  r = aplicarNoVtt(r.texto, passo({ tipo: "MOVER_TOKEN", id: "a", x: 9, y: 1 }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("Mover sobe a versão", r.chave.tokens.a.versao, 2);
  const antesDeTirar = r.texto;
  r = aplicarNoVtt(r.texto, passo({ tipo: "TIRAR_TOKEN", id: "a" }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("Tirar grava a remoção com a versão seguinte", [r.chave.tokens.a, r.chave.removidos], [undefined, { a: { versao: 3, em: 2000 } }]);
  r = aplicarNoVtt(r.texto, passo({ tipo: "COLOCAR_TOKEN", id: "a", cenaId: "c1", x: 5, y: 5 }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("recolocar da bandeja nasce depois da remoção e a apaga", [r.chave.tokens.a.versao, r.chave.removidos], [4, undefined]);
  r = aplicarNoVtt(antesDeTirar, passo({ tipo: "MOVER_TOKEN", id: "a", x: 9, y: 1 }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("ação que não muda nada não grava", [r.ok, r.mudou], [true, false]);
  r = aplicarNoVtt(antesDeTirar, passoDoVtt({ tipo: "MOVER_TOKEN", id: "b", x: 1, y: 1 }), { encontroId: ID, idsDosCombatentes: ids, agora });
  t("a recusa do passo vira o erro do gancho", [r.ok, r.erro], [false, AV.FORA_DO_MAPA]);
}

/* ============================================================ */
/* 3. vtt/tokens.js                                              */
/* ============================================================ */
const cena = { id: "c1", grade: { metrosPorCelula: 1.5 }, pisos: [{ id: "p1", ordem: 0 }, { id: "p2", ordem: 1 }] };
{
  const P = TK.PEGADA_EM_QUADRADOS;
  t("a pegada da DR-10: Médio 1, Grande 2 por 2, Enorme 3 por 3", [P.medio, P.grande, P.enorme], [1, 2, 3]);
  t("Minúsculo e Pequeno ocupam um quadrado", [P.minusculo, P.pequeno], [1, 1]);
  t("Colossal em 6 por 6, pelos 9 m do livro (autor, 2026-12-09)", P.colossal, 6);
  t("todo tamanho do contrato tem pegada", TK.TAMANHOS.filter((x) => !TK.tamanhoTemPegada(x)), []);
  const L = TK.ladoEmQuadrados;
  t("o lado pelo tamanho do motor", L({ espaco: { tamanho: "grande", metrosOcupados: 3 } }), 2);
  t("o Tamanho Manual vence o do motor", L({ tamanhoManual: "enorme", espaco: { tamanho: "medio", metrosOcupados: 1.5 } }), 3);
  t("Colossal do motor: 6 por 6", L({ espaco: { tamanho: "colossal", metrosOcupados: 9 } }), 6);
  t("tamanho nulo com metros usa os metros", L({ espaco: { tamanho: null, metrosOcupados: 3 }, metrosPorCelula: 1.5 }), 2);
  t("nada conhecido: um quadrado, só para desenhar", [L({}), L({ espaco: { tamanho: null, metrosOcupados: null } })], [1, 1]);
  t("Colossal manual vence o Médio do motor", L({ tamanhoManual: "colossal", espaco: { tamanho: "medio", metrosOcupados: 1.5 } }), 6);

  t("o primeiro piso vale para o token sem piso", [TK.estaNoPiso(pos(1, 1), cena, null), TK.estaNoPiso(pos(1, 1), cena, "p1"), TK.estaNoPiso(pos(1, 1), cena, "p2")], [true, true, false]);
  t("piso explícito apagado fica fora do primeiro", TK.estaNoPiso(pos(1, 1, { piso: "sumiu" }), cena, "p1"), false);
  t("outra cena não está no piso", TK.estaNoPiso({ ...pos(1, 1), cenaId: "c2" }, cena, null), false);

  const ana = M.criarMarcador({ nome: "Ana", id: "a", pvMax: 20 });
  const bia = { ...M.criarMarcador({ nome: "Bia", id: "b", lado: "inimigo" }), iniciativa: { rolagem: 15, mod: 0, total: 15, manual: false } };
  const cid = M.criarMarcador({ nome: "Cid", id: "c" });
  const dan = M.criarMarcador({ nome: "Dan", id: "d" });
  const enc = { ...M.criarEncontro({ id: ID }), combatentes: [ana, bia, cid, dan] };
  const chave = comTokens({ a: pos(10, 10), b: pos(20, 20, { piso: "p2" }), c: { ...pos(1, 1), cenaId: "apagada" }, zz: pos(5, 5) });
  const cenas = new Set(["c1", "c2"]);
  const sep = TK.separarTokens({ encontro: enc, chave, cenaExiste: (id) => cenas.has(id) });
  t("a bandeja: sem token e com cena que não existe mais, na ordem da lista", sep.bandeja, ["c", "d"]);
  t("o token de quem não está no Encontro não aparece", Object.keys(sep.noMapa).sort(), ["a", "b"]);
  t("sem saber das cenas, toda cena vale", TK.separarTokens({ encontro: enc, chave }).bandeja, ["d"]);
  t("sem chave, todos na bandeja", TK.separarTokens({ encontro: enc, chave: null }).bandeja, ["a", "b", "c", "d"]);

  const resumos = { a: { pv: 5, pvMax: 20 }, b: null };
  const montar = (e, extra = {}) => TK.tokensDoMapa({ encontro: e, chave, cena, pisoId: null, resumos, ...extra });
  let mapa = montar(enc);
  t("o piso 1 mostra só o token dele", mapa.map((x) => x.id), ["a"]);
  t("o token vem do combatente de agora", mapa[0], { id: "a", x: 10, y: 10, lado: 1, nome: "Ana", vida: 0.25, retrato: null, personagem: false, abatido: false, escondido: false, oculto: false, elevacao: 0, versao: 0, ladoDaMesa: "jogador", marcador: true });
  t("o piso 2", montar(enc, { pisoId: "p2" }).map((x) => [x.id, x.ladoDaMesa, x.vida]), [["b", "inimigo", null]]);
  const ambos = comTokens({ a: pos(10, 10), b: pos(20, 20) });
  t("a ordem é a da iniciativa", TK.tokensDoMapa({ encontro: enc, chave: ambos, cena }).map((x) => x.id), ["b", "a"]);
  const abatida = { ...enc, combatentes: enc.combatentes.map((c) => (c.id === "a" ? { ...c, nome: "Ana Velha", flags: { ...c.flags, abatido: true } } : c)) };
  t("Abatido e o nome novo aparecem no token sem gravar nada", [montar(abatida)[0].abatido, montar(abatida)[0].nome], [true, "Ana Velha"]);
  const semAna = { ...enc, combatentes: enc.combatentes.filter((c) => c.id !== "a") };
  t("Remover tira o token do mapa, mesmo com a chave velha", montar(semAna).map((x) => x.id), []);
  t("o lado em quadrados pelo espaço do motor e pelo Tamanho Manual",
    TK.tokensDoMapa({ encontro: enc, cena, chave: comTokens({ a: pos(1, 1), b: pos(2, 2, { tamanhoManual: "enorme" }) }), espacos: { a: { tamanho: "grande", metrosOcupados: 3 } } }).map((x) => [x.id, x.lado]),
    [["b", 3], ["a", 2]]);
  t("Escondido vai com a marca na vista do Mestre", TK.tokensDoMapa({ encontro: enc, cena, chave: comTokens({ a: pos(1, 1, { escondido: true }) }) })[0].escondido, true);
  {
    const comVisao = (visao) => ({ ...enc, combatentes: enc.combatentes.map((c) => (c.id === "a" ? { ...c, visao } : c)) });
    const ver = (visao, escondido) => { const [x] = TK.tokensDoMapa({ encontro: comVisao(visao), cena, chave: comTokens({ a: pos(1, 1, { escondido }) }) }); return [x.oculto, x.escondido]; };
    t("Oculto e Escondido são independentes", [ver("oculta", false), ver("nome", true), ver("oculta", true), ver("aberta", false)], [[true, false], [false, true], [true, true], [false, false]]);
    const pessoa = { ...enc, combatentes: enc.combatentes.map((c) => (c.id === "a" ? { ...c, tipo: M.TIPO.PERSONAGEM, visao: "oculta" } : c)) };
    t("personagem nunca é Oculto", TK.tokensDoMapa({ encontro: pessoa, cena, chave: comTokens({ a: pos(1, 1) }) })[0].oculto, false);
  }
  {
    const comLado = (tipo, lado) => ({ ...enc, combatentes: enc.combatentes.map((c) => (c.id === "a" ? { ...c, tipo, flags: { ...c.flags, lado } } : c)) });
    const ver = (tipo, lado) => { const [x] = TK.tokensDoMapa({ encontro: comLado(tipo, lado), cena, chave: comTokens({ a: pos(1, 1) }) }); return ["cor" in x, x.ladoDaMesa]; };
    t("o token leva o lado, e não leva cor", [ver("personagem", "jogador"), ver("personagem", "inimigo"), ver("criatura", "aliado"), ver("criatura", "inimigo"), ver("marcador", "jogador")],
      ["jogador", "inimigo", "aliado", "inimigo", "jogador"].map((l) => [false, l]));
  }
  t("sem Encontro ou sem cena, nada", [TK.tokensDoMapa({ encontro: null, cena, chave }), TK.tokensDoMapa({ encontro: enc, cena: null, chave })], [[], []]);
  const espacos = TK.espacosDoEncontro({ encontro: enc });
  t("o espaço do marcador pelo motor: Médio", [espacos.a.tamanho, espacos.d.tamanho], ["medio", "medio"]);
  t("precisaIniciativa só com a luta ativa e sem iniciativa", [TK.precisaIniciativa(enc, "d"), TK.precisaIniciativa({ ...enc, status: "ativo" }, "d"), TK.precisaIniciativa({ ...enc, status: "ativo" }, "b"), TK.precisaIniciativa({ ...enc, status: "ativo" }, "zz")], [false, true, false, false]);
}

/* ============================================================ */
/* 4. O GANCHO DE VERDADE                                        */
/* ============================================================ */
{
  const LISTA = CHAVE_LISTA.site;
  const ana = M.criarMarcador({ nome: "Ana", id: "m1", pvMax: 20 });
  const bia = M.criarMarcador({ nome: "Bia", id: "m2", lado: "inimigo", pvMax: 10 });
  const cid = M.criarMarcador({ nome: "Cid", id: "m3" });
  const arm = new Armazem({ dev_vtt: "1", [LISTA]: JSON.stringify([{ ...M.criarEncontro({ nome: "Ponte", grupo: "site", id: ID, agora: () => 500 }), combatentes: [ana, bia, cid] }]) });
  const A = componente(() => {
    const lista = useListaDeEncontros("site", { armazem: arm });
    return useEncontro(ID, lista, { armazem: arm });
  });
  let e = A.render();
  const texto = () => arm.getItem(KEY);
  const mapa = (x = e) => TK.tokensDoMapa({ encontro: x.encontro, chave: x.vtt, cena, resumos: x.derivado?.resumos ?? {} });
  const bandeja = (x = e) => TK.separarTokens({ encontro: x.encontro, chave: x.vtt }).bandeja;

  t("sem chave, todo combatente vai para a bandeja", bandeja(), ["m1", "m2", "m3"]);
  t("Criar a cena grava a chave (Trocar Cena)", TK.operarNoMapa(e.acoes, { tipo: "TROCAR_CENA", cenaId: "c1" }).ok, true);
  e = A.render();
  t("colocar da bandeja no planejamento não pede iniciativa", [TK.colocarDaBandeja(e.acoes, e.encontro, { id: "m1", cenaId: "c1", x: 10, y: 10 }).ok,
    TK.colocarDaBandeja(e.acoes, e.encontro, { id: "m2", cenaId: "c1", x: 20, y: 10 }).ok], [true, true]);
  e = A.render();
  t("mapa e bandeja depois de colocar", [mapa().map((x) => x.id), bandeja()], [["m1", "m2"], ["m3"]]);
  t("a Vida do token vem do resumo do combatente", mapa().find((x) => x.id === "m2").vida, 1);

  // A luta.
  e.acoes.despachar({ tipo: "COMECAR", rolagens: { m1: 15, m2: 10, m3: 5 } });
  e = A.render();
  t("Começar não grava a chave do VTT", arm.escritas.filter(([, k]) => k === KEY).length, 3);
  TK.operarNoMapa(e.acoes, { tipo: "MOVER_TOKEN", id: "m1", x: 40, y: 10, movimento: { opId: "mv1", custoM: 3 } });
  e = A.render();
  const k1 = texto();
  t("Mover grava a trilha", JSON.parse(k1).trilha.map((m) => m.opId), ["mv1"]);
  e.acoes.proximoTurno();
  e = A.render();
  t("Próximo Turno não move token (a chave igual byte a byte)", texto(), k1);
  t("o turno passou", e.encontro.ativoId, "m2");
  e.acoes.despachar({ tipo: "VOLTAR_TURNO" });
  e = A.render();
  t("Voltar Turno volta a vez", e.encontro.ativoId, "m1");
  t("Voltar Turno não move token (a chave igual byte a byte)", texto(), k1);
  e.acoes.novaRodada();
  e = A.render();
  e.acoes.despachar({ tipo: "VOLTAR_TURNO" });
  e = A.render();
  t("Nova Rodada e o Voltar dela também não", [texto(), e.encontro.rodada], [k1, 1]);
  const dano = e.acoes.dano("m2", 4);
  e = A.render();
  t("o dano aparece na barra do token", mapa().find((x) => x.id === "m2").vida, 0.6);
  const desfeito = e.acoes.desfazer("m2", dano?.operacao?.id);
  e = A.render();
  t("o Desfazer do Mestre volta a Vida", [desfeito?.ok, mapa().find((x) => x.id === "m2").vida], [true, 1]);
  t("e não move token", texto(), k1);

  // Abatido e Levantar Todos.
  e.acoes.despachar({ tipo: "DEFINIR_FLAG", id: "m2", chave: "abatido", valor: true });
  e = A.render();
  t("Abatido aparece no token, que fica no mapa", mapa().map((x) => [x.id, x.abatido]), [["m1", false], ["m2", true]]);
  t("Abatido não grava a chave", texto(), k1);
  e.acoes.levantarTodos();
  e = A.render();
  t("Levantar Todos tira a marca", mapa().find((x) => x.id === "m2").abatido, false);

  // Reforço: combatente novo com a luta ativa.
  e.acoes.adicionarMarcador({ nome: "Eva" });
  e = A.render();
  const eva = e.encontro.combatentes.find((c) => c.nome === "Eva").id;
  t("o reforço entra na bandeja", bandeja().includes(eva), true);
  const pedido = TK.colocarDaBandeja(e.acoes, e.encontro, { id: eva, cenaId: "c1", x: 60, y: 60 });
  e = A.render();
  t("com a luta ativa, colocar sem iniciativa pede e não grava", [pedido, texto()], [{ ok: false, precisaIniciativa: true }, k1]);
  t("com a iniciativa, entra no mapa e na ordem", (() => {
    const r = TK.colocarDaBandeja(e.acoes, e.encontro, { id: eva, cenaId: "c1", x: 60, y: 60, iniciativa: 12 });
    e = A.render();
    return [r.ok, e.encontro.combatentes.find((c) => c.id === eva).iniciativa.total, mapa().some((x) => x.id === eva)];
  })(), [true, 12, true]);

  // Tirar da Cena: fica no Encontro, vai para a bandeja.
  TK.operarNoMapa(e.acoes, { tipo: "TIRAR_TOKEN", id: eva });
  e = A.render();
  t("Tirar da Cena manda para a bandeja e deixa no Encontro", [bandeja().includes(eva), e.encontro.combatentes.some((c) => c.id === eva)], [true, true]);

  // Remover do Encontro.
  TK.removerComToken(e.acoes, "m2");
  e = A.render();
  t("Remover tira o combatente e o token, e grava a remoção", [e.encontro.combatentes.some((c) => c.id === "m2"), Object.hasOwn(JSON.parse(texto()).tokens, "m2"), !!JSON.parse(texto()).removidos?.m2],
    [false, false, true]);
  t("o mapa segue a lista", mapa().map((x) => x.id), ["m1"]);
  e.acoes.remover("m1"); // o botão de hoje da lista, que não passa pelo VTT
  e = A.render();
  t("Remover pela lista: o token some da leitura na hora", [Object.keys(e.vtt.tokens), mapa().map((x) => x.id)], [[], []]);
  t("e a chave ainda o tem até a próxima gravação", Object.hasOwn(JSON.parse(texto()).tokens, "m1"), true);
  TK.operarNoMapa(e.acoes, { tipo: "TROCAR_CENA", cenaId: "c2" });
  t("a próxima gravação tira o órfão e grava a remoção", [Object.hasOwn(JSON.parse(texto()).tokens, "m1"), !!JSON.parse(texto()).removidos?.m1], [false, true]);
  e = A.render();

  // A recusa vira o aviso.
  e.acoes.vtt(passoDoVtt({ tipo: "MOVER_TOKEN", id: "m3", x: 1, y: 1 }));
  e = A.render();
  t("a recusa do mapa vira o aviso da tela", e.aviso?.texto, AV.FORA_DO_MAPA);
  t("lista e chave: nada do VTT entra no Encontro", /cenaAtiva|"tokens"|trilha|removidos/.test(arm.getItem(LISTA)), false);

  // No grupo sem o mapa, e sem dev_vtt, nada grava.
  const arm2 = new Armazem({ [CHAVE_LISTA.eradeouro]: arm.getItem(LISTA).replaceAll('"grupo":"site"', '"grupo":"eradeouro"') });
  const B = componente(() => useEncontro(ID, useListaDeEncontros("eradeouro", { armazem: arm2 }), { armazem: arm2 }));
  const b = B.render();
  t("sem dev_vtt: as ações do mapa não gravam", [TK.operarNoMapa(b.acoes, { tipo: "TROCAR_CENA", cenaId: "c1" }).ok, arm2.getItem(KEY)], [false, null]);
  t("sem dev_vtt: Remover segue removendo", (() => { TK.removerComToken(b.acoes, "m3"); return B.render().encontro.combatentes.some((c) => c.id === "m3"); })(), false);
}

/* ---------- 4b. LIGAR FICHA A UM TOKEN (2026-12-29): o Encontro e o mapa juntos, pelas `acoesComMapa` da tela ---------- */
{
  const SHA = "a".repeat(64);
  const gob = { id: "gob", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" }, attributes: {}, stats: { hpMax: 40, peMax: 10, defesa: 12, iniciativa: 3 }, saves: {}, features: [] };
  const { createBlankAfty } = await import(new URL("systems/afty/afty-schema.js", SRC).href);
  const branca = createBlankAfty();
  const yuji = { ...branca, id: "yuji", name: "Yuji", rulesVersion: "player" };
  const token = (id, extra = {}) => M.criarMarcador({ nome: "Serpente", id, lado: "aliado", pvMax: 9, arte: { midia: SHA }, ...extra });
  const montar = (combatentes, tokens, status = "planejando") => {
    const arm = new Armazem({
      dev_vtt: "1", fm_creatures_v1: JSON.stringify([gob]), fm_creatures_player_v1: JSON.stringify([yuji]),
      [CHAVE_LISTA.site]: JSON.stringify([{ ...M.criarEncontro({ nome: "Ponte", grupo: "site", id: ID, agora: () => 500 }), status, combatentes }]),
      [KEY]: JSON.stringify(comTokens(tokens)),
    });
    const A = componente(() => useEncontro(ID, useListaDeEncontros("site", { armazem: arm }), { armazem: arm }));
    const x = { arm, e: A.render(), quem: (id) => x.e.encontro.combatentes.find((c) => c.id === id) ?? null, entrada: (id) => x.e.inventario.porId.get(id) };
    x.fazer = (fn) => { const r = fn(TK.acoesComMapa(x.e.acoes, x.e.encontro)); x.e = A.render(); return r; };
    x.texto = () => arm.getItem(KEY);
    x.token = (id) => JSON.parse(x.texto()).tokens[id] ?? null;
    return x;
  };
  const aqui = { tk: pos(70, 30, { escondido: false, elevacao: 3, tamanhoManual: "grande" }) };

  const a = montar([token("tk")], aqui);
  const k0 = a.texto();
  t("a criatura do inventário entra no lugar do token, com a Vida dela e sem tocar o mapa", [a.fazer((x) => x.ligarFicha("tk", a.entrada("gob"))).ok, a.quem("tk").tipo, a.quem("tk").visao, a.quem("tk").arte, a.e.derivado.resumos.tk.pvMax, a.texto() === k0],
    [true, "criatura", "nome", { midia: SHA }, 40, true]);
  t("e o que foi gravado volta igual na próxima abertura", M.normalizarEncontro(JSON.parse(a.arm.getItem(CHAVE_LISTA.site))[0]).combatentes[0].arte, { midia: SHA });

  const p = montar([token("tk"), token("outro")], aqui);
  t("o personagem também, e o token à vista continua à vista", [p.fazer((x) => x.ligarFicha("tk", p.entrada("yuji"))).ok, p.quem("tk").tipo, p.quem("tk").nome, p.token("tk").escondido, p.texto() === k0], [true, "personagem", "Yuji", false, true]);
  t("a ficha que já entrou é recusada com o motivo", (({ ok: foi, erro: porque }) => [foi, porque, p.quem("outro").tipo])(p.fazer((x) => x.ligarFicha("outro", p.entrada("yuji")))), [false, "Ficha Já no Encontro", "marcador"]);

  const o = montar([token("tk", { lado: "inimigo" })], aqui);
  t("o personagem não tem visão: o token Oculto vira Escondido, na mesma posição", [o.quem("tk").visao, o.fazer((x) => x.ligarFicha("tk", o.entrada("yuji"))).ok, o.token("tk")],
    ["oculta", true, { ...JSON.parse(k0).tokens.tk, escondido: true, versao: JSON.parse(k0).tokens.tk.versao + 1 }]);
  const semToken = montar([token("tk", { lado: "inimigo" })], {});
  t("fora do mapa não há o que esconder", [semToken.fazer((x) => x.ligarFicha("tk", semToken.entrada("yuji"))).ok, semToken.quem("tk").tipo], [true, "personagem"]);

  const daSala = (extra = {}) => ({ ...M.criarPersonagem({ id: "jog", name: "Megumi" }, { chave: "sala", id: "jog", dono: { conta: "c1", papel: "jogador" } }), ...extra });
  const s = montar([token("tk"), daSala()], aqui);
  t("o personagem fora do mapa assume a posição do token, e o marcador sai dos dois lados", [s.fazer((x) => x.ligarPersonagem("tk", "jog")).ok, s.e.encontro.combatentes.map((c) => [c.id, c.dono.conta, c.arte]), Object.keys(JSON.parse(s.texto()).tokens),
    (({ versao: _v, ...r }) => r)(s.token("jog")), !!JSON.parse(s.texto()).removidos.tk],
  [true, [["jog", "c1", { midia: SHA }]], ["jog"], (({ versao: _v, ...r }) => r)(JSON.parse(k0).tokens.tk), true]);
  const s2 = montar([token("tk"), daSala()], { ...aqui, jog: pos(5, 5, { tamanhoManual: "pequeno", escondido: true }) });
  s2.fazer((x) => x.ligarPersonagem("tk", "jog"));
  t("o que já estava no mapa muda de lugar, guarda o Tamanho Manual dele e segue escondido", [s2.token("jog").x, s2.token("jog").tamanhoManual, s2.token("jog").escondido, s2.token("tk")], [70, "pequeno", true, null]);
  const s3 = montar([token("tk", { lado: "inimigo" }), daSala()], aqui);
  s3.fazer((x) => x.ligarPersonagem("tk", "jog"));
  t("fora do mapa, ele herda o Escondido do token Oculto, que não revela a posição", s3.token("jog").escondido, true);

  /* Quem JÁ tinha token mantém a visibilidade dele, dos dois lados: ligar nunca esconde quem os outros viam. A prova é a vista do Rui
     (a mesma conta do projetor), com a luta ativa e a vez na Lia. */
  const { canonicoDaPrevia } = await import(new URL("systems/afty/encontros/vtt/telas/previa-de-jogador.js", SRC).href);
  const { projetarVista } = await import(new URL("systems/afty/encontros/vtt/projecao.js", SRC).href);
  const cenaAberta = { id: "c1", nome: "Pátio", largura: 1024, altura: 1024, grade: { celulaPx: 64, metrosPorCelula: 1.5 }, ambiente: { luz: "plena" },
    pisos: [{ id: "p1", nome: "Térreo", ordem: 0, mapas: [], paredes: [], portas: [], luzes: [], regioes: [] }] };
  const doJogador = (id, name) => M.criarPersonagem({ id, name }, { chave: "sala", id, dono: { conta: `conta-${id}`, papel: "jogador" } });
  const oRuiVe = (x) => {
    const { encontro } = x.e;
    const chave = JSON.parse(x.texto());
    const canonico = canonicoDaPrevia({ cena: cenaAberta, piso: "p1", encontro, tokensDoPiso: TK.tokensDoMapa({ encontro, chave, cena: cenaAberta }), sala: { delegacoes: [] } });
    return Object.fromEntries(projetarVista(canonico, { conta: "conta-rui", papel: "jogador", controla: [] }, {}).tokens.map((k) => [k.combatenteId, [k.x, k.y]]));
  };
  const naLuta = (tk, lia) => {
    const x = montar([token("tk", { lado: "inimigo" }), doJogador("lia", "Lia"), doJogador("rui", "Rui")], { tk: pos(70, 30, tk), rui: pos(90, 90), ...(lia ? { lia: pos(5, 5, lia) } : {}) });
    x.fazer((a2) => a2.despachar({ tipo: "COMECAR", rolagens: { tk: 5, lia: 18, rui: 9 } }));
    const antes = oRuiVe(x);
    const { ok: foi } = x.fazer((a2) => a2.ligarPersonagem("tk", "lia"));
    return [foi, x.e.encontro.ativoId, antes, x.token("lia").escondido, oRuiVe(x)];
  };
  t("a Lia que o Rui via continua à vista no lugar do token Oculto", naLuta({}, {}), [true, "lia", { lia: [5, 5], rui: [90, 90] }, false, { lia: [70, 30], rui: [90, 90] }]);
  t("e também no lugar de um token Escondido no Mapa", naLuta({ escondido: true }, {}), [true, "lia", { lia: [5, 5], rui: [90, 90] }, false, { lia: [70, 30], rui: [90, 90] }]);
  t("a Lia Escondida continua Escondida", naLuta({}, { escondido: true }), [true, "lia", { rui: [90, 90] }, true, { rui: [90, 90] }]);
  t("e a que estava fora do mapa entra Escondida no lugar do token Oculto", naLuta({}, null), [true, "lia", { rui: [90, 90] }, true, { rui: [90, 90] }]);
  const s4 = montar([token("tk"), daSala()], { jog: pos(5, 5) });
  s4.fazer((x) => x.ligarPersonagem("tk", "jog"));
  t("marcador fora do mapa não tira o personagem do lugar dele", [s4.token("jog").x, s4.quem("tk")], [5, null]);

  /* O mapa que recusa para tudo antes do Encontro. */
  const recusa = (erroDoMapa) => { const feito = []; return { feito, acoes: { vtt: () => ({ ok: false, erro: erroDoMapa }), ligarFicha: () => feito.push("ficha"), ligarPersonagem: () => feito.push("personagem") } }; };
  const r1 = recusa("Sem Conexão com a Sala");
  const parado = { status: "planejando", combatentes: [token("tk", { lado: "inimigo" }), daSala()] };
  t("se o mapa recusa, o Encontro não muda", [TK.ligarFichaNoToken(r1.acoes, parado, "tk", { tipo: "personagem", ficha: yuji }).erro, TK.ligarPersonagemNoToken(r1.acoes, parado, "tk", "jog").erro, r1.feito], ["Sem Conexão com a Sala", "Sem Conexão com a Sala", []]);
  t("quem não é marcador, ou já saiu, é recusado", [TK.ligarFichaNoToken(r1.acoes, parado, "jog", {}).erro, TK.ligarPersonagemNoToken(r1.acoes, parado, "zz", "jog").erro, TK.ligarPersonagemNoToken(r1.acoes, parado, "tk", "tk").erro], Array(3).fill(AV.COMBATENTE_AUSENTE));

  /* Na luta, com a vez no token: a ordem e a vez seguem, nos dois casos. */
  const l = montar([token("tk"), M.criarMarcador({ nome: "Ana", id: "ana" })], aqui);
  l.fazer((x) => x.despachar({ tipo: "COMECAR", rolagens: { tk: 18, ana: 4 } }));
  l.fazer((x) => x.ligarFicha("tk", l.entrada("gob")));
  t("a criatura ligada na vez do token continua na vez", [l.e.encontro.ativoId, l.e.derivado.ordem.map((c) => c.id), l.e.derivado.erros], ["tk", ["tk", "ana"], {}]);
  l.fazer((x) => x.proximoTurno());
  l.fazer((x) => x.proximoTurno());
  t("e a rodada vira normalmente", [l.e.encontro.ativoId, l.e.encontro.rodada], ["tk", 2]);
  t("o dano entra na Vida da ficha", [l.fazer((x) => x.dano("tk", 5)).ok, l.e.derivado.resumos.tk.pv < 40], [true, true]);

  /* Sem o mapa ligado, as duas ações valem sozinhas. */
  const semMapa = new Armazem({ [CHAVE_LISTA.eradeouro]: JSON.stringify([{ ...M.criarEncontro({ nome: "Guilda", grupo: "eradeouro", id: ID, agora: () => 500 }), combatentes: [token("tk"), daSala()] }]) });
  const B = componente(() => useEncontro(ID, useListaDeEncontros("eradeouro", { armazem: semMapa }), { armazem: semMapa }));
  t("sem o mapa, ligar ao personagem só mexe no Encontro", [B.render().acoes.ligarPersonagem("tk", "jog").ok, B.render().encontro.combatentes.map((c) => c.id), B.render().aviso, semMapa.getItem(KEY)], [true, ["jog"], null, null]);
}

/* ============================================================ */
/* 5. O MENU DO TOKEN                                            */
/* ============================================================ */
{
  const tudo = { aoAbrirFicha: true, aoMarcarAlvo: true, aoAbrirAcoes: true, aoDanoECura: true, aoCondicoes: true, opcoesDeDono: true };
  const ids = (l) => l.map((i) => i.id);
  const base = { id: "a", combatente: { tipo: "criatura" }, token: { escondido: false }, ligados: tudo };
  let l = MENU.montarMenu({ ...base, papel: "mestre" }, []);
  t("o Mestre vê os itens da seção 2.4, na ordem", ids(l), ["abrirFicha", "marcarAlvo", "acoes", "danoECura", "condicoes", "visao", "dono", "esconder", "elevacao", "tamanho", "tirar"]);
  t("os rótulos do plano", l.map((i) => i.rotulo), ["Abrir Ficha", "Marcar Como Alvo", "Ações", "Dano e Cura", "Condições", "Visão", "Dono", "Esconder no Mapa", "Elevação", "Tamanho Manual", "Tirar da Cena"]);
  t("tudo livre quando a tela liga tudo", l.filter((i) => i.motivo).length, 0);
  t("na vez do token, Ações em primeiro", ids(MENU.montarMenu({ ...base, papel: "mestre", naVez: true }, []))[0], "acoes");
  l = MENU.montarMenu({ ...base, papel: "mestre", ligados: {} }, []);
  t("nunca: o que a tela não liga some", [ids(l), l.filter((i) => i.motivo).length], [["visao", "esconder", "elevacao", "tamanho", "tirar"], 0]);
  const espera = MENU.MOTIVOS_DO_MENU.ANTES_DA_LUTA;
  const antes = { aoAbrirFicha: espera, aoMarcarAlvo: false, aoAbrirAcoes: espera, aoDanoECura: espera, aoCondicoes: espera, opcoesDeDono: false };
  l = MENU.montarMenu({ ...base, papel: "mestre", ligados: antes }, []);
  t("agora não: fica no lugar, apagado e com o motivo", [ids(l), l.filter((i) => i.motivo).map((i) => [i.id, i.motivo])], [
    ["abrirFicha", "acoes", "danoECura", "condicoes", "visao", "esconder", "elevacao", "tamanho", "tirar"],
    ["abrirFicha", "acoes", "danoECura", "condicoes"].map((id) => [id, "Encontro Não Começou"]),
  ]);
  t("personagem não tem Visão, e o resto continua", ids(MENU.montarMenu({ ...base, papel: "mestre", combatente: { tipo: "personagem" } }, [])),
    ["abrirFicha", "marcarAlvo", "acoes", "danoECura", "condicoes", "dono", "esconder", "elevacao", "tamanho", "tirar"]);
  t("marcador não tem ficha", ids(MENU.montarMenu({ ...base, papel: "mestre", combatente: { tipo: "marcador" }, ligados: antes }, [])), ["visao", "esconder", "elevacao", "tamanho", "tirar"]);
  t("o jogador com a Ação esperando a vez, e sem o que a tela não liga", MENU.montarMenu({ ...base, papel: "jogador", ehDono: true, ligados: { aoAbrirAcoes: "Fora da Vez" } }, []).map((i) => [i.id, i.motivo]),
    [["acoes", "Fora da Vez"], ["elevacao", null]]);
  t("o espectador não tem item quando a tela não liga a ficha", MENU.montarMenu({ ...base, papel: "espectador", ligados: {} }, []), []);
  t("escondido vira Mostrar no Mapa", MENU.montarMenu({ ...base, papel: "mestre", token: { escondido: true } }, []).find((i) => i.id === "esconder").rotulo, "Mostrar no Mapa");
  const doMestre = (alvoMarcado, extra = {}) => MENU.montarMenu(MENU.contextoDoMenu({
    id: "x", papel: "mestre", encontro: { combatentes: [{ id: "x", tipo: "criatura" }] }, vtt: { tokens: { x: {} } }, aoMarcarAlvo() {}, alvoMarcado, ...extra,
  }), []);
  t("Marcar Como Alvo do Mestre vira Desmarcar no marcado, e só nele", [null, "y", "x"].map((a) => doMestre(a).find((i) => i.id === "marcarAlvo").rotulo), ["Marcar Como Alvo", "Marcar Como Alvo", "Desmarcar Alvo"]);
  t("Dono segue fora do menu do Mestre", doMestre(null).some((i) => i.id === "dono"), false);
  t("sem token na cena, o que é do mapa fica Indisponível", MENU.montarMenu({ ...base, papel: "mestre", token: null }, []).filter((i) => i.motivo).map((i) => i.id), ["esconder", "elevacao", "tamanho", "tirar"]);
  t("o jogador no que é dele", ids(MENU.montarMenu({ ...base, papel: "jogador", ehDono: true }, [])), ["abrirFicha", "marcarAlvo", "acoes", "danoECura", "condicoes", "elevacao"]);
  t("o jogador no que não é dele", ids(MENU.montarMenu({ ...base, papel: "jogador", ehDono: false }, [])), ["abrirFicha", "marcarAlvo", "danoECura"]);
  t("o espectador só abre a ficha", ids(MENU.montarMenu({ ...base, papel: "espectador" }, [])), ["abrirFicha"]);
  t("papel desconhecido vale como espectador", ids(MENU.montarMenu({ ...base, papel: "rei" }, [])), ["abrirFicha"]);

  // O encaixe de T-34.
  const icone = () => null;
  const tirarA = MENU.registrarItemDoMenu({ id: "delegar", rotulo: "Delegar Meu Personagem", icone, papeis: ["jogador"], visivel: (c) => c.ehDono && !c.contexto?.delegado, aoAcionar: () => {} });
  const tirarB = MENU.registrarItemDoMenu({ id: "devolver", rotulo: "Devolver Controle", icone, papeis: ["jogador"], visivel: (c) => !!c.contexto?.delegadoParaMim, aoAcionar: () => {} });
  const tirarC = MENU.registrarItemDoMenu({ id: "revogar", rotulo: "Revogar Delegação", icone, visivel: (c) => !!c.contexto?.delegado, indisponivel: () => "Jogador Fora da Sala", aoAcionar: () => {} });
  const lista1 = MENU.itensDoEncaixe();
  t("a lista do encaixe é a mesma até alguém registrar", MENU.itensDoEncaixe() === lista1, true);
  l = MENU.montarMenu({ ...base, papel: "jogador", ehDono: true, contexto: {} });
  t("o item de fora entra junto de Dono e Delegar, para o papel dele", ids(l), ["abrirFicha", "marcarAlvo", "acoes", "danoECura", "condicoes", "delegar", "elevacao"]);
  t("o item de fora leva o registro dele", l.find((i) => i.id === "delegar").doEncaixe.rotulo, "Delegar Meu Personagem");
  t("visivel decide pelo contexto da tela", ids(MENU.montarMenu({ ...base, papel: "jogador", ehDono: false, contexto: { delegadoParaMim: true } })).includes("devolver"), true);
  t("papeis ausente é só o Mestre, com o motivo do item", MENU.montarMenu({ ...base, papel: "mestre", contexto: { delegado: true } }).filter((i) => i.doEncaixe).map((i) => [i.id, i.motivo]), [["revogar", "Jogador Fora da Sala"]]);
  t("item que estoura no visivel some, e no indisponivel fica Indisponível", (() => {
    const x = MENU.registrarItemDoMenu({ id: "quebra", rotulo: "Quebra", icone, visivel: () => { throw new Error("x"); }, aoAcionar: () => {} });
    const y = MENU.registrarItemDoMenu({ id: "quebra2", rotulo: "Quebra Dois", icone, indisponivel: () => { throw new Error("x"); }, aoAcionar: () => {} });
    const r = MENU.montarMenu({ ...base, papel: "mestre" }).filter((i) => i.id.startsWith("quebra")).map((i) => [i.id, i.motivo]);
    x(); y();
    return r;
  })(), [["quebra2", "Indisponível"]]);
  for (const [nome, item] of [["sem id", { rotulo: "X", icone, aoAcionar: () => {} }], ["sem ícone", { id: "x", rotulo: "X", aoAcionar: () => {} }],
    ["sem ação", { id: "x", rotulo: "X", icone }], ["com o id de um item do menu", { id: "tirar", rotulo: "X", icone, aoAcionar: () => {} }]]) {
    t(`registro recusa item ${nome}`, (() => { try { MENU.registrarItemDoMenu(item); return "aceitou"; } catch (e) { return e.message.startsWith("Item Inválido"); } })(), true);
  }
  tirarA(); tirarB(); tirarC();

  // Três Grupos (revisão visual, etapa 5): agir, ajustar e Tirar da Cena.
  const grupos = (lista) => lista.reduce((r, i) => ((r[i.grupo] ??= []).push(i.id), r), {});
  t("os três grupos do Mestre, na ordem", grupos(MENU.montarMenu({ ...base, papel: "mestre" }, [])), {
    agir: ["abrirFicha", "marcarAlvo", "acoes", "danoECura", "condicoes"], ajustar: ["visao", "dono", "esconder", "elevacao", "tamanho"], tirar: ["tirar"],
  });
  t("na vez, Ações em primeiro dentro de agir", grupos(MENU.montarMenu({ ...base, papel: "mestre", naVez: true }, [])).agir?.slice(0, 2), ["acoes", "abrirFicha"]);
  t("os grupos do jogador no que é dele", grupos(MENU.montarMenu({ ...base, papel: "jogador", ehDono: true }, [])), {
    agir: ["abrirFicha", "marcarAlvo", "acoes", "danoECura", "condicoes"], ajustar: ["elevacao"],
  });
  t("o espectador só tem agir", Object.keys(grupos(MENU.montarMenu({ ...base, papel: "espectador" }, []))), ["agir"]);
  const deFora = [
    { id: "x1", rotulo: "X", grupo: "tirar", ordem: 1 }, { id: "x2", rotulo: "X", ordem: 1 }, { id: "x3", rotulo: "X", grupo: "inventado" }, { id: "x4", rotulo: "X", grupo: "agir", ordem: 35 },
  ].map((i) => MENU.registrarItemDoMenu({ ...i, icone, aoAcionar: () => {} }));
  t("o item de fora entra no grupo que pede, e sem grupo em ajustar", grupos(MENU.montarMenu({ ...base, papel: "mestre" })), {
    agir: ["abrirFicha", "marcarAlvo", "acoes", "x4", "danoECura", "condicoes"], ajustar: ["x2", "visao", "dono", "x3", "esconder", "elevacao", "tamanho"], tirar: ["x1", "tirar"],
  });
  deFora.forEach((f) => f());
  // Quem registra de verdade (o módulo dos itens usa ícones, então vale a fonte).
  const registros = (arquivo) => readFileSync(new URL(`menu/${arquivo}`, VTT), "utf8").match(/registrarItemDoMenu\(\{[\s\S]*?\n\}\);/g) ?? [];
  t("Atacar é de agir e a delegação é de ajustar", [registros("item-atacar.js").map((r) => /grupo: "agir"/.test(r)), registros("item-delegacao.js").some((r) => /grupo:/.test(r))], [[true, true], false]);

  // Quatro itens, quatro destinos.
  const partes = await import(new URL("telas/parte-da-ficha.js", ENC)).then((m) => m.PARTES_DA_FICHA, () => ({}));
  t("cada item da ficha tem a parte dele", [Object.keys(partes), new Set(Object.values(partes).map((p) => p.alvo)).size], [["abrirFicha", "acoes", "danoECura", "condicoes"], 4]);
  const tela = readFileSync(new URL("telas/EncontroTela.jsx", ENC), "utf8");
  t("o menu do Mestre manda cada item à parte dele, no painel do mapa", [
    [...tela.matchAll(/(ao\w+)=\{doMenu\("(\w+)", moldura\)\}/g)].map((m) => m.slice(1).join(" ")), /abrirPainel\("mesa-ficha"\)/.test(tela),
  ], [["aoAbrirFicha abrirFicha", "aoAbrirAcoes acoes", "aoDanoECura danoECura", "aoCondicoes condicoes"], true]);
  t("o Mestre marca o alvo sem o Dono, o ataque começa nele, e a marca só chega ao mapa dele", [
    /aoMarcarAlvo=\{podeSerAlvo\(id\)/.test(tela), /opcoesDeDono=/.test(tela), /alvoId: \[alvo\?\.id, \.\.\.selecaoViva\]/.test(tela),
    /const podeSerAlvo = \(id\) => !finalizado && !previaVisao && /.test(tela), [...tela.matchAll(/^.*setAlvoMarcado\(.*$/gm)].some(([l]) => /acoes\.|despachar|sala/.test(l)),
  ], [true, false, true, true, false]);
  // O aviso do alvo não é problema (autor, 2026-12-25): neutro e com a mira do menu, para o Mestre e para quem joga.
  const doAlvo = [tela, readFileSync(new URL("../src/nuvem/sala-ui/MapaDoJogador.jsx", import.meta.url), "utf8")];
  const cssDoAviso = readFileSync(new URL("encontro-g2.css", ENC), "utf8").match(/\.ec-aviso\[data-tom="neutro"\] \{[^}]*\}/)?.[0] ?? "--afty-aviso";
  t("o aviso do alvo é neutro e com a mira, nos dois papéis", [doAlvo.map((x) => /<Aviso tom="neutro" icone=\{Crosshair\} onFechar=\{\(\) => setAlvoMarcado\(null\)\}/.test(x)), cssDoAviso.includes("--afty-aviso")], [[true, true], false]);
  const marcas = ["PainelCriatura252.jsx", "LutaDoMestre.jsx"].map((n) => readFileSync(new URL(`telas/${n}`, ENC), "utf8")).join("");
  t("a ficha da 2.5.2 marca as quatro partes", ["cabeca", "vitais", "acoes", "condicoes"].filter((p) => !new RegExp(`(data-)?parte="${p}"`).test(marcas)), []);
  t("tirar o registro tira o item", MENU.itensDoEncaixe(), []);

  const textos = [...MENU.ITENS_DO_MENU.map((i) => i.rotulo), ...Object.values(MENU.MOTIVOS_DO_MENU), ...Object.values(MENU.ROTULOS_DE_TAMANHO),
    MENU.ROTULO_MOSTRAR, MENU.ROTULO_DESMARCAR ?? "", MENU.ROTULO_AUTOMATICO, MENU.ROTULO_VOLTAR, MENU.ROTULO_APLICAR, MENU.ROTULO_METROS, MENU.ROTULO_DO_MENU];
  const MINUSCULAS = new Set(["e", "de", "da", "do", "no", "na"]);
  t("textos do menu em Title Case", textos.filter((s) => s.split(" ").some((p) => !MINUSCULAS.has(p) && !/^[A-ZÀ-Ú]/.test(p))), []);
  t("textos do menu sem ponto e vírgula nem travessão", textos.filter((s) => (s.includes(";") || s.includes(TRAVESSAO))), []);
  t("os tamanhos do menu são os da C-01", Object.keys(MENU.ROTULOS_DE_TAMANHO), C.TAMANHOS);
}

/* ============================================================ */
/* 6. AS FONTES                                                  */
/* ============================================================ */
{
  const ler = (u) => readFileSync(u, "utf8");
  // Só `import ... from`, `export ... from` e `import "x"`: um `export const X = "texto"` não é import.
  const importsDe = (texto) => [...texto.matchAll(/^\s*(?:import|export)\b[^"'`;=]*?\bfrom\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']/gm)].map((m) => m[1] ?? m[2]);
  const fontes = {
    redutor: ler(new URL("redutor.js", ENC)),
    tokens: ler(new URL("tokens.js", VTT)),
    menu: ler(new URL("menu/menu-do-token.js", VTT)),
    itens: ler(new URL("menu/itens.js", VTT)),
    tela: ler(new URL("menu/MenuDoToken.jsx", VTT)),
    css: ler(new URL("menu/menu.css", VTT)),
    assert: ler(new URL(import.meta.url)),
  };
  t("nenhum travessão nos arquivos da T-13", Object.entries(fontes).filter(([, x]) => x.includes(String.fromCharCode(0x2014))).map(([n]) => n), []);
  t("o redutor só traz do VTT a folha da chave", importsDe(fontes.redutor).filter((i) => i.includes("vtt/")), ["./vtt/contrato-chave"]);
  t("tokens.js: os motores primeiro", importsDe(fontes.tokens)[0], "../motores/index");
  t("o menu puro é folha", importsDe(fontes.menu), []);
  // Cada item de fora acrescenta uma linha (T-38, T-41 e T-42: Atacar. T-34: a delegação).
  t("o carregador reexporta o encaixe e importa os itens de fora", importsDe(fontes.itens), ["./menu-do-token.js", "./item-atacar.js", "./item-ligar-ficha.js", "./item-imagem.js", "./item-delegacao.js"]);
  t("o menu na tela entra por tokens.js antes do resto", importsDe(fontes.tela).filter((i) => i.startsWith(".")), ["../tokens.js", "./itens.js", "./menu-do-token.js", "./menu.css"]);
  t("o redutor do VTT não escreve versao nem removidos", /\bversao\s*:|removidos\s*:/.test(fontes.redutor.slice(fontes.redutor.indexOf("AS AÇÕES DO VTT (tarefa T-13"))), false);
  const jogador = (tipo, extra) => MENU.montarMenu(MENU.contextoDoMenu({ id: "x", papel: "jogador", encontro: { combatentes: [{ id: "x", tipo }] }, vtt: { tokens: { x: {} } }, ...extra }), []);
  t("jogador num marcador alheio não tem item, e numa criatura marca o alvo", [jogador("marcador"), jogador("criatura", { aoMarcarAlvo() {} }).map((i) => i.id)], [[], ["marcarAlvo"]]);
  t("a moldura não abre menu vazio", /if \(!renderMenuDoToken\?\.\(id, \(\) => \{\}\)\) return;/.test(readFileSync(new URL("../src/systems/afty/encontros/vtt/telas/MolduraDoMapa.jsx", import.meta.url), "utf8")), true);
  t("menu aberto que perde o último item fecha", /const vazio = [^;]*itens\.length === 0;\s*useLayoutEffect\(\(\) => \{\s*if \(vazio\) fechar\(\);/.test(fontes.tela), true);
  t("o menu nunca grava a chave por conta própria", /afty_vtt_v1:|setItem/.test(fontes.tela + fontes.menu), false);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

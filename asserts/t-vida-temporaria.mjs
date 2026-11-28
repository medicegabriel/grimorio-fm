/* A reserva manual de PV Temporário da 2.5.2 (2026-11-27): `src/fm-pv-temporario.js`, a absorção no adaptador do Encontro e o
   Desfazer. Valores escritos à mão (cada caso diz a conta). Regra do autor: vale o maior, até metade do PV máximo (Livro p.366),
   e a reserva é gasta depois da Guarda Inabalável e antes da Vida. Ver docs/afty-encontros.md. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
const SRC = new URL("../src/", import.meta.url).href;
const E = SRC + "systems/afty/encontros/";
await import(SRC + "systems/afty/afty-derive.js");
const Mo = await import(E + "motores/index.js");
const V = await import(E + "motores/m252-vital.js");
const M = await import(E + "modelo.js");
const O = await import(E + "operacoes.js");
const { mundoDe } = await import(E + "redutor.js");
const P = await import(SRC + "fm-pv-temporario.js");
const { readFileSync } = await import("node:fs");
const { fileURLToPath } = await import("node:url");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const m252 = Mo.motor252;

/* ============================================================ */
/* 1. A adição (a folha)                                         */
/* ============================================================ */
const par = (cs) => [cs.hpCurrent, cs.hpTemp];
t("o limite é metade do máximo, para baixo", [100, 61, 1, 0, undefined].map(P.limiteDePvTemporario), [50, 30, 0, 0, 0]);
t("Vida cheia: dar 20 cria a reserva e não mexe na Vida", par(P.darPvTemporario({ hpCurrent: 100 }, 100, 20)), [100, 20]);
t("criatura ferida: dar 10 com 40 de 60 NÃO cura", par(P.darPvTemporario({ hpCurrent: 40 }, 60, 10)), [40, 10]);
t("na Desafiando a Morte (Vida -5) a reserva entra e a Vida fica", par(P.darPvTemporario({ hpCurrent: -5 }, 60, 10)), [-5, 10]);
const com20 = { hpCurrent: 100, hpTemp: 20 };
t("menor que o atual: nada muda (o mesmo objeto)", P.darPvTemporario(com20, 100, 10) === com20, true);
t("igual ao atual: nada muda", P.darPvTemporario(com20, 100, 20) === com20, true);
t("maior substitui e não soma: 20 e depois 25 dá 25", par(P.darPvTemporario(com20, 100, 25)), [100, 25]);
t("acima do limite: 100 com máximo 60 vira 30", par(P.darPvTemporario({ hpCurrent: 60 }, 60, 100)), [60, 30]);
t("o excedente da automação conta: com 110 de 100, dar 20 deixa um só temporário", par(P.darPvTemporario({ hpCurrent: 110 }, 100, 20)), [100, 20]);
const exc10 = { hpCurrent: 110 };
t("e dar menos que o excedente não muda nada", P.darPvTemporario(exc10, 100, 5) === exc10, true);
const exc80 = { hpCurrent: 180 };
t("excedente acima do limite é mantido (80 contra 50)", P.darPvTemporario(exc80, 100, 60) === exc80, true);
t("reserva e excedente somados são o total", P.pvTemporarioTotal({ hpCurrent: 110, hpTemp: 20 }, 100), 30);
const base = { hpCurrent: 50 };
t("zero, negativo, texto e fração abaixo de 1 não fazem nada", [0, -5, "abc", 0.9, null].map((v) => P.darPvTemporario(base, 100, v) === base), [true, true, true, true, true]);
t("texto numérico e fração descem para inteiro", [P.darPvTemporario(base, 100, "12").hpTemp, P.darPvTemporario(base, 100, 12.9).hpTemp], [12, 12]);

t("aviso: valor aceito não avisa", P.avisoDePvTemporario({ hpCurrent: 100 }, 100, 20), null);
t("aviso do limite", P.avisoDePvTemporario({ hpCurrent: 60 }, 60, 100), "Limite de Vida Temporária: 30");
t("aviso do maior mantido", P.avisoDePvTemporario(com20, 100, 10), "Mantido o Maior: 20");
t("acima do limite mas já no limite: avisa o maior mantido", P.avisoDePvTemporario({ hpCurrent: 100, hpTemp: 50 }, 100, 90), "Mantido o Maior: 50");
t("sem máximo: avisa o limite zero", P.avisoDePvTemporario({ hpCurrent: 0 }, 0, 5), "Limite de Vida Temporária: 0");

t("zerar tira a reserva e o excedente", par(P.zerarPvTemporario({ hpCurrent: 110, hpTemp: 20 }, 100)), [100, 0]);
t("zerar com a criatura ferida não cura", par(P.zerarPvTemporario({ hpCurrent: 40, hpTemp: 10 }, 100)), [40, 0]);
const semNada = { hpCurrent: 40 };
t("zerar sem temporário devolve o mesmo objeto", P.zerarPvTemporario(semNada, 100) === semNada, true);

/* ============================================================ */
/* 2. A absorção pelo adaptador do Encontro                      */
/* ============================================================ */
const STATS = {
  hpMax: 100, peMax: 20, guardaInabavalMax: 10, rdGeral: 5, rdIrredutivel: 2,
  resistenciaParcialMax: 0, resistenciaTotalMax: 0, defesa: 15, iniciativa: 3,
};
const ficha = (extra = {}) => ({
  id: "gob252", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { ...STATS }, saves: {}, features: [], ...extra,
});
const snapG = ficha();
const snapSG = ficha({ combatSettings: { guardaAbsorbsFirst: false, rdReducao: true } });
const snapSemRd = ficha({ combatSettings: { guardaAbsorbsFirst: false, rdReducao: false } });
/* Guarda 0 por padrão, para a conta da reserva ficar pura. */
const estado = (snap, sobre = {}) => ({ ...V.estadoInicial(snap), guardaInabavalCurrent: 0, ...sobre });
const deriv = (snap, cs) => m252.derivar(snap, cs);
const dano = (cs, v, snap = snapG) => m252.aplicarDano(cs, deriv(snap, cs), v);
const vitais = (x) => [x.hpCurrent, x.hpTemp, x.guardaInabavalCurrent, x.lastDamage];

const cheio = estado(snapG, { hpTemp: 20 });
t("dano menor que a reserva: 20 menos RD 5 são 15, sobram 5 e a Vida fica", vitais(dano(cheio, 20)), [100, 5, 0, 15]);
t("dano igual à reserva: 25 menos 5 são 20, a reserva zera e a Vida fica", vitais(dano(cheio, 25)), [100, 0, 0, 20]);
t("dano maior: 40 menos 5 são 35, 20 na reserva e 15 na Vida", vitais(dano(cheio, 40)), [85, 0, 0, 35]);
t("o golpe seguinte vai direto na Vida", vitais(dano(dano(cheio, 40), 15)), [75, 0, 0, 10]);
t("ferida: Vida 40, reserva 10, dano 25: 10 na reserva e 10 na Vida", vitais(dano(estado(snapG, { hpCurrent: 40, hpTemp: 10 }), 25)), [30, 0, 0, 20]);
t("a Guarda vai primeiro: 40 vira 35, Guarda 10, reserva 20, Vida perde 5", vitais(dano(estado(snapG, { guardaInabavalCurrent: 10, hpTemp: 20 }), 40)), [95, 0, 0, 35]);
t("dano que a Guarda segura inteiro não toca a reserva", vitais(dano(estado(snapG, { guardaInabavalCurrent: 10, hpTemp: 20 }), 12)), [100, 20, 3, 7]);
t("Guarda desligada: a reserva absorve e a Guarda fica", vitais(dano(estado(snapSG, { guardaInabavalCurrent: 10, hpTemp: 20 }), 40, snapSG)), [85, 0, 10, 35]);
t("RD desligada: dano 25 inteiro, 20 na reserva e 5 na Vida", vitais(dano(estado(snapSemRd, { hpTemp: 20 }), 25, snapSemRd)), [95, 0, 0, 25]);
t("abaixo da RD nada cai", vitais(dano(cheio, 4)), [100, 20, 0, 0]);
const morte = dano(estado(snapG, { hpCurrent: 10, hpTemp: 20 }), 65);
t("o excedente passa de zero: 60 depois da RD, 20 na reserva, Vida -30", vitais(morte), [-30, 0, 0, 60]);
t("e abre a Desafiando a Morte com CD 25", V.desafiandoAMorte(morte), { ativo: true, cd: 25, suscetivel: false });
t("reserva antes do excedente da automação: Vida 110, reserva 20, dano 35 (30): reserva zera e a Vida vai a 100", vitais(dano(estado(snapG, { hpCurrent: 110, hpTemp: 20 }), 35)), [100, 0, 0, 30]);
t("o dano que transborda a barra da Guarda também passa pela reserva", (() => {
  const cs = estado(snapG, { hpTemp: 20 });
  const d = deriv(snapG, cs);
  return [-14, -25].map((v) => vitais(V.emVital(cs, d, "guarda", v)).slice(0, 2));
})(), [[100, 6], [95, 0]]);
t("sem reserva o dano não cria o campo", Object.hasOwn(dano(estado(snapG), 40), "hpTemp"), false);
t("a cura enche a Vida e não toca a reserva", (() => { const cs = estado(snapG, { hpCurrent: 40, hpTemp: 10 }); return par(m252.aplicarCura(cs, deriv(snapG, cs), 100)); })(), [100, 10]);
t("o Dano na Alma passa direto pela reserva (Alma 90: Vida 90)", (() => { const cs = estado(snapG, { hpTemp: 20 }); return par(V.emAlma(cs, deriv(snapG, cs), 90)); })(), [90, 20]);
t("o Reset do painel tira a reserva", Object.hasOwn(V.emReset(deriv(snapG, cheio)), "hpTemp"), false);

t("darVidaTemporaria usa o máximo limitado pela Alma (Alma 60: limite 30)", (() => { const cs = estado(snapG, { almaAtual: 60, hpCurrent: 60 }); return par(V.darVidaTemporaria(cs, deriv(snapG, cs), 100)); })(), [60, 30]);
t("zerarVidaTemporaria", (() => { const cs = estado(snapG, { hpCurrent: 112, hpTemp: 4 }); return par(V.zerarVidaTemporaria(cs, deriv(snapG, cs))); })(), [100, 0]);

const resumo = (sobre) => { const cs = estado(snapG, sobre); const r = m252.resumo(cs, deriv(snapG, cs)); return [r.pv, r.pvMax, r.pvTemp]; };
t("o resumo mostra a reserva como temporário", resumo({ hpCurrent: 40, hpTemp: 10 }), [40, 100, 10]);
t("o resumo soma a reserva ao excedente", resumo({ hpCurrent: 110, hpTemp: 20 }), [100, 100, 30]);
t("sem derivado o resumo mostra só a reserva", m252.resumo(estado(snapG, { hpCurrent: 40, hpTemp: 10 }), null).pvTemp, 10);

/* ============================================================ */
/* 3. Pelo Encontro: operação, registro e Desfazer               */
/* ============================================================ */
const MESTRE = { conta: null, papel: "mestre", combatente: null };
let nId = 0;
const gerarId = (p) => `${p}_v${nId++}`;
let relogio = 9000;
const ctx = (m) => ({ derivados: M.derivarEncontro(m).mapa, gerarId, agora: () => relogio++ });
const c = M.criarCriatura(snapSG, { chave: "fm_creatures_v1", motor: "252", id: "c_g" });
const m0 = mundoDe({ ...M.criarEncontro({ grupo: "site", id: "eVT", agora: () => 1 }), combatentes: [{ ...c, combatState: { ...c.combatState, hpCurrent: 90 } }] }, {}, {});
const cs = (m) => m.encontro.combatentes[0].combatState;
const dar = (m, valor) => O.operar(m, { tipo: "sessao", alvo: "c_g", autor: MESTRE, passo: (s) => V.darVidaTemporaria(s, ctx(m).derivados.c_g, valor) }, ctx(m));
const bater = (m, valor) => O.operar(m, { tipo: "dano", alvo: "c_g", autor: MESTRE, entrada: { valor } }, ctx(m));
const desfaz = (m, op) => O.desfazer(m, { alvo: "c_g", operacaoId: op.operacao.id }, MESTRE, ctx(m));

const g1 = dar(m0, 20);
t("dar pelo Encontro: a operação grava só a reserva", [g1.ok, g1.operacao.delta.map((x) => [x.caminho.join("."), x.antes, x.depois])], [true, [["hpTemp", { $ausente: true }, 20]]]);
t("dar menos de novo não vira operação", dar(g1.mundo, 5).erro, "Nada Mudou");
const h1 = bater(g1.mundo, 40);
t("dano pelo Encontro: 35 depois da RD, 20 na reserva, Vida 90 para 75", [par(cs(h1.mundo)), h1.operacao.delta.map((x) => x.caminho.join("."))], [[75, 0], ["hpCurrent", "lastDamage", "hpTemp"]]);
const u1 = desfaz(h1.mundo, h1);
t("desfazer o dano devolve a Vida e a reserva", [u1.ok, par(cs(u1.mundo))], [true, [90, 20]]);
const u0 = desfaz(u1.mundo, g1);
t("desfazer a entrega tira o campo", [u0.ok, Object.hasOwn(cs(u0.mundo), "hpTemp"), cs(u0.mundo).hpCurrent], [true, false, 90]);
const h2 = bater(g1.mundo, 15);
const h3 = bater(h2.mundo, 10);
const u2 = desfaz(h3.mundo, h2);
t("desfazer um golpe antigo é relativo: reserva 5 mais 10 devolvidos", [par(cs(h3.mundo)), u2.ok, par(cs(u2.mundo))], [[90, 5], true, [90, 15]]);
const reerguida = dar(h2.mundo, 40);
t("a reserva reerguida por cima não é dobrada: o Desfazer avisa", (() => { const r = desfaz(reerguida.mundo, h2); return [r.ok, par(cs(r.mundo))]; })(), [false, [90, 40]]);
t("a entrega já gasta não pode ser desfeita", (() => { const r = desfaz(h2.mundo, g1); return [r.ok, par(cs(r.mundo))]; })(), [false, [90, 10]]);
t("o estado com reserva passa por JSON e volta igual", M.normalizarEncontro(JSON.parse(JSON.stringify(h2.mundo.encontro))).combatentes[0].combatState.hpTemp, 10);
const exc = mundoDe({ ...m0.encontro, combatentes: [{ ...m0.encontro.combatentes[0], combatState: { ...cs(m0), hpCurrent: 110 } }] }, {}, {});
const g2 = dar(exc, 30);
const u3 = desfaz(g2.mundo, g2);
t("trocar o excedente pela reserva e desfazer volta aos 110", [par(cs(g2.mundo)), u3.ok, par(cs(u3.mundo))], [[100, 30], true, [110, undefined]]);

/* ============================================================ */
/* 4. Os arquivos                                                */
/* ============================================================ */
const fonte = (rel) => readFileSync(fileURLToPath(SRC + rel), "utf8");
t("a folha não importa nada", /^\s*import\s/m.test(fonte("fm-pv-temporario.js")), false);
t("a folha não tem travessão", fonte("fm-pv-temporario.js").includes(String.fromCharCode(0x2014)), false);
t("o painel da ficha e o porte do Encontro leem a mesma folha", ["components/CombatantPanel.jsx", "systems/afty/encontros/motores/m252-vital.js"].map((f) => fonte(f).includes("fm-pv-temporario")), [true, true]);
t("e os dois passam o dano à Vida pela reserva nos três caminhos", ["components/CombatantPanel.jsx", "systems/afty/encontros/motores/m252-vital.js"].map((f) => (fonte(f).match(/vidaAposDano\(combatState, /g) ?? []).length), [3, 3]);

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

/* AS AÇÕES DO TURNO da criatura 2.5.2 no Encontro, 2026-12-23: a tela e o mapa gastam a MESMA conta (`acoesVtt`). */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
const SRC = new URL("../src/", import.meta.url).href;
await import(SRC + "systems/afty/afty-derive.js");
const V = await import(SRC + "systems/afty/encontros/motores/m252-vital.js");
const { consumirUso, semReacaoDoEncontro } = await import(SRC + "systems/afty/encontros/vtt/automacao/ataque-no-mapa.js");
const { normalizeDraft } = await import(SRC + "components/fm-creature-ops.js");
const { deriveStats } = await import(SRC + "components/fm-derive.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const f = normalizeDraft({ name: "Teste", core: { nd: 8, patamar: "desafio" } });
const der = deriveStats(f);
const ficha = { ...f, stats: der.stats, saves: der.saves, actions: { total: { comum: 2, bonus: 0, rapida: 1, movimento: 1, reacao: 1 }, list: [] } };
const cs = V.estadoInicial(ficha);
const d = V.derivarVivo(ficha, cs);
const usadas = (s, r) => V.TIPOS_DE_ACAO_252.map((x) => V.acoesUsadas252(s, r, x));

t("começa sem gasto", usadas(cs, 1), [0, 0, 0, 0, 0]);
const um = V.emAcoesUsadas(V.emAcoesUsadas(cs, 1, "comum", 1), 1, "reacao", 1);
t("gasta só o tipo escolhido", usadas(um, 1), [1, 0, 0, 0, 1]);
t("não muda o estado de origem", usadas(cs, 1), [0, 0, 0, 0, 0]);
t("a rodada seguinte devolve tudo", usadas(um, 2), [0, 0, 0, 0, 0]);
t("gastar na rodada nova não traz o gasto velho", usadas(V.emAcoesUsadas(um, 2, "rapida", 1), 2), [0, 0, 1, 0, 0]);
t("recuperar", usadas(V.emAcoesUsadas(um, 1, "comum", 0), 1), [0, 0, 0, 0, 1]);

const doMapa = consumirUso(um, d, { motor: "252", acao: "comum" }, 1, "x");
t("o gasto do mapa aparece na tela", usadas(doMapa, 1), [2, 0, 0, 0, 1]);
let erro = null;
try { consumirUso(doMapa, d, { motor: "252", acao: "comum" }, 1, "y"); } catch (e) { erro = e.message; }
t("o gasto da tela vale no mapa", erro, "Sem Ação Disponível");
const encontro = (rodada) => ({ rodada, combatentes: [{ id: "a", tipo: "copia", motor: "252", combatState: um }] });
t("sem reação no mapa", semReacaoDoEncontro({ encontro: encontro(1), derivados: { a: d } }), { a: true });
t("reação volta no mapa", semReacaoDoEncontro({ encontro: encontro(2), derivados: { a: d } }), {});
t("combate novo começa limpo", usadas(V.turnoIniciaCombate(um, d, {}), 1), [0, 0, 0, 0, 0]);
t("a vez de outro não devolve", usadas(V.turnoEncerraTurno(um, d, {}), 1), [1, 0, 0, 0, 1]);

if (bad.length) { console.log(`FALHAS (${bad.length}):\n${bad.join("\n")}`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

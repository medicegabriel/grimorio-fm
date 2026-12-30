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
t("a virada da rodada não devolve", usadas(V.turnoViraRodada(um, d, {}).estado, 2), [1, 0, 0, 0, 1]);
t("o começo do turno dela devolve tudo", usadas(V.turnoIniciaTurno(um, d, {}), 2), [0, 0, 0, 0, 0]);
t("a rodada forçada pula os turnos e devolve", usadas(V.turnoViraRodada(um, d, { forcada: true }).estado, 2), [0, 0, 0, 0, 0]);
t("gasto de duas rodadas atrás não conta", [usadas(um, 3), usadas(V.emAcoesUsadas(um, 3, "rapida", 1), 3)], [[0, 0, 0, 0, 0], [0, 0, 1, 0, 0]]);
t("recuperar", usadas(V.emAcoesUsadas(um, 1, "comum", 0), 1), [0, 0, 0, 0, 1]);

const doMapa = consumirUso(um, d, { motor: "252", acao: "comum" }, 1, "x");
t("o gasto do mapa aparece na tela", usadas(doMapa, 1), [2, 0, 0, 0, 1]);
let erro = null;
try { consumirUso(doMapa, d, { motor: "252", acao: "comum" }, 1, "y"); } catch (e) { erro = e.message; }
t("o gasto da tela vale no mapa", erro, "Sem Ação Disponível");
const encontro = (rodada) => ({ rodada, combatentes: [{ id: "a", tipo: "copia", motor: "252", combatState: um }] });
const comBonus = { ...ficha, actions: { ...ficha.actions, total: { ...ficha.actions.total, bonus: 1 } } };
const dBonus = V.derivarVivo(comBonus, cs);
const completa = (s) => { try { return usadas(consumirUso(s, dBonus, { motor: "252", acao: "completa" }, 1, "z"), 1); } catch (e) { return e.message; } };
t("a Ação Completa gasta a Comum e a Bônus", completa(cs), [1, 1, 0, 0, 0]);
t("sem Bônus não há Ação Completa", completa(V.emAcoesUsadas(cs, 1, "bonus", 1)), "Sem Ação Disponível");
t("sem Comum não há Ação Completa", completa(V.emAcoesUsadas(cs, 1, "comum", 2)), "Sem Ação Disponível");

t("gasto de um combate anterior não volta no combate novo", usadas(V.emAcoesUsadas(cs, 5, "comum", 1), 1), [0, 0, 0, 0, 0]);
const bonus = (() => { try { return usadas(consumirUso(cs, dBonus, { motor: "252", acao: "bonus" }, 1, "w"), 1); } catch (e) { return e.message; } })();
t("o mapa gasta a Ação Bônus", bonus, [0, 1, 0, 0, 0]);

/* O ataque do Mestre pelo mapa só conta (decisão do autor, 2026-12-28). */
const conta = (s, tipo, n = 1) => { for (let i = 0; i < n; i += 1) s = V.comAcaoContada(s, 1, tipo); return s; };
t("o terceiro ataque passa do limite e conta", usadas(conta(cs, "comum", 3), 1), [3, 0, 0, 0, 0]);
t("no limite não há aviso, acima há", [V.acoesAcimaDoLimite(conta(cs, "comum", 2), 1, ficha), V.acoesAcimaDoLimite(conta(cs, "comum", 3), 1, ficha).map(V.avisoAcimaDoLimite)], [[], ["Ação Comum Acima do Limite: 3 de 2"]]);
t("a Ação Completa conta a Comum e a Bônus, mesmo sem Bônus na ficha", [usadas(conta(cs, "completa"), 1), V.acoesAcimaDoLimite(conta(cs, "completa"), 1, ficha).map(V.avisoAcimaDoLimite)], [[1, 1, 0, 0, 0], ["Ação Bônus Acima do Limite: 1 de 0"]]);
t("a Livre, a desconhecida e a sem tipo não mexem no estado", ["livre", "outra", null].map((x) => V.comAcaoContada(cs, 1, x) === cs), [true, true, true]);
t("o excesso some no turno dela", V.acoesAcimaDoLimite(V.turnoIniciaTurno(conta(cs, "comum", 3), d, {}), 2, ficha), []);
{
  const tela = readFileSync(new URL("systems/afty/encontros/vtt/telas/AtaqueNoMapa.jsx", SRC), "utf8");
  t("a janela conta a da 2.5.2 fora da oportunidade", tela.includes('if (uso.motor === "252" && !oportunidade) {'), true);
}

t("sem reação no mapa", semReacaoDoEncontro({ encontro: encontro(1), derivados: { a: d } }), { a: true });
t("na virada segue sem reação no mapa", semReacaoDoEncontro({ encontro: encontro(2), derivados: { a: d } }), { a: true });
const noTurno = { rodada: 2, combatentes: [{ id: "a", tipo: "copia", motor: "252", combatState: V.turnoIniciaTurno(um, d, {}) }] };
t("reação volta no mapa no turno dela", semReacaoDoEncontro({ encontro: noTurno, derivados: { a: d } }), {});
t("combate novo começa limpo", usadas(V.turnoIniciaCombate(um, d, {}), 1), [0, 0, 0, 0, 0]);
t("a vez de outro não devolve", usadas(V.turnoEncerraTurno(um, d, {}), 1), [1, 0, 0, 0, 1]);

/* No Encontro inteiro: a ordem é A, B. */
const M = await import(SRC + "systems/afty/encontros/modelo.js");
const { redutorDoEncontro: R, mundoDe, voltarTurno } = await import(SRC + "systems/afty/encontros/redutor.js");
const der2 = { a: d, b: d };
let m = mundoDe(M.criarEncontro({ grupo: "criatura", id: "e", agora: () => 1 }), {}, {});
for (const [id, iniciativa] of [["a", 20], ["b", 10]]) m = R(m, { tipo: "ADICIONAR", combatente: M.criarCriatura(ficha, { chave: "fm_creatures_v1", motor: "252", derived: d, id }), iniciativa });
m = R(m, { tipo: "COMECAR", derivados: der2 });
const estadoDe = (x, id) => M.estadoDoCombatente(M.combatenteDe(x.encontro, id), x.sessoes);
const reacoes = (x) => ["a", "b"].map((id) => V.acoesUsadas252(estadoDe(x, id), x.encontro.rodada, "reacao"));
for (const id of ["a", "b"]) m = M.comEstado(m, id, V.emAcoesUsadas(estadoDe(m, id), 1, "reacao", 1));
const passa = (x) => R(x, { tipo: "PROXIMO_TURNO", derivados: der2 });
const vezDeB = passa(m);
t("a vez de B devolve só as de B", [vezDeB.encontro.ativoId, reacoes(vezDeB)], ["b", [1, 0]]);
t("Voltar Turno traz o gasto de volta", reacoes(voltarTurno(vezDeB).mundo), [1, 1]);
const bReage = M.comEstado(vezDeB, "b", V.emAcoesUsadas(estadoDe(vezDeB, "b"), 1, "reacao", 1));
const rodada2 = passa(bReage);
t("na rodada 2, a vez de A devolve as de A e não as de B", [rodada2.encontro.rodada, reacoes(rodada2)], [2, [0, 1]]);

if (bad.length) { console.log(`FALHAS (${bad.length}):\n${bad.join("\n")}`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

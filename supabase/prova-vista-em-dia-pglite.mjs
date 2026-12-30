/* Prova LOCAL de `vista_em_dia` (2026-12-25), em PGlite. Não toca no Supabase.
     node supabase/prova-vista-em-dia-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist
   O jogador pergunta se a visão anda, e a resposta é só verdadeiro, falso ou nulo. Parte do banco de antes, com um projetor já
   de pé, e aplica a migração duas vezes por cima. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SUPABASE_FALSO, mesaDaProva, retratoDoBanco, semAMudanca } from "./prova-apoio.mjs";
const dist = process.argv[2];
if (!dist) { console.error("Uso: node supabase/prova-vista-em-dia-pglite.mjs <pasta dist do @electric-sql/pglite>"); process.exit(2); }
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const SQL = ler("./salas.sql");
const MIGRA = ler("./migrations/20261225230000_sala_vista_em_dia.sql");
const de = SQL.indexOf("-- A VISTA ANDA?");
const ate = SQL.indexOf("$$;\n", de) + 4;
if (de < 0) throw new Error("bloco não achado no salas.sql");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const banco = async (sql) => { const db = new PGlite({ extensions: { pgcrypto } }); await db.exec(SUPABASE_FALSO); await db.exec(sql); return db; };

const db = await banco(semAMudanca(SQL, [[SQL.slice(de, ate), ""], ["'vista_em_dia', ", ""]]));
const { S, U, como, certo, su } = await mesaDaProva(db);
const perguntar = async (conta, sala = S) => { const r = await como(conta, "select public.vista_em_dia($1) as r", [sala]); return r.erro ?? r.rows[0].r; };
const todos = async () => Promise.all([U.L, U.R, U.E, U.M].map((c) => perguntar(c)));
t("antes: a função não existe", /does not exist/.test(await perguntar(U.L)), true);
await certo(U.M, "select public.assumir_projetor($1,'aparelho-secreto',1)", [S]);
for (const vez of [1, 2]) {
  let erro = null;
  try { await db.exec(MIGRA); } catch (e) { erro = e.message; }
  t(`a migração pela ${vez}ª vez`, erro, null);
}

t("projetor de pé: em dia para jogador, espectadora e Mestre", await todos(), [true, true, true, true]);
const venceuHa = (s) => su("update public.sala_projetor set vence_em = now() - make_interval(secs => $2) where sala_id = $1", [S, s]);
await venceuHa(12);
t("venceu há pouco (troca de Mestre, chamada lenta): ainda em dia", await todos(), [true, true, true, true]);
await venceuHa(21);
t("parou", await todos(), [false, false, false, false]);
await certo(U.C, "select public.assumir_projetor($1,'outro',1)", [S]);
t("outro Mestre assume, e volta", await todos(), [true, true, true, true]);
await venceuHa(21);

t("o jogador segue sem ler a linha do projetor", (await certo(U.L, "select * from public.sala_projetor")).length, 0);
t("a resposta é um booleano só", (await certo(U.L, "select pg_typeof(public.vista_em_dia($1))::text as t", [S]))[0].t, "boolean");
t("quem é de fora recebe o mesmo de uma Sala que não existe", [await perguntar(U.X), await perguntar(U.X, "00000000-0000-4000-8000-00000000dead")], [null, null]);
t("sem entrar, nem chama", /permission denied/.test(await perguntar(null)), true);
await su("update sala_interno.tetos set vtt_mapa = false");
t("mapa desligado: não se sabe", await todos(), [null, null, null, null]);
await su("update sala_interno.tetos set vtt_mapa = true");
await certo(U.M, "select public.remover_membro($1,$2)", [S, U.L]);
t("removida: não se sabe", await perguntar(U.L), null);
await su("delete from public.sala_projetor where sala_id = $1", [S]);
t("Sala que nunca teve projetor: não se sabe", await perguntar(U.R), null);
await certo(U.M, "select public.assumir_projetor($1,'a1',1)", [S]);
await certo(U.M, "select public.fechar_sala($1)", [S]);
t("Sala fechada: não se sabe", await perguntar(U.R), null);
t("a função não grava nada", (await su("select provolatile as v from pg_proc where proname = 'vista_em_dia'"))[0].v, "s");

const novo = await banco(SQL);
const [a, b] = [await retratoDoBanco(db), await retratoDoBanco(novo)];
for (const k of Object.keys(a)) t(`banco migrado igual ao salas.sql novo: ${k}`, a[k], b[k]);

if (bad.length) { console.error(bad.join("\n").slice(0, 4000)); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

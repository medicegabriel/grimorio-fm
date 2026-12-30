/* Prova LOCAL da nota solta de jogador que chega a todo o público dela na cena (2026-12-25), em PGlite. Não toca no Supabase.
     node supabase/prova-nota-solta-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist
   Simula o banco de antes (o salas.sql sem a mudança), grava notas, aplica a migração duas vezes por cima e confere quem lê e quem
   grava. No fim, o banco migrado e o salas.sql novo têm de ser iguais em funções, permissões, políticas e tabelas. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SUPABASE_FALSO, chamadaDe, mesaDaProva, retratoDoBanco, semAMudanca } from "./prova-apoio.mjs";
const dist = process.argv[2];
if (!dist) { console.error("Uso: node supabase/prova-nota-solta-pglite.mjs <pasta dist do @electric-sql/pglite>"); process.exit(2); }
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const SQL = ler("./salas.sql");
const MIGRA = ler("./migrations/20261225220000_sala_nota_solta.sql");
const corte = (de, ate) => { const i = SQL.indexOf(de); const f = SQL.indexOf(ate, i); if (i < 0 || f < i) throw new Error(`não achado: ${de}`); return SQL.slice(i, f); };
export const ANTES_DA_NOTA_SOLTA = [
  [corte("-- Tem área em algum piso da cena agora", "create or replace function sala_interno.tem_bloco"), ""],
  [corte("        -- A nota solta não tem lugar, e chega", "drop policy if exists \"publico le o material\""), "        and sala_interno.tem_area(sala_id, cena_id, piso)))));\n\n"],
  [corte("  v_solta  boolean :=", "  v_d      public.sala_desenhos;"), ""],
  ["not (case when v_solta then sala_interno.na_cena(p_sala, p_cena_id)\n      else sala_interno.tem_area(p_sala, p_cena_id, p_piso) end)) then", "not sala_interno.tem_area(p_sala, p_cena_id, p_piso)) then"],
  [corte("  if v_solta then\n", "  select * into v_d from public.sala_desenhos d where d.sala_id = p_sala and d.desenho_id = p_desenho_id for update;\n  -- Regravar"), ""],
  ["'tem_area', 'na_cena',", "'tem_area',"],
];

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const banco = async (sql) => { const db = new PGlite({ extensions: { pgcrypto } }); await db.exec(SUPABASE_FALSO); await db.exec(sql); return db; };

const db = await banco(semAMudanca(SQL, ANTES_DA_NOTA_SOLTA));
const { S, U, como, su, area } = await mesaDaProva(db);
const NOMES = { M: U.M, C: U.C, L: U.L, R: U.R, N: U.N, Z: U.Z, E: U.E, X: U.X };
let op = 0;
const gravar = async (conta, id, dados, publico = "todos", cena = "c1", piso = "terreo") => {
  const r = await como(conta, "select public.gravar_desenho($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb) as r", [S, `op-${++op}`, id, cena, piso, JSON.stringify(dados), JSON.stringify(publico)]);
  return r.erro ?? true;
};
const solta = (texto) => ({ tipo: "nota", x: null, y: null, titulo: texto, texto });
const presa = (texto) => ({ tipo: "nota", x: 10, y: 20, titulo: texto, texto });
const quemLe = async (id) => {
  const out = [];
  for (const [n, c] of Object.entries(NOMES)) {
    const r = await como(c, "select desenho_id from public.sala_desenhos where desenho_id = $1", [id]);
    if (r.erro) out.push(`${n}:${r.erro}`); else if (r.rows.length) out.push(n);
  }
  return out;
};
const pisoDe = async (id) => (await su("select piso from public.sala_desenhos where desenho_id = $1", [id]))[0]?.piso;

/* ---------------------------------------------------------------- o banco de antes, com dados */

await gravar(U.N, "antiga", solta("do porão"), "todos", "c1", "porao");
await gravar(U.N, "antiga-presa", presa("alfinete"), "todos", "c1", "porao");
await gravar(U.N, "antiga-traco", { tipo: "desenho", forma: "linha", pontos: [[1, 1], [2, 2]] }, "todos", "c1", "porao");
await gravar(U.M, "do-mestre", { camada: "mestre", tipo: "nota", x: null, y: null }, "todos", "c1", "porao");
t("antes: a solta do porão só chega a quem está no porão, e o piso vai na linha", [await quemLe("antiga"), await pisoDe("antiga")], [["M", "C", "N"], "porao"]);

for (const vez of [1, 2]) {
  let erro = null;
  try { await db.exec(MIGRA); } catch (e) { erro = e.message; }
  t(`a migração pela ${vez}ª vez`, erro, null);
}
t("a segunda vez não regrava as linhas", (await su("select versao::int as v from public.sala_desenhos where desenho_id = 'antiga'"))[0].v, 2);

/* ---------------------------------------------------------------- quem lê */

t("a já gravada chega a quem está na cena, e perde o piso do autor", [await quemLe("antiga"), await pisoDe("antiga")], [["M", "C", "L", "R", "N", "E"], "terreo"]);
t("a presa e o desenho seguem pedindo área no piso", [await quemLe("antiga-presa"), await quemLe("antiga-traco"), await pisoDe("antiga-presa")], [["M", "C", "N"], ["M", "C", "N"], "porao"]);
t("a camada do Mestre continua dele", await quemLe("do-mestre"), ["M", "C"]);

t("Nina grava do porão, e a linha não diz de onde", [await gravar(U.N, "n1", solta("oi"), "todos", "c1", "porao"), await pisoDe("n1"), await quemLe("n1")], [true, "terreo", ["M", "C", "L", "R", "N", "E"]]);
t("nenhuma coluna que Rui lê diz o porão", JSON.stringify((await como(U.R, "select * from public.sala_desenhos where desenho_id = 'n1'")).rows).includes("porao"), false);
await gravar(U.N, "n2", solta("só da Lia"), [U.L], "c1", "porao");
t("só o público dela", await quemLe("n2"), ["M", "C", "L", "N"]);
await gravar(U.N, "n3", solta("só minha"), [U.N], "c1", "porao");
t("só do autor e dos Mestres", await quemLe("n3"), ["M", "C", "N"]);
await gravar(U.N, "n4", solta("de fora"), [U.X, U.Z], "c1", "porao");
t("no público, mas fora da Sala ou da cena, não lê", await quemLe("n4"), ["M", "C", "N"]);
t("a contagem de Rui não conta o que ele não lê", (await como(U.R, "select count(*)::int as n from public.sala_desenhos")).rows[0].n, 2);

/* o formato: só a nota sem x e sem y */
for (const [nome, dados] of [["meio ponto", { ...solta("a"), x: 5 }], ["só o y", { ...solta("a"), y: 5 }], ["x zero", { ...solta("a"), x: 0, y: 0 }],
  ["x em texto vazio", { ...solta("a"), x: "", y: "" }], ["outro tipo", { ...solta("a"), tipo: "desenho" }], ["sem tipo", { x: null, y: null }]]) {
  t(`${nome}: Lia não grava no porão, onde não tem área`, await gravar(U.L, "torta", dados, "todos", "c1", "porao"), "Sem Permissão");
}
t("sem as chaves x e y também é solta", await gravar(U.L, "l0", { tipo: "nota", titulo: "a" }, "todos", "c1", "porao"), true);

/* ---------------------------------------------------------------- quem grava */

t("não grava: espectadora, quem está noutra cena e quem é de fora", [await gravar(U.E, "x1", solta("a")), await gravar(U.Z, "x1", solta("a")), await gravar(U.X, "x1", solta("a"))],
  ["Sem Permissão", "Sem Permissão", "Sala Ausente"]);
t("sem entrar, nem chama", /permission denied/.test(await gravar(null, "x1", solta("a"))), true);
t("na camada do Mestre, não", await gravar(U.L, "x1", { ...solta("a"), camada: "mestre" }), "Sem Permissão");
t("a de outra pessoa, não", await gravar(U.R, "n1", solta("trocada")), "Sem Permissão");
t("piso e cena que não existem", [await gravar(U.L, "x1", solta("a"), "todos", "c1", "sotao"), await gravar(U.L, "x1", solta("a"), "todos", "c9")], ["Operação Inválida", "Operação Inválida"]);
t("público malfeito", await gravar(U.L, "x1", solta("a"), { a: 1 }), "Operação Inválida");
t("os tetos continuam", await gravar(U.L, "x1", { ...solta("a"), titulo: "a".repeat(121) }), "Operação Grande Demais");
t("nada disso ficou", (await su("select count(*)::int as n from public.sala_desenhos where desenho_id in ('x1', 'torta')"))[0].n, 0);

/* Prender volta a pedir área, soltar volta a dispensar */
t("Nina não prende no térreo", await gravar(U.N, "n1", presa("oi"), "todos", "c1", "terreo"), "Sem Permissão");
t("e prende no porão, onde só quem tem área a lê", [await gravar(U.N, "n1", presa("oi"), "todos", "c1", "porao"), await pisoDe("n1"), await quemLe("n1")], [true, "porao", ["M", "C", "N"]]);
t("solta de novo, volta a todos", [await gravar(U.N, "n1", solta("oi"), "todos", "c1", "porao"), await quemLe("n1")], [true, ["M", "C", "L", "R", "N", "E"]]);
t("apagar", [(await como(U.N, "select public.apagar_desenho($1,'ap1','n1')", [S])).erro ?? true, (await su("select apagado, dados from public.sala_desenhos where desenho_id = 'n1'"))[0]], [true, { apagado: true, dados: {} }]);

/* ---------------------------------------------------------------- quem perde o acesso */

await area(U.R, "c1", "terreo", false);
t("Rui sem área nenhuma na cena deixa de ler, e não grava", [(await quemLe("antiga")).includes("R"), await gravar(U.R, "x1", solta("a"))], [false, "Sem Permissão"]);
await area(U.R, "c1", "terreo");
await su("update public.sala_membros set epoca_vista = epoca_vista + 1 where sala_id = $1 and conta = $2", [S, U.R]);
t("a área de uma época velha não vale", (await quemLe("antiga")).includes("R"), false);
await como(U.M, "select public.remover_membro($1,$2)", [S, U.L]);
t("removida não lê nem grava", [(await quemLe("antiga")).includes("L"), await gravar(U.L, "x1", solta("a"))], [false, "Sala Ausente"]);

/* o teto de 500 vale para a solta */
await su(`insert into public.sala_desenhos (sala_id, desenho_id, autor, cena_id, piso, dados) select $1, 'cheio-' || i, $2, 'c1', 'porao', '{}' from generate_series(1, 500) i`, [S, U.N]);
t("500 vagas", await gravar(U.N, "x1", solta("a"), "todos", "c1", "porao"), "Limite da Sala");

/* ---------------------------------------------------------------- a migração e o salas.sql novo dizem o mesmo */

const novo = await banco(SQL);
const [a, b] = [await retratoDoBanco(db), await retratoDoBanco(novo)];
for (const k of Object.keys(a)) t(`banco migrado igual ao salas.sql novo: ${k}`, a[k], b[k]);
await novo.exec(MIGRA);
t("por cima do salas.sql novo, a migração não muda nada", await retratoDoBanco(novo), b);
const estranho = await banco(SQL);
await estranho.exec("create or replace function public.gravar_desenho(p_sala uuid, p_op text, p_desenho_id text, p_cena_id text, p_piso text, p_dados jsonb, p_publico jsonb) returns jsonb language sql as $$ select null::jsonb $$");
let parou = null;
try { await estranho.exec(MIGRA); } catch (e) { parou = e.message; await estranho.exec("rollback"); }
t("função desconhecida: para e não muda nada", parou, "gravar_desenho diferente da esperada");
t("anon não chama na_cena", /permission denied/.test((await chamadaDe(db)(null, "select sala_interno.na_cena($1,'c1')", [S])).erro ?? ""), true);

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

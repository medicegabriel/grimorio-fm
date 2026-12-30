/* Prova LOCAL das Notas do Narrador só para os Mestres (2026-12-23), em PGlite. Não toca no Supabase.
     node supabase/prova-notas-do-narrador-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist
   Simula o banco de hoje: roda o salas.sql SEM o bloco novo, grava uma ficha com notas, aplica a migração e, no
   fim, cola o SQL antigo de novo por cima. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-salas-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8");
const SQL = ler("./salas.sql").replace(/\r\n/g, "\n");
const MIGRA = ler("./migrations/20261223190000_sala_notas_do_narrador.sql");
const DE = SQL.indexOf("-- NOTAS DO NARRADOR (2026-12-23)");
const ATE = SQL.indexOf("drop policy if exists \"dono e destinatario leem\"");
if (DE < 0 || ATE < DE) throw new Error("bloco das notas não achado no salas.sql");
const ANTIGO = SQL.slice(0, SQL.lastIndexOf("-- ----", DE)) + SQL.slice(ATE);

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const igual = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
const t = (nome, real, esp) => {
  if (igual(real, esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const db = new PGlite({ extensions: { pgcrypto } });
const avisos = [];
const comAvisos = { onNotice: (n) => avisos.push(n.message) };

/* ---------------------------------------------------------------- o Supabase de mentira */

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade,
    provider text not null, identity_data jsonb not null default '{}', last_sign_in_at timestamptz, created_at timestamptz default now());
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema realtime;
  create function realtime.topic() returns text language sql stable as
    $$ select nullif(current_setting('realtime.topic', true), '') $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text not null,
    extension text not null, payload jsonb);
  alter table realtime.messages enable row level security;
  grant usage on schema realtime to authenticated;
  grant select, insert on realtime.messages to authenticated;
  grant execute on function realtime.topic() to authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);

const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = {
  M: uid("a1"), C: uid("c1"), J1: uid("b1"), J2: uid("b2"), E: uid("e1"), N: uid("f1"),
  X1: uid("d1"), X2: uid("d2"), X3: uid("d3"), A: uid("0a"),
};
await db.query(`insert into auth.users (id, raw_user_meta_data, email) values
  ($1, '{"full_name":"Mestra Yuki","avatar_url":"https://cdn.exemplo/m.png"}', 'm@exemplo.com'),
  ($2, '{"name":"Caio"}', 'c@exemplo.com'),
  ($3, '{"user_name":"lia_jogadora","picture":"http://inseguro/x.png"}', 'j1@exemplo.com'),
  ($4, '{"full_name":"Rui"}', 'j2@exemplo.com'),
  ($5, '{"full_name":"Espectadora"}', 'e@exemplo.com'),
  ($6, '{"full_name":"Estranho"}', 'n@exemplo.com'),
  ($7, '{}', 'so-email@exemplo.com'),
  ($8, '{"full_name":"X2"}', null), ($9, '{"full_name":"X3"}', null), ($10, '{}', null)`,
[U.M, U.C, U.J1, U.J2, U.E, U.N, U.X1, U.X2, U.X3, U.A]);
await db.exec("insert into auth.identities (user_id, provider, identity_data) select id, 'google', raw_user_meta_data from auth.users");

/* ---------------------------------------------------------------- quem chama */

async function como(conta, sql, params = [], { anonima = false, topico = null } = {}) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
      const claims = conta ? JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: anonima }) : "";
      await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
      if (topico) await tx.query("select set_config('realtime.topic', $1, true)", [topico]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) {
    return { erro: e.message, detalhe: e.detail ?? null };
  }
}
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
const erro = async (...a) => (await como(...a)).erro ?? null;
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const versao = async (sala) => Number((await su("select versao from public.sala_estado where sala_id = $1", [sala]))[0]?.versao);
const J = (v) => JSON.stringify(v);

await db.exec(ANTIGO, comAvisos);

const [criada] = await linhas(U.M, "select * from public.criar_sala('site','abcd','Mesa')");
const S = criada.sala_id;
const entrar = (conta, papel = "jogador") => linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [criada.codigo, papel]);
await entrar(U.J1); await entrar(U.E, "espectador"); await entrar(U.C);
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
for (const id of ["orc", "lobo"]) {
  await linhas(U.M, "select public.adicionar_combatente($1,$2,'criatura',$2,null,null,null)", [S, id]);
  await linhas(U.M, "select public.definir_visao($1,$2,'aberta')", [S, id]);
}
const SEGREDO = "O orc trai o grupo";
const gravar = (conta, id, dados, v) => como(conta, "select public.gravar_ficha($1,$2,'ficha',$3::jsonb,$4) as v", [S, id, J(dados), v]);
const veFicha = async (conta, id) => (await linhas(conta,
  "select parte, dados, versao::int as versao from public.sala_fichas where combatente = $1 order by parte", [id]));

await gravar(U.M, "orc", { name: "Orc", narratorNotes: SEGREDO }, 0);
t("antes da migração o jogador lia a nota", (await veFicha(U.J1, "orc"))[0].dados.narratorNotes, SEGREDO);

await db.exec(MIGRA, comAvisos);
await db.exec(MIGRA, comAvisos);
ok++;

const soFicha = [{ parte: "ficha", dados: { name: "Orc" }, versao: 2 }];
t("ficha já gravada: o jogador não lê a nota", await veFicha(U.J1, "orc"), soFicha);
t("o espectador também não", JSON.stringify(await veFicha(U.E, "orc")).includes(SEGREDO), false);
const doMestre = [{ parte: "ficha", dados: { name: "Orc" }, versao: 2 }, { parte: "mestre", dados: { narratorNotes: SEGREDO }, versao: 1 }];
t("o Mestre lê a linha separada", await veFicha(U.M, "orc"), doMestre);
t("o co-Mestre lê também", await veFicha(U.C, "orc"), doMestre);

await gravar(U.M, "lobo", { name: "Lobo", narratorNotes: "Foge com 10 de Vida" }, 0);
t("ficha nova: jogador sem a nota", await veFicha(U.J1, "lobo"), [{ parte: "ficha", dados: { name: "Lobo" }, versao: 1 }]);
await gravar(U.M, "lobo", { name: "Lobo Alfa", narratorNotes: "Foge com 5" }, 1);
t("nota trocada", (await veFicha(U.M, "lobo"))[1], { parte: "mestre", dados: { narratorNotes: "Foge com 5" }, versao: 2 });
await gravar(U.M, "lobo", { name: "Lobo", narratorNotes: "Foge com 5" }, 2);
t("nota igual não sobe versão", (await veFicha(U.M, "lobo"))[1].versao, 2);
await gravar(U.M, "lobo", { name: "Lobo" }, 3);
t("ficha sem o campo não apaga a nota", (await veFicha(U.M, "lobo"))[1].dados, { narratorNotes: "Foge com 5" });
await gravar(U.M, "lobo", { name: "Lobo", narratorNotes: "" }, 4);
t("nota apagada some da linha do Mestre", (await veFicha(U.M, "lobo"))[1].dados, { narratorNotes: "" });
t("nota vazia fica na ficha", (await veFicha(U.J1, "lobo")), [{ parte: "ficha", dados: { name: "Lobo", narratorNotes: "" }, versao: 5 }]);
t("ninguém grava a parte do Mestre direto",
  await erro(U.M, "select public.gravar_ficha($1,'lobo','mestre','{}'::jsonb,0)", [S]), "Operação Inválida");
t("o jogador não grava ficha de criatura", (await gravar(U.J1, "lobo", { name: "x" }, 5)).erro, "Sem Permissão");

/* A ficha que sai leva a linha do Mestre. */
await linhas(U.M, "select public.remover_combatente($1,'lobo')", [S]);
t("combatente tirado não deixa linha", await su("select parte from public.sala_fichas where combatente = 'lobo'"), []);
await gravar(U.M, "orc", { name: "Orc", narratorNotes: SEGREDO }, 2);
await db.query("delete from public.sala_fichas where combatente = 'orc' and parte = 'ficha'");
t("ficha apagada leva as notas", await su("select parte from public.sala_fichas where combatente = 'orc'"), []);
await gravar(U.M, "orc", { name: "Orc", narratorNotes: SEGREDO }, 0);

/* Alguém cola um salas.sql sem o bloco por cima (o do mapa, por exemplo): continua fechado. */
await db.exec(ANTIGO, comAvisos);
t("depois do SQL antigo, jogador segue sem a nota", await veFicha(U.J1, "orc"), [{ parte: "ficha", dados: { name: "Orc" }, versao: 1 }]);
await gravar(U.M, "orc", { name: "Orc", narratorNotes: "Outra" }, 1);
t("e a ficha nova segue separada", (await veFicha(U.J1, "orc"))[0].dados, { name: "Orc" });

/* E o salas.sql novo, inteiro, por cima de tudo. */
await db.exec(SQL, comAvisos);
t("o salas.sql novo roda por cima", (await veFicha(U.J1, "orc")).map((l) => l.parte), ["ficha"]);

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHARAM, ${ok} passaram`); process.exit(1); }
console.log(`Notas do Narrador: TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

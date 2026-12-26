/* Prova LOCAL das travas de volume do Supabase (2026-12-23), num Postgres de verdade (PGlite), sem tocar no projeto. As travas de
   custo do R2 estão em prova-midia-pglite.mjs, parte 6.

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o `dist` dele:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-travas-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   1. a cota da nuvem pessoal (20261223120000_cota_da_nuvem.sql): linhas, bytes, chaves do VTT, lápides, conta anônima, TRUNCATE
   2. o Registro da Sala: chat só com id, texto e autor, teto por membro, e o Mestre com o orçamento dele
   3. o nome e o avatar só de auth.identities
   4. fichas, cenas e desenhos por Sala, e Salas guardadas por conta
   5. o teto de linhas do balanceamento
   O PGlite tem uma conexão só: a trava por conta contra dois envios ao mesmo tempo é conferida pelo texto, não por corrida. */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { IDENTIDADES } from "./prova-apoio.mjs";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-travas-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (arq) => readFileSync(new URL(arq, import.meta.url), "utf8");

let ok = 0;
const bad = [];
process.on("exit", (codigo) => { if (codigo !== 0 && bad.length) console.error(bad.join("\n")); });
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
  ${IDENTIDADES}
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema realtime;
  create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text not null,
    extension text not null, event text, payload jsonb, private boolean default true);
  alter table realtime.messages enable row level security;
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql security definer as
    $$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
  grant usage on schema realtime to authenticated;
  grant select, insert on realtime.messages to authenticated;
  grant execute on function realtime.topic() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner uuid);
  alter table storage.objects enable row level security;
  create schema cron;
  create function cron.schedule(text, text, text) returns bigint language sql as $$ select 1::bigint $$;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), J1: uid("b1"), J2: uid("b2"), E: uid("e1"), N: uid("f1") };
const COTA = ler("migrations/20261223120000_cota_da_nuvem.sql");
const BALANCO = ler("balanceamento.sql").replace("create extension if not exists pg_cron with schema pg_catalog;", "");
await db.exec(ler("esquema.sql"));
await db.exec(ler("migrations/20261208190132_guarda_chaves_vtt.sql"));

const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const J = (v) => JSON.stringify(v);
async function como(conta, sql, params = [], anonima = false) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: conta, role: "authenticated", is_anonymous: anonima })]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) { return { erro: e.message, codigo: e.code }; }
}
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
const um = async (conta, sql, p = [], anonima = false) => { const r = await como(conta, sql, p, anonima); return r.erro ? `${r.erro} ${r.codigo}` : "ok"; };
const r0 = async (conta, fn, args) => {
  const x = await como(conta, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
  return x.erro ?? x.rows?.[0]?.r;
};
const ruido = (n) => { let s = ""; let h = 7; while (s.length < n) { h = (Math.imul(h, 1103515245) + 12345) >>> 0; s += h.toString(36); } return s.slice(0, n); }; // não comprime

await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra","avatar_url":"https://cdn.discordapp.com/avatars/1/a.png"}'),
  ($2, '{"full_name":"Caio","avatar_url":"https://rastreador.exemplo/x.png"}'), ($3, '{"name":"Lia","picture":"https://lh3.googleusercontent.com.mal.exemplo/x.png"}'),
  ($4, '{"full_name":"Bia"}'), ($5, '{"full_name":"Nina"}')`, Object.values(U));

/* ---------------------------------------------------------------- 1. a cota da nuvem pessoal */

const K = "fm_creatures_afty_v1";
const CHEIA = "Nuvem Cheia 22GNC";
const ficha = (conta, id, dados, apagado = false) => um(conta, `insert into public.fichas (user_id, chave, id, dados, apagado) values ($1,$2,$3,$4,$5)
  on conflict (user_id, chave, id) do update set dados = excluded.dados, apagado = excluded.apagado`, [conta, K, id, dados && J(dados), apagado]);
const chave = (conta, nome, valor) => um(conta, `insert into public.chaves (user_id, chave, valor) values ($1,$2,$3)
  on conflict (user_id, chave) do update set valor = excluded.valor`, [conta, nome, valor]);
t("antes da cota, a ficha entra", await ficha(U.M, "velha", { a: 1 }), "ok");
await db.exec(COTA);
await su("update nuvem_interna.tetos set fichas_linhas = 5, fichas_bytes = 20000, chaves_linhas = 4, chaves_bytes = 20000, lapides_linhas = 2");
await db.exec(COTA);
t("rodar de novo não volta o teto mudado", (await su("select fichas_linhas from nuvem_interna.tetos"))[0].fichas_linhas, 5);
t("os tetos que nascem", (await su(`select column_name::text as c, column_default as d from information_schema.columns where table_schema = 'nuvem_interna' and column_name <> 'id' order by 1`)).map((x) => [x.c, x.d]),
  [["chaves_bytes", "62914560"], ["chaves_linhas", "2000"], ["fichas_bytes", "62914560"], ["fichas_linhas", "6000"], ["lapides_linhas", "10000"]]);

t("fichas: cinco linhas cabem, a sexta não", [await ficha(U.M, "f2", {}), await ficha(U.M, "f3", {}), await ficha(U.M, "f4", {}), await ficha(U.M, "f5", {}), await ficha(U.M, "f6", {})], ["ok", "ok", "ok", "ok", CHEIA]);
t("no teto, regravar e apagar passam", [await ficha(U.M, "f5", { a: 2 }), await ficha(U.M, "f4", null, true)], ["ok", "ok"]);
t("a lápide nova também conta linha", await ficha(U.M, "nunca", null, true), CHEIA);
t("a outra conta tem a cota dela", await ficha(U.J1, "f1", {}), "ok");
t("bytes: o que passa do teto não entra", [await ficha(U.M, "f3", { x: ruido(12000) }), await ficha(U.M, "f2", { x: ruido(12000) })], ["ok", CHEIA]);
t("a recusada não estragou a que estava", (await su("select dados from public.fichas where user_id = $1 and id = 'f2'", [U.M]))[0].dados, {});
await su("update nuvem_interna.tetos set fichas_bytes = 5000");
t("acima do teto: encolher, regravar igual e apagar passam, crescer não", [await ficha(U.M, "f3", { x: ruido(12000) }), await ficha(U.M, "f3", { x: ruido(11000) }), await ficha(U.M, "f5", { x: ruido(500) }), await ficha(U.M, "f3", null, true)],
  ["ok", "ok", CHEIA, "ok"]);
t("um lote recusado não grava nada", [await um(U.J2, "insert into public.fichas (user_id, chave, id, dados) select $1, $2, 'l' || i, '{}' from generate_series(1, 6) i", [U.J2, K]),
  (await su("select 1 from public.fichas where user_id = $1", [U.J2])).length], [CHEIA, 0]);

t("chaves: quatro linhas, e a quinta não", [await chave(U.M, "fm_a_v1", "1"), await chave(U.M, "fm_b_v1", "1"), await chave(U.M, "fm_c_v1", "1")], ["ok", "ok", "ok"]);
const vtt = (conta, nome, valor, base = 0) => r0(conta, "gravar_chave_vtt", [nome, valor, base]);
t("a chave do VTT, que a RLS esconde, também conta", [(await vtt(U.M, "afty_cena_v1:c1", "x"))?.estado, await chave(U.M, "fm_d_v1", "1"), await vtt(U.M, "afty_cena_v1:c2", "x")], ["gravada", CHEIA, "Nuvem Cheia"]);
t("chaves: bytes", [await chave(U.M, "fm_a_v1", ruido(15000)), await chave(U.M, "fm_b_v1", ruido(15000)), await chave(U.M, "fm_a_v1", "1"), await chave(U.M, "fm_b_v1", ruido(15000))], ["ok", CHEIA, "ok", "ok"]);
const lapides = [];
for (let i = 0; i < 4; i++) {
  await vtt(U.J1, `afty_cena_v1:z${i}`, "x");
  const r = await r0(U.J1, "apagar_chave_vtt", [`afty_cena_v1:z${i}`, 1]);
  lapides.push(r?.estado ?? r);
}
t("lápides do VTT têm teto", lapides, ["apagada", "apagada", "Nuvem Cheia", "Nuvem Cheia"]);
t("a conta anônima não grava", [await um(U.N, "insert into public.fichas (user_id, chave, id, dados) values ($1,$2,'x','{}')", [U.N, K], true), await um(U.N, "insert into public.chaves (user_id, chave, valor) values ($1,'fm_x_v1','1')", [U.N], true)],
  ["Sem Permissão 42501", "Sem Permissão 42501"]);
t("TRUNCATE saiu das três", await su(`select count(*)::int as n from information_schema.role_table_grants where table_schema = 'public' and table_name in ('fichas','chaves','chaves_apagadas')
  and grantee in ('anon','authenticated') and privilege_type in ('TRUNCATE','TRIGGER','REFERENCES')`), [{ n: 0 }]);
t("ninguém mexe nos tetos", /permission denied/.test(await um(U.M, "update nuvem_interna.tetos set fichas_linhas = 1000000")), true);
t("a trava por conta vem antes da soma", COTA.indexOf("pg_advisory_xact_lock(") < COTA.indexOf("into v_linhas, v_bytes"), true);

/* ---------------------------------------------------------------- 2. o Registro */

const SQL = ler("salas.sql");
await db.exec(SQL);
await db.exec(SQL);
await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 20, salas_por_dia = 100");
const abrir = async (conta, nome = "Mesa") => (await linhas(conta, "select * from public.criar_sala('afty','abcd',$1,2)", [nome]))[0];
const s = await abrir(U.M);
const S = s.sala_id;
let nOp = 0;
const lobo = { id: "lobo", tipo: "criatura", nome: "Lobo", visao: "aberta", iniciativa: { total: 15, mod: 2 } };
const orc = { ...lobo, id: "orc", nome: "Orc" };
let versaoDoc = 0;
const gravarDoc = async (sessoes = []) => {
  const r = await r0(U.M, "gravar_encontro", [S, J({ opId: `d${++nOp}`, esperado: { versao: versaoDoc }, documento: { status: "ativo", rodada: 1, ativoId: "lobo", combatentes: [lobo, orc], regras: { modo: "livre", excecoes: {} } }, sessoes })]);
  if (typeof r !== "string") versaoDoc++;
  return typeof r === "string" ? r : "ok";
};
t("o Encontro grava", await gravarDoc(), "ok");
for (const [c, p] of [[U.J1, "jogador"], [U.J2, "jogador"], [U.E, "espectador"]]) t(`entra ${p}`, (await linhas(c, "select erro from public.entrar_na_sala($1,'abcd',$2)", [s.codigo, p])), [{ erro: null }]);
const op = async (conta, especie, dados = {}, escondida = false) => {
  const r = await como(conta, "select * from public.gravar_operacao($1,$2,$3::jsonb,$4)", [S, especie, J({ id: `o${++nOp}`, ...dados }), escondida]);
  return r.erro ?? "ok";
};
const chat = (conta, extra = {}) => op(conta, "chat", { texto: "Oi", ...extra });
t("chat: o campo a mais não é guardado", [await chat(U.J1, { lixo: "x".repeat(60000), autor: { papel: "mestre", combatente: "y".repeat(30000), extra: 1 } }), Object.keys((await su("select dados from public.sala_operacoes where sala_id = $1 order by seq desc limit 1", [S]))[0].dados).sort(),
  (await su("select dados -> 'autor' as a from public.sala_operacoes where sala_id = $1 order by seq desc limit 1", [S]))[0].a], ["ok", ["autor", "id", "texto"], { conta: U.J1, papel: "jogador" }]);
t("chat: o combatente do autor fica quando é um id", [await chat(U.J1, { autor: { combatente: "pj-lia" } }), (await su("select dados #>> '{autor,combatente}' as c from public.sala_operacoes where sala_id = $1 order by seq desc limit 1", [S]))[0].c], ["ok", "pj-lia"]);
await su("update sala_interno.tetos set chat_por_membro = 4, operacoes_por_membro = 6");
t("chat: o teto é por membro", [await chat(U.J1), await chat(U.J1), await chat(U.J1), await chat(U.J2), await chat(U.M)], ["ok", "ok", "Limite de Mensagens", "ok", "ok"]);
const rolar = (conta) => op(conta, "rolagem", { rolagem: { total: 3 } });
t("as operações também", [await rolar(U.J1), await rolar(U.J1), await rolar(U.J1), await rolar(U.J2)], ["ok", "ok", "Limite de Operações", "ok"]);
await su("update sala_interno.tetos set chat_por_membro = 1000, operacoes_por_membro = 2500, registro_bytes_por_sala = 60000");
const cheio = [];
for (let i = 0; i < 40; i++) cheio.push(await op(i % 2 ? U.J1 : U.J2, "rolagem", { rolagem: { total: 1, t: "x".repeat(3000) } }));
await su("update sala_interno.tetos set registro_bytes_por_sala = 1200");
t("os jogadores enchem o orçamento deles", [cheio.includes("Registro Cheio"), await chat(U.E)], [true, "Registro Cheio"]);
t("e o Mestre segue escrevendo", [await chat(U.M), await rolar(U.M)], ["ok", "ok"]);
await su("update sala_interno.tetos set registro_bytes_por_sala = 31457280");
t("o contador bate com o Registro", (await su(`select (select sum(ops)::int from sala_interno.registro_uso where sala_id = $1) = count(*) and (select sum(bytes) from sala_interno.registro_uso where sala_id = $1) = sum(octet_length(dados::text)) as r
  from public.sala_operacoes where sala_id = $1`, [S]))[0].r, true);

/* ---------------------------------------------------------------- 3. nome e avatar */

t("avatar só do Google e do Discord", (await su("select nome, avatar from public.sala_membros where sala_id = $1 order by nome", [S])).map((x) => [x.nome, x.avatar]),
  [["Bia", null], ["Caio", null], ["Lia", null], ["Mestra", "https://cdn.discordapp.com/avatars/1/a.png"]]);
await su(`update auth.users set raw_user_meta_data = '{"full_name":"Suporte Oficial","avatar_url":"https://lh3.googleusercontent.com/falso.png"}' where id = $1`, [U.N]);
await linhas(U.N, "select * from public.entrar_na_sala($1,'abcd','jogador')", [s.codigo]);
t("o que a conta edita em si mesma não vale", (await su("select nome, avatar from public.sala_membros where sala_id = $1 and conta = $2", [S, U.N]))[0], { nome: "Nina", avatar: null });

/* ---------------------------------------------------------------- 4. por Sala e por conta */

const gravarFicha = (c, parte, dados, versao) => r0(U.M, "gravar_ficha", [S, c, parte, J(dados), versao]);
await su("update sala_interno.tetos set fichas_bytes_por_sala = 20000");
t("fichas por Sala: o que passa não entra, e a versão não anda", [await gravarFicha("lobo", "ficha", { x: ruido(12000) }, 0), await gravarFicha("orc", "ficha", { x: ruido(12000) }, 0), await gravarFicha("orc", "ficha", { a: 1 }, 0)], [1, "Fichas da Sala no Limite", 1]);
const sessao = (n) => [{ combatente: "lobo", versaoEsperada: 0, sessao: { x: ruido(n) } }];
const recusada = await gravarDoc(sessao(12000));
t("o lance que passa é recusado inteiro", [recusada, (await su("select versao::int as v from public.sala_encontro where sala_id = $1", [S]))[0].v === versaoDoc], ["Fichas da Sala no Limite", true]);
await su("update sala_interno.tetos set fichas_bytes_por_sala = 5000");
t("acima do teto a luta segue: encolher e lance sem sessão passam", [await gravarFicha("lobo", "ficha", { x: ruido(11000) }, 1), await gravarDoc()], [2, "ok"]);
await su("update sala_interno.tetos set fichas_bytes_por_sala = 31457280");

const cena = (id, versao, extra = {}) => r0(U.M, "gravar_cena", [S, `g${++nOp}`, id, versao, J({ grade: { celulaPx: 50 }, pisos: [{ id: "p1", paredes: [], portas: [] }], ...extra }), "[]"]);
const v = (r) => (typeof r === "string" ? r : r?.versao);
await su("update sala_interno.tetos set cenas_por_sala = 2, cenas_bytes_por_sala = 20000");
t("cenas por Sala: a terceira não, regravar sim", [v(await cena("c1", 0)), v(await cena("c2", 0)), v(await cena("c3", 0)), v(await cena("c1", 1))], [1, 1, "Limite da Sala", 2]);
t("bytes das cenas", [v(await cena("c1", 2, { nota: ruido(12000) })), v(await cena("c2", 1, { nota: ruido(12000) })), v(await cena("c1", 3))], [3, "Limite da Sala", 4]);

const desenho = async (id) => { const r = await r0(U.M, "gravar_desenho", [S, `h${++nOp}`, id, "c1", "p1", J({ pontos: [[1, 1]] }), J("todos")]); return typeof r === "string" ? r : "ok"; };
t("um desenho grava", await desenho("d0"), "ok");
await su(`insert into public.sala_desenhos (sala_id, desenho_id, cena_id, piso, dados, autor, apagado) select $1, 'v' || i, 'c1', 'p1', '{}', $2, i > 499 from generate_series(1, 510) i`, [S, U.M]);
t("500 vivos: o novo e o apagado que volta são recusados, o vivo regrava", [await desenho("d1"), await desenho("v505"), await desenho("d0")], ["Limite da Sala", "Limite da Sala", "ok"]);
await linhas(U.M, "select public.apagar_desenho($1,$2,'d0')", [S, `h${++nOp}`]);
t("apagar abre uma vaga", await desenho("v505"), "ok");
await su("update public.sala_desenhos set apagado = true where sala_id = $1", [S]);
await su("update sala_interno.tetos set linhas_de_desenho_por_sala = 511");
t("os apagados têm um teto próprio, e o que já existe volta", [await desenho("d9"), await desenho("v1")], ["Limite da Sala", "ok"]);

await su("update sala_interno.tetos set salas_guardadas = 2");
const s2 = await abrir(U.M, "Segunda");
await linhas(U.M, "select public.fechar_sala($1)", [s2.sala_id]);
t("a Sala fechada conta nas guardadas", (await como(U.M, "select * from public.criar_sala('afty','abcd','Terceira',2)")).erro, "Limite de Salas Guardadas");
t("a senha segue com o mínimo de sempre", (await como(U.J1, "select * from public.criar_sala('afty','abcd','Curta',2)")).erro, undefined);

/* ---------------------------------------------------------------- 5. o balanceamento */

await db.exec(BALANCO);
await db.exec(BALANCO);
await su("update balanceamento_interno.tetos set linhas = 2");
await db.exec("grant usage on schema public to service_role");
const gravarB = (n, quando, resumo) => su("select public.balanceamento_gravar($1,$2,$3::jsonb)", [String(n).repeat(64), quando, J(resumo)]);
for (const n of [1, 2, 3]) await gravarB(n, "2026-12-23T00:00:00Z", { n });
await gravarB(1, "2026-12-24T00:00:00Z", { n: 9 });
t("cheio: a nova é ignorada, a que já está atualiza", (await su("select left(chave, 1) as c, (resumo ->> 'n')::int as n from balanceamento_interno.fichas order by 1")), [{ c: "1", n: 9 }, { c: "2", n: 2 }]);
t("o servidor segue sem poder mudar o teto", (await su("select has_table_privilege('service_role', 'balanceamento_interno.tetos', 'update') as r"))[0].r, false);

if (bad.length) {
  console.error(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

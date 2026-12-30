/* Prova LOCAL do abuso do envio de mídia da Sala (teste de segurança de 2026-12-24), num Postgres de verdade (PGlite), sem
   tocar no projeto do Supabase nem na Cloudflare: a conta logada chamava `midia_pode_enviar` direto e gastava os envios do dia
   e o espaço do site sem mandar arquivo. O Worker é o de verdade (`criarWorker` de src/nuvem/sala-midia.js), e o `fetch` dele
   é trocado por um PostgREST de mentira que chama o SQL como a conta do token, com os argumentos pelo nome, como o PostgREST faz.

     node supabase/prova-abuso-midia-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [<raiz do repositório>]

   Passando a raiz de um código anterior à correção, a prova reprova: é a reprodução do abuso.
   MIDIA_BASE (caminho do sala-midia.sql que o projeto já tem) prova o caminho de produção: a base e o arquivo novo por cima.
   Os tetos ficam minúsculos para caber no olho. */

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-abuso-midia-pglite.mjs <pasta dist do @electric-sql/pglite> [<raiz>]");
  process.exit(2);
}
const RAIZ = process.argv[3] ? pathToFileURL(join(process.argv[3], "/")) : new URL("../", import.meta.url);
const ler = (c) => readFileSync(new URL(c, RAIZ), "utf8");
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const M = await import(new URL("src/nuvem/sala-midia.js", RAIZ).href);
const { IDENTIDADES } = await import(new URL("supabase/prova-apoio.mjs", RAIZ).href);

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* ---------------------------------------------------------------- o Supabase de mentira */

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
${IDENTIDADES}  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema realtime;
  create function realtime.topic() returns text language sql stable as
    $$ select nullif(current_setting('realtime.topic', true), '') $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text not null,
    extension text not null, event text, payload jsonb, private boolean default true);
  alter table realtime.messages enable row level security;
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
  returns void language sql security definer as
    $$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
  grant usage on schema realtime to authenticated;
  grant select, insert on realtime.messages to authenticated;
  grant execute on function realtime.topic() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
    name text not null, owner uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant select, insert, update on storage.objects to authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);

await db.exec(ler("supabase/salas.sql"));
if (process.env.MIDIA_BASE) await db.exec(readFileSync(process.env.MIDIA_BASE, "utf8"));
await db.exec(ler("supabase/sala-midia.sql"));
await db.exec(ler("supabase/sala-midia.sql"));

async function como(conta, sql, params = []) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
      const claims = conta ? JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: false }) : "";
      await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) {
    return { erro: e.message };
  }
}
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const rpc = async (conta, fn, args) => {
  const nomes = Object.keys(args);
  const x = await como(conta, `select public.${fn}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(",")}) as r`, nomes.map((n) => args[n]));
  return x.erro ? { erro: x.erro } : { r: x.rows[0].r };
};

/* ---------------------------------------------------------------- o Worker de verdade */

const ANON = "chave-anon";
const ORIGEM = "https://site.exemplo";
const SEGREDO = "5".repeat(16) + "0123456789abcdef".repeat(3);
const sha = (b) => createHash("sha256").update(b).digest("hex");
// O token de mentira é a própria conta.
globalThis.fetch = async (url, init) => {
  const fn = new URL(url).pathname.split("/").pop();
  const token = init.headers.Authorization.slice("Bearer ".length);
  const x = await rpc(token === ANON ? null : token, fn, JSON.parse(init.body));
  if (!x.erro) return new Response(JSON.stringify(x.r), { status: 200 });
  const status = /permission denied/.test(x.erro) ? 403 : /does not exist/.test(x.erro) ? 404 : 400;
  return new Response(JSON.stringify({ message: x.erro }), { status });
};

const r2 = new Map();
const bucket = {
  async head(k) { const o = r2.get(k); return o ? { size: o.bytes.length, customMetadata: o.opcoes?.customMetadata } : null; },
  async get(k) { const o = r2.get(k); return o ? { body: o.bytes } : null; },
  async put(k, bytes, opcoes) { r2.set(k, { bytes: new Uint8Array(bytes), opcoes }); },
};
const worker = M.criarWorker();
const env = (segredo = SEGREDO) => ({ MIDIA: bucket, SUPABASE_URL: "https://proj.exemplo", SUPABASE_ANON_KEY: ANON, ORIGENS: ORIGEM,
  ...(segredo === null ? {} : { SEGREDO_FAXINA: segredo }) });
const put = async (conta, caminho, bytes, ambiente = env()) => (await worker.fetch(new Request(M.urlDaMidia("https://midia.exemplo", caminho),
  { method: "PUT", body: bytes, headers: { Authorization: `Bearer ${conta}`, "Content-Type": "image/webp" } }), ambiente)).status;

function webp(n, semente = 1) {
  const b = new Uint8Array(Math.max(n, 20));
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(b.buffer).setUint32(4, b.length - 8, true);
  b.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c], 8);
  new DataView(b.buffer).setUint32(16, b.length - 20, true);
  for (let i = 20; i < b.length; i++) b[i] = (i * 31 + semente) & 255;
  return b;
}

/* ---------------------------------------------------------------- as contas */

await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 20, salas_por_dia = 50, salas_guardadas = 50");
let numero = 0;
async function novaConta(nome) {
  const id = `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`;
  await su("insert into auth.users (id, raw_user_meta_data, email) values ($1, $2, $3)",
    [id, { full_name: nome, email: `${nome}@exemplo.com`, email_verified: true }, `${nome}@exemplo.com`]);
  const x = await como(id, "select * from public.criar_sala('afty','abcd','Mesa',2)");
  if (x.erro) throw new Error(x.erro);
  return { id, sala: x.rows[0].sala_id, n: 0 };
}
/* Registra um bloco novo da própria Sala. Devolve o que o envio precisa, e a resposta do registro. */
async function registrar(c, tamanho = 100) {
  const n = c.n++;
  const bytes = webp(tamanho, (numero + n) & 255);
  const caminho = M.caminhoDoBloco(c.sala, "c1", "p1", n);
  const x = await rpc(c.id, "registrar_midia", { p_sala: c.sala, p_op: `${c.sala}-${n}`, p_sha256: sha(bytes), p_tipo: "image/webp",
    p_bytes: bytes.length, p_caminho: caminho, p_largura: null, p_altura: null });
  return { caminho, bytes, sha: sha(bytes), registro: x.erro ?? "ok" };
}
/* A chamada direta à RPC, sem arquivo nenhum, como a conta logada faz do console do navegador. */
const direto = (c, m, extra = {}) => rpc(c.id, "midia_pode_enviar", { p_caminho: m.caminho, p_sha256: m.sha, p_bytes: m.bytes.length, ...extra });

const uso = async () => {
  const [u] = await su("select bytes::int as bytes, envios from sala_interno.midia_uso");
  const [l] = await su("select count(*)::int as linhas from sala_interno.midia_no_r2");
  return { bytes: u.bytes, envios: u.envios, linhas: l.linhas };
};
const limpar = async () => {
  await su("delete from sala_interno.midia_no_r2");
  await su("delete from sala_interno.midia_envios");
  await su("update sala_interno.midia_uso set bytes = 0, envios = 0");
  await su("delete from public.sala_midia");
  r2.clear();
};

await su("update sala_interno.faxina_midia set segredo_sha256 = $1", [sha(SEGREDO)]);

const atacantes = [];
for (let i = 0; i < 6; i++) atacantes.push(await novaConta(`atacante${i}`));
const honesto = await novaConta("honesto");

/* ---------------------------------------------------------------- 0. o caminho legítimo */

t("o envio pelo Worker segue passando", await (async () => { const m = await registrar(honesto); return [m.registro, await put(honesto.id, m.caminho, m.bytes)]; })(), ["ok", 201]);
await limpar();

/* ---------------------------------------------------------------- 1. o limite do dia, pela RPC direta */

await su("update sala_interno.tetos set midia_envios_conta_dia = 5, midia_envios_global_dia = 30");
for (const a of atacantes) {
  const m = await registrar(a);
  for (let i = 0; i < 5; i++) await direto(a, m);
}
t("1: sem arquivo, seis contas não gastam envio nenhum", await uso(), { bytes: 0, envios: 0, linhas: 0 });
t("1: e o Mestre honesto sobe depois delas", await (async () => { const m = await registrar(honesto); return [m.registro, await put(honesto.id, m.caminho, m.bytes)]; })(), ["ok", 201]);

/* ---------------------------------------------------------------- 2. o que sobe de verdade segue contado */

await limpar();
await su("update sala_interno.tetos set midia_envios_conta_dia = 3");
const repetido = await registrar(honesto);
const respostasDoHonesto = [];
for (let i = 0; i < 4; i++) respostasDoHonesto.push(await put(honesto.id, repetido.caminho, repetido.bytes));
t("2: o arquivo de verdade para no limite da conta", [respostasDoHonesto, (await uso()).envios], [[201, 201, 201, 403], 3]);
// A conta que o livro soma tem de ser a que a midia_recusa confere (quem envia): sem isto o co-Mestre ficaria sem limite.
const [{ codigo }] = await su("select codigo from public.salas where id = $1", [honesto.sala]);
const ajudante = await novaConta("ajudante");
const lance = { opId: "L1", esperado: { versao: 0 }, documento: { status: "planejando", rodada: 1, ativoId: null, combatentes: [], regras: { modo: "livre", excecoes: {} } } };
const passos = [await rpc(honesto.id, "gravar_encontro", { p_sala: honesto.sala, p_lance: JSON.stringify(lance) }),
  await rpc(ajudante.id, "entrar_na_sala", { p_codigo: codigo, p_senha: "abcd", p_papel: "jogador" }),
  await rpc(honesto.id, "promover_mestre", { p_sala: honesto.sala, p_conta: ajudante.id })];
t("2: a segunda conta vira co-Mestre", passos.map((x) => x.erro ?? "ok"), ["ok", "ok", "ok"]);
const doAjudante = [];
for (let i = 0; i < 4; i++) doAjudante.push(await put(ajudante.id, repetido.caminho, repetido.bytes));
t("2: e tem o próprio limite", doAjudante, [201, 201, 201, 403]);

/* ---------------------------------------------------------------- 3. o espaço contado sem o arquivo chegar */

await limpar();
await su("update sala_interno.tetos set midia_envios_conta_dia = 5000, midia_envios_global_dia = 30000");
await su("update sala_interno.tetos set midia_conta_bytes = 1000, midia_global_bytes = 5000");
const respostas = new Set();
for (const a of atacantes) {
  for (let i = 0; i < 10; i++) {
    const m = await registrar(a);
    respostas.add((await direto(a, m)).erro ?? "cobrado");
  }
}
t("3: sem arquivo, nada é contado", await uso(), { bytes: 0, envios: 0, linhas: 0 });
t("3: a assinatura sem segredo não existe mais", [...respostas].map((r) => /function public\.midia_pode_enviar\(.*\) does not exist/.test(r)), [true]);
const depois = await registrar(honesto);
t("3: o Mestre honesto sobe", [depois.registro, await put(honesto.id, depois.caminho, depois.bytes)], ["ok", 201]);

/* ---------------------------------------------------------------- 4. o segredo */

const alvo = await registrar(atacantes[0]);
const antes = await uso();
t("4: segredo errado", (await direto(atacantes[0], alvo, { p_segredo: "e".repeat(64) })).erro, "Sem Permissão");
t("4: segredo curto", (await direto(atacantes[0], alvo, { p_segredo: "abc" })).erro, "Sem Permissão");
t("4: segredo nulo", (await direto(atacantes[0], alvo, { p_segredo: null })).erro, "Sem Permissão");
t("4: o hash guardado no banco não serve de segredo", (await direto(atacantes[0], alvo, { p_segredo: sha(SEGREDO) })).erro, "Sem Permissão");
t("4: o anônimo não executa nem com o segredo", /permission denied/.test((await rpc(null, "midia_pode_enviar",
  { p_caminho: alvo.caminho, p_sha256: alvo.sha, p_bytes: alvo.bytes.length, p_segredo: SEGREDO })).erro ?? ""), true);
t("4: Worker sem o segredo responde 503", await put(atacantes[0].id, alvo.caminho, alvo.bytes, env(null)), 503);
t("4: Worker com o segredo errado responde 503", await put(atacantes[0].id, alvo.caminho, alvo.bytes, env("e".repeat(64))), 503);
t("4: nada disso cobra nem grava", [await uso(), r2.has(alvo.caminho)], [antes, false]);
await su("update sala_interno.faxina_midia set segredo_sha256 = null");
t("4: sem o segredo no banco, nada sobe", await put(atacantes[0].id, alvo.caminho, alvo.bytes), 503);
await su("update sala_interno.faxina_midia set segredo_sha256 = $1", [sha(SEGREDO)]);
t("4: com ele de volta, sobe", await put(atacantes[0].id, alvo.caminho, alvo.bytes), 201);
t("4: existe uma só midia_pode_enviar", await su("select pg_get_function_identity_arguments(p.oid) as a from pg_proc p where p.proname = 'midia_pode_enviar'"),
  [{ a: "p_caminho text, p_sha256 text, p_bytes bigint, p_segredo text" }]);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

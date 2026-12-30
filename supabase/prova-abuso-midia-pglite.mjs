/* Prova LOCAL dos dois abusos do envio de mídia da Sala (teste de segurança de 2026-12-24), num Postgres de verdade
   (PGlite), sem tocar no projeto do Supabase nem na Cloudflare. O Worker é o de verdade (`criarWorker` de
   src/nuvem/sala-midia.js), e o `fetch` dele é trocado por um PostgREST de mentira que chama o SQL como a conta do token,
   com os argumentos pelo nome, como o PostgREST faz.

     node supabase/prova-abuso-midia-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [<raiz do repositório>]

   Passando a raiz de um código anterior à correção, a prova reprova: é a reprodução dos dois abusos.
   SALAS_BASE e MIDIA_BASE (caminhos do salas.sql e do sala-midia.sql que o projeto já tem) provam o caminho de produção: a
   base, depois as três migrações dos apoiadores, depois o sala-midia.sql novo. Os tetos ficam minúsculos para caber no olho. */

import { existsSync, readFileSync } from "node:fs";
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

const MIGRACOES = ["20261224120000_apoio_armazenamento", "20261224130000_apoio_automatico", "20261224140000_teto_de_envios"]
  .map((m) => `supabase/migrations/${m}.sql`);
const BASE = process.env.SALAS_BASE ? readFileSync(process.env.SALAS_BASE, "utf8") : null;
const BASE_MIDIA = process.env.MIDIA_BASE ? readFileSync(process.env.MIDIA_BASE, "utf8") : null;
if (BASE) {
  await db.exec(BASE);
  if (BASE_MIDIA) await db.exec(BASE_MIDIA);
  for (const volta of [1, 2]) for (const m of MIGRACOES) if (existsSync(new URL(m, RAIZ))) await db.exec(ler(m));
} else {
  await db.exec(ler("supabase/salas.sql"));
  await db.exec(ler("supabase/salas.sql"));
}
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
const apoia = [];
for (let i = 0; i < 3; i++) {
  apoia.push(await novaConta(`apoia${i}`));
  await su("select sala_interno.dar_apoio($1, 5, current_date + 30)", [`apoia${i}@exemplo.com`]);
}

/* ---------------------------------------------------------------- 0. o caminho legítimo */

t("o envio pelo Worker segue passando", await (async () => { const m = await registrar(honesto); return [m.registro, await put(honesto.id, m.caminho, m.bytes)]; })(), ["ok", 201]);
await limpar();

/* ---------------------------------------------------------------- 1. o limite do dia, pela RPC direta */

// global 30, conta 5, gratuito 20 (a coluna do gratuito não existe no código anterior à correção).
await su("update sala_interno.tetos set midia_envios_conta_dia = 5, midia_envios_global_dia = 30");
await su("update sala_interno.tetos set midia_envios_gratuito_dia = 20").catch(() => {});
for (const a of atacantes) {
  const m = await registrar(a);
  for (let i = 0; i < 5; i++) await direto(a, m);
}
t("1: sem arquivo, seis contas grátis não gastam envio nenhum", await uso(), { bytes: 0, envios: 0, linhas: 0 });
t("1: e quem apoia sobe depois delas", await (async () => { const m = await registrar(apoia[0]); return [m.registro, await put(apoia[0].id, m.caminho, m.bytes)]; })(), ["ok", 201]);

/* ---------------------------------------------------------------- 2. o limite do dia, com arquivos de verdade pelo Worker */

// O segredo sozinho não barra isto: o mesmo arquivo, repetido, conta um envio por vez.
await limpar();
const passaram = [];
const gravados = [];
for (const a of atacantes) {
  const m = await registrar(a);
  gravados.push(m);
  // Quatro de cinco: nenhuma conta chega ao limite dela, então quem barra a regravação lá embaixo é o teto do gratuito.
  for (let i = 0; i < 4; i++) passaram.push(await put(a.id, m.caminho, m.bytes));
}
t("2: as contas grátis param no teto do gratuito", [passaram.filter((s) => s === 201).length, (await uso()).envios], [20, 20]);
const novoDoHonesto = await registrar(honesto);
t("2: o Mestre grátis lê o motivo", novoDoHonesto.registro, "Limite de Envios do Dia");
t("2: e o grátis também não regrava", await put(atacantes[0].id, gravados[0].caminho, gravados[0].bytes), 403);
const doApoio = await registrar(apoia[0]);
t("2: quem apoia sobe arquivo novo", [doApoio.registro, await put(apoia[0].id, doApoio.caminho, doApoio.bytes)], ["ok", 201]);
t("2: e regrava o que já tinha", await put(apoia[0].id, doApoio.caminho, doApoio.bytes), 201);
for (let i = 0; i < 3; i++) await put(apoia[0].id, doApoio.caminho, doApoio.bytes);
for (let i = 0; i < 5; i++) await put(apoia[1].id, (apoia[1].m ??= await registrar(apoia[1])).caminho, apoia[1].m.bytes);
const terceiro = await registrar(apoia[2]);
t("2: o teto global segue valendo para quem apoia", [(await uso()).envios, terceiro.registro], [30, "Limite de Envios do Dia"]);
await su("update sala_interno.midia_uso set dia = dia - 1");
await su("update sala_interno.midia_envios set dia = dia - 1");
t("2: no dia seguinte o grátis volta", await (async () => { const m = await registrar(honesto); return [m.registro, await put(honesto.id, m.caminho, m.bytes)]; })(), ["ok", 201]);

/* ---------------------------------------------------------------- 2b. o limite é do dono da Sala, não de quem envia */

await limpar();
await su("update sala_interno.tetos set midia_envios_conta_dia = 3, midia_envios_global_dia = 30000, midia_envios_gratuito_dia = 20000");
const doDono = await registrar(apoia[0]);
const [{ codigo }] = await su("select codigo from public.salas where id = $1", [apoia[0].sala]);
const ajudante = await novaConta("ajudante");
const lance = { opId: "L1", esperado: { versao: 0 }, documento: { status: "planejando", rodada: 1, ativoId: null, combatentes: [], regras: { modo: "livre", excecoes: {} } } };
const passos = [await rpc(apoia[0].id, "gravar_encontro", { p_sala: apoia[0].sala, p_lance: JSON.stringify(lance) }),
  await rpc(ajudante.id, "entrar_na_sala", { p_codigo: codigo, p_senha: "abcd", p_papel: "jogador" }),
  await rpc(apoia[0].id, "promover_mestre", { p_sala: apoia[0].sala, p_conta: ajudante.id })];
t("2b: a conta grátis vira co-Mestre da Sala", passos.map((x) => x.erro ?? "ok"), ["ok", "ok", "ok"]);
const peloAjudante = [];
for (let i = 0; i < 4; i++) peloAjudante.push(await put(ajudante.id, doDono.caminho, doDono.bytes));
t("2b: o co-Mestre envia até o limite da conta do dono", peloAjudante, [201, 201, 201, 403]);
t("2b: e o dono divide o mesmo limite, então co-Mestre não multiplica os envios", await put(apoia[0].id, doDono.caminho, doDono.bytes), 403);
const outroApoio = await registrar(apoia[1]);
t("2b: outra conta que apoia segue enviando", await put(apoia[1].id, outroApoio.caminho, outroApoio.bytes), 201);

/* Tirar o apoio sem ser fraude deixa a Sala aberta com o que tinha, inclusive fora do teto do gratuito. */
await limpar();
await su("update sala_interno.tetos set midia_envios_conta_dia = 5000, midia_envios_gratuito_dia = 1");
const seguro = await registrar(apoia[2]);
t("2c: o apoio abre a Sala", await put(apoia[2].id, seguro.caminho, seguro.bytes), 201);
await su("select sala_interno.tirar_apoio('apoia2@exemplo.com')");
t("2c: tirado o apoio, a Sala aberta não vira gratuita", await put(apoia[2].id, seguro.caminho, seguro.bytes), 201);
await su("select sala_interno.dar_apoio('apoia2@exemplo.com', 5, current_date + 30)");

/* ---------------------------------------------------------------- 3. o espaço contado sem o arquivo chegar */

await limpar();
await su("update sala_interno.tetos set midia_envios_conta_dia = 5000, midia_envios_global_dia = 30000");
await su("update sala_interno.tetos set midia_envios_gratuito_dia = 20000").catch(() => {});
await su("update sala_interno.tetos set midia_conta_bytes = 1000, midia_gratuito_bytes = 5000");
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
t("3: o grátis honesto sobe", [depois.registro, await put(honesto.id, depois.caminho, depois.bytes)], ["ok", 201]);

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
t("4: o teto do gratuito nasce abaixo do global", await su(`select (column_default)::int < 30000 as r from information_schema.columns
  where table_schema = 'sala_interno' and table_name = 'tetos' and column_name = 'midia_envios_gratuito_dia'`), [{ r: true }]);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

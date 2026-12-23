/* Prova local da Vida e Energia na Ficha por link (2026-12-23), em PGlite. Não toca no Supabase.
     node supabase/prova-links-vida-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { registerHooks } from "node:module";

/* O código do app importa sem extensão, como o Vite resolve. */
registerHooks({ resolve(s, c, n) {
  try { return n(s, c); } catch (e) { if (s.startsWith(".") && !s.endsWith(".js")) return n(`${s}.js`, c); throw e; }
} });
const { semReservaOrfa } = await import("../src/systems/afty/ficha/pacotes-aliados.js");
const { PGlite } = await import(pathToFileURL(join(process.argv[2], "index.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8");
const NOVA = ler("./migrations/20261223120000_ficha_por_link_vida_energia.sql");

let ok = 0;
const bad = [];
const ordenar = (v) => (v && typeof v === "object" && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const db = new PGlite();
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  alter default privileges grant execute on functions to anon, authenticated;
`);
await db.exec(ler("./esquema.sql"));
await db.exec(ler("./migrations/20261202191424_fichas_por_link.sql"));
await db.exec(NOVA);
await db.exec(NOVA); // idempotente

const DONO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";
const TOKEN = "T".repeat(43);
await db.query("insert into auth.users (id) values ($1), ($2)", [DONO, OUTRO]);
await db.query("insert into public.fichas (user_id, chave, id, dados) values ($1, 'fm_creatures_player_v1', 'f1', $2)",
  [DONO, JSON.stringify({ name: "Teste", rulesVersion: "player" })]);
await db.query("insert into link_interno.links (token, user_id, chave, ficha_id) values ($1, $2, 'fm_creatures_player_v1', 'f1')",
  [TOKEN, DONO]);

const abre = async (token = TOKEN) => db.transaction(async (tx) => {
  await tx.exec("set local role anon");
  return (await tx.query("select public.ler_ficha_por_link($1) as r", [token])).rows[0].r;
});
const grava = (conta, valor, chave = "fm_ficha_sessao_afty_v1:f1") => db.query(
  `insert into public.chaves (user_id, chave, valor) values ($1, $2, $3)
   on conflict (user_id, chave) do update set valor = excluded.valor`, [conta, chave, valor]);

t("sem sessão, resposta como antes", Object.keys(await abre()).sort(), ["atualizadoEm", "ficha", "versao"]);

await grava(OUTRO, JSON.stringify({ hpAtual: 1, peAtual: 1 }));
t("sessão de outra conta com o mesmo id não entra", (await abre()).sessao, undefined);

await grava(DONO, JSON.stringify({
  hpAtual: 12, peAtual: 3, pvTempFontes: { Guarda: 5, Fluxo: 2 }, peTempFontes: {},
  log: ["segredo"], historico: [1], favoritos: ["x"], condicoes: ["y"], buffs: [1], almaAtual: 40,
}));
t("só os quatro campos saem", (await abre()).sessao, { hpAtual: 12, peAtual: 3, pvTempFontes: { "Temporários": 7 } });

/* A reserva de um pacote leva o nome do aliado na chave (`nomeDaReserva`, pacotes-aliados.js). */
const DO_ALIADO = "Pacote · Inspirar · Apoio · De Fulana Secreta";
await grava(DONO, JSON.stringify({ hpAtual: 12, pvTempFontes: { [DO_ALIADO]: 8, Guarda: 5 }, peTempFontes: { [DO_ALIADO]: 3 } }));
const comAliado = await abre();
t("temporário de aliado sai só na soma", comAliado.sessao,
  { hpAtual: 12, pvTempFontes: { "Temporários": 13 }, peTempFontes: { "Temporários": 3 } });
t("o nome do aliado não sai", /Fulana|Pacote|Inspirar/.test(JSON.stringify(comAliado)), false);
/* A página não pode tomar a soma por reserva órfã de pacote e jogá-la fora. */
const naPagina = semReservaOrfa({ ...comAliado.sessao, buffs: [] });
t("a página mantém a soma", [naPagina.pvTempFontes, naPagina.peTempFontes], [{ "Temporários": 13 }, { "Temporários": 3 }]);

await grava(DONO, JSON.stringify({
  hpAtual: 12, pvTempFontes: { a: "Fulana", b: { nome: "Fulana" }, c: null, d: [9], e: true, f: "7", g: 4.9, h: -3 }, peTempFontes: { a: "9" },
}));
t("valor não numérico fica fora da soma", (await abre()).sessao, { hpAtual: 12, pvTempFontes: { "Temporários": 4 } });

await grava(DONO, JSON.stringify({ hpAtual: "12", peAtual: null, pvTempFontes: [1] }));
t("tipo errado não sai", (await abre()).sessao, undefined);

await grava(DONO, "{quebrado");
t("texto que não é JSON abre sem sessão", (await abre()).ficha?.name, "Teste");

await grava(DONO, JSON.stringify({ hpAtual: 9 }));
t("token errado segue null", await abre("U".repeat(43)), null);
await db.query("update link_interno.links set revogado_em = now()");
t("link revogado segue null", await abre(), null);

const priv = async (papel) => (await db.query(
  "select has_function_privilege($1, 'link_interno.sessao_do_link(uuid, text)', 'execute') as x", [papel])).rows[0].x;
t("anon não executa a interna", await priv("anon"), false);
t("authenticated não executa a interna", await priv("authenticated"), false);

await db.close();
if (bad.length) {
  console.log(`FALHAS (${bad.length}):\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`Vida e Energia no link: TODOS OS ${ok} ASSERTS PASSARAM`);

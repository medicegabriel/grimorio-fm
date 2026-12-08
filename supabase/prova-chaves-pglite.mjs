/* Prova LOCAL da guarda das chaves do VTT na nuvem pessoal (contrato C-22, tarefa T-63, 2026-12-08) num Postgres de
   verdade (PGlite), sem tocar no projeto do Supabase. Plano VTT v1.2, seções 1.4, 4.2, 4.4 (C-22), 4.5 e 4.6.

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o caminho do `dist` dele:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-chaves-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   Ela precisa do git: lê com `git show` o src/nuvem/nuvem-sync.js das gerações anteriores, numa pasta temporária fora do
   repositório, que apaga no fim.

   O que ela faz: imita o que o Supabase tem antes do SQL (os papéis anon, authenticated e service_role, auth.uid() pelo
   request.jwt.claims, auth.users, e o PIOR caso de grant: tabela e função nova expostas sozinhas), monta DOIS bancos, o de
   CONTROLE só com o supabase/esquema.sql e o da GUARDA com a migração por cima (duas vezes, e uma terceira com dados), e prova:
   - as três gerações de build com o código real de cada uma: a anterior ao conserto do cliente (4259477^), a do piso T-62
     (o conserto 4259477, com o prefixo conhecido pelo armazém, então as chaves do VTT aparecem com valor na leitura do
     aparelho) e a da RPC (a cópia de trabalho). O que cada uma planeja (subir, apagar por ausência, apagar a chave listada
     nula, baixar) roda pelos comandos que o PostgREST manda (`insert ... on conflict do update` em lote, `delete ... in`,
     `select ... where atualizado_em >`). No CONTROLE o dano acontece (a prova não passa à toa). Na GUARDA, apagar dá zero
     linhas, gravar é ignorado, nada é baixado e nenhum comando dá erro (a fila nunca trava). O pior retrato é o que a aba do
     piso deixa depois de "subir" as chaves que o gatilho descartou;
   - o aparelho com o armazém desligado nas três gerações;
   - o `on conflict` com a linha do VTT já existente, lotes mistos, `update` e `delete` genéricos e a escrita direta;
   - as RPCs: versão, Conflito com o valor atual, lápide, Apagada (inclusive para o aparelho que tinha a última versão),
     recriar de propósito, leitura paginada com o mesmo instante inteiro na página, conta alheia, anon e chamada inválida;
   - o caminho do cliente (`lerVtt` e `enviarVtt` de src/nuvem/nuvem-sync.js) com aparelhos simulados contra o banco: fusão
     por token, Cópia de Conflito da cena, a lápide apagando a cópia daqui, apagar só por ação explícita, Conflito no
     apagamento, recusa sem travar, e a decisão de parar o caminho com o armazém desligado;
   - o roteiro de conferência do fim da migração (T-64), que roda aqui igual roda no SQL Editor;
   - as cópias: os prefixos e o teto de id do cliente contra os contratos C-01 e C-02, e a regra do SQL contra a do cliente.
   O que o PGlite não cobre (o dono das funções no projeto, o cache do PostgREST, duas conexões ao mesmo tempo) fica no
   roteiro que o autor roda depois de colar. */

import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-chaves-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const ESQUEMA = ler("./esquema.sql");
const arquivos = readdirSync(new URL("./migrations/", import.meta.url)).filter((f) => /^\d{14}_guarda_chaves_vtt\.sql$/.test(f));
if (arquivos.length !== 1) {
  console.error(`Esperava UMA migração <AAAAMMDDHHMMSS>_guarda_chaves_vtt.sql, achei ${arquivos.length}.`);
  process.exit(1);
}
const MIGRACAO = ler(`./migrations/${arquivos[0]}`);
const ROTEIRO = (() => {
  const m = MIGRACAO.match(/-- >>> ROTEIRO T-64\n([\s\S]*?)\n-- <<< ROTEIRO T-64/);
  return m ? m[1].split("\n").map((l) => l.replace(/^-- ?/, "")).join("\n") : null;
})();

/* ---------------------------------------------------------------- as três gerações do cliente */

/* O Node não tem Storage. O nuvem-sync guarda o setItem e o removeItem do protótipo ao carregar (para gravar sem acordar o
   gancho), então a classe de mentira entra antes dos imports e o localStorage de mentira mais abaixo é instância dela. */
class StorageDeMentira {
  constructor() { this.mapa = new Map(); this.removidas = []; }
  getItem(k) { return this.mapa.has(k) ? this.mapa.get(k) : null; }
  setItem(k, v) { this.mapa.set(k, String(v)); }
  removeItem(k) { this.removidas.push(k); this.mapa.delete(k); }
}
if (typeof globalThis.Storage === "undefined") globalThis.Storage = StorageDeMentira;

const GERACAO_CONSERTO = "4259477"; // "Corrige a sincronização de chaves desconhecidas e do armazém desligado" (T-65)
const pastaTemp = mkdtempSync(join(tmpdir(), "prova-chaves-"));
async function geracao(rev, nome) {
  const dir = join(pastaTemp, nome);
  mkdirSync(dir);
  for (const arquivo of ["nuvem-sync.js", "nuvem-config.js"]) {
    const texto = execFileSync("git", ["show", `${rev}:src/nuvem/${arquivo}`], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 26 });
    writeFileSync(join(dir, arquivo), texto);
  }
  return import(pathToFileURL(join(dir, "nuvem-sync.js")).href);
}
let GA, GB;
try {
  GA = await geracao(`${GERACAO_CONSERTO}^`, "anterior");
  GB = await geracao(GERACAO_CONSERTO, "piso");
} catch (e) {
  rmSync(pastaTemp, { recursive: true, force: true });
  console.error(`Não consegui ler as gerações anteriores com o git: ${e.message}`);
  process.exit(1);
}
const GC = await import(new URL("../src/nuvem/nuvem-sync.js", import.meta.url).href);
const K = await import(new URL("../src/systems/afty/encontros/vtt/contrato-chave.js", import.meta.url).href);
const CE = await import(new URL("../src/systems/afty/encontros/vtt/contrato-cena.js", import.meta.url).href);

/* `sobe`: sobe as chaves do VTT que vê. `apaga`: apaga por ausência com o retrato que as conhece. `apagaNula`: apaga a chave
   listada nula (a aba antiga). `baixa`: grava no aparelho as que a leitura genérica trouxer. `semApagar`: entende o armazém
   desligado num aparelho migrado. */
const GERACOES = [
  { nome: "anterior ao conserto do cliente", planejar: GA._planejarEnvio, mesclar: GA._mesclar,
    sobe: true, apaga: true, apagaNula: true, baixa: true, semApagar: false },
  { nome: "piso T-62", planejar: GB._planejarEnvio, mesclar: GB._mesclar,
    sobe: true, apaga: true, apagaNula: false, baixa: true, semApagar: true },
  { nome: "RPC", planejar: GC._planejarEnvioGenerico, mesclar: GC._mesclarGenerico,
    sobe: false, apaga: false, apagaNula: false, baixa: false, semApagar: true },
];

/* ---------------------------------------------------------------- utilidades */

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const igual = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
const t = (nome, real, esp) => {
  if (igual(real, esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const J = (v) => JSON.stringify(v);
const ehVtt = (k) => /^afty_(vtt|cena)_v1:/.test(k);
const avisosDoConsole = [];
const warnOriginal = console.warn;
console.warn = (...a) => avisosDoConsole.push(a.map(String).join(" "));

const U1 = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";
const E1 = "afty_vtt_v1:enc-1"; // família de 1
const C1 = "afty_cena_v1:cena-1"; // família de 2
const C2 = "afty_cena_v1:cena-2";
const N = "fm_x_v1";
const VTT3 = [C1, C2, E1];

const SUPABASE_DE_MENTIRA = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, created_at timestamptz not null default now());
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
  alter default privileges grant usage on schemas to anon, authenticated, service_role;
  alter default privileges grant all on tables to anon, authenticated, service_role;
  alter default privileges grant all on sequences to anon, authenticated, service_role;
  alter default privileges grant execute on functions to anon, authenticated, service_role;
  insert into auth.users (id, created_at) values ('${U1}', '2026-01-01'), ('${U2}', '2026-02-01');
`;

const su = async (db, sql, params = []) => (await db.query(sql, params)).rows;

/* conta: null = anon (sem JWT), "" = authenticated sem sub, uuid = a conta. `papel` troca o papel (service_role). */
async function como(db, conta, sql, params = [], papel = null) {
  try {
    return await db.transaction(async (tx) => {
      await tx.exec(`set local role ${papel ?? (conta === null ? "anon" : "authenticated")}`);
      const claims = conta === null ? "" : J(conta ? { sub: conta, role: "authenticated" } : { role: "authenticated" });
      await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
      const r = await tx.query(sql, params);
      return { rows: r.rows, afetadas: r.affectedRows ?? 0 };
    });
  } catch (e) {
    return { erro: e.message, codigo: e.code ?? null };
  }
}

/* A RPC como o cliente a vê (`sb.rpc` com argumentos por nome): devolve o `data` ou lança um erro com o `code`. */
const rpcDe = (db, conta, chamadas = null) => async (nome, args) => {
  chamadas?.push(nome);
  const nomes = Object.keys(args);
  const r = await como(db, conta, `select public.${nome}(${nomes.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`,
    nomes.map((k) => args[k]));
  if (r.erro) throw Object.assign(new Error(r.erro), { code: r.codigo });
  return r.rows[0].r;
};
const chamar = async (db, conta, nome, args) => {
  try { return await rpcDe(db, conta)(nome, args); } catch (e) { return { erro: e.message, codigo: e.code }; }
};

/* O que o `enviar` de cada geração manda ao PostgREST. */
async function subirGenerico(db, conta, linhas) {
  if (!linhas.length) return { afetadas: 0 };
  const params = [];
  const valores = linhas.map((l) => {
    params.push(l.user_id, l.chave, l.valor, l.atualizado_em);
    const b = params.length - 4;
    return `($${b + 1}::uuid, $${b + 2}, $${b + 3}, $${b + 4}::timestamptz)`;
  });
  return como(db, conta, `insert into public.chaves (user_id, chave, valor, atualizado_em) values ${valores.join(", ")}
    on conflict (user_id, chave) do update set user_id = excluded.user_id, chave = excluded.chave,
      valor = excluded.valor, atualizado_em = excluded.atualizado_em`, params);
}
const apagarGenerico = async (db, conta, lista) => (lista.length
  ? como(db, conta, "delete from public.chaves where user_id = $1 and chave = any($2::text[])", [conta, lista])
  : { afetadas: 0 });
async function lerGenerico(db, conta, desde = null) {
  const r = await como(db, conta, `select chave, valor, atualizado_em from public.chaves
    where ($1::timestamptz is null or atualizado_em > $1) order by atualizado_em limit 1000 offset 0`, [desde]);
  if (r.erro) return r;
  return r.rows.map((l) => ({ ...l, atualizado_em: new Date(l.atualizado_em).toISOString() }));
}

const linhasVtt = async (db, conta) => (await su(db,
  "select chave, valor from public.chaves where user_id = $1 and chave ~ '^afty_(vtt|cena)_v1:' order by chave", [conta]));
const valorDe = async (db, conta, chave) => (await su(db,
  "select valor from public.chaves where user_id = $1 and chave = $2", [conta, chave]))[0]?.valor ?? null;
async function limpar(db, conta) {
  await su(db, "delete from public.chaves where user_id = $1", [conta]);
  if (db.comGuarda) await su(db, "delete from public.chaves_apagadas where user_id = $1", [conta]);
}
/* As três chaves do VTT na nuvem, como o build da RPC as deixaria: pela RPC na guarda, direto no controle (que não tem RPC). */
async function semear(db, conta = U1) {
  await limpar(db, conta);
  for (const k of VTT3) {
    if (db.comGuarda) await rpcDe(db, conta)("gravar_chave_vtt", { p_chave: k, p_valor: `remoto ${k}`, p_versao_base: 0 });
    else await su(db, "insert into public.chaves (user_id, chave, valor) values ($1, $2, $3)", [conta, k, `remoto ${k}`]);
  }
  await su(db, "insert into public.chaves (user_id, chave, valor) values ($1, $2, 'n0')", [conta, N]);
}
const remotosVtt = VTT3.map((k) => ({ chave: k, valor: `remoto ${k}` }));

async function novoBanco(comGuarda) {
  const db = new PGlite();
  db.comGuarda = comGuarda;
  await db.exec(SUPABASE_DE_MENTIRA);
  await db.exec(ESQUEMA);
  return db;
}

/* ---------------------------------------------------------------- os dois bancos e a estrutura */

const objetos = async (db) => (await su(db, `
  select n.nspname::text || '.' || c.relname::text || ':' || c.relkind::text as o from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p', 'f', 'S')`)).map((r) => r.o).sort();
const funcoes = async (db) => (await su(db, `
  select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as f
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)).map((r) => r.f).sort();

const controle = await novoBanco(false);
const guarda = await novoBanco(true);
const objetosAntes = await objetos(guarda);
const funcoesAntes = await funcoes(guarda);
const avisos = [[], [], []];
await guarda.exec(MIGRACAO, { onNotice: (n) => avisos[0].push(n.message) });
ok++;
await guarda.exec(MIGRACAO, { onNotice: (n) => avisos[1].push(n.message) });
ok++;
t("primeira execução: só avisos de não existe, pulando", avisos[0].every((m) => / does not exist, skipping$/.test(m)), true);
t("segunda execução: só avisos de já existe", avisos[1].length > 0 && avisos[1].every((m) => / already exists, skipping$/.test(m)), true);
if (process.env.PROVA_AVISOS) console.log(JSON.stringify(avisos, null, 1));
t("a única relação nova é public.chaves_apagadas",
  (await objetos(guarda)).filter((o) => !objetosAntes.includes(o)), ["public.chaves_apagadas:r"]);
const RPCS = [
  "apagar_chave_vtt(p_chave text, p_versao_base bigint)",
  "gravar_chave_vtt(p_chave text, p_valor text, p_versao_base bigint)",
  "ler_chaves_vtt(p_desde timestamp with time zone)",
];
t("as funções novas são as três RPCs e o gatilho",
  (await funcoes(guarda)).filter((f) => !funcoesAntes.includes(f)), [...RPCS.slice(0, 2), "guarda_chaves_vtt()", RPCS[2]]);
t("search_path vazio e security definer só nas RPCs", await su(guarda, `
  select p.proname, p.prosecdef, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('gravar_chave_vtt', 'apagar_chave_vtt', 'ler_chaves_vtt', 'guarda_chaves_vtt')
  order by p.proname`), [
  { proname: "apagar_chave_vtt", prosecdef: true, proconfig: ['search_path=""'] },
  { proname: "gravar_chave_vtt", prosecdef: true, proconfig: ['search_path=""'] },
  { proname: "guarda_chaves_vtt", prosecdef: false, proconfig: ['search_path=""'] },
  { proname: "ler_chaves_vtt", prosecdef: true, proconfig: ['search_path=""'] },
]);
const execucao = async (papel, assinatura) => (await su(guarda,
  "select has_function_privilege($1, $2, 'execute') as e",
  [papel, `public.${assinatura.replace(/\bp_[a-z_]+ /g, "")}`]))[0].e;
t("anon não executa nada novo", await Promise.all([...RPCS, "guarda_chaves_vtt()"].map((f) => execucao("anon", f))), [false, false, false, false]);
t("authenticated executa as três RPCs e não o gatilho",
  await Promise.all([...RPCS, "guarda_chaves_vtt()"].map((f) => execucao("authenticated", f))), [true, true, true, false]);
t("grants de chaves_apagadas: authenticated só lê, anon nada", await su(guarda, `
  select grantee::text, privilege_type::text from information_schema.role_table_grants
  where table_schema = 'public' and table_name = 'chaves_apagadas' and grantee in ('anon', 'authenticated') order by 1, 2`),
[{ grantee: "authenticated", privilege_type: "SELECT" }]);
t("políticas de chaves: as quatro do esquema e as duas restritivas", await su(guarda, `
  select policyname::text, permissive::text, cmd::text from pg_policies where schemaname = 'public' and tablename = 'chaves'
  order by policyname`), [
  { policyname: "dono apaga chaves", permissive: "PERMISSIVE", cmd: "DELETE" },
  { policyname: "dono atualiza chaves", permissive: "PERMISSIVE", cmd: "UPDATE" },
  { policyname: "dono grava chaves", permissive: "PERMISSIVE", cmd: "INSERT" },
  { policyname: "dono le chaves", permissive: "PERMISSIVE", cmd: "SELECT" },
  { policyname: "vtt fora da leitura generica", permissive: "RESTRICTIVE", cmd: "SELECT" },
  { policyname: "vtt fora do apagamento generico", permissive: "RESTRICTIVE", cmd: "DELETE" },
]);
t("políticas de chaves_apagadas: só a leitura do dono", await su(guarda, `
  select policyname::text, cmd::text from pg_policies where schemaname = 'public' and tablename = 'chaves_apagadas'`),
[{ policyname: "dono le chaves apagadas", cmd: "SELECT" }]);
t("RLS ligada em chaves_apagadas",
  (await su(guarda, "select relrowsecurity from pg_class where oid = 'public.chaves_apagadas'::regclass"))[0].relrowsecurity, true);
t("chaves_apagadas apaga junto com a conta (cascade)", (await su(guarda, `
  select confdeltype from pg_constraint where conrelid = 'public.chaves_apagadas'::regclass and contype = 'f'`))[0]?.confdeltype, "c");

/* ---------------------------------------------------------------- as cópias */

t("cópia: o prefixo da chave do VTT é o da C-01", [K.PREFIXO_CHAVE_VTT, GC.ehChaveVtt(K.chaveDoVtt("x"))], ["afty_vtt_v1:", true]);
t("cópia: o prefixo da cena é o da C-02", [CE.PREFIXO_CENA, GC.ehChaveVtt(CE.chaveDaCena("x"))], ["afty_cena_v1:", true]);
t("cópia: o teto de id dos dois contratos", [K.ID_MAX, CE.ID_MAX], [128, 128]);
t("cópia: a regra do SQL é a do cliente", (MIGRACAO.match(/\^afty_\(vtt\|cena\)_v1:/g) ?? []).length >= 8, true);
t("cópia: outras chaves não são do VTT",
  ["afty_encontros_v1", "afty_vtt_v2:x", "fm_afty_vtt_v1:x", "afty_vtt_v1", "afty_cenas_v1:x"].map(GC.ehChaveVtt), [false, false, false, false, false]);

/* ---------------------------------------------------------------- as três gerações, no controle e na guarda */

/* O pior retrato: a aba do piso "subiu" as chaves que via, e o gatilho as descartou calado. O retrato dela as conhece. */
const local1 = { [E1]: "local E1", [C1]: "local C1", [C2]: "local C2", [N]: "n1" };
const retratoVazio = () => ({ fichas: {}, chaves: {} });
const piorRetrato = GB._planejarEnvio(local1, retratoVazio(), U1, new Date().toISOString()).novo;
t("o pior retrato conhece as três chaves do VTT", VTT3.every((k) => typeof piorRetrato.chaves[k] === "string"), true);

for (const db of [controle, guarda]) {
  for (const g of GERACOES) {
    const r = `${db.comGuarda ? "guarda" : "controle"}, ${g.nome}`;
    const agora = new Date().toISOString();

    // 1. A aba sobe o que vê.
    await semear(db);
    const p1 = g.planejar(local1, retratoVazio(), U1, agora, new Set(), false);
    t(`${r}: o que planeja subir do VTT`, p1.subirChaves.map((l) => l.chave).filter(ehVtt).sort(), g.sobe ? VTT3 : []);
    for (const vez of [1, 2]) t(`${r}: subir não dá erro (vez ${vez})`, (await subirGenerico(db, U1, p1.subirChaves)).erro ?? null, null);
    t(`${r}: as chaves do VTT na nuvem depois de subir`, await linhasVtt(db, U1),
      g.sobe && !db.comGuarda ? VTT3.map((k) => ({ chave: k, valor: local1[k] })) : remotosVtt);
    t(`${r}: a chave comum sobe`, await valorDe(db, U1, N), "n1");

    // 2. Ausência no aparelho com o pior retrato (a reversão, família de 1 e de 2).
    await semear(db);
    const p2 = g.planejar({ [N]: "n1" }, piorRetrato, U1, agora, new Set(), false);
    const apaga2 = p2.apagarChaves.filter(ehVtt).sort();
    t(`${r}: o que planeja apagar por ausência`, apaga2, g.apaga ? VTT3 : []);
    for (const vez of [1, 2]) {
      const e = await apagarGenerico(db, U1, p2.apagarChaves);
      t(`${r}: apagar não dá erro (vez ${vez})`, e.erro ?? null, null);
      t(`${r}: linhas apagadas (vez ${vez})`, e.afetadas, !db.comGuarda && vez === 1 ? apaga2.length : 0);
    }
    t(`${r}: as chaves do VTT depois de apagar por ausência`, await linhasVtt(db, U1),
      g.apaga && !db.comGuarda ? [] : remotosVtt);

    // 3. A aba antiga: a chave aparece listada com valor nulo.
    await semear(db);
    const p3 = g.planejar({ [N]: "n1", [E1]: null, [C1]: null, [C2]: null }, piorRetrato, U1, agora, new Set(), false);
    const apaga3 = p3.apagarChaves.filter(ehVtt).sort();
    t(`${r}: o que planeja apagar da chave listada nula`, apaga3, g.apagaNula ? VTT3 : []);
    const e3 = await apagarGenerico(db, U1, p3.apagarChaves);
    t(`${r}: apagar a listada nula não dá erro`, e3.erro ?? null, null);
    t(`${r}: linhas apagadas da listada nula`, e3.afetadas, db.comGuarda ? 0 : apaga3.length);

    // 4. A leitura genérica.
    await semear(db);
    const linhas = await lerGenerico(db, U1);
    t(`${r}: ler não dá erro`, linhas.erro ?? null, null);
    const m = g.mesclar({}, [], linhas, null, new Set());
    t(`${r}: o que gravaria no aparelho do VTT`, Object.keys(m.gravar).filter(ehVtt).sort(), g.baixa && !db.comGuarda ? VTT3 : []);
    t(`${r}: o retrato não guarda chave do VTT`, Object.keys(m.retrato.chaves).filter(ehVtt).length,
      g.baixa && !db.comGuarda ? 3 : 0);
    // 4b. O aparelho que tem as chaves do VTT e um retrato que as conhece: a nuvem que as esconde não tira nada daqui.
    const mAparelho = g.mesclar(local1, [], linhas, piorRetrato, new Set());
    t(`${r}: com as chaves aqui e no retrato, o que a leitura mexe no VTT do aparelho`,
      Object.entries(mAparelho.gravar).filter(([k]) => ehVtt(k)).map(([k, v]) => [k, v]).sort(),
      g.baixa && !db.comGuarda ? remotosVtt.map((x) => [x.chave, x.valor]) : []);

    // 5. O aparelho migrado com o armazém desligado: as chaves pesadas fora da vista.
    await semear(db);
    const p5 = g.planejar({ [N]: "n1" }, piorRetrato, U1, agora, new Set(), true);
    const apaga5 = p5.apagarChaves.filter(ehVtt).sort();
    t(`${r}: armazém desligado, o que planeja apagar`, apaga5, g.semApagar ? [] : VTT3);
    const e5 = await apagarGenerico(db, U1, p5.apagarChaves);
    t(`${r}: armazém desligado, apagar não dá erro`, e5.erro ?? null, null);
    t(`${r}: armazém desligado, as chaves do VTT ficam`, await linhasVtt(db, U1),
      !g.semApagar && !db.comGuarda ? [] : remotosVtt);
  }
}

/* Nada volta depois da lápide, em nenhuma geração. */
for (const g of GERACOES) {
  await semear(guarda);
  await rpcDe(guarda, U1)("apagar_chave_vtt", { p_chave: C1, p_versao_base: 1 });
  const p = g.planejar({ [C1]: "copia velha", [N]: "n2" }, retratoVazio(), U1, new Date().toISOString(), new Set(), false);
  t(`lápide, ${g.nome}: subir a cópia velha não dá erro`, (await subirGenerico(guarda, U1, p.subirChaves)).erro ?? null, null);
  t(`lápide, ${g.nome}: a cena não volta`, await valorDe(guarda, U1, C1), null);
  const l = await rpcDe(guarda, U1)("ler_chaves_vtt", { p_desde: null });
  t(`lápide, ${g.nome}: a leitura traz a lápide e não a linha`,
    [l.linhas.some((x) => x.chave === C1), l.lapides.map((x) => [x.chave, x.versao])], [false, [[C1, 1]]]);
}

/* ---------------------------------------------------------------- o on conflict, lotes mistos e escrita direta */

await limpar(guarda, U1);
await rpcDe(guarda, U1)("gravar_chave_vtt", { p_chave: E1, p_valor: "rpc", p_versao_base: 0 });
const agora = new Date().toISOString();
const misto = await subirGenerico(guarda, U1, [
  { user_id: U1, chave: E1, valor: "generico", atualizado_em: agora },
  { user_id: U1, chave: "fm_y_v1", valor: "y", atualizado_em: agora },
  { user_id: U1, chave: C1, valor: "nova", atualizado_em: agora },
]);
t("on conflict: o lote misto não dá erro (nada de 42501)", [misto.erro ?? null, misto.codigo ?? null], [null, null]);
t("on conflict: a linha do VTT não muda e a nova não entra", (await su(guarda,
  "select chave, valor, versao from public.chaves where user_id = $1 and chave ~ '^afty_' order by chave", [U1])),
[{ chave: E1, valor: "rpc", versao: 1 }]);
t("on conflict: a chave comum do lote entra", await valorDe(guarda, U1, "fm_y_v1"), "y");
const apagaMisto = await apagarGenerico(guarda, U1, [E1, "fm_y_v1"]);
t("delete misto: sem erro e só a comum sai", [apagaMisto.erro ?? null, apagaMisto.afetadas, await valorDe(guarda, U1, E1)], [null, 1, "rpc"]);
const upd = await como(guarda, U1, "update public.chaves set valor = 'x' where user_id = $1", [U1]);
t("update genérico em tudo: sem erro e a linha do VTT fica", [upd.erro ?? null, await valorDe(guarda, U1, E1)], [null, "rpc"]);
/* Delete que não lê coluna nenhuma: o Postgres não aplica as políticas de select, e só a restritiva de delete segura o VTT. */
await semear(controle);
const tudoControle = await como(controle, U1, "delete from public.chaves");
t("delete sem where no controle leva o VTT junto (o caso existe)", [tudoControle.erro ?? null, tudoControle.afetadas,
  (await linhasVtt(controle, U1)).length], [null, VTT3.length + 1, 0]);
await su(guarda, "insert into public.chaves (user_id, chave, valor) values ($1, 'fm_w_v1', 'w')", [U1]);
const tudoGuarda = await como(guarda, U1, "delete from public.chaves");
t("delete sem where na guarda: sem erro, só a comum sai e o VTT fica", [tudoGuarda.erro ?? null, tudoGuarda.afetadas,
  await valorDe(guarda, U1, "fm_w_v1"), await valorDe(guarda, U1, E1)], [null, 1, null, "rpc"]);
await su(guarda, "insert into public.chaves (user_id, chave, valor) values ($1, 'fm_z_v1', 'z')", [U1]);
const renomear = await como(guarda, U1, "update public.chaves set chave = $2 where user_id = $1 and chave = 'fm_z_v1'", [U1, C2]);
t("renomear uma chave comum para o prefixo do VTT é descartado", [renomear.erro ?? null, renomear.afetadas,
  await valorDe(guarda, U1, "fm_z_v1"), await valorDe(guarda, U1, C2)], [null, 0, "z", null]);
const servico = await como(guarda, U1, "insert into public.chaves (user_id, chave, valor) values ($1, $2, 's')", [U1, C2], "service_role");
t("service_role direto também é descartado (só a RPC grava)", [servico.erro ?? null, await valorDe(guarda, U1, C2)], [null, null]);
const serviceLe = await como(guarda, U1, "select count(*)::int as n from public.chaves where chave ~ '^afty_'", [], "service_role");
t("service_role lê as chaves do VTT (bypassrls)", serviceLe.rows?.[0]?.n, 1);
const comMarca = await guarda.transaction(async (tx) => {
  await tx.query("select set_config('afty.guarda_vtt', $1, true)", [C2]);
  await tx.exec("set local role authenticated");
  await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: U1, role: "authenticated" })]);
  try { await tx.query("insert into public.chaves (user_id, chave, valor) values ($1, $2, 'm')", [U1, C2]); return null; }
  catch (e) { return e.code; }
});
t("authenticated com a marca posta ainda é descartado", [comMarca, await valorDe(guarda, U1, C2)], [null, null]);

/* ---------------------------------------------------------------- as RPCs */

await limpar(guarda, U1);
await limpar(guarda, U2);
const g1 = (chave, valor, base) => chamar(guarda, U1, "gravar_chave_vtt", { p_chave: chave, p_valor: valor, p_versao_base: base });
const a1 = (chave, base) => chamar(guarda, U1, "apagar_chave_vtt", { p_chave: chave, p_versao_base: base });
const l1 = (desde = null) => chamar(guarda, U1, "ler_chaves_vtt", { p_desde: desde });

t("gravar nova com base 0 grava a 1", await g1(C1, "v1", 0), { estado: "gravada", versao: 1, valor: null });
t("base velha volta Conflito com o valor atual", await g1(C1, "outra", 0), { estado: "conflito", versao: 1, valor: "v1" });
t("base certa grava a seguinte", await g1(C1, "v2", 1), { estado: "gravada", versao: 2, valor: null });
t("base do futuro volta Conflito", await g1(C1, "v9", 9), { estado: "conflito", versao: 2, valor: "v2" });
t("a versão fica na linha", (await su(guarda, "select versao, valor from public.chaves where user_id = $1 and chave = $2", [U1, C1])),
  [{ versao: 2, valor: "v2" }]);
t("apagar com base velha volta Conflito com o valor", await a1(C1, 1), { estado: "conflito", versao: 2, valor: "v2" });
t("apagar com a base certa grava a lápide", await a1(C1, 2), { estado: "apagada", versao: 2, valor: null });
t("a lápide guarda nome e versão, sem conteúdo", (await su(guarda,
  "select chave, versao from public.chaves_apagadas where user_id = $1", [U1])), [{ chave: C1, versao: 2 }]);
t("apagar de novo repete a resposta", await a1(C1, 2), { estado: "apagada", versao: 2, valor: null });
t("quem tinha a última versão e editou fora volta Apagada", await g1(C1, "editada fora", 2), { estado: "apagada", versao: 2, valor: null });
t("base mais velha também volta Apagada", await g1(C1, "x", 1), { estado: "apagada", versao: 2, valor: null });
t("base 0 sobre a lápide volta Apagada", await g1(C1, "x", 0), { estado: "apagada", versao: 2, valor: null });
t("base acima da lápide mais um volta Conflito sem valor", await g1(C1, "x", 9), { estado: "conflito", versao: 2, valor: null });
t("nada voltou", await valorDe(guarda, U1, C1), null);
t("recriar de propósito pede a lápide mais um", await g1(C1, "recriada", 3), { estado: "gravada", versao: 4, valor: null });
t("recriar tira a lápide", (await su(guarda, "select count(*)::int as n from public.chaves_apagadas where user_id = $1", [U1]))[0].n, 0);
t("sem linha e sem lápide, base acima de 0 volta Conflito com 0", await g1(C2, "x", 3), { estado: "conflito", versao: 0, valor: null });
t("apagar o que nunca existiu volta Apagada com 0 e não grava lápide",
  [await a1(E1, 0), (await su(guarda, "select count(*)::int as n from public.chaves_apagadas where user_id = $1", [U1]))[0].n],
  [{ estado: "apagada", versao: 0, valor: null }, 0]);
t("chave fora dos prefixos é recusada", (await g1("fm_x_v1", "x", 0)).codigo, "22023");
t("prefixo sem id é recusado", (await g1("afty_vtt_v1:", "x", 0)).codigo, "22023");
t("nome acima de 300 é recusado", (await g1("afty_vtt_v1:" + "x".repeat(300), "x", 0)).codigo, "22023");
t("valor nulo é recusado", (await g1(C2, null, 0)).codigo, "22023");
t("versão negativa é recusada", (await g1(C2, "x", -1)).codigo, "22023");
t("versão nula é recusada no apagar", (await a1(C2, null)).codigo, "22023");
t("valor de 4 MB é recusado como dado", (await g1(C2, "x".repeat(4_000_000), 0)).codigo, "22001");
t("sem sessão é recusado", (await chamar(guarda, "", "ler_chaves_vtt", { p_desde: null })).codigo, "42501");
t("anon não chama as RPCs", (await chamar(guarda, null, "ler_chaves_vtt", { p_desde: null })).codigo, "42501");
t("anon não lê lápides", (await como(guarda, null, "select * from public.chaves_apagadas")).codigo, "42501");

// Conta alheia.
await a1(C1, 4);
t("outra conta não vê as linhas nem as lápides de U1",
  await chamar(guarda, U2, "ler_chaves_vtt", { p_desde: null }), { linhas: [], lapides: [], cursor: null, mais: false });
t("outra conta não lê a lápide de U1 direto", (await como(guarda, U2, "select chave from public.chaves_apagadas")).rows, []);
t("o dono lê a própria lápide direto", (await como(guarda, U1, "select chave from public.chaves_apagadas")).rows, [{ chave: C1 }]);
await g1(E1, "de U1", 0);
t("outra conta apagando o mesmo nome não toca em U1",
  [await chamar(guarda, U2, "apagar_chave_vtt", { p_chave: E1, p_versao_base: 1 }), await valorDe(guarda, U1, E1)],
  [{ estado: "apagada", versao: 0, valor: null }, "de U1"]);
t("outra conta gravando o mesmo nome grava na conta dela",
  [await chamar(guarda, U2, "gravar_chave_vtt", { p_chave: E1, p_valor: "de U2", p_versao_base: 0 }), await valorDe(guarda, U1, E1)],
  [{ estado: "gravada", versao: 1, valor: null }, "de U1"]);
for (const [nome, sql] of [
  ["inserir", "insert into public.chaves_apagadas (user_id, chave, versao) values ($1, 'afty_vtt_v1:z', 1)"],
  ["mudar", "update public.chaves_apagadas set versao = 0 where user_id = $1"],
  ["apagar", "delete from public.chaves_apagadas where user_id = $1"],
]) t(`a conta não consegue ${nome} lápide direto`, (await como(guarda, U1, sql, [U1])).codigo, "42501");

// A leitura incremental e paginada.
await limpar(guarda, U1);
await g1(E1, "pequena", 0);
const tudo = await l1();
t("leitura inteira: a linha com versão e hora", [tudo.linhas.map((x) => [x.chave, x.valor, x.versao]), typeof tudo.cursor, tudo.mais],
  [[[E1, "pequena", 1]], "string", false]);
t("leitura desde o cursor sem novidade devolve o mesmo cursor", await l1(tudo.cursor),
  { linhas: [], lapides: [], cursor: tudo.cursor, mais: false });
const grande = (c) => c.repeat(1_500_000);
/* Três linhas de 1,5 MB no mesmo instante (uma transação) e mais duas depois: a página fecha só no fim do instante. */
async function semearPaginas() {
  await guarda.transaction(async (tx) => {
    for (const k of ["afty_cena_v1:p1", "afty_cena_v1:p2", "afty_cena_v1:p3"]) {
      await tx.query("select set_config('afty.guarda_vtt', $1, true)", [k]);
      await tx.query("insert into public.chaves (user_id, chave, valor, versao) values ($1, $2, $3, 1)", [U1, k, grande(k.at(-1))]);
    }
  });
  for (const k of ["afty_cena_v1:p4", "afty_cena_v1:p5"]) await g1(k, grande(k.at(-1)), 0);
}
await semearPaginas();
await a1(E1, 1);
const p1 = await l1(tudo.cursor);
t("página 1: o instante inteiro entra mesmo passando de 4 MB", [p1.linhas.map((x) => x.chave), p1.mais],
  [["afty_cena_v1:p1", "afty_cena_v1:p2", "afty_cena_v1:p3"], true]);
t("página 1: só as lápides até o cursor dela", p1.lapides, []);
const p2 = await l1(p1.cursor);
t("página 2: o resto e a lápide", [p2.linhas.map((x) => x.chave), p2.lapides.map((x) => x.chave), p2.mais],
  [["afty_cena_v1:p4", "afty_cena_v1:p5"], [E1], false]);

// Rodar o esquema.sql de novo não desfaz a guarda, e a migração de novo não mexe nos dados.
await guarda.exec(ESQUEMA);
t("esquema de novo: o select genérico segue sem o VTT",
  (await como(guarda, U1, "select count(*)::int as n from public.chaves where chave ~ '^afty_'")).rows[0].n, 0);
t("esquema de novo: o delete genérico segue apagando zero",
  (await apagarGenerico(guarda, U1, ["afty_cena_v1:p4"])).afetadas, 0);
const antesDaTerceira = await su(guarda, "select chave, versao, length(valor) as n from public.chaves where user_id = $1 order by chave", [U1]);
const lapidesAntes = await su(guarda, "select chave, versao from public.chaves_apagadas where user_id = $1 order by chave", [U1]);
await guarda.exec(MIGRACAO, { onNotice: (n) => avisos[2].push(n.message) });
ok++;
t("terceira execução com dados: linhas iguais",
  await su(guarda, "select chave, versao, length(valor) as n from public.chaves where user_id = $1 order by chave", [U1]), antesDaTerceira);
t("terceira execução com dados: lápides iguais",
  await su(guarda, "select chave, versao from public.chaves_apagadas where user_id = $1 order by chave", [U1]), lapidesAntes);

/* ---------------------------------------------------------------- o caminho do cliente (build da RPC) */

let numero = 0;
const opcoes = { sufixo: () => `s${++numero}` };
function aparelho() { return { local: {}, estado: GC._normalizarEstadoVtt(null, U1) }; }
function aplicar(ap, escritas) {
  for (const { chave, antes, depois } of escritas) {
    if ((ap.local[chave] ?? null) !== (antes ?? null)) continue;
    if (depois == null) delete ap.local[chave];
    else ap.local[chave] = depois;
  }
}
async function enviarAp(ap, chamadas = null, extra = {}) {
  const r = await GC._enviarVtt(rpcDe(guarda, U1, chamadas), ap.local, ap.estado, { ...opcoes, ...extra });
  aplicar(ap, r.escritas);
  ap.estado = r.estado;
  return r;
}
async function lerAp(ap, chamadas = null, extra = {}) {
  const r = await GC._lerVtt(rpcDe(guarda, U1, chamadas), ap.local, ap.estado, { ...opcoes, ...extra });
  aplicar(ap, r.escritas);
  ap.estado = r.estado;
  return r;
}
const chaveVtt = (tokens) => JSON.stringify(K.normalizarChaveVtt({ encontroId: "enc-1", tokens }));
const token = (x, versao) => ({ cenaId: "cena-1", x, y: 0, versao });
const cena = (nome, largura) => JSON.stringify(CE.normalizarCena({ id: "cena-1", nome, largura }));
const tokensDe = (valor) => Object.fromEntries(Object.entries(JSON.parse(valor).tokens).map(([id, tk]) => [id, [tk.x, tk.versao]]));

await limpar(guarda, U1);
const d1 = aparelho();
const d2 = aparelho();
const d3 = aparelho();

// Criar e baixar.
d1.local[E1] = chaveVtt({ a: token(1, 1) });
d1.local[C1] = cena("Masmorra", 10);
let r = await enviarAp(d1);
t("cliente: as duas chaves novas gravam a versão 1", [r.recusadas, d1.estado.chaves[E1]?.versao, d1.estado.chaves[C1]?.versao], [0, 1, 1]);
r = await lerAp(d2);
t("cliente: o outro aparelho baixa as duas", [d2.local[E1] === d1.local[E1], d2.local[C1] === d1.local[C1], r.avisos], [true, true, []]);
await lerAp(d3);
r = await lerAp(d2);
t("cliente: ler de novo não escreve nada (a folga relê)", r.escritas, []);
const nadaParaSubir = [];
await enviarAp(d2, nadaParaSubir);
t("cliente: sem mudança aqui, o envio não chama nada", nadaParaSubir, []);

// Conflito na chave do VTT: funde por token.
d1.local[E1] = chaveVtt({ a: token(5, 2) });
await enviarAp(d1);
d2.local[E1] = chaveVtt({ a: token(1, 1), b: token(7, 1) });
r = await enviarAp(d2);
t("cliente: Conflito na chave do VTT funde por token e grava por cima da versão atual",
  [tokensDe(await valorDe(guarda, U1, E1)), d2.estado.chaves[E1]?.versao, r.avisos], [{ a: [5, 2], b: [7, 1] }, 3, []]);
t("cliente: o aparelho fica com a fundida", d2.local[E1], await valorDe(guarda, U1, E1));
t("cliente: a fundida é uma chave válida da C-01", K.normalizarChaveVtt(JSON.parse(d2.local[E1])) !== null, true);
d1.local[E1] = chaveVtt({ a: token(9, 3), b: token(7, 1) });
d2.local[E1] = chaveVtt({ a: token(8, 3), b: token(7, 1) });
await enviarAp(d1);
await enviarAp(d2);
t("cliente: empate de versão fica com a nuvem", tokensDe(d2.local[E1]).a, [9, 3]);

// Conflito na cena: Cópia de Conflito.
await lerAp(d1);
const baseCena = d1.estado.chaves[C1].versao;
d1.local[C1] = cena("Masmorra", 20);
await enviarAp(d1);
d2.local[C1] = cena("Masmorra Minha", 30);
r = await enviarAp(d2);
const copia = r.avisos[0]?.copia;
t("cliente: Conflito na cena avisa Mudou em Outro Aparelho com a cópia",
  [r.avisos.length, r.avisos[0]?.texto, r.avisos[0]?.chave], [1, GC.AVISOS_VTT.MUDOU, C1]);
t("cliente: a cena daqui fica com a da nuvem", [d2.local[C1] === await valorDe(guarda, U1, C1), d2.estado.chaves[C1]?.versao],
  [true, baseCena + 1]);
const copiaCena = JSON.parse(d2.local[copia] ?? "null");
t("cliente: a cópia tem id novo, nome marcado e o conteúdo daqui",
  [copiaCena?.id, copiaCena?.nome, copiaCena?.largura, CE.chaveDaCena(copiaCena?.id) === copia],
  ["cena-1-conflito-s1", "Masmorra Minha (Cópia de Conflito)", 30, true]);
t("cliente: a cópia é uma cena válida da C-02", CE.normalizarCena(copiaCena)?.id, "cena-1-conflito-s1");
t("cliente: a cópia sobe na mesma rodada", [await valorDe(guarda, U1, copia) === d2.local[copia], d2.estado.chaves[copia]?.versao], [true, 1]);

// Apagar só por ação explícita.
await lerAp(d1);
await lerAp(d3);
delete d2.local[copia];
const chamadasAusencia = [];
await enviarAp(d2, chamadasAusencia);
t("cliente: chave ausente aqui nunca chama o apagar", chamadasAusencia, []);
t("cliente: e a cópia segue na nuvem", typeof await valorDe(guarda, U1, copia), "string");
d2.estado.apagar[copia] = true;
const chamadasExplicitas = [];
await enviarAp(d2, chamadasExplicitas);
t("cliente: o apagamento pedido chama o apagar e grava a lápide",
  [chamadasExplicitas, await valorDe(guarda, U1, copia), d2.estado.apagadas[copia], copia in d2.estado.apagar], [["apagar_chave_vtt"], null, 1, false]);

// A lápide chega aos outros: parada aqui sai calada, mexida aqui vira cópia.
r = await lerAp(d3);
t("cliente: a lápide apaga a cópia parada do outro aparelho, sem aviso", [copia in d3.local, r.avisos, d3.estado.apagadas[copia]], [false, [], 1]);

// O aparelho que tinha a última versão, editou fora do ar e volta depois de outro apagar.
await lerAp(d1);
const versaoAntes = d1.estado.chaves[C1].versao;
d2.estado.apagar[C1] = true;
delete d2.local[C1];
await enviarAp(d2);
t("cliente: a cena apagada pelo outro aparelho tem lápide", [await valorDe(guarda, U1, C1), d2.estado.apagadas[C1]], [null, versaoAntes]);
d1.local[C1] = cena("Masmorra Editada Fora", 40);
r = await enviarAp(d1);
const copiaApagada = r.avisos[0]?.copia;
t("cliente: gravar sobre a lápide volta Apagada e a cena vira Cópia de Conflito",
  [r.avisos[0]?.texto, C1 in d1.local, JSON.parse(d1.local[copiaApagada] ?? "{}").largura, d1.estado.apagadas[C1]],
  [GC.AVISOS_VTT.APAGADA, false, 40, versaoAntes]);
t("cliente: a cena apagada não voltou e a cópia subiu", [await valorDe(guarda, U1, C1), typeof await valorDe(guarda, U1, copiaApagada)],
  [null, "string"]);
d3.local[C1] = cena("Mexida no Terceiro", 50);
r = await lerAp(d3);
t("cliente: a lápide sobre a cena mexida aqui vira cópia com aviso",
  [C1 in d3.local, r.avisos[0]?.texto, JSON.parse(d3.local[r.avisos[0]?.copia] ?? "{}").largura], [false, GC.AVISOS_VTT.APAGADA, 50]);
r = await enviarAp(d3);
t("cliente: o terceiro sobe a cópia dele", [r.recusadas, d3.estado.chaves[Object.keys(d3.local).find((k) => k.includes("conflito"))]?.versao],
  [0, 1]);

// A chave do VTT apagada: a cópia daqui sai, com aviso.
await lerAp(d1);
d2.estado.apagar[E1] = true;
delete d2.local[E1];
await enviarAp(d2);
d1.local[E1] = chaveVtt({ a: token(11, 9) });
r = await enviarAp(d1);
t("cliente: chave do VTT sobre a lápide sai daqui com o aviso", [E1 in d1.local, r.avisos.map((a) => [a.texto, a.chave])],
  [false, [[GC.AVISOS_VTT.APAGADA, E1]]]);
t("cliente: e não volta na nuvem", await valorDe(guarda, U1, E1), null);

// Conflito no apagamento: a chave volta com aviso, em vez de sumir calada.
const C3 = "afty_cena_v1:cena-3";
d1.local[C3] = cena("Taverna", 5);
await enviarAp(d1);
await lerAp(d2);
d2.local[C3] = cena("Taverna Maior", 6);
await enviarAp(d2);
d1.estado.apagar[C3] = true;
delete d1.local[C3];
r = await enviarAp(d1);
t("cliente: apagar com base velha volta Conflito e a chave volta com aviso",
  [r.avisos.map((a) => [a.texto, a.chave]), d1.local[C3] === await valorDe(guarda, U1, C3), C3 in d1.estado.apagar],
  [[[GC.AVISOS_VTT.MUDOU, C3]], true, false]);
d1.estado.apagar[C3] = true;
r = await enviarAp(d1);
t("cliente: a chave que voltou aqui cancela o pedido", [C3 in d1.estado.apagar, typeof await valorDe(guarda, U1, C3)], [false, "string"]);

// Chaves que o armazém não conhece ficam de fora do caminho.
const d4 = aparelho();
const C4 = "afty_cena_v1:cena-4";
d4.local[C4] = cena("Desconhecida", 1);
const chamadasIgnoradas = [];
await enviarAp(d4, chamadasIgnoradas, { ignorar: (k) => k === C4 });
t("cliente: chave anotada pelo armazém não sobe", [chamadasIgnoradas, await valorDe(guarda, U1, C4)], [[], null]);
r = await lerAp(d4, null, { ignorar: (k) => k === C3 });
t("cliente: chave anotada pelo armazém não é baixada", C3 in d4.local, false);

// A leitura paginada pelo cliente.
await semearPaginas();
const d5 = aparelho();
const chamadasD5 = [];
r = await lerAp(d5, chamadasD5);
t("cliente: a leitura do zero junta todas as páginas", ["afty_cena_v1:p1", "afty_cena_v1:p2", "afty_cena_v1:p3",
  "afty_cena_v1:p4", "afty_cena_v1:p5"].every((k) => d5.local[k]?.length === 1_500_000), true);
t("cliente: a leitura do zero pede mais de uma página", chamadasD5.filter((c) => c === "ler_chaves_vtt").length >= 2, true);

// Recusa do próprio dado não trava, erro de rede sobe, e RPC ausente é reconhecida.
const recusaDeDado = async () => { throw Object.assign(new Error("Chave Grande Demais"), { code: "22001" }); };
r = await GC._enviarVtt(recusaDeDado, { [C1]: "x" }, GC._normalizarEstadoVtt(null, U1), opcoes);
t("cliente: recusa do dado conta e não lança", [r.recusadas, r.escritas, r.estado.chaves], [1, [], {}]);
let lancou = null;
try { await GC._enviarVtt(async () => { throw Object.assign(new Error("fetch"), { status: 0 }); }, { [C1]: "x" }, GC._normalizarEstadoVtt(null, U1), opcoes); }
catch (e) { lancou = e.message; }
t("cliente: erro de rede sobe para o enviar tentar de novo", lancou, "fetch");
r = await GC._enviarVtt(async () => { throw new Error("não devia chamar"); }, { [C1]: "x".repeat(1_900_001) }, GC._normalizarEstadoVtt(null, U1), opcoes);
t("cliente: acima da linha da nuvem não chama a RPC", r.recusadas, 1);
t("cliente: RPC ausente", [GC._rpcAusente({ code: "PGRST202", status: 404 }), GC._rpcAusente({ code: "42883" }),
  GC._rpcAusente({ code: "22001" }), GC._rpcAusente(null)], [true, true, false, false]);

// A fusão em si.
t("fundir: token de um lado só fica, de qualquer lado", tokensDe(GC._fundirChaveVtt(chaveVtt({ a: token(1, 1) }), chaveVtt({ b: token(2, 1) }))),
  { a: [1, 1], b: [2, 1] });
t("fundir: __proto__ nunca entra", Object.keys(JSON.parse(GC._fundirChaveVtt('{"tokens":{"__proto__":{"x":1},"a":{"versao":2}}}',
  '{"tokens":{"a":{"versao":1}}}')).tokens), ["a"]);
t("fundir: lixo fica com a nuvem", [GC._fundirChaveVtt("nao e json", '{"a":1}'), GC._fundirChaveVtt('{"a":1}', "[]")], ['{"a":1}', "[]"]);
t("cópia de conflito: id longo cabe no teto e guarda o sufixo",
  GC._copiaDeConflito("afty_cena_v1:" + "x".repeat(128), '{"id":"x"}', "abc").chave.length, "afty_cena_v1:".length + 128);
t("cópia de conflito: cena sem nome vira Cena", JSON.parse(GC._copiaDeConflito(C1, '{"id":"cena-1"}', "z").valor).nome,
  "Cena (Cópia de Conflito)");

// O estado do aparelho.
t("estado: conta trocada começa do zero", GC._normalizarEstadoVtt({ usuario: U2, cursor: "x", chaves: { [C1]: {} } }, U1),
  { usuario: U1, cursor: null, chaves: {}, apagadas: {}, apagar: {} });
t("estado: só chaves do VTT ficam", Object.keys(GC._normalizarEstadoVtt({ usuario: U1, chaves: { [C1]: {}, fm_x_v1: {} } }, U1).chaves), [C1]);

/* A decisão de rodar o caminho do VTT e o apagamento explícito, com o localStorage e a ponte do armazém de mentira. */
{
  const guardado = { ls: globalThis.localStorage, ponte: globalThis.__fmArmazem };
  const falso = new globalThis.Storage();
  const memoria = falso.mapa;
  const removidas = falso.removidas;
  globalThis.localStorage = falso;
  try {
    delete globalThis.__fmArmazem;
    t("decide: sem dev_vtt o caminho fica parado", GC._caminhoVttLigado(), false);
    memoria.set("dev_vtt", "1");
    t("decide: com dev_vtt e sem a marca de migrado, roda", GC._caminhoVttLigado(), true);
    memoria.set("armazem_migrado_aparelho_v1", "1");
    t("decide: migrado sem a ponte do armazém, parado", GC._caminhoVttLigado(), false);
    globalThis.__fmArmazem = { ligado: () => false };
    t("decide: migrado com o armazém desligado, parado (nem lê nem envia)", GC._caminhoVttLigado(), false);
    globalThis.__fmArmazem = { ligado: () => true };
    t("decide: migrado com o armazém ligado, roda", GC._caminhoVttLigado(), true);

    t("ponte: o Encontro alcança o apagamento", typeof globalThis.__fmNuvemVtt?.apagar, "function");
    t("apagar explícito: chave fora dos prefixos volta false", GC.apagarChaveVtt("fm_x_v1"), false);
    memoria.set(C1, "cena");
    t("apagar explícito sem conta: só tira do aparelho", [GC.apagarChaveVtt(C1), memoria.has(C1), memoria.has("nuvem_vtt_estado_v1")],
      [true, false, false]);
    memoria.set("nuvem_vtt_estado_v1", J({ usuario: U1, cursor: null, chaves: { [C2]: { versao: 3, hash: "h" } }, apagadas: {}, apagar: {} }));
    memoria.set(C2, "cena");
    globalThis.__fmNuvemVtt.apagar(C2);
    const estadoGravado = JSON.parse(memoria.get("nuvem_vtt_estado_v1"));
    t("apagar explícito com conta: anota o pedido e tira do aparelho",
      [estadoGravado.apagar, estadoGravado.chaves[C2].versao, memoria.has(C2), removidas.at(-1)], [{ [C2]: true }, 3, false, C2]);
  } finally {
    globalThis.localStorage = guardado.ls;
    if (guardado.ponte === undefined) delete globalThis.__fmArmazem; else globalThis.__fmArmazem = guardado.ponte;
  }
}

/* Com o armazém desligado e as chaves fora da vista, o envio do VTT nunca apaga nem sobe (se rodasse). */
{
  const chamadas = [];
  const estadoConhece = { usuario: U1, cursor: null, chaves: { [C3]: { versao: 1, hash: "h" } }, apagadas: {}, apagar: {} };
  const r5 = await GC._enviarVtt(rpcDe(guarda, U1, chamadas), {}, estadoConhece, opcoes);
  t("armazém desligado: o envio do VTT com as chaves fora da vista não chama nada", [chamadas, r5.escritas], [[], []]);
}

/* ---------------------------------------------------------------- o roteiro de conferência (T-64) */

t("o roteiro está no fim da migração", typeof ROTEIRO, "string");
if (ROTEIRO) {
  t("roteiro: a conta mais antiga já tem mais de 4 MB do VTT (a leitura do roteiro não pode depender da primeira página)",
    (await su(guarda, `select coalesce(sum(octet_length(c.valor)), 0)::bigint > 4000000 as cheia from public.chaves c
      where c.user_id = (select u.id from auth.users u order by u.created_at limit 1) and c.chave ~ '^afty_(vtt|cena)_v1:'`))[0].cheia,
    true);
  const saida = await guarda.exec(ROTEIRO);
  const linhas = saida.at(-1).rows;
  t("roteiro: todas as conferências saem ok", linhas.filter((l) => l.ok !== true).map((l) => l.o_que), []);
  t("roteiro: 18 conferências", linhas.length, 18);
  t("roteiro: não deixa nada gravado", (await su(guarda,
    "select count(*)::int as n from public.chaves where chave like '%conferencia%'"))[0].n, 0);
}

/* ---------------------------------------------------------------- fim */

await controle.close();
await guarda.close();
rmSync(pastaTemp, { recursive: true, force: true });
console.warn = warnOriginal;
if (process.env.PROVA_AVISOS) console.log(avisosDoConsole.join("\n"));
if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log(`  ${b}`);
  console.log(`${ok} verificações passaram, ${bad.length} falharam`);
  process.exit(1);
}
console.log(`Guarda das chaves do VTT: TODOS OS ${ok} ASSERTS PASSARAM`);

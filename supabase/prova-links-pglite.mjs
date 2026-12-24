/* Prova LOCAL das Fichas por Link (etapa 1, 2026-12-02) num Postgres de verdade
   (PGlite), sem tocar no projeto do Supabase. Guia: docs/fichas-por-link.md.

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do
   repositório e passe o caminho do `dist` dele:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-links-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   O que ela faz: imita o que o Supabase tem antes do SQL (os papéis anon,
   authenticated e service_role, auth.uid() e auth.jwt() pelo request.jwt.claims,
   auth.users, e o PIOR caso de grant: esquema, tabela, sequência e função nova
   expostos sozinhos ao anon e ao authenticated), roda o supabase/esquema.sql, roda
   a migração DUAS vezes (e uma terceira com links gravados), sempre com a de Vida e
   Energia por cima, e prova:
   - os casos de asserts/link-projecao-casos.json no SQL, contra o esperado e contra
     o espelho de src/nuvem/link-projecao.js;
   - o que anon, conta logada, conta anônima, outra conta e o dono conseguem;
   - criar, trocar, revogar, editar, apagar e a cascata;
   - a estrutura: search_path vazio em toda função nova, grants exatos, nada novo
     legível pela Data API, a lista CAMPOS_SAEM igual à do JavaScript.
   O que o PGlite não cobre (o dono das funções no projeto, a RLS forçada, o cache
   do PostgREST, duas conexões ao mesmo tempo) fica nas conferências de estrutura
   que o autor roda como postgres depois de colar. */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-links-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const P = await import(new URL("../src/nuvem/link-projecao.js", import.meta.url).href);
const C = await import(new URL("../src/nuvem/link-contrato.js", import.meta.url).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const ESQUEMA = ler("./esquema.sql");
const arquivos = readdirSync(new URL("./migrations/", import.meta.url)).filter((f) => /^\d{14}_fichas_por_link\.sql$/.test(f));
if (arquivos.length !== 1) {
  console.error(`Esperava UMA migração <AAAAMMDDHHMMSS>_fichas_por_link.sql, achei ${arquivos.length}.`);
  process.exit(1);
}
const MIGRACAO = ler(`./migrations/${arquivos[0]}`);
/* A leitura com Vida e Energia (2026-12-23), que roda sempre depois da primeira. */
const VIDA = ler("./migrations/20261223170000_ficha_por_link_vida_energia.sql");
const casos = JSON.parse(ler("../asserts/link-projecao-casos.json"));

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
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const db = new PGlite();

/* ---------------------------------------------------------------- o Supabase de mentira */

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  alter default privileges grant usage on schemas to anon, authenticated;
  alter default privileges grant all on tables to anon, authenticated;
  alter default privileges grant all on sequences to anon, authenticated;
  alter default privileges grant execute on functions to anon, authenticated;
`);

const su = async (sql, params = []) => (await db.query(sql, params)).rows;

/* conta: null = anon (sem JWT), "" = authenticated sem sub, uuid = a conta. */
async function como(conta, sql, params = [], { anonima = false } = {}) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${conta === null ? "anon" : "authenticated"}`);
      const claims = conta === null ? ""
        : J(conta ? { sub: conta, role: "authenticated", is_anonymous: anonima } : { role: "authenticated" });
      await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) {
    return { erro: e.message, codigo: e.code ?? null };
  }
}
const rpc = (conta, nome, args, op) =>
  como(conta, `select public.${nome}(${args.map((_, i) => `$${i + 1}`).join(", ")}) as r`, args, op);
/* O valor devolvido, ou { erro } com a mensagem. */
const valor = (r) => (r.erro ? { erro: r.erro } : r.rows[0].r);
const negado = (r) => r.codigo === "42501";

const objetos = async () => (await su(`
  select n.nspname::text || '.' || c.relname::text || ':' || c.relkind::text as o from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'link_interno') and c.relkind in ('r', 'v', 'm', 'p', 'f', 'S')`)).map((r) => r.o).sort();
const funcoes = async () => (await su(`
  select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as f
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'link_interno')`)).map((r) => r.f).sort();

/* ---------------------------------------------------------------- esquema e migração */

await db.exec(ESQUEMA);
const objetosAntes = await objetos();
const funcoesAntes = await funcoes();
/* Os avisos que o autor vê ao colar. Só os de "já existe" ou "não existe, pulando". */
const avisos = [[], []];
await db.exec(MIGRACAO, { onNotice: (n) => avisos[0].push(n.message) });
ok++;
await db.exec(MIGRACAO, { onNotice: (n) => avisos[1].push(n.message) });
ok++;
await db.exec(VIDA);
ok++;
t("primeira execução: só o aviso do drop constraint if exists",
  avisos[0], ['constraint "links_chave" of relation "links" does not exist, skipping']);
t("segunda execução: só avisos de já existe", avisos[1].every((m) => / already exists, skipping$/.test(m)), true);
if (process.env.PROVA_AVISOS) console.log(JSON.stringify(avisos, null, 1));
const objetosNovos = (await objetos()).filter((o) => !objetosAntes.includes(o));
const funcoesNovas = (await funcoes()).filter((f) => !funcoesAntes.includes(f));
t("a única relação nova é link_interno.links", objetosNovos, ["link_interno.links:r"]);
t("nenhuma relação nova em public (nada novo na Data API)", objetosNovos.filter((o) => o.startsWith("public.")), []);
const RPCS = [
  "public.criar_link_ficha(p_chave text, p_id text)",
  "public.ler_ficha_por_link(p_token text)",
  "public.link_da_ficha(p_chave text, p_id text)",
  "public.revogar_link_ficha(p_chave text, p_id text)",
  "public.trocar_link_ficha(p_chave text, p_id text)",
];
t("as funções novas de public são as cinco do contrato", funcoesNovas.filter((f) => f.startsWith("public.")), RPCS);
t("os nomes batem com RPC de link-contrato.js",
  RPCS.map((f) => f.slice(7, f.indexOf("("))).sort(), Object.values(C.RPC).sort());
t("as internas ficam em link_interno", funcoesNovas.every((f) => f.startsWith("public.") || f.startsWith("link_interno.")), true);

/* ---------------------------------------------------------------- estrutura */

const procs = await su(`
  select n.nspname || '.' || p.proname as nome, p.proconfig, p.prosecdef, p.provolatile
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'link_interno' or (n.nspname = 'public' and p.proname = any($1))`, [Object.values(C.RPC)]);
t("18 funções das duas migrações (13 internas e as cinco)", procs.length, 18);
for (const p of procs) {
  t(`search_path vazio: ${p.nome}`, p.proconfig, ['search_path=""']);
  const publica = p.nome.startsWith("public.");
  t(`security definer só nas cinco: ${p.nome}`, p.prosecdef, publica);
}
const vol = Object.fromEntries(procs.map((p) => [p.nome, p.provolatile]));
t("ler_ficha_por_link é stable", vol["public.ler_ficha_por_link"], "s");
t("link_da_ficha é stable", vol["public.link_da_ficha"], "s");
t("a projeção é imutável", vol["link_interno.projetar"], "i");
t("criar, trocar e revogar são volatile",
  [vol["public.criar_link_ficha"], vol["public.trocar_link_ficha"], vol["public.revogar_link_ficha"]], ["v", "v", "v"]);

const PAPEIS = ["public", "anon", "authenticated"];
const exec = async (papel, f) => (await su("select has_function_privilege($1, $2, 'execute') as x", [papel, f]))[0].x;
for (const papel of PAPEIS) {
  t(`${papel} executa ler_ficha_por_link`, await exec(papel, "public.ler_ficha_por_link(text)"), papel !== "public");
  for (const f of ["link_da_ficha", "criar_link_ficha", "trocar_link_ficha", "revogar_link_ficha"]) {
    t(`${papel} executa ${f}`, await exec(papel, `public.${f}(text, text)`), papel === "authenticated");
  }
  const internas = await su(`select p.oid::regprocedure::text as f from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'link_interno'`);
  const expostas = [];
  for (const { f } of internas) if (await exec(papel, f)) expostas.push(f);
  t(`${papel} não executa nenhuma interna`, expostas, []);
  t(`${papel} sem usage em link_interno`,
    (await su("select has_schema_privilege($1, 'link_interno', 'usage') as x", [papel]))[0].x, false);
  t(`${papel} sem create em link_interno`,
    (await su("select has_schema_privilege($1, 'link_interno', 'create') as x", [papel]))[0].x, false);
  t(`${papel} sem privilégio em link_interno.links`,
    (await su("select has_table_privilege($1, 'link_interno.links', 'select, insert, update, delete, truncate, references, trigger') as x", [papel]))[0].x, false);
}
const rls = (await su("select relrowsecurity, relforcerowsecurity from pg_class where oid = 'link_interno.links'::regclass"))[0];
t("links com RLS ligada e sem política", [rls.relrowsecurity, (await su("select count(*)::int as n from pg_policies where schemaname = 'link_interno'"))[0].n], [true, 0]);
t("links sem RLS forçada (o dono das RPCs lê)", rls.relforcerowsecurity, false);
t("public.fichas sem RLS forçada (a leitura enxerga a linha)",
  (await su("select relforcerowsecurity as f from pg_class where oid = 'public.fichas'::regclass"))[0].f, false);

/* A lista CAMPOS_SAEM: escrita uma vez no arquivo, igual à do JavaScript. */
const literais = [...MIGRACAO.matchAll(/array\[([^\]]*)\]::text\[\]/g)];
t("um só array literal no arquivo", literais.length, 1);
t("nenhum outro array[ no arquivo", (MIGRACAO.match(/array\[/gi) ?? []).length, 1);
t("CAMPOS_SAEM do arquivo = do JavaScript",
  literais[0]?.[1].split(",").map((s) => s.trim().replace(/^'|'$/g, "")), [...P.CAMPOS_SAEM]);
t("campos_saem() = CAMPOS_SAEM", (await su("select link_interno.campos_saem() as c"))[0].c, [...P.CAMPOS_SAEM]);
for (const chave of [...C.CHAVES_ACEITAS, "fm_creatures_v1", "fm_creatures_outro_v1"]) {
  t(`padrão do inventário: ${chave}`, (await su("select link_interno.padrao_do_inventario($1) as p", [chave]))[0].p,
    P.PADRAO_DO_INVENTARIO[chave] ?? null);
}
t("a hora corta os microssegundos (SQL)",
  (await su("select link_interno.hora('2026-12-01T23:59:59.999999+00') as h"))[0].h, "2026-12-01T23:59:59.999Z");
t("a hora corta os microssegundos (JS)", P.horaDoContrato("2026-12-01T23:59:59.999999+00:00"), "2026-12-01T23:59:59.999Z");
t("a hora vai para UTC", (await su("select link_interno.hora('2026-12-01T21:30:00.5-03:00') as h"))[0].h, "2026-12-02T00:30:00.500Z");

const tokens = (await su("select link_interno.token_novo() as t from generate_series(1, 300)")).map((r) => r.t);
t("300 tokens novos no formato", tokens.every((x) => C.tokenValido(x) && x.length === C.TAMANHO_TOKEN), true);
t("300 tokens novos distintos", new Set(tokens).size, 300);

/* ---------------------------------------------------------------- as contas */

const DONO = casos.dono;
const OUTRO = "00000000-0000-4000-8000-0000000000d2";
const ANONIMA = "00000000-0000-4000-8000-00000000000a";
await su("insert into auth.users (id, email) values ($1, 'dono@exemplo.test'), ($2, 'outro@exemplo.test'), ($3, null)",
  [DONO, OUTRO, ANONIMA]);

const limpar = async () => {
  await su("delete from link_interno.links");
  await su("delete from public.fichas");
};
const inserirFicha = (conta, l) => su(`insert into public.fichas (user_id, chave, id, dados, apagado, atualizado_em)
  values ($1, $2, $3, $4::jsonb, $5, $6::timestamptz)`,
[conta, l.chave, l.id, l.dados === null ? null : J(l.dados), l.apagado, l.atualizado_em]);
const inserirLink = async (token, conta, chave, id) => {
  try {
    await su("insert into link_interno.links (token, user_id, chave, ficha_id) values ($1, $2, $3, $4)", [token, conta, chave, id]);
    return null;
  } catch (e) {
    return e.code ?? e.message;
  }
};

/* ---------------------------------------------------------------- os casos */

t("os casos falam a versão do contrato", casos.versaoContrato, C.VERSAO_CONTRATO);
t("há casos", casos.casos.length >= 20, true);
/* O gatilho fichas_carimbo reescreveria a hora do caso. */
await su("alter table public.fichas disable trigger fichas_carimbo");
for (const c of casos.casos) {
  await limpar();
  const l = c.linha;
  const chave = l?.chave ?? "fm_creatures_player_v1";
  const id = l?.id ?? "f-ausente";
  if (l) {
    await inserirFicha(DONO, l);
    t(`${c.nome}: elegível`, (await su("select link_interno.elegivel($1, $2::jsonb) as e",
      [l.chave, l.dados === null ? null : J(l.dados)]))[0].e, c.elegivel.ok);
  }
  if (c.link.estado !== "ausente") {
    /* Link para ficha que não existe (FK) ou de inventário fora da lista (check) nem
       chega a ser guardado. Qualquer outra recusa é falha. */
    const esperada = !l ? "23503" : !C.CHAVES_ACEITAS.includes(chave) ? "23514" : null;
    const recusa = await inserirLink(c.link.token, DONO, chave, id);
    t(`${c.nome}: o banco ${esperada ? `recusa o link (${esperada})` : "guarda o link"}`, recusa, esperada);
    if (esperada) t(`${c.nome}: sem link guardado, o esperado é null`, c.esperado, null);
    if (!recusa && c.link.estado === "revogado") {
      t(`${c.nome}: o dono revoga`, valor(await rpc(DONO, "revogar_link_ficha", [chave, id])), true);
    }
  }
  const lida = valor(await rpc(null, "ler_ficha_por_link", [c.pedido]));
  t(`${c.nome}: leitura sem conta`, lida, c.esperado);
  t(`${c.nome}: leitura de outra conta`, valor(await rpc(OUTRO, "ler_ficha_por_link", [c.pedido])), c.esperado);
  t(`${c.nome}: o SQL bate com o espelho JS`, lida,
    P.respostaDeLeitura({ pedido: c.pedido, link: c.link, linha: l ? JSON.parse(J(l)) : null }));

  const criado = await rpc(DONO, "criar_link_ficha", [chave, id]);
  if (c.aoCriar) {
    t(`${c.nome}: criar recusa`, criado.erro ?? null, c.aoCriar);
    t(`${c.nome}: a recusa é P0001`, criado.codigo, "P0001");
  } else {
    const token = criado.rows?.[0]?.r?.token;
    t(`${c.nome}: criar devolve um token`, C.tokenValido(token), true);
    if (c.link.estado === "ativo") t(`${c.nome}: criar devolve o link que já havia`, token, c.link.token);
    else t(`${c.nome}: criar faz um token novo`, !!token && token !== c.link.token, true);
    if (c.link.estado === "revogado") {
      t(`${c.nome}: o revogado segue null depois de criar`, valor(await rpc(null, "ler_ficha_por_link", [c.link.token])), null);
    }
  }
}
await su("alter table public.fichas enable trigger fichas_carimbo");

/* ---------------------------------------------------------------- quem chega onde */

await limpar();
const gravar = (conta, chave, id, dados) =>
  como(conta, "insert into public.fichas (chave, id, dados) values ($1, $2, $3::jsonb)", [chave, id, J(dados)]);
const FA = { chave: "fm_creatures_player_v1", id: "f-a" };
const dadosA = {
  id: "f-a", folderId: "pasta", createdAt: "2026-11-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z",
  editLog: ["x"], narratorNotes: "Nota", combatState: { hpCurrent: 1 }, pacotesRecebidos: [{ emissor: { nome: "Lia" } }],
  system: "afty", rulesVersion: "player", name: "Ana", core: { nd: 2 },
};
t("o dono grava a ficha pela RLS", (await gravar(DONO, FA.chave, FA.id, dadosA)).erro ?? null, null);
t("o outro grava a dele", (await gravar(OUTRO, "fm_creatures_player_v1", "f-o", { rulesVersion: "player", name: "Otto" })).erro ?? null, null);

const QUALQUER = "Qualquer-Token-Bem-Formado".padEnd(C.TAMANHO_TOKEN, "0");
t("o token de exemplo é bem formado", C.tokenValido(QUALQUER), true);
t("anon não lê public.fichas", negado(await como(null, "select id from public.fichas")), true);
t("anon não lê link_interno.links", negado(await como(null, "select token from link_interno.links")), true);
t("anon não grava em link_interno.links",
  negado(await como(null, "insert into link_interno.links (token, user_id, chave, ficha_id) values ($1, $2, 'fm_creatures_player_v1', 'f-a')", [QUALQUER, DONO])), true);
t("anon não chama interna", negado(await como(null, "select link_interno.token_novo()")), true);
t("conta logada não lê link_interno.links", negado(await como(DONO, "select token from link_interno.links")), true);
t("conta logada não chama interna", negado(await como(DONO, "select link_interno.projetar('fm_creatures_player_v1', '{}')")), true);
for (const f of ["link_da_ficha", "criar_link_ficha", "trocar_link_ficha", "revogar_link_ficha"]) {
  t(`anon não executa ${f}`, negado(await rpc(null, f, [FA.chave, FA.id])), true);
}
t("anon executa a leitura", valor(await rpc(null, "ler_ficha_por_link", [QUALQUER])), null);

for (const f of ["link_da_ficha", "criar_link_ficha", "trocar_link_ficha", "revogar_link_ficha"]) {
  t(`conta anônima recusada em ${f}`, valor(await rpc(ANONIMA, f, [FA.chave, FA.id], { anonima: true })), { erro: C.ERROS.CONTA_ANONIMA });
  t(`JWT sem conta recusado em ${f}`, valor(await rpc("", f, [FA.chave, FA.id])), { erro: C.ERROS.CONTA_ANONIMA });
}
t("o dono com is_anonymous verdadeiro também é recusado",
  valor(await rpc(DONO, "criar_link_ficha", [FA.chave, FA.id], { anonima: true })), { erro: C.ERROS.CONTA_ANONIMA });

/* ---------------------------------------------------------------- criar, trocar, revogar */

const CHAVES_RESPOSTA = ["atualizadoEm", "criadoEm", "token"];
t("sem link, link_da_ficha devolve null", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), null);
const c1 = valor(await rpc(DONO, "criar_link_ficha", [FA.chave, FA.id]));
t("criar devolve só token, criadoEm e atualizadoEm", Object.keys(c1 ?? {}).sort(), CHAVES_RESPOSTA);
t("o token nasce no formato", C.tokenValido(c1.token), true);
const horaA = (await su("select link_interno.hora(atualizado_em) as h from public.fichas where id = 'f-a'"))[0].h;
t("atualizadoEm do dono é a hora da linha", c1.atualizadoEm, horaA);
t("as horas do dono no formato do contrato", [c1.criadoEm, c1.atualizadoEm].every((h) => P.horaDoContrato(h) === h), true);
const c1b = valor(await rpc(DONO, "criar_link_ficha", [FA.chave, FA.id]));
t("criar duas vezes devolve o mesmo link", c1b, c1);
t("link_da_ficha devolve o mesmo", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), c1);
t("um só link guardado", (await su("select count(*)::int as n from link_interno.links"))[0].n, 1);

const lida1 = valor(await rpc(null, "ler_ficha_por_link", [c1.token]));
t("a resposta tem só versao, atualizadoEm e ficha", Object.keys(lida1 ?? {}).sort(), ["atualizadoEm", "ficha", "versao"]);
t("a resposta é a projeção", lida1, { versao: 1, atualizadoEm: horaA, ficha: P.projetarFicha(FA.chave, dadosA) });
t("a ficha sai sem nenhum CAMPOS_SAEM", P.CAMPOS_SAEM.filter((k) => Object.hasOwn(lida1.ficha, k)), []);
const textoLido = J(lida1);
t("a resposta não leva o user_id", textoLido.includes(DONO), false);
t("a resposta não leva o token", textoLido.includes(c1.token), false);
t("a resposta não leva a chave", textoLido.includes(FA.chave), false);
t("a resposta não leva o id da linha", textoLido.includes('"f-a"'), false);
t("nenhuma chave user_id, chave, id ou token na resposta nem na ficha",
  ["user_id", "chave", "id", "token"].filter((k) => Object.hasOwn(lida1, k) || Object.hasOwn(lida1.ficha, k)), []);

/* Outra conta: não cria, não troca, não lê o link e não revoga a ficha alheia. */
t("outra conta não lê o link da ficha alheia", valor(await rpc(OUTRO, "link_da_ficha", [FA.chave, FA.id])), { erro: C.ERROS.FICHA_AUSENTE });
t("outra conta não cria", valor(await rpc(OUTRO, "criar_link_ficha", [FA.chave, FA.id])), { erro: C.ERROS.FICHA_AUSENTE });
t("outra conta não troca", valor(await rpc(OUTRO, "trocar_link_ficha", [FA.chave, FA.id])), { erro: C.ERROS.FICHA_AUSENTE });
t("ficha alheia e ficha inexistente dão o mesmo erro",
  valor(await rpc(OUTRO, "criar_link_ficha", [FA.chave, "nao-existe"])), { erro: C.ERROS.FICHA_AUSENTE });
t("outra conta revogando a ficha alheia recebe false (E0-4)", valor(await rpc(OUTRO, "revogar_link_ficha", [FA.chave, FA.id])), false);
t("depois disso o link do dono segue abrindo", valor(await rpc(null, "ler_ficha_por_link", [c1.token])), lida1);
t("e o dono segue vendo o mesmo link", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), c1);
t("outra conta não lê a ficha alheia em public.fichas", (await como(OUTRO, "select id from public.fichas where user_id = $1", [DONO])).rows, []);

/* A ficha gêmea: a outra conta tem ficha com a MESMA chave e o MESMO id. Cada
   conta vê e mexe só no próprio link, e cada token abre a ficha certa. */
t("a outra conta grava a gêmea", (await gravar(OUTRO, FA.chave, FA.id, { rulesVersion: "player", name: "Gêmea" })).erro ?? null, null);
t("sem link, a gêmea dá null para a outra conta", valor(await rpc(OUTRO, "link_da_ficha", [FA.chave, FA.id])), null);
const g1 = valor(await rpc(OUTRO, "criar_link_ficha", [FA.chave, FA.id]));
t("a gêmea ganha token próprio", C.tokenValido(g1?.token) && g1.token !== c1.token, true);
t("o dono segue vendo o dele", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), c1);
t("a outra conta vê o dela", valor(await rpc(OUTRO, "link_da_ficha", [FA.chave, FA.id])), g1);
t("o token da gêmea abre a gêmea", valor(await rpc(null, "ler_ficha_por_link", [g1.token]))?.ficha?.name, "Gêmea");
t("o token do dono abre a do dono", valor(await rpc(null, "ler_ficha_por_link", [c1.token]))?.ficha?.name, "Ana");
t("a outra conta revoga só o dela", valor(await rpc(OUTRO, "revogar_link_ficha", [FA.chave, FA.id])), true);
t("a gêmea revogada lê null", valor(await rpc(null, "ler_ficha_por_link", [g1.token])), null);
t("e o link do dono segue abrindo", valor(await rpc(null, "ler_ficha_por_link", [c1.token])), lida1);
const g2 = valor(await rpc(OUTRO, "trocar_link_ficha", [FA.chave, FA.id]));
t("trocar na gêmea não mexe no dono", [C.tokenValido(g2?.token), valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id]))], [true, c1]);

/* Trocar. */
await dormir(5);
const c2 = valor(await rpc(DONO, "trocar_link_ficha", [FA.chave, FA.id]));
t("trocar devolve token novo", C.tokenValido(c2.token) && c2.token !== c1.token, true);
t("trocar não muda atualizadoEm", c2.atualizadoEm, c1.atualizadoEm);
t("criadoEm do token novo é posterior", c2.criadoEm > c1.criadoEm, true);
t("o token trocado vira null", valor(await rpc(null, "ler_ficha_por_link", [c1.token])), null);
t("o novo abre", valor(await rpc(null, "ler_ficha_por_link", [c2.token])), lida1);
t("link_da_ficha devolve o novo", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), c2);
t("o trocado fica guardado revogado", (await su("select revogado_em is not null as r from link_interno.links where token = $1", [c1.token])).map((r) => r.r), [true]);

/* Revogar e criar de novo. */
t("revogar devolve true", valor(await rpc(DONO, "revogar_link_ficha", [FA.chave, FA.id])), true);
t("o revogado vira null", valor(await rpc(null, "ler_ficha_por_link", [c2.token])), null);
t("sem link ativo, link_da_ficha devolve null", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), null);
t("revogar de novo devolve false", valor(await rpc(DONO, "revogar_link_ficha", [FA.chave, FA.id])), false);
const c3 = valor(await rpc(DONO, "criar_link_ficha", [FA.chave, FA.id]));
t("criar depois de revogar faz token diferente", C.tokenValido(c3.token) && ![c1.token, c2.token].includes(c3.token), true);
t("os antigos seguem null", [valor(await rpc(null, "ler_ficha_por_link", [c1.token])), valor(await rpc(null, "ler_ficha_por_link", [c2.token]))], [null, null]);
t("o novo abre", valor(await rpc(null, "ler_ficha_por_link", [c3.token]))?.ficha?.name, "Ana");
t("trocar sem link ativo cria", await (async () => {
  await rpc(DONO, "revogar_link_ficha", [FA.chave, FA.id]);
  const c = valor(await rpc(DONO, "trocar_link_ficha", [FA.chave, FA.id]));
  return C.tokenValido(c?.token) && ![c1.token, c2.token, c3.token].includes(c.token);
})(), true);
const atual = valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id]));

/* Editar: a mesma URL mostra a ficha nova, com hora nova. */
await dormir(5);
t("o dono edita pela RLS", (await como(DONO, "update public.fichas set dados = jsonb_set(dados, '{name}', '\"Ana Editada\"') where id = 'f-a'")).erro ?? null, null);
const editada = valor(await rpc(null, "ler_ficha_por_link", [atual.token]));
t("a mesma URL mostra a edição", editada?.ficha?.name, "Ana Editada");
t("com atualizadoEm novo", editada?.atualizadoEm > lida1.atualizadoEm, true);
t("o dono vê a hora nova", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id]))?.atualizadoEm, editada?.atualizadoEm);

/* O nuvem-sync grava por upsert (insert on conflict do update), e marca o apagamento
   do mesmo jeito. Nada disso é DELETE: o link sobrevive ao envio de sempre. */
const upsert = (dados, apagado) => como(DONO, `insert into public.fichas (user_id, chave, id, dados, apagado, atualizado_em)
  values ($1, $2, $3, $4::jsonb, $5, now()) on conflict (user_id, chave, id)
  do update set dados = excluded.dados, apagado = excluded.apagado, atualizado_em = excluded.atualizado_em`,
[DONO, FA.chave, FA.id, dados === null ? null : J(dados), apagado]);
await dormir(5);
t("o upsert do nuvem-sync grava", (await upsert({ ...dadosA, name: "Ana Editada", core: { nd: 3 } }, false)).erro ?? null, null);
const porUpsert = valor(await rpc(null, "ler_ficha_por_link", [atual.token]));
t("o link sobrevive ao upsert e mostra o envio novo", [porUpsert?.ficha?.core?.nd, porUpsert?.atualizadoEm > editada?.atualizadoEm], [3, true]);
t("o mesmo token depois do upsert", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id]))?.token, atual.token);
t("a conta anônima lê como o visitante", valor(await rpc(ANONIMA, "ler_ficha_por_link", [atual.token], { anonima: true })), porUpsert);
t("o apagamento do nuvem-sync (upsert com dados null) lê null", await (async () => {
  await upsert(null, true);
  const r = valor(await rpc(null, "ler_ficha_por_link", [atual.token]));
  await upsert({ ...dadosA, name: "Ana Editada", core: { nd: 3 } }, false);
  return r;
})(), null);
t("e a ficha restaurada pelo upsert volta a abrir no mesmo token", valor(await rpc(null, "ler_ficha_por_link", [atual.token]))?.ficha?.name, "Ana Editada");

/* Deixar de ser elegível e voltar. */
await como(DONO, "update public.fichas set dados = jsonb_set(dados, '{rulesVersion}', '\"2.5.2\"') where id = 'f-a'");
t("a ficha que virou 2.5.2 lê null", valor(await rpc(null, "ler_ficha_por_link", [atual.token])), null);
t("e o dono recebe link_tipo_nao_suportado", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), { erro: C.ERROS.TIPO_NAO_SUPORTADO });
await como(DONO, "update public.fichas set dados = jsonb_set(dados, '{rulesVersion}', '\"player\"') where id = 'f-a'");
t("de volta a player, abre de novo", valor(await rpc(null, "ler_ficha_por_link", [atual.token]))?.ficha?.rulesVersion, "player");

/* Apagado e cascata. */
await como(DONO, "update public.fichas set apagado = true where id = 'f-a'");
t("ficha marcada apagado lê null", valor(await rpc(null, "ler_ficha_por_link", [atual.token])), null);
t("o dono recebe link_ficha_ausente", valor(await rpc(DONO, "link_da_ficha", [FA.chave, FA.id])), { erro: C.ERROS.FICHA_AUSENTE });
t("criar na apagada recusa", valor(await rpc(DONO, "criar_link_ficha", [FA.chave, FA.id])), { erro: C.ERROS.FICHA_AUSENTE });
t("o link da apagada continua guardado", (await su("select count(*)::int as n from link_interno.links where user_id = $1 and ficha_id = 'f-a' and revogado_em is null", [DONO]))[0].n, 1);
await como(DONO, "update public.fichas set apagado = false where id = 'f-a'");
t("a mesma ficha gravada viva de novo volta a abrir", valor(await rpc(null, "ler_ficha_por_link", [atual.token]))?.ficha?.name, "Ana Editada");
await como(DONO, "update public.fichas set apagado = true, dados = null where id = 'f-a'");
t("tombstone com dados null lê null", valor(await rpc(null, "ler_ficha_por_link", [atual.token])), null);
t("revogar vale na ficha apagada", valor(await rpc(DONO, "revogar_link_ficha", [FA.chave, FA.id])), true);
t("há links da f-a antes de apagar a linha", (await su("select count(*)::int as n from link_interno.links where user_id = $1 and ficha_id = 'f-a'", [DONO]))[0].n > 1, true);
t("o dono apaga a linha pela RLS", (await como(DONO, "delete from public.fichas where id = 'f-a'")).erro ?? null, null);
t("a cascata leva todos os links da ficha, revogados inclusive",
  (await su("select count(*)::int as n from link_interno.links where user_id = $1 and ficha_id = 'f-a'", [DONO]))[0].n, 0);
t("a cascata não leva o link da gêmea", (await su("select count(*)::int as n from link_interno.links where user_id = $1 and ficha_id = 'f-a' and revogado_em is null", [OUTRO]))[0].n, 1);

/* Dados que não são objeto: link_ficha_ausente antes da elegibilidade. */
for (const [nome, dados] of [["jsonb null", "null"], ["lista", "[]"], ["texto", '"x"'], ["número", "3"]]) {
  await su("insert into public.fichas (user_id, chave, id, dados) values ($1, 'fm_creatures_afty_v1', $2, $3::jsonb)", [DONO, `nao-obj-${nome}`, dados]);
  t(`dados ${nome}: criar recusa com link_ficha_ausente`, valor(await rpc(DONO, "criar_link_ficha", ["fm_creatures_afty_v1", `nao-obj-${nome}`])), { erro: C.ERROS.FICHA_AUSENTE });
}
await su("insert into public.fichas (user_id, chave, id, dados) values ($1, 'fm_creatures_afty_v1', 'nao-obj-nulo', null)", [DONO]);
t("dados SQL NULL: criar recusa com link_ficha_ausente", valor(await rpc(DONO, "criar_link_ficha", ["fm_creatures_afty_v1", "nao-obj-nulo"])), { erro: C.ERROS.FICHA_AUSENTE });
t("argumentos nulos: link_ficha_ausente", valor(await rpc(DONO, "criar_link_ficha", [null, null])), { erro: C.ERROS.FICHA_AUSENTE });

/* Sem rulesVersion em cada inventário: cria e sai com o resolvido. O mesmo id nos
   quatro inventários dá quatro links diferentes (a chave faz parte da ficha). */
const tokensSem = [];
for (const chave of C.CHAVES_ACEITAS) {
  await gravar(DONO, chave, "f-sem", { name: `Sem ${chave}`, core: { nd: 1 } });
  const c = valor(await rpc(DONO, "criar_link_ficha", [chave, "f-sem"]));
  t(`sem rulesVersion em ${chave}: cria`, C.tokenValido(c?.token), true);
  tokensSem.push(c?.token);
  const lida = valor(await rpc(null, "ler_ficha_por_link", [c?.token]));
  t(`sem rulesVersion em ${chave}: sai com ${P.PADRAO_DO_INVENTARIO[chave]}`, lida?.ficha?.rulesVersion, P.PADRAO_DO_INVENTARIO[chave]);
  t(`sem rulesVersion em ${chave}: é a ficha certa`, lida?.ficha?.name, `Sem ${chave}`);
}
t("quatro inventários, quatro tokens", new Set(tokensSem).size, 4);
await gravar(DONO, "fm_creatures_afty_v1", "f-252", { rulesVersion: "2.5.2", name: "Velha" });
for (const f of ["link_da_ficha", "criar_link_ficha", "trocar_link_ficha"]) {
  t(`"2.5.2" em fm_creatures_afty_v1: ${f} recusa`, valor(await rpc(DONO, f, ["fm_creatures_afty_v1", "f-252"])), { erro: C.ERROS.TIPO_NAO_SUPORTADO });
}
t('"2.5.2" em fm_creatures_afty_v1: revogar devolve false', valor(await rpc(DONO, "revogar_link_ficha", ["fm_creatures_afty_v1", "f-252"])), false);
await gravar(DONO, "fm_creatures_v1", "f-grim", { name: "Grimório" });
t("fm_creatures_v1: criar recusa", valor(await rpc(DONO, "criar_link_ficha", ["fm_creatures_v1", "f-grim"])), { erro: C.ERROS.TIPO_NAO_SUPORTADO });

/* Tokens que a regex barra antes de qualquer leitura. */
const valido = tokensSem[0];
for (const [nome, token] of [
  ["vazio", ""], ["nulo", null], ["44 caracteres", `${valido}x`], ["42 caracteres", valido.slice(1)],
  ["com quebra de linha no fim", `${valido.slice(0, 42)}\n`], ["válido seguido de quebra", `${valido}\n`],
  ["com espaço", ` ${valido.slice(1)}`], ["com %", `${valido.slice(0, 42)}%`], ["com aspas", `${valido.slice(0, 42)}'`],
  ["com outra caixa", valido.replace(/[A-Za-z]/, (m) => (m === m.toLowerCase() ? m.toUpperCase() : m.toLowerCase()))],
]) {
  t(`token ${nome} lê null`, valor(await rpc(null, "ler_ficha_por_link", [token])), null);
}
t("o válido abre", valor(await rpc(null, "ler_ficha_por_link", [valido])) !== null, true);

/* As restrições da tabela. */
await gravar(DONO, "fm_creatures_player_v1", "f-res", { rulesVersion: "player" });
t("token fora do formato é recusado pela tabela", await inserirLink("curto", DONO, "fm_creatures_player_v1", "f-res"), "23514");
t("fm_creatures_v1 é recusado pela tabela (check antes da FK)", await inserirLink(QUALQUER, DONO, "fm_creatures_v1", "f-grim"), "23514");
for (const chave of C.CHAVES_ACEITAS) {
  t(`${chave} passa no check (e cai na FK sem ficha)`, await inserirLink(QUALQUER, DONO, chave, "sem-ficha"), "23503");
}
t("o primeiro ativo entra", await inserirLink(QUALQUER, DONO, "fm_creatures_player_v1", "f-res"), null);
t("dois ativos na mesma ficha: unique", await inserirLink("Segundo-Token-Bem-Formado".padEnd(C.TAMANHO_TOKEN, "1"), DONO, "fm_creatures_player_v1", "f-res"), "23505");
t("revogado antes de criado é recusado",
  await (async () => { try { await su("update link_interno.links set revogado_em = criado_em - interval '1 second' where token = $1", [QUALQUER]); return null; } catch (e) { return e.code; } })(), "23514");

/* Rodar a migração de novo com links gravados. */
const antes3 = await su("select token, revogado_em from link_interno.links order by token");
await db.exec(MIGRACAO);
await db.exec(VIDA);
ok++;
t("rodar de novo não mexe nos links", await su("select token, revogado_em from link_interno.links order by token"), antes3);
t("rodar de novo mantém o formato do token aceito pelo check", await inserirLink("curto", DONO, "fm_creatures_player_v1", "f-res"), "23514");

/* ---------------------------------------------------------------- equivalência com o espelho */

/* Fichas sorteadas (semente fixa) em todos os inventários, com marcas, rulesVersion e
   campos que saem misturados: criar, elegibilidade e leitura têm de bater com o JS. */
let semente = 20261202;
const sortear = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
const um = (lista) => lista[Math.floor(sortear() * lista.length)];
const AUSENTE = Symbol("ausente");
const CHAVES_SORTEIO = [...C.CHAVES_ACEITAS, "fm_creatures_v1", "fm_creatures_outro_v1"];
const VERSOES_SORTEIO = [AUSENTE, null, "player", "afty", "2.5.2", "", "Player", 1, { v: "afty" }];
const MARCAS_SORTEIO = [AUSENTE, null, false, true, "true", "false", 0, 1];
const VALORES_SORTEIO = [1, "Ção", true, null, [1, "a"], { x: { y: [2] } }, ""];
await su("alter table public.fichas disable trigger fichas_carimbo");
await limpar();
let divergencias = 0;
for (let i = 0; i < 240; i++) {
  const chave = um(CHAVES_SORTEIO);
  const id = `z-${i}`;
  let dados;
  if (sortear() < 0.08) dados = um([null, [], "texto", 7]);
  else {
    dados = { name: `Sorteada ${i}` };
    const rv = um(VERSOES_SORTEIO); if (rv !== AUSENTE) dados.rulesVersion = rv;
    const it = um(MARCAS_SORTEIO); if (it !== AUSENTE) dados.isTemplate = it;
    const ib = um(MARCAS_SORTEIO); if (ib !== AUSENTE) dados.isBuiltIn = ib;
    for (const k of [...P.CAMPOS_SAEM, ...P.CAMPOS_VAO.slice(0, 20), "campoDesconhecido"]) {
      if (!["rulesVersion", "isTemplate", "isBuiltIn"].includes(k) && sortear() < 0.3) dados[k] = um(VALORES_SORTEIO);
    }
  }
  const linha = { chave, id, dados, apagado: sortear() < 0.1, atualizado_em: "2026-12-01T09:30:15.987654-03:00" };
  await inserirFicha(DONO, linha);
  const elegJs = P.fichaCompartilhavel(chave, dados);
  const eSql = (await su("select link_interno.elegivel($1, $2::jsonb) as e", [chave, dados === null ? null : J(dados)]))[0].e;
  const pSql = (await su("select link_interno.projetar($1, $2::jsonb) as p", [chave, dados === null ? null : J(dados)]))[0].p;
  const aoCriarJs = linha.apagado ? C.ERROS.FICHA_AUSENTE : elegJs.ok ? null : elegJs.motivo;
  const criado = await rpc(DONO, "criar_link_ficha", [chave, id]);
  const token = criado.rows?.[0]?.r?.token ?? null;
  const lida = token ? valor(await rpc(null, "ler_ficha_por_link", [token])) : null;
  const lidaJs = token ? P.respostaDeLeitura({ pedido: token, link: { estado: "ativo", token }, linha }) : null;
  const certo = eSql === elegJs.ok && igual(pSql, P.projetarFicha(chave, dados))
    && (criado.erro ?? null) === aoCriarJs && (aoCriarJs !== null || C.tokenValido(token)) && igual(lida, lidaJs);
  if (!certo) {
    divergencias++;
    if (divergencias <= 5) bad.push(`sorteio ${i}: ${J({ linha, eSql, elegJs, erro: criado.erro, aoCriarJs, lida, lidaJs })}`);
  }
}
t("240 fichas sorteadas batem com o espelho JS", divergencias, 0);
await su("alter table public.fichas enable trigger fichas_carimbo");

/* ---------------------------------------------------------------- fim */

await db.close();
if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log(`  ${b}`);
  console.log(`${ok} verificações passaram, ${bad.length} falharam`);
  process.exit(1);
}
console.log(`Fichas por Link: TODOS OS ${ok} ASSERTS PASSARAM`);

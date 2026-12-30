/* Apoio das provas do PGlite. No Supabase o login grava o perfil do Google ou do Discord em `auth.identities`, e é dali que
   `sala_interno.descricao` lê o nome e o avatar (2026-12-23). As provas inserem só em `auth.users`, e este gatilho copia o
   perfil do cadastro. A mudança posterior de `raw_user_meta_data`, que a própria conta pode fazer, não passa por ele. */
export const IDENTIDADES = `
  create table auth.identities (user_id uuid not null references auth.users (id) on delete cascade, provider text not null,
    identity_data jsonb not null default '{}', last_sign_in_at timestamptz, primary key (user_id, provider));
  create function auth.identidade_da_prova() returns trigger language plpgsql as $f$
  begin
    insert into auth.identities (user_id, provider, identity_data, last_sign_in_at) values (new.id, 'google', new.raw_user_meta_data, now());
    return new;
  end $f$;
  create trigger identidade_da_prova after insert on auth.users for each row execute function auth.identidade_da_prova();
`;

/* Um Supabase de mentira novo, para as provas de 2026-12-25 em diante. As antigas têm o seu escrito nelas. */
export const SUPABASE_FALSO = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
${IDENTIDADES}  create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema realtime;
  create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text not null, extension text not null, event text, payload jsonb, private boolean default true);
  alter table realtime.messages enable row level security;
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql security definer as
    $$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
  grant usage on schema realtime to anon, authenticated; grant select, insert on realtime.messages to authenticated; grant execute on function realtime.topic() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated; grant select, insert, update on storage.objects to authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

/** O salas.sql de antes de uma mudança: troca cada par `[novo, antigo]`, e para se um deles não estiver no arquivo uma vez só. */
export function semAMudanca(sql, pares) {
  let s = sql;
  for (const [novo, antigo] of pares) {
    if (s.split(novo).length !== 2) throw new Error(`trecho não achado uma vez no salas.sql: ${novo.slice(0, 90)}`);
    s = s.replace(novo, () => antigo);
  }
  return s;
}

/** Tudo o que importa do banco, em texto: funções, permissões, políticas e a publicação. Dois bancos iguais dão o mesmo. */
export async function retratoDoBanco(db) {
  const sql = (q) => db.query(q).then((r) => r.rows);
  const semComentario = (t) => String(t).replace(/--[^\n]*/g, "").replace(/\s+/g, " ");
  return {
    funcoes: (await sql(`select p.oid::regprocedure::text as f, pg_get_functiondef(p.oid) as d, coalesce(p.proacl::text, '') as a from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'sala_interno') order by 1`)).map((r) => [r.f, semComentario(r.d), r.a]),
    politicas: (await sql("select schemaname, tablename, policyname, cmd, roles::text, qual, with_check from pg_policies order by 1, 2, 3")).map((r) => Object.values(r)),
    tabelas: await sql(`select n.nspname || '.' || c.relname as t, coalesce(c.relacl::text, '') as a, c.relrowsecurity as r from pg_class c
      join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'sala_interno', 'realtime') and c.relkind = 'r' order by 1`),
    colunas: await sql("select table_schema || '.' || table_name || '.' || column_name as c, data_type as t from information_schema.columns where table_schema in ('public', 'sala_interno') order by 1"),
    publicacao: await sql("select tablename from pg_publication_tables where pubname = 'supabase_realtime' order by 1"),
  };
}

/** Quem chama, como o PostgREST: o papel, o JWT e, no tempo real, o tópico. */
export function chamadaDe(db) {
  return async function como(conta, sql, params = [], topico = null) {
    try {
      return { rows: await db.transaction(async (tx) => {
        await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
        await tx.query("select set_config('request.jwt.claims', $1, true)", [conta ? JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: false }) : ""]);
        if (topico) await tx.query("select set_config('realtime.topic', $1, true)", [topico]);
        return (await tx.query(sql, params)).rows;
      }) };
    } catch (e) { return { erro: e.message }; }
  };
}

/** Uma Sala do modelo 2 com Mestra, co-Mestre, Lia e Rui (térreo), Nina (porão), Zeca (outra cena), Eva (espectadora) e um de fora.
    As áreas entram direto na tabela, com a época de agora, como `gravar_vistas` as deixaria. */
export async function mesaDaProva(db) {
  const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
  const U = { M: uid("a1"), C: uid("c1"), L: uid("b1"), R: uid("b2"), N: uid("b3"), Z: uid("b4"), E: uid("e1"), X: uid("f1") };
  const como = chamadaDe(db);
  const certo = async (...a) => { const r = await como(...a); if (r.erro) throw new Error(`${r.erro} em ${a[1]}`); return r.rows; };
  const su = async (sql, params = []) => (await db.query(sql, params)).rows;
  for (const [k, id] of Object.entries(U)) await su("insert into auth.users (id, raw_user_meta_data) values ($1, jsonb_build_object('full_name', $2::text))", [id, k]);
  await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
  const [sala] = await certo(U.M, "select * from public.criar_sala('site','abcd','Mesa',2)");
  const S = sala.sala_id;
  await certo(U.M, "select public.gravar_encontro($1,$2::jsonb)", [S, JSON.stringify({ opId: "L1", esperado: { versao: 0 },
    documento: { status: "planejando", rodada: 1, ativoId: null, combatentes: [], regras: { modo: "livre", excecoes: {} } } })]);
  for (const c of [U.C, U.L, U.R, U.N, U.Z, U.E]) {
    const [r] = await certo(c, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, c === U.E ? "espectador" : "jogador"]);
    if (r.erro) throw new Error(r.erro);
  }
  await certo(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
  const cena = (id, pisos) => su("insert into public.sala_cenas (sala_id, cena_id, dados) values ($1,$2,$3::jsonb)", [S, id, JSON.stringify({ pisos: pisos.map((p) => ({ id: p })) })]);
  await cena("c1", ["terreo", "porao"]);
  await cena("c2", ["torre"]);
  const area = (conta, cenaId, piso, dentro = true) => su(`insert into public.sala_vista_area (sala_id, conta, cena_id, piso, area, epoca)
    values ($1,$2,$3,$4,$5::jsonb,(select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2))
    on conflict (sala_id, conta, cena_id, piso) do update set area = excluded.area, epoca = excluded.epoca`,
  [S, conta, cenaId, piso, dentro ? '{"poligono":[]}' : null]);
  await area(U.L, "c1", "terreo"); await area(U.R, "c1", "terreo"); await area(U.N, "c1", "porao"); await area(U.E, "c1", "terreo"); await area(U.Z, "c2", "torre");
  return { S, U, como, certo, su, area, codigo: sala.codigo };
}

/* Prova LOCAL do vínculo automático com a APOIA.se (2026-12-24), num Postgres de verdade (PGlite), sem tocar no projeto do
   Supabase. Molde: supabase/prova-apoiadores-pglite.mjs.

     node supabase/prova-apoio-automatico-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   Roda duas vezes: com o salas.sql sozinho, e com as duas migrações por cima do salas.sql (o caminho de produção). */

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { IDENTIDADES } from "./prova-apoio.mjs";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-apoio-automatico-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (nome) => readFileSync(new URL(nome, import.meta.url), "utf8");
const SQL = ler("./salas.sql");
const SQL_MIDIA = ler("./sala-midia.sql");
// SALAS_BASE: um salas.sql de ANTES do apoio, para provar o caminho de produção (git show bc99746:supabase/salas.sql).
const SQL_BASE = process.env.SALAS_BASE ? readFileSync(process.env.SALAS_BASE, "utf8") : SQL;
const MIGRACOES = [ler("./migrations/20261224120000_apoio_armazenamento.sql"), ler("./migrations/20261224130000_apoio_automatico.sql")];

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);

async function prova(rotulo, comMigracoes) {
  const t = (nome, real, esp) => {
    if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
    else bad.push(`[${rotulo}] ${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
  };
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
${IDENTIDADES}    create function auth.jwt() returns jsonb language sql stable as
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
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  `);
  await db.exec(comMigracoes ? SQL_BASE : SQL);
  await db.exec(SQL_MIDIA);
  if (comMigracoes) {
    for (const m of MIGRACOES) await db.exec(m);
    for (const m of MIGRACOES) await db.exec(m);
  } else await db.exec(SQL);
  ok++;

  const su = async (sql, params = []) => (await db.query(sql, params)).rows;
  async function como(papel, conta, sql, params = []) {
    try {
      const rows = await db.transaction(async (tx) => {
        await tx.exec(`set local role ${papel}`);
        const claims = conta ? JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: false }) : "";
        await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
        return (await tx.query(sql, params)).rows;
      });
      return { rows };
    } catch (e) {
      return { erro: e.message };
    }
  }
  const servidor = async (sql, params) => {
    const x = await como("service_role", null, sql, params);
    if (x.erro) throw new Error(`${x.erro} em ${sql}`);
    return x.rows;
  };
  const reservar = async (conta, botao = true) => (await servidor("select public.apoio_reservar_consulta($1,$2) as r", [conta, botao]))[0].r;
  const registrar = async (conta, email, valor, mes = MES) =>
    (await servidor("select public.apoio_registrar($1,$2,$3,$4) as r", [conta, email, mes, valor]))[0].r;
  const fila = async () => (await servidor("select * from public.apoio_para_renovar(100) as c")).map((x) => x.c);
  const meu = async (conta) => (await como("authenticated", conta, "select public.meu_armazenamento() as r")).rows[0].r;
  const esperar = (conta) => su("update sala_interno.apoio_vinculos set consultado_em = now() - interval '21 hours', dia = null where conta = $1", [conta]);
  const vigente = async (conta, hoje) => (await su("select faixa, valido_ate::text as ate from sala_interno.apoio_vigente($1,$2)", [conta, hoje]))[0] ?? null;

  const MES = (await su("select sala_interno.apoio_mes()::text as m"))[0].m;
  const [anterior, doisAtras, fimDoProximo] = await su(`select (sala_interno.apoio_mes() - interval '1 month')::date::text as a,
    (sala_interno.apoio_mes() - interval '2 months')::date::text as b,
    case when sala_interno.apoio_mes() = date '2026-12-01' then '2027-01-31'
      else (sala_interno.apoio_mes() + interval '1 month' - interval '1 day')::date::text end as c`)
    .then((r) => [r[0].a, r[0].b, r[0].c]);

  let numero = 0;
  async function nova(nome, { identidade = `${nome}@exemplo.com`, verificado = true, provedor = "google" } = {}) {
    const id = `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`;
    await su("insert into auth.users (id, raw_user_meta_data, email) values ($1, $2, $3)",
      [id, { full_name: nome, email: identidade.toUpperCase(), email_verified: verificado }, `${nome}@exemplo.com`]);
    if (provedor !== "google") await su("update auth.identities set provider = $2 where user_id = $1", [id, provedor]);
    return id;
  }

  /* ---------------------------------------------------------------- quem pode chamar */
  const A = await nova("ana");
  for (const [nome, sql, p] of [
    ["reservar", "select public.apoio_reservar_consulta($1, true)", [A]],
    ["registrar", "select public.apoio_registrar($1, 'ana@exemplo.com', current_date, 100)", [A]],
    ["a fila", "select * from public.apoio_para_renovar(10)", []],
  ]) {
    t(`conta logada não consegue ${nome}`, /permission denied/.test((await como("authenticated", A, sql, p)).erro ?? ""), true);
    t(`sem conta não consegue ${nome}`, /permission denied/.test((await como("anon", null, sql, p)).erro ?? ""), true);
  }
  for (const tabela of ["apoio_vinculos", "apoio_pagamentos", "apoio_consultas"]) {
    t(`conta logada não lê ${tabela}`, /permission denied/.test((await como("authenticated", A, `select * from sala_interno.${tabela}`)).erro ?? ""), true);
  }

  /* ---------------------------------------------------------------- e-mail */
  t("e-mail confirmado, em minúsculas", await reservar(A), { emails: ["ana@exemplo.com"], mes: MES });
  const semVer = await nova("semver", { verificado: false });
  t("e-mail não confirmado", await reservar(semVer), { motivo: "sem_email" });
  const porSenha = await nova("porsenha", { provedor: "email" });
  t("identidade de e-mail e senha não vale", await reservar(porSenha), { motivo: "sem_email" });
  const disc = await nova("disc", { provedor: "discord" });
  t("Discord vale", (await reservar(disc)).emails, ["disc@exemplo.com"]);
  t("o servidor não registra e-mail de outra pessoa", await registrar(A, "disc@exemplo.com", 20), "sem_email");

  /* ---------------------------------------------------------------- pagamento */
  t("registrar sem ter ativado", await registrar(semVer, "semver@exemplo.com", 20), "bloqueado");
  t("abaixo da menor faixa", await registrar(A, "ana@exemplo.com", 4), "abaixo");
  t("R$ 7 é a faixa de 5", await registrar(A, "ana@exemplo.com", 7), "ativo");
  t("o que a conta vê", await meu(A), { faixa: 5, validoAte: fimDoProximo, usadoBytes: 0, contaBytes: 524288000 });
  t("aumentou o apoio no mesmo mês", [await registrar(A, " ANA@Exemplo.com ", 20), (await meu(A)).faixa], ["ativo", 20]);
  t("valor menor no mesmo mês não rebaixa", [await registrar(A, "ana@exemplo.com", 5), (await meu(A)).faixa], ["ativo", 20]);
  t("resposta de um mês que virou não vale", await registrar(A, "ana@exemplo.com", 20, anterior), "mes_virou");
  const gemea = await nova("gemea", { identidade: "ana@exemplo.com", provedor: "discord" });
  await reservar(gemea);
  t("o mesmo e-mail não libera duas contas", await registrar(gemea, "ana@exemplo.com", 20), "outra_conta");
  t("e a segunda conta fica sem faixa", (await meu(gemea)).faixa, null);

  /* Um e-mail, uma conta enquanto o pagamento vale. O mês é trocado aqui para a prova não depender do dia em que roda. */
  const um1 = await nova("rev1", { identidade: "rev@exemplo.com" });
  const um2 = await nova("rev2", { identidade: "rev@exemplo.com", provedor: "discord" });
  await reservar(um1);
  await reservar(um2);
  await registrar(um1, "rev@exemplo.com", 20);
  const [{ def: mesDeVerdade }] = await su("select pg_get_functiondef('sala_interno.apoio_mes()'::regprocedure) as def");
  const noMes = async (mes, pagoPelaPrimeira) => {
    await su(`create or replace function sala_interno.apoio_mes() returns date language sql stable as 'select date ''${mes}'''`);
    await su("delete from sala_interno.apoio_pagamentos where conta = $1", [um2]);
    await su("update sala_interno.apoio_pagamentos set mes = $2 where conta = $1", [um1, pagoPelaPrimeira]);
    return registrar(um2, "rev@exemplo.com", 20, mes);
  };
  t("o dezembro da estreia ainda vale em janeiro: não vale em outra conta", await noMes("2027-01-01", "2026-12-01"), "outra_conta");
  t("vencido o mês, a outra conta pode no mês seguinte", await noMes("2027-02-01", "2027-01-01"), "ativo");
  t("o mesmo mês não vale em duas", await noMes("2027-03-01", "2027-03-01"), "outra_conta");
  await su(mesDeVerdade);
  await su("delete from sala_interno.apoio_pagamentos where conta = $1", [um2]);
  await su("update sala_interno.apoio_pagamentos set mes = $2 where conta = $1", [um1, doisAtras]);
  t("de volta ao mês de hoje, vencido o da primeira a segunda pode", await registrar(um2, "rev@exemplo.com", 20), "ativo");
  t("o dia de hoje da faixa é o de Brasília", /America\/Sao_Paulo/.test((await su(
    "select pg_get_function_arguments('sala_interno.apoio_vigente(uuid,date)'::regprocedure) as a"))[0].a), true);
  await su("update sala_interno.apoio_vinculos set bloqueado = true where conta = $1", [um2]);
  await su("delete from sala_interno.apoio_pagamentos where conta = $1", [um1]);
  await su("update sala_interno.apoio_pagamentos set mes = $2 where conta = $1", [um2, doisAtras]);
  t("e-mail de conta bloqueada não vale em outra, nem meses depois", await registrar(um1, "rev@exemplo.com", 20), "outra_conta");

  /* ---------------------------------------------------------------- a folga e a virada do mês */
  const B = await nova("bia");
  await su("insert into sala_interno.apoio_pagamentos (conta, mes, faixa, valor, email_hash) values ($1,'2026-11-01',20,20,'h1'), ($1,'2026-12-01',5,5,'h1')", [B]);
  t("novembro vale até o último dia dele", await vigente(B, "2026-11-30"), { faixa: 20, ate: "2026-11-30" });
  t("no dia 1 só conta o mês novo, e dezembro vai até 31/01", await vigente(B, "2026-12-01"), { faixa: 5, ate: "2027-01-31" });
  t("o último dia da estreia ainda vale", await vigente(B, "2027-01-31"), { faixa: 5, ate: "2027-01-31" });
  await su("insert into sala_interno.apoio_pagamentos (conta, mes, faixa, valor, email_hash) values ($1,'2027-01-01',10,10,'h1')", [B]);
  t("quem pagou dezembro e janeiro vai até 31/01", await vigente(B, "2027-01-15"), { faixa: 10, ate: "2027-01-31" });
  t("e não além", await vigente(B, "2027-02-01"), null);
  await su("insert into sala_interno.apoio_pagamentos (conta, mes, faixa, valor, email_hash) values ($1,'2027-02-01',5,5,'h1')", [B]);
  t("depois da estreia, do dia 1 ao último dia", await vigente(B, "2027-02-28"), { faixa: 5, ate: "2027-02-28" });
  t("virou o mês, acabou", await vigente(B, "2027-03-01"), null);
  await su("insert into sala_interno.apoio_pagamentos (conta, mes, faixa, valor, email_hash) values ($1,$2,10,10,'h2')", [disc, anterior]);
  t("pago no mês passado só vale se foi o dezembro da estreia", (await meu(disc)).faixa, MES === "2027-01-01" ? 10 : null);
  await su("update sala_interno.apoio_pagamentos set mes = $2 where conta = $1", [disc, doisAtras]);
  t("pago há dois meses não vale", (await meu(disc)).faixa, null);

  /* ---------------------------------------------------------------- à mão junto do automático */
  const F = await nova("fabi");
  await su("insert into sala_interno.apoio_pagamentos (conta, mes, faixa, valor, email_hash) values ($1,$2,5,5,'h3')", [F, MES]);
  await su("select sala_interno.dar_apoio('fabi@exemplo.com', 10, current_date + 5)");
  t("à mão maior vence", (await meu(F)).faixa, 10);
  await su("select sala_interno.dar_apoio('ana@exemplo.com', 5, current_date + 200)");
  t("automático maior vence o à mão menor", (await meu(A)).faixa, 20);
  t("o automático não mexe na liberação à mão",
    (await su("select faixa, (valido_ate - current_date) as d from sala_interno.apoiadores where conta = $1", [A]))[0], { faixa: 5, d: 200 });

  /* ---------------------------------------------------------------- intervalo e rotina diária */
  t("o botão de novo na hora", await reservar(A), { motivo: "aguarde" });
  t("a rotina não repete quem já pagou o mês", (await fila()).includes(A), false);
  await esperar(A);
  t("nem reservando direto", await reservar(A, false), { motivo: "aguarde" });
  await esperar(disc);
  t("a rotina pega quem não pagou o mês", (await fila()).includes(disc), true);
  t("a rotina não cria vínculo", await reservar(B, false), { motivo: "aguarde" });
  await su("update sala_interno.apoio_vinculos set consultado_em = now() - interval '7 hours' where conta = $1", [disc]);
  t("apertou de manhã, a rotina da noite ainda consulta", (await fila()).includes(disc), true);
  await su("update sala_interno.apoio_vinculos set consultado_em = now() - interval '5 hours' where conta = $1", [disc]);
  t("consultado há pouco, a rotina espera", [(await fila()).includes(disc), await reservar(disc, false)], [false, { motivo: "aguarde" }]);
  await esperar(disc);
  await su("update sala_interno.apoio_vinculos set ativado_em = now() - interval '11 days' where conta = $1", [disc]);
  t("quem parou de pagar sai da fila", (await fila()).includes(disc), false);
  await su("update sala_interno.apoio_pagamentos set mes = $2 where conta = $1", [disc, anterior]);
  t("mas quem pagou no mês passado segue nela", (await fila()).includes(disc), true);
  for (let i = 0; i < 6; i++) { await su("update sala_interno.apoio_vinculos set consultado_em = null where conta = $1", [disc]); await reservar(disc); }
  await su("update sala_interno.apoio_vinculos set consultado_em = null where conta = $1", [disc]);
  t("seis apertos por dia, e chega", await reservar(disc), { motivo: "aguarde" });

  /* ---------------------------------------------------------------- tirar e devolver */
  await su("select sala_interno.tirar_apoio('ana@exemplo.com')");
  t("retirado, não vale mais nada", (await meu(A)).faixa, null);
  await esperar(A);
  t("e a rotina não devolve", [(await fila()).includes(A), await reservar(A, false), await reservar(A), await registrar(A, "ana@exemplo.com", 20)],
    [false, { motivo: "bloqueado" }, { motivo: "bloqueado" }, "bloqueado"]);
  await su("select sala_interno.dar_apoio('ana@exemplo.com', 5, current_date + 30)");
  t("dar de novo desbloqueia", (await meu(A)).faixa, 20);
  const nunca = await nova("nunca");
  await su("select sala_interno.tirar_apoio('nunca@exemplo.com')");
  t("tirar de quem nunca ativou não bloqueia", (await reservar(nunca)).emails, ["nunca@exemplo.com"]);
  const fraude = await nova("fraude");
  await su("select sala_interno.tirar_apoio('fraude@exemplo.com', true)");
  t("na forma de fraude bloqueia mesmo quem nunca ativou", await reservar(fraude), { motivo: "bloqueado" });
  await su("select sala_interno.dar_apoio('fraude@exemplo.com', 5, current_date + 30)");
  t("desbloqueado, quem nunca apertou o botão não entra na fila", (await fila()).includes(fraude), false);
  const solta = await nova("solta", { verificado: false });
  t("liberar pelo e-mail não acha quem não confirmou o e-mail",
    await su("select sala_interno.dar_apoio('solta@exemplo.com', 5, current_date + 30)").then(() => "liberou", (e) => /Conta Ausente/.test(e.message)), true);
  const alheia = await nova("alheia", { identidade: "atacante@exemplo.com" });
  t("o e-mail da conta não basta: a identidade confirmada tem de ser a mesma",
    await su("select sala_interno.dar_apoio('alheia@exemplo.com', 5, current_date + 30)").then(() => "liberou", (e) => /Conta Ausente/.test(e.message)), true);
  t("pelo id, sim", (await su("select sala_interno.dar_apoio($1, 5, current_date + 30) as r", [solta]))[0].r.startsWith("Apoio de R$ 5"), true);

  /* ---------------------------------------------------------------- 12 apertos por mês */
  const G = await nova("gil");
  await reservar(G);
  await su("update sala_interno.apoio_vinculos set consultado_em = null, dia = null, botao_no_mes = 11 where conta = $1", [G]);
  t("o 12º aperto do mês passa", (await reservar(G)).emails, ["gil@exemplo.com"]);
  await su("update sala_interno.apoio_vinculos set consultado_em = null, dia = null where conta = $1", [G]);
  t("o 13º não", await reservar(G), { motivo: "aguarde" });
  t("e a rotina segue podendo, sem contar como aperto",
    [(await reservar(G, false)).emails, (await su("select botao_no_mes as n from sala_interno.apoio_vinculos where conta = $1", [G]))[0].n],
    [["gil@exemplo.com"], 12]);

  await su("update sala_interno.apoio_vinculos set consultado_em = null, dia = null, mes_do_botao = $2 where conta = $1", [G, anterior]);
  t("no mês seguinte os apertos zeram", (await reservar(G)).emails, ["gil@exemplo.com"]);

  /* ---------------------------------------------------------------- a cota do mês */
  await su("delete from sala_interno.apoio_consultas");
  await su("update sala_interno.tetos set apoio_consultas_mes = 2, apoio_consultas_botao = 1, apoio_consultas_renovacao = 0");
  const C = await nova("carla");
  const D = await nova("dani");
  const E = await nova("eva");
  t("o botão usa a cota", (await reservar(C)).emails, ["carla@exemplo.com"]);
  await esperar(C);
  t("a rotina para antes da reserva do botão", await reservar(C, false), { motivo: "cota" });
  t("o botão ainda usa a reserva", (await reservar(D)).emails, ["dani@exemplo.com"]);
  t("esgotada, ninguém consulta", [await reservar(E), (await su("select n from sala_interno.apoio_consultas"))[0].n], [{ motivo: "cota" }, 2]);
  await su("update sala_interno.tetos set apoio_consultas_mes = 0, apoio_consultas_botao = 0");
  await su("delete from sala_interno.apoio_consultas");
  t("zerar a cota para tudo", await reservar(E), { motivo: "cota" });
  /* Quem pagou no mês passado tem folga que o botão não alcança, e vem na frente da fila. */
  await su("update sala_interno.tetos set apoio_consultas_mes = 4, apoio_consultas_botao = 1, apoio_consultas_renovacao = 2");
  await su("delete from sala_interno.apoio_consultas");
  const H = await nova("hugo");
  const I = await nova("iris");
  t("o botão para antes da folga da renovação",
    [(await reservar(H)).emails, (await reservar(I)).emails, await reservar(C)], [["hugo@exemplo.com"], ["iris@exemplo.com"], { motivo: "cota" }]);
  await esperar(H);
  await esperar(I);
  await su("insert into sala_interno.apoio_pagamentos (conta, mes, faixa, valor, email_hash) values ($1,$2,5,5,'h9')", [I, anterior]);
  t("a rotina de quem não pagou não entra na folga", await reservar(H, false), { motivo: "cota" });
  t("a de quem pagou entra", (await reservar(I, false)).emails, ["iris@exemplo.com"]);
  await esperar(I);
  await su("update sala_interno.apoio_vinculos set consultado_em = null where conta = $1", [H]);
  t("quem pagou vem na frente, mesmo consultado depois", (await fila()).indexOf(I) < (await fila()).indexOf(H), true);
  await su("update sala_interno.tetos set apoio_consultas_mes = 4800, apoio_consultas_botao = 1000, apoio_consultas_renovacao = 800");

  /* ---------------------------------------------------------------- a Sala e a conta apagada */
  await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
  const sala = (await como("authenticated", A, "select * from public.criar_sala('afty','abcd','Mesa',2)")).rows[0].sala_id;
  t("a Sala nasce com o limite da faixa automática",
    (await su("select sala_bytes::int as s from sala_interno.sala_apoio where sala_id = $1", [sala]))[0]?.s, 125829120);
  await su("delete from auth.users where id = $1", [A]);
  t("conta apagada leva vínculo e pagamentos", (await su(`select (select count(*) from sala_interno.apoio_vinculos where conta = $1)::int
    + (select count(*) from sala_interno.apoio_pagamentos where conta = $1)::int as n`, [A]))[0].n, 0);
  t("o código guardado não é o e-mail", (await su("select count(*)::int as n from sala_interno.apoio_pagamentos where email_hash like '%@%'"))[0].n, 0);
  t("e é o SHA-256 dele", (await registrar(gemea, "ana@exemplo.com", 10)) === "ativo"
    && (await su("select email_hash from sala_interno.apoio_pagamentos where conta = $1 and mes = $2", [gemea, MES]))[0].email_hash
      === createHash("sha256").update("ana@exemplo.com").digest("hex"), true);
  await db.close();
}

await prova("salas.sql", false);
await prova("migrações", true);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

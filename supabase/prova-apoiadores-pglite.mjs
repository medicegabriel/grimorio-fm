/* Prova LOCAL do armazenamento dos apoiadores (2026-12-24), num Postgres de verdade (PGlite), sem tocar no projeto do
   Supabase. Molde e preparo: supabase/prova-midia-pglite.mjs.

     node supabase/prova-apoiadores-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   SALAS_BASE (o salas.sql de antes do apoio, já com as Salas permanentes) prova o caminho de produção, com as quatro
   migrações do apoio por cima.

   Os tetos e as faixas ficam minúsculos (bytes em vez de MB) para a conta caber no olho:
   gratuito 1000 por Sala, 1500 por conta, 3 arquivos. Faixa 5: 2000, 3000, 5. Faixa 10: 4000, 5000, 6. */

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { IDENTIDADES } from "./prova-apoio.mjs";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-apoiadores-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const SQL = readFileSync(new URL("./salas.sql", import.meta.url), "utf8");
const SQL_MIDIA = readFileSync(new URL("./sala-midia.sql", import.meta.url), "utf8");

let ok = 0;
const bad = [];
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
/* SALAS_BASE: o salas.sql de antes do apoio, para provar o caminho de produção (as migrações por cima). */
const BASE = process.env.SALAS_BASE ? readFileSync(process.env.SALAS_BASE, "utf8") : null;
await db.exec(BASE ?? SQL);
await db.exec(BASE ?? SQL);
await db.exec(SQL_MIDIA);
if (BASE) for (const m of ["20261224120000_apoio_armazenamento", "20261224130000_apoio_automatico", "20261224140000_teto_de_envios", "20261230120000_apoio_salas"])
  await db.exec(readFileSync(new URL(`./migrations/${m}.sql`, import.meta.url), "utf8"));
ok++;

/* ---------------------------------------------------------------- quem chama */

async function como(conta, sql, params = [], extra = {}) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
      const claims = conta ? JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: false, ...extra }) : "";
      await tx.query("select set_config('request.jwt.claims', $1, true)", [claims]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) {
    return { erro: e.message };
  }
}
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const tentar = async (sql, params = []) => {
  try { return (await su(sql, params))[0]?.r ?? "ok"; } catch (e) { return e.message; }
};
const um = async (conta, sql, params = []) => {
  const x = await como(conta, sql, params);
  if (x.erro) bad.push(`erro inesperado: ${x.erro} em ${sql}`);
  return x.rows?.[0];
};

const contas = new Map();
let numero = 0;
async function novaConta(nome) {
  const id = `00000000-0000-4000-8000-${String(++numero).padStart(12, "0")}`;
  await su("insert into auth.users (id, raw_user_meta_data, email) values ($1, $2, $3)", [id, { full_name: nome, email: `${nome}@exemplo.com`, email_verified: true }, `${nome}@exemplo.com`]);
  contas.set(nome, id);
  return id;
}
const dia = (n) => new Date(Date.now() - 3 * 3600000 + n * 86400000).toISOString().slice(0, 10); // o dia de Brasília
const dar = (nome, faixa) => tentar("select sala_interno.dar_apoio($1,$2,$3) as r", [`${nome}@exemplo.com`, faixa, dia(30)]);
/* Vencer é o tempo passar: a liberação e o que as Salas guardaram ficam os dois no passado. */
const vencer = async (conta) => {
  await su("update sala_interno.apoiadores set valido_ate = $2 where conta = $1", [conta, dia(-2)]);
  await su("update sala_interno.sala_apoio g set ate = $2 from public.salas s where s.id = g.sala_id and s.dono = $1", [conta, dia(-2)]);
};
const guardado = async (sala) => (await su("select conta_bytes::int as c, sala_bytes::int as s, sala_arquivos as a from sala_interno.sala_apoio where sala_id = $1", [sala]))[0] ?? null;

async function novaSala(dono) {
  const x = await um(dono, "select * from public.criar_sala('afty','abcd','Mesa',2)");
  return x.sala_id;
}
let op = 0;
const sha = (n) => createHash("sha256").update(String(n)).digest("hex");
const SEGREDO = "f".repeat(64); // o segredo do Worker, que o midia_pode_enviar pede
await su("update sala_interno.faxina_midia set segredo_sha256 = $1", [createHash("sha256").update(SEGREDO).digest("hex")]);
const bloco = (sala, n) => `${sala}/c1/p1/${n}.webp`;
async function registrar(conta, sala, n, bytes) {
  const s = sha(++op);
  const x = await como(conta, "select public.registrar_midia($1,$2,$3,'image/webp',$4,$5,512,512)", [sala, `op${op}`, s, bytes, bloco(sala, n)]);
  return { resposta: x.erro ?? "ok", s };
}
/* Registro e autorização do envio, como o cliente faz: "ok", o motivo do registro ou "envio recusado". */
async function subir(conta, sala, n, bytes) {
  const { resposta, s } = await registrar(conta, sala, n, bytes);
  if (resposta !== "ok") return resposta;
  const x = await como(conta, "select public.midia_pode_enviar($1,$2,$3,$4) as r", [bloco(sala, n), s, bytes, SEGREDO]);
  return x.erro ?? (x.rows[0].r ? "ok" : "envio recusado");
}
const meu = async (conta) => (await um(conta, "select public.meu_armazenamento() as r")).r;

/* ---------------------------------------------------------------- a semente, antes de encolher */

t("as três faixas", await su("select faixa, conta_bytes::float8 as c, sala_bytes::float8 as s, sala_arquivos as a from sala_interno.apoio_faixas order by faixa"),
  [{ faixa: 5, c: 524288000, s: 83886080, a: 3000 }, { faixa: 10, c: 1073741824, s: 104857600, a: 3000 }, { faixa: 20, c: 2147483648, s: 125829120, a: 3000 }]);
t("as Salas abertas de cada faixa ", (await su("select salas from sala_interno.apoio_faixas order by faixa")).map((x) => x.salas), [10, 20, 50]);
t("o gratuito para em 25 GB", Number((await su("select midia_gratuito_bytes as b from sala_interno.tetos"))[0].b), 25000000000);
t("faixa acima de 3000 arquivos não entra", /apoio_faixas_valores/.test(await tentar("update sala_interno.apoio_faixas set sala_arquivos = 3001 where faixa = 20")), true);

await su("update sala_interno.apoio_faixas set conta_bytes = 3000, sala_bytes = 2000, sala_arquivos = 5 where faixa = 5");
await su("update sala_interno.apoio_faixas set conta_bytes = 5000, sala_bytes = 4000, sala_arquivos = 6 where faixa = 10");
await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 20, salas_por_dia = 50, salas_guardadas = 50");
await su("update sala_interno.tetos set midia_sala_bytes = 1000, midia_conta_bytes = 1500, midia_sala_arquivos = 3");

/* ---------------------------------------------------------------- 1. o gratuito segue como era */

const F = await novaConta("gratis");
const F1 = await novaSala(F);
const F2 = await novaSala(F);
t("gratuito: até o teto da Sala", await subir(F, F1, 0, 1000), "ok");
t("gratuito: um byte além da Sala", await subir(F, F1, 1, 1), "Sala Sem Espaço");
t("gratuito: a outra Sala até o teto da conta", await subir(F, F2, 0, 500), "ok");
t("gratuito: um byte além da conta", await subir(F, F2, 1, 1), "Conta Sem Espaço");
t("gratuito: a Sala não guarda nada", await guardado(F1), null);
t("o que o gratuito vê", await meu(F), { faixa: null, validoAte: null, usadoBytes: 1500, contaBytes: 1500 });

/* ---------------------------------------------------------------- 2. o apoiador */

const A = await novaConta("apoia");
t("liberar pelo e-mail", await dar("apoia", 5), `Apoio de R$ 5 até ${dia(30)}`);
const A1 = await novaSala(A);
const A2 = await novaSala(A);
t("a Sala nasce com o limite da faixa", await guardado(A1), { c: 3000, s: 2000, a: 5 });
t("apoiador passa do gratuito", await subir(A, A1, 0, 1500), "ok");
t("até o teto da faixa na Sala", await subir(A, A1, 1, 500), "ok");
t("um byte além da faixa na Sala", await subir(A, A1, 2, 1), "Sala Sem Espaço");
t("até o teto da faixa na conta", await subir(A, A2, 0, 1000), "ok");
t("um byte além da faixa na conta", await subir(A, A2, 1, 1), "Conta Sem Espaço");
t("o que o apoiador vê", await meu(A), { faixa: 5, validoAte: dia(30), usadoBytes: 3000, contaBytes: 3000 });
t("o gratuito não vê o apoio dos outros", (await meu(F)).faixa, null);

const G = await novaConta("arquivos");
await dar("arquivos", 5);
const G1 = await novaSala(G);
const cinco = [];
for (let i = 0; i < 6; i++) cinco.push(await subir(G, G1, i, 1));
t("a faixa também sobe o número de arquivos", cinco, ["ok", "ok", "ok", "ok", "ok", "Sala Sem Espaço"]);

/* ---------------------------------------------------------------- 3. a faixa é a do dono */

const H = await novaConta("dono");
const C = await novaConta("comestre");
await dar("comestre", 10);
const H1 = await novaSala(H);
await um(H, "select public.gravar_encontro($1,$2::jsonb)", [H1, JSON.stringify({ opId: "L1", esperado: { versao: 0 },
  documento: { status: "planejando", rodada: 1, ativoId: null, combatentes: [], regras: { modo: "livre", excecoes: {} } } })]);
const codigo = (await su("select codigo from public.salas where id = $1", [H1]))[0].codigo;
await um(C, "select * from public.entrar_na_sala($1,'abcd','jogador')", [codigo]);
await um(H, "select public.promover_mestre($1,$2)", [H1, C]);
t("co-Mestre apoiador não leva a faixa para a Sala alheia", await subir(C, H1, 0, 1001), "Sala Sem Espaço");
t("e a Sala não guarda nada", await guardado(H1), null);

/* ---------------------------------------------------------------- 4. o apoio acaba com a Sala aberta */

const I = await novaConta("venceu");
await dar("venceu", 5);
const I1 = await novaSala(I);
const ate = async (sala) => (await su("select ate::text as d from sala_interno.sala_apoio where sala_id = $1", [sala]))[0]?.d;
const darAte = (nome, faixa, n) => tentar("select sala_interno.dar_apoio($1,$2,$3) as r", [`${nome}@exemplo.com`, faixa, dia(n)]);
t("a Sala guarda até o último dia do apoio", await ate(I1), dia(30));
await darAte("venceu", 5, 60);
await subir(I, I1, 0, 1200);
t("renovar estende a Sala aberta", await ate(I1), dia(60));
await darAte("venceu", 5, 10);
await subir(I, I1, 0, 1200);
t("e encurtar o prazo à mão também vale nela", await ate(I1), dia(10));
await darAte("venceu", 5, 30);
await subir(I, I1, 0, 1200);
t("antes de vencer", await subir(I, I1, 0, 1200), "ok");
await vencer(I);
t("vencido, imagem nova é recusada na Sala aberta", await subir(I, I1, 1, 500), "Sala Sem Espaço");
t("e regravar o que já existe continua passando", await subir(I, I1, 0, 1200), "ok");
const I2 = await novaSala(I);
t("a Sala nova nasce gratuita", await guardado(I2), null);
t("e usa o teto gratuito da conta", await subir(I, I2, 0, 301), "Conta Sem Espaço");
t("o que o vencido vê", await meu(I), { faixa: null, validoAte: null, usadoBytes: 1200, contaBytes: 1500 });

const K = await novaConta("depois");
const K1 = await novaSala(K);
await subir(K, K1, 0, 1000);
await dar("depois", 5);
t("quem passa a apoiar ganha na Sala já aberta", await subir(K, K1, 1, 500), "ok");
await vencer(K);
t("e perde quando vence", await subir(K, K1, 2, 400), "Sala Sem Espaço");
await dar("depois", 5);
await subir(K, K1, 0, 1000);
t("voltar a apoiar troca o limite vencido", await ate(K1), dia(30));
await vencer(K);

const M = await novaConta("subiu");
await dar("subiu", 5);
const M1 = await novaSala(M);
await dar("subiu", 10);
t("subir de faixa vale na hora", await subir(M, M1, 0, 3500), "ok");
t("e a Sala guarda a maior", await guardado(M1), { c: 5000, s: 4000, a: 6 });
await vencer(M);
await dar("subiu", 5);
await subir(M, M1, 0, 3500);
t("vencida a faixa maior, a menor toma o lugar na Sala", await guardado(M1), { c: 3000, s: 2000, a: 5 });

const L = await novaConta("desceu");
await dar("desceu", 10);
const L1 = await novaSala(L);
await subir(L, L1, 0, 3000);
await dar("desceu", 5);
t("descer de faixa não encolhe a Sala aberta", await subir(L, L1, 1, 900), "ok");
const L2 = await novaSala(L);
t("a Sala nova usa a faixa nova", [await subir(L, L2, 0, 1), await guardado(L2)], ["Conta Sem Espaço", { c: 3000, s: 2000, a: 5 }]);

const N = await novaConta("saiu");
await dar("saiu", 5);
const N1 = await novaSala(N);
await subir(N, N1, 0, 1200);
t("retirar o apoio", await tentar("select sala_interno.tirar_apoio('saiu@exemplo.com') as r"), "Apoio Retirado");
t("a Sala aberta segue até fechar", await subir(N, N1, 1, 300), "ok");
await tentar("select sala_interno.tirar_apoio('saiu@exemplo.com', true) as r");
t("retirada de fraude vale na Sala aberta", await subir(N, N1, 2, 10), "Sala Sem Espaço");

/* ---------------------------------------------------------------- 5. regravar sem crescer */

t("acima do teto, regravar igual passa", await subir(N, N1, 0, 1200), "ok");
t("regravar menor passa", await subir(N, N1, 0, 100), "ok");
t("e de novo do tamanho que já estava lá", await subir(N, N1, 0, 1200), "ok");
t("crescer um byte não passa", await subir(N, N1, 0, 1201), "Sala Sem Espaço");
const total = Number((await su("select bytes from sala_interno.midia_uso"))[0].bytes);
await su("update sala_interno.tetos set midia_global_bytes = 0");
t("a chave geral barra até a regravação", await subir(N, N1, 0, 1200), "Site Sem Espaço");
await su("update sala_interno.tetos set midia_global_bytes = 50000000000, midia_envios_conta_dia = 0");
t("o limite de envios do dia também", await subir(N, N1, 0, 1200), "Limite de Envios do Dia");
await su("update sala_interno.tetos set midia_envios_conta_dia = 5000");
t("regravar não soma no total do site", Number((await su("select bytes from sala_interno.midia_uso"))[0].bytes), total);

const O = await novaConta("registrou");
const O1 = await novaSala(O);
t("registro sem envio", (await registrar(O, O1, 0, 900)).resposta, "ok");
t("o registro conta na Sala", await subir(O, O1, 1, 200), "Sala Sem Espaço");
await su("update sala_interno.tetos set midia_sala_bytes = 10");
t("registrar grande e não enviar não dá crédito", await subir(O, O1, 0, 900), "Sala Sem Espaço");
await su("update sala_interno.tetos set midia_sala_bytes = 1000");

/* ---------------------------------------------------------------- 6. o corte do gratuito */

const P = await novaConta("tarde");
const P1 = await novaSala(P);
const Q = await novaConta("apoiatarde");
await dar("apoiatarde", 5);
const Q1 = await novaSala(Q);
await su("update sala_interno.tetos set midia_gratuito_bytes = (select bytes from sala_interno.midia_uso)");
t("no corte, o gratuito não sobe arquivo novo", await subir(P, P1, 0, 1), "Site Sem Espaço");
t("mas regrava o que já tinha", await subir(F, F1, 0, 1000), "ok");
t("o apoiador sobe", await subir(Q, Q1, 0, 100), "ok");
t("a Sala de um apoio vencido não passa do corte", await subir(K, K1, 2, 401), "Site Sem Espaço");
await su("update sala_interno.tetos set midia_global_bytes = (select bytes from sala_interno.midia_uso)");
t("no teto geral o apoiador também para", await subir(Q, Q1, 1, 1), "Site Sem Espaço");
await su("update sala_interno.tetos set midia_global_bytes = 50000000000, midia_gratuito_bytes = 25000000000");

/* ---------------------------------------------------------------- 7. quem não pode */

const negado = (x) => /permission denied/.test(x.erro ?? "");
t("sem conta não vê armazenamento", negado(await como(null, "select public.meu_armazenamento()")), true);
t("conta anônima também não", (await como(F, "select public.meu_armazenamento()", [], { is_anonymous: true })).erro, "Conta Necessária");
for (const [nome, sql] of [
  ["apoiadores", "select * from sala_interno.apoiadores"],
  ["faixas", "select * from sala_interno.apoio_faixas"],
  ["limite da Sala", "select * from sala_interno.sala_apoio"],
  ["dar apoio a si", "select sala_interno.dar_apoio('gratis@exemplo.com', 20, current_date + 30)"],
  ["tirar o apoio de outro", "select sala_interno.tirar_apoio('apoia@exemplo.com')"],
  ["ler a faixa de outro", `select * from sala_interno.faixa_da_conta('${A}')`],
  ["guardar limite", `select sala_interno.guardar_apoio('${F1}', '${A}')`],
]) t(`uma conta não consegue: ${nome}`, negado(await como(F, sql)), true);

/* ---------------------------------------------------------------- 8. a liberação à mão */

t("conta que não existe", await tentar("select sala_interno.dar_apoio('ninguem@exemplo.com', 5, current_date + 30) as r"),
  "Conta Ausente ou Repetida (0 encontradas)");
t("data no passado", await tentar("select sala_interno.dar_apoio('gratis@exemplo.com', 5, $1) as r", [dia(-1)]), "Data no Passado");
t("faixa que não existe", /apoiadores_faixa_fkey/.test(await tentar("select sala_interno.dar_apoio('gratis@exemplo.com', 7, current_date + 30) as r")), true);
t("e-mail com maiúsculas e pelo id", [
  /^Apoio de R\$ 20 /.test(await tentar("select sala_interno.dar_apoio(' GRATIS@Exemplo.com ', 20, current_date + 30) as r")),
  /^Apoio de R\$ 5 /.test(await tentar("select sala_interno.dar_apoio($1, 5, current_date + 30) as r", [F]))], [true, true]);
const R = await novaConta("some");
await dar("some", 5);
await su("delete from auth.users where id = $1", [R]);
t("conta apagada leva o apoio", (await su("select count(*)::int as n from sala_interno.apoiadores where conta = $1", [R]))[0].n, 0);

/* ---------------------------------------------------------------- 9. Salas abertas por faixa */

const MIGRA_SALAS = readFileSync(new URL("./migrations/20261230120000_apoio_salas.sql", import.meta.url), "utf8");
const funcoes = () => su("select proname, pronargs, replace(prosrc, chr(13), '') as fonte from pg_proc where proname in ('criar_sala', 'limite_de_salas') order by 1, 2");
const antesDaMigracao = await funcoes();
await db.exec(MIGRA_SALAS);
t("a migração das Salas é igual ao que já estava", await funcoes(), antesDaMigracao);

await su("update sala_interno.tetos set salas_por_mestre = 5, salas_por_dia = 100, salas_guardadas = 30");
const limite = async (conta) => (await su("select sala_interno.limite_de_salas($1) as r", [conta]))[0].r;
const criar = async (conta) => (await como(conta, "select * from public.criar_sala('afty','abcd','Mesa',2)")).erro ?? "ok";
const abrir = async (conta, n) => { let r = "ok"; for (let i = 0; i < n && r === "ok"; i++) r = await criar(conta); return r; };
const abertas = async (conta) => (await su("select count(*)::int as n from public.salas where dono = $1 and status = 'aberta'", [conta]))[0].n;
const L0 = await novaConta("sem"), L5 = await novaConta("cinco"), L10 = await novaConta("dez"), L20 = await novaConta("vinte");
await dar("cinco", 5); await dar("dez", 10); await dar("vinte", 20);
t("o limite de cada faixa", [await limite(L0), await limite(L5), await limite(L10), await limite(L20)], [5, 10, 20, 50]);
t("grátis: 5 e para", [await abrir(L0, 5), await criar(L0)], ["ok", "Limite de Salas Abertas"]);
t("R$ 5: 10 e para", [await abrir(L5, 10), await criar(L5)], ["ok", "Limite de Salas Abertas"]);
t("R$ 10: 20 e para", [await abrir(L10, 20), await criar(L10)], ["ok", "Limite de Salas Abertas"]);
/* Nulo é sem limite: o autor pode voltar a ele, e aí nem as guardadas barram. */
await su("update sala_interno.apoio_faixas set salas = null where faixa = 20");
t("R$ 20 passa das 30 guardadas", [await abrir(L20, 35), await abertas(L20)], ["ok", 35]);
const doUso = (await um(L20, "select public.uso_das_salas() as r")).r;
t("a tela recebe o sem limite", [doUso.conta.limiteAbertas, doUso.salas.length, await limite(L20)], [null, 35, null]);
await su("update sala_interno.tetos set salas_por_dia = 35");
t("o limite por dia vale também sem limite de abertas", await criar(L20), "Limite de Salas por Dia");
await su("update sala_interno.tetos set salas_por_dia = 100, salas_guardadas = 10");
t("no limite de abertas, o aviso segue sendo o das abertas", await criar(L5), "Limite de Salas Abertas");
await su("update public.salas set status = 'fechada', fechada_em = now() where dono = $1", [L5]);
t("as guardadas deixam pelo menos 10 além do limite de abertas", [await abrir(L5, 10), await criar(L5)], ["ok", "Limite de Salas Abertas"]);
await su("update public.salas set status = 'fechada', fechada_em = now() where dono = $1", [L5]);
t("fechadas contam nas guardadas de quem tem limite", await criar(L5), "Limite de Salas Guardadas");
await su("update sala_interno.tetos set salas_guardadas = 30");
/* O autor pode trocar o sem limite por um número acima das guardadas. */
await su("update sala_interno.apoio_faixas set salas = 40 where faixa = 20");
const L40 = await novaConta("quarenta");
await dar("quarenta", 20);
t("um número acima de 30 vale inteiro", [await abrir(L40, 40), await criar(L40)], ["ok", "Limite de Salas Abertas"]);
await su("update sala_interno.apoio_faixas set salas = 50 where faixa = 20");
const L50 = await novaConta("cinquenta");
await dar("cinquenta", 20);
t("R$ 20: 50 e para", [await abrir(L50, 50), await criar(L50)], ["ok", "Limite de Salas Abertas"]);
await vencer(L20);
t("vencido volta a 5, e as abertas ficam", [await limite(L20), await criar(L20), await abertas(L20)], [5, "Limite de Salas Abertas", 35]);
await tentar("select sala_interno.tirar_apoio('dez@exemplo.com') as r");
t("tirado o apoio volta a 5", [await limite(L10), await criar(L10)], [5, "Limite de Salas Abertas"]);
await su("update sala_interno.tetos set salas_por_mestre = 15");
t("a faixa nunca fica abaixo do gratuito", [await limite(L5), await limite(L0)], [15, 15]);
await su("update sala_interno.tetos set salas_por_mestre = 5");
t("uma conta não consegue perguntar o limite", negado(await como(L0, `select sala_interno.limite_de_salas('${L20}')`)), true);
await su("update sala_interno.apoio_faixas set salas = 7 where faixa = 5");
await db.exec(SQL);
await db.exec(MIGRA_SALAS);
t("colar de novo não desfaz o número mudado à mão", [(await su("select salas from sala_interno.apoio_faixas where faixa = 5"))[0].salas, await limite(L5)], [7, 7]);

await db.exec(SQL);
t("rodar o salas.sql de novo não desfaz o que foi mudado à mão",
  (await su("select conta_bytes::int as c from sala_interno.apoio_faixas where faixa = 5"))[0].c, 3000);
t("nem apaga apoiador", (await su("select count(*)::int as n from sala_interno.apoiadores where conta = $1", [A]))[0].n, 1);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

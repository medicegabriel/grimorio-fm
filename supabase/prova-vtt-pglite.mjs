/* Prova LOCAL do modelo 2 da Sala (VTT dos Encontros, T-28, 2026-12-08) no supabase/salas.sql, num
   Postgres de verdade (PGlite), sem tocar no projeto do Supabase. Molde: supabase/prova-salas-pglite.mjs.

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o
   caminho do `dist` dele:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-vtt-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   O que ele faz: imita o que o Supabase tem antes do SQL (os papéis, auth.uid() pelo
   request.jwt.claims, auth.users, realtime.topic(), realtime.messages e realtime.send, storage.buckets
   e storage.objects, a publicação supabase_realtime e o PIOR caso de grant), roda o salas.sql DUAS
   vezes e passa por cada papel (Mestre, co-Mestre, jogador, delegado, espectador, quem não é membro e
   anon) com casos negativos: os interruptores, o modelo 1 intacto, a entrada em duas fases, o lance
   com dois Mestres, resposta perdida e sessão mudada, trazer e retirar o próprio personagem no meio de
   um lance de Mestre, o marcador, a matriz de leitura da seção 2.8, o passo de macro repetido, a
   delegação, o mapa (com os casos de asserts/vtt-segmentos-casos.json na função do SQL e em
   mover_token), as vistas e o projetor, as épocas e os tópicos, o fechamento, a recuperação, a
   varredura e a fila da mídia. O que o PGlite não prova (o tempo real em si, a autorização guardada
   do canal e o acesso e exclusão no R2) está no roteiro do cabeçalho do bloco, no salas.sql. */

import { readFileSync } from "node:fs";
import { IDENTIDADES } from "./prova-apoio.mjs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-vtt-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const SQL = ler("./salas.sql");
const SEGMENTOS = JSON.parse(ler("../asserts/vtt-segmentos-casos.json"));

let ok = 0;
const bad = [];
// Se a prova parar no meio, as falhas até ali aparecem.
process.on("exit", (codigo) => { if (codigo !== 0 && bad.length) console.error(bad.join("\n")); });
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

const SUPABASE = `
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
`;
await db.exec(SUPABASE);

const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), J1: uid("b1"), J2: uid("b2"), E: uid("e1"), N: uid("f1"), X: uid("d1") };
const USUARIOS = `insert into auth.users (id, raw_user_meta_data) values
  ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'), ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Rui"}'),
  ($5, '{"full_name":"Espectadora"}'), ($6, '{"full_name":"Estranho"}'), ($7, '{"full_name":"Xis"}')`;
const CONTAS = [U.M, U.C, U.J1, U.J2, U.E, U.N, U.X];
await db.query(USUARIOS, CONTAS);

/* ---------------------------------------------------------------- rodar duas vezes */

await db.exec(SQL, comAvisos);
ok++;
await db.exec("update sala_interno.tetos set horas_parada = 7");
await db.exec(SQL, comAvisos);
ok++;
t("rodar de novo não volta o teto mudado", (await db.query("select horas_parada from sala_interno.tetos")).rows[0].horas_parada, 7);
await db.exec("update sala_interno.tetos set horas_parada = 6");
t("com Realtime imitado, nenhum aviso dele", avisos.filter((a) => /^(Sem |Não deu)/.test(a) && !/pg_cron/.test(a)), []);

/* ---------------------------------------------------------------- quem chama */

async function como(conta, sql, params = [], { topico = null, base = db } = {}) {
  try {
    const rows = await base.transaction(async (tx) => {
      await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
      const claims = conta ? JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: false }) : "";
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
const J = (v) => JSON.stringify(v);
const um = async (...a) => (await linhas(...a))[0]?.r;

/* ---------------------------------------------------------------- os interruptores e o modelo 1 */

const tetos = (await su("select modelo_maximo_salas_novas, vtt_mapa, versao_minima_cliente, versao_minima_projetor from sala_interno.tetos"))[0];
t("interruptores no padrão", tetos, { modelo_maximo_salas_novas: 1, vtt_mapa: false, versao_minima_cliente: 0, versao_minima_projetor: 1 });
const [s1] = await linhas(U.M, "select * from public.criar_sala('site','abcd','Mesa 1',2)");
const S1 = s1.sala_id;
t("pedir o modelo 2 com o teto 1 dá modelo 1", (await su("select modelo from public.salas where id = $1", [S1]))[0].modelo, 1);
t("criar com modelo estranho", await erro(U.M, "select * from public.criar_sala('site','abcd','X',3)"), "Operação Inválida");
t("o build antigo (3 argumentos) segue criando", !!(await linhas(U.X, "select * from public.criar_sala('site','abcd','Y')"))[0]?.sala_id, true);
t("o modelo da Sala nunca muda", /Modelo Errado/.test((await db.query("update public.salas set modelo = 2 where id = $1", [S1]).catch((e) => e)).message ?? ""), true);
t("lance no modelo 1", await erro(U.M, "select public.gravar_encontro($1,'{}'::jsonb)", [S1]), "Modelo Errado");
t("trazer no modelo 1", await erro(U.M, "select public.trazer_personagem($1,'o1','x',null,'X',null)", [S1]), "Modelo Errado");
t("segredo no modelo 1", await erro(U.M, "select public.segredo_da_sala($1)", [S1]), "Modelo Errado");
t("modelo 1 sem segredo", (await su("select count(*)::int as n from sala_interno.segredos where sala_id = $1", [S1]))[0].n, 0);
t("legada intacta no modelo 1: adicionar", await erro(U.M, "select public.adicionar_combatente($1,'gob','criatura','Gob',null,null,null)", [S1]), null);
t("legada intacta no modelo 1: visão", await erro(U.M, "select public.definir_visao($1,'gob','aberta')", [S1]), null);
t("legada intacta no modelo 1: estado", await erro(U.M, "select public.gravar_estado($1,'ativo',1,'{}'::jsonb,array['gob'],'gob')", [S1]), null);
t("legada intacta no modelo 1: evento de sistema", await erro(U.M, "select * from public.gravar_operacao($1,'sistema',$2::jsonb)",
  [S1, J({ id: "s1", evento: "turno" })]), null);
t("legada intacta no modelo 1: tirar", await erro(U.M, "select public.remover_combatente($1,'gob')", [S1]), null);
t("o retorno do gravar_operacao ganhou dados e repetido",
  Object.keys((await linhas(U.M, "select * from public.gravar_operacao($1,'chat',$2::jsonb)", [S1, J({ id: "c1", texto: "Oi" })]))[0] ?? {}).sort(),
  ["dados", "id", "publica_id", "repetido", "seq"]);
await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2");
await su("update sala_interno.tetos set salas_por_mestre = 20");

/* ---------------------------------------------------------------- Sala do modelo 2 e a entrada em duas fases */

const [s2] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa VTT',2)");
const S = s2.sala_id;
const COD = s2.codigo;
t("Sala nova do modelo 2", (await su("select modelo, epoca_mestres, epoca_todos from public.salas where id = $1", [S]))[0],
  { modelo: 2, epoca_mestres: 1, epoca_todos: 1 });
t("nasce com o segredo", /^[0-9a-f]{64}$/.test((await su("select segredo from sala_interno.segredos where sala_id = $1", [S]))[0]?.segredo ?? ""), true);
t("nasce com a versão canônica", (await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0]?.versao, 1);
const segredo = await um(U.M, "select public.segredo_da_sala($1) as r", [S]);
t("o Mestre lê o segredo", /^[0-9a-f]{64}$/.test(segredo?.segredo ?? ""), true);
t("quem não é membro não lê o segredo", await erro(U.N, "select public.segredo_da_sala($1)", [S]), "Sala Ausente");
t("as colunas novas de salas, o Mestre lê", (await linhas(U.M, "select modelo, recuperada_em, epoca_mestres from public.salas where id = $1", [S]))[0],
  { modelo: 2, recuperada_em: null, epoca_mestres: 1 });
t("o senha_hash segue de fora", /permission denied/.test(await erro(U.M, "select senha_hash from public.salas")), true);

const entrar = async (conta, senha, papel = "jogador", build = null, codigo = COD) =>
  (await linhas(conta, "select * from public.entrar_na_sala($1,$2,$3,$4)", [codigo, senha, papel, build]))[0];
t("entrar antes da publicação recusa", (await entrar(U.J1, "abcd")).erro, "Sala em Preparo");
t("o espectador também espera", (await entrar(U.E, "abcd", "espectador")).erro, "Sala em Preparo");
t("ninguém entrou", (await su("select count(*)::int as n from public.sala_membros where sala_id = $1", [S]))[0].n, 1);
t("o build antigo (3 argumentos) de entrar segue", (await linhas(U.J1, "select * from public.entrar_na_sala($1,$2,$3)", [COD, "abcd", "jogador"]))[0].erro,
  "Sala em Preparo");
await su("update sala_interno.tetos set versao_minima_cliente = 5");
t("Mestre de build velho no modelo 2", (await entrar(U.M, null, "jogador", 3)).erro, "Atualize a Página");
t("Mestre sem build no modelo 2", (await entrar(U.M, null)).erro, "Atualize a Página");
t("Mestre de build novo", (await entrar(U.M, null, "jogador", 5)).papel, "mestre");
t("no modelo 1 o build não conta", (await linhas(U.M, "select * from public.entrar_na_sala($1,null,'jogador',1)",
  [(await su("select codigo from public.salas where id = $1", [S1]))[0].codigo]))[0].papel, "mestre");
await su("update sala_interno.tetos set versao_minima_cliente = 0");

// O jogador que já fosse membro (Sala montada à mão) também não traz personagem antes da publicação.
const [s3] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa Preparo',2)");
await su("insert into public.sala_membros (sala_id, conta, papel) values ($1,$2,'jogador')", [s3.sala_id, U.J2]);
t("trazer antes da publicação recusa", await erro(U.J2, "select public.trazer_personagem($1,'t0','rui',null,'Rui',null)", [s3.sala_id]),
  "Sala em Preparo");

/* ---------------------------------------------------------------- o lance */

const orc = { id: "orc", tipo: "criatura", nome: "Orc", visao: "oculta", iniciativa: { total: 12, mod: 1 } };
const lobo = { id: "lobo", tipo: "criatura", nome: "Lobo", visao: "aberta", iniciativa: { total: 15, mod: 2 } };
const fogo = { id: "fogo", tipo: "marcador", nome: "Fogo", visao: "barra", vida: { pvMax: 10, pv: 7 }, flags: { lado: "inimigo" } };
const docDe = (combatentes, extra = {}) => ({ status: "planejando", rodada: 1, ativoId: null, combatentes,
  regras: { modo: "livre", excecoes: {} }, ...extra });
const lance = (conta, corpo, sala = S) => como(conta, "select public.gravar_encontro($1,$2::jsonb) as r", [sala, J(corpo)]);
const atual = async () => (await su("select documento, versao from public.sala_encontro where sala_id = $1", [S]))[0];

t("jogador não lança", (await lance(U.X, { opId: "x", esperado: { versao: 0 }, documento: docDe([]) })).erro, "Sala Ausente");
t("lance sem documento", (await lance(U.M, { opId: "L0", esperado: { versao: 0 } })).erro, "Operação Inválida");
t("lance com ativo fora da lista", (await lance(U.M, { opId: "L0", esperado: { versao: 0 }, documento: docDe([orc], { ativoId: "ninguem" }) })).erro,
  "Operação Inválida");
t("lance com id repetido", (await lance(U.M, { opId: "L0", esperado: { versao: 0 }, documento: docDe([orc, orc]) })).erro, "Operação Inválida");
t("lance com tipo de evento estranho", (await lance(U.M, { opId: "L0", esperado: { versao: 0 }, documento: docDe([orc]),
  eventos: [{ tipo: "explodir" }] })).erro, "Operação Inválida");
t("lance com modo estranho", (await lance(U.M, { opId: "L0", esperado: { versao: 0 }, documento: docDe([orc], { regras: { modo: "voar" } }) })).erro,
  "Operação Inválida");
t("lance esperando versão errada", (await lance(U.M, { opId: "L0", esperado: { versao: 3 }, documento: docDe([orc]) })), { erro: "Versão Mudou", detalhe: "0" });
const L1 = await lance(U.M, { opId: "L1", esperado: { versao: 0 }, documento: docDe([orc, lobo, fogo]) });
t("o primeiro lance publica o Encontro", L1.rows?.[0]?.r, { versao: 1, repetido: false });
t("resposta perdida: o mesmo opId devolve o gravado", (await lance(U.M, { opId: "L1", esperado: { versao: 0 }, documento: docDe([]) })).rows?.[0]?.r,
  { versao: 1, repetido: true });
t("o documento não mudou com o repetido", (await atual()).documento.combatentes.length, 3);
t("o resumo do marcador nasceu", (await su("select tipo, visao, lado from public.sala_resumos where sala_id = $1 and combatente = 'fogo'", [S]))[0],
  { tipo: "marcador", visao: "barra", lado: "inimigo" });
t("a ordem completa do lance", (await su("select ordem from public.sala_ordem_mestre where sala_id = $1", [S]))[0].ordem, ["lobo", "orc", "fogo"]);

t("J1 entra depois da publicação", (await entrar(U.J1, "abcd")).papel, "jogador");
t("J2 entra", (await entrar(U.J2, "abcd")).papel, "jogador");
t("E entra como espectador", (await entrar(U.E, "abcd", "espectador")).papel, "espectador");
t("C entra", (await entrar(U.C, "abcd")).papel, "jogador");
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
t("o co-Mestre recebe o lance repetido", (await lance(U.C, { opId: "L1", esperado: { versao: 0 }, documento: docDe([]) })).rows?.[0]?.r,
  { versao: 1, repetido: true });
t("o jogador não lança", (await lance(U.J1, { opId: "Lj", esperado: { versao: 1 }, documento: docDe([]) })).erro, "Sem Permissão");
t("o lance repetido de outra RPC", (await como(U.J1, "select public.trazer_personagem($1,'L1','x',null,'X',null)", [S])).erro, "Operação Repetida");

/* ---------------------------------------------------------------- trazer e retirar no meio de um lance de Mestre */

const ini = { total: 18, mod: 3, manual: false };
const tr1 = await como(U.J1, "select public.trazer_personagem($1,'T1','pj1',$2::jsonb,'Lia',$3::jsonb) as r",
  [S, J({ chave: "fm_criaturas_player_v1", id: "ficha-lia" }), J(ini)]);
t("J1 traz o próprio personagem", tr1.rows?.[0]?.r, { versao: 2, combatente: "pj1", repetido: false });
t("repetir o T1 devolve o gravado", (await como(U.J1, "select public.trazer_personagem($1,'T1','outro',null,'Outro',null) as r", [S])).rows?.[0]?.r,
  { versao: 2, combatente: "pj1", repetido: true });
t("outra conta com o T1", (await como(U.J2, "select public.trazer_personagem($1,'T1','pj2',null,'Rui',null) as r", [S])).erro, "Operação Repetida");
t("id repetido", (await como(U.J2, "select public.trazer_personagem($1,'T2','pj1',null,'Rui',null) as r", [S])).erro, "Combatente Repetido");
t("ficha já ligada", (await como(U.J2, "select public.trazer_personagem($1,'T2','pj2',$2::jsonb,'Rui',null) as r", [S, J({ id: "ficha-lia" })])).erro,
  "Combatente Repetido");
t("o Mestre não traz personagem por aqui", (await como(U.M, "select public.trazer_personagem($1,'T3','pjm',null,'M',null)", [S])).erro, "Sem Permissão");
t("o espectador não traz", (await como(U.E, "select public.trazer_personagem($1,'T4','pje',null,'E',null)", [S])).erro, "Sem Permissão");
const pj1 = (await atual()).documento.combatentes.find((c) => c.id === "pj1");
t("o personagem mínimo no documento", pj1, { id: "pj1", tipo: "personagem", nome: "Lia", dono: { conta: U.J1, papel: "jogador" },
  flags: { lado: "jogador" }, fichaRef: { chave: "fm_criaturas_player_v1", id: "ficha-lia" },
  iniciativa: { rolagem: null, mod: 3, total: 18, manual: false } });
t("o dono do resumo é J1", (await su("select dono from public.sala_resumos where sala_id = $1 and combatente = 'pj1'", [S]))[0].dono, U.J1);
t("a ordem recalculada", (await su("select ordem from public.sala_ordem_mestre where sala_id = $1", [S]))[0].ordem, ["pj1", "lobo", "orc", "fogo"]);
const entrou = (await su("select dados from public.sala_operacoes where sala_id = $1 and especie = 'sistema' order by seq", [S])).map((r) => r.dados);
t("o evento entrou no Registro, com o id canônico", entrou.map((d) => [d.evento, d.id, d.combatente]), [["entrou", "T1:entrou:0", "pj1"]]);
t("o lance do Mestre feito sobre a versão velha", await lance(U.M, { opId: "L2", esperado: { versao: 1 }, documento: docDe([orc, lobo, fogo]) }),
  { erro: "Versão Mudou", detalhe: "2" });
t("a entrada continua lá", (await atual()).documento.combatentes.some((c) => c.id === "pj1"), true);
const doc2 = (await atual()).documento;
t("o Mestre relê e reaplica", (await lance(U.M, { opId: "L2", esperado: { versao: 2, status: "planejando", rodada: 1, ativoId: null },
  documento: { ...doc2, combatentes: doc2.combatentes.map((c) => (c.id === "lobo" ? { ...c, nome: "Lobo Cinzento" } : c)) } })).rows?.[0]?.r,
  { versao: 3, repetido: false });
t("estado esperado diferente recusa", (await lance(U.M, { opId: "L3", esperado: { versao: 3, status: "ativo" }, documento: doc2 })).erro, "Versão Mudou");
t("ativoId esperado diferente recusa", (await lance(U.M, { opId: "L3", esperado: { versao: 3, ativoId: "orc" }, documento: doc2 })).erro, "Versão Mudou");

/* ---------------------------------------------------------------- sessões no lance */

await linhas(U.M, "select public.gravar_ficha($1,'lobo','ficha','{\"nome\":\"Lobo\"}'::jsonb,0)", [S]);
await linhas(U.M, "select public.gravar_ficha($1,'orc','ficha','{\"nome\":\"Orc\"}'::jsonb,0)", [S]);
await linhas(U.J1, "select public.gravar_ficha($1,'pj1','ficha','{\"nome\":\"Lia\"}'::jsonb,0)", [S]);
let doc = (await atual()).documento;
t("lance com sessão", (await lance(U.M, { opId: "L3", esperado: { versao: 3 }, documento: doc,
  sessoes: [{ combatente: "orc", versaoEsperada: 0, sessao: { pv: 20 } }] })).rows?.[0]?.r, { versao: 4, repetido: false });
t("a sessão gravada", (await su("select dados, versao from public.sala_fichas where sala_id = $1 and combatente = 'orc' and parte = 'sessao'", [S]))[0],
  { dados: { pv: 20 }, versao: 1 });
t("sessão mudada recusa o lance inteiro", await lance(U.C, { opId: "L4", esperado: { versao: 4 }, documento: { ...doc, rodada: 2 },
  sessoes: [{ combatente: "orc", versaoEsperada: 0, sessao: { pv: 1 } }] }), { erro: "Sessão Mudou", detalhe: "orc" });
t("nada do lance recusado ficou", [(await atual()).versao, (await atual()).documento.rodada], [4, 1]);
t("sessão de marcador", (await lance(U.M, { opId: "L4", esperado: { versao: 4 }, documento: doc,
  sessoes: [{ combatente: "fogo", versaoEsperada: 0, sessao: {} }] })).erro, "Combatente sem Ficha");

/* ---------------------------------------------------------------- a matriz de leitura (seção 2.8) */

await linhas(U.M, "select public.publicar_resumo($1,'lobo',$2::jsonb)", [S, J({ pv: 30, pvMax: 40 })]);
await linhas(U.M, "select public.publicar_resumo($1,'orc',$2::jsonb)", [S, J({ pv: 20, pvMax: 50 })]);
const resumos = async (conta) => (await linhas(conta, "select combatente, publico from public.sala_resumos where sala_id = $1 order by combatente", [S]));
t("o jogador não vê a Oculta", (await resumos(U.J1)).map((r) => r.combatente), ["fogo", "lobo", "pj1"]);
t("o espectador também não", (await resumos(U.E)).map((r) => r.combatente), ["fogo", "lobo", "pj1"]);
t("o co-Mestre vê tudo", (await resumos(U.C)).map((r) => r.combatente), ["fogo", "lobo", "orc", "pj1"]);
t("o marcador em Barra mostra só a faixa", (await resumos(U.J1)).find((r) => r.combatente === "fogo").publico, { faixa: "acima_da_metade" });
t("o corte do marcador no SQL: Aberta é a Vida", (await su("select sala_interno.resumo_por_visao_vtt('{\"pv\":7,\"pvMax\":10}'::jsonb,'marcador','aberta') as r"))[0].r,
  { pv: 7, pvMax: 10 });
t("o corte do marcador no SQL: Só Nome é nada", (await su("select sala_interno.resumo_por_visao_vtt('{\"pv\":7,\"pvMax\":10}'::jsonb,'marcador','nome') as r"))[0].r, {});
doc = (await atual()).documento;
await lance(U.M, { opId: "L4", esperado: { versao: 4 }, documento: { ...doc, combatentes: doc.combatentes.map((c) => (c.id === "fogo"
  ? { ...c, vida: { pvMax: 10, pv: 2 } } : c)) } });
t("a Vida do marcador anda com o lance", (await resumos(U.J1)).find((r) => r.combatente === "fogo").publico, { faixa: "ate_um_quarto" });
for (const [tabela, quem] of [["sala_encontro", "Mestres"], ["sala_ordem_mestre", "Mestres"]]) {
  t(`${tabela}: o co-Mestre lê`, (await linhas(U.C, `select 1 from public.${tabela} where sala_id = $1`, [S])).length, 1);
  t(`${tabela}: o jogador não (${quem})`, (await linhas(U.J1, `select 1 from public.${tabela} where sala_id = $1`, [S])).length, 0);
  t(`${tabela}: o espectador não`, (await linhas(U.E, `select 1 from public.${tabela} where sala_id = $1`, [S])).length, 0);
  t(`${tabela}: quem não é membro não`, (await linhas(U.N, `select 1 from public.${tabela}`)).length, 0);
}
const fichas = async (conta) => (await linhas(conta, "select combatente from public.sala_fichas where sala_id = $1 and parte = 'ficha' order by combatente", [S]))
  .map((r) => r.combatente);
t("o jogador lê a própria ficha e a da criatura Aberta", await fichas(U.J1), ["lobo", "pj1"]);
t("o espectador não lê ficha nenhuma no modelo 2", await fichas(U.E), []);
t("o colega lê só a da Aberta", await fichas(U.J2), ["lobo"]);
t("o Mestre lê todas", await fichas(U.M), ["lobo", "orc", "pj1"]);

/* publicar_resumo no modelo 2 (Onda 7, T-56): publica quem controla o combatente com Mover e Agir, o corte é o do VTT. */
const pj1Antes = (await su("select r.publico, c.completo from public.sala_resumos r left join sala_interno.resumos_completos c on c.resumo_id = r.id "
  + "where r.sala_id = $1 and r.combatente = 'pj1'", [S]))[0];
const pubR = (conta, c, r = { pv: 1, pvMax: 2 }) => erro(conta, "select public.publicar_resumo($1,$2,$3::jsonb)", [S, c, J(r)]);
t("publicar_resumo modelo 2: o co-Mestre publica a criatura", await pubR(U.C, "lobo", { pv: 30, pvMax: 40 }), null);
t("publicar_resumo modelo 2: o dono publica o próprio", await pubR(U.J1, "pj1", { pv: 9, pvMax: 10 }), null);
t("publicar_resumo modelo 2: o colega sem delegação não", await pubR(U.J2, "pj1"), "Sem Permissão");
t("publicar_resumo modelo 2: o jogador não publica a criatura", await pubR(U.J1, "lobo"), "Sem Permissão");
t("publicar_resumo modelo 2: o espectador não", await pubR(U.E, "pj1"), "Sem Permissão");
t("publicar_resumo modelo 2: a Oculta não existe para o jogador", await pubR(U.J1, "orc"), "Combatente Ausente");
t("publicar_resumo modelo 2: marcador não tem ficha", await pubR(U.M, "fogo"), "Combatente sem Ficha");
t("publicar_resumo modelo 2: o corte público é o do VTT", (await su("select publico = sala_interno.resumo_por_visao_vtt(c.completo, r.tipo, r.visao) as ok "
  + "from public.sala_resumos r join sala_interno.resumos_completos c on c.resumo_id = r.id where r.sala_id = $1 and r.combatente in ('lobo','pj1')", [S]))
  .map((r) => r.ok), [true, true]);

/* ---------------------------------------------------------------- as legadas recusadas no modelo 2 */

for (const [nome, sql] of [
  ["adicionar_combatente", "select public.adicionar_combatente($1,'x','criatura','X',null,null,null)"],
  ["remover_combatente", "select public.remover_combatente($1,'orc')"],
  ["definir_visao", "select public.definir_visao($1,'orc','aberta')"],
  ["definir_dono", "select public.definir_dono($1,'orc',null)"],
  ["gravar_estado", "select public.gravar_estado($1,'ativo',1,'{}'::jsonb,array['orc'],'orc')"],
]) {
  t(`legada recusada no modelo 2: ${nome}`, await erro(U.M, sql, [S]), "Atualize a Página");
}
t("jogador pondo personagem pela legada", await erro(U.J2, "select public.adicionar_combatente($1,'pj2','personagem','Rui',null,null,null)", [S]),
  "Atualize a Página");
t("evento de sistema pelo gravar_operacao", await erro(U.M, "select * from public.gravar_operacao($1,'sistema',$2::jsonb)",
  [S, J({ id: "s9", evento: "turno" })]), "Atualize a Página");
t("o orc segue Oculto", (await su("select visao from public.sala_resumos where sala_id = $1 and combatente = 'orc'", [S]))[0].visao, "oculta");

/* ---------------------------------------------------------------- o Registro: controla() e o passo de macro */

const op = (conta, especie, dados, escondida = false) =>
  como(conta, "select * from public.gravar_operacao($1,$2,$3::jsonb,$4)", [S, especie, J(dados), escondida]);
const hp = (a, d) => [{ caminho: ["hpAtual"], antes: a, depois: d }];
t("o jogador opera no que é dele", (await op(U.J1, "operacao", { id: "o1", tipo: "cura", alvo: "pj1", delta: hp(1, 2) })).erro, undefined);
t("o colega não", (await op(U.J2, "operacao", { id: "o2", tipo: "cura", alvo: "pj1", delta: [] })).erro, "Sem Permissão");
t("o espectador não rola", (await op(U.E, "rolagem", { id: "o3", rolagem: { total: 3 } })).erro, "Sem Permissão");
doc = (await atual()).documento;
await lance(U.M, { opId: "L5", esperado: { versao: 5 }, documento: { ...doc, status: "ativo", ativoId: "pj1" },
  eventos: [{ tipo: "comecar", dados: {} }, { tipo: "inicioDoTurno", dados: { combatente: "pj1" } }] });
t("os eventos canônicos do lance", (await su("select evento_id from sala_interno.eventos where sala_id = $1 and op_id = 'L5' order by posicao", [S]))
  .map((r) => r.evento_id), ["L5:comecar:0", "L5:inicioDoTurno:1"]);
t("só o de sistema entra no Registro", (await su("select dados ->> 'id' as id from public.sala_operacoes where sala_id = $1 and especie = 'sistema' order by seq", [S]))
  .map((r) => r.id), ["T1:entrou:0", "L5:comecar:0"]);
const passo = "L5:inicioDoTurno:1#macro_veneno@2:0";
const dadosPasso = { id: passo, tipo: "dano", alvo: "lobo", entrada: { valor: 4 }, delta: hp(30, 26) };
const p1 = await op(U.M, "operacao", dadosPasso);
t("o passo de macro grava", [p1.rows?.[0]?.repetido, p1.rows?.[0]?.dados], [false, null]);
t("a execução guarda o evento canônico", (await su("select execucao, origem, evento_id, macro_id, macro_versao from sala_interno.execucoes where sala_id = $1", [S]))[0],
  { execucao: "L5:inicioDoTurno:1#macro_veneno@2", origem: "L5:inicioDoTurno:1", evento_id: "L5:inicioDoTurno:1", macro_id: "macro_veneno", macro_versao: 2 });
const p2 = await op(U.C, "operacao", { ...dadosPasso, entrada: { valor: 99 } });
t("o passo repetido devolve o gravado a outro Mestre, com os dados", [p2.rows?.[0]?.repetido, p2.rows?.[0]?.id === p1.rows?.[0]?.id,
  p2.rows?.[0]?.dados?.entrada], [true, true, { valor: 4 }]);
t("e ao mesmo Mestre", (await op(U.M, "operacao", dadosPasso)).rows?.[0]?.repetido, true);
t("o passo repetido não duplica", (await su("select count(*)::int as n from public.sala_operacoes where sala_id = $1 and operacao_id = $2", [S, passo]))[0].n, 1);
t("o jogador não pega o passo do Mestre", (await op(U.J1, "operacao", { ...dadosPasso, alvo: "pj1" })).erro, "Operação Repetida");
t("id comum repetido por outro Mestre", (await op(U.C, "chat", { id: "c9", texto: "a" }), (await op(U.M, "chat", { id: "c9", texto: "b" })).erro), "Operação Repetida");
t("passo com evento de origem que não existe", (await op(U.M, "operacao", { ...dadosPasso, id: "X9:turno:0#m@1:0" })).erro, "Operação Inválida");
t("passo manual (origem que não é evento)", (await op(U.M, "operacao", { ...dadosPasso, id: "clique_7#m@1:0" })).erro, undefined);
t("a execução manual fica sem evento", (await su("select evento_id from sala_interno.execucoes where sala_id = $1 and origem = 'clique_7'", [S]))[0].evento_id, null);

/* ---------------------------------------------------------------- delegação */

const deleg = (conta, op, c, para, escopo, ate) => como(conta, "select public.delegar($1,$2,$3,$4,$5,$6) as r", [S, op, c, para, escopo, ate]);
const encerrar = (conta, op, c, motivo) => como(conta, "select public.encerrar_delegacao($1,$2,$3,$4) as r", [S, op, c, motivo]);
t("o colega não delega o que não é dele", (await deleg(U.J2, "d0", "pj1", U.J2, "mover", "revogar")).erro, "Sem Permissão");
t("não delega a espectador", (await deleg(U.J1, "d0", "pj1", U.E, "mover", "revogar")).erro, "Membro Ausente");
t("o jogador não delega a Oculta (nem a acha)", (await deleg(U.J1, "d0", "orc", U.J2, "mover", "revogar")).erro, "Combatente Ausente");
t("J1 delega a J2 até o fim do turno", (await deleg(U.J1, "d1", "pj1", U.J2, "moverEAgir", "fimDoTurno")).rows?.[0]?.r?.repetido, false);
t("publicar_resumo modelo 2: o delegado com Mover e Agir publica", await pubR(U.J2, "pj1", { pv: 3, pvMax: 10 }), null);
// Devolve o resumo de pj1 ao que era, porque a vista do mapa adiante confere a barra dele sem resumo publicado.
await su("update public.sala_resumos set publico = $2 where sala_id = $1 and combatente = 'pj1'", [S, pj1Antes.publico]);
if (pj1Antes.completo == null) await su("delete from sala_interno.resumos_completos where resumo_id = (select id from public.sala_resumos where sala_id = $1 and combatente = 'pj1')", [S]);
else await su("update sala_interno.resumos_completos set completo = $2 where resumo_id = (select id from public.sala_resumos where sala_id = $1 and combatente = 'pj1')", [S, pj1Antes.completo]);
t("uma ativa por combatente", (await deleg(U.M, "d2", "pj1", U.J2, "mover", "revogar")).erro, "Já Delegado");
t("o delegado não redelega", (await deleg(U.J2, "d3", "pj1", U.J1, "mover", "revogar")).erro, "Sem Permissão");
t("o delegado lê a ficha delegada (Mover e Agir)", await fichas(U.J2), ["lobo", "pj1"]);
t("o delegado grava a sessão", (await como(U.J2, "select public.gravar_ficha($1,'pj1','sessao','{\"pv\":3}'::jsonb,0) as v", [S])).erro, undefined);
t("o delegado não grava a ficha", await erro(U.J2, "select public.gravar_ficha($1,'pj1','ficha','{}'::jsonb,1)", [S]), "Sem Permissão");
t("o delegado opera", (await op(U.J2, "operacao", { id: "o4", tipo: "cura", alvo: "pj1", autor: { combatente: "pj1" }, delta: [] })).erro, undefined);
t("dono, delegado e Mestres leem a delegação", [(await linhas(U.J1, "select 1 from public.sala_delegacoes where sala_id = $1", [S])).length,
  (await linhas(U.J2, "select 1 from public.sala_delegacoes where sala_id = $1", [S])).length,
  (await linhas(U.C, "select 1 from public.sala_delegacoes where sala_id = $1", [S])).length,
  (await linhas(U.E, "select 1 from public.sala_delegacoes where sala_id = $1", [S])).length], [1, 1, 1, 0]);
t("o Mestre delega a Oculta só no Mover", (await deleg(U.M, "d4", "orc", U.J2, "mover", "fimDaRodada")).erro, undefined);
t("o delegado vê a Oculta (D-12)", (await resumos(U.J2)).map((r) => r.combatente), ["fogo", "lobo", "orc", "pj1"]);
t("o outro jogador não", (await resumos(U.J1)).map((r) => r.combatente), ["fogo", "lobo", "pj1"]);
t("só Mover não grava a sessão", await erro(U.J2, "select public.gravar_ficha($1,'orc','sessao','{}'::jsonb,1)", [S]), "Sem Permissão");
t("só Mover não lê a ficha", (await fichas(U.J2)).includes("orc"), false);
t("publicar_resumo modelo 2: o delegado só no Mover não publica a Oculta", await pubR(U.J2, "orc"), "Sem Permissão");
doc = (await atual()).documento;
await lance(U.M, { opId: "L6", esperado: { versao: 6 }, documento: { ...doc, ativoId: "lobo" },
  eventos: [{ tipo: "fimDoTurno", dados: {} }, { tipo: "turno", dados: {} }] });
t("a virada expira o Fim do Turno", (await su("select motivo from public.sala_delegacoes where sala_id = $1 and combatente = 'pj1'", [S]))[0].motivo, "expirada");
t("o Fim da Rodada segue", (await su("select encerrada_em from public.sala_delegacoes where sala_id = $1 and combatente = 'orc'", [S]))[0].encerrada_em, null);
t("expirada, o delegado perde a ficha", await fichas(U.J2), ["lobo"]);
t("expirada, o delegado não grava a sessão", await erro(U.J2, "select public.gravar_ficha($1,'pj1','sessao','{}'::jsonb,1)", [S]), "Sem Permissão");
doc = (await atual()).documento;
await lance(U.M, { opId: "L7", esperado: { versao: 7 }, documento: { ...doc, rodada: 2, ativoId: "pj1" }, eventos: [{ tipo: "rodada" }] });
t("a rodada nova expira o Fim da Rodada", (await su("select motivo from public.sala_delegacoes where sala_id = $1 and combatente = 'orc'", [S]))[0].motivo, "expirada");
t("e a Oculta some do ex-delegado", (await resumos(U.J2)).map((r) => r.combatente), ["fogo", "lobo", "pj1"]);
await deleg(U.M, "dpr1", "orc", U.J2, "moverEAgir", "revogar");
t("publicar_resumo modelo 2: o delegado com Mover e Agir publica a Oculta", await pubR(U.J2, "orc", { pv: 20, pvMax: 50 }), null);
t("publicar_resumo modelo 2: o outro jogador segue sem achar a Oculta", await pubR(U.J1, "orc"), "Combatente Ausente");
await encerrar(U.M, "epr1", "orc", "revogada");
t("publicar_resumo modelo 2: revogada, o ex-delegado não publica", await pubR(U.J2, "orc"), "Combatente Ausente");
await deleg(U.J1, "d5", "pj1", U.J2, "mover", "revogar");
t("o jogador não revoga", (await encerrar(U.J1, "e1", "pj1", "revogada")).erro, "Sem Permissão");
t("o delegado não retoma", (await encerrar(U.J2, "e1", "pj1", "retomada")).erro, "Sem Permissão");
t("o delegado devolve", (await encerrar(U.J2, "e1", "pj1", "devolvida")).rows?.[0]?.r, { encerrada: true, repetido: false });
t("sem delegação ativa", (await encerrar(U.J1, "e2", "pj1", "retomada")).rows?.[0]?.r, { encerrada: false, repetido: false });
await deleg(U.J1, "d6", "pj1", U.J2, "moverEAgir", "revogar");
t("intervir é de Mestre", (await como(U.J1, "select public.intervir($1,'i1','pj1')", [S])).erro, "Sem Permissão");
await linhas(U.M, "select public.intervir($1,'i1','pj1')", [S]);
t("com intervenção, o delegado não age", (await op(U.J2, "operacao", { id: "o5", tipo: "cura", alvo: "pj1", delta: [] })).erro, "Sem Permissão");
await linhas(U.M, "select public.intervir($1,'i2','pj1',false)", [S]);
t("sem intervenção, volta", (await op(U.J2, "operacao", { id: "o6", tipo: "cura", alvo: "pj1", delta: [] })).erro, undefined);
t("o Mestre revoga", (await encerrar(U.C, "e3", "pj1", "revogada")).rows?.[0]?.r?.encerrada, true);

/* ---------------------------------------------------------------- pedido pendente ao retomar (operação) */

await deleg(U.J1, "d7", "pj1", U.J2, "moverEAgir", "revogar");
await op(U.J2, "pedido", { id: "q1", tipo: "dano", alvo: "lobo", autor: { combatente: "pj1" }, delta: [] });
t("o pedido do delegado está pendente", (await su("select estado_pedido from public.sala_operacoes where sala_id = $1 and operacao_id = 'q1'", [S]))[0].estado_pedido, "pendente");
await encerrar(U.J1, "e4", "pj1", "retomada");
t("retomar recusa o pedido pendente do delegado", (await su("select estado_pedido from public.sala_operacoes where sala_id = $1 and operacao_id = 'q1'", [S]))[0].estado_pedido,
  "recusado");

/* ---------------------------------------------------------------- o mapa */

const mapa = (conta, fn, args) => como(conta, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
const r0 = async (...a) => { const x = await mapa(...a); return x.erro ?? x.rows?.[0]?.r; };
t("emitir com o mapa desligado", await erro(U.M, "select public.emitir($1,'todos',null,'camera','{}'::jsonb)", [S]), "Mapa Desligado");
t("gravar_cena com o mapa desligado", await erro(U.M, "select public.gravar_cena($1,'g0','c1',0,'{\"pisos\":[]}'::jsonb,'[]'::jsonb)", [S]), "Mapa Desligado");
t("delegar não é do mapa", (await deleg(U.J1, "d8", "pj1", U.J2, "mover", "revogar")).erro, undefined);
await encerrar(U.J1, "e5", "pj1", "retomada");
await su("update sala_interno.tetos set vtt_mapa = true");

const cena1 = { grade: { celulaPx: 50 }, pisos: [{ id: "p1",
  paredes: [{ id: "w1", a: [200, 0], b: [200, 200], tipo: "parede" }],
  portas: [{ id: "d1", a: [400, 0], b: [400, 200], estado: "fechada" }, { id: "ds", a: [600, 0], b: [600, 200], estado: "fechada", secreta: true }] }] };
const blocos1 = [{ piso: "p1", bloco: 0, segmentos: {
  paredes: [{ id: "w1", a: [200, 0], b: [200, 200], tipo: "parede", porta: true }, { id: "x9", a: [600, 0], b: [600, 200] }],
  portas: [{ id: "d1", a: [400, 0], b: [400, 200], estado: "aberta", secreta: false }] } }];
const cena = (conta, op, id, versao, dados, blocos = []) => r0(conta, "gravar_cena", [S, op, id, versao, J(dados), J(blocos)]);
t("o jogador não grava cena", await cena(U.J1, "g1", "c1", 0, cena1), "Sem Permissão");
t("bloco com a porta secreta como porta", await cena(U.M, "g1", "c1", 0, cena1, [{ piso: "p1", bloco: 1,
  segmentos: { paredes: [], portas: [{ id: "ds", a: [600, 0], b: [600, 200] }] } }]), "Operação Inválida");
t("bloco com parede de id de porta", await cena(U.M, "g1", "c1", 0, cena1, [{ piso: "p1", bloco: 1,
  segmentos: { paredes: [{ id: "ds", a: [600, 0], b: [600, 200] }], portas: [] } }]), "Operação Inválida");
t("bloco fora da faixa", await cena(U.M, "g1", "c1", 0, cena1, [{ piso: "p1", bloco: 64, segmentos: {} }]), "Operação Inválida");
t("piso com id estranho", await cena(U.M, "g1", "c1", 0, { pisos: [{ id: "p 1" }] }), "Operação Inválida");
t("cena nova grava", await cena(U.M, "g1", "c1", 0, cena1, blocos1), { versao: 1, repetido: false });
t("versão velha da cena", (await mapa(U.C, "gravar_cena", [S, "g2", "c1", 0, J(cena1), "[]"])), { rows: undefined, erro: "Versão Mudou", detalhe: "1" });
const bloco0 = (await su("select segmentos from public.sala_cena_blocos where sala_id = $1 and cena_id = 'c1' and bloco = 0", [S]))[0].segmentos;
t("o bloco sai com os campos aceitos e o estado canônico", bloco0, { paredes: [{ id: "w1", a: [200, 0], b: [200, 200], tipo: "parede" },
  { id: "x9", a: [600, 0], b: [600, 200] }], portas: [{ id: "d1", a: [400, 0], b: [400, 200], estado: "fechada" }] });
t("os segmentos canônicos", (await su("select elemento, elemento_id, estado, secreta, bloqueia_mov, x1 from sala_interno.segmentos where sala_id = $1 and cena_id = 'c1' order by elemento_id", [S])),
  [{ elemento: "porta", elemento_id: "d1", estado: "fechada", secreta: false, bloqueia_mov: true, x1: 40000 },
    { elemento: "porta", elemento_id: "ds", estado: "fechada", secreta: true, bloqueia_mov: true, x1: 60000 },
    { elemento: "parede", elemento_id: "w1", estado: null, secreta: false, bloqueia_mov: true, x1: 20000 }]);
t("sala_cenas, só Mestres", [(await linhas(U.C, "select 1 from public.sala_cenas")).length, (await linhas(U.J1, "select 1 from public.sala_cenas")).length], [1, 0]);
t("o bloco, só com a concessão", (await linhas(U.J1, "select 1 from public.sala_cena_blocos")).length, 0);

const colocar = (conta, op, c, x, y, esc = false, cenaId = "c1", piso = "p1") => r0(conta, "colocar_token", [S, op, c, cenaId, piso, x, y, 0, esc]);
t("o jogador não põe token", await colocar(U.J1, "k1", "pj1", 100, 100), "Sem Permissão");
t("token de quem não existe", await colocar(U.M, "k1", "ninguem", 100, 100), "Combatente Ausente");
t("piso que não existe", await colocar(U.M, "k1", "pj1", 100, 100, false, "c1", "p9"), "Operação Inválida");
t("o Mestre põe pj1", await colocar(U.M, "k1", "pj1", 100, 100), { versao: 1, repetido: false });
await colocar(U.M, "k2", "orc", 300, 100);
await colocar(U.M, "k3", "lobo", 300, 150);
const vistaDe = async (conta) => (await linhas(conta, "select combatente, x, y from public.sala_vista_tokens where sala_id = $1 and x is not null order by combatente", [S]))
  .map((r) => [r.combatente, Number(r.x), Number(r.y)]);
t("quem controla vê o próprio token na hora", await vistaDe(U.J1), [["pj1", 100, 100]]);
t("o colega não vê nada sem projetor", await vistaDe(U.J2), []);
t("sala_tokens, só Mestres", [(await linhas(U.C, "select 1 from public.sala_tokens")).length, (await linhas(U.J1, "select 1 from public.sala_tokens")).length], [3, 0]);

const tok = async (c) => Number((await su("select versao from public.sala_tokens where sala_id = $1 and combatente = $2", [S, c]))[0].versao);
const mover = (conta, op, c, versao, x, y, caminho = null) => r0(conta, "mover_token", [S, op, c, versao, x, y, caminho == null ? null : J(caminho), null]);
doc = (await atual()).documento;
await lance(U.M, { opId: "L8", esperado: { versao: 8 }, documento: { ...doc, status: "planejando" } });
t("o colega não move o token alheio", await mover(U.J2, "m1", "pj1", 1, 150, 100), "Sem Permissão");
t("o espectador não move", await mover(U.E, "m1", "pj1", 1, 150, 100), "Sem Permissão");
t("a Oculta responde como ausente", await mover(U.J1, "m1", "orc", 1, 150, 100), "Combatente Ausente");
t("versão velha do token", await mover(U.J1, "m1", "pj1", 0, 150, 100), "Movido por Outra Pessoa");
t("a parede bloqueia o jogador", await mover(U.J1, "m1", "pj1", 1, 300, 50), "Caminho Bloqueado");
t("o caminho que contorna passa", await mover(U.J1, "m1", "pj1", 1, 300, 250, [[100, 300], [300, 300]]), { versao: 2, repetido: false });
t("repetir o m1 devolve o gravado", await mover(U.J1, "m1", "pj1", 9, 0, 0), { versao: 2, repetido: true });
t("o m1 de outra conta", await mover(U.J2, "m1", "pj1", 2, 0, 0), "Operação Repetida");
t("o Mestre atravessa a parede", await mover(U.M, "m2", "pj1", 2, 100, 100), { versao: 3, repetido: false });
t("a trilha de quem controlava", (await linhas(U.J1, "select op_id from public.sala_movimentos where sala_id = $1 order by em, op_id", [S])).map((r) => r.op_id), ["m1", "m2"]);
t("o colega não lê a trilha", (await linhas(U.J2, "select 1 from public.sala_movimentos")).length, 0);
t("a linha de vista anda com o token", await vistaDe(U.J1), [["pj1", 100, 100]]);

// Só na Vez e Com Aprovação, na luta (o modo vem do banco).
doc = (await atual()).documento;
await lance(U.M, { opId: "L9", esperado: { versao: 9 }, documento: { ...doc, status: "ativo", ativoId: "lobo", regras: { modo: "naVez", excecoes: {} } } });
t("Só na Vez fora da vez", await mover(U.J1, "m3", "pj1", 3, 150, 100), "Fora da Vez");
t("o Mestre move fora da vez", (await mover(U.M, "m3", "lobo", 1, 310, 150)).versao, 2);
doc = (await atual()).documento;
await lance(U.M, { opId: "L10", esperado: { versao: 10 }, documento: { ...doc, ativoId: "pj1" } });
t("Só na Vez na vez", (await mover(U.J1, "m4", "pj1", 3, 150, 100)).versao, 4);
doc = (await atual()).documento;
await lance(U.M, { opId: "L11", esperado: { versao: 11 }, documento: { ...doc, regras: { modo: "naVez", excecoes: { pj1: "aprovacao" } } } });
t("Com Aprovação recusa a chamada direta", await mover(U.J1, "m5", "pj1", 4, 160, 100), "Precisa de Aprovação");
t("a chamada direta não moveu", await tok("pj1"), 4);
const pedir = (conta, op, c, versao, x, y, caminho = null, custo = null, elevacao = null) => r0(conta, "pedir_movimento", [S, op, c, versao, x, y, caminho == null ? null : J(caminho), custo, elevacao]);
const responder = (conta, op, pedido, aceitar) => r0(conta, "responder_movimento", [S, op, pedido, aceitar]);
t("o Mestre não pede", await pedir(U.M, "pm0", "pj1", 4, 160, 100), "Sem Permissão");
t("pedido pela parede recusa já", await pedir(U.J1, "pm0", "pj1", 4, 300, 50), "Caminho Bloqueado");
t("pedido recusa custo negativo", await pedir(U.J1, "pm0", "pj1", 4, 160, 100, null, -1), "Operação Inválida");
t("o pedido grava sem mover", await pedir(U.J1, "pm1", "pj1", 4, 160, 100, null, 4.5, 3), { pedido: "pm1", repetido: false });
t("o pedido, quem pediu e os Mestres leem", [(await linhas(U.J1, "select 1 from public.sala_pedidos_movimento")).length,
  (await linhas(U.C, "select 1 from public.sala_pedidos_movimento")).length, (await linhas(U.J2, "select 1 from public.sala_pedidos_movimento")).length], [1, 1, 0]);
t("o jogador não responde", await responder(U.J1, "rm1", "pm1", true), "Sem Permissão");
t("o co-Mestre aceita e move", await responder(U.C, "rm1", "pm1", true), { estado: "aceito", versao: 5, repetido: false });
t("a trilha guarda quem pediu e quem aprovou", (await su("select autor, aprovado_por from public.sala_movimentos where sala_id = $1 and op_id = 'rm1'", [S]))[0],
  { autor: U.J1, aprovado_por: U.C });
t("a aprovação preserva custo e elevação na trilha", (await su(
  "select custo_m::text as custo, de ->> 'elevacao' as de, para ->> 'elevacao' as para from public.sala_movimentos where sala_id = $1 and op_id = 'rm1'", [S],
))[0], { custo: "4.5", de: "0", para: "3" });
t("o token recebe a elevação aprovada", (await su("select elevacao::text as altura from public.sala_tokens where sala_id = $1 and combatente = 'pj1'", [S]))[0].altura, "3");
t("responder de novo", await responder(U.M, "rm2", "pm1", true), "Pedido Respondido");
t("pedido que não existe", await responder(U.M, "rm3", "nada", true), "Pedido Ausente");
await pedir(U.J1, "pm2", "pj1", 5, 170, 100);
await mover(U.M, "m6", "pj1", 5, 165, 100);
t("o token mudou depois do pedido: desatualizado, sem mover", await responder(U.M, "rm4", "pm2", true),
  { estado: "desatualizado", motivo: "Pedido Desatualizado", repetido: false });
t("o pedido ficou desatualizado", (await su("select estado from public.sala_pedidos_movimento where sala_id = $1 and pedido_id = 'pm2'", [S]))[0].estado, "desatualizado");
t("e o token ficou onde estava", await tok("pj1"), 6);
await pedir(U.J1, "pm3", "pj1", 6, 175, 100);
await pedir(U.J1, "pm4", "pj1", 6, 180, 100);
t("o pedido novo desatualiza o anterior", (await su("select estado from public.sala_pedidos_movimento where sala_id = $1 and pedido_id = 'pm3'", [S]))[0].estado,
  "desatualizado");
t("o Mestre recusa", await responder(U.M, "rm5", "pm4", false), { estado: "recusado", repetido: false });
// Retomar com o pedido de movimento pendente do delegado.
await deleg(U.J1, "d9", "pj1", U.J2, "mover", "revogar");
t("o delegado pede", (await pedir(U.J2, "pm5", "pj1", 6, 185, 100)).pedido, "pm5");
await encerrar(U.J1, "e6", "pj1", "retomada");
t("retomar recusa o pedido de movimento", (await su("select estado, motivo from public.sala_pedidos_movimento where sala_id = $1 and pedido_id = 'pm5'", [S]))[0],
  { estado: "recusado", motivo: "Controle Retomado" });
t("o pedido recusado não move", await responder(U.M, "rm6", "pm5", true), "Pedido Respondido");

// A porta.
doc = (await atual()).documento;
await lance(U.M, { opId: "L12", esperado: { versao: 12 }, documento: { ...doc, status: "planejando", regras: { modo: "livre", excecoes: {} } } });
const porta = (conta, op, c, id, estado) => r0(conta, "abrir_porta", [S, op, c, "c1", "p1", id, estado]);
t("porta longe do token", await porta(U.J1, "a1", "pj1", "d1", "aberta"), "Operação Inválida");
await colocar(U.M, "k4", "pj1", 380, 100);
t("porta secreta responde como inexistente", await porta(U.J1, "a1", "pj1", "ds", "aberta"), "Operação Inválida");
t("porta que não existe", await porta(U.J1, "a1", "pj1", "dx", "aberta"), "Operação Inválida");
t("o jogador não tranca", await porta(U.J1, "a1", "pj1", "d1", "trancada"), "Sem Permissão");
t("o colega não abre com o token alheio", await porta(U.J2, "a1", "pj1", "d1", "aberta"), "Sem Permissão");
t("fechada, a porta bloqueia", await mover(U.J1, "m7", "pj1", await tok("pj1"), 450, 100), "Caminho Bloqueado");
t("o jogador abre a porta encostada", await porta(U.J1, "a1", "pj1", "d1", "aberta"), { estado: "aberta", repetido: false });
t("o bloco recebe o estado novo", (await su("select segmentos -> 'portas' -> 0 ->> 'estado' as e from public.sala_cena_blocos where sala_id = $1 and bloco = 0", [S]))[0].e, "aberta");
t("a cena canônica também", (await su("select dados #>> '{pisos,0,portas,0,estado}' as e, versao from public.sala_cenas where sala_id = $1", [S]))[0], { e: "aberta", versao: 2 });
t("aberta, passa", (await mover(U.J1, "m7", "pj1", await tok("pj1"), 450, 100)).repetido, false);
t("a porta secreta segue bloqueando", await mover(U.J1, "m8", "pj1", await tok("pj1"), 650, 100), "Caminho Bloqueado");
t("o Mestre tranca", (await porta(U.M, "a2", null, "d1", "trancada")).estado, "trancada");
t("trancada, o jogador não abre", await porta(U.J1, "a3", "pj1", "d1", "aberta"), "Sem Permissão");

/* ---------------------------------------------------------------- os casos de segmento no SQL e em mover_token */

for (const [i, c] of SEGMENTOS.casos.entries()) {
  const P = (p) => p.map((v) => Math.round(v * 100));
  const [ax, ay] = P(c.caminho.a);
  const [bx, by] = P(c.caminho.b);
  const [cx, cy] = P(c.segmento.a);
  const [dx, dy] = P(c.segmento.b);
  const cruza = (await su("select sala_interno.cruza($1,$2,$3,$4,$5,$6,$7,$8) as r", [ax, ay, bx, by, cx, cy, dx, dy]))[0].r;
  t(`SQL cruza: ${c.nome}`, cruza, c.cruza);
  const bloqueio = (await su("select sala_interno.bloqueio($1::jsonb) as r", [J(c.segmento)]))[0].r;
  t(`SQL bloqueia: ${c.nome}`, cruza ? bloqueio : { movimento: false, visao: "nao", luz: "nao" }, c.bloqueia);
  // Em mover_token: uma cena por caso, o token na ponta a, o jogador move até a ponta b.
  const el = c.segmento.elemento === "porta"
    ? { paredes: [], portas: [{ id: "s", a: c.segmento.a, b: c.segmento.b, estado: c.segmento.estado, secreta: c.segmento.secreta }] }
    : { paredes: [{ id: "s", a: c.segmento.a, b: c.segmento.b, tipo: c.segmento.tipo, ...(c.segmento.bloqueia ? { bloqueia: c.segmento.bloqueia } : {}) }], portas: [] };
  await cena(U.M, `gk${i}`, `caso${i}`, 0, { pisos: [{ id: "p", ...el }] });
  await colocar(U.M, `kk${i}`, "pj1", c.caminho.a[0], c.caminho.a[1], false, `caso${i}`, "p");
  const r = await mover(U.J1, `mk${i}`, "pj1", await tok("pj1"), c.caminho.b[0], c.caminho.b[1]);
  t(`mover_token: ${c.nome}`, r === "Caminho Bloqueado", c.cruza && c.bloqueia.movimento);
}
await colocar(U.M, "k5", "pj1", 100, 100);

/* ---------------------------------------------------------------- o projetor e as vistas */

const assumir = (conta, aparelho, alg) => r0(conta, "assumir_projetor", [S, aparelho, alg]);
t("o jogador não projeta", await assumir(U.J1, "a1", 1), "Sem Permissão");
t("algoritmo velho", await assumir(U.M, "a1", 0), "Atualize a Página");
const mand = await assumir(U.M, "a1", 1);
t("o Mestre assume o mandato", mand?.mandato, true);
t("o outro aparelho fica de reserva", (await assumir(U.C, "a2", 1))?.mandato, false);
t("renovar devolve a versão canônica", (await assumir(U.M, "a1", 1))?.versaoCanonica,
  Number((await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0].versao));
const canon = async () => Number((await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0].versao);
const epoca = async (conta) => Number((await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]))[0].epoca_vista);
const vistas = (conta, aparelho, versao, lote) => r0(conta, "gravar_vistas", [S, aparelho, versao, J(lote)]);
await linhas(U.M, "select public.registrar_midia($1,'md1',$2,'image/webp',1000,$3,64,64)", [S, "a".repeat(64), `${S}/retratos/${"a".repeat(64)}.webp`]);
const itemJ1 = async (tokens, extra = {}) => ({ conta: U.J1, cenaId: "c1", piso: "p1", epoca: await epoca(U.J1),
  area: { poligono: [[0, 0], [500, 0], [500, 500]] }, tokens, blocos: [0], ...extra });
const tk = (id, x, y, retrato = null) => ({ combatenteId: id, x, y, elevacao: 0, nome: "qualquer", barra: "inteira", retrato });
t("sem mandato", await vistas(U.C, "a2", await canon(), []), "Sem Permissão");
t("versão canônica velha", await vistas(U.M, "a1", (await canon()) - 1, []), "Vista Velha");
const lote1 = [await itemJ1([tk("pj1", 100, 100), tk("orc", 300, 100), tk("lobo", 1, 1, "a".repeat(64))]),
  { conta: U.E, cenaId: "c1", piso: "p1", epoca: 99, area: null, tokens: [], blocos: [] }];
t("o lote grava e recusa a época velha", await vistas(U.M, "a1", await canon(), lote1),
  { gravadas: 1, recusadas: [{ conta: U.E, cenaId: "c1", piso: "p1", motivo: "Vista Velha" }] });
const vistaCompleta = async (conta) => (await linhas(conta, "select combatente, x, nome, barra, retrato from public.sala_vista_tokens where sala_id = $1 and x is not null order by combatente", [S]));
t("o banco corta a Oculta, põe a posição canônica, o nome e a faixa", await vistaCompleta(U.J1),
  [{ combatente: "lobo", x: "310", nome: "Lobo Cinzento", barra: "acima_da_metade", retrato: "a".repeat(64) },
    { combatente: "pj1", x: "100", nome: "Lia", barra: null, retrato: null }]);
t("o colega não lê a vista de J1", await vistaCompleta(U.J2), []);
t("J1 lê a própria área", (await linhas(U.J1, "select area from public.sala_vista_area where sala_id = $1", [S]))[0]?.area?.poligono?.length, 3);
t("J1 lê o bloco concedido", (await linhas(U.J1, "select bloco from public.sala_cena_blocos where sala_id = $1", [S])).map((r) => r.bloco), [0]);
t("a geometria do bloco nunca traz a porta secreta", J((await linhas(U.J1, "select segmentos from public.sala_cena_blocos", []))[0]?.segmentos).includes("\"ds\""), false);
const retratoLobo = `retratos/${"a".repeat(64)}.webp`;
const caminhos = ["c1/p1/0.webp", "c1/p1/1.webp", retratoLobo].map((nome) => `${S}/${nome}`);
const objetos = async (conta) => (await linhas(conta, `
  select nome from unnest($1::text[]) as caminho(nome)
  where sala_interno.pode_ler_midia(nome) order by nome`, [caminhos])).map((r) => r.nome.replace(`${S}/`, ""));
const podeGravarMidia = async (conta, nome) => (await linhas(conta,
  "select sala_interno.pode_gravar_midia($1) as permitido", [`${S}/${nome}`]))[0]?.permitido;
t("mídia: J1 tem acesso ao bloco concedido e ao retrato na vista", await objetos(U.J1), ["c1/p1/0.webp", retratoLobo]);
t("mídia: o colega não tem concessão", await objetos(U.J2), []);
t("mídia: o Mestre tem acesso aos três objetos", (await objetos(U.C)).length, 3);
t("mídia: o jogador não grava", await podeGravarMidia(U.J1, "c1/p1/2.webp"), false);
t("mídia: o Mestre grava", await podeGravarMidia(U.M, "c1/p1/2.webp"), true);
t("mídia: caminho inválido é recusado para o Mestre", await podeGravarMidia(U.M, "../x.webp"), false);
await colocar(U.M, "k6", "lobo", 310, 150, true);
t("Esconder no Mapa tira da vista na hora", (await vistaCompleta(U.J1)).map((r) => r.combatente), ["pj1"]);
t("e o retrato perde a autorização de leitura", (await objetos(U.J1)).includes(retratoLobo), false);
await colocar(U.M, "k7", "lobo", 310, 150, false);
await vistas(U.M, "a1", await canon(), [await itemJ1([tk("pj1", 100, 100), tk("lobo", 1, 1)])]);
t("de volta à vista", (await vistaCompleta(U.J1)).map((r) => r.combatente), ["lobo", "pj1"]);
await vistas(U.M, "a1", await canon(), [await itemJ1([tk("pj1", 100, 100)], { blocos: [] })]);
t("o token que saiu da vista fica com posição nula, sem apagar a linha", (await su("select x from public.sala_vista_tokens where sala_id = $1 and conta = $2 and combatente = 'lobo'", [S, U.J1]))[0], { x: null });
t("a concessão que saiu é apagada", (await linhas(U.J1, "select 1 from public.sala_cena_blocos")).length, 0);
await vistas(U.M, "a1", await canon(), [await itemJ1([tk("pj1", 100, 100), tk("lobo", 1, 1)])]);
// A barra da Sala é uma faixa. O mapa só pode completar os PV pela ficha autorizada.
for (const escopo of ["moverEAgir", "mover"]) {
  const agir = escopo === "moverEAgir";
  t("delegar Oculta no mapa " + escopo, (await deleg(U.M, "dar-" + escopo, "orc", U.J2, escopo, "revogar")).erro, undefined);
  const orcNaVista = async (conta) => (await vistaCompleta(conta)).find((r) => r.combatente === "orc");
  t("nenhuma faixa de uma delegação anterior " + escopo, (await orcNaVista(U.J2))?.barra, null);
  const item = { conta: U.J2, cenaId: "c1", piso: "p1", epoca: await epoca(U.J2),
    area: { poligono: [] }, tokens: [tk("orc", 1, 1)], blocos: [0] };
  const espectador = { ...item, conta: U.E, epoca: await epoca(U.E), area: null, blocos: [] };
  t("projetar delegação " + escopo, (await vistas(U.M, "a1", await canon(), [item, espectador])).gravadas, 2);
  t("posição e faixa " + escopo, await orcNaVista(U.J2),
    { combatente: "orc", x: "300", nome: "Orc", barra: agir ? "ate_a_metade" : null, retrato: null });
  t("sessão com PV só para agir " + escopo, await linhas(U.J2,
    "select dados -> 'pv' as pv from public.sala_fichas where sala_id = $1 and combatente = 'orc' and parte = 'sessao'", [S]), agir ? [{ pv: 20 }] : []);
  t("ninguém mais recebe a Oculta " + escopo, [await orcNaVista(U.E), await orcNaVista(U.J1)], [undefined, undefined]);
  t("revogar no mapa " + escopo, (await encerrar(U.M, "tirar-" + escopo, "orc", "revogada")).rows?.[0]?.r?.encerrada, true);
  t("sem linha, área, mídia ou ficha após revogar " + escopo, await linhas(U.J2,
    "select 1 from public.sala_vista_tokens where combatente='orc' union all select 1 from public.sala_vista_area " +
    "union all select 1 from public.sala_cena_blocos union all select 1 from public.sala_fichas where combatente='orc'"), []);
  t("lote da época antiga não devolve o acesso " + escopo, (await vistas(U.M, "a1", await canon(), [item])).gravadas, 0);
}
t("mandato vencido", (await su("update public.sala_projetor set vence_em = now() - interval '1 second' where sala_id = $1", [S]),
  await vistas(U.M, "a1", await canon(), [])), "Sem Permissão");
t("vencido, outro aparelho assume", (await assumir(U.C, "a2", 1))?.mandato, true);

/* ---------------------------------------------------------------- desenhos, materiais, mídia e extensões */

const desenho = (conta, op, id, dados, publico = "todos", piso = "p1") => r0(conta, "gravar_desenho", [S, op, id, "c1", piso, J(dados), J(publico)]);
t("J1 desenha no piso em que tem área", await desenho(U.J1, "w1", "dj1", { forma: "linha" }), { versao: 1, repetido: false });
t("o colega sem área não desenha", await desenho(U.J2, "w2", "dj2", { forma: "linha" }), "Sem Permissão");
t("o espectador não desenha", await desenho(U.E, "w2", "dj2", { forma: "linha" }), "Sem Permissão");
t("o jogador não desenha na camada do Mestre", await desenho(U.J1, "w2", "dj2", { camada: "mestre" }), "Sem Permissão");
t("o colega não lê o desenho sem área no piso", (await linhas(U.J2, "select 1 from public.sala_desenhos")).length, 0);
t("o colega não mexe no desenho alheio", await r0(U.J2, "apagar_desenho", [S, "w3", "dj1"]), "Sem Permissão");
await desenho(U.M, "w4", "dm1", { camada: "mestre" });
t("a camada do Mestre, só Mestres", [(await linhas(U.J1, "select desenho_id from public.sala_desenhos order by desenho_id")).map((r) => r.desenho_id),
  (await linhas(U.C, "select desenho_id from public.sala_desenhos order by desenho_id")).map((r) => r.desenho_id)], [["dj1"], ["dj1", "dm1"]]);
t("apagar é marcar, e o conteúdo sai", (await r0(U.J1, "apagar_desenho", [S, "w5", "dj1"]),
  (await su("select apagado, dados from public.sala_desenhos where sala_id = $1 and desenho_id = 'dj1'", [S]))[0]), { apagado: true, dados: {} });
{
  // Os tetos de texto, os mesmos do editor (LIMITES_DE_EDICAO, A34). O limite exato entra, e um a mais não, com ou sem tipo.
  const L = (await import("../src/systems/afty/encontros/vtt/ferramentas/edicao.js")).LIMITES_DE_EDICAO;
  const x = (n) => "ã".repeat(n);
  const cabe = { tipo: "nota", titulo: x(L.tituloDaNota), texto: x(L.textoDaNota) };
  const material = (o, id, dados) => r0(U.M, "mostrar_material", [S, o, id, J(dados), J([U.M])]);
  t("nota e material no limite exato entram", [(await desenho(U.M, "tx1", "tx1", cabe, "todos"))?.repetido, (await material("tx2", "tx2", cabe))?.repetido], [false, false]);
  for (const [nome, dados] of [["título", { ...cabe, titulo: x(L.tituloDaNota + 1) }], ["texto", { ...cabe, texto: x(L.textoDaNota + 1) }], ["texto sem tipo", { texto: x(L.textoDaNota + 1) }]]) {
    t(`${nome} acima do limite não entra`, [await desenho(U.J1, "tx3", "tx3", dados), await material("tx4", "tx4", dados)], ["Operação Grande Demais", "Operação Grande Demais"]);
  }
  await su("delete from public.sala_desenhos where sala_id = $1 and desenho_id = 'tx1'", [S]);
  await su("delete from public.sala_materiais where sala_id = $1 and material_id = 'tx2'", [S]);
}
t("material só para J1", await r0(U.M, "mostrar_material", [S, "mt1", "carta", J({ midia: "b".repeat(64) }), J([U.J1])]), { materialId: "carta", repetido: false });
t("material: J1 lê, o colega não", [(await linhas(U.J1, "select 1 from public.sala_materiais")).length, (await linhas(U.J2, "select 1 from public.sala_materiais")).length], [1, 0]);
t("o jogador não mostra material", await r0(U.J1, "mostrar_material", [S, "mt2", "x", "{}", J("todos")]), "Sem Permissão");
t("público estranho", await r0(U.M, "mostrar_material", [S, "mt2", "x", "{}", J("mestre")]), "Operação Inválida");
t("mídia: o jogador não registra", await r0(U.J1, "registrar_midia", [S, "md2", "c".repeat(64), "image/webp", 10, `${S}/c1/p1/3.webp`, null, null]), "Sem Permissão");
t("mídia: sha diferente do caminho", await r0(U.M, "registrar_midia", [S, "md2", "c".repeat(64), "image/webp", 10, `${S}/retratos/${"d".repeat(64)}.webp`, null, null]),
  "Operação Inválida");
t("mídia: caminho de outra Sala", await r0(U.M, "registrar_midia", [S, "md2", "c".repeat(64), "image/webp", 10, `${S1}/c1/p1/3.webp`, null, null]), "Operação Inválida");
t("mídia: o teto por arquivo", await r0(U.M, "registrar_midia", [S, "md2", "c".repeat(64), "image/webp", 524289, `${S}/c1/p1/3.webp`, null, null]), "Imagem Grande Demais");
await su("update sala_interno.tetos set midia_sala_bytes = 9");
t("mídia: a cota da Sala", await r0(U.M, "registrar_midia", [S, "md2", "c".repeat(64), "image/webp", 10, `${S}/c1/p1/3.webp`, null, null]), "Sala Sem Espaço");
await su("update sala_interno.tetos set midia_sala_bytes = 41943040");
await r0(U.M, "registrar_midia", [S, "md3", "e".repeat(64), "image/webp", 5000, `${S}/c1/p1/0.webp`, 512, 512]);
t("mídia: só Mestres leem", [(await linhas(U.C, "select 1 from public.sala_midia")).length, (await linhas(U.J1, "select 1 from public.sala_midia")).length], [2, 0]);
await r0(U.M, "ativar_extensao", [S, "x1", "dados_extra", J({ nome: "Extra" }), J({ gabaritos: [] }), J({ macros: ["segredo"] })]);
t("extensão: o membro lê o manifesto, não o conteúdo do Mestre", [(await linhas(U.E, "select manifesto from public.sala_extensoes"))[0]?.manifesto,
  (await linhas(U.E, "select 1 from public.sala_extensoes_mestre")).length, (await linhas(U.C, "select 1 from public.sala_extensoes_mestre")).length],
[{ nome: "Extra" }, 0, 1]);
await r0(U.M, "desativar_extensao", [S, "x2", "dados_extra"]);
t("extensão desativada some para o membro", (await linhas(U.E, "select 1 from public.sala_extensoes")).length, 0);

/* ---------------------------------------------------------------- épocas e tópicos */

const sala = async () => (await su("select epoca_mestres, epoca_todos from public.salas where id = $1", [S]))[0];
const ouve = async (conta, topico) => (await linhas(conta, "select sala_interno.pode_ouvir($1) as r", [topico]))[0]?.r;
const tMestres = (ep) => `sala:${S}:mestres:${ep}`;
const tTodos = (ep) => `sala:${S}:todos:${ep}`;
const tConta = (c, ep) => `sala:${S}:p:${c}:${ep}`;
t("o co-Mestre ouve o tópico dos Mestres", await ouve(U.C, tMestres(1)), true);
t("o jogador não", await ouve(U.J1, tMestres(1)), false);
t("a época errada não", await ouve(U.C, tMestres(2)), false);
t("o espectador ouve o de todos", await ouve(U.E, tTodos(1)), true);
t("J1 ouve o próprio na época atual", await ouve(U.J1, tConta(U.J1, await epoca(U.J1))), true);
t("J1 não ouve o do colega", await ouve(U.J1, tConta(U.J2, await epoca(U.J2))), false);
t("J1 não ouve o próprio na época velha", await ouve(U.J1, tConta(U.J1, (await epoca(U.J1)) - 1)), false);
t("a política de leitura do Broadcast", (await linhas(U.C, "select count(*)::int as n from realtime.messages", [], { topico: tMestres(1) }))[0].n, 0);
t("ninguém envia direto ao tópico com época", /row-level security/.test(await erro(U.C,
  "insert into realtime.messages (topic, extension, payload) values ($1, 'broadcast', '{}')", [tMestres(1)], { topico: tMestres(1) })), true);
const emitir = (conta, publico, para, evento, dados = {}) => como(conta, "select public.emitir($1,$2,$3,$4,$5::jsonb) as r", [S, publico, para, evento, J(dados)]);
t("o Mestre emite aos Mestres", (await emitir(U.M, "mestres", null, "arrasto", { x: 1 })).rows?.[0]?.r, { enviado: true });
t("o jogador pede ping", (await emitir(U.J1, "mestres", null, "ping", { x: 2 })).rows?.[0]?.r, { enviado: true });
t("o jogador não arrasta para os Mestres", (await emitir(U.J1, "mestres", null, "arrasto")).erro, "Sem Permissão");
t("o jogador não emite a todos", (await emitir(U.J1, "todos", null, "camera")).erro, "Sem Permissão");
t("o Mestre emite a uma conta, na época dela", (await emitir(U.M, "conta", U.J1, "camera")).erro, undefined);
t("emitir a quem não é membro", (await emitir(U.M, "conta", U.N, "camera")).erro, "Membro Ausente");
t("payload grande", (await emitir(U.M, "todos", null, "x", { s: "z".repeat(9000) })).erro, "Operação Grande Demais");
// O Realtime entrega ao canal só as mensagens do tópico dele: a política decide se o canal pode ouvir.
t("o leitor do tópico vê a mensagem", (await linhas(U.C, "select event from realtime.messages where topic = $1 order by id", [tMestres(1)], { topico: tMestres(1) }))
  .map((r) => r.event),
  ["arrasto", "ping"]);
const topicoVelho = tMestres((await sala()).epoca_mestres);
await linhas(U.M, "select public.promover_mestre($1,$2,false)", [S, U.C]);
t("rebaixar sobe a época dos Mestres", (await sala()).epoca_mestres, 2);
t("o rebaixado não ouve mais nem o tópico velho", await ouve(U.C, topicoVelho), false);
t("o rebaixado perde as tabelas canônicas na hora", [(await linhas(U.C, "select 1 from public.sala_encontro")).length,
  (await linhas(U.C, "select 1 from public.sala_tokens")).length, (await linhas(U.C, "select 1 from public.sala_cenas")).length], [0, 0, 0]);
const antes = Number((await su("select count(*) as n from realtime.messages where topic = $1", [topicoVelho]))[0].n);
await emitir(U.M, "mestres", null, "arrasto", { x: 3 });
t("nada novo pelo tópico velho", Number((await su("select count(*) as n from realtime.messages where topic = $1", [topicoVelho]))[0].n), antes);
t("o envio vai ao tópico novo", (await su("select topic from realtime.messages order by id desc limit 1"))[0].topic, tMestres(2));
t("e o rebaixado não ouve o novo", await ouve(U.C, tMestres(2)), false);
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
// Remover membro: delegação, pedidos, época da conta e as dos tópicos.
await deleg(U.J1, "d10", "pj1", U.J2, "mover", "revogar");
await vistas(U.C, "a2", await canon(), [{ conta: U.J2, cenaId: "c1", piso: "p1", epoca: await epoca(U.J2), area: { poligono: [] }, tokens: [tk("lobo", 0, 0)], blocos: [0] }]);
t("antes de remover, J2 vê", [(await vistaCompleta(U.J2)).map((r) => r.combatente), (await linhas(U.J2, "select 1 from public.sala_cena_blocos")).length], [["lobo", "pj1"], 1]);
const epJ2 = await epoca(U.J2);
const salaAntes = await sala();
await linhas(U.M, "select public.remover_membro($1,$2)", [S, U.J2]);
t("remover sobe a época da conta (e a delegação encerrada sobe de novo)", (await epoca(U.J2)) > epJ2, true);
t("e as dos tópicos", await sala(), { epoca_mestres: salaAntes.epoca_mestres + 1, epoca_todos: salaAntes.epoca_todos + 1 });
t("a delegação do removido acaba", (await su("select motivo from public.sala_delegacoes where sala_id = $1 and op_id = 'd10'", [S]))[0].motivo, "revogada");
t("o removido não lê vista, área nem bloco", [(await linhas(U.J2, "select 1 from public.sala_vista_tokens")).length,
  (await linhas(U.J2, "select 1 from public.sala_vista_area")).length, (await linhas(U.J2, "select 1 from public.sala_cena_blocos")).length], [0, 0, 0]);
t("as linhas velhas ficam, mas com a época velha", Number((await su("select count(*) as n from public.sala_vista_tokens where sala_id = $1 and conta = $2 and epoca = $3", [S, U.J2, epJ2]))[0].n) > 0, true);
t("J1 segue vendo o próprio token na época dele", (await vistaDe(U.J1)).map((r) => r[0]).includes("pj1"), true);
// Encerrar delegação sobe a época do delegado, e a linha de vista que ele só tinha pelo token some.
t("o J2 voltaria? removido não volta", (await entrar(U.J2, "abcd")).erro, "Removido da Sala");

/* ---------------------------------------------------------------- retirar o próprio personagem */

await lance(U.M, { opId: "L13", esperado: { versao: 13 }, documento: { ...(await atual()).documento, status: "ativo", ativoId: "pj1" } });
t("o Mestre não retira pelo atalho do jogador", (await como(U.M, "select public.retirar_personagem($1,'R0','pj1')", [S])).erro, "Sem Permissão");
const ret = await como(U.J1, "select public.retirar_personagem($1,'R1','pj1') as r", [S]);
t("o dono retira o próprio personagem", ret.rows?.[0]?.r, { versao: 15, combatente: "pj1", repetido: false });
t("repetir o R1", (await como(U.J1, "select public.retirar_personagem($1,'R1','pj1') as r", [S])).rows?.[0]?.r?.repetido, true);
t("quem estava na vez deixa a vez vazia", (await atual()).documento.ativoId, null);
t("saiu do resumo e da ordem", [(await su("select count(*)::int as n from public.sala_resumos where sala_id = $1 and combatente = 'pj1'", [S]))[0].n,
  (await su("select ordem from public.sala_ordem_mestre where sala_id = $1", [S]))[0].ordem.includes("pj1")], [0, false]);
t("o evento saiu", (await su("select dados ->> 'id' as id from public.sala_operacoes where sala_id = $1 and dados ->> 'evento' = 'saiu'", [S]))[0].id, "R1:saiu:0");
t("e o lance velho do Mestre recusa", (await lance(U.M, { opId: "L14", esperado: { versao: 14 }, documento: (await atual()).documento })).erro, "Versão Mudou");

/* ---------------------------------------------------------------- fechar com a luta no meio, recuperar */

t("o co-Mestre fecha com a luta no meio", await erro(U.C, "select public.fechar_sala($1)", [S]), "Luta em Andamento");
doc = (await atual()).documento;
await lance(U.C, { opId: "L15", esperado: { versao: 15 }, documento: { ...doc, status: "finalizado", ativoId: null }, eventos: [{ tipo: "encerrar" }] });
t("o ENCERRAR marca o Finalizado", (await su("select finalizado_por, finalizado_em is not null as f from public.sala_encontro where sala_id = $1", [S]))[0],
  { finalizado_por: "lance", f: true });
t("o co-Mestre fecha, com o criador ausente", await erro(U.C, "select public.fechar_sala($1)", [S]), null);
t("lance depois do fechamento", (await lance(U.M, { opId: "L16", esperado: { versao: 16 }, documento: doc })).erro, "Sala Fechada");
t("as fichas dos jogadores saíram, as do Mestre ficaram", (await su("select combatente from public.sala_fichas where sala_id = $1 and parte = 'ficha' order by combatente", [S]))
  .map((r) => r.combatente), ["lobo", "orc"]);
t("o mandato do projetor vence ao fechar", (await su("select vence_em <= now() as v from public.sala_projetor where sala_id = $1", [S]))[0].v, true);
t("o co-Mestre não recupera", await erro(U.C, "select public.recuperar_encontro($1)", [S]), "Sala Ausente");
t("o jogador não recupera", await erro(U.J1, "select public.recuperar_encontro($1)", [S]), "Sala Ausente");
const rec = await um(U.M, "select public.recuperar_encontro($1) as r", [S]);
t("a recuperação traz o Finalizado", [rec?.documento?.status, rec?.versao, rec?.finalizadoPor, rec?.encerrarPendente], ["finalizado", 16, "lance", false]);
t("as cópias de criatura", rec?.fichas?.map((f) => `${f.combatente}/${f.parte}`), ["lobo/ficha", "orc/ficha", "orc/sessao"]);
t("a chave do VTT com as posições finais", [rec?.chaveVtt?.versao, rec?.chaveVtt?.movimento?.modo, Object.keys(rec?.chaveVtt?.tokens ?? {}).sort(),
  Number(rec?.chaveVtt?.tokens?.lobo?.x)], [1, "livre", ["lobo", "orc"], 310]);
t("as cenas e a mídia", [rec?.cenas?.map((c) => c.cenaId).includes("c1"), rec?.midia?.length], [true, 2]);
t("recuperar não enfileira", (await su("select count(*)::int as n from sala_interno.fila_apagar_midia where sala_id = $1", [S]))[0].n, 0);
t("confirmar é só do criador", await erro(U.C, "select public.confirmar_recuperacao($1)", [S]), "Sala Ausente");
// O que subiu ao R2 (midia_pode_enviar, do sala-midia.sql, é quem escreve aqui).
const subiu = (sala) => su("insert into sala_interno.midia_no_r2 (caminho, sala_id, dono, bytes) select m.caminho, m.sala_id, s.dono, m.bytes from public.sala_midia m join public.salas s on s.id = m.sala_id where s.id = $1", [sala]);
await subiu(S);
await linhas(U.M, "select public.confirmar_recuperacao($1)", [S]);
await linhas(U.M, "select public.confirmar_recuperacao($1)", [S]);
const fila = await su("select caminho, tipo, motivo from sala_interno.fila_apagar_midia where sala_id = $1 order by caminho", [S]);
t("confirmar põe a mídia na fila, uma vez", fila.map((f) => [f.caminho.replace(S, "S"), f.tipo, f.motivo]),
  [["S/", "prefixo", "recuperada"]]);
t("recuperada_em gravado", (await su("select recuperada_em is not null as r from public.salas where id = $1", [S]))[0].r, true);

/* ---------------------------------------------------------------- a varredura */

const [s4] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa Parada',2)");
const S4 = s4.sala_id;
await lance(U.M, { opId: "V1", esperado: { versao: 0 }, documento: docDe([orc], { status: "ativo", ativoId: "orc" }) }, S4);
await linhas(U.M, "select public.registrar_midia($1,'vm1',$2,'image/webp',100,$3,null,null)", [S4, "f".repeat(64), `${S4}/c9/p/0.webp`]);
await subiu(S4);
await su("update sala_interno.tetos set salas_permanentes = false");
await su("update public.salas set ultima_atividade = now() - interval '7 hours' where id = $1", [S4]);
await su("select sala_interno.varrer(true)");
t("a varredura fecha a parada com o Finalizado e o ENCERRAR pendente",
  (await su("select s.status, e.finalizado_por, e.encerrar_pendente from public.salas s join public.sala_encontro e on e.sala_id = s.id where s.id = $1", [S4]))[0],
  { status: "fechada", finalizado_por: "varredura", encerrar_pendente: true });
const rec4 = await um(U.M, "select public.recuperar_encontro($1) as r", [S4]);
t("a recuperação conta que o ENCERRAR roda uma vez", [rec4?.encerrarPendente, rec4?.documento?.status], [true, "ativo"]);
await su("update public.salas set fechada_em = now() - interval '15 days' where id in ($1, $2)", [S4, S]);
await su("select sala_interno.varrer(true)");
t("a Sala abandonada saiu", (await su("select count(*)::int as n from public.salas where id = $1", [S4]))[0].n, 0);
t("a mídia dela ficou na fila, sem a Sala", (await su("select caminho, motivo from sala_interno.fila_apagar_midia where sala_id = $1 order by caminho", [S4]))
  .map((f) => [f.caminho.replace(S4, "S"), f.motivo]), [["S/", "janela"]]);
t("a recuperada não entra de novo na fila", (await su("select count(*)::int as n from sala_interno.fila_apagar_midia where sala_id = $1 and motivo = 'janela'", [S]))[0].n, 0);

/* ---------------------------------------------------------------- privilégios, publicação e RLS */

const NOVAS = ["sala_encontro", "sala_cenas", "sala_cena_blocos", "sala_tokens", "sala_nevoa", "sala_vista_tokens", "sala_vista_area",
  "sala_acesso_blocos", "sala_projetor", "sala_desenhos", "sala_materiais", "sala_extensoes", "sala_extensoes_mestre", "sala_delegacoes",
  "sala_pedidos_movimento", "sala_movimentos", "sala_midia"];
const publicadas = (await su("select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public'")).map((r) => r.tablename);
t("as tabelas novas na publicação", NOVAS.filter((n) => !publicadas.includes(n)), []);
t("a memória explorada fica fora da publicação", publicadas.includes("sala_memorias"), false);
t("a publicação segue sem delete", (await su("select pubdelete from pg_publication where pubname = 'supabase_realtime'"))[0].pubdelete, false);
t("RLS em toda tabela nova", (await su(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'sala_interno') and c.relkind = 'r' and not c.relrowsecurity`)).map((r) => r.relname), []);
for (const n of [...NOVAS, "sala_memorias"]) {
  t(`anon não lê ${n}`, /permission denied/.test(await erro(null, `select 1 from public.${n}`)), true);
  t(`ninguém escreve em ${n}`, /permission denied/.test(await erro(U.M, `delete from public.${n}`)), true);
}
t("anon não chama as RPCs novas", /permission denied/.test(await erro(null, "select public.gravar_encontro(null, '{}'::jsonb)")), true);
t("anon não emite", /permission denied/.test(await erro(null, "select public.emitir(null,'todos',null,'x','{}'::jsonb)")), true);
t("ninguém lê as internas", /permission denied/.test(await erro(U.M, "select 1 from sala_interno.lances")), true);
t("ninguém chama a interna do lance", /permission denied/.test(await erro(U.M, "select sala_interno.aplicar_documento(null,null,null,null,null,null,null)")), true);
t("uma assinatura só de criar_sala e entrar_na_sala", (await su("select proname, count(*)::int as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and proname in ('criar_sala','entrar_na_sala','gravar_operacao') group by proname order by proname")),
  [{ proname: "criar_sala", n: 1 }, { proname: "entrar_na_sala", n: 1 }, { proname: "gravar_operacao", n: 1 }]);
t("D-04: nenhum bucket ou política da Sala no Supabase Storage", await su(`
  select (select count(*)::int from storage.buckets where id = 'sala-midia') as buckets,
    (select count(*)::int from pg_policies where schemaname = 'storage' and policyname like 'sala-midia%') as politicas`),
  [{ buckets: 0, politicas: 0 }]);

/* ---------------------------------------------------------------- colar por cima do banco de hoje */
// O autor cola sobre o banco que já tem o SQL antigo e Salas abertas, e o site no ar segue chamando as
// RPCs antigas com os nomes de argumento do src/nuvem/sala-rede.js. O SQL antigo é o salas.sql até o
// cabeçalho do bloco do modelo 2.

const corte = SQL.lastIndexOf("\n-- ====", SQL.indexOf("-- VTT DOS ENCONTROS: O MODELO 2 DA SALA"));
const db2 = new PGlite({ extensions: { pgcrypto } });
await db2.exec(SUPABASE);
await db2.query(USUARIOS, CONTAS);
await db2.exec(SQL.slice(0, corte));
const em2 = { base: db2 };
t("o SQL antigo não tem o modelo 2", (await db2.query("select count(*)::int as n from pg_proc where proname = 'gravar_encontro'")).rows[0].n, 0);
const salaAntiga = (await como(U.M, "select * from public.criar_sala(p_grupo => 'site', p_senha => 'abcd', p_nome => 'Antiga')", [], em2)).rows[0];
t("Sala aberta no SQL antigo", !!salaAntiga?.sala_id, true);
t("jogador entra no SQL antigo", (await como(U.J1, "select * from public.entrar_na_sala(p_codigo => $1, p_senha => 'abcd', p_papel => 'jogador')",
  [salaAntiga.codigo], em2)).rows[0]?.erro ?? null, null);
t("operação no SQL antigo", !!(await como(U.M, "select * from public.gravar_operacao(p_sala => $1, p_especie => 'chat', p_dados => $2::jsonb, p_escondida => false)",
  [salaAntiga.sala_id, J({ id: "c1", texto: "Oi" })], em2)).rows[0]?.id, true);
const avisos2 = [];
await db2.exec(SQL, { onNotice: (n) => avisos2.push(n.message) });
ok++;
t("colar por cima: nenhum aviso de Realtime", avisos2.filter((a) => /^(Sem |Não deu)/.test(a) && !/pg_cron/.test(a)), []);
t("a Sala aberta segue no modelo 1, com as épocas em 1",
  (await db2.query("select modelo, recuperada_em, epoca_mestres, epoca_todos from public.salas where id = $1", [salaAntiga.sala_id])).rows[0],
  { modelo: 1, recuperada_em: null, epoca_mestres: 1, epoca_todos: 1 });
t("os membros e a operação seguem", (await db2.query(`select (select count(*)::int from public.sala_membros where sala_id = $1) as membros,
  (select count(*)::int from public.sala_operacoes where sala_id = $1) as ops`, [salaAntiga.sala_id])).rows[0], { membros: 2, ops: 1 });
const chat2 = await como(U.M, "select * from public.gravar_operacao(p_sala => $1, p_especie => 'chat', p_dados => $2::jsonb, p_escondida => false)",
  [salaAntiga.sala_id, J({ id: "c2", texto: "Oi de novo" })], em2);
t("o cliente no ar grava operação na Sala antiga", [!!chat2.rows?.[0]?.id, typeof chat2.rows?.[0]?.seq, !!chat2.rows?.[0]?.publica_id, chat2.erro ?? null],
  [true, "number", true, null]);
const nova2 = (await como(U.M, "select * from public.criar_sala(p_grupo => 'site', p_senha => 'efgh', p_nome => 'Nova')", [], em2)).rows[0];
t("o cliente no ar abre Sala, e ela nasce no modelo 1", (await db2.query("select modelo from public.salas where id = $1", [nova2?.sala_id])).rows[0]?.modelo, 1);
t("o cliente no ar entra na Sala nova", (await como(U.J2, "select * from public.entrar_na_sala(p_codigo => $1, p_senha => 'efgh', p_papel => 'jogador')",
  [nova2.codigo], em2)).rows[0]?.erro ?? null, null);
await db2.close();

/* ---------------------------------------------------------------- fim */

await db.close();
if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

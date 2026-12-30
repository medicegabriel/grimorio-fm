/* Prova LOCAL da mídia da Sala no R2 e da faxina da fila (VTT dos Encontros, T-33, 2026-12-09), num Postgres de
   verdade (PGlite), sem tocar no projeto do Supabase nem na Cloudflare. Molde: supabase/prova-vtt-pglite.mjs.

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o `dist` dele:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-midia-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [<raiz do repositório>] [<sala-midia.sql>]

   O que ele faz: imita o Supabase como a prova da T-28, roda o salas.sql e o sala-midia.sql DUAS vezes cada, monta
   uma Sala do modelo 2 com mapa, concessão de bloco, vista mascarada, retrato e material, e passa o ATENDIMENTO DE
   VERDADE do Worker (`atenderPedido` de src/nuvem/sala-midia.js) contra um R2 em memória, com a pergunta de
   autorização feita ao SQL como a conta do token. Depois a fila: recuperação, janela de 14 dias, conta apagada,
   falha que volta, entrada estranha e o segredo. O que fica para o roteiro do autor: o Worker publicado, o bucket
   privado de verdade, o JWT do Supabase e a aba Rede com duas contas. */

import { readFileSync } from "node:fs";
import { IDENTIDADES } from "./prova-apoio.mjs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-midia-pglite.mjs <pasta dist do @electric-sql/pglite> [<raiz>] [<sala-midia.sql>]");
  process.exit(2);
}
const RAIZ = process.argv[3] ? pathToFileURL(join(process.argv[3], "/")) : new URL("../", import.meta.url);
const ARQ_MIDIA = process.argv[4] ? pathToFileURL(process.argv[4]) : new URL("supabase/sala-midia.sql", RAIZ);
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const M = await import(new URL("src/nuvem/sala-midia.js", RAIZ).href);
const SQL = readFileSync(new URL("supabase/salas.sql", RAIZ), "utf8");
const SQL_MIDIA = readFileSync(ARQ_MIDIA, "utf8");

let ok = 0;
const bad = [];
process.on("exit", (codigo) => { if (codigo !== 0 && bad.length) console.error(bad.join("\n")); });
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const igual = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
const t = (nome, real, esp) => {
  if (igual(real, esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const db = new PGlite({ extensions: { pgcrypto } });

/* ---------------------------------------------------------------- o Supabase de mentira (o da prova da T-28) */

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

const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), J1: uid("b1"), J2: uid("b2"), E: uid("e1"), N: uid("f1"), X: uid("d1"), Y: uid("d2") };
for (const [i, id] of Object.values(U).entries()) await db.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [id, { full_name: `Conta ${i}` }]);

await db.exec(SQL);
await db.exec(SQL);
await db.exec(SQL_MIDIA);
await db.exec(SQL_MIDIA);
ok++;

/* ---------------------------------------------------------------- quem chama */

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
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const J = (v) => JSON.stringify(v);
const r0 = async (conta, fn, args) => {
  const x = await como(conta, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
  return x.erro ?? x.rows?.[0]?.r;
};

/* ---------------------------------------------------------------- o R2 em memória e o Worker */

function r2EmMemoria({ falharEm = () => false, porPagina = 3 } = {}) {
  const objetos = new Map();
  return {
    objetos,
    async get(k) { const o = objetos.get(k); return o ? { body: o.bytes, size: o.bytes.length } : null; },
    async head(k) { const o = objetos.get(k); return o ? { size: o.bytes.length, customMetadata: o.opcoes?.customMetadata } : null; },
    gravacoes: 0,
    async put(k, bytes, opcoes) { this.gravacoes++; objetos.set(k, { bytes: new Uint8Array(bytes), opcoes }); },
    async delete(k) {
      for (const chave of Array.isArray(k) ? k : [k]) {
        if (falharEm(chave)) throw new Error("R2 fora do ar");
        objetos.delete(chave);
      }
    },
    async list({ prefix = "", limit = 1000 } = {}) {
      const chaves = [...objetos.keys()].filter((c) => c.startsWith(prefix)).sort();
      const n = Math.min(limit, porPagina);
      return { objects: chaves.slice(0, n).map((key) => ({ key })), truncated: chaves.length > n };
    },
  };
}

// O segredo do Worker: confirma o envio e toca a faxina.
const SEGREDO = "f".repeat(16) + "0123456789abcdef".repeat(3);

// O token de mentira é a própria conta, e a pergunta roda no SQL como ela. "anon" é o JWT anônimo.
const autorizar = {
  podeComecar: async (caminho, token) => (await r0(token === "anon" ? null : token, "midia_pode_comecar", [caminho])) === true,
  podeLer: async (caminho, token) => (await r0(token === "anon" ? null : token, "midia_pode_ler", [caminho])) === true,
  podeEnviar: async (caminho, sha, bytes, token) => (await r0(token === "anon" ? null : token, "midia_pode_enviar", [caminho, sha, bytes, SEGREDO])) === true,
};
const ORIGEM = "https://site.exemplo";
const BASE = "https://midia.exemplo";
let r2 = r2EmMemoria();
const worker = (pedido) => M.atenderPedido(pedido, { r2, autorizar, origens: [ORIGEM] });
const pedir = (metodo, caminho, token, { corpo, cabecalhos = {} } = {}) => worker(new Request(M.urlDaMidia(BASE, caminho), {
  method: metodo, body: corpo, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...cabecalhos } }));
const status = async (...a) => (await pedir(...a)).status;
const sha = (b) => createHash("sha256").update(b).digest("hex");

// Um WebP de mentira: cabeçalho RIFF e WEBP certos, conteúdo variável.
function webp(n, semente = 1) {
  const b = new Uint8Array(Math.max(n, 20));
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(b.buffer).setUint32(4, b.length - 8, true);
  b.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c], 8);
  new DataView(b.buffer).setUint32(16, b.length - 20, true); // um bloco VP8L com o resto
  for (let i = 20; i < b.length; i++) b[i] = (i * 31 + semente) & 255;
  return b;
}
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2, 3, 4]);

/* ---------------------------------------------------------------- o espelho dos caminhos */

const SX = "abcdef01-2222-4333-8444-5555555555ee";
const CAMINHOS = [
  `${SX}/c1/p1/0.webp`, `${SX}/c1/p1/63.webp`, `${SX}/c1/p1/64.webp`, `${SX}/c1/p1/7.png`, `${SX}/c 1/p1/0.webp`,
  `${SX}/vistas/${U.J1}/c1/p1/5-abcdef01.webp`, `${SX}/vistas/${U.J1}/c1/p1/64-abcdef01.webp`, `${SX}/vistas/${U.J1}/c1/p1/5-abc.webp`,
  `${SX}/vistas/c1/3.webp`, `${SX}/retratos/${"a".repeat(64)}.webp`, `${SX}/retratos/${"A".repeat(64)}.webp`,
  `${SX}/materiais/${"b".repeat(64)}.webp`, `${SX}/materiais/${"b".repeat(63)}.webp`, `${SX}/retratos/x/1.webp`,
  `../${SX}/c1/p1/0.webp`, `${SX}/c1/p1/0.webp\n`, `${SX.toUpperCase()}/c1/p1/0.webp`, `${SX}/c1/p1/00.webp`,
  `${SX}/${"c".repeat(100)}/p/1.webp`, `${SX}/${"c".repeat(101)}/p/1.webp`, `${SX}/c1/p1/1.webp?x`, "", `${SX}/`,
  `${SX}/c1/${"p".repeat(600)}/1.webp`,
];
for (const c of CAMINHOS) {
  const sqlR = (await su("select sala_interno.ler_caminho($1) as r", [c]))[0].r;
  t(`espelho do caminho: ${JSON.stringify(c).slice(0, 60)}`, M.lerCaminho(c), sqlR);
}

/* ---------------------------------------------------------------- a Sala do modelo 2 com o mapa */

await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 20");
const [s] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa Mídia',2)");
const S = s.sala_id;
const RETRATO = webp(300, 7);
const SHA_RETRATO = sha(RETRATO);
const lobo = { id: "lobo", tipo: "criatura", nome: "Lobo", visao: "aberta", iniciativa: { total: 15, mod: 2 } };
const doc = { status: "planejando", rodada: 1, ativoId: null, combatentes: [lobo], regras: { modo: "livre", excecoes: {} } };
await linhas(U.M, "select public.gravar_encontro($1,$2::jsonb)", [S, J({ opId: "L1", esperado: { versao: 0 }, documento: doc })]);
const entrar = async (conta, papel = "jogador") => (await linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [s.codigo, papel]))[0];
for (const c of [U.J1, U.J2, U.C]) await entrar(c);
await entrar(U.E, "espectador");
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
await linhas(U.J1, "select public.trazer_personagem($1,'T1','pj1',null,'Lia',$2::jsonb)", [S, J({ total: 18, mod: 3, manual: false })]);
t("cena gravada", await r0(U.M, "gravar_cena", [S, "g1", "c1", 0, J({ grade: { celulaPx: 50 }, pisos: [{ id: "p1", paredes: [], portas: [] }] }), "[]"]),
  { versao: 1, repetido: false });
await r0(U.M, "colocar_token", [S, "k1", "pj1", "c1", "p1", 100, 100, 0, false]);
await r0(U.M, "colocar_token", [S, "k2", "lobo", "c1", "p1", 300, 150, 0, false]);
t("o Mestre assume o projetor", (await r0(U.M, "assumir_projetor", [S, "a1", 1]))?.mandato, true);
const canon = async () => Number((await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0].versao);
const epoca = async (conta) => Number((await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]))[0].epoca_vista);
const tk = (id, x, y, retrato = null) => ({ combatenteId: id, x, y, elevacao: 0, nome: "qualquer", barra: "inteira", retrato });
const vistaJ1 = async (blocos = [0]) => r0(U.M, "gravar_vistas", [S, "a1", await canon(), J([{ conta: U.J1, cenaId: "c1", piso: "p1",
  epoca: await epoca(U.J1), area: { poligono: [[0, 0], [500, 0], [500, 500]] }, tokens: [tk("pj1", 100, 100), tk("lobo", 300, 150, SHA_RETRATO)], blocos }])]);

/* ---------------------------------------------------------------- o envio */

const B0 = webp(5000, 1);
const B1 = webp(6000, 2);
const VISTA = webp(700, 3);
const MATERIAL = webp(900, 4);
const cam = {
  b0: M.caminhoDoBloco(S, "c1", "p1", 0), b1: M.caminhoDoBloco(S, "c1", "p1", 1),
  vista: M.caminhoDaVista(S, U.J1, "c1", "p1", 2, "abcdef01"), retrato: M.caminhoDoRetrato(S, SHA_RETRATO),
  material: M.caminhoDoMaterial(S, sha(MATERIAL)),
};
t("os construtores dão caminhos que o SQL aceita", (await su("select bool_and(sala_interno.ler_caminho(c) is not null) as r from unnest($1::text[]) c",
  [Object.values(cam)]))[0].r, true);
t("construtor recusa bloco 64", M.caminhoDoBloco(S, "c1", "p1", 64), null);

const rpcComo = (conta) => async (fn, args) => {
  const nomes = Object.keys(args);
  const x = await como(conta, `select public.${fn}(${nomes.map((n, i) => `${n} => $${i + 1}`).join(",")}) as r`, nomes.map((n) => args[n]));
  return x.erro ? { data: null, error: { message: x.erro } } : { data: x.rows[0].r, error: null };
};
const enviar = (url, init) => worker(new Request(url, init));
const envio = (conta, caminho, bytes, opId, extra = {}) => M.enviarMidia({ rpc: rpcComo(conta), enviar, base: BASE, token: conta, sala: S, opId, caminho, bytes, ...extra });

t("antes do autor gravar o segredo, nada sobe", await status("PUT", cam.b0, U.M, { corpo: B0 }), 403);
await su("update sala_interno.faxina_midia set segredo_sha256 = $1", [sha(SEGREDO)]);
t("PUT sem registro é recusado", await status("PUT", cam.b0, U.M, { corpo: B0 }), 403);
t("nada subiu", r2.objetos.size, 0);
await r0(U.M, "registrar_midia", [S, "r0", sha(B0), "image/webp", B0.length, cam.b0, 512, 512]);
t("PUT com bytes diferentes do registro", await status("PUT", cam.b0, U.M, { corpo: B1 }), 403);
t("PUT com o tamanho certo e outro conteúdo", await status("PUT", cam.b0, U.M, { corpo: webp(5000, 99) }), 403);
t("PUT de PNG num caminho .webp", await status("PUT", cam.b0, U.M, { corpo: PNG }), 415);
t("PUT do jogador num caminho registrado", await status("PUT", cam.b0, U.J1, { corpo: B0 }), 403);
t("PUT sem token", await status("PUT", cam.b0, null, { corpo: B0 }), 401);
t("PUT do JWT anônimo", await status("PUT", cam.b0, "anon", { corpo: B0 }), 403);
t("PUT do Mestre com o registro certo", await status("PUT", cam.b0, U.M, { corpo: B0 }), 201);
t("o arquivo está no R2 com o tipo WebP", [r2.objetos.has(cam.b0), r2.objetos.get(cam.b0)?.opcoes?.httpMetadata?.contentType], [true, "image/webp"]);
await r0(U.M, "registrar_midia", [S, "r1", sha(B1), "image/png", B1.length, cam.b1, 512, 512]);
t("registro com tipo PNG não deixa subir", await status("PUT", cam.b1, U.M, { corpo: B1 }), 403);
t("enviarMidia: o co-Mestre registra e sobe", (await envio(U.C, cam.b1, B1, "r1b")).ok, true);
t("enviarMidia: o bloco mascarado também passa pelo registro", (await envio(U.M, cam.vista, VISTA, "r2")).ok, true);
t("enviarMidia: retrato", (await envio(U.M, cam.retrato, RETRATO, "r3")).ok, true);
t("enviarMidia: material", (await envio(U.M, cam.material, MATERIAL, "r4")).ok, true);
t("enviarMidia: o jogador não registra", (await envio(U.J1, M.caminhoDoBloco(S, "c1", "p1", 5), webp(100, 5), "r5")).detalhe, "Sem Permissão");
t("enviarMidia: retrato com sha de outro arquivo", (await envio(U.M, M.caminhoDoRetrato(S, "c".repeat(64)), webp(100, 6), "r6")).aviso, "Imagem Inválida");
t("enviarMidia: PNG não sai do aparelho", (await envio(U.M, M.caminhoDoBloco(S, "c1", "p1", 6), PNG, "r7")).aviso, "Navegador Sem WebP");

// A cota da Sala conta tudo o que foi registrado (blocos, vistas, retratos e materiais). As travas de custo ficam na parte 6.
const usado = Number((await su("select sum(bytes) as n from public.sala_midia where sala_id = $1", [S]))[0].n);
await su("update sala_interno.tetos set midia_sala_bytes = $1", [usado + 100]);
t("enviarMidia: um byte a mais que a cota é Sala Sem Espaço", (await envio(U.M, M.caminhoDoBloco(S, "c2", "p1", 1), webp(101, 9), "q2")).aviso, "Sala Sem Espaço");
t("enviarMidia: até a cota exata cabe", (await envio(U.M, M.caminhoDoBloco(S, "c2", "p1", 0), webp(100, 8), "q1")).ok, true);
await su("update sala_interno.tetos set midia_sala_bytes = 41943040");
await su("update sala_interno.tetos set vtt_mapa = false");
await r0(U.M, "registrar_midia", [S, "r8", sha(webp(50, 10)), "image/webp", 50, M.caminhoDoBloco(S, "c1", "p1", 8), null, null]);
t("com o mapa desligado, nada sobe", await status("PUT", M.caminhoDoBloco(S, "c1", "p1", 8), U.M, { corpo: webp(50, 10) }), 403);
await su("update sala_interno.tetos set vtt_mapa = true");

/* ---------------------------------------------------------------- a leitura, no modo Estrito */

await linhas(U.M, "select public.mostrar_material($1,'mt1','carta',$2::jsonb,$3::jsonb)", [S, J({ midia: sha(MATERIAL) }), J([U.J1])]);
t("o lote de vistas grava", (await vistaJ1())?.gravadas, 1);
const lidos = async (conta) => {
  const r = [];
  for (const [nome, c] of Object.entries(cam)) if ((await pedir("GET", c, conta)).status === 200) r.push(nome);
  return r;
};
t("J1 baixa só o concedido: o bloco 0, a própria vista, o retrato na vista e o material dele", await lidos(U.J1), ["b0", "vista", "retrato", "material"]);
t("J2 sem concessão não baixa nada", await lidos(U.J2), []);
t("o espectador sem concessão não baixa nada", await lidos(U.E), []);
t("o co-Mestre baixa tudo", await lidos(U.C), ["b0", "b1", "vista", "retrato", "material"]);
t("quem não é membro não baixa nada", await lidos(U.N), []);
t("o JWT anônimo não baixa nada", await lidos("anon"), []);
const [sOutra] = await linhas(U.X, "select * from public.criar_sala('afty','abcd','Outra',2)");
t("o Mestre de outra Sala não baixa nada desta", await lidos(U.X), []);
t("sem token, 401", await status("GET", cam.b0, null), 401);
t("token no endereço não vale", (await worker(new Request(`${M.urlDaMidia(BASE, cam.b0)}?token=${U.M}`))).status, 401);
t("caminho que não existe no R2, para quem pode, 404", await status("GET", M.caminhoDoBloco(S, "c1", "p1", 9), U.M), 404);
t("caminho estranho, 404 sem perguntar", await status("GET", `${S}/../x.webp`, U.M), 404);
t("método estranho, 405", (await worker(new Request(M.urlDaMidia(BASE, cam.b0), { method: "DELETE", headers: { Authorization: `Bearer ${U.M}` } }))).status, 405);
const resp = await pedir("GET", cam.b0, U.J1, { cabecalhos: { Origin: ORIGEM } });
t("a resposta: bytes iguais, WebP, sem cache e com CORS do site", [Buffer.from(await resp.arrayBuffer()).equals(Buffer.from(B0)), resp.headers.get("content-type"),
  resp.headers.get("cache-control"), resp.headers.get("access-control-allow-origin"), resp.headers.get("x-content-type-options")],
[true, "image/webp", "private, no-store", ORIGEM, "nosniff"]);
t("a recusa também sai sem cache", (await pedir("GET", cam.b1, U.J1)).headers.get("cache-control"), "private, no-store");
t("origem de fora, 403", await status("GET", cam.b0, U.J1, { cabecalhos: { Origin: "https://outro.exemplo" } }), 403);
t("pré-voo do site, 204", (await worker(new Request(M.urlDaMidia(BASE, cam.b0), { method: "OPTIONS", headers: { Origin: ORIGEM } }))).status, 204);

// A revogação vale no pedido seguinte, com o mesmo token.
await r0(U.M, "colocar_token", [S, "k3", "lobo", "c1", "p1", 300, 150, 0, true]);
t("Esconder no Mapa: o retrato deixa de baixar", (await lidos(U.J1)).includes("retrato"), false);
await r0(U.M, "colocar_token", [S, "k4", "lobo", "c1", "p1", 300, 150, 0, false]);
await vistaJ1();
t("de volta à vista, o retrato baixa de novo", (await lidos(U.J1)).includes("retrato"), true);
await vistaJ1([]);
t("a concessão que saiu: o bloco deixa de baixar", (await lidos(U.J1)).includes("b0"), false);
await vistaJ1([0]);
t("a concessão de volta", (await lidos(U.J1)).includes("b0"), true);
await linhas(U.M, "select public.remover_membro($1,$2)", [S, U.J1]);
t("o membro removido não baixa mais nada, com o mesmo JWT", await lidos(U.J1), []);
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);

/* ---------------------------------------------------------------- a faxina sem segredo, com o errado e as permissões */

const fila = (segredo = SEGREDO) => ({
  pegar: async (limite) => { const x = await como(null, "select * from public.midia_fila_pegar($1,$2)", [segredo, limite]); if (x.erro) throw new Error(x.erro); return x.rows; },
  concluir: async (feitos, falhas) => {
    const x = await como(null, "select public.midia_fila_concluir($1,$2::bigint[],$3::jsonb) as r", [segredo, feitos, J(falhas)]);
    if (x.erro) throw new Error(x.erro);
    return x.rows[0].r;
  },
});
const erroDe = async (p) => { try { await p; return null; } catch (e) { return e.message; } };
await su("update sala_interno.faxina_midia set segredo_sha256 = null");
t("antes do autor gravar o segredo, a faxina recusa", await erroDe(fila().pegar(10)), "Sem Permissão");
await su("update sala_interno.faxina_midia set segredo_sha256 = $1", [sha(SEGREDO)]);
await db.exec(SQL_MIDIA);
t("rodar o arquivo de novo não apaga o segredo", (await su("select segredo_sha256 from sala_interno.faxina_midia"))[0].segredo_sha256, sha(SEGREDO));
t("segredo errado", await erroDe(fila("e".repeat(64)).pegar(10)), "Sem Permissão");
t("segredo curto", await erroDe(fila("abc").pegar(10)), "Sem Permissão");
t("concluir com segredo errado", await erroDe(fila("e".repeat(64)).concluir([1], [])), "Sem Permissão");
t("a fila nasce vazia", await fila().pegar(10), []);
// A entrada nova espera 10 minutos. Aqui o relógio anda antes de cada rodada.
const passarTempo = () => su("update sala_interno.fila_apagar_midia set criado_em = criado_em - interval '11 minutes' where feito_em is null");
const faxina = async (onde = r2) => { await passarTempo(); return M.rodadaDaFaxina({ r2: onde, fila: fila() }); };
const noLivro = async (sala) => Number((await su("select coalesce(sum(bytes), 0) as n from sala_interno.midia_no_r2 where sala_id = $1", [sala]))[0].n);
const usoFecha = async () => { const [x] = await su("select u.bytes as a, (select coalesce(sum(r.bytes), 0) from sala_interno.midia_no_r2 r) as b from sala_interno.midia_uso u");
  return Number(x.a) === Number(x.b); };
t("a conta logada não chama a faxina", /permission denied/.test((await como(U.M, "select * from public.midia_fila_pegar($1,10)", [SEGREDO])).erro ?? ""), true);
t("o anônimo não pergunta leitura", /permission denied/.test((await como(null, "select public.midia_pode_ler($1)", [cam.b0])).erro ?? ""), true);
t("ninguém lê a fila direto", [/permission denied/.test((await como(null, "select 1 from sala_interno.fila_apagar_midia")).erro ?? ""),
  /permission denied/.test((await como(U.M, "select 1 from sala_interno.fila_apagar_midia")).erro ?? "")], [true, true]);
t("ninguém lê o hash do segredo", /permission denied/.test((await como(U.M, "select 1 from sala_interno.faxina_midia")).erro ?? ""), true);

/* ---------------------------------------------------------------- 1. fechar, recuperar e a faxina */

// Um arquivo da outra Sala, que nenhuma faxina desta pode tocar.
const OUTRO = M.caminhoDoBloco(sOutra.sala_id, "c1", "p1", 0);
r2.objetos.set(OUTRO, { bytes: webp(40, 11) });
// O bloco mascarado que o projetor subiu sem registrar (se um dia acontecer) sai pelo prefixo.
const SOLTO = M.caminhoDaVista(S, U.J2, "c1", "p1", 3, "deadbeef");
r2.objetos.set(SOLTO, { bytes: webp(40, 12) });
const naSala = (sala) => [...r2.objetos.keys()].filter((k) => k.startsWith(`${sala}/`)).length;
const antes = naSala(S);
await linhas(U.C, "select public.fechar_sala($1)", [S]);
t("fechada, o Mestre não sobe mais", await r0(U.M, "midia_pode_enviar", [cam.b0, sha(B0), B0.length, SEGREDO]), false);
t("fechar não apaga nada", [naSala(S), Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where sala_id = $1", [S]))[0].n)], [antes, 0]);
await linhas(U.M, "select public.recuperar_encontro($1)", [S]);
await linhas(U.M, "select public.confirmar_recuperacao($1)", [S]);
t("a recuperação enfileira só o prefixo", (await su("select tipo, count(*)::int as n from sala_interno.fila_apagar_midia where sala_id = $1 group by tipo order by tipo", [S])),
  [{ tipo: "prefixo", n: 1 }]);
t("a entrada nova espera: o PUT autorizado antes do fechamento ainda pode estar gravando", (await fila().pegar(50)).length, 0);
t("na espera, o espaço segue contado", (await noLivro(S)) > 12000, true);
t("a linha na fila não apaga o arquivo: só a faxina apaga", naSala(S), antes);
const f1 = await faxina();
t("a faxina apaga e conclui tudo da Sala recuperada", [f1.feitos.length, f1.falhas, naSala(S)], [1, [], 0]);
t("só depois de conferido o espaço volta, e a soma fecha", [await noLivro(S), await usoFecha()], [0, true]);
await linhas(U.M, "select public.confirmar_recuperacao($1)", [S]);
t("confirmar de novo não reabre a entrada concluída", (await fila().pegar(50)).length, 0);
t("a outra Sala ficou intacta", r2.objetos.has(OUTRO), true);
t("as entradas ficam com feito_em", Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where sala_id = $1 and feito_em is null", [S]))[0].n), 0);
t("a rodada seguinte não acha nada", (await faxina()).lidas, 0);

/* ---------------------------------------------------------------- 2. a Sala abandonada: o criador nunca volta */

const [s5] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa Abandonada',2)");
const S5 = s5.sala_id;
const A5 = webp(800, 13);
const c5 = M.caminhoDoBloco(S5, "c9", "p", 0);
t("sobe na Sala que vai ser abandonada", (await M.enviarMidia({ rpc: rpcComo(U.M), enviar, base: BASE, token: U.M, sala: S5, opId: "a1", caminho: c5, bytes: A5 })).ok, true);
await su("update sala_interno.tetos set salas_permanentes = false");
await su("update public.salas set ultima_atividade = now() - interval '7 hours' where id = $1", [S5]);
await su("select sala_interno.varrer(true)");
t("parada há 6 horas, a varredura fecha", (await su("select status, fechada_por from public.salas where id = $1", [S5]))[0], { status: "fechada", fechada_por: "parada" });
await su("update public.salas set fechada_em = now() - interval '13 days 23 hours' where id = $1", [S5]);
await su("select sala_interno.varrer(true)");
t("dentro da janela de 14 dias: a Sala, a mídia e o arquivo ficam, nada na fila", [(await su("select 1 from public.salas where id = $1", [S5])).length,
  naSala(S5), Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where sala_id = $1", [S5]))[0].n)], [1, 1, 0]);
await su("update public.salas set fechada_em = now() - interval '14 days 1 minute' where id = $1", [S5]);
await su("select sala_interno.varrer(true)");
t("fim da janela: a Sala e a linha da mídia saem em cascata", [(await su("select 1 from public.salas where id = $1", [S5])).length,
  (await su("select 1 from public.sala_midia where sala_id = $1", [S5])).length], [0, 0]);
t("a fila sobreviveu à cascata, com o motivo janela", (await su("select tipo, motivo from sala_interno.fila_apagar_midia where sala_id = $1 order by tipo", [S5])),
  [{ tipo: "prefixo", motivo: "janela" }]);
t("o arquivo segue no R2 até a faxina", naSala(S5), 1);
await su("delete from auth.users where id = $1", [U.M]);
t("a conta apagada não libera o espaço antes da faxina", [await noLivro(S5), await usoFecha()], [800, true]);
const f2 = await faxina();
t("sem o criador (nem a conta dele existe mais), a faxina apaga", [f2.feitos.length, naSala(S5), await noLivro(S5), await usoFecha()], [1, 0, 0, true]);

/* ---------------------------------------------------------------- 3. a conta apagada leva a Sala aberta: o gatilho */

await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
const [s6] = await linhas(U.Y, "select * from public.criar_sala('afty','abcd','Mesa da Conta',2)");
const S6 = s6.sala_id;
const c6 = M.caminhoDoBloco(S6, "c1", "p", 4);
await M.enviarMidia({ rpc: rpcComo(U.Y), enviar, base: BASE, token: U.Y, sala: S6, opId: "y1", caminho: c6, bytes: webp(500, 14) });
t("a Sala aberta tem o arquivo", naSala(S6), 1);
await su("delete from auth.users where id = $1", [U.Y]);
t("a conta apagada leva a Sala, e o gatilho põe tudo na fila antes", [(await su("select 1 from public.salas where id = $1", [S6])).length,
  (await su("select tipo, motivo from sala_interno.fila_apagar_midia where sala_id = $1 order by tipo", [S6]))], [0,
  [{ tipo: "prefixo", motivo: "janela" }]]);
t("a faxina apaga o da conta apagada", [(await faxina()).feitos.length, naSala(S6)], [1, 0]);
t("a Sala do modelo 1 não enfileira nada ao sair", await (async () => {
  await su("update sala_interno.tetos set modelo_maximo_salas_novas = 1");
  const [m1] = await linhas(U.N, "select * from public.criar_sala('site','abcd','Modelo 1')");
  await su("delete from public.salas where id = $1", [m1.sala_id]);
  return Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where sala_id = $1", [m1.sala_id]))[0].n);
})(), 0);

/* ---------------------------------------------------------------- 4. a falha volta, e a entrada estranha nunca apaga */

await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2");
const [s7] = await linhas(U.N, "select * from public.criar_sala('afty','abcd','Mesa Falha',2)");
const S7 = s7.sala_id;
const c7 = M.caminhoDoBloco(S7, "c1", "p", 1);
await M.enviarMidia({ rpc: rpcComo(U.N), enviar, base: BASE, token: U.N, sala: S7, opId: "n1", caminho: c7, bytes: webp(500, 15) });
for (let i = 0; i < 7; i++) r2.objetos.set(M.caminhoDaVista(S7, U.J2, "c1", "p", i, "0badc0de"), { bytes: webp(30, i) });
await linhas(U.N, "select public.fechar_sala($1)", [S7]);
await linhas(U.N, "select public.recuperar_encontro($1)", [S7]);
await linhas(U.N, "select public.confirmar_recuperacao($1)", [S7]);
const r2Bom = r2;
r2 = r2EmMemoria({ falharEm: (k) => k === c7 });
for (const [k, v] of r2Bom.objetos) r2.objetos.set(k, v);
const f3 = await faxina();
t("o arquivo que falhou fica, a falha é contada e o espaço segue ocupado", [f3.falhas.map((f) => f.erro), r2.objetos.has(c7), await noLivro(S7)], [["R2 fora do ar"], true, 500]);
t("a entrada que falhou não foi concluída", (await su(`select f.tipo, f.feito_em is null as aberta, x.tentativas, x.ultimo_erro
  from sala_interno.fila_apagar_midia f join sala_interno.fila_midia_tentativas x on x.fila_id = f.id where f.sala_id = $1 order by f.tipo`, [S7])),
[{ tipo: "prefixo", aberta: true, tentativas: 1, ultimo_erro: "R2 fora do ar" }]);
t("logo depois, a falha espera (uma hora por tentativa)", (await fila().pegar(50)).length, 0);
await su("update sala_interno.fila_midia_tentativas set ultima_em = now() - interval '61 minutes'");
r2 = r2Bom;
const f4 = await faxina();
t("passada a espera, volta e sai, com as várias páginas do prefixo", [f4.feitos.length, naSala(S7), await noLivro(S7)], [1, 0, 0]);

// O R2 que responde sem apagar: a conferência pega, e nada é concluído.
const [s8] = await linhas(U.N, "select * from public.criar_sala('afty','abcd','Mesa Calada',2)");
const c8 = M.caminhoDoBloco(s8.sala_id, "c1", "p", 0);
await M.enviarMidia({ rpc: rpcComo(U.N), enviar, base: BASE, token: U.N, sala: s8.sala_id, opId: "n8", caminho: c8, bytes: webp(300, 16) });
await linhas(U.N, "select public.fechar_sala($1)", [s8.sala_id]);
await linhas(U.N, "select public.recuperar_encontro($1)", [s8.sala_id]);
await linhas(U.N, "select public.confirmar_recuperacao($1)", [s8.sala_id]);
const calado = { ...r2, delete: async () => {} };
const f6 = await faxina(calado);
t("R2 que não apaga: a conferência recusa concluir", [f6.feitos, f6.falhas.map((f) => f.erro), r2.objetos.has(c8),
  Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where sala_id = $1 and feito_em is null", [s8.sala_id]))[0].n)],
[[], ["Arquivo Ainda Existe"], true, 1]);
await su("update sala_interno.fila_midia_tentativas set ultima_em = now() - interval '61 minutes'");
t("e com o R2 de volta, sai", [(await faxina()).feitos.length, r2.objetos.has(c8)], [1, false]);

r2.objetos.set(`${S7}/c1/p/2.webp`, { bytes: webp(30, 1) });
await su(`insert into sala_interno.fila_apagar_midia (sala_id, caminho, tipo, motivo) values
  ($1, $2, 'arquivo', 'janela'), ($1, '', 'prefixo', 'janela'), ($1, $3, 'prefixo', 'janela'), ($1, $4, 'arquivo', 'janela')`,
[S7, OUTRO, `${sOutra.sala_id}/`, `${S7}/../c1/p/2.webp`]);
await passarTempo();
const f5 = await M.esvaziarFila({ r2, fila: fila() });
t("entradas estranhas: nenhuma apaga, todas falham como Caminho Inválido", [f5.feitos, f5.falhas.map((f) => f.erro)],
  [[], ["Caminho Inválido", "Caminho Inválido", "Caminho Inválido", "Caminho Inválido"]]);
t("o arquivo da outra Sala e o vizinho seguem lá", [r2.objetos.has(OUTRO), r2.objetos.has(`${S7}/c1/p/2.webp`)], [true, true]);

/* ---------------------------------------------------------------- 5. a concluída velha sai da fila */

await su("update sala_interno.fila_apagar_midia set feito_em = now() - interval '31 days' where sala_id = $1", [S]);
await fila().concluir([], []);
t("concluída há mais de 30 dias sai da fila", (await su("select count(*)::int as n from sala_interno.fila_apagar_midia where sala_id = $1", [S]))[0].n, 0);
t("concluir com lixo", await erroDe(fila().concluir([], { x: 1 })), "Operação Inválida");

/* ---------------------------------------------------------------- 6. as travas de custo (2026-12-23) */

const KB = 1024;
const teto = (cols) => su(`update sala_interno.tetos set ${cols}`);
const zerar = () => su("update sala_interno.midia_uso set envios = 0").then(() => su("delete from sala_interno.midia_envios"));
const enviarEm = async (conta, sala, caminho, bytes, opId) => M.enviarMidia({ rpc: rpcComo(conta), enviar, base: BASE, token: conta, sala, opId, caminho, bytes });
// O ataque direto: registra e faz o PUT sem o cliente no meio.
const forcar = async (conta, sala, caminho, bytes, op) => {
  const reg = await r0(conta, "registrar_midia", [sala, op, sha(bytes), "image/webp", bytes.length, caminho, null, null]);
  return [typeof reg === "string" ? reg : "ok", await status("PUT", caminho, conta, { corpo: bytes })];
};
const r2Bytes = (sala) => [...r2.objetos].filter(([k]) => k.startsWith(`${sala}/`)).reduce((n, [, o]) => n + o.bytes.length, 0);
r2 = r2EmMemoria({ porPagina: 1000 });
await su("delete from sala_interno.fila_apagar_midia");
await su("delete from public.salas");
await su("delete from sala_interno.midia_no_r2");
await su("update sala_interno.midia_uso set bytes = 0");
await zerar();
const ATQ = U.X;
const abrirSala = async (conta, nome) => (await linhas(conta, "select * from public.criar_sala('afty','abcd',$1,2)", [nome]))[0].sala_id;
const A1 = await abrirSala(ATQ, "Trava 1");
const cA = (i, sala = A1) => M.caminhoDoBloco(sala, `c${Math.floor(i / 64)}`, "p", i % 64);

// Tamanho por tipo, no Worker e no banco.
t("bloco de 512 KB cabe, e com um byte a mais nem registra nem sobe", [await forcar(ATQ, A1, cA(0), webp(512 * KB, 1), "f0"), await forcar(ATQ, A1, cA(1), webp(512 * KB + 1, 1), "f1")],
  [["ok", 201], ["Imagem Grande Demais", 403]]);
const mat = (n, semente) => { const b = webp(n, semente); return [M.caminhoDoMaterial(A1, sha(b)), b]; };
t("material de 2 MB cabe, e com um byte a mais não", [await forcar(ATQ, A1, ...mat(2048 * KB, 2), "f2"), await forcar(ATQ, A1, ...mat(2048 * KB + 1, 2), "f3")],
  [["ok", 201], ["Imagem Grande Demais", 403]]);

// C1: grande, depois re-registra pequeno. Antes o banco esquecia o grande que seguia no R2.
const antesC1 = await noLivro(A1);
for (let i = 10; i < 20; i++) {
  await forcar(ATQ, A1, cA(i), webp(500 * KB, i), `g${i}`);
  await r0(ATQ, "registrar_midia", [A1, `h${i}`, sha(webp(20, i)), "image/webp", 20, cA(i), null, null]);
}
t("C1: encolher o registro não devolve a cota, e a conta cobre o que está no R2", [(await noLivro(A1)) - antesC1, (await noLivro(A1)) >= r2Bytes(A1)], [10 * 500 * KB, true]);
t("C1: o arquivo menor por cima passa, e a conta segue pelo maior", [await status("PUT", cA(10), ATQ, { corpo: webp(20, 10) }), (await noLivro(A1)) - antesC1], [201, 10 * 500 * KB]);

// A3: dois conteúdos alternados num caminho só. Cada sim conta um envio do dia, e o repetido não regrava.
const enviosDe = async (conta) => (await su("select envios from sala_interno.midia_envios where conta = $1", [conta]))[0]?.envios ?? 0;
await zerar();
let gravadas = r2.gravacoes;
for (let i = 0; i < 5; i++) await status("PUT", cA(10), ATQ, { corpo: webp(20, 10) });
t("A2: o mesmo arquivo cinco vezes não grava nada no R2, e conta cinco envios", [r2.gravacoes - gravadas, await enviosDe(ATQ)], [0, 5]);
await teto("midia_envios_conta_dia = 8");
gravadas = r2.gravacoes;
const alternados = [];
for (let i = 0; i < 6; i++) alternados.push((await forcar(ATQ, A1, cA(11), webp(20 + (i % 2), i), `alt${i}`)).join(" "));
t("A2: alternar conteúdos para no limite do dia da conta", [alternados, r2.gravacoes - gravadas],
  [["ok 201", "ok 201", "ok 201", "Limite de Envios do Dia 403", "Limite de Envios do Dia 403", "Limite de Envios do Dia 403"], 3]);
t("o Mestre lê o motivo", (await enviarEm(ATQ, A1, cA(12), webp(33, 3), "dia1")).aviso, "Limite de Envios do Dia");
await teto("midia_envios_conta_dia = 5000, midia_envios_global_dia = 8");
t("o limite global do dia vale para outra conta", await (async () => {
  const sala = await abrirSala(U.N, "Outra Conta");
  const r = await forcar(U.N, sala, cA(0, sala), webp(50, 1), "gd1");
  await su("update sala_interno.midia_uso set dia = dia - 1");
  await su("update sala_interno.midia_envios set dia = dia - 1");
  return [r, (await enviarEm(U.N, sala, cA(0, sala), webp(50, 1), "gd2")).ok, await su("select envios from sala_interno.midia_uso"), (await su("select 1 from sala_interno.midia_envios")).length];
})(), [["Limite de Envios do Dia", 403], true, [{ envios: 1 }], 1]);
await teto("midia_envios_global_dia = 30000");

// Os 2.000 arquivos por Sala (com um teto pequeno, para não gravar 2.000).
const arquivos = Number((await su("select count(*) as n from public.sala_midia where sala_id = $1", [A1]))[0].n);
await teto(`midia_sala_arquivos = ${arquivos + 1}`);
t("arquivos por Sala: o último cabe, o seguinte não, e o que já existe regrava", [await forcar(ATQ, A1, cA(100), webp(40, 1), "n1"), await forcar(ATQ, A1, cA(101), webp(40, 1), "n2"),
  await forcar(ATQ, A1, cA(100), webp(41, 1), "n3")], [["ok", 201], ["Sala Sem Espaço", 403], ["ok", 201]]);
await teto("midia_sala_arquivos = 2000");

// C2: encher a Sala, fechar, abrir outra, com os números de verdade. A conta para em 200 MB, com as fechadas e a fila.
const recusas = new Set();
const salasDoAtaque = [A1];
let op6 = 0;
for (let volta = 0; volta < 7; volta++) {
  const sala = volta ? await abrirSala(ATQ, `Trava ${volta + 1}`) : A1;
  if (volta) salasDoAtaque.push(sala);
  for (let i = 0; i < 25; i++) {
    const b = webp(2048 * KB, volta * 40 + i + 3);
    const [reg, put] = await forcar(ATQ, sala, M.caminhoDoMaterial(sala, sha(b)), b, `v${op6++}`);
    if (put !== 201) { recusas.add(reg); break; }
  }
  await linhas(ATQ, "select public.fechar_sala($1)", [sala]);
  await linhas(ATQ, "select public.confirmar_recuperacao($1)", [sala]);
}
const total = salasDoAtaque.reduce((n, sala) => n + r2Bytes(sala), 0);
t("C2: 7 Salas em série param em 200 MB no R2", [total <= 200 * KB * KB, total > 190 * KB * KB, [...recusas].sort()], [true, true, ["Conta Sem Espaço", "Sala Sem Espaço"]]);
t("nenhuma Sala passou de 40 MB", salasDoAtaque.every((sala) => r2Bytes(sala) <= 40 * KB * KB), true);
t("A1: a fila tem uma entrada por Sala com arquivo, e as duas em que nada subiu ficam fora", Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where dono = $1", [ATQ]))[0].n), 5);
t("as Salas por dia: a décima abre, a décima primeira não", await (async () => {
  const r = [];
  for (let i = 0; i < 4; i++) {
    const x = await como(ATQ, "select * from public.criar_sala('afty','abcd','Dia',2)");
    r.push(x.erro ?? "ok");
    if (x.rows) await linhas(ATQ, "select public.fechar_sala($1)", [x.rows[0].sala_id]);
  }
  return r;
})(), ["ok", "ok", "ok", "Limite de Salas por Dia"]);
await su("update public.salas set criada_em = now() - interval '25 hours' where dono = $1", [ATQ]);
t("no dia seguinte abre de novo, e o espaço da conta segue cheio", await (async () => {
  const sala = await abrirSala(ATQ, "Dia Seguinte");
  const b = webp(2048 * KB, 251);
  return forcar(ATQ, sala, M.caminhoDoMaterial(sala, sha(b)), b, "ds1");
})(), ["Conta Sem Espaço", 403]);
const f7 = await faxina();
t("a faxina devolve o espaço da conta, numa rodada", [f7.falhas, salasDoAtaque.reduce((n, sala) => n + r2Bytes(sala), 0), await usoFecha()], [[], 0, true]);

// O registro sem envio não enche a fila.
const S9 = await abrirSala(U.N, "Só Registro");
for (let i = 0; i < 20; i++) await r0(U.N, "registrar_midia", [S9, `sr${i}`, sha(webp(30, i)), "image/webp", 30, cA(i, S9), null, null]);
await linhas(U.N, "select public.fechar_sala($1)", [S9]);
await linhas(U.N, "select public.confirmar_recuperacao($1)", [S9]);
t("A1: a Sala que só registrou não entra na fila", Number((await su("select count(*) as n from sala_interno.fila_apagar_midia where sala_id = $1", [S9]))[0].n), 0);

// O interruptor: zero para tudo, até o arquivo que já estava lá e o vazio por cima.
const S10 = await abrirSala(U.C, "Interruptor");
t("antes do interruptor sobe", await forcar(U.C, S10, cA(0, S10), webp(400, 1), "i1"), ["ok", 201]);
await teto("midia_global_bytes = 0");
t("global em zero: nada sobe, nem por cima nem menor nem igual", [await forcar(U.C, S10, cA(1, S10), webp(400, 1), "i2"), await forcar(U.C, S10, cA(0, S10), webp(20, 1), "i3"),
  await status("PUT", cA(0, S10), U.C, { corpo: webp(400, 1) })], [["Site Sem Espaço", 403], ["Site Sem Espaço", 403], 403]);
const ocupado = Number((await su("select bytes from sala_interno.midia_uso"))[0].bytes);
await teto(`midia_global_bytes = ${ocupado + 100}`);
t("global no limite exato", [await forcar(U.C, S10, cA(2, S10), webp(101, 1), "i4"), await forcar(U.C, S10, cA(2, S10), webp(100, 1), "i5")], [["Site Sem Espaço", 403], ["ok", 201]]);
await teto("midia_global_bytes = 50000000000");

// A corrida do fechamento: o PUT autorizado antes de fechar cai no R2 depois. A faxina só passa 10 minutos mais tarde e o apaga.
const S11 = await abrirSala(U.C, "Corrida");
const lento = webp(600, 5);
await r0(U.C, "registrar_midia", [S11, "z1", sha(lento), "image/webp", 600, cA(0, S11), null, null]);
t("autorizado antes do fechamento", await r0(U.C, "midia_pode_enviar", [cA(0, S11), sha(lento), 600, SEGREDO]), true);
await linhas(U.C, "select public.fechar_sala($1)", [S11]);
await linhas(U.C, "select public.confirmar_recuperacao($1)", [S11]);
t("a faxina na mesma hora não passa", (await M.rodadaDaFaxina({ r2, fila: fila() })).lidas, 0);
await r2.put(cA(0, S11), lento, {});
await faxina();
t("o arquivo atrasado não fica órfão", [naSala(S11), await noLivro(S11)], [0, 0]);

// A cobrança trava as linhas certas, na ordem da faxina. O PGlite tem uma conexão só: a corrida de verdade não roda aqui.
const corpo = (fn) => SQL_MIDIA.slice(SQL_MIDIA.indexOf(`function public.${fn}(`)).split("$$;")[0];
const posicoes = ["from public.salas s where s.id = v_sala for update", "from sala_interno.midia_uso u where u.id for update", "midia_recusa(", "insert into sala_interno.midia_no_r2"]
  .map((x) => corpo("midia_pode_enviar").indexOf(x));
t("midia_pode_enviar trava a Sala, depois o uso, e só então confere e cobra", posicoes.every((p, i) => p > 0 && (!i || p > posicoes[i - 1])), true);
t("midia_fila_concluir trava o uso antes de mexer na fila", corpo("midia_fila_concluir").indexOf("midia_uso u where u.id for update") < corpo("midia_fila_concluir").indexOf("update sala_interno.fila_apagar_midia"), true);

// Rodar tudo de novo, com dados: a conta se mantém e os tetos mudados à mão ficam.
await teto("midia_conta_bytes = 123456789");
const livro = await su("select caminho, bytes from sala_interno.midia_no_r2 order by 1");
await su("update sala_interno.midia_uso set bytes = 1");
await db.exec(SQL);
await db.exec(SQL_MIDIA);
t("rodar de novo mantém a conta, refaz a soma e não volta o teto", [igual(await su("select caminho, bytes from sala_interno.midia_no_r2 order by 1"), livro), await usoFecha(),
  Number((await su("select midia_conta_bytes from sala_interno.tetos"))[0].midia_conta_bytes)], [true, true, 123456789]);
t("nem a conta logada nem o anônimo mexem na conta", await (async () => {
  const r = [];
  for (const [conta, sql] of [[U.C, "select 1 from sala_interno.midia_no_r2"], [U.C, "update sala_interno.midia_uso set bytes = 0"], [U.C, "update sala_interno.tetos set midia_global_bytes = 1"],
    [U.C, "select sala_interno.midia_recusa(null,null,null,1)"], [null, "select public.midia_pode_enviar('x','y',1,'z')"], [null, "select public.midia_pode_comecar('x')"]]) r.push(/permission denied/.test((await como(conta, sql)).erro ?? ""));
  return r;
})(), Array(6).fill(true));

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

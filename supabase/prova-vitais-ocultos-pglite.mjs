/* Prova LOCAL da Vida, PE e Alma escondidos (2026-12-23), em PGlite. Não toca no Supabase.
     node supabase/prova-vitais-ocultos-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [outro salas.sql sem o bloco]
   Simula o banco de hoje: roda o salas.sql SEM o bloco novo, abre uma Sala de cada modelo com Registro, aplica a migração
   duas vezes e faz o pedido, o aceite e a volta. Os números publicados são sentinelas: depois de cada escrita, TODA tabela
   que cada conta pode ler é lida inteira à procura deles. No fim, cola o SQL antigo por cima, e o novo por cima de tudo. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { resumoSemVitais } from "../src/nuvem/sala-projecao.js";

const dist = process.argv[2];
if (!dist) {
  console.error("Uso: node supabase/prova-vitais-ocultos-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const OUTRO = process.argv[3] ? readFileSync(process.argv[3], "utf8").replace(/\r\n/g, "\n") : null; // a base de outro ramo
const DAQUI = ler("./salas.sql");
const DE_DAQUI = DAQUI.lastIndexOf("\n-- ====", DAQUI.indexOf("-- VIDA, PE E ALMA ESCONDIDOS (2026-12-23)"));
const SQL = OUTRO ? OUTRO.trimEnd() + "\n" + DAQUI.slice(DE_DAQUI) : DAQUI;
const MIGRA = ler("./migrations/20261223200000_sala_vitais_ocultos.sql");
const DE = SQL.lastIndexOf("\n-- ====", SQL.indexOf("-- VIDA, PE E ALMA ESCONDIDOS (2026-12-23)"));
if (DE < 0) throw new Error("bloco dos vitais não achado no salas.sql");
const ANTIGO = SQL.slice(0, DE);
const SO_MODELO_1 = SQL.slice(0, SQL.lastIndexOf("\n-- ====", SQL.indexOf("-- VTT DOS ENCONTROS: O MODELO 2 DA SALA")));

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const J = (v) => JSON.stringify(v);
const t = (nome, real, esp) => {
  if (J(ordenar(real)) === J(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${J(real)} != ${J(esp)}`);
};
const doBegin = (s) => s.slice(s.indexOf("begin;")).trim();
t("a migração e o fim do salas.sql são o mesmo SQL", doBegin(MIGRA) === doBegin(SQL.slice(DE)), true);

/* ---------------------------------------------------------------- o Supabase de mentira */

const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade,
    provider text not null, identity_data jsonb not null default '{}', last_sign_in_at timestamptz, created_at timestamptz default now());
  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema realtime;
  create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text not null, extension text not null, payload jsonb);
  alter table realtime.messages enable row level security;
  grant usage on schema realtime to authenticated;
  grant select, insert on realtime.messages to authenticated;
  grant execute on function realtime.topic() to authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), J1: uid("b1"), J2: uid("b2"), E: uid("e1"), N: uid("f1") };
async function banco(sql) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE);
  await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1,'{"full_name":"Mestra"}'),($2,'{"full_name":"Caio"}'),
    ($3,'{"full_name":"Lia"}'),($4,'{"full_name":"Rui"}'),($5,'{"full_name":"Eva"}'),($6,'{"full_name":"Estranho"}')`, Object.values(U));
  await db.exec("insert into auth.identities (user_id, provider, identity_data) select id, 'google', raw_user_meta_data from auth.users");
  await db.exec(sql);
  return db;
}
function conversa(db) {
  const como = async (conta, sql, params = []) => {
    try {
      return { rows: await db.transaction(async (tx) => {
        await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
        await tx.query("select set_config('request.jwt.claims', $1, true)", [conta ? J({ sub: conta, role: "authenticated", is_anonymous: false }) : ""]);
        return (await tx.query(sql, params)).rows;
      }) };
    } catch (e) { return { erro: e.message }; }
  };
  const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
  const rpc = async (conta, fn, args) => {
    const r = await como(conta, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args.map((a) => (a && typeof a === "object" ? J(a) : a)));
    return r.erro ?? r.rows[0]?.r;
  };
  const su = async (sql, params = []) => (await db.query(sql, params)).rows;
  /* Tudo o que a conta lê desta Sala: toda tabela, visão ou coluna de `public` com SELECT, a linha inteira. */
  const tudoQueLe = async (conta, sala) => {
    const cols = await su(`select c.relname as tabela, string_agg(quote_ident(a.attname), ',' order by a.attnum) as colunas
      from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      where n.nspname = 'public' and c.relkind in ('r','v','m','p') and has_column_privilege('authenticated', c.oid, a.attnum, 'select')
      group by c.relname order by c.relname`);
    const saida = {};
    for (const { tabela, colunas } of cols) {
      const chave = colunas.split(",").includes("sala_id") ? "sala_id" : "id";
      saida[tabela] = await linhas(conta, `select ${colunas} from public.${tabela} where ${chave} = $1`, [sala]);
    }
    return saida;
  };
  return { como, linhas, rpc, su, tudoQueLe };
}

/* Sentinelas: nenhum outro número do banco tem estes algarismos. */
const cheio = (n) => ({ pv: 43210 + n, pvMax: 98760 + n, pvTemp: 76540 + n, pe: 32100 + n, peMax: 87650 + n, peTemp: 65430 + n,
  alma: 21970 + n, almaMax: 54320 + n, condicoes: ["Caído"], efeitos: ["Bênção"], caido: false, morto: false });
const SENTINELA = /4321\d|9876\d|7654\d|3210\d|8765\d|6543\d|2197\d|5432\d/;

/* ---------------------------------------------------------------- a mesma história nos dois modelos */

async function historia(db, modelo) {
  const { como, linhas, rpc, su, tudoQueLe } = conversa(db);
  const m = `modelo ${modelo}: `;
  const [sala] = await linhas(U.M, modelo === 2 ? "select * from public.criar_sala('afty','abcd','Mesa',2)" : "select * from public.criar_sala('site','abcd','Mesa')");
  const S = sala.sala_id;
  let n = 0;
  const op = () => `op${++n}`;
  const entrar = (conta, papel = "jogador") => linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, papel]);
  const lance = async (mudar) => {
    const a = (await su("select documento, versao from public.sala_encontro where sala_id = $1", [S]))[0];
    return rpc(U.M, "gravar_encontro", [S, { opId: op(), esperado: { versao: Number(a?.versao ?? 0) }, documento: mudar(a?.documento) }]);
  };
  if (modelo === 2) {
    await lance(() => ({ versao: 2, status: "planejando", rodada: 1, ativoId: null, regras: { modo: "livre", excecoes: {} },
      combatentes: [{ id: "lobo", tipo: "criatura", motor: "afty", nome: "Lobo", visao: "aberta", iniciativa: { total: 1, mod: 0 }, flags: { lado: "inimigo" } }] }));
  }
  await entrar(U.J1); await entrar(U.J2); await entrar(U.E, "espectador"); await entrar(U.C);
  await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
  for (const [conta, id, nome] of [[U.J1, "pj1", "Lia"], [U.J2, "pj2", "Rui"]]) {
    if (modelo === 2) await rpc(conta, "trazer_personagem", [S, op(), id, { chave: "k", id: `f${id}` }, nome, { total: 10, mod: 0, manual: true }]);
    else await linhas(conta, "select public.adicionar_combatente($1,$2,'personagem',$3,null,null,null)", [S, id, nome]);
  }
  let k = 0;
  const publicar = async (conta = U.J2) => { k = (k + 1) % 10; const r = cheio(k); await linhas(conta, "select public.publicar_resumo($1,'pj2',$2::jsonb)", [S, J(r)]); return r; };
  const operar = (tipo, entrada, delta = []) => linhas(U.M, "select * from public.gravar_operacao($1,'operacao',$2::jsonb,false)",
    [S, J({ id: op(), tipo, alvo: "pj2", autor: {}, entrada, delta, quando: 1 })]);
  const vida = [{ caminho: ["hpAtual"], antes: 43219, depois: 43212 }];

  let canon = null;
  const vista = async () => {
    if (modelo !== 2) return;
    canon = Number((await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0].versao);
    const lote = [];
    for (const conta of [U.J1, U.J2, U.E]) {
      const [{ epoca_vista: e }] = await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]);
      lote.push({ conta, cenaId: "c1", piso: "p1", epoca: Number(e), area: { poligono: [[0, 0], [500, 0], [500, 500]] }, blocos: [],
        tokens: [{ combatenteId: "pj1", x: 1, y: 1 }, { combatenteId: "pj2", x: 1, y: 1 }] });
    }
    t(`${m}as vistas entram`, (await rpc(U.M, "gravar_vistas", [S, "a1", canon, J(lote)]))?.gravadas, 3);
  };
  const barra = async (conta) => (await linhas(conta, "select barra from public.sala_vista_tokens where sala_id = $1 and combatente = 'pj2'", [S]))[0]?.barra ?? null;
  if (modelo === 2) {
    await rpc(U.M, "gravar_cena", [S, op(), "c1", 0, { nome: "Sala", largura: 2048, altura: 2048, grade: { celulaPx: 64, metrosPorCelula: 1 },
      ambiente: { luz: "plena" }, pisos: [{ id: "p1", nome: "P", ordem: 0, mapas: [], paredes: [], portas: [] }] }, "[]"]);
    for (const [id, x] of [["pj1", 100], ["pj2", 200]]) await rpc(U.M, "colocar_token", [S, op(), id, "c1", "p1", x, 100, 0, false]);
    t(`${m}o projetor assume`, (await rpc(U.M, "assumir_projetor", [S, "a1", 1]))?.mandato, true);
  }

  await publicar();
  await linhas(U.J2, "select public.gravar_ficha($1,'pj2','sessao',$2::jsonb,0)", [S, J({ hpAtual: 43210 })]);
  await operar("dano", { valor: 7 }, vida);
  await operar("gastarPe", { valor: 32105 });
  await operar("alma", { valor: 21975, modo: "dano" });
  await vista();

  const le = async (conta, id = "pj2") => (await linhas(conta, "select publico from public.sala_resumos where sala_id = $1 and combatente = $2", [S, id]))[0]?.publico;
  const vitais = (conta) => linhas(conta, "select estado, resumo from public.sala_vitais where sala_id = $1", [S]);
  const agir = (conta, acao, id = "pj2") => rpc(conta, "ocultar_vitais", [S, id, acao]);
  const DE_FORA = { colega: U.J1, espectador: U.E };
  const fechado = async (quando) => {
    for (const [nome, conta] of Object.entries(DE_FORA)) {
      for (const [tabela, ls] of Object.entries(await tudoQueLe(conta, S))) {
        const achou = SENTINELA.exec(J(ls));
        if (achou) bad.push(`${m}${quando}: ${nome} lê ${achou[0]} em ${tabela}`); else ok++;
      }
      t(`${m}${quando}: ${nome} vê condições e efeitos`, await le(conta), { condicoes: ["Caído"], efeitos: ["Bênção"], caido: false, morto: false, vitaisOcultos: true });
      t(`${m}${quando}: ${nome} não lê sala_vitais`, await vitais(conta), []);
      if (modelo === 2) t(`${m}${quando}: ${nome} sem a barra no token`, await barra(conta), null);
    }
  };
  const donosVeem = async (quando, r) => {
    for (const [nome, conta] of [["dono", U.J2], ["Mestre", U.M], ["co-Mestre", U.C]]) t(`${m}${quando}: ${nome} lê os números`, await vitais(conta), [{ estado: "oculto", resumo: r }]);
    if (modelo === 2) t(`${m}${quando}: o dono tem a barra no token`, await barra(U.J2), "ate_a_metade");
  };
  const sair = async (conta) => (modelo === 2 ? rpc(conta, "retirar_personagem", [S, op(), "pj2"]) : linhas(conta, "select public.remover_combatente($1,'pj2')", [S]));
  const voltar = async (conta) => (modelo === 2
    ? (await rpc(conta, "trazer_personagem", [S, op(), "pj2", { chave: "k", id: "fpj2" }, "Rui", { total: 10, mod: 0, manual: true }]),
      rpc(U.M, "colocar_token", [S, op(), "pj2", "c1", "p1", 200, 100, 0, false])) // o token saiu com ele
    : linhas(conta, "select public.adicionar_combatente($1,'pj2','personagem','Rui',null,null,null)", [S]));
  return { S, m, sair, voltar, agir, publicar, operar, vida, vista, vitais, le, barra, fechado, donosVeem, lance, tudoQueLe, su, linhas, como, sala, op };
}

const AMOSTRA = cheio(1);
const db = await banco(ANTIGO);
await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
const H = [await historia(db, 1), await historia(db, 2)];
for (const h of H) {
  t(`${h.m}antes da migração o colega lia os números`, (await h.le(U.J1)).pv, AMOSTRA.pv);
  t(`${h.m}e o Registro dizia a Vida`, SENTINELA.test(J((await h.tudoQueLe(U.J1, h.S)).sala_operacoes_publicas)), true);
}
await db.exec(MIGRA);
await db.exec(MIGRA);
t("a tabela entra no tempo real uma vez", (await H[0].su("select count(*)::int as n from pg_publication_tables where tablename = 'sala_vitais'"))[0].n, 1);
t("o corte do banco é o do app", (await H[0].su("select sala_interno.resumo_sem_vitais($1::jsonb) as r", [J(AMOSTRA)]))[0].r, resumoSemVitais(AMOSTRA));

for (const h of H) {
  const { m, agir, S } = h;
  t(`${m}sem pedido nada muda`, (await h.le(U.J1)).pv, AMOSTRA.pv);

  /* Quem pode o quê. */
  t(`${m}o colega não pede por ele`, await agir(U.J1, "pedir"), "Sem Permissão");
  t(`${m}o espectador não pede`, await agir(U.E, "pedir"), "Sem Permissão");
  t(`${m}quem é de fora não chega`, /Sala Ausente|Sem Permissão/.test(await agir(U.N, "pedir")), true);
  t(`${m}o Mestre não pede pelo jogador`, await agir(U.M, "pedir"), "Sem Permissão");
  t(`${m}sem pedido não há o que aceitar`, await agir(U.M, "aceitar"), "Pedido Ausente");
  t(`${m}ação que não existe`, await agir(U.J2, "sumir"), "Operação Inválida");
  t(`${m}combatente que não existe`, await agir(U.J2, "pedir", "ninguem"), "Combatente Ausente");
  t(`${m}pedir`, await agir(U.J2, "pedir"), "pedido");
  t(`${m}pedir de novo não muda`, await agir(U.J2, "pedir"), "pedido");
  t(`${m}o pedido sozinho não esconde`, (await h.le(U.J1)).pv, AMOSTRA.pv);
  t(`${m}o Mestre vê o pedido`, await h.vitais(U.M), [{ estado: "pedido", resumo: null }]);
  t(`${m}o co-Mestre também`, await h.vitais(U.C), [{ estado: "pedido", resumo: null }]);
  t(`${m}o colega não vê o pedido`, await h.vitais(U.J1), []);
  t(`${m}o dono não aceita o próprio`, await agir(U.J2, "aceitar"), "Sem Permissão");
  t(`${m}o colega não aceita`, await agir(U.J1, "aceitar"), "Sem Permissão");
  t(`${m}cancelar`, await agir(U.J2, "cancelar"), "visivel");
  await agir(U.J2, "pedir");
  t(`${m}negar`, await agir(U.C, "negar"), "negado");
  t(`${m}negado segue à mostra`, (await h.le(U.J1)).pv, AMOSTRA.pv);
  t(`${m}pedir outra vez`, await agir(U.J2, "pedir"), "pedido");
  t(`${m}ninguém grava a tabela direto`, /permission denied/.test((await h.como(U.J2, "update public.sala_vitais set estado = 'oculto'")).erro), true);

  /* Escondido. */
  t(`${m}aceitar`, await agir(U.M, "aceitar"), "oculto");
  await h.fechado("depois do aceite");
  await h.donosVeem("depois do aceite", AMOSTRA);
  t(`${m}cancelar não abre o escondido`, await agir(U.J2, "cancelar"), "oculto");
  t(`${m}o colega não volta a mostrar`, await agir(U.J1, "mostrar"), "Sem Permissão");

  let r = await h.publicar();
  await h.operar("dano", { valor: 9 }, h.vida);
  await h.operar("perdaDeVida", { valor: 3 }, h.vida);
  await h.operar("recuperarPe", { valor: 32107 });
  await h.vista();
  await h.fechado("com escrita nova");
  await h.donosVeem("com escrita nova", r);
  r = await h.publicar(U.M);
  await h.fechado("resumo publicado pelo Mestre");
  await h.donosVeem("resumo publicado pelo Mestre", r);
  if (S === H[1].S) {
    await h.lance((d) => ({ ...d, rodada: 2 }));
    await h.vista();
    await h.fechado("depois de um lance");
    await h.donosVeem("depois de um lance", r);
  }
  const pubs = (await h.linhas(U.J1, "select publica from public.sala_operacoes_publicas where sala_id = $1 order by seq", [S])).map((x) => x.publica);
  t(`${m}o Dano rolado segue no Registro`, pubs.filter((p) => p.tipo === "dano").map((p) => p.valor), [7, 9]);
  t(`${m}nenhuma linha diz a Vida`, pubs.some((p) => "vida" in p), false);
  t(`${m}nome e ordem seguem à vista`, (await h.linhas(U.J1, "select nome from public.sala_resumos where sala_id = $1 and combatente = 'pj2'", [S]))[0].nome, "Rui");
  for (const tipo of ["dano", "cura"]) {
    const id = h.op();
    const pedido = (await h.linhas(U.J1, "select * from public.gravar_operacao($1,'pedido',$2::jsonb,false)",
      [S, J({ id, tipo, alvo: "pj2", autor: { combatente: "pj1" }, entrada: { valor: 5 }, delta: [], quando: 1 })]))[0]?.id;
    t(`${m}Pedir ${tipo} segue funcionando`, !!pedido, true);
    // O dono aceita, e a operação leva a Vida de antes e de depois.
    const aceita = await h.linhas(U.J2, "select * from public.responder_pedido($1,$2,true,$3::jsonb)",
      [S, id, J({ id, tipo, alvo: "pj2", autor: {}, entrada: { valor: 5 }, delta: h.vida, quando: 1 })]);
    t(`${m}e o dono aceita`, Array.isArray(aceita) && aceita.length, 1);
    await h.fechado(`${tipo} pedido e aceito`);
  }

  /* A volta. */
  t(`${m}o dono mostra sem pedir`, await agir(U.J2, "mostrar"), "visivel");
  t(`${m}os números voltam inteiros`, await h.le(U.J1), r);
  t(`${m}a cópia sai de sala_vitais`, await h.vitais(U.J2), [{ estado: "visivel", resumo: null }]);
  if (S === H[1].S) t(`${m}a barra volta ao token do colega`, await h.barra(U.J1), "ate_a_metade");
  r = await h.publicar();
  t(`${m}e o resumo novo chega inteiro`, await h.le(U.E), r);
  await agir(U.J2, "pedir"); await agir(U.C, "aceitar");
  t(`${m}o co-Mestre volta a mostrar`, await agir(U.C, "mostrar"), "visivel");
  t(`${m}e os números voltam`, await h.le(U.J1), r);

  /* Sair da Sala e voltar: o escondido espera pelo mesmo dono, e já entra cortado. */
  const saiEVolta = async (quando) => {
    await h.sair(U.J2);
    t(`${m}${quando}: fora da Sala os números não ficam`, await h.su("select estado, resumo from public.sala_vitais where sala_id = $1", [S]), [{ estado: "oculto", resumo: null }]);
    await h.voltar(U.J2);
    t(`${m}${quando}: volta escondido antes do primeiro resumo`, await h.le(U.J1), { vitaisOcultos: true });
    const novo = await h.publicar();
    await h.vista();
    await h.fechado(quando);
    await h.donosVeem(quando, novo);
    return novo;
  };
  h.saiEVolta = saiEVolta;
  await agir(U.J2, "pedir"); await agir(U.M, "aceitar");
  r = await saiEVolta("saiu e voltou");
  if (S === H[1].S) { // o Mestre tira pelo documento, e o Desfazer o traz de volta
    let guardado;
    await h.lance((d) => { guardado = d.combatentes.find((c) => c.id === "pj2"); return { ...d, combatentes: d.combatentes.filter((c) => c.id !== "pj2") }; });
    await h.lance((d) => ({ ...d, combatentes: [...d.combatentes, guardado] }));
    t(`${m}tirado e devolvido pelo Mestre: escondido`, await h.le(U.J1), { vitaisOcultos: true });
    r = await h.publicar();
    await h.vista();
    await h.fechado("tirado e devolvido pelo Mestre");
  }
  await agir(U.J2, "mostrar");
  t(`${m}depois da volta ele ainda mostra`, await h.le(U.J1), r);
  await agir(U.J2, "pedir");
  await h.sair(U.J2); await h.voltar(U.J2);
  t(`${m}o pedido pendente não espera`, await h.vitais(U.M), []);
  r = await h.publicar();
  t(`${m}e quem não estava escondido volta à vista`, await h.le(U.J1), r);

  /* Trocar de dono derruba o pedido, e não o escondido. */
  await agir(U.J2, "pedir"); await agir(U.M, "aceitar");
}

/* ---------------------------------------------------------------- um salas.sql antigo colado por cima */

await db.exec(ANTIGO);
for (const h of H) {
  await h.fechado("depois do SQL antigo");
  const r = await h.publicar();
  await h.operar("dano", { valor: 4 }, h.vida);
  await h.operar("gastarPe", { valor: 32101 });
  await h.vista();
  await h.fechado("escrita nova sobre o SQL antigo");
  await h.donosVeem("escrita nova sobre o SQL antigo", r);
  await h.saiEVolta("saiu e voltou sobre o SQL antigo");
  t(`${h.m}o SQL antigo não tira a RPC`, await h.agir(U.J2, "mostrar"), "visivel");
  t(`${h.m}e ela devolve os números`, (await h.le(U.J1)).vitaisOcultos ?? null, null);
  await h.agir(U.J2, "pedir"); await h.agir(U.M, "aceitar");
}
await db.exec(SQL);
for (const h of H) {
  await h.fechado("o salas.sql novo por cima de tudo");
  t(`${h.m}anon não lê nem chama`, [!!(await h.como(null, "select * from public.sala_vitais")).erro, !!(await h.como(null, "select public.ocultar_vitais(null,null,null)")).erro], [true, true]);
  await h.agir(U.J2, "mostrar");
  await h.agir(U.J2, "pedir");
}
await H[0].linhas(U.M, "select public.definir_dono($1,'pj2',$2)", [H[0].S, U.J1]);
t("dono trocado: o pedido cai", await H[0].vitais(U.M), [{ estado: "visivel", resumo: null }]);
t("o dono de antes não lê mais", await H[0].vitais(U.J2), []);
await H[0].linhas(U.M, "select public.remover_combatente($1,'pj2')", [H[0].S]);
t("combatente tirado leva a linha", await H[0].vitais(U.M), []);

/* O escondido não passa para outro dono, e o personagem sem dono é do Mestre. */
{
  const h = H[0];
  const por = (id, dono) => h.linhas(U.M, "select public.adicionar_combatente($1,$2,'personagem','Rui','jogador',null,$3)", [h.S, id, dono]);
  await por("pj2", U.J2);
  await h.agir(U.J2, "pedir"); await h.agir(U.M, "aceitar");
  await h.sair(U.J2);
  await por("pj2", U.J1);
  t("volta com outro dono: à vista", [await h.vitais(U.M), await h.le(U.E)], [[], {}]);
  await por("npc", null);
  t("sem dono, o jogador não pede", await h.agir(U.J1, "pedir", "npc"), "Sem Permissão");
  t("sem dono, o Mestre esconde direto", await h.agir(U.M, "pedir", "npc"), "oculto");
  t("e volta a mostrar", await h.agir(U.C, "mostrar", "npc"), "visivel");
  await h.agir(U.M, "pedir", "npc");
  await h.su("delete from public.salas where id = $1", [h.S]);
  t("a Sala apagada leva tudo", await h.su("select 1 from public.sala_vitais where sala_id = $1", [h.S]), []);
}

/* ---------------------------------------------------------------- o banco sem o mapa */

const db1 = await banco(SO_MODELO_1);
await db1.exec(MIGRA);
const h1 = await historia(db1, 1);
await h1.agir(U.J2, "pedir");
t("sem o SQL do mapa: aceitar", await h1.agir(U.M, "aceitar"), "oculto");
await h1.fechado("sem o SQL do mapa");
await h1.donosVeem("sem o SQL do mapa", AMOSTRA);
await h1.agir(U.M, "mostrar");
t("sem o SQL do mapa: mostrar", await h1.le(U.J1), AMOSTRA);

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHARAM, ${ok} passaram`); process.exit(1); }
console.log(`Vitais Ocultos: TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

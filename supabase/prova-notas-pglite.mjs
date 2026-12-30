/* PROVA DE NOTAS E MATERIAIS COM PÚBLICO NA SALA (VTT dos Encontros, tarefa T-45, entrega E-21, 2026-12-22).
   Plano v1.2, seções 3.10, 4.3 e 4.9. O Supabase de mentira, a rede e o tempo real são os de supabase/prova-mapa-pglite.mjs.

     npm install --prefix <pasta fora do repositório> @electric-sql/pglite@0.5.15
     node supabase/prova-notas-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   VER_AVISOS=1 mostra o que os módulos escreveram no console.

   O ACEITE DA T-45: nota e material só chegam ao público, e nota do Mestre nunca chega ao jogador.

   O QUE ELA PROVA, com o src/nuvem/sala-notas.js, o sala-vtt.js, o sala-projetor.js e o supabase/salas.sql de verdade num
   Postgres de verdade. São sete contas: Mestra e co-Mestre, Lia e Rui (térreo), Nina (porão), um espectador e um de fora.
     1. a nota do Mestre chega pela vista só a quem está no público, e a "Só o Mestre" não aparece em nada que o jogador lê;
     2. a nota de jogador, privada ou pública, com o piso, o autor e o público lidos das colunas;
     3. quem edita e apaga o quê, na loja e no banco;
     4. desenho do jogador e do Mestre, a camada do Mestre fora, e o aviso entre os aparelhos;
     5. material de texto e de imagem, na linha e no arquivo, ao mostrar, restringir, esconder e mostrar de novo;
     6. recusa, rede caída, mapa desligado, época nova e membro removido.

   O QUE ELA NÃO PROVA, e espera docs/vtt-t45-roteiro.md: o tempo real e o PostgREST de verdade, o Worker da mídia, a aba Rede,
   o desenho na tela e o toque no celular. */
import { register } from "node:module";
import { IDENTIDADES } from "./prova-apoio.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const dist = process.argv[2] ?? process.env.PGLITE_DIST;
if (!dist) {
  console.error("Uso: node supabase/prova-mapa-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
await import("../src/systems/afty/afty-derive.js");
const VTT = "../src/systems/afty/encontros/vtt/";
const V = await import("../src/nuvem/sala-vtt.js");
const P = await import("../src/nuvem/sala-projetor.js");
const { ErroDaSala } = await import("../src/nuvem/sala-rede.js");
const { encontroDoDocumento, documentoDoEncontro, argumentosDeTrazer } = await import("../src/nuvem/sala-lance.js");
const { enviarMidia, caminhoDoBloco } = await import("../src/nuvem/sala-midia.js");
const { caminhoMascarado } = await import("../src/nuvem/sala-arte.js");
const { espacosDoEncontro, tokensDoMapa } = await import(`${VTT}tokens.js`);
const { canonicoDaPrevia } = await import(`${VTT}telas/previa-de-jogador.js`);
const { manifestoDaImagem } = await import(`${VTT}telas/mapas.js`);
const { normalizarCena } = await import(`${VTT}contrato-cena.js`);
const { normalizarChaveVtt } = await import(`${VTT}contrato-chave.js`);
const { aplicarNoVtt } = await import("../src/systems/afty/encontros/usar-encontro.js");
const { passoDoVtt } = await import("../src/systems/afty/encontros/redutor.js");
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);

let ok = 0;
const bad = [];
const avisosDoConsole = [];
console.warn = (...a) => avisosDoConsole.push(a.map(String).join(" "));
process.on("exit", (codigo) => { if (codigo !== 0) console.error([...bad, ...(process.env.VER_AVISOS ? avisosDoConsole : [])].join("\n")); });
const J = (v) => JSON.stringify(v);
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (J(ordenar(real)) === J(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${J(real)?.slice(0, 700)} != ${J(esp)?.slice(0, 700)}`);
};

/* ---------------------------------------------------------------- o Supabase de mentira (o mesmo de prova-vtt-pglite.mjs) */

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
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
  grant usage on schema realtime to authenticated; grant select, insert on realtime.messages to authenticated; grant execute on function realtime.topic() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated; grant select, insert, update on storage.objects to authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);

/* ---------------------------------------------------------------- 1. o arquivo inteiro, de novo */

const SQL = readFileSync(new URL("./salas.sql", import.meta.url), "utf8");
const funcoes = async () => (await db.query(`select n.nspname || '.' || p.proname as f, count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'sala_interno') group by 1 order by 1`)).rows;
await db.exec(SQL);
const antesDeRepetir = await funcoes();
for (const vez of [2, 3]) {
  let erro = null;
  try { await db.exec(SQL); } catch (e) { erro = e.message; }
  t(`o salas.sql inteiro pela ${vez}ª vez`, erro, null);
}
t("aplicar de novo não cria função nem sobrecarga", await funcoes(), antesDeRepetir);
await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");

const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), L: uid("b1"), R: uid("b2"), E: uid("e1"), X: uid("f1"), N: uid("b3") };
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'),
  ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Rui"}'), ($5, '{"full_name":"Eva"}'), ($6, '{"full_name":"Fora"}'), ($7, '{"full_name":"Nina"}')`, [U.M, U.C, U.L, U.R, U.E, U.X, U.N]);

async function como(conta, sql, params = []) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: conta, role: "authenticated", is_anonymous: false })]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) { return { erro: e.message }; }
}
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
const su = async (sql, params = []) => (await db.query(sql, params)).rows;

/* ---------------------------------------------------------------- o tempo, a rede e o tempo real de mentira */

const relogio = (() => {
  let agora = Date.now();
  let timers = [];
  const por = (fn, ms, cada) => { const x = { em: agora + ms, fn, cada }; timers.push(x); return () => { x.fora = true; timers = timers.filter((y) => y !== x); }; };
  return {
    agora: () => agora,
    depois: (fn, ms) => por(fn, ms, 0),
    aCada: (fn, ms) => por(fn, ms, ms),
    async avancar(ms) {
      const ate = agora + ms;
      await quieto();
      for (;;) {
        const x = timers.filter((y) => y.em <= ate).sort((a, b) => a.em - b.em)[0];
        if (!x) break;
        agora = Math.max(agora, x.em);
        if (x.cada) x.em = agora + x.cada; else timers = timers.filter((y) => y !== x);
        x.fn();
        await quieto();
      }
      agora = ate;
    },
  };
})();
let noAr = 0;
async function quieto() {
  for (let parados = 0; parados < 6;) { await new Promise((r) => setImmediate(r)); parados = noAr ? 0 : parados + 1; }
}
const contar = (f) => async (...a) => { noAr++; try { return await f(...a); } finally { noAr--; } };

const TIPOS = {
  p_sala: "uuid", p_versao_algoritmo: "integer", p_versao_canonica: "bigint", p_lote: "jsonb", p_conta: "uuid", p_payload: "jsonb", p_dados: "jsonb",
  p_blocos: "jsonb", p_versao: "bigint", p_x: "numeric", p_y: "numeric", p_elevacao: "numeric", p_escondido: "boolean", p_caminho: "jsonb",
  p_custo_m: "numeric", p_aceitar: "boolean", p_bytes: "bigint", p_largura: "integer", p_altura: "integer", p_lance: "jsonb", p_publico: "text",
};
const PUBLICO_EM_JSON = ["gravar_desenho", "mostrar_material"];
const colunaSql = (c) => {
  const [, nome, resto] = /^(\w+):(.+)$/.exec(c) ?? [];
  if (!nome) return c;
  const [base, ...chaves] = resto.split("->");
  return `${base}${chaves.map((k) => `->'${k}'`).join("")} as ${nome}`;
};
const canais = new Set();
const fio = new Map(Object.values(U).map((c) => [c, []])); // conta -> tudo o que chegou a ela
const chegou = (conta, o) => fio.get(conta).push(J(o));

/** O transporte de uma conta, na forma de `transporteDoMapa` e na do projetor. */
function redeDe(conta) {
  const rede = {
    fora: false, chamadas: [], antes: null,
    rpc: contar(async (nome, args) => {
      if (rede.fora) throw new ErroDaSala("Sem Conexão", { rede: true });
      await rede.antes?.(nome, args);
      const nomes = Object.keys(args);
      const tipo = (k) => (PUBLICO_EM_JSON.includes(nome) && k === "p_publico" ? "jsonb" : nome === "registrar_midia" && k === "p_caminho" ? "text" : TIPOS[k] ?? "text");
      const r = await como(conta, `select public.${nome}(${nomes.map((k, i) => `${k} => $${i + 1}::${tipo(k)}`).join(", ")}) as r`,
        nomes.map((k) => (tipo(k) === "jsonb" && args[k] !== null ? J(args[k]) : args[k])));
      rede.chamadas.push({ nome, args, erro: r.erro ?? null });
      if (r.erro) throw Object.assign(new ErroDaSala(r.erro), { codigo: r.erro });
      chegou(conta, r.rows[0].r);
      return r.rows[0].r;
    }),
    ler: contar(async (tabela, colunas, { igual = {}, em = {}, nulo = [], ordem = "id", desc = false, limite = null } = {}) => {
      if (rede.fora) throw new ErroDaSala("Sem Conexão", { rede: true });
      const params = [];
      const p = (v) => `$${params.push(v)}`;
      const onde = [...Object.entries(igual).map(([c, v]) => `${c} = ${p(v)}`), ...Object.entries(em).map(([c, v]) => `${c} = any(${p(v)})`), ...nulo.map((c) => `${c} is null`)];
      const r = await como(conta, `select row_to_json(linha) as j from (select ${colunas.split(",").map(colunaSql).join(", ")} from public.${tabela}
        where ${onde.join(" and ")} order by ${ordem}${desc ? " desc" : ""}${limite ? ` limit ${limite}` : ""}) linha`, params);
      if (r.erro) { bad.push(`leitura recusada: ${tabela} ${colunas}: ${r.erro}`); throw new ErroDaSala(r.erro, { rede: true }); }
      const saida = r.rows.map((x) => x.j);
      chegou(conta, saida);
      return saida;
    }),
    ouvirTabelas: contar(async (topico, tabelas, _sala, fn, aoEntrar) => {
      const pode = (await linhas(conta, "select sala_interno.pode_ouvir($1) as r", [topico]))[0]?.r;
      if (!pode) bad.push(`tópico recusado a ${conta}: ${topico}`);
      const canal = { conta, topico, tabelas, fn, pode, visto: await digitais(conta, tabelas) };
      canais.add(canal);
      if (pode) aoEntrar?.();
      return () => canais.delete(canal);
    }),
    ouvirEventos: contar(async (topico, eventos, fn) => {
      const pode = (await linhas(conta, "select sala_interno.pode_ouvir($1) as r", [topico]))[0]?.r;
      if (!pode) bad.push(`tópico recusado a ${conta}: ${topico}`);
      const canal = { conta, topico, eventos, fn, pode, tabelas: [], visto: {} };
      canais.add(canal);
      return () => canais.delete(canal);
    }),
  };
  rede.ouvir = rede.ouvirTabelas;
  return rede;
}
/* O tempo real: cada canal ouve só a mudança nas linhas que a conta lê (o corte do Supabase), e o Broadcast do tópico dela. */
async function digitais(conta, tabelas) {
  const d = {};
  for (const tab of tabelas) {
    d[tab] = (await linhas(conta, `select md5(coalesce(string_agg(linha::text, '|' order by linha::text), '')) as h from public.${tab} linha where sala_id = $1`, [S]))[0]?.h;
  }
  return d;
}
let ultimaMensagem = 0;
async function espalhar() {
  let houve = false;
  for (const canal of [...canais]) {
    if (!canal.tabelas.length || !canal.pode) continue;
    const agora = await digitais(canal.conta, canal.tabelas);
    const antes = canal.visto;
    canal.visto = agora;
    for (const tab of canal.tabelas) if (agora[tab] !== antes[tab]) { houve = true; canal.fn(tab); }
  }
  for (const m of await su("select id, topic, event, payload from realtime.messages where id > $1 order by id", [ultimaMensagem])) {
    ultimaMensagem = Number(m.id);
    for (const canal of [...canais]) {
      if (canal.topico !== m.topic || !canal.pode) continue;
      if (canal.eventos?.includes(m.event)) { houve = true; chegou(canal.conta, m.payload); canal.fn(m.event, m.payload); }
    }
  }
  return houve;
}
/** Deixa a Sala inteira assentar: projetor, leituras, tempo real. */
async function assentar(minimo = 1) {
  for (let i = 0, parado = 0; i < 40 && parado < 2; i++) {
    await relogio.avancar(400);
    parado = await espalhar() || i < minimo ? 0 : parado + 1;
  }
}

/* A mídia: o Worker de mentira guarda os bytes, e lê e grava pelas mesmas funções do banco. */
const arquivos = new Map();
const recusados = [];
const conferir = async (conta, funcao, caminho) => (await linhas(conta, `select sala_interno.${funcao}($1) as r`, [caminho]))[0]?.r === true;
const midiaDe = (conta, rede) => V.criarMidiaDaSala({
  salaId: S, rpc: rede.rpc, base: "https://midia.exemplo", token: async () => "jwt",
  enviar: contar((x) => enviarMidia({
    ...x,
    enviar: async (url, { body }) => {
      const caminho = url.split("/m/")[1];
      if (!await conferir(conta, "pode_gravar_midia", caminho)) return { ok: false, status: 404 };
      arquivos.set(caminho, new Uint8Array(body));
      return { ok: true, status: 200 };
    },
  })),
  baixar: contar(async ({ caminho }) => {
    if (!await conferir(conta, "pode_ler_midia", caminho)) { recusados.push([conta, caminho]); return { ok: false }; }
    chegou(conta, caminho);
    return arquivos.has(caminho) ? { ok: true, blob: new Blob([arquivos.get(caminho)]) } : { ok: false };
  }),
});
const webp = (n, semente) => {
  const b = new Uint8Array(n);
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(b.buffer).setUint32(4, n - 8, true);
  b.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c], 8);
  new DataView(b.buffer).setUint32(16, n - 20, true);
  for (let i = 20; i < n; i++) b[i] = (i * 31 + semente) & 255;
  return b;
};
let nRecorte = 0;
const recortar = async () => ({ ok: true, bytes: webp(60, ++nRecorte) });
const armazemNovo = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

/* ---------------------------------------------------------------- 2. a abertura, no aparelho da Mestra */

/* O térreo tem uma parede no meio com uma porta comum e uma secreta. O porão é outro mapa. Lia está à esquerda, no térreo. */
const [SHA1, SHA2] = ["a".repeat(64), "b".repeat(64)];
const cenaLocal = normalizarCena({
  id: "c1", nome: "Taverna", largura: 2048, altura: 2048, grade: { celulaPx: 64, metrosPorCelula: 1 }, ambiente: { luz: "plena" },
  pisos: [
    {
      id: "terreo", nome: "NomeDoTerreo", ordem: 0, mapas: [{ id: "m1", midia: SHA1, x: 0, y: 0, largura: 2048, altura: 2048 }],
      paredes: [[0, 200], [400, 900], [1100, 2048]].map(([a, b], i) => ({ id: `w${i}`, a: [1024, a], b: [1024, b], tipo: "parede" })),
      portas: [{ id: "porta-secreta", a: [1024, 200], b: [1024, 400], estado: "fechada", secreta: true }, { id: "porta-comum", a: [1024, 900], b: [1024, 1100], estado: "fechada" }],
    },
    { id: "porao", nome: "NomeDoPorao", ordem: 1, mapas: [{ id: "m2", midia: SHA2, x: 0, y: 0, largura: 2048, altura: 2048 }], paredes: [], portas: [] },
  ],
});
const notaDoMestre = (id, titulo, x, y, publico) => ({ id, x, y, titulo, texto: `texto de ${titulo}`, publico, piso: "terreo" });
cenaLocal.notas.push(
  notaDoMestre("n-segredo", "SegredoDoMestre", 310, 330, "mestre"),
  notaDoMestre("n-todos", "AvisoParaTodos", 320, 350, "todos"),
  notaDoMestre("n-lia", "SoParaALia", 340, 360, [U.L]),
  notaDoMestre("n-rui", "SoParaORui", 350, 380, [U.R]),
  notaDoMestre("n-longe", "LongeDeTodos", 1900, 1900, "todos"),
);
const depositoDaMestra = {
  manifestos: async (shas) => Object.fromEntries(shas.filter((s) => s === SHA1 || s === SHA2).map((s) => [s, manifestoDaImagem(2048, 2048)])),
  lerBloco: async () => new Blob([webp(40, 1)]),
};
const semDeposito = { manifestos: async () => ({}), lerBloco: async () => null };
const lojaDe = (...cenas) => ({ lerCena: (id) => cenas.find((c) => c.id === id) ?? null, flush: async () => ({ ok: true }) });
const criatura = (id, nome, visao) => ({ id, tipo: "criatura", motor: "afty", nome, visao, iniciativa: { total: 10, mod: 0 }, flags: { lado: "inimigo" }, ficha: {} });
const encontroLocal = encontroDoDocumento({
  id: "enc1", versao: 2, nome: "Mesa", status: "planejando", rodada: 1, ativoId: null,
  regras: { modo: "livre", excecoes: {}, arteDoMapa: "estrito" },
  combatentes: [criatura("orc-oculto", "OrcOculto", "oculta"), criatura("lobo", "LoboVisto", "nome"), criatura("urso-escondido", "UrsoEscondido", "nome"),
    criatura("harpia-longe", "HarpiaLonge", "nome")],
});
const chaveLocal = normalizarChaveVtt({
  encontroId: "enc1", cenaAtiva: "c1", movimento: { modo: "livre", limitarAoDeslocamento: false },
  tokens: {
    lobo: { cenaId: "c1", piso: "terreo", x: 351, y: 1507 }, "orc-oculto": { cenaId: "c1", piso: "terreo", x: 623, y: 617 },
    "urso-escondido": { cenaId: "c1", piso: "terreo", x: 419, y: 733, escondido: true }, "harpia-longe": { cenaId: "c1", piso: "terreo", x: 1717, y: 1523 },
  },
});

const [sala] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa VTT',2)");
const S = sala.sala_id;
const redeM = redeDe(U.M);
const midiaM = midiaDe(U.M, redeM);
const encontro0 = await V.prepararMapaDaSala({
  salaId: S, encontro: encontroLocal, chave: chaveLocal, rpc: redeM.rpc, midia: midiaM, lojaDeCenas: lojaDe(cenaLocal), deposito: depositoDaMestra, recortar,
});
t("a abertura: a cena e os 32 blocos no banco antes do Encontro e de qualquer jogador",
  [(await su("select cena_id, versao::int as v from public.sala_cenas where sala_id = $1", [S])), arquivos.size,
    (await su("select count(*)::int as n from public.sala_encontro where sala_id = $1", [S]))[0].n, (await su("select count(*)::int as n from public.sala_membros where sala_id = $1", [S]))[0].n],
  [[{ cena_id: "c1", v: 1 }], 32, 0, 1]);
t("a abertura: nenhum bloco leva geometria", (await su("select count(*)::int as n from public.sala_cena_blocos where sala_id = $1", [S]))[0].n, 0);
t("a abertura: a mesa vai na publicação e a arte do mapa fica", [encontro0.regras.mesa.cenaAtiva, encontro0.regras.modo, encontro0.regras.arteDoMapa], ["c1", "livre", "estrito"]);

/* ---------- a lista da Sala de cada Mestre: o Encontro do banco, e cada mudança vira um lance ---------- */

let nOp = 0;
function listaDe(rede) {
  let encontro = null;
  let versao = 0;
  let fila = Promise.resolve();
  const ouvintes = new Set();
  const ler = async () => {
    const [l] = await rede.ler("sala_encontro", "versao,documento", { igual: { sala_id: S }, ordem: "sala_id" });
    if (l && Number(l.versao) > versao) { versao = Number(l.versao); encontro = encontroDoDocumento(l.documento); for (const f of ouvintes) f(); }
  };
  return {
    reler: ler,
    ler: () => ({ encontros: encontro ? [encontro] : [] }),
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    atualizar(_id, fn) {
      encontro = fn(encontro);
      for (const f of ouvintes) f();
      fila = fila.then(contar(async () => {
        for (let i = 0; i < 3; i++) {
          try {
            const r = await rede.rpc("gravar_encontro", { p_sala: S, p_lance: { opId: `lance${++nOp}`, esperado: { versao }, documento: documentoDoEncontro(encontro) } });
            versao = Number(r.versao);
            return;
          } catch (e) { if (e.codigo !== "Versão Mudou") throw e; versao = 0; await ler(); encontro = fn(encontro); }
        }
      })).catch((e) => bad.push(`lance recusado: ${e.codigo}`));
      return fila;
    },
  };
}
const gravarLance = async (doc, versao = 0) => redeM.rpc("gravar_encontro", { p_sala: S, p_lance: { opId: `lance${++nOp}`, esperado: { versao }, documento: doc } });
await gravarLance(documentoDoEncontro(encontro0));

for (const [conta, papel] of [[U.L, "jogador"], [U.R, "jogador"], [U.E, "espectador"], [U.C, "jogador"], [U.N, "jogador"]]) {
  await linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, papel]);
}
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
for (const [conta, id, nome] of [[U.L, "pj-lia", "Lia do Térreo"], [U.R, "pj-rui", "Rui do Porão"], [U.N, "pj-nina", "Nina do Porão"]]) {
  const a = argumentosDeTrazer({ op: `traz${++nOp}`, combatente: id, nome, rolagem: { natural: 11, mod: 1, total: 12 } });
  await linhas(conta, "select public.trazer_personagem($1,$2,$3,$4,$5,$6)", [S, a.op, a.combatente, J(a.fichaRef), a.nome, J(a.iniciativa)]);
}
const epocaDe = async (conta) => Number((await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]))[0].epoca_vista);
const papelDe = (c) => (c === U.M || c === U.C ? "mestre" : "jogador");

async function mestre(conta, { rede = redeDe(conta), midia = midiaDe(conta, rede), deposito, loja, comProjetor = true }) {
  const lista = listaDe(rede);
  await lista.reler();
  let apoio = null;
  const mapa = V.criarMapaDaSala({
    salaId: S, encontroId: "enc1", transporte: rede, lista, aplicarNoVtt, lojaLocal: loja, deposito, midia, recortar, papelDe, relogio,
    contasComVista: (p) => apoio?.contasComVista(p) ?? [],
  });
  await mapa.pronto;
  const encerrar = [() => mapa.desligar()];
  const epMestres = Number((await su("select epoca_mestres from public.salas where id = $1", [S]))[0].epoca_mestres);
  encerrar.push(await rede.ouvirTabelas(`sala:${S}:mestres:${epMestres}`, ["sala_encontro"], S, () => lista.reler()));
  encerrar.push(await rede.ouvirEventos(`sala:${S}:mestres:${epMestres}`, ["ping"], (_e, m) => mapa.receberPing(m, conta)));
  let projetor = null;
  const avisosDoProjetor = [];
  if (comProjetor) {
    apoio = V.apoioDoProjetor({ transporte: rede, tokensDoMapa, tamanhoManual: mapa.tamanhoManual });
    projetor = P.criarProjetorDaSala({
      salaId: S, conta, epoca: await epocaDe(conta), transporte: apoio.transporte, tokensDoMapa: apoio.tokensDoMapa, canonicoDaPrevia, relogio,
      armazem: armazemNovo(), lerManifestos: mapa.manifestosDoProjetor,
      calculo: P.criarCalculo({ criarWorker: () => { const calcular = P.criarCalculador(); return {
        postMessage(m) { if (m.tipo !== "esperar") { const d = structuredClone(m); setImmediate(() => { let volta; try { volta = { id: d.id, resultado: calcular(d.pedido), ms: 1 }; } catch { volta = { id: d.id, erro: true }; } this.onmessage?.({ data: structuredClone(volta) }); }); } },
        terminate() {},
      }; } }),
    });
    projetor.receber({ ...P.localDoEstado({ encontro: lista.ler().encontros[0], sessoes: {}, fichas: {}, derivado: { derivados: {}, resumos: {} } }, espacosDoEncontro), retratos: {} });
    encerrar.push(() => projetor.desligar());
  }
  const fazer = (acao) => mapa.fonteVtt.gravar(passoDoVtt(acao), { agora: relogio.agora() });
  return { conta, rede, lista, mapa, midia, projetor, avisosDoProjetor, fazer, chave: () => mapa.fonteVtt.ler(), token: (id) => mapa.fonteVtt.ler()?.tokens[id] ?? null, sair: () => encerrar.forEach((f) => f()) };
}

const M = await mestre(U.M, { rede: redeM, midia: midiaM, deposito: depositoDaMestra, loja: lojaDe(cenaLocal) });
await M.mapa.semearTokens(chaveLocal);
await assentar();
t("a abertura: os tokens do aparelho entram na Sala, com o Esconder", Object.fromEntries(Object.entries(M.chave().tokens).map(([id, k]) => [id, [k.x, k.y, k.escondido]])),
  { lobo: [351, 1507, false], "orc-oculto": [623, 617, false], "urso-escondido": [419, 733, true], "harpia-longe": [1717, 1523, false] });
const C = await mestre(U.C, { deposito: semDeposito, loja: lojaDe() });
for (const [id, piso, x, y] of [["pj-lia", "terreo", 303, 311], ["pj-rui", "terreo", 400, 420], ["pj-nina", "porao", 1733, 337]]) {
  t(`o co-Mestre coloca ${id}`, C.fazer({ tipo: "COLOCAR_TOKEN", id, cenaId: "c1", piso, x, y }).ok, true);
}
await assentar();
t("os dois Mestres com o mesmo mapa", [Object.keys(C.chave().tokens).length, C.chave().tokens], [7, M.chave().tokens]);
t("os avisos dos dois Mestres", [M.mapa.ler().avisos, C.mapa.ler().avisos], [[], []]);

/* ---------- quem joga e quem assiste ---------- */

async function vista(conta, papel, { armazem = armazemNovo() } = {}) {
  const rede = redeDe(conta);
  let epoca = await epocaDe(conta);
  const v = V.criarVistaDaSala({
    salaId: S, conta, papel, epocaVista: () => epoca, transporte: rede, midia: midiaDe(conta, rede), armazem, relogio,
    completar: async (b) => b ?? new Blob([]),
  });
  await v.pronto;
  return {
    v, rede, armazem, sair: () => v.desligar(),
    /** O retrato da Sala chegou: a época nova, como o MapaDoJogador faz. */
    async retrato() { epoca = await epocaDe(conta); v.conferirEpoca(); await assentar(); },
    ids: () => v.ler().tokens.map((k) => k.id).sort(), token: (id) => v.ler().tokens.find((k) => k.id === id) ?? null,
  };
}
const L = await vista(U.L, "jogador");
const R = await vista(U.R, "jogador");
const E = await vista(U.E, "espectador");
await assentar();
t("a sonda do mapa responde para o jogador e para o espectador", [L.v.ler().ligado, R.v.ler().ligado, E.v.ler().ligado], [true, true, true]);
t("a sonda recusa quem é de fora", await V.mapaLigado({ rpc: redeDe(U.X).rpc, salaId: S }), false);

/* ---------------------------------------------------------------- as lojas de notas */

const N = await import("../src/nuvem/sala-notas.js");
const ED = await import(`${VTT}ferramentas/edicao.js`);
await assentar();

const membros = {};
const lerMembros = async () => {
  for (const m of await su("select conta, nome, papel, epoca_vista, removido_em from public.sala_membros where sala_id = $1", [S])) membros[m.conta] = m;
};
await lerMembros();
let nImagem = 0;
async function loja(conta, papel, { midia = null, epoca = null } = {}) {
  const rede = redeDe(conta);
  let ep = epoca ?? (papel === "mestre" ? 0 : await epocaDe(conta));
  const l = N.criarNotasDaSala({
    salaId: S, conta, papel, transporte: rede, midia: midia ?? midiaDe(conta, rede), membros: () => membros, relogio,
    epocaVista: () => ep, converter: async (arquivo) => ({ ok: true, bytes: webp(80, (await arquivo.text()).length + (nImagem += 1) * 0) }),
  });
  await l.pronto;
  return { conta, papel, l, rede, async novaEpoca() { ep = await epocaDe(conta); l.conferirEpoca(); await assentar(); }, sair: () => l.desligar() };
}
const nM = await loja(U.M, "mestre");
const nC = await loja(U.C, "mestre");
const nL = await loja(U.L, "jogador");
const nR = await loja(U.R, "jogador");
const nN = await loja(U.N, "jogador");
const nE = await loja(U.E, "espectador");
await assentar();

/* A cena de cada um: a canônica do Mestre, e a da vista de quem joga. */
const canonica = () => M.mapa.lojaDeCenas.lerCena("c1");
const naTela = (x, piso = "terreo") => x.v.vistaDoPiso("c1", piso)?.cena ?? null;
const notasDe = (cena) => (cena?.notas ?? []).map((n) => n.id).sort();
const desenhosDe = (cena) => (cena?.desenhos ?? []).map((d) => d.id).sort();
const N_ = await vista(U.N, "jogador");
await assentar();
const veL = () => nL.l.cenaCom(naTela(L));
const veR = () => nR.l.cenaCom(naTela(R));
const veE = () => nE.l.cenaCom(naTela(E));
const veN = () => nN.l.cenaCom(naTela(N_, "porao"));
const veM = () => nM.l.cenaCom(canonica());
const gravarNaCanonica = (passo) => M.mapa.lojaDeCenas.editar("c1", passo);
const editarM = (passo) => nM.l.editar(canonica(), passo, gravarNaCanonica);
const editarJ = (x, cena, passo) => x.l.editar(cena, passo);
const nota = (id, titulo, publico, autor, extra = {}) => ED.montarNota({ id, x: 330, y: 340, titulo, texto: `texto de ${titulo}`, publico, piso: "terreo", autor, ...extra }).nota;
const traco = (id, autor, extra = {}) => ED.montarDesenho({ id, autor, forma: "linha", cor: "#ff0000", pontos: [[300, 300], [360, 360]], piso: "terreo", publico: "todos", ...extra }).desenho;
const doBanco = async (id) => (await su("select autor, piso, camada, publico, apagado, dados from public.sala_desenhos where sala_id = $1 and desenho_id = $2", [S, id]))[0] ?? null;
/* Tudo o que a conta poderia ler de qualquer tabela da Sala, mais tudo o que baixou ou ouviu. */
const tudoDe = async (conta) => `${await lido(conta, TABELAS)}\n${fio.get(conta).join("\n")}`;
const nenhum = (texto, proibidos) => proibidos.filter((p) => texto.includes(p));

const TABELAS = (await su("select table_name as n from information_schema.tables where table_schema = 'public' and (table_name like 'sala\\_%' or table_name = 'salas') order by 1")).map((x) => x.n);
async function lido(conta, tabelas) {
  const out = [];
  for (const tab of tabelas) {
    const r = await como(conta, `select row_to_json(linha)::text as j from public.${tab} linha`);
    if (r.erro && !/permission denied/.test(r.erro)) bad.push(`leitura de ${tab}: ${r.erro}`);
    out.push(...(r.rows ?? []).map((x) => `${tab} ${x.j}`));
  }
  return out.join("\n");
}

/* ---------------------------------------------------------------- 1. a nota do Mestre */

t("a nota do Mestre: cada um só a do seu público, e só onde vê", [notasDe(veL()), notasDe(veR()), notasDe(veE()), notasDe(veN())],
  [["n-lia", "n-todos"], ["n-rui", "n-todos"], ["n-todos"], []]);
t("a Mestra vê as cinco", notasDe(veM()), ["n-lia", "n-longe", "n-rui", "n-segredo", "n-todos"]);
t("nada do que Lia lê, baixa ou ouve tem a nota de outro", nenhum(await tudoDe(U.L), ["SegredoDoMestre", "SoParaORui", "LongeDeTodos"]), []);
t("nada do que Rui lê, baixa ou ouve tem a nota de outro", nenhum(await tudoDe(U.R), ["SegredoDoMestre", "SoParaALia", "LongeDeTodos"]), []);
t("o espectador só tem a de todos", nenhum(await tudoDe(U.E), ["SegredoDoMestre", "SoParaALia", "SoParaORui", "LongeDeTodos"]), []);
t("Nina, no outro piso, não recebe nota nenhuma do térreo", nenhum(await tudoDe(U.N), ["SegredoDoMestre", "AvisoParaTodos", "SoParaALia", "SoParaORui"]), []);
t("a nota do Mestre nunca vai a sala_desenhos", (await su("select count(*)::int as n from public.sala_desenhos where sala_id = $1", [S]))[0].n, 0);
t("o jogador não muda nem apaga a nota do Mestre", [editarJ(nL, naTela(L), ED.passoEditarNota("n-todos", { titulo: "x" })), editarJ(nL, naTela(L), ED.passoApagarNota("n-todos"))],
  [{ ok: false, erro: "Sem Permissão" }, { ok: false, erro: "Sem Permissão" }]);
t("o jogador não muda a cena por fora das notas e dos desenhos", editarJ(nL, naTela(L), (c) => ({ ...c, nome: "Outra" })), { ok: false, erro: "Sem Permissão" });
t("o espectador não escreve", editarJ(nE, naTela(E), ED.passoAdicionarNota(nota("n-e", "DoEspectador", "todos", U.E))), { ok: false, erro: "Sem Permissão" });

/* a Mestra cria uma nota para uma jogadora escolhida: cena canônica, projeção, e só ela recebe */
t("a Mestra cria nota para um escolhido", editarM(ED.passoAdicionarNota(nota("n-nova", "EscolhaDoRui", [U.R], U.M))), { ok: true });
await assentar();
t("chega só ao escolhido", [notasDe(veR()).includes("n-nova"), notasDe(veL()).includes("n-nova"), notasDe(veE()).includes("n-nova")], [true, false, false]);
t("e mora na cena canônica, não em linha", [(await su("select count(*)::int as n from public.sala_desenhos where sala_id = $1", [S]))[0].n,
  nenhum(await tudoDe(U.L), ["EscolhaDoRui"])], [0, []]);

/* ---------------------------------------------------------------- 2. a nota de jogador */

const antesDosSinais = nL.rede.chamadas.length;
t("Lia anota só para ela", editarJ(nL, naTela(L), ED.passoAdicionarNota(nota("n-privada", "PrivadaDaLia", [U.L], U.L))), { ok: true });
t("aparece na hora para ela", notasDe(veL()).includes("n-privada"), true);
t("e para todos", editarJ(nL, naTela(L), ED.passoAdicionarNota(nota("n-publica", "PublicaDaLia", "todos", U.L))), { ok: true });
await assentar();
const privada = await doBanco("n-privada");
t("no banco: autor, piso, camada e público explícitos", [privada.autor, privada.piso, privada.camada, privada.publico, privada.dados.tipo, privada.dados.camada],
  [U.L, "terreo", "publica", [U.L], "nota", "publica"]);
t("o sinal de quem joga é o ping sem ponto, para os Mestres",
  nL.rede.chamadas.slice(antesDosSinais).filter((c) => c.nome === "emitir").map((c) => [c.args.p_publico, c.args.p_evento, c.args.p_payload, c.erro]).at(-1),
  ["mestres", "ping", { sinal: "notas" }, null]);
t("o mapa ignora esse ping", [M.mapa.ler().pings, L.v.ler().pings], [[], []]);
t("sem esperar a releitura: os Mestres veem as duas", [notasDe(veM()).filter((x) => /priv|publ/.test(x)), notasDe(nC.l.cenaCom(canonica())).filter((x) => /priv|publ/.test(x))],
  [["n-privada", "n-publica"], ["n-privada", "n-publica"]]);
t("o autor gravado é o da coluna", veM().notas.find((n) => n.id === "n-publica").autor, U.L);
t("quem tem área no piso vê a pública e não a privada", [notasDe(veR()).filter((x) => /priv|publ/.test(x)), notasDe(veE()).filter((x) => /priv|publ/.test(x))],
  [["n-publica"], ["n-publica"]]);
t("quem está noutro piso não vê nenhuma", notasDe(veN()), []);
t("a privada não chega a Rui, ao espectador nem a Nina", [nenhum(await tudoDe(U.R), ["PrivadaDaLia"]), nenhum(await tudoDe(U.E), ["PrivadaDaLia"]), nenhum(await tudoDe(U.N), ["PrivadaDaLia", "PublicaDaLia"])], [[], [], []]);

/* autor, público e piso forjados dentro de `dados` não valem nada */
await nL.rede.rpc("gravar_desenho", { p_sala: S, p_op: "forjada", p_desenho_id: "n-forjada", p_cena_id: "c1", p_piso: "terreo",
  p_dados: { tipo: "nota", camada: "publica", x: 330, y: 340, titulo: "ForjadaDaLia", texto: "", autor: U.M, publico: "todos", piso: "porao" }, p_publico: [U.L] });
await nM.l.reler();
t("autor, público e piso vêm das colunas", (({ autor, publico, piso }) => [autor, publico, piso])(veM().notas.find((n) => n.id === "n-forjada")), [U.L, [U.L], "terreo"]);
t("e a forjada não chega a ninguém além de Lia e dos Mestres", nenhum(await tudoDe(U.R), ["ForjadaDaLia"]), []);

/* ---------------------------------------------------------------- 3. quem edita o quê */

t("Lia edita a própria", editarJ(nL, naTela(L), ED.passoEditarNota("n-publica", { titulo: "PublicaEditada" })), { ok: true });
await assentar();
t("e Rui recebe a edição pelo aviso do Mestre", veR().notas.find((n) => n.id === "n-publica").titulo, "PublicaEditada");
t("Rui não edita nem apaga a de Lia, na loja", [editarJ(nR, naTela(R), ED.passoEditarNota("n-publica", { titulo: "x" })), editarJ(nR, naTela(R), ED.passoApagarNota("n-publica"))],
  [{ ok: false, erro: "Sem Permissão" }, { ok: false, erro: "Sem Permissão" }]);
const noBanco = async (x, nome, args) => { try { await x.rede.rpc(nome, { p_sala: S, ...args }); return null; } catch (e) { return e.codigo; } };
t("nem no banco", [
  await noBanco(nR, "gravar_desenho", { p_op: "rui1", p_desenho_id: "n-publica", p_cena_id: "c1", p_piso: "terreo", p_dados: { tipo: "nota", camada: "publica" }, p_publico: "todos" }),
  await noBanco(nR, "apagar_desenho", { p_op: "rui2", p_desenho_id: "n-publica" }),
  await noBanco(nN, "gravar_desenho", { p_op: "nina1", p_desenho_id: "n-nina", p_cena_id: "c1", p_piso: "terreo", p_dados: { tipo: "nota", camada: "publica", x: 1, y: 1 }, p_publico: "todos" }),
  await noBanco(nL, "gravar_desenho", { p_op: "lia-m", p_desenho_id: "d-mestre", p_cena_id: "c1", p_piso: "terreo", p_dados: { tipo: "desenho", camada: "mestre" }, p_publico: "todos" }),
], ["Sem Permissão", "Sem Permissão", "Sem Permissão", "Sem Permissão"]);

t("a Mestra edita o texto da privada de Lia", editarM(ED.passoEditarNota("n-privada", { titulo: "PrivadaRevista" })), { ok: true });
await assentar();
t("e ela continua privada, do mesmo autor", (({ autor, publico }) => [autor, publico])(await doBanco("n-privada")), [U.L, [U.L]]);
t("Lia lê a revisão, Rui nada", [veL().notas.find((n) => n.id === "n-privada").titulo, nenhum(await tudoDe(U.R), ["PrivadaRevista"])], ["PrivadaRevista", []]);
t("Só o Mestre numa nota de jogador vira só o autor", editarM(ED.passoEditarNota("n-publica", { publico: "mestre" })), { ok: true });
await assentar();
t("some de quem deixou o público, sem esperar a releitura periódica", [(await doBanco("n-publica")).publico, notasDe(veR()).includes("n-publica"), notasDe(veE()).includes("n-publica"), notasDe(veL()).includes("n-publica")],
  [[U.L], false, false, true]);
t("a Mestra escolhe um jogador na nota de outro", editarM(ED.passoEditarNota("n-publica", { publico: [U.R] })), { ok: true });
await assentar();
t("o escolhido passa a ver, o autor continua", [notasDe(veR()).includes("n-publica"), notasDe(veL()).includes("n-publica"), notasDe(veE()).includes("n-publica")], [true, true, false]);
t("a Mestra apaga a nota de jogador", editarM(ED.passoApagarNota("n-publica")), { ok: true });
await assentar();
t("some de todos, e o conteúdo sai do banco", [notasDe(veL()).includes("n-publica"), notasDe(veR()).includes("n-publica"), (await doBanco("n-publica")).dados], [false, false, {}]);

/* ---------------------------------------------------------------- 4. desenhos */

t("Lia desenha", editarJ(nL, naTela(L), ED.passoAdicionarDesenho(traco("d-lia", U.L))), { ok: true });
t("a Mestra desenha na camada pública", editarM(ED.passoAdicionarDesenho(traco("d-mestra", U.M))), { ok: true });
t("e na camada do Mestre", editarM(ED.passoAdicionarDesenho(traco("d-oculto", U.M, { camada: "mestre", cor: "#123456" }))), { ok: true });
await assentar();
t("o desenho do Mestre chega a quem tem área, e a camada dele não", [desenhosDe(veL()), desenhosDe(veR()), desenhosDe(veE())], [["d-lia", "d-mestra"], ["d-lia", "d-mestra"], ["d-lia", "d-mestra"]]);
t("Nina não vê desenho do térreo", desenhosDe(veN()), []);
t("os Mestres veem os três", [desenhosDe(veM()), desenhosDe(nC.l.cenaCom(canonica()))], [["d-lia", "d-mestra", "d-oculto"], ["d-lia", "d-mestra", "d-oculto"]]);
t("o desenho público do Mestre também fica na cena, que é o que a Sala fechada devolve", canonica().desenhos.map((d) => d.id).sort(), ["d-mestra", "d-oculto"]);
t("a camada do Mestre fica na cena canônica", [await doBanco("d-oculto"), nenhum(await tudoDe(U.L), ["d-oculto", "#123456"])], [null, []]);
t("Rui não apaga o desenho de Lia", editarJ(nR, naTela(R), ED.passoApagarDesenhos(["d-lia"])), { ok: false, erro: "Sem Permissão" });
t("a Mestra apaga o de Lia e o dela de uma vez", editarM(ED.passoApagarDesenhos(["d-lia", "d-mestra", "d-oculto"])), { ok: true });
await assentar();
t("somem todos", [desenhosDe(veL()), desenhosDe(veR()), desenhosDe(veM())], [[], [], []]);

/* ---------------------------------------------------------------- 4b. o id repetido
   Quem joga escolhe o id da linha que grava. Rui repete o id de uma nota que recebeu pela vista, ou o de um desenho que ficou na
   cena sem linha (a Sala reaberta), e espera a Mestra escrever nele. */

const repetir = (id, tipo, extra = {}) => noBanco(nR, "gravar_desenho", { p_op: `rep-${id}`, p_desenho_id: id, p_cena_id: "c1", p_piso: "terreo",
  p_dados: { tipo, camada: "publica", ...(tipo === "nota" ? { x: 330, y: 340, titulo: "IscaDoRui", texto: "" } : { forma: "linha", cor: "#ff0000", pontos: [[300, 300], [360, 360]] }), ...extra }, p_publico: [U.R] });
const reler = async () => { await nM.l.reler(); await nC.l.reler(); };
t("o banco aceita o id repetido, e por isso quem protege é a loja do Mestre", [await repetir("n-todos", "nota"), await repetir("n-rui", "nota")], [null, null]);
await reler();
t("a Mestra segue vendo a nota dela, não a isca", veM().notas.filter((n) => n.id === "n-todos").map((n) => n.titulo), ["AvisoParaTodos"]);
t("a Mestra passa a de todos para Só o Mestre com texto novo", editarM(ED.passoEditarNota("n-todos", { titulo: "SoMeuAgora", texto: "TextoSecretoUm", publico: "mestre" })), { ok: true });
t("e passa a de Rui para só Lia", editarM(ED.passoEditarNota("n-rui", { titulo: "AgoraDaLia", texto: "TextoSecretoDois", publico: [U.L] })), { ok: true });
await assentar();
t("Rui não lê o texto novo de nenhuma das duas", nenhum(await tudoDe(U.R), ["SoMeuAgora", "TextoSecretoUm", "AgoraDaLia", "TextoSecretoDois"]), []);
t("o texto do Mestre não entrou em linha nenhuma", (await su("select count(*)::int as n from public.sala_desenhos where dados::text like '%TextoSecreto%'"))[0].n, 0);
t("e a cena tem as duas mudanças", canonica().notas.filter((n) => ["n-todos", "n-rui"].includes(n.id)).map((n) => n.texto).sort(), ["TextoSecretoDois", "TextoSecretoUm"]);

/* o desenho da cena sem linha, como numa Sala reaberta */
gravarNaCanonica(ED.passoAdicionarDesenho(traco("d-antigo", U.M)));
await assentar();
t("Rui repete o id do desenho antigo", await repetir("d-antigo", "desenho"), null);
await reler();
t("a Mestra o leva para a camada do Mestre", editarM((c) => ({ ...c, desenhos: c.desenhos.map((d) => (d.id === "d-antigo" ? { ...d, camada: "mestre", cor: "#abcdef" } : d)) })), { ok: true });
await assentar();
t("Rui não lê o desenho escondido", [nenhum(await tudoDe(U.R), ["#abcdef"]), (await su("select count(*)::int as n from public.sala_desenhos where dados::text like '%abcdef%'"))[0].n], [[], 0]);

/* a nota apagada por outro caminho com o formulário aberto: o Salvar não pode cair na isca */
t("Rui repete o id de uma terceira", await repetir("n-nova", "nota"), null);
await reler();
veM();
gravarNaCanonica(ED.passoApagarNota("n-nova"));
await assentar();
editarM(ED.passoEditarNota("n-nova", { titulo: "FormAberto", texto: "TextoSecretoTres" }));
await assentar();
t("o Salvar do formulário aberto não grava na isca", [nenhum(await tudoDe(U.R), ["TextoSecretoTres"]), veM().notas.some((n) => n.id === "n-nova")], [[], false]);

/* ---------------------------------------------------------------- 5. materiais */

const arquivoDe = (texto) => ({ text: async () => texto });
const materiaisDe = (x) => x.l.ler().materiais.map((m) => m.titulo).sort();
const chegaramA = (x) => x.l.ler().chegaram.map((id) => x.l.ler().materiais.find((m) => m.id === id)?.titulo);
const rTexto = await nM.l.mostrar({ tipo: "texto", titulo: "CartaDaLia", texto: "conteudo da carta", publico: [U.L] });
await assentar();
t("a Mestra mostra um texto a uma jogadora", [rTexto.ok, materiaisDe(nL), materiaisDe(nR), materiaisDe(nE), materiaisDe(nN), materiaisDe(nC)],
  [true, ["CartaDaLia"], [], [], [], ["CartaDaLia"]]);
t("a janela abre só para ela", [chegaramA(nL), chegaramA(nR), chegaramA(nM), chegaramA(nC)], [["CartaDaLia"], [], [], []]);
nL.l.vi(rTexto.id);
t("vista, não reabre", chegaramA(nL), []);
t("a carta não chega a mais ninguém", [nenhum(await tudoDe(U.R), ["CartaDaLia", "conteudo da carta"]), nenhum(await tudoDe(U.E), ["CartaDaLia"])], [[], []]);

const rImagem = await nM.l.mostrar({ tipo: "imagem", titulo: "MapaAntigo", texto: "legenda", arquivo: arquivoDe("um"), publico: [U.L] });
await assentar();
const shaImagem = nM.l.ler().materiais.find((m) => m.id === rImagem.id)?.midia;
const caminhoImagem = `${S}/materiais/${shaImagem}.webp`;
const podemLer = async () => Promise.all([U.L, U.R, U.E, U.N, U.X].map((c) => conferir(c, "pode_ler_midia", caminhoImagem)));
t("a imagem sobe antes da linha e só o público baixa", [rImagem.ok, arquivos.has(caminhoImagem), await podemLer()], [true, true, [true, false, false, false, false]]);
t("Lia baixa, Rui não", [!!(await nL.l.imagem(shaImagem)), await nR.l.imagem(shaImagem)], [true, null]);
t("o nome do arquivo não chega a quem está fora", nenhum(await tudoDe(U.R), [shaImagem, "MapaAntigo"]), []);
nL.l.vi(rImagem.id);

t("restringe a outro jogador", (await nM.l.publicar(rImagem.id, [U.R])).ok, true);
await assentar();
t("quem saiu perde a linha e o arquivo, na hora", [materiaisDe(nL), materiaisDe(nR), await podemLer()], [["CartaDaLia"], ["MapaAntigo"], [false, true, false, false, false]]);
t("a janela abre para quem entrou", chegaramA(nR), ["MapaAntigo"]);
nR.l.vi(rImagem.id);
t("para todos", (await nM.l.publicar(rImagem.id, "todos")).ok, true);
await assentar();
t("todos os membros, e ninguém de fora", [materiaisDe(nE), materiaisDe(nN), await podemLer()], [["MapaAntigo"], ["MapaAntigo"], [true, true, true, true, false]]);
t("quem já tinha e só mudou o público não vê a janela outra vez", chegaramA(nR), []);
nL.l.vi(rImagem.id);
t("mostrar de novo reabre", (await nM.l.publicar(rImagem.id, "todos", { deNovo: true })).ok, true);
await assentar();
t("reabriu para quem tinha visto", [chegaramA(nR), chegaramA(nL)], [["MapaAntigo"], ["MapaAntigo"]]);
t("esconder", (await nM.l.publicar(rImagem.id, [])).ok, true);
await assentar();
t("escondido: ninguém além dos Mestres", [materiaisDe(nL), materiaisDe(nR), materiaisDe(nE), materiaisDe(nM), await podemLer(), chegaramA(nR)],
  [["CartaDaLia"], [], [], ["CartaDaLia", "MapaAntigo"], [false, false, false, false, false], []]);
t("editar troca o mesmo material", [(await nM.l.mostrar({ id: rTexto.id, tipo: "texto", titulo: "CartaRevista", texto: "outra", publico: [U.L] })).ok,
  (await su("select count(*)::int as n from public.sala_materiais where sala_id = $1", [S]))[0].n], [true, 2]);
await assentar();
t("o jogador não mostra material, na loja nem no banco", [
  (await nL.l.mostrar({ tipo: "texto", titulo: "x", texto: "y", publico: "todos" })).aviso,
  await noBanco(nL, "mostrar_material", { p_op: "lia-mat", p_material_id: "x", p_dados: {}, p_publico: "todos" }),
], ["Sem Permissão", "Sem Permissão"]);
t("texto acima do teto é recusado, nunca cortado", (await nM.l.mostrar({ tipo: "texto", texto: "a".repeat(4001), publico: "todos" })).aviso, "Texto Grande Demais");
t("imagem sem arquivo", (await nM.l.mostrar({ tipo: "imagem", publico: "todos" })).aviso, "Escolha uma Imagem");
const semWorker = await loja(U.M, "mestre", { midia: V.criarMidiaDaSala({ salaId: S, rpc: redeM.rpc, base: null, token: async () => "jwt" }) });
t("sem o Worker a imagem avisa e o texto segue", [(await semWorker.l.mostrar({ tipo: "imagem", arquivo: arquivoDe("dois"), publico: "todos" })).aviso,
  semWorker.l.contexto.materiais.temImagem(), (await semWorker.l.mostrar({ tipo: "texto", texto: "sem imagem", publico: [] })).ok], ["Imagens da Sala Indisponíveis", false, true]);
semWorker.sair();

/* ---------------------------------------------------------------- 6. o que dá errado */

nL.rede.fora = true;
editarJ(nL, naTela(L), ED.passoAdicionarNota(nota("n-caiu", "SemRede", [U.L], U.L)));
for (let i = 0; i < 6; i++) await relogio.avancar(2_000);
await nL.l.esperar();
t("sem rede: desfaz e avisa", [notasDe(veL()).includes("n-caiu"), nL.l.ler().aviso], [false, "Sem Conexão com a Sala"]);
nL.rede.fora = false;
await nL.l.reler();
await assentar();
t("a rede voltou: a leitura volta sem erro", nL.l.ler().erro, null);

await db.exec("update sala_interno.tetos set vtt_mapa = false");
editarJ(nL, naTela(L), ED.passoAdicionarNota(nota("n-desligado", "Desligado", [U.L], U.L)));
await assentar();
t("mapa desligado: o banco recusa, a nota sai e o aviso fica", [notasDe(veL()).includes("n-desligado"), nL.l.ler().aviso, await doBanco("n-desligado")], [false, "Mapa Desligado", null]);
t("mapa desligado: o jogador não baixa a imagem", await conferir(U.L, "pode_ler_midia", caminhoImagem), false);
await db.exec("update sala_interno.tetos set vtt_mapa = true");

await nM.l.publicar(rImagem.id, "todos");
await assentar();
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.R]);
await linhas(U.M, "select public.promover_mestre($1,$2,false)", [S, U.R]);
await lerMembros();
await nR.novaEpoca();
t("rebaixado: a loja limpa e relê só o que ainda é dele", [materiaisDe(nR), notasDe(nR.l.cenaCom(naTela(L)) ?? {}).includes("n-privada")], [["MapaAntigo"], false]);

await linhas(U.M, "select public.remover_membro($1,$2)", [S, U.L]);
await nL.l.reler();
t("removida: a loja esvazia", [materiaisDe(nL), nL.l.cenaCom(canonica()).notas.length === canonica().notas.length], [[], true]);
t("removida: o banco não entrega nota, desenho, material nem arquivo",
  [await lido(U.L, ["sala_desenhos", "sala_materiais"]), await conferir(U.L, "pode_ler_midia", caminhoImagem)], ["", false]);

for (const x of [nM, nC, nL, nR, nN, nE, L, R, E, N_, C]) x.sair();
if (bad.length) { console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

/* PROVA DO MAPA NA SALA (VTT dos Encontros, tarefa T-32, entrega E-18, 2026-12-21).
   Plano v1.2, seções 2.8, 3.4, 4.5, 4.6, 4.8 e 4.9. Moldes: supabase/prova-projetor-pglite.mjs (T-55) e prova-vtt-pglite.mjs (T-28).

     npm install --prefix <pasta fora do repositório> @electric-sql/pglite@0.5.15
     node supabase/prova-mapa-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   VER_AVISOS=1 mostra o que os módulos escreveram no console.

   O ACEITE DA T-32: o co-Mestre move tokens no mapa da Sala, o jogador nunca recebe token fora da vista, Oculto ou da camada do
   Mestre, e dois jogadores em pisos diferentes não recebem nada um do outro.

   O QUE ELA PROVA, com o src/nuvem/sala-vtt.js, o sala-projetor.js e o supabase/salas.sql de verdade num Postgres de verdade. São
   seis contas: Mestra e co-Mestre, Lia (térreo), Rui (porão), um espectador e um de fora.
     1. o salas.sql inteiro aplicado três vezes, sem erro e sem função repetida;
     2. a abertura: cenas e blocos sobem antes de qualquer jogador, e a publicação leva a mesa;
     3. os dois Mestres veem o mesmo mapa, o co-Mestre move, e quem perde a corrida vê Movido por Outra Pessoa;
     4. o FIO de cada jogador e do espectador: tudo o que a conta baixou, ouviu e poderia ler com um `select *` em TODAS as tabelas
        da Sala, procurado por nome, id, coordenada e porta que ela não pode ter. Com a visão individual e com a Compartilhada;
     5. a coluna `versao` só para quem controla, e o jogador move, pede, abre porta e manda ping com ela;
     6. a mídia: cada conta só baixa os blocos e a borda dela, e a época nova corta na hora;
     7. perder o acesso limpa a vista e o que ficou no aparelho, e o mapa desligado leva à Visão Compacta;
     8. o co-Mestre sem a imagem projeta quando a Mestra sai.

   O QUE ELA NÃO PROVA, e espera docs/vtt-t32-roteiro.md: o tempo real e o PostgREST de verdade, o Worker da mídia, a aba Rede, o
   desenho na tela e o toque no celular. */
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
const U = { M: uid("a1"), C: uid("c1"), L: uid("b1"), R: uid("b2"), E: uid("e1"), X: uid("f1") };
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'),
  ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Rui"}'), ($5, '{"full_name":"Eva"}'), ($6, '{"full_name":"Fora"}')`, [U.M, U.C, U.L, U.R, U.E, U.X]);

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
      const tipo = (k) => (nome === "gravar_desenho" && k === "p_publico" ? "jsonb" : nome === "registrar_midia" && k === "p_caminho" ? "text" : TIPOS[k] ?? "text");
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

for (const [conta, papel] of [[U.L, "jogador"], [U.R, "jogador"], [U.E, "espectador"], [U.C, "jogador"]]) {
  await linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, papel]);
}
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
for (const [conta, id, nome] of [[U.L, "pj-lia", "Lia do Térreo"], [U.R, "pj-rui", "Rui do Porão"]]) {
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
for (const [id, piso, x, y] of [["pj-lia", "terreo", 303, 311], ["pj-rui", "porao", 1733, 337]]) {
  t(`o co-Mestre coloca ${id}`, C.fazer({ tipo: "COLOCAR_TOKEN", id, cenaId: "c1", piso, x, y }).ok, true);
}
await assentar();
t("os dois Mestres com o mesmo mapa", [Object.keys(C.chave().tokens).length, C.chave().tokens], [6, M.chave().tokens]);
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

/* ---------------------------------------------------------------- 4. o fio */

/* Todas as tabelas `public.sala%` que existem, e não uma lista: tabela nova entra na prova sozinha. */
const TABELAS = (await su("select table_name as n from information_schema.tables where table_schema = 'public' and (table_name like 'sala\\_%' or table_name = 'salas') order by 1")).map((x) => x.n);
const DO_MAPA = TABELAS.filter((n) => !["salas", "sala_membros", "sala_resumos", "sala_fichas", "sala_estado", "sala_eventos", "sala_operacoes", "sala_operacoes_publicas"].includes(n));
async function lido(conta, tabelas) {
  const out = [];
  for (const tab of tabelas) {
    const r = await como(conta, `select row_to_json(linha)::text as j from public.${tab} linha`);
    if (r.erro && !/permission denied/.test(r.erro)) bad.push(`leitura de ${tab}: ${r.erro}`);
    out.push(...(r.rows ?? []).map((x) => `${tab} ${x.j}`));
  }
  return out.join("\n");
}
/* O número é procurado inteiro, para não casar com um pedaço de id, de hora ou de outra coordenada. */
const achar = (texto, proibidos) => proibidos.filter((p) => (/^\d+$/.test(p) ? new RegExp(`(?<![0-9a-f.:-])${p}(?![0-9a-f-])|(?<=[xy]"?: ?)${p}(?!\\d)`).test(texto) : texto.includes(p)));
/* O que nenhum jogador pode ter, nunca. O nome do Oculto não aparece em tabela nenhuma, nem nas que não são do mapa. */
const DO_MESTRE = ["orc-oculto", "OrcOculto", "porta-secreta", "NomeDoTerreo", "NomeDoPorao", "segredo-do-mestre", SHA1, SHA2];
const SO_NO_MAPA = ["urso-escondido", "UrsoEscondido", "harpia-longe", "HarpiaLonge"]; // os nomes delas estão na Ordem, o lugar não
const RUI = ["pj-rui", "Rui do Porão", "1733", "\"porao\"", "/porao/"];
const LIA = ["pj-lia", "Lia do Térreo", "303", "\"terreo\"", "/terreo/"];
const conferirFio = async (quando, conta, proibidos) => {
  t(`${quando}: nenhuma tabela da Sala`, achar(await lido(conta, TABELAS), DO_MESTRE), []);
  t(`${quando}: nenhuma tabela do mapa`, achar(await lido(conta, DO_MAPA), proibidos), []);
  t(`${quando}: nada do que a conta baixou ou ouviu`, achar(fio.get(conta).join("\n"), [...DO_MESTRE, ...proibidos]), []);
};
t("há tabelas para procurar, e o Mestre acha tudo nelas", [TABELAS.length >= 18, achar(await lido(U.M, TABELAS), [...DO_MESTRE.filter((x) => x !== "segredo-do-mestre"), ...SO_NO_MAPA, "1733", "303"]).length], [true, DO_MESTRE.length - 1 + SO_NO_MAPA.length + 2]);

await redeM.rpc("gravar_desenho", { p_sala: S, p_op: "des1", p_desenho_id: "d1", p_cena_id: "c1", p_piso: "terreo", p_dados: { camada: "mestre", texto: "segredo-do-mestre", pontos: [[300, 300]] }, p_publico: "todos" });
await assentar();
t("Lia: só ela e o Lobo", L.ids(), ["lobo", "pj-lia"]);
t("Rui: só ele, no outro piso", R.ids(), ["pj-rui"]);
t("o espectador: a soma dos dois, sem o que nenhum vê", E.ids(), ["lobo", "pj-lia", "pj-rui"]);
await conferirFio("visão individual, Lia", U.L, [...SO_NO_MAPA, ...RUI]);
await conferirFio("visão individual, Rui", U.R, [...SO_NO_MAPA, ...LIA, "LoboVisto", "\"lobo\""]);
await conferirFio("o espectador", U.E, SO_NO_MAPA);
t("o piso em que a conta nunca esteve não tem linha de área, nem vazia",
  await su("select conta, piso from public.sala_vista_area where sala_id = $1 and area is null", [S]), []);
t("quem é de fora não lê nada", await lido(U.X, TABELAS), "");
t("a cena de Lia: um piso só, com a porta que ela vê e sem a secreta",
  [Object.keys(L.v.ler().areas), L.v.vistaDoPiso("c1", "terreo").cena.pisos.map((p) => [p.id, p.nome, p.portas.map((x) => x.id)]), L.v.vistaDoPiso("c1", "porao")],
  [[J(["c1", "terreo"])], [["terreo", "", ["porta-comum"]]], null]);
t("a parede de Lia passa pela porta secreta sem buraco", L.v.vistaDoPiso("c1", "terreo").cena.pisos[0].paredes.some((p) => {
  const [a, b] = [Math.min(p.a[1], p.b[1]), Math.max(p.a[1], p.b[1])];
  return p.a[0] === 1024 && a <= 210 && b >= 390;
}), true);

/* ---------- os Mestres movem ---------- */

t("o co-Mestre move o Lobo para o lado que Lia não vê", C.fazer({ tipo: "MOVER_TOKEN", id: "lobo", x: 1511, y: 1507 }).ok, true);
t("o movimento aparece na hora para o co-Mestre", [C.token("lobo").x, M.token("lobo").x], [1511, 351]);
await assentar();
t("a Mestra recebe, e o Lobo some de Lia", [M.token("lobo").x, L.ids()], [1511, ["pj-lia"]]);
t("a posição nova do Lobo não chega a Lia", achar(`${fio.get(U.L).join("\n")}\n${await lido(U.L, DO_MAPA)}`, ["1511"]), []);
C.fazer({ tipo: "MOVER_TOKEN", id: "lobo", x: 353, y: 1507 });
await assentar();
t("o co-Mestre traz o Lobo de volta, e Lia vê", [L.ids(), L.token("lobo").x], [["lobo", "pj-lia"], 353]);
M.fazer({ tipo: "MOVER_TOKEN", id: "lobo", x: 401, y: 1507 });
C.fazer({ tipo: "MOVER_TOKEN", id: "lobo", x: 499, y: 1507 });
await assentar();
const avisoDaCorrida = [...M.mapa.ler().avisos, ...C.mapa.ler().avisos];
t("dois Mestres no mesmo token: um vale, o outro é avisado, e os dois mapas ficam iguais",
  [avisoDaCorrida, M.token("lobo").x === C.token("lobo").x, [401, 499].includes(M.token("lobo").x)], [["Movido por Outra Pessoa"], true, true]);
for (const x of [M, C]) x.mapa.limparAviso("Movido por Outra Pessoa");
t("Esconder pelo co-Mestre", C.fazer({ tipo: "AJUSTAR_TOKEN", ids: ["lobo"], campos: { escondido: true } }).ok, true);
await assentar();
t("o Lobo escondido some de Lia e continua nos Mestres", [L.ids(), M.token("lobo").escondido], [["pj-lia"], true]);
C.fazer({ tipo: "AJUSTAR_TOKEN", ids: ["lobo"], campos: { escondido: false } });
await assentar();
t("Mostrar devolve", L.ids(), ["lobo", "pj-lia"]);
const portas = () => M.mapa.lojaDeCenas.lerCena("c1").pisos[0].portas.map((p) => p.estado);
C.mapa.lojaDeCenas.editar("c1", (c) => ({ ...c, pisos: c.pisos.map((p) => ({ ...p, portas: p.portas.map((d) => (d.id === "porta-comum" ? { ...d, estado: "trancada" } : d)) })) }));
await assentar();
t("o co-Mestre edita a cena e a Mestra vê, sem perder a imagem", [portas(), M.mapa.lojaDeCenas.lerCena("c1").pisos.map((p) => p.mapas[0].midia)], [["fechada", "trancada"], [SHA1, SHA2]]);
t("a edição não apagou o tamanho da imagem, de que o co-Mestre precisa", (await su("select dados #> '{pisos,0,mapas,0,imagem}' as i from public.sala_cenas where sala_id = $1", [S]))[0].i, { largura: 2048, altura: 2048 });
M.lista.atualizar("enc1", (e) => ({ ...e, status: "ativo", ativoId: "lobo" }));
await assentar();
C.fazer({ tipo: "CONFIGURAR_VTT", movimento: { modo: "aprovacao" } });
await assentar();
t("a configuração da mesa chega à outra tela, e a arte do mapa fica", [M.chave().movimento.modo, M.lista.ler().encontros[0].regras.arteDoMapa], ["aprovacao", "estrito"]);

/* ---------------------------------------------------------------- 5. o jogador age */

const versoes = async (conta) => Object.fromEntries((await linhas(conta, "select combatente, versao::int as v from public.sala_vista_tokens where sala_id = $1 and x is not null order by 1", [S])).map((x) => [x.combatente, x.v]));
const versaoDe = async (id) => Number((await su("select versao from public.sala_tokens where sala_id = $1 and combatente = $2", [S, id]))[0].versao);
t("a versão só em quem a conta controla", [await versoes(U.L), await versoes(U.E)],
  [{ lobo: null, "pj-lia": await versaoDe("pj-lia") }, { lobo: null, "pj-lia": null, "pj-rui": null }]);
const pedido = await L.v.mover(L.token("pj-lia"), { x: 367, y: 375 }, { caminho: [[303, 311], [367, 375]] });
await assentar();
t("Com Aprovação, o movimento de Lia vira pedido e chega aos dois Mestres", [pedido.ok, pedido.resultado?.pedido, L.token("pj-lia").x, M.mapa.ler().pedidos.map((p) => [p.combatente, p.para.x]), C.mapa.ler().pedidos.length],
  [true, true, 303, [["pj-lia", 367]], 1]);
await conferirFio("com pedido no ar, Rui", U.R, [...SO_NO_MAPA, ...LIA, "367"]);
await C.mapa.responderPedido(C.mapa.ler().pedidos[0].id, true);
await assentar();
t("o co-Mestre aceita e o token anda para todos", [L.token("pj-lia").x, M.token("pj-lia").x, E.token("pj-lia").x, M.mapa.ler().pedidos, L.v.ler().pedido.estado], [367, 367, 367, [], "aceito"]);
M.fazer({ tipo: "CONFIGURAR_VTT", movimento: { modo: "livre" } });
await assentar();
t("Livre: Lia move direto", [(await L.v.mover(L.token("pj-lia"), { x: 303, y: 375 })).ok, L.token("pj-lia").y], [true, 375]);
t("Lia não move o que não controla", [(await L.v.mover(L.token("lobo"), { x: 303, y: 500 })).codigo, (await como(U.L, "select public.mover_token($1,'x1','lobo',1,1,1,null,null)", [S])).erro !== undefined], ["Sem Permissão", true]);
await assentar();
const velha = L.token("pj-lia");
M.fazer({ tipo: "MOVER_TOKEN", id: "pj-lia", x: 303, y: 311 });
await quieto();
t("Lia com a versão velha é avisada", [(await L.v.mover(velha, { x: 900, y: 900 })).codigo, L.v.ler().aviso], ["Movido por Outra Pessoa", "Movido por Outra Pessoa"]);
L.v.limparAviso();
await assentar();
t("a porta trancada não abre pelo jogador", (await L.v.abrirPorta("porta-comum", "pj-lia", { cenaId: "c1", piso: "terreo", aberta: true })).ok, false);
L.v.limparAviso();
const ultimo = M.chave().trilha.find((m) => m.tokenId === "pj-lia");
t("a trilha dos Mestres tem quem moveu", [ultimo.autor.papel, M.chave().trilha.some((m) => m.autor.conta === U.L)], ["mestre", true]);
t("Desfazer o movimento pela trilha", M.fazer({ tipo: "DESFAZER_MOVIMENTO", opId: ultimo.opId }).ok, true);
await assentar();
t("o Desfazer volta o token nas duas telas", [M.token("pj-lia").y, C.token("pj-lia").y, C.chave().trilha.find((m) => m.opId === ultimo.opId).desfeito], [375, 375, true]);
M.fazer({ tipo: "MOVER_TOKEN", id: "pj-lia", x: 303, y: 311 });
await assentar();

const nPings = (x) => x.v.ler().pings.length;
await R.v.ping({ cenaId: "c1", piso: "porao", x: 1701, y: 401 });
await assentar();
t("o ping de Rui chega aos Mestres e não a Lia, que está no outro piso", [M.mapa.ler().pings.length, C.mapa.ler().pings.length, nPings(L), achar(fio.get(U.L).join("\n"), ["1701"])], [1, 1, 0, []]);
/* Os pings dos Mestres: quem vê na tela e a quem o x chegou pela rede. O mandato é da Mestra, e o co-Mestre não projeta. */
const pingDe = async (quem, x) => {
  quem.mapa.ping({ cenaId: "c1", piso: "terreo", x, y: 409 });
  await assentar();
  const naTela = (l) => l.pings.filter((p) => p.x === x).length;
  return [naTela(M.mapa.ler()), naTela(C.mapa.ler()), naTela(L.v.ler()), naTela(E.v.ler()), naTela(R.v.ler()), ...[U.L, U.R].map((c) => achar(fio.get(c).join("\n"), [String(x)]).length)];
};
t("a Mestra é quem projeta", (await su("select conta from public.sala_projetor where sala_id = $1", [S]))[0].conta, U.M);
t("o ping do co-Mestre, que não projeta, chega uma vez a quem tem o ponto na área", await pingDe(C, 397), [1, 1, 1, 1, 0, 1, 0]);
t("o ping de quem projeta também", await pingDe(M, 421), [1, 1, 1, 1, 0, 1, 0]);
t("fora da área de todos, só os Mestres veem o ping", [await pingDe(C, 1789), await pingDe(M, 1801)], [[1, 1, 0, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0, 0]]);

/* ---------------------------------------------------------------- 5b. o corte é do banco: um lote que o projetor nunca faria */

/* Direto em gravar_vistas, com o aparelho do mandato. Para Lia, no térreo: o Oculto, o escondido, Rui (no porão) e a harpia, que
   por um instante está noutra cena. Os dois que ela vê vão com o lugar errado. */
{
  await su("insert into public.sala_cenas (sala_id, cena_id, versao, dados) select sala_id, 'c2', versao, dados from public.sala_cenas where sala_id = $1 and cena_id = 'c1'", [S]);
  await su("update public.sala_tokens set cena_id = 'c2' where sala_id = $1 and combatente = 'harpia-longe'", [S]);
  const [{ area }] = await su("select area from public.sala_vista_area where sala_id = $1 and conta = $2 and piso = 'terreo'", [S, U.L]);
  const blocos = (await su("select bloco from public.sala_acesso_blocos where sala_id = $1 and conta = $2 and piso = 'terreo' order by 1", [S, U.L])).map((x) => Number(x.bloco));
  const [{ aparelho }] = await su("select aparelho from public.sala_projetor where sala_id = $1", [S]);
  const [{ versao }] = await su("select versao from sala_interno.canonico where sala_id = $1", [S]);
  const token = (combatenteId) => ({ combatenteId, x: 333, y: 333, elevacao: 0, nome: "NomeInventado", barra: "inteira", retrato: null });
  const r = await como(U.M, "select public.gravar_vistas($1,$2,$3,$4::jsonb) as r", [S, aparelho, Number(versao), J([{
    conta: U.L, cenaId: "c1", piso: "terreo", epoca: await epocaDe(U.L), area, blocos,
    tokens: ["pj-lia", "lobo", "orc-oculto", "urso-escondido", "pj-rui", "harpia-longe"].map(token),
  }])]);
  t("lote adulterado: o banco aceita o lote e grava", [r.erro ?? null, r.rows?.[0].r.gravadas], [null, 1]);
  t("lote adulterado: Lia lê só quem ela pode, com o lugar e o nome do banco",
    (await linhas(U.L, "select combatente, x::int as x, nome from public.sala_vista_tokens where sala_id = $1 and x is not null order by 1", [S])).map((x) => [x.combatente, x.x, x.nome]),
    [["lobo", M.token("lobo").x, "LoboVisto"], ["pj-lia", 303, "Lia do Térreo"]]);
  t("lote adulterado: nem o id do Oculto, do escondido, do outro piso e da outra cena",
    achar(J(await linhas(U.L, "select * from public.sala_vista_tokens where sala_id = $1", [S])), ["orc-oculto", "urso-escondido", "pj-rui", "harpia-longe", "NomeInventado"]), []);
  await su("update public.sala_tokens set cena_id = 'c1' where sala_id = $1 and combatente = 'harpia-longe'", [S]);
  await su("delete from public.sala_cenas where sala_id = $1 and cena_id = 'c2'", [S]);
  await assentar();
}

/* ---------------------------------------------------------------- 6. a mídia */

const caminhosDe = (v, piso) => v.v.vistaDoPiso("c1", piso)?.cena.pisos[0].mapas.map((m) => m.midia) ?? [];
recusados.length = 0;
const doLado = caminhosDe(L, "terreo");
for (const k of doLado) await L.v.lerBloco(k);
t("Lia baixa os blocos dela, e nenhum é recusado", [doLado.length > 0, recusados.filter(([c]) => c === U.L)], [true, []]);
t("Lia não baixa o porão, o lado que não viu, nem a borda de Rui",
  await Promise.all([caminhoDoBloco(S, "c1", "porao", 0), caminhoDoBloco(S, "c1", "terreo", 7), caminhoMascarado({ sala: S, conta: U.R, cenaId: "c1", piso: "porao", bloco: 0 })].map((c) => conferir(U.L, "pode_ler_midia", c))), [false, false, false]);
const borda = caminhoMascarado({ sala: S, conta: U.L, cenaId: "c1", piso: "terreo", bloco: 0 });
t("a borda da própria conta, só com área naquele piso", [await conferir(U.L, "pode_ler_midia", borda), await conferir(U.L, "pode_ler_midia", caminhoMascarado({ sala: S, conta: U.L, cenaId: "c1", piso: "porao", bloco: 0 }))], [true, false]);
t("o co-Mestre sem a imagem monta o mapa com os blocos da Sala", await (async () => {
  const m = await C.mapa.fonteDeMidia.manifestos([SHA1]);
  return [m[SHA1]?.niveis, (await C.mapa.fonteDeMidia.lerBloco(SHA1, "n0_3_3"))?.size];
})(), [[{ colunas: 4, linhas: 4 }], 60]);

/* ---------------------------------------------------------------- 4b. a Visão Compartilhada */

M.fazer({ tipo: "CONFIGURAR_VTT", visao: { compartilhadaEntreJogadores: true } });
await assentar();
t("Compartilhada em pisos diferentes: cada um segue só com o piso dele", [L.ids(), R.ids()], [["lobo", "pj-lia"], ["pj-rui"]]);
await conferirFio("Compartilhada em pisos diferentes, Lia", U.L, [...SO_NO_MAPA, ...RUI, "1701"]);
await conferirFio("Compartilhada em pisos diferentes, Rui", U.R, [...SO_NO_MAPA, ...LIA, "LoboVisto", "\"lobo\""]);
C.fazer({ tipo: "TROCAR_PISO", ids: ["pj-rui"], piso: "terreo", x: 1733, y: 337 });
await assentar();
t("Compartilhada no mesmo piso, com a parede no meio: os dois veem os dois lados", [L.ids(), R.ids()],
  [["harpia-longe", "lobo", "pj-lia", "pj-rui"], ["harpia-longe", "lobo", "pj-lia", "pj-rui"]]);
await conferirFio("Compartilhada no mesmo piso, Lia", U.L, ["urso-escondido", "UrsoEscondido"]);
await conferirFio("Compartilhada no mesmo piso, Rui", U.R, ["urso-escondido", "UrsoEscondido"]);
t("Compartilhada: a versão do outro continua fora", [(await versoes(U.L))["pj-rui"], (await versoes(U.R))["pj-lia"]], [null, null]);
M.fazer({ tipo: "CONFIGURAR_VTT", visao: { compartilhadaEntreJogadores: false } });
await assentar();
t("de volta à individual no mesmo piso, cada um com o próprio lado", [L.ids(), R.ids()], [["lobo", "pj-lia"], ["harpia-longe", "pj-rui"]]);
C.fazer({ tipo: "TROCAR_PISO", ids: ["pj-rui"], piso: "porao", x: 1733, y: 337 });
await assentar();
t("Rui volta ao porão, e o banco não guarda posição de um para o outro", [L.ids(), R.ids(), achar(await lido(U.L, ["sala_vista_tokens"]), ["1733", "1717"]), achar(await lido(U.R, ["sala_vista_tokens"]), ["303", "1717"])], [["lobo", "pj-lia"], ["pj-rui"], [], []]);

/* ---------------------------------------------------------------- 7. perder o acesso */

t("o aparelho de Lia guarda só a vista dela", [Object.keys(JSON.parse(L.armazem.getItem(V.CHAVE_DA_VISTA(S)))).sort(), achar(L.armazem.getItem(V.CHAVE_DA_VISTA(S)), [...DO_MESTRE, ...SO_NO_MAPA])],
  [["areas", "blocos", "conta", "epoca", "papel", "tokens", "v"], []]);
const frio = await vista(U.R, "jogador", { armazem: L.armazem });
t("o cache de outra conta não serve e é apagado", [frio.ids(), frio.armazem.getItem(V.CHAVE_DA_VISTA(S)) === null || JSON.parse(frio.armazem.getItem(V.CHAVE_DA_VISTA(S))).conta === U.R], [["pj-rui"], true]);
frio.sair();
const tetos = (s) => db.exec(`update sala_interno.tetos set ${s}`);
await tetos("vtt_mapa = false");
const semMapa = await vista(U.L, "jogador");
t("mapa desligado: o jogador fica sem mapa e a ação dos Mestres volta atrás", [semMapa.v.ler().ligado, semMapa.v.ler().tokens, await (async () => {
  M.fazer({ tipo: "MOVER_TOKEN", id: "lobo", x: 700, y: 1507 });
  await relogio.avancar(50);
  return [M.mapa.ler().ligado, M.chave()];
})(), await conferir(U.L, "pode_ler_midia", borda)], [false, [], [false, null], false]);
semMapa.sair();
t("mapa desligado: a abertura publica do mesmo jeito", (await V.prepararMapaDaSala({ salaId: S, encontro: encontroLocal, chave: chaveLocal, rpc: redeM.rpc, midia: midiaM, lojaDeCenas: lojaDe(cenaLocal), deposito: depositoDaMestra, recortar })).regras.mesa.cenaAtiva, "c1");
await tetos("vtt_mapa = true");
await relogio.avancar(V.RELER_MS * 3);
await assentar();
t("ligar de novo volta sozinho", [M.mapa.ler().ligado, Object.keys(M.chave()?.tokens ?? {}).length], [true, 6]);

/* 8. a Mestra sai: o co-Mestre, sem a imagem no aparelho, projeta. */
M.sair();
await su("update public.sala_projetor set vence_em = now() - interval '1 second' where sala_id = $1", [S]); // o relógio do banco é o de verdade
await relogio.avancar(20_000);
await assentar();
C.fazer({ tipo: "MOVER_TOKEN", id: "lobo", x: 449, y: 1507 });
await assentar();
t("o co-Mestre projeta sem a imagem, com blocos", [(await su("select conta from public.sala_projetor where sala_id = $1", [S]))[0].conta, L.token("lobo")?.x,
  (await linhas(U.L, "select count(*)::int as n from public.sala_acesso_blocos where sala_id = $1", [S]))[0].n > 0], [U.C, 449, true]);
await conferirFio("com o co-Mestre no projetor, Lia", U.L, ["urso-escondido", "UrsoEscondido", "1511", "1701", "1801"]);

await linhas(U.C, "select public.remover_membro($1,$2)", [S, U.L]);
t("removida: na mesma hora o banco não entrega mais nada do mapa, nem a mídia", [await lido(U.L, DO_MAPA), await conferir(U.L, "pode_ler_midia", borda)], ["", false]);
V.esquecerMapa(S, L.armazem);
t("removida: o aparelho esquece a vista", L.armazem.getItem(V.CHAVE_DA_VISTA(S)), null);
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.R]);
await linhas(U.M, "select public.promover_mestre($1,$2,false)", [S, U.R]);
t("rebaixado: a vista da época velha não é lida por ninguém", await lido(U.R, ["sala_vista_area", "sala_acesso_blocos"]), "");
await R.retrato();
t("época nova: o projetor refaz só com o que ele vê, na tela e no aparelho", [R.ids(), JSON.parse(R.armazem.getItem(V.CHAVE_DA_VISTA(S))).epoca === await epocaDe(U.R)], [["pj-rui"], true]);

for (const x of [L, R, E, C]) x.sair();
if (bad.length) { console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

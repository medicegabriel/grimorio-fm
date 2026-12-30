/* Prova LOCAL do teto das cenas (2026-12-30), em PGlite. Não toca no Supabase.
     node supabase/prova-teto-das-cenas-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist
   1. no banco de ANTES (o salas.sql do commit 1f64646, o que está no ar, tirado do git), o abuso: blocos, névoa e linhas sem limite
   2. a migração por cima desse banco, com a cena e a Sala que já passam dos números novos: regravar segue passando
   3. no banco novo, os mesmos abusos recusados, medindo o tamanho do banco
   4. o banco migrado é igual ao do salas.sql novo
   As paredes e portas derivadas (sala_interno.segmentos) têm teto próprio, provado nas partes 1 a 3. */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SUPABASE_FALSO, chamadaDe, retratoDoBanco } from "./prova-apoio.mjs";

const dist = process.argv[2];
if (!dist) { console.error("Uso: node supabase/prova-teto-das-cenas-pglite.mjs <pasta dist do @electric-sql/pglite>"); process.exit(2); }
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const lf = (s) => s.replace(/\r\n/g, "\n");
const ler = (c) => lf(readFileSync(new URL(c, import.meta.url), "utf8"));
const ANTES = lf(execFileSync("git", ["show", "1f64646:supabase/salas.sql"], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", maxBuffer: 1e8 }));
const SQL = ler("./salas.sql");
const SQL_MIDIA = ler("./sala-midia.sql");
const MIGRA = ler("./migrations/20261230130000_teto_das_cenas.sql");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const J = JSON.stringify;
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const M = "00000000-0000-4000-8000-0000000000a1";
const TRINTA_MB = 31457280;
const CINQUENTA_MB = 52428800;

/* Um banco com UMA conta grátis e uma Sala do modelo 2 dela. */
async function mesa(sql) {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_FALSO);
  await db.exec(sql);
  await db.exec(SQL_MIDIA);
  const como = chamadaDe(db);
  const su = async (q, p = []) => (await db.query(q, p)).rows;
  const um = async (q, p = []) => Object.values((await su(q, p))[0] ?? {})[0];
  await su("insert into auth.users (id, raw_user_meta_data) values ($1, '{\"full_name\":\"Pessoa\"}')", [M]);
  await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
  const sala = async () => {
    const r = await como(M, "select * from public.criar_sala('afty','abcd','Mesa',2)");
    if (r.erro) throw new Error(r.erro);
    return r.rows[0].sala_id;
  };
  const S = await sala();
  let op = 0;
  const rpc = async (nome, args, tipos) => {
    const r = await como(M, `select public.${nome}(${tipos.map((tipo, i) => `$${i + 1}${tipo}`).join(",")}) as r`, args);
    return r.erro ?? r.rows[0].r;
  };
  const cena = (id, versao, dados, blocos = [], s = S) => rpc("gravar_cena", [s, `c${++op}`, id, versao, J(dados), J(blocos)], ["", "", "", "", "::jsonb", "::jsonb"]);
  const nevoa = (id, piso, versao, dados, s = S) => rpc("gravar_nevoa", [s, `n${++op}`, id, piso, versao, J(dados)], ["", "", "", "", "", "::jsonb"]);
  const porta = (id, piso, alvo, estado) => rpc("abrir_porta", [S, `p${++op}`, null, id, piso, alvo, estado], ["", "", "", "", "", "", ""]);
  const tamanho = () => um("select pg_database_size(current_database())").then(Number);
  const ocupa = (s = S) => um(`select (coalesce((select sum(pg_column_size(dados)) from public.sala_cenas where sala_id = $1), 0)
    + coalesce((select sum(pg_column_size(segmentos) + 256) from public.sala_cena_blocos where sala_id = $1), 0)
    + coalesce((select sum(pg_column_size(dados) + 256) from public.sala_nevoa where sala_id = $1), 0))::bigint`, [s]).then(Number);
  const soCenas = (s = S) => um("select coalesce(sum(pg_column_size(dados)), 0) from public.sala_cenas where sala_id = $1", [s]).then(Number);
  return { db, S, sala, su, um, como, cena, nevoa, porta, tamanho, ocupa, soCenas };
}

const piso = (id, extra = {}) => ({ id, ...extra });
const pisos = (n, prefixo = "p") => Array.from({ length: n }, (_, i) => piso(`${prefixo}${i + 1}`));
/* Texto que não comprime: repetitivo sumiria no TOAST e a medida mentiria para menos. */
const ruido = (n) => randomBytes(Math.ceil(n * 3 / 4)).toString("base64").slice(0, n);
const blocoCheio = (p, bloco, bytes = 261000) => ({ piso: p, bloco, segmentos: { paredes: [{ id: ruido(bytes), a: [0, 0], b: [1, 1] }], portas: [] } });
const andar = (lista, bytes) => lista.flatMap((p) => Array.from({ length: 64 }, (_, b) => blocoCheio(p.id, b, bytes)));
const nevoaCheia = () => ({ ligada: true, passos: [], x: ruido(261000) });
const versao = (r) => { if (typeof r !== "object") throw new Error(r); return r.versao; };

/* Troca o id do piso a cada volta: o bloco que saiu fica vazio e a névoa do piso que saiu fica. Devolve a volta e o erro da recusa. */
async function rodizio(m, sala, cenaId, voltas, gravar) {
  let v = 0;
  for (let i = 0; i < voltas; i++) {
    const r = await m.cena(cenaId, v, { pisos: [piso(`r${i}`)] }, gravar === "blocos" ? Array.from({ length: 64 }, (_, b) => ({ piso: `r${i}`, bloco: b, segmentos: {} })) : [], sala);
    if (typeof r !== "object") return { volta: i, erro: r };
    v = r.versao;
    if (gravar === "nevoa") {
      const n = await m.nevoa(cenaId, `r${i}`, 0, nevoaCheia(), sala);
      if (typeof n !== "object") return { volta: i, erro: n };
    }
  }
  return { volta: voltas, erro: null };
}

/* ------------------------------------------------------------------ 1. o banco de antes */
const a = await mesa(ANTES);
const quatro = pisos(4);
const blocosDoAbuso = andar(quatro);
let de = await a.tamanho();
t("ANTES: 4 pisos com 64 blocos cada passam num pedido", await a.cena("abuso", 0, { pisos: quatro }, blocosDoAbuso), { versao: 1, repetido: false });
const cresceu = (await a.tamanho()) - de;
t("ANTES: o banco cresce mais de 60 MB", cresceu > 60 * 1048576, true);
t("ANTES: e o teto de 30 MB marca quase nada", (await a.soCenas()) < 2000, true);
console.log(`ANTES, um pedido: banco +${mb(cresceu)}, teto marcando ${await a.soCenas()} B`);

const salaNevoa = await a.sala();
de = await a.tamanho();
t("ANTES: a névoa trocando o id do piso passa dos 30 MB sem recusa", await rodizio(a, salaNevoa, "n", 130, "nevoa"), { volta: 130, erro: null });
console.log(`ANTES, névoa em 130 pisos trocados: banco +${mb((await a.tamanho()) - de)}, ocupado ${mb(await a.ocupa(salaNevoa))}, teto marcando ${await a.soCenas(salaNevoa)} B`);

const salaMuitos = await a.sala();
t("ANTES: cena com 200 pisos passa", await a.cena("m", 0, { pisos: pisos(200) }, [], salaMuitos), { versao: 1, repetido: false });

/* Paredes derivadas, com os ids do tamanho que o site gera (UUID). A cena pesa pouco na conta e muito na tabela. */
const comprido = (prefixo, i) => `${prefixo}-${String(i).padStart(36, "0")}`;
const muro = (n) => ({ pisos: [piso(comprido("piso", 1), { paredes: Array.from({ length: n }, (_, i) => ({ id: comprido("parede", i), a: [i, 0], b: [i, 9] })) })] });
const segmentos = (m) => m.um("select pg_total_relation_size('sala_interno.segmentos')").then(Number);
const salaParedes = await a.sala();
const idDaCena = (i) => comprido("cena", i);
de = await segmentos(a);
for (let i = 0; i < 6; i++) versao(await a.cena(idDaCena(i), 0, muro(i === 5 ? 19000 : 20000), [], salaParedes));
const tabelaAntes = (await segmentos(a)) - de;
t("ANTES: 119.000 paredes em 6 cenas passam, mais de 40 MB de tabela", tabelaAntes > 40 * 1048576, true);
t("ANTES: e o teto marca menos de 3 MB", (await a.soCenas(salaParedes)) < 3 * 1048576, true);
console.log(`ANTES, 119.000 paredes em 6 cenas: sala_interno.segmentos +${mb(tabelaAntes)}, teto marcando ${mb(await a.soCenas(salaParedes))}`);

/* A cena de uma mesa que já passa do limite de pisos: paredes, porta, bloco pequeno e névoa. */
const salaVelha = a.S;
const portaD = { id: "d1", a: [400, 0], b: [400, 200], estado: "fechada" };
const quarenta = pisos(40);
quarenta[0] = piso("p1", { paredes: [{ id: "w1", a: [200, 0], b: [200, 200], tipo: "parede" }], portas: [portaD] });
const blocosVelhos = [{ piso: "p1", bloco: 0, segmentos: { paredes: [{ id: "w1", a: [200, 0], b: [200, 200], tipo: "parede" }], portas: [portaD] } }];
t("ANTES: grava a cena de 40 pisos", await a.cena("velha", 0, { pisos: quarenta }, blocosVelhos), { versao: 1, repetido: false });
const nevoaVelha = { ligada: true, passos: [{ modo: "revelar", forma: { tipo: "circulo", pontos: [[10, 10], [80, 10]] } }] };
t("ANTES: e a névoa dela", await a.nevoa("velha", "p1", 0, nevoaVelha), { versao: 1, repetido: false });

/* ------------------------------------------------------------------ 2. a migração por cima */
await a.db.exec(MIGRA);
await a.db.exec(MIGRA);
t("a Sala do abuso já passa dos 30 MB", (await a.ocupa()) > TRINTA_MB, true);
t("a cena de 40 pisos regrava igual", await a.cena("velha", 1, { pisos: quarenta }, blocosVelhos), { versao: 2, repetido: false });
t("a névoa regrava igual", await a.nevoa("velha", "p1", 1, nevoaVelha), { versao: 2, repetido: false });
t("a porta abre", await a.porta("velha", "p1", "d1", "aberta"), { estado: "aberta", repetido: false });
t("e tranca", await a.porta("velha", "p1", "d1", "trancada"), { estado: "trancada", repetido: false });
t("o abuso gravado regrava igual, com os blocos", await a.cena("abuso", 1, { pisos: quatro }, blocosDoAbuso), { versao: 2, repetido: false });
t("com a Sala acima, cena nova é recusada", await a.cena("outra", 0, { pisos: [piso("p1")] }), "Limite da Sala");
t("e névoa que cresce também", await a.nevoa("velha", "p2", 0, nevoaVelha), "Limite da Sala");
t("a névoa que encolhe passa", await a.nevoa("velha", "p1", 2, { ligada: false, passos: [] }), { versao: 3, repetido: false });
const v3 = versao(await a.cena("velha", 4, { pisos: quarenta.slice(0, 39) }, blocosVelhos));
t("de 40 para 39 pisos passa", v3, 5);
t("e voltar a 40 é recusado", await a.cena("velha", v3, { pisos: quarenta }, blocosVelhos), "Operação Grande Demais");
t("o site manda a lista de blocos vazia: esvazia e libera", await a.cena("abuso", 2, { pisos: quatro }), { versao: 3, repetido: false });
t("a Sala voltou para dentro do teto", (await a.ocupa()) < TRINTA_MB, true);
t("e a cena nova volta a passar", await a.cena("outra", 0, { pisos: [piso("p1")] }), { versao: 1, repetido: false });
t("a Sala de paredes já passa dos 50 MB: regrava igual", await a.cena(idDaCena(5), 1, muro(19000), [], salaParedes), { versao: 2, repetido: false });
t("e a conta dela passa mesmo do teto", Number(await a.um("select sala_interno.bytes_dos_segmentos($1)", [salaParedes])) > CINQUENTA_MB, true);
t("parede a mais é recusada", await a.cena(idDaCena(5), 2, muro(19001), [], salaParedes), "Limite da Sala");
t("cena nova sem parede passa", await a.cena("lisa", 0, { pisos: [piso("p1")] }, [], salaParedes), { versao: 1, repetido: false });
t("cena nova com parede não", await a.cena("com", 0, muro(1), [], salaParedes), "Limite da Sala");
t("com menos paredes passa", await a.cena(idDaCena(5), 2, muro(100), [], salaParedes), { versao: 3, repetido: false });
t("cena de 200 pisos regrava igual", await a.cena("m", 1, { pisos: pisos(200) }, [], salaMuitos), { versao: 2, repetido: false });
t("e não cresce", await a.cena("m", 2, { pisos: pisos(201) }, [], salaMuitos), "Operação Grande Demais");
await a.db.exec("update sala_interno.tetos set pisos_por_cena = 12");
await a.db.exec(MIGRA);
t("colar de novo não desfaz o número do autor", Number(await a.um("select pisos_por_cena from sala_interno.tetos")), 12);

/* ------------------------------------------------------------------ 3. o banco novo */
const n = await mesa(SQL);
t("padrões", (await n.su("select pisos_por_cena, cenas_por_sala, cenas_bytes_por_sala::int as bytes, segmentos_bytes_por_sala::int as paredes from sala_interno.tetos"))[0],
  { pisos_por_cena: 30, cenas_por_sala: 30, bytes: TRINTA_MB, paredes: CINQUENTA_MB });
de = await n.tamanho();
t("o pedido do abuso é recusado", await n.cena("abuso", 0, { pisos: quatro }, blocosDoAbuso), "Operação Grande Demais");
t("e recusado antes de escrever: o banco não cresce", (await n.tamanho()) - de < 1048576, true);
t("nada ficou", await n.ocupa(), 0);

/* Aos pedaços de 2 MB, em várias cenas: para no teto da Sala. */
let pedacos = 0;
let recusa = null;
de = await n.tamanho();
for (; pedacos < 30; pedacos++) {
  const r = await n.cena(`c${pedacos}`, 0, { pisos: [piso("p1")] }, Array.from({ length: 8 }, (_, b) => blocoCheio("p1", b)));
  if (typeof r !== "object") { recusa = r; break; }
}
t("aos pedaços de 2 MB, para no teto da Sala", [pedacos, recusa], [15, "Limite da Sala"]);
t("com o ocupado dentro dos 30 MB", (await n.ocupa()) <= TRINTA_MB, true);
console.log(`DEPOIS, blocos aos pedaços: ${pedacos} passaram, banco +${mb((await n.tamanho()) - de)}, ocupado ${mb(await n.ocupa())}`);

const sNevoa = await n.sala();
de = await n.tamanho();
const rn = await rodizio(n, sNevoa, "n", 130, "nevoa");
t("a névoa trocando o id do piso para no teto", rn, { volta: 120, erro: "Limite da Sala" });
t("com o ocupado dentro dos 30 MB", (await n.ocupa(sNevoa)) <= TRINTA_MB, true);
console.log(`DEPOIS, névoa: ${rn.volta} pisos passaram, banco +${mb((await n.tamanho()) - de)}, ocupado ${mb(await n.ocupa(sNevoa))}`);

/* Blocos vazios acumulam linhas: o peso por linha segura. Teto baixado só para a prova não levar mil pedidos. */
const sLinhas = await n.sala();
await n.db.exec("update sala_interno.tetos set cenas_bytes_por_sala = 200000");
const rl = await rodizio(n, sLinhas, "l", 40, "blocos");
t("blocos vazios trocando o id do piso param no teto", [rl.erro, rl.volta > 5 && rl.volta < 15], ["Limite da Sala", true]);
await n.db.exec(`update sala_interno.tetos set cenas_bytes_por_sala = ${TRINTA_MB}`);

const sPisos = await n.sala();
t("30 pisos passam", await n.cena("p", 0, { pisos: pisos(30) }, [], sPisos), { versao: 1, repetido: false });
t("31 não", await n.cena("p", 1, { pisos: pisos(31) }, [], sPisos), "Operação Grande Demais");
t("nem numa cena nova", await n.cena("q", 0, { pisos: pisos(31) }, [], sPisos), "Operação Grande Demais");
t("o tamanho de uso real passa: 1.000 paredes e névoa de 63 KB", [
  await n.cena("real", 0, { pisos: [piso("p1", { paredes: Array.from({ length: 1000 }, (_, i) => ({ id: `w${i}`, a: [i, 0], b: [i, 50], tipo: "parede" })) })] }, [], sPisos),
  await n.nevoa("real", "p1", 0, { ligada: true, passos: [], x: ruido(63000) }, sPisos),
], [{ versao: 1, repetido: false }, { versao: 1, repetido: false }]);
for (const soma of ["bytes_das_cenas", "bytes_dos_segmentos"]) {
  t(`${soma} não é chamável por quem está logado`, /permission denied/.test((await n.como(M, `select sala_interno.${soma}($1)`, [sPisos])).erro ?? ""), true);
}

/* As paredes param no teto delas, e a conta por linha acompanha o tamanho real da tabela. */
const sParedes = await n.sala();
let cenasDeParede = 0;
let recusaParede = null;
de = await segmentos(n);
for (; cenasDeParede < 8; cenasDeParede++) {
  const r = await n.cena(idDaCena(cenasDeParede), 0, muro(20000), [], sParedes);
  if (typeof r !== "object") { recusaParede = r; break; }
}
const contado = Number(await n.um("select sala_interno.bytes_dos_segmentos($1)", [sParedes]));
t("as paredes param no teto de 50 MB", [cenasDeParede, recusaParede, contado <= CINQUENTA_MB], [5, "Limite da Sala", true]);
const comSobra = (await segmentos(n)) - de;
await n.db.exec("vacuum full sala_interno.segmentos");
console.log(`DEPOIS, paredes: ${cenasDeParede} cenas de 20.000 passaram, contado ${mb(contado)}, tabela +${mb(comSobra)} com a sobra da recusada, +${mb((await segmentos(n)) - de)} depois do vacuum full`);

/* ------------------------------------------------------------------ 4. os caminhos dão o mesmo banco */
const alvo = await retratoDoBanco(n.db);
const tetos = (m) => m.su("select * from sala_interno.tetos").then((r) => Object.entries(r[0]).sort());
const limpo = await mesa(SQL);
for (const [nome, passos] of [["a migração", [MIGRA]], ["o salas.sql novo por cima", [SQL, SQL_MIDIA]], ["o salas.sql novo e depois a migração", [SQL, SQL_MIDIA, MIGRA]]]) {
  const d = await mesa(ANTES);
  for (const p of passos) await d.db.exec(p);
  const r = await retratoDoBanco(d.db);
  for (const k of Object.keys(alvo)) t(`${nome}, igual ao salas.sql novo: ${k}`, r[k], alvo[k]);
  t(`${nome}, os mesmos tetos`, await tetos(d), await tetos(limpo));
}
const vazio = new PGlite({ extensions: { pgcrypto } });
await vazio.exec(SUPABASE_FALSO);
t("num banco sem a Sala, recusa sem mudar nada", await vazio.exec(MIGRA).then(() => null, (e) => /versão anterior/.test(e.message)), true);

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

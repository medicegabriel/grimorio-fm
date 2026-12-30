/* Prova LOCAL das Salas permanentes (2026-12-28), em PGlite. Não toca no Supabase.
     node supabase/prova-salas-permanentes-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [<salas.sql de antes>]
   Parte do banco de ANTES (o salas.sql do commit cd92c86, o que está no ar, tirado do git), com Salas abertas, paradas e fechadas já
   dentro, aplica a migração duas vezes e confere: nada fecha sozinho, o limite de 5, a poda no lugar da trava e a volta. No fim, o
   banco migrado tem de ser igual ao do salas.sql novo. */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SUPABASE_FALSO, chamadaDe, retratoDoBanco } from "./prova-apoio.mjs";
const dist = process.argv[2];
if (!dist) { console.error("Uso: node supabase/prova-salas-permanentes-pglite.mjs <pasta dist do @electric-sql/pglite> [<salas.sql de antes>]"); process.exit(2); }
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const lf = (s) => s.replace(/\r\n/g, "\n");
const ler = (c) => lf(readFileSync(new URL(c, import.meta.url), "utf8"));
const ANTES = lf(process.argv[3] ? readFileSync(process.argv[3], "utf8")
  : execFileSync("git", ["show", "cd92c86:supabase/salas.sql"], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8", maxBuffer: 1e8 }));
const SQL = ler("./salas.sql");
const SQL_MIDIA = ler("./sala-midia.sql");
const MIGRA_USO = ler("./migrations/20261228120000_uso_das_salas.sql");
const MIGRA = ler("./migrations/20261229120000_salas_permanentes.sql");
/* O salas.sql traz também o apoio: quem chega por migração cola as três dele depois desta. */
const APOIO = ["20261224120000_apoio_armazenamento", "20261224130000_apoio_automatico", "20261224140000_teto_de_envios", "20261230120000_apoio_salas"]
  .map((m) => ler(`./migrations/${m}.sql`));
const MIGRA_TETO = ler("./migrations/20261230130000_teto_das_cenas.sql"); // veio depois: o salas.sql novo já a traz
/* O SQL de volta é o que está escrito no cabeçalho da migração, sem as marcas de comentário. */
const VOLTA = MIGRA.split("-- VOLTAR")[1].split("\n").slice(1, 5).map((l) => l.replace(/^--\s*/, "")).join("\n");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const J = JSON.stringify;
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const [M, L, R, X, N] = [uid("a1"), uid("b1"), uid("b2"), uid("f1"), uid("d1")];
const banco = async (sql) => { const db = new PGlite({ extensions: { pgcrypto } }); await db.exec(SUPABASE_FALSO); await db.exec(sql); await db.exec(SQL_MIDIA); return db; };

const db = await banco(ANTES);
const como = chamadaDe(db);
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const um = async (sql, params = []) => Object.values((await su(sql, params))[0] ?? {})[0];
const certo = async (...a) => { const r = await como(...a); if (r.erro) throw new Error(`${r.erro} em ${a[1]}`); return r.rows; };
const erro = async (...a) => (await como(...a)).erro ?? null;
for (const id of [M, L, R, X, N]) await su("insert into auth.users (id, raw_user_meta_data) values ($1, '{\"full_name\":\"Pessoa\"}')", [id]);
await su("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_dia = 100");
const criar = (conta, nome, modelo = 2) => como(conta, "select * from public.criar_sala('afty','abcd',$1,$2)", [nome, modelo]).then((r) => r.erro ?? r.rows[0]);
const orc = { id: "orc", tipo: "criatura", nome: "Orc", visao: "aberta", iniciativa: { total: 15, mod: 2 } };
const publicar = (sala, op = "L1", versao = 0, extra = {}) => certo(M, "select public.gravar_encontro($1,$2::jsonb) as r", [sala, J({ opId: op, esperado: { versao },
  documento: { status: "planejando", rodada: 1, ativoId: null, combatentes: [orc], regras: { modo: "livre", excecoes: {} } }, ...extra })]);
const parar = (sala, quanto) => su(`update public.salas set ultima_atividade = now() - interval '${quanto}' where id = $1`, [sala]);
const situacao = (sala) => su("select status, fechada_por from public.salas where id = $1", [sala]).then((r) => r[0] ?? null);
const FICHA = J({ nome: "Orc" });

/* ------------------------------------------------------------------ o banco de antes, com as quatro situações */
const viva = await criar(M, "Viva");
await publicar(viva.sala_id);
for (const c of [L, R]) t("entra jogador", (await certo(c, "select erro from public.entrar_na_sala($1,'abcd','jogador')", [viva.codigo]))[0].erro, null);
const parada = await criar(M, "Parada há 7 Horas");
await publicar(parada.sala_id);
await certo(M, "select public.gravar_ficha($1,'orc','ficha',$2::jsonb,0)", [parada.sala_id, FICHA]);
t("antes, o limite é 2", await criar(M, "Terceira"), "Limite de Salas Abertas");
const velha = await criar(X, "Fechada por Parada");
await parar(velha.sala_id, "7 hours");
await su("select sala_interno.varrer(true)");
const daX = await criar(X, "Fechada pelo Mestre", 1);
await certo(X, "select public.fechar_sala($1)", [daX.sala_id]);
await parar(parada.sala_id, "7 hours"); // venceu, e a varredura ainda não passou
t("antes, a parada recusa escrita", await erro(M, "select public.gravar_ficha($1,'orc','ficha',$2::jsonb,1)", [parada.sala_id, FICHA]), "Sala Fechada");

for (const vez of [1, 2]) {
  let e = null;
  try { await db.exec(MIGRA); } catch (x) { e = x.message; }
  t(`a migração pela ${vez}ª vez`, e, null);
}
const tetos = async (base = db) => (await base.query("select * from sala_interno.tetos")).rows[0];
t("os tetos depois", await tetos().then((x) => [x.salas_permanentes, x.salas_por_mestre, x.horas_parada, x.dias_guardada, x.modelo_maximo_salas_novas, x.salas_por_dia]), [true, 5, 6, 14, 2, 100]);

/* ------------------------------------------------------------------ permanente */
await su("select sala_interno.varrer(true)");
t("a que já tinha vencido fica aberta, com a ficha", [await situacao(parada.sala_id), await um("select count(*)::int from public.sala_fichas where sala_id = $1 and parte = 'ficha'", [parada.sala_id])], [{ status: "aberta", fechada_por: null }, 1]);
t("as já fechadas seguem fechadas", [await situacao(velha.sala_id), await situacao(daX.sala_id)], [{ status: "fechada", fechada_por: "parada" }, { status: "fechada", fechada_por: "mestre" }]);
await parar(viva.sala_id, "400 days");
await parar(parada.sala_id, "400 days");
await su("select sala_interno.varrer(true)");
t("um ano parada: ver, entrar, listar e escrever", [
  (await certo(N, "select grupo from public.ver_sala($1)", [viva.codigo])).length,
  (await certo(N, "select erro from public.entrar_na_sala($1,'abcd','jogador')", [viva.codigo]))[0].erro,
  (await certo(M, "select status from public.minhas_salas() order by criada_em")).map((s) => s.status),
  await erro(M, "select public.gravar_ficha($1,'orc','ficha',$2::jsonb,1)", [parada.sala_id, FICHA]),
], [1, null, ["aberta", "aberta"], null]);
t("a atividade continua marcada, para achar a abandonada", await um("select ultima_atividade > now() - interval '1 minute' from public.salas where id = $1", [parada.sala_id]), true);
const uso = async (conta) => (await certo(conta, "select public.uso_das_salas() as u"))[0].u;
const aberta = (await uso(M)).salas.find((s) => s.salaId === viva.sala_id);
t("uso_das_salas: aberta, sem fechaEm e sem apagaEm", [aberta.status, aberta.fechaEm, aberta.apagaEm, (await uso(M)).conta.limiteAbertas], ["aberta", null, null, 5]);
const f = (await uso(X)).salas.find((s) => s.salaId === velha.sala_id);
t("a fechada segue com a data de apagar", [f.status, Date.parse(f.apagaEm) - Date.parse(f.fechadaEm)], ["fechada", 14 * 24 * 3600000]);
await su("update public.salas set fechada_em = now() - interval '15 days' where id = $1", [daX.sala_id]);
await su("select sala_interno.varrer(true)");
t("a fechada há mais de 14 dias é apagada, como antes", await situacao(daX.sala_id), null);

/* ------------------------------------------------------------------ o limite: todas as abertas contam, paradas ou não */
for (const nome of ["Três", "Quatro", "Cinco"]) await parar((await criar(M, nome)).sala_id, "400 days");
t("a sexta não abre, mesmo com todas paradas", await criar(M, "Seis"), "Limite de Salas Abertas");
await su("update sala_interno.tetos set horas_parada = 1");
t("horas_parada não solta vaga", await criar(M, "Seis"), "Limite de Salas Abertas");
await su("update sala_interno.tetos set horas_parada = 6");
t("a outra conta tem as cinco dela", [typeof await criar(X, "De Outro"), (await uso(X)).conta.limiteAbertas], ["object", 5]);
const LIMITE = await um("select pg_get_functiondef('sala_interno.limite_de_salas(uuid)'::regprocedure)");
await db.exec(`create or replace function sala_interno.limite_de_salas(p_conta uuid) returns integer language sql stable security definer set search_path = '' as
  $$ select case when p_conta = '${M}' then null else 1 end $$`);
const sexta = await criar(M, "Seis");
t("por conta: nulo é sem limite, e 1 é 1", [typeof sexta, (await uso(M)).conta.limiteAbertas, await criar(X, "Mais Uma")], ["object", null, "Limite de Salas Abertas"]);
await db.exec(LIMITE);
t("quem passou do limite novo não perde Sala", [await criar(M, "Sete"), await um("select count(*)::int from public.salas where dono = $1 and status = 'aberta'", [M])], ["Limite de Salas Abertas", 6]);
await certo(M, "select public.fechar_sala($1)", [sexta.sala_id]);
t("fechar à mão segue igual", await situacao(sexta.sala_id), { status: "fechada", fechada_por: "mestre" });
t("ninguém chama as internas", [/permission denied/.test(await erro(M, "select sala_interno.limite_de_salas($1)", [M])), /permission denied/.test(await erro(M, "select sala_interno.podar_registro($1,true,$1,'Registro Cheio',null)", [M]))], [true, true]);

/* ------------------------------------------------------------------ o Registro poda em vez de travar */
const S = viva.sala_id;
let n = 0;
const op = async (conta, especie, dados = {}, escondida = false) => { const r = await como(conta, "select * from public.gravar_operacao($1,$2,$3::jsonb,$4)", [S, especie, J({ id: `o${++n}`, ...dados }), escondida]); return r.erro ?? r.rows[0]; };
const chat = (conta, id) => op(conta, "chat", { texto: "Oi", ...(id ? { id } : {}) });
const rolar = (conta, extra = {}, escondida = false) => op(conta, "rolagem", { rolagem: { total: 3 }, ...extra }, escondida);
const ids = async () => (await su("select operacao_id as i from public.sala_operacoes where sala_id = $1 order by seq", [S])).map((x) => x.i);
const envelhecer = (dias) => su(`update public.sala_operacoes set criado_em = criado_em - interval '${dias} days' where sala_id = $1`, [S]);
const bate = async (nome) => t(`${nome}: o contador bate com o Registro, por conta e papel`, await su(`select conta::text, mestre, chat, ops, bytes::int from sala_interno.registro_uso where sala_id = $1 and ops > 0 order by 1, 2`, [S]),
  await su(`select coalesce(autor, '00000000-0000-0000-0000-000000000000')::text as conta, papel = 'mestre' as mestre, (count(*) filter (where especie = 'chat'))::int as chat, count(*)::int as ops, sum(octet_length(dados::text))::int as bytes
    from public.sala_operacoes where sala_id = $1 group by 1, 2 order by 1, 2`, [S]));
const orfas = () => um("select count(*)::int from public.sala_operacoes_publicas p where p.sala_id = $1 and not exists (select 1 from public.sala_operacoes o where o.publica_id = p.id)", [S]);

await su("update sala_interno.tetos set chat_por_membro = 10, operacoes_por_membro = 20, operacoes_por_sala = 100");
for (let i = 0; i < 10; i++) await chat(L, `c${i}`);
t("dez no dia: a recusa de volume continua", await chat(L), "Limite de Mensagens");
t("repetir o id devolve o gravado, no teto", (await chat(L, "c0")).repetido, true);
await envelhecer(2);
t("no dia seguinte entra, e saem os mais antigos", [typeof await chat(L, "novo"), (await ids()).filter((i) => /^c\d$|^novo$/.test(i))], ["object", ["c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "novo"]]);
await bate("depois da poda do chat");
t("nenhuma linha pública sem a completa", await orfas(), 0);

/* o pedido pendente, o custo dele, o sinal e o par pedido e resposta */
const delta = [{ caminho: ["pv"], de: 1, para: 2 }];
const pedir = (id, extra = {}) => op(L, "pedido", { id, tipo: "cura", alvo: "orc", delta, ...extra });
t("custo do uso em aliado", typeof await rolar(L, { id: "custo:g1" }), "object");
t("pedidos gravam", [typeof await pedir("p-pende", { grupo: "g1", entrada: { custo: { ref: "custo:g1" } } }), typeof await pedir("p-feito"), typeof await pedir("p-recente"), typeof await pedir("p-esquecido")], ["object", "object", "object", "object"]);
await rolar(L, { id: "sinal", usoEmAliado: { tipo: "aceitar", pedido: "p-pende" } });
const responder = (id) => como(M, "select * from public.responder_pedido($1,$2,true,$3::jsonb)", [S, id, J({ id, tipo: "cura", alvo: "orc", delta })]).then((r) => r.erro ?? "ok");
t("responde um", await responder("p-feito"), "ok");
await envelhecer(5);
t("responde o outro hoje", await responder("p-recente"), "ok");
await su("update public.sala_operacoes set criado_em = now() - interval '40 days' where sala_id = $1 and operacao_id = 'p-esquecido'", [S]);
for (let i = 0; i < 16; i++) await rolar(L, { id: `r${i}` });
await envelhecer(0);
const restou = await ids();
t("ficam o pendente, o custo, o sinal e o respondido hoje. Saem o respondido antigo com a resposta e o esquecido há mais de 30 dias",
  [restou.includes("p-pende"), restou.includes("custo:g1"), restou.includes("sinal"), restou.filter((i) => i === "p-recente").length, restou.includes("p-feito"), restou.includes("p-esquecido")], [true, true, true, 2, false, false]);
t("a resposta que ficou segue ligada ao pedido", await um("select count(*)::int from public.sala_operacoes where sala_id = $1 and especie = 'operacao' and responde is null", [S]), 0);
t("o pendente antigo ainda é aceito", await responder("p-pende"), "ok");
await bate("depois dos pedidos");
t("nenhuma linha pública sem a completa, de novo", await orfas(), 0);

/* o pedido esquecido respondido no teto do Mestre: não sai debaixo da resposta */
await pedir("p-tarde");
await su("update public.sala_operacoes set criado_em = now() - interval '45 days' where sala_id = $1", [S]);
const doMestre = await um("select count(*)::int from public.sala_operacoes where sala_id = $1 and papel = 'mestre'", [S]);
await su("update sala_interno.tetos set operacoes_por_sala = 100");
for (let i = doMestre; i < 100; i++) await rolar(M, {}, true);
t("o teto do Mestre está cheio, só com linhas de hoje a mais", await um("select sum(ops)::int from sala_interno.registro_uso where sala_id = $1 and mestre", [S]), 100);
t("responder no teto poda e grava", await responder("p-tarde"), "ok");

/* a sequência nunca volta, nem com a pública quase vazia */
const seqs = async () => [Number(await um("select max(seq) from public.sala_operacoes where sala_id = $1", [S])), Number(await um("select max(seq) from public.sala_operacoes_publicas where sala_id = $1", [S]))];
const antesSeq = await seqs();
for (let volta = 0; volta < 3; volta++) { await envelhecer(2); for (let i = 0; i < 60; i++) await rolar(M, {}, true); }
const meioSeq = await seqs();
t("só rolagem escondida: a completa anda e a pública fica onde estava", [meioSeq[0] - antesSeq[0], meioSeq[1]], [180, antesSeq[1]]);
await envelhecer(2);
await su("update sala_interno.tetos set registro_bytes_por_sala = 100");
await rolar(M, {}, true); // nada cabe: poda tudo o que pode e recusa, desfazendo
await su("update sala_interno.tetos set registro_bytes_por_sala = 3000");
await rolar(M);
t("com o teto minúsculo, a última linha das duas fica e a sequência segue", (await seqs()).map((x, i) => x - meioSeq[i]), [1, 1]);
await su("update sala_interno.tetos set registro_bytes_por_sala = 31457280");

/* o lance do Mestre no teto, com evento de sistema */
await su("update sala_interno.tetos set operacoes_por_sala = 100");
await envelhecer(2);
for (let i = 0; i < 70; i++) await rolar(M, {}, true);
await envelhecer(2);
while (await um("select sum(ops)::int from sala_interno.registro_uso where sala_id = $1 and mestre", [S]) < 100) await rolar(M, {}, true);
const versao = Number(await um("select versao from public.sala_encontro where sala_id = $1", [S]));
const doc = await um("select documento from public.sala_encontro where sala_id = $1", [S]);
t("a luta começa com o Registro cheio", await erro(M, "select public.gravar_encontro($1,$2::jsonb)", [S, J({ opId: "Lx", esperado: { versao }, documento: { ...doc, status: "ativo", ativoId: "orc" }, eventos: [{ tipo: "comecar", dados: {} }] })]), null);
await bate("depois do lance");

/* a conta apagada não prende o contador */
await su("delete from auth.users where id = $1", [R]);
await su("update sala_interno.tetos set registro_bytes_por_sala = 0");
t("teto zero continua parando tudo", await rolar(M), "Registro Cheio");
await su("update sala_interno.tetos set chat_por_membro = 1000, operacoes_por_membro = 2500, operacoes_por_sala = 10000, registro_bytes_por_sala = 31457280");

/* o tamanho de verdade: 10.000 linhas de 3 KB no orçamento dos jogadores */
await su("delete from public.sala_operacoes where sala_id = $1 and papel <> 'mestre'", [S]);
await su(`insert into public.sala_operacoes (sala_id, seq, especie, operacao_id, autor, papel, dados, criado_em)
  select $1, 100000 + i, 'rolagem', 'm' || i, case when i % 5 = 0 then null else $2::uuid end, 'jogador', jsonb_build_object('id', 'm' || i, 't', repeat(md5(i::text), 90)), now() - interval '3 days'
  from generate_series(1, 10000) i`, [S, N]);
await su("delete from sala_interno.registro_uso where sala_id = $1 and not mestre", [S]);
await su("insert into sala_interno.registro_uso (sala_id, conta, mestre, chat, ops, bytes) select sala_id, $2, false, 0, count(*), sum(octet_length(dados::text)) from public.sala_operacoes where sala_id = $1 and papel <> 'mestre' group by 1", [S, uid("99")]);
const relogio = Date.now();
t("com o Registro cheio de verdade, a próxima entra", typeof await rolar(L), "object");
const levou = Date.now() - relogio;
t("em menos de 8 segundos, o prazo do Supabase", levou < 8000, true);
await bate("conta apagada e contador que não era dela");

/* a Sala só com rolagem escondida (nenhuma linha pública), e o jogador só com pedidos esquecidos */
await su("update sala_interno.tetos set salas_por_mestre = 6");
const quieta = (await criar(M, "Só Escondidas")).sala_id;
const encher = (sala, conta, papel, especie, estado, dias) => su(`insert into public.sala_operacoes (sala_id, seq, especie, operacao_id, autor, papel, dados, estado_pedido, criado_em)
  select $1, (select coalesce(max(seq), 0) from public.sala_operacoes where sala_id = $1) + i, $4::text, $4::text || i, $2, $3, '{}', $5, now() - make_interval(days => $6) from generate_series(1, 100) i`, [sala, conta, papel, especie, estado, dias]);
await encher(quieta, M, "mestre", "rolagem", null, 3);
await su("insert into sala_interno.registro_uso select $1, $2, true, 0, 100, 200", [quieta, M]);
await su("update sala_interno.tetos set operacoes_por_sala = 100");
t("sem nenhuma linha pública, a poda também funciona", [await erro(M, "select * from public.gravar_operacao($1,'rolagem','{\"id\":\"e\",\"rolagem\":{}}'::jsonb,true)", [quieta]), await um("select count(*)::int from public.sala_operacoes where sala_id = $1", [quieta])], [null, 81]);
await su("update sala_interno.tetos set operacoes_por_sala = 10000, operacoes_por_membro = 100");
await su("insert into public.sala_membros (sala_id, conta, papel, nome) values ($1,$2,'jogador','Lia')", [quieta, L]);
await encher(quieta, L, "jogador", "pedido", "pendente", 31);
await su("insert into sala_interno.registro_uso select $1, $2, false, 0, 100, 200", [quieta, L]);
t("pedidos esquecidos há mais de 30 dias não prendem quem pediu", await erro(L, "select * from public.gravar_operacao($1,'chat','{\"id\":\"e2\",\"texto\":\"Oi\"}'::jsonb,false)", [quieta]), null);
await certo(M, "select public.fechar_sala($1)", [quieta]);
await su("update sala_interno.tetos set operacoes_por_membro = 2500, salas_por_mestre = 5");

/* ------------------------------------------------------------------ desenhos e materiais */
await su("insert into public.sala_cenas (sala_id, cena_id, dados) values ($1,'c1','{\"pisos\":[{\"id\":\"p1\"}]}')", [S]);
await su("insert into public.sala_desenhos (sala_id, desenho_id, cena_id, piso, dados, autor, apagado) select $1, 'v' || i, 'c1', 'p1', '{}', $2, i > 10 from generate_series(1, 30) i", [S, M]);
await su("update sala_interno.tetos set linhas_de_desenho_por_sala = 30");
const desenho = (id) => como(M, "select public.gravar_desenho($1,$2,$3,'c1','p1','{\"pontos\":[[1,1]]}','\"todos\"')", [S, `h${++n}`, id]).then((r) => r.erro ?? "ok");
t("apagados de hoje: recusa, como antes", await desenho("d1"), "Limite da Sala");
await su("update public.sala_desenhos set atualizado_em = now() - interval '2 days' where sala_id = $1 and desenho_id <> 'v30'", [S]);
t("os apagados há mais de um dia dão lugar, e nenhum vivo sai", [await desenho("d1"), await um("select count(*)::int from public.sala_desenhos where sala_id = $1 and not apagado", [S]), await um("select count(*)::int from public.sala_desenhos where sala_id = $1 and apagado", [S])], ["ok", 11, 1]);
await su("insert into public.sala_materiais (sala_id, material_id, dados, publico, atualizado_em) select $1, 'm' || i, '{}', case when i <= 3 then '[]'::jsonb else '\"todos\"'::jsonb end, now() - make_interval(days => 100 - i) from generate_series(1, 50) i", [S]);
const material = (id) => como(M, "select public.mostrar_material($1,$2,$3,'{\"tipo\":\"texto\",\"texto\":\"a\"}','\"todos\"')", [S, `h${++n}`, id]).then((r) => r.erro ?? "ok");
t("o 51º material tira o escondido mais antigo, um por vez", [await material("a"), await material("b"), (await su("select material_id as m from public.sala_materiais where sala_id = $1 and publico = '[]'::jsonb", [S])).map((x) => x.m), await um("select count(*)::int from public.sala_materiais where sala_id = $1", [S])], ["ok", "ok", ["m3"], 50]);
await su("update public.sala_materiais set atualizado_em = now() where sala_id = $1 and material_id = 'm3'", [S]);
t("o escondido há pouco e os mostrados não saem", await material("c"), "Limite da Sala");

/* ------------------------------------------------------------------ o que crescia sem teto */
await su(`insert into public.sala_pedidos_movimento (sala_id, pedido_id, combatente, autor, versao_token, para, estado, respondido_em, criado_em) values
  ($1,'velho','orc',$2,1,'{}','aceito',now() - interval '31 days',now() - interval '31 days'), ($1,'novo','orc',$2,1,'{}','recusado',now(),now()), ($1,'pende','orc',$2,1,'{}','pendente',null,now() - interval '90 days')`, [S, L]);
await su(`insert into public.sala_delegacoes (sala_id, combatente, de, para, escopo, ate, desde_rodada, encerrada_em, motivo, criada_em) values
  ($1,'orc',$2,$3,'mover','revogar',1,now() - interval '31 days','revogada',now() - interval '60 days'), ($1,'orc',$2,$3,'mover','revogar',1,null,null,now() - interval '60 days')`, [S, M, L]);
await su("insert into sala_interno.execucoes (sala_id, execucao, origem, macro_id, macro_versao, em) values ($1,'a','a','m',1,now() - interval '31 days'), ($1,'b','b','m',1,now())", [S]);
await su("select sala_interno.varrer(true)");
t("saem o pedido respondido, a delegação encerrada e a execução de mais de 30 dias. O pendente e a ativa ficam", [
  (await su("select pedido_id as p from public.sala_pedidos_movimento where sala_id = $1 order by 1", [S])).map((x) => x.p),
  await um("select count(*)::int from public.sala_delegacoes where sala_id = $1 and encerrada_em is null", [S]), await um("select count(*)::int from public.sala_delegacoes where sala_id = $1", [S]),
  (await su("select execucao as e from sala_interno.execucoes where sala_id = $1", [S])).map((x) => x.e)], [["novo", "pende"], 1, 1, ["b"]]);

/* ------------------------------------------------------------------ voltar atrás */
const abertas = await um("select count(*)::int from public.salas where status = 'aberta'");
await su("update public.salas set ultima_atividade = now() - interval '400 days'");
await db.exec(VOLTA);
await su("select sala_interno.varrer(true)");
t("a volta não fecha nenhuma Sala de hoje", await um("select count(*)::int from public.salas where status = 'aberta'"), abertas);
t("e o limite volta a 2, com o prazo na lista", [await criar(M, "Outra"), (await uso(M)).conta.limiteAbertas, (await uso(M)).salas[0].fechaEm !== null], ["Limite de Salas Abertas", 2, true]);
await parar(parada.sala_id, "7 hours");
await su("select sala_interno.varrer(true)");
t("a que ficar parada depois da volta fecha", await situacao(parada.sala_id), { status: "fechada", fechada_por: "parada" });
await db.exec(MIGRA);
await db.exec(SQL);
await db.exec(SQL_MIDIA);
t("nem a migração nem o salas.sql colados de novo desfazem a volta", await tetos().then((x) => [x.salas_permanentes, x.salas_por_mestre]), [false, 2]);

/* ------------------------------------------------------------------ os caminhos dão o mesmo banco */
const indices = async (base) => (await base.query("select indexname, indexdef from pg_indexes where schemaname in ('public', 'sala_interno') order by 1")).rows;
const novo = await banco(SQL);
const alvo = await retratoDoBanco(novo);
t("instalação nova: permanente e 5", await tetos(novo).then((x) => [x.salas_permanentes, x.salas_por_mestre]), [true, 5]);
for (const [nome, passos] of [["só esta migração e as que vieram depois", [MIGRA, ...APOIO, MIGRA_TETO]], ["a do uso, esta e as que vieram depois", [MIGRA_USO, MIGRA, ...APOIO, MIGRA_TETO]], ["o salas.sql novo por cima", [SQL, SQL_MIDIA]], ["o salas.sql novo, esta e as que vieram depois", [SQL, SQL_MIDIA, MIGRA, ...APOIO, MIGRA_TETO]]]) {
  const d = await banco(ANTES);
  for (const p of passos) await d.exec(p);
  const r = await retratoDoBanco(d);
  for (const k of Object.keys(alvo)) t(`${nome}, igual ao salas.sql novo: ${k}`, r[k], alvo[k]);
  t(`${nome}, os mesmos índices`, await indices(d), await indices(novo));
  const emOrdem = (x) => Object.entries(x).sort();
  t(`${nome}, os mesmos tetos`, emOrdem(await tetos(d)), emOrdem(await tetos(novo)));
}
const mao = await banco(ANTES);
await mao.exec("update sala_interno.tetos set salas_por_mestre = 9, dias_guardada = 20");
await mao.exec(MIGRA);
t("o que o autor já tinha posto acima de 5 fica", await tetos(mao).then((x) => [x.salas_por_mestre, x.dias_guardada]), [9, 20]);
const vazio = new PGlite({ extensions: { pgcrypto } });
await vazio.exec(SUPABASE_FALSO);
t("num banco sem a Sala, recusa sem mudar nada", await vazio.exec(MIGRA).then(() => null, (e) => /versão anterior/.test(e.message)), true);

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM (poda de 10.000 linhas em ${levou} ms)`);
process.exit(0);

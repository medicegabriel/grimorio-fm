/* Prova LOCAL do armazenamento de imagens das Salas, public.uso_das_salas (2026-12-28), em PGlite. Não toca no Supabase.
     node supabase/prova-uso-das-salas-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [<pasta das migrações do apoio>]
   Parte do banco de antes, aplica a migração duas vezes e confere cada limite contra o próprio midia_recusa: o arquivo que completa
   o que a função diz sobrar passa, e com 1 byte a mais é recusado. Sem o segundo argumento, procura as migrações do apoio
   (20261224*) em supabase/migrations, e avisa se a parte delas ficou de fora. Os tetos são minúsculos para a conta caber no olho. */
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SUPABASE_FALSO, chamadaDe, retratoDoBanco, semAMudanca } from "./prova-apoio.mjs";
const dist = process.argv[2];
if (!dist) { console.error("Uso: node supabase/prova-uso-das-salas-pglite.mjs <pasta dist do @electric-sql/pglite> [<migrações do apoio>]"); process.exit(2); }
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const SQL = ler("./salas.sql");
const SQL_MIDIA = ler("./sala-midia.sql");
// As duas, na ordem: a das Salas permanentes traz a função de novo. Ela volta o limite de todos para 5, e a das Salas por
// faixa, que vem depois, o devolve ao que o salas.sql tem.
const MIGRA = ler("./migrations/20261228120000_uso_das_salas.sql") + ler("./migrations/20261229120000_salas_permanentes.sql")
  + ler("./migrations/20261230120000_apoio_salas.sql");
const PASTA_APOIO = process.argv[3] ? resolve(process.argv[3]) : fileURLToPath(new URL("./migrations", import.meta.url));
const APOIO = ["20261224120000_apoio_armazenamento.sql", "20261224130000_apoio_automatico.sql", "20261224140000_teto_de_envios.sql"].map((a) => join(PASTA_APOIO, a));
const temApoio = APOIO.every((a) => existsSync(a));
if (process.argv[3] && !temApoio) { console.error(`Migrações do apoio não achadas em ${PASTA_APOIO}`); process.exit(2); }

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const banco = async (sql) => { const db = new PGlite({ extensions: { pgcrypto } }); await db.exec(SUPABASE_FALSO); await db.exec(sql); await db.exec(SQL_MIDIA); return db; };
const i = SQL.indexOf("-- O ARMAZENAMENTO DE IMAGENS DAS SALAS");
const f = SQL.indexOf("-- ----------------------------------------------------------------------------\n-- DELEGAÇÃO", i);
if (i < 0 || f < 0) throw new Error("bloco não achado no salas.sql");
const ANTES = semAMudanca(SQL, [[SQL.slice(i, f), ""], ["'uso_das_salas', ", ""]]);
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const [M, C, L, X] = [uid("a1"), uid("c1"), uid("b1"), uid("f1")];
const SEGREDO = "segredo-da-prova-com-mais-de-32-caracteres";

async function preparar(db) {
  const como = chamadaDe(db);
  const su = async (sql, params = []) => (await db.query(sql, params)).rows;
  const certo = async (...a) => { const r = await como(...a); if (r.erro) throw new Error(`${r.erro} em ${a[1]}`); return r.rows; };
  for (const id of [M, C, L, X]) await su("insert into auth.users (id) values ($1)", [id]);
  await su(`update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 10, salas_permanentes = false,
    midia_sala_bytes = 1000, midia_sala_arquivos = 4, midia_conta_bytes = 5000`);
  await su("update sala_interno.faxina_midia set segredo_sha256 = $1", [createHash("sha256").update(SEGREDO).digest("hex")]);
  const criar = async (conta, nome, modelo = 2) => (await certo(conta, "select * from public.criar_sala('afty','abcd',$1,$2)", [nome, modelo]))[0];
  const livro = (sala, dono, nome, bytes) => su("insert into sala_interno.midia_no_r2 (caminho, sala_id, dono, bytes) values ($1,$2,$3,$4)", [`${sala}/${nome}`, sala, dono, bytes]);
  const registro = (sala, nome, bytes) => su("insert into public.sala_midia (sala_id, sha256, tipo, bytes, caminho) values ($1,$2,'image/webp',$3,$4)", [sala, "a".repeat(64), bytes, `${sala}/${nome}`]);
  const uso = async (conta) => (await certo(conta, "select public.uso_das_salas() as u"))[0].u;
  const da = async (conta, sala) => (await uso(conta)).salas.find((s) => s.salaId === sala) ?? null;
  const numeros = (s) => s && [s.usadoBytes, s.limiteBytes, s.arquivos, s.limiteArquivos];
  const recusa = async (sala, bytes) => (await su("select sala_interno.midia_recusa($1,$2,$3,$4) as r", [sala, M, `${sala}/novo`, bytes]))[0].r;
  /** O que a função diz que sobra é o que o banco aceita, nem um byte a mais. */
  const bate = async (nome, sala) => {
    const s = await da(M, sala);
    const sobra = s.limiteBytes - s.usadoBytes;
    t(`${nome}: o que sobra é o que midia_recusa aceita`, [await recusa(sala, sobra), await recusa(sala, sobra + 1)], [null, "Sala Sem Espaço"]);
  };
  const concluir = async () => { const ids = (await su("select id from sala_interno.fila_apagar_midia where feito_em is null")).map((r) => Number(r.id)); return certo(null, "select public.midia_fila_concluir($1,$2::bigint[])", [SEGREDO, ids]); };
  return { como, su, certo, criar, livro, registro, uso, da, numeros, recusa, bate, concluir };
}

/* ------------------------------------------------------------------ o banco de hoje, sem o apoio */
const db = await banco(ANTES);
const p = await preparar(db);
const { como, su, certo, criar, livro, registro, uso, da, numeros, bate } = p;
t("antes, a função não existe", /does not exist/.test((await como(M, "select public.uso_das_salas()")).erro ?? ""), true);
for (const vez of [1, 2]) {
  let erro = null;
  try { await db.exec(MIGRA); } catch (e) { erro = e.message; }
  t(`a migração pela ${vez}ª vez`, erro, null);
}

t("quem não criou Sala", await uso(X), { conta: { usadoBytes: 0, limiteBytes: 5000, apagandoBytes: 0, limiteAbertas: 10 }, salas: [] });
const a = await criar(M, "Sala A");
const b = await criar(M, "Sala B");
const semMapa = await criar(M, "Sem Mapa", 1);
const deOutro = await criar(X, "De Outro");
const vazia = await da(M, a.sala_id);
t("a Sala vazia aparece, com os campos da lista", [Object.keys(vazia).sort(), vazia.codigo, vazia.nome, vazia.grupo, vazia.modelo, vazia.status, vazia.fechadaEm, vazia.apagando, numeros(vazia)],
  [["apagaEm", "apagando", "arquivos", "codigo", "criadaEm", "fechaEm", "fechadaEm", "grupo", "limiteArquivos", "limiteBytes", "modelo", "nome", "recuperadaEm", "salaId", "status", "usadoBytes"], a.codigo, "Sala A", "afty", 2, "aberta", null, false, [0, 1000, 0, 4]]);
t("a do modelo 1 também", (await da(M, semMapa.sala_id)).modelo, 1);

/* as datas saem das colunas e dos tetos, e mudam com eles */
const datas = async (sala) => { const s = await da(M, sala); const ms = (v) => v && Date.parse(v); return s && { fecha: ms(s.fechaEm), apaga: ms(s.apagaEm), fechada: ms(s.fechadaEm), recuperada: ms(s.recuperadaEm) }; };
const HORA = 3600000;
const atividade = async (sala) => Date.parse((await su("select to_json(ultima_atividade) #>> '{}' as em from public.salas where id = $1", [sala]))[0].em);
t("aberta: fecha 6 horas depois da última atividade, e não tem data de apagar", await datas(a.sala_id), { fecha: await atividade(a.sala_id) + 6 * HORA, apaga: null, fechada: null, recuperada: null });
await su("update sala_interno.tetos set horas_parada = 12, salas_por_mestre = 9");
t("os tetos de horas e de Salas abertas valem na hora", [(await datas(a.sala_id)).fecha, (await uso(M)).conta.limiteAbertas], [await atividade(a.sala_id) + 12 * HORA, 9]);
await su("update sala_interno.tetos set horas_parada = 6, salas_por_mestre = 10, salas_permanentes = true");
t("com as Salas permanentes, a aberta não tem prazo nenhum", await datas(a.sala_id), { fecha: null, apaga: null, fechada: null, recuperada: null });
await su("update sala_interno.tetos set salas_permanentes = false");

/* a fechada que nunca teve imagem: fica enquanto dá para recuperar */
const semImagem = await criar(M, "Sem Imagem");
await certo(M, "select public.fechar_sala($1)", [semImagem.sala_id]);
const dv = await datas(semImagem.sala_id);
t("fechada sem imagem e por recuperar: na lista, com a data de apagar", [numeros(await da(M, semImagem.sala_id)), dv.fecha, dv.apaga - dv.fechada, dv.recuperada], [[0, 1000, 0, 4], null, 14 * 24 * HORA, null]);
await su("update public.salas set fechada_em = now() - interval '15 days' where id = $1", [semImagem.sala_id]);
t("passado o prazo, sai mesmo antes da varredura", await da(M, semImagem.sala_id), null);
await su("update public.salas set fechada_em = now() where id = $1", [semImagem.sala_id]);
await certo(M, "select public.confirmar_recuperacao($1)", [semImagem.sala_id]);
t("recuperada e sem imagem: sai", await da(M, semImagem.sala_id), null);

/* o maior por caminho: 300 cobrado e 200 registrado, 100 só registrado, 150 só cobrado */
await livro(a.sala_id, M, "x", 300); await registro(a.sala_id, "x", 200);
await registro(a.sala_id, "y", 100);
await livro(a.sala_id, M, "z", 150);
await livro(b.sala_id, M, "x", 700);
await livro(deOutro.sala_id, X, "x", 999);
t("a Sala soma o maior por caminho", numeros(await da(M, a.sala_id)), [550, 1000, 3, 4]);
t("a conta soma só o que foi cobrado", (await uso(M)).conta, { usadoBytes: 1150, limiteBytes: 5000, apagandoBytes: 0, limiteAbertas: 10 });
await bate("Sala A", a.sala_id);
await bate("Sala B", b.sala_id);
await su("update sala_interno.tetos set midia_conta_bytes = 1400");
const c1 = (await uso(M)).conta;
t("e o que sobra na conta é o que midia_recusa aceita", [await p.recusa(a.sala_id, c1.limiteBytes - c1.usadoBytes), await p.recusa(a.sala_id, c1.limiteBytes - c1.usadoBytes + 1)], [null, "Conta Sem Espaço"]);
await su("update sala_interno.tetos set midia_conta_bytes = 5000, midia_sala_bytes = 1200, midia_sala_arquivos = 3");
t("o teto mudado vale na hora", numeros(await da(M, a.sala_id)), [550, 1200, 3, 3]);
t("no limite de arquivos, o banco recusa", await p.recusa(a.sala_id, 1), "Sala Sem Espaço");
await su("update sala_interno.tetos set midia_sala_bytes = 1000, midia_sala_arquivos = 4");

/* quem vê */
await certo(M, "select public.gravar_encontro($1,$2::jsonb)", [a.sala_id, JSON.stringify({ opId: "L1", esperado: { versao: 0 },
  documento: { status: "planejando", rodada: 1, ativoId: null, combatentes: [], regras: { modo: "livre", excecoes: {} } } })]);
for (const conta of [C, L]) await certo(conta, "select * from public.entrar_na_sala($1,'abcd','jogador')", [a.codigo]);
await certo(M, "select public.promover_mestre($1,$2)", [a.sala_id, C]);
t("co-Mestre, jogador e gente de fora não recebem a Sala alheia", [(await uso(C)).salas, (await uso(L)).salas, (await uso(X)).salas.map((s) => s.salaId), (await uso(X)).conta.usadoBytes], [[], [], [deOutro.sala_id], 999]);
t("anônimo sem conta: sem permissão", /permission denied/.test((await como(null, "select public.uso_das_salas()")).erro ?? ""), true);
const anonima = await db.transaction(async (tx) => {
  await tx.exec("set local role authenticated");
  await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: M, role: "authenticated", is_anonymous: true })]);
  return tx.query("select public.uso_das_salas()");
}).then(() => null, (e) => e.message);
t("conta anônima: recusada", anonima, "Conta Necessária");
t("ninguém lê o livro direto", /permission denied/.test((await como(M, "select * from sala_interno.midia_no_r2")).erro ?? ""), true);

/* a parada, sem a varredura ter passado */
await su("update public.salas set ultima_atividade = now() - interval '7 hours' where id = any ($1::uuid[])", [[b.sala_id, semMapa.sala_id]]);
const usoParada = await uso(M);
t("a parada conta como fechada, e a parada vazia sai", usoParada.salas.map((s) => [s.nome, s.status, s.usadoBytes, s.apagando]), [["Sala A", "aberta", 550, false], ["Sala B", "fechada", 700, false]]);
const dp = await datas(b.sala_id);
t("a parada: apaga 14 dias depois de parar", [dp.fecha, dp.fechada, dp.apaga], [null, null, await atividade(b.sala_id) + 6 * HORA + 14 * 24 * HORA]);
t("ler não fecha nada", (await su("select status from public.salas where id = $1", [b.sala_id]))[0].status, "aberta");

/* fechar, recuperar, faxina */
await certo(M, "select public.fechar_sala($1)", [a.sala_id]);
const fechada = await da(M, a.sala_id);
t("fechada: só o que foi cobrado, e ainda sem apagar", [numeros(fechada), fechada.status, fechada.fechadaEm !== null, fechada.apagando, (await uso(M)).conta.apagandoBytes], [[450, 1000, 2, 4], "fechada", true, false, 0]);
await certo(M, "select public.confirmar_recuperacao($1)", [a.sala_id]);
t("recuperada: na fila, com a data", [(await datas(a.sala_id)).recuperada > 0, (await da(M, a.sala_id)).apagando, (await uso(M)).conta], [true, true, { usadoBytes: 1150, limiteBytes: 5000, apagandoBytes: 450, limiteAbertas: 10 }]);
await su("insert into sala_interno.fila_apagar_midia (sala_id, dono, caminho, tipo, motivo) values ($1,$2,$3,'arquivo','recuperada')", [a.sala_id, M, `${a.sala_id}/x`]);
t("duas entradas na fila não contam em dobro", (await uso(M)).conta.apagandoBytes, 450);
await p.concluir();
t("depois da faxina ela sai da lista, e o espaço volta", [await da(M, a.sala_id), (await uso(M)).conta, (await su("select count(*)::int as n from public.sala_midia where sala_id = $1", [a.sala_id]))[0].n], [null, { usadoBytes: 700, limiteBytes: 5000, apagandoBytes: 0, limiteAbertas: 10 }, 2]);

/* a que passou dos 14 dias some, e o que era dela segue na conta até a faxina */
await su("select sala_interno.varrer(true)");
await su("update public.salas set fechada_em = now() - interval '15 days' where id = $1", [b.sala_id]);
await su("select sala_interno.varrer(true)");
t("a Sala que sumiu: fora da lista, no total e aguardando apagar", await uso(M), { conta: { usadoBytes: 700, limiteBytes: 5000, apagandoBytes: 700, limiteAbertas: 10 }, salas: [] });
await p.concluir();
t("e a faxina devolve", (await uso(M)).conta.usadoBytes, 0);
t("a conta alheia não mudou", (await uso(X)).conta.usadoBytes, 999);

/* ------------------------------------------------------------------ o mesmo banco nos dois caminhos */
const novo = await banco(SQL);
const [r1, r2] = [await retratoDoBanco(db), await retratoDoBanco(novo)];
for (const k of Object.keys(r1)) t(`banco migrado igual ao salas.sql novo: ${k}`, r1[k], r2[k]);
await novo.exec(MIGRA);
t("por cima do salas.sql novo, a migração não muda nada", await retratoDoBanco(novo), r2);

/* ------------------------------------------------------------------ com o apoio, antes e depois desta migração */
if (temApoio) {
  const migracoes = APOIO.map((c) => readFileSync(c, "utf8"));
  const aplicarApoio = async (d) => { for (const m of migracoes) await d.exec(m); };
  for (const [ordem, passos] of [
    ["uso e depois apoio", async (d) => { await d.exec(MIGRA); await aplicarApoio(d); }],
    ["apoio e depois uso", async (d) => { await aplicarApoio(d); await d.exec(MIGRA); }],
  ]) {
    const d = await banco(ANTES);
    await passos(d);
    const q = await preparar(d);
    const meu = async () => { const m = (await q.certo(M, "select public.meu_armazenamento() as m"))[0].m; return [m.usadoBytes, m.contaBytes]; };
    const conta = async () => { const c = (await q.uso(M)).conta; return [c.usadoBytes, c.limiteBytes]; };
    const n = (nome) => `${ordem}, ${nome}`;
    await q.su("update sala_interno.apoio_faixas set conta_bytes = 6000, sala_bytes = 2000, sala_arquivos = 5 where faixa = 5");
    await q.su("update sala_interno.apoio_faixas set conta_bytes = 7000, sala_bytes = 4000, sala_arquivos = 6 where faixa = 10");
    const s1 = await q.criar(M, "Antes do Apoio");
    await q.livro(s1.sala_id, M, "x", 300);
    t(n("sem apoiar"), [q.numeros(await q.da(M, s1.sala_id)), await conta()], [[300, 1000, 1, 4], [300, 5000]]);
    t(n("sem apoiar, igual ao menu Conta"), await conta(), await meu());
    await q.bate(n("sem apoiar"), s1.sala_id);

    await q.su("insert into sala_interno.apoiadores (conta, faixa, valido_ate) values ($1, 10, current_date + 30)", [M]);
    const s2 = await q.criar(M, "Com Apoio");
    await q.livro(s2.sala_id, M, "x", 500);
    t(n("faixa 10, nas duas Salas"), [q.numeros(await q.da(M, s1.sala_id)), q.numeros(await q.da(M, s2.sala_id)), await conta()], [[300, 4000, 1, 6], [500, 4000, 1, 6], [800, 7000]]);
    t(n("faixa 10, igual ao menu Conta"), await conta(), await meu());
    await q.bate(n("faixa 10"), s2.sala_id);

    await q.su("delete from sala_interno.sala_apoio where sala_id = $1", [s1.sala_id]);
    await q.su("update sala_interno.apoiadores set faixa = 5 where conta = $1", [M]);
    t(n("desceu de faixa: a Sala guardada mantém, a outra segue a de agora"), [q.numeros(await q.da(M, s2.sala_id)), q.numeros(await q.da(M, s1.sala_id))], [[500, 4000, 1, 6], [300, 2000, 1, 5]]);
    await q.bate(n("desceu, Sala guardada"), s2.sala_id);
    await q.bate(n("desceu, a outra"), s1.sala_id);
    t(n("desceu, igual ao menu Conta"), await conta(), await meu());

    await q.su("delete from sala_interno.apoiadores where conta = $1", [M]);
    t(n("sem apoio, com o guardado ainda no prazo"), q.numeros(await q.da(M, s2.sala_id)), [500, 4000, 1, 6]);
    await q.bate(n("sem apoio, guardado no prazo"), s2.sala_id);
    await q.su("update sala_interno.sala_apoio set ate = current_date - 3");
    t(n("vencido: volta ao de quem não apoia"), [q.numeros(await q.da(M, s2.sala_id)), await conta()], [[500, 1000, 1, 4], await meu()]);
    await q.bate(n("vencido"), s2.sala_id);

    await q.su("insert into sala_interno.apoiadores (conta, faixa, valido_ate) values ($1, 10, current_date + 30)", [X]);
    t(n("o apoio de outra conta não muda a minha"), (await q.uso(M)).conta.limiteBytes, 5000);
    const antes = await retratoDoBanco(d);
    await d.exec(MIGRA);
    t(n("rodar de novo não muda nada"), await retratoDoBanco(d), antes);
  }
}

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM${temApoio ? ", COM O APOIO" : ". A PARTE DO APOIO FICOU DE FORA: passe a pasta das migrações dele"}`);
process.exit(0);

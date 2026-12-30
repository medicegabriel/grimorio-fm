/* Prova LOCAL dos tópicos da Régua e da Área ao vivo (2026-12-25), em PGlite. Não toca no Supabase.
     node supabase/prova-medida-ao-vivo-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist
   Quem entra e quem envia em cada tópico, por conta, papel e época. Parte do banco de antes e aplica a migração duas vezes. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SUPABASE_FALSO, mesaDaProva, retratoDoBanco, semAMudanca } from "./prova-apoio.mjs";
const dist = process.argv[2];
if (!dist) { console.error("Uso: node supabase/prova-medida-ao-vivo-pglite.mjs <pasta dist do @electric-sql/pglite>"); process.exit(2); }
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (c) => readFileSync(new URL(c, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const SQL = ler("./salas.sql");
const MIGRA = ler("./migrations/20261225233000_sala_medida_ao_vivo.sql");
const bloco = (comeco, fim) => { const i = SQL.indexOf(comeco); const f = SQL.indexOf(fim, i); if (i < 0 || f < 0) throw new Error(`bloco não achado: ${comeco}`); return SQL.slice(i, f); };

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const banco = async (sql) => { const db = new PGlite({ extensions: { pgcrypto } }); await db.exec(SUPABASE_FALSO); await db.exec(sql); return db; };

const POLITICAS = bloco("do $$\nbegin\n  if to_regclass('realtime.messages') is null then\n    raise notice 'Sem realtime.messages: as políticas da medida", "commit;");
const db = await banco(semAMudanca(SQL, [[bloco("-- A RÉGUA E A ÁREA AO VIVO", "-- A mídia de uma Sala vai para a fila"), ""], ["'pode_medir', ", ""], [POLITICAS, ""]]));
const { S, U, como, certo, su } = await mesaDaProva(db);
await su("insert into realtime.messages (topic, extension, event) values ('qualquer', 'broadcast', 'leitura'), ('qualquer', 'presence', 'leitura')");

const LETRAS = ["M", "C", "L", "R", "N", "Z", "E", "X"];
const epoca = async () => Number((await su("select epoca_mestres as e from public.salas where id = $1", [S]))[0].e);
const vista = async (c) => Number((await su("select epoca_vista as e from public.sala_membros where sala_id = $1 and conta = $2", [S, c]))[0].e);
/** O Realtime entra num canal se a leitura devolve algo, e envia se a gravação passa. */
const entra = async (c, topico, extensao = "broadcast") => { const r = await como(c, "select 1 from realtime.messages where extension = $1", [extensao], topico); return !r.erro && r.rows.length > 0; };
const envia = async (c, topico, extensao = "broadcast") => !(await como(c, "insert into realtime.messages (topic, extension, event) values ($1, $2, 'medida')", [topico, extensao], topico)).erro;
const quem = async (f, topico) => { const r = []; for (const k of LETRAS) if (await f(U[k], topico)) r.push(k); return r.join(""); };
const m = async (c, e = null) => `sala:${S}:m:${c}:${e ?? await epoca()}`;
const v = async (c, ev = null, em = null) => `sala:${S}:v:${c}:${ev ?? await vista(c)}:${em ?? await epoca()}`;

t("antes: ninguém entra nem envia", [await quem(entra, await m(U.L)), await quem(envia, await m(U.L)), await quem(entra, await v(U.L)), await quem(envia, await v(U.L))], ["", "", "", ""]);
const presenca = async () => [await quem((c, tp) => entra(c, tp, "presence"), `sala:${S}`), await quem((c, tp) => envia(c, tp, "presence"), `sala:${S}`)];
const antesDaPresenca = await presenca();
for (const vez of [1, 2]) {
  let erro = null;
  try { await db.exec(MIGRA); } catch (e) { erro = e.message; }
  t(`a migração pela ${vez}ª vez`, erro, null);
}

t("a medida da Lia: só ela envia, e só os Mestres entram com ela", [await quem(envia, await m(U.L)), await quem(entra, await m(U.L))], ["L", "MCL"]);
t("a do co-Mestre: só ele envia, e só os Mestres entram", [await quem(envia, await m(U.C)), await quem(entra, await m(U.C))], ["C", "MC"]);
t("a da espectadora, que também mede", [await quem(envia, await m(U.E)), await quem(entra, await m(U.E))], ["E", "MCE"]);
t("quem é de fora não tem tópico", [await quem(envia, await m(U.X)), await quem(entra, await m(U.X))], ["", "MC"]);
t("o que Rui pode ver: só os Mestres enviam, e só ele entra com eles", [await quem(envia, await v(U.R)), await quem(entra, await v(U.R))], ["MC", "MCR"]);
t("o da espectadora", [await quem(envia, await v(U.E)), await quem(entra, await v(U.E))], ["MC", "MCE"]);
t("Mestre e gente de fora não têm vista", [await quem(entra, await v(U.C)), await quem(entra, `sala:${S}:v:${U.X}:1:${await epoca()}`)], ["", ""]);

t("tópicos malfeitos", [
  await quem(entra, `sala:${S}:m:${await epoca()}`), await quem(entra, `sala:${S}:m:${U.L}:1:${await epoca()}`), await quem(entra, `sala:${S}:v:${U.L}:${await epoca()}`),
  await quem(envia, `${await m(U.L)}:x`), await quem(envia, ` ${await m(U.L)}`), await quem(entra, `sala:${S}:m:${U.L}:9999999999999999999`),
  await quem(entra, `sala:00000000-0000-4000-8000-00000000dead:m:${U.L}:1`),
], ["", "", "", "", "", "", ""]);
t("sem entrar, nada", [await entra(null, await m(U.L)), await envia(null, await m(U.L))], [false, false]);
t("os outros tópicos seguem sem envio direto", await Promise.all([`sala:${S}`, `sala:${S}:mestres:${await epoca()}`, `sala:${S}:p:${U.R}:${await vista(U.R)}`].map((x) => quem(envia, x))), ["", "", ""]);
t("e a Presença não entra nos tópicos novos", [await quem((c, tp) => entra(c, tp, "presence"), await m(U.L)), await quem((c, tp) => envia(c, tp, "presence"), await v(U.R)), await presenca()], ["", "", antesDaPresenca]);

/* a época da vista: quem perdeu o controle ou mudou de papel troca de tópico */
const velhoDoRui = await v(U.R);
await su("update public.sala_membros set epoca_vista = epoca_vista + 1 where sala_id = $1 and conta = $2", [S, U.R]);
t("a época velha da vista não serve a ninguém, e a nova sim", [await quem(entra, velhoDoRui), await quem(envia, velhoDoRui), await quem(entra, await v(U.R))], ["", "", "MCR"]);

/* a época dos Mestres: quem deixa de ser Mestre */
const [mDaLia, vDoRui] = [await m(U.L), await v(U.R)];
await certo(U.M, "select public.remover_membro($1,$2)", [S, U.C]);
t("o co-Mestre removido troca a época: os tópicos velhos param para todos", [await quem(entra, mDaLia), await quem(envia, mDaLia), await quem(entra, vDoRui), await quem(envia, vDoRui)], ["", "", "", ""]);
t("e nos novos ele não está", [await quem(entra, await m(U.L)), await quem(envia, await v(U.R)), await quem(envia, await m(U.C))], ["ML", "M", ""]);

await su("update sala_interno.tetos set vtt_mapa = false");
t("mapa desligado: nada", [await quem(entra, await m(U.L)), await quem(envia, await v(U.R))], ["", ""]);
await su("update sala_interno.tetos set vtt_mapa = true");
await certo(U.M, "select public.fechar_sala($1)", [S]);
t("Sala fechada: nada", [await quem(entra, await m(U.L)), await quem(envia, await v(U.R))], ["", ""]);

const novo = await banco(SQL);
const [a, b] = [await retratoDoBanco(db), await retratoDoBanco(novo)];
for (const k of Object.keys(a)) t(`banco migrado igual ao salas.sql novo: ${k}`, a[k], b[k]);
await novo.exec(MIGRA);
t("por cima do salas.sql novo, a migração não muda nada", await retratoDoBanco(novo), b);

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

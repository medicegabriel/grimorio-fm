/* CONTADOR DE MENSAGENS DO TEMPO REAL (VTT, T-36, entrega E-18). A meta que vale (autor, 2026-12-22, T1 de
   docs/vtt-tempo-real-plano.md): até 30 mensagens em 1 s numa ação isolada, até 60 com várias pessoas agindo juntas, média de até
   12 por ação e até 21.000 numa sessão de 3 horas.

     npm install --prefix <pasta fora do repositório> @electric-sql/pglite@0.5.15
     node asserts/medicao/tempo-real.mjs <pasta>/node_modules/@electric-sql/pglite/dist [corte1]
   `corte1` aplica ao SQL em memória o corte do UPDATE de `finalizado_em` (salas.sql não muda) e, no fim, prova finalizar e reabrir.

   O QUE CONTA, pela regra publicada pelo Supabase (lida em 2026-12-22,
   https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages):
     mudança no banco  1 mensagem por cliente que escuta a linha e pode lê-la (RLS);
     Broadcast         1 do envio mais 1 por cliente inscrito no tópico;
     Presence          a página não diz a regra. Aqui: 1 do envio mais 1 por presente (hipótese, somada à parte).
   O banco, a RLS, o projetor e os módulos da Sala são os de verdade (base-sala.mjs). Os canais dos Mestres e dos jogadores são os
   que os módulos abrem. O canal `sala:<id>` do sala-cliente.js (8 tabelas) é somado à mão para cada membro.
   O QUE NÃO CONTA: a batida do socket (phoenix, não entra na cota), o `system` de inscrição e as leituras REST. */
import { montarSala } from "./base-sala.mjs";

const dist = process.argv[2] ?? process.env.PGLITE_DIST;
if (!dist) { console.error("Uso: node asserts/medicao/tempo-real.mjs <dist do PGlite> [corte1]"); process.exit(2); }

const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const extras = { J3: uid("d3"), J4: uid("d4"), J5: uid("d5") };
const GATILHOS = `
  create schema medicao; grant usage on schema medicao to authenticated;
  create table medicao.log (n bigserial primary key, tab text not null, linha jsonb not null);
  create function medicao.anotar() returns trigger language plpgsql security definer as
    $$ begin insert into medicao.log (tab, linha) values (tg_table_name, to_jsonb(new)); return null; end $$;
  do $$ declare t text; begin
    for t in select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' loop
      execute format('create trigger medicao after insert or update on public.%I for each row execute function medicao.anotar()', t);
    end loop;
  end $$;`;

const H = await montarSala({ dist, gatilhos: GATILHOS, extras });
const { db, S, U, M, C, L, R, E, J, su, linhas, relogio, assentar, vista, canais, redeM, fio } = H;
/* Saída do banco: o que as leituras dos módulos trouxeram (o `fio` da prova) mais a linha inteira de cada mudança entregue. */
const lidoAte = () => [...fio.values()].reduce((n, l) => n + l.reduce((a, x) => a + (x?.length ?? 0), 0), 0);

const DO_CANAL_BASE = ["sala_membros", "sala_estado", "sala_ordem_mestre", "sala_resumos", "sala_fichas", "sala_compartilhamentos",
  "sala_operacoes", "sala_operacoes_publicas"];
const PK = new Map();
for (const r of await su(`select c.relname as t, a.attname as col from pg_index i join pg_class c on c.oid = i.indrelid
  join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid and a.attnum = any(i.indkey)
  where i.indisprimary and n.nspname = 'public'`)) PK.set(r.t, [...(PK.get(r.t) ?? []), r.col]);

const CORTE1 = process.argv[3] === "corte1";
if (CORTE1) {
  const [{ def }] = await su("select pg_get_functiondef(oid) as def from pg_proc where proname = 'aplicar_documento'");
  const alvo = /encerrar_pendente = false\s+where e\.sala_id = p_sala;/;
  if (!alvo.test(def)) throw new Error("O trecho do corte 1 mudou em salas.sql");
  await db.exec(def.replace(alvo, `encerrar_pendente = false
  where e.sala_id = p_sala
    and (e.finalizado_em, e.finalizado_por, e.encerrar_pendente) is distinct from (case when v_status = 'finalizado' then coalesce(e.finalizado_em, now()) end, case when v_status = 'finalizado' then coalesce(e.finalizado_por, 'lance') end, false);`));
}

/* ---------- a contagem ---------- */

let eventos = []; // { em, msgs, tab }
let ultimoBroadcast = 0;
/* Uma leitura por vez: o gancho roda em cada chamada, e várias ao mesmo tempo contariam o mesmo Broadcast duas vezes. */
let filaDoDreno = Promise.resolve();
const drenar = () => (filaDoDreno = filaDoDreno.then(drenarAgora));
async function drenarAgora() {
  const log = (await db.query("delete from medicao.log returning n, tab, linha")).rows.sort((a, b) => a.n - b.n);
  const novas = (await db.query("select id, topic, event from realtime.messages where id > $1 order by id", [ultimoBroadcast])).rows;
  if (!log.length && !novas.length) return;
  const membros = (await db.query("select conta from public.sala_membros where sala_id = $1 and removido_em is null", [S])).rows.map((x) => x.conta);
  const assinaturas = [
    ...[...canais].filter((c) => c.pode).map((c) => ({ conta: c.conta, tabelas: c.tabelas, topico: c.topico })),
    ...membros.map((conta) => ({ conta, tabelas: DO_CANAL_BASE, topico: `sala:${S}` })),
  ];
  const cache = new Map();
  const encontrosVistos = new Set();
  const mestres = new Set((await db.query("select conta from public.sala_membros where sala_id = $1 and papel = 'mestre'", [S])).rows.map((x) => x.conta));
  const le = async (conta, tab, chave) => {
    const k = `${conta}|${tab}|${chave}`;
    if (!cache.has(k)) {
      const r = await db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: conta, role: "authenticated", is_anonymous: false })]);
        return (await tx.query(`select 1 from public.${tab} linha_ where to_jsonb(linha_) @> $1::jsonb limit 1`, [chave])).rows.length > 0;
      });
      cache.set(k, r);
    }
    return cache.get(k);
  };
  for (const l of log) {
    const chave = J(Object.fromEntries(PK.get(l.tab).map((c) => [c, l.linha[c]])));
    let msgs = 0;
    const contas = new Set();
    for (const a of assinaturas) if (a.tabelas.includes(l.tab) && await le(a.conta, l.tab, chave)) { msgs++; contas.add(a.conta); }
    /* Com os cortes propostos: um canal por tabela em cada aparelho, `sala_encontro` com um UPDATE só por lance, o Mestre sem a
       cópia pública do Registro e ninguém escutando `sala_midia`. */
    let corte = contas.size;
    if (l.tab === "sala_operacoes_publicas") corte = [...contas].filter((c) => !mestres.has(c)).length;
    if (l.tab === "sala_midia" || (l.tab === "sala_encontro" && encontrosVistos.has(chave))) corte = 0;
    if (l.tab === "sala_encontro") encontrosVistos.add(chave);
    eventos.push({ em: relogio.agora(), msgs, unico: contas.size, corte, tab: l.tab, bytes: msgs * J(l.linha).length });
  }
  for (const m of novas) {
    ultimoBroadcast = Number(m.id);
    const ouvintes = new Set([...canais].filter((c) => c.topico === m.topic && c.pode && c.eventos?.includes(m.event)).map((c) => c.conta));
    eventos.push({ em: relogio.agora(), msgs: 1 + ouvintes.size, unico: 1 + ouvintes.size, corte: 1 + ouvintes.size, tab: `broadcast:${m.event}` });
  }
}

const porSegundo = (lista, campo = "msgs") => {
  let pico = 0;
  for (let i = 0, j = 0, soma = 0; j < lista.length; j++) {
    soma += lista[j][campo];
    while (lista[j].em - lista[i].em >= 1000) soma -= lista[i++][campo];
    pico = Math.max(pico, soma);
  }
  return pico;
};
const porTabela = (lista) => Object.entries(lista.reduce((o, e) => (e.msgs ? { ...o, [e.tab]: (o[e.tab] ?? 0) + e.msgs } : o), {}))
  .sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t.replace("sala_", "")} ${n}`).join(", ");

const resultados = [];
function fechar(nome, lista, vezes = 1) {
  const total = lista.reduce((n, e) => n + e.msgs, 0);
  const r = { nome, total: total / vezes, pico: porSegundo(lista), unico: lista.reduce((n, e) => n + e.unico, 0) / vezes, picoUnico: porSegundo(lista, "unico"), corte: lista.reduce((n, e) => n + e.corte, 0) / vezes, picoCorte: porSegundo(lista, "corte"), tabelas: porTabela(lista), linhas: lista.length };
  resultados.push(r);
  return r;
}
async function acao(nome, fn, vezes = 1) {
  eventos = [];
  const antes = lidoAte();
  for (let i = 0; i < vezes; i++) {
    await fn(i);
    await drenar();
    await assentar();
    await drenar();
  }
  const r = fechar(nome, eventos, vezes);
  r.saida = (lidoAte() - antes + eventos.reduce((n, e) => n + (e.bytes ?? 0), 0)) / vezes;
  return r;
}
let nOp = 1000;
const op = () => `med${++nOp}`;
const falhas = [];
const rpc = async (conta, sql, params) => {
  const r = await H.como(conta, sql, params);
  if (r.erro) falhas.push(`${r.erro} em ${sql.slice(0, 60)}`);
  return r.rows?.[0];
};

/* A abertura da prova (publicar, quatro entradas, dois Mestres, tokens, três vistas) ficou no log, sem a hora de cada linha: só o
   total vale, contado com os canais já abertos (superestima um pouco, porque na abertura real os canais vão abrindo). */
H.ligarAoEscrever(null);
await drenar();
Object.assign(fechar("Abertura da Sala com 2 Mestres, 2 jogadores e 1 espectador (total, sem pico)", eventos), { pico: null, picoUnico: null, picoCorte: null });

H.ligarAoEscrever(drenar);

/* ---------- completa a Sala típica: 8 pessoas ---------- */

await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Bia"}'), ($2, '{"full_name":"Gil"}'), ($3, '{"full_name":"Noa"}')`,
  [extras.J3, extras.J4, extras.J5]);
const [{ codigo }] = await su("select codigo from public.salas where id = $1", [S]);
const novos = [];
await acao("Entrada de um jogador (personagem, retrato da Sala e vista)", async (i) => {
  const [conta, id, nome] = [[extras.J3, "pj-bia", "Bia"], [extras.J4, "pj-gil", "Gil"], [extras.J5, "pj-noa", "Noa"]][i];
  await rpc(conta, "select * from public.entrar_na_sala($1,'abcd','jogador')", [codigo]);
  await rpc(conta, "select public.trazer_personagem($1,$2,$3,$4,$5,$6)", [S, op(), id, J({ id: `f-${id}` }), nome, J({ rolagem: 10, mod: 1, total: 11 })]);
  await assentar();
  novos.push(await vista(conta, "jogador"));
}, 3);

/* Todos no térreo, do mesmo lado da parede: o pior caso de visão (todos veem quase todos). */
const POSICOES = { "pj-lia": [303, 311], "pj-rui": [303, 450], "pj-bia": [303, 590], "pj-gil": [303, 730], "pj-noa": [303, 860],
  lobo: [620, 311], "orc-oculto": [620, 450], "urso-escondido": [620, 590], "harpia-longe": [620, 730] };
await acao("Mestre coloca um token no mapa (os 9)", async (i) => {
  const [id, [x, y]] = Object.entries(POSICOES)[i];
  C.fazer({ tipo: "COLOCAR_TOKEN", id, cenaId: "c1", piso: "terreo", x, y });
}, Object.keys(POSICOES).length);

/* ---------- as ações de uma sessão ---------- */

/* A porta comum fica aberta: a área muda de verdade quando alguém anda perto dela. */
await rpc(U.M, "select public.abrir_porta($1,$2,null,'c1','terreo','porta-comum','aberta')", [S, op()]);
await assentar();

await acao("Mestre move uma criatura (vista por todos)", async (i) => { C.fazer({ tipo: "COLOCAR_TOKEN", id: "lobo", cenaId: "c1", piso: "terreo", x: 620 + 64 * (i % 4 + 1), y: 311 }); }, 6);
await acao("Mestre move um personagem (vista e área mudam)", async (i) => { C.fazer({ tipo: "COLOCAR_TOKEN", id: "pj-bia", cenaId: "c1", piso: "terreo", x: [900, 700, 900, 500, 960, 303][i], y: [950, 700, 1050, 900, 1000, 590][i] }); }, 6);
await acao("Jogador move o próprio token", async (i) => {
  const t = L.token("pj-lia");
  await L.v.mover(t, { x: 303 + 64 * (i % 3 + 1), y: 311 }, { caminho: [[t.x, t.y], [303 + 64 * (i % 3 + 1), 311]] });
}, 6);

const lerDoc = async () => (await su("select versao::int as versao, documento from public.sala_encontro where sala_id = $1", [S]))[0];
const lance = async (mudar, { sessoes = [], eventos: ev = [] } = {}) => {
  const e = await lerDoc();
  await rpc(U.M, "select public.gravar_encontro($1,$2)", [S, J({ opId: op(), esperado: { versao: e.versao }, documento: mudar(structuredClone(e.documento)), sessoes, eventos: ev })]);
};
const ids = (await lerDoc()).documento.combatentes.map((c) => c.id);
await acao("Começar o combate", () => lance((d) => ({ ...d, status: "ativo", ativoId: ids[0], rodada: 1 }), { eventos: [{ tipo: "comecar", dados: {} }] }));
await acao("Próximo Turno (lance com evento)", (i) => lance((d) => ({ ...d, ativoId: ids[(i + 1) % ids.length] }),
  { eventos: [{ tipo: "turno", dados: { combatente: ids[(i + 1) % ids.length], rodada: 1 } }] }), ids.length);

const versaoDaSessao = async (id) => Number((await su("select versao from public.sala_fichas where sala_id = $1 and combatente = $2 and parte = 'sessao'", [S, id]))[0]?.versao ?? 0);
await acao("Jogador muda a própria Vida (sessão e resumo)", async (i) => {
  await rpc(U.L, "select public.gravar_ficha($1,'pj-lia','sessao',$2,$3)", [S, J({ vidaAtual: 30 - i }), await versaoDaSessao("pj-lia")]);
  await rpc(U.L, "select public.publicar_resumo($1,'pj-lia',$2)", [S, J({ pv: 30 - i, pvMax: 40 })]);
}, 6);
/* O site grava no Registro uma operação por alvo (`acaoEmGrupo` e `registrarDaAcao`), depois do lance. */
const danoEm = (n) => async (i) => {
  const alvos = ids.slice(0, n);
  const sessoes = [];
  for (const id of alvos) sessoes.push({ combatente: id, versaoEsperada: await versaoDaSessao(id), sessao: { vidaAtual: 20 - i } });
  await lance((d) => ({ ...d }), { sessoes });
  for (const id of alvos) await rpc(U.M, "select public.publicar_resumo($1,$2,$3)", [S, id, J({ pv: 20 - i - n, pvMax: 40 })]);
  for (const id of alvos) await rpc(U.M, "select * from public.gravar_operacao($1,'operacao',$2)", [S, J({ id: op(), tipo: "dano", alvo: id, delta: [] })]);
};
await acao("Dano em área em 8 alvos (um lance, 8 sessões, 8 resumos e 8 linhas no Registro)", danoEm(8), 2);
await acao("Dano em um alvo só (lance, resumo e Registro)", danoEm(1), 6);
await acao("Rolagem de um jogador no Registro", () => rpc(U.L, "select * from public.gravar_operacao($1,'rolagem',$2)",
  [S, J({ id: op(), autor: { combatente: "pj-lia" }, combatente: "pj-lia", rolagem: { total: 17, natural: 12, mod: 5 } })]), 6);
await acao("Mensagem no Chat", () => rpc(U.L, "select * from public.gravar_operacao($1,'chat',$2)", [S, J({ id: op(), texto: "oi" })]), 3);
await acao("Mestre abre ou fecha uma porta", (i) => rpc(U.M, "select public.abrir_porta($1,$2,null,'c1','terreo','porta-comum',$3)", [S, op(), i % 2 ? "aberta" : "fechada"]), 4);
await acao("Ping de um jogador (Broadcast)", () => R.v.ping({ cenaId: "c1", piso: "terreo", x: 500, y: 500 }), 3);
await acao("Sala parada por 60 s (mandato do projetor renovado 15 vezes)", async () => { for (let i = 0; i < 60; i++) { await relogio.avancar(1000); await drenar(); } });

/* ---------- rajada: várias ações no mesmo segundo ---------- */
eventos = [];
C.fazer({ tipo: "COLOCAR_TOKEN", id: "lobo", cenaId: "c1", piso: "terreo", x: 620, y: 860 });
const t0 = L.token("pj-lia");
await L.v.mover(t0, { x: t0.x, y: t0.y + 64 }, { caminho: [[t0.x, t0.y], [t0.x, t0.y + 64]] });
await rpc(U.R, "select * from public.gravar_operacao($1,'rolagem',$2)", [S, J({ id: op(), autor: { combatente: "pj-rui" }, combatente: "pj-rui", rolagem: { total: 9, natural: 9, mod: 0 } })]);
await lance((d) => ({ ...d, ativoId: ids[0], rodada: 2 }), { eventos: [{ tipo: "rodada", dados: { rodada: 2 } }] });
await drenar(); await assentar(); await drenar();
fechar("Rajada: 2 movimentos, 1 rolagem e a virada de rodada juntos", eventos);

/* ---------- o relatório ---------- */
console.log("\n| Ação | Mensagens por vez | Pico em 1 s | Sem canal repetido: por vez | Sem canal repetido: pico | Todos os cortes: por vez | Todos os cortes: pico | Tabelas (soma das repetições) |\n|---|---|---|---|---|---|---|---|");
for (const r of resultados) console.log(`| ${r.nome} | ${Math.round(r.total * 10) / 10} | ${r.pico ?? "-"} | ${Math.round(r.unico * 10) / 10} | ${r.picoUnico ?? "-"} | ${Math.round(r.corte * 10) / 10} | ${r.picoCorte ?? "-"} | ${r.tabelas || "nenhuma"} |`);

/* A sessão de 3 horas. Premissas: 3 combates, 24 rodadas ao todo, 14 combatentes (aqui 9): 320 turnos. */
const m = (prefixo, campo = "total") => resultados.find((r) => r.nome.startsWith(prefixo))[campo];
const MIX = [["Entrada de um jogador", 8], ["Começar o combate", 3], ["Próximo Turno", 320], ["Mestre move uma criatura", 160],
  ["Mestre move um personagem", 40], ["Jogador move o próprio", 240], ["Jogador muda a própria Vida", 150], ["Dano em área", 30], ["Dano em um alvo só", 90],
  ["Rolagem de um jogador", 500], ["Mensagem no Chat", 60], ["Mestre abre ou fecha", 30], ["Ping de um jogador", 120]];
let total = 0;
console.log("\n| Ação na sessão de 3 horas | Vezes | Mensagens |\n|---|---|---|");
for (const [p, n] of MIX) { const s = Math.round(m(p) * n); total += s; console.log(`| ${p} | ${n} | ${s} |`); }
const PRESENCE = 8 * 3 * (1 + 8); // hipótese: cada um entra ou volta 3 vezes
console.log(`| Presence (hipótese) | 24 | ${PRESENCE} |`);
total += PRESENCE;
const acoes = MIX.reduce((n, [, v]) => n + v, 0);
console.log(`| Total | ${acoes} | ${total} |`);
const totalUnico = MIX.reduce((n, [p, v]) => n + Math.round(m(p, "unico") * v), 0) + PRESENCE;
console.log(`Com todos os cortes propostos: ${MIX.reduce((n, [p, v]) => n + Math.round(m(p, "corte") * v), 0) + PRESENCE} na sessão, maior pico ${Math.max(...resultados.map((r) => r.picoCorte ?? 0))}.`);
console.log(`Envios de arte mascarada nesta medição: ${H.envios.total}.`);
console.log(`Sem canal repetido no aparelho do Mestre: ${totalUnico} na sessão, maior pico ${Math.max(...resultados.map((r) => r.picoUnico ?? 0))}.`);
const META = { isolada: 30, juntas: 60, media: 12, sessao: 21000 };
const picoIsolado = Math.max(...resultados.filter((r) => !r.nome.startsWith("Rajada")).map((r) => r.pico ?? 0));
console.log(`\nMédia por ação: ${Math.round(total / acoes * 10) / 10} (meta: até ${META.media}). Sessão de 3 horas: ${total} (meta: até ${META.sessao}).`);
console.log(`Maior pico em 1 s numa ação isolada: ${picoIsolado} (meta: até ${META.isolada}). Com várias pessoas agindo juntas: ${m("Rajada", "pico")} (meta: até ${META.juntas}).`);
console.log(`Saída do Supabase estimada na sessão, sem as fichas: ${(MIX.reduce((n, [p, v]) => n + (m(p, "saida") ?? 0) * v, 0) / 1048576).toFixed(1)} MB pelas ações e ${(m("Sala parada", "saida") * 240 / 1048576).toFixed(1)} MB pela releitura a cada 45 s.`);
const tamanhos = [];
for (const { t } of await su("select table_name as t from information_schema.tables where table_schema in ('public', 'sala_interno') and (table_name like 'sala%' or table_schema = 'sala_interno')")) {
  const esquema = (await su("select table_schema as e from information_schema.tables where table_name = $1 and table_schema in ('public', 'sala_interno')", [t]))[0].e;
  const [r] = await su(`select count(*)::int as n, coalesce(sum(pg_column_size(x.*)), 0)::int as b from ${esquema}.${t} x`);
  if (r.n) tamanhos.push([t, r.n, r.b]);
}
console.log(`Banco desta Sala ao fim (linhas, sem índices): ${tamanhos.sort((a, b) => b[2] - a[2]).map(([t, n, b]) => `${t} ${n}/${b}`).join(", ")}. Total ${tamanhos.reduce((a, x) => a + x[2], 0)} bytes.`);
console.log(`Falhas de RPC: ${falhas.length ? [...new Set(falhas)].join(" | ") : "nenhuma"}. Erros da base: ${H.bad.length ? H.bad.slice(0, 5).join(" | ") : "nenhum"}.`);
if (CORTE1) {
  H.ligarAoEscrever(null);
  for (const [rotulo, status] of [["lance comum", "ativo"], ["finalizar", "finalizado"], ["lance já finalizado", "finalizado"], ["reabrir", "ativo"]]) {
    await db.query("delete from medicao.log");
    await lance((d) => ({ ...d, status }));
    const n = (await db.query("select count(*)::int as n from medicao.log where tab = 'sala_encontro'")).rows[0].n;
    const [r] = await su("select finalizado_em is not null as fim, finalizado_por as por, encerrar_pendente as pend from public.sala_encontro where sala_id = $1", [S]);
    console.log(`Corte 1, ${rotulo}: linhas publicadas ${n}, ${J(r)}`);
  }
  console.log(`Corte 1, falhas de RPC: ${falhas.length}.`);
}
process.exit(0);

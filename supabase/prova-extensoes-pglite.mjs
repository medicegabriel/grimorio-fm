/* PROVA DAS EXTENSÕES NA SALA (VTT dos Encontros, tarefa T-47, entrega E-22, 2026-12-22).
   Plano v1.2, seções 3.10, 4.3 e 4.9, contratos C-12 a C-14. Molde: supabase/prova-mapa-pglite.mjs (T-32).

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o caminho do `dist`:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-extensoes-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   O QUE ELA PROVA, num Postgres de verdade com o supabase/salas.sql, dois Mestres, uma jogadora e uma conta de fora:
     1. ativar pela loja de verdade (sala-extensoes.js), e o que `select *` devolve a cada conta nas duas tabelas;
     2. o que o banco recusa, e que o maior pacote que o aparelho aceita cabe no teto do banco;
     3. a virada de verdade (redutor, sala-lance.js e o intérprete de macros): o `fimDoTurno` desconta PV UMA vez, com a origem que
        o banco conhece, inclusive com os dois Mestres despachando o MESMO lance;
     4. desativar: a jogadora perde a linha, ninguém mais executa, e ativar de novo volta com as marcas;
     5. a macro do Mestre que age na personagem da jogadora: ela recebe o dano, e nem a sessão nem o Registro dela trazem o
        nome, os passos, os parâmetros ou o texto da macro. Outro Mestre ainda acha a macro nas linhas da Sala, e a retoma.

   O QUE ELA NÃO PROVA: duas conexões ao mesmo tempo (o PGlite enfileira), o tempo real, a tela, a aba Rede e o isolamento do código
   de terceiro. Isso está em docs/vtt-t47-roteiro.md. */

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
  console.error("Uso: node supabase/prova-extensoes-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const A = new URL("../src/systems/afty/", import.meta.url).href;
const E = A + "encontros/";
const N = new URL("../src/nuvem/", import.meta.url).href;
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
await import(E + "motores/index.js");
const M = await import(E + "modelo.js");
const { redutorDoEncontro, mundoDe } = await import(E + "redutor.js");
const { executarNoEncontro, lerExecucaoDaSala, gravadorDaSala } = await import(E + "vtt/macros-execucoes.js");
const X = await import(E + "vtt/extensoes.js");
const { executarMacroAssincrona } = await import(E + "vtt/macros.js");
const { sessaoEmBranco } = await import(A + "ficha/ficha-sessao.js");
const L = await import(N + "sala-lance.js");
const S = await import(N + "sala-extensoes.js");
const { publicarMacros, receberMacros } = await import(N + "sala-macros.js");
const { ErroDaSala } = await import(N + "sala-rede.js");
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);

let ok = 0;
const bad = [];
process.on("exit", (codigo) => { if (codigo !== 0 && bad.length) console.error(bad.join("\n")); });
const J = (v) => JSON.stringify(v);
const clone = (v) => JSON.parse(J(v));
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (J(ordenar(real)) === J(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${J(real)?.slice(0, 700)} != ${J(esp)?.slice(0, 700)}`);
};

/* ---------------------------------------------------------------- o Supabase de mentira (o mesmo de prova-mapa-pglite.mjs) */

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
const SQL = readFileSync(new URL("./salas.sql", import.meta.url), "utf8");
await db.exec(SQL);
await db.exec(SQL);
await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), L: uid("b1"), X: uid("f1") };
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'),
  ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Fora"}')`, [U.M, U.C, U.L, U.X]);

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
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const assinaturas = Object.fromEntries((await su(`select p.proname as nome, p.proargnames as nomes, p.proretset or p.prorettype = 'record'::regtype as tabela,
  array(select format_type(u.t, null) from unnest(p.proargtypes::oid[]) with ordinality as u(t, i) order by u.i) as tipos
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)).map((f) => [f.nome, f]));

/** O transporte de uma conta, na forma de `transporteDoMapa` (sala-vtt.js) e na de `transporteSupabase` (sala-lance.js). */
function redeDe(conta) {
  const recusar = (erro) => { throw Object.assign(new ErroDaSala(erro), { codigo: erro }); };
  const ler = async (tabela, colunas, filtros, ordem) => {
    const ks = Object.keys(filtros);
    const r = await como(conta, `select row_to_json(l) as j from (select ${colunas} from public.${tabela} where ${ks.map((k, i) => `${k} = $${i + 1}`).join(" and ")} order by ${ordem}) l`, Object.values(filtros));
    if (r.erro) recusar(r.erro);
    return r.rows.map((x) => x.j);
  };
  return {
    async rpc(nome, args) {
      const f = assinaturas[nome];
      const ks = Object.keys(args).filter((k) => args[k] !== undefined);
      const tipo = (k) => f.tipos[f.nomes.indexOf(k)];
      const chamada = `public.${nome}(${ks.map((k, i) => `${k} => $${i + 1}::${tipo(k)}`).join(", ")})`;
      const r = await como(conta, f.tabela ? `select row_to_json(l) as j from ${chamada} l` : `select to_json(${chamada}) as j`,
        ks.map((k) => (tipo(k) === "jsonb" && args[k] !== null ? J(args[k]) : args[k])));
      if (r.erro) recusar(r.erro);
      return f.tabela ? r.rows.map((x) => x.j) : r.rows[0]?.j ?? null;
    },
    ler: (tabela, colunas, { igual, ordem }) => ler(tabela, colunas, igual, ordem),
    umaLinha: async (tabela, colunas, coluna, valor) => (await ler(tabela, colunas, { [coluna]: valor }, coluna))[0] ?? null,
    ouvir: async () => () => {},
    ouvirEventos: async () => () => {},
  };
}

/* ---------------------------------------------------------------- a Sala: dois Mestres e a Lia */

const criatura = (id, nome) => {
  const f0 = createBlankAfty();
  const f = { ...f0, id, name: nome, rulesVersion: "afty", core: { ...f0.core, nd: 12, tipo: "combatente", patamar: "calamidade", origem: { id: "inato" } } };
  return M.criarCriatura(f, { chave: "fm_creatures_afty_v1", derived: deriveAfty(f), id });
};
let preparado = mundoDe(M.criarEncontro({ nome: "Mesa", grupo: "afty", id: "enc1", agora: () => 1 }), {}, {});
for (const [id, nome, visao, iniciativa] of [["ogro", "Ogro", "barra", 20], ["sombra", "Sombra Escondida", "oculta", 15], ["lobo", "Lobo", "nome", 10]]) {
  preparado = redutorDoEncontro(preparado, { tipo: "ADICIONAR", combatente: { ...criatura(id, nome), visao }, iniciativa });
}
const RM = L.criarRede(redeDe(U.M));
const { sala_id: SALA, codigo } = await RM.criarSala("afty", "abcd", "Mesa");

const semRelogio = { aCada: () => () => {} };
/** Um aparelho de Mestre: a lista da Sala de verdade, as ações na forma do `useEncontro` e as extensões. */
async function aparelho(conta) {
  const rede = redeDe(conta);
  const autor = { conta, papel: "mestre", combatente: null };
  const m = new Map();
  let retrato = { fichas: {}, eu: { conta }, fase: "pronta" };
  const cliente = {
    salaId: SALA, ler: () => retrato, ouvir: () => () => {},
    registrar: (especie, dados, { escondida = false } = {}) => rede.rpc("gravar_operacao", { p_sala: SALA, p_especie: especie, p_dados: dados, p_escondida: escondida }).then((r) => r[0]),
    async relerTudo() {
      const fichas = {};
      for (const l of await rede.ler("sala_fichas", "combatente, parte, dados, versao", { igual: { sala_id: SALA }, ordem: "combatente" })) (fichas[l.combatente] ??= {})[l.parte] = { dados: l.dados, versao: Number(l.versao) };
      retrato = { ...retrato, fichas };
    },
  };
  await cliente.relerTudo();
  const lista = L.criarListaDaSala({
    salaId: SALA, grupo: "afty", cliente, rede: L.criarRede(rede), locais: conta === U.M ? L.locaisDoEncontro(preparado.encontro) : {}, intervalo: 3_600_000,
    armazem: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }, ouvirRede: () => () => {}, esperar: async () => {},
  });
  await lista.pronto;
  const ap = { rede, lista, cliente, lances: [], pendentes: [] };
  ap.encontro = () => lista.ler().encontros[0];
  ap.mundo = (e = ap.encontro()) => {
    const de = (parte) => Object.fromEntries(e.combatentes.filter((c) => c.tipo === "personagem").map((c) => [c.fichaRef.id, retrato.fichas[c.id]?.[parte]?.dados]).filter(([, d]) => d));
    return mundoDe(e, clone(de("sessao")), de("ficha"));
  };
  const executar = (fn) => {
    let antes; let saida;
    lista.atualizar("enc1", (e) => { antes = ap.mundo(e); saida = fn(antes); return saida.mundo.encontro; });
    // A sessão da personagem ligada vai pelo passo capturado, como a `fonte` do useEncontro.
    for (const [id, nova] of Object.entries(saida.mundo.sessoes)) if (nova !== antes.sessoes[id]) lista.capturarPasso(id, () => nova);
    lista.depoisDoLance((lance) => {
      ap.pendentes.push((async () => {
        for (const o of [...(saida.operacao ? [saida.operacao] : []), ...(saida.operacoes ?? [])]) await cliente.registrar("operacao", o);
        await publicarMacros(cliente, antes, saida, () => `mx_${conta.slice(-2)}_${ap.pendentes.length}_${ap.lances.length}`);
        if (saida.idExecucao) return;
        ap.lances.push([lance, saida.mundo.encontro]);
        await ap.ext.aoLance(lance, saida.mundo.encontro);
      })());
    });
    return saida;
  };
  ap.virar = () => executar((w) => ({ mundo: redutorDoEncontro(w, { tipo: w.encontro.status === "ativo" ? "PROXIMO_TURNO" : "COMECAR", derivados: M.derivarEncontro(w).mapa }), ok: true }));
  ap.ext = S.criarExtensoesDaSala({
    salaId: SALA, papel: "mestre", transporte: rede, relogio: semRelogio, encontro: ap.encontro,
    acoes: () => ({ macro: ({ executor, ...args }) => executar((w) => executarNoEncontro(w, { ...args, autor: { ...autor, combatente: executor } }, { derivados: M.derivarEncontro(w).mapa, agora: Date.now, rng: Math.random })) }),
  });
  await ap.ext.pronto;
  ap.assentar = async () => { for (let i = 0; i < ap.pendentes.length || i === 0; i += 1) { await lista.esperar(); await ap.pendentes[i]; } await lista.esperar(); };
  /** O tempo real de mentira: o aparelho relê o documento, as fichas e as execuções que o outro publicou. */
  ap.sincronizar = async () => {
    const ops = await rede.ler("sala_operacoes", "*", { igual: { sala_id: SALA }, ordem: "seq" });
    lista.receberMacros(receberMacros(Object.fromEntries(ops.map((o) => [o.id, o])), ap.encontro()?.macros));
    await cliente.relerTudo();
    await lista.reler();
  };
  return ap;
}
const A1 = await aparelho(U.M);
await A1.lista.publicar(preparado.encontro);
await A1.assentar();
/* A Sala só recebe gente depois do Encontro publicado ("Sala em Preparo"). */
for (const c of [U.C, U.L]) await L.criarRede(redeDe(c)).entrarNaSala(codigo, "abcd", "jogador");
await redeDe(U.M).rpc("promover_mestre", { p_sala: SALA, p_conta: U.C, p_ligado: true });
const B1 = await aparelho(U.C);
const J1 = S.criarExtensoesDaSala({ salaId: SALA, papel: "jogador", transporte: redeDe(U.L), relogio: semRelogio });
await J1.pronto;
t("os dois Mestres com o mesmo Encontro", [A1, B1].map((x) => x.encontro().combatentes.map((c) => c.id)), Array(2).fill(["ogro", "sombra", "lobo"]));

/* ---------------------------------------------------------------- 1. ativar, e o que cada conta lê */

const forte = clone(X.EXTENSAO_DE_REFERENCIA);
forte.conteudo.mestre.macros[0].passos[1].rolar.formula = "5d6+90"; // passa da RD e da Vida temporária até no pior sorteio, e dois sorteios não batem
forte.conteudo.mestre.codigo = "/* SEGREDO_DO_CODIGO */";
forte.conteudo.publico.cenas[0].notas = [{ id: "n", x: 0, y: 0, titulo: "ARMADILHA_SECRETA", texto: "", publico: "mestre" }];
/* O Node não tem iframe: o código fica desligado aqui, e o isolamento é prova de navegador. */
globalThis.document = { createElement: () => ({ setAttribute() {}, style: {}, addEventListener() {}, remove() {} }), body: { append() {} } };
t("ativar pela loja, por um Mestre", (await A1.ext.ativar(forte)).ok, true);
t("marcar pelo outro", (await B1.ext.marcar(forte.id, "queimando", "ogro")).ok, true);
await A1.ext.marcar(forte.id, "queimando", "sombra");
const tudo = async (conta) => {
  const [a, b] = [await como(conta, "select * from public.sala_extensoes"), await como(conta, "select * from public.sala_extensoes_mestre")];
  return { quantas: [a.rows?.length ?? a.erro, b.rows?.length ?? b.erro], texto: J([a.rows, b.rows]) };
};
const daLia = await tudo(U.L);
t("a jogadora lê a linha ativa e nada da tabela dos Mestres", daLia.quantas, [1, 0]);
t("o que ela lê não traz macro, código, marcado, nota nem cena", ["queimando", "SEGREDO", "ARMADILHA", "ogro", "sombra", "Tocha", "fimDoTurno"].filter((x) => daLia.texto.includes(x)), []);
t("o público chega a ela", [daLia.texto.includes("Paralisado"), daLia.texto.includes("Luzes e Condições Visuais")], [true, true]);
t("quem está de fora não lê nada", (await tudo(U.X)).quantas, [0, 0]);
await B1.ext.reler();
t("o outro Mestre lê o pacote inteiro, com as marcas dos dois", [B1.ext.ler().extensoes[0].conteudo.mestre.codigo, B1.ext.ler().extensoes[0].marcados.queimando], [forte.conteudo.mestre.codigo, ["ogro", "sombra"]]);
await J1.reler();
t("a loja da jogadora só tem o público", [J1.ler().extensoes.length, J1.ler().extensoes[0].conteudo.mestre.macros], [1, []]);

/* ---------------------------------------------------------------- 2. o que o banco recusa */

const chamar = (conta, sql, p) => como(conta, sql, p).then((r) => r.erro ?? null);
const ativarCru = (conta, id, manifesto = {}, publico = {}, mestre = {}) => chamar(conta, "select public.ativar_extensao($1::uuid, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb)",
  [SALA, `op-${Math.random()}`, id, J(manifesto), J(publico), J(mestre)]);
t("a jogadora não ativa, não desativa e não escreve na tabela", [
  await ativarCru(U.L, "x"), await chamar(U.L, "select public.desativar_extensao($1::uuid, 'op-l', $2)", [SALA, forte.id]),
  /permission denied/.test(await chamar(U.L, "update public.sala_extensoes set ativa = false")), /permission denied/.test(await chamar(U.L, "insert into public.sala_extensoes_mestre select * from public.sala_extensoes_mestre")),
], ["Sem Permissão", "Sem Permissão", true, true]);
/* O maior pacote que o aparelho aceita, achado por tentativa, tem de caber no banco: o texto do jsonb é maior que o do JSON. */
const gordo = (n) => ({ id: "gorda", nome: "Gorda", versao: "1.0.0", permissoes: ["desenhar"], conteudo: { publico: { marcadores: Array.from({ length: n }, (_, i) => ({ id: `m${i}`, nome: `Marca "ç" ${i}`, icone: null })) } } });
let [cabe, naoCabe] = [1, 20000];
while (naoCabe - cabe > 1) { const meio = Math.floor((cabe + naoCabe) / 2); if (X.prepararExtensao(gordo(meio)).ok) cabe = meio; else naoCabe = meio; }
t("o maior pacote aceito no aparelho cabe no banco", [cabe > 1000, (await A1.ext.ativar(gordo(cabe))).ok], [true, true]);
const partes = X.paraASala(X.prepararExtensao(gordo(cabe)).extensao);
t("e bem acima dele o banco recusa", await ativarCru(U.M, "gorda2", partes.manifesto, { marcadores: [...partes.publico.marcadores, ...partes.publico.marcadores] }), "Operação Grande Demais");
t("desativar a gorda", (await A1.ext.desativar("gorda")).ok, true);

/* ---------------------------------------------------------------- 3. o fimDoTurno de verdade, com dois Mestres */

const vidaNoBanco = async (id) => Number((await su("select dados ->> 'hpAtual' as hp from public.sala_fichas where sala_id = $1 and combatente = $2 and parte = 'sessao'", [SALA, id]))[0]?.hp);
const danos = async (id) => (await su("select dados from public.sala_operacoes where sala_id = $1 and especie = 'operacao' and dados ->> 'alvo' = $2 and dados ->> 'tipo' = 'dano'", [SALA, id])).map((l) => l.dados);
const execucoes = async () => su("select execucao, evento_id, macro_id from sala_interno.execucoes where sala_id = $1 order by execucao", [SALA]);
A1.virar(); // Começar
await A1.assentar();
await B1.sincronizar();
t("o Começar não queima ninguém", [await danos("ogro"), (await execucoes()).length], [[], 0]);
const cheia = await vidaNoBanco("ogro");
A1.virar(); // o turno do Ogro acaba
await A1.assentar();
const [dano] = await danos("ogro");
const caiu = dano?.delta.find((d) => d.caminho.join() === "hpAtual");
t("o fim do turno do Ogro: um dano só, e a Vida do banco é a dele", [(await danos("ogro")).length, caiu?.antes, caiu?.depois === await vidaNoBanco("ogro"), caiu?.depois < cheia], [1, cheia, true, true]);
const [execucao] = await execucoes();
t("a execução aponta o evento que o banco gravou", [execucao.macro_id, (await su("select tipo from sala_interno.eventos where sala_id = $1 and evento_id = $2", [SALA, execucao.evento_id]))[0]?.tipo], [`${forte.id}.queimando`, "turno"]);
const cruas = (await como(U.L, "select * from public.sala_operacoes")).rows;
t("das operações cruas a jogadora só lê o Começar, nada da macro", [cruas.map((l) => l.dados.evento), ["queimando", "passos", "registroMacro", "ogro"].filter((x) => J(cruas).includes(x))], [["comecar"], []]);

/* O pior caso: o outro Mestre despacha o MESMO lance, antes e depois de saber do que o primeiro fez. */
const depoisDeUm = await vidaNoBanco("ogro");
const [lanceDoFim, mesaDoFim] = A1.lances.at(-1);
await B1.ext.aoLance(lanceDoFim, mesaDoFim);
await B1.assentar();
t("os dois Mestres no mesmo evento: a Vida desce uma vez", [await vidaNoBanco("ogro"), (await danos("ogro")).length, (await execucoes()).length], [depoisDeUm, 1, 1]);
await B1.sincronizar();
await A1.sincronizar();
t("e os dois aparelhos mostram a mesma Vida", [A1, B1].map((x) => x.encontro().combatentes.find((c) => c.id === "ogro").sessao.hpAtual), [depoisDeUm, depoisDeUm]);

/* O outro Mestre conduz: a Oculta queima, e a jogadora não fica sabendo. */
const sombra = await vidaNoBanco("sombra");
B1.virar();
await B1.assentar();
t("a virada do outro Mestre também executa, no aparelho dele", [await vidaNoBanco("sombra") < sombra, (await danos("sombra")).length], [true, 1]);
const publicas = await como(U.L, "select * from public.sala_operacoes_publicas");
t("nada da Oculta nem da macro chega ao Registro público", [publicas.erro ?? null, ["sombra", "Sombra Escondida", "SEGREDO", "passos"].filter((x) => J(publicas.rows).includes(x))], [null, []]);
const daOculta = await Promise.all(["sala_operacoes", "sala_fichas", "sala_resumos", "sala_encontro", "sala_cenas", "sala_tokens"]
  .map(async (tabela) => [tabela, J((await como(U.L, `select * from public.${tabela}`)).rows).includes("sombra")]));
t("nem nas tabelas cruas, depois do dano na Oculta", daOculta.filter(([, achou]) => achou), []);
t("passo de macro com evento inventado é recusado pelo banco", await chamar(U.M, "select * from public.gravar_operacao($1::uuid, 'rolagem', $2::jsonb, true)",
  [SALA, J({ id: `inventado:turno:0#${forte.id}.queimando@1:1`, rolagem: { tipo: "info", total: 0 } })]), "Operação Inválida");

/* ---------------------------------------------------------------- 4. desativar e ativar de novo */

await A1.sincronizar();
t("desativar, pelo outro Mestre", (await B1.ext.desativar(forte.id)).ok, true);
t("a jogadora não lê mais a linha", (await tudo(U.L)).quantas, [0, 0]);
await J1.reler();
t("a loja dela fica vazia", J1.ler().extensoes, []);
const totalAntes = (await execucoes()).length;
A1.virar(); // o Lobo
await A1.assentar();
A1.virar(); // o Ogro de novo, marcado
await A1.assentar();
t("sem aviso nenhum, o aparelho do primeiro Mestre não executa mais", [(await execucoes()).length, await vidaNoBanco("ogro")], [totalAntes, depoisDeUm]);
t("ativar de novo volta com as marcas", [(await A1.ext.ativar(forte)).ok, A1.ext.ler().extensoes.find((x) => x.id === forte.id).marcados.queimando], [true, ["ogro", "sombra"]]);
t("e a jogadora volta a ler o público", (await tudo(U.L)).quantas, [1, 0]);

/* ---------------------------------------------------------------- 5. a macro do Mestre na personagem da jogadora */

const PJ = "pj:lia";
const daJogadora = redeDe(U.L);
const fichaDaLia = { ...createBlankAfty(), id: PJ, name: "Lia", rulesVersion: "player" };
await L.criarRede(daJogadora).trazerPersonagem(SALA, L.argumentosDeTrazer({ op: "t-lia", combatente: PJ, nome: "Lia", digitado: "18", rolagem: {} }));
await daJogadora.rpc("gravar_ficha", { p_sala: SALA, p_combatente: PJ, p_parte: "ficha", p_dados: fichaDaLia, p_versao: 0 });
await daJogadora.rpc("gravar_ficha", { p_sala: SALA, p_combatente: PJ, p_parte: "sessao", p_dados: { ...sessaoEmBranco(deriveAfty(fichaDaLia)) }, p_versao: 0 });
await A1.ext.desativar(forte.id);
const SEGREDOS = ["MACRO_SECRETA", "TEXTO_SECRETO", "definicao", "parametros", "\"operar\"", "\"passos\":[{\"operar"];
const macroSecreta = { id: "m1", nome: "MACRO_SECRETA", versao: 1, gatilho: "fimDoTurno", passos: [
  { operar: { tipo: "dano", valor: "90", tipoDano: "queimante", porAlvo: false } }, { registrar: { texto: "TEXTO_SECRETO" } }] };
t("ativar o pacote que dá dano na jogadora", (await A1.ext.ativar({ id: "segredo", nome: "Pacote", versao: "1.0.0", permissoes: ["criarMacros", "ouvirEventos"], conteudo: { publico: {}, mestre: { macros: [macroSecreta] } } })).ok, true);
await A1.sincronizar();
for (let i = 0; i < 6 && A1.encontro().ativoId !== PJ; i += 1) { A1.virar(); await A1.assentar(); await A1.sincronizar(); }
t("chegou a vez da Lia", A1.encontro().ativoId, PJ);
A1.virar();
await A1.assentar();
const [danoNela] = await danos(PJ);
t("o turno dela acaba e o dano entra uma vez, na sessão do banco", [(await danos(PJ)).length, danoNela?.delta.some((d) => ["hpAtual", "vital"].includes(d.caminho[0]))], [1, true]);
const comoLia = async (tabela) => (await como(U.L, `select * from public.${tabela}`)).rows;
const lidoPorEla = { fichas: await comoLia("sala_fichas"), operacoes: await comoLia("sala_operacoes"), publicas: await comoLia("sala_operacoes_publicas"), resumos: await comoLia("sala_resumos") };
t("ela lê a própria sessão, com o histórico do dano, e a operação", [
  J(lidoPorEla.fichas.find((f) => f.combatente === PJ && f.parte === "sessao")?.dados.historico ?? null).includes(danoNela.id), lidoPorEla.operacoes.some((o) => o.operacao_id === danoNela.id)], [true, true]);
t("e nada do que é do Mestre", Object.entries(lidoPorEla).flatMap(([tabela, linhas]) => SEGREDOS.filter((x) => J(linhas).includes(x)).map((x) => `${tabela}: ${x}`)), []);

/* O caminho das telas: o outro Mestre recebe a execução inteira pelas linhas escondidas, e a desfaz no aparelho dele. */
await B1.sincronizar();
const { macrosDoEncontro, desfazerNoEncontro } = await import(E + "vtt/macros-execucoes.js");
const recebida = macrosDoEncontro(B1.encontro()).execucoes.find((e) => e.idExecucao.includes("#segredo.m1@"));
t("o outro Mestre recebe a execução com a macro e os passos", [recebida?.macro?.nome, recebida?.passos.length > 0, recebida?.estado], ["MACRO_SECRETA", true, "concluida"]);
const wB = B1.mundo();
const autorB = { conta: U.C, papel: "mestre", combatente: null };
const deNovo = executarNoEncontro(wB, { macro: recebida.macro, origem: recebida.idExecucao.split("#")[0], autor: { ...autorB, combatente: PJ } }, { derivados: M.derivarEncontro(wB).mapa, agora: Date.now, rng: Math.random });
t("a mesma execução no aparelho dele não dá outro dano", [deNovo.operacoes.length, J(deNovo.mundo.sessoes[PJ].vital) === J(wB.sessoes[PJ].vital)], [0, true]);
const desfeita = desfazerNoEncontro(wB, recebida.idExecucao, autorB, { derivados: M.derivarEncontro(wB).mapa, agora: Date.now, rng: Math.random });
t("e ele desfaz o dano que o primeiro deu", [desfeita.ok, desfeita.operacoes?.length, [wB, desfeita.mundo].map((w) => [w.sessoes[PJ].vital.saldo, w.sessoes[PJ].vital.estado])], [true, 1, [[90, "morrendo"], [0, "vivo"]]]);

/* A retomada: o primeiro Mestre cai depois do dano, e o outro acha a macro e os parâmetros nas linhas, sem ter o pacote. */
const ORIGEM = "clique_da_queda";
const comParametro = { id: "m2", nome: "MACRO_SECRETA", versao: 1, gatilho: "manual", passos: [{ operar: { tipo: "dano", valor: "forca_dela", tipoDano: "queimante", porAlvo: false } }, { registrar: { texto: "TEXTO_SECRETO" } }] };
const gravarCom = (rede) => gravadorDaSala((sala, especie, dados, escondida) => rede.rpc("gravar_operacao", { p_sala: sala, p_especie: especie, p_dados: dados, p_escondida: escondida }).then((r) => r[0]), SALA);
const rodarCru = (ap, conta, args, gravar) => { const w = ap.mundo(); return executarMacroAssincrona(w, { origem: ORIGEM, autor: { conta, papel: "mestre", combatente: PJ }, gravar, ...args }, { derivados: M.derivarEncontro(w).mapa, agora: Date.now, rng: Math.random }); };
await A1.sincronizar(); await B1.sincronizar();
let gravacoes = 0;
const gravarA = gravarCom(A1.rede);
const caiuA = await rodarCru(A1, U.M, { macro: comParametro, parametros: { forca_dela: 77 } }, async (...a) => { gravacoes += 1; if (gravacoes > 2) throw new Error("queda"); return gravarA(...a); });
t("o primeiro Mestre cai depois do dano", [caiuA.ok, caiuA.operacoes.length], [false, 1]);
const lerTabela = async (tabela, sala) => B1.rede.ler(tabela, "*", { igual: { sala_id: sala }, ordem: "seq" }).then((ls) => ls.filter((l) => l.operacao_id.startsWith(`${caiuA.idExecucao}:`)));
const relida = await lerExecucaoDaSala(async (tabela, sala, { filtro }) => { let doDesfaz = false; filtro({ like: () => null, eq: () => { doDesfaz = true; return { like: () => null }; } }); return doDesfaz ? [] : lerTabela(tabela, sala); }, SALA, caiuA.idExecucao);
t("o outro acha a macro e os parâmetros nas linhas escondidas", [relida.macro?.nome, relida.parametros, relida.passos.length], ["MACRO_SECRETA", { forca_dela: 77 }, 1]);
const retomada = await rodarCru(B1, U.C, { macro: relida.macro, execucao: relida, parametros: {} }, gravarCom(B1.rede));
t("e termina a execução com o dano do primeiro, sem gravar outro", [retomada.ok, retomada.parametros, (await danos(PJ)).filter((d) => d.id.startsWith(ORIGEM)).length], [true, { forca_dela: 77 }, 1]);
/* O Registrar de quem grava passo a passo sai no Registro da mesa, de propósito (T-46): aqui só a operação importa. */
const opsDela = (await comoLia("sala_operacoes")).filter((o) => o.especie === "operacao");
t("a operação da queda também não leva nada do Mestre", SEGREDOS.concat("forca_dela").filter((x) => J(opsDela).includes(x)), []);

for (const x of [A1, B1]) { x.ext.desligar(); x.lista.desligar(); }
J1.desligar();
if (bad.length) { console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`); process.exit(1); }
console.log(`TODAS AS ${ok} PROVAS PASSARAM`);
process.exit(0);

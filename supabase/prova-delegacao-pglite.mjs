/* Prova LOCAL da delegação e da retomada na Sala (VTT, T-34, E-26, 2026-12-21): a loja de verdade (src/nuvem/sala-delegacao.js) sobre
   o supabase/salas.sql de verdade, num Postgres local (PGlite), com o Mestre, o dono, o delegado, um colega e um espectador.

     npm install --prefix <pasta fora do repositório> @electric-sql/pglite@0.5.15
     node supabase/prova-delegacao-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   O que prova:
     1. o dono delega e retoma pela loja, e cada conta lê só as delegações dela;
     2. a retomada numa transação só: dentro dela já caíram o pedido de operação, o de movimento, a vista, a área e os blocos do
        ex-delegado, e desfazer a transação devolve tudo;
     3. o projetor nunca roda aqui: tudo isso vale com ele desligado;
     4. a fila do ex-delegado (sessão, operação, pedido, rolagem, resumo e movimento) recebe Controle Retomado, no personagem e na
        criatura Oculta, e o que já tinha gravado antes volta repetido;
     5. a resposta perdida: o mesmo opId não delega duas vezes nem vira Já Delegado;
     6. a recarga: uma loja nova lê a mesma delegação;
     7. Mestre e co-Mestre revogam e intervêm, o delegado devolve, a virada expira, e a tela de cada um acompanha;
     8. a vez da concessão não chega a ninguém (podia ser de uma Oculta), e o pedido ligado só pelo aplicador cai na retomada.
   O que só o projeto real mostra (o tempo real, a aba Rede, o toque no celular) está no roteiro.

   ROTEIRO COM TRÊS CONTAS (o autor roda, numa Sala de teste, em /Afty ou /Jogador)

   Só dá para rodar DEPOIS da ligação da T-32 (o mapa do jogador e o `contexto.delegacao`). O passo marcado com [FICHA] espera também a
   ficha do delegado (docs/a-fazer.md, T-34): sem ela, pule o que ele pede e siga.

   ANTES
    0. Precisam estar no ar o supabase/salas.sql atual e um build com esta entrega e com a T-32. No SQL Editor, anote os três valores e ligue:
         select modelo_maximo_salas_novas, vtt_mapa, versao_minima_cliente from sala_interno.tetos;
         update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true;
       Três navegadores (ou perfis), cada um com uma conta: M (Mestre), L (dona do personagem) e R (o delegado). R num celular, se der.
       Nos três, no Console: localStorage.setItem("dev_vtt", "1") e recarregue.
    1. M abre uma Sala com uma cena e duas criaturas: Lobo (visão Só Nome) e Orc (Oculta). L entra e traz o personagem dela. R entra e
       traz o dele. M põe os quatro tokens no mapa e aperta Começar. Anote o id da Sala e os ids dos combatentes (CODIGO é o do convite):
         select id from public.salas where codigo = 'CODIGO';
         select combatente, nome, dono from public.sala_resumos where sala_id = 'SALA';
         select conta, nome, papel from public.sala_membros where sala_id = 'SALA';
    2. Em R e em L, F12, aba Rede, marque Preservar Registro e recarregue. O banco responde por dois caminhos, e os dois se conferem: as
       chamadas (filtro Fetch/XHR, aba Resposta) e o tempo real (filtro WS, clique na conexão, aba Mensagens). O Ctrl+F da aba Rede não
       procura dentro das mensagens do WS: use o campo de filtro da própria aba Mensagens.

   DELEGAR
    3. Em L, toque longo (ou botão direito) no próprio token, Delegar Meu Personagem. Confira: Permissão em Mover e Agir, Duração em Fim
       do Encontro, e na lista só jogadores (nem M, nem espectador). Escolha R e aperte Delegar.
       L: o token ganha Delegado com o nome de R, e o menu agora mostra Retomar Controle.
       R: em até 2 s, o menu do token de L mostra Devolver Controle.
       M: a marca aparece, e o menu mostra Intervir e Revogar Delegação.
       Os três: o Registro diz "L delegou o personagem a R". Um quarto aparelho como espectador NÃO vê essa linha nem a marca.
    4. R move o token de L (na vez dele, se o modo for Só na Vez). Os três veem.
    5. Recarregue R, e depois abra a Sala de R noutro aparelho: a delegação continua.

   RETOMAR COM PEDIDO PENDENTE
    6. M põe o Movimento em Com Aprovação. R arrasta o token de L: M vê o pedido e NÃO responde. Para o pedido de operação, no SQL Editor
       (CONTA_R, PERSONAGEM_L e LOBO são do passo 1):
         begin;
         set local role authenticated;
         select set_config('request.jwt.claims', json_build_object('sub', 'CONTA_R', 'role', 'authenticated')::text, true);
         select public.gravar_operacao('SALA', 'pedido',
           '{"id":"teste-t34","tipo":"dano","alvo":"LOBO","autor":{"combatente":"PERSONAGEM_L"},"delta":[]}'::jsonb);
         commit;
    7. Feche a aba de M (sem projetor). Em L, Retomar Controle.
       L: a marca some e volta Delegar Meu Personagem.
       R, na mesma hora e SEM recarregar: o menu perde Devolver Controle. O que R só via pelo token de L some.
       R, aba Rede: na resposta seguinte de sala_vista_tokens o token de L não tem posição (se o personagem de R não o vê),
       sala_vista_area vem vazia, e sala_fichas não traz mais a ficha de L. Nas mensagens do WS de depois da retomada, também nada disso.
       SQL, os dois pedidos: recusado, e o de movimento com o motivo Controle Retomado.
         select estado_pedido from public.sala_operacoes where sala_id = 'SALA' and operacao_id = 'teste-t34';
         select estado, motivo from public.sala_pedidos_movimento where sala_id = 'SALA';
    8. Abra M de novo: os pedidos não esperam mais resposta, e em segundos a vista de R volta só com o que o personagem dele vê.

   A FILA DO DELEGADO
    9. L delega a R outra vez. Em R, aba Rede, escolha Offline. R arrasta o token de L. [FICHA] R também mexe na Vida do personagem de L.
   10. Em L, Retomar Controle. Em R, volte a rede (Sem Limitação). R vê Controle Retomado e o token volta ao lugar. [FICHA] A Vida em L não
       mudou. Na aba Rede de R, a chamada recusada (mover_token) aparece UMA vez, sem repetição.
   11. O contrário, com R delegado de novo: L em Offline aperta Retomar Controle e volta a rede em menos de 20 s. A retomada vai sozinha, e R
       perde o controle. Se demorar mais de 30 s, L vê Sem Conexão com a Sala e precisa apertar de novo.

   O MESTRE
   12. M delega o Orc (Oculta) a R, só Mover. R passa a ver o Orc. L não vê nada: nem na tela, nem nas respostas, nem nas mensagens do WS
       de L aparece "Orc".
   13. M aperta Intervir. R deixa de mover o Orc. Encerrar Intervenção: R volta. Revogar Delegação: o Orc some de R na hora.
   14. Na vez do personagem de L, L delega a R com Fim do Turno. M aperta Próximo Turno: a delegação expira, e o Registro diz.

   FIM
   15. Feche a Sala e volte os três valores do passo 0.

   No aceite, separe o que este arquivo provou do que só o roteiro mostra. */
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
  console.error("Uso: node supabase/prova-delegacao-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const { criarLojaDaDelegacao, transporteDaDelegacao } = await import("../src/nuvem/sala-delegacao.js");
const { ErroDaSala } = await import("../src/nuvem/sala-rede.js");
const { gravarComVersao } = await import("../src/nuvem/sala-cliente.js");
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);

let ok = 0;
const bad = [];
process.on("exit", (codigo) => { if (codigo !== 0) console.error(bad.join("\n")); });
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const J = (v) => JSON.stringify(v);
const t = (nome, real, esp) => {
  if (J(ordenar(real)) === J(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${J(real)?.slice(0, 500)} != ${J(esp)?.slice(0, 500)}`);
};
console.warn = () => {};
console.info = () => {};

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
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), L: uid("b1"), R: uid("b2"), A: uid("b3"), E: uid("e1") };
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'),
  ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Rui"}'), ($5, '{"full_name":"Ana"}'), ($6, '{"full_name":"Eva"}')`, Object.values(U));
await db.exec(readFileSync(new URL("./salas.sql", import.meta.url), "utf8"));
await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");

const vestir = async (tx, conta) => {
  await tx.exec("set local role authenticated");
  await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: conta, role: "authenticated", is_anonymous: false })]);
};
async function como(conta, sql, params = []) {
  try {
    return { rows: await db.transaction(async (tx) => { await vestir(tx, conta); return (await tx.query(sql, params)).rows; }) };
  } catch (e) {
    return { erro: e.message, code: e.code ?? null };
  }
}
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const lancar = (r) => { if (r.erro) throw new ErroDaSala(r.erro, { original: r }); return r.rows; };
/* Uma RPC pelos NOMES dos argumentos, como o PostgREST. Objeto vai como JSON. */
const rpcDe = (conta) => async (nome, args) => {
  const chaves = Object.keys(args).filter((k) => args[k] !== undefined);
  const linhasDaRpc = lancar(await como(conta, `select * from public.${nome}(${chaves.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`,
    chaves.map((k) => (args[k] && typeof args[k] === "object" ? J(args[k]) : args[k]))));
  const l = linhasDaRpc[0];
  return l && "r" in l ? l.r : l;
};

/* ---------------------------------------------------------------- a Sala */

const [sala] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa',2)");
const S = sala.sala_id;
let nOp = 0;
const op = () => `op${++nOp}`;
const mestre = rpcDe(U.M);
const criatura = (id, nome, visao) => ({ id, tipo: "criatura", motor: "afty", nome, visao, iniciativa: { total: 10, mod: 0 }, flags: { lado: "inimigo" } });
await mestre("gravar_encontro", { p_sala: S, p_lance: { opId: op(), esperado: { versao: 0 }, documento: {
  versao: 2, status: "planejando", rodada: 1, ativoId: null, regras: { modo: "livre", excecoes: {} }, combatentes: [criatura("orc", "Orc", "oculta"), criatura("lobo", "Lobo", "nome")],
} } });
for (const [conta, papel] of [[U.C, "jogador"], [U.L, "jogador"], [U.R, "jogador"], [U.A, "jogador"], [U.E, "espectador"]]) {
  await linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, papel]);
}
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
for (const [conta, id, nome] of [[U.L, "kaio", "Kaio"], [U.R, "rex", "Rex"]]) {
  await rpcDe(conta)("trazer_personagem", { p_sala: S, p_op: op(), p_combatente: id, p_ficha_ref: { id, chave: "sala" }, p_nome: nome, p_iniciativa: { total: 12, mod: 1, natural: 11 } });
}
await linhas(U.L, "select public.gravar_ficha($1,'kaio','ficha','{\"id\":\"kaio\"}'::jsonb,0)", [S]);
await linhas(U.L, "select public.gravar_ficha($1,'kaio','sessao','{\"hpAtual\":30}'::jsonb,0)", [S]);
await linhas(U.M, "select public.gravar_ficha($1,'orc','sessao','{\"hpAtual\":50}'::jsonb,0)", [S]);
const lance = async (mudar) => {
  const [a] = await su("select documento, versao from public.sala_encontro where sala_id = $1", [S]);
  return mestre("gravar_encontro", { p_sala: S, p_lance: { opId: op(), esperado: { versao: Number(a.versao) }, documento: mudar(structuredClone(a.documento)) } });
};
await mestre("gravar_cena", { p_sala: S, p_op: op(), p_cena_id: "c1", p_versao: 0, p_blocos: [], p_dados: { nome: "Taverna", largura: 2048, altura: 2048,
  grade: { celulaPx: 64, metrosPorCelula: 1 }, pisos: [{ id: "p1", nome: "Térreo", ordem: 0, paredes: [], portas: [] }] } });
for (const [id, x] of [["kaio", 300], ["rex", 1700], ["lobo", 600], ["orc", 900]]) {
  await linhas(U.M, "select public.colocar_token($1,$2,$3,'c1','p1',$4,300,0,false)", [S, op(), id, x]);
}
const token = async (id) => (await su("select x, versao from public.sala_tokens where sala_id = $1 and combatente = $2", [S, id]))[0];
const mover = async (conta, id, x, opId = op()) => rpcDe(conta)("mover_token", { p_sala: S, p_op: opId, p_combatente: id, p_versao: Number((await token(id)).versao), p_x: x, p_y: 300 });

/* ---------------------------------------------------------------- o aparelho de cada conta: o retrato pela RLS e a loja de verdade */

async function retratoDe(conta) {
  const [membros, estado, resumos, fichas, operacoes] = await Promise.all([
    linhas(conta, "select conta, papel, nome, removido_em, epoca_vista from public.sala_membros where sala_id = $1", [S]),
    linhas(conta, "select versao, status, rodada from public.sala_estado where sala_id = $1", [S]),
    linhas(conta, "select combatente, tipo, nome, dono from public.sala_resumos where sala_id = $1", [S]),
    linhas(conta, "select combatente, parte, dados, versao, atualizado_por from public.sala_fichas where sala_id = $1", [S]),
    linhas(conta, "select seq, especie, operacao_id, dados from public.sala_operacoes where sala_id = $1", [S]),
  ]);
  const eu = membros.find((m) => m.conta === conta);
  const porCombatente = {};
  for (const f of fichas) (porCombatente[f.combatente] ??= {})[f.parte] = f;
  return { eu: { conta, papel: eu?.papel ?? null, removido: !eu || !!eu.removido_em }, fase: "pronta", estado: estado[0] ?? null, fichas: porCombatente, operacoes: Object.fromEntries(operacoes.map((o) => [o.seq, o])),
    membros: Object.fromEntries(membros.map((m) => [m.conta, m])), resumos: Object.fromEntries(resumos.map((r) => [r.combatente, r])) };
}
/* O `from(...)` do cliente Supabase, só com o que o transporte usa, sobre a RLS. */
const nuvemDe = (conta) => async () => ({
  from: (tabela) => {
    const q = { ordens: [] };
    const cadeia = {
      select(c) { q.colunas = c; return cadeia; },
      eq(c, v) { q.onde = [c, v]; return cadeia; },
      order(c) { q.ordens.push(c); return cadeia; },
      async range(de, ate) {
        const r = await como(conta, `select ${q.colunas} from public.${tabela} where ${q.onde[0]} = $1 order by ${q.ordens.join(", ")} limit ${ate - de + 1} offset ${de}`, [q.onde[1]]);
        return r.erro ? { error: { message: r.erro } } : { data: JSON.parse(J(r.rows)), error: null };
      },
    };
    return cadeia;
  },
});
async function aparelho(conta) {
  let r = await retratoDe(conta);
  const ouvintes = new Set();
  const rpc = rpcDe(conta);
  const a = { perder: 0, comandos: [] };
  a.cliente = {
    salaId: S, ler: () => r, ouvir: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    gravarParte: (combatente, parte, transformar) => gravarComVersao({
      lerAtual: () => r.fichas[combatente]?.[parte] ?? null, guardar() {}, esquecer() {}, conta, esperar: async () => {},
      gravar: async (dados, versao) => Number(await rpc("gravar_ficha", { p_sala: S, p_combatente: combatente, p_parte: parte, p_dados: dados, p_versao: versao })),
      lerLinha: async () => (await linhas(conta, "select dados, versao, atualizado_por from public.sala_fichas where sala_id = $1 and combatente = $2 and parte = $3", [S, combatente, parte]))[0] ?? null,
    }, transformar),
    registrar: (especie, dados) => rpc("gravar_operacao", { p_sala: S, p_especie: especie, p_dados: dados }),
    responderPedido: (pedido, aceitar, operacao = null) => rpc("responder_pedido", { p_sala: S, p_pedido: pedido, p_aceitar: aceitar, p_operacao: operacao }),
    publicarResumo: (combatente, resumo) => rpc("publicar_resumo", { p_sala: S, p_combatente: combatente, p_resumo: resumo }),
  };
  a.loja = criarLojaDaDelegacao({
    cliente: a.cliente, esperar: async () => {},
    transporte: transporteDaDelegacao({ cliente: nuvemDe(conta), async rpc(nome, args) {
      a.comandos.push(args.p_op);
      const saida = await rpc(nome, args);
      if (a.perder > 0) { a.perder -= 1; throw new ErroDaSala("Sem Conexão", { rede: true }); } // gravou, e a resposta se perdeu
      return saida;
    } }),
  });
  /** O aviso da Sala (a versão subiu) chegando a este aparelho. */
  a.receber = async () => { r = await retratoDe(conta); for (const f of [...ouvintes]) f(); await a.loja.reler(); };
  await a.loja.reler();
  a.menu = () => a.loja.ler().menu;
  return a;
}
const erroDe = (p) => p.then(() => null, (e) => e.codigo ?? String(e));
const versaoDaSala = async () => Number((await su("select versao from public.sala_estado where sala_id = $1", [S]))[0].versao);
/* O que esta conta lê da vista, da área, dos blocos e da ficha de um combatente. */
const acesso = async (conta, id) => {
  const n = async (sql, p = [S]) => (await linhas(conta, sql, p)).length;
  return {
    token: await n("select 1 from public.sala_vista_tokens where sala_id = $1 and combatente = $2 and x is not null", [S, id]),
    area: await n("select 1 from public.sala_vista_area where sala_id = $1 and area is not null"),
    blocos: await n("select 1 from public.sala_acesso_blocos where sala_id = $1"),
    ficha: await n("select 1 from public.sala_fichas where sala_id = $1 and combatente = $2", [S, id]),
  };
};
/* A área e um bloco como o projetor os gravaria para a conta, na época dela. O projetor em si não roda nesta prova. */
const darVista = async (conta) => {
  const [{ epoca_vista: ep }] = await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]);
  await su(`insert into public.sala_vista_area (sala_id, conta, cena_id, piso, area, epoca) values ($1,$2,'c1','p1','{"poligono":[]}'::jsonb,$3)
    on conflict (sala_id, conta, cena_id, piso) do update set area = excluded.area, epoca = excluded.epoca`, [S, conta, ep]);
  await su(`insert into public.sala_acesso_blocos (sala_id, conta, cena_id, piso, bloco, epoca) values ($1,$2,'c1','p1',0,$3) on conflict do nothing`, [S, conta, ep]);
};

const L = await aparelho(U.L);
const R = await aparelho(U.R);
const M = await aparelho(U.M);
const C = await aparelho(U.C);
const A = await aparelho(U.A);
const E = await aparelho(U.E);
const todos = async () => { for (const a of [L, R, M, C, A, E]) await a.receber(); };

/* ---------------------------------------------------------------- 1. delegar */

t("1. o delegado ainda não move", await erroDe(mover(U.R, "kaio", 310)), "Sem Permissão");
const v0 = await versaoDaSala();
t("1. o dono delega pela loja", (await L.loja.delegar("kaio", { para: U.R })).ok, true);
t("1. a versão da Sala sobe, que é o que avisa os aparelhos", (await versaoDaSala()) > v0, true);
await todos();
t("1. a tela de cada um", [L.menu().motivoDeEncerrar("kaio"), R.menu().motivoDeEncerrar("kaio"), M.menu().motivoDeEncerrar("kaio"), C.menu().motivoDeEncerrar("kaio"), A.menu().motivoDeEncerrar("kaio")],
  ["retomada", "devolvida", "revogada", "revogada", null]);
t("1. a marca e o Registro chegam ao dono, ao delegado e aos Mestres, e a mais ninguém", [L, R, M, C, A, E].map((a) => [a.loja.ler().marcas.kaio?.nome ?? null, a.loja.ler().registro.length]),
  [["Rui", 1], ["Rui", 1], ["Rui", 1], ["Rui", 1], [null, 0], [null, 0]]);
t("1. a linha do Registro", R.loja.ler().registro[0].texto, "Lia delegou Kaio a Rui: Mover e Agir, Fim do Encontro.");
t("1. a permissão do delegado", [R.menu().escopoMeu("kaio"), A.menu().escopoMeu("kaio"), L.menu().escopoMeu("kaio")], ["moverEAgir", null, null]);
t("1. o delegado move e grava a sessão", [(await mover(U.R, "kaio", 320)).repetido, (await R.loja.escritas.gravarParte("kaio", "sessao", (s) => ({ ...s, hpAtual: 25 }))).mudou], [false, true]);
t("1. o dono também, sem retomar", (await mover(U.L, "kaio", 330)).repetido, false);
t("1. a segunda delegação não passa, e a tela diz", [(await M.loja.delegar("kaio", { para: U.A })).erro, M.loja.ler().aviso], ["Já Delegado", "Já Delegado"]);
t("1. o delegado não redelega", (await R.loja.delegar("kaio", { para: U.A })).erro, "Sem Permissão");

/* ---------------------------------------------------------------- 6. a recarga */

R.loja.desligar();
const R2 = await aparelho(U.R);
t("6. a delegação sobrevive à recarga", [R2.menu().escopoMeu("kaio"), R2.menu().ativa("kaio").de === U.L], ["moverEAgir", true]);

/* ---------------------------------------------------------------- 2. retomar, numa transação só */

await darVista(U.R);
await R2.loja.escritas.registrar("operacao", { id: "antes", tipo: "cura", alvo: "kaio", autor: { combatente: "kaio" }, delta: [] });
await R2.loja.escritas.registrar("pedido", { id: "ped1", tipo: "dano", alvo: "lobo", autor: { combatente: "kaio" }, delta: [] });
await R2.loja.escritas.registrar("pedido", { id: "ped2", tipo: "dano", alvo: "lobo", autor: { combatente: "rex" }, delta: [] });
await rpcDe(U.R)("pedir_movimento", { p_sala: S, p_op: "pm1", p_combatente: "kaio", p_versao: Number((await token("kaio")).versao), p_x: 400, p_y: 300 });
{
  // O SQL do passo 6 do roteiro, do jeito que o autor cola: o pedido nasce pendente em nome do delegado, e fica fora do resto da prova.
  const bloco = readFileSync(new URL(import.meta.url), "utf8").replaceAll("\r\n", "\n").match(/ {9}begin;[\s\S]*?gravar_operacao\([\s\S]*?::jsonb\);\n/)[0]
    .replace("CONTA_R", U.R).replace("SALA", S).replace("LOBO", "lobo").replace("PERSONAGEM_L", "kaio");
  await db.exec(bloco);
  await db.exec("reset role");
  t("roteiro: o SQL do pedido funciona", (await su("select estado_pedido from public.sala_operacoes where sala_id = $1 and operacao_id = 'teste-t34'", [S]))[0]?.estado_pedido, "pendente");
  await db.exec("rollback");
}
const estadoDeTudo = async (consulta = su) => ({
  pedidos: (await consulta("select operacao_id, estado_pedido from public.sala_operacoes where sala_id = $1 and especie = 'pedido' order by operacao_id", [S])).map((x) => x.estado_pedido),
  publica: (await consulta(`select p.estado_pedido from public.sala_operacoes_publicas p join public.sala_operacoes o on o.publica_id = p.id where o.sala_id = $1 and o.operacao_id = 'ped1'`, [S]))[0].estado_pedido,
  movimento: (await consulta("select estado, motivo from public.sala_pedidos_movimento where sala_id = $1 and pedido_id = 'pm1'", [S]))[0],
  ativa: (await consulta("select 1 from public.sala_delegacoes where sala_id = $1 and encerrada_em is null", [S])).length,
  posicao: (await consulta("select 1 from public.sala_vista_tokens where sala_id = $1 and conta = $2 and combatente = 'kaio' and x is not null", [S, U.R])).length,
  area: (await consulta("select 1 from public.sala_vista_area where sala_id = $1 and conta = $2", [S, U.R])).length,
  blocos: (await consulta("select 1 from public.sala_acesso_blocos where sala_id = $1 and conta = $2", [S, U.R])).length,
});
const DE_PE = { pedidos: ["pendente", "pendente"], publica: "pendente", movimento: { estado: "pendente", motivo: null }, ativa: 1, posicao: 1, area: 1, blocos: 1 };
const CAIU = { pedidos: ["recusado", "pendente"], publica: "recusado", movimento: { estado: "recusado", motivo: "Controle Retomado" }, ativa: 0, posicao: 0, area: 0, blocos: 0 };
t("2. antes: os dois pedidos do delegado esperam, e ele vê o token", await estadoDeTudo(), DE_PE);
t("2. e pela RLS ele lê a vista e a ficha", await acesso(U.R, "kaio"), { token: 1, area: 1, blocos: 1, ficha: 2 });
let dentro = null;
await db.transaction(async (tx) => {
  await vestir(tx, U.L);
  await tx.query("select public.encerrar_delegacao($1,'ensaio','kaio','retomada')", [S]);
  await tx.exec("reset role");
  dentro = await estadoDeTudo(async (sql, p) => (await tx.query(sql, p)).rows);
  await tx.rollback();
});
t("2. dentro da transação da retomada já caiu tudo, menos o pedido que ele fez pelo próprio personagem", dentro, CAIU);
t("2. e desfazer a transação devolve tudo: é uma só", await estadoDeTudo(), DE_PE);

t("2. o dono retoma pela loja", (await L.loja.encerrar("kaio")).ok, true);
t("2. o pedido de operação, o de movimento e a vista caíram", await estadoDeTudo(), CAIU);
t("3. sem projetor nenhum, o ex-delegado já não lê token, área, bloco nem ficha", [await acesso(U.R, "kaio"), (await su("select 1 from public.sala_projetor where sala_id = $1", [S])).length],
  [{ token: 0, area: 0, blocos: 0, ficha: 0 }, 0]);
t("3. e segue vendo o próprio token", (await acesso(U.R, "rex")).token, 1);
t("2. aceitar o pedido recusado não passa", [
  await erroDe(mestre("responder_movimento", { p_sala: S, p_op: op(), p_pedido: "pm1", p_aceitar: true })),
  await erroDe(mestre("responder_pedido", { p_sala: S, p_pedido: "ped1", p_aceitar: true, p_operacao: { id: "ped1", tipo: "dano", alvo: "lobo", delta: [] } })),
], ["Pedido Respondido", "Pedido Respondido"]);

/* ---------------------------------------------------------------- 4. a fila do ex-delegado */

/* R2 ainda não recebeu o aviso da Sala: é a fila de quem estava sem rede e voltou. */
t("4. o aparelho atrasado ainda acha que controla", R2.menu().escopoMeu("kaio"), "moverEAgir");
const xAntes = (await token("kaio")).x;
const sessaoAntes = await su("select dados, versao from public.sala_fichas where sala_id = $1 and combatente = 'kaio' and parte = 'sessao'", [S]);
/* Cada escrita entra na fila com a loja como estava: um aparelho novo por caso, com a leitura de antes da retomada. */
const atrasado = async (id, preparar) => {
  const a = await aparelho(U.R);
  await preparar();
  return { a, fila: {
    sessao: () => a.loja.escritas.gravarParte(id, "sessao", (s) => ({ ...s, hpAtual: 1 })),
    operacao: () => a.loja.escritas.registrar("operacao", { id: op(), tipo: "cura", alvo: id, autor: { combatente: id }, delta: [] }),
    pedido: () => a.loja.escritas.registrar("pedido", { id: op(), tipo: "dano", alvo: "lobo", autor: { combatente: id }, delta: [] }),
    rolagem: () => a.loja.escritas.registrar("rolagem", { id: op(), combatente: id, rolagem: { tipo: "teste", total: 10 } }),
    resumo: () => a.loja.escritas.publicarResumo(id, { pv: 1, pvMax: 40 }),
    movimento: () => a.loja.comControle(id, () => mover(U.R, id, 999)),
    pedirMovimento: () => a.loja.comControle(id, async () => rpcDe(U.R)("pedir_movimento", { p_sala: S, p_op: op(), p_combatente: id, p_versao: 1, p_x: 5, p_y: 5 })),
  } };
};
t("4. a operação que já tinha gravado volta repetida, sem erro", (await R2.loja.escritas.registrar("operacao", { id: "antes", tipo: "cura", alvo: "kaio", autor: { combatente: "kaio" }, delta: [] })).repetido, true);
for (const [id, delegar, encerrar] of [
  ["kaio", () => L.loja.delegar("kaio", { para: U.R }), () => L.loja.encerrar("kaio")],
  ["orc", () => M.loja.delegar("orc", { para: U.R }), () => M.loja.encerrar("orc")],
]) {
  for (const nome of ["sessao", "operacao", "pedido", "rolagem", "resumo", "movimento", "pedirMovimento"]) {
    t(`4. ${id}: delegado de novo`, (await delegar()).ok, true);
    const { a, fila } = await atrasado(id, async () => {});
    t(`4. ${id}: o aparelho sabe que controla`, a.menu().escopoMeu(id), "moverEAgir");
    await encerrar();
    t(`4. ${id}: ${nome} atrasado recebe Controle Retomado`, await erroDe(fila[nome]()), "Controle Retomado");
    t(`4. ${id}: e a tela dele já sabe`, a.menu().escopoMeu(id), null);
    a.loja.desligar();
  }
}
/* O pedido que a Ana fez ao personagem delegado: R responde como delegado, e depois da retomada não. E o pedido em que o delegado só aparece
   como aplicador. */
await L.loja.delegar("kaio", { para: U.R });
{
  const a = await aparelho(U.R);
  const pedir = (id) => A.cliente.registrar("pedido", { id, tipo: "dano", alvo: "kaio", delta: [] });
  await pedir("aoKaio1"); await pedir("aoKaio2"); await pedir("aoKaio3");
  const aceite = (id) => a.loja.escritas.responderPedido(id, true, { id, tipo: "dano", alvo: "kaio", delta: [] });
  t("4. o delegado responde o pedido feito ao personagem", await erroDe(aceite("aoKaio1")), null);
  const comAplicador = () => a.loja.escritas.registrar("pedido", { id: op(), tipo: "dano", alvo: "lobo", entrada: { aplicadorId: "kaio" }, delta: [] });
  t("4. e pede com o personagem só como aplicador", await erroDe(comAplicador()), null);
  await L.loja.encerrar("kaio");
  t("4. depois da retomada, aceitar recebe Controle Retomado", await erroDe(aceite("aoKaio2")), "Controle Retomado");
  a.loja.desligar();
  await L.loja.delegar("kaio", { para: U.R });
  const b = await aparelho(U.R);
  await L.loja.encerrar("kaio");
  t("4. recusar também", await erroDe(b.loja.escritas.responderPedido("aoKaio3", false)), "Controle Retomado");
  b.loja.desligar();
  await L.loja.delegar("kaio", { para: U.R });
  const c = await aparelho(U.R);
  await L.loja.encerrar("kaio");
  t("4. e o pedido com ele só como aplicador", await erroDe(c.loja.escritas.registrar("pedido", { id: op(), tipo: "dano", alvo: "lobo", entrada: { aplicadorId: "kaio" }, delta: [] })), "Controle Retomado");
  c.loja.desligar();
  t("4. os dois pedidos ao Kaio seguem esperando a dona", (await su("select estado_pedido from public.sala_operacoes where sala_id = $1 and operacao_id in ('aoKaio2', 'aoKaio3')", [S])).map((x) => x.estado_pedido), ["pendente", "pendente"]);
}
t("4. nada da fila gravou: a posição e a sessão são as de antes", [(await token("kaio")).x, await su("select dados, versao from public.sala_fichas where sala_id = $1 and combatente = 'kaio' and parte = 'sessao'", [S])],
  [xAntes, sessaoAntes]);
await L.loja.delegar("kaio", { para: U.R, escopo: "mover" });
await R2.receber();
t("4. só Mover, de pé: a sessão segue Sem Permissão", await erroDe(R2.loja.escritas.publicarResumo("kaio", { pv: 1, pvMax: 40 })), "Sem Permissão");
await L.loja.encerrar("kaio");

/* ---------------------------------------------------------------- 5. a resposta perdida */

L.perder = 2;
L.comandos.length = 0;
t("5. a concessão gravou e a resposta se perdeu duas vezes: volta como feita", [(await L.loja.delegar("kaio", { para: U.R })).ok, L.comandos.length, new Set(L.comandos).size, L.loja.ler().aviso], [true, 3, 1, null]);
t("5. uma delegação só", (await su("select 1 from public.sala_delegacoes where sala_id = $1 and combatente = 'kaio' and encerrada_em is null", [S])).length, 1);
await R2.receber();
R2.perder = 1;
t("5. e a devolução também", [(await R2.loja.encerrar("kaio")).ok, R2.menu().ativa("kaio")], [true, null]);
await L.receber();
t("5. o dono vê que foi devolvido", L.loja.ler().registro.at(-1).texto, "Rui devolveu o controle de Kaio.");

/* ---------------------------------------------------------------- 7. o Mestre, a Oculta e o prazo */

await M.loja.delegar("orc", { para: U.R, escopo: "mover", ate: "fimDaRodada" });
await todos(); await R2.receber();
t("7. a Oculta delegada chega ao delegado, e o colega nem sabe", [R2.cliente.ler().resumos.orc?.nome ?? null, L.cliente.ler().resumos.orc ?? null, L.loja.ler().delegacoes.some((d) => d.combatente === "orc")], ["Orc", null, false]);
t("7. Mover não abre a ficha", (await acesso(U.R, "orc")).ficha, 0);
t("7. o jogador não intervém", (await R2.loja.intervir("orc", true)).erro, "Sem Permissão");
await C.loja.intervir("orc", true);
t("7. o co-Mestre intervém: o delegado para, com Controle Retomado", await erroDe(R2.loja.comControle("orc", () => mover(U.R, "orc", 950))), "Controle Retomado");
await C.loja.intervir("orc", false);
await R2.receber();
t("7. encerrada a Intervenção, ele volta a mover", [(await R2.loja.comControle("orc", () => mover(U.R, "orc", 950))).repetido, R2.menu().escopoMeu("orc")], [false, "mover"]);
await L.loja.delegar("kaio", { para: U.R, ate: "revogar" });
await lance((d) => ({ ...d, status: "ativo", ativoId: "kaio" }));
await lance((d) => ({ ...d, rodada: 2 }));
await R2.receber(); await M.receber();
t("7. a rodada virou: a do Orc expirou, a Até Revogar segue", [M.loja.ler().registro.at(-1).tipo, R2.menu().ativa("orc"), R2.menu().escopoMeu("kaio"), R2.cliente.ler().resumos.orc ?? null], ["expirada", null, "moverEAgir", null]);
await C.receber();
t("7. o co-Mestre revoga", [(await C.loja.encerrar("kaio")).ok, C.loja.ler().registro.at(-1).texto], [true, "Delegação de Kaio a Rui revogada."]);
await L.receber();
await L.loja.delegar("kaio", { para: U.R });

/* ---------------------------------------------------------------- 8. os dois achados do fiscal (T-32, 2026-12-22) */

/* A vez da concessão: com a criatura Oculta na vez, nem o dono nem o delegado leem o id dela, em tabela nenhuma. */
await L.loja.encerrar("kaio");
await lance((d) => ({ ...d, status: "ativo", ativoId: "orc" }));
const colunasDaDelegacao = async (conta) => J((await linhas(conta, "select row_to_json(d)::text as d from public.sala_delegacoes d where sala_id = $1", [S])).map((x) => x.d));
await L.loja.delegar("kaio", { para: U.R, ate: "fimDoTurno" });
t("8. na vez da Oculta, o dono e o delegado não leem o id dela na delegação", [(await colunasDaDelegacao(U.L)).includes('"desde_vez":"'), (await colunasDaDelegacao(U.R)).includes('"desde_vez":"orc"')], [false, false]);
t("8. nem o Mestre: a vez mora na tabela interna, que ninguém lê", [(await colunasDaDelegacao(U.M)).includes('"desde_vez":"'), (await su("select vez from sala_interno.delegacoes_vez v join public.sala_delegacoes d on d.id = v.delegacao where d.sala_id = $1 and d.encerrada_em is null", [S])).map((x) => x.vez),
  /permission denied/.test((await como(U.L, "select vez from sala_interno.delegacoes_vez")).erro ?? "")], [false, ["orc"], true]);
await lance((d) => ({ ...d, nome: "Mesa" }));
t("8. o lance na mesma vez não expira o Fim do Turno", (await su("select 1 from public.sala_delegacoes where sala_id = $1 and combatente = 'kaio' and encerrada_em is null", [S])).length, 1);
const daKaio = async () => (await su("select motivo from public.sala_delegacoes where sala_id = $1 and combatente = 'kaio' order by criada_em desc limit 1", [S]))[0].motivo;
// A5 (2026-12-22): o Fim do Turno é o do combatente delegado, e não o da vez que corria na concessão.
await lance((d) => ({ ...d, ativoId: "lobo" }));
t("8. a vez de outro acaba: o Fim do Turno segue", await daKaio(), null);
await lance((d) => ({ ...d, rodada: (d.rodada ?? 1) + 1, ativoId: "orc" }));
t("8. a rodada vira na vez de outro: segue", await daKaio(), null);
await lance((d) => ({ ...d, ativoId: "kaio" }));
t("8. chega a vez do delegado: segue", await daKaio(), null);
await lance((d) => ({ ...d, nome: "Mesa 2" }));
t("8. o lance no meio da vez dele não expira", await daKaio(), null);
await lance((d) => ({ ...d, ativoId: "lobo" }));
t("8. a vez dele passou: expira", await daKaio(), "expirada");
const concederEm = async (ativoId) => { await lance((d) => ({ ...d, ativoId })); await L.receber(); await L.loja.delegar("kaio", { para: U.R, ate: "fimDoTurno" }); };
await concederEm("kaio");
t("8. concedida na vez dele: vale essa vez", await daKaio(), null);
await lance((d) => ({ ...d, rodada: d.rodada + 1 }));
t("8. sozinho na ordem, a virada da rodada é o fim da vez dele", await daKaio(), "expirada");
await concederEm("lobo");
await lance((d) => ({ ...d, status: "finalizado", ativoId: null }));
t("8. o Encontro acaba: expira", await daKaio(), "expirada");
await lance((d) => ({ ...d, status: "ativo", ativoId: "lobo" }));
// A linha que o SQL antigo deixou: reaplicar o arquivo leva a vez para dentro e apaga a de fora.
await L.receber();
await L.loja.delegar("kaio", { para: U.R, ate: "fimDoTurno" });
await su("delete from sala_interno.delegacoes_vez");
await su("update public.sala_delegacoes set desde_vez = 'orc' where sala_id = $1 and combatente = 'kaio' and encerrada_em is null", [S]);
await db.exec(readFileSync(new URL("./salas.sql", import.meta.url), "utf8"));
t("8. a linha antiga: o arquivo reaplicado leva a vez para dentro", [(await su("select count(*)::int as n from public.sala_delegacoes where desde_vez is not null"))[0].n, (await su("select vez from sala_interno.delegacoes_vez")).map((x) => x.vez)], [0, ["orc"]]);

/* O pedido ligado ao delegado só pelo aplicador do efeito. */
await R2.receber();
const soAplicador = (id) => R2.cliente.registrar("pedido", { id, tipo: "dano", alvo: "lobo", entrada: { aplicadorId: "kaio" }, delta: [] });
const doProprio = (id) => R2.cliente.registrar("pedido", { id, tipo: "dano", alvo: "lobo", entrada: { aplicadorId: "proprio" }, delta: [] });
await soAplicador("aplic1");
await doProprio("aplic2");
await R2.cliente.registrar("pedido", { id: "aplic4", tipo: "dano", alvo: "lobo", entrada: { aplicadorId: "lobo" }, delta: [] });
await L.loja.encerrar("kaio");
t("8. a retomada derruba o pedido em que ele é só o aplicador, e deixa o que não é dele",
  await su("select operacao_id, estado_pedido from public.sala_operacoes where sala_id = $1 and operacao_id in ('aplic1', 'aplic2') order by 1", [S]), [{ operacao_id: "aplic1", estado_pedido: "recusado" }, { operacao_id: "aplic2", estado_pedido: "pendente" }]);
await L.loja.delegar("kaio", { para: U.R });
await R2.receber();
await soAplicador("aplic3");
await M.loja.reler();
await M.loja.intervir("kaio", true);
const aceite = { id: "aplic3", alvo: "lobo", tipo: "dano", delta: [] };
t("8. aceitar com o controle suspenso é recusado também pelo aplicador", await erroDe(M.cliente.responderPedido("aplic3", true, aceite)), "Controle Retomado");
await M.loja.intervir("kaio", false);
t("8. e aceito com o controle de pé", await erroDe(M.cliente.responderPedido("aplic3", true, aceite)), null);
t("8. o efeito aplicado pelo próprio alvo segue podendo ser aceito", await erroDe(M.cliente.responderPedido("aplic2", true, { ...aceite, id: "aplic2" })), null);
t("8. e também quando ele vem com o id do alvo, que quem pediu não controla", await erroDe(M.cliente.responderPedido("aplic4", true, { ...aceite, id: "aplic4" })), null);

await linhas(U.M, "select public.remover_membro($1,$2)", [S, U.R]);
await R2.receber(); await L.receber();
t("7. removido da Sala: perde tudo, e o dono pode delegar a outro", [R2.loja.ler().delegacoes, (await acesso(U.R, "kaio")), L.menu().candidatos("kaio").map((c) => c.nome), (await L.loja.delegar("kaio", { para: U.A })).ok],
  [[], { token: 0, area: 0, blocos: 0, ficha: 0 }, ["Ana"], true]);

if (bad.length) {
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`PROVA DA DELEGAÇÃO: ${ok} CASOS PASSARAM`);

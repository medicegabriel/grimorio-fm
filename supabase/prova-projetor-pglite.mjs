/* PROVA DO PROJETOR COM MANDATO (VTT dos Encontros, tarefa T-55, entrega E-28, 2026-12-21).
   Plano v1.2, seções 4.3, 4.5 e 4.9, contratos C-11 e C-15 a C-17. Moldes: supabase/prova-vtt-pglite.mjs (T-28) e
   supabase/prova-lance-pglite.mjs (T-56).

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o caminho do dist:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-projetor-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   VER_AVISOS=1 no ambiente mostra o que o projetor escreveu no console.

   O QUE ELA PROVA. O src/nuvem/sala-projetor.js de verdade, com as funções da Prévia de Jogador de verdade, contra o
   supabase/salas.sql num Postgres de verdade. Só o tempo, a rede, o tempo real e o Worker são de mentira (o Worker copia a
   mensagem na ida e na volta, e o tempo real só avisa do que a conta lê, como o do Supabase). Seis contas: Mestra, co-Mestre, três
   jogadores (dois no térreo, um no porão) e um espectador.
     0. as sete tabelas do gatilho no tempo real, com o filtro da Sala;
     1. sem Mestre, cada jogador só tem o próprio token (o banco o entrega), sem área e sem bloco, e ninguém além do Mestre com o
        mandato grava vista;
     2. o mandato: um aparelho conduz, o outro fica de reserva, renova a cada 4 s, grava aos 150 ms e parado não grava;
     3. o que cada conta LÊ com a RLS dela é igual à Prévia de Jogador da tela do Mestre (área, memória, paredes, portas, tokens e
        blocos), nos dois pisos. Volta a ser conferido depois de cada mudança dos blocos 4 a 7;
     4. Vista Velha: a mudança no meio recusa o lote inteiro e o ciclo seguinte acerta, mesmo com uma renovação no meio;
     5. só o que mudou é gravado, e cada gatilho (movimento, faixa da barra, Esconder e Mostrar na mesma janela, visão trocada,
        evento perdido);
     6. porta, névoa que cobre de novo, Visão Compartilhada, e a vista recusada sem deixar memória;
     7. perder o acesso: a Oculta delegada só ao delegado, a revogação na hora, o membro removido, a época velha recusada;
     8. o encaixe da máscara (T-69) e a conta que falha ou passa do limite segurando só a dela;
     9. sem Mestre de novo, com vista já entregue: nada novo aparece, e revogar funciona sem projetor nenhum;
    9b. as duas memórias (A11), quem assume lendo do banco (A33), as regras do movimento na área (A35) e o SQL reaplicado;
    10. a troca de mandato: queda de rede, co-Mestre sem a imagem, volta do primeiro, recarga sem perder a memória, resposta
        perdida, duas abas do mesmo Mestre;
    11. algoritmo velho recusado, mapa desligado, co-Mestre rebaixado e Sala fechada;
    12. os blocos de SQL do roteiro abaixo, lidos deste cabeçalho, rodam como estão.

   O QUE ELA NÃO PROVA (espera o roteiro): o tempo real e o PostgREST de verdade, o login, a aba Rede de cada aparelho, o Worker
   com a aba escondida num celular, e duas conexões ao mesmo tempo (o PGlite enfileira). O mapa na tela do jogador é da T-32, e a
   imagem recortada por conta é da T-69: este roteiro confere o que o banco ENTREGA a cada conta, não o desenho.

   ============================================================================================================
   ROTEIRO NO PROJETO REAL COM TRÊS CONTAS (o autor roda numa Sala de teste, etapa V4 da seção 4.8)
   ============================================================================================================

   Contas e aparelhos: A (Mestre que cria a Sala), J (jogador) e K (jogador, depois co-Mestre, removido no fim, e
   espectador numa segunda Sala: quem é removido não volta para a mesma). Três navegadores, ou três perfis. A e K precisam do build com esta entrega. Antes, os passos 0 e -1 do roteiro de
   supabase/prova-lance-pglite.mjs (o salas.sql colado) já feitos. As duas memórias (9b) pedem o salas.sql de 2026-12-22 ou depois.

   PREPARO
   0. SQL Editor. Anote os valores, e só depois ligue:
        select modelo_maximo_salas_novas, vtt_mapa, versao_minima_projetor from sala_interno.tetos;
        update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true;
   1. Em A, Console: localStorage.setItem("dev_vtt", "1") e recarregue. Crie um Encontro com dois Sem Ficha do lado Inimigo: Lobo
      (Visão Só Nome) e Orc (Visão Oculta). Abrir Sala. J e K entram pelo link como jogadores e cada um traz um personagem.
   2. Monte a cena de teste. Nenhuma tela grava cena na Sala ainda (T-32), então vai por SQL. Troque CODIGO, NOME_J e NOME_K (os
      nomes dos personagens, como aparecem no Encontro) e rode:
      [SQL montar]
        begin;
        select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
        from public.salas where codigo = 'CODIGO';
        select public.gravar_cena(id, gen_random_uuid()::text, 'roteiro', 0, '{"nome":"Roteiro","largura":2048,"altura":2048,
          "grade":{"celulaPx":64,"metrosPorCelula":1.5},"ambiente":{"luz":"plena"},"pisos":[{"id":"p1","nome":"Terreo","ordem":0,
          "paredes":[{"id":"w1","a":[1024,0],"b":[1024,900],"tipo":"parede"},{"id":"w2","a":[1024,1100],"b":[1024,2048],"tipo":"parede"}],
          "portas":[{"id":"dp","a":[1024,900],"b":[1024,1100],"estado":"fechada"}]}]}'::jsonb, '[]'::jsonb)
        from public.salas where codigo = 'CODIGO';
        select r.nome, public.colocar_token(s.id, gen_random_uuid()::text, r.combatente, 'roteiro', 'p1', p.x, p.y, 0, false)
        from public.salas s join public.sala_resumos r on r.sala_id = s.id
        join (values ('NOME_J', 300, 300), ('NOME_K', 1700, 300), ('Lobo', 300, 1500), ('Orc', 600, 600)) as p (nome, x, y) on p.nome = r.nome
        where s.codigo = 'CODIGO';
        commit;
      [fim]
      Devem sair quatro linhas com versao 1. J fica de um lado da parede com o Lobo e o Orc, K do outro.
   3. Em J e em K, prepare a consulta que mostra o que ELES podem ler. Na aba Rede, clique num pedido a /rest/v1/ e copie o valor do
      cabeçalho apikey. No Console:
        var CHAVE = "<o apikey>";
        var ver = async (q) => { const k = Object.keys(localStorage).find((x) => /^sb-.+-auth-token$/.test(x)); const r = await fetch("https://" + k.slice(3, -11) + ".supabase.co/rest/v1/" + q, { headers: { apikey: CHAVE, authorization: "Bearer " + JSON.parse(localStorage[k]).access_token } }); console.log(r.status, JSON.stringify(await r.json())); };
        var tokens = () => ver("sala_vista_tokens?select=combatente,nome,x,y,barra&x=not.is.null");
        var area = () => ver("sala_vista_area?select=cena_id,piso,area->poligono&area=not.is.null");

   MANDATO
   4. Em A, com a Sala aberta, aba Rede filtrada por rpc: assumir_projetor de 4 em 4 s, sempre 200 com "mandato":true. Logo depois
      de montar a cena sai um gravar_vistas com J e K em p_lote. Parado, nenhum gravar_vistas novo em um minuto. Aba Rede, WS: o canal
      termina em :p:<conta de A>:<época>.
   5. Em J: tokens() mostra o personagem de J e o Lobo com "barra":null, e NUNCA o Orc nem K. area() mostra um polígono que vai de
      0 a 1024. Em K: tokens() só o personagem de K, area() de 1024 a 2048.
      Em J, aba Rede, WS e respostas: procure (Ctrl+F) por Orc. Não pode aparecer em lugar nenhum.
   6. A tela do Mestre bate com isso: SQL Editor, o que cada conta recebeu:
        select m.nome, v.nome as token, v.x, v.y from public.sala_vista_tokens v join public.sala_membros m on m.sala_id = v.sala_id
        and m.conta = v.conta join public.salas s on s.id = v.sala_id where s.codigo = 'CODIGO' and v.x is not null order by 1, 2;
      (A Prévia de Jogador na tela, lado a lado com o mapa do jogador, entra no roteiro da T-32, que traz o mapa da Sala.)
   7. Mova o Lobo e veja chegar:
      [SQL mover]
        begin;
        select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
        from public.salas where codigo = 'CODIGO';
        select public.colocar_token(s.id, gen_random_uuid()::text, r.combatente, 'roteiro', 'p1', 1500, 1500, 0, false)
        from public.salas s join public.sala_resumos r on r.sala_id = s.id where s.codigo = 'CODIGO' and r.nome = 'Lobo';
        commit;
      [fim]
      Em menos de 1 s, A mostra um gravar_vistas. Em J, tokens() sem o Lobo. Em K, tokens() com o Lobo.
   8. A escondido: troque de aba em A e deixe dois minutos. O assumir_projetor segue de 4 em 4 s (o Worker acorda a página). Rode
      [SQL mover] trocando 1500, 1500 por 300, 1500: chega a J do mesmo jeito. Repita com A num celular e anote o modelo.

   SEM MESTRE
   9. Feche a aba de A e espere 15 s. SQL: select p.vence_em < now() as vencido from public.sala_projetor p
      join public.salas s on s.id = p.sala_id where s.codigo = 'CODIGO'; deve dar true. Rode [SQL mover]
      com 1500, 1500. Em K, tokens() NÃO mostra o Lobo. Em J, area() igual à de antes. Espere um minuto: nada muda.
      Abra A de novo: em segundos o Lobo chega a K. Volte o Lobo a 300, 1500.

   PERDER O ACESSO
  10. Delegue o Orc (Oculta) a K:
      [SQL delegar]
        begin;
        select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
        from public.salas where codigo = 'CODIGO';
        select public.delegar(s.id, gen_random_uuid()::text, r.combatente, k.dono, 'moverEAgir', 'revogar')
        from public.salas s join public.sala_resumos r on r.sala_id = s.id and r.nome = 'Orc'
        join public.sala_resumos k on k.sala_id = s.id and k.nome = 'NOME_K' where s.codigo = 'CODIGO';
        commit;
      [fim]
      Em K, tokens() mostra os quatro (a visão do Orc soma, e ele vê J), e area() vai de 0 a 2048. Em J, nada do Orc.
  11. Feche a aba de A (sem Mestre nenhum) e revogue:
      [SQL revogar]
        begin;
        select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
        from public.salas where codigo = 'CODIGO';
        select public.encerrar_delegacao(s.id, gen_random_uuid()::text, r.combatente, 'revogada')
        from public.salas s join public.sala_resumos r on r.sala_id = s.id and r.nome = 'Orc' where s.codigo = 'CODIGO';
        commit;
      [fim]
      Em K, na mesma hora: tokens() só com o personagem de K, area() vazia. Abra A: em segundos area() volta só com o lado de K.

   CO-MESTRE E ALGORITMO
  12. Em A, Controles da Sala, Promover a Mestre em K. Em K, tokens() e area() param no que ele já via. No Console de K:
      localStorage.setItem("dev_vtt", "1") e recarregue. Rede de K: assumir_projetor com "mandato":false, e nenhum gravar_vistas.
      Feche A: em até 15 s K passa a "mandato":true. Rode [SQL mover]: K grava. Abra A de novo: agora é A que recebe "mandato":false.
      Recarregue K: quem renovar primeiro conduz, e só um dos dois mostra "mandato":true.
      Numa cena com imagem que só A tem no aparelho, o topo da tela de K mostraria Imagem Ausente Neste Aparelho, Jogadores Sem
      Mapa. A cena deste roteiro não tem imagem, então aqui o aviso não aparece.
  13. Em A, Controles da Sala, Tirar de Mestre em K. A tela de K vira a do jogador na hora e a Rede de K não tem mais nenhum
      assumir_projetor. Se K tinha o mandato, em até 15 s A conduz. Em K, tokens() e area() voltam só com o que o personagem de K vê.
  14. Algoritmo velho: update sala_interno.tetos set versao_minima_projetor = 2;
      Em A, em até 4 s: o assumir_projetor dá 400, aparece Atualize a Página no topo e as chamadas param. O lance (Próximo Turno) segue
      funcionando. Volte: update sala_interno.tetos set versao_minima_projetor = 1; e recarregue A.
  15. Mapa desligado: update sala_interno.tetos set vtt_mapa = false; Em A o projetor para calado (uma tentativa a cada 30 s) e o
      Encontro segue. Ligue de novo: em até 30 s volta sozinho.

   REMOVER E ESPECTADOR
  16. Em A, Controles da Sala, Remover em K. Em K, SEM recarregar: tokens() e area() dão [] com o mesmo login, na hora. Recarregue K: a
      entrada recusa com Removido da Sala.
  17. Fechar Sala em A. DevTools, Application: a chave sala_cache_v1:<id da Sala>:projetor some de A.
  18. Segunda Sala: repita o passo 1 só com J trazendo personagem, e K entra como espectador. Rode [SQL montar] com o código novo (saem
      três linhas). Em K, tokens() mostra o personagem de J e o Lobo, nunca o Orc. Feche esta Sala também.

   FIM
  19. Volte os três valores do passo 0.

   No aceite, separe o que este arquivo provou do que só o roteiro mostra: o tempo real, a aba Rede, a aba escondida e o celular. */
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
  console.error("Uso: node supabase/prova-projetor-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
await import("../src/systems/afty/afty-derive.js");
const VTT = "../src/systems/afty/encontros/vtt/";
const P = await import("../src/nuvem/sala-projetor.js");
const { ErroDaSala } = await import("../src/nuvem/sala-rede.js");
const { encontroDoDocumento, argumentosDeTrazer } = await import("../src/nuvem/sala-lance.js");
const { gradeDaMidia } = await import("../src/nuvem/sala-midia.js");
const { espacosDoEncontro, tokensDoMapa } = await import(`${VTT}tokens.js`);
const { canonicoDaPrevia } = await import(`${VTT}telas/previa-de-jogador.js`);
const { projetarLote } = await import(`${VTT}projecao.js`);
const { normalizarCena } = await import(`${VTT}contrato-cena.js`);
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);

/* ---------------------------------------------------------------- contagem */

let ok = 0;
const bad = [];
process.on("exit", (codigo) => { if (codigo !== 0) console.error([...bad, ...(process.env.VER_AVISOS ? avisosDoConsole : [])].join("\n")); });
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const J = (v) => JSON.stringify(v);
const t = (nome, real, esp) => {
  if (J(ordenar(real)) === J(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${J(real)?.slice(0, 600)} != ${J(esp)?.slice(0, 600)}`);
};
// O projetor avisa no console o que falhou. Aqui as falhas são de propósito.
const avisosDoConsole = [];
console.warn = (...a) => avisosDoConsole.push(a.map(String).join(" "));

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
const U = { M: uid("a1"), C: uid("c1"), J1: uid("b1"), J2: uid("b2"), J3: uid("b3"), E: uid("e1") };
await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'),
  ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Rui"}'), ($5, '{"full_name":"Ana"}'), ($6, '{"full_name":"Espectadora"}')`,
[U.M, U.C, U.J1, U.J2, U.J3, U.E]);
await db.exec(readFileSync(new URL("./salas.sql", import.meta.url), "utf8"));
await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");

async function como(conta, sql, params = []) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: conta, role: "authenticated", is_anonymous: false })]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) {
    return { erro: e.message, code: e.code ?? null };
  }
}
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]}`); return r.rows ?? []; };
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const r0 = async (conta, fn, args) => {
  const x = await como(conta, `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args);
  return x.erro ?? x.rows[0]?.r;
};

/* ---------------------------------------------------------------- a Sala, com seis contas */

const [sala] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa VTT',2)");
const S = sala.sala_id;
const atual = async () => (await su("select documento, versao from public.sala_encontro where sala_id = $1", [S]))[0];
let nOp = 0;
const op = () => `op${++nOp}`;
const versaoCanonica = async () => Number((await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0].versao);

const criatura = (id, nome, visao) => ({ id, tipo: "criatura", motor: "afty", nome, visao, iniciativa: { total: 10, mod: 0 }, flags: { lado: "inimigo" } });
const documento0 = { versao: 2, status: "planejando", rodada: 1, ativoId: null, regras: { modo: "livre", excecoes: {} },
  combatentes: [criatura("orc", "Orc", "oculta"), criatura("lobo", "Lobo", "nome"), criatura("urso", "Urso", "barra")] };
await r0(U.M, "gravar_encontro", [S, J({ opId: op(), esperado: { versao: 0 }, documento: documento0 })]);
for (const [conta, papel] of [[U.J1, "jogador"], [U.J2, "jogador"], [U.J3, "jogador"], [U.E, "espectador"], [U.C, "jogador"]]) {
  await linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, papel]);
}
await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);
for (const [conta, id, nome] of [[U.J1, "pj1", "Lia"], [U.J2, "pj2", "Rui"], [U.J3, "pj3", "Ana"]]) {
  // A Ana entra sem iniciativa, o que o app não manda e o banco aceita: ele grava o combatente sem o campo, e um jogador não
  // pode parar a vista da mesa inteira com isso.
  const a = argumentosDeTrazer({ op: op(), combatente: id, nome, rolagem: { natural: 11, mod: 1, total: 12 } });
  await r0(conta, "trazer_personagem", [S, a.op, a.combatente, J(a.fichaRef), a.nome, id === "pj3" ? null : J(a.iniciativa)]);
}
/** Um lance que muda o documento de agora. */
const lance = async (mudar, conta = U.M) => {
  const a = await atual();
  return r0(conta, "gravar_encontro", [S, J({ opId: op(), esperado: { versao: Number(a.versao) }, documento: mudar(structuredClone(a.documento)) })]);
};
const mudarCombatente = (id, extra) => lance((d) => ({ ...d, combatentes: d.combatentes.map((c) => (c.id === id ? { ...c, ...extra } : c)) }));
for (const [id, pv, pvMax] of [["lobo", 30, 40], ["urso", 9, 40], ["orc", 20, 50]]) {
  await linhas(U.M, "select public.publicar_resumo($1,$2,$3::jsonb)", [S, id, J({ pv, pvMax })]);
}

/* A cena: 2048 px, células de 64 px, um metro por célula. O térreo tem uma parede no meio (em 1024, na linha da célula e do
   bloco) com uma porta comum (fechada) e uma secreta, e o mapa com imagem (16 blocos de 512 px). O porão não tem mapa. */
const SHA = "a".repeat(64);
const MANIFESTO = { largura: 2048, altura: 2048, niveis: [{}, {}] };
const cenaDe = (extra = {}) => ({
  nome: "Taverna", largura: 2048, altura: 2048, grade: { celulaPx: 64, metrosPorCelula: 1 }, ambiente: { luz: "plena" },
  pisos: [
    { id: "p1", nome: "Térreo", ordem: 0, mapas: [{ id: "mp", midia: SHA, x: 0, y: 0, largura: 2048, altura: 2048 }],
      paredes: [{ id: "w1", a: [1024, 0], b: [1024, 200], tipo: "parede" }, { id: "w2", a: [1024, 400], b: [1024, 900], tipo: "parede" },
        { id: "w3", a: [1024, 1100], b: [1024, 2048], tipo: "parede" }],
      portas: [{ id: "ds", a: [1024, 200], b: [1024, 400], estado: "fechada", secreta: true },
        { id: "dp", a: [1024, 900], b: [1024, 1100], estado: "fechada" }] },
    { id: "p2", nome: "Porão", ordem: 1, paredes: [], portas: [] },
  ],
  ...extra,
});
let versaoDaCena = 0;
const gravarCena = async (extra) => {
  const r = await r0(U.M, "gravar_cena", [S, op(), "c1", versaoDaCena, J(cenaDe(extra)), "[]"]);
  versaoDaCena = Number(r?.versao);
  return r;
};
t("a cena entra", (await gravarCena())?.versao, 1);
const colocar = (id, x, y, piso = "p1", escondido = false) => r0(U.M, "colocar_token", [S, op(), id, "c1", piso, x, y, 0, escondido]);
const versaoDoToken = async (id) => Number((await su("select versao from public.sala_tokens where sala_id = $1 and combatente = $2", [S, id]))[0].versao);
const mover = async (conta, id, x, y) => r0(conta, "mover_token", [S, op(), id, await versaoDoToken(id), x, y, null, null]);
for (const [id, x, y, piso] of [["pj1", 300, 300], ["pj2", 1700, 300], ["pj3", 300, 300, "p2"], ["lobo", 300, 1500], ["urso", 1700, 1500], ["orc", 600, 600]]) {
  t(`token de ${id}`, (await colocar(id, x, y, piso))?.versao, 1);
}

/* ---------------------------------------------------------------- o tempo, a rede e o tempo real de mentira */

const relogio = (() => {
  let agora = Date.now();
  let timers = [];
  let ate = 0;
  return {
    agora: () => agora,
    depois(fn, ms) { const x = { em: agora + ms, fn }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; },
    /** Adianta e dispara o que venceu SEM esperar: para uma renovação no meio de um ciclo. */
    adiantar(ms) {
      agora += ms;
      ate += ms;
      const vencidos = timers.filter((y) => y.em <= agora);
      timers = timers.filter((y) => y.em > agora);
      for (const x of vencidos) x.fn();
    },
    async avancar(ms) {
      ate = agora + ms;
      await quieto();
      for (;;) {
        const x = timers.filter((y) => y.em <= ate).sort((a, b) => a.em - b.em)[0];
        if (!x) break;
        timers = timers.filter((y) => y !== x);
        agora = Math.max(agora, x.em);
        x.fn();
        await quieto();
      }
      agora = ate;
    },
  };
})();
let noAr = 0;
async function quieto() {
  for (let parados = 0; parados < 6;) {
    await new Promise((r) => setImmediate(r));
    parados = noAr ? 0 : parados + 1;
  }
}

const TIPOS = { p_sala: "uuid", p_versao_algoritmo: "integer", p_versao_canonica: "bigint", p_lote: "jsonb" };
/* `coluna:area->memoria` do PostgREST. A linha volta pelo `row_to_json`, como lá (o número vem número, a hora vem inteira). */
const colunaSql = (c) => {
  const [, nome, resto] = /^(\w+):(.+)$/.exec(c) ?? [];
  if (!nome) return c;
  const [base, ...chaves] = resto.split("->");
  return `${base}${chaves.map((k) => `->'${k}'`).join("")} as ${nome}`;
};
const ouvindo = new Set();

/** A rede de uma conta. `rede.chamadas` guarda as RPCs, e `rede.antes(nome, args)` deixa a prova agir no meio. */
function redeDe(conta) {
  const contar = (f) => async (...a) => { noAr++; try { return await f(...a); } finally { noAr--; } };
  const rede = {
    chamadas: [], leituras: [], fora: false, antes: null, depois: null, canais: [],
    lotes: () => rede.chamadas.filter((c) => c.nome === "gravar_vistas"),
    rpc: contar(async (nome, args) => {
      if (rede.fora) throw new ErroDaSala("Sem Conexão", { rede: true });
      const chamada = { nome, args, resposta: null };
      rede.chamadas.push(chamada);
      await rede.antes?.(nome, args);
      const nomes = Object.keys(args);
      const r = await como(conta, `select public.${nome}(${nomes.map((k, i) => `${k} => $${i + 1}::${TIPOS[k] ?? "text"}`).join(", ")}) as r`,
        nomes.map((k) => (TIPOS[k] === "jsonb" ? J(args[k]) : args[k])));
      chamada.resposta = r.erro ?? r.rows[0].r;
      await rede.depois?.(nome, chamada);
      if (r.erro) throw new ErroDaSala(r.erro);
      return r.rows[0].r;
    }),
    ler: contar(async (tabela, colunas, { igual = {}, em = {}, nulo = [], ordem }) => {
      if (rede.fora) throw new ErroDaSala("Sem Conexão", { rede: true });
      rede.leituras.push({ tabela, colunas });
      await rede.antes?.(`ler ${tabela}`, { colunas });
      const params = [];
      const p = (v) => `$${params.push(v)}`;
      const onde = [...Object.entries(igual).map(([c, v]) => `${c} = ${p(v)}`), ...Object.entries(em).map(([c, v]) => `${c} = any(${p(v)})`),
        ...nulo.map((c) => `${c} is null`)];
      const r = await como(conta, `select row_to_json(linha) as j from (select ${colunas.split(",").map(colunaSql).join(", ")} from public.${tabela}
        where ${onde.join(" and ")} order by ${ordem}) linha`, params);
      if (r.erro) throw new ErroDaSala(r.erro, { rede: true });
      return r.rows.map((x) => x.j);
    }),
    ouvir: contar(async (topico, tabelas, salaId, fn, aoEntrar) => {
      const pode = (await linhas(conta, "select sala_interno.pode_ouvir($1) as r", [topico]))[0]?.r;
      const canal = { conta, topico, tabelas, fn, pode };
      rede.canais.push(canal);
      if (pode) { ouvindo.add(canal); aoEntrar?.(); }
      return () => { canal.saiu = true; ouvindo.delete(canal); };
    }),
  };
  return rede;
}

/* O tempo real: roda a mudança e avisa cada canal das tabelas que mudaram NAS LINHAS QUE A CONTA LÊ, que é o corte do Supabase. */
const digitais = async (conta) => {
  const d = {};
  for (const tab of P.TABELAS_DO_PROJETOR) {
    d[tab] = (await linhas(conta, `select md5(coalesce(string_agg(linha::text, '|' order by linha::text), '')) as h from public.${tab} linha where sala_id = $1`, [S]))[0]?.h;
  }
  return d;
};
async function mudou(fazer) {
  const contas = [...new Set([...ouvindo].map((c) => c.conta))];
  const antes = Object.fromEntries(await Promise.all(contas.map(async (c) => [c, await digitais(c)])));
  const r = await fazer();
  const tabelas = new Set();
  for (const c of contas) {
    const agora = await digitais(c);
    for (const tab of P.TABELAS_DO_PROJETOR) if (agora[tab] !== antes[c][tab]) {
      tabelas.add(tab);
      for (const canal of [...ouvindo]) if (canal.conta === c && canal.tabelas.includes(tab)) canal.fn(tab);
    }
  }
  mudou.tabelas = [...tabelas].sort();
  return r;
}

/* O Worker: cópia estruturada na ida e na volta, como o de verdade. */
class WorkerDeMentira {
  constructor() { this.calcular = P.criarCalculador(); this.pedidos = []; WorkerDeMentira.ultimo = this; }
  postMessage(m) {
    const d = structuredClone(m);
    if (d.tipo === "esperar") return;
    this.pedidos.push(d.pedido);
    noAr++;
    setImmediate(async () => {
      const meio = WorkerDeMentira.noMeio;
      WorkerDeMentira.noMeio = null;
      await meio?.();
      noAr--;
      let volta;
      try { volta = { id: d.id, resultado: this.calcular(d.pedido), ms: 1 }; } catch { volta = { id: d.id, erro: true }; }
      this.onmessage?.({ data: structuredClone(volta) });
    });
  }
  terminate() { this.fora = true; }
}
const epocaDe = async (conta) => Number((await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]))[0].epoca_vista);
const memoriaDe = async (conta) => Number((await su("select memorias ->> $2::text as e from public.sala_ordem_mestre where sala_id = $1", [S, conta]))[0].e) || 0;
const armazemNovo = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };

/* O Encontro da tela do Mestre: o documento do banco com a Vida que o motor calcula. */
const vidas = { pj1: { pv: 12, pvMax: 20 }, pj2: { pv: 20, pvMax: 20 }, pj3: { pv: 20, pvMax: 20 }, lobo: { pv: 30, pvMax: 40 }, urso: { pv: 9, pvMax: 40 }, orc: { pv: 20, pvMax: 50 } };
const estadoDaTela = (doc, resumos = vidas) => ({ encontro: encontroDoDocumento({ id: "e1", ...doc }), sessoes: {}, fichas: {}, derivado: { derivados: {}, resumos } });
const localDaTela = (doc, resumos) => P.localDoEstado(estadoDaTela(doc, resumos), espacosDoEncontro);

async function projetorDe(conta, extra = {}) {
  const rede = extra.rede ?? redeDe(conta);
  const armazem = extra.armazem ?? armazemNovo();
  const projetor = P.criarProjetorDaSala({
    salaId: S, conta, epoca: await epocaDe(conta), transporte: rede, tokensDoMapa, canonicoDaPrevia, relogio, armazem,
    calculo: P.criarCalculo({ criarWorker: () => new WorkerDeMentira() }),
    lerManifestos: async (shas) => Object.fromEntries(shas.filter((s) => s === SHA).map((s) => [s, MANIFESTO])),
    ...extra,
  });
  return { projetor, rede, armazem };
}

/* ---------------------------------------------------------------- o que cada conta recebe, lido COMO ela */

const GRADE = gradeDaMidia({ x: 0, y: 0, largura: 2048, altura: 2048 }, MANIFESTO);
const tokensDe = async (conta) => (await linhas(conta,
  "select combatente, cena_id, piso, x::float as x, y::float as y, nome, barra from public.sala_vista_tokens where sala_id = $1 and x is not null order by combatente", [S]));
const idsDe = async (conta) => (await tokensDe(conta)).map((x) => x.combatente);
const areaDe = async (conta, piso = "p1") => (await linhas(conta, "select area from public.sala_vista_area where sala_id = $1 and cena_id = 'c1' and piso = $2", [S, piso]))[0]?.area ?? null;
const blocosDe = async (conta, piso = "p1") => (await linhas(conta,
  "select bloco from public.sala_acesso_blocos where sala_id = $1 and piso = $2 order by bloco", [S, piso])).map((x) => x.bloco);
const midiasDe = async (conta) => (await linhas(conta, `select b from generate_series(0, 63) b
  where sala_interno.pode_ler_midia($1::text || '/c1/p1/' || b || '.webp') order by b`, [S])).map((x) => x.b);
/** Tudo o que uma conta lê da vista, numa coisa só. */
const tudoDe = async (conta) => J([await tokensDe(conta), await areaDe(conta), await areaDe(conta, "p2"), await blocosDe(conta), await midiasDe(conta)]);
const fotografia = async () => J(await su(`select 't' as q, conta, combatente as a, piso, x::text as b, y::text as c, epoca, atualizado_em::text as d from public.sala_vista_tokens where sala_id = $1
  union all select 'a', conta, cena_id, piso, md5(coalesce(area::text, '')), null, epoca, atualizado_em::text from public.sala_vista_area where sala_id = $1
  union all select 'b', conta, bloco::text, piso, null, null, epoca, criado_em::text from public.sala_acesso_blocos where sala_id = $1 order by 1, 2, 3, 4`, [S]));

/** A Prévia de Jogador da tela do Mestre: a mesma entrada do painel (PreviaDeJogador.jsx), sem passar pelo projetor. Ela
    guarda a memória como o painel aberto desde o começo, por conta, papel, época, cena e piso. Nas perdas desta prova em que a
    marca muda, a conta só perde o que via pelos outros, e segue da memória própria (A11). */
const anterioresDaPrevia = new Map();
const propriasDaPrevia = new Map();
async function previaDe(conta, piso, papel = "jogador") {
  const chaveDaPrevia = J([conta, papel, await memoriaDe(conta), piso]);
  const chaveDaPropria = J([conta, papel, piso]);
  const propria = propriasDaPrevia.get(chaveDaPropria) ?? null;
  const anterior = anterioresDaPrevia.get(chaveDaPrevia) ?? (propria && { memoria: propria.memoria, elementos: { portas: propria.portas } });
  const { documento } = await atual();
  const encontro = encontroDoDocumento({ id: "e1", ...documento }); // como a tela do Mestre monta
  const cena = normalizarCena({ ...(await su("select dados from public.sala_cenas where sala_id = $1 and cena_id = 'c1'", [S]))[0].dados, id: "c1" });
  const nevoa = (await su("select dados from public.sala_nevoa where sala_id = $1 and cena_id = 'c1' and piso = $2", [S, piso]))[0]?.dados;
  const chave = { tokens: Object.fromEntries((await su("select combatente, piso, x::float as x, y::float as y, escondido from public.sala_tokens where sala_id = $1 and cena_id is not null", [S]))
    .map((k) => [k.combatente, { cenaId: "c1", piso: k.piso, x: k.x, y: k.y, elevacao: 0, escondido: k.escondido, tamanhoManual: null }])) };
  const delegacoes = (await su("select id, combatente, de, para, escopo, intervencao, encerrada_em from public.sala_delegacoes where sala_id = $1", [S]))
    .map((d) => ({ ...d, encerradaEm: d.encerrada_em }));
  const espacos = espacosDoEncontro({ encontro, sessoes: {}, fichas: {}, derivados: {} });
  const tokensDoPiso = tokensDoMapa({ encontro, chave, cena, pisoId: piso, resumos: vidas, espacos });
  const sentidos = Object.fromEntries(Object.entries(espacos).map(([id, e]) => [id, e?.sentidosM ?? null]));
  const canonico = canonicoDaPrevia({ cena, piso, encontro, tokensDoPiso, resumos: vidas, sentidos, sala: { delegacoes } });
  const [saida] = projetarLote({ ...canonico, ...(nevoa ? { nevoa } : {}), ...(piso === "p1" ? { blocos: { x: GRADE.x, y: GRADE.y, pxPorBloco: GRADE.pxPorBloco, colunas: GRADE.colunas, linhas: GRADE.linhas } } : {}) },
    [{ conta, papel, controla: [] }], { visaoCompartilhada: documento.regras?.visao?.compartilhadaEntreJogadores === true,
      regrasDeMovimento: P.regrasDeMovimentoDaMesa(documento) },
    { memorias: { [conta]: anterior?.memoria ?? null }, anteriores: { [conta]: anterior?.elementos ?? null }, proprias: { [conta]: propria } });
  const v = saida.vista;
  if (saida.propria) propriasDaPrevia.set(chaveDaPropria, saida.propria);
  if (v.area) anterioresDaPrevia.set(chaveDaPrevia, { memoria: v.area.memoria, elementos: v.area.elementos });
  return v;
}
/** As linhas de uma conta num piso, na forma da vista. A barra exata do próprio personagem é da ficha: a linha traz a faixa. */
async function entregueA(conta, piso) {
  return {
    area: await areaDe(conta, piso),
    tokens: (await tokensDe(conta)).filter((x) => x.piso === piso).map((x) => [x.combatente, x.x, x.y, x.nome]),
    blocos: await blocosDe(conta, piso),
  };
}
// O bloco é o da imagem: a Prévia conta os 8 por 8 da grade, e o porão não tem imagem nenhuma.
const naForma = (v, piso) => ({ area: v.area, tokens: v.tokens.map((x) => [x.combatenteId, x.x, x.y, x.nome]), blocos: P.blocosDaImagem(v.blocos, piso === "p1" ? GRADE : null) });
async function previaIgual(nome, contas) {
  for (const [rotulo, conta, papel] of contas) for (const piso of ["p1", "p2"]) {
    const [linhasDela, previa] = [await entregueA(conta, piso), naForma(await previaDe(conta, piso, papel), piso)];
    t(`${nome}: ${rotulo} em ${piso}, a Prévia é igual às linhas`, linhasDela, previa);
  }
}
const TODOS = [["Lia", U.J1, "jogador"], ["Rui", U.J2, "jogador"], ["Ana", U.J3, "jogador"], ["o espectador", U.E, "espectador"]];

/* ================================================================ 0. o que o banco dá ao projetor */

{
  const publicadas = (await su("select tablename from pg_publication_tables where pubname = 'supabase_realtime'")).map((x) => x.tablename);
  t("0. as sete tabelas do gatilho estão no tempo real", P.TABELAS_DO_PROJETOR.filter((x) => !publicadas.includes(x)), []);
  const comSala = (await su("select table_name from information_schema.columns where table_schema = 'public' and column_name = 'sala_id'")).map((x) => x.table_name);
  t("0. e todas têm sala_id, que é o filtro", P.TABELAS_DO_PROJETOR.filter((x) => !comSala.includes(x)), []);
}

/* ================================================================ 1. sem Mestre nada novo se revela */

/** Os tokens de cada conta, se ela não tem área nem bloco nenhum. */
const soOsProprios = () => Promise.all([U.J1, U.J2, U.J3, U.E].map(async (c) =>
  ((await areaDe(c)) || (await areaDe(c, "p2")) || (await blocosDe(c)).length || (await midiasDe(c)).length ? "tem mais" : idsDe(c))));

{
  // O banco entrega a cada um o próprio token sem projetor. Todo o resto depende do Mestre.
  t("1. ninguém projetou: cada um só tem o próprio token, sem área e sem bloco", J(await soOsProprios()), J([["pj1"], ["pj2"], ["pj3"], []]));
  await mover(U.J1, "pj1", 320, 320);
  await relogio.avancar(60_000);
  t("1. o movimento do jogador, sem projetor, não revela nada", J(await soOsProprios()), J([["pj1"], ["pj2"], ["pj3"], []]));
  const lote = [{ conta: U.J1, cenaId: "c1", piso: "p1", epoca: await epocaDe(U.J1), area: null, tokens: [], blocos: [0] }];
  const versao = await versaoCanonica();
  t("1. o jogador não assume o projetor", await r0(U.J1, "assumir_projetor", [S, "x", 1]), "Sem Permissão");
  t("1. o espectador não assume", await r0(U.E, "assumir_projetor", [S, "x", 1]), "Sem Permissão");
  t("1. o jogador não grava vista", await r0(U.J1, "gravar_vistas", [S, "x", versao, J(lote)]), "Sem Permissão");
  t("1. nem o Mestre sem o mandato", await r0(U.M, "gravar_vistas", [S, "x", versao, J(lote)]), "Sem Permissão");
}

/* ================================================================ 2. mandato, renovação e reserva */

const m1 = await projetorDe(U.M);
await relogio.avancar(0);
t("2. o primeiro aparelho conduz", m1.projetor.ler().fase, "conduzindo");
t("2. o tópico é o pessoal do Mestre, e o banco deixa ouvir", m1.rede.canais.map((c) => [c.topico, c.pode]), [[`sala:${S}:p:${U.M}:${await epocaDe(U.M)}`, true]]);
await relogio.avancar(1_000);
t("2. sem o Encontro da tela (sentidos e espaços) nada é gravado", [m1.rede.lotes().length, await soOsProprios()], [0, [["pj1"], ["pj2"], ["pj3"], []]]);
m1.projetor.receber(localDaTela((await atual()).documento));
await relogio.avancar(149);
t("2. antes dos 150 ms nada foi gravado", m1.rede.lotes().length, 0);
await relogio.avancar(1);
t("2. aos 150 ms o lote sai, um só", m1.rede.lotes().length, 1);
t("2. com quatro contas nos dois pisos, tudo aceito", m1.rede.lotes()[0].resposta, { gravadas: 8, recusadas: [] });

const c1 = await projetorDe(U.C);
await relogio.avancar(0);
c1.projetor.receber(localDaTela((await atual()).documento));
await relogio.avancar(1_000);
t("2. o outro Mestre fica de reserva e não grava", [c1.projetor.ler().fase, c1.rede.lotes().length], ["reserva", 0]);
const renovacoes = () => m1.rede.chamadas.filter((c) => c.nome === "assumir_projetor").length;
{
  const antes = renovacoes();
  const lotes = m1.rede.lotes().length;
  await relogio.avancar(12_000);
  t("2. renova a cada 4 s, e parado não grava de novo", [renovacoes() - antes, m1.rede.lotes().length - lotes], [3, 0]);
  t("2. e o reserva segue reserva", c1.projetor.ler().fase, "reserva");
}

/* ================================================================ 3. o que chegou a cada um, igual à Prévia de Jogador */

await previaIgual("3", TODOS);
t("3. Lia recebe o dela e o Só Nome do lado dela, sem barra, e nunca a Oculta", (await tokensDe(U.J1)).map((x) => [x.combatente, x.nome, x.barra]),
  [["lobo", "Lobo", null], ["pj1", "Lia", null]]);
t("3. Rui recebe o urso com a faixa", (await tokensDe(U.J2)).map((x) => [x.combatente, x.barra]), [["pj2", null], ["urso", "ate_um_quarto"]]);
t("3. Ana, no porão, recebe só ela", await idsDe(U.J3), ["pj3"]);
t("3. dois jogadores em pisos diferentes: a área de um piso não chega a quem está no outro",
  [await areaDe(U.J1, "p2"), await areaDe(U.J3, "p1"), !!(await areaDe(U.J1)), !!(await areaDe(U.J3, "p2"))], [null, null, true, true]);
t("3. o espectador recebe a visão do grupo nos dois pisos", await idsDe(U.E), ["lobo", "pj1", "pj2", "pj3", "urso"]);
t("3. blocos de 512 px: a metade de cada um", [await blocosDe(U.J1), await blocosDe(U.J2)], [[0, 1, 8, 9, 16, 17, 24, 25], [2, 3, 10, 11, 18, 19, 26, 27]]);
t("3. a imagem abre só nos blocos concedidos", await midiasDe(U.J1), await blocosDe(U.J1));
t("3. quem está no porão não abre bloco nenhum do térreo", await midiasDe(U.J3), []);
t("3. ninguém lê a vista do outro", (await linhas(U.J1, "select count(*)::int as n from public.sala_vista_tokens where conta <> $1", [U.J1]))[0].n, 0);
{
  const nomes = J([await areaDe(U.J1), await areaDe(U.J2), await areaDe(U.E)]);
  t("3. a porta secreta não chega a ninguém, a comum chega", [nomes.includes('"ds"'), nomes.includes('"dp"')], [false, true]);
}

/* ================================================================ 4. Vista Velha e a renovação no meio do ciclo */

/** Uma mudança de verdade com o projetor ligado: avisa pelo tempo real e deixa o ciclo correr. */
const comProjetor = async (fazer, ms = 200) => {
  const r = await mudou(fazer);
  await relogio.avancar(ms);
  for (const [, conta, papel] of TODOS) for (const piso of ["p1", "p2"]) await previaDe(conta, piso, papel); // o painel aberto acompanha
  return r;
};
const vencer = () => su("update public.sala_projetor set vence_em = now() - interval '1 second' where sala_id = $1", [S]);

{
  // Outra mudança entra DEPOIS do cálculo e antes da gravação: o urso sai da frente de Rui.
  const n = m1.rede.lotes().length;
  let fotoNaRecusa = null;
  let fotoAntes = null;
  m1.rede.antes = async (nome) => {
    if (nome !== "gravar_vistas") return;
    m1.rede.antes = null;
    await colocar("urso", 1700, 1800);
    fotoAntes = await fotografia();
  };
  m1.rede.depois = async (nome) => { if (nome === "gravar_vistas") { m1.rede.depois = null; fotoNaRecusa = await fotografia(); } };
  await comProjetor(() => colocar("lobo", 320, 1500), 400);
  const lotes = m1.rede.lotes().slice(n);
  t("4. a vista calculada antes da mudança volta Vista Velha, e a seguinte entra", lotes.map((l) => l.resposta?.recusadas ?? l.resposta), ["Vista Velha", []]);
  t("4. a recusada não gravou nada", fotoNaRecusa === fotoAntes, true);
  t("4. a segunda leva a versão de agora", lotes[1].args.p_versao_canonica, await versaoCanonica());
  t("4. e a posição é a última", (await tokensDe(U.J2)).find((x) => x.combatente === "urso")?.y, 1800);
}
{
  // A mudança e a renovação do mandato caem depois da leitura, com o cálculo correndo. A renovação traz a versão nova, e a gravação NÃO pode usá-la.
  const n = m1.rede.lotes().length;
  const versaoDeAntes = [];
  WorkerDeMentira.noMeio = async () => {
    versaoDeAntes.push(await versaoCanonica());
    await colocar("urso", 1700, 1500);
    relogio.adiantar(4_000);
    await new Promise((r) => setTimeout(r, 60));
  };
  await comProjetor(() => colocar("lobo", 300, 1500), 400);
  const lotes = m1.rede.lotes().slice(n);
  t("4. renovar no meio do ciclo não disfarça a leitura velha", [lotes[0].args.p_versao_canonica === versaoDeAntes[0], lotes[0].resposta], [true, "Vista Velha"]);
  t("4. e o ciclo seguinte acerta", [lotes.at(-1).resposta?.recusadas, (await tokensDe(U.J2)).find((x) => x.combatente === "urso")?.y], [[], 1500]);
}
await previaIgual("4", TODOS);

/* ================================================================ 5. só o que mudou, e cada tabela do gatilho */

{
  const n = m1.rede.lotes().length;
  await comProjetor(() => mover(U.J1, "pj1", 340, 340));
  const lotes = m1.rede.lotes().slice(n);
  t("5. o movimento de Lia só regrava quem a vê", [lotes.length, [...new Set(lotes[0].args.p_lote.map((i) => i.conta))].sort()], [1, [U.J1, U.E].sort()]);
  t("5. e só no piso dela", [...new Set(lotes[0].args.p_lote.map((i) => i.piso))], ["p1"]);
  t("5. o porão, sem mudança, nem é calculado", WorkerDeMentira.ultimo.pedidos.at(-1).grupos.map((g) => g.canonico.piso), ["p1"]);
  t("5. a cena não viaja de novo ao Worker", WorkerDeMentira.ultimo.pedidos.at(-1).cenas.length, 0);
}
{
  // A faixa do urso muda só em sala_resumos, que não sobe a versão canônica.
  const versao = await versaoCanonica();
  await comProjetor(() => linhas(U.M, "select public.publicar_resumo($1,'urso',$2::jsonb)", [S, J({ pv: 38, pvMax: 40 })]));
  t("5. a faixa da barra anda sem a versão canônica mudar", [await versaoCanonica() === versao, mudou.tabelas, (await tokensDe(U.J2)).find((x) => x.combatente === "urso")?.barra],
    [true, ["sala_resumos"], "acima_da_metade"]);
}
{
  // Esconder e Mostrar dentro da mesma janela de 150 ms: o banco zerou a linha, e o item calculado é igual ao último.
  await mudou(() => colocar("lobo", 300, 1500, "p1", true));
  t("5. Esconder no Mapa tira na hora, sem esperar o projetor", (await idsDe(U.J1)).includes("lobo"), false);
  await comProjetor(() => colocar("lobo", 300, 1500, "p1", false));
  t("5. Esconder e Mostrar na mesma janela devolve o token", (await idsDe(U.J1)).includes("lobo"), true);
}
{
  await comProjetor(() => mudarCombatente("lobo", { visao: "oculta" }));
  t("5. virou Oculta: sai, mesmo com a tela do Mestre atrasada", (await idsDe(U.J1)).includes("lobo"), false);
  await comProjetor(() => mudarCombatente("lobo", { visao: "barra" }));
  t("5. virou Barra de Vida: volta com a faixa", (await tokensDe(U.J1)).find((x) => x.combatente === "lobo")?.barra, "acima_da_metade");
}
{
  // Um evento perdido: ninguém avisa, e a renovação de 4 s compara a versão.
  await mover(U.J1, "pj1", 300, 300);
  await relogio.avancar(4_300);
  t("5. evento perdido: a renovação pega a mudança", (await tokensDe(U.J1)).find((x) => x.combatente === "pj1")?.x, 300);
}
await previaIgual("5", TODOS);

/* ================================================================ 6. porta, névoa e Visão Compartilhada */

{
  await comProjetor(() => mover(U.J1, "pj1", 900, 1000));
  t("6. porta fechada: Lia não vê o urso", (await idsDe(U.J1)).includes("urso"), false);
  // A porta abre, a vista é calculada, e ela fecha antes de gravar. O que Lia nunca recebeu não vira memória.
  m1.rede.antes = async (nome) => { if (nome === "gravar_vistas") { m1.rede.antes = null; await r0(U.M, "abrir_porta", [S, op(), null, "c1", "p1", "dp", "fechada"]); } };
  const recusadas = m1.rede.lotes().length;
  await comProjetor(() => r0(U.M, "abrir_porta", [S, op(), null, "c1", "p1", "dp", "aberta"]), 400);
  t("6. a vista recusada não deixa memória", [m1.rede.lotes()[recusadas].resposta, (await areaDe(U.J1)).memoria.faixas.filter(([, , fim]) => fim >= 16)], ["Vista Velha", []]);
  await comProjetor(() => r0(U.M, "abrir_porta", [S, op(), null, "c1", "p1", "dp", "aberta"]));
  versaoDaCena = Number((await su("select versao from public.sala_cenas where sala_id = $1 and cena_id = 'c1'", [S]))[0].versao);
  const aberta = await areaDe(U.J1);
  t("6. porta aberta: a área passa por ela", J(aberta.poligono) !== J((await areaDe(U.J3, "p2")).poligono) && (await blocosDe(U.J1)).some((b) => b % 8 >= 2), true);
  await previaIgual("6. porta aberta", TODOS);
  await comProjetor(() => r0(U.M, "abrir_porta", [S, op(), null, "c1", "p1", "dp", "fechada"]));
  versaoDaCena = Number((await su("select versao from public.sala_cenas where sala_id = $1 and cena_id = 'c1'", [S]))[0].versao);
  const fechada = await areaDe(U.J1);
  t("6. fechada de novo: a área encolhe e o visto fica na memória", [J(fechada.poligono) === J(aberta.poligono), J(fechada.memoria) === J(aberta.memoria)], [false, true]);
}
const LADO_ESQUERDO = { tipo: "retangulo", pontos: [[0, 0], [1024, 2048]] };
let versaoDaNevoa = 0;
const nevoa = async (dados) => { const r = await r0(U.M, "gravar_nevoa", [S, op(), "c1", "p1", versaoDaNevoa, J(dados)]); versaoDaNevoa = Number(r?.versao); return r; };
{
  await comProjetor(() => mover(U.J1, "pj1", 300, 300));
  await comProjetor(() => nevoa({ ligada: true, passos: [{ modo: "revelar", forma: LADO_ESQUERDO }] }));
  t("6. névoa só no lado esquerdo: Rui não vê nada do lado dele, e só lembra o que viu pela porta",
    [(await areaDe(U.J2)).poligono, (await idsDe(U.J2)).includes("urso"), (await blocosDe(U.J2)).filter((b) => b % 8 >= 2)], [[], false, []]);
  await previaIgual("6. névoa", TODOS);
  await comProjetor(() => nevoa({ ligada: true, passos: [{ modo: "revelar", forma: LADO_ESQUERDO }, { modo: "cobrir", forma: { tipo: "retangulo", pontos: [[0, 1024], [1024, 2048]] } }] }));
  const a = await areaDe(U.J1);
  t("6. cobrir de novo apaga a memória, os blocos e o lobo de baixo",
    [a.memoria.faixas.filter(([linha]) => linha >= 16), (await idsDe(U.J1)).includes("lobo"), await blocosDe(U.J1)], [[], false, [0, 1, 8, 9]]);
  await previaIgual("6. coberto de novo", TODOS);
  await comProjetor(() => nevoa({ ligada: false, passos: [] }));
}
{
  await comProjetor(() => lance((d) => ({ ...d, regras: { ...d.regras, visao: { compartilhadaEntreJogadores: true } } })));
  t("6. Visão Compartilhada ligada no Encontro: Lia recebe Rui e o urso", await idsDe(U.J1), ["lobo", "pj1", "pj2", "urso"]);
  t("6. e quem está no porão segue sem o térreo", await idsDe(U.J3), ["pj3"]);
  await previaIgual("6. Visão Compartilhada", TODOS);
  await comProjetor(() => lance((d) => ({ ...d, regras: { modo: "livre", excecoes: {} } })));
  t("6. desligada, Lia volta a ver só o dela", await idsDe(U.J1), ["lobo", "pj1"]);
}

/* ================================================================ 7. perder o acesso, com o projetor ligado */

const delegar = (id, para, escopo = "moverEAgir") => r0(U.M, "delegar", [S, op(), id, para, escopo, "revogar"]);
const encerrar = (id, motivo = "revogada", conta = U.M) => r0(conta, "encerrar_delegacao", [S, op(), id, motivo]);
{
  const antesDaDelegada = (await areaDe(U.J2)).memoria;
  await comProjetor(() => delegar("orc", U.J2));
  t("7. a Oculta delegada chega ao delegado, com a faixa", (await tokensDe(U.J2)).find((x) => x.combatente === "orc"), { combatente: "orc", cena_id: "c1", piso: "p1", x: 600, y: 600, nome: "Orc", barra: "ate_a_metade" });
  t("7. e a mais ninguém, nem ao espectador", [(await idsDe(U.J1)).includes("orc"), (await idsDe(U.J3)).includes("orc"), (await idsDe(U.E)).includes("orc")], [false, false, false]);
  t("7. a visão da delegada soma para ele: o lado esquerdo abre", (await blocosDe(U.J2)).includes(0) && (await midiasDe(U.J2)).includes(0), true);
  await previaIgual("7. delegada", TODOS);
  await mudou(() => encerrar("orc"));
  t("7. revogar: na hora, antes do projetor, nem o token, nem a área, nem o bloco", [(await idsDe(U.J2)).includes("orc"), await areaDe(U.J2), await blocosDe(U.J2), await midiasDe(U.J2)], [false, null, [], []]);
  await relogio.avancar(200);
  const depois = await areaDe(U.J2);
  t("7. o projetor devolve só o que é dele", [await idsDe(U.J2), await blocosDe(U.J2)], [["pj2", "urso"], [2, 3, 9, 10, 11, 18, 19, 26, 27]]);
  t("7. e a memória é a que ele tinha antes da delegação (o bloco 9 é o que ele viu pela porta)", depois.memoria, antesDaDelegada);
  t("7. e a memória da delegação não volta", J(ordenar(depois)), J(ordenar((await previaDe(U.J2, "p1")).area)));
}
{
  const n = m1.rede.lotes().length;
  await comProjetor(() => linhas(U.M, "select public.remover_membro($1,$2)", [S, U.J3]));
  t("7. removido: a memória dela sai do banco", (await su("select 1 from public.sala_memorias where sala_id = $1 and conta = $2", [S, U.J3])).length, 0);
  t("7. removido: a conta não lê mais nada", await tudoDe(U.J3), J([[], null, null, [], []]));
  t("7. e nenhum lote leva a conta removida", m1.rede.lotes().slice(n).some((l) => l.args.p_lote.some((i) => i.conta === U.J3)), false);
  t("7. o removido não ouve o tópico velho", (await linhas(U.J3, "select sala_interno.pode_ouvir($1) as r", ["sala:" + S + ":p:" + U.J3 + ":" + await epocaDe(U.J3)]))[0].r, false);
}
{
  // Um lote calculado antes de a conta perder o acesso não a devolve: a época não bate.
  m1.rede.antes = async (nome) => {
    if (nome !== "gravar_vistas") return;
    m1.rede.antes = null;
    await su("update public.sala_membros set epoca_vista = epoca_vista + 1 where sala_id = $1 and conta = $2", [S, U.J2]);
  };
  const n = m1.rede.lotes().length;
  await comProjetor(() => colocar("urso", 1700, 1600), 400);
  const lotes = m1.rede.lotes().slice(n);
  t("7. época velha: só ela volta recusada", lotes[0].resposta?.recusadas?.map((x) => x.conta), [U.J2]);
  t("7. e o ciclo seguinte grava na época de agora", [lotes.length > 1, (await tokensDe(U.J2)).find((x) => x.combatente === "urso")?.y], [true, 1600]);
}
await previaIgual("7", [TODOS[0], TODOS[1], TODOS[3]]);

/* ================================================================ 8. o encaixe da máscara e a conta que passa do limite */

{
  const n = Number((await su("select octet_length($1::jsonb::text) as n", [J(m1.rede.lotes()[0].args.p_lote[0].area)]))[0].n);
  t("8. a medida do cliente é a do banco (jsonb)", P.bytesNoBanco(m1.rede.lotes()[0].args.p_lote[0].area), n);
}
m1.projetor.desligar();
c1.projetor.desligar();
await vencer();
{
  const vistos = [];
  const todos = await blocosDe(U.J1);
  let modo = "tirar";
  const mascara = {
    async preparar(ctx) {
      if (ctx.conta === U.J1) vistos.push(Object.keys(ctx).sort().join(","));
      if (modo === "falhar" && ctx.conta === U.J1) throw new Error("sem canvas");
      if (modo === "porão" && ctx.conta === U.E && ctx.piso === "p2") throw new Error("sem canvas");
      if (modo === "gigante" && ctx.conta === U.J1) return { area: { ...ctx.vista.area, poligono: [Array.from({ length: 4000 }, (_, i) => [i, (i * 7) % 2000])] } };
      if (modo === "somar" && ctx.conta === U.J1) return { blocos: [...ctx.vista.blocos, 40] };
      return ctx.conta === U.J1 ? { blocos: ctx.vista.blocos.filter((b) => b !== 0) } : {};
    },
    gravadas: [],
    gravada({ conta, item }) { this.gravadas.push([conta, item.piso]); },
    desligar() { this.fora = true; },
  };
  const m = await projetorDe(U.M, { armazem: m1.armazem, mascara });
  m.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(400);
  t("8. a máscara recebe o que precisa", vistos[0], "cena,conta,epoca,grade,papel,piso,salaId,vista");
  t("8. o bloco que a máscara segurou não é concedido", [todos.includes(0), await blocosDe(U.J1)], [true, todos.filter((b) => b !== 0)]);
  t("8. e ela sabe o que foi gravado", mascara.gravadas.some(([c, p]) => c === U.J1 && p === "p1"), true);
  modo = "somar";
  m.projetor.pedir({ tudo: true });
  await relogio.avancar(200);
  t("8. a máscara não acrescenta bloco que a vista não tem", await blocosDe(U.J1), todos);
  modo = "falhar";
  const antes = await tudoDe(U.J1);
  await comProjetor(() => colocar("lobo", 400, 1500));
  t("8. a máscara que falha não grava nada daquela conta", [J((await tokensDe(U.J1)).find((x) => x.combatente === "lobo")?.x), (await tokensDe(U.E)).find((x) => x.combatente === "lobo")?.x], ["300", 400]);
  t("8. a área e os blocos dela ficam como estavam", J(JSON.parse(await tudoDe(U.J1)).slice(1)), J(JSON.parse(antes).slice(1)));
  t("8. e o Mestre é avisado, só dela", m.projetor.ler().contas, [{ conta: U.J1, nome: "Lia", aviso: "Vista Não Atualizada" }]);
  modo = "porão";
  m.projetor.pedir({ tudo: true });
  await comProjetor(() => colocar("lobo", 410, 1500));
  t("8. tudo ou nada por conta: o piso que falha segura o outro", [(await tokensDe(U.E)).find((x) => x.combatente === "lobo")?.x, (await tokensDe(U.J1)).find((x) => x.combatente === "lobo")?.x, m.projetor.ler().contas.map((c) => c.conta)],
    [400, 410, [U.E]]);
  modo = "gigante";
  await comProjetor(() => colocar("lobo", 420, 1500));
  t("8. a vista acima do limite segura só a conta dela", [m.projetor.ler().contas, (await tokensDe(U.E)).find((x) => x.combatente === "lobo")?.x],
    [[{ conta: U.J1, nome: "Lia", aviso: "Vista Acima do Limite" }], 420]);
  modo = "nada";
  await comProjetor(() => colocar("lobo", 300, 1500));
  t("8. passou: grava e o aviso some", [m.projetor.ler().contas, (await tokensDe(U.J1)).find((x) => x.combatente === "lobo")?.x], [[], 300]);
  m.projetor.desligar();
  t("8. a máscara é desligada junto", mascara.fora, true);
}

/* ================================================================ 9. sem Mestre, de novo: agora com vista já entregue */

{
  await relogio.avancar(20_000);
  const antes = { lia: await tudoDe(U.J1), rui: await tudoDe(U.J2), e: await tudoDe(U.E) };
  // Com o mandato ainda gravado no banco, e depois de vencido: ninguém grava.
  await su("update public.sala_cenas set versao = versao where sala_id = $1", [S]);
  await colocar("orc", 1600, 600);
  await colocar("lobo", 1500, 1500);
  await relogio.avancar(60_000);
  t("9. sem projetor: a área e os blocos de todos ficam parados", [J(JSON.parse(await tudoDe(U.J1)).slice(1)) === J(JSON.parse(antes.lia).slice(1)), J(JSON.parse(await tudoDe(U.J2)).slice(1)) === J(JSON.parse(antes.rui).slice(1))], [true, true]);
  t("9. e nenhum token novo aparece a ninguém", [(await idsDe(U.J1)).filter((x) => !JSON.parse(antes.lia)[0].some((y) => y.combatente === x)),
    (await idsDe(U.J2)).filter((x) => !JSON.parse(antes.rui)[0].some((y) => y.combatente === x)), (await idsDe(U.E)).filter((x) => !JSON.parse(antes.e)[0].some((y) => y.combatente === x))], [[], [], []]);
  await colocar("lobo", 300, 1500);
  await colocar("orc", 600, 600);
  // Perder o acesso não depende de Mestre com o projetor ligado.
  await vencer();
  const comDelegada = await projetorDe(U.M, { armazem: m1.armazem });
  comDelegada.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(400);
  await comProjetor(() => delegar("orc", U.J2));
  t("9. a Oculta delegada de novo", (await idsDe(U.J2)).includes("orc"), true);
  comDelegada.projetor.desligar();
  await encerrar("orc");
  t("9. revogar sem projetor nenhum: a conta perde tudo do outro lado na hora", [(await idsDe(U.J2)).includes("orc"), await areaDe(U.J2), await blocosDe(U.J2), await midiasDe(U.J2)], [false, null, [], []]);
}

/* ================================================================ 9b. as duas memórias (A11) e quem assume (A33) */

{
  const memoriaDe1 = async (conta, piso = "p1") => (await su("select memoria, portas, propria from public.sala_memorias where sala_id = $1 and conta = $2 and cena_id = 'c1' and piso = $3", [S, conta, piso]))[0] ?? null;
  const celulas = (m) => (m?.faixas ?? []).reduce((n, [, a, b]) => n + b - a + 1, 0);
  const abrir = async (conta) => {
    await vencer();
    const x = await projetorDe(conta);
    x.projetor.receber(localDaTela((await atual()).documento));
    await relogio.avancar(400);
    return x;
  };
  const um = await abrir(U.M);
  const dela = (await areaDe(U.J1)).memoria;
  const guardada = await memoriaDe1(U.J1);
  t("9b. o que Lia lembra está no banco, com a própria à parte", [guardada.memoria, guardada.propria.memoria], [dela, dela]);
  t("9b. só os Mestres leem", [(await linhas(U.J1, "select 1 from public.sala_memorias")).length, (await linhas(U.E, "select 1 from public.sala_memorias")).length,
    (await linhas(U.C, "select 1 from public.sala_memorias where sala_id = $1", [S])).length > 0, /permission denied/.test((await como(U.M, "delete from public.sala_memorias")).erro ?? "")], [0, 0, true, true]);
  t("9b. e a área que Lia recebe não diz o que é só dela", Object.keys(await areaDe(U.J1)).sort(), ["elementos", "memoria", "poligono", "regrasDeMovimento"]);

  await comProjetor(() => delegar("urso", U.J1));
  const comUrso = await memoriaDe1(U.J1);
  t("9b. com a delegada, o total cresce e a própria não", [celulas(comUrso.memoria) > celulas(dela), comUrso.propria.memoria], [true, dela]);
  // Outro Mestre assume, sem nada no aparelho.
  um.projetor.desligar();
  const dois = await abrir(U.C);
  t("9b. quem assume não perde o explorado", [dois.projetor.ler().fase, (await areaDe(U.J1)).memoria], ["conduzindo", comUrso.memoria]);
  // Lia desce ao porão, e a delegação acaba com ela lá. O urso segue no térreo, então o piso segue dela até o fim.
  await comProjetor(() => colocar("pj1", 300, 300, "p2"));
  await comProjetor(() => encerrar("urso"));
  t("9b. fim da delegação: no térreo sobra só o que ela viu com o próprio personagem", (await memoriaDe1(U.J1)).memoria, dela);
  t("9b. o porão ela conhece pelo próprio personagem", celulas((await memoriaDe1(U.J1, "p2"))?.memoria) > 0, true);
  await comProjetor(() => colocar("pj1", 300, 300));
  t("9b. de volta ao térreo, a vista traz a própria e nada do urso", (await areaDe(U.J1)).memoria, dela);

  // Visão Compartilhada: o mesmo corte.
  const doRui = (await areaDe(U.J2)).memoria;
  await comProjetor(() => lance((d) => ({ ...d, regras: { ...d.regras, visao: { compartilhadaEntreJogadores: true } } })));
  t("9b. Visão Compartilhada: os dois lembram o mapa inteiro", [celulas((await areaDe(U.J1)).memoria), celulas((await areaDe(U.J2)).memoria)], [1024, 1024]);
  await comProjetor(() => lance((d) => ({ ...d, regras: { modo: "livre", excecoes: {} } })));
  t("9b. desligada: cada um fica com o seu", [(await areaDe(U.J1)).memoria, (await areaDe(U.J2)).memoria], [dela, doRui]);

  // As regras do movimento chegam com a área (A35), e só as duas.
  await comProjetor(() => lance((d) => ({ ...d, regras: { ...d.regras, mesa: { movimento: { diagonal: "alternada", limitar: "automatico", armas: "armada" } } } })));
  t("9b. a Diagonal e o Limitar da mesa chegam ao jogador", (await areaDe(U.J1)).regrasDeMovimento, { diagonal: "alternada", limitarAoDeslocamento: "automatico" });
  await comProjetor(() => lance((d) => ({ ...d, regras: { modo: "livre", excecoes: {} } })));
  t("9b. sem a regra, os padrões", (await areaDe(U.J1)).regrasDeMovimento, { diagonal: "chebyshev", limitarAoDeslocamento: "nao" });
  dois.projetor.desligar();

  // O projetor de build anterior não manda a lembrança: a própria fica como estava, e as portas vêm da área.
  await vencer();
  await r0(U.M, "assumir_projetor", [S, "velho", 1]);
  const area = await areaDe(U.J1);
  const item = { conta: U.J1, cenaId: "c1", piso: "p1", epoca: await epocaDe(U.J1), area: { ...area, memoria: { celulaPx: 64, faixas: [[0, 0, 31]] } }, tokens: [], blocos: [] };
  t("9b. a gravação do build anterior passa", (await r0(U.M, "gravar_vistas", [S, "velho", await versaoCanonica(), J([item])]))?.gravadas, 1);
  t("9b. e não mexe na própria", [(await memoriaDe1(U.J1)).memoria.faixas, (await memoriaDe1(U.J1)).propria.memoria], [[[0, 0, 31]], dela]);
  t("9b. lembrança malformada não entra", await r0(U.M, "gravar_vistas", [S, "velho", await versaoCanonica(), J([{ ...item, lembranca: { portas: {} } }])]), "Operação Inválida");
  t("9b. nem a grande demais", await r0(U.M, "gravar_vistas", [S, "velho", await versaoCanonica(), J([{ ...item, lembranca: { portas: [], propria: { x: "a".repeat(163840) } } }])]), "Operação Grande Demais");
  await r0(U.M, "gravar_vistas", [S, "velho", await versaoCanonica(), J([{ ...item, area, lembranca: { portas: guardada.portas, propria: guardada.propria } }])]);

  // A própria vira a memória inteira no corte. A que não cabe não pode segurar a revogação.
  const picotada = { celulaPx: 1, faixas: Array.from({ length: 2600 }, (_, i) => [i, 10, 10]) };
  for (const [nome, propria, recusa] of [["a memória própria grande demais", { memoria: picotada, portas: [] }, "Operação Grande Demais"],
    ["as portas próprias que não são lista", { memoria: null, portas: {} }, "Operação Inválida"], ["a memória própria que não é objeto", { memoria: [], portas: [] }, "Operação Inválida"]]) {
    t(`9b. ${nome} não entra`, await r0(U.M, "gravar_vistas", [S, "velho", await versaoCanonica(), J([{ ...item, lembranca: { portas: [], propria } }])]), recusa);
  }
  for (const propria of [{ memoria: picotada, portas: [] }, { memoria: null, portas: {} }]) {
    await delegar("urso", U.J1);
    await su("update public.sala_memorias set propria = $3 where sala_id = $1 and conta = $2 and piso = 'p1'", [S, U.J1, J(propria)]);
    t("9b. com a própria que não cabe, a delegação acaba do mesmo jeito", (await encerrar("urso"))?.encerrada, true);
    t("9b. e aquele piso é esquecido", await memoriaDe1(U.J1), null);
    await r0(U.M, "gravar_vistas", [S, "velho", await versaoCanonica(), J([{ ...item, area, epoca: await epocaDe(U.J1), lembranca: { portas: guardada.portas, propria: guardada.propria } }])]);
  }

  // Reaplicar o arquivo não perde nada, e a Sala de antes da tabela ganha a memória a partir da área.
  const sql = readFileSync(new URL("./salas.sql", import.meta.url), "utf8");
  const todas = async () => J(await su("select conta, piso, memoria, portas, propria from public.sala_memorias where sala_id = $1 order by 1, 2", [S]));
  const antes = await todas();
  await db.exec(sql);
  t("9b. reaplicar o SQL não mexe na memória", await todas(), antes);
  await su("delete from public.sala_memorias where sala_id = $1 and conta = $2", [S, U.J1]);
  await db.exec(sql);
  t("9b. a Sala de antes da tabela: o total vem da área, e a própria não se sabe", [(await memoriaDe1(U.J1)).memoria, (await memoriaDe1(U.J1)).propria], [dela, null]);
  await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true");
  // Sem saber o que é próprio, o fim da delegação esquece tudo, como antes.
  await delegar("urso", U.J1);
  await encerrar("urso");
  t("9b. própria desconhecida: esquece tudo", await memoriaDe1(U.J1), null);
}

/* ================================================================ 10. troca de mandato entre aparelhos */

{
  await vencer();
  const a = await projetorDe(U.M, { armazem: m1.armazem });
  a.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(400);
  await comProjetor(() => mover(U.J1, "pj1", 300, 320));
  const blocosDaLia = await blocosDe(U.J1);
  t("10. o Mestre conduz, com os blocos", [a.projetor.ler().fase, blocosDaLia.length >= 8], ["conduzindo", true]);
  const memoriaDaLia = J((await areaDe(U.J1)).memoria);
  // O co-Mestre assume com o do outro vencido. O aparelho dele não tem a imagem.
  const b = await projetorDe(U.C, { lerManifestos: async () => ({}) });
  b.projetor.receber(localDaTela((await atual()).documento));
  a.rede.fora = true;
  await vencer();
  await relogio.avancar(12_000);
  t("10. sem rede, o primeiro perde o mandato e diz", a.projetor.ler().fase, "semConexao");
  t("10. vencido, o co-Mestre assume", b.projetor.ler().fase, "conduzindo");
  t("10. sem a imagem no aparelho: nenhum bloco, e o Mestre é avisado", [await blocosDe(U.J1), b.projetor.ler().semImagem], [[], true]);
  t("10. os tokens seguem certos", await idsDe(U.J1), ["lobo", "pj1"]);
  // A rede volta, e o primeiro reassume: o que ele tinha mandado antes não vale mais como igual.
  a.rede.fora = false;
  b.projetor.desligar();
  await vencer();
  await relogio.avancar(40_000);
  t("10. o primeiro reassume e regrava tudo, com os blocos", [a.projetor.ler().fase, await blocosDe(U.J1)], ["conduzindo", blocosDaLia]);
  t("10. a memória de Lia passou pela troca", J((await areaDe(U.J1)).memoria), memoriaDaLia);
  // Recarregar a página: aparelho novo, a mesma cópia guardada.
  a.projetor.desligar();
  await vencer();
  const recarregado = await projetorDe(U.M, { armazem: a.armazem });
  recarregado.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(400);
  t("10. recarregar não perde a memória", J((await areaDe(U.J1)).memoria), memoriaDaLia);
  t("10. nada do que os jogadores exploraram fica no aparelho", a.armazem.m.size, 0);
  // A resposta da gravação se perde depois de o banco gravar: manda de novo e segue.
  recarregado.rede.depois = async (nome) => { if (nome === "gravar_vistas") { recarregado.rede.depois = null; throw new ErroDaSala("Sem Conexão", { rede: true }); } };
  const n = recarregado.rede.lotes().length;
  await comProjetor(() => mover(U.J1, "pj1", 300, 300), 1_500);
  t("10. resposta perdida: repete e a linha fica certa", [recarregado.rede.lotes().length - n, (await tokensDe(U.J1)).find((x) => x.combatente === "pj1")?.y], [2, 300]);
  // Duas abas do mesmo Mestre: ids de aparelho diferentes, uma só conduz.
  const outraAba = await projetorDe(U.M);
  outraAba.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(5_000);
  t("10. duas abas do mesmo Mestre: uma conduz, a outra espera", [recarregado.projetor.aparelho !== outraAba.projetor.aparelho, recarregado.projetor.ler().fase, outraAba.projetor.ler().fase], [true, "conduzindo", "reserva"]);
  outraAba.projetor.desligar();
  recarregado.projetor.desligar();
}

/* ================================================================ 11. algoritmo velho, mapa desligado, rebaixado e Sala fechada */

{
  await vencer();
  const novo = await projetorDe(U.M, { armazem: m1.armazem });
  novo.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(400);
  await su("update sala_interno.tetos set vtt_mapa = false");
  await relogio.avancar(4_100);
  t("11. mapa desligado: para calado", [novo.projetor.ler().fase, novo.projetor.ler().aviso], ["mapaDesligado", null]);
  await su("update sala_interno.tetos set vtt_mapa = true");
  await relogio.avancar(31_000);
  t("11. religado: volta sozinho", novo.projetor.ler().fase, "conduzindo");

  await su("update sala_interno.tetos set versao_minima_projetor = 2");
  await relogio.avancar(4_100);
  t("11. algoritmo velho: a renovação recusa, para e pede a página nova", [novo.projetor.ler().fase, novo.projetor.ler().aviso], ["parado", "Atualize a Página"]);
  const chamadas = novo.rede.chamadas.length;
  await vencer();
  await mudou(() => mover(U.J1, "pj1", 340, 340));
  const antes = await fotografia();
  const velho = await projetorDe(U.C);
  velho.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(30_000);
  t("11. o parado não chama mais nada, e o que abre agora nem assume", [novo.rede.chamadas.length - chamadas, velho.projetor.ler().aviso, velho.rede.lotes().length], [0, "Atualize a Página", 0]);
  t("11. nada foi gravado pelo algoritmo velho", await fotografia() === antes, true);
  await su("update sala_interno.tetos set versao_minima_projetor = 1");
  novo.projetor.desligar();
  velho.projetor.desligar();
}
{
  const co = await projetorDe(U.C);
  co.projetor.receber(localDaTela((await atual()).documento));
  await relogio.avancar(400);
  t("11. o co-Mestre conduz", co.projetor.ler().fase, "conduzindo");
  const topicoVelho = co.rede.canais.at(-1).topico;
  await linhas(U.M, "select public.promover_mestre($1,$2,false)", [S, U.C]);
  const versao = await versaoCanonica();
  t("11. rebaixado: o banco recusa a gravação dele na hora", await r0(U.C, "gravar_vistas", [S, co.projetor.aparelho, versao, "[]"]), "Sem Permissão");
  await relogio.avancar(4_200);
  t("11. e o projetor dele para", co.projetor.ler().fase, "parado");
  t("11. sem o tópico velho", (await linhas(U.C, "select sala_interno.pode_ouvir($1) as r", [topicoVelho]))[0].r, false);
  t("11. nem as tabelas de Mestre", [(await linhas(U.C, "select 1 from public.sala_encontro")).length, (await linhas(U.C, "select 1 from public.sala_tokens")).length], [0, 0]);
  const m = await projetorDe(U.M, { armazem: m1.armazem });
  m.projetor.receber(localDaTela((await atual()).documento));
  await vencer();
  await relogio.avancar(5_000);
  await linhas(U.M, "select public.fechar_sala($1)", [S]);
  await relogio.avancar(5_000);
  t("11. Sala fechada: para sem aviso e apaga a cópia guardada", [m.projetor.ler().fase, m.projetor.ler().aviso, m1.armazem.m.size], ["parado", null, 0]);
}

/* ================================================================ 12. o SQL do roteiro do cabeçalho */

{
  const cabecalho = readFileSync(new URL(import.meta.url), "utf8").replaceAll("\r\n", "\n").split("*/")[0];
  const bloco = (nome) => {
    const [, sql] = new RegExp("\\[SQL " + nome + "\\]\\n([\\s\\S]*?)\\[fim\\]").exec(cabecalho) ?? [];
    return sql.replaceAll("CODIGO", nova.codigo).replaceAll("NOME_J", "Lia").replaceAll("NOME_K", "Rui");
  };
  const [nova] = await linhas(U.M, "select * from public.criar_sala('site','abcd','Roteiro',2)");
  const R = nova.sala_id;
  await r0(U.M, "gravar_encontro", [R, J({ opId: op(), esperado: { versao: 0 }, documento: { ...documento0, combatentes: [criatura("cl", "Lobo", "nome"), criatura("co", "Orc", "oculta")] } })]);
  for (const c of [U.J1, U.J2]) await linhas(c, "select * from public.entrar_na_sala($1,'abcd','jogador')", [nova.codigo]);
  for (const [c, id, nome] of [[U.J1, "r1", "Lia"], [U.J2, "r2", "Rui"]]) {
    const a = argumentosDeTrazer({ op: op(), combatente: id, nome, rolagem: { natural: 11, mod: 1, total: 12 } });
    await r0(c, "trazer_personagem", [R, a.op, a.combatente, J(a.fichaRef), a.nome, J(a.iniciativa)]);
  }
  const rodarBloco = async (nome) => { try { await db.exec(bloco(nome)); } catch (e) { bad.push("12. [SQL " + nome + "]: " + e.message); await db.exec("rollback").catch(() => {}); } };
  const nomes = async (c) => (await linhas(c, "select nome from public.sala_vista_tokens where sala_id = $1 and x is not null order by nome", [R])).map((x) => x.nome);
  const lados = async (c) => {
    const a = (await linhas(c, "select area from public.sala_vista_area where sala_id = $1", [R]))[0]?.area;
    const xs = (a?.poligono ?? []).flat().map((p) => p[0]);
    return a ? [Math.min(...xs), Math.max(...xs)] : null;
  };
  const m = await projetorDe(U.M, { salaId: R, epoca: 1 });
  const doc = (await su("select documento from public.sala_encontro where sala_id = $1", [R]))[0].documento;
  m.projetor.receber(localDaTela(doc, {}));
  const depoisDe = async (nome) => { await rodarBloco(nome); await relogio.avancar(4_500); };
  await depoisDe("montar");
  t("12. montada: Lia e Rui como o passo 5 diz", [await nomes(U.J1), await lados(U.J1), await nomes(U.J2), await lados(U.J2)], [["Lia", "Lobo"], [0, 1024], ["Rui"], [1024, 2048]]);
  await depoisDe("mover");
  t("12. movido: o passo 7", [await nomes(U.J1), await nomes(U.J2)], [["Lia"], ["Lobo", "Rui"]]);
  await depoisDe("delegar");
  t("12. delegado: o passo 10", [await nomes(U.J1), await nomes(U.J2), await lados(U.J2)], [["Lia"], ["Lia", "Lobo", "Orc", "Rui"], [0, 2048]]);
  m.projetor.desligar();
  await rodarBloco("revogar");
  t("12. revogado sem Mestre: o passo 11", [await nomes(U.J2), await lados(U.J2)], [["Rui"], null]);
  // Do passo 12 em diante, com as colunas que tokens() e area() pedem.
  const tokensDoPasso3 = async (c, sala = R) => (await como(c, "select combatente, nome, x, y, barra from public.sala_vista_tokens where sala_id = $1 and x is not null order by nome", [sala])).rows.map((x) => x.nome);
  const areaDoPasso3 = async (c, sala = R) => (await como(c, "select cena_id, piso, area->'poligono' as poligono from public.sala_vista_area where sala_id = $1 and area is not null", [sala])).rows.length;
  await su("update public.sala_projetor set vence_em = now() - interval '1 second' where sala_id = $1", [R]);
  const m2 = await projetorDe(U.M, { salaId: R, epoca: 1 });
  m2.projetor.receber(localDaTela(doc, {}));
  await relogio.avancar(4_500);
  t("12. o Mestre voltou: só o lado de K", [await tokensDoPasso3(U.J2), await areaDoPasso3(U.J2)], [["Lobo", "Rui"], 1]);
  await r0(U.M, "promover_mestre", [R, U.J2, true]);
  await relogio.avancar(4_500);
  t("12. promovido a Mestre: a vista para no que ele já via, o passo 12", [await tokensDoPasso3(U.J2), await areaDoPasso3(U.J2)], [["Lobo", "Rui"], 1]);
  await r0(U.M, "promover_mestre", [R, U.J2, false]);
  t("12. tirado de Mestre: na hora só o próprio token, sem área", [await tokensDoPasso3(U.J2), await areaDoPasso3(U.J2)], [["Rui"], 0]);
  await relogio.avancar(4_500);
  t("12. tirado de Mestre: a vista do personagem volta, o passo 13", [await tokensDoPasso3(U.J2), await areaDoPasso3(U.J2)], [["Lobo", "Rui"], 1]);
  await r0(U.M, "remover_membro", [R, U.J2]);
  t("12. removido, na hora e com o mesmo login: o passo 16", [await tokensDoPasso3(U.J2), await areaDoPasso3(U.J2)], [[], 0]);
  t("12. e a entrada recusa", (await linhas(U.J2, "select * from public.entrar_na_sala($1,'abcd','espectador')", [nova.codigo]))[0].erro, "Removido da Sala");
  m2.projetor.desligar();

  const [outra] = await linhas(U.M, "select * from public.criar_sala('site','abcd','Roteiro 2',2)");
  await r0(U.M, "gravar_encontro", [outra.sala_id, J({ opId: op(), esperado: { versao: 0 }, documento: { ...documento0, combatentes: [criatura("cl", "Lobo", "nome"), criatura("co", "Orc", "oculta")] } })]);
  await linhas(U.J1, "select * from public.entrar_na_sala($1,'abcd','jogador')", [outra.codigo]);
  await linhas(U.J2, "select * from public.entrar_na_sala($1,'abcd','espectador')", [outra.codigo]);
  const lia = argumentosDeTrazer({ op: op(), combatente: "s1", nome: "Lia", rolagem: { natural: 11, mod: 1, total: 12 } });
  await r0(U.J1, "trazer_personagem", [outra.sala_id, lia.op, lia.combatente, J(lia.fichaRef), lia.nome, J(lia.iniciativa)]);
  const m3 = await projetorDe(U.M, { salaId: outra.sala_id, epoca: 1 });
  m3.projetor.receber(localDaTela((await su("select documento from public.sala_encontro where sala_id = $1", [outra.sala_id]))[0].documento, {}));
  await db.exec(bloco("montar").replaceAll(nova.codigo, outra.codigo));
  await relogio.avancar(4_500);
  t("12. o espectador da segunda Sala: o passo 18", [await tokensDoPasso3(U.J2, outra.sala_id), await areaDoPasso3(U.J2, outra.sala_id)], [["Lia", "Lobo"], 1]);
  m3.projetor.desligar();
}

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.error(`${bad.length} FALHA(S) de ${ok + bad.length}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} CASOS DA PROVA PASSARAM`);
process.exit(0);

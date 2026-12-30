/* PROVA DO LANCE E COMPATIBILIDADE COM O BUILD ANTERIOR (VTT dos Encontros, tarefa T-56, entrega E-29, 2026-12-20).
   Plano v1.2, seções 4.3, 4.5 e 4.6, contratos C-15 e C-18. Moldes: supabase/prova-vtt-pglite.mjs (T-28) e o bloco PGlite
   de asserts/t-sala-co-mestre.mjs (T-31).

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o caminho do `dist`:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-lance-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   Precisa do git: o build anterior sai de `git show`. REV_ANTERIOR no ambiente troca o commit. O padrão é 4259477, o
   último do origin/main antes do primeiro commit do VTT. O cliente da Sala dele é o mesmo até 0760905, o pai do piso
   T-67 (só o sala-projecao.js, puro, mudou no meio).

   O QUE ELA PROVA, num Postgres de verdade (PGlite) com o supabase/salas.sql rodado duas vezes, sem rede:
     0. uma sobrecarga só de cada RPC que o build anterior e o novo chamam (duas dariam PGRST203 no PostgREST) e as travas
        de linha do lance (`abrir()` e `gravar_encontro` com `for update`);
     1. o build anterior: as 19 RPCs do sala-rede.js dele, pelos mesmos nomes de argumento, resolvidas como o PostgREST
        resolve, e o cliente da Sala dele (sala-cliente.js tirado do git) conduzindo uma Sala do modelo 1 inteira com o
        interruptor do modelo em 2. As RPCs novas recusam com Modelo Errado, e o modelo de uma Sala aberta não muda;
     2. o build novo: só com `dev_vtt` e com o interruptor em 2 a Sala nasce no modelo 2, e o aparelho guarda só
        `{ id, codigo, modelo }`, sem o segredo que o build anterior procura para publicar;
     3. o lance cru (C-18) com duas contas de Mestre: os dois esperam a mesma versão, o primeiro grava, o segundo recebe
        Versão Mudou com a versão de agora, e a vez, a sessão, o Registro, a ordem, o resumo, o canônico e o registro de
        lances andam UMA vez. Lance repetido devolve o gravado a qualquer Mestre, mesmo depois de outro lance. A sessão
        mudada e uma falha no meio da transação não deixam nada pela metade (fotografia de nove tabelas antes e depois).
        Com `vtt_mapa` desligado o lance segue e as RPCs do mapa recusam com Mapa Desligado;
     4. o cliente de verdade (sala-lance.js) contra o banco: dois Mestres juntos, resposta perdida depois de gravar,
        pedido perdido antes de gravar (com e sem o outro Mestre avançar no meio), a queda longa (Onda 7: a fila PARA no
        lance com Sem Conexão, guarda o corpo em `sala_cache_v1:<sala>:fila`, e a volta manda o MESMO corpo com o MESMO
        `opId`), a recarga no meio (não gravado, gravado, turno já passado pelo outro, versão mudada, outra conta) e a
        troca de aparelho (o aparelho novo lê tudo do banco e conduz, o velho recebe Turno Já Passou no fluxo e tem a
        montagem refeita);
     4b. a reação pela Sala (C-15, sala-reacoes.js): o `emitir` ao tópico pessoal do controlador na época dele, a resposta
        pelo `gravar_operacao` com `controla`, sem duplicar, lida pelo Mestre sem gastar, e o `vtt_mapa` desligado com a
        Sala aberta (a concessão de bloco já gravada não abre mais a mídia ao jogador, o Mestre segue lendo, o lance segue);
     5. o build anterior numa Sala do modelo 2: entra com `versao_minima_cliente` em 0, lê, e cada escrita de estrutura
        recebe Atualize a Página sem mudar nada. A sessão segue por versão e não passa por cima do lance. Com o interruptor
        em 1 o Mestre e o co-Mestre de build anterior recebem Atualize a Página ao entrar, o build novo (com ou sem
        `dev_vtt`, que manda `p_build` sempre) e o jogador de build anterior entram, o build do piso T-67 sem `dev_vtt`
        (REV_PISO, padrão 4afb3d5) não manda `p_build` e é barrado, e o jogador de build anterior segue lendo a vez, a
        Oculta escondida e o fechamento.

   O QUE ELA NÃO PROVA (espera o roteiro abaixo): duas conexões de verdade ao mesmo tempo (o PGlite tem um processo só e
   enfileira as transações, então aqui os dois lances são intercalados no pior ponto, depois de os dois lerem e antes de
   qualquer um gravar, e a espera na trava de linha fica para o Postgres do projeto), o tempo real, o PostgREST e o
   login de verdade, a tela e a aba Rede de cada aparelho, e o deploy do build anterior.

   ============================================================================================================
   ROTEIRO NO PROJETO REAL (o autor roda numa Sala de teste, etapa V3 da seção 4.8)
   ============================================================================================================

   Contas e aparelhos: A (Mestre que cria a Sala), B (co-Mestre), J (jogador). A1 e A2 são dois navegadores (ou dois
   perfis) logados na conta A. F é um celular de verdade (dados móveis, não o Wi-Fi do computador) logado na conta B.
   Três builds (Vercel, Deployments, filtrar pelo commit, Visit, ou um build local servido num endereço que o login
   aceita):
     V  o build anterior ao VTT, commit 0760905 (o cliente da Sala é o mesmo do 4259477);
     T  o piso T-67, commit 4afb3d5 (o de produção até esta entrega subir): o `p_build` só vai com `dev_vtt`;
     N  o build desta entrega (Onda 7): manda `p_build` sempre e tem a fila sem rede. Antes do push, use o deploy de
        Preview da Vercel do commit; depois do push, é o de produção.
   Antes, confira em Supabase, Authentication, URL Configuration, se os endereços de V, T e do Preview de N estão nos
   Redirect URLs: sem isso o login com Google ou Discord volta para o domínio de produção. Se precisar acrescentar,
   tire depois.

   -1. Cole o supabase/salas.sql inteiro no SQL Editor e rode (Run), duas vezes. Nesta entrega mudaram o
      `publicar_resumo` (no modelo 2 publica quem controla o combatente com Mover e Agir, e o corte é o do VTT) e o
      `sala_interno.pode_ler_midia` (com `vtt_mapa` desligado só o Mestre lê a mídia). Nenhuma tabela nova.

   0. SQL Editor, só leitura, e anote os valores:
        select modelo_maximo_salas_novas, vtt_mapa, versao_minima_cliente from sala_interno.tetos;
        select p.proname, count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in ('ver_sala','criar_sala','entrar_na_sala','minhas_salas',
          'trocar_senha','trancar','remover_membro','promover_mestre','fechar_sala','adicionar_combatente',
          'remover_combatente','definir_visao','definir_dono','publicar_resumo','gravar_ficha','compartilhar_ficha',
          'gravar_estado','gravar_operacao','responder_pedido','gravar_encontro','trazer_personagem',
          'retirar_personagem','segredo_da_sala','recuperar_encontro') group by 1 having count(*) > 1;
      A segunda consulta deve voltar vazia. Depois: update sala_interno.tetos set modelo_maximo_salas_novas = 2,
      versao_minima_cliente = 0; (o `vtt_mapa` fica como está: o lance não depende dele).

   1. Build anterior no modelo 1. Em V, conta A: um Encontro com uma criatura e um marcador, Abrir Sala.
      SQL: select codigo, modelo from public.salas where codigo = '<código>'; deve dar 1.
      Rede de V: `rpc/criar_sala` sem `p_modelo` no corpo, `rpc/entrar_na_sala` sem `p_build`.
      J entra pelo link (em V ou no build novo) e traz o personagem. A: Começar, Próximo Turno duas vezes, um dano.
      J vê a vez andar e a barra mudar. Rede de V: `rpc/gravar_estado` com 2xx a cada virada e nenhum `gravar_encontro`.
      A: Encerrar, Fechar Sala. Os dois recebem o Encontro Finalizado como antes do VTT.

   2. Sala do modelo 2, tudo em N. Em A1, no Console: localStorage.setItem("dev_vtt", "1"), e recarregue (o `dev_vtt`
      só decide em que modelo a Sala NOVA nasce). Um Encontro com uma criatura e dois marcadores, Abrir Sala. SQL:
      modelo = 2. Rede de A1: `criar_sala` com `"p_modelo":2`, `segredo_da_sala`, `gravar_encontro` com
      `"esperado":{"versao":0...}` e `entrar_na_sala` com `"p_build":1`.
      J entra e traz o personagem: Rede de J com `rpc/trazer_personagem`, nunca `adicionar_combatente`.
      B entra como jogador SEM `dev_vtt` (Console: localStorage.getItem("dev_vtt") dá null), A promove B (Controles da
      Sala, Promover a Mestre), B recarrega e vê a tela do Mestre pela interface de sempre dos Encontros (decisão do
      autor de 2026-12-21). Rede de B: `entrar_na_sala` com `"p_build":1` mesmo sem `dev_vtt`, e cada ação de B sai
      como `gravar_encontro`. A2 fica sem `dev_vtt` também.
      J muda a própria Vida na ficha da Sala: A1 e B veem a barra de J mudar (Rede de J: `publicar_resumo` 2xx).

   3. Dois Mestres juntos. A1: Começar. Em A1, DevTools, Rede, bloqueie a URL `*gravar_encontro*` (Request blocking).
      A1: Próximo Turno (a vez anda na tela de A1 enquanto espera). B: Próximo Turno (grava). Desbloqueie em A1 em até 5 s.
      A1: aviso Turno Já Passou e a vez igual à de B. Rede de A1: o reenvio volta 400 com "Versão Mudou", seguido de um
      `select` em `sala_encontro`. SQL antes e depois:
        select e.versao, e.documento->>'ativoId', (select count(*) from public.sala_operacoes o
          where o.sala_id = e.sala_id and o.especie = 'sistema' and o.dados->>'evento' = 'turno') as turnos
        from public.sala_encontro e join public.salas s on s.id = e.sala_id where s.codigo = '<código>';
      `versao` e `turnos` sobem 1 cada. Em J a vez andou uma vez, e a duração de uma condição na criatura desceu uma vez.

   4. Resposta perdida. A1, sem bloqueio: Próximo Turno. Na Rede, botão direito no `gravar_encontro` com 200, Copy, Copy
      as fetch. Cole no Console da mesma aba com .then(r => r.json()).then(console.log) no fim. Deve sair
      { versao: <a mesma da resposta original>, repetido: true }, e a consulta do passo 3 não muda. A tela de nenhum
      aparelho muda.

   5. Troca de aparelho. A2 (dev_vtt ligado, sem nada desta Sala no aparelho) abre /Sala/<código>: a tela do Mestre com
      o mesmo Encontro de A1 e a ficha da criatura abrindo. Rede de A2: `segredo_da_sala` e `select` em `sala_encontro`
      e `sala_fichas`. Em A1, DevTools, Rede, Offline. A2: Próximo Turno (grava). A1, ainda Offline: Próximo Turno e,
      em seguida, renomeie um marcador. Volte A1 para Online em até 5 s. A1: aviso Turno Já Passou, a vez é a de A2, e o
      marcador renomeado aparece em A1, A2 e B. Rede de A1: um `gravar_encontro` 400 "Versão Mudou" e o seguinte 200, com
      o `opId` terminado em `.1`.

   5b. Sem rede de verdade, reenvio e recarga (Onda 7). Só UMA aba desta Sala aberta no perfil de A1 (a outra aba mexe na
      mesma chave e confunde a leitura). Em A1, DevTools, Rede, Offline. A1: Próximo Turno. A vez anda na
      tela de A1 e, em uns 8 s (a primeira tentativa e as três esperas de 0,8, 2 e 5 s), aparece o aviso Sem Conexão com
      a Sala com o botão Tentar de Novo, no topo e também no mapa (se o mapa estiver aberto), que continua usável.
      DevTools, Application, IndexedDB (ou Local Storage): a chave `sala_cache_v1:<id da Sala>:fila` com o `opId` do
      lance (dentro de `itens`, uma entrada por lance em voo) e `pendentes` 0. Ainda Offline, renomeie um marcador: `pendentes` vai a 1 e nada sai na Rede.
      Fechar Sala nesse estado recusa com Sem Conexão e a Sala segue aberta (SQL: status 'aberta').
      Volte para Online: sem clicar nada (o evento `online` solta a fila), a Rede mostra o `gravar_encontro` com o MESMO
      `opId` das tentativas que falharam (compare o corpo), 200, e depois o do nome. O aviso some, a chave some, e a
      consulta do passo 3 sobe `versao` 2 e `turnos` 1.
      Recarga no meio: em A1, Request blocking de `*gravar_encontro*` (não o Offline: a página precisa carregar).
      Próximo Turno, espere o aviso Sem Conexão, anote o `opId` da Rede e recarregue a página com o bloqueio ainda
      ligado. A Sala abre, o lance guardado tenta de novo com o mesmo `opId` e para outra vez em Sem Conexão.
      Desbloqueie e clique Tentar de Novo: 200 com o mesmo `opId`, e a vez andou uma vez só (passo 3).
      Recarga depois do outro Mestre: bloqueie de novo em A1, Próximo Turno, espere Sem Conexão. Em A2: Próximo Turno
      (grava). Recarregue A1 com o bloqueio, desbloqueie e clique Tentar de Novo: A1 recebe Turno Já Passou, nada é
      refeito, e a vez é a de A2. Se houve ação atrás do lance antes da recarga, o aviso é Ações Não Enviadas.

   5c. Celular de verdade. F (conta B, co-Mestre, N) abre /Sala/<código>. Ligue o modo avião. Próximo Turno: em uns 8 s
      o aviso Sem Conexão com a Sala. Desligue o modo avião e deixe a tela acesa: a fila sai sozinha (evento `online`)
      e a vez anda uma vez em A1 e em J. De novo com o modo avião: Próximo Turno, troque para outro aplicativo, desligue
      o modo avião e volte ao navegador: a fila sai ao voltar a aba (evento `visibilitychange`). Se não sair em 10 s,
      Tentar de Novo resolve, e anote o modelo do celular e o navegador.

   6. Build anterior no modelo 2, com versao_minima_cliente em 0. V, conta A, abre /Sala/<código> da Sala do passo 2:
      aviso Encontro Indisponível Neste Aparelho com Controles da Sala, e a ordem e as barras do jeito do jogador. Deixe V
      aberto um minuto durante uma virada em A1: Rede de V sem nenhum `gravar_estado`, `adicionar_combatente`,
      `definir_visao` ou `remover_combatente`, e a `versao` do passo 3 muda só pelas viradas de A1. V, conta J: a ordem,
      a vez e as barras andam. Escolher Fichas com outro personagem: aviso Atualize a Página (Rede: 400 "Atualize a
      Página" em `adicionar_combatente`). Rolar Iniciativa, Encerrar Meu Turno e o chat seguem (Rede: `gravar_operacao`
      200). Em A1, mude a visão de um marcador para Oculta: em V (J) ele some da ordem.
      Agora: update sala_interno.tetos set versao_minima_cliente = 1;
      V, conta A e conta B, recarregam /Sala/<código>: aviso Atualize a Página (Rede: `entrar_na_sala` 200 com
      "erro":"Atualize a Página"). A1 e A2 (N, A2 sem `dev_vtt`) recarregam e entram (Rede: `p_build` 1).
      T, conta B, sem `dev_vtt`, abre /Sala/<código>: Atualize a Página (Rede: `entrar_na_sala` sem `p_build`). Com
      `dev_vtt` ligado em T e recarregado, entra (`p_build` 1). Ou seja, com o mínimo em 1 o piso de volta do modelo 2
      passa a ser N, e T só serve a quem tem `dev_vtt`: decida o mínimo antes de subir N (docs/a-fazer.md).
      V, conta J, recarrega e entra. A aba de V da conta A aberta antes de subir para 1 segue lendo, Trancar a Sala nos
      Controles funciona e nada da luta grava.

   7. Fechamento. A1: Encerrar. B: Fechar Sala. J (em V e no build novo) vê a Sala Fechada.
      Por fim volte versao_minima_cliente ao valor anotado no passo 0 (ou 1, se quiser barrar abas velhas). O
      modelo_maximo_salas_novas pode ficar em 2 durante V3 a V7 (seção 4.8) ou voltar ao anotado.

   Separe no aceite o que este arquivo provou (verde no PGlite) do que só o roteiro mostra: a espera na trava com duas
   conexões, o tempo real, a tela e a aba Rede, o deploy do build anterior e o login nele, o evento `online` e o
   `visibilitychange` num celular de verdade. A reação pela Sala espera a tela do mapa da Sala (T-32) para ter roteiro. */

import { register } from "node:module";
import { IDENTIDADES } from "./prova-apoio.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const dist = process.argv[2] ?? process.env.PGLITE_DIST;
if (!dist) {
  console.error("Uso: node supabase/prova-lance-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
const REV_ANTERIOR = process.env.REV_ANTERIOR ?? "4259477";
const RAIZ = fileURLToPath(new URL("..", import.meta.url));

/* O armazém do aparelho (o `dev_vtt` e o cache da Sala do build anterior). */
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};

const A = new URL("../src/systems/afty/", import.meta.url).href;
const E = A + "encontros/";
const N = new URL("../src/nuvem/", import.meta.url).href;
await import(A + "afty-derive.js");
await import(E + "motores/index.js");
const M = await import(E + "modelo.js");
const L = await import(N + "sala-lance.js");
const SE = await import(N + "sala-encontro.js");
const { ErroDaSala } = await import(N + "sala-rede.js");

const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const SQL = ler("./salas.sql");

let ok = 0;
const bad = [];
process.on("exit", (codigo) => { if (codigo !== 0 && bad.length) console.error(bad.join("\n")); });
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const igual = (a, b) => JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
/* Espera uma condição que a fila cumpre sozinha (as esperas da rede são de mentira, então basta deixar o laço rodar). */
async function ate(cond, voltas = 2000) {
  for (let i = 0; i < voltas; i += 1) {
    if (cond()) return;
    await new Promise((ok) => { setTimeout(ok, 1); });
  }
  throw new Error("a condição não chegou");
}
const t = (nome, real, esp) => {
  if (igual(real, esp)) ok++;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esp)}`);
};
const J = (v) => JSON.stringify(v);
const clone = (v) => JSON.parse(JSON.stringify(v));
const sem = () => Promise.resolve();
const desligaveis = [];

/* ---------------------------------------------------------------- o Supabase de mentira */

const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
${IDENTIDADES}  create function auth.jwt() returns jsonb language sql stable as
    $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  create schema realtime;
  create function realtime.topic() returns text language sql stable as
    $$ select nullif(current_setting('realtime.topic', true), '') $$;
  create table realtime.messages (id bigint generated always as identity primary key, topic text not null,
    extension text not null, event text, payload jsonb, private boolean default true);
  alter table realtime.messages enable row level security;
  create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
  returns void language sql security definer as
    $$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
  grant usage on schema realtime to authenticated;
  grant select, insert on realtime.messages to authenticated;
  grant execute on function realtime.topic() to authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean not null default false,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id),
    name text not null, owner uuid);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated;
  grant select, insert, update on storage.objects to authenticated;
  create publication supabase_realtime;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`);
const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), J: uid("b1"), X: uid("d1") };
await db.query(`insert into auth.users (id, raw_user_meta_data) values
  ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'), ($3, '{"full_name":"Lia"}'), ($4, '{"full_name":"Xis"}')`,
[U.M, U.C, U.J, U.X]);

await db.exec(SQL);
await db.exec(SQL);
ok++;
await db.exec("update sala_interno.tetos set salas_por_mestre = 20");

async function como(conta, sql, params = []) {
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.exec(`set local role ${conta ? "authenticated" : "anon"}`);
      await tx.query("select set_config('request.jwt.claims', $1, true)",
        [conta ? J({ sub: conta, role: "authenticated", is_anonymous: false }) : ""]);
      return (await tx.query(sql, params)).rows;
    });
    return { rows };
  } catch (e) {
    return { erro: e.message, codigo: e.code ?? null, detalhe: e.detail ?? null };
  }
}
const su = async (sql, params = []) => (await db.query(sql, params)).rows;
const erroDe = async (...a) => (await como(...a)).erro ?? null;
const tetos = async (mudanca) => db.exec(`update sala_interno.tetos set ${mudanca}`);

/* ---------------------------------------------------------------- o PostgREST de mentira */

/* Como o PostgREST acha a função: o nome e o conjunto de argumentos com nome. Só valem as sobrecargas em que cada chave
   enviada é um argumento de entrada e cada argumento não enviado tem padrão. Nenhuma: PGRST202. Mais de uma: PGRST203. */
const ASSINATURAS = new Map();
for (const r of await su(`
    select p.proname as nome, p.proretset as conjunto, p.prorettype = 'void'::regtype as vazio, p.pronargdefaults::int as padroes,
      coalesce(p.proargnames, '{}') as nomes, coalesce(p.proargmodes::text[], '{}') as modos,
      array(select format_type(u.t, null) from unnest(p.proargtypes::oid[]) with ordinality as u(t, i) order by u.i) as tipos
    from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public'`)) {
  const entradas = r.modos.length ? r.nomes.filter((_, i) => ["i", "b", "v"].includes(r.modos[i])) : r.nomes.slice(0, r.tipos.length);
  if (!ASSINATURAS.has(r.nome)) ASSINATURAS.set(r.nome, []);
  ASSINATURAS.get(r.nome).push({ entradas, tipos: r.tipos, padroes: r.padroes, conjunto: r.conjunto, vazio: r.vazio });
}
const candidatas = (nome, chaves) => (ASSINATURAS.get(nome) ?? []).filter((a) => chaves.every((k) => a.entradas.includes(k))
  && a.entradas.every((k, i) => chaves.includes(k) || i >= a.entradas.length - a.padroes));
const valorPg = (v, tipo) => {
  if (v == null) return null;
  if (tipo === "jsonb" || tipo === "json") return J(v);
  if (tipo.endsWith("[]")) return `{${v.map((x) => (x == null ? "NULL" : `"${String(x).replace(/["\\]/g, "\\$&")}"`)).join(",")}}`;
  return v;
};
async function postgrest(conta, nome, args = {}) {
  const chaves = Object.keys(args);
  const c = candidatas(nome, chaves);
  if (c.length !== 1) {
    return { data: null, error: { code: c.length ? "PGRST203" : "PGRST202", message: `Função ${nome}(${chaves.join(", ")})`, details: null } };
  }
  const a = c[0];
  const tipo = (k) => a.tipos[a.entradas.indexOf(k)];
  const chamada = `public.${nome}(${chaves.map((k, i) => `${k} => $${i + 1}::${tipo(k)}`).join(", ")})`;
  const sql = a.vazio ? `select ${chamada}` : a.conjunto ? `select coalesce(json_agg(r), '[]'::json) as v from ${chamada} r` : `select to_json(${chamada}) as v`;
  const r = await como(conta, sql, chaves.map((k) => valorPg(args[k], tipo(k))));
  if (r.erro) return { data: null, error: { code: r.codigo, message: r.erro, details: r.detalhe } };
  return { data: a.vazio ? null : r.rows[0]?.v ?? null, error: null };
}
/* `from(tabela).select(colunas).eq().gt().order().range()`, com a RLS da conta e a resposta em JSON (bigint vira número). */
function consulta(conta, tabela) {
  const q = { colunas: "*", filtros: [], ordem: null, de: 0, ate: null };
  const id = (x) => { if (!/^[a-z_][a-z0-9_]*$/.test(x)) throw new Error(`nome estranho: ${x}`); return x; };
  async function rodar() {
    const cols = q.colunas === "*" ? "*" : q.colunas.split(",").map((c) => id(c.trim())).join(", ");
    const onde = q.filtros.map(([c, op], i) => `${id(c)} ${op} $${i + 1}`).join(" and ");
    const sql = `select coalesce(json_agg(x), '[]'::json) as v from (select ${cols} from public.${id(tabela)}`
      + `${onde ? ` where ${onde}` : ""}${q.ordem ? ` order by ${id(q.ordem)}` : ""}`
      + `${q.ate != null ? ` limit ${q.ate - q.de + 1} offset ${q.de}` : ""}) x`;
    const r = await como(conta, sql, q.filtros.map(([, , v]) => v));
    if (r.erro) return { data: null, error: { code: r.codigo, message: r.erro, details: r.detalhe } };
    return { data: r.rows[0].v, error: null };
  }
  const b = {
    select(c) { q.colunas = c; return b; },
    eq(c, v) { q.filtros.push([c, "=", v]); return b; },
    gt(c, v) { q.filtros.push([c, ">", v]); return b; },
    order(c) { q.ordem = c; return b; },
    range(de, ate) { q.de = de; q.ate = ate; return b; },
    limit(n) { q.de = 0; q.ate = n - 1; return b; },
    then(okFn, falhaFn) { return rodar().then(okFn, falhaFn); },
  };
  return b;
}
/* O cliente supabase-js que o build anterior recebe do nuvem-sync.js: rpc, from, a sessão e um canal que só inscreve. */
function supabaseDe(conta) {
  const canal = () => {
    const c = {
      on: () => c,
      subscribe(cb) { queueMicrotask(() => cb?.("SUBSCRIBED")); return c; },
      track: async () => "ok",
      presenceState: () => ({}),
      unsubscribe: async () => "ok",
    };
    return c;
  };
  return {
    auth: { getSession: async () => ({ data: { session: { user: { id: conta } } } }) },
    realtime: { setAuth: async () => {} },
    channel: canal,
    removeChannel: async () => "ok",
    rpc: (nome, args) => postgrest(conta, nome, args),
    from: (tabela) => consulta(conta, tabela),
  };
}

/* ---------------------------------------------------------------- o build anterior, tirado do git */

const doGit = (caminho) => execFileSync("git", ["show", `${REV_ANTERIOR}:${caminho}`], { cwd: RAIZ, encoding: "utf8", maxBuffer: 64 << 20 });
const ANTIGO = {
  rede: doGit("src/nuvem/sala-rede.js"),
  cliente: doGit("src/nuvem/sala-cliente.js"),
  telas: doGit("src/nuvem/sala-telas.js"),
  projecao: doGit("src/nuvem/sala-projecao.js"),
  frases: doGit("src/nuvem/sala-frases.js"),
  pagina: doGit("src/nuvem/SalaPagina.jsx"),
  escolha: doGit("src/nuvem/sala-ui/EscolhaDeFichas.jsx"),
};
const LINHA_DA_NUVEM = 'import { cliente } from "./nuvem-sync";';
const PASTA_ANTIGA = mkdtempSync(join(tmpdir(), "prova-lance-"));
process.on("exit", () => { try { rmSync(PASTA_ANTIGA, { recursive: true, force: true }); } catch { /* a pasta é temporária */ } });
globalThis.__provaLanceSb = {};
/* Uma cópia do cliente antigo por conta (cada aba de build anterior é um módulo próprio, com a própria sessão). A única
   linha trocada é a que pega o cliente supabase do nuvem-sync.js. */
async function buildAnterior(chave, conta) {
  const pasta = join(PASTA_ANTIGA, chave);
  mkdirSync(pasta, { recursive: true });
  globalThis.__provaLanceSb[chave] = supabaseDe(conta);
  writeFileSync(join(pasta, "package.json"), J({ type: "module" }));
  writeFileSync(join(pasta, "sala-rede.js"),
    ANTIGO.rede.replace(LINHA_DA_NUVEM, `const cliente = async () => globalThis.__provaLanceSb[${J(chave)}] ?? null;`));
  writeFileSync(join(pasta, "sala-cliente.js"), ANTIGO.cliente);
  writeFileSync(join(pasta, "sala-telas.js"), ANTIGO.telas);
  writeFileSync(join(pasta, "sala-projecao.js"), ANTIGO.projecao);
  writeFileSync(join(pasta, "sala-frases.js"), ANTIGO.frases);
  const base = pathToFileURL(pasta).href + "/";
  return {
    rede: await import(base + "sala-rede.js"),
    cliente: await import(base + "sala-cliente.js"),
    telas: await import(base + "sala-telas.js"),
  };
}
/* O sala-rede.js de HOJE (o build novo), com a mesma troca de linha: é por ele que o build novo sem `dev_vtt` entra. */
async function redeNova(chave, conta) {
  const pasta = join(PASTA_ANTIGA, `novo-${chave}`);
  mkdirSync(pasta, { recursive: true });
  globalThis.__provaLanceSb[`novo-${chave}`] = supabaseDe(conta);
  writeFileSync(join(pasta, "package.json"), J({ type: "module" }));
  writeFileSync(join(pasta, "sala-rede.js"), readFileSync(join(RAIZ, "src/nuvem/sala-rede.js"), "utf8")
    .replace(LINHA_DA_NUVEM, `const cliente = async () => globalThis.__provaLanceSb[${J(`novo-${chave}`)}] ?? null;`));
  return import(pathToFileURL(pasta).href + "/sala-rede.js");
}
const codigoDo = async (p) => p.then(() => null, (e) => e?.codigo ?? String(e));
async function abrirAntigo(build, salaId) {
  const c = build.cliente.abrirCliente(salaId);
  desligaveis.push(() => c.desligar());
  await c.pronto;
  return c;
}

/* ---------------------------------------------------------------- o build novo */

function erroDaResposta(error) {
  const codigo = String(error?.code ?? "");
  if (codigo === "P0001") return new ErroDaSala(error.message, { detalhe: error.details ?? null, original: error });
  return new ErroDaSala(String(error?.message ?? "Falha na Sala"), { original: error });
}
/* O transporte da rede do modelo 2 (o de `transporteSupabase`, por cima do PostgREST de mentira). `falhas` é a fila do que
   acontece com os próximos `gravar_encontro`: "pedido" cai antes de chegar ao banco, "resposta" grava e a resposta se perde. */
function transporte(conta, falhas = []) {
  return {
    falhas,
    async rpc(nome, args) {
      const f = nome === "gravar_encontro" ? falhas.shift() : undefined;
      if (f === "pedido") throw new ErroDaSala("Sem Conexão", { rede: true });
      const { data, error } = await postgrest(conta, nome, args);
      if (f === "resposta") throw new ErroDaSala("Sem Conexão", { rede: true });
      if (error) throw erroDaResposta(error);
      return data;
    },
    async umaLinha(tabela, colunas, coluna, valor) {
      const { data, error } = await consulta(conta, tabela).select(colunas).eq(coluna, valor).limit(1);
      if (error) throw erroDaResposta(error);
      return data[0] ?? null;
    },
    ouvir: async () => () => {},
  };
}
/* O cliente da Sala que a lista lê: só as linhas de `sala_fichas` que a conta lê. */
function clienteDe(conta, salaId) {
  let r = { fichas: {}, eu: { conta }, fase: "pronta" };
  const ouvintes = new Set();
  return {
    salaId,
    ler: () => r,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    async relerTudo() {
      const x = await como(conta, "select combatente, parte, dados, versao::int as versao from public.sala_fichas where sala_id = $1", [salaId]);
      const fichas = {};
      for (const l of x.rows ?? []) (fichas[l.combatente] ??= {})[l.parte] = { dados: l.dados, versao: l.versao };
      r = { fichas, eu: { conta }, fase: "pronta" };
      for (const fn of [...ouvintes]) fn();
    },
  };
}
/* Um aparelho de Mestre com o build novo: a lista da Sala, a rede com a fila de falhas e a espera trocável. */
/* Cada aparelho tem o seu armazém (a fila guardada do lance), salvo quando a prova recarrega o mesmo aparelho. */
function novoArmazem() {
  const m = new Map();
  return {
    mapa: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}
async function aparelho(conta, salaId, { locais = {}, armazem = novoArmazem() } = {}) {
  const tr = transporte(conta);
  const esperas = [];
  const ap = { tr, esperas, aoEsperar: null, armazem };
  const cli = clienteDe(conta, salaId);
  await cli.relerTudo();
  ap.lista = L.criarListaDaSala({
    salaId, grupo: "site", cliente: cli, rede: L.criarRede(tr), locais, intervalo: 3_600_000, armazem, ouvirRede: () => () => {},
    esperar: async (ms) => { esperas.push(ms); const f = ap.aoEsperar; ap.aoEsperar = null; if (f) await f(); },
  });
  desligaveis.push(() => ap.lista.desligar());
  await ap.lista.pronto;
  ap.doc = () => ap.lista.ler().encontros[0];
  ap.fazer = async (fn) => { ap.lista.atualizar(ap.doc().id, fn); await ap.lista.esperar(); };
  ap.aviso = () => ap.lista.ler().aviso?.codigo ?? null;
  return ap;
}

/* ---------------------------------------------------------------- o Encontro e as ações */

function encontroPreparado() {
  const e = M.criarEncontro({ nome: "Mesa", grupo: "site", id: "enc1" });
  return M.normalizarEncontro({
    ...e,
    atualizadoEm: 123,
    combatentes: [
      { id: "lobo", tipo: "criatura", motor: "afty", nome: "Lobo", visao: "barra", ficha: { name: "Lobo" }, sessao: { dur: 20 }, iniciativa: { rolagem: 15, mod: 0, total: 15 } },
      { id: "m1", tipo: "marcador", nome: "Guarda", visao: "nome", iniciativa: { rolagem: 10, mod: 0, total: 10 } },
      { id: "m2", tipo: "marcador", nome: "Arqueiro", visao: "nome", iniciativa: { rolagem: 5, mod: 0, total: 5 } },
    ],
  });
}
/* A ordem do banco: total, modificador e id em `collate "C"` (o `<` do JavaScript nos ids ASCII). */
const ordemDe = (e) => [...e.combatentes].sort((a, b) => (Number(b.iniciativa?.total) || 0) - (Number(a.iniciativa?.total) || 0)
  || (Number(b.iniciativa?.mod) || 0) - (Number(a.iniciativa?.mod) || 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map((c) => c.id);
const comecar = (e) => ({ ...e, status: "ativo", rodada: 1, ativoId: ordemDe(e)[0] });
/* Próximo Turno de mentira (o de asserts/t-sala-co-mestre.mjs): a vez anda e a duração na sessão do lobo desce. O que se
   prova aqui é que a ação vale UMA vez, e o redutor de verdade tem os asserts dele. */
function proximo(e) {
  const ordem = ordemDe(e);
  const i = ordem.indexOf(e.ativoId);
  return {
    ...e,
    ativoId: ordem[(i + 1) % ordem.length],
    rodada: i === ordem.length - 1 ? e.rodada + 1 : e.rodada,
    combatentes: e.combatentes.map((c) => (c.id === "lobo" ? { ...c, sessao: { ...c.sessao, dur: (c.sessao?.dur ?? 0) - 1 } } : c)),
  };
}
const renomear = (id, nome) => (e) => ({ ...e, combatentes: e.combatentes.map((c) => (c.id === id ? { ...c, nome } : c)) });

/* ---------------------------------------------------------------- leituras do banco (sem RLS) */

const docDo = async (S) => {
  const l = (await su("select documento, versao::int as versao from public.sala_encontro where sala_id = $1", [S]))[0];
  return l ? { documento: l.documento, versao: l.versao } : null;
};
const sessaoDo = async (S, c) => (await su("select dados, versao::int as versao from public.sala_fichas where sala_id = $1 and combatente = $2 and parte = 'sessao'", [S, c]))[0] ?? null;
const contar = async (sql, S) => (await su(sql, [S]))[0].n;
const lances = (S) => contar("select count(*)::int as n from sala_interno.lances where sala_id = $1", S);
const turnos = (S) => contar("select count(*)::int as n from public.sala_operacoes where sala_id = $1 and especie = 'sistema' and dados ->> 'evento' = 'turno'", S);
const canonico = (S) => contar("select coalesce(max(versao), 0)::int as n from sala_interno.canonico where sala_id = $1", S);
const versaoDoEstado = (S) => contar("select versao::int as n from public.sala_estado where sala_id = $1", S);
/* A fotografia das nove tabelas que um lance escreve. Igual antes e depois: nada pela metade. */
async function foto(S) {
  const q = (sql) => su(sql, [S]);
  return {
    encontro: await q("select versao::int, documento, regras from public.sala_encontro where sala_id = $1"),
    estado: await q("select status, rodada, config, versao::int from public.sala_estado where sala_id = $1"),
    ordem: await q("select ordem, vez from public.sala_ordem_mestre where sala_id = $1"),
    resumos: await q("select combatente, tipo, dono, visao, nome, lado, posicao, na_vez, publico from public.sala_resumos where sala_id = $1 order by combatente"),
    operacoes: await q("select count(*)::int as n, coalesce(max(seq), 0)::int as seq from public.sala_operacoes where sala_id = $1"),
    fichas: await q("select combatente, parte, versao::int, dados from public.sala_fichas where sala_id = $1 order by combatente, parte"),
    lances: await q("select count(*)::int as n from sala_interno.lances where sala_id = $1"),
    canonico: await q("select versao::int from sala_interno.canonico where sala_id = $1"),
    eventos: await q("select count(*)::int as n from sala_interno.eventos where sala_id = $1"),
  };
}
/* O lance cru (C-18) de uma ação sobre o documento do banco, com a sessão do lobo quando ela muda. */
function lanceCru(opId, d, fn, sessaoLobo = null) {
  const novo = fn(d.documento);
  const doc = d.documento;
  return {
    opId,
    esperado: { versao: d.versao, status: doc.status, rodada: doc.rodada, ativoId: doc.ativoId ?? null },
    documento: novo,
    sessoes: sessaoLobo ? [{ combatente: "lobo", versaoEsperada: sessaoLobo.versao, sessao: { ...sessaoLobo.dados, dur: (sessaoLobo.dados.dur ?? 0) - 1 } }] : [],
    eventos: L.eventosDoLance(doc, novo),
  };
}
/* `proximo` sobre o documento cru (sem a sessão, que vai à parte no lance). */
const proximoNoDoc = (doc) => { const p = proximo({ ...doc, combatentes: doc.combatentes.map((c) => ({ ...c, sessao: {} })) }); return { ...doc, ativoId: p.ativoId, rodada: p.rodada }; };
async function gravar(conta, S, lance) {
  const r = await como(conta, "select public.gravar_encontro($1::uuid, $2::jsonb) as r", [S, J(lance)]);
  return r.erro ? { erro: r.erro, detalhe: r.detalhe } : r.rows[0].r;
}

/* ================================================================ 0. as sobrecargas e as travas */

const FORMAS_ANTIGAS = {
  ver_sala: ["p_codigo"],
  criar_sala: ["p_grupo", "p_senha", "p_nome"],
  entrar_na_sala: ["p_codigo", "p_senha", "p_papel"],
  minhas_salas: [],
  trocar_senha: ["p_sala", "p_senha"],
  trancar: ["p_sala", "p_trancada"],
  remover_membro: ["p_sala", "p_conta"],
  promover_mestre: ["p_sala", "p_conta", "p_ligado"],
  fechar_sala: ["p_sala"],
  adicionar_combatente: ["p_sala", "p_combatente", "p_tipo", "p_nome", "p_lado", "p_visao", "p_dono"],
  remover_combatente: ["p_sala", "p_combatente"],
  definir_visao: ["p_sala", "p_combatente", "p_visao"],
  definir_dono: ["p_sala", "p_combatente", "p_dono"],
  publicar_resumo: ["p_sala", "p_combatente", "p_resumo"],
  gravar_ficha: ["p_sala", "p_combatente", "p_parte", "p_dados", "p_versao"],
  compartilhar_ficha: ["p_sala", "p_combatente", "p_para", "p_ligado"],
  gravar_estado: ["p_sala", "p_status", "p_rodada", "p_config", "p_ordem", "p_vez"],
  gravar_operacao: ["p_sala", "p_especie", "p_dados", "p_escondida"],
  responder_pedido: ["p_sala", "p_pedido", "p_aceitar", "p_operacao"],
};
const NOVAS = ["gravar_encontro", "trazer_personagem", "retirar_personagem", "segredo_da_sala", "recuperar_encontro"];
{
  const lidas = {};
  for (const m of ANTIGO.rede.matchAll(/rpc\("([a-z_]+)",\s*\{([^}]*)\}/g)) lidas[m[1]] = m[2].match(/p_[a-z_]+(?=\s*:)/g) ?? [];
  t("as RPCs do build anterior, pelos nomes de argumento do sala-rede.js dele", lidas, FORMAS_ANTIGAS);
  // Onda 7 (2026-12-21): o build novo chama as mesmas RPCs do anterior com os mesmos argumentos, e a entrada leva SEMPRE o
  // `p_build` (com ou sem `dev_vtt`), com o recuo para a de três argumentos quando o banco ainda não tem o SQL do VTT.
  const hoje = readFileSync(join(RAIZ, "src/nuvem/sala-rede.js"), "utf8");
  const formasHoje = {};
  for (const m of hoje.matchAll(/rpc\("([a-z_]+)",\s*\{([^}]*)\}/g)) formasHoje[m[1]] = m[2].match(/p_[a-z_]+(?=\s*:)/g) ?? [];
  const { entrar_na_sala: _e1, ...antigasSemEntrar } = FORMAS_ANTIGAS;
  t("o sala-rede.js de hoje chama as RPCs do build anterior com os mesmos argumentos, e a entrada leva o p_build",
    [formasHoje, /entrarComBuild\(rpc, \{ p_codigo: codigo, p_senha: senha, p_papel: papel \}\)/.test(hoje),
      /chamar\("entrar_na_sala", \{ \.\.\.args, p_build: BUILD_DA_SALA \}\)/.test(hoje), /"PGRST202", "42883"/.test(hoje)],
    [{ ...antigasSemEntrar, emitir: ["p_sala", "p_publico", "p_conta", "p_evento", "p_payload"], ocultar_vitais: ["p_sala", "p_combatente", "p_acao"], uso_das_salas: [] }, true, true, true]); // o build anterior não tinha `emitir` (Reações, T-38), `ocultar_vitais` (2026-12-23) nem `uso_das_salas` (2026-12-28)
  t("a troca do cliente supabase no build anterior acha a linha", ANTIGO.rede.split(LINHA_DA_NUVEM).length, 2);
  const sobrecargas = Object.fromEntries([...Object.keys(FORMAS_ANTIGAS), ...NOVAS].map((n) => [n, (ASSINATURAS.get(n) ?? []).length]));
  t("uma sobrecarga só de cada RPC, depois de rodar o SQL duas vezes", Object.entries(sobrecargas).filter(([, n]) => n !== 1), []);
  t("cada chamada do build anterior resolve como no PostgREST", Object.entries(FORMAS_ANTIGAS).filter(([n, k]) => candidatas(n, k).length !== 1).map(([n]) => n), []);
  const corpo = async (f) => (await su(`select pg_get_functiondef('${f}'::regproc) as d`))[0].d;
  t("abrir() trava a linha da Sala (os lances de uma Sala esperam um pelo outro)", /from public\.salas s where s\.id = p_sala for update/.test(await corpo("sala_interno.abrir")), true);
  const ge = await corpo("public.gravar_encontro");
  t("o lance passa por abrir() e trava o documento antes de conferir a versão",
    [/sala_interno\.abrir_vtt\(p_sala, false\)/.test(ge), ge.indexOf("from sala_interno.lances") < ge.indexOf("for update"), /sala_encontro e where e\.sala_id = p_sala for update/.test(ge)],
    [true, true, true]);
  const padrao = (await su("select modelo_maximo_salas_novas, vtt_mapa, versao_minima_cliente from sala_interno.tetos"))[0];
  t("os interruptores no padrão", padrao, { modelo_maximo_salas_novas: 1, vtt_mapa: false, versao_minima_cliente: 0 });
}

/* ================================================================ 1. o build anterior no modelo 1, com o teto do modelo em 2 */

await tetos("modelo_maximo_salas_novas = 2");
const AM = await buildAnterior("M", U.M);
const AC = await buildAnterior("C", U.C);
const AJ = await buildAnterior("J", U.J);
const AX = await buildAnterior("X", U.X);
let S1;
{
  const nova = await AM.rede.criarSala("site", "abcd", "Mesa Antiga");
  S1 = nova.sala_id;
  t("modelo 1: criar_sala sem p_modelo dá o modelo 1 com o teto em 2", (await su("select modelo from public.salas where id = $1", [S1]))[0].modelo, 1);
  t("modelo 1: o jogador de build anterior entra", (await AJ.rede.entrarNaSala(nova.codigo, "abcd")).papel, "jogador");
  await AC.rede.entrarNaSala(nova.codigo, "abcd");
  await AX.rede.entrarNaSala(nova.codigo, "abcd");
  const ver = await AM.rede.verSala(nova.codigo);
  t("modelo 1: o Mestre de build anterior volta (ver_sala e entrar_na_sala sem p_build)",
    [ver.papel, (await AM.rede.entrarNaSala(nova.codigo, null)).papel], ["mestre", "mestre"]);
  const cM = await abrirAntigo(AM, S1);
  t("modelo 1: o cliente antigo do Mestre lê a Sala", [cM.ler().eu.papel, cM.ler().fase === "erro"], ["mestre", false]);

  // O que a página do Mestre antigo publica (sala-encontro.js do build anterior, passos 2 a 5).
  const falhas = [];
  const tenta = async (onde, p) => { try { await p; } catch (e) { falhas.push(`${onde}: ${e?.codigo ?? e}`); } };
  await tenta("pôr lobo", cM.adicionarCombatente({ combatente: "lobo", tipo: "criatura", nome: "Lobo", lado: "inimigo", visao: "barra" }));
  await tenta("pôr marcador", cM.adicionarCombatente({ combatente: "m1", tipo: "marcador", nome: "Guarda", lado: "inimigo", visao: "nome" }));
  await cM.relerTudo();
  await tenta("ficha", cM.gravarParte("lobo", "ficha", () => ({ name: "Lobo" })));
  await tenta("sessão", cM.gravarParte("lobo", "sessao", () => ({ dur: 3 })));
  await tenta("resumo", cM.publicarResumo("lobo", { pv: 10, pvMax: 40 }));
  await tenta("visão", cM.definirVisao("lobo", "aberta"));
  await tenta("estado", cM.gravarEstado({ status: "ativo", rodada: 1, config: { aceitarSozinho: false }, ordem: ["lobo", "m1"], vez: "lobo" }));
  await tenta("evento", cM.registrar("sistema", { id: "ev:comecar", evento: "comecar", rodada: 1 }));

  // O jogador antigo traz o personagem (EscolhaDeFichas.jsx do build anterior) e manda a iniciativa.
  const cJ = await abrirAntigo(AJ, S1);
  t("modelo 1: a tela antiga de Escolher Fichas chama adicionar_combatente", /cliente\.adicionarCombatente\(\{ combatente: id, tipo: "personagem"/.test(ANTIGO.escolha), true);
  await tenta("pôr personagem", cJ.adicionarCombatente({ combatente: "pj:lia", tipo: "personagem", nome: "Lia" }));
  await cJ.relerTudo();
  await tenta("ficha do jogador", cJ.gravarParte("pj:lia", "ficha", () => ({ name: "Lia" })));
  await tenta("iniciativa", cJ.registrar("rolagem", AJ.telas.sinalDeIniciativa({ combatente: "pj:lia", total: 12, mod: 2, natural: 10 })));
  await tenta("chat", cJ.registrar("chat", { id: "ch:1", texto: "Oi" }));
  await cM.relerTudo();
  await tenta("dono", cM.definirDono("pj:lia", U.J));
  await tenta("estado 2", cM.gravarEstado({ status: "ativo", rodada: 1, config: { aceitarSozinho: false }, ordem: ["lobo", "pj:lia", "m1"], vez: "pj:lia" }));
  await tenta("turno", cM.registrar("sistema", { id: "ev:turno:1", evento: "turno", rodada: 1, combatente: "pj:lia" }));
  await tenta("compartilhar", cJ.compartilhar("pj:lia", U.C, true));
  await tenta("promover", cM.promoverMestre(U.C, true));
  await tenta("remover", cM.removerMembro(U.X));
  await tenta("trancar", cM.trancar(true));
  await tenta("senha", cM.trocarSenha("efgh"));
  t("modelo 1: tudo o que o build anterior grava passa", falhas, []);

  await cJ.relerTudo();
  const rj = cJ.ler();
  t("modelo 1: o jogador antigo lê a luta, a vez e o resumo pela visão",
    [rj.estado.status, rj.resumos["pj:lia"].na_vez, rj.resumos.lobo.publico.pv, rj.resumos.m1.publico, Object.keys(rj.fichas).sort()],
    ["ativo", true, 10, {}, ["lobo", "pj:lia"]]);

  // As RPCs novas recusam, e o modelo não muda.
  const d0 = { opId: "x1", esperado: { versao: 0 }, documento: { status: "planejando", rodada: 1, combatentes: [] } };
  t("modelo 1: as RPCs novas recusam com Modelo Errado", [
    await erroDe(U.M, "select public.gravar_encontro($1::uuid, $2::jsonb)", [S1, J(d0)]),
    await erroDe(U.J, "select public.trazer_personagem($1::uuid, 'op1', 'pj:x', null, 'X', null)", [S1]),
    await erroDe(U.J, "select public.retirar_personagem($1::uuid, 'op2', 'pj:lia')", [S1]),
    await erroDe(U.M, "select public.segredo_da_sala($1::uuid)", [S1]),
    await erroDe(U.M, "select public.colocar_token($1::uuid, 'op3', 'lobo', 'c1', 'p1', 0, 0)", [S1]),
  ], Array(5).fill("Modelo Errado"));
  t("modelo 1: o Mestre não troca o modelo pela tabela", (await erroDe(U.M, "update public.salas set modelo = 2 where id = $1", [S1])) !== null, true);
  t("modelo 1: nem com o banco por baixo (o gatilho segura)", (await db.query("update public.salas set modelo = 2 where id = $1", [S1]).then(() => null, (e) => e.message)), "Modelo Errado");

  await tenta("encerrar", cM.gravarEstado({ status: "finalizado", rodada: 1, config: { aceitarSozinho: false }, ordem: ["lobo", "pj:lia", "m1"], vez: null }));
  await cM.fecharSala();
  await cJ.relerTudo();
  t("modelo 1: o Mestre antigo fecha e o jogador antigo vê a Sala fechada", [falhas.length, cM.ler().fase, cJ.ler().fase], [0, "fechada", "fechada"]);
}

/* ================================================================ 2. o build novo abre a Sala */

function listaDoAparelho() {
  const itens = [encontroPreparado()];
  return {
    grupo: "site",
    encontros: itens,
    atualizar: (id, fn) => { const i = itens.findIndex((e) => e.id === id); itens[i] = fn(itens[i]); },
    importar: (e) => itens.unshift(e),
  };
}
/* A escolha da página do build anterior: só publica quem acha o Encontro com o segredo no aparelho (MestreNaSala). */
const PREDICADO_ANTIGO = "lista.encontros.find((e) => e.sala?.id === salaId && e.sala?.segredo)";
const antigoPublicaria = (encontro, salaId) => !!(encontro.sala?.id === salaId && encontro.sala?.segredo);
const RM = L.criarRede(transporte(U.M));
const RC = L.criarRede(transporte(U.C));
const RJ = L.criarRede(transporte(U.J));
const criarLegado = (g, s, n) => AM.rede.criarSala(g, s, n);
let S2;
let CODIGO2;
{
  t("a página do build anterior só publica com o segredo no aparelho", ANTIGO.pagina.includes(PREDICADO_ANTIGO), true);
  t("sem ele mostra Encontro Indisponível Neste Aparelho", ANTIGO.pagina.includes("Encontro Indisponível Neste Aparelho"), true);

  await tetos("modelo_maximo_salas_novas = 1");
  mem.set("dev_vtt", "1");
  let lista = listaDoAparelho();
  let r = await SE.abrirSalaDoEncontro({ lista, encontroId: "enc1", senha: "abcd", criarSala: criarLegado, redeVtt: RM });
  t("build novo com dev_vtt e o teto em 1: modelo 1, com o segredo no aparelho como antes",
    [(await su("select modelo from public.salas where id = $1", [r.salaId]))[0].modelo, typeof lista.encontros[0].sala.segredo], [1, "string"]);

  await tetos("modelo_maximo_salas_novas = 2");
  mem.delete("dev_vtt");
  lista = listaDoAparelho();
  r = await SE.abrirSalaDoEncontro({ lista, encontroId: "enc1", senha: "abcd", criarSala: criarLegado, redeVtt: RM });
  t("build novo sem dev_vtt e o teto em 2: modelo 2, porque o grupo `site` já tem mapa sem a chave (2026-12-28)", (await su("select modelo from public.salas where id = $1", [r.salaId]))[0].modelo, 2);

  mem.set("dev_vtt", "1");
  lista = listaDoAparelho();
  r = await SE.abrirSalaDoEncontro({ lista, encontroId: "enc1", senha: "abcd", criarSala: criarLegado, redeVtt: RM });
  S2 = r.salaId;
  CODIGO2 = r.codigo;
  const salaGuardada = lista.encontros[0].sala;
  t("build novo com dev_vtt e o teto em 2: modelo 2, publicado na versão 1",
    [(await su("select modelo from public.salas where id = $1", [S2]))[0].modelo, (await docDo(S2)).versao], [2, 1]);
  t("o aparelho guarda só { id, codigo, modelo }, e o build anterior não acharia o que publicar",
    [Object.keys(salaGuardada).sort(), antigoPublicaria(lista.encontros[0], S2)], [["codigo", "id", "modelo"], false]);
  mem.delete("dev_vtt");

  await RJ.entrarNaSala(CODIGO2, "abcd", "jogador");
  await RC.entrarNaSala(CODIGO2, "abcd", "jogador");
  await transporte(U.M).rpc("promover_mestre", { p_sala: S2, p_conta: U.C, p_ligado: true });
  const trazido = await RJ.trazerPersonagem(S2, L.argumentosDeTrazer({ op: "t-lia", combatente: "pj:lia", nome: "Lia", digitado: "8", rolagem: {} }));
  t("o jogador traz o personagem pelo trazer_personagem", trazido.repetido, false);
}

/* ================================================================ 3. o lance cru, com duas contas de Mestre */

{
  // Começar.
  let d = await docDo(S2);
  let r = await gravar(U.M, S2, lanceCru("cru:comecar", d, (doc) => ({ ...doc, status: "ativo", rodada: 1, ativoId: "lobo" })));
  t("lance cru: Começar", [r.versao, r.repetido], [d.versao + 1, false]);

  // Os dois Mestres leem a mesma versão e apertam Próximo Turno.
  d = await docDo(S2);
  const s = await sessaoDo(S2, "lobo");
  const antes = { lances: await lances(S2), turnos: await turnos(S2), canonico: await canonico(S2) };
  const doMestre = lanceCru("cru:prox:M", d, proximoNoDoc, s);
  const doCo = lanceCru("cru:prox:C", d, proximoNoDoc, s);
  const rM = await gravar(U.M, S2, doMestre);
  const rC = await gravar(U.C, S2, doCo);
  const depois = await docDo(S2);
  const sDepois = await sessaoDo(S2, "lobo");
  t("dois Mestres: o primeiro grava", [rM.versao, rM.repetido], [d.versao + 1, false]);
  t("dois Mestres: o segundo recebe Versão Mudou com a versão de agora", rC, { erro: "Versão Mudou", detalhe: String(d.versao + 1) });
  t("dois Mestres: a vez anda uma vez", [depois.versao - d.versao, depois.documento.ativoId], [1, proximoNoDoc(d.documento).ativoId]);
  t("dois Mestres: a sessão do lobo sobe uma versão e a duração desce uma vez", [sDepois.versao - s.versao, s.dados.dur - sDepois.dados.dur], [1, 1]);
  t("dois Mestres: um evento de turno, um lance, uma subida do canônico",
    [(await turnos(S2)) - antes.turnos, (await lances(S2)) - antes.lances, (await canonico(S2)) - antes.canonico], [1, 1, 1]);
  const ord = (await su("select ordem, vez from public.sala_ordem_mestre where sala_id = $1", [S2]))[0];
  const naVez = (await su("select combatente from public.sala_resumos where sala_id = $1 and na_vez", [S2])).map((x) => x.combatente);
  t("dois Mestres: a ordem e o resumo do jogador mostram a vez nova", [ord.vez, naVez], [depois.documento.ativoId, [depois.documento.ativoId]]);
  const estado = (await su("select status, rodada from public.sala_estado where sala_id = $1", [S2]))[0];
  t("dois Mestres: o estado que o build anterior lê segue o documento", [estado.status, estado.rodada], ["ativo", depois.documento.rodada]);

  // Resposta perdida: A gravou, B gravou por cima, e A vai de novo com o mesmo opId.
  d = await docDo(S2);
  const lanceA = lanceCru("cru:perdida", d, proximoNoDoc, await sessaoDo(S2, "lobo"));
  const rA = await gravar(U.M, S2, lanceA);
  const rB = await gravar(U.C, S2, lanceCru("cru:depois", await docDo(S2), (doc) => renomear("m1", "Capitã")(doc)));
  const fotoAntes = await foto(S2);
  t("resposta perdida: o reenvio devolve o gravado, mesmo depois de outro lance", await gravar(U.M, S2, lanceA), { versao: rA.versao, repetido: true });
  t("resposta perdida: o outro Mestre com o mesmo opId também", await gravar(U.C, S2, lanceA), { versao: rA.versao, repetido: true });
  t("resposta perdida: o opId é o que conta, não o conteúdo", await gravar(U.M, S2, { ...lanceA, documento: { ...lanceA.documento, nome: "Outro" } }), { versao: rA.versao, repetido: true });
  t("resposta perdida: nada mudou com os reenvios", igual(await foto(S2), fotoAntes), true);
  t("resposta perdida: B continua valendo", [rB.versao, (await docDo(S2)).documento.combatentes.find((c) => c.id === "m1").nome], [rA.versao + 1, "Capitã"]);
  t("o jogador não manda lance, nem repetido", (await gravar(U.J, S2, lanceA)).erro, "Sem Permissão");
  t("opId de outra RPC recusa com Operação Repetida",
    [(await gravar(U.M, S2, { ...lanceA, opId: "t-lia" })).erro,
      await erroDe(U.J, "select public.retirar_personagem($1::uuid, 'cru:perdida', 'pj:lia')", [S2])],
    ["Operação Repetida", "Operação Repetida"]);

  // A sessão mudou no meio: o lance inteiro recusa, e nada do lance grava.
  d = await docDo(S2);
  const velha = await sessaoDo(S2, "lobo");
  await transporte(U.C).rpc("gravar_ficha", { p_sala: S2, p_combatente: "lobo", p_parte: "sessao", p_dados: { ...velha.dados, marca: "co" }, p_versao: velha.versao });
  const fotoSessao = await foto(S2);
  t("sessão mudada: Sessão Mudou com o combatente", await gravar(U.M, S2, lanceCru("cru:sessao", d, proximoNoDoc, velha)), { erro: "Sessão Mudou", detalhe: "lobo" });
  t("sessão mudada: as nove tabelas ficam iguais", igual(await foto(S2), fotoSessao), true);

  // Uma falha no meio da transação (o Mestre que cai no meio não deixa meio).
  await db.exec(`create function sala_interno.prova_falha() returns trigger language plpgsql as $$ begin raise exception 'Falha Simulada'; end $$;
    create trigger prova_falha before insert on public.sala_operacoes for each row execute function sala_interno.prova_falha();`);
  d = await docDo(S2);
  const lanceMeio = lanceCru("cru:meio", d, proximoNoDoc, await sessaoDo(S2, "lobo"));
  const fotoMeio = await foto(S2);
  t("falha no meio: o lance volta com o erro", (await gravar(U.M, S2, lanceMeio)).erro, "Falha Simulada");
  t("falha no meio: tudo ou nada (documento, sessão, estado, ordem, resumo, Registro, lances, canônico e eventos)", igual(await foto(S2), fotoMeio), true);
  await db.exec("drop trigger prova_falha on public.sala_operacoes; drop function sala_interno.prova_falha();");
  r = await gravar(U.M, S2, lanceMeio);
  t("falha no meio: o mesmo lance, de novo, grava se o estado esperado ainda vale", [r.versao, r.repetido], [d.versao + 1, false]);

  // O lance não depende do mapa.
  t("vtt_mapa desligado: o lance passou, e as RPCs do mapa recusam com Mapa Desligado",
    [(await su("select vtt_mapa from sala_interno.tetos"))[0].vtt_mapa, await erroDe(U.M, "select public.colocar_token($1::uuid, 'op-mapa', 'lobo', 'c1', 'p1', 0, 0)", [S2])],
    [false, "Mapa Desligado"]);
  await tetos("vtt_mapa = true");
  t("vtt_mapa ligado: a mesma chamada passa do interruptor", (await erroDe(U.M, "select public.colocar_token($1::uuid, 'op-mapa', 'lobo', 'c1', 'p1', 0, 0)", [S2])) !== "Mapa Desligado", true);
  await tetos("vtt_mapa = false");
}

/* ================================================================ 4. o cliente de verdade (sala-lance.js) contra o banco */

{
  const A1 = await aparelho(U.M, S2, { locais: L.locaisDoEncontro(encontroPreparado()) });
  const B = await aparelho(U.C, S2);
  t("cliente: os dois Mestres leem o mesmo Encontro, com a ficha do banco",
    [A1.doc().combatentes.map((c) => c.id), B.doc().combatentes.find((c) => c.id === "lobo").ficha.name], [["lobo", "m1", "m2", "pj:lia"], "Lobo"]);

  // Os dois juntos.
  let d = await docDo(S2);
  let antes = { lances: await lances(S2), turnos: await turnos(S2), canonico: await canonico(S2), sessao: await sessaoDo(S2, "lobo") };
  A1.lista.atualizar(A1.doc().id, proximo);
  B.lista.atualizar(B.doc().id, proximo);
  await Promise.all([A1.lista.esperar(), B.lista.esperar()]);
  let depois = await docDo(S2);
  let sDepois = await sessaoDo(S2, "lobo");
  t("cliente, dois Mestres: a vez anda uma vez e um deles vê Turno Já Passou",
    [depois.versao - d.versao, depois.documento.ativoId, [A1.aviso(), B.aviso()].sort()],
    [1, proximoNoDoc(d.documento).ativoId, [null, "Turno Já Passou"].sort()]);
  t("cliente, dois Mestres: sessão, Registro, lances e canônico andam uma vez",
    [sDepois.versao - antes.sessao.versao, antes.sessao.dados.dur - sDepois.dados.dur, (await turnos(S2)) - antes.turnos, (await lances(S2)) - antes.lances, (await canonico(S2)) - antes.canonico],
    [1, 1, 1, 1, 1]);
  A1.lista.limparAviso();
  B.lista.limparAviso();

  // Resposta perdida depois de gravar, e o outro Mestre grava enquanto o primeiro espera para reenviar.
  await A1.lista.reler();
  await B.lista.reler();
  d = await docDo(S2);
  antes = { lances: await lances(S2), turnos: await turnos(S2), sessao: await sessaoDo(S2, "lobo") };
  A1.tr.falhas.push("resposta");
  A1.aoEsperar = async () => { await B.lista.reler(); await B.fazer(renomear("m2", "Besteira")); };
  await A1.fazer(proximo);
  depois = await docDo(S2);
  sDepois = await sessaoDo(S2, "lobo");
  t("cliente, resposta perdida: o reenvio é o mesmo lance e volta repetido",
    [A1.esperas.slice(-1)[0], A1.aviso(), (await su("select count(*)::int as n from sala_interno.lances where sala_id = $1 and op_id like '%.1'", [S2]))[0].n],
    [800, null, 0]);
  t("cliente, resposta perdida: a vez anda uma vez e a montagem do outro fica",
    [depois.versao - d.versao, depois.documento.ativoId, depois.documento.combatentes.find((c) => c.id === "m2").nome, (await turnos(S2)) - antes.turnos, (await lances(S2)) - antes.lances],
    [2, proximoNoDoc(d.documento).ativoId, "Besteira", 1, 2]);
  t("cliente, resposta perdida: a duração desce uma vez", antes.sessao.dados.dur - sDepois.dados.dur, 1);
  t("cliente, resposta perdida: o aparelho relê e fica com o banco", [A1.lista.confirmado().versao, A1.doc().combatentes.find((c) => c.id === "m2").nome], [depois.versao, "Besteira"]);

  // Pedido perdido antes de chegar ao banco, com o estado ainda valendo: o reenvio grava.
  await A1.lista.reler();
  d = await docDo(S2);
  A1.tr.falhas.push("pedido");
  await A1.fazer(proximo);
  depois = await docDo(S2);
  t("cliente, pedido perdido: o reenvio grava uma vez", [depois.versao - d.versao, depois.documento.ativoId, A1.aviso()], [1, proximoNoDoc(d.documento).ativoId, null]);

  // Pedido perdido, e o outro Mestre avança enquanto este espera: Turno Já Passou, e a vez anda só uma vez.
  await A1.lista.reler();
  d = await docDo(S2);
  antes = { turnos: await turnos(S2), sessao: await sessaoDo(S2, "lobo") };
  A1.tr.falhas.push("pedido");
  A1.aoEsperar = async () => { await B.lista.reler(); await B.fazer(proximo); };
  await A1.fazer(proximo);
  depois = await docDo(S2);
  sDepois = await sessaoDo(S2, "lobo");
  t("cliente, pedido perdido com o outro avançando: Turno Já Passou",
    [A1.aviso(), depois.versao - d.versao, depois.documento.ativoId, (await turnos(S2)) - antes.turnos, antes.sessao.dados.dur - sDepois.dados.dur],
    ["Turno Já Passou", 1, proximoNoDoc(d.documento).ativoId, 1, 1]);
  A1.lista.limparAviso();

  // Queda longa (Onda 7, 2026-12-21): quatro tentativas sem rede. A fila PARA no lance, guarda o corpo com o mesmo opId e
  // não grava nada. Na volta da rede o MESMO lance vai e grava uma vez.
  await A1.lista.reler();
  const fotoQueda = await foto(S2);
  const esperasAntes = A1.esperas.length;
  A1.tr.falhas.push("pedido", "pedido", "pedido", "pedido");
  A1.lista.atualizar(A1.doc().id, proximo);
  await ate(() => A1.lista.semConexao());
  const guardadoQueda = L.lerFilaGuardada(A1.armazem, S2);
  t("cliente, queda longa: três esperas, a fila para com Sem Conexão e o lance fica guardado",
    [A1.esperas.slice(esperasAntes), A1.aviso(), A1.lista.ler().semConexao, !!guardadoQueda, guardadoQueda?.conta],
    [[800, 2000, 5000], "Sem Conexão com a Sala", true, true, U.M]);
  t("cliente, queda longa: o Fechar Sala não espera para sempre", await A1.lista.esperar().then(() => null, (e) => e?.codigo), "Sem Conexão");
  t("cliente, queda longa: nada gravou e a tela segue com a ação", [igual(await foto(S2), fotoQueda), A1.doc().ativoId],
    [true, proximoNoDoc(fotoQueda.encontro[0].documento).ativoId]);
  A1.lista.retomar();
  await A1.lista.esperar();
  let fimQueda = await docDo(S2);
  t("cliente, queda longa: na volta da rede o mesmo opId grava uma vez e a chave guardada sai",
    [fimQueda.versao - fotoQueda.encontro[0].versao, fimQueda.documento.ativoId, A1.aviso(), A1.lista.ler().semConexao,
      (await su("select count(*)::int as n from sala_interno.lances where sala_id = $1 and op_id = $2", [S2, guardadoQueda.lance.opId]))[0].n,
      L.lerFilaGuardada(A1.armazem, S2)],
    [1, proximoNoDoc(fotoQueda.encontro[0].documento).ativoId, null, false, 1, null]);

  // Queda longa depois de GRAVAR (a resposta se perdeu e a rede caiu): na volta, o mesmo opId volta repetido e nada anda de novo.
  await A1.lista.reler();
  d = await docDo(S2);
  antes = { turnos: await turnos(S2), lances: await lances(S2) };
  A1.tr.falhas.push("resposta", "pedido", "pedido", "pedido");
  A1.lista.atualizar(A1.doc().id, proximo);
  await ate(() => A1.lista.semConexao());
  A1.lista.retomar();
  await A1.lista.esperar();
  depois = await docDo(S2);
  t("cliente, queda depois de gravar: o reenvio volta repetido e a vez anda uma vez",
    [depois.versao - d.versao, depois.documento.ativoId, (await turnos(S2)) - antes.turnos, (await lances(S2)) - antes.lances, A1.aviso()],
    [1, proximoNoDoc(d.documento).ativoId, 1, 1, null]);

  // Recarga com o lance em voo: a página nova (mesmo aparelho, mesma conta) reenvia o corpo guardado.
  for (const [nome, falhas, meio, esperado] of [
    ["não gravado, estado valendo", ["pedido", "pedido", "pedido", "pedido"], null, { turnos: 1, op: 1, aviso: null }],
    ["gravado antes de cair", ["resposta", "pedido", "pedido", "pedido"], null, { turnos: 1, op: 1, aviso: null }],
    ["não gravado, o outro Mestre avançou", ["pedido", "pedido", "pedido", "pedido"], "proximo", { turnos: 1, op: 0, aviso: "Turno Já Passou" }],
    ["não gravado, o outro Mestre renomeou", ["pedido", "pedido", "pedido", "pedido"], "renomear", { turnos: 0, op: 0, aviso: "Versão Mudou" }],
  ]) {
    const Ax = await aparelho(U.M, S2);
    await B.lista.reler();
    d = await docDo(S2);
    antes = { turnos: await turnos(S2), lances: await lances(S2) };
    Ax.tr.falhas.push(...falhas);
    Ax.lista.atualizar(Ax.doc().id, proximo);
    await ate(() => Ax.lista.semConexao());
    const guardado = L.lerFilaGuardada(Ax.armazem, S2);
    Ax.lista.desligar();
    if (meio === "proximo") { await B.lista.reler(); await B.fazer(proximo); }
    if (meio === "renomear") { await B.lista.reler(); await B.fazer(renomear("m1", `Guarda ${nome.length}`)); }
    const meioVersao = (await docDo(S2)).versao;
    const Ay = await aparelho(U.M, S2, { armazem: Ax.armazem });
    await ate(() => !L.lerFilaGuardada(Ay.armazem, S2) && Ay.lista.ler().pendentes === 0);
    depois = await docDo(S2);
    const doOp = (await su("select count(*)::int as n from sala_interno.lances where sala_id = $1 and op_id = $2", [S2, guardado.lance.opId]))[0].n;
    t(`recarga, ${nome}: uma versão a mais, os turnos, o opId guardado no banco e o aviso`,
      [depois.versao - d.versao, (await turnos(S2)) - antes.turnos, doOp, Ay.aviso()],
      [1, esperado.turnos, esperado.op, esperado.aviso]);
    if (meio === "renomear") t(`recarga, ${nome}: nada é refeito sobre o documento novo`, depois.versao, meioVersao);
    Ay.lista.desligar();
  }

  // O lance guardado é da conta que o gravou: com outra conta no mesmo aparelho ele não sai, e espera a dele (T-68).
  {
    const Ax = await aparelho(U.M, S2);
    Ax.tr.falhas.push("pedido", "pedido", "pedido", "pedido");
    Ax.lista.atualizar(Ax.doc().id, proximo);
    await ate(() => Ax.lista.semConexao());
    Ax.lista.desligar();
    d = await docDo(S2);
    const Bx = await aparelho(U.C, S2, { armazem: Ax.armazem });
    await Bx.lista.esperar();
    t("recarga com outra conta: o lance de A não é enviado por C e espera no aparelho",
      [(await docDo(S2)).versao - d.versao, Bx.aviso(), L.lerFilaGuardada(Bx.armazem, S2)?.conta], [0, null, U.M]);
    Bx.lista.desligar();
    const Ay = await aparelho(U.M, S2, { armazem: Ax.armazem });
    await ate(() => !L.lerFilaGuardada(Ay.armazem, S2) && Ay.lista.ler().pendentes === 0);
    t("recarga com outra conta: e vai quando A volta", [(await docDo(S2)).versao - d.versao, Ay.aviso()], [1, null]);
    Ay.lista.desligar();
  }
  await A1.lista.reler();

  // Troca de aparelho: A2 nasce sem nada no aparelho, lê do banco e conduz. A1 fica aberto, sem reler.
  await A1.lista.reler();
  const A2 = await aparelho(U.M, S2);
  t("troca de aparelho: o segredo vem do servidor e a ficha do lobo do banco",
    [A2.lista.segredo().length, A2.doc().combatentes.find((c) => c.id === "lobo").ficha.name, A2.lista.confirmado().versao], [64, "Lobo", (await docDo(S2)).versao]);
  d = await docDo(S2);
  await A2.fazer(proximo);
  t("troca de aparelho: o aparelho novo avança", [(await docDo(S2)).versao - d.versao, A2.aviso()], [1, null]);
  const vezDoA2 = (await docDo(S2)).documento.ativoId;
  await A1.fazer(proximo);
  t("troca de aparelho: o aparelho velho recebe Turno Já Passou e a vez fica a do novo", [A1.aviso(), (await docDo(S2)).documento.ativoId], ["Turno Já Passou", vezDoA2]);
  A1.lista.limparAviso();
  await A2.lista.reler();
  const versaoAntesDoNome = (await docDo(S2)).versao;
  await A2.fazer(renomear("m1", "Sentinela"));
  await A1.fazer(renomear("m2", "Atiradora"));
  const fim = await docDo(S2);
  t("troca de aparelho: a montagem do velho é refeita sobre o documento novo (opId com .1)",
    [fim.versao - versaoAntesDoNome, fim.documento.combatentes.filter((c) => c.tipo === "marcador").map((c) => c.nome), A1.aviso(),
      (await su("select count(*)::int as n from sala_interno.lances where sala_id = $1 and op_id like '%.1' and conta = $2", [S2, U.M]))[0].n],
    [2, ["Sentinela", "Atiradora"], null, 1]);
}

/* ================================================================ 4b. a reação pela Sala (C-15, src/nuvem/sala-reacoes.js) */

{
  const R = await import(N + "sala-reacoes.js");
  const pedido = {
    id: "reacao:mov_r1:pj:lia", tipo: "ataqueDeOportunidade", rotulo: "Ataque de Oportunidade", estado: "pendente", modo: "automatico",
    opId: "mov_r1", atacanteId: "pj:lia", alvoId: "lobo", destinatarios: [U.J],
  };
  const emitirComo = (conta) => async (publico, para, evento, payload) => {
    const r = await como(conta, "select public.emitir($1,$2,$3,$4,$5::jsonb) as r", [S2, publico, para, evento, J(payload)]);
    if (r.erro) throw new Error(r.erro);
    return r.rows[0].r;
  };
  await tetos("vtt_mapa = false");
  t("reação pela Sala: com o mapa desligado o pedido não sai, e segue pendente no Mestre",
    await R.enviarPedidoPelaSala(pedido, { emitir: emitirComo(U.M), ehMestre: (c) => c === U.M || c === U.C }), 0);
  await tetos("vtt_mapa = true");
  const antes = Number((await su("select count(*) as n from realtime.messages"))[0].n);
  t("reação pela Sala: o automático sai direto ao controlador",
    await R.enviarPedidoPelaSala(pedido, { emitir: emitirComo(U.M), ehMestre: (c) => c === U.M || c === U.C }), 1);
  const epocaJ = (await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S2, U.J]))[0].epoca_vista;
  const msg = (await su("select topic, event, payload from realtime.messages order by id desc limit 1"))[0];
  t("no tópico pessoal da conta, na época dela, com o pedido inteiro",
    [Number((await su("select count(*) as n from realtime.messages"))[0].n) - antes, msg.topic, msg.event,
      R.pedidoRecebido(msg.payload, { conta: U.J })?.id, msg.payload.autor],
    [1, `sala:${S2}:p:${U.J}:${epocaJ}`, "reacao", pedido.id, U.M]);
  t("o jogador não manda pedido de reação", (await como(U.J, "select public.emitir($1,'mestres',null,'reacao','{}'::jsonb)", [S2])).erro, "Sem Permissão");

  const resp = R.responderNoControlador(pedido, { aceitar: true, conta: U.J });
  const gravarResp = (conta) => como(conta, "select * from public.gravar_operacao($1,'rolagem',$2::jsonb,false)", [S2, J(resp.sinal)]);
  t("o controlador aceita: gasta deste lado e a resposta passa pelo controla", [resp.consumir, (await gravarResp(U.J)).erro], [true, undefined]);
  t("a resposta repetida não duplica", [(await gravarResp(U.J)).rows?.[0]?.repetido,
    Number((await su("select count(*) as n from public.sala_operacoes where sala_id = $1 and operacao_id = $2", [S2, resp.sinal.id]))[0].n)], [true, 1]);
  t("a resposta é de quem respondeu primeiro: outra conta com o mesmo id recebe Operação Repetida",
    (await como(U.C, "select * from public.gravar_operacao($1,'rolagem',$2::jsonb,false)", [S2, J({ ...resp.sinal, reacao: { ...resp.sinal.reacao, aceitar: false } })])).erro,
    "Operação Repetida");
  const operacoes = await su("select seq, especie, escondida, autor::text as autor, dados from public.sala_operacoes where sala_id = $1 and especie = 'rolagem'", [S2]);
  const lido = R.aplicarRespostasDaSala([pedido], operacoes);
  t("o Mestre lê a resposta do banco: aceito, sem gastar", [lido.fila[0].estado, lido.respondidos.map((x) => [x.conta, x.consumir])], ["aceito", [[U.J, false]]]);

  // vtt_mapa desligado com a Sala aberta: a concessão de bloco já gravada não abre mais a mídia ao jogador, e o Mestre segue.
  const epJ = (await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S2, U.J]))[0].epoca_vista;
  await su("insert into public.sala_acesso_blocos (sala_id, conta, cena_id, piso, bloco, epoca) values ($1, $2, 'c1', 'p1', 9, $3)", [S2, U.J, epJ]);
  const pode = async (conta, caminho) => (await como(conta, "select sala_interno.pode_ler_midia($1) as r", [caminho])).rows?.[0]?.r ?? null;
  const bloco = `${S2}/c1/p1/9.webp`;
  t("vtt_mapa ligado: o jogador lê o bloco concedido, e só ele", [await pode(U.J, bloco), await pode(U.J, `${S2}/c1/p1/10.webp`)], [true, false]);
  await tetos("vtt_mapa = false");
  t("vtt_mapa desligado: a política recusa o bloco já concedido ao jogador, e o Mestre segue lendo", [await pode(U.J, bloco), await pode(U.M, bloco)], [false, true]);
  t("vtt_mapa desligado: o lance segue", (await gravar(U.M, S2, lanceCru("mapa-off", await docDo(S2), renomear("m1", "Sentinela Sem Mapa")))).repetido, false);
  await su("delete from public.sala_acesso_blocos where sala_id = $1 and bloco = 9", [S2]);
}

/* ================================================================ 5. o build anterior numa Sala do modelo 2 */

{
  // Com versao_minima_cliente em 0, o Mestre de build anterior entra e lê.
  const ver = await AM.rede.verSala(CODIGO2);
  t("modelo 2, mínimo 0: o Mestre de build anterior entra", [ver.papel, (await AM.rede.entrarNaSala(CODIGO2, null)).papel], ["mestre", "mestre"]);
  const cM = await abrirAntigo(AM, S2);
  const rM = cM.ler();
  const d = await docDo(S2);
  t("modelo 2: o cliente antigo do Mestre lê o estado, a ordem e os resumos que o lance mantém",
    [rM.fase === "erro", rM.estado.status, rM.estado.rodada, rM.ordem.vez, Object.keys(rM.resumos).sort()],
    [false, "ativo", d.documento.rodada, d.documento.ativoId, ["lobo", "m1", "m2", "pj:lia"]]);

  // Cada escrita de estrutura do build anterior recebe Atualize a Página, e nada muda.
  const antes = await foto(S2);
  t("modelo 2: as escritas de estrutura do build anterior recusam com Atualize a Página", [
    await codigoDo(cM.gravarEstado({ status: "ativo", rodada: 9, config: { aceitarSozinho: false }, ordem: ["lobo"], vez: "lobo" })),
    await codigoDo(cM.adicionarCombatente({ combatente: "m9", tipo: "marcador", nome: "Novo", lado: "inimigo" })),
    await codigoDo(cM.removerCombatente("m1")),
    await codigoDo(cM.definirVisao("lobo", "oculta")),
    await codigoDo(cM.definirDono("lobo", U.J)),
    await codigoDo(cM.registrar("sistema", { id: "velho:turno", evento: "turno", rodada: 1, combatente: "m1" })),
  ], Array(6).fill("Atualize a Página"));
  t("modelo 2: nada do lance mudou com as escritas recusadas", igual(await foto(S2), antes), true);

  // A sessão segue por versão (plano 4.3), e o lance de um aparelho que ainda não a leu não passa por cima dela.
  const A3 = await aparelho(U.M, S2);
  const sAntiga = await cM.gravarParte("lobo", "sessao", (x) => ({ ...x, velho: 1 }));
  t("modelo 2: a sessão do Mestre de build anterior grava com a versão (plano 4.3)", sAntiga.mudou, true);
  const s0 = await sessaoDo(S2, "lobo");
  const dAntes = await docDo(S2);
  await A3.fazer(proximo);
  const s1 = await sessaoDo(S2, "lobo");
  t("modelo 2: o lance do aparelho desatualizado recebe Sessão Mudou, relê e refaz sobre a sessão do banco",
    [A3.aviso(), s1.dados.velho, s0.dados.dur - s1.dados.dur, s1.versao - s0.versao, (await docDo(S2)).versao - dAntes.versao], [null, 1, 1, 1, 1]);

  // O jogador de build anterior: entra, lê a vez, manda iniciativa e chat, e não traz personagem pelo caminho velho.
  t("modelo 2, mínimo 0: o jogador de build anterior entra", (await AJ.rede.entrarNaSala(CODIGO2, "abcd")).papel, "jogador");
  const cJ = await abrirAntigo(AJ, S2);
  let rJ = cJ.ler();
  const vez = (await docDo(S2)).documento.ativoId;
  t("modelo 2: o jogador antigo lê a luta e a vez", [rJ.fase === "erro", rJ.estado.status, Object.values(rJ.resumos).filter((x) => x.na_vez).map((x) => x.combatente)], [false, "ativo", [vez]]);
  t("modelo 2: o caminho velho de trazer personagem recusa com Atualize a Página",
    await codigoDo(cJ.adicionarCombatente({ combatente: "pj:outro", tipo: "personagem", nome: "Outro" })), "Atualize a Página");
  const sinal = AJ.telas.sinalDeIniciativa({ combatente: "pj:lia", total: 14, mod: 2, natural: 12 });
  t("modelo 2: iniciativa, fim de turno e chat do jogador antigo passam",
    [await codigoDo(cJ.registrar("rolagem", sinal)), await codigoDo(cJ.registrar("rolagem", AJ.telas.sinalDeFimDeTurno({ combatente: "pj:lia", rodada: 1 }))),
      await codigoDo(cJ.registrar("chat", { id: "ch:m2", texto: "Oi" }))],
    [null, null, null]);

  // A visão Oculta pelo lance sobe a versão do estado (o cliente antigo relê nessa subida) e a linha some para o jogador.
  const vEstado = await versaoDoEstado(S2);
  await A3.lista.reler();
  await A3.fazer((e) => ({ ...e, combatentes: e.combatentes.map((c) => (c.id === "m2" ? { ...c, visao: "oculta" } : c)) }));
  await cJ.relerTudo();
  await cM.relerTudo();
  rJ = cJ.ler();
  t("modelo 2: Oculta pelo lance sobe sala_estado.versao e some da leitura do jogador antigo",
    [(await versaoDoEstado(S2)) > vEstado, "m2" in rJ.resumos, "m2" in cM.ler().resumos], [true, false, true]);

  // O interruptor do build mínimo.
  await tetos("versao_minima_cliente = 1");
  t("modelo 2, mínimo 1: o Mestre e o co-Mestre de build anterior recebem Atualize a Página ao entrar",
    [await codigoDo(AM.rede.entrarNaSala(CODIGO2, null)), await codigoDo(AC.rede.entrarNaSala(CODIGO2, null))], ["Atualize a Página", "Atualize a Página"]);
  t("modelo 2, mínimo 1: a página antiga mostra o erro da entrada como aviso",
    [ANTIGO.pagina.includes('setErro(e?.codigo ?? "Falha na Sala")'), ANTIGO.pagina.includes("<Aviso>{erro}</Aviso>")], [true, true]);
  t("modelo 2, mínimo 1: o build novo e o jogador de build anterior entram",
    [(await RM.entrarNaSala(CODIGO2, null)).papel, (await RC.entrarNaSala(CODIGO2, null)).papel, (await AJ.rede.entrarNaSala(CODIGO2, "abcd")).papel],
    ["mestre", "mestre", "jogador"]);
  // Onda 7 (autor, 2026-12-21): o build novo SEM dev_vtt entra pelo sala-rede.js, que agora manda SEMPRE o p_build, e
  // conduz pela Visão Compacta. O build do piso T-67 que está no ar (4afb3d5) só mandava com dev_vtt: o sala-rede.js dele é
  // o do build anterior, e sem a chave ele segue barrado como o build anterior.
  const PAGINA_NOVA = readFileSync(join(RAIZ, "src/nuvem/SalaPagina.jsx"), "utf8");
  const REV_PISO = process.env.REV_PISO ?? "4afb3d5";
  const doPiso = (c) => execFileSync("git", ["show", `${REV_PISO}:${c}`], { cwd: RAIZ, encoding: "utf8", maxBuffer: 64 << 20 });
  const novoC = await redeNova("C", U.C);
  t("modelo 2, mínimo 1: o build novo sem dev_vtt manda o p_build e entra como Mestre",
    [PAGINA_NOVA.includes('import * as rede from "./sala-rede";'), PAGINA_NOVA.includes('await rede.entrarNaSala(codigo, null'),
      PAGINA_NOVA.includes("vttLigado(globalThis.localStorage) ? redeDaSala().entrarNaSala"), (await novoC.entrarNaSala(CODIGO2, null)).papel],
    [true, true, false, "mestre"]);
  t("modelo 2, mínimo 1: o build do piso T-67 sem dev_vtt não manda p_build e é barrado como o build anterior",
    [doPiso("src/nuvem/sala-rede.js").includes("p_build"),
      doPiso("src/nuvem/SalaPagina.jsx").includes("vttLigado(globalThis.localStorage) ? redeDaSala().entrarNaSala : rede.entrarNaSala"),
      await codigoDo(AC.rede.entrarNaSala(CODIGO2, null))],
    [false, true, "Atualize a Página"]);
  t("modelo 2, mínimo 1: a aba antiga já aberta segue nos Controles e recusada na luta",
    [await codigoDo(cM.trancar(true)), await codigoDo(cM.gravarEstado({ status: "finalizado", rodada: 1, config: {}, ordem: [], vez: null }))],
    [null, "Atualize a Página"]);
  const s3 = await AM.rede.criarSala("site", "abcd", "Mesa Antiga 2");
  t("modelo 1, mínimo 1: o build anterior segue criando e entrando nas Salas do modelo 1",
    [(await su("select modelo from public.salas where id = $1", [s3.sala_id]))[0].modelo, (await AM.rede.entrarNaSala(s3.codigo, null)).papel,
      (await AJ.rede.entrarNaSala(s3.codigo, "abcd")).papel],
    [1, "mestre", "jogador"]);
  await tetos("versao_minima_cliente = 2");
  t("modelo 2, mínimo 2: o build novo (BUILD_DA_SALA 1) também recebe Atualize a Página", [L.BUILD_DA_SALA, await codigoDo(RM.entrarNaSala(CODIGO2, null))], [1, "Atualize a Página"]);
  await tetos("versao_minima_cliente = 0");

  // O fechamento chega ao jogador de build anterior.
  await A3.lista.reler();
  await A3.fazer((e) => ({ ...e, status: "finalizado", ativoId: null }));
  await transporte(U.C).rpc("fechar_sala", { p_sala: S2 });
  await cJ.relerTudo();
  t("modelo 2: o co-Mestre fecha e o jogador de build anterior vê a Sala fechada", cJ.ler().fase, "fechada");
}

/* ---------------------------------------------------------------- fim */

for (const d of desligaveis) { try { await d(); } catch { /* já desligado */ } }
if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

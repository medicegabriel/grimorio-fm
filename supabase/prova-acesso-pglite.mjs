/* PROVA DA PERDA DE ACESSO NA SALA (VTT dos Encontros, tarefa T-68, entrega E-36, 2026-12-22).
   Plano v1.2, seções 2.7, 2.8, 4.5, 4.8 e 4.9. Moldes: supabase/prova-mapa-pglite.mjs (T-32) e prova-delegacao-pglite.mjs (T-34).

   O PGlite NÃO é dependência do site. Para rodar, instale numa pasta fora do repositório e passe o caminho do dist:

     npm install --prefix <pasta> @electric-sql/pglite@0.5.15
     node supabase/prova-acesso-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist

   COMO ELA PERGUNTA. Cada caso abre uma Sala nova com sete contas (Mestra, co-Mestre, três jogadores, uma espectadora e alguém de
   fora), dá a cada uma a vista dela, DESLIGA o projetor e tira o acesso. Depois lê COMO cada conta: tokens, faixa da barra, área,
   blocos, geometria, imagens, borda mascarada, retratos, notas, fichas e tópico, mais o que sobrar na linha de um token que já não tem
   lugar. Lê dentro da própria transação da perda, desfaz e confere que tudo voltou, e só então faz de verdade. Quem não perdeu nada
   fica igual e não troca de época.
     1. o salas.sql inteiro, três vezes;
     2. perder o DIREITO: revogar, devolver, retomar, expirar, intervir, rebaixar, remover, dono trocado e Visão Compartilhada
        desligada. A memória de exploração acaba junto;
     3. sair do LUGAR: névoa que volta a cobrir, piso, cena, Tirar da Cena, personagem que saiu, piso que saiu da cena, luz do grupo
        que apagou, arte de Padrão para Estrito. O que a conta já explorou fica;
     4. o token que sai da vista leva a posição, o retrato e a faixa da barra (Só Nome e Barra), sem piscar quem o via;
     5. o que não tira nada não pisca ninguém, e o lote calculado antes da perda é recusado depois dela;
     6. a ficha: o espectador nunca lê, e o delegado lê só a delegada, e só enquanto vale;
     7. os tópicos: o que sai depois da perda vai ao tópico novo, e nenhum aparelho envia direto;
     8. as políticas da delegação, do desenho e do Registro, para o co-Mestre rebaixado: nenhuma tabela da Sala fala mais da Oculta;
     9. o projetor e o aparelho do jogador DE VERDADE: a época nova chega com a rede fora, e o aparelho esquece a vista na tela,
        guardada e na memória das imagens. O projetor volta e devolve só a vista de agora. Quem fica Mestre vai junto para o
        tópico novo, também quando quem saiu só jogava ou assistia;
    10. o roteiro daqui de baixo, inteiro e na ordem: os blocos de SQL e o trecho do Console, com um WebSocket que, como o do
        Supabase, NÃO tira do tópico quem já estava nele;
    11. dois pedidos de tarefas irmãs no salas.sql: o Finalizado sem UPDATE vazio (T-36) e o teto das extensões ativas (T-47).
   O que o co-Mestre rebaixado e o membro removido apagam do aparelho está em asserts/t-sala-acesso.mjs.

   O QUE ELA NÃO PROVA, e espera o roteiro: o Realtime e o PostgREST de verdade, o login, a aba Rede de cada aparelho e o celular.

   ============================================================================================================
   ROTEIRO NO PROJETO REAL COM TRÊS CONTAS (o autor roda numa Sala de teste, etapa V4 da seção 4.8)
   ============================================================================================================

   Contas e aparelhos: A (Mestra, cria a Sala), J (jogadora) e K (jogador, depois co-Mestre, rebaixado e removido, e espectador numa
   segunda Sala, porque quem é removido não volta para a mesma). Três navegadores, ou três perfis. Precisam estar no ar o
   supabase/salas.sql desta entrega e um build com ela. A cena daqui não tem imagem, então o Worker da mídia pode faltar.

   PREPARO
    0. SQL Editor. Anote os dois valores, e só depois ligue:
         select modelo_maximo_salas_novas, vtt_mapa from sala_interno.tetos;
         update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true;
       Nos três, no Console: localStorage.setItem("dev_vtt", "1") e recarregue.
    1. Em A, um Encontro com dois Sem Ficha do lado Inimigo: Lobo (Visão Só Nome) e Orc (Visão Oculta). Abrir Sala. J e K entram como
       jogadores, e cada um traz um personagem.
    2. SQL Editor. Em todo bloco daqui, troque CODIGO, NOME_J e NOME_K (os personagens, como aparecem no Encontro). Rode:
       [SQL montar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.gravar_cena(id, gen_random_uuid()::text, 'roteiro', 0, '{"nome":"Roteiro","largura":2048,"altura":2048,
           "grade":{"celulaPx":64,"metrosPorCelula":1.5},"ambiente":{"luz":"plena"},"pisos":[{"id":"p1","nome":"Terreo","ordem":0,
           "paredes":[{"id":"w1","a":[1024,0],"b":[1024,900],"tipo":"parede"},{"id":"w2","a":[1024,1100],"b":[1024,2048],"tipo":"parede"}],
           "portas":[{"id":"dp","a":[1024,900],"b":[1024,1100],"estado":"fechada"}]},{"id":"p2","nome":"Porao","ordem":1}]}'::jsonb, '[]'::jsonb)
         from public.salas where codigo = 'CODIGO';
         select r.nome, public.colocar_token(s.id, gen_random_uuid()::text, r.combatente, 'roteiro', 'p1', p.x, p.y, 0, false)
         from public.salas s join public.sala_resumos r on r.sala_id = s.id
         join (values ('NOME_J', 300, 300), ('Lobo', 300, 1500), ('NOME_K', 1700, 300), ('Orc', 1400, 600)) as p (nome, x, y) on p.nome = r.nome
         where s.codigo = 'CODIGO';
         commit;
       [fim]
       Saem quatro linhas. Uma parede divide o térreo (p1): J e o Lobo à esquerda, K e o Orc à direita. O porão (p2) está vazio. Anote:
         select id, epoca_mestres, epoca_todos from public.salas where codigo = 'CODIGO';
    3. Cole isto no Console de J, de K e de uma SEGUNDA ABA de A, aberta na página inicial do site (ela segue viva quando a aba da Sala
       fechar). O APIKEY está na aba Rede, num pedido a /rest/v1/, cabeçalho apikey. O ID_DA_SALA é o do passo 2:
       [JS console]
         var CHAVE = "APIKEY", SALA = "ID_DA_SALA";
         var login = () => { const k = Object.keys(localStorage).find((x) => /^sb-.+-auth-token$/.test(x));
           return { ref: k.slice(3, -11), jwt: JSON.parse(localStorage[k]).access_token }; };
         var ver = async (q) => { const { ref, jwt } = login();
           const r = await fetch("https://" + ref + ".supabase.co/rest/v1/" + q + "&sala_id=eq." + SALA, { headers: { apikey: CHAVE, authorization: "Bearer " + jwt } });
           const l = await r.json(); if (!r.ok) console.log(r.status, JSON.stringify(l)); return r.ok ? l : []; };
         var vejo = async () => { const t = await ver("sala_vista_tokens?select=nome,piso&x=not.is.null&order=nome");
           const a = await ver("sala_vista_area?select=piso,p:area->poligono&area=not.is.null"), f = await ver("sala_fichas?select=combatente");
           const de = (l, i) => { const v = l.p.flat().map((q) => q[i]); return Math.min(...v) + " a " + Math.max(...v); };
           console.log("tokens:", t.map((l) => l.nome + " " + l.piso).join(", ") || "nenhum", "| área:",
             a.map((l) => l.piso + " x " + de(l, 0) + ", y " + de(l, 1)).join(" e ") || "nenhuma", "| fichas:", new Set(f.map((l) => l.combatente)).size); };
         var mestre = async () => { for (const t of ["sala_encontro", "sala_cenas", "sala_tokens", "sala_nevoa", "sala_ordem_mestre"])
           console.log(t + ":", (await ver(t + "?select=sala_id")).length); };
         var guardado = () => { const le = (p) => localStorage.getItem("sala_cache_v1:" + SALA + p) || "", v = JSON.parse(le(":vista") || "null");
           console.log("vista:", v ? v.tokens.map((t) => t.nome).sort().join(", ") + ", áreas " + Object.keys(v.areas).length : "nada", "| de Mestre:",
             [":projetor", ":fila", ":retratos"].filter(le).join(" ") || "nada", "| cita o Orc:", ["", ":vista", ":projetor", ":fila"].some((p) => le(p).includes("Orc"))); };
         var ouvir = (topico) => { const { ref, jwt } = login(), t = "realtime:sala:" + SALA + ":" + topico; let n = 0;
           const ws = new WebSocket("wss://" + ref + ".supabase.co/realtime/v1/websocket?apikey=" + CHAVE + "&vsn=1.0.0");
           const manda = (topic, event, payload) => ws.send(JSON.stringify({ topic, event, payload, ref: String(++n), join_ref: "1" }));
           ws.onopen = () => { manda(t, "phx_join", { config: { broadcast: { ack: false, self: true }, presence: { key: "", enabled: false }, postgres_changes: [], private: true }, access_token: jwt });
             setInterval(() => manda("phoenix", "heartbeat", {}), 25000); };
           ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.topic === t) console.log(topico, m.event, m.payload.status || JSON.stringify(m.payload)); };
           return { mandar: () => manda(t, "broadcast", { type: "broadcast", event: "ping", payload: { direto: true } }) }; };
       [fim]
       vejo() diz o que o banco entrega a ESTA conta. guardado() diz o que o site deixou no aparelho. ouvir(topico) entra num tópico por
       fora do site e escreve tudo o que chegar nele, como faria um programa que não obedece à tela.
    4. Em J, vejo(): os tokens de J e do Lobo, a área p1 x 0 a 1024 e 1 ficha. guardado(): os mesmos dois.

   PERDER A VISTA COM O PROJETOR DESLIGADO
   O jeito de cada passo, do 5 ao 9. Com a aba da Sala aberta em A, rode o primeiro bloco e confira o ANTES em J. Feche a aba da Sala em
   A e espere 15 s: sem Mestre, ninguém grava vista. Rode o segundo bloco. Em J, SEM recarregar: o mapa fica só com o token de J, vejo()
   dá só ele, área nenhuma e 1 ficha, e guardado() não cita mais ninguém, com áreas 0. Na aba Rede e nas mensagens do WS de J, do bloco
   em diante, nada do que saiu. Abra a Sala em A de novo: em segundos vejo() dá o DEPOIS.
       passo  primeiro bloco e o ANTES em J                       segundo bloco    o DEPOIS em J
       5      [SQL delegar]: os quatro, x 0 a 2048, 2 ou 3 fichas [SQL revogar]    J e Lobo, x 0 a 1024, 1 ficha
       6      [SQL delegar]: os quatro de novo                    [SQL intervir]   J e Lobo. Depois rode [SQL revogar]
       7      [SQL revelar]: J e Lobo                             [SQL cobrir]     só J, y 0 a 1024. Depois rode [SQL revelar]
       8      nenhum: J e Lobo                                    [SQL descer]     só J, área p2. Depois rode [SQL subir]
       9      [SQL compartilhar]: J, K e Lobo, x 0 a 2048         [SQL separar]    J e Lobo, x 0 a 1024. Em K, o contrário

   O TÓPICO ANTIGO, COM UM EMISSOR QUE AINDA O USA
   10. Com a Sala aberta em A: Controles da Sala, Promover a Mestre em K. Em K e na segunda aba de A, com a epoca_mestres do passo 2:
         var velho = ouvir("mestres:1")
       Os dois escrevem phx_reply ok. Rode [SQL ping]: os dois escrevem o ping. É o controle: o trecho escuta mesmo.
   11. Feche a aba da Sala em A, espere 15 s e rode [SQL rebaixar]. Em K, SEM recarregar: a tela vira a de jogador, vejo() dá só o
       personagem de K, área nenhuma e 1 ficha, mestre() dá tudo 0, e guardado() dá nada de Mestre e não cita o Orc.
   12. Rode [SQL ping] outra vez. K não escreve nada, e a segunda aba de A também não: os dois continuam no tópico velho, e o banco já
       manda no novo. Na segunda aba de A, velho.mandar(): o emissor atrasado tenta direto, e ninguém escreve nada, nem ele.
   13. Na segunda aba de A, var novo = ouvir("mestres:2") escreve phx_reply ok, e [SQL ping] aparece só nele. novo.mandar() não aparece
       em lugar nenhum. Em K, ouvir("mestres:2") escreve phx_reply error.
   14. Com a Sala ainda fechada em A. Em K, var todos = ouvir("todos:1") escreve phx_reply ok. Rode [SQL remover]. Em K, SEM recarregar:
       Removido da Sala, vejo() dá nenhum token, área nenhuma e 0 fichas, e guardado() dá nada. Rode [SQL ping] trocando 'mestres' por
       'todos': K não escreve nada.

   ESPECTADOR
   15. Em A, Fechar Sala. Abra outra com os mesmos dois Sem Ficha: J entra e traz o personagem, e K entra como espectador. Rode
       [SQL montar] com o código novo (saem três linhas) e cole o trecho do passo 3 em K com a SALA nova. Em K, vejo(): J e Lobo, nunca o
       Orc, e 0 fichas. Feche esta Sala também.

   COM IMAGEM, SE O WORKER DA MÍDIA JÁ ESTIVER NO AR
   16. Numa Sala com imagem no mapa (docs/vtt-t32-roteiro.md, passos 1 e 2), delegue a J, pela tela, uma criatura do outro lado da parede.
       Na aba Rede de J, copie o endereço de um GET de /m/ daquele lado. Feche a aba da Sala em A, espere 15 s e revogue por SQL. O lado
       some do mapa de J, e o mesmo endereço, pedido de novo com o login de J, dá 403.

   FIM
   17. Feche a Sala e volte os dois valores do passo 0.

   OS BLOCOS
       [SQL delegar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select r.nome, public.delegar(s.id, gen_random_uuid()::text, r.combatente, j.dono, 'moverEAgir', 'revogar') from public.salas s
         join public.sala_resumos r on r.sala_id = s.id and r.nome in ('Orc', 'NOME_K')
         join public.sala_resumos j on j.sala_id = s.id and j.nome = 'NOME_J' where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL revogar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select r.nome, public.encerrar_delegacao(s.id, gen_random_uuid()::text, r.combatente, 'revogada') from public.salas s
         join public.sala_resumos r on r.sala_id = s.id and r.nome in ('Orc', 'NOME_K')
         where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL intervir]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select r.nome, public.intervir(s.id, gen_random_uuid()::text, r.combatente, true) from public.salas s
         join public.sala_resumos r on r.sala_id = s.id and r.nome in ('Orc', 'NOME_K')
         where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL revelar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.gravar_nevoa(s.id, gen_random_uuid()::text, 'roteiro', 'p1', coalesce((select n.versao from public.sala_nevoa n
           where n.sala_id = s.id and n.cena_id = 'roteiro' and n.piso = 'p1'), 0), '{"ligada":true,"passos":[
           {"modo":"revelar","forma":{"tipo":"retangulo","pontos":[[0,0],[2048,2048]]}}
           ]}'::jsonb) from public.salas s where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL cobrir]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.gravar_nevoa(s.id, gen_random_uuid()::text, 'roteiro', 'p1', coalesce((select n.versao from public.sala_nevoa n
           where n.sala_id = s.id and n.cena_id = 'roteiro' and n.piso = 'p1'), 0), '{"ligada":true,"passos":[
           {"modo":"revelar","forma":{"tipo":"retangulo","pontos":[[0,0],[2048,2048]]}},
           {"modo":"cobrir","forma":{"tipo":"retangulo","pontos":[[0,1024],[1024,2048]]}}
           ]}'::jsonb) from public.salas s where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL descer]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.colocar_token(s.id, gen_random_uuid()::text, r.combatente, 'roteiro', 'p2', 300, 300, 0, false)
         from public.salas s join public.sala_resumos r on r.sala_id = s.id and r.nome = 'NOME_J' where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL subir]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.colocar_token(s.id, gen_random_uuid()::text, r.combatente, 'roteiro', 'p1', 300, 300, 0, false)
         from public.salas s join public.sala_resumos r on r.sala_id = s.id and r.nome = 'NOME_J' where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL compartilhar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.gravar_encontro(s.id, jsonb_build_object('opId', gen_random_uuid()::text, 'esperado', jsonb_build_object('versao', e.versao),
           'documento', jsonb_set(e.documento, '{regras}', coalesce(e.documento -> 'regras', '{}'::jsonb)
           || '{"visao":{"compartilhadaEntreJogadores":true}}'::jsonb)))
         from public.salas s join public.sala_encontro e on e.sala_id = s.id where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL separar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.gravar_encontro(s.id, jsonb_build_object('opId', gen_random_uuid()::text, 'esperado', jsonb_build_object('versao', e.versao),
           'documento', jsonb_set(e.documento, '{regras}', coalesce(e.documento -> 'regras', '{}'::jsonb)
           || '{"visao":{"compartilhadaEntreJogadores":false}}'::jsonb)))
         from public.salas s join public.sala_encontro e on e.sala_id = s.id where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL ping]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.emitir(s.id, 'mestres', null, 'ping', '{"cenaId":"roteiro","piso":"p1","x":1600,"y":500}'::jsonb) from public.salas s
         where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL rebaixar]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.promover_mestre(s.id, r.dono, false) from public.salas s
         join public.sala_resumos r on r.sala_id = s.id and r.nome = 'NOME_K' where s.codigo = 'CODIGO';
         commit;
       [fim]
       [SQL remover]
         begin; select set_config('request.jwt.claims', json_build_object('sub', dono, 'role', 'authenticated', 'is_anonymous', false)::text, true)
           from public.salas where codigo = 'CODIGO';
         select public.remover_membro(s.id, r.dono) from public.salas s
         join public.sala_resumos r on r.sala_id = s.id and r.nome = 'NOME_K' where s.codigo = 'CODIGO';
         commit;
       [fim]

   No aceite, separe o que este arquivo provou do que só o roteiro mostra. */
import { register } from "node:module";
import { IDENTIDADES } from "./prova-apoio.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const dist = process.argv[2] ?? process.env.PGLITE_DIST;
if (!dist) {
  console.error("Uso: node supabase/prova-acesso-pglite.mjs <pasta dist do @electric-sql/pglite>");
  process.exit(2);
}
await import("../src/systems/afty/afty-derive.js");
const VTT = "../src/systems/afty/encontros/vtt/";
const V = await import("../src/nuvem/sala-vtt.js");
const P = await import("../src/nuvem/sala-projetor.js");
const { COLUNAS, ErroDaSala, seguirMestres } = await import("../src/nuvem/sala-rede.js");
const { encontroDoDocumento } = await import("../src/nuvem/sala-lance.js");
const { espacosDoEncontro, tokensDoMapa } = await import(`${VTT}tokens.js`);
const { canonicoDaPrevia } = await import(`${VTT}telas/previa-de-jogador.js`);
const { PGlite } = await import(pathToFileURL(join(dist, "index.js")).href);
const { pgcrypto } = await import(pathToFileURL(join(dist, "contrib", "pgcrypto.js")).href);

/* ---------------------------------------------------------------- contagem */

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

/* ================================================================ 1. o arquivo inteiro, três vezes */

const SQL = readFileSync(new URL("./salas.sql", import.meta.url), "utf8");
const funcoes = async () => (await db.query(`select n.nspname || '.' || p.proname as f, count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'sala_interno') group by 1 order by 1`)).rows;
await db.exec(SQL);
const antesDeRepetir = await funcoes();
for (const vez of [2, 3]) {
  let erro = null;
  try { await db.exec(SQL); } catch (e) { erro = e.message; }
  t(`1. o salas.sql inteiro pela ${vez}ª vez`, erro, null);
}
t("1. aplicar de novo não cria função nem sobrecarga", await funcoes(), antesDeRepetir);
await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 20");

const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
const U = { M: uid("a1"), C: uid("c1"), L: uid("b1"), R: uid("b2"), A: uid("b3"), E: uid("e1"), X: uid("f1") };
const NOMES = { [U.M]: "Mestra", [U.C]: "Caio", [U.L]: "Lia", [U.R]: "Rui", [U.A]: "Ana", [U.E]: "Eva", [U.X]: "Fora" };
for (const [id, nome] of Object.entries(NOMES)) await db.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [id, J({ full_name: nome })]);

const vestir = async (tx, conta) => {
  await tx.exec("reset role");
  await tx.exec("set local role authenticated");
  await tx.query("select set_config('request.jwt.claims', $1, true)", [J({ sub: conta, role: "authenticated", is_anonymous: false })]);
};
async function como(conta, sql, params = []) {
  try {
    const rows = await db.transaction(async (tx) => { await vestir(tx, conta); return (await tx.query(sql, params)).rows; });
    return { rows };
  } catch (e) { return { erro: e.message }; }
}
const linhas = async (...a) => { const r = await como(...a); if (r.erro) bad.push(`erro inesperado: ${r.erro} em ${a[1]} ${J(a[2])?.slice(0, 200)}`); return r.rows ?? []; };
const su = async (sql, params = []) => (await db.query(sql, params)).rows;

/** Uma chamada pronta para rodar, de ensaio ou de verdade. */
const rpc = (conta, fn, args) => ({ conta, sql: `select public.${fn}(${args.map((_, i) => `$${i + 1}`).join(",")}) as r`, args });
const rodar = async ({ conta, sql, args }) => { const r = await como(conta, sql, args); return r.erro ?? r.rows[0]?.r; };
/** O erro da chamada, ou null. A função sem retorno volta texto vazio. */
const passou = (r) => (typeof r === "string" && r ? r : null);

/* ================================================================ a mesa de prova: uma Sala nova por caso, com o projetor desligado */

/* Duas cenas. A taverna tem o térreo (p1, Lia à esquerda e Rui à direita) e o porão (p2, Ana). A rua (c2) está vazia. */
const cenaDe = (pisos = ["p1", "p2"], extra = {}) => ({
  nome: "Taverna", largura: 2048, altura: 2048, grade: { celulaPx: 64, metrosPorCelula: 1 }, ambiente: { luz: "plena" },
  pisos: pisos.map((id, ordem) => ({ id, nome: id, ordem, paredes: [], portas: [], luzes: [], ...(extra[id] ?? {}) })),
});
const ESQUERDA = [0, 1, 8, 9, 16, 17, 24, 25];
const DIREITA = [2, 3, 10, 11, 18, 19, 26, 27];
const TUDO = [...ESQUERDA, ...DIREITA].sort((a, b) => a - b);
const LUGARES = {
  "pj-lia": ["c1", "p1", 300, 300], "pj-rui": ["c1", "p1", 1700, 300], "pj-ana": ["c1", "p2", 300, 300], "pj-caio": ["c1", "p1", 900, 1900],
  lobo: ["c1", "p1", 300, 1500], urso: ["c1", "p1", 1700, 1500], orc: ["c1", "p1", 600, 600],
};
const DONOS = { "pj-lia": U.L, "pj-rui": U.R, "pj-ana": U.A, "pj-caio": U.C };
/** O sha de mentira do retrato de um combatente. */
const sha = (id) => [...id].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("").padEnd(64, "0").slice(0, 64);
const criatura = (id, nome, visao) => ({ id, tipo: "criatura", motor: "afty", nome, visao, iniciativa: { total: 10, mod: 0 }, flags: { lado: "inimigo" } });
/* O que o projetor daria a cada conta. `delega` soma o que o Orc vê para o Rui. `junta` é a Visão Compartilhada. */
const VISTAS = {
  individual: {
    [U.L]: [["c1", "p1", ["pj-lia", "lobo"], ESQUERDA]], [U.R]: [["c1", "p1", ["pj-rui", "urso"], DIREITA]], [U.A]: [["c1", "p2", ["pj-ana"], TUDO]],
    [U.E]: [["c1", "p1", ["pj-lia", "pj-rui", "lobo", "urso", "pj-caio"], TUDO], ["c1", "p2", ["pj-ana"], TUDO]],
  },
};
VISTAS.delega = { ...VISTAS.individual, [U.R]: [["c1", "p1", ["pj-rui", "urso", "orc", "pj-lia", "lobo"], TUDO]] };
VISTAS.junta = {
  ...VISTAS.individual,
  [U.L]: [["c1", "p1", ["pj-lia", "lobo", "pj-rui", "urso", "pj-caio"], TUDO]], [U.R]: [["c1", "p1", ["pj-rui", "urso", "pj-lia", "lobo", "pj-caio"], TUDO]],
};

await su("update sala_interno.tetos set salas_por_dia = 1000, salas_guardadas = 1000"); // cada caso abre a própria mesa
let nOp = 0;
const op = () => `op${++nOp}`;
const salasAbertas = [];
async function mesa({ regras = {}, comNevoa = false, cenas = { c1: cenaDe(), c2: cenaDe(["p1"]) }, vistas = "individual", antes = null } = {}) {
  while (salasAbertas.length > 12) await su("delete from public.salas where id = $1", [salasAbertas.shift()]);
  const [sala] = await linhas(U.M, "select * from public.criar_sala('afty','abcd','Mesa',2)");
  const S = sala.sala_id;
  salasAbertas.push(S);
  const m = { S, codigo: sala.codigo, topicos: {} };
  const documento = {
    versao: 2, status: "ativo", rodada: 1, ativoId: "lobo", regras: { modo: "livre", excecoes: {}, ...regras },
    combatentes: [criatura("orc", "Orc", "oculta"), criatura("lobo", "Lobo", "nome"), criatura("urso", "Urso", "barra")],
  };
  await linhas(U.M, "select public.gravar_encontro($1,$2)", [S, J({ opId: op(), esperado: { versao: 0 }, documento })]);
  for (const [conta, papel] of [[U.C, "jogador"], [U.L, "jogador"], [U.R, "jogador"], [U.A, "jogador"], [U.E, "espectador"]]) {
    await linhas(conta, "select * from public.entrar_na_sala($1,'abcd',$2)", [sala.codigo, papel]);
  }
  for (const [id, conta] of Object.entries(DONOS)) {
    await linhas(conta, "select public.trazer_personagem($1,$2,$3,$4,$5,$6)", [S, op(), id, J({ id, chave: "sala" }), NOMES[conta], J({ total: 12, mod: 1, rolagem: 11 })]);
    for (const parte of ["ficha", "sessao"]) await linhas(conta, "select public.gravar_ficha($1,$2,$3,$4,0)", [S, id, parte, J({ de: id })]);
  }
  for (const id of ["orc", "lobo", "urso"]) await linhas(U.M, "select public.gravar_ficha($1,$2,'sessao',$3,0)", [S, id, J({ de: id })]);
  for (const id of Object.keys(LUGARES)) await linhas(U.M, "select public.publicar_resumo($1,$2,$3::jsonb)", [S, id, J({ pv: 10, pvMax: 40 })]);

  const versaoDaCena = async (cena) => Number((await su("select versao from public.sala_cenas where sala_id = $1 and cena_id = $2", [S, cena]))[0]?.versao ?? 0);
  m.cena = async (cena, dados) => rpc(U.M, "gravar_cena", [S, op(), cena, await versaoDaCena(cena), J(dados),
    J(dados.pisos.flatMap((p) => TUDO.map((bloco) => ({ piso: p.id, bloco, segmentos: { paredes: [], portas: [] } }))))]);
  for (const [cena, dados] of Object.entries(cenas)) t(`mesa: a cena ${cena} entra`, passou(await rodar(await m.cena(cena, dados))), null);
  m.nevoa = async (dados, piso = "p1", cena = "c1") => rpc(U.M, "gravar_nevoa", [S, op(), cena, piso,
    Number((await su("select versao from public.sala_nevoa where sala_id = $1 and cena_id = $2 and piso = $3", [S, cena, piso]))[0]?.versao ?? 0), J(dados)]);
  if (comNevoa) t("mesa: a névoa entra", passou(await rodar(await m.nevoa(comNevoa))), null);
  m.colocar = (id, [cena, piso, x, y], escondido = false) => rpc(U.M, "colocar_token", [S, op(), id, cena, piso, x, y, 0, escondido]);
  for (const [id, lugar] of Object.entries(LUGARES)) await rodar(m.colocar(id, lugar));
  for (const id of Object.keys(LUGARES)) await linhas(U.M, "select public.registrar_midia($1,$2,$3,'image/webp',10,$4)", [S, op(), sha(id), `${S}/retratos/${sha(id)}.webp`]);
  // Uma nota pública em cada piso: só lê quem tem área nele.
  for (const [cena, dados] of Object.entries(cenas)) for (const p of dados.pisos) {
    await linhas(U.M, "select public.gravar_desenho($1,$2,$3,$4,$5,$6,$7)", [S, op(), `nota-${cena}-${p.id}`, cena, p.id, J({ texto: "nota" }), J("todos")]);
  }
  await linhas(U.M, "select public.promover_mestre($1,$2)", [S, U.C]);

  m.lance = async (mudar, conta = U.M) => {
    const [a] = await su("select documento, versao from public.sala_encontro where sala_id = $1", [S]);
    return rpc(conta, "gravar_encontro", [S, J({ opId: op(), esperado: { versao: Number(a.versao) }, documento: mudar(structuredClone(a.documento)) })]);
  };
  m.combatente = (id, extra) => m.lance((d) => ({ ...d, combatentes: d.combatentes.map((c) => (c.id === id ? { ...c, ...extra } : c)) }));
  m.delegar = (id, para, { escopo = "moverEAgir", ate = "revogar", conta = U.M } = {}) => rpc(conta, "delegar", [S, op(), id, para, escopo, ate]);
  m.encerrar = (id, motivo, conta = U.M) => rpc(conta, "encerrar_delegacao", [S, op(), id, motivo]);
  m.epocas = async (conta) => {
    const [x] = await su(`select m.epoca_vista::int as vista, to_jsonb(o) -> 'memorias' ->> m.conta::text as memoria
      from public.sala_membros m join public.sala_ordem_mestre o on o.sala_id = m.sala_id where m.sala_id = $1 and m.conta = $2`, [S, conta]);
    return { vista: x.vista, memoria: Number(x.memoria ?? 0) };
  };
  m.daSala = async () => (await su("select epoca_mestres::int as mestres, epoca_todos::int as todos from public.salas where id = $1", [S]))[0];

  /** Grava a vista de cada conta pela porta do projetor, e apaga o mandato: dali em diante não há projetor nenhum. */
  m.darVista = async (quais) => {
    await linhas(U.M, "select public.assumir_projetor($1,'prova',1)", [S]);
    const lote = [];
    for (const [conta, itens] of Object.entries(quais)) {
      const { vista } = await m.epocas(conta);
      for (const [cenaId, piso, ids, blocos] of itens) {
        lote.push({
          conta, cenaId, piso, epoca: vista, area: { poligono: [[[0, 0], [2048, 0], [2048, 2048]]], memoria: null, elementos: null }, blocos,
          tokens: ids.map((id) => ({ combatenteId: id, x: 1, y: 1, elevacao: 0, lado: 1, retrato: sha(id) })),
        });
      }
      m.topicos[conta] = `sala:${S}:p:${conta}:${vista}`;
    }
    const versao = (await su("select versao from sala_interno.canonico where sala_id = $1", [S]))[0].versao;
    const [{ r }] = await linhas(U.M, "select public.gravar_vistas($1,'prova',$2,$3) as r", [S, versao, J(lote)]);
    t("mesa: a vista entra inteira", [r?.gravadas, r?.recusadas], [lote.length, []]);
    await su("delete from public.sala_projetor where sala_id = $1", [S]);
  };

  /** Tudo o que a conta alcança agora, lido COMO ela (RLS e a porta da mídia). `tx` é a transação em curso, se houver. */
  m.alcance = async (conta, tx = null) => {
    if (!tx) { let r; await db.transaction(async (x) => { r = await m.alcance(conta, x); }); return r; }
    await vestir(tx, conta);
    const q = async (sql, p = [S]) => (await tx.query(sql, p)).rows.map((x) => x.v);
    const lista = (v) => v.join(" ");
    const r = {
      ve: lista(await q("select combatente || '@' || cena_id || '/' || piso as v from public.sala_vista_tokens where sala_id = $1 and x is not null order by combatente")),
      barra: lista(await q("select combatente as v from public.sala_vista_tokens where sala_id = $1 and barra is not null order by combatente")),
      area: lista(await q("select cena_id || '/' || piso as v from public.sala_vista_area where sala_id = $1 and area is not null order by 1")),
      blocos: (await q("select bloco as v from public.sala_acesso_blocos where sala_id = $1")).length,
      geometria: (await q("select bloco as v from public.sala_cena_blocos where sala_id = $1")).length,
      imagens: (await q(`select 1 as v from public.salas s, (values ('c1/p1'), ('c1/p2'), ('c2/p1')) p (l), generate_series(0, 63) b
        where s.id = $1 and sala_interno.pode_ler_midia(s.id::text || '/' || p.l || '/' || b || '.webp')`)).length,
      borda: lista(await q(`select p.l as v from (values ('c1/p1'), ('c1/p2'), ('c2/p1')) p (l)
        where sala_interno.pode_ler_midia($1::text || '/vistas/' || $2::text || '/' || p.l || '/0-0123456789abcdef.webp') order by 1`, [S, conta])),
      retratos: lista(await q(`select x.id as v from jsonb_each_text($2::jsonb) x (id, sha)
        where sala_interno.pode_ler_midia($1::text || '/retratos/' || x.sha || '.webp') order by 1`, [S, J(Object.fromEntries(Object.keys(LUGARES).map((id) => [id, sha(id)])))])),
      notas: lista(await q("select cena_id || '/' || piso as v from public.sala_desenhos where sala_id = $1 order by 1")),
      fichas: lista(await q("select distinct combatente as v from public.sala_fichas where sala_id = $1 order by 1")),
      topico: (await q("select sala_interno.pode_ouvir($1) as v", [m.topicos[conta] ?? `sala:${S}:p:${conta}:1`]))[0],
    };
    // A linha do token fica, sem o lugar. A conta a lê pela tabela, então nada dele pode sobrar nela, nem o que a porta da mídia já recusa.
    // (O apelido é `linha` porque a tabela tem uma coluna `x`, e `to_jsonb(x)` leria a coluna.)
    const sobras = lista(await q(`select combatente || ':' || k as v from public.sala_vista_tokens linha, jsonb_each_text(to_jsonb(linha)) c (k, valor)
      where sala_id = $1 and linha.x is null and valor is not null and k in ('cena_id', 'piso', 'y', 'elevacao', 'versao', 'barra', 'retrato') order by 1`));
    await tx.exec("reset role");
    return sobras ? { ...r, sobras } : r;
  };
  /** Roda a ação numa transação que é desfeita, e devolve o que as contas alcançam ali dentro. */
  m.ensaiar = async (acao, contas) => {
    const saida = {};
    try {
      await db.transaction(async (tx) => {
        await vestir(tx, acao.conta);
        await tx.query(acao.sql, acao.args);
        for (const c of contas) saida[c] = await m.alcance(c, tx);
        await tx.rollback();
      });
    } catch (e) { return Object.fromEntries(contas.map((c) => [c, e.message])); }
    return saida;
  };
  await antes?.(m);
  if (vistas) await m.darVista(typeof vistas === "string" ? VISTAS[vistas] : vistas);
  return m;
}

/* O que cada conta alcança com a vista inteira. */
const vazia = { ve: "", barra: "", area: "", blocos: 0, geometria: 0, imagens: 0, borda: "", retratos: "", notas: "", fichas: "", topico: false };
/** Só o próprio token no lugar em que está, com o retrato dele e a própria ficha. */
const soOProprio = (id, lugar = "c1/p1", fichas = id) => ({ ...vazia, ve: `${id}@${lugar}`, barra: id, retratos: id, fichas });
const CHEIA = {
  [U.L]: { ve: "lobo@c1/p1 pj-lia@c1/p1", barra: "pj-lia", area: "c1/p1", blocos: 8, geometria: 8, imagens: 8, borda: "c1/p1", retratos: "lobo pj-lia", notas: "c1/p1", fichas: "pj-lia", topico: true },
  [U.R]: { ve: "pj-rui@c1/p1 urso@c1/p1", barra: "pj-rui urso", area: "c1/p1", blocos: 8, geometria: 8, imagens: 8, borda: "c1/p1", retratos: "pj-rui urso", notas: "c1/p1", fichas: "pj-rui", topico: true },
  [U.A]: { ve: "pj-ana@c1/p2", barra: "pj-ana", area: "c1/p2", blocos: 16, geometria: 16, imagens: 16, borda: "c1/p2", retratos: "pj-ana", notas: "c1/p2", fichas: "pj-ana", topico: true },
  [U.E]: {
    ve: "lobo@c1/p1 pj-ana@c1/p2 pj-caio@c1/p1 pj-lia@c1/p1 pj-rui@c1/p1 urso@c1/p1", barra: "pj-ana pj-caio pj-lia pj-rui urso", area: "c1/p1 c1/p2", blocos: 32,
    geometria: 32, imagens: 32, borda: "c1/p1 c1/p2", retratos: "lobo pj-ana pj-caio pj-lia pj-rui urso", notas: "c1/p1 c1/p2", fichas: "", topico: true,
  },
};
const DELEGADO = {
  ve: "lobo@c1/p1 orc@c1/p1 pj-lia@c1/p1 pj-rui@c1/p1 urso@c1/p1", barra: "orc pj-lia pj-rui urso", area: "c1/p1", blocos: 16, geometria: 16, imagens: 16, borda: "c1/p1",
  retratos: "lobo orc pj-lia pj-rui urso", notas: "c1/p1", fichas: "orc pj-rui", topico: true,
};
const JUNTA = {
  ve: "lobo@c1/p1 pj-caio@c1/p1 pj-lia@c1/p1 pj-rui@c1/p1 urso@c1/p1", barra: "pj-caio pj-lia pj-rui urso", area: "c1/p1", blocos: 16, geometria: 16, imagens: 16, borda: "c1/p1",
  retratos: "lobo pj-caio pj-lia pj-rui urso", notas: "c1/p1", topico: true,
};
const semVista = (v) => ({ ...v, area: "", blocos: 0, geometria: 0, imagens: 0, borda: "", notas: "" });

/* UM CASO DE PERDA. `contas` diz, para cada conta, o que ela alcança antes e depois, e o tipo da perda:
     direito   a conta perdeu a autorização de ver: a época sobe, e a memória de exploração morre junto;
     lugar     a conta deixou de estar ali: a época sobe, e a memória do que ela já viu fica;
     nada      ela não perdeu nada: a época não sobe, e a vista não pisca. */
async function perder(nome, m, acao, contas) {
  const ids = Object.keys(contas);
  const epocas = {};
  for (const c of ids) {
    epocas[c] = await m.epocas(c);
    t(`${nome}, ${NOMES[c]}: antes`, await m.alcance(c), contas[c].antes);
  }
  const dentro = await m.ensaiar(acao, ids);
  for (const c of ids) {
    t(`${nome}, ${NOMES[c]}: na mesma transação`, dentro[c], contas[c].depois);
    t(`${nome}, ${NOMES[c]}: desfazer a transação devolve tudo`, await m.alcance(c), contas[c].antes);
  }
  t(`${nome}: sem projetor nenhum`, (await su("select 1 from public.sala_projetor where sala_id = $1", [m.S])).length, 0);
  t(`${nome}: a ação passa`, passou(await rodar(acao)), null);
  for (const c of ids) {
    const { depois, tipo } = contas[c];
    const e = await m.epocas(c);
    t(`${nome}, ${NOMES[c]}: depois`, await m.alcance(c), depois);
    t(`${nome}, ${NOMES[c]}: a época ${tipo === "nada" ? "não sobe" : "sobe uma vez só"}`, e.vista - epocas[c].vista, tipo === "nada" ? 0 : 1);
    t(`${nome}, ${NOMES[c]}: a memória de exploração ${tipo === "direito" ? "morre junto" : "fica"}`, e.memoria, tipo === "direito" ? e.vista : epocas[c].memoria);
  }
}
const igual = (v) => ({ antes: v, depois: v, tipo: "nada" });
const naoPerde = (...contas) => Object.fromEntries(contas.map((c) => [c, igual(CHEIA[c])]));

/* ================================================================ 2. perder o DIREITO: a delegação, o papel, a Sala, o dono, a Visão Compartilhada */

const comDelegacao = (opcoes = {}) => mesa({ vistas: "delega", antes: async (m) => { t("mesa: delega", passou(await rodar(m.delegar("orc", U.R, opcoes))), null); }, ...(opcoes.mesa ?? {}) });
const PERDE_A_DELEGACAO = { antes: DELEGADO, depois: soOProprio("pj-rui"), tipo: "direito" };
{
  const m = await comDelegacao();
  await perder("2. revogar", m, m.encerrar("orc", "revogada"), { [U.R]: PERDE_A_DELEGACAO, ...naoPerde(U.L, U.A, U.E) });
}
{
  // O Orc é Oculto, e a delegação dele é segredo dos Mestres e do Rui. Quem abre a aba Rede vê o fim dela como qualquer outra perda.
  const m = await comDelegacao();
  const doRui = async (conta) => (await linhas(conta, "select to_jsonb(x) - 'epoca_vista' as j, x.epoca_vista::int as epoca from public.sala_membros x where sala_id = $1 and conta = $2", [m.S, U.R]))[0];
  const antes = await doRui(U.L);
  await rodar(m.encerrar("orc", "revogada"));
  const depois = await doRui(U.L);
  t("2. para os colegas, o fim da delegação secreta é só a época do Rui que andou", [J(depois.j) === J(antes.j), depois.epoca - antes.epoca], [true, 1]);
  const memorias = {};
  for (const c of [U.M, U.C, U.L, U.R, U.E]) memorias[NOMES[c]] = (await linhas(c, "select memorias from public.sala_ordem_mestre where sala_id = $1", [m.S])).map((x) => Object.keys(x.memorias).map((k) => NOMES[k]));
  t("2. e só os Mestres leem que ele perdeu um direito", Object.values(memorias), [[[NOMES[U.R]]], [[NOMES[U.R]]], [], [], []]);
  // A perda de outra conta não apaga a marca dele: sem ela, a memória de antes da revogação voltaria a valer.
  const doRuiAgora = await m.epocas(U.R);
  await rodar(await m.combatente("pj-lia", { dono: { conta: U.A, papel: "jogador" } }));
  t("2. a perda da Lia não apaga a marca do Rui", [await m.epocas(U.R), await m.epocas(U.L)], [doRuiAgora, { vista: 2, memoria: 2 }]);
}
{
  const m = await comDelegacao();
  await perder("2. devolver", m, m.encerrar("orc", "devolvida", U.R), { [U.R]: PERDE_A_DELEGACAO, ...naoPerde(U.L) });
}
{
  // Lia delega o próprio personagem e retoma: a ficha dela também fecha para o Rui.
  const vistas = { ...VISTAS.individual, [U.R]: [["c1", "p1", ["pj-rui", "urso", "pj-lia", "lobo"], TUDO]] };
  const m = await mesa({ vistas, antes: async (x) => { await rodar(x.delegar("pj-lia", U.R, { conta: U.L })); } });
  const antes = { ...DELEGADO, ve: "lobo@c1/p1 pj-lia@c1/p1 pj-rui@c1/p1 urso@c1/p1", barra: "pj-lia pj-rui urso", retratos: "lobo pj-lia pj-rui urso", fichas: "pj-lia pj-rui" };
  await perder("2. retomar", m, m.encerrar("pj-lia", "retomada", U.L), { [U.R]: { antes, depois: soOProprio("pj-rui"), tipo: "direito" }, ...naoPerde(U.L, U.E) });
}
for (const [ate, nome, mudar] of [
  ["fimDoTurno", "expirar no Fim do Turno", (d) => ({ ...d, ativoId: "urso" })],
  ["fimDaRodada", "expirar no Fim da Rodada", (d) => ({ ...d, rodada: 2 })],
  ["fimDoEncontro", "expirar no Fim do Encontro", (d) => ({ ...d, status: "finalizado", ativoId: null })],
]) {
  const m = await comDelegacao({ ate });
  // O Fim do Turno é o do combatente delegado: a vez chega a ele, e a perda é quando ela passa (A5).
  if (ate === "fimDoTurno") t("2. a vez chega ao delegado", passou(await rodar(await m.lance((d) => ({ ...d, ativoId: "orc" })))), null);
  await perder(`2. ${nome}`, m, await m.lance(mudar), { [U.R]: PERDE_A_DELEGACAO, ...naoPerde(U.L, U.E) });
}
{
  const m = await comDelegacao();
  await perder("2. suspender (Intervir)", m, rpc(U.M, "intervir", [m.S, op(), "orc", true]), { [U.R]: PERDE_A_DELEGACAO, ...naoPerde(U.L, U.A, U.E) });
  t("2. encerrar a intervenção devolve o token da delegada, e a área espera o projetor", [passou(await rodar(rpc(U.M, "intervir", [m.S, op(), "orc", false]))), await m.alcance(U.R)],
    [null, { ...soOProprio("pj-rui"), ve: "orc@c1/p1 pj-rui@c1/p1", fichas: "orc pj-rui", topico: false }]);
}
{
  // Escopo Mover: a posição e a visão, sem a ficha e sem a barra. A perda é a mesma.
  const m = await comDelegacao({ escopo: "mover" });
  await perder("2. revogar, com o escopo Mover", m, m.encerrar("orc", "revogada"),
    { [U.R]: { antes: { ...DELEGADO, barra: "pj-lia pj-rui urso", fichas: "pj-rui" }, depois: soOProprio("pj-rui"), tipo: "direito" } });
}

/* O que só um Mestre lê, mais o segredo do Apelido Opaco. */
const DO_MESTRE = ["sala_encontro", "sala_cenas", "sala_tokens", "sala_nevoa", "sala_midia", "sala_ordem_mestre", "sala_extensoes_mestre"];
const canonico = async (m, conta, tx) => {
  await vestir(tx, conta);
  const n = {};
  for (const tab of DO_MESTRE) n[tab] = (await tx.query(`select 1 from public.${tab} where sala_id = $1`, [m.S])).rows.length;
  n.topico = (await tx.query("select sala_interno.pode_ouvir($1) as v", [`sala:${m.S}:mestres:1`])).rows[0].v;
  await tx.exec("reset role");
  return n;
};
const NADA_DO_MESTRE = { ...Object.fromEntries(DO_MESTRE.map((x) => [x, 0])), topico: false };
{
  // Caio jogou antes de virar Mestre: a linha velha dele está no lugar de antes, e o token andou depois.
  const m = await mesa({ comNevoa: { ligada: true, passos: [{ modo: "revelar", forma: { tipo: "retangulo", pontos: [[0, 0], [2048, 2048]] } }] } });
  await rodar(rpc(U.M, "ativar_extensao", [m.S, op(), "clima", J({ nome: "Clima" }), J({}), J({ segredo: 1 })]));
  await rodar(m.colocar("pj-caio", ["c1", "p2", 777, 888]));
  const acao = rpc(U.M, "promover_mestre", [m.S, U.C, false]);
  let antes; let dentro;
  await db.transaction(async (tx) => { antes = await canonico(m, U.C, tx); });
  await db.transaction(async (tx) => { await vestir(tx, U.M); await tx.query(acao.sql, acao.args); dentro = await canonico(m, U.C, tx); await tx.rollback(); });
  t("2. rebaixar: o co-Mestre lia tudo", Object.values(antes).every((v) => v === true || v > 0), true);
  t("2. rebaixar: na mesma transação, nada do que é de Mestre", dentro, NADA_DO_MESTRE);
  const doCaio = { ...soOProprio("pj-caio", "c1/p2"), barra: "", retratos: "" };
  t("2. rebaixar: na mesma transação, só o próprio token, onde ele está agora", (await m.ensaiar(acao, [U.C]))[U.C], doCaio);
  const e = await m.epocas(U.C);
  t("2. rebaixar passa", passou(await rodar(acao)), null);
  t("2. rebaixado: só o próprio token", await m.alcance(U.C), doCaio);
  t("2. rebaixado: na posição do banco, e não na de antes de virar Mestre",
    (await linhas(U.C, "select x::int as x, y::int as y, versao is not null as controla from public.sala_vista_tokens where sala_id = $1 and x is not null", [m.S])), [{ x: 777, y: 888, controla: true }]);
  t("2. rebaixado: a época e a memória dele sobem", [(await m.epocas(U.C)).vista - e.vista, (await m.epocas(U.C)).memoria], [1, e.vista + 1]);
  t("2. rebaixar muda o tópico dos Mestres e deixa o de todos", await m.daSala(), { mestres: 2, todos: 1 });
  t("2. rebaixar não mexe em quem joga", [await m.alcance(U.L), await m.alcance(U.R)], [CHEIA[U.L], CHEIA[U.R]]);
}
{
  const m = await comDelegacao();
  await linhas(U.R, "select public.gravar_operacao($1,'pedido',$2)", [m.S, J({ id: "p1", tipo: "dano", alvo: "lobo", autor: { combatente: "orc" }, delta: [] })]);
  await perder("2. remover", m, rpc(U.M, "remover_membro", [m.S, U.R]), { [U.R]: { antes: DELEGADO, depois: vazia, tipo: "direito" }, ...naoPerde(U.L, U.A, U.E) });
  t("2. remover: a delegação acaba e o pedido cai", [await su("select motivo from public.sala_delegacoes where sala_id = $1 and encerrada_em is not null", [m.S]),
    await su("select estado_pedido as e from public.sala_operacoes where sala_id = $1 and operacao_id = 'p1'", [m.S])], [[{ motivo: "revogada" }], [{ e: "recusado" }]]);
  t("2. remover muda os dois tópicos da Sala", await m.daSala(), { mestres: 2, todos: 2 });
  t("2. removido: nenhuma tabela da Sala, fora a própria linha de membro", (await Promise.all((await su(`select table_name as n from information_schema.tables
    where table_schema = 'public' and table_name like 'sala\\_%'`)).map(async ({ n }) => ((await como(U.R, `select 1 from public.${n} where sala_id = $1`, [m.S])).rows ?? []).length && n))).filter(Boolean), ["sala_membros"]);
}
{
  const m = await mesa();
  const acao = await m.combatente("pj-lia", { dono: { conta: U.A, papel: "jogador" } });
  await perder("2. dono trocado", m, acao, { [U.L]: { antes: CHEIA[U.L], depois: vazia, tipo: "direito" }, ...naoPerde(U.R, U.E) });
  t("2. dono trocado: o dono novo recebe o token e a ficha", [(await m.alcance(U.A)).ve, (await m.alcance(U.A)).fichas], ["pj-ana@c1/p2 pj-lia@c1/p1", "pj-ana pj-lia"]);
}
{
  // No mesmo lance, o Rui perde a delegação do Orc (que saiu do Encontro) e o próprio personagem. Uma época só, e nada fica.
  const m = await comDelegacao();
  const acao = await m.lance((d) => ({ ...d, combatentes: d.combatentes.filter((c) => c.id !== "orc").map((c) => (c.id === "pj-rui" ? { ...c, dono: { conta: U.A, papel: "jogador" } } : c)) }));
  await perder("2. delegado e dono antigo no mesmo lance", m, acao, { [U.R]: { antes: DELEGADO, depois: vazia, tipo: "direito" }, ...naoPerde(U.L) });
}
{
  const visao = { compartilhadaEntreJogadores: true };
  const compartilhada = {
    [U.L]: { antes: { ...JUNTA, fichas: "pj-lia" }, depois: soOProprio("pj-lia"), tipo: "direito" }, [U.R]: { antes: { ...JUNTA, fichas: "pj-rui" }, depois: soOProprio("pj-rui"), tipo: "direito" },
    [U.A]: { antes: CHEIA[U.A], depois: soOProprio("pj-ana", "c1/p2"), tipo: "direito" }, // sozinha no porão, a memória dela pode ter o que o grupo viu lá
  };
  for (const [nome, regras] of [["desligar a Visão Compartilhada", { modo: "livre", excecoes: {}, visao: { compartilhadaEntreJogadores: false } }], ["o lance sem regras", undefined]]) {
    const m = await mesa({ vistas: "junta", regras: { visao } });
    // A espectadora segue com a visão do grupo: para ela nada mudou.
    await perder(`2. ${nome}`, m, await m.lance((d) => ({ ...d, regras })), { ...compartilhada, ...naoPerde(U.E) });
  }
}

/* ================================================================ 3. sair do LUGAR: névoa, piso, cena, Tirar da Cena, combatente que saiu, luz, arte */

const REVELADA = { modo: "revelar", forma: { tipo: "retangulo", pontos: [[0, 0], [2048, 2048]] } };
const COBRE = { modo: "cobrir", forma: { tipo: "retangulo", pontos: [[0, 1024], [1024, 2048]] } };
const REVELA = { modo: "revelar", forma: { tipo: "circulo", pontos: [[300, 1500], [400, 1500]] } };
const PERDE_O_LUGAR = {
  [U.L]: { antes: CHEIA[U.L], depois: soOProprio("pj-lia"), tipo: "lugar" }, [U.R]: { antes: CHEIA[U.R], depois: soOProprio("pj-rui"), tipo: "lugar" },
  [U.E]: { antes: CHEIA[U.E], depois: vazia, tipo: "lugar" },
};
for (const [nome, comNevoa, nova] of [
  ["cobrir de novo uma parte", { ligada: true, passos: [REVELADA] }, { ligada: true, passos: [REVELADA, COBRE] }],
  ["Cobrir Tudo", { ligada: true, passos: [REVELADA] }, { ligada: true, passos: [] }],
  ["a primeira névoa do piso", false, { ligada: true, passos: [REVELA] }],
  ["ligar a névoa que estava desligada", { ligada: false, passos: [REVELA] }, { ligada: true, passos: [REVELA] }],
  ["desfazer um Revelar", { ligada: true, passos: [REVELADA, REVELA] }, { ligada: true, passos: [REVELADA] }],
]) {
  const m = await mesa({ comNevoa });
  // A névoa é do térreo: a Ana, no porão, não pisca.
  await perder(`3. ${nome}`, m, await m.nevoa(nova), { ...PERDE_O_LUGAR, ...naoPerde(U.A) });
}
{
  // A névoa que veio na cena (a do planejamento) vale até o piso ter linha própria.
  const m = await mesa({ cenas: { c1: cenaDe(["p1", "p2"], { p1: { nevoa: { ligada: true, passos: [REVELADA] } } }), c2: cenaDe(["p1"]) } });
  await perder("3. cobrir pela cena", m, await m.cena("c1", cenaDe(["p1", "p2"], { p1: { nevoa: { ligada: true, passos: [REVELADA, COBRE] } } })), { ...PERDE_O_LUGAR, ...naoPerde(U.A) });
}
{
  const m = await mesa();
  await perder("3. mudar de piso", m, m.colocar("pj-lia", ["c1", "p2", 500, 500]), {
    [U.L]: { antes: CHEIA[U.L], depois: soOProprio("pj-lia", "c1/p2"), tipo: "lugar" },
    [U.E]: PERDE_O_LUGAR[U.E], // a espectadora via o térreo também pelos olhos da Lia
    ...naoPerde(U.R, U.A), // sem Visão Compartilhada, o Rui não via por ela
  });
}
{
  const m = await mesa();
  await perder("3. mudar de cena", m, m.colocar("pj-rui", ["c2", "p1", 500, 500]),
    { [U.R]: { antes: CHEIA[U.R], depois: soOProprio("pj-rui", "c2/p1"), tipo: "lugar" }, [U.E]: PERDE_O_LUGAR[U.E], ...naoPerde(U.L, U.A) });
}
{
  // Com a Visão Compartilhada, quem ficou também perde o que só via por quem subiu.
  const m = await mesa({ vistas: "junta", regras: { visao: { compartilhadaEntreJogadores: true } } });
  await perder("3. mudar de piso com a Visão Compartilhada", m, m.colocar("pj-lia", ["c1", "p2", 500, 500]), {
    [U.L]: { antes: { ...JUNTA, fichas: "pj-lia" }, depois: soOProprio("pj-lia", "c1/p2"), tipo: "lugar" },
    [U.R]: { antes: { ...JUNTA, fichas: "pj-rui" }, depois: soOProprio("pj-rui"), tipo: "lugar" }, [U.E]: PERDE_O_LUGAR[U.E], ...naoPerde(U.A),
  });
}
{
  const m = await comDelegacao();
  await perder("3. a delegada muda de piso", m, m.colocar("orc", ["c1", "p2", 500, 500]), {
    [U.R]: { antes: DELEGADO, depois: { ...soOProprio("pj-rui", "c1/p1", "orc pj-rui"), ve: "orc@c1/p2 pj-rui@c1/p1", barra: "orc pj-rui", retratos: "orc pj-rui" }, tipo: "lugar" },
    ...naoPerde(U.L, U.A, U.E),
  });
}
{
  const m = await mesa();
  await perder("3. Tirar da Cena", m, rpc(U.M, "tirar_token", [m.S, op(), "pj-lia"]),
    { [U.L]: { antes: CHEIA[U.L], depois: { ...vazia, fichas: "pj-lia" }, tipo: "lugar" }, [U.E]: PERDE_O_LUGAR[U.E], ...naoPerde(U.R, U.A) });
}
{
  const m = await mesa();
  await perder("3. o jogador retira o próprio personagem", m, rpc(U.L, "retirar_personagem", [m.S, op(), "pj-lia"]),
    { [U.L]: { antes: CHEIA[U.L], depois: vazia, tipo: "lugar" }, [U.E]: PERDE_O_LUGAR[U.E], ...naoPerde(U.R, U.A) });
}
{
  const m = await mesa({ vistas: "junta", regras: { visao: { compartilhadaEntreJogadores: true } } });
  await perder("3. o personagem sai do Encontro com a Visão Compartilhada", m, await m.lance((d) => ({ ...d, combatentes: d.combatentes.filter((c) => c.id !== "pj-lia") })), {
    [U.L]: { antes: { ...JUNTA, fichas: "pj-lia" }, depois: vazia, tipo: "lugar" },
    [U.R]: { antes: { ...JUNTA, fichas: "pj-rui" }, depois: soOProprio("pj-rui"), tipo: "lugar" }, ...naoPerde(U.A),
  });
}
{
  const m = await mesa();
  await perder("3. o piso sai da cena", m, await m.cena("c1", cenaDe(["p1"])), {
    [U.A]: { antes: CHEIA[U.A], depois: soOProprio("pj-ana", "c1/p2"), tipo: "lugar" }, [U.E]: PERDE_O_LUGAR[U.E], ...naoPerde(U.L, U.R),
  });
}
{
  const luz = (extra) => cenaDe(["p1", "p2"], { p1: { luzes: [{ id: "l1", x: 1000, y: 1000, raioClaroM: 3, raioPenumbraM: 6, intensidade: 1, ligada: true, escondida: false, visaoCompartilhada: true, ...extra }] } });
  for (const [nome, depois] of [["apagada", luz({ ligada: false })], ["escondida", luz({ escondida: true })], ["sem a marca", luz({ visaoCompartilhada: false })], ["tirada", cenaDe()],
    ["sem raio", luz({ raioClaroM: 0, raioPenumbraM: 0 })], ["sem intensidade", luz({ intensidade: 0 })]]) {
    const m = await mesa({ cenas: { c1: luz({}), c2: cenaDe(["p1"]) } });
    await perder(`3. a luz compartilhada ${nome}`, m, await m.cena("c1", depois), { ...PERDE_O_LUGAR, ...naoPerde(U.A) });
  }
  // Presa ao Lobo, ela sai do piso com ele, e ninguém mais vê por ela.
  for (const [nome, fazer] of [["muda de piso", (m) => m.colocar("lobo", ["c1", "p2", 500, 500])], ["é tirado da cena", (m) => rpc(U.M, "tirar_token", [m.S, op(), "lobo"])],
    ["sai do Encontro", (m) => m.lance((d) => ({ ...d, ativoId: "urso", combatentes: d.combatentes.filter((c) => c.id !== "lobo") }))]]) {
    const m = await mesa({ cenas: { c1: luz({ presaA: "lobo" }), c2: cenaDe(["p1"]) } });
    await perder(`3. o token com a luz do grupo ${nome}`, m, await fazer(m), { ...PERDE_O_LUGAR, ...naoPerde(U.A) });
  }
  const m = await mesa({ cenas: { c1: luz({}), c2: cenaDe(["p1"]) } });
  await perder("3. a luz compartilhada anda dentro do piso", m, await m.cena("c1", luz({ x: 200, raioPenumbraM: 5 })), naoPerde(U.L, U.R, U.A, U.E)); // é do projetor
}
{
  // No modo Padrão o bloco vai inteiro. No Estrito, a borda é mascarada: o inteiro de antes não pode ficar.
  const m = await mesa({ regras: { arteDoMapa: "padrao" } });
  await perder("3. a arte do mapa de Padrão para Estrito", m, await m.lance((d) => ({ ...d, regras: { ...d.regras, arteDoMapa: "estrito" } })),
    { ...PERDE_O_LUGAR, [U.A]: { antes: CHEIA[U.A], depois: soOProprio("pj-ana", "c1/p2"), tipo: "lugar" } });
}

/* ================================================================ 4. o TOKEN que sai da vista: a posição, o retrato e a barra */

const sem = (v, id) => ({ ...v, ve: v.ve.split(" ").filter((x) => !x.startsWith(`${id}@`)).join(" "), ...Object.fromEntries(["barra", "retratos"].map((k) => [k, v[k].split(" ").filter((x) => x !== id).join(" ")])) });
/* O Lobo é Só Nome (a Lia o vê) e o Urso é Barra (o Rui o vê). A Eva vê os dois. */
for (const [id, visto, outro] of [["lobo", U.L, U.R], ["urso", U.R, U.L]]) {
  for (const [nome, fazer] of [
    ["Oculta pelo lance", (m) => m.combatente(id, { visao: "oculta" })], ["Esconder no Mapa", (m) => m.colocar(id, LUGARES[id], true)],
    ["Tirar da Cena", (m) => rpc(U.M, "tirar_token", [m.S, op(), id])], ["o inimigo muda de piso", (m) => m.colocar(id, ["c1", "p2", 500, 500])],
    ["o combatente sai do Encontro", (m) => m.lance((d) => ({ ...d, ativoId: id === "lobo" ? "urso" : "lobo", combatentes: d.combatentes.filter((c) => c.id !== id) }))],
  ]) {
    const m = await mesa();
    // Ninguém via pelos olhos do inimigo: só a linha dele sai, e a vista das contas não pisca.
    await perder(`4. ${id}, ${nome}`, m, await fazer(m), {
      ...Object.fromEntries([visto, U.E].map((c) => [c, { antes: CHEIA[c], depois: sem(CHEIA[c], id), tipo: "nada" }])), ...naoPerde(outro, U.A),
    });
  }
}
{
  // A criatura delegada que vira Oculta continua com o delegado, e só com ele.
  const m = await mesa({ antes: async (x) => { await rodar(x.delegar("lobo", U.R)); }, vistas: { ...VISTAS.individual, [U.R]: [["c1", "p1", ["pj-rui", "urso", "lobo"], DIREITA]] } });
  const rui = { ...CHEIA[U.R], ve: "lobo@c1/p1 pj-rui@c1/p1 urso@c1/p1", barra: "lobo pj-rui urso", retratos: "lobo pj-rui urso", fichas: "lobo pj-rui" };
  await perder("4. a delegada vira Oculta", m, await m.combatente("lobo", { visao: "oculta" }), { [U.L]: { antes: CHEIA[U.L], depois: sem(CHEIA[U.L], "lobo"), tipo: "nada" }, [U.R]: igual(rui) });
}
{
  const semBarra = (v) => ({ ...v, barra: v.barra.split(" ").filter((x) => x !== "urso").join(" ") });
  const m = await mesa();
  await perder("4. a criatura cai de Barra para Só Nome", m, await m.combatente("urso", { visao: "nome" }),
    { [U.R]: { antes: CHEIA[U.R], depois: semBarra(CHEIA[U.R]), tipo: "nada" }, [U.E]: { antes: CHEIA[U.E], depois: semBarra(CHEIA[U.E]), tipo: "nada" } });
}
{
  // O delegado em Mover e Agir segue com a faixa da delegada.
  const m = await mesa({ antes: async (x) => { await rodar(x.delegar("urso", U.R)); } });
  await perder("4. a delegada cai de Barra para Só Nome", m, await m.combatente("urso", { visao: "nome" }), { [U.R]: igual({ ...CHEIA[U.R], fichas: "pj-rui urso" }) });
}

/* ================================================================ 5. quem NÃO perde nada não pisca */

{
  const m = await mesa({ comNevoa: { ligada: true, passos: [REVELADA] } });
  await perder("5. Revelar mais", m, await m.nevoa({ ligada: true, passos: [REVELADA, REVELA] }), naoPerde(U.L, U.R, U.A, U.E));
  await perder("5. desligar a névoa", m, await m.nevoa({ ligada: false, passos: [REVELADA, REVELA] }), naoPerde(U.L, U.R, U.A, U.E));
}
{
  const m = await mesa({ comNevoa: { ligada: true, passos: [REVELADA, COBRE] } });
  await perder("5. desfazer um Cobrir", m, await m.nevoa({ ligada: true, passos: [REVELADA] }), naoPerde(U.L, U.R, U.A, U.E));
  // Os passos juntados num só (o Pincel acima do limite, o Revelar Tudo): só a tela sabe que nada some, e ela avisa.
  const JUNTOS = { modo: "revelar", forma: { tipo: "retangulo", pontos: [[-10, -10], [3000, 3000]] } };
  await perder("5. os passos juntados, com o aviso", m, await m.nevoa({ ligada: true, passos: [JUNTOS], soRevela: true }), naoPerde(U.L, U.R, U.A, U.E));
  t("5. o aviso não fica gravado", (await su("select dados from public.sala_nevoa where sala_id = $1", [m.S]))[0].dados, { ligada: true, passos: [JUNTOS] });
  await perder("5. sem o aviso certo, a troca conta como cobrir", m, await m.nevoa({ ligada: true, passos: [REVELADA], soRevela: "true" }), PERDE_O_LUGAR);
}
{
  const m = await mesa();
  await perder("5. o Mestre move dentro do piso", m, m.colocar("pj-lia", ["c1", "p1", 340, 340]), naoPerde(U.L, U.R, U.A, U.E));
  await perder("5. o jogador move", m, rpc(U.L, "mover_token", [m.S, op(), "pj-lia", 2, 360, 360]), naoPerde(U.L, U.R, U.A, U.E));
  await perder("5. um lance comum", m, await m.lance((d) => ({ ...d, rodada: 2, ativoId: "urso" })), naoPerde(U.L, U.R, U.A, U.E));
  await perder("5. editar a cena sem tirar visão", m, await m.cena("c1", cenaDe(["p1", "p2", "p3"], { p1: { luzes: [{ id: "l9", x: 1, y: 1, raioPenumbraM: 5, intensidade: 1, visaoCompartilhada: false }] } })),
    naoPerde(U.L, U.R, U.A, U.E));
  await perder("5. ligar a Visão Compartilhada", m, await m.lance((d) => ({ ...d, regras: { ...d.regras, visao: { compartilhadaEntreJogadores: true } } })), naoPerde(U.L, U.R, U.A, U.E));
  await perder("5. promover a co-Mestre", m, rpc(U.M, "promover_mestre", [m.S, U.A, true]), naoPerde(U.L, U.R, U.E));
}

{
  const m = await comDelegacao();
  const { vista: velha } = await m.epocas(U.R);
  const canonicoDaSala = async () => (await su("select versao from sala_interno.canonico where sala_id = $1", [m.S]))[0].versao;
  await linhas(U.M, "select public.assumir_projetor($1,'prova',1)", [m.S]);
  const antes = await canonicoDaSala();
  const lote = (epoca) => J([{ conta: U.R, cenaId: "c1", piso: "p1", epoca, area: { poligono: [[[0, 0], [2048, 0], [2048, 2048]]], memoria: null, elementos: null }, blocos: TUDO,
    tokens: ["orc", "pj-lia", "pj-rui"].map((id) => ({ combatenteId: id, x: 1, y: 1, elevacao: 0, lado: 1, retrato: sha(id) })) }]);
  await rodar(m.encerrar("orc", "revogada"));
  t("5. o lote calculado antes da revogação chega depois: recusado inteiro", [await rodar(rpc(U.M, "gravar_vistas", [m.S, "prova", antes, lote(velha)])), await m.alcance(U.R)], ["Vista Velha", soOProprio("pj-rui")]);
  const r = await rodar(rpc(U.M, "gravar_vistas", [m.S, "prova", await canonicoDaSala(), lote(velha)]));
  t("5. com a versão de agora e a época velha: a conta é recusada", [r.gravadas, r.recusadas.map((x) => [x.conta, x.motivo]), await m.alcance(U.R)], [0, [[U.R, "Vista Velha"]], soOProprio("pj-rui")]);
  await rodar(rpc(U.M, "gravar_vistas", [m.S, "prova", await canonicoDaSala(), lote(velha + 1)]));
  t("5. e na época nova o Orc fica de fora, mesmo que o projetor o mande", (await m.alcance(U.R)).ve, "pj-lia@c1/p1 pj-rui@c1/p1");
}

/* ================================================================ 6. a ficha: o espectador nunca, o delegado só a delegada e só enquanto vale */

{
  const m = await mesa({ vistas: null });
  const fichas = async (conta) => (await linhas(conta, "select combatente || '/' || parte as v from public.sala_fichas where sala_id = $1 order by 1", [m.S])).map((x) => x.v);
  const abertas = await m.lance((d) => ({ ...d, combatentes: d.combatentes.map((c) => (c.id === "urso" ? { ...c, visao: "aberta" } : c)) }));
  await rodar(abertas);
  await linhas(U.L, "select public.compartilhar_ficha($1,'pj-lia',$2)", [m.S, U.E]);
  await linhas(U.L, "select public.compartilhar_ficha($1,'pj-lia',$2)", [m.S, U.R]);
  t("6. o espectador não lê ficha nenhuma, nem a Aberta nem a compartilhada com ele", await fichas(U.E), []);
  t("6. e não grava", await rodar(rpc(U.E, "gravar_ficha", [m.S, "urso", "sessao", J({}), 1])), "Sem Permissão");
  t("6. o jogador lê a dele, a Aberta e a compartilhada", await fichas(U.R), ["pj-lia/ficha", "pj-lia/sessao", "pj-rui/ficha", "pj-rui/sessao", "urso/sessao"]);
  await rodar(m.delegar("orc", U.A));
  t("6. o delegado em Mover e Agir lê a delegada, e só ela a mais", await fichas(U.A), ["orc/sessao", "pj-ana/ficha", "pj-ana/sessao", "urso/sessao"]);
  t("6. e grava a sessão dela", await rodar(rpc(U.A, "gravar_ficha", [m.S, "orc", "sessao", J({ pv: 1 }), 1])), 2);
  await rodar(rpc(U.M, "intervir", [m.S, op(), "orc", true]));
  t("6. suspensa: não lê nem grava", [await fichas(U.A), await rodar(rpc(U.A, "gravar_ficha", [m.S, "orc", "sessao", J({}), 2]))], [["pj-ana/ficha", "pj-ana/sessao", "urso/sessao"], "Combatente Ausente"]);
  await rodar(rpc(U.M, "intervir", [m.S, op(), "orc", false]));
  t("6. encerrada a intervenção, volta a ler", (await fichas(U.A)).includes("orc/sessao"), true);
  await rodar(m.encerrar("orc", "revogada"));
  t("6. revogada: fecha", (await fichas(U.A)).includes("orc/sessao"), false);
  await rodar(m.delegar("orc", U.A, { escopo: "mover" }));
  t("6. no escopo Mover a ficha não abre", (await fichas(U.A)).includes("orc/sessao"), false);
  t("6. o co-Mestre lê todas", (await fichas(U.C)).length, 11);
  await rodar(rpc(U.M, "promover_mestre", [m.S, U.C, false]));
  t("6. rebaixado, só a dele e a Aberta", await fichas(U.C), ["pj-caio/ficha", "pj-caio/sessao", "urso/sessao"]);
}

/* ================================================================ 7. os tópicos: quem perdeu o papel fica no velho, onde ninguém envia */

{
  const m = await mesa();
  const PING = J({ x: 1, y: 2 });
  const emitir = (conta, publico, para = null) => rodar(rpc(conta, "emitir", [m.S, publico, para, "ping", PING]));
  const ultimo = async () => (await su("select topic as t from realtime.messages order by id desc limit 1"))[0]?.t.replace(m.S, "S").replace(U.R, "RUI");
  const ouve = async (conta, topico) => (await linhas(conta, "select sala_interno.pode_ouvir($1) as r", [topico.replace("S", m.S).replace("RUI", U.R)]))[0].r;
  const direto = async (conta, topico) => /row-level security/.test((await como(conta, "insert into realtime.messages (topic, extension, event, payload) values ($1, 'broadcast', 'ping', '{}')",
    [topico.replace("S", m.S).replace("RUI", U.R)])).erro ?? "");
  t("7. antes: o co-Mestre ouve os Mestres, e o Rui ouve o dele", [await ouve(U.C, "sala:S:mestres:1"), await ouve(U.R, "sala:S:p:RUI:1"), await ouve(U.R, "sala:S:todos:1")], [true, true, true]);
  await rodar(rpc(U.M, "promover_mestre", [m.S, U.C, false]));
  await emitir(U.M, "mestres");
  t("7. rebaixado: o próximo ping dos Mestres já sai no tópico novo, sem a Mestra saber da troca", await ultimo(), "sala:S:mestres:2");
  t("7. o rebaixado não ouve o velho nem o novo, e a Mestra ouve o novo", [await ouve(U.C, "sala:S:mestres:1"), await ouve(U.C, "sala:S:mestres:2"), await ouve(U.M, "sala:S:mestres:2")], [false, false, true]);
  await emitir(U.C, "mestres");
  t("7. o pedido de ping dele, como jogador, também vai ao tópico de agora", await ultimo(), "sala:S:mestres:2");
  t("7. e ele não fala mais por Mestre", [await emitir(U.C, "todos"), await emitir(U.C, "conta", U.R)], ["Sem Permissão", "Sem Permissão"]);
  t("7. nenhum aparelho envia direto, nem a Mestra, nem no tópico velho nem no novo",
    [await direto(U.C, "sala:S:mestres:1"), await direto(U.M, "sala:S:mestres:1"), await direto(U.M, "sala:S:mestres:2"), await direto(U.M, "sala:S:p:RUI:1"), await direto(U.M, "sala:S:todos:1")], [true, true, true, true, true]);
  await rodar(m.delegar("orc", U.R));
  await rodar(m.encerrar("orc", "revogada"));
  await emitir(U.M, "conta", U.R);
  t("7. revogado: o que é do Rui sai no tópico da época nova, e o velho emudece", [await ultimo(), await ouve(U.R, "sala:S:p:RUI:1"), await ouve(U.R, "sala:S:p:RUI:2")], ["sala:S:p:RUI:2", false, true]);
  await rodar(rpc(U.M, "remover_membro", [m.S, U.R]));
  await emitir(U.M, "todos");
  t("7. removido: o que é de todos sai no tópico novo", [await ultimo(), await ouve(U.R, "sala:S:todos:1"), await ouve(U.R, "sala:S:todos:2"), await ouve(U.L, "sala:S:todos:2")], ["sala:S:todos:2", false, false, true]);
  t("7. e a ele ninguém manda, nem ele manda", [await emitir(U.M, "conta", U.R), await emitir(U.R, "mestres")], ["Membro Ausente", "Sala Ausente"]);
  t("7. desde a primeira perda, nada saiu num tópico velho", (await su("select count(*)::int as n from realtime.messages where topic like $1 and topic !~ ':2$'", [`sala:${m.S}%`]))[0].n, 0);
}

/* ================================================================ 8. as políticas que sobravam */

{
  const m = await mesa({ vistas: null });
  // O co-Mestre deu a delegação e desenhou na camada do Mestre. Rebaixado, não lê mais nenhuma das duas.
  await rodar(m.delegar("orc", U.R, { conta: U.C }));
  await rodar(rpc(U.C, "gravar_desenho", [m.S, op(), "segredo", "c1", "p1", J({ camada: "mestre", texto: "armadilha" }), J("todos")]));
  await rodar(rpc(U.C, "gravar_desenho", [m.S, op(), "dele", "c1", "p1", J({ texto: "seta" }), J([U.C])]));
  const le = async (conta) => [(await linhas(conta, "select combatente as v from public.sala_delegacoes where sala_id = $1", [m.S])).map((x) => x.v),
    (await linhas(conta, "select desenho_id as v from public.sala_desenhos where sala_id = $1 and desenho_id in ('segredo', 'dele') order by 1", [m.S])).map((x) => x.v)];
  t("8. o co-Mestre lê a delegação que deu e o que desenhou", await le(U.C), [["orc"], ["dele", "segredo"]]);
  await rodar(rpc(U.M, "promover_mestre", [m.S, U.C, false]));
  t("8. rebaixado: a delegação da Oculta e a camada do Mestre fecham, e o desenho público dele fica", await le(U.C), [[], ["dele"]]);
  t("8. o delegado e o dono seguem lendo as deles", [(await le(U.R))[0], (await le(U.L))[0]], [["orc"], []]);
  await rodar(m.delegar("pj-lia", U.A, { conta: U.L }));
  t("8. o dono lê a delegação do próprio personagem", [(await le(U.L))[0], (await le(U.A))[0]], [["pj-lia"], ["pj-lia"]]);
}
{
  // O Registro: o que o co-Mestre escreveu como Mestre não volta inteiro a ele por ter sido ele quem escreveu.
  const m = await mesa({ vistas: null });
  const registra = (conta, especie, dados, escondida = false) => linhas(conta, "select * from public.gravar_operacao($1,$2,$3,$4)", [m.S, especie, J(dados), escondida]);
  const rolagem = (id, combatente) => ({ id, combatente, rolagem: { tipo: "dano", total: 9, rotulo: "Mordida", formula: "2d6+3" } });
  await rodar(m.delegar("orc", U.R, { conta: U.C }));
  await registra(U.C, "operacao", { id: "dano-orc", tipo: "dano", alvo: "orc", autor: {}, delta: [] });
  await registra(U.C, "rolagem", rolagem("escondida", "orc"), true);
  for (const id of ["orc", "lobo", "pj-caio"]) await registra(U.C, "rolagem", rolagem(`rola-${id}`, id));
  const registro = async (conta) => (await linhas(conta, "select operacao_id as v from public.sala_operacoes where sala_id = $1 and especie <> 'sistema' order by seq", [m.S])).map((x) => x.v).join(" ");
  const publico = async (conta) => (await linhas(conta, "select publica as v from public.sala_operacoes_publicas where sala_id = $1 and especie = 'rolagem' order by seq", [m.S]))
    .map((x) => `${x.v.combatente.id} ${x.v.total} ${x.v.formula ?? "sem a conta"}`);
  const tabelas = (await su("select table_name as n from information_schema.tables where table_schema = 'public' and table_name like 'sala\\_%' order by 1")).map((x) => x.n);
  const falamDoOrc = async (conta) => {
    const achou = [];
    for (const n of tabelas) if ((await como(conta, `select 1 from public.${n} linha where sala_id = $1 and to_jsonb(linha)::text like '%"orc"%'`, [m.S])).rows?.length) achou.push(n);
    return achou.join(" ");
  };
  t("8. o co-Mestre lê o Registro inteiro", await registro(U.C), "dano-orc escondida rola-orc rola-lobo rola-pj-caio");
  t("8. o Orc aparece ao co-Mestre em sete tabelas", await falamDoOrc(U.C), "sala_delegacoes sala_encontro sala_fichas sala_operacoes sala_ordem_mestre sala_resumos sala_tokens");
  await rodar(rpc(U.M, "promover_mestre", [m.S, U.C, false]));
  t("8. rebaixado: inteiro, só o que é do próprio personagem", await registro(U.C), "rola-pj-caio");
  t("8. rebaixado: da rolagem do Lobo Só Nome, o total, como os outros", [await publico(U.C), await publico(U.L)],
    [["lobo 9 sem a conta", "pj-caio 9 2d6+3"], ["lobo 9 sem a conta", "pj-caio 9 2d6+3"]]);
  t("8. rebaixado: nenhuma tabela da Sala fala do Orc, como para a Lia", [await falamDoOrc(U.C), await falamDoOrc(U.L)], ["", ""]);
  await registra(U.C, "pedido", { id: "pede", tipo: "dano", alvo: "lobo", autor: { combatente: "pj-caio" }, delta: [] });
  t("8. o que ele escreve depois, como jogador, ele lê", await registro(U.C), "rola-pj-caio pede");
  t("8. a Mestra segue lendo tudo", await registro(U.M), "dano-orc escondida rola-orc rola-lobo rola-pj-caio pede");
}

/* ================================================================ 9. o projetor e o aparelho DE VERDADE */

/* Até aqui a vista entrou pela porta do projetor, com números de mentira. Aqui quem calcula é src/nuvem/sala-projetor.js, e quem
   recebe é o cliente do jogador (criarVistaDaSala, src/nuvem/sala-vtt.js). Só o tempo e a rede são de mentira. */
const relogio = (() => {
  let agora = Date.now();
  let timers = [];
  const por = (fn, ms, cada) => { const x = { em: agora + ms, fn, cada }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; };
  return {
    agora: () => agora, depois: (fn, ms) => por(fn, ms, 0), aCada: (fn, ms) => por(fn, ms, ms),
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
async function quieto() { for (let parados = 0; parados < 6;) { await new Promise((r) => setImmediate(r)); parados = noAr ? 0 : parados + 1; } }
const contar = (fn) => async (...a) => { noAr++; try { return await fn(...a); } finally { noAr--; } };
const armazemNovo = () => { const x = new Map(); return { getItem: (k) => x.get(k) ?? null, setItem: (k, v) => { x.set(k, String(v)); }, removeItem: (k) => { x.delete(k); }, x }; };
const TIPOS = { p_sala: "uuid", p_conta: "uuid", p_versao_algoritmo: "integer", p_versao_canonica: "bigint", p_lote: "jsonb", p_payload: "jsonb" };
/* coluna:area->memoria do PostgREST. */
const colunaSql = (c) => {
  const [, nome, resto] = /^(\w+):(.+)$/.exec(c) ?? [];
  if (!nome) return c;
  const [base, ...chaves] = resto.split("->");
  return base + chaves.map((k) => "->'" + k + "'").join("") + " as " + nome;
};
/** A rede de uma conta. rede.fora derruba, rede.antes(nome) age no meio de uma chamada, e rede.canais são os tópicos em que ela está agora. */
function redeDe(conta, S) {
  const rede = { fora: false, antes: null, canais: [], lotes: [] };
  const viva = () => { if (rede.fora) throw new ErroDaSala("Sem Conexão", { rede: true }); };
  const entrar = contar(async (topico, aoEntrar) => {
    viva();
    const canal = { topico: topico.replace(S, "S").replace(conta, "EU"), pode: (await linhas(conta, "select sala_interno.pode_ouvir($1) as r", [topico]))[0]?.r };
    rede.canais.push(canal);
    if (canal.pode) aoEntrar?.();
    return () => { rede.canais = rede.canais.filter((x) => x !== canal); };
  });
  return Object.assign(rede, {
    rpc: contar(async (nome, args) => {
      viva();
      await rede.antes?.(nome);
      const nomes = Object.keys(args);
      const r = await como(conta, "select public." + nome + "(" + nomes.map((k, i) => k + " => $" + (i + 1) + "::" + (TIPOS[k] ?? "text")).join(", ") + ") as r",
        nomes.map((k) => (TIPOS[k] === "jsonb" ? J(args[k]) : args[k])));
      if (nome === "gravar_vistas") rede.lotes.push(r.erro ?? r.rows[0].r);
      if (r.erro) throw Object.assign(new ErroDaSala(r.erro), { codigo: r.erro });
      return r.rows[0].r;
    }),
    ler: contar(async (tabela, colunas, { igual: onde = {}, em = {}, nulo = [], ordem = "id", desc = false, limite = null } = {}) => {
      viva();
      const params = [];
      const p = (v) => "$" + params.push(v);
      const filtro = [...Object.entries(onde).map(([c, v]) => c + " = " + p(v)), ...Object.entries(em).map(([c, v]) => c + " = any(" + p(v) + ")"), ...nulo.map((c) => c + " is null")];
      const r = await como(conta, "select row_to_json(linha) as j from (select " + colunas.split(",").map(colunaSql).join(", ") + " from public." + tabela
        + " where " + filtro.join(" and ") + " order by " + ordem + (desc ? " desc" : "") + (limite ? " limit " + limite : "") + ") linha", params);
      if (r.erro) { bad.push("leitura recusada: " + tabela + " " + colunas + ": " + r.erro); throw new ErroDaSala(r.erro, { rede: true }); }
      return r.rows.map((x) => x.j);
    }),
    ouvir: (topico, _tabelas, _sala, _fn, aoEntrar) => entrar(topico, aoEntrar),
    ouvirTabelas: (topico, _tabelas, _sala, _fn, aoEntrar) => entrar(topico, aoEntrar),
    ouvirEventos: (topico) => entrar(topico),
  });
}

/* A taverna de verdade: uma parede no meio do térreo, com a porta fechada, e o mapa com imagem (16 blocos). O porão não tem mapa. */
const MAPA = "a".repeat(64);
const VIVA = {
  c1: cenaDe(["p1", "p2"], { p1: {
    mapas: [{ id: "mp", midia: MAPA, x: 0, y: 0, largura: 2048, altura: 2048 }],
    paredes: [{ id: "w1", a: [1024, 0], b: [1024, 900], tipo: "parede" }, { id: "w2", a: [1024, 1100], b: [1024, 2048], tipo: "parede" }],
    portas: [{ id: "dp", a: [1024, 900], b: [1024, 1100], estado: "fechada" }],
  } }),
  c2: cenaDe(["p1"]),
};
const vidas = Object.fromEntries(Object.keys(LUGARES).map((id) => [id, { pv: 10, pvMax: 40 }]));
async function ligarProjetor(m) {
  // O mandato de antes já venceu, como depois de 15 segundos com a aba do Mestre fechada.
  await su("delete from public.sala_projetor where sala_id = $1", [m.S]);
  const rede = redeDe(U.M, m.S);
  const [{ documento }] = await su("select documento from public.sala_encontro where sala_id = $1", [m.S]);
  const projetor = P.criarProjetorDaSala({
    salaId: m.S, conta: U.M, epoca: (await m.epocas(U.M)).vista, transporte: rede, tokensDoMapa, canonicoDaPrevia, relogio, armazem: (m.armazem ??= armazemNovo()),
    lerManifestos: async (shas) => Object.fromEntries(shas.map((x) => [x, { largura: 2048, altura: 2048, niveis: [{}, {}] }])),
  });
  const estado = { encontro: encontroDoDocumento({ id: "e1", ...documento }), sessoes: {}, fichas: {}, derivado: { derivados: {}, resumos: vidas } };
  projetor.receber(P.localDoEstado(estado, espacosDoEncontro));
  await relogio.avancar(400);
  t("9. o projetor conduz", projetor.ler().fase, P.FASE_DO_PROJETOR.CONDUZINDO);
  return {
    projetor, rede,
    async ciclo() { projetor.pedir(); await relogio.avancar(400); },
    async desligar() { await relogio.avancar(2_500); projetor.desligar(); await quieto(); await su("delete from public.sala_projetor where sala_id = $1", [m.S]); },
  };
}
/** O aparelho de quem joga ou assiste. */
async function aparelhoDe(m, conta, papel = "jogador") {
  const rede = redeDe(conta, m.S);
  const armazem = armazemNovo();
  let epoca = (await m.epocas(conta)).vista;
  const v = V.criarVistaDaSala({
    salaId: m.S, conta, papel, epocaVista: () => epoca, transporte: rede, armazem, relogio, completar: async (b) => b,
    midia: { baixar: async (caminho) => ((await linhas(conta, "select sala_interno.pode_ler_midia($1) as r", [caminho]))[0]?.r ? new Blob([caminho]) : null) },
  });
  await v.pronto;
  await relogio.avancar(400);
  const a = {
    v, rede, armazem, conta, imagem: null,
    async reler() { await v.reler(); await relogio.avancar(400); },
    /** O retrato da Sala trouxe a época nova (o evento de sala_membros). O MapaDoJogador faz isto. */
    async chegaAEpoca() { epoca = (await m.epocas(conta)).vista; v.conferirEpoca(); await quieto(); },
    /** Baixa um bloco do piso e o guarda na memória, como a tela faz ao desenhar. */
    async abrirImagem(piso = "p1") {
      a.imagem = v.vistaDoPiso("c1", piso)?.cena?.pisos[0].mapas.find((x) => x.midia.startsWith("bloco:"))?.midia ?? null;
      return a.imagem ? !!(await v.lerBloco(a.imagem)) : null;
    },
    /** O que o aparelho tem agora: na tela, guardado e na memória das imagens. */
    async tem() {
      const e = v.ler();
      const g = JSON.parse(armazem.getItem(V.CHAVE_DA_VISTA(m.S)) ?? "null");
      return {
        ve: e.tokens.map((k) => k.id).sort().join(" "), area: Object.keys(e.areas).map((k) => JSON.parse(k).join("/")).sort().join(" "), blocos: Object.values(e.blocos).flat().length > 0,
        guardado: g ? g.tokens.map((k) => k.id).sort().join(" ") + " | " + Object.keys(g.areas).map((k) => JSON.parse(k).join("/")).sort().join(" ") : null,
        imagem: a.imagem ? !!(await v.lerBloco(a.imagem)) : null,
      };
    },
    topicos: () => rede.canais.filter((c) => c.pode).map((c) => c.topico).sort(),
    /** Lembra do ponto? A memória de exploração que a área traz. */
    lembra(x, y, piso = "p1") {
      const mem = v.ler().areas[J(["c1", piso])]?.memoria;
      if (!mem) return null;
      const [c, l] = [Math.floor(x / mem.celulaPx), Math.floor(y / mem.celulaPx)];
      return mem.faixas.some(([linha, de, ate]) => linha === l && de <= c && c <= ate);
    },
  };
  return a;
}
const TEM_NADA = { ve: "", area: "", blocos: false, guardado: null, imagem: false };
const tem = (ve, area, resto = {}) => ({ ve, area, blocos: !!area, guardado: ve + " | " + area, imagem: false, ...resto });
/* A memória de quem só saiu do LUGAR fica no projetor que lê `memorias`. O de antes recomeça a cada época: não vaza, só esquece. */
const LEMBRA = /sala_ordem_mestre/.test(readFileSync(new URL("../src/nuvem/sala-projetor.js", import.meta.url), "utf8"));

/* UM CASO VIVO. Todos com a vista na tela, na memória e no aparelho. O projetor desliga, a perda acontece, e a época chega ao
   aparelho com a rede FORA: ele esquece tudo na hora, sem perguntar nada a ninguém. A rede volta: só o que o banco dá. O projetor
   volta: a vista de agora, na época nova e no tópico novo. contas é { [conta]: { antes, sem, com, topico } }. */
async function vivo(nome, m, mestra, aparelhos, acao, contas) {
  for (const a of aparelhos) {
    await a.reler();
    await a.abrirImagem();
    t(nome + ", " + NOMES[a.conta] + ": a vista do projetor na tela, na memória e guardada", await a.tem(), { ...contas[a.conta].antes, imagem: contas[a.conta].antes.blocos ? true : null });
  }
  const epocas = Object.fromEntries(await Promise.all(aparelhos.map(async (a) => [a.conta, (await m.epocas(a.conta)).vista])));
  await mestra.desligar();
  t(nome + ": a ação passa sem projetor nenhum", passou(await rodar(typeof acao === "function" ? await acao() : acao)), null);
  for (const a of aparelhos) {
    const { antes, sem: banco, muda = true } = contas[a.conta];
    a.rede.fora = true;
    await a.chegaAEpoca();
    t(nome + ", " + NOMES[a.conta] + (muda ? ": sem rede, o aparelho esquece a vista na hora" : ": quem não perdeu nada fica como estava"),
      await a.tem(), muda ? { ...TEM_NADA, imagem: a.imagem ? false : null } : { ...antes, imagem: a.imagem ? true : null });
    a.rede.fora = false;
    await a.reler();
    t(nome + ", " + NOMES[a.conta] + ": com a rede, só o que o banco dá", await a.tem(), { ...banco, imagem: a.imagem ? !muda : null });
    t(nome + ", " + NOMES[a.conta] + ": a época " + (muda ? "subiu uma vez" : "é a mesma"), (await m.epocas(a.conta)).vista - epocas[a.conta], muda ? 1 : 0);
  }
  const outra = await ligarProjetor(m);
  for (const a of aparelhos) {
    await a.reler();
    const { com, topicos } = contas[a.conta];
    a.imagem = null;
    t(nome + ", " + NOMES[a.conta] + ": o projetor volta, e a vista é a de agora", await a.tem(), { ...com, imagem: null });
    const ep = (await m.epocas(a.conta)).vista;
    t(nome + ", " + NOMES[a.conta] + ": só nos tópicos de agora", a.topicos(), topicos ?? ["sala:S:p:EU:" + ep, "sala:S:todos:" + (await m.daSala()).todos]);
  }
  return outra;
}
const ESQ = "lobo pj-caio pj-lia"; // o lado esquerdo do térreo, visto pela Lia
const DIR = "pj-rui urso";         // o direito, visto pelo Rui
const doRui = tem(DIR, "c1/p1");
const daLia = tem(ESQ, "c1/p1");
{
  const m = await mesa({ cenas: VIVA, vistas: null, antes: async (x) => { await rodar(x.delegar("orc", U.R)); } });
  const mestra = await ligarProjetor(m);
  const [rui, lia] = [await aparelhoDe(m, U.R), await aparelhoDe(m, U.L)];
  const outra = await vivo("9. revogar", m, mestra, [rui, lia], m.encerrar("orc", "revogada"), {
    [U.R]: { antes: tem("lobo orc pj-caio pj-lia pj-rui urso", "c1/p1"), sem: tem("pj-rui", ""), com: doRui },
    [U.L]: { antes: daLia, sem: daLia, com: daLia, muda: false },
  });
  t("9. revogado: o Rui não lembra do lado que só viu pelo Orc, e lembra do dele", [rui.lembra(300, 700), rui.lembra(1700, 700)], [false, true]);

  // O emissor atrasado de verdade: o projetor calculou com a delegação valendo, e a revogação entrou antes de o lote chegar.
  await rodar(m.delegar("orc", U.R));
  await outra.ciclo();
  await rui.chegaAEpoca();
  await rui.reler();
  t("9. delegado de novo: vê pelo Orc", (await rui.tem()).ve, "lobo orc pj-caio pj-lia pj-rui urso");
  await rodar(m.colocar("lobo", ["c1", "p1", 320, 1500]));
  outra.rede.lotes = [];
  let noMeio = null;
  outra.rede.antes = async (nome) => { if (nome === "gravar_vistas" && !noMeio) { noMeio = "revogando"; await rodar(m.encerrar("orc", "revogada")); noMeio = await m.alcance(U.R); } };
  await outra.ciclo();
  t("9. o lote que já estava a caminho é recusado inteiro, e o projetor recalcula sozinho", [outra.rede.lotes.slice(0, 1), noMeio.ve, noMeio.area], [["Vista Velha"], "pj-rui@c1/p1", ""]);
  await rui.chegaAEpoca();
  await rui.reler();
  t("9. e o Rui fica só com o lado dele", [await rui.tem(), rui.lembra(300, 700)], [{ ...doRui, imagem: null }, false]);
  await outra.desligar();
}
{
  // Intervir suspende: a mesma perda. Encerrar a intervenção devolve o token na hora, e a área com o projetor.
  const m = await mesa({ cenas: VIVA, vistas: null, antes: async (x) => { await rodar(x.delegar("orc", U.R)); } });
  const rui = [];
  const mestra = await ligarProjetor(m);
  rui.push(await aparelhoDe(m, U.R));
  const outra = await vivo("9. suspender", m, mestra, rui, rpc(U.M, "intervir", [m.S, op(), "orc", true]),
    { [U.R]: { antes: tem("lobo orc pj-caio pj-lia pj-rui urso", "c1/p1"), sem: tem("pj-rui", ""), com: doRui } });
  t("9. suspenso: também não lembra do que viu pelo Orc", rui[0].lembra(300, 700), false);
  await rodar(rpc(U.M, "intervir", [m.S, op(), "orc", false]));
  await outra.ciclo();
  await rui[0].reler();
  t("9. encerrada a intervenção: vê pelo Orc de novo", (await rui[0].tem()).ve, "lobo orc pj-caio pj-lia pj-rui urso");
  await outra.desligar();
}
{
  const m = await mesa({ cenas: VIVA, vistas: null, regras: { visao: { compartilhadaEntreJogadores: true } } });
  const mestra = await ligarProjetor(m);
  const aparelhos = [await aparelhoDe(m, U.L), await aparelhoDe(m, U.R), await aparelhoDe(m, U.E, "espectador")];
  const JUNTOS = tem("lobo pj-caio pj-lia pj-rui urso", "c1/p1");
  const doGrupo = tem("lobo pj-ana pj-caio pj-lia pj-rui urso", "c1/p1 c1/p2");
  const outra = await vivo("9. desligar a Visão Compartilhada", m, mestra, aparelhos, () => m.lance((d) => ({ ...d, regras: { ...d.regras, visao: { compartilhadaEntreJogadores: false } } })), {
    [U.L]: { antes: JUNTOS, sem: tem("pj-lia", ""), com: daLia }, [U.R]: { antes: JUNTOS, sem: tem("pj-rui", ""), com: doRui },
    [U.E]: { antes: doGrupo, sem: doGrupo, com: doGrupo, muda: false },
  });
  const [lia, rui, eva] = aparelhos;
  t("9. ninguém lembra do que só viu pelo colega, e a espectadora segue com o grupo", [lia.lembra(1700, 700), lia.lembra(300, 700), rui.lembra(300, 700), eva.lembra(300, 700)], [false, true, false, true]);
  await outra.desligar();
}
{
  // A Lia já andou pelos dois lados. O Mestre cobre de novo o canto de baixo do esquerdo, que ela só lembrava.
  const m = await mesa({ cenas: VIVA, vistas: null, comNevoa: { ligada: true, passos: [REVELADA] } });
  const mestra = await ligarProjetor(m);
  await rodar(m.colocar("pj-lia", ["c1", "p1", 1700, 700]));
  await mestra.ciclo();
  const lia = await aparelhoDe(m, U.L);
  t("9. antes de cobrir: vê o lado direito e lembra do esquerdo", [(await lia.tem()).ve, lia.lembra(300, 500), lia.lembra(300, 1700)], ["pj-lia pj-rui urso", true, true]);
  const doLado = tem("pj-lia pj-rui urso", "c1/p1");
  const outra = await vivo("9. cobrir de novo", m, mestra, [lia], () => m.nevoa({ ligada: true, passos: [REVELADA, COBRE] }), { [U.L]: { antes: doLado, sem: tem("pj-lia", ""), com: doLado } });
  t("9. coberto: o canto sai da memória, e o resto do que ela explorou fica", [lia.lembra(300, 1700), lia.lembra(300, 500), lia.lembra(1700, 500)], [false, LEMBRA, true]);
  await outra.desligar();
}
{
  // Desce e volta: a vista do térreo sai na hora, e o mapa explorado continua com ela.
  const m = await mesa({ cenas: VIVA, vistas: null });
  const mestra = await ligarProjetor(m);
  const lia = await aparelhoDe(m, U.L);
  const outra = await vivo("9. descer ao porão", m, mestra, [lia], () => m.colocar("pj-lia", ["c1", "p2", 900, 900]), {
    [U.L]: { antes: daLia, sem: tem("pj-lia", ""), com: { ve: "pj-ana pj-lia", area: "c1/p2", blocos: false, guardado: "pj-ana pj-lia | c1/p2" } },
  });
  t("9. no porão, nada do térreo", lia.v.ler().areas[J(["c1", "p1"])] ?? null, null);
  await rodar(m.colocar("pj-lia", ["c1", "p1", 1700, 700]));
  await outra.ciclo();
  await lia.chegaAEpoca();
  await lia.reler();
  t("9. de volta, pelo outro lado: lembra do que já explorou", [(await lia.tem()).ve, lia.lembra(300, 700), lia.lembra(1700, 700)], ["pj-lia pj-rui urso", LEMBRA, true]);
  await outra.desligar();
}
{
  // Caio era co-Mestre: a vista dele nasce no rebaixamento, só com o que o personagem dele vê.
  const m = await mesa({ cenas: VIVA, vistas: null });
  const mestra = await ligarProjetor(m);
  const rui = await aparelhoDe(m, U.R);
  await mestra.desligar();
  await rodar(rpc(U.M, "promover_mestre", [m.S, U.C, false]));
  const caio = await aparelhoDe(m, U.C);
  t("9. rebaixado, sem projetor: só o próprio token", await caio.tem(), { ...tem("pj-caio", ""), imagem: null });
  const outra = await ligarProjetor(m);
  await caio.reler();
  t("9. rebaixado, com o projetor: a vista do personagem dele, e nada do Orc", await caio.tem(), { ...daLia, imagem: null });
  const nada = { ve: "", area: "", blocos: false, guardado: " | " };
  const terceira = await vivo("9. remover", m, outra, [rui], rpc(U.M, "remover_membro", [m.S, U.R]), { [U.R]: { antes: doRui, sem: nada, com: nada, topicos: [] } });
  await terceira.desligar();
}

{
  /* Os Mestres que ficam (seguirMestres, src/nuvem/sala-rede.js), com o retrato que o cliente da Sala teria: só o que a RLS dá. */
  const m = await mesa({ vistas: null });
  const mestreEm = async (conta) => {
    const rede = redeDe(conta, m.S);
    const ouvintes = new Set();
    const a = { rede, leituras: 0, releu: 0 };
    let r = null;
    a.reler = async () => {
      const membros = await rede.ler("sala_membros", COLUNAS.sala_membros, { igual: { sala_id: m.S }, ordem: "conta" });
      const eu = membros.find((x) => x.conta === conta);
      r = { eu: { conta, papel: eu.papel }, membros: Object.fromEntries(membros.filter((x) => !x.removido_em || x.conta === conta).map((x) => [x.conta, x])) };
      for (const fn of ouvintes) fn();
      await quieto();
    };
    await a.reler();
    seguirMestres({
      salaId: m.S, cliente: { ler: () => r, ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); } },
      lerSala: async (id) => { a.leituras++; return (await rede.ler("salas", "id,modelo,epoca_mestres", { igual: { id } }))[0] ?? null; },
      abrir: (ep) => rede.ouvirEventos(`sala:${m.S}:mestres:${ep}`), aoTrocar: () => { a.releu++; },
    });
    await quieto();
    return a;
  };
  const [mestra, caio] = [await mestreEm(U.M), await mestreEm(U.C)];
  /** Onde cada um está depois da ação, e onde saiu o ping seguinte. */
  const depoisDe = async (acao) => {
    const antes = mestra.releu;
    await rodar(acao);
    await mestra.reler();
    await caio.reler().catch(() => {});
    await rodar(rpc(U.M, "emitir", [m.S, "mestres", null, "ping", J({ x: 1, y: 2 })]));
    const ping = (await su("select topic as t from realtime.messages order by id desc limit 1"))[0].t.replace(m.S, "S");
    const onde = (a) => a.rede.canais.map((c) => `${c.pode ? "" : "RECUSADO "}${c.topico}`).join(" ");
    return [ping, onde(mestra), onde(caio), mestra.releu - antes];
  };
  const T = (n) => `sala:S:mestres:${n}`;
  t("9. promover não troca o tópico de ninguém", await depoisDe(rpc(U.M, "promover_mestre", [m.S, U.L])), [T(1), T(1), T(1), 0]);
  t("9. removida quem só jogava, os Mestres vão para o tópico em que o ping sai", await depoisDe(rpc(U.M, "remover_membro", [m.S, U.A])), [T(2), T(2), T(2), 1]);
  t("9. removida quem só assistia, também", await depoisDe(rpc(U.M, "remover_membro", [m.S, U.E])), [T(3), T(3), T(3), 1]);
  t("9. rebaixada uma co-Mestra, os outros dois seguem juntos", await depoisDe(rpc(U.M, "promover_mestre", [m.S, U.L, false])), [T(4), T(4), T(4), 1]);
  const lidas = caio.leituras;
  t("9. rebaixado ele mesmo: sai do tópico e não tenta o novo", [...await depoisDe(rpc(U.M, "promover_mestre", [m.S, U.C, false])), caio.leituras - lidas], [T(5), T(5), "", 1, 0]);
}

/* ================================================================ 10. o roteiro do cabeçalho, na ordem em que o autor vai rodar */

{
  const cabecalho = readFileSync(new URL(import.meta.url), "utf8").replaceAll("\r\n", "\n").split("*/")[0];
  // A definição abre a linha sozinha. O nome no meio de um passo é só a menção.
  const trecho = (tipo, nome) => new RegExp("^ +\\[" + tipo + " " + nome + "\\]\\n([\\s\\S]*?)^ +\\[fim\\]", "m").exec(cabecalho)?.[1] ?? "";
  t("10. todo bloco citado no roteiro existe", [...new Set([...cabecalho.matchAll(/\[SQL (\w+)\]/g)].map((x) => x[1]))].filter((nome) => !trecho("SQL", nome).trim()), []);
  let codigo = null;
  const rodarBloco = async (nome, mudar = (x) => x) => {
    try { await db.exec(mudar(trecho("SQL", nome)).replaceAll("CODIGO", codigo).replaceAll("NOME_J", "Lia").replaceAll("NOME_K", "Rui")); } catch (e) {
      bad.push("10. [SQL " + nome + "]: " + e.message);
      await db.exec("rollback").catch(() => {});
    }
  };
  const salaDoRoteiro = async (espectador = null) => {
    const [nova] = await linhas(U.M, "select * from public.criar_sala('site','abcd','Roteiro',2)");
    codigo = nova.codigo;
    const S = nova.sala_id;
    await linhas(U.M, "select public.gravar_encontro($1,$2)", [S, J({ opId: op(), esperado: { versao: 0 }, documento: {
      versao: 2, status: "planejando", rodada: 1, ativoId: null, regras: { modo: "livre", excecoes: {} }, combatentes: [criatura("cl", "Lobo", "nome"), criatura("co", "Orc", "oculta")] } })]);
    await linhas(U.M, "select public.gravar_ficha($1,'co','sessao','{}',0)", [S]);
    for (const [c, id] of [[U.L, "r1"], [U.R, "r2"]]) {
      await linhas(c, "select * from public.entrar_na_sala($1,'abcd',$2)", [codigo, c === espectador ? "espectador" : "jogador"]);
      if (c === espectador) continue;
      await linhas(c, "select public.trazer_personagem($1,$2,$3,$4,$5,$6)", [S, op(), id, J({ id, chave: "sala" }), NOMES[c], J({ total: 12, mod: 1, rolagem: 11 })]);
      for (const parte of ["ficha", "sessao"]) await linhas(c, "select public.gravar_ficha($1,$2,$3,'{}',0)", [S, id, parte]);
    }
    return {
      S,
      epocas: async (conta) => ({ vista: Number((await su("select epoca_vista from public.sala_membros where sala_id = $1 and conta = $2", [S, conta]))[0].epoca_vista) }),
    };
  };

  /* O PostgREST de mentira: o caminho do trecho vira a consulta, com o papel da conta. */
  const postgrest = async (conta, endereco) => {
    const u = new URL(endereco);
    const params = [];
    const filtros = [...u.searchParams].filter(([k]) => k !== "select" && k !== "order").map(([k, v]) => {
      if (v === "not.is.null") return k + " is not null";
      if (!v.startsWith("eq.")) throw new Error("filtro desconhecido: " + v);
      return k + " = $" + params.push(v.slice(3));
    });
    const ordem = u.searchParams.get("order");
    const r = await como(conta, "select row_to_json(l) as j from (select " + u.searchParams.get("select").split(",").map(colunaSql).join(", ") + " from public." + u.pathname.split("/").pop()
      + " where " + filtros.join(" and ") + (ordem ? " order by " + ordem : "") + ") l", params);
    return { ok: !r.erro, status: r.erro ? 400 : 200, json: async () => (r.erro ? { message: r.erro } : r.rows.map((x) => x.j)) };
  };
  /* O Realtime de mentira. A conta é conferida ao ENTRAR, e quem entrou fica: é o pior caso do de verdade. */
  const soquetes = new Set();
  let ultima = Number((await su("select coalesce(max(id), 0) as n from realtime.messages"))[0].n);
  const entregar = async () => {
    for (const x of await su("select id, topic, event, payload from realtime.messages where id > $1 order by id", [ultima])) {
      ultima = Number(x.id);
      for (const w of soquetes) if (w.topico === "realtime:" + x.topic) w.recebe(w.topico, "broadcast", { type: "broadcast", event: x.event, payload: x.payload });
    }
  };
  class WebSocketDeMentira {
    constructor(endereco) {
      t("10. o endereço do tempo real", [new URL(endereco).pathname, new URL(endereco).searchParams.get("vsn")], ["/realtime/v1/websocket", "1.0.0"]);
      soquetes.add(this);
      setImmediate(() => this.onopen());
    }
    recebe(topic, event, payload) { this.onmessage({ data: J({ topic, event, payload, ref: null }) }); }
    send(texto) { noAr++; this.tratar(JSON.parse(texto)).catch((e) => bad.push("10. WebSocket: " + e.message)).finally(() => { noAr--; }); }
    async tratar(x) {
      const topico = x.topic.replace("realtime:", "");
      if (x.event === "phx_join") {
        this.conta = x.payload.access_token;
        const pode = x.payload.config.private === true && (await linhas(this.conta, "select sala_interno.pode_ouvir($1) as r", [topico]))[0]?.r;
        if (pode) this.topico = x.topic;
        this.recebe(x.topic, "phx_reply", pode ? { status: "ok", response: { postgres_changes: [] } } : { status: "error", response: { reason: "Unauthorized" } });
      } else if (x.event === "broadcast" && this.topico === x.topic) {
        // Quem envia precisa passar pela política de insert de realtime.messages. Recusado, o Realtime cala.
        await como(this.conta, "insert into realtime.messages (topic, extension, event, payload) values ($1, 'broadcast', $2, $3)", [topico, x.payload.event, J(x.payload.payload)]);
      }
    }
  }
  const consoleDe = (conta, sala, armazem = null) => {
    const saida = [];
    const local = Object.defineProperty({ "sb-projeto-auth-token": J({ access_token: conta }) }, "getItem", { value: (k) => armazem?.getItem(k) ?? null });
    const ctx = vm.createContext({
      localStorage: local, WebSocket: WebSocketDeMentira, setInterval: () => 0, console: { log: (...a) => saida.push(a.join(" ")) },
      fetch: (endereco, { headers }) => (headers.apikey === "chave" ? postgrest(headers.authorization.replace("Bearer ", ""), endereco) : Promise.reject(new Error("sem apikey"))),
    });
    vm.runInContext(trecho("JS", "console").replace("APIKEY", "chave").replace("ID_DA_SALA", sala), ctx);
    /** O que o Console escreveu desde a última pergunta, depois de rodar o código. */
    return async (oque = "") => { const r = await vm.runInContext(oque, ctx); if (r === undefined || r === null || oque.startsWith("var")) await quieto(); await entregar(); await quieto(); return saida.splice(0); };
  };

  const m = await salaDoRoteiro();
  await rodarBloco("montar");
  let projetor = await ligarProjetor(m);
  const [aparelhoJ, aparelhoK] = [await aparelhoDe(m, U.L), await aparelhoDe(m, U.R)];
  const [noJ, noK, noA] = [consoleDe(U.L, m.S, aparelhoJ.armazem), consoleDe(U.R, m.S, aparelhoK.armazem), consoleDe(U.M, m.S)];
  const chega = async () => { for (const a of [aparelhoJ, aparelhoK]) { await a.chegaAEpoca(); await a.reler(); } };
  const abrirA = async () => { projetor = await ligarProjetor(m); await chega(); };
  const TERREO = "Lia p1, Lobo p1 | área: p1 x 0 a 1024, y 0 a 2048 | fichas: 1";
  const CHEIO = "tokens: Lia p1, Lobo p1, Orc p1, Rui p1 | área: p1 x 0 a 2048, y 0 a 2048 | fichas: 3";
  const SO_J = (piso = "p1") => ["tokens: Lia " + piso + " | área: nenhuma | fichas: 1", "vista: Lia, áreas 0 | de Mestre: nada | cita o Orc: false"];
  t("10. passo 4", [...await noJ("vejo()"), ...await noJ("guardado()")], ["tokens: " + TERREO, "vista: Lia, Lobo, áreas 1 | de Mestre: nada | cita o Orc: false"]);
  for (const [passo, primeiro, antes, segundo, depois, seguir, piso] of [
    [5, "delegar", CHEIO, "revogar", "tokens: " + TERREO, null],
    [6, "delegar", CHEIO, "intervir", "tokens: " + TERREO, "revogar"],
    [7, "revelar", "tokens: " + TERREO, "cobrir", "tokens: Lia p1 | área: p1 x 0 a 1024, y 0 a 1024 | fichas: 1", "revelar"],
    [8, null, "tokens: " + TERREO, "descer", "tokens: Lia p2 | área: p2 x 0 a 2048, y 0 a 2048 | fichas: 1", "subir", "p2"],
    [9, "compartilhar", "tokens: Lia p1, Lobo p1, Rui p1 | área: p1 x 0 a 2048, y 0 a 2048 | fichas: 1", "separar", "tokens: " + TERREO, null],
  ]) {
    if (primeiro) await rodarBloco(primeiro);
    await projetor.ciclo();
    await chega();
    t("10. passo " + passo + ": o ANTES", await noJ("vejo()"), [antes]);
    await projetor.desligar();
    await rodarBloco(segundo);
    t("10. passo " + passo + ": na hora, sem projetor e antes de o aparelho saber", await noJ("vejo()"), SO_J(piso).slice(0, 1));
    await chega();
    t("10. passo " + passo + ": e o aparelho esqueceu", await noJ("guardado()"), SO_J(piso).slice(1));
    if (passo === 9) t("10. passo 9: em K também", await noK("vejo()"), ["tokens: Rui p1 | área: nenhuma | fichas: 1"]);
    await abrirA();
    t("10. passo " + passo + ": o DEPOIS", await noJ("vejo()"), [depois]);
    if (passo === 9) t("10. passo 9: o DEPOIS em K", await noK("vejo()"), ["tokens: Rui p1 | área: p1 x 1024 a 2048, y 0 a 2048 | fichas: 1"]);
    if (seguir) { await rodarBloco(seguir); await projetor.ciclo(); await chega(); }
  }
  t("10. as épocas do passo 2 ainda valem", (await su("select epoca_mestres::int as m, epoca_todos::int as t from public.salas where id = $1", [m.S]))[0], { m: 1, t: 1 });

  await rodar(rpc(U.M, "promover_mestre", [m.S, U.R, true]));
  const PING = /^mestres:1 broadcast .*"event":"ping".*"x":1600/;
  t("10. passo 10: K e a segunda aba de A entram", [await noK('var velho = ouvir("mestres:1")'), await noA('var velho = ouvir("mestres:1")')], [["mestres:1 phx_reply ok"], ["mestres:1 phx_reply ok"]]);
  await rodarBloco("ping");
  t("10. passo 10: o ping chega aos dois", [(await noK()).map((x) => PING.test(x)), (await noA()).map((x) => PING.test(x))], [[true], [true]]);
  t("10. passo 10: o co-Mestre lê o que é de Mestre", await noK("mestre()"), ["sala_encontro: 1", "sala_cenas: 1", "sala_tokens: 4", "sala_nevoa: 1", "sala_ordem_mestre: 1"]);
  await projetor.desligar();
  await rodarBloco("rebaixar");
  t("10. passo 11: rebaixado, na hora", [...await noK("vejo()"), ...await noK("mestre()")],
    ["tokens: Rui p1 | área: nenhuma | fichas: 1", "sala_encontro: 0", "sala_cenas: 0", "sala_tokens: 0", "sala_nevoa: 0", "sala_ordem_mestre: 0"]);
  await rodarBloco("ping");
  t("10. passo 12: o ping seguinte não chega ao tópico velho, onde os dois ainda estão", [await noK(), await noA()], [[], []]);
  t("10. passo 12: nem o do emissor atrasado, que tenta direto", [await noA("velho.mandar()"), await noK()], [[], []]);
  t("10. passo 13: a Mestra entra no novo, e K não", [await noA('var novo = ouvir("mestres:2")'), await noK('var intruso = ouvir("mestres:2")')], [["mestres:2 phx_reply ok"], ["mestres:2 phx_reply error"]]);
  await rodarBloco("ping");
  t("10. passo 13: o ping aparece só no novo", [(await noA()).map((x) => x.startsWith("mestres:2 broadcast")), await noK()], [[true], []]);
  t("10. passo 13: e direto ninguém manda, nem no novo", [await noA("novo.mandar()"), await noK()], [[], []]);
  t("10. passo 14: K ainda ouve o tópico de todos", await noK('var todos = ouvir("todos:1")'), ["todos:1 phx_reply ok"]);
  await rodarBloco("remover");
  t("10. passo 14: removido, na hora", await noK("vejo()"), ["tokens: nenhum | área: nenhuma | fichas: 0"]);
  await rodarBloco("ping", (x) => x.replace("'mestres'", "'todos'"));
  t("10. passo 14: o que é de todos não chega mais a ele", await noK(), []);
  t("10. passo 14: J segue com o dela", await noJ("vejo()"), ["tokens: " + TERREO]);

  const outra = await salaDoRoteiro(U.R);
  await rodarBloco("montar");
  const p2 = await ligarProjetor(outra);
  t("10. passo 15: a espectadora vê o grupo, nunca o Orc, e nenhuma ficha", await consoleDe(U.R, outra.S)("vejo()"), ["tokens: Lia p1, Lobo p1 | área: p1 x 0 a 1024, y 0 a 2048 | fichas: 0"]);
  await p2.desligar();
}

/* ================================================================ 11. dois pedidos de tarefas irmãs no mesmo arquivo: T-36 (mensagens) e T-47 (extensões) */

{
  // O tempo real manda uma mensagem por UPDATE da linha. O lance comum grava a do Encontro uma vez, e só encerrar e reabrir mexem no Finalizado.
  const m = await mesa({ vistas: null });
  await db.exec(`create table auth.gravadas (versao bigint);
    create function auth.anotar() returns trigger language plpgsql security definer as $$ begin insert into auth.gravadas values (new.versao); return null; end $$;
    create trigger anotar after update on public.sala_encontro for each row execute function auth.anotar();`);
  const lance = async (mudar) => {
    await su("delete from auth.gravadas");
    const erro = passou(await rodar(await m.lance(mudar)));
    const [e] = await su("select finalizado_em is not null as fim, finalizado_por as por, encerrar_pendente as pendente, finalizado_em::text as quando from public.sala_encontro where sala_id = $1", [m.S]);
    return { erro, gravou: (await su("select 1 from auth.gravadas")).length, ...e };
  };
  const semHora = ({ quando, ...r }) => r;
  const NAO = { fim: false, por: null, pendente: false }; const SIM = { fim: true, por: "lance", pendente: false };
  t("11. o lance comum grava o Encontro uma vez só", semHora(await lance((d) => ({ ...d, ativoId: "urso" }))), { erro: null, gravou: 1, ...NAO });
  const fim = await lance((d) => ({ ...d, status: "finalizado", ativoId: null }));
  t("11. encerrar marca o Finalizado", semHora(fim), { erro: null, gravou: 2, ...SIM });
  const depois = await lance((d) => ({ ...d, rodada: 2 }));
  t("11. o lance depois do fim não grava de novo, e a hora do fim é a mesma", [semHora(depois), depois.quando === fim.quando], [{ erro: null, gravou: 1, ...SIM }, true]);
  t("11. reabrir desmarca", semHora(await lance((d) => ({ ...d, status: "ativo", ativoId: "lobo" }))), { erro: null, gravou: 2, ...NAO });
  await su("update public.sala_encontro set encerrar_pendente = true where sala_id = $1", [m.S]);
  t("11. o lance tira o Encerrar pendente", semHora(await lance((d) => ({ ...d, rodada: 3 }))), { erro: null, gravou: 2, ...NAO });
  await db.exec("drop trigger anotar on public.sala_encontro; drop function auth.anotar(); drop table auth.gravadas");
}
{
  const outra = await mesa({ vistas: null });
  const m = await mesa({ vistas: null });
  const ativar = (id, S = m.S) => rodar(rpc(U.M, "ativar_extensao", [S, op(), id, J({ nome: id }), J({}), J({ marcados: id })])).then(passou);
  const desativar = (id, S = m.S) => rodar(rpc(U.M, "desativar_extensao", [S, op(), id])).then(passou);
  t("11. a outra Sala tem uma desligada há mais tempo que todas", [await ativar("velha", outra.S), await desativar("velha", outra.S)], [null, null]);
  const naSala = async () => {
    const x = await su(`select e.extensao_id as id, e.ativa, x.conteudo_mestre ->> 'marcados' as doMestre from public.sala_extensoes e
      left join public.sala_extensoes_mestre x on x.extensao = e.id where e.sala_id = $1 order by length(e.extensao_id), e.extensao_id`, [m.S]);
    return { ativas: x.filter((e) => e.ativa).map((e) => e.id).join(" "), desligadas: x.filter((e) => !e.ativa).map((e) => e.id).join(" "), inteiras: x.every((e) => e.domestre === e.id) };
  };
  const erros = [];
  for (let i = 1; i <= 10; i++) erros.push(await ativar(`e${i}`));
  t("11. dez extensões ativas entram", erros, Array(10).fill(null));
  t("11. a décima primeira ativa é recusada", [await ativar("e11"), await ativar("e3")], ["Limite da Sala", null]);
  t("11. desligar duas", [await desativar("e5"), await desativar("e2")], [null, null]);
  // O relógio do PGlite anda de 1 em 1 ms, e as duas podem cair no mesmo.
  await su("update public.sala_extensoes set atualizado_em = atualizado_em - interval '1 minute' where sala_id = $1 and extensao_id = 'e5'", [m.S]);
  t("11. a nova entra no lugar da desligada há mais tempo", [await ativar("e11"), await naSala()], [null, { ativas: "e1 e3 e4 e6 e7 e8 e9 e10 e11", desligadas: "e2", inteiras: true }]);
  t("11. a desligada que ficou volta com o que tinha, e o teto segue valendo", [await ativar("e2"), await ativar("e12"), (await naSala()).desligadas], [null, "Limite da Sala", ""]);
  for (const id of (await naSala()).ativas.split(" ")) await desativar(id);
  t("11. com as dez desligadas, a Sala aceita outra", [await ativar("e12"), (await naSala()).ativas, (await naSala()).desligadas.split(" ").length], [null, "e12", 9]);
  t("11. e a desligada da outra Sala continua lá", (await su("select extensao_id as id, ativa from public.sala_extensoes where sala_id = $1", [outra.S])), [{ id: "velha", ativa: false }]);
}

/* ================================================================ fim */

if (bad.length) {
  console.error(bad.join("\n"));
  console.log(`\n${ok} passaram, ${bad.length} falharam`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

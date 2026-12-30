-- Sala online do Grimório (Supabase). Etapa 7a do Encontro Unificado, 2026-11-17.
--
-- Colar INTEIRO no SQL Editor do projeto e rodar (Run). Pode rodar de novo: tudo
-- é idempotente (if not exists, create or replace, drop ... if exists antes de
-- criar). Não toca em public.fichas nem em public.chaves. Passo a passo e roteiro
-- de prova da RLS em docs/nuvem-supabase.md, seção "Sala Online".
--
-- Para mudar um teto depois (o padrão vem das decisões do autor em 2026-11-17):
--   update sala_interno.tetos set salas_por_mestre = 6;
--
-- ============================================================================
-- MODELO DE AMEAÇA
-- ============================================================================
-- A chave publishable vai no JavaScript do site, então qualquer pessoa conversa
-- com a Data API e com o tempo real. Quem esconde é o BANCO. A tela só mostra o
-- que já chegou cortado.
--
-- QUEM NÃO É MEMBRO (com ou sem conta)
--   Lê: nada de nenhuma tabela da Sala. O anon não tem grant em tabela nenhuma e
--   não executa função nenhuma. Com conta, só ver_sala(código), que devolve o
--   grupo e se está trancada (e o papel, se já for membro), e só de Sala aberta.
--   Grava: só criar_sala e entrar_na_sala. Entrar pede a senha (bcrypt do
--   pgcrypto), recusa Sala trancada, cheia e quem foi removido, e para depois de
--   10 senhas erradas numa hora na mesma Sala (30 somando todas).
--   Conta anônima (Anonymous Sign-In) é recusada em tudo (autor: "Só com Conta").
--
-- ESPECTADOR (membro sem ficha)
--   Lê: a Sala sem o senha_hash, os membros ativos, o estado (status, rodada,
--   configurações, versão), o resumo de todo personagem e das criaturas que não
--   estão Ocultas (já cortado pela visão), a ficha e a sessão das criaturas
--   Abertas e de quem compartilhou com ele, o Registro público, e a operação
--   completa só quando enxerga a ficha de todos os envolvidos.
--   Grava: chat.
--
-- JOGADOR
--   Lê: o que o espectador lê, mais a ficha e a sessão dos próprios combatentes,
--   e o próprio pedido, a própria rolagem e o próprio chat completos, e o pedido
--   que um colega fez num combatente dele (para ter o id e a intenção e responder).
--   Grava: os próprios personagens (pôr, tirar, resumo, ficha e sessão) e o
--   compartilhamento deles, operação direta só no que é dele, pedido no que não
--   é (e só em alvo que ele enxerga), rolagem nunca escondida, chat. Responde o
--   pedido feito num combatente dele.
--
-- MESTRE E CO-MESTRE
--   Lê: tudo da Sala, menos o senha_hash. A ordem completa e a vez.
--   Grava: tudo do jogo (combatentes, visão, dono, estado, ordem, sessões,
--   operações, rolagem escondida, respostas), trancar, trocar a senha, remover
--   jogador e espectador, fechar. A FICHA (a criação) de um personagem que tem
--   dono continua só do dono.
--
-- QUEM CRIOU (o dono da Sala)
--   O que o Mestre faz, mais promover, rebaixar e remover co-Mestre. Ninguém
--   remove nem rebaixa quem criou.
--
-- POR QUÊ, E COMO O BANCO SEGURA CADA PONTO
-- 1. Nenhum grant de escrita em tabela. Toda escrita é RPC security definer com
--    search_path vazio, que lê a conta de auth.uid() (nunca do JSON do cliente)
--    e o papel de sala_membros. O autor de toda operação é reescrito aqui.
--    ⚠ Toda conferência de dono usa "is not distinct from": o dono nulo é o
--    combatente que o Mestre controla, e um NULL dentro de "if not (...)" deixa
--    passar calado (a prova local pegou o jogador gravando a ficha da criatura).
-- 2. Leitura por RLS em TODAS as tabelas, com ajudantes security definer no
--    esquema sala_interno, que fica fora da Data API. Uma política de
--    sala_membros que lesse sala_membros recursaria. O ajudante não recursa.
-- 3. senha_hash: privilégio por coluna (o authenticated tem SELECT nas outras
--    colunas, e "select *" falha). A tabela salas fica FORA da publicação do
--    tempo real (autor: "Fora da Publicação"). Trancar e fechar sobem a versão.
-- 4. O resumo cortado é calculado AQUI, da visão gravada no banco. O resumo
--    completo mora em sala_interno.resumos_completos, sem grant nenhum, e
--    sala_resumos.publico é o corte. Trocar a visão recorta sem o dono publicar
--    de novo. Barra de Vida mostra só a faixa (cinco faixas), nunca o número.
-- 5. A versão pública da operação é calculada AQUI, da visão de TODOS os
--    envolvidos naquela hora. Com um envolvido Oculto (ou desconhecido) não
--    existe linha pública. A sequência pública é própria, sem buraco que revele
--    a escondida. É uma LISTA BRANCA de campos: nunca o delta, nunca a Vida de
--    verdade de quem não está Aberto, nunca os registros da Ficha, nunca o id que
--    o aparelho deu à operação (o contador dentro dele revelaria quantas o
--    Mestre fez escondido). Rolagem escondida não gera linha pública (autor:
--    "Nada"). Em Só Nome e Barra, o valor rolado de Dano e Cura aparece, o de
--    PE, Alma e Condições não (autor: "Dano e Cura Rolados").
-- 6. A ordem do jogador sai dos resumos que ele pode ler. A posição é contada só
--    entre os visíveis (sem buraco que revele um Oculto entre dois), e na vez de
--    um Oculto ninguém visível está na vez.
-- 7. postgres_changes passa cada evento pela RLS do assinante, mas o assinante
--    NÃO recebe evento quando uma linha deixa de passar pela RLS (a criatura
--    ficou Oculta, o colega tirou o compartilhamento, o membro foi removido, o
--    papel mudou). Por isso toda mudança de visão, dono, compartilhamento,
--    papel ou membro sobe sala_estado.versao (por gatilho, além das RPCs), e o
--    cliente relê tudo ao ver a versão nova. O membro removido lê a PRÓPRIA linha
--    de sala_membros, e é por ela que o removido_em chega até ele.
-- 8. DELETE não passa pela RLS no tempo real: a chave primária da linha apagada
--    iria para TODOS os assinantes da tabela, de todas as Salas. Por isso a
--    publicação supabase_realtime passa a publicar só insert e update (nenhum
--    DELETE sai do banco, e a limpeza das Salas velhas não manda nada para
--    ninguém), e toda chave primária publicada é uuid aleatório, nunca a Sala
--    ou o combatente. NUNCA pôr replica identity full nestas tabelas.
-- 9. Presence (quem está online) só em canal privado "sala:<id>", com política
--    em realtime.messages para membro. Precisa desligar "Allow public access" em
--    Realtime Settings. Dado escondido nunca vai por Broadcast. Com o acesso
--    público desligado TODO canal é privado: a 7b confirma no projeto que o
--    canal das postgres_changes entra (o mais simples é o mesmo "sala:<id>").
-- 10. Id Oculto e id que não existe dão o MESMO erro para quem não é Mestre
--    ("Combatente Ausente" no pedido, na operação, no resumo, na ficha e no
--    tirar), e o pedido que a pessoa não pode responder dá "Pedido Ausente".
--
-- O QUE O BANCO NÃO CONSEGUE ESCONDER (fica com o cliente, etapa 7b)
-- - A sessão é JSON opaco aqui. O histórico (sessao.historico) e o log que o
--   Mestre grava na sessão de um personagem são lidos inteiros pelo dono: a
--   operação que entra lá precisa ser a versão que o dono pode ver (sem o
--   combatente Oculto que agiu, sem a rolagem de criatura que ele não vê).
-- - O texto do chat é de quem escreveu.
-- - O ritmo: a vez de um Oculto aparece como "não é a vez de ninguém visível"
--   (o plano aceita).
-- - O nome e o avatar do membro vêm do Google ou do Discord (nunca o e-mail).
-- - Um id que COLIDE conta que existe: adicionar_combatente responde "Combatente
--   Repetido" e gravar_operacao "Operação Repetida". Os ids novos do Encontro são
--   aleatórios, mas os migrados da 2.5.2 mantêm o formato antigo.
-- - A leitura COMPLETA do registro segue a visão e os compartilhamentos de AGORA:
--   quando a criatura vira Aberta, ou o colega compartilha a ficha, as operações
--   completas de antes com ela passam a ser lidas. O Encontro Finalizado de cada
--   um (7b) se monta das linhas públicas e do que o aparelho recebeu ao vivo,
--   nunca relendo o registro completo no fechamento.
-- ============================================================================

begin;

-- ============================================================================
-- EXTENSÕES E ESQUEMA INTERNO
-- ============================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do $$
begin
  if (select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace
      where e.extname = 'pgcrypto') is distinct from 'extensions' then
    raise exception 'O pgcrypto precisa estar no esquema extensions';
  end if;
end $$;

-- Os ajudantes das políticas e as tabelas sem grant. Fora da Data API (não
-- acrescentar este esquema em Exposed Schemas). O authenticated precisa de USAGE
-- porque as políticas e o tempo real avaliam os ajudantes com o papel dele.
create schema if not exists sala_interno;
revoke all on schema sala_interno from public;
grant usage on schema sala_interno to authenticated;

-- ============================================================================
-- TETOS (uma linha, decisões do autor em 2026-11-17)
-- ============================================================================

create table if not exists sala_interno.tetos (
  id                   boolean primary key default true,
  pessoas_por_sala     integer not null,
  salas_por_mestre     integer not null,
  horas_parada         integer not null,
  dias_guardada        integer not null,
  combatentes_por_sala integer not null,
  operacoes_por_sala   integer not null,
  tentativas_por_hora  integer not null,
  constraint tetos_uma_linha check (id),
  constraint tetos_faixas check (
    pessoas_por_sala between 2 and 50 and salas_por_mestre between 1 and 20
    and horas_parada between 1 and 168 and dias_guardada between 1 and 90
    and combatentes_por_sala between 1 and 500 and operacoes_por_sala between 100 and 100000
    and tentativas_por_hora between 1 and 100)
);
-- O "do nothing" preserva o que o autor mudou depois: rodar de novo não volta ao padrão.
insert into sala_interno.tetos (id, pessoas_por_sala, salas_por_mestre, horas_parada, dias_guardada,
  combatentes_por_sala, operacoes_por_sala, tentativas_por_hora)
values (true, 8, 5, 6, 14, 60, 10000, 10)
on conflict (id) do nothing;

-- As travas de custo e de volume (2026-12-23), todas mudadas sem deploy. O preço que elas seguram está em
-- docs/nuvem-supabase.md, "Travas de custo". Para parar todo envio de imagem na hora:
--   update sala_interno.tetos set midia_global_bytes = 0;
alter table sala_interno.tetos
  add column if not exists midia_arquivo_bytes integer not null default 524288,      -- bloco, vista e retrato
  add column if not exists midia_material_bytes integer not null default 2097152,
  add column if not exists midia_sala_bytes bigint not null default 41943040,
  add column if not exists midia_sala_arquivos integer not null default 2000,
  add column if not exists midia_conta_bytes bigint not null default 209715200,      -- da conta dona, com as fechadas e a fila
  add column if not exists midia_envios_conta_dia integer not null default 5000,
  add column if not exists midia_global_bytes bigint not null default 50000000000,
  add column if not exists midia_envios_global_dia integer not null default 30000,
  add column if not exists salas_por_dia integer not null default 10,
  add column if not exists salas_guardadas integer not null default 30,
  add column if not exists fichas_bytes_por_sala bigint not null default 31457280,
  add column if not exists chat_por_membro integer not null default 1000,
  add column if not exists operacoes_por_membro integer not null default 2500,
  add column if not exists registro_bytes_por_sala bigint not null default 31457280, -- um para os Mestres e outro para o resto
  add column if not exists cenas_por_sala integer not null default 30,
  add column if not exists cenas_bytes_por_sala bigint not null default 31457280,
  add column if not exists linhas_de_desenho_por_sala integer not null default 5000; -- com os apagados
alter table sala_interno.tetos
  drop constraint if exists tetos_travas,
  add constraint tetos_travas check (least(midia_arquivo_bytes, midia_material_bytes, midia_sala_bytes, midia_sala_arquivos,
    midia_conta_bytes, midia_envios_conta_dia, midia_global_bytes, midia_envios_global_dia, salas_por_dia, salas_guardadas,
    fichas_bytes_por_sala, chat_por_membro, operacoes_por_membro, registro_bytes_por_sala, cenas_por_sala,
    cenas_bytes_por_sala, linhas_de_desenho_por_sala) >= 0);

-- O teto das cenas (2026-12-30). cenas_bytes_por_sala soma a cena, os blocos e a névoa (sala_interno.bytes_das_cenas), uma cena
-- tem até pisos_por_cena pisos, e as paredes e portas que o banco deriva das cenas têm o teto delas, segmentos_bytes_por_sala
-- (sala_interno.bytes_dos_segmentos). O check é próprio para não disputar o tetos_travas.
alter table sala_interno.tetos
  add column if not exists pisos_por_cena integer not null default 30,
  add column if not exists segmentos_bytes_por_sala bigint not null default 52428800;
alter table sala_interno.tetos
  drop constraint if exists tetos_das_cenas,
  add constraint tetos_das_cenas check (least(pisos_por_cena, segmentos_bytes_por_sala) >= 0);

-- A SALA PERMANENTE (autor, 2026-12-28). Com salas_permanentes ligado, nenhuma Sala fecha por ficar parada, e horas_parada não vale
-- nada. O limite de abertas subiu de 2 para 5 junto. Os dois mudam UMA vez, quando a coluna nasce: rodar de novo não desfaz o que
-- o autor mudou depois. Voltar a fechar as paradas, SEM perder as de hoje (a primeira linha dá horas_parada a cada uma):
--   begin;
--   update public.salas set ultima_atividade = now() where status = 'aberta';
--   update sala_interno.tetos set salas_permanentes = false, salas_por_mestre = 2;
--   commit;
do $$
begin
  if not exists (select 1 from information_schema.columns c
      where c.table_schema = 'sala_interno' and c.table_name = 'tetos' and c.column_name = 'salas_permanentes') then
    alter table sala_interno.tetos add column salas_permanentes boolean not null default true;
    update sala_interno.tetos t set salas_por_mestre = 5 where t.salas_por_mestre < 5;
  end if;
end $$;

-- A Sala aberta que conta como fechada por ficar parada. Com as Salas permanentes, nenhuma.
create or replace function sala_interno.parou(p_ultima timestamptz)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select not t.salas_permanentes and p_ultima < now() - make_interval(hours => t.horas_parada)
    from sala_interno.tetos t where t.id), false)
$$;

-- Quantas Salas abertas esta conta pode ter. NULO é sem limite. Hoje todas têm o mesmo número: as faixas de apoio trocam só esta
-- função. Nela não entram salas_por_dia nem salas_guardadas, que também barram quem tem muitas.
create or replace function sala_interno.limite_de_salas(p_conta uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select t.salas_por_mestre from sala_interno.tetos t where t.id
$$;
revoke all on function sala_interno.parou(timestamptz), sala_interno.limite_de_salas(uuid) from public, anon, authenticated;

-- A última varredura (fechar as paradas, apagar as velhas), para a varredura
-- preguiçosa das RPCs não rodar a cada chamada.
create table if not exists sala_interno.varredura (
  id boolean primary key default true,
  em timestamptz not null default '-infinity',
  constraint varredura_uma_linha check (id)
);
insert into sala_interno.varredura (id) values (true) on conflict (id) do nothing;

-- ============================================================================
-- TABELAS
-- ============================================================================

-- A Sala. Uma Sala é UM Encontro. O código tem seis caracteres sem os ambíguos
-- (sem I, L, O, 0 e 1). Lida pelos membros SEM o senha_hash (grant por coluna).
create table if not exists public.salas (
  id               uuid        primary key default gen_random_uuid(),
  codigo           text        not null unique,
  grupo            text        not null,
  nome             text        not null default 'Encontro',
  dono             uuid        not null references auth.users (id) on delete cascade,
  senha_hash       text        not null,
  trancada         boolean     not null default false,
  status           text        not null default 'aberta',
  criada_em        timestamptz not null default now(),
  ultima_atividade timestamptz not null default now(),
  fechada_em       timestamptz,
  fechada_por      text,
  constraint salas_codigo check (codigo ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  constraint salas_nome check (char_length(nome) between 1 and 120),
  constraint salas_status check (status in ('aberta', 'fechada')),
  constraint salas_fechada check ((status = 'fechada') = (fechada_em is not null)),
  constraint salas_fechada_por check (fechada_por is null or fechada_por in ('mestre', 'parada'))
);
alter table public.salas
  drop constraint if exists salas_grupo,
  add constraint salas_grupo check (grupo in ('site', 'afty', 'eradeouro', 'eclesiastes'));
create index if not exists salas_por_dono on public.salas (dono, status);
create index if not exists salas_paradas on public.salas (status, ultima_atividade);
create index if not exists salas_fechadas on public.salas (status, fechada_em);

-- Quem está na Sala. O removido fica (removido_em) para não entrar de novo.
create table if not exists public.sala_membros (
  id          uuid        primary key default gen_random_uuid(),
  sala_id     uuid        not null references public.salas (id) on delete cascade,
  conta       uuid        not null references auth.users (id) on delete cascade,
  papel       text        not null,
  nome        text        not null default '',
  avatar      text,
  entrou_em   timestamptz not null default now(),
  removido_em timestamptz,
  constraint sala_membros_unico unique (sala_id, conta),
  constraint sala_membros_papel check (papel in ('mestre', 'jogador', 'espectador')),
  constraint sala_membros_nome check (char_length(nome) <= 80),
  constraint sala_membros_avatar check (avatar is null or (char_length(avatar) <= 500 and avatar ~ '^https://'))
);
create index if not exists sala_membros_por_conta on public.sala_membros (conta, sala_id);

-- O estado da luta. A versão sobe quando o que alguém pode ler mudou SEM evento
-- (ver o item 7 do modelo de ameaça): o cliente relê ao ver a versão nova.
create table if not exists public.sala_estado (
  sala_id       uuid        primary key references public.salas (id) on delete cascade,
  status        text        not null default 'planejando',
  rodada        integer     not null default 1,
  config        jsonb       not null default '{}'::jsonb,
  versao        bigint      not null default 1,
  atualizado_em timestamptz not null default now(),
  constraint sala_estado_status check (status in ('planejando', 'ativo', 'finalizado')),
  constraint sala_estado_rodada check (rodada between 1 and 100000),
  constraint sala_estado_config check (jsonb_typeof(config) = 'object' and octet_length(config::text) <= 4096)
);

-- A ordem COMPLETA e a vez. Só os Mestres leem.
create table if not exists public.sala_ordem_mestre (
  sala_id       uuid        primary key references public.salas (id) on delete cascade,
  ordem         text[]      not null default '{}',
  vez           text,
  atualizado_em timestamptz not null default now(),
  constraint sala_ordem_tamanho check (cardinality(ordem) <= 500)
);

-- Um por combatente. É também o cadastro dos combatentes da Sala: tipo, dono
-- (null = o Mestre controla), visão, nome, lado. `publico` é o resumo JÁ
-- CORTADO pela visão, calculado aqui. `posicao` e `na_vez` são a ordem vista
-- pelo jogador, contada só entre os visíveis.
create table if not exists public.sala_resumos (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null references public.salas (id) on delete cascade,
  combatente    text        not null,
  tipo          text        not null,
  dono          uuid        references auth.users (id) on delete set null,
  visao         text,
  nome          text        not null,
  lado          text        not null default 'inimigo',
  posicao       integer,
  na_vez        boolean     not null default false,
  publico       jsonb       not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now(),
  constraint sala_resumos_unico unique (sala_id, combatente),
  constraint sala_resumos_combatente check (combatente ~ '^[A-Za-z0-9_:.-]{1,100}$'),
  constraint sala_resumos_tipo check (tipo in ('personagem', 'criatura', 'marcador')),
  constraint sala_resumos_visao check (
    (tipo = 'personagem' and visao is null)
    or (tipo <> 'personagem' and visao in ('oculta', 'nome', 'barra', 'aberta'))),
  constraint sala_resumos_nome check (char_length(nome) between 1 and 120),
  constraint sala_resumos_lado check (lado in ('inimigo', 'jogador', 'aliado'))
);

-- O resumo completo, de onde sai o corte. Sem grant nenhum: só as RPCs leem.
create table if not exists sala_interno.resumos_completos (
  resumo_id     uuid        primary key references public.sala_resumos (id) on delete cascade,
  completo      jsonb       not null,
  atualizado_em timestamptz not null default now()
);

-- A ficha e a sessão, em linhas SEPARADAS: a sessão muda a cada clique e a
-- ficha quase nunca, e o tempo real manda a linha inteira a cada UPDATE.
create table if not exists public.sala_fichas (
  id             uuid        primary key default gen_random_uuid(),
  sala_id        uuid        not null,
  combatente     text        not null,
  parte          text        not null,
  dados          jsonb       not null,
  versao         bigint      not null default 1,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid,
  constraint sala_fichas_unico unique (sala_id, combatente, parte),
  constraint sala_fichas_combatente foreign key (sala_id, combatente)
    references public.sala_resumos (sala_id, combatente) on delete cascade,
  constraint sala_fichas_parte check (parte in ('ficha', 'sessao')),
  constraint sala_fichas_dados check (jsonb_typeof(dados) = 'object'),
  constraint sala_fichas_tamanho check (pg_column_size(dados) < 2000000)
);

-- A ficha inteira de um personagem aberta (só leitura) para um colega escolhido.
create table if not exists public.sala_compartilhamentos (
  id         uuid        primary key default gen_random_uuid(),
  sala_id    uuid        not null,
  combatente text        not null,
  para       uuid        not null references auth.users (id) on delete cascade,
  criado_em  timestamptz not null default now(),
  constraint sala_compartilhamentos_unico unique (sala_id, combatente, para),
  constraint sala_compartilhamentos_combatente foreign key (sala_id, combatente)
    references public.sala_resumos (sala_id, combatente) on delete cascade
);
create index if not exists sala_compartilhamentos_para on public.sala_compartilhamentos (sala_id, para);

-- O registro COMPLETO, só de acréscimo: operações, pedidos, rolagens, chat e os
-- eventos do Mestre. `envolvidos` é calculado aqui, dos campos da operação.
create table if not exists public.sala_operacoes (
  id             uuid        primary key default gen_random_uuid(),
  sala_id        uuid        not null references public.salas (id) on delete cascade,
  seq            bigint      not null,
  especie        text        not null,
  operacao_id    text        not null,
  autor          uuid        references auth.users (id) on delete set null,
  papel          text        not null,
  dados          jsonb       not null,
  envolvidos     text[]      not null default '{}',
  escondida      boolean     not null default false,
  estado_pedido  text,
  respondido_por uuid,
  respondido_em  timestamptz,
  responde       uuid        references public.sala_operacoes (id) on delete set null,
  publica_id     uuid,
  criado_em      timestamptz not null default now(),
  constraint sala_operacoes_seq unique (sala_id, seq),
  constraint sala_operacoes_unica unique (sala_id, operacao_id, especie),
  constraint sala_operacoes_especie check (especie in ('operacao', 'pedido', 'rolagem', 'chat', 'sistema')),
  constraint sala_operacoes_pedido check ((especie = 'pedido') = (estado_pedido is not null)),
  constraint sala_operacoes_estado check (estado_pedido is null or estado_pedido in ('pendente', 'aceito', 'recusado')),
  constraint sala_operacoes_escondida check (not escondida or especie = 'rolagem'),
  constraint sala_operacoes_papel check (papel in ('mestre', 'jogador', 'espectador')),
  constraint sala_operacoes_tamanho check (octet_length(dados::text) <= 131072)
);

-- O registro PÚBLICO: a versão cortada de cada operação que pode ser vista,
-- com sequência própria. Gerado na mesma RPC, nunca pelo cliente.
create table if not exists public.sala_operacoes_publicas (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null references public.salas (id) on delete cascade,
  seq           bigint      not null,
  especie       text        not null,
  publica       jsonb       not null,
  estado_pedido text,
  criado_em     timestamptz not null default now(),
  constraint sala_publicas_seq unique (sala_id, seq),
  constraint sala_publicas_especie check (especie in ('operacao', 'pedido', 'rolagem', 'chat', 'sistema')),
  constraint sala_publicas_estado check (estado_pedido is null or estado_pedido in ('pendente', 'aceito', 'recusado'))
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'sala_operacoes_publica_fk') then
    alter table public.sala_operacoes add constraint sala_operacoes_publica_fk
      foreign key (publica_id) references public.sala_operacoes_publicas (id) on delete set null;
  end if;
end $$;

-- As senhas erradas, para parar a força bruta pela RPC.
create table if not exists sala_interno.tentativas (
  id      bigint      generated always as identity primary key,
  sala_id uuid        not null references public.salas (id) on delete cascade,
  conta   uuid        not null,
  em      timestamptz not null default now()
);
create index if not exists tentativas_por_conta on sala_interno.tentativas (conta, em);
create index if not exists tentativas_por_sala on sala_interno.tentativas (sala_id, conta, em);

-- Nunca "full": com full, o DELETE mandaria a linha inteira para todo assinante.
alter table public.sala_membros replica identity default;
alter table public.sala_estado replica identity default;
alter table public.sala_ordem_mestre replica identity default;
alter table public.sala_resumos replica identity default;
alter table public.sala_fichas replica identity default;
alter table public.sala_compartilhamentos replica identity default;
alter table public.sala_operacoes replica identity default;
alter table public.sala_operacoes_publicas replica identity default;

-- ============================================================================
-- AJUDANTES DAS POLÍTICAS (security definer: leem sala_membros sem recursar)
-- ============================================================================

create or replace function sala_interno.papel(p_sala uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.papel from public.sala_membros m
  where m.sala_id = p_sala and m.conta = (select auth.uid()) and m.removido_em is null
$$;

create or replace function sala_interno.membro(p_sala uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_membros m
    where m.sala_id = p_sala and m.conta = (select auth.uid()) and m.removido_em is null)
$$;

create or replace function sala_interno.mestre(p_sala uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_membros m
    where m.sala_id = p_sala and m.conta = (select auth.uid()) and m.removido_em is null
      and m.papel = 'mestre')
$$;

create or replace function sala_interno.dono_de(p_sala uuid, p_combatente text)
returns uuid language sql stable security definer set search_path = '' as $$
  select r.dono from public.sala_resumos r where r.sala_id = p_sala and r.combatente = p_combatente
$$;

-- A ficha completa (e a sessão) de um combatente: Mestre, dono, criatura Aberta,
-- ou quem recebeu o compartilhamento. Sempre de membro ativo.
create or replace function sala_interno.pode_ler_ficha(p_sala uuid, p_combatente text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.sala_membros m
    join public.sala_resumos r on r.sala_id = m.sala_id and r.combatente = p_combatente
    where m.sala_id = p_sala and m.conta = (select auth.uid()) and m.removido_em is null
      and (m.papel = 'mestre'
        or r.dono = m.conta
        or (r.tipo = 'criatura' and r.visao = 'aberta')
        or exists (
          select 1 from public.sala_compartilhamentos c
          where c.sala_id = r.sala_id and c.combatente = r.combatente and c.para = m.conta)))
$$;

-- A operação completa: só quem enxerga a ficha de TODOS os envolvidos.
create or replace function sala_interno.pode_ler_todos(p_sala uuid, p_envolvidos text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(bool_and(sala_interno.pode_ler_ficha(p_sala, c)), true) from unnest(p_envolvidos) as c
$$;

-- O canal de Presence de uma Sala é "sala:<uuid>".
create or replace function sala_interno.topico_de_membro(p_topico text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_topico ~ '^sala:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then sala_interno.membro(substr(p_topico, 6)::uuid)
    else false end
$$;

-- ============================================================================
-- POLÍTICAS (só SELECT: nenhuma tabela tem grant de escrita)
-- ============================================================================

alter table sala_interno.tetos enable row level security;
alter table sala_interno.varredura enable row level security;
alter table sala_interno.resumos_completos enable row level security;
alter table sala_interno.tentativas enable row level security;
alter table public.salas enable row level security;
alter table public.sala_membros enable row level security;
alter table public.sala_estado enable row level security;
alter table public.sala_ordem_mestre enable row level security;
alter table public.sala_resumos enable row level security;
alter table public.sala_fichas enable row level security;
alter table public.sala_compartilhamentos enable row level security;
alter table public.sala_operacoes enable row level security;
alter table public.sala_operacoes_publicas enable row level security;

drop policy if exists "membro le a sala" on public.salas;
create policy "membro le a sala" on public.salas for select to authenticated
  using (sala_interno.membro(id));

-- A própria linha sempre (é por ela que o removido fica sabendo). Os membros
-- ativos para todo membro. Os removidos só para os Mestres.
drop policy if exists "membro le os membros" on public.sala_membros;
create policy "membro le os membros" on public.sala_membros for select to authenticated
  using (conta = (select auth.uid())
    or sala_interno.mestre(sala_id)
    or (removido_em is null and sala_interno.membro(sala_id)));

drop policy if exists "membro le o estado" on public.sala_estado;
create policy "membro le o estado" on public.sala_estado for select to authenticated
  using (sala_interno.membro(sala_id));

drop policy if exists "mestre le a ordem" on public.sala_ordem_mestre;
create policy "mestre le a ordem" on public.sala_ordem_mestre for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "membro le o resumo visivel" on public.sala_resumos;
create policy "membro le o resumo visivel" on public.sala_resumos for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (sala_interno.membro(sala_id) and (tipo = 'personagem' or visao <> 'oculta')));

drop policy if exists "quem pode le a ficha" on public.sala_fichas;
create policy "quem pode le a ficha" on public.sala_fichas for select to authenticated
  using (sala_interno.pode_ler_ficha(sala_id, combatente));

-- ----------------------------------------------------------------------------
-- NOTAS DO NARRADOR (2026-12-23). Elas vão dentro da ficha da criatura 2.5.2, e
-- a ficha de criatura Aberta é lida por todo membro (a delegada, pelo delegado).
-- O banco as separa numa linha parte = 'mestre', que só Mestre lê, e o app as
-- junta de volta (comNotasDoMestre, em src/nuvem/sala-cliente.js). A política é
-- RESTRITIVA de propósito: soma com "quem pode le a ficha", seja qual for a
-- versão dela. Notas vazias ficam na ficha.
-- ----------------------------------------------------------------------------

alter table public.sala_fichas drop constraint if exists sala_fichas_parte;
alter table public.sala_fichas add constraint sala_fichas_parte check (parte in ('ficha', 'sessao', 'mestre'));

create or replace function sala_interno.separar_notas_do_mestre()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_texto text := coalesce(new.dados ->> 'narratorNotes', '');
  v_notas jsonb := jsonb_build_object('narratorNotes', v_texto);
begin
  if v_texto = '' then
    update public.sala_fichas f set dados = v_notas, versao = f.versao + 1, atualizado_em = now(), atualizado_por = new.atualizado_por
    where f.sala_id = new.sala_id and f.combatente = new.combatente and f.parte = 'mestre' and f.dados is distinct from v_notas;
    return new;
  end if;
  insert into public.sala_fichas as f (sala_id, combatente, parte, dados, atualizado_por)
  values (new.sala_id, new.combatente, 'mestre', v_notas, new.atualizado_por)
  on conflict (sala_id, combatente, parte) do update
    set dados = excluded.dados, versao = f.versao + 1, atualizado_em = now(), atualizado_por = excluded.atualizado_por
    where f.dados is distinct from excluded.dados;
  new.dados := new.dados - 'narratorNotes';
  return new;
end $$;
revoke all on function sala_interno.separar_notas_do_mestre() from public, anon, authenticated;

drop trigger if exists separar_notas_do_mestre on public.sala_fichas;
create trigger separar_notas_do_mestre before insert or update on public.sala_fichas
  for each row when (new.parte = 'ficha' and new.dados ? 'narratorNotes')
  execute function sala_interno.separar_notas_do_mestre();

-- A ficha que sai (Sala fechada, combatente tirado) leva a linha do Mestre junto.
create or replace function sala_interno.apagar_notas_do_mestre()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sala_fichas f where f.sala_id = old.sala_id and f.combatente = old.combatente and f.parte = 'mestre';
  return old;
end $$;
revoke all on function sala_interno.apagar_notas_do_mestre() from public, anon, authenticated;

drop trigger if exists apagar_notas_do_mestre on public.sala_fichas;
create trigger apagar_notas_do_mestre after delete on public.sala_fichas
  for each row when (old.parte = 'ficha')
  execute function sala_interno.apagar_notas_do_mestre();

drop policy if exists "linha do mestre so o mestre le" on public.sala_fichas;
create policy "linha do mestre so o mestre le" on public.sala_fichas as restrictive for select to authenticated
  using (parte <> 'mestre' or sala_interno.mestre(sala_id));

-- As fichas já gravadas: a versão sobe para o app aberto aceitar a linha nova.
update public.sala_fichas f set versao = f.versao + 1
where f.parte = 'ficha' and coalesce(f.dados ->> 'narratorNotes', '') <> '';

drop policy if exists "dono e destinatario leem" on public.sala_compartilhamentos;
create policy "dono e destinatario leem" on public.sala_compartilhamentos for select to authenticated
  using (sala_interno.membro(sala_id)
    and (para = (select auth.uid()) or sala_interno.dono_de(sala_id, combatente) is not distinct from (select auth.uid())));

drop policy if exists "quem ve todos le a operacao" on public.sala_operacoes;
create policy "quem ve todos le a operacao" on public.sala_operacoes for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (not escondida and sala_interno.membro(sala_id)
      and ((autor = (select auth.uid()) and especie in ('pedido', 'rolagem', 'chat'))
        or (especie = 'pedido' and sala_interno.dono_de(sala_id, dados ->> 'alvo') is not distinct from (select auth.uid()))
        or sala_interno.pode_ler_todos(sala_id, envolvidos))));

drop policy if exists "membro le o registro publico" on public.sala_operacoes_publicas;
create policy "membro le o registro publico" on public.sala_operacoes_publicas for select to authenticated
  using (sala_interno.membro(sala_id));

-- ============================================================================
-- OS CORTES (puros). ⚠ ESPELHADOS em src/nuvem/sala-projecao.js. Mudou um, muda
-- o outro, e o asserts/t-sala-projecao.mjs confere as constantes dos dois.
-- ============================================================================

-- Número do JSON: só número de verdade, truncado e preso entre -1e9 e 1e9.
create or replace function sala_interno.inteiro(p jsonb)
returns bigint language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number'
    then greatest(-1000000000::numeric, least(1000000000::numeric, trunc((p #>> '{}')::numeric)))::bigint
    else 0 end
$$;

-- Texto do JSON: só texto de verdade, cortado em n caracteres. O resto vira ''.
create or replace function sala_interno.texto(p jsonb, p_tamanho integer)
returns text language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'string' then left(p #>> '{}', p_tamanho) else '' end
$$;

-- Lista de textos não vazios, os primeiros n, cada um cortado.
create or replace function sala_interno.textos(p jsonb, p_itens integer, p_tamanho integer)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(left(x.valor, p_tamanho) order by x.ord), '[]'::jsonb)
  from (
    select a.e #>> '{}' as valor, a.ord
    from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end)
      with ordinality as a(e, ord)
    where jsonb_typeof(a.e) = 'string' and a.e #>> '{}' <> ''
    order by a.ord
    limit p_itens
  ) as x
$$;

-- Lista de números (os primeiros n), cada um pelo inteiro().
create or replace function sala_interno.inteiros(p jsonb, p_itens integer)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(sala_interno.inteiro(x.e) order by x.ord), '[]'::jsonb)
  from (
    select a.e, a.ord
    from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end)
      with ordinality as a(e, ord)
    where jsonb_typeof(a.e) = 'number'
    order by a.ord
    limit p_itens
  ) as x
$$;

-- Nomes de condição: texto, ou objeto com `nome`. Um item solto vira lista de um.
create or replace function sala_interno.nomes(p jsonb, p_itens integer, p_tamanho integer)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(left(x.valor, p_tamanho) order by x.ord), '[]'::jsonb)
  from (
    select case when jsonb_typeof(a.e) = 'string' then a.e #>> '{}' else a.e ->> 'nome' end as valor, a.ord
    from jsonb_array_elements(case
        when jsonb_typeof(p) = 'array' then p
        when jsonb_typeof(p) in ('string', 'object') then jsonb_build_array(p)
        else '[]'::jsonb end) with ordinality as a(e, ord)
    where (jsonb_typeof(a.e) = 'string' and a.e #>> '{}' <> '')
       or (jsonb_typeof(a.e) = 'object' and jsonb_typeof(a.e -> 'nome') = 'string' and a.e ->> 'nome' <> '')
    order by a.ord
    limit p_itens
  ) as x
$$;

-- O resumo completo que o dono publica (a forma do `resumo` dos motores), só com
-- os campos conhecidos. A Vida pode ser negativa (o saldo do Vital CL2).
create or replace function sala_interno.resumo_saneado(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'pv', sala_interno.inteiro(p -> 'pv'),
    'pvMax', greatest(0, sala_interno.inteiro(p -> 'pvMax')),
    'pvTemp', greatest(0, sala_interno.inteiro(p -> 'pvTemp')),
    'pe', greatest(0, sala_interno.inteiro(p -> 'pe')),
    'peMax', greatest(0, sala_interno.inteiro(p -> 'peMax')),
    'peTemp', greatest(0, sala_interno.inteiro(p -> 'peTemp')),
    'alma', greatest(0, sala_interno.inteiro(p -> 'alma')),
    'almaMax', greatest(0, sala_interno.inteiro(p -> 'almaMax')),
    'condicoes', sala_interno.textos(p -> 'condicoes', 40, 80),
    'efeitos', sala_interno.textos(p -> 'efeitos', 40, 80),
    'caido', coalesce(p -> 'caido' = 'true'::jsonb, false),
    'morto', coalesce(p -> 'morto' = 'true'::jsonb, false))
$$;

-- As cinco faixas da Barra de Vida (autor: "Cinco Faixas"), com os cortes de 50%
-- e 25% da barra curta. Conta inteira, sem fração. Sem máximo, sem faixa.
create or replace function sala_interno.faixa_de_vida(p_pv bigint, p_max bigint)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_max is null or p_max <= 0 then null
    when p_pv <= 0 then 'caida'
    when p_pv * 4 <= p_max then 'ate_um_quarto'
    when p_pv * 2 <= p_max then 'ate_a_metade'
    when p_pv < p_max then 'acima_da_metade'
    else 'inteira' end
$$;

-- O resumo que o jogador lê: personagem e Aberta, o completo. Barra, só a faixa.
-- Só Nome, Oculta e marcador, nada. Sem completo publicado, nada.
create or replace function sala_interno.resumo_por_visao(p_completo jsonb, p_tipo text, p_visao text)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when p_completo is null or p_tipo = 'marcador' then '{}'::jsonb
    when p_tipo = 'personagem' or p_visao = 'aberta' then p_completo
    when p_visao = 'barra' then jsonb_build_object('faixa', sala_interno.faixa_de_vida(
      sala_interno.inteiro(p_completo -> 'pv'), sala_interno.inteiro(p_completo -> 'pvMax')))
    else '{}'::jsonb end
$$;

-- O nível de um combatente no Registro público: 0 Oculta (ou ausente), 1 Só Nome,
-- 2 Barra, 3 Aberta. O personagem conta como Aberta (o colega lê o resumo dele).
create or replace function sala_interno.nivel(p_sala uuid, p_combatente text)
returns integer language sql stable set search_path = '' as $$
  select coalesce((
    select case
      when r.tipo = 'personagem' or r.visao = 'aberta' then 3
      when r.visao = 'barra' then 2
      when r.visao = 'nome' then 1
      else 0 end
    from public.sala_resumos r where r.sala_id = p_sala and r.combatente = p_combatente), 0)
$$;

create or replace function sala_interno.ref(p_sala uuid, p_combatente text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p_combatente, 'nome',
    (select r.nome from public.sala_resumos r where r.sala_id = p_sala and r.combatente = p_combatente))
$$;

-- Os envolvidos de uma operação, sem repetir, na ordem: alvo, combatente do
-- autor, quem aplicou. Na rolagem e no evento, o combatente.
create or replace function sala_interno.envolvidos(p_especie text, p_dados jsonb)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(x.c order by x.o), '{}'::text[])
  from (
    select u.c, min(u.o) as o
    from unnest(case
        when p_especie in ('operacao', 'pedido') then array[
          case when jsonb_typeof(p_dados -> 'alvo') = 'string' then p_dados ->> 'alvo' end,
          case when jsonb_typeof(p_dados #> '{autor,combatente}') = 'string' then p_dados #>> '{autor,combatente}' end,
          case when jsonb_typeof(p_dados #> '{entrada,aplicadorId}') = 'string'
            then nullif(p_dados #>> '{entrada,aplicadorId}', 'proprio') end]
        when p_especie in ('rolagem', 'sistema') then array[
          case when jsonb_typeof(p_dados -> 'combatente') = 'string' then p_dados ->> 'combatente' end]
        else array[]::text[] end) with ordinality as u(c, o)
    where u.c is not null and u.c <> ''
    group by u.c
  ) as x
$$;

-- A VERSÃO PÚBLICA de uma operação, ou null quando ela não pode ser vista.
-- `p_dados` já vem com o autor reescrito pelo servidor.
create or replace function sala_interno.publica(p_sala uuid, p_especie text, p_dados jsonb, p_escondida boolean)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_c       text;
  v_min     integer := 3;
  v_saida   jsonb;
  v_autor   jsonb;
  v_r       jsonb;
  v_alvo    text;
  v_nivel   integer;
  v_tipo    text;
  v_entrada jsonb;
  v_modo    text;
  v_mud     jsonb;
  v_max     bigint;
begin
  if p_escondida then return null; end if;
  foreach v_c in array sala_interno.envolvidos(p_especie, p_dados) loop
    v_min := least(v_min, sala_interno.nivel(p_sala, v_c));
  end loop;
  if v_min = 0 then return null; end if;

  v_autor := jsonb_build_object('conta', p_dados #> '{autor,conta}', 'papel', p_dados #> '{autor,papel}');
  if p_especie in ('operacao', 'pedido') and jsonb_typeof(p_dados #> '{autor,combatente}') = 'string' then
    v_autor := v_autor || jsonb_build_object('combatente', sala_interno.ref(p_sala, p_dados #>> '{autor,combatente}'));
  end if;
  v_saida := jsonb_build_object('especie', p_especie, 'autor', v_autor);

  if p_especie = 'chat' then
    return v_saida || jsonb_build_object('texto', sala_interno.texto(p_dados -> 'texto', 1000));
  end if;

  if p_especie = 'sistema' then
    v_saida := v_saida || jsonb_build_object('evento', sala_interno.texto(p_dados -> 'evento', 20));
    if jsonb_typeof(p_dados -> 'rodada') = 'number' then
      v_saida := v_saida || jsonb_build_object('rodada', sala_interno.inteiro(p_dados -> 'rodada'));
    end if;
    if jsonb_typeof(p_dados -> 'combatente') = 'string' then
      v_saida := v_saida || jsonb_build_object('combatente', sala_interno.ref(p_sala, p_dados ->> 'combatente'));
    end if;
    return v_saida;
  end if;

  if p_especie = 'rolagem' then
    v_r := case when jsonb_typeof(p_dados -> 'rolagem') = 'object' then p_dados -> 'rolagem' else '{}'::jsonb end;
    if jsonb_typeof(p_dados -> 'combatente') = 'string' then
      v_saida := v_saida || jsonb_build_object('combatente', sala_interno.ref(p_sala, p_dados ->> 'combatente'));
    end if;
    v_saida := v_saida || jsonb_build_object(
      'tipo', case when v_r ->> 'tipo' in ('teste', 'dano', 'info') then v_r ->> 'tipo' end,
      'total', sala_interno.inteiro(v_r -> 'total'));
    -- Só de quem está Aberto (ou de personagem, ou sem combatente): o detalhe da
    -- rolagem conta a ficha de quem rolou.
    if v_min >= 3 then
      v_saida := v_saida || jsonb_build_object(
        'rotulo', sala_interno.texto(v_r -> 'rotulo', 120),
        'formula', sala_interno.texto(v_r -> 'formula', 200),
        'natural', sala_interno.inteiro(v_r -> 'natural'),
        'd20', sala_interno.inteiros(v_r -> 'd20', 4),
        'dados', sala_interno.inteiros(v_r -> 'dados', 100),
        'critico', coalesce(v_r -> 'critico' = 'true'::jsonb, false));
    end if;
    return v_saida;
  end if;

  -- Operação e pedido. O que se diz do ALVO vai até o nível dele.
  v_alvo := p_dados ->> 'alvo';
  v_nivel := sala_interno.nivel(p_sala, v_alvo);
  v_tipo := p_dados ->> 'tipo';
  v_entrada := case when jsonb_typeof(p_dados -> 'entrada') = 'object' then p_dados -> 'entrada' else '{}'::jsonb end;
  v_saida := v_saida || jsonb_build_object('tipo', v_tipo, 'alvo', sala_interno.ref(p_sala, v_alvo));

  if jsonb_typeof(v_entrada -> 'valor') = 'number'
     and (v_tipo in ('dano', 'danoMetade', 'cura', 'perdaDeVida')
       or (v_nivel >= 3 and v_tipo in ('gastarPe', 'recuperarPe', 'alma'))) then
    v_saida := v_saida || jsonb_build_object('valor', greatest(0, sala_interno.inteiro(v_entrada -> 'valor')));
  end if;
  -- Dano pela Metade continua Dano (T-46, 2026-12-21, decisão do autor): a marca diz ao Registro como chamar.
  if v_tipo = 'dano' and v_entrada -> 'metade' = 'true'::jsonb then
    v_saida := v_saida || jsonb_build_object('metade', true);
  end if;

  if v_nivel >= 3 and v_tipo = 'alma' then
    v_modo := case when v_entrada ->> 'modo' in ('dano', 'cura', 'definir') then v_entrada ->> 'modo' else 'dano' end;
    v_saida := v_saida || jsonb_build_object('modo', v_modo);
  end if;
  if v_nivel >= 3 and v_tipo = 'condicao' then
    v_modo := case when v_entrada ->> 'modo' in ('adicionar', 'remover', 'definir') then v_entrada ->> 'modo' else 'definir' end;
    v_saida := v_saida || jsonb_build_object('modo', v_modo, 'condicoes', sala_interno.nomes(
      case when v_modo = 'definir' then v_entrada -> 'condicoes' else v_entrada -> 'condicao' end, 40, 80));
  end if;

  if v_tipo = 'desfazer' then
    v_saida := v_saida || jsonb_build_object(
      'tipoDesfeito', case when v_entrada ->> 'tipoDesfeito' in ('dano', 'danoMetade', 'cura', 'gastarPe',
        'recuperarPe', 'descansar', 'alma', 'condicao', 'perdaDeVida', 'sessao') then v_entrada ->> 'tipoDesfeito' end,
      'desfaz', (select to_jsonb(o.publica_id) from public.sala_operacoes o
        where o.sala_id = p_sala and o.operacao_id = p_dados ->> 'desfaz' and o.especie = 'operacao'));
  end if;

  -- A Vida do alvo: em Barra a faixa antes e depois, em Aberta os números. O
  -- máximo da faixa é o do resumo completo naquela hora.
  select d into v_mud
  from jsonb_array_elements(case when jsonb_typeof(p_dados -> 'delta') = 'array' then p_dados -> 'delta' else '[]'::jsonb end) as d
  where d -> 'caminho' in ('["hpAtual"]'::jsonb, '["hpCurrent"]'::jsonb)
  limit 1;
  if v_mud is not null and jsonb_typeof(v_mud -> 'antes') = 'number' and jsonb_typeof(v_mud -> 'depois') = 'number' then
    if v_nivel >= 3 then
      v_saida := v_saida || jsonb_build_object('vida', jsonb_build_object(
        'antes', sala_interno.inteiro(v_mud -> 'antes'), 'depois', sala_interno.inteiro(v_mud -> 'depois')));
    elsif v_nivel = 2 then
      select sala_interno.inteiro(c.completo -> 'pvMax') into v_max
      from public.sala_resumos r join sala_interno.resumos_completos c on c.resumo_id = r.id
      where r.sala_id = p_sala and r.combatente = v_alvo;
      v_saida := v_saida || jsonb_build_object('vida', jsonb_build_object(
        'antes', sala_interno.faixa_de_vida(sala_interno.inteiro(v_mud -> 'antes'), v_max),
        'depois', sala_interno.faixa_de_vida(sala_interno.inteiro(v_mud -> 'depois'), v_max)));
    end if;
  end if;
  return v_saida;
end $$;

-- A ordem vista pelo jogador: posição contada só entre os visíveis, na ordem do
-- Mestre (a primeira vez que o id aparece), e a vez só se quem joga é visível.
create or replace function sala_interno.recalcular_ordem(p_sala uuid)
returns void language sql security definer set search_path = '' as $$
  with m as (
    select om.ordem, om.vez from public.sala_ordem_mestre om where om.sala_id = p_sala
  ), o as (
    select u.c, min(u.ord) as ord from m, unnest(m.ordem) with ordinality as u(c, ord) group by u.c
  ), vis as (
    select r.id, row_number() over (order by o.ord) as pos, r.combatente = (select m.vez from m) as vez
    from public.sala_resumos r join o on o.c = r.combatente
    where r.sala_id = p_sala and (r.tipo = 'personagem' or r.visao <> 'oculta')
  ), novo as (
    select r.id, v.pos::integer as pos, coalesce(v.vez, false) as vez
    from public.sala_resumos r left join vis v on v.id = r.id
    where r.sala_id = p_sala
  )
  update public.sala_resumos r set posicao = n.pos, na_vez = n.vez, atualizado_em = now()
  from novo n
  where n.id = r.id and (r.posicao is distinct from n.pos or r.na_vez is distinct from n.vez)
$$;

-- ============================================================================
-- INTERNAS DAS RPCs
-- ============================================================================

-- A conta de quem chama. Sem conta, ou conta anônima, nada feito.
create or replace function sala_interno.conta()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Conta Necessária';
  end if;
  return v;
end $$;

-- Nome e avatar do Google ou do Discord. Nunca o e-mail: os outros membros leem. Vêm de auth.identities, que só o login
-- escreve: o raw_user_meta_data de auth.users a própria conta edita. O avatar só dos hosts dos dois, porque o aparelho dos
-- colegas carrega a imagem, e um host qualquer veria o IP deles.
create or replace function sala_interno.descricao(p_conta uuid)
returns table (nome text, avatar text) language sql stable security definer set search_path = '' as $$
  select
    left(coalesce(nullif(i.d ->> 'full_name', ''), nullif(i.d ->> 'name', ''), nullif(i.d ->> 'user_name', ''), 'Conta'), 80),
    case when char_length(i.foto) <= 500
      and i.foto ~ '^https://([a-z0-9-]+\.googleusercontent\.com|cdn\.discordapp\.com)/[^[:space:]]*$' then i.foto end
  from (select p_conta as id) as q
  left join lateral (
    select x.identity_data as d, coalesce(nullif(x.identity_data ->> 'avatar_url', ''), x.identity_data ->> 'picture') as foto
    from auth.identities x where x.user_id = q.id and x.provider in ('google', 'discord')
    order by x.last_sign_in_at desc nulls last, x.provider limit 1) as i on true
$$;

create or replace function sala_interno.validar_senha(p_senha text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  if p_senha is null or char_length(p_senha) not between 4 and 64 then
    raise exception 'Senha de 4 a 64 Caracteres';
  end if;
end $$;

-- Seis caracteres do alfabeto sem ambíguos, de bytes aleatórios (sem viés: só os
-- bytes abaixo de 248, que é 8 vezes 31).
create or replace function sala_interno.gerar_codigo()
returns text language plpgsql volatile set search_path = '' as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_codigo text := '';
  v_b integer;
begin
  while char_length(v_codigo) < 6 loop
    v_bytes := extensions.gen_random_bytes(16);
    for i in 0 .. 15 loop
      v_b := get_byte(v_bytes, i);
      if v_b < 248 and char_length(v_codigo) < 6 then
        v_codigo := v_codigo || substr(v_alfabeto, (v_b % 31) + 1, 1);
      end if;
    end loop;
  end loop;
  return v_codigo;
end $$;

-- Fecha uma Sala: o estado vira Finalizado (com versão nova) e as fichas
-- completas saem na hora. Ficam as sessões e o Registro, para o ausente.
create or replace function sala_interno.ao_fechar(p_sala uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.sala_estado e set status = 'finalizado', versao = e.versao + 1, atualizado_em = now()
  where e.sala_id = p_sala;
  delete from public.sala_fichas f where f.sala_id = p_sala and f.parte = 'ficha';
  delete from sala_interno.tentativas a where a.sala_id = p_sala;
end $$;

-- Fecha as paradas (só com salas_permanentes desligado) e apaga as fechadas há mais dias que o teto. Preguiçosa (as
-- RPCs de entrada chamam, no máximo uma vez a cada 5 minutos) e pelo pg_cron.
create or replace function sala_interno.varrer(p_forcar boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_t  sala_interno.tetos;
  v_id uuid;
begin
  if p_forcar then
    update sala_interno.varredura set em = now() where id;
  else
    update sala_interno.varredura set em = now() where id and em < now() - interval '5 minutes';
    if not found then return; end if;
  end if;
  select * into v_t from sala_interno.tetos t where t.id;
  for v_id in
    update public.salas s set status = 'fechada', fechada_em = now(), fechada_por = 'parada'
    where not v_t.salas_permanentes and s.status = 'aberta' and s.ultima_atividade < now() - make_interval(hours => v_t.horas_parada)
    returning s.id
  loop
    perform sala_interno.ao_fechar(v_id);
  end loop;
  delete from public.salas s where s.status = 'fechada' and s.fechada_em < now() - make_interval(days => v_t.dias_guardada);
  delete from sala_interno.tentativas a where a.em < now() - interval '1 day';
end $$;

-- A porta de toda escrita numa Sala: trava a linha da Sala (as escritas de uma
-- Sala ficam em fila), exige membro e Sala aberta e não parada, e marca a
-- atividade. Quem não é membro recebe "Sala Ausente", nunca "Sala Fechada".
create or replace function sala_interno.abrir(p_sala uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_s     public.salas;
  v_papel text;
begin
  perform sala_interno.conta();
  select * into v_s from public.salas s where s.id = p_sala for update;
  v_papel := sala_interno.papel(p_sala);
  if v_s.id is null or v_papel is null then raise exception 'Sala Ausente'; end if;
  if v_s.status <> 'aberta' or sala_interno.parou(v_s.ultima_atividade) then
    raise exception 'Sala Fechada';
  end if;
  update public.salas s set ultima_atividade = now()
  where s.id = p_sala and s.ultima_atividade < now() - interval '1 minute';
  return v_papel;
end $$;

create or replace function sala_interno.resumo_de(p_sala uuid, p_combatente text)
returns public.sala_resumos language sql stable security definer set search_path = '' as $$
  select r.* from public.sala_resumos r where r.sala_id = p_sala and r.combatente = p_combatente
$$;

-- O combatente como quem chama enxerga: para quem não é Mestre, o Oculto volta
-- nulo, e a RPC responde "Combatente Ausente" igual a um id que não existe. Um
-- erro diferente contaria que o Oculto existe.
create or replace function sala_interno.resumo_visivel(p_sala uuid, p_combatente text, p_papel text)
returns public.sala_resumos language sql stable security definer set search_path = '' as $$
  select r.* from public.sala_resumos r
  where r.sala_id = p_sala and r.combatente = p_combatente
    and (p_papel = 'mestre' or r.tipo = 'personagem' or r.visao <> 'oculta')
$$;

-- Quanto cada conta já pôs no Registro de cada Sala, para o teto por membro não reler o Registro a cada gravação. O orçamento
-- dos Mestres é separado do resto: nenhum jogador ou espectador deixa o Mestre em Registro Cheio.
do $$
begin
  if to_regclass('sala_interno.registro_uso') is null then
    create table if not exists sala_interno.registro_uso (
      sala_id uuid    not null references public.salas (id) on delete cascade,
      conta   uuid    not null,
      mestre  boolean not null,
      chat    integer not null default 0,
      ops     integer not null default 0,
      bytes   bigint  not null default 0,
      primary key (sala_id, conta, mestre)
    );
    insert into sala_interno.registro_uso (sala_id, conta, mestre, chat, ops, bytes)
    select o.sala_id, coalesce(o.autor, '00000000-0000-0000-0000-000000000000'::uuid), o.papel = 'mestre',
      count(*) filter (where o.especie = 'chat'), count(*), sum(octet_length(o.dados::text))
    from public.sala_operacoes o group by 1, 2, 3;
  end if;
end $$;
alter table sala_interno.registro_uso enable row level security;
revoke all on table sala_interno.registro_uso from public, anon, authenticated;

-- Apagar uma linha do Registro procura quem aponta para ela. Sem estes índices, cada uma leria a tabela inteira.
create index if not exists sala_operacoes_responde on public.sala_operacoes (responde) where responde is not null;
create index if not exists sala_operacoes_publica on public.sala_operacoes (publica_id) where publica_id is not null;

-- Os tetos do Registro, num lugar só. Devolve o aviso, ou nulo quando cabe.
create or replace function sala_interno.registro_recusa(p_sala uuid, p_conta uuid, p_mestre boolean, p_especie text, p_bytes bigint)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t    sala_interno.tetos;
  v_eu   sala_interno.registro_uso;
  v_ops  bigint;
  v_soma bigint;
begin
  select * into v_t from sala_interno.tetos t where t.id;
  select coalesce(sum(u.ops), 0), coalesce(sum(u.bytes), 0) into v_ops, v_soma
  from sala_interno.registro_uso u where u.sala_id = p_sala and u.mestre = p_mestre;
  if v_ops >= v_t.operacoes_por_sala or v_soma + p_bytes > v_t.registro_bytes_por_sala then return 'Registro Cheio'; end if;
  if not p_mestre then
    select * into v_eu from sala_interno.registro_uso u where u.sala_id = p_sala and u.conta = p_conta and not u.mestre;
    if p_especie = 'chat' and coalesce(v_eu.chat, 0) >= v_t.chat_por_membro then return 'Limite de Mensagens'; end if;
    if coalesce(v_eu.ops, 0) >= v_t.operacoes_por_membro then return 'Limite de Operações'; end if;
  end if;
  return null;
end $$;

-- A PODA DO REGISTRO (2026-12-28). A Sala permanente encheria os tetos do Registro em alguns meses e pararia de vez. No teto, as
-- linhas mais antigas saem até sobrar 80% dele, e o teto passa a dizer quanto do passado fica. O que NUNCA sai:
--   a linha de menos de um dia (repetir o id devolve o gravado, e quem ficou sem rede ainda a busca), então o teto continua sendo um
--   freio de volume por dia, e a recusa de antes só aparece para quem o enche em 24 horas,
--   o pedido pendente há menos de 30 dias, com o custo e os sinais do uso em aliado de que ele depende, e o que está sendo respondido,
--   a última linha do Registro e a do público: a sequência é o maior mais um, e quem está na Sala só busca acima do que já tem.
-- Com o pedido sai a resposta dele, que perderia o elo. Quem chama já travou a Sala (abrir).
create or replace function sala_interno.podar_registro(p_sala uuid, p_mestre boolean, p_conta uuid, p_recusa text, p_responde uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t     sala_interno.tetos;
  v_velho timestamptz := now() - interval '1 day';
  v_max   bigint;
  v_pub   uuid;
  v_ids   uuid[];
  v_pubs  uuid[];
begin
  -- Sem linha velha de quem encheu, nada a fazer. Barato, porque quem insiste no teto passa por aqui a cada tentativa.
  if not exists (select 1 from public.sala_operacoes o where o.sala_id = p_sala and (o.papel = 'mestre') = p_mestre
      and o.criado_em < v_velho and (o.estado_pedido is distinct from 'pendente' or o.criado_em <= now() - interval '30 days')
      and (p_recusa = 'Registro Cheio' or (o.autor = p_conta and (p_recusa <> 'Limite de Mensagens' or o.especie = 'chat')))) then
    return;
  end if;
  select * into v_t from sala_interno.tetos t where t.id;
  select max(o.seq) into v_max from public.sala_operacoes o where o.sala_id = p_sala;
  select p.id into v_pub from public.sala_operacoes_publicas p where p.sala_id = p_sala order by p.seq desc limit 1;
  with pendentes as materialized (
    select o.operacao_id, o.dados #>> '{entrada,custo,ref}' as custo, o.dados ->> 'grupo' as grupo from public.sala_operacoes o
    where o.sala_id = p_sala and o.especie = 'pedido' and ((o.estado_pedido = 'pendente' and o.criado_em > now() - interval '30 days') or o.id = p_responde)
  ), linhas as (
    select o.id, o.seq, o.autor, o.especie, o.criado_em, o.publica_id,
      row_number() over (order by o.seq desc) as n,
      sum(octet_length(o.dados::text)) over (order by o.seq desc) as soma,
      row_number() over (partition by o.autor order by o.seq desc) as n_autor,
      count(*) filter (where o.especie = 'chat') over (partition by o.autor order by o.seq desc) as n_chat
    from public.sala_operacoes o where o.sala_id = p_sala and (o.papel = 'mestre') = p_mestre
  ), saem as (
    select l.id from linhas l join public.sala_operacoes o on o.id = l.id
    where l.criado_em < v_velho and l.seq < v_max and coalesce(l.publica_id <> v_pub, true)
      and (l.n > v_t.operacoes_por_sala * 0.8 or l.soma > v_t.registro_bytes_por_sala * 0.8
        or (not p_mestre and (l.n_autor > v_t.operacoes_por_membro * 0.8 or (l.especie = 'chat' and l.n_chat > v_t.chat_por_membro * 0.8))))
      and not (o.especie = 'pedido' and exists (select 1 from pendentes x where x.operacao_id = o.operacao_id))
      and not (o.especie = 'rolagem' and exists (select 1 from pendentes x where x.custo = o.operacao_id
        or x.operacao_id = o.dados #>> '{usoEmAliado,pedido}' or x.grupo = o.dados ->> 'grupoDesfeito'))
      and not exists (select 1 from public.sala_operacoes a where a.responde = o.id
        and (a.criado_em >= v_velho or a.seq = v_max or a.publica_id = v_pub))
  )
  select array_agg(z.id), array_agg(z.publica_id) filter (where z.publica_id is not null) into v_ids, v_pubs
  from (select o.id, o.publica_id from public.sala_operacoes o join saem on saem.id = o.id
    union select a.id, a.publica_id from public.sala_operacoes a join saem on saem.id = a.responde) z;
  if v_ids is null then return; end if;
  -- A completa sai antes da pública, senão o elo que se desfaz viraria um update para todo mundo. O tempo real não manda delete.
  delete from public.sala_operacoes o where o.id = any (v_ids);
  delete from public.sala_operacoes_publicas p where p.id = any (v_pubs);
  -- Refeito do que ficou, e não descontado: a linha da conta apagada perdeu o autor, e a conta dela nunca voltaria a baixar.
  delete from sala_interno.registro_uso u where u.sala_id = p_sala;
  insert into sala_interno.registro_uso (sala_id, conta, mestre, chat, ops, bytes)
  select o.sala_id, coalesce(o.autor, '00000000-0000-0000-0000-000000000000'::uuid), o.papel = 'mestre',
    count(*) filter (where o.especie = 'chat'), count(*), sum(octet_length(o.dados::text))
  from public.sala_operacoes o where o.sala_id = p_sala group by 1, 2, 3;
end $$;

-- Grava a operação completa e, se ela pode ser vista, a pública, cada uma com a
-- sua sequência. No teto do Registro, poda o mais antigo antes de recusar. `p_dados` já vem conferido e com o autor do servidor. Quem chama já travou a Sala (abrir).
create or replace function sala_interno.inserir_operacao(
  p_sala uuid, p_conta uuid, p_papel text, p_especie text, p_dados jsonb,
  p_escondida boolean, p_estado_pedido text, p_responde uuid)
returns table (id uuid, seq bigint, publica_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_mestre  boolean := p_papel = 'mestre';
  v_bytes   bigint := octet_length(p_dados::text);
  v_recusa  text;
  v_seq     bigint;
  v_seq_pub bigint;
  v_pub     jsonb;
  v_pub_id  uuid;
  v_id      uuid := gen_random_uuid();
begin
  v_recusa := sala_interno.registro_recusa(p_sala, p_conta, v_mestre, p_especie, v_bytes);
  if v_recusa is not null then
    perform sala_interno.podar_registro(p_sala, v_mestre, p_conta, v_recusa, p_responde);
    v_recusa := sala_interno.registro_recusa(p_sala, p_conta, v_mestre, p_especie, v_bytes);
    if v_recusa is not null then raise exception '%', v_recusa; end if;
  end if;
  insert into sala_interno.registro_uso as u (sala_id, conta, mestre, chat, ops, bytes)
  values (p_sala, p_conta, v_mestre, (p_especie = 'chat')::integer, 1, v_bytes)
  on conflict (sala_id, conta, mestre) do update set chat = u.chat + excluded.chat, ops = u.ops + 1, bytes = u.bytes + excluded.bytes;
  select coalesce(max(o.seq), 0) + 1 into v_seq from public.sala_operacoes o where o.sala_id = p_sala;
  v_pub := sala_interno.publica(p_sala, p_especie, p_dados, p_escondida);
  if v_pub is not null then
    if p_responde is not null then
      v_pub := v_pub || coalesce((select jsonb_build_object('responde', o.publica_id) from public.sala_operacoes o
        where o.id = p_responde and o.publica_id is not null), '{}'::jsonb);
    end if;
    select coalesce(max(p.seq), 0) + 1 into v_seq_pub from public.sala_operacoes_publicas p where p.sala_id = p_sala;
    insert into public.sala_operacoes_publicas (sala_id, seq, especie, publica, estado_pedido)
    values (p_sala, v_seq_pub, p_especie, v_pub, p_estado_pedido)
    returning sala_operacoes_publicas.id into v_pub_id;
  end if;
  insert into public.sala_operacoes (id, sala_id, seq, especie, operacao_id, autor, papel, dados, envolvidos,
    escondida, estado_pedido, responde, publica_id)
  values (v_id, p_sala, v_seq, p_especie, p_dados ->> 'id', p_conta, p_papel, p_dados,
    sala_interno.envolvidos(p_especie, p_dados), p_escondida, p_estado_pedido, p_responde, v_pub_id);
  return query select v_id, v_seq, v_pub_id;
end $$;

-- Gatilho: sobe a versão quando o que alguém pode ler mudou sem evento. O que
-- vem em cascata (pg_trigger_depth > 1: a Sala apagada levando tudo junto) não sobe.
create or replace function sala_interno.subir_versao()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_sala uuid;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op = 'DELETE' then v_sala := old.sala_id; else v_sala := new.sala_id; end if;
  update public.sala_estado e set versao = e.versao + 1, atualizado_em = now() where e.sala_id = v_sala;
  return null;
end $$;

drop trigger if exists sala_resumos_visao on public.sala_resumos;
create trigger sala_resumos_visao after update of visao, dono on public.sala_resumos
  for each row when (old.visao is distinct from new.visao or old.dono is distinct from new.dono)
  execute function sala_interno.subir_versao();
drop trigger if exists sala_resumos_saiu on public.sala_resumos;
create trigger sala_resumos_saiu after delete on public.sala_resumos
  for each row execute function sala_interno.subir_versao();
drop trigger if exists sala_compartilhamentos_mudou on public.sala_compartilhamentos;
create trigger sala_compartilhamentos_mudou after insert or delete on public.sala_compartilhamentos
  for each row execute function sala_interno.subir_versao();
drop trigger if exists sala_membros_mudou on public.sala_membros;
create trigger sala_membros_mudou after update of papel, removido_em on public.sala_membros
  for each row when (old.papel is distinct from new.papel or old.removido_em is distinct from new.removido_em)
  execute function sala_interno.subir_versao();

-- ============================================================================
-- RPCs: ENTRAR, CRIAR E CONTROLAR A SALA
-- ============================================================================

-- O mínimo de uma Sala aberta pelo código: o grupo, se está trancada e o papel
-- de quem pergunta (null se não é membro). Código que não existe, Sala fechada
-- e Sala parada devolvem nada, tudo igual.
create or replace function public.ver_sala(p_codigo text)
returns table (grupo text, trancada boolean, papel text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform sala_interno.conta();
  perform sala_interno.varrer(false);
  return query
    select s.grupo, s.trancada, sala_interno.papel(s.id)
    from public.salas s
    where s.codigo = upper(btrim(coalesce(p_codigo, '')))
      and s.status = 'aberta' and not sala_interno.parou(s.ultima_atividade);
end $$;

-- Cria a Sala com quem chama como Mestre (e dono). A senha vai em bcrypt.
create or replace function public.criar_sala(p_grupo text, p_senha text, p_nome text default 'Encontro')
returns table (sala_id uuid, codigo text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_conta  uuid := sala_interno.conta();
  v_t      sala_interno.tetos;
  v_id     uuid;
  v_codigo text;
  v_nome   text := left(btrim(coalesce(p_nome, '')), 120);
begin
  perform sala_interno.varrer(false);
  if p_grupo is null or p_grupo not in ('site', 'afty', 'eradeouro', 'eclesiastes') then raise exception 'Grupo Desconhecido'; end if;
  perform sala_interno.validar_senha(p_senha);
  if v_nome = '' then v_nome := 'Encontro'; end if;
  select * into v_t from sala_interno.tetos t where t.id;
  -- Duas criações ao mesmo tempo da mesma conta passariam juntas pela contagem.
  perform pg_advisory_xact_lock(hashtextextended('sala_criar:' || v_conta::text, 0));
  -- Limite nulo é sem limite: a comparação dá nulo, e o if não entra.
  if (select count(*) from public.salas s
      where s.dono = v_conta and s.status = 'aberta' and not sala_interno.parou(s.ultima_atividade)) >= sala_interno.limite_de_salas(v_conta) then
    raise exception 'Limite de Salas Abertas';
  end if;
  for i in 1 .. 20 loop
    v_codigo := sala_interno.gerar_codigo();
    begin
      insert into public.salas (codigo, grupo, nome, dono, senha_hash)
      values (v_codigo, p_grupo, v_nome, v_conta, extensions.crypt(p_senha, extensions.gen_salt('bf', 8)))
      returning salas.id into v_id;
      exit;
    exception when unique_violation then
      v_id := null;
    end;
  end loop;
  if v_id is null then raise exception 'Código Indisponível'; end if;
  insert into public.sala_membros (sala_id, conta, papel, nome, avatar)
  select v_id, v_conta, 'mestre', d.nome, d.avatar from sala_interno.descricao(v_conta) as d;
  insert into public.sala_estado (sala_id) values (v_id);
  insert into public.sala_ordem_mestre (sala_id) values (v_id);
  return query select v_id, v_codigo;
end $$;

-- Entra com código e senha. Quem já é membro volta sem senha. Os erros saem em
-- `erro` (e não por exceção) para a senha errada ficar anotada.
create or replace function public.entrar_na_sala(p_codigo text, p_senha text, p_papel text default 'jogador')
returns table (sala_id uuid, papel text, erro text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_conta uuid := sala_interno.conta();
  v_t     sala_interno.tetos;
  v_s     public.salas;
  v_m     public.sala_membros;
  v_papel text := case when p_papel = 'espectador' then 'espectador' else 'jogador' end;
begin
  perform sala_interno.varrer(false);
  select * into v_t from sala_interno.tetos t where t.id;
  select * into v_s from public.salas s
  where s.codigo = upper(btrim(coalesce(p_codigo, ''))) and s.status = 'aberta'
  for update;
  if v_s.id is null or sala_interno.parou(v_s.ultima_atividade) then
    return query select null::uuid, null::text, 'Sala Ausente'::text; return;
  end if;
  select * into v_m from public.sala_membros m where m.sala_id = v_s.id and m.conta = v_conta;
  if v_m.id is not null and v_m.removido_em is null then
    return query select v_s.id, v_m.papel, null::text; return;
  end if;
  if v_m.id is not null then
    return query select null::uuid, null::text, 'Removido da Sala'::text; return;
  end if;
  if v_s.trancada then
    return query select null::uuid, null::text, 'Sala Trancada'::text; return;
  end if;
  if (select count(*) from sala_interno.tentativas a
      where a.sala_id = v_s.id and a.conta = v_conta and a.em > now() - interval '1 hour') >= v_t.tentativas_por_hora
     or (select count(*) from sala_interno.tentativas a
      where a.conta = v_conta and a.em > now() - interval '1 hour') >= 3 * v_t.tentativas_por_hora then
    return query select null::uuid, null::text, 'Muitas Tentativas'::text; return;
  end if;
  if p_senha is null or extensions.crypt(p_senha, v_s.senha_hash) <> v_s.senha_hash then
    insert into sala_interno.tentativas (sala_id, conta) values (v_s.id, v_conta);
    return query select null::uuid, null::text, 'Senha Errada'::text; return;
  end if;
  if (select count(*) from public.sala_membros m where m.sala_id = v_s.id and m.removido_em is null) >= v_t.pessoas_por_sala then
    return query select null::uuid, null::text, 'Sala Cheia'::text; return;
  end if;
  insert into public.sala_membros (sala_id, conta, papel, nome, avatar)
  select v_s.id, v_conta, v_papel, d.nome, d.avatar from sala_interno.descricao(v_conta) as d;
  update public.salas s set ultima_atividade = now() where s.id = v_s.id;
  return query select v_s.id, v_papel, null::text;
end $$;

-- As Salas de quem chama (não removido), com o status de fato (a parada conta
-- como fechada). É por aqui que o ausente no fechamento acha o que falta gravar.
create or replace function public.minhas_salas()
returns table (sala_id uuid, codigo text, grupo text, nome text, papel text, status text, trancada boolean,
  criada_em timestamptz, fechada_em timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_conta uuid := sala_interno.conta();
begin
  perform sala_interno.varrer(false);
  return query
    select s.id, s.codigo, s.grupo, s.nome, m.papel,
      case when s.status = 'aberta' and sala_interno.parou(s.ultima_atividade) then 'fechada' else s.status end,
      s.trancada, s.criada_em, s.fechada_em
    from public.sala_membros m join public.salas s on s.id = m.sala_id
    where m.conta = v_conta and m.removido_em is null
    order by s.criada_em desc;
end $$;

create or replace function public.trocar_senha(p_sala uuid, p_senha text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  perform sala_interno.validar_senha(p_senha);
  update public.salas s set senha_hash = extensions.crypt(p_senha, extensions.gen_salt('bf', 8)) where s.id = p_sala;
end $$;

create or replace function public.trancar(p_sala uuid, p_trancada boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  update public.salas s set trancada = coalesce(p_trancada, true)
  where s.id = p_sala and s.trancada is distinct from coalesce(p_trancada, true);
  if found then
    update public.sala_estado e set versao = e.versao + 1, atualizado_em = now() where e.sala_id = p_sala;
  end if;
end $$;

-- O Mestre remove jogador e espectador. Co-Mestre só quem criou remove. Quem
-- criou ninguém remove. Os combatentes do removido ficam com o Mestre.
create or replace function public.remover_membro(p_sala uuid, p_conta uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.sala_membros;
  v_dono uuid;
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  select s.dono into v_dono from public.salas s where s.id = p_sala;
  select * into v_m from public.sala_membros m where m.sala_id = p_sala and m.conta = p_conta and m.removido_em is null;
  if v_m.id is null then raise exception 'Membro Ausente'; end if;
  if p_conta = v_dono or p_conta = auth.uid() or (v_m.papel = 'mestre' and auth.uid() <> v_dono) then
    raise exception 'Sem Permissão';
  end if;
  update public.sala_membros m set removido_em = now() where m.id = v_m.id;
end $$;

-- Só quem criou promove a co-Mestre (ou rebaixa, com p_ligado false, a jogador).
create or replace function public.promover_mestre(p_sala uuid, p_conta uuid, p_ligado boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.sala_membros;
  v_dono uuid;
begin
  perform sala_interno.abrir(p_sala);
  select s.dono into v_dono from public.salas s where s.id = p_sala;
  if auth.uid() <> v_dono then raise exception 'Sem Permissão'; end if;
  select * into v_m from public.sala_membros m where m.sala_id = p_sala and m.conta = p_conta and m.removido_em is null;
  if v_m.id is null then raise exception 'Membro Ausente'; end if;
  if p_conta = v_dono then raise exception 'Sem Permissão'; end if;
  if coalesce(p_ligado, true) then
    update public.sala_membros m set papel = 'mestre' where m.id = v_m.id and m.papel <> 'mestre';
  else
    update public.sala_membros m set papel = 'jogador' where m.id = v_m.id and m.papel = 'mestre';
  end if;
end $$;

-- Fecha a Sala: o link para, as escritas param, os membros seguem lendo até o prazo.
create or replace function public.fechar_sala(p_sala uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_s public.salas;
begin
  perform sala_interno.conta();
  select * into v_s from public.salas s where s.id = p_sala for update;
  if v_s.id is null or sala_interno.papel(p_sala) is null then raise exception 'Sala Ausente'; end if;
  if not sala_interno.mestre(p_sala) then raise exception 'Sem Permissão'; end if;
  if v_s.status = 'fechada' then return; end if;
  update public.salas s set status = 'fechada', fechada_em = now(), fechada_por = 'mestre' where s.id = p_sala;
  perform sala_interno.ao_fechar(p_sala);
end $$;

-- ============================================================================
-- RPCs: COMBATENTES, RESUMO, FICHA E COMPARTILHAMENTO
-- ============================================================================

-- Põe um combatente na Sala (ou, para o Mestre, atualiza nome e lado de um que já
-- está). O jogador só põe personagem, que fica dele. O Mestre põe qualquer um,
-- com dono escolhido ou sem dono (ele controla). Criatura nasce Oculta, marcador
-- de inimigo também, o de jogador nasce Só Nome (a regra de modelo.js).
create or replace function public.adicionar_combatente(
  p_sala uuid, p_combatente text, p_tipo text, p_nome text,
  p_lado text default null, p_visao text default null, p_dono uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir(p_sala);
  v_conta uuid := auth.uid();
  v_r     public.sala_resumos;
  v_dono  uuid;
  v_lado  text;
  v_visao text;
  v_nome  text := left(btrim(coalesce(p_nome, '')), 120);
  v_teto  integer;
begin
  if v_papel = 'espectador' then raise exception 'Sem Permissão'; end if;
  if p_tipo is null or p_tipo not in ('personagem', 'criatura', 'marcador') then raise exception 'Operação Inválida'; end if;
  if p_combatente is null or p_combatente !~ '^[A-Za-z0-9_:.-]{1,100}$' then raise exception 'Operação Inválida'; end if;
  if v_nome = '' then v_nome := 'Combatente'; end if;
  if p_lado is not null and p_lado not in ('inimigo', 'jogador', 'aliado') then raise exception 'Operação Inválida'; end if;
  if p_visao is not null and p_visao not in ('oculta', 'nome', 'barra', 'aberta') then raise exception 'Operação Inválida'; end if;
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is not null then
    if v_papel = 'mestre' then
      update public.sala_resumos r set nome = v_nome, lado = coalesce(p_lado, r.lado), atualizado_em = now()
      where r.id = v_r.id and (r.nome, r.lado) is distinct from (v_nome, coalesce(p_lado, r.lado));
    elsif v_r.dono is not distinct from v_conta then
      update public.sala_resumos r set nome = v_nome, atualizado_em = now() where r.id = v_r.id and r.nome <> v_nome;
    else
      raise exception 'Combatente Repetido';
    end if;
    return;
  end if;
  select t.combatentes_por_sala into v_teto from sala_interno.tetos t where t.id;
  if (select count(*) from public.sala_resumos r where r.sala_id = p_sala) >= v_teto then
    raise exception 'Combatentes Demais';
  end if;
  if v_papel = 'jogador' then
    if p_tipo <> 'personagem' then raise exception 'Sem Permissão'; end if;
    v_dono := v_conta;
    v_lado := 'jogador';
  else
    if p_dono is not null and not exists (select 1 from public.sala_membros m where m.sala_id = p_sala
        and m.conta = p_dono and m.removido_em is null and m.papel in ('mestre', 'jogador')) then
      raise exception 'Membro Ausente';
    end if;
    v_dono := p_dono;
    v_lado := coalesce(p_lado, case when p_tipo = 'personagem' then 'jogador' else 'inimigo' end);
  end if;
  v_visao := case
    when p_tipo = 'personagem' then null
    when v_papel = 'mestre' and p_visao is not null then p_visao
    when p_tipo = 'criatura' then 'oculta'
    when v_lado = 'inimigo' then 'oculta'
    else 'nome' end;
  insert into public.sala_resumos (sala_id, combatente, tipo, dono, visao, nome, lado)
  values (p_sala, p_combatente, p_tipo, v_dono, v_visao, v_nome, v_lado);
  perform sala_interno.recalcular_ordem(p_sala);
end $$;

-- Tira um combatente (com ficha, sessão e compartilhamentos). O Mestre tira
-- qualquer um, o jogador os dele.
create or replace function public.remover_combatente(p_sala uuid, p_combatente text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir(p_sala);
  v_r     public.sala_resumos := sala_interno.resumo_visivel(p_sala, p_combatente, v_papel);
begin
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if not (v_papel = 'mestre' or (v_papel = 'jogador' and v_r.dono is not distinct from auth.uid())) then raise exception 'Sem Permissão'; end if;
  delete from public.sala_resumos r where r.id = v_r.id;
  perform sala_interno.recalcular_ordem(p_sala);
end $$;

-- O seletor de visão do Mestre. Recorta o resumo e a ordem, e a versão sobe.
create or replace function public.definir_visao(p_sala uuid, p_combatente text, p_visao text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_r public.sala_resumos;
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo = 'personagem' or p_visao is null or p_visao not in ('oculta', 'nome', 'barra', 'aberta') then
    raise exception 'Operação Inválida';
  end if;
  update public.sala_resumos r set visao = p_visao, atualizado_em = now(),
    publico = sala_interno.resumo_por_visao(
      (select c.completo from sala_interno.resumos_completos c where c.resumo_id = r.id), r.tipo, p_visao)
  where r.id = v_r.id and r.visao is distinct from p_visao;
  perform sala_interno.recalcular_ordem(p_sala);
end $$;

-- Quem controla um combatente: um membro (jogador ou Mestre) ou ninguém (o Mestre).
create or replace function public.definir_dono(p_sala uuid, p_combatente text, p_dono uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_r public.sala_resumos;
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo = 'marcador' then raise exception 'Operação Inválida'; end if;
  if p_dono is not null and not exists (select 1 from public.sala_membros m where m.sala_id = p_sala
      and m.conta = p_dono and m.removido_em is null and m.papel in ('mestre', 'jogador')) then
    raise exception 'Membro Ausente';
  end if;
  update public.sala_resumos r set dono = p_dono, atualizado_em = now()
  where r.id = v_r.id and r.dono is distinct from p_dono;
end $$;

-- O dono (ou o Mestre) publica o resumo COMPLETO, já derivado no aparelho dele.
-- O banco guarda o completo longe de todos e publica o corte pela visão.
create or replace function public.publicar_resumo(p_sala uuid, p_combatente text, p_resumo jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_papel    text := sala_interno.abrir(p_sala);
  v_r        public.sala_resumos := sala_interno.resumo_visivel(p_sala, p_combatente, v_papel);
  v_completo jsonb;
  v_publico  jsonb;
begin
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if not (v_papel = 'mestre' or (v_papel = 'jogador' and v_r.dono is not distinct from auth.uid())) then raise exception 'Sem Permissão'; end if;
  if v_r.tipo = 'marcador' then raise exception 'Combatente sem Ficha'; end if;
  if jsonb_typeof(p_resumo) is distinct from 'object' or octet_length(p_resumo::text) > 16384 then
    raise exception 'Operação Inválida';
  end if;
  v_completo := sala_interno.resumo_saneado(p_resumo);
  insert into sala_interno.resumos_completos (resumo_id, completo) values (v_r.id, v_completo)
  on conflict (resumo_id) do update set completo = excluded.completo, atualizado_em = now();
  v_publico := sala_interno.resumo_por_visao(v_completo, v_r.tipo, v_r.visao);
  update public.sala_resumos r set publico = v_publico, atualizado_em = now()
  where r.id = v_r.id and r.publico is distinct from v_publico;
end $$;

-- Grava a ficha ou a sessão de um combatente, com a versão esperada (0 na
-- primeira vez). Versão diferente recusa com "Versão Mudou" e a versão de agora
-- no detalhe: o cliente relê e reaplica. A FICHA é só do dono (ou do Mestre, se
-- não tem dono). A SESSÃO é do dono e dos Mestres.
create or replace function public.gravar_ficha(p_sala uuid, p_combatente text, p_parte text, p_dados jsonb, p_versao bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir(p_sala);
  v_conta  uuid := auth.uid();
  v_r      public.sala_resumos := sala_interno.resumo_visivel(p_sala, p_combatente, v_papel);
  v_id     uuid;
  v_versao bigint;
begin
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo = 'marcador' then raise exception 'Combatente sem Ficha'; end if;
  if p_parte is null or p_parte not in ('ficha', 'sessao') then raise exception 'Operação Inválida'; end if;
  if v_papel = 'espectador'
     or (p_parte = 'ficha' and not (v_r.dono is not distinct from v_conta or (v_r.dono is null and v_papel = 'mestre')))
     or (p_parte = 'sessao' and not (v_r.dono is not distinct from v_conta or v_papel = 'mestre')) then
    raise exception 'Sem Permissão';
  end if;
  if jsonb_typeof(p_dados) is distinct from 'object' then raise exception 'Operação Inválida'; end if;
  if octet_length(p_dados::text) > 1900000 then raise exception 'Ficha Grande Demais'; end if;
  select f.id, f.versao into v_id, v_versao from public.sala_fichas f
  where f.sala_id = p_sala and f.combatente = p_combatente and f.parte = p_parte for update;
  if v_id is null then
    if coalesce(p_versao, 0) <> 0 then raise exception 'Versão Mudou' using detail = '0'; end if;
    insert into public.sala_fichas (sala_id, combatente, parte, dados, versao, atualizado_por)
    values (p_sala, p_combatente, p_parte, p_dados, 1, v_conta);
    return 1;
  end if;
  if p_versao is distinct from v_versao then raise exception 'Versão Mudou' using detail = v_versao::text; end if;
  update public.sala_fichas f set dados = p_dados, versao = v_versao + 1, atualizado_em = now(), atualizado_por = v_conta
  where f.id = v_id;
  return v_versao + 1;
end $$;

-- O jogador abre a ficha inteira de um personagem dele para um colega (ou fecha,
-- com p_ligado false). A versão sobe pelo gatilho.
create or replace function public.compartilhar_ficha(p_sala uuid, p_combatente text, p_para uuid, p_ligado boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_conta uuid;
  v_r     public.sala_resumos;
begin
  perform sala_interno.abrir(p_sala);
  v_conta := auth.uid();
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is null or v_r.tipo <> 'personagem' or v_r.dono is distinct from v_conta then raise exception 'Sem Permissão'; end if;
  if p_para is null or p_para = v_conta or not exists (select 1 from public.sala_membros m
      where m.sala_id = p_sala and m.conta = p_para and m.removido_em is null) then
    raise exception 'Membro Ausente';
  end if;
  if coalesce(p_ligado, true) then
    insert into public.sala_compartilhamentos (sala_id, combatente, para) values (p_sala, p_combatente, p_para)
    on conflict (sala_id, combatente, para) do nothing;
  else
    delete from public.sala_compartilhamentos c where c.sala_id = p_sala and c.combatente = p_combatente and c.para = p_para;
  end if;
end $$;

-- O Mestre grava o estado da luta e a ordem COMPLETA com a vez (null: ninguém).
-- O banco recalcula a ordem que o jogador vê. Nada muda sem mudança.
create or replace function public.gravar_estado(
  p_sala uuid, p_status text, p_rodada integer, p_config jsonb, p_ordem text[], p_vez text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_status is null or p_status not in ('planejando', 'ativo', 'finalizado')
     or p_rodada is null or p_rodada not between 1 and 100000
     or jsonb_typeof(p_config) is distinct from 'object' or octet_length(p_config::text) > 4096
     or p_ordem is null or cardinality(p_ordem) > 500
     or exists (select 1 from unnest(p_ordem) as c where c is null or c !~ '^[A-Za-z0-9_:.-]{1,100}$')
     or (p_vez is not null and p_vez !~ '^[A-Za-z0-9_:.-]{1,100}$') then
    raise exception 'Operação Inválida';
  end if;
  update public.sala_estado e set status = p_status, rodada = p_rodada, config = p_config, atualizado_em = now()
  where e.sala_id = p_sala and (e.status, e.rodada, e.config) is distinct from (p_status, p_rodada, p_config);
  update public.sala_ordem_mestre o set ordem = p_ordem, vez = p_vez, atualizado_em = now()
  where o.sala_id = p_sala and (o.ordem, o.vez) is distinct from (p_ordem, p_vez);
  perform sala_interno.recalcular_ordem(p_sala);
end $$;

-- ============================================================================
-- RPCs: O REGISTRO
-- ============================================================================

-- Grava uma operação (a de encontros/operacoes.js), um pedido, uma rolagem, um
-- chat ou um evento do Mestre. O servidor reescreve o autor, confere a
-- autoridade, calcula os envolvidos e a versão pública. Repetir o mesmo id
-- devolve o que já foi gravado.
-- O retorno ganhou dados e repetido no bloco do modelo 2 (fim do arquivo): sem o drop, a segunda
-- rodada não troca o tipo de retorno.
drop function if exists public.gravar_operacao(uuid, text, jsonb, boolean);
create or replace function public.gravar_operacao(p_sala uuid, p_especie text, p_dados jsonb, p_escondida boolean default false)
returns table (id uuid, seq bigint, publica_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_papel   text := sala_interno.abrir(p_sala);
  v_conta   uuid := auth.uid();
  v_esc     boolean := coalesce(p_escondida, false);
  v_dados   jsonb;
  v_op      text;
  v_alvo    public.sala_resumos;
  v_c       text;
  v_existe  public.sala_operacoes;
begin
  if p_especie is null or p_especie not in ('operacao', 'pedido', 'rolagem', 'chat', 'sistema') then
    raise exception 'Operação Inválida';
  end if;
  if jsonb_typeof(p_dados) is distinct from 'object' then raise exception 'Operação Inválida'; end if;
  if octet_length(p_dados::text) > 131072 then raise exception 'Operação Grande Demais'; end if;
  v_op := p_dados ->> 'id';
  if jsonb_typeof(p_dados -> 'id') is distinct from 'string' or v_op !~ '^[A-Za-z0-9_:.-]{1,120}$' then
    raise exception 'Operação Inválida';
  end if;
  select * into v_existe from public.sala_operacoes o
  where o.sala_id = p_sala and o.operacao_id = v_op and o.especie = p_especie;
  if v_existe.id is not null then
    if v_existe.autor is distinct from v_conta then raise exception 'Operação Repetida'; end if;
    return query select v_existe.id, v_existe.seq, v_existe.publica_id; return;
  end if;
  if v_papel = 'espectador' and p_especie <> 'chat' then raise exception 'Sem Permissão'; end if;
  if v_esc and not (p_especie = 'rolagem' and v_papel = 'mestre') then raise exception 'Sem Permissão'; end if;

  -- O autor é do servidor. O combatente do autor fica, e é conferido abaixo. O
  -- `pedido` do cliente sai: o estado do pedido mora na coluna e nas respostas.
  v_dados := (p_dados - 'pedido') || jsonb_build_object('autor',
    jsonb_build_object('conta', v_conta::text, 'papel', v_papel)
    || case when jsonb_typeof(p_dados #> '{autor,combatente}') = 'string'
         then jsonb_build_object('combatente', p_dados #> '{autor,combatente}') else '{}'::jsonb end);

  if p_especie = 'chat' then
    if jsonb_typeof(v_dados -> 'texto') is distinct from 'string' or btrim(v_dados ->> 'texto') = ''
       or char_length(v_dados ->> 'texto') > 1000 then
      raise exception 'Operação Inválida';
    end if;
  elsif p_especie = 'sistema' then
    if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
    if coalesce(v_dados ->> 'evento', '') not in ('comecar', 'turno', 'rodada', 'encerrar', 'reabrir', 'entrou', 'saiu') then
      raise exception 'Operação Inválida';
    end if;
  elsif p_especie = 'rolagem' then
    if jsonb_typeof(v_dados -> 'rolagem') is distinct from 'object' then raise exception 'Operação Inválida'; end if;
    if v_papel <> 'mestre' and jsonb_typeof(v_dados -> 'combatente') = 'string'
       and sala_interno.dono_de(p_sala, v_dados ->> 'combatente') is distinct from v_conta then
      raise exception 'Sem Permissão';
    end if;
  else
    if jsonb_typeof(v_dados -> 'alvo') is distinct from 'string'
       or coalesce(v_dados ->> 'tipo', '') not in ('dano', 'danoMetade', 'cura', 'gastarPe', 'recuperarPe',
         'descansar', 'alma', 'condicao', 'perdaDeVida', 'sessao', 'desfazer')
       or jsonb_typeof(v_dados -> 'delta') is distinct from 'array' then
      raise exception 'Operação Inválida';
    end if;
    v_alvo := sala_interno.resumo_visivel(p_sala, v_dados ->> 'alvo', v_papel);
    if v_alvo.id is null then raise exception 'Combatente Ausente'; end if;
    if p_especie = 'operacao' then
      -- Direta: o Mestre em qualquer um, o jogador só no que é dele (alvo, o
      -- combatente com que age e quem aplicou).
      if v_papel <> 'mestre' then
        foreach v_c in array sala_interno.envolvidos('operacao', v_dados) loop
          if sala_interno.dono_de(p_sala, v_c) is distinct from v_conta then raise exception 'Sem Permissão'; end if;
        end loop;
      end if;
    else
      -- Pedido: só o jogador, só em alvo que ele enxerga (o Oculto responde
      -- como ausente), agindo com o que é dele.
      if v_papel <> 'jogador' then raise exception 'Sem Permissão'; end if;
      if v_alvo.tipo <> 'personagem' and v_alvo.visao = 'oculta' then raise exception 'Combatente Ausente'; end if;
      foreach v_c in array sala_interno.envolvidos('pedido', v_dados) loop
        if v_c <> v_alvo.combatente and sala_interno.dono_de(p_sala, v_c) is distinct from v_conta then
          raise exception 'Sem Permissão';
        end if;
      end loop;
    end if;
  end if;

  return query select * from sala_interno.inserir_operacao(p_sala, v_conta, v_papel, p_especie, v_dados, v_esc,
    case when p_especie = 'pedido' then 'pendente' end, null);
end $$;

-- Responde um pedido pendente: o Mestre ou o dono do alvo. Ao aceitar, manda a
-- operação medida no aparelho de quem aceita (o id é o do pedido, como em
-- aceitarPedido), e o autor continua sendo quem pediu.
create or replace function public.responder_pedido(p_sala uuid, p_pedido text, p_aceitar boolean, p_operacao jsonb default null)
returns table (id uuid, seq bigint, publica_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_papel text := sala_interno.abrir(p_sala);
  v_conta uuid := auth.uid();
  v_p     public.sala_operacoes;
  v_dados jsonb;
  v_id    uuid;
  v_seq   bigint;
  v_pub   uuid;
begin
  select * into v_p from public.sala_operacoes o
  where o.sala_id = p_sala and o.operacao_id = p_pedido and o.especie = 'pedido' for update;
  if v_p.id is null then raise exception 'Pedido Ausente'; end if;
  if not (v_papel = 'mestre' or (v_papel = 'jogador' and sala_interno.dono_de(p_sala, v_p.dados ->> 'alvo') is not distinct from v_conta)) then
    raise exception 'Pedido Ausente';
  end if;
  if v_p.estado_pedido <> 'pendente' then raise exception 'Pedido Respondido'; end if;
  if coalesce(p_aceitar, false) then
    if jsonb_typeof(p_operacao) is distinct from 'object' or octet_length(p_operacao::text) > 131072
       or p_operacao ->> 'id' is distinct from p_pedido
       or p_operacao ->> 'alvo' is distinct from v_p.dados ->> 'alvo'
       or p_operacao ->> 'tipo' is distinct from v_p.dados ->> 'tipo'
       or jsonb_typeof(p_operacao -> 'delta') is distinct from 'array' then
      raise exception 'Operação Inválida';
    end if;
    v_dados := p_operacao || jsonb_build_object(
      'autor', v_p.dados -> 'autor',
      'pedido', jsonb_build_object('estado', 'aceito',
        'por', jsonb_build_object('conta', v_conta::text, 'papel', v_papel),
        'em', floor(extract(epoch from now()) * 1000)::bigint,
        'pedidoEm', v_p.dados -> 'quando'));
    select r.id, r.seq, r.publica_id into v_id, v_seq, v_pub
    from sala_interno.inserir_operacao(p_sala, v_conta, v_papel, 'operacao', v_dados, false, null, v_p.id) as r;
  end if;
  update public.sala_operacoes o set estado_pedido = case when coalesce(p_aceitar, false) then 'aceito' else 'recusado' end,
    respondido_por = v_conta, respondido_em = now()
  where o.id = v_p.id;
  update public.sala_operacoes_publicas p set estado_pedido = case when coalesce(p_aceitar, false) then 'aceito' else 'recusado' end
  where p.id = v_p.publica_id;
  if v_id is null then
    return query select v_p.id, v_p.seq, v_p.publica_id; return;
  end if;
  return query select v_id, v_seq, v_pub;
end $$;

-- ============================================================================
-- PRIVILÉGIOS
-- ============================================================================

-- Tabelas: ninguém escreve. O authenticated lê (a RLS escolhe as linhas). O
-- senha_hash fica de fora do grant de salas. As do sala_interno, sem grant.
revoke all on table public.salas, public.sala_membros, public.sala_estado, public.sala_ordem_mestre,
  public.sala_resumos, public.sala_fichas, public.sala_compartilhamentos, public.sala_operacoes,
  public.sala_operacoes_publicas from public, anon, authenticated;
grant select (id, codigo, grupo, nome, dono, trancada, status, criada_em, ultima_atividade, fechada_em, fechada_por)
  on public.salas to authenticated;
grant select on public.sala_membros, public.sala_estado, public.sala_ordem_mestre, public.sala_resumos,
  public.sala_fichas, public.sala_compartilhamentos, public.sala_operacoes, public.sala_operacoes_publicas
  to authenticated;
revoke all on all tables in schema sala_interno from public, anon, authenticated;
revoke all on all sequences in schema sala_interno from public, anon, authenticated;

-- Funções: o Postgres dá EXECUTE ao PUBLIC por padrão (e o Supabase ao anon). Os
-- ajudantes das políticas precisam do authenticated, as internas de ninguém, e as
-- RPCs só do authenticated.
revoke all on all functions in schema sala_interno from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'sala_interno'
      and p.proname in ('papel', 'membro', 'mestre', 'dono_de', 'pode_ler_ficha', 'pode_ler_todos', 'topico_de_membro')
  loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('ver_sala', 'criar_sala', 'entrar_na_sala', 'minhas_salas', 'trocar_senha', 'trancar',
        'remover_membro', 'promover_mestre', 'fechar_sala', 'adicionar_combatente', 'remover_combatente',
        'definir_visao', 'definir_dono', 'publicar_resumo', 'gravar_ficha', 'compartilhar_ficha', 'gravar_estado',
        'gravar_operacao', 'responder_pedido')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ============================================================================
-- TEMPO REAL
-- ============================================================================

-- As tabelas da Sala entram na publicação (menos salas, por causa do senha_hash).
-- A publicação passa a mandar só insert e update: nenhum DELETE sai do banco
-- (item 8 do modelo de ameaça). Hoje nada mais do projeto usa o tempo real.
do $$
declare v_t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  begin
    alter publication supabase_realtime set (publish = 'insert, update');
  exception when others then
    raise notice 'Não deu para tirar o DELETE da publicação supabase_realtime (%). Ver o roteiro.', sqlerrm;
  end;
  foreach v_t in array array['sala_membros', 'sala_estado', 'sala_ordem_mestre', 'sala_resumos', 'sala_fichas',
      'sala_compartilhamentos', 'sala_operacoes', 'sala_operacoes_publicas'] loop
    if not exists (select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_t) then
      execute format('alter publication supabase_realtime add table public.%I', v_t);
    end if;
  end loop;
end $$;

-- Presence no canal privado "sala:<id>", só para membro. Broadcast fica sem
-- política (negado no canal privado).
do $$
begin
  if to_regclass('realtime.messages') is null then
    raise notice 'Sem realtime.messages: as políticas de Presence ficaram de fora.';
    return;
  end if;
  begin
    execute 'drop policy if exists "sala: membro le a presenca" on realtime.messages';
    execute 'create policy "sala: membro le a presenca" on realtime.messages for select to authenticated '
      || 'using (extension = ''presence'' and sala_interno.topico_de_membro((select realtime.topic())))';
    execute 'drop policy if exists "sala: membro publica a presenca" on realtime.messages';
    execute 'create policy "sala: membro publica a presenca" on realtime.messages for insert to authenticated '
      || 'with check (extension = ''presence'' and sala_interno.topico_de_membro((select realtime.topic())))';
  exception when others then
    raise notice 'Não deu para criar as políticas de Presence (%). Ver o roteiro.', sqlerrm;
  end;
end $$;

-- ============================================================================
-- PG_CRON (se o projeto tiver): varre a cada 15 minutos. Sem ele, as RPCs de
-- entrada varrem sozinhas (no máximo a cada 5 minutos).
-- ============================================================================

do $$
begin
  begin
    create extension if not exists pg_cron with schema pg_catalog;
  exception when others then
    raise notice 'pg_cron indisponível (%): a varredura fica só nas RPCs.', sqlerrm;
    return;
  end;
  perform cron.unschedule(j.jobid) from cron.job j where j.jobname = 'sala_varrer';
  perform cron.schedule('sala_varrer', '*/15 * * * *', 'select sala_interno.varrer(true)');
end $$;

commit;

-- ============================================================================
-- VTT DOS ENCONTROS: O MODELO 2 DA SALA (T-28, 2026-12-08)
-- Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.6 a 2.8, 4.3, 4.4 (C-15, C-17, C-18)
-- e 4.9. Bloco ADITIVO e idempotente: roda inteiro de novo sem erro, e com os
-- interruptores no padrão nada muda para quem usa a Sala hoje (modelo 1 nas
-- Salas novas, mapa desligado). Prova: supabase/prova-vtt-pglite.mjs.
--
-- O que entra: o lance com versão (gravar_encontro), a matriz de leitura da
-- seção 2.8 nas políticas, o marcador com Vida no resumo, a entrada e a saída
-- do próprio personagem (trazer_personagem, retirar_personagem), o fechamento
-- por qualquer Mestre com recuperação pelo criador, as épocas, os quatro
-- interruptores, o mapa, a delegação, o projetor, a mídia e o Broadcast com
-- época (public.emitir).
--
-- ROTEIRO DO AUTOR (T-29), no SQL Editor do Supabase, depois de colar:
--  1. Rodar o salas.sql inteiro duas vezes. As duas terminam sem erro. Os
--     avisos (notice) de Realtime ausente NÃO podem aparecer no
--     projeto de verdade: se aparecerem, parar e avisar.
--  2. Conferir que nada mudou para o modelo 1:
--       select modelo_maximo_salas_novas, vtt_mapa from sala_interno.tetos;   -- 1 e false
--       select count(*) from public.salas where modelo = 2;                   -- 0
--  3. Conferir as políticas e que o SQL da Sala não provisionou Supabase Storage (D-04):
--       select id from storage.buckets where id = 'sala-midia';               -- 0 linhas
--       select policyname from pg_policies where schemaname = 'storage'
--         and policyname like 'sala-midia%';                                  -- 0 linhas
--       select policyname from pg_policies where schemaname = 'realtime';     -- inclui "sala: le o topico com epoca"
--  4. O que o PGlite não prova, para conferir com duas contas de teste e o
--     modelo 2 ligado só numa janela de teste (e desligado no fim):
--     a. Tópico com época: o co-Mestre assina sala:<id>:mestres:<época>,
--        é rebaixado, e o Mestre que fica manda um ping por emitir. O rebaixado
--        NÃO recebe (o envio vai ao tópico da época nova). A autorização dele
--        no tópico velho fica guardada até o JWT renovar, por isso o envio
--        nunca vai ao tópico velho.
--     b. Envio direto de Broadcast a um tópico com época, pelo cliente,
--        recusado (não há política de insert para eles).
--     c. postgres_changes de sala_vista_tokens: o jogador recebe só as próprias
--        linhas. sala_cenas acima de 1 MB não chega pelo tempo real (limite do
--        postgres_changes): o cliente relê pela versão canônica.
--  5. Para ligar o modelo 2 (só quando a liberação, T-52, mandar):
--       update sala_interno.tetos set modelo_maximo_salas_novas = 2;
--       update sala_interno.tetos set vtt_mapa = true;
--     Para voltar: os dois de volta (1 e false). Sala do modelo 2 aberta
--     continua no modelo 2 até fechar.
--  6. Aceite da mídia (D-04, T-33): no R2 privado, conferir WebP e a cota de
--     40 MB por Sala, leitura de bloco apenas com concessão no modo Estrito,
--     revogação após Esconder no Mapa ou remover o membro, e exclusão pela fila
--     após recuperação ou fim da janela de 14 dias, mesmo sem o criador.
--  7. Perda de acesso (T-68, 2026-12-22): o roteiro com três contas está no
--     cabeçalho de supabase/prova-acesso-pglite.mjs.
-- ============================================================================
begin;

-- ----------------------------------------------------------------------------
-- INTERRUPTORES (linhas de sala_interno.tetos, mudadas pelo autor sem deploy).
-- O padrão deixa tudo como hoje: modelo 1 nas Salas novas e o mapa desligado.
--   update sala_interno.tetos set modelo_maximo_salas_novas = 2;
--   update sala_interno.tetos set vtt_mapa = true;
-- ----------------------------------------------------------------------------

alter table sala_interno.tetos
  add column if not exists modelo_maximo_salas_novas integer not null default 1,
  add column if not exists vtt_mapa boolean not null default false,
  add column if not exists versao_minima_cliente integer not null default 0,
  add column if not exists versao_minima_projetor integer not null default 1;
alter table sala_interno.tetos
  drop constraint if exists tetos_vtt,
  add constraint tetos_vtt check (modelo_maximo_salas_novas in (1, 2) and versao_minima_cliente >= 0
    and versao_minima_projetor >= 1);

-- ----------------------------------------------------------------------------
-- COLUNAS NOVAS: o modelo da Sala (nunca muda depois de criada), a recuperação
-- do Encontro pelo criador e as épocas (a perda de acesso vale em toda leitura).
-- ----------------------------------------------------------------------------

alter table public.salas
  add column if not exists modelo smallint not null default 1,
  add column if not exists recuperada_em timestamptz,
  add column if not exists epoca_mestres bigint not null default 1,
  add column if not exists epoca_todos bigint not null default 1;
alter table public.salas
  drop constraint if exists salas_modelo,
  add constraint salas_modelo check (modelo in (1, 2));
alter table public.sala_membros add column if not exists epoca_vista bigint not null default 1;
-- T-68 (2026-12-22): { conta: a época em que a memória de exploração dela recomeçou }. Só muda quando a conta perde o DIREITO de
-- ver, por inteiro ou só o que via pelos outros. O projetor lê a memória em sala_memorias. A marca serve à Prévia de Jogador e ao
-- projetor de build anterior, que esquece tudo. Quem só deixou o LUGAR ganha época nova e fica com o mapa que já explorou (ver nova_epoca). Mora na tabela que só os
-- Mestres leem: na linha do membro ela contaria a todos que alguém perdeu um controle que não aparece para eles.
alter table public.sala_ordem_mestre add column if not exists memorias jsonb not null default '{}'::jsonb;

create or replace function sala_interno.modelo_fixo()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.modelo is distinct from old.modelo then raise exception 'Modelo Errado'; end if;
  return new;
end $$;
drop trigger if exists salas_modelo_fixo on public.salas;
create trigger salas_modelo_fixo before update of modelo on public.salas
  for each row execute function sala_interno.modelo_fixo();

-- ----------------------------------------------------------------------------
-- TABELAS DO MODELO 2. Todas com RLS, sem grant de escrita, gravadas só por
-- RPC. As públicas entram na publicação com insert e update (nunca delete):
-- sair da vista é update com posição nula, nunca apagar a linha.
-- ----------------------------------------------------------------------------

-- O Encontro no banco, sem fichas e sem sessões. Grava só pelo lance. Só Mestres leem.
create table if not exists public.sala_encontro (
  sala_id           uuid        primary key references public.salas (id) on delete cascade,
  documento         jsonb       not null,
  regras            jsonb       not null default '{"modo": "naVez", "excecoes": {}}'::jsonb,
  versao            bigint      not null default 1,
  finalizado_em     timestamptz,
  finalizado_por    text,
  encerrar_pendente boolean     not null default false,
  atualizado_por    uuid,
  atualizado_em     timestamptz not null default now(),
  constraint sala_encontro_documento check (jsonb_typeof(documento) = 'object' and octet_length(documento::text) <= 524288),
  constraint sala_encontro_regras check (jsonb_typeof(regras) = 'object' and octet_length(regras::text) <= 16384),
  constraint sala_encontro_finalizado check (finalizado_por is null or finalizado_por in ('lance', 'fechar', 'varredura'))
);

-- A cena canônica, com a camada do Mestre dentro. Só Mestres leem.
create table if not exists public.sala_cenas (
  id             uuid        primary key default gen_random_uuid(),
  sala_id        uuid        not null references public.salas (id) on delete cascade,
  cena_id        text        not null,
  dados          jsonb       not null,
  versao         bigint      not null default 1,
  atualizado_por uuid,
  atualizado_em  timestamptz not null default now(),
  constraint sala_cenas_unica unique (sala_id, cena_id),
  constraint sala_cenas_id check (cena_id ~ '^[A-Za-z0-9_-]{1,100}$'),
  constraint sala_cenas_dados check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 1900000)
);

-- Paredes e portas de cada bloco de 512 px da Versão para Jogadores. A porta
-- secreta vai escrita como parede. Lê quem tem a concessão do bloco.
create table if not exists public.sala_cena_blocos (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null,
  cena_id       text        not null,
  piso          text        not null,
  bloco         integer     not null,
  segmentos     jsonb       not null,
  atualizado_em timestamptz not null default now(),
  constraint sala_cena_blocos_unico unique (sala_id, cena_id, piso, bloco),
  constraint sala_cena_blocos_cena foreign key (sala_id, cena_id)
    references public.sala_cenas (sala_id, cena_id) on delete cascade,
  constraint sala_cena_blocos_bloco check (bloco between 0 and 63),
  constraint sala_cena_blocos_tamanho check (jsonb_typeof(segmentos) = 'object' and octet_length(segmentos::text) <= 262144)
);

-- A posição canônica de cada token. Sem cena é a bandeja. Só Mestres leem.
create table if not exists public.sala_tokens (
  id             uuid        primary key default gen_random_uuid(),
  sala_id        uuid        not null,
  combatente     text        not null,
  cena_id        text,
  piso           text,
  x              numeric,
  y              numeric,
  elevacao       numeric     not null default 0,
  escondido      boolean     not null default false,
  versao         bigint      not null default 1,
  atualizado_por uuid,
  atualizado_em  timestamptz not null default now(),
  constraint sala_tokens_unico unique (sala_id, combatente),
  constraint sala_tokens_combatente foreign key (sala_id, combatente)
    references public.sala_resumos (sala_id, combatente) on delete cascade,
  constraint sala_tokens_posicao check ((cena_id is null) = (piso is null) and (cena_id is null) = (x is null)
    and (x is null) = (y is null))
);

-- A névoa de cada cena e piso. Só Mestres leem.
create table if not exists public.sala_nevoa (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null,
  cena_id       text        not null,
  piso          text        not null,
  dados         jsonb       not null,
  versao        bigint      not null default 1,
  atualizado_em timestamptz not null default now(),
  constraint sala_nevoa_unica unique (sala_id, cena_id, piso),
  constraint sala_nevoa_cena foreign key (sala_id, cena_id)
    references public.sala_cenas (sala_id, cena_id) on delete cascade,
  constraint sala_nevoa_tamanho check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 262144)
);

-- A vista de cada participante (seção 4.9). Cada linha leva a época da conta em
-- que foi gravada, e a conta lê só a própria linha da época atual. A linha de
-- vista de um token nunca é apagada: sair da vista é x e y nulos.
create table if not exists public.sala_vista_tokens (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null references public.salas (id) on delete cascade,
  conta         uuid        not null references auth.users (id) on delete cascade,
  combatente    text        not null,
  cena_id       text,
  piso          text,
  x             numeric,
  y             numeric,
  elevacao      numeric,
  nome          text,
  barra         text,
  retrato       text,
  epoca         bigint      not null,
  atualizado_em timestamptz not null default now(),
  constraint sala_vista_tokens_unico unique (sala_id, conta, combatente),
  constraint sala_vista_tokens_nome check (nome is null or char_length(nome) <= 120),
  constraint sala_vista_tokens_barra check (barra is null or char_length(barra) <= 20),
  constraint sala_vista_tokens_retrato check (retrato is null or retrato ~ '^[0-9a-f]{64}$')
);
create index if not exists sala_vista_tokens_por_conta on public.sala_vista_tokens (sala_id, conta, epoca);
-- T-32 (2026-12-21): versao é a do token em sala_tokens, posta SÓ pelo servidor e
-- SÓ na linha de quem controla (o p_versao de mover_token e pedir_movimento).
-- Nula nas outras. lado é o lado da pegada em quadrados, vindo do projetor.
alter table public.sala_vista_tokens add column if not exists versao bigint;
alter table public.sala_vista_tokens add column if not exists lado numeric check (lado is null or (lado > 0 and lado <= 64));

create table if not exists public.sala_vista_area (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null references public.salas (id) on delete cascade,
  conta         uuid        not null references auth.users (id) on delete cascade,
  cena_id       text        not null,
  piso          text        not null,
  area          jsonb,
  epoca         bigint      not null,
  atualizado_em timestamptz not null default now(),
  constraint sala_vista_area_unica unique (sala_id, conta, cena_id, piso),
  constraint sala_vista_area_tamanho check (area is null or (jsonb_typeof(area) = 'object'
    and octet_length(coalesce(area -> 'poligono', 'null'::jsonb)::text) <= 16384
    and octet_length(coalesce(area -> 'memoria', 'null'::jsonb)::text) <= 32768
    and octet_length(coalesce(area -> 'elementos', 'null'::jsonb)::text) <= 131072))
);

-- O que cada conta já explorou, por cena e piso (A11 e A33, 2026-12-22). Só Mestres leem, e só gravar_vistas escreve: quem assume
-- o projetor continua do mapa que o outro aparelho deixou. A área da conta não serve para isso, porque sai a cada época nova e
-- fica nula no piso em que a conta não está. memoria e portas são tudo o que ela lembra. propria é { memoria, portas } do que ela
-- viu com os próprios personagens, e é o que sobra quando acaba a delegação ou a Visão Compartilhada. Nula, não se sabe, e então
-- ela esquece tudo. Fica fora do tempo real.
create table if not exists public.sala_memorias (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null references public.salas (id) on delete cascade,
  conta         uuid        not null references auth.users (id) on delete cascade,
  cena_id       text        not null,
  piso          text        not null,
  memoria       jsonb,
  portas        jsonb       not null default '[]'::jsonb,
  propria       jsonb,
  atualizado_em timestamptz not null default now(),
  constraint sala_memorias_unica unique (sala_id, conta, cena_id, piso),
  constraint sala_memorias_cena foreign key (sala_id, cena_id)
    references public.sala_cenas (sala_id, cena_id) on delete cascade,
  constraint sala_memorias_tamanho check (octet_length(coalesce(memoria, 'null'::jsonb)::text) <= 32768
    and jsonb_typeof(portas) = 'array' and octet_length(portas::text) <= 131072
    and (propria is null or (jsonb_typeof(propria) = 'object' and octet_length(propria::text) <= 163840)))
);
-- As Salas abertas antes da tabela: o que a área de agora lembra entra como memória, sem dizer por quem foi visto.
insert into public.sala_memorias (sala_id, conta, cena_id, piso, memoria, portas)
select a.sala_id, a.conta, a.cena_id, a.piso, a.area -> 'memoria',
  case when jsonb_typeof(a.area #> '{elementos,portas}') = 'array' then a.area #> '{elementos,portas}' else '[]'::jsonb end
from public.sala_vista_area a
join public.sala_membros m on m.sala_id = a.sala_id and m.conta = a.conta and m.epoca_vista = a.epoca and m.papel <> 'mestre'
  and m.removido_em is null
join public.sala_cenas c on c.sala_id = a.sala_id and c.cena_id = a.cena_id
where jsonb_typeof(a.area -> 'memoria') = 'object'
on conflict (sala_id, conta, cena_id, piso) do nothing;

create table if not exists public.sala_acesso_blocos (
  id        uuid        primary key default gen_random_uuid(),
  sala_id   uuid        not null references public.salas (id) on delete cascade,
  conta     uuid        not null references auth.users (id) on delete cascade,
  cena_id   text        not null,
  piso      text        not null,
  bloco     integer     not null,
  epoca     bigint      not null,
  criado_em timestamptz not null default now(),
  constraint sala_acesso_blocos_unico unique (sala_id, conta, cena_id, piso, bloco),
  constraint sala_acesso_blocos_bloco check (bloco between 0 and 63)
);

-- O mandato do projetor (seção 4.9). Só Mestres leem.
create table if not exists public.sala_projetor (
  sala_id          uuid        primary key references public.salas (id) on delete cascade,
  aparelho         text        not null,
  conta            uuid        not null,
  versao_algoritmo integer     not null,
  vence_em         timestamptz not null,
  atualizado_em    timestamptz not null default now()
);

-- Desenhos e notas de jogador. Apagar é marcar.
create table if not exists public.sala_desenhos (
  id            uuid        primary key default gen_random_uuid(),
  sala_id       uuid        not null references public.salas (id) on delete cascade,
  desenho_id    text        not null,
  autor         uuid,
  cena_id       text        not null,
  piso          text        not null,
  camada        text        not null default 'publica',
  dados         jsonb       not null,
  publico       jsonb       not null default '"todos"'::jsonb,
  apagado       boolean     not null default false,
  versao        bigint      not null default 1,
  atualizado_em timestamptz not null default now(),
  constraint sala_desenhos_unico unique (sala_id, desenho_id),
  constraint sala_desenhos_id check (desenho_id ~ '^[A-Za-z0-9_:.-]{1,100}$'),
  constraint sala_desenhos_camada check (camada in ('publica', 'mestre')),
  constraint sala_desenhos_dados check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 32768),
  constraint sala_desenhos_publico check (jsonb_typeof(publico) in ('string', 'array'))
);

create table if not exists public.sala_materiais (
  id             uuid        primary key default gen_random_uuid(),
  sala_id        uuid        not null references public.salas (id) on delete cascade,
  material_id    text        not null,
  dados          jsonb       not null,
  publico        jsonb       not null default '[]'::jsonb,
  atualizado_por uuid,
  atualizado_em  timestamptz not null default now(),
  constraint sala_materiais_unico unique (sala_id, material_id),
  constraint sala_materiais_id check (material_id ~ '^[A-Za-z0-9_:.-]{1,100}$'),
  constraint sala_materiais_dados check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 65536),
  constraint sala_materiais_publico check (publico = '"todos"'::jsonb or jsonb_typeof(publico) = 'array')
);

-- Extensões: manifesto e conteúdo público lidos pelos membros (das ativas). O
-- conteúdo do Mestre mora na tabela irmã, que só os Mestres leem.
create table if not exists public.sala_extensoes (
  id               uuid        primary key default gen_random_uuid(),
  sala_id          uuid        not null references public.salas (id) on delete cascade,
  extensao_id      text        not null,
  manifesto        jsonb       not null,
  conteudo_publico jsonb       not null default '{}'::jsonb,
  ativa            boolean     not null default true,
  atualizado_por   uuid,
  atualizado_em    timestamptz not null default now(),
  constraint sala_extensoes_unica unique (sala_id, extensao_id),
  constraint sala_extensoes_id check (extensao_id ~ '^[A-Za-z0-9_.-]{1,64}$'),
  constraint sala_extensoes_tamanho check (jsonb_typeof(manifesto) = 'object' and jsonb_typeof(conteudo_publico) = 'object'
    and octet_length(manifesto::text) + octet_length(conteudo_publico::text) <= 262144)
);

create table if not exists public.sala_extensoes_mestre (
  extensao        uuid        primary key references public.sala_extensoes (id) on delete cascade,
  sala_id         uuid        not null references public.salas (id) on delete cascade,
  conteudo_mestre jsonb       not null default '{}'::jsonb,
  atualizado_em   timestamptz not null default now(),
  constraint sala_extensoes_mestre_tamanho check (jsonb_typeof(conteudo_mestre) = 'object'
    and octet_length(conteudo_mestre::text) <= 262144)
);

-- Delegação (C-11). Uma ativa por combatente. A encerrada fica, para o Registro.
create table if not exists public.sala_delegacoes (
  id           uuid        primary key default gen_random_uuid(),
  sala_id      uuid        not null references public.salas (id) on delete cascade,
  combatente   text        not null,
  de           uuid        not null,
  para         uuid        not null,
  escopo       text        not null,
  ate          text        not null,
  desde_rodada integer     not null,
  desde_vez    text, -- sempre nula desde a T-32: a vez da concessão mora em sala_interno.delegacoes_vez
  intervencao  boolean     not null default false,
  op_id        text,
  criada_em    timestamptz not null default now(),
  encerrada_em timestamptz,
  motivo       text,
  constraint sala_delegacoes_escopo check (escopo in ('mover', 'moverEAgir')),
  constraint sala_delegacoes_ate check (ate in ('fimDoTurno', 'fimDaRodada', 'fimDoEncontro', 'revogar')),
  constraint sala_delegacoes_motivo check ((encerrada_em is null) = (motivo is null)
    and (motivo is null or motivo in ('retomada', 'revogada', 'devolvida', 'expirada')))
);
create unique index if not exists sala_delegacoes_uma_ativa on public.sala_delegacoes (sala_id, combatente)
  where encerrada_em is null;

-- Com Aprovação: o pedido guarda a versão do token e o caminho, sem mover.
create table if not exists public.sala_pedidos_movimento (
  id             uuid        primary key default gen_random_uuid(),
  sala_id        uuid        not null references public.salas (id) on delete cascade,
  pedido_id      text        not null,
  combatente     text        not null,
  autor          uuid        not null,
  versao_token   bigint      not null,
  para           jsonb       not null,
  caminho        jsonb,
  estado         text        not null default 'pendente',
  motivo         text,
  respondido_por uuid,
  respondido_em  timestamptz,
  criado_em      timestamptz not null default now(),
  constraint sala_pedidos_movimento_unico unique (sala_id, pedido_id),
  constraint sala_pedidos_movimento_estado check (estado in ('pendente', 'aceito', 'recusado', 'desatualizado'))
);
alter table public.sala_pedidos_movimento add column if not exists custo_m numeric;
create unique index if not exists sala_pedidos_movimento_um_aberto on public.sala_pedidos_movimento (sala_id, combatente)
  where estado = 'pendente';

-- A trilha (C-09), só de acréscimo. O público é gravado no movimento e nunca recalculado.
create table if not exists public.sala_movimentos (
  id           uuid        primary key default gen_random_uuid(),
  sala_id      uuid        not null references public.salas (id) on delete cascade,
  op_id        text        not null,
  combatente   text        not null,
  autor        uuid,
  aprovado_por uuid,
  de           jsonb       not null,
  para         jsonb       not null,
  caminho      jsonb,
  custo_m      numeric,
  modo         text,
  publico      uuid[]      not null default '{}',
  desfeito     boolean     not null default false,
  em           timestamptz not null default now(),
  constraint sala_movimentos_unico unique (sala_id, op_id)
);
create index if not exists sala_movimentos_por_sala on public.sala_movimentos (sala_id, em);

-- Metadados da mídia da Sala no R2 (D-04). Só Mestres leem a tabela.
create table if not exists public.sala_midia (
  id         uuid        primary key default gen_random_uuid(),
  sala_id    uuid        not null references public.salas (id) on delete cascade,
  sha256     text        not null,
  tipo       text        not null,
  bytes      bigint      not null,
  caminho    text        not null,
  largura    integer,
  altura     integer,
  criado_por uuid,
  criado_em  timestamptz not null default now(),
  constraint sala_midia_unica unique (sala_id, caminho),
  constraint sala_midia_sha check (sha256 ~ '^[0-9a-f]{64}$'),
  constraint sala_midia_tipo check (tipo in ('image/webp', 'image/png', 'image/jpeg')),
  constraint sala_midia_bytes check (bytes between 1 and 41943040)
);

-- Internas, sem grant nenhum.
-- O opId de cada lance (e de trazer e retirar personagem), com o resultado gravado.
create table if not exists sala_interno.lances (
  sala_id           uuid        not null references public.salas (id) on delete cascade,
  op_id             text        not null,
  versao_resultante bigint      not null,
  conta             uuid,
  rpc               text        not null,
  resultado         jsonb       not null,
  em                timestamptz not null default now(),
  primary key (sala_id, op_id)
);

-- O segredo do Apelido Opaco, devolvido só a Mestres.
create table if not exists sala_interno.segredos (
  sala_id   uuid        primary key references public.salas (id) on delete cascade,
  segredo   text        not null,
  criado_em timestamptz not null default now()
);

-- A versão canônica, que sobe em toda mudança de dado canônico e acorda o projetor.
create table if not exists sala_interno.canonico (
  sala_id uuid   primary key references public.salas (id) on delete cascade,
  versao  bigint not null default 1
);

-- A vez em que cada delegação foi concedida. Desde 2026-12-22 (A5) a expiração do Fim do Turno não a usa mais. Fora da linha que o dono e o delegado leem:
-- a vez pode ser de uma criatura Oculta (T-34, T-32). A linha antiga entrega a dela aqui e fica nula.
create table if not exists sala_interno.delegacoes_vez (
  delegacao uuid primary key references public.sala_delegacoes (id) on delete cascade,
  vez       text not null
);
insert into sala_interno.delegacoes_vez (delegacao, vez)
select d.id, d.desde_vez from public.sala_delegacoes d where d.desde_vez is not null
on conflict (delegacao) do nothing;
update public.sala_delegacoes d set desde_vez = null where d.desde_vez is not null;

-- O op_id das RPCs do mapa, da delegação e da mídia: repetir devolve o gravado.
create table if not exists sala_interno.ops (
  sala_id   uuid        not null references public.salas (id) on delete cascade,
  op_id     text        not null,
  rpc       text        not null,
  conta     uuid,
  resultado jsonb       not null,
  em        timestamptz not null default now(),
  primary key (sala_id, op_id)
);
create index if not exists ops_por_sala on sala_interno.ops (sala_id, em);

-- Os eventos canônicos de cada lance, com o id da regra de T-03 (<opId>:<tipo>:<posição>).
create table if not exists sala_interno.eventos (
  sala_id   uuid        not null references public.salas (id) on delete cascade,
  evento_id text        not null,
  op_id     text        not null,
  tipo      text        not null,
  posicao   integer     not null,
  dados     jsonb       not null default '{}'::jsonb,
  conta     uuid,
  em        timestamptz not null default now(),
  primary key (sala_id, evento_id)
);

-- A execução de macro (<origem>#<macro>@<versão>), com o evento canônico de origem.
create table if not exists sala_interno.execucoes (
  sala_id      uuid        not null references public.salas (id) on delete cascade,
  execucao     text        not null,
  origem       text        not null,
  evento_id    text,
  macro_id     text        not null,
  macro_versao integer     not null,
  conta        uuid,
  em           timestamptz not null default now(),
  primary key (sala_id, execucao)
);

-- Os segmentos canônicos de cada piso, em centésimos de px (bigint), para o
-- teste de cruzamento de mover_token e responder_movimento.
create table if not exists sala_interno.segmentos (
  sala_id      uuid    not null,
  cena_id      text    not null,
  piso         text    not null,
  elemento     text    not null,
  elemento_id  text    not null,
  tipo         text,
  estado       text,
  secreta      boolean not null default false,
  bloqueia_mov boolean not null,
  x1           bigint  not null,
  y1           bigint  not null,
  x2           bigint  not null,
  y2           bigint  not null,
  primary key (sala_id, cena_id, piso, elemento, elemento_id),
  constraint segmentos_cena foreign key (sala_id, cena_id)
    references public.sala_cenas (sala_id, cena_id) on delete cascade,
  constraint segmentos_elemento check (elemento in ('parede', 'porta'))
);

-- A fila de apagamento da mídia. SEM chave estrangeira com salas: a entrada
-- precisa sobreviver à Sala apagada em cascata. Quem apaga é T-33.
create table if not exists sala_interno.fila_apagar_midia (
  id        bigint      generated always as identity primary key,
  sala_id   uuid        not null,
  dono      uuid,
  caminho   text        not null,
  tipo      text        not null,
  motivo    text        not null,
  criado_em timestamptz not null default now(),
  feito_em  timestamptz,
  constraint fila_apagar_midia_unica unique (sala_id, caminho),
  constraint fila_apagar_midia_tipo check (tipo in ('arquivo', 'prefixo')),
  constraint fila_apagar_midia_motivo check (motivo in ('recuperada', 'janela'))
);

-- O QUE PODE ESTAR NO R2 (trava de custo, 2026-12-23). Uma linha por caminho, com o MAIOR tamanho já autorizado nele
-- (midia_pode_enviar, em sala-midia.sql). Encolher o registro não baixa a conta, porque o arquivo grande pode seguir lá. A
-- linha só sai quando a faxina confirma que apagou (midia_fila_concluir). Contar a mais é seguro, contar a menos não. SEM chave
-- estrangeira: precisa sobreviver à Sala e à conta. `dono` é a conta dona da Sala, mesmo com um co-Mestre enviando.
-- A tabela nasce uma vez só, com o que já tinha sido registrado e não saiu, e com a cota cheia da Sala que já sumiu e segue na fila.
do $$
begin
  if to_regclass('sala_interno.midia_no_r2') is null then
    create table if not exists sala_interno.midia_no_r2 (
      caminho       text        primary key,
      sala_id       uuid        not null,
      dono          uuid        not null,
      bytes         bigint      not null,
      autorizado_em timestamptz not null default now(),
      constraint midia_no_r2_bytes check (bytes > 0)
    );
    create index midia_no_r2_por_sala on sala_interno.midia_no_r2 (sala_id) include (bytes);
    create index midia_no_r2_por_dono on sala_interno.midia_no_r2 (dono) include (bytes);
    insert into sala_interno.midia_no_r2 (caminho, sala_id, dono, bytes)
    select m.caminho, m.sala_id, s.dono, m.bytes
    from public.sala_midia m join public.salas s on s.id = m.sala_id
    where m.tipo = 'image/webp' and not exists (select 1 from sala_interno.fila_apagar_midia f
      where f.sala_id = m.sala_id and f.tipo = 'prefixo' and f.feito_em is not null);
    insert into sala_interno.midia_no_r2 (caminho, sala_id, dono, bytes)
    select f.caminho, f.sala_id, coalesce(f.dono, f.sala_id), 41943040
    from sala_interno.fila_apagar_midia f
    where f.tipo = 'prefixo' and f.feito_em is null and not exists (select 1 from public.salas s where s.id = f.sala_id)
      and exists (select 1 from sala_interno.fila_apagar_midia a where a.sala_id = f.sala_id and a.tipo = 'arquivo');
  end if;
end $$;

-- A linha ÚNICA que todo envio trava (midia_pode_enviar) e a faxina também: a soma do que pode estar no R2 e os envios do dia
-- (UTC). Rodar este arquivo de novo refaz a soma.
create table if not exists sala_interno.midia_uso (
  id     boolean primary key default true,
  bytes  bigint  not null default 0,
  dia    date    not null default (now() at time zone 'utc')::date,
  envios integer not null default 0,
  constraint midia_uso_uma_linha check (id)
);
insert into sala_interno.midia_uso (id) values (true) on conflict (id) do nothing;
do $$
begin
  perform 1 from sala_interno.midia_uso u where u.id for update;
  update sala_interno.midia_uso u set bytes = (select coalesce(sum(r.bytes), 0) from sala_interno.midia_no_r2 r) where u.id;
end $$;

-- Os envios no dia das Salas de cada dono (co-Mestre conta no dono). O primeiro envio de um dia novo apaga os dias de antes.
create table if not exists sala_interno.midia_envios (
  dia    date    not null,
  conta  uuid    not null,
  envios integer not null default 0,
  primary key (dia, conta)
);
alter table sala_interno.midia_no_r2 enable row level security;
alter table sala_interno.midia_uso enable row level security;
alter table sala_interno.midia_envios enable row level security;

-- ----------------------------------------------------------------------------
-- APOIADORES (2026-12-24). Quem apoia o site na APOIA.se guarda mais imagens de Sala. Há o vínculo automático (api/apoiadores) e a liberação à mão,
-- pelo SQL Editor:
--   select sala_interno.dar_apoio('email-do-login@exemplo.com', 10, current_date + 45);  -- faixa 5, 10 ou 20
--   select sala_interno.tirar_apoio('email-do-login@exemplo.com');       -- as Salas abertas seguem até o prazo que tinham
--   select sala_interno.tirar_apoio('email-do-login@exemplo.com', true); -- fraude: tira também das Salas abertas
-- Os valores de cada faixa mudam sem deploy em sala_interno.apoio_faixas, e nunca deixam o apoiador abaixo do gratuito.
-- A faixa é sempre a do DONO da Sala. A Sala de apoiador guarda os três limites em sala_apoio até o último dia do apoio, e
-- usa o maior entre o guardado, a faixa de agora e os tetos: descer de faixa não encolhe a Sala aberta antes disso. Vencido,
-- imagem nova segue a regra de quem não apoia, e regravar o que já existe continua passando. Sala gratuita não guarda nada,
-- então baixar um teto segue valendo na hora para ela. O gratuito para de subir quando o site chega a midia_gratuito_bytes,
-- e o que sobra até midia_global_bytes fica para quem apoia.
-- ----------------------------------------------------------------------------
alter table sala_interno.tetos
  add column if not exists midia_gratuito_bytes bigint not null default 25000000000;
alter table sala_interno.tetos
  drop constraint if exists tetos_apoio,
  add constraint tetos_apoio check (midia_gratuito_bytes >= 0);

-- O mesmo para os envios do dia (2026-12-24): o gratuito para quando o total do dia chega a midia_envios_gratuito_dia, e o
-- que sobra até midia_envios_global_dia fica para quem apoia. Sem isto, poucas contas grátis barravam até quem apoia.
alter table sala_interno.tetos
  add column if not exists midia_envios_gratuito_dia integer not null default 20000;
alter table sala_interno.tetos
  drop constraint if exists tetos_envios_gratuito,
  add constraint tetos_envios_gratuito check (midia_envios_gratuito_dia >= 0);

-- Os arquivos param em 3000: é o que a faxina confirma por Sala numa passada (VOLTAS_POR_PREFIXO, em sala-midia.js).
create table if not exists sala_interno.apoio_faixas (
  faixa         integer primary key, -- reais por mês
  conta_bytes   bigint  not null,
  sala_bytes    bigint  not null,
  sala_arquivos integer not null,
  constraint apoio_faixas_valores check (faixa > 0 and conta_bytes >= 0 and sala_bytes >= 0 and sala_arquivos between 0 and 3000)
);
insert into sala_interno.apoio_faixas (faixa, conta_bytes, sala_bytes, sala_arquivos) values
  (5, 524288000, 83886080, 3000),
  (10, 1073741824, 104857600, 3000),
  (20, 2147483648, 125829120, 3000)
on conflict (faixa) do nothing;

create table if not exists sala_interno.apoiadores (
  conta      uuid        primary key references auth.users (id) on delete cascade,
  faixa      integer     not null references sala_interno.apoio_faixas (faixa),
  valido_ate date        not null, -- o último dia, em UTC
  mudado_em  timestamptz not null default now()
);

create table if not exists sala_interno.sala_apoio (
  sala_id       uuid    primary key references public.salas (id) on delete cascade,
  conta_bytes   bigint  not null,
  sala_bytes    bigint  not null,
  sala_arquivos integer not null,
  ate           date    -- o último dia do apoio que deu o limite: depois dele a Sala volta ao de quem não apoia
);
alter table sala_interno.sala_apoio add column if not exists ate date;

alter table sala_interno.apoio_faixas enable row level security;
alter table sala_interno.apoiadores enable row level security;
alter table sala_interno.sala_apoio enable row level security;
revoke all on table sala_interno.apoio_faixas, sala_interno.apoiadores, sala_interno.sala_apoio from public, anon, authenticated;

-- A APOIA.se aceita 5000 consultas por mês. O botão tem uma parte reservada, para a rotina diária não gastar tudo.
alter table sala_interno.tetos
  add column if not exists apoio_consultas_mes integer not null default 4800,
  add column if not exists apoio_consultas_botao integer not null default 1000,
  add column if not exists apoio_consultas_renovacao integer not null default 800;
alter table sala_interno.tetos
  drop constraint if exists tetos_apoio_consultas,
  add constraint tetos_apoio_consultas check (apoio_consultas_mes >= 0 and apoio_consultas_botao >= 0
    and apoio_consultas_renovacao >= 0);

-- Quem apertou Ativar Meu Apoio. Sem e-mail: ele é lido do login a cada consulta.
create table if not exists sala_interno.apoio_vinculos (
  conta         uuid        primary key references auth.users (id) on delete cascade,
  ativado_em    timestamptz not null default now(), -- o último aperto do botão
  consultado_em timestamptz,
  dia           date,
  consultas_dia integer     not null default 0,
  bloqueado     boolean     not null default false  -- tirar_apoio liga, dar_apoio desliga
);
alter table sala_interno.apoio_vinculos
  add column if not exists mes_do_botao  date,
  add column if not exists botao_no_mes  integer not null default 0;

-- Um mês pago por conta. O código do e-mail é único no mês: um apoio não vale para duas contas.
create table if not exists sala_interno.apoio_pagamentos (
  conta         uuid        not null references auth.users (id) on delete cascade,
  mes           date        not null,
  faixa         integer     not null references sala_interno.apoio_faixas (faixa),
  valor         integer     not null,
  email_hash    text        not null,
  confirmado_em timestamptz not null default now(),
  primary key (conta, mes),
  constraint apoio_pagamentos_um_por_email unique (email_hash, mes)
);

create table if not exists sala_interno.apoio_consultas (
  mes date    primary key,
  n   integer not null default 0
);

alter table sala_interno.apoio_vinculos enable row level security;
alter table sala_interno.apoio_pagamentos enable row level security;
alter table sala_interno.apoio_consultas enable row level security;
revoke all on table sala_interno.apoio_vinculos, sala_interno.apoio_pagamentos, sala_interno.apoio_consultas
  from public, anon, authenticated;

-- O mês da APOIA.se, no horário de Brasília.
create or replace function sala_interno.apoio_mes()
returns date language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
$$;

-- O apoio que vale: a faixa e o último dia. p_hoje existe para a prova andar no calendário, e só conta para os pagamentos.
create or replace function sala_interno.apoio_vigente(p_conta uuid,
  p_hoje date default (now() at time zone 'America/Sao_Paulo')::date)
returns table (faixa integer, valido_ate date) language sql stable security definer set search_path = '' as $$
  select x.faixa, x.valido_ate from (
    select a.faixa, a.valido_ate from sala_interno.apoiadores a
    where a.conta = p_conta and a.valido_ate >= (now() at time zone 'America/Sao_Paulo')::date
    union all
    select p.faixa, p.ate from (
      select faixa, mes, conta, case when mes = date '2026-12-01' then date '2027-01-31' -- estreia: dezembro vale janeiro
        else (mes + interval '1 month' - interval '1 day')::date end as ate
      from sala_interno.apoio_pagamentos) p
    where p.conta = p_conta and p.mes <= p_hoje and p.ate >= p_hoje
      and not exists (select 1 from sala_interno.apoio_vinculos v where v.conta = p_conta and v.bloqueado)
  ) x order by x.faixa desc, x.valido_ate desc limit 1
$$;

create or replace function sala_interno.faixa_da_conta(p_conta uuid)
returns sala_interno.apoio_faixas language sql stable security definer set search_path = '' as $$
  select f.* from sala_interno.apoio_vigente(p_conta) v join sala_interno.apoio_faixas f on f.faixa = v.faixa
$$;

-- Salas abertas por faixa (decisão do autor, 2026-12-29): 5 de graça, 10 na de R$ 5, 20 na de R$ 10 e 50 na de R$ 20 (era sem
-- limite: o teste de 2026-12-30 mostrou que um pagamento só enchia o banco). Nulo segue valendo como sem limite. A coluna é preenchida UMA vez, quando nasce: rodar de novo não desfaz o que o autor mudou.
--   update sala_interno.apoio_faixas set salas = 15 where faixa = 5;
do $$
begin
  if not exists (select 1 from information_schema.columns c
      where c.table_schema = 'sala_interno' and c.table_name = 'apoio_faixas' and c.column_name = 'salas') then
    alter table sala_interno.apoio_faixas add column salas integer default 5 constraint apoio_faixas_salas check (salas >= 0);
    update sala_interno.apoio_faixas f set salas = case f.faixa when 5 then 10 when 10 then 20 when 20 then 50 else f.salas end;
  end if;
end $$;

-- Sem apoio vale o número de tetos. Com apoio, nunca menos que ele, e o nulo da faixa é sem limite (greatest ignoraria o nulo).
create or replace function sala_interno.limite_de_salas(p_conta uuid)
returns integer language sql stable security definer set search_path = '' as $$
  select case when f.faixa is null then t.salas_por_mestre
              when f.salas is null then null
              else greatest(f.salas, t.salas_por_mestre) end
  from sala_interno.tetos t cross join sala_interno.faixa_da_conta(p_conta) f
  where t.id
$$;
revoke all on function sala_interno.limite_de_salas(uuid) from public, anon, authenticated;

-- A Sala guarda o limite do apoio até o último dia dele. Descer de faixa vale nas Salas novas; vencido, nada é guardado.
create or replace function sala_interno.guardar_apoio(p_sala uuid, p_dono uuid)
returns void language sql security definer set search_path = '' as $$
  insert into sala_interno.sala_apoio as s (sala_id, conta_bytes, sala_bytes, sala_arquivos, ate)
  select p_sala, f.conta_bytes, f.sala_bytes, f.sala_arquivos, v.valido_ate
  from sala_interno.apoio_vigente(p_dono) v join sala_interno.apoio_faixas f on f.faixa = v.faixa
  on conflict (sala_id) do update set conta_bytes = excluded.conta_bytes, sala_bytes = excluded.sala_bytes,
    sala_arquivos = excluded.sala_arquivos, ate = excluded.ate
  where s.ate is null or s.ate < (now() at time zone 'America/Sao_Paulo')::date
    or excluded.sala_bytes > s.sala_bytes or excluded.conta_bytes > s.conta_bytes
    or (excluded.sala_bytes = s.sala_bytes and excluded.ate <> s.ate) -- renovar estende, corrigir à mão encurta
$$;

create or replace function sala_interno.salas_apoio_ao_criar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.modelo = 2 then perform sala_interno.guardar_apoio(new.id, new.dono); end if;
  return null;
end $$;
drop trigger if exists salas_apoio_ao_criar on public.salas;
create trigger salas_apoio_ao_criar after insert on public.salas
  for each row execute function sala_interno.salas_apoio_ao_criar();

-- A conta pelo e-mail do login ou pelo id. Exatamente uma, ou nada acontece.
create or replace function sala_interno.conta_do_apoio(p_conta text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid[];
begin
  select array_agg(u.id) into v from auth.users u
  where u.id::text = lower(btrim(p_conta)) or (lower(u.email) = lower(btrim(p_conta)) and exists (select 1 from auth.identities i
    where i.user_id = u.id and i.provider in ('google', 'discord') and i.identity_data ->> 'email_verified' = 'true'
      and lower(btrim(i.identity_data ->> 'email')) = lower(btrim(p_conta))));
  if coalesce(cardinality(v), 0) <> 1 then
    raise exception 'Conta Ausente ou Repetida (% encontradas)', coalesce(cardinality(v), 0);
  end if;
  return v[1];
end $$;

create or replace function sala_interno.dar_apoio(p_conta text, p_faixa integer, p_ate date)
returns text language plpgsql security definer set search_path = '' as $$
declare v_conta uuid := sala_interno.conta_do_apoio(p_conta);
begin
  if p_ate is null or p_ate < (now() at time zone 'America/Sao_Paulo')::date then raise exception 'Data no Passado'; end if;
  insert into sala_interno.apoiadores as a (conta, faixa, valido_ate) values (v_conta, p_faixa, p_ate)
  on conflict (conta) do update set faixa = excluded.faixa, valido_ate = excluded.valido_ate, mudado_em = now();
  update sala_interno.apoio_vinculos v set bloqueado = false where v.conta = v_conta;
  return format('Apoio de R$ %s até %s', p_faixa, p_ate);
end $$;

-- Quem já ativou o vínculo fica bloqueado, senão a rotina diária devolveria o benefício no dia seguinte.
create or replace function sala_interno.tirar_apoio(p_conta text, p_das_salas_abertas boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare v_conta uuid := sala_interno.conta_do_apoio(p_conta);
begin
  delete from sala_interno.apoiadores a where a.conta = v_conta;
  update sala_interno.apoio_vinculos v set bloqueado = true where v.conta = v_conta;
  if p_das_salas_abertas then
    -- '-infinity': quem nunca apertou o botão não entra na fila da rotina quando for desbloqueado.
    insert into sala_interno.apoio_vinculos (conta, bloqueado, ativado_em) values (v_conta, true, '-infinity')
    on conflict (conta) do update set bloqueado = true;
    delete from sala_interno.sala_apoio g using public.salas s where s.id = g.sala_id and s.dono = v_conta;
  end if;
  return 'Apoio Retirado';
end $$;

revoke all on function sala_interno.faixa_da_conta(uuid), sala_interno.guardar_apoio(uuid, uuid), sala_interno.salas_apoio_ao_criar(),
  sala_interno.conta_do_apoio(text), sala_interno.dar_apoio(text, integer, date), sala_interno.tirar_apoio(text, boolean)
  from public, anon, authenticated;

-- O que a própria conta vê no menu Conta: a faixa, o prazo e quanto usa. Nada de outra conta.
create or replace function public.meu_armazenamento()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_conta uuid := sala_interno.conta();
  v_f     sala_interno.apoio_faixas;
  v_t     sala_interno.tetos;
  v_ate   date;
begin
  select * into v_f from sala_interno.faixa_da_conta(v_conta);
  select * into v_t from sala_interno.tetos t where t.id;
  select a.valido_ate into v_ate from sala_interno.apoio_vigente(v_conta) a;
  return jsonb_build_object(
    'faixa', v_f.faixa,
    'validoAte', case when v_f.faixa is not null then v_ate end,
    'usadoBytes', (select coalesce(sum(r.bytes), 0) from sala_interno.midia_no_r2 r where r.dono = v_conta),
    'contaBytes', greatest(v_t.midia_conta_bytes, v_f.conta_bytes));
end $$;

revoke all on function public.meu_armazenamento() from public, anon;
grant execute on function public.meu_armazenamento() to authenticated;

-- Os e-mails que o Google ou o Discord confirmaram. Vêm de auth.identities, que só o login escreve.
create or replace function sala_interno.emails_do_apoio(p_conta uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(x.email order by x.email), '{}') from (
    select distinct lower(btrim(i.identity_data ->> 'email')) as email from auth.identities i
    where i.user_id = p_conta and i.provider in ('google', 'discord')
      and i.identity_data ->> 'email_verified' = 'true' and btrim(coalesce(i.identity_data ->> 'email', '')) <> ''
    order by 1 limit 2
  ) x
$$;

-- Antes de cada consulta: confere bloqueio, intervalo e cota, e devolve o que perguntar. { motivo, emails, mes }
create or replace function public.apoio_reservar_consulta(p_conta uuid, p_botao boolean)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t      sala_interno.tetos;
  v_v      sala_interno.apoio_vinculos;
  v_emails text[];
  v_mes    date := sala_interno.apoio_mes();
  v_dia    date := (now() at time zone 'America/Sao_Paulo')::date;
  v_n      integer;
  v_cabe   integer;
  v_pagou  boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('apoio:' || p_conta::text, 0));
  select * into v_t from sala_interno.tetos t where t.id;
  select * into v_v from sala_interno.apoio_vinculos v where v.conta = p_conta;
  if v_v.bloqueado then return jsonb_build_object('motivo', 'bloqueado'); end if;
  v_emails := sala_interno.emails_do_apoio(p_conta);
  v_n := cardinality(v_emails);
  if v_n = 0 then return jsonb_build_object('motivo', 'sem_email'); end if;
  if p_botao then
    if v_v.consultado_em > now() - interval '10 minutes' or (v_v.dia = v_dia and v_v.consultas_dia >= 6)
        or (v_v.mes_do_botao = v_mes and v_v.botao_no_mes >= 12) then
      return jsonb_build_object('motivo', 'aguarde');
    end if;
  elsif v_v.conta is null or v_v.consultado_em > now() - interval '6 hours'
      or exists (select 1 from sala_interno.apoio_pagamentos p where p.conta = p_conta and p.mes = v_mes) then
    return jsonb_build_object('motivo', 'aguarde');
  end if;
  -- Até onde o contador do mês pode ir: a renovação de quem pagou vai ao teto, o botão deixa a folga dela, e a rotina de
  -- quem ainda não pagou deixa também a do botão.
  v_pagou := exists (select 1 from sala_interno.apoio_pagamentos p
    where p.conta = p_conta and p.mes = (v_mes - interval '1 month')::date);
  v_cabe := v_t.apoio_consultas_mes
    - case when not p_botao and v_pagou then 0 else v_t.apoio_consultas_renovacao end
    - case when not p_botao and not v_pagou then v_t.apoio_consultas_botao else 0 end;
  if v_n > v_cabe then return jsonb_build_object('motivo', 'cota'); end if;
  insert into sala_interno.apoio_consultas as c (mes, n) values (v_mes, v_n)
  on conflict (mes) do update set n = c.n + excluded.n where c.n + excluded.n <= v_cabe;
  if not found then return jsonb_build_object('motivo', 'cota'); end if;
  insert into sala_interno.apoio_vinculos as v (conta, consultado_em, dia, consultas_dia, mes_do_botao, botao_no_mes)
  values (p_conta, now(), v_dia, 1, case when p_botao then v_mes end, case when p_botao then 1 else 0 end)
  on conflict (conta) do update set consultado_em = now(), dia = v_dia,
    consultas_dia = case when v.dia = v_dia then v.consultas_dia + 1 else 1 end,
    ativado_em = case when p_botao then now() else v.ativado_em end,
    mes_do_botao = case when p_botao then v_mes else v.mes_do_botao end,
    botao_no_mes = case when not p_botao then v.botao_no_mes when v.mes_do_botao = v_mes then v.botao_no_mes + 1 else 1 end;
  return jsonb_build_object('emails', to_jsonb(v_emails), 'mes', v_mes);
end $$;

-- Pagamento confirmado pela APOIA.se. p_mes é o que a reserva devolveu: se o mês virou no meio, a resposta não vale.
create or replace function public.apoio_registrar(p_conta uuid, p_email text, p_mes date, p_valor integer)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(p_email));
  v_hash  text;
  v_faixa integer;
begin
  if p_mes is distinct from sala_interno.apoio_mes() then return 'mes_virou'; end if;
  perform pg_advisory_xact_lock(hashtextextended('apoio:' || p_conta::text, 0));
  if not exists (select 1 from sala_interno.apoio_vinculos v where v.conta = p_conta and not v.bloqueado) then
    return 'bloqueado';
  end if;
  if v_email is null or not v_email = any (sala_interno.emails_do_apoio(p_conta)) then return 'sem_email'; end if;
  select max(f.faixa) into v_faixa from sala_interno.apoio_faixas f where f.faixa <= p_valor;
  if v_faixa is null then return 'abaixo'; end if;
  v_hash := encode(sha256(convert_to(v_email, 'UTF8')), 'hex');
  perform pg_advisory_xact_lock(hashtextextended('apoio_email:' || v_hash, 0));
  if exists (select 1 from sala_interno.apoio_pagamentos p where p.email_hash = v_hash and p.conta <> p_conta
      and (p.mes = p_mes or (p.mes = date '2026-12-01' and p_mes = date '2027-01-01') -- só enquanto o pagamento vale
        or exists (select 1 from sala_interno.apoio_vinculos b where b.conta = p.conta and b.bloqueado))) then
    return 'outra_conta';
  end if;
  insert into sala_interno.apoio_pagamentos as p (conta, mes, faixa, valor, email_hash)
  values (p_conta, p_mes, v_faixa, p_valor, v_hash)
  on conflict (conta, mes) do update set faixa = excluded.faixa, valor = excluded.valor, email_hash = excluded.email_hash,
    confirmado_em = now() where excluded.valor >= p.valor;
  return 'ativo';
end $$;

-- A API só mostra o mês atual: a rotina roda às 22h de Brasília, para o pagamento do último dia não se perder.
-- Quem a rotina diária consulta: ainda sem pagamento neste mês, e que pagou no mês passado ou apertou o botão há pouco.
-- Quem parou de pagar sai da fila sozinho, para a cota do mês não acabar com quem não paga.
create or replace function public.apoio_para_renovar(p_limite integer)
returns setof uuid language sql stable security definer set search_path = '' as $$
  select v.conta from sala_interno.apoio_vinculos v
  where not v.bloqueado and (v.consultado_em is null or v.consultado_em < now() - interval '6 hours')
    and not exists (select 1 from sala_interno.apoio_pagamentos p where p.conta = v.conta and p.mes = sala_interno.apoio_mes())
    and (v.ativado_em > now() - interval '10 days' or exists (select 1 from sala_interno.apoio_pagamentos p
      where p.conta = v.conta and p.mes = (sala_interno.apoio_mes() - interval '1 month')::date))
  order by exists (select 1 from sala_interno.apoio_pagamentos p
      where p.conta = v.conta and p.mes = (sala_interno.apoio_mes() - interval '1 month')::date) desc, v.consultado_em nulls first
  limit least(greatest(p_limite, 0), 200)
$$;

revoke all on function sala_interno.apoio_mes(), sala_interno.apoio_vigente(uuid, date), sala_interno.faixa_da_conta(uuid),
  sala_interno.dar_apoio(text, integer, date), sala_interno.tirar_apoio(text, boolean), sala_interno.emails_do_apoio(uuid)
  from public, anon, authenticated;
revoke all on function public.apoio_reservar_consulta(uuid, boolean), public.apoio_registrar(uuid, text, date, integer),
  public.apoio_para_renovar(integer) from public, anon, authenticated;
grant execute on function public.apoio_reservar_consulta(uuid, boolean), public.apoio_registrar(uuid, text, date, integer),
  public.apoio_para_renovar(integer) to service_role;

alter table public.sala_encontro replica identity default;
alter table public.sala_cenas replica identity default;
alter table public.sala_cena_blocos replica identity default;
alter table public.sala_tokens replica identity default;
alter table public.sala_nevoa replica identity default;
alter table public.sala_vista_tokens replica identity default;
alter table public.sala_vista_area replica identity default;
alter table public.sala_acesso_blocos replica identity default;
alter table public.sala_projetor replica identity default;
alter table public.sala_desenhos replica identity default;
alter table public.sala_materiais replica identity default;
alter table public.sala_extensoes replica identity default;
alter table public.sala_extensoes_mestre replica identity default;
alter table public.sala_delegacoes replica identity default;
alter table public.sala_pedidos_movimento replica identity default;
alter table public.sala_movimentos replica identity default;
alter table public.sala_midia replica identity default;

alter table public.sala_encontro enable row level security;
alter table public.sala_cenas enable row level security;
alter table public.sala_cena_blocos enable row level security;
alter table public.sala_tokens enable row level security;
alter table public.sala_nevoa enable row level security;
alter table public.sala_vista_tokens enable row level security;
alter table public.sala_vista_area enable row level security;
alter table public.sala_memorias enable row level security;
alter table public.sala_acesso_blocos enable row level security;
alter table public.sala_projetor enable row level security;
alter table public.sala_desenhos enable row level security;
alter table public.sala_materiais enable row level security;
alter table public.sala_extensoes enable row level security;
alter table public.sala_extensoes_mestre enable row level security;
alter table public.sala_delegacoes enable row level security;
alter table public.sala_pedidos_movimento enable row level security;
alter table public.sala_movimentos enable row level security;
alter table public.sala_midia enable row level security;
alter table sala_interno.lances enable row level security;
alter table sala_interno.segredos enable row level security;
alter table sala_interno.canonico enable row level security;
alter table sala_interno.delegacoes_vez enable row level security;
alter table sala_interno.ops enable row level security;
alter table sala_interno.eventos enable row level security;
alter table sala_interno.execucoes enable row level security;
alter table sala_interno.segmentos enable row level security;
alter table sala_interno.fila_apagar_midia enable row level security;

-- ----------------------------------------------------------------------------
-- AJUDANTES DO MODELO 2
-- ----------------------------------------------------------------------------

create or replace function sala_interno.modelo(p_sala uuid)
returns smallint language sql stable security definer set search_path = '' as $$
  select s.modelo from public.salas s where s.id = p_sala
$$;

-- O escopo 'moverEAgir' cobre os dois. O 'mover' cobre só o movimento.
create or replace function sala_interno.escopo_cobre(p_tem text, p_pede text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_tem = 'moverEAgir' or (p_tem = 'mover' and p_pede = 'mover'), false)
$$;

-- Quem controla um combatente (seção 2.7): Mestre, o dono (jogador) ou quem tem
-- delegação ativa, sem intervenção e com escopo suficiente. Sempre membro ativo.
create or replace function sala_interno.controla_conta(p_sala uuid, p_conta uuid, p_combatente text, p_escopo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_membros m
    where m.sala_id = p_sala and m.conta = p_conta and m.removido_em is null
      and (m.papel = 'mestre'
        or (m.papel = 'jogador' and (
          exists (select 1 from public.sala_resumos r
            where r.sala_id = p_sala and r.combatente = p_combatente and r.dono is not distinct from p_conta)
          or exists (select 1 from public.sala_delegacoes d
            where d.sala_id = p_sala and d.combatente = p_combatente and d.para = p_conta
              and d.encerrada_em is null and not d.intervencao and sala_interno.escopo_cobre(d.escopo, p_escopo))))))
$$;

create or replace function sala_interno.controla(p_sala uuid, p_combatente text, p_escopo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select sala_interno.controla_conta(p_sala, (select auth.uid()), p_combatente, p_escopo)
$$;

-- Quem chama tem a delegação ativa daquele combatente (D-12: o delegado vê a criatura Oculta).
create or replace function sala_interno.delegado_de(p_sala uuid, p_combatente text, p_escopo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_delegacoes d
    join public.sala_membros m on m.sala_id = d.sala_id and m.conta = d.para
    where d.sala_id = p_sala and d.combatente = p_combatente and d.para = (select auth.uid())
      and d.encerrada_em is null and not d.intervencao and m.removido_em is null and m.papel = 'jogador'
      and sala_interno.escopo_cobre(d.escopo, p_escopo))
$$;

-- A época atual de quem chama, ou nulo se não é membro ativo.
create or replace function sala_interno.minha_epoca(p_sala uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select m.epoca_vista from public.sala_membros m
  where m.sala_id = p_sala and m.conta = (select auth.uid()) and m.removido_em is null
$$;

-- Público de nota, desenho e material: "todos" ou a lista de contas.
create or replace function sala_interno.no_publico(p_sala uuid, p_publico jsonb)
returns boolean language sql stable security definer set search_path = '' as $$
  select sala_interno.membro(p_sala) and coalesce(p_publico = '"todos"'::jsonb
    or (jsonb_typeof(p_publico) = 'array' and p_publico ? ((select auth.uid())::text)), false)
$$;

create or replace function sala_interno.tem_area(p_sala uuid, p_cena text, p_piso text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_vista_area a
    where a.sala_id = p_sala and a.conta = (select auth.uid()) and a.cena_id = p_cena and a.piso = p_piso
      and a.area is not null and a.epoca = sala_interno.minha_epoca(p_sala))
$$;

-- Tem área em algum piso da cena agora, qualquer que seja. É o que a nota solta pede, para gravar e para ler.
create or replace function sala_interno.na_cena(p_sala uuid, p_cena text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_vista_area a
    where a.sala_id = p_sala and a.conta = (select auth.uid()) and a.cena_id = p_cena
      and a.area is not null and a.epoca = sala_interno.minha_epoca(p_sala))
$$;

create or replace function sala_interno.tem_bloco(p_sala uuid, p_cena text, p_piso text, p_bloco integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_acesso_blocos b
    where b.sala_id = p_sala and b.conta = (select auth.uid()) and b.cena_id = p_cena and b.piso = p_piso
      and b.bloco = p_bloco and b.epoca = sala_interno.minha_epoca(p_sala))
$$;

-- O combatente como quem chama enxerga no modelo 2: o de resumo_visivel, mais a
-- criatura Oculta delegada a quem chama (D-12). Oculto e ausente, o mesmo erro.
create or replace function sala_interno.visivel_vtt(p_sala uuid, p_combatente text, p_papel text)
returns public.sala_resumos language sql stable security definer set search_path = '' as $$
  select r.* from public.sala_resumos r
  where r.sala_id = p_sala and r.combatente = p_combatente
    and (p_papel = 'mestre' or r.tipo = 'personagem' or r.visao <> 'oculta'
      or sala_interno.delegado_de(p_sala, p_combatente, 'mover'))
$$;

-- A porta das RPCs novas: abrir() (fila da Sala, membro, aberta), recusa a Sala
-- do modelo 1 e, nas do mapa, o interruptor desligado.
create or replace function sala_interno.abrir_vtt(p_sala uuid, p_mapa boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare v_papel text := sala_interno.abrir(p_sala);
begin
  if sala_interno.modelo(p_sala) is distinct from 2 then raise exception 'Modelo Errado'; end if;
  if p_mapa and not coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false) then
    raise exception 'Mapa Desligado';
  end if;
  return v_papel;
end $$;

create or replace function sala_interno.subir_canonico(p_sala uuid)
returns bigint language sql security definer set search_path = '' as $$
  insert into sala_interno.canonico as c (sala_id, versao) values (p_sala, 1)
  on conflict (sala_id) do update set versao = c.versao + 1
  returning c.versao
$$;

create or replace function sala_interno.subir_versao_da_sala(p_sala uuid)
returns void language sql security definer set search_path = '' as $$
  update public.sala_estado e set versao = e.versao + 1, atualizado_em = now() where e.sala_id = p_sala
$$;

-- Repetir o op_id devolve o resultado gravado a quem gravou. De outra conta, ou
-- de outra RPC, é Operação Repetida.
create or replace function sala_interno.op_feita(p_sala uuid, p_op text, p_rpc text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v sala_interno.ops;
begin
  if p_op is null or (p_op !~ '^[A-Za-z0-9_:.-]+$' or char_length(p_op) > 512) then raise exception 'Operação Inválida'; end if;
  select * into v from sala_interno.ops o where o.sala_id = p_sala and o.op_id = p_op;
  if v.sala_id is null then return null; end if;
  if v.conta is distinct from auth.uid() or v.rpc <> p_rpc then raise exception 'Operação Repetida'; end if;
  return v.resultado || jsonb_build_object('repetido', true);
end $$;

create or replace function sala_interno.op_gravar(p_sala uuid, p_op text, p_rpc text, p_resultado jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  insert into sala_interno.ops (sala_id, op_id, rpc, conta, resultado) values (p_sala, p_op, p_rpc, auth.uid(), p_resultado);
  if (select count(*) from sala_interno.ops o where o.sala_id = p_sala) > 2200 then
    delete from sala_interno.ops o where o.sala_id = p_sala and o.op_id in (
      select o2.op_id from sala_interno.ops o2 where o2.sala_id = p_sala order by o2.em desc offset 2000);
  end if;
  return p_resultado || jsonb_build_object('repetido', false);
end $$;

create or replace function sala_interno.lance_gravar(p_sala uuid, p_op text, p_versao bigint, p_conta uuid, p_rpc text,
  p_resultado jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into sala_interno.lances (sala_id, op_id, versao_resultante, conta, rpc, resultado)
  values (p_sala, p_op, p_versao, p_conta, p_rpc, p_resultado);
  delete from sala_interno.lances l where l.sala_id = p_sala and l.op_id in (
    select l2.op_id from sala_interno.lances l2 where l2.sala_id = p_sala
    order by l2.em desc, l2.versao_resultante desc offset 1000);
end $$;

-- Revogação de token (Oculta, Esconder no Mapa, Tirar da Cena, combatente que
-- saiu): posição, faixa e retrato nulos nas linhas de vista na mesma transação.
-- Com p_poupar, a linha de quem controla o token fica.
create or replace function sala_interno.tirar_da_vista(p_sala uuid, p_combatente text, p_poupar boolean)
returns void language sql security definer set search_path = '' as $$
  update public.sala_vista_tokens v set cena_id = null, piso = null, x = null, y = null, elevacao = null, versao = null,
    barra = null, retrato = null, atualizado_em = now()
  where v.sala_id = p_sala and v.combatente = p_combatente and v.x is not null
    and not (p_poupar and sala_interno.controla_conta(p_sala, v.conta, p_combatente, 'mover'))
$$;

-- A linha de vista do token para quem o controla (dono e delegados, nunca os
-- Mestres, que leem o canônico), na época atual de cada conta.
create or replace function sala_interno.vista_do_controle(p_sala uuid, p_combatente text)
returns void language sql security definer set search_path = '' as $$
  insert into public.sala_vista_tokens as v (sala_id, conta, combatente, cena_id, piso, x, y, elevacao, versao, nome, epoca)
  select p_sala, m.conta, p_combatente, t.cena_id, t.piso, t.x, t.y, t.elevacao, t.versao, r.nome, m.epoca_vista
  from public.sala_membros m
  join public.sala_tokens t on t.sala_id = p_sala and t.combatente = p_combatente and t.cena_id is not null
  join public.sala_resumos r on r.sala_id = p_sala and r.combatente = p_combatente
  where m.sala_id = p_sala and m.removido_em is null and m.papel = 'jogador'
    and sala_interno.controla_conta(p_sala, m.conta, p_combatente, 'mover')
  on conflict (sala_id, conta, combatente) do update set cena_id = excluded.cena_id, piso = excluded.piso,
    x = excluded.x, y = excluded.y, elevacao = excluded.elevacao, versao = excluded.versao, nome = excluded.nome, epoca = excluded.epoca,
    -- A nova delegação pode ser só Mover. Não reciclar dados da autorização anterior.
    barra = case when v.epoca = excluded.epoca then v.barra end,
    retrato = case when v.epoca = excluded.epoca then v.retrato end,
    lado = case when v.epoca = excluded.epoca then v.lado end,
    atualizado_em = now()
  where (v.cena_id, v.piso, v.x, v.y, v.elevacao, v.versao, v.nome, v.epoca)
    is distinct from (excluded.cena_id, excluded.piso, excluded.x, excluded.y, excluded.elevacao, excluded.versao, excluded.nome,
      excluded.epoca)
$$;

-- PERDA DE ACESSO DE UMA CONTA (seção 4.9, T-68). Sobe a época da conta na mesma transação: sai a posição (com a faixa e
-- o retrato) do que ela não controla mais, o que ela controla é regravado na época nova com a posição do banco, e a área e
-- os blocos velhos saem (o projetor refaz). Sem projetor, a vista fica vazia, nunca velha. São três tipos:
--   DIREITO: a conta deixou de poder ver. Rebaixada, removida, dono trocado. A memória de exploração acaba junto (esquecer_mapa).
--   PELOS OUTROS (A11, 2026-12-22): delegação encerrada ou suspensa, Visão Compartilhada desligada. Sai da memória o que ela só
--     viu pelos outros, e fica o que explorou com os próprios personagens (esquecer_o_alheio).
--   LUGAR: a conta deixou de estar ali, ou o lugar fechou. Névoa que volta a cobrir, piso, cena, Tirar da Cena, o
--     personagem por quem o grupo via, a luz do grupo que apagou. O que ela já explorou fica.
-- O que muda dentro do piso (andar, porta, parede, luz comum) é do projetor.
create or replace function sala_interno.nova_epoca(p_sala uuid, p_conta uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ep bigint;
begin
  update public.sala_membros m set epoca_vista = m.epoca_vista + 1
  where m.sala_id = p_sala and m.conta = p_conta
  returning m.epoca_vista into v_ep;
  if v_ep is null then return; end if;
  update public.sala_vista_tokens v set cena_id = null, piso = null, x = null, y = null, elevacao = null, versao = null,
    barra = null, retrato = null, atualizado_em = now()
  where v.sala_id = p_sala and v.conta = p_conta and v.x is not null
    and not sala_interno.controla_conta(p_sala, p_conta, v.combatente, 'mover');
  update public.sala_vista_tokens v set epoca = v_ep, atualizado_em = now()
  where v.sala_id = p_sala and v.conta = p_conta and v.x is not null;
  delete from public.sala_vista_area a where a.sala_id = p_sala and a.conta = p_conta;
  delete from public.sala_acesso_blocos b where b.sala_id = p_sala and b.conta = p_conta;
  -- A posição vem do banco: quem foi co-Mestre volta com a linha parada no lugar de antes.
  perform sala_interno.vista_do_controle(p_sala, t.combatente) from public.sala_tokens t
  where t.sala_id = p_sala and t.cena_id is not null and sala_interno.controla_conta(p_sala, p_conta, t.combatente, 'mover');
end $$;

-- A marca de que a memória dessas contas mudou na época de agora delas. Uma escrita só, para uma mensagem só por Mestre.
create or replace function sala_interno.marcar_memoria(p_sala uuid, p_contas uuid[])
returns void language sql security definer set search_path = '' as $$
  update public.sala_ordem_mestre o set memorias = o.memorias || n.novas
  from (select jsonb_object_agg(m.conta, m.epoca_vista) as novas from public.sala_membros m
    where m.sala_id = p_sala and m.conta = any (p_contas)) n
  where o.sala_id = p_sala and n.novas is not null
$$;

-- Essas contas esquecem tudo o que exploraram.
create or replace function sala_interno.esquecer_mapa(p_sala uuid, p_contas uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sala_memorias x where x.sala_id = p_sala and x.conta = any (p_contas);
  perform sala_interno.marcar_memoria(p_sala, p_contas);
end $$;

-- A própria cabe no lugar do total? Os tetos de sala_memorias, um por parte: com menos células ela pode ter mais faixas que o total.
create or replace function sala_interno.propria_cabe(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(p) = 'object' and coalesce(jsonb_typeof(p -> 'memoria'), 'null') in ('object', 'null')
    and coalesce(jsonb_typeof(p -> 'portas'), 'array') = 'array'
    and octet_length(coalesce(p -> 'memoria', 'null'::jsonb)::text) <= 32768
    and octet_length(coalesce(p -> 'portas', '[]'::jsonb)::text) <= 131072, false)
$$;

-- Essas contas esquecem só o que viram pelos outros. Sem saber o que é próprio, esquecem tudo. ⚠ Nada aqui pode dar erro: ele
-- desfaria a perda de acesso inteira.
create or replace function sala_interno.esquecer_o_alheio(p_sala uuid, p_contas uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sala_memorias x where x.sala_id = p_sala and x.conta = any (p_contas)
    and not sala_interno.propria_cabe(x.propria);
  update public.sala_memorias x set memoria = x.propria -> 'memoria', portas = coalesce(x.propria -> 'portas', '[]'::jsonb),
    atualizado_em = now()
  where x.sala_id = p_sala and x.conta = any (p_contas);
  perform sala_interno.marcar_memoria(p_sala, p_contas);
end $$;

-- A perda de direito de uma conta só.
create or replace function sala_interno.subir_epoca_conta(p_sala uuid, p_conta uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform sala_interno.nova_epoca(p_sala, p_conta);
  perform sala_interno.esquecer_mapa(p_sala, array[p_conta]);
end $$;

-- A conta que perde só o que via pelos outros.
create or replace function sala_interno.subir_epoca_do_alheio(p_sala uuid, p_conta uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform sala_interno.nova_epoca(p_sala, p_conta);
  perform sala_interno.esquecer_o_alheio(p_sala, array[p_conta]);
end $$;

-- As perdas de uma transação inteira: cada conta sobe uma época só. A perda de direito vence a do que se via pelos outros, e as
-- duas vencem a de lugar. O Mestre lê o canônico e não tem vista para perder.
drop function if exists sala_interno.subir_epocas(uuid, uuid[], uuid[]);
create or replace function sala_interno.subir_epocas(p_sala uuid, p_direito uuid[], p_alheio uuid[], p_lugar uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_conta uuid;
begin
  for v_conta in select m.conta from public.sala_membros m
      where m.sala_id = p_sala and m.removido_em is null and m.papel <> 'mestre' and m.conta = any (p_direito || p_alheio || p_lugar) loop
    perform sala_interno.nova_epoca(p_sala, v_conta);
  end loop;
  perform sala_interno.esquecer_o_alheio(p_sala, p_alheio);
  perform sala_interno.esquecer_mapa(p_sala, p_direito);
end $$;

-- Fecha uma delegação (retomada, revogação, devolução ou expiração) e recusa os pedidos pendentes do delegado em nome do
-- combatente, de operação e de movimento. Devolve o delegado, ou nulo se ela já estava fechada. A época dele fica com quem
-- chama, na mesma transação.
create or replace function sala_interno.fechar_delegacao(p_delegacao uuid, p_motivo text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.sala_delegacoes;
begin
  update public.sala_delegacoes d set encerrada_em = now(), motivo = p_motivo
  where d.id = p_delegacao and d.encerrada_em is null
  returning d.* into v;
  if v.id is null then return null; end if;
  with r as (
    update public.sala_operacoes o set estado_pedido = 'recusado', respondido_em = now()
    where o.sala_id = v.sala_id and o.especie = 'pedido' and o.estado_pedido = 'pendente' and o.autor = v.para
      -- O combatente com que ele agiu, ou só o aplicador do efeito. O aplicador que é o próprio alvo não pede controle, como
      -- em gravar_operacao.
      and (o.dados #>> '{autor,combatente}' = v.combatente or (o.dados #>> '{entrada,aplicadorId}' = v.combatente
        and o.dados ->> 'alvo' is distinct from v.combatente))
    returning o.publica_id)
  update public.sala_operacoes_publicas p set estado_pedido = 'recusado' from r where p.id = r.publica_id;
  update public.sala_pedidos_movimento pm set estado = 'recusado', motivo = 'Controle Retomado', respondido_em = now()
  where pm.sala_id = v.sala_id and pm.combatente = v.combatente and pm.autor = v.para and pm.estado = 'pendente';
  return v.para;
end $$;

-- Encerrar uma delegação sozinha: fecha, e a época do delegado sobe.
create or replace function sala_interno.encerrar_delegacao_interna(p_delegacao uuid, p_motivo text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_para uuid := sala_interno.fechar_delegacao(p_delegacao, p_motivo);
  v_sala uuid;
begin
  if v_para is null then return; end if;
  select d.sala_id into v_sala from public.sala_delegacoes d where d.id = p_delegacao;
  perform sala_interno.subir_epoca_do_alheio(v_sala, v_para);
  perform sala_interno.subir_versao_da_sala(v_sala);
  perform sala_interno.subir_canonico(v_sala);
end $$;

-- As contas com alguma coisa à vista num piso (área, bloco ou token que não controlam), ou em qualquer lugar com p_cena nulo.
create or replace function sala_interno.contas_com_vista(p_sala uuid, p_cena text, p_piso text)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.conta), '{}') from public.sala_membros m
  where m.sala_id = p_sala and m.removido_em is null and m.papel <> 'mestre' and (
    exists (select 1 from public.sala_vista_area a where a.sala_id = p_sala and a.conta = m.conta and a.area is not null
      and (p_cena is null or (a.cena_id = p_cena and a.piso = p_piso)))
    or exists (select 1 from public.sala_acesso_blocos b where b.sala_id = p_sala and b.conta = m.conta
      and (p_cena is null or (b.cena_id = p_cena and b.piso = p_piso)))
    or exists (select 1 from public.sala_vista_tokens v where v.sala_id = p_sala and v.conta = m.conta and v.x is not null
      and (p_cena is null or (v.cena_id = p_cena and v.piso = p_piso))
      and not sala_interno.controla_conta(p_sala, m.conta, v.combatente, 'mover')))
$$;

create or replace function sala_interno.compartilhada_de(p_doc jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_doc #> '{regras,visao,compartilhadaEntreJogadores}' = 'true'::jsonb, false)
$$;

-- As luzes que dão visão ao grupo num piso, com o token em que cada uma está presa: a marca, acesa, à vista, com
-- intensidade e com raio (como normalizarLuz e luzesDoPiso, em src/systems/afty/encontros/vtt).
create or replace function sala_interno.luzes_do_grupo(p_piso jsonb)
returns table (luz text, presa text) language sql immutable set search_path = '' as $$
  select l.value ->> 'id', case when jsonb_typeof(l.value -> 'presaA') = 'string' then l.value ->> 'presaA' end
  from jsonb_array_elements(case when jsonb_typeof(p_piso -> 'luzes') = 'array' then p_piso -> 'luzes' else '[]'::jsonb end) l
  where l.value -> 'visaoCompartilhada' = 'true'::jsonb and l.value -> 'ligada' is distinct from 'false'::jsonb
    and l.value -> 'escondida' is distinct from 'true'::jsonb
    and case when jsonb_typeof(l.value -> 'intensidade') = 'number' then (l.value ->> 'intensidade')::numeric > 0 else true end
    and (case when jsonb_typeof(l.value -> 'raioClaroM') = 'number' then (l.value ->> 'raioClaroM')::numeric > 0 else false end
      or case when jsonb_typeof(l.value -> 'raioPenumbraM') = 'number' then (l.value ->> 'raioPenumbraM')::numeric > 0 else false end)
$$;

-- A REGRA DO OLHO: as contas que viam um piso por aquele token (projecao.js, presença e olhos). Quem o controla. Se ele é
-- personagem, o espectador e, com a Visão Compartilhada, todo jogador. Se ele leva uma luz do grupo, todos. Quando o token
-- deixa o piso, a vista delas ali deixa de valer. Chamar ANTES de mudar o lugar, o dono e as delegações.
create or replace function sala_interno.contas_do_olho(p_sala uuid, p_combatente text, p_cena text, p_piso text,
  p_compartilhada boolean)
returns uuid[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(m.conta), '{}') from public.sala_membros m
  where p_cena is not null and m.sala_id = p_sala and m.conta = any (sala_interno.contas_com_vista(p_sala, p_cena, p_piso))
    and (sala_interno.controla_conta(p_sala, m.conta, p_combatente, 'mover')
      or ((m.papel = 'espectador' or coalesce(p_compartilhada, false)) and exists (select 1 from public.sala_resumos r
        where r.sala_id = p_sala and r.combatente = p_combatente and r.tipo = 'personagem'))
      or exists (select 1 from public.sala_cenas c, jsonb_array_elements(c.dados -> 'pisos') p, sala_interno.luzes_do_grupo(p.value) l
        where c.sala_id = p_sala and c.cena_id = p_cena and p.value ->> 'id' = p_piso and l.presa = p_combatente))
$$;

-- A névoa nova pode esconder o que a antiga mostrava? O último passo que cobre o ponto decide, e a névoa só vale com
-- ligada igual a true (ferramentas/nevoa.js). Não esconde nada a desligada, a que só ganhou passos de revelar e a que só
-- perdeu, do fim, passos de cobrir. O resto conta como cobrir de novo.
create or replace function sala_interno.nevoa_recobre(p_antes jsonb, p_depois jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_depois -> 'ligada' = 'true'::jsonb, false) and (
    not coalesce(p_antes -> 'ligada' = 'true'::jsonb, false)
    or exists (
      select 1
      from jsonb_array_elements(case when jsonb_typeof(p_antes -> 'passos') = 'array' then p_antes -> 'passos'
        else '[]'::jsonb end) with ordinality as a(passo, n)
      full join jsonb_array_elements(case when jsonb_typeof(p_depois -> 'passos') = 'array' then p_depois -> 'passos'
        else '[]'::jsonb end) with ordinality as d(passo, n) on d.n = a.n
      where case when a.n is null then d.passo ->> 'modo' is distinct from 'revelar'
        when d.n is null then a.passo ->> 'modo' is distinct from 'cobrir'
        else a.passo is distinct from d.passo end))
$$;

-- O corte do modelo 2 (⚠ espelhar em src/nuvem/sala-projecao.js, T-30): igual
-- ao resumo_por_visao, e o marcador ganha Vida como a criatura (Aberta, o
-- completo { pv, pvMax }. Barra, só a faixa. Só Nome e Oculta, nada).
create or replace function sala_interno.resumo_por_visao_vtt(p_completo jsonb, p_tipo text, p_visao text)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when p_tipo = 'marcador' then sala_interno.resumo_por_visao(p_completo, 'criatura', p_visao)
    else sala_interno.resumo_por_visao(p_completo, p_tipo, p_visao) end
$$;

-- Os combatentes do documento, com os padrões de modelo.js (visaoPadrao, lado,
-- iniciativa) e a Vida do marcador de normalizarVidaDoMarcador.
create or replace function sala_interno.combatentes_do_documento(p_doc jsonb)
returns table (ord bigint, combatente text, tipo text, dono uuid, visao text, nome text, lado text,
  total bigint, modif bigint, vida jsonb, ficha_id text)
language sql immutable set search_path = '' as $$
  select x.ord, x.c ->> 'id', x.c ->> 'tipo',
    case when x.c ->> 'tipo' <> 'marcador'
        and (x.c #>> '{dono,conta}') ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (x.c #>> '{dono,conta}')::uuid end,
    case when x.c ->> 'tipo' = 'personagem' then null
      when x.c ->> 'visao' in ('oculta', 'nome', 'barra', 'aberta') then x.c ->> 'visao'
      when x.c ->> 'tipo' = 'criatura' then 'oculta'
      when coalesce(x.c #>> '{flags,lado}', '') in ('jogador', 'aliado') then 'nome'
      else 'oculta' end,
    coalesce(nullif(btrim(sala_interno.texto(x.c -> 'nome', 120)), ''), 'Combatente'),
    case when x.c #>> '{flags,lado}' in ('inimigo', 'jogador', 'aliado') then x.c #>> '{flags,lado}'
      when x.c ->> 'tipo' = 'personagem' then 'jogador' else 'inimigo' end,
    sala_interno.inteiro(x.c #> '{iniciativa,total}'),
    sala_interno.inteiro(x.c #> '{iniciativa,mod}'),
    case when x.c ->> 'tipo' = 'marcador' and jsonb_typeof(x.c #> '{vida,pvMax}') = 'number'
        and sala_interno.inteiro(x.c #> '{vida,pvMax}') >= 1 then
      jsonb_build_object('pvMax', sala_interno.inteiro(x.c #> '{vida,pvMax}'), 'pv', case
        when coalesce(jsonb_typeof(x.c #> '{vida,pv}'), 'null') = 'null' then sala_interno.inteiro(x.c #> '{vida,pvMax}')
        else least(sala_interno.inteiro(x.c #> '{vida,pvMax}'), greatest(0, sala_interno.inteiro(x.c #> '{vida,pv}'))) end) end,
    case when jsonb_typeof(x.c #> '{fichaRef,id}') = 'string' then x.c #>> '{fichaRef,id}' end
  from jsonb_array_elements(case when jsonb_typeof(p_doc -> 'combatentes') = 'array'
    then p_doc -> 'combatentes' else '[]'::jsonb end) with ordinality as x(c, ord)
$$;

-- O documento do lance: objeto até 512 KB, status, rodada, ativoId entre os
-- combatentes, ids únicos, uma ficha ligada uma vez só (como normalizarEncontro)
-- e as regras de movimento, se vierem.
create or replace function sala_interno.validar_documento(p_doc jsonb, p_teto integer)
returns void language plpgsql immutable set search_path = '' as $$
declare
  v_c    jsonb;
  v_ids  text[] := '{}';
  v_refs text[] := '{}';
  v_id   text;
  v_exc  jsonb;
begin
  if jsonb_typeof(p_doc) is distinct from 'object' then raise exception 'Operação Inválida'; end if;
  if octet_length(p_doc::text) > 524288 then raise exception 'Operação Grande Demais'; end if;
  if jsonb_typeof(p_doc -> 'combatentes') is distinct from 'array'
     or coalesce(p_doc ->> 'status', '') not in ('planejando', 'ativo', 'finalizado')
     or jsonb_typeof(p_doc -> 'rodada') is distinct from 'number'
     or coalesce(jsonb_typeof(p_doc -> 'ativoId'), 'null') not in ('string', 'null') then
    raise exception 'Operação Inválida';
  end if;
  if sala_interno.inteiro(p_doc -> 'rodada') not between 1 and 100000 then raise exception 'Operação Inválida'; end if;
  if jsonb_array_length(p_doc -> 'combatentes') > p_teto then raise exception 'Combatentes Demais'; end if;
  for v_c in select value from jsonb_array_elements(p_doc -> 'combatentes') loop
    if jsonb_typeof(v_c) is distinct from 'object' or jsonb_typeof(v_c -> 'id') is distinct from 'string' then
      raise exception 'Operação Inválida';
    end if;
    v_id := v_c ->> 'id';
    if v_id !~ '^[A-Za-z0-9_:.-]{1,100}$' or coalesce(v_c ->> 'tipo', '') not in ('personagem', 'criatura', 'marcador')
       or v_id = any(v_ids) then
      raise exception 'Operação Inválida';
    end if;
    v_ids := v_ids || v_id;
    if jsonb_typeof(v_c #> '{fichaRef,id}') = 'string' then
      if (v_c #>> '{fichaRef,id}') = any(v_refs) then raise exception 'Operação Inválida'; end if;
      v_refs := v_refs || (v_c #>> '{fichaRef,id}');
    end if;
  end loop;
  if jsonb_typeof(p_doc -> 'ativoId') = 'string' and not ((p_doc ->> 'ativoId') = any(v_ids)) then
    raise exception 'Operação Inválida';
  end if;
  if p_doc ? 'regras' then
    if jsonb_typeof(p_doc -> 'regras') is distinct from 'object'
       or coalesce(p_doc #>> '{regras,modo}', '') not in ('livre', 'naVez', 'aprovacao')
       or coalesce(jsonb_typeof(p_doc #> '{regras,excecoes}'), 'object') <> 'object'
       or octet_length((p_doc -> 'regras')::text) > 16384 then
      raise exception 'Operação Inválida';
    end if;
    v_exc := coalesce(p_doc #> '{regras,excecoes}', '{}'::jsonb);
    if exists (select 1 from jsonb_each(v_exc) e
        where jsonb_typeof(e.value) is distinct from 'string' or (e.value #>> '{}') not in ('livre', 'naVez', 'aprovacao')) then
      raise exception 'Operação Inválida';
    end if;
  end if;
end $$;

-- O modo de movimento de um combatente: a exceção dele, ou o da mesa (C-01),
-- copiados pelo lance para sala_encontro.regras. Nunca vem do cliente.
create or replace function sala_interno.modo_de(p_sala uuid, p_combatente text)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select coalesce(e.regras #>> array['excecoes', p_combatente], e.regras ->> 'modo')
     from public.sala_encontro e where e.sala_id = p_sala), 'naVez')
$$;

-- ----------------------------------------------------------------------------
-- CRUZAMENTO DE SEGMENTOS (seção 2.6). Os mesmos casos de
-- asserts/vtt-segmentos-casos.json provam o JavaScript e este SQL. Os dois
-- segmentos são FECHADOS (tocar conta como cruzar) e a conta é exata, em
-- centésimos de px e bigint.
-- ----------------------------------------------------------------------------

create or replace function sala_interno.coord(p jsonb)
returns bigint language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'number' and abs((p #>> '{}')::numeric) <= 100000000
    then round((p #>> '{}')::numeric * 100)::bigint end
$$;

create or replace function sala_interno.orientacao(p_px bigint, p_py bigint, p_qx bigint, p_qy bigint,
  p_rx bigint, p_ry bigint)
returns integer language sql immutable set search_path = '' as $$
  select sign((p_qx - p_px)::numeric * (p_ry - p_py) - (p_qy - p_py)::numeric * (p_rx - p_px))::integer
$$;

create or replace function sala_interno.na_caixa(p_px bigint, p_py bigint, p_qx bigint, p_qy bigint,
  p_rx bigint, p_ry bigint)
returns boolean language sql immutable set search_path = '' as $$
  select least(p_px, p_qx) <= p_rx and p_rx <= greatest(p_px, p_qx)
    and least(p_py, p_qy) <= p_ry and p_ry <= greatest(p_py, p_qy)
$$;

create or replace function sala_interno.cruza(p_ax bigint, p_ay bigint, p_bx bigint, p_by bigint,
  p_cx bigint, p_cy bigint, p_dx bigint, p_dy bigint)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  o1 integer := sala_interno.orientacao(p_ax, p_ay, p_bx, p_by, p_cx, p_cy);
  o2 integer := sala_interno.orientacao(p_ax, p_ay, p_bx, p_by, p_dx, p_dy);
  o3 integer := sala_interno.orientacao(p_cx, p_cy, p_dx, p_dy, p_ax, p_ay);
  o4 integer := sala_interno.orientacao(p_cx, p_cy, p_dx, p_dy, p_bx, p_by);
begin
  if o1 * o2 < 0 and o3 * o4 < 0 then return true; end if;
  if o1 = 0 and sala_interno.na_caixa(p_ax, p_ay, p_bx, p_by, p_cx, p_cy) then return true; end if;
  if o2 = 0 and sala_interno.na_caixa(p_ax, p_ay, p_bx, p_by, p_dx, p_dy) then return true; end if;
  if o3 = 0 and sala_interno.na_caixa(p_cx, p_cy, p_dx, p_dy, p_ax, p_ay) then return true; end if;
  if o4 = 0 and sala_interno.na_caixa(p_cx, p_cy, p_dx, p_dy, p_bx, p_by) then return true; end if;
  return false;
end $$;

-- O que cada tipo de parede bloqueia (BLOQUEIO_PADRAO de contrato-cena.js).
create or replace function sala_interno.bloqueio_padrao(p_tipo text)
returns jsonb language sql immutable set search_path = '' as $$
  select (case coalesce(p_tipo, '')
    when 'janela' then '{"movimento": true, "visao": "nao", "luz": "nao"}'
    when 'objeto' then '{"movimento": true, "visao": "nao", "luz": "nao"}'
    when 'objetoAlto' then '{"movimento": true, "visao": "sim", "luz": "sim"}'
    when 'terreno' then '{"movimento": false, "visao": "limitada", "luz": "limitada"}'
    when 'invisivel' then '{"movimento": true, "visao": "nao", "luz": "nao"}'
    else '{"movimento": true, "visao": "sim", "luz": "sim"}' end)::jsonb
$$;

-- O que um segmento bloqueia para um JOGADOR quando cruza (bloqueioDaParede e
-- bloqueioDaPorta): a parede pelo `bloqueia` dela, com o padrão do tipo, e a
-- porta pelo estado, com a porta secreta como parede.
create or replace function sala_interno.bloqueio(p_seg jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case
    when p_seg ->> 'elemento' = 'porta' then
      case when p_seg -> 'secreta' = 'true'::jsonb or coalesce(p_seg ->> 'estado', '') <> 'aberta'
        then '{"movimento": true, "visao": "sim", "luz": "sim"}'::jsonb
        else '{"movimento": false, "visao": "nao", "luz": "nao"}'::jsonb end
    else (
      select jsonb_build_object(
        'movimento', case when jsonb_typeof(p_seg #> '{bloqueia,movimento}') = 'boolean'
          then p_seg #> '{bloqueia,movimento}' else d.p -> 'movimento' end,
        'visao', case when p_seg #>> '{bloqueia,visao}' in ('nao', 'sim', 'limitada')
          then p_seg #> '{bloqueia,visao}' else d.p -> 'visao' end,
        'luz', case when p_seg #>> '{bloqueia,luz}' in ('nao', 'sim', 'limitada')
          then p_seg #> '{bloqueia,luz}' else d.p -> 'luz' end)
      from (select sala_interno.bloqueio_padrao(case when p_seg ->> 'tipo'
        in ('parede', 'janela', 'objeto', 'objetoAlto', 'terreno', 'invisivel') then p_seg ->> 'tipo' end) as p) as d) end
$$;

-- O caminho de quem não é Mestre: da posição canônica, pelos pontos do
-- caminho, até o destino. Cada trecho é conferido contra os segmentos do piso
-- que bloqueiam movimento (paredes, portas fechadas e trancadas, porta secreta),
-- com filtro por caixa. O trecho parado fica fora do teste.
create or replace function sala_interno.caminho_bloqueado(p_sala uuid, p_cena text, p_piso text,
  p_x0 numeric, p_y0 numeric, p_caminho jsonb, p_x1 numeric, p_y1 numeric)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v_xs bigint[] := array[round(p_x0 * 100)::bigint];
  v_ys bigint[] := array[round(p_y0 * 100)::bigint];
  v_p  jsonb;
  v_ax bigint;
  v_ay bigint;
  v_bx bigint;
  v_by bigint;
begin
  for v_p in select value from jsonb_array_elements(case when jsonb_typeof(p_caminho) = 'array' then p_caminho else '[]'::jsonb end) loop
    v_xs := v_xs || sala_interno.coord(v_p -> 0);
    v_ys := v_ys || sala_interno.coord(v_p -> 1);
  end loop;
  v_xs := v_xs || round(p_x1 * 100)::bigint;
  v_ys := v_ys || round(p_y1 * 100)::bigint;
  for i in 1 .. cardinality(v_xs) - 1 loop
    v_ax := v_xs[i]; v_ay := v_ys[i]; v_bx := v_xs[i + 1]; v_by := v_ys[i + 1];
    continue when v_ax = v_bx and v_ay = v_by;
    if exists (
      select 1 from sala_interno.segmentos s
      where s.sala_id = p_sala and s.cena_id = p_cena and s.piso = p_piso
        and (case when s.elemento = 'porta' then s.secreta or coalesce(s.estado, '') <> 'aberta' else s.bloqueia_mov end)
        and least(s.x1, s.x2) <= greatest(v_ax, v_bx) and greatest(s.x1, s.x2) >= least(v_ax, v_bx)
        and least(s.y1, s.y2) <= greatest(v_ay, v_by) and greatest(s.y1, s.y2) >= least(v_ay, v_by)
        and sala_interno.cruza(v_ax, v_ay, v_bx, v_by, s.x1, s.y1, s.x2, s.y2)) then
      return true;
    end if;
  end loop;
  return false;
end $$;

-- Distância de um ponto a um segmento, em px (abrir_porta: a porta encosta no token).
create or replace function sala_interno.distancia_ao_segmento(p_px numeric, p_py numeric, p_ax numeric, p_ay numeric,
  p_bx numeric, p_by numeric)
returns numeric language sql immutable set search_path = '' as $$
  select sqrt(power(p_px - (p_ax + t.k * (p_bx - p_ax)), 2) + power(p_py - (p_ay + t.k * (p_by - p_ay)), 2))
  from (select case when (p_bx - p_ax) = 0 and (p_by - p_ay) = 0 then 0::numeric
    else greatest(0::numeric, least(1::numeric, ((p_px - p_ax) * (p_bx - p_ax) + (p_py - p_ay) * (p_by - p_ay))
      / (power(p_bx - p_ax, 2) + power(p_by - p_ay, 2)))) end as k) as t
$$;

-- ----------------------------------------------------------------------------
-- STORAGE (bucket privado sala-midia, seção 4.3) E TÓPICOS (seção 4.9)
-- ----------------------------------------------------------------------------

-- Os quatro caminhos aceitos:
--   <sala>/<cena>/<piso>/<bloco>.webp                          bloco do mapa
--   <sala>/vistas/<conta>/<cena>/<piso>/<bloco>-<máscara>.webp bloco da borda, modo Estrito
--   <sala>/retratos/<sha256>.webp                              retrato de token
--   <sala>/materiais/<sha256>.webp                             material
create or replace function sala_interno.ler_caminho(p_nome text)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  v text[];
  u constant text := '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';
  i constant text := '([A-Za-z0-9_-]{1,100})';
begin
  if p_nome is null or char_length(p_nome) > 600 then return null; end if;
  v := regexp_match(p_nome, '^' || u || '/retratos/([0-9a-f]{64})\.webp$');
  if v is not null then return jsonb_build_object('tipo', 'retrato', 'sala', v[1], 'sha', v[2]); end if;
  v := regexp_match(p_nome, '^' || u || '/materiais/([0-9a-f]{64})\.webp$');
  if v is not null then return jsonb_build_object('tipo', 'material', 'sala', v[1], 'sha', v[2]); end if;
  v := regexp_match(p_nome, '^' || u || '/vistas/' || u || '/' || i || '/' || i || '/([0-9]{1,2})-([0-9a-f]{8,64})\.webp$');
  if v is not null and v[5]::integer <= 63 then
    return jsonb_build_object('tipo', 'vista', 'sala', v[1], 'conta', v[2], 'cena', v[3], 'piso', v[4], 'bloco', v[5]::integer);
  end if;
  v := regexp_match(p_nome, '^' || u || '/' || i || '/' || i || '/([0-9]{1,2})\.webp$');
  if v is not null and v[4]::integer <= 63 then
    return jsonb_build_object('tipo', 'bloco', 'sala', v[1], 'cena', v[2], 'piso', v[3], 'bloco', v[4]::integer);
  end if;
  return null;
end $$;

-- Quem baixa: o Mestre tudo da Sala. O bloco, com a concessão na época atual. O
-- bloco mascarado, só a conta do caminho. O retrato, com o token na vista agora
-- (posição não nula, época atual). O material, quem está no público.
create or replace function sala_interno.pode_ler_midia(p_nome text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v      jsonb := sala_interno.ler_caminho(p_nome);
  v_sala uuid;
  v_eu   uuid := auth.uid();
begin
  if v is null or v_eu is null then return false; end if;
  v_sala := (v ->> 'sala')::uuid;
  if sala_interno.modelo(v_sala) is distinct from 2 then return false; end if;
  if sala_interno.mestre(v_sala) then return true; end if;
  if not sala_interno.membro(v_sala) then return false; end if;
  -- O interruptor do mapa desligado para a mídia de quem não é Mestre na hora, mesmo com a concessão
  -- já gravada (seção 4.6, T-56). O Mestre segue lendo: a recuperação do Finalizado depende disso.
  if not coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false) then return false; end if;
  if v ->> 'tipo' = 'bloco' then
    return sala_interno.tem_bloco(v_sala, v ->> 'cena', v ->> 'piso', (v ->> 'bloco')::integer);
  elsif v ->> 'tipo' = 'vista' then
    -- O bloco mascarado da própria conta, e só com a área daquele piso na época atual (T-69): sem área, nada.
    return (v ->> 'conta')::uuid = v_eu and sala_interno.tem_area(v_sala, v ->> 'cena', v ->> 'piso');
  elsif v ->> 'tipo' = 'retrato' then
    return exists (select 1 from public.sala_vista_tokens t where t.sala_id = v_sala and t.conta = v_eu
      and t.retrato = v ->> 'sha' and t.x is not null and t.epoca = sala_interno.minha_epoca(v_sala));
  elsif v ->> 'tipo' = 'material' then
    return exists (select 1 from public.sala_materiais m where m.sala_id = v_sala
      and m.dados ->> 'midia' = v ->> 'sha' and sala_interno.no_publico(v_sala, m.publico));
  end if;
  return false;
end $$;

-- Quem sobe: Mestre da Sala aberta do modelo 2, com o mapa ligado, num caminho aceito.
create or replace function sala_interno.pode_gravar_midia(p_nome text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v      jsonb := sala_interno.ler_caminho(p_nome);
  v_sala uuid;
begin
  if v is null then return false; end if;
  v_sala := (v ->> 'sala')::uuid;
  return sala_interno.mestre(v_sala)
    and exists (select 1 from public.salas s where s.id = v_sala and s.modelo = 2 and s.status = 'aberta')
    and coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false);
end $$;

-- Os tópicos de Broadcast levam a época (seção 4.9):
--   sala:<id>:mestres:<época>       Mestres, na época atual da Sala
--   sala:<id>:p:<conta>:<época>     aquela conta, na época atual dela
--   sala:<id>:todos:<época>         membros, na época atual da Sala
create or replace function sala_interno.pode_ouvir(p_topico text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v    text[];
  v_s  public.salas;
  v_ep bigint;
begin
  if p_topico is null or auth.uid() is null then return false; end if;
  v := regexp_match(p_topico, '^sala:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):(mestres|todos|p):'
    || '(?:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):)?([0-9]{1,18})$');
  if v is null then return false; end if;
  select * into v_s from public.salas s where s.id = v[1]::uuid;
  if v_s.id is null or v_s.modelo <> 2 then return false; end if;
  v_ep := v[4]::bigint;
  if v[2] = 'mestres' then
    return v[3] is null and sala_interno.mestre(v_s.id) and v_ep = v_s.epoca_mestres;
  elsif v[2] = 'todos' then
    return v[3] is null and sala_interno.membro(v_s.id) and v_ep = v_s.epoca_todos;
  end if;
  return v[3] is not null and v[3]::uuid = auth.uid() and v_ep is not distinct from sala_interno.minha_epoca(v_s.id)
    and sala_interno.minha_epoca(v_s.id) is not null;
end $$;

-- A RÉGUA E A ÁREA AO VIVO (autor, 2026-12-25). Os únicos tópicos em que o cliente ESCREVE direto, sem passar por public.emitir: uma
-- medida muda várias vezes por segundo, e cada uma seria uma gravação. Nada daqui fica no banco.
--   sala:<id>:m:<conta>:<epoca_mestres>                 o que a conta mede. Só ela escreve, e os Mestres leem
--   sala:<id>:v:<conta>:<epoca_vista>:<epoca_mestres>   o que a conta pode ver. Só os Mestres escrevem, e só ela lê com eles
-- Quem filtra é o aparelho do Mestre que calcula a visão: um jogador nunca escreve para outro. O autor lê o próprio tópico porque
-- entrar num canal pede leitura. A época dos Mestres nos dois tira do canal quem deixou de ser Mestre: a permissão fica
-- guardada na conexão aberta, e só o tópico novo a refaz.
create or replace function sala_interno.pode_medir(p_topico text, p_enviar boolean)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  v   text[];
  v_s public.salas;
begin
  if p_topico is null or auth.uid() is null then return false; end if;
  v := regexp_match(p_topico, '^sala:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):(m|v):'
    || '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):(?:([0-9]{1,18}):)?([0-9]{1,18})$');
  if v is null or (v[2] = 'v') <> (v[4] is not null) then return false; end if;
  select * into v_s from public.salas s where s.id = v[1]::uuid;
  if v_s.id is null or v_s.modelo <> 2 or v_s.status <> 'aberta' or v[5]::bigint <> v_s.epoca_mestres then return false; end if;
  if not coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false) then return false; end if;
  if v[2] = 'm' then
    return case when v[3]::uuid = auth.uid() then sala_interno.membro(v_s.id) else not p_enviar and sala_interno.mestre(v_s.id) end;
  end if;
  if sala_interno.mestre(v_s.id) then
    return exists (select 1 from public.sala_membros m where m.sala_id = v_s.id and m.conta = v[3]::uuid and m.removido_em is null
      and m.papel <> 'mestre' and m.epoca_vista = v[4]::bigint);
  end if;
  return not p_enviar and v[3]::uuid = auth.uid() and coalesce(sala_interno.minha_epoca(v_s.id) = v[4]::bigint, false);
end $$;

-- A mídia de uma Sala vai para a fila: só o prefixo dela, que pega todo arquivo, e só da Sala que teve envio autorizado (o
-- registro sem envio não pode afogar a fila). Se a faxina já tinha passado e sobrou algo por apagar, a entrada reabre.
create or replace function sala_interno.enfileirar_midia(p_sala uuid, p_motivo text)
returns void language sql security definer set search_path = '' as $$
  insert into sala_interno.fila_apagar_midia as f (sala_id, dono, caminho, tipo, motivo)
  select s.id, s.dono, s.id::text || '/', 'prefixo', p_motivo from public.salas s
  where s.id = p_sala and exists (select 1 from sala_interno.midia_no_r2 r where r.sala_id = p_sala)
  on conflict (sala_id, caminho) do update set feito_em = null, criado_em = now(), motivo = excluded.motivo
  where f.feito_em is not null
$$;

-- Os tetos da mídia, num lugar só. Devolve o aviso da recusa, ou null quando o arquivo cabe. registrar_midia pergunta para o
-- Mestre ler o motivo. Quem decide é midia_pode_enviar (sala-midia.sql), que pergunta com a linha de midia_uso travada. Cada
-- caminho conta pelo maior entre o que pode estar no R2 e o que está registrado. Volátil, para cada conta ler o que acabou de
-- ser confirmado, depois da trava.
create or replace function sala_interno.midia_recusa(p_sala uuid, p_conta uuid, p_caminho text, p_bytes bigint)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t      sala_interno.tetos;
  v_u      sala_interno.midia_uso;
  v_dono   uuid;
  v_tem    bigint;
  v_fica   bigint;
  v_soma   bigint;
  v_n      bigint;
  v_hoje   date;
  v_envios bigint;
  v_f      sala_interno.apoio_faixas;
  v_g      sala_interno.sala_apoio;
  v_gratis boolean;
begin
  select * into v_t from sala_interno.tetos t where t.id;
  select * into v_u from sala_interno.midia_uso u where u.id;
  select s.dono into v_dono from public.salas s where s.id = p_sala;
  if v_t.id is null or v_u.id is null or v_dono is null or p_bytes is null then return 'Site Sem Espaço'; end if;
  select r.bytes into v_tem from sala_interno.midia_no_r2 r where r.caminho = p_caminho;
  v_tem := coalesce(v_tem, 0);
  v_fica := greatest(v_tem, p_bytes);
  if v_u.bytes - v_tem + v_fica > v_t.midia_global_bytes then return 'Site Sem Espaço'; end if;
  if p_bytes > (case when sala_interno.ler_caminho(p_caminho) ->> 'tipo' = 'material' then v_t.midia_material_bytes
      else v_t.midia_arquivo_bytes end) then
    return 'Imagem Grande Demais';
  end if;
  -- A faixa do apoio é a do dono da Sala, e a Sala guarda o limite (sala_apoio) para quem vencer no meio dela.
  perform sala_interno.guardar_apoio(p_sala, v_dono);
  select * into v_f from sala_interno.faixa_da_conta(v_dono);
  select * into v_g from sala_interno.sala_apoio g where g.sala_id = p_sala and g.ate >= (now() at time zone 'America/Sao_Paulo')::date;
  v_gratis := v_f.faixa is null and v_g.sala_id is null;
  -- Regravar no mesmo caminho um arquivo que não passa do já autorizado não ocupa nada: não pergunta por Sala, conta nem
  -- pelo corte do gratuito. Compara só com midia_no_r2, nunca com o registro. Sem isto, a Sala acima de um teto não
  -- atualiza mais o bloco mascarado, e o jogador fica com o que já devia ter perdido.
  if v_tem = 0 or p_bytes > v_tem then
    if v_gratis and v_u.bytes - v_tem + v_fica > v_t.midia_gratuito_bytes then
      return 'Site Sem Espaço';
    end if;
    select coalesce(sum(greatest(coalesce(r.bytes, 0), coalesce(m.bytes, 0))), 0), count(*) into v_soma, v_n
    from (select x.caminho, x.bytes from sala_interno.midia_no_r2 x where x.sala_id = p_sala) r
    full join (select x.caminho, x.bytes from public.sala_midia x where x.sala_id = p_sala) m on m.caminho = r.caminho
    where coalesce(r.caminho, m.caminho) <> p_caminho;
    if v_soma + v_fica > greatest(v_t.midia_sala_bytes, v_f.sala_bytes, v_g.sala_bytes)
       or v_n + 1 > greatest(v_t.midia_sala_arquivos, v_f.sala_arquivos, v_g.sala_arquivos) then
      return 'Sala Sem Espaço';
    end if;
    select coalesce(sum(r.bytes), 0) into v_soma from sala_interno.midia_no_r2 r where r.dono = v_dono;
    if v_soma - v_tem + v_fica > greatest(v_t.midia_conta_bytes, v_f.conta_bytes, v_g.conta_bytes) then
      return 'Conta Sem Espaço';
    end if;
  end if;
  -- Os envios do dia contam também a regravação: cada um é uma pergunta paga ao Worker.
  v_hoje := greatest(v_u.dia, (clock_timestamp() at time zone 'utc')::date);
  v_envios := case when v_u.dia = v_hoje then v_u.envios else 0 end;
  if v_envios + 1 > v_t.midia_envios_global_dia
     or (v_gratis and v_envios + 1 > v_t.midia_envios_gratuito_dia)
     or coalesce((select e.envios from sala_interno.midia_envios e where e.dia = v_hoje and e.conta = v_dono), 0) + 1
       > v_t.midia_envios_conta_dia then
    return 'Limite de Envios do Dia';
  end if;
  return null;
end $$;

-- ----------------------------------------------------------------------------
-- LEITURA DE FICHA NO MODELO 2 (T-68): o espectador não lê ficha nenhuma, e o
-- delegado lê a delegada só no escopo Mover e Agir, enquanto a delegação vale.
-- O modelo 1 segue igual.
-- ----------------------------------------------------------------------------

create or replace function sala_interno.pode_ler_ficha(p_sala uuid, p_combatente text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.sala_membros m
    join public.salas s on s.id = m.sala_id
    join public.sala_resumos r on r.sala_id = m.sala_id and r.combatente = p_combatente
    where m.sala_id = p_sala and m.conta = (select auth.uid()) and m.removido_em is null
      and (s.modelo = 1 or m.papel <> 'espectador')
      and (m.papel = 'mestre'
        or r.dono = m.conta
        or (r.tipo = 'criatura' and r.visao = 'aberta')
        or exists (
          select 1 from public.sala_compartilhamentos c
          where c.sala_id = r.sala_id and c.combatente = r.combatente and c.para = m.conta)
        or (s.modelo = 2 and exists (
          select 1 from public.sala_delegacoes d
          where d.sala_id = r.sala_id and d.combatente = r.combatente and d.para = m.conta
            and d.encerrada_em is null and not d.intervencao and d.escopo = 'moverEAgir'))))
$$;

-- ----------------------------------------------------------------------------
-- POLÍTICAS DO MODELO 2 (só SELECT)
-- ----------------------------------------------------------------------------

-- O delegado vê a criatura Oculta delegada a ele (D-12). Sem delegação (o
-- modelo 1 não tem), a política é a de antes.
drop policy if exists "membro le o resumo visivel" on public.sala_resumos;
create policy "membro le o resumo visivel" on public.sala_resumos for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (sala_interno.membro(sala_id) and (tipo = 'personagem' or visao <> 'oculta'))
    or sala_interno.delegado_de(sala_id, combatente, 'mover'));

-- O delegado no escopo Mover e Agir lê o pedido feito ao combatente delegado. O que alguém escreveu como Mestre só se lê
-- inteiro como Mestre: rebaixado, ele fica com a versão pública, e a rolagem da Oculta não tem nenhuma (T-68).
-- A escondida só volta a quem a fez como jogador (e aos Mestres).
drop policy if exists "quem ve todos le a operacao" on public.sala_operacoes;
create policy "quem ve todos le a operacao" on public.sala_operacoes for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (sala_interno.membro(sala_id)
      and ((autor = (select auth.uid()) and papel <> 'mestre' and especie in ('pedido', 'rolagem', 'chat'))
        or (not escondida
          and ((especie = 'pedido' and sala_interno.dono_de(sala_id, dados ->> 'alvo') is not distinct from (select auth.uid()))
            or (especie = 'pedido' and sala_interno.delegado_de(sala_id, dados ->> 'alvo', 'moverEAgir'))
            or sala_interno.pode_ler_todos(sala_id, envolvidos))))));

drop policy if exists "mestre le o encontro" on public.sala_encontro;
create policy "mestre le o encontro" on public.sala_encontro for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "mestre le a cena" on public.sala_cenas;
create policy "mestre le a cena" on public.sala_cenas for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "quem tem o bloco le a geometria" on public.sala_cena_blocos;
create policy "quem tem o bloco le a geometria" on public.sala_cena_blocos for select to authenticated
  using (sala_interno.mestre(sala_id) or sala_interno.tem_bloco(sala_id, cena_id, piso, bloco));

drop policy if exists "mestre le os tokens" on public.sala_tokens;
create policy "mestre le os tokens" on public.sala_tokens for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "mestre le a nevoa" on public.sala_nevoa;
create policy "mestre le a nevoa" on public.sala_nevoa for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "a conta le a propria vista de tokens" on public.sala_vista_tokens;
create policy "a conta le a propria vista de tokens" on public.sala_vista_tokens for select to authenticated
  using (conta = (select auth.uid()) and epoca = sala_interno.minha_epoca(sala_id));

drop policy if exists "a conta le a propria area" on public.sala_vista_area;
create policy "a conta le a propria area" on public.sala_vista_area for select to authenticated
  using (conta = (select auth.uid()) and epoca = sala_interno.minha_epoca(sala_id));

drop policy if exists "mestre le as memorias" on public.sala_memorias;
create policy "mestre le as memorias" on public.sala_memorias for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "a conta le os proprios blocos" on public.sala_acesso_blocos;
create policy "a conta le os proprios blocos" on public.sala_acesso_blocos for select to authenticated
  using (conta = (select auth.uid()) and epoca = sala_interno.minha_epoca(sala_id));

drop policy if exists "mestre le o projetor" on public.sala_projetor;
create policy "mestre le o projetor" on public.sala_projetor for select to authenticated
  using (sala_interno.mestre(sala_id));

drop policy if exists "publico com area le o desenho" on public.sala_desenhos;
create policy "publico com area le o desenho" on public.sala_desenhos for select to authenticated
  using (sala_interno.mestre(sala_id)
    -- A camada do Mestre fecha para quem desenhou nela e foi rebaixado (T-68).
    or (camada = 'publica' and ((autor = (select auth.uid()) and sala_interno.membro(sala_id))
      or (sala_interno.no_publico(sala_id, publico)
        -- A nota solta não tem lugar, e chega a todo o público dela que está na cena, em qualquer piso (autor, 2026-12-25).
        and case when dados ->> 'tipo' = 'nota' and dados ->> 'x' is null and dados ->> 'y' is null
          then sala_interno.na_cena(sala_id, cena_id) else sala_interno.tem_area(sala_id, cena_id, piso) end))));

drop policy if exists "publico le o material" on public.sala_materiais;
create policy "publico le o material" on public.sala_materiais for select to authenticated
  using (sala_interno.mestre(sala_id) or sala_interno.no_publico(sala_id, publico));

drop policy if exists "membro le a extensao ativa" on public.sala_extensoes;
create policy "membro le a extensao ativa" on public.sala_extensoes for select to authenticated
  using (sala_interno.mestre(sala_id) or (ativa and sala_interno.membro(sala_id)));

drop policy if exists "mestre le o conteudo da extensao" on public.sala_extensoes_mestre;
create policy "mestre le o conteudo da extensao" on public.sala_extensoes_mestre for select to authenticated
  using (sala_interno.mestre(sala_id));

-- Quem concedeu lê por ser o dono ou Mestre, nunca só por ter concedido: o co-Mestre rebaixado leria o id da Oculta (T-68).
drop policy if exists "dono delegado e mestre leem a delegacao" on public.sala_delegacoes;
create policy "dono delegado e mestre leem a delegacao" on public.sala_delegacoes for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (sala_interno.membro(sala_id) and (para = (select auth.uid())
      or sala_interno.dono_de(sala_id, combatente) is not distinct from (select auth.uid()))));

drop policy if exists "quem pediu le o pedido de movimento" on public.sala_pedidos_movimento;
create policy "quem pediu le o pedido de movimento" on public.sala_pedidos_movimento for select to authenticated
  using (sala_interno.mestre(sala_id) or (autor = (select auth.uid()) and sala_interno.membro(sala_id)));

drop policy if exists "publico do momento le a trilha" on public.sala_movimentos;
create policy "publico do momento le a trilha" on public.sala_movimentos for select to authenticated
  using (sala_interno.mestre(sala_id) or ((select auth.uid()) = any (publico) and sala_interno.membro(sala_id)));

drop policy if exists "mestre le a midia" on public.sala_midia;
create policy "mestre le a midia" on public.sala_midia for select to authenticated
  using (sala_interno.mestre(sala_id));

-- Recusadas no modelo 2 (seção 4.3): o Mestre põe e tira combatente, visão e dono pelo lance,
-- e o jogador traz e tira o próprio personagem por trazer_personagem e retirar_personagem.
create or replace function public.adicionar_combatente(
  p_sala uuid, p_combatente text, p_tipo text, p_nome text,
  p_lado text default null, p_visao text default null, p_dono uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir(p_sala);
  v_conta uuid := auth.uid();
  v_r     public.sala_resumos;
  v_dono  uuid;
  v_lado  text;
  v_visao text;
  v_nome  text := left(btrim(coalesce(p_nome, '')), 120);
  v_teto  integer;
begin
  if sala_interno.modelo(p_sala) = 2 then raise exception 'Atualize a Página'; end if;
  if v_papel = 'espectador' then raise exception 'Sem Permissão'; end if;
  if p_tipo is null or p_tipo not in ('personagem', 'criatura', 'marcador') then raise exception 'Operação Inválida'; end if;
  if p_combatente is null or p_combatente !~ '^[A-Za-z0-9_:.-]{1,100}$' then raise exception 'Operação Inválida'; end if;
  if v_nome = '' then v_nome := 'Combatente'; end if;
  if p_lado is not null and p_lado not in ('inimigo', 'jogador', 'aliado') then raise exception 'Operação Inválida'; end if;
  if p_visao is not null and p_visao not in ('oculta', 'nome', 'barra', 'aberta') then raise exception 'Operação Inválida'; end if;
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is not null then
    if v_papel = 'mestre' then
      update public.sala_resumos r set nome = v_nome, lado = coalesce(p_lado, r.lado), atualizado_em = now()
      where r.id = v_r.id and (r.nome, r.lado) is distinct from (v_nome, coalesce(p_lado, r.lado));
    elsif v_r.dono is not distinct from v_conta then
      update public.sala_resumos r set nome = v_nome, atualizado_em = now() where r.id = v_r.id and r.nome <> v_nome;
    else
      raise exception 'Combatente Repetido';
    end if;
    return;
  end if;
  select t.combatentes_por_sala into v_teto from sala_interno.tetos t where t.id;
  if (select count(*) from public.sala_resumos r where r.sala_id = p_sala) >= v_teto then
    raise exception 'Combatentes Demais';
  end if;
  if v_papel = 'jogador' then
    if p_tipo <> 'personagem' then raise exception 'Sem Permissão'; end if;
    v_dono := v_conta;
    v_lado := 'jogador';
  else
    if p_dono is not null and not exists (select 1 from public.sala_membros m where m.sala_id = p_sala
        and m.conta = p_dono and m.removido_em is null and m.papel in ('mestre', 'jogador')) then
      raise exception 'Membro Ausente';
    end if;
    v_dono := p_dono;
    v_lado := coalesce(p_lado, case when p_tipo = 'personagem' then 'jogador' else 'inimigo' end);
  end if;
  v_visao := case
    when p_tipo = 'personagem' then null
    when v_papel = 'mestre' and p_visao is not null then p_visao
    when p_tipo = 'criatura' then 'oculta'
    when v_lado = 'inimigo' then 'oculta'
    else 'nome' end;
  insert into public.sala_resumos (sala_id, combatente, tipo, dono, visao, nome, lado)
  values (p_sala, p_combatente, p_tipo, v_dono, v_visao, v_nome, v_lado);
  perform sala_interno.recalcular_ordem(p_sala);
end $$;
create or replace function public.remover_combatente(p_sala uuid, p_combatente text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir(p_sala);
  v_r     public.sala_resumos := sala_interno.resumo_visivel(p_sala, p_combatente, v_papel);
begin
  if sala_interno.modelo(p_sala) = 2 then raise exception 'Atualize a Página'; end if;
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if not (v_papel = 'mestre' or (v_papel = 'jogador' and v_r.dono is not distinct from auth.uid())) then raise exception 'Sem Permissão'; end if;
  delete from public.sala_resumos r where r.id = v_r.id;
  perform sala_interno.recalcular_ordem(p_sala);
end $$;
create or replace function public.definir_visao(p_sala uuid, p_combatente text, p_visao text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_r public.sala_resumos;
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if sala_interno.modelo(p_sala) = 2 then raise exception 'Atualize a Página'; end if;
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo = 'personagem' or p_visao is null or p_visao not in ('oculta', 'nome', 'barra', 'aberta') then
    raise exception 'Operação Inválida';
  end if;
  update public.sala_resumos r set visao = p_visao, atualizado_em = now(),
    publico = sala_interno.resumo_por_visao(
      (select c.completo from sala_interno.resumos_completos c where c.resumo_id = r.id), r.tipo, p_visao)
  where r.id = v_r.id and r.visao is distinct from p_visao;
  perform sala_interno.recalcular_ordem(p_sala);
end $$;
create or replace function public.definir_dono(p_sala uuid, p_combatente text, p_dono uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_r public.sala_resumos;
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if sala_interno.modelo(p_sala) = 2 then raise exception 'Atualize a Página'; end if;
  v_r := sala_interno.resumo_de(p_sala, p_combatente);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo = 'marcador' then raise exception 'Operação Inválida'; end if;
  if p_dono is not null and not exists (select 1 from public.sala_membros m where m.sala_id = p_sala
      and m.conta = p_dono and m.removido_em is null and m.papel in ('mestre', 'jogador')) then
    raise exception 'Membro Ausente';
  end if;
  update public.sala_resumos r set dono = p_dono, atualizado_em = now()
  where r.id = v_r.id and r.dono is distinct from p_dono;
end $$;
create or replace function public.gravar_estado(
  p_sala uuid, p_status text, p_rodada integer, p_config jsonb, p_ordem text[], p_vez text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if sala_interno.modelo(p_sala) = 2 then raise exception 'Atualize a Página'; end if;
  if p_status is null or p_status not in ('planejando', 'ativo', 'finalizado')
     or p_rodada is null or p_rodada not between 1 and 100000
     or jsonb_typeof(p_config) is distinct from 'object' or octet_length(p_config::text) > 4096
     or p_ordem is null or cardinality(p_ordem) > 500
     or exists (select 1 from unnest(p_ordem) as c where c is null or c !~ '^[A-Za-z0-9_:.-]{1,100}$')
     or (p_vez is not null and p_vez !~ '^[A-Za-z0-9_:.-]{1,100}$') then
    raise exception 'Operação Inválida';
  end if;
  update public.sala_estado e set status = p_status, rodada = p_rodada, config = p_config, atualizado_em = now()
  where e.sala_id = p_sala and (e.status, e.rodada, e.config) is distinct from (p_status, p_rodada, p_config);
  update public.sala_ordem_mestre o set ordem = p_ordem, vez = p_vez, atualizado_em = now()
  where o.sala_id = p_sala and (o.ordem, o.vez) is distinct from (p_ordem, p_vez);
  perform sala_interno.recalcular_ordem(p_sala);
end $$;

-- Quanto as fichas e sessões de uma Sala ocupam no banco (o tamanho guardado, já comprimido).
create or replace function sala_interno.fichas_bytes(p_sala uuid)
returns bigint language sql volatile security definer set search_path = '' as $$
  select coalesce(sum(pg_column_size(f.dados)), 0)::bigint from public.sala_fichas f where f.sala_id = p_sala
$$;
-- Só o crescimento recusa: a luta que já está acima do teto (baixado depois) segue gravando o que não cresce.
create or replace function sala_interno.conferir_fichas(p_sala uuid, p_antes bigint)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare v_agora bigint := sala_interno.fichas_bytes(p_sala);
begin
  if v_agora > p_antes and v_agora > (select t.fichas_bytes_por_sala from sala_interno.tetos t where t.id) then
    raise exception 'Fichas da Sala no Limite';
  end if;
end $$;

-- Modelo 2: a sessão é de quem controla o combatente (controla, escopo Mover e Agir), com versão.
-- A ficha segue só do dono. O delegado acha a criatura Oculta delegada a ele.
create or replace function public.gravar_ficha(p_sala uuid, p_combatente text, p_parte text, p_dados jsonb, p_versao bigint)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir(p_sala);
  v_conta  uuid := auth.uid();
  v_modelo smallint := sala_interno.modelo(p_sala);
  v_r      public.sala_resumos := case when v_modelo = 2 then sala_interno.visivel_vtt(p_sala, p_combatente, v_papel)
    else sala_interno.resumo_visivel(p_sala, p_combatente, v_papel) end;
  v_id     uuid;
  v_versao bigint;
  v_antes  bigint;
begin
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo = 'marcador' then raise exception 'Combatente sem Ficha'; end if;
  if p_parte is null or p_parte not in ('ficha', 'sessao') then raise exception 'Operação Inválida'; end if;
  if v_papel = 'espectador'
     or (p_parte = 'ficha' and not (v_r.dono is not distinct from v_conta or (v_r.dono is null and v_papel = 'mestre')))
     or (p_parte = 'sessao' and not (case when v_modelo = 2 then sala_interno.controla(p_sala, p_combatente, 'moverEAgir')
       else (v_r.dono is not distinct from v_conta or v_papel = 'mestre') end)) then
    raise exception 'Sem Permissão';
  end if;
  if jsonb_typeof(p_dados) is distinct from 'object' then raise exception 'Operação Inválida'; end if;
  if octet_length(p_dados::text) > 1900000 then raise exception 'Ficha Grande Demais'; end if;
  select f.id, f.versao into v_id, v_versao from public.sala_fichas f
  where f.sala_id = p_sala and f.combatente = p_combatente and f.parte = p_parte for update;
  v_antes := sala_interno.fichas_bytes(p_sala);
  if v_id is null then
    if coalesce(p_versao, 0) <> 0 then raise exception 'Versão Mudou' using detail = '0'; end if;
    insert into public.sala_fichas (sala_id, combatente, parte, dados, versao, atualizado_por)
    values (p_sala, p_combatente, p_parte, p_dados, 1, v_conta);
    perform sala_interno.conferir_fichas(p_sala, v_antes);
    return 1;
  end if;
  if p_versao is distinct from v_versao then raise exception 'Versão Mudou' using detail = v_versao::text; end if;
  update public.sala_fichas f set dados = p_dados, versao = v_versao + 1, atualizado_em = now(), atualizado_por = v_conta
  where f.id = v_id;
  perform sala_interno.conferir_fichas(p_sala, v_antes);
  return v_versao + 1;
end $$;

-- Modelo 2 (Onda 7, 2026-12-21, a seção 4.3 deixava "a confirmar em T-28"): o resumo continua vindo da ficha,
-- porque o lance só cobre a Vida do marcador (recusado aqui como antes, Combatente sem Ficha). Quem publica é
-- quem controla o combatente com Mover e Agir (Mestre, dono ou delegado, D-11 e D-12: Mover e Agir dá os PV
-- no mapa e o uso da ficha), o mesmo de gravar_ficha (sessão). O delegado acha a criatura Oculta delegada a
-- ele, e o corte público é o do modelo 2 (resumo_por_visao_vtt), o mesmo que o lance usa. No modelo 1 nada
-- muda: o dono ou o Mestre, com o resumo_por_visao.
create or replace function public.publicar_resumo(p_sala uuid, p_combatente text, p_resumo jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_papel    text := sala_interno.abrir(p_sala);
  v_modelo   smallint := sala_interno.modelo(p_sala);
  v_r        public.sala_resumos := case when v_modelo = 2 then sala_interno.visivel_vtt(p_sala, p_combatente, v_papel)
    else sala_interno.resumo_visivel(p_sala, p_combatente, v_papel) end;
  v_completo jsonb;
  v_publico  jsonb;
begin
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_papel = 'espectador'
     or not (case when v_modelo = 2 then sala_interno.controla(p_sala, p_combatente, 'moverEAgir')
       else (v_papel = 'mestre' or (v_papel = 'jogador' and v_r.dono is not distinct from auth.uid())) end) then
    raise exception 'Sem Permissão';
  end if;
  if v_r.tipo = 'marcador' then raise exception 'Combatente sem Ficha'; end if;
  if jsonb_typeof(p_resumo) is distinct from 'object' or octet_length(p_resumo::text) > 16384 then
    raise exception 'Operação Inválida';
  end if;
  v_completo := sala_interno.resumo_saneado(p_resumo);
  insert into sala_interno.resumos_completos (resumo_id, completo) values (v_r.id, v_completo)
  on conflict (resumo_id) do update set completo = excluded.completo, atualizado_em = now();
  v_publico := case when v_modelo = 2 then sala_interno.resumo_por_visao_vtt(v_completo, v_r.tipo, v_r.visao)
    else sala_interno.resumo_por_visao(v_completo, v_r.tipo, v_r.visao) end;
  update public.sala_resumos r set publico = v_publico, atualizado_em = now()
  where r.id = v_r.id and r.publico is distinct from v_publico;
end $$;

-- Modelo 2: responde o Mestre ou quem controla o alvo, e ao aceitar confere de novo se quem pediu
-- ainda controla o combatente com que agiu (Controle Retomado).
create or replace function public.responder_pedido(p_sala uuid, p_pedido text, p_aceitar boolean, p_operacao jsonb default null)
returns table (id uuid, seq bigint, publica_id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_papel text := sala_interno.abrir(p_sala);
  v_conta uuid := auth.uid();
  v_p     public.sala_operacoes;
  v_dados jsonb;
  v_id    uuid;
  v_seq   bigint;
  v_pub   uuid;
  v_modelo smallint := sala_interno.modelo(p_sala);
begin
  select * into v_p from public.sala_operacoes o
  where o.sala_id = p_sala and o.operacao_id = p_pedido and o.especie = 'pedido' for update;
  if v_p.id is null then raise exception 'Pedido Ausente'; end if;
  if not (v_papel = 'mestre' or (v_papel = 'jogador' and (case when v_modelo = 2
      then sala_interno.controla(p_sala, v_p.dados ->> 'alvo', 'moverEAgir')
      else sala_interno.dono_de(p_sala, v_p.dados ->> 'alvo') is not distinct from v_conta end))) then
    raise exception 'Pedido Ausente';
  end if;
  if v_p.estado_pedido <> 'pendente' then raise exception 'Pedido Respondido'; end if;
  if coalesce(p_aceitar, false) then
    if v_modelo = 2 and exists (select 1 from unnest(array[
          case when jsonb_typeof(v_p.dados #> '{autor,combatente}') = 'string' then v_p.dados #>> '{autor,combatente}' end,
          case when jsonb_typeof(v_p.dados #> '{entrada,aplicadorId}') = 'string'
            then nullif(nullif(nullif(v_p.dados #>> '{entrada,aplicadorId}', 'proprio'), ''), v_p.dados ->> 'alvo') end]) as x(c)
        where x.c is not null and not sala_interno.controla_conta(p_sala, v_p.autor, x.c, 'moverEAgir')) then
      raise exception 'Controle Retomado';
    end if;
    if jsonb_typeof(p_operacao) is distinct from 'object' or octet_length(p_operacao::text) > 131072
       or p_operacao ->> 'id' is distinct from p_pedido
       or p_operacao ->> 'alvo' is distinct from v_p.dados ->> 'alvo'
       or p_operacao ->> 'tipo' is distinct from v_p.dados ->> 'tipo'
       or jsonb_typeof(p_operacao -> 'delta') is distinct from 'array' then
      raise exception 'Operação Inválida';
    end if;
    v_dados := p_operacao || jsonb_build_object(
      'autor', v_p.dados -> 'autor',
      'pedido', jsonb_build_object('estado', 'aceito',
        'por', jsonb_build_object('conta', v_conta::text, 'papel', v_papel),
        'em', floor(extract(epoch from now()) * 1000)::bigint,
        'pedidoEm', v_p.dados -> 'quando'));
    select r.id, r.seq, r.publica_id into v_id, v_seq, v_pub
    from sala_interno.inserir_operacao(p_sala, v_conta, v_papel, 'operacao', v_dados, false, null, v_p.id) as r;
  end if;
  update public.sala_operacoes o set estado_pedido = case when coalesce(p_aceitar, false) then 'aceito' else 'recusado' end,
    respondido_por = v_conta, respondido_em = now()
  where o.id = v_p.id;
  update public.sala_operacoes_publicas p set estado_pedido = case when coalesce(p_aceitar, false) then 'aceito' else 'recusado' end
  where p.id = v_p.publica_id;
  if v_id is null then
    return query select v_p.id, v_p.seq, v_p.publica_id; return;
  end if;
  return query select v_id, v_seq, v_pub;
end $$;

-- Modelo 2: remover encerra as delegações do removido, recusa os pedidos dele e sobe a época dele e
-- as dos tópicos (Mestres e todos), na mesma transação (seção 4.9).
create or replace function public.remover_membro(p_sala uuid, p_conta uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.sala_membros;
  v_dono uuid;
  v_d    uuid;
begin
  if sala_interno.abrir(p_sala) <> 'mestre' then raise exception 'Sem Permissão'; end if;
  select s.dono into v_dono from public.salas s where s.id = p_sala;
  select * into v_m from public.sala_membros m where m.sala_id = p_sala and m.conta = p_conta and m.removido_em is null;
  if v_m.id is null then raise exception 'Membro Ausente'; end if;
  if p_conta = v_dono or p_conta = auth.uid() or (v_m.papel = 'mestre' and auth.uid() <> v_dono) then
    raise exception 'Sem Permissão';
  end if;
  update public.sala_membros m set removido_em = now() where m.id = v_m.id;
  if sala_interno.modelo(p_sala) = 2 then
    for v_d in select d.id from public.sala_delegacoes d
        where d.sala_id = p_sala and d.para = p_conta and d.encerrada_em is null loop
      perform sala_interno.fechar_delegacao(v_d, 'revogada');
    end loop;
    update public.sala_pedidos_movimento pm set estado = 'recusado', motivo = 'Controle Retomado', respondido_em = now()
    where pm.sala_id = p_sala and pm.autor = p_conta and pm.estado = 'pendente';
    with r as (
      update public.sala_operacoes o set estado_pedido = 'recusado', respondido_em = now()
      where o.sala_id = p_sala and o.especie = 'pedido' and o.estado_pedido = 'pendente' and o.autor = p_conta
      returning o.publica_id)
    update public.sala_operacoes_publicas p set estado_pedido = 'recusado' from r where p.id = r.publica_id;
    perform sala_interno.subir_epoca_conta(p_sala, p_conta);
    update public.salas s set epoca_mestres = s.epoca_mestres + 1, epoca_todos = s.epoca_todos + 1 where s.id = p_sala;
    perform sala_interno.subir_canonico(p_sala);
  end if;
end $$;

-- Modelo 2: rebaixar sobe a época da conta e a do tópico dos Mestres na mesma transação.
create or replace function public.promover_mestre(p_sala uuid, p_conta uuid, p_ligado boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_m    public.sala_membros;
  v_dono uuid;
begin
  perform sala_interno.abrir(p_sala);
  select s.dono into v_dono from public.salas s where s.id = p_sala;
  if auth.uid() <> v_dono then raise exception 'Sem Permissão'; end if;
  select * into v_m from public.sala_membros m where m.sala_id = p_sala and m.conta = p_conta and m.removido_em is null;
  if v_m.id is null then raise exception 'Membro Ausente'; end if;
  if p_conta = v_dono then raise exception 'Sem Permissão'; end if;
  if coalesce(p_ligado, true) then
    update public.sala_membros m set papel = 'mestre' where m.id = v_m.id and m.papel <> 'mestre';
  else
    update public.sala_membros m set papel = 'jogador' where m.id = v_m.id and m.papel = 'mestre';
    if found and sala_interno.modelo(p_sala) = 2 then
      perform sala_interno.subir_epoca_conta(p_sala, p_conta);
      update public.salas s set epoca_mestres = s.epoca_mestres + 1 where s.id = p_sala;
      perform sala_interno.subir_canonico(p_sala);
    end if;
  end if;
end $$;

-- criar_sala ganha p_modelo, limitado pelo interruptor modelo_maximo_salas_novas. O build antigo
-- não pede e fica no 1. Sala do modelo 2 nasce com o segredo do Apelido Opaco e a versão canônica.
drop function if exists public.criar_sala(text, text, text);
create or replace function public.criar_sala(p_grupo text, p_senha text, p_nome text default 'Encontro',
  p_modelo integer default 1)
returns table (sala_id uuid, codigo text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_conta  uuid := sala_interno.conta();
  v_t      sala_interno.tetos;
  v_id     uuid;
  v_codigo text;
  v_nome   text := left(btrim(coalesce(p_nome, '')), 120);
  v_modelo smallint;
begin
  perform sala_interno.varrer(false);
  if p_grupo is null or p_grupo not in ('site', 'afty', 'eradeouro', 'eclesiastes') then raise exception 'Grupo Desconhecido'; end if;
  perform sala_interno.validar_senha(p_senha);
  if v_nome = '' then v_nome := 'Encontro'; end if;
  select * into v_t from sala_interno.tetos t where t.id;
  if p_modelo is not null and p_modelo not in (1, 2) then raise exception 'Operação Inválida'; end if;
  v_modelo := least(coalesce(p_modelo, 1), v_t.modelo_maximo_salas_novas);
  -- Duas criações ao mesmo tempo da mesma conta passariam juntas pela contagem.
  perform pg_advisory_xact_lock(hashtextextended('sala_criar:' || v_conta::text, 0));
  -- Limite nulo é sem limite: a comparação dá nulo, e o if não entra.
  if (select count(*) from public.salas s
      where s.dono = v_conta and s.status = 'aberta' and not sala_interno.parou(s.ultima_atividade)) >= sala_interno.limite_de_salas(v_conta) then
    raise exception 'Limite de Salas Abertas';
  end if;
  -- As fechadas também contam: guardam sessões, Registro e mídia até a varredura (2026-12-23).
  if (select count(*) from public.salas s where s.dono = v_conta and s.criada_em > now() - interval '24 hours') >= v_t.salas_por_dia then
    raise exception 'Limite de Salas por Dia';
  end if;
  -- Para quem o apoio dá mais Salas que as de todos, as guardadas nunca barram antes do limite de abertas: sobram pelo menos 10
  -- para as fechadas. Sem limite de abertas não há o de guardadas. Sem apoio, vale só salas_guardadas. O por dia vale para todos.
  if (select count(*) from public.salas s where s.dono = v_conta)
       >= greatest(v_t.salas_guardadas, case when sala_interno.limite_de_salas(v_conta) > v_t.salas_por_mestre
         then sala_interno.limite_de_salas(v_conta) + 10 end)
     and sala_interno.limite_de_salas(v_conta) is not null then
    raise exception 'Limite de Salas Guardadas';
  end if;
  for i in 1 .. 20 loop
    v_codigo := sala_interno.gerar_codigo();
    begin
      insert into public.salas (codigo, grupo, nome, dono, senha_hash, modelo)
      values (v_codigo, p_grupo, v_nome, v_conta, extensions.crypt(p_senha, extensions.gen_salt('bf', 8)), v_modelo)
      returning salas.id into v_id;
      exit;
    exception when unique_violation then
      v_id := null;
    end;
  end loop;
  if v_id is null then raise exception 'Código Indisponível'; end if;
  insert into public.sala_membros (sala_id, conta, papel, nome, avatar)
  select v_id, v_conta, 'mestre', d.nome, d.avatar from sala_interno.descricao(v_conta) as d;
  insert into public.sala_estado (sala_id) values (v_id);
  insert into public.sala_ordem_mestre (sala_id) values (v_id);
  if v_modelo = 2 then
    insert into sala_interno.segredos (sala_id, segredo) values (v_id, encode(extensions.gen_random_bytes(32), 'hex'));
    insert into sala_interno.canonico (sala_id) values (v_id);
  end if;
  return query select v_id, v_codigo;
end $$;

-- entrar_na_sala ganha p_build. No modelo 2, Mestre com build menor que versao_minima_cliente
-- recebe Atualize a Página (antes da volta do membro), e ninguém novo entra antes de o Mestre publicar
-- o Encontro preparado (o primeiro lance): Sala em Preparo.
drop function if exists public.entrar_na_sala(text, text, text);
create or replace function public.entrar_na_sala(p_codigo text, p_senha text, p_papel text default 'jogador',
  p_build integer default null)
returns table (sala_id uuid, papel text, erro text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_conta uuid := sala_interno.conta();
  v_t     sala_interno.tetos;
  v_s     public.salas;
  v_m     public.sala_membros;
  v_papel text := case when p_papel = 'espectador' then 'espectador' else 'jogador' end;
begin
  perform sala_interno.varrer(false);
  select * into v_t from sala_interno.tetos t where t.id;
  select * into v_s from public.salas s
  where s.codigo = upper(btrim(coalesce(p_codigo, ''))) and s.status = 'aberta'
  for update;
  if v_s.id is null or sala_interno.parou(v_s.ultima_atividade) then
    return query select null::uuid, null::text, 'Sala Ausente'::text; return;
  end if;
  select * into v_m from public.sala_membros m where m.sala_id = v_s.id and m.conta = v_conta;
  if v_s.modelo = 2 and v_m.id is not null and v_m.removido_em is null and v_m.papel = 'mestre'
     and coalesce(p_build, 0) < v_t.versao_minima_cliente then
    return query select null::uuid, null::text, 'Atualize a Página'::text; return;
  end if;
  if v_m.id is not null and v_m.removido_em is null then
    return query select v_s.id, v_m.papel, null::text; return;
  end if;
  if v_m.id is not null then
    return query select null::uuid, null::text, 'Removido da Sala'::text; return;
  end if;
  if v_s.trancada then
    return query select null::uuid, null::text, 'Sala Trancada'::text; return;
  end if;
  if (select count(*) from sala_interno.tentativas a
      where a.sala_id = v_s.id and a.conta = v_conta and a.em > now() - interval '1 hour') >= v_t.tentativas_por_hora
     or (select count(*) from sala_interno.tentativas a
      where a.conta = v_conta and a.em > now() - interval '1 hour') >= 3 * v_t.tentativas_por_hora then
    return query select null::uuid, null::text, 'Muitas Tentativas'::text; return;
  end if;
  if p_senha is null or extensions.crypt(p_senha, v_s.senha_hash) <> v_s.senha_hash then
    insert into sala_interno.tentativas (sala_id, conta) values (v_s.id, v_conta);
    return query select null::uuid, null::text, 'Senha Errada'::text; return;
  end if;
  if v_s.modelo = 2 and not exists (select 1 from public.sala_encontro e where e.sala_id = v_s.id) then
    return query select null::uuid, null::text, 'Sala em Preparo'::text; return;
  end if;
  if (select count(*) from public.sala_membros m where m.sala_id = v_s.id and m.removido_em is null) >= v_t.pessoas_por_sala then
    return query select null::uuid, null::text, 'Sala Cheia'::text; return;
  end if;
  insert into public.sala_membros (sala_id, conta, papel, nome, avatar)
  select v_s.id, v_conta, v_papel, d.nome, d.avatar from sala_interno.descricao(v_conta) as d;
  update public.salas s set ultima_atividade = now() where s.id = v_s.id;
  return query select v_s.id, v_papel, null::text;
end $$;

-- ----------------------------------------------------------------------------
-- O LANCE (C-18). Uma transação só, dentro de abrir(): grava o documento e as
-- sessões, deriva sala_estado, sala_ordem_mestre e sala_resumos (com a Vida do
-- marcador), expira as delegações vencidas pela virada, sobe a época de quem
-- perdeu acesso (uma por conta, T-68), grava os eventos com o id da regra de
-- T-03 e sobe a versão canônica.
-- ----------------------------------------------------------------------------

create or replace function sala_interno.aplicar_documento(p_sala uuid, p_conta uuid, p_papel text, p_op text,
  p_doc jsonb, p_sessoes jsonb, p_eventos jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_t       sala_interno.tetos;
  v_e       public.sala_encontro;
  v_versao  bigint;
  v_regras  jsonb;
  v_status  text;
  v_rodada  integer;
  v_ativo   text;
  v_config  jsonb;
  v_ids     text[];
  v_ocultos text[];
  v_donos   text[];
  v_barras  text[];
  v_junta   boolean;
  v_fechou  boolean := false;
  v_direito uuid[] := '{}'; -- quem perde o direito de ver, quem perde só o que via pelos outros, e quem só perde o lugar
  v_alheio  uuid[] := '{}';
  v_lugar   uuid[] := '{}';
  v_c       record;
  v_d       uuid;
  v_s       jsonb;
  v_tipo    text;
  v_fid     uuid;
  v_fver    bigint;
  v_ev      jsonb;
  v_pos     bigint;
  v_dados   jsonb;
  v_eid     text;
  v_antes   bigint;
begin
  select * into v_t from sala_interno.tetos t where t.id;
  perform sala_interno.validar_documento(p_doc, v_t.combatentes_por_sala);
  if jsonb_typeof(p_sessoes) is distinct from 'array' or jsonb_array_length(p_sessoes) > 500
     or jsonb_typeof(p_eventos) is distinct from 'array' or jsonb_array_length(p_eventos) > 64 then
    raise exception 'Operação Inválida';
  end if;
  if exists (select 1 from jsonb_array_elements(p_eventos) e
      where jsonb_typeof(e.value) is distinct from 'object'
        or coalesce(e.value ->> 'tipo', '') not in ('inicioDoTurno', 'fimDoTurno', 'novaRodada', 'tokenMovido',
          'tokenEntrouNaRegiao', 'portaMudou', 'operacaoAplicada', 'pedidoCriado', 'cenaTrocada',
          'comecar', 'turno', 'rodada', 'encerrar', 'reabrir', 'entrou', 'saiu')
        or coalesce(jsonb_typeof(e.value -> 'dados'), 'object') not in ('object', 'null')
        or octet_length(coalesce(e.value -> 'dados', '{}'::jsonb)::text) > 16384) then
    raise exception 'Operação Inválida';
  end if;

  v_status := p_doc ->> 'status';
  v_rodada := sala_interno.inteiro(p_doc -> 'rodada');
  v_ativo := case when jsonb_typeof(p_doc -> 'ativoId') = 'string' then p_doc ->> 'ativoId' end;
  v_config := jsonb_build_object('aceitarSozinho', coalesce(p_doc #> '{config,aceitarSozinho}' = 'true'::jsonb, false));

  select * into v_e from public.sala_encontro e where e.sala_id = p_sala for update;
  v_regras := case when p_doc ? 'regras' then jsonb_build_object('modo', p_doc #> '{regras,modo}',
      'excecoes', coalesce(p_doc #> '{regras,excecoes}', '{}'::jsonb))
    else coalesce(v_e.regras, '{"modo": "naVez", "excecoes": {}}'::jsonb) end;
  v_junta := sala_interno.compartilhada_de(v_e.documento);

  -- Dono novo só se for membro ativo (jogador ou Mestre), como definir_dono.
  for v_c in select d.dono from sala_interno.combatentes_do_documento(p_doc) d
      left join public.sala_resumos r on r.sala_id = p_sala and r.combatente = d.combatente
      where d.dono is not null and r.dono is distinct from d.dono loop
    if not exists (select 1 from public.sala_membros m where m.sala_id = p_sala and m.conta = v_c.dono
        and m.removido_em is null and m.papel in ('mestre', 'jogador')) then
      raise exception 'Membro Ausente';
    end if;
  end loop;

  if v_e.sala_id is null then
    v_versao := 1;
    insert into public.sala_encontro (sala_id, documento, regras, versao, atualizado_por)
    values (p_sala, p_doc, v_regras, v_versao, p_conta);
  else
    v_versao := v_e.versao + 1;
    update public.sala_encontro e set documento = p_doc, regras = v_regras, versao = v_versao,
      atualizado_por = p_conta, atualizado_em = now()
    where e.sala_id = p_sala;
  end if;
  -- O ENCERRAR do lance marca o Finalizado. O REABRIR desmarca. O lance comum não passa por aqui: cada UPDATE é uma mensagem do
  -- tempo real para cada Mestre (T-36).
  update public.sala_encontro e set
    finalizado_em = case when v_status = 'finalizado' then coalesce(e.finalizado_em, now()) end,
    finalizado_por = case when v_status = 'finalizado' then coalesce(e.finalizado_por, 'lance') end,
    encerrar_pendente = false
  where e.sala_id = p_sala and (e.finalizado_em, e.finalizado_por, e.encerrar_pendente) is distinct from (
    case when v_status = 'finalizado' then coalesce(e.finalizado_em, now()) end,
    case when v_status = 'finalizado' then coalesce(e.finalizado_por, 'lance') end, false);

  -- Quem saiu do documento: posição nula nas linhas de vista, delegações
  -- encerradas e pedidos de movimento recusados, antes de o resumo sair.
  select coalesce(array_agg(d.combatente), '{}') into v_ids from sala_interno.combatentes_do_documento(p_doc) d;
  for v_c in select r.combatente, t.cena_id, t.piso from public.sala_resumos r
      left join public.sala_tokens t on t.sala_id = p_sala and t.combatente = r.combatente
      where r.sala_id = p_sala and not (r.combatente = any (v_ids)) loop
    v_lugar := v_lugar || sala_interno.contas_do_olho(p_sala, v_c.combatente, v_c.cena_id, v_c.piso, v_junta);
    perform sala_interno.tirar_da_vista(p_sala, v_c.combatente, false);
    for v_d in select d.id from public.sala_delegacoes d
        where d.sala_id = p_sala and d.combatente = v_c.combatente and d.encerrada_em is null loop
      v_alheio := v_alheio || sala_interno.fechar_delegacao(v_d, 'revogada');
      v_fechou := true;
    end loop;
    update public.sala_pedidos_movimento pm set estado = 'recusado', motivo = 'Combatente Ausente', respondido_em = now()
    where pm.sala_id = p_sala and pm.combatente = v_c.combatente and pm.estado = 'pendente';
  end loop;
  delete from public.sala_resumos r where r.sala_id = p_sala and not (r.combatente = any (v_ids));

  -- Dono trocado: as delegações daquele combatente acabam, e o delegado e o dono antigo perdem o que viam por ele.
  select coalesce(array_agg(d.combatente), '{}') into v_donos
  from sala_interno.combatentes_do_documento(p_doc) d
  join public.sala_resumos r on r.sala_id = p_sala and r.combatente = d.combatente
  where r.dono is distinct from d.dono;
  for v_c in select r.combatente, r.dono from public.sala_resumos r
      where r.sala_id = p_sala and r.combatente = any (v_donos) loop
    for v_d in select d.id from public.sala_delegacoes d
        where d.sala_id = p_sala and d.combatente = v_c.combatente and d.encerrada_em is null loop
      v_alheio := v_alheio || sala_interno.fechar_delegacao(v_d, 'revogada');
      v_fechou := true;
    end loop;
    if v_c.dono is not null then v_direito := v_direito || v_c.dono; end if;
  end loop;

  -- Quem passa a Oculta: posição nula para quem não controla o token.
  select coalesce(array_agg(d.combatente), '{}') into v_ocultos
  from sala_interno.combatentes_do_documento(p_doc) d
  join public.sala_resumos r on r.sala_id = p_sala and r.combatente = d.combatente
  where d.visao = 'oculta' and r.visao is distinct from 'oculta';
  -- Quem deixa de mostrar a Barra de Vida: a faixa some da linha de quem não age por ele.
  select coalesce(array_agg(d.combatente), '{}') into v_barras
  from sala_interno.combatentes_do_documento(p_doc) d
  join public.sala_resumos r on r.sala_id = p_sala and r.combatente = d.combatente
  where d.visao in ('oculta', 'nome') and r.visao in ('barra', 'aberta');

  insert into public.sala_resumos as r (sala_id, combatente, tipo, dono, visao, nome, lado)
  select p_sala, d.combatente, d.tipo, d.dono, d.visao, d.nome, d.lado from sala_interno.combatentes_do_documento(p_doc) d
  on conflict (sala_id, combatente) do update set tipo = excluded.tipo, dono = excluded.dono, visao = excluded.visao,
    nome = excluded.nome, lado = excluded.lado, atualizado_em = now()
  where (r.tipo, r.dono, r.visao, r.nome, r.lado)
    is distinct from (excluded.tipo, excluded.dono, excluded.visao, excluded.nome, excluded.lado);

  -- A Vida do marcador vem do documento (o marcador não tem ficha).
  insert into sala_interno.resumos_completos as rc (resumo_id, completo)
  select r.id, d.vida from sala_interno.combatentes_do_documento(p_doc) d
  join public.sala_resumos r on r.sala_id = p_sala and r.combatente = d.combatente
  where d.tipo = 'marcador' and d.vida is not null
  on conflict (resumo_id) do update set completo = excluded.completo, atualizado_em = now()
  where rc.completo is distinct from excluded.completo;
  delete from sala_interno.resumos_completos rc
  using public.sala_resumos r, sala_interno.combatentes_do_documento(p_doc) d
  where rc.resumo_id = r.id and r.sala_id = p_sala and r.combatente = d.combatente and d.tipo = 'marcador' and d.vida is null;
  update public.sala_resumos r set publico = x.p, atualizado_em = now()
  from (select r2.id, sala_interno.resumo_por_visao_vtt(c.completo, r2.tipo, r2.visao) as p
        from public.sala_resumos r2 left join sala_interno.resumos_completos c on c.resumo_id = r2.id
        where r2.sala_id = p_sala) as x
  where r.id = x.id and r.publico is distinct from x.p;

  foreach v_tipo in array v_ocultos loop
    perform sala_interno.tirar_da_vista(p_sala, v_tipo, true);
  end loop;
  update public.sala_vista_tokens v set barra = null, atualizado_em = now()
  where v.sala_id = p_sala and v.combatente = any (v_barras) and v.barra is not null
    and not sala_interno.controla_conta(p_sala, v.conta, v.combatente, 'moverEAgir');
  foreach v_tipo in array v_donos loop
    perform sala_interno.vista_do_controle(p_sala, v_tipo);
  end loop;

  -- As sessões que a ação muda, cada uma com a versão esperada. Qualquer
  -- diferença recusa o lance inteiro.
  if jsonb_array_length(p_sessoes) > 0 then v_antes := sala_interno.fichas_bytes(p_sala); end if;
  for v_s in select value from jsonb_array_elements(p_sessoes) loop
    if jsonb_typeof(v_s) is distinct from 'object' or jsonb_typeof(v_s -> 'combatente') is distinct from 'string'
       or jsonb_typeof(v_s -> 'sessao') is distinct from 'object' or jsonb_typeof(v_s -> 'versaoEsperada') is distinct from 'number' then
      raise exception 'Operação Inválida';
    end if;
    if octet_length((v_s -> 'sessao')::text) > 1900000 then raise exception 'Ficha Grande Demais'; end if;
    select r.tipo into v_tipo from public.sala_resumos r where r.sala_id = p_sala and r.combatente = v_s ->> 'combatente';
    if v_tipo is null then raise exception 'Combatente Ausente'; end if;
    if v_tipo = 'marcador' then raise exception 'Combatente sem Ficha'; end if;
    select f.id, f.versao into v_fid, v_fver from public.sala_fichas f
    where f.sala_id = p_sala and f.combatente = v_s ->> 'combatente' and f.parte = 'sessao' for update;
    if coalesce(v_fver, 0) <> sala_interno.inteiro(v_s -> 'versaoEsperada') then
      raise exception 'Sessão Mudou' using detail = v_s ->> 'combatente';
    end if;
    if v_fid is null then
      insert into public.sala_fichas (sala_id, combatente, parte, dados, versao, atualizado_por)
      values (p_sala, v_s ->> 'combatente', 'sessao', v_s -> 'sessao', 1, p_conta);
    else
      update public.sala_fichas f set dados = v_s -> 'sessao', versao = v_fver + 1, atualizado_em = now(), atualizado_por = p_conta
      where f.id = v_fid;
    end if;
  end loop;
  if v_antes is not null then perform sala_interno.conferir_fichas(p_sala, v_antes); end if;

  update public.sala_estado e set status = v_status, rodada = v_rodada, config = v_config, atualizado_em = now()
  where e.sala_id = p_sala and (e.status, e.rodada, e.config) is distinct from (v_status, v_rodada, v_config);
  update public.sala_ordem_mestre o set ordem = x.ordem, vez = v_ativo, atualizado_em = now()
  from (select coalesce(array_agg(d.combatente order by d.total desc, d.modif desc, d.combatente collate "C"), '{}') as ordem
        from sala_interno.combatentes_do_documento(p_doc) d) as x
  where o.sala_id = p_sala and (o.ordem, o.vez) is distinct from (x.ordem, v_ativo);
  perform sala_interno.recalcular_ordem(p_sala);

  -- A expiração das delegações, contra a vez e a rodada, na mesma transação do avanço. O Fim do Turno é o do combatente delegado
  -- (A5, 2026-12-22): acaba quando a vez DELE passa, e não a que corria na concessão. Delegado já na vez dele, vale essa vez.
  for v_c in select d.id, d.ate, d.combatente, d.desde_rodada from public.sala_delegacoes d
      where d.sala_id = p_sala and d.encerrada_em is null loop
    if (v_c.ate = 'fimDoTurno' and (v_status = 'finalizado'
          or (v_e.documento ->> 'ativoId' = v_c.combatente and (v_ativo is distinct from v_c.combatente
            or v_rodada <> sala_interno.inteiro(v_e.documento -> 'rodada')))))
       or (v_c.ate = 'fimDaRodada' and (v_rodada > v_c.desde_rodada or v_status = 'finalizado'))
       or (v_c.ate = 'fimDoEncontro' and v_status = 'finalizado') then
      v_alheio := v_alheio || sala_interno.fechar_delegacao(v_c.id, 'expirada');
      v_fechou := true;
    end if;
  end loop;

  -- A PERDA DE ACESSO do lance. Visão Compartilhada desligada: todo jogador fica só com o que viu sozinho (o espectador
  -- segue com a visão do grupo). Arte do mapa de Padrão para Estrito: o bloco inteiro da borda não pode ficar com ninguém.
  if v_fechou then perform sala_interno.subir_versao_da_sala(p_sala); end if;
  if v_junta and not sala_interno.compartilhada_de(p_doc) then
    v_alheio := v_alheio || array(select m.conta from public.sala_membros m where m.sala_id = p_sala and m.papel = 'jogador');
  end if;
  if v_e.documento #>> '{regras,arteDoMapa}' = 'padrao' and p_doc #>> '{regras,arteDoMapa}' is distinct from 'padrao' then
    v_lugar := v_lugar || sala_interno.contas_com_vista(p_sala, null, null);
  end if;
  perform sala_interno.subir_epocas(p_sala, v_direito, v_alheio, v_lugar);

  -- Os eventos: todos ganham o id canônico (para a execução de macro), e os de
  -- sistema entram no Registro, com o público fixado agora pelas regras de hoje.
  for v_ev, v_pos in select e.value, e.ord - 1 from jsonb_array_elements(p_eventos) with ordinality as e(value, ord) loop
    v_tipo := v_ev ->> 'tipo';
    v_dados := case when jsonb_typeof(v_ev -> 'dados') = 'object' then v_ev -> 'dados' else '{}'::jsonb end;
    v_eid := p_op || ':' || v_tipo || ':' || v_pos;
    insert into sala_interno.eventos (sala_id, evento_id, op_id, tipo, posicao, dados, conta)
    values (p_sala, v_eid, p_op, v_tipo, v_pos, v_dados, p_conta);
    if v_tipo in ('comecar', 'turno', 'rodada', 'encerrar', 'reabrir', 'entrou', 'saiu') then
      perform sala_interno.inserir_operacao(p_sala, p_conta, p_papel, 'sistema',
        (v_dados - 'id' - 'evento' - 'autor') || jsonb_build_object('id', v_eid, 'evento', v_tipo,
          'autor', jsonb_build_object('conta', p_conta::text, 'papel', p_papel)), false, null, null);
    end if;
  end loop;
  if (select count(*) from sala_interno.eventos e where e.sala_id = p_sala) > 5500 then
    delete from sala_interno.eventos e where e.sala_id = p_sala and e.evento_id in (
      select e2.evento_id from sala_interno.eventos e2 where e2.sala_id = p_sala order by e2.em desc offset 5000);
  end if;

  perform sala_interno.subir_canonico(p_sala);
  return v_versao;
end $$;

-- O lance de um Mestre (C-18). Lance repetido devolve { versao, repetido: true }
-- a qualquer Mestre. Recusas: Versão Mudou (detalhe: a versão atual), Sessão
-- Mudou (detalhe: o combatente) e Modelo Errado. O primeiro lance (versão
-- esperada 0) publica o Encontro preparado e abre a Sala aos jogadores.
create or replace function public.gravar_encontro(p_sala uuid, p_lance jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, false);
  v_conta  uuid := auth.uid();
  v_op     text := p_lance ->> 'opId';
  v_esp    jsonb := p_lance -> 'esperado';
  v_l      sala_interno.lances;
  v_e      public.sala_encontro;
  v_versao bigint;
begin
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if jsonb_typeof(p_lance) is distinct from 'object' or jsonb_typeof(p_lance -> 'opId') is distinct from 'string'
     or (v_op !~ '^[A-Za-z0-9_:.-]+$' or char_length(v_op) > 512) or jsonb_typeof(v_esp) is distinct from 'object'
     or jsonb_typeof(v_esp -> 'versao') is distinct from 'number'
     or jsonb_typeof(p_lance -> 'documento') is distinct from 'object'
     or coalesce(jsonb_typeof(p_lance -> 'sessoes'), 'array') <> 'array'
     or coalesce(jsonb_typeof(p_lance -> 'eventos'), 'array') <> 'array' then
    raise exception 'Operação Inválida';
  end if;
  select * into v_l from sala_interno.lances l where l.sala_id = p_sala and l.op_id = v_op;
  if v_l.sala_id is not null then
    if v_l.rpc <> 'gravar_encontro' then raise exception 'Operação Repetida'; end if;
    return v_l.resultado || jsonb_build_object('repetido', true);
  end if;
  select * into v_e from public.sala_encontro e where e.sala_id = p_sala for update;
  if coalesce(v_e.versao, 0) <> sala_interno.inteiro(v_esp -> 'versao')
     or (v_e.sala_id is not null and (
       (v_esp ? 'status' and (v_esp ->> 'status') is distinct from (v_e.documento ->> 'status'))
       or (v_esp ? 'rodada' and sala_interno.inteiro(v_esp -> 'rodada') <> sala_interno.inteiro(v_e.documento -> 'rodada'))
       or (v_esp ? 'ativoId' and nullif(v_esp -> 'ativoId', 'null'::jsonb) is distinct from nullif(v_e.documento -> 'ativoId', 'null'::jsonb)))) then
    raise exception 'Versão Mudou' using detail = coalesce(v_e.versao, 0)::text;
  end if;
  v_versao := sala_interno.aplicar_documento(p_sala, v_conta, v_papel, v_op, p_lance -> 'documento',
    coalesce(p_lance -> 'sessoes', '[]'::jsonb), coalesce(p_lance -> 'eventos', '[]'::jsonb));
  perform sala_interno.lance_gravar(p_sala, v_op, v_versao, v_conta, 'gravar_encontro', jsonb_build_object('versao', v_versao));
  return jsonb_build_object('versao', v_versao, 'repetido', false);
end $$;

-- O jogador traz o próprio personagem (seção 4.3): o servidor monta o lance com
-- os campos mínimos (id, tipo, nome, dono, ficha ligada e iniciativa), e o
-- normalizarCombatente completa o resto na leitura. Repetir o p_op devolve o
-- gravado. Antes de o Mestre publicar o Encontro: Sala em Preparo.
create or replace function public.trazer_personagem(p_sala uuid, p_op text, p_combatente text, p_ficha_ref jsonb,
  p_nome text, p_iniciativa jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, false);
  v_conta  uuid := auth.uid();
  v_nome   text := left(btrim(coalesce(p_nome, '')), 120);
  v_l      sala_interno.lances;
  v_e      public.sala_encontro;
  v_novo   jsonb;
  v_doc    jsonb;
  v_versao bigint;
begin
  if v_papel <> 'jogador' then raise exception 'Sem Permissão'; end if;
  if p_op is null or (p_op !~ '^[A-Za-z0-9_:.-]+$' or char_length(p_op) > 512) then raise exception 'Operação Inválida'; end if;
  select * into v_l from sala_interno.lances l where l.sala_id = p_sala and l.op_id = p_op;
  if v_l.sala_id is not null then
    if v_l.rpc <> 'trazer_personagem' or v_l.conta is distinct from v_conta then raise exception 'Operação Repetida'; end if;
    return v_l.resultado || jsonb_build_object('repetido', true);
  end if;
  select * into v_e from public.sala_encontro e where e.sala_id = p_sala for update;
  if v_e.sala_id is null then raise exception 'Sala em Preparo'; end if;
  if p_combatente is null or p_combatente !~ '^[A-Za-z0-9_:.-]{1,100}$'
     or (p_ficha_ref is not null and (jsonb_typeof(p_ficha_ref) is distinct from 'object' or octet_length(p_ficha_ref::text) > 1024))
     or (p_iniciativa is not null and (jsonb_typeof(p_iniciativa) is distinct from 'object' or octet_length(p_iniciativa::text) > 1024)) then
    raise exception 'Operação Inválida';
  end if;
  if exists (select 1 from jsonb_array_elements(coalesce(v_e.documento -> 'combatentes', '[]'::jsonb)) c
      where c ->> 'id' = p_combatente
        or (jsonb_typeof(p_ficha_ref -> 'id') = 'string' and c #>> '{fichaRef,id}' = p_ficha_ref ->> 'id')) then
    raise exception 'Combatente Repetido';
  end if;
  if v_nome = '' then v_nome := 'Combatente'; end if;
  v_novo := jsonb_build_object('id', p_combatente, 'tipo', 'personagem', 'nome', v_nome,
      'dono', jsonb_build_object('conta', v_conta::text, 'papel', 'jogador'), 'flags', jsonb_build_object('lado', 'jogador'))
    || case when jsonb_typeof(p_ficha_ref -> 'id') = 'string' then jsonb_build_object('fichaRef', jsonb_build_object(
         'chave', case when jsonb_typeof(p_ficha_ref -> 'chave') = 'string' then left(p_ficha_ref ->> 'chave', 200) end,
         'id', left(p_ficha_ref ->> 'id', 200))) else '{}'::jsonb end
    || case when p_iniciativa is not null then jsonb_build_object('iniciativa', jsonb_build_object(
         'rolagem', case when jsonb_typeof(p_iniciativa -> 'rolagem') = 'number' then sala_interno.inteiro(p_iniciativa -> 'rolagem') end,
         'mod', sala_interno.inteiro(p_iniciativa -> 'mod'),
         'total', case when jsonb_typeof(p_iniciativa -> 'total') = 'number' then sala_interno.inteiro(p_iniciativa -> 'total') end,
         'manual', coalesce(p_iniciativa -> 'manual' = 'true'::jsonb, false))) else '{}'::jsonb end;
  v_doc := jsonb_set(v_e.documento, '{combatentes}',
    coalesce(v_e.documento -> 'combatentes', '[]'::jsonb) || jsonb_build_array(v_novo));
  v_versao := sala_interno.aplicar_documento(p_sala, v_conta, v_papel, p_op, v_doc, '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('tipo', 'entrou', 'dados', jsonb_build_object('combatente', p_combatente))));
  perform sala_interno.lance_gravar(p_sala, p_op, v_versao, v_conta, 'trazer_personagem',
    jsonb_build_object('versao', v_versao, 'combatente', p_combatente));
  return jsonb_build_object('versao', v_versao, 'combatente', p_combatente, 'repetido', false);
end $$;

-- Só o dono tira o próprio personagem: sai do documento e da ordem, as
-- delegações dele acabam, as linhas de vista ficam com posição nula e a vez
-- segue a regra do Remover (quem estava na vez deixa a vez vazia).
create or replace function public.retirar_personagem(p_sala uuid, p_op text, p_combatente text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, false);
  v_conta  uuid := auth.uid();
  v_l      sala_interno.lances;
  v_e      public.sala_encontro;
  v_r      public.sala_resumos;
  v_doc    jsonb;
  v_versao bigint;
begin
  if p_op is null or (p_op !~ '^[A-Za-z0-9_:.-]+$' or char_length(p_op) > 512) then raise exception 'Operação Inválida'; end if;
  select * into v_l from sala_interno.lances l where l.sala_id = p_sala and l.op_id = p_op;
  if v_l.sala_id is not null then
    if v_l.rpc <> 'retirar_personagem' or v_l.conta is distinct from v_conta then raise exception 'Operação Repetida'; end if;
    return v_l.resultado || jsonb_build_object('repetido', true);
  end if;
  select * into v_e from public.sala_encontro e where e.sala_id = p_sala for update;
  if v_e.sala_id is null then raise exception 'Sala em Preparo'; end if;
  v_r := sala_interno.resumo_visivel(p_sala, p_combatente, v_papel);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if v_r.tipo <> 'personagem' or v_r.dono is distinct from v_conta then raise exception 'Sem Permissão'; end if;
  v_doc := jsonb_set(v_e.documento, '{combatentes}', coalesce((
    select jsonb_agg(x.c order by x.o) from jsonb_array_elements(v_e.documento -> 'combatentes') with ordinality as x(c, o)
    where x.c ->> 'id' is distinct from p_combatente), '[]'::jsonb));
  if v_e.documento ->> 'ativoId' = p_combatente then v_doc := jsonb_set(v_doc, '{ativoId}', 'null'::jsonb); end if;
  v_versao := sala_interno.aplicar_documento(p_sala, v_conta, v_papel, p_op, v_doc, '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('tipo', 'saiu', 'dados', jsonb_build_object('combatente', p_combatente))));
  perform sala_interno.lance_gravar(p_sala, p_op, v_versao, v_conta, 'retirar_personagem',
    jsonb_build_object('versao', v_versao, 'combatente', p_combatente));
  return jsonb_build_object('versao', v_versao, 'combatente', p_combatente, 'repetido', false);
end $$;

-- O segredo do Apelido Opaco, só para Mestres (aberta ou fechada no prazo).
create or replace function public.segredo_da_sala(p_sala uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_seg text;
begin
  perform sala_interno.conta();
  if sala_interno.papel(p_sala) is null then raise exception 'Sala Ausente'; end if;
  if not sala_interno.mestre(p_sala) then raise exception 'Sem Permissão'; end if;
  if sala_interno.modelo(p_sala) is distinct from 2 then raise exception 'Modelo Errado'; end if;
  insert into sala_interno.segredos (sala_id, segredo) values (p_sala, encode(extensions.gen_random_bytes(32), 'hex'))
  on conflict (sala_id) do nothing;
  select s.segredo into v_seg from sala_interno.segredos s where s.sala_id = p_sala;
  return jsonb_build_object('segredo', v_seg);
end $$;

-- ----------------------------------------------------------------------------
-- O REGISTRO NO MODELO 2. gravar_operacao: evento de sistema recusa (vem do
-- lance), a conferência é por controla() e o passo de macro
-- (<execução>:<passo>) repetido devolve o resultado gravado, com os dados, a
-- qualquer Mestre. A execução guarda o evento canônico de origem. O modelo 1
-- segue igual, com as duas colunas novas no retorno (dados e repetido).
-- ----------------------------------------------------------------------------

drop function if exists public.gravar_operacao(uuid, text, jsonb, boolean);
create or replace function public.gravar_operacao(p_sala uuid, p_especie text, p_dados jsonb, p_escondida boolean default false)
returns table (id uuid, seq bigint, publica_id uuid, dados jsonb, repetido boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_papel   text := sala_interno.abrir(p_sala);
  v_conta   uuid := auth.uid();
  v_modelo  smallint := sala_interno.modelo(p_sala);
  v_esc     boolean := coalesce(p_escondida, false);
  v_dados   jsonb;
  v_op      text;
  v_passo   text[];
  v_evento  text;
  v_alvo    public.sala_resumos;
  v_c       text;
  v_existe  public.sala_operacoes;
begin
  if p_especie is null or p_especie not in ('operacao', 'pedido', 'rolagem', 'chat', 'sistema') then
    raise exception 'Operação Inválida';
  end if;
  if v_modelo = 2 and p_especie = 'sistema' then raise exception 'Atualize a Página'; end if;
  if jsonb_typeof(p_dados) is distinct from 'object' then raise exception 'Operação Inválida'; end if;
  if octet_length(p_dados::text) > 131072 then raise exception 'Operação Grande Demais'; end if;
  v_op := p_dados ->> 'id';
  if jsonb_typeof(p_dados -> 'id') is distinct from 'string' then raise exception 'Operação Inválida'; end if;
  if v_modelo = 2 then
    v_passo := case when char_length(v_op) <= 600 then regexp_match(v_op, '^([A-Za-z0-9_:.-]+)#([A-Za-z0-9_.-]{1,64})@([0-9]{1,9}):([0-9]{1,4})(:[0-9]{1,6})?$') end;
  end if;
  if v_op !~ '^[A-Za-z0-9_:.-]{1,120}$' and v_passo is null then raise exception 'Operação Inválida'; end if;
  select * into v_existe from public.sala_operacoes o
  where o.sala_id = p_sala and o.operacao_id = v_op and o.especie = p_especie;
  if v_existe.id is not null then
    if v_existe.autor is not distinct from v_conta or (v_passo is not null and v_papel = 'mestre') then
      return query select v_existe.id, v_existe.seq, v_existe.publica_id, v_existe.dados, true; return;
    end if;
    raise exception 'Operação Repetida';
  end if;
  if v_papel = 'espectador' and p_especie <> 'chat' then raise exception 'Sem Permissão'; end if;
  -- A rolagem escondida do jogador (2026-12-23): só ele e os Mestres leem. Não gera linha pública.
  if v_esc and not (p_especie = 'rolagem' and v_papel in ('mestre', 'jogador')) then raise exception 'Sem Permissão'; end if;

  v_dados := (p_dados - 'pedido') || jsonb_build_object('autor',
    jsonb_build_object('conta', v_conta::text, 'papel', v_papel)
    || case when jsonb_typeof(p_dados #> '{autor,combatente}') = 'string' and p_dados #>> '{autor,combatente}' ~ '^[A-Za-z0-9_:.-]{1,100}$'
         then jsonb_build_object('combatente', p_dados #> '{autor,combatente}') else '{}'::jsonb end);

  if p_especie = 'chat' then
    if jsonb_typeof(v_dados -> 'texto') is distinct from 'string' or btrim(v_dados ->> 'texto') = ''
       or char_length(v_dados ->> 'texto') > 1000 then
      raise exception 'Operação Inválida';
    end if;
    -- Só o que o chat mostra. Campo a mais ocuparia o Registro sem ninguém ver.
    v_dados := jsonb_build_object('id', v_dados -> 'id', 'texto', v_dados -> 'texto', 'autor', v_dados -> 'autor');
  elsif p_especie = 'sistema' then
    if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
    if coalesce(v_dados ->> 'evento', '') not in ('comecar', 'turno', 'rodada', 'encerrar', 'reabrir', 'entrou', 'saiu') then
      raise exception 'Operação Inválida';
    end if;
  elsif p_especie = 'rolagem' then
    if jsonb_typeof(v_dados -> 'rolagem') is distinct from 'object' then raise exception 'Operação Inválida'; end if;
    if v_papel <> 'mestre' and jsonb_typeof(v_dados -> 'combatente') = 'string'
       and (case when v_modelo = 2 then not sala_interno.controla(p_sala, v_dados ->> 'combatente', 'moverEAgir')
            else sala_interno.dono_de(p_sala, v_dados ->> 'combatente') is distinct from v_conta end) then
      raise exception 'Sem Permissão';
    end if;
  else
    if jsonb_typeof(v_dados -> 'alvo') is distinct from 'string'
       or coalesce(v_dados ->> 'tipo', '') not in ('dano', 'danoMetade', 'cura', 'gastarPe', 'recuperarPe',
         'descansar', 'alma', 'condicao', 'perdaDeVida', 'sessao', 'desfazer')
       or jsonb_typeof(v_dados -> 'delta') is distinct from 'array' then
      raise exception 'Operação Inválida';
    end if;
    v_alvo := case when v_modelo = 2 then sala_interno.visivel_vtt(p_sala, v_dados ->> 'alvo', v_papel)
      else sala_interno.resumo_visivel(p_sala, v_dados ->> 'alvo', v_papel) end;
    if v_alvo.id is null then raise exception 'Combatente Ausente'; end if;
    if p_especie = 'operacao' then
      if v_papel <> 'mestre' then
        foreach v_c in array sala_interno.envolvidos('operacao', v_dados) loop
          if (case when v_modelo = 2 then not sala_interno.controla(p_sala, v_c, 'moverEAgir')
              else sala_interno.dono_de(p_sala, v_c) is distinct from v_conta end) then
            raise exception 'Sem Permissão';
          end if;
        end loop;
      end if;
    else
      if v_papel <> 'jogador' then raise exception 'Sem Permissão'; end if;
      if v_alvo.tipo <> 'personagem' and v_alvo.visao = 'oculta' then raise exception 'Combatente Ausente'; end if;
      foreach v_c in array sala_interno.envolvidos('pedido', v_dados) loop
        if v_c <> v_alvo.combatente and (case when v_modelo = 2 then not sala_interno.controla(p_sala, v_c, 'moverEAgir')
            else sala_interno.dono_de(p_sala, v_c) is distinct from v_conta end) then
          raise exception 'Sem Permissão';
        end if;
      end loop;
    end if;
  end if;

  -- O passo de macro: a execução guarda a origem e, quando a origem é um evento
  -- canônico (<opId>:<tipo>:<posição>), o id dele, que precisa existir.
  if v_passo is not null then
    if v_passo[1] ~ ('^.+:(inicioDoTurno|fimDoTurno|novaRodada|tokenMovido|tokenEntrouNaRegiao|portaMudou|'
        || 'operacaoAplicada|pedidoCriado|cenaTrocada|comecar|turno|rodada|encerrar|reabrir|entrou|saiu):[0-9]+$') then
      if not exists (select 1 from sala_interno.eventos e where e.sala_id = p_sala and e.evento_id = v_passo[1]) then
        raise exception 'Operação Inválida';
      end if;
      v_evento := v_passo[1];
    end if;
    insert into sala_interno.execucoes (sala_id, execucao, origem, evento_id, macro_id, macro_versao, conta)
    values (p_sala, v_passo[1] || '#' || v_passo[2] || '@' || v_passo[3], v_passo[1], v_evento, v_passo[2],
      v_passo[3]::integer, v_conta)
    on conflict (sala_id, execucao) do nothing;
  end if;

  return query select r.id, r.seq, r.publica_id, null::jsonb, false
    from sala_interno.inserir_operacao(p_sala, v_conta, v_papel, p_especie, v_dados, v_esc,
      case when p_especie = 'pedido' then 'pendente' end, null) as r;
end $$;

-- ----------------------------------------------------------------------------
-- FECHAMENTO, VARREDURA E RECUPERAÇÃO NO MODELO 2
-- ----------------------------------------------------------------------------

-- Fecha uma Sala. No modelo 2 ficam as fichas das criaturas dos Mestres (para a
-- recuperação) e as delegações acabam. As fichas dos jogadores saem, como no 1.
create or replace function sala_interno.ao_fechar(p_sala uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_d uuid;
begin
  update public.sala_estado e set status = 'finalizado', versao = e.versao + 1, atualizado_em = now()
  where e.sala_id = p_sala;
  if sala_interno.modelo(p_sala) = 2 then
    delete from public.sala_fichas f using public.sala_resumos r
    where f.sala_id = p_sala and f.parte = 'ficha' and r.sala_id = f.sala_id and r.combatente = f.combatente
      and r.dono is not null and not exists (select 1 from public.sala_membros m
        where m.sala_id = p_sala and m.conta = r.dono and m.papel = 'mestre' and m.removido_em is null);
    for v_d in select d.id from public.sala_delegacoes d where d.sala_id = p_sala and d.encerrada_em is null loop
      perform sala_interno.encerrar_delegacao_interna(v_d, 'expirada');
    end loop;
    update public.sala_projetor p set vence_em = now() where p.sala_id = p_sala and p.vence_em > now();
  else
    delete from public.sala_fichas f where f.sala_id = p_sala and f.parte = 'ficha';
  end if;
  delete from sala_interno.tentativas a where a.sala_id = p_sala;
end $$;

-- Fecha as paradas (só com salas_permanentes desligado) e apaga as fechadas há mais dias que o teto. No modelo 2, a
-- parada ganha o Finalizado (com a luta no meio, o ENCERRAR fica pendente e roda
-- uma vez só, na recuperação), e a Sala que sai sem recuperação põe a mídia na
-- fila ANTES de sair.
create or replace function sala_interno.varrer(p_forcar boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_t  sala_interno.tetos;
  v_id uuid;
begin
  if p_forcar then
    update sala_interno.varredura set em = now() where id;
  else
    update sala_interno.varredura set em = now() where id and em < now() - interval '5 minutes';
    if not found then return; end if;
  end if;
  select * into v_t from sala_interno.tetos t where t.id;
  for v_id in
    update public.salas s set status = 'fechada', fechada_em = now(), fechada_por = 'parada'
    where not v_t.salas_permanentes and s.status = 'aberta' and s.ultima_atividade < now() - make_interval(hours => v_t.horas_parada)
    returning s.id
  loop
    update public.sala_encontro e set finalizado_em = coalesce(e.finalizado_em, now()),
      finalizado_por = coalesce(e.finalizado_por, 'varredura'),
      encerrar_pendente = coalesce(e.documento ->> 'status' = 'ativo', false)
    where e.sala_id = v_id;
    perform sala_interno.ao_fechar(v_id);
  end loop;
  perform sala_interno.enfileirar_midia(s.id, 'janela') from public.salas s
  where s.status = 'fechada' and s.fechada_em < now() - make_interval(days => v_t.dias_guardada)
    and s.modelo = 2 and s.recuperada_em is null;
  delete from public.salas s where s.status = 'fechada' and s.fechada_em < now() - make_interval(days => v_t.dias_guardada);
  delete from sala_interno.tentativas a where a.em < now() - interval '1 day';
  -- O que a Sala permanente juntaria para sempre, sem teto nenhum: o já respondido, o já encerrado e a execução velha.
  delete from public.sala_pedidos_movimento p where p.estado <> 'pendente' and coalesce(p.respondido_em, p.criado_em) < now() - interval '30 days';
  delete from public.sala_delegacoes d where d.encerrada_em < now() - interval '30 days';
  delete from sala_interno.execucoes x where x.em < now() - interval '30 days';
end $$;

-- Qualquer Mestre fecha. No modelo 2, com a luta no meio, recusa: o cliente
-- manda antes o lance ENCERRAR, com os efeitos e o log de agora (T-66), e só
-- então o fechamento grava o Finalizado e abre a janela de recuperação.
create or replace function public.fechar_sala(p_sala uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_s public.salas;
  v_e public.sala_encontro;
begin
  perform sala_interno.conta();
  select * into v_s from public.salas s where s.id = p_sala for update;
  if v_s.id is null or sala_interno.papel(p_sala) is null then raise exception 'Sala Ausente'; end if;
  if not sala_interno.mestre(p_sala) then raise exception 'Sem Permissão'; end if;
  if v_s.status = 'fechada' then return; end if;
  if v_s.modelo = 2 then
    select * into v_e from public.sala_encontro e where e.sala_id = p_sala for update;
    if v_e.sala_id is not null then
      if v_e.documento ->> 'status' = 'ativo' then raise exception 'Luta em Andamento'; end if;
      update public.sala_encontro e set finalizado_em = coalesce(e.finalizado_em, now()),
        finalizado_por = coalesce(e.finalizado_por, 'fechar'), encerrar_pendente = false
      where e.sala_id = p_sala;
    end if;
  end if;
  update public.salas s set status = 'fechada', fechada_em = now(), fechada_por = 'mestre' where s.id = p_sala;
  perform sala_interno.ao_fechar(p_sala);
end $$;

-- Só quem criou recupera: o Finalizado, as cópias de criatura, a chave do VTT
-- montada com as posições finais, as cenas (com a névoa) e a lista da mídia.
create or replace function public.recuperar_encontro(p_sala uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_conta uuid := sala_interno.conta();
  v_s     public.salas;
  v_e     public.sala_encontro;
begin
  select * into v_s from public.salas s where s.id = p_sala;
  if v_s.id is null or v_s.dono is distinct from v_conta then raise exception 'Sala Ausente'; end if;
  if v_s.modelo <> 2 then raise exception 'Modelo Errado'; end if;
  if v_s.status <> 'fechada' then raise exception 'Operação Inválida'; end if;
  select * into v_e from public.sala_encontro e where e.sala_id = p_sala;
  return jsonb_build_object(
    'documento', v_e.documento,
    'regras', v_e.regras,
    'versao', v_e.versao,
    'finalizadoEm', v_e.finalizado_em,
    'finalizadoPor', v_e.finalizado_por,
    'encerrarPendente', coalesce(v_e.encerrar_pendente, false),
    'fechadaEm', v_s.fechada_em,
    'recuperadaEm', v_s.recuperada_em,
    'fichas', coalesce((
      select jsonb_agg(jsonb_build_object('combatente', f.combatente, 'parte', f.parte, 'dados', f.dados, 'versao', f.versao)
        order by f.combatente, f.parte)
      from public.sala_fichas f join public.sala_resumos r on r.sala_id = f.sala_id and r.combatente = f.combatente
      where f.sala_id = p_sala and (r.dono is null or exists (select 1 from public.sala_membros m
        where m.sala_id = p_sala and m.conta = r.dono and m.papel = 'mestre' and m.removido_em is null))), '[]'::jsonb),
    'chaveVtt', jsonb_build_object('versao', 1,
      'movimento', jsonb_build_object('modo', coalesce(v_e.regras ->> 'modo', 'naVez'),
        'excecoes', coalesce(v_e.regras -> 'excecoes', '{}'::jsonb)),
      'tokens', coalesce((
        select jsonb_object_agg(t.combatente, jsonb_build_object('cenaId', t.cena_id, 'piso', t.piso, 'x', t.x, 'y', t.y,
          'elevacao', t.elevacao, 'escondido', t.escondido, 'versao', t.versao))
        from public.sala_tokens t where t.sala_id = p_sala and t.cena_id is not null), '{}'::jsonb)),
    'cenas', coalesce((
      select jsonb_agg(jsonb_build_object('cenaId', c.cena_id, 'versao', c.versao, 'dados', c.dados,
        'nevoa', coalesce((select jsonb_object_agg(n.piso, n.dados) from public.sala_nevoa n
          where n.sala_id = p_sala and n.cena_id = c.cena_id), '{}'::jsonb)) order by c.cena_id)
      from public.sala_cenas c where c.sala_id = p_sala), '[]'::jsonb),
    'midia', coalesce((
      select jsonb_agg(jsonb_build_object('sha256', m.sha256, 'tipo', m.tipo, 'bytes', m.bytes, 'caminho', m.caminho,
        'largura', m.largura, 'altura', m.altura) order by m.caminho)
      from public.sala_midia m where m.sala_id = p_sala), '[]'::jsonb));
end $$;

-- Só depois de tudo gravado no aparelho: marca a recuperação e põe a mídia na fila.
create or replace function public.confirmar_recuperacao(p_sala uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_conta uuid := sala_interno.conta();
  v_s     public.salas;
begin
  select * into v_s from public.salas s where s.id = p_sala for update;
  if v_s.id is null or v_s.dono is distinct from v_conta then raise exception 'Sala Ausente'; end if;
  if v_s.modelo <> 2 then raise exception 'Modelo Errado'; end if;
  if v_s.status <> 'fechada' then raise exception 'Operação Inválida'; end if;
  if v_s.recuperada_em is null then
    update public.salas s set recuperada_em = now() where s.id = p_sala returning s.recuperada_em into v_s.recuperada_em;
    perform sala_interno.enfileirar_midia(p_sala, 'recuperada');
  end if;
  return jsonb_build_object('recuperadaEm', v_s.recuperada_em);
end $$;

-- O ARMAZENAMENTO DE IMAGENS DAS SALAS (2026-12-28). Só leitura, e só da própria conta: a Sala pesa na conta de quem a criou, então
-- nem o co-Mestre a recebe. Vêm as abertas, mesmo vazias, e as fechadas que ainda ocupam espaço ou que ainda dá para recuperar
-- (modelo 2, sem recuperação confirmada e no prazo). A que parou (parou) conta como fechada. limiteAbertas nulo é sem limite. As datas
-- são as regras de varrer:
--   fechaEm:  nulo com as Salas permanentes. Com elas desligadas, só na aberta, quando ela fecha sozinha se ninguém gravar mais nada.
--   apagaEm:  só na fechada, quando ela some do banco. Na parada que a varredura ainda não fechou, conta de quando ela parou.
--   Sala aberta:  a mesma soma e a mesma contagem de midia_recusa, o maior por caminho entre midia_no_r2 e sala_midia.
--   Sala fechada: só midia_no_r2, porque as linhas de sala_midia continuam lá depois da faxina.
--   Conta:        só midia_no_r2 pelo dono, com as Salas que já sumiram, como midia_recusa e meu_armazenamento.
-- Os limites saem de tetos. Com o apoio no banco (faixa_da_conta e sala_apoio), valem os maiores, sem mudar nada aqui: por isso a
-- procura pelos nomes, e nenhuma variável com os tipos dele, que no banco sem apoio não existem.
create or replace function public.uso_das_salas()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_conta    uuid := sala_interno.conta();
  v_t        sala_interno.tetos;
  v_f_conta  bigint;
  v_f_sala   bigint;
  v_f_arq    integer;
  v_guardado jsonb := '{}'::jsonb;
  v_salas    jsonb;
  v_usado    bigint;
  v_apagando bigint;
begin
  select * into v_t from sala_interno.tetos t where t.id;
  if to_regprocedure('sala_interno.faixa_da_conta(uuid)') is not null and to_regclass('sala_interno.sala_apoio') is not null then
    execute 'select f.conta_bytes, f.sala_bytes, f.sala_arquivos from sala_interno.faixa_da_conta($1) f'
      into v_f_conta, v_f_sala, v_f_arq using v_conta;
    execute 'select coalesce(jsonb_object_agg(g.sala_id, jsonb_build_object(''bytes'', g.sala_bytes, ''arquivos'', g.sala_arquivos)), ''{}'')
      from sala_interno.sala_apoio g join public.salas s on s.id = g.sala_id
      where s.dono = $1 and g.ate >= (now() at time zone ''America/Sao_Paulo'')::date'
      into v_guardado using v_conta;
  end if;

  with livro as (
    select r.sala_id, r.caminho, r.bytes,
      s.id is null or (s.status = 'fechada' and exists (select 1 from sala_interno.fila_apagar_midia f
        where f.sala_id = r.sala_id and f.feito_em is null and (f.tipo = 'prefixo' or f.caminho = r.caminho))) as apagando
    from sala_interno.midia_no_r2 r left join public.salas s on s.id = r.sala_id
    where r.dono = v_conta
  )
  select coalesce(sum(l.bytes), 0), coalesce(sum(l.bytes) filter (where l.apagando), 0) into v_usado, v_apagando from livro l;

  select coalesce(jsonb_agg(jsonb_build_object(
      'salaId', x.id, 'codigo', x.codigo, 'nome', x.nome, 'grupo', x.grupo, 'modelo', x.modelo,
      'status', case when x.aberta then 'aberta' else 'fechada' end,
      'criadaEm', x.criada_em, 'fechadaEm', x.fechada_em, 'recuperadaEm', x.recuperada_em,
      'fechaEm', case when x.aberta then x.para_em end, 'apagaEm', case when not x.aberta then x.apaga_em end,
      'usadoBytes', u.bytes,
      'limiteBytes', greatest(v_t.midia_sala_bytes, v_f_sala, (v_guardado -> x.id::text ->> 'bytes')::bigint),
      'arquivos', u.arquivos,
      'limiteArquivos', greatest(v_t.midia_sala_arquivos, v_f_arq, (v_guardado -> x.id::text ->> 'arquivos')::integer),
      'apagando', x.status = 'fechada' and exists (select 1 from sala_interno.fila_apagar_midia f
        where f.sala_id = x.id and f.tipo = 'prefixo' and f.feito_em is null)
    ) order by x.aberta desc, x.criada_em desc, x.id), '[]'::jsonb) into v_salas
  from (select s.*, p.para_em, s.status = 'aberta' and coalesce(p.para_em >= now(), true) as aberta,
      coalesce(s.fechada_em, p.para_em) + make_interval(days => v_t.dias_guardada) as apaga_em
    from public.salas s cross join lateral (select case when not v_t.salas_permanentes then s.ultima_atividade + make_interval(hours => v_t.horas_parada) end as para_em) p
    where s.dono = v_conta) x
  cross join lateral (
    select coalesce(sum(greatest(coalesce(r.bytes, 0), coalesce(m.bytes, 0))), 0) as bytes, count(*) as arquivos
    from (select n.caminho, n.bytes from sala_interno.midia_no_r2 n where n.sala_id = x.id) r
    full join (select n.caminho, n.bytes from public.sala_midia n where n.sala_id = x.id and x.aberta) m on m.caminho = r.caminho
  ) u
  where x.aberta or u.bytes > 0 or (x.modelo = 2 and x.recuperada_em is null and x.apaga_em >= now());

  return jsonb_build_object(
    'conta', jsonb_build_object('usadoBytes', v_usado, 'limiteBytes', greatest(v_t.midia_conta_bytes, v_f_conta),
      'apagandoBytes', v_apagando, 'limiteAbertas', sala_interno.limite_de_salas(v_conta)),
    'salas', v_salas);
end $$;

-- ----------------------------------------------------------------------------
-- DELEGAÇÃO (seção 2.7, C-11). A concessão, a retomada, a revogação, a
-- devolução e a expiração ficam como linhas de sala_delegacoes (a encerrada
-- fica), que o dono, o delegado e os Mestres leem.
-- ----------------------------------------------------------------------------

create or replace function public.delegar(p_sala uuid, p_op text, p_combatente text, p_para uuid, p_escopo text,
  p_ate text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, false);
  v_conta uuid := auth.uid();
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'delegar');
  v_r     public.sala_resumos;
  v_id    uuid;
begin
  if v_feita is not null then return v_feita; end if;
  if p_escopo is null or p_escopo not in ('mover', 'moverEAgir')
     or p_ate is null or p_ate not in ('fimDoTurno', 'fimDaRodada', 'fimDoEncontro', 'revogar') then
    raise exception 'Operação Inválida';
  end if;
  v_r := sala_interno.visivel_vtt(p_sala, p_combatente, v_papel);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  if not (v_papel = 'mestre' or (v_papel = 'jogador' and v_r.dono is not distinct from v_conta)) then
    raise exception 'Sem Permissão';
  end if;
  if p_para is null or p_para is not distinct from v_r.dono then raise exception 'Operação Inválida'; end if;
  if not exists (select 1 from public.sala_membros m where m.sala_id = p_sala and m.conta = p_para
      and m.removido_em is null and m.papel = 'jogador') then
    raise exception 'Membro Ausente';
  end if;
  if exists (select 1 from public.sala_delegacoes d
      where d.sala_id = p_sala and d.combatente = p_combatente and d.encerrada_em is null) then
    raise exception 'Já Delegado';
  end if;
  insert into public.sala_delegacoes (sala_id, combatente, de, para, escopo, ate, desde_rodada, op_id)
  values (p_sala, p_combatente, v_conta, p_para, p_escopo, p_ate,
    coalesce((select e.rodada from public.sala_estado e where e.sala_id = p_sala), 1), p_op)
  returning id into v_id;
  insert into sala_interno.delegacoes_vez (delegacao, vez)
  select v_id, o.vez from public.sala_ordem_mestre o where o.sala_id = p_sala and o.vez is not null;
  perform sala_interno.vista_do_controle(p_sala, p_combatente);
  perform sala_interno.subir_versao_da_sala(p_sala);
  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'delegar', jsonb_build_object('delegacao', v_id));
end $$;

-- Retomada pelo dono, revogação por Mestre, devolução pelo delegado. Sem
-- delegação ativa, devolve { encerrada: false }.
create or replace function public.encerrar_delegacao(p_sala uuid, p_op text, p_combatente text, p_motivo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, false);
  v_conta uuid := auth.uid();
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'encerrar_delegacao');
  v_r     public.sala_resumos;
  v_d     public.sala_delegacoes;
begin
  if v_feita is not null then return v_feita; end if;
  if p_motivo is null or p_motivo not in ('retomada', 'revogada', 'devolvida') then raise exception 'Operação Inválida'; end if;
  v_r := sala_interno.visivel_vtt(p_sala, p_combatente, v_papel);
  if v_r.id is null then raise exception 'Combatente Ausente'; end if;
  select * into v_d from public.sala_delegacoes d
  where d.sala_id = p_sala and d.combatente = p_combatente and d.encerrada_em is null;
  if (p_motivo = 'retomada' and not (v_papel = 'jogador' and v_r.dono is not distinct from v_conta))
     or (p_motivo = 'revogada' and v_papel <> 'mestre')
     or (p_motivo = 'devolvida' and (v_d.id is null or v_d.para is distinct from v_conta)) then
    raise exception 'Sem Permissão';
  end if;
  if v_d.id is null then
    return sala_interno.op_gravar(p_sala, p_op, 'encerrar_delegacao', jsonb_build_object('encerrada', false));
  end if;
  perform sala_interno.encerrar_delegacao_interna(v_d.id, p_motivo);
  return sala_interno.op_gravar(p_sala, p_op, 'encerrar_delegacao', jsonb_build_object('encerrada', true));
end $$;

-- Intervir suspende a delegação até Encerrar Intervenção (p_ligado falso). Só Mestre.
create or replace function public.intervir(p_sala uuid, p_op text, p_combatente text, p_ligado boolean default true)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, false);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'intervir');
  v_d     public.sala_delegacoes;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  select * into v_d from public.sala_delegacoes d
  where d.sala_id = p_sala and d.combatente = p_combatente and d.encerrada_em is null for update;
  if v_d.id is null then raise exception 'Operação Inválida'; end if;
  if v_d.intervencao is distinct from coalesce(p_ligado, true) then
    update public.sala_delegacoes d set intervencao = coalesce(p_ligado, true) where d.id = v_d.id;
    if coalesce(p_ligado, true) then
      update public.sala_pedidos_movimento pm set estado = 'recusado', motivo = 'Controle Retomado', respondido_em = now()
      where pm.sala_id = p_sala and pm.combatente = p_combatente and pm.autor = v_d.para and pm.estado = 'pendente';
      perform sala_interno.subir_epoca_do_alheio(p_sala, v_d.para);
    else
      perform sala_interno.vista_do_controle(p_sala, p_combatente);
    end if;
    perform sala_interno.subir_versao_da_sala(p_sala);
    perform sala_interno.subir_canonico(p_sala);
  end if;
  return sala_interno.op_gravar(p_sala, p_op, 'intervir', jsonb_build_object('intervencao', coalesce(p_ligado, true)));
end $$;

-- ----------------------------------------------------------------------------
-- O MAPA (as RPCs recusam com Mapa Desligado quando o interruptor desliga).
-- ----------------------------------------------------------------------------

-- O que as cenas de uma Sala ocupam, para o teto cenas_bytes_por_sala: a cena, os blocos e a névoa, pelo tamanho gravado. Cada linha
-- de bloco e de névoa pesa 256 B a mais (cabeçalho e índices), porque o bloco que sai fica vazio e a névoa do piso que sai fica:
-- quem troca os ids dos pisos acumula linhas.
create or replace function sala_interno.bytes_das_cenas(p_sala uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select (coalesce((select sum(pg_column_size(c.dados)) from public.sala_cenas c where c.sala_id = p_sala), 0)
    + coalesce((select sum(pg_column_size(b.segmentos) + 256) from public.sala_cena_blocos b where b.sala_id = p_sala), 0)
    + coalesce((select sum(pg_column_size(n.dados) + 256) from public.sala_nevoa n where n.sala_id = p_sala), 0))::bigint
$$;
revoke all on function sala_interno.bytes_das_cenas(uuid) from public, anon, authenticated;

-- As paredes e portas que a gravar_cena deriva das cenas (sala_interno.segmentos), para o teto segmentos_bytes_por_sala. Fora do
-- cenas_bytes_por_sala porque lá a cena conta comprimida, e aqui cada parede é uma linha com os ids repetidos. Cada linha pesa 220 B
-- mais duas vezes os ids (linha e índice): com os ids do site são 470 B, e o medido na tabela foi de 405 a 480 B por linha.
create or replace function sala_interno.bytes_dos_segmentos(p_sala uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(220 + 2 * (octet_length(s.cena_id) + octet_length(s.piso) + octet_length(s.elemento_id))), 0)::bigint
  from sala_interno.segmentos s where s.sala_id = p_sala
$$;
revoke all on function sala_interno.bytes_dos_segmentos(uuid) from public, anon, authenticated;

-- A cena canônica, com a versão esperada (0 para cena nova). Refaz os segmentos
-- canônicos de cada piso e grava a geometria de cada bloco de 512 px da Versão
-- para Jogadores. O bloco é conferido e reescrito com os campos aceitos: porta
-- só se for porta não secreta da cena (com o estado canônico), e parede nunca
-- com o id de uma porta (a porta secreta vai como parede, com outro id).
create or replace function public.gravar_cena(p_sala uuid, p_op text, p_cena_id text, p_versao bigint, p_dados jsonb,
  p_blocos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, true);
  v_conta  uuid := auth.uid();
  v_feita  jsonb := sala_interno.op_feita(p_sala, p_op, 'gravar_cena');
  v_c      public.sala_cenas;
  v_versao bigint;
  v_b      jsonb;
  v_vistos text[] := '{}';
  v_chave  text;
  v_piso   text;
  v_lugar  uuid[] := '{}';
  v_antes  bigint;
  v_segs   bigint;
  v_n      bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_cena_id is null or p_cena_id !~ '^[A-Za-z0-9_-]{1,100}$' or jsonb_typeof(p_dados) is distinct from 'object'
     or jsonb_typeof(p_dados -> 'pisos') is distinct from 'array'
     or coalesce(jsonb_typeof(p_blocos), 'array') <> 'array' or p_versao is null then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_dados::text) > 1900000 then raise exception 'Operação Grande Demais'; end if;
  if exists (select 1 from jsonb_array_elements(p_dados -> 'pisos') p
      where jsonb_typeof(p.value) is distinct from 'object' or jsonb_typeof(p.value -> 'id') is distinct from 'string'
        or (p.value ->> 'id') !~ '^[A-Za-z0-9_-]{1,100}$'
        or coalesce(jsonb_typeof(p.value -> 'paredes'), 'array') <> 'array'
        or coalesce(jsonb_typeof(p.value -> 'portas'), 'array') <> 'array')
     or (select count(*) <> count(distinct p.value ->> 'id') from jsonb_array_elements(p_dados -> 'pisos') p) then
    raise exception 'Operação Inválida';
  end if;
  if (select count(*) from jsonb_array_elements(p_dados -> 'pisos') p,
        jsonb_array_elements(coalesce(p.value -> 'paredes', '[]'::jsonb)) w) > 20000
     or (select count(*) from jsonb_array_elements(p_dados -> 'pisos') p,
        jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) d) > 2000 then
    raise exception 'Operação Grande Demais';
  end if;
  if exists (select 1 from (
      select p.value ->> 'id' as piso, 'parede' as el, w.value ->> 'id' as id
      from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'paredes', '[]'::jsonb)) w
      union all
      select p.value ->> 'id', 'porta', d.value ->> 'id'
      from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) d) z
      where z.id is not null group by z.piso, z.el, z.id having count(*) > 1) then
    raise exception 'Operação Inválida';
  end if;

  select * into v_c from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = p_cena_id for update;
  if coalesce(v_c.versao, 0) <> p_versao then
    raise exception 'Versão Mudou' using detail = coalesce(v_c.versao, 0)::text;
  end if;
  -- Os dois recusam ANTES de escrever (o que é escrito e desfeito ocupa disco até o vacuum), e só o que CRESCE: a cena que já
  -- passa do limite continua podendo ser regravada igual ou menor.
  v_n := jsonb_array_length(p_dados -> 'pisos');
  if v_n > (select t.pisos_por_cena from sala_interno.tetos t where t.id)
     and v_n > coalesce(jsonb_array_length(v_c.dados -> 'pisos'), 0) then
    raise exception 'Operação Grande Demais';
  end if;
  select coalesce(sum(octet_length((x.value -> 'segmentos')::text)), 0) into v_n
  from jsonb_array_elements(coalesce(p_blocos, '[]'::jsonb)) x;
  if v_n > 2097152 and v_n > (select coalesce(sum(octet_length(b.segmentos::text)), 0) from public.sala_cena_blocos b
      where b.sala_id = p_sala and b.cena_id = p_cena_id) then
    raise exception 'Operação Grande Demais';
  end if;
  v_antes := sala_interno.bytes_das_cenas(p_sala);
  if v_c.id is null then
    if (select count(*) from public.sala_cenas c where c.sala_id = p_sala)
       >= (select t.cenas_por_sala from sala_interno.tetos t where t.id) then raise exception 'Limite da Sala'; end if;
    v_versao := 1;
    insert into public.sala_cenas (sala_id, cena_id, dados, versao, atualizado_por)
    values (p_sala, p_cena_id, p_dados, v_versao, v_conta);
  else
    v_versao := v_c.versao + 1;
    update public.sala_cenas c set dados = p_dados, versao = v_versao, atualizado_por = v_conta, atualizado_em = now()
    where c.id = v_c.id;
  end if;

  v_segs := sala_interno.bytes_dos_segmentos(p_sala);
  delete from sala_interno.segmentos s where s.sala_id = p_sala and s.cena_id = p_cena_id;
  insert into sala_interno.segmentos (sala_id, cena_id, piso, elemento, elemento_id, tipo, estado, secreta, bloqueia_mov,
    x1, y1, x2, y2)
  select p_sala, p_cena_id, x.piso, x.el, x.id, x.tipo, x.estado, x.secreta,
    case when x.el = 'porta' then x.secreta or x.estado <> 'aberta' else x.mov end, x.x1, x.y1, x.x2, x.y2
  from (
    select p.value ->> 'id' as piso, 'parede' as el, w.value ->> 'id' as id,
      case when w.value ->> 'tipo' in ('parede', 'janela', 'objeto', 'objetoAlto', 'terreno', 'invisivel')
        then w.value ->> 'tipo' else 'parede' end as tipo,
      null::text as estado, false as secreta,
      (sala_interno.bloqueio(w.value || '{"elemento": "parede"}'::jsonb) ->> 'movimento')::boolean as mov,
      sala_interno.coord(w.value #> '{a,0}') as x1, sala_interno.coord(w.value #> '{a,1}') as y1,
      sala_interno.coord(w.value #> '{b,0}') as x2, sala_interno.coord(w.value #> '{b,1}') as y2
    from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'paredes', '[]'::jsonb)) w
    where jsonb_typeof(w.value -> 'id') = 'string'
    union all
    select p.value ->> 'id', 'porta', d.value ->> 'id', null,
      case when d.value ->> 'estado' in ('aberta', 'fechada', 'trancada') then d.value ->> 'estado' else 'fechada' end,
      coalesce(d.value -> 'secreta' = 'true'::jsonb, false), true,
      sala_interno.coord(d.value #> '{a,0}'), sala_interno.coord(d.value #> '{a,1}'),
      sala_interno.coord(d.value #> '{b,0}'), sala_interno.coord(d.value #> '{b,1}')
    from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) d
    where jsonb_typeof(d.value -> 'id') = 'string') as x
  where x.x1 is not null and x.y1 is not null and x.x2 is not null and x.y2 is not null
    and not (x.x1 = x.x2 and x.y1 = x.y2);
  v_n := sala_interno.bytes_dos_segmentos(p_sala);
  if v_n > v_segs and v_n > (select t.segmentos_bytes_por_sala from sala_interno.tetos t where t.id) then
    raise exception 'Limite da Sala';
  end if;

  for v_b in select value from jsonb_array_elements(coalesce(p_blocos, '[]'::jsonb)) loop
    if jsonb_typeof(v_b) is distinct from 'object' or jsonb_typeof(v_b -> 'piso') is distinct from 'string'
       or jsonb_typeof(v_b -> 'bloco') is distinct from 'number' or jsonb_typeof(v_b -> 'segmentos') is distinct from 'object'
       or coalesce(jsonb_typeof(v_b #> '{segmentos,paredes}'), 'array') <> 'array'
       or coalesce(jsonb_typeof(v_b #> '{segmentos,portas}'), 'array') <> 'array'
       or (v_b ->> 'bloco')::numeric not in (select generate_series(0, 63)) then
      raise exception 'Operação Inválida';
    end if;
    if octet_length((v_b -> 'segmentos')::text) > 262144 then raise exception 'Operação Grande Demais'; end if;
    if not exists (select 1 from jsonb_array_elements(p_dados -> 'pisos') p where p.value ->> 'id' = v_b ->> 'piso') then
      raise exception 'Operação Inválida';
    end if;
    v_chave := (v_b ->> 'piso') || '/' || (v_b ->> 'bloco')::numeric::integer;
    if v_chave = any (v_vistos) then raise exception 'Operação Inválida'; end if;
    v_vistos := v_vistos || v_chave;
    if exists (select 1 from jsonb_array_elements(coalesce(v_b #> '{segmentos,portas}', '[]'::jsonb)) d
        where jsonb_typeof(d.value -> 'id') is distinct from 'string'
          or not exists (select 1 from sala_interno.segmentos s
            where s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = v_b ->> 'piso' and s.elemento = 'porta'
              and s.elemento_id = d.value ->> 'id' and not s.secreta))
       or exists (select 1 from jsonb_array_elements(coalesce(v_b #> '{segmentos,paredes}', '[]'::jsonb)) w
        where jsonb_typeof(w.value -> 'id') is distinct from 'string'
          or exists (select 1 from sala_interno.segmentos s
            where s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = v_b ->> 'piso' and s.elemento = 'porta'
              and s.elemento_id = w.value ->> 'id')) then
      raise exception 'Operação Inválida';
    end if;
  end loop;

  insert into public.sala_cena_blocos as b (sala_id, cena_id, piso, bloco, segmentos)
  select p_sala, p_cena_id, x.value ->> 'piso', (x.value ->> 'bloco')::numeric::integer,
    jsonb_build_object(
      'paredes', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', w.value -> 'id', 'a', w.value -> 'a',
          'b', w.value -> 'b', 'tipo', w.value -> 'tipo', 'bloqueia', w.value -> 'bloqueia')) order by w.ord)
        from jsonb_array_elements(coalesce(x.value #> '{segmentos,paredes}', '[]'::jsonb)) with ordinality as w(value, ord)), '[]'::jsonb),
      'portas', coalesce((select jsonb_agg(jsonb_build_object('id', d.value -> 'id', 'a', d.value -> 'a', 'b', d.value -> 'b',
          'estado', s.estado) order by d.ord)
        from jsonb_array_elements(coalesce(x.value #> '{segmentos,portas}', '[]'::jsonb)) with ordinality as d(value, ord)
        join sala_interno.segmentos s on s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = x.value ->> 'piso'
          and s.elemento = 'porta' and s.elemento_id = d.value ->> 'id'), '[]'::jsonb))
  from jsonb_array_elements(coalesce(p_blocos, '[]'::jsonb)) x
  on conflict (sala_id, cena_id, piso, bloco) do update set segmentos = excluded.segmentos, atualizado_em = now()
  where b.segmentos is distinct from excluded.segmentos;
  -- O bloco que saiu fica vazio (o tempo real não manda delete).
  update public.sala_cena_blocos b set segmentos = '{"paredes": [], "portas": []}'::jsonb, atualizado_em = now()
  where b.sala_id = p_sala and b.cena_id = p_cena_id
    and b.segmentos is distinct from '{"paredes": [], "portas": []}'::jsonb
    and not ((b.piso || '/' || b.bloco) = any (v_vistos));
  v_n := sala_interno.bytes_das_cenas(p_sala);
  if v_n > v_antes and v_n > (select t.cenas_bytes_por_sala from sala_interno.tetos t where t.id) then raise exception 'Limite da Sala'; end if;

  -- A perda de acesso que a edição traz (T-68): o piso que saiu da cena, a névoa que volta a cobrir (só no piso sem linha em
  -- sala_nevoa, que é a que vale) e a luz do grupo que deixou de acender.
  for v_piso in select a.value ->> 'id'
      from jsonb_array_elements(coalesce(v_c.dados -> 'pisos', '[]'::jsonb)) a
      left join jsonb_array_elements(p_dados -> 'pisos') d on d.value ->> 'id' = a.value ->> 'id'
      where d.value is null
        or (sala_interno.nevoa_recobre(a.value -> 'nevoa', d.value -> 'nevoa') and not exists (select 1 from public.sala_nevoa n
          where n.sala_id = p_sala and n.cena_id = p_cena_id and n.piso = a.value ->> 'id'))
        or exists (select l.luz from sala_interno.luzes_do_grupo(a.value) l
          except select l.luz from sala_interno.luzes_do_grupo(d.value) l) loop
    v_lugar := v_lugar || sala_interno.contas_com_vista(p_sala, p_cena_id, v_piso);
  end loop;
  perform sala_interno.subir_epocas(p_sala, '{}', '{}', v_lugar);
  delete from public.sala_memorias x where x.sala_id = p_sala and x.cena_id = p_cena_id
    and not exists (select 1 from jsonb_array_elements(p_dados -> 'pisos') p where p.value ->> 'id' = x.piso);

  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'gravar_cena', jsonb_build_object('versao', v_versao));
end $$;

-- Põe o token na cena (ou troca de cena e piso). Só Mestre. Esconder no Mapa e
-- a troca de lugar põem posição nula nas linhas de vista de quem não controla. E
-- quem via o lugar antigo por ele perde a vista de lá (T-68, contas_do_olho).
create or replace function public.colocar_token(p_sala uuid, p_op text, p_combatente text, p_cena_id text, p_piso text,
  p_x numeric, p_y numeric, p_elevacao numeric default 0, p_escondido boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_conta uuid := auth.uid();
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'colocar_token');
  v_t     public.sala_tokens;
  v_vers  bigint;
  v_lugar uuid[] := '{}';
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if (sala_interno.resumo_de(p_sala, p_combatente)).id is null then raise exception 'Combatente Ausente'; end if;
  if p_x is null or p_y is null or abs(p_x) > 100000000 or abs(p_y) > 100000000
     or abs(coalesce(p_elevacao, 0)) > 100000 or not exists (select 1 from public.sala_cenas c
       where c.sala_id = p_sala and c.cena_id = p_cena_id
         and exists (select 1 from jsonb_array_elements(c.dados -> 'pisos') p where p.value ->> 'id' = p_piso)) then
    raise exception 'Operação Inválida';
  end if;
  select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = p_combatente for update;
  if v_t.cena_id is distinct from p_cena_id or v_t.piso is distinct from p_piso then
    v_lugar := sala_interno.contas_do_olho(p_sala, p_combatente, v_t.cena_id, v_t.piso,
      (select sala_interno.compartilhada_de(e.documento) from public.sala_encontro e where e.sala_id = p_sala));
  end if;
  if v_t.id is null then
    if (select count(*) from public.sala_tokens t where t.sala_id = p_sala) >= 500 then raise exception 'Limite da Sala'; end if;
    insert into public.sala_tokens (sala_id, combatente, cena_id, piso, x, y, elevacao, escondido, atualizado_por)
    values (p_sala, p_combatente, p_cena_id, p_piso, p_x, p_y, coalesce(p_elevacao, 0), coalesce(p_escondido, false), v_conta)
    returning versao into v_vers;
  else
    update public.sala_tokens t set cena_id = p_cena_id, piso = p_piso, x = p_x, y = p_y, elevacao = coalesce(p_elevacao, 0),
      escondido = coalesce(p_escondido, false), versao = t.versao + 1, atualizado_por = v_conta, atualizado_em = now()
    where t.id = v_t.id returning versao into v_vers;
  end if;
  if coalesce(p_escondido, false) or v_t.cena_id is distinct from p_cena_id or v_t.piso is distinct from p_piso then
    perform sala_interno.tirar_da_vista(p_sala, p_combatente, true);
  end if;
  perform sala_interno.vista_do_controle(p_sala, p_combatente);
  perform sala_interno.subir_epocas(p_sala, '{}', '{}', v_lugar);
  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'colocar_token', jsonb_build_object('versao', v_vers));
end $$;

-- Tirar da Cena: o token volta à bandeja e sai de todas as linhas de vista, e
-- quem via o lugar por ele perde a vista de lá.
create or replace function public.tirar_token(p_sala uuid, p_op text, p_combatente text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'tirar_token');
  v_t     public.sala_tokens;
  v_vers  bigint;
  v_lugar uuid[];
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = p_combatente for update;
  v_lugar := sala_interno.contas_do_olho(p_sala, p_combatente, v_t.cena_id, v_t.piso,
    (select sala_interno.compartilhada_de(e.documento) from public.sala_encontro e where e.sala_id = p_sala));
  update public.sala_tokens t set cena_id = null, piso = null, x = null, y = null, versao = t.versao + 1,
    atualizado_por = auth.uid(), atualizado_em = now()
  where t.sala_id = p_sala and t.combatente = p_combatente returning versao into v_vers;
  perform sala_interno.tirar_da_vista(p_sala, p_combatente, false);
  perform sala_interno.subir_epocas(p_sala, '{}', '{}', v_lugar);
  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'tirar_token', jsonb_build_object('versao', v_vers));
end $$;

-- O caminho que veio do cliente: lista de até 256 pontos [x, y].
create or replace function sala_interno.caminho_valido(p_caminho jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p_caminho is null or jsonb_typeof(p_caminho) = 'null' or (jsonb_typeof(p_caminho) = 'array'
    and jsonb_array_length(p_caminho) <= 256
    and not exists (select 1 from jsonb_array_elements(p_caminho) q
      where case when jsonb_typeof(q.value) = 'array' then jsonb_array_length(q.value) <> 2
          or sala_interno.coord(q.value -> 0) is null or sala_interno.coord(q.value -> 1) is null
        else true end))
$$;

-- O movimento em si (mover_token e responder_movimento): posição canônica,
-- trilha com o público do momento, linha de vista de quem controla e a versão
-- canônica. Devolve a versão nova do token.
drop function if exists sala_interno.mover(uuid, text, text, uuid, uuid, numeric, numeric, jsonb, numeric);
create or replace function sala_interno.mover(p_sala uuid, p_op text, p_combatente text, p_autor uuid, p_aprovado uuid,
  p_x numeric, p_y numeric, p_caminho jsonb, p_custo_m numeric, p_elevacao numeric)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  v_t    public.sala_tokens;
  v_vers bigint;
begin
  select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = p_combatente for update;
  update public.sala_tokens t set x = p_x, y = p_y, elevacao = coalesce(p_elevacao, v_t.elevacao),
    versao = t.versao + 1, atualizado_por = p_autor, atualizado_em = now()
  where t.id = v_t.id returning versao into v_vers;
  insert into public.sala_movimentos (sala_id, op_id, combatente, autor, aprovado_por, de, para, caminho, custo_m, modo, publico)
  values (p_sala, p_op, p_combatente, p_autor, p_aprovado,
    jsonb_build_object('cenaId', v_t.cena_id, 'piso', v_t.piso, 'x', v_t.x, 'y', v_t.y, 'elevacao', v_t.elevacao),
    jsonb_build_object('cenaId', v_t.cena_id, 'piso', v_t.piso, 'x', p_x, 'y', p_y, 'elevacao', coalesce(p_elevacao, v_t.elevacao)),
    case when jsonb_typeof(p_caminho) = 'array' then p_caminho end, p_custo_m, sala_interno.modo_de(p_sala, p_combatente),
    array(select m.conta from public.sala_membros m where m.sala_id = p_sala and m.removido_em is null
      and m.papel = 'jogador' and sala_interno.controla_conta(p_sala, m.conta, p_combatente, 'mover')));
  if (select count(*) from public.sala_movimentos v where v.sala_id = p_sala) > 2200 then
    delete from public.sala_movimentos v where v.sala_id = p_sala and v.id in (
      select v2.id from public.sala_movimentos v2 where v2.sala_id = p_sala order by v2.em desc offset 2000);
  end if;
  perform sala_interno.vista_do_controle(p_sala, p_combatente);
  perform sala_interno.subir_canonico(p_sala);
  return v_vers;
end $$;

-- mover_token (seção 4.3): controle, modo lido do banco, vez, versão e paredes.
drop function if exists public.mover_token(uuid, text, text, bigint, numeric, numeric, jsonb, numeric);
create or replace function public.mover_token(p_sala uuid, p_op text, p_combatente text, p_versao bigint,
  p_x numeric, p_y numeric, p_caminho jsonb default null, p_custo_m numeric default null, p_elevacao numeric default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_conta uuid := auth.uid();
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'mover_token');
  v_t     public.sala_tokens;
  v_modo  text;
  v_vers  bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if (sala_interno.visivel_vtt(p_sala, p_combatente, v_papel)).id is null then raise exception 'Combatente Ausente'; end if;
  if not sala_interno.controla(p_sala, p_combatente, 'mover') then raise exception 'Sem Permissão'; end if;
  select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = p_combatente for update;
  if v_t.id is null or v_t.cena_id is null or p_versao is null or p_x is null or p_y is null
     or abs(p_x) > 100000000 or abs(p_y) > 100000000 or not sala_interno.caminho_valido(p_caminho)
     or (p_custo_m is not null and (p_custo_m < 0 or p_custo_m > 1000000))
     or abs(p_elevacao) > 100000 then
    raise exception 'Operação Inválida';
  end if;
  if v_papel <> 'mestre' and (select e.status from public.sala_estado e where e.sala_id = p_sala) = 'ativo' then
    v_modo := sala_interno.modo_de(p_sala, p_combatente);
    if v_modo = 'aprovacao' then raise exception 'Precisa de Aprovação'; end if;
    if v_modo = 'naVez' and (select o.vez from public.sala_ordem_mestre o where o.sala_id = p_sala) is distinct from p_combatente then
      raise exception 'Fora da Vez';
    end if;
  end if;
  if v_t.versao <> p_versao then raise exception 'Movido por Outra Pessoa'; end if;
  if v_papel <> 'mestre' and sala_interno.caminho_bloqueado(p_sala, v_t.cena_id, v_t.piso, v_t.x, v_t.y, p_caminho, p_x, p_y) then
    raise exception 'Caminho Bloqueado';
  end if;
  v_vers := sala_interno.mover(p_sala, p_op, p_combatente, v_conta, null, p_x, p_y, p_caminho, p_custo_m, p_elevacao);
  return sala_interno.op_gravar(p_sala, p_op, 'mover_token', jsonb_build_object('versao', v_vers));
end $$;

-- Com Aprovação: grava o pedido com a versão do token e o caminho, sem mover.
-- Um pedido aberto por combatente: o novo deixa o anterior desatualizado.
drop function if exists public.pedir_movimento(uuid, text, text, bigint, numeric, numeric, jsonb);
create or replace function public.pedir_movimento(p_sala uuid, p_op text, p_combatente text, p_versao bigint,
  p_x numeric, p_y numeric, p_caminho jsonb default null, p_custo_m numeric default null, p_elevacao numeric default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_conta uuid := auth.uid();
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'pedir_movimento');
  v_t     public.sala_tokens;
begin
  if v_feita is not null then return v_feita; end if;
  if (sala_interno.visivel_vtt(p_sala, p_combatente, v_papel)).id is null then raise exception 'Combatente Ausente'; end if;
  if v_papel <> 'jogador' or not sala_interno.controla(p_sala, p_combatente, 'mover') then raise exception 'Sem Permissão'; end if;
  select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = p_combatente;
  if v_t.id is null or v_t.cena_id is null or p_versao is null or p_x is null or p_y is null
     or abs(p_x) > 100000000 or abs(p_y) > 100000000 or not sala_interno.caminho_valido(p_caminho)
     or (p_custo_m is not null and (p_custo_m < 0 or p_custo_m > 1000000))
     or abs(p_elevacao) > 100000 then
    raise exception 'Operação Inválida';
  end if;
  if v_t.versao <> p_versao then raise exception 'Movido por Outra Pessoa'; end if;
  if sala_interno.caminho_bloqueado(p_sala, v_t.cena_id, v_t.piso, v_t.x, v_t.y, p_caminho, p_x, p_y) then
    raise exception 'Caminho Bloqueado';
  end if;
  update public.sala_pedidos_movimento pm set estado = 'desatualizado', motivo = 'Pedido Desatualizado', respondido_em = now()
  where pm.sala_id = p_sala and pm.combatente = p_combatente and pm.estado = 'pendente';
  insert into public.sala_pedidos_movimento (sala_id, pedido_id, combatente, autor, versao_token, para, caminho, custo_m)
  values (p_sala, p_op, p_combatente, v_conta, v_t.versao,
    jsonb_build_object('cenaId', v_t.cena_id, 'piso', v_t.piso, 'x', p_x, 'y', p_y, 'elevacao', p_elevacao),
    case when jsonb_typeof(p_caminho) = 'array' then p_caminho end, p_custo_m);
  return sala_interno.op_gravar(p_sala, p_op, 'pedir_movimento', jsonb_build_object('pedido', p_op));
end $$;

-- O Mestre responde. Ao aceitar, confere de novo o controle de quem pediu, a
-- versão do token e as paredes. Se algo mudou, o pedido fica desatualizado (com
-- o motivo), o token fica onde está e a resposta conta isso, sem erro.
create or replace function public.responder_movimento(p_sala uuid, p_op text, p_pedido text, p_aceitar boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, true);
  v_conta  uuid := auth.uid();
  v_feita  jsonb := sala_interno.op_feita(p_sala, p_op, 'responder_movimento');
  v_pm     public.sala_pedidos_movimento;
  v_t      public.sala_tokens;
  v_motivo text;
  v_vers   bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  select * into v_pm from public.sala_pedidos_movimento pm where pm.sala_id = p_sala and pm.pedido_id = p_pedido for update;
  if v_pm.id is null then raise exception 'Pedido Ausente'; end if;
  if v_pm.estado <> 'pendente' then raise exception 'Pedido Respondido'; end if;
  if not coalesce(p_aceitar, false) then
    update public.sala_pedidos_movimento pm set estado = 'recusado', respondido_por = v_conta, respondido_em = now()
    where pm.id = v_pm.id;
    return sala_interno.op_gravar(p_sala, p_op, 'responder_movimento', jsonb_build_object('estado', 'recusado'));
  end if;
  select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = v_pm.combatente for update;
  if not sala_interno.controla_conta(p_sala, v_pm.autor, v_pm.combatente, 'mover') then
    v_motivo := 'Controle Retomado';
  elsif v_t.id is null or v_t.versao <> v_pm.versao_token or v_t.cena_id is distinct from v_pm.para ->> 'cenaId'
     or v_t.piso is distinct from v_pm.para ->> 'piso' then
    v_motivo := 'Pedido Desatualizado';
  elsif sala_interno.caminho_bloqueado(p_sala, v_t.cena_id, v_t.piso, v_t.x, v_t.y, v_pm.caminho,
      (v_pm.para ->> 'x')::numeric, (v_pm.para ->> 'y')::numeric) then
    v_motivo := 'Caminho Bloqueado';
  end if;
  if v_motivo is not null then
    update public.sala_pedidos_movimento pm set estado = 'desatualizado', motivo = v_motivo, respondido_por = v_conta,
      respondido_em = now()
    where pm.id = v_pm.id;
    return sala_interno.op_gravar(p_sala, p_op, 'responder_movimento',
      jsonb_build_object('estado', 'desatualizado', 'motivo', v_motivo));
  end if;
  v_vers := sala_interno.mover(p_sala, p_op, v_pm.combatente, v_pm.autor, v_conta,
    (v_pm.para ->> 'x')::numeric, (v_pm.para ->> 'y')::numeric, v_pm.caminho, v_pm.custo_m, (v_pm.para ->> 'elevacao')::numeric);
  update public.sala_pedidos_movimento pm set estado = 'aceito', respondido_por = v_conta, respondido_em = now()
  where pm.id = v_pm.id;
  return sala_interno.op_gravar(p_sala, p_op, 'responder_movimento', jsonb_build_object('estado', 'aceito', 'versao', v_vers));
end $$;

-- A porta. O Mestre mexe em qualquer uma. O jogador abre e fecha porta não
-- secreta e destrancada, encostada (até uma célula) num token que controla. A
-- porta secreta responde como porta que não existe.
create or replace function public.abrir_porta(p_sala uuid, p_op text, p_combatente text, p_cena_id text, p_piso text,
  p_porta text, p_estado text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'abrir_porta');
  v_s     sala_interno.segmentos;
  v_t     public.sala_tokens;
  v_cel   numeric;
begin
  if v_feita is not null then return v_feita; end if;
  if p_estado is null or p_estado not in ('aberta', 'fechada', 'trancada') then raise exception 'Operação Inválida'; end if;
  select * into v_s from sala_interno.segmentos s
  where s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = p_piso and s.elemento = 'porta' and s.elemento_id = p_porta
  for update;
  if v_papel <> 'mestre' then
    if v_s.sala_id is null or v_s.secreta then raise exception 'Operação Inválida'; end if;
    if v_papel <> 'jogador' or v_s.estado = 'trancada' or p_estado = 'trancada' then raise exception 'Sem Permissão'; end if;
    if (sala_interno.visivel_vtt(p_sala, p_combatente, v_papel)).id is null then raise exception 'Combatente Ausente'; end if;
    if not sala_interno.controla(p_sala, p_combatente, 'mover') then raise exception 'Sem Permissão'; end if;
    select * into v_t from public.sala_tokens t where t.sala_id = p_sala and t.combatente = p_combatente;
    select coalesce(case when jsonb_typeof(c.dados #> '{grade,celulaPx}') = 'number'
        and (c.dados #>> '{grade,celulaPx}')::numeric > 0 then (c.dados #>> '{grade,celulaPx}')::numeric end, 50)
    into v_cel from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = p_cena_id;
    if v_t.id is null or v_t.cena_id is distinct from p_cena_id or v_t.piso is distinct from p_piso
       or sala_interno.distancia_ao_segmento(v_t.x, v_t.y, v_s.x1 / 100.0, v_s.y1 / 100.0, v_s.x2 / 100.0, v_s.y2 / 100.0) > v_cel then
      raise exception 'Operação Inválida';
    end if;
  elsif v_s.sala_id is null then
    raise exception 'Operação Inválida';
  end if;
  if v_s.estado is distinct from p_estado then
    update sala_interno.segmentos s set estado = p_estado, bloqueia_mov = s.secreta or p_estado <> 'aberta'
    where s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = p_piso and s.elemento = 'porta' and s.elemento_id = p_porta;
    update public.sala_cenas c set dados = jsonb_set(c.dados, '{pisos}', (
        select jsonb_agg(case when p.value ->> 'id' = p_piso then jsonb_set(p.value, '{portas}', coalesce((
            select jsonb_agg(case when d.value ->> 'id' = p_porta then d.value || jsonb_build_object('estado', p_estado)
              else d.value end order by d.ord)
            from jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) with ordinality as d(value, ord)), '[]'::jsonb))
          else p.value end order by p.ord)
        from jsonb_array_elements(c.dados -> 'pisos') with ordinality as p(value, ord))),
      versao = c.versao + 1, atualizado_por = auth.uid(), atualizado_em = now()
    where c.sala_id = p_sala and c.cena_id = p_cena_id;
    update public.sala_cena_blocos b set segmentos = jsonb_set(b.segmentos, '{portas}', (
        select jsonb_agg(case when d.value ->> 'id' = p_porta then d.value || jsonb_build_object('estado', p_estado)
          else d.value end order by d.ord)
        from jsonb_array_elements(b.segmentos -> 'portas') with ordinality as d(value, ord))), atualizado_em = now()
    where b.sala_id = p_sala and b.cena_id = p_cena_id and b.piso = p_piso
      and b.segmentos -> 'portas' @> jsonb_build_array(jsonb_build_object('id', p_porta));
    perform sala_interno.subir_canonico(p_sala);
  end if;
  return sala_interno.op_gravar(p_sala, p_op, 'abrir_porta', jsonb_build_object('estado', p_estado));
end $$;

-- A névoa de uma cena e piso, com a versão esperada (0 para a primeira). Cobrir de novo tira a vista de quem via o piso, na
-- mesma transação (T-68). O Mestre que junta os passos num só (o Pincel passa do limite) ou usa o Revelar Tudo manda
-- `soRevela` em p_dados, e ninguém pisca. O campo é só do pedido: não fica gravado.
create or replace function public.gravar_nevoa(p_sala uuid, p_op text, p_cena_id text, p_piso text, p_versao bigint,
  p_dados jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'gravar_nevoa');
  v_n     public.sala_nevoa;
  v_vers  bigint;
  v_antes jsonb;
  v_dados jsonb;
  v_peso  bigint;
  v_agora bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if jsonb_typeof(p_dados) is distinct from 'object' or p_versao is null or not exists (select 1 from public.sala_cenas c
      where c.sala_id = p_sala and c.cena_id = p_cena_id
        and exists (select 1 from jsonb_array_elements(c.dados -> 'pisos') p where p.value ->> 'id' = p_piso)) then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_dados::text) > 262144 then raise exception 'Operação Grande Demais'; end if;
  select * into v_n from public.sala_nevoa n where n.sala_id = p_sala and n.cena_id = p_cena_id and n.piso = p_piso for update;
  if coalesce(v_n.versao, 0) <> p_versao then raise exception 'Versão Mudou' using detail = coalesce(v_n.versao, 0)::text; end if;
  v_dados := p_dados - 'soRevela';
  v_peso := sala_interno.bytes_das_cenas(p_sala);
  if v_n.id is null then
    -- Até a primeira gravação vale a névoa que veio na cena.
    select p.value -> 'nevoa' into v_antes from public.sala_cenas c, jsonb_array_elements(c.dados -> 'pisos') p
    where c.sala_id = p_sala and c.cena_id = p_cena_id and p.value ->> 'id' = p_piso;
    insert into public.sala_nevoa (sala_id, cena_id, piso, dados) values (p_sala, p_cena_id, p_piso, v_dados)
    returning versao into v_vers;
  else
    v_antes := v_n.dados;
    update public.sala_nevoa n set dados = v_dados, versao = n.versao + 1, atualizado_em = now()
    where n.id = v_n.id returning versao into v_vers;
  end if;
  v_agora := sala_interno.bytes_das_cenas(p_sala);
  if v_agora > v_peso and v_agora > (select t.cenas_bytes_por_sala from sala_interno.tetos t where t.id) then
    raise exception 'Limite da Sala';
  end if;
  if p_dados -> 'soRevela' is distinct from 'true'::jsonb and sala_interno.nevoa_recobre(v_antes, v_dados) then
    perform sala_interno.subir_epocas(p_sala, '{}', '{}', sala_interno.contas_com_vista(p_sala, p_cena_id, p_piso));
  end if;
  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'gravar_nevoa', jsonb_build_object('versao', v_vers));
end $$;

-- A lista de contas de um público: "todos" ou até 50 ids de conta.
create or replace function sala_interno.publico_valido(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select p = '"todos"'::jsonb or (jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 50
    and not exists (select 1 from jsonb_array_elements(p) e
      where jsonb_typeof(e.value) is distinct from 'string'
        or (e.value #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
$$;

-- Os tetos do título e do texto de nota e material, os de LIMITES_DE_EDICAO (vtt/ferramentas/edicao.js), que o assert confere.
-- Em gravar_desenho valem para qualquer tipo: o tipo vem de quem grava.
create or replace function sala_interno.texto_cabe(p_dados jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select char_length(coalesce(p_dados ->> 'titulo', '')) <= 120 and char_length(coalesce(p_dados ->> 'texto', '')) <= 4000
$$;

-- Desenho e nota de jogador. O jogador só desenha no piso em que tem área. A
-- camada do Mestre é só de Mestre. Quem não é Mestre só mexe no que é seu.
-- A nota solta (sem x e sem y) só pede que ele esteja na cena, e o piso dela é sempre o
-- primeiro da cena: a linha chega a quem nunca esteve onde o autor está.
create or replace function public.gravar_desenho(p_sala uuid, p_op text, p_desenho_id text, p_cena_id text, p_piso text,
  p_dados jsonb, p_publico jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, true);
  v_conta  uuid := auth.uid();
  v_feita  jsonb := sala_interno.op_feita(p_sala, p_op, 'gravar_desenho');
  v_camada text := coalesce(p_dados ->> 'camada', 'publica');
  v_solta  boolean := coalesce(p_dados ->> 'tipo' = 'nota' and p_dados ->> 'x' is null and p_dados ->> 'y' is null, false);
  v_d      public.sala_desenhos;
  v_vers   bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel = 'espectador' then raise exception 'Sem Permissão'; end if;
  if p_desenho_id is null or p_desenho_id !~ '^[A-Za-z0-9_:.-]{1,100}$' or jsonb_typeof(p_dados) is distinct from 'object'
     or v_camada not in ('publica', 'mestre') or not sala_interno.publico_valido(coalesce(p_publico, '"todos"'::jsonb))
     or not exists (select 1 from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = p_cena_id
       and exists (select 1 from jsonb_array_elements(c.dados -> 'pisos') p where p.value ->> 'id' = p_piso)) then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_dados::text) > 32768 or not sala_interno.texto_cabe(p_dados) then raise exception 'Operação Grande Demais'; end if;
  if v_papel <> 'mestre' and (v_camada = 'mestre' or not (case when v_solta then sala_interno.na_cena(p_sala, p_cena_id)
      else sala_interno.tem_area(p_sala, p_cena_id, p_piso) end)) then
    raise exception 'Sem Permissão';
  end if;
  if v_solta then
    p_piso := (select c.dados -> 'pisos' -> 0 ->> 'id' from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = p_cena_id);
  end if;
  select * into v_d from public.sala_desenhos d where d.sala_id = p_sala and d.desenho_id = p_desenho_id for update;
  -- Regravar um desenho apagado ocupa uma das 500 vagas, como um novo. A linha do apagado fica, e tem um teto próprio.
  if (v_d.id is null or v_d.apagado)
     and (select count(*) from public.sala_desenhos d where d.sala_id = p_sala and not d.apagado) >= 500 then
    raise exception 'Limite da Sala';
  end if;
  if v_d.id is null then
    if (select count(*) from public.sala_desenhos d where d.sala_id = p_sala)
       >= (select t.linhas_de_desenho_por_sala from sala_interno.tetos t where t.id) then
      -- As apagadas há mais de um dia dão o lugar: já sem conteúdo, e ninguém as lê (a Sala permanente as juntaria para sempre).
      delete from public.sala_desenhos d where d.sala_id = p_sala and d.apagado and d.atualizado_em < now() - interval '1 day';
      if (select count(*) from public.sala_desenhos d where d.sala_id = p_sala)
         >= (select t.linhas_de_desenho_por_sala from sala_interno.tetos t where t.id) then
        raise exception 'Limite da Sala';
      end if;
    end if;
    insert into public.sala_desenhos (sala_id, desenho_id, autor, cena_id, piso, camada, dados, publico)
    values (p_sala, p_desenho_id, v_conta, p_cena_id, p_piso, v_camada, p_dados, coalesce(p_publico, '"todos"'::jsonb))
    returning versao into v_vers;
  else
    if v_papel <> 'mestre' and v_d.autor is distinct from v_conta then raise exception 'Sem Permissão'; end if;
    update public.sala_desenhos d set cena_id = p_cena_id, piso = p_piso, camada = v_camada, dados = p_dados,
      publico = coalesce(p_publico, '"todos"'::jsonb), apagado = false, versao = d.versao + 1, atualizado_em = now()
    where d.id = v_d.id returning versao into v_vers;
  end if;
  return sala_interno.op_gravar(p_sala, p_op, 'gravar_desenho', jsonb_build_object('versao', v_vers));
end $$;

-- Apagar é marcar (o tempo real não manda delete), e o conteúdo sai.
create or replace function public.apagar_desenho(p_sala uuid, p_op text, p_desenho_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'apagar_desenho');
  v_d     public.sala_desenhos;
begin
  if v_feita is not null then return v_feita; end if;
  select * into v_d from public.sala_desenhos d where d.sala_id = p_sala and d.desenho_id = p_desenho_id for update;
  if v_d.id is null then raise exception 'Operação Inválida'; end if;
  if v_papel <> 'mestre' and v_d.autor is distinct from auth.uid() then raise exception 'Sem Permissão'; end if;
  update public.sala_desenhos d set apagado = true, dados = '{}'::jsonb, versao = d.versao + 1, atualizado_em = now()
  where d.id = v_d.id and not d.apagado;
  return sala_interno.op_gravar(p_sala, p_op, 'apagar_desenho', jsonb_build_object('apagado', true));
end $$;

-- Material mostrado pelo Mestre a "todos" ou a uma lista de contas. Lista vazia
-- esconde de novo.
create or replace function public.mostrar_material(p_sala uuid, p_op text, p_material_id text, p_dados jsonb, p_publico jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_conta uuid := auth.uid();
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'mostrar_material');
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_material_id is null or p_material_id !~ '^[A-Za-z0-9_:.-]{1,100}$' or jsonb_typeof(p_dados) is distinct from 'object'
     or p_publico is null or not sala_interno.publico_valido(p_publico) then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_dados::text) > 65536 or not sala_interno.texto_cabe(p_dados) then raise exception 'Operação Grande Demais'; end if;
  if not exists (select 1 from public.sala_materiais m where m.sala_id = p_sala and m.material_id = p_material_id)
     and (select count(*) from public.sala_materiais m where m.sala_id = p_sala) >= 50 then
    -- Não há como apagar um material, só escondê-lo. O escondido há mais tempo, e há mais de 30 dias, dá o lugar ao novo.
    delete from public.sala_materiais m where m.id = (select x.id from public.sala_materiais x
      where x.sala_id = p_sala and x.publico = '[]'::jsonb and x.atualizado_em < now() - interval '30 days'
      order by x.atualizado_em, x.id limit 1);
    if not found then raise exception 'Limite da Sala'; end if;
  end if;
  insert into public.sala_materiais as m (sala_id, material_id, dados, publico, atualizado_por)
  values (p_sala, p_material_id, p_dados, p_publico, v_conta)
  on conflict (sala_id, material_id) do update set dados = excluded.dados, publico = excluded.publico,
    atualizado_por = excluded.atualizado_por, atualizado_em = now();
  return sala_interno.op_gravar(p_sala, p_op, 'mostrar_material', jsonb_build_object('materialId', p_material_id));
end $$;

-- Metadados da mídia da Sala. Os tetos são os de midia_recusa: aqui a recusa sai com o motivo, e quem decide é midia_pode_enviar.
create or replace function public.registrar_midia(p_sala uuid, p_op text, p_sha256 text, p_tipo text, p_bytes bigint,
  p_caminho text, p_largura integer default null, p_altura integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'registrar_midia');
  v_cam   jsonb := sala_interno.ler_caminho(p_caminho);
  v_recusa text;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$' or p_tipo is null or p_tipo not in ('image/webp', 'image/png', 'image/jpeg')
     or p_bytes is null or p_bytes < 1 or v_cam is null or (v_cam ->> 'sala')::uuid <> p_sala
     or (v_cam ->> 'tipo' in ('retrato', 'material') and v_cam ->> 'sha' <> p_sha256)
     or (p_largura is not null and p_largura not between 1 and 65536)
     or (p_altura is not null and p_altura not between 1 and 65536) then
    raise exception 'Operação Inválida';
  end if;
  v_recusa := sala_interno.midia_recusa(p_sala, auth.uid(), p_caminho, p_bytes);
  if v_recusa is not null then raise exception '%', v_recusa; end if;
  insert into public.sala_midia as m (sala_id, sha256, tipo, bytes, caminho, largura, altura, criado_por)
  values (p_sala, p_sha256, p_tipo, p_bytes, p_caminho, p_largura, p_altura, auth.uid())
  on conflict (sala_id, caminho) do update set sha256 = excluded.sha256, tipo = excluded.tipo, bytes = excluded.bytes,
    largura = excluded.largura, altura = excluded.altura, criado_por = excluded.criado_por, criado_em = now();
  return sala_interno.op_gravar(p_sala, p_op, 'registrar_midia', jsonb_build_object('caminho', p_caminho));
end $$;

-- Extensão (C-13, só dado): manifesto e conteúdo público para os membros, o
-- conteúdo do Mestre na tabela irmã. Até 10 ativas por Sala.
create or replace function public.ativar_extensao(p_sala uuid, p_op text, p_extensao_id text, p_manifesto jsonb,
  p_conteudo_publico jsonb, p_conteudo_mestre jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, false);
  v_feita  jsonb := sala_interno.op_feita(p_sala, p_op, 'ativar_extensao');
  v_ativas integer;
  v_id     uuid;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_extensao_id is null or p_extensao_id !~ '^[A-Za-z0-9_.-]{1,64}$' or jsonb_typeof(p_manifesto) is distinct from 'object'
     or jsonb_typeof(coalesce(p_conteudo_publico, '{}'::jsonb)) <> 'object'
     or jsonb_typeof(coalesce(p_conteudo_mestre, '{}'::jsonb)) <> 'object' then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_manifesto::text) + octet_length(coalesce(p_conteudo_publico, '{}'::jsonb)::text) > 262144
     or octet_length(coalesce(p_conteudo_mestre, '{}'::jsonb)::text) > 262144 then
    raise exception 'Operação Grande Demais';
  end if;
  -- O teto é das ativas. A desligada há mais tempo dá o lugar à nova, e a Sala segue com 10 linhas no máximo (T-47).
  if not exists (select 1 from public.sala_extensoes e where e.sala_id = p_sala and e.extensao_id = p_extensao_id) then
    select count(*) into v_ativas from public.sala_extensoes e where e.sala_id = p_sala and e.ativa;
    if v_ativas >= 10 then raise exception 'Limite da Sala'; end if;
    delete from public.sala_extensoes e where e.id in (
      select x.id from public.sala_extensoes x where x.sala_id = p_sala and not x.ativa
      order by x.atualizado_em desc, x.id offset 9 - v_ativas);
  end if;
  insert into public.sala_extensoes as e (sala_id, extensao_id, manifesto, conteudo_publico, ativa, atualizado_por)
  values (p_sala, p_extensao_id, p_manifesto, coalesce(p_conteudo_publico, '{}'::jsonb), true, auth.uid())
  on conflict (sala_id, extensao_id) do update set manifesto = excluded.manifesto, conteudo_publico = excluded.conteudo_publico,
    ativa = true, atualizado_por = excluded.atualizado_por, atualizado_em = now()
  returning e.id into v_id;
  insert into public.sala_extensoes_mestre as x (extensao, sala_id, conteudo_mestre)
  values (v_id, p_sala, coalesce(p_conteudo_mestre, '{}'::jsonb))
  on conflict (extensao) do update set conteudo_mestre = excluded.conteudo_mestre, atualizado_em = now();
  return sala_interno.op_gravar(p_sala, p_op, 'ativar_extensao', jsonb_build_object('ativa', true));
end $$;

create or replace function public.desativar_extensao(p_sala uuid, p_op text, p_extensao_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, false);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'desativar_extensao');
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  update public.sala_extensoes e set ativa = false, atualizado_por = auth.uid(), atualizado_em = now()
  where e.sala_id = p_sala and e.extensao_id = p_extensao_id and e.ativa;
  return sala_interno.op_gravar(p_sala, p_op, 'desativar_extensao', jsonb_build_object('ativa', false));
end $$;

-- ----------------------------------------------------------------------------
-- O PROJETOR (seção 4.9). Mandato de 10 s a um aparelho de Mestre. A gravação
-- das vistas (C-17) confere o mandato e a versão canônica, e recusa por conta
-- a parte calculada com a época velha.
-- ----------------------------------------------------------------------------

create or replace function public.assumir_projetor(p_sala uuid, p_aparelho text, p_versao_algoritmo integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_conta uuid := auth.uid();
  v_p     public.sala_projetor;
  v_vence timestamptz := now() + interval '10 seconds';
begin
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_aparelho is null or p_aparelho !~ '^[A-Za-z0-9_-]{1,64}$' or p_versao_algoritmo is null then
    raise exception 'Operação Inválida';
  end if;
  if p_versao_algoritmo < (select t.versao_minima_projetor from sala_interno.tetos t where t.id) then
    raise exception 'Atualize a Página';
  end if;
  select * into v_p from public.sala_projetor p where p.sala_id = p_sala for update;
  if v_p.sala_id is not null and v_p.vence_em > now()
     and (v_p.aparelho is distinct from p_aparelho or v_p.conta is distinct from v_conta) then
    return jsonb_build_object('mandato', false, 'venceEm', v_p.vence_em);
  end if;
  insert into public.sala_projetor as p (sala_id, aparelho, conta, versao_algoritmo, vence_em)
  values (p_sala, p_aparelho, v_conta, p_versao_algoritmo, v_vence)
  on conflict (sala_id) do update set aparelho = excluded.aparelho, conta = excluded.conta,
    versao_algoritmo = excluded.versao_algoritmo, vence_em = excluded.vence_em, atualizado_em = now();
  return jsonb_build_object('mandato', true, 'venceEm', v_vence,
    'versaoCanonica', coalesce((select c.versao from sala_interno.canonico c where c.sala_id = p_sala), 0));
end $$;

-- O lote do projetor. QUEM vê cada token vem do cálculo de visão do aparelho (é
-- o que o banco não refaz). O resto do corte é do banco: a posição é a canônica, criatura Oculta e token
-- escondido só para quem controla, nome e faixa da Barra de Vida pela visão
-- (resumo_por_visao), retrato só se for mídia registrada da Sala, cena e piso
-- existentes e a época de cada conta. O token que saiu da vista fica com
-- posição nula. As concessões de bloco: entram as novas, saem as que faltam.
create or replace function public.gravar_vistas(p_sala uuid, p_aparelho text, p_versao_canonica bigint, p_lote jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel     text := sala_interno.abrir_vtt(p_sala, true);
  v_conta     uuid := auth.uid();
  v_p         public.sala_projetor;
  v_item      jsonb;
  v_alvo      uuid;
  v_m         public.sala_membros;
  v_cena      text;
  v_piso      text;
  v_ids       text[];
  v_gravadas  integer := 0;
  v_recusadas jsonb := '[]'::jsonb;
begin
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if jsonb_typeof(p_lote) is distinct from 'array' or jsonb_array_length(p_lote) > 400 then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_lote::text) > 8388608 then raise exception 'Operação Grande Demais'; end if;
  select * into v_p from public.sala_projetor p where p.sala_id = p_sala;
  if v_p.sala_id is null or v_p.aparelho is distinct from p_aparelho or v_p.conta is distinct from v_conta
     or v_p.vence_em <= now() then
    raise exception 'Sem Permissão';
  end if;
  if p_versao_canonica is distinct from (select c.versao from sala_interno.canonico c where c.sala_id = p_sala) then
    raise exception 'Vista Velha';
  end if;

  for v_item in select value from jsonb_array_elements(p_lote) loop
    if jsonb_typeof(v_item) is distinct from 'object'
       or coalesce(v_item ->> 'conta', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(v_item -> 'cenaId') is distinct from 'string' or jsonb_typeof(v_item -> 'piso') is distinct from 'string'
       or jsonb_typeof(v_item -> 'epoca') is distinct from 'number'
       or coalesce(jsonb_typeof(v_item -> 'area'), 'null') not in ('object', 'null')
       or coalesce(jsonb_typeof(v_item -> 'tokens'), 'array') <> 'array'
       or coalesce(jsonb_typeof(v_item -> 'blocos'), 'array') <> 'array'
       or jsonb_array_length(coalesce(v_item -> 'tokens', '[]'::jsonb)) > 500
       or jsonb_array_length(coalesce(v_item -> 'blocos', '[]'::jsonb)) > 64 then
      raise exception 'Operação Inválida';
    end if;
    v_cena := v_item ->> 'cenaId';
    v_piso := v_item ->> 'piso';
    if not exists (select 1 from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = v_cena
        and exists (select 1 from jsonb_array_elements(c.dados -> 'pisos') p where p.value ->> 'id' = v_piso))
       or exists (select 1 from jsonb_array_elements(coalesce(v_item -> 'blocos', '[]'::jsonb)) b
        where jsonb_typeof(b.value) is distinct from 'number' or (b.value #>> '{}')::numeric not in (select generate_series(0, 63)))
       or exists (select 1 from jsonb_array_elements(coalesce(v_item -> 'tokens', '[]'::jsonb)) t
        where jsonb_typeof(t.value) is distinct from 'object' or jsonb_typeof(t.value -> 'combatenteId') is distinct from 'string'
          or sala_interno.coord(t.value -> 'x') is null or sala_interno.coord(t.value -> 'y') is null) then
      raise exception 'Operação Inválida';
    end if;
    if v_item ? 'area' and jsonb_typeof(v_item -> 'area') = 'object' and (
         octet_length(coalesce(v_item #> '{area,poligono}', 'null'::jsonb)::text) > 16384
         or octet_length(coalesce(v_item #> '{area,memoria}', 'null'::jsonb)::text) > 32768
         or octet_length(coalesce(v_item #> '{area,elementos}', 'null'::jsonb)::text) > 131072) then
      raise exception 'Operação Grande Demais';
    end if;
    if coalesce(jsonb_typeof(v_item -> 'lembranca'), 'null') not in ('object', 'null')
       or coalesce(jsonb_typeof(v_item #> '{lembranca,portas}'), 'array') <> 'array'
       or coalesce(jsonb_typeof(v_item #> '{lembranca,propria}'), 'null') not in ('object', 'null')
       or coalesce(jsonb_typeof(v_item #> '{lembranca,propria,memoria}'), 'null') not in ('object', 'null')
       or coalesce(jsonb_typeof(v_item #> '{lembranca,propria,portas}'), 'array') <> 'array' then
      raise exception 'Operação Inválida';
    end if;
    if octet_length(coalesce(v_item #> '{lembranca,portas}', 'null'::jsonb)::text) > 131072
       or octet_length(coalesce(v_item #> '{lembranca,propria}', 'null'::jsonb)::text) > 163840
       or (jsonb_typeof(v_item #> '{lembranca,propria}') = 'object' and not sala_interno.propria_cabe(v_item #> '{lembranca,propria}')) then
      raise exception 'Operação Grande Demais';
    end if;

    v_alvo := (v_item ->> 'conta')::uuid;
    select * into v_m from public.sala_membros m where m.sala_id = p_sala and m.conta = v_alvo and m.removido_em is null;
    if v_m.id is null or v_m.papel = 'mestre' or v_m.epoca_vista <> sala_interno.inteiro(v_item -> 'epoca') then
      v_recusadas := v_recusadas || jsonb_build_array(jsonb_build_object('conta', v_item -> 'conta', 'cenaId', v_cena,
        'piso', v_piso, 'motivo', 'Vista Velha'));
      continue;
    end if;

    -- A área (nula: nada visível naquele piso). A nula só troca uma linha que já existe: criar uma contaria à conta o id de um
    -- piso em que ela nunca esteve (T-32).
    insert into public.sala_vista_area as a (sala_id, conta, cena_id, piso, area, epoca)
    select p_sala, v_alvo, v_cena, v_piso, case when jsonb_typeof(v_item -> 'area') = 'object' then v_item -> 'area' end,
      v_m.epoca_vista
    where jsonb_typeof(v_item -> 'area') = 'object' or exists (select 1 from public.sala_vista_area x
      where x.sala_id = p_sala and x.conta = v_alvo and x.cena_id = v_cena and x.piso = v_piso)
    on conflict (sala_id, conta, cena_id, piso) do update set area = excluded.area, epoca = excluded.epoca, atualizado_em = now()
    where (a.area, a.epoca) is distinct from (excluded.area, excluded.epoca);

    -- O que a conta já explorou. Sem área nada muda: quem saiu do piso continua lembrando dele. O projetor de build anterior não
    -- manda a lembrança: as portas vêm da área, e o que é próprio fica como estava.
    if jsonb_typeof(v_item -> 'area') = 'object' then
      insert into public.sala_memorias as x (sala_id, conta, cena_id, piso, memoria, portas, propria)
      values (p_sala, v_alvo, v_cena, v_piso, v_item #> '{area,memoria}',
        coalesce(v_item #> '{lembranca,portas}', case when jsonb_typeof(v_item #> '{area,elementos,portas}') = 'array'
          then v_item #> '{area,elementos,portas}' end, '[]'::jsonb),
        case when jsonb_typeof(v_item #> '{lembranca,propria}') = 'object' then v_item #> '{lembranca,propria}' end)
      on conflict (sala_id, conta, cena_id, piso) do update set memoria = excluded.memoria, portas = excluded.portas,
        propria = case when v_item ? 'lembranca' then excluded.propria else x.propria end, atualizado_em = now()
      where (x.memoria, x.portas, x.propria) is distinct from (excluded.memoria, excluded.portas,
        case when v_item ? 'lembranca' then excluded.propria else x.propria end);
    end if;

    -- Os tokens, com o corte do banco.
    with entrada as (
      select t.value ->> 'combatenteId' as combatente, (t.value ->> 'x')::numeric as x, (t.value ->> 'y')::numeric as y,
        case when jsonb_typeof(t.value -> 'elevacao') = 'number' and abs((t.value ->> 'elevacao')::numeric) <= 100000
          then (t.value ->> 'elevacao')::numeric else 0 end as elevacao,
        case when t.value ->> 'retrato' ~ '^[0-9a-f]{64}$' then t.value ->> 'retrato' end as retrato,
        case when jsonb_typeof(t.value -> 'lado') = 'number' and (t.value ->> 'lado')::numeric > 0
          and (t.value ->> 'lado')::numeric <= 64 then (t.value ->> 'lado')::numeric end as lado
      from jsonb_array_elements(coalesce(v_item -> 'tokens', '[]'::jsonb)) t
    ), cortada as (
      select distinct on (e.combatente) e.combatente, tk.x, tk.y, tk.elevacao, r.nome, e.lado,
        case when sala_interno.controla_conta(p_sala, v_alvo, e.combatente, 'mover') then tk.versao end as versao,
        case when r.tipo = 'personagem' or r.visao in ('barra', 'aberta')
             or sala_interno.controla_conta(p_sala, v_alvo, e.combatente, 'moverEAgir')
          then sala_interno.faixa_de_vida(sala_interno.inteiro(c.completo -> 'pv'), sala_interno.inteiro(c.completo -> 'pvMax'))
        end as barra,
        case when exists (select 1 from public.sala_midia md where md.sala_id = p_sala
            and md.caminho = p_sala::text || '/retratos/' || e.retrato || '.webp') then e.retrato end as retrato
      from entrada e
      join public.sala_resumos r on r.sala_id = p_sala and r.combatente = e.combatente
      left join sala_interno.resumos_completos c on c.resumo_id = r.id
      left join public.sala_tokens tk on tk.sala_id = p_sala and tk.combatente = e.combatente
      where (sala_interno.controla_conta(p_sala, v_alvo, e.combatente, 'mover')
          or ((r.tipo = 'personagem' or r.visao <> 'oculta') and not coalesce(tk.escondido, false)))
        and tk.cena_id is not distinct from v_cena and tk.piso is not distinct from v_piso
      order by e.combatente
    )
    insert into public.sala_vista_tokens as v (sala_id, conta, combatente, cena_id, piso, x, y, elevacao, versao, lado, nome, barra, retrato,
      epoca)
    select p_sala, v_alvo, k.combatente, v_cena, v_piso, k.x, k.y, k.elevacao, k.versao, k.lado, k.nome, k.barra, k.retrato,
      v_m.epoca_vista
    from cortada k
    on conflict (sala_id, conta, combatente) do update set cena_id = excluded.cena_id, piso = excluded.piso, x = excluded.x,
      y = excluded.y, elevacao = excluded.elevacao, versao = excluded.versao, lado = coalesce(excluded.lado, v.lado),
      nome = excluded.nome, barra = excluded.barra, retrato = excluded.retrato, epoca = excluded.epoca, atualizado_em = now()
    where (v.cena_id, v.piso, v.x, v.y, v.elevacao, v.versao, v.lado, v.nome, v.barra, v.retrato, v.epoca)
      is distinct from (excluded.cena_id, excluded.piso, excluded.x, excluded.y, excluded.elevacao, excluded.versao,
        coalesce(excluded.lado, v.lado), excluded.nome, excluded.barra, excluded.retrato, excluded.epoca);

    select coalesce(array_agg(t.value ->> 'combatenteId'), '{}') into v_ids
    from jsonb_array_elements(coalesce(v_item -> 'tokens', '[]'::jsonb)) t;
    update public.sala_vista_tokens v set cena_id = null, piso = null, x = null, y = null, elevacao = null, versao = null, barra = null,
      retrato = null, epoca = v_m.epoca_vista, atualizado_em = now()
    where v.sala_id = p_sala and v.conta = v_alvo and v.cena_id = v_cena and v.piso = v_piso
      and not (v.combatente = any (v_ids))
      and not sala_interno.controla_conta(p_sala, v_alvo, v.combatente, 'mover');

    -- As concessões de bloco.
    delete from public.sala_acesso_blocos b
    where b.sala_id = p_sala and b.conta = v_alvo and b.cena_id = v_cena and b.piso = v_piso
      and not (b.bloco in (select (x.value #>> '{}')::numeric::integer
        from jsonb_array_elements(coalesce(v_item -> 'blocos', '[]'::jsonb)) x));
    insert into public.sala_acesso_blocos as b (sala_id, conta, cena_id, piso, bloco, epoca)
    select distinct p_sala, v_alvo, v_cena, v_piso, (x.value #>> '{}')::numeric::integer, v_m.epoca_vista
    from jsonb_array_elements(coalesce(v_item -> 'blocos', '[]'::jsonb)) x
    on conflict (sala_id, conta, cena_id, piso, bloco) do update set epoca = excluded.epoca
    where b.epoca is distinct from excluded.epoca;

    v_gravadas := v_gravadas + 1;
  end loop;
  return jsonb_build_object('gravadas', v_gravadas, 'recusadas', v_recusadas);
end $$;

-- A VISTA ANDA? (autor, 2026-12-25). O jogador não lê sala_projetor, e sem isto ficaria no escuro sem saber que o cálculo parou com
-- o Mestre na Sala. A resposta é só verdadeiro, falso ou nulo, sem conta, aparelho nem hora. Nulo é "não se sabe": quem não é
-- membro, Sala fechada ou do modelo 1, mapa desligado e Sala em que nenhum projetor começou. O mandato dura 10 s e é renovado de 4
-- em 4, também com nada mudando, e os 20 s a mais cobrem a troca de Mestre e a chamada que demora.
create or replace function public.vista_em_dia(p_sala uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p.vence_em > now() - interval '20 seconds'
  from public.sala_projetor p join public.salas s on s.id = p.sala_id
  where p.sala_id = p_sala and s.status = 'aberta' and s.modelo = 2 and sala_interno.membro(p_sala)
    and coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false)
$$;

-- ----------------------------------------------------------------------------
-- BROADCAST COM ÉPOCA (seção 4.9). Nenhum cliente envia direto aos tópicos com
-- época (não há política de insert para eles em realtime.messages): todo envio
-- passa por aqui, e o servidor escolhe o tópico da época ATUAL. Quem perdeu o
-- papel fica com a autorização guardada presa ao tópico velho, onde ninguém
-- mais envia. O jogador e o espectador só mandam o pedido de ping aos Mestres.
-- ----------------------------------------------------------------------------

create or replace function public.emitir(p_sala uuid, p_publico text, p_conta uuid, p_evento text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_conta  uuid := sala_interno.conta();
  v_s      public.salas;
  v_papel  text := sala_interno.papel(p_sala);
  v_ep     bigint;
  v_topico text;
begin
  select * into v_s from public.salas s where s.id = p_sala;
  if v_s.id is null or v_papel is null then raise exception 'Sala Ausente'; end if;
  if v_s.status <> 'aberta' then raise exception 'Sala Fechada'; end if;
  if v_s.modelo <> 2 then raise exception 'Modelo Errado'; end if;
  if not coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false) then raise exception 'Mapa Desligado'; end if;
  if p_publico is null or p_publico not in ('mestres', 'todos', 'conta') or p_evento is null
     or p_evento !~ '^[A-Za-z0-9_.-]{1,40}$' or coalesce(jsonb_typeof(p_payload), 'object') <> 'object' then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(coalesce(p_payload, '{}'::jsonb)::text) > 8192 then raise exception 'Operação Grande Demais'; end if;
  if v_papel <> 'mestre' and not (p_publico = 'mestres' and p_evento = 'ping') then raise exception 'Sem Permissão'; end if;
  if p_publico = 'mestres' then
    v_topico := 'sala:' || p_sala::text || ':mestres:' || v_s.epoca_mestres;
  elsif p_publico = 'todos' then
    v_topico := 'sala:' || p_sala::text || ':todos:' || v_s.epoca_todos;
  else
    select m.epoca_vista into v_ep from public.sala_membros m
    where m.sala_id = p_sala and m.conta = p_conta and m.removido_em is null and m.papel <> 'mestre';
    if v_ep is null then raise exception 'Membro Ausente'; end if;
    v_topico := 'sala:' || p_sala::text || ':p:' || p_conta::text || ':' || v_ep;
  end if;
  perform realtime.send(jsonb_build_object('autor', v_conta::text, 'papel', v_papel, 'dados', coalesce(p_payload, '{}'::jsonb)),
    p_evento, v_topico, true);
  return jsonb_build_object('enviado', true);
end $$;

-- ----------------------------------------------------------------------------
-- PRIVILÉGIOS DO MODELO 2
-- ----------------------------------------------------------------------------

revoke all on table public.sala_encontro, public.sala_cenas, public.sala_cena_blocos, public.sala_tokens, public.sala_nevoa,
  public.sala_vista_tokens, public.sala_vista_area, public.sala_memorias, public.sala_acesso_blocos, public.sala_projetor, public.sala_desenhos,
  public.sala_materiais, public.sala_extensoes, public.sala_extensoes_mestre, public.sala_delegacoes,
  public.sala_pedidos_movimento, public.sala_movimentos, public.sala_midia from public, anon, authenticated;
grant select on public.sala_encontro, public.sala_cenas, public.sala_cena_blocos, public.sala_tokens, public.sala_nevoa,
  public.sala_vista_tokens, public.sala_vista_area, public.sala_memorias, public.sala_acesso_blocos, public.sala_projetor, public.sala_desenhos,
  public.sala_materiais, public.sala_extensoes, public.sala_extensoes_mestre, public.sala_delegacoes,
  public.sala_pedidos_movimento, public.sala_movimentos, public.sala_midia to authenticated;
-- As colunas novas de salas (o senha_hash segue de fora).
grant select (modelo, recuperada_em, epoca_mestres, epoca_todos) on public.salas to authenticated;
revoke all on all tables in schema sala_interno from public, anon, authenticated;
revoke all on all sequences in schema sala_interno from public, anon, authenticated;

revoke all on all functions in schema sala_interno from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'sala_interno'
      and p.proname in ('papel', 'membro', 'mestre', 'dono_de', 'pode_ler_ficha', 'pode_ler_todos', 'topico_de_membro',
        'delegado_de', 'escopo_cobre', 'minha_epoca', 'no_publico', 'tem_area', 'na_cena', 'tem_bloco', 'pode_ouvir', 'pode_medir', 'ler_caminho',
        'pode_ler_midia', 'pode_gravar_midia', 'modelo')
  loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('ver_sala', 'criar_sala', 'entrar_na_sala', 'minhas_salas', 'uso_das_salas', 'trocar_senha', 'trancar',
        'remover_membro', 'promover_mestre', 'fechar_sala', 'adicionar_combatente', 'remover_combatente',
        'definir_visao', 'definir_dono', 'publicar_resumo', 'gravar_ficha', 'compartilhar_ficha', 'gravar_estado',
        'gravar_operacao', 'responder_pedido',
        'gravar_encontro', 'segredo_da_sala', 'trazer_personagem', 'retirar_personagem', 'recuperar_encontro',
        'confirmar_recuperacao', 'gravar_cena', 'colocar_token', 'mover_token', 'tirar_token', 'pedir_movimento',
        'responder_movimento', 'abrir_porta', 'gravar_nevoa', 'gravar_desenho', 'apagar_desenho', 'mostrar_material',
        'delegar', 'encerrar_delegacao', 'intervir', 'assumir_projetor', 'gravar_vistas', 'vista_em_dia', 'registrar_midia',
        'ativar_extensao', 'desativar_extensao', 'emitir', 'meu_armazenamento')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- TEMPO REAL DO MODELO 2: as tabelas públicas novas entram na publicação
-- (insert e update, como as de hoje). Os tópicos com época só têm política de
-- LEITURA: ninguém envia direto, o envio é por public.emitir. A exceção é a
-- medida ao vivo (pode_medir), que tem os tópicos dela.
-- ----------------------------------------------------------------------------

do $$
declare v_t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach v_t in array array['sala_encontro', 'sala_cenas', 'sala_cena_blocos', 'sala_tokens', 'sala_nevoa',
      'sala_vista_tokens', 'sala_vista_area', 'sala_acesso_blocos', 'sala_projetor', 'sala_desenhos', 'sala_materiais',
      'sala_extensoes', 'sala_extensoes_mestre', 'sala_delegacoes', 'sala_pedidos_movimento', 'sala_movimentos',
      'sala_midia'] loop
    if not exists (select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_t) then
      execute format('alter publication supabase_realtime add table public.%I', v_t);
    end if;
  end loop;
end $$;

do $$
begin
  if to_regclass('realtime.messages') is null then
    raise notice 'Sem realtime.messages: a política dos tópicos com época ficou de fora.';
    return;
  end if;
  begin
    execute 'drop policy if exists "sala: le o topico com epoca" on realtime.messages';
    execute 'create policy "sala: le o topico com epoca" on realtime.messages for select to authenticated '
      || 'using (extension = ''broadcast'' and sala_interno.pode_ouvir((select realtime.topic())))';
  exception when others then
    raise notice 'Não deu para criar a política dos tópicos com época (%). Ver o roteiro.', sqlerrm;
  end;
end $$;

do $$
begin
  if to_regclass('realtime.messages') is null then
    raise notice 'Sem realtime.messages: as políticas da medida ao vivo ficaram de fora.';
    return;
  end if;
  begin
    execute 'drop policy if exists "sala: le a medida ao vivo" on realtime.messages';
    execute 'create policy "sala: le a medida ao vivo" on realtime.messages for select to authenticated '
      || 'using (extension = ''broadcast'' and sala_interno.pode_medir((select realtime.topic()), false))';
    execute 'drop policy if exists "sala: envia a medida ao vivo" on realtime.messages';
    execute 'create policy "sala: envia a medida ao vivo" on realtime.messages for insert to authenticated '
      || 'with check (extension = ''broadcast'' and sala_interno.pode_medir((select realtime.topic()), true))';
  exception when others then
    raise notice 'Não deu para criar as políticas da medida ao vivo (%). Ver o roteiro.', sqlerrm;
  end;
end $$;

commit;

-- ============================================================================
-- VIDA, PE E ALMA ESCONDIDOS (2026-12-23). O jogador pede, o Mestre aceita ou
-- nega, e os números do personagem deixam de chegar aos outros participantes.
-- O estado e os números inteiros moram em sala_vitais, que só o dono e os
-- Mestres leem. O corte é por GATILHO, na raiz (resumos_completos) e em cada
-- linha que os outros leem, de propósito: continua valendo se alguém colar por
-- cima um salas.sql sem este bloco. A política só usa funções que toda versão
-- do arquivo libera. É igual à migração 20261223200000_sala_vitais_ocultos.sql,
-- roda depois dos blocos de cima e pode rodar de novo.
-- ⚠ O corte é espelhado em src/nuvem/sala-projecao.js (`resumoSemVitais`).
-- ============================================================================

begin;

create table if not exists public.sala_vitais (
  id            uuid primary key default gen_random_uuid(),
  sala_id       uuid not null references public.salas (id) on delete cascade,
  combatente    text not null, -- sem referência a sala_resumos: o escondido espera o personagem voltar
  estado        text not null default 'visivel' check (estado in ('visivel', 'pedido', 'oculto', 'negado')),
  resumo        jsonb, -- o resumo inteiro, só enquanto está escondido
  dono_ao_sair  uuid, -- de quem era o personagem quando saiu da Sala
  atualizado_em timestamptz not null default now(),
  unique (sala_id, combatente)
);
alter table public.sala_vitais enable row level security;
revoke all on table public.sala_vitais from public, anon, authenticated;
grant select on public.sala_vitais to authenticated;

drop policy if exists "dono e mestre leem os vitais" on public.sala_vitais;
create policy "dono e mestre leem os vitais" on public.sala_vitais for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (sala_interno.membro(sala_id) and sala_interno.dono_de(sala_id, combatente) is not distinct from (select auth.uid())));

-- O que sobra de um resumo escondido: condições, efeitos e o estado, sem número.
create or replace function sala_interno.resumo_sem_vitais(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(coalesce(p, '{}'::jsonb)) e
    where e.key in ('condicoes', 'efeitos', 'caido', 'morto')), '{}'::jsonb) || '{"vitaisOcultos": true}'::jsonb
$$;

create or replace function sala_interno.vitais_ocultos(p_sala uuid, p_combatente text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sala_vitais v
    where v.sala_id = p_sala and v.combatente = p_combatente and v.estado = 'oculto')
$$;

-- 1. A raiz: o resumo completo guarda o corte, e os números vão para sala_vitais.
-- O upsert passa aqui duas vezes, e na segunda já vem cortado: sem `pv`, não copia.
create or replace function sala_interno.cortar_resumo_completo()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_sala uuid;
  v_c    text;
begin
  select r.sala_id, r.combatente into v_sala, v_c from public.sala_resumos r where r.id = new.resumo_id;
  if v_sala is null or not sala_interno.vitais_ocultos(v_sala, v_c) then return new; end if;
  if new.completo ? 'pv' then
    update public.sala_vitais v set resumo = new.completo, atualizado_em = now()
    where v.sala_id = v_sala and v.combatente = v_c and v.resumo is distinct from new.completo;
  end if;
  new.completo := sala_interno.resumo_sem_vitais(new.completo);
  return new;
end $$;
drop trigger if exists cortar_resumo_completo on sala_interno.resumos_completos;
create trigger cortar_resumo_completo before insert or update on sala_interno.resumos_completos
  for each row execute function sala_interno.cortar_resumo_completo();

-- 2. O resumo que todo membro lê.
create or replace function sala_interno.cortar_resumo_publico()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if sala_interno.vitais_ocultos(new.sala_id, new.combatente) then
    new.publico := sala_interno.resumo_sem_vitais(new.publico);
  end if;
  return new;
end $$;
drop trigger if exists cortar_resumo_publico on public.sala_resumos;
create trigger cortar_resumo_publico before update of publico on public.sala_resumos
  for each row execute function sala_interno.cortar_resumo_publico();

-- 3. O Registro público: sai a Vida antes e depois, e o valor de PE e de Alma.
-- O valor do Dano e da Cura fica, como no de criatura.
create or replace function sala_interno.cortar_operacao_publica()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if sala_interno.vitais_ocultos(new.sala_id, new.publica #>> '{alvo,id}') then
    new.publica := new.publica - 'vida';
    if new.publica ->> 'tipo' in ('gastarPe', 'recuperarPe', 'alma') then new.publica := new.publica - 'valor'; end if;
  end if;
  return new;
end $$;
drop trigger if exists cortar_operacao_publica on public.sala_operacoes_publicas;
create trigger cortar_operacao_publica before insert or update on public.sala_operacoes_publicas
  for each row when (new.publica ?| array['vida', 'valor'])
  execute function sala_interno.cortar_operacao_publica();

-- 4. A barra do token no mapa (modelo 2): só para quem controla o personagem.
create or replace function sala_interno.cortar_barra_do_token()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_resumo jsonb;
begin
  if not sala_interno.vitais_ocultos(new.sala_id, new.combatente) then return new; end if;
  new.barra := null;
  if new.x is not null and sala_interno.controla_conta(new.sala_id, new.conta, new.combatente, 'moverEAgir') then
    select v.resumo into v_resumo from public.sala_vitais v where v.sala_id = new.sala_id and v.combatente = new.combatente;
    new.barra := sala_interno.faixa_de_vida(sala_interno.inteiro(v_resumo -> 'pv'), sala_interno.inteiro(v_resumo -> 'pvMax'));
  end if;
  return new;
end $$;
do $$
begin
  if to_regclass('public.sala_vista_tokens') is null then return; end if;
  drop trigger if exists cortar_barra_do_token on public.sala_vista_tokens;
  create trigger cortar_barra_do_token before insert or update on public.sala_vista_tokens
    for each row execute function sala_interno.cortar_barra_do_token();
end $$;

-- O pedido é do dono de agora: com outro dono, ele cai. O escondido continua.
create or replace function sala_interno.soltar_pedido_de_vitais()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.sala_vitais v set estado = 'visivel', atualizado_em = now()
  where v.sala_id = new.sala_id and v.combatente = new.combatente and v.estado in ('pedido', 'negado');
  return null;
end $$;
drop trigger if exists soltar_pedido_de_vitais on public.sala_resumos;
create trigger soltar_pedido_de_vitais after update of dono on public.sala_resumos
  for each row when (old.dono is distinct from new.dono)
  execute function sala_interno.soltar_pedido_de_vitais();

-- O personagem que sai da Sala leva os números e o pedido, e o escondido espera. Na volta com o mesmo dono ele já entra
-- cortado, e com outro dono entra à vista. O upsert de quem já está na Sala também passa pelo BEFORE INSERT, e não é volta.
create or replace function sala_interno.guardar_vitais_de_quem_sai()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.sala_vitais v where v.sala_id = old.sala_id and v.combatente = old.combatente and v.estado <> 'oculto';
  update public.sala_vitais v set resumo = null, dono_ao_sair = old.dono, atualizado_em = now()
  where v.sala_id = old.sala_id and v.combatente = old.combatente;
  return null;
end $$;
drop trigger if exists guardar_vitais_de_quem_sai on public.sala_resumos;
create trigger guardar_vitais_de_quem_sai after delete on public.sala_resumos
  for each row execute function sala_interno.guardar_vitais_de_quem_sai();

create or replace function sala_interno.esconder_quem_volta()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.sala_resumos r where r.sala_id = new.sala_id and r.combatente = new.combatente) then return new; end if;
  delete from public.sala_vitais v where v.sala_id = new.sala_id and v.combatente = new.combatente
    and (new.tipo <> 'personagem' or v.dono_ao_sair is distinct from new.dono);
  if sala_interno.vitais_ocultos(new.sala_id, new.combatente) then
    new.publico := sala_interno.resumo_sem_vitais(new.publico);
  end if;
  return new;
end $$;
drop trigger if exists esconder_quem_volta on public.sala_resumos;
create trigger esconder_quem_volta before insert on public.sala_resumos
  for each row execute function sala_interno.esconder_quem_volta();

-- Esconder: o estado vem antes, e regravar cada linha faz os gatilhos cortarem.
create or replace function sala_interno.esconder_vitais(p_sala uuid, p_combatente text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.sala_vitais v set estado = 'oculto', atualizado_em = now()
  where v.sala_id = p_sala and v.combatente = p_combatente;
  update sala_interno.resumos_completos c set completo = c.completo, atualizado_em = now()
  from public.sala_resumos r where r.id = c.resumo_id and r.sala_id = p_sala and r.combatente = p_combatente;
  update public.sala_resumos r set publico = r.publico, atualizado_em = now()
  where r.sala_id = p_sala and r.combatente = p_combatente;
  -- O que já estava no Registro: a última linha diria a Vida de agora.
  update public.sala_operacoes_publicas p set publica = p.publica
  where p.sala_id = p_sala and p.publica #>> '{alvo,id}' = p_combatente
    and (p.publica ? 'vida' or (p.publica ? 'valor' and p.publica ->> 'tipo' in ('gastarPe', 'recuperarPe', 'alma')));
  if to_regclass('public.sala_vista_tokens') is not null then
    update public.sala_vista_tokens v set barra = v.barra, atualizado_em = now()
    where v.sala_id = p_sala and v.combatente = p_combatente and v.barra is not null;
  end if;
end $$;

-- Mostrar: o estado vem antes, senão os gatilhos cortariam a volta.
create or replace function sala_interno.mostrar_vitais(p_sala uuid, p_combatente text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_resumo jsonb;
  v_id     uuid;
begin
  update public.sala_vitais v set estado = 'visivel', atualizado_em = now()
  where v.sala_id = p_sala and v.combatente = p_combatente
  returning v.resumo into v_resumo;
  select r.id into v_id from public.sala_resumos r where r.sala_id = p_sala and r.combatente = p_combatente;
  update sala_interno.resumos_completos c set completo = coalesce(v_resumo, '{}'::jsonb), atualizado_em = now() where c.resumo_id = v_id;
  update public.sala_resumos r set atualizado_em = now(),
    publico = sala_interno.resumo_por_visao(coalesce(v_resumo, '{}'::jsonb), r.tipo, r.visao)
  where r.id = v_id;
  if to_regclass('public.sala_vista_tokens') is not null then
    update public.sala_vista_tokens v set atualizado_em = now(),
      barra = sala_interno.faixa_de_vida(sala_interno.inteiro(v_resumo -> 'pv'), sala_interno.inteiro(v_resumo -> 'pvMax'))
    where v.sala_id = p_sala and v.combatente = p_combatente and v.x is not null;
  end if;
  update public.sala_vitais v set resumo = null where v.sala_id = p_sala and v.combatente = p_combatente;
end $$;

-- O dono pede, cancela o pedido e volta a mostrar. O Mestre aceita, nega e volta
-- a mostrar. O dono que é Mestre decide por si, e o personagem sem dono é do Mestre. Devolve o estado de agora.
create or replace function public.ocultar_vitais(p_sala uuid, p_combatente text, p_acao text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir(p_sala);
  v_r      public.sala_resumos;
  v_dono   boolean;
  v_estado text;
begin
  select * into v_r from public.sala_resumos r where r.sala_id = p_sala and r.combatente = p_combatente;
  if v_r.id is null or v_r.tipo <> 'personagem' then raise exception 'Combatente Ausente'; end if;
  v_dono := (v_papel in ('mestre', 'jogador') and v_r.dono is not distinct from auth.uid())
    or (v_papel = 'mestre' and v_r.dono is null);
  if p_acao is null or p_acao not in ('pedir', 'cancelar', 'aceitar', 'negar', 'mostrar') then
    raise exception 'Operação Inválida';
  end if;
  if not (case when p_acao in ('pedir', 'cancelar') then v_dono
      when p_acao in ('aceitar', 'negar') then v_papel = 'mestre'
      else v_dono or v_papel = 'mestre' end) then
    raise exception 'Sem Permissão';
  end if;
  insert into public.sala_vitais (sala_id, combatente) values (p_sala, p_combatente) on conflict (sala_id, combatente) do nothing;
  select v.estado into v_estado from public.sala_vitais v where v.sala_id = p_sala and v.combatente = p_combatente for update;

  if p_acao in ('aceitar', 'negar') and v_estado <> 'pedido' then raise exception 'Pedido Ausente'; end if;
  if p_acao = 'aceitar' or (p_acao = 'pedir' and v_papel = 'mestre' and v_estado <> 'oculto') then
    perform sala_interno.esconder_vitais(p_sala, p_combatente);
  elsif p_acao = 'mostrar' and v_estado = 'oculto' then
    perform sala_interno.mostrar_vitais(p_sala, p_combatente);
  elsif (p_acao = 'pedir' and v_estado in ('visivel', 'negado')) or (p_acao = 'cancelar' and v_estado in ('pedido', 'negado'))
      or p_acao = 'negar' then
    update public.sala_vitais v set atualizado_em = now(),
      estado = case p_acao when 'pedir' then 'pedido' when 'negar' then 'negado' else 'visivel' end
    where v.sala_id = p_sala and v.combatente = p_combatente;
  end if;
  return (select v.estado from public.sala_vitais v where v.sala_id = p_sala and v.combatente = p_combatente);
end $$;

revoke all on function sala_interno.resumo_sem_vitais(jsonb), sala_interno.vitais_ocultos(uuid, text),
  sala_interno.cortar_resumo_completo(), sala_interno.cortar_resumo_publico(), sala_interno.cortar_operacao_publica(),
  sala_interno.cortar_barra_do_token(), sala_interno.soltar_pedido_de_vitais(), sala_interno.guardar_vitais_de_quem_sai(),
  sala_interno.esconder_quem_volta(), sala_interno.esconder_vitais(uuid, text),
  sala_interno.mostrar_vitais(uuid, text) from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('ocultar_vitais')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

do $$
declare v_t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach v_t in array array['sala_vitais'] loop
    if not exists (select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_t) then
      execute format('alter publication supabase_realtime add table public.%I', v_t);
    end if;
  end loop;
end $$;

commit;

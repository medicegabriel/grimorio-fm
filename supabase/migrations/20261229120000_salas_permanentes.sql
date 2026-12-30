-- Salas permanentes, até 5 abertas por conta (decisões do autor em 2026-12-28).
-- Roda DEPOIS de supabase/salas.sql, que já traz o mesmo para instalação nova. Colar INTEIRO no SQL Editor, é uma transação só. Pode
-- rodar de novo: o que o autor mudar em sala_interno.tetos depois da primeira vez fica como ele deixou.
--   Já traz public.uso_das_salas() na versão nova: quem colar esta não precisa da 20261228120000. Se for colar as duas, aquela ANTES,
--   porque colada depois ela volta a mostrar um prazo que não existe mais. Só mostrar: ela não fecha Sala nenhuma.
-- O que muda:
--   nenhuma Sala fecha por ficar parada. A fechada pelo Mestre segue apagada depois de dias_guardada (14 dias), e a já fechada segue
--   fechada. A aberta que passou das 6 horas e a varredura ainda não fechou fica ABERTA, com tudo o que tem.
--   salas_por_mestre sobe para 5 (só se estiver menor). O número por conta sai de sala_interno.limite_de_salas, que o apoio troca.
--   os tetos do Registro, dos desenhos apagados e dos materiais podam o mais antigo em vez de travar a Sala.
-- Prova: supabase/prova-salas-permanentes-pglite.mjs. Guia: docs/nuvem-supabase.md, "A Sala permanente".
--
-- VOLTAR (colar as quatro linhas juntas. Sem o primeiro update, a varredura fecharia toda Sala parada há mais de 6 horas):
--   begin;
--   update public.salas set ultima_atividade = now() where status = 'aberta';
--   update sala_interno.tetos set salas_permanentes = false, salas_por_mestre = 2;
--   commit;
-- E de novo permanente: update sala_interno.tetos set salas_permanentes = true, salas_por_mestre = 5;

begin;
set local lock_timeout = '15s';

do $$
begin
  if to_regprocedure('public.criar_sala(text, text, text, integer)') is null
     or to_regprocedure('public.entrar_na_sala(text, text, text, integer)') is null
     or to_regprocedure('sala_interno.na_cena(uuid, text)') is null
     or to_regclass('sala_interno.registro_uso') is null or to_regclass('sala_interno.midia_no_r2') is null then
    raise exception 'O banco está numa versão anterior: falta o salas.sql ou uma migração de antes. Nada foi mudado.';
  end if;
end $$;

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
  if (select count(*) from public.salas s where s.dono = v_conta) >= v_t.salas_guardadas then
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

revoke all on function sala_interno.registro_recusa(uuid, uuid, boolean, text, bigint), sala_interno.podar_registro(uuid, boolean, uuid, text, uuid)
  from public, anon, authenticated;
revoke all on function public.uso_das_salas() from public, anon, authenticated;
grant execute on function public.uso_das_salas() to authenticated;

commit;

-- Conferência. Esperado: true, 5 e, quase sempre, 0. O terceiro conta as Salas que a varredura antiga fechou nos 5 minutos antes de colar:
-- acima de 0 não é erro desta migração, que não fecha nenhuma.
select t.salas_permanentes, t.salas_por_mestre,
  (select count(*) from public.salas s where s.fechada_por = 'parada' and s.fechada_em > now() - interval '5 minutes') as fechadas_agora
from sala_interno.tetos t;

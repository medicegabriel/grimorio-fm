-- Salas abertas por faixa de apoio (decisões do autor em 2026-12-29 e 30): 5 de graça, 10 na de R$ 5, 20 na de R$ 10 e 50
-- na de R$ 20. Roda DEPOIS das três migrações 20261224* do apoio e da 20261229120000_salas_permanentes. Colar INTEIRO no SQL
-- Editor, é uma transação só. Pode rodar de novo. O supabase/salas.sql já traz o mesmo para instalação nova.
--   Recolar a 20261229120000 depois desta volta o limite de todos para 5: cole esta de novo.
-- Desfazer:  update sala_interno.apoio_faixas set salas = 0;   (com 0 vale o número de todos, sala_interno.tetos)
begin;
set local lock_timeout = '15s';

do $$
begin
  if to_regprocedure('sala_interno.apoio_vigente(uuid, date)') is null
     or to_regprocedure('sala_interno.limite_de_salas(uuid)') is null then
    raise exception 'O banco está numa versão anterior: faltam as migrações do apoio (20261224*) ou a das Salas permanentes. Nada foi mudado.';
  end if;
end $$;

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

-- A mesma de salas.sql. Muda só a conferência das Salas guardadas.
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

commit;

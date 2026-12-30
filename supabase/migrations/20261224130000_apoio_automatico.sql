-- Vínculo automático dos apoiadores com a APOIA.se (2026-12-24). Roda DEPOIS de 20261224120000_apoio_armazenamento.sql e pode
-- rodar de novo: tudo é idempotente. Quem chama as três RPCs daqui é só o servidor do site (api/apoiadores), com a chave secreta.
-- Prova: supabase/prova-apoio-automatico-pglite.mjs. Guia: docs/nuvem-supabase.md, "Vínculo automático com a APOIA.se".
--
-- Regra: um mês pago vale do dia 1 ao último dia dele, no horário de Brasília (dezembro de 2026 vale até 31/01/2027). Vale a maior faixa entre a liberação à mão e os
-- pagamentos que ainda valem. A rotina automática nunca mexe na liberação à mão.
--
-- ⚠ Colou a 20261224120000 de novo? Cole esta logo depois, senão o bloqueio e o vínculo automático param sem aviso.
-- Parar as consultas na hora:  update sala_interno.tetos set apoio_consultas_mes = 0, apoio_consultas_botao = 0;
-- O valor de volta:            update sala_interno.tetos set apoio_consultas_mes = 4800, apoio_consultas_botao = 1000;

begin;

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

revoke all on function sala_interno.apoio_mes(), sala_interno.apoio_vigente(uuid, date), sala_interno.faixa_da_conta(uuid),
  sala_interno.dar_apoio(text, integer, date), sala_interno.tirar_apoio(text, boolean), sala_interno.emails_do_apoio(uuid)
  from public, anon, authenticated;
revoke all on function public.apoio_reservar_consulta(uuid, boolean), public.apoio_registrar(uuid, text, date, integer),
  public.apoio_para_renovar(integer) from public, anon, authenticated;
grant execute on function public.apoio_reservar_consulta(uuid, boolean), public.apoio_registrar(uuid, text, date, integer),
  public.apoio_para_renovar(integer) to service_role;
revoke all on function public.meu_armazenamento() from public, anon;
grant execute on function public.meu_armazenamento() to authenticated;

commit;

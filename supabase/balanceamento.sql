-- Execute no SQL Editor como proprietário do projeto. Pode ser reaplicado.
-- Balanceamento 2 (2026-12-16): o relatório agrupado do painel 1 saiu. A função dele é apagada aqui, para quem
-- reaplicar este arquivo num projeto antigo.
begin;

create schema if not exists balanceamento_interno;
revoke all on schema balanceamento_interno from public, anon, authenticated;

create table if not exists balanceamento_interno.fichas (
  chave text primary key check (length(chave) = 64),
  salvo_em timestamptz not null,
  recebido_em timestamptz not null default now(),
  resumo jsonb check (resumo is null or jsonb_typeof(resumo) = 'object')
);
create index if not exists balanceamento_fichas_recebido_em
  on balanceamento_interno.fichas (recebido_em);
alter table balanceamento_interno.fichas enable row level security;
revoke all on balanceamento_interno.fichas from public, anon, authenticated;
grant usage on schema balanceamento_interno to service_role;
grant select, insert, update on balanceamento_interno.fichas to service_role;

-- O teto de linhas da amostra (2026-12-23). Cheia, a ficha NOVA é ignorada calada e a que já está segue atualizando. Muda sem deploy:
--   update balanceamento_interno.tetos set linhas = 40000;
create table if not exists balanceamento_interno.tetos (
  id boolean primary key default true check (id),
  linhas integer not null default 20000 check (linhas >= 0)
);
insert into balanceamento_interno.tetos (id) values (true) on conflict (id) do nothing;
alter table balanceamento_interno.tetos enable row level security;
revoke all on balanceamento_interno.tetos from public, anon, authenticated;
grant select on balanceamento_interno.tetos to service_role;

-- A chave chega em hash. Um salvamento atrasado jamais troca um mais recente.
-- Um resumo nulo retira a ficha da amostra e conserva a ordem dos salvamentos.
create or replace function public.balanceamento_gravar(
  p_chave text, p_salvo_em timestamptz, p_resumo jsonb
) returns void
language sql security invoker set search_path = ''
as $$
  insert into balanceamento_interno.fichas as f (chave, salvo_em, resumo)
  select p_chave, p_salvo_em, p_resumo
  where exists (select 1 from balanceamento_interno.fichas e where e.chave = p_chave)
     or (select count(*) from balanceamento_interno.fichas) < (select t.linhas from balanceamento_interno.tetos t where t.id)
  on conflict (chave) do update
    set salvo_em = excluded.salvo_em, recebido_em = now(), resumo = excluded.resumo
  where excluded.salvo_em > f.salvo_em;
$$;

drop function if exists public.balanceamento_relatorio(integer, integer, text, text, boolean);

-- A amostra do painel 2 (2026-12-16): uma página de resumos crus, sem a chave. As contas são feitas no painel.
-- p_ate congela o recorte na primeira página, e a ordem é pela chave, que nunca muda. Uma linha que sai do recorte no
-- meio da leitura (regravada depois do p_ate, ou apagada pelo prazo de 90 dias) puxa as seguintes uma posição para trás,
-- e uma linha some na virada de página. A perda é de poucas linhas num recorte de centenas, e o painel mostra o total.
create or replace function public.balanceamento_amostra(
  p_dias integer, p_ate timestamptz, p_pagina integer, p_limite integer
) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with recorte as (
    select chave, recebido_em, resumo
    from balanceamento_interno.fichas
    where p_dias in (7, 30, 90)
      and p_pagina between 0 and 1000
      and p_limite between 1 and 120
      and recebido_em >= p_ate - make_interval(days => p_dias)
      and recebido_em <= p_ate
      and resumo is not null
  ), pagina as (
    select recebido_em, resumo
    from recorte
    order by chave
    offset p_pagina * p_limite
    limit p_limite
  )
  select jsonb_build_object(
    'total', (select count(*) from recorte),
    'linhas', coalesce((select jsonb_agg(jsonb_build_object('recebidoEm', recebido_em, 'resumo', resumo)) from pagina), '[]'::jsonb)
  );
$$;

revoke all on function public.balanceamento_gravar(text, timestamptz, jsonb)
  from public, anon, authenticated;
grant execute on function public.balanceamento_gravar(text, timestamptz, jsonb) to service_role;
revoke all on function public.balanceamento_amostra(integer, timestamptz, integer, integer)
  from public, anon, authenticated;
grant execute on function public.balanceamento_amostra(integer, timestamptz, integer, integer) to service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule(
  'balanceamento-apagar-expiradas', '13 * * * *',
  'delete from balanceamento_interno.fichas where recebido_em <= now() - interval ''90 days'''
);

commit;
notify pgrst, 'reload schema';

-- A cota da nuvem pessoal por conta (2026-12-23). Roda DEPOIS do supabase/esquema.sql e da
-- 20261208190132_guarda_chaves_vtt.sql. Pode rodar de novo: tudo é idempotente, e os tetos já
-- mudados à mão ficam.
--
-- O QUE MUDA: uma conta logada gravava linhas sem fim em public.fichas e public.chaves, direto pela
-- API. Agora cada conta tem um teto de linhas e de bytes em cada uma. O maior uso real em 2026-12-23
-- era de 834 fichas (3,0 MB) e 170 chaves (4,3 MB). Os tetos se mudam sem deploy:
--   update nuvem_interna.tetos set fichas_bytes = 125829120;
--
-- SÓ O CRESCIMENTO RECUSA. Apagar, encolher e regravar igual passam mesmo com a conta acima do teto.
-- A recusa é "Nuvem Cheia", com o código 22GNC (GN de Grimório, C de cota). A classe 22 é a de "recusa
-- do dado": um site antigo a trata como linha recusada e segue com o resto, sem repetir a fila a cada
-- 30 segundos. O site novo (src/nuvem/nuvem-sync.js) reconhece o código, não marca a linha como
-- enviada e mostra o aviso. O aparelho nunca perde nada: a cópia de trabalho é a dele.
--
-- Os bytes são os do valor guardado, já comprimido pelo Postgres (pg_column_size).

begin;

create schema if not exists nuvem_interna;
revoke all on schema nuvem_interna from public, anon, authenticated;

create table if not exists nuvem_interna.tetos (
  id               boolean primary key default true,
  fichas_linhas    integer not null default 6000,
  fichas_bytes     bigint  not null default 62914560,
  chaves_linhas    integer not null default 2000,
  chaves_bytes     bigint  not null default 62914560,
  lapides_linhas   integer not null default 10000,
  constraint tetos_uma_linha check (id),
  constraint tetos_faixas check (least(fichas_linhas, fichas_bytes, chaves_linhas, chaves_bytes, lapides_linhas) >= 0)
);
insert into nuvem_interna.tetos (id) values (true) on conflict (id) do nothing;
alter table nuvem_interna.tetos enable row level security;
revoke all on table nuvem_interna.tetos from public, anon, authenticated;

-- Um gatilho por comando, não por linha: o lote de 50 fichas soma uma vez só. O "on conflict do update"
-- do site dispara os dois, cada um com as suas linhas. SECURITY DEFINER porque a RLS esconde da própria
-- conta as chaves do VTT, que também contam. A trava é por conta: dois envios ao mesmo tempo não passam
-- juntos pelo teto. O tamanho novo é lido da tabela, e não de `novas`: lá o valor ainda está sem a
-- compressão, e regravar igual pareceria crescer.
create or replace function nuvem_interna.conferir_cota()
returns trigger language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t      nuvem_interna.tetos;
  v_conta  uuid;
  v_antes  bigint;
  v_depois bigint;
  v_linhas bigint;
  v_bytes  bigint;
begin
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'is_anonymous', 'false') = 'true' then
    raise exception 'Sem Permissão' using errcode = '42501';
  end if;
  select * into v_t from nuvem_interna.tetos t where t.id;
  if v_t.id is null then raise exception 'Nuvem Cheia' using errcode = '22GNC'; end if;
  for v_conta in select distinct n.user_id from novas n loop
    perform pg_advisory_xact_lock(hashtextextended('cota/' || v_conta::text, 20261223));
    if tg_table_name = 'fichas' then
      if tg_op = 'UPDATE' then
        execute 'select coalesce(sum(pg_column_size(v.dados)), 0) from velhas v where v.user_id = $1' into v_antes using v_conta;
        select coalesce(sum(pg_column_size(f.dados)), 0) into v_depois from public.fichas f
        where (f.user_id, f.chave, f.id) in (select n.user_id, n.chave, n.id from novas n where n.user_id = v_conta);
        continue when v_depois <= v_antes;
      end if;
      select count(*), coalesce(sum(coalesce(pg_column_size(f.dados), 0) + octet_length(f.id)), 0) into v_linhas, v_bytes
      from public.fichas f where f.user_id = v_conta;
      if v_bytes > v_t.fichas_bytes or (tg_op = 'INSERT' and v_linhas > v_t.fichas_linhas) then
        raise exception 'Nuvem Cheia' using errcode = '22GNC';
      end if;
    elsif tg_table_name = 'chaves' then
      if tg_op = 'UPDATE' then
        execute 'select coalesce(sum(pg_column_size(v.valor)), 0) from velhas v where v.user_id = $1' into v_antes using v_conta;
        select coalesce(sum(pg_column_size(c.valor)), 0) into v_depois from public.chaves c
        where (c.user_id, c.chave) in (select n.user_id, n.chave from novas n where n.user_id = v_conta);
        continue when v_depois <= v_antes;
      end if;
      select count(*), coalesce(sum(pg_column_size(c.valor) + octet_length(c.chave)), 0) into v_linhas, v_bytes
      from public.chaves c where c.user_id = v_conta;
      if v_bytes > v_t.chaves_bytes or (tg_op = 'INSERT' and v_linhas > v_t.chaves_linhas) then
        raise exception 'Nuvem Cheia' using errcode = '22GNC';
      end if;
    else -- chaves_apagadas, as lápides das chaves do VTT
      if (select count(*) from public.chaves_apagadas a where a.user_id = v_conta) > v_t.lapides_linhas then
        raise exception 'Nuvem Cheia' using errcode = '22GNC';
      end if;
    end if;
  end loop;
  return null;
end;
$$;
revoke all on function nuvem_interna.conferir_cota() from public, anon, authenticated;

drop trigger if exists fichas_cota_nova on public.fichas;
create trigger fichas_cota_nova after insert on public.fichas
  referencing new table as novas for each statement execute function nuvem_interna.conferir_cota();
drop trigger if exists fichas_cota_mudada on public.fichas;
create trigger fichas_cota_mudada after update on public.fichas
  referencing old table as velhas new table as novas for each statement execute function nuvem_interna.conferir_cota();
drop trigger if exists chaves_cota_nova on public.chaves;
create trigger chaves_cota_nova after insert on public.chaves
  referencing new table as novas for each statement execute function nuvem_interna.conferir_cota();
drop trigger if exists chaves_cota_mudada on public.chaves;
create trigger chaves_cota_mudada after update on public.chaves
  referencing old table as velhas new table as novas for each statement execute function nuvem_interna.conferir_cota();
drop trigger if exists chaves_apagadas_cota on public.chaves_apagadas;
create trigger chaves_apagadas_cota after insert on public.chaves_apagadas
  referencing new table as novas for each statement execute function nuvem_interna.conferir_cota();

-- TRUNCATE não passa pela RLS. A Data API não o oferece, e o site nunca precisa dele.
revoke truncate, references, trigger on table public.fichas, public.chaves, public.chaves_apagadas from public, anon, authenticated;

commit;

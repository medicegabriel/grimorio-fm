-- Armazenamento dos apoiadores (2026-12-24). Roda DEPOIS do supabase/salas.sql que já está no projeto, e pode rodar de
-- novo: tudo é idempotente, e as faixas mudadas à mão ficam. Leva só o que mudou, para não precisar recolar o salas.sql.
-- Prova: supabase/prova-apoiadores-pglite.mjs. Guia: docs/nuvem-supabase.md, "Armazenamento dos apoiadores".
-- Mudar o tamanho de uma faixa:
--   update sala_interno.apoio_faixas set conta_bytes = 3221225472 where faixa = 20;
-- Mudar o corte do gratuito:
--   update sala_interno.tetos set midia_gratuito_bytes = 35000000000;

begin;

-- ----------------------------------------------------------------------------
-- APOIADORES (2026-12-24). Quem apoia o site na APOIA.se guarda mais imagens de Sala. A liberação é à mão, pelo SQL Editor:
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

-- A faixa que vale hoje, ou uma linha toda nula.
create or replace function sala_interno.faixa_da_conta(p_conta uuid)
returns sala_interno.apoio_faixas language sql stable security definer set search_path = '' as $$
  select f.* from sala_interno.apoiadores a join sala_interno.apoio_faixas f on f.faixa = a.faixa
  where a.conta = p_conta and a.valido_ate >= (now() at time zone 'America/Sao_Paulo')::date
$$;

-- A Sala guarda o limite do apoio até o último dia dele. Descer de faixa vale nas Salas novas; vencido, nada é guardado.
create or replace function sala_interno.guardar_apoio(p_sala uuid, p_dono uuid)
returns void language sql security definer set search_path = '' as $$
  insert into sala_interno.sala_apoio as s (sala_id, conta_bytes, sala_bytes, sala_arquivos, ate)
  select p_sala, f.conta_bytes, f.sala_bytes, f.sala_arquivos, v.valido_ate
  from sala_interno.apoiadores v join sala_interno.apoio_faixas f on f.faixa = v.faixa
  where v.conta = p_dono and v.valido_ate >= (now() at time zone 'America/Sao_Paulo')::date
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
  return format('Apoio de R$ %s até %s', p_faixa, p_ate);
end $$;

create or replace function sala_interno.tirar_apoio(p_conta text, p_das_salas_abertas boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare v_conta uuid := sala_interno.conta_do_apoio(p_conta);
begin
  delete from sala_interno.apoiadores a where a.conta = v_conta;
  if p_das_salas_abertas then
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
begin
  select * into v_f from sala_interno.faixa_da_conta(v_conta);
  select * into v_t from sala_interno.tetos t where t.id;
  return jsonb_build_object(
    'faixa', v_f.faixa,
    'validoAte', case when v_f.faixa is not null then
      (select a.valido_ate from sala_interno.apoiadores a where a.conta = v_conta) end,
    'usadoBytes', (select coalesce(sum(r.bytes), 0) from sala_interno.midia_no_r2 r where r.dono = v_conta),
    'contaBytes', greatest(v_t.midia_conta_bytes, v_f.conta_bytes));
end $$;
revoke all on function public.meu_armazenamento() from public, anon;
grant execute on function public.meu_armazenamento() to authenticated;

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
  v_f      sala_interno.apoio_faixas;
  v_g      sala_interno.sala_apoio;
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
  -- Regravar no mesmo caminho um arquivo que não passa do já autorizado não ocupa nada: não pergunta por Sala, conta nem
  -- pelo corte do gratuito. Compara só com midia_no_r2, nunca com o registro. Sem isto, a Sala acima de um teto não
  -- atualiza mais o bloco mascarado, e o jogador fica com o que já devia ter perdido.
  if v_tem = 0 or p_bytes > v_tem then
    select * into v_f from sala_interno.faixa_da_conta(v_dono);
    select * into v_g from sala_interno.sala_apoio g where g.sala_id = p_sala and g.ate >= (now() at time zone 'America/Sao_Paulo')::date;
    if v_f.faixa is null and v_g.sala_id is null and v_u.bytes - v_tem + v_fica > v_t.midia_gratuito_bytes then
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
  v_hoje := greatest(v_u.dia, (clock_timestamp() at time zone 'utc')::date);
  if (case when v_u.dia = v_hoje then v_u.envios else 0 end) + 1 > v_t.midia_envios_global_dia
     or coalesce((select e.envios from sala_interno.midia_envios e where e.dia = v_hoje and e.conta = p_conta), 0) + 1
       > v_t.midia_envios_conta_dia then
    return 'Limite de Envios do Dia';
  end if;
  return null;
end $$;
revoke all on function sala_interno.midia_recusa(uuid, uuid, text, bigint) from public, anon, authenticated;

commit;

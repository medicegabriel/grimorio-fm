-- Vida, PE e Alma dos personagens escondidos dos outros participantes da Sala (2026-12-23).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma mudança para instalação nova. Pode rodar de novo.
-- O site novo funciona antes e depois: sem isto, o controle não aparece.
-- O porquê de cada gatilho está no bloco "VIDA, PE E ALMA ESCONDIDOS" do salas.sql.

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

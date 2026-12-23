-- As Notas do Narrador da criatura 2.5.2 ficam só com os Mestres da Sala (2026-12-23).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma mudança para instalação nova. Pode rodar de novo.
-- Aplicar depois de publicar o site: o app antigo não junta as notas de volta.

begin;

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

commit;

-- A Régua e a Área ao vivo na Sala (2026-12-25).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma mudança para instalação nova. Pode rodar de novo.
-- O site novo funciona antes e depois: sem isto, cada um segue vendo só a própria régua.

begin;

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

revoke all on function sala_interno.pode_medir(text, boolean) from public, anon, authenticated;
grant execute on function sala_interno.pode_medir(text, boolean) to authenticated;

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

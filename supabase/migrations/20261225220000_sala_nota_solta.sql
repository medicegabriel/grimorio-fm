-- A nota solta de um jogador chega a todos do público dela, mesmo sem visão no piso de quem a escreveu (2026-12-25).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma mudança para instalação nova. Pode rodar de novo.
-- O site novo funciona antes e depois: sem isto, a nota solta só chega a quem tem área no piso do autor.
--
-- Solta é a nota sem x e sem y. Quem grava e quem lê precisa estar na cena, em qualquer piso. Desenho e nota presa continuam
-- pedindo área no piso, para gravar e para ler, e Prender no Mapa volta a pedir. O público, a Sala e o papel são conferidos como
-- antes. O piso gravado da solta é sempre o primeiro da cena, para a linha não contar a ninguém o piso em que o autor está.
--
-- A função é remendada na versão que estiver no banco, e não reescrita, para não desfazer outra mudança de gravar_desenho. Se as
-- linhas não forem as esperadas, a migração para sem mudar nada.

begin;

-- Tem área em algum piso da cena agora, qualquer que seja. É o que a nota solta pede, para gravar e para ler.
create or replace function sala_interno.na_cena(p_sala uuid, p_cena text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.sala_vista_area a
    where a.sala_id = p_sala and a.conta = (select auth.uid()) and a.cena_id = p_cena
      and a.area is not null and a.epoca = sala_interno.minha_epoca(p_sala))
$$;

revoke all on function sala_interno.na_cena(uuid, text) from public, anon, authenticated;
grant execute on function sala_interno.na_cena(uuid, text) to authenticated;

do $migra$
declare
  v_def    text := pg_get_functiondef('public.gravar_desenho(uuid, text, text, text, text, jsonb, jsonb)'::regprocedure);
  v_antes  text[] := array[
    'v_camada text := coalesce(p_dados ->> ''camada'', ''publica'');',
    'not sala_interno.tem_area(p_sala, p_cena_id, p_piso)) then',
    'select * into v_d from public.sala_desenhos d where'];
  v_novo   text[] := array[
    'v_camada text := coalesce(p_dados ->> ''camada'', ''publica'');
  v_solta  boolean := coalesce(p_dados ->> ''tipo'' = ''nota'' and p_dados ->> ''x'' is null and p_dados ->> ''y'' is null, false);',
    'not (case when v_solta then sala_interno.na_cena(p_sala, p_cena_id)
      else sala_interno.tem_area(p_sala, p_cena_id, p_piso) end)) then',
    'if v_solta then
    p_piso := (select c.dados -> ''pisos'' -> 0 ->> ''id'' from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = p_cena_id);
  end if;
  select * into v_d from public.sala_desenhos d where'];
begin
  if position('v_solta' in v_def) > 0 then return; end if;
  for i in 1..3 loop
    if (length(v_def) - length(replace(v_def, v_antes[i], ''))) / length(v_antes[i]) <> 1 then
      raise exception 'gravar_desenho diferente da esperada';
    end if;
    v_def := replace(v_def, v_antes[i], v_novo[i]);
  end loop;
  execute v_def;
end $migra$;

drop policy if exists "publico com area le o desenho" on public.sala_desenhos;
create policy "publico com area le o desenho" on public.sala_desenhos for select to authenticated
  using (sala_interno.mestre(sala_id)
    -- A camada do Mestre fecha para quem desenhou nela e foi rebaixado (T-68).
    or (camada = 'publica' and ((autor = (select auth.uid()) and sala_interno.membro(sala_id))
      or (sala_interno.no_publico(sala_id, publico)
        -- A nota solta não tem lugar, e chega a todo o público dela que está na cena, em qualquer piso (autor, 2026-12-25).
        and case when dados ->> 'tipo' = 'nota' and dados ->> 'x' is null and dados ->> 'y' is null
          then sala_interno.na_cena(sala_id, cena_id) else sala_interno.tem_area(sala_id, cena_id, piso) end))));

-- As soltas já gravadas: o piso do autor sai da linha.
update public.sala_desenhos d set piso = c.dados -> 'pisos' -> 0 ->> 'id', versao = d.versao + 1, atualizado_em = now()
from public.sala_cenas c
where c.sala_id = d.sala_id and c.cena_id = d.cena_id and not d.apagado
  and d.dados ->> 'tipo' = 'nota' and d.dados ->> 'x' is null and d.dados ->> 'y' is null
  and d.piso is distinct from c.dados -> 'pisos' -> 0 ->> 'id' and c.dados -> 'pisos' -> 0 ->> 'id' is not null;

commit;

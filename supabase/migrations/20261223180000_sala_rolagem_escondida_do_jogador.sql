-- O jogador também pode esconder a rolagem dele na Sala: só ele e os Mestres leem (2026-12-23).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma mudança para instalação nova. Pode rodar de novo.
--
-- A função é remendada na versão que estiver no banco, e não reescrita, para não desfazer outra
-- mudança de gravar_operacao. Se a linha não for a esperada, a migração para sem mudar nada.

begin;

do $migra$
declare
  v_def   text := pg_get_functiondef('public.gravar_operacao(uuid, text, jsonb, boolean)'::regprocedure);
  v_antes text := 'p_especie = ''rolagem'' and v_papel = ''mestre''';
  v_novo  text := 'p_especie = ''rolagem'' and v_papel in (''mestre'', ''jogador'')';
begin
  if position(v_novo in v_def) > 0 then return; end if;
  if position(v_antes in v_def) = 0 then raise exception 'gravar_operacao diferente da esperada'; end if;
  execute replace(v_def, v_antes, v_novo);
end $migra$;

-- A escondida só volta a quem a fez como jogador (e aos Mestres). O resto da política é o de antes.
drop policy if exists "quem ve todos le a operacao" on public.sala_operacoes;
create policy "quem ve todos le a operacao" on public.sala_operacoes for select to authenticated
  using (sala_interno.mestre(sala_id)
    or (sala_interno.membro(sala_id)
      and ((autor = (select auth.uid()) and papel <> 'mestre' and especie in ('pedido', 'rolagem', 'chat'))
        or (not escondida
          and ((especie = 'pedido' and sala_interno.dono_de(sala_id, dados ->> 'alvo') is not distinct from (select auth.uid()))
            or (especie = 'pedido' and sala_interno.delegado_de(sala_id, dados ->> 'alvo', 'moverEAgir'))
            or sala_interno.pode_ler_todos(sala_id, envolvidos))))));

commit;

-- O jogador passa a saber quando a vista para com o Mestre na Sala (2026-12-25).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma mudança para instalação nova. Pode rodar de novo.
-- O site novo funciona antes e depois: sem isto, o aviso Visão Parada não aparece.

begin;

-- A VISTA ANDA? (autor, 2026-12-25). O jogador não lê sala_projetor, e sem isto ficaria no escuro sem saber que o cálculo parou com
-- o Mestre na Sala. A resposta é só verdadeiro, falso ou nulo, sem conta, aparelho nem hora. Nulo é "não se sabe": quem não é
-- membro, Sala fechada ou do modelo 1, mapa desligado e Sala em que nenhum projetor começou. O mandato dura 10 s e é renovado de 4
-- em 4, também com nada mudando, e os 20 s a mais cobrem a troca de Mestre e a chamada que demora.
create or replace function public.vista_em_dia(p_sala uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p.vence_em > now() - interval '20 seconds'
  from public.sala_projetor p join public.salas s on s.id = p.sala_id
  where p.sala_id = p_sala and s.status = 'aberta' and s.modelo = 2 and sala_interno.membro(p_sala)
    and coalesce((select t.vtt_mapa from sala_interno.tetos t where t.id), false)
$$;

revoke all on function public.vista_em_dia(uuid) from public, anon, authenticated;
grant execute on function public.vista_em_dia(uuid) to authenticated;

commit;

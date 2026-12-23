-- Ficha por link mostra a Vida e a Energia atuais (2026-12-23). Guia: docs/fichas-por-link.md.
-- Roda DEPOIS de 20261202191424_fichas_por_link.sql. Pode rodar de novo. Rodar a migração
-- antiga depois desta volta a leitura sem a sessão: cole esta outra vez.
--
-- O dono já sobe a sessão da ficha para public.chaves (fm_ficha_sessao_afty_v1:<id>). Daqui
-- sai SÓ o que a lista abaixo nomeia: Vida, Energia e o TOTAL dos temporários de cada uma.
-- O nome das fontes não sai, porque a reserva de um pacote traz o nome do aliado que o mandou.
-- O resto da sessão (registro, histórico, favoritos, condições, buffs) também não sai.

create or replace function link_interno.sessao_do_link(p_conta uuid, p_id text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare v jsonb;
begin
  select c.valor::jsonb into v from public.chaves c
  where c.user_id = p_conta and c.chave = 'fm_ficha_sessao_afty_v1:' || p_id;
  if v is null or jsonb_typeof(v) <> 'object' then
    return null;
  end if;
  return (
    select jsonb_object_agg(s.chave, s.valor)
    from (
      select e.key as chave, e.value as valor
      from jsonb_each(v) e
      where e.key in ('hpAtual', 'peAtual') and jsonb_typeof(e.value) = 'number'
      union all
      -- Só números entram na soma, inteiros e a partir de zero, como a Ficha lê cada fonte.
      select p.chave, jsonb_build_object('Temporários', p.total)
      from (
        select c.chave, sum(greatest(trunc((f.value)::numeric), 0)) as total
        from unnest(array['pvTempFontes', 'peTempFontes']) as c(chave)
        cross join lateral jsonb_each(
          case when jsonb_typeof(v -> c.chave) = 'object' then v -> c.chave else '{}'::jsonb end) f
        where jsonb_typeof(f.value) = 'number'
        group by c.chave
      ) p
      where p.total > 0
    ) s
  );
exception when others then
  -- Texto que não é JSON: o link abre cheio, como antes, em vez de falhar.
  return null;
end $$;

revoke all on function link_interno.sessao_do_link(uuid, text) from public, anon, authenticated;

create or replace function public.ler_ficha_por_link(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43}$' then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'versao', 1,
      'atualizadoEm', link_interno.hora(f.atualizado_em),
      'ficha', link_interno.projetar(f.chave, f.dados))
      -- Sem sessão na nuvem, a resposta fica igual à de antes (sem a chave `sessao`).
      || case when s.sessao is null then '{}'::jsonb else jsonb_build_object('sessao', s.sessao) end
    from link_interno.links l
    join public.fichas f on f.user_id = l.user_id and f.chave = l.chave and f.id = l.ficha_id
    cross join lateral (select link_interno.sessao_do_link(l.user_id, l.ficha_id) as sessao) s
    where l.token = p_token
      and l.revogado_em is null
      and not f.apagado
      and link_interno.elegivel(f.chave, f.dados)
  );
end $$;

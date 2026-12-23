-- Ficha por link mostra a Vida e a Energia atuais (2026-12-23). Guia: docs/fichas-por-link.md.
-- Roda DEPOIS de 20261202191424_fichas_por_link.sql. Pode rodar de novo. Rodar a migração
-- antiga depois desta volta a leitura sem a sessão: cole esta outra vez.
--
-- O dono já sobe a sessão da ficha para public.chaves (fm_ficha_sessao_afty_v1:<id>). Daqui
-- sai SÓ o que a lista abaixo nomeia: Vida, Energia e os temporários das duas. O resto da
-- sessão (registro, histórico, favoritos, condições, buffs) não sai.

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
    select jsonb_object_agg(e.key, e.value)
    from jsonb_each(v) e
    where (e.key in ('hpAtual', 'peAtual') and jsonb_typeof(e.value) = 'number')
       or (e.key in ('pvTempFontes', 'peTempFontes') and jsonb_typeof(e.value) = 'object')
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

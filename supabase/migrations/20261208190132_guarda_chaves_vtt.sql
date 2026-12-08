-- Guarda da nuvem pessoal para as chaves do VTT (contrato C-22, tarefa T-63), 2026-12-08.
-- Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.4, 4.2, 4.4 (C-22), 4.5 e 4.6.
--
-- Colar INTEIRO no SQL Editor do projeto e rodar (Run), DEPOIS do supabase/esquema.sql (usa
-- public.chaves) e ANTES de qualquer build que grave `afty_vtt_v1:` ou `afty_cena_v1:` (T-64).
-- Pode rodar de novo: tudo é idempotente (if not exists, create or replace, drop ... if exists
-- antes de criar). Rodar o esquema.sql de novo depois disto NÃO desfaz a guarda: ele só recria as
-- quatro políticas permissivas dele, e as desta migração são restritivas, com outro nome.
-- Prova local, sem o Supabase: node supabase/prova-chaves-pglite.mjs <dist do pglite>.
-- Roteiro de conferência depois de aplicar: o bloco comentado no FIM deste arquivo (T-64).
--
-- ============================================================================
-- POR QUE EXISTE
-- ============================================================================
-- O cliente da nuvem pessoal (src/nuvem/nuvem-sync.js) sobe e apaga a chave INTEIRA pelo caminho
-- genérico: `upsert` em public.chaves e `delete ... in (lista)`. Um build anterior ao conserto do
-- cliente (T-65), ou uma aba antiga aberta ao lado da nova, apaga na nuvem a família de chaves que
-- ele não conhece, e o build do piso de reversão (T-62) conhece os prefixos do VTT e os
-- sincronizaria pelo caminho genérico, chave inteira contra chave inteira (seção 1.4). Para as
-- chaves do VTT, isso perde mapa e cena. A guarda fica no SERVIDOR porque vale para todo build,
-- inclusive os que já estão no ar.
--
-- ============================================================================
-- O QUE MUDA
-- ============================================================================
-- Só as linhas de public.chaves cujo nome casa com ^afty_(vtt|cena)_v1: mudam de regime. Toda
-- outra chave segue exatamente como o esquema.sql deixou.
--
-- 1. LEITURA GENÉRICA. Política RESTRITIVA de select: esses prefixos somem do `select` de qualquer
--    papel sujeito à RLS. Build anterior não os baixa, não os grava no aparelho e não os guarda
--    no retrato. Como `update` e `delete` com `where` também passam pelas políticas de select,
--    nenhum comando genérico alcança a linha.
-- 2. APAGAMENTO GENÉRICO. Política RESTRITIVA de delete com a mesma regra. O `delete` de um build
--    anterior apaga ZERO linhas, sem erro, e a fila dele segue.
-- 3. GRAVAÇÃO GENÉRICA. Gatilho BEFORE INSERT OR UPDATE (public.guarda_chaves_vtt) devolve null
--    para a linha desses prefixos que não vem de gravar_chave_vtt: o Postgres pula a linha, sem
--    erro, e o resto do lote grava. O gatilho roda antes da conferência de conflito do
--    `on conflict do update` do PostgREST, então a linha que já existe nem é lida. Recusar pela
--    política daria 42501, que o cliente não trata como recusa de dado (ehRecusaDeDado só pega 22,
--    23 e 413): a fila de envio pararia e tentaria de novo a cada 30 s, para sempre.
-- 4. O CAMINHO DO VTT. Três RPCs security definer, com search_path vazio e a conta de auth.uid():
--      gravar_chave_vtt(p_chave, p_valor, p_versao_base)
--        => { estado: "gravada" | "conflito" | "apagada", versao, valor }
--      apagar_chave_vtt(p_chave, p_versao_base)
--        => { estado: "apagada" | "conflito", versao, valor }
--      ler_chaves_vtt(p_desde)
--        => { linhas: [{ chave, valor, versao, atualizado_em }], lapides: [{ chave, versao, apagada_em }],
--             cursor, mais }
--    Conflito e Apagada são RESPOSTAS, nunca erros, para não travar a fila do cliente. Erro só
--    para chamada inválida (sem sessão, nome fora dos prefixos, versão ou valor ausente).
--
-- ============================================================================
-- A LINHA DE VERSÃO DE UMA CHAVE
-- ============================================================================
-- `chaves.versao` começa em 1 na primeira gravação pela RPC e sobe 1 a cada gravação. Linha do VTT
-- gravada antes desta migração (nenhuma, pela ordem da etapa V0) fica com versão 0.
-- `chaves_apagadas` é a LÁPIDE: o nome da chave e a última versão viva, sem o conteúdo. Só o dono
-- lê, e fica guardada sem prazo. Uma chave nunca tem linha e lápide ao mesmo tempo.
--
--   Situação no banco      | gravar com base B                     | apagar com base B
--   -----------------------+---------------------------------------+------------------------------
--   linha viva, versão V   | B = V grava V+1. Senão conflito,      | B = V apaga e grava a lápide
--                          | com V e o valor atual                 | com V. Senão conflito, com V
--                          |                                       | e o valor atual
--   lápide com versão L    | B <= L dá apagada, com L (C-22: lápide| apagada, com L (repetir não
--                          | com versão igual ou maior que a base).| muda nada)
--                          | B = L+1 recria, de propósito. B maior |
--                          | dá conflito, com L e valor null       |
--   nada                   | B = 0 grava 1. Senão conflito, com 0  | apagada, com 0, sem lápide
--                          | e valor null                          |
--
-- O aparelho que tinha a última versão V, editou fora do ar e volta depois de outro apagar recebe
-- apagada (V <= V): nada apagado volta sozinho. Recriar uma chave apagada pede a base L+1, que só
-- quem leu a lápide sabe, e nenhum caminho do cliente de hoje faz isso: chave e cena nascem com id
-- novo. Gravar sempre grava a versão base + 1.
--
-- ============================================================================
-- MODELO DE AMEAÇA
-- ============================================================================
-- VISITANTE SEM CONTA (anon): nada. Nenhum grant em chaves_apagadas, nenhum execute nas RPCs.
-- QUALQUER CONTA LOGADA (authenticated, inclusive a anônima da Sala, como em public.chaves): as
--   próprias linhas e lápides, pelas RPCs. Conta alheia não lê, não grava e não apaga: as RPCs
--   usam auth.uid(), nunca um argumento. chaves_apagadas é só leitura, e só das próprias.
-- POSTGRES E SERVICE_ROLE: leem tudo. Escrever direto numa linha do VTT também é descartado pelo
--   gatilho (só a RPC grava), salvo quem marcar a chave em `afty.guarda_vtt` na mesma transação.
-- ============================================================================

begin;

-- ============================================================================
-- VERSÃO E LÁPIDE
-- ============================================================================

alter table public.chaves add column if not exists versao bigint not null default 0;

create table if not exists public.chaves_apagadas (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  chave      text        not null,
  versao     bigint      not null,
  apagada_em timestamptz not null default now(),
  primary key (user_id, chave),
  constraint chaves_apagadas_nome check (chave ~ '^afty_(vtt|cena)_v1:.' and char_length(chave) <= 300),
  constraint chaves_apagadas_versao check (versao >= 0)
);

create index if not exists chaves_apagadas_por_hora on public.chaves_apagadas (user_id, apagada_em);

alter table public.chaves_apagadas enable row level security;
drop policy if exists "dono le chaves apagadas" on public.chaves_apagadas;
create policy "dono le chaves apagadas" on public.chaves_apagadas
  for select to authenticated using ((select auth.uid()) = user_id);

-- ============================================================================
-- LEITURA E APAGAMENTO GENÉRICOS SEM OS PREFIXOS DO VTT (políticas restritivas)
-- ============================================================================
-- Restritiva soma com E às permissivas do esquema.sql ("dono le chaves", "dono apaga chaves"),
-- e vale para todo papel sujeito à RLS (`to public`).

drop policy if exists "vtt fora da leitura generica" on public.chaves;
create policy "vtt fora da leitura generica" on public.chaves
  as restrictive for select to public using (chave !~ '^afty_(vtt|cena)_v1:');

drop policy if exists "vtt fora do apagamento generico" on public.chaves;
create policy "vtt fora do apagamento generico" on public.chaves
  as restrictive for delete to public using (chave !~ '^afty_(vtt|cena)_v1:');

-- ============================================================================
-- GRAVAÇÃO GENÉRICA DESCARTADA SEM ERRO (gatilho)
-- ============================================================================
-- A RPC marca a chave em `afty.guarda_vtt` (set_config local à transação) só em volta da própria
-- escrita, e roda como o dono da função, nunca como anon ou authenticated. O PostgREST não deixa o
-- cliente mexer nessa configuração. A linha passa só com as duas coisas.

create or replace function public.guarda_chaves_vtt()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.chave ~ '^afty_(vtt|cena)_v1:' or (tg_op = 'UPDATE' and old.chave ~ '^afty_(vtt|cena)_v1:'))
     and (coalesce(current_setting('afty.guarda_vtt', true), '') is distinct from new.chave
          or current_user in ('anon', 'authenticated')) then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists chaves_guarda_vtt on public.chaves;
create trigger chaves_guarda_vtt before insert or update on public.chaves
  for each row execute function public.guarda_chaves_vtt();

-- ============================================================================
-- AS TRÊS RPCs
-- ============================================================================

create or replace function public.gravar_chave_vtt(p_chave text, p_valor text, p_versao_base bigint)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_conta uuid := auth.uid();
  v_versao bigint;
  v_valor text;
  v_lapide bigint;
begin
  if v_conta is null then
    raise exception 'Sem Sessão' using errcode = '42501';
  end if;
  if p_chave is null or p_chave !~ '^afty_(vtt|cena)_v1:.' or char_length(p_chave) > 300 then
    raise exception 'Chave Inválida' using errcode = '22023';
  end if;
  if p_valor is null then
    raise exception 'Valor Inválido' using errcode = '22023';
  end if;
  if p_versao_base is null or p_versao_base < 0 then
    raise exception 'Versão Inválida' using errcode = '22023';
  end if;
  if octet_length(p_valor) >= 4000000 then
    raise exception 'Chave Grande Demais' using errcode = '22001';
  end if;

  -- Uma gravação ou apagamento por chave de cada vez: a lápide e a linha nova não correm.
  perform pg_advisory_xact_lock(hashtextextended(v_conta::text || '/' || p_chave, 20261208));

  select c.versao, c.valor into v_versao, v_valor
    from public.chaves c where c.user_id = v_conta and c.chave = p_chave;
  if found then
    if p_versao_base <> v_versao then
      return jsonb_build_object('estado', 'conflito', 'versao', v_versao, 'valor', v_valor);
    end if;
  else
    select a.versao into v_lapide
      from public.chaves_apagadas a where a.user_id = v_conta and a.chave = p_chave;
    if found then
      if v_lapide >= p_versao_base then
        return jsonb_build_object('estado', 'apagada', 'versao', v_lapide, 'valor', null);
      end if;
      if p_versao_base <> v_lapide + 1 then
        return jsonb_build_object('estado', 'conflito', 'versao', v_lapide, 'valor', null);
      end if;
      -- Recriar de propósito: quem leu a lápide passa a versão dela mais um.
      delete from public.chaves_apagadas a where a.user_id = v_conta and a.chave = p_chave;
    elsif p_versao_base <> 0 then
      return jsonb_build_object('estado', 'conflito', 'versao', 0, 'valor', null);
    end if;
  end if;

  perform set_config('afty.guarda_vtt', p_chave, true);
  insert into public.chaves (user_id, chave, valor, versao)
    values (v_conta, p_chave, p_valor, p_versao_base + 1)
    on conflict (user_id, chave) do update set valor = excluded.valor, versao = excluded.versao;
  perform set_config('afty.guarda_vtt', '', true);
  return jsonb_build_object('estado', 'gravada', 'versao', p_versao_base + 1, 'valor', null);
end;
$$;

create or replace function public.apagar_chave_vtt(p_chave text, p_versao_base bigint)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_conta uuid := auth.uid();
  v_versao bigint;
  v_valor text;
  v_lapide bigint;
begin
  if v_conta is null then
    raise exception 'Sem Sessão' using errcode = '42501';
  end if;
  if p_chave is null or p_chave !~ '^afty_(vtt|cena)_v1:.' or char_length(p_chave) > 300 then
    raise exception 'Chave Inválida' using errcode = '22023';
  end if;
  if p_versao_base is null or p_versao_base < 0 then
    raise exception 'Versão Inválida' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_conta::text || '/' || p_chave, 20261208));

  select c.versao, c.valor into v_versao, v_valor
    from public.chaves c where c.user_id = v_conta and c.chave = p_chave;
  if not found then
    select a.versao into v_lapide
      from public.chaves_apagadas a where a.user_id = v_conta and a.chave = p_chave;
    return jsonb_build_object('estado', 'apagada', 'versao', coalesce(v_lapide, 0), 'valor', null);
  end if;
  if p_versao_base <> v_versao then
    return jsonb_build_object('estado', 'conflito', 'versao', v_versao, 'valor', v_valor);
  end if;

  delete from public.chaves c where c.user_id = v_conta and c.chave = p_chave;
  insert into public.chaves_apagadas (user_id, chave, versao, apagada_em)
    values (v_conta, p_chave, v_versao, now())
    on conflict (user_id, chave) do update set versao = excluded.versao, apagada_em = excluded.apagada_em;
  return jsonb_build_object('estado', 'apagada', 'versao', v_versao, 'valor', null);
end;
$$;

-- As linhas e as lápides da conta desde o cursor (null é tudo), em ordem de hora do servidor. A
-- página fecha depois de 4.000.000 bytes de valor, sempre no fim de um mesmo instante (nenhuma
-- linha com a hora da última fica para trás), e `mais` diz que há outra página: o cliente pede de
-- novo com o `cursor` devolvido, sem folga. As lápides da página são as até o cursor dela.
create or replace function public.ler_chaves_vtt(p_desde timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_conta uuid := auth.uid();
  v_linhas jsonb := '[]'::jsonb;
  v_lapides jsonb;
  v_bytes bigint := 0;
  v_ultima timestamptz := null;
  v_mais boolean := false;
  v_cursor timestamptz;
  r record;
begin
  if v_conta is null then
    raise exception 'Sem Sessão' using errcode = '42501';
  end if;

  for r in
    select c.chave, c.valor, c.versao, c.atualizado_em
      from public.chaves c
     where c.user_id = v_conta and c.chave ~ '^afty_(vtt|cena)_v1:'
       and (p_desde is null or c.atualizado_em > p_desde)
     order by c.atualizado_em, c.chave
  loop
    if v_bytes >= 4000000 and r.atualizado_em > v_ultima then
      v_mais := true;
      exit;
    end if;
    v_linhas := v_linhas || jsonb_build_array(jsonb_build_object(
      'chave', r.chave, 'valor', r.valor, 'versao', r.versao, 'atualizado_em', r.atualizado_em));
    v_bytes := v_bytes + octet_length(r.valor);
    v_ultima := r.atualizado_em;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('chave', a.chave, 'versao', a.versao, 'apagada_em', a.apagada_em)
                            order by a.apagada_em, a.chave), '[]'::jsonb),
         max(a.apagada_em)
    into v_lapides, v_cursor
    from public.chaves_apagadas a
   where a.user_id = v_conta
     and (p_desde is null or a.apagada_em > p_desde)
     and (not v_mais or a.apagada_em <= v_ultima);

  v_cursor := case when v_mais then v_ultima else greatest(v_ultima, v_cursor, p_desde) end;
  return jsonb_build_object('linhas', v_linhas, 'lapides', v_lapides, 'cursor', v_cursor, 'mais', v_mais);
end;
$$;

-- ============================================================================
-- PRIVILÉGIOS
-- ============================================================================
-- O Postgres dá EXECUTE ao PUBLIC por padrão, e o Supabase dá tudo ao anon e ao authenticated no
-- que nasce em public. Daí o revoke antes de cada grant. O gatilho dispara sem EXECUTE de quem grava.

revoke all on public.chaves_apagadas from public, anon, authenticated;
grant select on public.chaves_apagadas to authenticated;

revoke all on function public.guarda_chaves_vtt() from public, anon, authenticated;

revoke all on function public.gravar_chave_vtt(text, text, bigint), public.apagar_chave_vtt(text, bigint),
  public.ler_chaves_vtt(timestamptz)
  from public, anon, authenticated;
grant execute on function public.gravar_chave_vtt(text, text, bigint), public.apagar_chave_vtt(text, bigint),
  public.ler_chaves_vtt(timestamptz)
  to authenticated;

commit;

-- ============================================================================
-- ROTEIRO DE CONFERÊNCIA (T-64)
-- ============================================================================
-- Depois de aplicar a migração, copie o bloco entre as duas marcas abaixo, tire o "-- " do começo
-- de cada linha e rode no SQL Editor. Ele não deixa nada gravado: toda escrita roda numa
-- subtransação desfeita no fim, com a conta mais antiga de auth.users, e só sobra a tabela
-- temporária da sessão com o resultado. Cada linha do resultado precisa sair com ok = true.
-- A prova local roda este mesmo bloco (supabase/prova-chaves-pglite.mjs).
--
-- >>> ROTEIRO T-64
-- create temp table if not exists conferencia_vtt (passo int primary key, o_que text not null, ok boolean);
-- truncate conferencia_vtt;
-- do $conferencia$
-- declare
--   v_conta uuid := (select u.id from auth.users u order by u.created_at limit 1);
--   v_res text[] := '{}';
--   v_ok boolean[] := '{}';
--   v_r jsonb;
--   v_n bigint;
--   v_erro text;
--   -- A conta pode já ter megabytes do VTT: a leitura começa no instante desta transação e só vê o que ela grava.
--   v_desde timestamptz := now() - interval '1 microsecond';
--   K constant text := 'afty_cena_v1:conferencia-t64';
--   V constant text := 'afty_vtt_v1:conferencia-t64';
-- begin
--   -- Estrutura, como o dono do projeto.
--   v_res := v_res || 'a coluna chaves.versao existe'::text;
--   v_ok := v_ok || (exists (select 1 from information_schema.columns
--     where table_schema = 'public' and table_name = 'chaves' and column_name = 'versao'));
--   v_res := v_res || 'chaves_apagadas existe com RLS ligada'::text;
--   v_ok := v_ok || coalesce((select c.relrowsecurity from pg_class c
--     where c.oid = to_regclass('public.chaves_apagadas')), false);
--   v_res := v_res || 'as duas políticas restritivas estão em chaves'::text;
--   v_ok := v_ok || ((select count(*) from pg_policies where schemaname = 'public' and tablename = 'chaves'
--     and permissive = 'RESTRICTIVE' and policyname in ('vtt fora da leitura generica', 'vtt fora do apagamento generico')) = 2);
--   v_res := v_res || 'o gatilho da guarda está ligado'::text;
--   v_ok := v_ok || (exists (select 1 from pg_trigger t where t.tgrelid = 'public.chaves'::regclass
--     and t.tgname = 'chaves_guarda_vtt' and t.tgenabled = 'O'));
--   v_res := v_res || 'as três RPCs são security definer com search_path vazio'::text;
--   v_ok := v_ok || ((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--     where n.nspname = 'public' and p.proname in ('gravar_chave_vtt', 'apagar_chave_vtt', 'ler_chaves_vtt')
--       and p.prosecdef and p.proconfig @> array['search_path=""']) = 3);
--   v_res := v_res || 'o anon não executa as RPCs e o authenticated executa'::text;
--   v_ok := v_ok || (not has_function_privilege('anon', 'public.gravar_chave_vtt(text, text, bigint)', 'execute')
--     and not has_function_privilege('anon', 'public.ler_chaves_vtt(timestamptz)', 'execute')
--     and has_function_privilege('authenticated', 'public.gravar_chave_vtt(text, text, bigint)', 'execute')
--     and has_function_privilege('authenticated', 'public.apagar_chave_vtt(text, bigint)', 'execute')
--     and has_function_privilege('authenticated', 'public.ler_chaves_vtt(timestamptz)', 'execute'));
--   v_res := v_res || 'há uma conta para a parte funcional'::text;
--   v_ok := v_ok || (v_conta is not null);
--
--   -- Funcional, como a conta, numa subtransação que sempre é desfeita.
--   if v_conta is not null then
--   begin
--     perform set_config('request.jwt.claims', json_build_object('sub', v_conta, 'role', 'authenticated')::text, true);
--     set local role authenticated;
--
--     v_r := public.gravar_chave_vtt(K, '{"id":"conferencia-t64"}', 0);
--     v_res := v_res || 'gravar pela RPC grava a versão 1'::text;
--     v_ok := v_ok || (v_r ->> 'estado' = 'gravada' and (v_r ->> 'versao')::bigint = 1);
--
--     v_res := v_res || 'o select genérico não vê a cena'::text;
--     v_ok := v_ok || (not exists (select 1 from public.chaves where chave = K));
--
--     insert into public.chaves (user_id, chave, valor) values (v_conta, K, 'genérico')
--       on conflict (user_id, chave) do update set valor = excluded.valor;
--     insert into public.chaves (user_id, chave, valor) values (v_conta, V, 'genérico')
--       on conflict (user_id, chave) do update set valor = excluded.valor;
--     v_r := public.ler_chaves_vtt(v_desde);
--     v_res := v_res || 'a gravação genérica é ignorada sem erro'::text;
--     v_ok := v_ok || (jsonb_array_length(v_r -> 'linhas') >= 1
--       and exists (select 1 from jsonb_array_elements(v_r -> 'linhas') l
--         where l ->> 'chave' = K and l ->> 'valor' = '{"id":"conferencia-t64"}' and (l ->> 'versao')::bigint = 1)
--       and not exists (select 1 from jsonb_array_elements(v_r -> 'linhas') l where l ->> 'chave' = V));
--
--     delete from public.chaves where user_id = v_conta and chave in (K, V);
--     get diagnostics v_n = row_count;
--     v_res := v_res || 'o apagamento genérico apaga zero linhas'::text;
--     v_ok := v_ok || (v_n = 0);
--
--     v_r := public.gravar_chave_vtt(K, '{"id":"outra"}', 0);
--     v_res := v_res || 'versão velha volta Conflito com a atual'::text;
--     v_ok := v_ok || (v_r ->> 'estado' = 'conflito' and (v_r ->> 'versao')::bigint = 1);
--
--     v_r := public.apagar_chave_vtt(K, 1);
--     v_res := v_res || 'apagar pela RPC grava a lápide'::text;
--     v_ok := v_ok || (v_r ->> 'estado' = 'apagada' and (v_r ->> 'versao')::bigint = 1);
--
--     v_r := public.gravar_chave_vtt(K, '{"id":"volta"}', 1);
--     v_res := v_res || 'gravar sobre a lápide volta Apagada'::text;
--     v_ok := v_ok || (v_r ->> 'estado' = 'apagada');
--
--     insert into public.chaves (user_id, chave, valor) values (v_conta, K, 'genérico')
--       on conflict (user_id, chave) do update set valor = excluded.valor;
--     v_r := public.ler_chaves_vtt(v_desde);
--     v_res := v_res || 'nada volta depois da lápide e a lápide aparece na leitura'::text;
--     v_ok := v_ok || (not exists (select 1 from jsonb_array_elements(v_r -> 'linhas') l where l ->> 'chave' = K)
--       and exists (select 1 from jsonb_array_elements(v_r -> 'lapides') l where l ->> 'chave' = K));
--
--     v_res := v_res || 'a conta não grava na lápide direto'::text;
--     begin
--       insert into public.chaves_apagadas (user_id, chave, versao) values (v_conta, V, 9);
--       v_ok := v_ok || false;
--     exception when insufficient_privilege then
--       v_ok := v_ok || true;
--     end;
--
--     insert into public.chaves (user_id, chave, valor) values (v_conta, 'fm_conferencia_t64', 'x')
--       on conflict (user_id, chave) do update set valor = excluded.valor;
--     v_res := v_res || 'chave que não é do VTT segue igual a hoje'::text;
--     v_ok := v_ok || (exists (select 1 from public.chaves where chave = 'fm_conferencia_t64' and valor = 'x'));
--
--     raise exception 'conferencia_desfeita';
--   exception when others then
--     v_erro := sqlerrm;
--   end;
--   v_res := v_res || 'nada ficou gravado'::text;
--   v_ok := v_ok || (v_erro = 'conferencia_desfeita'
--     and not exists (select 1 from public.chaves where chave in (K, V, 'fm_conferencia_t64'))
--     and not exists (select 1 from public.chaves_apagadas where chave in (K, V)));
--   if v_erro is distinct from 'conferencia_desfeita' then
--     v_res := v_res || ('erro inesperado: ' || coalesce(v_erro, ''))::text;
--     v_ok := v_ok || false;
--   end if;
--   end if;
--
--   insert into conferencia_vtt (passo, o_que, ok)
--     select i, v_res[i], v_ok[i] from generate_subscripts(v_res, 1) i;
-- end
-- $conferencia$;
-- select passo, o_que, ok from conferencia_vtt order by passo;
-- <<< ROTEIRO T-64

-- Fichas por Link, etapa 1 (o banco), 2026-12-02. Guia e contrato: docs/fichas-por-link.md.
--
-- Colar INTEIRO no SQL Editor do projeto e rodar (Run), DEPOIS do supabase/esquema.sql (usa
-- public.fichas). Pode rodar de novo: tudo é idempotente (if not exists, create or replace,
-- drop ... if exists antes de criar). Não muda public.fichas, a RLS dela nem public.chaves.
-- Prova local, sem o Supabase: node supabase/prova-links-pglite.mjs <dist do pglite>.
--
-- ============================================================================
-- MODELO DE AMEAÇA
-- ============================================================================
-- A chave anon vai no JavaScript do site, e a URL do link vai para quem o dono quiser
-- mandar. Quem corta é o BANCO: a página do visitante só desenha o que já chegou cortado.
--
-- VISITANTE SEM CONTA (anon)
--   Lê: só public.ler_ficha_por_link(token), que devolve a ficha projetada de UM link
--   ativo, ou null. Nenhum grant em tabela, nenhum usage em link_interno, nenhuma outra
--   função desta migração.
--   Grava: nada.
--
-- QUALQUER CONTA LOGADA (authenticated)
--   Lê: o mesmo que o visitante, para os links de outros. public.fichas só as próprias,
--   pela RLS do esquema.sql, que esta migração não toca.
--   Grava: nada nos links de outros. As funções do dono só enxergam as fichas de
--   auth.uid(): ficha alheia e ficha inexistente dão o MESMO link_ficha_ausente, e
--   revogar o link de ficha alheia devolve false sem tocar em nada.
--
-- CONTA ANÔNIMA (convidado da Sala, is_anonymous verdadeiro no JWT)
--   Lê: o mesmo que o visitante.
--   Grava: nada. As quatro funções do dono recusam com link_conta_anonima.
--
-- DONO (conta Google ou Discord)
--   Lê: o próprio token, por public.link_da_ficha.
--   Grava: criar, trocar e revogar o link das PRÓPRIAS fichas.
--
-- POSTGRES (o SQL Editor, dono das funções e das tabelas) e SERVICE_ROLE (chave de
-- servidor, que nunca vai para o site)
--   Leem e gravam tudo, como em qualquer tabela do projeto. As RPCs rodam como o dono
--   delas (security definer), e é por isso que enxergam public.fichas e link_interno.
--
-- POR QUÊ, E COMO O BANCO SEGURA CADA PONTO
-- 1. O token é o único segredo. São 32 bytes de dois gen_random_uuid() em base64url,
--    43 caracteres e 244 bits reais (cada uuid v4 fixa 6 bits), gerados AQUI, nunca pelo
--    cliente. Sem pgcrypto.
-- 2. link_interno fica fora da Data API (NÃO acrescentar este esquema em Exposed Schemas)
--    e sem usage para public, anon e authenticated. A tabela tem RLS ligada e nenhuma
--    política, de propósito: nem um grant acidental mostraria uma linha.
-- 3. Toda escrita é RPC security definer com search_path vazio e nomes qualificados. A
--    conta vem de auth.uid(), nunca de argumento, e a conta anônima é testada como no
--    supabase/salas.sql.
-- 4. Recusa uniforme da leitura: token malformado, inexistente, revogado, trocado, ficha
--    ausente, apagada ou que deixou de ser elegível dão o MESMO null, sem raise e sem pista
--    de existência. A regex do token é conferida antes de qualquer leitura.
-- 5. A resposta é jsonb_build_object só com versao, atualizadoEm e ficha. Nunca leva
--    user_id, chave, o id da linha, o token nem dado de conta. A ficha é cópia rasa SEM as
--    chaves de topo de link_interno.campos_saem() (remoção, não lista branca), a mesma
--    lista da CAMPOS_SAEM de src/nuvem/link-projecao.js.
-- 6. Elegibilidade e projeção usam o rulesVersion RESOLVIDO: o gravado ou, ausente ou
--    null, o padrão do inventário. A projeção grava o resolvido quando falta, igual ao
--    projetarFicha do espelho em JavaScript.
-- 7. Um link ativo por ficha (índice único parcial). Trocar e revogar só marcam
--    revogado_em: o token velho fica guardado como chave primária, então nunca é sorteado
--    de novo e nunca volta a abrir. Apagar a linha de public.fichas (ou a conta) apaga os
--    links dela por cascata.
-- 8. Corrida: criar, trocar e revogar pegam pg_advisory_xact_lock por (conta, chave,
--    ficha). A inserção ainda trata unique_violation relendo o ativo, e a ficha apagada no
--    meio do caminho (foreign_key_violation) vira link_ficha_ausente.
--
-- O QUE O BANCO NÃO ESCONDE (fica com o cliente e com o dono)
-- - Quem tem a URL lê a ficha enquanto o link estiver ativo, e a URL pode ser repassada.
-- - Addons, inclusive cópia de pacote privado, viajam como no export JSON (D4).
-- - Ficha marcada apagado mantém o link: a leitura dá null enquanto a marca durar e volta
--   a abrir se a MESMA ficha (mesmo id no mesmo inventário) for gravada viva de novo.
-- - Sem limite de taxa na V1: a força bruta esbarra nos 244 bits.
-- - O PostgREST aceita GET em função stable. A página do visitante usa POST, e o token
--   nunca vai em query string (D10).
-- ============================================================================

begin;

-- ============================================================================
-- ESQUEMA INTERNO (fora da Data API, sem usage para ninguém além do dono)
-- ============================================================================

create schema if not exists link_interno;
revoke all on schema link_interno from public, anon, authenticated;

-- ============================================================================
-- A TABELA DOS LINKS
-- ============================================================================

-- Um link aponta para a FICHA (user_id, chave, id de public.fichas), nunca para uma cópia:
-- cada abertura lê a linha de agora. O link revogado fica, com revogado_em, até a ficha
-- sair por cascata.
create table if not exists link_interno.links (
  token       text        primary key,
  user_id     uuid        not null references auth.users (id) on delete cascade,
  chave       text        not null,
  ficha_id    text        not null,
  criado_em   timestamptz not null default now(),
  revogado_em timestamptz,
  constraint links_token check (token ~ '^[A-Za-z0-9_-]{43}$'),
  constraint links_revogado check (revogado_em is null or revogado_em >= criado_em),
  constraint links_ficha foreign key (user_id, chave, ficha_id)
    references public.fichas (user_id, chave, id) on delete cascade
);
-- Os quatro inventários de CHAVES_ACEITAS (link-contrato.js). A 2.5.2 (fm_creatures_v1)
-- fica fora. Escrito com drop e add para a lista mudar rodando o arquivo de novo.
alter table link_interno.links
  drop constraint if exists links_chave,
  add constraint links_chave check (chave in ('fm_creatures_player_v1', 'fm_creatures_afty_v1',
    'fm_creatures_eradeouro_v1', 'fm_creatures_eclesiastes_v1'));

-- Um ativo por ficha. O índice comum atende a cascata, que apaga também os revogados.
create unique index if not exists links_um_ativo on link_interno.links (user_id, chave, ficha_id)
  where revogado_em is null;
create index if not exists links_por_ficha on link_interno.links (user_id, chave, ficha_id);

alter table link_interno.links enable row level security;

-- ============================================================================
-- INTERNAS (link_interno, ninguém executa além do dono das funções)
-- ============================================================================

-- CAMPOS_SAEM: a lista de src/nuvem/link-projecao.js, na mesma ordem, escrita só aqui.
-- Mudou lá, muda aqui no mesmo lote (a prova e o assert da etapa 4 comparam).
create or replace function link_interno.campos_saem()
returns text[] language sql immutable set search_path = '' as $$
  select array['id', 'folderId', 'createdAt', 'updatedAt', 'editLog', 'isBuiltIn', 'isTemplate', 'narratorNotes', 'combatState', 'combate', 'buffsSessao', 'imitacaoAtivarAoSalvar', 'pacotesRecebidos']::text[]
$$;

-- PADRAO_DO_INVENTARIO de link-projecao.js. Inventário fora da lista devolve null.
create or replace function link_interno.padrao_do_inventario(p_chave text)
returns text language sql immutable set search_path = '' as $$
  select case p_chave
    when 'fm_creatures_player_v1' then 'player'
    when 'fm_creatures_afty_v1' then 'afty'
    when 'fm_creatures_eradeouro_v1' then 'afty'
    when 'fm_creatures_eclesiastes_v1' then 'afty'
  end
$$;

-- O rulesVersion que vale, como jsonb: o gravado ou, ausente ou null, o padrão do
-- inventário. Qualquer outro valor gravado (inclusive "") vale como está (E0-2).
create or replace function link_interno.versao_resolvida(p_chave text, p_dados jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when coalesce(p_dados -> 'rulesVersion', 'null'::jsonb) = 'null'::jsonb
    then to_jsonb(link_interno.padrao_do_inventario(p_chave))
    else p_dados -> 'rulesVersion'
  end
$$;

-- fichaCompartilhavel(...).ok de link-projecao.js (D1). Só false, null ou a ausência de
-- isTemplate e isBuiltIn deixam passar (E0-1). Não olha apagado: quem chama confere antes.
create or replace function link_interno.elegivel(p_chave text, p_dados jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
    jsonb_typeof(p_dados) = 'object'
    and link_interno.padrao_do_inventario(p_chave) is not null
    and coalesce(p_dados -> 'isTemplate', 'null'::jsonb) in ('null'::jsonb, 'false'::jsonb)
    and coalesce(p_dados -> 'isBuiltIn', 'null'::jsonb) in ('null'::jsonb, 'false'::jsonb)
    and link_interno.versao_resolvida(p_chave, p_dados) in ('"player"'::jsonb, '"afty"'::jsonb),
    false)
$$;

-- projetarFicha de link-projecao.js: cópia rasa sem campos_saem() e com o rulesVersion
-- resolvido quando falta. Dado que não é objeto devolve null.
create or replace function link_interno.projetar(p_chave text, p_dados jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p_dados) = 'object' then
    (p_dados - link_interno.campos_saem())
    || case when coalesce(p_dados -> 'rulesVersion', 'null'::jsonb) = 'null'::jsonb
              and link_interno.padrao_do_inventario(p_chave) is not null
            then jsonb_build_object('rulesVersion', link_interno.padrao_do_inventario(p_chave))
            else '{}'::jsonb
       end
  end
$$;

-- A hora do contrato (E0-3): ISO 8601 em UTC, milissegundos e "Z". O MS do to_char CORTA
-- os microssegundos, como o horaDoContrato do JavaScript.
create or replace function link_interno.hora(p timestamptz)
returns text language sql stable set search_path = '' as $$
  select to_char(p at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
$$;

-- O token novo: 32 bytes de dois uuid v4, base64url sem preenchimento (43 caracteres).
create or replace function link_interno.token_novo()
returns text language sql volatile set search_path = '' as $$
  select translate(rtrim(encode(decode(
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'hex'),
    'base64'), '='), '+/', '-_')
$$;

-- A conta de quem chama. Sem conta, ou conta anônima, nada feito (o teste do salas.sql).
create or replace function link_interno.conta()
returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'link_conta_anonima';
  end if;
  return v;
end $$;

-- A ficha do PRÓPRIO dono, viva e elegível. A ordem importa e espelha o JavaScript:
-- primeiro existe e é objeto (link_ficha_ausente), depois a elegibilidade
-- (link_tipo_nao_suportado). Ficha de outra conta cai no primeiro, sem revelar que existe.
create or replace function link_interno.conferir_ficha(p_conta uuid, p_chave text, p_id text)
returns void language plpgsql stable set search_path = '' as $$
declare
  v_dados   jsonb;
  v_apagado boolean;
begin
  select f.dados, f.apagado into v_dados, v_apagado
  from public.fichas f
  where f.user_id = p_conta and f.chave = p_chave and f.id = p_id;
  if not found or v_apagado or v_dados is null or jsonb_typeof(v_dados) <> 'object' then
    raise exception 'link_ficha_ausente';
  end if;
  if not link_interno.elegivel(p_chave, v_dados) then
    raise exception 'link_tipo_nao_suportado';
  end if;
end $$;

-- A trava de corrida por (conta, chave, ficha). Chave igual por acaso só enfileira.
create or replace function link_interno.trava(p_conta uuid, p_chave text, p_id text)
returns bigint language sql immutable set search_path = '' as $$
  select hashtextextended(p_conta::text || '/' || p_chave || '/' || p_id, 20261202)
$$;

-- O link ativo da ficha, na forma que o dono recebe, ou null.
create or replace function link_interno.resposta_do_dono(p_conta uuid, p_chave text, p_id text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'token', l.token,
    'criadoEm', link_interno.hora(l.criado_em),
    'atualizadoEm', link_interno.hora(f.atualizado_em))
  from link_interno.links l
  join public.fichas f on f.user_id = l.user_id and f.chave = l.chave and f.id = l.ficha_id
  where l.user_id = p_conta and l.chave = p_chave and l.ficha_id = p_id and l.revogado_em is null
$$;

-- Grava um link ativo novo. Com a trava, unique_violation só vem de um ativo que nasceu
-- por outro caminho (devolve-se ele) ou de um token sorteado repetido (sorteia de novo).
create or replace function link_interno.inserir_ativo(p_conta uuid, p_chave text, p_id text)
returns void language plpgsql volatile set search_path = '' as $$
declare v_tentativa integer := 0;
begin
  loop
    v_tentativa := v_tentativa + 1;
    begin
      insert into link_interno.links (token, user_id, chave, ficha_id)
      values (link_interno.token_novo(), p_conta, p_chave, p_id);
      return;
    exception
      when unique_violation then
        if exists (select 1 from link_interno.links l
                   where l.user_id = p_conta and l.chave = p_chave and l.ficha_id = p_id
                     and l.revogado_em is null) then
          return;
        end if;
        if v_tentativa >= 3 then
          raise;
        end if;
      when foreign_key_violation then
        raise exception 'link_ficha_ausente';
    end;
  end loop;
end $$;

-- ============================================================================
-- AS CINCO RPCs (public, security definer, search_path vazio)
-- ============================================================================

-- O visitante. Toda recusa é o MESMO null (D9).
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
    from link_interno.links l
    join public.fichas f on f.user_id = l.user_id and f.chave = l.chave and f.id = l.ficha_id
    where l.token = p_token
      and l.revogado_em is null
      and not f.apagado
      and link_interno.elegivel(f.chave, f.dados)
  );
end $$;

-- O link ativo do dono, ou null quando a ficha pode ter link e ainda não tem (E0-4).
create or replace function public.link_da_ficha(p_chave text, p_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_conta uuid := link_interno.conta();
begin
  perform link_interno.conferir_ficha(v_conta, p_chave, p_id);
  return link_interno.resposta_do_dono(v_conta, p_chave, p_id);
end $$;

-- Idempotente: já havendo link ativo, devolve o mesmo.
create or replace function public.criar_link_ficha(p_chave text, p_id text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v_conta uuid := link_interno.conta();
  v       jsonb;
begin
  perform pg_advisory_xact_lock(link_interno.trava(v_conta, p_chave, p_id));
  perform link_interno.conferir_ficha(v_conta, p_chave, p_id);
  v := link_interno.resposta_do_dono(v_conta, p_chave, p_id);
  if v is not null then
    return v;
  end if;
  perform link_interno.inserir_ativo(v_conta, p_chave, p_id);
  return link_interno.resposta_do_dono(v_conta, p_chave, p_id);
end $$;

-- Revoga o ativo (se houver) e cria outro. O token velho nunca mais abre.
create or replace function public.trocar_link_ficha(p_chave text, p_id text)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v_conta uuid := link_interno.conta();
begin
  perform pg_advisory_xact_lock(link_interno.trava(v_conta, p_chave, p_id));
  perform link_interno.conferir_ficha(v_conta, p_chave, p_id);
  update link_interno.links l set revogado_em = now()
  where l.user_id = v_conta and l.chave = p_chave and l.ficha_id = p_id and l.revogado_em is null;
  perform link_interno.inserir_ativo(v_conta, p_chave, p_id);
  return link_interno.resposta_do_dono(v_conta, p_chave, p_id);
end $$;

-- Só revoga. Vale com a ficha apagada ou inelegível. true se havia link ativo.
create or replace function public.revogar_link_ficha(p_chave text, p_id text)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  v_conta uuid := link_interno.conta();
  v_n     integer;
begin
  perform pg_advisory_xact_lock(link_interno.trava(v_conta, p_chave, p_id));
  update link_interno.links l set revogado_em = now()
  where l.user_id = v_conta and l.chave = p_chave and l.ficha_id = p_id and l.revogado_em is null;
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;

-- ============================================================================
-- PRIVILÉGIOS
-- ============================================================================

-- O Postgres dá EXECUTE ao PUBLIC por padrão, e o Supabase dá tudo ao anon e ao
-- authenticated no que nasce em public. Daí o revoke antes de cada grant.
revoke all on all tables in schema link_interno from public, anon, authenticated;
revoke all on all sequences in schema link_interno from public, anon, authenticated;
revoke all on all functions in schema link_interno from public, anon, authenticated;

revoke all on function public.ler_ficha_por_link(text) from public, anon, authenticated;
grant execute on function public.ler_ficha_por_link(text) to anon, authenticated;

revoke all on function public.link_da_ficha(text, text), public.criar_link_ficha(text, text),
  public.trocar_link_ficha(text, text), public.revogar_link_ficha(text, text)
  from public, anon, authenticated;
grant execute on function public.link_da_ficha(text, text), public.criar_link_ficha(text, text),
  public.trocar_link_ficha(text, text), public.revogar_link_ficha(text, text)
  to authenticated;

commit;

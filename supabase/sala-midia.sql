-- ============================================================================
-- MÍDIA DA SALA NO CLOUDFLARE R2 E A FAXINA DA FILA (VTT dos Encontros, T-33, 2026-12-09)
-- Plano: PLANO-VTT-GRIMORIO-v1.2, seção 4.10, com a decisão D-04 do autor (2026-12-08):
-- Supabase Pro para os serviços, Cloudflare R2 para mapas e tokens, WebP e 40 MB por Sala.
-- Prova: supabase/prova-midia-pglite.mjs. Lógica do Worker: src/nuvem/sala-midia.js, entrada em cloudflare/sala-midia/.
--
-- Bloco ADITIVO e idempotente. Roda DEPOIS do supabase/salas.sql (usa o bloco do modelo 2
-- dele: sala_midia, fila_apagar_midia, ler_caminho, pode_ler_midia, pode_gravar_midia e
-- enfileirar_midia) e não muda nenhuma função nem tabela de lá. A única coisa nova sobre
-- uma tabela antiga é o gatilho em public.salas (abaixo).
--
-- O DESENHO. O R2 não tem RLS. Quem decide cada leitura e cada envio é o banco, pelas
-- mesmas funções da T-28, e o Worker da Cloudflare só repassa:
--   GET  /m/<caminho>   o Worker pergunta public.midia_pode_ler com o JWT de quem pediu.
--                       Cada pedido vai ao banco, então a revogação vale no pedido seguinte.
--   PUT  /m/<caminho>   o Worker confere a assinatura WebP, calcula o SHA-256 do corpo e
--                       pergunta public.midia_pode_enviar, que exige a linha de sala_midia
--                       (registrar_midia, que já cobra os 40 MB) com o MESMO sha, o MESMO
--                       tamanho e o tipo image/webp. Sem registro, nada sobe.
--   a cada 15 min       o gatilho de horário do Worker pega a fila (midia_fila_pegar), apaga
--                       no R2 pelo vínculo do bucket, confere que sumiu e conclui
--                       (midia_fila_concluir). Não depende do criador nem de aparelho aberto.
-- Chave do R2 não existe em lugar nenhum (o Worker usa o vínculo do bucket). Do lado do
-- banco, o Worker usa a chave anon e um segredo próprio da faxina, de que o banco guarda só
-- o SHA-256: com ele se lê a fila e se marca feito, e nada mais.
--
-- ROTEIRO DO AUTOR, no SQL Editor do Supabase, depois do salas.sql (o roteiro inteiro, com o bucket, o Worker,
-- as duas contas e a aba Rede, está em docs/vtt-t33-roteiro.md):
--  1. Colar e rodar este arquivo inteiro duas vezes. As duas terminam sem erro.
--  2. Gerar o segredo da faxina FORA do repositório, no terminal:
--       node -e "const c=require('crypto');const s=c.randomBytes(32).toString('hex');console.log(s);console.log(c.createHash('sha256').update(s).digest('hex'))"
--     A primeira linha é o segredo: guardar no Worker com `npx wrangler secret put SEGREDO_FAXINA`.
--     A segunda é o SHA-256: só ela vem para o banco.
--       update sala_interno.faxina_midia set segredo_sha256 = '<a segunda linha>', trocado_em = now();
--  3. Conferir:
--       select segredo_sha256 is not null from sala_interno.faxina_midia;          -- true
--       select tgname from pg_trigger where tgname = 'salas_midia_antes_de_apagar'; -- 1 linha
--       select count(*) from sala_interno.fila_apagar_midia where feito_em is null;  -- a fila aberta
-- ============================================================================
begin;

-- ----------------------------------------------------------------------------
-- O SEGREDO DA FAXINA (só o SHA-256) E AS TENTATIVAS DE CADA ENTRADA DA FILA
-- ----------------------------------------------------------------------------

create table if not exists sala_interno.faxina_midia (
  id             boolean     primary key default true,
  segredo_sha256 text,
  trocado_em     timestamptz not null default now(),
  constraint faxina_midia_uma check (id),
  constraint faxina_midia_sha check (segredo_sha256 is null or segredo_sha256 ~ '^[0-9a-f]{64}$')
);
-- Nasce sem segredo: até o autor gravar o dele, a faxina recusa.
insert into sala_interno.faxina_midia (id) values (true) on conflict (id) do nothing;

-- As tentativas ficam à parte para não mexer na tabela da T-28. A entrada que falha volta
-- numa rodada seguinte, e o autor vê aqui a que não sai.
create table if not exists sala_interno.fila_midia_tentativas (
  fila_id     bigint      primary key references sala_interno.fila_apagar_midia (id) on delete cascade,
  tentativas  integer     not null default 0,
  ultimo_erro text,
  ultima_em   timestamptz not null default now(),
  constraint fila_midia_tentativas_erro check (ultimo_erro is null or char_length(ultimo_erro) <= 200)
);

alter table sala_interno.faxina_midia enable row level security;
alter table sala_interno.fila_midia_tentativas enable row level security;
revoke all on table sala_interno.faxina_midia, sala_interno.fila_midia_tentativas from public, anon, authenticated;

create or replace function sala_interno.faxina_confere(p_segredo text)
returns void language plpgsql stable security definer set search_path = '' as $$
declare v_sha text;
begin
  select f.segredo_sha256 into v_sha from sala_interno.faxina_midia f where f.id;
  if v_sha is null or p_segredo is null or char_length(p_segredo) not between 32 and 200
     or encode(sha256(convert_to(p_segredo, 'UTF8')), 'hex') <> v_sha then
    raise exception 'Sem Permissão';
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- O QUE O WORKER PERGUNTA COM O JWT DE QUEM PEDIU (o schema sala_interno não vai à API)
-- ----------------------------------------------------------------------------

-- Leitura: a regra é a de pode_ler_midia (T-28): o Mestre tudo da Sala, o bloco só com a
-- concessão na época atual, o bloco mascarado só a conta do caminho, o retrato com o
-- token na vista agora e o material para quem está no público.
create or replace function public.midia_pode_ler(p_caminho text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and coalesce(sala_interno.pode_ler_midia(p_caminho), false)
$$;

-- Envio: Mestre da Sala aberta do modelo 2 com o mapa ligado (pode_gravar_midia) E a linha
-- registrada com o mesmo sha, o mesmo tamanho e WebP. É isso que faz a cota de 40 MB
-- valer também para o bloco mascarado e para o que o Worker recebe de fato.
create or replace function public.midia_pode_enviar(p_caminho text, p_sha256 text, p_bytes bigint)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare v jsonb := sala_interno.ler_caminho(p_caminho);
begin
  if auth.uid() is null or v is null or p_sha256 is null or p_sha256 !~ '^[0-9a-f]{64}$'
     or p_bytes is null or p_bytes < 1 or p_bytes > 41943040 then
    return false;
  end if;
  return coalesce(sala_interno.pode_gravar_midia(p_caminho), false)
    and exists (select 1 from public.sala_midia m
      where m.sala_id = (v ->> 'sala')::uuid and m.caminho = p_caminho
        and m.sha256 = p_sha256 and m.bytes = p_bytes and m.tipo = 'image/webp');
end $$;

-- ----------------------------------------------------------------------------
-- A FAXINA: o Worker pega a fila e conclui o que conferiu
-- ----------------------------------------------------------------------------

-- As entradas abertas, a mais antiga primeiro. A que já falhou espera uma hora por
-- tentativa (até um dia) antes de voltar, para não travar as outras.
create or replace function public.midia_fila_pegar(p_segredo text, p_limite integer default 50)
returns table (id bigint, sala_id uuid, caminho text, tipo text, motivo text, tentativas integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform sala_interno.faxina_confere(p_segredo);
  return query
    select f.id, f.sala_id, f.caminho, f.tipo, f.motivo, coalesce(x.tentativas, 0)
    from sala_interno.fila_apagar_midia f
    left join sala_interno.fila_midia_tentativas x on x.fila_id = f.id
    where f.feito_em is null
      and (x.fila_id is null or x.ultima_em < now() - make_interval(hours => least(x.tentativas, 24)))
    order by f.id
    limit greatest(1, least(coalesce(p_limite, 50), 500));
end $$;

-- p_feitos: os ids que o Worker apagou E conferiu. p_falhas: [{ "id": 1, "erro": "..." }].
-- A concluída há mais de 30 dias sai da fila.
create or replace function public.midia_fila_concluir(p_segredo text, p_feitos bigint[], p_falhas jsonb default '[]'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_feitos integer;
  v_falhas integer := 0;
begin
  perform sala_interno.faxina_confere(p_segredo);
  if coalesce(jsonb_typeof(p_falhas), 'array') <> 'array' or coalesce(cardinality(p_feitos), 0) > 500
     or jsonb_array_length(coalesce(p_falhas, '[]'::jsonb)) > 500 then
    raise exception 'Operação Inválida';
  end if;
  update sala_interno.fila_apagar_midia f set feito_em = now()
  where f.id = any (coalesce(p_feitos, '{}'::bigint[])) and f.feito_em is null;
  get diagnostics v_feitos = row_count;
  insert into sala_interno.fila_midia_tentativas as x (fila_id, tentativas, ultimo_erro, ultima_em)
  select f.id, 1, left(nullif(e.value ->> 'erro', ''), 200), now()
  from jsonb_array_elements(coalesce(p_falhas, '[]'::jsonb)) e
  join sala_interno.fila_apagar_midia f on jsonb_typeof(e.value -> 'id') = 'number'
    and f.id = (e.value ->> 'id')::numeric and f.feito_em is null
  on conflict (fila_id) do update set tentativas = x.tentativas + 1, ultimo_erro = excluded.ultimo_erro, ultima_em = now();
  get diagnostics v_falhas = row_count;
  delete from sala_interno.fila_apagar_midia f where f.feito_em < now() - interval '30 days';
  return jsonb_build_object('feitos', v_feitos, 'falhas', v_falhas);
end $$;

-- ----------------------------------------------------------------------------
-- TODO JEITO DE UMA SALA DO MODELO 2 SUMIR PASSA PELA FILA
-- A varredura já enfileira antes de apagar a Sala sem recuperação, e confirmar_recuperacao
-- enfileira a recuperada. Mas public.salas.dono cai em cascata com a conta (auth.users), e
-- apagar a conta não passava pela fila: os arquivos ficariam no R2 para sempre. O gatilho
-- pega todo caminho. Roda ANTES do apagamento, com sala_midia ainda inteira (a cascata
-- dela vem depois). O que já estava na fila não entra de novo (on conflict).
-- ----------------------------------------------------------------------------

create or replace function sala_interno.salas_midia_antes_de_apagar()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.modelo = 2 then
    perform sala_interno.enfileirar_midia(old.id, case when old.recuperada_em is null then 'janela' else 'recuperada' end);
  end if;
  return old;
end $$;

drop trigger if exists salas_midia_antes_de_apagar on public.salas;
create trigger salas_midia_antes_de_apagar before delete on public.salas
  for each row execute function sala_interno.salas_midia_antes_de_apagar();

-- ----------------------------------------------------------------------------
-- QUEM CHAMA O QUÊ
-- ----------------------------------------------------------------------------

revoke all on function sala_interno.faxina_confere(text) from public, anon, authenticated;
revoke all on function sala_interno.salas_midia_antes_de_apagar() from public, anon, authenticated;
revoke all on function public.midia_pode_ler(text) from public, anon;
revoke all on function public.midia_pode_enviar(text, text, bigint) from public, anon;
grant execute on function public.midia_pode_ler(text) to authenticated;
grant execute on function public.midia_pode_enviar(text, text, bigint) to authenticated;
-- A faxina chega com a chave anon e sem conta: o segredo é a autorização.
revoke all on function public.midia_fila_pegar(text, integer) from public, authenticated;
revoke all on function public.midia_fila_concluir(text, bigint[], jsonb) from public, authenticated;
grant execute on function public.midia_fila_pegar(text, integer) to anon;
grant execute on function public.midia_fila_concluir(text, bigint[], jsonb) to anon;

commit;

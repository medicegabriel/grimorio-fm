-- Teto das cenas da Sala: blocos, névoa e paredes contam, e uma cena tem limite de pisos (2026-12-30).
-- O furo: cenas_bytes_por_sala (30 MB) somava só sala_cenas.dados. Os blocos (sala_cena_blocos) e a névoa (sala_nevoa) ficavam de
-- fora, e uma conta grátis fazia o banco crescer 66 MB num pedido, com o teto marcando quase zero. E as linhas de parede e porta
-- que a gravar_cena deriva (sala_interno.segmentos) não contavam em lugar nenhum: com os ids do site, uma cena no máximo ocupa
-- uns 10 MB ali, e com ids mais longos, por chamada direta, mais.
-- Roda DEPOIS de supabase/salas.sql, que já traz o mesmo para instalação nova. Colar INTEIRO no SQL Editor, é uma transação só.
-- Pode rodar de novo: o que o autor mudar em sala_interno.tetos fica como ele deixou. Não depende da ordem com as migrações do
-- apoio (20261224120000 a 20261230120000), que não mexem nestas funções.
-- ATENÇÃO: o supabase/salas.sql de uma cópia ou branch sem esta mudança traz a gravar_cena e a gravar_nevoa de
-- antes, e colado depois REABRE o furo. Junte esta mudança no branch antes, ou cole esta migração de novo em seguida.
--
-- O que muda:
--   os 30 MB por Sala passam a somar cena, blocos e névoa (cada linha de bloco e de névoa com 256 B a mais);
--   as paredes e portas de uma Sala têm teto próprio de 50 MB (coluna nova segmentos_bytes_por_sala), perto de 100 mil;
--   uma cena tem até 30 pisos (coluna nova pisos_por_cena);
--   um pedido leva até 2 MB de blocos (o site manda a lista vazia).
--   Os quatro recusam só o que CRESCE: a cena ou a Sala que já passa continua podendo ser regravada igual ou menor.
--
-- ANTES DE COLAR (só lê, não muda nada): as Salas e cenas de hoje contra os números novos. Cole sem as marcas de comentário.
--   select count(*) as salas, max(maior_pisos) as maior_pisos, max(blocos) as blocos, max(cenas + blocos + nevoa) as maior_soma,
--     max(paredes) as maior_paredes from (
--     select
--       (select coalesce(max(jsonb_array_length(c.dados -> 'pisos')), 0) from public.sala_cenas c where c.sala_id = s.id) as maior_pisos,
--       (select coalesce(sum(pg_column_size(c.dados)), 0) from public.sala_cenas c where c.sala_id = s.id) as cenas,
--       (select coalesce(sum(pg_column_size(b.segmentos) + 256), 0) from public.sala_cena_blocos b where b.sala_id = s.id) as blocos,
--       (select coalesce(sum(pg_column_size(n.dados) + 256), 0) from public.sala_nevoa n where n.sala_id = s.id) as nevoa,
--       (select coalesce(sum(220 + 2 * (octet_length(g.cena_id) + octet_length(g.piso) + octet_length(g.elemento_id))), 0)
--          from sala_interno.segmentos g where g.sala_id = s.id) as paredes
--     from public.salas s where exists (select 1 from public.sala_cenas c where c.sala_id = s.id)) as x;
-- Uma linha com o maior de cada coisa entre as Salas com cena. Esperado: blocos 0 (o site nunca mandou bloco), maior_pisos até 30,
-- maior_soma bem abaixo de 31457280 e maior_paredes bem abaixo de 52428800. Bloco acima de zero só vem de chamada direta à função.
--
-- DEPOIS, os números mudam sem deploy:
--   update sala_interno.tetos set pisos_por_cena = 30, cenas_bytes_por_sala = 31457280, segmentos_bytes_por_sala = 52428800;
-- Prova: supabase/prova-teto-das-cenas-pglite.mjs. Guia: docs/nuvem-supabase.md, "Travas de custo".

begin;
set local lock_timeout = '15s';

do $$
begin
  if to_regprocedure('public.gravar_cena(uuid, text, text, bigint, jsonb, jsonb)') is null
     or to_regprocedure('public.gravar_nevoa(uuid, text, text, text, bigint, jsonb)') is null
     or to_regprocedure('sala_interno.nevoa_recobre(jsonb, jsonb)') is null
     or to_regprocedure('sala_interno.luzes_do_grupo(jsonb)') is null
     or to_regclass('sala_interno.segmentos') is null
     or not exists (select 1 from information_schema.columns c
       where c.table_schema = 'sala_interno' and c.table_name = 'tetos' and c.column_name = 'cenas_bytes_por_sala') then
    raise exception 'O banco está numa versão anterior: falta o salas.sql ou uma migração de antes. Nada foi mudado.';
  end if;
end $$;

-- O teto das cenas (2026-12-30). cenas_bytes_por_sala soma a cena, os blocos e a névoa (sala_interno.bytes_das_cenas), uma cena
-- tem até pisos_por_cena pisos, e as paredes e portas que o banco deriva das cenas têm o teto delas, segmentos_bytes_por_sala
-- (sala_interno.bytes_dos_segmentos). O check é próprio para não disputar o tetos_travas.
alter table sala_interno.tetos
  add column if not exists pisos_por_cena integer not null default 30,
  add column if not exists segmentos_bytes_por_sala bigint not null default 52428800;
alter table sala_interno.tetos
  drop constraint if exists tetos_das_cenas,
  add constraint tetos_das_cenas check (least(pisos_por_cena, segmentos_bytes_por_sala) >= 0);

-- O que as cenas de uma Sala ocupam, para o teto cenas_bytes_por_sala: a cena, os blocos e a névoa, pelo tamanho gravado. Cada linha
-- de bloco e de névoa pesa 256 B a mais (cabeçalho e índices), porque o bloco que sai fica vazio e a névoa do piso que sai fica:
-- quem troca os ids dos pisos acumula linhas.
create or replace function sala_interno.bytes_das_cenas(p_sala uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select (coalesce((select sum(pg_column_size(c.dados)) from public.sala_cenas c where c.sala_id = p_sala), 0)
    + coalesce((select sum(pg_column_size(b.segmentos) + 256) from public.sala_cena_blocos b where b.sala_id = p_sala), 0)
    + coalesce((select sum(pg_column_size(n.dados) + 256) from public.sala_nevoa n where n.sala_id = p_sala), 0))::bigint
$$;
revoke all on function sala_interno.bytes_das_cenas(uuid) from public, anon, authenticated;

-- As paredes e portas que a gravar_cena deriva das cenas (sala_interno.segmentos), para o teto segmentos_bytes_por_sala. Fora do
-- cenas_bytes_por_sala porque lá a cena conta comprimida, e aqui cada parede é uma linha com os ids repetidos. Cada linha pesa 220 B
-- mais duas vezes os ids (linha e índice): com os ids do site são 470 B, e o medido na tabela foi de 405 a 480 B por linha.
create or replace function sala_interno.bytes_dos_segmentos(p_sala uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(220 + 2 * (octet_length(s.cena_id) + octet_length(s.piso) + octet_length(s.elemento_id))), 0)::bigint
  from sala_interno.segmentos s where s.sala_id = p_sala
$$;
revoke all on function sala_interno.bytes_dos_segmentos(uuid) from public, anon, authenticated;

-- A cena canônica, com a versão esperada (0 para cena nova). Refaz os segmentos
-- canônicos de cada piso e grava a geometria de cada bloco de 512 px da Versão
-- para Jogadores. O bloco é conferido e reescrito com os campos aceitos: porta
-- só se for porta não secreta da cena (com o estado canônico), e parede nunca
-- com o id de uma porta (a porta secreta vai como parede, com outro id).
create or replace function public.gravar_cena(p_sala uuid, p_op text, p_cena_id text, p_versao bigint, p_dados jsonb,
  p_blocos jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel  text := sala_interno.abrir_vtt(p_sala, true);
  v_conta  uuid := auth.uid();
  v_feita  jsonb := sala_interno.op_feita(p_sala, p_op, 'gravar_cena');
  v_c      public.sala_cenas;
  v_versao bigint;
  v_b      jsonb;
  v_vistos text[] := '{}';
  v_chave  text;
  v_piso   text;
  v_lugar  uuid[] := '{}';
  v_antes  bigint;
  v_segs   bigint;
  v_n      bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if p_cena_id is null or p_cena_id !~ '^[A-Za-z0-9_-]{1,100}$' or jsonb_typeof(p_dados) is distinct from 'object'
     or jsonb_typeof(p_dados -> 'pisos') is distinct from 'array'
     or coalesce(jsonb_typeof(p_blocos), 'array') <> 'array' or p_versao is null then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_dados::text) > 1900000 then raise exception 'Operação Grande Demais'; end if;
  if exists (select 1 from jsonb_array_elements(p_dados -> 'pisos') p
      where jsonb_typeof(p.value) is distinct from 'object' or jsonb_typeof(p.value -> 'id') is distinct from 'string'
        or (p.value ->> 'id') !~ '^[A-Za-z0-9_-]{1,100}$'
        or coalesce(jsonb_typeof(p.value -> 'paredes'), 'array') <> 'array'
        or coalesce(jsonb_typeof(p.value -> 'portas'), 'array') <> 'array')
     or (select count(*) <> count(distinct p.value ->> 'id') from jsonb_array_elements(p_dados -> 'pisos') p) then
    raise exception 'Operação Inválida';
  end if;
  if (select count(*) from jsonb_array_elements(p_dados -> 'pisos') p,
        jsonb_array_elements(coalesce(p.value -> 'paredes', '[]'::jsonb)) w) > 20000
     or (select count(*) from jsonb_array_elements(p_dados -> 'pisos') p,
        jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) d) > 2000 then
    raise exception 'Operação Grande Demais';
  end if;
  if exists (select 1 from (
      select p.value ->> 'id' as piso, 'parede' as el, w.value ->> 'id' as id
      from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'paredes', '[]'::jsonb)) w
      union all
      select p.value ->> 'id', 'porta', d.value ->> 'id'
      from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) d) z
      where z.id is not null group by z.piso, z.el, z.id having count(*) > 1) then
    raise exception 'Operação Inválida';
  end if;

  select * into v_c from public.sala_cenas c where c.sala_id = p_sala and c.cena_id = p_cena_id for update;
  if coalesce(v_c.versao, 0) <> p_versao then
    raise exception 'Versão Mudou' using detail = coalesce(v_c.versao, 0)::text;
  end if;
  -- Os dois recusam ANTES de escrever (o que é escrito e desfeito ocupa disco até o vacuum), e só o que CRESCE: a cena que já
  -- passa do limite continua podendo ser regravada igual ou menor.
  v_n := jsonb_array_length(p_dados -> 'pisos');
  if v_n > (select t.pisos_por_cena from sala_interno.tetos t where t.id)
     and v_n > coalesce(jsonb_array_length(v_c.dados -> 'pisos'), 0) then
    raise exception 'Operação Grande Demais';
  end if;
  select coalesce(sum(octet_length((x.value -> 'segmentos')::text)), 0) into v_n
  from jsonb_array_elements(coalesce(p_blocos, '[]'::jsonb)) x;
  if v_n > 2097152 and v_n > (select coalesce(sum(octet_length(b.segmentos::text)), 0) from public.sala_cena_blocos b
      where b.sala_id = p_sala and b.cena_id = p_cena_id) then
    raise exception 'Operação Grande Demais';
  end if;
  v_antes := sala_interno.bytes_das_cenas(p_sala);
  if v_c.id is null then
    if (select count(*) from public.sala_cenas c where c.sala_id = p_sala)
       >= (select t.cenas_por_sala from sala_interno.tetos t where t.id) then raise exception 'Limite da Sala'; end if;
    v_versao := 1;
    insert into public.sala_cenas (sala_id, cena_id, dados, versao, atualizado_por)
    values (p_sala, p_cena_id, p_dados, v_versao, v_conta);
  else
    v_versao := v_c.versao + 1;
    update public.sala_cenas c set dados = p_dados, versao = v_versao, atualizado_por = v_conta, atualizado_em = now()
    where c.id = v_c.id;
  end if;

  v_segs := sala_interno.bytes_dos_segmentos(p_sala);
  delete from sala_interno.segmentos s where s.sala_id = p_sala and s.cena_id = p_cena_id;
  insert into sala_interno.segmentos (sala_id, cena_id, piso, elemento, elemento_id, tipo, estado, secreta, bloqueia_mov,
    x1, y1, x2, y2)
  select p_sala, p_cena_id, x.piso, x.el, x.id, x.tipo, x.estado, x.secreta,
    case when x.el = 'porta' then x.secreta or x.estado <> 'aberta' else x.mov end, x.x1, x.y1, x.x2, x.y2
  from (
    select p.value ->> 'id' as piso, 'parede' as el, w.value ->> 'id' as id,
      case when w.value ->> 'tipo' in ('parede', 'janela', 'objeto', 'objetoAlto', 'terreno', 'invisivel')
        then w.value ->> 'tipo' else 'parede' end as tipo,
      null::text as estado, false as secreta,
      (sala_interno.bloqueio(w.value || '{"elemento": "parede"}'::jsonb) ->> 'movimento')::boolean as mov,
      sala_interno.coord(w.value #> '{a,0}') as x1, sala_interno.coord(w.value #> '{a,1}') as y1,
      sala_interno.coord(w.value #> '{b,0}') as x2, sala_interno.coord(w.value #> '{b,1}') as y2
    from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'paredes', '[]'::jsonb)) w
    where jsonb_typeof(w.value -> 'id') = 'string'
    union all
    select p.value ->> 'id', 'porta', d.value ->> 'id', null,
      case when d.value ->> 'estado' in ('aberta', 'fechada', 'trancada') then d.value ->> 'estado' else 'fechada' end,
      coalesce(d.value -> 'secreta' = 'true'::jsonb, false), true,
      sala_interno.coord(d.value #> '{a,0}'), sala_interno.coord(d.value #> '{a,1}'),
      sala_interno.coord(d.value #> '{b,0}'), sala_interno.coord(d.value #> '{b,1}')
    from jsonb_array_elements(p_dados -> 'pisos') p, jsonb_array_elements(coalesce(p.value -> 'portas', '[]'::jsonb)) d
    where jsonb_typeof(d.value -> 'id') = 'string') as x
  where x.x1 is not null and x.y1 is not null and x.x2 is not null and x.y2 is not null
    and not (x.x1 = x.x2 and x.y1 = x.y2);
  v_n := sala_interno.bytes_dos_segmentos(p_sala);
  if v_n > v_segs and v_n > (select t.segmentos_bytes_por_sala from sala_interno.tetos t where t.id) then
    raise exception 'Limite da Sala';
  end if;

  for v_b in select value from jsonb_array_elements(coalesce(p_blocos, '[]'::jsonb)) loop
    if jsonb_typeof(v_b) is distinct from 'object' or jsonb_typeof(v_b -> 'piso') is distinct from 'string'
       or jsonb_typeof(v_b -> 'bloco') is distinct from 'number' or jsonb_typeof(v_b -> 'segmentos') is distinct from 'object'
       or coalesce(jsonb_typeof(v_b #> '{segmentos,paredes}'), 'array') <> 'array'
       or coalesce(jsonb_typeof(v_b #> '{segmentos,portas}'), 'array') <> 'array'
       or (v_b ->> 'bloco')::numeric not in (select generate_series(0, 63)) then
      raise exception 'Operação Inválida';
    end if;
    if octet_length((v_b -> 'segmentos')::text) > 262144 then raise exception 'Operação Grande Demais'; end if;
    if not exists (select 1 from jsonb_array_elements(p_dados -> 'pisos') p where p.value ->> 'id' = v_b ->> 'piso') then
      raise exception 'Operação Inválida';
    end if;
    v_chave := (v_b ->> 'piso') || '/' || (v_b ->> 'bloco')::numeric::integer;
    if v_chave = any (v_vistos) then raise exception 'Operação Inválida'; end if;
    v_vistos := v_vistos || v_chave;
    if exists (select 1 from jsonb_array_elements(coalesce(v_b #> '{segmentos,portas}', '[]'::jsonb)) d
        where jsonb_typeof(d.value -> 'id') is distinct from 'string'
          or not exists (select 1 from sala_interno.segmentos s
            where s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = v_b ->> 'piso' and s.elemento = 'porta'
              and s.elemento_id = d.value ->> 'id' and not s.secreta))
       or exists (select 1 from jsonb_array_elements(coalesce(v_b #> '{segmentos,paredes}', '[]'::jsonb)) w
        where jsonb_typeof(w.value -> 'id') is distinct from 'string'
          or exists (select 1 from sala_interno.segmentos s
            where s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = v_b ->> 'piso' and s.elemento = 'porta'
              and s.elemento_id = w.value ->> 'id')) then
      raise exception 'Operação Inválida';
    end if;
  end loop;

  insert into public.sala_cena_blocos as b (sala_id, cena_id, piso, bloco, segmentos)
  select p_sala, p_cena_id, x.value ->> 'piso', (x.value ->> 'bloco')::numeric::integer,
    jsonb_build_object(
      'paredes', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', w.value -> 'id', 'a', w.value -> 'a',
          'b', w.value -> 'b', 'tipo', w.value -> 'tipo', 'bloqueia', w.value -> 'bloqueia')) order by w.ord)
        from jsonb_array_elements(coalesce(x.value #> '{segmentos,paredes}', '[]'::jsonb)) with ordinality as w(value, ord)), '[]'::jsonb),
      'portas', coalesce((select jsonb_agg(jsonb_build_object('id', d.value -> 'id', 'a', d.value -> 'a', 'b', d.value -> 'b',
          'estado', s.estado) order by d.ord)
        from jsonb_array_elements(coalesce(x.value #> '{segmentos,portas}', '[]'::jsonb)) with ordinality as d(value, ord)
        join sala_interno.segmentos s on s.sala_id = p_sala and s.cena_id = p_cena_id and s.piso = x.value ->> 'piso'
          and s.elemento = 'porta' and s.elemento_id = d.value ->> 'id'), '[]'::jsonb))
  from jsonb_array_elements(coalesce(p_blocos, '[]'::jsonb)) x
  on conflict (sala_id, cena_id, piso, bloco) do update set segmentos = excluded.segmentos, atualizado_em = now()
  where b.segmentos is distinct from excluded.segmentos;
  -- O bloco que saiu fica vazio (o tempo real não manda delete).
  update public.sala_cena_blocos b set segmentos = '{"paredes": [], "portas": []}'::jsonb, atualizado_em = now()
  where b.sala_id = p_sala and b.cena_id = p_cena_id
    and b.segmentos is distinct from '{"paredes": [], "portas": []}'::jsonb
    and not ((b.piso || '/' || b.bloco) = any (v_vistos));
  v_n := sala_interno.bytes_das_cenas(p_sala);
  if v_n > v_antes and v_n > (select t.cenas_bytes_por_sala from sala_interno.tetos t where t.id) then raise exception 'Limite da Sala'; end if;

  -- A perda de acesso que a edição traz (T-68): o piso que saiu da cena, a névoa que volta a cobrir (só no piso sem linha em
  -- sala_nevoa, que é a que vale) e a luz do grupo que deixou de acender.
  for v_piso in select a.value ->> 'id'
      from jsonb_array_elements(coalesce(v_c.dados -> 'pisos', '[]'::jsonb)) a
      left join jsonb_array_elements(p_dados -> 'pisos') d on d.value ->> 'id' = a.value ->> 'id'
      where d.value is null
        or (sala_interno.nevoa_recobre(a.value -> 'nevoa', d.value -> 'nevoa') and not exists (select 1 from public.sala_nevoa n
          where n.sala_id = p_sala and n.cena_id = p_cena_id and n.piso = a.value ->> 'id'))
        or exists (select l.luz from sala_interno.luzes_do_grupo(a.value) l
          except select l.luz from sala_interno.luzes_do_grupo(d.value) l) loop
    v_lugar := v_lugar || sala_interno.contas_com_vista(p_sala, p_cena_id, v_piso);
  end loop;
  perform sala_interno.subir_epocas(p_sala, '{}', '{}', v_lugar);
  delete from public.sala_memorias x where x.sala_id = p_sala and x.cena_id = p_cena_id
    and not exists (select 1 from jsonb_array_elements(p_dados -> 'pisos') p where p.value ->> 'id' = x.piso);

  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'gravar_cena', jsonb_build_object('versao', v_versao));
end $$;

-- A névoa de uma cena e piso, com a versão esperada (0 para a primeira). Cobrir de novo tira a vista de quem via o piso, na
-- mesma transação (T-68). O Mestre que junta os passos num só (o Pincel passa do limite) ou usa o Revelar Tudo manda
-- `soRevela` em p_dados, e ninguém pisca. O campo é só do pedido: não fica gravado.
create or replace function public.gravar_nevoa(p_sala uuid, p_op text, p_cena_id text, p_piso text, p_versao bigint,
  p_dados jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_papel text := sala_interno.abrir_vtt(p_sala, true);
  v_feita jsonb := sala_interno.op_feita(p_sala, p_op, 'gravar_nevoa');
  v_n     public.sala_nevoa;
  v_vers  bigint;
  v_antes jsonb;
  v_dados jsonb;
  v_peso  bigint;
  v_agora bigint;
begin
  if v_feita is not null then return v_feita; end if;
  if v_papel <> 'mestre' then raise exception 'Sem Permissão'; end if;
  if jsonb_typeof(p_dados) is distinct from 'object' or p_versao is null or not exists (select 1 from public.sala_cenas c
      where c.sala_id = p_sala and c.cena_id = p_cena_id
        and exists (select 1 from jsonb_array_elements(c.dados -> 'pisos') p where p.value ->> 'id' = p_piso)) then
    raise exception 'Operação Inválida';
  end if;
  if octet_length(p_dados::text) > 262144 then raise exception 'Operação Grande Demais'; end if;
  select * into v_n from public.sala_nevoa n where n.sala_id = p_sala and n.cena_id = p_cena_id and n.piso = p_piso for update;
  if coalesce(v_n.versao, 0) <> p_versao then raise exception 'Versão Mudou' using detail = coalesce(v_n.versao, 0)::text; end if;
  v_dados := p_dados - 'soRevela';
  v_peso := sala_interno.bytes_das_cenas(p_sala);
  if v_n.id is null then
    -- Até a primeira gravação vale a névoa que veio na cena.
    select p.value -> 'nevoa' into v_antes from public.sala_cenas c, jsonb_array_elements(c.dados -> 'pisos') p
    where c.sala_id = p_sala and c.cena_id = p_cena_id and p.value ->> 'id' = p_piso;
    insert into public.sala_nevoa (sala_id, cena_id, piso, dados) values (p_sala, p_cena_id, p_piso, v_dados)
    returning versao into v_vers;
  else
    v_antes := v_n.dados;
    update public.sala_nevoa n set dados = v_dados, versao = n.versao + 1, atualizado_em = now()
    where n.id = v_n.id returning versao into v_vers;
  end if;
  v_agora := sala_interno.bytes_das_cenas(p_sala);
  if v_agora > v_peso and v_agora > (select t.cenas_bytes_por_sala from sala_interno.tetos t where t.id) then
    raise exception 'Limite da Sala';
  end if;
  if p_dados -> 'soRevela' is distinct from 'true'::jsonb and sala_interno.nevoa_recobre(v_antes, v_dados) then
    perform sala_interno.subir_epocas(p_sala, '{}', '{}', sala_interno.contas_com_vista(p_sala, p_cena_id, p_piso));
  end if;
  perform sala_interno.subir_canonico(p_sala);
  return sala_interno.op_gravar(p_sala, p_op, 'gravar_nevoa', jsonb_build_object('versao', v_vers));
end $$;

commit;

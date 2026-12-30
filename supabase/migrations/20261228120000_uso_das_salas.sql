-- Quanto cada Sala e a conta ocupam de imagens (2026-12-28).
-- Roda DEPOIS de supabase/salas.sql, que já traz a mesma função para instalação nova. Pode rodar de novo, e antes ou depois das
-- migrações do apoio (20261224*). Só acrescenta public.uso_das_salas(): não muda tabela, dado, teto nem outra função.
-- Prova: supabase/prova-uso-das-salas-pglite.mjs. Guia: docs/nuvem-supabase.md, "O armazenamento de cada Sala".
-- Desfazer:  drop function if exists public.uso_das_salas();
-- A 20261229120000 (Salas permanentes) já traz esta função na versão nova. Quem colar aquela pula esta, e nunca cole esta depois dela.

begin;

-- O ARMAZENAMENTO DE IMAGENS DAS SALAS (2026-12-28). Só leitura, e só da própria conta: a Sala pesa na conta de quem a criou, então
-- nem o co-Mestre a recebe. Vêm as abertas, mesmo vazias, e as fechadas que ainda ocupam espaço ou que ainda dá para recuperar
-- (modelo 2, sem recuperação confirmada e no prazo). A parada conta como fechada. As datas são as regras de varrer:
--   fechaEm:  só na aberta, quando ela fecha sozinha se ninguém gravar mais nada.
--   apagaEm:  só na fechada, quando ela some do banco. Na parada que a varredura ainda não fechou, conta de quando ela parou.
--   Sala aberta:  a mesma soma e a mesma contagem de midia_recusa, o maior por caminho entre midia_no_r2 e sala_midia.
--   Sala fechada: só midia_no_r2, porque as linhas de sala_midia continuam lá depois da faxina.
--   Conta:        só midia_no_r2 pelo dono, com as Salas que já sumiram, como midia_recusa e meu_armazenamento.
-- Os limites saem de tetos. Com o apoio no banco (faixa_da_conta e sala_apoio), valem os maiores, sem mudar nada aqui: por isso a
-- procura pelos nomes, e nenhuma variável com os tipos dele, que no banco sem apoio não existem.
create or replace function public.uso_das_salas()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_conta    uuid := sala_interno.conta();
  v_t        sala_interno.tetos;
  v_f_conta  bigint;
  v_f_sala   bigint;
  v_f_arq    integer;
  v_guardado jsonb := '{}'::jsonb;
  v_salas    jsonb;
  v_usado    bigint;
  v_apagando bigint;
begin
  select * into v_t from sala_interno.tetos t where t.id;
  if to_regprocedure('sala_interno.faixa_da_conta(uuid)') is not null and to_regclass('sala_interno.sala_apoio') is not null then
    execute 'select f.conta_bytes, f.sala_bytes, f.sala_arquivos from sala_interno.faixa_da_conta($1) f'
      into v_f_conta, v_f_sala, v_f_arq using v_conta;
    execute 'select coalesce(jsonb_object_agg(g.sala_id, jsonb_build_object(''bytes'', g.sala_bytes, ''arquivos'', g.sala_arquivos)), ''{}'')
      from sala_interno.sala_apoio g join public.salas s on s.id = g.sala_id
      where s.dono = $1 and g.ate >= (now() at time zone ''America/Sao_Paulo'')::date'
      into v_guardado using v_conta;
  end if;

  with livro as (
    select r.sala_id, r.caminho, r.bytes,
      s.id is null or (s.status = 'fechada' and exists (select 1 from sala_interno.fila_apagar_midia f
        where f.sala_id = r.sala_id and f.feito_em is null and (f.tipo = 'prefixo' or f.caminho = r.caminho))) as apagando
    from sala_interno.midia_no_r2 r left join public.salas s on s.id = r.sala_id
    where r.dono = v_conta
  )
  select coalesce(sum(l.bytes), 0), coalesce(sum(l.bytes) filter (where l.apagando), 0) into v_usado, v_apagando from livro l;

  select coalesce(jsonb_agg(jsonb_build_object(
      'salaId', x.id, 'codigo', x.codigo, 'nome', x.nome, 'grupo', x.grupo, 'modelo', x.modelo,
      'status', case when x.aberta then 'aberta' else 'fechada' end,
      'criadaEm', x.criada_em, 'fechadaEm', x.fechada_em, 'recuperadaEm', x.recuperada_em,
      'fechaEm', case when x.aberta then x.para_em end, 'apagaEm', case when not x.aberta then x.apaga_em end,
      'usadoBytes', u.bytes,
      'limiteBytes', greatest(v_t.midia_sala_bytes, v_f_sala, (v_guardado -> x.id::text ->> 'bytes')::bigint),
      'arquivos', u.arquivos,
      'limiteArquivos', greatest(v_t.midia_sala_arquivos, v_f_arq, (v_guardado -> x.id::text ->> 'arquivos')::integer),
      'apagando', x.status = 'fechada' and exists (select 1 from sala_interno.fila_apagar_midia f
        where f.sala_id = x.id and f.tipo = 'prefixo' and f.feito_em is null)
    ) order by x.aberta desc, x.criada_em desc, x.id), '[]'::jsonb) into v_salas
  from (select s.*, p.para_em, s.status = 'aberta' and p.para_em >= now() as aberta,
      coalesce(s.fechada_em, p.para_em) + make_interval(days => v_t.dias_guardada) as apaga_em
    from public.salas s cross join lateral (select s.ultima_atividade + make_interval(hours => v_t.horas_parada) as para_em) p
    where s.dono = v_conta) x
  cross join lateral (
    select coalesce(sum(greatest(coalesce(r.bytes, 0), coalesce(m.bytes, 0))), 0) as bytes, count(*) as arquivos
    from (select n.caminho, n.bytes from sala_interno.midia_no_r2 n where n.sala_id = x.id) r
    full join (select n.caminho, n.bytes from public.sala_midia n where n.sala_id = x.id and x.aberta) m on m.caminho = r.caminho
  ) u
  where x.aberta or u.bytes > 0 or (x.modelo = 2 and x.recuperada_em is null and x.apaga_em >= now());

  return jsonb_build_object(
    'conta', jsonb_build_object('usadoBytes', v_usado, 'limiteBytes', greatest(v_t.midia_conta_bytes, v_f_conta),
      'apagandoBytes', v_apagando, 'limiteAbertas', v_t.salas_por_mestre),
    'salas', v_salas);
end $$;

revoke all on function public.uso_das_salas() from public, anon, authenticated;
grant execute on function public.uso_das_salas() to authenticated;

commit;

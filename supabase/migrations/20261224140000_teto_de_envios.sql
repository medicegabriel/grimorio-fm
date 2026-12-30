-- Teto diário de envios de imagem para quem não apoia (2026-12-24). Roda DEPOIS de 20261224120000_apoio_armazenamento.sql e de
-- 20261224130000_apoio_automatico.sql, e pode rodar de novo: tudo é idempotente, e o teto mudado à mão fica.
-- Prova: supabase/prova-abuso-midia-pglite.mjs. Guia: docs/nuvem-supabase.md, "Travas de custo do R2".
--
-- Por quê: o limite de envios do dia do site era um só. Poucas contas grátis juntas o gastavam e barravam até quem apoia.
-- Agora o gratuito para quando o total do dia chega a midia_envios_gratuito_dia, e o que sobra até midia_envios_global_dia
-- fica para quem apoia, como o midia_gratuito_bytes faz com o espaço. Vale também para regravar o mesmo arquivo.
-- Mudar o teto:  update sala_interno.tetos set midia_envios_gratuito_dia = 25000;
--
-- ⚠ Colou a 20261224120000 de novo? Cole a 20261224130000 e esta logo depois, senão este teto some sem aviso.

begin;

alter table sala_interno.tetos
  add column if not exists midia_envios_gratuito_dia integer not null default 20000;
alter table sala_interno.tetos
  drop constraint if exists tetos_envios_gratuito,
  add constraint tetos_envios_gratuito check (midia_envios_gratuito_dia >= 0);

create or replace function sala_interno.midia_recusa(p_sala uuid, p_conta uuid, p_caminho text, p_bytes bigint)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_t      sala_interno.tetos;
  v_u      sala_interno.midia_uso;
  v_dono   uuid;
  v_tem    bigint;
  v_fica   bigint;
  v_soma   bigint;
  v_n      bigint;
  v_hoje   date;
  v_envios bigint;
  v_f      sala_interno.apoio_faixas;
  v_g      sala_interno.sala_apoio;
  v_gratis boolean;
begin
  select * into v_t from sala_interno.tetos t where t.id;
  select * into v_u from sala_interno.midia_uso u where u.id;
  select s.dono into v_dono from public.salas s where s.id = p_sala;
  if v_t.id is null or v_u.id is null or v_dono is null or p_bytes is null then return 'Site Sem Espaço'; end if;
  select r.bytes into v_tem from sala_interno.midia_no_r2 r where r.caminho = p_caminho;
  v_tem := coalesce(v_tem, 0);
  v_fica := greatest(v_tem, p_bytes);
  if v_u.bytes - v_tem + v_fica > v_t.midia_global_bytes then return 'Site Sem Espaço'; end if;
  if p_bytes > (case when sala_interno.ler_caminho(p_caminho) ->> 'tipo' = 'material' then v_t.midia_material_bytes
      else v_t.midia_arquivo_bytes end) then
    return 'Imagem Grande Demais';
  end if;
  -- A faixa do apoio é a do dono da Sala, e a Sala guarda o limite (sala_apoio) para quem vencer no meio dela.
  perform sala_interno.guardar_apoio(p_sala, v_dono);
  select * into v_f from sala_interno.faixa_da_conta(v_dono);
  select * into v_g from sala_interno.sala_apoio g where g.sala_id = p_sala and g.ate >= (now() at time zone 'America/Sao_Paulo')::date;
  v_gratis := v_f.faixa is null and v_g.sala_id is null;
  -- Regravar no mesmo caminho um arquivo que não passa do já autorizado não ocupa nada: não pergunta por Sala, conta nem
  -- pelo corte do gratuito. Compara só com midia_no_r2, nunca com o registro. Sem isto, a Sala acima de um teto não
  -- atualiza mais o bloco mascarado, e o jogador fica com o que já devia ter perdido.
  if v_tem = 0 or p_bytes > v_tem then
    if v_gratis and v_u.bytes - v_tem + v_fica > v_t.midia_gratuito_bytes then
      return 'Site Sem Espaço';
    end if;
    select coalesce(sum(greatest(coalesce(r.bytes, 0), coalesce(m.bytes, 0))), 0), count(*) into v_soma, v_n
    from (select x.caminho, x.bytes from sala_interno.midia_no_r2 x where x.sala_id = p_sala) r
    full join (select x.caminho, x.bytes from public.sala_midia x where x.sala_id = p_sala) m on m.caminho = r.caminho
    where coalesce(r.caminho, m.caminho) <> p_caminho;
    if v_soma + v_fica > greatest(v_t.midia_sala_bytes, v_f.sala_bytes, v_g.sala_bytes)
       or v_n + 1 > greatest(v_t.midia_sala_arquivos, v_f.sala_arquivos, v_g.sala_arquivos) then
      return 'Sala Sem Espaço';
    end if;
    select coalesce(sum(r.bytes), 0) into v_soma from sala_interno.midia_no_r2 r where r.dono = v_dono;
    if v_soma - v_tem + v_fica > greatest(v_t.midia_conta_bytes, v_f.conta_bytes, v_g.conta_bytes) then
      return 'Conta Sem Espaço';
    end if;
  end if;
  -- Os envios do dia contam também a regravação: cada um é uma pergunta paga ao Worker.
  v_hoje := greatest(v_u.dia, (clock_timestamp() at time zone 'utc')::date);
  v_envios := case when v_u.dia = v_hoje then v_u.envios else 0 end;
  if v_envios + 1 > v_t.midia_envios_global_dia
     or (v_gratis and v_envios + 1 > v_t.midia_envios_gratuito_dia)
     or coalesce((select e.envios from sala_interno.midia_envios e where e.dia = v_hoje and e.conta = v_dono), 0) + 1
       > v_t.midia_envios_conta_dia then
    return 'Limite de Envios do Dia';
  end if;
  return null;
end $$;
revoke all on function sala_interno.midia_recusa(uuid, uuid, text, bigint) from public, anon, authenticated;

commit;

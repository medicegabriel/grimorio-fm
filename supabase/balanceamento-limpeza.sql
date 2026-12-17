-- Limpeza do Balanceamento 2 (2026-12-16). Cole SÓ DEPOIS de o painel 2 estar no ar: até lá o painel publicado
-- ainda chama o relatório antigo. Execute no SQL Editor como proprietário do projeto. Pode ser reaplicado.
begin;

drop function if exists public.balanceamento_relatorio(integer, integer, text, text, boolean);

commit;
notify pgrst, 'reload schema';

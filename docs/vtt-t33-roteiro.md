# T-33: roteiro do autor no projeto real (mídia da Sala no R2 e faxina da fila)

O PGlite já provou o SQL e o atendimento do Worker (113 casos). Este roteiro confere o que só existe no projeto real: o
bucket privado na Cloudflare, o Worker publicado, o JWT de verdade do Supabase, o gatilho de horário e a aba Rede.
Duas contas de teste: **A** (Mestre, criadora) e **B** (jogador). Uma terceira conta descartável, **Z**, só no passo 9.

## 0. O que precisa estar pronto

- O `salas.sql` aplicado (T-29) e o `sala-midia.sql` colado DUAS vezes, sem erro.
- Os ids das contas: `select id, email from auth.users where email in ('<A>', '<B>', '<Z>');`
- Um arquivo WebP pequeno de verdade e sem EXIF (`mapa.webp`) e um PNG qualquer (`foto.png`). O tamanho e o SHA-256 no PowerShell:
  `(Get-Item mapa.webp).Length` e `(Get-FileHash mapa.webp -Algorithm SHA256).Hash.ToLower()`.

## 1. Cloudflare: o bucket e o Worker

1. No painel da Cloudflare, R2: criar o bucket `sala-midia`. Em Settings, conferir: **Public Access desligado**,
   **r2.dev desligado** e **nenhum domínio próprio ligado ao bucket**. Isso é o que garante que só o Worker lê.
2. Na pasta do Worker (`cloudflare/sala-midia/`): trocar no `wrangler.toml` o `SUPABASE_URL` e o `ORIGENS` (os endereços
   do site, separados por vírgula), e então:
   - `npx wrangler login`
   - `npx wrangler secret put SUPABASE_ANON_KEY` (a chave anon do projeto)
   - gerar o segredo do Worker (roteiro no cabeçalho do `sala-midia.sql`) e `npx wrangler secret put SEGREDO_FAXINA`.
     Ele vale para a faxina e para cada envio: sem ele, o PUT responde 503
   - `npx wrangler deploy`. Anotar o endereço `https://sala-midia.<conta>.workers.dev` (abaixo, `$W`).
3. No SQL Editor: gravar o SHA-256 do segredo em `sala_interno.faxina_midia` e rodar as conferências do cabeçalho.

**Conferir:** `curl -i $W/m/qualquer` dá 404. `curl -i "$W/m/<uuid>/c1/p1/0.webp"` sem token dá 401. Nenhuma das
respostas traz `Access-Control-Allow-Origin` sem o cabeçalho Origin.

## 2. Ligar o modelo 2 só na janela de teste

```sql
update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true;
```
Desligar no fim (passo 10). Enquanto estiver ligado, Sala nova de qualquer pessoa nasce no modelo 2: fazer numa hora
sem uso.

## 3. Montar a Sala de teste (SQL Editor, agindo como cada conta)

Cada bloco roda como uma transação, trocando `<A>` e `<B>` pelos ids:

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', '<A>', 'role', 'authenticated', 'is_anonymous', false)::text, true);
select * from public.criar_sala('afty', 'abcd', 'Teste Mídia', 2);   -- anotar sala_id (<S>) e codigo (<COD>)
commit;
```
Ainda como A, num bloco igual: publicar o Encontro, gravar a cena e assumir o projetor.
```sql
select public.gravar_encontro('<S>', '{"opId":"L1","esperado":{"versao":0},"documento":{"status":"planejando","rodada":1,"ativoId":null,"combatentes":[{"id":"lobo","tipo":"criatura","nome":"Lobo","visao":"aberta","iniciativa":{"total":15,"mod":2}}],"regras":{"modo":"livre","excecoes":{}}}}'::jsonb);
select public.gravar_cena('<S>', 'g1', 'c1', 0, '{"grade":{"celulaPx":50},"pisos":[{"id":"p1","paredes":[],"portas":[]}]}'::jsonb, '[]'::jsonb);
select public.assumir_projetor('<S>', 'a1', 1);
```
Como B: `select * from public.entrar_na_sala('<COD>', 'abcd', 'jogador');` e
`select public.trazer_personagem('<S>', 'T1', 'pj1', null, 'Lia', '{"total":18,"mod":3,"manual":false}'::jsonb);`
Como A: `select public.colocar_token('<S>', 'k1', 'pj1', 'c1', 'p1', 100, 100, 0, false);`

## 4. Os tokens de cada aparelho

No aparelho de A, com o site aberto e logado: DevTools, Application, Local Storage, a chave `sb-<projeto>-auth-token`,
o campo `access_token` (vale 1 hora). Abaixo, `$TA`. O mesmo no aparelho de B, `$TB`. Não colar esses tokens em lugar
nenhum além do terminal.

## 5. O envio (só WebP, só registrado, só Mestre)

1. `curl -i -X PUT --data-binary @mapa.webp -H "Authorization: Bearer $TA" "$W/m/<S>/c1/p1/0.webp"` dá **403** (sem registro).
2. Como A no SQL Editor: `select public.registrar_midia('<S>', 'r0', '<sha do mapa.webp>', 'image/webp', <tamanho>, '<S>/c1/p1/0.webp', 512, 512);`
3. O mesmo PUT de 5.1 dá **201**. O PNG no mesmo caminho dá **415**. O PUT com `$TB` dá **403**.
4. No painel do R2: o objeto `<S>/c1/p1/0.webp` existe, com o tipo `image/webp`.
5. Cota: como A, `registrar_midia` de um caminho novo com `524289` bytes recusa com **Imagem Grande Demais** (512 KB por bloco, 2 MB por material). Os tetos estão em "Travas de custo do R2" no `docs/nuvem-supabase.md`.
6. **Tamanho real:** um material em WebP com quase 2 MB (`material-grande.webp`), registrado e subido como em 5.2 e 5.3
   no caminho `<S>/materiais/<sha dele>.webp`. Conferir o 201 e, em Workers, Logs, nenhum erro de limite de CPU (o Worker calcula o
   SHA-256 do corpo inteiro). Se der erro de CPU, o plano gratuito de Workers não basta: avisar no chat.
7. Um WebP com EXIF (uma foto de celular convertida mantendo os metadados) dá **415**. O `cwebp` tira os metadados por padrão.

## 6. A leitura no modo Estrito

1. `curl -i -H "Authorization: Bearer $TB" "$W/m/<S>/c1/p1/0.webp"` dá **403** (B ainda sem concessão). Com `$TA`, **200**.
2. Primeiro, como postgres (fora do bloco de identidade, que não lê `sala_interno`), anotar os dois números:
   `select versao from sala_interno.canonico where sala_id = '<S>';` (`<versão>`) e
   `select epoca_vista from public.sala_membros where sala_id = '<S>' and conta = '<B>';` (`<época>`).
   Depois, no bloco com a identidade de A (como no passo 3), conceder o bloco 0 a B:
```sql
select public.gravar_vistas('<S>', 'a1', <versão>,
  '[{"conta":"<B>","cenaId":"c1","piso":"p1","epoca":<época>,"area":{"poligono":[[0,0],[500,0],[500,500]]},"tokens":[{"combatenteId":"pj1","x":100,"y":100,"elevacao":0,"nome":"Lia","barra":"inteira","retrato":null}],"blocos":[0]}]'::jsonb);
```
3. O GET de B dá **200**, com `Cache-Control: private, no-store`. O bloco 1 (`.../1.webp`) dá **403** para B.
4. **Revogação:** repetir 6.2 (relendo a versão) com `"blocos":[]`. O GET de B, com o MESMO `$TB`, dá **403** na hora.
5. **Membro removido:** conceder de novo, então como A `select public.remover_membro('<S>', '<B>');`. O GET de B dá **403**.
6. **Bucket fechado:** no painel do bucket, Settings, de novo: Public Access desligado, nenhum endereço `pub-....r2.dev`
   e nenhum domínio próprio. Se algum endereço `pub-....r2.dev` chegou a aparecer, abrir `<ele>/<S>/c1/p1/0.webp`: recusa.
   (O endereço `<conta>.r2.cloudflarestorage.com` é a API S3, que recusa todo pedido sem assinatura: não prova nada.)

## 7. A aba Rede (depois que a T-32 ligar a tela, com dois aparelhos)

Em cada aparelho, DevTools, Network, filtro pelo endereço do Worker:
- Todo pedido leva o token só no cabeçalho `Authorization`. Nenhum endereço tem `token=` nem `access_token`.
- Toda resposta tem `Cache-Control: private, no-store` e `Access-Control-Allow-Origin` igual ao endereço do site.
- No aparelho de B: só aparecem pedidos dos blocos concedidos e do próprio caminho `vistas/<B>/`. Nenhum `200` de bloco
  que A não concedeu, nenhum de `vistas/<A ou outra conta>/` e nenhum retrato de token escondido.
- Esconder no Mapa um token com retrato: o próximo pedido do retrato no aparelho de B dá 403.

## 8. A faxina depois da recuperação

1. Como A: `select public.fechar_sala('<S>');`. Conferir no R2: o objeto continua (Fechar não apaga).
2. Como A: `select public.recuperar_encontro('<S>');` e `select public.confirmar_recuperacao('<S>');`
3. `select id, caminho, tipo, motivo, feito_em from sala_interno.fila_apagar_midia where sala_id = '<S>';` mostra só
   o prefixo `<S>/`, com `feito_em` vazio.
4. Fechar o site nos dois aparelhos. Esperar até 25 minutos (a entrada nova espera 10, e depois vem o gatilho do Worker; em Workers, Logs, aparece a rodada).
5. **Conferir:** no R2, nada com o prefixo `<S>/`. Na fila, `feito_em` preenchido. O GET de A dá **404**.
   Entrada que falhou aparece em `select * from sala_interno.fila_midia_tentativas;` com o erro.

## 9. A Sala abandonada, sem o criador

1. Com a conta Z: montar uma Sala como no passo 3 e subir um WebP como no passo 5. Sair do site.
2. Simular a janela, no SQL Editor:
```sql
update public.salas set status = 'fechada', fechada_em = now() - interval '15 days', fechada_por = 'parada' where id = '<S de Z>';
select sala_interno.varrer(true);
```
3. **Conferir:** a Sala sumiu de `public.salas`, e a fila tem o prefixo dela com o motivo `janela`.
4. Esperar o gatilho. No R2, nada com o prefixo. Z nunca voltou ao site.
5. Opcional, a conta apagada: com outra Sala de Z aberta e com arquivo, apagar a conta Z em Authentication, Users. A fila
   recebe a Sala dela (o gatilho `salas_midia_antes_de_apagar`) e o gatilho do Worker apaga.

## 10. Desligar

```sql
update sala_interno.tetos set modelo_maximo_salas_novas = 1, vtt_mapa = false;
```
Salas de teste do modelo 2 abertas continuam até fechar. Fechar as de A pelo passo 8.

## O que dizer no chat

Para cada passo, ok ou o que apareceu. O 6.4, o 6.5, o 7 e o 9.4 fecham o aceite que o PGlite não alcança.

## Textos propostos para quem publicar a etapa

Antes de ligar o mapa na Sala (T-52), fora da lista da T-33:

- `public/privacidade.html`: já atualizada em 2026-12-09 (a Cloudflare, as imagens do mapa e o prazo de exclusão).
- `docs/nuvem-supabase.md`: um parágrafo sobre o Worker (`cloudflare/sala-midia/`), o segredo da faxina e a fila, a
  partir do cabeçalho de `supabase/sala-midia.sql`.

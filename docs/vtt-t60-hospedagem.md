# VTT, T-60: hospedagem medida e gatilhos (2026-12-22)

Refaz a seção 4.10 do plano na arquitetura de D-04 (Supabase, Cloudflare R2 e Worker, WebP, 40 MB por Sala).
Medidores: `asserts/medicao/hospedagem-rp1.mjs` (exportações reais A e B do RP-1, codificador WebP do Chrome, `projetarVista`
e `mascarasDosBlocos` de verdade, 5 jogadores com 40 movimentos cada por piso, mais 1 espectador) e
`asserts/medicao/tempo-real.mjs` (ver `docs/vtt-t36-medicao.md`). Nada foi medido em produção.

**Leia antes:** os mapas do RP-1 são salas de teste quase lisas. A coluna "denso" é ruído sintético pintado sobre eles, um
limite superior. Um mapa de verdade fica entre as duas. As exportações têm 4800 px e a Sala as leva a **2400 px** (o nível
é a metade, não 4096). O teto de 4096 px foi medido levando a imagem a 4096.

## Mídia por piso

| Caso | Blocos inteiros | Com as bordas do Estrito (teto) | bits por pixel | Pisos que cabem em 40 MB |
|---|---|---|---|---|
| RP-1, 2400 px | 0,16 a 0,27 MB | até 0,55 MB | 0,23 a 0,39 | 73 |
| RP-1, 4096 px | 0,39 a 0,63 MB | até 1,04 MB | 0,20 a 0,32 | 38 |
| Denso, 2400 px | 2,23 a 2,25 MB | até 6,19 MB | 3,25 | 6 |
| Denso, 4096 px | 4,03 a 4,08 MB | até 9,07 MB | 2,02 | 4 |

Plano previa de 2,1 a 6,3 MB por piso de 4096 px. Com 3 bits por pixel (6,3 MB de blocos) o teto do Estrito ficaria perto
de 14 MB por piso, por extrapolação.

**Estrito contra Padrão**, por piso e por sessão:

| | RP-1 2400 | Denso 4096 |
|---|---|---|
| Envios (classe A) | 172 a 707 | 224 a 975 |
| Enviado pelo Mestre | 3,5 a 5,5 MB | 13 a 34 MB |
| Bordas guardadas no fim | 0,14 a 0,25 MB | 0,4 a 1,5 MB |
| Baixado, Estrito | 4,2 a 6,9 MB | 37 a 55 MB |
| Baixado, Padrão | 1,0 a 1,6 MB | 24 MB |
| Recorte no aparelho do Mestre | 16 a 22 ms por envio | 20 a 27 ms |

O caminho da borda é fixo, então o arquivo novo vai por cima e a cota não acumula por máscara.

## A troca de mapa enche a Sala? (pergunta da saída B)

Os blocos inteiros de cada cena aberta ficam até a Sala fechar. **Com mapas como os do RP-1, não** (de 19 a 80 trocas).
**Com mapa denso de 4096 px, sim:** 4 pisos de cena no Estrito (no teto), cerca de 9 no Padrão. Depois disso a borda vai
sem arte e a cena nova não sobe.

## Banco, mensagens e saída do Supabase, por sessão de 3 horas

| Item | Valor | Origem |
|---|---|---|
| Mensagens | 39.899 (35.381 por cliente; 28.629 simulando os quatro cortes da T-36) | medido |
| Saída pelas ações e releituras a cada 45 s | cerca de 82 MB | estimado sobre a Sala medida |
| Saída pelas fichas (150 KB cada, entradas e recargas) | cerca de 10 MB | estimativa |
| Ficha inteira no tempo real | não viaja em mudança de Vida: ficha e sessão são linhas separadas de `sala_fichas`, só a da sessão muda | lido em `salas.sql` |
| Banco por Sala aberta | 136 KB medidos com fichas vazias (piso). Vale o 1 a 2 MB do plano | plano |
| Cena no banco | 4,7 e 5,8 mil caracteres (A e B), longe do teto de 1,2 milhão | medido |
| Conexões | 8 | plano |

## Cloudflare, por sessão (2 pisos jogados)

| Item | Valor |
|---|---|
| Pedidos ao Worker, com o OPTIONS de cada endereço | de 6 a 9 mil |
| Chamadas do Worker ao Supabase | uma por download, uma por envio |
| R2 classe A | até 2 mil |
| R2 classe B | até 3 mil |
| Faxina | 96 execuções e chamadas por dia, fixas, 1 dos 5 crons do Free |

O Worker responde `private, no-store` e a tela guarda os blocos só na memória. A premissa do plano ("nas sessões
seguintes não baixa de novo") **não vale**: cada recarga baixa tudo outra vez. A saída do R2 é grátis, então pesa nos
pedidos do Worker e nos dados móveis do jogador.

## Preços (lidos em 2026-12-22)

| Serviço | Grátis | Pago |
|---|---|---|
| Supabase | 500 MB de banco, 5 GB de saída, 2 milhões de mensagens, 200 conexões, 100 msg/s, pausa após 1 semana parado | Pro US$ 25: 8 GB, 250 GB, 5 milhões (depois US$ 2,50 por milhão), 500 conexões (depois US$ 10 por mil), 2.500 msg/s |
| R2 | 10 GB, 1 milhão classe A, 10 milhões classe B, saída grátis | US$ 0,015 por GB por mês. US$ 0,0185 para quem assinar de 2027-01-01 em diante (quem assinar antes passa a 0,0185 em 2027-03-15), A US$ 4,50 e B US$ 0,36 por milhão |
| Workers | 100 mil pedidos por dia, 10 ms de CPU | US$ 5: 10 milhões por mês, depois US$ 0,30 por milhão |

Fontes: https://supabase.com/pricing , https://supabase.com/docs/guides/realtime/limits ,
https://developers.cloudflare.com/r2/pricing/ , https://developers.cloudflare.com/workers/platform/pricing/ ,
https://developers.cloudflare.com/workers/platform/limits/ .

## Capacidade no Pro (D-04) e no grátis da Cloudflare

| Limite | Incluído | Capacidade |
|---|---|---|
| Supabase, mensagens por segundo | 2.500 | cerca de 14 Salas em pico no mesmo segundo (168 cada) |
| Supabase, mensagens por mês | 5 milhões | cerca de 125 sessões. **É o primeiro teto** |
| Supabase, conexões no pico | 500 | 62 Salas ao mesmo tempo |
| Supabase, saída | 250 GB | cerca de 2.700 sessões, sem contar o resto do site |
| Supabase, banco | 8 GB | milhares de Salas abertas a 1 ou 2 MB |
| Worker, grátis | 100 mil pedidos por dia | cerca de 11 sessões por dia |
| R2, grátis | 10 GB | 250 Salas com a cota de 40 MB cheia, milhares com mapas lisos |
| R2 classe A, grátis | 1 milhão por mês | cerca de 500 sessões por mês |

**Teto de gasto do Pro:** vem ligado. Passados os 5 milhões de mensagens, o Realtime é bloqueado até o ciclo seguinte
(https://supabase.com/docs/guides/platform/cost-control; a página das mensagens fala em aviso e tolerância antes). Ele
também cobre conexões, saída e disco. Só há cobrança com o teto desligado: mensagens em pacotes de 1 milhão (US$ 2,50),
conexões a US$ 10 por mil.

Até a assinatura, a organização segue no Free (2 milhões de mensagens, 200 conexões, 100 por segundo, 5 GB de saída,
500 MB de banco), e o dano em área pode passar dos 100 por segundo.

## Gatilhos (70% do incluído, o autor confere no painel)

| Onde olhar | Medida | Gatilho | Ação |
|---|---|---|---|
| Supabase, Reports, Realtime | pico de mensagens por segundo | 1.750 | aplicar os cortes da T-36 ou pedir aumento de limite |
| Supabase, Usage | mensagens no mês | 3,5 milhões | decidir: desligar o teto de gasto (paga) ou aceitar o bloqueio |
| Supabase, Usage | conexões no pico | 350 | a mesma decisão |
| Supabase, Usage | saída no mês | 175 GB | a mesma decisão |
| Supabase, Usage | banco, contando a nuvem pessoal | 5,6 GB | limpar Salas encerradas ou pagar o disco |
| Cloudflare, R2 | armazenamento | 7 GB | aceitar a cobrança por GB |
| Cloudflare, R2 | classe A e classe B no mês | 700 mil e 7 milhões | aceitar a cobrança |
| Cloudflare, Workers | pedidos num dia | 70 mil | Workers Paid |
| Cloudflare, Workers | erros de CPU excedida | qualquer um | Workers Paid |

## Roteiro numa Sala de teste (o autor roda)

Provado aqui: tamanhos, contagem de envios e a cota por caminho (a prova do banco é `supabase/prova-midia-pglite.mjs`).
Espera este roteiro: bucket, Worker publicado, CPU do Worker e o que sai de fato na rede.

1. Antes: `docs/vtt-t33-roteiro.md` (bucket, Worker, `sala-midia.sql`). Anote no painel o uso de R2, Workers e Supabase.
2. Abra uma Sala com o mapa B, com Mestre, 1 jogador e 1 jogador em celular. Jogue 15 minutos, andando pelas bordas.
3. SQL: `select s.codigo, count(*), sum(m.bytes) from public.sala_midia m join public.salas s on s.id = m.sala_id group by 1;`
   Com 2 pisos a 2400 px, esperado perto de 0,8 MB.
4. No jogador: F12, Rede, filtro `/m/`. Cada bloco vem como 200 `image/webp`. Recarregue e confira que baixa de novo.
5. No Mestre: os PUT dão 201. Abra o mesmo bloco de borda com a conta de outro jogador: 403.
6. Cloudflare, Workers, Métricas: pedidos e tempo de CPU (P99 abaixo de 10 ms no Free). R2: operações A e B.
7. Supabase, Usage: quanto subiram saída e banco.
8. Repita com o seu mapa mais detalhado e compare os bytes com a tabela de mídia por piso.

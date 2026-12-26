# VTT, T-36: orçamento de tempo real (medição de 2026-12-22)

**A meta que vale (autor, 2026-12-22, T1 de `docs/vtt-tempo-real-plano.md`), numa Sala de 8 pessoas:** até 30 mensagens em
1 s numa ação isolada, até 60 com várias pessoas agindo juntas, média de até 12 por ação e até 21.000 numa sessão de 3 horas.
O redesenho que chega nela só começa quando aparecer um dos sinais da parte 7 daquele plano.

**Veredito: reprovado, e aceito até lá.** O aceite desta medição era o antigo, do plano do VTT: até 30 mensagens por segundo
por Sala nos picos e até 10.000 numa sessão de 3 horas. Os números abaixo também não passam na meta que vale.
A medição deu **pico de 168 em 1 s** e **39.899 mensagens** na sessão simulada. No site o Registro grava em fila, uma
operação por alvo depois do lance, e a simulação põe tudo no mesmo instante: o pico do dano em área fica **entre 92 e
168**, conforme a rede.

Há duas contagens. A da tabela soma uma mensagem por escuta. A regra oficial fala em cliente que escuta: contando uma vez
por aparelho são **35.381** na sessão e pico **156**. As duas reprovam.

Contador: `asserts/medicao/tempo-real.mjs` (PGlite, `salas.sql` e módulos da Sala de verdade, projetor com a máscara do
Estrito, recorte e Worker de mentira). Regra de contagem lida em 2026-12-22 em
https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages . `node asserts/medicao/tempo-real.mjs <dist>
corte1` repete com o corte 1 e prova finalizar e reabrir. Limites em
https://supabase.com/docs/guides/realtime/limits e https://supabase.com/pricing .

## Sala medida

8 pessoas (2 Mestres, 5 jogadores, 1 espectador), 9 tokens, um piso com parede e porta, todos do mesmo lado (pior caso de
visão individual).

| Ação | Mensagens por vez | Pico em 1 s | Com os cortes propostos | Pico com os cortes |
|---|---|---|---|---|
| Entrada de um jogador | 74 | 81 | 54 | 61 |
| Mestre move uma criatura | 12 | 12 | 10 | 10 |
| Mestre move um personagem (área muda) | 43 | 35 | 18 | 18 |
| Jogador move o próprio token | 25 | 21 | 15 | 12 |
| Começar o combate | 34 | 34 | 26 | 26 |
| Próximo Turno | 37 | 41 | 26 | 29 |
| Jogador muda a própria Vida | 14 | 19 | 12 | 17 |
| Dano em área em 8 alvos (com 8 linhas no Registro) | 156 | 168 | 128 | 140 |
| Dano em um alvo só (com o Registro) | 12 | 12 | 6 | 6 |
| Rolagem no Registro | 11 | 11 | 9 | 9 |
| Mensagem no Chat | 16 | 16 | 14 | 14 |
| Abrir ou fechar porta | 52 | 46 | 18 | 12 |
| Ping de um jogador | 13 | 13 | 13 | 13 |
| Sala parada por 60 s | 0 | 0 | 0 | 0 |
| Rajada (2 movimentos, 1 rolagem, virada de rodada) | 83 | 69 | 59 | 55 |

Os picos da Entrada e da Rajada são limites superiores: o relógio simulado põe escritas seguidas no mesmo instante. A
abertura da Sala soma 373 mensagens (sem pico medido). O mandato do projetor (a cada 4 s) não gera mensagem. O ping é
repassado só por quem projeta. O arrasto ao vivo **não existe no código**: pela conta do plano seriam 28 por segundo por
token arrastado, sem medição.

## Sessão de 3 horas (premissas)

8 entradas, 3 combates, 320 turnos, 160 movimentos de criatura, 40 de personagem pelo Mestre, 240 de jogador, 150 mudanças
de Vida, 30 danos em área, 90 danos em um alvo só, 500 rolagens, 60 mensagens, 30 portas, 120 pings (1.751 ações) e Presence por hipótese (216, a
documentação não diz a regra). Total **39.899**, média 23 por ação, cabem 438 ações em 10.000.

## Cortes para a T-68

As colunas "com os cortes propostos" acima somam os quatro e são **simulação no contador** (39.899 para 28.629, pico 168
para 140). Só o corte 1 foi aplicado ao SQL, em memória.

| Corte | Estado | Efeito |
|---|---|---|
| 1. `finalizado_em` sem UPDATE vazio | **testado** em PGlite: lance comum publica 1 linha, finalizar e reabrir 2, campos certos, sem falha | 39.899 para 38.095, pico 168 para 164 |
| 2. Uma escuta por tabela em cada aparelho | simulado | o projetor repete `sala_encontro`, `sala_cenas`, `sala_tokens`, `sala_nevoa`, `sala_membros` e `sala_resumos` no aparelho do Mestre |
| 3. Mestre sem `sala_operacoes_publicas` | simulado, **não aplicar assim** | o Mestre usa as públicas no Registro e no registro guardado ao encerrar (`sala-telas.js`, `linhasDoRegistro`; `sala-fechamento.js`, `registroParaGuardar` e `logDoRegistro`). Precisaria reler por REST antes de guardar |
| 4. Mestre sem escutar `sala_midia` | simulado, **precisa de outro sinal** | `sala-vtt.js` usa o aviso para tentar de novo a imagem que ainda não tinha chegado (co-Mestre). A máscara lê a tabela por REST e não depende |

Corte 1, em `supabase/salas.sql`, `aplicar_documento`, no `update` do `finalizado_em`, trocar `where e.sala_id = p_sala;` por:

```sql
where e.sala_id = p_sala
  and (e.finalizado_em, e.finalizado_por, e.encerrar_pendente) is distinct from (case when v_status = 'finalizado' then coalesce(e.finalizado_em, now()) end, case when v_status = 'finalizado' then coalesce(e.finalizado_por, 'lance') end, false);
```

Nenhum corte chega ao aceite: o dano em área e a entrada dependem de uma linha por combatente entregue a cada pessoa.
A outra saída é trocar as `postgres_changes` por um aviso só por ação (Broadcast) e releitura. Estimativa, não medida:
perto de 9 mensagens por ação, 16 mil na sessão, **que ainda reprova os 10.000**. O pico só fica abaixo de 30 se o dano
em área (hoje um lance, 8 `publicar_resumo` e 8 `gravar_operacao`) virar um aviso só. Com um aviso por chamada seriam
17 x 9 = 153.

## O que o Pro permite (D-04)

| | Incluído no Pro (US$ 25 por mês) | Com a Sala medida |
|---|---|---|
| Mensagens por segundo, no projeto inteiro | 2.500 | cerca de 14 Salas em pico no mesmo segundo |
| Mensagens por mês | 5 milhões | cerca de 125 sessões (141 pela contagem por cliente) |
| Conexões no pico | 500 | 62 Salas ao mesmo tempo |

O Pro vem com o **teto de gasto ligado**. A página do teto
(https://supabase.com/docs/guides/platform/cost-control) diz que, passados os 5 milhões, o Realtime é bloqueado até o ciclo
seguinte. A página das mensagens fala em aviso por e-mail e prazo de tolerância antes das restrições. Só há cobrança, em
vez de bloqueio, com o teto **desligado**: US$ 2,50 por pacote de 1 milhão (pacote começado é cobrado inteiro), cerca de
25 sessões por pacote.

Enquanto a organização estiver no Free, o limite é 100 mensagens por segundo: o dano em área pode passar dele.

## Roteiro no projeto real (o autor roda, numa Sala de teste)

Provado aqui: quantidade de linhas publicadas por ação e quem pode ler cada uma. Espera este roteiro: o que o Realtime
de verdade entrega e como o Supabase conta.

Preparo: o mesmo da seção "PREPARO" de `supabase/prova-projetor-pglite.mjs`, com 3 navegadores (Mestre, jogador,
co-Mestre) e o mapa importado.

1. No painel do Supabase, Reports, Realtime: anote o total de mensagens.
2. Em cada aparelho: F12, aba Rede, filtro WS, depois recarregue (o socket precisa nascer com a aba aberta).
3. Faça, anotando a hora de cada uma: 5 Próximo Turno, 5 movimentos do Mestre, 5 do jogador, 1 dano em área em 8 alvos,
   5 rolagens, 1 dano em um alvo só, abrir e fechar a porta 2 vezes, 3 pings.
4. Em cada aparelho, clique com o direito na lista, Salvar tudo como HAR com conteúdo. Salve fora do repositório (o HAR
   carrega o seu token: apague depois). Conte sem as batidas:
   `node -e "const h=require(process.argv[1]);let n=0;const s={};for(const e of h.log.entries)for(const m of e._webSocketMessages||[]){if(m.type!=='receive'||/phoenix|heartbeat|phx_reply|system/.test(m.data))continue;n++;const k=Math.floor(m.time);s[k]=(s[k]||0)+1}console.log('recebidas',n,'pico em 1 s',Math.max(0,...Object.values(s)))" C:/caminho/aparelho.har`
5. Some os três aparelhos e compare com a tabela (a Sala medida tem 8 pessoas, com 3 o esperado é bem menor). Confira no
   painel o quanto o total subiu.
6. Aba Rede do jogador: nenhuma mensagem traz nome ou posição de criatura Oculta.

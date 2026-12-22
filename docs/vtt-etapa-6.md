# VTT dos Encontros, etapa 6

Registro de 15/12/2026, atualizado em 20/12/2026.

| Tarefa | Evidência | Falta para o aceite |
| --- | --- | --- |
| T-04, T-05, T-63 | A lista apaga e duplica pela guarda do VTT. A cena compartilhada e a chave original são preservadas. A fusão de remoções passa nas duas ordens e a recolocação posterior vence. Guarda SQL com 268 asserts. | |
| T-14 | Arrastar, soltar, medir, gravar trilha e desfazer no Chrome. PGlite confirma custo e elevação no aceite pelo co-Mestre. O pedido de Ataque de Oportunidade fica no Registro após o movimento, e Desengajar impede o pedido. 97 asserts de movimento e 2 casos Playwright de reação aprovados. | T-32: pedido, aprovação e Desfazer no mapa da Sala. T-42: fluxo da reação pela automação. Provas manuais na revisão final. |
| T-17 | Visão, névoa, memória e Revelar ao Ser Visto ligados no Encontro, com geometria exata e a semente 5070 verificada. O cache por parte da cena reduz o custo depois de editar névoa ou reabrir uma porta. As três corridas de 16/12 cumprem os critérios do V1 no benchmark oficial. Prévia individual e compartilhada medidas ao mover tokens e após editar parede, porta, luz e névoa. | Integração da Sala e Android físico. Lote aceito pelo autor na Onda 7. |
| T-18 | Seletor de piso, Regiões, troca de cena e passagens Desligado, Sugerir e Automático, com configuração persistente e pausa das automações. 66 asserts de pisos e 4 casos Playwright aprovados. | T-32/T-55: prova na Sala com Mestre e dois jogadores em pisos diferentes, nos dois modos de visão. |
| T-21 | Os dois avisos de pisos incompatíveis foram conferidos nas duas cenas, sem gravação na prévia. | Conferência manual de RP-1 na revisão final. |
| T-22 | Prévia UVTT real em 375 px. Cenas Salvas, Procurar Arquivo, seletor de piso e leitores ligados. 27 asserts da prévia e 18 casos Playwright de importação, incluindo avisos, reposição de mídia e pacote com Encontro. | Revisão manual e ajustes de design pelo autor. |
| T-23 | RP-1: Foundry Legacy com imagem separada e Foundry V14 com imagem embutida em `levels[0].background.src`. 80 asserts de Foundry e importações reais no Chrome aprovados. Mapa B Universal também passou com dois pisos ordenados e aviso de passagens ausentes. | Conferência manual da matriz RP-1 pelo autor na revisão final. |
| T-26 | Mapa A exportado pela interface. Ida e volta do Grimório verifica escala e origem fracionária. O script Roll20 0.1.13 em ambiente local importou 14 linhas, 3 portais e 4 luzes. | |
| T-35 | A Visão Compacta do modelo 2 consome o resumo autorizado dos marcadores. As provas locais cobrem os quatro modos. | Marcadores autorizados no mapa e duas contas com atualização de Vida e perda de acesso por Realtime. |
| T-39 | Seleção pelo gabarito e Aplicar alimentam a barra de grupo no Chrome. O autor confirmou qualquer quadrado atingido. | |
| T-51 | Mapa, recuperação e nuvem consultam a mesma chave `dev_vtt`. Evidências V1 a V7 abaixo. | Portões de liberação que ainda dependem dos roteiros reais e do aparelho. |
| T-58 | 126 asserts no modo estrito sob demanda. Duas abas reais preservam e sincronizam a chave. | Cache autorizado e reversão com a Sala modelo 2 aberta, após T-32 e T-56. |
| T-66 | Avisos na lista. A recuperação legada pula o criador do modelo 2. PGlite confirma co-Mestre com criador ausente, mídia recuperada, reabertura e um único Encerrar. | Duas contas reais com Worker e R2, e produtor de blocos da T-32. |
| T-67 | 0.19.5 publicada em um push separado. O candidato compilou isoladamente e passou 110 asserts do co-Mestre com PGlite. | A prova real de V3 foi adiada até o autor indicar o ambiente de teste. |

O piso T-67 corresponde ao [commit 4afb3d5](https://github.com/medicegabriel/grimorio-fm/commit/4afb3d53211d41ff47b8f4680db973c885b02d3e), cujo [deploy de produção](https://vercel.com/medicegabriels-projects/grimorio-fm/3ZiJLCYVzSoTB9xoUhRu2GnqortV) está pronto e associado a fichafm.com.br. O Supabase confirmou teto 1, mapa desligado, cliente mínimo 0 e zero Salas modelo 2 abertas.

No roteiro de reversão, desligar `vtt_mapa`, retornar o teto de Salas novas a 1 e confirmar a Visão Compacta. Enquanto uma Sala modelo 2 estiver aberta, reverter o site no máximo até 0.19.5. O piso de armazenamento T-62 continua valendo.

O leitor externo foi executado localmente, com objetos do Roll20 simulados. A prova comparou a posição da luz com a grade e a origem do arquivo exportado. [UniversalVTTImporter 0.1.13](https://github.com/Roll20/roll20-api-scripts/blob/master/UniversalVTTImporter/0.1.13/UniversalVTTImporter.js).

## Verificações locais

- Playwright com o build isolado e a nuvem desligada. Passaram os 30 casos de duas abas, arrasto, Desfazer, seleção do gabarito, importação, exportação e as cinco rotas das quatro listas.
- PGlite. Guarda da nuvem com 268 asserts, SQL do VTT com 465, mídia com 113, recuperação com 88 e candidato T-67 com 110.
- Suíte completa com 416 de 421 arquivos aprovados. As falhas preexistentes continuam em `t-especialista-estilo`, `t-guarda`, `t-reconciliacao-g00`, `t-revisao-g00` e `t-sistema`. Os diagnósticos de inventário do VTT foram resolvidos. No G00 restam os módulos da Ficha e do Slime já apontados antes desta etapa.

## Benchmark de visão no desktop

Worker do build isolado (`asserts/playwright/vtt-visao-desktop.mjs`), Chrome 159 no Windows, 12 núcleos. Cena da T-08 com 2.000 paredes, 20 luzes, névoa com 12 passos e oito observadores calculados separadamente. Cada execução aqueceu seis ciclos e mediu os 20 seguintes. Metas do desktop: P95 de um token até 8 ms e P95 de ida e volta do ciclo até 30 ms.

O roteiro escolhia o primeiro `visao-worker-*` da pasta, e o build tem dois: o pedaço que a tela importa e o Worker que o Encontro abre. A primeira tabela da etapa (3,6, 14,6 e 6,7 ms por token) mediu o pedaço. Desde 15/12 o roteiro mede o arquivo chamado por `new Worker(new URL(...))` e diz qual mediu.

Otimização da T-17, três corridas de cada build alternadas na mesma máquina. Mediana dos três P95, com a faixa entre parênteses, em ms.

| Cena | Build | Token P50 | Token P95 | Ciclo no Worker P95 | Ida e volta P50 | Ida e volta P95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Referência, escuro | antes | 2,2 | 2,8 (2,7 a 2,8) | 19,9 (19,4 a 20,6) | 19,7 | 22,1 (21,9 a 22,7) |
| Referência, escuro | depois | 1,4 | 1,7 (1,7 a 1,9) | 12,3 (12,1 a 13,3) | 12,4 | 13,7 (13,5 a 14,9) |
| Mapa aberto, escuro | antes | 10,3 | 13,0 (12,3 a 13,4) | 85,6 (83,3 a 87,7) | 81,9 | 91,9 (90,3 a 92,1) |
| Mapa aberto, escuro | depois | 5,3 | 7,1 (6,9 a 7,2) | 44,6 (44,5 a 45,2) | 45,0 | 49,5 (48,7 a 50,5) |
| Mapa aberto, claro | antes | 4,3 | 5,7 (5,3 a 6,3) | 38,5 (36,9 a 40,7) | 37,2 | 42,5 (42,1 a 45,7) |
| Mapa aberto, claro | depois | 2,4 | 2,8 (2,8 a 2,8) | 19,9 (19,7 a 20,0) | 22,5 | 23,2 (22,9 a 23,4) |

A referência e o mapa aberto claro cumprem as duas metas em todas as corridas. O mapa aberto escuro cumpre a de um token (7,2 ms no pior P95) e fica em 49,5 ms de ida e volta, acima dos 30 ms, e segue bloqueando V1.

O que mudou no Worker, todo com saída idêntica à anterior (comparação byte a byte em 5.478 casos, com as três cenas, memória encadeada, grupos, `vistosPor` e 300 cenas aleatórias com porta, luz, névoa, grade, ambiente, parede, piso, sentidos e escuridão mágica mudando entre os olhares):

- A geometria das luzes fixas é preparada uma vez por união guardada: cada aresta sabe se está longe das demais do próprio conjunto. No arranjo, a aresta que também fica longe dos outros conjuntos não é cortada e seus trechos são classificados por um pedaço só.
- O corte põe cada aresta só nos baldes do próprio traço, pula o par já visto e o corte na ponta, e guarda os cortes em listas tipadas. Os pixels quentes usam um mapa só.
- Os testes de pertinência usam faixas compactas em vetores tipados, nascem sob demanda e avaliam os dois lados de um pedaço de uma vez.
- O encadeamento dos anéis usa chaves numéricas e vetores no lugar de cadeias de texto.
- O polígono de visão ordena os raios por radix e guarda os deltas das paredes no índice.
- O cartão de cada forma tem caixa por anel e blocos de 16 vértices nos anéis grandes. As luzes guardam a forma e o arredondamento para o desenho.

Gargalo restante no mapa aberto escuro, por token no Node (cerca de 5,5 ms): polígono de visão com cerca de 1 ms, corte do arranjo com 1,6 ms (as arestas do polígono do observador e as das luzes perto dele), classificação com 0,9 ms, encadeamento com 0,45 ms e o resto da montagem perto de 1 ms. No navegador, cada mensagem soma mais 0,5 ms de cópia e coleta, cerca de 5 ms no ciclo de oito. Fechar os 30 ms pede cortar quase metade do cálculo, por exemplo reaproveitar o arranjo entre observadores próximos ou repartir os oito pedidos entre dois Workers.

### Segunda rodada da T-17 (15/12)

Arquivos medidos, cada um achado pela chamada `new Worker(new URL(...))` do próprio build isolado: `visao-worker-DY7s5-9a.js` (patch da primeira rodada, o controle) e `visao-worker-CLP5EVqX.js` (esta rodada). Oito corridas de cada, alternadas (de 1 a 4 começando pelo controle, de 5 a 8 pelo patch), mesma máquina, HeadlessChrome 159, 12 núcleos. Mesmo roteiro, cena, semente 4108, névoa, candidatos, oito trajetórias, seis aquecimentos e 20 ciclos medidos. Mediana das oito corridas, com a faixa entre parênteses, em ms.

| Cena | Build | Token P50 | Token P95 | Soma no Worker P50 | Soma no Worker P95 | Ida e volta P50 | Ida e volta P95 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Referência, escuro | controle | 1,4 (1,4 a 1,4) | 1,8 (1,7 a 1,8) | 11,1 (10,8 a 11,4) | 12,7 (12,3 a 13,3) | 12,5 (12,3 a 13,1) | 14,2 (13,8 a 14,7) |
| Referência, escuro | patch | 1,4 (1,3 a 1,4) | 1,7 (1,6 a 1,7) | 10,7 (10,3 a 11,2) | 12,2 (11,5 a 12,7) | 12,1 (11,9 a 12,5) | 13,8 (13,2 a 14,3) |
| Mapa aberto, escuro | controle | 5,3 (5,2 a 5,6) | 7,2 (6,7 a 7,8) | 41,3 (40,3 a 43,5) | 45,2 (44,5 a 50,5) | 45,5 (44,7 a 48,0) | 49,8 (48,7 a 56,0) |
| Mapa aberto, escuro | patch | 5,0 (4,8 a 5,4) | 6,5 (6,2 a 7,8) | 39,1 (38,3 a 42,2) | 41,8 (40,2 a 53,2) | 43,5 (42,2 a 46,6) | 46,2 (44,7 a 58,4) |
| Mapa aberto, claro | controle | 2,4 (2,4 a 2,5) | 2,8 (2,8 a 2,9) | 19,0 (18,9 a 19,2) | 19,8 (19,7 a 20,5) | 22,4 (22,2 a 22,7) | 23,2 (22,8 a 24,0) |
| Mapa aberto, claro | patch | 2,3 (2,3 a 2,7) | 2,7 (2,6 a 4,0) | 18,3 (18,0 a 21,7) | 18,8 (18,5 a 28,9) | 21,6 (21,3 a 25,3) | 22,3 (21,9 a 34,4) |

Metas, corrida a corrida:

- Referência: as duas metas nas oito corridas de cada build.
- Mapa aberto escuro: a meta de um token passa nas 16 corridas (pior P95 de 7,8 ms). A de ida e volta falha em todas, com 46,2 ms de mediana no patch. **V1 segue pendente.**
- Mapa aberto claro: o controle cumpre as duas metas nas oito. O patch cumpre a de um token nas oito e a de ida e volta em seis: as corridas 2 e 3 deram 31,0 e 34,4 ms. As duas caíram numa mesma janela de interferência da máquina, em que a corrida 3 do patch e a 4 do controle também saltaram no mapa aberto escuro (58,4 e 56,0 ms, contra 44,7 a 47,5 e 48,7 a 51,2 nas demais). Nas corridas 5 a 8 o patch ficou entre 21,9 e 22,3 ms, contra 22,8 a 23,3 do controle. No Node, com 200 rodadas, o patch faz menos coletas de lixo que o controle (171 contra 212 coletas curtas no mapa aberto claro, 65 contra 72 ms somados, maior pausa igual). A cauda por token também é mais leve no patch: 300 blocos alternados no Node, três repetições, P95 de 2,93 a 2,99 ms contra 3,36 a 3,41 e P99 de 3,82 a 4,30 contra 4,31 a 4,42. A tabela de pontos nasce com o dobro do teto de pontos distintos e não cresce no meio da chamada. Mesmo assim, a meta não fica confirmada em todas as corridas do patch.

Ganho pareado da soma no Worker (P50): 3,6% na referência, 5,3% no mapa aberto escuro e 3,7% no mapa aberto claro. No Node, por token, o ganho foi de 10,6%, 11,2% e 11,6%. As duas medidas contam só o tempo dentro do Worker, e a diferença entre elas não foi explicada nesta rodada.

O que mudou no Worker, todo com saída idêntica ao controle:

- Os pontos do corte ficam numa tabela de espalhamento com as coordenadas em vetores tipados, no lugar do `Map` com chave de texto. Os pedaços já saem com o número das pontas.
- O encadeamento dos anéis usa vetores tipados e listas de saída compactas, sem objeto por ponto.
- O anel da união de luzes é arredondado uma vez e guardado com a união (`anelPronto`). A caixa do piso fica no cache, por piso e tamanho de cena.
- Os laços de forma leem por índice em vez de desestruturar.

Equivalência: comparação byte a byte de `calcularVista`, `vistosPor`, `marcasSismicas` e das classificações do arranjo em 8.636 casos. Eles cobrem as três cenas do roteiro, uma variante de penumbra com memória encadeada por Encontro, observador e piso, o modo compartilhado, outras sementes da cena grande, as nove sementes do estresse e 320 cenas aleatórias que trocam porta, luz, névoa, parede, ambiente, sentidos (Percepção às Cegas, Visão no Escuro, Sentido Sísmico), escuridão mágica e dinâmica entre dois pisos. A área, as bordas, a névoa, a memória, os estados R, V, A e M e os alvos revelados com quem os viu saíram iguais. `t-vtt-visao` com 127 asserts, incluindo a semente 5070, `t-ordem-modulos` com 157 e eslint limpo.

Tentativas rejeitadas, com saída idêntica mas sem ganho:

- Grade de raios mais fina no polígono de visão (128, 64 e 32 px no lugar de 256): diferença dentro do ruído.
- Arranjo comum reaproveitado entre observadores do mesmo piso e revisão (a união de luzes pré-cortada, com prova de isolamento contra os outros conjuntos). Guardada por subconjunto de anéis tocados, nunca acertou o cache, porque o subconjunto muda por observador e por rodada. Guardada pela união inteira, ficou exata, mas o corte economizou 0,27 ms por token e o isolamento reverso custou 0,25 ms e a classificação mais 0,3 ms. Revertida.

Divisão no Chrome, com o Worker do controle instrumentado, mapa aberto escuro, por token (5,39 ms no total):

| Parte | ms |
| --- | ---: |
| Preparar o arranjo | 1,80 |
| Corte das arestas (dentro da preparação) | 1,55 |
| Corte, pedaços | 0,41 |
| Corte, pixels quentes | 0,40 |
| Corte, isolamento | 0,27 |
| Corte, pares | 0,25 |
| Corte, baldes | 0,13 |
| Corte, por conjunto | 0,10 |
| Montar o olhar | 1,32 |
| Polígono de visão (dentro do olhar) | 0,98 |
| Testes de pertinência | 0,58 |
| Encadeamento | 0,39 |
| Formas que se tocam | 0,35 |
| Vistos no olhar | 0,27 |
| Luzes para o desenho | 0,23 |
| Envio da resposta | 0,19 |

A ida e volta por token foi 5,93 ms, então cada mensagem gasta cerca de 0,35 ms de cópia na página. A resposta do mapa aberto escuro tem 31,6 KB, e 19,3 KB disso é o polígono das luzes (1.069 vértices), repetido em cada uma das oito respostas.

Fluxos e paralelismo. O roteiro faz oito pedidos individuais em sequência, e hoje nenhum chamador faz isso. O Encontro (`useVisaoDoMapa` em `EncontroTela.jsx`) pede uma vista só com vários observadores, na prévia compartilhada e no Revelar ao Ser Visto. `criarClienteDaVisao` mantém um pedido em voo por tipo e troca o que espera, então oito pedidos simultâneos pelo cliente resolveriam `null` em sete. O lote de oito vistas independentes é o projetor da Sala (C-17, `projetarVista` da T-54 e `gravar_vistas` da T-28), que ainda não existe. Por isso esta rodada não abriu um segundo Worker nem mudou o cliente. Repartir entre Workers só encurta a ida e volta, sem mexer no P95 de um token, e entra com a T-54, junto da prova de revisão nova com pedido em voo, cancelamento, queda e término. A prova na Sala real segue com a T-32 e a T-55.

Diagnóstico à parte, a vista coletiva (um pedido com os oito observadores, o fluxo do Encontro, com polígonos, memória e `vistoPor` próprios). Três corridas alternadas, mediana dos P95 de ida e volta: referência de 22,3 para 22,4 ms, mapa aberto escuro de 155,8 para 147,5 ms e mapa aberto claro de 84,9 para 71,9 ms. Esse pedido não tem meta própria na T-17.

Custo restante no mapa aberto escuro. Para 30 ms com oito pedidos em sequência, o token precisa caber em cerca de 3,1 ms com a cópia, contra 5,0 ms de P50 hoje. No perfil do patch, a maior parte do tempo próprio está no corte das arestas (17,6%), no alcance de cada raio do polígono (12,4%), no teste de pertinência em par (10,0%), na montagem dos testes (8,1%), no polígono de visão (6,7%) e nos pixels quentes (5,3%). Esses laços já estão no limite do exato: pré-calcular a inclinação muda o arredondamento do teste. O que sobra muda o contrato ou a geometria e ficou fora desta rodada: mandar o polígono das luzes por revisão em vez de repetir em cada resposta (estimativa de 2,5 ms no ciclo, muda o protocolo e o roteiro), repartir o lote entre dois Workers quando o projetor existir, ou aceitar diferença geométrica controlada no arranjo.

### Terceira rodada da T-17: prova do lote da T-54 (15/12)

Prova de bancada, fora do cliente de produção e do Encontro. Nesta rodada só os documentos mudaram no repositório (este registro, `docs/a-fazer.md` e `docs/afty-status.md`). Worker medido: `visao-worker-CLP5EVqX.js`, achado pela chamada `new Worker(new URL(...))` do build isolado. Mesmas três cenas, semente 4108, candidatos, oito trajetórias, seis ciclos de aquecimento e 20 amostras do benchmark oficial. Com dois Workers, cada um pega o próximo pedido da fila quando termina o anterior, e o ciclo espera as oito respostas distintas. Roteiros e resultados em `C:\Projetos\Grimorio\t17-lote\` (fora do repositório): `lote.js` (o despachante de bancada), `t17-lote-prova.mjs` (equivalência e despacho), `t17-lote-tempo.mjs` (cache quente e revisão nova), `fases2.mjs` com `instr2.sh` (fases no Chrome), `reconstrucao.mjs` e `resultados.json`.

**Um contra dois Workers, roteiro do autor** (`C:\Projetos\Grimorio\t17-prova-paralelismo.mjs`). Oito corridas no Chrome 159 (Ryzen 5 5600X, 6 núcleos e 12 threads), alternando `simples-primeiro` e `duplo-primeiro`. Mediana das oito, com a faixa, em ms. A última coluna conta as corridas que cumprem as metas de token (8 ms) e de ida e volta (30 ms).

| Cena | Workers | Token P95 | Soma no Worker P95 | Ida e volta P50 | Ida e volta P95 | Primeiro ciclo | Corridas nas metas |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Referência, escuro | 1 | 1,75 (1,6 a 1,9) | 12,3 (11,5 a 13,3) | 12,6 (12,1 a 13,0) | 14,0 (12,9 a 14,7) | 79,7 (64,5 a 107,5) | 8 e 8 |
| Referência, escuro | 2 | 2,4 (2,3 a 2,5) | 15,6 (14,9 a 17,1) | 7,2 (6,8 a 7,6) | 9,5 (8,4 a 10,1) | 81,2 (65,4 a 98,2) | 8 e 8 |
| Mapa aberto, escuro | 1 | 6,85 (6,2 a 7,4) | 43,0 (41,7 a 52,3) | 44,9 (43,2 a 46,0) | 47,8 (46,5 a 58,9) | 116,8 (114,6 a 122,9) | 8 e 0 |
| Mapa aberto, escuro | 2 | 7,85 (7,6 a 9,0) | 51,9 (49,7 a 68,8) | 26,5 (25,9 a 27,9) | 31,0 (30,3 a 39,3) | 101,6 (99,0 a 109,8) | 6 e 0 |
| Mapa aberto, claro | 1 | 2,9 (2,8 a 3,0) | 20,1 (19,6 a 21,0) | 22,4 (21,9 a 22,8) | 23,8 (22,9 a 24,6) | 68,3 (65,9 a 79,2) | 8 e 8 |
| Mapa aberto, claro | 2 | 3,3 (3,2 a 3,8) | 22,6 (21,7 a 26,3) | 12,4 (12,2 a 13,7) | 13,8 (12,9 a 16,7) | 59,5 (56,2 a 64,3) | 8 e 8 |

Com um Worker, os números repetem a segunda rodada (47,8 contra 46,2 ms no aberto escuro), sem sinal de regressão. O mapa aberto claro com um Worker cumpriu as duas metas nas oito corridas desta janela, nenhuma excluída (pior P95 de ida e volta 24,6 ms). Somadas às oito da segunda rodada, são 14 de 16 corridas do patch dentro das duas metas pelo roteiro oficial. Com a corrida de 31,2 ms do roteiro com revisões (abaixo), a meta do aberto claro segue **não confirmada**.

**Cache quente e revisão nova, pelo despachante.** `t17-lote-tempo.mjs` usa `lote.js`, com a cena enviada por revisão. Por cena e modo: primeiro ciclo, seis de aquecimento e 40 ciclos medidos, um em cada quatro com revisão nova (luz ligada ou desligada, passo de névoa ou parede nova, em rodízio). São 30 ciclos de cache quente e 10 logo após a revisão, e com dez amostras o P95 é o maior valor. Seis corridas, girando a ordem dos modos. O modo 2m despacha primeiro o pedido que mais custou no ciclo anterior.

| Cena | Workers | Quente: token P95 | Quente: ida e volta P50 | Quente: ida e volta P95 | Após revisão: token P95 | Após revisão: ida e volta P50 | Após revisão: maior ida e volta |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Referência, escuro | 1 | 1,8 (1,7 a 1,9) | 12,6 | 15,8 (14,4 a 16,6) | 11,5 (10,5 a 11,9) | 25,0 | 34,7 (33,5 a 40,3) |
| Referência, escuro | 2 | 2,3 (2,2 a 2,5) | 7,4 | 9,4 (8,6 a 11,2) | 16,8 (14,6 a 19,5) | 21,9 | 34,9 (31,2 a 37,1) |
| Mapa aberto, escuro | 1 | 6,3 (6,0 a 6,9) | 42,3 | 48,8 (46,8 a 52,8) | 21,9 (20,9 a 22,7) | 61,7 | 72,0 (69,9 a 74,5) |
| Mapa aberto, escuro | 2 | 7,7 (7,4 a 8,1) | 25,5 | 31,1 (29,9 a 32,8) | 28,8 (26,3 a 32,3) | 45,8 | 61,0 (59,0 a 68,3) |
| Mapa aberto, escuro | 2m | 7,8 (7,2 a 8,1) | 23,9 | 30,5 (27,8 a 32,9) | 29,1 (27,4 a 31,1) | 46,3 | 62,8 (59,4 a 69,2) |
| Mapa aberto, claro | 1 | 3,4 (3,2 a 4,1) | 23,1 | 27,6 (26,6 a 31,2) | 7,6 (7,3 a 8,0) | 30,9 | 44,4 (38,5 a 49,0) |
| Mapa aberto, claro | 2 | 3,9 (3,7 a 4,2) | 12,9 | 17,0 (16,0 a 20,5) | 10,1 (8,8 a 12,1) | 21,7 | 35,7 (33,3 a 43,7) |

No aberto escuro com cache quente, dois Workers cumpriram a meta de ida e volta em 1 de 6 corridas (2m em 2 de 6) e a de token em 5 de 6. Logo após uma revisão, nenhum modo chega perto em nenhuma cena: nem a referência cabe em 30 ms. Neste roteiro, que intercala revisões, o aberto claro com um Worker passou de 30 ms no cache quente em 1 de 6 corridas (31,2 ms). Nessa corrida o token P95 (4,1 contra 3,2 a 3,4 ms nas outras) e a soma no Worker (26,1 contra 22,3 a 23,5 ms) também subiram, então o excesso foi de cálculo, não de transporte: interferência ou a coleta do lixo da reconstrução do ciclo anterior. O roteiro difere do oficial, mas a corrida conta. Mesmo nas outras cinco, a ida e volta P95 do cache quente ficou em 26,6 a 28,3 ms, acima dos 23,8 ms do roteiro oficial.

**Onde o token encarece com dois Workers.** Divisão por fase no Chrome, com o Worker do patch instrumentado (`instr2.sh`), aberto escuro, por token, mediana de três corridas. As fases se aninham: o corte fica dentro da preparação do arranjo, o polígono dentro do olhar, e os testes e o encadeamento dentro da classificação. A coleta vem do rastro do Chrome (pausas na thread do Worker e trabalho nas threads auxiliares).

| Parte | 1 Worker | 2 Workers | 1 Worker, aquecimento 30 | 2 Workers, aquecimento 30 |
| --- | ---: | ---: | ---: | ---: |
| Total do cálculo | 5,30 | 5,97 | 5,13 | 5,51 |
| Preparar o arranjo | 1,74 | 1,99 | 1,69 | 1,83 |
| Corte das arestas | 1,59 | 1,80 | 1,54 | 1,66 |
| Classificação | 1,64 | 1,81 | 1,59 | 1,67 |
| Montar o olhar | 1,34 | 1,50 | 1,28 | 1,42 |
| Polígono de visão | 1,04 | 1,17 | 1,01 | 1,11 |
| Testes de pertinência | 0,55 | 0,63 | 0,55 | 0,59 |
| Encadeamento | 0,36 | 0,37 | 0,33 | 0,35 |
| Envio da resposta | 0,19 | 0,22 | 0,19 | 0,20 |
| Pausa de coleta no Worker | 0,14 | 0,18 | 0,12 | 0,14 |
| Coleta nas threads auxiliares | 0,72 | 0,82 | 0,48 | 0,51 |

Com dois Workers, o token sobe 13% com seis ciclos de aquecimento e 7% com trinta. O aumento se espalha por igual entre as fases (de 10 a 14% em cada uma), e a pausa de coleta responde por 0,04 dos 0,68 ms. É disputa de processador e cache entre as duas threads, mais aquecimento do compilador (cada Worker recebe metade das chamadas). A pausa de coleta explica pouco. A alocação não foi medida à parte. Na referência e no aberto claro o padrão é o mesmo.

**Transporte.** Pela diferença entre a ida e volta e a soma no Worker (P50, um Worker), cada mensagem custa 0,18 ms na referência, 0,55 ms no aberto escuro e 0,41 ms no aberto claro, cerca de 4,4 ms por ciclo de oito no aberto escuro. O polígono de cada luz depende só da cena, então as oito respostas repetem os mesmos polígonos. Omitir os repetidos encurtaria o transporte, mas o tempo por token (`ms`) é medido antes do `postMessage` e não muda. Como o que reprova os dois Workers é o token sob concorrência e a revisão nova, essa prova não decide o lote, e ficou sem construir. Ela pediria uma tabela de polígonos por revisão no chamador, invalidada por luz, e um Worker que saiba quais o chamador já tem.

**Custo da revisão nova.** No Node, primeiro olhar depois de cada tipo de revisão contra o olhar com cache quente, mediana de seis por tipo, em ms:

| Cena | Quente | Luz | Névoa | Parede | Cena inteira copiada |
| --- | ---: | ---: | ---: | ---: | ---: |
| Referência, escuro | 1,8 a 1,9 | 12,0 a 13,5 | 13,2 a 13,6 | 13,4 a 13,6 | 12,3 a 12,7 |
| Mapa aberto, escuro | 4,5 | 16,8 a 16,9 | 17,5 a 21,9 | 15,7 a 19,2 | 17,3 a 17,7 |
| Mapa aberto, claro | 2,5 a 2,6 | 6,1 a 7,3 | 7,3 a 7,9 | 6,2 a 8,0 | 6,8 a 7,3 |

O custo não depende do que mudou. O cache do Worker (`criarCacheDeIndices`) é chaveado pela identidade do objeto do piso e da névoa, e a cena chega ao Worker como cópia pelo `postMessage`. Toda revisão refaz então o índice das paredes, todas as luzes, a união delas e a névoa, e com dois Workers isso é pago em cada um. Só a edição da cena (porta, luz, névoa, parede, ambiente) paga esse custo. O movimento de token também muda o canônico, mas não troca a cena, e esses ciclos seguem com o cache quente. Como abrir uma porta ou acender uma luz é comum em jogo, esse custo também bloqueia o paralelismo.

**Equivalência e despacho** (`t17-lote-prova.mjs`). As oito respostas do lote com dois Workers foram comparadas, byte a byte, com a execução sequencial num Worker só, ciclo a ciclo e com a memória encadeada por participante e piso. Foram 33 cenários, 246 ciclos e 1.968 vistas, todas iguais. Em 189 a 198 ciclos, conforme a corrida, as respostas chegaram fora da ordem de envio. Os cenários são as três cenas do benchmark, com posições sucessivas, névoa que cobre a área já vista, porta ou parede nova, luzes, segundo piso, ambiente e sentidos (Percepção às Cegas, Sentido Sísmico, sem Visão no Escuro), mais 30 cenas sorteadas que trocam porta, luz, névoa, parede, ambiente, sentidos, escuridão mágica, visão dinâmica e piso do participante. Casos de despacho, todos aprovados:

- Revisão nova com pedido em voo: o lote velho volta cancelado, e o novo sai igual à referência da revisão nova.
- Três revisões seguidas antes de qualquer resposta: só a última volta.
- Queda de um Worker no meio do lote: ele é trocado, o pedido em voo é refeito na mesma revisão e o Worker novo recebe a cena no primeiro pedido.
- Os dois Workers caem antes de responder, ou um deles não carrega: o lote sai completo e igual.
- Erro de cálculo de um participante: só ele fica sem vista no ciclo, e os outros sete saem iguais.
- Encerramento no meio do lote: a promessa volta na hora, sem vistas, e o lote recusa pedidos novos.

Quatro mutações do despachante foram reprovadas pela prova: a cena enviada só uma vez, a vista gravada no participante errado, o lote sem cancelamento e a queda sem nova tentativa. A vista coletiva do Encontro não passou por mudança nesta rodada e segue como medida na segunda.

**Conclusão.** A prova não é favorável, e V1 segue pendente. Dois Workers derrubam a ida e volta do aberto escuro de cerca de 48 para cerca de 31 ms com cache quente, mas ela fica acima dos 30 ms em todas as oito corridas do roteiro do autor e em cinco das seis da bancada do lote. A concorrência leva o token para perto ou acima de 8 ms, e logo após uma revisão nenhum modo cabe no orçamento em nenhuma cena. Antes de repartir o lote, a T-54 precisa de três coisas:

1. A cena chega ao Worker uma vez por revisão, e cada pedido do lote carrega só o número da revisão.
2. O cache do Worker é chaveado pelo conteúdo ou pela revisão de cada parte (paredes, cada luz, névoa), para que ligar uma luz refaça só ela e a união.
3. A medição se repete com revisões intercaladas.

Se o paralelismo voltar depois disso, o despachante provado aqui encaixa na seção 4.9: `projetarVista` por participante no passo 3 e `gravar_vistas` no passo 4. A revisão canônica identifica cada pedido e cancela o lote anterior. A queda refaz o pedido uma vez na mesma revisão, e o participante que falha de novo, ou cujo cálculo dá erro, não é gravado naquele ciclo. Assim o lote que chega a `gravar_vistas` sai sempre inteiro de uma revisão só. O cancelamento descarta as respostas, mas o cálculo que já está em voo termina. Então o lote seguinte pode esperar até um token, ou uma reconstrução, em cada Worker, o que pesa quando as revisões chegam em rajada.

### Quarta rodada da T-17: cache por parte da cena (15/12)

Só `visao-worker.js` mudou no código. O cliente (`ferramentas/visao.js`) já manda a cena ao Worker uma vez por mudança, e o `cair()` zera o que o Worker tinha e reenvia a cena ao Worker novo, ou faz a conta na linha. O que faltava era o Worker reconhecer, numa cópia nova da cena, as partes que não mudaram. Controle: `visao-worker-CLP5EVqX.js` (fonte com SHA-256 `1797887a…`, a da segunda rodada). Patch: `visao-worker-uvrYrwNN.js`, do build isolado. Roteiros novos em `C:\Projetos\Grimorio\t17-lote\` (fora do repositório): `t17-cache-prova.mjs` (os dois Workers lado a lado no Chrome), `t17-cache-tempo.mjs` (tempo por tipo de revisão), `cache-diferencial.mjs` (o diferencial de quatro caminhos e os contadores), `cache-mutacoes.mjs` (as mutações), `cache-revisao-node.mjs` (custo por tipo no Node) e a fonte do controle em `controle-1797887a/`.

**O desenho.** `criarCacheDeIndices` guarda cada parte pelo que ela lê de fato:

| Parte | Depende de | Como é reconhecida |
| --- | --- | --- |
| Caixa do piso | tamanho declarado da cena, mapas do piso, pontas de paredes e portas | pelo objeto do piso e pelo tamanho da cena. Numa cópia nova é refeita (custa 0,07 ms) |
| Índice de visão e índice de luz | segmentos que bloqueiam o canal, na ordem do piso (paredes e depois portas), e a caixa | pela lista exata dos segmentos (5 números cada) e pela caixa, numa lista dos 4 estados mais recentes por canal, comum a todos os pisos e cenas. Com mais de 4 pisos olhados entre duas cópias, o piso que não mudou é refeito (custo, não erro) |
| Anel de cada luz | índice de luz, origem (a do token, na luz presa), raio de penumbra em px (escala da grade), bloqueio por parede | memo preso à entrada do índice de luz: índice novo traz memo novo |
| União das luzes fixas | os anéis de que foi feita | pelos números de série desses anéis, na entrada do índice de luz |
| R da névoa | conteúdo da névoa (ligada e passos na ordem) e a caixa | pelo conteúdo, com igualdade exata (`Object.is`, -0 diferente de 0), e pela caixa, nos 4 estados mais recentes |

A comparação acontece uma vez por atualização: o primeiro olhar depois da cena nova grava o resultado no objeto do piso, e os olhares seguintes da mesma cena acham tudo por ele. O caminho sem Worker usa o mesmo cache. Lá a cena chega como objeto, então o piso que não mudou nem é comparado. Abrir e fechar a mesma porta volta a um estado guardado. Nenhuma parte se atualiza por remendo: quem muda é refeito inteiro, na mesma ordem, e a saída é a mesma byte a byte. Uma parede ou porta que muda o índice de luz refaz todas as luzes bloqueadas por parede. Reaproveitar só as luzes longe da edição pediria provar que o polígono ignora o que fica fora do raio, e ficou para depois.

**O que cada edição refez** (contadores do cache, primeiro olhar depois da edição, numa sala com porta, luz atrás da porta e luz presa a token):

| Edição | Refeito |
| --- | --- |
| Cópia idêntica da cena, nota ou desenho, cor ou intensidade de luz | só a caixa |
| Luz movida | a luz e a união |
| Luz removida | a união |
| Token da luz presa andou | a luz presa (a união fica) |
| Porta fechada (a luz de trás passa a ser bloqueada) | os dois índices, as 4 luzes e a união |
| A mesma porta aberta de novo | nada (estado guardado) |
| Parede que bloqueia só luz | índice de luz, luzes e união (o de visão fica) |
| A mesma parede passa a bloquear só visão | índice de visão (o de luz volta guardado) |
| Parede nova | os dois índices, as luzes e a união |
| Passo de névoa novo | a névoa |
| Passo de névoa retirado | nada (estado guardado) |
| Grade (metros por célula) | as luzes e a união (o raio em px mudou) |
| Tamanho da cena ou mapa que aumenta a caixa | índices, luzes, união e névoa |
| Mapa dentro da caixa | só a caixa |
| Troca de piso, e a volta | índices, luzes e união do outro piso; na volta, nada |

**Prova da invalidação.**

- Diferencial no Node, quatro caminhos por olhar, byte a byte: o controle com o próprio cache, o patch com a cena copiada a cada atualização (como pelo `postMessage`), o patch sem cache nenhum e o patch com cache e a cena como objeto (o caminho sem Worker). Os caches vivem o roteiro inteiro, então ids de cena, piso, luz e porta voltam com outro conteúdo, e um em cada quatro passos volta a uma revisão anterior. Entram as quatro cenas do benchmark com edições, 240 cenas sorteadas (porta, luz, névoa, parede, parede que bloqueia só visão ou só luz, ambiente, sentidos, escuridão mágica, visão dinâmica, remoções, grade, tamanho, mapas, troca de piso, cor de luz e luz presa a token) e a sequência da tabela acima. Resultado: 6.032 casos, `calcularVista` com memória encadeada, vista coletiva, `vistosPor` e classificações, todos iguais. O diferencial da segunda rodada (8.636 casos contra o Worker original) também passou.
- Mutações do cache, cada uma reprovada pelo diferencial:
  - memo das luzes fora do índice de luz;
  - união fora do índice de luz;
  - névoa sem a caixa na chave;
  - névoa só pelo número de passos;
  - caixa pelo id do piso;
  - índice sem a caixa;
  - índice só pelo número de segmentos;
  - índice de visão servido no lugar do de luz;
  - piso reconhecido sem conferir o tamanho da cena.

  A décima, união pela chave das luzes dentro da entrada do índice de luz, passa, e passa por ser equivalente. Nesse índice, a chave de cada luz já determina o anel. A série foi mantida por ser a mais estrita. Duas mutações só foram pegas depois que o diferencial ganhou paredes com bloqueio próprio de visão ou de luz (os tipos padrão bloqueiam os dois canais por igual) e o caminho que mantém o objeto do piso.
- No Chrome (`t17-cache-prova.mjs`), os Workers do controle e do patch recebem as mesmas mensagens, com a cena só quando a revisão muda, e as respostas saem iguais byte a byte. São 33 cenários (as três cenas do benchmark e 30 sorteadas), 246 ciclos, 1.968 vistas com memória encadeada e 246 pedidos de `vistos`. Entram ainda 135 pares de revisões postados de uma vez (a cena nova chega com pedido em voo) e 33 reinícios do Worker do patch com pedidos em voo, em que o Worker novo recebe a cena de novo. Os dois Workers vivem a prova inteira. Com o Worker mutado (memo das luzes compartilhado), 14 cenários diferem.
- A prova do lote da terceira rodada sobre o build do patch: 1.968 vistas iguais e os oito casos de despacho aprovados.
- `node asserts/t-vtt-visao.mjs` 127, `npm run asserts -- vtt` 26 arquivos e 4.002 asserts, `t-ordem-modulos` 157, ESLint limpo nos três arquivos da visão, `git diff --check` limpo, sem U+2014 e sem CR.

Névoa, memória, `vistosPor`, vista coletiva e regras de sentidos não mudaram: a conta é a mesma, só o cache mudou.

**Tempo, controle contra patch.** Mesma máquina e Chrome 159, quatro pares alternados por roteiro, com a ordem dentro do par trocando a cada par. Os builds só diferem no Worker. Mediana das quatro corridas, em ms.

Benchmark oficial (`asserts/playwright/vtt-visao-desktop.mjs`), só cache quente:

| Cena | Token P95 | Ida e volta P50 | Ida e volta P95 | Corridas nas duas metas |
| --- | --- | --- | --- | --- |
| Referência, escuro | 1,9 e 1,9 | 13,3 e 13,4 | 15,6 e 15,3 | 4 e 4 |
| Mapa aberto, escuro | 7,3 e 7,2 | 48,0 e 47,8 | 51,8 e 50,6 | 0 e 0 |
| Mapa aberto, claro | 3,0 e 3,0 | 23,8 e 23,7 | 24,7 e 24,8 | 4 e 4 |

Sem revisões, o ciclo quente não mudou, como esperado: o cache por parte não toca o olhar de cada token.

Por tipo de revisão (`t17-cache-tempo.mjs`, um Worker, 20 revisões de cada tipo por corrida, cada uma seguida de um ciclo quente). Cada célula traz a ida e volta P50 / P95 do ciclo logo após a revisão, controle e depois patch. O P95 de cada corrida sai de 20 amostras. A linha do quente reúne 140 ciclos por corrida.

| Revisão | Referência, escuro | Mapa aberto, escuro | Mapa aberto, claro |
| --- | --- | --- | --- |
| Nenhuma (quente) | 12,6 / 13,4 e 12,7 / 15,8 | 45,7 / 49,4 e 43,8 / 48,3 | 23,7 / 27,8 e 23,4 / 27,6 |
| Cópia idêntica | 28,1 / 29,9 e 18,0 / 20,4 | 66,5 / 72,2 e 49,8 / 56,1 | 32,5 / 37,8 e 28,6 / 32,4 |
| Nota só | 27,9 / 28,5 e 17,6 / 18,8 | 65,0 / 69,8 e 49,3 / 55,1 | 33,0 / 35,7 e 28,8 / 31,6 |
| Luz apagada ou religada | 27,6 / 29,3 e 23,7 / 26,1 | 63,5 / 67,9 e 60,1 / 64,2 | 32,3 / 34,8 e 28,5 / 31,9 |
| Passo de névoa | 27,7 / 28,9 e 17,7 / 20,1 | 64,0 / 67,0 e 49,1 / 56,5 | 32,5 / 35,8 e 29,0 / 32,9 |
| Parede nova | 29,0 / 31,4 e 27,4 / 30,3 | 64,9 / 69,8 e 65,2 / 70,2 | 33,6 / 38,8 e 32,8 / 37,4 |
| A mesma porta abrindo e fechando | 28,8 / 29,9 e 17,6 / 20,9 | 64,9 / 69,2 e 48,7 / 56,3 | 33,5 / 37,5 e 28,2 / 32,5 |
| Uma porta diferente a cada vez | 28,5 / 29,6 e 26,4 / 29,3 | 64,9 / 69,2 e 64,5 / 69,5 | 33,2 / 36,0 e 31,9 / 35,7 |

Na referência, o ciclo quente que segue cada revisão subiu no P95 (13,4 para 15,8 ms, faixas sem sobreposição, P50 igual), sem causa achada e dentro da meta. A corrida descartada mostrou o mesmo. O mapa aberto não tem portas. Antes das duas séries de porta, uma revisão de preparo troca 40 paredes por portas fechadas, seguida de aquecimento. A primeira corrida desse roteiro apagava uma luz diferente a cada revisão e nunca a religava. Ao fim da série, as 20 luzes estavam apagadas, e as séries seguintes rodaram sem luz. Ela foi descartada e refeita com a mesma luz apagada e religada.

Onde vai o tempo do ciclo da revisão, no patch, P50 por tipo:
- atualização: o que a revisão custou no Worker, isto é, a soma das 8 contas do ciclo da revisão menos a do ciclo quente seguinte;
- transporte: a ida e volta menos a soma no Worker.

| Revisão | Atualização (referência, aberto escuro, aberto claro) | Transporte (referência, aberto escuro, aberto claro) |
| --- | --- | --- |
| Nenhuma (quente) | 0 | 1,3; 4,4; 3,7 |
| Cópia, nota, névoa, a mesma porta | 1,1 a 1,6; 1,3 a 2,5; 1,7 a 2,3 | 4,8 a 5,0; 7,8; 7,2 a 7,3 |
| Luz | 7,3; 12,3; 2,1 | 5,0; 8,0; 7,2 |
| Parede ou porta diferente | 9,9 a 10,8; 17,4 a 17,6; 4,8 a 5,3 | 5,0 a 5,6; 8,1 a 8,2; 7,5 |

No controle, toda revisão custava de 10,6 a 11,9 ms de atualização na referência, de 15,1 a 16,8 no aberto escuro e de 5,5 a 6,5 no aberto claro, qualquer que fosse o tipo. No Node, com a cena copiada como pelo `postMessage`, o primeiro olhar depois da revisão custa a mais (mediana de 15, controle e depois patch):

| Revisão | Referência, escuro | Aberto, escuro | Aberto, claro |
| --- | --- | --- | --- |
| Cópia idêntica | 9,9 e 2,1 | 13,9 e 1,4 | 4,3 e 1,3 |
| Nota só | 9,0 e 1,4 | 13,7 e 1,5 | 4,4 e 1,2 |
| Luz | 8,8 e 7,5 | 13,4 e 10,4 | 4,3 e 1,3 |
| Névoa | 8,5 e 1,5 | 14,1 e 1,4 | 4,6 e 1,7 |
| Parede | 8,8 e 8,8 | 14,1 e 14,0 | 4,7 e 4,5 |
| A mesma porta | 8,7 e 1,3 | 14,1 e 1,3 | 4,8 e 1,3 |
| Porta diferente | 8,4 e 8,5 | 14,3 e 14,4 | 4,4 e 4,4 |

Por mensagem, o transporte do ciclo quente fica em 0,16 ms na referência, 0,55 no aberto escuro e 0,46 no aberto claro (o do ciclo dividido por oito). A cópia da cena custa 3,5 ms no Node, e no Chrome o ciclo da revisão leva de 4 a 5 ms a mais de transporte que o quente. Esse acréscimo cai na única mensagem que leva a cena. A soma no Worker do ciclo da parede é igual nos dois builds no aberto escuro (57,0 contra 56,9 ms). A atualização sai 1 ms maior no patch porque o ciclo quente seguinte é um pouco mais rápido. Nesse mapa, o maior tempo da série de parede foi de 75,2 a 75,9 ms no patch e de 70,2 a 74,9 no controle, sem causa achada. Guardar 2 estados em vez de 4 não mudou nada, em três pares alternados.

Rodízio da terceira rodada (`t17-lote-tempo.mjs`, um Worker, 10 revisões por corrida, então o maior valor é o P95), controle e depois patch:

| Cena | Quente: ida e volta P95 | Após revisão: ida e volta P50 | Após revisão: maior | Após revisão: token P95 | Corridas com quente acima de 30 |
| --- | --- | --- | --- | --- | --- |
| Referência, escuro | 16,5 e 16,1 | 26,7 e 24,1 | 38,4 e 37,7 | 12,6 e 8,4 | 0 e 0 |
| Mapa aberto, escuro | 51,7 e 48,4 | 61,2 e 52,5 | 74,3 e 81,4 | 22,5 e 17,1 | 4 e 4 |
| Mapa aberto, claro | 28,4 e 26,7 | 31,7 e 29,1 | 45,5 e 44,0 | 8,4 e 5,1 | 0 e 0 |

O maior tempo após revisão no aberto escuro piorou nesse roteiro (79,0 a 82,3 contra 73,4 a 85,0 ms nas corridas). A série por tipo não repete isso: o P95 de parede e porta é igual nos dois builds. A causa não foi achada.

**Conclusão.** Separando as duas coisas:

1. **Ganho depois de uma edição.** É real e exato. Cópia, nota, névoa e a porta que volta ao estado anterior ficam a 1 ou 2 ms de um ciclo quente no Worker. Luz custa 7 a 12 ms no escuro, pela união. Parede e porta nova seguem custando o mesmo que antes, porque refazem todas as luzes bloqueadas. Na ida e volta, o ciclo logo após uma névoa ou porta caiu de 64 a 65 para 49 ms no aberto escuro e de 28 para 18 ms na referência.
2. **A meta do mapa aberto escuro não mudou.** O ciclo quente segue em cerca de 48 ms de ida e volta P50 e de 48 a 52 ms de P95, contra 30 ms de meta, em todas as corridas. V1 segue pendente.
3. **O aberto claro segue não confirmado.** No cache quente ficou dentro das duas metas em todas as 12 corridas do patch desta rodada (4 do oficial, 4 do rodízio e 4 por tipo). A corrida de 31,2 ms da terceira rodada segue sendo a única acima. Logo após uma revisão, porém, o P95 passa de 30 ms em todos os tipos (31,6 a 37,4 ms). Android e a projeção da Sala não foram medidos.
4. **Os três pré-requisitos da terceira rodada para a T-54.** O 2 (cache por parte da cena) está feito, e o 3 (medir com revisões intercaladas) também. O 1 (cada pedido do lote levar só o número da revisão) é do despachante e não mudou.

O que sobra depois de uma edição, em ordem de peso no aberto escuro:
- refazer todas as luzes bloqueadas quando muda parede ou porta (cerca de 14 ms no Node). Reaproveitar a luz longe da edição pede provar que o polígono dela não lê o que fica fora do raio;
- refazer a união quando muda uma luz (cerca de 9 ms);
- o transporte da cena inteira (de 4 a 5 ms a mais no ciclo).

O gargalo do cache quente segue o da terceira rodada: no aberto escuro, cerca de 5 ms por token em preparar o arranjo, cortar as arestas, classificar e montar o olhar. Para caber em 30 ms com um Worker, a soma das oito contas precisa cair de cerca de 41 para cerca de 25 ms.

### Quinta rodada da T-17: custo do arranjo com cache quente (15/12)

Partida: o Worker da quarta rodada (`visao-worker.js`, SHA-256 `04108207a3b1f03b5bcc61208c28eef379cbcd7162443bdfd133f9d4d2b371dd`), que **não mudou** nesta rodada. O perfil no Chrome rodou uma cópia instrumentada dessa fonte, servida crua e não pelo build do Vite. A referência sem instrumento segue o roteiro oficial da quarta rodada, com o Worker `visao-worker-uvrYrwNN.js` do build `dist-cache` (47,8 ms de P50 e 50,6 de P95 de ida e volta no aberto escuro). A hipótese testada: a pertinência de um ponto aos conjuntos só muda quando se atravessa a borda de um deles, então ao longo de uma aresta já cortada o estado do pedaço seguinte sairia do anterior trocando só os conjuntos donos do corte entre eles, e o lado direito sairia do esquerdo trocando o dono do próprio pedaço. Também foram medidos os tetos de um corte mais barato e de um percurso mais curto dos raios. As bancadas ficam em `C:\Projetos\Grimorio\t17-lote\r5\`.

**Perfil no Chrome.** `fases2.mjs` com um Worker, o da quarta rodada instrumentado por `instr2.sh`, 6 ciclos de aquecimento, 20 medidos e 3 corridas (mediana), em ms por token:

| Fase | Referência, escuro | Aberto, escuro | Aberto, claro |
| --- | --- | --- | --- |
| Conta no Worker | 1,41 | 5,02 | 2,45 |
| Preparar o arranjo | 0,32 | 1,65 | 0,41 |
| dos quais cortar as arestas | 0,28 | 1,50 | 0,36 |
| Classificar | 0,18 | 1,56 | 0,46 |
| dos quais montar o teste de cada conjunto | 0,06 | 0,54 | 0,25 |
| dos quais encadear | 0,05 | 0,33 | 0,19 |
| Montar o olhar | 0,79 | 1,26 | 1,05 |
| dos quais o polígono do observador | 0,73 | 0,99 | 0,96 |
| Vistos | 0,04 | 0,21 | 0,20 |
| Luzes para o desenho | 0,03 | 0,19 | 0,20 |
| Envio da resposta | 0,03 | 0,18 | 0,17 |
| Pausa de coleta no Worker | 0,05 | 0,13 | 0,05 |
| Coleta em threads auxiliares (fora do Worker) | 0,07 | 0,69 | 0,18 |
| Token P50 e P95 | 1,4 e 1,7 | 5,1 e 6,6 | 2,5 e 2,9 |
| Ida e volta P50 e P95 | 12,8 e 13,8 | 44,9 e 47,3 | 22,9 e 24,2 |

No aberto escuro, a ida e volta menos as oito contas deixa cerca de 4,8 ms de fila, cópia e mensagem. No roteiro oficial o P95 é 50,6 ms: para chegar a 30, cada uma das oito contas precisa cair cerca de 2,6 ms, de 5,0 para 2,4 ms, mais da metade. A conta da quarta rodada (de 41 para 25 ms na soma, cerca de 2 ms por token) partia do P50. Esta parte do P95, que é o critério.

**Contadores por vista** (Node, 160 vistas por mapa, cache quente):

| Contador | Referência, escuro | Aberto, escuro | Aberto, claro |
| --- | --- | --- | --- |
| Arestas | 359 | 1.881 | 447 |
| Arestas isoladas | 160 | 1.019 | 0 |
| Pares vistos e pares que passam a caixa | 1.356 e 404 | 4.148 e 2.540 | 2.483 e 1.259 |
| Cortes e pixels quentes | 229 e 226 | 2.263 e 1.284 | 206 e 479 |
| Pedaços | 423 | 2.789 | 523 |
| Pedaços decididos pelo trecho isolado | 147 | 855 | 0 |
| Pedaços mantidos | 95 | 665 | 432 |
| Consultas de pertinência | 1.092 | 8.424 | 2.029 |
| Testes em par (arestas lidas) | 641 (3.721) | 5.021 (62.434) | 1.443 (13.566) |
| Testes simples (arestas lidas) | 101 (651) | 2.190 (21.206) | 1.225 (16.482) |

No aberto escuro as consultas por conjunto, na ordem em que o `montarOlhar` os monta, são 859, 858, 3.869, 1.586 e 1.252. Por trecho, no Node, cortar custa 1,53 ms por vista: 0,13 nos baldes, 0,26 nos itens e no isolamento, 0,22 nos pares, 0,42 nos pixels quentes, 0,40 nos pedaços e 0,09 na contagem por conjunto. A classificação custa 1,17 no laço, 0,29 nos testes e 0,24 no encadeamento.

**Propagação em modo sombra** (`sombra.mjs`, 80 vistas). Cada corte passou a guardar a aresta que o causou. Na classificação, o estado propagado foi comparado com o teste de verdade, sem mudar a saída. Por vista:

| Pedaços | Referência, escuro | Aberto, escuro | Aberto, claro |
| --- | --- | --- | --- |
| Decididos pelo trecho isolado (já baratos hoje) | 163 | 1.045 | 0 |
| Semente: primeiro pedaço da aresta ou corrente quebrada | 204 | 845 | 430 |
| Propagáveis | 43 | 785 | 66 |
| Voltam ao teste: colinear, ponta ou vértice no ponto | 7 | 61 | 28 |
| Voltam ao teste: pixel quente sem cruzamento | 10 | 52 | 0 |
| Voltam ao teste: logo após pedaço repetido | 3 | 18 | 0 |
| Voltam ao teste: o cruzamento não separa os dois pontos de lado | 5 | 23 | 0 |
| Discordam mesmo com essas guardas | 0,5 | 0,9 | 0,1 |
| Lado direito pelo dono do pedaço: derivável e discordante | 234 e 1,5 | 1.610 e 5,7 | 510 e 0 |

As guardas acima não bastam para a prova geométrica. Das discordâncias à esquerda no aberto escuro, 0,7 por vista são uma aresta que encosta num ponto de lado e 0,3 uma aresta que cruza o caminho entre os pontos sem deixar corte ali. Das discordâncias à direita, 5,1 por vista são em pedaços longos (mais de 4 vezes `DELTA_LADO`). A causa provável é uma terceira aresta a menos de 1/64 px do meio do pedaço, mas não foi isolada. Fechar isso pede procurar arestas vizinhas de cada pedaço, que é o trabalho que a propagação queria evitar. A semente também ficaria mais cara: o estado propagado precisa de todos os conjuntos, e hoje a regra só consulta os que precisa.

**Teto da propagação.** Cronometrando só as duas avaliações de cada pedaço (`rodar-justo.mjs`, descontado o próprio cronômetro), as dos propagáveis custam 0,033 ms por vista na referência, 0,359 no aberto escuro e 0,019 no aberto claro. No aberto escuro isso dá no máximo 2,9 ms na soma das oito vistas no Node, antes das guardas que faltam. Um oráculo que só pula os propagáveis deu 35,8 contra 25,2 ms, mas ele tira o pedaço da saída, e o encadeamento, os vistos e a memória trabalham menos. Por isso não serve de medida. A propagação foi **descartada** para o critério das 8 vistas independentes, por dois motivos: ela discorda do teste mesmo com as guardas medidas, e o teto do ganho, com custo zero, é pequeno. A vista coletiva do Encontro não foi medida. Nela várias regras rodam sobre o mesmo arranjo, e o estado propagado, que vale para todas as regras, renderia uma vez por regra. Os contadores desta rodada são por conjunto e de uma regra só (`regraA`), porque cada vista medida tem um observador.

**Corte.** Sem filtro novo, o que dá para fazer com as mesmas operações é trocar o `Map` de pedaços por uma tabela tipada de endereçamento aberto (como `criarTabelaDePontos`), guardando a ordem de inserção e a de `varios`, e aliviar os pixels quentes e o isolamento. Os três somam 1,08 ms por vista no Node, e o teto realista é metade disso. Não foi prototipado.

**Raios.** Só o polígono do observador é feito a cada vista (o das luzes vem do cache). Por vista no aberto escuro: 4.998 raios (dois por ponta mirada), 29.514 células percorridas, 61.265 segmentos testados e 6.303 acertos. Dos rejeitados, 39.910 caem porque o raio passa fora do segmento e 15.052 pela distância. Um filtro exato desses rejeitados faria a mesma conta que ele evita. Uma varredura angular com arestas ativas troca o modo de achar o vencedor de cada raio, com as tolerâncias de 1e-9 e a regra do Limitado no meio, e a igualdade byte a byte deixa de estar garantida. Mesmo cortando metade, o ganho é 0,5 ms por token. Não foi prototipado.

**Conclusão.** O teto não depende de estimativa. Mesmo que as três frentes custassem zero (as avaliações propagáveis, 0,36 ms no Node, os pedaços, pixels quentes e isolamento do corte, 1,08 ms no Node, e o polígono inteiro do observador, 0,99 ms no Chrome), a conta cairia cerca de 2,4 ms por token, abaixo dos 2,6 ms necessários. Nenhuma das três chega perto de custo zero com a saída idêntica, e a propagação nem é exata com as guardas medidas. Nenhum patch foi feito e o Worker segue o da quarta rodada. A prova de equivalência e as corridas alternadas do roteiro oficial e do `t17-cache-tempo.mjs` não se aplicam, porque não há build novo. Pelo mesmo motivo, a cauda do aberto escuro logo após uma revisão, vista na quarta rodada, não foi investigada de novo. Com a geometria exata e um Worker, a meta de 30 ms do aberto escuro não cabe. O lote por revisão para o projetor segue na T-54.

**Decisão do autor (16/12).** A visão segue exata. No V1, o mapa aberto escuro cobra só o P95 de até 8 ms por token. A referência e o aberto claro mantêm as duas metas (8 ms por token e 30 ms de ida e volta do ciclo de oito). Antes de aprovar o V1, medir no desktop a prévia individual e a compartilhada ao mover tokens e logo após editar a cena. A meta de P95 de até 30 ms para o lote de oito vistas independentes passa para a T-54.

### Prévia do Encontro e comparação do V1 no desktop (16/12)

Build de produção local, isolado, com Supabase e mídia de Sala sem configuração. O Encontro abriu o Worker `visao-worker-uvrYrwNN.js`, cuja fonte segue com SHA-256 `04108207…`. Chrome 159, viewport de 1.280 × 800 e PixiJS. A bancada semeou os três cenários da T-08, com 60 tokens, oito personagens sem sentidos especiais e uma porta de teste junto dos observadores. A cena usou a geometria, as luzes e a névoa da bancada, com o mapa sem imagem de fundo. Uma aba de Mestre mudou a chave do VTT ou a cena no armazém local. A outra aba manteve ativa a Prévia de Jogador do Encontro, primeiro individual e depois compartilhada. As amostras começam na gravação da mudança. A instrumentação associa a resposta à mesma posição, revisão e número de observadores e registra a conclusão do primeiro desenho que a utiliza.

Após três rodadas de aquecimento, foram medidos 20 ciclos por ação e modo em cada mapa, totalizando 600 vistas. As células mostram os P95 em ms, na ordem **cálculo no Worker / ida e volta da mensagem da vista / gravação até o desenho**. Na prévia compartilhada, o Worker calcula uma única vista com oito observadores. O tempo dessa vista mede o pedido inteiro.

| Mapa | Prévia | Movimento | Parede | Porta | Luz | Névoa |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Referência | Individual | 1,7 / 11,8 / 28,8 | 15,2 / 51,1 / 64,6 | 14,5 / 50,6 / 66,4 | 10,5 / 51,7 / 65,1 | 3,9 / 6,4 / 61,7 |
| Referência | Compartilhada | 13,0 / 17,5 / 31,7 | 30,2 / 54,5 / 77,7 | 27,1 / 52,3 / 69,6 | 22,7 / 54,8 / 85,1 | 20,8 / 53,9 / 80,4 |
| Aberto escuro | Individual | 4,4 / 13,5 / 32,7 | 19,5 / 49,4 / 65,8 | 20,1 / 48,4 / 76,0 | 18,3 / 50,3 / 65,4 | 8,0 / 45,5 / 65,5 |
| Aberto escuro | Compartilhada | 98,9 / 100,2 / 157,3 | 127,5 / 130,9 / 185,1 | 124,3 / 127,9 / 185,7 | 126,0 / 130,3 / 184,4 | 118,4 / 122,4 / 176,7 |
| Aberto claro | Individual | 3,4 / 13,1 / 31,6 | 8,4 / 42,2 / 64,3 | 7,8 / 43,8 / 65,8 | 4,9 / 38,6 / 63,8 | 3,7 / 38,0 / 63,4 |
| Aberto claro | Compartilhada | 60,1 / 61,4 / 89,0 | 74,1 / 77,6 / 107,5 | 69,4 / 72,9 / 106,3 | 71,1 / 74,7 / 107,4 | 72,7 / 76,1 / 108,5 |

No aberto escuro, mover o token levou 32,7 ms até o desenho na prévia individual e 157,3 ms na compartilhada. Após as edições, o P95 até o desenho ficou entre 65,4 e 76,0 ms na prévia individual e entre 176,7 e 185,7 ms na compartilhada. A medição inclui propagação entre abas, cálculo, atualização da memória e desenho. O candidato usou a mesma área gerada pelo Worker para cada vista que entrou na amostra.

Em três corridas independentes do roteiro oficial, a referência marcou 1,8 ms de P95 por token e 14,7 ms de ida e volta nas três. O aberto claro ficou entre 2,8 e 3,4 ms por token e entre 23,6 e 28,9 ms de ida e volta. O aberto escuro ficou entre 6,8 e 7,4 ms por token. Os três mapas cumprem o critério do V1 no roteiro oficial. Os tempos da tabela medem as prévias e as revisões no Encontro, conforme a decisão de 16/12. Os 30 ms do lote independente no aberto escuro seguem para a T-54.

**Comparação com a versão publicada 0.19.5.** Compilei o commit `4afb3d5` como controle local. Nas rotas Criatura, Jogador, Afty, Era de Ouro e Eclesiastes, repliquei a abertura de Encontros sem cena, em planejamento, ativos e finalizados, com a chave `dev_vtt` ausente e ativa. Foram 30 pares de capturas. Com a chave ausente, os 15 pares ficaram iguais pixel a pixel. Com a chave ativa, o texto ficou igual ao separar os três novos controles de mapa (Criar Cena, Importar Mapa e Cenas Salvas). A ordem e a rodada foram preservadas. Próximo Turno levou ao mesmo combatente e manteve a rodada em dez pares de Encontros ativos. As 30 aberturas da candidata preservaram os combatentes e terminaram sem erros de página.

Os roteiros e os dados brutos ficam em `C:\Projetos\Grimorio\t17-lote\`. `t17-previa-encontro.json` guarda as 600 amostras, `t17-previa-benchmark-oficial.json` guarda as três corridas do roteiro oficial, e `v1-comparacao\comparacao.json` guarda os resultados e as 60 capturas da comparação.

## Liberação V1 a V7

| Etapa | Evidência obtida | Dependência restante |
| --- | --- | --- |
| V1 | Guarda C-22 e piso T-62 encontrados em produção. Prévia do Encontro medida no desktop, e as três corridas do benchmark oficial cumprem o critério de 16/12. Comparação com a versão 0.19.5 em 30 pares de capturas nas cinco rotas. Criar cena e voltar à Lista e o fluxo de duas abas já foram verificados. | Roteiro no Android físico. O lote de oito vistas independentes no aberto escuro segue com a T-54. |
| V2 | Mapa A Universal VTT abriu na prévia do Chrome e passou por exportação e leitor externo local. Foundry Legacy e V14 reais, mapa B de dois pisos, recuperação de imagem e pacote com Encontro passaram no leitor e no Playwright. | Conferência manual da matriz RP-1 e roteiro final do pacote pelo autor. |
| V3 | T-67 no ar. Provas locais da guarda, do lance e do co-Mestre. | Rodar T-56 no ambiente de teste com duas contas, modelos 1 e 2. |
| V4 | PGlite aprovou as provas de mídia, visibilidade, movimento e recuperação. | Cliente e projetor T-32/T-55, Worker com R2 e inspeção de rede com contas reais. |
| V5 | Gabarito, seleção de grupo e movimento com Desfazer verificados. Asserts de automação executados. | Sessões por motor e portão T-57. |
| V6 | Prévia UVTT a 375 px sem rolagem lateral. Asserts de toque executados. | Medições, gestos e acessibilidade no Android de referência. |
| V7 | Abertura e provas locais parciais. | Sessão T-61 completa nas quatro listas e por papel. |

## Fechamento técnico de T-18, T-22 e T-23 (19 e 20/12)

Os arquivos de RP-1 ficam em `C:\Projetos\Grimorio\outputs\RP-1-20261207`: `Mapa-A.dam`, `A-Universal.dd2vtt`, `A-Foundry-Legacy.json`, `A-Foundry-Legacy.jpg`, `A-Foundry-V14.json`, `Mapa-B.dam`, `B-Universal_00.dd2vtt` e `B-Universal_01.dd2vtt`. A versão atual do Dungeon Alchemist substituiu a opção Foundry V10 por V14. O adaptador reconhece o novo esquema de um piso e conserva os esquemas anteriores. AutoDungeon 0.4.0 falhou com `MissingMethodException` em `MapEditor.GetMapView()` após a atualização do jogo. A exportação foi possível ao desativar temporariamente o carregamento do BepInEx pela opção de inicialização da Steam.

A opção `--doorstop-enabled false` foi removida com o cliente Steam encerrado e a configuração vazia foi conferida após a reinicialização.

| Prova automatizada | Resultado |
| --- | --- |
| `npm run asserts -- t-vtt` com RP-1 real | 26 arquivos, 4.036 asserts aprovados. |
| `t-vtt-uvtt` | 68 asserts, incluindo 6 do B: agrupamento a partir da ordem invertida, ordenação, geometria e mídia de cada piso, ausência de passagens e aviso. |
| `t-vtt-foundry-da` | 80 asserts, incluindo os exports reais Legacy e V14, grade, escala, paredes, portas, luzes e SHA-256. |
| `vtt-importacao.mjs` (Chrome) | 16 casos aprovados, incluindo a gravação de uma cena com dois pisos do B e suas duas mídias e a importação do V14 embutido. |
| `vtt-passagens.mjs` e `vtt-duas-abas.mjs` | 4 e 30 casos aprovados na sessão anterior. |
| `t-ordem-modulos` e `t-sala-telas` | 157 e 69 asserts aprovados na sessão anterior. |
| Build isolado e ESLint do VTT | Aprovados. |

**Etapa 7.** Na planilha Fila, T-17, T-18, T-22 e T-23 receberam conclusão técnica, com as fórmulas e validações preservadas. T-21, T-38, T-41, T-48 e T-54 passaram para Liberada. T-46 e T-56 já estavam liberadas. Em 20/12, T-14 foi concluída tecnicamente e T-42 ficou Liberada. T-35, T-51, T-58 e T-66 continuam na fila pelas dependências registradas no quadro inicial. As provas manuais, Android físico e ajustes de design são da revisão final do autor. A decisão posterior do autor sobre o lote da T-54 está no [registro da Onda 7](#onda-7).

## Fechamento técnico da T-14 (20/12)

A reação pendente é devolvida pelo planejador, e o movimento confirmado passa a registrar seus pedidos no Registro do Encontro. O aviso e o registro são consequência de uma gravação bem-sucedida pela guarda. O contexto local fornece a sessão atual do combatente para reconhecer Desengajar. O ataque continua aguardando a reação do controlador, conforme o Livro 2.5.2, p.293. A T-42 implementa o fluxo de automação a partir desses pedidos, e a T-32 integra o mapa à RPC de movimento da Sala. O roteiro `asserts/playwright/vtt-movimento.mjs` verifica que o pedido fica após recarregar e que o movimento protegido por Desengajar não registra pedido, sem alterar PV ou PE.

T-14 passou com 97 asserts, sendo 8 novos. A suíte VTT passou com 4.199 asserts em 28 arquivos antes do último assert adicional. `t-ordem-modulos` passou com 160 asserts. ESLint e build isolado aprovados. Os dois cenários Playwright passaram.

## Roteiro único no Android físico

1. Com o Chrome a frio, abrir Encontros em Criatura/Jogador, Afty, Era de Ouro e Eclesiastes. Conferir as telas antigas com `dev_vtt` ausente. Ligar a chave e verificar alternância entre Mapa e Lista e retomada depois de recarregar.
2. Medir a visão no mapa de referência e no mapa aberto, claro e escuro, com oito participantes. Registrar P95 de um token e do ciclo. Metas do Android de referência de 25 ms e 120 ms.
3. Medir fluidez do mapa com névoa, luzes, blocos e tokens durante arrasto, pan e pinça. Registrar FPS, com alvo de pelo menos 30 fps, e observar engasgos ao carregar blocos.
4. Testar pinça nos dois sentidos, pan com um dedo, toque duplo, toque longo de 450 ms, toque simples para selecionar e arrasto de token. Conferir que seleção e arrasto do mapa funcionam sem rolagem lateral. Medir largura e altura dos alvos de toque, com meta de 44 px.
5. Com a ferramenta, a folha inferior, o menu de token e um diálogo abertos, pressionar Voltar em cada estado. Conferir que fecha primeiro a camada de cima, depois volta à tela do Encontro e por último sai da lista.
6. Colocar, mover e desfazer um token e encerrar o próprio turno. Conferir os caminhos de até três toques e as alternativas por toque às informações abertas no hover do desktop.
7. Quando houver Sala de teste com mapa, entrar como jogador no Android. Alternar pisos e Visão Compartilhada, conferir névoa e marcadores visíveis, revogar o acesso e verificar a atualização imediata. Repetir os passos do jogador móvel no roteiro T-61.

## Onda 7

### Decisões e limites da projeção

Em 20/12/2026 o autor aceitou o desempenho da projeção para a estreia, inclusive nos mapas abertos acima de 30 ms. Medição anterior da T-54 no Chrome, código minificado, semente 4108, três corridas, P95 em ms por lote de oito participantes.

| Cena | Projeção completa | Só visão na mesma medição |
| --- | ---: | ---: |
| Referência escura | 21 a 29 | sem medida separada registrada |
| Aberto claro | 48 a 59 | 26 a 36 |
| Aberto escuro | 73 a 84 | 56 a 69 |

O roteiro `vtt-visao-desktop.mjs` mede o Worker da T-17. Na corrida do último build isolado, o P95 por token e o de ida e volta para oito foram 2,3 e 16,9 ms na referência, 3,2 e 26,9 ms no aberto claro e 7,7 e 57 ms no aberto escuro. Há variação entre corridas. No build anterior, com o mesmo cálculo, o aberto claro chegou a 41,5 ms de ida e volta. A tabela acima continua sendo a referência da projeção completa.

### Interfaces para T-55 e T-32

1. No aparelho do Mestre, usar uma entrada própria de Worker e importar `projetarVista(canonico, participante, opcoes, cache)` ou `projetarLote(canonico, participantes, opcoes, { memorias, anteriores, cache })` de `encontros/vtt/projecao.js`. Criar o cache com `criarCacheDaProjecao()`. A geometria de `visao-worker.js` não instala mais um receptor. A entrada local `visao-worker-mapa.js` e `calcularParaMapa` também tratam dados de desenho e observadores do Mestre. Nunca transmitir esses dados auxiliares.
2. Montar uma entrada por cena e piso, com `{ cena, piso, tokens, nevoa, visoes, donos, delegacoes, blocos }`. Cada token leva `{ id, cenaId, piso, x, y, elevacao, lado, escondido, abatido, tipo, nome, pv, pvMax, retrato, sentidos }`. Usar centro em px, lado em células, retrato por SHA e sentidos em metros. A névoa da Sala prevalece. Indexar níveis e donos por combatente. Converter as delegações para C-11, incluindo `encerradaEm` em milissegundos ou nulo, escopo e intervenção. A Sala resolve expirações antes da projeção.
3. Usar `{ conta, papel, controla }` apenas para membros ativos. Os Mestres leem o canônico. Em `controla` entram só personagens próprios, nunca concessões copiadas de uma vista passada. A C-11 decide cada delegação. `controlesDaVista` separa os ids controlados em `meus` e os delegados com permissão de agir em `agir`. Para C-15, cruzar os ids controlados com os tokens atuais. O servidor valida a ação. A ficha não viaja na C-16. O espectador recebe a visão dos personagens do grupo, sem controle nem olhos de criaturas delegadas.
4. Opções de C-16 e da projeção são `visaoCompartilhada` (desligada), `visaoDinamica` (ligada), `visaoNoEscuroEmEscuridaoMagica`, `levado`, `memoriaAnterior`, `elementosAnteriores` e `versaoAlgoritmo`. Separar memória e último estado de portas por Sala, Encontro, conta, época da memória (`memoria`, de `sala_ordem_mestre.memorias`, T-68), cena e piso. No lote, passar os mapas por conta já filtrados para essa partição. Invalidar ao revogar, devolver, expirar, intervir, trocar de papel ou remover. Descartar respostas em voo de época ou versão anterior.
5. A C-04 define `escondida` e `visaoCompartilhada`, ambas falsas por padrão. A fonte compartilhada acrescenta visão até a penumbra para quem já tem presença no piso. Respeita visão, iluminação, escuridão mágica e névoa. A fonte escondida não ilumina nem é entregue. O portador escondido não apaga a fonte. Só a luz percebida entra em `area.elementos.luzes`, com posição atual e id local à vista. Não correlacionar esse id entre revisões nem enviar `presaA`, id canônico ou metadados. A pegada recua 1 px para o contato com a área visível.
6. Usar `gradeDeBlocos` com origem no primeiro mapa ou em (0, 0), blocos de 512 px escalados pela redução em potência de dois e oito por linha. Se a mídia usar outra origem, passar `blocos: { x, y, pxPorBloco }`. Confirmar a convenção com T-28/T-32 ao gerar `p_blocos`. Desde 21/12 (T-56) a convenção é `gradeDaMidia(mapa, manifesto)` de `src/nuvem/sala-midia.js`: a Sala passa sempre essa grade em `blocos`, porque a regra padrão erra o índice quando o mapa está em escala diferente da imagem (`asserts/t-sala-blocos.mjs`). As paredes saem recortadas em um único campo. T-69 define a separação das bordas. Notas de jogador e desenhos têm política própria.
7. Obter mandato com `assumir_projetor` e `VERSAO_ALGORITMO_PROJECAO`. Para cada resultado `{ conta, vista }`, rejeitar vista nula, conferir `medirVista` e normalizar o lote com `normalizarLoteDeVistas`. Enviar a `gravar_vistas(p_sala, p_aparelho, p_versao_canonica, p_lote)` itens `{ conta, cenaId, piso, epoca, area, tokens, blocos }` com id de piso explícito e `epoca_vista` atual. Sem presença, enviar área nula e listas vazias. Em Vista Velha, reler e recalcular. A coluna `barra` guarda a faixa recalculada pelo banco. Para PV exatos de criatura com Mover e Agir, combinar a posição atual com a sessão e a ficha autorizadas. Ver [guia da Sala](nuvem-supabase.md#vista-de-criatura-delegada).
8. Para a Prévia, fornecer `sala.previaDeJogador = { participantes, delegacoes }` ao Encontro. Cada opção tem `{ id, rotulo, epoca, memoria, participante }`. Sem lista explícita, a tela usa os membros ativos da Sala. Fora dela, um participante por personagem e o espectador. O Encontro fornece os sentidos, as duas opções de visão e os participantes em `contexto.previaDeJogador`. Manter a guarda `dev_vtt` e a exigência de `fonteVtt` na Sala.

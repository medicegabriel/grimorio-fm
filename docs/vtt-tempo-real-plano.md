# VTT: plano para redesenhar o tempo real da Sala

Escrito em 2026-12-22, a pedido do autor. A decisão A2 aceita o estado atual por enquanto e pede este plano. **Nada daqui foi
feito.** A medição que deu origem está em `docs/vtt-t36-medicao.md`.

## Resumo

| Pergunta | Resposta |
|---|---|
| Dá para ficar em 30 mensagens por segundo? | **Sim para cada ação sozinha** (o pior caso cai de 164 para 18). Várias pessoas agindo no mesmo segundo ainda deram 35, e só a etapa 5, opcional, baixa isso. |
| Dá para ficar em 10.000 por sessão? | **Não, com 8 pessoas.** O redesenho leva de 37.741 para cerca de 19.200. O próprio sistema de contagem impede ir muito além (parte 4). |
| Quanto dinheiro economiza? | Quase nada: uma sessão além da cota custa uns 9 centavos de dólar, e passaria a custar uns 5. |
| Então para que serve? | Folga nos picos e o dobro de sessões no mesmo plano: de 132 para 260 por mês no Pro. |
| Quanto custa fazer? | Uns 16 dias de trabalho, em 7 etapas. As duas primeiras (2 dias) valem sozinhas. |
| Recomendação | Não começar antes da estreia. Começar quando um dos sinais da parte 7 aparecer, e trocar a meta agora. |

**De onde vêm os números.** São simulações no computador, com o banco e os módulos de verdade da Sala, mas sem o Supabase real.
A mesa simulada tem 8 pessoas (2 Mestres, 5 jogadores, 1 espectador) e 1.751 ações em 3 horas. Onde não houve simulação está
escrito "estimativa".

**Por que 164 e 37.741, e não 168 e 39.899.** Repeti a medição no código de hoje (commit `23102db`). O pico caiu para 164, e a sessão
em uns 1.800, por um corte que já entrou no `salas.sql` (o do `finalizado_em`). As outras 354 mensagens a menos vêm de mudanças
feitas depois da T-36, sem causa isolada. O "antes" deste plano é o de hoje.

---

## Parte 1. Como funciona hoje

Pense no banco como um quadro na parede com várias folhas: a do Encontro, a dos resumos (a barrinha de Vida), a das fichas, a
do Registro, a das peças do mapa. Cada aparelho diz ao Supabase quais folhas acompanha. Quando uma **linha** de uma folha
muda, o Supabase manda a linha nova a cada aparelho que pode lê-la.

**Exemplo de mesa.** Lia rola Percepção e tira 17. O banco escreve duas linhas: a completa, que os dois Mestres e a Lia
leem (3 mensagens), e a pública, que as 8 pessoas leem (8 mensagens). Uma rolagem custa **11 mensagens**.

O Supabase conta assim:

- linha que mudou: 1 mensagem para cada aparelho que escuta e pode ler
- aviso avulso (Broadcast, o que o ping usa): 1 do envio mais 1 por aparelho que recebe

O que é bom hoje e **não pode se perder**:

- **O segredo é guardado no banco.** Quando o Ogro Oculto muda, o jogador não recebe nada, nem abrindo as ferramentas do
  navegador.
- **O dado já vem na mensagem.** Na ficha, no resumo e no Registro, o aparelho não precisa perguntar de novo.

O mapa já funciona de outro jeito: em `sala-vtt.js` e `sala-projetor.js` a mensagem serve só de campainha. O aparelho joga o
conteúdo fora, espera um instante (120 ms no mapa, 150 ms no projetor) e lê o banco. O redesenho leva essa ideia para a
Sala inteira.

---

## Parte 2. Por que 168 no pico

O pico é o dano em área. **Exemplo:** Rui solta uma bola de fogo em 8 alvos, um deles Oculto. O Mestre confirma, e hoje saem
17 envios separados do aparelho dele: 1 do Encontro com as 8 fichas, 8 de resumo e 8 do Registro.

| O que muda | Mensagens |
|---|---|
| Registro público: 7 linhas (a do Oculto não vai), para 8 pessoas | 56 |
| Resumos: a barra só muda quando troca de faixa, em média 5 linhas para 8 pessoas | 40 |
| Fichas dos 8 alvos, para os Mestres e os donos | 20 |
| Registro completo, para os Mestres e os donos | 20 |
| Barra de Vida nas peças do mapa | 12 |
| Encontro, para os 2 Mestres | 4 |
| **Total de uma bola de fogo** | **152** |

A pior das duas bolas de fogo medidas deu 164. Antes do corte já feito, eram mais 4: os 168.

O problema não é o tamanho do dado. É a **multiplicação**: muitas linhas vezes muitas pessoas. No site os 8 envios do
Registro saem em fila, então o pico real fica entre uns 90 e 164, conforme a internet do Mestre.

---

## Parte 3. Por que 39.899 na sessão

| Ação | Vezes em 3 horas | Mensagens por vez | Total |
|---|---|---|---|
| Próximo Turno | 320 | 33 | 10.702 |
| Jogador move o próprio token | 240 | 24 | 5.800 |
| Rolagem | 500 | 11 | 5.500 |
| Dano em área | 30 | 152 | 4.560 |
| Jogador muda a própria Vida | 150 | 14 | 2.100 |
| Mestre move criatura | 160 | 12 | 1.920 |
| Mestre move personagem | 40 | 42 | 1.673 |
| Abrir ou fechar porta | 30 | 50 | 1.500 |
| Ping | 120 | 12 | 1.440 |
| Todo o resto | 161 | | 2.546 |
| **Total** | **1.751** | **média 21,6** | **37.741** |

Três desperdícios aparecem aí:

1. **Uma linha por mudança.** O Próximo Turno muda a vez, a ordem, o Registro e vários resumos. Cada linha vai a cada pessoa.
2. **O aviso da imagem recortada.** Quando Lia anda e a área dela muda, o mapa dela é recortado e enviado de novo. Cada
   pedaço enviado avisa os dois Mestres, que não precisam saber. Abrir uma porta gasta 32 das 50 mensagens só nisso.
3. **O Mestre escuta a mesma folha duas vezes.** O mapa e o projetor abrem escutas separadas para as mesmas tabelas. São
   cerca de 3.600 mensagens na sessão, se o Supabase contar por escuta. A regra oficial fala em "cliente", então talvez isso
   nem seja cobrado. A etapa 0 descobre.

**Uma correção na medição.** O "dano em um alvo só" foi medido num alvo Oculto, que os jogadores não veem (8 mensagens). Num
alvo visível são 16. Se os 90 da sessão fossem visíveis, o total subiria 720 (cerca de 2%). Não muda nenhuma conclusão.

---

## Parte 4. As metas são alcançáveis?

### 10.000 por sessão: não

A conta de referência: cada ação vira **um** aviso, que chega a todos. Com 8 pessoas são 9 mensagens (1 do envio
mais 8 entregas).

> 1.751 ações x 9 mensagens = **15.759**

Já passa dos 10.000 antes de qualquer imperfeição. Ações sobre criatura Oculta custam menos (só os Mestres ouvem), mas são a
minoria. Para caber, cada ação teria de custar menos de 6 mensagens, e isso não
fecha quando 8 pessoas precisam ficar sabendo da maioria delas.

| Pessoas na Sala | Um aviso por ação, para todos | Com as etapas 0 a 4 |
|---|---|---|
| 8 (2 Mestres, 5 jogadores, 1 espectador) | 15.759 | 19.194 |
| 5 (1 Mestre, 4 jogadores) | 10.506 | cerca de 13.000 |
| 4 (1 Mestre, 3 jogadores) | 8.755 | não simulado |

**De onde veio o 10.000.** O plano do VTT chutou "mil ações vezes umas dez entregas cada". O erro foi no número de ações: a
sessão simulada tem 1.751. Com o redesenho a média fica em 10,8 por ação, quase as dez que o plano imaginou.

### 30 por segundo: sim, com uma ressalva

- **Uma ação de cada vez:** cabe. A bola de fogo cai para 18 no pior caso, e o Próximo Turno para 9.
- **Várias ações no mesmo segundo:** nem sempre. Dois movimentos, uma rolagem e a virada de rodada juntos deram 35. Três
  pessoas dando ping no mesmo segundo dão 36, e nenhuma etapa muda isso.
- **A abertura da Sala** fica de fora: é uma vez só, e o tempo entre os passos não foi simulado.

### A meta nova que proponho

| Meta | Hoje | Proposta |
|---|---|---|
| Pico de uma ação isolada | 164 | até 30 |
| Pico com várias pessoas agindo juntas | 65 | até 60 |
| Média por ação, com 8 pessoas | 21,6 | até 12 |
| Sessão de 3 horas, com 8 pessoas | 37.741 | até 21.000 |

A média por ação é a melhor das quatro: não depende de a mesa ser agitada ou calma.

### E se os 10.000 fossem obrigatórios?

Só trocando quem entrega as mensagens. A Cloudflare tem um serviço (Durable Objects) que não cobra as mensagens que saem.
Seria um servidor nosso no meio da Sala, com login, troca de permissão e queda de conexão refeitos lá. É outra obra, com mais
um serviço para manter. **Não recomendo**: a economia é de centavos.

---

## Parte 5. Como ficaria

A ideia em uma frase: **em vez de entregar cada linha a cada pessoa, o banco toca uma campainha por ação, e cada aparelho vai
buscar o que é dele.**

### A campainha

**Exemplo.** O Mestre aperta Próximo Turno. Hoje saem 33 mensagens. Com a campainha:

1. O banco grava tudo (a vez, a ordem, o Registro) de uma vez.
2. No fim, toca **uma** campainha para a Sala: 1 envio mais 8 entregas, **9 mensagens**.
3. Cada aparelho pergunta: "o que mudou desde a última vez que olhei?"
4. O banco responde a cada um só o que ele pode ver, com as mesmas regras de hoje.

A pergunta do passo 3 é uma leitura comum, que não conta como mensagem.

### A campainha não conta nada

Ela vai **vazia**: sem nome, sem número, sem tipo de mudança. E toca só para quem tem algo a ler:

| O que aconteceu | Quem ouve | Mensagens |
|---|---|---|
| O Ogro Oculto andou | só os 2 Mestres | 3 |
| O Lobo andou, e só Lia e Rui o veem | os Mestres, Lia e Rui | 7 |
| Mudou algo que todos podem ler | a Sala inteira | 9 |

Isso importa. Se todos ouvissem a campainha quando o Ogro Oculto anda, um jogador esperto notaria: "tocou e nada mudou, tem
alguém escondido". Por isso a campainha geral só toca quando **todos** têm algo novo.

Pelo mesmo motivo, cada público tem a **sua** numeração. Com uma numeração só, a Lia veria o contador pular de 41 para 43
e saberia que o 42 foi escondido dela.

### Se a campainha não chegar

Celular sem sinal perde campainha. Duas proteções:

- **A numeração:** o aparelho estava no 41 e recebeu o 43. Faltou algo, e ele busca tudo desde o 41.
- **A conferência de tempos em tempos:** a cada 15 segundos (proposta) o aparelho pergunta em que número a Sala está. Hoje o
  documento do Mestre já faz isso a cada 5 segundos e o mapa a cada 45. A parte que cuida de fichas, resumos e Registro
  (`sala-cliente.js`) **não faz**, e passaria a fazer.

### Uma segurança que vem de graça

Se errarmos na conta de quem deve ouvir, a consequência é **atraso**, não vazamento. A pessoa certa fica sem o aviso até a
próxima conferência. O segredo continua protegido, porque quem decide o que cada um lê é a mesma regra de hoje. A exceção é
tocar para gente demais, que daria a pista descrita acima, e é isso que as provas vigiam.

### O preço da troca

- **Uma ida e volta a mais.** Hoje a linha chega pronta. Com a campainha, chega o aviso e o aparelho busca. Estimativa: de
  100 a 200 ms a mais, sem medição. No mapa não muda, porque ele já funciona assim.
- **Mais leituras no banco.** Cada campainha geral gera 8 perguntas quase juntas. Na média da sessão seriam perto de 2 por
  segundo (estimativa). O banco aguenta bem, mas o consumo de dados precisa ser medido: hoje são cerca de 75 MB por sessão.

---

## Parte 6. As etapas

Cada etapa vai ao ar sozinha e tem volta. **Dia** aqui é a mesma unidade das tarefas do plano do VTT, contando código,
prova e revisão. É estimativa.

| Etapa | O que faz | Dias | Sessão | Pior ação isolada |
|---|---|---|---|---|
| hoje | | | 37.741 | 164 |
| 0 | Conferir no Supabase real | 1 | igual | igual |
| 1 | Calar o aviso da imagem recortada | 1 | cerca de 34.000 | 164 |
| 2 | O banco aprende a tocar a campainha, desligada | 3 | igual | igual |
| 3 | Os aparelhos trocam as linhas pela campainha | 5 | 23.334 | 122 |
| 4 | Dano e Vida num envio só | 3 | **19.194** | **18** |
| 5 (opcional) | Juntar campainhas muito próximas | 2 | cerca de 19.100 | 18 |
| 6 | Limpeza | 1 | igual | igual |

A rajada (várias pessoas no mesmo segundo) sai de 65 hoje, fica em 35 nas etapas 3 e 4, e chega a 18 no melhor caso da
etapa 5.

A ordem importa. A etapa 4 parece a mais importante para a bola de fogo, mas **sozinha não reduz nada**: enquanto o
Supabase contar por linha, 8 linhas num envio custam o mesmo que 8 linhas em 8 envios.

### Etapa 0. Conferir no Supabase real (1 dia, mais cerca de 1 hora do autor)

**O que é.** O plano se apoia em regras lidas na documentação. Uma delas a página não esclarece: como é contado o aviso que
sai **de dentro do banco**. Assumi 1 mais o número de ouvintes.

**Na mesa.** Você abre uma Sala de teste com 3 aparelhos, faz o roteiro que já está no fim de `docs/vtt-t36-medicao.md` e
anota o contador do painel antes e depois. Acrescentar 20 pings contados, porque o ping já usa esse tipo de aviso.

**O que se ganha.** Saber se a economia é real, e se a escuta repetida do Mestre é cobrada. O contador da campainha, que usei
numa cópia temporária, entra em `asserts/medicao/tempo-real.mjs` para todas as etapas usarem a mesma régua.

**O que pode dar errado.** O número real ser diferente. Aí o plano é refeito antes de gastar os outros 15 dias.

**Volta.** Nada muda no site.

### Etapa 1. Calar o aviso da imagem recortada (1 dia)

**Como é hoje.** Lia abre a porta, e o mapa recortado de cada jogador é refeito e enviado em pedaços. Cada pedaço avisa os
2 Mestres.

**Como ficaria.** Os Mestres deixam de escutar a tabela das imagens (`sala_midia`). Ela tem um uso legítimo: avisar o
co-Mestre de que a imagem de uma cena nova chegou. No lugar, o aparelho que terminou de enviar a cena manda **um** aviso aos
Mestres, pelo caminho que o ping já usa. Não precisa de SQL.

**O que se ganha.** Cerca de 3.700 mensagens por sessão (10%). Abrir uma porta cai de 50 para 18. O pico não muda.

**O que pode quebrar.** O co-Mestre ver um buraco preto no lugar do mapa quando a cena é enviada com a Sala aberta. Se o
aviso se perder, a releitura de 45 segundos que já existe corrige.

**Como provar.** Dois Mestres, um troca para uma cena nova, e o outro vê a imagem sem recarregar. Repetir com a internet do
co-Mestre caindo no meio, e com um retrato novo.

**Volta.** Voltar a versão anterior do site. O banco não muda.

### Etapa 2. O banco aprende a tocar, desligado (3 dias)

**O que é.** O `salas.sql` ganha a campainha: quem ouve cada mudança, a numeração por público, o toque único no fim de cada
gravação e a pergunta "o que mudou desde o número tal". Tudo atrás de dois interruptores: um geral, como o que já liga o mapa, e uma marca
em cada Sala. A campainha só toca com os dois ligados. A marca permite testar numa Sala só, e o geral é o freio de emergência.

**Na mesa.** Ninguém percebe. Os dois nascem desligados.

**O que se ganha.** Nada em número. Separar o banco do site deixa cada publicação pequena.

**Cuidados já conhecidos.**

- A campainha **não pode** usar a função do ping (`emitir`): ela exige o mapa ligado, e a Sala nova também funciona sem mapa.
- Os canais com época recusam a Sala do modelo antigo (modelo 1). Essa Sala continua como é hoje, sem campainha.
- A numeração faz gravações simultâneas da mesma Sala esperarem uma pela outra por um instante. Sem isso, um número poderia
  aparecer antes da gravação dele, e o aparelho pularia uma mudança para sempre.
- O número que o jogador consegue ler só pode ser o do público dele, em qualquer tabela. Um número único para tudo mostraria os
  saltos e daria a pista do Oculto. Como guardar isso é o ponto de desenho a fechar **antes** de escrever o SQL (anexo).
- Se a campainha falhar, a gravação **não** pode falhar junto. O dano entra, e a conferência periódica avisa depois.

**O que pode quebrar.** Toda gravação da Sala passa por aqui, então um erro no SQL atinge a Sala inteira.

**Como provar.** No banco de teste, com a campainha ligada:

- cada tipo de ação toca exatamente uma vez
- quem ouve é igual a quem pode ler, comparado com as regras de acesso, para todos os papéis
- mudança só em criatura Oculta não toca para jogador nenhum, e o jogador que consulta as tabelas direto não acha salto de número
- com qualquer um dos dois desligado, nada muda na contagem

**Volta.** Desligar o interruptor geral. Uma linha no banco, na hora, sem publicar o site.

### Etapa 3. Os aparelhos trocam as linhas pela campainha (5 dias)

**O que é.** A etapa grande. O aparelho deixa de receber linhas, escuta a campainha e busca o que mudou. Vale por Sala: uma
Sala de teste primeiro, depois as novas, depois todas.

**Na mesa.** O Mestre aperta Próximo Turno e todo mundo vê a vez mudar, como hoje. Por baixo, 9 mensagens em vez de 33.

**Em que ordem trocar, dentro da etapa:**

1. o Registro e o Chat, os mais simples, porque só crescem
2. os resumos, a ordem e o estado
3. as fichas e as sessões
4. o mapa do Mestre e o do jogador
5. o projetor, por último, porque sem ele o mapa dos jogadores para

Enquanto a troca não termina, os dois jeitos convivem e a contagem pode até **subir** na Sala de teste. O número da tabela
só vale com as cinco partes prontas.

**O que se ganha.** De cerca de 34.000 para 23.334 na sessão. O Próximo Turno cai de 33 para 9. A bola de fogo ainda dá
122, porque são 17 envios e cada um toca.

**O que pode quebrar:**

- **Tela parada.** Um aparelho perde a campainha e mostra a Vida antiga. É o risco principal. Cobrem: numeração,
  conferência a cada 15 segundos, e releitura ao voltar a conexão, que já existe.
- **Expulsar alguém.** Hoje, quem é removido descobre pela linha dele. Com a campainha, ela precisa tocar uma última vez no
  canal antigo, para o removido ir ler e descobrir que saiu, e daí em diante só no canal novo.
- **Ler demais.** A cada toque o aparelho deve buscar só o que mudou. Se reler a Sala inteira toda vez, trocamos mensagens
  por consumo de dados, e pode ficar pior.
- **Lentidão.** Meta proposta: a mudança aparece na tela dos outros em até meio segundo numa internet comum.
- **Versão antiga aberta.** Quem está com a página velha ainda espera linhas. As tabelas continuam publicadas até a etapa 6,
  então ele segue funcionando.

**Como provar.** As provas da Sala que já existem, nos dois jeitos. Depois, no navegador: derrubar a internet do jogador
durante 3 turnos e conferir que ele volta certo, expulsar no meio do combate, rebaixar um co-Mestre, trocar de conta no mesmo
aparelho. E, na aba Rede do jogador, conferir que nada aparece quando só o Oculto age.

**Volta.** Desligar a marca da Sala, ou o interruptor geral para todas. O aparelho percebe na conferência seguinte e volta a escutar as linhas, sem recarregar.

### Etapa 4. Dano e Vida num envio só (3 dias)

**Como é hoje.** A bola de fogo em 8 alvos são 17 envios. Se a internet do Mestre cair no 9º, o dano entrou, mas parte do
Registro só aparece quando a conexão volta.

**Como ficaria.** O envio do Encontro, que já leva as 8 fichas juntas, leva também os 8 resumos e as 8 linhas do Registro.
Entra tudo ou nada. O mesmo vale para o jogador que muda a própria Vida, hoje 2 envios.

**O que se ganha.**

- a bola de fogo cai de 122 para **18** no pior caso, e de 118 para 14 na média
- a sessão cai para 19.194
- o Registro nunca mais fica pela metade, o que é bom mesmo sem pensar em mensagens

**O que pode quebrar:**

- **Dano em dobro ou linha repetida** quando o envio é refeito por queda de internet. O código único de cada operação, que já
  existe, tem de continuar valendo para as linhas do Registro que vão junto.
- **O Desfazer**, que depende de achar cada linha do Registro.
- **Pedido de jogador aceito pelo Mestre**, que segue um caminho próprio. Fica de fora desta etapa.
- **Fila sem internet.** Um envio guardado no formato antigo precisa ser aceito depois da atualização.
- O número da versão do site na Sala (`BUILD_DA_SALA`) sobe, porque o formato do envio muda.

**Como provar.** Bola de fogo em 8 alvos com a internet cortada antes, durante e depois do envio: sempre 8 danos e 8 linhas,
nunca 7 nem 16. Depois Desfazer, e repetir com o co-Mestre agindo junto.

**Volta.** O banco aceita os dois formatos. Voltar a versão do site basta.

### Etapa 5, opcional. Juntar campainhas muito próximas (2 dias)

**O problema.** Lia anda, Rui rola e o Mestre passa o turno no mesmo segundo: 35 mensagens.

**Como ficaria.** Se a campainha tocou para aquele público há menos de meio segundo, o banco não toca de novo. Para nada se
perder, cada aparelho que ouviu busca **duas vezes**: na hora, e outra vez pouco depois do meio segundo. A segunda busca pega
o que chegou no intervalo.

**O que se ganha.** No melhor caso a rajada cai de 35 para 18. Na sessão quase nada muda. Este mecanismo **não foi simulado**: a
conta supõe a junção perfeita de todos os públicos, e aqui um toque só dos Mestres seguido de um geral ainda custa os dois
(3 mais 9). A internet real também espalha as ações. O ganho deve ficar entre 18 e 35.

**O que pode quebrar.** A mudança que cai no meio segundo aparece com até uns 700 ms de atraso. E é a etapa mais fácil de
errar: se a gravação demorar mais que a segunda busca, a mudança só aparece na conferência de 15 segundos.

**Como provar.** Centenas de gravações com intervalos sorteados, conferindo que todos os aparelhos terminam iguais ao banco
antes da conferência periódica.

**Volta.** Colocar o intervalo em zero, no banco.

**Recomendação.** Só fazer se a medição real, depois da etapa 4, mostrar picos que incomodem.

### Etapa 6. Limpeza (1 dia, pelo menos um mês depois)

**O que é.** Tirar da publicação do Supabase as tabelas que só o modelo novo usa, e apagar do site as escutas antigas.

**O que se ganha.** Nenhuma mensagem. Menos código para manter e menos trabalho interno do banco.

**O que fica.** As 8 tabelas básicas (membros, estado, ordem, resumos, fichas, compartilhamentos e os dois Registros)
continuam publicadas enquanto existir Sala do modelo antigo.

**O que pode quebrar.** Quem estiver com uma página muito antiga para de receber atualização. Por isso ela é a última, e
depois de subir a versão mínima da Sala.

**Volta.** É a mais trabalhosa: recolocar as tabelas na publicação e voltar a versão do site.

---

## Parte 7. Quando vale a pena começar

O limite do Pro é de 5 milhões de mensagens por mês e 2.500 por segundo, somando todas as Salas.

| | Hoje | Depois da etapa 4 |
|---|---|---|
| Sessões de 3 horas por mês | 132 | 260 |
| Salas em bola de fogo no mesmo segundo | 15 | 138 |
| Custo de uma sessão além da cota | US$ 0,09 | US$ 0,05 |

Com o teto de gasto ligado (sua decisão A3), passar da cota não gera cobrança: o tempo real pode parar até o mês virar. É
esse o risco que o redesenho afasta.

**Sinais para começar** (basta um):

1. mais de 90 sessões num mês, ou o painel passar de 3,5 milhões de mensagens (70% da cota)
2. alguém cair da Sala por excesso de mensagens (aparece como `tenant_events` nos registros do Supabase)
3. mesas maiores que 8 pessoas, porque o custo cresce com o número de pessoas
4. querer mostrar o token andando enquanto o Mestre arrasta. Isso não existe hoje, custaria umas 28 mensagens por segundo por
   token e gastaria sozinho a folga dos picos

**Atenção ao plano grátis.** Ele aceita 100 mensagens por segundo no projeto inteiro. Enquanto o Pro não for assinado, uma
bola de fogo em 8 alvos pode derrubar as conexões por um instante. Elas voltam sozinhas.

---

## Parte 8. O que preciso que você decida

**T1. A meta.**
- **A (recomendo):** trocar pela da parte 4. Exemplo: Próximo Turno com 9 mensagens e sessão com 19.200 passam como aprovados.
- **B:** manter 30 e 10.000. O redesenho inteiro ficaria pronto e ainda reprovado.

**T2. Quando começar.**
- **A (recomendo):** esperar um sinal da parte 7. Exemplo: com 20 sessões por mês você usa 15% da cota, e esses 16 dias rendem
  mais em outra coisa.
- **B:** fazer já as etapas 0 e 1, 2 dias. Exemplo: abrir uma porta cai de 50 para 18, e você fica sabendo a conta real.
- **C:** fazer tudo antes da estreia. Mexe na parte mais delicada da Sala logo antes de abrir ao público.

**T3. O atraso na etapa 5** (só se ela for feita).
- **A (recomendo):** sem juntar. Exemplo: três pessoas agem juntas, todos veem na hora, e o pico chega a 35.
- **B:** juntar em meio segundo. O pico fica entre 18 e 35, e a última das três ações pode aparecer com até 0,7 segundo de atraso.

---

## Anexo técnico, para quem for executar

**O que foi conferido no código (commit `23102db`).**

- `sala-cliente.js` escuta 8 tabelas no canal `sala:<id>`, com o Presence no mesmo canal, e aplica a linha recebida. Serve ao
  modelo 1 e ao 2. Relê tudo quando `sala_estado.versao` sobe e a cada inscrição, sem releitura periódica.
- `sala-vtt.js` escuta 6 tabelas no Mestre e 4 no jogador, em `sala:<id>:todos:<época>`, como sinal. `RELER_MS` é 45 s.
- `sala-projetor.js` escuta 7 tabelas no tópico pessoal do Mestre, também como sinal, e compara a versão canônica a cada 4 s.
- `sala-lance.js` escuta `sala_encontro` em `sala:<id>:mestres:<época>` e confere a versão a cada 5 s.
- `sala-rede.js` tem `seguirMestres`, que troca de tópico quando a época dos Mestres anda.
- `salas.sql`: `gravar_encontro` já grava documento, sessões e eventos numa transação. `publicar_resumo` e `gravar_operacao`
  são chamadas à parte, uma por alvo (`registrarDaAcao` e a parte 4 de `sincronizar`, em `sala-encontro.js`).
- `pode_ouvir` só aceita modelo 2, com época. `emitir` exige `vtt_mapa`.

**Desenho sugerido da campainha.**

- Gatilhos por tabela anotam o público da transação, e um gatilho adiado para o fim dela manda um `realtime.send` por tópico. Se
  todas as contas ativas têm algo a ler, vai `todos`. Senão, `mestres` e os tópicos `p` das contas atingidas.
- O corpo leva só o número daquele público. O número sobe na mesma transação, com trava de linha por Sala.
- A leitura do que mudou roda com os direitos de quem chama (`security invoker`), para a RLS cortar. As linhas entram no
  `aoEvento` de hoje.
- **A fechar na etapa 2: onde mora o carimbo de cada mudança.** Uma coluna com contador único nas tabelas não serve, porque a função
  `security invoker` exige que o jogador a leia, e os saltos contam o que foi escondido. Caminho a avaliar primeiro: contadores por
  público e por grupo (Registro, resumos, fichas, mapa) numa tabela à parte, cada linha legível só pelo seu público. O aparelho
  relê o grupo que andou e, nas fichas, compara a `versao` antes de baixar o conteúdo.
- `sala_estado.versao` continua: é ela que avisa que uma linha **deixou** de poder ser lida.
- Conferir no projeto real se `realtime.send` engole o próprio erro. Se não engolir, isolar a chamada.

**Regra de contagem da simulação.** Todas as gravações de uma transação viram um toque. `mestres` custa 3, cada conta
avulsa 2, `todos` 9. Quem lê cada linha foi perguntado à RLS de verdade, em PGlite. Resultados (já com 216 de Presence, que é
hipótese da T-36):

| Variante | Sessão | Pior ação | Rajada |
|---|---|---|---|
| Hoje | 37.741 | 164 | 65 |
| Hoje, com escuta única por aparelho | 34.125 | 154 | 59 |
| Campainha, ainda com o aviso das imagens | 28.914 | 122 | 35 |
| Campainha, sem o aviso das imagens (etapas 1 a 3) | 23.334 | 122 | 35 |
| Mais o envio único de dano e Vida (etapa 4) | 19.194 | 18 | 35 |
| Mais uma junção perfeita de 500 ms (melhor caso da etapa 5) | 19.130 | 18 | 18 |

A linha da etapa 1 na parte 6 (cerca de 34.000) é conta: o total de hoje menos as mensagens de `sala_midia` nas três ações que
a usam. A simulação não tem o tempo de rede, então os picos reais tendem a ser menores, e a junção da etapa 5 menos eficiente.
A mesa de 5 pessoas foi obtida tirando o co-Mestre, um jogador e o espectador da mesma medição.

**Fontes, lidas em 2026-12-22.** Contagem: https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages .
Limites: https://supabase.com/docs/guides/realtime/limits . Broadcast como caminho recomendado para escala:
https://supabase.com/docs/guides/realtime/subscribing-to-database-changes . Durable Objects:
https://developers.cloudflare.com/durable-objects/platform/pricing/ .

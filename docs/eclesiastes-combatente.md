# Combatente em Eclesiastes

Fonte: `Combatente_Unificado_1-26_Final.md`, recebido em 2026-11-28,
SHA-256 `20f12ab42df1badad1b6c27e2ec23299880020d49f52f75ab495dda980fc6a23`.
Os identificadores C004 a C200 do documento foram mantidos no catálogo.

[Levantamento do catálogo publicado em d7438c2](eclesiastes-combatente-poderes.md) · [Reconciliação local com a V16](eclesiastes-combatente-v16.md)

## Estado local na V16

O catálogo local tem 248 escolhas, quatro bases e Armadilhas como fundamento automático pelo primeiro modelo. A matriz da V16 registra os IDs, os efeitos assistidos e as decisões pendentes. As fichas salvas mantêm o identificador de sua escolha, inclusive quando a mudança de nível ou de antecedente passa a exigir revisão da ficha.

As linhas de ataque em combate pedem a Defesa do alvo. A margem natural soma +10 uma vez. O crítico exige que o total supere a Defesa em pelo menos 10. Carga Amaldiçoada pertence à arma e é consumida mesmo no erro. As parcelas sacrificadas do Ataque Concentrado não repetem as cargas. En Garde usa metade do BT desde N5. A entrada em postura consome Ação Bônus, ou Ação Livre com Preparação Rápida, além dos PP indicados.

Armadilhas calcula custos, CDs e integridade por mecanismo e registra as ativações após a confirmação da mesa. O Motor registra Carga e Mira por arma de fogo, aplica as alterações de Emperrar e os disparos. Golpe Pessoal cobra 3 PP por dado Elemental e cobra 4 PP por Conjurador quando a ficha possui Ataque Amaldiçoado. A conjuração após acerto conserva o custo normal em PE do Feitiço. As cinco Artes antigas saíram do painel independente.

O Encontro aplica Discurso Motivador e registra reações de Retirada para os aliados confirmados. Planejamento usa poderes gerais temporários. A ficha registra percurso de Escaramuça, troca de grupos de armas e pistas. A matriz de implementação identifica as confirmações de mesa e as pendências de design por rota.

Revisão aplicada em 2026-12-10: `Eclesiastes_Combatente_Planejamento_Unificado_09-12-2026_V2_Posturas.md`,
Parte A (seções A1 a A12). A seção "Revisão de 09/12/2026" abaixo lista o que entrou e as
decisões tomadas onde o documento deixava pendência.

## Aquisição antes da reconciliação V16

- Há 193 poderes regulares escolhíveis. Fluxo Perfeito volta na faixa 13
  como avanço de Fluxo e Autossuficiente passa de escolha a base. A revisão
  de 09/12 tirou a Postura do Dragão e acrescentou sete poderes.
- As quatro bases são Artes do Combate com Golpe Pessoal no nível 1,
  Duelo no 5, Durão no 13 e Autossuficiente no 20. Ataque Extra é um
  Talento de nível 5, com 3 PE e um uso por ação Atacar.
- Os aprimoramentos de Acerto e Defesa (Especialização Avançada no 17,
  Maestria Marcial no 21 e Domínio Absoluto no 26) saíram na revisão. O
  mecanismo de fonte continua em `progressao.js`, com a lista vazia.
- Linhagens são afinidades. Antecedentes contam escolhas distintas e
  persistentes. Bases podem cumprir requisitos nominais, mas não contam
  para o total da linhagem. Arma Amaldiçoada, escolhida a partir do nível 2,
  dá acesso aos poderes de Guerreiro Amaldiçoado. A ficha pode adquirir essa
  distinção mesmo que já tenha uma ou mais distinções de Lutador.
- Luta reconhece o treino que todo jogador tem em Ataques Desarmados.
  Pontaria usa treinamento no ataque a distância. Iniciativa
  reconhece a fonte existente que concede BT ao teste. Guerra e o Talento
  Surto de Ação ficam para conferência manual. Alma Livre para o Combatente
  da edição foi retirada até definição específica do autor.
- Na leitura de fichas antigas, equivalentes preservam a seleção e antigas
  posturas conhecidas passam a escolhas individuais. Escolhas sem
  correspondência são sinalizadas no criador e liberam a vaga antiga. O
  mesmo vale para a Postura do Dragão e os aprimoramentos retirados
  (`migrarCombatenteEcl`), com o nome legível no aviso.

## Histórico de cálculo e sessão anterior à V16

### Ataque Concentrado e Surto de Ação (2027-01-01)

Em **Ações → Dano**, o Ataque Concentrado oferece `1×`, `2×` e `3×` parcelas em um único ataque. A combinação disponível de menor custo entra na legenda. Um Ataque Extra usa 3 PE. O Surto usa 12 PE, ou 10 com Aventureiro Ávido, e admite um uso por rodada e metade do Bônus de Treinamento por Descanso Longo, arredondada para baixo. Um Ataque Extra da ação sacrificada pelo Surto exige o próprio custo e uso elegível.

Informe a Defesa do Alvo nos modos de Ataque Concentrado e Fio do Vazio. A margem natural acrescenta +10 ao Acerto desses modos. O crítico usa a diferença de pelo menos 10 sobre a Defesa. A rolagem de dano usa esse resultado e consome o ataque pendente. O Fio é preparado em Feitiços e reúne cinco parcelas de dano-base no disparo da Sniper. Seus três bônus de dano dobram uma vez. A ficha de Ciel registra a distribuição de pontos e a recarga. [Ciel Lucielus](ciel-lucielus.md)

Acerto e Defesa somam as fontes ativas, inclusive as da mesma faixa ou de
classes diferentes. T usa metade do modificador da Técnica a partir do nível
9 e B usa metade do BT a partir do nível 13. Ambos arredondam para baixo com
mínimo zero. As penalidades entram na conta. Os bônus de especialização
também somam em Dano e perícias, sem teto acumulado.

Preparo máximo é o nível real de Combatente + BT da ficha. Fluxo gera
1 PP temporário, ou 2 do nível 13 em diante, no início do próximo turno
após um turno com ataque. Fluxo Perfeito soma 3 se todos os ataques
daquele turno acertaram. A ficha registra as rolagens de ataque e o
jogador confirma os acertos ou registra ataques feitos na mesa. Os PP
temporários expiram no fim do turno e pagam custos antes da reserva.
Renovação pelo Sangue recupera 1 PP após registro de crítico ou abate
hostil, uma vez por rodada.

Em **Ações → Dano**, cada arma tem o mesmo fluxo de **Atacar** e **Dano**.
O seletor da linha também oferece Ataque Extra e Golpe Relâmpago conforme
os poderes da ficha. As configurações ficam nos cartões recolhíveis abaixo.

Em **Combatente → Duelo**, escolha um alvo. A preparação ocupa uma ação
comum, começa em 2 PE e dá +15 de dano contra ele. A cada quatro níveis
após a aquisição, fica disponível mais uma compra de +2 de dano por 1 PE.
Escolha o alvo de Duelo na linha da arma antes de atacar. Rolar **Dano**
confirma o acerto, soma o bônus e recupera 1 PP. Use **Errou** para encerrar
a tentativa. A opção **Outro Alvo** gasta 1 PP ao atacar.

Configure a arma e as propriedades em **Golpe Pessoal**. Marque **Golpe Pessoal**
na linha da arma escolhida antes de **Atacar**. O custo em PP é aplicado nessa
rolagem. As propriedades de dano entram no mesmo botão **Dano**, junto do bônus
de Duelo quando os dois foram selecionados. A configuração tem custo mínimo de
1 PP, com um uso por rodada. Autossuficiente fornece 6 PP para aquele golpe ou 12
uma vez por cena. Conjurador cobra 6 PP na preparação e o PE do Feitiço
por pontos após o acerto, com ND até BT e ação comum, de movimento,
bônus ou livre. Elemental oferece rolagens separadas após o dano do
golpe. Longo custa 1 PP por +1,5 m no corpo a corpo e 3 PP por +9 m
nos ataques à distância, incluindo armas de arremesso. Desfocado dá
−4 no Acerto e concede um crédito de 2 PP por
aplicação, até três aplicações no mesmo Golpe Pessoal. O destino das
Artes e das propriedades antigas permanece na fila.

Durão usa o dano integral, com custo-base de 6 PE, ou 4 PE com Determinação
Inabalável e metade dos PV ou menos. A ordem é metade por Durão, RD e
Resistência. Armadilhas registra o local e cobra 3 PE. A mesa confirma o
acionamento.

Cada postura cobra a própria entrada em PP (tabela abaixo), e Estilo Único
tira 2 PP da postura escolhida. Castigo de Ferro tem os botões Retaliar e
Encerrar e Retaliar e Manter (1 PP).

Efeitos que dependem de posição, alvos, reações, condições de manutenção
ou gatilhos da mesa conservam o texto do documento. O painel registra
alguns desses eventos, como acertar Golpe Descendente ou declarar
deslocamento para Aríete. A ficha ainda não confirma automaticamente
execução de manobras, efeitos em aliados, venenos, companheiros ou todas
as interações de postura. As provisões editoriais do documento
continuam sujeitas a revisão de mesa.

## Revisão de 09/12/2026

### Posturas

Postura é todo poder com `entrada` no catálogo (En Garde inclusive). São 17,
10 de nível 5 e 7 de nível 13. A entrada é paga uma vez, sem manutenção.

| Postura | Nível | Requisito além do nível | Entrada | Automático na ficha |
|---|---:|---|---:|---|
| Muralha Intransponível | 5 | nenhum | 5 PP | +2 Defesa, RD Geral 4 |
| Torre Inabalável | 5 | uma postura ou Guardião | 4 PP | imunidade a movimento forçado, B de Defesa no 13º com três de Guardião |
| Postura da Terra | 13 | Muralha e Torre | 7 PP | RD Geral 6 (+2 a cada 4 níveis), +2 para resistir a Empurrar |
| Armamento Pesado | 5 | uma postura ou Mestre de Armas | 5 PP | +2 Fortitude, +3 de dano (+3 a cada 4 níveis) |
| En Garde | 5 | Esgrimista e mais um de Esgrima | 5 PP | +2 Defesa (+1 a cada 4 níveis), +1 de margem (+2 no 13º) |
| Postura do Sol | 13 | Armamento ou En Garde | 6 PP | +3 Acerto (+1 a cada 4 níveis), +1 dado, −4 Defesa |
| Postura da Devastação | 13 | Armamento ou En Garde | 7 PP | texto, acúmulo até o BT |
| Aríete Implacável | 5 | nenhum | 5 PP | texto |
| Aríete Sísmico | 13 | Aríete e Armamento | 8 PP | texto, CD de Técnica |
| Castigo de Ferro | 5 | nenhum | 3 PP | botões de retaliação |
| Sequência Blindada | 13 | Muralha ou Castigo, Força 20 | 8 PP | texto |
| Provocação Petulante | 5 | uma postura ou Guardião | 5 PP | texto, CD de Técnica |
| Alicerce Contra-Técnica | 5 | uma postura ou Guardião | 5 PP | texto, RD 10 contra Feitiços (+4 a cada 4 níveis) |
| Quebra-Técnica | 13 | Alicerce | 6 PP | texto |
| Postura da Lua | 5 | uma postura, Guardião ou Esgrima | 4 PP | +2 Defesa e −2 Acerto (os dois sobem 1 a cada 4 níveis) |
| Foco de Batalha | 5 | nenhum | 3 PP | texto |
| Postura do Céu | 13 | Foco e Lua | 9 PP | alcance dobrado, +2 perícias (+1 a cada 4 níveis), 2 PP temporários |

O equipamento exigido durante o uso (escudo, arma de duas mãos, armadura
pesada) é condição da postura, não requisito de aquisição.

### Poderes novos

| Id | Poder | Nível | Requisito |
|---|---|---:|---|
| `ecl_cmb_n201` | Avanço Contínuo | 5 | Bater e Correr |
| `ecl_cmb_n202` | Corrida em Zigue-Zague | 9 | Bater e Correr |
| `ecl_cmb_n203` | Investida em Cadeia | 17 | Corrida em Zigue-Zague |
| `ecl_cmb_n204` | Alicerce Contra-Técnica | 5 | uma postura ou Guardião |
| `ecl_cmb_n205` | Estilo Único | 9 | uma postura conhecida |
| `ecl_cmb_n206` | Recuo Impune | 17 | Recuo Calculado |
| `ecl_cmb_n207` | Desvio de Lâmina | 17 | Ataque Redirecionado |

Os IDs históricos C004 a C200 não foram renumerados. Quebra-Técnica e
Aríete Sísmico reaproveitam `c087` e `c171`.

### Mudanças de nível

Corte Ágil 9 para 5, Passo Fluido 9 para 13, Bravura Final 17 para 13,
Aventureiro Ávido 13 para 9, Muralha, Castigo, Foco e Aríete 2 para 5,
En Garde e Lua 9 para 5, Sol, Terra e Devastação 9 para 13, Sequência
Blindada e Quebra-Técnica para 13.

### Decisões tomadas onde o planejamento deixava pendência

O autor pediu em 2026-12-10 para aplicar tudo e decidir sozinho o que
estivesse em aberto. Cada decisão segue a proposta de trabalho do próprio
documento, salvo onde está dito.

- Bater e Correr fica só com o deslocamento extra, e continuar depois de
  atacar passa ao Avanço Contínuo (N5, sem custo). Corrida em Zigue-Zague
  pede Bater e Correr e vale para a investida. Investida em Cadeia faz uma
  rolagem por criatura, cada criatura uma vez, 1 PE por criatura além da
  primeira, e o deslocamento segue mesmo errando.
- Presença Paralisante dá os 3 PP temporários e o deslocamento juntos. Em
  empate na Iniciativa não conta como primeiro.
- Veneno Potente sobe +1 no 10º, 15º, 20º. Veneno Persistente só consome a
  dose nos ataques que acertam. As propriedades de Mestre Envenenador são
  pagas na preparação.
- Entrada Triunfal vira o discurso motivador: nível de personagem mais o
  dobro do valor de Presença, alcance curto, inclui o próprio usuário, PV
  temporários até o fim da próxima cena, um benefício por descanso.
- Mestre da Infiltração pede Sombra, Ataque Furtivo e mais dois de Assassino.
  Esgrima de Duas Lâminas pede Ambidestria e mais um de Esgrima ou Duas
  Armas. Mestre Caçador transfere a Marca em alcance curto como ação livre.
  Sentinela segue as regras normais de ataque de oportunidade no
  deslocamento. Ataque Amaldiçoado não combina com Conjurador no mesmo
  ataque.
- Bravura Final pode ser usada em uma nova queda, pagando de novo. Potência
  Antes de Cair deixa só um nível de exaustão ao fim da cena (sem a
  inconsciência nem as falhas de morte antigas).
- Mira Destrutiva usa −5. Duelo Irrecusável perde o antigo −T de Acerto e
  fica só com a progressão de dano aprovada.
- Os N17 que substituem Especialização Avançada são Recuo Impune e Desvio de
  Lâmina (opções A e B, a recomendação do documento).
- Custos de ataque adicional aprovados como propostos: Investida Ricochete
  1 PE, Chuva de Lâminas, Remise e Estocada no Flanco 0 PE.
- Posturas: Castigo de Ferro se encerra depois de retaliar, acertando ou
  não, salvo se pagar 1 PP. Devastação limita cada bônus ao BT (Acerto até
  BT e RD ignorada até BT). Sequência Blindada fica em 8 PP com +1 passo no
  13º e +2 a cada quatro níveis. O nome da antiga Tempestade é Aríete
  Sísmico. Alicerce fica com RD 10, +4 a cada quatro níveis, 5 PP. Quebra-
  Técnica é N13, 6 PP, uma vez por rodada, exige acertar antes do teste de
  Concentração, e a falha perde a ação e o custo do Feitiço. Estilo Único
  pode trocar a postura escolhida em interlúdio. Aprender Postura não foi
  criado.
- Determinação Inabalável reduz Durão em 2 PE. O Durão de Eclesiastes custa
  4 PE, então com o desconto fica em 2 PE.

### O que não mudou

- As bases em 1, 5, 13 e 20, o Golpe Pessoal e o Preparo (nível mais BT)
  vieram da atualização do Eclesiastes de 05/12 e ficaram como estavam.
- Os 15 poderes da fila A10.2 e as rotas de A10.4 que o documento lista como
  ainda sem reformulação.

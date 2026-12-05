# Poderes do Combatente no Eclesiastes

Catálogo local em 04/12/2026. São **197 entradas**, com 4 bases automáticas, 187 poderes regulares e 6 aprimoramentos. Personagem e Criatura usam a mesma lista.

O documento traz a descrição exibida no catálogo e os requisitos registrados no criador. A faixa é a aba em que o poder aparece. Quando o requisito real é diferente, o nível de aquisição aparece na própria entrada.

**Motor** indica se o catálogo declara pelo menos um efeito para o Motor de Automação, inclusive em escolhas internas. Há 30 entradas com esse tipo de efeito. A ficha e o Encontro também podem executar efeitos por rotinas próprias. Duelo, Durão, Fluxo e Golpe Pessoal são exemplos. O texto do poder pode incluir gatilhos que a mesa ainda resolve.

| Faixa | Entradas |
| --- | ---: |
| [Bases automáticas](#bases-automáticas) | 4 |
| [Nível 2](#nível-2) | 45 |
| [Nível 5](#nível-5) | 47 |
| [Nível 9](#nível-9) | 43 |
| [Nível 13](#nível-13) | 41 |
| [Nível 17](#nível-17) | 17 |

[Propriedades do Golpe Pessoal](#propriedades-do-golpe-pessoal) · [Guia de uso do Combatente](eclesiastes-combatente.md) · [Pendências da V6](a-fazer.md#eclesiastes-v6-decisões-restantes)

## Bases automáticas

### Artes do Combate

**ID** `ecl_cmb_c007` · Automática no nível 1 · Mestre de Posturas · Motor com efeito declarado

Seus PP máximos são o nível de Combatente + BT. Recupera 1 PP ao eliminar um inimigo hostil relevante, 2 PP ao analisar o campo com ação comum, metade do máximo em descanso curto e todos em descanso longo. Recuperação não ultrapassa o máximo. Quando faz um ataque, você pode desferir seu Golpe Pessoal, uma técnica única, com efeitos determinados por você. Você constrói seu Golpe Pessoal escolhendo efeitos da lista a seguir. Cada efeito possui um custo, e a soma deles será o custo do Golpe Pessoal (mínimo 1 PP). O Golpe Pessoal só pode ser usado com uma arma específica. Quando sobe de nível, você pode reconstruir seu Golpe Pessoal e alterar a arma que ele usa (ou gastar um interlúdio para isso). Só pode ser usado uma vez por rodada. Conhece as cinco Artes: Arremesso Ágil: ao atacar corpo a corpo, gaste 1 PP para atacar um segundo alvo com arma de arremesso como ação livre, uma vez por rodada. Distração Letal: ao atacar, gaste 1 PP, no 9º nível, se acertar, reduz a Defesa do alvo em até T por uma rodada. Reduções dessa arte não se somam entre si. Execução Silenciosa: ao atacar criatura desprevenida, gaste 1 PP para adicionar 1d6 de dano, +1d6 a cada dois pontos completos de mod. de Sabedoria. Golpe Descendente: gaste 1 PP ao atacar corpo a corpo, no 9º nível, ao acertar, recebe T de Defesa até o início do próximo turno. Investida Imediata: ao usar Atacar, gaste 2 PP para aproximar-se até mod. de Sabedoria × 1,5 m sem provocar ataques de oportunidade e executar a investida. Distração Letal e Golpe Descendente são conhecidas desde a aquisição das Artes, mas seus efeitos mecânicos e custos só ficam disponíveis no 9º nível.

### Duelo

**ID** `ecl_cmb_c004` · Automática no nível 5 · Duelista · Motor sem efeito declarado

A partir do 5º nível, gaste 2 PE para escolher um oponente em alcance curto. Até o fim da cena, recebe +15 nas rolagens de dano contra ele. A cada 4 níveis de Combatente, pode gastar +1 PE na ativação para aumentar o dano em +2. Sempre que acertar um golpe no alvo do duelo recebe 1 PP, se atacar alguém que não está em duelo contra você, perde 1 PP.

### Durão

**ID** `ecl_cmb_c005` · Automática no nível 13 · Resiliência · Motor sem efeito declarado

Ao sofrer dano, pode gastar 6 PE para reduzir à metade o dano integral recebido, antes da aplicação da RD. Não pode aplicar Durão mais de uma vez à mesma instância. Depois de Durão, aplique a Redução de Dano e, em seguida, a Resistência, quando aplicável.

### Autossuficiente

**ID** `ecl_cmb_c190` · Automática no nível 20 · Mestre de Armas · Motor com efeito declarado

Tornando-se um mestre das técnicas armadas, você consegue ser autossuficiente na energia para usar seu Golpe Pessoal. Sempre que realizar um Golpe Pessoal, recebe 6 PP temporários para serem usados no ataque. Uma vez por cena, você pode escolher transformar esse valor em 12. Além disso, todos seus ataques causam um dado de dano adicional, do mesmo tipo da arma manuseada.

## Nível 2

### Armadilha: Cabo de Contenção

**ID** `ecl_cmb_c030` · Requer nível 2 de Combatente · Armadilheiro · Motor sem efeito declarado

**Requisitos** Regra Armadilhas

O alvo faz Reflexos (CD Sabedoria). Em sucesso fica caído, em falha fica agarrado. Pode escapar com ação comum e Força ou Acrobacia (CD Sabedoria).

### Armadilha: Estilhaços

**ID** `ecl_cmb_c029` · Requer nível 2 de Combatente · Armadilheiro · Motor sem efeito declarado

**Requisitos** Regra Armadilhas

A criatura que ativa a armadilha sofre 6d6 de perfuração, Reflexos (CD Sabedoria) reduz à metade.

### Armadilha: Garra de Contenção

**ID** `ecl_cmb_c028` · Requer nível 2 de Combatente · Armadilheiro · Motor sem efeito declarado

**Requisitos** Regra Armadilhas

A criatura que ativa a armadilha sofre 2d6 de perfuração e fica agarrada. Pode escapar com ação comum e teste de Força ou Acrobacia (CD Sabedoria).

### Armadilha: Rede de Contenção

**ID** `ecl_cmb_c031` · Requer nível 2 de Combatente · Armadilheiro · Motor sem efeito declarado

**Requisitos** Regra Armadilhas

As criaturas na área ficam enredadas e não podem sair dela, cada uma pode se libertar com ação comum e Força ou Acrobacia (CD 25). A área é terreno difícil. Ao preparar, escolha o número mínimo de criaturas presentes para ativá-la.

### Armadilhas

**ID** `ecl_cmb_c006` · Requer nível 2 de Combatente · Armadilheiro · Motor sem efeito declarado

Para preparar uma armadilha, gaste uma ação completa e 3 PE em ambiente com materiais adequados. A armadilha ocupa uma área de 3 m de lado adjacente a você e é acionada pela primeira criatura que entrar, salvo descrição contrária. Quem testemunhar a montagem sabe onde ela está, outras criaturas podem localizá-la com uma ação comum e Investigação (CD Sabedoria). Pode aplicar uma dose de veneno à armadilha como a uma arma.

### Arqueiro

**ID** `ecl_cmb_c023` · Requer nível 2 de Combatente · Arqueiro · Motor sem efeito declarado

**Requisitos** Sabedoria 12

Com armas de ataque à distância, adiciona seu mod. de Sabedoria ao dano, limitado a N. Pode usar Sabedoria em lugar do atributo normalmente utilizado no ataque, sem somá-los.

### Olhos de Águia

**ID** `ecl_cmb_c024` · Requer nível 2 de Combatente · Arqueiro · Motor sem efeito declarado

Uma vez por rodada, pode gastar 1 PE para realizar Mirar como ação livre.

### Arremesso Disfarçado

**ID** `ecl_cmb_c053` · Requer nível 2 de Combatente · Arsenal Cíclico · Motor sem efeito declarado

**Requisitos** Treinado em Enganação

Uma vez por rodada, gaste ação de movimento para retirar e arremessar item que esteja vestindo contra criatura em alcance curto, como parte da ação, faça ataque com arma de arremesso ou use um preparado alquímico/poção previsto pela campanha.

### Arremessos Potentes

**ID** `ecl_cmb_c052` · Requer nível 2 de Combatente · Arsenal Cíclico · Motor sem efeito declarado

**Requisitos** Ambidestria

Armas de arremesso causam dano um passo acima. No início do turno, pode gastar 1 PE para ignorar RD com essas armas até o fim do turno em valor igual ao menor entre BT e ⌊N/2⌋.

### Arsenal Cíclico

**ID** `ecl_cmb_c034` · Requer nível 2 de Combatente · Arsenal Cíclico · Motor sem efeito declarado

Uma vez por rodada, pode sacar ou trocar um item como ação livre. Após atacar com arma de um grupo e trocar para outro grupo na mesma rodada ou na seguinte, recebe +1 dado de dano com a nova arma até o fim do próximo turno. Trocas não acumulam dados adicionais desse efeito.

### Ataque Furtivo

**ID** `ecl_cmb_c018` · Requer nível 2 de Combatente · Assassino · Motor sem efeito declarado

Uma vez por rodada, ao acertar criatura desprevenida em corpo a corpo ou alcance curto, ou criatura que esteja flanqueando, causa +1d6 de dano, mais 1d6 a cada dois níveis completos de Combatente. Criaturas imunes a críticos são imunes a esse dano, salvo exceção expressa.

### Disfarce Operacional

**ID** `ecl_cmb_c054` · Requer nível 2 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Treinado em Enganação

Com uniforme ou traje comum, gaste ação completa e 1 PE para transformá-lo temporariamente em outra vestimenta mundana até o fim da cena. Recebe metade do mod. do atributo principal em Enganação para disfarce e os benefícios do novo vestuário.

### Presença Suprimida

**ID** `ecl_cmb_c047` · Requer nível 2 de Combatente · Assassino · Motor com efeito declarado

Recebe +2 em Furtividade, a penalidade por atacar e realizar ações chamativas passa a −5.

### Truque de Feitiçaria

**ID** `ecl_cmb_c044` · Requer nível 2 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Inteligência 12

Aprende um Feitiço de nível 1 à escolha e pode conjurá-lo pagando seu custo normal em PE. Usa Inteligência como atributo principal do Feitiço. Pode selecionar novamente para aprender outro Feitiço de nível 1, repetições não contam como novos antecedentes.

### Audácia

**ID** `ecl_cmb_c045` · Requer nível 2 de Combatente · Bucaneiro · Motor sem efeito declarado

Ao realizar teste de perícia que não seja teste de ataque, pode gastar 2 PE para adicionar metade do mod. de Presença (arredondada para baixo).

### Companheiro de Missão

**ID** `ecl_cmb_c032` · Requer nível 2 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Presença 12 · Treinado em Sobrevivência

Possui um companheiro animal treinado para missões. Seus benefícios e estatísticas seguem a tabela de companheiros da campanha, ainda não incorporada. Não concede bônus numéricos indefinidos por conta própria.

### Marca da Presa

**ID** `ecl_cmb_c026` · Requer nível 2 de Combatente · Caçador · Motor sem efeito declarado

Gaste uma ação de movimento e 1 PE para marcar uma criatura em alcance curto até o fim da cena. Seus ataques contra ela causam +1d4 de dano. A cada quatro níveis completos de Combatente, pode gastar +1 PE na ativação para adicionar +1d4 ao bônus. Uma única marca própria fica ativa por vez.

### Ambidestria

**ID** `ecl_cmb_c033` · Requer nível 2 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Destreza 14

Se empunhar duas armas e pelo menos uma for leve, pode realizar dois ataques, um com cada arma, ao usar Atacar. Se fizer isso, sofre −2 em todos os testes de ataque até o início do próximo turno.

### Bloqueio Desconcertante

**ID** `ecl_cmb_c022` · Requer nível 2 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Esgrimista

Quando uma criatura erra um ataque corpo a corpo contra você ou você bloqueia seu ataque com Aparar, pode gastar 1 PE para deixá-la desprevenida contra seu próximo ataque até o fim do seu próximo turno.

### Esgrimista

**ID** `ecl_cmb_c021` · Requer nível 2 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Inteligência 12

Com uma arma corpo a corpo leve ou ágil, adiciona seu mod. de Inteligência ao dano, limitado a N. Pode utilizar Inteligência no lugar do atributo normalmente usado para o ataque com essa arma, sem somá-los.

### Análise Tática

**ID** `ecl_cmb_c017` · Requer nível 2 de Combatente · Estrategista · Motor sem efeito declarado

**Requisitos** Treinado em Guerra (conferência pela mesa)

Recebe +2 em Guerra e pode utilizar essa perícia para identificar características de oponentes humanoides.

### Flanqueador Superior

**ID** `ecl_cmb_c050` · Requer nível 2 de Combatente · Estrategista · Motor sem efeito declarado

Enquanto estiver flanqueando uma criatura, ela sofre −2 em testes de resistência. Múltiplas aplicações deste poder não se acumulam.

### Golpe Falso

**ID** `ecl_cmb_c049` · Requer nível 2 de Combatente · Estrategista · Motor sem efeito declarado

Como reação quando um aliado ataca inimigo no seu alcance, faça uma finta de distração. O inimigo faz TR de Astúcia, em falha, o aliado recebe vantagem naquele ataque.

### Posicionamento Ameaçador

**ID** `ecl_cmb_c051` · Requer nível 2 de Combatente · Estrategista · Motor sem efeito declarado

Enquanto não estiver furtivo, pode conceder benefícios de Flanco a aliados mesmo usando arma de disparo ou de fogo, desde que o alvo esteja no primeiro alcance da sua arma e possa vê-lo.

### Rastreador

**ID** `ecl_cmb_c027` · Requer nível 2 de Combatente · Explorador · Motor com efeito declarado

Recebe +2 em Sobrevivência e pode rastrear com seu deslocamento normal sem penalidade no teste.

### Consumo Rápido

**ID** `ecl_cmb_c048` · Requer nível 2 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, pode ingerir uma bebida, preparado ou poção que esteja empunhando como ação livre, desde que o consumível exista nas regras da campanha.

### Crítico Melhorado

**ID** `ecl_cmb_c019` · Requer nível 2 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

Aumenta em 1 sua margem de ameaça de acerto crítico.

### Crítico Potente

**ID** `ecl_cmb_c020` · Requer nível 2 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

Ao obter um crítico, causa um dado adicional do mesmo tipo de dano da arma. Este dado é adicionado após a multiplicação normal do crítico.

### Escalada Tática

**ID** `ecl_cmb_c015` · Requer nível 2 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

Recebe +2 em Atletismo. Ao escalar, mantém seu deslocamento normal e não fica desprevenido em razão da escalada.

### Extensão do Corpo

**ID** `ecl_cmb_c010` · Requer nível 2 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

O alcance de ataques com armas corpo a corpo aumenta em 1,5 m. Recebe +2 em testes para evitar desarme. O benefício de Acerto foi transferido para Sincronia Perfeita.

### Fluxo

**ID** `ecl_cmb_c016` · Requer nível 2 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Se realizar pelo menos um ataque em seu turno, recebe 1 PP temporário no início do próximo turno, a partir de nível 13, recebe 2. Expiram ao fim desse turno.

### Ímpeto

**ID** `ecl_cmb_c011` · Requer nível 2 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

Gaste 1 PE para aumentar seu deslocamento em 5 m por uma rodada.

### Renovação pelo Sangue

**ID** `ecl_cmb_c046` · Requer nível 2 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Ao obter crítico contra inimigo hostil ou reduzi-lo a 0 PV, recupera +1 PP, no máximo uma vez por rodada. Não recupera duas vezes pelo mesmo ataque.

### Arma Amaldiçoada

**ID** `ecl_cmb_c043` · Requer nível 2 de Combatente · Guerreiro Amaldiçoado · Motor sem efeito declarado

**Requisitos** Acesso geral

Ao conjurar Feitiço empunhando arma corpo a corpo, recebe +2 na rolagem de dano do Feitiço e pode usar a mão da arma para executar seus gestos.

### Bater e Correr

**ID** `ecl_cmb_c036` · Requer nível 2 de Combatente · Investidas · Motor sem efeito declarado

Ao investir, pode continuar a se mover após atacar, até o limite do deslocamento da investida. Por 2 PE, pode investir em terreno difícil e sem a penalidade de Defesa da investida.

### Investida Defensiva

**ID** `ecl_cmb_c038` · Requer nível 2 de Combatente · Investidas · Motor sem efeito declarado

Ao investir, não sofre a penalidade de −2 na Defesa e o deslocamento da investida não ativa reações inimigas.

### Investida Destruidora

**ID** `ecl_cmb_c037` · Requer nível 2 de Combatente · Investidas · Motor sem efeito declarado

Antes de rolar o ataque de uma investida, pode gastar 2 PE para causar +2d8 de dano se acertar.

### Golpes Potentes

**ID** `ecl_cmb_c035` · Requer nível 2 de Combatente · Mestre de Armas · Motor com efeito declarado

O dano-base de armas com as quais seja proficiente aumenta em um passo e suas rolagens de dano recebem +2. Armas Escolhidas substitui o aumento de passo com o grupo selecionado.

### Romper Resistências

**ID** `ecl_cmb_c012` · Requer nível 2 de Combatente · Mestre de Armas · Motor sem efeito declarado

Ao realizar um Golpe Especial, pode gastar 1 PE adicional para ignorar até 10 pontos de RD, limitados a N. Soma-se a Penetrante, respeitando a RD existente.

### Postura de Combate: Aríete Implacável

**ID** `ecl_cmb_c039` · Requer nível 2 de Combatente · Mestre de Posturas · Motor sem efeito declarado

Enquanto mantiver a postura, suas investidas contra objetos e construtos causam +2d8 de dano. Deve deslocar-se em cada turno para mantê-la. A partir de N9, com dois outros poderes de Investidas ou Posturas, pode gastar 2 PP adicionais por +1 de Acerto nas investidas, até T. Aplique a regra geral de posturas.

### Postura de Combate: Castigo de Ferro

**ID** `ecl_cmb_c040` · Requer nível 2 de Combatente · Mestre de Posturas · Motor sem efeito declarado

Quando um aliado adjacente sofrer ataque corpo a corpo, pode gastar 1 PE e sua reação para atacar o agressor, se estiver ao alcance. Aplique a regra geral de posturas.

### Postura de Combate: Foco de Batalha

**ID** `ecl_cmb_c041` · Requer nível 2 de Combatente · Mestre de Posturas · Motor sem efeito declarado

Enquanto mantiver a postura, ao ser alvo de ataque hostil, recebe 1 PE temporário. Pode receber no máximo N PE temporários por cena dessa fonte, expiram no fim da cena.

### Postura de Combate: Muralha Intransponível

**ID** `ecl_cmb_c042` · Requer nível 2 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Escudo empunhado

Deslocamento reduzido para 3 m. Ao passar em Reflexos contra efeito que reduziria o dano à metade, não sofre dano. No N9 com dois outros poderes de Guardião/Posturas, pode pagar 2 PP adicionais por +1 de Defesa e Reflexos até T, no N13 com três outros, pode pagar 2 PP por ponto adicional até B. A soma máxima é T+B, cada faixa compete separadamente.

### Pistoleiro

**ID** `ecl_cmb_c025` · Requer nível 2 de Combatente · Pistoleiro · Motor sem efeito declarado

Recebe proficiência com armas de fogo e +2 nas rolagens de dano com elas.

### Firmeza de Espírito

**ID** `ecl_cmb_c014` · Requer nível 2 de Combatente · Resiliência · Motor sem efeito declarado

No início da cena, recebe PV temporários iguais a N + mod. de Presença, até o fim da cena.

## Nível 5

### Armadilheiro

**ID** `ecl_cmb_c075` · Requer nível 5 de Combatente · Armadilheiro · Motor sem efeito declarado

**Requisitos** Uma armadilha escolhida

A CD para localizar e resistir às suas armadilhas aumenta em metade do mod. do atributo principal, adiciona mod. de Sabedoria ao dano delas.

### Mira Destrutiva

**ID** `ecl_cmb_c070` · Requer nível 5 de Combatente · Arqueiro · Motor sem efeito declarado

**Requisitos** Treinado em Percepção · um poder de Arqueiro ou Pistoleiro

Ao Mirar, pode abdicar da vantagem para escolher Olho, Braço, Perna ou Ferida Interna. O próximo ataque sofre −10 no Acerto e, se acertar, aplica por uma rodada a consequência correspondente na tabela de Ferimentos Complexos da campanha.

### Tiro de Supressão

**ID** `ecl_cmb_c094` · Requer nível 5 de Combatente · Arqueiro · Motor sem efeito declarado

**Requisitos** Marca da Presa

Quando causar dano com arco ou besta contra criatura marcada, ela sofre −1 cumulativo no dano até o fim da cena, limitado ao PE gasto na Marca da Presa.

### Tiro Trespassante

**ID** `ecl_cmb_c069` · Requer nível 5 de Combatente · Arqueiro · Motor sem efeito declarado

**Requisitos** Arqueiro

Ao reduzir uma criatura a 0 PV com arma de disparo, pode gastar 1 PE para atacar uma segunda criatura adiante na mesma linha com a mesma arma e munição. Uma vez por rodada, esse ataque não reinicia o efeito.

### Assassinar

**ID** `ecl_cmb_c065` · Requer nível 5 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo

Gaste ação de movimento e 3 PE para analisar criatura em alcance curto. Até o fim do próximo turno, dobre os dados extras do primeiro Ataque Furtivo que causar dano a ela.

### Ataque Furtivo Letal

**ID** `ecl_cmb_c066` · Requer nível 5 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo

Sempre que rolar o resultado máximo de um dado extra de Ataque Furtivo, role um dado adicional do mesmo tipo. Os dados adicionais assim gerados não explodem novamente (decisão de balanceamento).

### Bombardeiro Furtivo

**ID** `ecl_cmb_c099` · Requer nível 5 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo · Treinado em Alquimista

Pode aplicar Ataque Furtivo ao usar preparados alquímicos de dano, observando as condições e limites usuais de Ataque Furtivo.

### Conhecimento Anatômico

**ID** `ecl_cmb_c067` · Requer nível 5 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Treinado em Medicina · Ataque Furtivo

Contra humanoides, os dados do Ataque Furtivo aumentam em um passo.

### Emboscar

**ID** `ecl_cmb_c068` · Requer nível 5 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Treinado em Furtividade · um poder de Assassino

Na primeira rodada de combate, pode gastar 2 PE para realizar uma ação comum adicional em seu turno, uma vez por combate.

### Infiltração Calculada

**ID** `ecl_cmb_c060` · Requer nível 5 de Combatente · Assassino · Motor com efeito declarado

**Requisitos** Inteligência 12 · um poder de Assassino

Soma mod. de Inteligência aos testes de Prestidigitação e Furtividade, respeitando o teto de perícias.

### Mão na Boca

**ID** `ecl_cmb_c059` · Requer nível 5 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Proficiência em Ataques Desarmados · Ataque Furtivo

Recebe +2 em testes de agarrar que não sejam testes de ataque contra Defesa. Ao acertar Ataque Furtivo contra criatura desprevenida, pode tentar agarrá-la como ação livre. Se conseguir, ela não pode falar enquanto estiver agarrada por você.

### Sombra

**ID** `ecl_cmb_c061` · Requer nível 5 de Combatente · Assassino · Motor com efeito declarado

**Requisitos** Treinado em Furtividade · um poder de Assassino

Recebe +2 em Furtividade (não acumula com Presença Suprimida), move-se normalmente sem penalidade de Furtividade e reduz a penalidade por ações chamativas para −10. Se possuir Presença Suprimida, usa a penalidade mais favorável de −5.

### Insolência

**ID** `ecl_cmb_c057` · Requer nível 5 de Combatente · Bucaneiro · Motor sem efeito declarado

Pode utilizar seu mod. de Presença no lugar do atributo normalmente utilizado para calcular Defesa, não os soma. Não funciona com armadura pesada ou condição imóvel.

### Sucesso Atrai Sucesso

**ID** `ecl_cmb_c095` · Requer nível 5 de Combatente · Bucaneiro · Motor sem efeito declarado

**Requisitos** Audácia ou Insolência

Gaste 2 PE para ativar até o fim da cena. Cada crítico contra inimigo concede +2 cumulativo nas rolagens de dano, até seu mod. de Presença.

### Espreitar

**ID** `ecl_cmb_c072` · Requer nível 5 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa

Ao usar Marca da Presa, recebe +1 em testes de perícia contra a criatura marcada, exceto testes de ataque. O bônus aumenta em +1 por PE adicional gasto na Marca e dobra com Inimigo contra sua categoria, respeitando o teto de perícias.

### Imobilização Coordenada

**ID** `ecl_cmb_c077` · Requer nível 5 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Companheiro de Missão

Gaste ação de movimento e 1 PE para tentar agarrar criatura em alcance curto usando Adestramento no lugar de Luta, com auxílio do companheiro. Se marcada, acrescente os dados de Marca da Presa como bônus no teste de manobra (respeita teto de perícia, não se aplica contra Defesa). Permanece agarrada até vencer teste de manobra contra o companheiro ou até você ordenar que solte, como ação livre.

### Destruição Dupla

**ID** `ecl_cmb_c080` · Requer nível 5 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria · duas armas de grupos diferentes

O ataque da segunda arma causa +1 dado de dano do mesmo tipo. Ao obter crítico, pode gastar 1 PE para aplicar os Efeitos Críticos de ambos os grupos de armas.

### Disparos Sincronizados

**ID** `ecl_cmb_c078` · Requer nível 5 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria

Com duas armas de disparo ou de fogo, realize os dois ataques correspondentes. Se ambos acertarem, combine seu dano em uma instância e aplique RD e fraquezas uma vez. A propriedade não concede ataques adicionais por si só.

### Lâminas Guardiãs

**ID** `ecl_cmb_c079` · Requer nível 5 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria

Empunhando duas armas corpo a corpo, recebe +2 em testes de resistência contra inimigos no alcance natural. A partir de N13, com três outros poderes de Duas Armas, recebe B de Defesa contra esses inimigos.

### Duelo Irrecusável

**ID** `ecl_cmb_c102` · Requer nível 5 de Combatente · Duelista · Motor sem efeito declarado

**Requisitos** Duelo

O alvo de Duelo sofre penalidade no dano contra seus aliados igual ao bônus de dano de Duelo. A partir de N9, sofre também penalidade de Acerto contra eles igual a T. A penalidade de Acerto não escala com o PE adicional da ativação.

### Veneno Potente

**ID** `ecl_cmb_c076` · Requer nível 5 de Combatente · Envenenador · Motor sem efeito declarado

**Requisitos** Treinado em Alquimista

Aumenta a CD dos venenos que utiliza em metade do mod. do atributo principal. Fundamento excepcional de nível 5.

### Ataque Acrobático

**ID** `ecl_cmb_c089` · Requer nível 5 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Um poder de Esgrima ou Bucaneiro

Se aproximar-se de inimigo por salto ou pirueta usando Atletismo ou Acrobacia e atacá-lo no mesmo turno, recebe +2 de dano no ataque. No N9, com dois outros poderes de Esgrima/Bucaneiro, recebe T de Acerto.

### Presença Paralisante

**ID** `ecl_cmb_c064` · Requer nível 5 de Combatente · Estrategista · Motor sem efeito declarado

**Requisitos** Presença 12 · um poder de Estrategista

Soma mod. de Presença à Iniciativa. Se for o primeiro na ordem, recebe uma ação comum adicional na primeira rodada.

### Experiência de Campo

**ID** `ecl_cmb_c074` · Requer nível 5 de Combatente · Explorador · Motor sem efeito declarado

**Requisitos** Explorador

Escolha dois ambientes adicionais para Explorador. Pode adquirir novamente para outros ambientes, repetições não contam como antecedentes distintos.

### Explorador

**ID** `ecl_cmb_c073` · Requer nível 5 de Combatente · Explorador · Motor sem efeito declarado

**Requisitos** Rastreador ou Escalada Tática

Escolha ambiente aquático, costeiro, desértico, florestal, industrial, montanhoso, rural, subterrâneo ou urbano, a partir de N11 também pode escolher área de alta concentração de energia amaldiçoada. No ambiente, soma mod. de Sabedoria (mínimo +1) a Acrobacia, Atletismo, Furtividade, Percepção e Sobrevivência. A cada quatro níveis de Combatente após adquirir este poder, escolha outro ambiente ou aumente em +2 o bônus de perícia de um ambiente conhecido. No N9, com dois outros poderes de Exploração, recebe T de Defesa no ambiente. Aumentos ambientais de perícia não aumentam Defesa.

### Investigador de Áreas Amaldiçoadas

**ID** `ecl_cmb_c098` · Requer nível 5 de Combatente · Explorador · Motor sem efeito declarado

**Requisitos** Um poder de Exploração ou Armadilhas

Em áreas de manifestação amaldiçoada, soma metade do mod. do atributo principal a Investigação para encontrar armadilhas e a TR contra elas. Desabilita mecanismos com ação comum em vez de 1d4 rodadas.

### Ataque Concentrado

**ID** `ecl_cmb_c063` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral · Ataque Extra

Ao usar Atacar, pode substituir usos disponíveis de Ataque Extra ou Surto de Ação por dano concentrado. Para cada uso substituído, paga metade do custo em PE, arredondada para cima, e adiciona metade dos dados de dano de um ataque (arredondada para baixo, mínimo um dado) ao próximo ataque. Os usos são consumidos e não podem ser repetidos no turno.

### Equilíbrio Sob Pressão

**ID** `ecl_cmb_c091` · Requer nível 5 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

Recebe +2 em Acrobacia e Atletismo. Ao equilibrar-se ou escalar, não fica desprevenido nem reduz seu deslocamento à metade.

### Escapista

**ID** `ecl_cmb_c058` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Recebe metade do mod. do atributo principal em Acrobacia para escapar, passar por espaços apertados ou inimigos e em testes de resistência contra efeitos de movimento.

### Esquiva Sobrenatural

**ID** `ecl_cmb_c062` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Nunca fica surpreendido.

### Evasão

**ID** `ecl_cmb_c090` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Ao passar em Reflexos contra efeito que reduziria dano à metade, não sofre dano, em falha, sofre dano normal. Não funciona com armadura pesada ou condição imóvel.

### Golpe de Raspão

**ID** `ecl_cmb_c056` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, ao errar um ataque, pode gastar 2 PE para causar metade do dano que causaria, sem aplicar efeitos que dependam de acerto.

### Manobra Dupla

**ID** `ecl_cmb_c093` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, ao executar manobra de combate com arma versátil, pode pagar 1 PE para executar uma manobra diferente adicional.

### Último Sangue

**ID** `ecl_cmb_c097` · Requer nível 5 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Ataques contra criaturas sangrando causam um dado extra de dano do mesmo tipo.

### Estilo de Combate Amaldiçoado

**ID** `ecl_cmb_c088` · Requer nível 5 de Combatente · Guerreiro Amaldiçoado · Motor sem efeito declarado

**Requisitos** Arma Amaldiçoada · Treinado em Feitiçaria

Escolha definitivamente Reforço Amaldiçoado ou Dança Marcial. Reforço permite usar técnicas com equipamento de proteção sem teste de Feitiçaria e concede +1 em TR enquanto o veste. Dança concede +1 nas rolagens de dano com armas. Esses bônus aumentam em +1 por outro poder permanente da distinção conhecido. No N9, se possuir dois outros poderes da distinção, Dança concede T de Defesa, sem escalamento adicional por quantidade de poderes.

### Arremesso de Investida

**ID** `ecl_cmb_c081` · Requer nível 5 de Combatente · Investidas · Motor sem efeito declarado

**Requisitos** Um poder de Investidas

Ao investir, pode gastar 1 PE para atacar adicionalmente o alvo da investida com uma arma de arremesso, uma vez por rodada.

### Investida Convicta

**ID** `ecl_cmb_c083` · Requer nível 5 de Combatente · Investidas · Motor sem efeito declarado

**Requisitos** Um poder de Investidas

Ao investir, pode gastar 1 PE para somar mod. de Presença ao dano. No N13, com três outros poderes de Investidas, recebe também B de Acerto naquele ataque.

### Investida Ricochete

**ID** `ecl_cmb_c082` · Requer nível 5 de Combatente · Investidas · Motor sem efeito declarado

**Requisitos** Bater e Correr

Uma vez por rodada, ao acertar uma investida, pode gastar 2 PE para atacar outra criatura que consiga alcançar como parte da mesma investida.

### Domínio de Armas Tradicionais

**ID** `ecl_cmb_c101` · Requer nível 5 de Combatente · Mestre de Armas · Motor sem efeito declarado

**Requisitos** Acesso geral

Recebe +2 de dano com espadas longas e bastardas, escudos leves e pesados, lanças montadas e de justa, maças e alabardas. A partir de N13, recebe B de Acerto com essas armas. Não exige antecedentes de linhagem.

### Inércia do Aço

**ID** `ecl_cmb_c103` · Requer nível 5 de Combatente · Mestre de Armas · Motor sem efeito declarado

**Requisitos** Um poder de Mestre de Armas

Ao acertar criatura com arma de duas mãos, pode gastar 3 PE para causar metade do dano do ataque a cada inimigo adjacente a ela. O dano propagado não é um novo ataque.

### Técnica de Lança

**ID** `ecl_cmb_c100` · Requer nível 5 de Combatente · Mestre de Armas · Motor sem efeito declarado

**Requisitos** Um poder de Mestre de Armas

Recebe +2 de dano com lanças, exceto lanças montadas e de justa. Empunhando uma lança elegível com duas mãos, aumenta seu dano em um passo e ela conta como alongada. No N13, com três outros poderes de Mestre de Armas, recebe B de Acerto com as lanças elegíveis.

### Postura de Combate: Armamento Pesado

**ID** `ecl_cmb_c086` · Requer nível 5 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Uma postura conhecida ou poder de Mestre de Armas · arma corpo a corpo de duas mãos

Recebe +2 em Fortitude e dano com a arma. Para cada PP adicional na entrada, aumenta o bônus em +1, até bônus total igual ao maior entre 2 e metade do mod. do atributo principal. Ao acertar, pode empurrar 1,5 m. Deve atacar em cada turno para manter a postura.

### Postura de Combate: Provocação Petulante

**ID** `ecl_cmb_c084` · Requer nível 5 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Uma postura conhecida ou poder de Guardião

Inimigos que iniciam turno em alcance curto fazem Vontade (CD Presença). Em falha, suas ações hostis devem ter você como alvo durante o turno, demais ações são livres. Efeito mental.

### Postura de Combate: Quebra-Técnica

**ID** `ecl_cmb_c087` · Requer nível 5 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Uma postura conhecida ou poder de Guardião

Recebe resistência a técnicas amaldiçoadas +2, +1 por PP adicional gasto na entrada, até bônus total igual a 2 + ⌊N/2⌋. Uma vez por rodada, quando criatura ao alcance utilizar técnica amaldiçoada, pode gastar 1 PE e reação para atacá-la corpo a corpo. A resistência segue a definição da campanha, não equivale automaticamente a RD.

### Postura de Combate: Torre Inabalável

**ID** `ecl_cmb_c085` · Requer nível 5 de Combatente · Mestre de Posturas · Motor com efeito declarado

**Requisitos** Uma postura conhecida ou poder de Guardião

Não pode ser movido à força por meios mundanos ou mágicos e não pode se deslocar voluntariamente. Pode substituir Reflexos e Vontade por Fortitude. A partir de N13, com três outros poderes de Posturas ou Guardião, recebe B de Defesa.

### Cobrir de Pólvora

**ID** `ecl_cmb_c096` · Requer nível 5 de Combatente · Pistoleiro · Motor sem efeito declarado

**Requisitos** Pistoleiro

Gaste ação de movimento, 1 PE e uma bala para cobrir criatura em alcance curto com pólvora. Fica cega por uma rodada (Reflexos contra CD de Especialização evita), até o fim da cena, o próximo ataque contra ela causa +1d6 de fogo e a deixa em chamas.

### Pistoleiro Iniciado

**ID** `ecl_cmb_c071` · Requer nível 5 de Combatente · Pistoleiro · Motor sem efeito declarado

**Requisitos** Pistoleiro

Antes do ataque com arma de fogo, pode aumentar Emperrar em 2 para causar um dado adicional de dano se acertar.

## Nível 9

### Armadilha com Preparado

**ID** `ecl_cmb_c122` · Requer nível 9 de Combatente · Armadilheiro · Motor sem efeito declarado

**Requisitos** Armadilheiro · uma armadilha escolhida

Ao preparar armadilha, pode consumir uma dose de preparado alquímico para aplicar seus efeitos às criaturas afetadas, respeitando as resistências previstas no próprio preparado.

### Ciclagem Absoluta

**ID** `ecl_cmb_c125` · Requer nível 9 de Combatente · Arsenal Cíclico · Motor sem efeito declarado

**Requisitos** Arsenal Cíclico · mais um poder de Arsenal Cíclico

Durante seu turno, pode trocar a arma empunhada a cada ataque. Ao trocar para uma arma de grupo diferente, recebe T de Acerto no próximo ataque daquele turno.

### Precisão Furtiva

**ID** `ecl_cmb_c112` · Requer nível 9 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo · Treinado em Ataque a Distância · mais um poder de Assassino

O alcance de Ataque Furtivo aumenta em uma categoria, de curto para médio ou médio para longo. Contra criatura desprevenida ou que esteja flanqueando, amplia sua margem de ameaça em 2.

### Primeiro, Sangue!

**ID** `ecl_cmb_c113` · Requer nível 9 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Emboscar · Último Sangue

Durante a primeira rodada de combate, recebe T de Acerto e aumenta todos os dados de dano de seus ataques em dois passos.

### Roubo de Energia Amaldiçoada

**ID** `ecl_cmb_c136` · Requer nível 9 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Truque de Feitiçaria · Ataque Furtivo

Ao causar dano com Ataque Furtivo, recebe 1 PE temporário por dado-base de Ataque Furtivo e remove a mesma quantidade de PE do alvo, limitada ao PE que ele possui. A transferência é limitada também a N e ocorre uma vez por cena por criatura, dados dobrados ou explosivos não geram PE adicional. Expiram no fim da cena.

### Escaramuça

**ID** `ecl_cmb_c137` · Requer nível 9 de Combatente · Bucaneiro · Motor sem efeito declarado

**Requisitos** Destreza 14 · dois poderes de Bucaneiro ou Esgrima

Ao se deslocar 6 m ou mais, recebe T de Defesa e Reflexos e +1d8 de dano em ataques corpo a corpo ou à distância em alcance curto até o início do próximo turno. Não funciona com armadura pesada.

### Batedor Marcial

**ID** `ecl_cmb_c120` · Requer nível 9 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · mais um poder de Caçador

Pode usar Sobrevivência no lugar de Guerra. Ao passar em teste para analisar terreno, na próxima ativação de Marca da Presa na cena recupera 1 PE, no máximo uma vez por cena.

### Olho do Falcão

**ID** `ecl_cmb_c119` · Requer nível 9 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · mais um poder de Caçador

Pode usar Marca da Presa em criaturas em alcance longo.

### Sequência do Predador

**ID** `ecl_cmb_c124` · Requer nível 9 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria · mais um poder de Duas Armas

Ao usar Ambidestria com armas de tipos de dano diferentes, se acertar ambos os ataques, pode gastar 1 PE para tentar desarmar, derrubar ou quebrar contra o mesmo alvo.

### Veneno Persistente

**ID** `ecl_cmb_c123` · Requer nível 9 de Combatente · Envenenador · Motor sem efeito declarado

**Requisitos** Veneno Potente

Uma dose de veneno aplicada a uma arma dura três ataques em vez de um. Exceção de antecedente por linhagem curta.

### Corte Ágil

**ID** `ecl_cmb_c140` · Requer nível 9 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Destreza 12 · dois poderes de Esgrima ou Bucaneiro

Uma vez por rodada, ao atacar com arma ágil ou leve, gaste 1 PE para mover-se até metade do deslocamento antes ou depois do ataque. Não provoca reações inimigas.

### Dança de Evasão

**ID** `ecl_cmb_c142` · Requer nível 9 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Ataque Acrobático · mais um poder de Esgrima ou Bucaneiro

Se usar Ataque Acrobático e vencer teste oposto para atravessar o espaço do inimigo, o bônus de dano de Ataque Acrobático passa a metade do mod. do atributo principal e tanto ele quanto T de Acerto aplicam-se a todos os ataques contra esse alvo na rodada. Substitui o bônus anterior, não o soma.

### En Garde

**ID** `ecl_cmb_c115` · Requer nível 9 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Esgrimista · mais um poder de Esgrima

É uma postura. Empunhando arma corpo a corpo leve ou ágil, recebe T de Defesa e amplia em 2 a margem de ameaça com essa arma enquanto mantiver a postura.

### Esgrima de Duas Lâminas

**ID** `ecl_cmb_c116` · Requer nível 9 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Esgrimista · mais um poder de Esgrima ou Duas Armas

Com duas armas corpo a corpo leves ou ágeis, ao usar Atacar pode gastar 1 PE para realizar dois ataques, um com cada arma. Se possuir Ambidestria ou Estilo de Duas Armas, pode usar esses efeitos sem a penalidade correspondente, sem obter ataques extras duplicados. Se possuir Aparar, pode utilizá-lo pela segunda vez na rodada, respeitando a disponibilidade de reações prevista pelo sistema.

### Passo Entre Ameaças

**ID** `ecl_cmb_c141` · Requer nível 9 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Treinado em Acrobacia · dois poderes de Esgrima ou Bucaneiro

Ao usar Acrobacia para atravessar o espaço de inimigo, esse espaço não é terreno difícil e o alvo só pode usar Atletismo no teste oposto. Se vencer, recebe T de Defesa e Reflexos contra ele por uma rodada.

### Passo Fluido

**ID** `ecl_cmb_c143` · Requer nível 9 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Equilíbrio Sob Pressão · mais um poder de Esgrima ou Bucaneiro

Uma vez por rodada, ao acertar ataque, gaste 2 PE para mover-se até metade do deslocamento, ignorando terreno difícil e sem provocar reações inimigas.

### Caminho do Explorador

**ID** `ecl_cmb_c121` · Requer nível 9 de Combatente · Explorador · Motor sem efeito declarado

**Requisitos** Explorador · mais um poder de Exploração

Em ambiente escolhido com Explorador, ignora redução de deslocamento por terreno difícil e aumenta a CD para rastreá-lo em metade do mod. do atributo principal.

### Camuflagem

**ID** `ecl_cmb_c139` · Requer nível 9 de Combatente · Explorador · Motor sem efeito declarado

**Requisitos** Dois poderes de Exploração ou Assassino

Pode gastar 2 PE para se esconder mesmo sem cobertura ou camuflagem disponível.

### Fuga Formidável

**ID** `ecl_cmb_c108` · Requer nível 9 de Combatente · Explorador · Motor sem efeito declarado

**Requisitos** Inteligência 12 · dois poderes de Exploração

Gaste ação completa e 1 PE para analisar o ambiente. Até o fim da cena, recebe +3 m de deslocamento, metade do mod. do atributo principal em Acrobacia e Atletismo e ignora terreno difícil. Perde os benefícios ao fazer ação não relacionada à fuga, só pode atacar quem a impede e auxiliar aliados que também fogem.

### Aptidões de Combate

**ID** `ecl_cmb_c111` · Requer nível 9 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

**Opções de Aptidão** Aura · Controle e Leitura

Aumente em 1 sua aptidão em Aura ou Controle e Leitura. Pode adquirir duas vezes, uma para cada aptidão. Não acumula na mesma aptidão com o equivalente Aptidões de Luta.

### Combate Improvisado

**ID** `ecl_cmb_c194` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Você pode utilizar objetos mundanos como armas improvisadas sem sofrer as penalidades normalmente associadas à sua utilização.

O objeto utilizado possui o dano-base de uma arma simples de tamanho, peso e formato semelhantes, determinado pelo Mestre, sem adquirir automaticamente suas propriedades especiais.

Enquanto utilizado dessa maneira, o objeto é considerado uma arma para os efeitos de seus poderes de combate, desde que satisfaça seus demais requisitos.

### Crítico Aperfeiçoado

**ID** `ecl_cmb_c114` · Requer nível 9 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral · Crítico Melhorado

O aumento de margem de ameaça de Crítico Melhorado passa a 2, substituindo o bônus anterior.

### Esquiva Sagaz

**ID** `ecl_cmb_c092` · Requer nível 9 de Combatente · Gerais · Motor com efeito declarado

**Requisitos** Acesso geral

Recebe T de Defesa e Reflexos enquanto tiver liberdade de movimento e não vestir armadura pesada. O bônus de Reflexos permanece T (sem escalar independentemente por nível).

### Olhos nas Costas

**ID** `ecl_cmb_c138` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Enquanto puder reagir normalmente, não pode ser flanqueado.

### Oportunismo

**ID** `ecl_cmb_c107` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, quando um inimigo adjacente sofrer dano causado por aliado, pode gastar 2 PE e sua reação para atacá-lo corpo a corpo.

### Recuo Calculado

**ID** `ecl_cmb_c193` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, quando uma criatura errar um ataque corpo a corpo contra você, pode gastar 1 PE e sua Reação para se deslocar até metade de seu deslocamento.

Esse movimento não provoca Reações da criatura que realizou o ataque, mas permanece sujeito às Reações de outras criaturas.

### Tornado de Dor

**ID** `ecl_cmb_c106` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Gaste ação comum e 2 PE para realizar um ataque corpo a corpo comparado à Defesa de cada inimigo no alcance natural. Role dano uma vez, acrescentando +2 por inimigo acertado, e aplique-o aos atingidos.

### Valentão

**ID** `ecl_cmb_c013` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Contra oponentes caídos, desprevenidos, flanqueados ou indefesos, recebe T de Acerto e +2 nas rolagens de dano.

### Velocidade Ladina

**ID** `ecl_cmb_c109` · Requer nível 9 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral · Destreza 14 · Treinado em Iniciativa

Uma vez por rodada, pode gastar 2 PE para realizar ação de movimento adicional em seu turno.

### Bloqueio Brutal

**ID** `ecl_cmb_c110` · Requer nível 9 de Combatente · Guardião · Motor sem efeito declarado

**Requisitos** Força 18 · dois poderes de Guardião ou Resiliência

Uma vez por rodada, ao ser atingido por ataque, pode gastar 2 PE para rolar o dano de um ataque corpo a corpo e reduzir o dano recebido em valor igual ao resultado. A rolagem não é um ataque e não ativa efeitos de acerto ou crítico.

### Duelista Escudado

**ID** `ecl_cmb_c144` · Requer nível 9 de Combatente · Guardião · Motor sem efeito declarado

**Requisitos** Dois poderes de Guardião ou Duelista · Duelo

Enquanto Duelo estiver ativo e empunhar escudo, recebe RD igual ao bônus de dano de Duelo.

### Fogo e Aço

**ID** `ecl_cmb_c135` · Requer nível 9 de Combatente · Guerreiro Amaldiçoado · Motor sem efeito declarado

**Requisitos** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Treinado em Feitiçaria

Ao utilizar técnica amaldiçoada, recebe bônus de dano com armas igual ao nível da técnica, até o fim do próximo turno. No mesmo período, recebe bônus de Acerto igual ao nível da técnica limitado a T. Aplicações sucessivas substituem o efeito anterior, não o somam.

### Investida Rasteira

**ID** `ecl_cmb_c127` · Requer nível 9 de Combatente · Investidas · Motor sem efeito declarado

**Requisitos** Dois poderes de Investidas

Ao acertar ataque corpo a corpo contra criatura que sofreu uma investida desde a última rodada, deixa-a desprevenida por uma rodada e caída se falhar em Reflexos. A fonte está truncada quanto à CD, provisoriamente, use CD de Especialização, sujeita à confirmação.

### Armas Escolhidas

**ID** `ecl_cmb_c126` · Requer nível 9 de Combatente · Mestre de Armas · Motor sem efeito declarado

**Requisitos** Golpes Potentes · mais um poder de Mestre de Armas

Escolha permanentemente um grupo de armas. Seu dano-base com esse grupo aumenta em três passos, substituindo o aumento de Golpes Potentes, o bônus fixo de dano de Golpes Potentes permanece.

### Postura da Devastação

**ID** `ecl_cmb_c133` · Requer nível 9 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Dois poderes de Posturas ou Mestre de Armas

Cada acerto contra o mesmo alvo acumula +1 de Acerto para ataques subsequentes (até T) e 2 de RD ignorada (até duas vezes o menor entre BT e ⌊N/2⌋). Trocar de alvo ou encerrar a postura zera ambos os contadores.

### Postura da Lua

**ID** `ecl_cmb_c130` · Requer nível 9 de Combatente · Mestre de Posturas · Motor com efeito declarado

**Requisitos** Dois poderes de Posturas ou Guardião

Recebe T de Defesa, pode Andar ou Desengajar como ação livre uma vez por turno e, como reação, reduz o dano de uma instância em N. Sofre −4 de Acerto e não adiciona o atributo normalmente utilizado ao dano de seus ataques.

### Postura da Terra

**ID** `ecl_cmb_c131` · Requer nível 9 de Combatente · Mestre de Posturas · Motor com efeito declarado

**Requisitos** Dois poderes de Posturas, Guardião ou Resiliência

Não pode ser movido à força, adiciona BT a Fortitude e, no início de seu turno, recebe N PV temporários. Esses PV não acumulam entre turnos, usa o maior valor temporário disponível.

### Postura de Combate: Sequência Blindada

**ID** `ecl_cmb_c128` · Requer nível 9 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Duas posturas ou poderes de Guardião · armadura pesada

Ao usar Atacar, pode fazer um ataque desarmado além dos ataques concedidos pela ação, uma vez por ação. Esse ataque não inicia outra ação Atacar.

### Postura do Dragão

**ID** `ecl_cmb_c132` · Requer nível 9 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Dois poderes de Posturas ou Mestre de Armas

Sempre que realizar ataque que cause dano, cada outro inimigo a até 1,5 m do alvo faz TR de Fortitude, em falha, sofre metade do dano recebido pelo alvo. Dano propagado não é ataque e não reinicia a postura.

### Postura do Sol

**ID** `ecl_cmb_c129` · Requer nível 9 de Combatente · Mestre de Posturas · Motor com efeito declarado

**Requisitos** Dois poderes de Posturas ou Mestre de Armas

Recebe T de Acerto e +1 dado de dano em seus ataques, mas sofre −4 de Defesa enquanto mantiver a postura.

### Preparação Rápida

**ID** `ecl_cmb_c134` · Requer nível 9 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Artes do Combate · ao menos duas posturas conhecidas

Assumir postura passa a exigir ação livre, mantendo o custo de PP. Ser empurrado não cancela a postura, exceto se alguma condição específica da postura não for mais cumprida. No máximo uma troca voluntária por turno.

### Grudar o Cano

**ID** `ecl_cmb_c117` · Requer nível 9 de Combatente · Pistoleiro · Motor sem efeito declarado

**Requisitos** Pistoleiro · Proficiência em Ataques Desarmados · mais um poder de Pistoleiro

Quando atacar com arma de fogo oponente adjacente, ignora a penalidade de −5 desse ataque e aumenta o dano em um passo.

### Pistoleiro Avançado

**ID** `ecl_cmb_c118` · Requer nível 9 de Combatente · Pistoleiro · Motor sem efeito declarado

**Requisitos** Pistoleiro · Pistoleiro Iniciado

Pode aumentar Emperrar em até 6, recebendo um dado adicional de dano a cada 2 pontos de aumento, substituindo o limite anterior. Quando criatura no primeiro alcance da arma de fogo tentar se mover, pode usar sua reação para atacá-la, se acertar, reduz em 4,5 m o deslocamento disponível dela até o fim do turno.

## Nível 13

### Tiro de Abate

**ID** `ecl_cmb_c159` · Requer nível 13 de Combatente · Arqueiro · Motor sem efeito declarado

**Requisitos** Marca da Presa · Espreitar · Sabedoria 16 · mais um poder de Arqueiro ou Caçador

Ao Mirar, recebe B de Acerto e amplia a margem de ameaça em 2 nos ataques à distância até o fim do turno. Nesse período, os dados adicionais de Marca da Presa também são multiplicados em caso de crítico.

### Sincronia Perfeita

**ID** `ecl_cmb_c104` · Requer nível 13 de Combatente · Arsenal Cíclico · Motor com efeito declarado

**Requisitos** Acesso geral · Extensão do Corpo

O alcance adicional de Extensão do Corpo passa de 1,5 m para 3 m. Recebe vantagem em testes para evitar desarme e B de Acerto com armas corpo a corpo.

### Técnicas de Saque

**ID** `ecl_cmb_c168` · Requer nível 13 de Combatente · Arsenal Cíclico · Motor sem efeito declarado

**Requisitos** Arsenal Cíclico ou Arremessos Potentes · mais dois poderes de Arsenal Cíclico ou Mestre de Armas

Aprende duas Artes. Saque Devastador: ao fim do turno, gaste 2 PP para preparar o saque até o início do próximo turno. Quando for atacado, pode gastar 4 PP e reação para realizar teste de ataque contra o resultado do agressor. Se superar o resultado, anula o ataque adversário e acerta seu contra-ataque com +4d10 de dano da arma, ignorando RD. Se não superar, o ataque inimigo é resolvido normalmente e seu contra-ataque causa o dano comum da arma, sem dados extras, sem ignorar RD e sem ativar efeitos que dependam de um acerto confirmado. Esta interpretação conserva a cláusula original de dano em derrota, pendente de validação. Saque Trovão: gaste ação completa e 6 PP para mover-se até seu deslocamento sem ataques de oportunidade e atacar uma vez cada inimigo que passe a até 3 m durante o movimento.

### Assassinato Relâmpago

**ID** `ecl_cmb_c155` · Requer nível 13 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo · Assassinar · mais um poder de Assassino · Mestre em Furtividade

Na primeira rodada, se atacar criatura desprevenida a partir da furtividade ou surpresa, o primeiro ataque contra ela é um crítico garantido se acertar. Não transforma uma falha em acerto. Uma vez por combate.

### Assassino em Série

**ID** `ecl_cmb_c153` · Requer nível 13 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo · mais dois poderes de Assassino

Uma vez por rodada, pode gastar 2 PE para aplicar Ataque Furtivo uma segunda vez na rodada, observando suas condições habituais.

### Ladrão de Feitiços

**ID** `ecl_cmb_c175` · Requer nível 13 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Roubo de Energia Amaldiçoada · Truque de Feitiçaria · Ataque Furtivo

Ao causar dano com Ataque Furtivo a criatura capaz de conjurar, pode gastar 1 PE por nível de um Feitiço que já a viu conjurar, até nível 4. Até o fim da cena, pode conjurar o Feitiço roubado, pagando seu custo normal e usando Inteligência como atributo principal.

### Mestre Assassino

**ID** `ecl_cmb_c154` · Requer nível 13 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo · Assassinar · Ataque Furtivo Letal · Treinado em Medicina · Treinado em Percepção

Ao usar Assassinar, pode pagar +2 PE por cada opção escolhida: ativá-lo como ação livre, obter vantagem no ataque contra a criatura analisada, ignorar a imunidade a críticos da criatura para o Ataque Furtivo de Assassinar. Pode combinar as opções pagando o total.

### Escaramuça Superior

**ID** `ecl_cmb_c179` · Requer nível 13 de Combatente · Bucaneiro · Motor sem efeito declarado

**Requisitos** Escaramuça · mais dois poderes de Bucaneiro ou Esgrima

Ao ativar Escaramuça, adiciona B de Defesa e Reflexos ao T original, o dado adicional de dano passa de 1d8 para 1d12. Os bônus T e B competem separadamente com outras fontes.

### Avanço do Predador

**ID** `ecl_cmb_c164` · Requer nível 13 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · Ímpeto · mais um poder de Caçador

Uma vez por rodada, quando uma criatura marcada afastar-se voluntariamente, pode gastar 1 PE e sua reação para mover-se na direção dela até o limite de seu deslocamento.

### Inimigo de Maldições ou Feiticeiros

**ID** `ecl_cmb_c163` · Requer nível 13 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · mais dois poderes de Caçador

Escolha permanentemente Maldições ou Feiticeiros. Ao marcar uma criatura da categoria escolhida, dobre os dados de dano adicionais de Marca da Presa. Só pode adquirir este poder uma vez.

### Ponto Fraco

**ID** `ecl_cmb_c162` · Requer nível 13 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · mais dois poderes de Caçador ou Arqueiro

Contra criatura marcada, amplia a margem de ameaça em 2. O bônus dobra contra a categoria escolhida com Inimigo.

### Chuva de Lâminas

**ID** `ecl_cmb_c167` · Requer nível 13 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria · Destreza 18 · mais dois poderes de Duas Armas

Uma vez por rodada, ao usar Ambidestria, gaste 2 PE para realizar um terceiro ataque com a arma primária.

### Sequência Dilaceradora

**ID** `ecl_cmb_c166` · Requer nível 13 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria · Sequência do Predador · mais um poder de Duas Armas

Ao usar Ambidestria, se acertar ambos os ataques, pode gastar 1 PE para causar +2d8 no segundo ataque.

### Mestre Envenenador

**ID** `ecl_cmb_c165` · Requer nível 13 de Combatente · Envenenador · Motor sem efeito declarado

**Requisitos** Veneno Potente · Veneno Persistente · Treinado em Medicina

Quando afetar uma criatura com veneno, pode gastar +2 PE por opção: aumentar os efeitos expressos em dados em um dado do mesmo tipo, aumentar a CD em metade do mod. do atributo principal, ignorar a imunidade a venenos. Pode combinar opções. Exceção de antecedente pela linha curta.

### Estocada no Flanco

**ID** `ecl_cmb_c178` · Requer nível 13 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Passo Entre Ameaças · mais dois poderes de Esgrima ou Bucaneiro

Uma vez por rodada, ao vencer teste oposto para atravessar espaço inimigo, pode gastar 2 PE para atacá-lo.

### Pirouette

**ID** `ecl_cmb_c157` · Requer nível 13 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** En Garde · mais dois poderes de Esgrima

Enquanto estiver em En Garde, gaste uma ação de movimento para receber B de Defesa por uma rodada. Pode acumular com T de En Garde.

### Remise

**ID** `ecl_cmb_c158` · Requer nível 13 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** En Garde · mais dois poderes de Esgrima

Enquanto estiver em En Garde, uma vez por rodada, quando usar Atacar, pode gastar 2 PE para realizar um ataque adicional.

### Touché

**ID** `ecl_cmb_c156` · Requer nível 13 de Combatente · Esgrimista · Motor sem efeito declarado

**Requisitos** Esgrimista · mais dois poderes de Esgrima

Ao se aproximar de inimigo e atacá-lo com arma corpo a corpo leve ou ágil no mesmo turno, pode gastar 2 PE para aumentar o dano em um passo e ampliar a margem de ameaça daquele ataque em metade do mod. do atributo principal.

### Aventureiro Ávido

**ID** `ecl_cmb_c176` · Requer nível 13 de Combatente · Estrategista · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, pode gastar 5 PE para realizar ação comum ou de movimento adicional. Se possuir Surto Heroico, em vez disso o custo desse poder é reduzido em 2 PE, mínimo 1. Não concede duas ações pela mesma ativação.

### Planejamento Marcial

**ID** `ecl_cmb_c152` · Requer nível 13 de Combatente · Estrategista · Motor sem efeito declarado

**Requisitos** Treinado em Guerra (conferência pela mesa) · três poderes de Estrategista

Uma vez por dia, gaste uma hora e 3 PE para escolher poder de Combatente ou de combate cujos requisitos satisfaça permanentemente. Recebe os benefícios até o dia seguinte. Não concede acesso a outra distinção, não conta como antecedente e não pode escolher o próprio Planejamento Marcial. Bônus temporários respeitam as faixas.

### Arsenal do Improviso

**ID** `ecl_cmb_c195` · Requer nível 13 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral · Combate Improvisado

Seu domínio sobre armas improvisadas permite transformar objetos comuns em instrumentos de combate surpreendentemente eficientes.

Ao utilizar Combate Improvisado, o objeto pode utilizar o dano-base de uma arma marcial com a qual seja proficiente, desde que possua características físicas compatíveis.

Além disso, o objeto pode receber uma das seguintes propriedades, conforme sua estrutura:

- Leve: objetos pequenos e facilmente manejáveis.
- Ágil: objetos que permitem movimentos precisos.
- Versátil: objetos que podem ser manejados com uma ou duas mãos.
- Alongada: objetos suficientemente compridos para ampliar seu alcance.
- Arremesso: objetos adequados para serem arremessados.

A propriedade deve ser determinada de acordo com as características do objeto e não pode ser alterada enquanto ele permanecer inalterado.

Este poder não concede propriedades amaldiçoadas, aprimoramentos de equipamento ou efeitos especiais de armas.

### Ataque Redirecionado

**ID** `ecl_cmb_c197` · Requer nível 13 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, imediatamente após errar um ataque com uma arma corpo a corpo, pode gastar 2 PE para redirecioná-lo contra outra criatura dentro do alcance da mesma arma.

Utilize o resultado natural da rolagem original, recalculando os modificadores de ataque aplicáveis ao novo alvo, sem realizar uma nova rolagem.

O ataque redirecionado substitui o ataque original, sendo considerado uma única instância de ataque. Dessa maneira, não ativa efeitos decorrentes da falha contra o alvo original.

Uma falha automática na rolagem original permanece uma falha automática.

### Fluxo Perfeito

**ID** `ecl_cmb_fluxo_perfeito` · Requer nível 13 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral · Fluxo

Se acertar todos os ataques realizados em seu turno, recebe 3 PP temporários no início do próximo turno, cumulativos com os PP de Fluxo. Expiram ao fim desse turno.

### Golpe de Abertura

**ID** `ecl_cmb_c199` · Requer nível 13 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, ao acertar um ataque com uma arma, pode optar por reduzir à metade o dano total do ataque, antes da aplicação das reduções de dano do alvo, para expor a guarda da criatura atingida.

O próximo ataque realizado por um aliado contra essa criatura recebe vantagem, desde que seja realizado antes do início do próximo turno do usuário deste poder.

O próprio usuário não pode usufruir da abertura criada por este poder.

Múltiplas aplicações de Golpe de Abertura não se acumulam, e a abertura é encerrada após beneficiar um ataque.

### Retirada Coordenada

**ID** `ecl_cmb_c198` · Requer nível 13 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, ao utilizar a ação Desengajar, pode gastar 2 PE para orientar um aliado adjacente a realizar uma retirada coordenada.

O aliado escolhido pode utilizar sua própria Reação para se deslocar até metade de seu deslocamento, sem provocar ataques de oportunidade durante esse movimento.

O aliado deve possuir liberdade de movimentos e ser capaz de compreender suas instruções.

Esse deslocamento não é considerado uma ação Desengajar realizada pelo aliado.

### Ruptura de Ritmo

**ID** `ecl_cmb_c196` · Requer nível 13 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral

Uma vez por rodada, ao acertar um ataque com uma arma, pode gastar 3 PE para interromper o ritmo de combate da criatura atingida.

A criatura deve realizar um teste de resistência de Fortitude contra sua CD de Especialização. Em falha, fica impossibilitada de utilizar Reações até o início de seu próximo turno.

Uma criatura submetida a este poder, independentemente do resultado do teste de resistência, não pode ser afetada novamente por Ruptura de Ritmo até o fim de seu próximo turno, inclusive por outros usuários do poder.

Este poder não remove ações comuns ou de movimento, nem interrompe efeitos que já estejam ativos.

### Defensor de Civis

**ID** `ecl_cmb_c180` · Requer nível 13 de Combatente · Guardião · Motor com efeito declarado

**Requisitos** Acesso geral · Presença 16

Recebe B de Defesa e +2 em TR. Ao acertar inimigo que ameaça civis, recebe 2 PE temporários, até N por cena, que expiram no fim da cena. A geração exige ameaça real a civis, não alvos encenados.

### Especialização em Armadura

**ID** `ecl_cmb_c146` · Requer nível 13 de Combatente · Guardião · Motor com efeito declarado

**Requisitos** Três poderes de Guardião, Resiliência ou Posturas

Enquanto vestir armadura pesada, recebe RD 5. Unifica as entradas A41 e A45, não pode ser adquirida duas vezes.

### Solidez

**ID** `ecl_cmb_c147` · Requer nível 13 de Combatente · Guardião · Motor sem efeito declarado

**Requisitos** Três poderes de Guardião ou Posturas · escudo

Enquanto empunhar escudo, soma o bônus de Defesa proveniente do próprio escudo aos testes de resistência. Bônus de poderes marciais não são considerados bônus do escudo.

### Torre Armada

**ID** `ecl_cmb_c148` · Requer nível 13 de Combatente · Guardião · Motor sem efeito declarado

**Requisitos** Três poderes de Guardião ou Posturas

Quando inimigo errar ataque contra você, pode gastar 1 PE para receber metade do mod. do atributo principal nas rolagens de dano contra ele até o fim do próximo turno. Aplicações não se acumulam.

### Aparar Técnica

**ID** `ecl_cmb_c174` · Requer nível 13 de Combatente · Guerreiro Amaldiçoado · Motor sem efeito declarado

**Requisitos** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Treinado em Feitiçaria · Fogo e Aço

Uma vez por rodada, ao falhar em TR contra técnica amaldiçoada, pode gastar 2 PE para fazer teste de ataque e usar o resultado no lugar do TR. Se superar a CD em 10 ou mais, evita completamente o efeito e o reflete contra a fonte, sem alterar outros alvos ou o restante da área. O teste de ataque respeita suas faixas de Acerto.

### Preparação Veloz

**ID** `ecl_cmb_c173` · Requer nível 13 de Combatente · Guerreiro Amaldiçoado · Motor sem efeito declarado

**Requisitos** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Treinado em Feitiçaria · Fogo e Aço

Na primeira rodada do combate, pode usar uma técnica amaldiçoada de alcance pessoal como ação livre, uma vez por combate, pagando seu custo normal.

### Armas Perfeitas

**ID** `ecl_cmb_c169` · Requer nível 13 de Combatente · Mestre de Armas · Motor sem efeito declarado

**Requisitos** Armas Escolhidas · mais dois poderes de Mestre de Armas

Ataques com armas do grupo escolhido ignoram até 10 de RD do tipo de dano causado.

### Técnicas da Força

**ID** `ecl_cmb_c170` · Requer nível 13 de Combatente · Mestre de Armas · Motor sem efeito declarado

**Requisitos** Golpes Potentes ou Investida Destruidora · mais dois poderes de Mestre de Armas ou Investidas

Aprende duas Artes. Nuvens Espirais: com ação completa, faça até três ataques contra inimigo no alcance, pagando 2 PP por ataque. Cada acerto causa +2d6 energético e empurra o alvo 3 m, acompanhando o movimento. Onda do Dragão: ao usar Atacar, gaste 5 PP para obter vantagem no ataque, se acertar, empurra 6 m, causa +3d12 energético e ignora metade da RD do alvo.

### Postura da Tempestade

**ID** `ecl_cmb_c171` · Requer nível 13 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Três poderes de Posturas ou Investidas

Ao acertar ataque, alvo faz TR de Fortitude, em falha, fica caído. Se já estiver caído, faz novo teste e, em falha, fica imóvel até o início do próprio turno.

### Postura do Céu

**ID** `ecl_cmb_c172` · Requer nível 13 de Combatente · Mestre de Posturas · Motor com efeito declarado

**Requisitos** Três poderes de Posturas

O alcance de seus ataques dobra e recebe +2 em testes de perícia, exceto testes de ataque. No início de cada turno, recebe 2 PP temporários que expiram no início do turno seguinte e não acumulam entre turnos. PP temporários não podem ser usados para reforços de duração superior à sua expiração (podem pagar entrada).

### Estampido Ensurdecedor

**ID** `ecl_cmb_c160` · Requer nível 13 de Combatente · Pistoleiro · Motor sem efeito declarado

**Requisitos** Grudar o Cano · mais dois poderes de Pistoleiro

Ao atacar à distância com arma de fogo, pode gastar 1 PE para deixar criaturas adjacentes abaladas e surdas. Fortitude (CD Presença) reduz a duração para uma rodada. A duração em falha não consta da fonte, provisoriamente dura até o fim da cena.

### Mestre Pistoleiro

**ID** `ecl_cmb_c161` · Requer nível 13 de Combatente · Pistoleiro · Motor sem efeito declarado

**Requisitos** Pistoleiro Avançado · mais dois poderes de Pistoleiro

Desemperrar arma de fogo exige ação de movimento. Amplia em 1 a margem de ameaça com armas de fogo.

### Determinação Inabalável

**ID** `ecl_cmb_c151` · Requer nível 13 de Combatente · Resiliência · Motor sem efeito declarado

**Requisitos** Durão · dois poderes de Resiliência ou Guardião

Com metade dos PV máximos ou menos, recebe +2 em TR e o custo de Durão é reduzido em 1 PE (mínimo 1).

### Evasão Aprimorada

**ID** `ecl_cmb_c177` · Requer nível 13 de Combatente · Resiliência · Motor sem efeito declarado

**Requisitos** Evasão · mais dois poderes de Resiliência, Guardião ou Esgrima

Ao sofrer efeito cujo Reflexos reduziria dano à metade, não sofre dano em sucesso e sofre metade em falha. Substitui Evasão. Não funciona com armadura pesada ou condição imóvel.

### Resoluto

**ID** `ecl_cmb_c150` · Requer nível 13 de Combatente · Resiliência · Motor sem efeito declarado

**Requisitos** Dois poderes de Resiliência ou Guardião

Uma vez por efeito, pode gastar 1 PE para refazer TR contra condição que já o afeta, somando metade do mod. do atributo principal. Em sucesso, encerra o efeito sobre si. Exceção de antecedente pela linha curta.

## Nível 17

### Mestre do Disparo

**ID** `ecl_cmb_c186` · Requer nível 17 de Combatente · Arqueiro · Motor sem efeito declarado

**Requisitos** Marca da Presa · Arqueiro · Tiro de Abate · mais um poder de Arqueiro ou Caçador

Pode ativar Marca da Presa como ação livre. Uma vez por rodada, ao atacar com arco ou besta um alvo marcado, pode fazer um ataque adicional contra ele.

### Mestre da Infiltração

**ID** `ecl_cmb_c185` · Requer nível 17 de Combatente · Assassino · Motor sem efeito declarado

**Requisitos** Ataque Furtivo · Precisão Furtiva ou Mestre Assassino · mais dois poderes de Assassino

Ao realizar Ataque Furtivo ou teste de perícia próprio de operação de infiltração, pode gastar 5 PE para receber E de Acerto se for um teste de ataque, ou metade do mod. do atributo principal se for outra perícia. Não soma os dois bônus no mesmo teste.

### Mestre Caçador

**ID** `ecl_cmb_c188` · Requer nível 17 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · Ponto Fraco ou Inimigo de Maldições ou Feiticeiros · mais dois poderes de Caçador

Pode usar Marca da Presa como ação livre. Na ativação, pode pagar 5 PE para ampliar em 2 a margem de ameaça contra a criatura. Ao reduzir alvo marcado a 0 PV, recupera 5 PE, no máximo uma vez por rodada.

### Sentinela

**ID** `ecl_cmb_c187` · Requer nível 17 de Combatente · Caçador · Motor sem efeito declarado

**Requisitos** Marca da Presa · Avanço do Predador ou Batedor Marcial · mais dois poderes de Caçador

Uma vez por rodada, quando criatura marcada acertar ataque contra aliado, pode gastar 1 PE e reação para atacar a criatura, se estiver ao alcance de sua arma.

### Tempestade de Lâminas

**ID** `ecl_cmb_c189` · Requer nível 17 de Combatente · Duas Armas · Motor sem efeito declarado

**Requisitos** Ambidestria · Chuva de Lâminas · Sequência do Predador ou Sequência Dilaceradora · mais um poder de Duas Armas

Ao usar Chuva de Lâminas, pode fazer um quarto ataque com a arma secundária, sem criar uma nova ação Atacar. A sequência própria de Ambidestria totaliza quatro ataques, outros efeitos seguem seus gatilhos e limites.

### Entrada Triunfal

**ID** `ecl_cmb_c184` · Requer nível 17 de Combatente · Estrategista · Motor sem efeito declarado

**Requisitos** Presença Paralisante · Análise Tática ou Planejamento Marcial · mais dois poderes de Estrategista

Se for o primeiro na iniciativa ao começar combate, recebe PV temporários iguais à metade dos PV máximos, até o fim da cena.

### Comando de Retirada

**ID** `ecl_cmb_c200` · Requer nível 17 de Combatente · Gerais · Motor sem efeito declarado

**Requisitos** Acesso geral · Retirada Coordenada

Ao utilizar Retirada Coordenada, pode gastar 4 PE, em vez de 2 PE, para orientar até dois aliados dentro de seu alcance curto.

Cada aliado escolhido pode utilizar sua própria Reação para se deslocar até a totalidade de seu deslocamento, sem provocar ataques de oportunidade durante esse movimento.

Os demais requisitos de Retirada Coordenada permanecem aplicáveis, exceto a exigência de adjacência, substituída pelo alcance curto.

Esta habilidade aprimora Retirada Coordenada, não permitindo que ambas sejam utilizadas separadamente na mesma rodada.

### Domínio Absoluto (Acerto)

**ID** `ecl_cmb_aprimorar_26_acerto` · Requer nível 26 de Combatente · Gerais · Aprimoramento · Motor com efeito declarado

**Requisitos** Fonte T ou B e 6 antecedentes

Selecione uma fonte já adquirida que forneça a faixa T ou B ao mesmo atributo. O bônus só entra enquanto a fonte estiver ativa.

A fonte aprimorada fornece a faixa A de acerto enquanto estiver ativa.

### Domínio Absoluto (Defesa)

**ID** `ecl_cmb_aprimorar_26_defesa` · Requer nível 26 de Combatente · Gerais · Aprimoramento · Motor com efeito declarado

**Requisitos** Fonte T ou B e 6 antecedentes

Selecione uma fonte já adquirida que forneça a faixa T ou B ao mesmo atributo. O bônus só entra enquanto a fonte estiver ativa.

A fonte aprimorada fornece a faixa A de defesa enquanto estiver ativa.

### Especialização Avançada (Acerto)

**ID** `ecl_cmb_aprimorar_17_acerto` · Requer nível 17 de Combatente · Gerais · Aprimoramento · Motor com efeito declarado

**Requisitos** Fonte T ou B e 4 antecedentes

Selecione uma fonte já adquirida que forneça a faixa T ou B ao mesmo atributo. O bônus só entra enquanto a fonte estiver ativa.

A fonte aprimorada fornece a faixa E de acerto enquanto estiver ativa.

### Especialização Avançada (Defesa)

**ID** `ecl_cmb_aprimorar_17_defesa` · Requer nível 17 de Combatente · Gerais · Aprimoramento · Motor com efeito declarado

**Requisitos** Fonte T ou B e 4 antecedentes

Selecione uma fonte já adquirida que forneça a faixa T ou B ao mesmo atributo. O bônus só entra enquanto a fonte estiver ativa.

A fonte aprimorada fornece a faixa E de defesa enquanto estiver ativa.

### Maestria Marcial (Acerto)

**ID** `ecl_cmb_aprimorar_21_acerto` · Requer nível 21 de Combatente · Gerais · Aprimoramento · Motor com efeito declarado

**Requisitos** Fonte T ou B e 5 antecedentes

Selecione uma fonte já adquirida que forneça a faixa T ou B ao mesmo atributo. O bônus só entra enquanto a fonte estiver ativa.

A fonte aprimorada fornece a faixa M de acerto enquanto estiver ativa.

### Maestria Marcial (Defesa)

**ID** `ecl_cmb_aprimorar_21_defesa` · Requer nível 21 de Combatente · Gerais · Aprimoramento · Motor com efeito declarado

**Requisitos** Fonte T ou B e 5 antecedentes

Selecione uma fonte já adquirida que forneça a faixa T ou B ao mesmo atributo. O bônus só entra enquanto a fonte estiver ativa.

A fonte aprimorada fornece a faixa M de defesa enquanto estiver ativa.

### Ataque Amaldiçoado

**ID** `ecl_cmb_c192` · Requer nível 17 de Combatente · Guerreiro Amaldiçoado · Motor sem efeito declarado

**Requisitos** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Treinado em Feitiçaria · Fogo e Aço · Preparação Veloz ou Aparar Técnica

Uma vez por rodada, ao realizar ataque corpo a corpo, pode gastar 2 PE para infundi-lo com energia amaldiçoada. Se acertar, pode usar técnica amaldiçoada com execução de ação comum ou de movimento como ação livre, pagando o custo normal e tendo a criatura atingida como alvo ou centro da área. A técnica não reinicia o gatilho deste poder.

### Mestre da Postura

**ID** `ecl_cmb_c191` · Requer nível 17 de Combatente · Mestre de Posturas · Motor sem efeito declarado

**Requisitos** Preparação Rápida · três posturas conhecidas

Pode manter até duas posturas simultâneas, pagando a entrada e os reforços de cada uma. Benefícios das mesmas faixas não acumulam, todas as restrições e penalidades permanecem. Se duas posturas impuserem condições contraditórias que não possa cumprir simultaneamente, não podem ser mantidas juntas.

### Bravura Final

**ID** `ecl_cmb_c182` · Requer nível 17 de Combatente · Resiliência · Motor sem efeito declarado

**Requisitos** Durão · Determinação Inabalável · mais dois poderes de Resiliência ou Guardião

Ao ser reduzido a 0 PV ou menos, pode gastar 3 PE para permanecer consciente e de pé até o fim da cena ou atingir o limiar de morte do sistema, o que ocorrer primeiro. Ao terminar, aplica os efeitos dos PV atuais. Não combina com Potência Antes de Cair no mesmo evento de queda. A duração não estava explícita na fonte, esta é uma proposta.

### Potência Antes de Cair

**ID** `ecl_cmb_c183` · Requer nível 17 de Combatente · Resiliência · Motor sem efeito declarado

**Requisitos** Durão · Determinação Inabalável ou Resoluto · mais dois poderes de Resiliência ou Guardião

Uma vez por descanso longo, ao ser reduzido a 0 PV, pode interromper o turno em andamento e realizar imediatamente um turno final. Permanece com 0 PV, dano provoca falhas no teste de morte. Ao fim do turno, fica inconsciente e recebe um nível de exaustão. Não pode usar Bravura Final para o mesmo evento.

## Propriedades do Golpe Pessoal

Parte de Artes do Combate. O golpe fica vinculado a uma arma e tem custo nominal mínimo de 1 PP. A tabela mostra as opções disponíveis no montador atual.

| Propriedade | Custo | Efeito |
| --- | --- | --- |
| Amplo | 3 PP | Inclui uma criatura adicional válida. |
| Atroz | 5 PP | Acrescenta 1d12 do mesmo tipo de dano da arma. |
| Letal | 3 PP | Aumenta a margem de crítico em 1. |
| Longo | 1 PP no corpo a corpo ou 3 PP à distância | Aumenta o alcance em 1,5 m no corpo a corpo ou 9 m à distância, inclusive arremesso. |
| Preciso | 2 PP | Dá vantagem no teste de ataque. |
| Lento | Crédito de 2 PP | Exige Ação Completa. |
| Desfocado | Crédito de 2 PP por aplicação | Aplica −4 no Acerto por compra, até três aplicações no mesmo Golpe Pessoal. |
| Sacrifício | Crédito de 1 PP | Causa perda de 10 PV ao desferir o golpe. |
| Penetrante | 1 PP por compra | Ignora 2 de RD por compra. |
| Conjurador | 6 PP | Após acertar, permite conjurar um Feitiço elegível por pontos, de ND até o BT, pagando o custo normal do Feitiço. |
| Elemental | 2 PP por dado | Acrescenta 1d12 pós-ataque do tipo escolhido. Tipos disponíveis: Ácido, Eletricidade, Fogo, Frio. |

Conjurador cobra 6 PP na preparação e o custo do Feitiço após o acerto. São elegíveis Feitiços de ação comum, movimento, bônus ou livre com entrega a um alvo ou por área.

## Fontes do catálogo

- [Catálogo ativo do Combatente](../src/systems/eclesiastes/combatente/catalogo.js)
- [Descrições dos poderes](../src/systems/eclesiastes/combatente/catalogo.json)
- [Propriedades do Golpe Pessoal](../src/systems/eclesiastes/combatente/golpe-pessoal.js)

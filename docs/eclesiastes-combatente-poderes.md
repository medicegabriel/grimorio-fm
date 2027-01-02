# Poderes do Combatente em Eclesiastes

Catálogo de **Especializações → Combatente** em **/Eclesiastes**, consultado em **02/01/2027**. São **197 entradas**, com **4 bases automáticas** e **193 escolhas**. As descrições vêm do catálogo do commit `d7438c2`, que coincide com a `main` no GitHub e tem status bem-sucedido no Vercel. O domínio de produção estava inacessível para conferência direta nesta sessão. [Commit no GitHub](https://github.com/medicegabriel/grimorio-fm/commit/d7438c257fdea9149ec3bc87ba40fad10961b675) · [Deploy no Vercel](https://vercel.com/medicegabriels-projects/grimorio-fm/HH4zR1x8Bsg2wE3SWVSSFsuUcxch)

A ficha registra a aquisição dos poderes e verifica os pré-requisitos que consegue ler. Os estados abaixo se referem ao **efeito do poder**.

- **Automatizado.** A ficha calcula ou executa o efeito após a escolha ou ativação indicada.
- **Parcial.** A ficha resolve parte do poder. Cada entrada indica o que conferir na mesa.
- **Manual.** A mesa aplica o efeito descrito.

**Faixas usadas nas descrições.** T vale metade do modificador da Técnica a partir do nível 9 de Combatente. B vale metade do Bônus de Treinamento a partir do nível 13. As duas arredondam para baixo, com mínimo zero. PP são Pontos de Preparo.

| Faixa | Entradas |
| --- | ---: |
| [Bases automáticas](#bases-automáticas) | 4 |
| [Nível 2](#nível-2) | 41 |
| [Nível 5](#nível-5) | 55 |
| [Nível 9](#nível-9) | 37 |
| [Nível 13](#nível-13) | 47 |
| [Nível 17](#nível-17) | 13 |

[Propriedades do Golpe Pessoal](#propriedades-do-golpe-pessoal) · [Fontes do levantamento](#fontes-do-levantamento)

## Bases automáticas

### Artes do Combate

Mestre de Posturas · Base no nível 1 · `ecl_cmb_c007`

Seus PP máximos são o nível de Combatente + BT. Recupera 1 PP ao eliminar um inimigo hostil relevante, 2 PP ao analisar o campo com ação comum, metade do máximo em descanso curto e todos em descanso longo. Recuperação não ultrapassa o máximo. Quando faz um ataque, você pode desferir seu Golpe Pessoal, uma técnica única, com efeitos determinados por você. Você constrói seu Golpe Pessoal escolhendo efeitos da lista a seguir. Cada efeito possui um custo, e a soma deles será o custo do Golpe Pessoal (mínimo 1 PP). O Golpe Pessoal só pode ser usado com uma arma específica. Quando sobe de nível, você pode reconstruir seu Golpe Pessoal e alterar a arma que ele usa (ou gastar um interlúdio para isso). Só pode ser usado uma vez por rodada. Conhece as cinco Artes: Arremesso Ágil: ao atacar corpo a corpo, gaste 1 PP para atacar um segundo alvo com arma de arremesso como ação livre, uma vez por rodada. Distração Letal: ao atacar, gaste 1 PP, no 9º nível, se acertar, reduz a Defesa do alvo em até T por uma rodada. Reduções dessa arte não se somam entre si. Execução Silenciosa: ao atacar criatura desprevenida, gaste 1 PP para adicionar 1d6 de dano, +1d6 a cada dois pontos completos de mod. de Sabedoria. Golpe Descendente: gaste 1 PP ao atacar corpo a corpo, no 9º nível, ao acertar, recebe T de Defesa até o início do próximo turno. Investida Imediata: ao usar Atacar, gaste 2 PP para aproximar-se até mod. de Sabedoria × 1,5 m sem provocar ataques de oportunidade e executar a investida. Distração Letal e Golpe Descendente são conhecidas desde a aquisição das Artes, mas seus efeitos mecânicos e custos só ficam disponíveis no 9º nível.

**Parcial.** A ficha calcula o máximo de PP, cobra a ação ao analisar o campo e oferece recuperação por abate e descanso. O Golpe Pessoal vincula uma arma, calcula e cobra PP, controla um uso por rodada e libera suas rolagens após a confirmação do acerto. Todas as Artes cobram PP pelo painel. Arremesso Ágil registra um uso na rodada, Execução Silenciosa acrescenta os dados à rolagem e Golpe Descendente aplica T de Defesa depois que você confirma o acerto. Distração Letal e Investida Imediata mostram os valores calculados.

**Mesa.** Identifique o abate hostil e os gatilhos das Artes. Faça o segundo ataque de Arremesso Ágil, aplique Distração Letal à Defesa do alvo e resolva o movimento, o ataque e as oportunidades de Investida Imediata na mesa. No Golpe Pessoal, confirme acerto, crítico ou erro e declare quando a reconstrução usa um interlúdio.

### Duelo

Duelista · Base no nível 5 · `ecl_cmb_c004`

A partir do 5º nível, gaste 2 PE para escolher um oponente em alcance curto. Até o fim da cena, recebe +15 nas rolagens de dano contra ele. A cada 4 níveis de Combatente, pode gastar +1 PE na ativação para aumentar o dano em +2. Sempre que acertar um golpe no alvo do duelo recebe 1 PP, se atacar alguém que não está em duelo contra você, perde 1 PP.

**Parcial.** O painel cobra a Ação Comum e os PE, registra o oponente e calcula o dano adicional conforme os PE investidos. A rolagem de dano do Duelo inclui esse bônus. Os botões de resultado recuperam ou debitam 1 PP quando há um ataque registrado.

**Mesa.** Escolha o alvo elegível, declare o resultado do ataque e encerre o Duelo pelo painel quando couber.

### Durão

Resiliência · Base no nível 13 · `ecl_cmb_c005`

**Pré-requisitos.** 13º nível.

Ao sofrer dano, pode gastar 6 PE para reduzir à metade o dano integral recebido, antes da aplicação da RD. Não pode aplicar Durão mais de uma vez à mesma instância. Depois de Durão, aplique a Redução de Dano e, em seguida, a Resistência, quando aplicável.

**Automatizado.** Informe o dano bruto e o tipo e selecione Durão. A ficha cobra o custo, reduz o dano à metade, aplica a RD e depois a Resistência, quando cabíveis, e atualiza os Pontos de Vida. Se houver conflito de defesas, você escolhe qual usar.

### Autossuficiente

Mestre de Armas · Base no nível 20 · `ecl_cmb_c190`

Tornando-se um mestre das técnicas armadas, você consegue ser autossuficiente na energia para usar seu Golpe Pessoal. Sempre que realizar um Golpe Pessoal, recebe 6 PP temporários para serem usados no ataque. Uma vez por cena, você pode escolher transformar esse valor em 12. Além disso, todos seus ataques causam um dado de dano adicional, do mesmo tipo da arma manuseada.

**Automatizado.** O Motor acrescenta um dado ao dano com armas. No Golpe Pessoal, a ficha usa uma reserva de 6 PP para abater o custo e controla o reforço de 12 PP uma vez por cena.

## Nível 2

### Armadilha: Cabo de Contenção

Armadilheiro · Escolha de nível 2 · `ecl_cmb_c030`

**Pré-requisitos.** Regra Armadilhas.

O alvo faz Reflexos (CD Sabedoria). Em sucesso fica caído, em falha fica agarrado. Pode escapar com ação comum e Força ou Acrobacia (CD Sabedoria).

**Parcial.** Com Armadilhas, este tipo aparece no seletor. O painel cobra 3 PE, registra o local e permite marcar a armadilha como acionada.

**Mesa.** Resolva as criaturas atingidas, o teste, o dano ou as condições que a descrição indicar.

### Armadilha: Estilhaços

Armadilheiro · Escolha de nível 2 · `ecl_cmb_c029`

**Pré-requisitos.** Regra Armadilhas.

A criatura que ativa a armadilha sofre 6d6 de perfuração, Reflexos (CD Sabedoria) reduz à metade.

**Parcial.** Com Armadilhas, este tipo aparece no seletor. O painel cobra 3 PE, registra o local e permite marcar a armadilha como acionada.

**Mesa.** Resolva as criaturas atingidas, o teste, o dano ou as condições que a descrição indicar.

### Armadilha: Garra de Contenção

Armadilheiro · Escolha de nível 2 · `ecl_cmb_c028`

**Pré-requisitos.** Regra Armadilhas.

A criatura que ativa a armadilha sofre 2d6 de perfuração e fica agarrada. Pode escapar com ação comum e teste de Força ou Acrobacia (CD Sabedoria).

**Parcial.** Com Armadilhas, este tipo aparece no seletor. O painel cobra 3 PE, registra o local e permite marcar a armadilha como acionada.

**Mesa.** Resolva as criaturas atingidas, o teste, o dano ou as condições que a descrição indicar.

### Armadilha: Rede de Contenção

Armadilheiro · Escolha de nível 2 · `ecl_cmb_c031`

**Pré-requisitos.** Regra Armadilhas.

As criaturas na área ficam enredadas e não podem sair dela, cada uma pode se libertar com ação comum e Força ou Acrobacia (CD 25). A área é terreno difícil. Ao preparar, escolha o número mínimo de criaturas presentes para ativá-la.

**Parcial.** Com Armadilhas, este tipo aparece no seletor. O painel cobra 3 PE, registra o local e permite marcar a armadilha como acionada.

**Mesa.** Resolva as criaturas atingidas, o teste, o dano ou as condições que a descrição indicar.

### Armadilhas

Armadilheiro · Escolha de nível 2 · `ecl_cmb_c006`

Para preparar uma armadilha, gaste uma ação completa e 3 PE em ambiente com materiais adequados. A armadilha ocupa uma área de 3 m de lado adjacente a você e é acionada pela primeira criatura que entrar, salvo descrição contrária. Quem testemunhar a montagem sabe onde ela está, outras criaturas podem localizá-la com uma ação comum e Investigação (CD Sabedoria). Pode aplicar uma dose de veneno à armadilha como a uma arma.

**Parcial.** O painel registra o tipo e o local, cobra 3 PE e permite retirar a armadilha da lista ao marcar o acionamento.

**Mesa.** Controle a Ação Completa, os materiais, a área, a descoberta, a primeira criatura que entra e a aplicação de veneno.

### Arqueiro

Arqueiro · Escolha de nível 2 · `ecl_cmb_c023`

**Pré-requisitos.** Sabedoria 12.

Com armas de ataque à distância, adiciona seu mod. de Sabedoria ao dano, limitado a N. Pode usar Sabedoria em lugar do atributo normalmente utilizado no ataque, sem somá-los.

**Manual.** A mesa aplica o efeito descrito acima.

### Olhos de Águia

Arqueiro · Escolha de nível 2 · `ecl_cmb_c024`

Uma vez por rodada, pode gastar 1 PE para realizar Mirar como ação livre.

**Manual.** A mesa aplica o efeito descrito acima.

### Arremesso Disfarçado

Arsenal Cíclico · Escolha de nível 2 · `ecl_cmb_c053`

**Pré-requisitos.** Treinado em Enganação.

Uma vez por rodada, gaste ação de movimento para retirar e arremessar item que esteja vestindo contra criatura em alcance curto, como parte da ação, faça ataque com arma de arremesso ou use um preparado alquímico/poção previsto pela campanha.

**Manual.** A mesa aplica o efeito descrito acima.

### Arremessos Potentes

Arsenal Cíclico · Escolha de nível 2 · `ecl_cmb_c052`

**Pré-requisitos.** Ambidestria.

Armas de arremesso causam dano um passo acima. No início do turno, pode gastar 1 PE para ignorar RD com essas armas até o fim do turno em valor igual ao menor entre BT e ⌊N/2⌋.

**Manual.** A mesa aplica o efeito descrito acima.

### Arsenal Cíclico

Arsenal Cíclico · Escolha de nível 2 · `ecl_cmb_c034`

Uma vez por rodada, pode sacar ou trocar um item como ação livre. Após atacar com arma de um grupo e trocar para outro grupo na mesma rodada ou na seguinte, recebe +1 dado de dano com a nova arma até o fim do próximo turno. Trocas não acumulam dados adicionais desse efeito.

**Manual.** A mesa aplica o efeito descrito acima.

### Ataque Furtivo

Assassino · Escolha de nível 2 · `ecl_cmb_c018`

Uma vez por rodada, ao acertar criatura desprevenida em corpo a corpo ou alcance curto, ou criatura que esteja flanqueando, causa +1d6 de dano, mais 1d6 a cada dois níveis completos de Combatente. Criaturas imunes a críticos são imunes a esse dano, salvo exceção expressa.

**Manual.** A mesa aplica o efeito descrito acima.

### Disfarce Operacional

Assassino · Escolha de nível 2 · `ecl_cmb_c054`

**Pré-requisitos.** Treinado em Enganação.

Com uniforme ou traje comum, gaste ação completa e 1 PE para transformá-lo temporariamente em outra vestimenta mundana até o fim da cena. Recebe metade do mod. do atributo principal em Enganação para disfarce e os benefícios do novo vestuário.

**Manual.** A mesa aplica o efeito descrito acima.

### Presença Suprimida

Assassino · Escolha de nível 2 · `ecl_cmb_c047`

Recebe +2 em Furtividade. A penalidade por atacar e realizar ações chamativas enquanto usa Furtividade passa a −5.

**Parcial.** O Motor soma +2 em Furtividade.

**Mesa.** Aplique a penalidade de −5 para atacar ou realizar ações chamativas enquanto usa Furtividade.

### Truque de Feitiçaria

Assassino · Escolha de nível 2 · `ecl_cmb_c044`

**Pré-requisitos.** Inteligência 12.

Aprende um Feitiço de nível 1 à escolha e pode conjurá-lo pagando seu custo normal em PE. Usa Inteligência como atributo principal do Feitiço. Pode selecionar novamente para aprender outro Feitiço de nível 1, repetições não contam como novos antecedentes.

**Manual.** A mesa aplica o efeito descrito acima.

### Audácia

Bucaneiro · Escolha de nível 2 · `ecl_cmb_c045`

Ao realizar teste de perícia que não seja teste de ataque, pode gastar 2 PE para adicionar metade do mod. de Presença (arredondada para baixo).

**Manual.** A mesa aplica o efeito descrito acima.

### Companheiro de Missão

Caçador · Escolha de nível 2 · `ecl_cmb_c032`

**Pré-requisitos.** Presença 12 · treinado em Sobrevivência.

Possui um companheiro animal treinado para missões. Seus benefícios e estatísticas seguem a tabela de companheiros da campanha, ainda não incorporada. Não concede bônus numéricos indefinidos por conta própria.

**Manual.** A mesa aplica o efeito descrito acima.

### Marca da Presa

Caçador · Escolha de nível 2 · `ecl_cmb_c026`

Gaste uma ação de movimento e 1 PE para marcar uma criatura em alcance curto até o fim da cena. Seus ataques contra ela causam +1d4 de dano. A cada quatro níveis completos de Combatente, pode gastar +1 PE na ativação para adicionar +1d4 ao bônus. Uma única marca própria fica ativa por vez.

**Manual.** A mesa aplica o efeito descrito acima.

### Ambidestria

Duas Armas · Escolha de nível 2 · `ecl_cmb_c033`

**Pré-requisitos.** Destreza 14.

Se empunhar duas armas e pelo menos uma for leve, pode realizar dois ataques, um com cada arma, ao usar Atacar. Se fizer isso, sofre −2 em todos os testes de ataque até o início do próximo turno.

**Manual.** A mesa aplica o efeito descrito acima.

### Bloqueio Desconcertante

Esgrimista · Escolha de nível 2 · `ecl_cmb_c022`

**Pré-requisitos.** Esgrimista.

Quando uma criatura erra um ataque corpo a corpo contra você ou você bloqueia seu ataque com Aparar, pode gastar 1 PE para deixá-la desprevenida contra seu próximo ataque até o fim do seu próximo turno.

**Manual.** A mesa aplica o efeito descrito acima.

### Esgrimista

Esgrimista · Escolha de nível 2 · `ecl_cmb_c021`

**Pré-requisitos.** Inteligência 12.

Com uma arma corpo a corpo leve ou ágil, adiciona seu mod. de Inteligência ao dano, limitado a N. Pode utilizar Inteligência no lugar do atributo normalmente usado para o ataque com essa arma, sem somá-los.

**Manual.** A mesa aplica o efeito descrito acima.

### Análise Tática

Estrategista · Escolha de nível 2 · `ecl_cmb_c017`

**Pré-requisitos.** Treinado em Guerra.

Recebe +2 em Guerra e pode utilizar essa perícia para identificar características de oponentes humanoides.

**Manual.** A mesa aplica o efeito descrito acima.

### Flanqueador Superior

Estrategista · Escolha de nível 2 · `ecl_cmb_c050`

Enquanto estiver flanqueando uma criatura, ela sofre −2 em testes de resistência. Múltiplas aplicações deste poder não se acumulam.

**Manual.** A mesa aplica o efeito descrito acima.

### Golpe Falso

Estrategista · Escolha de nível 2 · `ecl_cmb_c049`

Como reação quando um aliado ataca inimigo no seu alcance, faça uma finta de distração. O inimigo faz TR de Astúcia, em falha, o aliado recebe vantagem naquele ataque.

**Manual.** A mesa aplica o efeito descrito acima.

### Posicionamento Ameaçador

Estrategista · Escolha de nível 2 · `ecl_cmb_c051`

Enquanto não estiver furtivo, pode conceder benefícios de Flanco a aliados mesmo usando arma de disparo ou de fogo, desde que o alvo esteja no primeiro alcance da sua arma e possa vê-lo.

**Manual.** A mesa aplica o efeito descrito acima.

### Rastreador

Explorador · Escolha de nível 2 · `ecl_cmb_c027`

Recebe +2 em Sobrevivência e pode rastrear com seu deslocamento normal sem penalidade no teste.

**Parcial.** O Motor soma +2 em Sobrevivência.

**Mesa.** Resolva o rastreio com Deslocamento normal e a dispensa de penalidade.

### Consumo Rápido

Gerais · Escolha de nível 2 · `ecl_cmb_c048`

Uma vez por rodada, pode ingerir uma bebida, preparado ou poção que esteja empunhando como ação livre, desde que o consumível exista nas regras da campanha.

**Manual.** A mesa aplica o efeito descrito acima.

### Crítico Melhorado

Gerais · Escolha de nível 2 · `ecl_cmb_c019`

Aumenta em 1 sua margem de ameaça de acerto crítico.

**Automatizado.** A ficha acrescenta +1 à Margem de Crítico nas linhas de ataque.

### Crítico Potente

Gerais · Escolha de nível 2 · `ecl_cmb_c020`

Ao obter um crítico, causa um dado adicional do mesmo tipo de dano da arma. Este dado é adicionado após a multiplicação normal do crítico.

**Automatizado.** A rolagem de Dano Crítico inclui um dado da arma fora da multiplicação do crítico.

### Escalada Tática

Gerais · Escolha de nível 2 · `ecl_cmb_c015`

Recebe +2 em Atletismo, que aumenta em +1 a cada quatro níveis após o 2º (+3 no 6º, +4 no 10º). Ao escalar, mantém seu deslocamento normal e não fica desprevenido em razão da escalada.

**Parcial.** O Motor soma e escala o bônus de Atletismo.

**Mesa.** Aplique o Deslocamento normal e a proteção contra ficar Desprevenido ao escalar.

### Extensão do Corpo

Gerais · Escolha de nível 2 · `ecl_cmb_c010`

O alcance de ataques com armas corpo a corpo aumenta em 1,5 m. Recebe +2 em testes para evitar desarme. O benefício de Acerto foi transferido para Sincronia Perfeita.

**Parcial.** O Motor soma 1,5 metro ao alcance das armas corpo a corpo.

**Mesa.** Aplique o +2 para evitar Desarmar.

### Fluxo

Gerais · Escolha de nível 2 · `ecl_cmb_c016`

Se realizar pelo menos um ataque em seu turno, recebe 1 PP temporário no início do próximo turno, a partir de nível 13, recebe 2. Expiram ao fim desse turno.

**Parcial.** A ficha conta ataques registrados. Ao passar o turno, calcula 1 PP temporário, ou 2 a partir do nível 13, e controla a expiração e o gasto.

**Mesa.** Registre pelo painel os ataques feitos fora da ficha.

### Ímpeto

Gerais · Escolha de nível 2 · `ecl_cmb_c011`

Gaste 1 PE para aumentar seu deslocamento em 5 m por uma rodada.

**Manual.** O Motor tem o incremento de +5 metros preparado, mas a versão publicada não oferece acionamento de Ímpeto. Gaste 1 PE e acompanhe o benefício por uma rodada na mesa.

### Renovação pelo Sangue

Gerais · Escolha de nível 2 · `ecl_cmb_c046`

Ao obter crítico contra inimigo hostil ou reduzi-lo a 0 PV, recupera +1 PP, no máximo uma vez por rodada. Não recupera duas vezes pelo mesmo ataque.

**Parcial.** Os botões de crítico hostil e abate aplicam a recuperação de Preparo. A ficha limita a parcela de Renovação pelo Sangue a uma vez por rodada.

**Mesa.** Informe o crítico ou abate e confirme se a criatura é hostil.

### Arma Amaldiçoada

Guerreiro Amaldiçoado · Escolha de nível 2 · `ecl_cmb_c043`

**Pré-requisitos.** Acesso geral.

Ao conjurar Feitiço empunhando arma corpo a corpo, recebe +2 na rolagem de dano do Feitiço e pode usar a mão da arma para executar seus gestos.

**Manual.** A escolha fica registrada e é verificada como pré-requisito dos poderes que a exigem. Os +2 de dano no Feitiço e o uso da mão da arma são resolvidos na mesa.

### Bater e Correr

Investidas · Escolha de nível 2 · `ecl_cmb_c036`

Recebe +3 m de deslocamento nas investidas, que aumenta em +1,5 m a cada quatro níveis após o 2º (4,5 m no 6º, 6 m no 10º, 7,5 m no 14º). Continuar o deslocamento depois de atacar pertence a Avanço Contínuo.

**Manual.** A mesa aplica o efeito descrito acima.

### Investida Defensiva

Investidas · Escolha de nível 2 · `ecl_cmb_c038`

Ao investir, não sofre a penalidade de −2 na Defesa, ignora terreno difícil durante o deslocamento da investida e esse deslocamento não provoca ataques de oportunidade.

**Manual.** A mesa aplica o efeito descrito acima.

### Investida Destruidora

Investidas · Escolha de nível 2 · `ecl_cmb_c037`

Antes de rolar o ataque de uma investida, pode gastar 2 PE para causar +2d8 de dano se acertar.

**Manual.** A mesa aplica o efeito descrito acima.

### Golpes Potentes

Mestre de Armas · Escolha de nível 2 · `ecl_cmb_c035`

O dano-base de armas com as quais seja proficiente aumenta em um passo e suas rolagens de dano recebem +2. Armas Escolhidas substitui o aumento de passo com o grupo selecionado.

**Parcial.** O Motor acrescenta um passo e +2 de dano às armas marcadas como treinadas.

**Mesa.** A substituição do passo de dano pelo grupo de Armas Escolhidas é manual.

### Romper Resistências

Mestre de Armas · Escolha de nível 2 · `ecl_cmb_c012`

Ao realizar um Golpe Especial, pode gastar 1 PE adicional para ignorar até 10 pontos de RD, limitados a N. Soma-se a Penetrante, respeitando a RD existente.

**Manual.** A mesa aplica o efeito descrito acima.

### Pistoleiro

Pistoleiro · Escolha de nível 2 · `ecl_cmb_c025`

Recebe proficiência com armas de fogo e +2 nas rolagens de dano com elas.

**Manual.** A mesa aplica o efeito descrito acima.

### Firmeza de Espírito

Resiliência · Escolha de nível 2 · `ecl_cmb_c014`

No início da cena, recebe PV temporários iguais a N + mod. de Presença, até o fim da cena.

**Manual.** A mesa aplica o efeito descrito acima.

## Nível 5

### Armadilheiro

Armadilheiro · Escolha de nível 5 · `ecl_cmb_c075`

**Pré-requisitos.** Uma armadilha escolhida.

A CD para localizar e resistir às suas armadilhas aumenta em metade do mod. do atributo principal, adiciona mod. de Sabedoria ao dano delas.

**Manual.** A mesa aplica o efeito descrito acima.

### Mira Destrutiva

Arqueiro · Escolha de nível 5 · `ecl_cmb_c070`

**Pré-requisitos.** Treinado em Percepção · um poder de Arqueiro ou Pistoleiro.

Ao Mirar, pode abdicar da vantagem para escolher Olho, Braço, Perna ou Ferida Interna. O próximo ataque sofre −5 no Acerto e, se acertar, aplica por uma rodada a consequência correspondente na tabela de Ferimentos Complexos da campanha.

**Manual.** Declare a Mira, a perda da vantagem e o −5 de Acerto. Em caso de acerto, use a tabela de Ferimentos Complexos da campanha.

### Tiro de Supressão

Arqueiro · Escolha de nível 5 · `ecl_cmb_c094`

**Pré-requisitos.** Marca da Presa.

Quando causar dano com arco ou besta contra criatura marcada, ela sofre −1 cumulativo no dano até o fim da cena, limitado ao PE gasto na Marca da Presa.

**Manual.** A mesa aplica o efeito descrito acima.

### Tiro Trespassante

Arqueiro · Escolha de nível 5 · `ecl_cmb_c069`

**Pré-requisitos.** Arqueiro.

Ao reduzir uma criatura a 0 PV com arma de disparo, pode gastar 1 PE para atacar uma segunda criatura adiante na mesma linha com a mesma arma e munição. Uma vez por rodada, esse ataque não reinicia o efeito.

**Manual.** A mesa aplica o efeito descrito acima.

### Assassinar

Assassino · Escolha de nível 5 · `ecl_cmb_c065`

**Pré-requisitos.** Ataque Furtivo.

Gaste ação de movimento e 3 PE para analisar criatura em alcance curto. Até o fim do próximo turno, dobre os dados extras do primeiro Ataque Furtivo que causar dano a ela.

**Manual.** A mesa aplica o efeito descrito acima.

### Ataque Furtivo Letal

Assassino · Escolha de nível 5 · `ecl_cmb_c066`

**Pré-requisitos.** Ataque Furtivo.

Sempre que rolar o resultado máximo de um dado extra de Ataque Furtivo, role um dado adicional do mesmo tipo. Os dados adicionais assim gerados não explodem novamente (decisão de balanceamento).

**Manual.** A mesa aplica o efeito descrito acima.

### Bombardeiro Furtivo

Assassino · Escolha de nível 5 · `ecl_cmb_c099`

**Pré-requisitos.** Ataque Furtivo · treinado em Ofício (alquimista).

Pode aplicar Ataque Furtivo ao usar preparados alquímicos de dano, observando as condições e limites usuais de Ataque Furtivo.

**Manual.** A mesa aplica o efeito descrito acima.

### Conhecimento Anatômico

Assassino · Escolha de nível 5 · `ecl_cmb_c067`

**Pré-requisitos.** Treinado em Medicina · Ataque Furtivo.

Contra humanoides, os dados do Ataque Furtivo aumentam em um passo.

**Manual.** A mesa aplica o efeito descrito acima.

### Emboscar

Assassino · Escolha de nível 5 · `ecl_cmb_c068`

**Pré-requisitos.** Treinado em Furtividade · um poder de Assassino.

Durante seu primeiro turno de combate, ao realizar a ação Atacar contra uma criatura desprevenida, pode realizar um ataque adicional contra ela como parte da mesma ação, sem gastar PE. Uma vez por combate.

**Manual.** A mesa aplica o efeito descrito acima.

### Infiltração Calculada

Assassino · Escolha de nível 5 · `ecl_cmb_c060`

**Pré-requisitos.** Inteligência 12 · um poder de Assassino.

Soma mod. de Inteligência aos testes de Prestidigitação e Furtividade, respeitando o teto de perícias.

**Parcial.** O Motor soma o modificador de Inteligência a Prestidigitação e Furtividade, com mínimo de zero.

**Mesa.** O efeito da ficha soma a parcela diretamente. O teto citado na descrição exige conferência de mesa.

### Mão na Boca

Assassino · Escolha de nível 5 · `ecl_cmb_c059`

**Pré-requisitos.** Treinado em Luta · Ataque Furtivo.

Recebe +2 em testes de agarrar que não sejam testes de ataque contra Defesa. Ao acertar Ataque Furtivo contra criatura desprevenida, pode tentar agarrá-la como ação livre. Se conseguir, ela não pode falar enquanto estiver agarrada por você.

**Manual.** A mesa aplica o efeito descrito acima.

### Sombra

Assassino · Escolha de nível 5 · `ecl_cmb_c061`

**Pré-requisitos.** Presença Suprimida · treinado em Furtividade.

Pode se movimentar normalmente enquanto utiliza Furtividade, sem a penalidade de movimentação furtiva. Recebe +2 em Furtividade, que soma com Presença Suprimida, e o bônus aumenta em +1 a cada quatro níveis após o 5º (+3 no 9º, +4 no 13º, +5 no 17º).

**Parcial.** O Motor soma o bônus escalonado de Furtividade junto das demais fontes.

**Mesa.** Resolva o Deslocamento durante a Furtividade.

### Insolência

Bucaneiro · Escolha de nível 5 · `ecl_cmb_c057`

Pode utilizar seu mod. de Presença no lugar do atributo normalmente utilizado para calcular Defesa, não os soma. Não funciona com armadura pesada ou condição imóvel.

**Manual.** A mesa aplica o efeito descrito acima.

### Sucesso Atrai Sucesso

Bucaneiro · Escolha de nível 5 · `ecl_cmb_c095`

**Pré-requisitos.** Audácia ou Insolência.

Gaste 2 PE para ativar até o fim da cena. Cada crítico contra inimigo concede +2 cumulativo nas rolagens de dano, até seu mod. de Presença.

**Manual.** A mesa aplica o efeito descrito acima.

### Espreitar

Caçador · Escolha de nível 5 · `ecl_cmb_c072`

**Pré-requisitos.** Marca da Presa.

Ao usar Marca da Presa, recebe +1 em testes de perícia contra a criatura marcada, exceto testes de ataque. O bônus aumenta em +1 por PE adicional gasto na Marca e dobra com Inimigo contra sua categoria, respeitando o teto de perícias.

**Manual.** A mesa aplica o efeito descrito acima.

### Imobilização Coordenada

Caçador · Escolha de nível 5 · `ecl_cmb_c077`

**Pré-requisitos.** Companheiro de Missão.

Gaste ação de movimento e 1 PE para tentar agarrar criatura em alcance curto usando Adestramento no lugar de Luta, com auxílio do companheiro. Se marcada, acrescente os dados de Marca da Presa como bônus no teste de manobra (respeita teto de perícia, não se aplica contra Defesa). Permanece agarrada até vencer teste de manobra contra o companheiro ou até você ordenar que solte, como ação livre.

**Manual.** A mesa aplica o efeito descrito acima.

### Destruição Dupla

Duas Armas · Escolha de nível 5 · `ecl_cmb_c080`

**Pré-requisitos.** Ambidestria · duas armas de grupos diferentes.

O ataque da segunda arma causa +1 dado de dano do mesmo tipo. Ao obter crítico, pode gastar 1 PE para aplicar os Efeitos Críticos de ambos os grupos de armas.

**Manual.** A mesa aplica o efeito descrito acima.

### Disparos Sincronizados

Duas Armas · Escolha de nível 5 · `ecl_cmb_c078`

**Pré-requisitos.** Ambidestria.

Com duas armas de disparo ou de fogo, realize os dois ataques correspondentes. Se ambos acertarem, combine seu dano em uma instância e aplique RD e fraquezas uma vez. A propriedade não concede ataques adicionais por si só.

**Manual.** A mesa aplica o efeito descrito acima.

### Lâminas Guardiãs

Duas Armas · Escolha de nível 5 · `ecl_cmb_c079`

**Pré-requisitos.** Ambidestria.

Empunhando duas armas corpo a corpo, recebe +2 em testes de resistência contra inimigos no alcance natural. A partir de N13, com três outros poderes de Duas Armas, recebe B de Defesa contra esses inimigos.

**Manual.** A mesa aplica o efeito descrito acima.

### Duelo Irrecusável

Duelista · Escolha de nível 5 · `ecl_cmb_c102`

**Pré-requisitos.** Duelo.

O alvo do seu Duelo sofre −6 de dano contra seus aliados, e a penalidade aumenta em −3 a cada quatro níveis após o 5º (−9 no 9º, −12 no 13º, −15 no 17º).

**Manual.** Duelo tem controle próprio, mas o dano causado pelo alvo aos aliados não recebe esta penalidade pela ficha. Aplique a penalidade escalonada na mesa.

### Veneno Potente

Envenenador · Escolha de nível 5 · `ecl_cmb_c076`

**Pré-requisitos.** Treinado em Ofício (alquimista).

Aumenta a CD dos venenos que utiliza em metade do modificador do atributo principal. O aumento cresce em +1 a cada cinco níveis após o 5º (no 10º, 15º, 20º e assim por diante).

**Manual.** A mesa aplica o efeito descrito acima.

### Ataque Acrobático

Esgrimista · Escolha de nível 5 · `ecl_cmb_c089`

**Pré-requisitos.** Um poder de Esgrima ou Bucaneiro.

Se aproximar-se de inimigo por salto ou pirueta usando Atletismo ou Acrobacia e atacá-lo no mesmo turno, recebe +2 de dano no ataque. No N9, com dois outros poderes de Esgrima/Bucaneiro, recebe T de Acerto.

**Manual.** A mesa aplica o efeito descrito acima.

### Corte Ágil

Esgrimista · Escolha de nível 5 · `ecl_cmb_c140`

**Pré-requisitos.** Destreza 12 · um poder de Esgrima ou Bucaneiro.

Uma vez por rodada, ao atacar com arma leve ou ágil, pode gastar 1 PE para se deslocar até metade do seu deslocamento antes ou depois do ataque, sem provocar ataques de oportunidade.

**Manual.** A mesa aplica o efeito descrito acima.

### En Garde

Esgrimista · Escolha de nível 5 · Entrada de 5 PP · `ecl_cmb_c115`

**Pré-requisitos.** Esgrimista · mais um poder de Esgrima.

Exige arma corpo a corpo leve ou ágil. Recebe +2 de Defesa, que aumenta em +1 a cada quatro níveis após o 5º, e +1 de margem de crítico com a arma, que passa a +2 no 13º nível.

**Manual.** A mesa aplica o efeito descrito acima.

### Presença Paralisante

Estrategista · Escolha de nível 5 · `ecl_cmb_c064`

**Pré-requisitos.** Presença 12 · um poder de Estrategista.

Soma o modificador de Presença à Iniciativa. Se for o primeiro na ordem, no início do seu primeiro turno recebe 3 PP temporários, que expiram no fim desse turno, e pode se deslocar até metade do seu deslocamento gratuitamente, sem provocar ataques de oportunidade. Em empate na Iniciativa, não conta como primeiro.

**Manual.** A mesa aplica o efeito descrito acima.

### Experiência de Campo

Explorador · Escolha de nível 5 · `ecl_cmb_c074`

**Pré-requisitos.** Explorador.

Escolha dois ambientes adicionais para Explorador. Pode adquirir novamente para outros ambientes, repetições não contam como antecedentes distintos.

**Manual.** A mesa aplica o efeito descrito acima.

### Explorador

Explorador · Escolha de nível 5 · `ecl_cmb_c073`

**Pré-requisitos.** Rastreador ou Escalada Tática.

Escolha ambiente aquático, costeiro, desértico, florestal, industrial, montanhoso, rural, subterrâneo ou urbano, a partir de N11 também pode escolher área de alta concentração de energia amaldiçoada. No ambiente, soma mod. de Sabedoria (mínimo +1) a Acrobacia, Atletismo, Furtividade, Percepção e Sobrevivência. A cada quatro níveis de Combatente após adquirir este poder, escolha outro ambiente ou aumente em +2 o bônus de perícia de um ambiente conhecido. No N9, com dois outros poderes de Exploração, recebe T de Defesa no ambiente. Aumentos ambientais de perícia não aumentam Defesa.

**Manual.** A mesa aplica o efeito descrito acima.

### Investigador de Áreas Amaldiçoadas

Explorador · Escolha de nível 5 · `ecl_cmb_c098`

**Pré-requisitos.** Um poder de Exploração ou Armadilhas.

Em áreas de manifestação amaldiçoada, soma metade do mod. do atributo principal a Investigação para encontrar armadilhas e a TR contra elas. Desabilita mecanismos com ação comum em vez de 1d4 rodadas.

**Manual.** A mesa aplica o efeito descrito acima.

### Ataque Concentrado

Gerais · Escolha de nível 5 · `ecl_cmb_c063`

**Pré-requisitos.** Ataque Extra.

Ao usar Atacar, pode substituir usos disponíveis de Ataque Extra ou Surto de Ação por dano concentrado. Para cada uso substituído, paga metade do custo em PE, arredondada para cima, e adiciona metade dos dados de dano de um ataque (arredondada para baixo, mínimo um dado) ao próximo ataque. Os usos são consumidos e não podem ser repetidos no turno.

**Manual.** O criador verifica o Talento Ataque Extra. No combate, a versão publicada não tem controle para converter usos, cobrar o custo e somar os dados deste poder. Resolva a conversão descrita na mesa.

### Equilíbrio Sob Pressão

Gerais · Escolha de nível 5 · `ecl_cmb_c091`

Recebe +2 em Acrobacia, que aumenta em +1 a cada quatro níveis após o 5º. Superfícies estreitas ou instáveis não reduzem seu deslocamento nem o deixam desprevenido. Recebe +2 nos testes para resistir às manobras que o deixariam agarrado, caído ou imóvel.

**Parcial.** O Motor soma o bônus escalonado de Acrobacia e +2 para resistir a Agarrar e Derrubar.

**Mesa.** Resolva os efeitos de superfícies estreitas ou instáveis e o benefício contra outras fontes que deixem Imóvel.

### Escapista

Gerais · Escolha de nível 5 · `ecl_cmb_c058`

Recebe metade do mod. do atributo principal em Acrobacia para escapar, passar por espaços apertados ou inimigos e em testes de resistência contra efeitos de movimento.

**Manual.** A mesa aplica o efeito descrito acima.

### Esquiva Sobrenatural

Gerais · Escolha de nível 5 · `ecl_cmb_c062`

Nunca fica surpreendido.

**Manual.** A mesa aplica o efeito descrito acima.

### Evasão

Gerais · Escolha de nível 5 · `ecl_cmb_c090`

Ao passar em Reflexos contra efeito que reduziria dano à metade, não sofre dano, em falha, sofre dano normal. Não funciona com armadura pesada ou condição imóvel.

**Manual.** A mesa aplica o efeito descrito acima.

### Golpe de Raspão

Gerais · Escolha de nível 5 · `ecl_cmb_c056`

Uma vez por rodada, ao errar um ataque, pode gastar 2 PE para causar metade do dano que causaria, sem aplicar efeitos que dependam de acerto.

**Manual.** A mesa aplica o efeito descrito acima.

### Manobra Dupla

Gerais · Escolha de nível 5 · `ecl_cmb_c093`

Uma vez por rodada, ao executar manobra de combate com arma versátil, pode pagar 1 PE para executar uma manobra diferente adicional.

**Manual.** A mesa aplica o efeito descrito acima.

### Último Sangue

Gerais · Escolha de nível 5 · `ecl_cmb_c097`

Ataques contra criaturas sangrando causam um dado extra de dano do mesmo tipo.

**Manual.** A mesa aplica o efeito descrito acima.

### Estilo de Combate Amaldiçoado

Guerreiro Amaldiçoado · Escolha de nível 5 · `ecl_cmb_c088`

**Pré-requisitos.** Arma Amaldiçoada · treinado em Feitiçaria.

Escolha definitivamente Reforço Amaldiçoado ou Dança Marcial. Reforço permite usar técnicas com equipamento de proteção sem teste de Feitiçaria e concede +1 em TR enquanto o veste. Dança concede +1 nas rolagens de dano com armas. Esses bônus aumentam em +1 por outro poder permanente da distinção conhecido. No N9, se possuir dois outros poderes da distinção, Dança concede T de Defesa, sem escalamento adicional por quantidade de poderes.

**Manual.** A mesa aplica o efeito descrito acima.

### Arremesso de Investida

Investidas · Escolha de nível 5 · `ecl_cmb_c081`

**Pré-requisitos.** Um poder de Investidas.

Ao investir, pode gastar 1 PE para atacar adicionalmente o alvo da investida com uma arma de arremesso, uma vez por rodada.

**Manual.** A mesa aplica o efeito descrito acima.

### Avanço Contínuo

Investidas · Escolha de nível 5 · `ecl_cmb_n201`

**Pré-requisitos.** Bater e Correr.

Durante uma investida, pode continuar o deslocamento depois de atacar, usando a distância que restar da mesma investida. Não concede outra investida nem um deslocamento novo.

**Manual.** A mesa aplica o efeito descrito acima.

### Investida Convicta

Investidas · Escolha de nível 5 · `ecl_cmb_c083`

**Pré-requisitos.** Um poder de Investidas.

Ao investir, pode gastar 1 PE para somar mod. de Presença ao dano. No N13, com três outros poderes de Investidas, recebe também B de Acerto naquele ataque.

**Manual.** A mesa aplica o efeito descrito acima.

### Investida Ricochete

Investidas · Escolha de nível 5 · `ecl_cmb_c082`

**Pré-requisitos.** Bater e Correr.

Uma vez por rodada, ao acertar uma investida, pode gastar 1 PE para atacar outra criatura que consiga alcançar como parte da mesma investida.

**Manual.** A mesa aplica o efeito descrito acima.

### Domínio de Armas Tradicionais

Mestre de Armas · Escolha de nível 5 · `ecl_cmb_c101`

**Pré-requisitos.** - · acesso geral.

Recebe +2 de dano com espadas longas e bastardas, escudos leves e pesados, lanças montadas e de justa, maças e alabardas. A partir de N13, recebe B de Acerto com essas armas. Não exige antecedentes de linhagem.

**Manual.** A mesa aplica o efeito descrito acima.

### Inércia do Aço

Mestre de Armas · Escolha de nível 5 · `ecl_cmb_c103`

**Pré-requisitos.** Um poder de Mestre de Armas.

Ao acertar criatura com arma de duas mãos, pode gastar 3 PE para causar metade do dano do ataque a cada inimigo adjacente a ela. O dano propagado não é um novo ataque.

**Manual.** A mesa aplica o efeito descrito acima.

### Técnica de Lança

Mestre de Armas · Escolha de nível 5 · `ecl_cmb_c100`

**Pré-requisitos.** Um poder de Mestre de Armas.

Recebe +2 de dano com lanças, exceto lanças montadas e de justa. Empunhando uma lança elegível com duas mãos, aumenta seu dano em um passo e ela conta como alongada. No N13, com três outros poderes de Mestre de Armas, recebe B de Acerto com as lanças elegíveis.

**Manual.** A mesa aplica o efeito descrito acima.

### Postura da Lua

Mestre de Posturas · Escolha de nível 5 · Entrada de 4 PP · `ecl_cmb_c130`

**Pré-requisitos.** Uma postura conhecida ou poder de Guardião ou Esgrima.

Recebe +2 de Defesa, que aumenta em +1 a cada quatro níveis após o 5º. Uma vez no seu turno pode se deslocar até metade do seu deslocamento ou Desengajar como ação livre. Como reação ao sofrer dano, reduz uma instância em N. Sofre −2 de Acerto, e a penalidade aumenta em 1 a cada quatro níveis após o 5º. Soma o atributo normalmente ao dano.

**Parcial.** O painel cobra a entrada. O Motor aplica o bônus de Defesa e a penalidade de Acerto com a escala por nível.

**Mesa.** Controle o Deslocamento ou Desengajar como Ação Livre e a redução de uma instância de dano usando a Reação.

### Postura de Combate: Alicerce Contra-Técnica

Mestre de Posturas · Escolha de nível 5 · Entrada de 5 PP · `ecl_cmb_n204`

**Pré-requisitos.** Uma postura conhecida ou poder de Guardião.

Enquanto mantiver a postura, recebe RD 10 contra o dano causado diretamente por Feitiços, que aumenta em +4 a cada quatro níveis após o 5º (14 no 9º, 18 no 13º, 22 no 17º). Não vale contra outras fontes de dano.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Identifique danos causados diretamente por Feitiços e aplique a RD específica com a escala por nível.

### Postura de Combate: Aríete Implacável

Mestre de Posturas · Escolha de nível 5 · Entrada de 5 PP · `ecl_cmb_c039`

Recebe +2 de Acerto nos ataques de investida e, ao acertar, causa +2d8 de dano, e mais 1d8 a cada quatro níveis após o 5º. Terminar o turno sem se deslocar encerra a postura.

**Parcial.** A ficha cobra a entrada e encerra a postura na passagem de turno se você não registrou Deslocamento.

**Mesa.** Registre o Deslocamento e aplique o Acerto e o dano adicionais da investida.

### Postura de Combate: Armamento Pesado

Mestre de Posturas · Escolha de nível 5 · Entrada de 5 PP · `ecl_cmb_c086`

**Pré-requisitos.** Uma postura conhecida ou poder de Mestre de Armas.

Exige arma corpo a corpo de duas mãos. Recebe +2 em Fortitude e +3 de dano com a arma, e o dano aumenta em +3 a cada quatro níveis após o 5º. Ao acertar, pode empurrar o alvo 1,5 m, respeitando as regras de movimentação forçada. Terminar o turno sem realizar um ataque encerra a postura.

**Parcial.** O painel cobra a entrada. O Motor soma Fortitude e o dano escalonado enquanto a postura está ativa. A ficha encerra a postura no fim do turno se não registrou ataque.

**Mesa.** Confira a arma de duas mãos e resolva o Empurrar ao acertar. O bônus de dano do Motor não é limitado à arma exigida no texto.

### Postura de Combate: Castigo de Ferro

Mestre de Posturas · Escolha de nível 5 · Entrada de 3 PP · `ecl_cmb_c040`

Quando um aliado adjacente for alvo de ataque corpo a corpo, pode usar sua reação para atacar o agressor, se estiver ao alcance, depois de resolvido o ataque dele, sem gastar PE. A postura se encerra depois da retaliação, acertando ou não, a menos que pague 1 PP na hora para mantê-la.

**Parcial.** O painel cobra a entrada e oferece Retaliar e Encerrar ou Retaliar e Manter. A segunda opção cobra 1 PP.

**Mesa.** Verifique o ataque ao aliado, a adjacência e o alcance. Gaste a Reação e role o contra-ataque. Os botões de retaliação controlam a postura.

### Postura de Combate: Foco de Batalha

Mestre de Posturas · Escolha de nível 5 · Entrada de 3 PP · `ecl_cmb_c041`

A primeira vez em cada rodada em que for alvo de ataque de uma criatura hostil, recebe 1 PP temporário, ou 2 PP a partir do 13º nível. Eles expiram no fim do seu próximo turno.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Identifique o primeiro ataque hostil da rodada contra você e controle o ganho e a expiração dos PP temporários.

### Postura de Combate: Muralha Intransponível

Mestre de Posturas · Escolha de nível 5 · Entrada de 5 PP · `ecl_cmb_c042`

Exige escudo empunhado. Enquanto mantiver a postura, seu deslocamento é reduzido a 3 m, recebe RD Geral 4 e +2 de Defesa, e os aliados adjacentes recebem +2 de Defesa.

**Parcial.** O painel cobra a entrada. O Motor soma +2 de Defesa e RD Geral 4 para o Combatente.

**Mesa.** Confira se ele empunha escudo. Aplique a redução do Deslocamento e a Defesa dos aliados adjacentes.

### Postura de Combate: Provocação Petulante

Mestre de Posturas · Escolha de nível 5 · Entrada de 5 PP · `ecl_cmb_c084`

**Pré-requisitos.** Uma postura conhecida ou poder de Guardião.

Criaturas hostis que iniciam o turno em alcance curto fazem Vontade contra sua CD de Técnica. Em falha, suas ações hostis direcionadas devem ter você como alvo, se for válido. Áreas podem atingir outros se também o incluírem. Efeito mental.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Identifique os alvos ao início do turno, role Vontade contra a CD de Técnica e imponha a restrição de alvo em caso de falha.

### Postura de Combate: Torre Inabalável

Mestre de Posturas · Escolha de nível 5 · Entrada de 4 PP · `ecl_cmb_c085`

**Pré-requisitos.** Uma postura conhecida ou poder de Guardião.

Fica imune à movimentação forçada e não pode se deslocar voluntariamente. Pode substituir Reflexos por Fortitude. A partir do 13º nível, se possuir três outros poderes de Guardião, recebe B de Defesa.

**Parcial.** A ficha cobra a entrada, zera o Deslocamento voluntário, sinaliza imunidade a movimento forçado e aplica B de Defesa a partir do nível 13 quando conta três outros poderes de Guardião.

**Mesa.** Escolha e resolva a substituição de Reflexos por Fortitude quando aplicável.

### Cobrir de Pólvora

Pistoleiro · Escolha de nível 5 · `ecl_cmb_c096`

**Pré-requisitos.** Pistoleiro.

Gaste ação de movimento, 1 PE e uma bala para cobrir criatura em alcance curto com pólvora. Fica cega por uma rodada (Reflexos contra CD de Especialização evita), até o fim da cena, o próximo ataque contra ela causa +1d6 de fogo e a deixa em chamas.

**Manual.** A mesa aplica o efeito descrito acima.

### Pistoleiro Iniciado

Pistoleiro · Escolha de nível 5 · `ecl_cmb_c071`

**Pré-requisitos.** Pistoleiro.

Antes do ataque com arma de fogo, pode aumentar Emperrar em 2 para causar um dado adicional de dano se acertar.

**Manual.** A mesa aplica o efeito descrito acima.

## Nível 9

### Armadilha com Preparado

Armadilheiro · Escolha de nível 9 · `ecl_cmb_c122`

**Pré-requisitos.** Armadilheiro · uma armadilha escolhida.

Ao preparar armadilha, pode consumir uma dose de preparado alquímico para aplicar seus efeitos às criaturas afetadas, respeitando as resistências previstas no próprio preparado.

**Manual.** A mesa aplica o efeito descrito acima.

### Ciclagem Absoluta

Arsenal Cíclico · Escolha de nível 9 · `ecl_cmb_c125`

**Pré-requisitos.** Arsenal Cíclico · mais um poder de Arsenal Cíclico.

Durante seu turno, pode trocar a arma empunhada a cada ataque. Ao trocar para uma arma de grupo diferente, recebe T de Acerto no próximo ataque daquele turno.

**Manual.** A mesa aplica o efeito descrito acima.

### Precisão Furtiva

Assassino · Escolha de nível 9 · `ecl_cmb_c112`

**Pré-requisitos.** Ataque Furtivo · treinado em Pontaria · mais um poder de Assassino.

O alcance de Ataque Furtivo aumenta em uma categoria, de curto para médio ou médio para longo. Contra criatura desprevenida ou que esteja flanqueando, amplia sua margem de ameaça em 2.

**Manual.** A mesa aplica o efeito descrito acima.

### Primeiro, Sangue!

Assassino · Escolha de nível 9 · `ecl_cmb_c113`

**Pré-requisitos.** Emboscar · Último Sangue.

Durante a primeira rodada de combate, recebe T de Acerto e aumenta todos os dados de dano de seus ataques em dois passos.

**Manual.** A mesa aplica o efeito descrito acima.

### Roubo de Energia Amaldiçoada

Assassino · Escolha de nível 9 · `ecl_cmb_c136`

**Pré-requisitos.** Truque de Feitiçaria · Ataque Furtivo.

Ao causar dano com Ataque Furtivo, recebe 1 PE temporário por dado-base de Ataque Furtivo e remove a mesma quantidade de PE do alvo, limitada ao PE que ele possui. A transferência é limitada também a N e ocorre uma vez por cena por criatura, dados dobrados ou explosivos não geram PE adicional. Expiram no fim da cena.

**Manual.** A mesa aplica o efeito descrito acima.

### Escaramuça

Bucaneiro · Escolha de nível 9 · `ecl_cmb_c137`

**Pré-requisitos.** Destreza 14 · dois poderes de Bucaneiro ou Esgrima.

Ao se deslocar 6 m ou mais, recebe T de Defesa e Reflexos e +1d8 de dano em ataques corpo a corpo ou à distância em alcance curto até o início do próximo turno. Não funciona com armadura pesada.

**Manual.** A mesa aplica o efeito descrito acima.

### Batedor Marcial

Caçador · Escolha de nível 9 · `ecl_cmb_c120`

**Pré-requisitos.** Marca da Presa · mais um poder de Caçador.

Pode usar Sobrevivência no lugar de Guerra. Ao passar em teste para analisar terreno, na próxima ativação de Marca da Presa na cena recupera 1 PE, no máximo uma vez por cena.

**Manual.** A mesa aplica o efeito descrito acima.

### Olho do Falcão

Caçador · Escolha de nível 9 · `ecl_cmb_c119`

**Pré-requisitos.** Marca da Presa · mais um poder de Caçador.

Pode usar Marca da Presa em criaturas em alcance longo.

**Manual.** A mesa aplica o efeito descrito acima.

### Sequência do Predador

Duas Armas · Escolha de nível 9 · `ecl_cmb_c124`

**Pré-requisitos.** Ambidestria · mais um poder de Duas Armas.

Ao usar Ambidestria com armas de tipos de dano diferentes, se acertar ambos os ataques, pode gastar 1 PE para tentar desarmar, derrubar ou quebrar contra o mesmo alvo.

**Manual.** A mesa aplica o efeito descrito acima.

### Veneno Persistente

Envenenador · Escolha de nível 9 · `ecl_cmb_c123`

**Pré-requisitos.** Veneno Potente.

Uma dose de veneno aplicada a uma arma dura três ataques, e mais um ataque a cada quatro níveis após o 9º (4 no 13º, 5 no 17º). Só os ataques que acertam consomem a dose.

**Manual.** A mesa aplica o efeito descrito acima.

### Dança de Evasão

Esgrimista · Escolha de nível 9 · `ecl_cmb_c142`

**Pré-requisitos.** Ataque Acrobático · mais um poder de Esgrima ou Bucaneiro.

Se usar Ataque Acrobático e vencer teste oposto para atravessar o espaço do inimigo, o bônus de dano de Ataque Acrobático passa a metade do mod. do atributo principal e tanto ele quanto T de Acerto aplicam-se a todos os ataques contra esse alvo na rodada. Substitui o bônus anterior, não o soma.

**Manual.** A mesa aplica o efeito descrito acima.

### Esgrima de Duas Lâminas

Esgrimista · Escolha de nível 9 · `ecl_cmb_c116`

**Pré-requisitos.** Ambidestria · mais um poder de Esgrima ou Duas Armas.

Ao usar Ambidestria com duas armas corpo a corpo leves ou ágeis, não sofre a penalidade de −2 no Acerto. Enquanto empunhar as duas, recebe +1 de Defesa, que aumenta em +1 a cada quatro níveis após o 9º. Se possuir Aparar, pode utilizá-lo pela segunda vez na rodada, se tiver reação disponível. Não concede reação nova.

**Manual.** A mesa aplica o efeito descrito acima.

### Passo Entre Ameaças

Esgrimista · Escolha de nível 9 · `ecl_cmb_c141`

**Pré-requisitos.** Treinado em Acrobacia · dois poderes de Esgrima ou Bucaneiro.

Ao usar Acrobacia para atravessar o espaço de inimigo, esse espaço não é terreno difícil e o alvo só pode usar Atletismo no teste oposto. Se vencer, recebe T de Defesa e Reflexos contra ele por uma rodada.

**Manual.** A mesa aplica o efeito descrito acima.

### Aventureiro Ávido

Estrategista · Escolha de nível 9 · `ecl_cmb_c176`

**Pré-requisitos.** Talento Surto de Ação.

Reduz o custo do Talento Surto de Ação em 2 PE, de 12 para 10 PE. Não concede ação nova nem muda a frequência do Talento.

**Manual.** O pré-requisito de Surto de Ação aparece como nota para conferência. A versão publicada não liga o desconto de 2 PE à execução do Talento.

### Caminho do Explorador

Explorador · Escolha de nível 9 · `ecl_cmb_c121`

**Pré-requisitos.** Explorador · mais um poder de Exploração.

Em ambiente escolhido com Explorador, ignora redução de deslocamento por terreno difícil e aumenta a CD para rastreá-lo em metade do mod. do atributo principal.

**Manual.** A mesa aplica o efeito descrito acima.

### Camuflagem

Explorador · Escolha de nível 9 · `ecl_cmb_c139`

**Pré-requisitos.** Dois poderes de Exploração ou Assassino.

Pode gastar 2 PE para se esconder mesmo sem cobertura ou camuflagem disponível.

**Manual.** A mesa aplica o efeito descrito acima.

### Fuga Formidável

Explorador · Escolha de nível 9 · `ecl_cmb_c108`

**Pré-requisitos.** Inteligência 12 · dois poderes de Exploração.

Gaste ação completa e 1 PE para analisar o ambiente. Até o fim da cena, recebe +3 m de deslocamento, metade do mod. do atributo principal em Acrobacia e Atletismo e ignora terreno difícil. Perde os benefícios ao fazer ação não relacionada à fuga, só pode atacar quem a impede e auxiliar aliados que também fogem.

**Manual.** A mesa aplica o efeito descrito acima.

### Aptidões de Combate

Gerais · Escolha de nível 9 · `ecl_cmb_c111`

Aumente em 1 sua aptidão em Aura ou Controle e Leitura. Pode adquirir duas vezes, uma para cada aptidão. Não acumula na mesma aptidão com o equivalente Aptidões de Luta.

**Automatizado.** Escolha Aura ou Controle e Leitura no criador. O Motor soma +1 à trilha escolhida e evita acúmulo com Aptidões de Luta na mesma trilha.

### Combate Improvisado

Gerais · Escolha de nível 9 · `ecl_cmb_c194`

Você pode utilizar objetos mundanos como armas improvisadas sem sofrer as penalidades normalmente associadas à sua utilização.

O objeto utilizado possui o dano-base de uma arma simples de tamanho, peso e formato semelhantes, determinado pelo Mestre, sem adquirir automaticamente suas propriedades especiais.

Enquanto utilizado dessa maneira, o objeto é considerado uma arma para os efeitos de seus poderes de combate, desde que satisfaça seus demais requisitos.

**Manual.** A mesa aplica o efeito descrito acima.

### Crítico Aperfeiçoado

Gerais · Escolha de nível 9 · `ecl_cmb_c114`

**Pré-requisitos.** Crítico Melhorado.

O aumento de margem de ameaça de Crítico Melhorado passa a 2, substituindo o bônus anterior.

**Automatizado.** A ficha aplica +2 à Margem de Crítico no lugar do +1 de Crítico Melhorado.

### Esquiva Sagaz

Gerais · Escolha de nível 9 · `ecl_cmb_c092`

Recebe T de Defesa e Reflexos enquanto tiver liberdade de movimento e não vestir armadura pesada. O bônus de Reflexos permanece T (sem escalar independentemente por nível).

**Automatizado.** A faixa T entra na Defesa e em Reflexos quando a ficha não detecta armadura pesada nem imobilidade.

### Olhos nas Costas

Gerais · Escolha de nível 9 · `ecl_cmb_c138`

Enquanto puder reagir normalmente, não pode ser flanqueado.

**Manual.** A mesa aplica o efeito descrito acima.

### Oportunismo

Gerais · Escolha de nível 9 · `ecl_cmb_c107`

Uma vez por rodada, quando um inimigo adjacente sofrer dano causado por aliado, pode gastar 2 PE e sua reação para atacá-lo corpo a corpo.

**Manual.** A mesa aplica o efeito descrito acima.

### Recuo Calculado

Gerais · Escolha de nível 9 · `ecl_cmb_c193`

Uma vez por rodada, quando uma criatura errar um ataque corpo a corpo contra você, pode gastar 1 PE e sua Reação para se deslocar até metade de seu deslocamento.

Esse movimento não provoca Reações da criatura que realizou o ataque, mas permanece sujeito às Reações de outras criaturas.

**Manual.** A mesa aplica o efeito descrito acima.

### Tornado de Dor

Gerais · Escolha de nível 9 · `ecl_cmb_c106`

Gaste ação comum e 2 PE para realizar um ataque corpo a corpo comparado à Defesa de cada inimigo no alcance natural. Role dano uma vez, acrescentando +2 por inimigo acertado, e aplique-o aos atingidos.

**Manual.** A mesa aplica o efeito descrito acima.

### Valentão

Gerais · Escolha de nível 9 · `ecl_cmb_c013`

Contra oponentes caídos, desprevenidos, flanqueados ou indefesos, recebe T de Acerto e +2 nas rolagens de dano.

**Manual.** A ficha tem metadados de faixa T para esse poder, sem aplicação ativa. Confira o estado do oponente e aplique T de Acerto e +2 de dano na mesa.

### Velocidade Ladina

Gerais · Escolha de nível 9 · `ecl_cmb_c109`

**Pré-requisitos.** Destreza 14 · treinado em Iniciativa.

Uma vez por rodada, pode gastar 2 PE para realizar ação de movimento adicional em seu turno.

**Manual.** A mesa aplica o efeito descrito acima.

### Bloqueio Brutal

Guardião · Escolha de nível 9 · `ecl_cmb_c110`

**Pré-requisitos.** Força 18 · dois poderes de Guardião ou Resiliência.

Uma vez por rodada, ao ser atingido por ataque, pode gastar 2 PE para rolar o dano de um ataque corpo a corpo e reduzir o dano recebido em valor igual ao resultado. A rolagem não é um ataque e não ativa efeitos de acerto ou crítico.

**Manual.** A mesa aplica o efeito descrito acima.

### Duelista Escudado

Guardião · Escolha de nível 9 · `ecl_cmb_c144`

**Pré-requisitos.** Dois poderes de Guardião ou Duelista · Duelo.

Enquanto Duelo estiver ativo e empunhar escudo, recebe RD Geral 8, que aumenta em +4 a cada quatro níveis após o 9º (12 no 13º, 16 no 17º, 20 no 21º).

**Manual.** A mesa aplica o efeito descrito acima.

### Fogo e Aço

Guerreiro Amaldiçoado · Escolha de nível 9 · `ecl_cmb_c135`

**Pré-requisitos.** Arma Amaldiçoada · Estilo de Combate Amaldiçoado.

Ao utilizar técnica amaldiçoada, recebe bônus de dano com armas igual ao nível da técnica, até o fim do próximo turno. No mesmo período, recebe bônus de Acerto igual ao nível da técnica limitado a T. Aplicações sucessivas substituem o efeito anterior, não o somam.

**Manual.** A mesa aplica o efeito descrito acima.

### Corrida em Zigue-Zague

Investidas · Escolha de nível 9 · `ecl_cmb_n202`

**Pré-requisitos.** Bater e Correr.

Durante uma investida, pode fazer curvas e mudar a direção do deslocamento, sem voltar por onde veio. A trajetória deixa de precisar ser reta. Não concede deslocamento nem ataque a mais.

**Manual.** A mesa aplica o efeito descrito acima.

### Investida Rasteira

Investidas · Escolha de nível 9 · `ecl_cmb_c127`

**Pré-requisitos.** Dois poderes de Investidas.

Ao acertar ataque corpo a corpo contra criatura que sofreu uma investida desde a última rodada, deixa-a desprevenida por uma rodada e caída se falhar em Reflexos. A fonte está truncada quanto à CD, provisoriamente, use CD de Especialização, sujeita à confirmação.

**Manual.** A mesa aplica o efeito descrito acima.

### Armas Escolhidas

Mestre de Armas · Escolha de nível 9 · `ecl_cmb_c126`

**Pré-requisitos.** Golpes Potentes · mais um poder de Mestre de Armas.

Escolha permanentemente um grupo de armas. Seu dano-base com esse grupo aumenta em três passos, substituindo o aumento de Golpes Potentes, o bônus fixo de dano de Golpes Potentes permanece.

**Manual.** A mesa aplica o efeito descrito acima.

### Estilo Único

Mestre de Posturas · Escolha de nível 9 · `ecl_cmb_n205`

**Pré-requisitos.** Uma postura conhecida.

Ao adquirir, escolha uma postura conhecida. A entrada dela custa 2 PP a menos, com mínimo de 0. Durante um interlúdio pode trocar a postura escolhida. Não reduz o PP de manutenção de Castigo de Ferro.

**Parcial.** O criador registra a postura escolhida. O painel desconta 2 PP de sua entrada, com mínimo zero, e mantém o custo de Castigo de Ferro após a retaliação.

**Mesa.** Confirme se a postura é conhecida. A lista exibe as posturas do catálogo e não há uma operação dedicada à troca por interlúdio.

### Preparação Rápida

Mestre de Posturas · Escolha de nível 9 · `ecl_cmb_c134`

**Pré-requisitos.** Duas posturas conhecidas.

Assumir postura passa a ser ação livre, pagando a entrada normalmente. A movimentação forçada não encerra a postura se as condições dela continuarem cumpridas. No máximo uma troca voluntária por turno.

**Parcial.** Com o poder ativo, o painel limita a ativação voluntária de uma postura a uma por turno.

**Mesa.** Controle o tipo de ação e as condições para manter a postura após movimentação forçada. O painel não debita ações de entrada de posturas.

### Grudar o Cano

Pistoleiro · Escolha de nível 9 · `ecl_cmb_c117`

**Pré-requisitos.** Pistoleiro · treinado em Luta · mais um poder de Pistoleiro.

Quando atacar com arma de fogo oponente adjacente, ignora a penalidade de −5 desse ataque e aumenta o dano em um passo.

**Manual.** A mesa aplica o efeito descrito acima.

### Pistoleiro Avançado

Pistoleiro · Escolha de nível 9 · `ecl_cmb_c118`

**Pré-requisitos.** Pistoleiro · Pistoleiro Iniciado.

Pode aumentar Emperrar em até 6, recebendo um dado adicional de dano a cada 2 pontos de aumento, substituindo o limite anterior. Quando criatura no primeiro alcance da arma de fogo tentar se mover, pode usar sua reação para atacá-la, se acertar, reduz em 4,5 m o deslocamento disponível dela até o fim do turno.

**Manual.** A mesa aplica o efeito descrito acima.

## Nível 13

### Tiro de Abate

Arqueiro · Escolha de nível 13 · `ecl_cmb_c159`

**Pré-requisitos.** Marca da Presa · Espreitar · Sabedoria 16 · mais um poder de Arqueiro ou Caçador.

Ao Mirar, recebe B de Acerto e amplia a margem de ameaça em 2 nos ataques à distância até o fim do turno. Nesse período, os dados adicionais de Marca da Presa também são multiplicados em caso de crítico.

**Manual.** A mesa aplica o efeito descrito acima.

### Sincronia Perfeita

Arsenal Cíclico · Escolha de nível 13 · `ecl_cmb_c104`

**Pré-requisitos.** Extensão do Corpo · acesso geral.

O alcance adicional de Extensão do Corpo passa de 1,5 m para 3 m. Recebe vantagem em testes para evitar desarme e B de Acerto com armas corpo a corpo.

**Parcial.** O Motor soma mais 1,5 metro ao alcance corpo a corpo e aplica a faixa B ao Acerto com essas armas.

**Mesa.** Aplique a vantagem para evitar Desarmar.

### Técnicas de Saque

Arsenal Cíclico · Escolha de nível 13 · `ecl_cmb_c168`

**Pré-requisitos.** Arsenal Cíclico ou Arremessos Potentes · mais dois poderes de Arsenal Cíclico ou Mestre de Armas.

Aprende duas Artes. Saque Devastador: ao fim do turno, gaste 2 PP para preparar o saque até o início do próximo turno. Quando for atacado, pode gastar 4 PP e reação para realizar teste de ataque contra o resultado do agressor. Se superar o resultado, anula o ataque adversário e acerta seu contra-ataque com +4d10 de dano da arma, ignorando RD. Se não superar, o ataque inimigo é resolvido normalmente e seu contra-ataque causa o dano comum da arma, sem dados extras, sem ignorar RD e sem ativar efeitos que dependam de um acerto confirmado. Esta interpretação conserva a cláusula original de dano em derrota, pendente de validação. Saque Trovão: gaste ação completa e 6 PP para mover-se até seu deslocamento sem ataques de oportunidade e atacar uma vez cada inimigo que passe a até 3 m durante o movimento.

**Manual.** A mesa aplica o efeito descrito acima.

### Assassinato Relâmpago

Assassino · Escolha de nível 13 · `ecl_cmb_c155`

**Pré-requisitos.** Ataque Furtivo · Assassinar · mais um poder de Assassino · Mestre em Furtividade.

Na primeira rodada, se atacar criatura desprevenida a partir da furtividade ou surpresa, o primeiro ataque contra ela é um crítico garantido se acertar. Não transforma uma falha em acerto. Uma vez por combate.

**Manual.** A mesa aplica o efeito descrito acima.

### Assassino em Série

Assassino · Escolha de nível 13 · `ecl_cmb_c153`

**Pré-requisitos.** Ataque Furtivo · mais dois poderes de Assassino.

Uma vez por rodada, pode gastar 2 PE para aplicar Ataque Furtivo uma segunda vez na rodada, observando suas condições habituais.

**Manual.** A mesa aplica o efeito descrito acima.

### Ladrão de Feitiços

Assassino · Escolha de nível 13 · `ecl_cmb_c175`

**Pré-requisitos.** Roubo de Energia Amaldiçoada · Truque de Feitiçaria · Ataque Furtivo.

Ao causar dano com Ataque Furtivo a criatura capaz de conjurar, pode gastar 1 PE por nível de um Feitiço que já a viu conjurar, até nível 4. Até o fim da cena, pode conjurar o Feitiço roubado, pagando seu custo normal e usando Inteligência como atributo principal.

**Manual.** A mesa aplica o efeito descrito acima.

### Mestre Assassino

Assassino · Escolha de nível 13 · `ecl_cmb_c154`

**Pré-requisitos.** Ataque Furtivo · Assassinar · Ataque Furtivo Letal · treinado em Medicina e Percepção.

Pode ativar Assassinar como ação livre sem custo adicional. Ao usá-lo, pode pagar +2 PE para obter vantagem no ataque contra a criatura analisada e +2 PE para ignorar a imunidade a críticos da criatura no Ataque Furtivo de Assassinar. Pode combinar as opções pagando o total.

**Manual.** A mesa aplica o efeito descrito acima.

### Escaramuça Superior

Bucaneiro · Escolha de nível 13 · `ecl_cmb_c179`

**Pré-requisitos.** Escaramuça · mais dois poderes de Bucaneiro ou Esgrima.

Ao ativar Escaramuça, adiciona B de Defesa e Reflexos ao T original, o dado adicional de dano passa de 1d8 para 1d12. Os bônus T e B competem separadamente com outras fontes.

**Manual.** A mesa aplica o efeito descrito acima.

### Avanço do Predador

Caçador · Escolha de nível 13 · `ecl_cmb_c164`

**Pré-requisitos.** Marca da Presa · Ímpeto · mais um poder de Caçador.

Uma vez por rodada, quando uma criatura marcada afastar-se voluntariamente, pode gastar 1 PE e sua reação para mover-se na direção dela até o limite de seu deslocamento.

**Manual.** A mesa aplica o efeito descrito acima.

### Inimigo de Maldições ou Feiticeiros

Caçador · Escolha de nível 13 · `ecl_cmb_c163`

**Pré-requisitos.** Marca da Presa · mais dois poderes de Caçador.

Escolha permanentemente Maldições ou Feiticeiros. Ao marcar uma criatura da categoria escolhida, dobre os dados de dano adicionais de Marca da Presa. Só pode adquirir este poder uma vez.

**Manual.** A mesa aplica o efeito descrito acima.

### Ponto Fraco

Caçador · Escolha de nível 13 · `ecl_cmb_c162`

**Pré-requisitos.** Marca da Presa · mais dois poderes de Caçador ou Arqueiro.

Contra criatura marcada, amplia a margem de ameaça em 2. O bônus dobra contra a categoria escolhida com Inimigo.

**Manual.** A mesa aplica o efeito descrito acima.

### Chuva de Lâminas

Duas Armas · Escolha de nível 13 · `ecl_cmb_c167`

**Pré-requisitos.** Ambidestria · Destreza 18 · mais dois poderes de Duas Armas.

Uma vez por rodada, ao usar Ambidestria, pode realizar um terceiro ataque com a arma primária, sem gastar PE.

**Manual.** A mesa aplica o efeito descrito acima.

### Sequência Dilaceradora

Duas Armas · Escolha de nível 13 · `ecl_cmb_c166`

**Pré-requisitos.** Ambidestria · Sequência do Predador · mais um poder de Duas Armas.

Ao usar Ambidestria e acertar os dois ataques, pode gastar 1 PE para causar +2d8 de dano no segundo, e mais 1d8 a cada quatro níveis após o 13º (3d8 no 17º, 4d8 no 21º). Em sequências com mais ataques, vale para o segundo acerto da Ambidestria.

**Manual.** A mesa aplica o efeito descrito acima.

### Mestre Envenenador

Envenenador · Escolha de nível 13 · `ecl_cmb_c165`

**Pré-requisitos.** Veneno Potente · Veneno Persistente · treinado em Medicina.

O veneno precisa ser preparado antes de ser utilizado, com o tempo normal de preparo da dose. Na preparação, escolha uma propriedade gratuita. Cada outra propriedade custa 2 PE, pagos na preparação. As propriedades ficam na dose e valem para todos os ataques que ela beneficiar. Concentrado: +1 dado do mesmo tipo em um componente do veneno expresso em dados, e mais um dado a cada quatro níveis após o 13º. Prolongado: +1 rodada na duração de um efeito temporário do veneno. Debilitante: escolha um TR na preparação, a criatura afetada sofre −2 nesse TR enquanto durar o veneno, sem alterar o teste inicial contra ele. Instâncias de Debilitante não acumulam no mesmo alvo.

**Manual.** A mesa aplica o efeito descrito acima.

### Estocada no Flanco

Esgrimista · Escolha de nível 13 · `ecl_cmb_c178`

**Pré-requisitos.** Passo Entre Ameaças · mais dois poderes de Esgrima ou Bucaneiro.

Uma vez por rodada, ao vencer o teste oposto de Passo Entre Ameaças para atravessar o espaço de um inimigo, pode atacá-lo sem gastar PE.

**Manual.** A mesa aplica o efeito descrito acima.

### Passo Fluido

Esgrimista · Escolha de nível 13 · `ecl_cmb_c143`

**Pré-requisitos.** Corte Ágil · Equilíbrio Sob Pressão · mais um poder de Esgrima ou Bucaneiro.

Corte Ágil passa a custar 0 PE, permite o deslocamento integral e ignora terreno difícil nesse movimento. A frequência de Corte Ágil continua a mesma, este poder não concede uma segunda ativação.

**Manual.** A mesa aplica o efeito descrito acima.

### Pirouette

Esgrimista · Escolha de nível 13 · `ecl_cmb_c157`

**Pré-requisitos.** En Garde · mais dois poderes de Esgrima.

Enquanto estiver em En Garde, gaste uma ação de movimento para receber B de Defesa por uma rodada. Pode acumular com T de En Garde.

**Manual.** A mesa aplica o efeito descrito acima.

### Remise

Esgrimista · Escolha de nível 13 · `ecl_cmb_c158`

**Pré-requisitos.** En Garde · mais dois poderes de Esgrima.

Enquanto estiver em En Garde, uma vez por rodada, quando usar Atacar, pode realizar um ataque adicional sem gastar PE.

**Manual.** A mesa aplica o efeito descrito acima.

### Touché

Esgrimista · Escolha de nível 13 · `ecl_cmb_c156`

**Pré-requisitos.** Esgrimista · mais dois poderes de Esgrima.

Ao se aproximar de inimigo e atacá-lo com arma corpo a corpo leve ou ágil no mesmo turno, pode gastar 2 PE para aumentar o dano em um passo e ampliar a margem de ameaça daquele ataque em metade do mod. do atributo principal.

**Manual.** A mesa aplica o efeito descrito acima.

### Planejamento Marcial

Estrategista · Escolha de nível 13 · `ecl_cmb_c152`

**Pré-requisitos.** Treinado em Guerra · três poderes de Estrategista.

Uma vez por dia, gaste uma hora e 3 PE para escolher poder de Combatente ou de combate cujos requisitos satisfaça permanentemente. Recebe os benefícios até o dia seguinte. Não concede acesso a outra distinção, não conta como antecedente e não pode escolher o próprio Planejamento Marcial. Bônus temporários respeitam as faixas.

**Manual.** A mesa aplica o efeito descrito acima.

### Arsenal do Improviso

Gerais · Escolha de nível 13 · `ecl_cmb_c195`

**Pré-requisitos.** Combate Improvisado.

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

**Manual.** A mesa aplica o efeito descrito acima.

### Ataque Redirecionado

Gerais · Escolha de nível 13 · `ecl_cmb_c197`

Uma vez por rodada, imediatamente após errar um ataque com uma arma corpo a corpo, pode gastar 2 PE para redirecioná-lo contra outra criatura dentro do alcance da mesma arma.

Utilize o resultado natural da rolagem original, recalculando os modificadores de ataque aplicáveis ao novo alvo, sem realizar uma nova rolagem.

O ataque redirecionado substitui o ataque original, sendo considerado uma única instância de ataque. Dessa maneira, não ativa efeitos decorrentes da falha contra o alvo original.

Uma falha automática na rolagem original permanece uma falha automática.

**Manual.** A mesa aplica o efeito descrito acima.

### Fluxo Perfeito

Gerais · Escolha de nível 13 · `ecl_cmb_fluxo_perfeito`

**Pré-requisitos.** Fluxo.

Se acertar todos os ataques realizados em seu turno, recebe 3 PP temporários no início do próximo turno, cumulativos com os PP de Fluxo. Expiram ao fim desse turno.

**Parcial.** A ficha acrescenta 3 PP temporários aos de Fluxo no próximo turno quando todos os ataques registrados foram confirmados como acertos.

**Mesa.** Confira os resultados e use o botão de confirmar todos os acertos quando couber.

### Golpe de Abertura

Gerais · Escolha de nível 13 · `ecl_cmb_c199`

Uma vez por rodada, ao acertar um ataque com uma arma, pode optar por reduzir à metade o dano total do ataque, antes da aplicação das reduções de dano do alvo, para expor a guarda da criatura atingida.

O próximo ataque realizado por um aliado contra essa criatura recebe vantagem, desde que seja realizado antes do início do próximo turno do usuário deste poder.

O próprio usuário não pode usufruir da abertura criada por este poder.

Múltiplas aplicações de Golpe de Abertura não se acumulam, e a abertura é encerrada após beneficiar um ataque.

**Manual.** A mesa aplica o efeito descrito acima.

### Retirada Coordenada

Gerais · Escolha de nível 13 · `ecl_cmb_c198`

Uma vez por rodada, ao utilizar a ação Desengajar, pode gastar 2 PE para orientar um aliado adjacente a realizar uma retirada coordenada.

O aliado escolhido pode utilizar sua própria Reação para se deslocar até metade de seu deslocamento, sem provocar ataques de oportunidade durante esse movimento.

O aliado deve possuir liberdade de movimentos e ser capaz de compreender suas instruções.

Esse deslocamento não é considerado uma ação Desengajar realizada pelo aliado.

**Manual.** A mesa aplica o efeito descrito acima.

### Ruptura de Ritmo

Gerais · Escolha de nível 13 · `ecl_cmb_c196`

Uma vez por rodada, ao acertar um ataque com uma arma, pode gastar 3 PE para interromper o ritmo de combate da criatura atingida.

A criatura deve realizar um teste de resistência de Fortitude contra sua CD de Especialização. Em falha, fica impossibilitada de utilizar Reações até o início de seu próximo turno.

Uma criatura submetida a este poder, independentemente do resultado do teste de resistência, não pode ser afetada novamente por Ruptura de Ritmo até o fim de seu próximo turno, inclusive por outros usuários do poder.

Este poder não remove ações comuns ou de movimento, nem interrompe efeitos que já estejam ativos.

**Manual.** A mesa aplica o efeito descrito acima.

### Defensor de Civis

Guardião · Escolha de nível 13 · `ecl_cmb_c180`

**Pré-requisitos.** Presença 16 · acesso geral.

Recebe B de Defesa e +2 em TR. Ao acertar inimigo que ameaça civis, recebe 2 PE temporários, até N por cena, que expiram no fim da cena. A geração exige ameaça real a civis, não alvos encenados.

**Parcial.** O Motor soma a faixa B à Defesa e +2 aos Testes de Resistência.

**Mesa.** Identifique a ameaça real a civis e registre o ganho, o limite e a expiração dos PE temporários.

### Especialização em Armadura

Guardião · Escolha de nível 13 · `ecl_cmb_c146`

**Pré-requisitos.** Três poderes de Guardião, Resiliência ou Posturas.

Somente enquanto vestir armadura pesada, recebe RD Geral 10, que aumenta em +5 a cada quatro níveis após o 13º (15 no 17º, 20 no 21º, 25 no 25º).

**Automatizado.** A ficha soma a RD Geral escalonada quando identifica a armadura pesada equipada.

### Solidez

Guardião · Escolha de nível 13 · `ecl_cmb_c147`

**Pré-requisitos.** Três poderes de Guardião ou Posturas · escudo.

Enquanto empunhar escudo, soma o bônus de Defesa proveniente do próprio escudo aos testes de resistência. Bônus de poderes marciais não são considerados bônus do escudo.

**Manual.** A mesa aplica o efeito descrito acima.

### Torre Armada

Guardião · Escolha de nível 13 · `ecl_cmb_c148`

**Pré-requisitos.** Três poderes de Guardião ou Posturas.

Quando inimigo errar ataque contra você, pode gastar 1 PE para receber metade do mod. do atributo principal nas rolagens de dano contra ele até o fim do próximo turno. Aplicações não se acumulam.

**Manual.** A mesa aplica o efeito descrito acima.

### Aparar Técnica

Guerreiro Amaldiçoado · Escolha de nível 13 · `ecl_cmb_c174`

**Pré-requisitos.** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Fogo e Aço.

Uma vez por rodada, ao falhar em TR contra técnica amaldiçoada, pode gastar 2 PE para fazer teste de ataque e usar o resultado no lugar do TR. Se superar a CD em 10 ou mais, evita completamente o efeito e o reflete contra a fonte, sem alterar outros alvos ou o restante da área. O teste de ataque respeita suas faixas de Acerto.

**Manual.** A mesa aplica o efeito descrito acima.

### Preparação Veloz

Guerreiro Amaldiçoado · Escolha de nível 13 · `ecl_cmb_c173`

**Pré-requisitos.** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Fogo e Aço.

Na primeira rodada do combate, pode usar uma técnica amaldiçoada de alcance pessoal como ação livre, uma vez por combate, pagando seu custo normal.

**Manual.** A mesa aplica o efeito descrito acima.

### Armas Perfeitas

Mestre de Armas · Escolha de nível 13 · `ecl_cmb_c169`

**Pré-requisitos.** Armas Escolhidas · mais dois poderes de Mestre de Armas.

Ataques com armas do grupo escolhido ignoram até 10 de RD do tipo de dano causado, e mais 5 a cada quatro níveis após o 13º (15 no 17º, 20 no 21º).

**Manual.** A mesa aplica o efeito descrito acima.

### Técnicas da Força

Mestre de Armas · Escolha de nível 13 · `ecl_cmb_c170`

**Pré-requisitos.** Golpes Potentes ou Investida Destruidora · mais dois poderes de Mestre de Armas ou Investidas.

Aprende duas Artes. Nuvens Espirais: com ação completa, faça até três ataques contra inimigo no alcance, pagando 2 PP por ataque. Cada acerto causa +2d6 energético e empurra o alvo 3 m, acompanhando o movimento. Onda do Dragão: ao usar Atacar, gaste 5 PP para obter vantagem no ataque, se acertar, empurra 6 m, causa +3d12 energético e ignora metade da RD do alvo.

**Manual.** A mesa aplica o efeito descrito acima.

### Postura da Devastação

Mestre de Posturas · Escolha de nível 13 · Entrada de 7 PP · `ecl_cmb_c133`

**Pré-requisitos.** Postura de Combate: Armamento Pesado ou En Garde.

Cada acerto contra a mesma criatura acrescenta +1 de Acerto e 2 de RD ignorada nos ataques seguintes contra ela. Cada bônus acumula até o seu BT. Errar não zera os bônus, trocar de alvo ou encerrar a postura zera os dois.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Controle a sequência de acertos por criatura, os dois bônus cumulativos, seus limites e a limpeza ao trocar de alvo ou encerrar a postura.

### Postura da Terra

Mestre de Posturas · Escolha de nível 13 · Entrada de 7 PP · `ecl_cmb_c131`

**Pré-requisitos.** Postura de Combate: Muralha Intransponível · Postura de Combate: Torre Inabalável.

Recebe RD Geral 6, que aumenta em +2 a cada quatro níveis após o 13º. No início de cada turno recebe PV temporários iguais ao seu nível, sem acumular entre turnos. Recebe resistência a dano cortante e +2 nos testes para resistir à movimentação forçada. Pode se deslocar normalmente.

**Parcial.** O painel cobra a entrada. O Motor aplica a RD Geral escalonada e +2 para resistir à Manobra Empurrar.

**Mesa.** Aplique os Pontos de Vida temporários de início de turno, a Resistência a dano cortante e o bônus contra outras fontes de movimento forçado.

### Postura de Combate: Aríete Sísmico

Mestre de Posturas · Escolha de nível 13 · Entrada de 8 PP · `ecl_cmb_c171`

**Pré-requisitos.** Postura de Combate: Aríete Implacável · Postura de Combate: Armamento Pesado.

Ao acertar um ataque corpo a corpo, o alvo faz TR de Fortitude contra sua CD de Técnica. Em falha, fica caído. Se já estava caído quando foi atingido, a falha o deixa imóvel até o fim do próximo turno dele. Vale a cada acerto.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Após cada acerto corpo a corpo, solicite Fortitude e aplique Caído ou Imóvel conforme o estado anterior do alvo.

### Postura de Combate: Quebra-Técnica

Mestre de Posturas · Escolha de nível 13 · Entrada de 6 PP · `ecl_cmb_c087`

**Pré-requisitos.** Postura de Combate: Alicerce Contra-Técnica.

Uma vez por rodada, quando uma criatura ao alcance do seu ataque corpo a corpo iniciar a conjuração de um Feitiço, pode usar sua reação para atacá-la antes do Feitiço ser resolvido, sem gastar PE. Se acertar, o conjurador faz o teste de Concentração do sistema. Em falha, perde a ação de conjuração e o custo do Feitiço. Em sucesso, resolve o Feitiço normalmente.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Controle frequência e Reação, faça o ataque de interrupção e o teste de Concentração. Aplique a perda de ação e de PE quando houver falha.

### Postura de Combate: Sequência Blindada

Mestre de Posturas · Escolha de nível 13 · Entrada de 8 PP · `ecl_cmb_c128`

**Pré-requisitos.** Postura de Combate: Muralha Intransponível ou Postura de Combate: Castigo de Ferro · Força 20.

Exige armadura pesada. Ao realizar a ação Atacar, pode realizar um ataque desarmado adicional como parte dela, sem gastar PE. Esse ataque não é uma nova ação Atacar. Seus ataques desarmados recebem +1 passo de dano, que aumenta em +2 passos a cada quatro níveis após o 13º.

**Parcial.** O painel ativa a postura e cobra a entrada.

**Mesa.** Confira a armadura pesada, resolva o ataque desarmado adicional e aplique os passos de dano.

### Postura do Céu

Mestre de Posturas · Escolha de nível 13 · Entrada de 9 PP · `ecl_cmb_c172`

**Pré-requisitos.** Postura de Combate: Foco de Batalha · Postura da Lua.

O alcance dos seus ataques dobra e recebe +2 em testes de perícia, exceto testes de ataque, que aumenta em +1 a cada quatro níveis após o 13º. No início de cada turno recebe 2 PP temporários, que expiram no fim do mesmo turno.

**Parcial.** A ficha cobra a entrada. O Motor dobra o alcance, aplica o bônus escalonado de perícias e fornece a reserva de 2 PP temporários que a sessão renova na passagem de rodada.

**Mesa.** Na mesa, acompanhe o início do turno quando ele não coincidir com a passagem registrada pela ficha.

### Postura do Sol

Mestre de Posturas · Escolha de nível 13 · Entrada de 6 PP · `ecl_cmb_c129`

**Pré-requisitos.** Postura de Combate: Armamento Pesado ou En Garde.

Recebe +3 de Acerto, que aumenta em +1 a cada quatro níveis após o 13º, e +1 dado de dano do mesmo tipo da arma nos seus ataques. Sofre −4 de Defesa enquanto mantiver a postura.

**Automatizado.** O painel cobra a entrada. O Motor aplica o Acerto escalonado, +1 dado de dano e −4 de Defesa enquanto a postura está ativa.

### Estampido Ensurdecedor

Pistoleiro · Escolha de nível 13 · `ecl_cmb_c160`

**Pré-requisitos.** Grudar o Cano · mais dois poderes de Pistoleiro.

Ao atacar à distância com arma de fogo, pode gastar 1 PE para deixar criaturas adjacentes abaladas e surdas. Fortitude (CD Presença) reduz a duração para uma rodada. A duração em falha não consta da fonte, provisoriamente dura até o fim da cena.

**Manual.** A mesa aplica o efeito descrito acima.

### Mestre Pistoleiro

Pistoleiro · Escolha de nível 13 · `ecl_cmb_c161`

**Pré-requisitos.** Pistoleiro Avançado · mais dois poderes de Pistoleiro.

Desemperrar arma de fogo exige ação de movimento. Amplia em 1 a margem de ameaça com armas de fogo.

**Manual.** A mesa aplica o efeito descrito acima.

### Bravura Final

Resiliência · Escolha de nível 13 · `ecl_cmb_c182`

**Pré-requisitos.** Durão · dois poderes de Resiliência ou Guardião.

Ao chegar a 0 PV ou menos sem atingir o limiar de morte, pode gastar 3 PE para permanecer consciente e agir até o fim do seu próximo turno. Ao terminar, aplicam-se as consequências dos PV atuais, se não tiver recuperado PV suficientes. Pode ser usado de novo em uma nova queda, pagando outra vez.

**Manual.** A mesa aplica o efeito descrito acima.

### Determinação Inabalável

Resiliência · Escolha de nível 13 · `ecl_cmb_c151`

**Pré-requisitos.** Durão · dois poderes de Resiliência ou Guardião.

Com metade dos PV máximos ou menos, recebe +2 em TR e o custo de Durão é reduzido em 2 PE (mínimo 1).

**Parcial.** O painel reduz Durão em 2 PE quando os Pontos de Vida estão em metade do máximo ou menos. O custo passa de 6 a 4 PE nessa versão.

**Mesa.** Aplique o +2 aos Testes de Resistência enquanto o gatilho estiver cumprido.

### Evasão Aprimorada

Resiliência · Escolha de nível 13 · `ecl_cmb_c177`

**Pré-requisitos.** Evasão · mais dois poderes de Resiliência, Guardião ou Esgrima.

Ao sofrer efeito cujo Reflexos reduziria dano à metade, não sofre dano em sucesso e sofre metade em falha. Substitui Evasão. Não funciona com armadura pesada ou condição imóvel.

**Manual.** A mesa aplica o efeito descrito acima.

### Resoluto

Resiliência · Escolha de nível 13 · `ecl_cmb_c150`

**Pré-requisitos.** Dois poderes de Resiliência ou Guardião.

Uma vez por efeito, pode gastar 1 PE para refazer TR contra condição que já o afeta, somando metade do mod. do atributo principal. Em sucesso, encerra o efeito sobre si. Exceção de antecedente pela linha curta.

**Manual.** A mesa aplica o efeito descrito acima.

## Nível 17

### Mestre do Disparo

Arqueiro · Escolha de nível 17 · `ecl_cmb_c186`

**Pré-requisitos.** Marca da Presa · Arqueiro · Tiro de Abate · mais um poder de Arqueiro ou Caçador.

Uma vez por rodada, ao atacar com arco ou besta uma criatura marcada, pode realizar um ataque adicional contra ela sem gastar PE. Se possuir Olhos de Águia, pode usá-lo gratuitamente para Mirar como ação livre.

**Manual.** A mesa aplica o efeito descrito acima.

### Mestre da Infiltração

Assassino · Escolha de nível 17 · `ecl_cmb_c185`

**Pré-requisitos.** Sombra · Ataque Furtivo · mais dois poderes de Assassino.

Elimina a penalidade restante de −5 por atacar ou realizar ações chamativas enquanto usa Furtividade. Ao errar um ataque contra uma criatura que ainda não o localizou, o erro não revela automaticamente sua posição, respeitando as demais regras de Furtividade. Não equivale a invisibilidade.

**Manual.** A mesa aplica o efeito descrito acima.

### Mestre Caçador

Caçador · Escolha de nível 17 · `ecl_cmb_c188`

**Pré-requisitos.** Marca da Presa · Ponto Fraco ou Inimigo de Maldições ou Feiticeiros · mais dois poderes de Caçador.

Pode ativar Marca da Presa como ação livre. Recebe +2 de margem de crítico contra a presa. Ao eliminar uma criatura marcada, recupera 5 PP, uma vez por rodada, e pode transferir a Marca para outra criatura válida em alcance curto como ação livre, preservando a intensidade sem pagar novamente a ativação.

**Manual.** A mesa aplica o efeito descrito acima.

### Sentinela

Caçador · Escolha de nível 17 · `ecl_cmb_c187`

**Pré-requisitos.** Marca da Presa · Avanço do Predador ou Batedor Marcial · mais dois poderes de Caçador.

Uma vez por rodada, quando a criatura marcada acertar um ataque contra um aliado, pode usar sua reação para se deslocar até metade do seu deslocamento na direção dela e atacá-la, se estiver ao alcance após o movimento, sem gastar PE. Esse deslocamento segue as regras normais de ataques de oportunidade. Se possuir Avanço do Predador, o custo dele é reduzido em 1 PE.

**Manual.** A mesa aplica o efeito descrito acima.

### Tempestade de Lâminas

Duas Armas · Escolha de nível 17 · `ecl_cmb_c189`

**Pré-requisitos.** Ambidestria · Chuva de Lâminas · Sequência do Predador ou Sequência Dilaceradora · mais um poder de Duas Armas.

Ao usar Chuva de Lâminas, pode fazer um quarto ataque com a arma secundária, sem criar uma nova ação Atacar. A sequência própria de Ambidestria totaliza quatro ataques, outros efeitos seguem seus gatilhos e limites.

**Manual.** A mesa aplica o efeito descrito acima.

### Entrada Triunfal

Estrategista · Escolha de nível 17 · `ecl_cmb_c184`

**Pré-requisitos.** Presença Paralisante · Análise Tática ou Planejamento Marcial · mais dois poderes de Estrategista.

Você conhece as palavras capazes de inspirar seus companheiros antes de um confronto. Fora de combate, pode dedicar 10 minutos a um discurso motivador. Você e as criaturas amigáveis em alcance curto que puderem ouvi-lo recebem PV temporários iguais ao seu nível de personagem mais o dobro do seu valor de Presença, que duram até o fim da próxima cena. Uma criatura não pode receber de novo o benefício de um discurso seu até realizar um descanso curto ou longo.

**Manual.** A mesa aplica o efeito descrito acima.

### Comando de Retirada

Gerais · Escolha de nível 17 · `ecl_cmb_c200`

**Pré-requisitos.** Retirada Coordenada.

Ao utilizar Retirada Coordenada, pode orientar até dois aliados dentro do seu alcance curto pagando 2 PE. Cada aliado escolhido usa sua própria reação para se deslocar até a totalidade do seu deslocamento, sem provocar ataques de oportunidade durante esse movimento. Os demais requisitos de Retirada Coordenada permanecem, exceto a adjacência, substituída pelo alcance curto.

**Manual.** A mesa aplica o efeito descrito acima.

### Desvio de Lâmina

Gerais · Escolha de nível 17 · `ecl_cmb_n207`

**Pré-requisitos.** Ataque Redirecionado.

Ataque Redirecionado passa a custar 1 PE. Ao redirecionar, pode rolar o ataque de novo contra o segundo alvo e usar o novo resultado. Não redireciona uma falha automática original, não cria ataque adicional e uma nova falha não permite outro redirecionamento.

**Manual.** A mesa aplica o efeito descrito acima.

### Recuo Impune

Gerais · Escolha de nível 17 · `ecl_cmb_n206`

**Pré-requisitos.** Recuo Calculado.

Recuo Calculado passa a custar 0 PE, permite deslocar até o seu deslocamento integral e esse movimento não provoca ataques de oportunidade de nenhuma criatura. Continua usando a reação e o mesmo gatilho.

**Manual.** A mesa aplica o efeito descrito acima.

### Ataque Amaldiçoado

Guerreiro Amaldiçoado · Escolha de nível 17 · `ecl_cmb_c192`

**Pré-requisitos.** Arma Amaldiçoada · Estilo de Combate Amaldiçoado · Fogo e Aço · Preparação Veloz ou Aparar Técnica.

Uma vez por rodada, ao realizar um ataque corpo a corpo, pode gastar 2 PE para infundi-lo com energia amaldiçoada. Se acertar, pode usar técnica amaldiçoada com execução de ação comum ou de movimento como ação livre, pagando o custo normal e tendo a criatura atingida como alvo ou centro da área. A técnica não reinicia o gatilho deste poder e o ataque infundido não pode usar também a propriedade Conjurador. Além disso, a propriedade Conjurador do Golpe Especial custa 4 PP em vez de 6.

**Manual.** A mesa aplica o efeito descrito acima.

### Investida em Cadeia

Investidas · Escolha de nível 17 · `ecl_cmb_n203`

**Pré-requisitos.** Corrida em Zigue-Zague.

Durante uma investida, depois de atacar o primeiro alvo, pode continuar a trajetória e atacar outras criaturas ao alcance no caminho, uma rolagem de ataque para cada uma, pagando 1 PE por criatura além da primeira. Cada criatura só pode ser atacada uma vez por investida. Errar não interrompe o deslocamento, que continua limitado à distância da investida. Os ataques fazem parte da mesma ação.

**Manual.** A mesa aplica o efeito descrito acima.

### Mestre da Postura

Mestre de Posturas · Escolha de nível 17 · `ecl_cmb_c191`

**Pré-requisitos.** Preparação Rápida · três posturas conhecidas.

Pode manter duas posturas simultâneas, pagando a entrada de cada uma. Os benefícios acumulam e todos os requisitos, penalidades e restrições permanecem. Posturas com condições que não possa cumprir ao mesmo tempo não podem ser mantidas juntas. Ao assumir uma terceira, escolha qual das anteriores encerrar.

**Parcial.** O painel permite duas posturas simultâneas, cobra cada entrada, combina os efeitos ligados ao Motor e bloqueia Torre Inabalável junto de Aríete Implacável.

**Mesa.** Para trocar uma postura quando já tem duas ativas, encerre uma primeiro. Confira as demais incompatibilidades e condições de uso das duas posturas.

### Potência Antes de Cair

Resiliência · Escolha de nível 17 · `ecl_cmb_c183`

**Pré-requisitos.** Bravura Final · Determinação Inabalável ou Resoluto · mais um poder de Resiliência ou Guardião.

Uma vez por descanso longo, ao ativar Bravura Final, pode realizar imediatamente um turno adicional, interrompendo o turno em andamento. Esse turno não consome a duração de Bravura Final e o limiar de morte continua valendo. Ao fim da cena, recebe um nível de exaustão.

**Manual.** A mesa aplica o efeito descrito acima.

## Propriedades do Golpe Pessoal

Estas opções fazem parte de Artes do Combate. O Golpe Pessoal tem custo nominal mínimo de 1 PP e fica vinculado à arma configurada. O jogador confirma se o ataque acertou, foi crítico ou errou antes da rolagem de dano.

| Propriedade | Custo | Ficha | Mesa |
| --- | --- | --- | --- |
| Amplo | 3 PP | A rolagem indica +1 alvo. | Escolha e resolva o ataque contra o alvo adicional. |
| Atroz | 5 PP | A rolagem de dano acrescenta 1d12 do tipo da arma. | Aplique a rolagem ao alvo. |
| Letal | 3 PP | A rolagem de Acerto aumenta a Margem de Crítico em 1. | Confirme o resultado para o painel. |
| Longo | 1 PP no corpo a corpo ou 3 PP à distância | A rolagem indica +1,5 metro no corpo a corpo ou +9 metros à distância, inclusive para arremesso. | Confira a distância até o alvo. |
| Preciso | 2 PP | A ficha rola o Acerto com vantagem. | Confirme o resultado para o painel. |
| Lento | Crédito de 2 PP | A ficha exige e gasta a Ação Completa. | Declare o uso da propriedade na mesa. |
| Desfocado | Crédito de 2 PP por aplicação | A ficha aplica −4 de Acerto por aplicação e limita a escolha a três. | Confirme o resultado para o painel. |
| Sacrifício | Crédito de 1 PP | A ficha desconta 10 Pontos de Vida ao desferir o golpe. | Declare o uso da propriedade na mesa. |
| Penetrante | 1 PP por aplicação | A rolagem leva 2 de RD ignorada por aplicação. | Ao aplicar o dano fora do fluxo vinculado, desconte a RD ignorada. |
| Conjurador | 6 PP, mais o PE do Feitiço | A ficha filtra os Feitiços comuns por pontos de ND até o Bônus de Treinamento, com ação comum, de movimento, bônus ou livre e entrega a alvo ou por área. Após o acerto, cobra o PE normal e libera a conjuração uma vez. | Escolha os alvos e resolva os efeitos do Feitiço conforme o fluxo usado. |
| Elemental | 2 PP por dado | Depois do dano principal, cada botão rola os d12 do elemento comprado uma vez. Há Ácido, Eletricidade, Fogo e Frio. | Aplique as parcelas ao alvo se estiver fora do fluxo vinculado. |

## Fontes do levantamento

- [Catálogo e regras de aquisição do Combatente](https://github.com/medicegabriel/grimorio-fm/tree/d7438c257fdea9149ec3bc87ba40fad10961b675/src/systems/eclesiastes/combatente)

- [Cálculo de dano recebido e Durão](https://github.com/medicegabriel/grimorio-fm/blob/d7438c257fdea9149ec3bc87ba40fad10961b675/src/systems/afty/ficha/ficha-dano-recebido.js)

- [Turnos, descansos e reserva de Preparo](https://github.com/medicegabriel/grimorio-fm/blob/d7438c257fdea9149ec3bc87ba40fad10961b675/src/systems/afty/ficha/ficha-sessao.js)

- [Aplicação das habilidades pelo Motor](https://github.com/medicegabriel/grimorio-fm/blob/d7438c257fdea9149ec3bc87ba40fad10961b675/src/systems/afty/afty-efeitos.js)

- [Ataques de Eclesiastes](https://github.com/medicegabriel/grimorio-fm/blob/d7438c257fdea9149ec3bc87ba40fad10961b675/src/systems/eclesiastes/ataques.js)

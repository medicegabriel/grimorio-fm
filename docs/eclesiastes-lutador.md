# Lutador em Eclesiastes

Fonte desta edição: `Lutador_Unificado_1-26_Publicacao.md`, recebido em 2026-11-28,
SHA-256 `f53a01204e52912715eedba4dbecf462416b1d2a9bb6cff8e954c47434d96abd`.
A transcrição usa o texto dos poderes do documento, com a pontuação e a
formatação adaptadas ao componente de fichas.

Revisão de progressão: `Lutador_Poderes_Completos_Eclesiastes_Revisado.md`,
recebido em 2026-11-28, SHA-256
`084529d700fde01fc28092b7cf2aac347ebb9579597e1b762035e07267275937`.

Revisão de regras: `Lutador_Eclesiastes_Atualizado.md`, recebido em
2026-11-28, SHA-256
`622053ffccca24d1fd14603110ff8cf3e6bcbda3404e248df00dcf9ccaa53d53`.

- O catálogo da edição contém 108 poderes escolhíveis e quatro bases
  automáticas. Briga no nível 1 inclui Golpe Relâmpago e as regras de
  Combinações. Reflexo Evasivo entra no 5, Gosto pela Luta no 13 e Lutador
  Superior no 20. Desenvolvimento Corporal e Golpe Cruel viraram escolhas
  nos níveis 2 e 5, respectivamente.
- Cada marco de habilidade-base concede uma vaga extra para um poder de
  Lutador. As vagas entram nos níveis 1, 5, 13 e 20, uma por marco.
  Uma vaga ainda livre pode
  ser usada ao alcançar os requisitos do poder.
- Um requisito numérico de BT indica o mínimo. Esplendor Vitorioso
  Inigualável aceita BT 4 ou superior e também exige Punho dos Feitiços.
- A distinção faz parte da história do personagem e é aberta pelo poder de
  entrada no nível 2.
  Golpe Concentrado abre Campeão do Dojo, Felicidade Engarrafada abre Mestre
  Bêbado e Palma Mística abre Mestre do Mahou Jutsu. Cada poder de entrada
  usa uma vaga. A ficha pode adquirir mais de uma distinção, inclusive de
  Combatente. A seleção antiga de distinção não concede poderes.
- O requisito de Luta de Lógica Alcoólica usa o treinamento corpo a corpo.
  A proficiência que todo jogador tem em Ataques Desarmados cumpre esse requisito.
- As sete Maestrias e os sete ápices exigem nível 17 de Lutador. Cada ápice
  exige a Maestria da mesma trilha. Nas três trilhas de distinção, os demais
  poderes exigem o respectivo poder de entrada. Uma ficha pode combinar trilhas.
- Em Eclesiastes, Alma Livre pode escolher Lutador mesmo quando a ficha
  tem níveis da classe. A escolha indica uma habilidade compatível e
  usa uma vaga. A ficha conserva uma única aquisição por poder e conta
  somente os níveis investidos na classe para suas bases e requisitos de
  nível das distinções.
- Poderes anteriores de Lutador são substituídos ao hidratar a ficha da edição.
  Equivalentes preservam a escolha. Bases antigas cedem lugar às concessões da
  edição. Poderes sem equivalente saem da seleção, liberando as vagas, e os
  nomes ficam disponíveis para revisão no criador. A migração é idempotente.

### Redistribuição dos poderes

| Novo nível | Poderes |
| --- | --- |
| 5 | Pressão Implacável, Foot First, Punhos de Demolição |
| 9 | Domínio do Clinche |
| 13 | Duro na Queda, Sentidos do Tigre, Domínio do Clinche: Controle Duplo |

Pressão Implacável usa o deslocamento restante, Foot First ajuda a evitar
a condição Caído e Punhos de Demolição só afeta estruturas e objetos
mundanos. A progressão de agarrões vai de Domínio do Clinche no 9 a Controle
Duplo no 13, que continua exigindo o primeiro. Duro na Queda ainda exige
Vontade e Sentidos do Tigre continua vinculado ao Campeão do Dojo.

A primeira revisão reduziu o grupo de nível 17 de 33 para 26 poderes.
Na segunda rodada, a realocação de 14 poderes reduziu o grupo para 18.
Na revisão final, O Corpo é a Arma voltou do grupo 9 para o 17, que passou
a reunir 19 poderes. O nível mínimo das Maestrias baixou para 17 e os
seus pré-requisitos foram simplificados. O único poder exigido por
Fúria Indomável passou a ser Fúria Implacável.

## Cálculo e combate

Briga usa o nível real de Lutador. A partir do 21, o dano sobe um degrau
da escada a cada quatro níveis. Para tamanho Médio, o dano com o d12 de
Lutador Superior fica em 3d12 no 20, 3d12 + 1d4 no 21 e 3d12 + 1d6 no 25.
Lutador Superior também antecipa o crítico desarmado em 1 no d20.
Desenvolvimento Corporal, Reflexo Evasivo e Gosto pela Luta usam os níveis
da progressão de classe até 26.
O Contador de Combinações vai de 1 a 5 nos níveis 1, 5, 9, 13 e 17. Uma
Combinação de Alma Livre dá limite 2. Se as duas fontes estiverem presentes,
vale o maior limite. O contador aparece em Ações, junto do alvo. A Defesa e
o Acerto somam as fontes ativas, inclusive em fichas multiclasse.

A aba Ações da ficha registra a ação Atacar. Depois de um ataque desarmado
nessa ação, Golpe Relâmpago custa 3 PE uma vez por ação. Ataque Extra
é um Talento da edição no nível 5, também custa 3 PE e tem um uso por
ação Atacar. Uma rolagem adicional mantém o identificador da ação atual.
A ficha também permite registrar as
Combinações por alvo. A contagem usa o valor anterior
ao ataque, incrementa com acerto confirmado e expira por inimigo ao fim de
uma rodada sem acerto, salvo ao registrar Ritmo Ininterrupto. Boca do
Estômago, Chute no Joelho e Sequência Perfeita mostram a contribuição do
contador anterior. Sequência Perfeita zera o contador do alvo.

A Fúria pode ser ativada pelo botão **Furia!!** em Efeitos na ficha final
ou por **Ativar** em **Efeitos → Adicionar**,
abrindo a primeira rodada se necessário. A estrela fixa no cabeçalho um
atalho com o custo configurado. Durante a Fúria, o atalho mostra o bônus
de dano e abre Efeitos. Na V2, parta de 2 PE, escolha a intensidade do
Acerto e marque os aprimoramentos que têm custo de ativação. A ficha
ativa automaticamente os aprimoramentos conhecidos de 0 PE e cobra os
acréscimos escolhidos. Custos próprios são pagos no gatilho do poder.
Arremesso Violento exige Savana ativa, Fúria Fria exige
Raivosa ativa e Implacável exige Alma de Bronze ativa. O dano fixo
começa em +6. A cada quatro níveis desde o nível 2, o dano sobe em 3
e a intensidade máxima sobe em 1. Titânica dobra o dano fixo da base.

A ficha mantém a Fúria ao registrar um ataque ou efeito hostil. O
registro manual cobre efeitos fora da ficha. Raivosa cobra 1 PE na
virada se a manutenção estiver marcada e fizer falta. Fria permite
Furtividade e Feitiços, dispensa essa manutenção e dá +1 na margem de
crítico dos ataques elegíveis. Rigidez Selvagem fornece a RD Geral
da Fúria, além de Defesa e Fortitude.

Alma de Bronze concede 10 PV temporários, mais o modificador de
Constituição e 5 a cada quatro níveis desde o 2. A reserva some com a
Fúria. Entre Aquecimento e Alma de Bronze, vale a maior fonte. Implacável
dobra a reserva e recupera metade do máximo ampliado, até o máximo,
quando a mesa registra o primeiro crítico ou abate hostil da rodada.
Indomável soma dano com metade dos PV ou menos e pode deixar o
personagem com 1 PV após um golpe fatal. Com a opção marcada, a ficha
cobra 3 PE ao resolver o dano hostil, uma vez por cena.

No catálogo de Efeitos, os poderes de Lutador com uma operação na ficha
oferecem **Ativar** ou **Usar**. A ação abre os controles do próprio
poder, com seus custos, escolhas e condições de uso. Poderes aplicados
automaticamente e regras resolvidas pela mesa ficam disponíveis para consulta.
Dança Marcial e Felicidade Engarrafada registram a ação de movimento.
Aquecimento registra a ação completa.

Na ficha G2 independente, **Mais opções da ficha → Usando em Mesa**
deixa ações e pagamentos de PE sob controle do jogador. Os bônus de
Fúria, Dança Marcial, Aquecimento e outros efeitos ligados continuam no
cálculo. A Guarda tem renovação separada. Use a aba de Efeitos para
adicionar uma condição por decisão da mesa.

Golpe Concentrado soma o dado ao dano do primeiro acerto elegível.
Em Usando em Mesa, **Preparar Próximo Acerto** libera o próximo dado
quando o jogador declarar. Boca do Estômago oferece **Rolar Dano da
Combinação** depois de confirmar o acerto. O Enjoado do alvo depende
de registro na mesa.

Em Ações, a seção **Rápido** reúne os favoritos escolhidos pelo jogador.
Use **Efeitos** para acessar os controles de cada poder de Lutador.
Efeitos também rola o benefício normal de Lógica Alcoólica e acompanha os
goles e PE temporários de Felicidade Engarrafada. Para Confiança dos
Ringues, o jogador registra o erro inimigo e a ficha limita o ganho a 8
PE por cena. Os controles de Superstição e Convencido mostram valores
situacionais. A RD psíquica de Convencido entra nas Defesas e o bônus de
Gingado Elusivo aparece no controle de Dança Marcial. O painel
calcula o teto de +5 de CD de Mahou Jutsu a partir das fontes marcadas
pelo jogador para a conjuração.

Dança Marcial dá o bônus ativo à jogada de Fintar, sem alterar o bônus
geral de Enganação. Fúria Fria melhora em 1 a margem de ameaça dos
ataques durante a Fúria. Potência Superior usa 4,5 m como base de
Empurrar. Na aba Ações, o botão de Potência Superior rola `2d6 + mod.
Força` de impacto após o jogador confirmar uma manobra Derrubar
bem-sucedida. O resultado vai para o registro de rolagens.

Em Ações, Efeitos situacionais aceita as declarações que dependem da mesa,
como a origem de um dano, o objeto atingido e o motivo de um teste. As
rerrolagens de Embriaguez Perfeita, Brinde ao Impossível e os efeitos de
investida continuam disponíveis para resolução pela mesa. Braços
Calejados, Corpo Calejado e Sentidos do Tigre podem coexistir quando seus
requisitos forem atendidos.
O limite geral de gasto de PE e as regras de alcance e manobras seguem o
sistema da mesa.

## Passivas no motor e na ficha

Revisão das 115 entradas do catálogo local em 2026-11-28.

| Poder | Efeito a aplicar | Quando vale |
| --- | --- | --- |
| Acrobata | Oferecer Destreza para a distância e Acrobacia para o teste de salto. | Em Pular, vale o melhor modificador para a distância e ficam disponíveis os dois testes. |
| Finta Melhorada | Oferecer Destreza em Fintar e somar `1d6` do tipo do ataque. | A troca de atributo é restrita ao teste de Fintar. O dado exige acertar o alvo que ficou Desprevenido pela própria finta. |
| Lutador de Chão | Somar +2 para executar Agarrar e Derrubar. | A partir do nível 6 de Lutador. Alma Livre não concede essa parcela. O Derrubar adicional continua custando 1 PE. |
| Braços Calejados e Sarado | Oferecer Força ao manter o equilíbrio ou impressionar com o físico, respectivamente. | Braços Calejados vale para Acrobacia de equilíbrio nos níveis 2 a 5, sem armadura. Sarado usa Persuasão, a perícia da ficha que cobre situações de Diplomacia, quando a mesa confirmar que o alvo se impressiona com o físico. As parcelas de Defesa, PV e Fortitude já entram na ficha. |
| Esquiva Sobrenatural | Impedir Surpreso. | Enquanto o poder estiver adquirido. A condição pode chegar por outra condição, como Cego. O filtro precisa preservar os demais efeitos de Cego. |
| Enigma do Aço | Somar +3 de Acerto e `2d8` do tipo da arma. | Na linha da arma mundana usada no ataque. |
| Caminho da Mão Armada | Aplicar o maior dano-base entre a arma e Briga e habilitar efeitos compatíveis com ataque desarmado. | Nas três armas corpo a corpo proficientes escolhidas. Caminho da Mão Vazia continua reservado a ataque realmente desarmado. |
| Quebrando Tudo | Tratar o objeto improvisado como arma marcial e somar `1d6` do mesmo tipo. | O objeto usado para atacar precisa estar identificado na rolagem. Apanhar o objeto depende de tamanho e adjacência. |
| Superstição e Convencido | Aplicar RD 5 contra Feitiços e +3 no TR contra medo, respectivamente. | Use Receber dano direto de Feitiço ou Resistir a medo. Superstição usa a maior RD específica aplicável e soma com Reflexo Evasivo. A RD psíquica de Convencido entra nas Defesas. |
| Palma Mística | Aplicar +2 à CD e, desde o nível 6, +2 ao Acerto do ataque do Feitiço. | Marque a fonte com uma mão livre e alvo em alcance corpo a corpo. A ficha calcula a CD e oferece a rolagem de Acerto do Feitiço escolhido. |
| Arremesso Violento | Subir o alcance em uma faixa e usar penalidade −2 ao arremessar uma arma sem alcance próprio. | O alcance é selecionado no controle do poder. O Motor soma 1d8 aos arremessos, mais 1d8 a cada oito níveis desde o 5. |
| Fúria Bestial e Fúria Elemental | Somar 2d8 às armas naturais, mais 1d8 a cada oito níveis desde o 9 e mais 1d8 no crítico, ou 1d12 do elemento escolhido. | Com o aprimoramento ativo. Fúria Elemental exige escolha permanente de elemento e afeta os ataques beneficiados pelo dano da Fúria. |
| Regeneração Sobrenatural | Aplicar e registrar a cura fixa de 5 PV, mais 5 a cada quatro níveis desde o 13. | No início do turno, com o aprimoramento ativo e abaixo de metade dos PV. |
| Espírito Inquebrável | Evitar ficar Inconsciente por queda a 0 PV. | Durante Fúria. O limiar de morte e outras causas de Inconsciente continuam valendo. |
| Sede Sanguinária | Recuperar 10 PV, mais 5 a cada quatro níveis desde o 9, e 2 PE. | A mesa confirma o primeiro crítico ou abate válido da rodada contra inimigo hostil. |
| Revide | Gastar 2 PE e uma Reação para rolar ataque corpo a corpo, uma vez por rodada. | A mesa confirma o dano corpo a corpo, o alcance até o agressor e que o gatilho veio de outro tipo de ataque. |
| Sequência Defensiva | Somar +2 de Defesa por acerto desarmado, até +4 por alvo. | A partir do nível 6, só contra o alvo atingido e até o início do próximo turno. Após dois acertos, o benefício de deslocamento exige registrar o alvo. |
| A Arte da Alavanca | Considerar uma categoria a mais para elegibilidade de manobra. | Ao Agarrar, Derrubar ou Empurrar um alvo. O tamanho real e os demais cálculos da ficha seguem próprios. |
| Domínio do Clinche e Controle Duplo | Acompanhar deslocamento com um alvo ou até metade do deslocamento com dois. | Informe a quantidade de alvos já agarrados e o tamanho do maior. A ficha calcula o deslocamento a partir do tamanho real do Lutador. |
| Punhos de Demolição e Punhos da Ruína | Dobrar dano desarmado em estruturas mundanas elegíveis ou somar o nível de Lutador em estruturas amaldiçoadas elegíveis. | Depende do tipo do alvo. Os efeitos só entram na rolagem contra o objeto, a estrutura ou a barreira pertinente. |
| Seja Água | Ignorar terreno difícil de origem física. | Durante movimento nesse terreno. Os +3 m já entram na ficha. Evitar agarrão usa Reação. |
| Determinação da Dor | Rolar Vontade +3 para manter Feitiços e acompanhar o aumento de limite de PE. | Fortitude continua como teste padrão de Concentração. Quando a mesa pedir Vontade, a ficha usa o +3 e resolve o teste pendente, se houver. Registre dano hostil para acompanhar o limite de +2 PE até o fim do próximo turno. |
| Harmonia do Dojo e O Último Ensinamento | Subir o dado adicional de Golpe Concentrado para `d10` ou `d12`. O ápice também soma 25 PV à recuperação de Controlar a Respiração uma vez por cena. | O dado depende de Golpe Concentrado ativo e se aplica ao primeiro acerto válido. Os PV adicionais exigem gastar pelo menos 1 PE em Controlar a Respiração. |
| Confluência Marcial | Reduzir em 1 PE o custo adicional do poder, com mínimo de 1. | Uma vez por rodada ao usar Mahou-jutsu ou Punho dos Feitiços. O custo do Feitiço segue normal. |

Golpe Imprudente, Corpo Fechado, Resistir, Gingado Elusivo e Fortaleza
Viva exigem decisão no gatilho. A mesa continua responsável por essas
ativações.

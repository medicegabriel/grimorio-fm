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

- O catálogo da edição contém 106 poderes escolhíveis e 9 características ou
  regras-base. As bases não gastam vagas.
- Cada marco de habilidade-base concede uma vaga extra para um poder de
  Lutador. As vagas entram nos níveis 1, 2, 5, 6 e 20, uma por marco,
  mesmo quando há várias bases no mesmo nível. Uma vaga ainda livre pode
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

O motor usa o nível real de Lutador até 26, incluindo os cálculos de Briga,
Desenvolvimento Corporal, Reflexo Evasivo e Gosto pela Luta.
O Contador de Combinações vai de 1 a 5 nos níveis 1, 5, 9, 13 e 17. Uma
Combinação de Alma Livre dá limite 2. Se as duas fontes estiverem presentes,
vale o maior limite. O contador aparece em Ações, junto do alvo. A Defesa e
o Acerto somam as fontes ativas, inclusive em fichas multiclasse.

A aba Ações da ficha permite usar ataques adicionais e registrar as
Combinações por alvo. A contagem usa o valor anterior
ao ataque, incrementa com acerto confirmado e expira por inimigo ao fim de
uma rodada sem acerto, salvo ao registrar Ritmo Ininterrupto. Boca do
Estômago, Chute no Joelho e Sequência Perfeita mostram a contribuição do
contador anterior. Sequência Perfeita zera o contador do alvo.

A Fúria pode ser ativada pelo botão **Furia!!** em Efeitos na ficha final
ou por **Ativar** em **Efeitos → Adicionar**,
abrindo a primeira rodada se necessário. A estrela fixa no cabeçalho um
atalho com o custo configurado. Durante a Fúria, o atalho mostra o bônus
de dano e abre Efeitos. O dano fixo é o dobro dos PE investidos. Fúria
Titânica dobra esse bônus novamente. A ficha mantém a Fúria ao registrar
um ataque ou dano hostil. O botão de registro manual cobre efeitos que
aconteceram fora da ficha. Fúria Raivosa cobra 1 PE na virada se estiver
selecionada e fizer falta. Sem Fúria Fria, a ficha bloqueia a rolagem de
Furtividade e as rolagens e ativações de Feitiço no catálogo. Alma de Bronze usa o
modificador de Constituição e o valor por faixa. Aquecimento concede 20
PV temporários e acerto +3. Essas duas
fontes de PV temporários são exclusivas entre si. Fúria Implacável pode
manter a fonte de Alma de Bronze após a Fúria, até o fim da cena. Ao
declarar Fúria Indomável após o dano hostil, a ficha cobra 3 PE, recupera
25 PV e aplica +10 de dano aos ataques beneficiados pela Fúria na cena.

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
investida continuam disponíveis para resolução pela mesa. A troca
entre Braços Calejados, Corpo Calejado e Sentidos do Tigre é registrada
na edição da ficha durante o descanso longo, com o mesmo orçamento de vagas.
Se uma ficha importar escolhas incompatíveis, a edição sinaliza o conflito
até que o jogador mantenha apenas uma delas.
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
| Arremesso Violento | Subir o alcance em uma faixa e usar penalidade −2 ao arremessar uma arma sem alcance próprio. | Durante Fúria. O `1d8` das armas de arremesso já entra pelo motor. |
| Fúria Bestial e Fúria Elemental | Somar `2d8` às armas naturais com `1d8` adicional no crítico, ou `1d12` do elemento escolhido. | Durante Fúria. Fúria Elemental exige escolha permanente de elemento e só afeta ataques beneficiados pelo dano da Fúria. |
| Regeneração Sobrenatural | Aplicar e registrar a cura fixa de 5, 6, 8 ou 10 PV pelas faixas do poder. | No início do turno, durante Fúria e abaixo de metade dos PV. |
| Espírito Inquebrável | Evitar ficar Inconsciente por queda a 0 PV. | Durante Fúria. O limiar de morte e outras causas de Inconsciente continuam valendo. |
| Sede Sanguinária | Recuperar 10 PV e 2 PE. | Durante Fúria, no primeiro crítico ou abate válido da rodada contra inimigo hostil. |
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

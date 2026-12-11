# Classes do Eclesiastes

Estado local em 04/12/2026. O guia cobre as regras compartilhadas, os principais recursos de Lutador, Combatente, Suporte e Conjurador e a validação da V6 em fichas de Personagem e Criatura.

## Como ler a coluna Motor

| Motor | Significado |
| --- | --- |
| **Sim** | O efeito declarado usa um canal, uma expressão ou uma condição do Motor de Automação. A ficha pode precisar de uma escolha ou de um estado para aplicar o efeito. |
| **Parcial** | O Motor calcula uma parte. Uma rotina da ficha ou do Encontro executa outra parte, ou a mesa resolve o restante. |
| **Não** | A coluna **Na prática** indica se a regra é executada pelo criador, pela ficha ou pelo Encontro, ou se depende da mesa. |

As marcações valem para o recurso descrito em cada linha. Um poder pode ter um bônus no Motor, um botão na ficha e um gatilho que a mesa precisa confirmar.

## Regras compartilhadas

| Regra | Motor | Na prática |
| --- | --- | --- |
| Edição, acesso e progressão | Não | A marca Eclesiastes na ficha determina os catálogos disponíveis. O criador confere nível, vagas, bases e pré-requisitos. A edição retirou as especializações Controlador e Restringido. A origem Restringido pode escolher entre as quatro classes deste guia, com as restrições de cada poder. |
| Bônus de classe e multiclasse | Parcial | O Motor aplica os efeitos declarados e a ficha reúne as parcelas dos cálculos específicos. Acerto, Defesa, Dano e perícias somam as fontes ativas, inclusive da mesma faixa e entre classes, sem teto acumulado geral. Penalidades e restrições específicas continuam valendo. |
| Usando em Mesa | Não | Na ficha G2 independente, o jogador pode administrar ações, PE, duração e recargas à mão. Os efeitos ativos seguem contribuindo para os cálculos. |
| Descanso Curto e Longo | Não | A ficha e o Encontro executam a recuperação. O Curto recupera metade do PV base e do PE máximo, devolve os usos de recarga curta e reduz a Fadiga em 1. O Longo recupera os valores inteiros, devolve todos os usos e reduz Fadiga e Exaustão em 1. A edição dispensa Dados de Vida. |

[Regras da edição](../src/systems/eclesiastes/regras.js) · [Histórico das decisões](afty-status.md) · [Fórmulas base](afty-formulas-base.md)

## Lutador

São **108 poderes escolhíveis e quatro bases automáticas**. Briga inclui Golpe Relâmpago e Combinações. As bases geram uma vaga exclusiva nos níveis **1, 5, 13 e 20**. O criador libera as distinções por poderes de entrada no nível 2 e permite combinar trilhas. Maestrias e ápices começam no nível 17 e têm requisitos próprios. Na leitura de fichas antigas, o criador mantém escolhas equivalentes e sinaliza as demais.

| Recurso | Motor | Na prática |
| --- | --- | --- |
| Desenvolvimento Corporal e Reflexo Evasivo | Sim | O nível real de Lutador alimenta os efeitos de PV e RD Geral. |
| Briga e Lutador Superior | Parcial | Briga sobe um degrau de dano a cada quatro níveis desde o 21. Lutador Superior acrescenta 1d12 e antecipa em 1 o crítico desarmado a partir do nível 20. A ficha cobra 2 PE pelo ataque adicional da base. |
| Gosto pela Luta | Sim | Dano e Acerto passam a escalar a partir do nível 13, com o requisito de modificador de Técnica para Acerto. |
| Ataque Extra e Golpe Relâmpago | Não | A ficha libera os ataques adicionais após a ação Atacar. Cada um custa 3 PE e é utilizável uma vez por ação. Ataque Extra é um Talento de nível 5. |
| Fúria V2 | Sim, com gatilhos manuais | Em **Efeitos**, a ficha cobra 2 PE, a intensidade e os aprimoramentos pagos selecionados. Os aprimoramentos conhecidos de 0 PE entram automaticamente. O Motor calcula Acerto, Dano Fixo e demais bônus. O gatilho de Revide, Sede Sanguinária e a recuperação de Implacável é informado pela mesa. |
| Dança Marcial, Fúria Fria e Lutador de Chão | Sim | O Motor aplica o bônus de Fintar, a margem de ameaça durante a Fúria e o bônus de Agarrar e Derrubar sob os requisitos de cada poder. |
| Aquecimento | Parcial | O Motor aplica o bônus de Acerto elegível. A rotina de uso registra a ação e concede os PV temporários. |
| Combinações e Sequência Perfeita | Não | A ficha registra o contador por alvo, incrementa com acerto confirmado e usa o valor anterior ao ataque no cálculo da Combinação. Sequência Perfeita zera o contador daquele alvo. |
| Boca do Estômago | Não | A ficha oferece a rolagem de dano da Combinação depois da confirmação do acerto. A mesa registra a condição Enjoado do alvo. |
| Brinde ao Impossível e Embriaguez Perfeita | Não | A mesa resolve as rerrolagens desses poderes. |

[Guia do Lutador](eclesiastes-lutador.md) · [Efeitos declarados](../src/systems/eclesiastes/lutador/catalogo.js) · [Estado de combate](../src/systems/eclesiastes/lutador/combate.js)

## Combatente

São **187 poderes escolhíveis** e quatro bases automáticas, **Artes do Combate com Golpe Pessoal (1)**, **Duelo (5)**, **Durão (13)** e **Autossuficiente (20)**. Armadilhas usa vaga a partir do nível 2. Arma Amaldiçoada abre Guerreiro Amaldiçoado. Os seis aprimoramentos usam vagas comuns, com exigências de nível real, poder-base e antecedentes. Alma Livre nesta edição segue em revisão.

| Recurso | Motor | Na prática |
| --- | --- | --- |
| Artes do Combate e Pontos de Preparo | Parcial | O Motor soma nível de Combatente e BT. A sessão entrega o Preparo temporário de Fluxo e Fluxo Perfeito e o consome antes da reserva. |
| Posturas | Parcial | A sessão registra as Posturas ativas. A partir desse estado, os efeitos declarados no Motor aplicam seus bônus, penalidades ou imunidades. |
| Faixas e aprimoramentos | Parcial | O Motor aplica as fontes declaradas. A ficha valida a fonte escolhida, aplica a parcela adicional e mostra seu nome no detalhamento. As faixas T e B usam metade do modificador da Técnica ou do BT, respectivamente, a partir dos marcos previstos. |
| Duelo | Não | O painel registra o alvo, cobra ação comum e PE, oferece a rolagem de dano com bônus e registra os ganhos e perdas de PP mediante confirmação. |
| Golpe Pessoal | Não | A ficha vincula arma, calcula propriedades em PP, limita a um uso por rodada e libera o Feitiço de Conjurador após o acerto. |
| Durão | Não | A rotina de dano usa o custo-base de 6 PE, divide o dano integral antes da RD e resolve Resistência depois. |
| Armadilhas | Não | O painel cobra 3 PE e registra o local. A mesa confirma o acionamento. |
| Gatilhos de posição e interações de postura | Não | A mesa confirma posição, manobras e outros gatilhos que a ficha ainda não acompanha. Alguns eventos têm botão de registro, como Golpe Descendente e deslocamento para Aríete. |

[Guia do Combatente](eclesiastes-combatente.md) · [Efeitos declarados](../src/systems/eclesiastes/combatente/catalogo.js) · [Painel de combate](../src/systems/eclesiastes/combatente/PainelCombatente.jsx)

## Suporte

São **60 poderes escolhíveis e quatro bases automáticas** nos níveis **1, 5, 13 e 20**. As 11 escolhas que começavam no nível 1 passaram para o 2. **Suporte em Combate** inclui cura de toque e concede Energia Reversa e Liberação a partir do nível 2 de Suporte para fichas elegíveis. A marca **✦** restringe a aquisição por fichas sem Energia Amaldiçoada.

| Recurso | Motor | Na prática |
| --- | --- | --- |
| Cura de toque de Suporte em Combate | Parcial | Os canais de cura determinam dados, faces, valor fixo e limite. A ficha controla usos, aplica a cura ao alvo e recarrega o contador no descanso aplicável. |
| Inspiração | Parcial | A rotina de uso calcula custo, degraus e alcance e registra o efeito nos alvos escolhidos. O estado `inspiracao_ativa` alimenta efeitos do Motor. Inspiração de Batalha permite aplicar o efeito no próprio Suporte. |
| Feiticeiro Branco e Inspiração Imponente | Sim | Os canais aplicam desconto e cura adicional aos Feitiços de Cura elegíveis, e o bônus de Imponente entra na CD geral durante a Inspiração em combate. |
| Mente Disciplinada | Sim | Os canais reforçam bônus positivos de perícia, dano e Defesa recebidos de aliados. |
| Inspiração Invencível | Sim, com acerto registrado | Cada destinatário tem uma proteção por cena. O primeiro acerto consome a marca mesmo com dano final zero. Tipos de dano do mesmo golpe compartilham a proteção. |
| Estrategista e Inspirar Glória | Parcial | Os efeitos concedem ações de movimento ou comuns. A sessão entrega a ação no próximo turno do destinatário. |
| Aliados no Encontro, pedidos na Sala e Pacotes | Não | O fluxo de uso seleciona destinatários e distribui os efeitos disponíveis. Pacotes podem registrar Vida e Energia temporárias. A marca desta linha descreve a entrega, e os efeitos entregues seguem sua própria regra. |
| Intervenção, Aura Anuladora e A Maré da Vida | Não | Aura Anuladora está no catálogo de Aptidões. Intervenção está fora do catálogo de Suporte e depende de texto aprovado. O destino de A Maré da Vida segue em aberto. |

[Histórico do Suporte](afty-status.md#sessão-de-2026-11-28--suporte-do-eclesiastes) · [Catálogo e efeitos](../src/systems/eclesiastes/suporte/catalogo.js) · [Rotinas de uso](../src/systems/afty/ficha/ficha-conteudo-suporte-ecl.js) · [Pendências](a-fazer.md#suporte-do-eclesiastes-o-que-o-catálogo-p1-deixou-na-fila-2026-11-28)

## Conjurador

São **109 poderes escolhíveis e quatro bases automáticas**, **Conjuração Aprimorada (1)**, **Manifestação Refinada (5)**, **Foco Amaldiçoado (13)** e **O Honrado (20)**. A partir do nível real 2 a ficha pode escolher **uma entre seis Afinidades**. Quando a natureza da Técnica é requisito, a escolha inclui a declaração **A Técnica Atende**. Alma Livre concede um poder compatível e dispensa a progressão de bases. Os poderes antigos de Conjurador seguem sem migração para o catálogo da edição.

| Recurso | Motor | Na prática |
| --- | --- | --- |
| Conjuração Aprimorada e Manifestação Refinada | Sim | Os canais acrescentam Dano Fixo e pontos de distribuição ao Feitiço. O cálculo distingue Feitiço convencional de Técnica Máxima. |
| Foco Amaldiçoado e O Honrado | Sim | Os efeitos declarados aplicam os bônus da escolha de Destruição, Economia ou Refino de Aptidões ou Feitiços. O Honrado substitui os valores da escolha. |
| Bônus por Feitiço e por Afinidade | Sim | O Motor avalia efeito por Feitiço conforme marcas, natureza, tipo de dano, Feitiço escolhido ou camada. Os canais cobrem pontos, custo em PE, Dano Fixo, dados, dano por dado, penetração, CD e explosões. |
| Explosão Encadeada e Explosão Máxima | Parcial | Os canais habilitam a explosão e definem a parcela fixa. A rolagem gera um dado extra por máximo elegível, sem cascata, e acrescenta +4 por dado gerado com Explosão Máxima. |
| Familiar | Parcial | O Motor calcula os bônus da forma quando o Familiar está presente. A ficha registra a presença e os usos que têm operação própria. |
| Economia de Energia e Inscrição | Não | A sessão controla a reserva e a transferência de PE. A Inscrição guarda o objeto, o designado e a versão congelada do Feitiço, que é consumida mesmo se a ativação falhar. |
| Fluxo Amaldiçoado | Não | A rotina de Concentração permite dois Feitiços concentrados. O mesmo teste resolve os dois e uma falha encerra ambos. |
| Fadiga da Liberação Máxima | Não | O cálculo próprio dos Feitiços por pontos exibe a Fadiga. O lançamento na sessão durante a conjuração segue na fila. |
| Ritual, bônus ativos de Atributo da Afinidade Corporal e Foco Vital | Não | O fluxo de Ritual e os bônus ativos de Atributo ainda têm implementação pendente. Foco Vital fica como texto do poder por decisão do autor. |

[Guia do Conjurador](eclesiastes-conjurador.md) · [Guia dos Feitiços por pontos](eclesiastes-feiticos.md) · [Canais e regras do Motor](automacao-dsl.md#conjurador-do-eclesiastes-a-camada-de-classe-nos-feitiços-por-pontos-p4-2026-11-29) · [Pendências](a-fazer.md#conjurador-do-eclesiastes-fase-2-e-pendências)

## Validação do planejamento V6

O planejamento consolidado de 04/12 foi conferido com as decisões posteriores do autor, incluindo a Fúria V2. A matriz de progressão executou 108 fichas. Para classe única, testou os níveis 1, 2, 5, 9, 13, 17, 20, 21 e 26. Para cada uma das seis duplas, testou divisões 5/21, 13/13 e 21/5. Os dois percursos foram executados em Personagem e Criatura. A matriz comprova a aquisição das bases e a reserva de PP em multiclasse. As interações de combate específicas usam os testes indicados em cada área.

A suíte pertinente passou 2.473 verificações em 17 arquivos. Na prévia local, um Lutador 21 / Combatente 5 exibiu o crítico desarmado em 19, o dado 3d12 + 1d4 antes dos bônus fixos e 13 PP máximos com BT 8. Longo mostrou 1 PP para a Lança e 3 PP para o Dardo no Golpe Pessoal. Na largura de celular, o uso com Dardo consumiu 3 PP.

| Classe | Bases automáticas | Faixa 2 | Faixa 5 | Faixa 9 | Faixa 13 | Faixa 17 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Lutador | Briga, Reflexo Evasivo, Gosto pela Luta, Lutador Superior | 32 | 17 | 25 | 15 | 19 |
| Combatente | Artes do Combate, Duelo, Durão, Autossuficiente | 45 | 47 | 43 | 41 | 17 |
| Suporte | Suporte em Combate, Inspiração, Inspiração de Batalha, Inspiração Poderosa | 11 | 14 | 14 | 13 | 8 |
| Conjurador | Conjuração Aprimorada, Manifestação Refinada, Foco Amaldiçoado, O Honrado | 23 | 20 | 23 | 18 | 25 |

As 193 escolhas de Combatente incluem os seis aprimoramentos de Acerto e Defesa. Quatro deles aparecem na faixa 17 com requisito real de 21 ou 26. No Conjurador, Ascensão da Liberação, Precisão Magistral, Apogeu Amaldiçoado e Precisão Absoluta também aparecem na faixa 17 com requisito real de 21 ou 26. A apresentação por faixa está conferida. A reclassificação desses oito requisitos aguarda a revisão dos poderes de nível 17.

| Parte da V6 | O que está conferido | O que falta para fechar |
| --- | --- | --- |
| 1 a 2 · Estrutura, métrica e faixas | As 16 bases entram em 1, 5, 13 e 20. As escolhas aparecem em 2, 5, 9, 13 e 17. T e B arredondam para baixo e aceitam valores acima dos tetos antigos. | Comparar o valor das 16 bases, critérios de contrapartida e requisitos mistos. Reavaliar os mínimos reais de 21 e 26 e revisar a função dos poderes de nível 17 nas builds. |
| 3 · Regras compartilhadas | Ataque Extra usa 3 PE uma vez por ação Atacar. Descanso e acesso da origem Restringido às quatro classes têm testes em ambas as fichas. | Alma Livre ainda precisa distinguir o nível de aquisição do Talento, habilitar o Combatente e tratar dependências de classe pela escala reduzida. A elegibilidade de cada poder para Restringidos continua em revisão. |
| 4 · Lutador | Briga cresce a cada quatro níveis desde o 21. Lutador Superior antecipa o crítico desarmado. Os caminhos defensivos são cumuláveis quando cumprem os requisitos. Fúria V2 está na ficha, com gatilhos de mesa para Revide, Sede e Implacável. | Conferir Fortitude de Gosto pela Luta, reservas temporárias concorrentes, regras de Mahou Jutsu, efeitos situacionais e valor dos poderes de nível 17. |
| 5.1 a 5.4 · Combatente | Testados PP por nível real + BT, Fluxo, Fluxo Perfeito, créditos de Golpe Pessoal, Conjurador em duas cobranças, Duelo de alvo único, Durão e Autossuficiente. Longo usa custo e bônus de alcance do tipo de ataque. | Amplo e alcance dependem da resolução do alvo pela mesa. Elemental tem rolagens pós-ataque separadas, com resolução por alvo ainda em revisão. Fechar Artes, Impactante, Sanguinário, reconstrução por interlúdio e dependências de Duelo. |
| 5.5 a 5.7 · Posturas e distinções | As Posturas disponíveis aplicam efeitos ao estado ativo. O catálogo de Guerreiro Amaldiçoado verifica os antecedentes, inclusive o treino de Feitiçaria. | O painel de Posturas ainda cobra o custo antigo de 1 PP e não registra a Ação Bônus. A revisão depende da classificação, custos e efeitos finais das 16 Posturas. Guerreiro Amaldiçoado depende da validação de custos e dos fluxos de conjuração e reação. |
| 6 · Suporte | Conferidos os nomes das quatro bases, cura de toque, 11 escolhas do nível 2, Inspiração, proteção individual por primeiro acerto e distribuição de efeitos. | Definir os verbetes de Amparo e Ruptura, conciliar Estrategista e Inspirar Glória com a regra de Ação Comum adicional, recuperar Intervenção e decidir A Maré da Vida. |
| 7 · Conjurador | As quatro bases, a escolha única de Afinidade, os bônus de Foco e O Honrado, a Inscrição e a concentração dupla têm cobertura do catálogo e das rotinas. | Falta ligar a Fadiga da Liberação à sessão, completar Ritual, bônus ativos de Afinidade Corporal e migração dos poderes antigos. Foco Vital permanece como texto por decisão do autor. |
| 8 · Feitiços e integração | O rework por pontos tem testes de cálculo, fichas e uso de poderes. A matriz multiclasse confirma a progressão e PP em seis combinações de classe. | Rodar cenários específicos de uso entre classes, incluindo múltiplos Suportes, efeitos no Encontro e interação de alvos e ações entre técnicas. A lista de Condições continua no rework próprio. |
| 9 a 12 · Aceite e decisões | Catálogo, criador, Motor, ficha e Encontro têm evidências de testes por área. A fila registra divergências e decisões restantes. | Validar balanceamento em mesa, duração e alcance nos cenários de combate aprovados e a aceitação das revisões pendentes. |

[Fila de decisões e implementação](a-fazer.md#eclesiastes-v6-decisões-restantes)

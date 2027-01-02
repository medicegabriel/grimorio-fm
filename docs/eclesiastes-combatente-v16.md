# Reconciliação do Combatente com a V16

Trabalho local na branch `codex/combatente-v16`, com base em `d7438c2`. O GitHub apontava o mesmo commit na `main` no início da tarefa. O trabalho local de ataques, Duelo, Golpe Pessoal e Ciel já presente no checkout foi preservado como base.

A reconciliação usa `Eclesiastes_Combatente_Unificado_V16.md`, `Prompt_Implementacao_Grimorio_Afty_Reconciliacao_V16.md`, o levantamento do commit `d7438c2` e `Prompt_Continuidade_Investidas_V16.md`. O autor confirmou conservar as decisões de 01/01 para Recuo Impune, Desvio de Lâmina, Bater e Correr, Investigador de Áreas Amaldiçoadas e Mira Destrutiva.

## Preservação de fichas

Os renomes mantêm os IDs e aceitam os nomes históricos na migração e na leitura de antecedentes. A ficha mantém o ID gravado quando a alteração de nível ou pré-requisito torna o poder inacessível. O criador sinaliza a alteração pela verificação existente, sem conceder antecedentes ou substituir a escolha.

O primeiro modelo de armadilha concede o fundamento pelo mesmo ID `ecl_cmb_c006`, sem consumir vaga. Registros legados desse ID são preservados. Mecanismos de sessão instalados permanecem disponíveis nos descansos. Novas instalações exigem um modelo conhecido.

## Automação e decisões pendentes

- **Escolhas pendentes.** Escaramuça Perfeita (nível e requisito), Fluxo de Armamentos (origem e frequência dos PP), Ocultação Avançada (TRAB), Campo Preparado (cadeia de eventos), Armadilha Amaldiçoada, Engenharia Amaldiçoada e Matriz Amaldiçoada (adicionais por ND, inscrição e composição). Acionamento Combinado continua fora da contagem.
- **Estrategista.** Planejamento empresta um ou dois poderes gerais elegíveis, exige a confirmação de uma hora e encerra ao registrar o dia seguinte. O empréstimo nunca satisfaz antecedentes. No Encontro, Discurso aplica PV temporários aos aliados selecionados após confirmação de alcance e audição. Retirada e Comando cobram 2 PE uma vez, consomem a reação de cada aliado elegível e registram a distância permitida. Os deslocamentos são feitos pela mesa. O painel calcula a penalidade de Flanco e registra os custos próprios dos demais poderes. Vantagens e ataques dos aliados, Guerra, janelas, quebra de guarda, duração de efeitos criados por empréstimo e proteção de Ruptura contra reaplicação ainda exigem resolução assistida ou regra externa.
- **Pistoleiro e Concentração.** Proficiência, +6 e Carga estão ligados às armas do grupo Tiro. A ficha registra Mirar por arma após confirmação, resolve a margem de Emperrar, Desemperrar, Carga, Disparos, Impacto e Apoteose na rolagem. Grudar o Cano pede confirmação de adjacência. Mira Destrutiva aplica −5 e registra a localização escolhida. Ferimentos Complexos continuam pela mesa. Concentração Absoluta reconhece Golpe Relâmpago na linha desarmada. Outras fontes precisam fornecer sua ação, arma, custo e elegibilidade ao Motor.
- **Explorador, Bucaneiro e Arsenal.** Experiência de Campo aplica B às cinco perícias fora de combate no ambiente selecionado. A ficha registra pistas por exploração, calcula Correr e Bater e Correr e faz os testes de Camuflagem e Investigador. A mesa confirma interlúdio, terreno, pistas e testes não combativos durante a luta. O jogador confirma o percurso de Escaramuça. A ficha aplica os bônus elegíveis, registra a nova rolagem de Desafiar e ativa Sucesso Atrai Sucesso após crítico confirmado. Improviso vale só no teste. Arsenal registra a troca real, as parcelas de dano e Acerto e a penetração das armas escolhidas. A mesa confirma trajetórias e troca. Furioso e Crescendo ainda aguardam os detalhes operacionais já registrados.
- **Armadilhas.** A ficha calcula PE, compras, CDs, referências de dano, PV, RD e cargas. Cada mecanismo registra instalação, ativações, dano estrutural e progresso de fuga. Acionamento Remoto exige confirmação de alvo, alcance e gatilho. Redundância recupera PV quando o teto pendente não muda o resultado. A mesa confirma inventário, grau, instalação e alvos. Retenção de PE em falha, desarme, fixo de dados comprados, inscrições e rolagens contra as vítimas continuam em aberto ou assistidos.
- **Investidas, Posturas e crítico.** n201–n203 e Ricochete preservam os verbetes do checkout enquanto custo, trajetória e unidade de ataque estão em revisão. Uma terceira postura exige escolher qual das duas anteriores substituir. O jogador registra a retaliação de Castigo de Ferro, que consome reação e encerra a postura ou cobra 1 PP para mantê-la. Lua, janela de Concentração, troca de Estilo Único e outros gatilhos de postura conservam os pontos em aberto. As linhas da ficha e o ataque de arma no VTT conferem crítico pela Defesa quando ela é conhecida. Os fluxos próprios de ataque da ficha ainda não estão todos ligados ao ataque direto no mapa.

São **248 escolhas** (39/71/49/56/33 por N2/N5/N9/N13/N17), **4 bases e 1 fundamento**, uma soma de 253 entradas ativas. A projeção reconciliada do prompt tinha 253 escolhas. Com os dois poderes N17 mantidos por confirmação do autor, a projeção passa a 255 escolhas. Sete escolhas projetadas continuam fora do catálogo até decisão. Os IDs n201–n203 e Ricochete seguem disponíveis com o comportamento anterior, em revisão para a V17.

## Matriz por ID

Os verbetes abaixo são os que mudaram em relação à base publicada usada na auditoria. A classificação de aprovação refere-se à decisão de design. A coluna Ficha descreve o que está ligado ao código para essa decisão.

| ID | Poder | Estado anterior | Estado local | Pré-requisitos locais | Fonte | Aprovação | Ficha |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ecl_cmb_c006 | Armadilhas | Existente · N2 | Fundamento | Só nível | A15.1/A18/A19 | CONF | Fundamento pelo primeiro modelo, com instalação e registro de cargas. |
| ecl_cmb_c007 | Artes do Combate | Existente · N2 | N2 | Só nível | A1/A13.8 | CONF | Retirada das Artes independentes. Golpe Pessoal mantém arma e configurações. |
| ecl_cmb_c015 | Escalada Tática | Existente · N2 | N5 | Só nível | A18/A19 | CONF | B no teste. Movimento em escalada pela mesa. |
| ecl_cmb_c063 | Ataque Concentrado | Existente · N5 | N5 | Ataque Extra. | A22 | CONF | Custo integral. Composição do dano em um ataque. |
| ecl_cmb_c091 | Equilíbrio Sob Pressão | Existente · N5 | N5 | Só nível | A18/A19 | CONF | B em Acrobacia. Bônus fixo nas manobras mapeadas. |
| ecl_cmb_c196 | Ruptura de Ritmo | Existente · N13 | N13 | Acesso geral. | A23 | CONF | Custo e frequência na ficha. TR, reação e imunidade pela mesa. |
| ecl_cmb_c198 | Retirada Coordenada | Existente · N13 | N13 | Acesso geral. | A23 | CONF | 2 PE e Ação Bônus. O Encontro gasta a reação do aliado e registra até metade do deslocamento confirmado. |
| ecl_cmb_c199 | Golpe de Abertura | Existente · N13 | N13 | Acesso geral. | A23 | CONF com ponto TRAB/PEND | Custo e frequência na ficha. Vantagens pela mesa. Quebra de guarda TRAB. |
| ecl_cmb_c200 | Comando de Retirada | Existente · N17 | N17 | Retirada Coordenada. | A23 | CONF | Uma ativação de 2 PE. O Encontro gasta as reações dos aliados elegíveis e registra o deslocamento integral de cada um. |
| ecl_cmb_c045 | Desafiar a Sorte | Audácia · N2 | N2 | Só nível | A16/A18 | CONF | Após falha confirmada, 2 PE descartam o resultado e o Motor usa a nova rolagem. |
| ecl_cmb_c095 | Sucesso Atrai Sucesso | Existente · N5 | N9 | Desafiar a Sorte ou Insolência. | A16/A18 | CONF | 6 PE preparam a ativação. O primeiro crítico contra hostil confirmado ativa os passos nos danos seguintes. |
| ecl_cmb_c137 | Escaramuçador | Escaramuça · N9 | N9 | Destreza 14; dois poderes de Bucaneiro ou Esgrima. | A16/A18 | CONF | Acrescenta d8 ou d12 conforme o nível após percurso registrado e alcance confirmado, sem armadura pesada. |
| ecl_cmb_c179 | Mobilidade Incessante | Escaramuça Superior · N13 | N17 | Escaramuçador. | A16/A18 | CONF | O deslocamento por crítico e sua janela são registrados pela mesa. |
| ecl_cmb_c115 | En Garde | Existente · N5 | N5 | Esgrimista; mais um poder de Esgrima. | A18/A19 | CONF | B em Defesa e margem por nível. |
| ecl_cmb_c070 | Mira Destrutiva | Existente · N5 | N5 | Treinado em Percepção; um poder de Arqueiro ou Pistoleiro. | A22 e decisão de 01/01 | CONF | A ficha substitui a vantagem por −5 no Acerto com a Mira Destrutiva e registra a localização. Ferimento pela mesa. |
| ecl_cmb_c047 | Presença Suprimida | Existente · N2 | N5 | Só nível | A18/A19 | CONF | +2 em Furtividade. Penalidade pela mesa. |
| ecl_cmb_c061 | Sombra | Existente · N5 | N5 | Presença Suprimida; treinado em Furtividade. | A18/A19 | CONF | +2 em Furtividade. Movimento pela mesa. |
| ecl_cmb_c025 | Pistoleiro | Existente · N2 | N2 | Só nível | A22 | CONF | Proficiência com armas de fogo e +6 no dano. |
| ecl_cmb_c071 | Pistoleiro Iniciado | Existente · N5 | N5 | Pistoleiro. | A22 | CONF | Ajuste de Emperrar até +2, com dado adicional por dois pontos. A margem usa o d20 natural do ataque. |
| ecl_cmb_c096 | Carga Amaldiçoada | Cobrir de Pólvora · N5 | N5 | Pistoleiro; Pistoleiro Iniciado. | A22 | CONF | 3 PE e movimento por carga, reserva por arma, consumo em erro. |
| ecl_cmb_c117 | Grudar o Cano | Existente · N9 | N9 | Pistoleiro; mais um poder de Pistoleiro. | A22 | CONF | Confirmação de adjacência habilita um passo de dano-base. |
| ecl_cmb_c118 | Pistoleiro Avançado | Existente · N9 | N9 | Pistoleiro Iniciado. | A22 | CONF | Ajuste de Emperrar até +6 e um dado no próximo disparo após Mirar. |
| ecl_cmb_c160 | Disparo de Ruptura | Estampido Ensurdecedor · N13 | N13 | Disparo Calculado. | A22 | CONF | Aplica 2 × BT de RD ignorada no ataque elegível. |
| ecl_cmb_c161 | Mestre Pistoleiro | Existente · N13 | N13 | Pistoleiro Avançado; mais dois poderes de Pistoleiro. | A22 | CONF | 3 PP opcionais em Mirar, com bônus e dado no próximo disparo. Desemperrar usa movimento. |
| ecl_cmb_c027 | Rastreador | Existente · N2 | N5 | Só nível | A18/A19 | CONF | B em Sobrevivência no rastreio confirmado. O percurso é informado pela mesa. |
| ecl_cmb_c073 | Explorador | Existente · N5 | N5 | Rastreador ou Escalada Tática. | A21 | CONF | Escolha persistida e seleção de ambiente atual. |
| ecl_cmb_c074 | Experiência de Campo | Existente · N5 | N5 | Explorador. | A21 | CONF | Segunda escolha distinta. B fora de combate. |
| ecl_cmb_c098 | Investigador de Áreas Amaldiçoadas | Existente · N5 | N5 | Um poder de Explorador ou Armadilheiro. | A20 e decisão de 01/01 | CONF | Ação Bônus e vantagem no teste de desarme. A mesa informa a perícia e a CD. |
| ecl_cmb_c108 | Fuga Formidável | Existente · N9 | N5 | Treinado em Atletismo; Rastreador ou Escalada Tática. | A20 | CONF | +6 m e +2 no teste de Correr no painel de percurso. |
| ecl_cmb_c121 | Caminho do Explorador | Existente · N9 | N9 | Explorador; mais um poder de Explorador. | A20 | CONF | Registro de até uma pista por exploração. A mesa informa o domínio e o que foi encontrado. |
| ecl_cmb_c139 | Camuflagem | Existente · N9 | N9 | Dois poderes de Exploração ou Assassino. | A20 | CONF | 5 PE e teste de Furtividade. Cobertura e permanência são confirmadas pela mesa. |
| ecl_cmb_c028 | Armadilha: Garra de Contenção | Existente · N2 | N2 | Só nível | A15.1/A18/A19 | CONF | Modelo para instalação e registro. Resolução dos alvos pela mesa. |
| ecl_cmb_c029 | Armadilha: Estilhaços | Existente · N2 | N2 | Só nível | A15.1/A18/A19 | CONF | Modelo para instalação e registro. Resolução dos alvos pela mesa. |
| ecl_cmb_c030 | Armadilha: Corda de Contenção | Armadilha: Cabo de Contenção · N2 | N2 | Só nível | A15.1/A18/A19 | CONF | Modelo para instalação e registro. Resolução dos alvos pela mesa. |
| ecl_cmb_c031 | Armadilha: Rede de Contenção | Existente · N2 | N2 | Só nível | A15.1/A18/A19 | CONF | Modelo para instalação e registro. Resolução dos alvos pela mesa. |
| ecl_cmb_c075 | Armadilheiro | Existente · N5 | N5 | Uma armadilha escolhida. | A15.1/A18/A19 | CONF | B no teste de instalação e na CD de resistência de referência. |
| ecl_cmb_c122 | Armadilha com Preparado | Existente · N9 | N9 | Armadilheiro. | A15.1/A18/A19 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_c076 | Veneno Potente | Existente · N5 | N5 | Treinado em Ofício (alquimista). | A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_c052 | Arremessos Potentes | Existente · N2 | N2 | Arsenal Cíclico; Ambidestria. | A13 | CONF | Preparo e RD por arma no turno, após confirmação do início. |
| ecl_cmb_c034 | Arsenal Cíclico | Existente · N2 | N2 | Só nível. | A13 | CONF | Registra troca de grupo após o ataque e acrescenta um dado na arma escolhida. |
| ecl_cmb_c125 | Ciclagem Absoluta | Existente · N9 | N9 | Arsenal Cíclico; mais um poder de Arsenal Cíclico. | A13 | CONF | A troca de grupo registrada gera T de Acerto no próximo ataque elegível. |
| ecl_cmb_c053 | Arremesso Disfarçado | Existente · N2 | N2 | Treinado em Furtividade e Enganação. | A13 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_c168 | Técnicas de Saque | Existente · N13 | N13 | Arsenal Cíclico ou Arremessos Potentes; mais dois poderes de Arsenal Cíclico ou Mestre de Armas. | A13 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_c036 | Bater e Correr | Existente · N2 | N2 | Só nível | A18.2 e decisão de 01/01 | CONF | Prévia de +1,5 m × B na Investida. Percurso e continuação após o ataque são da mesa. |
| ecl_cmb_c082 | Investida Ricochete | Existente · N5 | N5 | Bater e Correr. | A7 e continuidade V17 | PEND | Mantém 1 PE do checkout. Redução a partir de 2 PE segue em revisão pela V17. |
| ecl_cmb_n201 | Avanço Contínuo | Existente · N5 | N5 | Bater e Correr. | A4 e continuidade V17 | PEND | Preserva ID e texto anterior. Transferência do movimento após ataque ainda em revisão. |
| ecl_cmb_n202 | Corrida em Zigue-Zague | Existente · N9 | N9 | Bater e Correr. | A4 e continuidade V17 | PEND | Preserva ID e texto anterior. Requisitos, escopo e trajetória ainda em revisão. |
| ecl_cmb_n203 | Investida em Cadeia | Existente · N17 | N17 | Corrida em Zigue-Zague. | A4 e continuidade V17 | PEND | Preserva ID e texto do checkout, que indica 1 PE por criatura extra e uma rolagem por alvo. Custo e unidade do ataque seguem em revisão. |
| ecl_cmb_n206 | Recuo Impune | Existente · N17 | N17 | Recuo Calculado. | Decisão de 01/01 | CONF | Aquisição preservada. Reação e deslocamento pela mesa. |
| ecl_cmb_n207 | Desvio de Lâmina | Existente · N17 | N17 | Ataque Redirecionado. | Decisão de 01/01 | CONF | Aquisição preservada. Redirecionamento e nova rolagem pela mesa. |
| ecl_cmb_c087 | Postura de Combate: Quebra-Técnica | Existente · N13 | N13 | Postura de Combate: Alicerce Contra-Técnica. | A13.1 | CONF com ponto TRAB/PEND | Ativação e custo de postura. Concentração e interrupção pela mesa. |
| ecl_cmb_c128 | Postura de Combate: Sequência Blindada | Existente · N13 | N13 | Postura de Combate: Muralha Intransponível ou Postura de Combate: Castigo de Ferro; Força 20. | A13.1 | CONF com ponto TRAB/PEND | Passos e ataque desarmado adicional em Atacar com armadura pesada. |
| ecl_cmb_c133 | Postura da Devastação | Existente · N13 | N13 | Postura de Combate: Armamento Pesado ou En Garde. | A13.1 | CONF | Acúmulos por alvo, Acerto e RD ignorada. Erro conserva e alvo diferente reinicia. |
| ecl_cmb_c040 | Postura de Combate: Castigo de Ferro | Existente · N5 | N5 | Só nível. | A12/A13 | CONF | Registra a reação depois da retaliação feita pela mesa. Encerra ou mantém por 1 PP. |
| ecl_cmb_c191 | Mestre da Postura | Existente · N17 | N17 | Preparação Rápida; três posturas conhecidas. | A12/A13 | CONF | Duas entradas pagas. Uma terceira postura exige escolher a anterior que vai sair. |
| ecl_cmb_c017 | Análise Tática | Existente · N2 | N5 | Treinado em Guerra. | A23 | CONF | Treino em Guerra e B no teste. Identificação pela mesa. |
| ecl_cmb_c049 | Golpe Falso | Existente · N2 | N2 | Só nível | A23 | CONF | 3 PE e Reação. Vantagem do aliado pela mesa. |
| ecl_cmb_c050 | Flanqueador Superior | Existente · N2 | N2 | Só nível | A23 | CONF | Prévia da penalidade de −2. A mesa confirma Flanco e aplica ao alvo. |
| ecl_cmb_c051 | Posicionamento Ameaçador | Existente · N2 | N2 | Só nível | A23 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_c064 | Presença Paralisante | Existente · N5 | N5 | Presença 12; um poder de Estrategista. | A23 | CONF | Bônus na Iniciativa. Ordem e movimento pela mesa. |
| ecl_cmb_c152 | Planejamento Marcial | Existente · N13 | N13 | Treinado em Guerra; três poderes de Estrategista. | A23 | CONF | Empresta um Geral elegível por 3 PE após uma hora confirmada. O dia seguinte encerra o empréstimo. |
| ecl_cmb_c176 | Aventureiro Ávido | Existente · N9 | N9 | Talento Surto de Ação. | A23 | CONF | Ataque Concentrado reconhece a redução de Surto de Ação para 10 PE. |
| ecl_cmb_c184 | Discurso Motivador | Entrada Triunfal · N17 | N17 | Presença Paralisante; Análise Tática ou Planejamento Marcial; mais dois poderes de Estrategista. | A23 | CONF | PV temporários na própria entrada. No Encontro aplica aos aliados confirmados, sem acumular a mesma fonte. |
| ecl_cmb_c192 | Ataque Amaldiçoado | Existente · N17 | N17 | Arma Amaldiçoada; Estilo de Combate Amaldiçoado; Fogo e Aço; Preparação Veloz ou Aparar Técnica; treinado em Feitiçaria. | A6 | CONF com ponto TRAB/PEND | Requisito e desconto em Conjurador. Ativação conjunta pendente. |
| ecl_cmb_comando_ataque | Comando de Ataque | Novo | N9 | Golpe Falso. | A23 | CONF | Ação e PE próprios. Reação e ataque do aliado pela mesa. |
| ecl_cmb_orientacao_tatica | Orientação Tática | Novo | N9 | Análise Tática. | A23 | CONF | Reação e PE próprios. +2 no TR pela mesa. |
| ecl_cmb_explorar_fraquezas | Explorar Fraquezas | Novo | N9 | Análise Tática. | A23 | CONF | Ação e PE próprios. Identificação e ataque pela mesa. |
| ecl_cmb_flanqueador_mestre | Flanqueador Mestre | Novo | N17 | Flanqueador Superior. | A23 | CONF | Prévia de −B substitui −2. A mesa confirma Flanco e aplica ao alvo. |
| ecl_cmb_ofensiva_coordenada | Ofensiva Coordenada | Novo | N17 | Golpe Falso; Flanqueador Superior; Comando de Ataque; Explorar Fraquezas ou Orientação Tática. | A23 | CONF | Usa a mesma ativação de Golpe Falso. Ataque próprio pela mesa. |
| ecl_cmb_grande_estrategista | Grande Estrategista | Novo | N17 | Planejamento Marcial. | A23 | CONF | Permite um segundo Geral distinto por 5 PE totais. A ficha usa os requisitos permanentes. |
| ecl_cmb_disparo_calculado | Disparo Calculado | Novo | N9 | Pistoleiro Avançado; Carga Amaldiçoada. | A22 | CONF | Passos adicionais de dano-base no disparo com a preparação registrada. |
| ecl_cmb_impacto_perfeito | Impacto Perfeito | Novo | N13 | Disparo Calculado; Mestre Pistoleiro. | A22 | CONF | +1 fixo por dado maximizado no disparo elegível após o crítico. |
| ecl_cmb_disparo_absoluto | Disparo Absoluto | Novo | N17 | Disparo de Ruptura. | A22 | CONF | Usa a opção de disparo na arma para custo, elegibilidade e resolução. |
| ecl_cmb_sobrecarga_suprema | Sobrecarga Suprema | Novo | N17 | Mestre Pistoleiro. | A22 | CONF | Limita o adicional de Emperrar a 2 × BT, com um dado por dois pontos. |
| ecl_cmb_disparo_horizonte | Disparo do Horizonte | Novo | N17 | Mestre Pistoleiro; Disparo Absoluto; Sobrecarga Suprema. | A22 | CONF | Acrescenta 1 ao multiplicador se o disparo resultar em crítico confirmado. |
| ecl_cmb_apoteose_balistica | Apoteose Balística | Novo | N17 | Impacto Perfeito; Disparo do Horizonte; Disparo Absoluto; Sobrecarga Suprema; Concentração Absoluta. | A22 | CONF | +2 fixos por dado maximizado após o crítico no disparo elegível. Substitui Impacto Perfeito. |
| ecl_cmb_concentracao_potente | Concentração Potente | Novo | N13 | Ataque Concentrado; Disparos Sincronizados ou Aventureiro Ávido. | A22 | CONF | 1 dado por ataque sacrificado a partir de dois. |
| ecl_cmb_concentracao_absoluta | Concentração Absoluta | Novo | N17 | Concentração Potente. | A22 | CONF | Golpe Relâmpago elegível na linha desarmada. |
| ecl_cmb_passada_incansavel | Passada Incansável | Novo | N13 | Fuga Formidável; mais dois poderes de Explorador. | A20 | CONF | +15 m e +4 no teste de Correr, com terreno difícil ignorado no percurso elegível. |
| ecl_cmb_explorador_ruinas | Explorador de Ruínas Abandonadas | Novo | N17 | Caminho do Explorador; mais dois poderes de Explorador. | A20 | CONF | Amplia o registro para três pistas por exploração. Conteúdo e disponibilidade são confirmados pela mesa. |
| ecl_cmb_passos_evasivos | Passos Evasivos | Novo | N5 | Destreza 14; um poder de Bucaneiro ou Esgrima. | A16/A18 | CONF | Concede B na Defesa após o percurso confirmado, até o próximo turno. |
| ecl_cmb_reflexos_acrobaticos | Reflexos Acrobáticos | Novo | N13 | Passos Evasivos ou Escaramuçador. | A16/A18 | CONF | Aplica o bônus de Reflexos por nível após o percurso confirmado, até o próximo turno. |
| ecl_cmb_improviso | Improviso | Novo | N2 | Acesso geral. | A16/A18 | CONF | 2 PE acrescentam BT somente ao teste não treinado, sem proficiência permanente. |
| ecl_cmb_arremesso_disfarcado_avancado | Arremesso Disfarçado Avançado | Novo | N5 | Arremesso Disfarçado; treinado em Prestidigitação. | A13 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_furioso | Furioso | Novo | N17 | Ciclagem Absoluta. | A13 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_crescendo_marcial | Crescendo Marcial | Novo | N17 | Ciclagem Absoluta. | A13 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_improvisador | Improvisador | Novo | N2 | Uma armadilha escolhida. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_reforco_estrutural | Reforço Estrutural | Novo | N2 | Uma armadilha escolhida. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_mecanismos_potentes | Mecanismos Potentes | Novo | N5 | Armadilha: Garra de Contenção ou Armadilha: Estilhaços. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_instalacao_rapida | Instalação Rápida | Novo | N5 | Uma armadilha escolhida; treinado em Prestidigitação. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_preparacao_minuciosa | Preparação Minuciosa | Novo | N5 | Uma armadilha escolhida. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_captura_especializada | Captura Especializada | Novo | N5 | Armadilha: Garra de Contenção ou Armadilha: Corda de Contenção ou Armadilha: Rede de Contenção. | A15.1/A18/A19 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_engenharia_resistente | Engenharia Resistente | Novo | N5 | Reforço Estrutural. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_gatilho_seletivo | Gatilho Seletivo | Novo | N5 | Uma armadilha escolhida. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_emboscador | Emboscador | Novo | N5 | Uma armadilha escolhida; treinado em Furtividade. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_recuperacao_materiais | Recuperação de Materiais | Novo | N5 | Improvisador. | A15.1/A18/A19 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_mecanismos_discretos | Mecanismos Discretos | Novo | N5 | Uma armadilha escolhida; treinado em Furtividade. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_mecanismo_condutor | Mecanismo Condutor | Novo | N5 | Uma armadilha escolhida. | A15.1/A18/A19 | CONF com ponto TRAB/PEND | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_mecanismos_devastadores | Mecanismos Devastadores | Novo | N9 | Mecanismos Potentes; Armadilheiro. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_instalacao_combate | Instalação de Combate | Novo | N9 | Instalação Rápida; Armadilheiro. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_contencao_intensificada | Contenção Intensificada | Novo | N9 | Captura Especializada. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_mecanismos_persistentes | Mecanismos Persistentes | Novo | N9 | Reforço Estrutural; Armadilheiro. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_dominio_territorial | Domínio Territorial | Novo | N9 | Dois modelos de armadilha; Preparação Minuciosa. | A15.1/A18/A19 | CONF com ponto TRAB/PEND | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_ataque_emboscada | Ataque de Emboscada | Novo | N9 | Emboscador. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_acionamento_remoto | Acionamento Remoto | Novo | N9 | Gatilho Seletivo; Armadilheiro. | A15.1/A18/A19 | CONF | Aciona mecanismo configurado a até 3 × BT m, com alvo confirmado e limite de um por rodada. |
| ecl_cmb_engenharia_defensiva | Engenharia Defensiva | Novo | N9 | Engenharia Resistente. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_engenharia_superior | Engenharia Superior | Novo | N13 | Engenharia Defensiva. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_mestre_captura | Mestre da Captura | Novo | N13 | Contenção Intensificada. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_armadilha_composta | Armadilha Composta | Novo | N13 | Armadilheiro; dois modelos de armadilha. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_preparacao_simultanea | Preparação Simultânea | Novo | N13 | Instalação de Combate; Preparação Minuciosa. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_especialista_demolicao | Especialista em Demolição | Novo | N13 | Mecanismos Devastadores. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_alquimia_mecanismos | Alquimia de Mecanismos | Novo | N13 | Armadilha com Preparado. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_estrutura_reforcada | Estrutura Reforçada | Novo | N17 | Engenharia Superior. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_mecanismo_redundante | Mecanismo Redundante | Novo | N17 | Mecanismos Persistentes. | A15.1/A18/A19 | CONF com ponto TRAB/PEND | Registra recuperação única após dano letal quando o teto não altera o valor. Demais casos pela mesa. |
| ecl_cmb_prisao_perfeita | Prisão Perfeita | Novo | N17 | Mestre da Captura. | A15.1/A18/A19 | CONF | Registra duas fugas bem-sucedidas independentes antes de liberar o alvo. |
| ecl_cmb_arsenal_armadilhas | Arsenal de Armadilhas | Novo | N17 | Preparação Simultânea. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_instalacao_superior | Instalação Superior | Novo | N17 | Instalação de Combate. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_engenharia_complexa | Engenharia Complexa | Novo | N17 | Armadilha Composta. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |
| ecl_cmb_destruicao_calculada | Destruição Calculada | Novo | N17 | Especialista em Demolição. | A15.1/A18/A19 | CONF | Parcela no cálculo ou instalação. Resolução do mecanismo pela mesa. |
| ecl_cmb_emboscada_perfeita | Emboscada Perfeita | Novo | N17 | Ataque de Emboscada. | A15.1/A18/A19 | CONF | Aquisição e texto. Efeito pela mesa. |

## Verificação local

| Escopo | Evidência |
| --- | --- |
| Catálogo e compatibilidade | `asserts/t-eclesiastes-combatente.mjs` verifica IDs, níveis, bases, requisitos, migração de nomes, a vaga de Armadilhas e a preservação dos dados de escolhas legadas. |
| Motor | A mesma suíte verifica PE/PP, crítico, escada de dano, armas, ambiente e percurso, empréstimo de poderes e ações em aliados, posturas e armadilhas. |
| Regressão | `npm run asserts -- eclesiastes combatente cx3-posturas fluxo-rodada cl1 vtt-ataque --processos=4` passou com 2.619 asserts em 19 arquivos. O ESLint dos módulos alterados passou. |
| Build | `npm run build` passou, com aviso da versão local do Node (22.11) e do tamanho de alguns bundles. |
| Navegador | Uma ficha sintética em `/Eclesiastes` instalou Garra de Contenção e efetuou um disparo depois de Carga e Mira, com sobrecarga de Emperrar. A ficha foi verificada em 1280 e 390 px. |

O fluxo de aliados foi coberto pelos testes do Motor. A matriz acima registra os efeitos que ainda exigem informação ou confirmação da mesa.

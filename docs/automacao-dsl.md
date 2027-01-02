<!--
  Espelho da referência da DSL de Automação. DUAS fontes desde 2026-08-20:
    • src/components/fm-dsl.js          o avaliador da 2.5.2 (somente-leitura)
    • src/systems/afty/afty-dsl.js      a cópia do Afty, que é onde a linguagem cresce
  A base é a mesma nos dois. O que só existe no Afty está na seção "o PRÓPRIO
  avaliador" mais abaixo. Ao alterar a DSL do Afty, atualize lá e reflita aqui.
  No app, a referência da 2.5.2 aparece em AutomationDocsModal.
-->

# DSL de Automação — Grimório

Linguagem de expressões para programar habilidades (buffs/efeitos). Em português, sem código de verdade — só expressões matemáticas e lógicas. Uma expressão sempre resulta num **número** (booleanos são 1/0).

Onde se usa:
- **Valor de um efeito** — ex.: um buff de Defesa igual a `metade(nd)`.
- **Pré-requisito de uma regra** — ex.: só vale com `dom >= 3`. Passivas que não atendem são ignoradas; ativadas ficam bloqueadas.

## Slime híbrido 2.0 (2026-11-19)

Sem nova variável ou canal DSL. afty-slime.js lê coleção e talentos somente
com origem Slime e addon 2.x. ficha/slime-sessao.js controla orçamento, custos,
usos e regeneração. Pagamento usa gastaPe e cura usa aplicaCura. sessao.slime
termina no fim do combate ou descanso. Escolhas antigas ficam pendentes.
Efeitos ofensivos e alvos são de mesa. Contrato em docs/afty-slime.md.

Na revisão da 2.0.1, encerrar Arma Natural Extra passou a encerrar as
adaptações ligadas àquela arma, liberando seu espaço no orçamento e mantendo
o PE gasto. A leitura de sessão também desconsidera vínculos com a arma
extra já encerrada.

No Slime 2.0.2, Pequeno Slime usa `bonusPericia` com alvo `atr:presenca`,
valor 2 e condição `nao slime_aparencia_alterada`. A variável do contador
de origem é substituída pelo estado de Metamorfose da sessão quando foi
definido. Forma Monstruosa completa também suprime o bônus. Alteração
Parcial, por confirmação do autor, conserva o bônus sem Metamorfose.

## Variáveis

### Lutador de Eclesiastes

Na ficha G2 independente de Eclesiastes, Usando em Mesa mantém o cálculo
dos efeitos ativos. A política de uso dispensa saldo de PE e consumo de
ação, preserva deduplicação por operação e mantém a duração até o
encerramento. Ajustes de PE à mão continuam no painel do recurso.
Condições adicionadas pela ficha passam pelo controle manual nesse modo.

O requisito de Luta dos poderes de Eclesiastes usa a proficiência em
Ataques Desarmados do jogador. Criaturas usam treinamento em Corpo a Corpo.

Braços Calejados, Corpo Calejado e Sentidos do Tigre podem coexistir.
Sentidos do Tigre continua exigindo Golpe Concentrado.

Na V6, Gosto pela Luta entra no nível 13. Os canais de dano e Acerto
somam suas parcelas a cada quatro níveis de Lutador após a aquisição.
A parcela de Acerto exige modificador de Técnica 5. A expressão de
Fortitude foi preservada para a revisão de TR.

As entradas do catálogo `ecl_lut_*` usam `nivel_lutador` para o nível real
da classe, mesmo em multiclasse. A sessão guarda custo, intensidade e
aprimoramentos ativos da Fúria V2. Ao ativar, entram os aprimoramentos
conhecidos de 0 PE e os aprimoramentos pagos selecionados, com os
antecedentes exigidos. `ecl_lut_furia` vale o custo em PE
enquanto ativa, `ecl_lut_furia_dano` vale o dano fixo por nível, com a
dobra de Titânica se selecionada, e `ecl_lut_furia_acerto` vale a
intensidade limitada pelo nível. `ecl_lut_furia_rigidez_rd` e
`ecl_lut_furia_rigidez_bonus` alimentam separadamente `rdGeral`,
`defesa` e `bonusTR` de Fortitude.
Rolagens de ataque e ataques recebidos preservam Fúria até a rodada
seguinte, inclusive em caso de erro. Dano hostil registrado conta mesmo
quando as defesas o anulam. A virada cobra Fúria Raivosa somente quando
foi escolhida e a Fúria terminaria. Indomável verifica os PV finais
para o bônus de dano e a morte por PV negativos no fluxo de dano
hostil. O uso de sobrevivência fica registrado até o fim da cena.
A sessão também fornece as marcas de Dança Marcial, Aquecimento e o
resultado de Lógica Alcoólica. Sentidos
do Tigre usa `ecl_lut_movimento_livre` para as restrições de armadura e
movimento. `ecl_lut_alma` vale zero no contexto geral. Para o efeito do
poder escolhido via Alma Livre, vale 1 e o nível de Lutador nesse efeito
é zero, mesmo quando a ficha também investiu na classe.

Dança Marcial usa `ecl_lut_danca` no canal `bonusManobra` com alvo
`fintar`, além do bônus em Acrobacia e da Defesa por nível. Fúria Fria
soma 1 em `margemCritico` nos ataques elegíveis quando
`ecl_lut_furia_fria` está ativo. Potência Superior
soma 3 metros no canal `distanciaEmpurrao`, sobre a base de 1,5 metro.

Lutador de Chão usa `bonusManobra` para executar Agarrar e Derrubar,
com nível real mínimo 6. As linhas de arma da edição podem responder a `arma:mundana`,
`arma:natural`, `arma:mao_armada` ou `arma:improvisada`. Enigma do Aço
usa `acertoArma` e `dadosNomeados`. Fúria Bestial, Arremesso Violento
e Quebrando Tudo usam `dadosNomeados` no recorte correspondente.
`ecl_lut_furia_bestial_dados` e `ecl_lut_furia_arremesso_dados`
carregam o número escalado de d8 dos aprimoramentos. O grupo crítico da Fúria
Bestial e o grupo tipado da Fúria Elemental são montados na própria
linha de dano. O elemento é uma escolha permanente da habilidade.

### Combatente de Eclesiastes

As entradas `ecl_cmb_*` leem o nível real de Combatente em
`nivel_combatente`. As fontes numéricas leem o valor da faixa em
`ecl_cmb_faixa_t` a `ecl_cmb_faixa_a`. As parcelas somam mesmo quando
usam a mesma faixa. T usa metade do modificador de Técnica e B usa metade
do BT, arredondadas para baixo. B vale desde a aquisição do poder. As faixas
E, M e A permanecem no contexto para compatibilidade do Motor. A lista de
aprimoramentos genéricos está vazia. Acerto, Defesa, Dano e perícias somam
as parcelas elegíveis de especializações, sem teto acumulado.

O canal `pontosPreparo` soma o nível real de Combatente e o BT. As marcas de
Posturas vêm da sessão. `ecl_cmb_ambiente_explorado` ativa Experiência de Campo
fora de combate no ambiente selecionado, depois de escolher dois ambientes
distintos. Os bônus de Guerra, Atletismo, Acrobacia e Sobrevivência aprovados
em A19 usam `piso(bt / 2)`. En Garde usa a mesma expressão na Defesa. Fluxo,
Duelo, Durão, Golpe Pessoal, Carga Amaldiçoada e Devastação também usam as
rotinas de sessão e resolução da linha de ataque. A penetração de Devastação
e Arremessos Potentes acompanha a rolagem de dano para o Encontro.

`ecl_cmb_escaramuca` registra o limiar de percurso confirmado pelo jogador,
sem deduzir deslocamento do total da ficha. Passos Evasivos e Reflexos
Acrobáticos expiram no início do próximo turno. O primeiro crítico após a
preparação ativa `ecl_cmb_sucesso_ativo` para os danos seguintes. Os poderes
gerais emprestados por Planejamento entram nos efeitos da ficha enquanto a
sessão os mantém. A elegibilidade para aquisição usa as escolhas permanentes.

### Ofícios concedidos por Talento (2026-11-14)

As linhas reservadas `oficio__9001` (Artesão Amaldiçoado) e `oficio__9002`
(Tempestade de Ideias) entram uma única vez no catálogo de perícias, mesmo
quando `periciaOficios` ou `pericias` guardam esses ids após uma edição.
Não são extras manuais e contam para manter a grade par. As concessões de
`proficienciaPericia` e suas escolhas permanecem iguais, sem canal ou fórmula
DSL novos. A canetinha continua salvando as escolhas no mapa da ficha.

### Compatibilidade da integração de 2026-11-11

Na integração da main 373e242 com o trabalho local, efeitosDaTecnica mantém
o parâmetro nomePrincipal e acrescenta os efeitos do Fundamento do Guia à
linha principal. O consumo de eventos da Liturgia acompanha as rolagens na
ficha clássica, na G2 e no Encontro. Pedidos de Teste de Resistência da aba
Perícias G2 preservam resistenciaId, usado pelo consumidor de eventos local.
Sem canal, variável DSL ou regra numérica nova nesta integração.


### Salomão 1.2.0: reforços das passivas (2026-10-27)

Escolha explícita do autor: usar efeitos sustentados nativos. As 19 passivas
permanecem idênticas e 15 reforços temáticos são Auxiliares Sustentados com
Múltiplos Efeitos e requisito Difícil, editável para Impossível. O campo
requisito alimenta somente o orçamento nativo desses Auxiliares. Os reforços
não escrevem bônus em efeitosPassivo nem escalam a Restrição Celestial.
As vagas sustentacaoFeitico selecionam o reforço ligado, com seus custos.

Os três reforços para invocações calculam valores para aplicação manual no
alvo. O resolvedor de Auxiliares ligado na ficha aplica os efeitos ao dono,
sem transferência automática para a invocação. Guia e auditoria explicitam
esse limite. Nenhum canal, tipo de estado ou fórmula de Passivo foi criado.

### Salomão 1.1.0: requisitos manuais (2026-10-27)

Os 24 modelos de Dano, Curativo e Auxiliar começam em requisito Difícil,
editável pelo criador existente. Dano e Cura recebem crédito de três dados,
Impossível cinco. Nos modelos Somente Condição o crédito é saldo a distribuir,
sem inventar dano. Os dez Auxiliares usam Múltiplos Efeitos, com dois efeitos
nativos e orçamento de requisito +6 PE, ou +10 ao selecionar Impossível.
Nenhum ganho é inserido pelo Motor em paralelo ao campo requisito.

A ação e a duração obedecem ao resolvedor nativo. Impossível não converte
Reação em efeito constante. Passivos e Personalizados não ganham campos sem
consumidor. Comparação dos reforços e custos em docs/afty-salomao-auditoria.md.
Nenhuma fórmula, canal ou regra de acúmulo foi alterada.

### Salomão: reservas e Acessório Único nativo (2026-10-27)

O autor determinou utilizar somente o motor existente. A extensão inicial
de Itens Especiais foi retirada. Os Anéis usam `acessoriosUnicos` da ficha,
liberação existente de mesmo nome e `habilidadeEfeitos`, com `bonusAcerto`
e `cd`. Nenhuma família, canal, variável ou primitiva foi criada.

O Salomão usa Passivos com Motor para Clairvoyance EX, Territory Creation,
Previsão Aprimorada, Poder Divino e Divindade. `peMult` multiplica o PE após
`pe`. A reserva total de 72 PE fica na ação passiva Reservas das Passivas, `-72 / 1.5`,
para abater 72 após o multiplicador 1,5. Reduções separadas de Passivos
iguais não acumulam, e não foram alteradas as regras gerais de acúmulo.
A restrição mantém apenas peMult e limiteAtributo +10 para INT e SAB.
O limite natural mental fica em 30, sem limiteFixo, permitindo a exceção
nativa de Aperfeiçoamento de Atributo até 32. Os físicos mantêm limiteFixo 6.
Reservas exige ajuste manual se o repertório mudar, pois a DSL não consulta
Feitiços adquiridos. O autor confirmou multiplicar antes de abater as reservas.
Os Anéis usam o Motor de item equipado, não uma passiva sempre ligada.
Limites manuais e comparação com a fonte em `docs/afty-salomao.md`.

### CX3: clientes de conteúdo sobre CL1/CL2 (2026-11-03)

Não há um avaliador ou orçamento paralelo. As escolhas físicas de Treino e
os Ofícios usam os canais direcionados existentes. `alcanceArma` mira
`cat:arremesso` ou `grupo:chicote`. Aura Elemental Reforçada usa `rdTipo`
no elemento validado da ficha, com origem própria para o hover e a suspensão
por Concentrar Aura. Aura Impenetrável usa `resistenciaDano` somente em
`ct`, `pf` e `im`, condicionada ao estado `aura_impenetravel` e temporária.

Os novos clientes estão em `ficha-conteudo-uso.js`, `ficha-conteudo-combate.js`
e `ficha-conteudo-testes.js`. Consomem uso, recursos, limites, ações,
concentração, pendências e eventos dos núcleos reais. A cobrança explícita
de cura/regeneração usa a operação confirmada. As ativações de bancada
preservam a cobrança manual, com opção explícita Descontar PE no novo uso.
Manutenção continua sendo uma operação separada.

O recibo da rolagem passa a guardar a identidade da arma/perícia e os totais
de cada grupo de dano. Não muda o sorteio ou a conta anterior. Isso permite
confirmar o ataque contra um alvo depois da rolagem, aplicar instâncias
tipadas em CL1, consumir o próximo acerto e recuperar Sorte pelo 20 inimigo.

O recibo de Raio Negro grava `subtotalRaioNegro` nos grupos rolados.
Ele contém só os dados elegíveis ao adicional de 50%. A confirmação
reúne os subtotais pelo tipo de dano e aplica as parcelas em CL1
quando a soma conserva o total original.
O recibo não reparte Raio Negro em tipos, cuja resolução permanece na mesa.
Registros `info` no histórico representam consequências sem dados, como um
sucesso garantido ou deslocamento declarado, sem d20 artificial.

Em 07/11, a confirmação no Encontro passou a consultar o dano líquido de
CL1 antes de decidir a reação. A escolha é vinculada à operação, ao ataque,
ao alvo e ao turno do recibo. A resolução revalida as defesas, as opções e
o saldo antes de publicar as duas sessões. Lua e Esquiva atuam como um
passo nomeado de redução na parcela escolhida. Cobrir-se usa uma fonte
avulsa de PV temporário do descritor `usa`, retirada pelo encerramento
nativo no fim do turno da fonte do dano.

Na preparação e no registro pela ficha, o canal `pvTemporario` conserva as
origens `cobrir_se` e `cobertura_avancada`. As duas parcelas de 4 PV por PE
entram no benefício `cobrir`, com uma única reserva avulsa na fonte
`Cobrir-se` e uma concessão por uso da reação (Livro 2.5.2, p.178).

Continuação de 06/11: `ficha-conteudo-manobras.js` consome o acerto confirmado
com alvo, rodada, turno e cálculo de dano por tipo. Chicote e Concussão usam o
limite nativo por turno, deslocamento é resultado registrado para a mesa.
Movimentos Acrobáticos usa o escritor de condições, ação livre e buff com
prazo, sem repetir o teste da mesma queda. `gruposCura` conserva as faces do
desarmado no espelho de Puxar um Ar e nos pedidos de rolagem clássica e G2.

`conteudoTestes` e `aptidao.disponiveisConteudo` saem do derive no escopo do
catálogo da ficha. Resistir, Conhecimento Aplicado e Mente Plácida reavaliam
apenas a contribuição própria com o contexto DSL e o Motor existentes. A
parcela antiga da bancada é retirada antes da nova, evitando dupla aplicação.
Mente Plácida passa bônus e redução de CD à resolução de concentração de CL1.
Surto de Ação chama o verbo da especialização após validar o custo, com retorno
integral à sessão anterior se a operação não puder ocorrer.

Indomável e Conceder Outra Chance usam `rerrolaTesteDeClasse`, o histórico
real do participante e `melhorRolagem`. Outra Chance não consome ação, decisão
do autor de 06/11. O Encontro expõe as rolagens do alvo ao seletor e mantém a
gravação pelo par de sessões de CX2. Testes que já resolveram consequências
recebem `consequenciasAplicadas`, e os clientes recusam reescrevê-los. Os
verbos automáticos de Morte, Ferida Interna, Alma e concentração continuam
precisando de uma etapa anterior de escolha no núcleo.

Perceber Oportunidade usa o limite de duas repetições e gasta o saldo de
reações por `gastaAcao`. O pedido é rolado pelo callback de armas da própria
apresentação, incluindo propriedades e registro. Não é ação Atacar. Reação
Rápida, Força Imparável e Barreira usam seus verbos nativos envolvidos pelo
uso com custo de 2 pontos de estamina. Precisão Forçada usa 3, fica pendente
para a declaração do ataque corpo a corpo e consome no erro também.

Investida Aprimorada usa ação completa e buff de Defesa com prazo
`inicioDoProximoTurno`. O pedido de ataque carrega `contextoConteudo` com
operação, turno, alvo e distância. O dano usa o callback e os grupos da arma,
conservando o crítico do recibo. No Encontro, o callback aceita a sessão do
uso no segundo argumento: a gravação do ataque conserva o gasto da ação e
o buff feitos no mesmo clique, sem alterar o redutor de sessões.

`rolaDisputaInvestida` grava os dois testes de Atletismo. A operação separada
`aplicaDisputaInvestida` lê seus resultados atuais, exige a escolha pendente
de Sorte resolvida e aplica Caído somente se o alvo falhar. Outro teste
nativo de Atletismo, feito após o acerto, pode ser reaproveitado, conservando
vantagem, fontes e contador do Treino. As rerrolagens de classe conservam o
vínculo da disputa. Depois da aplicação os dois testes ficam marcados com
consequências, sem segunda tentativa de resolução.

Intervenção usa `derived.condicoes.lista` do destinatário, identificada por id,
e o degrau de `esc_suporte` da ficha. O uso valida ação/custo antes de chamar
`defineCondicoes`, salvando o par de sessões. Os valores de condição vêm do
derive no escopo do participante, sem ler o catálogo global de outro alvo.
Força desconhecida, força especial e Desmembramento não são removidos.

Versatilidade é alternativa de `resolveTestes`, na linha sem proficiência
efetiva. A conta de treinado é comparada com `periciaFixa` antes de o cliente
rolar, sem somar BT à oferta fixa vencedora. O contador de usos vem da
Habilidade e o treino permanente não muda. Análise Profunda usa limite por
criatura/cena e metadado do teste. `concluiAnaliseProfunda` lê o resultado
atual e registra zero na falha ou uma característica mais uma por cinco
pontos excedentes. A conclusão marca consequências e encerra as rerrolagens.

Voadora usa `contextoConteudo.voadora` na Investida, com o grupo adicional
nomeado no pedido nativo de dano. O crítico conserva a multiplicação do
rolador. A confirmação preserva `eventosAlvo` de CL2, permitindo a reação
de Mobilidade Avançada apenas para uma queda real e ainda atual do aliado.

`conteudoRegeneracoes` emite um pedido próprio de cada fonte de classe,
avaliado no Motor e preparado pelo núcleo de cura. Sobrevivente e Corpo de
Aço consomem seus pedidos no hook de início do turno, com elegibilidade
pelo estado inicial. Não leem a pilha agregada de outra fonte. Os clientes
de classe usam a disponibilidade final da Habilidade. O Encontro chama
`iniciaTurnoFicha` para o primeiro combatente ao começar e para os demais
na passagem de turno, sem outro relógio ou efeito no reload.

Briga consome `testes.manobras` para execução/resistência, os dados da
perícia escolhida e metade de BT só no teste do atacante. O recibo de
confirmação deve ter dano final zero em todos os tipos. A conclusão separada
preserva rerrolagens e só depois escreve Caído ou abre concentração pelo
empurrão efetivo. A Ação Livre é a mesma do Talento, sob o limite de CL1.

Incitar Vigor chama `gastaDadosDeVida` do destinatário após validar o uso,
sem gravar custo/ação se o gasto de dados falhar. `conteudoTreinos.resistencia`
vem do normalizador e disponibilidade de Treino existentes. A leitura de
pilha é de `resumoDadosDeVida`, incluindo os dados extras nativos. Voto
Malevolente estende apenas o contexto do validador de CL3 com os Talentos
acessíveis, sem nova variável DSL ou regra geral de peso.

Novos ataques preparados pela ficha guardam `contextoTurno` no recibo,
com rodada e turno do relógio de CL1. Não é variável DSL. O cliente de
Escudo exige esse vínculo e o combatente ativo do Encontro, compartilha
os testes de manobra com Briga e usa o dano do escudo já derivado. A
decisão de Caído mantém o deslocamento base com margem. Dano e concentração
continuam nos núcleos, e a aplicação marca consequências nos testes.
Renovação pelo Sangue lê o evento real de crítico/acerto ou abate, os
requisitos finais da própria ficha e o teto de PE. Não recupera PE temporário.

A remoção de veneno por Regeneração Aprimorada lê os usos ativos
`veneno:<item>` entregues por CX5. O cliente encerra um deles por `encerraUso`
de CL1, que retira os buffs registrados, e preserva as condições sustentadas
pelos demais. Marcações avulsas de Envenenado são identificadas por id.
Deslocamentos de Talentos e dos críticos encaminham a causa e os metros
a `abreTesteDeConcentracao`, sem novo cálculo de CD no cliente.

`conteudoPosturaFortuna` publica a escolha acessível, postura ativa e limite
de metade de BT por rodada. A definição copiada por Imitação fornece suas
opções, inclusive Mestre da Postura. O Ápice usa seus requisitos atuais e
a decisão já registrada de incluir as oito posturas. `rerrolaFortuna`
consome o limite nativo e repete apenas um índice de d20. O rolador comum
recalcula o resultado com os mesmos dados extras, bônus, margem e mínimo,
sem outro sorteio. O recibo `fortuna` guarda índice e tentativa por dado.
Uma troca efetiva de dado por Sorte/Treino recebe identidade própria,
manter o anterior conserva o bloqueio. Consequências já aplicadas recusam.
Não há canal ou variável DSL nova. Ativação e duração gerais das posturas
continuam dependendo da bancada atual.

O dano opcional já rolado de Escudo conserva id e resultado e é marcado
como aplicado uma vez. A elegibilidade compartilhada de Infalível exige
linha de ataque armado/desarmado, não basta a presença de `armaId`.

`contextoConteudo.tipo` distingue `golpeOportunidade` e `reacaoSentinela`,
com operação, rodada, turno e alvo quando declarado. A confirmação exige
o vínculo atual. No acerto de oportunidade, Sentinela usa `usa` no alvo,
com Movimento -4,5 m e duração `fimDoTurno`. Renova a mesma fonte, sem
somar duas reduções iguais. O relógio pertence ao destinatário, por isso
o fim do turno do emissor não encerra o prejuízo. A outra reação usa o
recibo confirmado da criatura contra terceiro, saldo e limite nativos,
sem se tornar oportunidade. O callback do Encontro recebe a sessão paga
no segundo argumento, como nos demais ataques preparados. Não há nova
variável DSL, canal ou contador de ações.

Técnicas de Mobilidade usa o ataque confirmado e uma disputa nativa de
Reflexos. O resultado só é aplicado após as escolhas de rerrolagem. O uso
ativo `tal_tecnicas_de_mobilidade:<oponente>` fica na sessão protegida,
com origem do Talento, prazo `fimDoTurno` e parâmetros do turno em curso.
O Encontro passa id, rodada e sequência atuais ao callback de rolagem,
guardados em `contextoTurno.emCurso` e no recibo de confirmação. Não é
outro relógio. A passagem de turno chama o adaptador de conteúdo, que usa
`encerraUso` de CL1 para encerrar os marcadores ligados àquele id/sequência,
mesmo em outra sessão. Remover o ativo também limpa o vínculo. Uma rodada
forçada que não termina o turno conserva a proteção até esse fim.

O preparo de oportunidade consulta a sessão real do alvo pelo callback
existente, antes de cobrar a reação. A confirmação checa novamente o
vínculo de quem ataca, protegendo os pedidos preparados anteriormente.
O bloqueio é específico ao oponente e só ao tipo `golpeOportunidade`.
Não altera acerto ou Defesa, não impede outro participante, nem a reação
distinta de Sentinela. A decisão do autor de 06/11 determina fim do turno
em curso, inclusive no uso por ataque de reação fora do próprio turno.

CX3, imunidade a movimento forçado (06/11, Livro p.76 e 121): o canal
`imunidadeMovimentoForcado`, sem alvo, é um sinalizador positivo no grupo
Defesa. Terra, Barreira Inamovível e Terra concedida pelo Ápice o produzem
com suas fontes. A coleta desse canal recusa a habilidade inacessível.
O segundo espaço de Terra exige Mestre da Postura disponível, inclusive
pela concessão nativa de Imitação. O sinal pode ser alterado por Addon,
e o consumidor lê o total do Motor, sem restaurar a regra por id fixo.

`recursosDeEspecializacao.imuneMovimentoForcado` publica a permissão atual,
revalidando acesso ao Ápice sem descartar outra fonte independente. As
operações de Chicote, Concussão, Briga Empurrar, Escudo e crítico de
Bastão/Haste a consultam antes de custo ou consequência, também na
conclusão de disputa salva. Ataque principal e seu dano não são desfeitos.
O escritor de condições e a leitura de sessão encerram os dois espaços
de postura ao cair ou sofrer incapacitação, sem desligar o Ápice ou apagar
PV temporário já recebido. Retirar a condição não restaura a postura.
`ficha-conteudo-posturas` liga as posturas próprias ao uso CL1 existente,
com dez rodadas, contador derivado e ação. Preparação Rápida disponível
troca Bônus por Livre. Decisões do autor de 06/11: trocar paga outra
entrada e outro uso, reinicia o prazo, Empurrar encerra sem Preparação
Rápida. Mestre permite duas posturas numa entrada. O Ativar/Ajustar G2
chama a mesma transação, sem cobrar o contador duas vezes, e os detalhes
leem o relógio de CL1. Cópias temporárias conservam o prazo de Imitação.

Sintonização Vital (p.107): `usaCuraConteudo` publica `contextoCura` no
registro aplicado, com operação, valor anterior ao teto, recuperação real,
aliado e turno. `curasParaSintonizar` exige vínculo atual com a operação
de origem. `usaSintonizacaoVital` usa CL1 para 3 PE sem outra ação, e
`aplicaCura` para a metade com piso e teto próprios. O registro original
recebe uma marca de consumo persistida. Sem cascata nem aceite de dados
avulsos. Feitiços e outros provedores precisam publicar a cura aplicada.

Aura Redirecionadora (p.177): o preparo verifica a arma real e paga 2 PE
antes de retornar o pedido nativo da primeira jogada. A confirmação da
falha permanece no histórico e na sequência do primeiro alvo. A nova
jogada exige esse recibo, arma/projétil ainda pendente, turno atual e outro
alvo em 6 m. `redirecionaRolagemArma` substitui somente o acerto pendente
e a identidade da última jogada, preservando contagem, munição e estados
da arma. O dano usa a nova margem/resultado, B é confirmado pelo mesmo
consumidor CL1/CL2 e a primeira falha não é desfeita. Sem outra ação,
conforme decisão do autor. Não há terceira tentativa nem contador paralelo.
O cliente traduz a categoria de arma arremesso em jogada distancia para
`resolveAtaque`, como a classificação nativa de equipamento já estabelece.

Ação Ágil (p.55/119): `usaAcaoAgilConteudo` realiza somente Andar,
Desengajar ou Esconder, por 2 PE/Estamina, sem gastar ações base. A
identidade comum `acao_agil` usa os limites nativos `rodada:` e `turno:`.
`fonteAcaoAgilConteudo` escolhe a cadência melhor acessível, p.365, e
marcar ambas as janelas impede recuperar uso ao mudar a origem da
concessão. Não há outro saldo de ações. Desengajar guarda o comando no
uso ativo com `fimDoTurno`, consultado antes da oportunidade e de sua
confirmação. Furtividade continua um teste nativo com Sorte disponível.
Clientes sem ação adicional usam `impedimentoParaAgirConteudo` para
respeitar a incapacidade vital de CL2, preservando Mesmo Morto.

Lua (p.76): `posturaAtivaConteudo` lê escolhas acessíveis, segundo espaço
de Mestre, Imitação e acesso atual ao Ápice nos resolvedores nativos.
`usaAcaoLuaConteudo` usa `usa` com Ação Livre obrigatória e ids distintos
de Andar/Desengajar. Não concede saldo de ações ou PE. O segundo comando
guarda um uso com `fimDoTurno`, lido pelo consumidor de oportunidade.
Andar registra distância validada contra Movimento e suas fontes.
Nenhuma alteração do derive ou janela de redução de dano está incluída.

Concentrar Aura (p.176) liga o estado nativo como Ação Livre com uma
rodada e desliga as mesmas escolhas no encerramento de CL1. O grupo
de dano preserva o tipo Energético e o momento após ataque.
Fluxo (p.190) consulta o contador da ação livre antes da reação.
A cura com Medicina preserva a ação inicial e o turno em curso.

Devastação própria (p.76) guarda a identidade da ativação no uso e na
jogada. A confirmação usa a pilha do último alvo e registra a próxima.
Tempestade (p.76) usa o acerto confirmado e o TR pendente da vítima
para aplicar Caído pelo escritor de condições.

Medicina Infalível (p.103) usa metadados opcionais de faces e quantidades
do rolador. A cura preparada tem um uso ativo de CL1. Confirmar consome
esse uso e a quota pelos dados selecionados, antes da aplicação de CL2.

Provocar (p.302) usa oposição e ação de CL1, com recibos dos dois lados.
O alvo da rolagem de ataque é declarado antes de combinar os modos de
vantagem e desvantagem (p.282). O efeito expira pelo início de turno do
provocador. A obrigação de Provocação Desafiadora usa o recibo confirmado.

Pular (p.303) usa ação e teste nativos. O recibo de conclusão do pulo pode
armar a pendência CL1 de Saltador (p.164) contra um alvo, consumida por
declaração. A confirmação consulta a ordem dos recibos e aplica o +2 antes
de comparar Defesa. O adicional fixo passa pelo dano tipado de CL1.

Cura em Grupo (p.191): `rolaCuraEmGrupo` usa a fonte nativa de Energia Reversa
e deixa o recibo pago pendente no turno. `aplicaCuraEmGrupo` valida a soma,
aplica `aplicaCura` em cada sessão e marca a mesma rolagem como concluída.
O Encontro confirma o conjunto por `PATCH_SESSOES`.

Dragão (p.76): `rolaDragaoConteudo` usa o recibo confirmado no turno do ataque
e abre Fortitude no destinatário. `aplicaDragaoConteudo` resolve esse mesmo
teste pelo núcleo e repassa o dano tipado a `aplicaDanoRecebido`. Cada
par ataque/inimigo é único. O vínculo persiste entre a rolagem e a conclusão.

Especialista em Cortes (p.167): `aplicaCorteConteudo` exige o recibo de
acerto confirmado com dano cortante final positivo no turno em curso.
O limite de CL1 inclui a identidade/sequência do turno em curso. O uso
nativo no alvo guarda `fonteId`, tem desfazer e um Buff de Movimento.
`encerraCortesNoInicioDoTurno` encerra somente instâncias desse emissor no
começo de seu próximo turno ou em sua remoção. Não usa o início do alvo.
`efeitosDaSessao` encaminha o `grupoNaoAcumula` já existente no Motor.
Cópias competem sem perder instâncias/prazos e outras fontes ainda somam.
Não é movimento forçado nem um novo relógio. Encerrar combate limpa o uso.

### CX2: vínculos e operações de origem (2026-11-01)

Sem canal ou variável DSL nova. `afty-origens-feiticos.js` resolve a identidade
pela cadeia `variacaoDe`, recusando ciclos e referências ausentes.
No Feitiço-base: `marcaRegistrada` aceita `inicial` ou `adicional`,
`familiaridadeSustentacao` escolhe a melhoria da primeira Marca,
`focoZenin` guarda a modalidade, `focoZeninDestino` guarda o efeito/disparo/golpe
escolhido e `manualTecnica` guarda `acessoCriacao` e
`aprendido`. Campos antigos são preservados. Sem característica ou talento
elegível os vínculos ficam inertes. Variações não consomem outra marca.

Os números passam por `calcularFeitico` e pelo redutor de custo existente.
O contexto `beneficiosOrigem` chega também ao consumidor de Auxiliares
sustentados. Decisão do autor em 01/11: Foco fornece **um dado no total**,
em um destino escolhido. Em Múltiplos Disparos e Golpeador o dado entra depois
da divisão nativa e em apenas uma rolagem. No concentrado entra uma vez.
Em Auxiliar Múltiplos Efeitos entra somente no efeito escolhido, inclusive no
consumidor ativo. Os outros bônus por disparo da p.215 não mudam.
Destinos: `disparo:N`, `golpe:N` ou `efeito:ID`. Com vários destinos válidos,
ausência/escolha inválida gera aviso e não aplica o dado. Um único destino
válido dispensa seleção. Variação herda a escolha da base e pode escolher outra.
Dados antigos são preservados. No Dano na Alma, o autor confirmou Foco como
parte da criação: dado e alcance valem inteiros. A metade dos demais aumentos
externos da p.234 continua aplicada.

`core.origem.aptidaoAura` concede Aura pelo nome, após validar requisitos
contra uma derivação sem essa concessão. Não concede vaga genérica.
Em ficha antiga sem o campo, a primeira Aura já escolhida é candidata à
concessão, sujeita à mesma validação. Não regrava nem apaga a ficha.

Carapaça usa `anatomiasConfig.carapaca_mutante.tipoDano`, limitado a
`ct`, `pf`, `im`, no nível 10. Emite `resistenciaDano` com fonte pelo coletor
existente. A escolha fica bloqueada no editor depois de feita.

`ficha/ficha-origens.js` adapta CL1 e CL2. Vigor, Energia Antinatural,
Resiliência e Inumaki reutilizam `sessao.usos`. Alma Maldita e Energia
Antinatural básica usam chaves `manual:`, preservadas no Descansar.
Novo Dia repõe explicitamente esses usos, decisão do autor neste chat.
Expansão de Reserva usa a recarga longa normal. O voo usa
`sessao.uso.ativos.anatomia_voo`, com uma rodada pelo relógio de CL1.
`opcoesDeriveDaSessao` passa esse estado ao derive, inclusive no Encontro.

Anatomia Incompreensível só retira a parcela adicional declarada, após o d4.
Alma Maldita reduz antes do teste de Integridade. Sangue Tóxico é perda de
vida no atacante. O dano continua em CL1/CL2. No Encontro, `PATCH_SESSOES`
grava os dois participantes juntos e recusa se alguma sessão mudou desde o
cálculo. Presença usa condições com uma rodada e um contador por alvo para
o primeiro avistamento. O comando Inumaki usa a reação do aliado.

PE temporário consome o escritor existente, com identidade de fonte.
Devorador acrescenta um por evento de TR bem-sucedido e não repete o mesmo
evento. Teto e substituição gerais continuam em CX4, sem motor paralelo.
Testes: `asserts/t-cx2-origens.mjs`. Evidência e limites: entrega CX2.

### CX1: Anatomias, acessórios e rolagem de ataque (2026-10-29)

Sem canal ou variável DSL nova. `articulacoes_extensas` nativa emite
`alcanceArma` de 1,5 m com alvo `cat:corpo|basico`, seguindo a decisão
de 03/10. Não altera tamanho ou Feitiços. O addon já usava esse caminho.

`core.origem.anatomiasConfig.corpo_especializado.pericia` identifica uma
perícia do catálogo ativo da ficha, inclusive personalizada ou Ofício.
O coletor de origem emite `dadosPericia` com alvo `<id>:d4`, expressão 1
e fonte Corpo Especializado. Escolha ausente ou inválida não emite efeito.
O quarto argumento opcional de `coletarEfeitosOrigem` recebe esse catálogo,
com o catálogo básico como padrão. O derive fornece o catálogo completo.

Braços Extras conserva +2 em Prestidigitação. Seu Atletismo depende de
`gatilhoSessao: "anatomia_duas_maos_livres"`, declarado pela Anatomia.
O autor aprovou o controle Duas Mãos Livres, desligado por padrão.
`gatilhosDeOrigem` inclui os gatilhos das Anatomias elegíveis. O estado usa
`sessao.treinosAtivos`, com os controles existentes no criador, Ficha e
Encontro. Não calcula ocupação por mão ou aplica o benefício a outra origem.

Arma Natural usa o dado desarmado resolvido. Quando esse dado supera 1d8,
emite `nivelDano: 1` para `basico`, fonte Arma Natural. Player usa o mínimo
1d8 e a escada de dados. Afty conserva a conversão de nível para ND de dano.
Tipo físico em `anatomiasConfig.arma_natural.tipoDano`: `ct`, `pf` ou `im`.
Fichas antigas e valores inválidos usam `im`. Fineza e Enérgica continuam
no mesmo caminho das propriedades do Ataque Básico.

No resolvedor de equipamento, cópias equipadas do mesmo acessório emitem
uma vez seus benefícios diretos, de perícia, Motor e Habilidade Única.
A entrada repetida continua equipada e conta carga/custo, com
`beneficioRepetido: true`. Definições diferentes continuam independentes,
preservando conjuntos expressos como Ombreiras com Braceletes do Vigor.

O contrato de rolagem é fora da DSL: `tipoTeste: "ataque"` identifica ataque
em `rolarTeste`. O preparador da arma marca os descritores com `linhaArma`
ou `ataqueId`, nas três telas. 20 natural retorna sucesso, 1 retorna falha.
Margem reduzida depende da Defesa e não publica crítico numa falha conhecida.
Sem Defesa, demais resultados ficam null. Testes genéricos continuam usando
a comparação pelo total. CL1 deve consumir esse contrato, sem inferir ataque
pelo rótulo. Regressões em `asserts/t-cx1-base.mjs`.

### Manejo da Gungnir 1.1.1 (2026-10-25)

O autor confirmou Corpo a Corpo como categoria principal, com alternância
para Arremesso no seletor existente. O modo da sessão agora entra antes
do resolvedor de equipamentos: requisitos de categoria, encantamentos,
treinamento e escopos leem a mesma definição resolvida. No Arremesso,
`cat:arremesso` e o teste físico de Distância são usados. No Corpo a Corpo,
valem `cat:corpo` e o teste físico de Corpo a Corpo. A escolha explícita de
Ataque Amaldiçoado continua sendo respeitada. O modo não altera o catálogo,
não cria uma segunda arma e não concede categoria dupla permanente.

`resolveEquipamentos` aceita a função interna `opcoes.definicaoArma`
para resolver uma cópia da definição antes das contas. A função é fornecida
pelo derive, não por código no JSON de addon. Sem essa opção ou sem o
pacote do Vespa, o comportamento anterior permanece. Sem canal ou variável
DSL nova. Regressões em `asserts/t-vespa-combate.mjs`.

### Vespa Crabro: manobras, arma e ressonância (2026-10-25)

`acoesMotor[].tipo: "manobra"` registra nome, armaId, ação e descrição
de uma manobra de equipamento. Não concede efeito, dano ou estado ligado,
nem cobra PE. O ataque usa a linha nativa da arma. Ações existentes mantêm
seu comportamento. `armaAuxId` num Auxiliar ofensivo de efeito único
direciona o efeito àquela arma equipada. Dados auxiliares respeitam o
mesmo id. Sem arma equipada não há emissão. Auxiliares sem o campo não mudam.
`requerArmaId` marca Feitiços indisponíveis sem a arma necessária. O cálculo
com Liberação respeita a mesma trava. `aceitaArmaCravada` permite somente
Gungnir cravada, com resolução do alvo pela mesa.

A primitiva optativa `ressonanciaGungnir` tem estado em `sessao.gungnir`,
fora da DSL e da ficha base. A opção do derive `gungnir` acompanha a Ficha,
o Encontro e o cache de comparação. O modo Arremesso troca a categoria de
uma cópia da arma para o resolvedor nativo. Lança afastada ou cravada não
conta como empunhada. Retorno simples não gera dano ou ressonância.

Cada acerto confirmado por evento único acrescenta 1 carga ao alvo correto,
até BT. Zumbido, após adquirir a Passiva 5, consome todas as cargas daquele
alvo após um acerto e gera 1d12 por carga, sem crítico, uma vez por rodada.
Virar rodada preserva cargas e encerra a janela do acerto anterior. Fim do
combate e descanso limpam a cena. Sem addon ou fora de Afty/Player, os dados
ficam inertes. Não foram criados canais ou variáveis DSL para Sanidade,
Shin ou o bônus futuro do Estilo. Há 29 primitivas no registro atual.
Contrato, valores aprovados e limites manuais em `docs/afty-vespa-crabro.md`.

### Grupos alternativos em Treinamentos (2026-10-25)

`gruposEquipamento: ["espada", "haste"]`, junto de
`requerEquipamento: "arma"`, condiciona a emissão a pelo menos uma arma
válida e equipada de qualquer grupo da lista. Uma linha emite uma vez,
mesmo com duas armas elegíveis. O filtro singular `grupoEquipamento`
continua funcionando e, se informado junto da lista, também é exigido.
O alvo `grupo:espada|grupo:haste` usa o OU já existente para limitar
`nivelDano` às armas elegíveis. Não há canal, variável ou fórmula nova.
Aplicação: `addons/vespa-crabro.json`, guia `docs/afty-vespa-crabro.md`.

### Motor da Loja de Catarse (2026-10-25)

Correção posterior à primeira importação do Chrollo, confirmada pelo autor:
Atributo emite `atributo` e `limiteAtributo`, ambos +6 em Constituição.
Os dois efeitos manuais idênticos do Funcionamento Básico foram migrados
para a Loja para evitar duplicação e preservar a soma fora do pool exclusivo.

`compras[].quantidade` agrupa aquisições, com padrão 1. Famílias com canal,
como `lendarias`, concedem essa quantidade de vagas. Texto com Motor não
multiplica seus efeitos pela quantidade, pois o valor já está na expressão.
`anotacao` guarda somente nome e texto, sem Motor ou concessões.

`habilidadesOutraClasse` usa `escolhas: [habilidadeId, ...]`, uma por unidade
comprada. Concede as escolhidas sem consumir vagas comuns, sem níveis reais,
sem bases ou treinamentos da classe. Como na Alma Livre, o nível de personagem
vale para o acesso, escalonamento e opções dessas habilidades. Classes próprias,
duplicatas, vetos de origem e nível insuficiente não concedem a habilidade.
Demais requisitos continuam avaliados pelo resolvedor nativo e pelo seletor.
As escolhas aninhadas ficam na aba da classe em Especializações.

As anotações usam `TecnicaMotorEditor`, com canal, alvo, variáveis conhecidas,
condição, duração e prévia. A edição continua vindo do rascunho, incluindo
linhas incompletas. A prévia por compra está em `derived.catarseEfeitos`.

Só os canais de orçamento lidos antes das escolhas ficam no montante. Os
demais passam pelos estágios comuns: pré-contexto, atributo permanente,
atributo temporário e stats. Uma Defesa com `mod_constituicao` lê o atributo
atualizado, e `quando: "em_combate"` acompanha a bancada. Canais presos ao
montante continuam usando o contexto reduzido das fontes de orçamento.

O saneamento preserva `duracao: "temporaria"` e `semCredito`. Nenhuma linha
da Loja recebe `exclusivo`, mantendo a soma com Técnica, Feitiço e Shikigami.
Não há novos canais ou variáveis. Compras e textos também aparecem em
Habilidades da Ficha de jogo, com busca e fixação no Rápido.

### Retração de Domínio e ampliação de recursos (2026-10-25)

O addon `addons/retracao-de-dominio.json`, versão 1.0.0, acrescenta uma Aptidão
que requer Dom 3. Após escolhê-la, a ativação manual pelo buff em combate usa
um estado `bool` com `requerAptidao`, `quando: "dom >= 3"` e
`ampliaRecursos: { hp: 20, pe: 20 }`.

O `quando` dos estados de addon é avaliado no contexto já com os níveis de
Aptidão. `ampliaRecursos` aceita somente percentuais numéricos positivos de
`hp` e/ou `pe`, em estado `bool` de Aptidão em combate. Não é canal novo nem
expressão de efeito do Motor. A conta entra depois das demais fontes,
multiplicadores e substituições dos máximos: para cada recurso,
`floor(max(0, valor) * percentual / 100)`.

Somente a transição desligado para ligado soma a diferença dos máximos aos
recursos atuais. Repetir ligado não concede novamente. Desligar apara os
atuais sem descontar a diferença outra vez. Fim de combate e descanso
encerram o estado. Nova ativação manual recebe a diferença novamente,
respeitando eventuais restrições de uso do estado. A Retração não declara
custo, duração em rodadas ou Exaustão, e não altera a Alma.

### Inovar Estilo e Estilo Próprio (2026-10-25)

As variantes declaradas em `acrescenta.opcoesTalento` usam o mesmo Motor e
as mesmas variáveis. `habilidadeId` concede uma habilidade existente no
catálogo, paga pela opção de Talento. `requerHabilidade` condiciona a opção
à posse do alvo. Sem alvo ou pacote próprio, a opção não emite efeitos.

`trocaAtributo: { de, para }` adapta identificadores inteiros de atributo e
`mod_<atributo>` em `expr` e `quando` dos efeitos da habilidade alvo e de
suas opções aninhadas. A origem do pai distingue opções com id compartilhado.
Textos literais, como a marca em `contar("forca")`, continuam intactos.
O catálogo e os atributos da ficha não são reescritos. Os canais, grupos de
acúmulo e condições originais continuam válidos, e o hover identifica a inovação.

Esta troca não altera cálculos específicos fora dos efeitos do Motor.
Contrato e modelo em [afty-talentos-de-estilo.md](afty-talentos-de-estilo.md).

### Olhinhos Lu no padrão do Vislumbre Celeste (2026-10-12)

A primitiva `olhinhosLu` emite efeitos cumulativos a partir dos estados
fixos `olhinhosLuFechados` e `olhinhosLuAtencao` em `creature.combate`.
A leitura corporal ignora Em Combate e é compartilhada pelos efeitos,
pelo card de Habilidades e pelo painel de Ações. Bônus: `teto(3 * cl)`.
Não usa efeitos em `contadoresOrigem` nem variáveis do namespace do pacote.
Isso substitui a primeira integração desta sessão, que usava Recursos de
Origem. Os controles entram na lista da bancada e de estados da ficha.

O canal `periciaAtencao` usa `alvo` de perícia e `expr: "1"` para escolher
a perícia de Atenção. Efeitos direcionados de Percepção nos canais
`bonusPericia`, `proficienciaPericia`, `periciaFixa` e `dadosPericia`
acompanham a troca somente numa cópia usada pelo cálculo de Atenção.
Efeitos gerais não duplicam. Treino entre as duas perícias usa o maior.
Dados extras não são convertidos em bônus numérico passivo. Efeitos diretos
no canal `atencao` continuam por fora. Exemplo em `addons/olhinhos-lu.json`.

### Treinos por grupo de equipamento (2026-10-08)

`grupoEquipamento` restringe um efeito de treino ao grupo da entrada
equipada, quando usado junto de `requerEquipamento`. Não cria uma variável
nem exige estado manual de combate. Exemplo: arma do grupo espada.
O alvo já existente `grupo:espada` aplica `nivelDano` apenas a essas armas.
`tipo: "profPericia"` pode declarar `pericia` fixa e reutiliza o canal
`proficienciaPericia`. Condição `quandoProf` continua lendo a faixa
escolhida `prof_percepcao`, sem realimentação pela própria concessão.

### Catálogos de equipamentos próprios (2026-10-08)

As famílias de addon `escudos` e `uniformes` reutilizam o resolvedor de
equipamentos e a emissão de `efeito.motor`. Não introduzem canais ou
variáveis. Bases vêm do catálogo do pacote, e efeitos de grau,
encantamentos e passivas continuam condicionados ao equipamento em uso.
Inventários de outras fichas não recebem itens por instalação do pacote.

`rdEscudoAdicionalExpr` usa o contexto DSL de equipamento, incluindo `bt`,
para aumentar RD BASE na cópia resolvida do escudo em uso. A leitura de
`rd_escudo` recebe essa base aumentada. Não escreve no catálogo nem na ficha.
`dano.encantamentosIncluidos` evita repetir um efeito `dadosDano` já incluído
no dado fornecido pelo catálogo. Não filtra outros canais do encantamento.
`alcanceCorpo` é alcance em metros, sem canal de movimento ou pulo.

### Atributos
- `forca, destreza, constituicao, inteligencia, sabedoria, presenca` — Valor do atributo (ex.: 18).
- `mod_forca, mod_destreza, ...` — Modificador do atributo (ex.: +4).

> ⚠ **Canal `atributo` respeita o limite** (2026-07-29). Ele apara no limite daquele atributo (20
> padrão), não no teto de 30. Efeito que diz em texto que o limite sobe junto emite **as duas
> metades**: `atributo` para o valor e `limiteAtributo` para o teto. Ver a seção Sistema de
> ATRIBUTOS em `afty-status.md`.

### Núcleo
- `nd` — Nível de Desafio.
- `bt` — Bônus de Treinamento.
- `dom, au, cl, bar, er` — Níveis de aptidão (Domínio, Aura, Controle/Leitura, Barreira, Energia Reversa).

### Stats de combate (base)
- `defesa, acerto, cd` — Defesa, Acerto e CD.
- `atencao, iniciativa, deslocamento` — Atenção, Iniciativa e Deslocamento.
- `rd_geral, rd_irredutivel` — Redução de Dano.
- `guarda_max, hp_max, pe_max` — Guarda Inabalável, PV e PE máximos.

### Recursos atuais (combate)
- `hp_atual, pe_atual` — PV e PE atuais.
- `guarda_atual, alma_atual, hp_temp` — Guarda atual, Alma atual e PV temporário.
  Na 2.5.2, `hp_temp` conta só o excedente acima do máximo: a reserva do controle Vida Temporária (`hpTemp`) não entra.
- `hp_pct, pe_pct` — Percentual de PV/PE atual (0–100).

### Estados de combate do Afty

- `fluxo_invencivel` vale 1 somente em combate e com o Ápice Fluxo Invencível escolhido.
  Seus efeitos fixos usam os canais existentes de Defesa, TR, RD Geral, margem, dados de crítico
  e ataques extras. Acerto e dano entram depois de resolver o ataque normal, sem ler o próprio
  bônus. Não há variável pública nova para acerto. A ativação é manual na bancada e na ficha.
- `em_combate` — 1 enquanto a bancada ou a sessão está em combate.
- `dominio_ativo` — 1 quando a sessão selecionou uma Expansão de Domínio válida.
- `estilo_ativo`: 1 com o Domínio Simples do Novo Estilo das Sombras no ar. O rótulo voltou a ser
  "Domínio Simples" em 2026-10-04, e o id não mudou.
- `estilo_tecnica` (2026-10-04) é estado de opção, a "Técnica Atual": gera `estilo_tecnica_<id>`,
  que vale 1 para a Técnica da Expansão imbuída. As linhas dela ligam com
  `estilo_ativo && estilo_tecnica_<id>`, e a Técnica inválida não liga nada.
- `estilo_<id>`: a quantidade imbuída de uma Técnica LEGACY (faixa). O remendo de custo do Estilo
  Liberado lê `estilo_acerto`. Guia em `docs/afty-estilo-sombras.md`.
- `inspiracao_ativa` (2026-11-28, P4 do Suporte do Eclesiastes): o bônus N da Inspiração Ativa (faixa, 0 desligada), gravado pelo
  uso da Inspiração. O teto é `1 + max(0, BT - 2)`, passado pelo derive ao `resolveCombate`. Como todo estado de bancada, vale 0 fora de
  Em Combate. É o que a Inspiração Imponente (P7) deve ler.
- Os demais ids de `COMBATE_ESTADOS` viram identificadores normalizados pelo mesmo caminho. Estados
  de opção também geram uma variável para cada opção.
- Um estado `multi` gera a CONTAGEM de selecionados no nome dele mais uma booleana por opção
  (`aliados_escolhidos` e `aliados_escolhidos_protetor`).

#### Linha que depende de outra (`requerEstado` e `requerOpcao`)

`requerEstado` diz que a linha só aparece com outra ligada. Desde 2026-09-17 ela aceita companhia:
`requerOpcao` exige que o pai, um estado `multi`, tenha AQUELA opção marcada. Foi o que permitiu os
Aliados serem escolhidos antes de graduados, com uma linha só na bancada em vez de treze.

⚠ **Os dois campos são de TELA, e não de conta.** O `combateDslVars` não consulta nenhum dos dois:
uma graduação gravada continua sendo variável mesmo com o pai desmarcado. Quem precisa que o valor
dependa da escolha tem de escrever isso na PRÓPRIA EXPRESSÃO, e é o que os Aliados fazem
(`aliados_escolhidos_protetor * (...)`). Sem isso o limite de aliados por grau seria cosmético.

⚠ **Linha com valor próprio nunca some** (`estadoVisivel`, afty-combate.js). Esconder uma linha que
está produzindo número deixaria o bônus ativo e sem controle para desligá-lo, que é pior que a
linha sobrando na tela.

## Funções
- `metade(x)` — Metade de x.
- `dobro(x)` — Dobro de x.
- `teto(x)` — Arredonda pra cima.
- `piso(x)` — Arredonda pra baixo.
- `arredonda(x)` — Arredonda ao inteiro mais próximo.
- `abs(x)` — Valor absoluto.
- `min(a, b, ...)` — Menor valor.
- `max(a, b, ...)` — Maior valor.

## Operadores
- `+  -  *  /  %` — Aritmética.
- `<  >  <=  >=  ==  !=` — Comparações (resultam em verdadeiro/falso).
- `e   ou   nao` — Lógicos (também aceitam `&&`, `||`, `!`).
- `verdadeiro / falso` — Constantes booleanas (1 / 0).
- O sinal de MAIS à frente NÃO existe (`+2` não parseia, `validateExpression` diz "Expressão incompleta" e `evalNumber`
  cai no fallback 0 sem avisar). O de menos à frente existe (`-1`). Campo que o jogador escreve como bônus tira o `+`
  inicial antes de validar e gravar: o Buff de Mesa do G2 faz isso (`montarBuff`, 2026-10-20).

## Exemplos
- `metade(nd)` — Metade do ND — bom pra escalar um buff.
- `bt + 2` — Bônus de Treinamento mais 2.
- `dom >= 3` — Pré-requisito: Domínio nível 3 ou mais.
- `hp_atual < metade(hp_max)` — Verdadeiro quando estiver com menos da metade da vida.
- `max(mod_presenca, 1)` — O modificador de Presença, no mínimo 1.
- `dom >= 3 e pe_atual >= 10` — Combina dois pré-requisitos.

## ⚠ Desde 2026-08-20 o Afty tem o PRÓPRIO avaliador

Até essa data o Afty usava o `fm-dsl.js` da 2.5.2 direto. Como ele é somente-leitura,
**função ou operador novo era impossível** sem furar a regra. O autor liberou a cópia ao
desenhar os Addons, e ela vive em **`src/systems/afty/afty-dsl.js`**.

- **A 2.5.2 segue intacta** com o `fm-dsl.js` dela. As duas divergem de propósito a partir
  de agora, e melhoria daqui **não volta para lá**.
- Tudo acima neste arquivo continua valendo nos dois: tokenizer, parser, avaliador, as 8
  funções e os operadores são os mesmos, e há assert de paridade nas duas pontas.

### O que só existe do lado do Afty

**Literal de texto**, entre aspas duplas ou simples. Ele **só vale como argumento de
função**, e o validador reprova em qualquer outro lugar (`2 + "abc"` é erro, e não 2).

**`contar(marca)`** — quantas entradas da ficha carregam aquela marca. É a irmã da booleana
`tem_*`: uma pergunta se você tem, a outra conta quantas. Nasceu para a família de
homebrew *"esta habilidade fica mais forte a cada outra do mesmo arquétipo que eu tiver"*.

```
2 + contar("adaptacao") - 1     // 2, e mais 1 a cada outra além desta
contar("lutador") >= 3          // condição em cima da contagem
```

Cada entrada da ficha rende duas espécies de marca:

| Espécie | De onde vem | Exemplo |
|---|---|---|
| escrita | o campo `tags` da entrada | `contar("adaptacao")` |
| automática | a família e a especialização dona | `contar("habilidade")`, `contar("lutador")` |

Marca é normalizada igual a identificador (minúscula, sem acento), então `contar("Adaptação")`
e `contar("adaptacao")` são a mesma. Marca que ninguém tem devolve 0, e não quebra a expressão.

⚠ **No estágio MONTANTE o `contar()` devolve 0**, porque ele roda antes de Habilidades,
Talentos e Aptidões existirem. É a mesma limitação do `tem_*` naquele estágio.

✅ **Desde 2026-11-07 o efeito que lê `contar()` ou `tem_*` desce ao estágio principal**, onde a
contagem existe, igual a quem lê a bancada. Canal de vaga, pontos de Aptidão e pré-contexto seguem
presos no montante e lá a contagem vale 0. Característica de Origem ou de Clã e a opção escolhida
geram marca pelo `tags` escrito, sem marca automática de família.

---

## ⚠ No Grimório Afty o vocabulário é MUITO maior

Este arquivo espelha o `fm-dsl.js` da 2.5.2, e ele é só a base. O Afty acrescenta
a maior parte das variáveis em `buildCriaturaDslContext` (`src/systems/afty/afty-efeitos.js`):
patamar e tipo como booleanas, grau, maestria, níveis por especialização, os estados
da bancada de Simulação de Combate, uma booleana por habilidade do catálogo, uma por
perícia, e mais. Numa criatura qualquer são cerca de **660 variáveis**.

**Não existe lista escrita delas, e é de propósito.** Uma lista à mão envelheceria
calada no dia em que alguém somasse uma variável ao contexto. Quem monta a lista é
`vocabularioDsl` (`src/systems/afty/afty-dsl-vocabulario.js`), que **classifica o
contexto real** em grupos: variável nova aparece sozinha, e o que nenhuma regra
reconhece cai num grupo "Outras" em vez de sumir.

👉 **Para ver o vocabulário com o VALOR de cada variável**, use o seletor `{ }` ao lado
de qualquer campo de expressão do Motor de Automação, no criador do Afty. Ele lista as
variáveis agrupadas com o valor atual daquela criatura, busca sem acento, e clicar
insere o nome no ponto do cursor.

⚠ As famílias grandes (`tem_*`, `prof_*`) mostram só o que **não é zero**, porque são
centenas de entradas e apenas uma dúzia costuma valer algo. A busca alcança todas, e o
cabeçalho do grupo mostra quantas estão visíveis do total.

### `sempre` e `nunca`, as duas constantes (2026-08-31, só no Afty)

Não são valor de ficha nenhum, são **vocabulário**: `sempre` vale 1 e `nunca` vale 0.

Elas existem por um engano real. O campo **enquanto** do Motor de Automação tem `sempre` como
placeholder, e escrever a palavra que a própria tela mostra caía no fallback `0` — que numa condição
é justamente o valor que **desliga** o efeito. A condição óbvia era a única forma de apagar a linha.

> Autor: *"O Motor de Automação enquanto: 'sempre' não funciona, só funciona se estiver vazio. Logo
> se eu deixo vazio fica ativado sempre, se eu escrevo sempre para de funcionar."*

⚠ **O editor confere os NOMES, e não só a sintaxe.** `validateExpression(expr, knownVars)` sempre
aceitou um segundo argumento, e o editor do Motor não o passava. Nome inexistente é sintaxe
perfeita: a caixa ficava **verde**, o `evalNumber` estourava e o efeito morria calado. Hoje o
vocabulário do seletor `{ }` é o conjunto de nomes conhecidos, e um nome errado fica vermelho na
hora, com o motivo escrito embaixo.

O criador compartilha `useDslConhecidas` entre `TecnicaMotorEditor`, `MotorEfeitosEditor` e
`ExprField`. Expressão e condição usam os nomes do mesmo vocabulário mostrado no seletor.
Chamadas como `contar("eco")` ficam fora do conjunto de variáveis. Na Habilidade Única, o
contexto do item complementa o da criatura. Nos modificadores de Ação e Característica,
`vocabularioInvocacao` preserva o namespace da invocação, inclusive seus atributos, grau,
tipo e marcadores, além de `nd` e `bt` do dono e das constantes `sempre` e `nunca`.

### `escala_ataque`, a parcela de nível da Jogada de Ataque (2026-09-23, só no Afty)

Vale `0` em fichas de Eclesiastes. Nas demais edições vale `piso(nd / 1.5)` na criatura e
`piso(nd / 2)` no jogador. O `nd` da ficha continua disponível para outras fórmulas. É a mesma conta do `escalaFixa` de
`resolveTestes` (`afty-pericias.js`), que muda de régua pela divergência `escalaDosTestes`. Montada
no `afty-derive.js` e exposta em `buildCriaturaDslContext`.

Nasceu para o Espírito Incansável (Combatente 8°), cujo *"os pontos de vida temporários ganhos se
tornam o seu bônus de ataque"* era montado com `piso(nd / 1.5)` também no jogador. Um Combatente 20
com Força 16 tinha +24 de acerto na espada e ganhava 27 de PV temporário. Quem escrever uma
expressão que depende do bônus de ataque usa esta variável, e não a divisão escrita à mão: o
`acerto` em si continua fora do contexto (`VARS_ADIADAS`).

### O alvo com "ou" e o escopo `empunho:` (2026-09-23, só no Afty)

Um alvo pode listar escopos separados por `|`: `empunho:duas_maos|prop:pesada` vale para a linha que
responde a **qualquer** uma das partes, e entra **uma vez só**, por mais partes que a linha tenha.
Funciona nos leitores por escopo (`valorCanalEscopos` e `detalhesDoCanalEscopos` em `afty-efeitos.js`),
que são os das linhas de dano e de acerto, das Perícias e dos TR. Alvo sem `|` não muda nada.

Nasceu no Estilo Massivo, cujo "+1 em rolagens de dano com a arma" vale numa arma "que esteja usando
em duas mãos ou que possua a propriedade pesada". Eram duas linhas de efeito, uma por propriedade, e
as dez armas que são Pesadas **e** de Duas Mãos recebiam o bônus duas vezes.

O escopo `empunho:duas_maos` nasceu junto: ele marca a arma que está nas duas mãos agora, que é a
propriedade Duas Mãos ou a Versátil com o interruptor de duas mãos ligado. `prop:duas_maos` fala da
propriedade e não cobria a Versátil.

### O canal `semAtributoDano` (2026-09-23)

Sinalizador por fonte de dano: a linha deixa de somar o modificador de atributo. Nasceu na Postura da
Lua ("não recebem seu bônus de atributo no dano"). ⚠ Vale **só na ficha de jogador**, onde o atributo
é uma parcela da linha (dado mais modificador). Na criatura o atributo também decide quantos dados a
linha rola, e o canal é ignorado lá por decisão do autor (2026-09-23: *"Deixar como está"*). Com o
canal ativo, o hover mostra a parcela zerada com a fonte ("Força (Postura da Lua)").

### O canal `alcanceArma` (2026-09-23)

Metros a mais no alcance de uma fonte de dano (`alvo` de fonte, com os escopos de arma). Na arma corpo
a corpo ele soma ao alcance dela, e na de distância e na de arremesso soma aos **dois** alcances (curto
e longo). Entra **antes** do multiplicador, porque a Postura do Céu dobra "o alcance dos seus
ataques" e o bônus já faz parte desse alcance: um Arco Longo (30/60) com o Longo do Golpe Especial e
o Céu fica 78/138. O texto da linha usa vírgula ("1,5m").

Clientes: Extensão do Corpo e Sincronia Perfeita (`cat:corpo`, 1,5 cada) e o Longo do Golpe Especial
(`cat:corpo` 1,5 e `cat:distancia|cat:arremesso` 9). O Ataque Básico não é arma e não recebe os três.
Quem lê é o `alcanceDe` do `resolveDano` (`afty-pericias.js`).

Desde 2026-10-03, por decisão do autor nos dois sistemas, Alcance Corpo a Corpo do Auxiliar,
Ataque Circular (Manobras Finalizadoras do Lutador) e Articulações Extensas (Maldição Era de Ouro)
miram `basico|cat:corpo`. Não alteram Feitiços nem o Espaço/Alcance derivado do Tamanho.
O Circular soma 3 m somente com a manobra ligada e Empolgação pelo menos 5. Articulações Extensas
soma 1,5 m permanente. Alcance a Distância do Auxiliar mira `cat:distancia|cat:arremesso`.

O tradutor `efeitosDaTabelaDoAuxiliar` em `afty-combate-conjurador.js` emite as linhas de alcance
e mantém o pool exclusivo dos Auxiliares. O `alcanceDe` já lê o canal no Ataque Básico e agora
devolve `alcance.partes`, com base, Estendida, nomes das fontes do Motor (incluindo suplantados)
e multiplicador. A Ficha usa essas partes no hover do alcance, por `NumeroComFontes`.

### O escopo `treinada` (2026-09-23)

`escoposDaArma` marca com `treinada` a arma com que a ficha é treinada (o mesmo `treinada` que decide
se a jogada soma o Bônus de Treinamento). Nasceu no Golpes Potentes: *"Sempre que você estiver usando
uma arma com a qual você seja treinado"*. Importa desde que, no jogador, só a Classe inicial treina
equipamento (divergência `treinoDaClasseInicial`): um Suporte que multiclassa para Combatente segue
sem treino na Espada Longa, e o Golpes Potentes não pega nela.

### O canal `preparoTemporario` (2026-09-23)

Sem alvo. É o valor da casca de Pontos de Preparo temporários que a sessão TOPA no começo de cada
rodada (e no começo do combate), e não soma no máximo. Nasceu na Postura do Céu (*"você recebe 2
pontos de preparo temporários no começo de todo turno"*), e topa em vez de acumular por decisão do
autor. A casca é gasta antes do Preparo corrente e some no descanso (`ficha-sessao.js`).

### O contador de usos de Habilidade (`usos`, 2026-09-24)

Não é canal: é um campo da entrada de Habilidade no catálogo, `usos: { expr, recarga }`. O `expr` é
DSL avaliada no contexto final (lê atributo fechado, `maestria`, `nd`), e a `recarga` é `"curto"`,
`"longo"` ou `"descanso"` (quando o texto diz "curto ou longo" ou não diz). O validador do catálogo
recusa `expr` que não avalia e recarga fora da lista.

O derive devolve `usosHabilidades` (`{ [id]: { max, recarga } }`), a linha da Habilidade na Ficha
mostra "Usos restantes/máximo" com o menos gastando e o mais devolvendo, e a sessão guarda os
GASTOS sob `usos["hab:<id>"]`: subir de nível aumenta o máximo e os usos novos já nascem livres. O
Descansar zera tudo, porque o botão é um só (D3). A `recarga` fica gravada como dado para o dia em
que os dois descansos se separarem.

Hoje só as seis do Combatente declaram o campo (decisão do autor, 2026-09-23): Assumir Postura,
Indomável, Revigorar, Marcar Inimigo, Surto de Ação e Potência Antes de Cair. As outras classes
estão listadas em `docs/a-fazer.md`.

### O canal `proficienciaTRCasoJa` (2026-09-26)

O "Caso já seja" de Teste de Resistência, com alvo de TR e valor igual à faixa (1 Treinado, 2
Mestre). Nasceu no Treino de Testes de Resistência (`addons/treino-testes-de-resistencia.json`):
*"Você se torna treinado no TR escolhido. Caso já fosse treinado, recebe +1"*, e *"Você se torna
mestre [...] Caso já fosse mestre, recebe +2"*.

- **Cada efeito é lido sozinho** pelo `resolveTestes`, e não pela soma do canal. A 1ª e a 2ª etapa
  do mesmo treino dão 1 e 2, e somadas virariam outra coisa.
- **Cada um é comparado com as OUTRAS fontes do TR**: o pacote da Classe (com o Teste de
  Resistência Mestre), o `proficienciaTR` do Motor e, na criatura, a marcação da aba. Quando elas já
  dão aquela faixa, o efeito vira o mesmo número no teste (+1 no Treinado, +2 no Mestre), com o nome
  da fonte no hover. Senão, ele concede a faixa.
- ⚠ **No jogador a marcação à mão NÃO conta como outra fonte** (a divergência `trForaDoOrcamento`,
  "NÃO PODE SER ESCOLHIDO DE FORMA LIVRE"). Sem isso, marcar à mão por cima do treino daria o +1 de
  graça. Na criatura ela conta, e é paga: o canal nunca credita no orçamento, como o `semCredito` do
  Treino de Perícia. ⚠ O Addon `tr-no-limite-de-pericias` (verbo `regrasAfty.trNoLimiteDePericias`,
  2026-10-25) desfaz a divergência no jogador, e a marcação à mão passa a contar e a ser paga, como na
  criatura.
- Ele é fonte para o aviso de TR marcado à mão (`semFonte`), mesmo quando virou número.

⚠ **O `proficienciaTR` comum SOMA as concessões** (duas de Treinado dão Mestre), e o `prof_tr_*` do
DSL lê a marcação à mão e, no jogador, a faixa da Classe (desde 2026-10-03, a maior das duas), mas
não as concessões do Motor. Por isso o "caso já seja" de TR que soma no teste não coube numa
expressão com `prof_tr_*`. A Força Imparável e a Resiliência Melhorada seguem nele (`1 +
(prof_tr_<tr> >= 1)`, com `semCredito`) e passaram a enxergar o TR da Classe no jogador.

### Revisão do Motor de 2026-10-07 (lotes M01, M02, M04, CMB-02)

- **Número com um ponto só.** `1.2.3` é erro de sintaxe ("Número malformado"), e não 1.2. Até aqui
  o tokenizer jogava o resto fora calado, o editor aprovava e a ficha calculava outro número.
- **Valor não finito no contexto é erro.** Uma variável `Infinity` cai no fallback, inclusive numa
  comparação (`x > 1` não vira 1) e no `evalBoolean`, que agora confere o resultado como o
  `evalNumber` sempre conferiu. O `NaN` continua sendo zero.
- **`opt_` normalizado.** A escolha de uma Aptidão vira `opt_<id normalizado>_<valor normalizado>`:
  a Aptidão `foco` do pacote `mesa-x` com a opção `eco` é `opt_mesa_x_foco_eco`. O id do livro já é
  snake_case e sai igual (`opt_mal_superioridade_fisica_atletismo`).
- **Dois ids que viram a mesma variável são relatados** pelo `aplicarAddons` como problema
  `(variáveis da DSL)`, sem recusar o pacote. `ab-cd:ef` e `ab:cd_ef` viram `ab_cd_ef`, e um pacote
  chamado `lut` com a entrada `corpo_treinado` colide com o `lut_corpo_treinado` do livro.
- **Alvo obrigatório.** `dadosTR`, `dadosPericia`, `dadosNomeados`, `dadosAtaque` e `peTemporario`
  declaram `alvoObrigatorio`: o alvo É o dado ou o gatilho, e "todos" faria o número cair em todo
  tamanho de dado. O editor visual não oferece "todos" neles e escolhe o primeiro alvo ao trocar de
  canal.
- **O editor visual alcança os cinco tipos que eram só de addon**: `tipoDano` (os 15 tipos),
  `dadoNomeado` (`d3` a `d12`), `periciaDado` (dois seletores, perícia e dado, gravando
  `percepcao:d4`), `gatilho` (Uma Vez no Combate ou Toda Rodada) e `custo` (os cinco gastos, mais
  "todos"). Funcionamento Básico e Habilidade Única de item usam o mesmo vocabulário.
- **Canal `vantagemAtaque`** (grupo Ataque e Dano, alvo de fonte de dano): positivo dá vantagem e
  negativo dá desvantagem na jogada de ataque da LINHA (arma ou Ataque Básico). Não acumulam, e uma
  de cada se anulam (Livro, página 282). A rolagem combina o sinal do Motor com o modo escolhido à mão
  e com a desvantagem da arma (`modoCombinado`), na Ficha e no Encontro. O Preciso do Golpe Especial
  é o primeiro cliente. O Feitiço com jogada de ataque rola por outro caminho e não lê o canal ainda.
- **Escopo `feitico:resolucao:<ataque|tr>`** na linha de dano de Feitiço: diz se ele tem jogada de
  ataque. Atroz e Penetrante miram `arma|basico|feitico:resolucao:ataque`.

## A LINHA PODE CAIR NA INVOCAÇÃO (`escopo`, 2026-09-15)

Uma linha do Motor escrita pelo jogador vale, por padrão, na CRIATURA. Com `escopo: "invocacao"`
ela passa a valer nas invocações dela, e aí ela lê **outro espaço de canais**: `INV_EFEITO_CANAIS`
(`src/systems/afty/afty-invocacoes.js`), que tem PV, Defesa, Acerto, TR, Perícia, atributo, limite
de atributo, orçamento de Ações e custo em PE, todos no sentido do shikigami.

Vale nas quatro fontes que o jogador escreve à mão, e em qualquer Addon que use o mesmo formato:
Técnica (Funcionamento Básico principal), Funcionamentos adicionais, Feitiço Passivo e buff de mesa
da Ficha Final. Quem colhe é `efeitosInvocacaoEscritos`.

⚠ **Os dois espaços repetem nomes de canal com sentidos diferentes.** `pv` na criatura é o PV do
personagem e `pv` na invocação é o do shikigami. Por isso a marca obriga um descarte do outro lado:
`efeitosDeLinhas`, `efeitosDosPassivos` e `efeitosDaSessao` (`afty-efeitos.js`) ignoram a linha
marcada. Sem esse descarte a linha contaria nos dois lugares, e o PV do personagem cresceria calado.

A mira tem duas camadas, as mesmas das Linhas de Treinamento:

| Campo | O que faz | Sem ele |
|---|---|---|
| `invocacaoAlvo` | o id de UMA invocação | vale para todas |
| `acaoAlvo` | o id de UMA Ação dentro dela | vale para todas as Ações |

⚠ **`acaoAlvo` só entrega em sete canais**, os que o `resolveAcao` busca no balde `porAcao`:
`danoNivel`, `danoBonus`, `curaNivel`, `curaBonus`, `ataqueDanoAdicional`, `acerto` e `cd`. Em
qualquer outro o balde nunca é consultado e o efeito sumiria sem erro. A lista é `CANAIS_POR_ACAO`,
declarada ao lado do `daAcao` que a consome, e ela vale em três pontos: a tela esconde o seletor de
Ação fora dela, o editor não grava a mira, e o coletor descarta a que chegar assim mesmo, deixando a
linha valer para a invocação inteira.

Detalhe completo em `docs/afty-invocacoes.md`. Assert: `asserts/t-invocacao-escrita.mjs`.

### As variáveis de invocação e de mesa (2026-10-01)

A atualização de Controlador e Invocações acrescentou estas, com o motivo de cada uma em
`docs/afty-invocacoes.md`:

| Variável | Onde | O que vale |
|---|---|---|
| `tipo_shikigami_puro`, `tipo_tecnica`, `tipo_maldicao`, `tipo_marionete`, `tipo_corpo` | contexto da invocação | 1 no tipo dela, um sinal por tipo. Código oficial novo usa só estes |
| `tipo_shikigami` | contexto da invocação | ⚠ LEGACY (DA-05): liga no Shikigami e na Maldição, o sentido antigo. Fica para addon antigo que o escreveu, e código novo não o lê |
| `marc_concentrar_poder` | contexto da invocação | a marca, e, na mesa, só com UMA invocação no total em campo (DA-15, condição `unicaEmCampo` do marcador). No criador segue acesa |
| `em_campo`, `em_composto` | contexto da invocação (CL3) | 1 quando a invocação está em campo, ou dentro de uma Horda, Quimera, Mecha ou grupo de núcleos que está. `em_composto` é o segundo caso. Na mesa lê a sessão deste dono pelo id dela. No criador (sem sessão) `em_campo` vale 1, o mesmo critério dos marcadores com condição de mesa |
| `pv_atual`, `pv_percentual` | contexto da invocação (CL3) | o PV corrente da sessão e a porcentagem do máximo, com piso. PV cheio quando a sessão ainda não o tocou. No criador, cheio e 100 |
| `forma_arma`, `forma_armadura` | contexto da invocação (CL3) | 1 na Forma ligada. São excludentes. No criador valem 0 |
| `auxilios_ligados`, `em_tarefa`, `rodadas_em_campo` | contexto da invocação (CL3) | quantos auxílios sustentados estão ligados, se a Bem Treinada está em tarefa e as rodadas de combate desde que entrou. No criador valem 0 |
| `invocacoes_em_campo` | contexto da criatura | quantas invocações ocupam vaga em campo agora (a Horda, a Quimera e o Corpo de Múltiplos Núcleos contam 1, o Mecha 2). Só existe com mesa: no criador vale 0. É o número do Controle Sintonizado |

## Notas
- Identificadores são normalizados (minúsculas, sem acento): `Constituição` e `constituicao` são a mesma variável.
- As expressões leem os valores **base** (sem os próprios buffs) + os recursos atuais — então um efeito que modifica Defesa não lê a Defesa já modificada (evita laço).
- Em caso de erro na expressão, o valor cai no fallback (valor fixo do efeito, ou pré-requisito tratado como atendido), sem quebrar o app.
- Os canais são consumidores do resultado da DSL, não parte da linguagem. A integração de Domínio
  usa `movimentoMult` para multiplicar o movimento final, `custoPE` como redução de custo,
  `removeResistencia` como sinalizador por fonte de dano e `nivelAptidao` com `limiteAptidao` para o
  bônus que pode passar do teto normal.
- Dois canais de PV e Passivas (2026-09-18), liberados pela primitiva `pvEPassivas` (`permite:
  ["pvEPassivas"]` no Addon): `hpMult` multiplica o PV FINAL, depois da Integridade da Alma e do
  Patamar (o valor é o multiplicador, `2` dobra; as fontes somam entre si e o total tem piso de 1,
  igual ao `movimentoMult`; desde 2026-11-29 a fonte negativa corta a fração do PV, ver "`hpMult` negativo"), e `passivaSemCusto` é um sinalizador que isenta TODA Passiva do PE
  Máximo. Sem a primitiva os dois somem do seletor de canal, mas continuam valendo no motor.

## Bloodfeast (2026-10-01)

Primitiva optativa `bloodfeast` (o registro tem 23, com a `heranca` do mesmo dia). O pacote retém `bloodfeast.passivas`
(id, nome, descrição, nível e custoPV). O gate lê exclusivamente creature.addons.
Escolhas ficam em creature.bloodfeast, recursos em sessao.bloodfeast, nunca no
catálogo global. Bleed pode atingir uma sessão sem addon, sem conceder poderes.
Os efeitos usam os canais nativos de vulnerabilidade, resistência, imunidade,
RD e bônus. Conjuração consome nível vezes BT, saldo parcial é consumido e
insuficiência aplica Bleed igual ao nível. Consumo de pelo menos BT gera uma
carga de Hardblood por evento. Melhorias compartilham teto BT e saldo disponível.
`bloodfeastBase` preserva rolagens/CD antes de melhorias, impedindo acumulação
entre conjurações. A arma optativa aceita atributoAtaque e usarDadoArma,
resolvidos por linha de dano, sem mudar a política global do sistema.

## Rerrolagem de cura no Afty (2026-10-12)

O canal `rerrolaCuraContinua`, com valor positivo, repete a rerrolagem até o
dado superar o limite resolvido por `rerrolaCura`. Sem limite não faz nada.
O alvo opcional restringe a fonte de cura. O limite deve ser menor que as
faces do dado; configuração impossível é rejeitada antes do sorteio.
Todas as tentativas ficam no histórico. Contrato e modelos em
[afty-cura-feiticos.md](afty-cura-feiticos.md).

O canal `rerrolaCura` recebe o maior resultado de dado que deve rolar novamente.
`expr: "2"` rerrola 1 e 2, uma única vez por dado, mantendo o melhor resultado.
Sem alvo vale para todas as curas do usuário. Com alvo, usa um id de fonte de
cura. Entre fontes vale o maior limite, sem somar. Cura Aperfeiçoada do Suporte
emite esse canal sem alvo. O canal aparece no editor de efeitos no grupo Cura.

Ficha Final e Encontro aplicam a regra nas curas do usuário e nos Feitiços de
cura. Rolagens de PV Temporário e curas feitas por invocações conservam suas
próprias regras. O bônus por dado não conta a tentativa adicional como outro
dado de cura. O histórico conserva as duas tentativas e risca a descartada.

## Ciclo de Adaptação do Mahoraga em Eclesiastes (2026-12-05)

O mesmo verbo `adaptacao` usa a edição da ficha para escolher o cálculo da
Mecânica. Os Auxiliares de Eclesiastes entram nos canais `bonusAcerto` e
`ignoraRD` com a família de Feitiço Auxiliar Passivo ou Ativo. A Liberação
Máxima reforça os mesmos canais dentro dos tetos. Nas concessões da roda, as
faixas de Combatente usam o nível-base do poder no contexto particular do
efeito. As condições e os gatilhos nativos continuam sendo avaliados.
O ND Adaptativo do Lia limita a concessão e alimenta os cálculos de ND e BT
da sessão. Para efeitos que leem o nível da Especialização concedida, o DSL
recebe o nível-base do próprio poder. A prioridade usa a duração e os gatilhos dos efeitos de
Acerto. O veto de aquisição acompanha os pré-requisitos obrigatórios de habilidade.
As fórmulas estão em [Ciclo de Adaptação](afty-formulas-base.md#ciclo-de-adaptação-do-mahoraga-em-eclesiastes).

O mesmo pacote Lia usa `curaPorDado` nas fontes nativas de cura e
`curaFeiticoPorDado` nas rolagens de cura dos Feitiços. O segundo exige Energia
Reversa para alcançar cura de Vida em Eclesiastes. Cura Perfeita usa o mesmo
grupo não cumulativo da origem, com valor 2, e concede `nivelAptidao` para `er`. Os Estágios e a
conjuração de Forçar Giro são operações da sessão de combate.

Na Lia, uma adaptação guardada é um Passivo de Eclesiastes identificado por
`adaptacaoDaRoda`. Seus efeitos de Especialização usam `nivel_<classe>` e
`esc_<classe>` no contexto particular da habilidade. As faixas de Combatente
usam a mesma regra de faixa, calculada para esse nível. A compra entra nas
aquisições de Feitiços mesmo quando o Passivo só guarda texto narrativo.
O ganho temporário é vinculado pelo UID da concessão. Se o mesmo poder for
guardado, a memória e suas escolhas ocupam seu lugar no agregado de efeitos.
Uma Narrativa que tenha um Passivo configurado usa os canais, o orçamento e o
interruptor nativos de Eclesiastes. Ao guardar a Narrativa, seu Passivo mantém
a mesma identidade e substitui o que estava na sessão.

## Grande Roda do Dharma (2026-10-07)

A primitiva optativa `rodaDharma` usa `opcoes.dharma` no derive, sem criar
variáveis DSL nem alterar o Ciclo de Adaptação existente. `efeitosDharma`
emite os canais nativos com fonte nomeada por adaptação e alvo.

- Ataque, contra o alvo selecionado: giro 2, `bonusAcerto = 2 * bt` e
  `ignoraTodaRD`. Giro 4, `removeResistencia`. Giro 6, `ignoraImunidade` e
  `dadosDano = 2`.
- Existência no giro 6, contra o mesmo alvo: mais `dadosDano = 2`.
- Defesa por tipo: giro 2, `rdTipo = bt`. Giro 4,
  `resistenciaDano`. Giro 6, `imunidadeDano` substitui a resistência da roda.
- Geral, somente no fenômeno recebido selecionado: giro 2, `rdGeral = 2 * bt`
  e `rdAlma = 2 * bt`, cobrindo os caminhos separados do motor. Giro 6,
  `imunidadeDano` nos tipos conhecidos, restrita por essa seleção de contexto.

As fontes não usam exclusividade: Geral e Defesa somam suas RDs, e Ataque e
Existência somam quatro dados. Seletores sem alvo não concedem efeitos globais.
Sem addon ou fora de `rulesVersion: afty`, estado salvo fica inerte.
Curas, contadores e anotações pertencem à sessão, não ao avaliador DSL.

Confirmações do autor em 2026-10-07: dois giros por fenômeno por rodada,
registro dos gatilhos pelo narrador, +4 dados de Ataque e Existência e
acúmulo das RDs de Geral e Defesa. A confirmação final definiu Geral
como dobro do BT e Defesa como BT. Somam `3 * bt`, ou 18 com BT 6.
Essa decisão substitui os valores de RD do texto original preservado.

## Integridade como alvo de treino (2026-10-25)

Uma linha repetível com `alvoTipo: "tr"` e `incluiIntegridade: true`
oferece os cinco TR no seletor de Interlúdios. Sem a opção, preserva os
quatro TR anteriores. O Treino de TR 1.1.0 usa essa opção por pedido do
autor. Os canais existentes `proficienciaTRCasoJa` e `proficienciaTR`
já resolvem Integridade, sem fórmula ou variável nova. A concessão e os
bônus condicionais seguem as mesmas etapas dos demais TR em Afty e Player.

## Metadados de treino: Reavaliação (2026-10-08)

O addon `addons/reavaliacao.json` usa os canais existentes `bonusPericia`
(alvo `percepcao`, expressão `1`) e `movimento` (expressão `3`). Não há
variáveis ou canais novos no DSL. As regras de mesa não são efeitos numéricos.

`etapas[].concedeHabilidades` é uma lista de ids de Habilidades de
Especialização concedidas gratuitamente ao adquirir a etapa. É resolvida
antes da lista de Habilidades no derive, separada dos efeitos do Motor,
pois um canal chegaria depois da resolução da lista. Usa namespace local
para habilidades do próprio pacote e mantém ids raw, como `sup_analise_profunda`.
Desfazer a etapa ou remover o addon desfaz a concessão.

O requisito `{ "tipo": "atencao", "valor": 85 }` bloqueia aquisição da
etapa no criador quando Atenção final não alcança o valor. Para linhas que
aparecem na ficha (todas, salvo `exibirNaFicha: false`), o requisito em `completo.requisito` controla a
disponibilidade do texto do Completo na ficha e seu destaque no criador.
O Completo de Reavaliação não tem efeitos numéricos, exige etapa 4 e Atenção
100, sem custo adicional. Não há recuperação automática para os usos de BT
nem pagamento automático do ataque coordenado, conforme decisão do autor.

## Treino de caçada (2026-10-08)

Usa canais existentes `pe` (+2 Estamina, confirmação do autor), `bonusPericia`
(+2 Percepção e +3 Acrobacia) e `vagasTalento` (+1 no Completo). Não há
canal nem variável DSL nova. A vaga de Talento é exclusiva e não compra
Habilidade de Especialização.

Troca de atributo não é efeito numérico: `trocaAtributoPericia` aceita
`{ etapa: 2, pericia: "percepcao", atributo: "destreza" }` para uma troca
fixa, mantendo suporte às escolhas `periciaAlvo` e `atributoAlvo` anteriores.
O atributo resultante entra no cálculo normal da perícia e de Atenção.

Requisitos de proficiência por etapa passam pelo avaliador compartilhado
`avaliarRequisitoDeTreino` e leem o mapa resolvido `periciaProf`. Isso permite
exigir Mestre em Intuição e Treinado em Percepção, incluindo concessões do
Motor, junto de `{ tipo: "nd", valor: 13 }`. O criador fornece o contexto
resolvido. O comportamento de aquisição segue o restante dos Treinamentos,
sem recalcular a validade de progresso já adquirido a cada derivação.

## Treino de escudos (2026-10-08)

Sem canal novo. Efeitos condicionais do Treinamento declaram
`requerEquipamento: "escudo"`; o emissor só entrega a linha ao Motor se
há um escudo equipado e válido nas entradas resolvidas. Usa `defesa`,
`bonusTR` (alvo `fortitude`) e `rdFisico` (4). Esta última é independente
da RD do escudo, preservando o significado de `rd_escudo` para Habilidades.

A extensão do Completo emite `rdTipo` por tipo escolhido, limitada por
`piso(metade(bt))`, sem Etéreos, Alma, Energia Reversa nem tipos já físicos.
Valor é RD base do escudo + grau calculado + encantamentos `rdEscudo`.
Ignora RD Física de outras fontes e não duplica a RD Geral do escudo da
criatura, que já cobre os tipos permitidos. Tudo desliga com o escudo guardado.

Encantamento adicional segue o resolvedor normal da Ferramenta, incluindo
grau para cálculo e pré-requisitos. `encantamentosAdicionaisDeTreino` produz
a lista por tipo de equipamento, sem escrever na ficha, e `imutavel` trava
a escolha persistida. Escudo comum não recebe Ferramenta automaticamente.
`escolhaTreino` confere preenchimento prévio para adquirir a etapa 4.
Seletores usam pools de catálogo, inclusive tipos de dano trazidos por addons
nas categorias permitidas. Referência completa em `docs/afty-addons.md`.

## Técnica Máxima e Expansão de Domínio (2026-10-08)

Guia da área: `docs/afty-tecnica-maxima-dominio.md`.

- Variável `nivel_feitico_max`: o nível de Feitiço que a ficha já acessa (0 a 5), o mesmo
  `nivelMaxFeitico` que decide a escala da Técnica Máxima. O Talento Manual de Técnica usa
  `quando: "nivel_feitico_max >= 5"`.
- Canal `vagasTecnicaMaxima` (Orçamentos): vagas EXCLUSIVAS de Técnica Máxima. A Aptidão
  `tecnica_maxima` dá 1. É por ele que um Addon concede uma Técnica Máxima: o modelo `nivel: "max"`
  sozinho não concede nada.
- Canal `recargaTecnicaMaxima` (Vitalidade e Recursos): soma à recarga em rodadas. Negativo
  reduz (o Manual de Técnica escreve `-1`). A recarga nunca fica abaixo de 0.
- Canal `cdFeitico` (Ataque e Dano): CD só dos Feitiços. O `cd` continua sendo a CD única
  (Feitiços e Aptidões). É onde a Amplificação de Técnica da Expansão escreve (DA-13).
- O `custoPE` ganhou o escopo `dominio` no custo da Expansão. Uma linha só de `feitico` não
  alcança a Expansão, e uma sem alvo (o Condenado) alcança.
- O Efeito Especial de uma Expansão pode trazer linhas de Motor (`efeitos[].motor`), com a
  mesma forma `{ canal, expr, alvo? }`, ligadas só com a Expansão no ar. Ficam de fora os
  canais de Orçamentos, de Barreira e Domínio, e `nivelAptidao` e `limiteAptidao`
  (`canalPermitidoEmExpansao`).

## Deslocamento de Voo (2026-10-09)

- Canal `voo` (Movimento e Percepção), em metros, aceita 1,5. Zero é não voar, e a Ficha e o
  Preview só mostram a linha Voo quando há fonte. Nasceu com o addon Herdeiro Celeste
  (`addons/herdeiro-celeste.json`, Passos Celeste: `1.5 * bt`).
- O voo passa pelo `movimentoMult` e pelas condições do movimento (Lento e Enredado pela
  metade, Sofrendo -3, Imóvel zero), e o Caído o zera (regra `vooZero` em
  `CONDICAO_EFEITOS`). O hover (`partes.voo`) mostra as três camadas, como o do movimento.
- O multiplicador valer no voo é leitura de "Seu movimento dobra" da Expansão, registrada em
  `docs/a-fazer.md`.

## A arma escolhida pela origem e o treino na arma (2026-10-09)

- Canal `treinoArmaCasoJa` (Ataque e Dano, alvo de arma): a arma passa a somar o Bônus de
  Treinamento, e se ela já somava, o valor da expressão entra no Acerto e no Dano dela. O derive o
  converte em treino (jogador) ou em `acertoArma` e `danoBonus` com o nome da fonte, antes do dano.
- Alvo `@<id>` em efeito de origem: vira a arma que a ficha marcou em `armasDaOrigem[<id>]`
  (declarada por `armaEscolhida` numa característica ou opção). Sem arma marcada, a linha sai.
- Exemplo, o Grão Mestre em Arma do Não-Feiticeiro:
  `{ "canal": "treinoArmaCasoJa", "alvo": "@arma_masterizada", "expr": "piso(bt / 2)" }`.
- Os campos de origem que não são canal (`semEnergia`, `nivelMaximo`, `tetoNivelFeitico`,
  `concedeHabilidades`) estão em `docs/afty-addons.md`.

## Pacote Stark: PE Máximo por estado, escudo e treino com condição (2026-10-11)

- Canal `peMult` (Recursos): multiplica o PE Máximo depois de todas as fontes, junto do
  multiplicador dos Votos. As fontes MULTIPLICAM entre si, e aceita valor abaixo de 1. Nasceu com
  o Voto O Covarde (`addons/stark.json`): `0.6` com o estado Apavorado e `1.4` com Superou o Medo,
  cada um com `quando` no estado do pacote. O hover do PE mostra cada multiplicador com o nome.
- Canal `rdEscudo` (Defesas): soma na RD do escudo EQUIPADO, que é RD Geral na criatura e RD
  Física no jogador (a divergência `rdEscudoFisico`). Sem escudo na mão não vale. Era só
  pseudo-canal de encantamento, e agora é canal do Motor com o mesmo sentido.
- Variável `escudo_equipado`: 1 com um escudo equipado, 0 sem. Existe no contexto principal e no
  do montante, porque o Treino de Escudo a lê numa etapa.
- Etapa de treino com `{ canal, expr }`: o `quando` e a `duracao` agora passam (antes caíam no
  conversor, e a etapa valia sempre). Quem lê a bancada desce ao estágio principal pelo
  `separarEfeitosDeBancada`, como qualquer efeito de montante.

- Canal `ignoraRequisitoTrilha` (Orçamentos, alvo trilha, 2026-10-11): acima de zero, o requisito de
  Nível de Aptidão daquela trilha deixa de travar as Aptidões de OUTRAS trilhas. A da própria trilha
  continua pedindo o nível. O requisito dispensado aparece com o chip de sempre, e o hover diz quem o
  dispensou (`derived.requisitoTrilhaDispensado`). Nasceu com o Instinto Corrompido do pacote Stark 1.1.0.

## Pacote Vampiro da Máscara de Pedra: estoque manual, nome do número e escolha de origem (2026-10-12)

- Variável `opcao_<id>`: 1 quando a opção foi escolhida numa escolha de ORIGEM ou de clã, 0 em
  toda outra opção que a origem oferece (declaradas a zero, como os `tem_*`). O id passa pelo
  `normalizarVariavel`, então `pacote-x:op_y` vira `opcao_pacote_x_op_y`. Existe no montante e no
  contexto principal, e é o que deixa um efeito da origem ser DESLIGADO por outra escolha: a
  Vulnerabilidade à Luz do Vampiro cai com `!(opcao_vmp_ignora_luz && <doses> >= 100)`.
- `tem_<id>` passou a valer também para as Características Amaldiçoadas escolhidas. A Regeneração
  Vampírica Aprimorada soma +10 na cura de uma característica da origem por ele.
- `usos.recarga: "manual"` (em Habilidade, Talento, característica de origem, opção e
  Característica Amaldiçoada): o contador que NADA devolve sozinho, nem o Descansar. A chave da
  sessão leva o prefixo `manual:`, e o mais do contador é quem anota a recarga. É o estoque de Doses.
- `usos.rotulo`: o nome do contador na Ficha ("Doses" no lugar de "Usos").
- `resultados[].textos`: uma lista de nomes, e o número vira o índice dela, aparado nas pontas. A
  Ficha mostra "Patente: Conde" em vez de "Patente: 3", e o `valor` segue no derivado.
- As Características Amaldiçoadas aceitam `usos` e `resultados`, como a característica de origem
  (a chave é `caracteristicaAmaldicoada:<id>`).
- Campo de origem `rotuloCaracteristicasAmaldicoadas`: o nome do pool na aba do criador, no cartão e
  no grupo da Ficha. As vagas do pool passaram a mostrar as fontes no hover
  (`derived.caracteristicasAmaldicoadas.partes`).


## Integração dos treinos de escudo (2026-10-12)

Vagas livres de encantamento de escudo e encantamentos concedidos por treino
coexistem. A vaga livre entra no limite e desconta da redução de grau da
criatura. O encantamento concedido mantém sua vaga adicional e não é
inserido novamente quando já consta no equipamento. O jogador mantém
a regra de não reduzir grau. Teste: asserts/t-integracao-treinos-escudo.mjs.

## Compatibilidade da integração do GitHub (2026-10-12)

O canal `custoPE` é avaliado uma vez no agregado final pelo filtro `ehEstagio2`.
Sua leitura antecipada no passe pós-Aptidão continua atendendo o Domínio Simples.
Não se soma uma segunda avaliação do canal ao agregado, pois duplicaria a redução
da Expansão nos Feitiços e na Técnica Máxima.

O `blocoExclusivo` preserva a soma de Técnicas de Estilo recebida do remoto.
Entre estágios, as parcelas do bloco vencedor representam somente o ganho adicional,
mantendo o valor integral em `declarado` quando diferente. Bônus e penalidades usam
grupos separados. Regressões em `asserts/t-revisao-m02.mjs` cobrem os dois sinais.

## Ações declaradas por addon (2026-10-13)

O campo opcional `acoesMotor` é uma lista de descritores, sem JavaScript.
Cada descritor tem `id`, `nome`, `descricao` e `tipo`: `contador`,
`estado`, `disparo` ou `passivo`. O motor lê somente o pacote instalado
na própria ficha e somente `rulesVersion` afty ou player.

- `contador` exige `max` inteiro positivo. O estado de combate é
  `acaoAddon:<pacoteId>:<acaoId>`, aparado entre zero e o máximo.
  Nos `efeitos`, o token inteiro `cargas` recebe esse valor antes da DSL.
- `estado` mantém uma ativação até desligar ou encerrar o combate.
  `custoPE` paga na ativação pelos pagadores normais, com PE temporário primeiro.
  `sustentacaoPV` oferece pagamento manual da manutenção pelo botão.
- `disparo` exige `armaId`. `feiticoId` vincula a uma Máxima existente,
  usando disponibilidade, custo e recarga oficiais. `consomeUso` pode consumir
  uma Habilidade existente. A ativação exige arma equipada e recursos disponíveis.
- `dados` recebe `dados`, `faces`, `tipo` e `momento` (`durante` ou
  `apos`). O grupo após ataque não multiplica no crítico. Os grupos entram
  nos auxiliares da linha indicada, sem modificar a arma base.
- `efeitos` usa os canais normais e passa pelo validador de canal e DSL.
  As fontes preservam o nome da ação no hover. `passivo` emite esses efeitos
  sem exigir ativação. `quando` continua decidindo sua incidência.
- A rolagem de dano carrega `consomeAcoesAddon` e encerra o bônus de disparo
  somente após gerar uma rolagem. Concluir disparo atende erro, rolagem externa
  ou cancelamento, sem reembolso. Próxima rodada também encerra tiros pendentes.
  Contadores persistem entre rodadas. Encerrar combate e descansar zeram ações.
- O controle ligado a uma Máxima substitui o botão nativo daquela linha,
  para evitar pagamento duplicado. Os demais controles de arma, cura, ritual
  e registros de rolagem recebidos da main foram preservados.

O canal `alcanceArmaMult`, alvo fonte de dano, multiplica os alcances curto
e longo depois dos bônus em metros. Fontes ativas positivas multiplicam entre
si, sem contar fontes suplantadas. O contexto nativo de postura continua
aplicado uma vez. `permite: ["alcanceArmaMult"]` abre o canal nos seletores,
sem alterar a conta por si só. O canal já gravado permanece visível.
Há 27 primitivas em `PRIMITIVAS`.

As ações não criam saldo geral de Ação Padrão, Bônus ou Ataques Extras.
Efeitos sobre alvos, exaustão e encerramento de transformação permanecem no
texto quando o pacote não declara automação para eles. Exemplo real:
`addons/ciel-lucielus.json`, uso e limitações em `docs/ciel-lucielus.md`.
\n

## Feitiço vinculado e contadores de sessão (2026-10-16)

Vieram com o Golem de Sangue 1.1.0. Detalhes do pacote em `docs/afty-addons.md`.

- Variável `<pacote>_<id>_ligado` para cada `feiticosVinculados` do pacote: 1 quando o Feitiço que
  a ficha apontou está no ar em combate (o `feiticoLigado_<id>` da Duradoura e da Cena, ou uma vaga
  `sustentacaoFeitico<n>`), 0 fora de combate ou com o vínculo vazio. O Golem usa
  `golem_de_sangue_frenesi_ligado` no `quando` do Hemólito e das amarras.
- Canal `nivelFeitico`: níveis a mais em CADA efeito do Feitiço, mesmo acima do acesso, até o
  Máximo (a quantidade de efeitos segue o nível escrito). Canal
  `rodadasFeitico`: rodadas a mais na Duradoura. Os dois aceitam o alvo `vinculo:<id>` (o Feitiço do
  vínculo) ou o id de um Feitiço, e sem alvo valem para todos. São lidos depois do montante, então um
  Voto pode dá-los. Hoje só a Transformação lê os dois.
- `regrasAfty.energiaEmVida` e os `contadoresSessao` não são DSL: o primeiro é regra numérica do
  pacote, e os contadores são números de mesa que nenhuma expressão lê.
# Integração do guia de Fundamentos (2026-11-08)

`core.fundamentoGuia.escolhas` é compilado por `resolverFundamentoGuia` e
acrescentado à fonte principal em `efeitosDaTecnica`. Usa os canais nativos
de perícia, RD por tipo, movimento, dano fixo, acerto, CD de Feitiço, TR,
Defesa e margem de crítico. Expressões: `bt` e `piso(bt / 2)`.
Não há nova sintaxe DSL. Mantém o pool exclusivo `funcionamentoBasico` e
não grava efeitos calculados no editor livre. Acima de 4 pontos, os efeitos
do guia são suspensos, preservando efeitos livres anteriores.

Decisões do autor: itens usam 5 × BT e aptidões seguem 1/5/9/13. São
parâmetros de criação, não concessões ou consumo automáticos. Detalhes e
limites: `docs/afty-fundamentos-guia.md`.


## Repetição pessoal do Estilo das Sombras (2026-10-12)

Nas Técnicas da Expansão, a segunda compra de efeito ou modificação de Aptidão pode
gravar `repeticao: "pessoal"` em lugar de `"aliados"`. O grupo conserva uma única
expressão pessoal: Defesa, TR e Perícia passam de `piso(bt / 2)` para `bt`, Margem
e Deslocamento dobram o valor base, e os bônus de AU/CL dobram `teto(trilha / 2)`.
A marca não cria variável DSL nem canal. Compra antiga sem marca conserva aliados.

Acerto e CD aceitam somente duas compras, com `piso(bt / 2)` ou `bt`. A segunda
compra também pode estender `piso(bt / 2)` aos aliados, mantendo esse valor no usuário.
Os dois efeitos declaram `repeticaoPadrao: "pessoal"`: duas compras anteriores sem
marca conservam `bt` pessoal. A extensão para aliados exige escolha explícita.
As opções pessoais e de aliados no mesmo grupo são incompatíveis.
Uma Técnica inválida não emite efeitos. `vagasEstilo` continua somando à progressão,
que agora recebe mais uma Técnica a cada três níveis depois do 4, sem parar no 19.


### Especializações e Imitação, 2026-10-13

Roubo usa nivelPorHabilidade e contextosPorHabilidade para as habilidades recebidas e
suas opções, preservando os níveis globais da ficha. Correção vigente do autor:
Roubo exige pré-requisitos, inclusive outras habilidades. resolveEscolhasHabilidade
considera as escolhas de Roubo juntas para avaliar dependências sem depender da ordem,
bloqueia novas opções sem requisito e informa motivosBloqueio no hover. A escolha
gravada fica removível e é reportada em inacessiveis se perder seu requisito.

avaliarAcessoHabilidade recebe imitadas para dispensar requisitos apenas da concessão
da Imitação, incluindo o nível mínimo da habilidade copiada. Essa lista é fornecida
pelo concessaoImitada e não altera a aquisição normal ou o Roubo. O nível do personagem
continua alimentando o escalonamento da cópia. Crítico Aperfeiçoado emite
2 - tem_cmb_critico_melhorado para que a cópia sem a anterior tenha a redução completa
e a combinação das duas não duplique o resultado.

especializacaoConfig armazena distribuição permanente de Adrenalina, atributo de Defesa
e concessões de Mente Afiada/Semblante. A ficha antiga mantém a distribuição legada.
Restrição Definitiva completa treinamento de Mestres físicos no resolvedor de testes.
Libertação do Destino usa resistenciaDano e Corpo Supremo oferece escolha de rdTipo.
Indulgente a Feitiçaria exige contra_feiticaria para sua RD e seus TR.

Na sessão, iniciarTurnoEspecializacao/encerrarTurnoEspecializacao acompanham a rodada
existente da ficha e os turnos da iniciativa em encontros. Custos de Estamina permanecem
manuais. Precisão Forçada utiliza maximizado no rolador de dano. Semblante usa
minimoNatural no rolador de testes, preservando naturalOriginal quando houver troca.
A cura de Ainda de Pé aplica o resultado e registra uso, e Corpo de Aço regenera no
início do turno. Escolhas opcionais sem acionamento existente ficam discriminadas em
docs/a-fazer.md. A lista de Imitação filtra idsPossuidosNaImitacao antes de busca,
contagens e abas por Especialização/Nível, mantendo Aprendidas em seção própria.


### Escolhas das habilidades aprendidas por Imitação, 2026-10-13

imitacaoAprendidas guarda os conhecimentos aprendidos e suas escolhas. O estado da
sessão prevalece, inclusive uma lista vazia após Esquecer. O criador lê essa parcela
da sessão ao abrir e a sincroniza ao salvar, sem copiar seus vitais ou demais estados
para a criatura. A cópia temporária continua em combate.imitacao.copia e precisa de
ativação para fornecer os efeitos. Conhecimento aprendido não concede efeito permanente.

definicaoImitada fornece uma definição por cópia, preservando o catálogo normal.
escolhasPorHabilidade adapta resolveEscolhasHabilidade somente na concessão imitada.
Mestre da Postura tem duas opções de Postura nesse contexto. Aprender Postura usa o
pool e escalonamento de sua concedeEscolha, mesmo sem Assumir Postura. A primeira
concessão da escolha é disponível sem o nível mínimo da habilidade copiada, e seus
aumentos posteriores usam o nível do personagem. Opções e efeitos continuam passando
pelo coletor comum, com fontes e contexto da cópia. A configuração é exposta em
Habilidades Roubadas junto das realmente roubadas, com marca Imitação e botão Imitar
para aprendidas. O botão seleciona a cópia, e Salvar aplica a ativação à sessão.

O slot postura aceita Assumir Postura, Mestre da Postura ou Aprender Postura, sempre
filtrando opções pelas escolhas realmente disponíveis. postura2 continua exigindo
Mestre da Postura. Isso não concede a habilidade anterior nem dispensa requisito de
aquisição no Roubo. Sem copiar/ativar a habilidade aprendida, suas Posturas e demais
efeitos não são concedidos à ficha.

## Pacotes para Aliados: o que o motor passou a ver (2026-10-19)

Nenhum canal, variável ou função nova. Três mudanças aditivas, com prova em
`asserts/t-pacotes-aliados.mjs`:

- A linha de Aura de invocação que `efeitosDeInvocacao` entrega ao dono passou a
  levar `origem: "invocacao:<chave>"`, com a chave de `chaveDaAuraDeInvocacao`
  (`aura:<tipo>|<alvo>`). Antes era `"invocacao"`, que ninguém lia. É por ela que
  uma Aura recebida de outro personagem disputa com a da própria ficha ("duas auras
  iguais não acumulam"). O auxílio continua com `origem: "invocacao"`.
- O registro de Fonte Externa (`ficha/ficha-recebidos.js`) aceita `alvo` e `quando`
  por benefício. O alvo entra na chave da disputa. A condição viaja até a linha que
  o motor avalia (Passivo gerado ou buff de sessão gerado). Só `em_combate` é aceita
  num pacote. Desde 2026-10-20 (PA-I1) ela também decide QUEM disputa no "vale o
  maior" feito fora do motor: só entra o benefício cuja condição vale agora, pela
  regra do `aplicarEfeitos` (`evalNumber` do `quando`) com `combateDslVars` do
  `combate` resolvido do receptor. Antes a disputa rodava sem ela, e um maior de
  combate cobria o menor fora de combate. Nada mudou no motor.
- O descanso (`descansar`, ficha-sessao.js) tira também o buff com
  `terminaNoDescanso`, que a instância de um pacote leva quando o prazo não é
  permanente.
- (2026-10-20, PA-I3) `afty-combate-conjurador.js` exporta `efeitosDoAuxiliarPorEfeito`,
  SÓ LEITURA: os efeitos de um Feitiço separados pelo efeito resolvido de onde cada
  linha saiu, pelo mesmo `efeitosDoFeiticoLigado` e `efeitosDeAuxiliarResolvido`
  do `resolveAuxiliaresAtivos`, que não mudou. A união, na ordem, é a lista dele
  (`t-pacotes-aliados` confere). É o que dá a cada benefício de um pacote o prazo
  do efeito dele (Defesa de um ataque, TR de uma rodada).
- (2026-10-20, PA-I3) A virada (`proximaRodada`, na Ficha sozinha, e no Encontro o fim do turno de quem aplicou desde 2026-11-17) desce o contador `rodadas` de cada
  BENEFÍCIO de um registro recebido que o tenha e tira só o que zera. O registro
  sai quando não sobra benefício. Registro sem esse contador segue igual.
- (2026-10-20, PA-I4) Nenhuma mudança no motor. A instância de um pacote nasce com
  o contador de TODO benefício cujo prazo efetivo (o próprio, ou o da opção) é em
  rodadas, e não só dos que escrevem o prazo. A virada não mudou: continua
  descendo só o contador que existe.

## Pacotes para Aliados: PV e PE temporários são ganho, e não canal (2026-11-28)

Dentro de um Pacote, `pvTemporario` e `peTemporario` não são os canais do motor com o mesmo nome. São **ganho ao ativar**
(`ganho` em `CANAIS_PACOTE`), com prova em `asserts/t-pacotes-reserva.mjs`:

- `ficha-recebidos.js` (`beneficiosValidos`) os deixa fora da conta, em toda regra de acúmulo. Eles não geram linha em
  `efeitos.detalhes`, não entram em `derived.pvTemporario` nem em `derived.peTemporario`, e o começo do combate e a virada não
  os entregam de novo.
- O valor vai para a reserva por fonte da sessão (`pvTempFontes`, `peTempFontes`) quando a instância é gravada, e sai junto
  dela. O PV para na metade do PV máximo de quem recebe, por fonte.
- Não aceitam `alvo` nem `quando`. O valor é inteiro e positivo.

Os canais do motor `pvTemporario` e `peTemporario` não mudaram.

## Aliados, Comidas e Ferreiro: escopo de linha e teto por graduação (2026-10-26)

- **`escopoLinha`, campo do EFEITO** (hoje só no canal `dadosNomeados`). O total do canal soma todos os
  dados do tamanho, e quem monta a linha de dano (`monta`, em `afty-pericias.js`) tira o que NÃO casa
  com os escopos dela. O valor é um escopo de arma (`atq:corpo`, `atq:distancia`, `cat:corpo`, aceita
  `a|b`). Efeito sem o campo vale em toda linha, como sempre. O campo viaja até `detalhes`, e o hover
  da linha só lista a fonte que casa. `casaEscopoDaLinha` (`afty-efeitos.js`) é o comparador. Quem usa
  é o golpe da rodada do Aliado Combatente (`atq:corpo`) e do Disparador (`atq:distancia`). O
  Elementalista segue sem escopo, porque o livro cita Feitiço e técnica marcial e a linha de Feitiço
  não lê `dadosNomeados` (pendência em `docs/a-fazer.md`).
- **`maxPorOpcao`, campo de estado `multi`** da bancada: `{ estado, tetos: { opcao: n } }`. O teto de
  seleção sai do valor CRU de outro estado, e o `resolveCombate` o devolve em `maxSelecionados` dentro
  de `estadosExtras`, que é o que as telas já liam. Graduação ausente ou inválida dá teto zero. Quem
  usa é a lista de perícias do Aliado Auxiliar (2, 3 e 4 no Iniciante, Veterano e Mestre).
- **Ferreiro.** A arma melhorada passou de `bonusAcerto` para `acertoArma` com alvo `arma` (só linhas
  de arma, fora do Ataque Básico e do Acerto de Feitiço), e o escudo melhorado de `rdGeral` para
  `rdEscudo` (RD Física no jogador, RD Geral na criatura, e só com escudo na mão).
- **PV Temporário da refeição Revigorante.** A origem `buff:comidas_bancada` entrou em `PV_TEMP`
  (`ficha/efeitos/exemplos.js`) como concessão por uso, e em `DONO_PV` apontando para o estado raiz
  `comidas_refeicoes`. O grupo das Comidas não tem item de repertório, então `donoPvDoGrupo` cai no
  estado raiz quando não há item, e o cartão do grupo passa a encontrar o benefício.

## Nível de Medo do Demônio Primordial (2026-10-31)

- Variável `demonios_primordiais_nivel_de_medo`: o contador de origem do pacote, sempre presente no contexto (como todo `contadoresOrigem`). O contador agora aceita `inicio`: o valor de quem nunca o mexeu (4 no Demônio Primordial), enquanto o 0 gravado continua 0.
- Variável `demonios_primordiais_pe_regeneracao`: a faixa de PE da Regeneração Demoníaca na Bancada, lida pelos canais `regeneracaoDados`, `regeneracaoFaces` e `regeneracaoFixa` do Fluxo Sanguíneo Constante.

## Servos da Guerra (2026-11-05)

O addon único usa a primitiva `servosGuerra` em fichas Afty. A classe é uma escolha singular da ficha.
As características do Servo somam com habilidades e ficam fora dos contadores de habilidades e passivas.
Saber emite `atributo` e `limiteAtributo` para cada destino. Rider usa `margemCritico` e concede uma
ação de movimento adicional por rodada. Archer conserva o cálculo comum de PE.

| Canal | Uso do pacote |
|---|---|
| `peMaxFixo` | Máximo calculado de 3 × BT para as classes exceto Archer |
| `danoFinalMult` | Berserker multiplica por 1,5 o total da rolagem de ataque |
| `criticoMultBonus` | Assassin soma 1 ao multiplicador dos dados critáveis |
| `acoesMovimento` | Rider recebe uma ação adicional que volta na rodada seguinte |
| `alcanceHabilidadeMult` | Lancer multiplica o alcance das habilidades por 2 |

Os estados `manaburst` e `escalonamento` usam o namespace do pacote. A linha de dano usa a própria face,
separa os grupos Durante Ataque e Após Ataque e calcula o custo das quantidades efetivas.
O gasto ocorre na rolagem de dano. O Domínio Inato usa o editor e os efeitos normais de Expansão,
com presença dentro ou fora, local fixo, dias inteiros de concentração e sem PV.
A restrição é descrita pela mesa, que indica o efeito ou o aumento de tamanho concedido.

## Suporte do Eclesiastes: edição, marca ✦ e requisitos novos (2026-11-28)

O catálogo do rework mora em `src/systems/eclesiastes/suporte/catalogo.js` (FOLHA, zero imports) e entra no
`AFTY_HABILIDADES` antes do `HABILIDADES_BASE`. Campos e requisitos novos, todos de Habilidade de Especialização:

| Campo ou requisito | O que faz | Onde é lido |
|---|---|---|
| `edicao: "eclesiastes"` | A entrada só vale na ficha daquela edição (`edicaoDeRegras`). A ficha do Eclesiastes também deixa de ver o Suporte do livro (sem `edicao` e sem `addonId`). O predicado é um só, `habilidadeValeNaFicha(h, ficha)` em `eclesiastes/regras.js`. Sem ficha, vale a resposta das fichas de fora da edição | concessão das Bases, `gruposDeHabilidade`, `resolveHabilidades` (inacessível e Alma Livre), a lista final de `inacessiveis` do derive, Catarse e o editor do Motor do criador |
| `amaldicoada: true` | A marca ✦. Com `semEnergia` no ctx, o acesso ganha o requisito em falta "Exclusivamente Amaldiçoada": trava a escolha no criador e reporta a pega em `inacessiveis`. O criador desenha ✦ ao lado do nome, com a regra no hover | `avaliarAcessoHabilidade`. O derive expõe `semEnergia` |
| `concedeAptidao: [{ id, nivel }]` | Além do id solto de sempre, uma lista com o nível mínimo na Especialização DONA (nível real). O Suporte em Combate do Eclesiastes dá Energia Reversa e a Liberação no nível 2 de Suporte. A ficha sem energia e a origem sem a trilha de Energia Reversa seguem sem nenhuma | `aptidoesConcedidasPelasHabilidades(ids, niveisPorEspec)` |
| `{ tipo: "modificador", attr, valor }` | Modificador mínimo do atributo EFETIVO ("Int 1", "modificador de Presença +1"). O `atributo` compara o valor e não serve. Rótulo "Mod. Inteligência +1". Sem `attrEff` no ctx, exibe e não trava | `avaliarRequisitoHabilidade` |
| `{ tipo: "talento", id, nome }` | Exige um Talento pelo id final (o do pacote nativo leva o prefixo, `guerra-de-feiticeiros:tal_feitico_rapido`). O `nome` é o rótulo, porque o catálogo de Talentos importa o de Habilidades. Sem `ctx.talentos`, exibe e não trava | `avaliarRequisitoHabilidade` |
| `equivalentes: [id]` no requisito `habilidade` | Outro id que atende o mesmo requisito, a versão de outra edição. A Ápice Maré da Vida aceita a Purificação da Alma do rework | `avaliarRequisitoHabilidade` e `avaliarRequisitoAltoNivel` |
| `dispensadoEm: "<edição>"` no requisito `habilidade` do Alto Nível | O requisito não vale na ficha daquela edição (`ctx.edicao`) e some da lista. A Maré da Vida dispensa a Intervenção no Eclesiastes (autor, 2026-11-28) | `avaliarRequisitoAltoNivel` |
| `rotulo` num requisito de treino | Troca só o texto do chip. A perícia Guerra nasce no P6 e o avaliador escreveria o id cru | `avaliarRequisitoHabilidade` |

A Guerra ainda não existe: o validador aceita o requisito dela só nas entradas da edição (`PERICIAS_FUTURAS_ECL`).
Com o mapa de proficiência na mão (o criador e a lista final do derive), o requisito trava, porque ninguém é
treinado nela. Sem o mapa, exibe e não trava. A opção Feitiço Rápido da Mudança de Fundamento some no Eclesiastes
por `vetaOpcaoEclesiastes`, no `resolveEscolhasHabilidade` e na lista do card.

## Conjurador do Eclesiastes: catálogo, requisitos novos e `bt_conjurador` (2026-11-29)

O [guia do Conjurador](eclesiastes-conjurador.md) reúne aquisição, cálculos e uso na sessão.

O catálogo do rework (`Rework Conjurador.md`, SHA-256 `0f1a49392e780523e5f3ee422e3d6fe9e2401c00f213200f7ee6c2e6a492efa0`) mora em
`src/systems/eclesiastes/conjurador/catalogo.js`, FOLHA que importa só o próprio texto (`catalogo.json`), e entra no
`AFTY_HABILIDADES` com `edicao: "eclesiastes"`, como o Suporte. São 113 verbetes: as bases `ecl_cnj_conjuracao_aprimorada`,
`ecl_cnj_manifestacao_refinada`, `ecl_cnj_foco_amaldicoado` e `ecl_cnj_o_honrado` (automáticas nos níveis 1, 5, 13 e 20, Criatura
e Personagem) e os poderes `ecl_cnj_cj001` a `ecl_cnj_cj109`. O `habilidadeValeNaFicha` esconde também o Conjurador do livro
(sem `addonId`) nas fichas da edição, e o `talentoValeNaFicha` esconde o Talento Adepto de Feitiçaria, que oferecia as
Mudanças de Fundamento.

| Campo ou requisito | O que faz | Onde é lido |
|---|---|---|
| `amaldicoada: true` na Base automática | Além de travar a escolha, a base ✦ não é concedida à ficha sem energia (`habilidadesConcedidasPelasEspecializacoes(..., { semEnergia })`) | concessão das Bases, `resolveHabilidades` e a passada prévia do derive |
| `nivelMin` no Conjurador da edição | O "21º/26º nível efetivo" do grupo 17 (CJ083, CJ084, CJ099, CJ100). Antes só o Lutador e o Combatente o liam | `avaliarAcessoHabilidade` |
| `nivelReal: true` | O nível do acesso é o REAL na Especialização, sem a Alma Livre (CJ083, CJ084, CJ099, CJ100 e o 9º da Autoridade) | `avaliarAcessoHabilidade` |
| `{ tipo: "bt", minimo }` | "BT 4 ou superior": o Bônus de Treinamento do personagem | `avaliarRequisitoHabilidade` |
| `{ tipo: "qualquer", label, opcoes }` | Um ou outro, o mesmo avaliador do `lutadorQualquer` com nome neutro | `avaliarRequisitoHabilidade` |
| `{ tipo: "cnjEclAfinidadeUnica" }` | Nenhuma outra das seis Afinidades e o nível real 2 de Conjurador. Com duas gravadas vale a primeira da lista da ficha, e a segunda trava | `avaliarRequisitoHabilidade` |
| `{ tipo: "cnjEclNatureza", afinidade }` | A marca "A Técnica Atende", que é a escolha da própria Afinidade (Elemental: o elemento entre os cinco Elementais; Psíquica, Corporal e Bastionária: uma opção só). Fica no primeiro poder da rota. Desmarcada, ele trava e a cadeia cai com os efeitos (autor, "Travam com aviso") | `avaliarRequisitoHabilidade` |
| `{ tipo: "cnjEclRota", rota, quantidade, alem }` | Possuir outros N poderes da rota, de qualquer nível (decisão 19). `alem` tira o poder que o verbete já nomeia | `avaliarRequisitoHabilidade` |
| `{ tipo: "cnjEclTrDaEscolha" }` | "Treinado no TR escolhido" da Energia Focalizada, pela opção escolhida. Sem escolha, não trava | `avaliarRequisitoHabilidade` |
| `{ tipo: "energiaAmaldicoada" }` (Talento) | "Capacidade de usar Energia Amaldiçoada": trava com `semEnergia`. Sem ele no ctx, exibe e não trava | `avaliarRequisitoTalento` |

O Conjurador do Eclesiastes entra na mesma poda do Lutador e do Combatente no `resolveHabilidades`: o poder que perde o acesso
sai de `efetivas` (e dos efeitos), e a cadeia cai com ele. A Alma Livre não pega as bases e não dá nível efetivo (o
`nivelEspec` e o `niveisPorEfeito` não recebem o nível da Alma Livre para o Conjurador da edição). O nível de Conjurador do
derive vai até 26 nas fichas da edição. A herança de Especialização (Especialista em Estilo) clona só as entradas sem `edicao`.

### Variável `bt_conjurador`

O BT de Conjurador: a régua da Maestria sobre o nível de escalonamento de Conjurador (o mesmo do `esc_conjurador`), com piso
no nível 1 e teto no 26, de 2 a 8. Vale na Criatura e no Personagem (autor, 2026-11-29, "Escalonamento nos dois"). Sem
`nivelEspec` (o contexto do montante) vale 2. Mora em `buildCriaturaDslContext` (`afty-efeitos.js`).

### `hpMult` negativo

A fonte negativa do `hpMult` corta uma fração do PV já multiplicado, com o corte arredondado para baixo: `-0.25` tira um quarto
(101 vira 76). O piso de 1 continua só para as positivas, e o hover mostra o corte como parcela negativa com o nome da fonte.
Nasceu para a Fragilidade Sublime (autor, 2026-11-29, "Mudo o piso").

## Conjurador do Eclesiastes: a camada de classe nos Feitiços por pontos (P4, 2026-11-29)

Nove canais mexem no Feitiço por pontos do Eclesiastes (`creature.feiticosEcl`): sete do P4 e dois do P6. Todos entram em
`CANAIS_SO_ECLESIASTES` (`eclesiastes/regras.js`), ficam no grupo "Feitiços por Pontos" do seletor e só aparecem nas fichas da
edição. Quem os lê é `src/systems/eclesiastes/feiticos/classe.js` (FOLHA), chamado pelo extrato `calcularFeiticoEcl`
(`feiticos/orcamento.js`).

| Canal | O que faz |
|---|---|
| `distribuicaoFeitico` | Pontos de distribuição a mais no orçamento do Feitiço. O campo `destino` limita o que eles compram: `danoDados` (só dados de dano), `debuff` (Efeitos Auxiliares negativos e Condições), `protecaoAliado` (Defesa, RD ou TR positivos a outras criaturas). Sem `destino`, qualquer compra. Cada destino é uma fonte própria do extrato (`classe:<destino>`, ou `classeLib:<destino>` na Liberação), que só as compras aceitas pagam, e a sobra não vaza |
| `custoPEFeiticoEcl` | Desconto no custo do Feitiço (valor positivo desconta). Piso de 1 PE. Com a marca `liberacao`, desconta só o PE adicional da Liberação Máxima, até 1 se havia adicional, e o adicional zero fica zero (a distribuição e a Fadiga usam o adicional original). Com `manutencao`, desconta a manutenção do Sustentado, piso 1. Com `preparacao`, vale só no custo da primeira conjuração preparada |
| `danoFixoFeiticoEcl` | Dano Fixo do impacto inicial, uma vez por criatura (cada parte de um Feitiço dividido entre alvos é uma criatura). Não vale nos pulsos de Dano Contínuo |
| `dadosFeiticoEcl` | Dados de dano a mais, sem custo, ANTES da divisão entre alvos, disparos e áreas. Não multiplicam no crítico |
| `danoPorDadoFeiticoEcl` | Dano a mais por dado rolado, no impacto e nos pulsos de Dano Contínuo |
| `penetracaoFeiticoEcl` | RD redutível que o impacto ignora, nunca a Irredutível. Sai na rolagem como `ignoraRD` |
| `cdFeiticoEcl` | CD daquele Feitiço, somada à CD de Feitiço da ficha |
| `explosaoFeiticoEcl` | (P6) Maior que 0: cada dado de dano que tira o resultado máximo rola mais um dado do mesmo tamanho, que não explode de novo. Sem teto nem limite por rodada. Vale no impacto, na Liberação Máxima e no pulso |
| `explosaoFixoFeiticoEcl` | (P6) Dano Fixo somado por dado gerado pela explosão |

**A linha é avaliada POR FEITIÇO.** As linhas desses canais viajam cruas do Motor (`efeitosAtivos`) até o extrato, que avalia
`quando` e `expr` com o contexto da ficha mais três variáveis de linha: `feitico_nd` (o ND base do Feitiço), `feitico_tecnica_maxima`
(1 na Técnica Máxima) e `feitico_liberacao` (1 no Feitiço liberado). Elas só existem aqui: fora desses canais valem zero, como
identificador desconhecido.

**O alvo é a marca do Feitiço**, várias juntas por `+` (todas precisam valer). Sem alvo, vale em todo Feitiço próprio.
`ativo`, `passivo`, `dano` (Feitiço com dados de dano), `psiquico`, `corporal` e `protecao` (marcas do editor), `elemento` (o tipo
de dano comprado é o elemento da Afinidade Elemental), `alvoUnico` (dano sem Área nem Múltiplos Alvos), `tecnicaMaxima`, `ritual`
(Destrutivo e Cataclísmico, que são Ritual Estendido) e `liberacao`, `manutencao` e `preparacao` (escopos, ver acima). `escolhido` é
o Feitiço apontado na escolha da própria habilidade, e `escolhido:<id>` o da escolha de outra (a Dominância aponta o do Especialista).

**Tudo soma, salvo quando o verbete diz que não acumula** (decisão 6 do plano). `grupoNaoAcumula` junta as linhas que não
acumulam: no mesmo grupo vale a maior, e as outras saem riscadas no hover. O grupo `comOutros` (`NAO_ACUMULA_COM_OUTROS`)
disputa sozinho contra a soma de todo o resto do canal ("não acumula com outro desconto de custo-base"). Os grupos do catálogo:
`arcanoDeBatalha` (Arcano contra Conjuração Aprimorada), `conjuracaoEficiente` (Eficiente contra Manipulação Perfeita),
`penetracao` (Domínio Elemental, Destruição Focada e Ofensiva Irrestrita), `ciclagemMaldita` (Ciclagem Maldita contra
Destruição Focada), `fragilidade` (a Supremacia Icariana troca o valor da Fragilidade Sublime), `liberacaoTranscendente`
(Transcendente contra Apogeu) e `comOutros` (Preparação e Dominância).

**A escolha que aponta Feitiços da ficha.** A habilidade declara `escolhaFeiticoEcl: { label, natureza, quantidade }`
(`quantidade` é um número ou `"bt_conjurador"`), e o derive monta a escolha com as opções do `creature.feiticosEcl` (o id da
opção é o id do Feitiço) antes de resolver as habilidades, pela porta `escolhasPorHabilidade`, a mesma da Imitação. O mapa vai
em `derived.feiticos.escolhasEcl`, e o criador desenha a escolha dali (`habilidadeParaTela`). Usam: Especialista em Feitiço,
Manifestação Permanente, Conjuração Perfeita e Manipulação Perfeita.

**Na linha da Ficha** (`feiticos/resumo.js`): o `fixo` das rolagens traz o Dano Fixo e o dano por dado, com `partes`; a rolagem de
impacto traz `ignoraRD`; e a linha traz `cdFeitico`, `ignoraRD`, `danoFixoFeitico`, `custoPEPreparado` (com
`partesCustoPEPreparado`) e `fadigaLiberacao` (`{ total, partes }`). O `custoPE` já vem com o desconto, e `custoPEBase` é o bruto.

### As variáveis de mesa e as automações de dano (P6, 2026-11-29)

Cinco variáveis de linha respondem ao que acontece em jogo. Elas saem de `situacaoDoFeiticoEcl` (`feiticos/classe.js`), com o
estado que o derive entrega em `classe.mesa`. Sem sessão (criador) valem como se nada estivesse acontecendo, e por isso nenhuma
condição liga.

| Variável | Vale |
|---|---|
| `feitico_ciclagem` | 1 quando o Feitiço é diferente do último de dano resolvido na cena e a vez da rodada não foi gasta, ou enquanto a conjuração que a ganhou não terminou de rolar |
| `feitico_ofensiva` | 1 quando a Ofensiva Irrestrita foi armada nesta rodada e ainda não foi consumida por uma conjuração |
| `feitico_pv_atual` | o PV atual da sessão (sem sessão, 1, com os dois máximos em 0) |
| `feitico_pv_max` | o PV máximo vigente (o escrito à mão vale, se houver) |
| `feitico_pv_original` | o PV máximo antes do corte da Fragilidade Sublime, sem Dano na Alma nem Exaustão |

- **Uma conjuração** é o impacto (ou a Liberação Máxima) de um Feitiço. Dividido entre N alvos, disparos ou áreas, são N
  rolagens da mesma conjuração, e o estado `conjuradorEcl.conjuracaoDano` guarda a Ciclagem e a Ofensiva até a última. Quem
  conta é `camposDaConjuracaoEcl`, chamado por `registraDanoEcl` (`ficha/ficha-sessao.js`) no clique de rolar.
- **A vez da Ciclagem** (`ciclagemRodada`) só é gasta quando ela somou de fato: com a Destruição Focada, que não acumula, fica
  guardada. O pulso do Dano Contínuo usa os dados da conjuração que o criou (`ciclagemNosPulsos`).
- **O pulso** não conjura, não ignora RD e não leva Dano Fixo do impacto. O fim da cena e os descansos zeram esse estado.
- **A explosão** não é conta do extrato: a rolagem leva `explosiva` e `explosao: { fixoPorDado }`, e o `rolarDano`
  (`ficha/ficha-rolagem.js`) rola um dado por resultado máximo, sem cascata. O registro guarda `explosao: { dados, fixo }`.
- **O recibo** `feiticoEcl` (`feiticoId`, `parte`, `partes`, `tipoDano`, `ignoraRD`, `ciclagem`, `ofensiva`) vai na rolagem e no
  registro. O Encontro o lê no botão Puxar da Rolagem (ver `docs/afty-encontros.md`).
- **A Inscrição** congela a linha sem a mesa (`linha.semMesa`, `linhaSemMesaEcl`): Ciclagem, Esplendor, Supremacia e Ofensiva
  não viajam nela. A explosão viaja.
- **A sessão** guarda em `conjuradorEcl` a reserva, o Familiar, os Feitiços preparados, as Inscrições e o último Feitiço de dano.
  As fontes transitórias de PE ficam em `peTempFontes`. `registraConjuracaoEcl` consome a preparação e as fontes aplicáveis.
  Fluxo Amaldiçoado habilita dois espaços pelo mesmo contrato de Concentração da ficha, com um único teste pendente.

## Extensões do motor pedidas pelo Suporte do Eclesiastes (P7, 2026-11-28)

São verbos genéricos: valem para qualquer Habilidade, Talento, Funcionamento ou Addon que os escreva, nos dois sistemas.
Prova em `asserts/t-eclesiastes-suporte-motor.mjs`, cada um isolado e no poder do rework.

### Variável `uniforme_revestimento`

O revestimento do uniforme vestido, em degraus: 0 (nenhum, uniforme comum ou outro), 1 leve, 2 médio e 3 robusto. "Uniforme
médio ou robusto" é `uniforme_revestimento >= 2`. Vale o id da modificação do livro (`unif_revestimento_*`), a mesma régua do
requisito `refUniforme`: o Revestimento criado pelo Addon Criação de Equipamentos conta 0. O seletor de variáveis a lista no
grupo Manejo, com nota (P9, 2026-11-28).

### Canais novos

⚠ Os seis canais novos desta seção (e a variável `uniforme_revestimento`) só aparecem nos seletores das fichas do Eclesiastes
(autor, 2026-11-28, "Restringir ao Eclesiastes"): `canaisDaFicha` e `variaveisEscondidas` em `eclesiastes/regras.js`. A linha já gravada
numa ficha de fora continua calculando.

| Canal | O que faz | Quem lê |
|---|---|---|
| `curaFeiticoPorDado` | Soma uma vez por dado nos Feitiços de Cura, os do livro (`calcularFeiticoCurativo`, parcelas em `partesCura`) e os por pontos do Eclesiastes (a linha que apenas cura, com Cura por Rodada). Não vale nas linhas de cura, e o `curaPorDado` delas não alcança Feitiço | `afty-feiticos.js` e `afty-derive.js` |
| `ignoraPrimeiroDano` | Sinalizador. Zera o dano na Vida do primeiro golpe que acerta na cena, mesmo com dano final zero | `aplicaDano`, `registraPrimeiroAcertoProtegido` e o registro de ataque recebido |
| `bonusAliadoPericia`, `bonusAliadoDano`, `bonusAliadoDefesa` | Somam em cada bônus positivo de `bonusPericia`, `danoBonus` e `defesa` recebido de um aliado | `ficha-recebidos.js`, com o canal lido no derive de QUEM RECEBE |
| `acoesComuns` | Ações comuns a mais no turno | `ficha-acoes.js` |
| `acoesMovimento` (já existia) | Passa a valer também no contador de ações de qualquer ficha. O do Servo da Guerra segue no contador próprio dele | `ficha-acoes.js` |

### Alvos, escopos e campos

- **`custoPE` com o alvo `feiticoCura`.** Recorte do gasto de Feitiço: o Feitiço Curativo lê `feitico` e `feiticoCura`, a redução
  sem alvo entra uma vez só, e o piso é 1 PE. Fica fora de `CUSTOS_PE` (que segue com os cinco gastos), então o seletor do
  criador não o lista: hoje o escrevem o catálogo e o JSON de Addon. No Feitiço por pontos do Eclesiastes só este alvo alcança, e
  as outras reduções de `custoPE` continuam sem alcançá-lo, como antes.
- **Escopo `empunho:uma_mao`** na linha de arma: a arma que não está nas duas mãos (a de Duas Mãos nunca, a Versátil sem o
  interruptor). O Ataque Básico não responde.
- **`ataqueAtributo` com `escopoLinha`.** Preso a um escopo de arma (`empunho:uma_mao|prop:leve`), o canal troca o atributo só
  no acerto e no dano das armas que casam, quando o modificador é maior, e a troca manual da ficha vence. A linha de ataque da
  aba de Testes e o Ataque Básico não mudam. Sem `escopoLinha` o canal segue como era. "Atributo da Técnica" se escreve com seis
  linhas, `{ canal: "ataqueAtributo", alvo: k, expr: "tecnica_" + k }`, a receita dos Gêmeos Feiticeiros.

### O bônus recebido de aliado

É de aliado o registro com `aplicadoPor`, de qualquer `tipoFonte` (Habilidade, Aptidão, Talento, Feitiço, Estilo e invocação,
pelo Pacote ou pelo Encontro, autor, 2026-11-28). Ficam de fora o próprio bônus (sem `aplicadoPor`), o Pacote que a própria
ficha emitiu (`pacote.emissorId` igual ao de `pacotesAliados`), os valores negativos, os dados (`dadosNomeados`) e o Buff de Mesa
sem registro. O bônus aumentado é o que disputa (contra o mesmo efeito de outra fonte, contra a própria ficha e no pool dos
Feitiços), e na conta ele sai em duas parcelas: a do registro e a de quem aumentou, com o nome da habilidade. A conta é
refeita e derivada de novo só na ficha que tem um dos canais e um bônus de aliado, e as outras não pagam derive a mais.

### O primeiro acerto da cena

O gasto mora em `sessao.usos["cena:ignora_primeiro_dano"]`: o começo do combate e o Descanso o devolvem, e a mesma criatura
não o ganha de novo na cena se a fonte sair e voltar. O dano é zerado antes da Guarda e do PV Temporário. Vale só para o dano na
Vida: Dano na Alma e perda de vida passam sem gastar a proteção por si sós. Um acerto registrado consome a proteção mesmo
quando as defesas já zeraram o dano. As instâncias de um mesmo `ataqueId` zeram juntas. O histórico anota
"Primeiro Dano Ignorado" ou "Primeiro Acerto Protegido" com a fonte, e no
`aplicaDanoRecebido` o passo `primeiro-dano` leva o nome dela, sem teste de concentração. Como canal de Pacote
(`ignoraPrimeiroDano`, marca) ele viaja na Inspiração do Suporte.

### O registro de próximo turno

Um registro de Fonte Externa com `proximoTurno: true` vale um turno de QUEM RECEBE: `iniciaTurnoFicha` (e o Encerrar Meu Turno
da Ficha sozinha) o marca com `noTurno`, o fim desse turno o tira, e o começo de um combate novo descarta o que sobrou. Ele não
conta rodadas de quem deu. Antes de marcado, as ações dele não entram em `acoesDisponiveis` (parcela "Só no Próximo Turno"). Os
outros canais de um registro desses entrariam na conta desde o recebimento: hoje só as ações o usam (Estrategista e Inspirar
Glória).

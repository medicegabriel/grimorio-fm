# Salomão, Rei dos Magos

Entrega de 27/10/2026: addon 1.2.0 e ficha de criatura para `/Afty`.
Homebrew original **Rei dos Magos**, de **Tenebris**, personagem de
Fate/Grand Order. As decisões de adaptação são deste pacote.

## Instalação

1. Abra `/Afty` e importe `src/systems/afty/exports/salomao-rei-dos-magos.json`
   pelo importador de fichas. A criatura leva sua própria cópia do addon,
   66 habilidades e Feitiços, Ars Paulina e duas Invocações.
2. Para usar os modelos em outra criatura, instale
   `addons/salomao-rei-dos-magos.json` na Biblioteca de Addons e ative o pacote
   na ficha. Em Feitiços, adquira os modelos. Instalar o addon sozinho não
   cria a ficha, o domínio ou as invocações.
3. Em Buffs, ligue Em Combate. Os contadores de Ações passam a aceitar edição.
   Selos mostra selos restantes, Orientação mostra usos gastos e Energia
   Preparada registra a preparação da Máxima. Reponha os três selos e zere
   os usos de Orientação no início de cada cena.
4. Abra Ars Paulina na área Expansão de Domínio, em Ações. Fora de combate
   ou durante confronto seus efeitos não ficam ligados.
5. Invocações: use os controles nativos de entrada e saída de campo. A entrada
   desconta o custo calculado do dono. Quick Summoning reúne as entradas numa
   Ação Comum na mesa, sem cobrar novamente um custo agregado.

O pacote utiliza somente recursos já existentes no motor. Não exige uma
nova família de itens, canal ou primitiva. Na ficha entregue, os Anéis já
estão criados e equipados como Acessório Único. Em outra ficha, use a área
de Acessórios Únicos liberada pelo pacote, crie os Anéis e registre na
Habilidade Única `bonusAcerto`, alvo `amaldicoado`, expressão `3`, e `cd`,
expressão `3`. Equipar e desequipar controla esses bônus nativamente.

O PDF atribui custo 4 aos Anéis. Acessórios Únicos nativos não têm custo
automático e ocupam um espaço, por isso os 4 pontos originais são
contabilizados pela mesa. A recuperação de 5 PE no início do turno consciente
também continua manual. Não foi criada uma regra de equipamento para isso.

## Ficha e escolhas de adaptação

| Parâmetro | Valor |
|---|---|
| Nome | Salomão |
| Título | Rei dos Magos |
| Tipo e patamar | Conjurador, Calamidade |
| ND e BT | 40 e 10 |
| Especializações | Especialista em Técnica (id nativo `conjurador`) 20, Controlador 20 |
| FOR, DES e CON | 6, com limite fixo 6 do addon |
| INT, SAB e PRE | 30, 30 e 20 |
| Aptidões | AU 0, CL 5, BAR 5, DOM 4 + 1 de Territory Creation, ER 5 |
| PV e PE | 375 e 303 |
| Defesa e CD de aptidão | 40 e 65, com os Anéis equipados |
| Atenção e BT | 75 e 10 |

INT, SAB, PRE, patamar, divisão de especializações, níveis de aptidão e
treinos são escolhas explícitas desta adaptação de criatura. Não são uma
ficha oficial de Salomão nem valores copiados de Beast I. Os 375 PV são o
resultado da fórmula nativa com CON 6, sem a vida, regeneração ou imunidades
de Goetia. O corpo frágil depende das defesas e invocações.

ND 40 fica gravado na ficha. O motor atual retorna exatamente BT 10 nessa
faixa, verificado na geração e nos asserts. Não existe campo nativo de BT
independente, e não foi criado um campo sem consumidor. Mudar o ND é editar
esta adaptação, os testes exigem os parâmetros originais.

O autor confirmou que a Condição Corporal significa **Clairvoyance EX**
junto da **Restrição Celestial: O Observador Onipotente**. São duas
Características na área Habilidades, sem importar os benefícios dos Seis
Olhos. Os bônus de Feitiçaria e Percepção são +20 mesmo fora de combate.
As proibições de aquisição e as imunidades dos olhos constam nas descrições.
Não há filtro automático de todas as compras proibidas nem imunidade
genérica a condições, a mesa deve recusar essas compras e ignorar os efeitos
de Cego, Desprevenido, escuridão e camuflagem sobre Salomão.

As reservas do PDF somam 72 PE. O Motor nativo não acumula várias reduções
idênticas vindas de Passivos, portanto a ação passiva existente Reservas das Passivas concentra esse desconto.
Como `peMult` acontece depois de `pe`, a ação usa `pe: -72 / 1.5`, separada da restrição com
`peMult: 1.5`. Assim o resultado é o PE nativo multiplicado por 1,5, menos
72, sem aplicar novamente o custo de passivas do jogador. A criatura não
recebe regeneração corporal adicional.

O Repertório concede 66 vagas exclusivas de Feitiço como adaptação de
homebrew para reunir as capacidades pedidas. Não concede Habilidades Gerais,
ações extras, ataques extras ou 72 fichas. Ars Nova fica como identificação
de Máxima narrativa, Ars Almadel ocupa a vaga nativa de Técnica Máxima.

## Seleção e criação nativa

A [auditoria](afty-salomao-auditoria.md) contém as 45 famílias de habilidades,
as seis evoluções consolidadas, páginas, texto original, estado, justificativa,
efeito adaptado e resultado calculado de cada modelo. Acrescenta os olhos,
a restrição, Summoning EX, os Anéis, as duas Máximas e o domínio separado.
Não há versões inferiores repetidas.

São 19 Passivos/Características, 11 Feitiços de Dano, 25 Auxiliares,
3 Curativos e 8 exceções Personalizado. As exceções têm limitações concretas:

| Exceção | Limitação do criador nativo |
|---|---|
| Quick Summoning | Entrada em lote de invocações com custos individuais e uma só ação |
| Distortion | Substituição temporária de característica entre duas invocações |
| Independent Manifestation | Teleporte sem distância fixa a local visitado |
| Mad Enhancement | Alteração de atributos, acerto, Fortitude e RD de uma invocação, condicionada ao tipo e à entrada |
| Corrupted Saint Graph | Converter invocação em inimigo independente, com hostilidade e selos |
| O Espírito Indomável do Ser Humano | Reação que cura antes da dissipação, sem exigir Energia Reversa, rolagem original 4d6 |
| Intrespassável | Imunidade completa a ataques e dano físico por uma janela de turno |
| Ars Nova | Milagre, perda definitiva da técnica e sacrifício da existência |

Os números dos demais poderes alimentam o criador nativo. Exemplos no ND 40:
Proteção Divina fornece RD 18 em sustentação, Amplificação fornece CD +11,
Reforço Ofensivo fornece 7d12 e Auxílio Evasivo fornece Defesa +13.
Os originais eram, respectivamente, RD 13, CD +8, 6d12 e Defesa +9 ou +5
em Fortitude e Reflexos. A alternativa de TR permanece manual. Amplificar
Impacto passa de 4d12 para 10d12 Após Ataque em um único crítico. Purificar
usa Curativo 5, remove todas as condições e um ferimento complexo, além
de curar 6d10, em vez do limite original de quatro condições com uma extrema.
Graça troca vantagem por bônus numérico nativo. As demais diferenças,
incluindo alcance, custo, ação e duração, estão discriminadas na auditoria.

Os custos por nível seguem as tabelas atuais: 0, 2, 5, 8, 12 e 20 PE,
Máxima ofensiva 25 PE. Custos de ativação e sustentação aparecem na ficha.
Custos escritos nos Personalizados exigem pagamento manual, pois texto de
custo não é débito automático. Os bônus de passivas são reservas permanentes,
não pagamentos novamente em cada reação.

## Invocações

Pilar e Artoria usam o criador de Invocações no Grau Especial, com os
atributos da versão final do PDF e escala do dono ND 40. Suas ações, PV,
Defesa e custo são calculados nativamente. A auditoria compara os números
do PDF com os modelos entregues. O Pilar usa Constituição na Defesa pelo
Estilo de Combate nativo, que também muda as jogadas, sem diferença numérica
neste modelo porque INT e CON são 30. O rótulo Colossal prevalece sobre o
texto inconsistente que ainda diz Enorme no modelo original.

Goetia, a habilidade, permite recriar invocações sem talismã, sem torná-las
Beast I. Recriação após exorcismo, ausência de talismã, Quimera apenas entre
bestas, selos, relações, resistência Radiante de Divine Enhancement,
imunidades de Demonic Saint Graph, independência por nove rodadas,
transformações de Saint Graph, Mana Burst, reserva de Artoria (10 PE),
Avalon (3d10+5), Cavalheirismo e aura de Defensor são procedimentos de mesa.
As Características dessas invocações os registram, sem prometer execução.
Corrupted Saint Graph requer que o mestre prepare uma ficha independente
adequada à invocação escolhida. Não há uma ficha de inimigo inventada aqui.

## Domínio e Máximas

Ars Paulina usa o regime oficial Sem Barreiras, DOM 5, três efeitos de
Amplificação de Técnica: CD +10 nos Feitiços, +5 dados e +15 de dano,
ignorar 15 RD e remover resistência. Dura oito rodadas e custa 25 PE antes
de modificadores. A área é definida pela mesa, conforme o motor atual.
Imunidade transformada em resistência e a interação dessa resistência com a
negação são resolvidas por alvo na mesa, sem aplicar uma remoção dupla.
Escadaria, pilares, círculo, trono e totem são a aparência do homebrew,
sem inventar paredes ou copiar os 200 metros da expansão de Goetia.

Ars Almadel Salomonis causa 35d12+150 pela criação nativa no ND 40, antes
do domínio. O original era 30d12 contra um alvo e 28d10 contra múltiplos.
O primeiro modo usa cálculo e rolagem nativos, o segundo conserva a
rolagem original e a resolução do mestre na mesma entrada, sem repetir a
habilidade. Ignorar imunidade e toda RD têm sinalizadores nativos restritos
a ela e a Subjugar. O alvo não é reduzido automaticamente a zero.

Preparação de vários dias com um Foco de Interlúdio, estar dentro do domínio,
contorno de anulações e desintegração somente a 0 PV são requisitos de mesa.
O contador de energia preparada auxilia o registro, sem bloquear o botão.
A recarga nativa de uma rodada não substitui a exigência de nova preparação.

Ars Nova exige os dez Anéis, duas rodadas de cântico com concentração,
decisão do mestre sobre o milagre, perda definitiva da técnica, uma rodada
como humano sem jujutsu e desintegração final. Não tem rolagem de dano.
O indicador genérico de recarga de Máxima não autoriza novo uso.
A consumação e o estado terminal da criatura são registrados manualmente,
sem apagar a ficha ou permitir que descanso reverta o sacrifício.

## Créditos, fonte e validação

PDF fornecido pelo autor, SHA-256:
`69f5ed0eb0edc5bdb331162949b9ccb7495577c6ce9b7c7d9d6a2681e60483ad`.
As páginas 41 a 43 contêm a OGL 1.0a e avisos do SRD. A transcrição desses
avisos fica em [afty-salomao-licenca.txt](afty-salomao-licenca.txt).
Não foram copiadas ilustrações. Os créditos e nomes não são uma declaração
de autorização adicional para publicar material de Fate ou de Tenebris.

O Livro externo não foi localizado em
`C:/Projetos/Grimorio/F&M 2.5.2 - Livro de Regras.md`, portanto o hash
esperado não foi confirmado. As tabelas foram consultadas na implementação
e documentação atuais, sem declarar nova auditoria do Livro.
O módulo de preparação contém somente dados e chamadas das fábricas existentes,
sem transformar testes em aprovação independente de regras.

Gerar novamente: `node scripts/preparar-salomao.mjs`.
Regressão: `node asserts/t-salomao.mjs`, incluindo o importador real,
restrições, reservas, domínio, efeitos dos Anéis, isolamento e desinstalação.
Confira também `npm run asserts`, `npx eslint src/systems/afty/` e
`npx vite build`. A ficha real foi aberta na prévia local para conferência.

## Arquivos e registro de controle

| Parte | Arquivos |
|---|---|
| Importação | `addons/salomao-rei-dos-magos.json`, `src/systems/afty/exports/salomao-rei-dos-magos.json` |
| Preparação e modelos | `src/systems/afty/salomao-rei-dos-magos.js`, `scripts/preparar-salomao.mjs` |
| Integração | Somente Acessórios Únicos e canais já existentes, sem alteração no motor |
| Regressão | `asserts/t-salomao.mjs` |
| Fonte e uso | Este guia, `afty-salomao-auditoria.md`, `afty-salomao-licenca.txt` |
| Documentação do motor | `afty-addons.md`, `automacao-dsl.md`, `afty-formulas-base.md`, `afty-status.md` |
| Controle AD-75 | `revisao-automacao/campanha.json`, `escopo.json`, `fontes.json`, `inventario.json`, `reconciliacao.json`, `salomao-1-0-proposta.json`, `salomao-1-0-1-proposta.json`, `salomao-1-0-2-proposta.json`, `salomao-1-1-0-proposta.json`, `salomao-1-2-0-proposta.json` |

A reconciliação inicial registrou 154 identidades próprias. A versão 1.0.1
acrescenta duas e retira seis ligadas à extensão abandonada, preservando o
histórico e os donos. Permanece uma divergência preexistente de 267 identidades de um
addon privado alheio ao pedido, que não foi registrado nem alterado aqui.
Isso afeta `t-reconciliacao-g00.mjs`, sem invalidar os asserts do Salomão.
O estado AD-75 aguarda auditoria independente, sem alegação de aprovação.

Validação inicial: ESLint e build passaram, 46 asserts específicos passaram
e 210 de 211 arquivos da suíte global passaram. A única falha é a
reconciliação global descrita acima. No navegador, Ars Paulina abriu,
consumiu 25 PE e mudou Ars Almadel para 40d12+165 e custo 20 PE.
O build exibiu os avisos existentes de versão do Node e tamanho do bundle.

Na revisão 1.0.1, 49 asserts específicos passaram, incluindo a ausência de
extensão no catálogo de itens e o bloqueio dos bônus sem a liberação nativa.
O motor de equipamentos está sem alterações em relação à main.
ESLint e build também passaram nesta revisão. A suíte global permaneceu
em 210 de 211 arquivos, com somente a divergência de inventário já descrita.
O Acessório Único equipado foi conferido no navegador.

## Revisão 1.0.2 da Restrição Celestial

A nomenclatura exibida segue a confirmação do autor. O id anterior foi
preservado para não duplicar a habilidade ao atualizar o pacote.

| Regra | Implementação existente |
|---|---|
| FOR, DES e CON reduzidos a 6, sem aumentos | Base 6 na ficha e limiteFixo 6 no addon, inclusive contra bônus e Aperfeiçoamento de Atributo |
| Limite natural de INT e SAB 30 | Base de limite 20 e limiteAtributo +10 na restrição, sem teto absoluto mental |
| PE máximo x1,5 | peMult 1.5 na restrição |
| Habilidades e aptidões proibidas | Ausentes nas escolhas da ficha, fiscalização de novas compras manual |
| Sem maestria em Luta e Pontaria, sem armas | Sem essas maestrias ou armas na ficha, fiscalização de alterações manual |

O limite natural não concede pontos de atributo. INT e SAB 30 continuam
sendo a alocação explícita desta criatura. Aperfeiçoamento de Atributo pode
levá-los a 32 pelo mecanismo nativo. O limite físico continua em 6.
Energia Reversa é permitida, a proibição recai em Liberação de Energia Reversa.

O autor confirmou multiplicar primeiro e descontar as reservas depois:
250 x 1,5 - 72 = 303 PE. Reservas das Passivas pertence ao repertório completo,
não à Restrição Celestial. Ao retirar ou acrescentar passivas com reserva,
ajuste essa soma na ação existente. A DSL não consulta automaticamente quais
Feitiços passivos foram adquiridos. Nenhuma primitiva ou fórmula foi criada.

Validação da revisão: 62 asserts específicos passaram.

Validação final da 1.0.2: 62 asserts específicos, ESLint e build passaram.
Suíte completa: 210 de 211 arquivos passaram, com somente a divergência
preexistente de 267 identidades do addon privado em t-reconciliacao-g00.mjs.
Reconciliação AD-75: quatro adições, duas remoções e oito atualizações,
sem mudança de proprietário ou aprovação independente. Motor e 2.5.2 sem diff.

## Requisitos narrativos nos Feitiços

O editor existente já permite alterar o requisito dos modelos adquiridos
do addon, sem modificar o pacote ou o motor. Em Dano, use a aba Trocas
e o campo Requisito: Fácil +1 dado, Médio +2, Difícil +3 e Impossível +5.
Registre a exigência narrativa na Descrição do próprio Feitiço.

Em Auxiliar, o modo Múltiplos Efeitos oferece Requisito nos parâmetros:
Fácil +2 PE, Médio +4, Difícil +6 e Impossível +10 no orçamento de efeitos.
Esse orçamento permite configurar efeitos, sem aumentar automaticamente
um efeito único e sem reduzir o custo de conjuração. Ao mudar de modo,
revise os efeitos e os parâmetros criados pelo editor.

É a mesma tabela de dificuldade usada pela adaptação mecânica do Mahoraga.
A progressão por narrativas é específica daquela habilidade. A versão 1.1.0 começa os 24 modelos compatíveis em Difícil. Curativos
também recebem os dados pelo cálculo nativo, conferido nesta revisão.
Passivos e Personalizados não recebem esses bônus por esse campo.

## Revisão 1.1.0: como editar os requisitos

Os modelos de Dano e Curativo usam Trocas, Requisito. Os dez Auxiliares já
chegam em Múltiplos Efeitos, com Requisito nos parâmetros de Base. Todos
esses modelos começam em Difícil, sem trava, e a narrativa da exigência
continua manual na Descrição. Impossível concede +5 dados em Dano/Cura
ou +10 PE de orçamento nos Auxiliares. Esses PE são para criar efeitos,
não para gastar ou recuperar na sessão. Edite também os efeitos para
utilizar o orçamento adicional. Custos de conjuração seguem as tabelas.

Os reforços adicionais dos Auxiliares e as mudanças de ação e alvos estão
discriminados na auditoria. Amplificar Impacto exige Ação Bônus. Proteção
Divina, Graça e Amplificação de Energia usam um alvo e concentração para
efeitos. Os demais dados gerais continuam 375 PV, 303 PE, CD 65 e ND 40.

A dificuldade não converte uma Reação em efeito constante automaticamente.
Sustentada e Transformação seguem suas próprias tabelas, espaços e custos.
Nenhum benefício dos Seis Olhos foi transferido aos olhos do Salomão.
Revisão dos 51 modelos e resultados atuais em afty-salomao-auditoria.md.

Validação da 1.1.0: 169 asserts específicos, ESLint e build passaram.
Navegador confirmou a edição manual de Difícil para Impossível nos dois
caminhos, Dano e Auxiliar, com os ganhos reais. Registro AD-75 atualizado
com 30 adições e 26 alterações, sem mudanças em outros donos ou aprovação
independente. Pacote e ficha pronta usam a mesma versão 1.1.0.

Suíte global da 1.1.0: 210 de 211 arquivos passaram. Única falha em
t-reconciliacao-g00.mjs, diferença preexistente de 267 identidades privadas
fora deste pedido (14061 registradas, 14328 vivas). Nenhum dado alheio foi
registrado ou alterado para ocultar a divergência.

## Revisão 1.2.0: reforços sustentados das passivas

O autor escolheu explicitamente usar efeitos sustentados nativos para
reforçar as passivas. As 19 entradas permanentes são idênticas à versão
1.1.0, conferidas por comparação integral. Foram acrescentados 15 modelos
Auxiliares, chamados Reforço Sustentado, mantendo as habilidades base.
São reforços temáticos desta adaptação, não uma regra adicional do PDF.

Cada reforço usa Múltiplos Efeitos, requisito Difícil editável, Ação Comum,
um alvo, duração Sustentada e dois efeitos diferentes. O primeiro usa o
nível da habilidade base, com mínimo 3 para esta adaptação. O segundo usa
Nível 2. Difícil rende +6 PE no orçamento, Impossível +10. Os efeitos
continuam respeitando seus níveis e custos nativos. Alterar a dificuldade
muda o orçamento, a distribuição dos efeitos é manual.

| Habilidade base | Nível do reforço | Efeitos calculados | Gasto/orçamento | Alvo |
|---|---|---|---|---|
| Condição Corporal: Clairvoyance EX | 3 | Bônus em Teste de Resistência 4, Aumento de Defesa 1 | 13/17 | Próprio |
| Divindade | 5 | Aumento de Classe de Dificuldade 11, Bônus em Testes de Ataque 3 | 25/31 | Próprio |
| Poder Divino | 3 | Aumento de Classe de Dificuldade 4, Bônus em Testes de Ataque 3 | 13/17 | Próprio |
| Precisão Divina | 3 | Bônus em Testes de Ataque 4, Bônus em Rolagem 2 | 13/17 | Próprio |
| Enxergar Intenções | 3 | Bônus em Rolagem 4, Bônus em Teste de Resistência 2 | 13/17 | Próprio |
| Visão Verdadeira | 3 | Bônus em Teste de Resistência 4, Aumento de Defesa 1 | 13/17 | Próprio |
| Territory Creation | 3 | Aumento de Classe de Dificuldade 4, Redução de Dano 7 | 13/17 | Próprio |
| Revelação | 3 | Aumento de Defesa 2, Bônus em Teste de Resistência 2 | 13/17 | Próprio |
| Previsão Aprimorada | 3 | Bônus em Teste de Resistência 4, Aumento de Defesa 1 | 13/17 | Próprio |
| Orientação Divina | 4 | Bônus em Rolagem 7, Bônus em Teste de Resistência 2 | 17/22 | Próprio |
| Divine Enhancement | 3 | Redução de Dano 10, Bônus em Teste de Resistência 2 | 13/14 | Uma invocação, aplicação na mesa |
| Independent Action | 3 | Aumento de Movimento 12, Redução de Dano 7 | 13/14 | Uma invocação, aplicação na mesa |
| Demonic Saint Graph | 3 | Bônus em Teste de Resistência 4, Redução de Dano 7 | 13/14 | Uma invocação, aplicação na mesa |
| Conjuração Perfeita | 3 | Aumento de Classe de Dificuldade 4, Bônus em Testes de Ataque 3 | 13/17 | Próprio |
| Conjuração Impecável | 3 | Aumento de Classe de Dificuldade 4, Bônus em Rolagem 2 | 13/17 | Próprio |

Os reforços começam desligados. Aplique-os pelas vagas nativas de
Sustentação, com custo de ativação e manutenção calculados pelo motor.
Encerrar o reforço retira seus efeitos e preserva a passiva. Não são
benefícios permanentes gratuitos nem novos usos de Reação. Os bônus
obedecem ao pool exclusivo existente, fontes iguais não somam livremente.

Divine Enhancement, Independent Action e Demonic Saint Graph fornecem
valores de Auxiliares para uma invocação. A transferência desses valores
à invocação é manual. O controle nativo ligado na ficha do dono aplica os
números ao dono, portanto não o use como automação do alvo invocado.
A criação dos três modelos calcula seus valores, sem inventar um vínculo
automático que o resolvedor atual não oferece.

Restrição Celestial não ganha um reforço numérico: FOR, DES e CON continuam
6, INT e SAB conservam limite natural 30 e PE x1,5. Os Anéis continuam
como Acessório Único condicionado a equipamento. Summoning EX e Goetia
conservam suas regras de invocação, sem prometer novos graus, imunidades
ou dispensa de custos por dificuldade. Não há equivalente numérico
Sustentado para reforçar diretamente esses quatro conteúdos.

A biblioteca passa de 51 para 66 modelos: 19 Passivos, 11 Dano, 25 Auxiliares,
três Curativos e oito Personalizados. O Repertório da criatura passa para
66 vagas específicas de Feitiço para incluir os 15 reforços preparados.
Em outra ficha, a aquisição da habilidade base e a escolha do reforço
seguem controle manual, sem um requisito de compra fictício. Totais em
repouso: 375 PV, 303 PE, Defesa 40 e CD 65. Motor e 2.5.2 sem alterações.

Validação específica: 311 asserts passaram, incluindo ativação, manutenção,
edição manual da dificuldade, limites da restrição e aumento real da Defesa.

Conferência no navegador da 1.2.0: selecionar Reforço Sustentado de Revelação
na Sustentação 1 elevou a Defesa de 40 para 42. Ações mostra ativação de
8 PE e manutenção de 2 PE por rodada após modificadores nativos. A seleção
da vaga liga os efeitos, mas não desconta energia automaticamente. Pague
a ativação e a manutenção pelos controles de PE, sem cobrar novamente
quando o pagamento já tiver sido registrado.

Validação final 1.2.0: 311 asserts específicos, ESLint e build passaram.
Suíte global: 210 de 211 arquivos passaram. Única falha preexistente em
t-reconciliacao-g00.mjs, 267 identidades privadas fora da tarefa
(14121 registradas, 14388 vivas). Reconciliação restrita ao AD-75: 60 adições,
sete atualizações e nenhuma remoção, sem aprovação independente.

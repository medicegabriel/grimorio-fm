# Origem Extra: Slime

Pacote importável: `addons/slime.json`, versão 2.0.2, revisado em 19/11/2026.

## Revisão 2.0.2

Pequeno Slime aplica +2 pelo canal `bonusPericia` com alvo `atr:presenca`.
Usa o atributo efetivo de cada perícia nos dois sistemas, inclusive quando
foi trocado manualmente. Vale fora de combate e na Alteração Parcial.
Metamorfose usada para assumir outra aparência e a Forma Monstruosa completa
suspendem o bônus. Ao retornar à forma natural, a fonte volta à perícia.

A aparência inicial pode ser configurada em Recursos de Origem do criador.
Durante o jogo, use Metamorfose: Outra Aparência em Ações > Biologia Slime.
A ficha registra essa escolha na sessão, inclusive fora de combate. Instinto
Monstruoso aplica o +1 de multiplicador no painel a todas as armas naturais
registradas, inclusive às de outra fonte, durante Forma Monstruosa.

## Revisão 2.0.1

Pequeno Slime passou a ser uma característica concedida pela origem. Produção
Acelerada de Energia continua como talento. Transformação Monstruosa exibe
as regras gerais no card e o texto de cada adaptação na respectiva opção.

Para atualizar, importe o JSON na biblioteca e atualize a cópia em Outros >
Addons da ficha. A atualização libera a vaga ocupada por Pequeno Slime. O
orçamento da Forma Monstruosa conta apenas os talentos comprados e acessíveis
que constam no pacote da ficha. A Coleção Biológica é preservada.

## Sistema híbrido 2.0

Esta seção substitui as instruções históricas abaixo quando conflitantes.
Base autorizada: addon local 1.2.0, preservado em `outputs/slime-v1.2.0.json`.
Especificação: `C:/Users/marcu/Downloads/CODEX_Origem_Slime_Hibrida_v2.md`.
As imagens originais não foram necessárias para substituir regras explícitas.

Na 2.0.0, os nove IDs dos talentos foram preservados. Transformação Monstruosa volta ao nível 1,
permitindo Alteração Parcial. Forma Monstruosa continua no 4, Predação no 6,
Selvageria no 12 e Monstro Supremo no 18. Aquisição segue vagas existentes.

| Categoria | Adaptações e nível mínimo |
| --- | --- |
| Condições Corporais | Agarrar, Arma Extra, Carapaça e Tentáculos 1, Brutalidade e Órgão Elemental 4, Veneno 6 |
| Feitiços Biológicos | Corpo Borrado 4, Divisão 6, Regeneração 10 |
| Técnica Corporal | Dilacerar 4 |

Na Origem do criador, Coleção Biológica registra criaturas, capacidades e
validação narrativa. `creature.slime.fontes` preserva identidade e vínculos.
Armas externas precisam de atestado de fonte na mesma área. Escolhas antigas
continuam salvas em escolhasTalento, mas ficam pendentes até validação.
Leitura optativa: somente pacote Slime 2.x e origem Slime em Afty/Player.

O painel Biologia Slime nas Ações controla seleção, parcial, forma completa,
Feitiços adicionados, fim de efeitos, confirmação de acertos, gastos pontuais,
regeneração e sacrifício. Sessão em `sessao.slime`, preservada ao recarregar.
Fim de combate e descanso encerram estados, sem reembolso. As capacidades
selecionadas no painel são propostas de ativação, não concedidas à ficha.

O pagamento usa gastaPe, consumindo temporários antes da reserva. A forma
completa custa 2 PE mais incorporações, com orçamento igual aos talentos Slime
realmente comprados e acessíveis. Vigor usa limite próprio BT. Parcial permite
uma sustentação. Regeneração custa 2 PE, ocupa 1 e usa controle de início de
turno uma vez por rodada, até 30 PV efetivamente curados. Dilacerar exige dois
acertos confirmados com garras no mesmo alvo e rodada. Divisão substitui grupo.

### Limites reais desta integração

As categorias biológicas são do painel da origem, não novos tipos globais de
Feitiço e não modelos Personalizados que fingem reproduzir as tabelas nativas.
Rolagens de ataque, dano, crítico, falha percentual, agarrão, retaliação,
comando dos Slimes, imunidades narrativas e aplicação em alvos são de mesa.
O painel apresenta armas criadas e alcance/elemento, sem inseri-las no inventário
nem emitir bônus permanentes no derive. Não somar manualmente esses efeitos
novamente se já houver um buff de mesa equivalente.

O painel oferece tipo físico, elemento e gasto de Vigor. Armas externas sem marca de garra não
habilitam Dilacerar. Não há verificação automática da ficha da criatura devorada.
Não é possível usar o painel só com o JSON num deploy sem estes módulos.

As mudanças deliberadas do briefing: custo por uso de Dilacerar, grupo único
de Divisão, níveis individuais e Alteração Parcial. Produção Acelerada permanece
sugestão manual. Instinto, Predação, Selvageria e Supremo conservam as regras.
Fonte exclusiva: texto colado pelo autor, adaptação preliminar inspirada em
Rimuru Tempest e Colecionador Monstruoso. Não é transcrição do Livro 2.5.2.

### Conferência da automação em 19/11/2026

O motor de efeitos recebe `rdTipo` e `imunidadeDano` para Venenoso, além
do voo de Metamorfose quando Asas Funcionais está ativo. A alocação de
atributos usa a regra nativa da origem. As imunidades às condições Sangramento
e Envenenado são de mesa. Desde a 2.0.2, Pequeno Slime fornece a fonte de
bônus às perícias de Presença conforme a aparência e a forma ativas.

A sessão de combate aplica custos, PV temporários de Vigor e cura de
Regeneração. O painel aparece na aba Ações padrão do G2 e calcula as armas
da forma, o crítico de Instinto, o alcance de Tentáculos e o elemento de
Órgão Elemental, para resolução de mesa. Os disparos conferem habilitação,
PE e usos, e informam o resultado.
Divisão controla o grupo e o sacrifício; a redução é aplicada pela mesa.
Produção Acelerada, Predação, Selvageria e Monstro Supremo não emitem efeitos
no motor nem têm resolução própria na sessão.

Ao encerrar Arma Natural Extra, a sessão encerra também as adaptações ligadas
a ela e libera suas parcelas do orçamento. Os PE pagos seguem consumidos.
Sessões antigas desconsideram adaptações que ficaram sem a arma extra.

## Instalação

Em `/Afty` ou `/Player`, abra Outros > Addons, importe o JSON e ligue o pacote
na ficha desejada. Selecione Slime na Origem e distribua os três pontos de
atributo. As cinco características são concedidas pela origem e os oito
talentos aparecem no grupo de Origem para compra individual. O Funcionamento
Básico Assimilação aparece no Perfil
Amaldiçoado. Ele reúne Assimilação e suas regras complementares,
sem descrições individuais dos talentos nem a narrativa da origem.

Na versão 1.1.2, a revisão editorial foi estendida à apresentação da origem,
às quatro características, aos nove talentos e às 11 adaptações. Textos mais
diretos, com custos junto dos efeitos e sem marcações Markdown que aparecem
literalmente nos cards. O Funcionamento Básico usa a mesma formatação simples.
Custos, condições, limites e distinção entre assimilar, desbloquear e ativar
foram preservados. A tela não foi acessada nesta revisão, a evidência visual
é a captura enviada pelo autor.

## Automação existente utilizada

- Três pontos livres de atributo, inclusive os três no mesmo atributo,
  respeitando os limites nativos do sistema.
- RD 5 contra dano Venenoso antes do nível 10. No nível 10, substituída
  por imunidade a esse tipo de dano.
- Estado Asas Funcionais em Estados de Combate. Com Em Combate ligado,
  fornece 9 metros de voo somente a partir do nível 4. Ação bônus para
  produzir ou recolher as asas permanece de mesa. Fora de combate,
  a permissão narrativa de voar continua, mas o interruptor não emite bônus.
- Requisitos de origem, nível e talentos anteriores são verificados.
  A aprovação do Narrador para Monstro Supremo continua requisito de nota.
- Transformação Monstruosa é adquirida uma vez. Suas 11 opções exibem as
  descrições das adaptações sem consumir novas vagas de talento. No híbrido,
  a disponibilidade vem da Coleção Biológica, após validação do Narrador.
- Forma Monstruosa conserva sua ação bônus, custo de 2 PE, duração de cena,
  arma natural 1d6 x2 e requisito de nível 4. O limite de adaptações por nível
  foi retirado conforme o adendo. Na 1.2.0, o gasto adicional em adaptações
  por ativação passa a ser limitado pelo número de Talentos de Origem Slime
  possuídos. Os 2 PE da forma-base ficam fora desse limite. Adaptações não
  contam como talentos. A soma dos custos e a cobrança continuam manuais.
- Corpo Borrado mantém duas seleções na ativação. Carapaça Espinhosa,
  Órgão Elemental, Tentáculos e Veneno Assimilado preservam suas repetições
  internas e restrições de armas. O seletor registra cada capacidade uma vez,
  enquanto quantidade de aplicações, armas, custos e ativação são de mesa.
  Não use a repetição de compra de talento para representar essas aplicações.

## Correção e atualização da versão 1.0.0

Na versão 1.2.0, Transformação Monstruosa exige Forma Monstruosa e nível 4.
As 11 entradas de `escolha.niveis` passam de 1 para 4. O resolvedor usa esse
campo para permitir marcações, não para conceder opções: sem seleção salva,
nenhuma adaptação é marcada, mesmo no nível 20. A marcação continua declarando
uma assimilação conferida pela mesa, sem comprovação automática da criatura.
Os espaços de registro não são um orçamento de ativação, nem novas compras.

Progressão: Produção Acelerada de Energia e Pequeno Slime no nível 1,
Forma Monstruosa, Transformação Monstruosa, Instinto Monstruoso e Vigor
Monstruoso a partir do nível 4, Predação Monstruosa no 6, Selvageria
Incontrolável no 12 e Monstro Supremo no 18, respeitando os talentos exigidos.
Instinto permanece compra individual. Mantidos os limites específicos de
Vigor, Veneno, Brutalidade e Predação. O autor confirmou manter a criatura
extraordinária de Monstro Supremo sob aprovação do Narrador em 19/11/2026.

O adendo enumera 11 adaptações, embora mencione dez em algumas frases.
Todas as 11 foram preservadas mecanicamente dentro de Transformação Monstruosa,
com conversão das frases de aquisição para seleção interna e retirada dos
pré-requisitos individuais de compra. Não há nível mínimo para cada adaptação.
O gatilho de Dilacerar continua exigindo dois acertos com garras.

Atualize o pacote para 1.1.0. Em fichas que já compraram adaptações separadas,
remova essas compras antigas e adquira Transformação Monstruosa uma vez.
Depois marque as capacidades realmente assimiladas. O addon não migra fichas
automaticamente nem decide quais compras antigas tinham assimilação válida.
Forma Monstruosa conserva o id anterior. A recuperação de PE permanece sugestão.

## Resolução de mesa

Os efeitos de todas as características e talentos foram preservados na revisão editorial.
O pacote não afirma executar automaticamente os comportamentos abaixo:

| Conteúdo | Controle necessário |
| --- | --- |
| Corpo sem Sangue | Imunidade a Sangramento convencional e a Envenenado no nível 10, com as exceções sobrenaturais do texto |
| Metamorfose e Assimilação | Aparências, ação comum ou completa, matéria disponível e registro da Coleção Biológica |
| Produção Acelerada de Energia | Gasto acumulado, início dos turnos, saldo recuperável e máximo de PE |
| Pequeno Slime | +2 nos testes de Presença apenas na forma natural, sem aumentar o atributo |
| Instinto Monstruoso | +1 no multiplicador crítico de armas naturais durante Forma Monstruosa |
| Forma Monstruosa | Ação bônus, 2 PE, arma natural 1d6 x2 e duração |
| Transformação Monstruosa | Assimilações, escolha das adaptações na ativação, repetições internas e soma dos custos |
| Predação Monstruosa | Criaturas diferentes, outros talentos, até três acúmulos, PV temporários e bônus nas armas naturais até o fim da missão |
| Vigor Monstruoso | Gasto adicional até BT, 3 PV temporários por PE e ausência de acúmulo entre ativações |
| Selvageria Incontrolável | Consciência a 0 PV e todas as regras de Portas da Morte |
| Agarrar Aprimorado | Arma escolhida, +2 para agarrar, gatilho de acerto e gasto de 1 PE uma vez por rodada |
| Arma Natural Extra | Arma adicional 1d6 x2 e ataque adicional com gasto de 1 PE uma vez por rodada |
| Corpo Borrado | Chance de falha de 25% ou 50% após confirmar acerto |
| Brutalidade Assimilada | Dados adicionais por resultado máximo e limite por dado original |
| Carapaça Espinhosa | Retaliação de 1d6 + Constituição, mais 1d6 por seleção adicional |
| Dilacerar | Dois acertos com garras na mesma criatura, 2d8 adicionais uma vez por rodada |
| Divisão Gelatinosa | 1d4+2 Slimes, ficha própria do texto, comandos, danos e sacrifício para reduzir dano |
| Órgão Elemental | Arma, elemento disponível e +1d6 por arma escolhida |
| Regeneração Monstruosa | Custo de adaptação e ativação distintos, uma vez por cena, 5 PV por turno até 30 |
| Tentáculos | Arma escolhida, dano de Impacto e alcance adicional de 3 metros |
| Veneno Assimilado | Arma escolhida, acerto, gasto e 1d12 de perda de vida uma vez por rodada |
| Monstro Supremo | Imunidades descritas, aprovação do Narrador e ignorar 20 de RD com armas naturais |

Por decisão do autor em 06/11/2026, a recuperação de 1 PE por turno permanece
explicitamente como sugestão do texto, sem recuperação automática.
Condições mentais, metabolismo convencional e poder extraordinário mantêm
a abrangência original, sem criar uma lista de equivalências não fornecida.

Não foram criados Feitiços Personalizados para representar talentos.
O conteúdo solicitado usa os catálogos nativos de Origem e Talentos de Origem.
Não há mudança de motor, fórmulas, DSL, categorias de habilidades ou da 2.5.2.

## Verificação

`asserts/t-slime.mjs` testa o JSON entregue com o validador real, requisitos,
11 opções sem gasto adicional de talentos, cálculo via deriveAfty nas duas regras, transições dos níveis
4 e 10, desligamento das asas e isolamento entre origens e catálogos.
O gerador `scripts/preparar-slime.mjs` recebe o caminho do texto original
como argumento e aplica a reorganização do adendo recebido. A origem tem
quatro características e o pacote nove talentos, com 11 adaptações internas.
130 asserts específicos passaram na versão 1.2.0, incluindo acesso ao talento,
ausência de adaptações concedidas automaticamente e espaços de registro no
nível 4. Conferência por código e testes, sem acesso à interface nesta revisão.

# Ficha Final do Afty (plano)

## Ações e Habilidades no estilo de Perícias (2026-11-08), na prévia

Pedido do autor: Ações e Habilidades estavam fora do padrão de Perícias, e o Pular e o Golpe Especial estavam feios.
- **Seções.** Mesmo cabeçalho em todas as listas (título de 17 px, altura mínima de 36 px, sem contagem no título), listas de fios sem caixa por linha
  (a caixa em Habilidades era o `.afty-linha` da Ficha vencendo o `:where` da correção de 06/11) e meta em tom secundário.
- **Pular.** Agora é uma seção (`PainelConteudo` com a prop `g2`, renderizado dentro de `AcoesG2` pela prop `painelConteudo`): título à esquerda e, na
  mesma fileira, a Direção e o Teste em segmentos, o alcance como número com fontes, as opções (Estímulo Muscular, Pulo Livre) como botões ligáveis e
  Iniciar Pulo como único botão cheio. Em curso mostra a distância e o Concluir Pulo. Estreito, o título e os controles dividem a mesma grade que quebra.
  Os verbos (`iniciaPulo`, `concluiPulo`) não mudaram, e a clássica segue com a apresentação de sempre.
- **Golpe Especial e a Mesa.** A linha da Mesa leva nome e estado na mesma fileira e toda ação é o mesmo botão de borda. Montar Golpe é o botão cheio
  (Abrir Golpe, quando ativo, volta ao de borda).
- **Índice de Ações.** Virou o mesmo segmento dos filtros de Perícias, sem contagens, e só aparece com quatro seções ou mais.
- **Habilidades.** O filtro por efeito é um segmento só e a busca tem 38 px.
- **Altura.** O caso S1 de Dano ficou em 783 (1280x800 com a compacta, limite 800) e 1021 (768x1024, limite 1024).
- Efeitos não foi tocado.

## Jogadas de Ataque fora da ficha de Player (2026-11-07)

A lista Jogadas de Ataque (Corpo a Corpo, A Distância, Amaldiçoado) não aparece mais na ficha de Player: nem no criador, nem na Ficha Final (clássica e G2),
nem na busca global. O Acerto do jogador mora na Arma e no Feitiço. Divergência de tela `jogadasDeAtaqueNaTela`, com `mostraJogadasDeAtaque(sistema)`.
A criatura segue com a lista. O derive não mudou.

## Redesenho do cabeçalho e de Perícias do G2 (2026-11-07), na prévia

Pedido do autor: o G2 tinha o retrato reduzido a um avatar de 80 px, a placa de identidade crescendo além do nome
(no Arcane, a coluna inteira) e Perícias em Ataques e Resistências lado a lado, Outros e uma grade de Perícias com o nome
longe do botão. Aplicado só na prévia isolada, na porta 5330. Integração, promoção e publicação seguem sem autorização.

- **Cabeçalho.** `CabecalhoG2.jsx` ganhou `.e-corpo` (placa e faixa) e o retrato (`.e-moldura`) saiu da placa e virou irmão do corpo:
  uma moldura retangular de 112 px (104 abaixo de 1120 px, 84 no telefone) na altura do corpo inteiro. A identidade (`.e-ident`) tem a
  largura do nome (`justify-self: start`, coluna `fit-content`), o ponto separador da linhagem vai no fim do item anterior e o ícone de aviso
  é `inline-block`. Os recursos são um grupo de quatro medidores com rótulo sobre número. Quebras: 1120 px (recursos descem para segunda fileira da
  placa) e 720 px (retrato estreito ao lado do nome, quatro recursos numa fileira). Nenhum gancho de tema saiu (`.afty-cabecalho`, `.afty-nome`,
  `.e-ident`, `.e-moldura`, `.afty-retrato`, `.afty-vital`).
- **Perícias.** Duas colunas de leitura a partir de 820 px de ABA (contêiner, a compacta aberta conta): testes à esquerda (Ataques, Resistências,
  Outros), Perícias à direita. Uma coluna no celular. A linha é uma grade de colunas fixas (marca, nome, metas, botão). O treino se distingue pelo
  destaque da linha (`data-treino`: Treinada com barra fina, Mestre com barra grossa), a palavra fica para leitor de tela e o chip "Mestre"
  repetido saiu. Crít só aparece quando difere de 20 ou tem mais de uma fonte. Contagens saíram dos títulos, exceto "N de M" com filtro.
  Busca, filtros, fontes dos números e todas as operações de Outros (Executar, Resistir, teste simples) foram preservados.
- **Altura de Perícias (2026-11-08).** Linha de 40 px com ponteiro fino (42 no toque, botão de 40) e, em coluna única, a chave Testes / Perícias
  mostra um grupo por vez (a busca global troca o grupo). Em 820 px de aba ou mais a chave some e os dois grupos aparecem. Conteúdo de Perícias em
  fichas de Player: de 1293 para 1182 px no desktop e de 2195 para 1380 px no celular (Ações, de 300 a 1785 px, e Equipamentos, de 330 a 1200 px).
- **Altura.** O cabeçalho grudado ficou mais baixo: S1 1280x800 com a compacta, fundo da primeira linha de Dano de 859 para 797 (limite 800).
- **Pintura em baixa especificidade.** Tudo que é pintura nova usa `:where(.e-g2)`, como na correção de 06/11.
- Prop opcional `abaInicial` em `AftyFichaG2` (padrão `acoes`), usada só pelo link direto da prévia (`&aba=pericias`).
- Relatório, comparativos e roteiros em `.audit/redesenho-g2-20261107/`. Asserts: seção 8 de `asserts/t-abas-g2-previa.mjs` (60 asserts).

## CSS Personalizado e editor, entrega autorizada em 06/11

O lote de CSS/editor foi autorizado pelo autor depois do parecer. A aparência
das superfícies contratadas do G2 usa seletores com especificidade de uma classe.
As condições ficam em `:where`, preservando o contexto de cada componente.
O CSS do usuário permanece no seu `@scope` e vence o empate pela proximidade,
inclusive em números, aba ativa e botão de preparo. Layout mantém seus seletores
próprios. Não foi criado prefixo obrigatório para o usuário, camada global ou
reforço generalizado de prioridade. Hover, foco e marcas de seleção preservados.

Seletores e Prompt IA distinguem clássica, G2 e invocação. Os nomes privados
`e-/m-/f-` continuam internos. O contrato existente ganha apenas:

- `.afty-consulta`, painel de consulta do G2.
- `.afty-historico`, invólucro do histórico de efeitos.
- `.afty-vital-conteudo` e `.afty-vital-valores`, conteúdo e valores do medidor G2.
- `[data-afty-estrutura="g2"]`, raiz da ficha G2.

O gancho de valor do cabeçalho também alcança o botão que mostra o número,
quando ele abre fontes. O padrão de títulos/números do G2 continua Bahnschrift,
agora pelo token `--afty-fonte-display`. O seletor de fonte existente grava esse
token junto de fonte, título e número. O raio do tema escala proporcionalmente
os cantos, preservando círculos e o desconto de 1 px entre cartão e cabeçalho.
O formulário também deriva `--afty-raio-peq` do raio escolhido.

O painel compartilhado tem diálogo nomeado, Esc, ciclo de Tab e retorno do foco.
Seletores têm fundo transparente e quebram linha no telefone. Reset oferece
Restaurar enquanto o painel permanece aberto. O hook `useGravacaoTema` guarda
tema e callback atuais por referência, grava após 600 ms e descarrega na saída
real. Em `pagehide`, `flushSync` permite ao armazenamento do App concluir antes
da navegação. Limpezas de cada edição apenas cancelam o timer, sem nova gravação.
O laço antigo de callbacks recriados continua impedido.

Alter deixa de impor largura de campo ao valor textual do G2 e permite duas
linhas no medidor estreito. Controles do cabeçalho podem quebrar em 320 px ou
quando a fonte é personalizada, mantendo a fileira padrão em 390 px.

Provas e limites em `.audit/correcao-css-g2-20261106/RELATORIO.md`. Abertura diária,
rotas, integração das três abas e publicação não foram alteradas. Barra 9/10.

### Tema de duas faces e recurso próprio (2026-11-16)

Só a estrutura G2, em `/Afty` e `/Player`. Detalhe na sessão do dia em `docs/afty-status.md`.

- **Duas faces.** Um CSS livre que cita `[data-afty-face` faz a raiz levar `data-afty-face="1|2"` e o cabeçalho ganhar o botão
  `.afty-face-botao`. A face mora em `aparencia.face`. Com o token `--afty-face-virada` (por exemplo `2800ms`) a troca tem duração: a raiz
  leva `data-afty-virando="saindo"` e depois `"chegando"`, e a camada `.afty-virada` (tela cheia, por cima de tudo, sem estilo do app) existe
  nesse intervalo. A face troca no meio. Sem o token, ou com menos movimento no sistema, é imediata. Exemplo: `docs/tema-dehya.css`.
- **A face segue a Transformação (2026-11-26, a ficha da Li Bao).** Com `--afty-face-segue: transformacao` em qualquer bloco do CSS
  livre (lido do texto por `segueATransformacao`, como o `temDuasFaces`), ligar uma Transformação na aba Efeitos vira para a face 2 pela
  mesma virada, e desligar volta para a 1. Decisões do autor: vale para criatura e personagem, o botão continua trocando à mão (a
  Transformação manda só quando muda), e vale o interruptor GRAVADO, com ou sem combate (`transformacaoLigada`, que lê o interruptor
  por Feitiço e a vaga de Sustentação). Ao abrir a Ficha a face só acerta, sem virada, porque a Transformação pode ter mudado com a
  Ficha fechada. Uma mudança no meio de uma virada entra logo depois dela.
- **O estado da ficha para o tema (2026-11-26).** Com tema ligado, a raiz do G2 leva o que a ficha vive, para o CSS reagir sem JavaScript
  (`ficha-estado-tema.js`):
  - `data-afty-nivel-pv`, `data-afty-nivel-pe` e `data-afty-nivel-alma`: `cheio`, `normal`, `baixo` (até a metade), `critico` (até um
    quarto) e `zerado`;
  - `data-afty-pv-temporario="sim"`;
  - `data-afty-estado-vital` (`morrendo`, `estabilizado`, `morto`) e `data-afty-estado-alma` (`danificado` a `destruido`);
  - `data-afty-combate="sim"` e `data-afty-transformacao="ligada"`;
  - `data-afty-condicoes` (os nomes das Condições em slug, para `~=`), `data-afty-dominio` (a fase) e `data-afty-exaustao`;
  - as variáveis `--afty-pv-fracao`, `--afty-pe-fracao` e `--afty-alma-fracao`, de 0 a 1, só de leitura.

  O que está em repouso não entra.
- **A camada de efeito (2026-11-26).** `.afty-camada-efeito` é filha da raiz e existe sempre com tema ligado. É fixa, de tela cheia, sem
  clique, e fica acima do cabeçalho grudado (40) e abaixo dos painéis (1000 em diante). O app nunca a pinta, e ela some na impressão.
  É o lugar do tema para vinheta, brilho ou gif que reage ao estado, com `::before` e `::after` livres. Com menos movimento no sistema
  as animações dela param, mas um gif não para, e por isso a regra 17 do Prompt IA pede `@keyframes`. Imagem e gif entram por URL
  pública `https`, nunca `data:` (regra 3).
- **Recurso próprio.** `creature.recursoProprio = { nome, max }` é uma barra a mais, sempre a última, editada em Mais Opções, Recurso
  Próprio. O corrente é da sessão (`proprioAtual`), gasta e recupera só pelo painel da barra, e nenhum descanso mexe nele. Ganchos de tema:
  `[data-afty-vital="proprio"]`, `[data-afty-proprio="<nome>"]` e o token `--afty-proprio`.
- **O Controle do Tema (2026-12-16, a ficha do Chrollo).** Duas peças que o tema declara pelo próprio CSS, no mesmo princípio das duas
  faces, e que o jogador mexe na placa. Decisões do autor: vale para criatura e personagem, só no G2, e o valor mora no tema e viaja com a
  ficha (nuvem, export e link).
  - **Medidor.** Um CSS que cita `var(--afty-medidor` cria o fio `.afty-medidor` (um `input range` de 0 a 100) logo abaixo do nome. A
    raiz leva `--afty-medidor` de 0 a 1 e `data-afty-medidor-faixa` de 0 a 10. O valor mora em `aparencia.medidor`. Ao arrastar, o fio
    escreve a variável direto na raiz (sem re-render da Ficha) e só o fim do gesto (soltar, tecla, sair do foco) passa pelo `setTema` e pela
    gravação de 600 ms. O autor pediu a passagem "de pouquinho em pouquinho", que as duas faces não davam.
  - **Interruptores.** Um CSS que cita `[data-afty-interruptor~="roda"]` cria o botão `.afty-interruptor-botao` com
    `data-afty-interruptor-nome="roda"` ao lado do nome (até quatro, na ordem do CSS). Ligado, a raiz leva `data-afty-interruptor="roda"`,
    vários nomes separados por espaço. Os ligados moram em `aparencia.interruptores`, só `true` sob nome já em slug. O ícone é do app
    (`CircleDot`) e o tema pode desenhar o próprio.
  - Embutida, sem tema e `?semcss` não têm nenhum dos dois. Lógica em `ficha-tema.js` (`temMedidor`, `medidorDe`, `faixaDoMedidor`,
    `interruptoresDoTema`, `interruptoresLigados`), regra 18 do Prompt IA, asserts em `asserts/t-tema-estado.mjs`. Exemplo:
    `docs/tema-chrollo-fushiguro.css`.

### Tema sobre fundo não chapado (2026-11-14, A1 a A7 de `docs/tema-g2-problemas.md`)

Correções que o tema da Ignia revelou. Só a estrutura G2 (`efeitos-g2.css`, `ficha-tema.js` e
cinco JSX do G2): a clássica, o criador e o Encontro não mudaram. Vale para `/Afty` e `/Player`,
que dividem o código (pergunta ao autor registrada no fim do relatório). Nenhuma classe nem token
foi renomeado ou retirado (D-103): tudo entrou somando.

- **Fundo do cabeçalho repintável (A3).** O degradê de 6 px transparentes em cima mora em
  `.afty-cabecalho:where(.e-ficha-g2 > header)`, uma classe de especificidade, e o
  `.afty-cabecalho` do tema vence pela proximidade do escopo. Consequência visível: os temas que já
  pintavam `.afty-cabecalho` e eram ignorados no G2 passaram a aparecer (Hora Azul, os dois Cão
  Divino e o Abe no Seimei).
- **A barra de rolagem não pinta fundo no G2 (A2).** `.afty-log:where(.e-ficha-g2 *)` é
  transparente e mostra o fundo do cabeçalho. Com isso o fio do `::after` grosso ou com brilho passa
  inteiro, e no preset Pergaminho a sombra da placa deixou de ser cortada por um retângulo claro
  atrás da barra. O `z-index: 45` ficou, por causa do histórico que desce dela.
- **Barras grudadas (A1).** Classe de contrato nova `.afty-barra-grudada` na busca de Habilidades
  (`.e-ferramentas`), no título "Ativos" (`.x-rola > .x-cabeca`) e nos dois rodapés de registro.
  Dois tokens, fora do `TOKENS_DOC` (não entram no formulário, vivem com reserva no CSS):
  `--afty-fundo-grudado` (fundo da faixa, padrão `--afty-fundo`) e `--afty-peca-grudada` (base
  opaca do campo, do filtro e dos botões dentro dela, padrão transparente). Receita para fundo com
  figura, a escolhida pelo autor: o véu,
  `--afty-fundo-grudado: color-mix(in srgb, var(--afty-fundo) 85%, transparent)` com
  `--afty-peca-grudada: var(--afty-card)` (a lista rolada fica apagada por baixo). A faixa
  `transparent` (pedaços da lista nos vãos entre as peças) só quando o autor do tema pedir. No
  tema padrão a faixa segue opaca. O fundo da faixa fica
  em `.afty-barra-grudada:where(.e-g2 *)`, uma classe de especificidade, e a classe sozinha no tema
  o repinta. A cor
  própria de cada peça virou imagem por cima da base, então o hover continua. O `.g-filtro-compacta`
  não tem quem o use no JSX (CSS morto), e ficou de fora.
- **Placa com nome próprio (A4).** A placa ganhou `.afty-placa` e manteve `.afty-cabecalho` (o
  autor decidiu manter as duas). O `MAPA_G2` mostra o aninhamento e a regra 15 do prompt ensina a
  separar as duas. O fio do `::after` só a faixa do topo desenha: na placa ele está escondido por
  `.afty-placa:where(.e-ficha-g2 *)::after { display: none }`.
- **Orçamento das abas (A5).** `.afty-log` na linha das abas é `flex: 1 1 560px; max-width: 600px`:
  a quebra decide pela base de 560, e a barra cresce até os 600 de antes. O orçamento das abas numa
  coluna de 1244 px subiu de cerca de 630 para cerca de 670 px.
- **A6 não reproduz.** Os cartões de Habilidades têm `overflow: hidden` e cortam o canto da barra do
  título. O `overflow: clip` lido pela sonda era do cartão de Dano da aba Ações (`.m-secao`), que
  também corta no raio.
- **Guarda descolada da placa (A7).** `.afty-guarda:where(.e-ficha-g2 *)`: vão de 8px até a placa,
  canto `calc(var(--afty-raio, 12px) * 10 / 12)` e `position: relative`, que a põe acima da sombra
  da placa. Só o G2; a clássica segue colada. Classe de especificidade, então o `.afty-guarda` de
  um tema a repinta (a Ignia mantém a flâmula).

Prompt para IA: regras 13 e 14 revistas (orçamento de 670 px e a receita dos tokens), regra 15 nova
(os dois cabeçalhos). Bancada nova: `design.local/g2-tema.mjs` (qualquer tema, `--listras`,
`--todas`, `--rolagem`, `--alvo=`), `g2-lote.sh` e `g2-compara.mjs` (antes e depois pixel a pixel).

## Agora na Mesa como seção única, 23/10

O autor pediu repensar o refinamento anterior. A composição atual usa uma
seção comum, sem cartões individuais, com nome/estado abrindo o painel e
ação direta à direita. Cabeçalho e divisórias seguem a linguagem dos grupos
do G2. Contadores, pendências, rascunhos e operações preservados. No telefone,
lista contínua com alvos de 40 px. Nova avaliação visual fica com o autor.
Lint/build, 52 asserts, 94 checks de leiaute, 53 de interação e 50 da Mesa
passaram. S1 agora em 792/800 e 928/1024 nos 331 px. Evidências e limites em
.audit/mesa-unificada-g2-20261022/RELATORIO.md. Somente MesaG2.jsx e CSS
alterados, dist diário preservado. Integração sem autorização própria,
barra antiga 9/10. As seções abaixo registram os ajustes anteriores.

## Refinamento visual de Agora na Mesa em 22/10

Autor pediu elevar a aparência da faixa. Cartões mais largos, tipografia
das linhas da ficha, setas ao fim do nome e ações à direita de nome e estado.
Somente CSS. Na largura de 1064 px, nove cartões em três colunas e 192,55 px
de altura, antes 207,09. Lint/build aprovados, leiaute focado 94/94 e controles
conferidos. S1 em 788/800 e 962/1024 nos 331 px. A faixa densa S2 fica maior
com a compacta em 1280, de 201 para 302 px. Registro e evidências em
.audit/refino-mesa-abas-g2-20261022/RELATORIO.md. Integração ainda sem
autorização própria, barra antiga 9/10 preservada.

## Retoque das bordas em 22/10

Pedido posterior à reconferência: cantos uniformes em Rápido e Dano.
abas-g2.css centraliza o raio das seções em 12 px e arredonda o fundo do
cabeçalho em 11 px, acompanhando a borda interna. Vale nas três abas da
prévia, sem mudança de altura ou interação. Conferido de 390 a 2560 px,
incluindo compacta aberta. Lint e build isolado aprovados. Registro em
.audit/ajuste-bordas-abas-g2-20261022/RELATORIO.md. Integração ainda sem
autorização própria, barra antiga 9/10 intacta.

## Reconferência encerrada em 22/10, integração aguarda autorização

Reconferência independente concluída pelo Codex em 22/10. Outros em Perícias,
destinos únicos da busca, filtros, rolagens, foco e callbacks atuais confirmados.
Linhas de armas com colunas comuns confirmadas, inclusive Raio Negro em amostra
sintética separada. Nenhuma correção adicional de produto necessária.

Provas próprias: 52 asserts específicos, lint e build isolado aprovados,
181/181 ajustes, 94/94 leiaute focado, 39/39 complemento e 21/21 temas e
compatibilidade. Suíte 225/227, somente as duas falhas históricas.
S1 segue 788/800 e 956/1024 na coluna efetiva de 331 px. Fontes e dist
diário preservados por hash. Prévia na 5330, 5173 não tocada.

Parecer: C:/Projetos/Grimorio/REVISAO-AJUSTES-PREVIA-TRES-ABAS-20261022.md.
Evidências: grimorio-tracker/.audit/revisao-codex-ajustes-g2-20261022/.
Restante já aprovado preservado. Próxima etapa: integração nas rotas normais,
ainda dependente de autorização própria. Barra antiga 9/10 intacta.
Sem commit, push, merge ou deploy.

Os registros abaixo descrevem as etapas anteriores. A reconferência não está
mais pendente e foi retirada da fila em docs/a-fazer.md. Permanecem a folga de
12 px de S1, Dano abaixo da dobra em S2, livro no telefone, DOM das abas retidas
e limites do armazenamento da casca isolada.

## Continuação em 22/10: outro Codex assume a reconferência

Os dois ajustes foram entregues pelo Claude, seção 8 de
`.audit/previa-abas-g2-20261021/RELATORIO.md`. Claude ficou sem tokens e
o autor pediu continuação em outro chat do Codex. Falta reconferência
independente, não nova construção. Contexto completo em
C:/Projetos/Grimorio/PROMPT-CODEX-CONTINUAR-PREVIA-TRES-ABAS-G2-20261022.md.
Restante aprovado e integração ainda depende de autorização própria.

## Ajustes do aceite aplicados, 21/10 à noite: aguardam reconferência

- **Outros mora em Perícias** (`PericiasG2.jsx`), numa seção própria entre os testes e a
  lista de perícias, fora do filtro de treino e da busca local. `CartaoManobra` foi
  movido sem mudança de conta ou verbo.
- **Busca**: o G2 da prévia usa `alvosDaBuscaG2` (`abas-g2/busca-g2.js`), que troca só a
  aba dos destinos `manobra:` e acrescenta os destinos da prévia. `alvosDeBusca`
  continua da clássica e do Encontro.
- **Linhas de Dano** em colunas comuns: `.m-secao-dano` é contêiner e grade, e cada
  linha é subgrid dela.
  - O arranjo vale para a seção inteira, nunca para uma linha. Uma fileira a partir de
    720 px, nome sobre metas com os alvos ao lado de 560 a 719, e três fileiras abaixo.
  - Ao integrar, manter a decisão na seção. Uma linha não pode quebrar sozinha por
    causa da própria fórmula.
- **Colunas de Ações**: duas só com conteúdo nas duas. Uma ficha só de armas fica numa
  coluna.

Relatório na seção 8 de `.audit/previa-abas-g2-20261021/RELATORIO.md`.

## Aceite visual das três abas, 21/10: dois ajustes solicitados

Restante aprovado pelo autor. Outros, incluindo Manobras e Concentração,
deve passar de Ações para Perícias, com a busca global acompanhando no G2.
As linhas de armas devem usar uma distribuição uniforme na mesma largura,
sem Azamaru crescer por quebrar os botões para uma segunda linha sozinha.
Claude aplica na prévia isolada e Codex reconfere. Encaminhamento em
C:/Projetos/Grimorio/PROMPT-CLAUDE-AJUSTES-ACEITE-TRES-ABAS-G2.md.
Integração continua dependendo de autorização própria posterior.

## Prévia das três abas no G2, 21/10: revisada, aguarda aceite visual

Codex concluiu a revisão independente sem novo bloqueio técnico na amostra.
47 asserts específicos, lint e compilação isolada aprovados. Suíte completa
225/227 com as duas falhas já registradas. Percursos e medições próprios em
C:/Projetos/Grimorio/REVISAO-PREVIA-TRES-ABAS-20261021.md e
`.audit/revisao-codex-abas-g2-20261021/`. O aceite visual e a autorização
própria de integração continuam com o autor.

Ações, Perícias e Equipamentos do G2 moram em `ficha/abas-g2/` e só entram
com a prop `previaAbasG2` do `AftyFichaG2`, desligada por padrão. Nenhuma
rota passa a prop: quem abre `/Afty` ou `/Player` vê as abas de sempre.
Executor isolado em `.audit/previa-abas-g2-20261021/`, servido em
http://127.0.0.1:5330/, com relatório e roteiro de aceite em `RELATORIO.md`.

Contratos que a integração precisa manter:

- **Disponibilidade é por operação.** `abas-g2/rolagem-g2.js` tem
  `prepararRolagem`, a sequência que o `rolar` fazia antes de sortear
  (Especialização, Custo de Vida, propriedades da arma, rerrolagem de cura),
  agora pura. O `rolar` passa por ela, e cada botão pergunta a ela. O
  motivo da recusa (`motivoDaRecusa`) lê os campos da etapa que recusou.
- **Técnica Máxima: Usar não é Rolar.** Recarga e PE decidem o Usar. A
  rolagem do uso pago só respeita as travas de `travaDoFeitico` (validade,
  Técnica Inata, Ritual fora de Pronto, Custo de Vida).
- **Aba escondida fica montada e congelada** (`aba-congelada.jsx`): com
  `hidden`, `inert` e memo que pula o render. O último render antes de
  esconder fecha os flutuantes pelo contexto `VisibilidadeDaAba` (em
  `ui/`, padrão visível, então os outros consumidores de `useFlutuante` não
  mudam). O foco que estava na aba vai para o botão da aba de destino.
- **Rápido do G2** lê `sessao.favoritos` contra habilidades e equipamentos,
  na ordem salva, sem apagar chave sem destino (`rapido-g2.js`).
- **Golpe pela Preparação** dos Efeitos (decisão 2A): a célula da Mesa usa
  os mesmos verbos da `EntradaDoPreparo`.

Medido no build da prévia: S1 com o Dano inteiro em 1280x800 com a
compacta e a barra de rolagem real (788 de 800). 331 px úteis sem corte nem
estouro. S2 deixa o Dano 110 px abaixo da dobra. As três abas montadas
somam de 230 a 580 nós de DOM, sem tarefa longa. Ver o relatório para a
lista completa e as pendências.

## Ajustes do teste real, 21/10: largura e fechamento da leitura

Cabeçalho e corpo do G2 compartilham `.e-pagina`, incluindo a largura da
compacta. A coluna tem teto de 1280 px, 1440 px em janelas a partir de 1920,
e 1760 px a partir de 2400. A consulta respeita a margem externa. Até 720 px,
a compacta aberta ocupa o palco e a coluna fica montada, escondida até
recolher. Não há zoom de fonte, mudança no motor ou na apresentação clássica.

Na aba completa, clicar fora de um detalhe o fecha, sem encerrar o buff.
Outro cartão resolve sua própria seleção. Controles internos não fecham a
leitura, e uma consulta ou flutuante aberto tem prioridade sobre esse gesto.
Fechar um ajuste não confirmado descarta o rascunho, sem custo.

20 checks de interação e 17 medições de layout aprovados, de 390 a 2560 px.
196 asserts focados, lint e build aprovados. Evidências em
`.audit/ajustes-teste-real-g2-20261021/`. Disponível na 5173 após atualizar.
Teste visual do autor pendente, barra 9/10 preservada.

## Revisão vigente, 20/10: fechamento funcional aprovado tecnicamente

Codex reconferiu as cinco rotinas na completa e compacta, seus contratos de
sessão, igualdade com a clássica, navegação, persistência, layout e Pacotes.
Nenhum novo bloqueio identificado. 986 asserts focados, 495 conferências
efetivas de interface, lint/build aprovados. A suíte completa reproduziu só
as duas falhas da base (224/226 arquivos). Relatório atual:
`.audit/revisao-codex-fechamento-g2-20261020/REVISAO-CODEX.md`.

552 hashes preservados durante a revisão, sem edição de produto pelo Codex.
Teste real e aceite visual continuam com o autor, inclusive o cabeçalho
ainda alto em 390 px. Não refazer o lote nem promover o G2 automaticamente.
Clássica padrão, G2 prévia, barra 9/10. Sem commit, push, merge ou deploy.
Revalidar depois de eventual integração do remoto. Registros abaixo são
históricos e não reabrem correções encerradas.

## Fechamento funcional do G2 (2026-10-20): implementado, aguarda revisão e teste

Autorizado pelo autor e executado por Claude a partir de
C:/Projetos/Grimorio/PROMPT-CLAUDE-FECHAMENTO-FUNCIONAL-G2.md. As cinco
rotinas rodam no G2 sem a Apresentação Anterior (que fica no menu só como
comparação), na completa e na compacta quando há ação correspondente. Mesmos
verbos, mesma sessão e mesmo derive, sem motor novo. Revisão independente do
Codex e teste real do autor continuam pendentes, o marco 10 não está
declarado e a barra segue em 9/10. Clássica padrão, G2 prévia.

| Rotina | Caminho no G2 | Módulos |
|---|---|---|
| Imitação | Efeitos > Adicionar > Imitação (ficha com `res_imitacao`, Perfeita incluída) | `ImitacaoG2.jsx`, `imitacao-logica.js` |
| Concedido pelo Mestre | Efeitos > Adicionar > Fonte Externa > Concedido pelo Mestre | `ConcedidoG2.jsx`, `concedido-logica.js` |
| Buff de Mesa | Efeitos > Adicionar > Fonte Externa > Buff de Mesa | `BuffDeMesaG2.jsx`, `buff-mesa-logica.js` |
| Exaustão desde zero | botão Exaustão no cabeçalho dos Ativos e ícone no painel compacto | `ExaustaoG2.jsx`, `exaustao-logica.js` |
| Sangramento | Ativos > cartão da condição > Ajustar > Perda de Vida XdY | `VisaoG2.jsx` (`PerdaDeSangramento`), `mesa-verbos.js` |

Regras que valem para o lote:

- Selecionar, consultar e abrir NUNCA gravam. Imitação: só Confirmar Cópia troca
  a cópia. Buff: só Criar Buff cria, e o rascunho mora em `tela.catalogo`
  (nunca na sessão). Exaustão: abrir o painel não muda o contador.
- Cada ação opera sobre a sessão vigente por id, e a recusa não grava nada.
  `perdaPorSangramento` rola uma vez fora da operação, para a conferência e a
  gravação verem o mesmo total, aplica direto na Vida e registra rolagem e evento.
- `sessao.buffs` guarda registros recebidos, instâncias de Pacote e buffs de
  mesa: criar ou tirar um buff de mesa mexe só nele (por id).
- O "+" inicial da expressão do buff é descartado antes da conferência do DSL
  (`+2` não passa pelo avaliador e valia 0 calado). A conferência recusa vazio,
  expressão inválida, canal desconhecido e invocação desconhecida sem gravar.
- Layout estreito: o catálogo e o detalhe do Ativo respondem à largura do
  contêiner (`@container`), o cabeçalho em 721 a 1180 px junta valores e Agora, e
  em 390 px a moldura e os recursos ficam mais compactos. Em Combate ligado lê
  pelo texto do tema. Tudo escopado em `.e-g2`.

Provas e limites: `grimorio-tracker/.audit/fechamento-funcional-g2-20261020/RELATORIO.md`.

## Reconferência atual, 20/10: PA-I4 encerrado

PA-I1 a PA-I4 encerrados na revisão técnica do escopo entregue. 750 asserts
focados, 98 conferências de interface (22 dev, 76 produção), 1024/1440,
lint/build passando. Prazos próprios/herdados contam, cada parte termina
sem levar a outra, instâncias antigas não são reescritas e o detalhe as
mostra como manuais quando não têm contador. Recarga, Reativar e as duas
apresentações G2 e a clássica conferidos. 36 hashes preservados durante os
testes. Sem novo bloqueio identificado nesta correção.

Relatório atual: `.audit/revisao-codex-pai4-20261020/REVISAO-CODEX.md`.
Próximo passo: teste real do autor com pacote de suporte e aliado. Sete
leituras anteriores e cobertura Só Consulta/sem representação continuam
separadas. A decisão dos prazos próprios já foi dada. Clássica padrão,
G2 prévia, 9/10 preservado. Sem edição de produto, commit/push/merge/deploy
pelo revisor. Estados abaixo são históricos.

## Revisão atual de PA-I3, 20/10/2026

PA-I3 do exportador atual reconferido: 727 asserts, 86 conferências do fluxo
em dev/produção, 48 de regressão em produção, 14 da compacta, lint/build
passando. As duas ordens de término funcionam, com recarga e reativação.
Os 36 hashes da entrega permaneceram iguais durante a revisão.

Resta PA-I4, P2: benefício que herda rodadas da opção fica sem contador se
outro tem prazo próprio. A importação aceita esse arquivo válido e Reflexos
continua +9 após a virada em vez de voltar a +7. Reproduzido por função e
interface, G2/clássica, 1024/1440. O formato gerado atualmente declara todos
os prazos e passa. Corrigir somente o prazo efetivo e contador na nova
instância. Não reabrir PA-I1/PA-I2/PA-I3 ou a decisão de prazos próprios.

Relatório: `.audit/revisao-codex-pai3-20261020/REVISAO-CODEX.md`.
Clássica padrão, G2 prévia, 9/10 preservado. Teste real e sete leituras
anteriores pendentes, pergunta 8 resolvida. Nenhuma edição de produto pelo
Codex. Registros abaixo são históricos.

## Reconferência dos Pacotes para Aliados (2026-10-20)

PA-I1 e PA-I2 encerrados pelo Codex na correção entregue. 706 asserts focados,
96 conferências de interface no total (48 dev, 48 produção, 1024/1440), seis
provas de função, lint e build aprovados. Os 33 hashes da entrega permaneceram
iguais durante as verificações. Sem edição de produto pelo revisor.

Pendência localizada PA-I3: a opção mista de Defesa por ataque e TR de uma
rodada mantém ambos por prazo de uso. Na reprodução própria, Reflexos +7 sobe
para +9 e continua +9 após três viradas no G2 e na clássica. O autor respondeu
em 20/10: cada benefício termina no próprio prazo. A pergunta 8 está resolvida,
a implementação e a reconferência de PA-I3 estão pendentes. As outras sete
leituras e o teste real continuam pendentes.

Relatório atual: `.audit/reconferencia-codex-pacotes-20261020/REVISAO-CODEX.md`.
Benchmark reexecutado: com oito opções, Confirmar 31 a 32 ms, ativar nona 54 a
58 ms, sem tarefa longa nesses casos. No cenário sem pacote uma tarefa de
57 ms. Não declarar ausência universal de travadas. Clássica padrão, G2 prévia,
9/10 do projeto anterior preservado. As devoluções abaixo são históricas.

## Revisão dos Pacotes para Aliados (2026-10-20)

Lote devolvido por PA-I1, maior condicionado a combate cobre o menor que
deveria valer fora de combate, e PA-I2, Feitiço de um ataque convertido em
uma rodada na exportação. Reproduzidos por interface em dev/produção e
1024/1440, com arquivo real. Devolutiva executável em
C:/Projetos/Grimorio/DEVOLUTIVA-CLAUDE-PACOTES-ALIADOS.md.

677 asserts existentes passaram, lint/build ok. Nas 64 conferências próprias,
54 passaram e dez falhas repetem os dois defeitos. Suíte integral e benchmark
da entrega não repetidos pelo Codex. As sete leituras de regra continuam
sem aprovação. Nenhuma interferência detectada do outro chat: 33 hashes da
entrega iguais antes e depois das verificações, sem edição de produto pelo
revisor. Evidências em .audit/revisao-codex-pacotes-20261020/.

## Pacotes para Aliados (2026-10-19)

Pedido do autor: o suporte concede cinco a oito fontes, ou mais, e registrar cada
uma no receptor é trabalhoso. Escopo novo, na prévia do G2, sem reabrir os nove
marcos. A clássica mostra os números e as linhas das instâncias.

**Três coisas separadas.**

| O quê | Onde mora | Quem grava |
|---|---|---|
| Pacote do suporte (a receita: fonte e escolhas) | `creature.pacotesAliados` = { emissorId, pacotes } | Para Aliados, Salvar e Exportar |
| Biblioteca do aliado (opções validadas, por emissor e pacote) | `creature.pacotesRecebidos` | Recebidos, Importar Pacote |
| Instância ativa (benefício e prazo de uma opção) | `sessao.buffs`, registro `rec` com `pacote` | Ativar, Encerrar, a virada e o descanso |

As duas primeiras moram no personagem: sobrevivem à recarga, ao descanso e ao
export e import da ficha inteira. `App.jsx` grava cada campo pelo `update` com
merge, e o criador apaga as duas chaves do que salva, então um rascunho antigo não
as sobrescreve. O emissor tem id próprio (`emi_...`), e não o da ficha, que muda
quando a ficha é importada.

**O arquivo** (`ficha/pacotes-aliados.js`, módulo folha) é JSON versionado
(`formato`, `versao` 1, pacote com id e revisão, emissor, opções com id). É dado:
os números chegam prontos, calculados com os atributos e as escolhas do EMISSOR, e
o receptor nunca reavalia fórmula. A leitura copia campo a campo por lista branca e
recusa com motivo: canal fora da lista, valor não numérico, infinito ou zero, alvo
que a ficha do receptor não conhece, condição que o motor não avalia, duração,
regra de acúmulo e ids. Opção ruim fica de fora com o motivo, e o arquivo sem
nenhuma opção boa é recusado inteiro. Mesmo pacote de novo não duplica, revisão
nova atualiza, revisão antiga não sobrescreve, e dois emissores convivem.

**As famílias** (`ficha/pacotes-familias.js`) usam o resolvedor que o Afty já tem,
com o derive do emissor SEM sessão (um estado ligado agora não muda o pacote):

| Família | Resolvedor | Acúmulo no aliado (`tipoFonte`) |
|---|---|---|
| Aura do Bastião, Comandante e Evoluída | texto do livro, p. 174 e 175, com o `au` efetivo | `catalogo`, a mesma origem para as duas versões |
| Feitiço Auxiliar | `resolveAuxiliaresAtivos` sobre uma cópia com só ele ligado, e o prazo pelo `umGolpe` resolvido de cada efeito | `feitico` (Passivo gerado, pool de Feitiços) |
| Auxílio de invocação para Aliados | `auxiliosLigadosDa` sobre uma mesa com ela em campo | `auxilioInvocacao`: soma, e o mesmo auxílio vale uma vez |
| Aura de invocação | `aurasLigadasDa`, idem | `auraInvocacao`: auras iguais não acumulam, vale a maior |
| Novo Estilo das Sombras | grupos da Técnica resolvida pelo derive (`aliadosCalculados`) | `estilo` (mesmo grupo dos Feitiços) |
| Habilidades de Suporte | texto de cada uma | `catalogo` |
| Definição à mão | o que o suporte escreve, marcado como tal | `catalogo` com origem, `feitico` ou `outro` |

**No receptor**, a instância passa pela tradução de sempre (`ficha/ficha-recebidos.js`),
agora com alvo e condição por benefício e as três regras novas, para o G2, a
clássica, o Encontro e os derives de comparação. O custo é do emissor: nada é
cobrado do aliado, e o rodapé do cartão só informa. O prazo começa ao ativar, só
`rodadas` é contado pela ficha, e alcance, manutenção, cena e uso aparecem como
prazo de mesa (no G2 e na linha da clássica). O descanso encerra o que não é
permanente (`terminaNoDescanso`).

**A condição decide quem disputa (PA-I1, 2026-10-20).** O "vale o maior" que a
tradução faz fora do motor (catálogo, auxílio, Aura numérica e Aura de Dano) só põe
na disputa o benefício cuja condição vale agora no receptor, pela regra do motor e
com o combate do próprio receptor. Um +5 Só em Combate da mesma origem não cobre
mais o +3 sem condição fora de combate, e a condição segue na linha do vencedor até
o derive final. O Feitiço e o Estilo já eram certos: lá a disputa é do motor, que
avalia o `quando` antes do pool.

**Um ataque não é uma rodada (PA-I2, 2026-10-20).** "Imediatas, cujo benefício irá
durar por um ataque ou por uma rodada apenas" (p. 216). O Feitiço Imediato cujo
efeito o motor resolve como de um ataque (a marca, a Reação de Defesa e RD, também
dentro do Múltiplos Efeitos) sai com prazo de uso ("Por Um Ataque"): a virada não o
encerra, e o jogador encerra. A ficha não conta ataques.

**Cada benefício no próprio prazo (PA-I3, 2026-10-20, decisão do autor).** O
Múltiplos Efeitos Imediato pode misturar um efeito de um ataque (a Reação de
Defesa) com outro de uma rodada (TR). Cada benefício leva o prazo do efeito de onde
saiu (`efeitosDoAuxiliarPorEfeito`, só leitura, a união é a lista do resolvedor),
no campo `duracao` do benefício, quando difere do prazo da opção. A instância
guarda a cópia e, no de rodadas, o contador dele: a virada desce cada um (no Encontro, o fim do turno de quem aplicou, regra de 2026-11-17 em `docs/afty-encontros.md`) e tira só
o que zera, e a instância sai quando não sobra benefício (`partesDaInstancia`,
`semParteDaInstancia`). No G2, o detalhe lista cada parte com quem encerra, o
Encerrar Parte tira só a de um ataque, o Encerrar tira o Feitiço inteiro, e a
Linha do Tempo tem a barra da parte de rodadas. A linha da clássica diz o prazo de
cada benefício. Arquivo e instância antigos, sem o campo, seguem com o prazo da
opção.

**O prazo herdado também conta (PA-I4, 2026-10-20).** O formato aceita o prazo
comum na opção e uma exceção no benefício, e isso vale o mesmo que um prazo em cada
benefício (o exportador escreve sempre um em cada). A instância nova resolve o prazo
EFETIVO de cada benefício (`beneficiosComPrazoEfetivo`: o próprio, ou o herdado da
opção) e cria o contador de todo benefício cujo prazo efetivo é em rodadas. Antes só
o prazo escrito no benefício ganhava contador, e o que herdava as rodadas nunca
saía na virada. Nada é reescrito: a opção da biblioteca fica como veio, e a
instância que já estava ativa sem contador segue como está, mostrada na tela como
parte de encerramento manual (`rodadas|sem contador`) e não como contada pela
ficha. O resumo da opção e o da importação dizem o prazo efetivo de cada benefício.

**Verificação.** `asserts/t-pacotes-aliados.mjs` (189: 29 da correção de PA-I1 e
PA-I2, 21 de PA-I3 e 23 de PA-I4). Percurso completo no Chrome (dois suportes e um
aliado em contextos separados, arquivo real): 65 de 65, o roteiro da devolutiva com
48 de 48, o de PA-I3 com 43 de 43 e o de PA-I4 com 54 de 54, em dev e em produção,
em 1024 e 1440. Desempenho em produção, Player 30 com oito recebidos ligados: sem
tarefa longa observada. Números e limites em `.audit/pacotes-aliados-20261019/`,
`.audit/pacotes-aliados-correcao-20261020/`, `.audit/pacotes-aliados-pai3-20261020/`
e `.audit/pacotes-aliados-pai4-20261020/`.

## Reconferência independente do G2-I1 pelo Codex (2026-10-19)

G2-I1 encerrado. Marcos 8 e 9 concluídos por amostra na base local. A clássica
permanece padrão e o G2 prévia até o teste real do autor, marco 10. Relatório:
`.audit/revisao-codex-g2-i1-20261019/REVISAO-CODEX.md`.

- 303 asserts focados, 36 conferências próprias de interface e 21 das funções
  do Encontro passaram. O Encontro não foi exercitado pela inclusão de
  registro na interface. Minamoto mantém 89 nas duas apresentações.
- Os 17 hashes da correção conferem antes e depois. Lint Afty/App e build
  aprovados. Suíte completa: 222/224, com as duas falhas anteriores de
  t-prodigio e t-reconciliacao-g00. Não declarar suíte inteiramente verde.
- Desempenho próprio: 26 operações em dez contextos dev/produção com Fonte
  Externa, incluindo ficha densa e sequência sem pausa. Sem ativação perdida
  ou pausa de dois segundos na amostra. G2 em produção: 29 a 43 ms do
  ponteiro ao cartão e dois quadros. Tarefas longas residuais chegam a 94 ms
  em dev e 72 ms em produção. A amostra de Catálogo contém também um Feitiço
  recebido. As medidas de 54 ms da entrega abaixo não são um teto universal.
- Nenhum código de produto ou dado do autor foi alterado pelo revisor. A
  versão anterior não foi reexecutada pelo Codex. O aceite de uso real é do
  autor, e os seis commits remotos à frente ainda precisam de integração e
  revalidação antes de publicar. Servidor de produção para o teste em
  http://127.0.0.1:5321/Afty?ficha-g2=1 ou /Player?ficha-g2=1.

## Correção do G2-I1 e corte previsivo das fatias (2026-10-19)

**G2-I1 corrigido.** Um registro de Fonte Externa (`rec: true` em `sessao.buffs`, por
exemplo Feitiço recebido de Defesa +7) só era traduzido pelo G2 (`prepararCalculo`).
A ficha anterior, o Encontro e os derives de comparação de `ficha-buffs.js`
derivavam a sessão direto e ignoravam o registro: Minamoto 89 no G2 e 82 na
clássica, na mesma sessão.

A interpretação passou a morar num módulo único, `ficha/ficha-recebidos.js`
(`calcularRecebidos(ficha, sessao, derivarFn)`), que é folha: não importa derive,
ponte, React nem CSS. A função de derive vem de quem chama, e a ficha traduzida é
guardada por identidade para a guarda do derive acertar. A tradução é idempotente.

| Consumidor | Como passa a usar |
|---|---|
| G2 | `prepararCalculo` em `efeitos/recebidos.js` delega ao módulo, mesma API |
| Ficha anterior | `AftyFichaClassica.jsx` chama `calcularRecebidos` no memo do derived, sem importar nada de `efeitos/` |
| Encontro | `derivarCombatente` em `encontros/usar-encontro-afty.js`, sem addons por combatente |
| Delta e saldo | `ficha-buffs.js` deriva pela mesma tradução |

Defeito extra achado no caminho: o `deltaDosEstados` creditava o "Defesa +7" a cada
estado ligado, na aba Buffs do G2 e na da clássica. Corrigido junto.

**Provas.** `asserts/t-g2-fonte-compat.mjs` (52): Feitiço, catálogo, Outra Origem, dois
aplicadores, buff antigo, idempotência, delta e saldo, Encontro, recarga, expiração e
descanso, com guarda estática contra consumidor novo que derive `buffsSessao` sem a
tradução. Revertendo cada um dos três pontos (ficha-buffs, Encontro, clássica) o assert
falha. No Chrome, código final: **47 de 47** verificações em 8 casos (Feitiço +7 em
Minamoto, Player 30 e Calamidade, Outra Origem com e sem somar, catálogo repetido, dois
aplicadores, expiração por rodada, recarga, volta ao G2, sem erro de página). Antes, com o
código antigo: Minamoto 89 contra 82, e as outras duas fichas também divergiam
(46 contra 39 e 77 contra 70). Evidências em `.audit/correcao-g2-i1-20261019/`.
O Encontro foi provado só na função (não há caminho de interface que ponha um registro
na sessão de um combatente), e não declaro esse percurso testado no navegador.

**Fatias com corte previsivo.** A devolutiva do Codex notou que o orçamento de 30 ms
"não preempta um derive": a fatia rodava um passo e continuava enquanto o tempo gasto
fosse menor que 30 ms, então um passo de 38 ms (dois derives) caía numa tarefa de 60 a
80 ms. Agora há um lugar só para o corte, `ficha/fatias.js` (`avancaFatia`, folha): o
corte prevê o próximo passo pelo anterior, e o pior caso é o custo de um passo. Os três
ganchos (consequências, delta dos estados, projeção da Linha do Tempo) usam ele. Com uma
Fonte de Catálogo, a conta tem dois derives (o de base e o final): `aquecerTraducao`
adianta o de base, que já é guardado, e os geradores devolvem o controle entre os dois.
O resultado final não muda, e o `t-g2-desempenho` (30) prova isso.

**Medida com Fonte Externa registrada** (Minamoto, mesmo roteiro, tarefas longas pelo
PerformanceObserver, `.audit/correcao-g2-i1-20261019/perf-fonte.mjs`):

| Cenário (G2) | Antes do corte previsivo | Depois |
|---|---|---|
| Feitiço recebido, abrir a Preparação e confirmar sem pausa | nenhuma | nenhuma |
| Feitiço recebido, duas ativações em sequência | nenhuma | nenhuma |
| Dois registros de Catálogo, produção, confirmar sem pausa | 4 tarefas, 50 a 67 ms (soma 223 ms) | 1 tarefa de 54 ms |
| Dois registros de Catálogo, produção, duas ativações em sequência | 5 tarefas no dev (soma 273 ms) | 1 tarefa de 54 ms |

Fica uma tarefa de cerca de 54 ms com dois registros de Catálogo: é o derive síncrono do
número que a tela precisa pintar (base e final), que não dá para adiar sem mostrar um
valor velho. Nas ativações em sequência nenhuma ativação se perdeu (os três estados
ficaram ligados na sessão). Espírito de Luta e Conhecimento Aplicado são estados sem
custo, então não geram evento no Histórico, como esperado. A ficha anterior, com os
mesmos registros, ficou sem tarefa longa. O antes não foi reexecutado pelo Codex e não há
aceite de desempenho do autor.

**Verificação.** Lint de `src/systems/afty` e `src/App.jsx` limpo, `vite build` ok.
`npm run asserts`: 222 de 224 arquivos ok, com as mesmas duas falhas da linha de base
(`t-prodigio`, que passa isolado, e `t-reconciliacao-g00`). `t-ordem-modulos` (36) e
`t-revisao-g00` (35) passam, com os dois módulos novos classificados em `escopo.json`.
Progresso: o marco 8 volta para reconferência e o 9 segue pendente.

## Revisão independente da integração (2026-10-19)

Devolvida por G2-I1: Fonte Externa de Defesa +7 é contada na prévia e ignorada
na clássica para o mesmo registro da sessão. A clássica permanece padrão,
conforme decisão de 17/10. Correção na fila e na devolutiva compartilhada.
Relatório do Codex: `.audit/revisao-codex-integracao-g2-20261019/auditoria.json`.

52 de 53 verificações funcionais e 244 asserts focados passaram, assim como
build e lint reexecutados. Em 42 operações atuais medidas não houve pausa de
dois segundos, com tarefas longas residuais de 57 a 80 ms em alguns casos.
Essas medidas têm condições e método próprios e não repetem o antes da
correção. Não substituem teste real nem aprovam o lançamento. Progresso 7/10,
compatibilidade devolvida e aprovação final da revisão pendente.

## Integração do G2 na aplicação (2026-10-19)

Lote da Fase 2: o G2 aprovado foi integrado em `ficha/AftyFichaG2.jsx` e
nos módulos de `ficha/efeitos/`. **Continua prévia**: o padrão diário é a
ficha anterior (`AftyFichaClassica.jsx`) e o G2 abre só com `?ficha-g2=1`
em /Afty e /Player, por decisão do autor de 17/10. Promover depende da
revisão independente e do teste do autor (marcos 9 e 10, não declarados aqui).

**O que o G2 integrado cobre.** Cabeçalho (placa, recursos Vida, Energia,
Alma e Preparo, busca, descanso, menu), Habilidades e consulta, Efeitos
completa e compacta, catálogo, Preparação, Linha do Tempo, Encerrados e
Histórico. Toda troca de aba (clique e teclas 1 a 6) passa por `ui.irPara`.

**Estado e persistência.**
- Os metadados das operações moram na própria sessão da Ficha, no campo
  `operacoes` = {eventos, ativacoes, reusos, pvConcessoes, encerrados}.
  `daSessao` e `paraSessao` (em `efeitos/sessao-g2.js`) fazem a ponte com a
  mesa das operações puras. Nada de armazenamento paralelo.
- As operações são atômicas (`operaNaMesa` e `confirmaNaMesa` em
  `useModeloG2`): a prova roda na mesa de agora, a confirmação roda de novo
  dentro do `atualiza` e o evento só nasce depois do sucesso.
- A preferência de estatísticas do cabeçalho vive em
  `creature.preferenciasFicha.estatisticasCabecalho` (versão 1, ordem,
  ocultas), com export e import (`ficha/ficha-preferencias.js`, módulo folha).
- A virada de rodada registra renovação e cobrança como fatos separados
  (extensão aditiva de `proximaRodada`, via `avancaRodadaComRegistro`). Idêntica
  à base em 7 cenários (`.audit/integracao-g2/virada-compara-saida.txt`).
- O Surto (`usarEfeitoEspecializacao` em `ficha/ficha-especializacoes.js`)
  foi verificado. **O arquivo não é rastreado** e deve seguir junto com os
  demais desta relação.

**Apresentação Anterior.** O menu do cabeçalho tem, por item, a antiga
`AbaBuffs` para o que o G2 ainda não cobre: Imitação, Concessão do mestre,
Exaustão a partir de zero, Sangramento e buff de mesa. A aba Efeitos mantém o
id `buffs` (gancho de tema).

**Escopo de CSS.** `.e-g2` (conteúdo), `.e-layout`, `.e-lado` e `.e-portal`.
A placa do cabeçalho também leva `afty-cabecalho` para o tema e o CSS livre
funcionarem. `--afty-ficha-topo` é medido por ResizeObserver.

**Fronteiras mantidas.** Sem alias @motor ou @v2, sem porta 5200, sem global
de teste ou amostra. `t-ordem-modulos` passa (36). `src/components/` e o
Grimório 2.5.2 intocados. Fórmulas, custos e requisitos não mudaram.

### Desempenho ao ativar efeitos

**Causa medida.** O derive é o custo da interação. Um único "Confirmar
Ativação" fazia 14 derives (ficha, prova e confirmação da operação, prévia,
saldo, quatro viradas da Linha do Tempo), e dois blocos faziam um derive por
efeito ligado dentro do render (as consequências do G2 e o delta dos estados
da aba Buffs, esta também na ficha anterior).

**Correções, sem mudar nenhuma conta.**
1. `efeitos/ponte.js`: `derivar` guardado (WeakMap por ficha, Map por chave de
   combate, buffs e `opcoesDeriveDaSessao`, teto 16, LRU). Saldo e delta
   reescritos sobre ele.
2. `consequenciasEmPassos` (`efeitos-dados.js`) e `useConsequencias`
   (`gestor-logica.js`): gerador fatiado em 30 ms, a resposta antiga vale até
   a nova chegar.
3. `deltaDosEstadosEmPassos` (`ficha-buffs.js`) e o gancho
   `ficha/usar-delta-dos-estados.js`, nas duas apresentações.
4. `projetarViradasEmPassos` (`g2-linha-do-tempo.js`) e o gancho
   `useProjecao` em `LinhaDoTempoG2.jsx`: a previsão chega depois do clique,
   em fatias.
Cada gerador dá o mesmo resultado final de rodar tudo de uma vez, e
`asserts/t-g2-desempenho.mjs` (23) prova isso.

**Medida (Chrome, mesmas fichas, tarefas longas pelo PerformanceObserver).**

| Cenário | Antes | Depois |
|---|---|---|
| Dev, Calamidade, 14 efeitos ligados, desligar um, G2 | 258 a 366 ms de tarefa longa | nenhuma (pintou em 255 a 310 ms) |
| Dev, o mesmo, ficha anterior | 149 a 172 ms de tarefa longa | nenhuma (pintou em 149 a 152 ms) |
| Produção, Minamoto, confirmar ativação, G2 | cerca de 152 ms | 90 a 199 ms, sem tarefa longa |
| Produção, Calamidade, confirmar ativação, G2 | sem medida | 133 a 149 ms, sem tarefa longa |

O derive restante (cerca de 90 ms por confirmação no dev) agora roda em
fatias entre quadros. Os tempos em produção variam entre execuções e não
devem ser lidos como ganho de latência pura: o ganho é não bloquear a página.
Evidências em `.audit/integracao-g2/perf/` e nos scripts `perf-ativar.mjs`,
`calam-medida.mjs` e `perfil-incl.mjs`.

**Verificação.** `npm run asserts`: 220 de 223 arquivos ok. Falham
`t-prodigio` (ok isolado, falha só na suíte) e `t-reconciliacao-g00`, as duas já
falhavam na linha de base, mais `t-revisao-g00`, que apontou o módulo novo sem
classificação e foi corrigido em `escopo.json` (35 ok). Lint de
`src/systems/afty` e `src/App.jsx` limpo, `vite build` ok. Hashes em
`.audit/integracao-g2/hashes-finais.txt`.

### Desempenho nos cliques e na volta a Habilidades (2026-12-05)

**Sintoma.** Uma pequena travada ao clicar em botões de `/EraDeOuro`, reproduzida na produção `d94d53f`.

**Bancada.** Build de produção isolado (`--outDir` fora do repositório, `VITE_SUPABASE_*` vazias), Chrome com GPU (Playwright,
`channel: "chrome"`, `headless: false`), perfil Pixel 7 e desktop 1440x900, CPU estrangulada pelo CDP. Ficha sintética da Guilda
com 120 Habilidades de Conjurador (123 linhas na aba), sem login. Cada clique mede a duração do Event Timing (até o quadro pintado)
e o `Performance.getMetrics` do CDP (JS, estilo e layout) até dois quadros depois. Antes e depois foram alternados corrida a corrida,
três corridas por perfil. Os scripts ficaram no scratchpad da sessão, fora do repositório.

**Causa 1: a volta a Habilidades.** A aba não fica montada entre visitas (`ABAS_RETIDAS` guarda só Ações, Perícias e Equipamentos),
então cada volta monta as 123 linhas de novo. No celular com CPU 4x a volta era uma tarefa só: cerca de 70 ms de render do React
(componentes e nós), cerca de 105 ms de estilo e layout, que o `useLayoutEffect` de rolagem do `useEfeitosG2.js` adianta ao escrever
`scrollTop`, e cerca de 25 ms de pintura. A maior parte do estilo e do layout era de linhas fora da tela.

**Correção 1.** `efeitos/efeitos-g2.css`: `content-visibility: auto` na linha de Habilidades (`.e-habilidades .e-grupo-lista > .e-linha`),
com `contain-intrinsic-size: auto 45px` (61 px para a linha com controles no telefone, que quebra) e `overflow-clip-margin: 6px`, que
mantém o anel de foco inteiro (sem a margem, a contenção de pintura cortava o topo e a base). Manter a aba montada foi descartado:
mostrar de novo uma aba oculta paga estilo e layout outra vez, e a aba usa `data-lista` e `data-rolavel`, que o `aba-congelada.jsx`
proíbe nas abas retidas.

**Causa 2: todo clique que muda a sessão.** O `comAddons` (`efeitos/ponte.js`) chamava o `aplicarAddons` duas vezes por mudança (o
pacote do repertório no `useModeloG2` e o derive que não estava guardado), sempre com a mesma lista. Cada chamada reconstrói os
catálogos e roda os validadores: cerca de 28 ms por clique no celular 4x numa ficha da Guilda (oito pacotes nativos), e mais com
Addons de fora.

**Correção 2.** O `comAddons` guarda a lista aplicada e a `epocaAddons()` logo depois dela. A mesma lista (o `hidratarFicha` a guarda
por ficha, então ela chega com a mesma identidade) não é aplicada de novo. Qualquer outra aplicação (criador, outra ficha no
Encontro, escopo de ficha que troca os ids) sobe a época e volta ao caminho de sempre.

**Medida: mediana do INP em ms, antes / depois.**

| Ação | Celular 4x | Desktop 4x |
|---|---|---|
| Primeira entrada em Habilidades | 496 / 432 | 464 / 360 |
| Voltar a Habilidades (de Ações, 15 voltas) | 192 / 128 | 192 / 112 |
| Voltar a Habilidades (de Perícias) | 160 / 128 | 176 / 112 |
| Filtro Todos em Habilidades | 128 / 96 | 128 / 96 |
| Em Combate com Habilidades aberta | 144 / 112 | 128 / 112 |
| Em Combate com Ações aberta | 96 / 80 | 96 / 80 |
| Encerrar Meu Turno com Ações aberta | 112 / 96 | 112 / 96 |
| Trocar entre Ações, Perícias e Equipamentos | sem mudança (32 a 64) | sem mudança (32 a 64) |

Na volta pelo celular 4x, o estilo caiu de 60 para 27 ms e o layout de 40 para 13 ms, e o JS ficou em cerca de 54 ms. No Em Combate
com Habilidades aberta, o JS caiu de 160 para 120 ms. No desktop sem estrangulamento o INP fica no degrau de 32 ms nos dois builds, e o
trabalho da volta caiu de 34 para 21 ms. Numa ficha de Lutador de 72 linhas, a volta no celular 4x foi de 128 para 96 ms.

Com quatro Addons públicos de `addons/` na ficha (`stark`, `vampiro-mascara-de-pedra`, `sem-tecnica-liberto`, `flugel`), uma corrida no
celular 4x: o JS do Em Combate subiu para 184 ms antes da correção e ficou em 136 depois, e o do Fora de Combate foi de 98 para 63 ms
(na ficha sem esses pacotes, 76 e 69). Antes da correção o custo por clique crescia com os Addons da ficha.

**Primeira entrada.** Num perfil novo do navegador, cerca de 100 ms da primeira entrada são compilação de shader da GPU (uma tarefa
de 183 ms no `CrGpuMain`, no flush da rasterização, com o renderer parado esperando o quadro). Com um perfil persistente, a mesma
primeira entrada foi de 216 ms na primeira abertura para 112 ms na segunda (desktop 1x). Bancada em perfil novo superestima a
primeira entrada.

**Busca global e teclado.** A busca global continuou levando à linha, marcada e na tela, em desktop e celular, inclusive numa linha de
116 px que quebra no telefone. A navegação por setas mantém o anel de foco igual ao de antes.

**O que segue em aberto.**
- O derive em si (cerca de 60 ms por mudança de sessão no celular 4x) é o maior custo dos cliques fora de Habilidades e não mudou.
- A volta ainda paga cerca de 55 ms de JS para montar as linhas.
- No telefone, a estimativa erra nas linhas muito altas (110 a 154 px): a barra de rolagem cresce um pouco na primeira descida (3930
  contra 4065 px na ficha de Lutador). As linhas visíveis sempre aparecem.
- CSS do usuário que desenhe sombra ou contorno mais de 6 px fora da linha de Habilidades fica recortado.
- Login, nuvem e fichas reais não foram medidos.

## Interface diária e prévia do G2 (2026-10-17)

Por pedido do autor, a interface anterior voltou a ser o padrão em `/Afty`
e `/Player` enquanto o rework está incompleto. `ficha/AftyFicha.jsx` escolhe
`AftyFichaClassica.jsx`, restaurada da cópia anterior à integração em
`.audit/integracao-g2/base/src_systems_afty_ficha_AftyFicha.jsx`.

O trabalho parcial foi preservado integralmente em `AftyFichaG2.jsx` e nos
módulos de `ficha/efeitos/`. A prévia abre com `?ficha-g2=1` na mesma rota.
O carregamento do G2 e do seu CSS é adiado até essa entrada explícita.
As duas apresentações usam as fichas e a sessão existentes, sem migração,
limpeza de armazenamento ou reversão dos módulos compartilhados do motor.

O G2 só deve voltar a ser padrão quando a integração, as verificações,
a revisão independente e a avaliação final do autor estiverem concluídas.

## Hover de fontes do Crít (2026-10-13)

Na Ficha Final e no Criador, o Crít das linhas de dano e a margem dos
testes de resistência abrem o painel de fontes. Ele lista a base, cada
redução e o total vigente, incluindo o ajuste de margem mínima quando
necessário. Fontes suplantadas aparecem riscadas. O gatilho usa
`NumeroComFontes`, com hover, foco e toque, em Afty e Player.

## Feitiços de rerrolagem de cura (2026-10-12)

O canal `rerrolaCuraContinua` permite repetir até sair acima do limite
vigente de rerrolagem. A linha de cura mostra "(contínua)" e explica o limite
no hover. O histórico da Ficha e do Encontro conserva todas as tentativas
descartadas. Sem o canal o comportamento anterior permanece. Os dois modelos
de Nível 5 e suas regras estão em [afty-cura-feiticos.md](afty-cura-feiticos.md).

## Cura Aperfeiçoada automatizada (2026-10-12)

Ao adquirir Cura Aperfeiçoada, habilidade de Suporte de nível 8, as rolagens
de cura do usuário rerrolam automaticamente cada dado que sair 1 ou 2, uma
única vez, mantendo o melhor resultado. O texto do livro continua inalterado.
O pedido do autor autoriza a aplicação automática desse benefício opcional.

O canal genérico `rerrolaCura` é resolvido por `rerrolagemDeCura` e
`preparaRolagemCura` em `afty-cura.js`. As linhas da seção Cura mostram
"Rerrola até 2" com o nome da fonte e a explicação no hover. `rolarDano`
aceita `rerrola.melhor: true` para conservar o maior das duas tentativas;
sem esse campo, mantém o comportamento anterior de dano, ficando o novo.
O histórico registra ambas e mostra o descartado riscado.

O caminho cobre a Ficha Final e o painel do combatente no Encontro, nos dois
sistemas, incluindo Feitiços de cura e as curas de Bloodfeast que rolam
diretamente na sessão. PV Temporário e curas da própria invocação não herdam
o efeito do dono. Bônus fixos e por dado entram uma vez; rerrolar não aumenta
a quantidade de dados para Vaticano, Cura Perfeita ou Apanhador de Saúde.

Fonte: Livro de Regras 2.5.2, página impressa 109, Markdown externo
`C:/Projetos/Grimorio/F&M 2.5.2 - Livro de Regras.md`, SHA-256 confirmado:
`1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a`.
Regressão: `asserts/t-cura-aperfeicoada.mjs`.

Plano de construção da **Ficha Final**, a tela de USO da criatura. Escrito em 2026-08-05, antes de
qualquer código. Leia junto com `afty-status.md` (estado do sistema), `automacao-dsl.md` (o DSL) e
`afty-formulas-base.md` (as fórmulas).

Este documento preserva o plano e os marcos da implementação. Para pendências atuais, consulte
`a-fazer.md` e confirme no código.

## Barra de dados integrada ao cabeçalho (2026-10-08)

Na Ficha Final, compartilhada pelo Afty e pelo Player, os modos DES/NOR/VAN, a última
rolagem e o botão Histórico ficam abaixo das abas, no cabeçalho que acompanha a página.
Até 640px, modos e Histórico ocupam a primeira linha e o resultado ocupa a segunda.
A fórmula, os dados descartados, os marcadores e o total continuam disponíveis.

O histórico abre abaixo da barra, com rolagem própria e altura limitada ao espaço da tela,
sem aumentar o cabeçalho nem substituir o resumo da última rolagem. Clicar fora ou usar
Escape recolhe o histórico; Escape devolve o foco ao botão. Limpar fica no cabeçalho do
histórico e recolhe a lista. Sem rolagens, o botão fica desabilitado até um novo teste.

Essa implementação substitui os dois posicionamentos anteriores nos cantos, que entravam
em conflito com os Livros ou com o botão de desligar o CSS. O respiro final passa a `h-24`.
A ancoragem automática da página fica desabilitada na ficha para evitar a oscilação do
cabeçalho ao compactar. Em telas de até 480px de altura, a identidade e os vitais saem ao
rolar, enquanto abas e dados permanecem acessíveis no topo. Os seletores antigos de tema
são mantidos; os novos seletores do resumo e do histórico constam no contrato de classes.

Verificação no navegador: Afty e Player em 12 combinações entre 320px e 1440px, incluindo
640x360px, com CSS livre ligado, histórico longo, limpeza, Escape, clique fora, Livros e
rolagem real com vantagem. Relatório e capturas em `.audit/barra-dados-report.json` e
`.audit/barra-dados-shots/`. A suíte passou com 163 arquivos e 9.469 asserts; build e lint
dos arquivos de código alterados passaram.

> No início deste plano o Afty só tinha o **criador**. A Ficha Final é a outra metade: o que fica aberto na mesa
> enquanto se joga. O criador **calcula**, a Ficha **opera**.

---

## MARCO DA IMPLEMENTAÇÃO (2026-08-06)

**Na data deste marco, todas as fases planejadas estavam feitas.** A Ficha já estava usável na
mesa. Os bloqueios conhecidos naquela data aparecem abaixo; a fila atual é `a-fazer.md`.

| # | Fase | Estado | O que ela entregou | Seção |
|---|---|---|---|---|
| 0 | Fundação | Feita | rota, sessão isolada, tokens de tema | 13 |
| 1 | Sessão | Feita | PV, PE, Alma, rodada, descanso, autosave | 13 |
| 2 | Ações e rolagem | Feita | Dano, Cura, Manobras, histórico de rolagens | 14 |
| 3 | Locomoção | Feita | busca global (Ctrl+K), Rápido, filtro por aba | 15 |
| 4 | Buffs | Feita | três camadas: catalogados, ad-hoc, condições | 17 |
| 5 | Aparência | Feita | CSS personalizado, presets, prompt para IA | 16 |
| 6 | Acabamento | Feita | celular, densidade, impressão | 19 |
| 7 | Inventário e atributos | Feita | aba Equipamentos, carga, os seis atributos | 22 |
| 8 | Domínios e Invocações | Feita | Domínio nas Ações, Invocações em aba própria | 23 |
| 9 | Nenhuma rolagem de string | Feita | dano estruturado, dois grupos de dado | 25 |

**As seis abas da Ficha neste marco:** Ações, Habilidades, Perícias, Equipamentos, Invocações e
Buffs.

**Pendências registradas neste marco:**

| O que | Travado em |
|---|---|
| Habilidades na aba Ações | **D7**: nenhum catálogo tem metadado de ação, custo ou usos |
| ✅ Descanso curto e longo | **D3** respondida em 2026-09-23: um botão só, que devolve os recursos. Marionetes: uma escolhida recebe o reparo completo (2026-10-03) |
| ✅ Condições com mecânica | **D6** respondida em 2026-09-21: ver `docs/afty-condicoes.md` |
| RD abatendo dano sozinha | **D9**: decisão do autor |
| Trilho lateral de Buffs | **D10**: preferência do autor |
| PV por Invocação | pergunta 3 da seção 24 |

**Para entender as decisões originais:** leia a **seção 24**. Confira as dúvidas ainda abertas
em `a-fazer.md`.

---

## 0. As quatro decisões que o autor tomou (2026-08-05)

| Pergunta | Resposta | Consequência |
|---|---|---|
| Ficha de criatura ou de jogador? | **Ficha de jogo da CRIATURA** | Nenhuma regra nova entra antes da tela. Tudo vem do `deriveAfty` que já existe |
| Rola dados? | **Rola tudo, com histórico** | Subsistema novo (`ficha-rolagem.js`) + painel de log. É o maior item de escopo |
| Dispositivo | **75% desktop, 25% celular e tablet** | Desktop dirige o layout, mas 1 em cada 4 sessões é toque: **hover não pode ser o único caminho** |
| Layout | **Vitais fixos no topo, abas embaixo** | Cabeçalho pegajoso com PV, PE e defesas. O corpo troca por aba e rola sozinho |

⚠ **A ficha de JOGADOR continua fora de escopo.** O livro dá ao jogador fórmulas diferentes das da
criatura (o TR do jogador é mod + metade do nível + BT, e a criatura usa a escala por Tipo). Quando
ela vier, a tela é reaproveitada inteira e o que troca é a fonte dos números.

---

## 1. O que a Ficha é, e o que ela NÃO é

**É:** a criatura já montada, aberta para uso. Recursos correntes, ações à mão, buffs ligáveis,
rolagem, e o "de onde vem esse número" a um toque.

**Não é:**
- Não é um segundo criador. Trocar Habilidade, Aptidão ou atributo continua sendo no criador, e o
  botão **Editar** leva para lá.
- Não é o rastreador de encontro da 2.5.2. Uma criatura por vez.
- Não é lugar de texto escrito por nós. ⚠ Vale a distinção: **texto do LIVRO é conteúdo e aparece**
  (a descrição verbatim de uma Habilidade é o que o jogador precisa ler na mesa). **Texto escrito
  por nós explicando um número não aparece**, e continua valendo a regra do criador: explicação de
  número mora no painel de fontes, explicação de item mora no `title`.

---

## 2. Onde o código mora

Tudo em `src/systems/afty/`. O grimório 2.5.2 continua intocado.

```
src/systems/afty/
  ficha/
    AftyFicha.jsx          entrada: cabeçalho fixo, abas, trilho lateral
    ficha-sessao.js        estado de jogo: shape, normalize, reducers puros, persistência
    ficha-acoes.js         monta a lista de Ações a partir do derived
    ficha-buffs.js         buffs ad-hoc (linha do Motor com duração) e expiração por rodada
    ficha-rolagem.js       motor de dados: rolar, crítico, vantagem, log
    ficha-tema.js          tokens, presets e o CSS personalizado
    ficha.css              a pintura por token (a única folha de estilo do Afty)
    abas/
      AbaAcoes.jsx · AbaHabilidades.jsx · AbaPericias.jsx
      AbaEquipamento.jsx · AbaTecnica.jsx · AbaNotas.jsx
  ui/
    fontes.jsx             PainelDeFontes e ValorComFontes, extraídos do builder
    primitivos.jsx         Card, BoolChip, VezesGauge, SecaoRecolhivel
```

### O único arquivo fora do Afty que muda: `src/App.jsx`

Hoje, em `aftyMode`, **clicar na criatura e clicar no lápis levam os dois ao criador**
(`onOpenCreature={aftyMode ? goToBuilder : goToTracker}`). A mudança é de uma linha mais uma view:

- `onOpenCreature` (o card) passa a abrir a **Ficha**.
- `onEditCreature` (o lápis) continua abrindo o **criador**.

⚠ Tudo guardado por `aftyMode`, então o caminho da 2.5.2 não muda em nada. `App.jsx` já carrega
código do Afty (a detecção de rota e o selo), então é onde isso pertence. **`src/components/`
continua sem um diff sequer**, que é o teste do projeto.

### Extração dos primitivos (fase 0)

`PainelDeFontes`, `ValorComFontes`, `Card`, `BoolChip` e `VezesGauge` são funções LOCAIS do
`AftyCreatureBuilder.jsx`, sem export. A Ficha precisa das cinco. **Copiar divergiria na primeira
errata**, então saem para `ui/` e o builder passa a importar. É mecânico e o build cobre.

⚠ Ao extrair, o `PainelDeFontes` ganha o modo TOQUE (ver seção 7). O builder herda de graça.

---

## 3. Estado: o que é ficha e o que é sessão

O `createBlankAfty` diz, na primeira linha, o que a ficha é: **"só ESCOLHAS, os stats são
derivados"**. PV corrente não é escolha, é runtime. Então **a sessão não mora na ficha**.

| | Onde | Quem escreve |
|---|---|---|
| Escolhas (atributos, habilidades, itens...) | a criatura, em `fm_creatures_afty_v1` | o criador |
| Aparência (tema e CSS) | a criatura, em `creature.aparencia` | a Ficha |
| **Sessão** (PV corrente, buffs, log...) | **chave própria**, `fm_ficha_sessao_afty_v1:<id>` | a Ficha |

**Por que chave separada.** O criador tem rascunho automático que restaura sozinho e um Salvar que
grava a ficha inteira. Com a sessão dentro da criatura, abrir o criador com um rascunho de ontem e
salvar **apagaria o PV da luta de agora**, calado. A chave separada mata a classe inteira de bug, e
de quebra o export da criatura não carrega PV de meio combate.

⚠ **O `combatState` que está no schema desde sempre continua morto.** Ele é herança da 2.5.2 e
nunca foi lido pelo Afty. A sessão nova o substitui. Decidir se ele sai do `createBlankAfty` ou fica
como campo morto (pergunta D2).

```js
// ficha-sessao.js
{
  hpAtual, peAtual, pvTempAtual,
  almaAtual,                 // 0 a almaMax. Ver seção 4, ele mexe no PV MÁXIMO
  rodada: 0,
  condicoes: [{ id, nome, forca, rodadas, nota }],
  buffs:     [{ id, nome, canal, alvo, expr, rodadas, fonte }],
  combate:   { ... },        // o mesmo shape do COMBATE_ESTADOS
  usos:      { [fonteId]: gastos },
  favoritos: [ ids ],
  log:       [ { id, ts, rotulo, formula, dados, total, critico } ],
  atualizadoEm
}
```

Persistência por debounce de 600ms, igual ao rascunho do criador. Sem botão Salvar: sessão não é
rascunho, é fato.

### ⚠ A bancada do criador e os buffs da Ficha são o MESMO shape, e devem ser estados DIFERENTES

`creature.combate` existe hoje e é a **bancada de balanceamento**: o autor liga Brutalidade e
Postura para ver o pico ao montar uma criatura de ND alto, e isso fica salvo de propósito.

A Ficha usa exatamente o mesmo catálogo (`COMBATE_ESTADOS`) para os buffs de mesa. Se os dois
escrevessem no mesmo campo, **toda sessão de jogo destruiria o cenário de balanceamento** e vice
versa. Então a sessão tem o `combate` dela, e a Ficha deriva assim:

```js
deriveAfty({ ...creature, combate: sessao.combate })
```

Uma linha, zero mudança no motor. É a recomendação, e é a pergunta **D1**.

---

## 4. O motor não muda (quase)

A Ficha **não recalcula nada**. Ela lê `deriveAfty(creature)` e exibe, que é a convenção do projeto
inteiro. Três acréscimos pequenos e aditivos são necessários:

| # | O quê | Por quê | Tamanho |
|---|---|---|---|
| M1 | `efeitosDaSessao` em `afty-efeitos.js` | os buffs ad-hoc entram no Motor pela mesma porta que o `efeitosDaTecnica` do Funcionamento Básico já usa, com `duracao: "temporaria"` forçada | ~15 linhas |
| M2 | `almaAtual` opcional no `deriveAfty` | ver abaixo | ~5 linhas |
| M3 | nada mais | a bancada, os canais, o pool exclusivo e as fontes já servem | 0 |

### M2: dano na Alma muda o PV MÁXIMO (feito, e diferente em cada sistema)

O criador tirou o campo de Integridade da Alma de propósito (a criatura nasce íntegra), e o
`almaMult` passou a seguir o **máximo**: `almaMult = almaMax / 100`. O comentário do
`afty-derive.js` já diz onde o corrente deveria viver: *"O valor CORRENTE existe só no jogo"*.

Em jogo isso é mecânica de verdade, e ela virou **duas** mecânicas quando a ficha de jogador entrou.
O derive recebe `opcoes.almaAtual` nos dois casos, e sem ele nada muda para o criador.

**Na criatura, a Alma MULTIPLICA.** Alma em 60 dá 60% do PV máximo, e o número grande no topo da
Ficha cai junto. O painel de fontes do PV mostra a linha "Integridade da Alma ×0,6", que é de onde
sai a explicação.

**No jogador, a Alma É o teto** (autor, 2026-09-18): *"Vida Máxima de Jogador é igual a Alma Atual. E
Dano na Alma também é Dano na Vida."* Com 500 de PV e 100 de Dano na Alma, a ficha fica com 400 de
500 de Alma e 400 de 400 de Vida. A regra tem duas metades e elas moram em lugares diferentes:

| Metade | Onde | O que faz |
|---|---|---|
| o TETO | `afty-derive.js`, `hp = min(almaAtual, hpCheio)` | o PV máximo segue a Alma corrente |
| o CORRENTE | `ficha-sessao.js`, `aplicaDanoNaAlma` | o PV corrente desce o mesmo tanto |

⚠ As duas são necessárias. Só aparar no novo máximo deixaria quem está em **250 de 500** com 250 de
400 depois de 100 na Alma, porque 250 já cabe em 400. O autor pediu **150 de 400**.

Três decisões do autor no mesmo dia, que é o que separa este desenho de um "dano negativo":

1. **Cura na Alma devolve só o TETO.** Quem está em 150 de 400 e recupera 100 de Alma fica em 150 de
   500. O PV que faltava se cura pelos meios normais, então `curaAlma` não é o dano com o sinal
   trocado.
2. **A casca de PV não protege a alma.** O `pvTempFontes` sai intacto e a Guarda não se quebra com
   Dano na Alma, ao contrário do `aplicaDano`.
3. **O máximo que sobe leva a corrente junto**, somando a subida em vez de encher: alma em 400 de 500
   que ganha +25 vira 425 de 525. É a frase do livro que faltava: *"Sempre que seu máximo de Pontos
   de Vida aumentar, sua Integridade deve ser atualizada."* Quem guarda isso é o campo de sessão
   `almaMaxVisto`.

⚠ **A criatura não entra em nada disso.** Lá a Alma já multiplicou o PV no `almaMult`, e descontar de
novo cobraria a mesma perda duas vezes. É por isso que os três verbos da Alma recebem o `derived` e
não o máximo solto: a barra é a mesma nas duas telas e nos dois sistemas. Medido em
`asserts/t-alma-jogador.mjs`, que tem os dois exemplos do autor literais e a criatura como controle.

---

## 5. Buffs temporários, em três camadas

⚠ **A tela da aba mudou em 2026-09-22** (autor: *"o Ligado Agora fica MUITO poluído"*). De cima para
baixo: a faixa **Agora** (o saldo de tudo que a aba liga, contra a ficha sem nada disso, e o botão Em
Combate), **Condições** (cartões e catálogo), **Ligados Agora** (ladrilhos com um × que desliga),
**Estados** (a lista completa), **Buffs de Mesa** e **Temporários**. O saldo tem conta própria em
`saldoDoAgora` (ficha-buffs.js): ele NÃO é a soma dos deltas de cada linha, porque as regras
interagem. As camadas de dados abaixo continuam as mesmas.

Este é o coração do pedido. As três camadas moram no mesmo painel, na mesma ordem.

### Camada 1: os catalogados (já existem e já funcionam)

`COMBATE_ESTADOS` tem **33 estados** hoje, filtrados por `requerHabilidade`, `requerTalento`,
`requerAptidao` e `requerEscolha`, mais os extras vindos da ficha (Habilidade Única de item). Cada
um vira variável do DSL, e o `quando` de cada habilidade liga e desliga sozinho. **Nada disso
precisa ser construído, só reapresentado.**

O que muda em relação ao card do criador:

1. **Agrupados por fonte** (Lutador, Combatente, Restringido, Aptidão, Item) em vez de uma lista
   corrida de 33 linhas.
2. **O delta aparece.** Ligar Brutalidade mostra o que ela fez: `+3 Acerto`, `+2d8 Dano`. O
   mecanismo não exige nada do motor: **roda o `deriveAfty` duas vezes e compara** (com o estado e
   sem ele). O par "tudo ligado contra tudo desligado" custa 2 derives e alimenta o resumo
   permanente do trilho. O delta de UM estado é calculado sob demanda, ao passar o foco na linha.
   ⚠ **Medir antes de prometer:** se o derive de uma ficha de ND 40 custar mais que ~10ms, o delta
   por linha vira clique em vez de foco.
3. **O que está ligado sobe para o trilho**, sempre visível, com o botão de desligar tudo.

### Camada 2: os ad-hoc (o "o mestre deu +2 de Defesa por 3 rodadas")

Não existe hoje, e é o que separa uma bancada de uma ficha de mesa. O shape é o **mesmo do
Funcionamento Básico**, que já é escrito à mão pelo jogador e já passa pelo DSL inteiro:

```js
{ nome: "Bênção do Aliado", canal: "defesa", alvo: null, expr: "2", rodadas: 3 }
```

Ganhos de reusar o shape: o seletor de canal de 3 colunas já existe, o validador de expressão já
existe, o painel de fontes já nomeia a parcela, e a expiração é só decrementar `rodadas`.

⚠ **`duracao: "temporaria"` é forçada.** Um buff de mesa nunca conta para pré-requisito, que é
exatamente a regra que o autor deu em 2026-07-28: *"se o aumento de Força for temporário, não!"*.

### Camada 3: as condições

⚠ **Desde 2026-09-21 as condições mexem no número**, sem acumular entre si, e a camada 3 conta as
rodadas de cada uma. Ver `docs/afty-condicoes.md`. O texto abaixo é o registro de como ela nasceu.

`CONDICOES_CATALOGO` existe em `afty-feiticos.js` com as 26 condições em quatro forças, mas **é só
nome**: nenhuma tem efeito mecânico modelado. Então a camada 3 nasce como **marcador com duração**,
e qualquer número que a condição imponha entra como buff da camada 2. O painel já fica desenhado
para receber mecânica no dia em que o autor mandar as regras (pergunta D6).

### A régua do tempo

Um contador de **rodada** com o botão "Próxima rodada" decrementa toda duração e avisa o que
expirou. **"Descanso"** zera os `usos` das linhas de cura e o que mais for por descanso. O sistema
tem descanso curto e longo, e o botão continua um só e devolve os recursos, por decisão do autor
(D3, 2026-09-23: *"Manter um botão só"*). Para Marionetes, o descanso repara uma não destruída,
escolhida na janela de Descanso, e zera suas quedas. As demais conservam PV, quedas, retorno e
estado (autor, 2026-10-03). A Ficha e o painel de combatente no Encontro usam a mesma escolha.
Descansar Todos pede uma Marionete por combatente com reparo disponível. Os contadores de usos
das Habilidades guardam a recarga do livro só como dado (seção 27).

---

## 6. Rolagem de dados

`ficha-rolagem.js`, puro e testável (o RNG entra por parâmetro, então os asserts rodam com dado
viciado).

**A boa notícia: não há nada para parsear.** O motor já entrega tudo estruturado:

| Fonte | O que já vem pronto |
|---|---|
| Dano | `{ dados, dado, fixo, margemCritico, ignoraRD, acerto, partes, partesAcerto }` |
| Cura | `{ dados, faces, fixo, usos, custo }` |
| Perícia, TR, Ataque | `{ bonus, partes, prof }` |
| Feitiço | `resumoFeiticos` já dá valor, custo em PE e avisos |

Uma rolagem é `{ rotulo, formula, dados: [...], modificador, total, natural, critico }`. O log
guarda as últimas 50 e mostra a fórmula ao lado do total, então ninguém precisa confiar cegamente.

**Vantagem e desvantagem** entram como controle da própria rolagem (2d20 fica o maior ou o menor).

⚠ **Duas regras precisam do autor antes desta fase (D4 e D5):** o que o crítico faz no Afty (dobra
os dados, maximiza, outra coisa) e como a vantagem se marca. O resto da fase não depende delas, e a
`margemCritico` por linha de dano já vem calculada pelo motor.

---

## 7. Navegação: como se locomover numa ficha de ND 40

O problema declarado é carga cognitiva. Sete mecanismos, em ordem de impacto:

1. **Cabeçalho fixo, sempre.** Duas fileiras em desktop (nome e chips, depois PV, PE, PV Temp, Alma
   e a fileira de defesas), que **encolhem para uma** ao rolar. Nada do que se olha o tempo todo
   sai da tela.
2. **Abas por frequência de uso na mesa**, e não pela ordem do criador:
   `Ações · Habilidades · Perícias · Equipamento · Técnica · Notas`.
3. **Trilho direito em telas ≥ 1280px** com **Buffs ativos** e **Log de rolagens**. São as duas
   coisas que se toca a cada turno, e elas não podem custar uma troca de aba. Abaixo disso viram
   gaveta pelo rodapé. ⚠ Isto é um acréscimo ao layout escolhido, e o autor pode vetar.
4. **Busca global (Ctrl+K)** sobre habilidades, talentos, aptidões, feitiços, itens e perícias.
   Numa ficha com 40 habilidades escolhidas, é o maior ganho isolado da lista.
5. **Barra Rápido**: o jogador fixa as 6 a 10 coisas que realmente usa, e elas ficam no topo de
   Ações. Uma ficha de ND 40 tem 40 linhas, e ele usa 6.
6. **Teclado**: `1` a `6` trocam de aba, `Ctrl+K` busca, `Esc` fecha painel, `Espaço` na linha rola.
7. **O que não se aplica SOME.** A convenção já vale no Preview (o card de Cura some inteiro para
   quem não cura, os Níveis de Aptidão somem no Restringido) e vale na Ficha inteira.

Mais um botão de **densidade** (compacto e confortável), que é o que resolve o mesmo layout servindo
monitor grande e tablet.

### O toque, que é 25% do uso

⚠ **O `PainelDeFontes` é hoje `hidden group-hover:block`, CSS puro.** No celular ele nunca abre, e
o "de onde vem esse número" some justo para quem mais precisa. A extração da fase 0 conserta:

- `@media (hover: hover)` mantém o caminho de hover em quem tem mouse.
- No toque, o valor vira botão: um toque abre, toque fora ou `Esc` fecha, um painel por vez.
- Foco de teclado abre também, e o painel é anunciável por leitor de tela.

⚠ Duas armadilhas já conhecidas do projeto valem aqui: **arredondar canto com `overflow-hidden`
corta o painel** das últimas linhas, e **dois gatilhos de hover no mesmo `group` acendem juntos**
(a linha de Dano tem Acerto e Dano, e precisou de grupo nomeado). O cabeçalho fixo acrescenta a
terceira: ele cria contexto de empilhamento, então painel de fonte do cabeçalho precisa de camada
acima do corpo.

---

## 8. A aba Ações, e o metadado que não existe

**Cai pronto do motor:** as linhas de Dano (uma por arma mais o Ataque Básico, com Acerto ao lado),
as 12 linhas de Cura, os Feitiços criados (com custo em PE e nível), as Manobras (Agarrar, Derrubar,
Desarmar, Empurrar), a Expansão de Domínio ativa e as Invocações.

**Não cai:** ⚠ **nenhum catálogo tem metadado de ação.** As 413 Habilidades de Especialização, os 51
Talentos e as 85 Aptidões têm `id`, `nome`, `descricao` e `requisitos`, e mais nada. Não existe
campo dizendo se é ação, ação bônus, reação ou passiva, nem quanto custa em PE, nem quantos usos
tem. **Sem esse metadado a Ficha não pode montar uma lista de ações a partir das habilidades.**

Três caminhos, e o autor escolhe (D7):

| Caminho | Custo | Risco |
|---|---|---|
| **A. Só o que é estruturado** vira Ação, e as habilidades vivem na aba delas, buscáveis, com botão de fixar em Rápido | zero | a lista de Ações fica menor do que o jogador espera |
| **B. Metadado novo no catálogo** (`uso: { acao, custo, usos }`), preenchido aos poucos | alto, 549 entradas | nenhum, é dado explícito |
| **C. Leitor do texto verbatim** marca o card quando a descrição diz "como uma ação bônus", "como uma reação" ou "gaste N pontos" | baixo | falso positivo. ⚠ Nunca muda número nem reescreve texto, só põe uma etiqueta |

Recomendo **A agora, C como etiqueta opcional, B incremental** para as que o autor quiser priorizar.
A ficha nasce honesta e melhora sem retrabalho.

---

## 9. CSS personalizado

O pedido é que cada pessoa formate a aparência da própria ficha, com cor, imagem e gif. Quatro
camadas, da mais fácil para a mais livre.

### ⚠ A decisão que viabiliza tudo: a Ficha é pintada por TOKEN, não por classe do Tailwind

O criador é pintado com `bg-slate-900`, `text-purple-300` e afins. **Cor escrita assim não é
tematizável**: para trocar o roxo o usuário teria que sobrescrever dezenas de classes de utilidade e
adivinhar quais. Então a Ficha inverte:

- **Tailwind só para LAYOUT** (flex, grid, espaçamento, tamanho de fonte).
- **Cor, borda, raio, sombra, fundo e família de fonte saem de variáveis CSS**, num
  `ficha.css` com classes semânticas.

```css
.afty-ficha {
  --afty-fundo: #0f172a;      --afty-fundo-card: #1e293b;
  --afty-borda: #334155;      --afty-texto: #f1f5f9;
  --afty-texto-suave: #94a3b8;
  --afty-destaque: #a855f7;   --afty-destaque-suave: #7e22ce33;
  --afty-pv: #f43f5e;         --afty-pe: #38bdf8;   --afty-alma: #e879f9;
  --afty-aviso: #fbbf24;
  --afty-fonte: system-ui;    --afty-fonte-titulo: inherit;
  --afty-raio: 12px;          --afty-sombra: 0 2px 8px #0006;
  --afty-imagem-fundo: none;  --afty-imagem-opacidade: 1;
}
```

Isso também é o que faz o Tailwind v4 jogar a favor: as utilidades dele vivem em `@layer`, e
**CSS sem camada vence CSS em camada, independente de especificidade**. O `<style>` do usuário
sobrepõe a folha do app sem precisar de um `!important` sequer.

### Camada A: presets

Cinco a seis temas prontos, um clique: Padrão Roxo, Pergaminho, Sangue, Neve, Vitral, Terminal.
Cobre a maioria das pessoas sem que ninguém abra um editor.

### Camada B: formulário

Seletor de cor para cada token nomeado, URL de imagem de fundo com ponto focal e opacidade, escolha
de fonte. Zero conhecimento de CSS. Reusa o `RetratoFocoPicker` que já existe.

### Camada C: CSS livre

Um campo de texto injetado como `<style>` dentro da raiz da Ficha.

- **Escopo:** o bloco é embrulhado em `@scope (#afty-ficha) { ... }`. Chrome, Safari e Firefox têm
  desde 2024. ⚠ Em navegador sem `@scope` o CSS **vaza para a página inteira**, então a Ficha
  detecta (`typeof CSSScopeRule`) e avisa em vez de fingir isolamento.
- **`@import` é removido** antes de injetar. É a única regra que busca arquivo remoto por conta
  própria, e ninguém precisa dela para pintar uma ficha.
- **Imagem e gif entram por URL**, não embutidos. ⚠ Um gif em data URI dentro do `localStorage`
  estoura a cota de 5MB e derruba o compêndio inteiro. O editor avisa acima de ~64KB.

### Camada D: o contrato de classes (a parte que quase todo mundo esquece)

Sem um contrato, a pessoa estiliza mirando `.bg-slate-900`, o app é refatorado, e o tema dela
quebra. Então existe uma **lista estável e documentada**, e a promessa é que ela não muda:

| Gancho | O que é |
|---|---|
| `.afty-ficha` | a raiz. Todo tema começa aqui |
| `.afty-cabecalho` | a faixa fixa do topo |
| `.afty-vital`, `[data-afty-vital="pv"\|"pe"\|"alma"\|"preparo"]` | as barras de recurso |
| `.afty-stat`, `[data-afty-stat="defesa"\|"cd"\|...]` | cada número derivado |

⚠ **A única quebra desta lista (2026-09-23):** os Pontos de Preparo do Combatente eram o ladrilho
`[data-afty-stat="preparo"]`, só com o máximo, e viraram a barra `[data-afty-vital="preparo"]`, com o
corrente, o `−`/`+` e o campo. O motivo é de regra: é recurso que se gasta e se recupera na mesa
(*"Sempre que eliminar um inimigo, você recupera um Ponto de Preparo"*). Nenhum tema do repositório
mirava o ladrilho. A barra vive em `ficha-sessao.js` (`preparoAtual`, `null` = cheio, `alteraPreparo`,
`definePreparo`), nunca passa do máximo nem desce de zero, é aparada quando o máximo cai e enche no
Descansar, que devolve tudo como o resto da Ficha (D3). Aparece também no painel de Encontros. A
Postura do Céu não mexe no máximo: ela dá uma CASCA de 2 temporários (`preparoTemp`), mostrada na
barra como a casca de PV e PE, que a sessão topa em 2 no começo de cada rodada e do combate (sem
acumular), que o gasto come antes do corrente, e que some ao sair da Postura e no Descansar.
| `.afty-abas`, `.afty-aba[data-afty-aba="acoes"]` | a navegação |
| `.afty-card`, `.afty-linha`, `.afty-rotulo`, `.afty-valor` | o corpo |
| `.afty-fontes` | o painel de fontes |
| `.afty-trilho`, `.afty-buff`, `.afty-log` | o trilho lateral |

⚠ **Classe do Tailwind não é API.** Fica escrito, e quem mirar nelas assume o risco.

### A saída de emergência, que é obrigatória

CSS livre permite escrever `.afty-ficha * { display: none }`. Se o único jeito de desligar o tema
for um botão dentro da Ficha, a pessoa se tranca para fora da própria ficha.

- Um controle **fora da raiz escopada**, com estilo embutido e `all: revert`, sempre alcançável,
  que desliga o CSS e abre o editor.
- Mais `?semcss=1` na URL, para o caso de o próprio controle sumir.

Sem isso, a funcionalidade não entra.

### Onde o tema mora

`creature.aparencia = { presetId, vars: {}, css: "", ligado: true }`, na ficha, então ele **viaja no
export**. Um padrão global opcional em `fm_ficha_tema_afty_v1` cobre "quero todas as minhas fichas
assim" (fase 5, pergunta D8).

---

## 10. Fases

Cada fase fecha com `npx eslint src/systems/afty/`, `npx vite build` e asserts de lógica pelo
`node --input-type=module`. Cada uma é entregável sozinha.

| Fase | Entrega | Depende de |
|---|---|---|
| ✅ **0. Fundação** | **FEITA em 2026-08-05.** Ver a seção 13 | nada |
| ✅ **1. Sessão** | **FEITA em 2026-08-05.** Ver a seção 13 | 0 |
| ✅ **2. Ações e rolagem** | **FEITA em 2026-08-05.** Ver a seção 14 | 1, mais D4 e D5 |
| ✅ **3. Locomoção** | **FEITA em 2026-08-05.** Ver a seção 15 | 2 |
| ✅ **4. Buffs** | **FEITA em 2026-08-05.** Ver a seção 17 | 1 |
| ✅ **5. Aparência** | **FEITA em 2026-08-05.** Ver a seção 16 | 0 |
| ✅ **6. Acabamento** | **FEITA em 2026-08-06.** Ver a seção 19 | todas |

---

## 11. Riscos nomeados

1. ~~**Custo do `deriveAfty` por render.**~~ ✅ **MEDIDO em 2026-08-05, e o risco não existe.** Uma
   ficha de **ND 40 com tudo escolhido** (139 Habilidades das duas especializações, 51 Talentos, 85
   Aptidões, as 11 Melhorias, as 16 Lendárias, as 5 trilhas no 5 e a bancada ligada) custa
   **1,75ms** por derive. Ficha em branco: 0,83ms.
2. ~~**Delta de buff por derive duplo.**~~ ✅ Pelo número acima, os **34 estados custam ~60ms**
   calculados de uma vez. Cabe até de forma ansiosa ao abrir o painel, e não precisa virar clique.
3. **Cabeçalho fixo e contexto de empilhamento.** Ver seção 7.
4. **Tailwind e o token.** Qualquer cor escrita como utilidade na Ficha é um buraco no tema, e vai
   passar despercebida. Vale um lint próprio no fim: nenhuma classe de cor do Tailwind em
   `src/systems/afty/ficha/**`.
5. **O `⚠` na tela continua proibido** (trava no eslint). Ícone `<AlertTriangle/>`.
6. **Em-dash e ponto-e-vírgula continuam proibidos** em texto visível, e a Ficha vai ter muito texto
   novo de UI.
7. **Texto verbatim do livro contém os dois**, e continua entrando sem alteração. A regra é sobre o
   texto que o código escreve.

---

## 12. Perguntas abertas (o autor decide)

| # | Pergunta | Trava o quê |
|---|---|---|
| **D1** | A bancada do criador e os buffs da Ficha são estados separados (recomendo sim) ou o mesmo? | fase 1 |
| **D2** | O `combatState` morto sai do `createBlankAfty` ou fica? | fase 1 |
| ✅ ~~D3~~ | **Um botão só, que devolve tudo** (autor, 2026-09-23: *"Manter um botão só"*). A recarga de cada contador de usos fica gravada como dado | feito |
| ✅ ~~D4~~ | **O crítico DOBRA OS DADOS ROLADOS** (autor, 2026-08-05). `3d8+12` vira `6d8+12`, e o fixo entra uma vez | feito |
| ✅ ~~D5~~ | **Vantagem e desvantagem são 2d20**, ficando o maior ou o menor (autor, 2026-08-05) | feito |
| ✅ ~~D6~~ | **As condições mexem no número e não acumulam entre si** (autor, 2026-09-21). Ver `docs/afty-condicoes.md` | feito |
| **D7** | Índice de ações: caminho A, B ou C da seção 8? | fase 3 |
| ✅ ~~D8~~ | **Os dois**: por ficha (gravado NA CRIATURA, viaja no export) e um padrão global opcional | feito |
| **D9** | Ao aplicar dano, a Ficha abate a RD sozinha ou só mostra quanto ela abateria? | fase 1 |
| **D10** | O trilho direito com Buffs e Log é bem-vindo, ou o layout fica só com as abas? | fase 0 |

⚠ **D1, D2 e D9 já estão IMPLEMENTADOS com o padrão recomendado** (sessão separada, `combatState`
deixado quieto, RD não abatida sozinha). São reversíveis e a pergunta segue aberta.

---

## 13. O que foi construído (fases 0 e 1, 2026-08-05)

**A Ficha abre.** No `/Afty`, clicar no card da criatura abre a Ficha e o lápis continua abrindo o
criador.

### Arquivos novos

| Arquivo | O que é |
|---|---|
| `ficha/AftyFicha.jsx` | a casca: cabeçalho fixo, vitais, defesas, abas |
| `ficha/ficha.css` | a pintura por token, com o contrato de classes da seção 9 |
| `ficha/ficha-sessao.js` | o estado de jogo: shape, saneamento, persistência e os reducers |
| `ficha/abas/AbaAcoes.jsx` | Dano, Cura, Feitiços e Manobras |
| `ficha/abas/AbaPericias.jsx` | os três tipos de teste, com as fontes de cada número |
| `ui/fontes.jsx` | `PainelDeFontes`, `ValorComFontes` e o **`NumeroComFontes`**, que abre no toque |
| `ui/primitivos.jsx` | `Card`, `BoolChip`, `VezesGauge` |
| `ui/formato.js` | `sinalDe` e `numeroBr` |

### O que mudou fora da Ficha

- **`src/App.jsx`**: import, uma view nova e uma linha trocada, tudo guardado por `aftyMode`. É o
  único arquivo fora de `src/systems/afty/`, e **`src/components/` continua sem um diff sequer**.
- **`afty-schema.js`**: o merge defensivo da ficha virou `mesclaFichaAfty` e saiu do criador, porque
  a Ficha precisa exatamente do mesmo saneamento.
- **`afty-derive.js`**: o M2. `deriveAfty(creature, { almaAtual })`, que multiplica o PV e alimenta o
  `alma_atual` do DSL. Sem a opção, nada muda para o criador (coberto por assert).
- **`AftyCreatureBuilder.jsx`**: perdeu as cinco funções locais que foram para `ui/`, e importa.

### Decisões tomadas na construção

1. **O clamp da sessão é de LEITURA, e não um efeito.** Aparar num `useEffect` seria uma
   renderização em cascata para chegar no mesmo número que dá para calcular de primeira (e o
   `react-hooks` reprova, com razão). `aparaSessao` devolve **o mesmo objeto** quando não há o que
   aparar, então nada re-renderiza à toa. Coberto por assert.
2. **O número do recurso é um CAMPO, e não um rótulo.** Digitar 62 é um gesto, e clicar no menos
   dezoito vezes são dezoito. ⚠ Campo VAZIO não vale zero: limpar para redigitar e sair sem terminar
   zeraria o PV do jogador no meio da luta.
3. **O PV temporário não é uma quarta barra**, é um pedaço âmbar emendado na de PV. É o que ele é na
   regra, e uma barra separada faria o jogador somar dois números de cabeça.
4. **A fileira de defesas some ao rolar SÓ em tela baixa** (media query de altura). Escondê-la num
   monitor grande seria trocar carga cognitiva por rolagem, que é o oposto do objetivo.
5. **As Habilidades não entraram na aba Ações**, e está anotado no topo do arquivo: sem metadado de
   ação nos catálogos, montar essa lista seria inventar a classificação. É a pergunta D7.

### Verificação

`npx eslint src/systems/afty/ src/App.jsx` limpo, `npx vite build` limpo, e **24 asserts** de lógica
cobrindo o M2, o `mesclaFichaAfty` e os reducers de sessão (dano na casca antes do PV, teto da cura,
clamp quando o máximo desce, expiração por rodada, descanso, lixo no armazenamento e ausência de
`localStorage`).

⚠ **Nada disso foi visto num navegador**: o ambiente não renderiza. O build valida import e JSX, a
lógica está coberta por assert, e o teste visual é o do autor.

---

## 14. Rolagem (fase 2, 2026-08-05)

**A Ficha rola.** Perícia, Teste de Resistência, Jogada de Ataque, manobra, dano e cura.

### As duas regras que o autor fechou

1. **O crítico DOBRA OS DADOS ROLADOS.** `3d8+12` vira `6d8+12`, e o valor fixo entra **uma vez**,
   porque ele não é dado. Coberto por assert com dado viciado.
2. **Vantagem e desvantagem são 2d20**, ficando o maior ou o menor. Os dois saem no painel e o
   **descartado aparece riscado**, que é o mesmo vocabulário do perdedor do pool exclusivo.

### O gesto: clicar no número ROLA

⚠ É uma inversão em relação ao criador, e é deliberada. Rolar é o que se faz o tempo todo na mesa, e
conferir a conta é o que se faz de vez em quando, então a ação comum fica no gesto barato. As fontes
continuam alcançáveis pelos dois caminhos que sobram: **hover** no mouse (75% do uso) e **toque
longo** no dedo, com o clique seguinte suprimido para o painel não rolar sem querer.

Número que rola leva **sublinhado pontilhado**. Sem marca nenhuma, um número clicável e um número
morto ficam idênticos, e o jogador nunca descobre que a ficha rola. Os números do cabeçalho (Defesa,
CD, RD) não rolam, então neles o clique continua abrindo as fontes.

### O crítico do Acerto amarra no Dano seguinte

A linha de dano tem dois números que rolam. Tirar dentro da margem no **Acerto** acende a marca
`Crítico` na linha, e o próximo **Dano** sai com os dados dobrados. É o fluxo da mesa: acerta, vê que
foi crítico, rola o dano. A marca é **consumida** pelo Dano, senão o golpe seguinte herdaria um
crítico que não é dele. Ela é local e **não é persistida**: é um estado de meio segundo entre dois
cliques, e guardá-lo faria a ficha reabrir amanhã com um crítico de hoje engatilhado.

### Cura por ponto gasto ganhou contador

Rolar uma cura que escala por ponto exige saber quantos pontos foram gastos, então essas linhas
ganharam um contador de 1 até o teto. A conta segue a regra de 2026-08-03: **os dados multiplicam
pelo gasto e o valor fixo entra UMA vez**, porque o texto diz "ao TOTAL de cura". Coberto por assert.

### O painel

Fica **fixo no canto**, e não num trilho lateral: o trilho roubaria largura do conteúdo em toda tela
e precisaria de uma segunda implementação no celular. Fechado mostra a última rolagem, aberto mostra
as últimas 50, e o histórico vive na sessão (sobrevive a recarregar).

⚠ **A fórmula aparece ao lado do total, sempre.** Uma ficha que rola e só cospe um número exige
confiar às cegas, e a mesa não funciona assim: com `17 + 21` escrito, dá para conferir num relance e
discutir com o mestre. Cada dado que caiu aparece separado.

O **modo** (vantagem, normal, desvantagem) é **pegajoso** de propósito, e o interruptor ligado muda
de cor. Um modo que se desarma sozinho depois de uma rolagem deixa o jogador sem saber em que estado
está na hora de rolar de novo, e a marca colorida resolve o esquecimento melhor do que a mágica
resolveria.

### O que NÃO rola ainda

Os **Feitiços**. O `resumoFeiticos` entrega `valor` como número pronto para exibir, e não a anatomia
da rolagem (`dados`, `faces`, `fixo`) que dano e cura têm. Ligar isso é mexer no `afty-feiticos.js`,
que é justamente o módulo que **não lê o Motor**, então entra junto daquele trabalho.

### Verificação

`npx eslint src/systems/afty/ src/App.jsx` limpo, `npx vite build` limpo, e **25 asserts** novos
(49 no total) rodando com **dado viciado**: vantagem e desvantagem, o descarte, a margem com piso de
2, o crítico dobrando só os dados, os blocos de cura, a fórmula com sinal negativo e a distribuição
do d20 em 5 mil rolagens.

---

## 15. Locomoção (fase 3, 2026-08-05)

A fase que ataca o problema declarado: **carga cognitiva**. Uma criatura de ND 40 tem, medido numa
ficha de teste com duas especializações cheias, **193 itens escolhidos**. Nenhuma lista resolve isso
sozinha.

### `ficha-conteudo.js`: os seis catálogos numa lista só

As escolhas de uma criatura moram espalhadas em seis lugares (Origem, Habilidades de Especialização,
Talentos, Habilidades Gerais, Aptidões Amaldiçoadas e Níveis Lendários), cada um com resolver e
formato próprios. Um módulo puro faz a travessia uma vez e devolve o formato único que a aba exibe e
a busca varre. Sem ele, os dois consumidores reimplementariam a mesma coisa e divergiriam no dia em
que um catálogo novo entrasse.

⚠ **A `chave` é única na Ficha inteira, e o `id` não serve.** Uma Melhoria repetível aparece mais de
uma vez, e o mesmo id existe em listas diferentes (o Ataque Inconsequente é do Lutador **e** do
Restringido). Coberto por assert.

⚠ **A escolha aninhada sai com o NOME da opção, não com o id.** O mapa da ficha guarda `["lut_manobra_ajuste"]`
e o jogador precisa ler "Ajuste", com a descrição dela junto. Opção que sumiu do catálogo é
descartada em silêncio, que é o que o resolver já fazia.

### Aba Habilidades

Seis grupos na ordem do sistema, grupo vazio some inteiro, e cada item **fechado por padrão**.
(Em 2026-09-23 são nove, com os Passivos, as Técnicas de Estilo e as **Características
Amaldiçoadas** de Addon, que ficam logo depois das Aptidões e mostram a escolha do jogador como
opção da linha. A lista de verdade é o `GRUPOS` de `ficha-conteudo.js`.)

⚠ Fechado é escolha, e não preguiça: 193 parágrafos abertos de uma vez é uma parede que ninguém lê.
Quem resolve o "achar" é a busca, não o texto todo à mostra.

O texto é **verbatim**, com medida de leitura limitada a 78 caracteres e entrelinha larga, porque
isto é parágrafo de regra e não rótulo de campo. Coberto por assert que compara o texto exibido com
a `descricao` do catálogo, caractere a caractere.

### Busca global (Ctrl+K)

Varre os 193 itens **mais** as linhas de dano, de cura, os Feitiços, as Manobras, as Jogadas de
Ataque, os cinco TRs e as 20 perícias. Escolher um resultado **troca de aba sozinha**, abre o item e
rola até ele com o anel de destaque.

⚠ **Todos os termos precisam bater**, e não qualquer um: é o que deixa "postura sol" achar a Postura
do Sol sem trazer as outras sete. Sem acento e sem caixa, porque ninguém digita "Aptidão" com til no
meio de uma luta.

⚠ **Opção NÃO escolhida não é encontrável.** Procurar "postura terra" numa criatura que não a
aprendeu devolve vazio, em vez de trazer o Assumir Postura. A busca não pode prometer o que a
criatura não tem. Coberto por assert.

### Rápido: as seis que ele usa

A estrela fixa qualquer item numa seção no **topo da aba Ações**, antes até do Dano. Uma ficha de ND
40 tem 193 itens e o jogador usa seis, e são essas seis que ele quer ver ao abrir a ficha. Some
inteira para quem não fixou nada. Os favoritos vivem na sessão, então sobrevivem a recarregar.

### Teclado

`Ctrl+K` abre a busca, `1` a `3` trocam de aba, `Esc` fecha, e as setas mais `Enter` navegam nos
resultados.

⚠ **Nada dispara enquanto o foco está num campo.** Os vitais e os filtros são campos de texto, e
digitar "1" no PV não pode trocar de aba.

### Duas decisões de implementação

1. **A busca é MONTADA na hora, e não escondida.** Ficar montada com um `if (!aberta) return null`
   obrigaria a zerar o termo e o cursor num efeito ao abrir, e efeito que chama `setState` é
   renderização em cascata. Montando na hora, o estado nasce limpo. É a mesma lição do clamp da
   sessão, na fase 1.
2. **O que está aberto e para onde a busca navegou são estado de TELA**, e não de sessão. Reabrir a
   ficha amanhã com trinta parágrafos abertos não ajuda ninguém.

### Verificação

`npx eslint src/systems/afty/ src/App.jsx` limpo, `npx vite build` limpo, e **20 asserts** novos
(**69 no total**) rodando sobre uma ficha de ND 40 montada de verdade: o verbatim, as chaves únicas,
o filtro por vários termos, a opção não escolhida, e o formato das chaves da busca batendo com a
âncora que cada linha escreve.

---

## 16. Aparência e CSS personalizado (fase 5, 2026-08-05)

O diferencial que o autor pediu: **cada pessoa formata a aparência da própria ficha**, com cor,
imagem e gif, e quem sabe CSS escreve CSS.

Isto só foi possível porque a decisão de pintar por TOKEN foi tomada na fase 0. Um tema é,
literalmente, um mapa de `--afty-*`.

### As quatro camadas

| Camada | O que é | Para quem |
|---|---|---|
| **Preset** | cinco temas prontos: Padrão, Pergaminho, Sangue, Abissal, Terminal | um clique, ninguém precisa saber nada |
| **Formulário** | seletor de cor em 13 tokens nomeados, mais fonte e arredondamento | quem quer a cor dele sem escrever CSS |
| **Imagem** | url de fundo, com opacidade, encaixe e posição | gif e arte de fundo |
| **CSS livre** | um `<style>` dentro da raiz da Ficha | quem sabe CSS |

⚠ **O Pergaminho é um tema CLARO**, e ele existe para provar a tokenização: se um único lugar da
Ficha tivesse cor escrita como classe do Tailwind, ele apareceria como uma mancha escura.

### A ordem de precedência é a regra

Três blocos, todos sem camada e de mesma especificidade, então **quem vem depois vence**:

```
ficha.css (padrão)  →  <style> das variáveis (preset, depois formulário)  →  <style> do usuário
```

E os três vencem as utilidades do Tailwind, que vivem em `@layer`. Nenhum `!important` em lugar
nenhum. Coberto por assert que confere a ordem dentro do bloco gerado.

⚠ **Trocar de preset LIMPA o que o formulário mudou.** Sem isso, escolher Pergaminho depois de mexer
nas cores deixaria um fundo claro com o texto que foi escolhido para o escuro.

### O contrato de classes

17 seletores documentados, **na tela** (fechados, atrás do botão Seletores) e no código. A promessa é
que eles não mudam. Classe do Tailwind não é API.

⚠ **Um assert varre o `ficha.css` e todo o JSX e reprova se o contrato prometer um seletor que não
existe.** Foi ele que pegou o `[data-afty-stat]` anunciado e nunca emitido, na primeira rodada. Um
contrato que promete gancho inexistente é pior que nenhum contrato.

### A saída de emergência, em três camadas

CSS livre permite escrever `.afty-ficha * { display: none }` e se trancar para fora da própria ficha.

1. **O interruptor Ligado/Desligado**, dentro do painel.
2. **O bote salva-vidas**, um botão que mora **FORA da raiz da Ficha**, com estilo embutido (que
   vence qualquer folha sem `!important`) e `z-index` máximo. Só aparece para quem tem CSS livre
   ligado: um botão permanente seria sujeira para quem nunca vai abrir o editor.
3. **`?semcss=1` na URL**, lido antes de o tema existir e sem depender de nenhum botão continuar
   clicável. É a saída à prova de tudo.

### Isolamento e sanidade

- **`@scope (#afty-ficha)`** embrulha o CSS do usuário. Chegou no Chrome, no Safari e no Firefox em
  2024. ⚠ Sem ele o CSS **vaza para a página inteira**, e o painel **avisa** em vez de fingir
  isolamento.
- **`@import` é removido**: é a única regra que busca arquivo remoto por conta própria.
- **`</style` é removido**, defensivamente.
- **A url da imagem é saneada** contra aspas e parênteses, senão dá para sair do `url()` e escrever
  CSS por fora. Coberto por assert com uma url maliciosa de verdade.
- ⚠ **Isto não é uma caixa de areia**, e não tenta ser: quem escreve CSS na própria ficha pode se
  atrapalhar sozinho, e é para isso que existem as três saídas.

### Onde o tema mora

Chave própria (`fm_ficha_tema_afty_v1:<id>`), **não dentro da criatura**, pelo mesmo motivo da
sessão: o Salvar do criador não tem como pisar nele. Com um **padrão global** como segunda tentativa,
que responde o D8: é por ficha **e** global.

⚠ **O preço é que o tema não viaja no export da criatura.** Se isso incomodar, o caminho é um
exportar e importar do tema como texto, que não custa quase nada.

### Uma duplicação deliberada, com trava

O preset Padrão repete os 13 valores que o `ficha.css` já declara, porque o seletor de cor precisa
saber a cor de partida sem ler o CSS computado (que só existe depois de o elemento estar na tela).
**Um assert lê os dois arquivos e compara**, então divergir quebra o teste.

### Verificação

`npx eslint src/systems/afty/ src/App.jsx` limpo, `npx vite build` limpo, e **24 asserts** novos
(**93 no total**).

---

## 17. Buffs, e o tema viajando junto (2026-08-05, tarde)

### O tema MUDOU DE CASA: agora ele mora na criatura

⚠ **Isto reverte a decisão da seção 16.** O motivo é do autor e é decisivo: *"quero mandar minha
ficha bonitinha para os outros"*. Um tema em chave local nunca sai do navegador de quem o fez.

O risco que me fez começar pela chave separada **não existe**, e bastava ter olhado: o
`update(id, patch)` do armazenamento faz **merge** (`{ ...c, ...patch }`), então um Salvar do criador
que não conhece o campo `aparencia` **preserva** o que já está lá. E o export e o import copiam a
criatura inteira (`...c`), então o tema viaja de graça nos dois sentidos.

- `aparencia: null` novo no `createBlankAfty`.
- `carregarTema(creature, id)` procura em três lugares, nesta ordem: a criatura, a chave local
  (fichas temadas antes desta mudança, que continuam funcionando) e o padrão global.
- A Ficha grava por `onSalvarTema`, que o `App.jsx` liga em `storage.update(id, { aparencia })`.
- O **padrão global** continua no `localStorage`, porque ele é preferência de quem usa e não da ficha.

### A aba Prompt IA

⚠ **Quem quer a ficha bonita nem sempre sabe CSS, mas todo mundo tem uma IA à mão.** O que falta a
essa IA é o CONTEXTO: sem saber que existe uma ficha do Afty, quais variáveis existem e quais classes
são estáveis, ela chuta seletor e escreve CSS que não pega em nada.

A seção CSS do painel virou três abas: **CSS**, **Seletores** e **Prompt IA**. A terceira gera um
prompt completo e o copia com um clique. O que ele leva:

- o que a ficha é e como ela é montada;
- que o CSS entra dentro de `@scope (#afty-ficha)`, então não se repete o `#afty-ficha`;
- **as 29 variáveis, com valor padrão e o que cada uma pinta**;
- **os 17 seletores do contrato**, mais os atributos `data-afty-*`;
- as sete regras (só CSS na resposta, `@import` não funciona, imagem por URL e nunca data URI, não
  esconder a ficha, cuidar do contraste, nada de `!important`, teto de 64 KB);
- **o CSS que já está na ficha**, já saneado, para a IA continuar de onde parou.

O prompt sai da MESMA fonte que a Ficha usa, e **seis asserts** conferem que ele cita toda variável e
todo seletor. Um prompt que descreve uma variável morta é pior que nenhum prompt.

### Uma duplicação a menos: `TOKENS_DOC`

Os valores padrão eram escritos em dois lugares (o `ficha.css` e o preset Padrão) e o prompt seria o
terceiro. Agora existe **`TOKENS_DOC`**, uma lista com id, valor e o que cada token pinta, e dela
saem as três coisas. Dois asserts fecham o cerco: um compara token a token com o `ficha.css`, e o
outro reprova se o CSS tiver uma variável que a documentação desconhece.

### Fase 4: os buffs

**Camada 1, os catalogados.** Os `COMBATE_ESTADOS` reapresentados na aba, com a mesma filtragem da
bancada do criador. Fora de combate a lista fica **apagada em vez de sumir**: o jogador precisa ver o
que existe para saber que tem de entrar em combate primeiro.

**O delta, que é a parte nova.** Cada estado ligado mostra em chip o que ele está fazendo agora
(`Dano +14`, `Defesa +2`, `Dados +2d8`). ⚠ **O mecanismo não pede nada do Motor**: roda o
`deriveAfty` de novo com aquele estado desligado e compara. É exato por construção, porque quem
calcula a diferença é o mesmo código que calcula a ficha.

⚠ **Só os estados LIGADOS entram na conta**, e não é economia: a pergunta útil é "o que a Brutalidade
está me dando AGORA". De quebra o custo cai de um derive por linha visível para um por linha ligada,
que na prática são três ou quatro (uns 7ms).

**Camada 2, os ad-hoc** (M1). "+2 de Defesa por 3 rodadas" entra por `efeitosDaSessao`, no mesmo
shape do Funcionamento Básico, então o seletor de canal, o DSL inteiro e o painel de fontes vieram de
graça: o buff aparece **nomeado** na lista de fontes do número que ele mudou.

⚠ **`duracao: "temporaria"` é FORÇADA**, e não é escolha do jogador. Um +4 de Força emprestado pelo
aliado não pode destravar uma Habilidade que pede Força 18, que é exatamente a regra do autor de
2026-07-28. Coberto por assert que compara `attrEff` com `attrPermanente`.

**Camada 3, as condições.** Com número desde 2026-09-21, quando o autor mandou os textos e a regra
de não acumular. Até ali eram marcadores com duração e sem número, porque marcar "Cego" com um -4
inventado seria número saído do nada. Ver `docs/afty-condicoes.md`.

### Verificação

`npx eslint src/systems/afty/ src/App.jsx` limpo, `npx vite build` limpo, **117 asserts** no total
(24 sessão, 25 rolagem, 20 conteúdo, 33 tema, 15 buffs).

---

## 18. Dois consertos do CSS personalizado (2026-08-06)

Os dois vieram do autor usando a coisa de verdade, e os dois eram meus.

### O painel de fontes ficava ATRÁS do conteúdo

O painel era `position: absolute` dentro da linha, o que o prende ao **contexto de empilhamento** do
cartão em que ele nasceu. Basta o cartão ganhar `backdrop-filter`, `transform`, `filter` ou
`opacity` para virar um contexto próprio, e a partir daí **nenhum z-index salva**: o cartão seguinte,
que vem depois no documento, pinta por cima dele inteiro.

⚠ No criador isso nunca apareceu porque o CSS é meu. Na Ficha o CSS é do usuário, e **vidro fosco nos
cartões é das primeiras coisas que qualquer IA escreve**.

**O conserto:** na Ficha o painel virou **flutuante**. Ele é enviado por portal e posicionado em
`fixed`, a partir do retângulo do gatilho, e com isso sai de dentro do cartão de vez.

⚠ **O portal vai para `#afty-ficha`, e NÃO para o `document.body`.** Dois motivos, e os dois são
fatais se errar: as variáveis `--afty-*` são declaradas em `.afty-ficha` e não chegariam ao body, e o
`@scope (#afty-ficha)` do CSS do usuário também não alcançaria o painel. Ele ficaria sem tema nenhum.

Com o painel em `fixed` e coordenadas calculadas na abertura, **rolar e redimensionar fecham**, senão
ele fica plantado no ar longe do número que explica. Ele também abre para CIMA quando o gatilho está
na metade de baixo da tela.

**De quebra, o painel passou a ser tematizável.** Ele era pintado com classe do Tailwind
(`bg-slate-950`), então num tema Pergaminho seria uma caixa preta. Agora sai de token, com
**fallback em todo `var()`**: o mesmo componente é usado pelo criador, que não tem a raiz
`.afty-ficha` e portanto não tem variável nenhuma declarada.

⚠ O `PainelDeFontes` ancorado **continua igual** para o criador. Lá o hover é CSS puro e funciona.

### As IAs pintavam só o cabeçalho

Não era limitação do modelo: **o contrato tinha 17 seletores e quase todos eram do cabeçalho**. A IA
não tinha como saber que existia um corpo com quatro abas.

Três mudanças no prompt:

1. **O contrato foi para 45 seletores**, agrupados em Estrutura, Cabeçalho, Corpo, Controles e
   Camadas. O grupo **Corpo** sozinho tem 10.
2. **`MAPA_DA_PAGINA`**, uma árvore que mostra o cabeçalho, as quatro abas e o que cada uma contém.
3. Um aviso explícito de que **o corpo é a maior parte da ficha** e um tema que pinta só o topo fica
   pela metade.

Mais **`ATRIBUTOS_DOC`**, com os nove `data-afty-*` que permitem mira fina, e uma regra nova: **não
pôr `overflow: hidden` em `.afty-card` nem em `.afty-linha`**, que era a outra metade do bug do
painel.

Também entrou o `data-afty-aba` nos botões de aba, que o contrato prometia e ninguém emitia. Foi o
assert de contrato que pegou.

### Verificação

`npx eslint src/systems/afty/ src/App.jsx` limpo, `npx vite build` limpo, **121 asserts** (24 sessão,
25 rolagem, 20 conteúdo, 37 tema, 15 buffs). Sete asserts novos, entre eles um que reprova se o
prompt deixar de citar o mapa, as quatro abas ou os seletores do corpo.

### Sobre o repositório com mais gente

O commit **#018 do GoliasK** (perícias personalizadas e ofícios) entrou em cima do #017 e foi trazido
por fast-forward antes de qualquer edição. Ele mexe em `afty-pericias.js`, `afty-derive.js` e
`afty-schema.js`, que a Ficha consome, e **não quebrou nada**: perícia personalizada e Ofício chegam
na aba Perícias com o shape de sempre, são roláveis e a busca global as acha. O campo `aparencia` que
eu tinha somado ao schema sobreviveu ao merge dele.

---

## 19. Fase 6, o acabamento (2026-08-06)

A última fase do plano: **celular e tablet a sério, densidade e impressão**. Nenhum
número novo e nenhuma regra nova, só a Ficha se comportando em tela pequena e em papel.

### Densidade, e o que ela NÃO faz

Duas posições, num interruptor no cabeçalho: **Confortável** e **Compacta**. A raiz
carrega `data-afty-densidade`, e o resto é CSS.

A decisão que vale registrar é o **limite**: a compacta **aperta e não esconde**.
Nenhum número, nenhuma linha e nenhum texto sai da tela. Uma densidade que apaga
conteúdo obriga a voltar para a confortável para conferir qualquer coisa, o que é o
oposto de por que alguém troca de densidade: quem escolhe compacta quer ver **mais**
de uma vez. Tem assert varrendo as regras da compacta e reprovando qualquer
`display: none` ou `visibility: hidden`.

A exceção interna é o **texto do livro**, que não encolhe junto. Parágrafo de regra
em corpo menor é o primeiro lugar onde a compacta viraria ilegível, então lá só a
entrelinha cede.

**Onde ela mora:** chave global no `localStorage`, e **não** na criatura como o tema.
Densidade é preferência de **aparelho** e não de personagem: a mesma ficha quer
compacta no tablet de mesa e confortável no monitor, e se viajasse no export chegaria
imposta na tela dos outros. É a razão de ela não ter entrado no objeto do tema.

### Celular: o problema é ALTURA, não largura

O cabeçalho é fixo e leva identidade, três vitais, até doze defesas e as abas. Numa
tela de 360×740 isso come a tela inteira, e o corpo da ficha (que é o que se veio ler)
nasce fora dela.

Duas mudanças:

1. **A fileira de controles vai para linha própria.** São sete botões mais o contador
   de rodada, e com o alvo de toque de 44px que o `pointer: coarse` já impunha eles
   somam mais de 300px. Ao lado do nome, numa tela de 360, esmagavam o nome da
   criatura até três letras.
2. **O cabeçalho encolhe ao rolar, e só então.** Rolou: as barras dos vitais somem, os
   passos de `−`/`+` somem, o retrato sai, e os vitais viram uma faixa de números com
   o campo ainda editável, que é o que importa no meio da luta.

O ponto 2 tem uma regra explícita: **nada some do cabeçalho parado**. Tudo que
desaparece está atrás do `data-afty-compacto="sim"`, senão o jogador abre a ficha e
não vê a barra de PV nenhuma vez. Um assert varre a media query do celular e reprova
qualquer `display: none` que não esteja atrás desse atributo.

O painel de rolagens passa a ocupar a largura toda no celular: encolhido no canto ele
ficava com duas palavras por linha.

### O cabeçalho da G2 no celular (app Era de Ouro, etapa E5, 2026-11-19)

No telefone (até 720 px) a placa da G2 ficou numa fileira de identidade (voltar, retrato de 52 px, nome e linhagem numa linha
cada com reticências, controles), a fileira dos recursos com número de 22 px, os valores e o Agora numa fileira cada. A barra de
rolagens virou um botão no fim da linha das abas (`PainelDeRolagens` com `compacto`): o total da última rolagem e a marca do modo,
e o modo e o histórico abrem dele. O painel de um recurso abre na folha de baixo (`FolhaInferior`) com os atalhos −1 −5 −10 +1 +5,
sem abrir o teclado. O cabeçalho parado mede 271 px em 360 a 412 px (era 463). A regra "nada some do cabeçalho parado" ganhou
teste no `asserts/t-g2-celular.mjs`: nenhuma regra de largura de celular do `efeitos-g2.css` esconde uma peça do cabeçalho, só
enfeite (as espadas do Combate, a legenda "Rolagem"). Na segunda parte (mesma data) o botão dos Livros virou aba na borda
também na G2, os números da faixa fina viraram botões de 44 px que abrem a mesma folha, e o palco de Habilidades e Efeitos passou
a medir pelo cabeçalho recolhido (`--afty-ficha-topo-recolhido`), com a página rolando só até o cabeçalho recolher. Detalhes e
medições em `docs/app-celular.md`.

### As marcas da linha em linha estreita (2026-10-03)

Abaixo de **560px de linha** (`@container itemficha`, em ficha.css), as marcas da linha
fechada (a origem, a Especialização, o Nível, a categoria da Aptidão) **saem dela e aparecem
dentro da linha aberta**, na mesma faixa dos números de mesa. Nada fica escondido de vez:
quem quer a marca abre a linha (autor, 2026-10-03).

A pergunta vai à **linha**, e não à janela, porque a aba também é desenhada no painel do
Encontro. Até essa data as marcas tinham `hidden sm:inline-flex`, que nunca escondeu nada: o
`display` do `.afty-chip`, escrito fora de camada, vence o `hidden` do Tailwind. Em 390px, as
Habilidades do Combatente com marca e contador de usos ficavam com o nome em **0px**. O
`asserts/t-ficha-linhas.mjs` reprova qualquer `.afty-chip` com `hidden` do Tailwind.

### Impressão

**O que imprime é o que está na tela.** A aba aberta imprime, as outras três não
existem no documento, e Habilidade fechada não tem o texto renderizado. Isso é
deliberado e não é limitação a corrigir: abrir tudo para imprimir sairia com trinta
páginas de regra que ninguém pediu. Quem quer o texto de uma Habilidade no papel abre
ela antes.

O papel é preto no branco, o cabeçalho fixo vira estático (fixo em papel repete em
toda página ou cobre o conteúdo), cartão e linha ganham `break-inside: avoid`, e nada
que só serve para clicar vai para o papel: botões, abas, passos, estrelas de favorito,
o painel de rolagens e o painel de fontes.

**A decisão técnica:** a impressão **reescreve os tokens**, e não pinta com cor
literal. Se ela pintasse com cor escrita à mão, o CSS do usuário (que vem depois e no
mesmo peso, ver a seção 14) brigaria com ela e o papel sairia escuro de novo.
Reescrevendo `--afty-fundo` e companhia, o tema do usuário sai claro junto, de graça.

### Contrato

Duas entradas novas, e as duas entram no prompt para a IA: a classe
`.afty-controles` (a fileira de botões do cabeçalho) e o atributo
`[data-afty-densidade]`. O respiro do fim do `<main>`, que era mirado por
`main > .h-24`, ganhou a classe `.afty-respiro`: classe de utilidade do Tailwind não é
API, e trocar o respiro de 24 para 28 quebraria a impressão em silêncio.

### Verificação

`npx eslint src/systems/afty/` e `npx vite build` limpos, **133 asserts** (24 sessão,
25 rolagem, 20 conteúdo, 37 tema, 15 buffs, **12 da fase 6**), `src/components/`
intocado.

### O que fica de fora, e por quê

- **Impressão de tudo de uma vez.** Ver acima: é decisão, não pendência.
- **Rolagem de Feitiço**, que continua parada no `resumoFeiticos` devolver `valor`
  pronto para exibir em vez de `{dados, faces, fixo}`. Ela entra junto com o
  `afty-feiticos.js` passar a ler o Motor.
- **Habilidades na aba Ações**, que continua na pergunta D7: nenhum catálogo tem
  metadado de ação, custo ou usos.
- **D3, D6, D9 e D10** seguem sem resposta do autor.

---

## 20. Feitiço que rola, seletor de canal e dois consertos (2026-08-06, tarde)

### O Feitiço passou a rolar

Era a lacuna funcional mais antiga da aba Ações: o Feitiço mostrava `8d6` como texto
morto enquanto Dano, Cura e Manobra já rolavam.

**A causa não era o motor, era o formato.** O `resumoFeiticos` devolvia só o `valor` já
pronto para exibir (`"8d6"`, `"3× 4d8"`, `"Somente Condição"`), e a Ficha não parseia
string: reler os dados de uma notação seria desfazer trabalho que o motor já fez, e
quebraria no primeiro formato novo. Os números sempre estiveram lá, em `calc.dados` e
`calc.tipoDado`, no mesmo lugar de onde a notação sai.

Entrou o `rolagensDoFeitico(f, calc)`, exportado do `afty-feiticos.js`, e o campo
`rolagens` no resumo. É uma **lista** porque um Feitiço tem mais de uma rolagem de
verdade:

| Caso | O que sai |
|---|---|
| Dano comum, Dano na Alma | uma rolagem |
| Curativo | uma rolagem, com `tom: "cura"` (senão o log pinta cura de vermelho) |
| Dano contínuo | **duas**: o Golpe Inicial e o Por Rodada |
| Múltiplos Disparos | uma, com `vezes` = os disparos |
| Golpeador com vários golpes | uma, com `vezes` = os golpes |
| Somente Condição | **nenhuma** |
| Auxiliar de Múltiplos Efeitos, Passivo, Especial sem dano | nenhuma |

Duas decisões:

- **`vezes` não multiplica os dados.** Cada disparo e cada golpe tem acerto próprio, e
  somar tudo numa rolagem só sairia com o dano de todos acertando. Ele vira um contador
  `×3` ao lado, e cada clique rola um.
- **"Somente Condição" não oferece botão.** O Feitiço trocou o dano inteiro pela
  condição, e um botão ali mentiria sobre o que ele faz.

Uma linha nova no `calcularFeiticoDano`: `contDadosPorRodada`, a **quantidade** de dados
do contínuo e não só a notação, pelo mesmo motivo de sempre.

### O seletor de canal dos Buffs

Pedido do autor: o `<select>` nativo de canais no buff ad-hoc virou o **seletor do
Motor** (Habilidades > Funcionamento Básico). São dezenas de canais, e o nativo os
despeja num tubo de 300px sem grupo nenhum: achar "Margem de Crítico" era rolar até
topar com ele. O do Motor usa a **largura**, com três colunas, e procurar vira varrer
com o olho. Busca sem acento, setas, Enter e Esc.

⚠ Ele foi **copiado e repintado**, não importado. O `CanalPicker` do criador é uma
função local sem export, e a pintura dele é classe de cor do Tailwind (`bg-slate-950`),
que não sobrevive ao tema da Ficha. A lógica é a mesma de propósito; a pintura saiu por
token, e um assert reprova se qualquer `bg-slate` ou `text-purple` voltar para a cópia.
As quatro classes novas entraram no contrato do tema.

O `<select>` das **Condições** continua nativo, e está certo: são 26 nomes numa lista
chapada, sem grupo e sem nota, que é exatamente o caso em que o nativo serve.

### Dois consertos

- **O painel de rolagens cobria o botão dos Livros.** O `PdfFab.jsx` do grimório 2.5.2
  é um círculo de 56px fixo em `bottom-4 right-4`, e o painel caía em cima dele. Aquilo
  é somente-leitura, então quem desvia é o Afty: o painel subiu para `bottom: 5.5rem` e
  o respiro do fim da aba cresceu junto. Tem assert, porque a correção é um número que
  parece arbitrário e alguém "arrumaria" o painel de volta para o canto. Esse layout
  foi substituído pelo ajuste de posição de 2026-10-08, descrito no início deste guia.
- **O rodapé de feedback e o aviso de abertura saíram**, a pedido do autor: a pesquisa
  fechou. É a única mudança fora de `src/systems/afty/`, e foi autorizada
  explicitamente. O `components/FeedbackPrompt.jsx` continua no lugar, sem uso, e
  `src/components/` não foi editado.

### Verificação

`npx eslint src/App.jsx src/systems/afty/` e `npx vite build` limpos, **150 asserts**
(24 sessão, 25 rolagem, 20 conteúdo, 37 tema, 15 buffs, 16 da fase 6, **13 do Feitiço
que rola**), `src/components/` intocado.

---

## 21. Sub-abas na aba Habilidades (2026-08-06)

Pedido do autor: a lista de **Habilidades de Especialização** ficou grande demais em
ficha de nível alto, e os **Níveis Lendários** precisavam separar Melhorias Superiores
de Habilidades Lendárias.

### Como a divisão funciona

Cada item ganhou um campo `sub` (`{ id, label }`), e o componente monta as sub-abas a
partir do que os itens trazem. Duas fontes:

- **Especialização**: a sub sai do próprio `h.especializacaoId`, e não de uma lista
  escrita à mão. Classe nova entra sozinha, sem tocar em nada.
- **Níveis Lendários**: divisão fixa em `SUBS_ALTO_NIVEL`, com Melhorias Superiores,
  Habilidades Lendárias e Habilidade Ápice. São três coisas de natureza diferente que
  nunca foram uma lista só de verdade. O Ápice ganhou aba própria em vez de ser
  empurrado para dentro das Lendárias: é um item só, e a aba dele é auto-explicativa.

Quatro regras, todas com assert:

1. **Uma divisão só não vira aba.** Numa ficha de classe única, "Lutador" apareceria
   sozinho por cima de uma lista que já é toda do Lutador: pura perda de fileira. As
   sub-abas aparecem a partir de duas.
2. **Dividir não some com item nenhum.** A soma das divisões é a lista inteira, e há
   assert conferindo isso: é o que impede a sub-aba de virar um filtro que engole
   conteúdo.
3. **A busca abre a divisão onde o item mora.** Sem isso o jogador buscaria uma
   Habilidade, a Ficha trocaria para a aba certa e não mostraria nada.
4. **A divisão vazia cede a vez.** O filtro local pode esvaziar a que está aberta, e aí
   a primeira com item assume.

A etiqueta que virou aba saiu das linhas: "Melhoria Superior" repetido em toda linha,
logo abaixo de um cabeçalho que já diz "Melhorias Superiores", é ruído. O mesmo vale
para o nome da Especialização quando ela é a aba aberta.

### A decisão técnica que se repetiu

A sub-aba ativa é conta de **leitura**, e não estado escrito por efeito. A escolha
guarda junto qual destaque estava valendo quando ela foi feita (`destaqueVisto`), e é
isso que deixa a busca mandar na aba sem precisar de um `useEffect` que escreveria
estado. É a terceira vez que o `react-hooks/set-state-in-effect` do projeto empurra
para a solução melhor: já tinha acontecido com o clamp da sessão e com a busca global.

### Verificação

Lint e build limpos, **163 asserts** (28 no conteúdo, 21 na fase 6), `src/components/`
intocado.

---

## 22. Fase 7: o inventário e os atributos (2026-08-06)

As sete fases do plano estavam fechadas, então esta fase saiu de uma varredura do que
o `deriveAfty` calcula e a Ficha nunca mostrava. Achei quatro coisas: **atributos**,
**equipamentos**, **domínios** e **invocações**. Esta fase entrega as duas primeiras.

### Os seis atributos

Buraco antigo e simples: a Ficha mostrava os derivados (Defesa, CD, os três tipos de
teste) e não mostrava **de onde eles saem**. Na mesa, "faz um teste de Força pura"
acontece o tempo todo, e não havia onde ler o número.

Entraram no topo da aba Perícias, que é a aba dos testes. O **valor** é o número
grande e o **modificador** é a pastilha embaixo, porque os dois se usam: o valor em
pré-requisito e em regra que lê atributo, o modificador em toda conta. **Só o
modificador rola**, como teste puro. O valor exibido é o `attrEff`, já com o que o
Motor soma e já aparado no limite, com as fontes no hover como todo número da Ficha.

### O inventário

Armas, uniformes, escudos e itens existiam no criador e **nunca chegavam à mesa**: quem
quisesse ler o que o próprio talismã faz voltava ao criador. Agora há uma aba
**Equipamentos**, com sub-abas por tipo (as mesmas da fase anterior, com o componente
extraído para `GrupoComSubAbas.jsx` e usado pelas duas abas).

Três decisões:

1. **O inventário é uma lista SEPARADA do conteúdo**, e não um sétimo grupo da aba
   Habilidades. Os critérios são outros: aquela lista é "o que a criatura **sabe
   fazer**" e esta é "o que ela **carrega**". Juntas, a aba Habilidades mostraria espada
   no meio de Habilidade e o contador de 193 itens contaria bandagem. O **formato**,
   porém, é o mesmo de propósito, e é o que dá ao inventário o texto verbatim, o
   Rápido, o destaque da busca e o filtro sem uma linha nova.
2. **Os números do equipamento não se repetem na aba.** O bônus de Defesa do uniforme,
   a RD do escudo e o acerto da Ferramenta já entram na Defesa, na RD e na linha de
   Dano, com as fontes no hover de cada um. Repetir aqui seria convidar a somar duas
   vezes. A aba mostra o que não está em lugar nenhum: o que se carrega, quanto pesa e
   o texto de cada item.
3. **A sobrecarga ganhou destaque**, com barra e as duas penalidades escritas. É
   penalidade que se esquece: −5 de Defesa e −4,5m de Deslocamento saem do nada se
   ninguém disser de onde vêm. Os dois já estão descontados nos números do topo.

A chave de cada linha é o `uid` da **entrada**, e não o id do catálogo: duas Katanas
com encantamentos diferentes são duas linhas, e chave repetida faria as duas abrirem
juntas. Os encantamentos da Ferramenta Amaldiçoada aparecem como as opções aninhadas de
uma Habilidade, porque é a mesma coisa: uma escolha dentro do item.

Como em Habilidades, **a aba não edita nada**. Comprar, equipar e encantar são escolhas
de ficha, e escolha mora no criador. Tem assert reprovando qualquer controle de edição
que apareça no arquivo.

### Verificação

Lint e build limpos, **176 asserts** (13 novos do inventário e dos atributos),
`src/components/` intocado.

### O que sobrou desta varredura

- **Domínios** (`derived.dominios`) e **Invocações e Hordas** (`derived.invocacoes`,
  `derived.hordas`) continuam fora da Ficha. Os dois são conteúdo de combate, com texto
  e números já resolvidos, e a casa deles provavelmente é a aba Ações. É o próximo
  passo natural.
- **D3, D6, D9 e D10** seguem sem resposta do autor, e **D7** (Habilidades na aba
  Ações) continua travada na falta de metadado de ação nos catálogos.

---

## 23. Fase 8: Domínios e Invocações, e o chip serrilhado (2026-08-06)

### O conserto: marca que é número tem largura fixa

O autor apontou que **os Níveis nas Habilidades de Especialização estavam em tamanhos
diferentes**. "Nível 1" e "Nível 20" são textos de larguras diferentes, e como chip eles
serrilhavam a coluna da direita: cada linha empurrava o próprio chip para um lugar. É
exatamente o mesmo problema que a grade de defesas teve no cabeçalho, e a resposta é a
mesma: **célula de tamanho igual**.

As marcas deixaram de ser string e viraram `{ label, tipo }`. Só as que são **número**
ganham tipo (`nivel`, `vezes`, `espacos`), e só elas recebem largura mínima e número
tabular. As que são palavra ("Lutador", "Equipado") ficam do tamanho do texto, porque
forçar largura nelas abriria buraco no meio da linha. Tem assert reprovando `min-width`
no `.afty-chip` genérico.

### Domínios

A **Expansão de Domínio** entrou na aba **Ações**, e não em aba própria: ela É uma ação
de combate, com custo em PE e duração em rodadas, e o jogador procura por ela onde
procura o resto do turno dele. Cada linha traz área, duração, PV do domo e custo, com
rótulo e hover de fontes, e continua visível quando abre.

⚠ **O corpo aberto não é mais um parágrafo** (2026-09-11). Até então a Ficha mostrava o
texto pronto do `textoDoDominio`, que repetia em prosa os números da linha e deixava os
efeitos DESTA expansão depois dos cinco efeitos iguais em toda expansão. Hoje o motor
entrega o `corpoDoDominio`, só texto e em estrutura, e a ordem é: a execução, os efeitos
desta expansão, a aparência, e por último "Toda Expansão" numa grade que se ajusta à
largura do cartão. A Ficha continua sem remontar nada: ela desenha a estrutura que vem.

### Invocações

Ganharam **aba própria**, e o motivo é o oposto do anterior: uma Invocação não é uma
ação, é uma **criatura**, com PV, Defesa, Deslocamento, CD, cinco Testes de Resistência
e ações próprias. Empurrá-la para a aba Ações misturaria dois níveis de coisa.

O ponto inteiro da aba é que **as ações dela rolam**, com o acerto e o dano da própria
Invocação: no meio da luta o jogador rola pela Invocação sem sair da Ficha. Os avisos do
resolver aparecem, no cartão e por ação, porque eles dizem que a Invocação está fora das
regras e escondê-los seria esconder o que precisa ser consertado. As Hordas entram numa
lista simples no fim.

**A Quimera tem ficha própria (2026-09-23).** Ela deixou de ser um resumo de quatro pastilhas no pé da aba:
é um cartão na fileira, e selecionada abre a ficha inteira de uma invocação, com a pastilha "Quimera" e as
fundidas no cabeçalho. Vale igual no painel de Encontros. Detalhes e a regra da Vida em
`docs/afty-invocacoes.md`.

### Verificação

Lint e build limpos, **186 asserts** (9 novos), `src/components/` intocado.

---

## 24. DÚVIDAS E PROBLEMAS PARA REVISAR COM O AUTOR

Lista pedida pelo autor em 2026-08-06. Nada aqui está errado a ponto de travar o uso, e
nada aqui foi decidido por mim sem estar escrito.

### Achados no código, que podem ser bug de regra

1. **Domínio sem a Aptidão fica meio resolvido.** Uma criatura que tem um Domínio
   gravado mas não tem nenhuma das três Aptidões de Expansão recebe `versao: ""`, e daí
   saem `area: ""` e `custo: 0` — mas o **texto continua sendo gerado inteiro**, com
   área e duração dentro dele. Na Ficha isso aparece como uma linha sem área e sem
   custo, com um parágrafo completo embaixo. É inconsistência do resolver, não da Ficha.
   **Pergunta:** domínio sem Aptidão deveria sumir da Ficha, ou aparecer com um aviso?

2. **A Invocação valida a ação mas o criador deixa gravar.** Uma Ação de Ataque marcada
   como Simples gera o aviso "Ação de Ataque deve ser Complexa" e continua valendo.
   Segue a convenção do projeto (avisa, não impede), então só confirmo se é intencional
   aqui também.

3. **O PV das Invocações não entra na sessão.** O número que a Ficha mostra é o
   **máximo**, e não um recurso que se gasta. Dar barra própria a cada Invocação sem o
   descanso saber o que fazer com elas deixaria a ficha com números que ninguém zera.
   **Pergunta:** a Invocação deve ter PV rastreado na sessão?

### Dívida técnica que eu criei ou herdei

4. **O dano da Invocação ainda é string.** O `resolveInvocacao` guarda o dado como
   `"2d12"` e a aba quebra o texto para rolar. É a última coisa da Ficha que parseia
   notação, e é o mesmo problema que o Feitiço tinha antes do `rolagensDoFeitico`. O
   conserto é do mesmo tamanho: devolver `{ dados, faces }` do lugar onde a notação é
   montada.

5. **A Ficha está com sete abas.** Ações, Habilidades, Perícias, Equipamentos,
   Invocações, Buffs. No celular elas rolam na horizontal, o que funciona, mas passou do
   ponto em que tudo cabe de uma vez num monitor estreito. **Pergunta:** vale agrupar,
   ou sete está bom?

6. **Domínio na aba Ações e Invocação em aba própria** é uma assimetria deliberada, e
   está justificada acima, mas é decisão minha e o autor pode discordar.

### Do que já estava aberto

7. **D3** (descanso curto e longo, e o que cada um devolve), **D6** (condições com
   mecânica), **D9** (RD abatendo dano automaticamente) e **D10** (trilho lateral)
   continuam sem resposta.

8. **D7** segue travada: nenhum catálogo tem metadado de ação, custo ou usos, então as
   Habilidades não podem entrar na aba Ações sem inventar a classificação.

9. **Sub-aba única não aparece** (uma Especialização só). Foi decisão minha, e é
   reversível numa linha se o autor preferir a aba sempre visível.

10. **O Ápice ganhou sub-aba própria** nos Níveis Lendários, em vez de entrar junto das
    Lendárias. Também é decisão minha.

### Fechado em 2026-08-28: o chip do buff mentia em toda linha ligada

11. **Bônus fantasma no delta dos estados de combate** (achado do autor, por captura de
    tela: a Postura da Devastação exibindo "Defesa +5", e a Postura do Céu exibindo
    "Defesa +5" além do "Atenção +2" que é dela). **Corrigido**, e não era erro de conta
    nem de regra: era **erro de entrada**.

    O `deltaDosEstados` descobre o que um estado ligado está fazendo derivando a ficha de
    novo com ele desligado e subtraindo. Só que o `deriveAfty` da tela recebia sete
    opções de sessão e o derive de comparação recebia **uma** (`almaAtual`). As seis que
    faltavam — a Guarda Inabalável, a concessão do mestre e os três de Ritual — existiam
    de um lado da subtração e não do outro, então **a diferença entre as duas listas de
    opção era creditada ao estado medido**. Como o mesmo excedente entrava em toda
    comparação, o número aparecia em **todas as linhas ligadas de uma vez**, e num
    Calamidade com a Guarda erguida ele valia exatamente os +5 de Defesa dela.

    O conserto é de forma, não de fórmula: as opções viraram **um objeto só**
    (`opcoesDerive`, no `AftyFicha.jsx`), com dois leitores e nenhuma cópia escrita à mão.
    Quem acrescentar uma oitava opção amanhã não tem como esquecer a segunda lista, porque
    não há segunda lista. Travado pelo `asserts/t-delta-buffs.mjs`, que reproduz as duas
    posturas da captura.

    Dois vizinhos consertados no mesmo lugar, porque eram a mesma classe de erro:

    - o tipo de estado **`multi`** (que chegou com o Concentrar Aura, no mesmo dia) não
      era conhecido pelo `padraoDe`, e caía calado no ramo da faixa. Um assert agora
      recusa qualquer tipo novo que o delta não saiba desligar;
    - os **`estadosExtras`** (Habilidade Única, Técnica de Estilo, Conjurador e as Auras)
      nunca ganhavam chip nenhum: a aba desenhava a linha e o delta só varria o catálogo
      estático. Agora os dois entram na mesma varredura.

    **Lição que vale para o resto da Ficha:** comparar duas derivações é exato só enquanto
    as duas receberem a mesma entrada. Mesmo código com opções diferentes mente igual a
    código diferente, e mente pior, porque **parece** certo.

### Fechado em 2026-08-28: a aba Buffs reorganizada

12. **A aba Buffs não escalava para ND alto** (queixa do autor: "está bem feia e difícil de
    achar o que preciso"). Medida antes de mexer, com derive real de ND 40 Calamidade
    (Lutador 20 + Combatente 20): **46 linhas visíveis, 40 caixas de primeiro nível, numa
    seção só**, na ordem do arquivo de catálogo, com as três ou quatro LIGADAS espalhadas
    no meio das apagadas.

    O diagnóstico não era de estilo, era de **arquitetura de informação**: era a única aba
    pesada da Ficha sem filtro local e sem subdivisão, sendo que Habilidades e Equipamentos
    já tinham as duas coisas. E as duas dimensões que organizam a aba **já estavam escritas
    nos dados**: o dono sai do mesmo `requer*` que decide se a linha aparece, e 33 dos 54
    rótulos são `Família · Parte`, a mesma convenção dos canais de rolagem.

    Três movimentos, feitos nesta ordem:

    1. **Seção "Ligados Agora"**, no topo, plana e com o rótulo inteiro. Ela lê o
       `estaLigado` EXPORTADO do `ficha-buffs.js`, e não um teste próprio: mostra exatamente
       as linhas para as quais o delta calculou um chip. Um filho cujo pai está desligado
       não sobe, porque o valor dele não é zerado quando o pai desliga.
    2. **Filtro local, sub-abas por dono e cabeçalho de família**, em `ficha-estados.js`
       (puro, sem React, testado pelo `t-estados-organiza.mjs`). O maior bloco na tela caiu
       de **40 para 16**, e 16 dos 46 rótulos encurtaram. O filtro casa contra o rótulo do
       CATÁLOGO, com a família na frente, senão procurar "manobra" deixaria de achar as
       quatro Manobras depois que o cabeçalho tirou a palavra delas.
    3. **Coluna de controle com piso de largura** (`.afty-estado-controle`), que é o que
       tira o serrilhado da direita, e **lista de escolha longa nascendo fechada** acima de
       três opções: a Postura mostra a escolha atual e abre as oito ao toque, em fileira
       própria embaixo. É onde o ganho no celular está concentrado.

    Dois efeitos colaterais bons: a tira de sub-abas saiu do `GrupoComSubAbas` para um
    `SubAbas.jsx` compartilhado (as duas abas antigas passaram a usá-lo), e o rótulo do
    estado ganhou o `title` que a seção Temporários já tinha, fechando o achado A7 da
    auditoria.

    **Continua aberto:** os estados seguem fora do `alvosDeBusca`, então o Ctrl+K ainda não
    acha nenhum (A3), e os formulários de Buffs e Condições continuam sempre abertos (A8).

13. **Segunda passada na aba Buffs**, no mesmo dia, com quatro capturas do autor:

    - **O delta virou TEXTO em roxo**, no desenho dos pré-requisitos do criador, e deixou de
      ser `afty-chip`. Borda, fundo e canto de 9999px repetidos por quarenta linhas viravam
      quarenta cápsulas ao lado dos botões, que são o que de fato se clica. O delta é
      leitura, não alvo.
    - **Os controles da linha ganharam régua própria** (`.afty-estado-linha .afty-botao` e
      `.afty-passo` na mesma altura de 1,375rem). O botão padrão da Ficha tem 0,8125rem de
      corpo e o `afty-passo` é um quadrado de 1,25rem, e lado a lado eles liam como duas
      famílias de peça. O toque não entra nessa conta: a regra de `pointer: coarse` continua
      pondo tudo em 44px.
    - **Temporários: uma linha por FONTE, e não por canal**, e o id cru saiu da tela. Uma
      Postura que dá bônus em TR e PV Temporário ocupava duas fileiras de nome idêntico com
      `cmb_postura_da_terra` ao lado, o que lia como efeito duplicado. Agora é uma linha com
      os dois canais como texto, e o suplantado é riscado em vez de ganhar uma marca mais
      larga que o número que ela desqualifica. **A seção ficou**, porque a pergunta que ela
      responde ("qual desses números eu perco no fim da cena") não tem outro lugar na Ficha.
    - **Condições: terreno preparado**, em `afty-condicoes.js`. A força virou uma escala
      visível de quatro degraus (era a chave crua, "media", numa pílula), a lista ordena por
      gravidade, o seletor agrupou por força com `optgroup`, e a linha ABRE num texto.
      ⚠ O `CONDICAO_TEXTOS` **nasceu vazio de propósito**: inventar o que faz "Fragilizado"
      seria número saído do nada. Quando o autor mandar os textos, eles entram naquele
      objeto e nada mais muda. O `validarCatalogoCondicoes` recusa nome que não case com o
      catálogo, que é a armadilha real: um texto escrito para "Enfeitiçado" e gravado como
      "Enfeiticado" apareceria mudo e ninguém saberia. Travado por `t-condicoes.mjs`, que
      inclui um assert de "nenhum texto foi inventado" para falhar no dia em que chegarem.

### Fechado em 2026-08-28: o número torto ao lado do texto virou regra

14. **O número não assenta na mesma base do texto** (autor: "isso é um problema geral de
    todas as partes da ficha, que já tentei resolver algumas vezes"). Apontado na contagem
    das sub-abas, "Combatente 10".

    **O autor já tinha achado a causa sozinho**, dois dias antes, na tira da Guarda, e
    escrito o diagnóstico certo no `t-guarda.mjs`: *"caixas de alturas diferentes centradas
    não põem as bases no mesmo lugar, e número se lê pela base"*. O que faltou foi o
    conserto virar **regra**: ele ficou preso à classe `.afty-guarda`, e o mesmo defeito
    seguiu vivo em 14 outros containers.

    **Por que acontece.** A Ficha escreve número em `--afty-fonte-num` e texto em
    `--afty-fonte`, quase sempre em corpos diferentes. Sem `line-height` declarado, cada
    caixa tem a altura natural da própria fonte, e dentro dela a base fica a uma distância
    do topo que também depende da fonte. Com `align-items: center` o navegador iguala os
    CENTROS, e as bases sobram fora de lugar. **Medido em navegador real**
    (Chromium 148, Segoe UI contra Consolas): a base do número ficava **1px acima** da do
    texto na sub-aba. Nenhum recuo conserta, porque a fonte dos números é um botão do
    Painel de Aparência: a correção certa hoje estaria errada amanhã.

    **A armadilha, que é provavelmente por que as tentativas anteriores foram desfeitas.**
    Aplicar `baseline` na fileira inteira PIORA: um filho com `overflow` diferente de
    `visible` (todo `truncate` do projeto) não entrega a base do texto, o navegador
    sintetiza a base na **borda de baixo** da caixa, e o rótulo aparado sobe inteiro. Ícone,
    imagem e botão só de ícone têm o mesmo problema.

    **Por isso a regra tem duas metades**, no bloco `NÚMERO AO LADO DE TEXTO` do `ficha.css`:
    o container alinha pela base, e quem não tem base de verdade volta ao centro por
    `align-self`, com `data-afty-alinha="centro"` como porta de saída à mão.

    Aplicada em `.afty-subaba`, `.afty-feitico-topo` e na fileira do vital (que ganhou a
    classe `.afty-base`). Já estavam certos `.afty-guarda`, `.afty-feitico-propriedade` e o
    `.afty-estado-delta`. Travado por `asserts/t-alinhamento.mjs`, que lê o CSS como texto e
    **recusa qualquer container da lista em `center`**, mais o sumiço da metade de baixo.

    **Continua em `center`, e de propósito:** as fileiras de lista (`.afty-linha` com rótulo
    `truncate` à esquerda e `.afty-valor` à direita). Ali a base correta exigiria mover a
    aparagem para dentro de um filho, em ~30 pontos do JSX, e o rótulo e o número estão em
    pontas opostas da fileira, onde 1px não se lê. Fica anotado como escolha, e não como
    esquecimento.

---

## 25. Fase 9: nenhuma rolagem nasce de string (2026-08-06)

Fase curta e de uma regra só, que fecha a dívida número 4 da seção 24: **quem tem o
número entrega o número, e ninguém relê notação de volta de uma string.**

### O bug que quase chegou à mesa

Ao ligar as ações da Invocação na fase anterior eu quebrei a notação no `"d"`, porque o
`resolveInvocacao` guarda o dado como texto. Funciona em `"2d12"`. **Não funciona na
escada de dano do Afty**, que a partir do oitavo degrau devolve dois dados diferentes:
`"3d12 + 1d8"`. Quebrado no `"d"`, aquilo vira `["3", "12 + 1", "8"]`, ou seja três
dados de face inválida, e a Invocação rolaria um dano errado **sem avisar ninguém**.

Foi achado escrevendo o assert, e não em jogo.

### O conserto

- `dadosDaNotacao(str)` no `afty-invocacoes.js` devolve `[{ dados, faces }, ...]`. É uma
  **lista** exatamente por causa dos degraus de dois dados, e devolve **vazio** no piso
  da escada (o dado fixo `"1"`), porque ali não há dado a rolar e um `1d1` inventado
  rolaria um d1.
- O `resolveInvocacao` anexa `grupos` ao dano, à cura e ao dano adicional **num lugar
  só**: o `resolveAcao` remonta o dado em vários pontos, e estruturar em cada um seria
  quatro cópias da mesma conta.
- O `rolarDano` aceita `grupos` e rola tudo numa **rolagem só**, com o crítico dobrando
  todos os grupos e o valor fixo entrando uma vez. Sem isso, rolar `"2d12 + 1d6"`
  exigiria duas chamadas e uma soma de cabeça, e o log mostraria duas rolagens onde a
  regra vê uma. O caminho de um grupo (`dados`/`faces`) continua idêntico, porque é o de
  quase toda linha da Ficha.

### O assert que impede a volta

Uma varredura em `ficha/` reprova qualquer `split("d")` ou regex de notação. A exceção
nomeada é o `facesDe`, que lê `"d8"` (só a face) nas linhas de dano e cura, e existe para
esse caso e só para ele. Outro assert percorre **os 40 primeiros degraus da escada** e
confere que cada um vira rolagem com o máximo certo.

### Verificação

Lint e build limpos, **193 asserts** (7 novos), `src/components/` intocado.

---

## 26. Revisão do trabalho do GoliasK (2026-08-07)

Dois commits novos no `origin/main`, os dois dele, trazidos por fast-forward com a
árvore limpa. Ele mexeu em treze arquivos, **incluindo três meus** (`AftyFicha.jsx`,
`AbaAcoes.jsx` e `ficha.css`).

### O que ele entregou

| Frente | O que mudou |
|---|---|
| **Conjuração Aprimorada** | bônus FIXO de dano em todo Feitiço, grátis para toda criatura. Modificador da Técnica mais ND, por nível do Feitiço |
| **Alma Livre** | Talento novo, a partir do ND 10: dá uma aba de outra Especialização com uma Habilidade comprável, e o nível efetivo dela é o ND |
| **Cura por gasto** | `curaNoGasto` fecha a linha no gasto escolhido, e o bônus por dado passou a nascer da quantidade REALMENTE rolada |
| **Retrato da Ficha** | virou painel vertical na lateral do cabeçalho, em tablet e desktop, com o ponto focal do criador |
| **Modificador de Força** | a Habilidade Única de equipamento é reavaliada depois do fechamento dos atributos, então `mod_forca` usa o valor final |
| **RD Física** | ganhou as fontes no hover, que faltavam |
| **Motor** | as linhas de efeito ficaram alinhadas entre si |

### O que eu verifiquei

**Ele respeitou as convenções da Ficha, e isso importa mais do que parece.** A regra da
Conjuração Aprimorada exigia mexer na rolagem que eu tinha acabado de escrever, e ele fez
o caminho inteiro: `rolagensDoFeitico` ganhou `fixo` e `partes`, e a linha da aba passa os
dois adiante, com as fontes no hover. Nada ficou pela metade e nada precisou ser refeito.

**Um assert meu quebrou, e o errado era o assert.** Eu tinha travado o valor exibido do
Feitiço em "termina com NdM", e agora ele termina com o bônus ("3× 5d10+20"). Corrigido.

**Sete asserts novos** trancam a regra dele, porque ela entrou DEPOIS da rolagem e uma
regressão ali mentiria em todo dano da mesa: o bônus sobe com o nível, entra no total,
**não dobra no crítico** (o crítico dobra dados, e bônus não é dado), fica **só no golpe
inicial** do dano contínuo, é **por disparo** nos Múltiplos Disparos e **não vaza** para
Cura nem para os Especiais.

**Uma lacuna que a integração deixou:** o retrato virou painel e o **contrato do tema não
sabia disso**. A entrada `.afty-retrato` descrevia "a miniatura do retrato", que não existe
mais, e as três classes novas não estavam listadas. Corrigido: entraram
`.afty-cabecalho-conteudo`, `.afty-cabecalho-principal`, `.afty-retrato-painel` e o
atributo `[data-afty-com-retrato]`, e o mapa da página foi redesenhado. Sem isso, quem
pedisse um tema a uma IA receberia CSS mirando um seletor morto.

⚠ **A lição para a próxima:** o assert de contrato só confere **contrato → existe**, e não
**existe → contrato**. Classe nova de outra pessoa entra sem ninguém notar. Vale inverter
a varredura um dia.

### Verificação

Lint e build limpos, **200 asserts**, `src/components/` intocado.

### Para confirmar com o autor

- **O bônus fora do golpe inicial no dano contínuo.** Ele documentou "em Dano Contínuo
  contra o mesmo alvo, o bônus entra apenas no golpe inicial". Está implementado assim e
  eu travei com assert, mas é regra e vale a confirmação de quem manda no livro.

---

## FASE: FUNCIONAMENTO BÁSICO E BUFFS TEMPORÁRIOS (2026-08-08)

Duas coisas que a criatura tinha e a Ficha não mostrava.

### O Funcionamento Básico

O `core.tecnicaDescricao` não era exibido em lugar nenhum além do campo de edição do criador. O
autor tinha acabado de ganhar negrito, títulos e tabelas nele, e nada disso chegava à mesa.

O renderizador saiu do criador e virou `src/systems/afty/ui/TextoRico.jsx`, ao lado dos outros
primitivos compartilhados. **Cor por variável CSS com fallback**, porque criador e Ficha têm paletas
diferentes e o componente é o mesmo.

Na Ficha ele é um cartão no topo da aba Habilidades, dobrável e **aberto por padrão**: é um só, e é
o texto que descreve a criatura, ao contrário dos 40 itens do livro que abrem fechados. Obedece ao
filtro local da aba, casando contra o `textoPuro`.

⚠ **Não é um `ItemDeFicha`.** O item renderiza um `<p>` corrido e achataria a formatação justamente
onde ela foi pedida.

**Classes novas no contrato do tema:** `.afty-tr`, `.afty-tr-h1`, `.afty-tr-h2`, `.afty-tr-p`,
`.afty-tr-forte`, `.afty-tr-tabela`, `.afty-tr-tabela-caixa`, `.afty-tr-vazio`, `.afty-tecnica`.

⚠ **A cor do Texto Rico vai por `style` inline**, e não por regra de folha. Isso é o preço de o
componente servir aos dois donos, e significa que o CSS do usuário precisa de `!important` para
repintar esses sete seletores. É a única parte da Ficha onde isso vale. Se incomodar, o conserto é
mover as regras para o `ficha.css` e dar ao criador uma folha própria.

### Buffs Temporários

`duracao` passou a viajar nos `detalhes` do Motor, e a aba Buffs ganhou a seção **Temporários**
(nome, origem, canal, valor, marca de *Suplantado*). É **só leitura**, seguindo a assunção de que
efeito temporário fica sempre ligado na ficha.

### Para confirmar com o autor

- **O cartão do Funcionamento Básico mora na aba Habilidades.** Foi escolha minha, por ser o texto
  da Técnica e as Habilidades serem o que ele descreve. Se o lugar dele é o topo da aba Ações, ou um
  bloco no cabeçalho, é troca de uma linha.
- **Temporário não se desliga.** Se a intenção é poder apagar um buff temporário na mesa (a magia
  acabou antes da cena), isso é mudança no Motor e não na aba, porque hoje nada carrega quantas
  rodadas o efeito ainda tem.

---

## 27. O contador de usos e o montador do Golpe Especial (2026-09-24)

Os dois nasceram na rodada de automação do Especialista em Combate, com as respostas do autor em
2026-09-23. Os dois vivem nas duas telas que desenham a aba Ações e a aba Habilidades: a Ficha e o
painel de Encontros.

### O contador de usos

A linha da Habilidade (`ItemDeFicha`) ganha "Usos restantes/máximo" com o `−` gastando e o `+`
devolvendo, quando a Habilidade declara `usos` no catálogo (autor: *"Na linha da habilidade"*). O
mesmo contador aparece no Rápido, porque é o mesmo item. O máximo vem do derive
(`usosHabilidades`), e a sessão guarda os GASTOS em `usos["hab:<id>"]` (`usosGastosDe` e `marcaUso`
em `ficha-sessao.js`), aparados entre zero e o máximo. O Descansar zera o `usos` inteiro (D3).

Quem desenha passa o `contadorUsos` (`{ gastosDe, onUso }`) pela `AbaHabilidades`, pelo
`GrupoComSubAbas` e pela `AbaAcoes`. Sem ele a linha segue como era, e é o caso da aba
Equipamentos. Hoje só as seis do Combatente declaram o campo (ver `docs/automacao-dsl.md`).

### O montador do Golpe Especial

`PainelDoGolpeEspecial.jsx`, na aba Ações, logo antes do Dano, para quem tem o Golpe Especial (com
as herdadas). As onze propriedades do livro com o custo de cada uma, o custo total (mínimo de 1 PE),
o Autossuficiente e o Pagar.

- **Onde cada marca mora.** Atroz, Letal, Longo, Penetrante e Desfocado são estados de bancada (o
  Longo nasceu agora, com o canal `alcanceArma`), então marcar no montador já mexe nas linhas de
  Dano e aparece também na aba Buffs. Amplo, Impactante, Preciso, Sanguinário, Lento e Sacrifício não
  têm número na linha e moram em `sessao.golpeEspecial`. ⚠ Eles NÃO viraram estado de bancada: o id
  `golpeImpactante` já é o do Golpe Impactante do Restringido, e uma linha sem número na aba Buffs
  seria interruptor morto.
- **As marcas ficam** depois do Pagar, até a pessoa desmarcar (autor: *"Ficam marcadas até
  desmarcar"*).
- **O Pagar** (`pagaGolpeEspecial`) gasta o PE pelo `gastaPe` (casca primeiro), cobra os 15 de dano
  do Sacrifício pelo `aplicaDano` (é dano, então a casca de PV come primeiro) e grava o Preciso da
  rodada: o segundo Preciso da mesma rodada custa 2. Fora de combate, sem golpe montado ou sem PE, o
  botão fica desligado e a função não mexe em nada.
- **O Autossuficiente** abate 3 do custo (*"3 PE temporários para serem usados no ataque"*, e o
  autor decidiu que eles abatem o custo do golpe). O botão troca para 6 uma vez por cena: a troca
  fica gasta até o começo do próximo combate (`iniciaCombate` ou a saída da rodada 0) ou o
  Descansar.
- **O que não vira número**, e fica com a mesa: o alvo a mais do Amplo, o empurrão do Impactante, a
  vantagem do Preciso (o rolador já tem o modo Vantagem), a condição do Sanguinário e a ação
  completa do Lento. O Sanguinário mostra Leve ou Médio no próprio contador.

Asserts em `asserts/t-combatente-automacoes.mjs`.


## Alcance nas linhas de Dano (2026-10-03)

O alcance de cada arma e do Ataque Básico abre seu painel de fontes pelo hover, toque ou teclado. `alcance.partes` vem do `alcanceDe` em `afty-pericias.js`, e `LinhaDano` em `abas/AbaAcoes.jsx` usa `NumeroComFontes`. O painel mostra a base, Estendida quando houver, cada fonte do Motor e o multiplicador. Auxiliares suplantados continuam visíveis, riscados.

Nos dois sistemas, Alcance Corpo a Corpo do Auxiliar, Ataque Circular e Articulações Extensas somam em armas corpo a corpo e Ataque Básico. O Auxiliar de Distância soma nos alcances curto e longo de armas de distância e arremesso. O Circular requer a manobra ligada com Empolgação pelo menos 5. Articulações Extensas soma 1,5 m pela versão 2.1.1 do addon Maldição Era de Ouro. Esses bônus não alteram o Espaço/Alcance do Tamanho nem o alcance de Feitiços.


## Refinamento do G2: uso, escala de texto e motor de tema (2026-11-09 e 10)

Rumo decidido pelo autor depois do feedback de um jogador: sem nova identidade visual, refinar o G2 que existe. Três lotes, todos no código e sem commit. O registro por data está em `docs/afty-status.md`, na seção "Ficha Final G2: lotes de uso, escala de texto e motor de tema". Os três lotes não mudam regra, só uso, tamanho de texto e a superfície que o tema alcança.

### Lote 1, uso

**Aba Efeitos** (`ficha/efeitos/`):

- **Favoritos abaixo dos Ativos** (`FavoritosG2` em `VisaoG2.jsx`, CSS `.g2-favoritos`). Quem liga sem escolha nem custo liga ali. Quem tem Preparação abre o catálogo nela, com `catalogo.voltar`, e volta aos Ativos ao confirmar.
- **Catálogo em dois blocos**, "Para Ativar" e "Demais Opções" (`Lista` em `CatalogoG2.jsx`, CSS `.k-bloco`). A ordem vem de `ordenaPorAcao`.
- **O Ativar da linha liga direto** quando `ligaDireto` deixa (`catalogo-logica.js`, módulo novo com `acaoDaLinha`, `ordenaPorAcao` e `ativarOpcao`). Efeito com custo, bloqueio, Preparação ou vindo de pacote NÃO liga direto: passa pelo painel. A linha ganhou "Usar" e "Abrir" para quem tem ação só no painel.
- **Confirmar uma Preparação fica no catálogo** (`depoisDeConfirmar` em `gestor-logica.js`). O favorito com Preparação volta aos Ativos.
- **Efeito ativo aberto pelo catálogo** mostra o Agora ou o resultado e o Encerrar (`AtivoNoCatalogo`). O `Agora` saiu do `VisaoG2` para `AgoraG2.jsx`.
- **Opção sem ação mostra a regra no painel** (`.k-regra`) e a operação do item (`.k-operacao`, pelo `renderOperacao` que o `AftyFichaG2` passa ao `VisaoG2`). Isso dá acesso à escolha de Postura e à Canalização pelo catálogo. A frase "Para Usar, Siga a Regra Completa" saiu.
- **O motivo escrito no Confirmar apagou** ("Escolha uma Propriedade", "Escolha uma Opção", agora só `data-motivo` em `PreparoG2.jsx`).
- **O detalhe do ativo não tem colunas vazias** (`data-vazio` mais `:has()` em `efeitos-g2.css`).

**Resto da ficha:**

- **Pular no fim da aba Ações**, com atalho no índice. `PainelConteudo` ganhou a prop `parte` ("pular" ou "resto") e o `AcoesG2` põe o Pular depois das colunas.
- **Leitor de Habilidades uma consulta por vez**, e o reclique fecha. A fileira de abas da consulta (`.e-consulta-aba`) saiu, ficam o título e o Fechar. A busca global não usa `abrirConsulta`.
- **Barra de rolagens na linha das abas** em tela larga (`.e-linha-abas` em `AftyFichaG2.jsx`). A faixa própria de 60 px sob as abas saiu. As classes `.afty-log*` não mudaram, e o `PainelDeRolagens` calcula o recolhido pela linha quando ela existe. Revisão de 2026-11-10: a linha QUEBRA em vez de encolher. As abas ficam no tamanho natural e a barra tem piso de 560 px, então de 721 a uns 1280 px a barra desce para a linha de baixo, à direita, e de 1280 em diante divide a linha com as abas. Antes as duas encolhiam sem piso: a 768 px a última rolagem ficava com 1 px, e até uns 1150 px a aba Efeitos saía de vista.
- **Faixa fina do celular** (`efeitos/FinaG2.jsx`): fora do fluxo, com histerese, nome e os recursos em número ao rolar. Mostra os mesmos recursos do cabeçalho, inclusive o Preparo com Energia (eram só os três primeiros). Abaixo de 380 px, com quatro recursos, o nome sai para os números caberem.
- **Canalização** NÃO está em `g.opcoes`, mora na consulta da aba Habilidades. Registrado em `docs/a-fazer.md` junto com o Grau Especial.

**Decisões revogadas por este lote:**

1. **"Confirmar vai ao cartão"** (2026-10-15). Confirmar uma Preparação agora fica no catálogo.
2. **"Voltar à compacta com o efeito aberto"** (2026-10-15), para quem confirma de dentro do catálogo. Quem confirma de outro lugar segue o fluxo antigo.

### Lote 2, escala de texto e contrato de Efeitos

- **Escala de seis degraus** num bloco só, na raiz `.e-ficha-g2` de `efeitos-g2.css`: `--e-fs-micro` 11,5, `--e-fs-meta` 12,5, `--e-fs-corpo` 13,5, `--e-fs-leitura` 15, `--e-fs-titulo` 16,5 e `--e-fs-destaque` 22 px. O uso é `var(--e-fs-x, Npx)`, e o padrão do degrau vai junto, então apagar o bloco não quebra nada. Tamanhos distintos medidos nas seis abas em 1440 px: 17 antes, 12 depois. Os números dos recursos (26 a 28 px) ficam fora da escala. A escala ESPERA aprovação do autor, com a página de antes e depois em `prototipos/ficha-final-escala/index.html`.
- **Contrato novo de Efeitos para o tema:** `.afty-efeito` (cartão, o aberto tem `aria-current="true"`), `.afty-efeito-detalhe`, `.afty-catalogo-linha` (a escolhida tem `aria-current="true"`) e `.afty-catalogo-painel`. A cor mora em `:where(.e-g2)`, então um tema pinta sem `!important`. A lista está em `ficha-tema.js`, no catálogo de seletores.

### Lote 3, motor de tema

- **Impressão pelo app.** O reset de `@media print` do `ficha.css` subiu de especificidade (`#afty-ficha#afty-ficha#afty-ficha`): um tema escuro de usuário deixa de imprimir escuro sem repetir o reset. Vale para a ficha clássica e para a aba dentro do Encontro. Uma invocação com tema próprio ainda imprime pelo tema dela.
- **Copiar e Colar Tema** no painel de Aparência (JSON do tema inteiro). O Colar é desfazível pelo Restaurar.
- **Avisos do auditor no editor de CSS** (`auditaCss`, as nove regras de `design.local/auditar-tema.mjs`), com o assert `t-audita-css`.
- **Fontes da internet por lista fechada** (aprovadas pelo autor em 2026-11-10): doze famílias do Google Fonts em `FONTES_WEB` (`ficha-tema.js`), uma fileira própria no painel de Aparência do G2. A família baixa só quando o tema a pede, pelo painel ou pelo nome num `font-family` do CSS livre (`fontesWebDoTema` lê só o valor das declarações de fonte), por um `<link>` no `<head>` (`useFontesWeb.js`), e a pilha traz a reserva do sistema. O endereço sai da tabela. `normalizaTema` aceita só fonte das listas, e o bloco de variáveis descarta valor com `;`, chave ou `<`, que antes deixava um tema colado escrever `@font-face` com URL livre fora do `@scope`. O Prompt IA do G2 cita a lista, os degraus `--e-fs-*` e diz que a impressão é do app. Assert `t-fontes-web`. A clássica não carrega as famílias (pendência em `docs/a-fazer.md`).

### Como conferir

Os roteiros desta rodada estão em `.audit/refino-g2-20261110/` com o `LEIA.md`. Os roteiros antigos que esperam o comportamento revogado estão listados em `C:\Projetos\Grimorio\ROTEIROS-A-ATUALIZAR-G2.md` e NÃO foram reescritos.

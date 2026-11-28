# Asserts do Afty

`t-critico-fontes.mjs` verifica a proveniência da margem em Afty e Player,
fontes por arma e Ataque Básico, efeitos inativos, fontes suplantadas,
arredondamento, piso, permutas e margem de TR. As parcelas ativas devem
somar o valor apresentado.

`t-cura-feiticos.mjs` cobre os dois modelos de Nível 5 de Cura Aperfeiçoada,
limites 2 e 4, repetição até superar o limite, todas as tentativas no histórico,
falta da habilidade, alvos de cura, limites impossíveis e regressão de dano.

Os asserts de lógica do lado do Afty cobrem o avaliador do DSL, as
primitivas novas do motor, o sistema de Addons de ponta a ponta e regras do catálogo que
são fáceis de quebrar sem sintoma.

Nasceram em 2026-08-20 com os Addons, e o autor decidiu no mesmo dia que a pasta **fica**, com um
comando para rodar. O motivo é que os Addons são a única parte do Afty em que **outra pessoa
escreve a entrada**: os 13 validadores de catálogo são o portão de aceitação, e estes asserts são o
que prova que o portão fecha.

## Como rodar

A partir de `grimorio-tracker/`:

```
npm run asserts
```

Ou só os que interessam, filtrando pelo nome:

```
npm run asserts -- addons
npm run asserts -- exemplo familias
```

Um arquivo sozinho continua funcionando direto, que é o mais rápido enquanto se mexe em um só:

```
node asserts/t-addons.mjs
```

O lançador roda cada arquivo em **processo próprio**, e não importando tudo junto. São dois
motivos: eles mexem no mundo global dos Addons (`aplicarAddons` reescreve os catálogos no lugar, e
um arquivo sujaria o outro), e a ordem de importação importa (ver o ciclo abaixo).

Ele só conta como sucesso quem sai com código **zero** E imprime a linha de aprovação. Arquivo que
nem compila aparece com a stack inteira. Falhou algum, o `npm run asserts` sai diferente de zero.

Nenhum assert escreve no repositório: são de leitura, com um `localStorage` de mentira onde precisa. A exceção conhecida é o `t-fontes-revisao`, que cria e apaga arquivos TEMPORÁRIOS fora do repositório (`mkdtempSync`) para provar o verificador de fonte (achado da auditoria do G00, corrigido no texto em 2026-10-07).

## Fora do build

A pasta está **fora de `src/`** e os arquivos são `.mjs`. O `vite build` não os enxerga, e o
`eslint .` também não, porque o `eslint.config.js` casa só `**/*.{js,jsx}`. Nada aqui entra no que
vai para o ar.

## O que cada arquivo cobre

| Arquivo | O que verifica |
|---|---|
| `t-cl1-uso` | o contrato de uso (CL1): identidade da operação e repetição, recusa com motivo devolvendo a mesma sessão, Armas Absolutas de ponta a ponta com o número no derive, política manual e confirmada (casca primeiro), tudo ou nada, duração, limites por rodada/turno/cena, usos, recarga, concentração única, ponte dos estados de combate (`usoDoEstado`), persistência, descanso, lixo no armazenamento e anel com teto, nos dois sistemas |
| `t-audita-css` | o auditor do CSS livre do painel de Aparência (`auditaCss`): `!important`, `@import` e `@font-face`, `data:` (e a `url()` externa permitida), `position` no cabeçalho com o controle de `background-position`, `overflow` e `z-index` em card e linha, `transform` e afins na raiz, `background` na barra de recurso, e a regra escrita dentro de `@scope` |
| `t-fontes-web` | as fontes da internet do tema (`FONTES_WEB`, `ficha-tema.js`): as doze famílias aprovadas com reserva do sistema, a fonte de tema recebido presa às listas, quem baixa (painel, nome no CSS livre lido com fronteira de palavra, CSS desligado, `cursor: pointer` e comentário que não baixam, os temas do repositório), o endereço montado só da tabela, o bloco de variáveis que descarta valor com chave, e o Prompt IA com a lista, a escala e a impressão só no G2 |
| `t-cl1-combate` | o combate do CL1: resultado do ataque com Defesa, cobertura, flanco, camuflagem e desastre, TR, dano na ordem do livro (exemplos das p.309 e 365), conflito de defesas recusado, perda de vida e Dano na Alma distintos, pendências do próximo ataque, Sequência de Ataques pelo exemplo da p.310 lida no derive, ações, hierarquia e reações sem segundo contador, concentração e Ritual Estendido, nos dois sistemas |
| `t-cl1-mesa` | os adaptadores `{ mesa, erro }` do G2 para o contrato de uso e o combate: recusa devolve a mesma mesa, ativação só quando houve débito, Estornar PE, identidade, eventos legíveis sem a frase "sem abater RD" |
| `t-cl2-vital` | o núcleo vital do CL2, nos dois sistemas: saldo negativo geral (N09), cura que QUITA a dívida antes de subir o PV (N10), dano massivo (estritamente maior que o máximo, saldo acumulado), falha por dano nas Portas (uma por ATAQUE, não por tipo de dano), teste de morte (1 duas falhas, 2 a 9 uma, 10 a 19 um sucesso, 20 dois), as falhas sobrevivendo à estabilização, Medicina (CD 15 + 1 por 5 negativos), persistência e migração do `pvNegativos`/`falhasMorte` antigos, descanso (falhas caem, Ferimento fica), conciliação com PV escrito à mão, ações bloqueadas nas Portas, Ferimento Complexo (limiar, um por ataque, tabela, Cego/Lento/Destreza -4 pelos mecanismos que já existem, ferida interna, permanência, recuperação) e o Restringido (Ainda de Pé, Rejeitar a Morte, Mesmo Morto) de pé em cima do mesmo estado |
| `t-cl3-votos` | os Votos de Restrição do CL3: o Voto livre de antes volta byte a byte e emite como sempre, o Voto de Addon é exceção declarada, pesos e legalidade (temporário até Pesado, permanente a partir de Médio, tipo pelo malefício, Leve sem Aptidão, Aptidão possuída, escopo do Próprio, Emergencial um peso acima, limite de BT), Restrição Congênita (só na criação, PE intocável, Defesa e RD não se trocam, resistência com vulnerabilidade, limite do atributo e o balanço de pontos, PV por nível, Valores Fixos, metade dos Feitiços), o ciclo (realizar com ação, quebrar no combate e depois do combate, desfazer, prazo contado uma vez por rodada, fim do combate, interlúdio, identidade da operação), Contratos (aceite, recusa, participante, ruptura com o texto da mesa), persistência no JSON e duas fichas A, B, A |
| `t-cl3-dominios` | os Domínios e barreiras do CL3: quem vence o Confronto (mesmo DOM com margem de 5, DOM maior, a exceção do DOM menor por 1, o +2 da Expansão ativa, Incompleta, Sem Barreiras com o usuário preso), duas fichas e duas sessões reais do início à reconciliação (reação, Ação Comum perdida, vitória, estendido, dano do usuário ao domo, domo a zero, inconsciente), Contestação (dano por rodada, passagem pela vida do domo, encerramento), paredes e Cortinas (PV do derive, custo, dano, RD, destruição, descanso, persistência), Cesta Oca de Vime (Durabilidade, falha de concentração, selo, Acerto Garantido no turno, quebra) e duas fichas sem vazamento |
| `t-cl3-invocacoes` | as Invocações na mesa do CL3: prejuízo por múltiplos auxílios (passos por repetição, piso de 1d4, imunidade da Técnica, uso extra da Horda), o interruptor que guarda o prejuízo, o Dano Adicional como disparo na sessão de quem recebe e consumido no ataque elegível, a Forma de Arma com a linha de ataque do dono (tipo e dado da Ação Complexa escolhida, acerto e fixo do dono, margem da arma), a reação do portador sem RD, as variáveis de sessão da Característica Livre e duas fichas com invocações de mesmo id |
| `t-cl2-alma-dados-vida` | a Alma e os Dados de Vida do CL2, nos dois sistemas: teste de Integridade antes do Dano na Alma (metade no sucesso, nada no crítico, CD exigida), cura de Alma com o requisito de QUEM CURA (treino em Integridade, Energia Reversa 4, traçado declarado) reduzida à metade, recuperação por descanso sem ligação ao botão, a pilha de Dados de Vida por Especialização, o gasto com Constituição, o limite dos Remédios, o dobro do Elixir, o extra do Treino de Resistência, persistência e descanso |
| `t-mutante-descartado` | o Corpo Amaldiçoado Mutante foi abandonado e excluído do site pelo autor (2026-10-30): a origem não está no catálogo nem nas listas, ficha antiga com o id removido ainda deriva, e o que tem nome parecido (núcleos de invocação, Anatomia Carapaça Mutante, Maldição) segue de pé. Se falhar porque alguém recolocou a origem: desista da ideia e vá fazer outra coisa |
| `t-cura-aperfeicoada` | rerrolagem de cura mantendo o melhor, sem repetir tentativas, todas as fontes e PER, Vaticano, autoria por canal, limites por alvo, isolamento de dano, PV Temporário e invocações nos dois sistemas |
| `t-herdado-vaticano` | pacote do clã Vaticano, requisitos de Cura Perfeita, atributos livres, perícias concedidas, nível gratuito de Energia Reversa, cura por dado em várias fontes e desativação em Afty e Player |
| `t-gerais-progressao` | progressão aprovada de Especialização e Aptidão em todas as faixas de ND, limites e compras, salto de 35 para 36, aparo sem perda de dados, concessões de sessão, Player e Restringido |
| `t-ataque-concentrado` | soma das metades antes do piso, seleção de fontes, Auxiliar de uma rodada ou de um golpe, Transformação, canalizações, tamanhos de dado, crítico/Fatal/Raio Negro, fórmulas, hover e rolagens nos dois sistemas |
| `t-treinos-especiais` | tetos de Feitiço, Habilidade e Aptidão nos dois sistemas, Interlúdios e Sucessos, Focos gastos, CD, vagas pelos ganhos, tetos independentes, restauração ao subir o nível e Restringido |
| `t-uniforme-escudo` | os dois sistemas de Defesa e RD, Resiliente com tipos permitidos e Grau Especial, os dois Isolante, repetição e vagas, soma e fontes em Resistências, escolha ausente ou inválida, persistência e bônus passivos de uniforme |
| `t-propriedades-armas` | Enérgica com todos os dados de Durante Ataque, fontes adicionais e crítico, Fineza, propriedades situacionais, dados de Fatal/Mortal, Afiada/Defensora, sessão e turnos de Encontros nas duas fichas |
| `t-dsl` | o avaliador copiado, com **30 asserts de paridade** contra o `fm-dsl.js` da 2.5.2, mais o literal de texto e o `contar()` |
| `t-contar` | o `contar()` ponta a ponta, o mapa de marcas, e a descoberta dele no seletor `{ }` |
| `t-hpatributo` | o canal `hpAtributo`, incluindo alvo ausente, empate e as linhas do hover |
| `t-ponta` | o `contar()` passando pelo `deriveAfty` de verdade, pelo Funcionamento Básico |
| `t-addons` | o ciclo completo de um pacote: validar, instalar, namespace, religar, desinstalar |
| `t-biblioteca` | a biblioteca, com `localStorage` corrompido e com `localStorage` indisponível |
| `t-linha-morta` | os três motivos de linha morta, e a garantia de que a ficha SEMPRE abre |
| `t-familias` | as seis famílias de catálogo, num pacote que mexe em todas de uma vez |
| `t-familias2` | Origem e as três de alto nível |
| `t-tabelas` | Tipo de Dano e Condição, que são tabela e não catálogo |
| `t-pericias-pacote` | o pacote de perícias da Classe, o hover do contador e ⚠ a CONCESSÃO QUE CREDITA: subir de uma faixa concedida custa a diferença, e as três entradas de "Caso já seja" (`semCredito`) seguem cobrando cheio. Os dois lados medidos juntos de propósito, porque ligar um sem o outro é o bug de volta |
| `t-exemplo` | **o pacote de exemplo do `docs/afty-addons.md`**, executado de verdade |
| `t-marcas-declaradas` | marca que o addon declara mas a criatura ainda não usa aparece no seletor com zero |
| `t-encontro-addons` | o encontro MISTO: a união põe dois mundos no ar ao mesmo tempo e o de ninguém some depois do laço |
| `t-concessao` | a primitiva 8.3 no MOTOR: as 7 famílias, o "de graça" medido contra a ficha crua, e conceder algo que só existe por addon |
| `t-concessao-sessao` | a 8.3 na SESSÃO: gravar e ler de volta, o aparo que não perde o campo, e a prova de que a ficha salva não é tocada |
| `t-sessao-loja` | a loja viva da sessão (`ficha/sessao-loja.js`): mesma chave e aparo do `carregarSessao`, fotografia estável, fila de edições, outra aba pelo evento `storage`, versão de fora com fila pendente sem perder nada, `gravar` que recusa versão mais nova, `aplicarRemoto` e o atraso de 600 ms |
| `t-encontro-unificado` | o modelo puro do Encontro Unificado (etapa 3, `encontros/modelo.js`, `operacoes.js`, `redutor.js`, `listas.js`, `motores/`): a interface dos dois adaptadores, criação e saneamento do combatente por motor e tipo, `oculto` lido como Fora da Ordem, visão, o redutor novo contra o antigo na mesma luta, a operação em JSON com delta e pré-condição por valor, pedidos e Aceitar Sozinho, histórico de outra pessoa com teto de 500, Desfazer relativo nos números com conflito que cancela tudo, as seis ações em grupo contra `aplicarNaMesa`, as três listas e os inventários por chave |
| `t-sala-projecao` | os cortes da Sala online (etapa 7a, `src/nuvem/sala-projecao.js`, espelho das funções de `supabase/salas.sql`): os casos de `asserts/sala-projecao-casos.json` (faixas da Barra de Vida, resumo saneado e cortado pela visão, envolvidos, versão pública da operação, ordem vista pelo jogador), as constantes do JavaScript contra o texto do SQL (e a `VISAO` contra `encontros/modelo.js`), e a forma do SQL: idempotente, RLS em toda tabela, `search_path` fixo, nenhum grant de escrita, `senha_hash` fora do grant, `salas` fora da publicação, conferência de dono sem `=`. Os mesmos casos provam o SQL de verdade em `supabase/prova-salas-pglite.mjs`, que roda fora do lançador (precisa do PGlite) |
| `t-sala-presenca` | quem está com o Encontro da Sala aberto, sem rede (2026-11-27, `contasDoPresence` em `sala-cliente.js` e `presencaNaSala` em `sala-telas.js`): a conta uma vez por mais abas que tenha, a chave vazia não conta, Mestre primeiro, removido e conta fora dos membros não aparecem, sem conexão não afirma ninguém e a própria conta conta antes do primeiro `sync` |
| `t-sala-presenca-canal` | o mesmo pelo `abrirCliente` de verdade, com o `sala-rede` trocado por um falso e um Realtime falso que imita o Presence: entrada, duas abas da mesma conta, uma aba fecha, queda e volta do canal (a espera de 2 s), `offline` e `online` do aparelho, o `sync` do canal velho que não escreve e a saída da última aba |
| `t-suporte-em-combate-usos` | o saldo de usos de Suporte em Combate (Livro p.102, 2026-11-27): a linha de Cura, a habilidade e o botão Curar gastam a mesma chave, o limite recusa, o saldo sobrevive a gravar e reler, o Descansar devolve e a rodada não, Suporte Absoluto e Purificação da Alma mudam o máximo, modificador zero são zero usos. Também o recurso, o limite e a recarga das outras curas com limite (Insistência volta na cena nova, Ainda de Pé divide o contador com a habilidade) |
| `t-sala-telas` | a lógica pura das telas da Sala (etapa 7c, `src/nuvem/sala-telas.js` e `sala-frases.js`): a faixa da luta do jogador (só a ordem que a RLS deixou ler, sem número de iniciativa, a vez da Oculta vira "não é a sua vez"), colegas e criaturas pelo nível de visão, o Registro (a mesma ação não repete, a escondida só para quem lê, nada da Vida vaza no texto), os pedidos, os sinais do jogador ao Mestre (age uma vez, na vez e na rodada certas, o que já foi tratado não volta e o personagem que ainda não chegou espera), a rolagem de fórmula e a rolagem da Ficha na forma do banco |
| `t-sala-jogador` | as escritas do jogador na Sala (etapa 7c, `src/nuvem/sala-jogador.js`, cliente falso): pedir, aceitar com o banco respondendo primeiro (e recusando sem mudar a Vida), Desfazer, iniciativa, Encerrar Meu Turno, chat e rolagem escondida |
| `t-sala-cliente` | o cliente da Sala online (etapa 7b, `src/nuvem/sala-*.js`): o Apelido Opaco (a criatura Oculta que age num personagem não deixa id nem rótulo de rolagem na sessão que o dono lê, e o Mestre volta ao id), o id do personagem na Sala (`pj:<id da ficha>`) e como o ausente acha a ficha, a mesclagem das duas pontas (relativa nos números: o dano dos dois lados soma), a escrita com versão (`gravarComVersao` com um banco falso: conflito, resposta perdida sem aplicar duas vezes, sem rede, conflito sem fim, erro do banco), o Encontro Finalizado de um membro (Registro recebido, personagem ligado com a sessão final, frases, saneamento, gravar sem duplicar, Salas recebidas), o cache fora da nuvem pessoal e a ação em grupo devolvendo as operações. Revisão final (8b): a sessão de criatura que sobe com o apelido (e a mesclagem na vista do Mestre), o Tentar de Novo refazendo os passos que desistiram, e o Mais Nova Vence do ausente. O tempo real e as duas contas ficam na prova de ponta a ponta do progresso |
| `t-encontro-limpar-historico` | o Limpar Histórico do Encontro (2026-11-27, `limparHistorico` e a ação `LIMPAR_HISTORICO`): lista e contador zerados sem mudar combate nem sessão, outro Encontro intocado, o registro seguinte e o pedido antigo aceito depois aparecem, o Desfazer segue achando a entrada, a marca atravessa gravação, Encerrar e Reabrir e Duplicar, e o teto corta só id antigo |
| `t-encontro-rework-modelo` | o modelo do rework dos Encontros (etapa 2): o marcador com Vida pelo adaptador mínimo, a pilha do Mestre (um lugar só por operação, Desfazer relativo, teto, outra conta não desfaz), o Começar que rola as vazias, o `registroEmOrdem` com lotes no mesmo milissegundo e log antigo, o Voltar Turno com durações, conflito e um nível só, o Reabrir exato e o sem retorno, o evento `reabrir` da Sala e as Criaturas Base no inventário |
| `t-rota-encontros` | o endereço dos Encontros (rework, etapa 1): rota pelo prefixo com o sufixo `/Encontros` e `/Encontros/<id>`, caminho de fora das quatro rotas devolve null, ida e volta do caminho com id de caractere especial, a origem guardada da Sala (só das quatro rotas e do mesmo código) e o módulo FOLHA sem travessão |
| `t-app-rotas` | o app de celular, etapa E1 (2026-11-19, `docs/app-celular.md`): o título de cada rota posto pelo script do `index.html` antes do React (rodado com `location` e `document` de mentira) e as expressões dele contra as do `App.jsx` e do `era-de-ouro.js`, a cor de tema, e a rota de cada grupo da Sala (`rotaDoGrupo`): o Voltar e o Editar levam a Guilda a `/EraDeOuro`, e não mais a `/Player`. Na mesma etapa o `t-nuvem` ganhou as chaves `_aparelho_` (fora da nuvem) e o `destinoDoLogin` (a query volta do login), e o `t-livros-aba` ganhou o desvio do botão dos Livros na barra de grupo do Encontro. Desde 2026-11-26, também o script do esqueleto de abertura do `index.html`: o desenho de cada rota e de cada tela, a Sala e a Guilda no celular de fora, e a leitura do `history.state` e do caminho conferida caso a caso contra o `lerEntrada` de `pilha.js`, o `lerCaminho` de `rota-encontros.js` e o `CONSULTA_CELULAR` de `pwa-config.js` |
| `t-app-pilha` | o Voltar do aparelho (app de celular, etapa E2, 2026-11-19): a pilha de telas de `src/celular/pilha.js` sobre um histórico de mentira (lista, Ficha, criador e Salvar voltando à Ficha, painel por cima fechando no Voltar, ir de dentro de um painel trocando a entrada dele, dois painéis, o criador da 2.5.2 sem empilhar, a tela apagada caindo na lista), e as ligações lidas como texto: o App sem `setView`, as camadas da folha, do painel flutuante, do diálogo do Encontro, da Busca e da Aparência da G2 e da Sala, e o rascunho do criador gravado ao sair sem regravar o que passou pelo Salvar |
| `t-app-entradas` | as portas de entrada do motor depois das telas sob demanda (app de celular, etapa E3, 2026-11-19): cada porta (`usar-lista-encontros`, `modelo`, `motores/index`, `listas`, `sala-fechamento`, `usar-compendio`) importada sozinha em processo próprio, as seis telas do App e a Ficha clássica como sob demanda, o compêndio só no `/`, o fechamento da Sala sob demanda, a rede da "Nova Versão" e o `vercel.json` (cache longo em `/assets` e a reescrita sem eles). Desde a E10 (2026-11-20): o grafo de imports estáticos a partir do `main.jsx` sem o motor, a ponte da lista de Encontros sob demanda, a lista de espera com as mesmas chaves do gancho e as telas de Encontro e o fechamento da Sala esperando o `pronto`. Desde 2026-11-21: para cada `import()` do `src/`, o primeiro módulo do ciclo do motor que a avaliação alcança, e cada um desses módulos carregado sozinho (a Ficha G2 entrava pelo `afty-habilidades` e quebrava o criador no `npm run dev`) |
| `t-app-instalavel` | o app instalável Era de Ouro (etapa E4, 2026-11-19): os valores do manifesto e o tamanho real de cada ícone, o tipo do manifesto no `vercel.json`, o segundo script do `index.html` rodado com `window`, `document` e `location` de mentira (manifesto só em `/EraDeOuro` e só nos hosts do app, o pedido do Chrome guardado em toda rota), as regras do convite (`conviteDaVez`, 14 dias, iPhone desligado, plataformas, normalizador, armazém quebrado), a chave do convite fora da nuvem e os textos das telas. Desde a E5: o viewport do app (`viewport-fit=cover`, `interactive-widget`) e a marca `data-fm-app` só na Guilda, e o recuo lateral pela área segura |
| `t-g2-celular` | a Ficha G2 no celular (etapa E5 do app, 2026-11-19): os atalhos do painel de um recurso (`atalhosDoRecurso`, os cinco valores, o sinal de menos e o verbo de cada recurso), "nada some do cabeçalho parado" (nenhuma regra de largura de celular do `efeitos-g2.css` esconde uma peça do cabeçalho, só enfeite), as medidas do bloco da E5 (nome e linhagem em uma linha, número de 22 px, atalhos de 48 px, campo de 16 px, botão das rolagens de 44 px) e as ligações (barra compacta só na G2, folha de baixo com o tema, foco na folha e não no campo). Na parte 2: a faixa fina com botões de 44 px que pedem a folha (só no celular) e o palco medido pelo cabeçalho recolhido, e a faixa fina com as classes do cabeçalho e do recurso da placa para o tema |
| `t-criador-celular` | o criador no celular (etapa E6 do app, 2026-11-20): as seções (`secoes.js`: ordem, Anterior e Próxima dentro do grupo, os números do resumo), a origem pelo toque longo com um documento de mentira (o grupo certo, nunca o mouse, só dentro do criador, o clique do gesto engolido, o próximo toque livre, arrastar cancela), a camada de CSS (toda regra em `[data-criador]` e dentro de uma largura de celular ou da trava do iPhone) e as ligações no `AftyCreatureBuilder.jsx`, e a Carteira no celular (a faixa de totais em três colunas com o card estreito, as linhas de sessão e de gasto em duas) |
| `t-sala-celular` | a Sala no celular (etapa E7 do app, 2026-11-20): o código ou o link colado (`codigoDoTexto`), o pedido de editar pela Sala (vale uma vez, vence em dois minutos, só volta para uma Sala deste site), o início na Guilda do link aberto no app (com uma janela de mentira), e as ligações e o CSS do celular |
| `t-app-casca` | a casca da Guilda no celular (etapa E8 do app, 2026-11-20): as abas e a troca no histórico (`trocaDeAba`), as telas `sala` e `mais` na pilha, a lista (`fichasDaVista` com a mesma vista do Dashboard e busca sem acento, `pastasComContagem`, `resumoDaFicha`, `tamanhoLegivel`), e as ligações (casca só na Guilda e no celular, telas sob demanda, Encontros sem Voltar, Livro e convite com a barra, confirmação do Excluir, texto de tela sem ponto e vírgula) |
| `t-app-sw` | o service worker do app (etapa E9, 2026-11-20): o destino de cada pedido (`destinoDoPedido`, inclusive copiado pelo texto, como o worker o recebe), a lista de pré-carga sobre um grafo de mentira (os pedaços fora do app, sem mapas nem PDFs, a página pelo endereço), o texto do worker e o de desligamento compilando, a ativação só a pedido, a rede primeiro na navegação, o `ignoreVary`, nunca `Clear-Site-Data`, quem pode registrar, e as ligações no `vercel.json`, no `vite.config.js`, no App e no registro |
| `t-pre-carga` | a abertura em paralelo e a pré-carga sem executar (fila "Carregamento", 2026-11-26): as portas `app` e `ficha` sobre um grafo de mentira (só imports estáticos e o CSS deles, menos a entrada e as portas de antes, sem mapas), o bloco de dados no `index.html` do build, o ajudante `pre-carga.js` com um `document` de mentira (link `prefetch` absoluto com `crossorigin`, sem repetir, e nada com economia de dados, na Sala, sem a lista ou sem `prefetch`), as duas folhas sem import, e as ligações no `main.jsx` (a nuvem pedida primeiro, a tela escolhida antes da primeira espera sem sessão e depois do cliente da nuvem com sessão, a montagem depois), no App (só com a lista na tela e uma ficha que abre na Ficha G2), na Central e no `vite.config.js` |
| `t-app-esqueleto` | os esqueletos de carregamento (2026-11-26): o `#root` do `index.html` igual, tag por tag, ao componente do fallback (`EsqueletoDaLista.jsx`, renderizado pelo Vite), o mesmo painel na espera do compêndio, `aria-busy` com um aviso só para o leitor de tela, sem as marcas da lista e da Ficha de verdade, sem animação nem transição (D-90 a D-92), o esqueleto da abertura escondido até o `main.jsx` acender (aos 700 ms, depois dos pedidos), toda classe com regra, os tokens da Ficha com a reserva do tema Padrão, e as ligações (main, `AftyFicha`, App, compêndio que zera a promessa na falha) |
| `t-encontro-atualizar-ficha` | o Atualizar da Ficha por combatente (etapa 6b, `fichaNovaDe` em `listas.js` e a ação `ATUALIZAR_FICHA`, com a conta do `handleSyncConfirm` que saiu do `App.jsx`), os Ajustes de Combate (`AJUSTAR_COMBATE`, no snapshot) e os ajudantes novos do painel da 2.5.2 em `motores/m252-vital.js` (RD no próximo dano, estado de cada regra ativável, ativar com o Jogo do compêndio), mais o `App.jsx` sem o modal, sem o gerenciador de antes e sem `onGoToMestre` |
| `t-raio-negro` | os benefícios do Raio Negro (2026-11-27): no jogador esperam a marca `primeiroKokusen` (com a Aptidão, +Nível de PE e +1 em Aura, sem ela metade do Nível pela Regra Geral), o excedente de Aura no teto, a Aptidão concedida em jogo, o PE atual ao marcar e desmarcar, o Restringido sem controle, e a criatura derivando como antes |
| `t-vida-temporaria` | a reserva manual de PV Temporário da 2.5.2 (2026-11-27, `fm-pv-temporario.js` e o adaptador do Encontro): vale o maior até metade do máximo, a ordem Guarda, reserva e Vida nos três caminhos do dano, o excedente passando de zero, Dano na Alma e cura sem tocar a reserva, Reset, resumo, e dar, bater e Desfazer pelo Encontro |
| `t-vida-temporaria-afty` | o PV Temporário dado à mão no jogador e na criatura do Afty (2026-11-27, `darPvTemporarioManual` em `ficha-sessao.js`): fonte própria, maior até metade do PV máximo, soma com as outras, zerar só a manual, e nos dois sistemas a absorção menor, igual e maior que a casca, o saldo negativo do vital, Guarda primeiro, cura, Dano na Alma, Descanso, normalização e dar, bater e Desfazer pelo Encontro |
| `t-encontro-252-porte` | o porte da conta da 2.5.2 para o Encontro Unificado (etapa 4, `encontros/motores/m252.js` e `m252-vital.js`): valores de ouro escritos a mão a partir do `CombatantPanel`, do `EncounterTracker` e do `useEncounter` (RD, Guarda Inabalável, PV e PE temporário por fonte, teto da Alma, Ignorar RD, Resistência Parcial e Total, Suscetível, Desafiando a Morte, contador de erros, ativar regra, gatilhos de rodada e de turno, a descida das durações), equivalência contra as funções puras da 2.5.2, o Desfazer relativo com PV temporário e uma luta mista inteira pelo redutor |
| `t-encontro-texto-acao` | o texto da Ação da criatura da 2.5.2 no Encontro (2026-11-23, `textoDaAcao` em `m252-vital.js`): a Expansão do Jogo sem texto gravado ganha o texto gerado pelo `resolveActionFinalText`, sem travessão, e as oito Ações do Jogo têm texto |
| `t-invocacao-acao-personalizada` | a Ação Personalizada da Invocação (2026-11-24): os campos da Ação em branco, Acerto e CD iguais aos do ataque nativo (com Auxílio de Acerto e Modificador), os textos de mesa, as rolagens limpas com `grupos`, o custo à mão com o teto do grau e sem as regras da Ação com Custo, a vaga de Ação no orçamento da ficha derivada, e o Motor dela (Defesa e Acerto que mexem de verdade, a disputa com outra Ação e com a Livre, o dado extra proibido) |
| `t-rolagem-252` | rolar na ficha de Criatura da 2.5.2 (2026-11-23, exceção `onRolar` de Forma 1): a leitura da notação (`gruposDaNotacao`), a rolagem do pedido com sorteio fixo (margem de crítico e Vantagem), que sem `onRolar` o `CombatantPanel` não ganha botão e o `StatBlock` segue intocado, e quem passa a prop (a casca do `/` e o painel do Encontro) |
| `t-conjuracao-aprimorada-player` | o bônus de dano da Conjuração Aprimorada por sistema (2026-11-23, divergência `conjuracaoAprimoradaNoDano`): o Suporte do Player não soma, o Conjurador e a multiclasse com Conjurador somam, a criatura soma sempre, e o clone remendado do Especialista em Estilo leva a marca `remendada` |
| `t-duracao-turno` | a duração no fim do turno de quem aplicou (Encontro Unificado, etapa 5, `ficha-sessao.js` `desceDuracoesDe`, `marcaAplicador`, `repassaAplicador`, `encontros/redutor.js`, `operacoes.js` e o motor da 2.5.2): a Ficha sozinha igual a hoje (Encerrar Meu Turno desce tudo, de todos os aplicadores), `aplicadorId` e a marca do turno carimbados pela operação, a virada sem duração, o fim do turno do aplicador com personagem ligado, criatura do Afty e criatura da 2.5.2, o aplicador pulado (Abatido e Fora da Ordem), o removido e o ausente, e o Nova Rodada forçado |
| `t-ecl-feiticos` | os Feitiços por pontos de Eclesiastes (`src/systems/eclesiastes/feiticos/`): orçamento ND + 2×BT, Ação, Requisitos, Fadiga e Exaustão, Duradouro ⌈BT/2⌉, faixas da Linha, Liberação Máxima em camada, Destrutivo, Cataclísmico, Técnica Máxima, Múltiplos Disparos, Dano Contínuo, Reação ×1,5, Permuta, Passivos, Condição Em Revisão, e a ligação com o derive (Passivo no Motor, RD líquida entre Feitiços, descarte do Feitiço antigo, aquisições, nada muda fora da edição) |
| `t-encontro-migracao` | a migração dos Encontros antigos (`encontros/migracao.js`): a 2.5.2 e o personagem do Afty de antes no formato novo com id estável, Ligar e Guardar a Cópia, duas rodadas sem duplicar e sem escrever, edição que sobrevive, Encontro apagado que não volta, cota e lista ilegível sem gravar nada, leitura na memória do `/Afty` e da Guilda, dois aparelhos e a nuvem, e nenhuma chave antiga apagada ou regravada |
| `t-condicoes` | o catálogo das condições: as quatro forças, as três Especiais fora da lista que o Feitiço lê, os 29 textos do autor sem travessão nem ponto e vírgula, e o validador que recusa nome e inclusão que não casam |
| `t-condicoes-efeitos` | as condições no NÚMERO, nos dois sistemas: ⚠ o exemplo do autor (Paralisado e Desprevenido dão -10, e não -13) no número e no hover, a disputa por número exato, condição somando com buff, inclusões contadas uma vez, movimento pelo menor resultado, Fragilizado zerando toda RD, o Condenado depois do piso, a bancada que não vaza, as rodadas e a perda de vida na sessão, o catálogo que diz o que cada uma faz, e o SALDO da faixa Agora (líquido, com perícias agrupadas e a exceção ao lado) |
| `t-adaptacao` | o ciclo do Mahoraga: giros, rodada automática, marcos, Narrativa, Mecânica e escolha aninhada de Acerto |
| `t-primitivas` | o campo `permite`: quem enxerga cada primitiva de Addon, e a prova de que criatura raw não vê nenhuma |
| `t-estilo-liberado` | o campo `libera`: o Estilo das Sombras fora do Sem Técnica, o Gêmeo copiando do Sem Técnica em Verdadeiras Origens, e a QUARTA trava (o card aparecer na aba) |
| `t-estilo-marcial` | a liberacao `feiticosRestritos`: a aba de Feiticos aberta para quem nao conjura e ao mesmo tempo estreitada a Passivo e Personalizado, a terceira porta (ficha com Feitico gravado ve o card sem addon nenhum), a prova de que ela nao tira tipo de quem ja conjurava, o ponta a ponta dos dois tipos (o Passivo somando RD e o Personalizado cobrando o custo do nivel), e a lista de tipos VAZIA, que e resposta e nao falta de dado |
| `t-remendo` | o campo `substitui`: trocar campo de entrada do livro, o id que não se mexe, o alvo que precisa existir, dois pacotes na mesma linha e a volta ao raw ao desinstalar |
| `t-cesta-oca` | o addon `era-da-cesta-oca`, um remendo de UM requisito: Mestre em História sai da Cesta Oca de Vime e ⚠ a CONTRAPROVA de que BAR 1 e ND 5 continuam travando, mais a entrada do livro intacta em todo campo que o remendo não citou |
| `t-custo-pe` | o alcance do canal `custoPE`: os cinco gastos, o piso de 1 PE POR GASTO, base zero que continua zero, valor negativo como aumento depois do piso, sem alvo valendo para todos e com alvo valendo para um, e ⚠ o assert de REGRESSÃO da Expansão de Domínio, que precisou nomear o alvo dela quando o canal cresceu |
| `t-vislumbre-celeste` | a Condição Corporal dos Seis Olhos: as contas dos dois blocos, ⚠ a prova de que eles NUNCA saem na mesma lista (o dia em que saírem, todo bônus dobra), a soma com o resto da ficha, o "de graça" medido contra o contador da aba, a redução ampla de PE chegando no Domínio Simples, e desinstalar devolvendo a ficha |
| `t-exaustao` | o Nível de Exaustão da p.324 nos dois sistemas: a regra pura (Condições cumulativas, perda de PV máximo de 20 ou 1/4 e de 50 ou metade com o desmaio no lugar da perda), o -N em Defesa, CD, Ataque, TR, Perícia, Iniciativa e Teste de Morte, ⚠ o Dano que NÃO muda e a Concentração e as Manobras que levam o -N UMA vez só, os -1,5 m por Nível, as Condições impostas que não acumulam com as marcadas à mão, as duas falhas de morte ao cair no Nível 4, o teto de 6 na sessão, o Enjoado que tira a conversão de ações e a Guarda que as Condições impostas derrubam |
| `t-criacao-armas` | o padrão de Pontos de Criação do autor: os espelhos do livro dentro do módulo folha, o destino de TODA propriedade (preço, crédito, avaliação da mesa ou fora do padrão), as contas do dado, da margem, do custo, da técnica, dos espaços e da Pesada, e ⚠ a promessa do `permite` medida com a arma equipada, porque a bancada conta e avisa mas não escreve regra nenhuma |
| `t-estilo-conteudo` | o conteúdo do addon do Estilo: Domínio Simples reescrito, a Linha de Treinamento com `soDaOrigem`, os quatro Talentos de Origem, a vaga exclusiva de Estilo e o Estudo Amaldiçoado repetível |
| `t-gemeos-maldicao` | a liberacao `gemeosMaldicao` e a ORIGEM ESTRUTURAL: o Gemeo que copia da Maldicao perde a Energia Reversa e ganha a aba dela, medido pela igualdade com uma Maldicao de verdade |
| `t-bases-automaticas` | as Bases que a Especialização concede sozinha (`automatica: true`): quem recebe, o orçamento intocado, e a escolha aninhada que sobrevive à concessão |
| `t-pugilato` | Faixas, Manoplas e Soco Inglês alimentando o Ataque Básico: os cinco graus, o item que define o golpe, e o efeito de encantamento chegando na linha |
| `t-dano-acerto-amaldicoado` | a divergência `danoDoAcertoAmaldicoado`, incluindo o Ataque Básico com Pugilato ou sem item: atributo, Maestria, encantamentos, escopos, importação, escolha na sessão e cache do Encontro |
| `t-tamanho-pingente` | Crescimento Corporal repetível, redução de categoria, distância por tamanho e o Pingente de Amaterasu sob o sol ou com os três tesouros |
| `t-interludios` | a varredura das 12 Linhas de Treinamento: os 13 requisitos que deixaram de ser `nota`, a trava do Potencial Físico no Restringido, e ⚠ o assert estrutural que compara efeito DECLARADO contra efeito EMITIDO, para nenhum voltar a ser descartado calado |
| `t-treinos-restringido` | os cinco Treinos de energia (Barreiras, Compreensão, Controle de Energia, Domínios e Energia Reversa) fora de TODO Restringido nos dois sistemas: a origem, o Gêmeo Restringido e o Tipo Restringido em outra origem, com o Foco preso voltando, o Potencial Físico seguindo só da origem e a linha de Addon com a mesma marca |
| `t-flugel` | o pacote Flugel de ponta a ponta, lido do JSON em `addons/flugel.json` (ele saiu do bundle em 2026-09-01): instalação, Futen, Akutame, Alma Livre no nível menos 4, troca de atributo-chave, Treino não congênito, vagas conjugais, o interruptor de sessão `Cônjuge`, a Dupla Empenhada em metade do BT, ⚠ o Bônus do Cônjuge, que SUBSTITUI a perícia em vez de somar nela, e ⚠ as quatro metades do BT aparadas para baixo com BT 3 (versão 1.1.1) |
| `t-liberto` | o pacote Sem Técnica - Liberto, lido de `addons/sem-tecnica-liberto.json`: o verbo `variacaoDe` em cada trava do Sem Técnica (Feitiços, Estilo, Domínio Simples, qualificação, estrutura, Verdadeiras Origens) nos dois sistemas, cada degrau do Caminho até o Fim no nível exato, e a mãe recusada pelo validador |
| `t-formula-entropica` | o pacote Fórmula de Combate Entrópica, lido de `addons/formula-combate-entropica.json`: a origem e a herdeira do Restringido, INT na Defesa e no ataque (acerto e dano), o contador de falhas até o BT com a Inferência Rápida somando, as Dádivas e os Talentos com número, os contadores de mesa com as recargas `cena` e `rodada` devolvidas pela sessão, a porta `requerEscolha`, a opção promovida a linha na Ficha, e a escada do desarmado que NÃO desce |
| `t-restringido-variacao` | o Restringido como mãe de variação, com um pacote mínimo escrito no próprio assert: a origem com `variacaoDe: "restringido"` e a classe com `herdaDe`, o `origemMae` e o `especializacaoMae`, a trava de classe e de Tipo, o `semEnergia` do jogador, o limite 30 dos físicos que NÃO desce, o Roubo e o Respeito Celeste da herdeira, e o Restringido do livro derivando igual com e sem o pacote |
| `t-maldicao-era-de-ouro` | o pacote Maldição - Era de Ouro, lido de `addons/maldicao-era-de-ouro.json`: a origem que se divide em Tipos, a mãe `maldicao` (⚠ o acesso às Aptidões de Maldição e a perda da Energia Reversa, que ficam vermelhos contra o motor da v1 e foi assim que o relato do autor foi reproduzido), o conteúdo real de cada Característica com escolha e a Ficha Final |
| `t-alcance-corpo-a-corpo` | Auxiliares de alcance, Ataque Circular e Articulações Extensas nos dois sistemas: alvos, liga/desliga, fontes, exclusões, pool e soma antes do Céu. Espaço/Alcance por Tamanho e Feitiços de Toque preservados |
| `t-concentrar-poder-dobrado` | o pacote Concentrar Poder Dobrado, lido de `addons/concentrar-poder-dobrado.json`: as sete linhas de invocação copiando o raw, ⚠ a parcela do addon valendo a do livro em cada canal nos degraus 6, 12 e 18 dos dois sistemas, os totais iguais à tabela do livro em dobro, nada vazando sem a marca, sem a Habilidade ou sem o addon, e o hover fechando |
| `t-treino-de-tr` | pacote Treino de TR com progressão e custos do Treino de Perícia: Treinado na 1ª, Mestre na 3ª, bônus por fonte existente, cinco TR incluindo Integridade em Afty e Player, Focos, instâncias, exportação/importação e coexistência com a variante anterior |
| `t-treino-testes-resistencia` | o pacote Treino de Testes de Resistência, lido de `addons/treino-testes-de-resistencia.json`, e as quatro peças que ele pediu ao motor: `alvoTipo: "tr"`, o requisito `atributoDoAlvo`, `soAlvos` e o canal `proficienciaTRCasoJa`. ⚠ O "caso já seja" contando o TR da Classe nos níveis 8 e 13, o Completo diferente por TR, a marcação à mão que não compra o +1 no jogador, o orçamento da criatura e a linha morta da linha repetível |
| `t-tr-no-limite` | o pacote TR no Limite de Perícias, lido de `addons/tr-no-limite-de-pericias.json`, nos dois sistemas: o verbo `regrasAfty.trNoLimiteDePericias` validado e unido, ⚠ o concedido (Classe e Talento Alma Inquebrável) entrando como vaga gasta com o TOTAL subindo junto e o restante igual ao de antes, o TR escolhido gastando 1 ou 2 e deixando de ser acusado, a marcação à mão por cima do que uma fonte já dá sem gastar (e paga só o degrau de cima), as parcelas do hover somando o total, e nenhum bônus de TR ou perícia mudando |
| `t-segredos-artesao-alma` | o pacote Segredos do Artesão da Alma, lido de `addons/segredos-do-artesao-da-alma.json`, nos dois sistemas: o Talento Geral com o texto do autor, o requisito de Nível 10 E Integridade treinada (o TR vindo de fora serve), ⚠ o bônus de Integridade subindo exatamente o BT sem mexer em outro TR nem em perícia, a RD a Dano na Alma +5 acumulando com a do Alma Inquebrável, e nada mudando sem o Talento ou sem o addon |
| `t-novo-estilo-sombras` | o Novo Estilo das Sombras pela Expansão: progressão própria com 2 no Nível 4 e +1 a cada três níveis seguintes, incluindo 22, 25, 28, 31 e os seguintes; parcelas do hover e nível não finito; Técnicas novas fora do contador de Habilidades, convivência com LEGACY, vagas exclusivas e normalização |
| `t-estilo-sombras-repeticao` | segunda compra pessoal ou de aliados nos dois sistemas; BT ímpar inteiro em Defesa, TR, Perícia, Acerto e CD; Deslocamento e Margem dobrados; bônus de AU/CL dobrados após arredondar; exclusão das alternativas, teto de duas compras, reforço sem base e opção inválida; dados antigos, normalização e progressão de alto nível, incluindo Player com addon épico |
| `t-estilo-sombras-metricas` | os efeitos da Expansão no número FINAL da ficha, nos dois sistemas: o catálogo dos 11 efeitos e a repetição de cada um, o orçamento (DOM + Exaustão), Defesa e a 2ª compra só para aliados, TR só no escolhido, Acerto somando por compra, Perícia, Bônus de CD, Deslocamento 4,5 m, Dano, Alcance, Margem (1 no 9, 2 no 13, nada no 4), Ataque com Gatilho, uma Técnica por vez, e o E-03 (o Domínio liga sem Técnica) |
| `t-estilo-sombras-validacao` | a validação da Expansão (DA-07), nos dois sistemas: efeitos acima do limite, teto de compras, escolha pendente e efeito desconhecido viram ERRO, a Técnica inteira fica sem efeito no número final e os dados ficam na ficha. A progressão estourada invalida todas as Técnicas. AVISO (Efeito Especial) e INFO (gatilho da borda) não bloqueiam, e o Especial não escreve a vaga do próprio Estilo |
| `t-estilo-sombras-aptidoes` | as modificações de Aptidão da Expansão, nos dois sistemas: toda Aptidão e categoria citadas existem, metade do AU para cima (1, 1, 2, 2, 3) na Aura Reforçada, a 2ª compra só para aliados, o Cobrir-se ganhando o extra só quando é usado, Aptidão ausente, de Domínio, errada e sem número viram erro, Energia Reversa ofensiva sem ER, a Cortina sem mudar o raio, e o Punho Divergente com CD + CL só dentro da Técnica |
| `t-estilo-sombras-requisitos` | Pré-Requisito, Contra-Ataque, crítico e Exaustão da Expansão, nos dois sistemas: Fácil a Impossível no efeito apontado (AU 2 dá 1, 2, 2, 3, 3), a Aptidão real intacta, sem vaga e sem vazar para outro efeito, proibido no Ataque com Gatilho e no Contra-Ataque, aviso em efeito por BT; o Contra-Ataque com 1 vaga cada, até o BAR, nos degraus 1-2, 3-4 e 5, sem Reação; o crítico com 1 vaga por modificação, CD + BAR, aviso, e Extrema recusada; a Exaustão no limite e no que a Técnica gera |
| `t-estilo-sombras-sessao` | a sessão, a Ficha Final e o Encontro da Expansão, nos dois sistemas: o interruptor "Domínio Simples" com as "Técnicas Ativas" (`multi`, todas as conhecidas, a inválida marcada), a Exaustão só ao FECHAR (nunca ao ligar, imbuir ou trocar), uma vez por fechamento, as Técnicas trocadas no meio ou ligadas juntas somando uma vez cada, a inválida e o Domínio sem Técnica sem Exaustão, o derive dizendo o que está no ar (só em combate, e lendo o texto que a sessão de antes de 2026-10-11 gravou), VÁRIAS Técnicas ligadas (os números de cada uma, o mesmo bônus somando, as parcelas no hover, a Reação que some com o Contra-Ataque de qualquer uma), o contador dos Ataques com Gatilho por rodada, a linha da Técnica e a do Domínio Simples na Ficha ("Técnicas: D, X"), o Funcionamento Básico do Estilo, e o bloco do pool (`blocoExclusivo`: soma entre Técnicas, disputa inteira com o Feitiço Auxiliar, a maior linha dentro de uma Técnica, e as LEGACY fora dele) |
| `t-estilo-sombras-migracao` | a migração LEGACY e os Addons da Expansão, nos dois sistemas: os números das Técnicas antigas (tabela com e sem `tipo`, Especial com `custoImbuicao`, o recipiente `modificacao`, o Liberto) MEDIDOS no commit anterior à Expansão e fixados, nada convertido sozinho, o cru da ficha intacto, o rótulo "Domínio Simples" e a variável `estilo_<id>`; a conversão manual (Modificação com o efeito, `legado`, o Acerto pedindo a escolha, a Especial com as mesmas linhas); o Lime Neds seguindo LEGACY; e o pacote com `regra: "expansao"` no validador e no número final, inclusive inválido acima do limite |
| `t-dancarino-estilo` | o Dançarino das Lâminas dentro de Técnicas de Estilo Especial (o antigo `t-novo-estilo-sombras`, renomeado em 2026-10-04 sem mudar o conteúdo) |
| `t-tr-mestre-jogador` | o Teste de Resistência Mestre que voltou só no jogador (divergência `trMestreDoJogador`): o dado nas seis classes, a escolha gravada do TR da Classe (`trDaClasse`), o degrau do 8 para o 9, o segundo TR (`trSegundo`) só depois do da Classe, o Restringido mestre nos dois, o Mestre só da Classe inicial, a criatura intocada, a marcação à mão convivendo e ⚠ o aviso `semFonte` da marcação à mão acima das fontes (Classe e Motor), só no jogador |
| `t-desenvolvimento-inesperado` | o Desenvolvimento Inesperado do Derivado (divergência `desenvolvimentoNoNivel`): na criatura o quadro sobe valor e limite, no jogador o ponto entra livre no contador de Pontos de Nível (`attrNivelExtra`, 1 a cada 4 níveis) e o quadro sobe só o limite, os hovers de valor e de limite, o Inato sem nada, e a ficha salva com pontos no quadro antigo lida como escolha de limite |
| `t-tr-caso-ja-seja-classe` | o "caso já seja" da Força Imparável e da Resiliência Melhorada enxergando o TR da Classe no jogador (o `prof_tr_*` com a faixa da Classe, 2026-10-03): Mestre no TR da Classe e no segundo TR do nível 9, Treinado fora dela, o hover, o orçamento parado e a criatura intocada |
| `t-montante-bancada` | o montante sem bancada (2026-10-03): a Atenção em combate do Instinto Sanguinário nos dois sistemas, com o hover e uma linha só, a regra do `separarEfeitosDeBancada` caso a caso (`quando` e `expr`, nome normalizado, texto entre aspas, função, `contextoDsl`, canal lido cedo que fica) e um Voto Mecânico "em combate", que é texto livre do montante |
| `t-bases-lut-cmb` | bases de Lutador e Combatente, progressão e portões; Implemento Marcial sem acumular entre classes nos dois sistemas, com empate, maior bônus, fontes independentes, remoção e parcelas da CD |
| `t-combatente-revisao` | a revisão do Especialista em Combate contra o livro (2026-09-23): a progressão nos níveis 1, 4, 6, 8, 12, 16 e 20 (PV, PE, Bases, Estilos, Posturas, Implemento, Estilo Defensivo, Duelista e Preparo), ⚠ nenhum bônus do Combatente vazando para Feitiço nem para a jogada Amaldiçoada, o Espírito Incansável na régua de cada sistema, a trava de "Pré-Requisito: Nível N" das opções pelo nível de escalonamento (Posturas, Feitiço Rápido e Apoio Estratégico), a escolha do Grupo Favorito e o Preparo na sessão, e os três pontos de verificação que eram erro: o Estilo Massivo UMA vez na arma Pesada e de Duas Mãos (alvo com "ou") e na Versátil nas duas mãos, a Postura da Lua tirando o atributo do dano no jogador (e não sob o Invencível sob o Sol), e o teto da Precisão Definitiva pelo escalonamento na multiclasse |
| `t-combatente-automacoes` | as automações do Especialista em Combate (2026-09-23 e 24): o canal `alcanceArma` (Extensão do Corpo, Sincronia Perfeita e o Longo do Golpe Especial, nos dois alcances e antes do dobro do Céu), o Manejo Único somando uma propriedade, a Brutalidade pelo escalonamento, ⚠ o treino de equipamento só da Classe inicial no jogador com o Golpes Potentes na arma `treinada`, a casca de Preparo da Postura do Céu (topa, é gasta primeiro, some no descanso), o contador de usos das seis habilidades e o montador do Golpe Especial (custo, mínimo de 1 PE, Preciso por rodada, Autossuficiente uma vez por cena, Sacrifício e as marcas que ficam) |
| `t-caracteristicas-amaldicoadas` | o MECANISMO das Características Amaldiçoadas com um pacote de teste próprio: `alvos` e `escolha:<id>` (sem resposta o efeito não entra), `opcoes`, o sufixo do alvo composto, `incompativeisIds` nos dois sentidos, o dado em perícia (`dadosPericia`) e o validador da família |
| `t-funcionamento-addon` | o Funcionamento Básico, os modelos de Feitiço e os Estados de Combate trazidos pela cópia congelada do addon: validação, namespace, texto, efeito pelo `deriveAfty`, acesso por Nível de Feitiço, opções por nível e isolamento entre combatentes |
| `t-manipulacao-ceu` | os dois Feitiços de Nível 5, o custo padrão de Refletir Imagem, o custo máximo de Duplicata Perfeita, o contador de duas cópias e a Aura Embaçada em 20%, 30% e 40% |
| `t-dominio-barreira` | a Expansão de Domínio lendo o Motor: os seis canais e o passe pós-aptidão em que rodam, as 4 etapas do Treino de Domínios medidas uma a uma, o Conflito de Domínio, a fórmula das duas aptidões de barreira verbatim, a Cortina valendo 3 paredes e o domo 12, o ciclo inteiro da casca de PE (da cena ao descanso), e ⚠ o assert de ARQUIVO que amarra o `Vital` compartilhado, porque assert de lógica não pega componente duplicado |
| `t-tecnica-maxima-modelo` | a Técnica Máxima como Feitiço (2026-10-08), nos dois sistemas: a Aptidão concede uma vaga própria (`vagasTecnicaMaxima`), a oficial sai do orçamento comum e a LEGACY continua nele, o excesso e a Aptidão perdida deixam a TM salva e inválida, as naturezas permitidas e proibidas, o requisito de Nível 4 de verdade, e a porta da Expansão em Tipo de Especial (o rascunho em branco sai, o preenchido fica) |
| `t-tecnica-maxima-escala` | a escala derivada: com acesso ao Nível 4 a TM calcula como Nível 5, com acesso ao 5 usa a linha `max`, sempre a 25 PE, e as regras de identidade (Golpeador, Shikigami, Transformação) seguem a TM e não a escala |
| `t-tecnica-maxima-recarga` | a recarga `6 − piso(BT / 2)`, o Manual de Técnica, o Usar da sessão (PE e recarga), o Shikigami aguardando dissipar, a virada de rodada e o descanso |
| `t-tecnicas-marciais` | as Técnicas Marciais do Restringido (Livro p. 124 e 247 a 251) nos dois sistemas: as tabelas e o exemplo fixo do autor (Nível 3 reduzida a 1 ataque dá +7, 36 e 22 de RD), ataques por Ação, a escada de Condição, os efeitos que descem juntos, o acesso 1/5/9/15 com o teto da origem, a progressão do personagem, o orçamento com Desenvolver Ideias, a Passiva (cobra no personagem, grátis na criatura) e o Curativo em PV Temporário, a migração (Restringido, Não-Feiticeiro, Gêmeo, Sem Técnica), o portão, a família `tecnicaMarcial` no pool, as linhas de ataque com o Elementalista só no primeiro ataque, a Amplificadora e o Novo Estilo das Sombras da criatura no contador comum |
| `t-tecnica-maxima-custo` | os 25 PE com as reduções genéricas de Feitiço (Dominância, Manipulação Perfeita, `custoPE`, Condenado) e o piso de 1 PE. ⚠ Prende também o conserto do mesmo dia: o `custoPE` do estágio principal não chegava a Feitiço nenhum desde 2026-09-09 |
| `t-tecnica-maxima-dominio` | a TM dentro da Expansão no ar: 25 − DOM, o Ritual da natureza, a Amplificação de dano e de CD, a recarga intacta |
| `t-dominio-versoes` | as três versões: custos 15, 20, +5 e Sem Barreiras sempre 25, duração, área ("Definida pela Mesa" na Sem Barreiras oficial), Acerto Garantido só com a Aptidão e nunca na Incompleta, versão perdida avisando |
| `t-dominio-efeitos` | as onze tabelas do Guia nos DOM 1 a 5, o Fortalecer pelo piso da metade e repetível, o teto da Incompleta, a RD por tipo escolhido, as Condições pelo orçamento em dados, e o que o editor lê (`resolucaoDoEfeito`) |
| `t-dominio-motor` | a Expansão no Motor por fase (Confronto e Estendido sem nada), os efeitos base, o Ritual por categoria, a Amplificação nos Especiais de dano, o +2 de Confronto, o `custoPE` com escopo `dominio` e a CD só de Feitiço |
| `t-dominio-acerto` | o Acerto Garantido estruturado (tipo, referências, letalidade), o modo anterior que escreve o mesmo texto e não muda o JSON, a Abertura de 0,2 Segundos do não letal, o Desmembramento proibido, e o Motor do Efeito Especial só nos canais permitidos |
| `t-dominio-sessao` | a Expansão na sessão: abrir pagando PE, as fases, a duração fechando sozinha, o domo a zero, a Exaustão de Técnica (1, 2, 4, 5) começando no fechamento e não na interrupção, o descanso, o fim do combate, e a TRAVA no derive (Feitiços indisponíveis, Passivos fora do Motor) |
| `t-dominio-migracao` | nada migra: a Expansão gravada antes fica byte a byte igual e é lida no regime de antes, a sessão antiga continua valendo, e o modelo de TM de Addon só aparece com vaga e nasce oficial, sem converter a cópia LEGACY |
| `t-dominio-corpo` | o corpo da Expansão que a Ficha desenha: a Execução em Ação Comum com os requisitos, os efeitos desta Expansão e os de toda Expansão, o domo por versão, e o Acerto Garantido no modo anterior com o texto de sempre |
| `t-herdeiro-celeste` | a origem Herdeiro Celeste, lida de `addons/herdeiro-celeste.json`, nos dois sistemas: o pacote valida, as três características, a RD geral igual ao BT com a fonte nomeada, e o canal `voo` (1,5 × BT, hover, zero para quem não voa, as condições do movimento valendo nele, o Caído zerando só o voo, o multiplicador e a soma de fontes) |
| `t-nao-feiticeiro` | a origem Não-Feiticeiro, lida de `addons/nao-feiticeiro.json`, nos dois sistemas: o pacote valida, Estamina e nenhuma trilha com a classe Lutador (`semEnergia`), o nível travado em 10, Feitiço só Passivo e Personalizado até o Nível 2, a Arma Masterizada (`armaEscolhida`, alvo `@`, `treinoArmaCasoJa`: metade do BT na arma que já soma, o BT na que não soma), o ARMA!!!, os dois contadores, o Perceber o Ar concedido sem vaga, a Artimanha na Ficha e o Bônus em Atributo Mental e Físico |
| `t-espirito-indomavel` | o treino exclusivo do Não-Feiticeiro, lido de `addons/espirito-indomavel.json` com o Não-Feiticeiro 1.1.0, nos dois sistemas: só a origem alcança a linha, as quatro etapas uma a uma (+4 PV, Vontade treinada, +3 no corpo a corpo e não na distância, o Determinado a Viver concedido sem vaga e inacessível abaixo de Constituição 16), a Artimanha a mais abrindo só com o treino completo (`requerTreinoCompleto`), e o id de outro pacote que não ganha prefixo de novo |
| `t-stark` | o pacote Stark, lido de `addons/stark.json`, nos dois sistemas: o Legado do Guerreiro (o Estilo no Nível 1 com 2 Técnicas por `estiloNdMinimo`, o Domínio Simples vetado na escolha e concedido pelo marcador numa opção, o Corpo Treinado, o Compensar Covardia), o Voto O Covarde (PE Máximo ×0,6 e ×1,4 pelo canal `peMult` e o estado do pacote, só em combate, com o hover), as Técnicas à escolha (`escolhivel`, o catálogo, a progressão, o `requer` de Aptidão e de Habilidade, o contador `usos`, os números do Reforço Corporal e do Impacto Trovejante), o Voto pronto Instinto Corrompido (PE, PV, INT 6, sem CL, a Aura Reforçada dobrada com o Domínio no ar), os três treinos (`escudo_equipado`, `rdEscudo` na pilha do sistema, a vaga de encantamento do escudo, o `quando` que atravessa a etapa na Postura da Terra, o Teste de Morte e o PV do Completo) e os validadores |
| `t-herdado-era-de-ouro` | a origem Herdado da Era de Ouro, lida de `addons/herdado-era-de-ouro.json`, nos dois sistemas: o pacote valida, origem própria (não responde como o Herdado), os três clãs com a definição inteira, o clã de origem de Addon que NÃO vaza mais para o Herdado do livro nem para o Verdadeiras Origens como Herdado (com a Maldição Era de Ouro junto, e o clã solto do `sugawara.json` ainda indo), os números de cada clã (o par do Bônus, as vagas de treino, o PE e o Feitiço do Sugawara, o treino e o mestre do nível 10 do Akutame, a metade do BT no Acerto e na Defesa), o Desabrochar concedendo a Emoção da Pétala Decadente (`concedeAptidoes` no Talento, com o nome dele como fonte), o requisito de clã, os Fundamentos Imponentes, as 2 trilhas da Compreensão Avançada, o interruptor da Postura só com o Talento, o −1 na recarga do Manuscrito e o validador do verbo |
| `t-minamoto` | o Clã Minamoto, lido de `addons/minamoto.json`, nos dois sistemas: o pacote valida, o clã entra no Herdado do livro com as três características, os Talentos com prefixo próprio convivendo com os de mesmo id da Era de Ouro, o Bônus em Atributo livre, nenhuma vaga de perícia, 1 PE por nível par, o Feitiço do Potencial Lendário no 1 e a cada 5 níveis SEM parar no 20, a metade do BT no Acerto e na Defesa com o nome no hover, o requisito de clã e de nível, os Fundamentos Imponentes, as 2 trilhas da Compreensão Avançada e o interruptor da Postura só com o Talento |
| `t-vampiro-mascara-de-pedra` | a origem Vampiro da Máscara de Pedra, lida de `addons/vampiro-mascara-de-pedra.json`, nos dois sistemas: o pacote valida, as 12 características, as 17 Características de Anatomia com o rótulo do pool e as fontes das vagas, os 5 Talentos de Origem (o Físico Aperfeiçoado do livro segue preso ao Feto), a variável `opcao_<id>`, a Regeneração (Cura por Dose com Reposição e Aprimorada, Doses Extras, zero com fome), o estoque de Doses com recarga `manual` e rótulo, a Patente pelo nome em 40, 100, 200 e 500, a Fraqueza Ignorada só do Experiente em diante, a vulnerabilidade a E.R. do Rei, a Pedra Aja tirando as duas, as faixas de fome (substituem, -4 em todas as rolagens, frenesi, Sanidade pelo nome), Criar Vampiro, Coleta, Ruptura passando de 20, Empurrão, Forma de Morcego só com o Talento, o contador e os números das Características na Ficha, o Descansar que preserva as Doses, e a Maldição Era de Ouro sem mudança |
| `t-quimera-de-maldicoes` | o addon Quimera de Maldições, lido de `addons/quimera-de-maldicoes.json`: o pacote valida, a primitiva `abaQuimeras` e a liberação `quimeraDeMaldicoes`, Maldição sem o addon avisando e sem custo, duas e três Maldições fundindo sem aviso com o custo base de cada grau, o maior grau e o PV do Mecânicas, a mistura com Shikigami e a Marionete avisando, a Quimera de Shikigamis igual com e sem o addon, o pedido de 5 níveis de Controlador e o limite de 2 no 5, e nos dois sistemas: a ficha sem aviso, o custo, a primitiva, a busca levando à aba Quimeras, a Quimera de Maldições exorcizada a 0 PV com as componentes presas até o fim da cena, e a de Shikigamis dissipando |
| `t-demonios-primordiais` | o addon Demônios Primordiais, lido de `addons/demonios-primordiais.json`, nos dois sistemas: o pacote valida, a origem e as 8 características, o +2 em todos os atributos, as vagas de Habilidade e Aptidão, o Nível de Medo (contador de 0 a 5 que começa em 4, o `inicio` novo, e o 0 gravado que não volta para 4), os cinco estágios da Trilha pelo Nível de Medo, a Regeneração Demoníaca como linha de cura (3d6 por PE no ND 10, teto de 2 + metade de CL), a Aprimorada (d8, dobro do mod. e teto de 2 + CL) e o Fluxo com a faixa de PE |
| `t-golem-de-sangue` | o addon Golem de Sangue, lido de `addons/golem-de-sangue.json`, nos dois sistemas: o pacote valida, as 5 características, os 3 pontos físicos, os 3 Talentos presos à origem, as Armas Naturais concedidas no 1 e as Aprimoradas no 5, o PV do 5, o Instinto Sanguinário no 10, a Anatomia Incompreensível pelo nome, o Desenvolvimento Físico e a Carapaça Mutante no 15, a ficha sem Energia Reversa, o Voto automático Prisão da Besta (+6 PV e -2 PE por nível, -2 nas perícias físicas fora do Frenesi), o Hemólito (só o dado do golpe desarmado da ficha fora do Frenesi, o das Armas Naturais Aprimoradas no jogador, +6 níveis e +1 a cada 2 de Destreza no Frenesi, margem 19 contra quem sangra), Preciosas Amarras, Bêbada de Sangue com o interruptor só com o Talento e o Valorizar Alimento. Da 1.1.0: o Frenesi como o Feitiço de Transformação vinculado (o vínculo, o interruptor do próprio Feitiço, cada efeito um nível acima com acesso 3, o exemplo da Briar (3d8, +4, +13,5 m e +2 CD), o teto no Máximo, as rodadas e a Exaustão, o custo do nível escrito e a linha da Ficha com a fonte), o PE Máximo em PV (3 por PE), os contadores Pontos de Sangue, Sangue Guardado e Fome com as ações e o Descansar, a CD do Frenesi Incontrolável e o validador dos verbos novos |

| `t-alma-do-afty` | o pacote Alma do Grimório Afty, lido de `addons/alma-do-afty.json`, e o verbo `regrasAfty.almaComoAfty`: a Alma do jogador em 100 mais Outros e em porcentagem sobre o PV, a Lendária virando ×1,25 e não +25, o Dano na Alma que baixa o máximo em proporção sem descontar a Vida corrente, instalar e desinstalar no meio da campanha, e a criatura intocada como controle |
| `t-atributo-fang` | o pacote Atributo Fang: Base da Rolagem em 3 a 18 no raw e 19 na Inteligência, +1 no Limite só na Rolagem furando os tetos 30 e 32 (31 e 33), hover nomeado e validador |
| `t-aberracao-humanizada` | o pacote Aberração Humanizada: limite 30 nos seis atributos, distribuição 3/2, pool de Anatomia, PE e vagas da Natureza, Maldição e Energia Reversa acessíveis juntas, os dois Talentos do Feto no nível 6, isolamento e desinstalação |
| `t-yna` | o pacote Yna, lido de `addons/yna.json`, nos dois sistemas: as Caudas nível a nível com o contador de marcos e o teto 10, a Lapidação Prateada ligando em 5 Caudas, o Atletismo Treinado ou Mestre do Salto Gravitacional, o pool de Anatomia do Feto numa origem de Addon (com a Atenção em combate do Instinto Sanguinário), ⚠ a Forma de Raposa como `gatilhoSessao` de ORIGEM (desligada por padrão, valendo fora de combate), os dois treinos e a linha "Caudas: N" da Ficha |
| `t-ficha-consulta` | a consulta na Ficha Final (2026-11-14), nos dois sistemas: toda linha de Treinamento aparece (o Treino de Energia Reversa por etapa), os Treinos Especiais com as vezes, o grupo Votos (Mecânicos antes dos Contratuais, texto da consulta, aviso Fora do Limite de BT e o Proposto sem vaga), ⚠ o repertório do G2 levando Treinamentos e Votos (antes só seis grupos chegavam à aba Habilidades), e a busca global levando cada tipo de dano às Resistências por Tipo de Dano em Perícias |
| `t-ficha-linhas` | o que a linha da Ficha Final mostra, nos dois sistemas: a categoria curta (`tab`) em toda Aptidão das sete categorias, ⚠ as Anatomias escolhidas como linha logo abaixo da característica do pool (Feto, Kitsune e Aberração Humanizada) com o texto do livro e pelo MESMO filtro do Motor (origem sem pool: nem linha nem número), e a trava de que nenhum `.afty-chip` usa o `hidden` do Tailwind, que perde para o `display` do chip |
| `t-espinho` | os pacotes Espinho e Alter, lidos de `addons/`, nos dois sistemas: os tetos pelo BT e ⚠ o Alter com UM piso só no fim, cada compra medida como diferença no orçamento certo (vagas, Aptidões, Nível de Aptidão, Focos, Perícias, Alto Nível, Pontos de Atributo), o Aumento de Alma em pontos no jogador e em porcento na criatura, o Talento Adicional sem gastar vaga e fora do seletor, o item marcado virando Grau Especial por derivação com a Habilidade Única do Aprimoramento na família da primeira e sem Slot de Feitiço, os avisos (teto, nível, marcado que sumiu) sem remover nada, e nada rendendo sem o pacote nem mudando sem o `permite`. E a Lanterna Coletora de Almas: o mesmo catálogo campo a campo, a cara do primeiro pacote com itens, o Alter valendo nela, a Maestria anotada trocando o BT só nos tetos, e o nome dela no hover, no selo do item e na Habilidade Única |
| `t-balanceada` | os encantamentos Balanceada e Marcial só nas quatro Manobras, nos dois sistemas: ⚠ nenhum dos dois pode tocar Concentração, Fintar, Provocar e Teste de Morte, a Balanceada nos dois lados e o Marcial só no executar, duas armas Balanceadas (ou uma comprada e outra pelo Manejo Especial) dando +2 e não +4, e o alvo `manobra:todas` escrito à mão no Motor |
| `t-feiticos-permutativos` | o Feitiço Permutativo (2026-10-02, decisões em `docs/afty-feiticos-permutativos.md`): as cinco trocas com taxa e teto, o exemplo do livro aparando no teto, a Margem Nível 1 só pela troca (e a de Nível 0 com Um Único Evento), ⚠ a troca entrando NO FIM sem dobrar nem dividir, o Múltiplos Efeitos com o teto pelo nível do efeito e as combinações proibidas, a célula especial sem troca, e na Ficha o declarado contra o emitido, ⚠ o ganho E o prejuízo FORA do pool (duas penalidades somam, o ganho soma por cima do vencedor), as três travas ao ligar e a Margem só nas armas com margem a perder, nos dois sistemas |
| `t-era-de-ouro` | a rota /EraDeOuro (a mesa da Guilda): rota, `mesa` que não é sistema, armazenamento e Fundamento perdido na biblioteca da rota, os oito pacotes nativos (a hidratação na criatura e no personagem, a cópia velha trocada, cada um válido, fora da marca de addons), as perícias Guerra e Nobreza, as seis regras da mesa (três só no personagem), a 4ª etapa do Treino de Perícia (metade do BT), o Costas Largas e o limite de 4 Acessórios (o quinto sem efeito e com aviso), o teto de 2 TRs (efeito e Foco), a Maldição do livro fora do seletor, os Clãs Uchiha e Hyuuga do Herdado (só na Guilda, a Maestria de Clã, o Sharingan por tomoe nos Níveis 4, 8 e 10 só desperto, ativo e em combate, o Byakugan com metade do Nível, e o `resumo` do card), e a Carteira embutida: ⚠ a tabela de XP do autor escrita à mão com o "+N" e o Grau de cada nível (o 17 como Grau Especial, só o nome), a equivalência com o nível digitado e a contraprova, a Criatura da Guilda intacta, as Missões e os Eventos com o Fim de Semana quebrado, a marca da linha no saneador, o filtro por marca e a tabela da Guilda vencendo a do addon antigo. E a criatura da Guilda desce até o ND 1 (2026-11-23) |

### Invocações e Controlador

A atualização de Controlador e Invocações (2026-09-30 e 2026-10-01, doze etapas) tem uma suíte por
assunto. As decisões que elas medem estão no topo de `docs/afty-invocacoes.md`.

| Arquivo | O que verifica |
|---|---|
| `t-controlador` | as 47 habilidades de Controlador, LIGADAS e DE MESA, e os efeitos de cada uma na invocação |
| `t-controlador-progressao` | o roster nível a nível (recebidas, comandos, grau, Disperso, Concentrado), os dois níveis (real e escalonamento), o Sintonizado, o Concentrar Poder só com UMA em campo, a Reserva, a Autonomia, a Sobrecarga, o Fantoche e o Controle Aprimorado |
| `t-invocacoes-motor` | ⚠ o VERMELHO CONHECIDO (a Livre com Motor e a cota base, pergunta ao autor). O resto: os canais da invocação e o Motor nas Características |
| `t-invocacoes-mesa` | a sessão de mesa: dano, cura, campo, auxílios, descanso e apara |
| `t-invocacoes-fontes` | o hover de cada número da invocação fechando com o valor |
| `t-invocacao-escrita` | a linha do jogador com `escopo: "invocacao"` chegando na invocação |
| `t-invocacao-tipos` | a tabela de regras por tipo (Shikigami, Técnica, Maldição, Marionete, Corpo) e os sinais de DSL, com o LEGACY `tipo_shikigami` |
| `t-invocacao-estados` | os estados de mesa, a queda por tipo, o formato antigo de três booleanos e a entrada em campo com PE |
| `t-invocacao-custo` | o custo em partes e o orçamento separado (gratuitas, compradas, concedidas) |
| `t-invocacao-caracteristicas` | o catálogo de Características do *Adicionais* (Modificadoras), a TR Treinada e Mestre e a lista fechada de dado extra |
| `t-invocacao-intrinsecas` | as Intrínsecas, as Auras (só no dono, iguais não acumulam) e as Formas de Arma e de Armadura |
| `t-invocacao-tipos-especiais` | Marionete, Corpo (duração, manutenção, refeição), Maldição (Visionário, ficha adaptada, Nível de Aptidão), o Fundamento e a Técnica Inata bloqueada, e o cache do Encontro (E-13) |
| `t-invocacao-compostos` | Horda (E-02, E-07, Hoste, Líder de Horda, a mesa), Quimera do Mecânicas, Corpo de Múltiplos Núcleos e Mecha |
| `t-invocacao-heranca` | a Herança das Sombras persistente: cópia congelada, efeitos, acúmulo e a Herança que passa adiante |
| `t-invocacao-acoes-adicionais` | as regras de Ação do *Adicionais*: Reação, Manobra, Reduzir Cura e Cobertura |
| `t-quimera` | a Quimera do addon (LEGACY): PV, custo, treinos e atributos |
| `t-dez-sombras` | a Herança e a Quimera por marcador com `fontes` (o exemplo antigo, que segue valendo) |
| `t-estrela-zenin`, `t-maldicao`, `t-tita` | o clã com shikigamis, a Maldição e o Titã |

### Revisão da automação, bloco de 2026-10-07

| Arquivo | O que prende |
|---|---|
| `t-revisao-m01` | número malformado, valor não finito, portão de efeito de addon (canal, `expr`, `quando`, invocação), `opt_` de addon, colisão de variável, `efeitoGravavel` e alvo obrigatório |
| `t-revisao-m02` | as parcelas do atributo em dois estágios fecham o número grande (`declarado`) |
| `t-revisao-m04` | os três controles de estado de addon chegam ao derivado e à sessão, e a linha de cura própria (`fonteCura`) |
| `t-revisao-m05` | o remendo e a Base de pacote ficam na ficha que os carrega (Encontro misto nos dois sistemas e nas duas ordens) e o namespace aninhado |
| `t-revisao-p01` | o requisito de atributo da Multiclasse no jogador, limiar, permanente contra temporário |
| `t-revisao-cmb01` | o mesmo Estilo pelo Repertório e pelo Adepto rende uma vez |
| `t-revisao-cmb02` | Atroz e Penetrante fora do Feitiço de TR, e o Preciso dando vantagem na rolagem |
| `t-sessao-montagem-addons` | a sessão nova da Ficha (G2 e Clássica) e do Encontro nasce com os addons da ficha aplicados: sem isso, na Guilda, o PV vindo de addon virava Dano na Alma fantasma. A conta nos dois sistemas e a trava no texto dos três pontos de montagem |

⚠ O `t-exemplo` é o mais importante de manter: ele garante que o JSON que está escrito no doc
realmente funciona. Foi ele que achou a lacuna do `efeitos` que era validado e nunca aplicado.

## Como escrever mais um

Copie a cabeça de qualquer um deles. O contrato é curto:

- importe **`afty-derive.js` primeiro**, sempre (ver a ordem, abaixo);
- use o mesmo `t(nome, achou, esperado)` e o mesmo par `ok` / `bad`;
- termine com a linha do `console.log` e com `process.exitCode = bad.length ? 1 : 0;`, porque é
  ela que o lançador lê;
- chame `limparAddons()` no fim se mexeu no mundo, para não deixar sujeira.

⚠ **Ordem de importação:** todo arquivo importa `afty-derive.js` primeiro. Importar
`afty-habilidades.js` como primeiro módulo estoura um ciclo em `afty-combate.js`
(`Cannot access 'POSTURAS_DE_COMBATE' before initialization`), e isso é anterior a este trabalho
(ver `docs/a-fazer.md`).

`t-talentos-iniciais`: bônus configurável de 1 a 4 Talentos por addon, limites, orçamento exclusivo, fontes, remoção e isolamento nos dois sistemas.

`t-addons-compostos.mjs` cobre os mecanismos do pacote composto com uma fonte NEUTRA (`fonte-composta-exemplo.mjs`, montada só com pacotes públicos): a validação da fonte, o registro (instalar, gravar, recarregar, entrada ilegível, remover), quem não tem a fonte (a ficha com a cópia segue funcionando e nada hidrata), as cópias por sistema, a hidratação com o contador de geração (instalar versão nova na sessão refaz a ficha já lida, com contraprova), a absorção com a troca de prefixos, o aviso dos parciais por sistema, as operações da tela e a instalação pela biblioteca (composto vai para o registro, cópia de ficha é recusada, cada visão precisa ser válida, armazenamento que recusa não instala). O conteúdo de um pacote composto privado se testa em `asserts/*.private.mjs`, que fica fora do git e roda no disco de quem o tem.

`t-addons-lista.mjs` cobre a aba de Addons em lista lateral: todo Addon do repositório com `resumo` e `categoria` válidos, a guarda de redação que reprova os sinais de texto de IA (com controle negativo), a categoria e o resumo automáticos, a montagem dos itens (um por id, ligado, aviso, fora da biblioteca), a busca pelo conteúdo, o "o que muda" com plural e nomes legíveis, a descrição em blocos de leitura (frases, abreviaturas, parágrafos, lista com traço, recorte, resumo repetido, e a guarda de que nenhuma descrição do repositório vira parágrafo de mais de 450 caracteres), e a extensão compatível da `ListaLateral` (texto de busca, predicados e grupo de destaque).

`t-player-nivel-sem-teto`: o pacote Player: Nível sem Teto tira o teto de 30 e continua o Nível de Aptidão depois do 20, sem trazer os Interlúdios por fórmula nem os 3 pontos de atributo da Progressão Épica. Junto dela não dobra, e na criatura nada muda.

`t-treino-de-habilidade-afty`: o pacote Treino de Habilidade do Afty remenda o `tetoJogador` do Treinamento para Habilidade para `null`, e o Player passa a usar o teto da criatura (1 + 1 a cada 10 níveis). Acima do 30 só com o Nível sem Teto. Feitiço, Aptidão e a criatura não mudam, e a pega excedente é aparada.


`t-revisao-g00`: 35 provas do controle da campanha, incluindo item novo/órfão, proprietário duplicado, domínio ausente, alteração sob o mesmo ID, remoção justificada, estados do schema, auditoria independente vinculada a hashes, cobertura por parcela, aliases, Roubo e herança. Não aprova comportamento das regras inventariadas. Veja `docs/revisao-automacao/G00/revisao.md`.

t-reconciliacao-g00: 47 regressões da auditoria, cobrindo propostas obsoletas, dono confirmado, payload alterado, tombstones, preservação de estados, invalidação de aprovação, ida e volta JSON, hashes consultados, fontes ausentes, manual intencional, vínculos de integração, subpastas e fontes individuais. Suíte da rechecagem: 156 arquivos e 9.144 asserts. Não aprova regras de jogo.

- t-fang-especializacoes.mjs: 106 regressões de nível e escolhas de Roubo, exigência da habilidade anterior no Roubo, dispensa de requisitos só na Imitação, Crítico Aperfeiçoado completo na cópia, ocultação de possuídas em Imitação, duração pela rodada existente e Precisão Forçada, em Afty e Player.

- t-imitacao-configuracoes.mjs: 44 verificações de aprendidas/configurações no criador, Mestre da Postura sem Assumir Postura, dois slots, efeitos das escolhas, Crítico Aperfeiçoado, concessões de Aprender Postura, orçamento e exportação, em Afty e Player.

- t-pacotes-aliados.mjs (2026-10-19, correções em 2026-10-20): 189 verificações dos Pacotes para Aliados. A seção 11 é PA-I4, o prazo herdado da opção também ganha contador: o arquivo válido que herda o prazo (próprio/herdado, herdado/próprio, nenhum prazo próprio, rodadas diferentes nos dois sentidos, opção permanente), a instância equivalente à do arquivo com um prazo em cada benefício, as viradas, a ordem em que o ataque vem primeiro, o texto, a opção da biblioteca que não é reescrita, clássica, G2 e Encontro iguais, a sessão relida, e a instância antiga sem contador que não é reescrita e aparece como parte manual. A seção 10 é PA-I3, cada benefício no próprio prazo: a separação por efeito igual à lista do resolvedor, o arquivo e a leitura com o prazo de cada benefício (e a recusa do prazo ruim), o arquivo antigo, a instância e as partes, o texto, as duas ordens de término (a virada primeiro, o ataque primeiro), o aviso da virada, clássica, G2 e Encontro iguais, a sessão relida, o descanso, o reativar, a instância antiga não reescrita e o prazo do cartão. A seção 9 é a devolutiva do Codex: PA-I1 (o maior que não vale agora não cobre o menor, fora, em e fora de combate, ordem, empate, fim do maior, análise, a condição na linha do vencedor, clássica, G2 e Encontro, nos ramos de catálogo, Aura numérica, auxílio, Aura de Dano com e sem o dado próprio, e o Feitiço pelo motor) e PA-I2 (o Feitiço de um ataque com prazo de uso, a Reação de Defesa, o Múltiplos Efeitos de Reação e o misto, o arquivo, a biblioteca, a instância, duas viradas, o cartão do G2, o descanso e o arquivo antigo que muda a revisão). O arquivo (lista branca, versão, ids, valor não numérico, infinito, zero, canal e alvo desconhecidos, condição que o motor não avalia, motivo de cada recusa, nada avaliado), a biblioteca (mesmo arquivo duas vezes, revisão nova e antiga, opção removida, dois emissores, mesmo id de outro emissor, releitura defensiva, export da ficha), a instância (prazo a partir da ativação, alcance e manutenção sem rodadas, descanso e virada), os números do emissor por família (Bastião, Comandante e Evoluída, Feitiço com dois benefícios, Alcance Próprio, Permutativo, dados como consulta, auxílio e Aura de invocação, auxílio da Quimera só com fundida, Estilo, Suporte inclusive Apoio Estratégico, Olhar Aguçado e Contra-Ataque, definição à mão, fonte que saiu da ficha), o acúmulo no aliado (origem repetida, maior, empate no topo, benefício próprio maior e menor, fim do maior, Feitiço e Estilo, Aura própria numérica e de dado), alvo e condição de combate, clássica, G2 e Encontro iguais, criatura como receptor e o criador que não escreve os campos novos.

- t-pacotes-reserva.mjs (2026-11-28): 55 verificações de PV e PE temporários no Pacote para Aliados. O arquivo (os dois canais, o valor sem sinal, a recusa de negativo, quebrado, zero, texto, fora da faixa, alvo, condição, prazo e canal malformados, e o pacote antigo intacto), o ganho na ativação (a fonte, o teto de metade do PV máximo por fonte, o PE sem teto, a mesma fonte renovando sem acumular, fontes de emissores diferentes somando), nada contínuo nos dois sistemas e nas três regras de acúmulo (derive, análise, começo do combate e virada), e o fim junto da instância (Encerrar, rodadas, parte com prazo próprio, fim do turno e operação com Desfazer no Encontro, Descanso).

- t-eclesiastes-suporte.mjs (2026-11-28, P1, P4 e P9): 197 verificações do Suporte do Eclesiastes. O catálogo (64 verbetes `sup_ecl_*`, 4 bases nos níveis 1, 5, 13 e 20, 11, 14, 14, 13 e 8 escolhas, 11 com a marca ✦, sem a Intervenção), o filtro de edição nos dois sentidos (grupos, `resolveHabilidades`, Alma Livre e a lista final de `inacessiveis`), as Bases e as duas Aptidões do nível 2, a ✦ travada no Restringido, os requisitos novos (modificador, Talento Feitiço Rápido, Guerra, equivalentes e `dispensadoEm` da Maré da Vida), o Conhecimento de Feitiçaria pego duas vezes, a cura de toque e a Purificação, e o bloco do P4: custo e degraus da Inspiração, Voz Límpida, alcance de 9 e 30 m, o próprio bônus só com a Inspiração de Batalha, o estado `inspiracaoAtiva` com teto e os usos pelo Encontro.

- t-eclesiastes-guerra.mjs (2026-11-28, P6): 67 verificações da perícia Guerra, que só existe nas fichas do Eclesiastes (Inteligência, usável sem treino, o treino no orçamento, a lista par com o Ofício de desempate, o requisito dos quatro poderes que a pedem, e nenhuma Guerra no Jogador e no Afty).

- t-eclesiastes-suporte-motor.mjs (2026-11-28, P7 e P9): 113 verificações das extensões genéricas do motor que o Suporte pedia: a variável `uniforme_revestimento` (e a nota dela no grupo Manejo do seletor), o `ataqueAtributo` preso à arma de uma mão, a CD da Inspiração Imponente, o `custoPE` com alvo `feiticoCura` e o `curaFeiticoPorDado` (também nos Feitiços por pontos), os três `bonusAliado*`, o `ignoraPrimeiroDano` e as ações a mais com `proximoTurno`. No P9, a restrição dos canais e da variável às fichas do Eclesiastes nos seletores (`canaisDaFicha`, `canalValeNaFicha`, `variaveisEscondidas`).

- t-encontro-aliados.mjs (2026-11-28, P2 e P8): 51 verificações dos usos em aliados no Encontro: o seletor só com aliados do mesmo time com sessão e cálculo válidos, os efeitos serializáveis (`efeitosAlvo`), o Desfazer conjunto com o custo da origem, os ids de rolagem que sobrevivem à gravação, e as duas correções do P8 (o Desfazer da Cura em Grupo e o recuo pela linha da cobrança ou do aliado).

- t-sala-aliados.mjs (2026-11-28, P5): 81 verificações dos pedidos de efeito em aliado na Sala, com cliente falso: pedido sem custo no envio, recusa sem gasto, aceite pelo dono e confirmação pelo Mestre, Aceitar Sozinho, a Cura em Grupo com uma parcela por destinatário e a cobrança no primeiro aceite, e a retomada pelo Registro sem cobrança repetida.

- t-fechamento-g2.mjs (2026-10-20): 124 verificações da lógica pura do fechamento funcional do G2, sobre a sessão e o derive reais, com mutação de 13 defeitos plantados. Imitação (tipos da comum e da Perfeita, o que pede Em Combate e a confirmação do tipo, trocar, encerrar, aprender com a CD que cai de 2 em 2, reutilizar, esquecer só uma, escolhas até o limite do motor), Concedido (catálogo por família, não repetível recusa a segunda pega, repetível aceita e remove por uid, entrada sem addon), Exaustão (inteiro não negativo, a mesma sessão quando nada muda), Sangramento (uma rolagem, perda direto na Vida com a casca intacta, rolagem e evento no histórico, sem Vida para perder) e Buff de Mesa (vazio, inválido, canal e invocação desconhecidos recusados, o + inicial sai, id novo, criar e tirar mexem só no buff de mesa, rodadas e vencimento, escopo e mira na invocação, igualdade do derive com a clássica e com o Encontro, persistência pelo `normalizaSessao`).

- t-cx2-origens.mjs (2026-11-01): 195 verificações em Player e Afty de Marca/Familiaridade,
  identidade e variações, Foco (incluindo Múltiplos Disparos), Manual, Aura restrita,
  Carapaça, manutenção real de Auxiliar, usos/ações e recarga diária, Vigor/Reposição,
  Herança, Veneno, voo, Alma, chance do crítico/furtivo, Resiliência, Devorador,
  Presença, comando Inumaki e Sangue Tóxico. Inclui recusas, proteção contra repetição,
  persistência e gravação conjunta de alvos com recusa de pacote obsoleto.
  Foco: um dado no destino escolhido, variação com destino próprio, seleção
  ausente/inválida, consumidor ativo, rolagens individuais e concentrado. Em
  Dano na Alma o dado integra a criação e o alcance dobra integralmente.

- t-cx3-conteudo.mjs: 65 verificações em Player/Afty de curva e usos de Medicina,
  alcances direcionados, fontes, duas escolhas físicas e dois Ofícios reais.
- t-cx3-operacoes.mjs: 284 verificações das operações de cura, 12 grupos de
  crítico, Sangramento tipado persistido, regeneração/custo, Sorte e rerrolagem.
  Inclui remoção de um veneno real de CX5, preservação dos demais, efeitos,
  condições compartilhadas e concentração após crítico de Bastão/Haste.
- t-cx3-excedentes-combate.mjs: 76 verificações de excedente real, categoria,
  requisito cruzado/veto, retirada da fonte, persistência, temporário, RD
  elemental, ativação/consumo de canalizações, alvo, sequência, Aura e Estímulos.
- t-cx3-testes.mjs: 94 verificações de Treino de Perícia/Luta, usos, recarga,
  sucesso não oposto, rerrolagem de d20 baixo, Tempestade, Guarda e escudo.
  Versatilidade compara treino temporário com oferta fixa, preserva dados,
  usos, custo, fontes, orçamento permanente e treino concedido por outra fonte.
- t-cx3-reversao.mjs: 30 verificações de custo e fonte, variações, vaga
  exclusiva, retirada da Aptidão, preservação do registro e do orçamento,
  Passivos e reserva de PE Máximo distinta nos dois sistemas.
- t-cx3-manobras.mjs: 138 verificações de Chicote, Concussão e Movimentos
  Acrobáticos, com acerto e alvo reais, TR, limite, tamanho, duração e
  persistência. Inclui concessão crítica por Grupo Favorito, Manejo e Luta,
  oportunidades com saldo real de reações e custo de Reação Rápida.
  Deslocamento efetivo abre concentração, sem teste para zero metros ou
  resistência bem-sucedida, preservando a resolução no núcleo.
- t-cx3-classes.mjs: 614 verificações de Puxar um Ar, Revigorar, Surto de Ação,
  Resistir, Conhecimento Aplicado e Mente Plácida. Cura conserva faces, ação e
  contador, concentração usa a pendência real. Inclui contraprova de remendo
  alheio e isolamento de requisitos de Aptidão entre duas fichas. Indomável e
  Outra Chance conservam o melhor teste, custos e usos, sem reescrever efeitos
  já resolvidos. Força Imparável, Barreira e Precisão Forçada verificam custo,
  correção do dado, máximo nativo e consumo da Precisão também no erro.
  Intervenção cobre os quatro degraus, custo por força, seleção por id,
  Sangramento variável, exclusões da p.210, ação, cobrança e persistência.
  Análise Profunda cobre CD pelo alvo, Percepção, ação/custo e limite por
  criatura/cena, conclusão separada, excedentes, Sorte e persistência.
  Mobilidade Avançada usa a queda real de CL2, reação, limite da mesma queda,
  distância derivada, condições impeditivas e persistência.
- t-cx3-investida.mjs: 190 verificações de Investida e Voadora em Player/Afty,
  distância pela decisão do autor, ação completa, BT no acerto, prazo próprio
  da Defesa, dano crítico nativo, alvo confirmado, disputa de Atletismo em
  duas etapas, reaproveitamento de Treino, Sorte e Outra Chance antes de Caído,
  recusas sem consumo, identidade e persistência. Voadora cobre Investida
  comum/Aprimorada, 3 PE, limite de dados pela distância e atributo, crítico
  e pagamento único.
- t-cx3-regeneracao.mjs: 164 verificações de Sobrevivente em Player/Afty,
  níveis 4/8/12/16/20, requisito por atributo permanente final, limiar de PV,
  estados vitais, início do turno da Ficha e primeiro/próximo no Encontro,
  persistência sem cura adicional e coexistência com Corpo de Aço.
- t-cx3-briga.mjs: 72 verificações de Derrubar/Empurrar após acerto desarmado
  real sem dano, Ação Livre, requisitos, dados/bônus/fontes, escolha da perícia,
  disputa separada, Sorte, empate, concentração, recusas e persistência.
- t-cx3-vigor.mjs: 56 verificações de Incitar Vigor na própria ficha e no alvo,
  custo/ação do Suporte, pilhas de multiclasse e Treino, dados/CON do alvo,
  estado vital, teto, recusas sem cobrança, descanso e persistência.
- t-cx3-voto.mjs: 30 verificações de Voto Malevolente, realização nativa e
  validação com lista acessível, requisitos, reação, limite, escopo/duração,
  Aptidões, idempotência, histórico e persistência na ficha.
- t-cx3-renovacao.mjs: 65 verificações de Renovação pelo Sangue com crítico
  e abate reais, um PE, teto, fontes, identidade, persistência, Base diferente
  em Afty, aliados, erro, dano zero, requisitos e escopo de remendo.
- t-cx3-escudo.mjs: 92 verificações de Técnicas Agressivas de Escudo, turno
  do ataque, gatilho mesmo errando, escudo equipado, Ação Bônus, disputa,
  Caído com empurrão normal, alternativa +4,5 m, dano normal, concentração,
  Sorte, identidade e persistência. Dano rolado opcional sem novo sorteio,
  elegibilidade de Infalível e exclusão de dano de manobra.
- t-cx3-fortuna.mjs: 128 verificações da Postura da Fortuna em Player/Afty,
  d20 individual, maior resultado, vantagem/desvantagem, extras, mínimo,
  crítico, limite nativo por rodada, uma tentativa por dado, recusas,
  salvamento, Sorte, Treino, Indomável, Imitação e requisitos do Ápice.
- t-cx3-sentinela.mjs: 92 verificações de oportunidade identificada,
  redução de Movimento, renovação sem acúmulo, fim do turno do alvo,
  reação a ataque real contra terceiro, saldo/repetição, requisito,
  preservação de Perceber, erro, dano zero, alvo, Sorte e salvamento.
- t-cx3-mobilidade.mjs: 82 verificações de Técnicas de Mobilidade,
  Reflexos nativos, requisito, ataque que errou, limite por rodada,
  proteção contra participante específico, recusa de oportunidade sem
  cobrança, confirmação, Sorte, releitura e decisão do fim do turno em
  curso. Usa o redutor real para turno próprio/terceiro, remoção, rodada
  forçada e encerramento de combate.
- t-cx3-imunidade-movimento.mjs: 150 verificações de Terra, Barreira e
  Terra do Ápice em Player/Afty. Escolhas, requisitos, segundo espaço,
  Imitação válida, Addon, fontes e sinal do Motor. Recusas de Chicote,
  Concussão, Briga Empurrar, Escudo e críticos de Bastão/Haste, sem novo
  custo, dano, condição ou teste de concentração. Revalida disputa salva,
  conserva Derrubar e encerra posturas ao cair ou sofrer incapacitação,
  inclusive em sessão antiga e sem restaurar ao retirar a condição.
- t-cx3-posturas.mjs: 200 verificações de entrada/troca das posturas próprias,
  Mestre, Preparação Rápida, ação/uso/prazo nativos, Ativar/Ajustar G2 sem
  cobrança dupla, contagem de prazo na tela, recusas, Addon, Imitação,
  cancelamento por Empurrar, queda/incapacitação e persistência.
- t-cx3-sintonizacao.mjs: 80 verificações de cura aplicada a aliado, valor
  anterior ao teto, segunda cura em outro destinatário ou no próprio
  Suporte, 3 PE sem outra ação, contexto de turno, recibo, recusa sem custo,
  ausência de cascata e persistência.
- t-cx3-redirecionadora.mjs: 244 verificações de Aura Redirecionadora,
  arco/pistola/azagaia, aquisição válida, custo e política manual, ausência
  de outra ação, falha confirmada, desastre e sequência A/B, camuflagem,
  outro alvo em 6 m, crítico/dano nativo, mesmo projétil com munição única,
  emperramento preservado, turno global, recusas e persistência.
- t-cx3-aura-drenadora.mjs: 30 verificações de transição vital real, ataques,
  Dragão e Escudo, acumulação, supressão e persistência.
- t-cx3-devastacao.mjs: 28 verificações de acerto por alvo, teto, RD,
  troca, identidade de postura e persistência.
- t-cx3-tempestade.mjs: 28 verificações de acerto, Fortitude,
  Sorte, condição Caído, recusas e persistência.
- t-cx3-medicina.mjs: 63 verificações de quota, seleção por dado,
  aplicação única, teto, Sintonização, descarte, persistência e Fluxo.
- t-cx3-concentrar-aura.mjs: 30 verificações de Ação Livre, passivas
  elegíveis, dano Energético separado, recarga e bancada manual.
- t-cx3-provocar.mjs: 64 verificações de alcance, disputa, Sorte, ação
  livre, quota, modos de ataque, obrigação visível e prazo por emissor.
- t-cx3-pular.mjs: 70 verificações de faixas, ação, Sorte, queda, Estímulo,
  salto livre e ajuste de Saltador no primeiro ataque contra o alvo.
- t-cx3-cura-grupo.mjs: 52 verificações de custo único, alcance, teto de PER,
  rolagem, parcelas, Herança, persistência e aplicação conjunta.
- t-cx3-dragao.mjs: 95 verificações de recibo de ataque, Fortitude,
  múltiplos inimigos, dano tipado, escolha prospectiva de reação,
  Imitação, Ápice e persistência.
- t-cx3-lua.mjs: 92 verificações de Andar/Desengajar como ações livres,
  fontes, identidades, limites/recuperação nativos, recusa sem cobrança,
  proteção/prazo de oportunidade, persistência, Mestre, Imitação e Ápice.
- t-cx3-reacao-ataque.mjs: 82 verificações da janela prospectiva, Aparar
  Ataque, Lua, Cobrir-se, Raio Negro misto, recusa, idempotência,
  concentração e persistência.
- t-cx3-expandir-aura.mjs: 54 verificações de acesso, ação livre,
  pagamento, alcance, manutenção e interação com Concentrar Aura.
- t-cx3-absorcao-elemental.mjs: 95 verificações de dano elemental,
  reação, carga, descarte pela declaração nativa e grupo tipado derivado.
- t-cx3-antidominio-numeros.mjs: 24 verificações de cálculos de Punho
  Divergente, Anular Técnica, Revestimento de Domínio e Pétala.
- t-cx3-treino-resistencia.mjs: 57 verificações do cliente isolado
  do teste de morte de CL2 com a primeira falha da cena ignorada.
- t-cx3-cortes.mjs: 90 verificações de acerto/dano cortante real, redução
  opcional, limite por turno em curso, prazo do emissor, não acumulação
  entre origens, persistência, PV temporário, RD, dano misto, arremesso,
  reação fora do turno, Terra, Sentinela, remoção e fim do combate.
- t-cx3-acao-agil.mjs: 169 verificações de Lutador/Restringido, Andar,
  Desengajar e Esconder, 2 PE/Estamina sem consumir ações normais, cadência
  nativa distinta, identidade comum para Habilidades iguais, mudança da
  origem da concessão, Furtividade/Sorte, portão vital, oportunidade
  recusada antes de reação e ao confirmar, prazo e persistência.

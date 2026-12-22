# A FAZER — pendências do repositório

Arquivo ÚNICO de coisas a fazer. Vale para o Grimório 2.5.2, para o Afty e para o que for geral.

## VTT, T-01: decisões do autor para incorporar ao plano (2026-12-08)

### Decisões confirmadas

- **D-01:** Chebyshev por padrão, com Alternada e Euclidiana disponíveis nas configurações da mesa.
- **D-04:** Supabase Pro para os serviços do projeto e Cloudflare R2 para mapas e tokens. O autor paga os serviços. Todos os usuários têm a mesma cota de 40 MB por Sala, sem planos de usuário. Converter as imagens para WebP para economizar armazenamento e transferência. Outras otimizações serão decididas quando necessárias. Revisar o caminho de mídia da Sala, a autorização de acesso no modo Estrito, a cota, a fila de apagamento, a recuperação e os testes de Storage da T-29, que hoje foram escritos para o Supabase Storage.
- **D-06:** espectador vê a visão conjunta do grupo por cena e piso.
- **D-07:** T-08 mede Canvas 2D e PixiJS desde o começo com as mesmas cenas, operações e aparelhos. Se ambos passarem, entregar os dois. O modo Automático usa PixiJS quando a aceleração gráfica estiver disponível e Canvas 2D como alternativa. As configurações avançadas permitem escolher o renderizador manualmente.
- **D-08:** Revelar ao Ser Visto nasce em Sugerir.
- **D-09:** a estreia inclui extensões declarativas e extensões da comunidade que executam código isolado. Revisar T-47 e o portão T-61 para incluir o ambiente isolado, as permissões da API de extensões e os testes de acesso a dados privados e de revogação ao desativar.
- **D-10:** uma cena pode ser usada em mais de um Encontro. Revisar propriedade, referências, edição e exclusão de uma cena usada por vários Encontros.
- **D-11 e D-12:** arrasto ao vivo desligado por padrão. Criatura Oculta delegada aparece só aos Mestres e ao delegado. Mover dá visão e movimento. Mover e Agir também dá os PV no mapa e uso da ficha enquanto a delegação valer.
- **D-13:** movimento Livre fora da luta e Só na Vez durante a luta.
- **D-14:** aplicar as recomendações de DR-02 a DR-09 e de DR-11 a DR-16. Em **DR-10**, a grade do VTT é quadrada, com Médio em 1 quadrado, Grande em 4 e Enorme em 9, seguindo a progressão de tamanhos. Retirar a pegada hexagonal do plano e rever as referências a essa grade.
- **DR-10, Colossal (2026-12-09, na T-13):** o Colossal ocupa 6 por 6 quadrados, pelos 9 m do livro (p.297), no tamanho automático e no Tamanho Manual.
- **DR-17:** Cobertura Total em área segue resolvida manualmente na estreia. O Mestre acompanha o dano à estrutura em mesa.
- **DR-18:** usar tabela explícita de equivalências de tipos de dano entre motores. Quando não houver par, exibir Tipo Sem Equivalente e deixar o dano manual.
- **D-15 e D-16:** jogador pode criar as próprias notas, visíveis ao público autorizado que tem área no piso. Blocos do mapa com 512 px.
- **D-17:** cada jogador tem visão individual por padrão. O Mestre pode ligar Visão Compartilhada e criar objetos de visão compartilhados entre todos os jogadores, como fontes de iluminação. Na C-04, `visaoCompartilhada` e `escondida` nascem desligadas. Uma luz percebida chega mesmo com o portador oculto, sem identificá-lo. Esconder a própria luz interrompe iluminação, visão e entrega.
- **D-18:** delegação nasce em Mover e Agir, até o fim do Encontro, só para jogador ativo.
- **T-03:** Limitar ao Deslocamento nasce Desligado. Campos desconhecidos são preservados nos dados pessoais e filtrados pelo contrato nas fronteiras ou em dados de terceiros. `__proto__` é descartado sempre.
- **T-37:** Alvos pelo Mapa nasce Automático e passa a Sugerir durante a pausa. Revelar ao Ser Visto guarda o modo em `visao.revelarAoSerVisto`. Sempre Perguntar Aqui sobre uma mesa Desligada dá Sugerir durante a pausa. O critério de aceite deve impedir apenas a subida para Automático durante a pausa. Buffs em Aliados fica com T-40. A T-19 importa `automacao/itens.js` e cada tarefa de item acrescenta um import explícito nesse arquivo.
- **Confirmações técnicas:** manter os tetos e as unidades de T-03 para validar com as tarefas donas. Registrar os campos, identificadores e desvios de implementação na revisão do plano. T-04 e T-10 recusam gravar chaves e cenas de versão futura. RP-2 fica com o Import Data nativo do Foundry.
- **T-31 (2026-12-14):** com dois Mestres na Sala, os dois aparelhos tratam sozinhos os sinais do jogador (o banco aceita um só). A ficha do personagem do Mestre editada durante a Sala sobe sozinha para o banco. O `BUILD_DA_SALA` (`p_build`) sobe à mão na tarefa que mudar o formato do lance ou do documento, e o autor sobe `versao_minima_cliente` quando quiser barrar abas velhas. O desempate da iniciativa no redutor passa a ser o do banco (`compararComoC`).
- **T-17 e T-54 (Onda 7, 20/12):** manter a visão exata. Percepção às Cegas e Visão no Escuro respeitam paredes. Escuridão mágica fica Total, com opção do Mestre para Visão no Escuro reduzir para Leve. Uma parede bloqueia o olhar que começa sobre o traço. Sentido Sísmico marca só a posição. A memória separa Encontro, participante, cena e piso. No V1, referência e aberto claro têm metas de P95 de 8 ms por token e 30 ms de ida e volta de oito. No aberto escuro vale só a primeira. O autor aceitou para a estreia a projeção de oito vistas mesmo acima de 30 ms nos mapas abertos. [Medições e contrato da T-55](vtt-etapa-6.md#onda-7).
- **T-26 (2026-12-15):** na exportação UVTT, porta secreta vira parede, Terreno e parede Invisível saem, luz apagada ou presa a token sai, a penumbra define o alcance, JPEG vira WebP ou PNG acima do limite de WebP e a chave de formato original é preservada.
- **T-39 (2026-12-15):** qualquer quadrado atingido inclui a criatura na seleção do gabarito.
- **T-58 (2026-12-15):** modo estrito sob demanda por `VTT_MIGRACAO_ESTRITO=1`.
- **T-66 (2026-12-15):** a Versão para Jogadores basta na recuperação. Se fechar por inatividade, cada jogador encerra o combate na própria ficha.

## VTT, T-03: escolhas dos contratos para confirmar (2026-12-07)

Os contratos C-01 a C-21 moram em `src/systems/afty/encontros/vtt/contrato-*.js` (assert `t-vtt-contrato`). Onde o plano
v1.2 não fixava um valor, T-03 escolheu um e o escreveu no cabeçalho do módulo. Trocar qualquer um muda o contrato e o
assert juntos.

### Tetos novos que o plano não dava
**Onde:** `contrato-chave.js` (`CAMINHO_MAX` 64, `ID_MAX` 128, `OPID_MAX` 512) e `contrato-macro.js` (`PASSOS_MAX` 64, `TEXTO_MAX` 500, `FORMULA_MAX` 200, id de macro até 64)
**Situação:** escolhidos para 50 movimentos no teto caberem folgados nos 200.000 caracteres da chave (o assert prova) e para o nome da chave ficar abaixo dos 300 de `chaves_nome`. Caminho acima do teto é recusado inteiro.
**Precisa:** T-14 confirmar ao implementar (simplifica o caminho antes de gravar). A T-46 confirmou os tetos da macro em 2026-12-21: a execução de 60 passos do `t-vtt-macro-execucoes` cabe, e o id de passo mais longo fica em 599 dos 600 do SQL.
**Anotado:** 2026-12-07, T-03

### Campos que T-03 acrescentou à forma da seção 4.4
**Onde:** `contrato-chave.js`, `contrato-cena.js` e `contrato-vista.js`
**Situação:** `trilha` na chave do VTT (a C-09 não tinha onde morar, e nada do VTT entra no Encontro), `piso` no desenho e na nota e `texto` no desenho (projeção por piso e ferramenta Texto), os campos de luz `escondida` e `visaoCompartilhada`, a forma da névoa manual (`{ ligada, passos }`), `paredes` nos elementos da vista e `epoca` em cada item do lote de vistas (que `gravar_vistas` confere).
**Precisa:** o plano ganhar esses campos na próxima revisão, ou as tarefas donas (T-10, T-14, T-28, T-54) pedirem outra forma.
**Anotado:** 2026-12-07, T-03

### Id do evento, da execução e do passo de macro
**Onde:** `contrato-macro.js`, cabeçalho
**Situação:** evento `<opId>:<tipo>:<posicao>` (posição a partir de zero, então o `with ordinality` do SQL subtrai 1), execução `<origem>#<macroId>@<versao>` e passo `<execucao>:<passo>`, mais `:<alvo>` no passo por alvo. Isso refina a seção 3.10, em que o evento canônico era só o `opId`.
**Precisa:** T-28 usar a mesma regra (o assert prova o lado do JavaScript), e o plano ganhar a regra na próxima revisão. A T-46 já usa (2026-12-21), inclusive no evento do aparelho (`ev_<n>:<tipo>:<posicao>`).
**Anotado:** 2026-12-07, T-03

### Gravar por cima de versão mais nova
**Onde:** `versaoFutura` em `contrato-chave.js` e `contrato-cena.js`
**Situação:** o normalizador devolve a chave ou a cena de versão mais nova como veio, sem tocar.
**Precisa:** T-04 e T-10 recusarem a gravação quando `versaoFutura` for verdadeiro, em vez de gravar por cima.
**Anotado:** 2026-12-07, T-03

## VTT, T-28: o que o SQL do modelo 2 deixou para as tarefas vizinhas (2026-12-08)

O bloco do modelo 2 mora no fim de `supabase/salas.sql` (prova `supabase/prova-vtt-pglite.mjs`). Com os interruptores
no padrão nada muda para quem usa a Sala hoje. Em 09/12/2026, o arquivo inteiro rodou duas vezes
no projeto `fichafm`, com `modelo_maximo_salas_novas = 1`, `vtt_mapa = false` e zero Salas modelo 2.
A política de tópicos com época foi confirmada. O portão T-29 ainda depende da prova do Realtime
com duas contas de teste. O aceite da mídia no R2 fica com T-33, conforme D-04.

### Fila de mídia sem quem a esvazie
**Onde:** `sala_interno.fila_apagar_midia` (sem chave estrangeira para `salas`)
**Situação:** a varredura enfileira a mídia da Sala abandonada no fim da janela de 14 dias.
**Precisa:** T-33 consumir a fila no servidor, confirmar a exclusão dos objetos no R2 e concluir as entradas da fila.
**Anotado:** 2026-12-08, T-28

### Desempate da ordem no cliente difere do banco
**Onde:** `ordenarPorIniciativa` em `src/systems/afty/encontros/afty-encontro.js` (usa `localeCompare` no id)
**Situação:** o banco ordena o lance por total, modificador e id em `collate "C"` (T-28). O espelho `ordemDoDocumento` de `src/nuvem/sala-projecao.js` (T-30) faz o mesmo, e o `localeCompare` ordena de outro jeito em maiúscula contra minúscula e em emoji.
**Precisa:** T-31 e T-35 usarem `ordemDoDocumento` (ou `compararComoC`) onde o cliente prevê a ordem que o banco vai gravar, para o desempate não divergir entre aparelho e servidor.
**Anotado:** 2026-12-09, T-30

### Prova antiga da Sala conta as tabelas publicadas
**Onde:** `supabase/prova-salas-pglite.mjs`, caso "tabelas publicadas"
**Situação:** a lista exata tinha as 8 tabelas do modelo 1 e agora a publicação tem também as 17 do modelo 2. É a única reprovação da prova antiga (350 de 351).
**Precisa:** o dono da prova antiga trocar a igualdade por "contém as 8".
**Anotado:** 2026-12-08, T-28

### O cliente ainda não fala o modelo 2
**Onde:** `src/nuvem/sala-*.js` e `encontros/vtt/`
**Situação:** `criar_sala` ganhou `p_modelo` e `entrar_na_sala` ganhou `p_build`. No modelo 2 as regras do Encontro vêm de `documento.regras` do lance, o jogador entra e sai por `trazer_personagem` e `retirar_personagem`, `gravar_estado` recusa com "Atualize a Página" e todo Broadcast com época sai por `public.emitir` (o cliente só assina).
**Precisa:** T-31 mandar esses campos e chamar essas RPCs.
**Anotado:** 2026-12-08, T-28

### Textos de recusa e assinaturas novas no contrato
**Onde:** `encontros/vtt/contrato-sala.js`
**Situação:** recusas novas no banco: Sala em Preparo, Luta em Andamento, Fora da Vez, Sala Sem Espaço, Já Delegado, Limite da Sala, Pedido Ausente e Pedido Respondido. `responder_movimento` devolve `desatualizado` com motivo em vez de recusar. A falta de mandato do projetor recusa com Sem Permissão.
**Precisa:** T-03 (ou quem cuidar do contrato) acrescentar os textos e as assinaturas, ou pedir outra forma ao T-28.
**Anotado:** 2026-12-08, T-28

### Id de parede e id de porta no mesmo bloco
**Onde:** `gravar_cena`, campo `paredes` e `portas` de cada bloco
**Situação:** o banco guarda o estado da porta pelo id dela e não confere se um id de parede repete um de porta.
**Precisa:** T-10 e T-32 gerarem ids que não se repetem entre parede e porta.
**Anotado:** 2026-12-08, T-28

### Cena acima de 1 MB e custo do emitir
**Onde:** `public.sala_cenas` e `public.emitir`
**Situação:** o postgres_changes não entrega linha acima de 1 MB, e cada `emitir` é uma escrita no banco mais um envio.
**Precisa:** T-31 reler a cena pela versão canônica quando o aviso não trouxer a linha, e T-59 medir o custo do emitir numa luta cheia.
**Anotado:** 2026-12-08, T-28

### Guia da Sala e privacidade
**Onde:** `docs/nuvem-supabase.md` e a página de privacidade
**Situação:** as tabelas, as RPCs, o bucket e a fila do modelo 2 não estão no guia.
**Precisa:** T-49 e T-50 escreverem quando o modelo 2 for liberado.
**Anotado:** 2026-12-08, T-28

## VTT, T-37: integração do catálogo de automação (2026-12-08)

O catálogo, os modos e a precedência moram em `src/systems/afty/encontros/vtt/automacao/catalogo.js`, e o registro dos
itens em `automacao/registro.js` (assert `t-vtt-automacao`). Nenhum item tem arquivo registrado ainda, então todos ficam
Desligado até T-17 e T-38 a T-42 entrarem.

- T-17 registra Revelar ao Ser Visto a partir do próprio arquivo.
- T-19 entrega a tela antes dos itens e importa só `automacao/itens.js`. T-17 e T-38 a T-42 acrescentam ao carregador o import explícito do próprio item, com a respectiva entrada no escopo da revisão de automação.
- A exceção por ação vale para os itens daquele uso. Alvos pelo Mapa, Reações e Revelar ficam fora dessa exceção. A revisão do plano precisa alinhar o texto do aceite da T-37 com a seção 2.9.

## VTT, T-63: guarda da nuvem para as chaves do VTT (2026-12-08)

A migração `supabase/migrations/20261208190132_guarda_chaves_vtt.sql` (prova `supabase/prova-chaves-pglite.mjs`) tira
`afty_vtt_v1:` e `afty_cena_v1:` da leitura, do apagamento e da gravação genéricos e põe as RPCs `gravar_chave_vtt`,
`apagar_chave_vtt` e `ler_chaves_vtt`. O caminho do cliente mora em `src/nuvem/nuvem-sync.js` e só faz tráfego com
`localStorage.dev_vtt`. A migração foi aplicada no projeto `fichafm` em 08/12/2026.

### Aceite da T-64
**Evidência:** o histórico do Supabase registra `20261208190132`, e as 18 linhas do `ROTEIRO T-64` retornaram `ok = true` no projeto `fichafm`. Uma consulta posterior confirmou zero chaves e zero lápides de teste. A prova local da T-63 passou nos 268 asserts.

### Apagar Encontro e Apagar Cena precisam do apagamento explícito
**Onde:** `globalThis.__fmNuvemVtt.apagar(chave)` (`apagarChaveVtt` em `nuvem-sync.js`)
**Situação:** o caminho do VTT só apaga na nuvem o que passou pela ponte. A chave que some do aparelho por outro caminho volta da nuvem na leitura seguinte.
**Precisa:** T-04, T-10 e T-58 chamarem `globalThis.__fmNuvemVtt?.apagar(chave)` ao apagar um Encontro ou uma Cena, com `localStorage.removeItem` quando a ponte faltar.
**Anotado:** 2026-12-08, T-63

### Tela dos avisos de conflito do VTT
**Onde:** `lerAvisosVtt()` e `estado.avisosVtt` em `nuvem-sync.js`
**Situação:** o caminho guarda os últimos 20 avisos com a chave (Mudou em Outro Aparelho, Apagada em Outro Aparelho) e nada os mostra.
**Precisa:** T-10, T-19 ou T-58 mostrarem o aviso com o ícone AlertTriangle junto do Encontro ou da Cena.
**Anotado:** 2026-12-08, T-63

### Tirar a chave de aparelho do caminho da nuvem
**Onde:** `vttNaNuvemLigada` em `nuvem-sync.js`
**Situação:** sem `localStorage.dev_vtt` as chaves do VTT ficam só no aparelho, porque a sincronia genérica deste build já as deixa de fora em qualquer caso.
**Precisa:** T-52 trocar a leitura de `dev_vtt` pela liberação, com a chave sob o T-51.
**Anotado:** 2026-12-08, T-63

### Remoção versionada de tokens na C-01
**Onde:** `fundirChaveVtt` em `nuvem-sync.js`
**Situação:** no Conflito da chave do VTT, o token dos dois lados fica com a `versao` maior (empate fica com a nuvem) e o token de um lado só fica. Um token tirado num aparelho e mantido no outro volta.
**Decisão:** a C-01 ganha um registro de remoções por token e versão. A remoção vence cópias iguais ou anteriores. Só uma recolocação deliberada com versão posterior pode restaurar o token.
**Precisa:** T-04 gravar a remoção explícita na C-01 e coordenar com o dono da fusão. T-58 prova a ida e volta em dois aparelhos, inclusive o conflito entre a remoção e a cópia antiga.
**Anotado:** 2026-12-08, T-63

### Recriar por cima da lápide
**Onde:** `gravar_chave_vtt`
**Situação:** depois da lápide, gravar com base menor ou igual à última versão volta Apagada, e só a última mais um recria. Nenhum caminho do cliente recria: a cena editada aqui e apagada noutro aparelho vira Cópia de Conflito com id novo.
**Precisa:** T-25 dar id novo ao que importa, e quem precisar recriar a mesma chave de propósito ler a versão da lápide em `ler_chaves_vtt`.
**Anotado:** 2026-12-08, T-63

### Casos das composições genéricas no t-nuvem
**Onde:** `asserts/t-nuvem.mjs`
**Situação:** `_mesclarGenerico` e `_planejarEnvioGenerico` tiram o VTT antes das funções puras, que seguem iguais (os casos do T-65 com `afty_vtt_v1:` como prefixo desconhecido continuam valendo). Só a prova PGlite cobre as composições.
**Precisa:** o dono do t-nuvem (T-65 ou o autor) acrescentar os casos das composições.
**Anotado:** 2026-12-08, T-63

### Lápide no guia da nuvem e na privacidade
**Onde:** `docs/nuvem-supabase.md` e a página de privacidade
**Situação:** `chaves_apagadas` guarda o nome da chave apagada, a versão e a hora, sem conteúdo, até a conta sair.
**Precisa:** T-49 e T-50 escreverem quando o VTT for liberado.
**Anotado:** 2026-12-08, T-63

### Diferenças da C-22 para a próxima revisão do plano
**Onde:** plano `PLANO-VTT-GRIMORIO-v1.2`, C-22
**Situação:** a lápide guarda a última versão viva e recriar pede essa mais um. O Conflito do apagar devolve o valor e a Gravada volta com `valor` nulo. `ler_chaves_vtt` pagina por bytes com `mais` e `cursor`. O gatilho descarta também o `service_role` e o `postgres` fora da RPC. As políticas novas são restritivas em vez de reescrever as do esquema. O estado do caminho mora em `nuvem_vtt_estado_v1`, fora da sincronia. O roteiro mora no fim da migração.
**Registro:** incorporadas à C-22 do plano v1.3. A remoção versionada foi aprovada na C-01 e segue para implementação e prova em T-04 e T-58.
**Anotado:** 2026-12-08, T-63

## VTT, T-04: o que a chave do VTT no gancho deixou para as tarefas vizinhas (2026-12-09)

O gancho do Encontro (`src/systems/afty/encontros/usar-encontro.js`, assert `t-vtt-preserva`) lê e grava
`afty_vtt_v1:<encontroId>` só pelo armazém, só com `dev_vtt`, e só por `gravarVttDoEncontro` (a ação `acoes.vtt(passo)`).
A metade de T-04 do item "Gravar por cima de versão mais nova" (seção T-03) está feita: a chave de versão futura é só
leitura (Mapa de Versão Mais Nova). Falta a metade de T-10, na cena.

### O campo `removidos` na C-01
**Onde:** `src/systems/afty/encontros/vtt/contrato-chave.js` (dono: T-03) e a C-01 do plano
**Situação:** a C-01 no código normaliza `removidos`, com versão inteira a partir de 1, `em` inteiro ou nulo e teto de 500. A mesma regra serve ao gancho e à fusão da nuvem.
**Precisa:** registrar o campo, o teto e a precedência por versão na próxima revisão do plano.
**Anotado:** 2026-12-09, T-04

### Os encaixes do gancho para o mapa e para a Sala
**Onde:** `acoes.vtt` e a opção `fonteVtt` de `useEncontro`, e `gravarVttDoEncontro`
**Situação:** ninguém mexe em `usar-encontro.js` depois de T-04 (seção 6.3). T-13 aplica as ações do VTT do redutor por
`acoes.vtt((chave, { encontro }) => proximaChave)`, que lê e grava no mesmo passo e poda o órfão. Na Sala, `fonteVtt` (`ler`,
`ouvir`, `gravar(passo, { encontro })`) troca o armazém pelo servidor, e sem ela o VTT fica desligado na Sala. O Finalizado e a
recuperação (T-31 e T-66) gravam a chave pronta por `gravarVttDoEncontro(id, () => chave)`, que não poda órfão.
**Precisa:** T-13, T-31, T-32 e T-66 usarem esses encaixes, ou pedirem outra forma ao autor antes de começar.
**Anotado:** 2026-12-09, T-04

## VTT, T-10: o que a loja de cenas deixou para as tarefas vizinhas (2026-12-09)

A loja mora em `encontros/vtt/cena-loja.js` (assert `t-vtt-cenas`): grava `afty_cena_v1:<id>` só pelo `localStorage` do
navegador (o gancho da nuvem a leva pela RPC, C-22), mede e recusa no teto de 1.200.000, edita com atraso de 300 ms e
deriva o índice no IndexedDB (loja `indice`), sem nunca o escrever no `localStorage`. A metade de T-10 do item "Gravar por
cima de versão mais nova" (seções T-03 e T-04) está feita: cena de versão mais nova ou ilegível é só leitura (Cena de
Versão Mais Nova, Cena Ilegível). Nenhuma tela a usa ainda.

### Ligar o recolhimento da mídia
**Onde:** `src/main.jsx`, ao lado de `limparOrfaos`
**Situação:** `recolherMidiaSemUso()` da loja grava as edições esperando e chama o `recolher` de T-09. Ninguém o chama, e o
`main.jsx` não é arquivo de T-10.
**Precisa:** o dono do `main.jsx` chamar `lojaDeCenasDoAparelho().recolherMidiaSemUso()` por `import()` dinâmico, depois do
`armazemPronto` e da leitura da nuvem (o mesmo `podeLimpar` da limpeza de órfãos). Sem `dev_vtt` ela não faz nada.
**Anotado:** 2026-12-09, T-10

### Chave da memória de exploração
**Onde:** loja `exploracao` de `grimorio_midia_v1` (T-17)
**Situação:** Apagar Cena leva as entradas da exploração da cena. Para isso a chave é `chaveDaExploracao(cenaId, pisoId)`, o
par em JSON (`["<cenaId>","<pisoId>"]`), que não confunde a cena `a` com a `a:b`.
**Precisa:** T-17 gravar a loja `exploracao` com essa chave (exportada por `cena-loja.js`), ou pedir outra forma e mudar
`ehExploracaoDaCena` junto. Sem isso a exploração de uma cena apagada fica órfã.
**Anotado:** 2026-12-09, T-10

### Apagar uma cena usada por vários Encontros
**Onde:** `usosDaCena(id)` e `apagar(id, { forcar })` da loja (D-10)
**Situação:** a loja lê as chaves `afty_vtt_v1:` do aparelho e recusa Apagar com Cena em Uso e a lista dos Encontros que citam
a cena (`cenaAtiva`, token ou avulso). Com `forcar` apaga, e a chave do Encontro não é tocada: o token fica com `cenaId` de uma
cena que não existe. Só vê os Encontros deste aparelho.
**Decidido:** o autor (2026-12-09) deixou como está: avisa Cena em Uso e oferece a opção de forçar a exclusão.
**Precisa:** T-19 desenhar o aviso com o ícone AlertTriangle, a lista dos Encontros e o botão que apaga com `forcar`. T-13 e T-14
tratarem `cenaId` inexistente como bandeja.
**Anotado:** 2026-12-09, T-10

### Avisos de conflito da cena na tela
**Onde:** `avisosDaCena(id)` da loja
**Situação:** devolve os avisos da nuvem pessoal (Mudou em Outro Aparelho, Apagada em Outro Aparelho) que citam a chave da cena,
pela ponte `__fmNuvemVtt.avisos`. A tela é de quem desenha a biblioteca.
**Precisa:** T-19 ou T-58 mostrarem o aviso junto da cena, com o ícone AlertTriangle, e `ultimoErro(id)` quando a gravação
com atraso for recusada depois de a edição ter voltado `ok`.
**Anotado:** 2026-12-09, T-10

### Escolhas da biblioteca para confirmar
**Onde:** `filtrarIndice` e `criar` em `cena-loja.js`
**Situação:** a cena sem lista (`grupo` nulo) aparece em todas as listas, para nunca sumir da biblioteca. Com Pisos quer dizer
mais de um piso. Cena nova nasce com um piso, Piso 1. Duplicar acrescenta (Cópia) ao nome. As quatro são escolha da tarefa, não do plano.
**Decidido:** o autor confirmou as quatro em 2026-12-09, sem mudar nada.
**Precisa:** o plano ganhar as quatro na próxima revisão, e T-19 desenhar a biblioteca assim.
**Anotado:** 2026-12-09, T-10

### Ligar a loja ao gravarLote e o passo que não muda a cena
**Onde:** `gravarLote` de T-59 (T-20, T-23, T-24, T-25) e as ferramentas de T-15 a T-18
**Situação:** o `deposito` do lote é `{ lerCena: loja.lerCena, gravarCena: loja.gravarCena, apagarCena: (id) => loja.apagar(id) }`
(o assert prova a ida e o desfazer byte a byte). O passo de `editar(id, passo)` recebe a cena e devolve a próxima, sem mudar a
recebida, que é a mesma que a tela está lendo. Parede e porta devem sair de `novoId` da loja, para os ids nunca repetirem (item de T-28).
**Precisa:** quem ligar usar essas formas.
**Anotado:** 2026-12-09, T-10

### Teto de 40 MB de cenas por conta (para testar)
**Onde:** `cena-loja.js` (`TETO_DA_CONTA`, `AVISO_DA_CONTA`, `usoDaConta`)
**Situação:** decisão do autor de 2026-12-09, com o Supabase Pro e a Cloudflare: o teto passou de 20 MB para 40 MB (40.000.000
caracteres somados de todas as cenas do aparelho), com aviso a partir de 32.000.000. A loja recusa a gravação que FAZ a cena
crescer e ultrapassa o teto (Biblioteca no Limite), e deixa passar encolher, editar sem crescer e apagar mesmo com a conta cheia.
`usoDaConta()` devolve `{ caracteres, teto, estado, aviso }`, e a gravação devolve `conta` quando já está no aviso.
**Precisa:** a tela da biblioteca (T-19 ou T-58) mostrar o uso e o aviso, e testar de verdade com cenas pesadas. Se 40 MB não bastar
ou pesar na nuvem, só mudar a constante. O plano (seções 4.2, 4.10 e a tabela de riscos) ainda diz 20 MB e ganha 40 MB na próxima revisão.
**Anotado:** 2026-12-09, T-10

### Mapas Indisponíveis na tela
**Onde:** `gravarVttDoEncontro` e `apagarVttDoEncontro` em `usar-encontro.js` (T-04), aviso `AVISOS_VTT_DO_ENCONTRO.ARMAZEM`
**Situação:** feito em 2026-12-09 por decisão do autor: com o aparelho migrado e o armazém fora do ar, o mapa do Encontro não
grava nem apaga (mesma regra da nuvem e da loja de cenas), e responde Mapas Indisponíveis. Assert em `t-vtt-preserva`. A leitura
do mapa não foi mexida.
**Precisa:** T-19 mostrar o aviso Mapas Indisponíveis (e Cenas Indisponíveis, da loja) com o ícone AlertTriangle, e dizer que
recarregar a página resolve.
**Anotado:** 2026-12-09, T-10

### Registrar a T-10 em docs/afty-status.md
**Onde:** `docs/afty-status.md` (log de sessões)
**Situação:** o arquivo não estava entre os que a T-10 podia editar, então a entrada não foi escrita. Conteúdo para ela: loja de
cenas `cena-loja.js` (assert `t-vtt-cenas`), índice derivado no IndexedDB, edição com atraso de 300 ms (espera máxima de 2 s),
teto da cena de 1.200.000 e aviso em 1.000.000, teto da conta de 40 MB com aviso em 32 MB, conferência do armazém no mapa do
Encontro. Portão da T-62: o commit 4408a46 está em origin/main, mas toca 4 arquivos, não só o `armazem.js`. Portão da T-64:
aceita pelo autor em 2026-12-09.
**Precisa:** quem for o dono do log acrescentar a entrada e apagar este item.
**Anotado:** 2026-12-09, T-10

## VTT, T-06: o que o espaço do motor não sabe dizer (2026-12-08)

O `espacoDe` (C-08) mora em `encontros/motores/` (assert `t-vtt-espaco`). Quem consome usa `espacoDoCombatente`, de
`motores/index.js`, que também atende o marcador sem Vida. O que o motor não sabe volta nulo e o item fica Manual.

### Sentidos e escalada sem número
**Onde:** `sentidosM` e `deslocamentoM.escalada`
**Situação:** só o Vislumbre Celeste dá alcance (Percepção às Cegas). A anatomia Olhos Sombrios dá Visão no Escuro sem metros, a Característica Sentido às Cegas da 2.5.2 também, e nenhum motor tem Sentido Sísmico ou deslocamento de escalada. Tudo isso volta nulo.
**Precisa:** o autor dizer se algum desses tem um alcance fixo de mesa. Sem isso, T-17 trata como Manual.
**Anotado:** 2026-12-08, T-06

### Voo da criatura da 2.5.2
**Onde:** `espaco252`, no fim de `motores/m252-vital.js`
**Situação:** o voo só sai com a Característica Deslocamento Aéreo, igual ao deslocamento ao vivo. Sem ela é nulo (um voo por Feitiço ou texto livre não aparece). Com a condição Caído é zero, com ou sem a Característica.
**Decisão do autor (2026-12-08):** Caído dá voo zero na 2.5.2, como no Afty. Implementado em T-06.
**Precisa:** T-14 tratar o voo nulo como Manual.
**Anotado:** 2026-12-08, T-06

## VTT, T-40: o que a automação de ataque, dano e custos deixou em aberto (2026-12-09)

Os oito itens (ataque, crítico, TR, dano por tipo, tipo entre motores, dano e cura, custos de PE e buffs em aliados) moram em `src/systems/afty/encontros/vtt/automacao/ataque.js` e entram pelo carregador `itens.js`. O adaptador que aplica o passo pelos verbos de cada motor é o `operarPassoDeAutomacao` de `encontros/operacoes.js` (assert `t-vtt-ataque`). Ataque, crítico e TR da 2.5.2 saíram do `semVerboEm` do catálogo, e Buffs em Aliados ganhou a dona T-40 (a linha da T-37 acima que pedia isso já pode sair).

### A C-19 não tem onde dizer se acertou
**Onde:** `vtt/contrato-automacao.js` (C-19, de T-03) e `ataque.js`
**Situação:** o passo não tem campo de acerto, erro, desastre nem do resultado do TR. O item os devolve em `avisos` (Acertou, Errou, Desastre, Sucesso no TR, Falha no TR), que o registro repassa, mas o normalizador da C-19 não os guarda no passo.
**Precisa:** a próxima revisão do plano decidir se a C-19 ganha `resultado.acertou` e `resultado.tr`, e T-19 ler os avisos enquanto isso.
**Anotado:** 2026-12-09, T-40

### Buffs em Aliados por pedido medem na hora do pedido
**Onde:** `operarEfeitosEmAliado` em `encontros/operacoes.js`
**Situação:** o efeito em aliado sai como operação genérica (`sessao`). Quando o autor não tem autoridade direta e o Encontro não aceita sozinho, o pedido guarda o delta medido NA HORA do pedido, e o aceite confere contra ele. O pedido em aliado da Ficha (`medirPedidoEmAliado`) mede no aceite.
**Precisa:** T-46 ou T-55 trocar pelo pedido em aliado (`efeitosAlvo` na entrada) se o aliado puder mudar entre o pedido e o aceite.
**Anotado:** 2026-12-09, T-40

## VTT, T-08: o que o benchmark do mapa deixou em aberto (2026-12-08)

Protótipo, roteiro e números em `prototipos/vtt-render/` (`LEIA.md` e `RELATORIO.md`). No computador de referência o
Canvas 2D e o PixiJS passam. O repasse para T-11 (os dois, Automático e escolha manual) é provisório até o Android.

Em 2026-12-08 o autor liberou começar a T-11 com o repasse provisório da T-08. O Android segue por medir.

### Medir no Android intermediário
**Onde:** `prototipos/vtt-render/LEIA.md`, seção No Android
**Situação:** não há aparelho nem `adb` na máquina do agente. Só há o celular emulado, que usa a GPU do computador e não mede o Worker.
**Precisa:** o autor rodar o roteiro num Android intermediário (pelo cabo com `--cdp`, que mede tudo menos a memória, ou pela rede com Medir Tudo), anotar o PSS do `adb shell dumpsys meminfo` e mandar o JSON. Sem isso o critério de T-08 está cumprido só no computador, e a saída da etapa V1 (benchmark aprovado) não fecha.
**Anotado:** 2026-12-08, T-08

### Teto de 400 MB no celular
**Onde:** seção 4.1 do plano, `RELATORIO.md`, seção Memória
**Situação:** no Chrome do Windows a aba fica abaixo de 400 MB, e a aba mais o que a mesa põe no processo da GPU fica em 484 a 533 MB na Versão para Jogadores e em 661 a 684 MB com a imagem inteira.
**Precisa:** o aparelho decidir. Se estourar, T-11 baixa o orçamento de blocos, a resolução da tela ou os dois, e mede de novo. E T-11 confirma que o celular fora da Sala também usa a Versão para Jogadores.
**Anotado:** 2026-12-08, T-08

### PixiJS como dependência do site
**Onde:** `package.json`, pelo dono T-11
**Situação:** o protótipo usa o `pixi.js` 8.23.0 instalado fora do repositório. No site são uns 147 KB comprimidos a mais para quem o usa.
**Precisa:** T-11 acrescentar a dependência, carregada só por `import()`, com `t-app-entradas` verde. Decidir se o contexto perdido volta ao PixiJS ou fica no Canvas 2D até recarregar.
**Anotado:** 2026-12-08, T-08

### Canvas 2D sem aceleração fica abaixo de 55 quadros
**Onde:** `desenhista-canvas.js` do protótipo
**Situação:** com a GPU desligada, 31 a 38 quadros por segundo em 1920 x 1080, com 14 a 21 ms de desenho por quadro.
**Precisa:** T-11 avaliar luz e névoa em resolução menor (ou DPR 1) quando a sonda não achar aceleração. Não foi testado.
**Anotado:** 2026-12-08, T-08

## VTT, T-11: o que o renderizador e a moldura deixaram em aberto (2026-12-08)

Código em `src/systems/afty/encontros/vtt/telas/` e `ferramentas/`, atrás da chave de aparelho `dev_vtt`. Medido só no computador, numa bancada fora do repositório com a cena de referência da T-08 (visão
calculada uma vez): PixiJS e Canvas 2D a 60 quadros em 1920 x 1080. Os dois pintam todos os anéis e a medição com 101 anéis não mudou.

### PixiJS no que o app guarda no celular
**Onde:** `src/celular/sw-regras.js`, `FORA_DO_APP`
**Situação:** quando uma tela do app alcançar o mapa, os pedaços do PixiJS (cerca de 560 KB, 167 KB comprimidos) entram no precache do service worker. Hoje não entram, porque nada importa o mapa.
**Precisa:** T-19 decidir se ficam fora do precache ou se o app os guarda para o mapa abrir sem internet.
**Anotado:** 2026-12-08, T-11

### Canvas 2D sem aceleração ainda abaixo de 55 quadros
**Onde:** `telas/desenho-comum.js`, `ESCALA_DA_VISAO_ECONOMICA`
**Situação:** sem aceleração a luz e a névoa saem em um quarto da resolução, e a medida deu 45 a 47 quadros em 1920 x 1080 com a GPU desligada, já em densidade 1. A bancada não é a mesma da T-08 (31 a 38), então os números não se comparam direto.
**Precisa:** o autor ou a T-44 dizer se basta. Subir daqui pede desenhar menos coisa durante o arrasto.
**Anotado:** 2026-12-08, T-11

### Placa de vídeo perdida fica no Canvas 2D até recarregar
**Onde:** `telas/selecao.js`
**Situação:** depois de um contexto perdido o mapa segue no Canvas 2D e avisa, mesmo com a preferência em PixiJS, até a página recarregar.
**Precisa:** T-44 manter ou tentar o PixiJS de novo.
**Anotado:** 2026-12-08, T-11

### Formatos que a T-11 fixou para as vizinhas
**Onde:** `telas/mapas.js`, `telas/blocos.js` e o cabeçalho de `telas/desenho-comum.js`
**Situação:** o contrato não dizia o nome do bloco, o manifesto nem o centro da rotação. Ficou: bloco `n{nível}_{coluna}_{linha}`, manifesto `{lado, largura, altura, niveis}`, `x` e `y` no canto superior esquerdo antes de girar e rotação em graus em volta do centro. A forma da visão, dos tokens e da régua está escrita no cabeçalho.
**Precisa:** T-09, T-10, T-18 e T-20 gravarem nesse formato, e T-17 entregar a visão nele (ou mudar os dois lados juntos).
**Anotado:** 2026-12-08, T-11

### Cores dos tipos de parede são fixas
**Onde:** `telas/primitivas.js`, `CORES_DE_PAREDE`
**Situação:** parede, porta, janela e as outras não seguem o tema, porque token novo mora em `ficha.css` e `ficha-tema.js`, fora dos arquivos da tarefa.
**Precisa:** quem cuidar do tema do mapa (D-31) decidir se viram `--afty-*`.
**Anotado:** 2026-12-08, T-11

### Toque no celular de verdade
**Onde:** `telas/usar-gestos.js`
**Situação:** pinça, arrasto e toque longo passaram só no celular emulado. Somar à seleção pede Shift ou Ctrl, então no toque não há seleção múltipla.
**Precisa:** o autor passar os gestos num aparelho junto com a medida da T-08, e a T-44 decidir a seleção múltipla por toque.
**Anotado:** 2026-12-08, T-11

## VTT, T-43: o que o leiaute por faixa deixou para as tarefas vizinhas (2026-12-09)

O leiaute mora em `telas/MolduraDoMapa.jsx` e `telas/vtt.css`, atrás de `dev_vtt`, e nenhuma tela do app monta o mapa
ainda. Conferido numa bancada fora do repositório (a moldura com painéis e ferramentas de mentira), Playwright em
1280, 900 e 375 px: 71 casos verdes. O `soNoComputador` segue o ponteiro de dedo (`pointer: coarse`), decisão do autor em 2026-12-09.

### Ordem, Ficha e Registro ainda não são painéis
**Onde:** `encontros/telas/LutaDoMestre.jsx` (`ColunaOrdem`, `PainelDoEscolhido`, `ColunaRegistro`, que não são exportados) e `telas/paineis.js`
**Situação:** a moldura já hospeda o painel da direita com abas (qualquer painel do lado direito vira aba, e as Configurações são a última), na folha inferior no celular. `LutaDoMestre.jsx` é de T-19 (seção 6.3), então T-43 não o editou nem registrou painel nenhum.
**Precisa:** T-19 exportar os três, registrá-los em `paineis.js` com os ids `ordem`, `ficha` e `registro` (ordem 10, 20 e 30, papéis conforme o plano) e levar o Encontro (`encontro`, `derivado`, `acoes`, `mundo`) pelo `contexto` da moldura, porque o painel só recebe `{ cena, piso, papel, camera, contexto, formas, fechar }`.
**Anotado:** 2026-12-09, T-43

### Propriedades novas da moldura que T-19 liga
**Onde:** `MolduraDoMapa.jsx`
**Situação:** `rodada` e `vezNome` (a barra mostra Rodada e Vez de), `pausa` (`{ ativa, aoAlternar, indisponivel }`, o Pausar Automação, e T-37 a T-42 fornecem o estado), `acoesDaSala` (o botão da Sala, um elemento ou uma função de `comNome`, e na folha do celular só a função mostra o nome do botão) e `faixaDaLuta` (a `FaixaDaLuta` da Sala, um elemento, que só aparece na faixa estreita e dispensa a ação principal da barra). Chegam como propriedade para a moldura não importar a faixa e o CSS dela.
**Precisa:** T-19 e T-35 passarem essas propriedades. T-19 também decide Criar Cena e Importar Mapa no cabeçalho do Mestre sem cena.
**Anotado:** 2026-12-09, T-43

### Não conferido na bancada
**Onde:** `telas/MolduraDoMapa.jsx`
**Situação:** o Voltar do aparelho (ordem folha, painel, tela, norma D-86) só foi conferido pelo Esc, porque a bancada não tem a pilha de telas do app. Num celular de verdade a faixa e os toques de 44 px também seguem por conferir.
**Precisa:** o roteiro do projeto real, depois que T-19 montar o mapa.
**Anotado:** 2026-12-09, T-43

## VTT, T-59: o que a guarda de importação deixou para as tarefas vizinhas (2026-12-08)

A guarda (C-20) mora em `encontros/vtt/importar/limites.js` (assert `t-vtt-limites`), e o cabeçalho dela traz a ordem
das chamadas. Nenhuma tela a usa ainda. As unidades e os 200 MP do lote que T-03 deixou para confirmar ficaram como
estavam: com uma imagem por vez, três mapas no teto em seguida deram o mesmo pico de um só.

### Desenhar o mapa inteiro triplica o pico de memória
**Onde:** o `usar` de `comImagemDecodificada` (hoje `cortar` em `vtt/midia.js`)
**Situação:** no Chrome sem janela, num mapa de 8192 x 8192, decodificar subiu a aba em uns 290 MB, e recortar blocos de 1024 ou 2048 ficou entre 270 e 300 MB. Desenhar o original inteiro, mesmo reduzido para 320 px, levou a 770 MB. Um UVTT de 44 MB importado assim chegou a 940 MB, e um pacote de 132 MB descomprimidos a 1.130 MB. Os 400 MB da seção 4.1 são o teto do Android, e a importação é do computador.
**Precisa:** T-09 e T-33 montarem os níveis reduzidos, a miniatura e a cópia a partir de recortes ou dos blocos já cortados, nunca do original inteiro, e medirem com janela e placa de vídeo.
**Anotado:** 2026-12-08, T-59

### O depósito que `gravarLote` espera
**Onde:** `gravarLote` em `importar/limites.js`
**Situação:** `temMidia`, `gravarMidia`, `apagarMidia`, `lerCena`, `gravarCena` e `apagarCena` entram por parâmetro, para a guarda não depender de T-09 nem de T-10. Ao desfazer, a cena nova sai por `apagarCena`.
**Precisa:** T-20, T-23, T-24 e T-25 ligarem os seis. No depósito de T-09, `temMidia` é `tem`, `gravarMidia` é `guardar` (a resposta com `criadas` ou `ok: false` já é lida) e `apagarMidia` é `recolher({ apenas: [sha256], carenciaMs: 0 })`. `gravarCena` e `apagarCena` vão pela loja de T-10, no caminho da guarda da nuvem (C-22).
**Anotado:** 2026-12-08, T-59

### O que o leitor do pacote ainda confere
**Onde:** `encontros/vtt/pacote.js`
**Situação:** o `abrirJson` entrega o pacote com um marcador de oito dígitos no lugar dos bytes de cada mídia, que passa pelo `lerPacote`. A guarda não calcula SHA-256, e o `lerPacote` descarta calado a cena que o normalizador recusa.
**Precisa:** T-25 recalcular o SHA-256 de cada mídia, conferir largura e altura declaradas com `conferirDadosCriticos` e recusar o pacote quando uma cena sumir, antes do `gravarLote`.
**Anotado:** 2026-12-08, T-59

### Orientação do EXIF fora do Chrome
**Onde:** `lerCabecalho`
**Situação:** o giro do EXIF vale no JPEG e no eXIf do PNG antes dos pixels, e não no WEBP, medido só no Chrome. Outro navegador que gire diferente faria a fila recusar a imagem com Dimensão Não Confere.
**Precisa:** T-24 abrir os mesmos casos no Firefox, e no Safari se houver um.
**Anotado:** 2026-12-08, T-59

### Aviso novo na tabela de C-20
**Onde:** `AVISOS_IMPORTACAO` em `contrato-limites.js`
**Situação:** o plano não tinha aviso para arquivo ilegível (JSON quebrado, gzip inválido). Entrou Arquivo Inválido, e Versão Não Suportada ficou só para versão ausente ou de cena mais nova (decisão do autor, 2026-12-09).
**Precisa:** a próxima revisão do plano acrescentar o aviso à lista de C-20.
**Anotado:** 2026-12-09, T-59

## VTT, T-09: o que o depósito de mídia deixou para as tarefas vizinhas (2026-12-08)

O depósito (`grimorio_midia_v1`, C-07) mora em `encontros/vtt/midia.js` (assert `t-vtt-midia`), e o cabeçalho dele traz o
formato das chaves. Nenhuma tela o usa ainda.

### WEBP só nas cópias derivadas
**Onde:** `guardar` e `cortar` em `midia.js`
**Situação:** o original fica byte a byte, porque o SHA-256 dele é o que a cena, o pacote e Procurar Arquivo apontam, e reescrever em WEBP daria bytes diferentes em cada navegador. Blocos e miniatura saem em WEBP. A imagem que cabe num bloco só (até 2048 px de lado, o caso dos tokens) não ganha cópia.
**Precisa:** o autor confirmar a leitura de "Converter imagens para WebP". T-33 converter para WEBP tudo o que mandar ao R2, inclusive a imagem de um bloco só.
**Anotado:** 2026-12-08, T-09

### Ligar o depósito
**Onde:** T-10, T-19, T-20, T-23, T-24, T-25 e T-66
**Situação:** `guardar(blob, { largura, altura, nomeOriginal, esperado })` pede as medidas de `inspecionarImagem`. Para o `gravarLote` de T-59: `temMidia` é `tem`, `gravarMidia` é `guardar` com `esperado`, e `apagarMidia` é `recolher({ apenas: [sha256], carenciaMs: 0 })` (o assert prova). Não chamar `guardar` de dentro de `comImagemDecodificada`. O mapa recebe `lerBloco` e `manifestos`. O registro de C-07 ganhou `manifesto`, `miniatura` e `tocadoEm`.
**Precisa:** T-10 gravar `cena.miniatura` com a `miniatura` devolvida. A tela mostrar `avisoDeCota` no topo e o `aviso` de cada recusa, e Procurar Arquivo ser `guardar` com `esperado`. O plano ganhar os três campos.
**Anotado:** 2026-12-08, T-09

### Ninguém chama o recolhimento
**Onde:** `recolher` e `PREFIXOS_DE_USO` em `midia.js`
**Situação:** nada é apagado sozinho. Usada é a mídia citada em qualquer `afty_cena_v1:` ou `afty_vtt_v1:`. A carência é de 1 hora e o aviso de pouco espaço começa em 80% da cota, dois números que o plano não dava.
**Precisa:** T-10 chamar depois de `armazemPronto` e da leitura da nuvem, como a limpeza de órfãos. T-33, T-45 e T-66 somarem a `PREFIXOS_DE_USO` a chave de quem guardar mídia fora desses dois prefixos, senão ela é recolhida.
**Anotado:** 2026-12-08, T-09

### Índice e memória de exploração
**Onde:** `loja("indice")` e `loja("exploracao")`
**Situação:** as duas lojas existem, sem formato nem teto. A cena agora pode estar em mais de um Encontro (D-10), e o plano guarda a exploração por cena e piso.
**Precisa:** T-17 decidir se a memória é da cena ou também do Encontro e cobrar os 64 KB. T-10 apagar as entradas das duas lojas ao apagar uma cena.
**Anotado:** 2026-12-08, T-09

### O Uso de Memória não conta as imagens
**Onde:** `src/components/StorageMeter.jsx`
**Situação:** o medidor soma o armazém e o localStorage contra a cota do navegador, e o `grimorio_midia_v1` fica de fora. O arquivo é somente-leitura.
**Precisa:** o autor dizer se abre uma exceção para o medidor somar as imagens, ou se basta o aviso do mapa.
**Anotado:** 2026-12-08, T-09

### Importação medida só no Chrome do computador
**Onde:** `gerarNoNavegador`
**Situação:** o recorte sai do `createImageBitmap` (resposta ao recado de T-59). Num Chrome com janela, um 8192 x 8192 levou de 5 a 6 s, a aba subiu uns 300 MB (a decodificação) e a placa de vídeo de 93 a 139 MB, contra 297 MB desenhando o original inteiro. Não foi rodado em Worker, Firefox, Safari nem Android.
**Precisa:** T-20 e T-24 avisarem que a importação está andando, e T-24 abrir nos outros navegadores junto com os casos do EXIF.
**Anotado:** 2026-12-08, T-09

## VTT, T-33: o que a mídia da Sala no R2 deixou para as tarefas vizinhas (2026-12-09)

A lógica mora em `src/nuvem/sala-midia.js` (FOLHA, assert `t-sala-midia`): o aparelho converte para WebP, registra
pela `registrar_midia` e sobe ao Worker. O Worker da Cloudflare confere a assinatura WebP e o SHA-256 e pergunta ao
banco em toda leitura e todo envio. O gatilho de horário dele apaga a fila no R2, confere e conclui. O SQL que liga isso
(perguntas do Worker, faxina com segredo e gatilho de apagamento em `salas`) mora em `supabase/sala-midia.sql`, a prova no
PGlite (113 casos) em `supabase/prova-midia-pglite.mjs` e a casca do Worker em `cloudflare/sala-midia/`, caminhos novos
aprovados pelo autor em 2026-12-09. O roteiro do projeto real está em `docs/vtt-t33-roteiro.md`.

### Aplicar o SQL, publicar o Worker e rodar o roteiro
**Onde:** `supabase/sala-midia.sql` (depois do `salas.sql`) e `cloudflare/sala-midia/` (`worker.js` e `wrangler.toml`)
**Situação:** `salas.sql` é da T-28 e fechado (seção 6.3). O SQL novo é aditivo, roda depois dele e não muda nenhuma função de lá. Põe um gatilho `before delete` em `public.salas`, porque a conta apagada leva a Sala em cascata sem passar pela fila. O bucket, o Worker e o segredo da faxina ainda não existem.
**Precisa:** o autor criar o bucket privado, publicar o Worker, colar o SQL, gravar o SHA-256 do segredo e rodar `docs/vtt-t33-roteiro.md`. Feito isso, esta entrada e a "Fila de mídia sem quem a esvazie" da T-28 podem sair.
**Anotado:** 2026-12-09, T-33

### Mídia de Sala aberta não tem como sair
**Onde:** `public.sala_midia` e o `check` de `motivo` em `sala_interno.fila_apagar_midia` (só `recuperada` e `janela`)
**Situação:** nenhuma RPC tira um arquivo de uma Sala aberta. A cena trocada e o bloco mascarado (o nome leva a máscara, então cada máscara nova é um caminho novo) ficam registrados e somam na cota de 40 MB até a Sala fechar.
**Decidido:** o autor escolheu em 2026-12-09 o caminho estável por bloco (saída A). A T-69 grava o bloco mascarado sempre no mesmo caminho, `<sala>/vistas/<conta>/<cena>/<piso>/<bloco>-<máscara>.webp` com uma máscara FIXA por conta e bloco (oito ou mais hexadecimais, que `ler_caminho` exige), por cima do anterior. `registrar_midia` já substitui a linha do mesmo caminho sem somar de novo na cota, e o PUT do Worker sobrescreve o arquivo, então nada muda no banco. A troca de mapa segue somando até a Sala fechar.
**Precisa:** T-69 seguir a saída A. A saída B (RPC de Mestre que apaga a linha e enfileira o arquivo, com um motivo novo no `check` da T-28) só entra se a medição da T-60 mostrar que a troca de mapa enche a Sala, e aí pede o aval do autor.
**Anotado:** 2026-12-09, T-33

### Ligar a mídia na Sala
**Onde:** T-32 (`sala-vtt.js`, `SalaPagina.jsx`)
**Situação:** nada no site chama `enviarMidia` nem `baixarMidia` ainda, e o endereço do Worker não existe nas variáveis do build.
**Precisa:** T-32 criar a variável do endereço do Worker (ao lado das `VITE_SUPABASE_*`), subir os blocos de 512 px e o retrato por `enviarMidia` e mostrar por `baixarMidia` com `URL.createObjectURL`, nunca `<img src>` no Worker. O Fechar não apaga nada: a mídia espera a recuperação, e a faxina tira. Se T-32 guardar os blocos baixados no depósito da T-09, somar o prefixo da chave a `PREFIXOS_DE_USO`.
**Anotado:** 2026-12-09, T-33

### Guia da nuvem sem a mídia no R2
**Onde:** `docs/nuvem-supabase.md`, fora da lista da T-33
**Situação:** a Cloudflare passa a guardar as imagens da Sala (mapas, retratos e materiais), que saem depois da recuperação ou até 14 dias depois de a Sala fechar. A política de privacidade já diz isso desde 2026-12-09, a pedido do autor.
**Precisa:** quem publicar a etapa acrescentar ao guia o parágrafo proposto no fim de `docs/vtt-t33-roteiro.md`, antes de ligar o mapa na Sala (T-52).
**Anotado:** 2026-12-09, T-33

## VTT, T-31: o que o Encontro da Sala pelo lance deixou em aberto (2026-12-14)

O modelo 2 do cliente mora em `src/nuvem/sala-lance.js` (a lista da Sala, o lance, a publicação, `trazer_personagem` e
`retirar_personagem`) e no ramo do modelo 2 de `sala-encontro.js`, `SalaPagina.jsx` e `EscolhaDeFichas.jsx`. Tudo atrás de
`dev_vtt` e do interruptor `modelo_maximo_salas_novas`, que segue em 1. Prova: `asserts/t-sala-co-mestre.mjs` (com o dist do
PGlite no argumento, o roteiro roda contra o `salas.sql`). A entrada "O cliente ainda não fala o modelo 2" do T-28 está atendida
nas RPCs e no `documento.regras` da publicação. O Broadcast com época (`emitir`) fica com T-32 e T-35.

### Roteiro de duas contas e o portão T-29
**Onde:** projeto `fichafm`, com `modelo_maximo_salas_novas = 2` só no teste
**Situação:** o tempo real de `sala_encontro` pelo tópico `sala:<id>:mestres:<época>`, o canal privado e a leitura periódica de 5 s não rodam no PGlite.
**Precisa:** o autor rodar o roteiro de duas contas da entrega do T-31 (aba Network) e devolver o interruptor a 1.
**Anotado:** 2026-12-14, T-31

### Sala em Preparo crua no formulário de entrada
**Onde:** `src/nuvem/sala-ui/EntradaNaSala.jsx` (`FormularioDeEntrada` mostra `e.codigo`)
**Situação:** quem entra por senha antes da publicação vê "Sala em Preparo". A volta de membro já mostra Sala Abrindo e tenta de novo a cada 4 s (`SalaPagina.jsx`).
**Precisa:** o dono da tela trocar o texto por Sala Abrindo e tentar de novo sozinho, como a página faz.
**Anotado:** 2026-12-14, T-31

### Desempate da ordem segue no redutor
**Onde:** `ordenarPorIniciativa` em `encontros/afty-encontro.js` e `proximoTurno` em `encontros/modelo.js`
**Situação:** no modelo 2 a vez (`ativoId`) sai do redutor do Mestre, e a ordem do banco sai de `collate "C"`. Em empate com maiúscula e minúscula a ordem da tela do Mestre e a faixa do jogador podem divergir. T-31 não edita esses arquivos (ver a entrada do T-30 acima). O autor decidiu em 2026-12-14 trocar o desempate (vale também fora da Sala).
**Precisa:** o dono do redutor usar `compararComoC` no desempate de `ordenarPorIniciativa`, com assert do empate em maiúscula, acento e emoji.
**Anotado:** 2026-12-14, T-31

### Personagem do próprio Mestre com a Sala fechada sem ele
**Onde:** `finalizarDoCriador` em `sala-encontro.js` e `recuperarSalasFechadas`
**Situação:** a sessão do personagem que o Mestre pôs mora no banco durante a Sala e volta para a Ficha dele no Finalizado. A ficha editada no aparelho sobe sozinha (decisão de 2026-12-14). Se a Sala fecha com o Mestre que criou fora, o Finalizado e a sessão só voltam pela recuperação.
**Precisa:** T-66 tratar a recuperação do modelo 2 (`recuperarSalasFechadas` ainda é a do modelo 1).
**Anotado:** 2026-12-14, T-31

### Cena acima de 1 MB na Sala
**Onde:** a leitura da cena na Sala
**Situação:** a entrada do T-28 pede ao T-31 reler a cena pela versão canônica. T-31 não lê cena: o mapa na Sala é de T-32. O documento do Encontro já é relido quando o aviso chega sem ele.
**Precisa:** T-32 assumir a releitura da cena.
**Anotado:** 2026-12-14, T-31

## VTT, T-58: o que a migração, as duas abas e o teto deixaram em aberto (2026-12-15)

Prova: `asserts/t-vtt-migracao.mjs` (um bloco por linha da seção 4.6) e `asserts/playwright/vtt-duas-abas.mjs` (duas abas no build
isolado). Os casos que dependem de arquivo de outra tarefa estão como `pendente(...)` no assert: não derrubam a suíte, e viram
assert comum sozinhos quando o dono corrige. Com `VTT_MIGRACAO_ESTRITO=1` derrubam.

### O que espera tarefa que ainda não existe
**Onde:** `t-vtt-migracao.mjs`, bloco Cache da Sala e vtt_mapa desligado
**Situação:** o cache do modelo 2 (só a vista do próprio participante, relida pela versão, limpa ao perder o acesso) é de T-32. Do `vtt_mapa` desligado com Sala aberta, a T-56 entregou o banco e o lance na Onda 7 (a vista para, a política dos blocos recusa quem não é Mestre, o lance continua: asserts no bloco e prova em `prova-lance-pglite.mjs`). Falta só a Visão Compacta do jogador, que depende do cliente do mapa da Sala
**Precisa:** T-32 acrescentar esses dois casos ao `t-vtt-migracao.mjs` quando entregar
**Anotado:** 2026-12-15, T-58. Revisto em 2026-12-21 (T-56)

## VTT, T-46: o que as macros deixaram em aberto (2026-12-20, revisto em 2026-12-21)

O intérprete e a Explosão em Área moram em `src/systems/afty/encontros/vtt/macros.js`, as execuções guardadas no Encontro,
a retomada, o Desfazer da execução inteira e as macros de evento em `vtt/macros-execucoes.js`, e a tela em
`vtt/telas/PainelDeMacros.jsx` (botão Macros da luta do Mestre, atrás de `dev_vtt`). Asserts `t-vtt-macro` e
`t-vtt-macro-execucoes`. As decisões do autor de 2026-12-21 (Dano pela Metade gravado como Dano com a marca, Operar
Condição, Rolar pelo uso da ficha, Perda de Vida como operação, o dano pela entrada completa da ficha e o Desfazer da
execução inteira) estão feitas e registradas em `docs/afty-status.md`. As duas entradas da T-40 dirigidas à T-46 saíram.

### O que a Sala ainda não liga (T-32 e T-47)
**Onde:** `gravadorDaSala`, `lerExecucaoDaSala`, `execucaoDasLinhas`, `padraoDaExecucao` e `desfazerParaASala` em `vtt/macros-execucoes.js`, `executarMacroAssincrona` em `macros.js`
**Situação:** no aparelho a macro executa, guarda o registro no Encontro (`encontro.macros.execucoes`, fora do documento da Sala e da cópia do Encontro), retoma e desfaz. As peças da Sala estão prontas e provadas contra o gravador falso que copia o `gravar_operacao` do modelo 2, mas nenhuma tela as chama: (1) o Mestre na Sala executar pelo `executarMacroAssincrona` com o `gravadorDaSala(sala_gravar_operacao, salaId)`, (2) quem retoma em outro aparelho ler as linhas com `lerExecucaoDaSala` (o `LIKE` de `padraoDaExecucao` sobre `operacao_id` e sobre o `desfaz`, em `sala_operacoes`) e passar o resultado em `args.execucao`, (3) o Desfazer da execução gravar cada operação de `desfazerParaASala` como espécie `operacao`, (4) a lista de macros do Encontro chegar aos co-Mestres (ela mora no Encontro do aparelho, e o documento da Sala não a leva), (5) a macro de evento na Sala usar o `opId` do lance do servidor em vez do `ev_<n>` do aparelho, para dois Mestres darem o mesmo id ao mesmo evento.
Desde a Onda 7 (T-56) a lista da Sala do Mestre guarda as macros do aparelho (começando pelas do Encontro preparado) e as devolve a cada montagem, guardadas em `sala_cache_v1:<sala>:macros`, então a execução, o Retomar e o Desfazer no aparelho que executou sobrevivem ao lance e à recarga (`t-sala-fila`, seção 5b). Outro aparelho do mesmo Mestre não as tem. As cinco acima seguem iguais.
**Precisa:** T-32 e T-47 ligarem as cinco, e conferirem com duas contas o que o assert já prova sozinho.
**Anotado:** 2026-12-21, T-46. Revisto em 2026-12-21 (T-56, Onda 7)

### Dano Anulado e operação com o mesmo id entre dois Mestres
**Onde:** `anular` em `macros.js`
**Situação:** quando a ficha anula o dano, o passo grava uma rolagem informativa (Dano Anulado) e nenhuma operação. Se dois Mestres executam o mesmo passo com fichas divergentes (um anula e o outro aplica), as duas linhas entram, porque o repetido do SQL é por `(operacao_id, especie)`. O intérprete, ao receber a gravada, aplica a operação se ela existir, mas o Registro da Sala mostra as duas.
**Precisa:** T-47 decidir se o `gravar_operacao` recusa a rolagem de um passo que já tem operação (e vice-versa).
**Anotado:** 2026-12-21, T-46

### Prova com duas contas e no celular
**Onde:** `vtt/telas/PainelDeMacros.jsx`
**Situação:** o painel passou em 1280 e 390 px no Chrome, incluindo a opção de consumo e a contagem de operações.
**Precisa:** a revisão final do autor (V5 da T-51) conferir no celular e, com T-32, em duas contas.
**Anotado:** 2026-12-21, T-46

## VTT, T-56: o que a prova do lance e o build anterior deixaram em aberto (2026-12-20)

Prova: `supabase/prova-lance-pglite.mjs`, fora do lançador (precisa do dist do PGlite no argumento e do git, porque o build
anterior sai de `git show 4259477`). O roteiro do projeto real está no cabeçalho dela.

### Roteiro no projeto real (portão do autor)
**Onde:** cabeçalho de `supabase/prova-lance-pglite.mjs`, projeto `fichafm`, numa Sala de teste
**Situação:** o PGlite tem um processo só e enfileira as transações. A prova intercala os dois lances no pior ponto, e a espera na trava de linha, o tempo real, a tela, a aba Rede, os builds servidos pela Vercel e o celular de verdade ficam para o roteiro.
**Precisa:** o SQL foi aplicado uma vez e conferido por leitura. A repetição do passo -1 em produção não foi executada. Validar os passos 0 a 7 (com 5b, sem rede e recarga, e 5c, o celular) com os builds V (0760905), T (4afb3d5) e N (o desta entrega) e devolver os interruptores aos valores anotados no passo 0.
**Anotado:** 2026-12-20, T-56. Revisto em 2026-12-21 (Onda 7)

### O mínimo em 1 barra o Mestre do build T-67 sem dev_vtt
**Onde:** `sala_interno.tetos.versao_minima_cliente` e o build de produção 4afb3d5
**Situação:** com o mínimo em 0, o Mestre e o co-Mestre de build anterior entram numa Sala do modelo 2 e leem, e toda escrita de estrutura recusa com Atualize a Página (a sessão segue por versão e o lance seguinte a relê). Subir para 1 barra o build anterior, como o plano pede. Mas o build T-67 de produção só manda `p_build` com `dev_vtt`, então o Mestre dele sem a chave também é barrado (provado em `prova-lance-pglite.mjs`, seção 5). O build da Onda 7 manda sempre, e com o mínimo em 1 o piso de volta do modelo 2 passa a ser ele.
**Precisa:** o autor subir `versao_minima_cliente` para 1 só depois do build da Onda 7 no ar, antes de abrir Salas do modelo 2 a testadores (passo 6 do roteiro), e tratar esse build como o novo piso de reversão enquanto houver Sala do modelo 2 aberta.
**Anotado:** 2026-12-21, T-56 (Onda 7)

### Entradas órfãs da fila do lance no aparelho
**Onde:** `sala_cache_v1:<sala>:fila` e `recuperarGuardado` em `src/nuvem/sala-lance.js`
**Situação:** o registro é um mapa por `opId`, e cada aba grava e apaga só a sua entrada (`t-sala-fila`, seção 5a). Duas sobras ficam: a recarga recupera só a entrada mais antiga (a de uma segunda aba que fechou parada espera a próxima abertura da Sala), e a entrada de uma Sala que fechou com a fila parada nunca é apagada, porque ninguém abre de novo aquela Sala no modo de condução. O dado é pequeno, fica só no navegador e o reenvio dele é idempotente.
**Precisa:** quem mexer na limpeza da Sala no aparelho (T-66 ou T-32) apagar a chave da fila e a das macros (`sala_cache_v1:<sala>:macros`, que também fica depois do fechamento) ao ver a Sala fechada, e recuperar as entradas restantes em sequência, ou o autor aceitar a sobra.
**Anotado:** 2026-12-21, T-56 (Onda 7)

### A projeção concede blocos fora da imagem
**Onde:** `blocosDaZona` em `encontros/vtt/projecao.js`
**Situação:** a projeção varre os 8 por 8 blocos da grade e concede todo bloco que toca A ∪ M, inclusive os que passam da borda da imagem (uma imagem de 3200 px tem 7 colunas). O Worker só serve bloco que existe, então nada vaza, mas a concessão fica com índices sem arquivo. `gradeDaMidia` (`sala-midia.js`) já devolve `colunas` e `linhas`.
**Precisa:** T-55, ao ligar a projeção no Worker da Sala, passar `colunas` e `linhas` na grade e cortar os índices de fora (ou aceitar a concessão sobrando).
**Anotado:** 2026-12-21, T-56 (Onda 7)

### Duas conexões no PGlite (próxima revisão do plano)
**Onde:** seção 4.5 do plano v1.2, linha "Dois Mestres apertam Próximo Turno juntos"
**Situação:** o plano pede duas conexões no pglite, e o PGlite tem uma só. A prova intercala os dois lances depois das duas leituras, confere no texto das funções a trava de linha (`for update` em `abrir()` e em `gravar_encontro`) e deixa a espera de verdade para o roteiro.
**Precisa:** a próxima revisão do plano trocar "duas conexões no pglite" por esse arranjo.
**Anotado:** 2026-12-20, T-56

## Balanceamento 2: o que a coleta deixou para o painel e para o banco (2026-12-16)

- [ ] **Ordem do autor no Supabase.** Colar `supabase/balanceamento.sql` (cria `balanceamento_amostra`, mantém o relatório
  antigo), depois publicar o site. O código aguenta o intervalo: o servidor aceita resumo 1 e 2, e se o site novo chegar
  antes do SQL o painel mostra "O painel está indisponível" (a rota da amostra responde 404) enquanto a coleta segue.
- [ ] **Limpeza depois do painel 2.** Decisão do autor (2026-12-16): assim que ele abrir o painel novo com as fichas
  de verdade e conferir que bate, colar
  `supabase/balanceamento-limpeza.sql`, que apaga `balanceamento_relatorio`. Na mesma entrega, tirar `obterRelatorio` de
  `server/balanceamento.js` e `api/balanceamento/relatorio.js`.

## Nuvem pessoal: o download de uma abertura sem armazém pode voltar mais velho (achado em 2026-12-07)

Inferência pela leitura do código, sem reprodução. Numa abertura em que o armazém não liga num aparelho já migrado, o
`mesclar` grava no localStorage nativo as chaves pesadas que baixou da nuvem, e o retrato fica com o hash da versão da
nuvem. Na abertura seguinte, com o armazém ligado, a lista de fichas se une por id, mas uma chave que não é lista de
fichas (os Encontros, por exemplo) fica com a cópia do banco, mais velha, e a nativa vai para `armazem_conflito:`. O
hash difere do retrato, e o envio seguinte pode subir a cópia velha por cima da mais nova da nuvem. O apagamento dessa
abertura já fica retido (`semApagar`, 2026-12-07), mas este caminho é anterior e segue aberto. Falta conferir com uma
reprodução e decidir com o autor o que o armazém faz com a cópia nativa que a nuvem gravou num aparelho já migrado.

## Eclesiastes V6: decisões restantes

- Definir Alma Livre para dependências não numéricas, aquisição no nível
  seguinte e migração. Conferir afinidades e elegibilidade de Restringidos,
  incluindo a revisão das permissões dos aprimoramentos da Fúria.
- Conferir Aquecimento e Alma de Bronze na revisão geral de PV temporários
  e validar o balanceamento da Fúria V2 em mesa.
- Revisar Fortitude de Gosto pela Luta e os demais TR do Lutador.
- Resolver destino das Artes antigas, Impactante e Sanguinário.
  Conferir resolução por alvo de Elemental, Golpe Pessoal com efeitos
  persistentes de Feitiço e lançamento de interlúdio na própria ficha.
- Reescrever Posturas, revisar os poderes dependentes de Duelo e conferir
  o preço e a execução dos seis poderes de Guerreiro Amaldiçoado. A cadeia
  já invalida sucessores quando falta o treino de Feitiçaria de Estilo.
- Fechar auras de Amparo e Ruptura, Inspirar Glória, Intervenção e Maré da
  Vida.
- Auditar as bases, Acerto e Defesa por poder e poderes de nível 17.
  Revisar TR e CD na etapa indicada no planejamento.
- Revisar os mínimos reais acima de 17 de Maestria Marcial e Domínio
  Absoluto, Ascensão da Liberação, Precisão Magistral, Apogeu
  Amaldiçoado e Precisão Absoluta. O criador exibe essas oito escolhas
  no grupo 17, mas ainda exige nível 21 ou 26.

## Slime híbrido 2.0: validação visual e inventário

**Precisa:** reconciliar os novos módulos e addon no inventário sem incorporar
pendências alheias. Conferir a Coleção Biológica no navegador.
Integração funcional e limites manuais descritos em docs/afty-slime.md.
Não há autorização para publicar ou mudar a 2.5.2. Registro: 19/11/2026.

Criado em 2026-08-09 a pedido do autor: *"padronize as anotações de COISAS A FAZER em um único
arquivo md. Para outros colaboradores usarem ele também e ir anotando oq for preciso."*

---

## Combatente do Eclesiastes: o que a revisão de 09/12 deixou (2026-12-10)

As decisões tomadas sem o autor estão em `docs/eclesiastes-combatente.md`, seção "Revisão de 09/12/2026". Confirmar ou trocar.

1. **Fila A10.2 e rotas A10.4** do planejamento: 15 poderes ainda sem reformulação.
2. **Estilo Único lista todas as posturas**, não só as conhecidas. A escolha de uma postura que a ficha não tem só não
   desconta nada. Filtrar pelas conhecidas pede escolha dependente da ficha, que o motor de escolhas ainda não tem.
3. **Efeitos que ficaram em texto**: Devastação (acúmulo até o BT), Aríete Sísmico, Sequência Blindada, Provocação,
   Alicerce (RD contra Feitiços), Quebra-Técnica e Foco de Batalha. O painel cobra a entrada, a mesa aplica o resto.

## Quimera: gatilho herdado (triagem de 2026-12-03)

Na Quimera de Mecânicas testada, o bônus de Forma de Arma ligou apenas na forma da própria Quimera.
A característica com gatilho de uma componente adicional apareceu apenas quando escolhida.
Para reproduzir o relato, obter a regra usada (Mecânicas ou Addon), a componente e a Ação,
Característica ou marcador exato do gatilho, as escolhas da Quimera e o estado da sessão
imediatamente antes do disparo. [Relato no Discord](https://discord.com/channels/1049884632033808525/1505245226422374500/1575934316029026526)

## Fichas por Link: o que sobrou depois do ponta a ponta (etapa 5, 2026-12-02)

Guia: [fichas-por-link.md](fichas-por-link.md). Registro da prova: [afty-status.md](afty-status.md), sessão "FICHAS POR LINK".

### Conferir os cabeçalhos de `/Ficha/<token>` depois do deploy

**Onde:** `vercel.json`, a regra `/:ficha(Ficha|ficha)/:token`
**Situação:** o `vite preview` não aplica o `vercel.json`, então só as metas da página (`noindex, nofollow` e `no-referrer`) foram
vistas. A regra casa o endereço sem barra final. Com barra final (`/Ficha/<token>/`) a página abre e valem só as metas.
**Precisa:** depois do push, o autor criar um link de uma ficha de teste em `fichafm.com.br` e conferir, nas Ferramentas do
Desenvolvedor (aba Rede, o documento `/Ficha/<token>`), `X-Robots-Tag: noindex, nofollow` e `Referrer-Policy: no-referrer`. Depois,
abrir o mesmo link no celular dele, fora da conta, e revogar no fim.
**Anotado:** 2026-12-02, etapa 5 de Fichas por Link

### O guia diz que a chave publicável é recusada como Bearer, e o banco real aceita com o `apikey` junto

**Onde:** `docs/fichas-por-link.md`, seção 10 (item 2) e decisão E4-1, e o comentário do topo de `src/nuvem/link-leitura.js`
**Situação:** no `fichafm`, em 2026-12-02, o pedido com `apikey` mais `Authorization: Bearer <sb_publishable_...>` respondeu 200, e só
o Bearer, sem `apikey`, respondeu 401 ("No API key found"). A página manda só o `apikey`, o que foi confirmado, e não depende da frase.
**Precisa:** a E4 (dona desses arquivos) trocar a frase por "o `apikey` basta, e sem ele o pedido é recusado".
**Anotado:** 2026-12-02, etapa 5 de Fichas por Link

### Um jogador entrando numa Sala de verdade depois da frente

**Onde:** `/Sala/<código>`, `src/nuvem/sala-ui/TelaDoJogador.jsx`
**Situação:** a etapa 5 conferiu a Sala só até a tela "Abrir Sala" (sem abrir), porque abrir cria dados na conta do autor e pede
uma segunda conta. A Ficha na Sala (`naSala`) não oferece Compartilhar pelo código.
**Precisa:** na próxima mesa com Sala, o autor confirmar que o jogador entra e vê a ficha do colega em Só Leitura, como antes.
**Anotado:** 2026-12-02, etapa 5 de Fichas por Link

### PERGUNTA AO AUTOR: `pacotesRecebidos` no link

**Onde:** `CAMPOS_SAEM` de `src/nuvem/link-projecao.js` e a lista do SQL da migração
**Situação:** provisório, sai. É a pergunta 1 da seção 13 do guia: vai inteiro, vai sem o `emissor` ou sai (recomendado).
**Precisa:** a resposta do autor. Mudar a lista mexe no JS e no SQL no mesmo lote, e o SQL é colado de novo pelo autor.
**Anotado:** 2026-12-02, etapa 4 de Fichas por Link (trazido para a fila na etapa 5)

### PERGUNTA AO AUTOR: reabrir o diálogo depois do login

**Onde:** `src/App.jsx` e `src/nuvem/link-ui/CompartilharFicha.jsx`
**Situação:** a volta do Google cai na mesma página (conferido na etapa 5: `redirect_to` era `/Jogador`), e a pessoa reabre a ficha e
toca em Compartilhar de novo. É a pergunta 2 da seção 13 do guia: deixar assim (recomendado) ou reabrir sozinho por uma marca no
`sessionStorage`.
**Precisa:** a resposta do autor.
**Anotado:** 2026-12-02, etapa 4 de Fichas por Link (trazido para a fila na etapa 5)

## Conjurador do Eclesiastes: fase 2 e pendências

- **Ritual e melhorias.** Ligar a conjuração em Ritual e suas melhorias. A Litúrgica já registra os usos e mostra os verbetes.
- **Afinidade Corporal.** Aplicar os bônus de Atributo de Feitiço ativo à ficha durante a duração. Os poderes da rota mantêm os
  valores e as condições no texto enquanto o Feitiço ativo não puder conceder esse tipo de bônus.
- **Manutenção em jogo.** A Concentração já permite pagar a manutenção de um Sustentado ativo, com o desconto de Fluxo
  Constante (CJ057) do extrato. A Fase 2 cobre os Sustentados sem Concentração e a aplicação de Fluxo Constante a um único
  Feitiço até Soberania Energética (CJ059), quando passa a valer para todos.
- **Foco Vital (CJ065).** Fica no texto por decisão do autor.
- **Fadiga da Liberação Máxima.** O extrato calcula o valor (`fadigaLiberacao`). Falta lançar essa Fadiga na sessão ao conjurar.
- **Mestre das Aptidões (CJ095).** Falta aplicar o desconto do verbete ao custo de Aptidão.
- **Efeitos situacionais.** O TR de Organismo Reforçado (CJ039) é oferecido como teste situacional. Falta o contador separado da
  Reação restrita de Sentinela Inabalável (CJ054) e o treino com armas de Guerreiro Amaldiçoado (CJ085).

- **PERGUNTA AO AUTOR: o texto de Reação Rápida (CJ008) e Revestimento Constante (CJ018).** O cálculo soma tudo (autor, "Ignore
  isso de não acumular"), mas o texto ainda diz "Não acumula com outras habilidades de classe..." e "Não acumula com RD geral
  permanente...". Tirar as duas frases, como as seis de 2026-11-29?
- **PERGUNTA AO AUTOR: outras frases de "não acumula" contra grupo genérico.** Ficaram no texto, porque o verbete as escreve:
  penetração em CJ027, CJ045 e CJ078; Reação adicional em CJ054; desconto de custo-base em CJ064, CJ095, CJ104 e CJ105; recarga em
  CJ082; Concentração em CJ021; bônus externo de classe em CJ050. Valem ou saem como as de CJ012 e seguintes?
- **PERGUNTA AO AUTOR: a herdeira do Conjurador no Eclesiastes.** A herança (Especialista em Estilo) clona só o Conjurador do
  livro, e numa ficha do Eclesiastes esses clones aparecem (eles têm o id da herdeira, e o filtro de edição olha a Especialização
  conjurador). A herdeira deve ver o catálogo do rework no Eclesiastes?
- **PERGUNTA AO AUTOR: leituras do P4.** Proficiência Corporal (CJ037) e Proficiência Bastionária (CJ049) usam a marca do editor
  como filtro de desconto. Confirmar se a marca basta ou se o criador deve validar alvo próprio e efeitos positivos para
  terceiros, respectivamente. Confirmar também se Dano Fixo comprado pode entrar no impacto independentemente do alvo do efeito.
- **`t-especialista-estilo` vermelho.** Conta as Habilidades com `especializacaoId` conjurador e espera 65. Com o rework são 178. A
  herança não mudou (65 clones). Falta o autor dizer se o assert passa a contar só as sem `edicao`.
- **G00, etapa 2 da reconciliação.** A proposta `G00/rechecagem/proposta-conjurador-eclesiastes-20261129.json` tem 653 decisões
  (CNJ-01 e API-02). A classificação de `ficha/ficha-conteudo-conjurador-ecl.js` entrou no P5. Falta confirmar o dono das quatro
  chaves de `PE_TEMP_CONJURADOR_ECL`, regerar a proposta com a árvore final e aplicar. As fontes CNJ-01 são DA CASA, com
  `decisaoAutor` apontando ao plano aprovado e ao hash do Rework.

## Conjurador do Eclesiastes: o que o P6 deixou na fila (2026-11-29)

- **G00, regerar a proposta antes de aplicar.** A do P1 ficou velha: o CJ076 tem o texto escrito pelo autor no chat
  (2026-11-29), o CJ080 perdeu a frase do limite, o CJ022, CJ044, CJ045, CJ047, CJ076, CJ077 e CJ080 ganharam efeitos ou campo,
  e há dois canais novos. A fonte DA CASA aponta o hash do rework: nas chaves do CJ076 e do CJ080, registrar a decisão do autor.
- **Sem automação:** os dados da Soberania Icariana (CJ046) e os pontos da Liberação por uso não entram sozinhos na rolagem. O
  "uma vez por rodada" da Destruição Focada (CJ078) e do Arcano de Batalha (CJ001) segue sem contagem, como o P4 deixou.
- **RD ignorada por Feitiço Destrutivo ou Cataclísmico:** "Ignorar Resistências" ignora toda a RD redutível, e o recibo da
  rolagem leva só a RD ignorada de classe. No Encontro, o Mestre digita o Ignora RD à mão nesses Feitiços.
- **Encontro com tipo de dano:** só a RD entra na conta. Imunidade, Resistência, Vulnerabilidade e a RD Específica da criatura
  seguem à mão. A Sala mostra o dano bruto na frase da operação (o SQL não conhece o `rdAbatida`).
- **Variações:** a Ciclagem compara o id do Feitiço. Se o Eclesiastes ganhar variação com id próprio, ela precisa contar como o
  mesmo Feitiço.

## Descansos do Eclesiastes: o que o P3 do Conjurador deixou na fila (2026-11-29)

1. **Bravura Final** (`ecl_cmb_c183`) diz "uma vez por descanso longo" e não tem contador de usos. Se ganhar um, o `recarga: "longo"`
   do catálogo já a mantém no Descanso Curto.
2. **Botão "Descanso curto · PP"** do painel do Combatente (`PainelCombatente.jsx`) ficou repetido: o Descanso Curto da Ficha já
   recupera metade do Preparo. Decidir se ele sai.
3. **Descansos no telefone.** Na Ficha G2 os dois botões ficam só com o ícone, e os dois desenhos são parecidos. Leiaute a aprovar.

## Suporte do Eclesiastes: o que o catálogo (P1) deixou na fila (2026-11-28)

Plano em `C:/Projetos/Grimorio/PLANO-APROVADO-SUPORTE-ECLESIASTES.md`, fonte em `C:/Projetos/Grimorio/Rework Suporte.md`
(SHA-256 `7e2330786df45e605bdc241ba9a524030b02b9ac0345157be974d14dd104e118`). Catálogo em `src/systems/eclesiastes/suporte/catalogo.js`.

1. **Intervenção do Eclesiastes.** Saiu do catálogo por decisão do autor (decisão 9 do plano). O rework a traz "Com ressalvas":
   rever os níveis em que ela passa a remover condições mais graves. Enquanto ela não volta, a Ápice Maré da Vida dispensa o
   requisito dela nas fichas da edição (`dispensadoEm`, autor, 2026-11-28, "Sem o requisito").
2. **Aura Anuladora** (`aura_anuladora`, `afty-aptidoes.js`). Volta à fila com a Intervenção, pela decisão 9. A marca ✦ diz que os
   efeitos "podem ser anulados por recursos que anulem efeitos amaldiçoados", e hoje nada no motor anula um efeito ✦.
3. **Condições da sessão do Eclesiastes.** Trocar pelas da tabela do Rework de Feitiços, que não tem força de condição. Também pela
   decisão 9.
4. **Texto da perícia Guerra.** A perícia entrou no P6 com `descricao` e `exemplos` vazios (`PERICIA_GUERRA`,
   `afty-pericias-catalogo.js`). O autor ainda vai mandar o texto, que entra VERBATIM.
5. **Concessão do Mestre.** A lista de `afty-concessao.js` ainda oferece os dois catálogos de Suporte em qualquer ficha.
6. **Sobras do P6.**
   - Listas escritas à mão ou lidas de `AFTY_PERICIAS` não oferecem a Guerra na ficha do Eclesiastes: o editor de Pacote
     (`ParaAliadosG2.jsx` e `pacotes-familias.js`) e o Aliado Auxiliar (`afty-extras-nativos.js`).

**Anotado:** 2026-11-28, Claude (P1, P6). Revisto no P9: a exceção `PERICIAS_FUTURAS_ECL` saiu, o G00 foi reconciliado e o
`asserts/LEIA.md` ganhou as linhas dos asserts novos.

---

## Suporte do Eclesiastes: P4, o que ficou de mesa (2026-11-28)

Usos em `ficha/ficha-conteudo-suporte-ecl.js`. Registro da etapa em `afty-status.md`, sessão de 2026-11-28, P4.

1. **De mesa (N): o uso cobra, registra no histórico e mostra o texto.** Xadrez de Batalha (mover os aliados), Criar Oportunidade (rola o
   1d10 à parte), Quebrar o Ritmo (mostra a CD), Liderar pelo Exemplo, Negação Crítica, Interferência, Ordens de Engajamento, Operações
   Combinadas, Resposta Coordenada, Dividir Impacto, Dança das Lâminas, Punição Amaldiçoada, Instigar Violência, Sacrifício (o +BT d10 sai
   numa rolagem à parte), Feitiçaria Performática, Ressoar e Prestidigitação (rolam Performance contra a CD, e o efeito no Feitiço é da
   mesa), Apresentação Impactante (registro ao usar a Inspiração), Inspiração Antifeitiçaria (texto), Líder Impiedoso (o gatilho é da mesa)
   e Líder Enérgico (a ação livre, sem uso). Inspirar Confiança na Sala fica com o Mestre (`soDireto`), e fora do Encontro não tem uso.
2. **Leituras adotadas para o autor confirmar.**
   - **General:** uma rolagem de 1d4 para cada aliado direcionado.
   - **Purificação da Alma:** os usos (modificador de Presença) voltam no Descanso, pela chave `hab:`. O texto não diz a recarga.
   - **Sobrecura:** sem Encontro, o PV temporário vai para o próprio Suporte. O texto fala em aliado.
   - **Comunhão Vital:** lê qualquer cura do Suporte nesta rodada. A ficha não separa a cura de Feitiço das outras.
   - **Armadura da Honra** e **Estandarte:** "no início de cada cena" é um botão, uma vez por cena.
3. **A Inspiração no aliado não sai com a do Suporte.** No aliado, sai no Descanso ou no Encerrar (autor). Ligar ao fim da Inspiração do
   emissor é a pendência "Pacote como duração do emissor" do plano.

**Anotado:** 2026-11-28, Claude (P4). Revisto no P9: o que esperava o P7 entrou (ver o bloco seguinte) e o G00 foi reconciliado.

---

## Suporte do Eclesiastes: o que P5, P7 e a validação final (P9) deixaram (2026-11-28)

1. **Leituras do P7 para o autor confirmar.**
   - O dano lançado à mão (o -N da Vida e o Dano em grupo) gasta a marca da Inspiração Invencível, como qualquer dano.
   - Um ataque de vários tipos de dano é um dano só para a Invencível.
   - A Armadura Brilhante troca a Destreza pela Presença só quando a Presença é maior.
   - A Mente Disciplinada alcança perícia, dano e Defesa, e não acerto, TR, CD nem manobras.
2. **Limites do P7.** A Inspiração Imponente só vale Em Combate. O Revestimento criado pelo Addon conta 0 na variável do uniforme. A
   prévia da reação (`preparaDanoRecebido`) não vê a marca da Invencível, que só entra ao aplicar. Nenhuma tela mostra os contadores de
   ações (`acoesDisponiveis`). O Pacote não leva as ações do Estrategista nem da Inspirar Glória. O seletor do criador não lista o alvo
   `feiticoCura`. O `Rework Suporte.md` ainda traz "CD das habilidades de Suporte" na Inspiração Imponente, que o autor corrigiu para a
   CD geral.
3. **Sala: as duas sessões não são gravadas na mesma transação (P5).** Num conflito depois do aceite, a origem e o destinatário podem
   ficar uma gravada e a outra não, até o Registro retomar (sem cobrar duas vezes). Fechar isso pede uma RPC nova no
   `supabase/salas.sql`, que o autor cola. Também falta a prova ao vivo com Suporte, destinatário e Mestre em três contas.
4. **Criatura do Livro 2.5.2 fora do seletor de aliados (P2 e P8).** O seletor lista só combatentes do Afty. Confirmar com o autor.
5. **Dados de teste do P8 no banco.** O P8 entrou com conta no Chrome para testar a Sala, e com o `.env.local` o `npm run dev` fala com o
   Supabase de produção. Conferir na conta se sobraram fichas, Encontros ou Salas de teste. O `CLAUDE.md` ainda diz que o arquivo
   não existe.

Respondido pelo autor no P9: a Vida e a Energia temporárias dadas pela Inspiração no Encontro ficam até serem gastas ("Fica até
gastar"), ao contrário do Pacote, a nota da Sala vai nas Novidades agora ("Publicar agora"), e os canais novos do P7 ficam só no
Eclesiastes ("Restringir ao Eclesiastes", feito no P9, ver `afty-status.md`).

**Anotado:** 2026-11-28, Claude (P9)

---

## Raio Negro no jogador: o que ficou fora da marca Primeiro Kokusen (2026-11-27)

1. **Texto da Regra Geral "Raio Negro Geral".** Não está no Livro (`.md`, PDF e Grimório das Maldições). Vale o que o autor
   disse: sem a Aptidão, com o primeiro Kokusen, metade do Nível de PE. Se a regra tiver texto, ele precisa entrar no site.
2. **Dano de 1,5x sem a Aptidão.** O modo Raio Negro do Dano e a confirmação do golpe (`ficha-conteudo-combate.js`) seguem
   exigindo a Aptidão. Uma ficha sem ela que acerte um Kokusen resolve o dano na mesa? Pergunta ao autor.
3. **Encontro embutido.** O botão não aparece na Ficha aberta dentro do Encontro, que não grava a ficha. O jogador marca na
   ficha dele, na Sala ou no criador.
4. **Fichas antigas com a Aptidão.** Nada foi migrado: elas nascem sem a marca, e quem gastou o antigo ponto livre fica um
   nível acima do orçamento. Pergunta ao autor se vale marcá-las sozinhas.

**Anotado:** 2026-11-27, Claude

---

## Vida Temporária da 2.5.2: o que ficou fora do controle (2026-11-27)

O controle novo dá a reserva `combatState.hpTemp` (`src/fm-pv-temporario.js`). Estes pontos são de antes dele e não mudaram.
Cada um pede uma decisão do autor, e os que tocam `src/components/` pedem exceção nova.

1. **Automações `hp_temp`** (Cobrir-se e as criadas à mão) seguem somando no excedente acima do máximo, sem teto, e numa
   criatura ferida só curam. O Livro p.366 manda manter o maior, até metade do máximo, e o Cobrir-se abre exceção ao teto.
   Depois de uma reserva dada, uma automação ainda soma por cima dela.
2. **Dano na Alma** desce `hpCurrent` e come o excedente de automação, quando o Livro diz que ele ignora PV temporário. A reserva
   nova não é tocada.
3. **Variável `hp_temp` da automação** (`fm-dsl.js`) lê só o excedente, não a reserva.
4. **Máximo que cai depois** (Dano na Alma, Atualizar Ficha): a reserva já dada não é aparada para a nova metade.

5. **Jogador e Afty:** o teto de metade do PV vale só para o valor dado à mão. As outras fontes do `pvTempFontes` seguem sem
   teto nem substituição, o que continua em CX4.

**Anotado:** 2026-11-27, Claude, ao criar o controle

---

## Carregamento: Minhas Fichas e a abertura da Ficha (diagnóstico de 2026-11-26)

Medições e evidência em `docs/afty-status.md`, sessão de 2026-11-26. Os números são do celular com Slow 4G e CPU 4x. Cada item
se valida com a mesma bancada, antes e depois (último item). As duas decisões do diagnóstico foram respondidas e feitas no mesmo
dia (`docs/afty-status.md`, sessão "Carregamento: lista sem o compêndio, abertura sem regravar e cards em levas"). As dos
esqueletos feitos nessa data estão em PERGUNTAS AO AUTOR, "Carregamento: o tema e a lista vazia nos esqueletos (2026-11-26)".

### Barra do topo estreita no celular quando a lista do `/Criatura` não chega
**Onde:** a moldura das bibliotecas públicas (`BarraLateralSite`, `src/home/biblioteca-publica.css`), no estado de falha do compêndio
**Situação:** com a tela Compêndio Não Carregou no celular (375 px), a barra do topo com a marca e o Menu ocupa 281 px e não a largura
toda. Igual no build anterior a 2026-11-26 e no de depois, então não veio da saída da pasta Criaturas Base. Não conferido no esqueleto.
**Precisa:** a barra ocupar a largura toda também quando o painel não tem a lista.
**Anotado:** 2026-11-26, Claude, ao conferir o botão Todas as Criaturas da falha

### Arrastar por toque na lista não reordena (na emulação)
**Onde:** `src/components/Dashboard.jsx` (`useSensors`: `PointerSensor` e `TouchSensor` juntos), somente-leitura
**Situação:** no Chrome com celular emulado, o toque longo de 350 ms seguido de arrasto não move o card, nem no build anterior
a 2026-11-26 nem no de depois. O mouse reordena. A leitura provável é que o `PointerSensor` fica com o toque e o navegador o
cancela ao rolar, e então o `TouchSensor` não chega a ligar. Não foi conferido num aparelho de verdade.
**Precisa:** conferir num telefone. Se reproduzir, a correção mora em `src/components/` e pede exceção nova com o autor.
**Anotado:** 2026-11-26, Claude, ao conferir o arrasto depois das levas de cards

### Medir usuários reais
**Onde:** `src/main.jsx` ou `src/App.jsx`, `package.json`
**Situação:** não há dado de campo. O `@vercel/analytics` só conta visitas, e o Speed Insights não está instalado.
**Precisa:** `@vercel/speed-insights` (LCP, CLS e INP por rota no painel da Vercel) ou `web-vitals` com atribuição, mandado como
evento. Dependência nova, então com o autor de acordo.
**Anotado:** 2026-11-26, Claude, diagnóstico de carregamento

---

## Efeitos G2: chave repetida no "Agora" (achado em 2026-11-26)

- `efeitos/AgoraG2.jsx` monta a chave de cada parte como `canal|alvo`. Um Feitiço com duas linhas no mesmo canal (no teste, uma
  Transformação com "RD Geral" duas vezes) repete a chave, e o React avisa "Encountered two children with the same key" no console.
  Na tela as duas linhas aparecem. O conserto é pôr o índice na chave. Ficou de fora da entrega do tema para não misturar.

## Criar Homebrew: o que ficou para depois (2026-11-24)

- **Pergunta ao autor:** a próxima leva do formulário. As candidatas são Característica Amaldiçoada (hoje quase sempre texto), Lendária (o resultado costuma ser fórmula) e as Escolhas do Treinamento (Encantamento ou Tipo de Dano escolhido).
- **Pergunta ao autor:** o efeito errado dentro de `acrescenta` já aparece como aviso no cartão Problemas (2026-11-24, `avisosDeEfeitosDoPacote`), mas o pacote ainda instala. Recusar na colagem (`validarEfeitos: true` nas famílias) pode derrubar pacote antigo na ficha de alguém, então fica a decisão: manter só o aviso ou passar a recusar.


## Ficha do Sun Wukong (prévia da Guilda), o que segue de mesa (2026-11-21)

A ficha está em `previas/sun-wukong-eradeouro.json` (criatura, ND 26, Calamidade, mesa Era de Ouro, origem Maldição Era de Ouro do
Tipo Vingativo Imaginário). O teste de importação achou dois defeitos do app, fora da ficha, os dois corrigidos no mesmo dia (a sessão
nascendo sem os addons da ficha e o criador que não abria no `npm run dev`, ver `docs/afty-status.md`), e deixou o que segue de mesa.
- **Wukong, o que segue de mesa (sem canal):** a Capacidade de Voo (a característica é texto de mesa, a ficha mostra Voo 0), a
  imunidade de cena do Feitiço de Imobilizar, o "erro por 5 ou menos acerta um clone" do Um Punhado de Pelos (o bônus de Defesa
  está no Motor), o reviver da Memórias Esquecidas e a Restrição Amaldiçoada. O retrato não foi gravado: `portraitUrl` pede um link
  e o arquivo enviado era local.

---

## App Era de Ouro: o criador no celular, o que a camada de CSS não alcança (etapa E6, 2026-11-20)

A E6 (`docs/app-celular.md`) resolveu o criador no celular por fora, com uma camada de CSS presa a `[data-criador]`. Falta o que
pede mudar o desenho da peça, e não só a medida:
- converter as classes de texto miúdo (`text-[9px]`, `text-[10px]`, `text-[11px]`, cerca de 505 usos) para a escala do
  `DESIGN.md`, e então apagar a parte de texto da camada;
- os alvos estreitos que sobraram, medidos em 375 px: Perícias (37: a pontuação de Ofício e os rótulos de atributo entre
  parênteses, 27 a 31 px de largura), Aptidões (31: os botões de nível de 21 px de largura, numa linha de cinco) e Equipamentos
  (17: o − e o + da quantidade, 20 px);
- a métrica "abas inteiras" do `.audit/app-celular/medir.mjs` não serve mais ao criador no celular e pode virar "seções na folha".

## Lançamento público: domínio, nuvem e Encontros (2026-11-16)

No ar desde 2026-11-17 em `fichafm.com.br`. Guia em `docs/nuvem-supabase.md`, esquema em `supabase/esquema.sql`.

- Feito e conferido em produção (2026-11-17): domínio com HTTPS, login com Google e com Discord, ficha gravada e apagada na nuvem, provedor Email desligado no Supabase, faixa do endereço antigo e "Levar Minhas Fichas" (testado num Chrome de verdade; o navegador interno do Claude abre a janela na mesma aba e não serve para esse teste).
- **Não redirecionar** `grimorio-fm.vercel.app` para o domínio novo: o aviso dele leva as fichas por `postMessage`.
- **Falta testar:** a mesma ficha editada em dois aparelhos com a mesma conta.
- O Supabase tem uma conta de teste só com Google (`c98b4943…`) que guarda a ficha Teste Nuvem. O autor decide se apaga em Authentication, Users.
- No celular o título do cabeçalho do Dashboard já cortava ("Jo...") antes do alternador. Fica para uma revisão do cabeçalho.

## Rework dos Encontros: o que a etapa 1 deixou para as próximas (2026-11-18)

Plano em `docs/afty-encontros.md`, seção "Rework visual e de usabilidade". Estado em `PROGRESSO-REWORK-ENCONTROS.md` (pasta contêiner).

- **O cabeçalho ficou uma linha mais alto com a trilha** (82 px na Luta em 1440, 150 px em 375). A etapa 5 junta trilha e título no
  cabeçalho enxuto da Luta, e a 3 e a 4 fazem o mesmo na lista e no Planejamento.
- **`encontro-g2.css` vira `encontro.css` na etapa 3**, junto com a reestruturação do CSS (moldura e G2 embutida em blocos separados).
  Ficou fora da fundação para não misturar renomeação com a mudança de regra.
- **Sombras soltas e raio fora da escala** (achados do detector): `sala-ui.css:64`, o `.ec-registro-flutuante` e o `.ec-grupo` do
  `encontro-g2.css`, e o raio de 5 px da caixa de seleção. Viram token na etapa da tela de cada um.
- **Voltar do navegador no criador e na Ficha:** essas telas não têm caminho próprio, então o Voltar leva ao último caminho gravado
  (a lista, se a pessoa veio dela). A entrada própria no histórico para a Ficha Inteira aberta do Encontro é da etapa 5.
- **Suíte:** `t-reconciliacao-g00.mjs` já falhava antes do rework (1 de 335 arquivos na linha de base de 2026-11-18, e segue o único
  em 2026-11-23). Não é do Encontro e não foi investigado.

**O que a etapa 2 (modelo, 2026-11-23) deixou para as telas e para a Sala:**

- **Ligar nas telas (etapas 4 a 6):** o `registroEmOrdem` no Registro da Luta e no Finalizado (hoje eles ainda leem o `log` cru, e o
  Finalizado segue mostrando "Combate encerrado." acima de "Combate iniciado." até a etapa 6), o Voltar Turno no rodapé da Ordem
  (`podeVoltarTurno` diz quando fica apagado), o Ctrl+Z pelo `ultimaDesfazivel`, o campo Vida no Sem Ficha e as Criaturas Base no
  Adicionar do `/` (`inventarioComCriaturasBase`, só no `/`). O `App.jsx`, o `usar-encontro.js`, o `EncontroTela.jsx` e o `LutaDoMestre.jsx`
  ficaram de fora de propósito: o `main` remoto também mudou os quatro.
- **O marcador com Vida ainda some nas telas:** elas filtram pelo TIPO, e não pelo motor. `LutaDoMestre.jsx:48` (rótulo "Sem Ficha"),
  `:148` (`temNumero` exige não ser marcador), `:183` e `:542` (a seleção para a barra de grupo pula o marcador), `:318` (o meio mostra
  só "Combatente sem Ficha"), `EncontroTela.jsx:106` (o Finalizado não mostra a Vida dele) e `Planejamento.jsx:27`. A etapa 4 (campo Vida
  no Sem Ficha) e a 5 (Ordem e meio) trocam esses testes por "tem `vida`" (`campoDoEstado` ou `motorDe`). O derivado do `usar-encontro.js`
  já serve (o adaptador deriva sem ficha, `{ hp, pe: 0 }`). Nenhum caminho cria marcador com Vida hoje, então nada quebra antes disso.
- **Sala, etapa 7 (o SQL o autor cola):** o banco recusa tudo de marcador (`publicar_resumo` e `gravar_ficha` com "Combatente sem
  Ficha"), então a Vida do marcador não chega aos jogadores. Precisa do corte por Visão (Barra e Aberta, como a criatura) no
  `sala-projecao.js` e no `salas.sql`. O Voltar Turno na Sala publica os eventos de hoje (`turno`, e `rodada` com a rodada que voltou,
  que o Registro público lê como rodada nova): um evento próprio precisa entrar na lista de `gravar_operacao` (`'comecar', 'turno', ...`).
  A pilha é só do Mestre: o jogador desfazer a própria mudança no próprio personagem, na Sala, também é da etapa 7.
- **Diálogo fechado pelo Esc deixa uma entrada morta no histórico, no `npm run dev`** (visto na reconciliação de 2026-11-23): depois de
  abrir e fechar pelo Esc a confirmação do Encerrar, o primeiro Voltar do navegador fica no mesmo Encontro. A camada do Voltar do aparelho
  (`useCamadaDeVoltar`, etapa E2) empilha duas vezes no modo estrito do React, como o próprio `camadas.js` avisa. Não foi conferido no
  build de produção: conferir no `npm run preview` na etapa 8 (ou antes, se alguém mexer no `Dialogo`).
- **Reabrir sem o retorno exato** (Encontro Finalizado de antes de 2026-11-23, ou mexido depois do Encerrar): só religa a bancada. A
  Expansão, o Invencível e as ações de Addon que o Encerrar desmanchou não voltam, e a Exaustão que ele cobrou fica.

## Encontro Unificado e Sala: o que ficou aberto (atualizado em 2026-11-18, fim da 8a)

O Encontro novo e a Sala estão feitos e documentados (`docs/afty-encontros.md`, `docs/nuvem-supabase.md`). A revisão final (8b) foi feita em 2026-11-18. O cadeado saiu
no mesmo dia. Plano em `C:\Projetos\Grimorio\PLANO-APROVADO-ENCONTRO-UNIFICADO-SALA.md`.

- **Antes da Fase 2 rolar o ataque de criatura contra personagem**: `sessaoParaODono` (`sala-oculto.js`) tira o detalhe da rolagem do histórico só quando o autor é
  Oculta. Com criatura em Só Nome ou Barra, o rótulo e a fórmula ficariam no histórico do dono, e o Registro público os corta. Hoje nenhuma operação sobre personagem
  leva `entrada.rolagem` de criatura.
- **RPC repetida na ligação do Mestre**: `definirVisao` e `adicionarCombatente` (nome e lado) em `sala-encontro.js` não deduplicam como `publicarResumo` e
  `gravarEstado`. A sincronização roda a cada 60 ms e repete a chamada até o retrato receber a linha nova. Só custo de rede (o banco não muda).
- **A ficha editada NA MESMA ABA da Sala não sobe** (o espelho só relê as fichas no evento `storage`, que só vem de outra aba). Hoje a tela do jogador grava tema,
  preferências e invocações pelo `useCreatureStorage` da própria aba. Dar ao espelho um "conferir fichas" chamado quando a lista da aba muda.

- **Fase 2 de automação dos usos contra inimigos.** Rolagem de ataque com um ou vários alvos, acerto contra a Defesa, dano por tipo abatendo a RD pela aba Defesas,
  crítico e área com TR. Tudo por **pedido** com Aceitar ou reação e Desfazer. O Mestre configura por Encontro, o jogador desliga nas próprias rolagens e o alvo
  confirma antes. A configuração Automação do Encontro aparece como Em Breve.
- **Fase 3, bem mais tarde: VTT com mapa e tokens.** Nada foi construído. O id estável do combatente e o registro de operações já servem de base.
- **Registro das ativações de regra da 2.5.2 no Registro do Encontro.** O retorno de uso some em 2,6 s e a frase fica só no `combatLog` do estado da criatura, que
  nenhuma tela mostra.
- **Gravadores do personagem ligado na G2 embutida.** Tema, preferências do cabeçalho, Espinho, pacotes, recurso próprio, invocações e
  Fundamentos perdidos só agem quando a prop vem. Na 6a e na 6b nenhum é passado (na tela do Mestre a ficha é do jogador). Decidir com o autor.
- **Quem aplicou nos Efeitos e condições da G2.** A operação já carimba `aplicadorId`. Na 2.5.2 o painel mostra "De X" e tem o seletor
  Aplicado Por. Na G2 embutida falta mostrar de quem é cada duração e escolher quem aplicou.
- **Código morto do Encontro de antes.** `AftyEncontro.jsx`, `AftyEncontros.jsx`, `PainelDeCombatente.jsx` e `usar-encontros-afty.js` não são
  mais renderizados por ninguém (o `App.jsx` usa as telas novas). `usar-encontro-afty.js` ainda é importado (`derivarComCache`, `PATCH_SESSOES` nos
  asserts). Decidir depois da 8b se saem, junto com `CHAVES_COM_TELA_ANTIGA` e `telaAntigaDesligada` de `listas.js`.
- **`onGoToMestre` e o botão Mestre ficaram no `Dashboard.jsx`** (`src/components/`, somente-leitura), sem uso. Tirar só com o autor.
- **Pedido com vários alvos.** Hoje a ação em grupo do jogador vira um pedido por alvo. O cliente (`sala-encontro.js`)
  já põe cada pedido pendente da Sala nos pedidos do Encontro do Mestre e responde pelo `responder_pedido`.
- **O que as telas da Sala não provaram com duas contas.** Só há duas contas de teste (Mestre e um jogador), então ficaram só nos asserts (`t-sala-jogador`): o jogador
  aceitando o pedido de um colega, a Ficha de colega compartilhada (dar e tirar) e o Aceitar pelo Jogador no Mestre. Conferir na primeira Sala com dois jogadores.
- **O co-Mestre não tem tela de luta.** Quem foi promovido entra pela tela do jogador (sem ficha, com a rolagem escondida no Registro) e não conduz turno nem
  iniciativa, que seguem com quem criou.
- **A Ficha de colega abre só leitura pela G2 embutida**, com os controles à vista e sem efeito (a função de gravar não faz nada). Um modo de leitura de verdade na G2
  é trabalho à parte.
- **A clássica (`?ficha-g2=0`) ignora `naSala`** e ainda mostra o Encerrar Meu Turno dela dentro da Sala.
- **Co-Mestre: turno e iniciativa ficam no aparelho de quem criou** (autor, 2026-11-18, "Mexe nas Fichas"). O co-Mestre lê tudo e mexe nas
  sessões. A estrutura da luta (iniciativas, Abatido, Fora da Ordem, log) não está no banco.
- **Reforços no meio da luta não começam o combate da ficha** (Encontro local, comportamento da 6a): o `ADICIONAR` do redutor não chama o
  `iniciaCombate`. Na Sala, o personagem que chega com a luta começada começa (`sala-encontro.js`, passo 1b). Decidir se o local acompanha.
- **O mesmo Encontro aberto como Sala em dois aparelhos do Mestre** teria dois publicadores. Não tratado: a Sala é do aparelho que tem o
  `segredo` (o Encontro com `sala.segredo`), e o outro aparelho da mesma conta, que recebe o Encontro pela nuvem pessoal, também o tem.
- **`afty_salas_recebidas_v1` só cresce.** Um `{ id }` por Sala fechada recebida. Dá para podar o que passou dos 14 dias guardados.
- **A recuperação do ausente roda em toda abertura do App com conta** (uma chamada `minhas_salas`). Aberta a todos desde
  2026-11-18: conferir o custo nas primeiras semanas.
- **O contador de erros (`missCounter`) não tem botão na 2.5.2.** O motor e o redutor abatem a criatura em 3, mas nada no painel altera o
  contador (só a Característica "Fluxo" o lê). Não ligar botão sem perguntar ao autor.
- **Duração do Pacote para Aliados pelo emissor.** Hoje conta como do receptor que ativa o pacote, conforme a decisão de 2026-11-17.
  O `emissorId` identifica a ficha da biblioteca.
- **Registro da migração perdido.** Sem `afty_encontros_site_migracao_v1` (aparelho limpo e sem nuvem), o Encontro migrado que a pessoa
  apagou volta, porque a chave antiga ainda o tem. Decidir depois da 8b se vale apagar a chave antiga depois de um tempo.
- **Playwright fora do `package.json` e agora fora do `node_modules`.** Só os navegadores continuam instalados. A 6a instalou o módulo no
  scratchpad da sessão. Os roteiros de `.audit/` que importam `playwright` não rodam até alguém decidir onde ele mora.

## Recurso próprio e tema de duas faces: o que ficou aberto (2026-11-16)

Feito na sessão do dia (ver `docs/afty-status.md`). Ficou de fora:

1. **Custo do recurso próprio cobrado pela habilidade.** O autor pediu que cada habilidade declare o custo em Calorias e que o uso cobre
   sozinho. Hoje o gasto é manual, pelo painel da barra. É trabalho de motor: onde o custo é declarado (criador de Habilidade e de Feitiço),
   quem cobra (os verbos de uso da mesa, com `opId` e estorno) e o que acontece sem saldo.
2. **Recurso próprio fora do G2.** Não aparece no painel de combatente do Encontro, na ficha clássica nem no criador (a definição só se
   edita pelo menu da Ficha).
3. **Asserts.** `recursoProprioDe`, `proprioDe` e `alteraProprio` não têm assert. O `temDuasFaces` e o `duracaoDaVirada` ganharam o
   `t-tema-estado.mjs` em 2026-11-26.
4. **Pergunta ao autor:** mais de um recurso próprio por ficha? Hoje é um só (`creature.recursoProprio`).

## Ficha Final: o que a consulta de Interlúdios, Votos e Resistências deixou aberto (2026-11-14)

A leitura entrou (ver a sessão do dia em `docs/afty-status.md`). Do plano aprovado ficaram de fora:

1. **Operações dos Votos na Ficha.** Realizar, quebrar, desfazer, cumprir contrato e responder participante existem em
   `ficha/ficha-votos.js` (com `opId`) e nenhuma tela os chama. O desenho proposto era uma aba Votos que só aparece com
   Voto na ficha, com o Voto realizado também como cartão nos Ativos de Efeitos.
2. **Botão de Interlúdio ao lado do Descanso.** Um painel no formato do `BotaoDeDescanso.jsx` com o progresso dos
   treinos e da Forja, a produção de itens (núcleos do CX5) e os Votos que vencem "até o próximo interlúdio"
   (`votosNoInterludio`).
3. **A Forja na consulta.** A aba Interlúdios do criador tem a Forja e a Ficha ainda não mostra os itens forjados.

## Ficha Final: o G2 e o CSS Personalizado, achados do tema da Ignia (2026-11-12)

Onze problemas do app (barras grudadas que viram retângulos sobre fundo não chapado, a barra de rolagem cobrindo o fio do cabeçalho, `.afty-cabecalho` que não repinta o cabeçalho do G2 e existe em dobro, fonte das abas que derruba a rolagem para a linha de baixo, barra de título quadrada em Habilidades, Guarda colada na placa, e lacunas do contrato e do Prompt IA), mais as pendências do tema e da bancada. O registro completo, com arquivo e linha, e os prompts prontos para o Opus (correções do G2) e para o Sonnet (contrato, bancada e conferência) estão em `docs/tema-g2-problemas.md`. Nada foi corrigido no app: o tema `docs/tema-ignia.css` contorna tudo por CSS, três vezes com classe interna.

**Atualização de 2026-11-14 (Opus):** A1 a A5 e A7 corrigidos no app, A6 não reproduz. O autor respondeu as seis perguntas (registro em `docs/tema-g2-problemas.md`, "Respostas do autor") e o A7 foi aplicado no app. Continuam abertos A11 e as pendências do tema (Parte B).

## Estados da Alma: leituras adotadas para confirmar (2026-11-09)

Os Estados da Alma estão automáticos (ver "SESSÃO DE 2026-11-09 · ESTADOS DA ALMA" em `docs/afty-status.md`). Três
leituras minhas esperam o autor:

1. Exatamente em 75%, 50% ou 25% o Estado é o de cima (Estável, Danificado, Instável). O Livro p.312 diz "acima de 75%"
   para o Estável e "abaixo de 75%" para o Danificado, e deixa a fronteira sem dono.
2. "Todos os testes e rolagens" é Ataque, Resistência, Perícia, Iniciativa e Teste de Morte (a mesma leitura da
   Exaustão). Dano, Defesa e CD não levam a penalidade.
3. Em 0 de Integridade só o Estado Destruído acende. A morte fica com a mesa. Ligar o descanso longo à Alma
   (`recuperaAlmaPorDescanso`) segue pendente.

---

## Ficha Final no celular: o botão Livros vira aba na borda (2026-11-08, resolvido na Ficha clássica e, em 2026-11-19, na G2)

O botão flutuante do Livro de Regras (`PdfFab.jsx`, em `src/components/`, somente-leitura) cobria o bônus da perícia, o custo de PE e o Crítico na borda direita. Resolvido só em CSS, sem tocar o componente: no celular (até 640 px), dentro da Ficha clássica, ele fica fechado como uma aba de 28 px na borda e volta ao lugar de sempre ao abrir a pilha. Em 390x700 e 360x640, nas abas Ações, Habilidades e Perícias, os alvos cobertos pelo botão foram de 0 a 10 por aba para 0, nas duas rotas. A regra se pendura no `aria-label` (`asserts/t-livros-aba.mjs` avisa se ele mudar).
Na G2 a aba entrou em 2026-11-19 (etapa E5 do app, decisão do autor de 2026-11-18), pela mesma regra sem o filtro da estrutura.

## Ficha Final: G2, aba Efeitos, o que a critique de 2026-11-09 deixou aberto

**Catálogo:** itens de Aptidão (por exemplo Aura Controlada) mostram só "Para Usar, Siga a Regra Completa", sem botão, no mesmo catálogo de itens com "Ativar". Um rótulo curto como "Só Consulta" ajudaria, mas é texto novo e fica para o autor decidir. Em 390 px a busca corta o placeholder ("Buscar pelo nome ou pela fir") e a fileira de filtros do catálogo passa da tela.
**Cabeçalho G2:** em 390 px os valores colapsam em "Mais 3 valores" sem dizer quais (o resto do cabeçalho do celular foi refeito na etapa E5 do app, 2026-11-19). "Histórico" (menu da barra) e "Histórico da Sessão" (pé da aba) são dois nomes para coisas diferentes.
**Livros:** a aba recolhida do botão Livros vale só na Ficha clássica. A G2 mantém a trilha de 72 px do autor, e o botão volta a cobrir a borda direita nas abas dela.

## Ficha Final: seleção e aviso em faixa lateral no G2 (2026-11-08)

O detector do Impeccable marca seis bordas laterais (`border-left` de 2 e 3 px) em `abas-g2.css` e `efeitos-g2.css`, mais as cinco de `ficha.css` que já constavam. Em todas a faixa carrega estado (item selecionado, aviso, condição). Nenhum ignore foi gravado: só trocar ou ignorar com o aval do autor.

## Pacote privado da mesa: verbos genéricos que faltam (2026-11-07)

Prontos: marcas de Origem, `contar()` e `tem_*` no montante, grupo de Talento por Addon, vaga de Talento por grupo e a troca fixa de atributo de perícia por Origem. Faltam, na ordem do plano:

- `bonus.passo` no `distribuir` de Origem (alocação em passos de 2, senão 2+2+1+1 passa).
- Opções geradas de catálogo em escolha de Addon (`gerarOpcoes`: perícias, Testes de Resistência e ataques).
- Contagem de marcas exposta no `derived` com as partes, para o hover.
- Requisito de Talento por marca (`{ tipo: "marca", marca, min }`), que desconta o próprio Talento.
- Origem sem Alma (`semAlma`): varredura do que é ligado à Integridade, mostrar a lista ao autor antes de vetar. Decidido: esconde e deixa inerte, `Alma Livre` fica de fora.
- Aviso por pacote para limite de atributo (`avisos`).
- Corrupção visual: a régua, o campo do pacote e as camadas das quatro telas estão prontas (V8). Falta conferir o painel do combatente do Encontro no navegador, o reset de impressão com o tema do usuário por cima, um interruptor de reduzir por quem vê e a medição de pintura em build + preview.
- Aviso do validador contra vaga que lê `contar()` (seria circular).

O conteúdo da mesa é privado e não é citado aqui.

---

## ⚠ DESCARTADO PELO AUTOR: Corpo Amaldiçoado Mutante (2026-10-30). NÃO IMPLEMENTAR

**O Corpo Amaldiçoado Mutante (Livro p.39 a 41, os três núcleos) foi abandonado e excluído do site em
definitivo.** Decisão do autor durante o CL2: *"Desisto de Corpo Amaldiçoado Mutante, cancela tudo que
foi feito e EXCLUI isso do site de maneira permanente. E coloca um aviso para o próximo que tentar
programar isso, DESISTIR DA IDEIA E IR FAZER ALGUMA OUTRA COISA."*

Quem encontrar o Mutante num prompt, numa análise ou num lote (CL2, CX2, CX6, N01 da análise de 29/10):
**desista da ideia, pule a parcela e vá fazer outra coisa.** Não reabra, não pergunte de novo, não
recoloque a origem no catálogo. A entrada `corpo_amaldicoado_mutante` saiu de `afty-origens.js`, os quatro
registros dela no `inventario.json` do G00 viraram `REMOVIDO` com justificativa, e
`asserts/t-mutante-descartado.mjs` falha se ela voltar. Continuam valendo e não são o Mutante: os
`multiplosNucleos` das invocações, a Anatomia Carapaça Mutante e a origem Maldição.

## Livro de Regras: lacunas confirmadas na análise aprofundada (2026-10-29)

**Onde:** [análise](revisao-livro-regras/10-analise-aprofundada-2026-10-29.md),
[matriz dos Talentos](revisao-livro-regras/11-matriz-talentos-2026-10-29.md), evidências em
`.audit/livro-20261029/`. A análise não altera os estados dos lotes da campanha de automação.

**Situação:** análise histórica de 29/10, com parcelas de CX1 implementadas e verificadas nesta sessão.
Entrega e contratos: [CX1](revisao-livro-regras/entregas/CX1.md). As demais lacunas continuam ativas.
Pendências novas ou detalhadas que não devem ficar escondidas no histórico:

- Produção adicional do Mestre da Criação: o procedimento de CX5 existe (`afty-producao.js`, +2 testes por foco de Criação de Itens) e falta a tela do Interlúdio. As duas escolhas de Ofício e a cura com usos do Adepto de Medicina foram ligadas e verificadas por CX3. Benefícios de clãs e origens seguem as parcelas específicas de CX2.
- Regeneração Passiva calculada sem operação de rodada. Dano Passivo convertido em média fixa sem preservar Durante/Após e dados. Confirmar a simplificação ou ligar a rolagem fiel.
- Reinvocação após dissipação por dano sem espera até o próximo turno (p.257).

**Precisa:** implementar e verificar por grupos de dependência indicados na análise. As entradas já existentes de
Marca Registrada, excedentes de Aptidão, Temporários, Golpe Especial, Controlador, Votos, descanso, CD, treinos e G2
continuam com suas decisões e escopos, sem duplicar suas perguntas aqui. Exaustão está na p.324, efeitos de crítico
na p.308 e prosa dos Auxiliares nas p.215 a 227: não é mais necessário solicitar esses textos ao autor.
Potencial Físico 2 já concede dois pontos por escolhas restritas aos físicos, com salvamento e retirada da etapa verificados por CX3.

**Verificação CX1:** base local e remoto iguais em `d6d6dd77`. Linha inicial 241/243 arquivos aprovados.
Resultado atual: 243/244 arquivos e 14.876 asserts nos arquivos aprovados, build e eslint Afty aprovados.
O lançador de Prodigio e a expectativa obsoleta de 32 remendos foram corrigidos. Existem 33 remendos.

**Pendência de fechamento CX1, reconciliação G00:** o assert agora alcança uma rejeição correta:
1.235 chaves vivas sem fonte individual em `docs/revisao-automacao/fontes.json`, 863 delas em
addons/heranças. Inclui conteúdo anterior e as entradas novas de CX1. Coleta sem erros.
Reconciliar inventário, donos e fontes pelo protocolo vigente, preservando estados e histórico,
antes de encerrar CX1. Não remover a exigência do assert nem atribuir fontes genéricas para passá-lo.
Evidência detalhada em `.audit/cx1-20261029/fontes-pendentes.json` e na entrega de CX1.

**Último corte concorrente:** após a entrada dos módulos de CL1, a repetição listou 244 arquivos
e aprovou 242, com 14.843 asserts nos aprovados. Além de `t-reconciliacao-g00`, falhou
`t-revisao-g00`: os novos `ficha/ficha-acoes.js`, `ficha-uso-estado.js` e `ficha-uso.js`
ainda estavam sem classificação no controle G00. Não foram editados por CX1. O resultado
243/244 acima identifica a conferência de CX1 anterior a essa entrada, não a árvore inteira
de CL1 em andamento. Novos asserts de CL1 surgiram depois da lista inicial do lançador.

### Divisão de execução: Codex e Claude (2026-10-29)

**Plano vigente: nove lotes grandes, seis do Codex e três do Claude.** Substitui a divisão anterior de 31 lotes,
reduzida a pedido do autor. Todo o escopo anterior foi preservado dentro dos blocos abaixo.
CX1 está implementado e validado nas parcelas de produto, com fechamento dependente da reconciliação acima.
CL1, CL2 e CL3 entregaram seus núcleos, conforme os registros de entrega, com ligações de tela
ainda atribuídas ao Codex. CX2 tem implementação parcial entregue em 2026-11-01. Os demais
lotes mantêm o estado específico registrado abaixo.

**Prompts para chats novos:** [índice dos nove prompts completos](revisao-livro-regras/prompts/README.md).
Antes de programar, cada responsável deve confrontar o pedido com livro, decisões e implementação atual,
reproduzir os casos por um percurso válido e apresentar o diagnóstico. Achados antigos são hipóteses a revalidar.
Depois, executar as parcelas confirmadas, sem pedir aprovação genérica adicional. A criação dos prompts não
altera os estados dos lotes nem inicia outros chats.

Codex assume o maior volume de correções, conteúdo, interface, integração e conferência. Claude entrega os
mecanismos de maior complexidade, com modelo, operações, testes e instruções para ligar o conteúdo às telas.
As parcelas internas são um checklist do lote, sem criar outra fila de pequenos lotes.

**Referências:** [análise completa](revisao-livro-regras/10-analise-aprofundada-2026-10-29.md),
[matriz dos Talentos](revisao-livro-regras/11-matriz-talentos-2026-10-29.md), AGENTS.md e guias específicos.
Fonte do livro: SHA-256 `1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a`.

#### Claude: três lotes grandes de mecanismos complexos

| ID | Lote | Escopo e entrega | Dependências |
|---|---|---|---|
| CL1 | Motor de uso e combate, núcleo entregue | Operações de uso, ataque, dano, ações, eventos e concentração entregues. Integração geral das telas segue em CX6. CX2 consome os verbos de origem | Contratos e limites em `entregas/CL1.md` e `afty-motor-uso-combate.md`, sem certificação por outro lote |
| CL2 | Vida, morte e Alma | Núcleo entregue em 2026-10-30: saldo negativo (N09 e N10), Portas da Morte, estabilização, dano massivo, Ferimentos Complexos, TR de Integridade e cura de Alma, Dados de Vida. **O Corpo Amaldiçoado Mutante saiu do escopo: abandonado e excluído pelo autor, ver o aviso abaixo.** Falta ligar as telas de ação (Codex, CX6) e as perguntas de CL2 abaixo. Lote não encerrado | Contrato em `afty-vital.md`. Registro em `entregas/CL2.md` |
| CL3 | Invocações, Domínios e Votos, núcleo entregue | Núcleo entregue em 2026-11-01: Votos (tipos, pesos, prazo, ruptura, histórico, Restrição Congênita), Confronto e Contestação entre dois participantes, paredes, Cortinas e Cesta Oca de Vime, Dano Adicional no próximo ataque, prejuízo por repetição, Forma de Arma e estado de sessão na Característica Livre. Falta ligar as telas (Codex, CX6) e as perguntas de CL3 abaixo. Lote não encerrado | Guias em `afty-votos.md`, `afty-dominio-confronto.md` e na seção CL3 de `afty-invocacoes.md`. Evidência e limites em `entregas/CL3.md`, sem certificação por CX2 |

**Encerramento do Claude:** cada núcleo precisa ter operações e persistência verificadas, testes relevantes e
pontos de integração documentados. A entrega deve ser utilizável pelo Codex sem reconstruir a regra ou criar
outro mecanismo equivalente. Decisões pendentes não impedem liberar as partes já definidas.

#### Codex: seis lotes grandes de conteúdo e integração

| ID | Lote | Escopo e entrega | Dependências |
|---|---|---|---|
| CX1 | Base e correções comprovadas, fechamento parcial | Correções de produto, contratos de ataque/mãos, testes e navegador entregues. Restante: reconciliação de fontes de G00, sem suprimir sua rejeição correta | Protocolo de reconciliação e donos/fontes confirmados. Entrega em `entregas/CX1.md` |
| CX2 | Origens, clãs e Anatomias, parcial entregue | Escolhas, cálculos e operações integrados à clássica e ao Encontro. Foco respondido e implementado. Restam as integrações especificadas abaixo. Mutante cancelado em definitivo | CL1 e CL2 consumidos. Temporários, cura e descanso gerais em CX4/CX6. Matriz em `entregas/CX2.md` |
| CX3 | Talentos, Especializações, Aptidões e Treinos | **Encerrado com entrega parcial por decisão do autor em 07/11.** O restante fica na seção [CX3 depois da publicação](#cx3-depois-da-publicação) | Retomada por item, conforme as dependências registradas na fila |
| CX4 | Feitiços e recursos temporários | Transformações com escolhas de atributo/TR, Regeneração Passiva, dano Durante/Após, aplicação/cura de condições e histórico de edição por nível. Penalidades dos seis níveis de Exaustão, PV/PE temporários, teto, substituição, exceções e expiração. Integrar cura, Dados de Vida e descanso aos percursos autorizados | CL1 e CL2. Dano Passivo, controle de edição, PV rolado, descanso e desconto de Shikigami obedecem às decisões específicas |
| CX5 | Inventário, itens, encantamentos e Interlúdios | Equipamento inicial, aquisição por missão/grau, carga/Intermediários, itens criados por Feitiço, Pulseiras, consumíveis, venenos e demais itens ativos. Os 16 encantamentos de uniforme/escudo. Adaptação, produção e criação de invocações, Focos, testes, vestígios, Mestre da Criação e Ferreiro. Conferir fontes externas/equipamentos próprios sem ampliar os escopos recusados | CL1 para consumo, CL2 para efeitos vitais, CX4 para temporários e CL3 para vínculos de invocação. Reutilizar as escolhas de CX3 |
| CX6 | Aliados, Controlador, telas e fechamento | Completar Pacotes/Aliados e poderes de Controlador, limites em campo/por Invocar, espera após queda, posição declarada, proteção, Frenesi e Companheiro. Integrar telas de uso, vida, Votos e Domínios. Conferir catálogos por cláusula, fontes, persistência/importação, Player/Afty, clássica/G2 autorizado e Encontro | Contratos de CL1 a CL3 e conteúdo de CX2 a CX5 conforme entregue. Integração e revisão são incrementais, com fechamento após os demais |

**Encerramento do Codex:** conteúdo chega à operação real e à interface, com fonte do número, salvamento e
contraprovas pertinentes. Conferir ambos os sistemas, testes, lint/build e navegador conforme a mudança.
As 412 células já conferidas e funcionalidades concluídas não são trabalho a reconstruir. Auditoria restante
é verificação, não indicação automática de ausência.

### CX3 depois da publicação

Em 07/11, o autor encerrou o lote com o escopo já entregue e adiou os
itens abaixo para depois da publicação. As reservas exclusivas de CX3
estão liberadas. A reserva de `afty-derive.js` pertence a CX6.
Os registros de execução mais abaixo são históricos.

| Frente adiada | Trabalho e dependências |
| --- | --- |
| **Aptidões e Treinos** | Integrar os sete módulos testados de Absorção Elemental, Auras por posição e destinatário, Golpe com Aura, Estímulo, Punho Divergente, Anti-Domínios e Teste de Morte em duas etapas. Aplicar os patches compartilhados conforme as decisões de regra. Preservar Treino Especial e Dados de Vida de Resistência 2. Registro de tentativas das Linhas segue condicionado à decisão já aberta. |
| **Feitiços, invocações e Domínios** | Vincular cobrança, rolagem, nível, tipo de efeito e alvos de Feitiços, inclusive em área, para Apaziguador, interrupções, Anular e Revestimento. Ligar ataques de invocação e Acertos Garantidos à janela prospectiva. Ligar abertura e Acerto Garantido físico de CL3 à Pétala. Vínculo de sessão e posição para Pacotes, incluindo o alcance temporário de Expandir Aura, dependem de CX6. |
| **Testes vitais e cura** | Oferecer escolhas antes das consequências de Morte, Ferida Interna, Alma e concentração, com os limites de Sorte, Indomável e Outra Chance. Ligar Resistência Completo à entrada de CX6. Completar curas externas, Medicina em Cura em Grupo e Regeneração, Sintonização em grupo e o gatilho de perda de PV de Fluxo Constante. Estender Aura Drenadora a mortes com autoria comprovada. |
| **Combate e classes** | Agarrar e Fuga com CL1, Adepto de Briga, Wrestling, Aparar e Devolver Projéteis, Golpear Brecha, Redirecionar Força, Deboche, Insistência e Explosão Defensiva. Interceptador e Protetor com alvo, posição e reação. Arremessador, Duplo e Empunhadura Dupla seguem as decisões por mão. Ligar Amplo, Impactante, Sanguinário e Lento. Completar os provedores de posturas, Saltador e Provocação e os acionamentos de Suporte, Restringido e Controlador. Companheiro Avançado segue em CX6. |
| **Talentos e encaixes entre lotes** | Rever as lacunas por cláusula na matriz dos 52 Talentos, incluindo Atenção Infalível, Determinado a Viver, Discurso Motivador, Adepto de Feitiçaria, Ocultamento, Resiliência Melhorada e movimento de Físico Aperfeiçoado. Conferir Marca Registrada, Familiaridade e Manual com CX2, temporários com CX4, e Artesão, Mestre da Criação, Dedicação, Primacial e produção com CX5. Ferramenta Amaldiçoada fica no lote posterior indicado nesta fila. |
| **Decisões de regra** | Prazo, segunda carga e demais casos de Absorção, composição de Macabra e manutenção pulada, relógio e dano misto de Punho, custo e empate de Anular, escalada e unidade de redução de Revestimento, contato físico e DOM da Pétala, d20 1 e cena de Resistência Completo. Mantêm-se as dúvidas registradas de Cobrir-se, Esquiva com Empolgação 1, Armas Absolutas, Adepto de Combate, Sintonização em Cura em Grupo, Imóvel da Tempestade, restos de Dragão e Raio Negro, Energia Reversa do Dragão, Provocação impossível, Atacar e Recuar, Pular e escopo de Golpe Especial. |
| **Validação da retomada** | Atualizar a matriz e as fontes por cláusula. Rodar os asserts afetados, a suíte, ordem de módulos, lint e build. Verificar Player/Afty, clássica, G2 autorizado e Encontro, incluindo custo, recusa, prazo, recarga e fichas antigas. Na última suíte passaram 306 de 308 arquivos. As duas falhas de G00 já existiam e também listam a classificação pendente dos sete módulos. O patch de classificação foi verificado em cópia. |

Detalhes, decisões e patches nos repasses de [CX3](revisao-livro-regras/entregas/CX3.md)
e [Aptidões e Treinos](revisao-livro-regras/entregas/CX3-aptidoes-treinos.md).
A [matriz dos Talentos](revisao-livro-regras/11-matriz-talentos-2026-10-29.md)
separa Livro, conteúdo adicional nativo e catálogos externos.

#### Ordem e trabalho em paralelo

1. **Primeiro:** Codex começa CX1 pela conferência da base. Claude já pode preparar CL1 sobre essa base identificada.
2. **Enquanto Claude faz CL1:** Codex conclui as correções de CX1 e adianta escolhas/contas independentes de CX2 e CX3.
3. **Enquanto Claude faz CL2 e depois CL3:** Codex avança CX2 a CX5 conforme cada operação é liberada.
4. **Durante toda a execução:** Codex integra e verifica em CX6. O fechamento final só ocorre quando todas as parcelas
   aplicáveis estiverem ligadas ou identificadas como decisão pendente do autor.

Uma dependência vale para a parcela que a usa. Não esperar o fim de um lote inteiro para consumir uma operação
já entregue e verificada. Também não marcar o lote inteiro como concluído quando só parte dele funciona.

#### Coordenação e decisões preservadas

**CX1: reservas liberadas em 2026-10-29.** Parcelas de produto entregues,
fechamento dependente somente da reconciliação acima. Lista de arquivos reservados,
alterados e liberados em `revisao-livro-regras/entregas/CX1.md`. Base observada:
`d6d6dd77a7999d0df0454eb58d62584c0f46a9a3`, sem mover HEAD.
Alterações preexistentes de Técnicas Marciais preservadas, com ajuste estreito
da contraprova de Passiva no assert, documentado na entrega.

**CL1: núcleo entregue, reservas liberadas.** Estado conforme a seção Liberação de
`revisao-livro-regras/entregas/CL1.md`. Integração geral de telas em CX6, mapa em
`afty-motor-uso-combate.md`, seção 9. O núcleo não foi reescrito por CX2.

**CL2: núcleo entregue em 2026-10-30, sem reserva em pé.** Registro em `revisao-livro-regras/entregas/CL2.md` e contrato em
`afty-vital.md`. Arquivos novos: `ficha/ficha-vital.js` (folha), `ficha-morte.js`, `ficha-alma.js`, `ficha-dados-vida.js` e seus asserts.
Editados em trechos pequenos: `ficha/ficha-sessao.js`, `ficha-especializacoes.js`, `ficha-dano-recebido.js`, `ficha-acoes.js`, `ui/vital.jsx`, a barra de PV
da Ficha clássica e do Encontro, e `afty-origens.js` (só a exclusão do Mutante). Os arquivos do CL1 que a nota acima ainda lista como reservados já
tinham sido liberados na seção Liberação de `entregas/CL1.md`.

**Perguntas ao autor (CL2), sem bloquear nada:**

1. Dano enquanto nas Portas da Morte: soma ao saldo negativo e dá uma falha por ataque? Adotado: sim (a pergunta ficou sem resposta).
2. Dano massivo: o saldo estritamente maior que o PV máximo mata, e o saldo acumulado também conta? Adotado: sim.
3. Cura que quita a dívida exatamente deixa o corpo em 0 PV estabilizado e agindo? Medicina e três sucessos deixam com 1 PV. Adotado: sim.
4. Ferimento Complexo: o gatilho conta o dano inteiro do ataque (casca de PV temporário inclusa)? Ferida interna tratada fica com CD 10 + nível? Adotado: sim aos dois.
5. A recuperação de metade do dano na Alma no descanso longo (p.311) deve ser ligada ao botão de descanso único? Hoje a função existe e não está ligada.
6. O Treino de Resistência 2 soma 2 Dados de Vida de que tamanho (o texto não diz)? Adotado: o do maior dado da pilha.
7. A CD do teste de Integridade antes do Dano na Alma é a da fonte do dano (o livro não traz uma)? Adotado: a operação exige a CD.

**Ligações para o Codex (CL2):** botão do teste de morte (`resumoVital(...).pode.rolarTesteDeMorte`), Medicina, escolha ou rolagem do Ferimento, lista de
ferimentos (tratar, permanente, recuperar), Dano na Alma com teste, cura de Alma, gasto de Dados de Vida, o aviso no cabeçalho da Ficha G2 e o mesmo
`ataqueId` em todas as instâncias de um ataque. Mapa em `afty-vital.md`, seção 5.

**CL3: núcleo entregue em 2026-11-01, sem reserva em pé.** Registro em `revisao-livro-regras/entregas/CL3.md` e contratos em
`afty-votos.md`, `afty-dominio-confronto.md` e na seção CL3 de `afty-invocacoes.md`. Arquivos novos em `ficha/`: `ficha-votos-regras.js`
(folha), `ficha-votos.js`, `ficha-barreiras-estado.js` (folha), `ficha-barreiras.js`, `ficha-dominio-confronto.js`, `ficha-invocacao-uso.js` e os asserts
`t-cl3-votos`, `t-cl3-dominios`, `t-cl3-invocacoes`. Editados em trechos pequenos: `afty-votos.js`, `afty-invocacoes.js`, `ficha-sessao.js`,
`ficha-uso-estado.js`, `ficha-concentracao.js`, `ficha-uso.js`. Nada no derive, nos efeitos nem no criador.

**Perguntas ao autor (CL3), sem bloquear nada** (cada uma está implementada na leitura mais conservadora):

1. Votos: os Contratuais sem limite de BT contra a p.350 (decisão de 2026-09-20 preservada). Romper um Voto Próprio Permanente não está escrito (a operação recusa). O custo de desfazer um Voto Temporário não tem número (texto da mesa). Quebrar um Voto com duração: o malefício vale direto até o interlúdio ("ao invés disso", p.351)?
2. Domínios: Expansão já ativa contra um desafiante com DOM **maior**: vale a regra geral (o maior vence, p.185) e não a Contestação (p.186)? O dano do usuário que também vai ao domo vale a metade, pela resistência do interior? Contestar um alvo sem barreira (Sem Barreiras) é possível? Condição que impede concentração derruba a Cesta Oca de Vime (a lista do CL1 nasce vazia)?
3. Barreiras: o custo da Cortina ("1 PE a cada 9 metros") arredonda para cima por bloco, mínimo 1? O texto não dá ação nem RD à Cortina (adotado: nenhuma ação registrada e RD zero). Parede e Cortina não têm duração no livro.
4. Invocações: "uso repetido" conta qualquer auxílio da mesma invocação ou só o mesmo benefício (`CONTAGEM_DO_PREJUIZO`)? O Dano Adicional é consumido no ataque declarado, acertando ou errando? A Forma de Arma sem a arma empunhada usa o acerto e o fixo do Ataque Básico do dono? A linha da Forma de Arma usa o fixo do dono, e não o bônus de dano da Ação Complexa?
5. A Restrição Congênita (limites de atributo, pontos recebidos, PV por nível) é validada e o balanço é calculado, mas **não chega ao derive**: só os efeitos escritos em cada lado do Voto entram no Motor.

**Ligações para o Codex (CL3):** Votos: `realizaVoto`, `quebraVoto`, `desfazVoto`, `avancaVotosNaRodada`, `votosAoFimDoCombate` e o botão do interlúdio
(`votosNoInterludio`), com `creature.votos` gravado pela tela. Domínios: `participanteDeDominio`, `resolveConfronto`, `iniciaConfronto`, `aplicaResultadoDoConfronto`, `reconciliaConfronto`,
`avancaContestacao` por par na virada de rodada, os cards de paredes, Cortina e Cesta, e `iniciaTurnoDaCesta` perguntando à mesa se o Acerto Garantido o
atingiria. Invocações: trocar o interruptor da aba por `usaAuxilioDaInvocacao`, mostrar `linhaDeFormaArma` nas Ações do dono e chamar
`registraAtaqueRealizado` com `invocacao:<id>` nas categorias dos ataques da invocação. O Pacote para Aliados ainda leva o auxílio sustentado SEM prejuízo.
Rotular `custo.pe.naoDescontado` como "PE Não Descontado". Mapas nas seções 6 dos guias.

**CX2: parcial entregue em 2026-11-01, reservas liberadas.** Diagnóstico inicial
de 29/10 preservado. Escolhas, cálculos, fontes e operações de origem na clássica
e no Encontro, sobre CL1/CL2 reais. Recarga diária manual incorporada. Matriz,
arquivos alterados, contratos, testes e limites em `revisao-livro-regras/entregas/CX2.md`.
Nenhum arquivo continua reservado por CX2. CL3 liberou seus arquivos antes da
classificação dos módulos novos. CX4 continua sem entrega local.

**Histórico de CX3, 2026-11-02 a 07/11.** Diagnóstico inicial publicado em 01/11,
retomado após liberação das reservas de CX2 e CL3. Arquivos reservados durante a execução: `afty-talentos.js`,
`afty-aptidoes.js`, `afty-treinamentos.js`, `afty-atributos.js`,
`afty-efeitos-conteudo.js`, `afty-efeitos.js`, `afty-combate-aptidoes.js`,
`afty-propriedades-armas.js` (somente preservar o mesmo projétil no redirecionamento da Aura),
`afty-combate.js`, `afty-habilidades.js`, `afty-cura.js`, `afty-schema.js`,
`afty-feiticos.js`,
`AftyCreatureBuilder.jsx`, módulos próprios `afty-conteudo-*.js`,
`ficha/ficha-conteudo-*.js` (incluindo `ficha-conteudo-posturas.js`, entrada e prazo das posturas próprias), `ficha/PainelConteudo.jsx`,
`ficha/efeitos/operacoes.js` (somente a entrada de Assumir Postura pelo catálogo G2),
`ficha/efeitos/g2-preparo.js` (contador da troca de postura, decisão de 06/11),
`ficha/efeitos/efeitos-dados.js` (somente leitura do prazo nativo de Assumir Postura),
`ficha/abas/AbaAcoes.jsx`, `ficha/abas-g2/AcoesG2.jsx`,
`ficha/ficha-sessao.js`,
`ficha/ficha-opcoes-derive.js`, `encontros/PainelDeCombatente.jsx`,
`ficha/ficha-rolagem.js`, `afty-condicoes.js`, `afty-pericias.js`,
`ficha/ficha-especializacoes.js` (Sobrevivente, regeneração própria de classe, imunidade a movimento forçado de Terra/Barreira e registro da postura Dragão no pedido de ataque),
`ficha/ficha-votos-regras.js`, `ficha/ficha-votos.js` e `docs/afty-votos.md`
(somente a exceção de conteúdo de Voto Malevolente sobre CL3),
`ficha/abas/AbaHabilidades.jsx`, `ficha/GrupoComSubAbas.jsx`, `ficha/ItemDeFicha.jsx`,
`ficha/abas/AbaPericias.jsx`, `ficha/abas-g2/PericiasG2.jsx`,
`ficha/abas-g2/rolagens-acoes.js`, `ficha/efeitos/ConsultaG2.jsx`,
`ficha/PainelDeRolagens.jsx`,
`encontros/AftyEncontro.jsx`, `encontros/usar-encontro-afty.js`,
`asserts/t-cx3-*.mjs` (incluindo `asserts/t-cx3-investida.mjs`), `asserts/t-talentos.mjs`, `asserts/LEIA.md`, `asserts/t-ordem-modulos.mjs`,
`afty-player.md`, `automacao-dsl.md`,
`afty-formulas-base.md`, `revisao-automacao/escopo.json` e `entregas/CX3.md`.
Reserva ampliada em 06/11: `revisao-automacao/fontes.json`, somente localização
individual das chaves de conteúdo de CX3, sem aprovação ou reconciliação global.
Núcleos CL1 a CL3 são consumidos, não reconstruídos. Sem promoção do G2.

**Coordenação CSS/editor encerrada, 2026-11-06.** O lote autorizado preservou
callbacks e controles de CX3. A reserva exclusiva de CSS sobre
`ficha/AftyFichaClassica.jsx`, `ficha/AftyFichaG2.jsx`, `ficha/efeitos/ConsultaG2.jsx`,
esta fila e `afty-status.md` está encerrada. CX3 pode voltar a editá-los,
reservando os que precisar. Os demais módulos e guias de CX3 mantêm suas reservas.

**CX3 retomou a edição desta fila e de `afty-status.md` após a liberação explícita
do CSS/editor.** Os cinco arquivos liberados preservam os ajustes de aparência e
persistência entregues. As duas apresentações e ConsultaG2 não exigiram nova
alteração para Investida, Intervenção, Versatilidade ou Análise Profunda.

Corte informado por CX3 durante este lote: Investida (110 verificações) e
Intervenção entregues com navegador Player/Afty, clássica/G2/Encontro e 1440/390.
Versatilidade também validada em 46 testes novos e navegador com uso, custo e
reload. Total específico informado: 1.271 verificações. CX3 continua em andamento.
Esse corte não é conclusão do lote nem certificação global.

Complemento de CX3: Análise Profunda (p.105) foi ligada ao teste nativo,
pagamento, Ação Comum e limite por criatura/cena, com conclusão separada
para permitir Sorte antes da descoberta. São 44 testes novos, classes agora
576 e total específico 1.315. Navegador Player/Afty no Encontro, 1440/390,
incluiu uso, resultado de duas características e reload. O lote segue aberto.

Complemento atual de CX3: Mobilidade Avançada usa o recibo real de queda do
aliado e a reação nativa, Voadora acrescenta seu grupo de dados na Investida
e Sobrevivente cura pelo início do turno, sem misturar Corpo de Aço. O
primeiro combatente também recebe esse início ao começar o Encontro.
Nove arquivos específicos passaram em 1.655 verificações, com navegador
Player/Afty, clássica/G2/Encontro e 1440/390 nos percursos aplicáveis.
Suíte completa: 273/275 arquivos, somente reconciliação e classificação
G00 reprovadas. Build, eslint Afty e ordem dos módulos aprovados. O lote
continua aberto pelas parcelas e decisões registradas, sem certificar CX5.

Adepto de Briga: Derrubar e Empurrar ligados ao acerto desarmado confirmado
sem dano, disputa em duas etapas e Ação Livre nativa, 72 verificações e
navegador. A opção Agarrar ainda depende do vínculo com quem agarrou e do
procedimento de fuga no início do turno do alvo. Não encerrar esse Talento
inteiro pela aplicação isolada da condição Agarrado.

Sintonização Vital (p.107) ligada às curas realmente aplicadas pelo cliente
de conteúdo, com metade anterior ao teto de PV e sem outra ação, por 3 PE.
São 80 verificações e navegador. Feitiços de cura e procedimentos sem
recibo tipado continuam dependendo da integração de seu provedor.

Incitar Vigor ligado à própria ficha e ao destinatário no Encontro, com
Dados de Vida de CL2, ação/custo do Suporte e transação sem cobrança na
recusa. Voto Malevolente ligado ao validador/realização de CL3, mantendo
as demais regras. CX6 precisa passar `ctx.talentos` acessíveis na
pré-avaliação e `derived` na realização ao ligar a tela do ciclo de vida.
Nenhuma tela de Voto foi certificada por CX3. Total específico atual:
12 arquivos, 1.813 verificações. O lote permanece em andamento.

Corte após Renovação pelo Sangue e Técnicas Agressivas de Escudo: 14 arquivos
específicos, 1.946 verificações. Escudo cumpre a decisão do autor, Caído
conserva o empurrão normal, disputa/aplicação separadas, Ação Bônus e dano
nativo. Pergunta encerrada e retirada. Renovação recupera um PE pelo
crítico ou abate real, preservando a concessão diferente de Base em Afty.
Navegador Player/Afty, clássica/G2 e Encontro nos percursos aplicáveis,
1440/390, com salvamento e recusa fora do próprio turno. Suíte completa:
278/280 arquivos, duas falhas G00, lint/build e ordem dos módulos aprovados.

Fortuna (p.76) ligada ao d20 individual, mantendo o maior, uma vez por dado
e metade de BT por rodada. Usa a escolha e postura nativas, inclusive
Imitação, e preserva a decisão das oito posturas de Invencível sob o Sol.
São 128 verificações específicas, total atual de 15 arquivos CX3 e 2.098.
Navegador Player/Afty, clássica/G2 e Encontro, 1440/390, com salvamento.
O reaproveitamento opcional de dano de Escudo também foi verificado,
92 verificações nesse arquivo. Infalível recusa dano de manobra.
A entrada e duração das posturas foram ligadas na continuação abaixo.

Após Fortuna, CX3 libera temporariamente `afty-derive.js` para a integração
concorrente de Controlador/CX6, sem liberar os demais arquivos próprios.
Sentinela foi ligado nos clientes de manobra, confirmação e controle de
conteúdo já reservados, sem alterar o derive. Oportunidade tem identidade
própria e o acerto reduz Movimento até o fim do turno do alvo. A outra
reação usa ataque real contra terceiro, sem virar oportunidade. São 92
verificações e navegador Player/Afty, clássica/G2 e Encontro, 1440/390.
Corte próprio: 16 arquivos e 2.190 verificações. Suíte: 283/285 arquivos,
somente as duas falhas G00, incluindo módulos concorrentes de CX6 ainda
sem certificação por CX3. Lint Afty, build e ordem aprovados.

Técnicas de Mobilidade ligada: disputa real de Reflexos ao atacar, uma
vez por rodada, proteção somente contra o oponente vencido. O preparo
da oportunidade lê o alvo antes de gastar reação e a confirmação repete
a checagem. **Decisão do autor, p.168:** termina no fim do turno em curso,
inclusive se atacar como reação fora do próprio turno. O Encontro guarda
o id e a sequência nativa desse turno e encaminha seu fim a CL1. São 82
verificações, total próprio atual de 17 arquivos CX3 e 2.272 verificações.
Navegador de apresentação clássica/G2 e operação no Encontro, Player/Afty,
1440/390, incluiu oportunidade bloqueada sem gasto, terceiro permitido,
salvamento e término fora do próprio turno. Pergunta encerrada.

Orientação anterior de reunir dúvidas ao final revogada pelo autor em 06/11:
pode voltar a perguntar durante o trabalho. Não presumir respostas para as
parcelas pendentes, continuar o trabalho independente.

**Complemento de CX3, imunidade a movimento forçado (p.76/121):** Terra,
Barreira e Terra do Ápice ligadas ao Motor e aos consumidores de Chicote,
Concussão, Briga Empurrar, Escudo e críticos de Bastão/Haste. Recusa antes
de cobrar ou aplicar efeitos, com revalidação da disputa salva. Cair ou
sofrer incapacitação encerra ambos os espaços de postura, inclusive na
leitura de sessão antiga. Levantar não os restaura. PV temporário manual
da Terra já existia e foi preservado. Ativação/duração geral continuam
em aberto. São 150 verificações específicas, total de 18 arquivos e 2.422.
Navegador: oito fichas clássica/G2 e quatro percursos no Encontro, Player/Afty
e 1440/390, com recusa sem consumo, queda e persistência. Corte completo
285/287, somente G00. Fontes localizadas por CX3: 76, sem aprovação global.

Posturas próprias (p.72/75/76): entrada/troca, Preparação Rápida, prazo CL1
e cancelamento por Empurrar entregues. São 200 verificações e navegador,
incluindo o Ativar G2 nativo sem segundo débito e a troca com novo uso,
ação e dez rodadas. As decisões estão encerradas, histórico em CX3.md.

Aura Redirecionadora integrada ao preparo e à confirmação nativos, 244
verificações e navegador, preservando falha/eventos de A e o mesmo projétil
na nova jogada contra B. Sem nova ação ou munição. Questões encerradas.
Ação Ágil integrada em Lutador/Restringido, 169 verificações e navegador
de 16 fichas/oito Encontros, sem duplicar Habilidades de mesmo nome.
Cortes integrado ao acerto com dano cortante efetivo, uma vez por turno,
até o início do próximo turno de quem o aplicou. Cópias do mesmo benefício
competem no grupo nativo, conservando seus prazos. São 90 verificações e
navegador de oito fichas/quatro Encontros, Player/Afty e 1440/390.
Corte próprio: 23 arquivos, 3.205 verificações. Última suíte encerrada:
290/292, somente G00. Fontes CX3 96. Restante do lote continua em andamento.

**Saltador Constante (Livro p.164), decisão de 06/11, integrada no Encontro:**
o bônus de +2 no ataque e o dano adicional de Força valem após qualquer ação
Pular que termine em alcance corpo a corpo. O segundo salto junto a parede
ou objeto permanece um benefício separado. Bônus apenas no primeiro ataque
contra esse alvo, confirmado pelo autor. As questões estão encerradas, assim
como a decisão da Investida (Movimento 9 resulta em 24 m).

**Pular, lacuna da tabela (p.303), decisão pendente:** não há faixa para
MOD FOR -3 e -2 entre as linhas -5/-4 (1,5 m) e -1/0 (3 m). Pergunta
enviada ao autor, sem inventar a distância dos modificadores ausentes.

**Provocação Desafiadora (p.164), decisão de 06/11:** os usos de Provocar
como Ação Livre, iguais à metade do modificador de Presença, voltam no
descanso longo. No Encontro, disputa, gasto, modo do ataque por alvo e
prazo pelo provocador foram verificados. A obrigação fica visível até um
ataque contra ele, mesmo se errar. Sem bloqueio de fim de turno nos casos
em que o ataque é impossível ou a origem não tem recibo de confirmação.

Postura da Lua (p.76): Andar/Desengajar como Ação Livre integrados, 92
verificações e oito fichas/quatro Encontros no navegador. Identidades de
Livre distintas, proteção de oportunidade até o fim do turno, sem PE.
Inclui Imitação, Mestre e Ápice. Corte próprio: 24 arquivos, 3.297
verificações, 103 fontes localizadas. Suíte completa 291/293, somente G00,
lint Afty e build aprovados. A reação agora está ligada à janela do ataque
com alvo do turno corrente no Encontro. Outros provedores continuam abaixo.

**CX3, integrações e decisões de reação pendentes.**

- Cobrir-se (p.178) tem a reserva avulsa até o fim do turno da fonte.
  Para ataques fora do turno da fonte, falta definir qual fim de turno
  encerra a reserva. Confirmar também se o +1 de Físico Amaldiçoado
  Defensivo com Cobertura Avançada (p.87) substitui o +2 ou se soma a ele.
  A combinação usa a faixa base até essa decisão.
- A janela recebe dano corporal de arma e dano secundário do Dragão
  com origem, alvo e turno conferidos no Encontro. Ligar invocação,
  Feitiço e Acerto Garantido quando entregarem recibo prospectivo.
- Esquiva (p.50) já usa o dado de Empolgação disponível. Confirmar o caso
  de Empolgação 1, quando a tabela ainda não fornece dado. Aparar Ataque
  (p.53) já disputa antes do acerto para as linhas corpo a corpo no
  Encontro. Confirmar se a resposta do defensor pode usar uma linha à
  distância. A extensão de Golpear Brecha continua pendente. Aparar
  Projéteis precisa do atributo-chave do Lutador e da identificação de
  projétil (p.53).
  Explosão Defensiva precisa integrar o deslocamento forçado e a
  concentração, além da redução de dano (p.84). Reações de aliados
  precisam de alcance e transação entre os participantes.
- Anular Técnica e Revestimento (p.182) aguardam aplicação de Feitiço
  com conjurador, nível, custo efetivo, conjunto de alvos e efeitos
  pendentes. Pétala (p.181) aguarda a abertura da Expansão por afetado
  e a instância física de Acerto Garantido com origem, nível de DOM e
  alvo. Os recibos parciais existentes estão no repasse de CX3.
- Expandir Aura (p.179) já mostra os alcances com manutenção. A aplicação
  dos efeitos em destinatários depende da posição. Confirmar o tratamento
  de rodadas de manutenção puladas além da cadência de CL1.
- Absorção Elemental (p.175) já deriva o grupo tipado quando existe
  carga. A entrada proposta lê dano já aplicado. Integrar a ativação
  à janela prospectiva depois de acertar prazo e destino da segunda
  carga. O prazo já foi perguntado ao autor.
- Treino de Resistência Completo (p.346) tem um cliente para o teste
  de morte e aguarda a entrada de CX6. Confirmar o d20 1 e o limite
  por cena fora do combate antes de ligar a tela.
- Punho Divergente (p.181) precisa definir de quem é o turno seguinte,
  a composição do dano misto e o conflito de Vulnerabilidade com
  Resistência. Para Anular Técnica, Revestimento e Pétala, conferir
  disputa, custo, manutenção, efeitos suprimidos e contato físico
  conforme as perguntas da seção 7 de `entregas/CX3-aptidoes-treinos.md`.

**CX3, decisões do repasse que aguardam revisão.** De quem é o turno
que encerra Imóvel da Tempestade? Como distribuir restos ímpares e
Energia Reversa no alvo secundário do Dragão? Sintonização Vital em Cura
em Grupo se conta por parcela ou pelo uso original? Como registrar
Provocação quando atacar é impossível? Ação de Atacar e Recuar, faixas
-3/-2 de Pular e prazo de Absorção Elemental já foram enviados.

**Dragão (p.76), entrega no Encontro em 07/11.** Fortitude e dano secundário
ligados ao recibo do ataque, com dois inimigos, Imitação, Ápice e ataque fora
do turno. Lua e Cobrir-se podem responder ao dano secundário conforme seus
gatilhos e o saldo de reação. Restam os provedores sem recibo e duas decisões
de mesa: distribuir
o resto de dois ou mais tipos ímpares e determinar a parcela de Energia Reversa
do Dragão contra um secundário que não seja Maldição. A recusa vem após o TR
em falha e preserva as duas sessões. Essas perguntas aguardam o autor acordar.

**Raio Negro misto (p.192 e p.307).** A confirmação nativa aplica as
parcelas quando o subtotal critável de cada tipo conserva a rolagem inteira.
Qual tipo recebe o ponto que sobra ao aplicar o piso global com dois
subtotais critáveis ímpares? O caso continua com resolução na mesa.
Recibos mistos antigos precisam da nova rolagem para publicar os subtotais.
O limiar dinâmico de Consciência Absoluta precisa de recibo de sessão.

**Retomada em 07/11.** Trabalho retomado por pedido do autor, com nova
continuação única às 12:00 no mesmo chat, horário de São Paulo. Novas
perguntas aguardam até o autor avisar que acordou.

**Cura em Grupo (p.191), entrega no Encontro em 07/11.** Uma rolagem e
divisão pela mesa, total conservado, aplicação conjunta e salvamento.
A interação de Sintonização Vital com uma rolagem de vários destinatários
continua pendente. Definir se o gatilho é por parcela ou pelo uso original.

**Absorção Elemental, p.175.** Prazo da carga entre combates e descansos
perguntado ao autor. CL1 limpa as pendências no fim do combate e no descanso.
O dano adicional pode usar grupos tipados de `afty-combate-aptidoes.js`.
O consumo de declaração em CL1 ocorre ao registrar o ataque resolvido,
inclusive o erro. Verificar esse percurso e aguardar a decisão sobre o prazo.

**Aura Drenadora (p.175), entrega em 07/11.** Ataque confirmado, Dragão e
Escudo concedem a reserva na morte atribuída ao dano. Provedores de morte
sem autoria verificável ainda dependem de integração. A queda a 0 PV não
é suficiente para a Aptidão.

**Pular e Saltador Constante, corte de 07/11.** Ação de Movimento, teste
opcional, queda e salto livre ligados às fichas clássica/G2 e ao Encontro.
O alvo corpo a corpo é declarado ao aterrissar. O bônus de ataque é
aplicado ao confirmar o primeiro ataque contra ele, inclusive o consumo
no erro. Provedores sem confirmação de ataque por alvo continuam na fila.
70 verificações, oito fichas e quatro Encontros no navegador. Corte de 28
arquivos, 3.536 verificações e 126 fontes. Reserva pontual da aba Ações
em `AftyFichaG2.jsx`, mantendo o acesso por `?ficha-g2=1`.

**Medicina Infalível (p.103), corte de 07/11.** A cura individual pode
aguardar a escolha de dados, com quota e aplicação nativas. A cura
final conserva a ação e o custo e serve de fonte para Sintonização.
A cura de Fluxo foi integrada no corte posterior. Cura em Grupo,
Regeneração e provedores externos aguardam o respectivo contrato.
São 63 verificações, oito fichas e oito Encontros somando os cortes.

**Devastação e Tempestade (p.76), corte de 07/11.** Devastação própria
usa pilhas por alvo no Encontro. Tempestade aplica Caído após Fortitude
do alvo de um acerto. O Imóvel contra alvo já caído ainda exige a
definição de “seu turno” e vínculo da condição. São 56 verificações e
oito Encontros. Corte de 32 arquivos, 3.703 verificações e 134 fontes.

**Concentrar Aura (p.176) e Fluxo Constante (p.190), corte de 07/11.**
A concentração usa Livre, restaura passivas na rodada seguinte e
acrescenta dado Energético após acerto. A bancada manual continua
disponível para simulação. Fluxo é cura própria e a Livre exclui a
Reação até o próximo turno do usuário. A cura individual de Fluxo
pode usar Medicina Infalível. Perda de vida segue declaração da mesa.
Corte de 33 arquivos, 3.751 verificações e 136 fontes.

**Decisão pendente de CX3, Atacar e Recuar (Livro p.55):** o movimento por
1 PE após acerto faz parte do acerto, sem outra ação, ou consome Ação de
Movimento ou Reação? O texto define até 4,5 m, afastar-se do alvo, uma vez
por turno e sem ataques de oportunidade, mas não nomeia a ação. Pergunta
enviada ao autor no chat de CX3, sem presumir a resposta de Outra Chance.

**CX5: núcleos entregues em 2026-11-06, lote ABERTO, sem reserva em pé.** Registro, matrizes
dos 48 Itens Especiais e dos 16 encantamentos, procedimentos e verificação em
`revisao-livro-regras/entregas/CX5.md`; contrato em `afty-equipamentos.md`, seção CX5.
Linha de base 264 de 265 arquivos, depois 272 de 274 (os 9 asserts novos `t-cx5-*` passam, 860
verificações). Arquivos novos: `afty-itens-uso.js`, `afty-encantamentos-ativos.js`,
`afty-producao.js`, `afty-equipamento-inicial.js`, `afty-armas-improvisadas.js`,
`ficha/ficha-itens.js`, `ficha-itens-feitico.js`, `ficha-itens-especiais.js` e
`ficha-encantamentos.js`. Os arquivos reservados por CX3 (derive, sessão, opções do derive,
criador, Encontro, Feitiços, `t-ordem-modulos.mjs`, `LEIA.md`, guias do Motor,
`escopo.json`) **não** foram tocados. Sem tela nova, sem promoção do G2.

**Pendências específicas de CX5 (ligações que dependem de arquivo reservado):**

1. **Telas, para o Codex:** seletor de perícia das Pulseiras no criador (`escolhaPericia` na
   entrada), botão Usar no inventário (`usaItem`, `bloqueioDeItem`), usar encantamento e
   cargas (`usaEncantamento`, `resumoDeCargas`), criar por Feitiço (`criaItensDoFeitico`),
   abas de Produção e Adaptação (`afty-producao.js`), equipamento inicial e conjunto de missão.
2. **Derive e sessão:** chamar `fichaComItensDaSessao` antes de derivar nas três telas; somar
   `focosDeProducoes` ao orçamento de Focos; ler `escudoSuspenso` na RD do escudo; a linha de
   ataque do escudo (`danoDoEscudoAtacando`); a mão livre do Intangível; o traço dos óleos no
   dano (`tracosTemporariosDasArmas`); trocar o botão de cura dos Símbolos e do Laço no card
   de Cura (`afty-cura.js`) pelo `usaItem`, para não haver dois caminhos.
3. **G00:** classificar os 9 módulos novos em `revisao-automacao/escopo.json`. Hoje
   `t-revisao-g00` está vermelho por isso (snippet em `entregas/CX5.md`). Não enfraquecer o assert. Registrar também os 9 asserts em `asserts/LEIA.md`.
4. **CX4 (sem entrega):** teto e substituição do PV temporário (Símbolo de Vida Absoluta). Os
   efeitos dos Níveis de Exaustão foram feitos em 2026-11-09 (ver "LEITURAS ADOTADAS: o que um Nível de Exaustão FAZ").
5. **Primacial:** o "desde que já seja treinado" só enxerga treino marcado na ficha ou dado pela Magistral, não o de Talento
   (provado com Tempestade de Ideias) nem, talvez, o de Classe. Fechar exige `resolveTestes` ou o derive.
6. **CX6:** efeito de item e de encantamento em OUTRA ficha (Bloqueador, Expansão de Escudo,
   veneno por Pacote). `aplicaVenenoNoAlvo` já recebe a sessão do alvo.
7. **Ferramenta Amaldiçoada (p.153):** o processo de duas rolagens com limite de falhas antes
   de quebrar segue sem procedimento de produção.

**Decisões do autor (CX5), 2026-11-06:** as 14 perguntas do lote foram respondidas, e a tabela completa está em `entregas/CX5.md`.
Já implementadas: consumível conta no conjunto de missão (kit não), Mestre da Criação com 2 testes a mais por foco, Exaustão automática da
Mistura Profana, todos os graus de Invocação para quem não é Controlador, vestígios por via, Adaptação sem recusa por pré-requisito,
`+Grau` de item de Feitiço como Ferramenta de Quarto Grau para cima, escudo com o maior nível, Impulso com a CD da ficha, Escaldante com
Fortitude, Laço da Vida zerando falhas e saldo, prazo manual para Debilitante e Injeção Estimulante, kit no conjunto, equipamento inicial
só no Personagem. **Decidido e ainda não implementado:** a Primacial conta todo treino, inclusive o de Talento e de Classe (exige
`resolveTestes` ou o derive, item 5 acima). Itens de Custo `implementado: false` continuam para depois. A Ferramenta Amaldiçoada (p.153)
fica para um lote seguinte.

Continuam sem resposta, e nenhuma foi decidida por CX5, as perguntas antigas de Intermediário na carga,
Grau do Player, Modular múltiplo e tipo de descanso do Ferreiro (`limiteDeMelhoriasDoFerreiro` recebe o
tipo de descanso como parâmetro).

**Integração de rerrolagens com consequências, CX3/CL1/CL2 (2026-11-06):**
Conceder Outra Chance não gasta ação, por decisão do autor de 06/11. Sorte,
Indomável e a rerrolagem do aliado precisam de uma escolha antes de os testes
de Morte, Ferida Interna, Alma e concentração aplicarem suas consequências.
Hoje os verbos desses núcleos rolam e resolvem na mesma chamada. Os clientes
de conteúdo não devem reescrever o dado depois mantendo uma consequência antiga
ou desfazê-la com outro cálculo. Falta essa etapa de escolha nos percursos
automáticos, preservando os usos e a identidade da operação.

**CX2: ajuste de Foco entregue após resposta do autor, 2026-11-01.**
Reservas novamente liberadas. Evidência do complemento em `entregas/CX2.md`.
Decisões recebidas: um dado no total, em um efeito/disparo escolhido, e Foco como
parte da criação em Dano na Alma, com benefício integral. Substituem a interpretação
anterior de Foco por disparo. Outros efeitos da p.215 conservam seu comportamento.

**Pendências específicas de CX2, implementação parcial:**

1. **Integração geral em CX4/CX6:** teto, substituição e expiração de PE temporário
   de Devorador/Expansão, Herança nos demais percursos de cura e dados extras do
   Físico Abençoado no descanso curto. Preservar a decisão vigente de descanso
   único e o escritor de temporários existente. As operações específicas já funcionam.
2. **Kamo:** rerrolagem permanece vinculada à decisão central de PV rolado,
   sem mudar a progressão fixa e sem nova pergunta duplicada.
3. **Addon Era de Ouro:** integrar Braços Extras ao gatilho já aprovado, mantendo
   o conteúdo do pacote. Detalhes na entrada específica do addon abaixo. As 15
   Anatomias nativas não substituem as Características Amaldiçoadas do suplemento.

Decisão encerrada: Alma Maldita e Energia Antinatural básica recarregam por **Novo
Dia manual**, separado de Descansar. Expansão de Reserva usa descanso longo.
Mutante está cancelado em definitivo, sem dependência de interface.
Decisões de Foco respondidas em 01/11 e implementadas: um dado no total em um
destino escolhido, com seleção persistida e aplicação na rolagem real. Em Dano
na Alma, Foco integra a criação e vale inteiro. Não restam perguntas de Foco.

- Antes de editar, registrar nesta entrada o lote em andamento e os arquivos reservados. Arquivos centrais e
  documentação têm um editor por vez. Não editar o mesmo arquivo simultaneamente, mesmo em regiões diferentes.
- Claude concentra os núcleos em módulos próprios quando adequado e documenta entradas, saídas, estados salvos,
  recusas e pontos de ligação. Codex coordena a maior parte da integração nos arquivos centrais e nas telas.
- Preservar trabalho local e compatibilidade de fichas antigas. Nenhum commit, push ou promoção do G2 está incluído.
- Dúvidas de regra entram na pendência específica já existente. Mantêm-se as decisões atuais sobre CD separada,
  descanso único, PV fixo/rolado, gastos manuais, acúmulo, Golpe/Sangramento, Dano Passivo, PE máximo de Shikigami,
  Grau/carga e as perguntas de Domínios, Técnicas Marciais, Pacotes e Linhas de Treinamento.
- O bloqueio de uma dessas decisões não bloqueia o restante do lote. Texto já localizado no livro não precisa
  ser solicitado novamente. Repartir trabalho não altera as regras nem concede exceção a AGENTS.md.
- Ao encerrar um lote, retirar a linha da fila ativa e registrar o ID, a entrega e a validação em `afty-status.md`.
  A divisão vigente fica somente aqui, os relatórios continuam como referência.

#### Correspondência com a divisão anterior

Este mapa conserva o escopo, sem manter os 31 lotes antigos como tarefas ativas.

| Lote atual | Absorve os lotes anteriores |
|---|---|
| CX1 | CO01 a CO06 |
| CX2 | CO07 a CO11 |
| CX3 | CO12 a CO14 e CO21 |
| CX4 | CO15 e CO16 |
| CX5 | CO17 a CO20 |
| CX6 | CO22 a CO24 |
| CL1 | CL01 e CL02 |
| CL2 | CL03 e CL04 |
| CL3 | CL05, CL06 e CL07 |

## Pacote composto privado da mesa: pendências (2026-11-01)

O pacote da mesa do autor é composto e PRIVADO: não está no app nem no repositório, é instalado por JSON em
`addons/privado/` (fora do git). O mecanismo está em `docs/afty-addons.md` e o conteúdo, as decisões e as medições em
um documento `docs/*.private.md` do pacote, que também fica fora do git.

- **Decidido pelo autor em 2026-11-01:** a maestria acima do 36 fica GLOBAL (toda ficha com ND 41 ou mais muda, tenha o
  pacote ou não), e a versão 1.0.0, que esteve pública desde o commit `d6d6dd7`, fica no histórico do git como está.
  Não reabrir nenhum dos dois.
- **Depois do deploy, colar o JSON na produção.** Sem isso as fichas que já tinham o pacote ligado ficam congeladas na
  cópia antiga (e com um pacote antigo de PV ao lado, o PV dobra).
- **Pacotes antigos.** Os 16 arquivos seguem em `addons/` porque fichas que não ligaram o composto ainda os usam e os
  asserts testam a mecânica deles. Apagar só depois que todas as fichas da mesa tiverem o composto ligado.
---

## Ficha Final: avaliação da Mesa e autorização para integrar as três abas do G2

**Redesenho do cabeçalho e de Perícias do G2 aplicado na prévia em 07/11, aguardando avaliação visual do autor.**
Relatório em `.audit/redesenho-g2-20261107/RELATORIO.md`. Para avaliar: retrato de 112 px (a clássica usa 216 px), botão dos Livros
sobre os botões de rolagem na borda direita, valores do cabeçalho com "+N" entre 721 e 1119 px, Crít 20 oculto nas Resistências.
Arquivos tocados: `ficha/efeitos/CabecalhoG2.jsx`, `ficha/efeitos/efeitos-g2.css` (só placa, retrato, recursos e quebras), `ficha/abas-g2/PericiasG2.jsx`,
`ficha/abas-g2/abas-g2.css` (só Outros e Perícias), `ficha/AftyFichaG2.jsx` (prop `abaInicial`), `asserts/t-abas-g2-previa.mjs` e o executor da prévia.
Alter Lucielos no telefone corta cerca de 7 px do medidor de Preparo, tema pede a própria passada no G2.
Integração nas rotas normais, promoção e publicação continuam dependendo de autorização própria.

**CSS/editor autorizados e entregues em 06/11.** Cascata das superfícies G2,
contrato semântico, fontes/cantos, legibilidade, teclado/foco, reset com
Restaurar, salvamento ao sair/recarregar e Alter responsivo corrigidos.
Guia em `afty-ficha-final.md`, provas em
`.audit/correcao-css-g2-20261106/RELATORIO.md`. Integração, promoção e publicação
continuam dependendo de autorização própria. Barra antiga preservada em 9/10.

**Revisão do Claude entregue em 05/11** (relatório
C:/Projetos/Grimorio/REVISAO-CLAUDE-G2-CSS-PERSONALIZADO-20261105.md, evidências em
.audit/revisao-claude-g2-css-20261105/). Não é autorização de publicação, nem
certificação das frentes de regras parciais, nem aceite visual. Pendências que
saíram dela, todas com prova no relatório:

- **Publicação:** fechamento recalculado em 06/11: 32 arquivos novos de `src/`,
  26 exigidos por imports e 6 sem importador. O hook `usar-gravacao-tema.js`
  integra os 26 obrigatórios. Recalcular perto do commit humano. Script e JSON
  em `.audit/correcao-css-g2-20261106/`.
- **Ligação das novidades ao G2:** com as três abas, a aba Ações já monta `PainelConteudo`
  (CL1 e CX3). `efeitos/operacoes-uso.js` (CL1, camada da mesa) está pronto e sem
  chamador, o aviso de vida do CL2 e o `PainelOrigens` do CX2 não existem no G2. Votos,
  Domínios, Dados de Vida e uso de invocação (CL3 e CL2) estão sem tela também na
  clássica. A ligação pede fonte compartilhada, não ordem de telas. CX4 a CX6 sem entrega publicada.

**Retomada em 05/11:** 52 asserts e build isolado novamente aprovados.
Prévia da 5330 reativada, sem integrar. Avaliação visual e autorização própria
continuam pendentes. Conferir integração na base atual, que recebeu outras
operações desde outubro. Registro em .audit/retomada-g2-20261105/RETOMADA.md.

Prévia isolada e os dois ajustes do aceite reconferidos pelo Codex em 22/10.
Retoque posterior das bordas concluído na prévia, registro em
.audit/ajuste-bordas-abas-g2-20261022/RELATORIO.md.
O autor pediu repensar o refinamento visual de Agora na Mesa. Nova composição
como seção única aplicada e conferida em 23/10, aguardando avaliação visual
do autor. Registro atual em .audit/mesa-unificada-g2-20261022/RELATORIO.md.
Não repetir a construção ou reconferência encerrada. Restante já aprovado.
Próxima etapa: autorização própria do autor para integrar Ações, Perícias e
Equipamentos nas rotas normais, seguida de verificação no destino real.
A autorização ainda não foi concedida. Não ligar a prop no App por conta própria.
Parecer e limites: C:/Projetos/Grimorio/REVISAO-AJUSTES-PREVIA-TRES-ABAS-20261022.md.
Prévia: http://127.0.0.1:5330/. Barra antiga 9/10 preservada.

## Ficha Final: integração e desempenho

### `ehPlayer` recebendo a ficha inteira
**Onde:** `ficha/ficha-recebidos.js` (`traduzir`) e `ficha/efeitos/ParaAliadosG2.jsx` (`exportar`).
**Situação:** `ehPlayer` espera o `rulesVersion` e recebe o objeto da ficha, então responde sempre falso. No Pacote
exportado por um personagem, o emissor sai como `afty`. Em Recebidos, a leitura de quem disputa com quem usa o grupo único
da criatura. A conta final é do motor. Visto em 2026-11-28 no export de um Personagem do `/Jogador`.
**Precisa:** trocar pelas chamadas com `rulesVersion` (ou `sistemaDaFicha`) e conferir o texto da disputa nos dois sistemas.
**Anotado:** 2026-11-28.

### Cliques da Ficha G2: o que sobrou depois de 2026-12-05
**Onde:** `ficha/AftyFichaG2.jsx` (`prepararCalculo` a cada mudança de sessão) e `ficha/efeitos/HabilidadesG2.jsx`.
**Situação:** a volta a Habilidades e a reaplicação dos Addons foram corrigidas (números em `docs/afty-ficha-final.md`, seção
"Desempenho nos cliques e na volta a Habilidades"). Sobram dois custos medidos no celular com CPU 4x: o derive de cada mudança de
sessão (cerca de 60 ms, o maior custo dos cliques fora de Habilidades) e cerca de 55 ms de JS para montar as linhas ao voltar à aba.
**Precisa:** confirmar com o autor, numa ficha real e com login, se a travada que ele sente mudou. Se ainda incomodar, medir antes de
escolher entre pintar antes de derivar (`useDeferredValue` na sessão, como na aba Buffs) e montar em duas levas as linhas fora da tela
(com todas montadas quando houver destaque da busca global).
**Anotado:** 2026-12-05.

### Pacotes para Aliados: revisão, aceite e o que ficou de fora
**Onde:** `ficha/pacotes-aliados.js`, `ficha/pacotes-familias.js`,
`ficha/ficha-recebidos.js`, `ficha/efeitos/ParaAliadosG2.jsx` e
`ficha/efeitos/RecebidosG2.jsx`.
**Situação:** implementado na prévia do G2. Revisão técnica das correções
PA-I1 a PA-I4 concluída pelo Codex em 20/10/2026, sem novo bloqueio identificado
na última correção. 750 asserts focados, 98 conferências de interface em
1024/1440 (22 dev, 76 produção), lint/build passando. Relatório atual:
`.audit/revisao-codex-pai4-20261020/REVISAO-CODEX.md`.
Os quatro defeitos saíram da fila de correções. Não refazer o lote.
**Precisa:** teste real do autor, com pacote exportado pelo suporte e importado
no aliado, ativação/desativação, rodadas e recarga. Confirmar as sete leituras
em PERGUNTAS AO AUTOR, sem tratá-las como aprovadas pela revisão técnica.
A decisão de cada benefício no próprio prazo já foi dada, antiga pergunta 8
resolvida. Clássica permanece padrão, G2 prévia.
**Cobertura separada:** ficam SÓ COMO CONSULTA (número mostrado, sem mudar a
ficha do aliado) os dados de dano de Feitiço Auxiliar, Comando Motivador,
Guarda Sincronizada, Inspirar Aliados, Elevar Sucesso, Motivação pelo Triunfo,
Apoio Focado e o bônus de Aptidão estendido do Estilo. Motivação pelo Triunfo
segue como consulta: o Pacote já entrega PV Temporário desde 2026-11-28, mas a
fonte dela não foi ligada a ele. Matriz e limites nos relatórios da entrega.
**Compatibilidade:** arquivo e instância antigos não são reescritos. Para
instância antiga sem contador herdado, encerrar e reativar. Reexportar/importar
quando a biblioteca ainda tem o prazo anterior às correções.
**Anotado:** 2026-10-19, pedido do autor depois da revisão técnica da integração.
Escopo adicional, não reabre os nove marcos técnicos anteriores do G2.

### Concluir e revisar o G2 antes de torná-lo padrão
**Onde:** `src/systems/afty/ficha/AftyFichaG2.jsx` e `ficha/efeitos/`
**Teste real (2026-10-21):** cabeçalho e corpo alinhados num contêiner comum
em Quad HD, com largura maior em telas grandes. Clique fora do detalhe na
completa fecha só a leitura. Compacta e consulta cabem no telefone. Correções
implementadas e verificadas pelo Codex, sem nova pendência de código neste
ajuste. 20 checks de interação, 17 medições de layout e 196 asserts focados
aprovados, lint/build limpos. Evidências em
`.audit/ajustes-teste-real-g2-20261021/`. Falta o autor atualizar a 5173 e
continuar seu teste visual e de sessão. Não declarar o marco 10.
**Situação:** integração preservada na prévia `?ficha-g2=1`. Por pedido
do autor, a ficha anterior é o padrão diário em Afty e Player desde 17/10/2026.
**Precisa:** teste final e aceite do autor, mais revalidação após eventual
integração do remoto antes de promover o rework. Retomada e progresso em
`C:/Projetos/Grimorio/RETOMADA-CLAUDE-FICHA-FINAL.md` e
`C:/Projetos/Grimorio/PROGRESSO-FICHA-FINAL.md`. Preservar a abertura clássica
durante esse trabalho.
**Anotado:** 2026-10-17, restauração do uso diário solicitada pelo autor
**Nota (2026-10-19):** integração feita (marcos 7 e 8). Seguem em aberto, sem
autodeclarar: revisão independente (9) e teste do autor (10).
**Revisão Codex (2026-10-19):** marco 7 entregue tecnicamente em prévia.
Marco 8 devolvido por G2-I1, marco 9 aguarda correção e conferência. Clássica
continua padrão. Em 42 operações atuais medidas não houve pausa de dois
segundos, com tarefas de 57 a 80 ms em alguns casos. Não declarar ausência
universal de tarefa longa nem aceite do autor. Evidências na pasta acima.
**Nota (2026-10-19, noite):** G2-I1 corrigido e saído da fila (módulo
`ficha/ficha-recebidos.js`, 47 de 47 no navegador, 52 asserts novos). Falta o
Codex reconferir o marco 8 e decidir o 9. O corte das fatias agora é previsivo
(`ficha/fatias.js`). Com dois registros de Catálogo fica uma tarefa de cerca de
54 ms, que é o derive síncrono do número pintado. O Encontro com Fonte Externa só
foi provado na função, sem caminho de interface.

**Reconferência Codex (2026-10-19):** G2-I1 encerrado. Marcos 8 e 9 concluídos
na base local, marco 10 aguarda o autor. São 36 conferências próprias de
interface, 303 asserts focados e 21 das funções do Encontro passando.
Relatório em `.audit/revisao-codex-g2-i1-20261019/REVISAO-CODEX.md`. O teste
real e a revalidação após integrar o remoto continuam antes da promoção.

### Fechamento funcional do G2: teste e aceite do autor
**Onde:** `ficha/AftyFichaG2.jsx`, `ficha/efeitos/` (módulos novos
`imitacao-logica.js`, `concedido-logica.js`, `buff-mesa-logica.js`,
`exaustao-logica.js` e os componentes `ImitacaoG2`, `ConcedidoG2`,
`BuffDeMesaG2`, `ExaustaoG2`)
**Situação:** implementado e verificado por Claude em 2026-10-20. Imitação,
Concedido pelo Mestre, Exaustão desde zero, Sangramento e buff de mesa rodam
no G2 (completa e compacta onde há ação), sem a Apresentação Anterior, que
fica no menu só como comparação. A pergunta de cobertura foi resolvida pelo
autor e a pendência técnica de implementação saiu da fila. Em Combate legível
no Minamoto, cabeçalho mais baixo em largura estreita e catálogo sem estouro
em 390 px entraram no mesmo lote. 124 asserts novos (`t-fechamento-g2`),
986 focados, suíte completa 224 de 226 (só as duas históricas), 387
conferências de interface por ambiente em produção e dev. Relatório:
`.audit/fechamento-funcional-g2-20261020/RELATORIO.md`.
**Revisão Codex (2026-10-20):** aprovada na base local, sem novo bloqueio
identificado. 986 asserts focados, 499 checks de interface executados,
495 efetivos após descartar quatro tautológicos, todos aprovados. Suíte
completa 224/226 com as duas falhas históricas, lint/build passando.
Relatório em `.audit/revisao-codex-fechamento-g2-20261020/REVISAO-CODEX.md`.
A revisão independente saiu da fila.
**Precisa:** teste real e aceite visual do autor (roteiro de cinco tarefas
no relatório da entrega). Não declarar o marco 10. A clássica continua
padrão e o G2 segue prévia. Revalidar após eventual integração do remoto.
**Teste em sessão (2026-10-20):** o autor pediu o endereço habitual com suas
fichas normais. A prévia local em http://localhost:5173/Player e /Afty agora
acrescenta ficha-g2=1 automaticamente. ?ficha-g2=0 mantém a clássica. O
direcionamento é só do servidor local de teste, sem mudar produto/build.
Abrir no navegador/perfil habitual e atualizar a página para usar os dados
locais existentes. O interno do Codex tem armazenamento separado. Nove
verificações HTTP aprovadas, evidências em .audit/teste-real-localhost-20261020/.
Nenhuma migração, importação de amostras ou alteração de fichas foi feita.
**Limites conhecidos:** (a penalidade de cada nível de Exaustão passou a existir em 2026-11-09). Condição Sangramento sem faixa gravada não
ganha o botão de perda, como na tela anterior. A cópia da Imitação sai da
lista de candidatas enquanto está ativa. O "+" inicial do valor de um buff de
mesa é descartado (o DSL não o aceita).
**Integração:** `origin/main` está 6 commits à frente e toca os mesmos
`asserts/LEIA.md`, `docs/a-fazer.md`, `docs/afty-status.md` e
`docs/revisao-automacao/escopo.json`. Nada foi integrado. O código novo lê
`CanalPicker.jsx`, `ficha-sessao.js` e `afty-derive.js`, que o remoto altera:
depois de integrar, rodar `t-fechamento-g2` e o roteiro de interface de novo.
**Anotado:** 2026-10-19, implementado em 2026-10-20

### Conflito com o remoto antes de promover o G2
**Onde:** AftyFicha.jsx, ficha-sessao.js, AbaAcoes, AbaInvocacoes,
PainelDeCombatente, afty-derive
**Situação:** o remoto está 5 commits à frente e sobrepõe esses arquivos.
Nenhum merge foi feito. ficha-especializacoes.js não é rastreado.
**Nota Codex (2026-10-19):** referências locais agora indicam seis commits
à frente, não cinco. A consulta atual ao GitHub falhou. Nenhum merge feito.
**Precisa:** integrar o remoto por quem commita, conferindo o seletor de
AftyFicha.jsx e a relação de arquivos que seguem juntos.
**Anotado:** 2026-10-19

### Polimento do G2
**Onde:** `efeitos/efeitos-g2.css`
**Situação:** feito e reconferido em 2026-10-20 no fechamento funcional,
à espera do teste visual do autor. Em Combate ligado lê pelo texto do tema (contraste 1,21
para 6,59 no Minamoto, 11,5 ou mais nos presets). Cabeçalho grudado em 390 px
de 481 para 407 px, em 768 px de 342 para 300. Catálogo e detalhe do Ativo sem
estouro em 390 px, medidos pelo contêiner. Tudo escopado em `.e-g2`.
**Precisa:** olhar do autor em tela real. O cabeçalho em 390 px ainda ocupa
48% da altura de 844 px (o resto é identidade, quatro recursos, valores,
Agora, abas e barra de dados, todos mantidos), e a trilha de 72 px do botão dos
Livros continua reservada à direita, como o autor decidiu antes.
**Anotado:** 2026-10-19

### Eliminar as travadas ao ativar efeitos antes de lançar o G2
**Onde:** Ficha Final clássica, `AftyFichaG2.jsx` e módulos compartilhados
**Situação:** autor relata congelamentos de aproximadamente dois segundos
a cada efeito ativado no G2. O problema também aparece na ficha anterior,
com menor intensidade. A restauração visual não resolve essa causa.
**Precisa:** reproduzir com fichas isoladas, medir interação até atualização
visível em ambas as apresentações, localizar o custo por perfil de execução
e corrigir a causa. Comparar antes/depois, incluindo uso rápido em sequência,
ficha densa, custos, valores derivados e persistência. Não mascarar com atraso
na confirmação nem liberar o G2 antes da correção e revisão independente.
**Anotado:** 2026-10-17, bloqueio de lançamento relatado pelo autor
**Nota (2026-10-19):** causa medida e corrigida (derive guardado e geradores
fatiados), sem tarefa longa nas duas apresentações. Falta o autor confirmar no
uso real com a ficha densa antes de apagar esta entrada. Números em
`docs/afty-ficha-final.md`.

**Reconferência Codex (2026-10-19):** a frase anterior sobre ausência de
tarefa longa não vale para a amostra independente. Em 26 operações com Fonte
Externa não houve pausa de dois segundos nem perda de ativação, mas houve
tarefas de até 94 ms em dev e 72 ms em produção. Confirmações G2 em produção
pintaram em 29 a 43 ms após pointerdown e dois quadros. A amostra usa fichas
densas, Feitiço recebido e dois registros de Catálogo. A revisão técnica foi
aprovada com esses limites, o teste real do autor continua pendente.

## Como usar

1. **Toda pendência nasce aqui.** Não abra `// TODO` no código sem deixar a linha correspondente
   neste arquivo. O comentário no código envelhece escondido, este arquivo não.
2. **Uma pendência = uma entrada** com o cabeçalho abaixo. Se você não consegue preencher o
   **Precisa**, o que você tem é uma dúvida, e ela vai para `PERGUNTAS AO AUTOR`.
3. **Ao resolver, APAGUE a entrada** e escreva o que foi feito na sessão do dia em
   `afty-status.md` (ou no doc do sistema correspondente). Este arquivo é uma fila, não um
   histórico: se ele virar log, ninguém lê até o fim.
4. **Não reescreva a entrada de outra pessoa.** Acrescente uma linha `**Nota:**` embaixo.
5. `afty-status.md` continua sendo o **log de sessões** e a explicação de por que as coisas são
   como são. Ele não é a fila de trabalho.

### Formato de uma entrada

```
### Título curto, no imperativo ou descrevendo o buraco
**Onde:** caminho/do/arquivo.js (ou o sistema, se for espalhado)
**Situação:** o que existe hoje, e por que não basta
**Precisa:** o que fazer, concreto
**Anotado:** AAAA-MM-DD, por quem / em que contexto
```

---

## Pendências da sessão de 2026-11-08

### Reconciliar inventário após os trabalhos paralelos de addons
**Nota de 2026-11-11:** main atualizada para 373e242 e trabalho local reaplicado.
A suíte combinada aprova 319 de 321 arquivos. As falhas t-reconciliacao-g00 e
t-revisao-g00 também ocorrem na main remota limpa: módulos novos sem proprietário
de controle ou classificação. Não houve aprovação nem reconciliação geral.
Logs e evidências na sessão de 2026-11-11 em docs/afty-status.md.

**Onde:** `docs/revisao-automacao/` e `asserts/t-reconciliacao-g00.mjs`.
**Situação:** coleta sem erro de classificação. O teste ainda compara 14.121
fontes registradas com 14.638 itens vivos. A proposta local encontrou 517
adições, sendo 164 da Liturgia e do guia de Fundamentos e 353 de Oda Nobunaga
e Slime, além de uma atualização. Não foi aplicada uma reconciliação conjunta.
**Precisa:** reconciliar os conteúdos com seus responsáveis, preservar estados
anteriores e registrar itens novos sem considerá-los automaticamente revisados.
**Anotado:** 2026-11-08, suíte completa após confirmação das regras do guia.

### Completar execução das opções narrativas do guia de Fundamentos
**Onde:** `src/systems/afty/afty-fundamentos-guia.js` e `FundamentoGuiaEditor.jsx`.
**Situação:** criação com orçamento e parâmetros disponível. Bônus numéricos e
crítico integrados. Outras escolhas exibem aviso de execução não automatizada.
**Precisa:** integrar concessões parciais de aptidões, itens e recursos vinculados
aos subsistemas nativos e validar suas restrições específicas. Conferir a tela
no navegador quando a ferramenta conseguir identificar a URL com segurança.
Não há dúvida aberta sobre itens ou progressão: o autor confirmou 5 × BT e 1/5/9/13.
**Anotado:** 2026-11-08, atualização pelo PDF fornecido pelo autor.

### Fechar a automação local da Liturgia da Ressonância
**Onde:** `src/systems/afty/encontros/liturgia-encontro.js`, painel e addon da Liturgia.
**Situação:** implementação local e asserts específicos presentes, ainda sem fechamento visual e documental.
**Precisa:** concluir revisão dos eventos e da interface, registrar a cobertura e limitações da entrega.
O painel e os disparos em Encontro estão ligados ao encontro anterior. Desde
`0889ed5`, as rotas abrem o Encontro Unificado. Falta portar a Liturgia para
as sessões e operações do fluxo novo.
Após a atualização do Funcionamento Básico em 2026-11-09, adaptar os modos
ofensivos ao suporte e criar o Pêndulo no sistema nativo de equipamentos.
Definir seu grau e propriedades, substituir um Feitiço inicial pela passiva de
nível 0 prevista no guia e implementar a exigência de equipamento em campo.
O texto está em `docs/afty-liturgia-funcionamento.md`, os 3 pontos restantes
do fundamento ainda não foram distribuídos.
**Anotado:** 2026-11-08, preservação do trabalho anterior durante a atualização do criador.

## Correção identificada em 2026-10-25: alcance de Mestre do Arremesso

Na exportação de Vespa Crabro, deriveAfty aplica os bônus de acerto e dano
dos talentos no manejo Arremesso, mas mantém alcance 27/36 m com e sem
Mestre do Arremesso. Conferir e implementar os 6 m adicionais descritos
no catálogo nativo, incluindo regressão para as armas de arremesso.
Diagnóstico registrado em afty-status.md. Motor ainda não alterado.

## PERGUNTAS AO AUTOR

### Carregamento: o tema e a lista vazia nos esqueletos (2026-11-26)
**Onde:** `src/systems/afty/ficha/EsqueletoDaFicha.jsx`, `index.html` e `src/celular/EsqueletoDaLista.jsx`
**Situação:** os esqueletos entraram em 2026-11-26 e dois casos ficaram sem decisão.
1. **O esqueleto da Ficha sai sempre no tema Padrão** (os tokens `--afty-*` com a reserva do Padrão). Numa ficha de tema
   claro, a tela passa de escura para clara quando a Ficha chega. Ele deve usar as cores do tema da ficha tocada?
2. **Lista vazia.** O esqueleto sempre mostra cards e o "Selecionar tudo". Com a biblioteca vazia (um visitante novo, ou a
   vista padrão do `/Criatura`, que esconde as Criaturas Base) eles dão lugar a "Esta pasta está vazia". O script do
   `index.html` deve olhar se há ficha guardada antes de desenhar os cards?
**Anotado:** 2026-11-26, Claude, esqueletos de carregamento

### Eclesiastes: Feitiços por pontos, furos e leituras para confirmar (2026-11-23)
**Onde:** `docs/eclesiastes-feiticos.md` (texto), `src/systems/eclesiastes/feiticos/` (motor e tela)
**Situação:** decisões tomadas pelo autor em 2026-11-22 estão no topo do guia. Os itens abaixo são furos do
texto que o autor mandou implementar fiéis, e leituras adotadas onde o texto cala.

Furos registrados (implementados fiéis ao texto):
1. **Créditos sem teto.** Fadiga, Exaustão e Requisitos não têm teto por Feitiço. ND 1 com 5 de Exaustão e dois
   Requisitos Impossíveis ganha 40 pontos.
2. **Fadiga contra Exaustão.** Com BT 2 ou 3 o limiar é ⌊BT/2⌋ = 1: cada Fadiga vira Exaustão na hora e rende 1
   ponto contra os 4 da Exaustão direta. Com BT 10 ou mais (nível 36+) o limiar é 5 e a Fadiga rende mais.
3. **ND baixo.** A base 2×BT faz o ND 1 render 13 pontos por 1 PE com BT 6, contra 32 pontos por 20 PE no ND 20.
4. **Duradouro com Concentração.** As rodadas 2 e 3 grátis dobram o Dano Contínuo sem custo (5d8 + 2d8 + 2d8).
5. **Sustentado com Concentração.** Taxa zero e manutenção de 1 PE + 1 a cada 10 pontos. Com Dano Contínuo em Zona,
   dano em área indefinido e barato.
6. **TR para encerrar o Dano Contínuo** é opcional e não rende ponto.
7. **Duração por Feitiço.** Comprar rodadas custa o mesmo para um efeito ou dez.
8. **Área.** Custo linear no raio, cobertura ao quadrado: a Esfera domina Linha e Cone.
9. **BT que sobe estoura Feitiço salvo.** O orçamento sobe 2 por degrau de BT, e cada taxa atrelada ao BT sobe 1.
   A tela recalcula e avisa "Faltam N Pontos", nunca corta calada.
10. **Créditos do Mestre livres.** Um Requisito Impossível vale 10 pontos só por ser escolhido. O site mostra o
   Requisito e a dificuldade na linha do Feitiço.

Leituras adotadas onde o texto cala:
- CD e Acerto do Feitiço são os que a ficha já calcula (CD de Feitiçaria).
- Tipo de dano e TR do alvo são escolha livre, sem custo. Dano e Cura podem conviver no mesmo Feitiço.
- Bônus de área do Destrutivo conta só os pontos de dimensão pagos pelo orçamento geral (sem recursão).
- Grupo Temático de Perícias fica indisponível: o texto não lista os grupos.
- Classe de Dificuldade como Efeito Auxiliar soma na CD de tudo, não só na de Feitiço.
- Semiativo "Um uso: +2" só quando ⌊BT/2⌋ passa de 1.
- Feitiços Especiais e alcances de Cena, Mapa e Global não existem na edição até o texto chegar.
- Condição montada por efeitos e descontos de remoção ficam como ajuste manual nomeado.

Pendências de código que o rework abre (não bloqueiam a aba):
- O botão Usar cobra só o custo base: o PE extra da Liberação Máxima não é descontado sozinho.
- O interruptor de Passivo Condicional e Semiativo só liga com Em Combate, como os Auxiliares de hoje. Se o
  Condicional tiver de valer fora de combate, o caminho é estado de sessão (como a Exaustão).
- Fadiga na sessão, usos do Semiativo, manutenção do Sustentado, melhorias de Ritual e buffs de Feitiço Ativo
  ligados no Motor: fase 2.
- Alcance de ataque corpo a corpo e à distância: o canal `alcanceArma` não tem alvo "toda arma de um tipo".
- Leem o Feitiço antigo e ficam sem efeito em Eclesiastes: Dominância em Feitiço, Manipulação Perfeita, Linhas
  com `escolhaFeiticos`, canais `nivelFeitico` e `rodadasFeitico`, Bloodfeast, Feitiço Vinculado, Amplificação de
  Técnica do Domínio, Criação de Itens e de Shikigami, Liberações do Ápice e Rituais.
- A Aptidão Técnica Máxima mantém o texto de 25 PE e o atalho do nível de Conjurador no requisito.

### Era de Ouro: o que dos Clãs Uchiha e Hyuuga ainda é texto
**Onde:** `src/systems/eradeouro/era-de-ouro.js` (`CLA_UCHIHA`, `CLA_HYUUGA`, pacote nativo Regras da Era de Ouro)
**Situação:** os dois clãs entraram no Herdado da Guilda (2026-11-11). Têm número de verdade o bônus de
atributo, a Maestria de Clã, o Sharingan (Desperto do Nível 4 em diante, interruptor Sharingan Ativo, +2 de
Defesa e de TR de Reflexos por tomoe, tomoes 1, 2 e 3 nos Níveis 4, 8 e 10) e o Byakugan (Desperto do Nível 4
em diante, interruptor Byakugan Ativo, metade do Nível em Percepção e no Acerto Corpo a Corpo). O resto é texto:
1. **Habilidades Oculares:** não têm catálogo. O texto do 1 Tomoe diz "até nível 1" e logo depois "2
   habilidades oculares de nível 2", e as quantidades dos outros tomoes dependem do Nível de Aptidão em
   Controle e Leitura e do bônus de maestria.
2. **Custo de ativação do Sharingan:** "para cada tomoe, o custo de ativação aumenta em 2PE, e o de manter em
   1PE", sem dizer o custo base. Não há cobrança na ficha.
3. **Tomoe pelo Nível:** o texto pede também acesso a técnicas de nível 2 (1 tomoe) e 3 (2 e 3 tomoes). A
   ficha conta só o Nível.
4. **Mangekyou, Eterno e Olho Emprestado:** texto de mesa (decisão do autor). Faltam os números do Choku
   Tomoe ("amplificando ainda mais os benefícios"), o Despertar da Agonia e o limite de rodadas do Olho
   Emprestado.
5. **Byakugan:** a vantagem contra Desprevenido e Desorientado, a imunidade a Invisibilidade e Camuflagem e a
   Fadiga e Exaustão por rodadas ficam no texto. O custo (4 PE, 1 PE para manter) não é cobrado.
6. **Pontaria:** saiu da Maestria do Uchiha, porque não é perícia do site (decisão do autor).
**Precisa:** o autor mandar o catálogo das Habilidades Oculares e os números que faltam, se quiser na ficha.
**Anotado:** 2026-11-11, ao pôr os Clãs Uchiha e Hyuuga no Herdado da Guilda

### Vespa Crabro: definir o bônus futuro do Novo Estilo das Sombras
**Onde:** `addons/vespa-crabro.json`, `docs/afty-vespa-crabro.md`.
**Situação:** pacote 1.1.0 tem treino, duas armas, duas manobras, oito
modelos nativos e ressonância por alvo com números aprovados pelo autor.
Shin é ativável manualmente, separado do Estilo e da Sanidade.
**Precisa:** confirmar qual valor recebe até metade de BT e qual condição
ativa esse bônus na futura adaptação ao Novo Estilo das Sombras.
**Anotado:** 2026-10-25, ampliação do addon do Vespa.

### Camellya: validar a fonte e o equilíbrio das regras propostas
**Onde:** `docs/afty-camellya.md`, documento Camellya enviado em 2026-10-21.
**Situação:** addon 1.2.0 usa categorias nativas, por pedido do autor em
2026-10-22. Perfil com só o Funcionamento Básico e oito modelos em Feitiços.
Custos, danos e bônus seguem as tabelas atuais. Chicote nível 5 custa 20 PE,
Vinha nível 0 é gratuita e Germinação passou ao nível 3 para poder aplicar a
condição forte Imóvel. A fonte Markdown obrigatória está ausente no caminho.
**Precisa:** conferir a fonte oficial antes de aprovar legalidade, dano,
exaustão e acumulação de RD. Sementes por alvo, duração, sustentação, limite
por combate, RD de evento e gatilho do adicional são manuais, no guia.
**Anotado:** 2026-10-21, entrega inicial de Camellya.

### Reconciliar o inventário do pacote privado de Oda Nobunaga
**Onde:** `addons/oda-nobunaga.private.json`, `docs/revisao-automacao/`
**Situação:** a coleta encontra 267 chaves preexistentes desse pacote sem
registro no inventário e no mapa de fontes. Em 2026-10-16, após registrar
as 31 chaves de Tauropolos, t-reconciliacao-g00 continua falhando na comparação
13.606 fontes contra 13.873 itens vivos. Os outros 203 arquivos passaram.
**Precisa:** definir o proprietário e reconciliar o pacote privado no escopo
da sua entrega, preservando a fonte e sem aprovar regra automaticamente.
**Anotado:** 2026-10-16, validação do addon de Tauropolos.
**Nota 2026-10-17:** após integrar a main d4a0ed2 e renumerar Tauropolos
para AD-72, a mesma diferença de 267 chaves permanece: 13.762 fontes para
14.029 itens vivos. O inventário novo e os registros remotos foram preservados.
**Nota 2026-10-21:** após registrar as 42 chaves de Camellya em AD-73,
continuam faltando as mesmas 267 identidades: 13.804 fontes para 14.071 itens
vivos. Os outros 207 arquivos da suíte passaram.
**Nota 2026-10-22:** reorganização de Camellya 1.1.0 preservou a diferença de
267 entradas, com 13.803 fontes para 14.070 itens vivos. A única falha na suíte
continua sendo t-reconciliacao-g00, os demais 207 arquivos passaram.
**Nota Camellya 1.2.0:** adaptação às categorias nativas preservou a diferença
anterior de 267 identidades: 13.792 fontes para 14.059 itens vivos. Suíte com
207 de 208 arquivos aprovados, restando apenas t-reconciliacao-g00.
**Nota 2026-10-25:** addon do Vespa registrado em AD-74 com 41 adições.
Diferença anterior de Oda preservada: 13.833 fontes para 14.100 itens vivos.
Suíte com 208 de 209 arquivos aprovados, mesma falha em t-reconciliacao-g00.
**Nota Vespa 1.1.0:** permanecem as mesmas 267 identidades de Oda,
13.879 fontes para 14.146 itens vivos. A lista esperada de primitivas foi
atualizada e passou na rechecagem, restando a falha anterior de reconciliação.

### Aliados, Comidas e Ferreiro: o que a conferência de 2026-10-26 deixou aberto
**Onde:** `afty-extras-nativos.js`, `afty-equipamentos.js` (`grauFeiticeiro`) e `afty-feiticos.js`.
1. **Elementalista.** FEITO em 2026-10-27 junto das Técnicas Marciais: o dado saiu das linhas de arma e entra só no
   primeiro ataque da Técnica e na primeira rolagem do Feitiço de Dano (`docs/afty-tecnicas-marciais.md`, seção 7).
2. **Grau do feiticeiro do Player.** O livro (p.45) dá como referência nível 1 a 4 Quarto, 5 a 7 Terceiro, 8 a 13
   Segundo e 14 a 18 Primeiro, e diz que não é regra. O Afty usa a escala da criatura (5, 9, 13 e 17, decisão de
   2026-08-19) também no Player. O teto de aliados sai dela: nos níveis 13, 17 e 18 o Player tem um aliado a mais que
   pela referência do livro. Vale a escala da criatura, ou o Player ganha a do livro?
3. **Ferreiro, quantidade de equipamentos.** O livro limita a BT/2 equipamentos no descanso curto e a BT no longo. A
   bancada só tem `maxSelecionados: 2` (arma e escudo) e o limite mora no hover. Vale um contador que aplique o teto
   pelo tipo de descanso?
4. **Seletor de Aliados cheio.** Clicar num aliado a mais quando o teto do grau já foi atingido não faz nada e não
   avisa, porque o botão não fica desabilitado. Vale desabilitar ou avisar?
5. **Combatente e Disparador com Ataque Amaldiçoado.** O escopo usa o tipo de ataque da linha (`atq:corpo` e
   `atq:distancia`). Uma arma rolada como Ataque Amaldiçoado não recebe nenhum dos dois dados. Confere, ou o
   Amaldiçoado conta como corpo a corpo?
**Anotado:** 2026-10-26.

### Pacotes para Aliados: leituras feitas no lote, para confirmar
**Onde:** `ficha/pacotes-familias.js` e `ficha/pacotes-aliados.js`
**Situação:** o lote seguiu o texto onde ele fecha a conta, e nestes pontos
escolheu a leitura abaixo, reversível, sem inventar número:
1. Feitiço Permutativo em aliado NÃO vai no pacote: o livro não diz em quem a
   perda cai quando o alvo é outro. Vale mandar o ganho e a perda para o aliado?
2. Aura do Comandante: "dentro do combate" vale no dano e nas perícias, e o +2 da
   Evoluída em ataque e TR vale sem essa condição. Confere?
3. Presença Inspiradora: "uma quantidade de PE adicional igual a metade do seu
   modificador de Presença" virou um teto, com o suporte escolhendo de 0 até ele.
   Ou é sempre o valor inteiro?
4. Apoio Defensivo ("até o começo do próximo turno") virou uma rodada contada.
5. O descanso encerra toda instância recebida que não é permanente, inclusive
   Bastião e auras (posição da cena). Táticas Defensivas e Pronto para Agir ficam.
6. Pronto para Agir do próprio aliado e o recebido são a MESMA habilidade (regra
   do catálogo): só o que passa do próprio soma.
7. Discurso Motivador (Talento) ficou fora: "o dobro do seu nível + seu
   modificador de Presença multiplicado pela metade do seu bônus de treinamento,
   arredondado para cima" tem mais de uma leitura de precedência.
**Anotado:** 2026-10-19, lote dos Pacotes para Aliados.

**Decisão já tomada (20/10):** a antiga pergunta 8, sobre Múltiplos Efeitos
com prazos mistos, foi respondida: cada benefício termina no próprio prazo.
Ela saiu das perguntas abertas. PA-I3 e PA-I4 foram implementados e
reconferidos pelo Codex em 20/10. As correções técnicas estão encerradas,
com teste real do autor ainda pendente.
A equivalência entre próximo turno do emissor e rodada do receptor (item 4)
continua sem decisão. As outras sete leituras não foram aprovadas por esta
resposta nem pelo encerramento técnico de PA-I1 a PA-I4.

### Revisão de 2026-10-07: nove leituras de regra do bloco G00 a CMB-02
**Chave:** BLOCO-2026-10-07-perguntas
**Onde:** `docs/revisao-automacao/<lote>/revisao.md` de cada lote citado
**Situação:** a revisão do bloco corrigiu o que tinha regra fechada. Estas ficaram paradas, sem leitura presumida, e o código continua como estava em cada uma:
1. **P01, multiclasse na criatura.** Livro, página 47: "você deve atender os requisitos para Multiclasse especificados nas características da outra especialização". Desde 2026-10-07 isso vale na ficha de jogador (divergência `requisitoMulticlasse`). Na criatura do mestre a multiclasse já segue outra régua (ND, terceira classe no 31). Vale lá também? Se sim, a divergência some e o Afty passa a travar e avisar igual.
2. **P01, PV por rolagem.** Página 46: ao subir de nível o PV pode ser a rolagem do dado de vida ou o valor fixo. O catálogo declara `pvDado` e só o valor fixo é usado. A ficha deve oferecer a rolagem (guardando o resultado de cada nível), ou o fixo é a regra da mesa?
3. **M03, Armas Absolutas.** Página 61: 2 PE para os bônus por uma rodada, e mais 2 PE por rodada para manter, senão encerram. A regra vigente é "custoPE de estado só é exibido, sem cobrança automática" (só o Invencível sob o Sol cobra). Cobrar e expirar automaticamente como o Invencível, ou exibir o custo e deixar a manutenção com a pessoa (marcando "PE Não Descontado")?
4. **M02, Funcionamento global e Funcionamento por arma.** Um Funcionamento com `danoBonus` sem alvo (+3) e outro mirando uma arma (+5) dão +8 naquela arma: a disputa do pool é por alvo LITERAL, e o global não briga com o direcionado. Somam (como hoje) ou vale o maior?
5. **CMB-01, Estilo do Protetor.** Página 64: a reação impõe desvantagem a quem ataca aliado a 1,5 m, e "além disso" você concede vantagem no TR de aliado a 1,5 m. O segundo benefício também consome a reação?
6. **CMB-01, Adepto de Combate com Estilos diferentes.** Página 166: o Adepto "considera seu Nível de Personagem para os efeitos" do Estilo que ele ensina. Hoje todo Estilo escala por `max(esc_combatente, nd * tem_tal_adepto_de_combate)`, então um Combatente 4 / Lutador 12 com Defensivo pelo Repertório e Massivo pelo Adepto ganha o ND também no Defensivo (+6 em vez de +4). O nível de personagem vale só para o Estilo do Adepto?
7. **CMB-02, Golpe Especial em Feitiço.** Página 65: "Quando realizar um ataque, ou arte do combate que envolva um ataque". O Golpe vale em Feitiço com jogada de ataque e na jogada Amaldiçoada, ou só em arma e Ataque Básico? Hoje Atroz e Penetrante valem em arma, Básico e Feitiço com ataque (o Feitiço de TR saiu, porque lá não há ataque em leitura nenhuma), Desfocado vale em toda jogada de ataque e o Preciso só na arma e no Básico.
8. **CMB-02, Sanguinário.** Página 65 fala em sangramento "leve" e "médio"; a tabela da página 211 usa Fraco, Médio, Forte e Extremo. O leve é o Fraco (2d6)? Sem isso a condição não pode ser aplicada pelo montador.
9. **M03, Condenado no Ápice.** Ver a nota de 2026-10-07 na entrada "Condições: leituras para confirmar" (item 6).
**Precisa:** a resposta de cada item. As do Golpe (7 e 8) e a do Protetor (5) destravam consequências que já têm desenho na seção da campanha, mais abaixo.
**Anotado:** 2026-10-07, revisão do bloco G00, M01 a M05, P01, CMB-01 e CMB-02

### Conciliar aprovação inicial e evolução do arsenal de Ryuma
**Onde:** `docs/arsenal-ryuma-aprovacao-inicial.md`, `addons/arsenal-de-ryuma.json`
**Situação:** nova fonte inicial tem Murasama +2 Percepção situacional em
vez de BT e Yagen penalidade -6 em vez de 0. Murasama tem crítico 19 na
fonte, cadastro usa base 20 com Certeira para resultado 19. Dano cadastrado
2d10 já inclui Potente, conforme resposta anterior. Corrente está ausente.
**Precisa:** esclarecer se crítico 19 e dano 2d10 iniciais são bases ou
totais com encantamentos, pergunta enviada. Confirmar equivalência de Peso
para espaços (Yagen Peso 1, Corrente Peso 0,5), preservando aprovações
posteriores de Grau Especial. Revisão não alterou ficha nem addon.
**Anotado:** 2026-10-08, aprovação inicial encontrada após a integração.
**Nota:** autor confirmou ausência de Manejo Especial. Não é mais campo
pendente, não conceder a habilidade automaticamente. Export foi verificado
sem a habilidade, sem treino `manejo_arma` e sem vaga adicional de treino.
Novas perguntas enviadas: correções de +2 Percepção e -6 penalidade/carga 1,
base versus total do crítico, e desbloqueio do próximo encantamento pelo
Treino de Manejo de Arma completo daquela arma. Remoto igual ao HEAD,
publicação condicionada a resolver diferenças de regra.

### Definir regras ausentes das habilidades especiais do arsenal de Ryuma
**Onde:** `addons/arsenal-de-ryuma.json`, `docs/arsenal-ryuma-relatorio.md`
**Situação:** oito itens cadastrados, export atualizado e passivas definidas
automatizadas. Procedimentos que dependem da mesa têm texto integral, sem
automação fictícia ou consumo automático. Cadastro e valores confirmados
foram concluídos, não são mais perguntas abertas.
**Precisa:** definir dados ausentes de Fatal/Mortal/Versátil, tipos físicos
e alcances ausentes. Confirmar conversão PE/acúmulos, dado liberado,
arredondamentos e destruição de arma da Dragon Bone. Definir cargas e
substituição de custo de Perceber o Ar no Impulso personalizado. Definir
duração do modo Radiante e níveis/acúmulo de Ler Intenções. Pulo não possui
canal de cálculo. Manter esses pontos descritivos até confirmação.
Dragon Bone tem cinco encantamentos confirmados para quatro vagas normais,
mantidos com aviso. Falta informar o grau de Destruidora ou origem da vaga.
Material Pesado tem requisito de revestimento Médio/Robusto por ID, sem
equivalência definida para Lobo Saltitante. Não concede Fortitude até isso.
**Anotado:** 2026-10-08, limites da automação dos oito equipamentos.

### Demônios Primordiais: o que falta e o que segue de mesa
**Onde:** `addons/demonios-primordiais.json`
**Situação:** o autor enviou a origem, as três Aptidões Demoníacas, os Níveis de Medo (só até o Nível 0) e a Trilha Demônio Primordial. Leituras feitas sem ele:
1. **As Aptidões Demoníacas ficam em Especiais**, presas à origem Demônio Primordial, sem tirar a Energia Reversa (o texto diz "diferente da Energia Reversa", e não que ela some).
2. **"Origem Demônio ou Contrato de Hibridismo"** (pré-requisito da Regeneração Demoníaca): nenhuma das duas existe no app, então só a Demônio Primordial libera a Aptidão.
3. **"+2 Pontos em Todos os Atributos"** é fixo (+2 nos seis, respeitando o limite), e não pontos para distribuir.
4. **"Habilidade de Especialização adicional"** é +1 vaga de Habilidade, e "Aptidão Amaldiçoada adicional" é +1 vaga de Aptidão.
5. **A faixa de PE do Fluxo** vai de 0 a 2 + metade de CL, e o PE não é descontado sozinho (como a Regeneração Corporal).
6. **O Nível de Medo 4 inicial** é o valor padrão do contador, que o criador ajusta de 0 a 5.

Ficaram de mesa: a imunidade a Abalado e Amedrontado e o -2 nos TRs dos hostis, a Reação do Nível II, o TR de Vontade do Nível III, a aura do Nível IV, o TR de Vontade e as penalidades do Nível V, o Ciclo Infernal, a condição Esquecido do Nível 0, a cura maximizada pelo sangue fresco e a Reação do Fluxo Sanguíneo Constante.
**Precisa:** o texto dos Níveis de Medo 1 a 5 (a página do livro parou no Nível 0, e a "Sua Significância" promete benefícios e limitações por nível), outras Trilhas Demoníacas se o autor quiser, e a confirmação de 1 a 6. A revisão G00 (lote de addon) deste pacote ainda não foi aberta.
**Anotado:** 2026-10-31, ao fazer o addon Demônios Primordiais

### Golem de Sangue: leituras para confirmar e o que segue de mesa
**Onde:** `addons/golem-de-sangue.json`
**Situação:** o autor decidiu em 2026-10-15 a Prisão da Besta como Voto automático, o Corpo Morto em
texto e as 5 Especiais de Maldição no lugar da Energia Reversa. Em 2026-10-16 (1.1.0) decidiu o
Frenesi como Feitiço de Transformação ligado no criador, Duradouro, com CADA efeito um nível acima
(podendo passar do acesso), o Hemólito partindo do golpe desarmado da ficha (as Armas Naturais
Aprimoradas da Briar) e a Maldição Carmesim automatizada (PE em PV e os contadores de sessão). Estas
leituras foram feitas sem ele, e estão no número:
1. **"Dano: Desarmado +6 Níveis"** do Hemólito parte do DADO do golpe desarmado (o das Armas
   Naturais Aprimoradas), sem os níveis que miram o Ataque Básico. O "+1 nível de dano nos níveis 8,
   12, 16 e 20" das Aprimoradas fica só no Ataque Básico. Fora do Frenesi a linha mostra só esse dado.
2. **"-2 em testes físicos"** vale nas perícias de Força, Destreza e Constituição. Testes de
   Resistência e ataques ficam de fora.
3. **Bêbada de Sangue** vale em todo acerto e dano com o interruptor "Alvo com Sangue Absorvido".
4. **Desenvolvimento Físico e Carapaça Mutante** seguem o texto da Maldição Era de Ouro (+2 no
   atributo e no limite, +1 no 15 e no 20, e resistência a um tipo físico). O livro não tem o
   Desenvolvimento Físico.
5. **Bônus de Origem** não diz o máximo no mesmo atributo, e ficou 3.
6. **A troca da Energia Reversa vale para a ficha que liga o pacote**, seja qual for a origem, porque
   o campo `substituiEnergiaReversa` é do pacote, e não da origem.
7. **Os pagamentos automáticos seguem olhando o PE**, que é 0 (Técnica Máxima, Invocar, ação de
   addon com `custoPE`). Os Pontos de Sangue se pagam à mão no contador.
8. **O Sangue Guardado vira Pontos de Sangue 5 por 1**, a mesma métrica do PV ("cada de sangue
   equivale a 5 pontos de vida").
9. **Pontos de Sangue e Sangue Guardado zeram no Descansar** ("começa com 0 PS" a cada sessão). A
   Fome fica, e o PV Inicial é um botão, não acontece sozinho.
10. **As rodadas a mais do Voto valem só na Duradoura**, e a Exaustão segue o nível escrito.

E ficaram de mesa: o Corpo Morto (decisão), a Imunidade a Sangramento (o motor não tem imunidade a
condição), o "Manejo Único" das Preciosas Amarras (o texto não diz o que é), o Sangramento Leve do
crítico do Hemólito, o efeito do Valorizar Alimento (só o contador), "considerado como sem ambos os
braços", a obrigação de atacar a primeira criatura, o requisito da Maldição Carmesim, o +1
sangramento acumulado, o 1d4 da Fome, o teste de Vontade no início de cada cena (a CD está na Ficha)
e a caçada da Fome 4.
**Precisa:** o autor confirmar o 1 ao 10 e dizer o que é o Manejo Único.
**Anotado:** 2026-10-15, ao fazer o addon Golem de Sangue (7 ao 10 em 2026-10-16, na 1.1.0)

### Quimera de Maldições: leituras para confirmar
**Onde:** `addons/quimera-de-maldicoes.json`, `resolveQuimeraMecanicas` (afty-invocacoes.js) e `aplicaDanoQuimera` (ficha/ficha-sessao.js)
**Situação:** o autor decidiu em 2026-10-14 que Maldição funde só com Maldição, que cada uma soma o
custo base do grau e que o pedido de 5 níveis de Controlador continua. Estas leituras foram feitas sem
ele, e estão no número:
1. **A Quimera de Maldições cai pela regra da Maldição:** a 0 PV ela é exorcizada, e as componentes
   ficam presas até o fim da cena, sem morrer (o texto da Quimera para "exorcizada"). A de Shikigamis
   segue dissipando a 0 PV, com as componentes.
2. **Ela é do tipo Maldição em tudo o mais** (herda da principal): é ativada, não dissipa, a
   Autonomia é paga no início do combate e não recebe cura por Energia Reversa.
3. **A mistura avisa e não trava**, como a Maldição já avisava na Quimera sem o addon. A Quimera
   misturada continua aparecendo, com o aviso em âmbar.
**Precisa:** o autor confirmar o 1 ao 3.
**Anotado:** 2026-10-14, ao fazer o addon Quimera de Maldições

### Reconciliar H Corp, Talentos da H Corp e Morador da Cidade no inventário do G00
**Onde:** `docs/revisao-automacao/` (`fontes.json`, `inventario.json`, `reconciliacao.json`)
**Situação:** os três Addons novos entram no inventário vivo e o `t-reconciliacao-g00.mjs` falha em
"fontes individuais cobrem cada chave viva". Não reconciliei porque esses arquivos estavam com
edições não commitadas de outra sessão (Estilo das Sombras), e o protocolo pede um editor por vez.
**Precisa:** com a árvore livre, rodar `npm run revisao:reconciliar` nas duas etapas do guia das
ferramentas e registrar o dono dos itens novos.
**Anotado:** 2026-10-12, na criação dos Addons H Corp, Talentos da H Corp e Morador da Cidade

**Complemento de 2026-10-25:** incluir também os dois Talentos de
`addons/talentos-de-estilo.json` e o catálogo `AFTY_OPCOES_TALENTO` na
reconciliação dos conteúdos da casa. O módulo novo
`afty-talentos-estilo.js` já tem proprietário de mecanismo `M05` no escopo.
O conteúdo não recebeu aprovação de regra do Livro. A suíte final da
implementação manteve as duas falhas anteriores, sem novo erro de coleta.

### Vampiro da Máscara de Pedra: leituras para confirmar e o que segue de mesa
**Onde:** `addons/vampiro-mascara-de-pedra.json`
**Situação:** o autor decidiu quatro leituras em 2026-10-12 (as penalidades de atributo da fome se
substituem, a Aprimorada dá +10 na cura, só os 5 Talentos do texto, e a Pedra Aja tira também a
vulnerabilidade a Energia Reversa do Rei). Estas outras foram feitas sem ele, e estão no número:
1. **Regeneração Vampírica:** a frase *"No início de cada um dos seus turnos, você recupera pontos de
   vida igual a:"* termina sem valor, e foi lida como sobra de rascunho. Só a ação bônus com Doses
   está no número. Cada Dose cura a base inteira (como os usos a mais do Vigor Maldito), e as Doses a
   mais vão até metade do BT. Com fome (2 dias ou mais) a Cura por Dose vira 0, inclusive no frenesi.
2. **Patente:** as faixas do texto se encostam (0-40, 40-100). O número de baixo de cada faixa já é
   dela: 40 é Intermediário, 100 Experiente, 200 Conde e 500 Rei. Os benefícios somam (o Conde tem o
   +1 de Anatomia do Intermediário e o dele).
3. **Fraqueza Ignorada:** a escolha aparece sempre na aba Origem e só vale com 100 Doses Consumidas.
   Só a Vulnerabilidade à Luz tem número, as outras três seguem de mesa.
4. **"-4 em todas as rolagens"** (10 a 13 dias) vale em Perícias, Testes de Resistência, ataques e
   Iniciativa. Dano fica de fora.
5. **Forma de Morcego:** o "deslocamento terrestre padrão" é o de 9 metros (sem bônus), e o tamanho
   desce dois degraus a partir do Médio. Vale só com o interruptor da bancada (em combate).
6. **Servos:** "uma Invocação a cada três níveis" é `piso(nd / 3)`, contando desde o nível 1.
7. **A Pedra Aja** tira as vulnerabilidades mesmo sem a Patente Rei: o contador é marcado por quem
   usou a Máscara com a Pedra.

E ficaram de mesa, escritos no texto de cada item:
8. **Consumir Sangue:** a desvantagem em técnicas e aptidões, o Condenado permanente e o custo dele,
   o Confuso no início do combate, o teste de Vontade a cada turno (a CD está pronta) e o frenesi. Os
   Dias sem Sangue e as Doses Consumidas só se mexem no criador (Recursos de Origem), como o contador
   do Arauto da Corrupção.
9. **Patente:** não perder Doses e o enjoado do Experiente, os dados a mais do sol, o "treinamento de
   vampiro" do Conde (o texto não o define) e as Aptidões de Maldição do Rei ("precisando de uma
   narrativa").
10. **Herança Maldita, Máscara de Pedra, Criar Vampiro, Bote e Coleta de Sangue:** só texto e os
    números prontos (CD da Transformação, Testes).
11. **Características de Anatomia:** Capacidade de Voo e de Nado, Devorador de Energia, Presença
    Nefasta, Servo, Anatomia Incompreensível, o Atletismo dos Braços Extras e a regeneração de membro
    da Aprimorada (só o contador). Os "100 pontos de sangue" da Aprimorada são nota.
12. **Uma ficha com o Vampiro e a Maldição Era de Ouro instalados** vê os dois catálogos na mesma aba,
    porque a família é uma só.
**Precisa:** o autor confirmar o 1 ao 7.
**Anotado:** 2026-10-12, ao fazer o addon Vampiro da Máscara de Pedra

### Stark: leituras para confirmar e o que segue de mesa
**Onde:** `addons/stark.json`
**Situação:** o pacote saiu com os números que o motor sabe dizer. Estas leituras foram feitas sem o
autor, e estão no número:
1. **O Estilo sem o Domínio Simples ligado.** A nota do PDF diz que *"qualquer estilo das sombras
   que seja especial (a maioria que estará presente) não requer o domínio simples ativo"*, e o motor
   liga toda Técnica da Expansão só com o interruptor do Domínio Simples. Hoje: precisa do
   interruptor (o Legado sem a Aptidão também o tem, porque conhece Técnicas). Alternativa: um campo
   `semDominio` na Técnica de pacote, que ligue só pela Técnica Ativa.
2. **"RD igual a sua Aptidão em Aura"** (Impacto Trovejante) entrou como RD Geral. O bloco da Aura do
   Reforço Corporal foi decidido pelo autor em 2026-10-11 pela planilha do Stark (ver afty-addons.md,
   seção Stark), e o BM é o BT.
3. **O Impacto Trovejante tira a Defesa do Golpe Descendente** ("ao invés de ganhar defesa"), por
   uma linha de Defesa negativa igual à do Golpe.
4. **Maldição - Instinto Corrompido:** a Inteligência 6 é `limiteAtributo -14`, então outra fonte
   que suba o limite sobe o teto junto. "Não pode aprender Aptidões de CL" é o limite da trilha CL em
   zero, e uma Aptidão de CL sem requisito de nível continua escolhível na aba. Desde a 1.1.0 (autor,
   2026-10-11) o CL deixa de ser requisito nas Aptidões de outras trilhas (`ignoraRequisitoTrilha`).
5. **Os três treinos valem para qualquer origem**, porque o texto não restringe.

E ficaram de mesa, escritos no texto de cada item:
6. **Legado do Guerreiro:** o máximo de 3 pontos no mesmo atributo não junta o pool de 3 com o ponto
   físico, que são duas alocações.
7. **O Covarde:** o teste de Vontade e a tabela de CD, as condições, a desvantagem, o −1 PE/PP das
   habilidades com Estilo relacionado, e "recuperando a diferença" do PE ao superar o medo.
8. **Técnicas:** a área de 1,5m e a RD que não pode ser ignorada (Reforço Corporal), os degraus de
   Aura e de Domínio que não são número, a cura do Tempo para um Covarde (e a recarga de metade no
   descanso curto), a Mente Inabalável e a Cobertura da Vanguarda inteiras.
9. **Instinto Corrompido:** a desvantagem em Testes de Intelecto.
10. **Treinos:** o Completo do Escudo (RD contra BT tipos), a Etapa 4 e o Completo da Firmeza, e as
    Etapas 1 a 3 do Corporal (cura a mais e dados de vida, que o Afty não tem).
**Precisa:** o autor confirmar o 1 ao 5.
**Anotado:** 2026-10-11, ao fazer o addon Stark

### Herdado da Era de Ouro: leituras para confirmar e o que segue de mesa
**Onde:** `addons/herdado-era-de-ouro.json`
**Situação:** a origem saiu própria (não conta como o Herdado do livro), com os três clãs e os 7
Talentos. Estas leituras foram feitas sem o autor, e estão no número:
1. **"Recebendo Acerto e Defesa"** do Talento Akutame vale nos TRÊS ataques (corpo a corpo, a
   distância e amaldiçoado), porque o texto não restringe.
2. **"Quando realiza a ação Atacar"** da Postura do Matador de Yokai vale no corpo a corpo e a
   distância, e NÃO no Ataque Amaldiçoado, lendo "ação Atacar" como o ataque armado ou desarmado.
3. **Fundamentos Imponentes** soma no canal `cd` inteiro (Feitiço, Aptidão e Habilidade), lendo
   "CD Amaldiçoado e de Aptidões Amaldiçoada" como a CD única do Afty.

E ficaram de mesa, escritos na descrição:
4. **Compreensão Avançada**: "Possuir ao menos 1 nível nas Aptidões selecionadas" é `nota`. A
   escolha de Talento não tem requisito por opção, e as 5 trilhas aparecem sempre.
5. **Manuscrito Ancestral**: o Feitiço um nível acima do acesso e os 2 espaços que ele ocupa até o
   nível liberar. Só o −1 na recarga da Técnica Máxima está no motor, igual ao Manual de Técnica.
6. **Fortes Convicções** (vantagem a cada 2 rodadas), **Arsenal do Maior Clã** (item que não evolui
   de grau) e o **Feitiço Focado** do Fujiwara (só o contador, igual ao do Zenin).
7. **O addon Clã Sugawara antigo** (`addons/sugawara.json`) põe um Clã Sugawara no Herdado do livro,
   com dois Talentos de mesmo nome. Os dois pacotes convivem sem conflito de id, mas uma ficha com os
   dois instalados vê dois Fundamentos Imponentes e duas Compreensões Avançadas na lista.
**Precisa:** o autor confirmar o 1 ao 3, dizer se o 4 vira trava (requisito por opção de Talento é
verbo novo) e se o addon Clã Sugawara antigo continua.
**Anotado:** 2026-10-11, ao fazer o addon Herdado da Era de Ouro

### Não-Feiticeiro (Regras Opcionais): o que segue de mesa
**Onde:** `addons/nao-feiticeiro.json`, `src/systems/afty/afty-origens.js` (escolhas de origem)
**Situação:** o pacote saiu com os números e as travas que o motor já sabe dizer (sem energia,
nível 10, Feitiço até o Nível 2, Arma Masterizada, Perceber o Ar, os dois contadores). Ficaram de
mesa, escritos na descrição de cada item:
1. **Pré-requisitos do ARMA!!!** ("Nível 5, Grão Mestre em Arma e Armas Escolhidas"). Opção de
   escolha de origem não tem `requisitos`. Hoje só as escolhas do nível 5 e do 10 o oferecem, e o
   Grão Mestre e o Armas Escolhidas não são conferidos.
2. **A mesma Artimanha em duas escolhas.** Só o Conhecimento Inatural "pode ser pego várias vezes",
   e nada impede repetir as outras entre as três escolhas.
3. **Planejamentos Assíduos** pede o Arsenal do Restringido, que não existe no Afty.
4. **Habilidades de Especialização com Energia Amaldiçoada na narrativa** ("como Precisão
   Definitiva") não são vetadas: não há lista delas, e a leitura é da mesa.
5. **"não pode mudá-los ao elevar seu nível"** (o Estilo e o Fundamento Marcial) não é travado.
6. **Conhecimento Inatural** dá um Nível de Aptidão "caso você se torne um Feiticeiro", e a regra
   das Artimanhas diz "Caso você mude de origem, você perde todas as suas artimanhas". O texto
   parece se contradizer, e é PERGUNTA AO AUTOR: o nível vem antes de perder a Artimanha, ou não vem?
**Precisa:** o autor dizer se algum destes vira trava (o 1 e o 2 pedem `requisitos` e exclusividade
em opção de escolha de origem, um verbo novo) e responder o 6.
**Anotado:** 2026-10-09, ao fazer o addon Não-Feiticeiro

### Técnica Máxima e Expansão de Domínio: NOVA DECISÃO NECESSÁRIA
**Onde:** `docs/afty-tecnica-maxima-dominio.md`, `src/systems/afty/afty-dominios.js`, `afty-feiticos.js`
**Situação:** as decisões de 2026-10-08 cobriram o projeto, e a implementação achou estes pontos que
nenhuma delas responde. Cada um está implementado na leitura mais conservadora, marcada abaixo, e
nada mais depende deles para funcionar.

1. **Área da Sem Barreiras oficial.**
   - Fonte: Livro, Expansão sem Barreiras ("mesmos efeitos e custo de uma expansão completa com
     acerto garantido, mas não levanta barreiras, tendo um alcance superior para o acerto garantido").
   - Problema: a DA-11 tirou o `9 m × BT` e o Totem, e falou do alcance do Acerto Garantido. A área da
     própria Expansão ficou sem número.
   - Alternativas: (a) "Definida pela Mesa", sem número (**implementado**); (b) 9 m, como a
     Completa, lendo "mesmos efeitos"; (c) outro número do autor.
   - Impacto: a linha da Ficha e do criador da Sem Barreiras oficial.
2. **Golpeador de vários golpes dentro da Expansão.**
   - Fonte: Golpeador ("dividindo o dano adicional entre golpes") e Amplificação de Técnica ("o
     aumento de dano é aplicado em todos os Feitiços").
   - Problema: o dano fixo da Amplificação e do Ritual pode ser dividido entre os golpes, como o
     dano adicional, ou valer em cada golpe.
   - Alternativas: (a) dividido entre os golpes, com piso (**implementado**); (b) em cada golpe.
   - Impacto: o fixo de cada golpe do Golpeador com a Expansão no ar.
3. **Fortalecer a Redução de Dano Corporal.**
   - Fonte: Guia ("aplique metade do efeito como um bônus adicional") e DA-12 ("só fortalecer
     grandezas objetivamente numéricas previstas pela regra").
   - Problema: a linha tem dois números, a RD e a quantidade de tipos.
   - Alternativas: (a) só a RD (**implementado**, o que o código antigo também fazia); (b) a RD e
     metade dos tipos.
   - Impacto: a RD Corporal fortalecida.
4. **Quantas condições cabem num Acerto Garantido de Condição.**
   - Fonte: Guia, Acerto Garantido ("é apenas um efeito... desde que seja apenas uma" e "escolher
     causar condições garantidas, como Paralisia ou Atordoamento, mas não Desmembramento").
   - Problema: "um efeito só" pode ser uma condição só, ou um pacote de condições que chega junto.
   - Alternativas: (a) várias, sem trava, com o Desmembramento proibido (**implementado**); (b) uma
     condição só, com ERRO acima disso; (c) um AVISO acima de uma.
   - Impacto: o editor do Acerto Garantido e a validação da Expansão.
5. **Abrir uma Expansão durante a Exaustão de Técnica.**
   - Fonte: Livro ("deixa a técnica inutilizável") e DA-16 ("Não bloqueia Aptidões").
   - Problema: a Expansão é uma Aptidão, mas ela imbui a técnica na barreira.
   - Alternativas: (a) abre normalmente, lendo a DA-16 ao pé da letra (**implementado**); (b) a
     Exaustão trava a abertura.
   - Impacto: o botão Abrir da Ficha e o seletor da Aba Buffs.
6. **O Funcionamento Básico durante a Exaustão de Técnica.**
   - Fonte: DA-16 ("suprime passivos da Técnica quando identificáveis").
   - Problema: o Funcionamento Básico é o núcleo da técnica, e não é Feitiço. Não está claro se ele é
     um "passivo da Técnica".
   - Alternativas: (a) continua valendo, só os Feitiços (Passivos e Auxiliares ligados) saem
     (**implementado**); (b) sai do Motor junto, como na Técnica Inata bloqueada.
   - Impacto: os números da ficha durante a Exaustão.
7. **O fim do combate com a Expansão aberta.**
   - Fonte: Livro ("A exaustão só é aplicada após o domínio ser desmanchado, seja a força ou por
     realmente ter tido o seu efeito finalizado"). O Livro não fala do fim do combate.
   - Problema: a bancada zera os estados fora de combate, e a Expansão aberta precisa fechar de
     algum jeito.
   - Alternativas: (a) fecha e cobra a Exaustão de Técnica (**implementado**); (b) fecha sem cobrar;
     (c) fica aberta, sem efeito, até alguém fechar.
   - Impacto: a Exaustão de Técnica que sobra depois da luta.
8. **O dobro de movimento da Expansão vale no voo?** (anotado em 2026-10-09, com o canal `voo`)
   - Fonte: Expansão ("Seu movimento dobra dentro da sua própria expansão") e Lento ("Toda forma de
     movimento do personagem", que mostra que "movimento" no Livro cobre o voo).
   - Problema: o texto da Expansão fala de "movimento", e o voo é um Deslocamento à parte.
   - Alternativas: (a) dobra o voo também, pelo mesmo `movimentoMult` (**implementado**); (b) dobra
     só a caminhada.
   - Impacto: o voo do Herdeiro Celeste (e de qualquer fonte de `voo`) com a Expansão no ar.

**Precisa:** o autor responder cada item.
**Anotado:** 2026-10-08, na implementação da Técnica Máxima e da Expansão de Domínio

### Novo Estilo das Sombras: leituras da Expansão que a DA-09 manda perguntar
**Onde:** `docs/afty-estilo-sombras.md`, `src/systems/afty/afty-estilo-sombras.js` e o catálogo do Estilo
**Situação:** o autor adotou a *Expansão do Novo Estilo das Sombras (F&M 2.5)* em 2026-10-04 e decidiu as
leituras principais. Estas oito ficaram fora das decisões e são interpretação de regra, então cada
uma é **NOVA DECISÃO NECESSÁRIA**. Enquanto não houver resposta, o ponto fica como texto na ficha.

1. **Margem Crítica no Nível 4.** Fonte: *"recebe um bônus igual a -1 na margem crítica no nível 5,
   no nível 13 sua margem crítica é reduzida em -2"*. Problema: o Estilo começa no Nível 4, e o texto
   não diz o que o efeito dá antes do 5. Alternativas: (a) nada até o 5; (b) -1 desde o 4. Impacto:
   uma Técnica de Nível 4 com Margem. Hoje: (a), sem número no Nível 4.
2. **"Usa Reação".** Fonte: *"Caso seja um estilo que utilize sua reação ao invés de usar metade do
   seu BT, você utiliza seu BT inteiro durante a reação."* Problema: não diz o que fica valendo fora
   da reação. Alternativas: (a) a Técnica inteira só vale na Reação, com BT inteiro; (b) os efeitos
   de metade do BT viram BT inteiro só no instante da Reação, e fora dela seguem metade. Impacto: o
   número de toda Técnica marcada. Hoje: a marca é guardada e aparece na ficha, sem mudar número.
3. **Recarga do Contra-Ataque.** Fonte: *"você deve definir a quantidade de contra ataques que serão
   usados"*. Problema: não diz se a quantidade é por rodada ou por Domínio aberto. Alternativas:
   (a) por rodada; (b) por Domínio aberto. Impacto: o contador da Ficha e do Encontro. Hoje: a
   quantidade aparece na ficha, sem contador, até a resposta.
4. **Troca da Durabilidade no Funcionamento Básico.** Fonte: *"você pode trocar a aptidão de Domínio
   (Durabilidade) para o Estilo da sua esgrima"*. Problema: no Livro a Durabilidade do Domínio
   Simples é o Nível de BAR + 1, e não Domínio, e o Afty não calcula a Durabilidade. Alternativas:
   (a) a Durabilidade passa a ser a Aptidão escolhida + 1 no lugar do BAR; (b) outra fórmula do
   autor. Impacto: só a Durabilidade. Hoje: a escolha é guardada e mostrada, sem número.
5. **Bônus de Acerto "(ESPECIFICAR)".** Problema: o texto não diz o que se especifica. Alternativas:
   (a) o tipo de ataque (corpo a corpo, à distância, amaldiçoado); (b) uma arma; (c) as duas formas.
   Impacto: o alvo do bônus. Hoje: (a), a única que o canal `bonusAcerto` já sabe, com a escolha
   marcada como provisória até a resposta.
6. **BAR 5 contra TR de alvo único.** Fonte: *"Você também no nível 5 de BAR, caso seja alvo de uma
   TR (Fortitude ou Reflexos) de alvo único, você pode utilizar sua rolagem de Reflexos contra a CD
   do ataque"*. Problema: não diz se isso vem junto do Contra-Ataque ou se é uma modificação à parte,
   que ocupa vaga. Alternativas: (a) vem com o Contra-Ataque no BAR 5, sem vaga; (b) modificação
   própria de 1 vaga. Impacto: o orçamento da Técnica. Hoje: texto na ficha do Contra-Ataque no BAR 5,
   sem custo nem automação.
7. **Dois Pré-Requisitos no mesmo efeito.** Fonte: *"consideram que sua Aptidão para um dos efeitos é
   aumentada em 1, 2, 3 ou 4"*. Problema: o texto não diz se dois Pré-Requisitos podem apontar para o
   mesmo efeito, nem se somam. Alternativas: (a) somam; (b) vale o maior; (c) um por efeito.
   Impacto: o bônus de Aptidão considerado. Hoje: (a), com aviso na Técnica até a resposta.
8. **Exaustão quando a Técnica foi trocada no meio.** Fonte: *"Pontos de Exaustão são recebidos no
   momento em que o Domínio Simples é fechado"* e a decisão do autor (DA-08: "Se a Técnica utilizada
   possui exaustao: 2, ao fechar o Domínio: +2"). Problema: com a troca no meio, e desde 2026-10-11
   com várias Técnicas ligadas ao mesmo tempo (a DA-04 foi revogada), mais de uma Técnica pode ser
   usada na mesma ativação. Alternativas: (a) somam as Técnicas usadas, cada uma uma vez; (b) só as
   ligadas no fechamento; (c) a maior delas. Impacto: a Exaustão de quem liga ou troca. Hoje: (a),
   porque (b) deixaria trocar para uma Técnica sem Exaustão antes de fechar.

**Precisa:** o autor responder cada item. Cada resposta é uma linha do catálogo ou da sessão.
**Anotado:** 2026-10-04, na implementação da Expansão do Novo Estilo das Sombras

### The Crimsom Queen: definir Catalisadora
**Onde:** `addons/the-crimsom-queen.json`, Yearning Mircalla
**Situação:** addon implementado, propriedade Catalisadora preservada no texto da arma. PDF e catálogo nativo não trazem seu efeito numérico.
**Precisa:** autor informar a regra de Catalisadora para automatizar eventual modificador. Pergunta enviada, demais encantamentos e manifestação implementados.
**Anotado:** 2026-10-01, validação final de Bloodfeast

### Yna: cinco leituras para confirmar
**Onde:** `addons/yna.json` e `docs/afty-yna.md`
**Situação:** o pacote da Yna (Kitsune, Clã Getsurin, Treino de Cônjuge e Treino de Desenvolvimento Amaldiçoado) entrou em 2026-09-29 com quatro decisões do autor por pergunta com opções. Estas cinco leituras ficaram por conta própria, cada uma no lado mais simples, e nenhuma muda o que já foi decidido:
1. **Forma de Raposa com Desenvolvimento Exagerado.** O texto diz *"você é considerado como tamanho pequeno"*, que é tamanho ABSOLUTO. O canal `tamanho` conta degrau, então a Forma escreve `-1`: uma Kitsune com a Anatomia Desenvolvimento Exagerado (+1, Grande) vira Médio na Forma, e não Pequeno. Para quem não tem a Anatomia, dá Pequeno certo.
2. **O +2 de Percepção vale em toda Percepção** enquanto a Forma está ligada. O texto restringe a *"(Faro e audição)"*. A linha aparece no hover como "Forma de Raposa (Faro e Audição)" para dizer o recorte.
3. **"O nível de sua menor aptidão"**, na etapa 4 do Treino de Desenvolvimento, vira um ponto LIVRE de Nível de Aptidão, igual ao Estudo do Jujutsu. O Motor não sabe qual é a menor, e o jogador põe o ponto onde quiser.
4. **Pensamento Mútuo** soma metade do BT DA PRÓPRIA ficha na Iniciativa (aparado para baixo), e vale para os dois cônjuges sem conferir quem tem a maior Iniciativa. É o mesmo desenho que o autor aceitou na Dupla Empenhada do Flugel. O texto diz *"metade do BT de seu parceiro"* e só para a maior Iniciativa da dupla.
5. **Focos das etapas 1 a 3 do Treino de Desenvolvimento.** O texto só marca a etapa 4 ("2 focos"), e as outras ficaram com 1 Foco cada.
**Precisa:** o autor confirmar cada item ou dizer qual muda. O 1 pede uma variável de tamanho no DSL ou um canal que FIXA o tamanho, e os outros são uma linha do JSON.
**Anotado:** 2026-09-29, ao fazer o pacote da Yna

### Técnicas Marciais: o que ficou provisório (2026-10-27)
**Onde:** `src/systems/afty/afty-tecnicas-marciais.js`, `afty-derive.js`, `afty-feiticos.js`. Guia: `docs/afty-tecnicas-marciais.md` (seção 9 tem a lista inteira).
**Situação:** a calculadora está feita nos dois sistemas, e o plano seguiu a recomendação nas dezesseis perguntas que o autor não respondeu. As que mais mudam número: (1) a ordem em que a vaga `vagasFeitico` serve Estilo, Técnica Marcial e Feitiço (provisório nessa ordem), (2) Dominância, Manipulação Perfeita e Treinos com `escolhaFeiticos` NÃO reduzem o custo da Técnica, (3) o Sangramento da Técnica de Ataque fica só como Fraca, sem a tabela variável, (4) o Encantamento Complementar ("+2 na CD de Especialização e de Estilo Marcial") segue fora porque o Afty tem uma CD só, (5) Técnica Marcial não conta como Feitiço no requisito "Possuir Feitiços" de Talento, (6) os dados do Elementalista e da Amplificadora entram Após Ataque e não dobram no crítico, (7) o contador de acertos da Ficha é manual e a expiração da Amplificadora também.
**Também fica sem conferência no navegador:** o painel do Encontro com a linha nova, o Gêmeo Restringido, o Não-Feiticeiro e o Sem Técnica com o Addon Estilo Marcial (cobertos só pelos asserts `t-tecnicas-marciais`, `t-estilo-marcial` e `t-nao-feiticeiro`), e a aba G2, que só abre pela prévia (`.audit/tecnicas-marciais-20261027/`).
**Precisa:** o autor responder as dezesseis, por pergunta com opções, e abrir uma ficha de cada origem acima na tela.
**Anotado:** 2026-10-27, ao entregar as Técnicas Marciais

### Fórmula de Combate Entrópica: as leituras do PDF que faltam, antes de cada fase
**Onde:** `docs/afty-formula-entropica.md`, seção "Perguntas em aberto" (a lista inteira e numerada mora SÓ lá, para não haver duas cópias)
**Situação (2026-11-14):** a Fase 2c refez a classe: sem herdeira, a origem escolhe Conjurador e/ou Suporte (INT), as Dádivas do Céu do livro entram. As respostas da Fase 3 vieram e ela está liberada. A 2b será REDESENHADA (editar os Itens Base do sistema com 1,5x, sem a Criação de Equipamentos). As Fases 4 e 5 foram ADIADAS pelo autor. Ficam as perguntas em aberto: a Estamina da classe (6 e 5 por nível, e não os 4 do Restringido), as Bases do Conjurador que só servem a Feitiço aparecendo sem efeito, e a ficha antiga com a herdeira `res_intelectual` que perde a classe ao atualizar o pacote, e a vaga extra de Dádiva do Treino de Potencial Físico (4ª etapa), que chega pelo `vagasEscolha` da escolha `dadiva_do_ceu` da Habilidade e não alcança a escolha `dadiva_intelectual` da origem. Antes: o Addon foi planejado em 5 fases em 2026-09-28, e as Fases 0, 1 e 2 estavam feitas. Mais uma observação da Fase 2: com o contador de falhas ligado a Atenção sobe junto, porque o bônus vale em toda perícia e a Atenção sai da Percepção.
**Precisa:** o autor (ou Dr. Xeno, por ele) responder as perguntas de cada fase ANTES de ela começar. Elas vão por pergunta com opções, em lotes por fase.
**Anotado:** 2026-09-28, no planejamento do Addon

### Maldição - Era de Ouro: o que ainda é só texto, e o que vale mais largo que o livro
**Onde:** `addons/maldicao-era-de-ouro.json` (`acrescenta.caracteristicasAmaldicoadas` e o Tipo De Medo) e `src/systems/afty/afty-efeitos.js` (os canais)
**Situação:** das 18 do pool, 10 têm número no Motor e 8 se declaram `mesa` (a marca "Mesa" na tela, e um assert em `asserts/t-maldicao-era-de-ouro.mjs` cobra que nenhuma fique muda). As de mesa ficam assim por falta de mecanismo, e cada uma pede uma decisão de desenho antes de virar número. Nenhuma foi suposta.
1. **Capacidade de Voo e de Nado** (*"transformar seu deslocamento de caminhada em deslocamento de voo"*, uma vez por rodada, ação livre). O `movimento` é um número só. Proposta: um estado de bancada "Voando" e "Nadando" que apenas rotula o deslocamento já calculado, sem canal novo. Falta o autor dizer se voo e nado têm cálculo próprio (multiplicador, teto) ou se vale o número da caminhada, como o texto diz.
2. **Braços Extras, o "+2 em Atletismo se tiver pelo menos duas mãos livres"**. O autor aprovou em CX1 a declaração manual Duas Mãos Livres, desligada por padrão na sessão. A Anatomia nativa está integrada com `gatilhoSessao: anatomia_duas_maos_livres`. Falta integrar a característica do addon em CX2, reutilizando o mesmo estado, sem reabrir essa decisão.
3. **Alma Maldita** do addon: falta integrar o conteúdo à operação fracionária e ao contador diário de CX2. A decisão de recarga foi respondida: **Novo Dia manual, separado de Descansar**. O mecanismo nativo já existe, não usar `rdAlma` fixa nem recarga por descanso para representar a regra.
4. **Guia Espiritual** (*"recebe um aliado seguindo as regras da página 348"*). O Afty tem o teto de aliados por Grau (`limiteDeAliados`). Falta o autor dizer se o Guia é UM ALIADO A MAIS que o teto, ou só o direito de ter um dentro dele.
5. **Anatomia Incompreensível, Devorador de Energia, Energia Tóxica e Presença Nefasta** do addon ainda precisam de ligação de conteúdo às operações. CX2 entregou os mecanismos das Anatomias nativas sobre CL1/CL2. Não é mais ausência de motor de reação. Conferir cada regra do suplemento antes de mapear o pacote, incluindo suas diferenças de nível e duração.
6. **Tipo De Medo, "Resquícios de Emoções"** (*"reduzir o pré-requisito de nível de UM grupo de aptidões em 1"*). O canal `reduzNivelAptidao` não tem alvo por grupo, então o pacote aplica em TODOS os grupos, mais largo que o livro e nunca mais estreito. Proposta: um `alvo` de grupo no canal (Aura, Controle e Leitura, Barreira, Domínio, Maldição, Especiais), com a escolha do grupo no card da Origem, e o `avaliarRequisitoAptidao` lendo o desconto do grupo da aptidão. Falta o autor dizer se a escolha do grupo é fixa ou se pode ser trocada.
**Precisa:** a decisão do autor em cada item, e só então o canal ou o estado correspondente.
**Anotado:** 2026-09-23, ao fazer as Características Amaldiçoadas com escolha mexerem no número
**Nota:** a recarga diária manual e a redução fracionária de Alma Maldita foram entregues para a Anatomia nativa em CX2 (2026-11-01). Falta a integração própria deste addon, sem reabrir a decisão respondida. Articulações Extensas foi automatizada na versão 2.1.1 do pacote, em 2026-10-03, e saiu desta fila.

### A CD de Especialização e a CD Amaldiçoada são duas no livro
**Onde:** `src/systems/afty/afty-derive.js` (a `cd` única) e o canal `cd`
**Situação:** o livro separa as duas: cada classe tem "Atributos Chave" para "calcular a CD das suas habilidades de especialização" (Combatente: Força, Destreza ou Sabedoria), e o Reforço Amaldiçoado diz "Sua CD de Especialização e Amaldiçoada aumenta em +2". O sistema tem uma CD só, pelo Atributo da Técnica, e o `atributosChave` do catálogo não é lido. Consequências: um Combatente com Técnica em Inteligência resiste pela INT nas habilidades de classe, e o Aprimoramento Especializado ("metade do modificador do seu atributo chave em sua CD de Especialização") sobe também a CD de Feitiço e Aptidão.
**Precisa:** decidir se o sistema ganha a segunda CD (a escolha do atributo-chave por classe, e o destino de cada fonte: Implemento Marcial nas duas, Aprimoramento Especializado e Complementar só na de Especialização).
**Anotado:** 2026-09-23
**Nota:** o autor respondeu *"Não fazer agora"* em 2026-09-23, na rodada de automação do Combatente. A entrada fica.

### A camada de imagem do tema pode virar ambiente FIXO?
**Onde:** `src/systems/afty/ficha/ficha.css`, `.afty-ficha-corpo::before` (e o `::after` dos modos Caber e Tamanho Real)
**Situação:** saiu da entrega de performance de 2026-09-22, que atacou a lentidão da Ficha Final em nível alto. O `::before` usa `position: absolute` com `inset: 0` dentro de um `.afty-ficha-corpo` que embrulha o `<main>` inteiro, então ele estica por TODA a altura rolável. Numa ficha de nível alto isso é uma superfície de milhares de pixels que o navegador reescala para `cover` e repinta junto com a rolagem. Trocar para `position: fixed` limitaria a camada à tela e casaria com o brilho de fundo, que virou camada fixa na mesma entrega.
O conserto NÃO foi feito porque o comentário logo acima da regra diz que acompanhar toda a altura da aba é proposital, e nos modos Caber e Tamanho Real a cópia de ambiente existe justamente para a imagem não terminar numa faixa preta quando a aba é mais alta do que ela. Mudar sem decisão quebraria um enquadramento escolhido a dedo.
Vale notar que o custo só aparece em ficha COM imagem de tema: sem ela a camada é `background-image: none` e não pesa.
**Precisa:** o autor dizer se a imagem de ambiente pode ficar presa à tela (mais barata, e some a faixa preta de graça) ou se ela tem de continuar acompanhando a altura da aba.
**Anotado:** 2026-09-22, na entrega de performance da Ficha Final

### Feitiços Permutativos: leituras para confirmar
**Onde:** `src/systems/afty/afty-feiticos.js` (bloco FEITIÇOS PERMUTATIVOS), `afty-combate-conjurador.js` (`travaDaPermuta`) e `asserts/t-feiticos-permutativos.mjs`
**Situação:** os Permutativos foram entregues em 2026-10-02 com as dez decisões do autor (em `docs/afty-feiticos-permutativos.md`). Sobraram pontos que o texto não fecha, e cada um saiu pela leitura abaixo. Os três primeiros são dado do motor, e trocar é editar uma linha e o assert.
1. **Margem só pela troca no Nível 1 existe só na Imediata** (`PERMUTA_ABRE_CELULA`), a coluna em que a Margem nasce na tabela. Duradoura e Sustentada seguem sem Margem nos Níveis 0 e 1.
2. **O bônus original (teto da Perícia) é lido antes da Liberação Máxima**, que é de mesa, para o teto não mudar entre o criador e a Ficha.
3. **O Bônus em Rolagem ganhou alvo de perícia**, e sem ele segue Toda Rolagem (perícia, TR e ataque, como antes). A troca de perícia só abre com uma perícia escolhida.
4. **A base da Defesa é 10 + o atributo que a Defesa usa**, então o Músculos Desenvolvidos (Força no lugar da Destreza) também muda a base.
5. **"RD Geral a perder" é RD Geral menos a redução não ficar abaixo de zero** ("o mesmo se aplica para a RD").
6. **Margem a perder numa arma é o crítico dela estar pelo menos a redução abaixo de 20** (uma arma 19-20 tem 1 de margem). A troca é tudo ou nada por arma.
7. **A RD ganha vai para a RD Geral**, o mesmo canal que a RD do Feitiço já usa, e por isso cobre todos os tipos dele ("A RD recebida é aplicada para todos os tipos de RD do Feitiço").
8. **Transformação e Passivo não recebem Permutativo**, porque o texto fala só do Auxiliar.
**Precisa:** confirmação do autor, ou a leitura certa de cada item.
**Anotado:** 2026-10-02, na entrega dos Feitiços Permutativos

### Condições: leituras para confirmar
**Onde:** `src/systems/afty/afty-condicoes.js` (`CONDICAO_EFEITOS`) e `asserts/t-condicoes-efeitos.mjs`
**Situação:** as condições mexem no número desde 2026-09-21, sem acumular entre si (a regra do autor). O texto deixou pontos abertos, e cada um saiu pela leitura abaixo. Os cinco primeiros são dado do catálogo, e trocar é editar uma linha e o assert. Os outros cinco são código.
1. **Caído entra como -3 na Defesa**, como o próprio livro o conta no exemplo "enredado e caído sofre -3 na Defesa, não -5". O +3 contra ataque a distância fica no texto, e não muda número.
2. **Sofrendo: os -5 valem na Concentração** (o teste nomeado do Motor). Os -5 em Prestidigitação só valem para ritual e ficam no texto.
3. **Confuso não mexe em número.** Os -4 são só "para se manter de pé".
4. **Exposto não mexe em número da ficha dele.** O +4 e o dano extra são do atacante.
5. **Metade do movimento arredonda para baixo no quadrado de 1,5m** (15m viram 7,5m, 10,5m viram 4,5m).
6. **Condenado vale nos cinco gastos** (Feitiço, Domínio, Estilo, Invocação e Aptidão) e entra DEPOIS do piso de 1 PE: um gasto de 3 com redução 5 fica em 1 e o Condenado leva a 2.
7. **Perda de vida do Sangramento não é dano**: o PV Temporário não protege e a Guarda não se quebra. A rolagem é por botão, e não automática na virada de rodada.
8. **As três Especiais (Indefeso, Invisível, Surpreso) são oferecidas na Ficha e na bancada**, e não no editor de Feitiço, porque ficam fora da lista de níveis.
9. **Surdo em combate:** a Iniciativa da ficha cai 5, mas a ordem de turnos já rolada no Encontro não é mexida sozinha.
10. **Valor manual da aba Cálculos vence a condição**, como vence todo efeito: uma Defesa sobrescrita à mão não cai com o Paralisado.
**Precisa:** confirmação do autor, ou a leitura certa de cada item.
**Anotado:** 2026-09-21, na entrega das Condições
**Nota (2026-10-07, revisão M03):** o item 6 não alcança o Invencível sob o Sol. A ativação e a manutenção dele cobram 4 PE fixos por `gastaPe` (`alteraEstadoCombate` e `avancaInvencivelSobOSol`, ficha-sessao.js), fora do `custoEmPe` onde o Condenado entra, e a fonte própria do Ápice não está no Livro de Regras. Precisa: dizer se o Condenado aumenta o custo de ativação e o de manutenção do Ápice. Se sim, os dois passam pelo `custoEmPe`.

### Sem Técnica - Liberto: seis leituras para confirmar
**Onde:** `addons/sem-tecnica-liberto.json` (o pacote) e `asserts/t-liberto.mjs` (as expectativas)
**Situação:** o pacote foi entregue em 2026-09-21 e funciona, mas o texto do autor deixou seis pontos abertos, e cada um saiu pela leitura abaixo. Todas são DADO do pacote, então trocar qualquer uma é editar o JSON e o assert, sem código.
1. **Conta como Sem Técnica para Talento de Origem.** O Liberto alcança Estudo de Aptidão e Noção e Preparação, porque o `variacaoDe` o qualifica como a mãe.
2. **Restrições copiadas do Sem Técnica.** O texto não as repete: sem Feitiços (vem da mãe) e sem Especialista em Técnicas (`especializacoesVetadas`, escrito no pacote).
3. **"Técnica de estilo adicional" (10 e 15) é vaga EXCLUSIVA de Técnica de Estilo** (`vagasEstilo`), que não serve para Feitiço nem Habilidade Geral.
4. **"Alcance" do Domínio Simples (19) é a área**, o canal `areaDominioSimples`, que soma no raio. O Domínio Simples do Afty não tem outro número de alcance.
5. **Nível 3, "+2 em 1 perícia ou TR", é UMA escolha** entre as perícias e os cinco TRs, sem jogada de ataque.
6. **As listas de perícia deixam de fora as complementares** (Direção, Sobrevivência, Teologia), o mesmo recorte do Sem Técnica do livro. Vale para os bônus e para a troca de atributo do Inquebrável.
**Precisa:** confirmação do autor, ou a leitura certa de cada item.
**Anotado:** 2026-09-21, na entrega do pacote

### A escada do desarmado básico vale Nível de Dano na criatura?
**Onde:** `src/systems/afty/afty-efeitos-conteudo.js` (as linhas `(escada)` do Corpo Treinado e das Armas Naturais) e `afty-niveis-dano.js` (`DESARMADO_BASE`)
**Situação:** na criatura o dado do desarmado não existe, e a escada do Corpo Treinado virou `nivelDano`
(um degrau por subida, ver `afty-escada-dado-nivel-dano`). A regra nova do livro dá a TODO personagem
uma escada (1d4 a 1d12 nos níveis 5, 9, 13 e 17) e ao Restringido a do Lutador. Na ficha de jogador as
duas entraram como dado. Na criatura não entrou nada, porque ninguém decidiu se "personagem" alcança
criatura, nem se cada subida vale +1 Nível de Dano lá.
**Precisa:** o autor dizer se a criatura ganha as duas escadas como Nível de Dano. Se sim, emitir as
linhas `(escada)` e acrescentá-las a `ESCADAS_DESARMADO_NO_MOTOR`, para o jogador não contar duas vezes.
**Anotado:** 2026-09-16, ao implementar os Ataques Desarmados.

### Poder da Trindade: recuperação diária e encerramento do estado

**Onde:** `src/systems/afty/afty-alto-nivel.js` (`api_poder_da_trindade`), `afty-combate.js` e `ficha/ficha-sessao.js`.

**Situação:** o texto enviado pelo autor já consta no catálogo. Falta a ativação e a ligação dos efeitos. O motor separa RD geral de RD à alma, portanto os 40 contra todos os tipos precisam alcançar ambas. A ficha possui um único descanso e ainda não representa sucesso automático nas rolagens.

**Precisa:** definir se o uso diário é recuperado manualmente ou pelo botão Descansar. Confirmar quando cobrar os 2 pontos de exaustão se o estado for desligado ou o combate terminar antes da virada de rodada. Confirmar se os acertos automáticos e os +10 de dano também abrangem Feitiços com jogada de ataque.

**Anotado:** 2026-09-14, pedido de ativação de Poder da Trindade. Perguntas enviadas ao autor, implementação aguardando essas decisões.

### Controlador: as reações que rolam dado não têm onde aparecer

**Onde:** `src/systems/afty/afty-invocacoes.js` (`opcoesDeUso`)

**Situação:** duas habilidades fecham um número que a mesa precisa no meio da luta e não têm
onde aparecer.

- **Proteger Invocação (2°)** *"reduzir o dano que ela receberá em um valor igual a Xd6 + seu
  modificador de Presença ou Sabedoria. X é igual ao seu bônus de treinamento."*
- **Proteção Avançada de Invocação (6°)** *"a reação para reduzir dano normal tem seu valor
  aumentado para Xd8"*, e *"você receberá apenas metade do dano total"*.

Isso é exatamente o formato de **Autonomia** e **Resistência Sobrecarregada**, que já viram
pílula na linha "Uso" do card da invocação com o número pronto (`2 * grau PE`, `N PE, +N0 PV`).
As duas de cima ficaram de fora, e a mesa reabre o livro para saber quanto rola.

**Precisa:** o autor confirmar duas coisas antes de eu ligar.
1. O modificador é **escolha do jogador** entre Presença e Sabedoria, ou é sempre o maior?
2. Com Proteção Avançada, o `Xd8` **substitui** o `Xd6` (é o que "aumentado para" sugere), certo?

**Anotado:** 2026-09-02, na revisão de todos os poderes de Controlador

---

### Controlador: seis poderes dão bônus que dependem de POSICIONAMENTO

**Onde:** o Motor não tem canal para isto em nenhum sistema

**Situação:** seis habilidades dão número, e o número depende de quantas invocações estão perto
de alguém. A ficha não sabe posição, então nenhuma delas está ligada:

| habilidade | o que dá | de quem depende |
|---|---|---|
| Guarda Viva (2°) | +1 de Defesa **ao dono** por invocação a 3 m | quantas estão a 3 m |
| Rede de Detecção (2°) | +2 em Percepção e +2 de Atenção **ao dono**, por invocação a 3 m | idem |
| Camuflagem Aprimorada (2°) | 10% de erro por invocação adjacente | adjacência |
| Combate em Alcateia (6°) | +1 Nível de Dano **ao dono** por invocação no alcance do alvo | posição do alvo |
| Táticas de Alcateia (6°) | −metade do BT na Defesa e nos TRs **do inimigo** flanqueado | flanqueamento |
| Flanco Avançado (10°) | idem, ampliado | idem |

Elas caem em duas famílias diferentes: as quatro primeiras mexem no DONO, as duas últimas no
INIMIGO. A do inimigo não tem ficha onde escrever, e provavelmente é de mesa para sempre.

As do dono têm uma saída pronta e usada no projeto: a **bancada de combate**
(`COMBATE_ESTADOS`), onde um estado vira variável de DSL e o `quando` liga o efeito. Bastaria um
estado numérico do tipo "invocações a 3 metros" para as três primeiras passarem a somar.

**Precisa:** o autor dizer se quer esse estado na bancada. Ele é um contador (0 a N), e a
bancada hoje tem interruptores e faixas, não contadores livres.

**Anotado:** 2026-09-02, na revisão de todos os poderes de Controlador

---

### Controlador: Frenesi da Invocação e Companheiro Avançado

**Onde:** `src/systems/afty/afty-invocacoes.js`

**Situação:** dois casos que não cabem em nenhuma das listas acima.

**Frenesi da Invocação (2°)** dá à invocação, por uma rodada, **−5 de Defesa e −5 em testes de
resistência**, em troca de atacar duas vezes. É estado temporário, e a invocação **não tem
bancada de combate** (a bancada é da criatura). Ligar isso é criar uma bancada para a invocação,
que é sistema novo, não um canal.

**Companheiro Avançado (4°)** faz o companheiro *"se tornar também um aliado de um tipo a sua
escolha... começa como iniciante, no nível 6 veterano e no 12 mestre"*. Depende do sistema de
**Aliados**, que o Afty ainda não tem como catálogo próprio.

**Precisa:** o autor dizer a prioridade das duas. Nenhuma é conserto, as duas são sistema novo.

**Anotado:** 2026-09-02, na revisão de todos os poderes de Controlador

---

### Invocação: o bônus de Característica em Jogadas de Ataque não chega às Ações

**Onde:** `src/systems/afty/afty-invocacoes.js` (`acertoDe` em `resolveTestesInvocacao`, e
`resolveAcao`)

**Situação:** a Característica de Teste com alvo **Ataque** soma só na Jogada de Ataque da própria
criatura, a linha do golpe improvisado. O `bonusAtaque` de cada Ação não a lê: ele soma atributo,
treino, metade do Nível de Controlador e o canal `acerto`, e para aí. Já o canal `acerto` do Motor
alcança as duas.

Achado ao ligar o Motor na Característica Livre. A regra "duas Características com o mesmo efeito não
acumulam" pedia que o `acerto` de uma Livre disputasse com a Característica de Ataque, e as duas não
mexem no mesmo número. Por isso hoje elas **não** disputam, e isso está escrito no
`agregarCaracteristicas`.

**Precisa:** o autor dizer se "bônus em Jogadas de Ataque" vale para as Ações da invocação. Se valer,
a Característica passa a somar no `bonusAtaque` das Ações, e aí ela e o `acerto` da Livre viram o
mesmo efeito e passam a disputar.
**Anotado:** 2026-09-10, ao ligar o Motor na Característica Livre

### O "enquanto" da Característica Livre não enxerga estado de mesa

**Onde:** `src/systems/afty/afty-invocacoes.js` (`buildInvocacaoDslContext`)

**Situação:** o Motor da Livre avalia no namespace da invocação: grau, atributos, tipo, marcadores, o
`nd` e o `bt` do dono, mais `sempre` e `nunca`. Nada de sessão: em campo, auxílio ligado, PV atual ou
os estados da bancada do dono. Uma Característica que valha "enquanto estiver em campo" não tem
variável, e o nome que não existe fica vermelho no editor.

**Precisa:** o autor dizer se o contexto da invocação ganha o estado da sessão dela. O
`sessao.invocacoes` já chega ao `resolveInvocacao` para os auxílios, então o cano existe. É o mesmo
caminho que a Frenesi da Invocação pediria.
**Anotado:** 2026-09-10, ao ligar o Motor na Característica Livre

### ASSUNÇÃO: no pool do jogador, cada família de Invocação disputa só consigo mesma

**Onde:** `src/systems/afty/afty-efeitos.js` (`FAMILIAS_EXCLUSIVAS`, campo `grupoJogador`)

**Situação:** a divergência `poolExclusivo` (2026-09-11) partiu o pool do jogador em grupos. O autor
listou *"SE ACUMULAM COM OS ACIMAS E ENTRE SI (Ações Invocações, Caracteristicas Invocações;
Habilidades Únicas de Itens)"*, e na mesma conversa explicou que a Habilidade Única de um item **não**
soma com a de outro item. Por isso o "entre si" foi lido como "entre as categorias", e não "dentro da
mesma família".

As duas famílias de Invocação (`shikigamiAcao` e `shikigamiCaracteristica`) ficaram com a mesma
leitura: cada uma no próprio grupo, somando com todo o resto e disputando só consigo mesma. Hoje isso
não move número nenhum, porque **nenhuma das duas emite efeito** (não existe cano da invocação para o
pool do dono). Os auxílios de Invocação ligados na mesa somam sem `exclusivo`.

**Precisa:** o autor confirmar. Duas Ações de Shikigami dando +2 de Defesa ao dono somam (+4) ou vale
a maior (+2)? E uma Ação com uma Característica? Se somarem, o `grupoJogador` delas deixa de existir e
o assert `t-bencao-forja.mjs` muda na tabela dos grupos.
**Anotado:** 2026-09-11, ao ligar o pool em grupos do jogador

### Ficha de Player: as etapas de Linha de Treinamento que pedem teste

**Onde:** `src/systems/afty/afty-treinamentos.js`, `AftyCreatureBuilder.jsx` (`TreinoLinha`)

**Situação:** o Treino Especial do jogador passou a anotar a tentativa em 2026-09-16 (Interlúdios,
Sucessos, Ganhos e a CD, divergência `interludioComTeste`). As etapas das Linhas de Treinamento que
pedem teste continuam como antes: marcar a etapa já concede, e o jogador só marca depois de passar
na mesa.

**Precisa:** o autor dizer se as etapas com teste ganham a mesma anotação. O pedido de 2026-09-16
falou só de Feitiço e Habilidade.
**Anotado:** 2026-09-10, na varredura dos restos de "criatura" no /Player
**Nota:** reescrita em 2026-09-16, quando a metade do Treino Especial foi feita.

### PERGUNTA AO AUTOR: o desempate entre Imunidade e Vulnerabilidade
**Onde:** `src/systems/afty/afty-defesas-dano.js`, `asserts/t-defesas-dano.mjs`
**Situação:** a aba de Resistências (então chamada Defesas) nasceu em 2026-09-02 e resolve as quatro
coisas por tipo de dano. O
que ela NÃO faz é escolher um vencedor quando o mesmo tipo recebe dois estados (a ficha diz
vulnerável e uma habilidade concede imunidade, por exemplo): ela mostra os dois e levanta um AVISO.

Isso é deliberado, e não um estado provisório por preguiça: a regra de desempate é do LIVRO. Escolher
aqui um "imunidade sempre ganha", ou o "resistência e vulnerabilidade se cancelam" que é convenção de
outros sistemas e não deste, esconderia a pergunta dentro de um número que parece certo.

Conflito é raro por construção: a Composição Elemental, a única aptidão que dá os dois, dá imunidade
a um tipo e vulnerabilidade ao tipo OPOSTO, que são tipos diferentes.

**Precisa:** o autor dizer o que acontece quando dois estados caem no mesmo tipo. Se houver regra, o
`resolveDefesasDano` passa a aplicá-la e o assert do conflito em `t-defesas-dano.mjs` é o primeiro
que tem de mudar.
**Anotado:** 2026-09-02, ao criar a aba de Defesas

### PERGUNTA AO AUTOR: o modal de import diz "N importadas" contando as recusadas
**Onde:** `src/components/Dashboard.jsx` (`ImportModal`, o `applyResult`, e o `handleImportResult`)
**Situação:** a mensagem de sucesso do modal de import conta o que o `parseImportText` leu, e não o
que entrou. Desde 2026-10-03 a porta de entrada vale nas três rotas, e um pacote com uma ficha de
cada livro importado no `/Afty` mostra "5 criatura(s) importada(s) com sucesso" quando só 2
entraram. O aviso "Fichas de Outro Grimório" do `App.jsx` abre por cima e diz o número certo, mas
ao fechá-lo a mensagem errada continua no modal. No Grimório público isso acontece desde
2026-09-12, com a primeira porta.

O número certo já existe: o `importMany` devolve `imported` e `skipped`, e o `handleImportResult`
do Dashboard só não o repassa para o modal.
**Precisa:** o autor dizer se o modal passa a contar o que entrou. A mudança é em `src/components/`
e vale para a 2.5.2 também, então entra pela forma 3 da lista do `AGENTS.md` (pedido do autor).
**Anotado:** 2026-10-03, ao medir a porta de entrada nas três rotas

### PERGUNTA AO AUTOR: a RD Específica pode ser aposentada?
**Onde:** `src/systems/afty/afty-derive.js` (`rdEspecifico`), `AftyTabDefesas.jsx`, o Preview e a
Ficha Final
**Situação:** em 2026-07-30 o autor decidiu que a RD Específica *"vai VIRAR RD POR TIPO DE DANO"*.
Ela era o jeito dele de tratar RD contra um tipo único quando eram poucos casos. O bloqueio de então
era a lista de tipos, que tinha só quatro, e **esse bloqueio caiu em 2026-09-02**: `TIPOS_DANO` tem
os quinze do livro e o canal `rdTipo` existe.

Hoje ela é uma quarta pilha que ninguém alimenta: nasce da fórmula por Tipo na criatura (Conjurador
e Misto), aceita override, aparece no Preview e na Ficha, e **não tem nenhum tipo de dano associado**,
que é justamente o que a substituição resolveria.

Na aba de Resistências ela já entra escondida quando vale zero (2026-09-05), para não dar destaque a uma
pilha de saída. Isso é paliativo, e não decisão.

**Precisa:** o autor dizer se a substituição vale agora. Se valer, o trabalho é migrar a fórmula por
Tipo para linhas de `rdTipo` e tirar `rdEspecifico` do `OVERRIDABLE`, do Preview e da Ficha, com
migração para as fichas que tenham override gravado nela.
**Anotado:** 2026-09-05, ao pôr as fontes de RD na aba de Defesas

### Automatizar os 16 encantamentos de Uniforme e Escudo que dependem de combate
**Onde:** `src/systems/afty/afty-equipamentos.js`, Ficha Final e Encontros
**Situação:** a revisão de 2026-10-05 ligou Resiliente e os dois Isolante; os 11 efeitos passivos
das duas listas agora funcionam. Os outros 16 ainda conservam apenas o texto da regra.
Uniforme: Aeronauta, Distorcivo, Escaldante, Estimulante, Impulso, Repulsor, Revestido com Espinhos
e Ricochete. Escudo: Avassalador, Bloqueador, Destruidor, Disco, Espinhoso, Esponja,
Expansão de Escudo e Intangível. Detalhamento em `docs/afty-equipamentos.md`.
**Atualização 2026-11-06 (CX5):** os controles de cargas, reações, duração e números dos 16 existem
em `ficha/ficha-encantamentos.js` (matriz em `entregas/CX5.md`), com asserts. Falta o que depende
de arquivo reservado: a linha de ataque do escudo nas Ações e a leitura de `escudoSuspenso` na RD
(derive), a mão livre do Intangível nos requisitos, e as telas de uso. O efeito em outra criatura
(Bloqueador, Expansão de Escudo, Repulsor sobre o alvo) é da mesa e do CX6.
**Precisa:** ligar as telas e o derive como acima. Os pré-requisitos já estão estruturados e devem
continuar valendo.
**Anotado:** 2026-10-05, revisão pedida pelo autor

### Confirmar o total de perícias das quatro Classes que o autor não citou
**Onde:** `src/systems/afty/afty-especializacoes.js`, `caracteristicas.pericias`
**Situação:** em 2026-08-31 o autor desmontou a frase do pacote de Classe: *"Especialista em Combate
(Combatente) fornece 2 Ofícios, Atletismo ou Acrobacia e 3 a Escolha. Totalizando 6 Perícias."* A
frase tem três partes, e o que separa a segunda da terceira é a pontuação: **"ou" é escolha, vírgula
é as duas**.

O parse foi aplicado às seis, e **duas estão confirmadas pelo autor** (Combatente 6 e Conjurador 6,
este da mensagem anterior). As outras quatro saem do mesmo parse e ninguém confirmou:

| Classe | Como ficou | Total |
|---|---|---|
| Lutador | 1 Ofício + 1 entre Atletismo ou Acrobacia + 3 quaisquer | 5 |
| Suporte | 2 Ofícios + Medicina + Prestidigitação + 3 quaisquer | **7** |
| Controlador | 1 Ofício + Percepção + Persuasão + 2 quaisquer | 5 |
| Restringido | 1 Ofício + 4 quaisquer, exceto Feitiçaria | 5 |

O que chama atenção é o **Suporte com 7**, o maior de todos, e é consequência de a lista dele ser por
vírgula ("Medicina, Prestidigitação") em vez de "ou".
**Precisa:** o autor conferir os quatro números. Se algum estiver errado, o que muda é só a linha
`pericias:` daquela Classe.
**Anotado:** 2026-08-31, ao aplicar o parse que o autor deu para o Combatente

### ASSUNÇÃO: `gemeosSemTecnica` abre as DUAS do Sem Técnica, e não só as nomeadas

**Onde:** `src/systems/afty/afty-origens.js` (`opcoesVerdadeirasOrigens`)
**Situação:** o autor pediu (2026-08-21) que o Gêmeo pudesse copiar **Estudos Dedicados** e
**Empenho Implacável**. A liberação foi implementada tirando o **Sem Técnica inteiro** da lista de
proibidas, e não nomeando as duas.

Hoje o resultado é idêntico: o Sem Técnica tem três características, e a terceira é o Bônus em
Atributo, que o filtro genérico já tira de toda origem. Sobram exatamente as duas.

**Onde isso diverge:** no dia em que o Sem Técnica ganhar uma QUARTA característica, ela entra
sozinha na lista do Gêmeo, sem ninguém decidir. É o mesmo envelhecimento calado do requisito `nota`.
**Precisa:** o autor dizer se a regra é "o Gêmeo pode copiar do Sem Técnica" (e aí está certo como
está) ou "o Gêmeo pode copiar estas duas" (e aí a liberação tem de nomeá-las).
**Anotado:** 2026-08-21, ao implementar a segunda liberação

### Coleta de Talismãs concede shikigami e a aba de Invocações não sabe

**Onde:** `asserts/exemplo-estilo-liberado.json` (o Talento `coleta_de_talismas`)
**Situação:** o Talento dá um shikigami de 4° grau, e mais um de 3°, 2° e 1° nos níveis 5, 10 e 15.
A aba de Invocações **não tem orçamento**: a pessoa cria a invocação que quiser, e nada conta quantas
ela pode ter. Então o Talento entra como texto e a criação acontece à mão, do jeito que já acontece
com toda invocação.
**Onde isso incomoda:** o "conforme as regras padrão de invocações" fica com o Mestre, e ninguém
avisa se a pessoa criar cinco talismãs em vez de um.
**Precisa:** o autor dizer se a Invocação vai ganhar orçamento algum dia. Se ganhar, este Talento é
o primeiro cliente, e o canal seria algo como `vagasInvocacao` por grau.
**Anotado:** 2026-08-22

### O Domínio Simples remendado perdeu a Durabilidade, e outra Aptidão a cita

**Onde:** `asserts/exemplo-estilo-liberado.json` (o remendo em `dominio_simples`)
**Situação:** o texto novo do autor troca o parágrafo inteiro de Concentração e Durabilidade por
"pagar 2 PE para sustentar". Nenhum número do Afty lia aquela Durabilidade (ela era só texto), então
o motor não sente. Mas o **Anular Técnica** (`anular_tecnica`) diz *"Você aprimora o seu domínio
simples"* e pede `dominio_simples` como pré-requisito, e outras entradas citam o Domínio Simples no
texto delas sem saber que ele mudou.
**Precisa:** o autor conferir se alguma outra Aptidão de Domínio precisa acompanhar a mudança.
**Anotado:** 2026-08-22

### `remendadoPor` existe e nenhuma tela mostra

**Onde:** `src/systems/afty/afty-addons.js` (`remendarLista`)
**Situação:** uma entrada remendada por Addon carrega `remendadoPor: [{ id, nome }]`, e nada na
interface diz que aquela linha não é mais a do livro. Quem abre a ficha de outra mesa lê o Domínio
Simples com sustentação em PE e não tem como saber que aquilo veio de um pacote.

O chip de "não raw" no cabeçalho da Ficha já avisa que a criatura tem Addon, mas ele não aponta QUAL
linha mudou.
**Precisa:** decidir onde a marca aparece. O candidato natural é o mesmo chip verde das fontes
concedidas, na linha da entrada.
**Anotado:** 2026-08-22, ao construir o remendo

### Os números da Natureza Amaldiçoada estão escritos em DOIS lugares

**Onde:** `src/systems/afty/afty-efeitos-conteudo.js` (`ORIGEM_EFEITOS.maldicao`) e
`src/systems/afty/afty-origens.js` (`ORIGEM_ESCOLHA_EFEITOS.vo_maldicao_natureza_amaldicoada`)
**Situação:** as duas linhas da Natureza Amaldiçoada (`vagasAptidao: 1 + (nd >= 10) + (nd >= 15)` e
`pe: nd`) foram COPIADAS para o segundo lugar em 2026-08-29, para a característica copiada em
Verdadeiras Origens trazer os números dela.

A cópia é literal e existe por um motivo estrutural: `ORIGEM_EFEITOS` é chaveado pela ORIGEM inteira,
e a Maldição tem três características. Não há como perguntar àquele mapa qual linha pertence à
Natureza Amaldiçoada.

**Onde isso quebra:** o dia em que a Maldição ganhar uma quarta característica COM NÚMERO, ou em que
os números da Natureza Amaldiçoada mudarem no livro. A Maldição de verdade muda e o Gêmeo que copiou
continua no valor velho, em silêncio. Há assert prendendo a igualdade dos dois lados, então o
sintoma aparece ao rodar `npm run asserts`, mas só se alguém rodar.
**Precisa:** se aparecer uma terceira característica com número, quebrar o `ORIGEM_EFEITOS` por
característica de vez, em vez de copiar de novo.
**Anotado:** 2026-08-29

### Requisito de Aptidão do tipo `origem` não enxerga a origem COPIADA

**Onde:** `src/systems/afty/afty-aptidoes.js` (`avaliarRequisitoAptidao`, `ctx.origemId ===
requisito.id`) e `AftyCreatureBuilder.jsx`, que passa `draft.core?.origem?.id`
**Situação:** o Talento já respeita `origensQualificadas` no requisito de origem desde 2026-08-07,
porque o texto do Gêmeo diz *"considera a origem escolhida como sua para todos os fins de
qualificação"*. A Aptidão continua comparando com a origem GRAVADA.

Hoje só uma aptidão tem esse requisito, e ela pede o **Herdado**. Então um Gêmeo que copiasse uma
característica de clã Herdado deveria alcançá-la e não alcança.
**Onde isso vai doer mais:** se alguma Aptidão de Maldição ganhar `{ tipo: "origem", id: "maldicao" }`
algum dia, o Gêmeo que copiou da Maldição veria a aba e não conseguiria pegar a aptidão.
**Precisa:** o autor dizer se "todos os fins de qualificação" cobre Aptidão Amaldiçoada. Se cobrir, é
trocar por `origensQualificadas().includes(...)`, do mesmo jeito que o Talento faz.
**Anotado:** 2026-08-29, ao ligar a origem estrutural

### Conceder FEITIÇO no meio da luta ainda não dá

**Onde:** `src/systems/afty/afty-concessao.js` (`FAMILIAS_CONCESSAO`)
**Situação:** a primitiva 8.3 concede as **7 famílias de id de catálogo**, e o autor pediu
"Habilidades de Especialização, **Feitiços**, Treinos e qualquer coisa". O Feitiço ficou de fora
porque ele NÃO é id de catálogo: é objeto criado dentro da ficha (`creature.feiticos`), então
conceder um não é acrescentar um id, é escolher **de onde copiar**. As outras seis famílias
entraram pelo mesmo caminho de uma linha cada, e esta precisa de uma interação nova.
**Precisa:** decidir de onde vem o Feitiço concedido. Três leituras que já dão telas diferentes:
copiar de outra criatura salva, escolher de uma lista que um addon traga pronta, ou o mestre
montar na hora com a calculadora de criação que já existe.
**Anotado:** 2026-08-20, ao fechar a 8.3

### Concessão de item com escolha aninhada entra com a escolha VAZIA

**Onde:** `src/systems/afty/afty-concessao.js` e os `resolveEscolhas*` das famílias
**Situação:** vários Talentos e Habilidades têm escolha aninhada (qual atributo, qual perícia, qual
estilo). A escolha mora em `creature.escolhasTalento` / `escolhasHabilidade`, que são campos da
FICHA, e a concessão vive na sessão e não encosta na ficha. Resultado: conceder um item com escolha
aninhada faz valer o que ele dá sem escolha, e a parte que dependia da escolha fica em nada.
Não é silencioso a ponto de enganar (o item aparece na lista de concedidos), mas também não avisa.
**Precisa:** decidir se a escolha da concessão vai junto na pega (um campo `escolhas` ao lado do
`alvo`, que já existe para o Treino Especial) ou se concessão com escolha simplesmente não é
oferecida. O `alvo` já abriu meio caminho.
**Anotado:** 2026-08-20, ao fechar a 8.3

### "Agilidade no Campo de Batalha" nasceu no Conjurador, e o Ápice do Controlador a cobra
**Onde:** `src/systems/afty/afty-alto-nivel.js` (`api_rei_do_tabuleiro`) e
`src/systems/afty/afty-habilidades.js` (`cnj_agilidade_no_campo_de_batalha`)
**Situação:** o Ápice *Rei do Tabuleiro* (Controlador 20°) sempre citou "Agilidade no Campo de
Batalha" como requisito `nota`, porque a habilidade não existia no Afty. Em 2026-08-12 ela entrou,
vinda da versão **2.0** do livro, mas como habilidade de **Conjurador** de 6° nível. O texto do
Ápice bate com ela ("o custo para utilizar Agilidade no Campo de Batalha se torna zero, além de
você poder a utilizar uma segunda vez dentro de seu turno" contra "gastar 2 pontos de energia para
realizar uma segunda ação bônus"), então provavelmente é a mesma. Apontar o requisito para o id
dela transformaria o Ápice do Controlador em exigência de **multiclasse** Conjurador 6, e por isso
ficou como `nota`.
**Precisa:** o autor dizer se o Controlador tem a versão dele da habilidade (que ainda não foi
transcrita) ou se o Ápice passa a exigir a do Conjurador. Se for a segunda, é trocar a `nota` por
`{ tipo: "habilidade", id: "cnj_agilidade_no_campo_de_batalha" }`.
**Anotado:** 2026-08-12, ao transcrever a primeira habilidade `[2.0]`

### Com a Expansão de Domínio no ar, dá para COMPRAR o 6° e o 7° nível de trilha
**Onde:** `src/systems/afty/afty-aptidoes.js` (`resolveNiveisAptidao`) e o `NivelPicker` do criador
**Situação:** as duas metades nasceram no mesmo dia, de lados diferentes. A Expansão de Domínio
(GoliasK) sobe o nível E o limite de Aura, Controle e Leitura e Energia Reversa em 2, e a
Versatilidade Extrema (mesma data) obrigou a ALOCAÇÃO a respeitar o limite da trilha em vez do 5
fixo. Juntas, elas fazem o seletor de níveis oferecer o 6° e o 7° enquanto o domínio está ligado na
bancada, gastando orçamento comum.
Não é destrutivo: o aparo é de leitura, então desligar o domínio devolve o ponto ao orçamento e a
trilha volta a 5. Mas é compra PERMANENTE dentro de uma janela TEMPORÁRIA, e ninguém decidiu isso.
**Precisa:** o autor dizer se o limite temporário deve valer só para concessão (aí a alocação passa
a ser aparada no limite PERMANENTE, e é uma linha) ou se comprar ali é legítimo.
**Anotado:** 2026-08-12, ao integrar o commit 985bb79 com o trabalho local

### ASSUNÇÃO: em que ORDEM o Ritual e a Liberação Máxima se compõem
**Onde:** `src/systems/afty/afty-feiticos.js` (`calcularFeiticoDano` e `calcularFeiticoCurativo`)
**Situação:** os dois suplementos mexem nos mesmos números e **nenhum dos dois textos fala do
outro**. A Expansão de Área do Ritual SOMA metros e a melhoria Área da Liberação DOBRA. O Aumento
de Alcance do Ritual SOMA e a Expansão de Limites da Liberação MULTIPLICA.

Hoje o motor **multiplica primeiro (Liberação) e soma depois (Ritual)**. O critério foi que os
metros do Ritual estão escritos em ABSOLUTO no texto dele: somar antes faria a Liberação dobrar
também o bônus do Ritual, e aí os números impressos na regra do Ritual deixariam de bater com a
tela. Exemplo real, Feitiço de Nível 4 em área: base 12m, com as duas vira `(12 × 2) + 1,5 = 25,5m`.
Na outra ordem daria `(12 + 1,5) × 2 = 27m`.

CD e Acerto não têm essa dúvida: os dois lados somam, e soma não tem ordem.
**Precisa:** o autor confirmar a ordem ou inverter. É uma linha em cada calculador.
**Anotado:** 2026-08-10, no merge com a Conjuração em Ritual

### ASSUNÇÃO: Estímulo de Saída num Auxiliar de vários alvos
**Onde:** `src/systems/afty/afty-feiticos.js` (`calcularEfeitoAux`)
**Situação:** o valor de um efeito auxiliar se DIVIDE entre os alvos. O Estímulo de Saída foi
somado **depois** dessa divisão, então cada alvo recebe o bônus inteiro da melhoria. Somar antes
faria a mesma Liberação Máxima valer menos em cada alvo quanto mais alvos o Feitiço tivesse, e o
texto da melhoria fala do "valor do bônus", que é o número que chega em quem recebe.
**Precisa:** o autor confirmar ou inverter. É uma linha de código, mas muda bastante o valor de
um Auxiliar de área.
**Anotado:** 2026-08-09, chat de Liberações Máximas (não foi perguntado, apareceu na implementação)

### ASSUNÇÃO: Otimização de Energia vale só para Ação com Custo
**Onde:** `src/systems/afty/afty-invocacoes.js` (`resolveAcao`)
**Situação:** a habilidade diz *"escolher uma habilidade com custo de cada invocação para ter esse
custo reduzido em 1PE"*. Foi implementada valendo só para **Ação com Custo**, que é o termo
definido do capítulo. A outra leitura possível é "qualquer ação que tenha custo", e aí ela também
morderia os **2 PE obrigatórios da Cura**, que são custo de regra e não a mecânica opcional.
**Precisa:** o autor confirmar. É uma condição só, no ponto em que hoje se lê `acaoComCusto`.
**Anotado:** 2026-08-16, ao ligar a habilidade

### ASSUNÇÃO: Crítico Aprimorado desce a margem só das JOGADAS DE ATAQUE
**Onde:** `src/systems/afty/afty-invocacoes.js` (`margemCritico`) e `ficha/abas/AbaInvocacoes.jsx`
**Situação:** o texto diz *"Um 19 se torna crítico também para suas invocações"*, sem dizer em quê.
Como ele é pré-requisitado por Crítico Brutal, que fala de acertos críticos em ação de ataque, a
margem 19 foi aplicada só às Jogadas de Ataque da invocação. Perícias e Testes de Resistência dela
continuam em 20.
**Precisa:** o autor confirmar, ou dizer que vale para toda rolagem dela.
**Anotado:** 2026-08-16, ao ligar a habilidade

### FALTA o texto em prosa dos Feitiços Auxiliares
**Onde:** `src/systems/afty/afty-feiticos.js` (bloco FEITIÇOS AUXILIARES)
**Situação:** o sistema tem as TABELAS dos 17 efeitos, transcritas verbatim (17 × 7 níveis × 3
durações), e uma auditoria em 2026-09-07 varreu as 357 células sem achar erro de transcrição:
nenhum buraco no meio de coluna, nenhum valor caindo ao subir de nível, nenhuma coluna mais longa
valendo mais que uma mais curta, e todo metro na grade de 1,5m. O bloco 8 de
`asserts/t-auxiliar-atributo.mjs` tranca as quatro propriedades.

O que NÃO existe é a PROSA. As regras que hoje estão no código foram reconstruídas de decisões do
autor em conversa, e não de texto de livro: o que cada duração significa, o "um único ataque", os
tipos de dano extras do RD, a Concentração, o Múltiplos Efeitos e o Aumento de Atributo. Sem elas
não dá para auditar exceção nenhuma, só número.

**Precisa:** o autor mandar o texto em prosa dos Auxiliares. Aí a auditoria de exceções sai.
**Anotado:** 2026-09-07, na auditoria numérica dos Auxiliares

### A Duradoura no mínimo de rodadas domina a Sustentada em 62 de 68 pares
**Onde:** `src/systems/afty/afty-feiticos.js` (`valorDuradoura`, `faixaRodadasDuradoura`)
**Situação:** pelo mesmo custo em PE e sem pagar upkeep, a Duradoura no MÍNIMO de rodadas entrega
mais que a Sustentada do mesmo nível em 62 dos 68 pares em que as duas colunas existem. E esticar a
duração perde valor mais que proporcionalmente: Defesa nível 5 dá 9 por 4 rodadas (36
pontos-rodada), 4 por 5 rodadas (20) ou 3 por 6 rodadas (18).

Não é bug: é o que a fórmula `valor ÷ (rodadas − ⌈nível/2⌉)` do livro faz, e ela está implementada
certo. O efeito colateral é que o seletor de rodadas, em valor total, é uma descida: existe uma
escolha boa (o mínimo) e várias piores.

**Precisa:** o autor dizer se é intencional. Se a ideia era oferecer troca de altura por duração, a
fórmula precisa de outro divisor.
**Anotado:** 2026-09-07, na auditoria numérica dos Auxiliares

### A Transformação aceita o MESMO efeito em vários slots
**Onde:** `src/systems/afty/afty-feiticos.js` (`calcularFeiticoTransformacao`) e o
`TransformacaoEditor` em `AftyCreatureBuilder.jsx`
**Situação:** três Aumentos de Defesa nos três slots de uma Transformação passam sem aviso nenhum,
e o `Select` de cada slot oferece o catálogo inteiro. Já o **Múltiplos Efeitos** do Auxiliar
PROÍBE repetir (*"dois Aumentos de Defesa no mesmo Feitiço não existem"*, autor), e lá o seletor
nem mostra o efeito já usado (`efeitosDisponiveisMult`). As duas telas concedem conjuntos de
efeitos auxiliares, então a divergência parece descuido.

**Nota (2026-09-07):** o **Aumento de Atributo** virou EXCEÇÃO à trava de não repetir, por decisão
do autor: *"não está dando duas vezes o mesmo efeito, está fornecendo Atributo para Atributos
DIFERENTES"*. A trava dele passou a ser por ATRIBUTO, medida sobre o Feitiço inteiro
(`atributosRepetidos`). Se a Transformação seguir a regra do Múltiplos Efeitos, ela herda a exceção
junto.
**Precisa:** o autor dizer se a Transformação segue a mesma regra. Se seguir, é filtrar o `Select`
pelo mesmo caminho que o Múltiplos Efeitos já usa.
**Anotado:** 2026-08-09, revisão de Transformação e Auxiliares

### FALTA o texto verbatim do Estudos
**Onde:** `src/systems/afty/afty-treinos-especiais.js` (catálogo) e o card
`Interlúdios · Treinos Especiais` do criador
**Situação:** os Treinos Especiais (Interlúdios Adicionais, Livro do Narrador p. 22) ganharam
sistema em 2026-08-18. Três estão no catálogo (**Treinamento para Feitiço**, **Treinamento para
Habilidade** e **Treinamento para Aptidão**) e o **Estudos** segue como cartão "em breve", porque
só existe a paráfrase da aba
("4 testes de INT/SAB, CD 12 + maestria, 2 sucessos concedem maestria, ou 3 testes CD 15 + nível
para especialista"), nunca conferida contra o livro.
**Precisa:** o autor mandar o texto. Entra como DADO no catálogo (`id`, `nome`, `focos`,
`vezesACada`, `concede`, `descricao`, `efeitos`, e no jogador `sucessosNecessarios`, `cdTeste` e
`tetoJogador`), sem tocar em código, e apaga o `InterludioInfo` correspondente. Ele provavelmente é
o primeiro a usar o campo `alvo` da instância (ele nomeia uma perícia) e o canal
`proficienciaPericia`. A CD dele não é a metade do Nível, e o `cdTeste` já aceita outra expressão.
**Anotado:** 2026-08-18, ao criar os Treinos Especiais
**Nota:** o texto do Treinamento para Habilidade chegou em 2026-09-16 e já está no catálogo.
**Nota:** o Treinamento para Aptidão entrou em 2026-10-04 por pedido do autor, seguindo os parâmetros da Habilidade e concedendo Aptidões Amaldiçoadas.

### DECIDIR: fonte display baixada para a Ficha (arquivo no repositório)
**Onde:** `public/` mais um `@font-face` em `src/systems/afty/ficha/ficha.css`
**Situação:** o tema Santuário Malevolente (Sukuna) pede uma display com peso e verticalidade, e
**tema nenhum consegue trazer fonte**: `@import` é removido pelo `saneiaCss` e `@font-face` não vale
dentro de `@scope`, ou seja, morre exatamente quando o escopo funciona. Hoje o tema usa pilha mincho
do sistema (`Yu Mincho`, `Hiragino Mincho ProN`, `Songti SC`, `MS PMincho`) com Georgia atrás, e
compensa na ESCALA. Funciona, mas o resultado muda de máquina para máquina: quem não tem mincho cai
no Georgia.
**Precisa:** o autor decidir se quer um `.woff2` no repositório. É barato (um arquivo em `public/` e
um `@font-face` na folha), mas **é mudança de app, não de tema**: a fonte passaria a existir para
TODAS as fichas, e o peso do arquivo entra no bundle de todo mundo. Se sim, definir também a licença
da fonte escolhida.
**Anotado:** 2026-08-18, ao montar o tema do Sukuna

### ASSUNÇÃO: Treinamento para Feitiço vale para Restringido e Sem Técnica
**Onde:** `src/systems/afty/afty-treinos-especiais.js` (`tes_feitico`)
**Situação:** o texto diz "Feitiço", e o Restringido não tem Feitiço (tem Técnica Marcial) e o
Sem Técnica também não (tem Técnica de Estilo). Foi deixado **aberto a toda origem**, porque a vaga
que ele concede é o canal `vagasFeitico`, cuja própria nota diz que ela vale para "Feitiço, Estilo
das Sombras ou Técnica Marcial", e porque o `deriveAfty` já soma `feiticos + estilo` no mesmo
gasto. Se estivesse errado, o conserto é um `foraDaOrigem: [...]` na entrada, igual às cinco Linhas
de energia amaldiçoada.
**Precisa:** o autor confirmar, ou dizer quais origens ficam de fora.
**Anotado:** 2026-08-18, ao criar os Treinos Especiais

### Especialista em Estilo: "manter dois Estilos da sombra durante uma rodada"
**Onde:** `addons/especialista-em-estilo.json` (regra de buff da Especialização)
**Situação:** a frase está no texto que o autor mandou em 2026-09-07, no fim do parágrafo de
*Habilidades de buff ou feitiço rápido*, verbatim: *"Ao utilizar do feitiço rápido segue a mesma
redução de ação, também é possível manter dois Estilos da sombra durante uma rodada quando essa
habilidade é utilizada em uma técnica de estilo."* Perguntado, o autor respondeu *"Não achei onde
está escrito isso"*, então ela **ficou de fora do pacote**: o texto da Especialização vai só até a
redução de ação.

Ela é a única parte mecânica daquele parágrafo, e tem duas leituras que dão sistemas diferentes.
Hoje o Estilo tem UM interruptor por ficha (`ESTADO_ESTILO_ATIVO` em `afty-estilo-sombras.js`), e
quem está no ar é o Domínio Simples.

1. **Dois Domínios Simples no ar ao mesmo tempo.** Pede um segundo interruptor e uma segunda conta
   de sustentação em PE.
2. **Duas Técnicas de Estilo imbuídas de graça naquela rodada.** Para as Técnicas da Expansão isto
   já vale para todo mundo desde 2026-10-11 (o autor liberou ligar quantas a ficha conhecer, e a
   DA-04 foi revogada). Só restaria nas LEGACY, pelo canal `imbuicoesEstilo`.

**Precisa:** o autor dizer se a frase vale e qual das duas ela é. Se for a segunda, para a Expansão
não há mais nada a fazer.
**Anotado:** 2026-09-07, ao montar o Especialista em Estilo

### Ritualizar Técnica de Estilo é procedimento de mesa
**Onde:** `src/systems/afty/afty-rituais.js`, `addons/especialista-em-estilo.json`
**Situação:** a regra de *Conjuração em ritual* do Especialista em Estilo diz que, ao ritualizar um
Estilo da Sombra, *"para cada efeito de ritual que você receber dele, você conta como se tivesse +1
nível de domínio extra"*. O autor decidiu em 2026-09-07: **procedimento de mesa por ora.** O texto
está no `descricao` da Especialização e nada do motor o calcula.

O que falta não é canal: `nivelAptidao` com alvo `dom` já existe e já apara no teto. Falta o
GATILHO. O `afty-rituais.js` inteiro só conhece Feitiço (as 12 melhorias dele falam em "nível do
Feitiço"), e a Técnica de Estilo não tem estado de ritual em lugar nenhum. Ritualizar Estilo é
sistema novo, e não uma linha.

**Precisa:** quando o autor quiser, abrir ritual para o Estilo. Aí o +1 por efeito vira
`nivelAptidao` com alvo `dom` lido do estado de ritual daquela conjuração.
**Anotado:** 2026-09-07, decisão 4 do autor

### Ápice e Lendária que citam habilidade de Conjurador não alcançam a herdeira
**Onde:** `src/systems/afty/afty-alto-nivel.js`, `src/systems/afty/afty-habilidades.js`
**Situação:** o `nivelEspec` do Alto Nível e os requisitos `{ tipo: "habilidade", id: "cnj_..." }`
apontam para ids do livro. Uma Especialização que HERDA do Conjurador tem clones com id próprio
(`<esp>__cnj_...`), então um Especialista em Estilo de ND 21+ não consegue pegar o Ápice que pede
*20 Níveis de Conjurador* mais `cnj_manipulacao_perfeita` e `cnj_dominancia_em_feitico`.

Aliasar só o `nivelEspec` não resolveria: os dois requisitos de habilidade continuariam presos ao
id cru. O conserto é fazer o avaliador resolver a herança nos DOIS eixos, provavelmente expondo do
`resolveHabilidades` uma lista de ids escolhidos já expandida com o original de cada clone
(`habilidadeHerdadaDe` já existe e responde isso).

**Precisa:** decidir se a herdeira herda também os pré-requisitos da mãe. Vale a pena só quando
alguém jogar um Especialista em Estilo acima do ND 20.
**Anotado:** 2026-09-07, ao montar a herança de Especialização
**Nota:** desde 2026-09-28 vale também para a herdeira do Restringido (Addon Fórmula de Combate Entrópica): o Ápice que pede *20 Níveis de Restringido* (`afty-alto-nivel.js`) lê o `niveisPorEspec` pelo id do livro. O nível de EFEITO já responde pela mãe (`niveisPorEfeito`), e o de pré-requisito ficou de fora de propósito, esperando esta decisão.

### LEITURAS ADOTADAS: o que um Nível de Exaustão FAZ (Livro p.324)
**Onde:** `src/systems/afty/afty-exaustao.js` (a regra), `afty-derive.js` (`opcoes.exaustao`), `ficha/ficha-sessao.js`
**Situação:** RESOLVIDA EM 2026-11-09. O autor pediu as penalidades dos Níveis 1 a 5, o teto de 6 e as
Condições automáticas, e disse que o resto é do mestre e NÃO entra no site: a morte no Nível 6, o descanso
longo tirar um Nível, os gatilhos de dia (fome, 8 horas sem descanso, cenas de combate) e o desmaio por
Descansos Longos. Não acrescente nenhum deles sem o autor pedir. Guia em `docs/afty-status.md`.
**Leituras minhas, sem resposta do autor** (a única pergunta feita foi a do Dano, respondida):
1. *"Todas as suas rolagens"* é Ataque, Resistência, Perícia, Iniciativa e Teste de Morte. O DANO não entra
   (resposta do autor).
2. O Nível 5 SUBSTITUI a perda de PV máximo do 3 (*"ao invés do padrão"*), e não soma. O Nível 6 segue a conta do 5.
3. A redução de 1,5 m por Nível entra no Motor e vale ANTES das Condições de movimento: com Lento, a metade corta o
   que sobrou.
4. Se a perda de PV máximo zeraria a vida, o livro manda desmaiar e não perder PV. A ficha NÃO aplica a perda e
   acende o aviso Desmaio na aba Buffs. O desmaio em si é do mestre.
5. As Condições impostas valem como as marcadas à mão e NÃO acumulam com elas. Desprevenido, Exposto e Desorientado
   derrubam a Guarda Inabalável, e o Enjoado do Nível 5 tira a conversão de ações.
6. A regra vale para a criatura e para o personagem, porque o contador já era dos dois. Se a criatura deve divergir,
   a linha entra em `DIVERGENCIAS` (`afty-sistema.js`).
**Anotado:** 2026-09-09, ao fazer o addon Vislumbre Celeste. **Fechada:** 2026-11-09

---

### PERGUNTA AO AUTOR: o texto de "Ler Energia" e "Ler Intenções"
**Onde:** `src/systems/afty/afty-vislumbre-celeste.js` (`VISLUMBRE_TEXTOS`)
**Situação:** o texto do Vislumbre cita três ações de leitura e define UMA, a Ler Técnica (teste de
Feitiçaria ou Percepção, CD 20 + 5 por grau acima do Quarto). As outras duas não existem em lugar
nenhum do sistema: o que existe são as Aptidões Leitura de Aura e Leitura Rápida de Energia, que são
parecidas e têm texto próprio. Hoje o benefício muda só a AÇÃO delas (Movimento coberto, Livre uma
vez por rodada descoberto), e o efeito é de mesa.
**Precisa:** o texto das duas, ou a confirmação de que elas são as Aptidões que já existem.
**Anotado:** 2026-09-09, ao fazer o addon Vislumbre Celeste

---

### O ponto de Fadiga do Vislumbre não entra sozinho no fim do turno
**Onde:** `src/systems/afty/ficha/PainelDoVislumbre.jsx`
**Situação:** *"No final de cada um dos seus turnos em que seus olhos estiverem descobertos, você
recebe 1 Ponto de Fadiga"*. A conversão em Exaustão ao chegar em 4 já é automática
(`acumulaFadiga`), e o que continua manual é o ponto POR TURNO: o painel tem o botão, a um clique.
A Ficha tem rodada, mas não tem um gancho de FIM DE TURNO onde um addon possa pendurar efeito.
**Precisa:** decidir se vale abrir esse gancho. Ele serviria a mais coisa que este addon: toda
sustentação por rodada hoje é lembrada pela pessoa.
**Anotado:** 2026-09-09, ao fazer o painel do Vislumbre na Ficha Final

---

### A Capacidade Impossível do Vislumbre não tem trava
**Onde:** `src/systems/afty/afty-vislumbre-celeste.js`, `afty-feiticos.js`
**Situação:** *"os Seis Olhos permitem ao usuário fazer um Feitiço c/ Pré-Requisito Impossível que só
pode ser utilizado enquanto os olhos estiverem descobertos"*. Um Feitiço com requisito Impossível já
é criável por qualquer um (é escolha do Feitiço, que troca dificuldade por dados e PE), então o que
falta é a TRAVA: marcar UM Feitiço como preso ao estado, e ele avisar na Ficha Final enquanto os
olhos estiverem cobertos.
**Precisa:** o autor dizer se a marca é escolha do jogador (um Feitiço qualquer) e se ela é uma só.
O desenho é o mesmo dos marcadores de Invocação.
**Anotado:** 2026-09-09, ao fazer o addon Vislumbre Celeste

---

### Energia Reversa não é recurso com pontos próprios
**Onde:** `src/systems/afty/afty-aptidoes.js`, `ficha/ficha-sessao.js`
**Situação:** a Mitigação do Vislumbre diz *"gastando 1 Ponto de energia reversa para cada ponto de
fadiga"*, e Energia Reversa hoje é uma trilha de Aptidão e um tipo de dano, e não um recurso contado.
Outras entradas do livro falam a mesma língua ("2 pontos de energia reversa gastos", no Treinamento
da 2.5.2).
**Precisa:** o autor dizer se Ponto de Energia Reversa é PE com outro nome (como a Estamina do
Restringido é) ou um recurso próprio, com teto próprio.
**Anotado:** 2026-09-09, ao fazer o addon Vislumbre Celeste

---

### ASSUNÇÃO: o alcance de 3 PC da propriedade Alcance é 36/72
**Onde:** `src/systems/afty/afty-criacao-armas.js` (`pcDeAlcance`)
**Situação:** o padrão diz *"para cada ponto desta propriedade a arma ganha 12 de alcance em seu
acerto e o dobro disso em seu alcance máximo. Ou seja, 1 PC dá alcance [12/24] enquanto 3 PCs dão
alcance [36/76]"*. O dobro de 36 é 72, e o 76 escrito parece erro de digitação. O código segue a
REGRA (12 por ponto, o dobro no máximo) e não o exemplo.
**Precisa:** confirmar que é 72. Se for 76 mesmo, a conta deixa de ser "o dobro" e vira tabela.
**Anotado:** 2026-09-09, ao fazer o addon de Criação de Armas

---

### ASSUNÇÃO: o dado de duas mãos da Versátil não gasta PC
**Onde:** `src/systems/afty/afty-criacao-armas.js` (`orcamentoDaArma`)
**Situação:** a Versátil custa 1 PC e a arma passa a ter dois dados, o de uma mão e o de duas. O
padrão precifica o dado de dano uma vez só, e não diz nada sobre o segundo. Nas armas do livro ele é
sempre um degrau acima do primeiro (Bastão 1d6/1d8, Clava 1d8/1d10). A bancada cobra só o dado base,
e o segundo sai de graça.
**Precisa:** o autor dizer se o segundo dado custa PC, e se ele é livre ou preso a um degrau acima.
**Anotado:** 2026-09-09, ao fazer o addon de Criação de Armas

---

### Criação de Equipamentos: revisar as respostas da fase 4, e os três trechos guardados

**Onde:** `docs/afty-criacao-equipamentos-decisoes.md` (perguntas 43 a 54 e a seção 7) e
`src/systems/afty/afty-criacao-equipamentos-encantamento.js`
**Situação:** as quatro fases foram feitas em 2026-09-14. O autor pediu que outro colaborador confira as
respostas da fase 4, e guardou três trechos do Encantamento de Grau Especial até essa revisão: *"Só
guarde para fazermos depois, ainda precisa ser revisado por outro colaborador se minhas decisões foram
certeiras"*.

- **Alcance** (1,5 × Mod / 2): não há canal de alcance. A linha está na tabela com `implementado: false`.
- **Tipo de Dano da Técnica**: *"Sua Ferramenta causa o Tipo de Dano principal da sua Técnica sem a
  necessidade."* A ficha não guarda um tipo de dano principal da técnica, e o trecho parece cortado.
- **Interação com Aptidões**: os seis exemplos do guia, combinados com o Narrador.
- **"Dobrar Usos"** da melhoria é só registro, porque os usos de encantamento são à mão.

⚠ A pergunta 54 mudou código dos dois sistemas: a RD por Tipo negativa passou a descontar da RD total
contra o tipo, em vez de ser aparada em zero antes da soma. Se a revisão desfizer essa resposta, o
conserto é no `afty-defesas-dano.js`, e ele pega toda fonte de RD por Tipo negativa.
**Precisa:** a revisão das respostas, e depois decidir com o autor se cada trecho guardado entra.
**Anotado:** 2026-09-14, ao fechar a fase 4 da Criação de Equipamentos
**Nota:** o "não há canal de alcance" do primeiro trecho deixou de valer em 2026-09-23 (`alcanceArma`, ver `docs/automacao-dsl.md`). O Alcance do encantamento continua guardado pela revisão, e não pelo canal.

### Itens de Custo: os efeitos que ficaram fora da fase 3

**Onde:** `src/systems/afty/afty-criacao-equipamentos-itens.js` (as linhas com `implementado: false`)
**Situação:** o autor decidiu em 2026-09-14 deixar estes efeitos da tabela dos Itens de Custo fora do
seletor, e pediu que ficasse escrito que não foram implementados:

- **Cura e PV Temporário**: *"4 dados dos seus dados de cura do descanso longo ou +10"*. A ficha não tem
  os Dados de Cura por descanso. O autor: *"Anota isso por enquanto, ainda não programamos os Dados de
  Cura por descanso"*, e depois *"a Cura fica toda para depois"*.
- **Condição** (*"3 dados para condições Fracas e Médias"*) e **Curar Condição**: esperam o sistema de
  condições (`CONDICAO_TEXTOS` vazio). Os "3 dados" também não estão explicados.
- **Tipo de Percepção**, **Brinco Comunicador** e **Reduzir Exaustão**: sem sistema na ficha.
- **Alcance** e **Área** como bônus: não há canal de alcance nem de área.

**Precisa:** cada um entra quando o sistema dele existir. Ligar é trocar `implementado` para `true` e dar
à linha o seu caminho no `efeitoDoItemCusto`.
**Anotado:** 2026-09-14, na fase 3 da Criação de Equipamentos
**Nota:** o canal de alcance existe desde 2026-09-23 (`alcanceArma`, por escopo de arma). Área continua sem canal.

---

## AFTY — Feitiços

### A Transformação não escolhe o alvo de Atributo e de TR
**Onde:** `src/systems/afty/afty-combate-conjurador.js` (`TRANSF_SEM_ALVO`) e o
`TransformacaoEditor` em `AftyCreatureBuilder.jsx`
**Situação:** o Auxiliar escolhe qual atributo (`alvoAuxAtributo`) e qual TR (`alvoAuxTR`), e o
editor da Transformação escolhe só o EFEITO de cada espaço. Desde 2026-09-10 a Transformação liga na
aba Buffs, e um espaço de Atributo ou de TR ficaria sem alvo: o tradutor cairia sozinho em Força e
Reflexos. Por isso esses dois espaços ficam **fora do número**, e uma Transformação que só tenha
eles não é oferecida.
**Precisa:** o autor dizer se cada espaço de Atributo e de TR ganha a sua escolha de alvo (e aí o
editor ganha o seletor e a lista sai do `TRANSF_SEM_ALVO`), ou se esses efeitos não cabem numa
Transformação.
**Anotado:** 2026-09-10, ao dar interruptor à Transformação

### LARGURA DE LINHA não existe no modelo de área
**Onde:** `src/systems/afty/afty-feiticos.js`
**Situação:** a área de um Feitiço é UM número. Linha e Cone são esse número × 1,5 (o
comprimento), e **largura nunca foi modelada**. Existe só um resto de comentário citando
`trocas.larguraLinhaSteps`, que nenhum código lê nem escreve.
Isso já tem consequência: a melhoria **Área** da Liberação Máxima diz *"Linhas ganham o dobro de
sua Largura também"*, e essa metade da regra não tem onde cair. Hoje ela dobra só o comprimento.
**Precisa:** largura de linha como dado de verdade (largura base por nível, e provavelmente uma
troca do guia para alterá-la), e aí a melhoria Área passa a dobrar as duas dimensões.
**Anotado:** 2026-08-09, autor, no chat de Liberações Máximas: *"ANOTE ISSO, VAMOS PRECISAR DA
LARGURA DA LINHA, pq eu esqueci disso."*

### Estímulo de Saída cobre 6 dos 17 efeitos auxiliares
**Onde:** `src/systems/afty/afty-liberacoes.js` (`ESTIMULO_EFEITOS`)
**Situação:** o texto da melhoria lista *"Defesa, Acerto, Perícia, CD, Testes de Resistência"*, e
só esses foram ligados (`defesa`, `ataque`, `rolagem`, `prejuizoRolagem`, `cd`, `tr`). Ficaram de
fora, sem decisão: `rd`, `atributo`, `movimento`, `margemCritico`, `negacaoRd`, `alcanceCaC`,
`alcanceDistancia`. Os 4 do grupo de dano (`danoDurante`, `danoApos`, `danoFixo`, `niveisDano`)
são de propósito: quem cuida deles é a Explosão Extrema.
**Precisa:** o autor decidir um a um quais dos 7 restantes entram. Entrar é acrescentar o id ao
Set, nada mais.
**Anotado:** 2026-08-09, autor: *"Faça somente os que estão escritos e anote. Vou verificar um a
um depois. Para ir adicionando todos os tipos."*

### Liberação Máxima em Feitiços ESPECIAIS e PASSIVOS
**Onde:** `src/systems/afty/afty-liberacoes.js` (`categoriasDoFeitico`)
**Situação:** só Dano, Auxiliar e Curativo podem virar Liberação Máxima. O suplemento mapeia
Dano na Doutrina da Destruição e Auxiliar/Curativo no Manto da Proteção, e não diz nada dos
Especiais nem dos Passivos. Golpeador e Dano na Alma causam dano e provavelmente vão para a
Doutrina, mas Itens, Shikigami, Transformação e Invisibilidade não são nem um nem outro.
**Precisa:** decisão do autor por subtipo.
**Anotado:** 2026-08-09, autor: *"Os Especiais e Passivos deixamos para depois. Com calma."*

### Técnica Máxima não tem Liberação Máxima
**Onde:** `src/systems/afty/afty-liberacoes.js` (`LIBERACAO_CUSTO_PE`)
**Situação:** a tabela de custo do suplemento vai do Nível 3 ao 5. A Técnica Máxima (`"max"`,
um degrau acima do 5) fica de fora, e o motor a rejeita.
**Precisa:** nada por ora. O autor respondeu *"Por enquanto ainda não"* quando perguntado se a
Técnica Máxima podia ser Liberação. Reabrir quando ele decidir.
**Anotado:** 2026-08-09, chat de Liberações Máximas (pergunta 8)

### Limite de uma Liberação Máxima por Cena ou Combate é só texto
**Onde:** `src/systems/afty/ficha/` e `src/systems/afty/encontros/`
**Situação:** a regra existe e aparece escrita, mas nada na Ficha Final nem no Encontro conta o
uso. O jogador pode declarar quantas quiser.
**Precisa:** um marcador de gasto na sessão, se o autor quiser rastrear.
**Anotado:** 2026-08-09, autor: *"Por enquanto Regra Escrita."*

---

## AFTY — sobras do code review de 2026-08-09

> As quatro que eram conserto puro (buff duplicado na aba Buffs, iniciativa negativa impossível,
> painel de fontes escapando do tema e os dois `useMemo` faltando) foram **feitas em 2026-08-10**.
> Ver a sessão daquele dia em `afty-status.md`. O que sobrou aqui depende de decisão sua.

### Encontro duplicado herda o estado mas perde a iniciativa
**Onde:** `src/systems/afty/encontros/afty-encontro.js` (`duplicarEncontro`)
**Situação:** o autor decidiu (2026-08-09) que a cópia herda PV, PE, buffs, condições e flags,
porque duplicar serve para ramificar uma luta em andamento. Mas a cópia continua voltando para
`status: PLANEJANDO` e com a **iniciativa zerada**, que é o comportamento de quem quer um molde
novo. Para ramificar de verdade, a ordem de turno e a rodada também teriam que vir junto.
**Precisa:** o autor dizer se duplicar deve preservar iniciativa, rodada e status, ou se são dois
comandos diferentes ("duplicar como molde" e "ramificar").
**Anotado:** 2026-08-09, ficou de fora do conserto por ser escolha de produto, não bug

### Remover habilidade do catálogo não avisa ninguém
**Onde:** `src/systems/afty/afty-habilidades.js` (`resolveHabilidades`)
**Situação:** id que não existe mais é descartado em silêncio (`if (!BY_ID[id]) continue`), e os
`inacessiveis` só reportam habilidades que existem. Uma ficha salva com a habilidade abre sem ela e
com uma vaga livre que apareceu do nada. ⚠ **Não é regressão da remoção de "Liberações
Expandidas"**: é como o catálogo sempre funcionou, e "Teste de Resistência Mestre" saiu em julho
pelo mesmo caminho. Hoje só morde o rascunho automático do autor.
**Precisa:** decidir se vale um aviso de "esta ficha tinha N escolhas que não existem mais".
**Anotado:** 2026-08-09, code review

---

## AFTY — Guarda Inabalável (2026-08-26)

### ASSUNÇÃO: a Guarda drena ANTES das outras cascas de PV temporário

**Onde:** `src/systems/afty/ficha/ficha-sessao.js` (`drenaPvTemp`)
**Situação:** o autor respondeu que a Vida da Guarda entra no mesmo pote do PV temporário e
**acumula** com as outras fontes dele, mas não disse em que ordem o dano come as fontes. Está
implementado com a Guarda PRIMEIRO, por dois motivos: ela é a camada de fora (a criatura a reergue
toda rodada, e as outras cascas não voltam sozinhas), e ela precisa ser alcançável para a regra
funcionar como está escrita, senão uma casca comprada a blindaria e a Guarda ficaria praticamente
inquebrável.
**Onde isso se aplica:** quando a ficha reúne a Guarda com outra fonte de PV temporário, como Fluxo.
**Precisa:** o autor confirmar a ordem, ou dizer que a casca comprada some antes.
**Anotado:** 2026-08-26, ao construir a Guarda Inabalável

### PV temporário de Brutalidade Aprimorada e Eliminar e Continuar

**Onde:** `src/systems/afty/afty-derive.js` (`pvTemporario`) e `ficha/ficha-sessao.js`
**Situação:** a bancada calcula essas duas concessões.
**Precisa:** decidir em que evento a sessão concede a reserva de cada uma.
**Anotado:** 2026-08-26, ao construir a Guarda Inabalável

### As duas metades da Guarda não têm fonte no catálogo

**Onde:** `src/systems/afty/afty-efeitos.js` (canais `guardaBonus` e `guardaVida`)
**Situação:** os dois canais nasceram junto com a característica e **nenhuma entrada do livro os
emite**. Isso é de propósito e não é bug: foi a falta de DESTINO que deixou o Treino de Domínios sem
automação nenhuma até esta mesma data, e a Guarda é o tipo de número que um Addon vai querer mexer.
**Precisa:** nada agora. A entrada existe para os dois não envelhecerem esquecidos, e para quem
transcrever uma habilidade que fale de Guarda saber que o cano já está lá.
**Anotado:** 2026-08-26, ao construir a Guarda Inabalável

---

## AFTY — outros

### Conferir Olhinhos Lu no navegador
**Onde:** `addons/olhinhos-lu.json`, `src/systems/afty/ui/OlhinhosLuCard.jsx`,
`src/systems/afty/ficha/PainelOlhinhosLu.jsx`
**Situação:** versão 1.1.0 segue o Vislumbre Celeste, com card de Habilidades
e painel de Ações na Ficha e no Encontro. ESLint, build e testes de lógica
e renderização passaram. Navegador disponível não acessou o servidor local,
retornando timeout em 127.0.0.1 e localhost.
**Precisa:** conferir controles no criador, Ficha Final e Encontro,
Intuição e Atenção com olhos abertos e fechados, fontes e texto integral,
nas larguras de computador e telefone, após integrar o motor ao site.
**Anotado:** 2026-10-12, Olhinhos Lu.

### Lapidação Prateada: alcance e área de Feitiço e de Aptidão não têm canal
**Onde:** `addons/yna.json` (Clã Getsurin) e `src/systems/afty/afty-feiticos.js` (a calculadora de alcance e área)
**Situação:** *"o alcance/área de qualquer feitiço ou aptidão aumenta em 4,5m/3m respectivamente"* ficou no texto, por decisão do autor em 2026-09-29 ("Só Texto por Ora"). O +1 Nível de Aptidão da mesma característica está no Motor. O alcance e a área do Feitiço saem da calculadora de criação (`ALCANCE_POR_NIVEL` mais as trocas). O Alcance do Auxiliar usa `alcanceArma` nas linhas de armas e do Ataque Básico desde 2026-10-03, sem alterar o alcance dos Feitiços.
**Precisa:** dois canais (alcance e área) somados ao Feitiço já calculado, e o autor dizer quais Aptidões "de alcance ou área" entram (Domínio Simples, Expansão de Domínio, Cortina) antes de ligar a metade da Aptidão.
**Anotado:** 2026-09-29

### No jogador, o TR marcado à mão ainda conta como "já treinado" na Força Imparável e na Resiliência Melhorada
**Onde:** `src/systems/afty/afty-efeitos.js` (as variáveis `prof_tr_*`, no `buildCriaturaDslContext`)
**Situação:** desde 2026-10-03 o `prof_tr_*` do jogador lê a maior entre a marcação à mão e a faixa da Classe, e com isso as duas enxergam o TR da Classe. A marcação à mão continua contando, e no jogador o livro diz que TR "NÃO PODE SER ESCOLHIDO DE FORMA LIVRE". Medido: Combatente 8 com Reflexos pela Classe, Fortitude marcada à mão e a Resiliência Melhorada na Fortitude dá Mestre, e o aviso `semFonte` some, porque o Mestre concedido cobre a marcação. O `proficienciaTRCasoJa` (Treino de Testes de Resistência) já ignora a marcação à mão no jogador pela divergência `trForaDoOrcamento`. Na criatura a marcação é a fonte de verdade e está certo.
**Precisa:** o autor dizer se o `prof_tr_*` do jogador passa a ignorar a marcação à mão, como o `proficienciaTRCasoJa`. Seria ler a mesma divergência, sem linha nova em `DIVERGENCIAS`.
**Anotado:** 2026-10-03, ao fechar o TR da Classe (Lote 03)

### O contador de usos cobre só o Combatente
**Onde:** `src/systems/afty/afty-habilidades.js` (o campo `usos` de cada Habilidade)
**Situação:** o contador de usos por Habilidade nasceu em 2026-09-24 com as seis do Combatente (Assumir Postura, Indomável, Revigorar, Marcar Inimigo, Surto de Ação e Potência Antes de Cair), por decisão do autor (*"Só o Combatente agora"*). Ligar outra é declarar `usos: { expr, recarga }` na entrada, e o resto já existe: o máximo no derive, a linha na Ficha, os gastos na sessão e o Descansar zerando. Candidatas "por descanso" nas outras classes: Puxar um Ar, Um com a Arma e Empolgar-se (Lutador); Abastecido pelo Sangue, Até a Última Gota e Preparação de Técnicas (Conjurador); Versatilidade, Conceder Outra Chance e Contra-Ataque (Suporte); Reserva para Invocação, Ataque em Conjunto, Invocação Às e Fantoche Supremo (Controlador); Ainda de Pé (Restringido). As "por cena" (Insistência, Inspirar Aliados, Negação Crítica, Contaminar com Determinação, Necessidade de Continuar) pedem saber quando a cena acaba, e hoje quem marca isso é o começo do combate e o descanso (é o que devolve a troca por 6 do Autossuficiente). O Ritualista já conta pelos usos dele (`usosRitualista`), e as curas com `curaUsos` mostram só o máximo.
**Precisa:** o autor dizer quais entram, e se "por cena" zera no começo de cada combate.
**Anotado:** 2026-09-24, ao fazer o contador do Combatente
**Nota:** desde 2026-09-28 existem as recargas `cena` e `rodada` (`USOS_RECARGAS`), devolvidas pela sessão na cena nova (o `iniciaCombate` e a saída da rodada 0, a mesma porta do Autossuficiente) e na virada da rodada, e o `usos` vale também em característica de origem, Talento e opção de escolha (`mesa` no derive). Nasceu com a Fórmula de Combate Entrópica. Ligar uma das candidatas "por cena" acima agora é só declarar `recarga: "cena"`, falta o autor escolher quais.

### O painel de Encontros mostra só a RD Geral
**Onde:** `src/systems/afty/encontros/PainelDeCombatente.jsx` (o ladrilho `{ k: "RD", v: derived.rdGeral }`)
**Situação:** no jogador a RD do escudo cai na RD Física (divergência `rdEscudoFisico`), e o ladrilho do
painel lê só a Geral. Uma personagem com escudo aparece com RD 0 no Encontro e RD Física 6 na Ficha
Final. Achado em 2026-09-14 no teste do Escudo criado, e vale igual para os escudos do livro.
**Precisa:** decidir o que o ladrilho mostra na ficha de jogador: a RD Física no lugar, as duas lado a
lado, ou a soma. É tela compartilhada pelos dois sistemas.
**Anotado:** 2026-09-14, no teste de navegador da Criação de Equipamentos

### Resolver no Encontro os efeitos de alvo das oito posturas do Ápice
**Onde:** `src/systems/afty/afty-combate.js`, `ficha/abas/AbaAcoes.jsx` e `encontros/`
**Situação:** Invencível sob o Sol aplica os bônus da própria habilidade e os números positivos das
posturas, inclusive não aprendidas, com custo, duração e Exaustão. CX3 já entrega confirmação de
ataque de arma com alvo e resultado, sem resolver por isso todos os procedimentos de postura.
Dragão, Tempestade, a reação da Lua e a troca de alvo da Devastação continuam em aprofundamento
pelas cláusulas próprias. O autor confirmou em 2026-09-12 que todas as oito posturas valem no Ápice.
Andar/Desengajar da Lua foram ligados por CX3 em 06/11, como Ação Livre
nativa com identidades distintas. Essa parcela saiu da pendência.
Fortuna foi ligada por CX3 em 06/11, inclusive pelo Ápice, com rerrolagem
individual e limite comum por rodada. Essa parcela saiu da pendência.
Terra também saiu da pendência de imunidade a movimento forçado nos consumidores
de CX3, com fonte, acesso ao Ápice e recusas antes de consequência. O término de
posturas normais por queda/incapacitação foi ligado ao escritor de condições.
**Precisa:** abrir os eventos de ataque e defesa com alvo na sessão, registrar a escolha de
reação da Lua, os TRs de Dragão e Tempestade
e o reset de pilhas ao trocar o alvo da Devastação. Aplicar a mesma passagem na Ficha e no
Encontro, sem condicionar pela rota.
**Anotado:** 2026-09-12, ao automatizar Invencível sob o Sol

### O filtro de patamar do Dashboard não lista Beyond
**Onde:** `src/components/Dashboard.jsx` (o `<select>` de patamar, dentro do painel de filtros)
**Situação:** o CARD já mostra Beyond certo desde 2026-08-17 (o autor liberou a linha no
`PATAMAR_STYLES`, que sem ela caía no fallback `?? comum` e rotulava toda criatura Beyond como
"Comum"). O **filtro** continua com os cinco patamares da 2.5.2, então em `/Afty` não dá para
filtrar por Beyond.
Não incluí na mesma liberação porque é outra superfície: a entrada no `PATAMAR_STYLES` é invisível
para a 2.5.2 (nenhuma criatura de lá é `beyond`), enquanto uma `<option>` nova **aparece** no
filtro da 2.5.2 e nunca casa com nada.
**Precisa:** o autor dizer se aceita a opção visível na 2.5.2, ou se prefere que ela só exista
quando o app está em `aftyMode` (o que exigiria passar a flag para o Dashboard).
**Anotado:** 2026-08-17, ao consertar o rótulo do card

### O Intermediário ocupa meio espaço e ninguém conta
**Onde:** `src/systems/afty/afty-invocacoes.js` (`espacosDeIntermediario`) e
`afty-equipamentos.js` (`resolveCarga`)
**Situação:** o capítulo diz, sem margem, *"Todo Intermediário ocupa meio espaço no inventário de
um personagem"*, e toda Invocação tem um (Talismã para shikigami, o próprio dispositivo para
Corpo Amaldiçoado). O número passou a ser **calculado e mostrado** no cabeçalho da aba em
2026-08-16, mas **não entra no `resolveCarga`**.
Não liguei porque a carga alimenta os penais de Sobrecarga (-Defesa e -Movimento), e um Controlador
de nível alto tem até 9 invocações, ou seja, 4,5 espaços que apareceriam do nada em fichas já
prontas. É mudança visível de número, e a decisão é sua.
**Precisa:** o autor dizer se liga. Se sim, é somar `derived.invocacoes.espacosIntermediarios` ao
`espacosUsados` antes do `resolveCarga`, no `deriveAfty`.
**Anotado:** 2026-08-16, ao dar tela ao tipo mecânico da Invocação

### Forma de Arma: a invocação ainda não vira arma no arsenal do dono
**Onde:** `src/systems/afty/afty-derive.js` (lista de armas do dono), `ficha/abas/AbaInvocacoes.jsx`
**Situação (2026-11-01, CL3):** núcleo entregue em `ficha/ficha-invocacao-uso.js`: `transformaEmArma`, `linhaDeFormaArma` (a linha de ataque do
dono, com o dado e o tipo da Ação Complexa escolhida) e `reacaoDoPortadorNaForma`, sem tocar o derive. **Falta ligar a tela** (CX6) e a Encantada, que segue
texto. O texto abaixo é o da anotação original.
**Situação anterior:** a Forma de Arma (Adicionais) já tem a escolha da arma, o custo pelo grau, o requisito
de treino do dono e o interruptor de mesa, que não tira a invocação de campo. O que falta é o
ataque: *"você usa suas ações e não as da invocação para atacar, mas você usa seu tipo de dano e
dado de dano da ação complexa da invocação"*. Hoje a Ficha não monta essa linha de ataque, e a mesa
rola pela arma do dono.
**Precisa:** o derive montar uma ARMA VIRTUAL na lista de armas do dono enquanto a sessão diz
`forma: "arma"`, com o dado e o tipo de dano da Ação Complexa de ataque da invocação, e a reação
do portador (levar o dano inteiro de um ataque de alvo único, ignorando a RD) na tela. A
Encantada, que hoje é texto, entra junto.
**Anotado:** 2026-09-30, na Etapa 6 da atualização de Controlador e Invocações

### Auxílio de Dano Adicional não vira número no dono
**Onde:** `src/systems/afty/afty-invocacoes.js` (`AUXILIO_SUSTENTAVEL`)
**Situação (2026-11-01, CL3):** entregue como DISPARO, e o bloqueio abaixo não existe mais (`dadosNomeados` com `alvo: "dX"` já aceita o dado de face
própria). `usaAuxilioDaInvocacao` põe na sessão de quem recebe um Buff de Mesa mais uma pendência do CL1, e o ataque elegível a consome. **Falta ligar a tela**
(CX6). O texto abaixo é o da anotação original.
**Situação anterior:** os auxílios de Defesa, Acerto e RD viraram interruptor na Ficha Final e mexem no
número do dono e no dela (2026-08-31). O de **Dano Adicional** ficou de fora porque ele é um DADO
("1d6 de Dano Adicional") e vale *"em um próximo ataque"*, e o canal `danoBonus` do Motor soma um
número fixo, enquanto o `dadosDano` conta dados da PRÓPRIA arma. Hoje ele aparece na lista de
Bônus com o dado escrito, para a mesa somar à mão.
**Precisa:** um canal que aceite um dado de face própria na linha de dano, que é o mesmo bloqueio
das Aptidões (ver a memória `afty-aptidoes-motor`). Quando ele existir, o Dano Adicional entra.
**Anotado:** 2026-08-31

### Prejuízo por Múltiplos Auxílios não é contado
**Onde:** `src/systems/afty/afty-invocacoes.js`, `ficha/abas/AbaInvocacoes.jsx`
**Situação (2026-11-01, CL3):** a Ficha passa a CONTAR (`usaAuxilioDaInvocacao`, contagem em `sessao.usos["rodada:aux:<id>"]`) e a reduzir o benefício, com a
Técnica imune e o uso extra da Horda. A pergunta de contar qualquer auxílio ou só o mesmo benefício está nas perguntas de CL3. **Falta ligar a tela** (CX6) e o Pacote
para Aliados. O texto abaixo é o da anotação original.
**Situação anterior:** o `resolveAcao` devolve o texto do prejuízo (`-1 por uso repetido na rodada`,
`-2 níveis` no Dano Adicional) e a Ficha o mostra como chip. Com os auxílios virando interruptor,
ligar o mesmo duas vezes na mesma rodada agora É possível na tela, e o número não desce.
**Precisa:** decidir se a Ficha conta usos por rodada do auxílio (a sessão já tem `rodada` e `usos`)
ou se isso continua sendo controle de mesa. O Shikigami de Técnica é imune, e isso já está no motor
(`imunePrejuizoMultiplos`).
**Anotado:** 2026-08-31

### Shikigami: a redução permanente de PE não sai do painel
**Onde:** `src/systems/afty/afty-feiticos.js` (`calcularFeiticoShikigami`), `afty-derive.js`
**Situação:** o Feitiço de Criação de Shikigamis calcula `reducaoPE = 2 × nível` (Técnica Máxima
conta como Nível 6, então 12) e o painel do Feitiço mostra o número. **Ele nunca é descontado do
PE máximo do dono.** É o mesmo tipo de ligação de mão única que o `ajusteAcoes` e o custo tinham,
e que foi consertado do lado da invocação em 2026-08-15. Este ficou porque mexe na fórmula de PE
da criatura, e não na ficha da invocação.
**Precisa:** o autor confirmar quando a redução vale. O texto diz "enquanto existir", e o
shikigami existe desde que o Feitiço é criado, o que faria a redução ser sempre ativa, some ela
com quantos Feitiços de Shikigami a ficha tiver. Se for isso, é um canal de `pe` a menos no
derive.
**Anotado:** 2026-08-15
**Nota:** a fórmula GÊMEA foi ligada em 2026-09-09. As Passivas passaram a tirar `2 × nível` do PE
Máximo na Ficha de Jogador (Técnica Máxima = 12), que é exatamente a conta desta `reducaoPE`, e o
caminho de desconto já existe agora. Perguntado ao autor na mesma conversa se as duas são a mesma
regra, ele respondeu que **só as Passivas por enquanto**, então esta entrada continua aberta de
propósito. Quando ela for ligada, o encaixe é o mesmo: a parcela entra na conta do PE em
`afty-derive.js` e sai como linha nomeada no hover. (2026-09-09)

### A arma criada só guarda UMA opção de Modular
**Onde:** `src/systems/afty/afty-equipamentos.js` (`saneiaValorProp`, `param: "tipo"`)
**Situação:** o padrão de criação diz *"Modular: 1 PC | Cada 1 PC adiciona uma opção de dano FÍSICO
à arma"*, e o modelo de arma guarda **um** tipo só (`props.modular: "ct"`). A bancada cobra 1 PC e o
campo aceita um tipo, então a segunda opção não tem onde existir.
**Precisa:** decidir se o `modular` passa a aceitar lista. Mexe em quatro leitores
(`saneiaValorProp`, `rotuloPropriedade`, `propriedadesDaArma` e o campo do editor), e o catálogo do
livro continuaria com um tipo só em toda arma.
**Anotado:** 2026-09-09, ao fazer o addon de Criação de Armas

---

### O traço Especial da arma criada não aparece fora da bancada
**Onde:** `src/systems/afty/afty-equipamentos.js` (`getEspecial`), `ficha/`
**Situação:** com o addon de Criação de Armas a arma própria pode marcar a propriedade Especial e
guardar o preço em PC mais o texto do traço (`criacao.especialTexto`). O texto é mostrado na bancada
e em mais lugar nenhum: a linha do inventário e a Ficha Final leem o texto especial do CATÁLOGO,
pelo campo `especial` da arma, que é um id de `ARMA_ESPECIAIS` e arma custom não tem.
**Atualização 2026-11-06 (CX5):** a arma criada responde por si: `saneiaArmaCustom` grava o texto em
`especialTexto` e em `descricao`, que é o que a Ficha Final lê, e `textoEspecialDaArma(def)` devolve
o texto do livro (pelo id) ou o da arma criada. Fechado para a Ficha. A linha do criador
(`AftyCreatureBuilder.jsx`, `getEspecial(def.especial)`, reservado por CX3) ainda lê só o catálogo.
**Precisa:** trocar essa linha do criador por `textoEspecialDaArma(def)`.
**Anotado:** 2026-09-09, ao fazer o addon de Criação de Armas

---

---

## Migração pendente deste próprio arquivo

`afty-status.md` ainda tem possíveis pendências espalhadas pelas seções de sessão, como Marca
Registrada com a redução de PE desligada, subsistemas nunca enviados como Apoio, Imitação, Votos e
técnicas marciais, e a lista de retomada das Especializações. Elas **não** foram movidas para cá:
exigem conferência individual no código e nas decisões posteriores antes de entrarem na fila. O
autor pediu padronização daqui para frente, não migração automática do histórico.

**Precisa:** o autor dizer se quer a migração completa. Se sim, é uma passada só, de preferência
logo depois de um commit, para o diff ficar isolado.

### Reposição Sanguínea na Aberração Humanizada

**Situação:** o addon Aberração Humanizada libera os Talentos de Origem do Feto Amaldiçoado Híbrido a partir do nível 6. Reposição Sanguínea melhora Vigor Maldito, mas essa característica não faz parte da Aberração Humanizada.

**Precisa:** decisão do autor sobre conceder Vigor Maldito, adaptar Reposição Sanguínea a outra cura da origem ou manter o Talento selecionável sem efeito próprio.


## Campanha de revisão da automação

### G00: auditar inventário, fontes, cobertura e protocolo
**Chave:** G00-auditoria-independente
**Onde:** [revisao.md](revisao-automacao/G00/revisao.md), [registro.json](revisao-automacao/G00/registro.json) e [entrega-sha256.json](revisao-automacao/G00/entrega-sha256.json)
**Situação:** auditoria externa REPROVADO, registrada como AUDITADO COM PENDÊNCIAS. Correções implementadas aguardam rechecagem independente. Os demais lotes permanecem NÃO REVISADO.
**Precisa:** rechecagem independente dos novos hashes e das correções, incluindo reconciliação, fontes individuais, remendos, liberações, subpastas e preservação. Achado 9: decisão do autor sobre restaurar a instrução geral de sincronização anterior e manter a restrição apenas na campanha. A pergunta já foi apresentada e ainda aguarda resposta. Entregar achados em chat, por leitura, sem editar esta árvore.
**Nota:** o autor autorizou ignorar por enquanto F&M 2.0, Livro do Narrador e fontes próprias dos homebrews não localizadas. Estão marcadas como adiadas nos lotes correspondentes, sem aprovação de regra e sem nova pergunta neste G00. As pendências de regra preexistentes conservam seu escopo.
**Decisão do achado 6:** o autor exige motor e autoria em toda parcela. MANUAL INTENCIONAL não recebe exceção de aprovação.
**Anotado:** 2026-10-05, execução e correção do G00.
**Nota (2026-10-07):** a imprecisão que a auditoria do G00 apontou ("nenhum assert escreve", e o `t-fontes-revisao.mjs` cria e apaga temporários fora do repositório) foi corrigida em `asserts/LEIA.md` e no CLAUDE.md. O achado 9 continua aberto.

### Reconciliação: a chave removida continua em fontes.json
**Chave:** G00-reconciliar-remocao
**Onde:** `scripts/revisao-automacao/reconciliar.mjs` (`--aplicar`) e `docs/revisao-automacao/fontes.json`
**Situação:** ao aplicar uma proposta com remoção, o inventário perde a chave e a entrada dela em
`fontes.json` fica, e o `t-reconciliacao` reprova pela contagem (13732 contra 13731 no Golem de
Sangue 1.1.0, com a remoção do `frenesi_sanguinario`). Foi apagada à mão.
**Precisa:** o `--aplicar` tirar de `fontes.json` a entrada da chave removida, ou dizer que ela ficou.
**Anotado:** 2026-10-16, Golem de Sangue 1.1.0

### Encontro: leitura de catálogo FORA da derivação ainda vê a união dos addons
**Chave:** M05-texto-fora-do-derive
**Onde:** `src/systems/afty/encontros/` e as abas da Ficha que leem catálogo no render
**Situação:** desde 2026-10-07 o remendo de addon é da ficha (`comEscopoDaFicha` em volta do `deriveAfty`), então todo NÚMERO sai certo no Encontro misto. Quem lê catálogo no render, fora da derivação (o texto de uma habilidade remendada no painel de um combatente), ainda enxerga a união, com o remendo do vizinho. A versão divergente do mesmo pacote em duas fichas segue a regra antiga: vale a primeira, e a divergência é relatada.
**Precisa:** decidir se o painel do Encontro abre o escopo do combatente para o render (um provedor por combatente, como o `permite`) ou se o texto da união basta.
**Anotado:** 2026-10-07, revisão M05

### Não existe a transação genérica de "usar" uma habilidade
**Chave:** M03-D01-transacao-de-uso
**Onde:** `src/systems/afty/ficha/ficha-sessao.js` (`alteraEstadoCombate`, `marcaUso`, `gastaPe`)
**Situação:** validar aquisição e recursos, cobrar uma vez, aplicar efeitos e registrar são operações separadas, e a cobrança na ativação existe só por ramo de id (Invencível sob o Sol, Talismã do Ápice). O `custoPE` de estado é exibido. Desde 2026-10-07 o estado de addon transporta `custoPE`, `umaVezPorRodada` e `exclusivoCom`, então a autoria já descreve o custo, mas nada o desconta.
**Precisa:** a resposta da pergunta 3 de 2026-10-07 (Armas Absolutas). Com "cobrar", o desenho é um descritor de custo e manutenção por rodada no próprio estado (`custoPE`, `manutencaoPE`, expiração sem pagamento), consumido por um resolvedor único que valida antes de cobrar, e o Invencível passa a usá-lo em vez do ramo próprio.
**Anotado:** 2026-10-07, revisão M03

### O Fluxo Invencível lê a jogada resolvida por um ramo próprio do derive
**Chave:** M02-A03-leitor-tardio
**Onde:** `src/systems/afty/afty-derive.js` (`if (combate.fluxoInvencivel)`) e `VARS_ADIADAS` em afty-efeitos.js
**Situação:** o número está certo (`t-fluxo-invencivel.mjs`), mas o bônus de acerto e de dano que lê "o acerto normal" é montado por um ramo que chama `resolveTestes` e cria constantes. Um addon não consegue escrever um efeito equivalente, porque `acerto` está em `VARS_ADIADAS`.
**Precisa:** um estágio tardio geral, irmão do `dados_dano_final`: o efeito que lê `acerto_<ataque>` roda depois dos testes, lê o valor ANTES dele mesmo e soma uma vez. O Fluxo passa a ser dado em `APICE_EFEITOS`. Sem decisão de regra pendente: é capacidade.
**Anotado:** 2026-10-07, revisão M02

### Golpe Especial: Amplo, Impactante, Sanguinário e Lento não têm consequência, e o montador não é autorável
**Chave:** CMB02-consequencias
**Onde:** `src/systems/afty/afty-golpe-especial.js`, `ficha/ficha-sessao.js` (`pagaGolpeEspecial`)
**Situação:** as quatro entram só no custo. Alvo a mais, empurrão com Fortitude, sangramento e a troca de ação pedem um evento de ataque com ALVO e o resultado do TR, que a sessão não tem (é a mesma lacuna das posturas do Ápice, abaixo em "AFTY, outros"). `PROPRIEDADES_GOLPE` é constante fixa, e um segundo montador com propriedades e preços próprios não tem contrato de dado. Atroz, Letal, Penetrante, Desfocado, Longo e Preciso (este desde 2026-10-07) já são do Motor.
**Precisa:** as perguntas 7 e 8 de 2026-10-07, e depois o evento de ataque com alvo confirmado pela mesa. O montador vira família de addon quando houver um segundo cliente.
**Anotado:** 2026-10-07, revisão CMB-02

### Estilos de Combate: Interceptador, Protetor, saque do Arremessador e a segunda arma do Duplo
**Chave:** CMB01-reacoes
**Onde:** `src/systems/afty/afty-efeitos-conteudo.js` (fim dos Estilos)
**Situação:** Interceptador e Protetor agem no ataque de OUTRA criatura, e a ficha só conhece a si (a primitiva de vínculo entre criaturas, 8.4 do docs/afty-addons.md, não chegou à sessão). O saque como parte do ataque é economia de ação sem canal. O atributo na segunda arma do Duplo é de mesa por decisão de 2026-09-01: a ficha tem uma linha por ARMA, e não por MÃO.
**Precisa:** a pergunta 5 de 2026-10-07 para o Protetor; para os dois de reação, uma entrada de reação com alvo confirmado pela mesa. Os dois de mão ficam como estão até haver linha por mão.
**Anotado:** 2026-10-07, revisão CMB-01

### Armas Absolutas está na página 61, e o controle de fontes diz NÃO LOCALIZADA
**Chave:** LUT10-armas-absolutas-fonte
**Onde:** `docs/revisao-automacao/fontes.json`, item `afty-habilidades.js::AFTY_HABILIDADES::lut_armas_absolutas`
**Situação:** o executor e o auditor do M03 leram o texto no Markdown vigente, página impressa 61 (marcador `<!-- página 61 -->`). A localização é do lote dono (LUT-10), e este bloco não altera o controle de outro lote.
**Precisa:** o LUT-10 registrar a fonte localizada ao revisar a habilidade.
**Anotado:** 2026-10-07, revisão M03

### Especializações: acionamentos opcionais após remoção do painel
**Chave:** FANG-2026-10-12-especializacoes
**Onde:** ficha/ficha-especializacoes.js e interações existentes da ficha
**Situação:** cálculos, escolhas roubadas, proficiências físicas, Resistência, Imitação e ajustes de interface corrigidos em 2026-10-13. O autor recusou painel separado de Restringido, Novo turno e Ataques Extras em Dano. Custos/Usos são planejados em outro chat e Resiliência fica como está. As funções de reação, Força Imparável/Barreira, alternativa letal de Ainda de Pé e Rejeitar a Morte existem no motor de sessão, mas o acionamento opcional não deve depender do painel removido. O teste de Mesmo Morto e as curas por turno acompanham a rodada existente.
**Precisa:** integrar os acionamentos opcionais às interações existentes, sem recriar painel ou barra de ações. Alvo de Foco, reação de desvio e circunstâncias de queda ainda exigem informação de mesa. Preservar gastos manuais. Decisões já fechadas: RD de Surto/Físico não cobre Alma, Surto de Ação pode ser roubado, Espírito Incansável está certo, Foco concede +10 Atenção, Roubo exige pré-requisitos de outras habilidades, e apenas Imitação os dispensa.
**Anotado:** 2026-10-13, escopo ajustado pelo autor

### Ficha G2 · Efeitos: Grau Especial e Canalização (feedback de 2026-11-09)
**Chave:** G2-2026-11-09-feedback-itens-canalizacao
**Onde:** `ficha/abas-g2/EquipamentosG2.jsx` (DetalheDoItem) e `ficha/PainelConteudo.jsx` (CanalizacaoDoItem)
**Situação:** a Canalização não entra no catálogo de Efeitos por decisão (é quantidade, não liga e desliga). Ela mora na consulta da aba Habilidades, pela operação do item. Um jogador reclamou de não achar a ativação da Canalização Máxima. Outro ponto do mesmo feedback: o item de Grau Especial não mostra o efeito que aplica, e a linha do inventário diz só "1 Encantamento" sem o nome. Não houve ficha de teste com item de Grau Especial para reproduzir.
**Precisa:** conferir com uma ficha que tenha a Aptidão e o item, e decidir se a Canalização ganha uma entrada no catálogo que leve ao controle e se a linha do item mostra o nome do encantamento.
**Anotado:** 2026-11-09

### Ficha Clássica · fontes da internet do tema
**Chave:** G2-2026-11-10-fontes-web-classica
**Onde:** `ficha/AftyFichaClassica.jsx` e `ficha/PainelDeAparencia.jsx`
**Situação:** as doze famílias de `FONTES_WEB` só baixam na Ficha G2 (`useFontesWeb` no `AftyFichaG2`). A clássica não chama o carregador porque o arquivo tinha trabalho de outra pessoa na árvore em 2026-11-10. Uma ficha com fonte da internet escolhida no G2 abre na clássica com a reserva do sistema, e o painel da clássica não marca botão nenhum como escolhido.
**Precisa:** chamar `useFontesWeb(tema, SEM_CSS)` na clássica e mostrar a fileira no painel dela (`comFontesWeb`), ou decidir que a clássica fica só com as fontes do sistema.
**Anotado:** 2026-11-10

### Impressão · texto sobre o destaque
**Chave:** G2-2026-11-10-impressao-destaque-texto
**Onde:** `ficha/ficha.css`, `@media print`
**Situação:** o reset de impressão reescreve fundo, cartão, borda e texto, mas não `--afty-destaque-texto`. No tema padrão ele é lilás claro (`#d8b4fe`), que sai fraco no papel branco onde for usado. Anterior a esta rodada.
**Precisa:** decidir se o reset também escurece o texto sobre o destaque, sem mexer nas cores de Vida, Energia e Alma.
**Anotado:** 2026-11-10

## VTT, T-07: o App não tem entrada própria do VTT (2026-12-09)
**Onde:** `src/App.jsx`, `asserts/t-app-entradas.mjs`
**Situação:** nenhuma tela do VTT existe que o App precise montar: o mapa entra pelo Encontro por `import()` (T-19) e a Sala já é sob demanda. O `App.jsx` ficou intacto e o `t-app-entradas` reprova import do VTT no topo dele.
**Precisa:** quem criar uma tela de rota nova (T-31 a T-35, T-44) registrá-la por `telaSobDemanda` no `App.jsx` e abrir a frio no build isolado. O plano diz que ninguém mexe no App depois da T-07, então o autor decide quem abre a exceção.
**Anotado:** 2026-12-09, T-07

## VTT, T-15: o que as ferramentas do mapa deixaram para as tarefas vizinhas (2026-12-09)

### Camadas escondidas: a moldura e os desenhistas ainda não leem a escolha
**Onde:** `telas/MolduraDoMapa.jsx` (linha da chamada a `desenharCena`), `telas/desenho-comum.js` (`prepararCena`), `telas/desenhista-canvas.js` (`quadro`), `telas/desenhista-pixi.js` (`quadro`). Dono: T-11.
**Situação:** o painel Ferramentas liga e desliga as dez camadas do plano 3.3 e guarda a escolha no aparelho (`afty_mapa_camadas_aparelho_v1`, em `ferramentas/camadas.js`). Hoje o botão muda o estado e a tela não muda, porque nenhum desses quatro pontos lê a escolha. A Interface é fixa e nunca se esconde. A Luz e a Camada do Mestre só existem para o Mestre.
**Precisa:** quatro mudanças, todas em `telas/`:
1. `MolduraDoMapa.jsx`: ler `camadasDoAparelho()` (de `../ferramentas/camadas.js`), passar `ocultas: camadas.ocultas()` no pedido de `desenharCena` e repetir o pedido quando `camadas.assinar(...)` avisar. Sem esse repetir, o botão só vale no próximo quadro de cena.
2. `desenho-comum.js`, `prepararCena`: trocar o `...primitivasDaCena(...)` por `...filtrarPrimitivas(primitivasDaCena(...), ocultas)`. Isso cobre Regiões, Desenhos, Notas e a Camada do Mestre (paredes e desenhos do Mestre). Sem nada oculto a função devolve o mesmo objeto, então o caminho de hoje não muda.
3. `desenhista-canvas.js`, `quadro`: pular `mapa(z)` com Mapa oculto, `grade(z)` com Grade oculta, `tokens()` com Tokens ocultos, `luzENevoa()` com Luz e Névoa ocultas e o laço das formas com `f.camada === "areas"` com Áreas ocultas.
4. `desenhista-pixi.js`: o mesmo com `visible`: `camadaMapas` (Mapa), `grade` (Grade), `parte.areas` (Áreas), `camadaTokens` (Tokens), `spriteDeLuz` e `spriteDeNevoa` (Luz e Névoa). Regiões, Desenhos, Notas e Camada do Mestre já saem do passo 2.
Esconder a Luz e Névoa é só de exibição no aparelho do Mestre: o corte do que cada jogador vê continua no banco e não passa por essa escolha.
**Aceite:** com cada camada oculta, o desenhista pinta sem ela, e `Mostrar Todas` volta tudo. `t-vtt-telas` ganha um caso por desenhista. A parte pura já está provada em `t-vtt-area` (`filtrarPrimitivas` contra `primitivasDaCena`).
**Anotado:** 2026-12-09, T-15

### O contexto que a tela do Encontro precisa passar às ferramentas
**Onde:** `EncontroTela.jsx` e `LutaDoMestre.jsx` (T-19), o `contexto` de `MapaDoEncontro`
**Situação:** as ferramentas leem do `contexto` (todos opcionais, o cabeçalho de `ferramentas/comum.js` lista): `editarCena(passo)`, `conta`, `diagonal`, `aoMarcarArea(r)` e `aoPing({ x, y })`. Sem `editarCena` elas gravam pela loja de cenas do aparelho (`lojaDeCenasDoAparelho().editar`), que serve ao Mestre fora da Sala. Sem `aoPing` o Ping avisa Ping Indisponível. O desenho e a nota gravados só aparecem no mapa quando a `cena` que a moldura recebe se refaz (`loja.ouvir`).
**Precisa:** T-19 ligar a `cena` da moldura ao `ouvir` da loja, e passar `conta`, `diagonal` (da chave do VTT) e os ganchos de ping. T-39 ligar o alvo em área a `aoMarcarArea` e ao `resultadoDaArea` de `ferramentas/estado.js`, com `celulasDoGabarito` e `alturaDoCilindro` de `gabaritos.js`.
**Anotado:** 2026-12-09, T-15

### Tetos de desenho e nota que a T-15 escolheu
**Onde:** `ferramentas/edicao.js` (`LIMITES_DE_EDICAO`)
**Situação:** a T-03 manteve só os tetos da cena inteira. T-15 fixou: 1.000 desenhos por cena, 500 notas por cena, 400 pontos num traço (simplificado antes de gravar), 64 pontos num polígono, 200 caracteres no texto de um desenho, 120 no título de uma nota e 4.000 no texto dela. Passar de qualquer um recusa com aviso e nunca corta. O assert prende cada ponta.
**Decisão do autor (2026-12-09):** ficam como estão, para observar no uso. Se algum número incomodar, muda só `LIMITES_DE_EDICAO`.
**Precisa:** T-45 (nota) e T-28 (SQL) usarem os mesmos números.
**Anotado:** 2026-12-09, T-15

### Regiões não têm ferramenta
**Onde:** `encontros/vtt/ferramentas/`, plano seção 3.3
**Situação:** a tabela de ferramentas lista Regiões (Terreno Difícil, Passagem, Escuridão) para Mestre e co-Mestre. Nenhuma linha do quadro de tarefas as entrega: T-15 fez Medir, Área, Desenhar, Notas, Ping e as Camadas, T-16 paredes e luzes, T-17 a névoa, e T-18 as passagens como dado.
**Encaminhado (2026-12-09):** o autor passa a pergunta ao ChatGPT, que organiza os prompts e as tarefas do VTT.
**Precisa:** o ChatGPT dizer em que tarefa a ferramenta Regiões entra, ou criar uma.
**Anotado:** 2026-12-09, T-15

### O campo autor da nota não está na C-06
**Onde:** `contrato-cena.js` (`normalizarNota`), plano C-06, `ferramentas/edicao.js`
**Situação:** o jogador cria a própria nota (D-15) e só edita a que é dele, então a nota guarda `autor` (a conta). A C-06 não tem esse campo. O normalizador o preserva como extra, e `podeEditarNota` o lê. Sem ele na C-06, a T-28 e a T-45 podem não repetir a regra no banco.
**Precisa:** a próxima revisão do plano acrescentar `autor` à C-06 (texto curto, a conta de quem criou, ausente na nota do Mestre) e o dono do contrato decidir se `normalizarNota` passa a tratá-lo como campo próprio.
**Anotado:** 2026-12-09, T-15

### O espaço de origem do gabarito sai de uma lista, não do token
**Onde:** `ferramentas/estado.js` (`ESPACOS_DE_ORIGEM`), `ferramentas/area.js`, `ferramentas/gabaritos.js` (`origemDoPonto`)
**Situação:** o painel Área escolhe o espaço de origem (Médio, Grande, Enorme) por uma lista, e o gabarito parte do ponto em que o gesto começa. O plano pensa a origem como o token de quem conjura. A T-15 não tem acesso ao token e ao tamanho dele (`menu/` e `tokens.js` são da T-13).
**Precisa:** a T-39, ao ligar o alvo em área, trocar a lista pelo tamanho do token escolhido (`LADO_POR_TAMANHO` de `gabaritos.js` já traduz Médio, Grande e Enorme em lado) e começar o gesto no centro dele.
**Anotado:** 2026-12-09, T-15

### O Colossal nos gabaritos, feito
**Situação (2026-12-13):** `LADO_POR_TAMANHO` e a lista Origem do painel Área ganharam o Colossal em 6 por 6 (`gabaritos.js`, `estado.js`), com casos de Esfera, Cone e Linha na tabela de `t-vtt-area`. A entrada "O Colossal na lista de lados dos gabaritos" (VTT, T-13) está resolvida e pode sair da fila.
**Anotado:** 2026-12-13, T-15

## VTT, T-13: o que os tokens e o redutor do VTT deixaram para as tarefas vizinhas (2026-12-09)

As ações do VTT moram no fim de `src/systems/afty/encontros/redutor.js` (`redutorDoVtt`, `aplicarAcaoDoVtt`,
`passoDoVtt`, `ACOES_DO_VTT`), os tokens em `encontros/vtt/tokens.js` e o menu do token em `encontros/vtt/menu/`
(assert `t-vtt-tokens`). Nenhuma tela monta o mapa ainda, então nada disso aparece sem T-19.

### Ligar o mapa e o menu ao Encontro
**Onde:** `encontros/telas/LutaDoMestre.jsx` e `Planejamento.jsx` (donos: T-19) e os props da `MolduraDoMapa`
**Situação:** a moldura recebe `tokens`, `bandeja`, `aoSoltarToken` e `renderMenuDoToken`, e T-13 deixou as peças prontas:
`tokensDoMapa` (o token montado do combatente de agora, com `cores` por lado lidas do tema e `retratos` já carregados),
`separarTokens` (a bandeja com `cenaExiste`, porque o `vtt.bandeja` do gancho não conhece as cenas e a cena apagada com
Forçar precisa voltar para a bandeja), `espacosDoEncontro`, `operarNoMapa(acoes, acao)` para soltar o token
(`MOVER_TOKEN`), `colocarDaBandeja` (o reforço com a luta ativa volta `precisaIniciativa` e a tela pergunta) e o
`MenuDoToken` com `aoAbrirFicha`, `aoMarcarAlvo`, `aoAbrirAcoes`, `aoDanoECura`, `aoCondicoes` e `opcoesDeDono`. Sem cada
um, o item fica Indisponível.
**Precisa:** T-19 ligar essas peças e trocar o `acoes.remover(id)` dos botões de Tirar do Encontro por
`removerComToken(acoes, id)`, que grava a remoção do token antes. Sem a troca, a lista e o mapa seguem iguais (o órfão
some na leitura e sai na próxima gravação), mas a remoção só fica gravada nessa próxima ação do mapa. Conferir o menu no
Playwright em 1280 e 375 px junto com o mapa.
**Anotado:** 2026-12-09, T-13

### O Colossal na lista de lados dos gabaritos
**Onde:** `LADO_POR_TAMANHO` em `encontros/vtt/ferramentas/gabaritos.js` (T-15, depois T-39)
**Situação:** o autor decidiu em 2026-12-09 o Colossal em 6 por 6 quadrados, pelos 9 m do livro, e `PEGADA_EM_QUADRADOS` de `tokens.js` já tem o 6. A lista dos gabaritos vai só até Enorme.
**Precisa:** quem for o dono de `gabaritos.js` acrescentar `colossal: 6`, ou a T-39 passar a ler `PEGADA_EM_QUADRADOS` ao trocar a lista pelo token.
**Anotado:** 2026-12-09, T-13

### Como as vizinhas chamam o redutor do VTT
**Onde:** `HANDLERS_DO_VTT` em `encontros/redutor.js` (ninguém edita depois de T-13, seção 6.3)
**Situação:** T-14 manda o movimento em `MOVER_TOKEN` (`movimento: { opId, caminho, custoM, autor, modo, publico, em }`, e
o redutor põe `tokenId`, `de` e `para`), desfaz por `DESFAZER_MOVIMENTO` e confere antes por `podeDesfazerMovimento`. O
redutor é puro e não preenche `em`: quem chama manda a hora. A regra de quem move (Livre, Só na Vez, Com Aprovação, D-13)
é de T-14. T-18 usa `TROCAR_PISO` (um ou mais tokens na mesma cena, com `posicoes` ou `x` e `y` e `movimentos`) e troca de
cena por `MOVER_TOKEN` com outra `cenaId`. T-16 prende a luz por `AJUSTAR_TOKEN` (`luzId`). T-32 manda `versaoEsperada`
para receber Movido por Outra Pessoa. As configurações da mesa vão por `CONFIGURAR_VTT` (`{ movimento?, automacao?, visao? }`,
`null` tira a entrada de um mapa), e as funções `com*` de `automacao/catalogo.js` (T-37) também servem de passo direto.
**Precisa:** cada uma usar essas formas, ou pedir outra ao autor antes de começar.
**Anotado:** 2026-12-09, T-13

### O que T-13 acrescentou ao plano
**Onde:** plano `PLANO-VTT-GRIMORIO-v1.2`, seções 2.4, 4.2 e 6.3
**Situação:** além das seis ações da seção 4.2, o redutor tem `AJUSTAR_TOKEN` (Esconder no Mapa, Elevação em metros,
Tamanho Manual e a luz presa), `DESFAZER_MOVIMENTO` e `COLOCAR_AVULSO`, `MOVER_AVULSO`, `AJUSTAR_AVULSO` e `TIRAR_AVULSO`
(os avulsos da C-01 não tinham ação). `TROCAR_CENA` muda `cenaAtiva` e `TROCAR_PISO` move tokens entre pisos da mesma
cena. O menu mora em `encontros/vtt/menu/` e não em `telas/`, porque `t-vtt-telas` proíbe a moldura de importar o modelo e
o redutor. O item Dono e Delegar da seção 2.4 virou Dono (Mestre) mais os itens de T-34 pelo encaixe de `vtt/menu/itens.js`,
na ordem 75, junto dele.
**Precisa:** a próxima revisão do plano escrever as ações, o lugar do menu e o encaixe.
**Anotado:** 2026-12-09, T-13

## VTT, T-16: integração de paredes, portas e luzes (2026-12-13)

- **T-19 e T-32:** a edição grava o vínculo em `luz.presaA` (C-04). Coordenar o espelho `luzId` com `AJUSTAR_TOKEN` (T-13), inclusive ao soltar, excluir ou trocar de piso. A Sala precisa fornecer `contexto.naSala` e `contexto.editarCena` ligado à RPC autorizada. Abrir portas públicas durante o jogo e as permissões de co-Mestre e jogador precisam do fluxo da Sala. O editor usa o papel `mestre` que a moldura reconhece.
- **Inventário G00:** incluir `encontros/vtt/paredes.js`, `encontros/vtt/ferramentas/edicao-paredes.js` e `encontros/vtt/ferramentas/paredes-e-luzes.js` na classificação de `docs/revisao-automacao/escopo.json` junto dos outros módulos VTT já apontados pelos asserts de revisão.

## VTT, T-18: pisos e passagens na Sala (2026-12-15)

T-18 concluída tecnicamente na mesa local em 19/12, com configuração persistente Desligado, Sugerir e Automático, pausa das automações, confirmação, travessia e Desfazer. T-32 e T-55 ainda precisam usar o mesmo recorte por participante, validar a Passagem no servidor e repetir a prova com Mestre e dois jogadores em pisos diferentes nos dois modos de visão.

## VTT, T-20: aceite da importação UVTT (2026-12-13)

- **Inventário G00:** classificar `encontros/vtt/importar/uvtt.js` como `INTERFACE` em `docs/revisao-automacao/escopo.json`, junto de `importar/limites.js`. O leitor do mapa não contém regras do Livro.

## VTT, T-19: o que a Visão Compacta e o Mapa e Lista deixaram para as vizinhas (2026-12-13)

### Defeitos e faltas da moldura do mapa
**Onde:** `encontros/vtt/telas/MolduraDoMapa.jsx` e `vtt.css` (T-11 e T-43)
**Situação:** (2) Não há como abrir ou trocar o painel de fora, então Abrir Ficha, Ações, Dano e Cura e Condições levam à Lista, e só durante a luta. (3) A ficha embutida precisa de uns 530 px e o painel tem 340: a tela do Encontro o alarga para 560 com uma regra `:has([data-ficha-do-mapa])`, que fica melhor no `vtt.css`. (4) O botão flutuante dos Livros cobria os controles da câmera: a tela do Encontro põe o mapa por cima dele (`z-index: 41`), e no mapa o botão some. (5) A câmera não é entregue à bandeja: não dá para arrastar dela até o mapa, o toque coloca na primeira célula livre.
**Precisa:** o dono da moldura decidir os quatro itens restantes.
**Anotado:** 2026-12-13, T-19

### Importar Mapa está apagado e os dois arquivos ficaram sem dono
**Onde:** `EncontroTela.jsx`, `itensDoMapa`
**Situação:** o botão Importar Mapa aparece no lugar, apagado. O plano encerra a posse de `EncontroTela.jsx` e `LutaDoMestre.jsx` em T-19, e nenhuma tarefa de importação (T-20 a T-24) pode ligá-lo. Procurar Arquivo (`aoProcurarArquivo`) também não está ligado.
**Precisa:** o autor dizer qual tarefa liga o importador nesses dois arquivos (a de T-22 é a candidata).
**Anotado:** 2026-12-13, T-19

### O que o mapa do Mestre ainda não liga
**Onde:** `EncontroTela.jsx`, `MapaNoEncontro`
**Situação:** ficam de fora Dono (`opcoesDeDono`), Marcar Como Alvo e `aoMarcarArea` (T-39), Regras de Movimento e trilha (T-14: o Mestre move livre, sem registro), troca de piso (T-18: só o primeiro), trocar ou remover a cena, e tudo da Sala (T-32: `contexto.naSala`, `contexto.editarCena`, ping compartilhado, `versaoEsperada` e o espelho `luz.presaA` com `luzId`, pedido por T-16). O pedido de T-16 de `contexto.tokensDoPiso` está atendido.
**Precisa:** cada tarefa dona ligar a sua parte. Como os dois arquivos de tela não têm mais dono, quem precisar mexer neles pede ao autor.
**Anotado:** 2026-12-13, T-19

## VTT, T-25: o que o pacote nativo deixou para as tarefas vizinhas (2026-12-13)

O pacote `.grimorio-cena` está em `encontros/vtt/pacote.js`, preso por `asserts/t-vtt-pacote.mjs`.

### Nenhuma tela chama o pacote ainda
**Onde:** `encontros/telas/EncontroTela.jsx` e a biblioteca de cenas (a posse dos dois arquivos de tela acabou em T-19)
**Situação:** `exportarPacote` e `importarPacote` funcionam sozinhos. Falta quem os chame.
**Precisa:** quem ligar: (1) chamar `loja.flush()` antes de exportar; (2) passar a porta `encontros` `{ ler, lerVtt, gravar, gravarVtt, apagar }`, com `gravarVtt` ligado a `gravarVttDoEncontro(id, () => chave)`; (3) sem a porta, tratar `encontroPendente`; (4) com `perguntar: true`, oferecer Substituir e Importar Como Cópia e repetir com `decisoes`; (5) com `calibrar: true`, abrir a calibração da cena `cenaId` antes de exportar; (6) mostrar os avisos com `AlertTriangle`; (7) passar `app`, que o site não tem hoje e por isso o campo sai `null`. O autor precisa dizer qual tarefa liga.
**Anotado:** 2026-12-13, T-25

### Vários pacotes no mesmo lote
**Onde:** `encontros/vtt/importar/` (T-24)
**Situação:** dois arquivos podem trazer o mesmo id de cena. Preparar todos antes de gravar faria o segundo sobrescrever o primeiro sem perguntar.
**Precisa:** passar todos por `conferirLote(arquivos, inspecionarPacote)` e depois, um de cada vez, `prepararImportacao` seguido de `gravarImportacao`. Cada arquivo é tudo ou nada: se o segundo falhar, o primeiro fica.
**Anotado:** 2026-12-13, T-25

### A ponte da nuvem não diz o que foi apagado
**Onde:** `src/nuvem/nuvem-sync.js`, `globalThis.__fmNuvemVtt` (T-63)
**Situação:** para dar id novo a uma cena ou Encontro já apagado na conta, `pacote.js` lê a chave `nuvem_vtt_estado_v1` direto (o assert confere o nome).
**Precisa:** a ponte ganhar `foiApagada(chave)`, e `pacote.js` passar a usá-la.
**Anotado:** 2026-12-13, T-25

### Inventário G00 e registro da sessão
**Onde:** `docs/revisao-automacao/escopo.json` e `docs/afty-status.md`
**Situação:** `encontros/vtt/pacote.js` entra na lista de "Módulo de subpasta sem classificação" do `t-revisao-g00` (que já falhava por causa dos outros módulos do VTT). A sessão da T-25 não foi registrada no `afty-status.md`.
**Precisa:** classificar como `INTERFACE` (não tem regra do Livro). Texto para o log: "2026-12-13, T-25: pacote nativo `.grimorio-cena` do VTT (`encontros/vtt/pacote.js`, `t-vtt-pacote`), com exportação para o Mestre e para jogadores, reimportação sem repetir, Importar Como Cópia e Substituir. Sem tela, atrás de `dev_vtt`."
**Anotado:** 2026-12-13, T-25

## VTT, T-44: o que o toque no celular deixou em aberto (2026-12-13)

O toque mora em `encontros/vtt/telas/usar-gestos.js` (assert `t-vtt-toque`), com o CSS em `vtt.css`. Conferido no app, num
build isolado com o Supabase vazio e Playwright com toque emulado: celular de 375 x 812, tablet de 900 e 1280 e computador
com mouse. Nada foi provado num aparelho de verdade.

### Roteiro num celular de verdade
**Onde:** o mapa, com `dev_vtt`
**Situação:** faltam as duas medidas que a emulação não dá: pan e zoom a 30 quadros ou mais num Android intermediário com a cena de referência, e os gestos com o dedo (pinça, toque longo, toque duplo, Voltar do aparelho). No iPhone, também o toque longo num botão Indisponível, que o Safari pode não entregar, e o zoom ao tocar em campo.
**Precisa:** o autor passar o roteiro e anotar o que falhar.
**Anotado:** 2026-12-13, T-44

### As outras duas perguntas da T-11
**Onde:** `telas/desenho-comum.js` e `telas/selecao.js`
**Situação:** Canvas 2D sem aceleração (45 a 47 quadros no computador) fica como está, porque a seção 2.10 pede 30. Placa de vídeo perdida continua no Canvas 2D até recarregar: o mapa segue inteiro e avisa, e tentar o PixiJS de novo não dá para provar sem aparelho. No Android o contexto cai quando o app vai para o fundo, então o roteiro deve olhar isso.
**Precisa:** o autor reabrir se o Canvas 2D for lento no aparelho.
**Anotado:** 2026-12-13, T-44

### Forma da régua do arrasto
**Onde:** `EncontroTela.jsx`, `reguaDoArrasto`, e o cabeçalho de `telas/desenho-comum.js`
**Situação:** a tela devolve `de` e `ate` como `{ x, y }` e os dois desenhistas só leem `[x, y]`, então cada quadro do arrasto de um token estourava no PixiJS (e a régua não aparecia). A moldura passou a converter (`emPares`), e nenhum arquivo do dono mudou. O comentário do desenhista não diz a forma do ponto.
**Precisa:** quem mexer no desenhista escrever a forma no cabeçalho.
**Anotado:** 2026-12-13, T-44

### Barra de grupo dentro do mapa
**Onde:** `vtt.css`, sobre a `.ec-grupo` de `encontro-g2.css`
**Situação:** a barra nasce `position: fixed` para a lista e, no mapa, cobria os botões. O CSS da moldura a prende no rodapé, com até 40% da altura da tela. Se a barra mudar de classe, a regra deixa de valer.
**Precisa:** nada agora, só saber que a regra existe.
**Anotado:** 2026-12-13, T-44

### Inventário G00 e registro da sessão
**Onde:** `docs/afty-status.md`
**Situação:** a sessão da T-44 não foi registrada no `afty-status.md`, que não está entre os arquivos da tarefa. A T-44 não criou módulo novo, então nada entra no `escopo.json`.
**Precisa:** quem fechar a etapa copiar: "2026-12-13, T-44: toque no celular do mapa do VTT (toque longo, toque duplo, pinça, alvo de 44 px, texto do hover no toque longo, Voltar em camadas, Selecionar Vários), com `t-vtt-toque`. Atrás de `dev_vtt`. O autor manteve o botão Selecionar Vários (2026-12-14) como o gesto de seleção múltipla por toque."
**Anotado:** 2026-12-13, T-44

## VTT, T-24: o que a imagem com calibração deixou em aberto (2026-12-13)

A calibração e a importação moram em `encontros/vtt/importar/imagem.js` (assert `t-vtt-calibracao`), e o cabeçalho dele
traz a ordem das chamadas. Nenhuma tela as usa ainda. A prova no navegador rodou fora do repositório, sobre os módulos
crus, com mapas desenhados no próprio roteiro (PNG, JPEG e WEBP, até 8192 x 8192), em Chrome e no WebKit do Playwright.

### A tela da calibração não tem dono
**Onde:** `EncontroTela.jsx` (Importar Mapa apagado), `ferramentas/` e `telas/paineis.js`
**Situação:** a T-24 só tinha `importar/imagem.js`, e nenhuma tarefa do plano desenha os passos 1 a 4 da seção 3.8.
**Precisa:** o autor dizer qual tarefa faz a tela. Ela: (1) chama `inspecionarMapa` e mostra o `aviso`; (2) deixa arrastar o quadrado com zoom, sem arredondar o ponto (`camera.paraMundo`); (3) `marcaDoArrasto(a, b, MARCAR.TRES)` e, uma vez, `refinarMarcaNoArquivo`; (4) setas em `ajustarMarca` (1 px por toque), com `gradeDaMarca` desenhada por cima; (5) Metros por Célula, e Livre por `gradeLivre`; (6) `importarImagem`, com o `aoAvancar` mostrando que está andando, porque um mapa de 8192 levou de 6 s (Chrome) a 19 s (WebKit).
**Anotado:** 2026-12-13, T-24

### O ajuste pelas linhas nem sempre pega
**Onde:** `refinarMarca`
**Situação:** sem ele o critério não fecha com arrasto a olho (1 px no lado de 3 células são 6,7 px na linha 20). Em cerca de 1 arrasto em 100 sobre os mapas da prova ele não achou linhas que concordassem e a marca ficou crua, e aí o erro depende da mão e pode passar de 0,1 célula. Mapas reais (Dungeon Alchemist, Inkarnate, foto) não foram testados.
**Precisa:** a tela dizer quando `ajustada` voltou falso, ou quando `eixos` voltou com um só, e o autor testar com mapas dele.
**Anotado:** 2026-12-13, T-24

### PNG com giro no EXIF é recusado no WebKit
**Onde:** `lerCabecalho` em `importar/limites.js` (T-59)
**Situação:** respondendo ao item de T-59: no Chrome os oito casos (JPEG, PNG com eXIf antes e depois dos pixels, WEBP, orientações 6 e 8) concordam com a guarda. No WebKit do Playwright no Windows, o PNG com eXIf antes dos pixels não gira, a guarda diz que gira, e a importação recusa com Dimensão Não Confere. Os outros seis concordam.
**Precisa:** o chat da T-59 decidir (aceitar as duas medidas para PNG e usar a do navegador é uma saída). Firefox e Safari de verdade seguem sem prova: o Firefox do Playwright não está instalado.
**Anotado:** 2026-12-13, T-24

### Calibração hexagonal fora do plano
**Onde:** plano `PLANO-VTT-GRIMORIO-v1.2`, seção 3.8, passo 5
**Situação:** a D-14 tirou a grade hexagonal e o desenhista só desenha a quadrada, então a T-24 fez Quadrada e Livre. `grade.js` e o contrato da cena ainda aceitam hex.
**Precisa:** a próxima revisão do plano tirar os centros de dois hexes.
**Anotado:** 2026-12-13, T-24

### Inventário G00 e registro da sessão
**Onde:** `docs/revisao-automacao/escopo.json` e `docs/afty-status.md`
**Situação:** `encontros/vtt/importar/imagem.js` entra na lista de "Módulo de subpasta sem classificação" do `t-revisao-g00` (que já falhava pelos outros módulos do VTT). Os dois arquivos não são da tarefa.
**Precisa:** classificar como `INTERFACE` (não tem regra do Livro). Texto para o log: "2026-12-13, T-24: imagem estática com calibração manual do VTT (`encontros/vtt/importar/imagem.js`, `t-vtt-calibracao`), com Uma e Três Células, Livre, ajuste pelas linhas desenhadas e importação tudo ou nada. Sem tela, atrás de `dev_vtt`."
**Anotado:** 2026-12-13, T-24

### Importar falha em contexto efêmero do WebKit
**Onde:** `guardar` em `encontros/vtt/midia.js` (depósito de mídia)
**Situação:** no WebKit do Playwright com contexto efêmero, toda importação terminou em "Armazenamento Indisponível" (gravação de Blob no IndexedDB). Com perfil gravado em disco, passou. A janela privada do Safari de verdade pode fazer o mesmo, e não foi testada.
**Precisa:** o chat do depósito testar no Safari de verdade, em janela privada, e decidir se guarda os bytes em outro formato.
**Anotado:** 2026-12-13, T-24

## VTT, T-32 e T-42: integração do movimento e das reações

T-14 concluída tecnicamente em 20/12. O Encontro local usa a sessão do combatente para reconhecer Desengajar e registra os pedidos de Ataque de Oportunidade após gravar o movimento, sem resolver o ataque. T-32 precisa ligar pedido de movimento, prévia pendente, resposta e Desfazer ao mapa da Sala pelo contrato C-15. O PGlite já confirma custo, elevação e autoria no aceite pelo co-Mestre. As provas manuais e de contas reais ficam para a revisão final do autor. Fonte da regra: Livro 2.5.2, p.291 a 293 e 301.

## VTT, revisão final de importação (T-21, T-22, T-23 e V2)

T-21, T-22 e T-23 concluídas tecnicamente. Conferir manualmente a matriz de RP-1 (escala, origem, paredes, janelas, obstáculos, escuridão e iluminação), os avisos da prévia, reposição de mídia e pacote com Encontro durante a revisão final do autor. Os testes de navegador e do leitor já foram aprovados com os arquivos reais. Ver [evidências da etapa 6](vtt-etapa-6.md).

## VTT, T-17: integração com a Sala e Android

T-32 e T-55 precisam usar a configuração de escuridão mágica e a partição por participante, cena e piso. Se o lance da Sala precisar aplicar Revelar ao Ser Visto pelo catálogo, incluir a operação na T-37. O lote da T-54 foi aceito pelo autor para a estreia.

**Desktop (16/12):** 600 vistas medidas na prévia individual e compartilhada, incluindo movimento e edições de parede, porta, luz e névoa. Três corridas do benchmark oficial cumprem os critérios de 16/12. A comparação com 0.19.5 usou 30 pares de capturas, com os 15 pares sem VTT iguais pixel a pixel. Ver [o registro da prévia do Encontro](vtt-etapa-6.md#prévia-do-encontro-e-comparação-do-v1-no-desktop-1612). O roteiro do Android continua pendente.


## VTT, T-35: marcadores no mapa autorizado da Sala (2026-12-15)

A Visão Compacta do modelo 2 usa o resumo do banco para marcadores. Eles ficam fora dos alvos de pedidos e dos controles de ficha. A prova local cobre Aberta, Barra, Só Nome e Oculta. Falta T-32/T-55 exibir os tokens autorizados no mapa da Sala e a prova em duas contas de atualização da Vida e perda de visão em tempo real.

## VTT, T-51: chave de aparelho e roteiro de liberação V1 a V7 (2026-12-15)

### Integração da chave

Em `encontros/rota-encontros.js`, `CHAVE_DEV_VTT` identifica a chave e `vttLigado` lê o armazenamento do aparelho. Nos perfis de teste, executar `localStorage.setItem("dev_vtt", "1")` na origem do build e recarregar. Para voltar à Visão Compacta, executar `localStorage.removeItem("dev_vtt")` e recarregar. A chave vale para toda a origem e fica fora da nuvem pessoal.

`encontros/vtt/telas/preferencia.js` reexporta a chave e o leitor de `rota-encontros.js`. A nuvem e o gatilho de recuperação leem a mesma chave. Quando T-32 ligar `fonteVtt`, conferir a condição da chave do aparelho e dos interruptores da Sala.

### Roteiro e critérios de saída da seção 4.8

Usar perfis distintos com e sem a chave e guardar evidência por etapa, build, lista e papel. As quatro listas são `site` (`/Criatura` e `/Jogador`), `/Afty`, `/EraDeOuro` e `/Eclesiastes`. Confirmar o piso T-62 e a guarda C-22 de V0 antes de qualquer gravação do VTT.

| Etapa | Execução e evidência para fechar |
| --- | --- |
| V1 | Em cada lista, abrir Encontros antigos com a chave ausente e ativa. Comparar capturas com a Visão Compacta anterior, conferir links legados, criar cena local e alternar Mapa e Lista com a chave ligada. Fechar os casos locais da seção 4.6 (incluindo persistência, duas abas, duplicação, remoção e Desfazer) e anexar o benchmark aprovado de T-08/T-54 em build isolado, incluindo o Android de referência. |
| V2 | Com RP-1, confrontar o mapa A e o mapa B com dois pisos e os pares Foundry com a matriz da seção 3.6. Conferir prévia, avisos, escala, origem, pisos, calibração e recusa de lote sem alteração parcial. Exportar o pacote nativo e reimportar em outro perfil, com mídia e sem duplicar na segunda importação. |
| V3 | O autor aplica o SQL com o front-end público no ar e publica T-67 no push próprio. Manter `modelo_maximo_salas_novas` em 1 até o piso estar no ar. Executar T-56 no projeto real com os dois perfis: sem chave, criar modelo 1 e confirmar que as Salas legadas seguem iguais. Com chave e teto 2, criar modelo 2 e provar, no roteiro de duas contas, o co-Mestre conduzindo e o jogador trazendo e retirando o próprio personagem. Exigir T-58 verde. |
| V4 | Em Sala de teste com três contas, rodar T-55/T-66/T-68/T-69, alternando papéis para conferir Mestre, co-Mestre, jogador e espectador. Inspecionar a rede por papel, cena e piso. Conferir Estrito com blocos de 512 px, recorte dos pixels e segmentos nas bordas, mídia WebP no R2, cota de 40 MB por Sala e concessões de leitura. Desligar o projetor, revogar acesso e verificar a perda imediata. O co-Mestre fecha com o criador ausente. O criador recupera e reabre com mídia, cuja retenção só termina depois da recuperação. |
| V5 | Exigir T-57 verde e rodar sessões por motor, com misturas só em `site`. Conferir alvos pelo mapa, alcance, área, cobertura, ataque, custo, RD, reações e Desfazer. Pausar e verificar que os modos respeitam o limite Sugerir. |
| V6 | Executar a seção 2.10 no Chrome em 375 x 812 e no Android de referência. Medir ausência de rolagem lateral, alvos de 44 px e tamanhos de texto. Conferir toque longo de 450 ms, pan, pinça, toque duplo, arrasto, Voltar em camadas, alternativas ao hover, mover e encerrar em até 3 toques e fluidez de pelo menos 30 fps. |
| V7 | T-61 executa os 16 passos da seção 6.5 em cada lista, com Mestre, co-Mestre, dois jogadores (um no celular) e espectador. Guardar captura e inspeção do tráfego nos passos em rede. Incluir extensão declarativa e código de terceiros isolado, permissões do manifesto, acesso a dados privados e revogação ao desativar. Encaminhar à T-52 só com as quatro listas aprovadas. |

Na reversão, desligar primeiro `vtt_mapa` e comprovar que a Sala volta à Visão Compacta. Depois voltar `modelo_maximo_salas_novas` a 1 e, se necessário, reverter o front-end. Respeitar T-62 e, enquanto houver Sala do modelo 2 aberta, T-67. Preservar o SQL aditivo, a guarda C-22, as chaves e as cenas.

O piso T-67 está no ar. O autor reservou V3 ao ambiente de teste que vai indicar. Os portões restantes e os resultados por etapa estão em [VTT dos Encontros, etapa 6](vtt-etapa-6.md).

## VTT, T-66: recuperação da Sala real com mídia (2026-12-15)

A lista aprovada continua sendo o gatilho e mostra sucesso, falha e Recuperar. A recuperação legada pula quem é dono de uma Sala modelo 2. Worker e recuperador compartilham a geometria de blocos de 512 px, com oito índices por linha. O produtor T-32 precisa usar o mesmo índice e o endereço `VITE_SALA_MIDIA_URL`.

O PGlite prova fechamento pelo co-Mestre, recuperação de cena e mídia, reabertura e um único Encerrar. Faltam Realtime e Worker com R2 para repetir com duas contas. A Versão para Jogadores foi aprovada. Ao expirar a Sala, o jogador encerra na própria ficha.

## VTT, T-55: integrar a vista autorizada na Sala

Usar os [contratos da Onda 7](vtt-etapa-6.md#onda-7) no Worker da Sala. Ligar mandato, épocas, delegações, memória, geometria e gravação das vistas. Confirmar a origem dos blocos com T-28/T-32 e a separação das paredes de borda com T-69. Conferir revogação, troca de papel e grupo dividido em contas reais.

### T-55 entregue no código, falta o roteiro com três contas
**Onde:** `src/nuvem/sala-projetor.js`, `src/nuvem/SalaPagina.jsx`, `supabase/prova-projetor-pglite.mjs`
**Situação:** mandato, Vista Velha, épocas, delegação, memória, blocos e perda de acesso provados no PGlite (189 casos) e na tela do Mestre em build isolado. O corte dos blocos fora da imagem, pedido na entrada "A projeção concede blocos fora da imagem", foi feito no projetor (`blocosDaImagem`).
**Precisa:** o autor rodar o roteiro do cabeçalho da prova numa Sala de teste (etapa V4). Antes, precisam estar no ar o `supabase/salas.sql` atual (o passo -1 da `prova-lance-pglite.mjs`) e um build publicado com esta entrega. A T-55 não mudou o SQL.
**Anotado:** 2026-12-21, T-55

### T-56: dois casos vermelhos na prova do lance
**Onde:** `supabase/prova-lance-pglite.mjs`
**Situação:** um caso já falhava antes da T-55: ele compara os argumentos das RPCs do `sala-rede.js` com os do build anterior, e o `emitir` novo não está na lista. O outro começou com a T-55: "o build novo sem dev_vtt manda o p_build" exige que a palavra `vttLigado` não apareça em `SalaPagina.jsx`, e agora o projetor a usa. A entrada na Sala continua sem depender da chave (as outras três partes do caso passam).
**Precisa:** T-56 pôr o `emitir` na lista e trocar a busca pela palavra por uma na linha da entrada (`vttLigado(globalThis.localStorage) ? redeDaSala().entrarNaSala`, a forma do piso T-67).
**Anotado:** 2026-12-21, T-55

### T-32: o que o projetor entrega para a tela do jogador
**Onde:** `semMestre` e `AVISOS_DO_PROJETOR` em `src/nuvem/sala-projetor.js`, `regrasDoVtt` em `src/nuvem/sala-encontro.js`
**Situação:** o jogador ainda não vê que a vista parou, e a Sala não leva a regra de visão no documento (`documento.regras.visao`), então Visão Compartilhada e Visão no Escuro em escuridão mágica ficam sempre desligadas na Sala. Também não há produtor do piso para onde o Mestre leva um jogador (`levados`) nem do retrato por combatente (`local.retratos`).
**Precisa:** T-32 mostrar Vista Pausada Sem Mestre com `semMestre(retrato)`, incluir `visao` em `regrasDoVtt` e ligar os dois encaixes.
**Anotado:** 2026-12-21, T-55

### A memória do jogador não passa de um aparelho do Mestre para outro
**Onde:** RLS de `sala_vista_area` em `supabase/salas.sql` (T-28)
**Situação:** cada conta só lê a própria linha, e o Mestre também. O projetor guarda a memória em `sala_cache_v1:<sala>:projetor`, que não sai do aparelho. Quando outro aparelho assume, o que o jogador já tinha explorado some do mapa dele, e só o que ele vê agora continua.
**Precisa:** T-28 abrir a leitura de `sala_vista_area` ao Mestre da Sala, e o projetor ler essa memória ao assumir, ou o autor aceitar a perda.
**Anotado:** 2026-12-21, T-55

### Aparelho de Mestre sem a imagem do mapa
**Onde:** `lerManifestos` em `src/nuvem/SalaPagina.jsx`, `vtt/midia.js`
**Situação:** a grade dos blocos sai do manifesto da imagem, que só existe no aparelho que a importou. O co-Mestre que assume sem ela entrega áreas e tokens, mas nenhum bloco, e vê o aviso Imagem Ausente Neste Aparelho, Jogadores Sem Mapa.
**Precisa:** quem baixa a mídia da Sala no aparelho do Mestre (T-32 ou T-66) guardar o manifesto, ou o tamanho da imagem ir na cena.
**Anotado:** 2026-12-21, T-55

### T-54: a Prévia de Jogador na Sala
**Onde:** `encontros/vtt/telas/PreviaDeJogador.jsx` e `previa-de-jogador.js`
**Situação:** com as mesmas entradas a Prévia é igual às linhas entregues (provado). Na tela ela não recebe a névoa da Sala, os blocos nem o retrato, lê `epoca` em vez de `epoca_vista` e começa a memória quando abre, então a memória pode diferir da do jogador. `medirVista` também mede sem os espaços do `jsonb::text` do banco, e o projetor usa a conta dele (`cabeNoBanco`).
**Precisa:** T-54 passar as três entradas que faltam, trocar o nome do campo e medir como o banco.
**Anotado:** 2026-12-21, T-55

## VTT, T-48: verificações restantes

### Voltar durante a gravação
Na gaveta ocupada, conferir a sequência de dois comandos Voltar. O primeiro pode consumir a entrada do histórico e o segundo sair do Encontro com a gaveta aberta. Falta prova dessa sequência.

### Painel Ordem com tema forçado
**Onde:** `encontros/telas/LutaDoMestre.jsx`, `ColunaOrdem`
**Situação:** com um tema claro forçado na moldura (Pergaminho), o título e o lado do painel Ordem têm contraste de 2,3. Hoje o app não pinta o mapa com tema, então ninguém vê.
**Precisa:** quem ligar o tema no mapa corrigir a Ordem junto.

### O que só aparelho de verdade mostra
**Precisa:** o autor conferir num celular, com `dev_vtt` ligado: (1) abrir Ferramentas, escolher Medir e medir, depois o voltar do aparelho; (2) segurar um token e usar o menu; (3) com leitor de tela, passar pelo Mapa e pela lista de tokens; (4) girar o celular e conferir que câmera e barra não se cobrem. Desde a Onda 7 (T-56) a Sala leva o Sem Conexão ao mapa do Mestre como aviso, e o mapa segue usável: conferir no passo 5c do roteiro de `prova-lance-pglite.mjs`.

## VTT, T-38, T-41 e T-42: o que a integração com o mapa deixou em aberto (2026-12-21)

Os itens moram em `encontros/vtt/automacao/`: `alcance.js` (T-38), `cobertura.js` (T-41) e `reacoes.js` (T-42), com asserts
`t-vtt-alcance`, `t-vtt-cobertura` e `t-vtt-reacoes`. A ponte com o mapa e com o ataque de T-40 é `ataque-no-mapa.js` (assert
`t-vtt-ataque-no-mapa`), e a tela é `vtt/telas/AtaqueNoMapa.jsx`, aberta pelo item Atacar do menu do token (`vtt/menu/item-atacar.js`)
e pelo aceite do Ataque de Oportunidade no `MapaNoEncontro`. Tudo segue atrás de `dev_vtt`. As decisões do autor de 2026-12-21
estão em `docs/afty-status.md` e nos cabeçalhos dos módulos. Livro 2.5.2, fonte 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a.

### A tela do controlador ainda não recebe o pedido de reação
**Onde:** `automacao/reacoes.js`, `src/nuvem/sala-reacoes.js` (Onda 7) e a Sala de T-32
**Situação:** o transporte pelo C-15 existe e está provado (`t-sala-reacoes` e a seção 4b de `prova-lance-pglite.mjs`): o `emitir` leva o pedido ao tópico pessoal do controlador (o Automático ao nascer, o Sugerir depois do Enviar), a resposta volta como rolagem `info` com id determinístico, e o Mestre só troca o estado na fila. Falta a tela: o mapa da Sala do jogador não existe, e o `MapaNoEncontro` do Mestre ainda responde pelo controlador no aparelho dele.
**Precisa:** T-32 ouvir o evento `reacao` no tópico pessoal (`pedidoRecebido`), mostrar Aceitar e Dispensar ao controlador, gastar a reação na ficha de quem aceitou (`passoDeConsumirReacao`) e gravar o `sinal` de `responderNoControlador`. No aparelho do Mestre, mandar com `enviarPedidoPelaSala` e ler as respostas do retrato com `aplicarRespostasDaSala`, sem gastar.
**Anotado:** 2026-12-21, T-42. Revisto em 2026-12-21 (T-56, Onda 7)

### Ataques com motores diferentes e feitiços

A confirmação completa da ficha atende ataques de uma linha do Afty contra um alvo do Afty. Para alvos da 2.5.2, conservar a tradução de tipos e a resolução do motor de destino. Falta separar as parcelas de dano misto nessa ponte e levar os feitiços ao menu Atacar. A Invocação com Camuflagem Aprimorada é indicada pelo Mestre até haver vínculo no mapa com o Controlador.

### Prova no aparelho e com duas contas
**Onde:** `vtt/telas/AtaqueNoMapa.jsx` e os avisos de reação do `MapaNoEncontro`
**Situação:** a tela passou no Chrome em 1280 e 390 px, incluindo Aceitar, Rolar e Confirmar Ataque.
**Precisa:** a revisão final do autor (V5 da T-51) conferir no celular e, com T-32, em duas contas.
**Anotado:** 2026-12-21, T-42

## VTT, T-57: o que a matriz de automação achou (2026-12-21)

A matriz está em `asserts/t-vtt-automacao-motores.mjs`. Os itens abaixo estão em arquivos de outras tarefas e nada neles foi mudado.

### Desligar Tipo de Dano Entre Motores não muda o ataque pelo mapa
**Onde:** `encontros/vtt/automacao/ataque-no-mapa.js` (`ITENS_EM_ORDEM`) e `ataque.js` (`danoNoAlvo`), de T-40 e T-38
**Situação:** o item `tipoEntreMotores` calcula certo quando chamado pelo registro, mas não entra nos passos do ataque pelo mapa. A tradução do tipo (DR-18) acontece dentro do item de dano, qualquer que seja o modo dele.
**Precisa:** decidir se a configuração deve segurar a tradução (dano Manual quando Desligado num ataque entre motores) ou se sai da lista de automações.
**Anotado:** 2026-12-21, T-57

### De Afty para Afty, o ataque com arma não passa pelos modos dos itens
**Onde:** `encontros/vtt/telas/AtaqueNoMapa.jsx` (`rolar` e `ConfirmarNoMapa`), de T-38 e T-46
**Situação:** com alvo do Afty, o ataque com arma abre a confirmação da Ficha (`confirmaAtaqueConteudo`). Crítico, Raio Negro, RD e Desfazer funcionam, mas Automático, Sugerir e Desligado de Rolar Contra a Defesa, Crítico, Dano por Tipo e Dano e Cura não mudam nada nesse caminho: o dano é sempre confirmado à mão.
**Precisa:** o autor dizer se é assim que ele quer. Se não, o dono decide como o modo Automático confirma sozinho.
**Anotado:** 2026-12-21, T-57

### PERGUNTA: condição posta por ataque do Mestre conta no turno de quem?
**Onde:** `encontros/vtt/automacao/ataque.js` (`condicoesNoAlvo`) e `encontros/operacoes.js` (`comAplicador`)
**Situação:** a condição que entra pela falha no TR vai sem `aplicadorId`. Quando o Mestre ataca pelo mapa, a duração desce no fim do turno do alvo (a regra "Do Alvo, Salvo Escolha" da etapa 5). A seção 2.9 do plano fala no fim do turno de quem aplicou, e no ataque pelo mapa quem aplicou é conhecido.
**Precisa:** o autor dizer. Se for de quem atacou, a operação `condicao` passa a levar `aplicadorId`, como Buffs em Aliados já leva.
**Anotado:** 2026-12-21, T-57

### Aumento do Multiplicador de Crítico só vale nos Servos da Guerra
**Onde:** `afty-derive.js` (canal `criticoMultBonus`) e `afty-efeitos.js`
**Situação:** o canal aparece em Ataque e Dano para qualquer efeito, mas só o Servo da Guerra o lê. Nas linhas de ataque da criatura e do personagem ele não muda nada. A matriz prova o multiplicador 3 com o Servo no Afty, e nas linhas de Player e Eclesiastes com um grupo montado à mão.
**Precisa:** o autor dizer se o canal deve valer também nas armas, ou se é só dos Servos.
**Anotado:** 2026-12-21, T-57

## VTT, T-34: o que a delegação deixou para ligar e decidir (2026-12-21)

### Ligar a delegação na Sala
**Onde:** `src/nuvem/SalaPagina.jsx` e `src/nuvem/sala-vtt.js` (T-32), `encontros/telas/EncontroTela.jsx` (T-32 nesta onda)
**Situação:** `src/nuvem/sala-delegacao.js` e os itens do menu do token estão prontos e provados sobre o `salas.sql`, mas nenhuma tela cria a loja ainda. Sem `contexto.delegacao` os itens não aparecem.
**Precisa:** criar a loja na Sala do modelo 2, passar `loja.ler().menu` como `contexto.delegacao` do menu do token (jogador e Mestre), desenhar a marca Delegado (`marcas`), as linhas do Registro (`registro`) e o `aviso`, e passar as escritas do delegado por `loja.escritas` e `loja.comControle`. Depois, rodar o roteiro do cabeçalho de `supabase/prova-delegacao-pglite.mjs`.
**Anotado:** 2026-12-21, T-34

### A ficha do delegado na mão de quem recebeu
**Onde:** `src/nuvem/sala-ui/TelaDoJogador.jsx` (`FichaDoColega`)
**Situação:** com Mover e Agir o banco entrega a ficha ao delegado e aceita a sessão, o resumo, a operação e o pedido dele. A tela só tem a leitura do colega, e o espelho (`sala-espelho.js`) liga apenas os combatentes do dono. Ações e Condições no menu do delegado dependem disso.
**Precisa:** uma ficha editável do delegado que grave por `loja.escritas`, com `autor.combatente` igual ao delegado em todo pedido (é por ele que a retomada encontra o pedido pendente).
**Anotado:** 2026-12-21, T-34

### Revogar Delegação no painel Ordem
**Onde:** `encontros/telas/EncontroTela.jsx` (`PainelDaOrdem`)
**Situação:** o plano (seção 2.7) pede Revogar Delegação também no painel Ordem. Só existe no menu do token, então um combatente delegado que está fora da cena não tem por onde ser revogado.
**Precisa:** um botão na linha do combatente delegado que chame `contexto.delegacao.encerrar(id)`.
**Anotado:** 2026-12-21, T-34

### Registrar item-delegacao.js no escopo da revisão
**Onde:** `docs/revisao-automacao/escopo.json`
**Situação:** o `t-reconciliacao-g00` e o `t-revisao-g00`, que já falhavam, passam a citar também `encontros/vtt/menu/item-delegacao.js` como módulo sem proprietário.
**Precisa:** acrescentar a entrada dele com o modo INTERFACE, como a de `item-atacar.js`.
**Anotado:** 2026-12-21, T-34

### PERGUNTA: Fim do Turno conta de qual turno?
**Onde:** `supabase/salas.sql` (`aplicar_documento`)
**Situação:** a delegação com Fim do Turno acaba quando a vez que corria na hora da concessão passa. Delegada na vez do Orc, ela acaba antes de chegar a vez do personagem delegado.
**Precisa:** o autor dizer se fica assim ou se deve durar até o fim do próximo turno do personagem delegado.
**Anotado:** 2026-12-21, T-34

## VTT, T-69: o que a máscara da arte deixou (2026-12-21)

Entregue: `src/nuvem/sala-mascara.js` e `src/nuvem/sala-arte.js` pelo encaixe do projetor, com o caminho fixo por conta e bloco (saída A), e o interruptor Esconder a Borda da Visão nos Controles da Sala. Assert `t-vtt-mascara`.

### Conferir a máscara com o Worker de verdade
**Onde:** `src/nuvem/sala-mascara.js`, `VITE_SALA_MIDIA_URL`
**Situação:** sem o endereço do Worker nada sobe, e o bloco da borda fica sem arte para o jogador. O recorte foi conferido no Chrome (33 blocos, nenhum pixel fora da máscara) e o envio só contra um R2 de mentira.
**Precisa:** publicar o Worker, definir a variável e olhar a aba Rede do jogador na etapa V4: bloco da borda só no caminho `vistas/<conta>`, e 403 no bloco compartilhado.
**Anotado:** 2026-12-21, T-69

### Mapa girado ou esticado fica sem arte na Sala
**Onde:** `gradeDaMidia` em `src/nuvem/sala-midia.js`, `geometriaDaArte` em `src/nuvem/sala-mascara.js`
**Situação:** a grade dos blocos ignora a rotação e a altura do mapa, então o índice concederia outro lugar da imagem. A máscara não concede nenhum bloco nesses mapas, nos dois modos, e o Mestre não recebe aviso.
**Precisa:** a grade levar a rotação (projeção, mídia e tela do jogador juntas), ou a importação girar a imagem antes de guardar.
**Anotado:** 2026-12-21, T-69

### Parede e porta fora da linha da grade somem na borda da visão
**Onde:** `paredesDaVista` e `portasDaVista` em `encontros/vtt/projecao.js` (T-54)
**Situação:** a parede que limita a visão, em cima da borda direita ou de baixo da área, só chega ao jogador quando encosta numa célula da memória. Com a parede em x = 600 e células de 64 px, o jogador à esquerda não recebeu a parede nem a porta fechada nela. Em x = 640 recebeu as duas.
**Precisa:** T-54 contar a borda da área como dentro, dos quatro lados.
**Anotado:** 2026-12-21, T-69

### PERGUNTA: segurar a vista quando o arquivo velho não apaga
**Onde:** `apagarAntes` e `PRAZO_DO_VAZIO_MS` em `src/nuvem/sala-mascara.js`
**Situação:** quando o jogador perde o que lembrava, o arquivo mascarado velho é apagado antes da vista nova. Com o R2 fora do ar a espera acaba em 5 s, a vista vai e o arquivo velho segue legível até o envio dar certo. As contas esperam juntas, e o lugar em que o prazo venceu não espera de novo até o vazio chegar. Ao assumir sem conseguir ler a lista da mídia, a vista também segue depois de três leituras falhas (até uns 22 s com a chamada pendurada). Um primeiro envio ainda a caminho nessa hora também pode chegar logo depois da vista nova, e a correção vem em seguida.
**Precisa:** o autor escolher entre soltar a vista em 5 s (como está) e segurar até apagar.
**Anotado:** 2026-12-21, T-69

### A Prévia de Jogador não recorta a borda
**Onde:** `telas/PreviaDeJogador.jsx` em `encontros/vtt`, `resultadoDe` em `src/nuvem/sala-mascara.js`
**Situação:** a prévia do Mestre mostra a projeção antes da máscara: os blocos da borda contam como concedidos e a porta aparece inteira. No Estrito o jogador recebe a borda recortada em quadrados de 16 px e a porta só no trecho visível, então o Mestre vê na prévia um pouco mais do que o jogador vê. Nada vaza, a diferença é só na tela do Mestre.
**Precisa:** a prévia passar a vista pela mesma conta da máscara, que hoje mora em `src/nuvem` e o mapa não importa.
**Anotado:** 2026-12-22, fiscal da T-69

### PERGUNTA: a porta visível só em parte
**Onde:** `recortarPorta` em `src/nuvem/sala-mascara.js`
**Situação:** a porta chega ao jogador só com o trecho que ele vê ou lembra, e com o maior quando são dois. O recorte aceita até 1,5 px de distância da borda, por causa do arredondamento. Região pública continua inteira quando toca a área.
**Precisa:** o autor dizer se a porta pode ir inteira quando uma parte dela aparece.
**Anotado:** 2026-12-21, T-69

## VTT, T-32: o mapa na Sala (2026-12-22)

Entregue: `src/nuvem/sala-vtt.js` (com o registro de ações por onde T-45 e T-47 entram), `src/nuvem/sala-ui/MapaDoJogador.jsx` e `PecasDoMapa.jsx`, ligados na `SalaPagina.jsx`. Provas: `t-sala-vtt`, `supabase/prova-mapa-pglite.mjs` e o roteiro `docs/vtt-t32-roteiro.md`.

Entradas antigas que esta entrega fecha: Ligar a mídia na Sala (T-33), Cena acima de 1 MB na Sala (T-31), O que espera tarefa que ainda não existe (T-58), O que o projetor entrega para a tela do jogador (T-55, menos o `levados`), Aparelho de Mestre sem a imagem do mapa (T-55), Dois casos vermelhos na prova do lance (T-56), Ligar a delegação na Sala e Registrar item-delegacao.js no escopo (T-34). A de Entradas órfãs da fila (T-56) fecha pela metade: a fila sai quando a Sala fecha, e as macros ficam de propósito, porque podem ser a única cópia.

### Pedido recebido pelo delegado
**Onde:** `src/nuvem/sala-ui/PainelDaSala.jsx` (as chamadas de `aceitarPedidoRecebido` e `recusarPedidoRecebido`)
**Situação:** o delegado vê o pedido, mas o Aceitar grava com as escritas do cliente comum, sem o controle da delegação. O painel também não tem a ficha e a sessão da criatura delegada.
**Precisa:** passar `{ ...cliente, ...loja.escritas }` (que tem `responderPedido`) quando o alvo é delegado, junto da ficha editável do delegado (T-34).
**Anotado:** 2026-12-22, T-32

### Delegado sem Encerrar Turno e jogador sem o registro da delegação
**Onde:** `src/nuvem/sala-ui/TelaDoJogador.jsx` (`FaixaDaLuta`) e `RegistroDaDelegacao` em `PecasDoMapa.jsx`
**Situação:** o botão Encerrar Meu Turno só vale para o combatente do dono. O registro da delegação aparece só para o Mestre.
**Precisa:** a faixa aceitar o combatente delegado, e o autor dizer se o jogador também vê o registro.
**Anotado:** 2026-12-22, T-32

### As cinco ligações das macros na Sala continuam abertas
**Onde:** a entrada O que a Sala ainda não liga (T-46)
**Situação:** nenhuma das cinco foi ligada nesta entrega. A macro segue só no aparelho que a tem.
**Precisa:** T-47 ligar pelo registro de ações.
**Anotado:** 2026-12-22, T-32

### Terreno Difícil fora da régua do jogador
**Onde:** `medir` em `MapaDoJogador.jsx`
**Situação:** o custo que o jogador vê e manda conta a distância, sem o terreno. O banco não confere o custo contra o terreno.
**Precisa:** mandar as regiões públicas ao medidor, como na mesa local.
**Anotado:** 2026-12-22, T-32

### Levar um jogador para outro piso sem mover o token dele
**Onde:** `levados`, no estado local do projetor
**Situação:** a projeção aceita, e nenhuma tela produz. O jogador vê os pisos onde tem token ou memória.
**Precisa:** o autor dizer se a mesa quer esse botão.
**Anotado:** 2026-12-22, T-32

### Cena e imagem que chegam depois
**Onde:** `subirCena` e `mapaLigado` em `src/nuvem/sala-vtt.js`
**Situação:** a imagem reposta com a Sala aberta só sobe na próxima abertura dela. O mapa desligado no servidor é notado ao abrir, ao voltar para a aba, numa recusa ou em até dois minutos. As Cenas Salvas do co-Mestre mostram só as do aparelho dele.
**Precisa:** ver na etapa V4 se incomoda.
**Anotado:** 2026-12-22, T-32

### Faixa mais clara embaixo do mapa quando a barra some
**Onde:** o desenhista em `encontros/vtt/telas/desenhista-pixi.js` e `desenho-comum.js`
**Situação:** quando a barra de cima desaparece (o jogador se afasta da porta), o mapa cresce uns 45 px e a camada escura não cobre a parte nova até o próximo desenho. Só aparência.
**Precisa:** redesenhar a camada quando a medida muda.
**Anotado:** 2026-12-22, T-32

### Reações na tela do mapa em contas reais
**Onde:** `ReacoesDoJogador.jsx` e o mapa do jogador
**Situação:** os pedidos de reação continuam na Tela do Jogador, fora da área do mapa. A bancada desta entrega não disparou nenhum.
**Precisa:** conferir na etapa V4, com o roteiro.
**Anotado:** 2026-12-22, T-32

### Botão dos Livros por cima dos controles do mapa no celular
**Onde:** o mapa do jogador em 390 px, `MapaDoJogador.jsx` e o botão flutuante dos Livros (2.5.2, não se edita)
**Situação:** o botão roxo cobre os dois últimos botões da coluna de zoom.
**Precisa:** a coluna subir no celular quando o mapa está por cima da Tela do Jogador, sem mexer no botão.
**Anotado:** 2026-12-22, T-32

## VTT, T-49: política de privacidade do mapa (2026-12-22)

O texto das Salas com mapa está em `public/privacidade.html` (seção Salas com mapa, mais os ajustes em Login e sincronização, Salas de jogo online e Armazenamento e exclusão). A metade de privacidade das entradas "Guia da Sala e privacidade" (T-28) e "Lápide no guia da nuvem e na privacidade" (T-63) está escrita. O guia da nuvem segue com a T-50.

### Aprovar o texto antes de publicar
**Onde:** `public/privacidade.html`
**Situação:** o plano (seção 4.7) pede a aprovação do autor e a publicação no mesmo deploy da liberação. O arquivo está só na árvore de trabalho.
**Precisa:** ficar fora de qualquer commit com push antes da aprovação. No dia da liberação (T-52), acertar a data Atualizada em.
**Anotado:** 2026-12-22, T-49

### Rever o texto depois de T-45, T-47 e T-68
**Onde:** parágrafos Extensões, Desenhos, notas, materiais, sinais e caminhos, e No seu aparelho
**Situação:** as três tarefas ainda rodavam. As extensões foram descritas pelo que o banco já faz e pela D-09, sem prova do isolamento.
**Precisa:** conferir o texto contra `sala-extensoes.js`, `sala-notas.js` e a perda de acesso entregues. Se a extensão com código tiver rede ou armazenamento próprio, dizer isso.
**Anotado:** 2026-12-22, T-49

### PERGUNTA: o que fica no servidor depois de recuperar o Encontro
**Onde:** `confirmar_recuperacao` e `sala_interno.varrer` em `supabase/salas.sql`
**Situação:** a seção 4.7 diz que o Encontro fica até o criador recuperar, no máximo 14 dias. O SQL só apaga as imagens na recuperação: o Encontro, as cenas, as posições, as vistas e as fichas dos Mestres ficam os 14 dias inteiros. O texto descreve o SQL.
**Precisa:** o autor escolher entre manter os 14 dias (como está) e apagar na recuperação (muda o `salas.sql` e o texto).
**Anotado:** 2026-12-22, T-49

## VTT, T-36 e T-60: o que a medição deixou (2026-12-22)

### Orçamento de tempo real reprovado
**Onde:** `docs/vtt-t36-medicao.md` e `asserts/medicao/tempo-real.mjs`
**Situação:** pico de 168 mensagens em 1 s (entre 92 e 168 conforme a fila do Registro, aceite 30) e 39.899 na sessão de 3 horas simulada (35.381 por cliente, pico 156; aceite 10.000). No Pro (D-04) cabem cerca de 125 sessões por mês, e o teto de gasto ligado bloqueia o Realtime depois disso.
**Precisa:** o autor decidir entre aceitar o orçamento maior, aplicar os cortes (donos: T-68. Testado só o do `finalizado_em`: 38.095 e pico 164. Os quatro, simulados: 28.629 e pico 140, e os cortes 3 e 4 quebram coisa se feitos sem substituto) ou trocar o desenho do tempo real, e se o teto de gasto fica ligado. Depois, rodar o roteiro do relatório numa Sala de teste.
**Anotado:** 2026-12-22, T-36

### Troca de mapa enche a Sala só com mapa grande e detalhado
**Onde:** `docs/vtt-t60-hospedagem.md`
**Situação:** responde a entrada "Mídia de Sala aberta não tem como sair". Com mapas como os do RP-1 cabem de 19 a 80 trocas. Com mapa denso de 4096 px no Estrito, 4 pisos de cena enchem os 40 MB.
**Precisa:** decisão do autor sobre a saída B (RPC de Mestre que tira a mídia de uma cena da Sala aberta).
**Anotado:** 2026-12-22, T-60

### Blocos do mapa baixados de novo a cada recarga
**Onde:** `src/nuvem/sala-midia.js` (`SEM_CACHE`) e `sala-vtt.js` (cache só em memória)
**Situação:** o plano 4.10 contava com o cache por SHA-256 entre sessões, e ele não existe.
**Precisa:** decisão do autor (guardar no aparelho ou manter). A tabela de hospedagem já conta sem cache.
**Anotado:** 2026-12-22, T-60

### Aceite da T-36 e da T-60 espera o projeto real
**Onde:** roteiros no fim de `docs/vtt-t36-medicao.md` e `docs/vtt-t60-hospedagem.md`
**Situação:** nada foi medido em produção, e o Worker ainda não foi publicado.
**Precisa:** o autor rodar os dois roteiros. Refazer a tabela de mídia com um mapa real detalhado.
**Anotado:** 2026-12-22, T-60

## VTT, T-45: notas e materiais com público (2026-12-22)

Entregue: `src/nuvem/sala-notas.js`, os painéis Lista de Notas e Materiais (`encontros/vtt/telas/`), `sala-ui/usar-notas.js` e `sala-ui/MateriaisNaSala.jsx`. Provas: `t-sala-notas`, `supabase/prova-notas-pglite.mjs` e o roteiro `docs/vtt-t45-roteiro.md`. Sem SQL novo.

### O painel Ferramentas mostra público escolhido como Só o Mestre
**Onde:** `ferramentas/PainelDasFerramentas.jsx` (T-15), a edição da nota
**Situação:** ele só oferece Só o Mestre e Todos. Uma nota para jogadores escolhidos ou a privada de um jogador aparece como Só o Mestre, sem o autor: o Mestre pode escrever nela achando que é dele, e o jogador lê. Tocar na opção troca o público.
**Precisa:** tirar a edição de nota dali, ou usar `EscolhaDePublico` e `publico-da-mesa`.
**Anotado:** 2026-12-22, T-45

### Nota, desenho e material do jogador não voltam da Sala fechada
**Onde:** `sala_desenhos` e `sala_materiais`, contra a recuperação do Encontro
**Situação:** a nota do Mestre e os desenhos dele ficam na cena e voltam. O que o jogador escreveu e os materiais somem com a Sala.
**Precisa:** decisão do autor (somem com a Sala, ou a recuperação os traz para a cena).
**Anotado:** 2026-12-22, T-45

### Espectador que era jogador continua no público
**Onde:** `sala_interno.no_publico` em `supabase/salas.sql`
**Situação:** o público é uma lista de contas e não olha o papel. Quem passou a espectador segue lendo o que foi endereçado a ele.
**Precisa:** decisão do autor. Se for para cortar, é uma condição de papel no banco.
**Anotado:** 2026-12-22, T-45

### O banco não confere os tetos de texto da nota e do material
**Onde:** `gravar_desenho` e `mostrar_material`
**Situação:** o banco limita só o tamanho do JSON (32 KB e 64 KB). Os 120 e 4.000 caracteres são do cliente, que ignora a linha que passa deles.
**Precisa:** repetir os tetos no SQL numa próxima rodada do `salas.sql`, se o autor quiser.
**Anotado:** 2026-12-22, T-45

### Desenho do Mestre feito antes de abrir a Sala não chega ao jogador
**Onde:** `cena.desenhos` e `sala-notas.js`
**Situação:** só o desenho feito com a Sala aberta ganha a linha que o jogador lê. A nota antiga do Mestre chega, porque vai pela vista.
**Precisa:** decidir se a abertura da Sala sobe os desenhos da camada pública, ou se o Mestre os refaz.
**Anotado:** 2026-12-22, T-45

### O botão Fechar da janela tem 24 px
**Onde:** `Dialogo` em `encontros/telas/pecas-encontro.jsx`, usado pela janela do material
**Situação:** é a peça comum do Encontro, abaixo dos 36 px de toque dos painéis.
**Precisa:** o dono da peça aumentar o alvo, que vale para todos os diálogos.
**Anotado:** 2026-12-22, T-45

## VTT, T-47: extensões na Sala (2026-12-22)

Entregue: `src/systems/afty/encontros/vtt/extensoes.js`, `src/nuvem/sala-extensoes.js` e a extensão de referência Luzes e Condições Visuais. Provas: `t-vtt-extensao`, `supabase/prova-extensoes-pglite.mjs` e o roteiro `docs/vtt-t47-roteiro.md`. A decisão D-09 (código isolado) está cumprida: iframe sem a origem do site, Worker, sem rede e sem armazenamento.

### Dano Anulado repetido entre dois Mestres: resposta da T-47
**Onde:** `gravar_operacao` em `supabase/salas.sql`
**Situação:** as extensões não produzem o caso: só o aparelho que gravou o lance despacha. Continua possível numa macro que dois Mestres executem à mão com o mesmo id e fichas divergentes.
**Precisa:** T-68 recusar no `gravar_operacao` a rolagem de um passo que já tem operação, e o contrário.
**Anotado:** 2026-12-22, T-47

### Macro de evento perdida quando o aparelho cai
**Onde:** `aoLance` em `src/nuvem/sala-extensoes.js`
**Situação:** quem executa é o Mestre que gravou o lance. Se o aparelho dele fechar entre o lance e a macro, ninguém executa aquela vez. A escolha evita o dano em dobro, e o preço é um dano a menos.
**Precisa:** o autor dizer se basta (o Mestre dá o dano à mão) ou se outro Mestre deve assumir.
**Anotado:** 2026-12-22, T-47

### Eventos que as extensões ainda não recebem
**Onde:** `eventosParaMacro` em `vtt/extensoes.js`
**Situação:** chegam Fim do Turno, Início do Turno, Nova Rodada e os que o lance trouxer. Token movido, porta e operação aplicada não estão no lance da Sala. Com um só combatente na luta a rodada vira sem turno, e não há Fim do Turno.
**Precisa:** decidir quais entram quando alguma extensão pedir.
**Anotado:** 2026-12-22, T-47

### Extensão que chega inválida não se desliga pela tela
**Onde:** `sala-extensoes.js` e a lista em `ExtensoesNaSala.jsx`
**Situação:** a linha ativa que chega inválida ao aparelho some da lista com aviso, e a tela não consegue desligá-la. O teto de dez já conta só as ativas (T-68).
**Precisa:** uma ação de desligar pela linha, sem depender do pacote.
**Anotado:** 2026-12-22, T-47

### Duas marcas de Queimando no mesmo instante
**Onde:** `marcar` em `src/nuvem/sala-extensoes.js` e `ativar_extensao` em `supabase/salas.sql`
**Situação:** marcar relê a lista e grava o pacote inteiro. Dois Mestres marcando no mesmo segundo podem perder uma das marcas, e marcar no instante em que o outro desativa liga a extensão de novo.
**Precisa:** T-68 conferir a versão da linha no banco, ou uma RPC só das marcas.
**Anotado:** 2026-12-22, T-47

### Tocha num combatente Oculto
**Onde:** `luzesDaVista` em `vtt/projecao.js` (vale para qualquer luz presa) e a lista Tocha em `ExtensoesNaSala.jsx`
**Situação:** o jogador não recebe id nem nome, mas recebe o centro da luz, que é a posição exata do token.
**Precisa:** o autor dizer se a luz acesa num Oculto deve aparecer.
**Anotado:** 2026-12-22, T-47

### Isolamento do código só provado no Chrome
**Onde:** `montarNoIframe` em `vtt/extensoes.js`
**Situação:** as 19 tentativas de fuga foram barradas no Chrome. Firefox e Safari não foram testados.
**Precisa:** conferir na etapa V4, com o passo 6 do `docs/vtt-t47-roteiro.md`.
**Anotado:** 2026-12-22, T-47

### Definição de macro em linhas gravadas antes de 2026-12-22
**Onde:** `sala_fichas` e `sala_operacoes` (e o histórico das sessões)
**Situação:** até o conserto em `vtt/macros.js`, a primeira operação de uma macro do Mestre levava a macro inteira, e o dono do alvo a lia. Os lances novos não levam. O que já foi gravado continua lá, e só existe em Sala testada com `dev_vtt`. O id da macro segue no `operacao_id`, porque o `gravar_operacao` o exige: por isso o id não deve contar segredo.
**Precisa:** antes da liberação (T-52), apagar as Salas de teste, ou limpar `entrada.macro.definicao` das linhas.
**Anotado:** 2026-12-22, T-47

### Marcador de condição sem ícone próprio
**Onde:** `marcasDasExtensoes` em `vtt/extensoes.js`
**Situação:** o marcador sai como texto ao lado do nome do token. O contrato só aceita ícone por imagem enviada (sha256), e a referência não leva imagem. O desenhista corta o texto pela largura do token: "Lobo (Paralisado)" sai "Lobo (Parali...".
**Precisa:** o autor dizer se quer ícones, e de onde vêm.
**Anotado:** 2026-12-22, T-47

## VTT, T-68: a perda de acesso (2026-12-22)

Entregue: a perda na mesma transação em `supabase/salas.sql` (`subir_epocas`) e a limpeza do aparelho em `sala-cliente.js`, `sala-rede.js`, `sala-vtt.js`, `sala-lance.js` e `SalaPagina.jsx`. Provas: `supabase/prova-acesso-pglite.mjs`, com o roteiro de três contas no cabeçalho, e `t-sala-acesso`. Trocar de conta no mesmo aparelho não é perda: cada conta só apaga o que é dela. O mapa explorado de quem só troca de lugar ficou resolvido com `T-68-ligacao.mjs`.

O teto de dez extensões por Sala conta só as ativas, e ao ligar uma nova com dez guardadas sai a desligada há mais tempo, com as marcas dela. Em Orçamento de tempo real reprovado (T-36), o corte do `finalizado_em` está feito, e sobram os outros três.

### Rodar o roteiro da perda de acesso com três contas
**Onde:** o cabeçalho de `supabase/prova-acesso-pglite.mjs`
**Situação:** o `salas.sql` desta entrega foi aplicado em produção antes do site. O PGlite não tem o tempo real, a aba Rede nem o login: esses casos estão no roteiro (passos 5 a 16).
**Precisa:** rodar o roteiro numa Sala de teste, na etapa V4.
**Anotado:** 2026-12-22, T-68

### Quanto do mapa explorado acaba junto com a delegação ou a Visão Compartilhada
**Onde:** `v_direito` em `aplicar_documento` e `esquecer_mapa`, em `supabase/salas.sql`
**Situação:** hoje o jogador esquece tudo, também o que explorou com o próprio personagem: a memória é uma por conta e não diz por quem cada pedaço foi visto.
**Precisa:** o autor escolher: A, como está. B, ninguém esquece (as contas passam de `v_direito` para `v_lugar`). C, esquece só o que viu pelos outros (duas memórias por conta no projetor).
**Anotado:** 2026-12-22, T-68

### Marca perdida e Dano Anulado repetido: por que a T-68 não fez no banco
**Onde:** `marcar` em `sala-extensoes.js`, `gravar_operacao` em `supabase/salas.sql`, `registrarDaAcao` em `sala-encontro.js`
**Situação:** resposta a duas entradas da T-47. A marca perdida pede que o cliente mande a versão que leu: só no banco não há como saber. O Dano Anulado: na Sala a operação só é registrada depois que o lance entrou (`depoisDoLance`). Recusá-la porque outro Mestre gravou Dano Anulado deixaria o dano no Encontro sem linha no Registro e sem Desfazer.
**Precisa:** a T-47 mandar `atualizado_em` da linha em `ativar_extensao` (um parâmetro novo, com padrão nulo). No Dano Anulado, nada, até a macro da Sala gravar o passo antes de aplicar.
**Anotado:** 2026-12-22, T-68

### Intervir não recusa o pedido de operação que já estava na fila
**Onde:** `intervir` em `supabase/salas.sql`
**Situação:** a intervenção recusa os pedidos de movimento do delegado e fecha a vista e a ficha dele. O pedido de Dano ou Cura que ele mandou antes, em nome da criatura, continua na fila, e o Mestre decide. Encerrar a delegação recusa os dois.
**Precisa:** o autor dizer se Intervir deve recusar também. É uma linha.
**Anotado:** 2026-12-22, T-68

### O que ainda sobra para quem saiu ou observa
**Onde:** `salasDeQueSai` em `sala-rede.js`, `useRetratos` em `MapaDoJogador.jsx`, `sala_membros.epoca_vista`, a política de `sala_operacoes`
**Situação:** quatro restos, e só o último aparece na tela. (1) Quem foi removido com o site fechado guarda a cópia da Sala até abrir qualquer Sala de novo. (2) A aba aberta segura na memória as imagens dos retratos que já baixou, até recarregar. (3) Todo membro lê a época dos outros (T-28): na aba Rede dá para ver que o Rui perdeu alguma coisa, nunca o quê. (4) O ex-delegado segue lendo no Registro as rolagens e os pedidos que ele mesmo fez pela criatura, e a trilha de quando a movia: o plano fixa esse público na hora em que a linha nasce. O co-Mestre rebaixado não: o que ele escreveu como Mestre vira só a versão pública.
**Precisa:** nada para a estreia.
**Anotado:** 2026-12-22, T-68

### Leitura vazia da lista de membros conta como remoção
**Onde:** `sala-cliente.js`, o estado removido
**Situação:** uma leitura de `sala_membros` sem erro e sem linha passou a ser definitiva, e apaga a cópia da Sala no aparelho. Se um dia uma falha do banco devolver vazio sem erro, o aparelho apaga sem a pessoa ter saído.
**Precisa:** nada para a estreia. Conferir no roteiro com o projeto real.
**Anotado:** 2026-12-22, T-68

### Dono perde o histórico da delegação quando o personagem sai do Encontro
**Onde:** a política de leitura de `sala_delegacoes` em `supabase/salas.sql`
**Situação:** quem não é Mestre nem delegado só lê a delegação enquanto for o dono do combatente. Retirado o personagem, o dono deixa de ler aquelas linhas. Só o modelo 2.
**Precisa:** o autor dizer se o dono deve continuar lendo depois de retirar.
**Anotado:** 2026-12-22, T-68

### Editar o desenho de um co-Mestre rebaixado apaga o espelho sem recriar
**Onde:** `editarCena` em `src/nuvem/sala-notas.js`
**Situação:** quando o Mestre muda na cena um desenho cuja linha é de quem deixou de ser Mestre, a linha é apagada e não volta, então o jogador deixa de ver aquele desenho.
**Precisa:** recriar a linha em nome de quem editou.
**Anotado:** 2026-12-22, T-45

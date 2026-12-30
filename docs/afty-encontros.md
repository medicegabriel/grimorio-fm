# Encontros do Afty: o modelo unificado

Guia do Encontro novo, que junta a 2.5.2 e o Afty num modelo só e serve de base para a Sala online.
O plano aprovado está em `C:/Projetos/Grimorio/PLANO-APROVADO-ENCONTRO-UNIFICADO-SALA.md`, fora do
repositório, e o andamento por etapa em `PROGRESSO-ENCONTRO-UNIFICADO-SALA.md`, ao lado dele.

O **mapa dos Encontros (VTT)**, feito em dezembro de 2026, vale por padrão no grupo `afty` desde 2026-12-26 e no `site` a partir de 2026-12-30 (`GRUPOS_DO_VTT`), e tem seção própria:
"O mapa (VTT)".

Estado em 2026-11-18: as etapas 1 a 7c estão prontas e esta documentação foi conferida contra o código na 8a. **As telas novas estão ligadas**
nas listas de cada biblioteca (ver "As telas") e a **Sala online** funciona sobre elas (ver "O Encontro na Sala" e "As telas da Sala", e o guia de banco e cliente
em `docs/nuvem-supabase.md`). O cadeado de `/` e `/Player` saiu em 2026-11-18, depois da revisão final (etapa 8b), a pedido do autor: os Encontros
e a Sala estão abertos a todos.

O que ficou de pé do Encontro de antes: `AftyEncontros.jsx`, `AftyEncontro.jsx`, `PainelDeCombatente.jsx` e `usar-encontros-afty.js` não são mais
montados por ninguém (código morto, em `docs/a-fazer.md`). `usar-encontro-afty.js` ainda é importado (`derivarComCache`, `PATCH_SESSOES` nos asserts) e
`afty-encontro.js` guarda as constantes (status, lados, `LOG_MAX`). O gerenciador da 2.5.2 em `src/` (`useEncounterManager`, `useEncounter`)
não é mais usado pelo `App.jsx`.

## Onde mora cada parte

Tudo em `src/systems/afty/encontros/`, ao lado dos módulos antigos, sem tocá-los.

| Arquivo | O que faz |
|---|---|
| `motores/interface.js` | a lista de verbos do adaptador (`VERBOS_DO_MOTOR`), os dados que ele declara e o erro `MotorPendente`. FOLHA, zero imports |
| `motores/afty.js` | o adaptador do Afty, por cima dos verbos de `ficha/ficha-sessao.js` |
| `motores/m252.js` | o adaptador da 2.5.2: os verbos da interface sobre `m252-vital.js` |
| `motores/m252-vital.js` | a conta da 2.5.2, cópia fiel do `CombatantPanel`, do `EncounterTracker` e do `useEncounter`, com a origem de cada trecho anotada. No fim, `espaco252`, que não é porte (ver "O espaço no mapa") |
| `motores/index.js` | `MOTORES`, `motorDe(combatente)`, `espacoDoCombatente(combatente, dados)` |
| `modelo.js` | as constantes, a forma do combatente e do Encontro, criação, saneamento, ordem de turno, `derivarEncontro` |
| `operacoes.js` | a operação tipada, o delta, pedidos, histórico, Desfazer, ações em grupo |
| `redutor.js` | `redutorDoEncontro(mundo, acao)`, o sucessor do `redutorDeEncontro` |
| `listas.js` | as listas de Encontros e os inventários lidos direto da chave |
| `migracao.js` | a leitura do formato antigo e a cópia para a lista do site padrão |
| `pastas.js` | as pastas próprias de cada lista de Encontros |
| `usar-lista-encontros.js`, `usar-encontro.js` | os ganchos das telas (ver "As telas") |
| `telas/`, `encontro-g2.css` | as telas do Encontro novo |

⚠ **Ordem de import.** Todo módulo novo que precisa de motor importa `./motores/index` PRIMEIRO, com
o `/index` escrito: o shim dos asserts só acrescenta `.js`. O `motores/afty.js` entra por
`usar-encontro-afty.js`, que importa `afty-derive.js` antes de tudo. Todos os módulos novos de `encontros/`
(também `pastas.js`, `usar-lista-encontros.js`, `usar-encontro.js` e `motores/m252-vital.js`) estão em
`docs/revisao-automacao/escopo.json` como `INTERFACE`. Os de `src/nuvem/` não entram nesse escopo, que cobre só `src/systems/afty/`.

## O mundo

As funções são puras e trabalham sobre um **mundo**:

```js
mundo = { encontro, sessoes, fichas }
```

- `encontro`: o Encontro no formato novo (abaixo).
- `sessoes`: a sessão de cada PERSONAGEM ligado, pelo `fichaRef.id`. É a mesma sessão da Ficha
  (`fm_ficha_sessao_afty_v1:<id>`), que mora fora do Encontro, e chega pela loja da sessão
  (`ficha/sessao-loja.js`). Na Sala o personagem de um jogador vem da `fonte` do gancho, nunca da loja
  (ver "O Encontro na Sala").
- `fichas`: a ficha de cada personagem ligado, pelo id, lida do inventário (`fichasDoInventario`).

A criatura guarda a instância DENTRO do Encontro (`ficha` mais `sessao` no Afty, `snapshot` mais
`combatState` na 2.5.2). O personagem guarda só a referência.

## O Encontro

```js
{
  id, versao: 2, grupo: "site" | "afty" | "eradeouro" | null,
  nome, pastaId, criadoEm, atualizadoEm,
  status: "planejando" | "ativo" | "finalizado", rodada, ativoId,
  combatentes: [...],
  log: [...],         // o Registro do Encontro, mais nova primeiro, teto LOG_MAX (200)
  pedidos: [...],     // só os pendentes
  config: { aceitarSozinho: false },
  origem?: { chave, id },   // só no Encontro migrado
}
```

`normalizarEncontro` devolve `null` para o que não é `versao: 2`: quem lê o formato antigo é
`migracao.js`. O saneamento tira combatente repetido por id e a segunda cópia LIGADA da mesma ficha
(duas entradas ligadas teriam uma sessão só).

## O combatente

Campos comuns:

```js
{
  id, motor: "afty" | "252" | null, tipo: "personagem" | "criatura" | "marcador",
  nome, iniciativa: { rolagem, mod, total, manual },
  flags: { abatido, foraDaOrdem, lado: "inimigo" | "jogador" | "aliado" },
  visao: "oculta" | "nome" | "barra" | "aberta" | null,
  dono: { conta, papel: "mestre" | "jogador" },
}
```

Por tipo:

| Tipo | Campos próprios | Motor |
|---|---|---|
| personagem ligado | `fichaRef: { chave, id }`, `copiaAntiga?` | `afty` |
| personagem cópia | `criaturaId`, `origem`, `ficha`, `sessao` | `afty` |
| criatura do Afty | `criaturaId`, `origem: { chave, id }`, `ficha`, `sessao` | `afty` |
| criatura da 2.5.2 | `criaturaId`, `origem`, `snapshot`, `combatState` | `252` |
| marcador | nada, ou `vida: { pv, pvMax }` (Sem Ficha com Vida, rework etapa 2) | `null` gravado. Com `vida`, o adaptador de `motores/marcador.js` |

- **`foraDaOrdem`** substitui o `oculto` antigo (quem sai da ordem de turno). O saneamento lê o
  `oculto` como `foraDaOrdem`. Esconder dos jogadores é a `visao`, outra coisa.
- **`visao`** é o que o jogador vê na Sala. Criatura nasce `oculta`. Marcador nasce `oculta` se é
  inimigo, senão `nome`. Personagem é sempre `null` (o jogador vê a própria ficha, e o que ele mostra
  aos colegas é o resumo e o compartilhamento da Sala, não a `visao`). Rótulos em `VISAO_ROTULO`: Oculta, Só Nome, Barra de Vida, Aberta.
- **`dono`**: personagem é do jogador, criatura e marcador são do Mestre. Sem Sala a `conta` é
  `null` e quem decide é o papel.
- Combatente que perdeu o que o define (criatura sem ficha, personagem sem referência nem cópia)
  desce para marcador com o mesmo nome e a mesma iniciativa, em vez de sumir.
- `copiaAntiga: { sessao, nome, guardadaEm }` é a sessão que o personagem tinha como cópia num
  Encontro antigo, guardada só para consulta (ver Migração).

Criação: `criarPersonagem(ficha, { chave, lado, derived, dono })`, `criarCriatura(ficha, { chave,
motor, lado, derived })`, `criarMarcador({ nome, mod, lado })`. A criatura da 2.5.2 chama
`estadoInicial` do motor dela, que respeita o `combatState` que a ficha já traz.

Ordem de turno: joga quem não está `abatido` nem `foraDaOrdem` (`jogaTurno`). `renumerarCopias`
numera só criaturas, agrupadas por motor e origem.

## O adaptador de motor

Cada motor é um objeto com dados e verbos. O Encontro nunca chama `ficha-sessao.js` direto: ele
chama o adaptador, e a 2.5.2 entra pelo mesmo buraco (etapa 4, feita).

Dados:

| Campo | Afty | 2.5.2 |
|---|---|---|
| `motor` | `"afty"` | `"2.5.2"` |
| `campoDoEstado` | `sessao` | `combatState` |
| `campoDoRegistro` | `log` | `combatLog` |
| `porChave` | `pvTempFontes`, `peTempFontes`, `usos`, `combate`, `treinosAtivos`, `contadoresSessao`, `recargas`, `invocacoes` | `peTempSources` |
| `relativos` | `hpAtual`, `peAtual`, `almaAtual`, `pvTempFontes.*`, `peTempFontes.*` | `hpCurrent`, `peCurrent`, `almaAtual`, `guardaInabavalCurrent`, `peTempSources.*` |
| `ignorados` | `log`, `historico`, `atualizadoEm` | `combatLog`, `historico` |

Verbos (`VERBOS_DO_MOTOR`): `estadoInicial`, `normalizarEstado`, `derivar`, `aparar`,
`aplicarDano`, `aplicarCura`, `gastarPe`, `recuperarPe`, `descansar`, `alma`, `perdaDeVida`, `condicao`,
`iniciaCombate`, `encerraCombate`, `retomaCombate`, `iniciaTurno`, `encerraTurno`, `viraRodada`,
`desceDuracoesDe`, `marcarAplicador`, `repassarAplicador`, `resumo`, `limite`, `espacoDe`.
São 24. Os dez do plano estão aí. Oito existem porque o Encontro de hoje já os usa (aparar,
Descansar, Recuperar PE, abrir e fechar o combate) ou porque o Desfazer precisa do máximo
(`limite`). Depois vieram os três da duração por quem aplicou, o `retomaCombate` do Reabrir, o
`espacoDe` do VTT e o `perdaDeVida`.

O adaptador do Afty só embrulha o que já existe: `aplicarCura` com o teto de `derived.hp`, como a
Mesa do Mestre fazia, `recuperarPe` copiado de `aplicarNaMesa`, `encerraTurno` com o fim de turno
das armas, `viraRodada` devolvendo `{ estado, expirou, registro }`, e `resumo` com
`maximosRecursosNaSessao`.

`faltasDoAdaptador(motor)` lista o verbo que falta. O assert exige lista vazia nos três adaptadores.

### O espaço no mapa (VTT, T-06, 2026-12-08)

`espacoDe({ ficha, estado, derivado })` é o contrato C-08 do plano do VTT, e a forma de saída mora em
`vtt/contrato-espaco.js`. É o único verbo que não recebe o estado primeiro, e só lê: `tamanho`,
`metrosOcupados`, `alcanceCorpoM`, `deslocamentoM` (caminhada, voo, escalada), `sentidosM` e `fontes`.
O que o motor não sabe volta `null`, nunca um padrão, e zero só quando o motor diz zero. Quem consome
chama `espacoDoCombatente`, que também atende o marcador sem Vida (`motorDe` devolve `null` para ele).
O mapa usa: o tamanho dos tokens, o alcance e o deslocamento saem daqui.

| Campo | Afty | 2.5.2 | Marcador |
|---|---|---|---|
| Tamanho | `derivado.tamanho` | `core.size` da ficha, sem virar Médio quando falta | Médio |
| Espaço e alcance | `tamanhoEspacoAlcance`, sem bônus de arma ou postura | `stats.espaco`, ou a tabela do Tamanho | 1,5 m |
| Caminhada | `derivado.movimento` | o deslocamento ao vivo, com as condições | `null` |
| Voo | `derivado.voo` (zero é não voar) | Caído é zero, senão a caminhada com Deslocamento Aéreo, senão `null` | `null` |
| Sentidos | só a Percepção às Cegas do Vislumbre Celeste | `null` | `null` |
| Escalada | `null` | `null` | `null` |

Sem `derivado`, o Afty volta tudo `null`. A 2.5.2 ainda responde Tamanho, espaço e alcance pela ficha, e a
caminhada só quando não há estado de combate. O que ficou em aberto está em `docs/a-fazer.md`, "VTT, T-06".

## Toda mudança é uma operação

A operação é JSON puro, do jeito que a Sala grava no banco (etapa 7a) e que a automação vai pedir:

```js
{
  id, versao: 1, tipo, autor: { conta, papel, combatente }, alvo,
  entrada: { valor, rolagem?, ... },     // a intenção, com a rolagem já feita
  delta: [{ caminho, antes, depois, soma? }],
  quando,
  grupo?, registros?, pedido?: { estado, por?, em?, pedidoEm? }, desfaz?,
}
```

- **Tipos** (`TIPO_OPERACAO`): `dano`, `danoMetade`, `cura`, `gastarPe`, `recuperarPe`,
  `descansar`, `alma`, `condicao`, `perdaDeVida` (os tipados), `sessao` (a genérica) e `desfazer`.
  A Perda de Vida (T-46, 2026-12-21, Livro 2.5.2 p.316) tem o verbo `perdaDeVida` em cada motor: sem RD nem
  Resistência, e no Afty pela Perda de Vida do CL1, sem teste de Concentração.
- **`delta`** é a diferença ESTRUTURAL no estado do alvo, só nos caminhos tocados. Cada mudança
  traz o `antes` e o `depois` daquele caminho, e `soma` quando os dois são números. Chave que some
  ou nasce é `AUSENTE` (`{ $ausente: true }`), porque o JSON apaga `undefined`. Listas e objetos
  comuns vão inteiros. Os mapas de `porChave` descem um nível (uma casca por fonte, um uso por
  habilidade). A ordem é a das chaves do estado novo, para o texto gravado não mudar à toa.
- **`registros`** são as entradas novas do `log` da Ficha que o verbo escreveu. Acompanham a
  operação e permanecem no log após o Desfazer. Edições de linhas existentes do Afty entram no delta pelo
  caminho `["log", id]`. Valem nas operações individuais e conjuntas e conservam as linhas de outra aba.
- **A operação genérica** (`tipo: "sessao"`) carrega o delta do que a Ficha G2 embutida muda pelo
  `onSessao`: a intenção traz `passo(sessao) => sessao`, e o delta é medido igual.

**Duas fases.** `prepararOperacao(mundo, intencao, ctx)` roda FORA do redutor, onde existe o
derivado (`ctx.derivados[combatenteId]`): chama o verbo uma vez e mede o delta. Cura, Recuperar PE,
Descansar e Alma recusam sem derivado (`"Ficha sem Cálculo"`). Mudança nenhuma é `"Nada Mudou"`.
`aplicarOperacao(mundo, op)` é um remendo puro, com pré-condição por VALOR: cada caminho precisa
estar com o `antes`, senão nada entra e volta `{ ok: false, conflitos }`. É a conferência do
`PATCH_SESSOES`, agora válida depois do JSON e entre aparelhos. `aplicarOperacoes` é tudo ou nada.

**O dano pela entrada completa da ficha** (T-46, 2026-12-21, decisão do autor). Um `dano` ou `danoMetade` com
`entrada.recebido` (a entrada do `aplicaDanoRecebido` do CL1: `total`, `tipo`, `tr`, `ataqueId`, `acertou`, `durao`,
`ataque`, `removeResistencia` e os outros de `CAMPOS_DO_RECEBIDO`) num alvo do Afty passa pelo `aplicarDanoRecebido` do
motor, com o `opId` da operação: Resistência, Imunidade, RD, Concentração, Fúria, proteção do primeiro acerto, Durão,
Sequência de Ataques (`registraAtaqueRecebido`) e a marca em `uso.ops`. O Dano pela Metade vira `tr` com efeito metade, a
metade antes das defesas, e a operação gravada é `dano` com `entrada.metade`. A operação guarda `entrada.calculo` (bruto,
final e cada etapa) e o `valor` final. Erro da Ficha (Durão Indisponível, por exemplo) volta como erro da operação, e o dano
que a ficha zera sem mudar nada além da marca volta "Dano Anulado", sem operação. O Registro diz "Dano: 10 em Ogro (Bruto
20)." ou "Dano pela Metade: ...".

Toda operação aplicada escreve uma linha no Registro do Encontro (`mensagemDaOperacao`, por
exemplo "Dano: 20 em Lia.") com `operacaoId`.

`operar(mundo, intencao, ctx)` junta as duas fases com a autoridade e devolve `{ mundo, ok,
operacao?, pedido?, pendente?, erro? }`.

**O passo da automação do VTT** (T-40, 2026-12-09). `operarPassoDeAutomacao(mundo, passo, { autor }, ctx)` aplica um
passo da C-19 (`vtt/contrato-automacao.js`) que os itens de `vtt/automacao/` devolvem. Cada operação do
`resultado.operacoes` é uma intenção (`{ tipo, alvo, entrada }`) e passa pelo `operar` de sempre, com a autoridade, o
pedido e o Desfazer. As operações de um passo saem num grupo só, e cada `entrada` leva
`automacao: { chave, origem, motorDoAtacante, motorDoAlvo }` para o Registro. A `sessao` (Buffs em Aliados) só vale no alvo do
Afty e reduz o `aplicarEfeitoEmAliado` da Ficha. Passo sem operação devolve "Nada a Aplicar", e passo Desligado com operação
devolve "Automação Desligada". O retorno é `{ mundo, grupo, resultados, operacoes, pedidos }`. O `aplicarDano` do `m252` lê o
`ignoraRD` da operação (o Raio Negro chega com o máximo) pelo desconto do Ignorar RD do painel, só naquele dano. As regras de
cada item (defesas da ficha da 2.5.2, Raio Negro, dano sem tipo, condições na falha do TR) estão no cabeçalho de
`vtt/automacao/ataque.js`.

## Pedidos

`autoridade(autor, combatente)`:

| Quem | No que é dele | No que não é |
|---|---|---|
| Mestre | direta | direta |
| Jogador | direta | pedido |
| Espectador | recusada | recusada |

O pedido guarda a INTENÇÃO, com a rolagem já feita, e nenhum delta: o delta é medido no ACEITE,
contra o estado daquela hora. `aceitarPedido(mundo, id, quem, ctx)` mantém o id e o `quando` do
pedido e marca `pedido: { estado: "aceito", por, em, pedidoEm }`. `recusarPedido` tira da fila e
anota "Pedido Recusado" no Registro. Responde o Mestre ou o dono do alvo (`podeResponder`).

O Aceitar do Mestre passa por `aceitarOuRecusar`: o pedido que não muda nada sai da fila como recusado, com o motivo no aviso.

**Aceitar Sozinho** é por Encontro (`config.aceitarSozinho`). Ligado, o pedido nasce aceito, por
`AUTOR_SISTEMA` e com `automatico: true`. O pedido de ataque com aviso (Fora de Alcance, Sem Linha de Visão, Cobertura Total)
espera o Mestre mesmo assim (`esperaOMestre`, autor, 2026-12-22). Com alvo de outra conta o aviso não vai, e o pedido leva só
`entrada.esperaMestre`, que o cartão do Mestre mostra como Conferir Ataque.

Pedido com vários alvos não existe (`docs/a-fazer.md`). Hoje a ação em grupo de um jogador vira um pedido
por alvo.

## Histórico

O que OUTRA pessoa fez num combatente fica em `historico`, no estado dele (a sessão da Ficha no
personagem), separado do `log` da Ficha (teto 50). Teto de 500, mais nova primeiro (autor,
2026-11-17). `historico` passa pelos verbos de `ficha-sessao.js` porque eles espalham a sessão, e
não foi acrescentado a `sessaoEmBranco`.

Entra quando `!ehDono(autor, combatente)`. `mesmaPessoa` compara conta com conta quando as duas
existem, senão papel com papel. Conta de um lado só conta como outra pessoa. Sem Sala, valeu
"Personagem por Papel": o Mestre mexendo no personagem entra no histórico do personagem, e o Mestre
mexendo na criatura não entra. Virada de turno e de rodada nunca entram.

O que o Mestre faz no que é dele (a criatura, o marcador com Vida) não entra em histórico nenhum e vai para a **pilha do Mestre**
(`encontro.pilhaDoMestre`, rework etapa 2, ver "Rework visual e de usabilidade"), com o mesmo Desfazer. Cada operação mora num lugar só.

### Limpar Histórico (2026-11-27)

O botão fica em Registro, aba Histórico, na Luta do Mestre, pede confirmação e só aparece com a lista cheia. Ele **não apaga
entrada nenhuma**: a ação `LIMPAR_HISTORICO` (`limparHistorico` em `operacoes.js`) grava em `encontro.historicoLimpo` os ids que
estavam à vista, e `historicoDoEncontro`, que monta a lista e o contador da aba e da coluna recolhida, deixa esses ids de fora.

Por que não apagar: o histórico do personagem ligado é a sessão da ficha, que vale em outros Encontros e no Histórico do jogador
na Sala. `historico` fica fora do delta. Ao gravar sobre uma versão mais nova, `reaplicarSobre` combina as linhas e as marcas
de Desfazer pelo id, preservando as entradas que chegaram por outra aba.

- Rodada, Vez, combatentes, sessões, Registro, pedidos, pilha do Mestre e última virada não mudam.
- O que entra depois aparece normalmente, inclusive o pedido antigo aceito depois da limpeza (a marca é por id, não por hora).
- Desfazer: a entrada segue no dado, então o `prepararDesfazer`, o `ultimaDesfazivel` (ainda sem tela) e o Desfazer do dono na
  Sala continuam achando. O Mestre perde o botão dela, que morava na linha da lista.
- A marca mora no Encontro: vale depois de reabrir a tela, de Encerrar e Reabrir e na cópia por Duplicar (que leva as sessões). A
  Sala não publica o Encontro, então nada muda para os jogadores.
- Teto de 2000 ids (`HISTORICO_LIMPO_MAX`). Ele corta só ids antigos, nunca os que acabaram de sair da lista, e o
  `normalizarEncontro` não corta.
- A mesma ficha em outro Encontro continua mostrando as entradas dela lá.

## Desfazer

O Desfazer é uma operação nova (`{ tipo: "desfazer", desfaz: id }`), nunca uma remoção: o registro
da Sala é só de acréscimo. A entrada original no histórico ganha `desfeita`. Pode desfazer o dono do
alvo ou o Mestre.

Regra do autor (2026-11-17): **relativo nos números**.

- `hpAtual`, `peAtual`, `almaAtual` e as cascas (`pvTempFontes.*`, `peTempFontes.*`) voltam pelo
  delta a partir do valor ATUAL, mesmo com outra mudança no meio, desde que o resultado caiba entre 0
  e o máximo. Exemplo: 120, dano de 30 para 90, dano de 12 para 78, cura de 5 para 83. Desfazer o
  dano de 12 dá 95.
- O máximo de Vida, PE e Alma sai de `motor.limite`, com o derivado do estado já desfeito quando a
  tela passa `ctx.derivar` (desfazer um buff que mudou o máximo), senão o derivado atual. O máximo
  da casca é o valor dela antes da operação.
- Os outros caminhos só voltam se ainda estiverem como a operação deixou.
- Qualquer caminho que não fecha cancela o Desfazer INTEIRO (`"Não Fecha"`) com a lista de
  conflitos e o motivo de cada um: `mudou`, `foraDoLimite` ou `semCalculo`.

Outros erros: `"Sem Permissão"`, `"Operação Ausente"`, `"Já Desfeita"`, `"Não Desfazível"`.

**O Desfazer de uma operação conhecida** (T-46, 2026-12-21). `prepararDesfazerDaOperacao(mundo, original, autor, ctx)`
desfaz uma operação que a tela já tem (do registro de uma macro, das linhas da Sala), sem precisar achá-la no histórico nem na
pilha do Mestre. É o que deixa o Desfazer da execução inteira de uma macro alcançar mais de 50 operações do Mestre (o teto da
pilha). As execuções moram em `encontro.macros` (`vtt/macros-execucoes.js`): a lista das macros, a chave das macros de
evento, o contador do lance local e até 20 execuções com os passos gravados, os parâmetros e as desfeitas. A cópia do
Encontro leva a lista e não as execuções, e o documento da Sala não leva nada disso.

## Ações em grupo

`acaoEmGrupo(mundo, { acao, valor, alvos, autor }, ctx)` faz Dano, Dano pela Metade, Cura, Gastar
PE, Recuperar PE e Descansar (`ACOES_DE_GRUPO`) como UMA operação por alvo, com o mesmo `grupo`.
Os verbos de `aplicarNaMesa` (Mesa do Mestre) foram trazidos para cá por cópia, sem import. A Mesa saiu na etapa 6b (2026-11-17), e o
assert passou a guardar os resultados dos seis como valores literais.

### Descansos do Eclesiastes (P3 do Conjurador, 2026-11-29)

Só a ficha do Eclesiastes (`derived.eclesiastes`) tem Descanso Curto e Descanso Longo. As outras seguem com um descanso, e ignoram o
tipo. Os três lugares do Encontro mostram os dois botões quando há ao menos uma ficha da edição: o **Descansar Todos** (`AftyEncontro`,
`descansarTodos(marionetes, descanso)`), o botão do painel do combatente (`PainelDeCombatente`) e a barra de grupo da Luta do Mestre.
A Ficha G2 embutida tem os dois no cabeçalho dela. A operação leva `entrada.descanso` (`"curto"` ou `"longo"`, e não `tipo`, que é o
verbo), o motor Afty o repassa como `tipo` ao `descansar`, e o Registro escreve "Descanso Curto" ou "Descanso Longo". Sem o campo
vale o Longo. Na seleção misturada, o combatente de fora da edição faz o descanso de sempre. O que cada descanso faz está em
`docs/afty-status.md`, sessão de 2026-11-29.

### O dano com RD no Eclesiastes e o `ignoraRD` (P6 do Conjurador, 2026-11-29)

O dano do Encontro entra **cru** nas fichas Afty, sem abater RD (decisão antiga da Ficha: o tipo do dano não é conhecido). A
exceção é a ficha do Eclesiastes (`derived.eclesiastes`) quando a operação diz o tipo (autor, 2026-11-29, "Com Tipo de Dano").

**A entrada da operação** (`dano` e `danoMetade`), além de `valor`:

| Campo | O que é |
|---|---|
| `tipoDano` | o id do tipo (`queimante`, `ct`). Sem ele, ou fora da edição, o dano entra cru |
| `ignoraRD` | a RD redutível que o golpe ignora (inteiro, 0 sem penetração) |

**A conta** é de `rdDoDanoNoEncontro` (`motores/afty.js`), que o `aplicarDano` do adaptador usa: a RD do alvo contra o tipo
(`derived.defesasDano.porTipo[tipo].rd`), menos a ignorada, sem passar abaixo da **RD Irredutível**. A ficha Afty não tem esse
número: o campo `derived.rdIrredutivel` vale 0 até alguém publicá-lo (autor, 2026-11-29, "Zero por Enquanto"). O Dano pela Metade
corta à metade antes da RD. Imunidade, Resistência, Vulnerabilidade e a RD Específica da criatura seguem com a mesa. A criatura
da 2.5.2 e o Sem Ficha ignoram os dois campos.

**O que a operação guarda.** `prepararOperacao` grava `entrada.rdAbatida` (`{ rd, ignorada, aplicada, final }`), medido naquela
hora (o valor que viesse na intenção é descartado), e o Registro escreve "Dano: 24 em Lia (Bruto 30, RD 6, Ignorada 4)."
`entrada.valor` continua o bruto. Golpe que a RD cobre inteiro volta "Dano Anulado pela RD", sem operação. Operação com tipo em
ficha sem cálculo volta "Ficha sem Cálculo", para não entrar crua calada. Motor que abate RD expõe o verbo opcional `rdDoDano`.

**A barra de grupo** (Luta do Mestre) mostra Tipo, Ignora RD e **Puxar da Rolagem** quando há ficha do Eclesiastes na seleção. O
botão lê a rolagem de dano de Feitiço mais nova do combatente em foco (o recibo `feiticoEcl` do registro) e preenche o Dano, o
Tipo e o Ignora RD. O pulso do Dano Contínuo vem sem tipo, porque a RD vale só para o dano inicial. Os três campos voltam ao vazio
depois de um dano.

**Na Sala**, a frase da operação e a projeção do jogador seguem mostrando `entrada.valor`, o bruto: o SQL não conhece o
`rdAbatida`. A Vida que chega ao jogador é a final.

## Usos em aliados (P2, 2026-11-28)

Na Luta do Mestre, em todas as rotas, a Ficha G2 oferece os outros combatentes Afty do mesmo time com sessão e cálculo válidos.
Jogador e Aliado formam um time. Inimigo forma outro. A aba Ações oferece a escolha nas curas com alvo, e os itens da Ficha
recebem a mesma lista para Intervenção, Incitar Vigor, Sintonização Vital, Cura com Alvo, Cura em Grupo, Conceder Outra Chance
e Mobilidade Avançada. Cura em Grupo também oferece a própria origem. Os usos contra inimigos continuam sem seleção no Encontro novo.
`PainelOrigens`, `Provocar` e `PainelSobProvocacao` continuam montados só no caminho clássico.

`comAlvo` e `comGrupo` leem o mundo atual, conferem os destinatários e chamam `operarComAlvo` e `operarComGrupo` com autoridade direta.
Entregam à Ficha `aplicado`, `erro` e `janelaReacao`, além dos dados do uso bem-sucedido, como o custo. Um conflito cancela o lote.
Cada sessão tocada tem sua operação `sessao` e pode receber só registro. Um clique em Desfazer reverte as mudanças de todas as sessões
do uso ou informa o conflito e mantém o lote inteiro. A operação do destinatário grava `entrada.aplicadorId` com a origem. A Sala usa
esse id junto do alvo para aplicar as permissões do Registro, inclusive quando o Mestre aplica de uma criatura Oculta.

### Contrato do efeito para P4 e P5

Um uso serializável devolve `efeitosAlvo` como lista de efeitos em ordem. Cura em Grupo devolve um mapa de id de destinatário para
lista. O caminho direto aplica a mesma lista e entrega `sessaoAlvo` ou `sessoesAlvo` para gravar. A etapa que apenas seleciona e rola
uma cura de Medicina entrega uma lista vazia até a conclusão.

| `tipo` | Campos e aplicação |
|---|---|
| `buff` | `instancia` com `id`, `origemNome`, `beneficios: [{ canal, valor, alvo?, quando?, rodadas? }]`, `aplicadoPor?`, `rodadas?` e `terminaNoDescanso?`. O motor recebe um efeito com as linhas da instância. |
| `pvTemporario`, `peTemporario` | `fonte` e `valor`. O maior saldo da mesma fonte fica em `pvTempFontes` ou `peTempFontes`. O saldo fica até ser gasto, mesmo depois que o `buff` do mesmo uso é encerrado ou vence (autor, 2026-11-28, "Fica até gastar", visto com a Inspiração do Suporte do Eclesiastes). Só a reserva do Pacote para Aliados, com a fonte `Pacote · …`, sai junto com a instância. |
| `cura` | `valor` já calculado, `externa?` e `reversa?`. O motor aplica o teto e as regras vitais atuais do receptor. |
| `condicao` | `removerId` seleciona a instância da condição. |
| `registro` | `linha` com `id` e `ts` definidos pelo uso. A linha entra no log. |

`aplicarEfeitoEmAliado(sessaoAlvo, derivedAlvo, efeito, ctx)` devolve a sessão resultante. `aplicarEfeitosEmAliado` percorre a lista em ordem.
`ctx` pode trazer `aplicadorId` e `turnoEmCurso` para marcar a duração do buff. Permissão, alcance, pré-condições, custo e aplicação única
do uso inteiro pertencem ao chamador. `soDireto: true` sinaliza dependência da sessão viva do destinatário. Vale para Conceder Outra Chance,
Incitar Vigor, Mobilidade Avançada e o Comando Inumaki no caminho de Origens. Os pedidos entre contas e a cobrança no aceite ficam para a P4.

## O redutor

`redutorDoEncontro(mundo, acao)` devolve o mundo novo. Ações (`ACOES_DO_REDUTOR`):

- Montagem: `RENOMEAR`, `ADICIONAR { combatente, sessao?, iniciativa? }`, `REMOVER`,
  `DEFINIR_INICIATIVA`, `DEFINIR_MOD`, `ROLAR_UMA { rolagem }`, `ROLAR_TODAS { rolagens }`,
  `DEFINIR_LADO`, `DEFINIR_FLAG` (`abatido`, `foraDaOrdem`, e `oculto` lido como `foraDaOrdem`),
  `DEFINIR_VISAO` (ignorado no personagem), `DEFINIR_DONO`, `CONFIGURAR` (só as chaves de
  `CONFIG_PADRAO`).
- Operações: `OPERACAO`, `OPERACOES`, `RESOLVER_PEDIDO`, `RECUSAR_PEDIDO`.
- Fundamentos: `REGISTRAR_FUNDAMENTO_PERDIDO`, `RESULTADO_FUNDAMENTOS_BIBLIOTECA`.
- Lista do Histórico: `LIMPAR_HISTORICO` (ver "Limpar Histórico").
- Luta: `COMECAR { rolagens? }`, `PROXIMO_TURNO`, `NOVA_RODADA`, `VOLTAR_TURNO`, `ENCERRAR`, `REABRIR`, `LEVANTAR_TODOS`,
  `REGISTRAR`.

As ações do mapa são outra lista, `ACOES_DO_VTT`, sem nome em comum com esta (ver "O mapa (VTT)").

O fluxo de turno é o do redutor antigo, verbo por verbo, agora pelo adaptador. O personagem ligado
recebe a sessão do mapa na vista e devolve ao mapa no fim. O assert roda a mesma luta nos dois
redutores e compara as sessões e as mensagens. A rolagem chega pronta na ação (`rolagem`, `rolagens`), e sem ela o d20 rola no
redutor (`ROLAR_UMA`, `ROLAR_TODAS` e as vazias do `COMECAR`).

A criatura da 2.5.2 passa pelo mesmo fluxo, com o terceiro argumento do verbo de turno (ver "O motor da 2.5.2").

## Listas e bibliotecas de Encontros

| Lista | Rotas | Chave | Inventário |
|---|---|---|---|
| `site` | `/Criatura` e `/Jogador` | `afty_encontros_site_v1` | `fm_creatures_v1`, `fm_creatures_player_v1` |
| `afty` | `/Afty` | `afty_encontros_v1` | `fm_creatures_afty_v1`, `fm_creatures_player_v1` |
| `eradeouro` | `/EraDeOuro` | `afty_encontros_eradeouro_v1` | `fm_creatures_eradeouro_v1` |
| `eclesiastes` | `/Eclesiastes` | `afty_encontros_eclesiastes_v1` | `fm_creatures_eclesiastes_v1` |

`grupoDaRota(rotaId)` escolhe a lista. Todas têm prefixo `afty_` e vão para a nuvem pessoal.

Links antigos de `/`, `/Encontros` e `/Player` abrem os endereços públicos atuais. Em Eclesiastes é possível abrir a lista em
`/Eclesiastes/Encontros` e um Encontro em `/Eclesiastes/Encontros/<id>`. A pilha de navegação também grava o endereço dessas
telas. Na Era de Ouro a navegação dentro do app conserva o endereço de instalação.

A lista e o detalhe públicos usam o menu lateral da Central de Jogo. Início abre a Home, Criatura e Jogador abrem as bibliotecas correspondentes, e Encontros e Salas leva à aba única no contexto da biblioteca atual. Dentro de um encontro, a trilha da biblioteca abre diretamente a biblioteca e a trilha de Encontros volta à lista, inclusive quando o detalhe foi aberto por link. Em desktop de largura média, a lateral usa ícones enquanto a luta está ativa para reservar espaço à mesa.

⚠ **A fronteira é a chave do inventário**, não o `mesa` da ficha (o import da Guilda não carimba
`mesa`). `classificarNaChave(ficha, chave)`:

- `fm_creatures_v1` aceita só ficha da 2.5.2 (sem marca do Afty): criatura do motor `252`.
- As outras aceitam só marca do Afty ou do Player. Player é personagem e entra LIGADO. Afty é
  criatura e entra como cópia.
- Ficha sem `rulesVersion` recebe o sistema da chave, só na memória, nas bibliotecas anteriores a Eclesiastes.
- Eclesiastes exige `edicaoDeRegras: "eclesiastes"`, tipo explícito em `rulesVersion` e ausência da marca de mesa da Guilda. As outras bibliotecas recusam fichas dessa edição.

⚠ **O inventário é lido direto da chave** (`lerInventario`), nunca pelo `useCreatureStorage`, que
carimba e regrava. A leitura é memorizada pelo texto gravado: o mesmo texto devolve os mesmos
objetos, e é isso que deixa o cache do derive (pela identidade da ficha) funcionar.

⚠ **`gravarLista` recusa `afty_encontros_v1` e `afty_encontros_eradeouro_v1`** (`"Chave com Tela
Antiga"`) sem a opção `telaAntigaDesligada`: o `normalizarEncontro` antigo leria um personagem
ligado como marcador. Desde a 6a quem grava nelas (`usar-lista-encontros.js` e `sala-fechamento.js`)
passa a opção como `true`. `CHAVES_COM_TELA_ANTIGA` e a opção ficam até o código morto do Encontro de
antes sair (`docs/a-fazer.md`).

### A chave do VTT do Encontro (T-04, 2026-12-09)

A posição dos tokens e a configuração da mesa (contrato C-01, `vtt/contrato-chave.js`) moram em `afty_vtt_v1:<encontroId>`,
FORA da lista. Nenhum caminho da lista (redutor, migração, Duplicar, Finalizado, importação) toca nela, e a lista não cresce
com o VTT. Ao contrário das listas, esta chave não vai para a nuvem pessoal pela sincronia genérica: só pela RPC do VTT
(`gravar_chave_vtt`, contrato C-22), pelo caminho de `nuvem-sync.js`. O gancho não importa `src/nuvem/`.

- **Quem grava:** só `gravarVttDoEncontro` (`usar-encontro.js`). Ele lê o texto de agora no armazém, aplica o passo e grava no
  mesmo passo, como a lista faz com o Encontro: duas abas que mexem em tokens diferentes ficam as duas. A tela chega nele por
  `acoes.vtt((chave, { encontro }) => proximaChave)`. Devolver a mesma chave não grava. Nada é regravado ao abrir.
- **O que o gancho devolve:** `vtt: { ativo, chave, futura, ilegivel, tokens, bandeja }`. Token de combatente que saiu é ignorado
  na leitura e sai na próxima gravação. Combatente sem token vai para a bandeja. Remover não grava a chave.
- **Versão e remoção:** todo token que muda sobe a `versao` (a do passo é ignorada). Todo token que some deixa
  `removidos[combatenteId] = { versao, em }`, com a versão uma acima da dele, até 500 remoções. Cópia igual ou anterior não volta
  na leitura, e só uma recolocação, que nasce com a versão seguinte, restaura o token.
- **Recusas sem gravar:** chave de versão mais nova (Mapa de Versão Mais Nova), texto que não é chave (Mapa Ilegível) e chave acima
  de 200.000 caracteres (Mapa no Limite). O aviso vai para o `aviso` da tela.
- **Atrás de `vttLigado`:** com o mapa desligado no grupo, nada lê, grava ou apaga. Na Sala, a opção `fonteVtt` (`ler`, `ouvir`,
  `gravar(passo, { encontro })`) troca o armazém pelo servidor, e sem ela o VTT fica desligado.
- **Apagar:** `apagarVttDoEncontro(id)` vai pela ponte `globalThis.__fmNuvemVtt` (lápide na nuvem) e, sem ela, só tira a chave do
  aparelho. O Finalizado e a recuperação da Sala gravam a chave pronta por `gravarVttDoEncontro(id, () => chave)`, sem podar órfão.

O que ficou em aberto está em `docs/a-fazer.md`, "VTT, T-04".

### O ataque no mapa (VTT, T-38, T-41 e T-42, 2026-12-21)

Com o mapa ligado, o Mestre ataca pelo item Atacar do menu do token (`vtt/menu/item-atacar.js`), que abre
`vtt/telas/AtaqueNoMapa.jsx`. A tela só desenha: as contas são dos itens de `vtt/automacao/`, juntados pela ponte
`ataque-no-mapa.js` (as telas do VTT não importam o modelo nem os motores, assert `t-vtt-telas`).

- **O que o mapa diz:** distância, Fora de Alcance e Sem Linha de Visão (`alcance.js`, paredes e portas), Cobertura, Camuflagem e
  Flanqueado sugeridos (`cobertura.js`, editáveis antes de rolar) e a desvantagem por distância (p.306). Cobertura Total em alvo
  único bloqueia o Rolar (p.294).
- **O uso:** a linha da Ficha do Afty (`usoDaLinhaAfty`) ou a Ação da 2.5.2 (`usoDaAcao252`). A mesa pode dizer Acertou ou Errou,
  e aí o d20 não é rolado e o item de ataque fica Manual.
- **Os itens:** cada passo sai pelo modo da mesa (ressalvas em "O mapa (VTT)"). Automático aplica na hora por `acoes.automacao(passo)`
  (`operarPassoDeAutomacao`), Sugerir mostra Aplicar, Desligado fica com a mesa. O Registro ganha uma linha com as rolagens.
- **Reações:** o movimento passa pelo item Reações (`passoDasReacoes`, com quem já gastou a reação lido da Ficha). Os pedidos
  ficam numa fila da tela (não em `encontro.pedidos`): Sugerir mostra Enviar e Dispensar, depois Aceitar e Dispensar. O aceite
  gasta a reação na Ficha do Afty e abre o golpe medido do ponto de saída, só com usos corpo a corpo. Na Sala modelo 2 o
  pedido vai ao controlador (`src/nuvem/sala-reacoes.js`) e o jogador responde pela tela
  `sala-ui/ReacoesDoJogador.jsx`, com o mapa ligado.
- **O jogador** (2026-12-22, `src/nuvem/sala-ataque.js`): ataca pelo menu do alvo, rola na própria ficha e manda o pedido de Dano. Para
  ele Fora de Alcance, Sem Linha de Visão e Cobertura Total só avisam (seção 2.9 e DR-06 do plano), e o aviso vai no pedido
  (`avisosDoPedido`) para o Mestre confirmar. Com alvo de outro jogador o pedido vai sem o aviso, que contaria a posição do atacante.

## O mapa (VTT)

Mapa com tokens dentro do Encontro, em `src/systems/afty/encontros/vtt/`. Tudo atrás de
`vttLigado(armazem, grupo)` (`rota-encontros.js`, T-52): os grupos `afty` e `site` ligam sozinhos, e os outros só com a chave de aparelho
`localStorage.dev_vtt`. O grupo é o da lista ou o da Sala, e sem ele vale o da página (na Sala, `definirGrupoDaPagina`). Um
Encontro com mapa aberto em outro grupo não toca na chave nem na cena. Uso novo de `vttLigado` precisa entrar na contagem do
assert `t-vtt-liberacao`. O sistema continua vindo da ficha, e nada do
mapa entra em `config` nem no combatente. Os contratos entre as partes são os `contrato-*.js`.

| Pasta ou arquivo | O que tem |
|---|---|
| `telas/` | a porta (`MapaDoEncontro.jsx`), a moldura (`MolduraDoMapa.jsx`, com `ilhas.jsx`, `arranjo.js` e `usar-ilhas.js`), os dois desenhistas (Canvas 2D e PixiJS), gestos, câmera e os painéis |
| `ferramentas/` | Medir, Área (gabaritos), Desenhar, Ping, o Prender no Mapa das notas, Paredes, Luzes, Névoa, camadas, a visão e o Revelar ao Ser Visto |
| `automacao/` | alcance e linha de visão, área em vários alvos, ataque, cobertura e flanco, reações, com o catálogo e os modos |
| `menu/` | o menu do token e os itens de fora (Atacar, delegação) |
| `importar/`, `exportar/`, `pacote.js` | UVTT, Foundry do Dungeon Alchemist, imagem com calibração manual, os tetos (`limites.js`), a volta para UVTT e o pacote `.grimorio-cena` |
| `cena-loja.js`, `midia.js` | a cena (`afty_cena_v1:<id>`), a biblioteca de cenas e o depósito das imagens (IndexedDB `grimorio_midia_v1`) |
| `tokens.js`, `movimento.js`, `grade.js`, `paredes.js`, `pisos.js`, `projecao.js`, `visao-worker*.js` | as contas puras: token, movimento, medida, paredes, pisos, a vista de cada participante e a visão |
| `macros.js`, `macros-execucoes.js`, `extensoes.js` | macros, a retomada delas e as extensões (dado declarativo, e código de terceiro isolado) |

- **Cena e chave.** A posição dos tokens mora na chave do VTT do Encontro (acima). A cena (paredes, portas, luzes, regiões,
  névoa, desenhos, notas e os pisos) mora em `afty_cena_v1:<id>` e várias lutas podem abrir a mesma. No cabeçalho, o Mestre
  tem Criar Cena, Importar Mapa (desligado no toque), Mapa e Cenas Salvas, onde fica o Exportar UVTT. Com o mapa aberto,
  Importar Mapa e Cenas Salvas ficam no trilho.
- **Ações e movimento.** `ACOES_DO_VTT` (`redutor.js`) mexe só na chave: `acoes.vtt(passoDoVtt(acao))`. O movimento tem Desfazer
  próprio pela trilha. Voltar Turno e Desfazer do Encontro não movem token.
- **Visão.** O polígono de visão, a luz, a névoa manual e a memória explorada são calculados num Worker (`visao-worker.js`). A
  Prévia de Jogador roda a mesma projeção que a Sala usa.
- **O que ainda não faz.** Esconder uma camada no painel Ferramentas só guarda a escolha, o desenho não muda. O pacote
  `.grimorio-cena` tem tela para importar, não para exportar.
- **Automação.** Os itens têm o modo da mesa (Automático, Sugerir ou Desligado). No ataque com arma de Afty para Afty o dano é
  sempre confirmado pela Ficha (decisão do autor). O tipo do dano entre as edições é traduzido sempre e não é item. A condição
  que entra pela falha no TR leva quem atacou, e a duração desce no fim do turno dele. Os itens não são chamados um a um: a tela
  importa `automacao/itens.js`, e o mesmo padrão de carregador vale para `ferramentas/itens.js`, `telas/paineis.js` e
  `menu/itens.js`.
- **Na Sala** (modelo 2): o Encontro passa a morar no banco e todo Mestre conduz. Um aparelho de Mestre é o projetor, que
  calcula o que cada jogador vê, no modo de imagem Padrão ou Estrito. Há delegação de combatente, notas e materiais,
  extensões, macros e reações. O banco, o cliente, a mídia e os interruptores estão em `docs/nuvem-supabase.md`.
- **O que não passou.** O orçamento de tempo real (T-36) reprovou, e o Worker da mídia ainda não foi publicado (os dois no
  guia da nuvem). O que ficou aberto está em `docs/a-fazer.md`, nas seções "VTT".

### A moldura do mapa (revisão visual, 2026-12-24 e 2026-12-25)

O mapa ocupa a área toda e a interface fica em ilhas por cima dele (norma D-109). É o padrão desde 2026-12-25, com o mapa ainda
atrás de `dev_vtt`. A chave de aparelho `afty_mapa_moldura_aparelho_v1` em `fixa` traz de volta as barras em volta do mapa, por
Configurações, Avançadas, Moldura. Sem a chave, ou com valor estranho, vale a `flutuante`. `dev_moldura_encontros` é outra
coisa: repinta as telas dos Encontros e não muda o mapa.

O tamanho que conta é o da moldura, e as contas são todas de `telas/arranjo.js`:

| Tamanho | O que muda |
|---|---|
| ilhas | 640 de largura por 560 de altura, ou mais |
| celular | abaixo de um dos dois: barra fixa e uma folha só. Com pouca altura e mais largo do que alto, é o deitado |
| painel | ao lado a partir de 900 de largura, embaixo antes disso |
| turno e trilho inteiros | 1360 de largura e 660 de altura. Antes disso, o que é raro vai para o Mais |

- **Mestre, em ilhas.** Cena e Sala em cima, ferramentas no trilho à esquerda, turno embaixo no meio, câmera embaixo à direita
  e os painéis (Ordem, Ficha, Registro, Prévia de Jogador, Notas, Materiais, Ferramentas e Configurações) numa
  coluna de ícones à direita. As opções de Desenhar, Área, Névoa, Paredes e Luzes abrem num cartão ao lado da ferramenta, sem
  fechar o painel. O painel Ferramentas ficou só com as Camadas.
- **Opções da ferramenta** (autor, 2026-12-25). `OpcoesDaFerramenta.jsx`, declarado em `painel.js` com `ferramentas` e
  `soNoCartao`: cartão nas ilhas, folha no celular (abre ao escolher a ferramenta e volta pelo botão Opções) e, na moldura fixa,
  dentro do painel Ferramentas. Os avisos da ferramenta aparecem junto dos outros avisos do mapa.
- **Desenhar** (autor, 2026-12-25). Selecionar é um modo ao lado das formas, para todos os papéis que desenham. Clicar seleciona,
  com folga de 12 px no mouse e 22 no toque, Shift ou Ctrl soma, arrastar move, uma cor troca a do selecionado, e Delete,
  Backspace ou o botão Apagar tiram. O contorno do selecionado é claro (D-107). Quem joga só alcança o que é dele, e o Mestre
  alcança tudo. Desfazer e Ctrl+Z voltam o que foi feito desde que a ferramenta ligou, até 50 passos. Na Sala, o desenho de outra
  pessoa que o Mestre apaga e desfaz volta em nome do Mestre, porque o banco grava o autor pela conta. As peças de seleção
  (`marcas.js`) são as mesmas da Área.
- **Medir** (autor, 2026-12-25). Apertar, arrastar e soltar: linha clara com base escura do centro do token ou da casa até o
  centro da casa do cursor, bolinha em cada ponta, e a distância junto do cursor ou acima do dedo, do mesmo tamanho em qualquer
  zoom. Soltar apaga. Soltar com Shift guarda um ponto de passagem. A do arrasto de token é só da tela de
  quem arrasta.
- **Área** (autor, 2026-12-25). Cone, Linha, Esfera, Cilindro e Quadrado são botões iguais, com o tamanho em metros ao lado. O
  tamanho manda, e a mira só escolhe a direção ou o lugar. Cone e Linha saem do token selecionado ou, sem ele, do token ou da casa
  do primeiro clique, e giram com o eixo no cursor até o clique que confirma. Shift trava em passos de 15 graus. Os outros tipos
  seguem o cursor e um clique coloca. Apertar, arrastar e soltar faz tudo de uma vez, e é o jeito do dedo. A colocada fica
  selecionada: arrastar move, a alça da ponta gira, e Delete, Esc ou Apagar tiram. É uma por vez, só na tela de quem a fez, e
  some ao trocar de ferramenta. Os alvos são recalculados ao confirmar e ao soltar um ajuste, e a janela Alvos do Gabarito só
  abre com algum alvo dentro. O Quadrado mede pelo lado, por decisão do autor: 9 m são 6 por 6 quadrados. O Livro não diz como medir.
- **Régua e Área ao vivo na Sala** (autor, 2026-12-25). Enquanto alguém mede ou mira, os outros veem em azul ou na cor da Área, com o nome
  de quem mede (`sala-medidas.js`, `transmitir.js`, `ao-vivo.js`). Vai do aparelho de quem mede aos Mestres, e o do Mestre que calcula a
  visão repassa a cada conta só o que ela vê por inteiro: todos os trechos da régua, ou todos os quadrados da Área. Saindo ou apontando
  para um token que a conta não recebe, a medida se cala para ela até o gesto acabar. A do Mestre fica escondida até ele ligar
  **Mostrar à Sala**, no cartão da ferramenta e, na Régua do celular, embaixo do mapa. O botão desliga ao largar a ferramenta. São até 5
  envios por segundo, sem gravar no banco, e quem cai some da tela dos outros em 4 s. A Área já colocada continua só de quem a fez.
- **Jogador e espectador.** Uma barra só em cima, com o mapa na página inteira. Quem joga vê o próprio PV e PE no canto, a
  ilha de Piso e o botão nas portas ao alcance que o personagem vê (`BotoesDasPortas.jsx`, `lugar-das-portas.js`). O espectador não tem os números nem as portas.
  Dois avisos dizem por que a visão não anda: **Vista Pausada Sem Mestre**, pela presença, e **Visão Parada**, com Mestre na Sala e nenhum
  aparelho calculando (`sala-visao.js`). O segundo vem de `vista_em_dia`, que só responde sim ou não: o mandato do projetor vencido há mais de
  20 s, em duas perguntas seguidas. Aba de Mestre escondida renova o mandato e não avisa. Banco sem a função fica como antes. Se o mandato
  segue vivo e só a conta falha, quem vê o aviso é o Mestre.
- **Celular.** Barra fixa com quatro itens: Mover, Medir, Ordem (no Mestre) ou Ping, e Mais. O resto fica na folha do Mais, em
  Ferramentas, Luta e Painéis. O turno do Mestre fica logo acima da barra. Paredes, Luzes, Névoa e Importar Mapa não aparecem
  no toque, também no tablet.
- **Câmera.** Só anda se o token da vez não estiver à vista, e desconta o que as ilhas cobrem (`folgaDasIlhas`).
- **Token** (autor, 2026-12-25). Sem aro e sem cor de lado. A vez é só a seta em cima e o nome embaixo, um pouco maior, e o
  selecionado leva um contorno claro e fino (D-107 e D-108). Escondido e Oculto têm meia opacidade e um tracejado claro na beira,
  Abatido fica cinza com um X, e Delegado e Intervenção aparecem no nome. Nome e Vida têm o mesmo tamanho na tela em qualquer zoom
  (`medidas-do-token.js`), e a arte com moldura própria aparece inteira (`retrato-do-token.js`). O token que a pessoa controla
  (`proprio`) passa por cima da névoa que o cobriria, na tela dela e na Prévia de Jogador. O dos outros nunca passa.
- **Teclado** (autor, 2026-12-25). Setinhas e WASD (pelo lugar da tecla) movem o token selecionado, uma casa por vez, com o
  foco no mapa ou na lista de tokens dele, e clicar no token já põe o foco. É o arrasto feito pela tecla
  (`andar-no-teclado.js`): segurar anda na prévia e grava um trecho reto ao soltar, com um pedido e um Desfazer. Gravar a cada
  casa gastaria os envios de imagem do dia da conta do Mestre. O que não foi gravado é só desenho: se o token muda de lugar,
  de piso ou de mão no meio, ou a vez dele passa, ele volta ao último lugar gravado. O trecho para na borda do mapa e na
  parede ou porta fechada que a vista de quem joga tem, e quem recusa é o banco. O Mestre atravessa parede, como no arrasto.
  Com vários selecionados anda um só, o último que a pessoa pode mover, porque o arrasto também é de um. Sem nenhum, as teclas
  movem a câmera. Diagonal não há.
- **Ping** (autor, 2026-12-25). Além da ferramenta e do toque longo no vazio, o clique do scroll do mouse faz o ping no ponto, em
  cima de token ou do chão e com qualquer ferramenta, para o Mestre, quem joga e quem assiste. Arrastar com o scroll move o mapa.
- **Notas** (autor, 2026-12-25). Uma entrada só, o painel Notas. A nota nasce solta, escrita na lista, com título, texto e público.
  Prender no Mapa pede um toque e a transforma em alfinete no piso à vista, e Soltar do Mapa a devolve à lista. Mudar o alfinete de
  lugar é soltar e prender de novo. Clicar no alfinete abre a nota, e Ver no Mapa leva a câmera até ele. Solta é a nota sem `x` e
  sem `y` (`notaSolta`, `contrato-cena.js`): vale em todo piso e não vira alfinete. As antigas continuam presas, sem migração. A
  solta do Mestre chega a quem está no público dela em qualquer piso que ele receba, sem depender de visão, e a Só o Mestre não sai
  da cena dele. As soltas compartilhadas somam até 64 KB (`bytesDasSoltas`), para não estourar o teto da área de uma conta. A de
  jogador chega ao público dela na mesma cena, em qualquer piso (`na_cena`, no banco), e a linha guarda sempre o primeiro piso da
  cena, para não contar onde o autor está. Presa, ela volta a pedir área no piso, para gravar e para ler.
- **Alvo do Mestre** (autor, 2026-12-25). Marcar Como Alvo no menu do token marca e desmarca, na Sala e fora dela, em quatro riscos
  em volta do token (D-110) e num aviso com Atacar, neutro e com o ícone de mira, igual ao de quem joga. O ataque aberto pelo menu ou pelo aviso começa nesse alvo, e pelo aviso ataca
  quem está na vez, ou o outro selecionado. A marca é só da tela do Mestre, como a de quem joga: não é gravada nem vai à Sala, e
  outro Mestre não a vê. Some na Prévia de Jogador, no Finalizado e com o token fora do piso à vista. Marcador não é alvo. Dono
  continua fora do menu do Mestre, por decisão do autor. A marca do Mestre fica depois do ataque, até ele desmarcar (autor,
  2026-12-25). A de quem joga sai ao enviar o ataque.
- **Livros.** O botão flutuante some com o mapa aberto (`data-mapa-aberto`), e os livros abrem pelo trilho ou pelo Mais.
- **Só a porta que ele vê** (autor, 2026-12-25). O botão pede a porta a até uma casa do token, um pedaço dela na área à vista e o
  caminho até o token sem parede nem porta fechada (`olharDasPortas`, `src/nuvem/sala-vtt.js`). Com vários olhos na mesma conta
  (delegado, Visão Compartilhada) vale o do token que vai abrir. No escuro, sem luz nem sentido, a porta não tem botão. Quem fecha
  a porta por onde vinha a luz, ou com o token em cima dela, fica com o botão enquanto não sai do lugar, e ele segue a resposta do
  banco (`comMinhasPortas`). É regra de tela: `abrir_porta` confere só a distância.
- **Porta depois da luta.** Com o Encontro Finalizado o Botão na Porta continua (autor, 2026-12-25).

### A gaveta de baixo e o soltar arquivo (2026-12-28)

Só do Mestre. No computador é uma faixa acima da ilha do turno (o autor escolheu esse lugar), e no celular uma ilha que abre a folha
Mapas e Tokens. A conta pura é `vtt/gaveta.js`, o que ela faz no Encontro é `telas/usar-gaveta.jsx`, e as peças são
`vtt/telas/GavetaDoMapa.jsx`, `pecas-da-gaveta.jsx`, `CalibrarMapa.jsx` e `soltar.js`. Assert `t-vtt-gaveta`.

- **Onde a imagem mora:** só neste aparelho (decisão do autor). É o campo `gaveta: { tipo, nome, em }` do registro no depósito
  (`vtt/midia.js`), sem chave nova no armazém e sem nada na nuvem. Mapa não entra nela: cada mapa já é uma Cena Salva. Tirar da
  gaveta não apaga a imagem, e `recolher` preserva a que está nela.
- **Soltar arquivo:** imagem com cena aberta pergunta Mapa ou Token no ponto. Mapa abre a calibração (marcar uma casa, ou Usar Sem
  Grade) e depois Cena Nova ou Trocar a Imagem Deste Piso. Várias imagens vão para a gaveta. Arquivo de mapa vai para o Importar Mapa.
  A janela inteira segura o arquivo solto, senão o navegador abriria a imagem no lugar do site.
- **A primeira marca** (2026-12-29, `marcaInicial`): o tamanho em casas do nome do arquivo, senão a célula comum que divide os dois
  lados e dá de 15 a 40 casas, senão 30 casas no lado maior. Com a tela aberta, as linhas desenhadas na imagem vencem o palpite
  (`marcaPelasLinhas`). A tela mostra Casas e Tamanho do Mapa antes de confirmar. Toda imagem comum passa por ela, inclusive a do
  Importar Mapa. Pixels por Célula ficou só para o UVTT e o Foundry sem escala.
- **Ajustar Grade:** reabre a calibração do mapa do piso, pela aba Mapas da gaveta ou pelo trilho. Grava SÓ `cena.grade`
  (`passoDaGrade`): imagem, paredes, luzes, névoa, tamanho da cena e posição dos tokens ficam, e o token acompanha a casa. Na Sala
  nenhuma imagem sobe de novo. O que é medido em metros (luz e visão) acompanha a casa nova. Sem o original no aparelho (co-Mestre),
  valem os campos. Assert `t-vtt-grade`.
- **A mesa não troca de cena sozinha:** Cena Nova nasce com Abrir para a Mesa desmarcado. Com Levar os Tokens, eles ficam em Fora do
  Mapa da cena nova.
- **Trocar a imagem** mantém paredes, luzes e tokens. O endereço dos blocos na Sala é o mesmo, então, depois de subir, o aparelho do
  Mestre manda a cada jogador o evento `mascara` com `{ imagens: true }`, e a vista baixa os blocos de novo.
- **Token com arte:** nasce como marcador com `arte: { midia, forma? }`, o SHA-256 no depósito, inteira e com o maior lado em até 512 px (o recorte
  redondo é só do desenho, e as guardadas antes de 2026-12-29 continuam quadradas). Na Sala ela sobe
  pelo caminho dos retratos (`criarRetratosDaSala`, endereço `midia:<sha>`): o jogador recebe só a cópia de 256 px, depois de Revelar, e
  nunca o SHA-256 do aparelho. Não precisou de SQL. Inimigo nasce Oculto, com o Revelar ao lado do token.
- **O token espera o Encontro:** o combatente novo sobe pelo documento e o token por outra fila. `colocar_token` que volta Combatente
  Ausente tenta de novo a cada 500 ms, até 20 vezes, enquanto ele estiver no Encontro.
- **No dedo não há arrasto:** tocar na peça a deixa na mão, e o toque no mapa a põe. A galeria do celular é só para token.
- **O uso da Sala** é a soma de `sala_midia.bytes` contra os 40 MB. Todo envio passa por `criarMidiaDaSala`.

### Formato e imagem do token (2026-12-29)

- **Formato:** Redondo (a falta de `forma`) ou Original (`"livre"`), a imagem inteira cabendo no quadrado do token. Fica no Novo Token, em
  Trocar Imagem e no menu do token (`vtt/menu/item-imagem.js`), só para quem tem imagem, da arte ou do retrato da ficha.
- **A forma no desenho:** a moldura calcula `quadro: { x, y }`, a parte do lado que a imagem ocupa (`comQuadros`, `retrato-do-token.js`).
  Sprite, tracejado, seleção, alvo, vez, Vida, nome e clique medem por ele, nos dois desenhistas. Sem `quadro` é o círculo de sempre.
- **O recorte redondo de foto alta sai do topo**, no mapa do Mestre e no do jogador. Contorno próprio segue aparecendo inteiro.
- **Trocar Imagem:** no menu do token, com as guardadas, um arquivo novo e Tirar Imagem (volta ao retrato da ficha ou à inicial).
  Arrastar da gaveta ou do computador e soltar em cima de um token acrescenta Usar em Nome às opções. No dedo vale o menu.
- **Token sem Imagem:** botão da aba Tokens da gaveta, abre o Novo Token só com o nome.
- **Na Sala, sem SQL:** o retrato Original sobe na proporção dele e nunca quadrado (a fonte quadrada perde 1 px de altura), e
  `tokensDaVista` lê retrato não quadrado como Original. O redondo sobe sempre quadrado. O prefixo `livre:` no endereço faz a troca de
  formato reenviar a imagem. Um jogador com o site de antes vê o Original recortado em círculo.
- Asserts `t-vtt-forma` e `t-vtt-tokens`.

### Retrato de outro site (2026-12-30)

O mapa desenha em canvas e a Sala sobe o retrato, e os dois precisam dos pixels. Site sem CORS (o i.pinimg.com) deixava o token com a inicial.

- `vtt/imagem-de-fora.js` (FOLHA): `apontarImagem` e `buscarImagem` tentam o endereço direto e, falhando, pedem `/api/imagem?url=`. A lista
  de sites aceitos (`SITES`) mora aqui. Site fora dela segue com a inicial, e Trocar Imagem resolve.
- `server/imagem.js` é a função (`api/imagem.js` na Vercel, `server/imagem-vite.js` no `dev` e no `preview`). Só GET do próprio site, só
  hosts da lista (cada redirecionamento é conferido), só jpeg, png, webp, gif e avif, até 4 MB.
- Assert `t-imagem-de-fora`.

### Largura da Ficha no painel (2026-12-30)

`vtt/telas/AlcaDaFicha.jsx`, na borda esquerda do painel flutuante com a Ficha aberta: arrastar, setas do teclado (40 px) e dois cliques para
o padrão. A largura é deste aparelho (`afty_mapa_ficha_largura_aparelho_v1`), entra na variável `--vtt-ficha` e vai de 430 px até a janela
menos 420 px.

### Ligar Ficha a um token (2026-12-29)

O caminho inverso: primeiro o token no mapa, depois a ficha. Sai do menu do token sem ficha (`vtt/menu/item-ligar-ficha.js`) e do painel
Combatente sem Ficha. A escolha é o `DialogoLigarFicha` (`LutaDoMestre.jsx`), sobre a lista do `AdicionarCombatentes`.

- **A arte vale para qualquer combatente:** `arte: { midia?, forma? }`. Sem `midia` vale o retrato da ficha. `forma` só é gravada como
  `"livre"`, a redonda é a ausência. A ação é `definirArte(id, arte)`, que troca a arte inteira.
- **Do inventário** (`ligarFicha`, `LIGAR_FICHA`): o marcador vira a ficha com o MESMO id, então token, ordem e Vez ficam. Ficam dele a
  iniciativa, o lado, as flags, a visão e a arte. Vêm da ficha o nome, a Vida, a sessão e o dono. O combate dela não começa sozinho, como
  no reforço. A pilha do Mestre perde os deltas daquele id: eles mediam a Vida do marcador.
- **Personagem que já está no Encontro** (`ligarPersonagem`, `LIGAR_PERSONAGEM`): ele assume a posição e a arte do token, com o id e o
  dono dele, e o marcador sai. Na luta, sem iniciativa ele herda a do token, com a Vez. Com iniciativa própria, a Vez do token passa adiante.
- **Oculto:** a criatura herda a visão do token. O personagem não tem visão, então a ficha do inventário ligada a um marcador Oculto deixa
  o token Escondido no Mapa ANTES da troca. O personagem ainda aparece na lista da Sala, com o token fora da vista dos outros.
- **Quem já tinha token no mapa mantém a visibilidade dele** (regra do autor, 2026-12-29): ligar nunca esconde quem os outros viam, nem
  mostra quem estava Escondido. Só o personagem que estava fora do mapa herda o Escondido do token.
- **O mapa e o Encontro juntos** são das `acoesComMapa` de `vtt/tokens.js`. Se o mapa recusa, o Encontro não muda.
- **Na Sala:** o banco aceita a troca de tipo no lance, sem SQL novo. A ficha e o resumo esperam a linha mudar de tipo
  (`aindaMarcadorNaSala`), senão voltariam Combatente sem Ficha. O modelo 1 não troca o tipo, e ali o botão não aparece.

## Migração

Decisão do autor: os Encontros antigos convertem sozinhos, e **nenhuma chave antiga é apagada ou
regravada**.

- **Leitura na memória** (`lerListaDeEncontros(grupo)`): o `/Afty` e a Guilda continuam na chave
  de sempre, e o Encontro antigo vira o novo ao ser lido, sem gravar. Lista ilegível devolve `null`,
  nunca lista vazia, para ninguém gravar por cima.
- **Cópia para o site** (`executarMigracaoDoSite(armazem)`), a única coisa que grava, e só em
  `afty_encontros_site_v1` e no registro `afty_encontros_site_migracao_v1`:
  - todo Encontro de `fm_encounters_v1`, com id `site252_<id>`;
  - todo Encontro de `afty_encontros_v1` que só tem personagem e marcador, com pelo menos um
    personagem, com id `siteafty_<id>` (quem montou no `/Player` antes do cadeado).

Conversão da 2.5.2 (`encontroDe252`): o `snapshot` e o `combatState` passam sem transformação, o
jogador sem ficha vira marcador, o `isHidden` vira `foraDaOrdem`, a criatura nasce Oculta, e o
status, a rodada, a vez, a pasta e o registro vêm junto. Ficha com marca do Afty dentro de um
Encontro da 2.5.2 é recusada e listada em `recusados`.

Conversão do Afty de antes (`encontroDeAftyAntigo`): o `oculto` vira `foraDaOrdem`. O personagem
que era cópia segue "Ligar e Guardar a Cópia" (autor, 2026-11-17): se a ficha está no inventário da
lista, ele passa a ligado e a sessão da cópia fica em `copiaAntiga`. Sem a ficha, continua cópia. A
mesma ficha duas vezes no Encontro: só a primeira liga.

⚠ **Idempotente, com id estável.** Os combatentes mantêm o id. A segunda rodada pula o que já está
no registro, e a cópia cujo id já está na lista só é registrada, sem sobrescrever o que a pessoa
mudou. O registro é uma lista de `{ id: "<chave>:<id>", destino, em }`, que a nuvem une por id, e é
ele que impede o Encontro migrado que a pessoa apagou de voltar. Dois aparelhos com os mesmos
antigos produzem a mesma lista, byte a byte.

⚠ **Uma escrita por chave, a lista primeiro.** Cota estourada na lista não grava nada, nem o
registro, e a próxima abertura tenta de novo. Lista do site ilegível não é sobrescrita. Registro sem
espaço deixa a lista e devolve `registroGravado: false`, e a rodada seguinte acha as cópias pelo id.

Limite conhecido: sem o registro (aparelho limpo e sem nuvem), o Encontro migrado que a pessoa
apagou volta na próxima rodada, porque a chave antiga ainda o tem.

## A aba Encontros e Salas (2026-12-28)

Uma aba só no lugar de Encontros e de Salas, na composição B aprovada pelo autor (Salas em cima, Encontros embaixo). Vale em `/Criatura`, `/Jogador` e
`/Afty` (`comAbaUnica` no `App.jsx`). `/EraDeOuro` e `/Eclesiastes` seguem na `ListaDeEncontros.jsx`, sem mudança. No `/Afty` a aba ganhou a barra lateral do
site, com o item Grimório para voltar à biblioteca, e o Encontro aberto segue de tela cheia. Os endereços antigos continuam: `#salas`, `/Encontros`,
`/<rota>/Encontros/<id>`, `/Sala/<código>` e `/Sala/Nova`.

Mora em `src/home/encontros-salas/`, fora de `encontros/` porque lê a nuvem:

| Arquivo | O que é |
|---|---|
| `EncontrosESalas.jsx`, `encontros-salas.css` | a página. Raiz `.ec-raiz .es-raiz`, porque os diálogos do Encontro entram por portal na `.ec-raiz` |
| `minhas-salas.js` | puro: junta `minhas_salas`, a tabela `salas` e `uso_das_salas` com os Encontros do aparelho, e escreve os textos de MB e de prazo |
| `usar-minhas-salas.js` | a leitura, com nova leitura quando a aba do navegador volta a aparecer |
| `SecaoDeSalas.jsx`, `SecaoDeEncontros.jsx`, `pecas.jsx` | as duas metades e as peças |
| `CriarSala.jsx`, `criar-sala.js` | Criar Sala em um passo |
| `fechar-sala.js` | Fechar Sala e Recuperar pela aba |

- **Criar Sala:** nome, senha e um Encontro opcional. Sem Encontro escolhido, um nasce por trás com o nome da Sala, e a pessoa cai dentro da Sala.
  Recusa do banco tira esse Encontro da lista. Queda da rede o guarda, e a nova tentativa usa o mesmo. Sala criada e não publicada é fechada.
- **Login no meio:** o nome e o Encontro ficam em `sessionStorage` (`fm_criar_sala_v1`) por 15 minutos, nunca a senha, e o diálogo volta aberto.
- **A luta do cartão vem do banco na Sala com mapa** (`lutasDasSalas`, 2026-12-29): a cópia do aparelho para no dia em que a Sala abriu, e o cartão ficava em Planejando.
- **Nenhum limite mora na tela.** Vagas, MB por Sala e MB da conta vêm de `uso_das_salas`. Sem a função no banco os números somem, sem aviso de erro, e
  quem recusa a Sala a mais é o `criar_sala`.
- **Minha é a Sala que a conta CRIOU.** O co-Mestre a vê em Salas em que Jogo.
- **Cada Encontro aparece uma vez:** no cartão da Sala aberta dele ou em Encontros sem Sala. Sem conta ou sem rede todos ficam embaixo.
- **Recuperar** vale para a Sala com mapa (modelo 2), fechada, ainda não recuperada. A sem mapa só aparece em Salas Fechadas enquanto pesa.
- **Organizar** mostra a alça de arrastar, a caixa de marcar, a barra de grupo e as pastas. A lógica é a da lista antiga, em `telas/lista-na-tela.js`.

**A Sala criada aqui já tem mapa**, em `/Criatura`, `/Jogador` e `/Afty`. Quem decide o grupo é `GRUPOS_DO_VTT`, lido pelo `vttLigado` (`rota-encontros.js`).

## As telas (etapa 6a, 2026-11-17)

Tudo em `encontros/telas/`, com o CSS em `encontros/encontro-g2.css`. A raiz de cada tela é `.afty-ficha` sem tema (os tokens do padrão)
mais `.ec-raiz`, que é onde os diálogos entram por portal. Cor só por token `--afty-*`, e os derivados `--ec-*` seguem as fórmulas dos `--e-*`
do G2. O fim do CSS tem a camada do celular (etapa E10 do app, 2026-11-20, `docs/app-celular.md`): alvos de 44 px com dedo,
a barra de grupo da luta em grade até 720 px, a lista de adicionar em uma linha por ficha quando a coluna tem até 460 px (`@container ec-adicionar`: ícone no botão, seletor na quantidade) e o botão dos Livros como aba na borda até 640 px (no Planejamento, também no toque e até 1180 px). Em tela de toque com até 700 px de altura o topo do Planejamento rola com a página.
No App a lista de Encontros chega por uma ponte sob demanda (`src/celular/usar-lista-adiada.js`), com `pronto` em false até chegar.

| Arquivo | O que é |
|---|---|
| `lista-na-tela.js` | a busca, os filtros, a ordem e a seleção, da lista abaixo e da aba Encontros e Salas |
| `ListaDeEncontros.jsx` | a lista de `/EraDeOuro` e `/Eclesiastes`: pastas próprias, busca, status, cartões que se arrastam (dnd-kit), seleção de vários com Mover e Apagar |
| `Planejamento.jsx` | à esquerda `AdicionarCombatentes.jsx` (Personagens, Criaturas com quantidade, Sem Ficha), à direita a escalação por lado |
| `LutaDoMestre.jsx` | a luta em três colunas: Ordem, escolhido (Ficha G2 embutida ou `PainelCriatura252.jsx`) e Registro (Pedidos, Histórico com Desfazer) |
| `EncontroTela.jsx` | o roteador por status, as Configurações (Aceitar Sozinho, Automação "Em Breve"), o Finalizado e os avisos de topo |
| `FaixaDaLuta.jsx` | a faixa da luta do jogador. Recebe os dados da Sala (`dados`) e usa `FAIXA_DE_EXEMPLO` só como padrão, quando não recebe dados |
| `LinhasDoRegistro.jsx` | as linhas do Registro, com as da Sala (etapa 7c) |
| `pecas-encontro.jsx`, `pecas-dados.js` | retrato por iniciais, lado com ícone e palavra, barra curta, seletor de visão, diálogo, confirmação, vazio, o gancho de largura |

Os ganchos: `usar-lista-encontros.js` (a lista de uma rota, as pastas de `pastas.js`, a migração do site) e `usar-encontro.js` (o mundo de um
Encontro e as ações da tela).

⚠ **A migração do site roda uma vez por página, antes de qualquer leitura, em qualquer rota** (`migrarUmaVez`). Ela reconhece os Encontros do
`/Player` de antes pelo formato antigo de `afty_encontros_v1`, e o `/Afty` regrava essa chave no formato novo. Na rota da Sala o gancho da
lista fica desligado (`ativo: false`): não migra, não lê e não grava.

⚠ **Toda ação sai do estado de agora.** O `executar` de `usar-encontro.js` roda dentro do `atualizar` da lista (que entrega o Encontro de agora)
e lê as sessões da loja na mesma hora. As sessões dos personagens ligados voltam pela loja (`atualizar` com `reaplicarSobre`): se a loja tem uma
versão mais nova, a diferença da ação vai por cima dela, com as entradas novas do histórico e do registro. Nunca pelo `salvarSessao`.

⚠ **A largura da Luta é medida por `ResizeObserver`** (`useFaixaDeLargura`), e não por `@container`: a coluna do meio carrega a Ficha G2,
cujo painel de fontes é `position: fixed`, e um contêiner o prenderia. Até 760 px, três painéis com faixa de troca. De 760 a 1180, duas colunas
e o Registro por cima. Acima, três colunas. A coluna da G2 mede a si mesma (`FichaEmbutida`) e, abaixo de 1120 px, aplica o leiaute de placa que
a Ficha sozinha usa abaixo de 1120 px de janela. Lista e Planejamento usam `@container` de verdade, numa caixa própria (`.ec-lista-caixa`,
`.ec-plano-caixa`), porque um contêiner não consulta a si mesmo.

**A Ficha G2 embutida** (`sessao` e `onSessao`, etapa 2): sem tema na Visão em Lista (autor, "Padrão para Todos"), sem Voltar, Editar, Aparência e o Encerrar
Meu Turno da Ficha (autor, "Só a Busca Fica"), com o Em Combate desabilitado, o teclado preso à raiz da Ficha e a posição de rolagem lida da
coluna `[data-afty-rolagem]`. Cada mudança dela vira uma operação `sessao`. O CSS dela mora sob `data-afty-embutida`. Nenhum gravador da ficha
(tema, preferências, pacotes, recurso próprio) é passado.

**Com tema** (prop `comTema`, 2026-12-30): a Ficha do painel do mapa e as da Sala (colega e delegada) vestem o `creature.aparencia` da própria
ficha, nunca o tema de quem olha, com o botão de desligar o CSS. A raiz leva `data-afty-com-tema`, que corta o que passa do painel e troca as
camadas fixas do app (`::before`, `::after`, `.afty-camada-efeito`, `.afty-virada`) por posição absoluta. O CSS livre passa por `presoNaFicha`
(`ficha-tema.js`), o da ficha e o dos Shikigamis: `position: fixed` vira `absolute`, e um `}` sobrando, que fecharia o `@scope` e pintaria o mapa,
tira o CSS livre inteiro (ficam as cores). Quem confere é o analisador do navegador. Assert `t-tema-de-visita`.

**Sem Dano Rápido por linha** (autor, 2026-11-17, "fica efetivamente bem feia"): o dano vai pela seleção com a barra de ações em grupo, ou por
"-12" e "+5" na Vida da Ficha e do painel da 2.5.2 (os verbos tipados, com RD e Guarda na 2.5.2).

O cadeado de `/` e `/Player` saiu em 2026-11-18 (autor, depois da 8b): saíram juntos `encontrosBloqueados`, `SALA_COM_CADEADO`, a chave de aparelho
`dev_sala_teste` e a faixa de exemplo do `App.jsx`, e a prop `encontrosBloqueados` do `Dashboard.jsx` ficou sem uso (anotado no `AGENTS.md`). `/Sala/<código>`,
o botão Abrir Sala (com a nuvem ligada) e a recuperação do ausente valem nas quatro rotas.

## As telas, etapa 6b (2026-11-17)

- **A Mesa do Mestre saiu.** `MesaDoMestre.jsx`, `mesa-do-mestre.js`, `mesa-do-mestre-sessao.js` e `t-mesa-do-mestre.mjs` foram apagados, e o
  `App.jsx` deixou de passar `onGoToMestre` (a exceção do `Dashboard.jsx` ficou sem uso, anotada no `AGENTS.md`). O dado em
  `fm_mesa_mestre_eradeouro_v1` não foi tocado. Os verbos de grupo já estavam no Encontro desde a etapa 3. O que a Mesa tinha e o Encontro
  não tem: a ficha **importada como cópia** (o jogador sem conta entra como Sem Ficha ou pela lista da Guilda, depois do Importar do
  Dashboard).
- **Atualizar da Ficha** (no lugar do `EncounterSyncModal`): `fichaNovaDe(combatente, inventario)` (`listas.js`) diz se a ficha da
  biblioteca mudou (`updatedAt` ou tamanho do `editLog`, sem carimbo nos dois lados conta como em dia), `derivado.desatualizados` leva o
  resultado à tela, e a ação `ATUALIZAR_FICHA` do redutor troca a ficha. Na 2.5.2 é a conta do `handleSyncConfirm` (a ficha vira o
  `snapshot`, o máximo vira `hpMaxBase`, a Vida atual não passa dele) e o `combatSettings` do Encontro fica. Na cópia do Afty (autor, 2026-11-17)
  a ficha clonada é refeita, as perdas de Fundamento ficam e a sessão é aparada pelo derivado novo. O botão é um aviso acima da Ficha do escolhido.
  O `App.jsx` não abre mais o modal e não usa mais o `useEncounterManager`, então salvar uma criatura não reescreve mais `fm_encounters_v1`
  (a chave antiga fica de fato intocada).
- **Painel da criatura da 2.5.2:** Habilidades Ativáveis (`ativarRegra` com o retorno do uso, que some em 2,6 s), Reações ao Sofrer Dano
  (com o `lastDamage` que o motor grava), formulário de modificador manual com os modificadores passivos, aviso de condição imune ou repetida
  (não bloqueia a imune, como o painel de antes) e os Ajustes de Combate (Guarda Absorve Primeiro e RD Reduz o Dano, pela ação
  `AJUSTAR_COMBATE`, que grava em `snapshot.combatSettings`). A linha "RD no Próximo Dano" mostra o resultado da conta do menu de ajustes.
  Os ajudantes puros moram em `motores/m252-vital.js` (`extrasDoPainel`, `estadoDaRegra`, `efeitoDaRegra`, `rdNoProximoDano`).
- **Consertos:** a largura dos campos numéricos virou `data-largura` no CSS (nenhum estilo inline repetido sobrou, só os que dependem de valor),
  os textos de confirmação perderam as frases que só tranquilizavam, e os rótulos do formulário de modificador passam por Title Case.
- **Não ligado, por decisão:** o contador de erros da 2.5.2 (sem botão no painel de antes) e os gravadores do personagem ligado na G2
  embutida (tema, Espinho, pacotes, recurso próprio). Ver `docs/a-fazer.md`.

## Rework visual e de usabilidade (plano de 2026-11-18)

Plano aprovado pelo autor em 2026-11-18, depois de uma crítica do impeccable que deu 19 de 40: a moldura dos Encontros e da Sala passa
ao visual do Dashboard (a Ficha G2 embutida não muda), a aba ganha endereço, e o modelo ganha o Desfazer do Mestre e o Voltar Turno.
Plano e progresso fora do repositório (`PLANO-APROVADO-REWORK-ENCONTROS.md` e `PROGRESSO-REWORK-ENCONTROS.md`, na pasta contêiner).
A nota de partida está em `.impeccable/critique/`.

**Etapa 1, fundação (2026-11-18):**

- **Endereço:** `rota-encontros.js` (FOLHA, classificado como INTERFACE em `docs/revisao-automacao/escopo.json`) lê e monta o caminho. `/Encontros` é a lista e `/Encontros/<id>` um Encontro, com o
  prefixo da rota (`/Jogador/Encontros/<id>`, `/Afty/...`, `/Eclesiastes/...`). Reconciliado em 2026-11-23 com o `main`: quem grava o
  caminho e relê a tela no Voltar é a pilha de telas do app de celular (`usePilhaDeTelas`, etapa E2, com o `enderecoDe` do `App.jsx`), e
  o `pushState` e o `popstate` próprios da etapa 1 saíram. O módulo segue a forma do `main` (`tela` como `{ name, encounterId }`) e
  guarda ainda a origem da Sala e a chave da moldura. Na Era de Ouro a pilha conserva o endereço de instalação.
- **Trilha:** `Trilha` em `pecas-encontro.jsx`, no lugar da seta de voltar, com o título da rota (o mesmo do Dashboard: Grimório,
  Jogador, a Guilda) e a lista. Cada item é link de verdade (clique do meio abre noutra aba), e o clique comum troca a tela sem recarregar.
  Na Sala, e na casca da Guilda no celular, a tela vem sem trilha e fica com a seta. De dentro de um Encontro, o item Encontros volta no
  histórico (o mesmo Voltar do botão).
- **Voltar da Sala:** o Entrar na Sala guarda a origem na aba (`sessionStorage`, `sala_origem_v1`, só caminho das rotas e só
  para o mesmo código), e o Voltar volta para ela. Sem origem (quem entrou por link), vai para a rota do grupo da Sala (`rotaDoGrupo`).
- **Pilha de diálogos:** só o `Dialogo` do topo responde ao Esc e ao Tab, o Tab fica preso nele, o foco volta a quem o abriu, e o efeito
  roda uma vez (antes dependia do `onFechar` em seta e devolvia o foco ao primeiro campo a cada render). Campo que trata o Esc sozinho
  chama `preventDefault` (a busca do Adicionar limpa no primeiro Esc e o diálogo fecha no segundo).
- **Moldura do site, atrás de chave:** com `localStorage.dev_moldura_encontros = "site"` o `<html>` ganha `data-moldura-encontros="site"`,
  e o bloco "A MOLDURA DO SITE" do `encontro-g2.css` vale: tokens `--ec-*` derivados dos `--afty-*` (botão neutro cheio, principal roxo
  cheio, raio de botão de 4,5 px, cartão translúcido, fundo em diagonal, fonte do sistema), `.ec-botao` para marcação nova e o mesmo
  desenho no `.afty-botao` de fora da G2. Sem a chave nada muda. A chave sai na etapa 8.
- **Fronteira da G2:** a G2 embutida fica como está HOJE no Encontro (inclusive com as regras antigas que já a alcançavam: ícone de
  16 px e botão de 32 px). O tamanho e a entrelinha do texto e os `--ec-*` que a moldura muda ficam presos nela, e toda regra nova exclui
  a G2 com `:not(:where(.e-ficha-g2 *))`. Conferido: o estilo calculado dos 210 elementos da G2 embutida é igual com a chave ligada e
  desligada.

**Etapa 2, modelo sem tela (2026-11-23).** Tudo com assert em `t-encontro-rework-modelo.mjs`. Nenhuma tela mudou, salvo o que a
mudança de modelo destrava sozinha (o Começar sem trava de iniciativa e o Reabrir que volta à luta).

- **Desfazer do Mestre (`pilhaDoMestre`):** o histórico guarda o que OUTRA pessoa fez, e no Encontro local o Mestre é o dono de toda
  criatura, então o erro dele não se desfazia. As operações do Mestre que NÃO entraram num histórico (`entraNaPilhaDoMestre`: autor
  Mestre, alvo com estado, não é Desfazer) vão para `encontro.pilhaDoMestre`, da mais nova para a mais antiga, com teto de 50
  (`PILHA_DO_MESTRE_MAX`, o Encontro mora no `localStorage`). A do Mestre no personagem de um jogador segue indo para o histórico do
  personagem, então cada operação mora num lugar só e se desfaz uma vez só. O `prepararDesfazer` procura no histórico do alvo e depois
  na pilha (só a entrada daquele alvo e de quem desfaz, por `mesmaPessoa`), e o Desfazer é o relativo de sempre. Aplicado, ele marca a
  entrada da pilha com `desfeita`. `ultimaDesfazivel(mundo, quem)` acha a mais nova de quem pede, na pilha e nos históricos, para o
  Ctrl+Z da etapa 5. O histórico Personagem por Papel não mudou (o painel Histórico continua sendo "Mudança de Outra Pessoa").
- **Voltar Turno (`ultimaVirada`):** o Próximo Turno, a Nova Rodada e o Encerrar guardam em `encontro.ultimaVirada` a Vez e a rodada
  de antes e de depois e, por combatente, o delta do estado que a virada mudou (`diferencaEstrutural`, a mesma das operações). O
  `VOLTAR_TURNO` (e o `voltarTurno` puro, com `podeVoltarTurno`) desfaz os deltas pela conferência ESTRITA, tudo ou nada: se qualquer
  caminho mudou depois, nada volta (`"Não Fecha"`, com os caminhos). Outros erros: `"Nada a Voltar"`, `"Turno Mudou"` (a Vez ou a
  rodada já não são as da virada) e `"Combatente Ausente"`. Um nível só: voltar, começar e reabrir apagam a virada. Nunca por retrato,
  que sobrescreveria a sessão viva da Ficha. As durações que desceram no fim do turno de quem aplicou voltam junto.
- **Começar Rola as Vazias:** `validarInicio` não trava mais por iniciativa e devolve `semIniciativa` (a conta), e o `COMECAR` rola quem
  está sem iniciativa (`semIniciativa(c)`, a mesma conta) antes de achar o primeiro, com `rolagens` por id ou o d20. O Registro ganha
  "Iniciativas roladas no começo: Goblin (14), Bea (5)." antes do "Combate iniciado.".
- **Sem Ficha com Vida:** `criarMarcador({ pvMax })` nasce com `vida: { pv, pvMax }`, e `motorDe` devolve o adaptador mínimo de
  `motores/marcador.js` só quando a `vida` existe (`campoDoEstado` é `"vida"`). Dano, Dano pela Metade, Cura e Descansar mexem na Vida
  pela operação de sempre (com Registro, pilha e Desfazer relativo, o teto é o `pvMax`). O resto devolve "Nada Mudou". O marcador sem
  Vida segue sem motor. ⚠ Na Sala o banco recusa tudo de marcador, então a Vida dele ainda não chega a ninguém (etapa 7, `docs/a-fazer.md`).
- **Reabrir Volta à Luta:** do Finalizado, o `REABRIR` volta a Em Combate na mesma rodada e na mesma Vez. Primeiro tenta desfazer o
  Encerrar pelos deltas da virada (volta a bancada inteira, com o que o fim desmanchou). Se alguém mexeu depois, ou o Encontro é de antes
  desta etapa, cada motor só religa o combate pelo verbo novo `retomaCombate` (no Afty, `combate.ativo` de volta, e a Exaustão cobrada
  fica), e a Vez é a de quando encerrou ou, sem ela, a do primeiro da ordem que joga. Em Combate, o Reabrir segue voltando ao
  Planejamento. Na Sala o evento é `reabrir` (antes viraria um `comecar`, ver `eventosEntre` em `sala-encontro.js`).
- **Registro em ordem de tempo:** `registroEmOrdem(log, { maisNovoPrimeiro })` em `afty-encontro.js` devolve o log do mais antigo para o
  mais novo sem reescrever o guardado. Toda linha nova leva `lote` (o do redutor é um id novo, o da virada é o id dela, o da operação
  sai do id da operação, para a mesma operação dar a mesma linha em dois aparelhos), e a linha de operação já levava o `operacaoId`. O
  log de antes, sem `lote`, separa os lotes pela hora que volta. Ainda não está nas telas (etapas 5 e 6).
- **Criaturas Base no `/`:** `inventarioComCriaturasBase(inventario, compendio)` em `listas.js` põe o compêndio no fim do inventário como
  criatura da 2.5.2 (`base: true`, chave de mentira `CHAVE_CRIATURAS_BASE`), com a ficha do usuário de mesmo id vencendo. O compêndio
  chega por parâmetro (o Encontro não importa os 165). A cópia sabe que não tem original (`ehCopiaDeCriaturaBase`). A tela liga só no
  `/` na etapa 4.
- **Fora do que a Sala publica:** a pilha, a virada e o `lote` moram no Encontro do Mestre, que a Sala não grava. A operação não mudou
  de forma. `t-sala-projecao` e a prova `supabase/prova-salas-pglite.mjs` passam como antes.

## Onde cada coisa foi feita, e o que falta

- Motor da 2.5.2: "O motor da 2.5.2". Duração: "A duração por quem aplicou". Telas locais: "As telas" e "As telas, etapa 6b".
- Rework visual e de usabilidade: "Rework visual e de usabilidade" (etapas 1 e 2 feitas, etapas 3 a 8 no plano).
- Sala: "O Encontro na Sala" e "As telas da Sala". O banco e o cliente têm guia próprio em `docs/nuvem-supabase.md`.
- A operação é o formato que a Sala grava no banco: a RPC confere a pré-condição do delta, e a `visao` decide o que a versão pública mostra.
- Mapa: "O mapa (VTT)", nos grupos `afty` e `site`.
- **Ainda não existe** (`docs/a-fazer.md`): o pedido com vários alvos e o modo de leitura de verdade na G2. O co-Mestre
  conduz a luta só na Sala modelo 2, que ainda está desligada.

## O motor da 2.5.2

`motores/m252.js` põe os verbos da interface sobre `motores/m252-vital.js`. O que é puro e exportado na 2.5.2
é importado como está (`fm-encounter.js`, `fm-modifiers.js`, `fm-automation.js`, `fm-automation-entities.js`,
`fm-conditions.js`, `fm-dsl.js`, `fm-tables.js` e, desde 2026-11-23, `fm-action-calc.js`, de onde o `textoDaAcao` tira o texto
gerado de cada Ação, que o `PainelCriatura252` abre no clique do nome; o mesmo painel rola, desde a mesma data, o Acerto e o
Dano da Ação, os Testes de Resistência e a Iniciativa, com `ui/usar-rolagens-252.js` e a `ui/BandejaDeRolagens252.jsx` grudada
no topo, sem passar pelo Registro). O que morava dentro de componentes e do reducer privado foi
COPIADO, sem melhorar nada, com arquivo e linhas de origem no cabeçalho de cada função. O
`asserts/t-encontro-252-porte.mjs` confere que a fonte ainda diz o que está citado.

**O derivado da 2.5.2 é um objeto**, `derivarVivo(snapshot, combatState)`: os stats AO VIVO (passivos, condições, penalidade
da Alma e modificadores ativos, a cadeia do painel), `saves`, `snapshot`, `almaEstado`, `combatSettings` e `hpMaxBase`. Verbo
de número sem ele lança "Ficha sem Cálculo" (`sempreDerivado` faz as operações devolverem esse erro antes).

| Verbo | O que faz | Origem |
|---|---|---|
| `aplicarDano`, `aplicarCura`, `gastarPe`, `recuperarPe` | `emVital`: dano passa por RD, Guarda, reserva de PV Temporário e Vida, cura capa no máximo limitado pela Alma, PE temporário drenado primeiro | `CombatantPanel.jsx` 1571-1649 |
| `alma` | `emAlma`: dano na Alma desce a Vida sem passar pela Guarda e o teto da Alma só vale quando ela reduz o máximo | 1650-1671 |
| `condicao` | adicionar (por nome ou objeto, sem duplicar, contando as da Alma), remover, definir | 332-398 e 1676-1683 |
| `descansar` | o Reset de Combate (autor, 2026-11-17, "Igual ao Reset") | 1821-1827 |
| `iniciaCombate` | Guarda, `lastDamage: 0`, PE temporário por fonte e `round_start` (os modificadores não descem desde a etapa 5) | `useEncounter.js` 116-140 |
| `iniciaTurno` | `turn_start` (o tick das condições saiu na etapa 5) | 142-150 e 212-228 |
| `encerraTurno` | `turn_end` | 178-181 |
| `viraRodada` | `round_end`, depois o começo da rodada. Forçada (Nova Rodada): só a Guarda | 183-210 e 241-251 |
| `desceDuracoesDe` | condições e modificadores do aplicador que `op.vale` aceita, com a frase da 2.5.2 no Registro (etapa 5) | regra nova |
| `resumo`, `limite` | o excedente da barra é o PV e o PE temporário, e o PV soma a reserva `hpTemp` | 1958-1971 |

Extras que não são verbos da interface, exportados por `m252-vital.js` e usados como operação `sessao` (`passo`):
`ativarRegra` (liga, desliga e usa; devolve `{ estado, feedback }`), `emIgnorarRdAtivo`, `emIgnorarRdValor`,
`emResistenciaParcial`, `emResistenciaTotal` (com os botões do `Counter`: `contadorGastar`, `contadorRecuperar`),
`emSuscetivel`, `darVidaTemporaria`, `zerarVidaTemporaria`, `emVital(..., "guarda", v)`, `novaCondicao`, `novoModificadorManual`, `desafiandoAMorte` e
`abatidoAutomatico`.

⚠ **O PV temporário é a reserva `hpTemp` mais o excedente da Vida acima do máximo**, e o PE temporário é o excedente do PE
mais o mapa `peTempSources`. Por isso `aparar` e `normalizarEstado` são identidade: aparar a Vida no máximo apagaria o excedente.

**Vida Temporária (2026-11-27).** O painel da criatura e o cartão de PV da ficha do `/` dão a reserva `combatState.hpTemp`, e a
conta dos dois é a mesma folha, `src/fm-pv-temporario.js`. Vale o maior entre o que há (reserva mais excedente) e o novo, com o
novo limitado à metade do PV máximo já reduzido pela Alma (Livro p.366). Quando o novo vence, ele substitui também o excedente.
O dano gasta, nesta ordem, Guarda Inabalável, reserva, excedente e Vida, e o que sobra desce a Vida (pode ficar negativa). O Dano
na Alma não toca a reserva, o Reset a apaga, e a cura não a mexe. No Encontro, dar e zerar são operações `sessao`, e o Desfazer
trata `hpTemp` como casca (`cascas` do adaptador): ausente vale 0 e ela nunca volta acima do que tinha antes da operação. Ficha
que nunca recebeu a reserva não tem o campo, e a Sala recebe o total pelo `pvTemp` do resumo, sem mudança no banco. O que ficou
de fora está em `docs/a-fazer.md`.

**Jogador e Afty (2026-11-27).** O combatente do Afty e o personagem usam a Ficha G2 embutida, e o controle mora no painel de
Vida dela (`ficha/efeitos/pecas.jsx`), que a Ficha, a Sala e o Encontro compartilham. A Ficha Clássica tem o mesmo em
`ui/vida-temporaria.jsx`. A regra é outra, do autor ("Soma, maior e teto"): o valor vira a fonte `Ajuste Manual` do
`pvTempFontes`, fica o maior dado à mão, até metade do PV máximo, e soma com as outras fontes. A Guarda é gasta primeiro, o
Descanso apaga tudo, e zerar tira só a fonte manual. Os verbos são `darPvTemporarioManual` e `removePvTemporarioManual`
(`ficha-sessao.js`). No Encontro o Desfazer já tratava `pvTempFontes` como casca.

⚠ **O terceiro argumento dos verbos de turno** (`opcoesDe` no redutor): `{ abatido, nome, avisar, forcada, comecoDoCombate }`. O
Afty o ignora. O abatido não recebe nada (Guarda, modificadores, gatilhos e PE temporário ficam como estão). `avisar(tipo,
mensagem)` leva ao Registro do Encontro as frases que o `useEncounter.js` escrevia ("Nome: +4 PE (início da rodada)", os gatilhos
e "A condição [X] de Y chegou ao fim e foi removida", que alimenta o aviso de condição).

⚠ **A descida das durações está isolada numa função só**, `descerDuracoes252(estado, { vale, nome })`. Desde a etapa 5 ela segue a
regra nova (ver "A duração por quem aplicou"): condições e modificadores descem juntos, só os do aplicador que `vale` aceita, e a
virada, o começo do combate e o começo do turno não mexem em duração. Um passo dela, com tudo aceito, vale o mesmo que
`tickCombatantConditions` mais `tickModifiersRound`, e `renovarGuarda` sozinha é o `applyNewRoundEffects` sem tick. O assert confere
os dois. É divergência de propósito da 2.5.2 (autor: "nas rotas todas"). O `CombatTracker` da ficha única no `/` não muda.

Dados próprios do adaptador, fora da interface: `registroNoFim` (o `combatLog` cresce pelo fim, com `slice(-50)`), `sempreDerivado`,
`abateAutomatico` (o contador de erros chegou a 3: o redutor liga o Abatido, só o liga, só no alvo da operação) e
`soltosNoDesfazer` (`lastDamage`, que só alimenta as reações). `relativos` ganhou `guardaInabavalCurrent`, e `limite` recebe o valor de ANTES
da operação como quarto argumento: nunca fica abaixo dele, porque o que passa do máximo é PV e PE temporário que o Desfazer pode devolver.

Dois desvios de texto, pedidos pelo autor em 2026-11-17: o travessão das frases do Registro virou dois-pontos
(`semTravessao`), e Descansar é o Reset.

## A duração por quem aplicou (etapa 5, 2026-11-17)

⚠ **Regra nova do autor, que revoga "a duração desce para todos na virada da rodada".** No Encontro, só as DURAÇÕES em rodadas
descem, e no FIM DO TURNO DE QUEM APLICOU. O que é POR RODADA segue na virada. Vale para o Afty e para a criatura da 2.5.2.
O assert é `asserts/t-duracao-turno.mjs`.

| Duração (desce no fim do turno do aplicador) | Por rodada (segue na virada) |
|---|---|
| `buffs[].rodadas` e `beneficios[].rodadas` (prazo por benefício) | Guarda, cascas de PV e PE temporário |
| `condicoes[].rodadas` | contadores `rodada:` e `estado:X:rodada`, estados `expiraNaRodada` |
| `uso.ativos` com `duracao.tipo: "rodadas"` (Postura, Concentrar Aura, ações de 1 rodada) | Expansão (`dominioRodadas`), recargas da Técnica Máxima |
| `exaustaoTecnica` | invocações (Corpo, Autonomia), Dharma, Bloodfeast, Gungnir |
| Invencível sob o Sol e Talismã do Ápice, com a cobrança que acompanha | manutenção devida, pendências "até a rodada virar", adaptações, armas transformáveis, Preparo, Frenesi, Surto |
| 2.5.2: `activeConditions[].duracao` e `activeModifiers[]` com `duration.kind: "rounds"` | 2.5.2: Guarda, PE temporário, gatilhos de rodada |

As classificações que não eram óbvias foram perguntadas ao autor (2026-11-17): Exaustão de Técnica, Invencível e Talismã são duração
("Duração" nas duas perguntas), e os usos próprios em rodadas também.

**Quem aplicou** mora na entrada, em `aplicadorId` (o id do combatente). Entrada sem o campo, que é toda entrada gravada antes,
lê como `"proprio"`: quem carrega. ⚠ Não é o `aplicadoPor` dos recebidos (Pacotes para Aliados, Registrar Recebido), que é o NOME
mostrado ("De Yuki") e continua como estava (autor: "Campo Novo aplicadorId").

**Quem carimba** é a operação (`comAplicador` em `operacoes.js`), o único caminho por onde um combatente põe algo em outro: as
entradas com rodadas que NASCERAM no alvo ganham `aplicadorId` quando quem aplicou não é o próprio alvo. Quem aplicou é
`entrada.aplicadorId` (a tela escolhe), senão o `autor.combatente`, senão o próprio alvo (o Mestre sem combatente, autor: "Do Alvo,
Salvo Escolha"). O `operarComAlvo` e o `operarComGrupo` passam a origem. A concessão não tem rodadas (`normalizaConcedido` não guarda
duração), e o Auxiliar é derivado na ficha de quem conjura, então nenhum dos dois tem o que carimbar hoje. O Pacote para Aliados é
ativado pelo receptor e conta como dele até a Fase 2 (autor: "Do Receptor, até a Fase 2").

**A marca do turno** (`aguardaFimDoTurno`): a entrada que entra DURANTE o turno de quem aplicou só começa a descer no turno seguinte
dele (autor: "Não, Começa no Próximo"). O fim daquele mesmo turno só tira a marca. Assim 1 Rodada aplicada no meu turno dura até o
fim do meu próximo turno, e todos jogam uma vez com ela. Nas três chaves da própria ficha (Exaustão de Técnica, Invencível, Talismã)
a marca mora em `sessao.aguardaFimDoTurno`, uma lista. Os próprios verbos de turno também marcam o que criam (`verboDoTurno` no
redutor): a condição que um gatilho `turn_start` ou `turn_end` da 2.5.2 põe na criatura não some no mesmo fim de turno.

⚠ **A marca não trava o Desfazer** (autor, 2026-11-17, "Ignorar a Marca"). `buffs` e `condicoes` são comparados como lista inteira, e o
fim do turno de quem aplicou tira a marca delas. Por isso a conferência (`confereCaminho` em `operacoes.js`, no Desfazer e na pré-condição
de toda operação) ignora `aguardaFimDoTurno`, e o valor que o Desfazer devolve herda o estado de agora da marca (`semMarcasConsumidas`):
desfazer a segunda de duas aplicações do mesmo turno não devolve a primeira com a marca. Só a marca é ignorada: a rodada que desce ainda
fecha o Desfazer, como fechava na virada.

**O fluxo no redutor novo** (`PROXIMO_TURNO`): encerra o turno de quem jogou, desce em TODOS os combatentes as entradas daquele
aplicador (na ficha dele mesmo também as próprias e as de quem não está na luta), desce a de cada posição pulada (Abatido, Fora da
Ordem) no lugar dela na ordem (as do fim antes da virada, as do começo depois), vira a rodada com `descerDuracoes: false` e começa o
próximo turno. `REMOVER` repassa as entradas de quem saiu para quem carrega (`repassarAplicador`). O `NOVA_RODADA` forçado encerra
os turnos que faltam: desce a de quem está na vez e a de todos que ainda iam jogar, e só então vira (autor: "Encerra os Turnos que
Faltam"). A criatura da 2.5.2 Abatida não recebe nada, como em toda a 2.5.2.

**Três verbos novos na interface**: `desceDuracoesDe`, `marcarAplicador` e `repassarAplicador`, nos dois motores. Na sessão do
Afty: `desceDuracoesDe(sessao, quem, { derived })`, `marcaAplicador(antes, depois, { aplicadorId, noTurno })` e
`repassaAplicador(sessao, deId)`, em `ficha-sessao.js`. Sem nada a mexer, os três devolvem o MESMO objeto, porque o Encontro os
chama em todo combatente a cada fim de turno.

**Na Ficha sozinha nada muda.** O botão de virar a rodada se chama Encerrar Meu Turno na G2 e na clássica, e chama a mesma
`proximaRodada`, que desce tudo, de todos os aplicadores, nos mesmos pontos de sempre (`descerDuracoes` ligado por padrão). A única
diferença é que a marca do turno some nessa descida. Conferido byte a byte contra a saída de antes, em dez sessões ricas.

⚠ **O redutor antigo (`usar-encontro-afty.js`) continua com a regra antiga**, mas ninguém o monta desde a 6a: todas as listas rodam o redutor novo, com a regra de acima.

## O Encontro na Sala (etapa 7b, 2026-11-18)

Esta seção e a seguinte descrevem a Sala **modelo 1**, o padrão de hoje: o Mestre que criou é quem conduz. No modelo 2 (VTT) o
Encontro mora no banco e a ligação é outra (`docs/nuvem-supabase.md`, "O banco no modelo 2", e `src/nuvem/sala-lance.js`).

O cliente da Sala mora em `src/nuvem/sala-*.js` (guia em `docs/nuvem-supabase.md`, "O cliente da Sala"). Para o Encontro, mudou:

- **`useEncontro` aceita `fonte` e `aoExecutar`.** O personagem de um jogador entra no Encontro do Mestre ligado à Sala
  (`fichaRef: { chave: "sala", id: <id do combatente na Sala> }`). A sessão e a ficha dele vêm da `fonte` (`tem`, `ler`, `ouvir`,
  `atualizar`, `fichas`), e a ação que muda a sessão dele volta para a fonte, NUNCA para a loja (que gravaria em `fm_ficha_sessao_afty_v1` e
  iria para a nuvem pessoal do Mestre). `aoExecutar(saida, antes)` recebe cada ação que mudou o mundo, e é por ela que as operações e os
  eventos (começar, turno, rodada, encerrar) vão para o registro da Sala. O `EncontroTela` repassa as duas pela prop `sala`, que também
  traz `aoEstado` (o estado do gancho a cada render, para a ligação publicar o que mudou).
- **`reaplicarSobre` é relativo nos números.** Nos caminhos que o motor declara em `relativos` (Vida, PE, Alma, as cascas por fonte), a
  diferença de um lado entra como SOMA sobre o valor de agora. Antes, a mesma mudança feita dos dois lados ficava com o valor final de um
  deles (o Mestre tirava 5, o jogador tirava 1, e sobrava -1). Vale também para duas abas no mesmo aparelho. O quarto argumento é o motor.
- **`acaoEmGrupo` devolve `operacoes` e `pedidos`** além dos `resultados`: a Sala grava cada uma.
- **`sessaoFinal`** no personagem ligado: a sessão de quando a Sala fechou, só para consulta no Encontro Finalizado do JOGADOR (o
  saneamento a guarda). O Finalizado do Mestre guarda só o Registro (autor, 2026-11-18, "Só o Registro").
- **`lista.importar(encontro)`** põe (ou troca, pelo id) um Encontro pronto no topo da lista: o Finalizado de uma Sala.
- **A linha da Ordem** mostrava o aviso de erro dentro de um `<p>` (um `<div>` dentro de `<p>`, aviso do React quando o personagem da Sala
  ainda não tem sessão). Virou `<div>`.

## As telas da Sala (etapa 7c, 2026-11-18)

As telas moram em `src/nuvem/sala-ui/` (CSS `sala-ui.css`, prefixo `sl-`) e a rota `/Sala/<código>` (`SalaPagina.jsx`) só decide qual mostrar. A lógica
que não é de tela é pura e tem assert: `sala-telas.js` e `sala-frases.js` (FOLHAS), `sala-jogador.js` (as escritas do jogador, com o motor).

| Quem e quando | Tela |
|---|---|
| Mestre, no Encontro | botão **Abrir Sala** no cabeçalho do Planejamento e da Luta (`BotaoAbrirSala`, por `lazy` no `App.jsx`, só com a Sala liberada e a nuvem ligada): senha, depois código e link com Copiar. Com a Sala aberta o botão vira **Sala <código>** e abre os **Controles** (Remover, Promover a Mestre, Trocar a Senha, Trancar, Fechar a Sala, cada um com confirmação quando não tem volta) |
| Mestre, na luta | a aba **Sala** do Registro (Registro da Sala, chat e Rolagem Escondida), o aviso de escrita que desistiu com Tentar de Novo, e **Aceitar pelo Jogador** nos pedidos do personagem de um jogador |
| Quem chega | Login (Google ou Discord), senha com papel (Jogador ou Espectador), e para o jogador a escolha das fichas (uma ou várias, com a iniciativa) |
| Jogador | a Ficha G2 dele (`naSala`: sem o Encerrar Meu Turno e com o Em Combate só como indicador) com a **faixa da luta** em cima e o **painel da Sala** ao lado (gaveta no celular): Colegas, Criaturas, Pedidos, Histórico com Desfazer e Registro com o chat |
| Espectador | o jogador sem ficha: a faixa, a ordem da luta (**Na Luta**) e o painel sem Pedidos nem Histórico |
| Sala fechada | o Encontro Finalizado com o Registro da Sala (chat e rolagem escondida incluídos para o Mestre), o mesmo no Mestre e em cada membro |

**O jogador não tem número de iniciativa.** O banco só dá a posição (`posicao`), e a faixa mostra isso. A Vida das criaturas em Barra de Vida vem em cinco
faixas, sem número.

**Os avisos do jogador ao Mestre** viajam como linha de **rolagem** (autor, 2026-11-18, "Linha de Rolagem"), sem SQL novo: a iniciativa
(`dados.iniciativa`) e o Encerrar Meu Turno (`dados.fimDeTurno`, com a rodada). O aparelho do Mestre age uma vez por linha (`sinaisDoJogador`): o combatente é do
autor, a iniciativa vale enquanto o Encontro planeja ou o combatente ainda não tem iniciativa, o Encerrar Meu Turno só de quem está na vez e na mesma rodada. O que
já foi tratado fica em `encontro.sala.sinais` (os últimos 200), e o sinal de um personagem que ainda não chegou ao Encontro espera.

**O Registro** junta as linhas completas que a conta lê e as públicas que não têm completa (`linhasDoRegistro`). Rolagem nova na Ficha do jogador (e do Mestre numa
criatura) vira linha (autor, "Só as Rolagens"): o espelho publica o que o `log` ganhou desde a última base, e a primeira subida da sessão não republica as antigas. A
rolagem escondida (Mestre e jogador) só quem rolou e os Mestres leem, e não toca sessão nenhuma.

**Pedir, aceitar, Desfazer (Dano e Cura do Painel).** O pedido do jogador leva a intenção sem delta. Quem aceita é o dono do alvo, no aparelho dele: o motor mede contra a sessão de agora, o
banco responde primeiro (`responder_pedido`) e só com o aceite a operação entra na sessão (o Mestre pode ter aceitado na mesma hora). O Desfazer da Ficha segue a regra
relativa nos números da etapa 3 e grava a operação `desfazer` no Registro. Pedir Dano e Pedir Cura continuam disponíveis com o Encontro Finalizado (autor, 2026-12-25). A Ficha de colega abre só leitura, pela G2 embutida com uma função que não grava.

**Usos em aliados da Ficha G2 (P5).** A ficha na Sala oferece os aliados visíveis do mesmo time. Um uso serializável vira pedido `sessao` com o resultado da rolagem.
O dono pode aceitar ou recusar no painel. Com o aceite do dono, o Mestre confirma e grava o efeito e o custo. O Mestre também pode aceitar diretamente ou ligar
**Aceitar Sozinho** nas Configurações do Encontro. A Cura em Grupo mantém o mesmo dado, com uma parcela por pedido e uma cobrança no primeiro aceite.
O Desfazer reverte o uso inteiro, e as parcelas pendentes são recusadas. Usos `soDireto`, como repetir a rolagem de outro combatente, continuam disponíveis na
Luta do Mestre, que tem a sessão do alvo. O [guia da Sala](nuvem-supabase.md#usos-em-aliados-na-sala-p5-2026-11-28) descreve a recuperação após falha.

## Desvios do plano, e por quê

- O `antes` e o `depois` moram em cada mudança do delta, e não na operação inteira: uma mudança sem
  o valor de antes não se desfaz nem confere pré-condição.
- O adaptador tem oito verbos além dos dez do plano (lista acima).
- O personagem não tem `visao` (é `null`), e a do marcador depende do lado.
- O Mestre também desfaz, não só o dono.
- Pedido com vários alvos ficou de fora, mesmo depois da 7b (`docs/a-fazer.md`).
- O Encontro do Afty de antes vai para o site só se tem pelo menos um personagem.
- Etapas seguintes: sem Dano Rápido por linha (6a), `aplicadorId` e não `aplicadoPor` (5), o jogador sem número de iniciativa e o co-Mestre sem tela
  de luta (7c, no modelo 1), a Ficha de colega só leitura pela G2 embutida (7c). Os motivos estão nas seções de cada etapa e em `PROGRESSO-ENCONTRO-UNIFICADO-SALA.md`.

## Asserts

Todos em `asserts/` e rodados por `npm run asserts`. Os da Sala estão descritos em `docs/nuvem-supabase.md`.

- `asserts/t-sessao-loja.mjs`: a loja viva da sessão (duas abas, fila de edição, versão pelo texto, gravação sem pisar).
- `asserts/t-vtt-espaco.mjs`: o `espacoDe` dos três motores e o `espacoDoCombatente`, na forma do contrato, com nulo no que o motor não sabe.
- `asserts/t-vtt-preserva.mjs`: a chave do VTT no gancho do Encontro (passo puro, remoção versionada, teto, cada caminho de escrita, duas abas, build sem `dev_vtt` e nuvem só pela RPC do VTT).
- `asserts/t-duracao-turno.mjs`: a duração por quem aplicou (Ficha sozinha igual a antes, fim do turno do aplicador, pulado, removido, Desfazer).
- `asserts/t-encontro-atualizar-ficha.mjs`: o Atualizar da Ficha da 2.5.2 e da cópia do Afty.
- `asserts/t-rota-encontros.mjs`: o endereço dos Encontros (rota pelo prefixo, ida e volta do caminho, caminho de fora devolve null, origem
  da Sala só das quatro rotas e do mesmo código, módulo FOLHA).
- `asserts/t-encontro-rework-modelo.mjs`: a etapa 2 do rework (marcador com Vida, pilha do Mestre, Começar com vazias, Registro em ordem
  com lotes no mesmo milissegundo, Voltar Turno com durações e conflitos, Reabrir exato e sem retorno, evento da Sala, Criaturas Base).
- Os demais `asserts/t-vtt-*.mjs` e `t-sala-*.mjs` (mapa e Sala modelo 2) estão na tabela de `asserts/LEIA.md`.
- `asserts/t-sala-projecao.mjs`, `t-sala-cliente.mjs`, `t-sala-telas.mjs`, `t-sala-jogador.mjs`: os cortes por visão (com o SQL), o cliente, a lógica das telas
  e as escritas do jogador.

- `asserts/t-encontro-unificado.mjs`: interface e motores, modelo, redutor novo contra o antigo na
  mesma luta, operações, pedidos, Desfazer relativo, ações em grupo (os seis verbos em valores literais),
  histórico, listas e inventários, carga em processo limpo e texto dos arquivos.
- `asserts/t-encontro-252-porte.mjs`: o porte da conta da 2.5.2: casos de ouro escritos a mão (RD, Guarda Inabalável, PV e PE
  temporário por fonte, Alma, Ignorar RD, Resistência, Suscetível, Desafiando a Morte, contador de erros, ativar regra, gatilhos),
  equivalência contra as funções puras da 2.5.2, Desfazer com PV temporário, e uma luta mista inteira pelo redutor.
- `asserts/t-vida-temporaria-afty.mjs`: o PV Temporário dado à mão no jogador e na criatura do Afty (fonte `Ajuste Manual`),
  teto, soma com as outras fontes, absorção, vital negativo e Desfazer pelo Encontro.
- `asserts/t-vida-temporaria.mjs`: a reserva de PV Temporário da 2.5.2: maior e teto, ordem de absorção, excedente passando
  de zero, Alma, Reset, resumo, e dar, bater e Desfazer pelo Encontro.
- `asserts/t-encontro-migracao.mjs`: conversão da 2.5.2 e do Afty de antes, duas rodadas sem
  duplicar, edição que sobrevive, apagado que não volta, cota, lista ilegível, leitura na memória
  sem gravar, dois aparelhos e a nuvem.

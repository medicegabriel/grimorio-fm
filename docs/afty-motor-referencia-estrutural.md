# Referência estrutural do motor Afty (para mudança de código, não de addon)

Documento de handoff para uma sessão que vai mexer no **motor** (arquivos `src/systems/afty/*.js`
e `AftyCreatureBuilder.jsx`), não no conteúdo de um addon. Densidade alta, pouca prosa — é para ser
colado no início de outra conversa.

**Não duplica dois documentos que já existem e são mais completos no assunto deles:**
- `docs/afty-addons.md` — a camada de Addons inteira (famílias, `permite`/`libera`/`substitui`,
  namespace, `estadosCombate`/`funcionamentos`/`feiticos` de addon). Leia aquele para AUTORIA de
  addon; este documento é para mexer no motor que os addons consomem.
- `docs/afty-status.md` — devlog cronológico sessão a sessão. Este documento é o oposto: um corte
  transversal, sem data, do que já é verdade hoje.

---

## 1. Os três sistemas, um código só

Uma SPA Vite+React. `creature.rulesVersion` define o sistema da ficha. A rota decide apenas o padrão de uma ficha nova:

| Rota | Sistema | Chave de storage |
|---|---|---|
| `/` | Grimório 2.5.2 (o livro oficial, **somente-leitura** — não é para editar) | `fm_*` |
| `/Afty` (case-insensitive) | Criatura mestre — homebrew "Afty" por cima do 2.5.2 | `fm_*_afty_v1` |
| `/Player` | Ficha de jogador, mesmo código do Afty, com `rulesVersion: "player"` | mesma base, chaves isoladas |

`/Afty` e `/Player` rodam o MESMO `deriveAfty`/`AftyCreatureBuilder`, diferenciados pelo sistema
definido por `creature.rulesVersion` (ver `sistemaDaFicha()` e `regraDo()` em `afty-sistema.js`). Uma mudança de motor pega os dois; use
`regraDo(sistema, chave)` quando o comportamento tiver que divergir (ex.: `passivaCustaPeMaximo`:
`"afty"` não cobra PE Máximo da Passiva, `"player"` cobra o dobro do nível).

O 2.5.2 (`/`) é read-only por decisão do projeto: NUNCA editar `src/components/fm-*` ou
`src/data/enciclopedia-digital-*.json` para corrigir uma regra — correções de regra do livro dentro
do Afty são feitas por Addon com `substitui`, nunca no raw.
As poucas exceções aceitas em `src/components/` (parâmetro opcional com o padrão de hoje, leitura
de campo que a 2.5.2 não tem, ou mudança que o autor pediu) estão listadas em `AGENTS.md`.

---

## 2. ⚠ O INVARIANTE MAIS CARO DO REPOSITÓRIO: ordem de módulos

`asserts/t-ordem-modulos.mjs` existe porque em 2026-09-02 o app inteiro caiu em tela branca com
`Cannot access 'ARMA_GRUPOS' before initialization`, e **nenhum dos milhares de asserts pegou**
(eles importam `afty-derive.js` primeiro, que resolve o ciclo na ordem que funciona; o navegador
entra por outra porta).

Existe um ciclo real e antigo no grafo de imports:
```
afty-equipamentos -> afty-efeitos -> afty-combate -> afty-habilidades -> afty-equipamentos
```
Ele só não estoura porque certos módulos são **FOLHA** (zero imports, carregam sozinhos em
qualquer ordem) e por convenção entram primeiro. `t-ordem-modulos.mjs` testa isso de duas formas:
sintaticamente (grep no próprio texto do arquivo por linhas `import`) e comportamentalmente
(cada folha importada sozinha, em processo limpo, tem que carregar sem erro).

**As folhas de hoje (zero imports, NUNCA acrescente um) — lista viva em `t-ordem-modulos.mjs`:**

| Arquivo | Por que é folha |
|---|---|
| `afty-defesas-dano.js` | a aba de Defesas entra cedo no builder |
| `afty-catarse.js` | o painel da Loja de Catarse entra cedo no builder |
| `afty-carteira.js` | a aba entra cedo no builder **e** `afty-addons.js` a importa (um import novo aqui viraria ciclo, não seta de mão única) |
| `afty-niveis-dano.js` | `afty-criacao-armas` depende dela e `afty-equipamentos` depende do `afty-criacao-armas` |
| `afty-pericias-catalogo.js` | os três catálogos de requisito a chamam |
| **`afty-schema.js`** | **"todo mundo cria ficha em branco"** — é a fábrica base, importada de quase todo lugar |
| `afty-dsl.js` | o avaliador não pode depender de conteúdo |
| `afty-sistema.js` | `regraDo()` é lido de dentro dos catálogos |
| `afty-invocacoes-tipos.js` | as regras por tipo de invocação, os estados de mesa e a contagem em campo: o resolvedor, o derive e a sessão de mesa leem, e a sessão não pode importar o resolvedor (2026-09-30) |
| `afty-invocacoes-caracteristicas.js` | o catálogo de Características de Invocação: o resolvedor e a família de addon o leem (2026-09-30) |
| `afty-estilo-sombras-catalogo.js` | o catálogo da Expansão do Novo Estilo das Sombras (regra, progressão, efeitos, modificações de Aptidão): o resolvedor do Estilo, o validador de pacote em `afty-addons.js` e a Ficha Final o leem (2026-10-04) |
| `afty-posturas-catalogo.js` | as Posturas de Combate: o `afty-combate` monta o `POSTURA_OPCOES` com elas no escopo de módulo, e a Ficha G2 entra no ciclo pelo `afty-habilidades`, que as reexporta (2026-11-21) |

**Regra prática:** antes de adicionar `import` no topo de qualquer um destes arquivos, rode
`node asserts/t-ordem-modulos.mjs`. Se precisar mesmo de um dado externo dentro de uma dessas
folhas, o padrão certo é o INVERSO: criar a função nova NUM MÓDULO QUE JÁ IMPORTA A FOLHA (ou um
módulo novo que importa a folha) e trocar os call-sites para chamar o wrapper, nunca fazer a folha
importar algo. Foi assim que `afty-extras-nativos.js` resolveu precisar de `funcionamentosDaFicha`
(de `afty-schema.js`) sem tocar no arquivo folha: `funcionamentosComNativos()` mora no módulo novo,
e os 4 consumidores reais (`afty-efeitos.js:efeitosDaTecnica`, `AftyCreatureBuilder.jsx`,
`AftyFicha.jsx`, `PainelDeCombatente.jsx`) chamam o wrapper no lugar da função crua.

**A porta muda com a tela (2026-11-21).** Desde a E10 a abertura do App não alcança o motor, então a primeira tela sob demanda
decide por onde o ciclo é avaliado. O criador, a lista de Encontros e a Sala entram pelo `afty-efeitos`, a Ficha G2 e a Clássica
pelo `afty-habilidades` (por `ui/armas-transformaveis`, `ficha-sessao` e `afty-concessao`). Entrar pelo `afty-habilidades` fazia o
corpo do `afty-combate` rodar antes do dele e quebrava no `POSTURAS_DE_COMBATE`, até a folha nova. O `t-app-entradas.mjs` acha,
pelo grafo, o módulo por onde cada `import()` do `src/` entra no ciclo e carrega cada um sozinho.

**Verificação obrigatória em qualquer mudança de import**: `node asserts/t-ordem-modulos.mjs`
sozinho já pega 90% dos problemas — é rápido e não precisa de browser.

---

## 3. O pipeline: `deriveAfty(creature, opcoes)`

Função pura e síncrona em `afty-derive.js` (4000+ linhas). Desde 2026-10-07 ela roda dentro do
ESCOPO DA FICHA (`comEscopoDaFicha`, afty-addons.js): o catálogo enxerga os acréscimos de todos os
addons do mundo e só os REMENDOS (`substitui`) dos pacotes que esta ficha carrega. É a camada da
criatura da seção 3 do docs/afty-addons.md, e é o que impede o remendo de um combatente de mudar o
número do vizinho no Encontro misto. Recebe a ficha crua e devolve TODOS os
números derivados (`hp`, `pe`, `defesa`, `testes.{pericias,resistencias,ataques}`, `dano.entradas`,
`combate`, etc.). Chamada em 8 pontos (builder, Ficha Final, Encontro, ...). `opcoes` carrega o que
só existe em JOGO e não na criação: `opcoes.almaAtual` (Integridade da Alma corrente, vira a
variável DSL `alma_atual`), `opcoes.concedido` (concessão de sessão do Mestre),
`opcoes.exaustaoTecnica` (a Exaustão de Técnica da Expansão, que trava os Feitiços).

Estágios (ordem importa, cada canal só existe a partir do estágio dele):
1. **Pré-contexto** — atributos base, ND, patamar, `nivelAptidao` direcionado.
2. **MONTANTE**: Treinamentos (`afty-treinamentos.js`), origem, clã, Anatomia, Gerais, Catarse,
   Espinho, Votos e Modificações Corporais. SEM contexto de combate. Desde 2026-10-03 o efeito
   cujo `quando` ou `expr` lê a bancada DESCE ao estágio principal (`separarEfeitosDeBancada`,
   afty-efeitos.js), salvo os canais lidos cedo (`CANAIS_LIDOS_NO_MONTANTE`: vagas, pontos de
   Aptidão e os do pré-contexto). A etapa de Treinamento escrita como `{ canal, expr }` passa o
   `quando` adiante e desce do mesmo jeito (conferido em 2026-11-24 pelo `t-homebrew.mjs`). Desde
   2026-11-24 a arma empunhada (`desarmado`, `arma_marcial`, `arma_pugilato`) também faz descer: o
   contexto reduzido as declarava com zero e o efeito ficava preso aqui sem nunca somar.
   Habilidades/Talentos/Aptidões AINDA NÃO existem neste estágio (`contar()` e `tem_*` devolvem 0,
   e o efeito que os lê desce).
3. Resolução de Habilidades/Talentos/Aptidões/Especializações.
4. **Motor de Automação**: `efeitosDaTecnica(creature)` (afty-efeitos.js) coleta
   `funcionamentosDaFicha(creature)` (principal, adicionais do jogador e Funcionamentos de addon) e
   monta `{canal, expr, origem, nome, exclusivo: "funcionamentoBasico", alvo, quando, duracao}` por
   linha. Os três recursos nativos (Aliados, Alma, Comidas) entram por outra coleta,
   `efeitosDosBuffsNativos()`, SEM `exclusivo` (conferido no código em 2026-10-07). A coleta
   DESCARTA em silêncio entrada inválida: quem barra é o editor e, para addon, o portão de
   instalação (`validarPacote` confere canal, `expr` e `quando` desde 2026-10-07).
5. Aplicação de efeitos por canal (`aplicarEfeitos`/`valorCanal`), com `resolverExclusivos` para
   canais que competem em pool (seção 5).
6. Cálculos finais: PV, PE, Defesa, CD, RD, Testes, Dano (`resolveDano`), Cura, etc.

**`combate`** é a "bancada de balanceamento" (não um rastreador de combate de verdade): um objeto
`{ ativo, ...estados }` só lido se `combate.ativo` for truthy — `resolveCombate` (afty-combate.js)
devolve **tudo zerado** (`zerado`) se `!ativo`, então NENHUM estado de bancada (nem addon nem
nativo) conta fora de "Em Combate". Exceção: efeitos que leem variáveis que NÃO são estado de
bancada (ex.: `alma_atual`, que vem de `opcoes.almaAtual` e não de `combate`) continuam valendo
sempre, dentro ou fora de combate — é assim que a penalidade automática de Alma funciona sem
precisar ligar nada.

---

## 4. O catálogo `COMBATE_ESTADOS` × `estadosExtras`: a distinção que mais confunde

`afty-combate.js` exporta `COMBATE_ESTADOS`, o catálogo NATIVO de controles da bancada (Empolgação,
Posturas, Brutalidade, ...). **Toda linha do catálogo PRECISA de um "dono"**:
`requerHabilidade` / `requerTalento` / `requerAptidao` / `requerEscolha` — a linha só aparece se a
CRIATURA tiver aquela habilidade/talento/aptidão/escolha. O filtro em
`AftyCreatureBuilder.jsx` (`SimulacaoCombateCard`) é:
```js
const temDono = e.requerEscolha ? ... : e.requerTalento ? ... : e.requerAptidao ? ... : temHabilidade(e.requerHabilidade);
```
— **sem dono, a linha do catálogo NUNCA aparece.**

Para estados que não representam algo que a criatura TEM (um companheiro, uma refeição, o estado da
própria alma, ou qualquer coisa de addon), existe `combate.estadosExtras`: uma lista à parte,
alimentada em `afty-derive.js` (`estadosExtras: [...equip.estadosUnica, ...estilo.estados,
...estadosConjurador, ...estadosAptidoes, ...estadosAddon, ...estadosVislumbre,
...ESTADOS_NATIVOS_EXTRAS]`), com filtro **INVERSO**: quem não declara dono APARECE (comentário no
código, 2026-09-07): *"no catálogo, quem não declara dono não aparece; no extra, quem não declara
dono aparece."*

**Regra de decisão ao adicionar um controle de bancada novo:**
- Representa uma habilidade/talento/aptidão que a ficha compra? → `COMBATE_ESTADOS`, com `requer*`.
- Representa algo externo (aliado, comida, clima, o que for) sem pré-requisito de ficha, e deve
  estar disponível pra TODA criatura sem precisar instalar nada? → nova entrada em
  `ESTADOS_NATIVOS_EXTRAS` (`afty-extras-nativos.js`), concatenada em `estadosExtras`.
- Representa a mesma coisa mas só para quem instalou um addon específico? → `estadosCombate` dentro
  do JSON do addon (ver `docs/afty-addons.md`), que vira `estadosCombateDeAddon(creature, nivel)` e
  entra em `estadosExtras` do mesmo jeito, com namespace do pacote.

`afty-extras-nativos.js` é o precedente do terceiro caso virando o segundo: Aliados/Alma/Comidas
nasceram como addon (2026-09-12) e foram promovidos a nativo porque o pedido era "todo mundo tem,
sem instalar nada" — a estrutura interna (`estadosCombate`-shape, `funcionamentos`-shape, nomes de
variável) foi preservada 1:1, só a fonte mudou de `creature.addons` para uma constante no código.

---

## 5. Pools exclusivos (`FAMILIAS_EXCLUSIVAS`, afty-efeitos.js)

Algumas famílias de efeito NÃO SOMAM entre si — só o "vencedor" conta. `chaveExclusiva(canal, alvo,
sinal)` agrupa por canal+alvo+sinal (positivo e negativo do MESMO canal/alvo NÃO competem entre si:
dois grupos separados). Dentro do grupo, `resolverExclusivos` escolhe o maior valor absoluto (o
"melhor bônus" ou a "pior penalidade") e marca os demais como `suplantado` (não descartados — o
painel de fontes mostra que perderam).

**O bloco (`blocoExclusivo`, 2026-10-11).** Linhas do mesmo grupo com o mesmo `blocoExclusivo` viram
UM candidato da disputa: a melhor linha de cada `origem` dentro do bloco, somadas. O candidato
inteiro ganha ou perde junto, e cada linha dele aparece no hover. Hoje só as Técnicas de Estilo da
Expansão usam (`estiloTecnicas`): várias ligadas ao mesmo tempo somam o mesmo bônus entre si, e o
total ainda disputa com o Feitiço Auxiliar e o resto do pool. Linha sem bloco disputa sozinha, como
sempre.

Famílias de hoje (nove, conferidas em 2026-10-27): `habilidadeUnica`, `feiticoAuxiliarPassivo`,
`shikigamiCaracteristica`, `feiticoAuxiliarAtivo`, `shikigamiAcao`, `estiloSombra`,
`funcionamentoBasico`, `segundaHabilidadeUnica` (do addon de Forja) e `tecnicaMarcial` (a Passiva e o Auxiliar da
Técnica Marcial do Restringido, `grupoJogador: "feiticos"`). O canal `vagasMarcial` é a vaga exclusiva dela. Na criatura o pool é
único; no jogador cada família cai no `grupoJogador` dela (divergência `poolExclusivo`).

Fora das famílias existe o `grupoNaoAcumula`: cópias do MESMO benefício de fontes diferentes disputam
num grupo próprio (Implemento Marcial do Lutador e do Combatente) e somam com o resto. A opção de
escolha que declara `naoAcumulaEntreFontes` ganha esse grupo sozinha (`coletarEfeitosDeEscolha`,
2026-10-07): o mesmo Estilo de Combate pelo Repertório e pelo Adepto rende uma vez.

O `atributo` resolve em dois estágios, e o vencedor do segundo rende só o que passa do primeiro: o
detalhe dele guarda esse rendimento em `valor` e o valor da fonte em `declarado` (2026-10-07), para
as parcelas do hover fecharem o número grande.

**`funcionamentoBasico`** é a mais relevante para addons: TODA linha de `efeitosDaTecnica` (o
principal, os adicionais do jogador e os de addon) carrega `exclusivo: "funcionamentoBasico"`. Os
três recursos nativos (Aliados, Alma, Comidas) NÃO entram nesse pool: eles vêm de
`efeitosDosBuffsNativos()`, sem `exclusivo`, e somam com o Funcionamento.

---

## 6. DSL (`afty-dsl.js`, cópia própria do `fm-dsl.js` do 2.5.2 — nunca editar o 2.5.2)

- Aritmética, comparações (`==`, `>=`, ... devolvem 1/0), `&&`/`||`, `metade()`, `dobro()`, `max()`,
  `min()`, `piso()`, `arredonda()`, literal de texto (só como argumento de função).
- `contar("tag")` conta entradas marcadas com aquela tag (escrita no addon, ou automática por
  família/especialização). Devolve 0 no estágio MONTANTE (Habilidades ainda não existem).
- Toda variável do vocabulário é `snake_case`; um id de estado de bancada vira variável via
  `varDoEstado = normalizarVariavel` (`afty-dsl.js`): separa camelCase, lowercase, não-alfanumérico
  vira `_`. Um estado `tipo: "opcao"` com id `X` e opções `a`/`b` gera `X` (booleano: alguma opção
  selecionada) + `X_a` + `X_b` (uma booleana por opção). `tipo: "multi"` gera `X` (contagem de
  selecionados) + uma booleana por opção. Isso é o que faz addon virar nativo (ou vice-versa) sem
  reescrever fórmula: o nome final da variável só depende do `id` final, não da origem.
- Famílias de booleana declaradas a zero pelo vocabulário: `tem_<id>` (Habilidade, Talento, Aptidão e,
  desde 2026-10-12, Característica Amaldiçoada), `opt_<aptidão>_<valor>` (escolha de Aptidão) e
  `opcao_<id>` (opção escolhida numa escolha de origem ou de clã, 2026-10-12, também no montante). Os
  contadores de origem (`contadoresOrigem`) entram como `<pacote>_<id>`, sempre, dentro ou fora de
  combate. O Feitiço vinculado de pacote (`feiticosVinculados`, 2026-10-16) entra como
  `<pacote>_<id>_ligado`, 1 só com o Feitiço no ar em combate. Os canais `nivelFeitico` e
  `rodadasFeitico` são lidos depois do montante (`bonusPorFeitico`) e chegam ao calculador do
  Feitiço pelo `ctx.bonusFeitico`.
- O `alvo` de um canal de fonte de dano aceita escopos da linha (`arma`, `basico`, `cat:`, `grupo:`,
  `prop:`, `tipo:`, `atq:`, `empunho:duas_maos`, `treinada`), e um alvo com `|` vale para a linha que
  responde a qualquer uma das partes, uma vez só (`valorCanalEscopos`). Detalhes em
  `docs/automacao-dsl.md`.
- Efeito = `{ canal, expr, alvo?, quando?, duracao? }`. `quando` é a condição (0/1) que liga/desliga
  o efeito; sem `quando` conta como sempre ligado. Existem as constantes de vocabulário `sempre: 1`
  e `nunca: 0` para quem quer escrever isso explicitamente na UI (histórico: `""` no campo Quando
  virava 0 = desligado, contra-intuitivo, por isso as duas palavras existem).
- `dadosDano` (dado que acompanha o tamanho da LINHA de ataque) vs. `dadosNomeados` (dado de
  TAMANHO PRÓPRIO, não muda nunca — "1d6 de dano", "+2d10"): usar `dadosNomeados` sempre que a regra
  cita um dado com tamanho fixo no texto, com `alvo: "d4".."d12"` e `expr` = quantos. Histórico: até
  2026-08-31 esse segundo caso virava a MÉDIA do dado dentro de `danoBonus` (1d6 = 3), o que dava
  conta certa e ROLAGEM ERRADA na tela — bug repetido em 2026-09-12 nos golpes de Aliados
  (Combatente/Disparador/Elementalista/Assassino) e corrigido do mesmo jeito.

---

## 7. Verificação — o que rodar antes de dar qualquer trabalho por pronto

1. **`node asserts/t-ordem-modulos.mjs`** — pega quebra de ciclo de import em segundos.
2. **Suíte inteira**: `npm run asserts`, com processo isolado por arquivo e compatibilidade com Windows. A linha de entrada do G00 em 2026-10-05 passou 153 arquivos e 9.038 asserts. Veja a validação final no registro do G00.
3. **Syntax check rápido de um arquivo**: `npx esbuild <arquivo> --bundle=false --outfile=/tmp/x.js`
   (sem `--loader`, o esbuild infere pela extensão; com `--loader=jsx` sem mapa de extensão só
   funciona lendo de stdin).
4. **Browser real**: `npm run dev` (porta 5173), abrir `http://localhost:5173/afty` (não a raiz —
   a raiz é o 2.5.2 read-only). Depois de editar um arquivo pesado (`AftyCreatureBuilder.jsx`,
   `afty-schema.js`), se o console mostrar `Cannot access 'X' before initialization`, MATE o
   processo do Vite e suba de novo antes de confiar no erro — HMR acumula estado quebrado depois de
   várias edições e o erro pode ser fantasma; só um processo limpo prova se é de verdade (ver seção
   2 — foi assim que se confirmou que importar `afty-extras-nativos.js` dentro de `afty-schema.js`
   quebrava de verdade, e não era só ruído de HMR).
5. Escrever um teste novo em `asserts/t-<nome>.mjs` seguindo o padrão dos existentes (import via
   `register()` com o shim de extensão, ver qualquer arquivo da pasta) é mais barato e mais
   confiável que só testar no browser — o teste fica de regressão depois.

---

## 8. Fidelidade ao livro (Feiticeiros & Maldições v2.5.2)

Fonte vigente desde 2026-10-05: o Markdown `C:/Projetos/Grimorio/F&M 2.5.2 - Livro de Regras.md`, fora do repositório, com SHA-256 `1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a`. A página citada é a impressa, pelo último marcador `<!-- página N -->` acima do trecho. O PDF `public/docs/F&M 2.5.2 - Livro de Regras.pdf` serve só para desempate documentado, e o Grimório das Maldições continua em PDF. Protocolo em `docs/revisao-automacao/LEIA.md` e localização por item em `docs/revisao-automacao/fontes.json`.

Nesta campanha, métrica ausente ou ambígua exige decisão do autor antes de uma fórmula nova. A extrapolação histórica dos Passivos deve ser examinada no lote proprietário, com sua decisão vigente; não autoriza inventar números nem alterar balanceamento neste G00.

---

## 9. Arquivos-chave, por responsabilidade

| Arquivo | Responsabilidade |
|---|---|
| `afty-derive.js` | pipeline inteiro, `deriveAfty` |
| `afty-schema.js` | fábrica de ficha em branco, `funcionamentosDaFicha` cru — **FOLHA, zero imports** |
| `afty-efeitos.js` | canais (`EFEITO_CANAIS`), `efeitosDaTecnica`, pools exclusivos |
| `afty-efeitos-conteudo.js` | efeitos de cada Habilidade/Talento/Aptidão do catálogo raw |
| `afty-ataque-concentrado.js` | seleção dos dados elegíveis, soma das metades antes do piso e quantidades por modo de dano, depois de Auxiliares e Aptidões |
| `afty-combate.js` | `COMBATE_ESTADOS` (catálogo nativo com dono), `resolveCombate`, `combateDslVars` |
| `afty-extras-nativos.js` | estados/funcionamentos SEM dono, embutidos (Aliados/Alma/Comidas) |
| `afty-addons.js` | registro de famílias, namespace, `estadosCombateDeAddon`, `permite`/`libera` |
| `afty-dsl.js` | avaliador de expressão, `normalizarVariavel` |
| `afty-recursos-addon.js` | Feitiços vinculados e contadores de sessão de pacote (`feiticosVinculadosDeAddon`, `bonusPorFeitico`, `contadoresSessaoDeAddon`). Importa só a DSL |
| `afty-feiticos.js` | calculadoras de Feitiço (Dano/Auxiliar/Curativo/Especial/Passivo), `AUX_TABELAS` |
| `afty-sistema.js` | `regraDo()`/`REGRAS`, divergência Afty×Player |
| `afty-golpe-especial.js` | as onze propriedades do Golpe Especial e a conta do custo. **FOLHA, zero imports** |
| `afty-invocacoes.js` | as invocações: regras por tipo (`regrasDoTipo`), `resolveInvocacao` em dois passes, Características, custo em partes, os compostos (Horda, Quimera, Múltiplos Núcleos, Mecha) e a Herança das Sombras |
| `afty-invocacoes-tipos.js` | `REGRAS_POR_TIPO`, os estados de mesa, `contaInvocacoesEmCampo`. **FOLHA, zero imports** |
| `afty-invocacoes-caracteristicas.js` | o catálogo de Características de Invocação (Modificadoras, Intrínsecas, Auras). **FOLHA, zero imports** |
| `ficha/ficha-sessao.js` | a sessão de mesa: estado de cada invocação, entrada em campo com PE, quedas por tipo, compostos, rodadas e descanso |
| `ficha/ficha-uso-estado.js` | o estado salvo em `sessao.uso` (anel de ids de operação, usos ativos, pendências do próximo ataque, sequência, ações, concentração) e suas transições de tempo. **FOLHA, zero imports**. Guia em `docs/afty-motor-uso-combate.md` |
| `ficha/ficha-uso.js` | o contrato de uso: `usa`, `avaliaUso`, `pagaManutencao`, `encerraUso`. Identidade por `opId`, recusa com motivo, política de cobrança `manual`/`confirmada`. Descritores em `ficha-uso-clientes.js` |
| `ficha/ficha-vital.js` | o estado vital em `sessao.vital` (saldo negativo, Portas da Morte, Ferimentos Complexos) como funções puras, a tabela de ferimentos da p.314 e `avisoDoVital`. **FOLHA, zero imports**. Guia em `docs/afty-vital.md` |
| `ficha/ficha-votos-regras.js` | os Votos de Restrição (p.350 a 358): vocabulário, pesos, `validaVoto`, as contas da Restrição Congênita e a leitura dos campos novos. **FOLHA, zero imports**. Guia em `docs/afty-votos.md` |
| `ficha/ficha-votos.js` | as operações dos Votos sobre `creature.votos` (realizar, quebrar, desfazer, prazo, fim do combate, interlúdio, Contrato), com `opId` no histórico do Voto |
| `ficha/ficha-dominio-confronto.js`, `ficha-barreiras-estado.js`, `ficha-barreiras.js` | o Confronto e a Contestação entre dois participantes (manual assistido, DA-19), as paredes e Cortinas em `sessao.barreiras` (a folha de estado é importada pela sessão) e a Cesta Oca de Vime pelo contrato de uso do CL1. Guia em `docs/afty-dominio-confronto.md` |
| `ficha/ficha-invocacao-uso.js` | comandar auxílio de invocação com prejuízo por repetição, o Dano Adicional como disparo no próximo ataque, a Forma de Arma (linha de ataque do dono, reação do portador). Guia na seção CL3 de `docs/afty-invocacoes.md` |
| `ficha/ficha-morte.js`, `ficha-alma.js`, `ficha-dados-vida.js` | as operações do CL2 sobre a sessão, no contrato do CL1 (`opId`, recusa com motivo): teste de morte, Medicina e Ferimentos, teste de Integridade antes do Dano na Alma e cura de Alma com requisito de quem cura, pilha de Dados de Vida por Especialização. Guia em `docs/afty-vital.md` |
| `ficha/ficha-ataque.js`, `ficha-dano-recebido.js`, `ficha-combate-eventos.js`, `ficha-acoes.js`, `ficha-concentracao.js` | ataque com alvo e TR, dano recebido na ordem do livro, eventos e Sequência de Ataques, ações e reações, concentração. Todos sobre a sessão e nenhum importado pelo derive |
| `AftyCreatureBuilder.jsx` | UI do criador, 13k+ linhas, `SimulacaoCombateCard`, editores de Feitiço |
| `ficha/AftyFicha.jsx` | Ficha Final (uso em jogo) |
| `encontros/PainelDeCombatente.jsx` | painel de combatente no Encontro |

---

## 10. Gotchas já pagos nesta sessão (não repetir)

- `ctxTalento` em `AftyCreatureBuilder.jsx` precisa de `claId: draft.core?.origem?.cla ?? null` —
  sem isso, requisito `tipo: "cla"` bloqueia seleção de talento mesmo com o clã certo escolhido (o
  ctx de derive, em `afty-derive.js`, já tinha o campo; só o ctx da UI estava sem).
- Toda linha de `estadosCombate` (addon ou nativa) que outra linha referencia via `requerEstado`
  precisa citar o id JÁ NORMALIZADO pelo prefixo (addon: `pacote:id`; nativo: o id literal já com
  prefixo embutido, ex. `aliados_protetor`).
- Treinamento (estágio MONTANTE) não tem `quando` de verdade — só `gatilhoSessao`/`quandoProf`.
- O id de estado de bancada é global dentro de `sessao.combate`: procure o id antes de criar um.
  `golpeImpactante` é do Golpe Impactante do Restringido, e por isso as marcas sem número do Golpe
  Especial do Combatente moram em `sessao.golpeEspecial` (2026-09-24).
- Os canais de proficiência (`proficienciaTR`, `proficienciaPericia`) SOMAM as concessões: duas de
  Treinado viram Mestre. Um "caso já seja" que precise comparar com as outras fontes não cabe neles
  nem no `prof_tr_*` (que lê a marcação à mão e, no jogador, a faixa da Classe desde 2026-10-03, mas
  não as concessões do Motor). Para TR existe o `proficienciaTRCasoJa`, lido efeito a efeito pelo
  `resolveTestes` (2026-09-26).
- Uso por descanso de Habilidade é o campo `usos: { expr, recarga }` do catálogo, e não estado de
  bancada: o derive monta o máximo (`usosHabilidades`) e a sessão guarda os gastos em
  `usos["hab:<id>"]`, que o Descansar zera (2026-09-24).
- Uma "categoria (sem tabela no livro)" precisa aparecer com esse texto na label E gerar aviso
  toda vez que for usada — nunca silenciosa.
- O `custoPE` mora no passe pós-Aptidão (`CANAIS_POS_APTIDAO`), e o Feitiço lê o agregado final.
  Até 2026-10-08 o agregado final só recebia o canal pelo estágio 2, e as linhas do estágio
  principal (a redução de um Funcionamento, o −DOM da Expansão no ar) sumiam caladas. O conserto
  está no `efSemCrescimento` de afty-derive.js, e o `t-tecnica-maxima-custo` o prende.
- Trava de técnica entra pelo DERIVE, nunca pela tela: a Técnica Inata bloqueada e a Exaustão de
  Técnica (`opcoes.exaustaoTecnica`, 2026-10-08) marcam cada Feitiço com `bloqueado` e tiram do
  Motor as linhas de `origem` `feitico:` e `feiticoAuxiliar:`. A Ficha e o Encontro já leem o
  `bloqueado`.
- A Expansão aberta mora no `combate` da sessão (`dominioAtivo` mais `dominioFase`), e o
  portão de todo benefício dela é `expansaoDominioNoAr` (afty-dominios.js): fase diferente de
  `ativa` não liga nada. `derived.dominios.ativoId` é a ESCOLHIDA, e `aberta` é a que está no ar.

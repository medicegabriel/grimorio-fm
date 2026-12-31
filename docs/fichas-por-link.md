# Fichas por Link

Guia e contrato da frente, escrito na etapa 0 (2026-12-02) e fechado na etapa 4 (integração e revisão cruzada, no mesmo
dia). As etapas 1 (banco), 2 (página do visitante) e 3 (diálogo do dono) trabalharam em paralelo a partir daqui, e a etapa 4
juntou as três, corrigiu o contrato onde ele estava errado e deixou o SQL pronto para colar (seção 15). O que está escrito
aqui manda. O que o código confere sozinho está em `src/nuvem/link-contrato.js`, `src/nuvem/link-projecao.js`,
`asserts/link-projecao-casos.json`, `asserts/t-link-projecao.mjs`, `asserts/t-link-leitura.mjs`, `asserts/t-link-dono.mjs` e,
fora do lançador, `supabase/prova-links-pglite.mjs`.

## 1. Objetivo

O dono de uma ficha sincronizada na nuvem clica em Compartilhar, copia uma URL e manda a um amigo. O amigo abre a ficha no
navegador, inclusive no celular, sem conta, sem Sala, sem Comunidade e sem JSON.

- O link não é listado em lugar nenhum e é só leitura.
- Cada abertura mostra a última versão sincronizada.
- O dono pode revogar o link. Gerar um novo invalida o anterior para sempre.
- A página recebe só o necessário para desenhar a ficha.

### Fora da V1

Coedição, transferência de posse, importar a ficha recebida, tempo real (a página não se atualiza sozinha), expiração,
mais de um link por ficha, link de Encontro ou de biblioteca, e a ficha da 2.5.2.

## 2. Arquitetura

```
 DONO (logado, Google ou Discord)                         VISITANTE (sem conta)
 ┌──────────────────────────────┐                         ┌───────────────────────────────┐
 │ Ficha G2                     │                         │ /Ficha/<token>                │
 │  └ botão Compartilhar (E3)   │                         │  FichaPorLink.jsx (E2)        │
 │     └ CompartilharFicha.jsx  │                         │   tokenDoCaminho()            │
 │        link-dono.js          │                         │   fetch POST /rest/v1/rpc/    │
 └──────────┬───────────────────┘                         │     ler_ficha_por_link        │
            │ supabase-js, JWT do dono                    │   mesclaFichaAfty, addons     │
            │ link_da_ficha / criar / trocar / revogar    │   AftyFichaG2 só leitura      │
            ▼                                             └──────────────┬────────────────┘
 ┌──────────────────────────────────────────────────────────────────────┴────────────────┐
 │ SUPABASE (E1)                                                       chave anon, sem JWT │
 │  public.fichas (RLS só do dono, nada muda)                                               │
 │  link_interno.links (fora da Data API, ninguém lê direto)                                │
 │  RPCs security definer: as quatro do dono (authenticated) e ler_ficha_por_link (anon)    │
 │  ler_ficha_por_link: token -> link -> linha viva -> elegível? -> projeção -> jsonb       │
 └──────────────────────────────────────────────────────────────────────────────────────────┘
 nuvem-sync.js (já existe) sobe a ficha 3 s depois da última gravação: o link sempre lê a linha da nuvem.
```

O link aponta para a FICHA (`user_id`, `chave`, `id`), e não para uma cópia. A ficha que o visitante vê é a linha de
`public.fichas` no momento da abertura, cortada pelo banco.

## 3. Modelo de Ameaça

| Quem | Lê | Grava |
|---|---|---|
| Visitante sem conta (chave anon) | só `ler_ficha_por_link(token)`: a ficha projetada de UM link ativo, ou `null` | nada |
| Qualquer conta logada | o mesmo que o visitante, para links de outros | nada nos links de outros |
| Conta anônima (convidado da Sala) | o mesmo que o visitante | nada: as funções do dono recusam com `link_conta_anonima` |
| Dono | o próprio token, por `link_da_ficha` | criar, trocar e revogar o link das PRÓPRIAS fichas |
| Ninguém pela Data API | `link_interno.links` | `link_interno.links` |

- O token é o único segredo. Quem tem a URL lê a ficha, e só ela.
- Recusa uniforme (D9): token malformado, inexistente, revogado, trocado, ficha apagada e ficha que deixou de ser elegível
  devolvem o MESMO `null`. O visitante não descobre se um token já existiu.
- A ficha sai pelo banco já cortada. A tela nunca recebe um campo que sai para escondê-lo depois.
- Força bruta: 244 bits de entropia por token. Sem limite de taxa na V1.
- Vazamento pelo endereço: a rota manda `Referrer-Policy: no-referrer` e não carrega Analytics (D10), e o token nunca entra
  em log do app nem em query string.
- Addons, inclusive cópia de pacote privado, viajam como no export JSON (D4). Quem recebe o link recebe o que a ficha carrega.

## 4. URL e Token

- Endereço: `/Ficha/<token>` (D5). A leitura aceita também `/ficha/<token>`, com ou sem barra final
  (`tokenDoCaminho`). Outras grafias do prefixo (`/FICHA/`) não valem. A URL copiada é `urlDoLink(location.origin, token)`.
- Token: base64url sem preenchimento, 43 caracteres, `^[A-Za-z0-9_-]{43}$` (`REGEX_TOKEN`), sensível a caixa.
- Gerado NO SERVIDOR com 32 bytes de dois `gen_random_uuid()`. Cada uuid v4 fixa 6 bits, então são 244 bits reais. Uma forma:

```sql
translate(rtrim(encode(decode(
  replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '='), '+/', '-_')
```

- Guardado no banco (D6), legível de volta só pelo dono, por RPC.
- Um link ativo por ficha (D7). Criar é explícito, reabrir o diálogo mostra o mesmo, trocar revoga e cria, sem expiração.

## 5. As Cinco Funções do Banco

Todas em `public`, `security definer`, `set search_path = ''`, com `revoke all ... from public, anon, authenticated` antes do
`grant`. Nomes em `RPC` e assinaturas em `ASSINATURAS` de `link-contrato.js` (os NOMES dos argumentos contam: o PostgREST acha a
função pelo corpo JSON, e os dois clientes montam o corpo por `corpoDaRpc`). As recusas do dono são
`raise exception '<código>'` (SQLSTATE `P0001`), com o código em `ERROS`. As 13 funções de apoio moram em `link_interno`, também
com `search_path` vazio e nomes qualificados, mas SEM `security definer`: rodam como quem as chama, e só as cinco de `public`
(que rodam como o dono das funções) as alcançam, porque ninguém mais tem `usage` no esquema.

| Função | Quem executa | Devolve | Recusas |
|---|---|---|---|
| `ler_ficha_por_link(p_token text) returns jsonb` | `anon`, `authenticated` | `null` ou `{ versao: 1, atualizadoEm, ficha }`, mais `sessao` quando o dono tem sessão na nuvem (D2) | nenhuma: toda recusa é `null` |
| `link_da_ficha(p_chave text, p_id text) returns jsonb` | `authenticated` | `{ token, criadoEm, atualizadoEm }` ou `null` (sem link) | `link_conta_anonima`, `link_ficha_ausente`, `link_tipo_nao_suportado` |
| `criar_link_ficha(p_chave text, p_id text) returns jsonb` | `authenticated` | `{ token, criadoEm, atualizadoEm }`. Idempotente: já havendo link, devolve o mesmo | as três |
| `trocar_link_ficha(p_chave text, p_id text) returns jsonb` | `authenticated` | `{ token, criadoEm, atualizadoEm }` com token NOVO. Sem link, cria | as três |
| `revogar_link_ficha(p_chave text, p_id text) returns boolean` | `authenticated` | `true` se havia link, `false` se não havia | só `link_conta_anonima` |

Regras comuns das quatro do dono:

1. `auth.uid()` nulo ou `coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)` levanta `link_conta_anonima` (o mesmo
   teste de `supabase/salas.sql`).
2. A linha é `public.fichas` com `user_id = auth.uid()`, `chave = p_chave`, `id = p_id`. Ausente, `apagado`, `dados` nulo
   ou `dados` que não é objeto levanta `link_ficha_ausente`.
3. Ficha não elegível (seção 6) levanta `link_tipo_nao_suportado`.
4. `revogar_link_ficha` só faz o passo 1: revogar funciona mesmo com a ficha apagada ou inelegível.

Campos da resposta do dono: `token`, `criadoEm` (quando ESTE token nasceu, muda ao trocar) e `atualizadoEm` (o
`atualizado_em` da linha da ficha, para a tela mostrar a Última Sincronização).

### Formato da hora

Toda hora do contrato (`atualizadoEm`, `criadoEm`) é ISO 8601 em UTC com milissegundos e `Z`: `2026-12-01T12:00:00.000Z`.

```sql
to_char(<coluna> at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
```

Os microssegundos são CORTADOS, nunca arredondados, nos dois lados (`horaDoContrato` em JS). Um caso prova isso.

### Onde o token mora (o que a E1 fez)

Esquema interno fora da Data API (como `sala_interno` em `supabase/salas.sql`), sem `usage` para `public`, `anon` e
`authenticated`, com RLS ligada e nenhuma política. A E1 trocou a recomendação da etapa 0 (uma linha por ficha, revogar
apagando) por uma linha POR TOKEN, que guarda o revogado:

```
link_interno.links (
  token       text primary key check (token ~ '^[A-Za-z0-9_-]{43}$'),
  user_id     uuid not null references auth.users (id) on delete cascade,
  chave       text not null check (chave in (<os quatro de CHAVES_ACEITAS>)),
  ficha_id    text not null,
  criado_em   timestamptz not null default now(),
  revogado_em timestamptz check (revogado_em is null or revogado_em >= criado_em),
  foreign key (user_id, chave, ficha_id) references public.fichas (user_id, chave, id) on delete cascade
)
unique (user_id, chave, ficha_id) where revogado_em is null   -- links_um_ativo: um ativo por ficha (D7)
index  (user_id, chave, ficha_id)                             -- links_por_ficha: serve as duas cascatas
```

- Revogar e trocar só marcam `revogado_em`. O token velho fica como chave primária: nunca é sorteado de novo e nunca volta a
  abrir. Trocar marca o ativo e grava outra linha (o `criadoEm` muda).
- Corrida: criar, trocar e revogar pegam `pg_advisory_xact_lock` por (conta, chave, ficha). A inserção ainda trata
  `unique_violation` (relê o ativo, ou sorteia de novo até três vezes) e `foreign_key_violation` (ficha apagada no meio do
  caminho, vira `link_ficha_ausente`).
- Apagar a linha de `public.fichas` (ou a conta) leva todos os links dela por cascata, revogados inclusive. O `nuvem-sync.js`
  nunca apaga linha: ele grava por upsert e marca `apagado`, então o link sobrevive ao envio de sempre. Ficha marcada `apagado`
  mantém o link, a leitura devolve `null`, e ela volta a abrir se a MESMA ficha for gravada viva de novo.
- Plano esperado da leitura: `Index Scan` em `links_pkey` (token igual, filtro `revogado_em is null`), laço aninhado com
  `Index Scan` em `fichas_pkey` (user_id, chave, id), filtro `not apagado` e a elegibilidade. Uma linha de cada lado, sem
  varredura. As funções do dono usam o índice parcial `links_um_ativo`.

### O corpo de `ler_ficha_por_link`

```
p_token nulo ou fora de ^[A-Za-z0-9_-]{43}$        -> null (sem consultar nada)
link com esse token (comparação exata, ~ e = sensíveis a caixa)
  junto da linha de public.fichas da mesma (user_id, chave, id)
nenhum, apagado, dados nulo, dados não objeto       -> null
não elegível (seção 6)                              -> null
senão jsonb_build_object('versao', 1, 'atualizadoEm', <hora>, 'ficha', <projeção>)
      mais 'sessao' = link_interno.sessao_do_link(<conta>, <id>), só quando não é null (D2)
```

`stable`. Nada de `raise` aqui: o visitante só vê `null` ou a ficha.

## 6. Elegibilidade e Projeção

### Elegível (D1)

- `chave` é um dos quatro inventários de `CHAVES_ACEITAS`: `fm_creatures_player_v1`, `fm_creatures_afty_v1`,
  `fm_creatures_eradeouro_v1`, `fm_creatures_eclesiastes_v1`. A 2.5.2 (`fm_creatures_v1`) fica fora.
- `isTemplate` e `isBuiltIn` ausentes, `null` ou `false`. Qualquer outro valor (`true`, `"true"`, `1`) barra.
  SQL: `coalesce(dados->'isTemplate', 'null'::jsonb) in ('null'::jsonb, 'false'::jsonb)`.
- O rulesVersion RESOLVIDO é `"player"` ou `"afty"`. Resolvido = o gravado ou, se ausente ou `null`, o padrão do inventário
  (`PADRAO_DO_INVENTARIO`: `player` para `fm_creatures_player_v1`, `afty` para os outros três, como o `INVENTARIOS` da
  Comunidade e o `defaultRulesVersion` do `App.jsx`). Qualquer outro valor gravado, inclusive `""`, vale como está e barra.
  Assim a ficha que grava `"2.5.2"` dentro de `fm_creatures_afty_v1` fica fora.

### Projeção

Cópia rasa da ficha SEM as chaves de topo de `CAMPOS_SAEM`, e com `rulesVersion` = o resolvido quando ele falta ou é
`null` (a página do visitante não tem rota para carimbar, e um jogador sem o campo sairia derivado como criatura). Tudo que
não está em `CAMPOS_SAEM` viaja, inclusive campo desconhecido: é remoção, não lista branca. SQL:

```sql
(dados - array['id','folderId','createdAt','updatedAt','editLog','isBuiltIn','isTemplate','narratorNotes',
               'combatState','combate','buffsSessao','imitacaoAtivarAoSalvar','pacotesRecebidos'])
|| case when dados->'rulesVersion' is null or dados->'rulesVersion' = 'null'::jsonb
        then jsonb_build_object('rulesVersion', <padrão do inventário>) else '{}'::jsonb end
```

A lista no SQL e a `CAMPOS_SAEM` do JS são idênticas. Mudou uma, muda a outra no mesmo lote.

### Classificação dos campos de topo

Critério: SAI quando a G2 e o `deriveAfty` não leem o campo E ele é dado de conta, aparelho, organização da biblioteca,
nota do narrador, estado de jogo ou bancada. VAI quando a G2 ou o derive leem. "Lido" quer dizer lido em qualquer módulo que
a G2, o `afty-derive.js`, o `afty-schema.js` (a mescla) ou os `afty-addons*.js` alcançam. O `t-link-projecao.mjs` prova o
comportamento: a ficha projetada deriva os mesmos números da original sem bancada e sessão.

**Saem (13)**

| Campo | Motivo | Prova |
|---|---|---|
| `id` | identidade no aparelho e na conta. A página usa o token como chave | fechado antes da E0 |
| `folderId` | organização da biblioteca | fechado antes da E0, só o `App.jsx` lê |
| `createdAt`, `updatedAt` | carimbo do aparelho. A hora mostrada é o `atualizadoEm` do servidor | fechado antes da E0 |
| `editLog` | histórico de edições do dono | fechado antes da E0, só o `App.jsx` grava |
| `isBuiltIn`, `isTemplate` | organização da biblioteca. Só passa ficha sem a marca | fechado antes da E0 |
| `narratorNotes` | nota do narrador | fechado antes da E0, nenhum leitor em `ficha/` nem no derive |
| `combatState` | estado de jogo (D2) | fechado antes da E0. A mescla repõe o vazio |
| `combate` | bancada de balanceamento. A G2 deriva com o `combate` da SESSÃO | fechado antes da E0. A mescla repõe o vazio |
| `buffsSessao` | sessão (D2). A Ficha injeta os buffs da sessão na hora de derivar e nunca grava o campo | `ficha-buffs.js`, `ponte.js`, `AftyFichaG2.jsx`: sempre `{ ...ficha, buffsSessao: s.buffs }` |
| `imitacaoAtivarAoSalvar` | bancada do criador, apagada antes de gravar | `delete creature.imitacaoAtivarAoSalvar` no `handleSave` |
| `pacotesRecebidos` | PROVISÓRIO, pergunta 1 da seção 13. Biblioteca de pacotes de outros jogadores, com o nome do personagem emissor (`emissor.nome`) e o id dele. O derive não lê, e a instância ativa mora na sessão (`sessao.buffs`, `rec: true`), que não viaja | `pacotes-aliados.js` (cabeçalho, itens 2 e 3), lido só pela aba Efeitos (`efeitos/recebidos.js`) |

**Vão (todo o resto)**

| Campo | Motivo | Prova (quem lê) |
|---|---|---|
| `system`, `rulesVersion`, `name` | identidade e regra da ficha | `afty-sistema.js`, toda a G2 |
| `mesa` | regra da Guilda (Era de Ouro) | `mesaDaFicha` em `era-de-ouro.js`, `regraDaMesa`, hidratação dos nativos |
| `edicaoDeRegras` | regra do Eclesiastes | `ehFichaEclesiastes` em `eclesiastes/regras.js`, lido no derive |
| `regimeAlma` | sem a marca, a mescla injeta o addon da Alma antiga e muda os números | `comAlmaLegada` em `afty-alma-regime.js`, chamado pela mescla e pelo derive |
| `portraitUrl`, `portraitFocus` | retrato (D3) | `ficha/efeitos/pecas.jsx`, `AbaInvocacoes.jsx` |
| `aparencia` | tema (D3) | `ficha/ficha-tema.js` |
| `preferenciasFicha` | densidade, favoritos e ordem da ficha. Viajam no export (S-34) | `ficha/ficha-preferencias.js`, `AftyFichaG2.jsx` |
| `core`, `alma`, `qntPE`, `attrMethod`, `attrLimite`, `attributes`, `attrNivel` | núcleo e atributos | `afty-derive.js` |
| `pericias`, `periciasOrdem`, `periciasPersonalizadas`, `periciaOficio`, `periciaOficios`, `periciasOficiosExtras`, `periciaAtributoManual`, `periciasBonus`, `periciaAtributo`, `resistenciasProf`, `trDaClasse`, `trSegundo`, `trAtributoManual` | perícias e testes (`periciaOficio` é o formato antigo que a mescla migra) | `afty-pericias.js` pelo derive, `mesclaFichaAfty` |
| `ataquesProf`, `ataqueFineza`, `ataqueBasicoId`, `ataqueAtributoManual`, `armasDedicadas`, `defesasDano`, `tecnicasCombate`, `talentosConfig` | ataque e defesa | `afty-derive.js`, `afty-defesas-dano.js`, `afty-talentos.js` |
| `catarse` | Loja de Catarse, entra no cálculo | `afty-catarse.js` pelo derive e pelos addons |
| `carteira` | XP e moeda. O `nivelDaFicha` pode tirar o Nível dela | `afty-carteira.js`, importado pelo `afty-addons.js` |
| `espinho` | gravado em jogo, lido pelo pacote | `afty-espinho.js`, `afty-addons.js` |
| `forjas` | Caderno de Forja, anotação do personagem. Nenhum leitor na G2 nem no derive, mas não é conta, aparelho, nota do narrador nem bancada | `afty-forja.js`, só o criador |
| `producoes`, `vestigios` | registro de Produção de Interlúdio do personagem (CX5, ainda sem tela). Mesmo caso das forjas | `afty-producao.js`, sem importador hoje |
| `equipamentos`, `armasCustom`, `itensCustoCriados`, `revestimentosCriados`, `escudosCriados`, `acessoriosUnicos` | equipamento e o que a ficha criou | `afty-equipamentos.js` pelo derive |
| `especializacoes`, `especializacaoConfig`, `feiticos`, `feiticosEcl`, `reducoesCustoFeitico`, `estilosSombra`, `estiloFuncionamento`, `estilosDoPacote`, `habilidadesGerais`, `focosLivres`, `habilidades`, `escolhasHabilidade`, `escolhasTalento`, `talentos`, `imitacaoAprendidas`, `feiticosVinculados` | classes, habilidades e feitiços | `afty-derive.js`, `afty-feiticos.js`, `afty-estilo-sombras.js`, `afty-imitacao.js`, `afty-recursos-addon.js` |
| `invocacoes`, `origemContadores`, `hordas`, `quimeras`, `multiplosNucleos`, `servosGuerra` | invocações | `afty-invocacoes.js`, `afty-servos.js` pelo derive |
| `fundamentosPerdidos`, `aptidoes`, `aptidoesAmaldicoadas`, `aptidaoOpcoes`, `aptidaoOpcoesRepetidas`, `aptidoesExcedentes`, `armasDaOrigem`, `dominios`, `dominioAtivoId`, `treinamentos`, `treinamentoAlvos`, `treinamentoEscolhas`, `treinoEscolhaFeiticos`, `votos`, `pacto`, `modificacoesCorporais`, `tita`, `caracteristicasAmaldicoadas`, `caracteristicasAmaldicoadasAlvos`, `treinosEspeciais`, `treinoEspecialProgresso`, `focosBonus`, `bloodfeast` | origem, aptidões, treinos e votos (`pacto` é o formato antigo que a mescla converte em `votos`) | `afty-derive.js` e os módulos de cada área, `mesclaFichaAfty` |
| `statOverrides`, `formulaOverrides` | números escolhidos. `formulaOverrides` é legado, só a mescla o toca, e não traz dado sensível | `afty-derive.js`, `mesclaFichaAfty` |
| `melhoriasSuperiores`, `habilidadesLendarias`, `escolhasAltoNivel` | alto nível | `afty-alto-nivel.js` |
| `recursoProprio` | a DEFINIÇÃO do recurso (nome e máximo). O corrente mora na sessão | `recursoProprioDe` em `ficha-sessao.js` |
| `primeiroKokusen` | marca da ficha | `afty-derive.js` (`primeiroKokusen.marcado`) |
| `addons`, `addonAjustes` | os pacotes que a ficha carrega e seus ajustes (D4) | `afty-addons.js`, `afty-addons-compostos.js` |
| `pacotesAliados` | os pacotes que o PRÓPRIO suporte montou | `AftyFichaG2.jsx`, `pacotes-aliados.js` |
| `cofre` | cofre trancado: o blob cifrado viaja intacto e a ficha mostra o texto guardado como guardado | `cofreTrancado` em `afty-cofre.js`, lido pela G2 |
| `stats` | retrato dos derivados que o criador grava para as listas. Nada que o derive não recalcule | `encontros/usar-encontro.js` |

O que não entra na tabela: os campos do `creature-schema.js` (`itens`, `skills`, `saves`, `acoes`, `caracteristicas`) são
uma especificação v0 que o próprio arquivo diz não estar ligada ao app. Nenhum código os grava.

`src/home/comunidade/ficha-exemplo-comunidade.js` não é uma ficha: é o documento de seções da Comunidade, e não traz campo de
topo de ficha.

### O portão

`t-link-projecao.mjs` falha quando um campo de topo de `createBlankAfty()`, de `mesclaFichaAfty({})`, do que o `App.jsx` e a
`TelaDoJogador.jsx` gravam em jogo (`storage.update(<id>, { campo })`), do que o `useCreatureStorage.js` carimba, das marcas
(`mesa`, `edicaoDeRegras`, `cofre`, `addonAjustes`) ou do que o criador grava no rascunho (`...d, campo:`, `ficha.campo =`,
`delete creature.campo`) não estiver em `CAMPOS_VAO` nem em `CAMPOS_SAEM`. Campo novo: classifique nos dois lugares (JS e SQL)
e acrescente uma linha a esta tabela.

## 7. Os Casos

`asserts/link-projecao-casos.json`, lido pelo `t-link-projecao.mjs` e pela prova PGlite da E1
(`supabase/prova-links-pglite.mjs`). Topo: `versaoContrato`, `dono` (o `user_id` de todas as linhas) e `tokens`. Cada caso:

| Campo | O que é |
|---|---|
| `nome` | o que o caso prova |
| `linha` | `{ chave, id, dados, apagado, atualizado_em }` de `public.fichas`, ou `null` (não existe) |
| `link` | o link dessa ficha: `{ estado: "ativo" \| "revogado" \| "ausente", token }` |
| `pedido` | o token que a URL pede |
| `elegivel` | o `fichaCompartilhavel` esperado (`null` quando não há linha) |
| `aoCriar` | o código que `criar_link_ficha(chave, id)` levanta para o dono, ou `null` quando cria |
| `esperado` | a saída de `ler_ficha_por_link(pedido)`: `null` ou `{ versao, atualizadoEm, ficha }` |

Como a prova PGlite usa:

- Um caso por vez, com as tabelas limpas. Vários casos reusam o mesmo token e a mesma ficha.
- Os casos sem linha e os de inventário fora da lista (`fm_creatures_v1`) não conseguem guardar o link: a FK recusa com
  `23503` e o check com `23514`. A prova confere a recusa e depois que o esperado é `null`.
- Inserir a linha com o `atualizado_em` do caso. O gatilho `fichas_carimbo` reescreve a hora: desligue-o na prova
  (`alter table public.fichas disable trigger fichas_carimbo`) ou grave a hora depois com ele desligado.
- `ativo`: inserir o token do caso direto em `link_interno.links`. `revogado`: inserir e chamar `revogar_link_ficha` como o
  dono. `ausente`: nada.
- Comparar `esperado` sem ordem de chaves (o jsonb reordena). Os números dos casos são inteiros.
- `aoCriar`: chamar `criar_link_ficha` com o JWT do dono e comparar a mensagem do erro.

## 8. Estados do Visitante

`ESTADOS_VISITANTE` e `TEXTOS.visitante` em `link-contrato.js`.

| Estado | Quando | Tela |
|---|---|---|
| `carregando` | o pedido está no ar | "Abrindo a Ficha" |
| `pronta` | resposta `{ versao: 1, ... }` | a Ficha G2 só leitura, com "Só Leitura" e "Atualizada em" a hora |
| `indisponivel` | token malformado (sem pedido nenhum), resposta `null`, resposta que não é objeto, HTTP 4xx, ou build sem `VITE_SUPABASE_*` | aviso "Link Indisponível" e o botão "Abrir o FichaFM" |
| `sem_conexao` | falha de rede, HTTP 5xx, 408 ou 429 | aviso "Sem Conexão" e "Tentar de Novo" |
| `versao_nova` | `versao` maior que `VERSAO_CONTRATO` (página velha em cache) | aviso "Ficha de Versão Mais Nova" e "Tentar de Novo" (recarrega) |

Todo aviso usa `<AlertTriangle/>`. Nenhum estado explica o motivo da recusa (D9).

## 9. Estados do Dono

`ESTADOS_DONO` e `TEXTOS.dono`. O item "Compartilhar" do menu da Ficha G2 só aparece com `nuvemAtiva` (`nuvem-config.js`),
numa ficha que `fichaCompartilhavel(chave do inventário da rota, ficha)` aceita, e nunca na G2 embutida (Encontro, link) nem
na Sala (`naSala`).

| Estado | Quando | Tela |
|---|---|---|
| `sem_conta` | sem login | "Entre para Compartilhar" e os botões "Entrar com Google" e "Entrar com Discord". O login volta ao MESMO endereço (`destinoDoLogin`), que é a lista da rota: a Ficha mora no `history.state`, que a ida ao provedor apaga, então o diálogo NÃO reabre sozinho (pergunta 2 da seção 13) |
| `conta_anonima` | sessão anônima (convidado da Sala) ou `link_conta_anonima` | "Entre com Google ou Discord" e os dois botões |
| `enviando` | a ficha ainda não está na nuvem ou tem envio pendente | "Sincronizando a Ficha". Manda `enviar()` quando a nuvem está `pronta` e segue para `carregando` com a volta dele. Prazo de 15 s (`ESPERA_DO_ENVIO_MS`), depois `erro`. Um "N itens recusados" do lote segue como pronto: o tamanho desta ficha já foi conferido, e a recusa é de outra linha |
| `grande_demais` | `JSON.stringify(ficha).length > LIMITE_FICHA_NUVEM` (a linha é recusada no envio), conferido antes da conta | aviso "Ficha Grande Demais para a Nuvem", nenhum link |
| `indisponivel` | a função não existe no banco (PGRST202, o SQL não foi colado) ou o build não tem a nuvem | aviso "Compartilhamento Indisponível" |
| `nao_suportada` | `link_tipo_nao_suportado` | aviso "Ficha Não Compartilhável" |
| `carregando` | `link_da_ficha` no ar | "Carregando o Link" |
| `sem_link` | `link_da_ficha` devolveu `null` | "Nenhum Link Ativo" e "Criar Link" |
| `com_link` | há token | "Link Ativo", a URL, "Copiar Link" (vira "Link Copiado"), "Enviar Link" (a folha de envio do aparelho, só onde `navigator.share` existe), "Trocar Link", "Revogar Link", "Última Sincronização" |
| `confirmar_troca` | tocou em Trocar | aviso "O Link Atual Deixa de Funcionar", "Confirmar" e "Cancelar" |
| `confirmar_revogacao` | tocou em Revogar | aviso "O Link Deixa de Funcionar", "Confirmar" e "Cancelar". Depois, "Link Revogado" e volta a `sem_link` |
| `erro` | qualquer outra falha | aviso "Não Foi Possível Falar com a Nuvem" e "Tentar de Novo" |

`link_ficha_ausente` logo depois de um envio pronto vira `enviando` uma vez (a linha pode estar a caminho). Repetido, vira `erro`.
Os três extras de tela (os dois botões de provedor, "Enviar Link" e o estado `indisponivel`) foram pedidos pelo autor na etapa 3
("Contrato, com extras") e entraram no contrato na etapa 4. O "Entrar" único saiu.

### A ficha que só existe no aparelho

- Sem `nuvemAtiva`: não há botão.
- Sem conta: `sem_conta`, login e volta ao endereço da rota.
- Com conta: `enviando`, a nuvem sobe a ficha (`nuvem-sync.js`, 3 s depois da última gravação, ou `enviar()` direto) e o
  diálogo espera a fase `pronta`.
- Linha recusada por tamanho: `grande_demais`, aviso e nenhum link.

## 10. O Que a Página do Visitante Faz (E2)

1. `tokenDoCaminho(location.pathname)`. Nulo: `indisponivel`, sem pedido.
2. `fetch(`${SUPABASE_URL}/rest/v1/rpc/ler_ficha_por_link`, { method: "POST", headers: { apikey, "Content-Type":
   "application/json", Accept: "application/json" }, body: JSON.stringify(corpoDaRpc(RPC.LER, token)), cache: "no-store",
   credentials: "omit", referrerPolicy: "no-referrer" })` (`link-leitura.js`). Sem o cliente do Supabase e sem sessão (D9).
   ⚠ SEM `Authorization`: a chave do projeto é `sb_publishable_...`, que não é JWT. No `Authorization: Bearer` ela é recusada, e
   só no `apikey` o Supabase a troca pelo papel `anon`. A etapa 0 escrevia o `Bearer`, e estava errada (corrigido na etapa 4).
3. A ficha chega SEM `id`. A G2 precisa de uma chave estável: a página usa `link:<8 primeiros caracteres do token>` como `key` e
   como `id` da cópia em memória (o id nunca vai para endereço, log nem armazenamento). Nada é gravado no aparelho do
   visitante: nem ficha, nem sessão, nem rascunho, nem preferência.
4. `mesclaFichaAfty(ficha)` no cliente (repõe `combate`, `combatState` e `narratorNotes` vazios).
5. Addons antes de derivar (S-45): `aplicarAddons(unirAddons([ficha]).pacotes)`, como o `FichaDoColega` da
   `TelaDoJogador.jsx`. A hidratação de entrada (nativos da Guilda para `mesa`, Guerra nativa do Eclesiastes, compostos) é a
   `hidratarFicha` de `afty-addons-compostos.js`, que o próprio `deriveAfty` e o `addonsDaCriatura` já chamam.
6. Sessão (D2): `normalizaSessao(dados.sessao, derived)` de `ficha/ficha-sessao.js`, com `derived` = `deriveAfty(ficha)`. Entram só
   a Vida, a Energia e o total dos temporários de cada uma. Sem `sessao` na resposta, os recursos saem cheios. Passa à
   `AftyFichaG2` como `sessao` (modo embutido, que não lê nem grava a loja) com `onSessao`, `onVoltar` e `onEditar` sem
   efeito, como o `FichaDoColega` faz, e com `soLeitura` (etapa 4). Leitura congelada (D8): nada muda até recarregar.
7. `soLeitura` muda três coisas na G2 embutida: o tema do dono aparece (D3, o embutido do Encontro sai sempre no padrão), a
   Densidade e o painel Efeitos trocam só em memória (as chaves `fm_ficha_densidade_afty_v1` e `fm_ficha_painel_efeitos_v1`
   são do aparelho de quem abriu, valem para as fichas dele, e a densidade sobe na nuvem dele), e o Cofre não é oferecido no
   menu (a ficha mostra o que a G2 mostra sem a senha). A página passa `aparencia` = `temaEmBranco()` quando a ficha não traz
   tema, senão o `carregarTema` leria o tema guardado no aparelho do visitante.
8. Rota: `noindex` (cabeçalho `X-Robots-Tag: noindex, nofollow` no `vercel.json` e meta), `Referrer-Policy: no-referrer` (cabeçalho
   e meta), sem Analytics (D10). O ramo do `main.jsx` sai antes de escolher a tela: não importa `nuvem-sync` nem `nuvem-mudanca`,
   não chama `prepararNuvem`, `armazemPronto` nem `limparOrfaos`, e não monta o App. A página tem a própria cerca de erro (o
   `ErrorBoundary` do site gravaria o endereço, com o token, no aparelho de quem abriu). A página não puxa o motor antes da ficha
   chegar: `link-contrato.js` e `link-projecao.js` são folha, e o motor entra pelo `afty-derive`, sozinho e primeiro.
9. Addons e nativos: o `afty-addons.js` registra os nativos da Guilda no topo (`registrarNativos`) e a hidratação traz o pacote
   nativo do Eclesiastes, então a página alcança os dois só com os próprios imports (`t-link-leitura.mjs` confere os ids e a
   mesma Vida, Energia e Alma do dono). Uma fonte de addon composto instalada no aparelho do visitante sai só da memória
   (`removerFonteComposta(..., { persistir: false })`), para não refazer a cópia que a ficha carrega.

## 11. O Que o Diálogo do Dono Faz (E3)

- `link_da_ficha(chave, id)` ao abrir. A `chave` é o inventário de onde a ficha veio (`fm_creatures_<rota>_v1`) e o `id` é o
  da ficha.
- "Criar Link" chama `criar_link_ficha`. "Trocar Link" pede confirmação e chama `trocar_link_ficha`. "Revogar Link" pede
  confirmação e chama `revogar_link_ficha`.
- A URL é `urlDoLink(location.origin, token)`. Copiar usa a área de transferência (sem ela, o campo fica selecionado para
  copiar à mão). Nenhum token vai para log.
- Erros chegam do supabase-js com `error.message` igual ao código de `ERROS`. `PGRST202` (função ausente) vira `indisponivel`, e
  o resto (rede, sessão vencida, resposta estranha) vira `erro`.
- O corpo de cada chamada é `corpoDaRpc(funcao, chave, String(id))`.
- O diálogo chega por `telaSobDemanda` (não pelo `React.lazy` cru): o pedaço que sumiu num deploy vira a "Nova Versão" em vez de
  derrubar o App. O `link-dono.js` importa o `nuvem-sync.js`, e por isso só o diálogo o importa. O App lê a elegibilidade da
  folha `link-projecao.js`.
- No computador é uma janela com véu, foco preso, Esc e o Voltar do navegador (`useCamadaDeVoltar`). No celular é a
  `FolhaInferior`, que fecha no Voltar do aparelho. O diálogo só aparece depois de o menu desfazer a entrada dele no histórico.
- Trocar e revogar pedem confirmação, com o foco no "Cancelar".

## 12. Decisões

| Nº | Decisão |
|---|---|
| D1 | V1 aceita fichas com rulesVersion resolvido `player` ou `afty` nos quatro inventários (seção 6), sem `isTemplate` nem `isBuiltIn` verdadeiros. A 2.5.2 fica fora, inclusive a ficha que grava `"2.5.2"` noutro inventário. A projeção grava o rulesVersion resolvido quando falta |
| D2 | Sessão fora do link, menos a Vida e a Energia (2026-12-23): `supabase/migrations/20261223170000_ficha_por_link_vida_energia.sql` acrescenta `sessao: { hpAtual, peAtual, pvTempFontes, peTempFontes }` à leitura quando `public.chaves` tem a sessão da ficha. Os dois últimos trazem só a soma, como `{ "Temporários": 13 }`, porque o nome da fonte de um pacote leva o nome do aliado. Sem a linha (ou sem o SQL colado) o visitante vê recursos cheios. Prova: `supabase/prova-links-vida-pglite.mjs` |
| D3 | Retrato (`portraitUrl`, `portraitFocus`) e tema (`aparencia`) viajam |
| D4 | Autor, 2026-12-02, "Tratar como o export": a ficha viaja com os addons que carrega, inclusive cópia de pacote privado, como no export JSON e na Sala. Nenhum bloqueio nem marca nova de pacote |
| D5 | Endereço `/Ficha/<token>` |
| D6 | Token guardado no banco, legível só pelo dono, por RPC |
| D7 | Um link ativo por ficha, "Criar Link" explícito, reabrir mostra o mesmo, trocar revoga e cria, sem expiração |
| D8 | Leitura congelada |
| D9 | O visitante lê por fetch direto ao PostgREST, com recusa uniforme |
| D10 | Sem Analytics, `noindex` e `no-referrer` na rota |
| E0-1 | Só `false`, `null` ou a ausência de `isTemplate` e `isBuiltIn` deixam passar. Valor estranho barra (na dúvida, não sai) |
| E0-2 | rulesVersion gravado com outro valor, inclusive `""`, vale como está (não é trocado pelo padrão) |
| E0-3 | Formato único de hora do contrato: ISO 8601 UTC com milissegundos e `Z`, microssegundos cortados |
| E0-4 | `link_da_ficha` levanta `link_ficha_ausente` e `link_tipo_nao_suportado` como as outras, e devolve `null` só quando a ficha é elegível e não tem link. `revogar_link_ficha` só recusa conta anônima |
| E1-1 | Uma linha por TOKEN, com `revogado_em`, no lugar da linha por ficha da etapa 0. O revogado fica guardado até a ficha sair por cascata, e nunca volta a abrir |
| E3-1 | Autor, "Contrato, com extras": o estado `indisponivel`, os dois botões de provedor e o "Enviar Link". Entraram no contrato na etapa 4, e o "Entrar" único saiu |
| E4-1 | A leitura do visitante manda só o `apikey`, sem `Authorization` (a chave `sb_publishable_` não é JWT) |
| E4-2 | Os NOMES dos argumentos das cinco funções moram em `ASSINATURAS`, os clientes montam o corpo por `corpoDaRpc`, e o `t-link-projecao.mjs` compara com a migração |
| E4-3 | A G2 ganhou `soLeitura` (tema do dono, preferências do aparelho só em memória, Cofre fora). O `useEfeitosG2.js` ganhou `lembrarPainel`, opcional e ligado por padrão |
| E4-4 | "N itens recusados" no envio não vira "Ficha Grande Demais": o tamanho desta ficha é conferido antes, e o banco responde pela linha |
| E4-5 | O diálogo chega por `telaSobDemanda`, com a "Nova Versão" quando o pedaço sumiu |
| E4-6 | O diálogo não reabre depois do login: a Ficha não tem endereço próprio. O contrato prometia, e estava errado (pergunta 2) |

## 13. Perguntas ao Autor

1. **`pacotesRecebidos` no link.** A biblioteca de pacotes que o personagem recebeu de aliados traz o nome do personagem de
   quem mandou e o id dele. Sem a sessão, nada dela está ativo no link, e o derive não a lê: só a aba Efeitos lista.
   Provisório até a resposta: sai.
   - Sai (recomendado): o visitante não vê a categoria Recebidos, e nenhum nome de outro jogador viaja.
   - Vai inteiro, como no export JSON.
   - Vai sem o `emissor` (nome e id de quem mandou).
2. **Reabrir o diálogo depois do login.** Quem toca em Compartilhar sem conta entra pelo Google ou pelo Discord e volta à
   lista da rota, porque a Ficha mora no `history.state` e a ida ao provedor o apaga. Hoje a pessoa reabre a ficha e toca de
   novo em Compartilhar.
   - Deixar assim na V1 (recomendado): nada novo no App, e o caso só acontece uma vez por conta.
   - Reabrir sozinho: uma marca de uma vez no `sessionStorage` antes do login, lida pelo App na volta, que reabre a ficha
     (por `substituir`, S-27) e o diálogo.

## 14. Posse de Arquivos

| Etapa | Arquivos |
|---|---|
| E0 | `docs/fichas-por-link.md`, `src/nuvem/link-contrato.js`, `src/nuvem/link-projecao.js`, `asserts/link-projecao-casos.json`, `asserts/t-link-projecao.mjs`, `asserts/t-ordem-modulos.mjs` (só a lista de folhas), `asserts/LEIA.md` (só a sua linha) |
| E1 | `supabase/migrations/<AAAAMMDDHHMMSS>_fichas_por_link.sql`, `supabase/prova-links-pglite.mjs` |
| E2 | `src/main.jsx`, `vercel.json`, `src/nuvem/link-leitura.js`, `src/nuvem/link-ui/FichaPorLink.jsx`, `src/nuvem/link-ui/ficha-por-link.css`, `asserts/t-link-leitura.mjs`, `asserts/playwright/link-pagina.mjs` |
| E3 | `src/App.jsx`, `src/systems/afty/ficha/AftyFichaG2.jsx`, `src/systems/afty/ficha/efeitos/CabecalhoG2.jsx`, `src/nuvem/link-dono.js`, `src/nuvem/link-ui/CompartilharFicha.jsx`, `src/nuvem/link-ui/compartilhar.css`, `asserts/t-link-dono.mjs`, `asserts/playwright/link-dono.mjs` |
| E4 | todos os anteriores, depois que E1 a E3 terminarem, mais `asserts/t-app-entradas.mjs` (E2 e E3 só informam a entrada que o `import()` novo de cada uma pede) e as linhas de E2 e E3 no `asserts/LEIA.md`. De passagem, a pedido do autor ("resolver em `ficha/`"): `src/systems/afty/ficha/efeitos/useEfeitosG2.js` (só o `lembrarPainel`) |
| E5 | `docs/afty-status.md`, `docs/a-fazer.md`, `asserts/playwright/link-ponta-a-ponta.mjs` |
| E6 | `docs/nuvem-supabase.md`, `public/privacidade.html`, `src/home/novidades/notas-recentes.js`, `src/home/novidades/notas-anteriores.js`, `CLAUDE.md` |

Na Onda 1, E1, E2 e E3 trabalham na mesma pasta ao mesmo tempo. Vermelho que vem de arquivo de etapa irmã não é de quem
está rodando: cada uma roda os próprios asserts e informa, e a rodada integrada é da E4.

## 15. Portão A: o SQL que o autor cola

Arquivos, nesta ordem: `supabase/migrations/20261202191424_fichas_por_link.sql` e `supabase/migrations/20261223170000_ficha_por_link_vida_energia.sql`
(só o segundo, se o primeiro já está no banco: publique o site e cole logo depois). O agente nunca roda SQL no Supabase.

1. **Projeto.** O mesmo projeto do Supabase da nuvem pessoal, onde o `supabase/esquema.sql` já rodou (a migração usa
   `public.fichas`). Se houver um projeto de teste com a mesma nuvem, cole lá primeiro e repita no de produção.
2. **Colar.** SQL Editor, New query, cole o arquivo INTEIRO e clique em Run. É uma transação só (`begin` e `commit`): ou entra
   tudo, ou nada. Pode rodar de novo sem erro. Na primeira vez aparece UM aviso, que é esperado:
   `constraint "links_chave" of relation "links" does not exist, skipping`. Nas seguintes, só avisos de "already exists,
   skipping". Qualquer outro aviso ou erro, mande o texto.
3. **Recarregar o PostgREST.** Na mesma aba: `notify pgrst, 'reload schema';` (sem isso a página pode responder "Link
   Indisponível" e o diálogo "Compartilhamento Indisponível" por alguns minutos, com PGRST202).
4. **Data API.** Project Settings, Data API, Exposed schemas: `link_interno` NÃO pode estar na lista. Não acrescente.
5. **Conferências de estrutura**, como `postgres` (o papel padrão do Editor):

```sql
-- 1. As 18 funções (17 antes do SQL de Vida e Energia): dono, definer e search_path.
select p.oid::regprocedure as funcao, pg_get_userbyid(p.proowner) as dono, p.prosecdef as definer, p.proconfig
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'link_interno'
   or (n.nspname = 'public' and p.proname in ('ler_ficha_por_link', 'link_da_ficha', 'criar_link_ficha',
                                              'trocar_link_ficha', 'revogar_link_ficha'))
order by 1;
```

Esperado: 18 linhas, `dono` = `postgres` em todas, `definer` verdadeiro só nas cinco de `public`, `proconfig` =
`{search_path=""}` em todas.

```sql
-- 2. Quem executa o quê.
select p.oid::regprocedure as funcao,
       has_function_privilege('public', p.oid, 'execute') as public,
       has_function_privilege('anon', p.oid, 'execute') as anon,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'link_interno'
   or (n.nspname = 'public' and p.proname in ('ler_ficha_por_link', 'link_da_ficha', 'criar_link_ficha',
                                              'trocar_link_ficha', 'revogar_link_ficha'))
order by 1;
```

Esperado: `public` falso em todas. `ler_ficha_por_link`: `anon` e `authenticated` verdadeiros. As outras quatro de `public`:
só `authenticated`. As 13 de `link_interno`: tudo falso.

```sql
-- 3. Esquema, tabela e RLS.
select has_schema_privilege('anon', 'link_interno', 'usage') as anon_usage,                       -- false
       has_schema_privilege('authenticated', 'link_interno', 'usage') as authenticated_usage,     -- false
       has_table_privilege('anon', 'link_interno.links', 'select') as anon_le,                    -- false
       has_table_privilege('authenticated', 'link_interno.links', 'select') as authenticated_le,  -- false
       (select relrowsecurity from pg_class where oid = 'link_interno.links'::regclass) as links_rls,          -- true
       (select relforcerowsecurity from pg_class where oid = 'link_interno.links'::regclass) as links_forcada, -- false
       (select relforcerowsecurity from pg_class where oid = 'public.fichas'::regclass) as fichas_forcada,     -- false
       (select count(*) from pg_policies where schemaname = 'link_interno') as politicas;                     -- 0
```

`fichas_forcada` verdadeiro faria TODO link ler `null` (a função não enxergaria a linha). Se aparecer, pare e me mande.

```sql
-- 4. Fumaça: a leitura recusa calada, e o dono sem conta é recusado.
select public.ler_ficha_por_link('x') as curto,                 -- null
       public.ler_ficha_por_link(repeat('A', 43)) as inexistente; -- null
select public.criar_link_ficha('fm_creatures_afty_v1', 'x');   -- ERRO: link_conta_anonima (o Editor não tem conta)
```

```sql
-- 5. O plano da leitura usa os dois índices (Index Scan em links_pkey e em fichas_pkey).
explain select 1 from link_interno.links l
join public.fichas f on f.user_id = l.user_id and f.chave = l.chave and f.id = l.ficha_id
where l.token = repeat('A', 43) and l.revogado_em is null and not f.apagado;
```

6. **Depois**, a etapa 5 faz o ponta a ponta com duas contas (seção 16).

## 16. O Que Ficou para Depois

- Pergunta 1 (`pacotesRecebidos`) e pergunta 2 (reabrir o diálogo depois do login), com o autor.
- Limite de taxa na leitura (a força bruta esbarra nos 244 bits, V1 sem limite).
- O cabeçalho `noindex` e `no-referrer` do `vercel.json` casa `/Ficha/<token>` sem barra final. Com barra final valem só as
  metas que a página põe no `<head>`.
- O tema do dono viaja com o CSS livre (D3). Um `url()` no CSS ou no retrato faz o navegador do visitante pedir a outro site
  (sem o endereço da página, pelo `no-referrer`). É o mesmo do export e da Sala.
- O que a E5 confere no banco real: o POST só com `apikey`, o login de ida e volta, o convidado anônimo da Sala abrindo o
  diálogo, um aparelho com o app da Era de Ouro instalado abrindo `/Ficha/<token>` (o service worker não pode servir a casca
  velha), o link com barra final, e o tema do dono na página do visitante.

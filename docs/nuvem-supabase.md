# Nuvem (Supabase), Login e Mudança de Endereço

## Balanceamento de Jogador

A coleta fica desligada por padrão. Os dados das fichas e os resumos de balanceamento usam tabelas distintas. O painel privado fica em `/Jogador/balanceamento` e usa o login já disponível no site.

1. Em um projeto de teste, execute [`supabase/balanceamento.sql`](../supabase/balanceamento.sql) pelo SQL Editor. Confira que o job `balanceamento-apagar-expiradas` aparece em Cron. Ele apaga os resumos vencidos de hora em hora. A amostra do painel aplica o corte de 90 dias mesmo entre execuções do job.
2. Use Node.js 24.x nas funções da Vercel. Em Preview, configure a URL de teste em `SUPABASE_URL` e a chave secreta desse projeto em `SUPABASE_SECRET_KEY`. Ambas são variáveis de servidor. Para o login do painel, configure também as variáveis públicas da nuvem descritas mais abaixo, apontando para o mesmo projeto de teste. Use `BALANCEAMENTO_ADMIN_ID` com o UID da conta autorizada, disponível em Authentication → Users no Supabase. O UID depende da conta e do projeto. Escolha a conta do provedor que será usada para consultar o painel.
3. No Firewall da Vercel, configure uma regra de limite para `POST /api/balanceamento/contribuicao`, por IP, com 60 requisições por minuto e resposta 429. O IP é usado para o limite na Vercel. O resumo e o banco de balanceamento dispensam esse dado.
4. Ative `BALANCEAMENTO_ATIVO=1` no servidor e `VITE_BALANCEAMENTO_ATIVO=1` no site da prévia. Publique a prévia com essas variáveis e confira um salvamento de Jogador sem login, a recusa pelo aviso, e o painel com a conta autorizada e com outra conta. Verifique a amostra em duas edições da mesma ficha.
5. Repita a configuração no ambiente de produção com as credenciais e o UID desse ambiente. Publique a política de privacidade junto com o recurso. Para pausar a coleta, retire as duas variáveis de ativação e publique a configuração atualizada.

Os períodos do painel usam a data em que o último resumo chegou ao servidor. Fichas salvas antes do lançamento podem entrar ao serem editadas e salvas de novo. Cada navegador e domínio conserva seu próprio código por ficha e sua preferência de coleta.

O convite **Incluir Fichas Já Salvas** envia as fichas elegíveis disponíveis no navegador após o clique no botão. Ele reaproveita o código por ficha do salvamento individual e inclui a versão e a data do aceite no resumo recebido. O envio em sequência respeita o limite da API. Em caso de interrupção, o botão de tentativa envia apenas as fichas pendentes. As Preferências de Privacidade desativam os próximos envios neste navegador.

### Balanceamento 2 (2026-12-16)

O resumo passou à versão 2 (`src/systems/afty/balanceamento/resumo.js`): todas as escolhas do catálogo, o que a ficha recebe
sem escolher, as automáticas à parte, o que ela ainda podia pegar (a régua de requisitos do criador, calculada no aparelho),
os números derivados numa cópia em repouso e antes do ajuste manual, e as criações só como tipo, grau e números. O servidor
aceita a versão 1 e a 2, porque aba antiga aberta segue mandando a 1. O código por ficha não mudou: o resumo 2 substitui a
linha do 1. A chave de inclusão passou a `_aparelho_v2`, então o convite de incluir fichas já salvas volta uma vez.
Além disso (decisão do autor, 2026-12-16), ao abrir a lista do `/Jogador` com a coleta ativa, o navegador reenvia
sozinho no resumo atual as fichas que já tinham mandado (as que têm o código por ficha), uma a cada 1,1 s com o navegador
parado, sem aceite de lote e uma vez por ficha (`atualizarFichasJaEnviadas` em `coleta.js`). O reenvio regrava o
`recebido_em`, então a semana da atualização aparece com um pico em Fichas Recebidas por Semana e o prazo de 90 dias
dessas fichas recomeça.

**Entrega (2026-12-16).** O SQL entrou antes do site, e o relatório agrupado do painel 1 saiu depois da conferência
do autor com as fichas reais: a função `balanceamento_relatorio` foi apagada (o `balanceamento.sql` a apaga também ao ser
reaplicado), e a rota `api/balanceamento/relatorio.js` e o `obterRelatorio` saíram do servidor. Sem a função da amostra
no banco (PostgREST `PGRST202`), a rota responde 404 e o painel mostra "O painel está indisponível".

**Painel.** `/Jogador/balanceamento` lê `/api/balanceamento/amostra` (`api/balanceamento/amostra.js`): resumos anônimos dos 90
dias, sem a `chave`, em páginas de 120 (o teto de resposta da Vercel é 4,5 MB e um resumo vai até 32 KB). A primeira página
devolve o `ate` que congela o recorte, e as seguintes o mandam de volta (`painel-carga.js`). Todas as contas são feitas no
navegador (`painel-dados.js`, decisão do autor), e os períodos de 7 e 30 dias e a Evolução saem do mesmo conjunto, pela data
do último envio. Os filtros moram no endereço da página, e o painel não grava nada no aparelho.

- Toda métrica divide só pelas fichas que informam aquele bloco: a linha do resumo 1 conta na Visão Geral e nas famílias sem
  concessão, mas fica fora da adesão das famílias com elegibilidade, dos números, das concedidas e das criações.
- A base da adesão de cada família: quem pegou mais quem podia pegar (Habilidades, Talentos, Aptidões, Gerais, Melhorias,
  Lendárias, Ápice), as fichas com Ferramenta Amaldiçoada do tipo (Encantamentos e graus), as fichas com a linha de
  Treinamento (alvos), as fichas que têm a Habilidade, o Talento ou a Aptidão de que sai a escolha interna, as fichas com a
  Origem ou o Clã dono da escolha, e todas as fichas nas demais. Base abaixo de 30 leva o aviso Base Pequena.
- O filtro Tem e Não Tem olha o que a ficha tem (escolhido, recebido ou automático). Nas famílias com concessão, só a linha
  do resumo 2 responde.
- Fora da Curva usa a cerca de Tukey a 3 intervalos interquartis por nível com 8 fichas ou mais, porque o percentil 99 por
  nível seria só o maior valor com a amostra de hoje.
- Teste de tela sem banco: `asserts/balanceamento-ficticio.mjs` gera a amostra com semente fixa, e o
  `asserts/t-balanceamento-painel.mjs` confere as contas, a carga paginada e o custo com 3 mil fichas (o assert reprova acima de 1,5 s, e em 2026-12-16 a
  preparação levou cerca de 240 ms e cada área menos de 160 ms).

Implementado em 2026-11-16. O código fica INERTE até as variáveis de ambiente existirem: sem elas o
site é o de sempre, só com localStorage, e a biblioteca do Supabase nem é baixada.

## Como funciona

- O aparelho continua sendo a cópia de trabalho (localStorage e, desde 2026-11-28, o armazém em IndexedDB, ver abaixo).
  Criar e usar ficha nunca espera a rede.
- `src/nuvem/nuvem-sync.js` intercepta as gravações em chaves `fm_*` e `afty_*` e sobe as mudanças
  3 segundos depois da última. Vale para as quatro rotas (`/`, `/Player`, `/Afty`, `/EraDeOuro`).
- Ficha vai uma linha por ficha na tabela `fichas`, com apagamento marcado. O resto (encontros,
  modelos, addons, temas, pastas) vai inteiro na tabela `chaves`.
- Ao abrir o site com conta, o `main.jsx` lê a nuvem antes de montar o React (no máximo 2,5 s). Se
  a rede atrasar, o site abre com o local e a leitura tardia recarrega a página uma vez.
- A biblioteca indica Carregando Fichas da Nuvem enquanto a leitura inicial está em curso.
  Se a leitura falha, Fichas da Nuvem Não Carregaram oferece Tentar de Novo, que repete a abertura.
  As fichas locais continuam disponíveis, e Continuar no Aparelho abre a biblioteca local mesmo sem fichas.
  O aviso de leitura tem estado próprio, separado dos erros posteriores de envio.
- Desde 2026-11-26 a tela (o App ou a Central) é baixada junto com a nuvem, mas só MONTA depois dela. Por isso nenhum módulo
  do grafo estático do App pode ler fichas no topo: o módulo pode ser avaliado antes de a leitura gravar.
- Nada sobe antes da primeira leitura da sessão.
- Só o primeiro login de um aparelho baixa tudo. Depois o site baixa só o que mudou desde o cursor
  guardado em `nuvem_estado_v1`, que é hora do servidor (gatilho `carimbar_atualizado_em`).
- Linha recusada pelo banco (grande demais) não trava a fila: as outras sobem, o ícone da Conta
  fica âmbar e a recusada só é tentada de novo quando mudar. Limite de 1,9 MB por linha.
- Uma chave inteira apagada em outro aparelho não some deste (a tabela `chaves` não marca
  apagamento). Fichas marcam. As chaves do VTT são a exceção (ver abaixo).
- As duas famílias do VTT dos Encontros (`afty_vtt_v1:` e `afty_cena_v1:`) NUNCA passam pela sincronização genérica,
  com ou sem a chave `dev_vtt`. Ver "Chaves do VTT na nuvem".
- Conflito: ficha igual nos dois lados fica a de `updatedAt` mais novo. Ficha apagada em outro
  aparelho sai daqui, salvo se foi editada aqui depois do apagamento.
- Sair da conta mantém as fichas no aparelho.
- Ficam no aparelho: `fm_last_error_v1`, `fm_storage_limit_v1`, `fm_dashboard_view*` e toda chave que termina em
  `_aparelho_vN` (`ehChaveDoAparelho`, 2026-11-19, S-37).
- Login só com Google ou Discord (OAuth), sem senha. Google e Discord com e-mails diferentes viram
  duas contas separadas.
- A volta do login cai na MESMA página, com a query dela (`destinoDoLogin` em `nuvem-config.js`, 2026-11-19).
  Até ali ia só o caminho, e a `/Sala/Nova?encontro=<id>&grupo=<g>` perdia o encontro na volta do Google.
- Num computador compartilhado, entrar com outra conta junta as fichas locais à conta nova.

## Armazém local (IndexedDB, 2026-11-28)

O localStorage tem teto de 5 ou 10 MB POR DOMÍNIO, dividido pelas quatro rotas. O autor chegou a 8,5 MB (rascunhos ~2,5 MB,
o Encontro antigo `fm_encounters_v1` 1,6 MB, fichas ~2,3 MB, sessões ~0,9 MB). A nuvem não ajudava: ela é espelho, e o
aparelho continuava guardando tudo.

- `src/armazem/armazem.js` (FOLHA) leva as chaves PESADAS para o IndexedDB (banco `fichafm`, store `chaves`). A lista fica em
  `PREFIXOS_PESADOS`: fichas, Encontros, Addons, rascunhos, sessões e temas da Ficha, caches da Sala, os modelos e as duas
  famílias do VTT dos Encontros (`afty_vtt_v1:` e `afty_cena_v1:`). O resto (token do Supabase, preferências,
  `_aparelho_vN`, `fm_creatures_meta_*`) fica no localStorage.
  - **Piso de reversão do VTT** (2026-12-08, Novidades 0.19.3, commit `4408a46`). Os dois prefixos foram publicados num push
    só deles, antes de qualquer código que grave essas chaves. O front-end nunca volta para um build anterior a esse commit.
    A guarda da nuvem no servidor, que faltava antes da primeira gravação, foi aplicada em 2026-12-08 (ver "Chaves do VTT
    na nuvem").
- Ele intercepta `getItem`, `setItem`, `removeItem`, `clear`, `key` e `length` do `Storage.prototype`, só para o
  `localStorage`. Nenhum leitor mudou, nem os de `src/components/`. Leitura sai de um `Map` na memória; escrita vai ao `Map`
  na hora e ao banco em segundo plano. Acesso por propriedade (`localStorage[k]`, `for...in`) NÃO enxerga o armazém.
- ⚠ É o PRIMEIRO import do `main.jsx`, porque o `nuvem-sync.js` guarda o `Storage.prototype.setItem` no topo do módulo. E o
  `main.jsx` espera `armazemPronto()` antes de `receberFichasSeVieram()` e `prepararNuvem()`: o inventário lido antes da carga
  sairia vazio.
- Migração na primeira abertura: grava no banco, RELÊ, compara e só então apaga do localStorage. Cópia dos dois lados (um
  build sem armazém gravou depois): lista de fichas se une por id, o resto fica com o banco e a cópia nativa vai para
  `armazem_conflito:<chave>:<hora>`, só no banco e fora da nuvem.
- Banco que não abre em 1,5 s (modo privado antigo, bloqueio): o armazém não liga nessa abertura e o site segue no
  localStorage como antes. Nunca existe "interceptando sem dados". ⚠ Depois da primeira migração (marca
  `armazem_migrado_aparelho_v1`, do aparelho) o teto passa a 15 s: as chaves já saíram do localStorage, e desistir cedo
  mostraria o inventário vazio. Só um erro do banco faz seguir sem ele.
- **O diário.** O IndexedDB grava em segundo plano, e a escrita feita com a aba escondida ou fechando (o rascunho do
  `pagehide`, o Android matando a aba) pode morrer antes de confirmar. Nesses casos, e quando a gravação falha, ela vai
  também para `armazem_pendente:<chave>` no localStorage nativo (fora da nuvem). Confirmada, a entrada sai. A próxima
  abertura aplica o que sobrou por cima do banco (é sempre o mais novo) e apaga.
- Outras abas recebem cada escrita por `BroadcastChannel("fichafm-armazem")` e disparam um `storage` sintético. A escrita numa
  chave que o build da aba que recebe não conhece só é anotada (ver o item da chave desconhecida, abaixo).
- Pede `navigator.storage.persist()` (menos no Firefox, que abre uma janela).
- O medidor (`StorageMeter.jsx`, exceção de 2026-11-28) mostra o uso do armazém contra `navigator.storage.estimate()`.
- `src/armazem/limpeza.js` apaga, 4 s depois da abertura, rascunhos, sessões e `balanceamento_*` de fichas que não existem
  mais, e as sessões de teste `qa-*`. Só id no formato gerado pelo app, e nunca um id citado em lista, Encontro ou cache de
  Sala. Com conta, só roda se a leitura da nuvem terminou (a remoção vai para a nuvem também).
- **A trava de apagamento** do `nuvem-sync.js` (`planejarEnvio`) saiu ANTES, num deploy próprio. Lista de fichas que perdeu
  3 ou mais E mais da metade das fichas do retrato não apaga nada na nuvem (o retrato guarda as antigas e as novas); chave sem ":" (lista) nunca é apagada lá por estar ausente
  aqui; família de chaves por item que sumiu inteira (3 ou mais) também não. É o que torna seguro voltar para um build sem
  armazém, que veria o inventário vazio.
- **A chave que este build não conhece** (2026-12-07). Ao carregar, o armazém tira do `Map` a chave do banco que este build
  não reconhece como pesada (o prefixo veio de um build mais novo, numa reversão da Vercel ou por outra aba aberta com o
  build novo) e a anota em `desconhecidas`. A escrita de outra aba numa chave assim também só é anotada, nunca entra no
  `Map`. A nuvem lê a lista pela ponte `globalThis.__fmArmazem` e deixa de fora da sincronização a família inteira (o
  prefixo antes do ":") de uma chave anotada ou listada com valor nulo: nada sobe, nada é apagado lá, o download não
  escreve por cima, o retrato guarda o que sabia e o cursor da leitura para antes da linha dela, para o build que a
  conhecer baixar o que mudou nesse meio tempo (`foraDaSincronia` e `cursorDaLeitura`). Antes, a reversão apagava na
  nuvem a família de 1 ou 2 chaves (a trava 3 só segura de 3 para cima) e a aba antiga apagava a família inteira, de
  qualquer tamanho.
  - ⚠ Só protege um build que já tem a regra. Aba aberta com um build anterior a ela segue exposta, e por isso prefixo
    pesado novo entra sozinho num push, antes do código que grava a chave (o piso de reversão). Chave nova que não pode
    se perder pede também proteção no servidor, com apagamento explícito e versionado.
  - ⚠ Prefixo pesado nunca sai da lista: o aparelho que guarda chaves dele as deixaria fora da nuvem para sempre, e cada
    leitura repetiria as linhas delas.
- **O armazém desligado num aparelho já migrado** (2026-12-07). Com a marca `armazem_migrado_aparelho_v1`, as chaves pesadas
  moram só no banco. Se ele der erro ou passar do teto de 15 s, o armazém não liga, a leitura não enxerga essas chaves e
  `desconhecidas` fica vazia. As travas seguravam a lista grande e a família com 3 ou mais, mas uma lista de 1 ou 2 fichas e
  uma família de 1 ou 2 rascunhos ou sessões saíam da nuvem, e o apagamento descia para os outros aparelhos. Agora o
  `enviar` confere a marca e a ponte `globalThis.__fmArmazem` (`armazemFaltandoNoMigrado`) a cada envio: com a marca e o
  armazém desligado, ou sem a ponte, `planejarEnvio` recebe `semApagar` e retém todo apagamento (nem ficha marcada como
  apagada nem chave apagada), com o retrato guardando o que ficou retido, como na trava 1. O que mudou ainda sobe. O preço:
  apagar algo numa abertura assim não chega aos outros aparelhos, e o console avisa uma vez. Asserts em `t-nuvem.mjs`
  (bloco "armazém desligado").
- Chave nova que pode crescer entra em `PREFIXOS_PESADOS` (S-89). Asserts em `asserts/t-armazem.mjs` e `t-nuvem.mjs`.

## Passo a passo (o autor)

Domínio escolhido em 2026-11-16: **`fichafm.com.br`**. Onde aparece `<ref>`, use o código do
projeto Supabase (o pedaço antes de `.supabase.co` na Project URL).

**A ordem importa.** O `VITE_DOMINIO_NOVO` liga a faixa do endereço antigo, então ele entra por
último, só depois de `https://fichafm.com.br` abrir com cadeado de HTTPS.

### 1. Comprar o domínio (Registro.br)

1. Entre em registro.br e crie a conta com o seu CPF (botão Entrar, depois Criar Conta).
2. Na busca da página inicial, digite `fichafm.com.br` e clique em Registrar.
3. Escolha o prazo (1 ano custa R$ 40; prazos maiores saem mais baratos por ano).
4. Em servidores DNS, deixe **"Utilizar os servidores DNS do Registro.br"**.
5. Pague por PIX (libera em minutos), cartão ou boleto (até 3 dias úteis). O domínio só passa a
   existir depois do pagamento confirmado.
6. Ligue a **renovação automática** no painel do domínio, senão ele expira daqui a um ano.

### 2. Ligar o domínio na Vercel

1. vercel.com, projeto `grimorio-fm`, Settings, Domains, Add.
2. Digite `fichafm.com.br` e aceite a sugestão de também adicionar `www.fichafm.com.br`
   redirecionando para o principal.
3. A Vercel mostra os registros DNS que faltam (em geral um `A` para o domínio raiz e um `CNAME`
   para o `www`). **Copie os valores que ela mostrar**, eles podem mudar por projeto.
4. No registro.br, abra o domínio, DNS, Editar Zona (ou Configurar Endereçamento, Modo Avançado) e
   crie esses mesmos registros. Salve.
5. Volte à Vercel e espere o domínio ficar com "Valid Configuration" (de minutos a algumas horas).
   O certificado HTTPS sai sozinho.
6. **Não mexa** no `grimorio-fm.vercel.app`: ele segue no ar e não deve redirecionar.

### 3. Criar o Supabase

1. supabase.com, Start your project, entre com o GitHub.
2. New project: organização pessoal, nome `fichafm`, **Region South America (São Paulo)**, plano
   Free. Gere uma senha do banco e guarde num gerenciador de senhas (o site não usa essa senha).
3. Espere o projeto subir (1 a 2 minutos).
4. SQL Editor, New query, cole o arquivo `supabase/esquema.sql` inteiro e clique em Run. Tem de
   terminar com "Success. No rows returned".
5. Table Editor: as tabelas `fichas` e `chaves` aparecem com o selo **RLS enabled**.
6. Project Settings, API Keys: copie a **Project URL** e a chave **publishable**
   (`sb_publishable_...`). **Nunca** use a `secret` nem a `service_role`.
7. Authentication, Sign In / Providers, abra Google: ali aparece a **Callback URL**
   (`https://<ref>.supabase.co/auth/v1/callback`). Copie, ela serve para o Google e o Discord.
   Aplique também `supabase/migrations/20261208190132_guarda_chaves_vtt.sql` e, depois dela,
   `20261223120000_cota_da_nuvem.sql` (a cota por conta).
8. Para habilitar o compartilhamento de fichas, aplique a migração depois de `esquema.sql`, conforme
   [Fichas por Link](#fichas-por-link).

### 4. Login com Google

1. console.cloud.google.com, seletor de projeto no topo, New Project, nome `Ficha FM`.
2. Menu, Google Auth Platform (ou APIs e Serviços, Tela de Consentimento OAuth), Get Started:
   - App name: `Ficha F&M`. Support email: o seu.
   - Audience: **External**.
   - Contact: o seu e-mail. Aceite os termos e crie.
3. Clients, Create Client, tipo **Web application**, nome `Supabase`:
   - Authorized JavaScript origins: `https://fichafm.com.br`, `https://grimorio-fm.vercel.app` e
     `http://localhost:5173`.
   - Authorized redirect URIs: a Callback URL do Supabase.
   - Create. Copie o **Client ID** e o **Client Secret**.
4. Audience, **Publish App** (Em produção). Em modo teste, só os e-mails de teste entram. O site só
   pede nome, e-mail e foto, que não exigem verificação do Google.
5. No Supabase, Providers, Google: ligue, cole o Client ID e o Secret, Save.

### 5. Login com Discord

1. discord.com/developers/applications, New Application, nome `Ficha F&M`.
2. OAuth2: em Redirects, Add Redirect com a Callback URL do Supabase. Save Changes.
3. Copie o **Client ID**. Em Client Secret, Reset Secret e copie (ele só aparece uma vez).
4. No Supabase, Providers, Discord: ligue, cole os dois, Save.

### 6. Endereços de retorno no Supabase

Authentication, URL Configuration:

- Site URL: `https://fichafm.com.br`
- Redirect URLs (Add URL, uma por vez):
  - `https://fichafm.com.br/**`
  - `https://www.fichafm.com.br/**`
  - `https://grimorio-fm.vercel.app/**`
  - `http://localhost:5173/**`

### 7. Variáveis na Vercel

Projeto, Settings, Environment Variables. Marque Production e Preview em cada uma:

| Nome | Valor |
|---|---|
| `VITE_SUPABASE_URL` | a Project URL (`https://<ref>.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | a chave publishable (`sb_publishable_...`) |
| `VITE_DOMINIO_NOVO` | `https://fichafm.com.br` (**só quando o passo 2 estiver verde**) |

Variável `VITE_` entra no build. Depois de salvar: Deployments, último deploy, menu, **Redeploy**.

Para testar no computador antes de publicar, crie `grimorio-tracker/.env.local` (já ignorado pelo
git) com as duas primeiras linhas e rode `npm run dev`.

### 8. Conferir depois do deploy

1. Abra `https://fichafm.com.br/Player`, Entrar, Google. Volta logado, com o ícone de nuvem verde.
2. Crie uma ficha, espere 5 segundos e veja a linha nova no Table Editor, tabela `fichas`.
3. Entre com a mesma conta no celular: a ficha aparece.
4. Repita com o Discord.
5. Abra `https://grimorio-fm.vercel.app`: a faixa "O Grimório Mudou para fichafm.com.br" aparece.
   Clique em "Levar Minhas Fichas" e confira as fichas no endereço novo.

## Mudança de endereço

No host `grimorio-fm.vercel.app` exato, com `VITE_DOMINIO_NOVO` definido, aparece uma faixa fixa
no rodapé com "Levar Minhas Fichas". O botão abre o endereço novo numa janela e manda todas as
chaves da pessoa por `postMessage`, com a origem conferida nas duas pontas. O novo mescla sem apagar
nada: ficha igual fica a mais nova, chave que só existe lá entra, lista com id é unida.

Quem tiver conta também pode só entrar nos dois endereços: o antigo sobe, o novo desce.

## Custos a acompanhar

Meça o tamanho de uma ficha real no Table Editor do Supabase e acompanhe o espaço dos links ativos e
revogados em [Fichas por Link](#manutenção-dos-links). Confira o limite do plano grátis (banco e usuários
ativos por mês) na página de preços atual.

## Comunidade

A rota `/Comunidade` usa a conta já existente do fichafm. Qualquer visitante pode listar publicações, baixar fichas e CSS e ler comentários. Contas Google ou Discord podem publicar uma cópia da ficha selecionada, CSS ou um tópico, escrever sobre a publicação e comentar. Addons ficam trancados. O banco assina cada envio com o usuário do Discord vinculado ou com a parte anterior ao arroba do e-mail confirmado. O identificador da conta fica privado.

O Supabase de produção do fichafm já recebeu [publicações e comentários](../supabase/migrations/20261126014725_comunidade_publicacoes_e_comentarios.sql), [autoria da conta](../supabase/migrations/20261126014733_comunidade_autoria_da_conta.sql) e [edição de publicações](../supabase/migrations/20261126020955_comunidade_editar_publicacao.sql), nessa ordem. Para liberar a rota no domínio público, publique a versão do frontend que inclui a Comunidade. As URLs de retorno existentes cobrem `/Comunidade` quando o domínio foi configurado com `/**`.

O catálogo lista até 24 publicações por página e só lê o conteúdo completo ao abrir uma publicação. Os comentários têm paginação independente. A publicação de uma ficha usa uma cópia de até 240 KB sem o retrato principal. CSS tem limite de 32 KB e é exibido em uma amostra isolada de nível 10. Cada conta pode manter até 50 publicações e 200 comentários. O autor pode editar e retirar publicações próprias ou excluir comentários próprios. A edição grava na publicação original e preserva a discussão. Retirar uma publicação apaga todos os comentários dela.

Para verificar o SQL localmente, instale `@electric-sql/pglite@0.5.15` fora do repositório e execute `node supabase/prova-comunidade-pglite.mjs <pasta dist do pglite>`. No ambiente escolhido para publicação, confira a leitura sem login e, com duas contas, publique um tópico, comente na segunda conta e verifique se só a primeira conta consegue editar o tópico.

## Fichas por Link

### Como funciona o compartilhamento

- Entre com Google ou Discord, abra uma ficha elegível e sincronizada, e toque em **Compartilhar** no menu da ficha.
- Se a ficha ainda estiver só no aparelho, o diálogo tenta sincronizá-la antes de oferecer o link.
- O recurso aceita fichas de Jogador ou Afty dos inventários de Jogador, Afty, Era de Ouro e Eclesiastes, exceto modelos e fichas nativas. Fichas da 2.5.2 ficam de fora.
- Toque em **Criar Link** e em **Copiar Link** para enviar o endereço. **Enviar Link** aparece quando o aparelho oferece esse recurso.
- Qualquer pessoa com o endereço `/Ficha/<token>` pode abrir a ficha em modo **Só Leitura**, sem conta.
- Cada abertura ou recarga lê a última versão sincronizada. Uma página já aberta mantém a versão que recebeu.
- O acesso inclui o retrato, o tema e os addons que a ficha carrega, inclusive cópias de pacotes privados.
- A página mostra a Vida e a Energia atuais do dono, com o total de pontos temporários de cada uma, sem o nome das fontes.
- O acesso deixa de fora as anotações do narrador, o restante do estado de jogo, a biblioteca de pacotes recebidos de aliados e os dados da conta.
- O site não lista o link e pede aos buscadores que não indexem a página.
- Cada ficha tem um link ativo por vez, sem expiração. Reabrir o diálogo mostra o mesmo endereço.
- **Revogar Link** corta novas leituras do endereço. **Trocar Link** invalida o anterior e cria outro.

### O que a migração cria

- O esquema `link_interno`, fora da Data API, com 13 funções de apoio (uma delas, `sessao_do_link`, vem do SQL de Vida e Energia) sem execução por `PUBLIC`, `anon` ou `authenticated`.
- A tabela `link_interno.links`, com RLS ligada e sem políticas, guarda uma linha por código. A ficha é identificada por
  `user_id`, `chave` e `ficha_id`. `criado_em` registra a criação e `revogado_em`, quando preenchido, registra a revogação.
- O índice parcial `links_um_ativo` garante um link ativo por ficha. `links_por_ficha` indexa a referência à ficha, e a chave
  primária indexa o código. A remoção física da ficha ou da conta apaga os links por cascata.
- Cinco funções em `public`, todas `security definer` com `search_path` vazio e sem permissão de execução para `PUBLIC`.

| Função | Quem executa | O que faz |
|---|---|---|
| `ler_ficha_por_link(p_token text)` | `anon`, `authenticated` | Devolve `versao`, `atualizadoEm`, a ficha filtrada e, se o dono tem sessão na nuvem, `sessao` com a Vida e a Energia atuais. Código inválido, inexistente, revogado ou ligado a ficha apagada ou inelegível devolve `null` |
| `link_da_ficha(p_chave text, p_id text)` | `authenticated` | Consulta o código ativo da própria ficha, com a data de criação e a última sincronização |
| `criar_link_ficha(p_chave text, p_id text)` | `authenticated` | Cria o link da própria ficha ou devolve o que já está ativo |
| `trocar_link_ficha(p_chave text, p_id text)` | `authenticated` | Revoga o link ativo da própria ficha, se houver, e cria outro |
| `revogar_link_ficha(p_chave text, p_id text)` | `authenticated` | Revoga o link da própria ficha mesmo se ela estiver apagada ou inelegível. Devolve `false` se não houver link ativo |

As quatro funções do dono usam a conta da sessão e recusam contas anônimas com `link_conta_anonima`. A leitura pública usa
o código do endereço para buscar uma única ficha. A migração preserva as políticas de acesso direto de `public.fichas`.

### Aplicar a migração (o autor)

1. Comece no projeto Supabase de teste com [`esquema.sql`](../supabase/esquema.sql) já aplicado. Use uma versão do site com
   o recurso, configurada com a URL e a chave publicável desse projeto.
2. No **SQL Editor**, abra **New query**, cole o arquivo inteiro
   [`20261202191424_fichas_por_link.sql`](../supabase/migrations/20261202191424_fichas_por_link.sql) e clique em **Run** como
   `postgres`. A migração roda em uma transação e pode ser aplicada novamente. Na primeira execução, é esperado o aviso
   `constraint "links_chave" of relation "links" does not exist, skipping`. Se houver erro, resolva antes de prosseguir.
3. Execute `notify pgrst, 'reload schema';` para recarregar o catálogo da Data API. Sem isso, a interface pode mostrar
   **Compartilhamento Indisponível** ou **Link Indisponível** enquanto a API responde `PGRST202`.
4. Em **Data API**, confira que `link_interno` está fora de **Exposed schemas**. Rode as conferências abaixo como `postgres`
   e siga o roteiro por papel.
5. Com o teste aprovado, repita a aplicação e as conferências no projeto de produção antes do push do recurso. Se a
   migração já estiver aplicada, confira a estrutura e as permissões. O registro da E5 em [afty-status.md](afty-status.md)
   confirma que o autor aplicou a migração no `fichafm` e que a leitura, a troca e a revogação passaram no banco real.
6. **Vida e Energia atuais (2026-12-23).** Publique o site e, logo depois, cole no **SQL Editor** o arquivo inteiro
   [`20261223170000_ficha_por_link_vida_energia.sql`](../supabase/migrations/20261223170000_ficha_por_link_vida_energia.sql) e clique em
   **Run**. Entre um e outro nada quebra: sem este SQL o link segue abrindo com a Vida e a Energia cheias. Ele pode rodar de
   novo. Se a migração do passo 2 for reaplicada, cole este outra vez, porque ela volta a leitura para a versão sem sessão.

### Conferências de estrutura

```sql
select p.oid::regprocedure as funcao, pg_get_userbyid(p.proowner) as dono,
       p.prosecdef as definer, p.proconfig,
       exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
               where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_executa,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon_executa,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_executa
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'link_interno'
   or (n.nspname = 'public' and p.proname in ('ler_ficha_por_link', 'link_da_ficha',
                                            'criar_link_ficha', 'trocar_link_ficha', 'revogar_link_ficha'))
order by 1;

select has_schema_privilege('anon', 'link_interno', 'USAGE') as anon_acessa_esquema,
       has_schema_privilege('authenticated', 'link_interno', 'USAGE') as conta_acessa_esquema,
       has_table_privilege('anon', 'link_interno.links', 'SELECT') as anon_le_tabela,
       has_table_privilege('authenticated', 'link_interno.links', 'SELECT') as conta_le_tabela,
       (select relrowsecurity from pg_class where oid = 'link_interno.links'::regclass) as links_rls,
       (select relforcerowsecurity from pg_class where oid = 'link_interno.links'::regclass) as links_rls_forcada,
       (select relforcerowsecurity from pg_class where oid = 'public.fichas'::regclass) as fichas_rls_forcada,
       (select count(*) from pg_policies where schemaname = 'link_interno') as politicas_internas;
```

Espere 18 funções de `postgres` (17 antes do passo 6), todas com `search_path` vazio. Só as cinco de `public` têm `definer` verdadeiro.
`public_executa` deve ser falso em todas. A leitura pública permite `anon` e `authenticated`, as quatro do dono permitem
só `authenticated`, e as internas não permitem nenhum dos dois. Na segunda consulta, só `links_rls` deve ser verdadeiro,
com `politicas_internas` igual a zero.

### Roteiro por papel

Use uma ficha de teste, duas contas Google ou Discord em perfis separados e uma janela sem login. Mantenha os links de
teste fora de registros públicos.

1. **Dono (conta A).** Abra uma ficha de Jogador com retrato, tema, anotações do narrador e recursos de jogo gastos. Em
   **Compartilhar**, crie e copie o link. Feche e reabra o diálogo. O endereço deve ser o mesmo. Se você começou sem conta,
   volte à ficha e abra **Compartilhar** de novo após o login.
2. **Visitante (`anon`).** Abra o link copiado sem login, também no celular. A ficha deve mostrar **Só Leitura**, o retrato e
   o tema, sem anotações do narrador. A Vida e a Energia são as atuais do dono, com o total de temporários, e o
   restante do estado de jogo fica de fora. Na aba **Rede** do navegador, confira o `POST` para
   `/rest/v1/rpc/ler_ficha_por_link`, com `apikey` publicável e corpo `{"p_token":"<token>"}`. A página envia o pedido sem
   `Authorization`. Confira que a resposta tem `versao`, `atualizadoEm`, `ficha` e `sessao` (só Vida, Energia e a chave
   `Temporários`), sem nome de aliado, o token, o ID da ficha ou dados da conta.
3. **Visitante (`anon`), permissões.** No cliente HTTP de teste, envie o mesmo `POST` com um código curto e outro de 43
   caracteres inexistente. Ambos devem devolver `null`. Usando só o `apikey`, chame as quatro funções do dono por `POST`
   em `/rest/v1/rpc/<função>` com `{"p_chave":"fm_creatures_player_v1","p_id":"<id da ficha de teste>"}`. As quatro devem
   recusar por falta de permissão. A tabela interna deve ficar inacessível pela Data API.
4. **Outra conta (conta B).** Abra o mesmo endereço. A leitura deve ser igual à do visitante. No mesmo cliente HTTP, repita
   as quatro chamadas do dono com `apikey` e `Authorization: Bearer <token de sessão da conta B>`, mantendo a chave e o ID da
   ficha de A. Use uma conta B sem cópia dessa ficha. Consultar, criar e trocar devem retornar `link_ficha_ausente`, e revogar
   deve retornar `false`. Confira com A que o código ativo continua igual.
5. **Dono e visitante, atualização e acesso.** Salve uma mudança de nome com A e aguarde a sincronização. Recarregue o mesmo
   endereço sem login e confira o novo nome. Use **Trocar Link** e confirme que o novo endereço abre e o antigo mostra
   **Link Indisponível**. Use **Revogar Link** e confira que o novo também fica indisponível. Crie um último link, apague a
   ficha na biblioteca e confirme que ele também deixa de abrir.
6. **Após o deploy.** Abra um link de teste sem barra final, confira na resposta do documento `X-Robots-Tag: noindex, nofollow`
   e `Referrer-Policy: no-referrer` e revogue o link ao terminar. A E5 confirmou as metas da página, inclusive com barra final,
   no `vite preview`. Esse servidor não aplica os cabeçalhos configurados na Vercel.

### Manutenção dos links

Revogar ou trocar mantém o registro do código antigo. Quando a sincronização só marca a ficha como apagada, a leitura
devolve `null`, mas o registro do link permanece. Se a mesma ficha voltar a ser gravada como ativa, um link que nunca foi
revogado pode voltar a abrir. Para cortar o acesso de forma permanente, revogue o link.

**Revogar todos os links de uma conta.** No Supabase, localize o UID em **Authentication**, **Users** e confira o projeto
e a conta. No SQL Editor, como `postgres`, substitua `<uid-da-conta>` pelo UID e execute o bloco inteiro. A trava bloqueia
escritas na tabela durante a operação e libera a criação de novos links após o `commit`. O resultado é a quantidade de
links revogados. Confira um endereço antigo em uma janela sem login.

```sql
begin;
lock table link_interno.links in share row exclusive mode;
with revogados as (
  update link_interno.links
     set revogado_em = greatest(clock_timestamp(), criado_em)
   where user_id = '<uid-da-conta>'::uuid and revogado_em is null
   returning 1
)
select count(*) as links_revogados from revogados;
commit;
```

**Medir o tamanho.** No SQL Editor, consulte o espaço total ocupado, incluindo os índices, e a quantidade de links ativos
e revogados. Guarde o histórico de revogações, pois a chave primária impede a reutilização de códigos antigos.

```sql
select pg_size_pretty(pg_total_relation_size('link_interno.links')) as tamanho_total,
       count(*) filter (where revogado_em is null) as ativos,
       count(*) filter (where revogado_em is not null) as revogados
from link_interno.links;
```

O contrato entre banco e telas, a lista dos campos retirados e as decisões da frente estão em
[fichas-por-link.md](fichas-por-link.md).

## Chaves do VTT na nuvem (C-22, 2026-12-08)

A guarda está em `supabase/migrations/20261208190132_guarda_chaves_vtt.sql`, aplicada no projeto em 2026-12-08. Ela vale para
todo build, inclusive os antigos, e só muda as linhas de `public.chaves` cujo nome começa em `afty_vtt_v1:` ou `afty_cena_v1:`:
o `select`, o `delete` e a gravação genéricos não alcançam a linha, sem erro. O caminho delas são três RPCs:
`gravar_chave_vtt`, `apagar_chave_vtt` e `ler_chaves_vtt`, com versão por chave. No cliente (`nuvem-sync.js`) elas só são
chamadas para quem usa o mapa (`caminhoVttLigado`: a página do `/Afty`, as telas de Encontro de `/Criatura` e `/Jogador`, a da Sala,
a chave `dev_vtt` nas mesmas telas, ou o aparelho que já tem mapa, em qualquer rota), e o retrato do VTT fica em `nuvem_vtt_estado_v1`, fora da sincronização. Conflito não é erro: a chave
funde por token. Apagar só por ação explícita (`apagarChaveVtt`).

**No site a leitura é na entrada dos Encontros (2026-12-28).** `/`, `/Criatura` e `/Jogador` não leem as chaves do mapa ao abrir
(`paginaLeOMapa`, `rota-encontros.js`). Quem entra nos Encontros por dentro do site lê ali (`useMapaDaNuvem`, no `App.jsx`), uma vez por
página, e a tela espera no máximo 2,5 s. Nunca na montagem da lista, que o App faz no ocioso para toda conta. O que a leitura grava
dispara um evento `storage` nesta aba, e o mapa aberto redesenha. Nenhum prefixo nem chave nova: a aba antiga já conhece as duas famílias.

**Lápide.** Apagar uma chave do VTT grava em `public.chaves_apagadas` o nome da chave, a última versão e a hora, sem o conteúdo.
Só o dono lê, e a linha fica guardada sem prazo, até a conta sair. É ela que impede o aparelho que editou sem rede de trazer a
chave apagada de volta. A tabela de decisão (versão base contra lápide) está no topo da migração, e a prova local é
`supabase/prova-chaves-pglite.mjs`.

## Sala Online (2026-11-17 e 2026-11-18)

### Vista de criatura delegada

Em 2026-12-21, a migração da Onda 7 foi aplicada no Supabase com Salas novas no modelo 1, mapa desligado e versão mínima 0. O Registro mostra o valor da Perda de Vida como o do Dano em Só Nome e Barra. Barra também recebe as faixas de Vida. Os PV exatos continuam restritos e Oculta omite a operação.

Mover dá posição, nome e movimento da criatura Oculta só ao delegado, além dos Mestres. A função `gravar_vistas` só acrescenta faixa de Vida por delegação com Mover e Agir. O banco continua recalculando a faixa pelo resumo completo. A C-16 permite os PV exatos nesse escopo. A tela da Sala usa a leitura já autorizada de ficha e sessão para obtê-los, sem gravar uma cópia extra na vista.

Ao mudar a época, `vista_do_controle` descarta a faixa e o retrato anteriores ao reaproveitar a linha. Revogar invalida a leitura da ficha, dos blocos, da área e da vista antiga. O cliente precisa descartar também as cópias locais e respostas atrasadas. Ver [interfaces da T-55](vtt-etapa-6.md#onda-7).

### Perda de acesso (T-68, 2026-12-22)

Tudo sai na transação que tira o acesso, sem esperar o projetor. `subir_epocas(sala, direito, alheio, lugar)` sobe a `epoca_vista` de cada conta uma vez só, apaga a área e os blocos dela, e deixa na vista só o que ela controla, na posição do banco. São três tipos de perda:

- **Direito**: rebaixar, remover, dono trocado (o antigo). A memória do mapa explorado morre junto.
- **Pelos outros** (A11, 2026-12-22): delegação encerrada, expirada ou suspensa, Visão Compartilhada desligada. A pessoa esquece só o que viu pelos outros, e fica com o que explorou com os próprios personagens. Nos dois casos a marca fica em `sala_ordem_mestre.memorias` (`{ conta: época }`), que só os Mestres leem: na linha do membro ela contaria a todos o fim da delegação de uma Oculta.
- **Lugar**: névoa que volta a cobrir, piso ou cena trocados, Tirar da Cena, combatente que saiu, piso que saiu da cena, luz do grupo apagada, arte de Padrão para Estrita. A memória fica.

Rebaixar troca o tópico dos Mestres. Remover troca o dos Mestres e o de todos. Ninguém escreve em `realtime.messages`: o `emitir` escolhe o tópico da época de agora, e quem ficou no antigo não recebe mais nada. No aparelho, a época nova apaga a vista guardada, o rebaixado perde a memória do projetor, a fila e os retratos, e o removido perde tudo da Sala, mesmo que só volte a abrir uma Sala dias depois. Trocar de conta no mesmo aparelho não é perda: cada conta só apaga o que é dela.

O Registro segue a mesma regra: o que alguém escreveu como Mestre (a coluna `papel` de `sala_operacoes`) só se lê inteiro como Mestre. Rebaixado, ele fica com a versão pública.

**A memória explorada mora em `sala_memorias`** (A33, 2026-12-22): uma linha por conta, cena e piso, com o total (`memoria`, `portas`) e a `propria`. Só Mestres leem, só `gravar_vistas` escreve (na transação da vista, pelo campo `lembranca` do item), e ela fica fora do tempo real. O projetor lê ao assumir e sempre que a época de uma conta anda, então trocar de aparelho não perde nada, e nada disso fica no aparelho. A política de `sala_vista_area` não foi aberta porque a linha dela sai a cada época nova e tem área nula no piso sem presença. `propria` nula (Sala de antes da tabela) quer dizer que não se sabe, e aí o corte esquece aquele piso inteiro. A que não cabe no lugar do total (`propria_cabe`) vale como nula: `esquecer_o_alheio` nunca dá erro, porque o erro desfaria a perda de acesso. O jogador nunca recebe qual parte é a própria.

**A duração Fim do Turno** acaba quando passa a vez do combatente DELEGADO (A5, 2026-12-22). Concedida na vez dele, vale essa vez.

A área do jogador leva `regrasDeMovimento` (`{ diagonal, limitarAoDeslocamento }`, A35), e a tela lê por `vistaDoPiso`. As outras regras da mesa seguem só com os Mestres.

RPC nova que tira acesso chama `subir_epocas` com as contas medidas ANTES da mudança (`contas_do_olho`, `contas_com_vista`). A prova e o roteiro com três contas estão em `supabase/prova-acesso-pglite.mjs`.

### Histórico da Sala

Estado em 2026-11-18: o banco (`supabase/salas.sql`, etapa 7a), o cliente (`src/nuvem/sala-*.js`, 7b) e as telas (`src/nuvem/sala-ui/`, 7c) estão
prontos, e o `salas.sql` está no projeto de produção desde 2026-11-18. A Sala está aberta a todos desde 2026-11-18 (o cadeado
saiu depois da revisão final, a pedido do autor). As versões das ondas 9 e 10 do VTT do mesmo arquivo foram aplicadas no
projeto em 2026-12-22 (pelo agente maestro, com autorização do autor), com os interruptores do VTT no padrão (ver "Os
interruptores do VTT"). A ordem desta seção: o banco, os tetos, o que o SQL cria, o passo a passo do banco,
o cliente, as telas, **como usar a Sala**, a manutenção e como testar.

O banco da Sala está em `supabase/salas.sql`, separado do `esquema.sql`, e não toca em `fichas` nem
em `chaves`. O modelo de ameaça (o que cada papel lê e grava, e por quê) está no topo do arquivo. As
funções puras de corte, espelho do SQL, estão em `src/nuvem/sala-projecao.js`.

### O plano grátis e os tetos

Conferido em 2026-11-17 (página de preços e limites do tempo real):

| Recurso | Plano grátis | Vale para |
|---|---|---|
| Conexões de tempo real ao mesmo tempo | 200 | o projeto inteiro |
| Mensagens de tempo real por mês | 2 milhões | o projeto inteiro (cada evento conta uma vez POR assinante) |
| Mensagens por segundo | 100 | o projeto inteiro |
| Carga de um evento `postgres_changes` | 1 MB (acima disso chegam só os campos pequenos) | por evento |
| Banco | 500 MB | o MESMO das fichas e chaves da nuvem pessoal |
| Saída de dados | 5 GB por mês | tudo, tempo real incluído |
| pg_cron (Supabase Cron) | disponível | |

O que acaba primeiro são as mensagens: uma sessão de 3 horas com 5 pessoas gasta por volta de 10
mil, umas 200 sessões por mês no site todo. Os tetos (autor, 2026-11-17) ficam na linha única de
`sala_interno.tetos`, e mudar é um `update` só:

| Teto | Valor |
|---|---|
| Pessoas por Sala (Mestre, co-Mestre, jogadores e espectadores) | 8 |
| Salas abertas por Mestre (`salas_por_mestre`, por conta em `limite_de_salas`) | 5 |
| Horas sem gravação até a Sala fechar sozinha | nunca (`horas_parada` só vale com `salas_permanentes` desligado) |
| Dias que a Sala fechada fica guardada | 14 |
| Combatentes por Sala, registros por Sala, senhas erradas por hora | 60, 10.000, 10 (30 somando as Salas) |

```sql
update sala_interno.tetos set salas_por_mestre = 6;
```

### A Sala permanente (2026-12-28)

Decisão do autor: a Sala não fecha por ficar parada, e cada conta pode ter 5 abertas. Migração
[`20261229120000_salas_permanentes.sql`](../supabase/migrations/20261229120000_salas_permanentes.sql), espelhada no `salas.sql`. **SQL aplicado em 2026-12-29.**

- **O interruptor** é `tetos.salas_permanentes`, ligado por padrão. Ele e o 5 entram uma vez, quando a coluna nasce: rodar a migração ou o
  `salas.sql` de novo não desfaz o que foi mudado à mão. `ultima_atividade` continua sendo gravada.
- **O limite por conta** sai de `sala_interno.limite_de_salas(conta)`, nulo é sem limite. É a única função que o apoio troca. Contam
  todas as abertas da conta, paradas ou não. `salas_guardadas` (30, com as fechadas) e `salas_por_dia` (10) ainda valem por cima.
- **Fechada pelo Mestre** segue apagada depois de 14 dias, e a que já estava fechada continua fechada.

Os tetos por Sala foram feitos para a Sala de uma noite. Na que não acaba:

| Teto | Na Sala que não acaba |
|---|---|
| Registro: `operacoes_por_sala`, `operacoes_por_membro`, `chat_por_membro`, `registro_bytes_por_sala` | Antes recusavam para sempre. Agora `podar_registro` tira o mais antigo até 80% do teto. Nunca sai linha de menos de um dia, o pedido pendente de até 30 dias com o custo e os sinais dele, nem a última linha (a sequência é o maior mais um). Quem enche o teto em 24 horas segue recusado |
| `linhas_de_desenho_por_sala` (com os apagados) | No teto, as linhas apagadas há mais de um dia saem |
| 50 materiais | No teto, sai o escondido há mais tempo, e há mais de 30 dias. Com todos à mostra, recusa: esconda ou troque um |
| 500 desenhos e notas vivos | Recusa. A pessoa apaga e abre a vaga |
| 500 tokens, 60 combatentes, fichas (30 MB) | Só contam o que está no Encontro: tirar o combatente devolve |
| 30 cenas, 30 MB de cenas, blocos e névoa, e 50 MB de paredes e portas | **Recusa, e ainda não há como apagar uma cena da Sala.** Não poda, porque é conteúdo do Mestre |
| Imagens da Sala (40 MB, 2.000 arquivos) | **Recusa, e o espaço só volta fechando a Sala** |
| `ops`, `lances`, `eventos`, `sala_movimentos` | Já podavam pela quantidade |
| Pedidos de movimento respondidos, delegações encerradas e execuções de macro | Não tinham teto nem poda. A varredura apaga os de mais de 30 dias |

**Achar a Sala abandonada** (nada a libera sozinho):

```sql
select s.codigo, s.nome, s.dono, s.ultima_atividade::date as parada_desde,
  (select round(coalesce(sum(r.bytes), 0) / 1e6, 1) from sala_interno.midia_no_r2 r where r.sala_id = s.id) as imagens_mb,
  (select round(coalesce(sum(u.bytes), 0) / 1e6, 1) from sala_interno.registro_uso u where u.sala_id = s.id) as registro_mb
from public.salas s where s.status = 'aberta' order by s.ultima_atividade limit 50;
```

**Voltar atrás.** As quatro linhas juntas: sem o primeiro `update`, a varredura fecharia toda Sala parada há mais de 6 horas.

```sql
begin;
update public.salas set ultima_atividade = now() where status = 'aberta';
update sala_interno.tetos set salas_permanentes = false, salas_por_mestre = 2;
commit;
```

⚠ Um `salas.sql` de antes desta mudança, colado por cima, volta a fechar as paradas na varredura seguinte. A cópia da `.apoio-api` é uma delas.

Prova: `node supabase/prova-salas-permanentes-pglite.mjs <dist do pglite>`. Ela parte do `salas.sql` do commit `cd92c86`, tirado do git.

### Os interruptores do VTT

Na mesma linha de `sala_interno.tetos`, mudados pelo autor sem deploy (constantes em `vtt/contrato-sala.js`, `INTERRUPTORES`):

| Interruptor | Padrão | O que faz |
|---|---|---|
| `modelo_maximo_salas_novas` | 1 | maior modelo que uma Sala NOVA pode ter. Com 2, quem abre dos grupos `afty` e `site` (ou com `dev_vtt`) pede o modelo 2. Sala já aberta não muda |
| `vtt_mapa` | `false` | liga o mapa na Sala modelo 2. Desligado, recusam com Mapa Desligado o `emitir` e as RPCs do mapa (cena, token, movimento, porta, névoa, desenho, material, mídia e projetor), e a mídia só se lê como Mestre. O lance continua |
| `versao_minima_cliente` | 0 | no modelo 2, o Mestre com `p_build` menor é recusado na entrada |
| `versao_minima_projetor` | 1 | `assumir_projetor` recusa algoritmo de visão mais velho |

**Liberado no `/Afty` em 2026-12-26:** `versao_minima_cliente = 1`, `vtt_mapa = true` e `modelo_maximo_salas_novas = 2`, ligados
juntos depois do site no ar.

**Liberado no grupo `site` (`/Criatura` e `/Jogador`) em 2026-12-30:** só o site muda (`GRUPOS_DO_VTT`), sem SQL. Os interruptores
valem para os dois grupos juntos. Desligar só o `site` exige publicar de novo.

**Para desligar, nesta ordem:**

1. `update sala_interno.tetos set vtt_mapa = false;` O mapa some das Salas abertas na hora, e o Encontro segue pela Visão Compacta.
2. `update sala_interno.tetos set modelo_maximo_salas_novas = 1;` Sala nova volta ao modelo 1. As abertas não mudam.
3. Só então reverter o site, se precisar. Nunca para antes de `4408a46`, e com Sala do modelo 2 aberta nunca para antes de
   `4afb3d5`. `ed22a40` é a última versão sem o mapa liberado e fica acima dos dois pisos.

Os interruptores valem só na Sala. O mapa local do `/Afty` sai só com um site novo.

O piso `4408a46` é o do armazenamento (os prefixos do VTT em `PREFIXOS_PESADOS`), e o `4afb3d5` (0.19.5) é o do co-Mestre.
Sala modelo 2 aberta continua no modelo 2 até fechar.

Decisões do autor na mesma data: Barra de Vida em cinco faixas (Inteira, Acima da Metade, Até a
Metade, Até um Quarto, Caída), em Só Nome e Barra o Registro mostra só o valor rolado de Dano e Cura,
a rolagem escondida não gera linha pública, todo mundo entra com conta (o espectador também, e a
conta anônima é recusada), e a tabela `salas` fica fora da publicação do tempo real.

### O que o SQL cria

- **Tabelas** em `public` (todas com RLS e só com SELECT para o `authenticated`): `salas`,
  `sala_membros`, `sala_estado`, `sala_ordem_mestre`, `sala_resumos`, `sala_fichas` (ficha e sessão em
  linhas separadas), `sala_compartilhamentos`, `sala_operacoes`, `sala_operacoes_publicas`, `sala_vitais`. Em
  `sala_interno` (fora da Data API, sem grant): `tetos`, `varredura`, `resumos_completos`, `tentativas`.
- O **modelo 2** (VTT) tem mais tabelas, na lista de "O banco no modelo 2". A lista acima é a do modelo 1.
- **Apoiadores** (2026-12-24): em `sala_interno`, `apoio_faixas`, `apoiadores`, `sala_apoio`, `apoio_vinculos`,
  `apoio_pagamentos` e `apoio_consultas`, sem grant. `meu_armazenamento` é da própria conta, só de leitura.
  `apoio_reservar_consulta`, `apoio_registrar` e `apoio_para_renovar` são só do servidor (`service_role`). Ver
  "Armazenamento dos apoiadores".
- **Nenhuma escrita direta.** Tudo passa por RPC: `ver_sala`, `criar_sala`, `entrar_na_sala`,
  `minhas_salas`, `trocar_senha`, `trancar`, `remover_membro`, `promover_mestre`, `fechar_sala`,
  `adicionar_combatente`, `remover_combatente`, `definir_visao`, `definir_dono`, `publicar_resumo`,
  `gravar_ficha`, `compartilhar_ficha`, `gravar_estado`, `gravar_operacao`, `responder_pedido`, `ocultar_vitais`.
- **Publicação** `supabase_realtime`: 26 tabelas, as 8 do modelo 1, `sala_vitais` e as 17 do modelo 2, sem `salas`. A publicação passa a mandar só
  insert e update (nenhum DELETE sai do banco). Hoje nada mais do projeto usa o tempo real.
- **Presence** em `realtime.messages`, canal privado `sala:<id>`, só para membro. Os avisos (Broadcast) do modelo 2 usam
  outros tópicos (ver abaixo).
- **pg_cron**: a tarefa `sala_varrer` a cada 15 minutos (apaga as fechadas velhas, e fecha as paradas se `salas_permanentes` estiver desligado). Sem
  pg_cron, as RPCs de entrada varrem sozinhas, no máximo a cada 5 minutos.

### Notas do Narrador só para os Mestres (2026-12-23)

A ficha da criatura 2.5.2 leva as Notas do Narrador, e a ficha de criatura Aberta é lida por todo membro (a delegada, pelo
delegado). Um gatilho em `sala_fichas` tira o campo da ficha e o guarda numa linha `parte = 'mestre'`, que uma política
restritiva deixa só para Mestre. O app junta as notas de volta (`comNotasDoMestre`, em `sala-cliente.js`). Notas vazias ficam
na ficha.

A ficha apagada (Sala fechada, combatente tirado) leva a linha do Mestre junto. Para o banco que já existe, depois de publicar o
site e sem Sala do modelo 2 aberta (uma aba com o site antigo não junta as notas ao recuperar o Encontro), cole o arquivo inteiro
[`20261223190000_sala_notas_do_narrador.sql`](../supabase/migrations/20261223190000_sala_notas_do_narrador.sql) no SQL Editor.
Ele pode rodar de novo, move as notas já gravadas e continua valendo se um `salas.sql` anterior for colado por cima. Prova:
`node supabase/prova-notas-do-narrador-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist`.

### Vida, PE e Alma escondidos dos outros (2026-12-23)

O jogador pede para esconder a Vida, o PE e a Alma do próprio personagem, o Mestre (ou co-Mestre) aceita ou nega, e os dois podem
voltar a mostrar. Vale nos dois modelos. Tudo passa pela RPC `ocultar_vitais(p_sala, p_combatente, p_acao)`, com `pedir`,
`cancelar` e `mostrar` para o dono e `aceitar`, `negar` e `mostrar` para o Mestre. O personagem de um Mestre, ou sem dono, o Mestre
esconde sem pedido (só pela RPC, a tela do Mestre ainda não tem esse botão).

- **Onde fica.** `sala_vitais`, uma linha por personagem: o `estado` (`visivel`, `pedido`, `oculto`, `negado`) e, no oculto, o
  `resumo` inteiro. Só o dono e os Mestres leem a linha. O personagem que sai da Sala leva o pedido e os números, e o oculto espera
  (`dono_ao_sair`): se ele voltar com o mesmo id e o mesmo dono, já entra cortado.
- **O corte.** Um gatilho em `sala_interno.resumos_completos` tira os números antes de qualquer cópia, e outro guarda
  `sala_resumos.publico`. Sobram condições, efeitos, Caído, Morto e a marca `vitaisOcultos`. O Registro público perde a Vida de antes e
  de depois e os valores de PE e de Alma, inclusive nas linhas antigas (que não voltam ao mostrar). O valor de um dano ou de uma
  cura segue público, como nas criaturas. No mapa, a barra do token só vai a quem é dono ou tem Mover e Agir.
- **Fica de fora.** A ficha compartilhada com um colega e a delegada com Mover e Agir levam a sessão, com os números.
- **Custo.** O aceite regrava as linhas do Registro do personagem que têm número, e cada uma é um evento do tempo real.
- **No aparelho.** `retrato.vitais` (`sala-cliente.js`) é null no banco sem este SQL, e aí o controle não aparece e a tabela não entra no
  canal. Cada releitura pergunta de novo, e o canal reabre com a tabela quando ela aparece. Leitura em `estadoDosVitais` e `vitaisDoMestre` (`sala-telas.js`), telas em `sala-ui/VitaisNaSala.jsx`.

Para o banco que já existe, depois de publicar o site, cole o arquivo inteiro
[`20261223200000_sala_vitais_ocultos.sql`](../supabase/migrations/20261223200000_sala_vitais_ocultos.sql) no SQL Editor. Ele pode rodar de
novo e continua valendo se um `salas.sql` anterior for colado por cima. Prova:
`node supabase/prova-vitais-ocultos-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist [outro salas.sql]` (o segundo argumento
prova a migração sobre o `salas.sql` de outro ramo).

### O banco no modelo 2

O bloco do modelo 2 fica no mesmo `salas.sql`, depois do modelo 1, e é idempotente como o resto. `salas.modelo` diz qual vale.

- **Encontro no banco.** O documento do Encontro mora em `sala_encontro` e toda ação de Mestre é um **lance** (`gravar_encontro`,
  com versão). Todo Mestre conduz. Numa Sala modelo 2, `gravar_estado`, `adicionar_combatente`, `remover_combatente`,
  `definir_visao` e `definir_dono` recusam, e `gravar_operacao` recusa evento de sistema.
- **Tabelas novas** (18, `sala_memorias` fora do tempo real): `sala_encontro`, `sala_cenas`, `sala_cena_blocos`, `sala_tokens`, `sala_nevoa`, `sala_vista_tokens`,
  `sala_vista_area`, `sala_memorias`, `sala_acesso_blocos`, `sala_projetor`, `sala_desenhos`, `sala_materiais`, `sala_extensoes`,
  `sala_extensoes_mestre`, `sala_delegacoes`, `sala_pedidos_movimento`, `sala_movimentos`, `sala_midia`.
- **RPCs novas**: `gravar_encontro`, `segredo_da_sala`, `trazer_personagem`, `retirar_personagem`, `recuperar_encontro`,
  `confirmar_recuperacao`, `gravar_cena`, `colocar_token`, `mover_token`, `tirar_token`, `pedir_movimento`,
  `responder_movimento`, `abrir_porta`, `gravar_nevoa`, `gravar_desenho`, `apagar_desenho`, `mostrar_material`, `delegar`,
  `encerrar_delegacao`, `intervir`, `assumir_projetor`, `gravar_vistas`, `registrar_midia`, `ativar_extensao`,
  `desativar_extensao` e `emitir`. `criar_sala` ganhou `p_modelo`, limitado pelo interruptor, e `entrar_na_sala` ganhou
  `p_build`.
- **Avisos.** `emitir` é a única saída de Broadcast que passa pelo banco. Os tópicos levam uma época
  (`sala:<id>:mestres:<época>`, `sala:<id>:todos:<época>` e o pessoal `sala:<id>:p:<conta>:<época>`), pela política `sala: le o
  topico com epoca`. `emitir` exige modelo 2 aberto e `vtt_mapa`. Fora o Mestre, só manda `ping` para os Mestres.
- **Medida ao vivo (2026-12-25).** A Régua e a Área mudam várias vezes por segundo, e o cliente as envia direto pelo canal, sem gravar
  nada. Só dois tópicos têm política de envio, `sala: envia a medida ao vivo`, pela função `pode_medir`: `sala:<id>:m:<conta>:<época dos
  Mestres>`, em que só a conta escreve e só os Mestres leem com ela, e `sala:<id>:v:<conta>:<época da vista>:<época dos Mestres>`, em que
  só os Mestres escrevem e só a conta lê com eles. O filtro do que cada um vê é do aparelho que projeta (`sala-medidas.js`). O Realtime
  guarda a permissão de envio enquanto a conexão dura, e é a época no nome que corta quem deixou de ser Mestre.
- **Projetor.** O aparelho de um Mestre calcula o que cada jogador enxerga (`assumir_projetor`, `gravar_vistas`). O banco confere
  o mandato, a versão do algoritmo e a versão canônica, e é a RLS que entrega a cada um só a própria vista. `vista_em_dia` diz a
  qualquer membro se há mandato em dia, só sim, não ou não se sabe, para o aviso Visão Parada (2026-12-25).

Todo corte continua no banco. O que o jogador não pode ver não sai dele.

### Mídia do modelo 2 (Cloudflare R2 e Worker)

Os mapas e tokens da Sala não ficam no Supabase: vão para o bucket R2 privado `sala-midia`, servido pelo Worker de
`cloudflare/sala-midia/` (lógica em `src/nuvem/sala-midia.js`). O SQL é `supabase/sala-midia.sql`, aditivo, depois do `salas.sql`,
aplicado no projeto em 2026-12-21. O R2 não tem RLS: a cada leitura o Worker pergunta `midia_pode_ler` com o JWT de quem
pediu, e a cada envio `midia_pode_enviar`, que exige o segredo do Worker e o registro feito por `registrar_midia` (WebP, mesmo SHA-256), e cobra os tetos da seção seguinte.
A cada 15 minutos o gatilho do Worker esvazia a fila (`midia_fila_pegar`, `midia_fila_concluir`). O Worker tem um segredo só,
`SEGREDO_FAXINA`, de que o banco guarda só o SHA-256: ele vale para a fila e para confirmar cada envio, e sem ele nada sobe. O Worker usa o vínculo do bucket, sem chave do R2, e a chave anon do Supabase;
`SUPABASE_ANON_KEY` e `SEGREDO_FAXINA` entram por `npx wrangler secret put`. O site acha o Worker por `VITE_SALA_MIDIA_URL`.

**Situação em 2026-12-23: publicado**, com a faxina e o `VITE_SALA_MIDIA_URL` na Vercel. Falta medir a CPU dele num envio real
de 2 MB (o plano grátis dá 10 ms). O roteiro do autor está em `docs/vtt-t33-roteiro.md`.

### Travas de custo do R2 (2026-12-23)

O autor aprovou no máximo US$ 10 por mês na Cloudflare, mesmo sob ataque. Os tetos são colunas de `sala_interno.tetos` e mudam sem deploy:

| Coluna | Valor |
|---|---|
| `midia_arquivo_bytes` (bloco, vista e retrato) e `midia_material_bytes` | 512 KB e 2 MB |
| `midia_sala_bytes` e `midia_sala_arquivos` | 40 MB e 2.000 |
| `midia_conta_bytes` (da conta dona, com as Salas fechadas e a fila) | 200 MB |
| `salas_por_dia` (24 h corridas) e `salas_guardadas` | 10 e 30 |
| `midia_envios_conta_dia` e `midia_envios_global_dia` (dia em UTC) | 5.000 e 30.000 |
| `midia_envios_gratuito_dia` (o total do dia em que o gratuito para) | 20.000 |
| `midia_global_bytes` | 50 GB |

- **Parar tudo:** `update sala_interno.tetos set midia_global_bytes = 0;`. O valor de volta é `50000000000`.
- **O livro.** `sala_interno.midia_no_r2` tem uma linha por caminho com o MAIOR tamanho já autorizado nele, e só `midia_fila_concluir` a apaga, depois de o Worker conferir. Trocar um arquivo por outro menor não devolve espaço. `sala_interno.midia_uso` é a linha única com a soma e os envios do dia: todo envio a trava antes de conferir.
- **Quem cobra** é `midia_pode_enviar`, um envio por sim, mesmo que o Worker não chegue a gravar. `registrar_midia` faz as mesmas perguntas (`midia_recusa`) só para o Mestre ler o motivo.
- **Só o Worker cobra.** `midia_pode_enviar` pede o segredo dele além do JWT de quem envia. Sem isso, a conta logada chamava a RPC direto e gastava o espaço e os envios do dia sem mandar arquivo.
- **O Worker** pergunta `midia_pode_comecar` antes de ler o corpo, corta no tamanho máximo e responde 201 sem regravar o que já está lá. Os 512 KB e 2 MB também estão em `sala-midia.js`: subir o teto pede os dois lugares e um `wrangler deploy`.
- **A faxina** espera 10 minutos por entrada, para o envio autorizado logo antes do fechamento. A fila leva uma entrada por Sala, só das que tiveram envio.
- **O pior mês (31 dias):** 40 GB pagos (US$ 0,74), 930.000 gravações e 595.200 listagens (1.525.200 de Classe A, menos 1 milhão grátis, cobrado por milhão inteiro: US$ 4,50). A Classe B cabe no grátis e o Worker fica no plano Free, que para em vez de cobrar. **Total: US$ 5,24.** O `t-sala-midia` refaz a conta e reprova se passar de 10.
- **Ver o uso:** `select u.bytes / 1e9 as gb, u.dia, u.envios from sala_interno.midia_uso u;`. Por conta: `select dono, sum(bytes) / 1e6 as mb from sala_interno.midia_no_r2 group by 1 order by 2 desc limit 10;`

Os 40 MB, 2.000 arquivos e 200 MB são os do gratuito: ver "Armazenamento dos apoiadores", abaixo.

O limite de envios por conta (`midia_envios_conta_dia`) conta no **dono da Sala**: o que um co-Mestre envia sai do limite do dono. A trava do sala-midia.sql e a do `midia_recusa` andam juntas, então aplique as duas.

Poucas contas grátis juntas ainda podem gastar a parte **gratuita**, enviando arquivos de verdade: quatro bastam para os 20.000 envios do dia, regravando um arquivo pequeno em cerca de um minuto. Encher os 25 GB pede mais. Aí a imagem para de subir para o gratuito até o dia virar ou a faxina passar, quem apoia segue, e a conta não cresce. Os tetos globais param todos. Mudar o do gratuito: `update sala_interno.tetos set midia_envios_gratuito_dia = 25000;`.

**Aplicar o segredo no envio (o autor). Feito em 2026-12-29, não repetir.** O Worker sem o segredo e o banco novo não se entendem, nem o contrário: trocar um só deixa todo envio em 503 até trocar o outro. Com o mapa ligado:

1. Conferir o segredo nos dois lados: `select segredo_sha256 is not null from sala_interno.faxina_midia;` e `npx wrangler secret list` em `cloudflare/sala-midia/` (tem de aparecer `SEGREDO_FAXINA`).
2. Criar a ponte: uma `midia_pode_enviar` de quatro argumentos que confere o segredo (`faxina_confere`) e chama a de três. Os dois Workers funcionam.
3. `npx wrangler deploy` e um envio de teste.
4. Colar o `supabase/sala-midia.sql` inteiro, que tira a de três argumentos.
5. Conferir: `select pg_get_function_identity_arguments(oid) from pg_proc where proname = 'midia_pode_enviar';` devolve **uma** linha, terminando em `p_segredo text`.

⚠ Um `sala-midia.sql` sem o segredo, colado depois, recria a de três argumentos ao lado da nova. O Worker continua funcionando, então nada avisa. Cole o novo e repita o passo 5. O `salas.sql` não mexe nisso.

**O teto do gratuito e o limite no dono da Sala ainda não estão no projeto.** Vêm com a migração `20261224140000_teto_de_envios.sql` e com o `sala-midia.sql` atual, colados em seguida ("Aplicar", abaixo).

Provas: `supabase/prova-abuso-midia-pglite.mjs` e `supabase/prova-midia-pglite.mjs`.

### O armazenamento de cada Sala (2026-12-28)

`public.uso_das_salas()`, sem parâmetro, devolve quanto cada Sala e a conta ocupam de imagens. Só leitura, e só de quem criou a Sala:
o co-Mestre não a recebe, porque o espaço é da conta dona. Sem login não executa, e a conta anônima recebe `Conta Necessária`. **SQL aplicado em 2026-12-29.**

```json
{
  "conta": { "usadoBytes": 1150, "limiteBytes": 209715200, "apagandoBytes": 450, "limiteAbertas": 5 },
  "salas": [{ "salaId": "uuid", "codigo": "ABC234", "nome": "Encontro", "grupo": "afty", "modelo": 2, "status": "aberta",
    "criadaEm": "...", "fechaEm": null, "fechadaEm": null, "recuperadaEm": null, "apagaEm": null, "usadoBytes": 700, "limiteBytes": 41943040, "arquivos": 12, "limiteArquivos": 2000,
    "apagando": false }]
}
```

- **Quais Salas.** As abertas, mesmo com zero, as fechadas que ainda ocupam espaço e as fechadas que ainda dá para recuperar (modelo 2, sem
  recuperação confirmada e no prazo), mesmo com zero. As abertas vêm primeiro, da mais nova para a mais
  antiga. Com `salas_permanentes` desligado, a parada há mais de `horas_parada` já vem como `fechada`, com `fechadaEm` nulo até a varredura passar.
- **Datas.** `fechaEm` é nulo: a Sala é permanente. Com `salas_permanentes` desligado, vem na aberta: última atividade mais `horas_parada`. `apagaEm` só na fechada: `fechadaEm` mais `dias_guardada`. Na
  parada que a varredura ainda não fechou, conta de quando ela parou, e pode ficar um pouco mais tarde. A varredura passa a cada 15
  minutos. `apagaEm` é quando a Sala some do banco. As imagens saem na faxina seguinte.
- **`limiteAbertas`** é `limite_de_salas(conta)`, hoje `salas_por_mestre`. Nulo é sem limite.
- **`usadoBytes` e `arquivos` da Sala.** Na aberta, a mesma conta de `midia_recusa` (o maior por caminho entre `midia_no_r2` e
  `sala_midia`). Na fechada, só `midia_no_r2`. É o valor cobrado: só a faxina o baixa.
- **Conta.** Soma `midia_no_r2` pelo dono, como `meu_armazenamento` do apoio. Pode ser maior que a soma da lista (Sala que já sumiu e
  espera a faxina) ou menor (imagem registrada e ainda não enviada). Mostre o total daqui, não some a lista.
- **`apagandoBytes`** já está dentro de `usadoBytes`: Salas na fila da faxina e Salas que já sumiram. A fechada e ainda não recuperada
  não está na fila, então vem com `apagando` falso.
- **Limites.** De `sala_interno.tetos`, na hora. Quando o apoio entrar, a função acha `faixa_da_conta` e `sala_apoio` e passa a usar o
  maior limite, sem colar nada de novo e em qualquer ordem. O limite da conta é o de `meu_armazenamento`. Quem desceu de faixa e tem
  uma Sala com limite guardado pode enviar um pouco mais nela do que esse total mostra.
- **Antes de aplicar**, a chamada volta com o erro `PGRST202` (função não encontrada), e o site deve seguir sem os números.

**Aplicar (o autor).** A migração das Salas permanentes já traz esta função na versão nova: colando aquela, pule esta. Se colar as duas, esta
antes. Copie o arquivo [`20261228120000_uso_das_salas.sql`](../supabase/migrations/20261228120000_uso_das_salas.sql)
inteiro com este comando do PowerShell, na raiz do repositório, cole em SQL Editor, New query, e clique em Run. Pode rodar de novo.

```powershell
Get-Content -Raw -Encoding UTF8 supabase/migrations/20261228120000_uso_das_salas.sql | Set-Clipboard
```

Confira no mesmo Editor. Esperado: `false`, `true`.

```sql
select has_function_privilege('anon', 'public.uso_das_salas()', 'execute') as anon_executa,
       has_function_privilege('authenticated', 'public.uso_das_salas()', 'execute') as logado_executa;
```

Depois rode a função de verdade, como a conta que mais ocupa espaço. Cole as duas consultas juntas, num Run só. Esperado: o JSON dessa
conta (`Conta Necessária` quer dizer que ninguém tem imagem guardada).

```sql
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub',
  (select r.dono from sala_interno.midia_no_r2 r group by 1 order by sum(r.bytes) desc limit 1))::text, true);
select public.uso_das_salas();
```

Desfazer: `drop function if exists public.uso_das_salas();`. Prova, com a pasta das migrações do apoio enquanto elas não estiverem aqui:

```bash
node supabase/prova-uso-das-salas-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist ../.apoio-api/supabase/migrations
```

### Armazenamento dos apoiadores (2026-12-24)

Quem apoia o site na APOIA.se guarda mais imagens de Sala. Há o vínculo automático (abaixo) e a liberação à mão.

| | Por conta | Por Sala | Arquivos por Sala | Salas abertas |
|---|---|---|---|---|
| Gratuito (`sala_interno.tetos`) | 200 MB | 40 MB | 2.000 | 5 |
| R$ 5 (`sala_interno.apoio_faixas`) | 500 MB | 80 MB | 3.000 | 10 |
| R$ 10 | 1 GB | 100 MB | 3.000 | 20 |
| R$ 20 | 2 GB | 120 MB | 3.000 | 50 |

- **Vale a faixa do dono da Sala.** Um co-Mestre apoiador não aumenta a Sala de outra pessoa.
- **A Sala guarda o limite** (`sala_interno.sala_apoio`, só para quem apoia), com o último dia do apoio que o deu. Se o apoio desce de faixa com a Sala aberta, ela segue no limite maior até esse dia. **Vencido, imagem nova é recusada** pela regra de quem não apoia, e regravar o que já existe continua passando. A Sala nova usa o de agora. Subir de faixa vale na hora. Nada é apagado antes do prazo de sempre. Efeito colateral: numa Sala vencida acima de 40 MB, o modo Estrito não recebe máscara nova.
- **Salas abertas** (decisões do autor, 2026-12-29 e 30): `sala_interno.limite_de_salas` lê a coluna `salas` da faixa (nulo é sem limite) e nunca dá menos que o gratuito. Para quem o apoio dá mais Salas, o teto de guardadas (30) nunca barra antes do limite de abertas: sobram pelo menos 10 para as fechadas, e sem limite de abertas ele não vale. O limite de 10 Salas novas por dia vale para todos. **Vencido ou tirado o apoio, nenhuma Sala fecha**: só criar outra é recusado enquanto a conta estiver acima de 5. Como as Salas são permanentes, o que já foi enviado fica até a Sala ser fechada.
- **Regravar sem crescer passa** por cima dos tetos de Sala, conta e corte do gratuito, para o bloco mascarado nunca ficar velho. Não passa por cima de `midia_global_bytes` nem dos limites de envios do dia, o do gratuito inclusive.
- **Corte do gratuito:** quando o site chega a `midia_gratuito_bytes` (25 GB), o gratuito para de subir arquivo novo (`Site Sem Espaço`) e quem apoia segue até os 50 GB. Nos envios do dia é igual: o gratuito para quando o total chega a `midia_envios_gratuito_dia` (20.000, `Limite de Envios do Dia`) e quem apoia segue até os 30.000.
- **Custo:** o pior mês continua o das travas acima (US$ 5,24), porque os 50 GB do site não mudaram. As faixas só dividem esse espaço.
- **Na tela:** o menu Conta mostra a faixa, o prazo e o uso (`public.meu_armazenamento()`). Sem o SQL, ou para conta gratuita sem imagem, não mostra nada.

**Aplicados em 2026-12-30** no projeto e conferidos (as 23 funções iguais às do repositório, e o visitante só executa as duas da faxina de imagens, que pedem o segredo do Worker). Para refazer ou montar outro projeto, no SQL Editor, cada arquivo inteiro e **nesta ordem**:

1. `supabase/migrations/20261224120000_apoio_armazenamento.sql`
2. `supabase/migrations/20261224130000_apoio_automatico.sql`
3. `supabase/migrations/20261224140000_teto_de_envios.sql`
4. `supabase/sala-midia.sql` (o envio passa a contar no dono da Sala, como o passo 3 confere)
5. `supabase/migrations/20261230120000_apoio_salas.sql`

Depois do passo 4, `select segredo_sha256 is not null from sala_interno.faxina_midia;` tem de dar `true` (recolar não apaga o segredo). O Worker não precisa ser publicado de novo: a mudança nele é só de comentário.

As Salas permanentes (`20261229120000`) já estão no projeto e têm de estar. Não precisa recolar o `salas.sql`, e pode ser antes ou depois do deploy do site. ⚠ Recolar um `salas.sql` anterior a estas mudanças volta os limites de todos ao gratuito. Recolar a primeira migração desliga o vínculo automático e o teto de envios do gratuito, e recolar a `20261229120000` volta o limite de Salas de todos para 5, os dois sem aviso nenhum: cole de novo o que vem depois na lista.

**No SQL Editor:**

```sql
select sala_interno.dar_apoio('email-do-login@exemplo.com', 10, current_date + 45);   -- faixa 5, 10 ou 20
select sala_interno.tirar_apoio('email-do-login@exemplo.com');                        -- as Salas abertas seguem até o prazo que tinham
select sala_interno.tirar_apoio('email-do-login@exemplo.com', true);                  -- fraude: tira também das Salas abertas
select u.email, a.faixa, a.valido_ate from sala_interno.apoiadores a join auth.users u on u.id = a.conta order by a.valido_ate;
update sala_interno.apoio_faixas set conta_bytes = 3221225472 where faixa = 20;       -- mudar o tamanho de uma faixa
update sala_interno.apoio_faixas set salas = 15 where faixa = 5;                      -- mudar as Salas de uma faixa (null é sem limite)
update sala_interno.tetos set midia_gratuito_bytes = 35000000000;                     -- mudar o corte do gratuito
```

O e-mail é o do login no site (Google ou Discord), que pode não ser o da APOIA.se. A data é o último dia que vale, no horário de Brasília.

Prova local: `node supabase/prova-apoiadores-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist`.

#### Vínculo automático com a APOIA.se

A conta aperta **Ativar Meu Apoio** no menu Conta. O servidor (`server/apoiadores.js`, rotas em `api/apoiadores/`) pede ao banco os e-mails que o Google ou o Discord confirmaram, pergunta à APOIA.se (`GET https://api.apoia.se/backers/charges/<email>`) e grava o mês pago. A API só responde se há apoio, se o mês está pago e quanto. Não há aviso automático (webhook) na documentação.

- **Regra:** um mês pago vale do dia 1 ao último dia dele, no horário de Brasília. A exceção é a estreia: dezembro de 2026 vale até 31/01/2027 (decisão do autor, 2026-12-24). No começo de cada mês o espaço extra só volta quando a APOIA.se confirma a cobrança, que no boleto pode ser só no dia 25. Vale a maior faixa entre os pagamentos que ainda valem e a liberação à mão. A rotina nunca mexe na liberação à mão.
- **Um apoio, uma conta:** o mesmo e-mail (código SHA-256) não vale em outra conta enquanto o pagamento anterior ainda vale, e nunca vale em outra se a conta foi bloqueada. Quem troca de conta de verdade pode ficar preso enquanto a antiga seguir sendo renovada: apague o vínculo e os pagamentos da antiga (abaixo).
- **Rotina diária** (cron da Vercel às 01:00 UTC, 22h de Brasília, `/api/apoiadores/renovar`: a API só mostra o mês atual, e rodar no fim do dia não perde o pagamento do último dia): só quem ainda não consta pago no mês e apertou o botão nos últimos 10 dias, ou pagou no mês passado. Quem pagou vai na frente da fila.
- **Cota:** a APOIA.se aceita 5.000 consultas por mês. O banco conta até `apoio_consultas_mes` (4.800) e tem três tetos: a renovação de quem pagou no mês passado vai até o fim, o botão para `apoio_consultas_renovacao` (800) antes, e a rotina de quem ainda não pagou para `apoio_consultas_botao` (1.000) antes disso. Cada conta aperta o botão no máximo a cada 10 minutos, 6 vezes por dia e 12 por mês.
- **Resposta com erro** (401, 429, 5xx, sem rede ou fora do formato) não muda o apoio de ninguém.
- `tirar_apoio` bloqueia o vínculo de quem já ativou. Na forma de fraude (`true`) bloqueia também quem nunca ativou. `dar_apoio` desbloqueia, e os pagamentos que a conta já tinha voltam a valer. Apagar a conta apaga o bloqueio.
- `dar_apoio` pelo e-mail só acha a conta cujo Google ou Discord confirmou aquele e-mail. Se o e-mail mudou no Google ou no Discord, use o id da conta, que serve sempre.

**Conferir no Supabase antes (vale para o site inteiro):** em Authentication, **Confirm email** ligado e **Manual linking** desligado. O site não usa o cadastro por e-mail e senha: se o provedor Email estiver ligado, desligue.

**Só o teste real responde:** (1) a unidade do valor; (2) se a APOIA.se trata `nome+algo@` ou pontos no Gmail como o mesmo apoiador; (3) se o apoio pago "muda de e-mail" quando o apoiador troca o e-mail na APOIA.se no meio do mês. Nos casos (2) e (3) um pagamento poderia ativar várias contas, e o código não tem como ver: a resposta não traz identificador do apoiador. Comparar o número de apoiadores do mês com o painel da APOIA.se.

**Ligar (o autor):** os passos 1 e 2 foram feitos em 2026-12-30, e os logins conferidos (Google e Discord com e-mail confirmado, **Confirm email** ligado, **Manual linking** e o provedor Email desligados). Os passos 3 e 4 também foram feitos em 2026-12-30: o vínculo está ligado.

1. Pedir a chave e o segredo à APOIA.se.
2. Colar no SQL Editor os cinco arquivos de "Aplicar", acima. Antes, conferir que o login marca o e-mail como confirmado (a consulta não mostra e-mail nenhum): `select provider, identity_data ->> 'email_verified' as confirmado, count(*) from auth.identities group by 1, 2 order by 1, 2;`. As linhas de `google` e `discord` têm de aparecer com `true`.
3. Criar na Vercel, só servidor, `APOIASE_API_KEY`, `APOIASE_API_SECRET` e `CRON_SECRET` (uma senha longa e aleatória). `SUPABASE_URL` e `SUPABASE_SECRET_KEY` são as mesmas do balanceamento.
4. Criar `VITE_APOIASE_ATIVO=1`, que mostra o botão, e publicar de novo.

**No SQL Editor:**

```sql
update sala_interno.tetos set apoio_consultas_mes = 0, apoio_consultas_botao = 0;          -- parar as consultas
update sala_interno.tetos set apoio_consultas_mes = 4800, apoio_consultas_botao = 1000;    -- voltar
select email_hash, count(distinct conta) from sala_interno.apoio_pagamentos group by 1 having count(distinct conta) > 1; -- um e-mail em duas contas
select n from sala_interno.apoio_consultas order by mes desc limit 1;                      -- consultas no mês
delete from sala_interno.apoio_vinculos where conta = '<id da conta>';                     -- pedido de exclusão
delete from sala_interno.apoio_pagamentos where conta = '<id da conta>';
```

Prova local: `node supabase/prova-apoio-automatico-pglite.mjs <pasta>/node_modules/@electric-sql/pglite/dist`. O servidor é provado por `asserts/t-apoiadores.mjs`.

### Travas de volume do Supabase (2026-12-23)

- **Nuvem pessoal** (`supabase/migrations/20261223120000_cota_da_nuvem.sql`): por conta, 6.000 linhas e 60 MB em `fichas`, 2.000 linhas e 60 MB em `chaves` (com as do VTT), em `nuvem_interna.tetos`. O maior uso real era de 834 fichas e 4,3 MB de chaves. Só o crescimento recusa, com `Nuvem Cheia` e o código `22GNC`. No site a linha recusada segue como não enviada, a Conta mostra Nuvem Cheia, e ela sobe quando houver espaço. A conta anônima não grava.
- **Sala** (`sala_interno.tetos`): 30 MB de fichas e sessões (`fichas_bytes_por_sala`), 30 cenas, 30 MB somando cena, blocos e névoa, 50 MB de paredes e portas (ver "O teto das cenas"), 5.000 desenhos contando os apagados. Um desenho apagado que volta ocupa uma das 500 vagas.
- **Registro:** o chat guarda só id, texto e autor. Quem não é Mestre tem 1.000 mensagens e 2.500 operações por Sala. Os Mestres e o resto têm orçamentos separados de 10.000 operações e 30 MB, então ninguém deixa o Mestre em Registro Cheio. A conta mora em `sala_interno.registro_uso`.
- **Nome e avatar** vêm de `auth.identities`, que só o login escreve, e o avatar só de `googleusercontent.com` e `cdn.discordapp.com`.
- **Balanceamento:** 20.000 linhas (`balanceamento_interno.tetos`). Cheio, a ficha nova é ignorada e a que já está atualiza.

Provas: `supabase/prova-travas-pglite.mjs` e a parte 6 de `supabase/prova-midia-pglite.mjs`.

#### O teto das cenas (2026-12-30)

Até aqui os 30 MB somavam só `sala_cenas.dados`: uma conta grátis fazia o banco crescer 66 MB num pedido de `gravar_cena` com blocos, e o teto marcava quase nada. A migração é `supabase/migrations/20261230130000_teto_das_cenas.sql`, para colar no SQL Editor (o `salas.sql` já a traz). **Antes de colar**, rode a consulta de leitura do cabeçalho dela.

| Número (`sala_interno.tetos`) | Vale |
|---|---|
| `cenas_bytes_por_sala` | 30 MB somando a cena, os blocos e a névoa, pelo tamanho gravado, com 256 B a mais por linha de bloco e de névoa. A conta é `sala_interno.bytes_das_cenas` |
| `segmentos_bytes_por_sala` | 50 MB de paredes e portas (`sala_interno.segmentos`, as linhas que a `gravar_cena` deriva da cena), perto de 100 mil com os ids do site. A conta é `sala_interno.bytes_dos_segmentos`: 220 B mais duas vezes os ids, por linha |
| `pisos_por_cena` | 30 |
| Blocos por pedido (fixo na `gravar_cena`) | 2 MB. O site manda a lista vazia |

Os quatro recusam só o que cresce (`Limite da Sala` nos dois tetos da Sala, `Operação Grande Demais` nos pisos e nos blocos): o que já passa continua podendo ser regravado igual ou menor. Medido em 2026-12-30: os mapas de teste do Dungeon Alchemist (pequenos, de 16 a 20 paredes, um e dois pisos) dão de 5 a 6 KB de cena, e uma simulação de 200 traços do Pincel num mapa de 4096 px deixa cerca de 63 KB de névoa no piso (as simulações mais pesadas não terminaram).

O teto conta o que está vivo. Regravação, aceita ou recusada, deixa linha morta até o vacuum. As paredes ficam fora dos 30 MB de propósito: na cena elas contam comprimidas, e na tabela cada uma é uma linha (com os ids do site, uma cena no máximo, com 20.000 paredes e 2.000 portas, são uns 10 MB ali).

Prova: `supabase/prova-teto-das-cenas-pglite.mjs`.

### Custo do tempo real no modelo 2 (T-36, 2026-12-22)

A medição **reprovou** o orçamento: pico de 168 mensagens em 1 s (entre 92 e 168 conforme a rede; o aceite era 30) e 39.899
numa sessão simulada de 3 horas (o aceite era 10.000). A meta que vale desde 2026-12-22 e o redesenho, que espera um sinal
para começar, estão em `docs/vtt-tempo-real-plano.md`. O pico pode passar dos 100 por segundo do plano grátis, que é o plano de
hoje. A decisão D-04 do autor é o Supabase Pro (cerca de 125 sessões por mês), ainda não assinado. Os cortes propostos estão em
`docs/vtt-t36-medicao.md` e a hospedagem com os gatilhos em `docs/vtt-t60-hospedagem.md`.

### O que o cliente precisa saber do banco

- `select *` em `salas` falha (o `senha_hash` está fora do grant). Liste as colunas.
- Assine `postgres_changes` sempre com filtro `sala_id=eq.<id>`: o filtro corta o evento antes da RLS
  e cada evento sem filtro é conferido contra todo assinante do projeto.
- Nenhum DELETE chega. Quando `sala_estado.versao` sobe, releia resumos, fichas, compartilhamentos e
  membros: é o sinal de que algo deixou de passar pela RLS sem evento.
- Evento acima de 1 MB chega sem os campos grandes: compare a `versao` e releia a linha.
- `gravar_ficha` recusa com `Versão Mudou` e a versão de agora no `details` do erro.
- O histórico e o log que o Mestre grava na sessão de um personagem são lidos inteiros pelo dono.
  Grave lá a versão que o dono pode ver (sem o combatente Oculto que agiu, sem a rolagem de criatura
  que ele não vê). O banco não enxerga dentro da sessão.
- Aceitar Sozinho é do aparelho do Mestre: o pedido nasce pendente e o Mestre aceita pelo
  `responder_pedido` (o jogador não consegue medir o delta de uma criatura que não lê). O pedido com aviso de ataque, ou com
  a marca `entrada.esperaMestre` (alvo com dono, sem dizer o motivo), não é aceito sozinho (`pedidosQueEntramSozinhos`).
- Presence com `supabase.channel('sala:<id>', { config: { private: true } })`. Com "Allow public access" desligado
  TODO canal é privado, e a documentação não diz se um canal só de `postgres_changes` entra sem política em
  `realtime.messages`. O mais simples é pôr as `postgres_changes` no mesmo canal `sala:<id>`, e a 7b confirma no projeto.
- O Encontro Finalizado de cada um se monta das linhas públicas e do que o aparelho recebeu ao vivo. Nunca relendo o
  registro completo no fechamento: a leitura completa segue a visão e os compartilhamentos de AGORA, e uma criatura que
  virou Aberta no fim abriria as operações de quando ela estava Oculta.
- O dono do alvo lê o pedido completo que um colega fez nele (para ter o id e a intenção e responder).

### Passo a passo (o autor)

1. **Antes**, em Database, Usage, anote o tamanho do banco (o teto de 500 MB é o mesmo da nuvem
   pessoal).
2. SQL Editor, New query, cole o `supabase/salas.sql` inteiro e clique em Run. Tem de terminar sem
   erro. Os avisos (NOTICE) que podem aparecer: pg_cron indisponível, publicação sem permissão,
   Presence sem permissão. Qualquer um deles, me mande o texto.
3. Realtime, Settings: **desligue "Allow public access"**. Sem isso o canal privado de Presence não é
   exigido. Hoje nada do site usa o tempo real, então desligar não quebra nada.
4. Rode as conferências de estrutura abaixo (como `postgres`, o papel padrão do Editor).
5. Rode o roteiro por papel com as suas duas contas (Google e Discord). Ao fim, apague a Sala de prova.

### Conferências de estrutura (como postgres)

```sql
-- 1. Publicação: as tabelas da Sala, sem salas, sem DELETE.
select (select string_agg(tablename, ', ' order by tablename) from pg_publication_tables
        where pubname = 'supabase_realtime') as tabelas,
       pubdelete, pubtruncate
from pg_publication where pubname = 'supabase_realtime';
```

Esperado: as 25 `sala_*` (8 do modelo 1 e 17 do modelo 2, sem `salas`), `pubdelete` e `pubtruncate` falsos.

```sql
-- 2. RLS ligada em todas e privilégios certos (tudo tem de dar o valor esperado ao lado).
select
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where c.relkind = 'r' and not c.relrowsecurity
     and (n.nspname = 'sala_interno' or (n.nspname = 'public' and (c.relname = 'salas' or c.relname like 'sala_%')))) as sem_rls, -- 0
  has_function_privilege('anon', 'public.ver_sala(text)', 'execute') as anon_executa,                        -- false
  has_function_privilege('authenticated', 'public.ver_sala(text)', 'execute') as authenticated_executa,      -- true
  has_function_privilege('authenticated', 'sala_interno.varrer(boolean)', 'execute') as interna_exposta,     -- false
  has_table_privilege('authenticated', 'public.sala_fichas', 'insert') as escreve_direto,                   -- false
  has_table_privilege('anon', 'public.sala_resumos', 'select') as anon_le,                                  -- false
  has_column_privilege('authenticated', 'public.salas', 'senha_hash', 'select') as le_senha;                -- false
```

```sql
-- 3. pg_cron (se ligado): a tarefa existe.
select jobname, schedule, command from cron.job where jobname = 'sala_varrer';
```

```sql
-- 4. Presence: as duas políticas de realtime.messages.
select policyname, cmd from pg_policies where schemaname = 'realtime' and policyname like 'sala:%';
```

### Roteiro por papel (prova da RLS no ar)

O Editor do Supabase mostra o resultado da ÚLTIMA consulta. Para agir como uma conta, use o seletor
de papel do Editor (canto de cima, "Role": `authenticated` e escolha o usuário). Se o seu Editor não
tiver o seletor, cole as duas linhas abaixo antes de cada consulta, na mesma execução (`<conta>` é o
id da conta):

```sql
select set_config('request.jwt.claims', '{"sub":"<conta>","role":"authenticated"}', true);
set local role authenticated;
```

Toda consulta do roteiro devolve `current_user` e `auth.uid()` na primeira coluna: se não aparecer
`authenticated` e a conta certa, o papel não pegou e o resultado não vale.

Os ids das contas (como `postgres`):

```sql
select id, email, raw_app_meta_data ->> 'provider' as provedor from auth.users order by created_at desc limit 10;
```

Nos passos, **M** é a conta do Google (Mestre), **J** a do Discord (jogador). Uma terceira conta (**N**,
qualquer outra, ou a de um amigo) prova o não membro. Sem ela, rode os passos de N com J ANTES do
passo 2.

**1. M cria a Sala e põe as criaturas.** Como M:

```sql
select current_user, auth.uid(), s.* from public.criar_sala('site', 'prova1234', 'Prova da RLS') as s;
```

Guarde o `sala_id` e o `codigo`. Ainda como M, uma consulta por execução:

```sql
select public.adicionar_combatente('<sala_id>', 'gob_oculto', 'criatura', 'Goblin Oculto');
select public.adicionar_combatente('<sala_id>', 'gob_barra', 'criatura', 'Goblin de Barra', null, 'barra');
select public.publicar_resumo('<sala_id>', 'gob_oculto', '{"pv": 50, "pvMax": 50}');
select public.publicar_resumo('<sala_id>', 'gob_barra', '{"pv": 18, "pvMax": 40}');
select public.gravar_estado('<sala_id>', 'ativo', 1, '{}', array['gob_oculto', 'gob_barra'], 'gob_oculto');
select * from public.gravar_operacao('<sala_id>', 'operacao', '{"id":"prova_1","tipo":"dano","alvo":"gob_oculto","entrada":{"valor":7},"delta":[{"caminho":["hpAtual"],"antes":50,"depois":43}]}');
select * from public.gravar_operacao('<sala_id>', 'operacao', '{"id":"prova_2","tipo":"dano","alvo":"gob_barra","entrada":{"valor":9},"delta":[{"caminho":["hpAtual"],"antes":27,"depois":18}]}');
select * from public.gravar_operacao('<sala_id>', 'rolagem', '{"id":"prova_3","rolagem":{"tipo":"teste","total":19}}', true);
```

Esperado: a operação `prova_1` (em Oculta) e a rolagem escondida voltam com `publica_id` nulo, a
`prova_2` com um id.

**2. N não vê nada.** Como N:

```sql
select current_user, auth.uid(),
  (select count(*) from public.salas) as salas,
  (select count(*) from public.sala_resumos) as resumos,
  (select count(*) from public.sala_operacoes_publicas) as publicas,
  (select count(*) from public.sala_membros) as membros;
```

Esperado: tudo 0. `select * from public.ver_sala('<codigo>')` devolve só o grupo e `trancada`, com
`papel` nulo.

**3. J entra.** Como J, uma por execução:

```sql
select current_user, auth.uid(), e.* from public.entrar_na_sala('<codigo>', 'errada') as e;
select current_user, auth.uid(), e.* from public.entrar_na_sala('<codigo>', 'prova1234') as e;
```

Esperado: `Senha Errada` na primeira, `papel` jogador na segunda.

**4. J não vê o Oculto em lugar nenhum.** Como J:

```sql
select current_user, auth.uid(),
  (select count(*) from public.sala_resumos where combatente = 'gob_oculto') as oculto_no_resumo,      -- 0
  (select publico::text from public.sala_resumos where combatente = 'gob_barra') as barra,           -- {"faixa": "ate_a_metade"}
  (select posicao from public.sala_resumos where combatente = 'gob_barra') as posicao_da_barra,      -- 1
  (select count(*) from public.sala_resumos where na_vez) as alguem_na_vez,                         -- 0
  (select count(*) from public.sala_ordem_mestre) as ordem_completa,                                -- 0
  (select count(*) from public.sala_operacoes) as registro_completo,                                -- 0
  (select count(*) from public.sala_operacoes_publicas) as registro_publico,                        -- 1
  (select coalesce(json_agg(r)::text, '') from public.sala_resumos r)
    || (select coalesce(json_agg(p)::text, '') from public.sala_operacoes_publicas p)
    || (select coalesce(json_agg(m)::text, '') from public.sala_membros m)
    ~ 'Oculto|gob_oculto|"total": 19' as vazou;                                                     -- false
```

```sql
select publica from public.sala_operacoes_publicas;
```

Esperado: só a `prova_2`, com `valor` 9 e `vida` em faixas (`acima_da_metade` para `ate_a_metade`),
sem número de Vida e sem `delta`.

```sql
select senha_hash from public.salas;
```

Esperado: `permission denied for table salas`. Faça o mesmo com `select * from public.salas`.

**5. A visão muda e a versão sobe.** Como M, `select public.definir_visao('<sala_id>', 'gob_oculto',
'nome');`. Como J, a consulta do passo 4 agora mostra `oculto_no_resumo` 1 (com `publico` vazio, só
o nome), a ordem com as posições 1 e 2, ele na vez, `vazou` verdadeiro (o nome agora é visível) e
`select versao from public.sala_estado` maior que antes.
Volte a Oculta e o Goblin some de novo, sem buraco na posição.

**6. Pedido.** Como J, `select * from public.gravar_operacao('<sala_id>', 'pedido',
'{"id":"prova_4","tipo":"dano","alvo":"gob_oculto","delta":[]}');` com o Goblin Oculto: tem de dar
`Combatente Ausente` (igual a um id que não existe). Em `gob_barra` o pedido entra. Como J,
`select * from public.gravar_operacao('<sala_id>', 'operacao', '{"id":"prova_5","tipo":"dano","alvo":"gob_barra","delta":[]}');`
dá `Sem Permissão`.

**7. O anon não chama nada.** No seletor de papel, `anon`: `select * from public.ver_sala('<codigo>');`
dá `permission denied for function ver_sala`.

**8. Remover e fechar.** Como M, `select public.remover_membro('<sala_id>', '<conta de J>');`. Como J:

```sql
select current_user, auth.uid(), conta, removido_em, (select count(*) from public.sala_estado) as estado
from public.sala_membros;
```

Esperado: uma linha só (a própria), com `removido_em` preenchido, e `estado` 0. `entrar_na_sala` de
novo dá `Removido da Sala`. Como M, `select public.fechar_sala('<sala_id>');` e qualquer gravação
depois dá `Sala Fechada`.

**9. Apagar a prova** (como `postgres`):

```sql
delete from public.salas where nome = 'Prova da RLS';
```

### Prova local (sem o Supabase)

`supabase/prova-salas-pglite.mjs` roda o `salas.sql` duas vezes num Postgres em WebAssembly (PGlite,
que NÃO é dependência do site) com os esquemas do Supabase imitados no pior caso de grant, passa por
todos os papéis e roda os casos de `asserts/sala-projecao-casos.json` nas funções do SQL, comparando
com o JavaScript. Em 2026-12-22 sobra uma reprovação antiga, o caso "tabelas publicadas", que ainda espera só as 8 tabelas do
modelo 1 (`docs/a-fazer.md`). Para rodar:

```bash
npm install --prefix ../pglite-prova @electric-sql/pglite@0.5.15
```

```bash
node supabase/prova-salas-pglite.mjs ../pglite-prova/node_modules/@electric-sql/pglite/dist
```

O que ela não cobre: o pg_cron, o tempo real em si (evento, filtro, Presence ao vivo) e o seletor de
papel do Editor. Esses ficam para o roteiro acima e para a 7b.

Do modelo 2 e do resto do banco, com o mesmo comando trocando o arquivo: `supabase/prova-` `acesso`, `chaves`, `comunidade`,
`delegacao`, `extensoes`, `lance`, `links`, `mapa`, `midia`, `notas`, `projetor` e `vtt`, todos com o final `-pglite.mjs`.

### O cliente da Sala (etapa 7b, 2026-11-18)

O `salas.sql` está no projeto de produção desde 2026-11-18 (o autor colou e desligou "Allow public access").
O cliente mora em `src/nuvem/` e usa o mesmo `cliente()` da nuvem pessoal (`nuvem-sync.js`): a mesma
sessão de login, nenhuma chave nova. A rota `/Sala/<código>` abre para todos.

| Arquivo | O que faz |
|---|---|
| `sala-rede.js` | uma função por RPC e as leituras (colunas listadas, nunca `select *`). O erro sai como `ErroDaSala` com o `codigo` do banco ("Versão Mudou", "Sala Fechada") e `rede: true` quando é falha de transporte |
| `sala-cliente.js` | uma Sala aberta: o retrato do que a RLS deixa ler, o canal privado `sala:<id>` com as `postgres_changes` das oito tabelas (filtro `sala_id=eq.<id>`) e o Presence, a releitura de tudo quando `sala_estado.versao` sobe e a cada (re)inscrição, a reconexão (de novo, até 30 s entre tentativas, e na volta da rede ou da aba), e a escrita com versão (`gravarComVersao`: "Versão Mudou" relê e reaplica a transformação, sem rede espera e tenta de novo conferindo se a gravação já tinha chegado). Cache em `sala_cache_v1:<id>`, fora de `fm_` e `afty_` |
| `sala-espelho.js` | o aparelho do jogador: a sessão de `sala_fichas` vai para `fm_ficha_sessao_afty_v1:<id>` pela loja (`aplicarRemoto`), a edição dele sobe como DIFERENÇA por cima da versão do banco, a ficha sobe quando ele a edita noutra aba, e ele publica o resumo dos próprios personagens |
| `sala-encontro.js` | o aparelho do Mestre que criou: o Encontro dele (a lista de sempre) publica cadastro, visão, estado e ordem completa, ficha e sessão das criaturas, resumos, operações e eventos, e recebe os personagens dos jogadores (ligados à Sala, pela `fonte` do `useEncontro`), as sessões deles e os pedidos. Também `abrirSalaDoEncontro` |
| `sala-oculto.js` | FOLHA. O Apelido Opaco e o id do personagem na Sala (`pj:<id da ficha>`) |
| `sala-fechamento.js` | o Encontro Finalizado de cada um e a recuperação do ausente no login seguinte |
| `SalaPagina.jsx` | a rota `/Sala/<código>`: decide qual tela mostrar (as telas são de `sala-ui/`, ver abaixo) |
| `sala-telas.js`, `sala-frases.js` | FOLHAS, a lógica pura das telas (faixa, colegas, Registro, sinais) e as frases do Registro |
| `sala-jogador.js` | as escritas do jogador: pedir, aceitar, recusar, Desfazer, iniciativa, Encerrar Meu Turno, chat e rolagem escondida |
| `sala-ui/` | as telas (Abrir Sala, Controles, entrada, escolha de fichas, tela do jogador, painel) e `sala-ui.css` |

Do modelo 2 (VTT):

| Arquivo | O que faz |
|---|---|
| `sala-lance.js` | o Encontro que mora no banco: o lance, a fila e o que fica guardado sem rede |
| `sala-vtt.js` | o mapa e o VTT na Sala: cenas, tokens, vista e mídia no cliente |
| `sala-projetor.js`, `sala-mascara.js`, `sala-arte.js` | o projetor do aparelho do Mestre, o corte da imagem no modo Estrito e a arte que sobe |
| `sala-visao.js` | o aviso Visão Parada de quem joga |
| `sala-medidas.js` | a Régua e a Área ao vivo: o envio, o filtro por conta e o fim |
| `sala-midia.js` | a lógica do Worker e o cliente da mídia |
| `sala-delegacao.js`, `sala-notas.js`, `sala-extensoes.js`, `sala-macros.js`, `sala-reacoes.js` | delegação, notas e materiais, extensões, macros e reações |
| `sala-recuperacao.js` | a recuperação do criador ausente |
| `sala-ui/MapaDoJogador.jsx`, `PecasDoMapa.jsx`, `ReacoesDoJogador.jsx`, `ExtensoesNaSala.jsx`, `MateriaisNaSala.jsx` | o mapa do jogador e as peças que só aparecem com o mapa ligado no grupo |

**O que o grupo da Sala decide (`vttLigado`, T-52).** Os grupos `afty` e `site` ligam sozinhos (`GRUPOS_DO_VTT`), e os outros só com a chave de aparelho
`dev_vtt`. Decide em que modelo a Sala NOVA nasce, e se o aparelho liga o mapa, o projetor, a
delegação, as notas e materiais, as extensões e as macros. Numa Sala que já é modelo 2, o Encontro pelo lance funciona sem
ela. Também não dependem dela a perda de acesso (abaixo) e o `p_build` mandado na entrada. A recuperação do criador ausente
depende em parte: com o mapa desligado no grupo da Sala vêm só o Finalizado e a sessão própria, sem cena, posição e mídia (ver "Modelo 2:
recuperação do criador ausente").

**Conferido no projeto (2026-11-18).** O canal privado `sala:<id>` com as `postgres_changes` e o Presence
juntos entra com "Allow public access" desligado, e os eventos chegam. A primeira inscrição pode cair com
"MissingPartition: Realtime was unable to find the expected messages partition", e a segunda tentativa
entra (o cliente tenta de novo sozinho).

**Quem está com o Encontro aberto (2026-11-27).** O Presence usa a conta como chave (`presence.key`), então duas abas da
mesma conta são duas entradas na mesma chave: a conta aparece uma vez e segue presente enquanto sobrar uma aba
(`contasDoPresence`). As telas leem `presencaNaSala` (`sala-telas.js`) pela peça `Presentes` (`sala-ui/PecasSala.jsx`), no
topo do Mestre e na faixa do jogador. Na queda do canal e no evento `offline` o retrato zera `online` (a cópia do Presence de
quem caiu é velha), e o primeiro `sync` da reinscrição a refaz. Os outros só veem a queda quando o servidor percebe pela
batida (esperado em dezenas de segundos, ainda não medido no projeto). ⚠ O `removeChannel` dispara CLOSED no canal que sai:
ele deixa de ser o `canal` do cliente antes, senão o CLOSED agenda uma reinscrição que derruba o canal novo. Presença é de quem está em `/Sala/<código>`: o Encontro aberto pela lista não entra no canal.

**O que o banco não esconde, resolvido no cliente.** O Mestre grava a sessão do personagem do jogador, que o
dono lê inteira. Antes de gravar, o id de toda criatura Oculta vira um APELIDO sem significado (hash com o
segredo da Sala, que só o aparelho do Mestre que a criou tem, em `encontro.sala.segredo`), e a entrada do
histórico feita por uma Oculta perde o detalhe da rolagem (o valor fica). O aparelho do Mestre traduz de
volta na leitura, e a duração aplicada por ela segue descendo no turno dela (autor, 2026-11-18, "Apelido Opaco").
Desde a revisão final (8b, 2026-11-18) vale também para a sessão de TODA criatura (e personagem) que o Mestre sobe (`sessaoQueSobe`): a criatura Aberta é lida
inteira por todo membro, e a condição com Aplicado Por de uma Oculta contava que ela existe. A base da mesclagem fica na vista do Mestre (ids de verdade), e a
versão que o co-Mestre grava é traduzida antes de entrar no Encontro.

**A escrita que desiste.** Quando a gravação da sessão de um personagem de jogador desiste (rede ou conflito sem fim), os passos da ação ficam guardados, e o Tentar
de Novo do aviso os aplica por cima da versão de agora do banco (`sessaoDoJogadorQueSobe`).

**A mesma mudança dos dois lados.** A mesclagem (`reaplicarSobre`, `usar-encontro.js`) leva a diferença de um
lado por cima da versão do outro, e nos números relativos do motor (Vida, PE, Alma, as cascas por fonte) leva
a SOMA: o Mestre tirando 5 e o jogador tirando 1 ao mesmo tempo dá -6, nunca -1.

**O personagem que chega com a luta começada** (entrou depois do Começar, ou a sessão dele chegou depois)
começa o combate na sessão dele, com a rodada da luta.

**Fechar.** O Mestre encerra a luta, espera as escritas chegarem ao banco e só então chama `fechar_sala`. O
Encontro dele vira Finalizado só com o Registro (`registroSala`): a sessão do personagem de um jogador fica
com o jogador e não vai para a nuvem pessoal do Mestre (autor, 2026-11-18, "Só o Registro"). Quem estava na
Sala grava o Finalizado na própria lista (`sala_<id da Sala>`), com a sessão final dos PRÓPRIOS personagens
(`sessaoFinal`, para consulta), e a sessão final na loja, só se a do aparelho não foi gravada depois da última gravação na Sala e do fechamento
(`salaMaisNova`, revisão final, autor, "Mais Nova Vence"). Quem estava fora recebe tudo no próximo login (`recuperarSalasFechadas`, no `App.jsx`):
as Salas fechadas de `minhas_salas` que não estão em `afty_salas_recebidas_v1` (lista de `{ id }`, vai para a
nuvem pessoal, e é ela que impede o Finalizado apagado de voltar). O Registro guardado é o público mais as
completas que o aparelho recebeu ao vivo ou que a própria conta escreveu, nunca uma releitura do completo.

### As telas e o que o cliente ganhou na 7c (2026-11-18)

As telas moram em `src/nuvem/sala-ui/` (guia delas em `docs/afty-encontros.md`, "As telas da Sala").

- **Volta pelo link:** para o criador da Sala sem o Encontro vinculado no aparelho, a tela indica que o Encontro está
  carregando ou indisponível. Se a leitura termina sem o vínculo, Controles da Sala permite fechar a Sala pelo banco.
  Reforços ficam na tela da luta quando o Encontro com o vínculo completo está disponível.
- **Sinais do jogador ao Mestre** como linha de `rolagem` (sem SQL novo): `dados.iniciativa` e `dados.fimDeTurno`. O banco confere que o jogador é dono do combatente que
  rola. O Mestre trata uma vez por linha, e o tratado fica em `encontro.sala.sinais` (`sala-telas.js`, `sinaisDoJogador`).
- **Rolagens da Ficha** viram linha de `rolagem` (id `rol:<id da rolagem>`): o espelho do jogador publica o que o `log` da sessão ganhou, e a ligação do Mestre o que o `log`
  de uma criatura ganhou. A rolagem escondida (`escondida: true`) é do Mestre ou do jogador, e só quem rolou e os Mestres leem (`migrations/20261223180000_sala_rolagem_escondida_do_jogador.sql`).
- **Pedido do jogador**: `registrar("pedido", ...)` com a intenção e `delta: []`. O dono do alvo responde por `responder_pedido` com a operação medida no aparelho dele.
- **Escrita que desiste**: `useSalaDoEncontro` devolve `falhas` e `tentarDeNovo`, e a tela do Mestre mostra o aviso.
- **Perda de Vida** (T-46, 2026-12-21) é tipo próprio nas duas `gravar_operacao` e na `publica` (o valor aparece em toda visão, como o Dano). O Dano pela Metade gravado como
  `dano` leva `entrada.metade`, e a `publica` o projeta em `metade: true` (frase Dano pela Metade). O dano pela entrada completa da ficha grava em `entrada.recebido` e
  `entrada.calculo` o bruto e cada etapa da conta. O SQL dessa mudança (`supabase/salas.sql`) foi aplicado no projeto com as
  ondas seguintes.
- **Macros na Sala** (T-46, ligadas em parte com `dev_vtt`: `sala-encontro.js` publica o catálogo e a execução aos outros
  Mestres e emite os eventos a partir do lance): os passos Escolher, Rolar, Registrar e o Dano Anulado gravam espécie `rolagem` (o Registrar e o Dano Anulado como
  `rolagem.tipo: "info"`, a escolha do Mestre escondida), o Operar grava `operacao` ou `pedido`. O primeiro registro leva a definição da macro, e a retomada por outro Mestre
  relê as linhas por `operacao_id like <execução>:%` (`lerExecucaoDaSala`). O que ainda falta ligar (retomada e Desfazer pela Sala) está em `docs/a-fazer.md`, seção da T-46.

### Modelo 2: recuperação do criador ausente

A lista procura Salas fechadas do criador em qualquer rota, e quem decide é o grupo da Sala. "A chave" abaixo é o mapa ligado nesse grupo. A RPC do dono devolve o documento de recuperação. Sem a chave, o cliente grava o Finalizado e recupera a sessão própria mais recente. Não grava cenas, posição ou nevoeiro, não baixa mídia e não confirma a recuperação no servidor. Com a chave, completa a mesma entrada antes de confirmar. Vale a janela normal de recuperação da Sala.

O tamanho da imagem avulsa (material e retrato) sai dos bytes baixados, porque as linhas gravadas antes da 0.21.1 vieram sem largura e altura em `sala_midia`. Só a cota cheia do aparelho diz Sem Espaço no Aparelho. Imagem que o depósito recusa por outro motivo é Mídia Indisponível.

### Modelo 2: fila sem rede, versão do cliente, reações e blocos (Onda 7, T-56, 2026-12-21)

- **A fila do lance** (`criarListaDaSala`, `src/nuvem/sala-lance.js`). Sem rede depois da primeira tentativa e das três esperas
  (0,8, 2 e 5 s), a fila PARA no lance, sem desfazer nada: o aviso é Sem Conexão com a Sala (com Tentar de Novo, no topo e
  no mapa, que segue usável) e o `esperar` recusa com Sem Conexão (o Fechar Sala para antes do banco). O lance em voo fica em
  `sala_cache_v1:<sala>:fila` (`{ v, conta, lance, pendentes, em }`, fora da nuvem pessoal) e a volta da rede (evento
  `online`, aba visível, leitura periódica que responde ou cliente Pronto) manda o MESMO corpo com o MESMO `opId`. Depois de
  recarregar, o guardado da mesma conta vai igual: o banco devolve `repetido` se já tinha gravado, e uma recusa (Versão
  Mudou, Turno Já Passou) não é refeita, porque a ação (`fn`) não sobrevive à recarga. As ações que estavam atrás dele se
  perdem e avisam Ações Não Enviadas. Com outra conta no aparelho o registro não sai nem some: espera a conta dele (T-68).
- **A versão do cliente**: `entrar_na_sala` leva `p_build` (`BUILD_DA_SALA`) SEMPRE, com ou sem `dev_vtt`
  (`entrarComBuild` em `sala-rede.js`, que cai na assinatura antiga só com PGRST202 ou 42883). O `dev_vtt` decide só em que
  modelo a Sala NOVA nasce. O build do piso T-67 (4afb3d5) manda `p_build` só com `dev_vtt`: com o mínimo em 1, o Mestre
  dele sem a chave é barrado como o build anterior.
- **`publicar_resumo` no modelo 2**: publica quem controla o combatente com Mover e Agir (Mestre, dono ou delegado
  ativo, inclusive a Oculta delegada), e o corte público é o `resumo_por_visao_vtt`. O espectador e o delegado só no
  Mover recebem Sem Permissão. O modelo 1 segue igual.
- **`vtt_mapa` desligado com a Sala aberta**: o lance continua, a vista para (`gravar_vistas` pede o mapa) e
  `pode_ler_midia` recusa a mídia a quem não é Mestre, mesmo com a concessão já gravada. O Mestre segue lendo (a
  recuperação depende disso).
- **Reações** (`src/nuvem/sala-reacoes.js`, C-15): a ida é o `emitir` com o evento `reacao` ao tópico pessoal do
  controlador (ou ao dos Mestres), o Automático ao nascer e o Sugerir depois do Enviar. A volta é uma rolagem `info` com
  `reacao` e id determinístico (`idDaResposta`). Quem aceita gasta a reação na sessão que controla, e o Mestre só troca o
  estado na fila. No mapa da Sala o controlador responde por `sala-ui/ReacoesDoJogador.jsx`.
- **Blocos**: a Sala passa sempre `canonico.blocos` da `gradeDaMidia` (`sala-midia.js`), a mesma grade do corte que sobe ao
  Worker e da remontagem. A regra padrão de `gradeDeBlocos` só acerta mapa sem escala.

Provas: `asserts/t-sala-fila.mjs`, `t-sala-reacoes.mjs`, `t-sala-blocos.mjs` e `supabase/prova-lance-pglite.mjs` (com o
roteiro no projeto real no cabeçalho).

### Usos em Aliados na Sala (P5, 2026-11-28)

O pedido `sessao` usa a mesma RPC dos pedidos existentes. Vai com `delta: []` e `entrada` com o aplicador, o grupo, o rótulo,
`efeitosAlvo` e o resumo do custo de PE, ação e uso. O dado já rolado vai no efeito. O jogador seleciona pelos resumos permitidos pelo banco.
Para evitar que o dono do alvo receba mudanças privadas da origem, a diferença da sessão da origem vai numa linha `rolagem` do próprio
combatente, referenciada pelo custo. O banco protege o corpo completo dessa linha com a mesma leitura de ficha da origem.

O dono do alvo mede o efeito no aparelho dele e envia um sinal de aceite. A Sala confere a autoria pelo dono do combatente no resumo.
O aparelho do Mestre confirma o pedido e grava as duas sessões, inclusive quando o dono consentiu. O Mestre também pode aceitar pelo jogador.
**Aceitar Sozinho**, desligado por padrão, usa o mesmo caminho quando o pedido chega. Na confirmação, o Mestre confere o efeito no alvo atual
e se as mudanças do custo ainda cabem na sessão da origem. Pedido vazio não vira um aceite. Recusar não grava nenhuma das sessões.
A cobrança manual de PE da Inspiração segue a escolha da ficha.

`responder_pedido` escolhe uma única resposta e registra o lote junto do aceite. Cada sessão grava a sua mudança e o recibo do id na mesma
versão. Se a conexão cair após a confirmação, o Mestre retoma pelo Registro e pula as partes já gravadas. Na Cura em Grupo, cada dono aceita
a sua parcela. A origem paga no primeiro aceite e o grupo identifica o pagamento para os demais. Desfazer reverte as parcelas aplicadas e o
custo do uso inteiro e recusa as parcelas ainda pendentes. O Mestre registra o lote do Desfazer como rolagem escondida para proteger as
sessões de todos os alvos e publica as operações individuais com as permissões de sempre.

O banco atual confirma o pedido numa transação e grava cada sessão em chamadas `gravar_ficha` separadas. Uma gravação pode ficar pendente
até o Mestre voltar ou tentar de novo. Se o estado mudar depois da confirmação, um conflito que não possa ser reaplicado fica no aviso do
Mestre. Para garantir a gravação simultânea das duas sessões mesmo nesse caso, seria necessária uma RPC transacional nova.

### Como usar a Sala (passo a passo)

Só com a nuvem ligada (conta Google ou Discord entrada).

**Mestre**
1. Abra o Encontro (planejando ou em luta) e clique em **Abrir Sala** no cabeçalho. Escolha uma senha (4 a 64 caracteres, o autor decidiu manter o mínimo de 4 em 2026-12-23). O código de 6 caracteres e o link
   `/Sala/<código>` aparecem com Copiar. Cada Mestre tem até 5 Salas abertas.
2. Mande o link e a senha aos jogadores. Criatura nova entra **Oculta**: troque a visão de cada uma (Oculta, Só Nome, Barra de Vida, Aberta) quando quiser mostrá-la.
3. Conduza a luta como no Encontro local. O personagem de cada jogador entra no Encontro sozinho, e o Mestre muda Vida, PE, Alma, condições e Efeitos nele. Cada mudança
   fica no Histórico da ficha do jogador, que pode desfazer.
4. Em **Controles** (o botão vira Sala `<código>`): Remover, Promover a Mestre (só quem criou), Trocar a Senha, Trancar e **Fechar a Sala**. Fechar encerra a luta e vira o
   Encontro Finalizado, com o Registro, na sua lista.

**Jogador**
1. Abra o link, entre com Google ou Discord, digite a senha e escolha **Jogador** (ou **Espectador**, sem ficha).
2. Escolha uma ou mais fichas e a iniciativa. Elas ficam ligadas nos dois sentidos: o que o Mestre muda aparece na sua ficha, e o que você muda aparece no Mestre.
3. Dano e cura em criatura ou em colega saem como **pedido**: o dono do alvo aceita (o Mestre, nas criaturas). Você abre a Ficha inteira de um colega só se ele a compartilhar.
4. **Encerrar Meu Turno** fica na faixa da luta. Rolagens e chat vão para o Registro.

**No celular (etapa E7 do app, 2026-11-20).** Na lista da Guilda, o botão **Sala** do cabeçalho aceita o código ou o link colado.
No celular e no app instalado, o **Editar** da Ficha na Sala abre o criador no mesmo app (e não numa aba nova), e Salvar ou Cancelar
voltam para a Sala. Um link de Sala aberto direto no app leva à Guilda no Voltar. Detalhes em `docs/app-celular.md`.

**Ausente no fechamento.** Quem não estava na Sala quando ela fechou recebe a sessão final das fichas e o Registro no próximo login (até 14 dias depois). Se usou a Ficha sozinho depois do fechamento, a sessão do aparelho fica, e a da
Sala fica no Encontro Finalizado para consulta.

### Manutenção

- **Mudar um teto**: `update sala_interno.tetos set ...;` (ver a tabela acima). Vale na hora.
- **Mudar a assinatura de uma RPC** numa versão nova do `salas.sql` exige `drop function` da antiga antes do `create or replace`. Senão a antiga fica no ar como
  sobrecarga, e o cliente pode chamar a errada. O arquivo é idempotente para tudo o mais e pode ser colado de novo.
- **A varredura** (`sala_varrer`, pg_cron a cada 15 minutos) apaga as Salas fechadas há mais de 14 dias (e fecha as paradas, só com `salas_permanentes` desligado). Conferir que roda:
  `select jobname, schedule, active from cron.job;` e `select status, start_time from cron.job_run_details order by start_time desc limit 5;`. Sem pg_cron, as RPCs
  de entrada varrem sozinhas (no máximo a cada 5 minutos).
- **Cota**: o banco do plano grátis é o mesmo das fichas (500 MB). Uma ficha completa em `sala_fichas` chega a 2 MB e sai quando a Sala fecha. Com a Sala permanente, só o Mestre fechando ou tirando o combatente a libera.
- **O que cresce sem teto**: `afty_salas_recebidas_v1` (um `{ id }` por Sala fechada que o aparelho recebeu, na nuvem pessoal). Ver `docs/a-fazer.md`.
- **Mídia no R2** (modelo 2): a fila de apagar é esvaziada pelo Worker. Conferir o gatilho no painel da Cloudflare quando ele
  estiver publicado.
- **Privacidade**: o que a Sala mostra aos outros membros está descrito em `public/privacidade.html`. Mudou o que viaja ou o que é guardado, mude a página junto.

### Testar no computador

⚠ **Com o `.env.local` o `npm run dev` fala com o Supabase de PRODUÇÃO**, e a nuvem pessoal sincroniza no dev para a conta logada. Use contas de teste. O arquivo não
fica no repositório (ignorado pelo git). Ele foi apagado em 2026-11-18 e voltou a existir desde então: confira antes de rodar o
dev. Para ver no navegador sem tocar a produção, faça um build isolado (`npx vite build --outDir <pasta fora do repositório>`)
com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` vazias no ambiente do processo.

1. `grimorio-tracker/.env.local` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (a chave publishable que o
   site no ar já usa), e `npm run dev`.
2. Duas contas em dois perfis do navegador. O login do Google
   recusa a janela que o Playwright controla: entre num Chrome comum com o mesmo perfil (`--user-data-dir`) e
   depois o roteiro usa o perfil já logado.
3. O Mestre abre `/Sala/Nova?encontro=<id do Encontro>&grupo=site`, põe a senha, e cai em `/Sala/<código>`.
4. O jogador abre `/Sala/<código>`, põe a senha, Pôr na Sala e Abrir Ficha.

A prova de 2026-11-18 (Playwright, as duas contas, no dev) passou em tudo: senha errada recusada, personagem do
jogador no Encontro do Mestre, o começo do combate na sessão do jogador, a Vida mudada pelo Mestre na Ficha
do jogador, a mudança do jogador no Mestre, mudança simultânea e conflito sem rede sem perder nenhum lado,
criatura Oculta em nenhuma resposta da rede do jogador (REST e quadros do tempo real), criatura em Barra sem
número de Vida, Finalizado do Mestre com o Registro, e o jogador ausente no fechamento recebendo a sessão final
e o Registro no login seguinte.

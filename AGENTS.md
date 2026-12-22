# agente.md: Diretrizes do Agente e Instruções Globais

Este arquivo define as regras de comportamento do agente de IA e de qualquer colaborador no repositório do Grimório do Afty (localizado em `work/grimorio-fm`). Você é um agente atuando em um ambiente colaborativo. O respeito estrito a estas regras é fundamental para o bom convívio do projeto e para evitar retrabalho, conflitos de código ou corrupção do sistema principal.

Antes de iniciar qualquer tarefa, leia os seguintes documentos nesta ordem:
1. `grimorio-tracker/docs/afty-status.md` (Comece pela seção "SESSÃO DE 2026-07-29" e depois leia "Contexto rápido").
2. `grimorio-tracker/docs/automacao-dsl.md`
3. `grimorio-tracker/docs/afty-formulas-base.md`

Em tarefas do VTT, leia também a seção **VTT, T-01: decisões do autor para incorporar ao plano** em `docs/a-fazer.md` antes de executar o prompt. Nas decisões que ela registra, a resposta do autor prevalece sobre o plano v1.2 e sobre cópias anteriores dos prompts, inclusive as da planilha.

## 1. Regras de Atuação do Agente e Workflow (Git)
- **Verificação Inicial de Contexto:** Sempre que iniciar uma sessão de trabalho, verifique se houve alguma alteração no repositório base (https://github.com/medicegabriel/grimorio-fm) para garantir que você está operando na versão mais recente do código.
- **Prevenção de Conflitos:** Por ser um projeto com vários colaboradores, ao preparar entregas ou mudanças, verifique sempre se há conflitos com o repositório remoto. Proteja o trabalho da equipe.
- **Limites de Autonomia (Commits):** O agente **nunca** deve rodar `git commit` ou `git push`. Apenas prepare as mudanças, avise sobre possíveis conflitos e deixe o autor humano realizar o commit.
- **Comunicação Ativa:** Pare e pergunte sempre que tiver dúvida de regra. É obrigatório pedir esclarecimentos em vez de agir com base em suposições.

## 2. Arquitetura e Limites de Código (A Regra de Ouro)
- **NÃO TOQUE NO GRIMÓRIO 2.5.2:** O sistema base está em produção e é estritamente **somente-leitura**.
- Tudo dentro de `src/components/` (incluindo `builder-controls.jsx`, `AutomationBuilder.jsx`, `fm-dsl.js` e as pastas `sections/`) pode ser importado, mas é **somente-leitura**, salvo as exceções autorizadas na seção 6.
- Se precisar de algo do 2.5.2 que não pode ser importado, copie para o lado do Afty e documente no código a origem do arquivo.
- **Isolamento do Afty:** Todo o sistema Afty (motor, telas, catálogos) vive **exclusivamente** em `src/systems/afty/`. A rota correspondente é `/Afty`, que é escondida e possui storage isolado. A nuvem pessoal e a **Sala online** (Encontro com várias contas) vivem em `src/nuvem/` e `supabase/`, ao lado do Afty: o Encontro (`src/systems/afty/encontros/`) só importa de `src/nuvem/` um módulo puro (`sala-telas.js`, que por sua vez só importa as FOLHAS `sala-projecao.js` e `sala-frases.js`). Guias: `docs/afty-encontros.md` e `docs/nuvem-supabase.md`. O SQL da Sala o autor cola no Supabase, o agente nunca roda.
- A regra de qual ficha usar vem sempre de `creature.rulesVersion`, não da rota onde ela foi aberta.
- **Validação de isolamento:** Confira o diff em `src/components/`. Ele deve conter somente alterações já autorizadas na seção 6, preservando trabalho local anterior à tarefa.

- **App de celular:** a infraestrutura de celular e do app instalável mora em `src/celular/`, e o plano, as medições e o desligamento de cada peça em `docs/app-celular.md`. O manifesto e o convite de instalar valem só em `/EraDeOuro`. Nunca os ponha em `/`, `/Player` ou `/Afty`.

## 3. UI, Escrita e Regras de Negócio
- **Skill de design obrigatória:** Antes de qualquer mudança na interface, abra e siga a skill `design` disponível no Codex. Use `DESIGN.md` e `docs/normas-design.md` como referência do projeto, reaproveite os componentes e tokens existentes e confira a tela alterada no navegador em larguras de desktop e celular.
- **Criação nativa de habilidades (orientação do autor em 2026-10-22):** Construa habilidades e Feitiços com o sistema de criação existente, usando suas categorias de Dano, condições, Auxiliar, Especial, Transformação e Passivo/Característica e o Motor de Automação quando necessário. Priorize adaptar a proposta aos recursos e às tabelas já disponíveis, mantendo coerência entre a descrição e o resultado calculado. Não use a categoria Personalizado como atalho para registrar números ou textos livres que o criador consegue representar. Reserve Personalizado aos casos excepcionais que não possam ser adaptados, documentando a limitação concreta. Não basta trocar o rótulo, os campos e efeitos devem alimentar o cálculo nativo.
- **Homebrew e habilidades (orientação do autor em 2026-10-22):** Ao receber uma proposta, crie as habilidades e os Feitiços correspondentes nas áreas próprias de Habilidades/Feitiços, com descrição, ação, custo, alcance, duração e efeitos baseados no texto enviado. No Perfil Amaldiçoado, mantenha apenas o Funcionamento Básico da técnica. Não use Funcionamentos Básicos para publicar a ficha narrativa, aparência física, histórico, instruções de implementação ou descrições individuais das habilidades. A narrativa específica de uma habilidade fica na descrição dela. Filtre títulos de seção, numeração do documento e observações editoriais, sem inventar requisitos. Documente as adaptações de homebrew necessárias para usar o sistema de criação existente. Essa orientação vale para os próximos homebrews e addons.
- **Fidelidade (VERBATIM):** O texto de regra vem exatamente como está no livro. Não parafraseie, não resuma, não invente. Se a regra for ambígua ou estiver faltando, registre a dúvida em `grimorio-tracker/docs/a-fazer.md` e pergunte ao autor.
- **Texto de regra do Eclesiastes (autor, 2026-12-19):** antes de redigir ou revisar texto de regra do Eclesiastes (habilidades, Talentos, Dádivas, origens, itens, condições e regras que o jogador lê em `/Eclesiastes`), leia o `ESCRITA.md` na raiz do repositório de design `medicegabriel/eclesiastes-design` (na máquina do Gabriel: `C:\Projetos\Grimorio\Eclesiastes\ESCRITA.md`) e passe a lista de checagem dele. Rótulos e regras de interface não mudam.
- **Caracteres Proibidos:**
  - É expressamente proibido usar o travessão Unicode (U+2014 / em-dash) em qualquer texto novo ou alterado (documentação, UI, comentários, mensagens). Prefira vírgula, dois-pontos ou parênteses. Não introduza este caractere ao editar textos antigos.
  - Nunca use ponto-e-vírgula (`;`) em textos que aparecem na interface (UI).
- **Sem Explicações na UI:** Nada de textos explicativos na interface (sem hint, nota, lore ou fórmulas matemáticas escritas). Mostre apenas resultados e avisos.
  - A explicação de cálculos e números vai no `hover` das fontes.
  - A explicação de itens vai no atributo `title`.
  - O criador de fichas calcula, ele não ensina.

## 4. Validação de Entrega
Antes de devolver o código ao usuário, execute mentalmente ou sugira a execução do seguinte checklist:
1. `npx eslint src/systems/afty/`
2. `npx vite build`
3. `npm run asserts` (incluindo asserts de lógica rodando o `deriveAfty` via `node --input-type=module`).
4. Conferência do comportamento no navegador.
5. Conferência do diff para garantir a ausência de conflitos não resolvidos, de alterações na pasta `src/components/` e de uso do caractere U+2014.

## 5. Atualização de Documentação e Registro de Tarefas (OBRIGATÓRIO)
O agente nunca deve terminar uma tarefa sem registrar seu rastro de desenvolvimento:
- **Fechamento de Tarefa:** Ao concluir qualquer demanda, retire imediatamente a entrada correspondente da fila em `grimorio-tracker/docs/a-fazer.md`.
- **Histórico de Sessão:** Registre um resumo claro da decisão tomada ou da implementação concluída em `grimorio-tracker/docs/afty-status.md` (atualizando a sessão atual).
- **Manutenção do Motor de Automação:** Se você criar, editar ou corrigir qualquer comportamento do Motor de Automação, do DSL ou das fórmulas, é **obrigatório** documentar essa mudança atualizando os arquivos `grimorio-tracker/docs/automacao-dsl.md` e/ou `grimorio-tracker/docs/afty-formulas-base.md`.
- **Consistência Final:** Atualize contagens, caminhos e estados de implementação ao alterar o código. Não deixe decisões já tomadas marcadas como perguntas em aberto.

## 6. Registro de exceções existentes no remoto (2026-10-03)

Lista recebida da main atualizada. Preserva o registro das alterações já aceitas pelo autor. Esta integração não altera arquivos de `src/components/`.

No registro abaixo, Forma 1 é parâmetro opcional com o padrão preservado e valor decidido em `src/App.jsx`. Forma 2 é leitura de campo exclusivo de fichas novas, comparando a string crua, sem importar Afty na 2.5.2. Forma 3 é mudança pedida pelo autor para as três rotas.

- As exceções aceitas em `src/components/`:
  - `useCreatureStorage.js`: `namespace` e `defaultRulesVersion` (2026-07-15, o nascimento do `/Afty`). Forma 1.
  - `Dashboard.jsx`: a entrada `beyond` no `PATAMAR_STYLES` (2026-08-18). Forma 2.
  - `Dashboard.jsx`: o card e o fantasma do arrasto da ficha de jogador escondem Patamar, HP, PE e Defesa e trocam "ND" por "Nível" (2026-08-30). Forma 2.
  - `Dashboard.jsx`: `titulo` e `showSystemView` (2026-09-09). Forma 1.
  - `Dashboard.jsx`: `vocab` (2026-09-10). Forma 1.
  - `Dashboard.jsx`: a opção Usuário de Maldições (`usuario_maldicao`) no filtro de Origem (2026-12-02). O autor autorizou apenas essa nova opção.
  - `Dashboard.jsx`: `folderView` e `onFolderViewChange` (2026-10-04), opcionais com seleção local por padrão. O `App.jsx` conserva e salva a última pasta nas três rotas, a pedido do autor. Forma 1.
  - `Dashboard.jsx`: `onGoToMestre` (2026-11-11), o botão Mestre do cabeçalho, desenhado só quando a prop vem. Só o `/EraDeOuro` a passava, e abria a Mesa do Mestre. **A Mesa do Mestre saiu em 2026-11-17 (Encontro Unificado, etapa 6b) e o `App.jsx` deixou de passar a prop: a exceção ficou SEM USO.** O código dela segue no `Dashboard.jsx` porque `src/components/` é somente-leitura, e fica ali, sem efeito, até o autor decidir tirá-la. Autor consultado antes ("Botão Mestre no Cabeçalho"). Forma 1.
  - `Dashboard.jsx`: `encontrosBloqueados`, `cabecalhoTitulo` e `cabecalhoAcoes` (2026-11-16), opcionais com o cabeçalho de sempre por padrão. O `App.jsx` passa o cadeado dos Encontros em `/` e `/Player`, o alternador Criatura e Player nas duas e a Conta da nuvem nas quatro rotas. Autor consultado antes ("Dentro do cabeçalho", "Nas duas rotas públicas"). Forma 1. **O cadeado saiu em 2026-11-18** (depois da revisão final do Encontro Unificado, a pedido do autor): o `App.jsx` deixou de passar a prop `encontrosBloqueados`, que ficou SEM USO, como a `onGoToMestre`. O código dela segue no `Dashboard.jsx`, sem efeito, até o autor decidir tirá-la.
  - `Dashboard.jsx`: o `h1` do título do cabeçalho ganhou `m-0!`, `text-xl!`, `sm:text-2xl!`, `leading-tight!` e `tracking-normal!`, e a linha principal e a linha do alternador no celular (que trocou `mt-2` por `mb-3`) ganharam `mb-3` para não encostar no medidor (2026-11-17), porque o `h1` global do `index.css` vencia o tamanho pedido e deixava o título torto em relação aos botões. Autor consultado antes ("Nas quatro rotas", "O que o código pede"). Forma 3.
  - `CombatTracker.jsx` e `CombatantPanel.jsx`: `onRolar` (2026-11-23), opcional, sem prop o painel é o de sempre. Com ela, a ficha da Criatura do `/` rola direto: o clique na Iniciativa, num Teste de Resistência ou numa Perícia e os botões Rolar Acerto e Rolar (dano) da Ação mandam um pedido (`{ tipo: "teste", rotulo, bonus, margem }` ou `{ tipo: "dano", rotulo, notacao }`). O `CombatTracker` só repassa. Quem rola e mostra é o lado do Afty: o `App.jsx` carrega a casca `src/systems/afty/ui/CriaturaComRolagem252.jsx` na tela `tracker`, com `ui/rolagem-252.js` e a `ui/BandejaDeRolagens252.jsx`. ⚠ Nenhuma linha antes do fim do `CombatantPanel.jsx` foi acrescentada (as mudanças entram no fim de linhas que já existiam, e `Rolavel`, `RolarAcerto` e `RolarDano` moram no fim do arquivo), porque o `m252-vital.js` cita linhas dele como origem e o `t-encontro-252-porte.mjs` confere. Pedido de jogador no lançamento, autor consultado antes ("Exceção Forma 1"). Forma 1.
  - `useCreatureStorage.js`: a abertura não regrava a biblioteca quando nada mudou (2026-11-26). A leitura diz se a migração (`folderId`, `rulesVersion`, `isBuiltIn`) acrescentou ou trocou algum campo, ou se o valor gravado não era uma lista legível. Sem mudança, a primeira gravação das fichas e a das pastas são puladas, por identidade da lista lida (o efeito dobrado do StrictMode segue pulando, e todo setState grava como antes). Até aqui cada abertura regravava a lista inteira e o `fm_creatures_meta_*`, acionava o gancho da nuvem (`instalarGancho` em `src/nuvem/nuvem-sync.js`) e custava cerca de 165 ms com 60 fichas no celular. Ficha com campo faltando continua gravada na primeira abertura. Diagnóstico de carregamento, autor consultado antes ("Sim, nas três rotas (Forma 3)"). Forma 3.
  - `Dashboard.jsx`: a lista monta em duas levas (2026-11-26). Os primeiros 18 cards (`PRIMEIRA_LEVA`) entram com a tela, e o resto numa transição depois do primeiro quadro, uma vez só por montagem. O `SortableContext` recebe as mesmas fichas que estão na tela. O `CreatureAvatar` ganhou `loading="lazy"` e `decoding="async"`. O arrasto já era ligado só nas vistas que reordenam (todas menos Criaturas Base), e não mudou. Com 60 fichas, a montagem de uma vez dava 264 ms de TBT no celular. Diagnóstico de carregamento, autor consultado antes ("Tudo, nas três rotas (Forma 3)"). Forma 3.
  - `PdfFab.jsx` e `PdfViewerModal.jsx`: a janela do Livro de Regras virou flutuante, arrastável, redimensionável e minimizável, em `z-[120]` (2026-10-02). Forma 3.
  - `StorageMeter.jsx`: com o armazém em IndexedDB ligado (`src/armazem/armazem.js`), a barra de Uso de Memória mede o armazém mais o localStorage contra a cota do navegador (`navigator.storage.estimate`), lendo `globalThis.__fmArmazem` sem import. Sem o armazém, o medidor é o de antes (2026-11-28). Autor consultado antes ("Sim, exceção no medidor"), vale nas quatro rotas. Forma 3.
  - `io-utils.js`: o `parseImportText` dá "Sem nome" à ficha sem nome em vez de derrubar o pacote inteiro (2026-10-03). Forma 3.
  - `CombatantPanel.jsx` (2026-11-27): o controle Vida Temporária no cartão de Pontos de Vida, com a reserva nova `combatState.hpTemp`. O dano à Vida passa por ela, depois da Guarda Inabalável, nos três caminhos do `setVital`, e a `VitalBar` soma a reserva ao `+N`. Vale o maior, até metade do PV máximo (Livro p.366). A conta mora em `src/fm-pv-temporario.js` (FOLHA, fora de `src/components/`), que o Encontro também lê, e o comentário do `createInitialCombatState` em `src/fm-encounter.js` foi atualizado. ⚠ Como nas rolagens, nenhuma linha antes do fim do arquivo foi acrescentada. Autor consultado antes ("Grimório (/)", "Reserva separada", "Sim, no cartão", "Livro: maior e teto"). Forma 2 na conta (lê o campo `hpTemp`, que ficha antiga não tem, e sem ele o dano é o de sempre). O controle aparece sempre, como autorizado em "Sim, no cartão", e só a ficha da 2.5.2 monta este painel.
- `src/systems/afty/` concentra o motor, as telas e os catálogos compartilhados por `/Afty` e `/Player`. A regra de uma ficha vem de `creature.rulesVersion`, não da rota em que ela foi aberta.
- Não faça commits nem envie alterações. O autor cuida dessa etapa.
- Antes de mudar código, confira a documentação específica e a implementação. Para mudanças de lógica, use `npm run asserts`; para mudanças de tela, confira também o comportamento no navegador.

## Documentação

- `docs/a-fazer.md` é a fila atual. Ao concluir uma entrada, retire-a da fila e registre a decisão ou a implementação no guia correspondente ou em `docs/afty-status.md`.
- `docs/afty-encontros.md` é o guia do Encontro unificado e das telas da Sala, e `docs/nuvem-supabase.md` o da nuvem pessoal e do banco, cliente, uso e manutenção da Sala. Mudou o que a Sala envia ou guarda, mude também `public/privacidade.html`.
- `docs/afty-status.md` é o histórico de sessões. Afirmações datadas nele não substituem a verificação do código atual.
- Atualize contagens, caminhos, estados de implementação e instruções de navegação quando o código mudar. Não apresente uma decisão já tomada como pergunta em aberto. Antes de entregar, confira o diff e a resposta para garantir que não foi introduzido nenhum U+2014.

## Novidades da página inicial (autor, 2026-11-27)

**Toda atualização é publicada junto com o commit e o push.** A nota que conta o que mudou entra no mesmo commit da mudança, para o site e as Novidades irem ao ar juntos. Vale para quem for publicar, autor ou colaborador. Esta regra não muda quem faz o commit e o push.

**Como escrever**
- Linguagem humana, sem termos técnicos. Nada de nome de arquivo, de código, de commit ou jargão de programação.
- Conte o que mudou para quem usa o site, em frases diretas, com os nomes que aparecem na interface. Exemplo: "Ao abrir um feitiço na ficha, você agora vê os efeitos dele, um por um."
- Diga onde encontrar a mudança quando isso ajudar.
- Sem elogio vago, frase pronta, travessão (U+2014) ou ponto e vírgula.
- Publique só o que foi confirmado.

**O que fica de fora**
- Mudança que o visitante não percebe (documentação, testes, organização do código).
- O que é só de Addon, e o que é só de `/Afty`, `/EraDeOuro` ou `/Eclesiastes`.

**Onde escrever**
- A versão nova vai no topo de `src/home/novidades/notas-recentes.js`, com `versao`, `titulo` e `notas`. Cada nota tem `data` (AAAA-MM-DD), `texto` e, se ajudar, `onde`.
- As recentes guardam só duas versões. A mais antiga passa para o topo de `src/home/novidades/notas-anteriores.js`.
- Na numeração, o segundo número sobe com uma área ou um conjunto de recursos (0.14, 0.15), e o terceiro marca ajustes em seguida (0.14.1).

## Itens descartados pelo autor (leia antes de aceitar um prompt ou uma fila)

- **Corpo Amaldiçoado Mutante (Livro p.39 a 41, os três núcleos): ABANDONADO E EXCLUÍDO DO SITE EM DEFINITIVO (autor, 2026-10-30).** Não implemente, não reabra e não pergunte de novo. Se um prompt, uma análise ou a fila citar o Mutante, **desista da ideia, pule a parcela e vá fazer outra coisa.** A entrada saiu de `afty-origens.js` e `asserts/t-mutante-descartado.mjs` falha se ela voltar. Não confundir com o que continua valendo: os `multiplosNucleos` das invocações, a Anatomia Carapaça Mutante e a origem Maldição.

## Fonte do Livro de Regras (2026-10-05)

- Leia o Livro de Regras 2.5.2 em `C:/Projetos/Grimorio/F&M 2.5.2 - Livro de Regras.md`, fora do repositório. Confirme o acesso e o SHA-256 `1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a` e registre esse hash como versão da fonte nos lotes.
- Cite a página impressa pelo último `<!-- página N -->` acima do trecho. Use o PDF do Livro somente para desempate documentado. O Grimório das Maldições continua em PDF.
- Cópias antigas do Markdown não são prova válida. A proveniência está em `C:/Projetos/Grimorio/_backup-livro/correcoes.md`. Não altere nem copie a fonte externa, nem reproduza U+2014 no repositório. O protocolo dos registros está em `docs/revisao-automacao/LEIA.md`.

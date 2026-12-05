# Criador de Funcionamento Básico: guia de 2026-11-08

## Fonte e decisões

Fonte fornecida pelo autor: `C:/Users/marcu/Downloads/Cola para criação de Feitiços 2.5.2.pdf`.
Título interno: Guia de Fundamentos Amaldiçoados. 12 páginas, numeração física do PDF.
SHA-256: `513a7f07418c9fa01f80ee3892c8884c4522e70da5b1f4e486704bbdd5afe6a7`.
Texto extraído e tabelas das páginas 2, 8 e 12 conferidas visualmente.
Este documento descreve a implementação, não substitui o texto de regra.

O autor confirmou explicitamente em 2026-11-08:

- Itens: **5 × BT**, seguindo a página 5, em lugar de 10 × BT na tabela da página 2.
- Aptidões: níveis **1, 5, 9 e 13**, seguindo a regra da página 4, em lugar do nível 7 no exemplo.

Essas alternativas não aparecem mais como seletores nem dúvidas em aberto.
Campos experimentais `itensPorBT` e `progressao` de arquivos antigos não mudam
os valores efetivos. Não é necessário regravar fichas para aplicar a decisão.

## Local e dados

No criador, Perfil Amaldiçoado > Funcionamento Básico > Criação do Fundamento.
`core.fundamentoGuia = { versao: 1, escolhas: [...] }` guarda as escolhas.
Há 23 opções de seleção: a linha Aptidão da tabela foi separada em Aptidão
e Nível de Aptidão, com seus respectivos custos, e inclui o movimento espacial
da página 3. O orçamento do fundamento principal é 4 pontos.

O editor impede adicionar benefícios além do orçamento. Uma configuração
importada acima de 4 pontos recebe aviso e não emite seus bônus automáticos.
Desvantagens não aumentam os pontos. Fichas antigas mantêm descrição e motor
livre, sem conversão implícita. Funcionamentos adicionais e addons permanecem
com seus próprios editores anteriores, sem receber orçamento novo desta tela.

## Integração efetiva

- Benefícios de BT inteiro: perícia específica, RD por tipo, movimento e dano fixo.
- Benefícios de metade do BT: acerto específico, CD de Feitiço, TR específico e Defesa.
- Divisão de um ponto em dois benefícios diferentes de metade do BT, apenas entre opções de BT inteiro.
- Crítico: uma arma ou ataque desarmado, redução de 1 no nível 9 e mais 1 no nível 15.

`resolverFundamentoGuia` compila efeitos nativos em `efeitosDaTecnica`.
As expressões são `bt` e `piso(bt / 2)`. O crítico usa o nível efetivo de
`nivelDaFicha`, incluindo a Carteira quando aplicável. A origem continua
`tecnica`, no grupo exclusivo `funcionamentoBasico`. Não grava cópias desses
efeitos em `core.tecnicaEfeitos`, evitando duplicação ao editar ou recarregar.

O criador calcula também a quantidade de itens, a tabela de terreno para BT
2 a 6, o limite padrão de usos de Aleatoriedade e o limite inteiro de gasto
numérico de Acúmulos. Mostra a progressão confirmada de aptidões.
Esses resultados são parâmetros de criação, não contadores de combate.

## Limites atuais

As demais seleções registram parâmetros específicos e avisam que sua execução
não é automatizada pela seleção. Escolher Aptidão não concede automaticamente
seu benefício parcial ou total. Escolher Itens não insere nem consome inventário.
Selecionar Transformação não altera por si só os Feitiços vinculados. O mesmo
vale para Domínio, Shikigami, Equipamento, Ofício e as mecânicas narrativas.
Não foram concedidas imunidades irrestritas a partir das opções de anulação.

Há avisos para Compreender o Traçado da Alma sem Ver Traçado da Alma e para
Invocação Definitiva sem a confirmação de Restrição do Mecamaru. A confirmação
é declarativa, não valida automaticamente a origem da ficha.
Campos de descrição não equivalem à validação de todas as regras específicas
do PDF. A extensão dessa automação está registrada em `docs/a-fazer.md`.

## Verificação

`asserts/t-fundamentos-guia.mjs` cobre orçamento, escolha inválida, divisão,
pré-requisitos, crítico nos limiares, 5 × BT, progressão confirmada,
compatibilidade com dados experimentais, persistência e aplicação via deriveAfty.
O build passou, com os avisos existentes de versão do Node e tamanho do bundle.
ESLint passou. O teste específico passou pelo executor oficial com 36 asserts.
A coleta G00 reconhece os módulos novos após sua classificação em `escopo.json`.
A suíte geral ainda tem uma pendência de reconciliação do inventário: a coleta
inclui conteúdo novo deste trabalho e dos trabalhos paralelos Oda Nobunaga e
Slime, ainda sem correspondência completa em `fontes.json`.
A inspeção visual está pendente: a ferramenta de computador interrompeu o acesso
por não conseguir determinar a URL do navegador Windows com segurança.

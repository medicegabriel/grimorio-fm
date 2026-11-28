/**
 * ============================================================
 * CATÁLOGO DE TREINAMENTOS — GRIMÓRIO AFTY (Interlúdios)
 * ============================================================
 * Conteúdo é DADO, não código (ver roadmap). Cada Linha de
 * Treinamento tem 4 etapas SEQUENCIAIS + um bônus de "Completo"
 * automático ao concluir a 4ª.
 *
 * Economia (Interlúdios): cada etapa custa Foco(s). Um interlúdio
 * dá 2 focos (mais, a critério do Mestre, se durar mais que o
 * comum). Custos: 1ª/2ª/3ª = 1 foco, 4ª = 2 focos → linha inteira
 * = 5 focos. Etapas em ORDEM; não se repete linha já completa.
 *
 * `efeitos`: contribuições LEGÍVEIS PELO MOTOR de Automação, traduzidas
 *   por `paraCanal` para `{ canal, expr }`. Tipos aceitos:
 *     hp · pe · movimento · defesa          → canal de mesmo nome
 *     pvParede · maxParedes · areaDominio   → canal de mesmo nome
 *     efeitosDominio · conflitoDominio      → canal de mesmo nome
 *     peTemporario (com `gatilho`)          → canal `peTemporario`, alvo = gatilho
 *     atributo                              → canal `atributo`, no alvo da instância
 *     aptidao (com trilha)                  → `nivelAptidao` direcionado (grátis)
 *     aptidao (sem trilha)                  → `pontosAptidao` (orçamento livre)
 *     pericia (com `pericia`, ou o alvo)    → `bonusPericia`
 *     tr (com `tr`)                         → `bonusTR`
 *     margemCriticoTR (com `tr`)            → `margemCriticoTR`
 *     manobra (com `manobra`)               → `bonusManobra`
 *     ataque (com `ataque`)                 → `bonusAcerto`
 *     danoArma                              → `danoBonus` na arma da instância
 *     acertoArma                            → `acertoArma` na arma da instância
 *     profPericia                           → `proficienciaPericia` (1 Treinado, 2 Mestre)
 *     nivelDano                             → `nivelDano` no Ataque Básico
 *   `quandoProf: N` num efeito de perícia vira a condição "Caso já seja":
 *   o bônus só entra se a FICHA já tiver aquela faixa.
 *   `soAlvos: [ids]` (2026-09-26): numa linha repetível, o efeito só existe
 *   para as instâncias cujo alvo está na lista (o Completo do Treino de Testes
 *   de Resistência dá margem em Astúcia e Vontade, e +2 em Fortitude e Reflexos).
 *
 * `alvoTipo` de uma linha repetível: `atributo`, `pericia`, `arma`,
 *   `invocacao`, `acaoInvocacao` e, desde 2026-09-26, `tr` (os quatro Testes de
 *   Resistência treináveis, sem Integridade). `incluiIntegridade: true` na linha
 *   acrescenta Integridade ao seletor de TR. Sem tipo conhecido o alvo é texto.
 *
 * ⚠ RESOLVIDO em 2026-08-26, na segunda leva da varredura: o autor mandou a
 * Expansão de Domínio LER O MOTOR e deu a fórmula do Conflito. Nasceram sete
 * canais (`peTemporario`, `pvParede`, `rdParede`, `maxParedes`, `areaDominio`,
 * `efeitosDominio` e `conflitoDominio`), e com eles o Treino de Domínios saiu de
 * ZERO para as 4 etapas ligadas, o de Barreiras de 1 para 4, e o de Controle de
 * Energia e o de Potencial Físico ganharam a casca de PE.
 *
 * CX3 (03/11): críticos usam a tabela da p.308 e o cliente do Encontro.
 * Potencial Físico 2 usa duas escolhas direcionadas. Energia Reversa 3 tem
 * desconto específico na regeneração e 4 permite Fluxo com ferimentos. Perícia
 * e Luta têm clientes de uso, sem transformar permissões em bônus globais.
 * Dados de Vida de Resistência 2 são consumidos pela pilha entregue em CL2.
 *
 * `requisito` por etapa (além da etapa anterior):
 *   { tipo:"atributo", attr, valor }  → VERIFICÁVEL (bloqueia).
 *   { tipo:"atributoOr", attrs, valor } → o maior dos dois.
 *   { tipo:"nd", valor }              → Nível de Personagem.
 *   { tipo:"aptidao", id }            → possuir a Aptidão Amaldiçoada.
 *   { tipo:"trilha", trilha, valor }  → Nível de Aptidão naquela trilha.
 *   { tipo:"cla", id, label? }        → ser do clã (id com namespace, quando
 *       de Addon). `label` troca o texto do chip, e o nome do clã vai no title.
 *   { tipo:"atributoDoAlvo", valor }  → o atributo do ALVO da instância (o do
 *       TR, da perícia, ou o próprio atributo) com `valor` ou mais. Sem alvo
 *       (a prévia da linha) ele só exibe. Ver `atributoDoAlvo`.
 *   { tipo:"nota", label }            → referencia sistema ainda
 *       não construído (aptidões/features): exibido, não bloqueia.
 *   [ ...vários ]                     → uma LISTA, e todos têm de passar. Ver
 *       `requisitosDaEtapa`. Entrou em 2026-09-11 com a Benção da Adaptação,
 *       que pede Técnica Máxima E o Santo da Espada na mesma etapa.
 *
 * Alvo reservado de efeito (e da troca de atributo de perícia):
 *   "atributoDaTecnica" → o Atributo da Técnica da ficha (`core.tecnicaAttr`).
 *       Segue a ficha: trocar o atributo da técnica leva o bônus junto.
 *
 * ⚠ Desde 2026-08-26 NENHUMA das 12 linhas do livro usa `nota`. Os 13 que
 * restavam viraram `aptidao` e `trilha` de verdade, e agora bloqueiam. Eles
 * eram `nota` porque as Aptidões Amaldiçoadas não existiam quando a transcrição
 * foi feita, e os dois tipos que os substituem só nasceram em 2026-08-22, com o
 * Treino de Novo Estilo das Sombras. O `nota` FICA no avaliador, para o Addon
 * que cite sistema que o Afty ainda não tem.
 *
 * ⚠ DIVERGÊNCIA a confirmar com o autor: a planilha
 * (afty-formulas-base.md) mapeava Compreensão 1ª=+1 PE e 3ª=+2 PE,
 * e contava a 2ª como +1 Aptidão. As TABELAS enviadas dizem
 * 1ª=+2 PE, 3ª=+3 PE e 2ª=bônus de perícia (sem Aptidão). Aqui
 * seguimos as TABELAS (fonte mais recente/explícita). A planilha
 * pode estar desatualizada.
 * ============================================================
 */

import { registrarFamilia, remendarLista, filtraForaDoJogador } from "./afty-addons";
import { origensQualificadas, origemEstrutural, getCla, tipoDaFicha } from "./afty-origens";
import { getAptidao, APTIDAO_TRILHAS } from "./afty-aptidoes";
import { AFTY_ATTRS, AFTY_RESISTENCIAS } from "./afty-schema";
import { AFTY_PERICIAS, catalogoPericiasDaFicha } from "./afty-pericias";
import { avaliarRequisitoDeTreino } from "./afty-pericias-catalogo";
import { catalogoDoTipo, encantamentosDe, tiposDeDanoDaCategoria, canalRdEscudo } from "./afty-equipamentos";
import { evalNumber } from "./afty-dsl";
// O teto de instâncias da mesa da Guilda (rota /EraDeOuro). FOLHA, sem risco de ciclo.
import { maxInstanciasDaMesa } from "../eradeouro/era-de-ouro";
import { ehFichaEclesiastes, periciasDaFicha, vetaTREclesiastes } from "../eclesiastes/regras";
import { ID_TREINO_TR_ECLESIASTES } from "../eclesiastes/pacotes-nativos";

const BENEFICIO_RERROLAGEM_PERICIA =
  "Você treinou e se dedicou tanto a uma perícia específica, que ela se tornou algo no qual você é quase " +
  "incapaz de falhar, mantendo uma consistência invejável. Caso realize um teste da perícia escolhida e " +
  "obtenha um resultado menor do que 5 no d20, você pode o rolar novamente e manter o melhor resultado.";

// Texto completo da aptidão concedida pelo Treino de Domínios (Completo).
const MODIFICACAO_COMPLETA =
  "Seu controle sobre os domínios é tão refinado que, mesmo no imediato momento de " +
  "expandir seu domínio, você consegue o modificar. Ao utilizar uma expansão de domínio, " +
  "você pode aplicar as seguintes modificações:\n\n" +
  "• Inversão de Resistência. Você inverte a resistência interna e externa da sua expansão " +
  "de domínio, conseguindo lidar melhor com ataques que venham de fora. Ao utilizar essa " +
  "modificação, troque os pontos de vida do lado interno pelos do lado externo.\n\n" +
  "• Mudança de Tamanho. Você muda e controla o tamanho da expansão. Você pode expandir ou " +
  "encolher o espaço da expansão: para cada 1,5m que encolher a expansão, ela recebe 20 " +
  "pontos de vida adicionais em sua resistência interna e externa; para cada 1,5m que " +
  "expandir, a resistência interna e externa diminui em 20 pontos de vida. Uma expansão não " +
  "pode ser encolhida para menos de 3 metros e nem expandida para mais que o triplo do " +
  "tamanho comum. Ambas as mudanças de tamanho são consideradas na área da expansão, a qual " +
  "por padrão é de 9 metros.";

export const AFTY_TREINAMENTOS = [
  {
    id: "agilidade",
    nome: "Treino de Agilidade",
    resumo:
      "O treino de agilidade tem como foco ampliar na velocidade, movimento e capacidade de resposta, deixando-o mais ágil.",
    etapas: [
      { n: 1, focos: 1, requisito: null,
        beneficio: "Seu Deslocamento aumenta em 1,5 metros.",
        efeitos: [{ tipo: "movimento", valor: 1.5 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Você recebe um bônus de +2 em rolagens de Acrobacia.",
        efeitos: [{ tipo: "pericia", pericia: "acrobacia", valor: 2 }] },
      { n: 3, focos: 1, requisito: { tipo: "atributo", attr: "destreza", valor: 14 },
        beneficio: "Você recebe um bônus de +2 em rolagens de Iniciativa.",
        efeitos: [{ tipo: "iniciativa", valor: 2 }] },
      { n: 4, focos: 2, requisito: { tipo: "atributo", attr: "destreza", valor: 16 },
        beneficio: "Você recebe um bônus de +2 em rolagens de Reflexos.",
        efeitos: [{ tipo: "tr", tr: "reflexos", valor: 2 }] },
    ],
    completo: {
      beneficio:
        "Com grande velocidade e agilidade, você se torna rápido e capaz de um nível superior " +
        "de mobilidade e esquivas. Sua margem necessária para um sucesso crítico em um TR de " +
        "Reflexos reduz em 2. Seu Deslocamento aumenta em 4,5 metros.",
      efeitos: [
        { tipo: "movimento", valor: 4.5 },
        { tipo: "margemCriticoTR", tr: "reflexos", valor: 2 },
      ],
    },
  },

  {
    id: "barreiras",
    nome: "Treino de Barreiras",
    // ⚠ Fora do RESTRINGIDO (autor, 2026-08-03), junto de Compreensão, Controle
    // de Energia, Domínios e Energia Reversa: as cinco linhas são de energia
    // amaldiçoada, e um Restringido não tem energia nenhuma (a Estamina É o PE,
    // com outro nome). Mesmo desenho do corte da Maldição em 2026-08-02.
    // Desde 2026-10-12 o corte pega TODO Restringido, e não só a origem: o
    // Gêmeo Restringido e o Tipo Restringido também. Ver `origemDosTreinos`.
    foraDaOrigem: ["restringido"],
    resumo:
      "O treino de barreiras desenvolve a resistência e excelência do ramo de aptidões amaldiçoadas que envolvem as barreiras.",
    etapas: [
      { n: 1, focos: 1, requisito: { tipo: "aptidao", id: "tecnicas_de_barreira" },
        beneficio: "Os pontos de vida das paredes da sua Técnica de Barreira aumentam em 10.",
        efeitos: [{ tipo: "pvParede", valor: 10 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Seu Nível de Aptidão em Barreiras aumenta em 1.",
        efeitos: [{ tipo: "aptidao", trilha: "bar", valor: 1 }] },
      { n: 3, focos: 1, requisito: { tipo: "trilha", trilha: "bar", valor: 2 },
        beneficio: "Os pontos de vida das paredes da sua Técnica de Barreira aumentam em 10.",
        efeitos: [{ tipo: "pvParede", valor: 10 }] },
      { n: 4, focos: 2, requisito: { tipo: "trilha", trilha: "bar", valor: 3 },
        beneficio: "Ao utilizar Técnicas de Barreira, o máximo de paredes que você pode criar aumenta em 2.",
        efeitos: [{ tipo: "maxParedes", valor: 2 }] },
    ],
    completo: {
      beneficio:
        "Você domina a técnica de barreiras, conferindo-lhes resistência elevada. Toda parede " +
        "que criar com Técnicas de Barreira recebe RD igual ao seu Nível de Aptidão em Barreiras.",
      // ⚠ PASSAGEM DIRETA, e é o primeiro Completo do LIVRO a usá-la (2026-08-26).
      // O valor não é constante, é o `bar` da ficha, e o vocabulário de `tipo`
      // só sabe escrever número. Ver `paraCanal`.
      efeitos: [{ canal: "rdParede", expr: "bar" }],
    },
  },

  {
    id: "compreensao",
    nome: "Treino de Compreensão",
    foraDaOrigem: ["restringido"],
    resumo:
      "O treino de compreensão permite ao feiticeiro se aprofundar na essência da energia, compreendendo-a cada vez mais.",
    etapas: [
      { n: 1, focos: 1, requisito: null,
        beneficio: "Seu máximo de energia amaldiçoada aumenta em 2.",
        efeitos: [{ tipo: "pe", valor: 2 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Você recebe um bônus de +1 em rolagens de Feitiçaria e Ocultismo.",
        efeitos: [{ tipo: "pericia", pericia: "feiticaria", valor: 1 }, { tipo: "pericia", pericia: "ocultismo", valor: 1 }] },
      { n: 3, focos: 1, requisito: { tipo: "trilha", trilha: "au", valor: 2 },
        beneficio: "Seu máximo de energia amaldiçoada aumenta em 3.",
        efeitos: [{ tipo: "pe", valor: 3 }] },
      { n: 4, focos: 2, requisito: { tipo: "trilha", trilha: "au", valor: 3 },
        beneficio: "Você recebe um bônus de +2 em rolagens de Feitiçaria e Ocultismo.",
        efeitos: [{ tipo: "pericia", pericia: "feiticaria", valor: 2 }, { tipo: "pericia", pericia: "ocultismo", valor: 2 }] },
    ],
    completo: {
      beneficio:
        "Você chega muito perto de compreender profundamente a energia amaldiçoada, tornando-se " +
        "familiar com ela. Você aumenta um nível de aptidão à sua escolha em 1.",
      efeitos: [{ tipo: "aptidao", valor: 1 }],
    },
  },

  {
    id: "controle_energia",
    nome: "Treino de Controle de Energia",
    foraDaOrigem: ["restringido"],
    resumo:
      "O treino de controle de energia é um extenso processo para conseguir melhorar a administração e produção de energia amaldiçoada do feiticeiro.",
    etapas: [
      { n: 1, focos: 1, requisito: null,
        beneficio: "Seu máximo de energia amaldiçoada aumenta em 2.",
        efeitos: [{ tipo: "pe", valor: 2 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Quando uma cena de combate iniciar, você recebe 4 pontos de energia amaldiçoada temporários.",
        efeitos: [{ tipo: "peTemporario", gatilho: "combate", valor: 4 }] },
      { n: 3, focos: 1, requisito: { tipo: "trilha", trilha: "cl", valor: 2 },
        beneficio: "Seu máximo de energia amaldiçoada aumenta em 3.",
        efeitos: [{ tipo: "pe", valor: 3 }] },
      { n: 4, focos: 2, requisito: { tipo: "trilha", trilha: "cl", valor: 3 },
        beneficio: "Seu Nível de Aptidão em Controle e Leitura aumenta em 1.",
        efeitos: [{ tipo: "aptidao", trilha: "cl", valor: 1 }] },
    ],
    completo: {
      beneficio:
        "Você já estabeleceu uma profunda conexão com a energia amaldiçoada. Em combate, no " +
        "começo de toda rodada, você ganha PE temporário igual à metade do seu bônus de treinamento.",
      // Passagem direta: metade do Bônus de Treinamento não é constante.
      efeitos: [{ canal: "peTemporario", alvo: "rodada", expr: "metade(bt)" }],
    },
  },

  {
    id: "dominios",
    nome: "Treino de Domínios",
    foraDaOrigem: ["restringido"],
    resumo:
      "O treino de domínios é uma sequência de passos para refinar as manifestações do próprio domínio, aperfeiçoando ainda mais aquela técnica dita como o pináculo da feitiçaria.",
    etapas: [
      { n: 1, focos: 1, requisito: { tipo: "aptidao", id: "expansao_de_dominio_incompleta" },
        beneficio: "Você recebe um bônus de +1 em rolagens para confrontos e contestações de expansões.",
        efeitos: [{ tipo: "conflitoDominio", valor: 1 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "A área da sua Expansão de Domínio aumenta em 3 metros.",
        efeitos: [{ tipo: "areaDominio", valor: 3 }] },
      { n: 3, focos: 1, requisito: { tipo: "aptidao", id: "expansao_de_dominio_completa" },
        beneficio: "Você recebe um bônus de +1 em rolagens para confrontos e contestações de expansões.",
        efeitos: [{ tipo: "conflitoDominio", valor: 1 }] },
      { n: 4, focos: 2, requisito: { tipo: "trilha", trilha: "dom", valor: 5 },
        beneficio: "Você pode colocar um efeito adicional em sua expansão de domínio.",
        efeitos: [{ tipo: "efeitosDominio", valor: 1 }] },
    ],
    completo: {
      beneficio:
        "Você se torna um mestre das expansões, moldando-as diante de sua vontade e necessidade. " +
        "Você recebe a aptidão amaldiçoada Modificação Completa.",
      /* ⚠ ELA É SÓ PRÊMIO (autor, 2026-08-26), e não entra no catálogo de
         Aptidões: ninguém pode gastar vaga nela, e quem a tem ganhou daqui.

         Aqui morava um `grant: { tipo: "aptidao_amaldicoada", ... }` que NINGUÉM
         LIA. Era o shape morto em 2026-07-29 junto do `grantLabel`, e sobreviveu
         porque a chave tinha outro nome. Ele prometia um mecanismo que não
         existe, e a decisão do autor fechou a questão em vez de construí-lo: o
         que a criatura recebe é o TEXTO abaixo, que a aba já mostrava, e o
         `concedeAptidoes` não entra porque não há aptidão de catálogo a conceder. */
      detalhe: MODIFICACAO_COMPLETA,
    },
  },

  {
    id: "energia_reversa",
    nome: "Treino de Energia Reversa",
    // ⚠ Uma MALDIÇÃO não tem acesso a este treino (autor, 2026-08-02), pelo
    // mesmo motivo de ela não ter Nível de Aptidão em Energia Reversa: ela é
    // feita de energia amaldiçoada, e a reversa é o que a destrói. A trilha
    // inteira some da aba, e um Foco gasto nela antes de trocar de origem deixa
    // de contar e volta para o orçamento.
    //
    // O RESTRINGIDO entrou em 2026-08-03, pelo motivo oposto e simétrico: ele
    // não tem energia amaldiçoada nenhuma, então também não tem a reversa.
    foraDaOrigem: ["maldicao", "restringido"],
    resumo:
      "O treino de energia reversa permite se aprimorar no uso da energia positiva, capaz de curar humanos e destruir maldições, sendo o completo oposto da energia amaldiçoada.",
    etapas: [
      /* ⚠ O teto de PER mora na linha de Cura, e o Fluxo Constante o lê de lá
         (ver `tetoPERDaCura` no afty-derive.js). Sem efeito, a etapa existia só
         no texto, e o autor achou o teto parado em 8 onde a conta dava 9. */
      { n: 1, focos: 1, requisito: { tipo: "aptidao", id: "energia_reversa" },
        beneficio: "A quantidade de pontos de energia reversa que você pode gastar em Aptidões de Energia Reversa aumenta em 1.",
        efeitos: [{ canal: "curaPontos", alvo: "cura_energia_reversa", expr: "1" }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Seu Nível de Aptidão em Energia Reversa aumenta em 1.",
        efeitos: [{ tipo: "aptidao", trilha: "er", valor: 1 }] },
      { n: 3, focos: 1, requisito: { tipo: "trilha", trilha: "er", valor: 4 },
        beneficio: "O custo para regenerar um membro ou ferida interna com Regeneração Aprimorada é reduzido em 2 pontos de energia reversa." },
      { n: 4, focos: 2, requisito: { tipo: "trilha", trilha: "er", valor: 5 },
        beneficio: "Você também pode usar Fluxo Constante para regenerar membros, ao invés de apenas se curar." },
    ],
    completo: {
      beneficio:
        "Sua maestria sobre a energia reversa te permite recuperar até mesmo aquilo que parece impossível: " +
        "você pode usar a aptidão amaldiçoada Regeneração Aprimorada para curar sua exaustão de técnica após " +
        "usar expansão de domínio, reduzindo em um turno para 2 pontos de energia reversa gastos.",
    },
  },

  {
    id: "luta",
    exibirNaFicha: true,
    nome: "Treino de Luta",
    resumo:
      "O treino de luta foca em praticar e dominar meios de conseguir lutar, melhorando os golpes desarmados, guarda e fundamentos da luta.",
    etapas: [
      { n: 1, focos: 1, requisito: null,
        beneficio: "O dano de seus ataques desarmados aumenta em 1 nível.",
        efeitos: [{ tipo: "nivelDano", valor: 1 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Você recebe +2 em sua Defesa e em rolagens para as ações Agarrar, Derrubar e Empurrar.",
        efeitos: [
          { tipo: "defesa", valor: 2 },
          { tipo: "manobra", manobra: "agarrar", valor: 2 },
          { tipo: "manobra", manobra: "derrubar", valor: 2 },
          { tipo: "manobra", manobra: "empurrar", valor: 2 },
        ] },
      { n: 3, focos: 1, requisito: { tipo: "atributoOr", attrs: ["forca", "destreza"], valor: 14 },
        beneficio: "O dano de seus ataques desarmados aumenta em 1 nível.",
        efeitos: [{ tipo: "nivelDano", valor: 1 }] },
      { n: 4, focos: 2, requisito: { tipo: "atributoOr", attrs: ["forca", "destreza"], valor: 16 },
        beneficio: "O dano de seus ataques desarmados aumenta em 2 níveis.",
        efeitos: [{ tipo: "nivelDano", valor: 2 }] },
    ],
    completo: {
      beneficio:
        "Você se torna altamente proficiente em luta, conseguindo extrair ao máximo de seu corpo e manobras. " +
        "Você recebe acesso ao efeito de crítico de ataques desarmados (pugilato). Além disso, você pode, uma " +
        "vez por rodada, escolher realizar uma rolagem de Acrobacia ou Atletismo com vantagem.",
    },
  },

  {
    id: "potencial_fisico",
    nome: "Treino de Potencial Físico",
    escolhas: [1, 2].map((n) => ({
      id: `atributo_${n}`, label: `Ponto de Atributo ${n}`, etapa: 2,
      opcoes: AFTY_ATTRS.filter((a) => ["forca", "destreza", "constituicao"].includes(a.key))
        .map((a) => ({ id: a.key, nome: a.label,
          efeitos: [{ canal: "atributo", alvo: a.key, expr: "1" }] })),
    })),
    // ⚠ SÓ DO RESTRINGIDO (autor, 2026-08-26). O `resumo` abaixo já dizia
    // *"Este treino só pode ser realizado por Restringidos"* desde a transcrição,
    // e a trava não existia: a linha aparecia para as 13 origens. É o mesmo
    // desenho do Treino de Novo Estilo das Sombras (2026-08-22), a trava
    // POSITIVA, e não o corte negativo das cinco linhas de energia.
    //
    // O Foco preso nela por quem não é Restringido volta sozinho, porque
    // `focosGastos` já descarta linha indisponível.
    soDaOrigem: ["restringido"],
    resumo:
      "O treino de potencial físico tem como objetivo extrair todo potencial físico que um corpo afetado pela restrição celestial possui. Este treino só pode ser realizado por Restringidos, além de poder utilizar qualquer atributo físico nas rolagens.",
    etapas: [
      { n: 1, focos: 1, requisito: null,
        beneficio: "Seu máximo de pontos de estamina aumenta em 2.",
        efeitos: [{ tipo: "pe", valor: 2 }] },
      // CX3: as duas escolhas físicas acima direcionam um ponto cada ao canal
      // nativo atributo. Escolhas persistidas ficam inertes sem esta etapa.
      { n: 2, focos: 1, requisito: { tipo: "nd", valor: 4 },
        beneficio: "Você recebe 2 pontos de atributo para distribuir entre seus atributos físicos." },
      { n: 3, focos: 1, requisito: null,
        beneficio: "Seu máximo de pontos de estamina aumenta em 4.",
        efeitos: [{ tipo: "pe", valor: 4 }] },
      // Sem efeito até 2026-10-12: não havia canal de vaga em escolha aninhada.
      { n: 4, focos: 2, requisito: null,
        beneficio: "Você recebe uma Dádiva do Céu adicional.",
        efeitos: [{ canal: "vagasEscolha", alvo: "res_restrito_pelos_ceus", expr: "1" }] },
    ],
    completo: {
      beneficio:
        "Você conseguiu chegar em um ponto onde seu corpo constantemente se renova e sua energia parece nunca " +
        "ter fim. Durante uma cena de combate, no começo de toda rodada, você recebe uma quantidade de pontos de " +
        "estamina temporários igual à metade do seu bônus de treinamento.",
      // ⚠ MESMO CANAL do Controle de Energia Completo, porque a Estamina É o PE
      // (mesma pilha, outro nome). As duas linhas nunca convivem na mesma ficha:
      // esta é só do Restringido e aquela é fora dele.
      efeitos: [{ canal: "peTemporario", alvo: "rodada", expr: "metade(bt)" }],
    },
  },

  {
    id: "resistencia",
    nome: "Treino de Resistência",
    resumo:
      "O treino de resistência eleva o físico do feiticeiro, deixando-o mais resistente, vigoroso e aumentando a sua estamina.",
    etapas: [
      { n: 1, focos: 1, requisito: null,
        beneficio: "Seus pontos de vida máximos aumentam em 4.",
        efeitos: [{ tipo: "hp", valor: 4 }] },
      { n: 2, focos: 1, requisito: null,
        // Tabela: dados de vida por descanso (não é HP máx.). Planilha antiga dizia +5 HP aqui.
        beneficio: "Sua quantidade de dados de vida disponíveis por descanso aumenta em 2." },
      { n: 3, focos: 1, requisito: { tipo: "atributo", attr: "constituicao", valor: 14 },
        beneficio: "Recebe um bônus de +2 em rolagens de Fortitude.",
        efeitos: [{ tipo: "tr", tr: "fortitude", valor: 2 }] },
      { n: 4, focos: 2, requisito: { tipo: "atributo", attr: "constituicao", valor: 16 },
        beneficio: "Seus pontos de vida máximos aumentam em 6.",
        efeitos: [{ tipo: "hp", valor: 6 }] },
    ],
    completo: {
      beneficio:
        "Seu físico atinge um nível superior, concedendo-o uma grande resistência e vigor. Sua margem " +
        "necessária para conseguir um sucesso crítico em um TR de Fortitude reduz em 2. Uma vez por cena, " +
        "você ignora a primeira falha em testes de morte. Seus pontos de vida máximos aumentam em mais 10 pontos.",
      efeitos: [
        { tipo: "hp", valor: 10 },
        { tipo: "margemCriticoTR", tr: "fortitude", valor: 2 },
      ],
    },
  },

  // As três REPETÍVEIS ficam no fim: Manejo de Arma, Atributo, Perícia (nesta ordem).
  {
    id: "manejo_arma",
    nome: "Treino de Manejo de Arma",
    // Repetível: cada vez escolhe uma arma diferente ainda não treinada.
    //
    // ⚠ O alvo era TEXTO LIVRE até 2026-08-07, porque o sistema de armas não
    // existia quando a linha foi transcrita. Agora ele é o id de uma arma do
    // INVENTÁRIO (a mesma chave que a Arma Dedicada usa: o id do catálogo,
    // não o `uid` da entrada), e é o que faz os bônus caírem na linha de dano
    // daquela arma em vez de viverem só no texto.
    repetivel: true,
    alvoTipo: "arma",
    alvoLabel: "Arma",
    resumo:
      "O treino de manejo de arma permite ao feiticeiro se tornar mestre em uma arma específica, elevando seu nível de manejo com ela. Este treinamento pode ser repetido, mas escolhendo uma arma diferente, a qual ainda não tenha sido treinada.",
    etapas: [
      // "você se torna treinado com ela. Caso já seja, +2 em rolagens de dano."
      // ⚠ Treino POR ARMA não existe na ficha de criatura: o treino de ataque é
      // por CATEGORIA (Corpo a Corpo, A Distância, Amaldiçoado) e é de graça,
      // sem gastar vaga. Então o ramo "caso já seja" é o único que sobra, e a
      // etapa vale sempre +2 de dano (autor, 2026-08-07).
      { n: 1, focos: 1, requisito: null,
        beneficio: "Escolha uma arma específica: você se torna treinado com ela. Caso já seja, adicione +2 em rolagens de dano com ela.",
        efeitos: [{ tipo: "danoArma", valor: 2 }] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Você recebe um bônus de +1 em jogadas de ataque com a arma escolhida.",
        efeitos: [{ tipo: "acertoArma", valor: 1 }] },
      // CX3: criticoConcedido reconhece a arma desta instância na terceira etapa.
      { n: 3, focos: 1, requisito: null,
        beneficio: "Enquanto estiver manejando a arma escolhida, você recebe acesso ao efeito crítico dela." },
      { n: 4, focos: 2, requisito: null,
        beneficio: "Você recebe +1 em jogadas de ataque e +2 em rolagens de dano com a arma escolhida.",
        efeitos: [{ tipo: "acertoArma", valor: 1 }, { tipo: "danoArma", valor: 2 }] },
    ],
    completo: {
      beneficio:
        "Você se torna um mestre no manejo da arma para qual se dedicou a treinar e dominar. Enquanto estiver " +
        "manejando a arma escolhida, ela recebe um Encantamento de ferramenta amaldiçoada adicional.",
      // Não é canal do Motor: é uma VAGA de encantamento naquela arma, e ela é
      // LIVRE (autor, 2026-08-07), ou seja, não desce o grau de cálculo como um
      // encantamento comprado desce. Ver `vagasEncantamentoDeTreino` no fim
      // deste arquivo e o `vagasLivres` do resolveFerramenta.
      vagaEncantamento: 1,
    },
  },

  {
    id: "atributo",
    nome: "Treino de Atributo",
    // ⚠ FORA DA FICHA DE JOGADOR (autor, 2026-09-01). Continua inteira na ficha
    // de criatura, e uma mesa a devolve ao jogador com um Addon que declare a
    // liberação dela. Ver a divergência `conteudoSoPorAddon`.
    foraDoJogador: true,
    // Repetível: uma vez POR ATRIBUTO. Cada etapa dá +1 no atributo ESCOLHIDO, e
    // o Completo eleva o LIMITE dele em 2 (até 30).
    //
    // ⚠ As duas metades andam juntas desde 2026-07-29. O canal `atributo` das 4
    // etapas já aplicava, mas passava POR CIMA do limite de 20, e o Completo não
    // tinha efeito nenhum. Agora a etapa apara no limite, e o Completo é quem
    // sobe o limite, pelo canal `limiteAtributo`. Consequência de REGRA: a linha
    // inteira num atributo que já está no 20 rende +2, e não +4, porque o
    // Completo abre só 2 de espaço.
    repetivel: true,
    alvoTipo: "atributo",    // alvo = um dos 6 atributos
    alvoLabel: "Atributo",
    resumo:
      "Esse treinamento foca em melhorar as capacidades gerais do personagem em algum âmbito, seja aumentando sua força física, agilidade, resiliência ou mesmo sapiência ou capacidades sociais. Você pode realizar esse treinamento uma vez para cada atributo.",
    etapas: [
      { n: 1, focos: 1, requisito: null, beneficio: "O atributo escolhido aumenta em 1.", efeitos: [{ tipo: "atributo", valor: 1 }] },
      { n: 2, focos: 1, requisito: null, beneficio: "O atributo escolhido aumenta em 1.", efeitos: [{ tipo: "atributo", valor: 1 }] },
      { n: 3, focos: 1, requisito: null, beneficio: "O atributo escolhido aumenta em 1.", efeitos: [{ tipo: "atributo", valor: 1 }] },
      { n: 4, focos: 2, requisito: null, beneficio: "O atributo escolhido aumenta em 1.", efeitos: [{ tipo: "atributo", valor: 1 }] },
    ],
    completo: {
      beneficio:
        "Você aprimorou ao limite um de seus atributos, extraindo o máximo do seu potencial nessa área e " +
        "forçando-a a evoluir ainda mais, aumentando o valor de limite desse atributo em 2, até o máximo de 30.",
      efeitos: [{ tipo: "limiteAtributo", valor: 2 }],
    },
  },

  {
    id: "pericia",
    exibirNaFicha: true,
    nome: "Treino de Perícia",
    // Repetível: cada vez escolhe uma perícia diferente ainda não treinada.
    repetivel: true,
    // O alvo é uma PERÍCIA do catálogo (afty-pericias.js), escolhida num
    // seletor. Era texto livre enquanto o sistema de perícias não existia.
    alvoTipo: "pericia",
    alvoLabel: "Perícia",
    resumo:
      "O treino de perícia envolve o domínio de uma habilidade específica, permitindo ao feiticeiro dominá-la em níveis superiores. Este treinamento pode ser repetido, mas escolhendo uma perícia diferente, a qual ainda não tenha sido treinada.",
    etapas: [
      // "Caso já seja" = `quandoProf`: o bônus só entra se a ficha JÁ tiver a
      // faixa. Quem não tem recebe a concessão de treino em vez do número.
      { n: 1, focos: 1, requisito: null,
        beneficio: "Escolha uma perícia: você se torna treinado nela. Caso já seja, adicione +1 em testes de perícia usando-a.",
        efeitos: [
          /* ⚠ `semCredito`: esta concessão NÃO abate o custo da faixa. É a única
             família em que marcar por cima do verde COMPRA alguma coisa (o +1 do
             "Caso já seja"), e creditar devolveria a vaga que fez o +1 existir.
             Toda outra concessão de perícia credita. Ver afty-pericias.js. */
          { tipo: "profPericia", valor: 1, semCredito: true },
          { tipo: "pericia", valor: 1, quandoProf: 1 },
        ] },
      { n: 2, focos: 1, requisito: null,
        beneficio: "Duas vezes por descanso, você pode escolher realizar um teste da perícia escolhida para o treinamento com vantagem." },
      { n: 3, focos: 1, requisito: null,
        beneficio: "Você se torna mestre na perícia escolhida. Caso já seja, adicione +2 em testes de perícia usando-a.",
        efeitos: [
          { tipo: "profPericia", valor: 2, semCredito: true },
          { tipo: "pericia", valor: 2, quandoProf: 2 },
        ] },
      { n: 4, focos: 2, requisito: null,
        beneficio: "Uma vez por cena, você pode escolher obter um sucesso garantido em um teste da perícia escolhida, desde que não seja um teste oposto." },
    ],
    completo: {
      beneficio: BENEFICIO_RERROLAGEM_PERICIA,
    },
  },
];

/* ============================================================ */
/* ADDONS                                                        */
/* ============================================================ */
/* Quinta família (2026-08-20). O autor nomeou "criar Treinos Novos" entre os
   exemplos do que um Addon deve poder fazer. */

let BY_ID = {};

const TREINAMENTOS_BASE = AFTY_TREINAMENTOS.slice();

function aplicarExtrasTreinamentos(extras = [], remendos = null) {
  AFTY_TREINAMENTOS.splice(0, AFTY_TREINAMENTOS.length, ...remendarLista(TREINAMENTOS_BASE, remendos), ...extras);
  BY_ID = Object.fromEntries(AFTY_TREINAMENTOS.map((t) => [t.id, t]));
}

aplicarExtrasTreinamentos();

registrarFamilia("treinamentos", {
  rotulo: "Linha de Treinamento",
  chave: "id",
  obrigatorios: ["nome", "etapas"],
  caminhosDeId: ["etapas[].concedeHabilidades[]"],
  aplicar: aplicarExtrasTreinamentos,
  basicos: () => TREINAMENTOS_BASE,
  resolver: (id) => getTreinamento(id),
  /* A ficha guarda `{ [id]: progresso }`, e não uma lista. Só os ids com
     progresso contam: uma linha em zero não é uma linha escolhida.
     ⚠ A LINHA REPETÍVEL GUARDA UMA LISTA de instâncias (2026-09-26). O
     `Number(lista)` dava NaN, e a linha repetível de um addon que sumiu não era
     acusada como linha morta: o treino sumia da ficha calado. */
  idsDaFicha: (c) => Object.entries(c?.treinamentos ?? {})
    .filter(([, prog]) => (Array.isArray(prog) ? prog.length > 0 : Number(prog) > 0))
    .map(([id]) => id),
});


function treinamentoDaFicha(linha, creature) {
  if (linha?.id !== "pericia" || !ehFichaEclesiastes(creature)) return linha;
  return {
    ...linha,
    etapas: linha.etapas.map((etapa) => etapa.n === 4 ? { ...etapa, beneficio: BENEFICIO_RERROLAGEM_PERICIA } : etapa),
    completo: {
      beneficio: "Alcançando o ápice do seu conhecimento sobre essa perícia, você quebra os limites do imaginável no uso dela. Você recebe metade do seu bônus de treinamento em testes dessa perícia",
      efeitos: [{ canal: "bonusPericia", alvo: "instancia", expr: "piso(bt / 2)" }],
    },
  };
}

export function getTreinamento(id, creature) {
  return treinamentoDaFicha(BY_ID[id] || null, creature);
}

export function opcoesDeEscolhaTreino(escolha, sistema) {
  if (escolha.pool === "encantamentos") return encantamentosDe(escolha.tipoEquipamento, sistema)
    .map((e) => ({ id: e.id, nome: e.nome }));
  if (escolha.pool === "tiposDano") return (escolha.categorias ?? [])
    .flatMap((categoria) => tiposDeDanoDaCategoria(categoria))
    .filter((t) => !["alma", "energia_reversa"].includes(t.id))
    .map((t) => ({ id: t.id, nome: t.label }));
  return escolha.opcoes ?? [];
}

export function limiteEscolhaTreino(escolha, bt) {
  return Math.max(0, Math.floor(evalNumber(escolha.limiteExpr ?? "1", { bt })));
}

/** Uma escolha imutável fica gravada mesmo ao desfazer etapas. */
export function definirEscolhaTreino(creature, linhaId, escolhaId, valor, sistema) {
  const escolha = getTreinamento(linhaId)?.escolhas?.find((e) => e.id === escolhaId);
  const anterior = creature?.treinamentoEscolhas?.[linhaId]?.[escolhaId];
  if (escolha?.imutavel && anterior) return creature;
  if (escolha?.pool && !escolha.multi && valor
    && !opcoesDeEscolhaTreino(escolha, sistema).some((o) => o.id === valor)) return creature;
  return { ...creature, treinamentoEscolhas: {
    ...(creature.treinamentoEscolhas ?? {}),
    [linhaId]: { ...(creature.treinamentoEscolhas?.[linhaId] ?? {}), [escolhaId]: valor || null },
  } };
}

/** Encantamentos normais adicionais declarados por etapas de Treinamento. */
export function encantamentosAdicionaisDeTreino(creature, sistema) {
  const out = {};
  for (const [id, valor] of Object.entries(normalizeTreinamentos(creature?.treinamentos, creature))) {
    const linha = getTreinamento(id);
    if (!treinoDisponivel(linha, origemDosTreinos(creature), origensQualificadas(creature))) continue;
    for (const escolha of linha.escolhas ?? []) {
      if (escolha.pool !== "encantamentos" || Number(valor) < (escolha.etapa ?? 1)) continue;
      const enc = creature.treinamentoEscolhas?.[id]?.[escolha.id];
      if (!opcoesDeEscolhaTreino(escolha, sistema).some((o) => o.id === enc)) continue;
      (out[escolha.tipoEquipamento] ??= []).push({ id: enc, fonte: linha.nome });
    }
  }
  return out;
}

/** Ampliação da RD do escudo, sem incluir RD Física concedida por outras fontes. */
export function efeitosRdEquipamentoDeTreino(creature, equip, bt, sistema) {
  if (canalRdEscudo(sistema) !== "rdFisico") return [];
  const out = [];
  for (const [id, valor] of Object.entries(normalizeTreinamentos(creature?.treinamentos, creature))) {
    const linha = getTreinamento(id);
    if (Number(valor) < ETAPAS_POR_LINHA || !linha.completo?.estendeRdEquipamento) continue;
    if (!treinoDisponivel(linha, origemDosTreinos(creature), origensQualificadas(creature))) continue;
    const cfg = linha.completo.estendeRdEquipamento;
    const escolha = linha.escolhas?.find((e) => e.id === cfg.escolha);
    if (!escolha) continue;
    const permitidos = new Set(opcoesDeEscolhaTreino(escolha, sistema).map((o) => o.id));
    const bruto = creature.treinamentoEscolhas?.[id]?.[cfg.escolha];
    const tipos = [...new Set(Array.isArray(bruto) ? bruto : [])]
      .filter((t) => permitidos.has(t)).slice(0, limiteEscolhaTreino(escolha, bt));
    for (const e of equip.entradas.filter((e) => e.equipado && !e.semAddon && e.tipo === cfg.tipo)) {
      const nomesRdEscudo = new Set((e.fa?.encantamentos ?? [])
        .filter((x) => x.atende && x.enc?.efeitos?.some((fx) => fx.canal === "rdEscudo"))
        .map((x) => x.enc.nome));
      const rd = (e.def.rdEscudo ?? 0) + (e.fa?.rdGrau ?? 0)
        + (e.fa?.efeitos ?? []).filter((ef) => ef.canal === "rdFisico"
          && nomesRdEscudo.has(ef.origem))
          .reduce((s, ef) => s + ef.valor, 0);
      for (const tipo of tipos) out.push({ canal: "rdTipo", alvo: tipo, expr: String(rd),
        origem: id, nome: `${linha.nome} (${e.def.nome})` });
    }
  }
  return out;
}

/** Habilidades gratuitas de etapas adquiridas, sem ocupar vaga de especialização. */
export function habilidadesConcedidasPorTreino(creature) {
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const ids = new Set();
  for (const [id, valor] of Object.entries(normalizeTreinamentos(creature?.treinamentos, creature))) {
    const linha = getTreinamento(id);
    if (!linha || !treinoDisponivel(linha, origemId, qualificadas)) continue;
    const progressos = Array.isArray(valor) ? valor.map((v) => v.progresso) : [valor];
    for (const etapa of linha.etapas) {
      if (!progressos.some((p) => p >= etapa.n)) continue;
      for (const habilidade of etapa.concedeHabilidades ?? []) ids.add(habilidade);
    }
  }
  return [...ids];
}

/** Texto integral das etapas adquiridas, para consulta na Ficha Final.
 *
 * ⚠ TODA LINHA APARECE desde 2026-11-14 (autor: os jogadores abriam o criador só para reler o Treino de Energia Reversa). Até ali
 * só as linhas com `exibirNaFicha: true` (Luta, Perícia e as de Addon) entravam. Agora a regra é o inverso: some só a linha que
 * declarar `exibirNaFicha: false`. */
export function beneficiosDeTreinoNaFicha(creature, ctx = {}) {
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const out = [];
  for (const [id, valor] of Object.entries(normalizeTreinamentos(creature?.treinamentos, creature))) {
    const linha = getTreinamento(id, creature);
    if (!linha || linha.exibirNaFicha === false || !treinoDisponivel(linha, origemId, qualificadas)) continue;
    const instancias = Array.isArray(valor) ? valor : [{ progresso: valor, alvo: null }];
    for (const inst of instancias) {
      const nome = inst.alvo ? `${linha.nome} (${rotuloAlvo(linha, inst.alvo, periciasDaFicha(creature))})` : linha.nome;
      for (const etapa of linha.etapas) {
        if (etapa.n <= inst.progresso) out.push({
          id: `${id}:${inst.alvo ?? ""}:${etapa.n}`,
          nome: `${nome}: ${etapa.n}ª Etapa`, texto: etapa.beneficio,
        });
      }
      if (inst.progresso < ETAPAS_POR_LINHA || !linha.completo) continue;
      const reqs = requisitosDaEtapa(linha.completo.requisito).map((r) => avaliarRequisito(r, ctx));
      if (reqs.some((r) => !r.ok)) continue;
      out.push({ id: `${id}:${inst.alvo ?? ""}:completo`,
        nome: `${nome}: ${linha.completo.nome ?? "Treinamento Completo"}`,
        texto: linha.completo.beneficio });
    }
  }
  return out;
}

/** Parâmetros dos clientes de uso, sob as mesmas travas de origem do treino. */
export function operacoesDeTreino(creature) {
  const treinos = normalizeTreinamentos(creature?.treinamentos, creature);
  const disponivel = (id) => treinoDisponivel(getTreinamento(id), origemDosTreinos(creature), origensQualificadas(creature));
  const linhaTr = ehFichaEclesiastes(creature) ? getTreinamento(ID_TREINO_TR_ECLESIASTES) : null;
  const treinoTR = linhaTr && disponivel(linhaTr.id)
    ? { id: linhaTr.id, instancias: instanciasQueValem(linhaTr, treinos[linhaTr.id], creature) }
    : null;
  return { luta: disponivel("luta") ? treinos.luta ?? 0 : 0,
    resistencia: disponivel("resistencia") ? treinos.resistencia ?? 0 : 0,
    sucessoGarantidoPericia: !ehFichaEclesiastes(creature),
    treinoTR,
    pericias: disponivel("pericia") ? treinos.pericia ?? [] : [] };
}

/** Progresso máximo de uma linha (nº de etapas). */
export const ETAPAS_POR_LINHA = 4;

const clampProg = (x) => Math.max(0, Math.min(ETAPAS_POR_LINHA, Math.floor(Number(x) || 0)));

/**
 * Normaliza o estado de treinamentos da ficha. Cada linha vira:
 *   • NÃO repetível → número (progresso 0..4).
 *   • repetível     → array de instâncias [{ alvo, progresso 1..4 }],
 *                     sem alvos duplicados (comparação case-insensitive).
 * Descarta legados (ids desconhecidos, valores fora de faixa, shape errado).
 */
export function limiteTreinosPorAlvo(linhaId, ficha) {
  return linhaId === "atributo" && ficha?.rulesVersion === "afty" && ficha.addons?.some((p) => p.id === "servos-da-guerra") ? 2 : 1;
}

export function normalizeTreinamentos(treinos, ficha = null) {
  if (!treinos || Array.isArray(treinos) || typeof treinos !== "object") return {};
  const out = {};
  for (const [id, val] of Object.entries(treinos)) {
    const linha = BY_ID[id];
    if (!linha) continue;
    if (linha.repetivel) {
      if (!Array.isArray(val)) continue;
      const seen = new Map();
      const limite = limiteTreinosPorAlvo(id, ficha);
      const list = [];
      for (const it of val) {
        if (!it || typeof it !== "object") continue;
        const alvo = String(it.alvo ?? "").trim();
        const key = alvo.toLowerCase();
        if (!alvo || (seen.get(key) ?? 0) >= limite) continue;
        if (linha.alvoTipo === "tr" && vetaTREclesiastes(ficha, key)) continue;
        const p = clampProg(it.progresso);
        if (p > 0) { seen.set(key, (seen.get(key) ?? 0) + 1); list.push({ alvo, progresso: p }); }
      }
      if (list.length) out[id] = list;
    } else {
      const p = clampProg(val);
      if (p > 0) out[id] = p;
    }
  }
  return out;
}

/* O TETO DE INSTÂNCIAS de uma Linha repetível (a Guilda, 2026-11-09: o Treino de
   Testes de Resistência vale em 2 TRs). Lê a FICHA, pela mesa dela, e é `null` sem
   teto. As instâncias além dele não rendem efeito nem cobram Foco: o criador não as
   deixa nascer, e isto só pega ficha antiga ou importada. */
export const tetoDeInstancias = (linha, ficha) => (linha?.repetivel ? maxInstanciasDaMesa(ficha, linha.id) : null);
const instanciasQueValem = (linha, val, ficha) => {
  const lista = Array.isArray(val) ? val : [];
  const teto = tetoDeInstancias(linha, ficha);
  return teto == null ? lista : lista.slice(0, teto);
};

/** Lista de progressos ativos de uma linha (1 para não repetível, N para repetível). */
function progressosDe(linha, val, ficha = null) {
  if (!linha) return [];
  if (linha.repetivel) return instanciasQueValem(linha, val, ficha).map((it) => it.progresso);
  return [Number(val) || 0];
}

/**
 * Traduz um efeito do catálogo (`{ tipo, valor, trilha? }`) para o vocabulário
 * do Motor de Automação (`{ canal, expr, alvo? }`).
 *
 * Aptidão tem DOIS canais (decisão do autor, 2026-07-16):
 *   • `{ tipo:"aptidao", trilha:"bar" }` → concessão DIRECIONADA, grátis, não
 *     toca no orçamento. É o caso quando a regra nomeia a trilha ("Seu Nível de
 *     Aptidão em Barreiras aumenta em 1"). Vira `nivelAptidao` COM alvo.
 *   • `{ tipo:"aptidao" }` sem trilha → ponto de ORÇAMENTO livre, gasto onde o
 *     jogador quiser ("um nível de aptidão à sua escolha", Compreensão
 *     Completo). Vira `pontosAptidao`.
 *
 * `alvoInstancia` é o alvo da instância nas linhas repetíveis: no Treino de
 * Atributo é o atributo escolhido, e é o que faz o `+1` cair no lugar certo.
 */
function paraCanal(ef, alvoInstancia, alvos = {}, ficha = {}) {
  /* `soAlvos`: o efeito só existe para as instâncias com aquele alvo. Vale nos
     dois formatos, e antes deles, porque é o efeito inteiro que some. */
  if (Array.isArray(ef?.soAlvos) && !ef.soAlvos.includes(alvoInstancia)) return null;
  /* ⚠ PASSAGEM DIRETA (2026-08-22). Uma etapa pode declarar `{ canal, expr }`
     em vez de `{ tipo, valor }`, e aí ela vai crua para o Motor. Existe pelo
     Addon: o vocabulário de `tipo` abaixo é uma lista fechada, escrita para as
     12 linhas do livro, e uma linha de mesa que precise de um canal fora dela
     não teria como dizê-lo. Também é o único jeito de escrever valor que não é
     constante ("o dobro do seu Nível de Domínio" é `dom`, e não um número).
     O `valor` continua sendo o caminho das 12 linhas do raw. */
  if (ef?.canal) {
    const alvoEscolhido = typeof ef.alvo === "string" && ef.alvo.startsWith("escolha:")
      ? alvos[ef.alvo.slice("escolha:".length)]
      : null;
    /* O Atributo da Técnica é da FICHA, e não da Linha: ele não é escolhido no
       treino, e trocar a técnica de atributo leva o bônus junto. */
    const alvo = ef.alvo === "instancia" ? alvoInstancia
      : ef.alvo === ALVO_ATRIBUTO_TECNICA ? (ficha.tecnicaAttr || "inteligencia")
      : (alvoEscolhido || ef.alvo);
    if (ef.alvo === "instancia" && !alvoInstancia) return null;
    if (typeof ef.alvo === "string" && ef.alvo.startsWith("escolha:") && !alvoEscolhido) return null;
    /* ⚠ O `expr` TAMBÉM lê um alvo, e é a metade simétrica da de cima. Um alvo
       de tipo `numero` é um valor DIGITADO na ficha (o Bônus do Cônjuge, no
       Flugel), e o único jeito de ele virar número era existir como variável do
       DSL. Resolver aqui evita inventar vocabulário novo por addon: o alvo já
       está em mãos, e o que sai daqui é uma constante como qualquer outra.

       Vazio devolve null em vez de zero, pela mesma razão que o alvo faz: um
       efeito de valor não preenchido não é um efeito de valor zero, e emitir
       zero encheria a tela de linha morta. */
    const exprDeAlvo = typeof ef.expr === "string" && ef.expr.startsWith("escolha:")
      ? alvos[ef.expr.slice("escolha:".length)]
      : null;
    /* ⚠ O `quando` e a `duracao` PASSAM (2026-10-11). Eles caíam aqui, calados,
       e uma etapa "enquanto em Postura da Terra" (Treino de Firmeza do pacote
       Stark) valeria sempre. Nenhum treino anterior os escrevia. O `quando` que
       lê a bancada desce para o estágio principal pelo `separarEfeitosDeBancada`. */
    const condicao = {
      ...(typeof ef.quando === "string" && ef.quando.trim() ? { quando: ef.quando.trim() } : {}),
      ...(ef.duracao === "temporaria" ? { duracao: "temporaria" } : {}),
    };
    if (typeof ef.expr === "string" && ef.expr.startsWith("escolha:")) {
      const n = Number(exprDeAlvo);
      if (!Number.isFinite(n) || n === 0) return null;
      return { canal: ef.canal, expr: String(Math.trunc(n)), ...(alvo ? { alvo } : {}), ...condicao };
    }
    return { canal: ef.canal, expr: String(ef.expr ?? "0"), ...(alvo ? { alvo } : {}), ...condicao };
  }
  const valor = Number(ef?.valor) || 0;
  if (!valor) return null;
  const expr = String(valor);
  switch (ef.tipo) {
    /* Canal de mesmo nome, sem destino. Os cinco de Barreira e Domínio entraram
       em 2026-08-26: são números da criatura, e não de uma parede ou de uma
       expansão específica. A RD da parede NÃO está aqui porque o valor dela é
       `bar`, e não constante, então ela entra pela passagem direta. */
    case "hp": case "pe": case "movimento": case "defesa": case "iniciativa":
    case "pvParede": case "maxParedes": case "areaDominio":
    case "efeitosDominio": case "conflitoDominio":
      return { canal: ef.tipo, expr };
    case "atributo":
      // Sem alvo não há onde somar: a linha repetível sempre traz um.
      return alvoInstancia ? { canal: "atributo", alvo: alvoInstancia, expr } : null;
    // Sobe o TETO do atributo, sem somar valor. Só o Completo do Treino de
    // Atributo usa ("aumentando o valor de limite desse atributo em 2").
    case "limiteAtributo":
      return alvoInstancia ? { canal: "limiteAtributo", alvo: alvoInstancia, expr } : null;
    /* ⚠ O ALVO aqui é o GATILHO, e não um destino: `combate` entrega uma vez
       quando a cena começa, `rodada` reenche a cada rodada. Sem gatilho vale
       `combate`, que é o caso menos surpreendente (entrega uma vez). */
    case "peTemporario":
      return { canal: "peTemporario", alvo: ef.gatilho === "rodada" ? "rodada" : "combate", expr };
    case "aptidao":
      return ef.trilha
        ? { canal: "nivelAptidao", alvo: ef.trilha, expr }
        : { canal: "pontosAptidao", expr };
    // Bônus numa perícia: `pericia` nomeia (Acrobacia, Feitiçaria...), e sem
    // nome vale a perícia da instância (Treino de Perícia). `quandoProf` é o
    // "Caso já seja" do livro: o bônus só entra se a ficha JÁ tiver aquela
    // faixa, senão o que vale é a concessão de treino logo abaixo.
    case "pericia": {
      const alvo = ef.pericia || alvoInstancia;
      if (!alvo) return null;
      const out = { canal: "bonusPericia", alvo, expr };
      if (ef.quandoProf) out.quando = `prof_${alvo} >= ${ef.quandoProf}`;
      return out;
    }
    case "tr":
      return ef.tr ? { canal: "bonusTR", alvo: ef.tr, expr } : null;
    // Manobra: Agarrar, Derrubar, Desarmar ou Empurrar.
    case "manobra":
      return ef.manobra ? { canal: "bonusManobra", alvo: ef.manobra, expr } : null;
    // Reduz a margem de crítico de UM Teste de Resistência.
    case "margemCriticoTR":
      return ef.tr ? { canal: "margemCriticoTR", alvo: ef.tr, expr } : null;
    case "ataque":
      return ef.ataque ? { canal: "bonusAcerto", alvo: ef.ataque, expr } : null;
    // Os dois do Manejo de Arma. O alvo é sempre a ARMA da instância, e é por
    // isso que eles não têm irmão sem alvo: "com a arma escolhida" não existe
    // sem a arma. `acertoArma` é o Acerto de UMA linha de dano, e não o da
    // jogada de ataque inteira (que é o `bonusAcerto` logo acima).
    case "danoArma":
      return alvoInstancia ? { canal: "danoBonus", alvo: alvoInstancia, expr } : null;
    case "acertoArma":
      return alvoInstancia ? { canal: "acertoArma", alvo: alvoInstancia, expr } : null;
    // Nível de Dano soma no ND, e só no cálculo de dano. "Desarmados" é o
    // Ataque Básico, que engloba Desarmado, Faixas e Manoplas.
    case "nivelDano":
      return { canal: "nivelDano", alvo: "basico", expr };
    // Concede a faixa de treino numa perícia: 1 = Treinado, 2 = Mestre.
    case "profPericia":
      return (ef.pericia || alvoInstancia)
        ? {
          canal: "proficienciaPericia", alvo: ef.pericia || alvoInstancia, expr,
          ...(ef.semCredito ? { semCredito: true } : {}),
        }
        : null;
    default:
      return null;
  }
}

/**
 * Efeitos dos Treinamentos no vocabulário do Motor de Automação, até o
 * progresso de cada linha/instância.
 *
 * ⚠ Absorvido pelo Motor em 2026-07-27 (decisão do autor). Antes isto era um
 * agregador paralelo com canais próprios (`{ hp, pe, movimento, aptidao,
 * atributo, defesa, aptidaoTrilha }`) e valores fixos, o que dava DOIS
 * vocabulários de canal no mesmo sistema. Agora emite `{ canal, expr }` igual
 * a qualquer outra fonte de efeito, e o `origem`/`nome` alimenta o detalhamento
 * da UI. Ganho de brinde: o Treino de Atributo, cujo canal era somado e depois
 * ignorado, passou a aplicar de verdade no atributo escolhido.
 */
/**
 * Rótulo legível do alvo de uma instância repetível. Atributo, Perícia e Arma
 * saem do catálogo (com acento e maiúscula), e um alvo que não está em catálogo
 * nenhum ganha ao menos a inicial maiúscula. É o que aparece no nome do treino,
 * tanto na aba de Interlúdios quanto no hover de fontes de um valor.
 *
 * ⚠ O fallback do Manejo de Arma cobre DOIS casos: a ficha antiga, gravada
 * quando o alvo era texto livre ("Katana" digitado à mão), e a arma custom que
 * o jogador apagou depois de treinar. Nos dois o treino segue na aba, com o que
 * está gravado, em vez de sumir.
 */
/** Separador do alvo composto `invocacaoId::acaoId`. Ver `alvoTipo: "acaoInvocacao"`. */
export const SEP_ALVO_ACAO = "::";

/** Parte um alvo composto. Alvo simples devolve `acaoId: null`. */
export function partirAlvoAcao(alvo) {
  const s = String(alvo ?? "");
  const i = s.indexOf(SEP_ALVO_ACAO);
  return i === -1
    ? { invocacaoId: s, acaoId: null }
    : { invocacaoId: s.slice(0, i), acaoId: s.slice(i + SEP_ALVO_ACAO.length) };
}

export function rotuloAlvo(linha, alvo, pericias = AFTY_PERICIAS, armas = null, invocacoes = null) {
  if (!alvo) return "";
  if (linha?.alvoTipo === "atributo") return AFTY_ATTRS.find((a) => a.key === alvo)?.label ?? alvo;
  if (linha?.alvoTipo === "pericia") return pericias.find((p) => p.id === alvo)?.nome ?? alvo;
  if (linha?.alvoTipo === "tr") return AFTY_RESISTENCIAS.find((r) => r.value === alvo)?.label ?? alvo;
  if (linha?.alvoTipo === "arma") {
    const achada = (armas ?? catalogoDoTipo("arma")).find((a) => a.id === alvo);
    if (achada) return achada.nome;
  }
  // `invocacao`: 2026-09-14, mesmo padrão da `arma` — o pool é a FICHA (as
  // invocações que a criatura já tem), não um catálogo do livro.
  if (linha?.alvoTipo === "invocacao") {
    const achada = (invocacoes ?? []).find((i) => i.id === alvo);
    if (achada) return achada.nome || "Sem nome";
  }
  /* `acaoInvocacao`: o alvo é COMPOSTO, `invocacaoId::acaoId`, porque o livro
     manda escolher *"uma Ação de sua invocação"* e a Ação só existe dentro de
     uma invocação. Guardar os dois num id só mantém a dedupe e a chave de
     lista funcionando sem campo novo na instância. */
  if (linha?.alvoTipo === "acaoInvocacao") {
    const { invocacaoId, acaoId } = partirAlvoAcao(alvo);
    const inv = (invocacoes ?? []).find((i) => i.id === invocacaoId);
    const acao = (inv?.acoes ?? []).find((a) => a.id === acaoId);
    if (inv || acao) {
      return `${inv?.nome || "Sem nome"} · ${acao?.nome || "Ação sem nome"}`;
    }
  }
  const s = String(alvo);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * A linha de treino está disponível para esta origem?
 *
 * Duas travas, e elas são opostas de propósito:
 *   • `foraDaOrigem` TIRA a linha de origens nomeadas (a Maldição não tem
 *     Energia Reversa, o Restringido não tem nenhuma das cinco de energia).
 *   • `soDaOrigem` deixa a linha SÓ para as origens nomeadas. Entrou em
 *     2026-08-22 com o Treino de Novo Estilo das Sombras, que diz *"esse treino
 *     só pode ser realizado por um Sem Técnica"*.
 *
 * `qualificadas` são as origens que a criatura conta como suas além da própria
 * (`origensQualificadas`): a copiada em Verdadeiras Origens e a que um Addon
 * libera. Elas só ABREM o `soDaOrigem`, e nunca soltam o `foraDaOrigem`: uma
 * origem que a criatura só EMPRESTA não desfaz o que a origem dela não tem.
 *
 * ⚠ Quem passa a ficha passa o `origemId` de `origemDosTreinos`, que pode ser
 * "restringido" sem a origem ser. Por isso a lista de `qualificadas`, quando
 * vem, responde o `soDaOrigem` sozinha, até vazia: o Tipo Restringido não abre
 * o Potencial Físico, que é da ORIGEM.
 */
export const treinoDisponivel = (linha, origemId, qualificadas = null) => {
  if ((linha?.foraDaOrigem ?? []).includes(origemId)) return false;
  const so = linha?.soDaOrigem;
  if (!so?.length) return true;
  const tem = Array.isArray(qualificadas) ? qualificadas : (origemId ? [origemId] : []);
  return so.some((id) => tem.includes(id));
};

/**
 * A origem cujo `foraDaOrigem` vale para esta ficha.
 *
 * É a `origemEstrutural`, menos para quem é Restringido sem ser da origem: o
 * Gêmeo Restringido (pela cópia do Físico Abençoado no jogador, pelo Tipo na
 * criatura) e a criatura de outra origem com o Tipo Restringido. Os cinco
 * Treinos de energia (Barreiras, Compreensão, Controle de Energia, Domínios e
 * Energia Reversa) saíam só da origem, e esses três casos os viam (autor,
 * 2026-10-12: *"Para Restringidos, remova os seguintes Treinos"*, nos dois
 * sistemas). Vale para toda Linha com `foraDaOrigem: ["restringido"]`, as de
 * Addon incluídas.
 *
 * ⚠ O Não-Feiticeiro também é sem energia e NÃO entra (autor, 2026-10-12): a
 * pergunta aqui é "é Restringido?", e não "tem energia?".
 */
export function origemDosTreinos(creature) {
  return tipoDaFicha(creature) === "restringido" ? "restringido" : origemEstrutural(creature);
}

/**
 * As linhas de treino que a origem alcança. Hoje cortam duas: a Maldição não
 * tem Energia Reversa, e o Restringido não tem nenhuma das cinco de energia
 * amaldiçoada (Barreiras, Compreensão, Controle de Energia, Domínios e
 * Energia Reversa). Com a ficha, o `origemId` sai de `origemDosTreinos`.
 */
/**
 * ⚠ `creature` entrou em 2026-09-01 e é OPCIONAL de propósito: sem ela a lista é
 * a do livro inteiro, que é o que as chamadas de leitura querem. Quem monta o
 * SELETOR passa a ficha, e aí o Treino de Atributo some no jogador. Ver a
 * divergência `conteudoSoPorAddon`.
 *
 * A linha com progresso gravado entra pela terceira porta do filtro: quem já
 * treinou continua vendo a linha, com as etapas e os Focos que gastou.
 */
export const treinamentosDaOrigem = (origemId, qualificadas = null, creature = null) => {
  const daOrigem = AFTY_TREINAMENTOS.filter((l) => treinoDisponivel(l, origemId, qualificadas));
  if (!creature) return daOrigem;
  const comProgresso = Object.entries(normalizeTreinamentos(creature?.treinamentos, creature) || {})
    .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : Number(v) > 0))
    .map(([id]) => id);
  return filtraForaDoJogador(daOrigem, creature, comProgresso)
    .map((linha) => treinamentoDaFicha(linha, creature));
};

export function efeitosDeTreino(creature, gatilhosAtivos = null, equipamentos = []) {
  /* ⚠ ORIGEM ESTRUTURAL no `foraDaOrigem`: um Gêmeo que copiou da Maldição
     perde a Linha de Energia Reversa como uma Maldição de verdade, e o Foco
     preso nela volta sozinho (autor, 2026-08-29). O `qualificadas` continua
     saindo da origem gravada, porque ele responde outra pergunta: o que a
     criatura ALCANÇA a mais, e não o que ela É. O Restringido pelo Tipo
     perde as Linhas de energia do mesmo jeito, ver `origemDosTreinos`. */
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const pericias = catalogoPericiasDaFicha(creature);
  const armas = catalogoDoTipo("arma", creature);
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const out = [];
  const add = (efeitos, linha, alvo, alvos = {}, nome = null) => {
    for (const ef of efeitos || []) {
      if (ef.requerEquipamento && !equipamentos.some((e) => e.tipo === ef.requerEquipamento
        && e.equipado && !e.semAddon
        && (!ef.grupoEquipamento || e.def?.grupo === ef.grupoEquipamento)
        && (!ef.gruposEquipamento || ef.gruposEquipamento.includes(e.def?.grupo)))) continue;
      if (ef.gatilhoSessao && !gatilhosAtivos?.[ef.gatilhoSessao]) continue;
      const conv = paraCanal(ef, alvo, alvos, { tecnicaAttr: atributoDaTecnica(creature) });
      if (!conv) continue;
      out.push({
        ...conv,
        origem: linha.id,
        nome: nome || (alvo && linha.repetivel ? `${linha.nome} (${rotuloAlvo(linha, alvo, pericias, armas)})` : linha.nome),
      });
    }
  };
  for (const [id, val] of Object.entries(prog)) {
    const linha = getTreinamento(id, creature);
    if (!linha) continue;
    // Treino que a origem não alcança não rende efeito, mesmo gravado na ficha.
    if (!treinoDisponivel(linha, origemId, qualificadas)) continue;
    const instancias = linha.repetivel && Array.isArray(val)
      ? instanciasQueValem(linha, val, creature)
      : [{ alvo: null, progresso: Number(val) || 0 }];
    for (const inst of instancias) {
      const p = clampProg(inst.progresso);
      const alvos = creature?.treinamentoAlvos?.[linha.id] || {};
      for (const et of linha.etapas) if (et.n <= p) add(et.efeitos, linha, inst.alvo, alvos);
      if (p >= ETAPAS_POR_LINHA) add(linha.completo?.efeitos, linha, inst.alvo, alvos);
      for (const escolha of linha.escolhas || []) {
        if (p < (escolha.etapa ?? 1)) continue;
        const opcaoId = creature?.treinamentoEscolhas?.[linha.id]?.[escolha.id];
        const opcao = escolha.opcoes?.find((item) => item.id === opcaoId);
        if (opcao) add(opcao.efeitos, linha, inst.alvo, alvos, `${linha.nome} (${opcao.nome})`);
      }
    }
  }
  return out;
}

/**
 * Os TALENTOS que as Linhas de Treinamento concedem (`concedeTalentos` numa etapa
 * ou no Completo, 2026-10-09: "Recebe o talento Determinado a Viver"). Entram
 * como concessão, sem gastar vaga. O pré-requisito do Talento continua valendo do
 * jeito de sempre: o derive o confere com a ficha fechada e reporta o que falta
 * em `talentos.inacessiveis`, sem tirar nada.
 */
export function talentosDeTreino(creature) {
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const out = [];
  const add = (lista) => {
    for (const id of lista || []) if (typeof id === "string" && id && !out.includes(id)) out.push(id);
  };
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    if (!linha || !treinoDisponivel(linha, origemId, qualificadas)) continue;
    const p = Array.isArray(val) ? Math.max(0, ...val.map((it) => clampProg(it.progresso))) : clampProg(val);
    for (const et of linha.etapas) if (et.n <= p) add(et.concedeTalentos);
    if (p >= ETAPAS_POR_LINHA) add(linha.completo?.concedeTalentos);
  }
  return out;
}

/**
 * Efeitos que uma Linha de Treinamento aplica nas INVOCAÇÕES do dono, e não na
 * própria criatura (2026-09-14). Espelha `efeitosDeTreino`, mas lê o campo
 * `efeitosInvocacao` de cada etapa/completo em vez de `efeitos`, e não passa
 * por `paraCanal`: `efeitosInvocacao` já é `{canal, expr, quando?}` cru, do
 * mesmo jeito que Habilidade de Controlador, Talento e Característica de
 * Origem já declaram (ver `efeitosInvocacaoDeEntradas` em afty-efeitos.js).
 *
 * ⚠ ATÉ AQUI SÓ ESSAS TRÊS FONTES CHEGAVAM NA INVOCAÇÃO — Treinamento nunca
 * teve esse canal, porque ele nasceu para mexer na FICHA da criatura, não em
 * uma invocação dela. Uma Linha de Treinamento de Invocação (ex.: bônus na
 * Defesa/Acerto do Controlador para os shikigamis) precisa deste caminho.
 *
 * `quando` continua funcionando aqui, ao contrário do `efeitosDeTreino`: ele
 * não passa pela "passagem direta" do MONTANTE (que descarta `quando`), e sim
 * pelo `efeitosHabilidade` de afty-invocacoes.js, que AVALIA `quando` contra o
 * contexto DA PRÓPRIA INVOCAÇÃO (grau, bt, nd...) — outro estágio, outra regra.
 */
export function efeitosInvocacaoDeTreino(creature) {
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const out = [];
  /* `invocacaoAlvo`: presente só quando a linha é `alvoTipo: "invocacao"`
     (repetível, uma pega por invocação escolhida — mesmo padrão do Manejo de
     Arma). Sem ele, o efeito vale para TODAS as invocações do dono, como
     sempre; com ele, `efeitosHabilidade` (afty-invocacoes.js) só aplica na
     invocação com aquele id. */
  const add = (efeitos, linha, mira, nome = null) => {
    for (const ef of efeitos || []) {
      if (!ef || !ef.canal || !ef.expr) continue;
      out.push({
        ...ef, origem: linha.id, nome: nome || linha.nome,
        ...(mira?.invocacaoAlvo ? { invocacaoAlvo: mira.invocacaoAlvo } : {}),
        ...(mira?.acaoAlvo ? { acaoAlvo: mira.acaoAlvo } : {}),
      });
    }
  };
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    if (!linha) continue;
    if (!treinoDisponivel(linha, origemId, qualificadas)) continue;
    const instancias = linha.repetivel && Array.isArray(val)
      ? instanciasQueValem(linha, val, creature)
      : [{ progresso: Number(val) || 0 }];
    for (const inst of instancias) {
      const p = clampProg(inst.progresso);
      /* Duas miras, uma dentro da outra: `invocacao` para a invocação inteira,
         `acaoInvocacao` para UMA Ação dela (alvo composto, ver
         `partirAlvoAcao`). Quem aplica o recorte é o afty-invocacoes.js. */
      const mira = linha.alvoTipo === "invocacao" ? { invocacaoAlvo: inst.alvo }
        : linha.alvoTipo === "acaoInvocacao" ? (() => {
          const { invocacaoId, acaoId } = partirAlvoAcao(inst.alvo);
          return { invocacaoAlvo: invocacaoId, acaoAlvo: acaoId };
        })()
          : null;
      const nomeInst = mira
        ? `${linha.nome} (${rotuloAlvo(linha, inst.alvo, undefined, undefined, creature?.invocacoes)})`
        : null;
      /* ⚠ `soInvocacao` (2026-09-15): numa linha `alvoTipo: "acaoInvocacao"`, a
         MESMA instância mistura efeito de Ação (Nível de Dano só numa Ação) com
         efeito de invocação inteira (Defesa, Acerto/CD, orçamento de
         Ações/Características). Sem a marca, TODO efeito da instância herdava o
         `acaoAlvo`, e canais que não passam por `daAcao` (defesa,
         orcamentoPago...) caíam num balde que ninguém lê de volta — silêncio, e
         não erro. Uma etapa, escolha ou o Completo com `soInvocacao: true` usa
         só o `invocacaoAlvo` da mira, mesmo a instância inteira sendo
         `acaoInvocacao`. Nasceu com Treinamento de Invocação v3. */
      const miraDaInvocacao = mira?.invocacaoAlvo ? { invocacaoAlvo: mira.invocacaoAlvo } : null;
      const miraDe = (declaracao) => (declaracao?.soInvocacao ? miraDaInvocacao : mira);
      for (const et of linha.etapas) if (et.n <= p) add(et.efeitosInvocacao, linha, miraDe(et), nomeInst);
      if (p >= ETAPAS_POR_LINHA) {
        add(linha.completo?.efeitosInvocacao, linha, miraDe(linha.completo), nomeInst);
      }
      // Escolha aninhada (ex.: "+2 em Acerto OU CD"), espelhando o mesmo bloco
      // de `efeitosDeTreino` — só que lendo `efeitosInvocacao` da opção.
      for (const escolha of linha.escolhas || []) {
        if (p < (escolha.etapa ?? 1)) continue;
        const opcaoId = creature?.treinamentoEscolhas?.[linha.id]?.[escolha.id];
        const opcao = escolha.opcoes?.find((item) => item.id === opcaoId);
        if (opcao) {
          add(opcao.efeitosInvocacao, linha, miraDe(escolha),
            `${nomeInst || linha.nome} (${opcao.nome})`);
        }
      }
    }
  }
  return out;
}

/**
 * Linhas NÃO repetíveis, COMPLETAS, cujo Completo declara
 * `escolhaFeiticos: { quantidade, reducao }`: o jogador marca até
 * `quantidade` Feitiços do próprio repertório, e cada um marcado ganha
 * `-reducao` PE de custo (piso de 1 PE, igual a toda redução do canal
 * `custoPE`). Mesmo desenho da Manipulação Perfeita (afty-feiticos.js), só
 * que GENÉRICO: qualquer Treino ou Habilidade futura que precise disto
 * declara o campo, sem código novo no Motor. Nasceu com Aperfeiçoamento de
 * Técnica (2026-09-15).
 *
 * ⚠ A ESCOLHA em si (`creature.treinoEscolhaFeiticos[linhaId]`) mora fora
 * daqui: quem aplica a redução (afty-feiticos.js) já lê a ficha direto,
 * porque o Feitiço mais próximo dele é lá. Esta função só diz QUEM tem
 * direito a marcar e QUANTO cada marca vale.
 */
export function linhasComEscolhaFeiticos(creature) {
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const out = [];
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    if (!linha || linha.repetivel) continue;
    const cfg = linha.completo?.escolhaFeiticos;
    if (!cfg) continue;
    if (!treinoDisponivel(linha, origemId, qualificadas)) continue;
    if (clampProg(val) < ETAPAS_POR_LINHA) continue;
    const quantidade = Math.max(0, Math.trunc(Number(cfg.quantidade) || 0));
    const reducao = Math.max(0, Math.trunc(Number(cfg.reducao) || 0));
    if (quantidade > 0 && reducao > 0) out.push({ linhaId: id, nome: linha.nome, quantidade, reducao });
  }
  return out;
}

/** Interruptores de sessão abertos pelas linhas de treinamento escolhidas. */
export function gatilhosDeTreino(creature) {
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const unicos = new Map();
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    const ativo = linha?.repetivel ? Array.isArray(val) && val.length > 0 : Number(val) > 0;
    if (ativo && linha.gatilhoSessao?.id) unicos.set(linha.gatilhoSessao.id, linha.gatilhoSessao);
  }
  return [...unicos.values()];
}

/** Trocas de atributo-chave abertas por uma Linha de Treinamento. */
export function atributosDePericiaDeTreino(creature) {
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const out = {};
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    const troca = linha?.trocaAtributoPericia;
    if (!troca || Number(val) < (troca.etapa ?? 1)) continue;
    const alvos = creature?.treinamentoAlvos?.[id] || {};
    const pericia = troca.pericia ?? alvos[troca.periciaAlvo];
    const atributo = troca.atributoAlvo === ALVO_ATRIBUTO_TECNICA
      ? atributoDaTecnica(creature)
      : (troca.atributo ?? alvos[troca.atributoAlvo]);
    if (pericia && ATTR_LABEL[atributo]) out[pericia] = atributo;
  }
  return out;
}

/**
 * Vagas de Encantamento que os Treinamentos concedem, por ARMA:
 * `{ [armaId]: n }`. Hoje só o Completo do Treino de Manejo de Arma concede,
 * uma por arma treinada até o fim.
 *
 * ⚠ NÃO é efeito de Motor, e por isso não passa pelo `efeitosDeTreino`: o que
 * ela mexe é o `permitidos` de uma Ferramenta Amaldiçoada, que é resolvido em
 * afty-equipamentos.js bem antes de o Motor existir. A vaga é LIVRE: o
 * encantamento posto nela não desce o grau de cálculo (autor, 2026-08-07), o
 * que preserva o Acerto e o Dano Fixo do grau real da arma.
 *
 * Lê a ficha CRUA de propósito, como o `resolveArmasDedicadas` faz: o
 * deriveAfty precisa deste número antes de resolver o equipamento, que é o
 * primeiro passo dele.
 */
export function vagasEncantamentoDeTreino(creature) {
  /* ⚠ ORIGEM ESTRUTURAL no `foraDaOrigem`: um Gêmeo que copiou da Maldição
     perde a Linha de Energia Reversa como uma Maldição de verdade, e o Foco
     preso nela volta sozinho (autor, 2026-08-29). O `qualificadas` continua
     saindo da origem gravada, porque ele responde outra pergunta: o que a
     criatura ALCANÇA a mais, e não o que ela É. O Restringido pelo Tipo
     perde as Linhas de energia do mesmo jeito, ver `origemDosTreinos`. */
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  const out = {};
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    const vaga = linha?.completo?.vagaEncantamento ?? 0;
    if (!vaga || !linha.repetivel || !Array.isArray(val)) continue;
    if (!treinoDisponivel(linha, origemId, qualificadas)) continue;
    for (const inst of val) {
      if (clampProg(inst.progresso) < ETAPAS_POR_LINHA) continue;
      out[inst.alvo] = (out[inst.alvo] || 0) + vaga;
    }
  }
  return out;
}

/**
 * Vagas LIVRES de encantamento no ESCUDO equipado, vindas das etapas de treino
 * já feitas (`vagaEncantamentoEscudo: n` numa etapa ou no Completo).
 *
 * Nasceu com o Treino de Escudo do pacote Stark (2026-10-11): *"Você recebe +1
 * encantameto adicional em seu escudo"*. É a irmã da `vagaEncantamento` do
 * Completo, que mira a arma da instância: aqui não há instância, e a vaga vai
 * para todo escudo que for Ferramenta Amaldiçoada. Livre = não desce o grau de
 * cálculo, igual à da arma.
 */
export function vagasEncantamentoEscudoDeTreino(creature) {
  const origemId = origemDosTreinos(creature);
  const qualificadas = origensQualificadas(creature);
  const prog = normalizeTreinamentos(creature?.treinamentos, creature);
  let total = 0;
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    if (!linha || !treinoDisponivel(linha, origemId, qualificadas)) continue;
    const instancias = linha.repetivel && Array.isArray(val) ? val : [{ progresso: Number(val) || 0 }];
    for (const inst of instancias) {
      const p = clampProg(inst.progresso);
      for (const et of linha.etapas) if (et.n <= p) total += Math.max(0, Math.trunc(Number(et.vagaEncantamentoEscudo) || 0));
      if (p >= ETAPAS_POR_LINHA) total += Math.max(0, Math.trunc(Number(linha.completo?.vagaEncantamentoEscudo) || 0));
    }
  }
  return total;
}

/** Custo em Focos de uma linha até um dado progresso (0..4). */
export function focosDaLinha(linha, progresso) {
  if (!linha) return 0;
  return linha.etapas.reduce((s, et) => (et.n <= progresso ? s + (et.focos || 0) : s), 0);
}

/**
 * Total de Focos gastos por todos os treinamentos da ficha (soma instâncias).
 * `origemId` faz a linha indisponível deixar de cobrar: quem trocou para
 * Maldição depois de gastar no Treino de Energia Reversa (ou para Restringido
 * depois de gastar em qualquer uma das cinco de energia) recebe os Focos de
 * volta, em vez de pagar por um treino que a aba nem mostra mais.
 */
export function focosGastos(treinos, origemId = null, qualificadas = null, ficha = null) {
  const prog = normalizeTreinamentos(treinos, ficha);
  let total = 0;
  for (const [id, val] of Object.entries(prog)) {
    const linha = BY_ID[id];
    if (!treinoDisponivel(linha, origemId, qualificadas)) continue;
    for (const p of progressosDe(linha, val, ficha)) total += focosDaLinha(linha, p);
  }
  return total;
}

/**
 * Avalia um requisito de etapa contra o contexto da ficha
 * (ctx = { attrEff, nd }). Requisitos verificáveis (atributo,
 * atributoOr, nd) bloqueiam quando não atendidos; "nota"
 * referencia sistemas ainda não construídos (não bloqueia).
 * Retorna { ok, verificavel, label }.
 */
export function avaliarRequisito(requisito, ctx = {}) {
  const attrEff = ctx.attrEff || {};
  const nd = ctx.nd ?? 0;
  if (!requisito) return { ok: true, verificavel: true, label: null };
  if (requisito.tipo === "escolhaTreino") return {
    ok: !!ctx.escolhasTreino?.[requisito.id], verificavel: true, label: requisito.label,
  };
  const treino = avaliarRequisitoDeTreino(requisito, ctx);
  if (treino) return treino;
  if (requisito.tipo === "atencao") {
    const atual = Number(ctx.atencao);
    return { ok: Number.isFinite(atual) && atual >= requisito.valor,
      verificavel: Number.isFinite(atual), label: `Atenção ${requisito.valor}` };
  }
  if (requisito.tipo === "atributo") {
    const atual = attrEff[requisito.attr] ?? 0;
    const nomeAttr = ATTR_LABEL[requisito.attr] || requisito.attr;
    return { ok: atual >= requisito.valor, verificavel: true, label: `${nomeAttr} ${requisito.valor}` };
  }
  if (requisito.tipo === "atributoOr") {
    const melhor = Math.max(...requisito.attrs.map((a) => attrEff[a] ?? 0));
    const nomes = requisito.attrs.map((a) => ATTR_LABEL[a] || a).join(" ou ");
    return { ok: melhor >= requisito.valor, verificavel: true, label: `${nomes} ${requisito.valor}` };
  }
  if (requisito.tipo === "nd") {
    return { ok: nd >= requisito.valor, verificavel: true, label: `Nível de Personagem ${requisito.valor}` };
  }
  /* O atributo do ALVO da instância (2026-09-26): "12 ou mais no atributo do
     TR". Quem chama resolve o atributo com `atributoDoAlvo` e o passa em
     `ctx.atributoDoAlvo`. Sem ele (a prévia da linha, ainda sem alvo), o
     requisito só exibe, pela mesma porta do `aptidao`: falta de alvo não é falta
     de atributo. */
  if (requisito.tipo === "atributoDoAlvo") {
    const attr = ctx.atributoDoAlvo;
    if (!ATTR_LABEL[attr]) {
      return { ok: true, verificavel: false, label: `Atributo do Alvo ${requisito.valor}` };
    }
    return { ok: (attrEff[attr] ?? 0) >= requisito.valor, verificavel: true, label: `${ATTR_LABEL[attr]} ${requisito.valor}` };
  }
  if (requisito.tipo === "todosAtributos") {
    const menor = Math.min(...Object.keys(ATTR_LABEL).map((attr) => attrEff[attr] ?? 0));
    return { ok: menor >= requisito.valor, verificavel: true, label: `Todos os atributos ${requisito.valor}` };
  }
  if (requisito.tipo === "treinamento") {
    const atual = Number(ctx.treinamentos?.[requisito.id]) || 0;
    const alvo = getTreinamento(requisito.id);
    const etapa = requisito.etapa ?? 1;
    return { ok: atual >= etapa, verificavel: true, label: `${alvo?.nome ?? requisito.id} ${etapa}ª Etapa` };
  }
  /* ⚠ `aptidao` e `trilha` entraram em 2026-08-22, com o Treino de Novo Estilo
     das Sombras ("Domínio Simples" na 1ª, "Nível de Aptidão em Domínio 3" na 3ª
     e 5 na 4ª). Até então TODA etapa que citava aptidão era `nota`, que só
     exibe. Mesmo shape e mesmos nomes de `avaliarRequisitoAptidao`, para o
     autor de Addon não ter dois vocabulários para o mesmo requisito.

     Sem o contexto (o chamador não passou `aptidoes` nem `niveisAptidao`) o
     requisito CAI PARA NÃO VERIFICÁVEL em vez de reprovar: falta de dado não é
     falta de aptidão, e reprovar aqui esconderia a etapa de quem a tem. */
  if (requisito.tipo === "aptidao") {
    const alvo = getAptidao(requisito.id);
    const nome = alvo?.nome ?? requisito.id;
    if (!Array.isArray(ctx.aptidoes)) return { ok: true, verificavel: false, label: nome };
    return { ok: ctx.aptidoes.includes(requisito.id), verificavel: true, label: nome };
  }
  if (requisito.tipo === "trilha") {
    const meta = APTIDAO_TRILHAS.find((t) => t.key === requisito.trilha);
    const nome = `Nível de Aptidão em ${meta?.label ?? requisito.trilha} ${requisito.valor}`;
    if (!ctx.niveisAptidao) return { ok: true, verificavel: false, label: nome };
    return { ok: (ctx.niveisAptidao[requisito.trilha] ?? 0) >= requisito.valor, verificavel: true, label: nome };
  }
  /* ⚠ `cla` entrou em 2026-09-11, com a Benção da Adaptação: o livro pede
     "Técnica Herdada: Santo da Espada", que o Afty não tem como conferir, e o
     autor decidiu que quem responde é o Clã Akutame. O `label` guarda o texto
     do livro no chip, e o title diz o que foi conferido de fato.

     Mesma porta do `aptidao`: `claId` AUSENTE do contexto (o chamador não o
     passou) cai para não verificável, e `null` é "não tem clã", que reprova. */
  if (requisito.tipo === "cla") {
    const nomeCla = getCla(requisito.id)?.nome ?? requisito.id;
    const label = requisito.label || nomeCla;
    const titulo = requisito.label ? nomeCla : undefined;
    if (ctx.claId === undefined) return { ok: true, verificavel: false, label, titulo };
    return { ok: ctx.claId === requisito.id, verificavel: true, label, titulo };
  }
  // nota (aptidão/feature de sistema não construído): exibe, não bloqueia.
  return { ok: true, verificavel: false, label: requisito.label };
}

/**
 * Os requisitos de UMA etapa, sempre como lista. O campo aceita um objeto (as
 * 12 linhas do livro e os addons de antes) ou uma lista, e quem mostra e quem
 * trava lê daqui: todos têm de passar.
 */
export function requisitosDaEtapa(requisito) {
  if (!requisito) return [];
  return (Array.isArray(requisito) ? requisito : [requisito]).filter((r) => r && typeof r === "object");
}

/**
 * O atributo que o alvo de uma instância usa: o próprio atributo (Treino de
 * Atributo), o do Teste de Resistência (Fortitude é Constituição) ou o da
 * perícia. É o que o requisito `atributoDoAlvo` confere. Alvo de outro tipo
 * (arma, invocação, texto) não tem atributo, e devolve `null`.
 */
export function atributoDoAlvo(linha, alvo, pericias = AFTY_PERICIAS) {
  if (!alvo) return null;
  if (linha?.alvoTipo === "atributo") return ATTR_LABEL[alvo] ? alvo : null;
  if (linha?.alvoTipo === "tr") return AFTY_RESISTENCIAS.find((r) => r.value === alvo)?.atributo ?? null;
  if (linha?.alvoTipo === "pericia") return pericias.find((p) => p.id === alvo)?.atributo ?? null;
  return null;
}

/** O alvo reservado que aponta para o Atributo da Técnica da ficha. */
export const ALVO_ATRIBUTO_TECNICA = "atributoDaTecnica";

/** O Atributo da Técnica da ficha, com o mesmo padrão do derive (Inteligência). */
export function atributoDaTecnica(creature) {
  const attr = creature?.core?.tecnicaAttr;
  return ATTR_LABEL[attr] ? attr : "inteligencia";
}

const ATTR_LABEL = {
  forca: "Força", destreza: "Destreza", constituicao: "Constituição",
  inteligencia: "Inteligência", sabedoria: "Sabedoria", presenca: "Presença",
};

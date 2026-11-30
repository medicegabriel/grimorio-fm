/**
 * Catálogo de ALTO NÍVEL (21+) + resolvers puros:
 * Melhorias Superiores, Habilidades Lendárias e Habilidades Ápice.
 *
 * Regras confirmadas pelo autor (2026-07-22):
 *
 * 1. **Não dependem de Especialização nenhuma.** Ao contrário das Habilidades
 *    de Especialização (que leem o nível daquela classe), aqui o que conta é o
 *    ND. Por isso o arquivo não importa nada de classe, exceto para avaliar os
 *    pré-requisitos das Ápices.
 * 2. **Orçamentos SEPARADOS, e separados também do orçamento de Habilidades.**
 *    Uma Melhoria Superior em todo nível ÍMPAR a partir do 21 (21, 23, 25...)
 *    e uma Habilidade Lendária em todo nível PAR a partir do 22 (22, 24...).
 *    Abaixo do ND 21 os dois são zero e a UI nem aparece.
 *    ⚠ 2026-07-26: além do ND, cada trilha exige a Habilidade Geral
 *    correspondente (Melhoria Superior / Habilidade Lendária, em
 *    afty-gerais.js), que só DESTRAVA e não concede vaga. Ver `ctx.destravado`.
 * 3. **Melhoria não repete, salvo quando o texto diz.** As que repetem trazem
 *    `maxVezes` e o incremento das repetições no próprio texto (Vida: 20 na
 *    primeira e 15 nas outras duas). As Lendárias NÃO repetem, nenhuma.
 * 4. **A Ápice vem de graça DENTRO de Atingir Ápice**, como escolha aninhada:
 *    "após escolher a habilidade lendária Atingir Ápice, você pode escolher uma
 *    das habilidades abaixo". Só uma por personagem, daí `quantidade: 1`.
 *
 * ⚠ Ids levam prefixo `mel_` (Melhoria), `len_` (Lendária) e `api_` (Ápice),
 * mesma convenção de `cmb_`/`tal_`/`mal_`.
 *
 * ⚠ Ordem dos arrays = ordem do livro (alfabética nos três casos, por acaso).
 *
 * ⚠ Texto VERBATIM do livro, com os erros dele preservados (ex.: "você está
 * sempre preparo" em Preparo Absoluto). Os `Pré-Requisito:` do fim da descrição
 * foram extraídos para `requisitos` estruturado, padrão do projeto.
 *
 * ⚠ NENHUM EFEITO É APLICADO. Igual às Habilidades e aos Talentos, o catálogo
 * hoje só trava pré-requisito e conta orçamento. Ligar Melhoria de Vida no HP,
 * Melhoria de Alma na Integridade, etc. depende do canal de efeitos do lado da
 * criatura, que não existe (ver "bloqueio raiz" em docs/afty-status.md).
 * ⚠ Aperfeiçoamento de Atributo ("podendo superar o máximo de 30") vai quebrar
 * o teto duro de 30 de `deriveAfty` quando esse canal existir.
 */

import { vetaTREclesiastes } from "../eclesiastes/regras";
import { registrarFamilia, remendarLista, nivelDaFicha, filtraForaDoJogador, perdidaNoJogador } from "./afty-addons";
import { sistemaDaFicha, regraDo } from "./afty-sistema";
import {
  AFTY_ATTRS, AFTY_RESISTENCIAS, MELHORIA_NIVEL_INICIAL, LENDARIA_NIVEL_INICIAL,
} from "./afty-schema";
import { AFTY_PERICIAS, catalogoPericiasDaFicha } from "./afty-pericias";
import { getHabilidade } from "./afty-habilidades";
import { getEspecializacao } from "./afty-especializacoes";
// Só o pool de trilhas da Versatilidade Extrema. Sem ciclo: afty-aptidoes.js
// puxa origens, o conteúdo de efeitos e o catálogo de perícias, e nenhum deles
// volta para cá.
import { APTIDAO_TRILHAS } from "./afty-aptidoes";

/** Primeiro nível em que cada trilha começa a render escolha.
    Definidos em afty-schema.js (módulo folha) e re-exportados aqui, que é onde
    o resto do projeto sempre os procurou. Ver o comentário lá. */
export { MELHORIA_NIVEL_INICIAL, LENDARIA_NIVEL_INICIAL };

/* Pools reusados por escolhas aninhadas. Vêm dos catálogos existentes, então
   uma perícia nova entra aqui sozinha. */
const OPCOES_PERICIA = AFTY_PERICIAS.map((p) => ({ id: p.id, nome: p.nome }));
const OPCOES_ATRIBUTO = AFTY_ATTRS.map((a) => ({ id: a.key, nome: a.label }));
const OPCOES_RESISTENCIA = AFTY_RESISTENCIAS.map((r) => ({ id: r.value, nome: r.label, resistenciaId: r.value }));
/* O id da opção É a chave da trilha (`dom`, `au`...), porque ele vira o `alvo`
   do canal `limiteAptidao` em LENDARIA_EFEITOS_ALVO. */
const OPCOES_TRILHA = APTIDAO_TRILHAS.map((t) => ({ id: t.key, nome: t.label }));

/* ============================================================ */
/* MELHORIAS SUPERIORES                                          */
/* ============================================================ */

/* Abertura do livro, NÃO exibida (o autor mandou tirar em 2026-07-22): "Em todo
   nível ímpar, você pode escolher uma melhoria superior. A menos que
   especificado o contrário, não é possível escolher a mesma melhoria mais de
   uma vez." As duas regras dela já estão no código, em
   `totalMelhoriasSuperiores` e no `maxVezes` de cada melhoria. */
export const MELHORIAS_SUPERIORES = [
  {
    id: "mel_alma",
    nome: "Melhoria de Alma",
    descricao:
      "Você compreende melhor a alma, expandindo a sua própria. Seu máximo de integridade da alma " +
      "aumenta em 15. Você pode pegar esta melhoria uma segunda vez, aumentando em mais 10.",
    maxVezes: 2,
  },
  {
    id: "mel_atencao",
    nome: "Melhoria de Atenção",
    descricao:
      "Sua atenção é mais apurada, com sentidos afiados. Seu valor de atenção aumenta em 5.",
    maxVezes: 1,
  },
  {
    // ⚠ Era "Melhoria de Classe de Armadura", com "+3, e +2 na segunda vez".
    // O autor reescreveu em 2026-07-27: virou Defesa, uma vez só, e o valor
    // passou a escalar com a Maestria. O id mudou junto.
    id: "mel_defesa",
    nome: "Melhoria de Defesa",
    descricao:
      "Seja por resistência ou esquivando, te acertar é mais difícil. Você soma metade do seu " +
      "bônus de maestria ao total de sua Defesa.",
    maxVezes: 1,
    // Ficha de Jogador: o texto do livro do jogador, verbatim (autor, 2026-09-17).
    // Ver `melhoriaNoSistema` e a divergência `melhoriasSuperioresDoJogador`.
    jogador: {
      nome: "Melhoria de Classe de Armadura",
      descricao:
        "Seja por resistência ou esquivando, te acertar é mais difícil. Sua Classe de Armadura aumenta " +
        "em 3. Você pode pegar esta melhoria uma segunda vez, aumentando em mais 2.",
      maxVezes: 2,
    },
  },
  {
    id: "mel_classe_de_dificuldade",
    nome: "Melhoria de Classe de Dificuldade",
    descricao:
      "Com técnicas e habilidades refinadas, resistir a elas se torna mais difícil. Você soma " +
      "metade do seu bônus de maestria ao total de CD de todas suas habilidades de técnica, " +
      "aptidões amaldiçoadas e habilidades de especialização.",
    maxVezes: 1,
    jogador: {
      nome: "Melhoria de Classe de Dificuldade",
      descricao:
        "Com técnicas e habilidades refinadas, resistir a elas se torna mais difícil. A CD de todas suas " +
        "habilidades de técnica, aptidões amaldiçoadas e habilidades de especialização aumenta em 3. Você " +
        "pode pegar esta melhoria uma segunda vez, aumentando em mais 2.",
      maxVezes: 2,
    },
  },
  {
    id: "mel_dano",
    nome: "Melhoria de Dano",
    descricao:
      "Poder destrutivo é o que há de mais valioso, e você refina isso. Sempre que causar dano com " +
      "uma habilidade, aptidão ou ataque, você soma o seu bônus de maestria neste dano.",
    maxVezes: 1,
  },
  {
    id: "mel_energia",
    nome: "Melhoria de Energia",
    descricao:
      "A energia amaldiçoada é cultivada com mais facilidade e naturalidade em seu interior. Seu " +
      "máximo de pontos de energia amaldiçoada aumenta em um valor igual à sua maestria.",
    maxVezes: 1,
    jogador: {
      nome: "Melhoria de Energia",
      descricao:
        "A energia amaldiçoada é cultivada com mais facilidade e naturalidade em seu interior. Seu " +
        "máximo de pontos de energia amaldiçoada aumenta em 6. Você pode pegar esta melhoria uma segunda " +
        "vez, aumentando em mais 4.",
      maxVezes: 2,
    },
  },
  {
    id: "mel_movimento",
    nome: "Melhoria de Movimento",
    descricao:
      "Agilidade e velocidade são importantes. Seu valor de movimento aumenta em um valor igual " +
      "metade de sua maestria * 1,5m.",
    maxVezes: 1,
    jogador: {
      nome: "Melhoria de Movimento",
      descricao: "Agilidade e velocidade são importantes. Seu valor de movimento aumenta em 6 metros.",
      maxVezes: 1,
    },
  },
  {
    id: "mel_pericia",
    nome: "Melhoria de Perícia",
    descricao:
      "Uma certa perícia é sua especialidade, e você domina ela cada vez mais. Uma perícia a sua " +
      "escolha recebe um bônus adicional igual a metade do seu bônus de maestria.",
    maxVezes: 1,
    escolha: {
      label: "Perícia",
      quantidade: 1,
      opcoes: OPCOES_PERICIA,
      fonteOpcoes: "periciasDaFicha",
    },
  },
  {
    id: "mel_precisao",
    nome: "Melhoria de Precisão",
    descricao:
      "Você é cada vez mais preciso, encaixando golpes com facilidade. Sempre que realizar uma " +
      "rolagem de ataque, você soma metade do seu bônus de maestria ao total.",
    maxVezes: 1,
  },
  {
    id: "mel_resistencia",
    nome: "Melhoria de Resistência",
    descricao:
      "Resistir a efeitos é essencial, e você sabe o jeito certo de evitar danos. Escolha um Teste " +
      "de Resistência: você recebe um bônus igual a metade do seu bônus de maestria, além de ter a " +
      "margem necessária para um sucesso crítico reduzida no mesmo valor.",
    maxVezes: 1,
    escolha: { label: "Teste de Resistência", quantidade: 1, opcoes: OPCOES_RESISTENCIA },
  },
  {
    id: "mel_vida",
    nome: "Melhoria de Vida",
    descricao:
      "Você é vigoroso e inquebrável. Seu máximo de pontos de vida aumenta em 20. Você pode pegar " +
      "esta melhoria mais duas vezes, aumentando o máximo em 15 ao invés de 20.",
    maxVezes: 3,
  },
];

/* ============================================================ */
/* HABILIDADES ÁPICE                                             */
/* ============================================================ */
/* Vêm ANTES das Lendárias porque Atingir Ápice as usa como pool.
 *
 * ⚠ TRÊS PRÉ-REQUISITOS DO LIVRO NÃO EXISTEM MAIS (autor, 2026-07-22), e por
 * decisão dele ficam como `nota`: aparecem como lembrete na linha e NÃO
 * bloqueiam, para não deixar a Ápice inalcançável. São eles:
 *   • "Ápice Corporal Humano"        (Fluxo Invencível)
 *   • "Flanco"                        (Rei do Tabuleiro)
 *   • "Agilidade no Campo de Batalha" (Rei do Tabuleiro, extinta)
 *
 * ⚠ RENOMES já resolvidos, apontando para a habilidade real:
 *   • "Dominância em Habilidade" → `cnj_dominancia_em_feitico`, e no Eclesiastes a
 *     Dominância em Feitiço do rework (`ecl_cnj_cj105`), por `equivalentes` (2026-11-29)
 *   • "Especialista em Técnicas" → Especialização Conjurador
 *   • "Especialista em Combate"  → Especialização Combatente
 * As duas últimas saem dos próprios pré-requisitos: as habilidades citadas ao
 * lado são `cnj_` e `cmb_`. */

export const APICE_INTRO =
  "Existem certas habilidades que representam o ápice de uma especialização, extraindo o máximo do " +
  "seu potencial. Um personagem só pode obter uma habilidade ápice de especialização, e deve " +
  "atender a todos os requisitos.";

export const HABILIDADES_APICE = [
  {
    id: "api_fluxo_invencivel",
    nome: "Fluxo Invencível",
    descricao:
      "As lendas dizem de um restringido que aperfeiçoou tanto seu corpo que era capaz de bater de " +
      "frente a feiticeiros cujo poder poderia ser comparado ao de deuses. Você consegue entrar em " +
      "um estado de fluxo onde se equipara a ele, tornando-se quase invencível. Como uma ação " +
      "livre, você pode gastar 6 pontos de vigor para adentrar no estado de Fluxo, onde recebe os " +
      "seguintes benefícios: todos seus ataques causam dano adicional igual ao seu bônus de luta e " +
      "metade do seu bônus de luta no acerto, você recebe +12 em testes de resistência, a sua " +
      "margem de crítico reduz em dois números, todo acerto crítico causa +2 dados de dano, você " +
      "recebe 30 de redução de dano e sua Classe de Armadura aumenta em 12, além de você poder " +
      "realizar um ataque adicional junto da sua ação de ataque. Você pode manter este estado por " +
      "até duas rodadas, mas para cada rodada mantida, você recebe um ponto de exaustão no final e " +
      "paga 4 pontos de vigor.",
    requisitos: [
      { tipo: "nivelEspec", espId: "restringido", valor: 20 },
      { tipo: "nota", texto: "Ápice Corporal Humano" },
    ],
  },
  {
    id: "api_forca_do_infinito",
    nome: "Força do Infinito",
    descricao:
      "Na história do Jujutsu houve um feiticeiro cuja energia beirava o infinito, assim como a " +
      "dimensão que portava em seu interior. Por alguns instantes, você consegue manipular a " +
      "própria força do infinito. Como uma ação livre, você pode adentrar no estado de Infinitude, " +
      "onde seu movimento torna-se em movimento de voo, habilidades de técnica de nível um e dois " +
      "têm seu custo transformado em zero e você consegue dominar até mesmo a energia e técnica dos " +
      "outros, liberando uma nova ação dentro de combate: como uma ação comum você pode forçar uma " +
      "criatura a realizar um teste de resistência de vontade com dificuldade aumentada em 6 e, em " +
      "uma falha, você pode forçar a criatura a usar qualquer uma das suas ações ou habilidades de " +
      "técnica contra um alvo a sua escolha, incluindo ela mesma. Esse estado pode durar até três " +
      "rodadas, mas para cada rodada mantida você deve pagar 5 pontos de energia e recebe um ponto " +
      "de exaustão no final.",
    requisitos: [
      { tipo: "nivelEspec", espId: "conjurador", valor: 20 },
      // No Eclesiastes valem as do rework, com o mesmo papel (P1 do Conjurador, 2026-11-29).
      { tipo: "habilidade", id: "cnj_manipulacao_perfeita", equivalentes: ["ecl_cnj_cj108"] },
      // O livro escreve "Dominância em Habilidade", que não existe. É esta.
      { tipo: "habilidade", id: "cnj_dominancia_em_feitico", equivalentes: ["ecl_cnj_cj105"] },
    ],
  },
  {
    id: "api_invencivel_sob_o_sol",
    nome: "Invencível sob o Sol",
    descricao:
      "Fala-se de um feiticeiro que mesmo cego percebia todos seus arredores e encontrou um caminho " +
      "para alcançar seu ápice, tornando-se invencível e eterno sob o sol. No seu turno, você pode, " +
      "como uma ação livre, adentrar em um estado de Invencibilidade, onde sua Classe de Armadura " +
      "aumenta em 12 e recebe +12 em testes de resistência, você tem todos os efeitos positivos das " +
      "suas posturas ativos simultaneamente e tem sua margem de crítico reduzido em um, além de ser " +
      "imune a ataques críticos inimigos. Você pode manter este estado por até quatro rodadas, mas " +
      "para cada rodada mantida, você recebe um ponto de exaustão no final e paga 4 pontos de " +
      "energia amaldiçoada.",
    requisitos: [
      { tipo: "nivelEspec", espId: "combatente", valor: 20 },
      { tipo: "habilidade", id: "cmb_assumir_postura" },
      { tipo: "habilidade", id: "cmb_preparacao_rapida" },
      { tipo: "habilidade", id: "cmb_mestre_da_postura" },
    ],
  },
  {
    id: "api_mare_da_vida",
    nome: "Maré da Vida",
    descricao:
      "Uma peculiar feiticeira era conhecida pela sua técnica única que utilizava das águas da " +
      "vida, assim nunca deixando que os seus aliados caíssem. Inspirando-se nisso, você pode " +
      "trazer uma maré de vida para seus aliados: você pode gastar todo o seu turno cobrindo todos " +
      "seus aliados com sua aura, que é expandida grandemente. Uma criatura coberta por sua aura " +
      "não pode ter seus pontos de vida reduzidos a zero e nem a sua alma reduzida e ignora " +
      "qualquer condição que seja imposta nela, além de receber da sua cura básica no começo de " +
      "todo turno. Você pode manter essa habilidade por até quatro rodadas, mas para cada rodada " +
      "que você manter, você recebe um ponto de exaustão quando a encerrar e gasta 4 pontos de " +
      "energia amaldiçoada.",
    requisitos: [
      { tipo: "nivelEspec", espId: "suporte", valor: 20 },
      /* No Eclesiastes a Intervenção saiu do Suporte, e o autor dispensou o requisito
         lá (2026-11-28, "Sem o requisito"). A Purificação da Alma do rework atende a
         do livro. */
      { tipo: "habilidade", id: "sup_intervencao", dispensadoEm: "eclesiastes" },
      { tipo: "habilidade", id: "sup_purificacao_da_alma", equivalentes: ["sup_ecl_purificacao_da_alma"] },
    ],
  },
  {
    id: "api_poder_da_trindade",
    nome: "Poder da Trindade",
    descricao:
      "Em tempos distantes, falava-se de três lendários feiticeiros, cada um representando um dos " +
      "aspectos - corpo, mente e alma - e que juntos formavam a inabalável trindade; tendo " +
      "masterizado esses aspectos, também, você pode temporariamente puxar do mesmo poder que eles. " +
      "Uma vez por dia, como uma ação livre, você pode puxar o poder da trindade por uma rodada: " +
      "você recebe 40 de redução de dano a todos os tipos de dano e sucede automaticamente em todos " +
      "os testes de resistência; todos seus ataques são acertos, necessitando apenas da rolagem " +
      "para a possibilidade de crítico e causam 10 de dano a mais, e ao terminar o seu turno, você " +
      "pode realizar outro turno logo em seguida. Quando essa rodada terminar e você sai desse " +
      "estado, você recebe dois pontos de exaustão.",
    requisitos: [
      { tipo: "nivelEspec", espId: "lutador", valor: 20 },
      { tipo: "habilidade", id: "lut_corpo_sincronizado" },
      { tipo: "habilidade", id: "lut_mente_em_paz" },
      { tipo: "habilidade", id: "lut_alma_quieta" },
    ],
  },
  {
    id: "api_rei_do_tabuleiro",
    nome: "Rei do Tabuleiro",
    descricao:
      "Para você, o campo de batalha é como o tabuleiro de um jogo, e o seu papel é claro: ser o " +
      "Rei. Como uma ação livre, você se torna o Rei dentro de batalha, recebendo os seguintes " +
      "benefícios durante o seu turno: sua ação de comando passa a afetar uma quantidade de " +
      "invocações igual ao máximo que você pode manter ativo em campo (caso tenha apenas uma, " +
      "considera-se que você pode dar essa quantidade de comandos para ela), o custo para utilizar " +
      "Agilidade no Campo de Batalha se torna zero, além de você poder a utilizar uma segunda vez " +
      "dentro de seu turno, e Flanco Avançado passa a ser aplicado em qualquer criatura que esteja " +
      "dentro do alcance de pelo menos uma de suas invocações. Após o final do seu turno, você sai " +
      "desse estado e recebe dois pontos de exaustão, mas você ainda continua a prezar por suas " +
      "peças: até o começo do seu próximo turno, nenhuma de suas invocações pode ser dissipada ou " +
      "exorcizada a força.",
    requisitos: [
      { tipo: "nivelEspec", espId: "controlador", valor: 20 },
      { tipo: "nota", texto: "Flanco" },
      { tipo: "nota", texto: "Agilidade no Campo de Batalha" },
      { tipo: "habilidade", id: "ctr_flanco_avancado" },
      { tipo: "habilidade", id: "ctr_mestre_do_controle" },
    ],
  },
];

/* ============================================================ */
/* HABILIDADES LENDÁRIAS                                         */
/* ============================================================ */

/* Abertura do livro, NÃO exibida (o autor mandou tirar em 2026-07-22): "Abaixo
   você encontra as Habilidades Lendárias que podem ser disponibilizadas para os
   personagens." É só apresentação da lista, não traz regra.
   ⚠ A de APICE_INTRO CONTINUA sendo exibida: aquela traz regra de verdade
   ("um personagem só pode obter uma habilidade ápice"). */
export const HABILIDADES_LENDARIAS = [
  {
    id: "len_agilidade_inigualavel",
    nome: "Agilidade Inigualável",
    descricao:
      "Sua agilidade e rapidez são inigualáveis, permitindo um movimento quase impossível de " +
      "acompanhar. Ao obter esta habilidade, você recebe uma ação de movimento adicional todo turno.",
    requisitos: [],
  },
  {
    id: "len_aperfeicoamento_de_atributo",
    nome: "Aperfeiçoamento de Atributo",
    descricao:
      "Ao obter esta habilidade, você aumenta o valor de um atributo em 2, podendo superar o " +
      "máximo de 30.",
    requisitos: [],
    escolha: { label: "Atributo", quantidade: 1, opcoes: OPCOES_ATRIBUTO },
  },
  {
    id: "len_conhecimento_iluminado",
    nome: "Conhecimento Iluminado",
    descricao:
      "Sua mente foi iluminada com um conhecimento extremo. Ao obter esta habilidade, você escolhe " +
      "3 perícias para se tornar especialista em.",
    requisitos: [],
    escolha: { label: "Perícias", quantidade: 3, opcoes: OPCOES_PERICIA },
  },
  {
    id: "len_consciencia_absoluta_da_alma",
    nome: "Consciência Absoluta da Alma",
    descricao:
      "Você conhece perfeitamente o traçado da sua alma, expandindo-a. Ao obter esta habilidade, o " +
      "seu valor máximo de Integridade da Alma aumenta em 25.",
    requisitos: [],
  },
  {
    id: "len_dominancia_em_tecnica",
    nome: "Dominância em Técnica",
    descricao:
      "Você domina sua própria técnica amaldiçoada, conseguindo criar diversos usos para a mesma. " +
      "Ao obter esta habilidade, você recebe 2 habilidades de técnica adicionais.",
    requisitos: [],
  },
  {
    id: "len_favorecido_pela_energia",
    nome: "Favorecido pela Energia",
    descricao:
      "Você é favorecido pela própria energia amaldiçoada, conseguindo elevar seu conhecimento " +
      "sobre ela. Ao obter esta habilidade, você recebe 2 aptidões amaldiçoadas a sua escolha.",
    requisitos: [],
  },
  {
    id: "len_inesgotavel",
    nome: "Inesgotável",
    descricao:
      "Sua fonte de energia ou vigor é inesgotável. Ao obter esta habilidade, o seu máximo de " +
      "pontos de energia amaldiçoada ou de vigor aumenta em 6.",
    requisitos: [],
    escolha: {
      label: "Recurso",
      quantidade: 1,
      opcoes: [
        { id: "energia", nome: "Pontos de Energia Amaldiçoada" },
        { id: "vigor", nome: "Pontos de Vigor" },
      ],
    },
  },
  {
    id: "len_inquebravel",
    nome: "Inquebrável",
    descricao:
      "O seu corpo é inquebrável. Ao obter esta habilidade, você recebe 30 pontos de vida máximos " +
      "adicionais.",
    requisitos: [],
  },
  {
    id: "len_intocavel",
    nome: "Intocável",
    descricao:
      "Você é intocável. Ao obter esta habilidade, sua Classe de Armadura aumenta em 5.",
    requisitos: [],
  },
  {
    id: "len_motivacao_constante",
    nome: "Motivação Constante",
    descricao:
      "Acertar bons golpes é uma motivação constante para continuar lutando. Sempre que você " +
      "acertar um ataque crítico, você recebe 15 pontos de vida temporários, os quais podem acumular.",
    requisitos: [],
  },
  {
    id: "len_negar_a_morte",
    nome: "Negar a Morte",
    descricao:
      "Diante seu poder, até mesmo o chamado da morte pode ser negado. Uma vez por cena, caso você " +
      "fosse ter seus pontos de vida reduzidos a 0 ou menos, você pode escolher ignorar todo o dano " +
      "excedente. Ao fazer isso, você também se mantém com uma quantidade de vida igual ao dobro do " +
      "seu nível de personagem.",
    requisitos: [],
  },
  {
    id: "len_preparo_absoluto",
    nome: "Preparo Absoluto",
    descricao:
      "Você está sempre preparo para qualquer situação, desejando garantir ser o primeiro a agir. " +
      "Ao obter esta habilidade, você recebe +5 em Iniciativa.",
    requisitos: [],
  },
  {
    id: "len_resistencia_lendaria",
    nome: "Resistência Lendária",
    descricao:
      "Em certos momentos, sua própria determinação o permite resistir a certos efeitos. Ao obter " +
      "esta habilidade você passa a poder, duas vezes por dia, escolher automaticamente transformar " +
      "um teste de resistência em um sucesso crítico.",
    requisitos: [],
  },
  {
    id: "len_um_com_o_mundo",
    nome: "Um com o Mundo",
    descricao:
      "Você é um com o mundo, não deixando nada passar despercebido. Ao obter esta habilidade, você " +
      "recebe +10 em Percepção e Atenção.",
    requisitos: [],
  },
  {
    // Os 2 aumentos são ORÇAMENTO (canal `pontosAptidao`), e não concessão
    // direcionada: "para distribuir" é o jogador quem faz, na aba Aptidões, e é
    // lá que "uma única em dois níveis ou duas aptidões em um nível" acontece
    // sem precisar de escolha aninhada. Mesmo caminho do Elevar Aptidão
    // (Conjurador 12°). A escolha aninhada aqui é só a do LIMITE, que é
    // direcionada por texto ("o limite de um Nível de Aptidão").
    id: "len_versatilidade_extrema",
    nome: "Versatilidade Extrema",
    /* ⚠ FORA DO JOGADOR, E QUEM TEM PERDE (autor, 2026-09-17: "Isso não era para
       ter em JOGADOR, qlqr pessoa com isso, precisa PERDER esse poder"). As duas
       marcas andam juntas: `foraDoJogador` tira da lista, e `perdeNoJogador` tira
       da ficha que já a escolheu. Ver a divergência `perdidoNoJogador`. */
    foraDoJogador: true,
    perdeNoJogador: true,
    descricao:
      "Buscando aprimorar-se em diversas áreas, você consegue desenvolver com perfeição suas " +
      "aptidões, recebendo 2 aumentos de nível de aptidão para distribuir, podendo aumentar uma " +
      "única em dois níveis ou duas aptidões em um nível. Além disso, você pode aumentar o limite " +
      "de um Nível de Aptidão para 6.",
    requisitos: [],
    escolha: { label: "Limite de Aptidão", quantidade: 1, opcoes: OPCOES_TRILHA },
  },
  {
    id: "len_visar_o_sucesso",
    nome: "Visar o Sucesso",
    descricao:
      "Você sempre visa o sucesso, desejando extrair o máximo do seu potencial. Sempre que falhar " +
      "em um teste de perícia, você pode gastar 2 pontos de energia para rolar novamente o dado, " +
      "ficando com o melhor resultado. Esta habilidade não pode ser utilizada em testes de ataque.",
    requisitos: [],
  },
  {
    id: "len_atingir_apice",
    nome: "Atingir Ápice",
    descricao:
      "Você atinge o ápice daquilo em que você se especializou, conseguindo extrair o máximo da sua " +
      "dedicação e empenho.",
    requisitos: [{ tipo: "nd", valor: 26 }],
    // A Ápice vem JUNTO, sem custar outra vaga de Lendária. Só uma por ficha.
    escolha: {
      label: "Habilidade Ápice",
      quantidade: 1,
      intro: APICE_INTRO,
      opcoes: HABILIDADES_APICE,
    },
  },
];

/* ============================================================ */
/* Índices e acesso                                              */
/* ============================================================ */

/* ============================================================ */
/* ADDONS: as TRÊS famílias do alto nível                        */
/* ============================================================ */
/* Décima, décima primeira e décima segunda (2026-08-20). São três e não uma
   porque as regras de acesso são diferentes: Melhoria é REPETÍVEL e vem em
   nível ímpar, Lendária vem em nível par, e Ápice é uma só, escolhida por uma
   Lendária. Juntá-las numa família só faria o validador não ter o que cobrar.

   ⚠ As três exigem a Habilidade Geral correspondente além do ND 21/22, e isso
   vale para as de addon também: o gate é do sistema, e não da entrada. */

let APICE_BY_ID = {};

const MELHORIAS_BASE = MELHORIAS_SUPERIORES.slice();
const LENDARIAS_BASE = HABILIDADES_LENDARIAS.slice();
const APICES_BASE = HABILIDADES_APICE.slice();

function aplicarExtrasMelhorias(extras = [], remendos = null) {
  MELHORIAS_SUPERIORES.splice(0, MELHORIAS_SUPERIORES.length, ...remendarLista(MELHORIAS_BASE, remendos), ...extras);
}
function aplicarExtrasLendarias(extras = [], remendos = null) {
  HABILIDADES_LENDARIAS.splice(0, HABILIDADES_LENDARIAS.length, ...remendarLista(LENDARIAS_BASE, remendos), ...extras);
}
function aplicarExtrasApices(extras = [], remendos = null) {
  HABILIDADES_APICE.splice(0, HABILIDADES_APICE.length, ...remendarLista(APICES_BASE, remendos), ...extras);
  APICE_BY_ID = Object.fromEntries(HABILIDADES_APICE.map((a) => [a.id, a]));
}

aplicarExtrasMelhorias();
aplicarExtrasLendarias();
aplicarExtrasApices();

registrarFamilia("melhoriasSuperiores", {
  rotulo: "Melhoria Superior",
  chave: "id",
  // `maxVezes` é obrigatório porque a Melhoria é REPETÍVEL: sem ele o validador
  // do raw reprova, e cobrar aqui dá a mensagem antes de instalar. Uma que não
  // repete declara `maxVezes: 1`.
  obrigatorios: ["nome", "descricao", "maxVezes"],
  aplicar: aplicarExtrasMelhorias,
  basicos: () => MELHORIAS_BASE,
  resolver: (id) => getMelhoriaSuperior(id),
  // Lista COM repetição: cada entrada é uma pega.
  idsDaFicha: (c) => (Array.isArray(c?.melhoriasSuperiores)
    ? c.melhoriasSuperiores.map((m) => (typeof m === "string" ? m : m?.id)).filter(Boolean)
    : []),
});

registrarFamilia("lendarias", {
  rotulo: "Habilidade Lendária",
  chave: "id",
  caminhosDeId: ["requisitos[].id", "requisitos[].ids[]"],
  obrigatorios: ["nome", "descricao"],
  aplicar: aplicarExtrasLendarias,
  basicos: () => LENDARIAS_BASE,
  resolver: (id) => getHabilidadeLendaria(id),
  idsDaFicha: (c) => (Array.isArray(c?.habilidadesLendarias) ? c.habilidadesLendarias : []),
});

registrarFamilia("apices", {
  rotulo: "Habilidade Ápice",
  chave: "id",
  obrigatorios: ["nome", "descricao"],
  aplicar: aplicarExtrasApices,
  basicos: () => APICES_BASE,
  resolver: (id) => getHabilidadeApice(id),
  /* O Ápice não é uma lista da ficha: ele é a OPÇÃO escolhida dentro da
     Lendária "Atingir o Ápice". Ver `resolveAltoNivel`. */
  idsDaFicha: (c) => {
    const escolhido = c?.escolhasAltoNivel?.len_atingir_apice?.[0];
    return escolhido ? [escolhido] : [];
  },
});

/**
 * A Melhoria como ESTE sistema a lê. Na Ficha de Jogador o bloco `jogador` da
 * entrada troca nome, texto e repetições (divergência
 * `melhoriasSuperioresDoJogador`). O bloco sai do resultado, para ninguém ler o
 * texto do outro livro por engano.
 */
export function melhoriaNoSistema(m, sistema) {
  if (!m) return null;
  if (!m.jogador) return m;
  const { jogador, ...resto } = m;
  return regraDo(sistema, "melhoriasSuperioresDoJogador") === "player" ? { ...resto, ...jogador } : resto;
}

/** Remendos de Alto Nível pertencem à ficha, inclusive em Encontros mistos. */
function entradaDaFicha(familia, id, creature, base, atual) {
  if (!creature) return atual.find((e) => e.id === id) ?? null;
  let entrada = base.find((e) => e.id === id);
  if (!entrada) {
    const pacoteId = String(id).split(":")[0];
    if (!creature.addons?.some((p) => p.id === pacoteId)) return null;
    return atual.find((e) => e.id === id) ?? null;
  }
  for (const pacote of creature.addons ?? []) {
    const patch = pacote.substitui?.[familia]?.find((e) => e.id === id);
    if (patch) entrada = { ...entrada, ...patch, id, remendadoPor: [...(entrada.remendadoPor ?? []), pacote.id] };
  }
  return entrada;
}

/** O catálogo de Melhorias como este sistema e esta ficha o leem. */
export const melhoriasSuperioresDe = (sistema, creature = null) => MELHORIAS_SUPERIORES
  .map((m) => getMelhoriaSuperior(m.id, sistema, creature)).filter(Boolean);

export const getMelhoriaSuperior = (id, sistema = null, creature = null) =>
  melhoriaNoSistema(entradaDaFicha("melhoriasSuperiores", id, creature, MELHORIAS_BASE, MELHORIAS_SUPERIORES), sistema) || null;
export const getHabilidadeLendaria = (id, creature = null) =>
  entradaDaFicha("lendarias", id, creature, LENDARIAS_BASE, HABILIDADES_LENDARIAS);
export const getHabilidadeApice = (id) => APICE_BY_ID[id] || null;

/**
 * Quantas Melhorias Superiores o ND concede: uma em cada nível ÍMPAR a partir
 * do 21 (21, 23, 25, 27...). Abaixo do 21, nenhuma.
 */
export const totalMelhoriasSuperiores = (nd) => {
  const n = Math.max(1, Math.trunc(Number(nd) || 1));
  if (n < MELHORIA_NIVEL_INICIAL) return 0;
  return Math.floor((n - MELHORIA_NIVEL_INICIAL) / 2) + 1;
};

/**
 * Quantas Habilidades Lendárias o ND concede: uma em cada nível PAR a partir
 * do 22 (22, 24, 26, 28...). Abaixo do 22, nenhuma.
 */
export const totalHabilidadesLendarias = (nd) => {
  const n = Math.max(1, Math.trunc(Number(nd) || 1));
  if (n < LENDARIA_NIVEL_INICIAL) return 0;
  return Math.floor((n - LENDARIA_NIVEL_INICIAL) / 2) + 1;
};

/** O sistema de alto nível só existe a partir do ND 21. */
export const altoNivelAtivo = (nd) => Math.max(1, Math.trunc(Number(nd) || 1)) >= MELHORIA_NIVEL_INICIAL;

/* ============================================================ */
/* Requisitos                                                    */
/* ============================================================ */

/**
 * Avalia UM pré-requisito de alto nível.
 *
 * ctx = { nd, niveisPorEspec, habilidades: [id] }.
 * Espelha avaliarRequisitoHabilidade / avaliarRequisitoTalento.
 */
export function avaliarRequisitoAltoNivel(requisito, ctx = {}) {
  if (requisito?.tipo === "nd") {
    const nd = Math.max(1, Math.trunc(Number(ctx.nd) || 1));
    return { ok: nd >= requisito.valor, verificavel: true, label: `Nível ${requisito.valor}` };
  }
  // "20 Níveis de Restringido": nível REAL naquela especialização (não o de
  // escalonamento), mesma convenção dos pré-requisitos de Habilidade.
  if (requisito?.tipo === "nivelEspec") {
    const esp = getEspecializacao(requisito.espId);
    const atual = ctx.niveisPorEspec?.[requisito.espId] ?? 0;
    return {
      ok: atual >= requisito.valor,
      verificavel: true,
      label: `${requisito.valor} Níveis de ${esp?.nome || requisito.espId}`,
    };
  }
  if (requisito?.tipo === "habilidade") {
    // `dispensadoEm`: a edição em que o requisito não vale (`ctx.edicao`, o
    // `edicaoDeRegras` da ficha). Some da lista, e não aparece como chip.
    if (requisito.dispensadoEm && requisito.dispensadoEm === ctx.edicao) {
      return { ok: true, verificavel: true, label: null };
    }
    const alvo = getHabilidade(requisito.id);
    // Referência pendente: exibe e NÃO bloqueia (senão a Ápice ficaria presa).
    if (!alvo) return { ok: true, verificavel: false, label: requisito.id };
    // `equivalentes`: outro id que atende o mesmo requisito (a versão de outra edição).
    const aceitos = [requisito.id, ...(Array.isArray(requisito.equivalentes) ? requisito.equivalentes : [])];
    return { ok: aceitos.some((id) => (ctx.habilidades || []).includes(id)), verificavel: true, label: alvo.nome };
  }
  if (requisito?.tipo === "lendariaOr") {
    const ids = Array.isArray(requisito.ids) ? requisito.ids : [];
    return {
      ok: ids.some((id) => (ctx.lendarias || []).includes(id)),
      verificavel: true,
      label: ids.map((id) => getHabilidadeLendaria(id)?.nome || id).join(" ou "),
    };
  }
  // Habilidade que o livro cita mas que não existe mais no Afty. Só exibe.
  if (requisito?.tipo === "nota") {
    return { ok: true, verificavel: false, label: requisito.texto };
  }
  return { ok: true, verificavel: true, label: null };
}

/** Avalia o acesso a uma Lendária ou Ápice. Retorna { ok, extras }. */
export function avaliarAcessoAltoNivel(item, ctx = {}) {
  const extras = (item?.requisitos || []).map((r) => avaliarRequisitoAltoNivel(r, ctx));
  return { ok: extras.every((e) => e.ok), extras };
}

/* ============================================================ */
/* Resolvers                                                     */
/* ============================================================ */

/**
 * Resolve as escolhas aninhadas (perícia, atributo, TR, recurso, Ápice).
 *
 * Guarda escolhas, nunca resultados: saneia contra o pool mas NÃO apara o
 * excedente (o padrão do projeto é reportar em vermelho, não bloquear).
 * Só olha itens que estão ESCOLHIDOS e têm `escolha`.
 *
 * Retorna { porItem: { [id]: { opcoes, quantidade, excedeu } }, mapa }.
 */
function resolveEscolhas(itens, escolhasBrutas, opcoesPorItem = {}) {
  const porItem = {};
  const mapa = {};
  for (const item of itens) {
    if (!item?.escolha) continue;
    const opcoesDisponiveis = opcoesPorItem[item.id] ?? item.escolha.opcoes;
    const validas = new Set(opcoesDisponiveis.map((o) => o.id));
    const brutas = Array.isArray(escolhasBrutas?.[item.id]) ? escolhasBrutas[item.id] : [];
    const vistos = new Set();
    const opcoes = [];
    for (const id of brutas) {
      if (!validas.has(id) || vistos.has(id)) continue;
      vistos.add(id);
      opcoes.push(id);
    }
    const quantidade = item.escolha.quantidade;
    porItem[item.id] = { opcoes, quantidade, excedeu: opcoes.length > quantidade };
    mapa[item.id] = opcoes;
  }
  return { porItem, mapa };
}

/* O total de uma trilha: a vaga de canal soma na QUANTIDADE, e o portão continua
   sendo o `destravado` (ver a nota do `melVagasCanal`, abaixo). Função própria
   porque a conta roda duas vezes, aqui e em `comVagasDeCanal`. */
const totalDaTrilha = (destravado, vagasND, vagasCanal) => (destravado ? vagasND + vagasCanal : 0);

/**
 * Refecha as duas trilhas com as vagas de canal do agregado FINAL (2026-10-02).
 *
 * ⚠ O `resolveAltoNivel` roda cedo, com as vagas do montante, porque o derive
 * precisa das escolhas antes dos efeitos. Uma vaga escrita num Feitiço Passivo,
 * num Funcionamento Básico ou num Buff de Mesa só existe no agregado final, e
 * ficava no hover e fora do contador. As vagas só CONTAM (não decidem o que a
 * ficha tem), então refechar no fim não muda escolha nenhuma.
 */
export function comVagasDeCanal(altoNivel, { vagasMelhoria = 0, vagasLendaria = 0 } = {}) {
  const fecha = (trilha, vagas) => {
    const vagasCanal = Math.max(0, Math.trunc(Number(vagas) || 0));
    const total = totalDaTrilha(trilha.destravado, trilha.vagasND, vagasCanal);
    return { ...trilha, vagasCanal, total, restante: total - trilha.gastos, excedeu: trilha.gastos > total };
  };
  return {
    ...altoNivel,
    melhorias: fecha(altoNivel.melhorias, vagasMelhoria),
    lendarias: fecha(altoNivel.lendarias, vagasLendaria),
  };
}

/**
 * Resolve o bloco de Alto Nível da ficha.
 *
 * `creature.melhoriasSuperiores` é uma lista de ids COM REPETIÇÃO: cada entrada
 * é uma escolha, então o gasto é o tamanho da lista e as vezes de uma melhoria
 * é quantas vezes o id aparece. É o shape mais simples que casa com "cada
 * repetição custa uma vaga" e dispensa contador paralelo.
 * `creature.habilidadesLendarias` é lista de ids SEM repetição (nenhuma
 * Lendária repete, autor 2026-07-22).
 *
 * O aparo do `maxVezes` é de LEITURA, não gravado (mesma convenção de
 * resolveEspecializacoes / resolveNiveisAptidao).
 *
 * ctx = { nd, niveisPorEspec, habilidades: [id], destravado }.
 *
 * `ctx.destravado` = { melhorias, lendarias }, vindo das Habilidades Gerais
 * (autor, 2026-07-26): as Gerais Melhoria Superior e Habilidade Lendária são o
 * PORTÃO das duas trilhas, e não dão vaga nenhuma. Sem elas o orçamento do
 * lado correspondente é ZERO mesmo no ND 21+, e o que já estiver escolhido
 * acusa excedeu. Quando o ctx não traz `destravado`, os dois ficam abertos
 * (o resolver segue chamável fora do builder).
 */
export function resolveAltoNivel(creature, ctx = {}) {
  const nd = nivelDaFicha(creature);
  const ativo = altoNivelAtivo(nd);
  const sistema = sistemaDaFicha(creature);
  const melDe = (id) => getMelhoriaSuperior(id, sistema, creature);
  const lenDe = (id) => getHabilidadeLendaria(id, creature);
  const catalogoMel = melhoriasSuperioresDe(sistema, creature);
  const catalogoLen = HABILIDADES_LENDARIAS.map((l) => lenDe(l.id)).filter(Boolean);
  const destravado = {
    melhorias: ctx.destravado ? !!ctx.destravado.melhorias : true,
    lendarias: ctx.destravado ? !!ctx.destravado.lendarias : true,
  };

  /* ---- Melhorias Superiores (repetíveis) ---- */
  const vezesPorId = new Map();
  const brutasMel = Array.isArray(creature?.melhoriasSuperiores) ? creature.melhoriasSuperiores : [];
  for (const id of brutasMel) {
    // O `maxVezes` é do SISTEMA: a Classe de Armadura repete no jogador e a
    // Defesa não repete na criatura, e as duas são o mesmo id.
    const m = melDe(id);
    if (!m) continue;
    const atual = vezesPorId.get(id) ?? 0;
    if (atual >= m.maxVezes) continue;       // apara no teto do texto do livro
    vezesPorId.set(id, atual + 1);
  }
  // Concessão vinda da sessão (Addons 8.3): não gasta vaga e NÃO apara no
  // `maxVezes`, porque o teto é do orçamento de compra e conceder não é
  // comprar. Ver `afty-concessao.js`.
  const melConcedidas = new Map();
  for (const id of Array.isArray(ctx.concedidos?.melhoriasSuperiores) ? ctx.concedidos.melhoriasSuperiores : []) {
    if (!melDe(id)) continue;
    vezesPorId.set(id, (vezesPorId.get(id) ?? 0) + 1);
    melConcedidas.set(id, (melConcedidas.get(id) ?? 0) + 1);
  }
  // Ordem do catálogo, não a de escolha: a UI lista o catálogo inteiro.
  const melhoriasEscolhidas = catalogoMel
    .filter((m) => vezesPorId.has(m.id))
    .map((m) => ({ id: m.id, vezes: vezesPorId.get(m.id) }));
  const melConcedidasTotal = [...melConcedidas].reduce((s, [, n]) => s + n, 0);
  const melGastos = melhoriasEscolhidas.reduce((s, m) => s + m.vezes, 0) - melConcedidasTotal;
  // vagasND = o que o ND sozinho concede. Separado do total para a UI saber
  // distinguir "o ND ainda não abriu nada" de "falta a Habilidade Geral".
  const melVagasND = totalMelhoriasSuperiores(nd);
  /* ⚠ VAGA VINDA DE CANAL, e ela NÃO destrava nada (canal `vagasMelhoria`,
     2026-09-04, nascido com a Loja de Catarse). O portão continua sendo o
     `destravado`, que é a Habilidade Geral mais o ND: sem ele o total é zero e
     a vaga comprada não vira Melhoria nenhuma. Vaga é QUANTIDADE, e destravar é
     outra pergunta. Somar a vaga por fora do portão faria uma compra de loja
     valer mais do que a Habilidade Geral que o livro exige. */
  const melVagasCanal = Math.max(0, Math.trunc(Number(ctx.vagasMelhoria) || 0));
  const melTotal = totalDaTrilha(destravado.melhorias, melVagasND, melVagasCanal);

  /* ---- Habilidades Lendárias (uma vez cada) ---- */
  const vistos = new Set();
  const lendariasEscolhidas = [];
  for (const id of Array.isArray(creature?.habilidadesLendarias) ? creature.habilidadesLendarias : []) {
    if (!lenDe(id) || vistos.has(id)) continue;
    /* ⚠ A LENDÁRIA QUE O JOGADOR PERDE (divergência `perdidoNoJogador`). Ela
       some daqui, e com ela os efeitos, a escolha aninhada e a vaga que ocupava.
       O id continua gravado na ficha: um Addon que a libere a devolve. */
    if (perdidaNoJogador(lenDe(id), creature)) continue;
    vistos.add(id);
    lendariasEscolhidas.push(id);
  }
  // Concessão vinda da sessão, mesma regra das Melhorias acima.
  const lenConcedidas = [];
  for (const id of Array.isArray(ctx.concedidos?.lendarias) ? ctx.concedidos.lendarias : []) {
    if (!lenDe(id) || vistos.has(id)) continue;
    vistos.add(id);
    lenConcedidas.push(id);
    lendariasEscolhidas.push(id);
  }
  const lenGastos = lendariasEscolhidas.length - lenConcedidas.length;
  const lenVagasND = totalHabilidadesLendarias(nd);
  // Mesma regra da Melhoria acima: soma na quantidade, e não no portão.
  const lenVagasCanal = Math.max(0, Math.trunc(Number(ctx.vagasLendaria) || 0));
  const lenTotal = totalDaTrilha(destravado.lendarias, lenVagasND, lenVagasCanal);

  const ctxReq = { nd, niveisPorEspec: ctx.niveisPorEspec, habilidades: ctx.habilidades, lendarias: lendariasEscolhidas,
    edicao: creature?.edicaoDeRegras ?? null };
  const inacessiveis = lendariasEscolhidas.filter(
    (id) => !avaliarAcessoAltoNivel(lenDe(id), ctxReq).ok
  );

  /* ---- Escolhas aninhadas dos dois lados, num mapa só ---- */
  const escolhidasComEscolha = [
    ...melhoriasEscolhidas.map((m) => melDe(m.id)),
    ...lendariasEscolhidas.map((id) => lenDe(id)),
  ];
  const itensComEscolha = [...catalogoMel, ...catalogoLen]
    .filter((item) => item.escolha);
  const opcoesPorItem = Object.fromEntries(itensComEscolha.map((item) => {
    const opcoes = item.escolha.fonteOpcoes === "periciasDaFicha"
      ? catalogoPericiasDaFicha(creature)
        .filter((p) => !item.escolha.somenteTreinadas
          || ["treinado", "mestre"].includes(creature?.pericias?.[p.id])
          || (ctx.periciasTreinadas || []).includes(p.id))
        .map((p) => ({ id: p.id, nome: p.nome }))
      : item.escolha.opcoes.filter((o) => !vetaTREclesiastes(creature, o.resistenciaId));
    return [item.id, opcoes];
  }));
  const escolhas = {
    ...resolveEscolhas(escolhidasComEscolha, creature?.escolhasAltoNivel, opcoesPorItem),
    opcoesPorItem,
  };

  // A Ápice escolhida dentro de Atingir Ápice, para quem precisar do id.
  const apiceId = escolhas.mapa?.len_atingir_apice?.[0] ?? null;

  return {
    ativo,
    melhorias: {
      escolhidas: melhoriasEscolhidas,   // [{ id, vezes }]
      total: melTotal,
      gastos: melGastos,
      restante: melTotal - melGastos,
      excedeu: melGastos > melTotal,
      destravado: destravado.melhorias,
      vagasND: melVagasND,
      // Separado do `vagasND` para o hover dizer o que veio do nível e o que
      // veio de fora dele (Loja de Catarse, Addon, Habilidade).
      vagasCanal: melVagasCanal,
      concedidas: Object.fromEntries(melConcedidas),
    },
    lendarias: {
      escolhidas: lendariasEscolhidas,   // [id]
      total: lenTotal,
      gastos: lenGastos,
      restante: lenTotal - lenGastos,
      excedeu: lenGastos > lenTotal,
      inacessiveis,
      destravado: destravado.lendarias,
      vagasND: lenVagasND,
      vagasCanal: lenVagasCanal,
      concedidas: lenConcedidas,
    },
    escolhas,                            // { porItem, mapa }
    apiceId,
    /* Os catálogos como a tela desta ficha os mostra: as Melhorias com o texto
       do sistema, e as Lendárias sem as que saíram do jogador. O card do criador
       não recebe a ficha, só o derivado, e é por isso que a lista sai daqui. */
    catalogo: {
      melhorias: catalogoMel,
      lendarias: filtraForaDoJogador(catalogoLen, creature, lendariasEscolhidas),
    },
  };
}

/* ============================================================ */
/* Validador de conteúdo                                         */
/* ============================================================ */

/**
 * Mesmo papel de validarCatalogoHabilidades: ids únicos, nomes únicos dentro de
 * cada lista, pré-requisitos apontando para coisa que existe, pools sãos.
 * Rodar a cada leva de conteúdo novo.
 */
export function validarCatalogoAltoNivel() {
  const problemas = [];
  const ids = new Set();

  const checarEscolha = (item) => {
    if (!item.escolha) return;
    if (!item.escolha.fonteOpcoes && !item.escolha.opcoes?.length) problemas.push(`${item.nome}: escolha sem opções`);
    if (!Number.isInteger(item.escolha.quantidade) || item.escolha.quantidade < 1) {
      problemas.push(`${item.nome}: escolha com quantidade inválida (${item.escolha.quantidade})`);
    }
    if (!item.escolha.fonteOpcoes && item.escolha.quantidade > (item.escolha.opcoes?.length ?? 0)) {
      problemas.push(`${item.nome}: escolha pede mais opções do que o pool tem`);
    }
    const opcaoIds = new Set();
    for (const o of item.escolha.opcoes || []) {
      if (opcaoIds.has(o.id)) problemas.push(`${item.nome}: opção duplicada (${o.id})`);
      opcaoIds.add(o.id);
      if (!o.nome?.trim()) problemas.push(`${item.nome}: opção sem nome (${o.id})`);
    }
  };

  const checarRequisitos = (item) => {
    for (const r of item.requisitos || []) {
      if (r?.tipo === "nivelEspec" && !getEspecializacao(r.espId)) {
        problemas.push(`${item.nome}: requisito aponta para especialização inexistente "${r.espId}"`);
      }
      if (r?.tipo === "nivelEspec" && (!Number.isInteger(r.valor) || r.valor < 1)) {
        problemas.push(`${item.nome}: requisito nivelEspec inválido (${r.valor})`);
      }
      if (r?.tipo === "nd" && (!Number.isInteger(r.valor) || r.valor < 1)) {
        problemas.push(`${item.nome}: requisito nd inválido (${r.valor})`);
      }
      // `habilidade` que não existe NÃO é erro fatal aqui (o avaliador já a
      // trata como não verificável), mas vale acusar para não passar batido.
      if (r?.tipo === "habilidade" && !getHabilidade(r.id)) {
        problemas.push(`${item.nome}: requisito aponta para habilidade inexistente "${r.id}"`);
      }
      if (r?.tipo === "lendariaOr" && (!r.ids?.length || r.ids.some((id) => !getHabilidadeLendaria(id)))) {
        problemas.push(item.nome + ": requisito de Lendárias inválido");
      }
      if (r?.tipo === "nota" && !r.texto?.trim()) {
        problemas.push(`${item.nome}: requisito nota sem texto`);
      }
    }
  };

  const checarLista = (lista, rotulo, extra) => {
    const nomes = new Set();
    for (const item of lista) {
      if (ids.has(item.id)) problemas.push(`id duplicado: ${item.id}`);
      ids.add(item.id);

      const chave = item.nome.toLowerCase();
      if (nomes.has(chave)) problemas.push(`nome duplicado em ${rotulo}: ${item.nome}`);
      nomes.add(chave);

      if (!item.descricao?.trim()) problemas.push(`${item.nome}: sem descrição`);
      checarRequisitos(item);
      checarEscolha(item);
      extra?.(item);
    }
  };

  checarLista(MELHORIAS_SUPERIORES, "Melhorias Superiores", (m) => {
    if (!Number.isInteger(m.maxVezes) || m.maxVezes < 1) {
      problemas.push(`${m.nome}: maxVezes inválido (${m.maxVezes})`);
    }
    // O bloco do jogador troca a entrada inteira no /Player: faltar um campo
    // mostraria o nome de um livro com o texto do outro.
    if (m.jogador) {
      if (!m.jogador.nome || !m.jogador.descricao) problemas.push(`${m.nome}: bloco do jogador sem nome ou descrição`);
      if (!Number.isInteger(m.jogador.maxVezes) || m.jogador.maxVezes < 1) {
        problemas.push(`${m.nome}: maxVezes do jogador inválido (${m.jogador.maxVezes})`);
      }
    }
  });
  checarLista(HABILIDADES_LENDARIAS, "Habilidades Lendárias");
  checarLista(HABILIDADES_APICE, "Habilidades Ápice");

  return problemas;
}

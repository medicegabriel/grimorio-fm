/**
 * ============================================================
 * SUPORTE DO ECLESIASTES: o catálogo do rework (P1, 2026-11-28)
 * ============================================================
 * Fonte: `C:/Projetos/Grimorio/Rework Suporte.md`, SHA-256
 * 7e2330786df45e605bdc241ba9a524030b02b9ac0345157be974d14dd104e118. Plano aprovado
 * pelo autor em `C:/Projetos/Grimorio/PLANO-APROVADO-SUPORTE-ECLESIASTES.md`.
 *
 * São 64 verbetes: as 4 bases (níveis 1, 5, 13 e 20) e 60 escolhas (11 no nível 2,
 * 14 no 5, 14 no 9, 13 no 13 e 8 no 17). A Intervenção saiu por decisão do autor e
 * volta pela fila (docs/a-fazer.md). As Paixões ficam fora.
 *
 * ⚠ MÓDULO FOLHA, ZERO IMPORTS. O `afty-habilidades.js` espalha este array dentro do
 * `AFTY_HABILIDADES` antes de congelar o `HABILIDADES_BASE`, e um import aqui
 * entraria no ciclo do catálogo. A lista das 17 perícias do Expandir Repertório é
 * escrita à mão de propósito: é a lista do rework, e uma perícia nova (a Guerra do
 * P6) não pode entrar sozinha nela.
 *
 * ⚠ A EDIÇÃO É O CAMPO `edicao`, e quem decide se uma entrada vale numa ficha é
 * `habilidadeValeNaFicha` (eclesiastes/regras.js), nos dois sentidos: a ficha do
 * Eclesiastes não vê o Suporte do livro, e as outras não veem este.
 *
 * Campos próprios:
 *   • `amaldicoada: true` é a marca ✦ do rework. Restringido não adquire. O nome vai
 *     sem a marca, que a tela desenha a partir do campo.
 *   • `concedeAptidao` em lista com nível mínimo na Especialização (Suporte em Combate).
 *   • `efeitos` inline nos passivos. Os usos moram em `ficha-conteudo-suporte-ecl.js` (P4),
 *     e as extensões do motor que estes passivos pedem entraram no P7 (2026-11-28).
 *
 * Texto VERBATIM do rework, sem o cabeçalho de nível, as linhas de pré-requisito e
 * as notas "Com ressalvas". O negrito do Markdown sai (a descrição é texto puro na
 * tela), e o item de lista do Expandir Repertório vira "•", como no resto do
 * catálogo. As duas exceções de texto são as aprovadas no plano ("Textos novos"):
 * o Suporte em Combate e a Negação Crítica. Há ainda uma correção do autor (2026-11-28): a Inspiração Imponente dizia "habilidades
 * de Suporte" por erro de escrita, e vale na CD geral.
 */

export const EDICAO_SUPORTE_ECL = "eclesiastes";

/** A marca ✦, com o título e a frase do topo do rework, para o hover do criador. */
export const MARCA_AMALDICOADA = Object.freeze({
  simbolo: "✦",
  titulo: "Habilidade Exclusivamente Amaldiçoada",
  texto: "Restringidos não podem adquirir habilidades com esta marca. Seus efeitos podem ser anulados por " +
    "recursos que anulem efeitos amaldiçoados.",
});

/** O Talento que a Punição Amaldiçoada exige. Mora no pacote nativo do Eclesiastes
    (`pacotes-nativos.js`), e o id leva o prefixo do pacote. */
export const TALENTO_FEITICO_RAPIDO_ECL = "guerra-de-feiticeiros:tal_feitico_rapido";

const sup = (dados) => ({
  especializacaoId: "suporte",
  edicao: EDICAO_SUPORTE_ECL,
  tipo: "nivel",
  requisitos: [],
  ...dados,
});

const inspiracao = { tipo: "habilidade", id: "sup_ecl_inspiracao" };
const guerra = { tipo: "pericia", pericia: "guerra", nivel: "treinado", rotulo: "Treinado em Guerra" };
const hab = (id) => ({ tipo: "habilidade", id });

/* "Uniforme médio ou robusto", pela variável `uniforme_revestimento` (P7): 2 é o médio e 3 o robusto. */
const UNIFORME_MEDIO_OU_ROBUSTO = "uniforme_revestimento >= 2";

// As 17 opções do +2, na ordem do rework, com o nome de tela de cada perícia.
const REPERTORIO_PERICIAS = [
  ["acrobacia", "Acrobacia"], ["atletismo", "Atletismo"], ["enganacao", "Enganação"],
  ["feiticaria", "Feitiçaria"], ["furtividade", "Furtividade"], ["historia", "História"],
  ["intimidacao", "Intimidação"], ["intuicao", "Intuição"], ["investigacao", "Investigação"],
  ["medicina", "Medicina"], ["ocultismo", "Ocultismo"], ["oficio", "Ofício"],
  ["percepcao", "Percepção"], ["performance", "Performance"], ["persuasao", "Persuasão"],
  ["prestidigitacao", "Prestidigitação"], ["tecnologia", "Tecnologia"],
];

export const SUPORTE_ECLESIASTES = [
  /* ================= BASE COMUM ================= */
  sup({
    id: "sup_ecl_suporte_em_combate",
    nome: "Suporte em Combate",
    tipo: "base",
    nivel: 1,
    automatica: true,
    /* As duas Aptidões chegam no nível 2 de Suporte, nível REAL na Especialização,
       como a própria concessão das Bases. O derive descarta as duas na ficha sem
       energia e na origem sem a trilha de Energia Reversa. */
    concedeAptidao: [
      { id: "energia_reversa", nivel: 2 },
      { id: "liberacao_de_energia_reversa", nivel: 2 },
    ],
    descricao:
      "Você pode usar Apoiar como ação bônus. Ao alcançar o nível 2 de Suporte, você recebe as " +
      "aptidões Energia Reversa e Liberação de Energia Reversa, exceto se for Restringido.\n\n" +
      "Você pode, como uma ação bônus, curar uma criatura em alcance de toque em um valor igual " +
      "a 2d6 + seu modificador de Presença ou Sabedoria, uma quantidade de vezes igual ao seu " +
      "modificador de Presença ou Sabedoria, por descanso curto ou longo. No nível 4, essa cura se " +
      "torna 2d12, no nível 8, se torna 3d12, no nível 12 se torna 6d8, no nível 16 se torna 6d10.",
    /* A cura de toque volta (decisão 8 do plano). As mesmas quatro linhas do
       `sup_suporte_em_combate` do livro (afty-efeitos-conteudo.js), na mesma linha de
       cura: o `requer` dela em afty-cura.js aceita os dois ids. */
    efeitos: [
      { canal: "curaDados", alvo: "cura_suporte_em_combate",
        expr: "2 + (esc_suporte >= 8) + 3 * (esc_suporte >= 12)" },
      { canal: "curaFaces", alvo: "cura_suporte_em_combate",
        expr: "6 + 6 * (esc_suporte >= 4) - 4 * (esc_suporte >= 12) + 2 * (esc_suporte >= 16)" },
      { canal: "curaFixa", alvo: "cura_suporte_em_combate", expr: "mod_suporte" },
      { canal: "curaUsos", alvo: "cura_suporte_em_combate", expr: "mod_suporte" },
    ],
  }),

  /* ================= INSPIRADOR ================= */
  sup({
    id: "sup_ecl_inspiracao",
    nome: "Inspiração",
    tipo: "base",
    nivel: 5,
    automatica: true,
    descricao:
      "Como uma ação comum, você pode gastar 2 PE para ativar Inspiração até o fim da cena. O " +
      "alcance base da Inspiração é de 9 metros. Enquanto Inspiração estiver ativa, seus aliados no " +
      "alcance da sua Inspiração recebem +1 em todos os testes de perícia, jogadas de acerto e testes " +
      "de resistência (TR). Para receber os benefícios que sua própria Inspiração concede a quem está " +
      "sob seu efeito, você precisa de um poder que permita isso. Para cada ponto de BT acima de +2, " +
      "você pode gastar 2 PE adicionais ao usar esta habilidade para aumentar esse bônus em +1.",
  }),
  sup({
    id: "sup_ecl_inspiracao_de_batalha",
    nome: "Inspiração de Batalha",
    tipo: "base",
    nivel: 13,
    automatica: true,
    descricao:
      "Sua Inspiração passa a afetar você também. Além disso, na primeira rodada de cada combate, " +
      "você pode ativá-la como ação de movimento em vez de ação comum.",
    requisitos: [inspiracao],
  }),
  /* ⚠ SEM A MARCA ✦ (autor, 2026-11-28, "Pode remover o simbolo de Inspiração
     Poderosa"). O rework a marca, mas ela é Base automática e chega também ao
     Restringido. */
  sup({
    id: "sup_ecl_inspiracao_poderosa",
    nome: "Inspiração Poderosa",
    tipo: "base",
    nivel: 20,
    automatica: true,
    descricao:
      "O alcance da sua Inspiração aumenta para 30 metros. Quem estiver sob seu efeito soma " +
      "metade do valor da Inspiração à CD.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_apresentacao_impactante",
    nome: "Apresentação Impactante",
    nivel: 5,
    descricao:
      "Quando usa Inspiração, você impacta também os inimigos dentro do alcance. Na próxima vez que " +
      "um inimigo fizer um teste de ataque ou de resistência nessa cena, ele rola dois dados e usa o " +
      "pior resultado (apenas uma vez por cena).",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_marcial",
    nome: "Inspiração Marcial",
    nivel: 5,
    descricao: "O bônus concedido por Inspiração também se aplica às rolagens de dano.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_revigorante",
    nome: "Inspiração Revigorante",
    nivel: 5,
    descricao:
      "Ao ativar Inspiração, quem recebe o bônus também ganha PV temporários em quantidade igual a " +
      "cinco vezes o valor desse bônus.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_imponente",
    nome: "Inspiração Imponente",
    nivel: 9,
    descricao:
      "Enquanto estiver com Inspiração ativada, a CD para resistir às suas habilidades " +
      "aumenta em um valor igual à metade do seu BT.",
    requisitos: [inspiracao],
    // `inspiracao_ativa` é estado de bancada: só vale Em Combate, como os outros estados.
    efeitos: [{ canal: "cd", expr: "piso(bt / 2)", quando: "inspiracao_ativa" }],
  }),
  sup({
    id: "sup_ecl_inspiracao_resoluta",
    nome: "Inspiração Resoluta",
    nivel: 9,
    descricao: "O bônus concedido por Inspiração também se aplica à Defesa.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_antifeiticaria",
    nome: "Inspiração Antifeitiçaria",
    nivel: 13,
    descricao:
      "Quem estiver sob efeito da sua Inspiração pode repetir qualquer teste de resistência " +
      "recém-realizado contra efeitos amaldiçoados.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_curativa",
    nome: "Inspiração Curativa",
    nivel: 13,
    amaldicoada: true,
    descricao:
      "No início de cada um dos seus turnos, escolha quais criaturas sob efeito da sua Inspiração " +
      "recuperam PV. Cada criatura escolhida recupera uma quantidade de PV igual a 5 + seu " +
      "modificador de Presença.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_espirituosa",
    nome: "Inspiração Espirituosa",
    nivel: 13,
    descricao:
      "Na primeira vez que você ativa Inspiração em cada combate, quem recebe o bônus também ganha PE " +
      "temporários em quantidade igual ao valor desse bônus.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspiracao_invencivel",
    nome: "Inspiração Invencível",
    nivel: 17,
    descricao:
      "Enquanto estiver sob efeito da sua Inspiração, cada criatura ignora o dano do primeiro golpe " +
      "que a acertar na cena. O acerto consome a proteção mesmo se o dano final for zero.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_ressoar",
    nome: "Ressoar",
    nivel: 17,
    amaldicoada: true,
    descricao:
      "Quando lança um Feitiço que tenha apenas você como alvo, você pode gastar 3 PE e fazer um " +
      "teste de Performance (CD 15 + custo em PE do Feitiço). Se você passar, outra criatura no " +
      "alcance da sua Inspiração sob efeito de sua Inspiração é afetada pelo efeito básico do Feitiço " +
      "como se você o tivesse lançado nela.",
    requisitos: [inspiracao],
  }),
  sup({
    id: "sup_ecl_inspirar_confianca",
    nome: "Inspirar Confiança",
    nivel: 2,
    descricao:
      "Sua presença faz as pessoas darem o melhor de si. Quando um aliado no alcance da sua " +
      "Inspiração faz um teste, você pode gastar 3 PE para fazer com que ele possa rolar esse teste " +
      "novamente. Um mesmo teste só pode ser repetido uma vez por meio desta habilidade.",
  }),
  // Texto novo aprovado no plano: reação e 6 PE (decisão 10).
  sup({
    id: "sup_ecl_negacao_critica",
    nome: "Negação Crítica",
    nivel: 13,
    descricao:
      "Como uma reação, por 6 PE, nega uma falha crítica que consiga ver no alcance da sua Inspiração. Tem 1 + " +
      "metade do BT em usos por cena.",
  }),
  sup({
    id: "sup_ecl_interferencia",
    nome: "Interferência",
    nivel: 13,
    descricao:
      "Por reação e 3 PE, obriga um inimigo no alcance da sua Inspiração a refazer um teste e usar o menor " +
      "resultado. Depois, pode dar vantagem a um aliado no alcance da sua Inspiração na próxima rolagem dele.",
  }),
  sup({
    id: "sup_ecl_inspirar_gloria",
    nome: "Inspirar Glória",
    nivel: 17,
    descricao:
      "A presença de um Suporte motiva as pessoas a realizarem grandes façanhas. Uma vez por rodada, " +
      "você pode gastar 6 PE para fazer um aliado no alcance da sua Inspiração ganhar uma ação comum " +
      "adicional no próximo turno dele. Você só pode usar esta habilidade uma vez por cena em cada " +
      "aliado.",
    requisitos: [hab("sup_ecl_inspirar_confianca")],
  }),
  sup({
    id: "sup_ecl_orgulho",
    nome: "Orgulho",
    nivel: 5,
    descricao:
      "Quando faz um teste de perícia, você pode gastar 2 PE para receber +1 no teste. A cada 2 PE " +
      "adicionais que gastar, o bônus aumenta em +1. O total de PE gastos no teste por esta " +
      "habilidade é limitado ao seu modificador de Presença.",
  }),
  sup({
    id: "sup_ecl_expandir_repertorio",
    nome: "Expandir Repertório",
    nivel: 2,
    descricao:
      "Concede treinamento em um número de perícias igual à metade do BT e +2 em testes de uma " +
      "perícia escolhida.\n\n" +
      "• Opções para o +2. Acrobacia, Atletismo, Enganação, Feitiçaria, Furtividade, História, " +
      "Intimidação, Intuição, Investigação, Medicina, Ocultismo, Ofício, Percepção, Performance, " +
      "Persuasão, Prestidigitação e Tecnologia.",
    // O treino é orçamento da aba Perícias, a mesma expressão do livro.
    efeitos: [{ canal: "vagasPericia", expr: "piso(maestria / 2)" }],
    escolha: {
      id: "ecl_expandir_repertorio",
      label: "Perícia",
      niveis: [2],
      opcoes: REPERTORIO_PERICIAS.map(([id, nome]) => ({
        id: `sup_ecl_repertorio_${id}`,
        nome,
        descricao: `Você recebe +2 em testes de ${nome}.`,
        efeitos: [{ canal: "bonusPericia", alvo: id, expr: "2" }],
      })),
    },
  }),

  /* ================= COMANDANTE TÁTICO ================= */
  sup({
    id: "sup_ecl_xadrez_de_batalha",
    nome: "Xadrez de Batalha",
    nivel: 2,
    descricao:
      "Você pode gastar uma ação de movimento e 3 PE para analisar um oponente no alcance da sua " +
      "Inspiração. Ele fica sob efeito do seu Xadrez de Batalha até o fim da cena. Se você analisar " +
      "outro oponente, o efeito passa para o novo alvo.\n\n" +
      "Uma vez por rodada, quando o oponente analisado terminar seu turno, você pode usar sua reação " +
      "para permitir que todos os aliados no alcance da sua Inspiração se movam até o valor total do " +
      "próprio deslocamento.",
    requisitos: [guerra],
  }),
  sup({
    id: "sup_ecl_criar_oportunidade",
    nome: "Criar Oportunidade",
    nivel: 5,
    descricao:
      "Quando você ou um aliado no alcance da sua Inspiração atacar uma criatura sob efeito do seu " +
      "Xadrez de Batalha, você pode gastar 1 PE para que esse ataque cause +1d10 pontos de dano.",
    requisitos: [hab("sup_ecl_xadrez_de_batalha")],
  }),
  sup({
    id: "sup_ecl_ordens_de_engajamento",
    nome: "Ordens de Engajamento",
    nivel: 13,
    descricao:
      "Uma vez por rodada, quando acerta um ataque em uma criatura sob efeito do seu Xadrez de " +
      "Batalha, você pode gastar 3 PE para que um aliado no alcance da sua Inspiração possa fazer um " +
      "ataque contra essa criatura.",
    requisitos: [hab("sup_ecl_criar_oportunidade"), hab("sup_ecl_xadrez_de_batalha")],
  }),
  sup({
    id: "sup_ecl_operacoes_combinadas",
    nome: "Operações Combinadas",
    nivel: 17,
    descricao:
      "Quando usa Ordens de Engajamento, você pode gastar +3 PE. Se fizer isso, pode atacar junto do " +
      "aliado e, se um de vocês usar habilidades com custo em PE que forneçam bônus a esse ataque ou a " +
      "seu dano, o outro também é afetado (apenas se isso for aplicável ao ataque).",
    requisitos: [hab("sup_ecl_ordens_de_engajamento")],
  }),
  sup({
    id: "sup_ecl_quebrar_o_ritmo",
    nome: "Quebrar o Ritmo",
    nivel: 9,
    descricao:
      "Quando o inimigo analisado pelo seu Xadrez de Batalha tentar usar uma reação, você pode usar " +
      "sua reação e gastar 3 PE. Ele deve fazer um teste de Vontade contra sua CD. Se falhar, gasta a " +
      "reação e o efeito dela não acontece.",
    requisitos: [hab("sup_ecl_xadrez_de_batalha")],
  }),
  sup({
    id: "sup_ecl_estrategista",
    nome: "Estrategista",
    nivel: 2,
    descricao:
      "Você pode direcionar aliados no alcance da sua Inspiração. Gaste uma ação comum e 2 PE por " +
      "aliado que quiser direcionar (limitado pelo seu modificador de Inteligência). No próximo turno " +
      "do aliado, ele ganha uma ação de movimento.",
    // "Int 1" é modificador mínimo (leitura aprovada no plano).
    requisitos: [{ tipo: "modificador", attr: "inteligencia", valor: 1 }, guerra],
  }),
  sup({
    id: "sup_ecl_general",
    nome: "General",
    nivel: 9,
    descricao:
      "Quando você usa o poder Estrategista, aliados direcionados recebem 1d4 PE temporários. Esses " +
      "PE duram até o fim do turno do aliado e não podem ser usados em efeitos que concedam PE.",
    requisitos: [hab("sup_ecl_estrategista")],
  }),
  sup({
    id: "sup_ecl_gritar_ordens",
    nome: "Gritar Ordens",
    nivel: 5,
    descricao:
      "Você pode gastar PE para dar ordens aos seus aliados no alcance da sua Inspiração. Cada aliado " +
      "recebe um bônus de +1 para cada 2 PE gastos no primeiro teste de perícia que fizer até o " +
      "início do seu próximo turno. O total de PE gastos ao usar esta habilidade é limitado ao seu " +
      "modificador de Inteligência.",
  }),
  sup({
    id: "sup_ecl_ordens_agressivas",
    nome: "Ordens Agressivas",
    nivel: 5,
    descricao:
      "Quando você usa Gritar Ordens, a habilidade também aplica seu bônus a todas as rolagens de dano " +
      "dos aliados até o início do seu próximo turno.",
    requisitos: [hab("sup_ecl_gritar_ordens")],
  }),
  sup({
    id: "sup_ecl_lider_impiedoso",
    nome: "Líder Impiedoso",
    nivel: 9,
    descricao:
      "Sempre que um aliado sob efeito da sua habilidade Gritar Ordens fizer um acerto crítico ou " +
      "reduzir um inimigo para 0 PV ou menos, você recupera 1 PE.",
    requisitos: [hab("sup_ecl_gritar_ordens")],
  }),
  sup({
    id: "sup_ecl_ordens_encorajadoras",
    nome: "Ordens Encorajadoras",
    nivel: 13,
    descricao:
      "Quando você usa Gritar Ordens, quem recebe o bônus também ganha 10 PV temporários cumulativos " +
      "por ponto desse bônus. Esses PV temporários desaparecem no fim da cena. Por exemplo, um bônus " +
      "de +5 concede 50 PV temporários.",
    requisitos: [hab("sup_ecl_gritar_ordens")],
  }),
  sup({
    id: "sup_ecl_liderar_pelo_exemplo",
    nome: "Liderar pelo Exemplo",
    nivel: 9,
    descricao:
      "Você pode gastar 3 PE para servir de inspiração. Até o início de seu próximo turno, sempre que " +
      "você passar em um teste de perícia, aliados no alcance da sua Inspiração que fizerem um teste " +
      "da mesma perícia podem usar o resultado do seu teste em vez de fazer o seu próprio.",
  }),
  sup({
    id: "sup_ecl_estrategista_inspirador",
    nome: "Estrategista Inspirador",
    nivel: 2,
    descricao:
      "Em seu primeiro turno de um combate, você pode gastar uma ação comum e fazer um teste de " +
      "Guerra. Se fizer isso, para cada 10 pontos no resultado do teste, você e seus aliados no " +
      "alcance da sua Inspiração recebem 1 PE temporário. Esses PE temporários desaparecem no fim da " +
      "cena.",
    requisitos: [guerra],
  }),
  sup({
    id: "sup_ecl_estandarte",
    nome: "Estandarte",
    nivel: 9,
    descricao:
      "Sua flâmula torna-se um símbolo de inspiração. No início de cada cena, você e todos os aliados " +
      "que possam ver seu estandarte recebem um número de PE temporários igual ao seu modificador de " +
      "Presença (mínimo 1). Esses pontos temporários desaparecem no final da cena.",
  }),
  /* Sem requisito: o autor tirou o treino em Iniciativa (decisão 6). O modificador
     somado é escolha aninhada, uma vez só. */
  sup({
    id: "sup_ecl_lider_energico",
    nome: "Líder Enérgico",
    nivel: 13,
    descricao:
      "Você soma à sua Iniciativa metade do modificador de Inteligência ou de Presença, à sua escolha. Além " +
      "disso, se for o primeiro na iniciativa, em seu primeiro turno você pode usar uma habilidade de " +
      "Suporte com execução de ação de movimento ou comum como ação livre.",
    escolha: {
      id: "ecl_lider_energico",
      label: "Modificador",
      niveis: [13],
      opcoes: [
        { id: "sup_ecl_lider_energico_inteligencia", nome: "Inteligência",
          descricao: "Você soma metade do modificador de Inteligência à Iniciativa.",
          efeitos: [{ canal: "iniciativa", expr: "piso(mod_inteligencia / 2)" }] },
        { id: "sup_ecl_lider_energico_presenca", nome: "Presença",
          descricao: "Você soma metade do modificador de Presença à Iniciativa.",
          efeitos: [{ canal: "iniciativa", expr: "piso(mod_presenca / 2)" }] },
      ],
    },
  }),
  sup({
    id: "sup_ecl_instigar_violencia",
    nome: "Instigar Violência",
    nivel: 17,
    descricao:
      "Uma vez por rodada por aliado, quando um aliado no alcance da sua Inspiração faz um acerto " +
      "crítico em um inimigo, você pode gastar 3 PE para que esse aliado faça mais um ataque contra o " +
      "mesmo inimigo.",
    requisitos: [guerra],
  }),
  sup({
    id: "sup_ecl_voz_limpida",
    nome: "Voz Límpida",
    nivel: 5,
    descricao:
      "Quando você usa uma habilidade de Suporte que afete um ou mais aliados, o custo dessa " +
      "habilidade diminui em –1 PE (isso não reduz efeitos baseados no custo em PE pago).",
  }),
  sup({
    id: "sup_ecl_otimizacao_de_espaco",
    nome: "Otimização de Espaço",
    nivel: 5,
    descricao: "Acrescenta ao inventário um número de espaços igual ao BT.",
    efeitos: [{ canal: "espacosCarga", expr: "maestria" }],
  }),
  sup({
    id: "sup_ecl_resposta_coordenada",
    nome: "Resposta Coordenada",
    nivel: 13,
    descricao:
      "Uma vez por cena, quando um aliado no alcance da sua Inspiração já tiver gasto sua reação e " +
      "surgir um gatilho válido para outra, você pode usar sua própria reação e gastar 3 PE para " +
      "permitir que ele a realize. O aliado paga os custos da habilidade que usar e segue os limites " +
      "de uso dela.",
  }),

  /* ================= GUARDIÃO E CURANDEIRO ================= */
  sup({
    id: "sup_ecl_armadura_da_honra",
    nome: "Armadura da Honra",
    nivel: 5,
    descricao:
      "No início de cada cena, você recebe uma quantidade de pontos de vida temporários igual a seu " +
      "nível + seu modificador de Presença. Os PV temporários duram até o final da cena.",
  }),
  sup({
    id: "sup_ecl_honra_compartilhada",
    nome: "Honra Compartilhada",
    nivel: 13,
    descricao:
      "Quando usa o poder Armadura da Honra, você pode fornecer seu benefício a todos os aliados no " +
      "alcance da sua Inspiração.",
    requisitos: [hab("sup_ecl_armadura_da_honra")],
  }),
  sup({
    id: "sup_ecl_armadura_brilhante",
    nome: "Armadura Brilhante",
    nivel: 5,
    descricao:
      "Você pode usar seu modificador de Presença na Defesa quando usa uniforme médio ou robusto. Se " +
      "fizer isso, não pode somar sua Destreza, mesmo que outras habilidades ou efeitos permitam isso.",
    // O `defesaAtributo` TROCA a Destreza, e só quando a Presença é maior ("Você pode usar").
    efeitos: [{ canal: "defesaAtributo", alvo: "presenca", expr: "1", quando: UNIFORME_MEDIO_OU_ROBUSTO }],
  }),
  sup({
    id: "sup_ecl_especializacao_em_armadura",
    nome: "Especialização em Armadura",
    nivel: 9,
    descricao: "Se estiver usando uniforme médio ou robusto, você recebe redução de dano igual ao seu BT.",
    efeitos: [{ canal: "rdGeral", expr: "bt", quando: UNIFORME_MEDIO_OU_ROBUSTO }],
  }),
  sup({
    id: "sup_ecl_fisico_controlado",
    nome: "Físico Controlado",
    nivel: 9,
    descricao:
      "Troca o modificador de Constituição nos PV pelo de Presença ou Sabedoria, com teto de +4. " +
      "Recalcula a vida ao adquirir a habilidade.",
    // Fortitude é Teste de Resistência: o avaliador de treino de TR que já existe.
    requisitos: [{ tipo: "resistencia", resistencia: "fortitude", nivel: "treinado" }],
    // A mesma diferença do `sup_fisico_controlado` do livro: a base já soma a Constituição.
    efeitos: [{ canal: "hp", expr: "nd * (min(mod_suporte, 4) - mod_constituicao)" }],
  }),
  sup({
    id: "sup_ecl_mente_disciplinada",
    nome: "Mente Disciplinada",
    nivel: 2,
    descricao:
      "Sempre que você é afetado por uma habilidade de um aliado que fornece um bônus numérico em " +
      "testes de perícia, rolagens de dano ou na Defesa, para você esse bônus aumenta em +1.",
    // O lado de quem recebe: quem soma é o `ficha-recebidos.js`, em cada bônus vindo de um aliado.
    efeitos: ["bonusAliadoPericia", "bonusAliadoDano", "bonusAliadoDefesa"].map((canal) => ({ canal, expr: "1" })),
  }),
  sup({
    id: "sup_ecl_dividir_impacto",
    nome: "Dividir Impacto",
    nivel: 13,
    descricao:
      "Quando um aliado adjacente sofrer dano de um ataque, você pode usar sua reação e gastar 3 PE. O " +
      "aliado perde metade dos PV que perderia, e você perde os demais.",
  }),
  sup({
    id: "sup_ecl_mobilidade_avancada",
    nome: "Mobilidade Avançada",
    nivel: 2,
    descricao:
      "Aumenta o deslocamento em 3 metros. Quando um aliado entra nas portas da morte, você pode usar " +
      "uma reação para se deslocar até metade do seu movimento na direção dele.",
    efeitos: [{ canal: "movimento", expr: "3" }],
  }),
  sup({
    id: "sup_ecl_resoluto",
    nome: "Resoluto",
    nivel: 2,
    descricao:
      "Você pode gastar 2 PE para refazer um teste de resistência contra uma condição (como abalado, " +
      "paralisado etc.) que esteja o afetando. O segundo teste recebe um bônus igual à metade do seu " +
      "BT. Se você passar, cancela o efeito. Você só pode usar esta habilidade uma vez por efeito.",
  }),
  sup({
    id: "sup_ecl_comunhao_vital",
    nome: "Comunhão Vital",
    nivel: 2,
    amaldicoada: true,
    descricao:
      "Quando lança um Feitiço que cure uma criatura, você pode pagar +3 PE para que outra criatura no " +
      "alcance da sua Inspiração (incluindo você mesmo) recupere uma quantidade de pontos de vida " +
      "igual à metade dos PV da cura original.",
  }),
  sup({
    id: "sup_ecl_cura_aperfeicoada",
    nome: "Cura Aperfeiçoada",
    nivel: 9,
    descricao:
      "Permite repetir dados de cura que tenham dado 1 ou 2 e manter o melhor resultado.",
    efeitos: [{ canal: "rerrolaCura", expr: "2" }],
  }),
  sup({
    id: "sup_ecl_cuidado_de_reserva",
    nome: "Cuidado de Reserva",
    nivel: 9,
    descricao:
      "Quando curar uma criatura, você pode gastar +3 PE para guardar metade dos PV que ela " +
      "efetivamente recuperou. Até o fim da cena, na próxima vez que sofrer dano, ela pode usar sua " +
      "reação para recuperar os PV guardados. Cada criatura pode ter uma reserva por vez.",
  }),
  sup({
    id: "sup_ecl_feiticeiro_branco",
    nome: "Feiticeiro Branco",
    nivel: 9,
    amaldicoada: true,
    descricao:
      "Seus Feitiços de cura custam 1 PE a menos, respeitando o custo mínimo do Feitiço. Eles " +
      "recuperam +1 PV para cada dado de cura rolado.",
    // O custo mínimo do Feitiço é o piso de 1 PE que a redução já respeita.
    efeitos: [
      { canal: "custoPE", alvo: "feiticoCura", expr: "1" },
      { canal: "curaFeiticoPorDado", expr: "1" },
    ],
  }),
  sup({
    id: "sup_ecl_sobrecura",
    nome: "Sobrecura",
    nivel: 9,
    descricao:
      "Ao completar os PV de um aliado, converte o dobro do excedente em PV temporários, até duas " +
      "vezes o nível de Suporte. Se o alvo já estiver com PV completos, um uso de cura pode conceder " +
      "PV temporários iguais a cinco vezes o modificador de Presença ou Sabedoria.",
  }),
  sup({
    id: "sup_ecl_purificacao_da_alma",
    nome: "Purificação da Alma",
    nivel: 17,
    amaldicoada: true,
    descricao:
      "Restaura 50% da Integridade da Alma de uma criatura, com usos iguais ao modificador de " +
      "Presença. Também acrescenta o BT ao número de usos de cura.",
    // "acrescenta o BT ao número de usos de cura": a cura de toque do Suporte em Combate.
    efeitos: [{ canal: "curaUsos", alvo: "cura_suporte_em_combate", expr: "maestria" }],
  }),
  sup({
    id: "sup_ecl_conviccao_heroica",
    nome: "Convicção Heroica",
    nivel: 17,
    descricao:
      "Uma vez por cena, quando seus PV forem reduzidos a 0 ou menos, você pode gastar 6 PE para " +
      "recuperar 50 PV imediatamente.",
  }),
  sup({
    id: "sup_ecl_reacao_necessaria",
    nome: "Reação Necessária",
    nivel: 13,
    descricao:
      "Uma vez por rodada, se você já estiver sem reação, pode pagar 6 PE para realizar uma adicional.",
  }),

  /* ================= CONJURADOR DE COMBATE ================= */
  sup({
    id: "sup_ecl_conhecimento_de_feiticaria",
    nome: "Conhecimento de Feitiçaria",
    nivel: 2,
    amaldicoada: true,
    // "Você pode escolher este poder mais de uma vez": sem teto escrito.
    maxVezes: "livre",
    descricao:
      "Você aprende dois Feitiços de qualquer nível que já possa conjurar. Você pode escolher este " +
      "poder mais de uma vez.",
    efeitos: [{ canal: "vagasFeitico", expr: "2" }],
  }),
  sup({
    id: "sup_ecl_esgrima_amaldicoada",
    nome: "Esgrima Amaldiçoada",
    nivel: 2,
    descricao:
      "Sua arte mescla esgrima e feitiçaria, transformando dança em golpe. Você pode usar seu atributo " +
      "de técnica no lugar do atributo-base nas suas jogadas de ataque corpo a corpo e a distância com " +
      "armas leves ou de uma mão.",
    /* Seis linhas porque o canal nomeia um atributo fixo: só a do atributo da Técnica vale (a mesma receita dos Gêmeos
       Feiticeiros). O `escopoLinha` prende a troca às armas que o texto cita, no acerto e no dano (autor, 2026-11-28,
       "Acerto e dano"). O Ataque Básico não é arma. */
    efeitos: ["forca", "destreza", "constituicao", "inteligencia", "sabedoria", "presenca"].map((k) => ({
      canal: "ataqueAtributo", alvo: k, expr: `tecnica_${k}`, escopoLinha: "empunho:uma_mao|prop:leve",
    })),
  }),
  sup({
    id: "sup_ecl_danca_das_laminas",
    nome: "Dança das Lâminas",
    nivel: 5,
    descricao:
      "Uma vez por rodada, quando você lança um Feitiço com execução de uma ação comum ou superior, " +
      "pode gastar 3 PE para fazer um ataque corpo a corpo como ação livre.",
    requisitos: [hab("sup_ecl_esgrima_amaldicoada")],
  }),
  // O requisito "Feitiçaria Rápida" virou o Talento Feitiço Rápido (decisão 7).
  sup({
    id: "sup_ecl_punicao_amaldicoada",
    nome: "Punição Amaldiçoada",
    nivel: 5,
    descricao:
      "Uma vez por rodada, quando lança um Feitiço em si mesmo como ação bônus, você pode gastar +3 PE " +
      "para fazer um ataque como ação livre.",
    requisitos: [{ tipo: "talento", id: TALENTO_FEITICO_RAPIDO_ECL, nome: "Feitiço Rápido" }],
  }),
  sup({
    id: "sup_ecl_golpe_amaldicoado",
    nome: "Golpe Amaldiçoado",
    nivel: 9,
    amaldicoada: true,
    descricao:
      "Enquanto estiver com Inspiração ativada, sempre que você acertar um ataque em um inimigo, recebe " +
      "2 PE temporários cumulativos. Você pode ganhar um máximo de PE temporários por cena igual ao seu " +
      "nível. Esses pontos temporários desaparecem no final da cena.",
    requisitos: [hab("sup_ecl_esgrima_amaldicoada"), inspiracao],
  }),
  sup({
    id: "sup_ecl_sacrificio",
    nome: "Sacrifício",
    nivel: 5,
    descricao:
      "Uma vez por rodada, quando faz um ataque corpo a corpo, você pode sacrificar 5 PV por ponto do " +
      "seu BT para aumentar o dano desse ataque em +1d10 por ponto do seu BT. Por exemplo, com BT 8, " +
      "você pode sacrificar 40 PV para adicionar +8d10 ao dano.",
  }),
  sup({
    id: "sup_ecl_feiticaria_performatica",
    nome: "Feitiçaria Performática",
    nivel: 13,
    amaldicoada: true,
    descricao:
      "Quando lança um Feitiço diante de uma ou mais criaturas inteligentes (Mod Int –3 ou mais), você " +
      "pode fazer um teste de Performance (CD 10 + custo em PE do Feitiço) para lançá-lo de forma " +
      "impressionante. Se você passar, a CD do Feitiço aumenta em +1. Para cada 5 pontos acima da CD " +
      "do teste de Performance, esse bônus aumenta em mais +1. Se falhar, o Feitiço não funciona.",
    requisitos: [
      { tipo: "modificador", attr: "presenca", valor: 1 },
      { tipo: "pericia", pericia: "performance", nivel: "treinado" },
    ],
  }),
  sup({
    id: "sup_ecl_prestidigitacao",
    nome: "Prestidigitação",
    nivel: 17,
    amaldicoada: true,
    descricao:
      "Quando faz uma ação comum, você pode gastar 3 PE adicionais para aproveitar seus gestos e lançar " +
      "um Feitiço com execução de ação completa ou menor. Faça um teste de Performance (CD 15 + custo " +
      "em PE do Feitiço). Se passar, você lança o Feitiço como uma ação livre. Se falhar, o Feitiço não " +
      "funciona, mas você gasta os PE da habilidade e do Feitiço mesmo assim. Outros personagens só " +
      "percebem que você lançou um Feitiço com um teste de Feitiçaria (CD 20).",
  }),
];

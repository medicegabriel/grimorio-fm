/**
 * ============================================================
 * SIMULAÇÃO DE COMBATE — a bancada de balanceamento
 * ============================================================
 * Motivo (autor, 2026-07-28): criar ficha de nível alto exige passar muito
 * tempo conferindo valores para dosar a mão no balanceamento, e o ideal é
 * fazer isso no próprio criador. Então isto **não é um rastreador de combate**:
 * é um painel de estados que se liga para ver os picos.
 *
 * Como encaixa no que já existe: cada estado vira uma VARIÁVEL DO DSL, e as
 * habilidades que dependem dele já podem usar as duas peças que o Motor tem
 * desde o começo:
 *
 *   • `quando` — a condição que liga e desliga o efeito.
 *   • `duracao: "temporaria"` — marca que não conta para pré-requisito.
 *
 * Nenhum canal novo foi preciso para a condição em si: ela sempre existiu.
 *
 * ⚠ O estado é ENTRADA, não resultado, então fica salvo na ficha como qualquer
 * outra escolha. Isso é de propósito: o cenário montado para balancear tem de
 * sobreviver a fechar e reabrir.
 *
 * ⚠ `ativo: false` zera TUDO. Fora de combate não há empolgação nem
 * brutalidade, e o Preview volta a mostrar a criatura em repouso.
 * ============================================================
 */

import { EMPOLGACAO_DADOS, EMPOLGACAO_NIVEL_MAX, expandeHerdadas } from "./afty-habilidades";
// Da FOLHA, e não do afty-habilidades: o `POSTURA_OPCOES` abaixo lê o array no escopo de módulo (t-ordem-modulos.mjs).
import { POSTURAS_DE_COMBATE } from "./afty-posturas-catalogo";
import { normalizarVariavel } from "./afty-dsl";
import { ESTADO_APICE, RODADAS_APICE } from "./afty-talisma-apice";

/**
 * As Posturas viram opções da bancada com id curto (`sol`, `lua`...), porque o
 * id vira nome de variável do DSL: `em_postura_sol` lê melhor do que
 * `em_postura_cmb_postura_do_sol`. O `requerEscolha` amarra cada uma à opção do
 * catálogo, então só aparece a postura que a criatura aprendeu.
 */
const POSTURA_OPCOES = POSTURAS_DE_COMBATE.map((p) => ({
  id: p.id.replace(/^cmb_postura_d[aeo]s?_/, "").replace(/^cmb_postura_/, ""),
  label: p.nome.replace(/^Postura d[aeo]s? /, ""),
  requerEscolha: p.id,
}));

/**
 * PE acumulado do Ataque Concentrado por quantidade de concentrações, na ordem
 * em que elas acontecem no turno: Ataque Extra (1), Surto de Ação (2) e o
 * Ataque Extra do segundo Atacar (1). Ver o estado `ataqueConcentrado`.
 */
export const CUSTO_ATAQUE_CONCENTRADO = [0, 1, 3, 4];

/**
 * Quantas concentrações cabem no turno: 3 com Surto de Ação, 1 sem. UM leitor
 * para as duas pontas, o `max` da tela e o teto que o `resolveCombate` apara.
 */
export const tetoAtaqueConcentrado = (habilidadesEfetivas = []) =>
  (habilidadesEfetivas.includes("cmb_surto_de_acao") ? 3 : 1);

const nivelDeEfeito = (derived, especializacaoId) =>
  derived?.habilidades?.niveisPorEfeito?.[especializacaoId]
  ?? derived?.habilidades?.niveisPorEspec?.[especializacaoId]
  ?? 0;

/**
 * O nível de ESCALONAMENTO da classe: o nível nela mais a metade das outras,
 * que é como o livro manda a multiclasse contar "para efeitos de habilidades".
 * A Alma Livre vale por cima, como no `esc_<classe>` do DSL, que é o que o
 * derive usa no teto da mesma faixa.
 *
 * Existe à parte do `nivelDeEfeito` (que lê o nível real) porque os tetos foram
 * revisados um a um contra essa regra (2026-09-23): a Precisão Definitiva e a
 * Brutalidade usam este. Os dois do Restringido seguem no real, que para ele é o
 * mesmo número, porque o Restringido não faz multiclasse.
 */
const nivelDeEscalonamento = (derived, especializacaoId) => {
  const alma = derived?.habilidades?.almaLivre;
  if (alma?.habilidadeId && alma.especializacaoId === especializacaoId) return alma.nivel ?? 0;
  const e = (derived?.especializacoes?.escolhidas ?? []).find((x) => x.id === especializacaoId);
  return e?.nivelEscalonamento ?? e?.nivel ?? nivelDeEfeito(derived, especializacaoId);
};

/**
 * Os estados, com o alcance de cada um. A UI esconde o que a criatura não tem
 * como usar, por dois caminhos:
 *
 *   `requerHabilidade` — a Habilidade de Especialização está escolhida. Aceita
 *                        LISTA quando a mesma habilidade existe em mais de uma
 *                        especialização (Ataque Inconsequente), e aí basta uma.
 *   `requerTalento`    — o Talento está escolhido. Talento não é habilidade
 *                        de especialização e mora em outro catálogo.
 *   `requerAptidao`    — a Aptidão Amaldiçoada está escolhida (2026-07-30).
 *                        Terceiro catálogo, mesma ideia dos dois de cima.
 *   `requerEscolha`    — a OPÇÃO aninhada está escolhida (Manobra de
 *                        Empolgação, Estilo de Combate...). É o irmão do
 *                        ESCOLHA_EFEITOS: quem pegou Empolgação mas escolheu
 *                        outras duas manobras não vê estas linhas.
 *
 *   tipo "bool"   → liga e desliga
 *   tipo "faixa"  → número entre `min` e `max`
 *   tipo "opcao"  → uma de `opcoes`, ou nenhuma. Para o "escolha A ou B" que
 *                   várias habilidades têm (Armas Absolutas, e qual Manobra
 *                   Finalizadora está sendo usada). Uma OPÇÃO também pode ter
 *                   `requerEscolha`, e aí só aparece para quem a escolheu: é o
 *                   caso das Posturas, das quais o Combatente aprende algumas.
 *
 * `max` pode ser função de `derived`, para o teto acompanhar a ficha (as pilhas
 * de Brutalidade Sanguinária param na Maestria).
 *
 * `familia` junta estados que são SLOTS da mesma coisa. Mestre da Postura
 * (Combatente 16°) deixa assumir duas posturas ao mesmo tempo, então há dois
 * estados `postura`, e o efeito precisa de uma booleana que valha para os dois:
 * `em_postura_sol` é 1 se o Sol está em qualquer slot. Sem isso, uma Postura no
 * segundo slot não ligaria nada.
 */
export const COMBATE_ESTADOS = [
  {
    id: "empolgacao",
    label: "Empolgação",
    tipo: "faixa",
    min: 1,
    // Insistência abaixa o teto em 1, então o máximo sai do resolveCombate.
    max: (d) => d?.combate?.empolgacaoMax ?? EMPOLGACAO_NIVEL_MAX,
    requerHabilidade: "lut_empolgacao",
  },
  {
    id: "insistenciaUsada",
    label: "Insistência Usada",
    tipo: "bool",
    requerHabilidade: "lut_insistencia",
  },
  /* ---- Manobras de Empolgação (a escolha aninhada da Empolgação) ---- */
  { id: "manobraAjuste",        label: "Manobra · Ajuste",          tipo: "bool", requerEscolha: "lut_manobra_ajuste" },
  { id: "manobraDesarme",       label: "Manobra · Desarme",         tipo: "bool", requerEscolha: "lut_manobra_desarme" },
  { id: "manobraEsquiva",       label: "Manobra · Esquiva",         tipo: "bool", requerEscolha: "lut_manobra_esquiva" },
  { id: "manobraTrabalhoDePes", label: "Manobra · Trabalho de Pés", tipo: "bool", requerEscolha: "lut_manobra_trabalho_de_pes" },
  {
    id: "manobraFinalizadora",
    label: "Manobra Finalizadora",
    tipo: "opcao",
    opcoes: [
      { id: "circular", label: "Ataque Circular" },
      { id: "certeiro", label: "Golpe Certeiro" },
      { id: "cranio",   label: "Quebra Crânio" },
    ],
    requerHabilidade: "lut_manobras_finalizadoras",
  },
  {
    id: "circularAlvos",
    label: "Ataque Circular · Alvos",
    tipo: "faixa",
    min: 1,
    // "Para cada inimigo que seja um alvo, esta manobra causa 5 de dano
    // adicional." O texto não dá teto, porque quem o dá é o alcance corpo a
    // corpo. 8 é limite DA BANCADA, como o 5 do `abates`.
    max: () => 8,
    requerHabilidade: "lut_manobras_finalizadoras",
    requerEstado: "manobraFinalizadora",
  },
  {
    /* ⚠ `umComArma`, e NÃO `umComAArma`: o `varDoEstado` corta antes de cada
       maiúscula PRECEDIDA de minúscula, então duas maiúsculas coladas ("AA")
       não abrem separador e o id do artigo viraria a variável `um_com_aarma`.
       O `quando` do efeito casaria com nada, calado. */
    id: "umComArma",
    label: "Um com a Arma",
    tipo: "bool",
    // "suas armas dedicadas conseguem superar resistência ao tipo de dano delas
    // em um ataque." A CONTA DE USOS ("metade do seu nível de Lutador, por
    // descanso curto") fica na mesa, por decisão do autor em 2026-09-02, então
    // a bancada só tem o liga-desliga do ataque.
    requerHabilidade: "lut_um_com_a_arma",
  },
  /* ---- Brutalidade ---- */
  {
    id: "brutalidade",
    label: "Brutalidade",
    tipo: "bool",
    requerHabilidade: "lut_brutalidade",
  },
  {
    id: "brutalidadePE",
    label: "Brutalidade · PE Extra",
    tipo: "faixa",
    min: 0,
    // "Nos níveis 8, 12, 16 e 20 você pode gastar 2 PE a mais": o teto de
    // incrementos é quantos desses degraus o nível de Lutador já passou.
    max: (d) => degrausBrutalidade(d),
    requerHabilidade: "lut_brutalidade",
    requerEstado: "brutalidade",
  },
  {
    id: "brutalidadePilha",
    label: "Brutalidade · Pilhas",
    tipo: "faixa",
    min: 0,
    // "acumulando até um limite igual ao seu bônus de treinamento"
    max: (d) => Math.max(0, d?.maestria ?? 0),
    requerHabilidade: "lut_brutalidade_sanguinaria",
    requerEstado: "brutalidade",
  },
  /* ---- Demais gatilhos ---- */
  {
    id: "ataqueInconsequente",
    label: "Ataque Inconsequente",
    tipo: "bool",
    // A mesma habilidade existe no Lutador e no Restringido, com o mesmo texto:
    // uma linha só na bancada, e quem tem qualquer uma das duas a vê.
    requerHabilidade: ["lut_ataque_inconsequente", "res_ataque_inconsequente"],
  },
  {
    id: "impactoMisto",
    label: "Impacto Misto",
    tipo: "bool",
    requerHabilidade: "lut_impacto_misto",
  },
  {
    id: "resistirPE",
    label: "Resistir · PE Gasto",
    tipo: "faixa",
    min: 0,
    // "você pode gastar até 2PE"
    max: () => 2,
    requerHabilidade: "lut_resistir",
  },
  {
    id: "furiaVinganca",
    label: "Fúria da Vingança",
    tipo: "bool",
    requerHabilidade: "lut_furia_da_vinganca",
  },
  {
    id: "imprudenciaMotivadora",
    label: "Imprudência Motivadora",
    tipo: "bool",
    requerHabilidade: "lut_imprudencia_motivadora",
  },
  {
    id: "machucado",
    label: "Abaixo da Metade dos PV",
    tipo: "bool",
    requerHabilidade: "lut_sobrevivente",
  },
  {
    id: "abates",
    label: "Eliminar e Continuar · Abates",
    tipo: "faixa",
    min: 0,
    // O texto diz "os quais acumulam" e não dá teto. 5 é limite DA BANCADA, só
    // para a linha não virar um contador infinito.
    max: () => 5,
    requerHabilidade: "lut_eliminar_e_continuar",
  },
  {
    id: "armasAbsolutas",
    label: "Armas Absolutas",
    tipo: "opcao",
    opcoes: [
      { id: "defesa", label: "Defesa" },
      { id: "acerto", label: "Acerto" },
    ],
    requerHabilidade: "lut_armas_absolutas",
  },

  /* ============================================================ */
  /* COMBATENTE                                                    */
  /* ============================================================ */

  {
    id: "invencivelSobOSol",
    label: "Invencível sob o Sol",
    tipo: "bool",
    requerApice: "api_invencivel_sob_o_sol",
    dono: { id: "combatente", label: "Combatente" },
    custoPE: 4,
  },

  // As 8 Posturas. Cada uma só aparece para quem a aprendeu (`requerEscolha`),
  // e o segundo slot só existe com Mestre da Postura.
  {
    id: "postura",
    label: "Postura",
    tipo: "opcao",
    familia: "postura",
    opcoes: POSTURA_OPCOES,
    requerHabilidade: ["cmb_assumir_postura", "cmb_mestre_da_postura", "cmb_aprender_postura"],
  },
  {
    id: "postura2",
    label: "Postura · Segunda",
    tipo: "opcao",
    familia: "postura",
    opcoes: POSTURA_OPCOES,
    requerHabilidade: "cmb_mestre_da_postura",
  },
  {
    id: "devastacaoPilha",
    label: "Postura da Devastação · Golpes",
    tipo: "faixa",
    min: 0,
    // "até um máximo igual ao seu bônus de treinamento para o acerto"
    max: (d) => Math.max(0, d?.maestria ?? 0),
    requerEscolha: "cmb_postura_da_devastacao",
    ouRequerApice: "api_invencivel_sob_o_sol",
  },

  // Golpe Especial (Base 4). Só as propriedades que viram número entram: as
  // outras (Amplo, Impactante, Preciso, Sanguinário, Lento, Sacrifício) são
  // alvo, vantagem, condição, economia de ação ou dano sofrido, e moram no
  // montador da Ficha (afty-golpe-especial.js), que soma o custo de todas.
  {
    id: "golpeAtroz",
    label: "Golpe Especial · Atroz",
    tipo: "bool",
    requerHabilidade: "cmb_golpe_especial",
  },
  {
    id: "golpeLetal",
    label: "Golpe Especial · Letal",
    tipo: "bool",
    requerHabilidade: "cmb_golpe_especial",
  },
  {
    id: "golpePenetrante",
    label: "Golpe Especial · Penetrante",
    tipo: "bool",
    requerHabilidade: "cmb_golpe_especial",
  },
  // O Longo virou número em 2026-09-24, com o canal `alcanceArma`.
  {
    id: "golpeLongo",
    label: "Golpe Especial · Longo",
    tipo: "bool",
    requerHabilidade: "cmb_golpe_especial",
  },
  {
    id: "golpeDesfocado",
    label: "Golpe Especial · Desfocado",
    tipo: "faixa",
    min: 0,
    // "cumulativo até três vezes"
    max: () => 3,
    requerHabilidade: "cmb_golpe_especial",
  },
  /* "Preciso. Recebe vantagem no ataque." Virou estado de bancada em 2026-10-07,
     como Atroz e Letal, porque passou a ter efeito no Motor: o canal
     `vantagemAtaque` na linha da arma e do Ataque Básico. Ver afty-golpe-especial.js. */
  {
    id: "golpePreciso",
    label: "Golpe Especial · Preciso",
    tipo: "bool",
    requerHabilidade: "cmb_golpe_especial",
  },

  // Artes do Combate (Base 1): as duas que dão número.
  {
    id: "arteExecucaoSilenciosa",
    label: "Arte · Execução Silenciosa",
    tipo: "bool",
    requerHabilidade: "cmb_artes_do_combate",
  },
  {
    id: "arteGolpeDescendente",
    label: "Arte · Golpe Descendente",
    tipo: "bool",
    requerHabilidade: "cmb_artes_do_combate",
  },

  {
    id: "espiritoDeLuta",
    label: "Espírito de Luta",
    tipo: "bool",
    requerHabilidade: "cmb_espirito_de_luta",
  },
  {
    id: "espiritoIncansavel",
    label: "Espírito de Luta · 2 PE",
    tipo: "bool",
    requerHabilidade: "cmb_espirito_incansavel",
    requerEstado: "espiritoDeLuta",
  },
  {
    id: "precisaoPE",
    label: "Precisão Definitiva · PE",
    tipo: "faixa",
    min: 0,
    // "1 PE para +2. A cada quatro níveis, você pode gastar 1 ponto a mais."
    // Pelo escalonamento, igual ao teto do derive. Ver `nivelDeEscalonamento`.
    max: (d) => 1 + Math.floor(nivelDeEscalonamento(d, "combatente") / 4),
    requerHabilidade: "cmb_precisao_definitiva",
  },
  {
    id: "precisaoModo",
    label: "Precisão Definitiva · Onde",
    tipo: "opcao",
    opcoes: [
      { id: "acerto", label: "Acerto" },
      { id: "dano", label: "Dano" },
    ],
    requerHabilidade: "cmb_precisao_definitiva",
  },
  {
    id: "arsenalCiclico",
    label: "Arsenal Cíclico · Trocou de Grupo",
    tipo: "bool",
    requerHabilidade: "cmb_arsenal_ciclico",
  },
  {
    id: "arremessosPotentes",
    label: "Arremessos Potentes · 1 PE",
    tipo: "bool",
    requerHabilidade: "cmb_arremessos_potentes",
  },
  {
    id: "pistoleiroEmperrar",
    label: "Pistoleiro · Emperrar Extra",
    tipo: "faixa",
    min: 0,
    // 2 no Iniciado, até 6 no Avançado ("1 dado adicional para cada outros 2").
    max: (d) => ((d?.habilidades?.efetivas ?? d?.habilidades?.escolhidas ?? []).includes("cmb_pistoleiro_avancado") ? 6 : 2),
    requerHabilidade: "cmb_pistoleiro_iniciado",
  },
  {
    id: "duelando",
    label: "Duelando · Uma Arma, Mão Livre",
    tipo: "bool",
    requerEscolha: "cmb_estilo_do_duelista",
  },
  /* ATAQUE CONCENTRADO (Combatente 10°): quantas vezes o próximo ataque recebe
     metade dos dados de dano dele. Ligado em 2026-09-12.

     ⚠ O TETO É A SEQUÊNCIA DO AUTOR, e não "uma de cada": *"Ataque (Cheio) +
     Ataque Extra (Concentrado) + Surto de Ação (Concentrado) + Ataque Extra
     (Concentrado)"*. O Surto dá uma ação comum a mais, e com ela um segundo
     Atacar, que tem o próprio Ataque Extra. Ataque feito como ação bônus ou
     livre (Corpo Treinado, Lutador Superior) não conta, porque Ataque Extra só
     existe na ação Atacar. Sem Surto de Ação, o teto é 1.

     O custo acompanha a mesma sequência: metade do Ataque Extra (2 PE, então 1)
     e metade do Surto (5 PE, então 2, arredondado para baixo). */
  {
    id: "ataqueConcentrado",
    label: "Ataque Concentrado",
    tipo: "faixa",
    min: 0,
    max: (d) => tetoAtaqueConcentrado(d?.habilidades?.efetivas ?? d?.habilidades?.escolhidas ?? []),
    custoPE: (valor) => CUSTO_ATAQUE_CONCENTRADO[Math.max(0, Math.min(3, Math.trunc(Number(valor) || 0)))],
    requerHabilidade: "cmb_ataque_concentrado",
  },
  /* "Enquanto estiver lutando com duas armas": irmão do `duelando`, e a condição
     do Estilo Duplo. Só o bônus de dano dele passa por aqui, porque a outra
     metade fala do ataque da SEGUNDA arma, e a ficha tem uma linha por arma e
     não por mão. */
  {
    id: "lutandoComDuasArmas",
    label: "Lutando com Duas Armas",
    tipo: "bool",
    requerEscolha: "cmb_estilo_duplo",
  },

  /* ============================================================ */
  /* CONJURADOR                                                    */
  /* ============================================================ */

  {
    id: "potenciaConcentrada",
    label: "Potência Concentrada",
    tipo: "bool",
    umaVezPorRodada: true,
    requerHabilidade: "cnj_potencia_concentrada",
  },

  /* ============================================================ */
  /* RESTRINGIDO                                                   */
  /* ============================================================ */

  {
    id: "fluxoInvencivel",
    label: "Fluxo Invencível",
    tipo: "bool",
    requerApice: "api_fluxo_invencivel",
    dono: { id: "restringido", label: "Restringido" },
    custoPE: 6,
  },
  {
    id: "surtoAdrenalina",
    label: "Surto de Adrenalina",
    tipo: "bool",
    requerHabilidade: "res_surto_de_adrenalina",
  },
  { id: "resAtaqueExtra", label: "Ataque Extra", tipo: "bool", requerHabilidade: "res_ataque_extra" },
  { id: "precisaoForcada", label: "Precisão Forçada", tipo: "bool", requerHabilidade: "res_precisao_forcada", umaVezPorRodada: true },
  {
    id: "adrenalinaAbsoluta",
    label: "Surto · Absoluto",
    tipo: "bool",
    requerHabilidade: "res_adrenalina_absoluta",
    requerEstado: "surtoAdrenalina",
  },
  {
    id: "adrenalinaAtletismo",
    soConfiguracao: true,
    label: "Surto · Bônus em Atletismo",
    tipo: "faixa",
    min: 0,
    // "distribuir um bônus de +4 entre Atletismo e Acrobacia", +8 com a
    // Restrição Definitiva. O que sobra vai para Acrobacia.
    // Com as herdadas: a herdeira do Restringido tem a Definitiva sob o id clonado.
    max: (d) => (expandeHerdadas(d?.habilidades?.efetivas ?? d?.habilidades?.escolhidas ?? []).includes("res_restricao_definitiva") ? 8 : 4),
    requerHabilidade: "res_adrenalina_intensificadora",
    requerEstado: "surtoAdrenalina",
  },
  {
    id: "ataqueFurtivo",
    label: "Ataque Furtivo",
    tipo: "bool",
    requerHabilidade: "res_ataque_furtivo",
  },
  {
    id: "furtivoGarantido",
    label: "Ataque Furtivo · Acerto Garantido",
    tipo: "bool",
    requerHabilidade: "res_arremetida_encoberta",
    requerEstado: "ataqueFurtivo",
  },
  {
    id: "focoInimigo",
    label: "Foco no Inimigo",
    tipo: "bool",
    requerHabilidade: "res_foco_no_inimigo",
  },
  {
    id: "contraFeiticaria", label: "Contra Técnica ou Aptidão", tipo: "bool",
    requerEscolha: "res_dadiva_indulgente_a_feiticaria",
  },
  {
    id: "cacadorFeiticeiros",
    label: "Caçador de Feiticeiros · Pares de PE",
    tipo: "faixa",
    min: 0,
    // "A cada 5 níveis você pode gastar mais 2 pontos": 1 par de saída, mais um
    // a cada 5 níveis de Restringido.
    max: (d) => 1 + Math.floor(nivelDeEfeito(d, "restringido") / 5),
    requerHabilidade: "res_cacador_de_feiticeiros",
  },
  {
    id: "golpeImpactante",
    label: "Golpe Impactante",
    tipo: "bool",
    requerHabilidade: "res_golpe_impactante",
  },
  /* ============================================================ */
  /* CONJURADOR                                                    */
  /* ============================================================ */

  /* "Sempre que for realizar um teste de resistência contra o efeito de um
     Feitiço, você pode gastar pontos de energia amaldiçoada igual a metade do
     seu bônus de treinamento para receber um bônus: para cada ponto gasto, você
     adiciona +2 no teste de resistência."

     ⚠ O ESTADO É QUANTOS PE FORAM GASTOS, e não um liga-desliga: o valor É a
     escolha, e o bônus sai de `2 × valor`. Mesmo desenho da Brutalidade · PE
     Extra e do Corpo de Aço · Cura.

     ⚠ SEM ALVO, e portanto vale nos cinco TRs. O gatilho do livro ("contra o
     efeito de um Feitiço") é uma condição de MESA que a ficha não sabe ler: ela
     mostra os cinco e não sabe qual está sendo rolado. Quem declara é o
     jogador, mexendo no contador na hora, e é isso que o estado significa.

     ⚠ CHEGA À HERDEIRA. O Especialista em Estilo (addon) herda esta habilidade
     do Conjurador com um id clonado, e o `requerHabilidade` resolve a herança
     por `habilidadeHerdadaDe`. Ver `expandeHerdadas` em afty-habilidades.js. */
  {
    id: "conhecimentoAplicado",
    label: "Conhecimento Aplicado · PE Gasto",
    tipo: "faixa",
    min: 0,
    max: (d) => Math.floor(Math.max(0, d?.maestria ?? 0) / 2),
    requerHabilidade: "cnj_conhecimento_aplicado",
  },
  /* "Quando realizar um teste para manter concentração, você pode gastar 1 ponto
     de energia para receber um bônus de +3 ou 2 pontos de energia para receber
     +5." Mesmo desenho do Conhecimento Aplicado: o estado é QUANTOS PE foram
     gastos, e a escada não é linear (1 PE vale 3, 2 PE valem 5).

     ⚠ A redução da CD pelo modificador de Inteligência ou Sabedoria fica de
     fora: a CD é do efeito que ameaça a concentração, e a ficha não a conhece. */
  {
    id: "mentePlacida",
    label: "Mente Plácida · PE Gasto",
    tipo: "faixa",
    min: 0,
    max: 2,
    requerHabilidade: "cnj_mente_placida",
  },

  /* ============================================================ */
  /* TALENTOS                                                      */
  /* ============================================================ */

  {
    id: "duasArmas",
    label: "Empunhando Duas Armas",
    tipo: "bool",
    requerTalento: "tal_tecnicas_de_empunhadura_dupla",
  },
  {
    id: "adeptoFeiticariaReducoesUsadas",
    label: "Adepto de Feitiçaria · Reduções Usadas",
    tipo: "faixa",
    min: 0,
    max: (d) => Math.max(0, d?.maestria ?? 0),
    requerTalento: "tal_adepto_de_feiticaria",
  },
  {
    id: "tempestadeIdeiasUsos",
    label: "Tempestade de Ideias · Usos",
    tipo: "faixa",
    min: 0,
    max: (d) => Math.floor(Math.max(0, d?.maestria ?? 0) / 2),
    requerTalento: "tal_tempestade_de_ideias",
  },
  {
    id: "corpoDeAco",
    label: "Corpo de Aço · Cura",
    tipo: "faixa",
    min: 0,
    // 0 = sem gastar. "No nível 10, você pode pagar 1 ponto adicional para
    // aumentar a cura em 1d8", e outro no 15: são os degraus além da ativação.
    max: (d) => {
      const n = nivelDeEfeito(d, "restringido");
      return 1 + (n >= 10 ? 1 : 0) + (n >= 15 ? 1 : 0);
    },
    requerHabilidade: "res_corpo_de_aco",
  },

  /* ---- Aptidões Amaldiçoadas (2026-07-30) ---- */
  {
    // "No começo de toda rodada você pode escolher pagar 2 PE. Caso o faça, você
    // recebe RD contra todos os tipos de dano, exceto na alma."
    id: "auraExcessiva",
    label: "Aura Excessiva",
    tipo: "bool",
    requerAptidao: "aura_excessiva",
  },
  {
    // "gastar uma quantidade de PE igual a 2 + o dobro do seu CL... para cada
    // ponto gasto, você recebe 4 PVs temporários" (8 com Cobertura Avançada).
    id: "cobrirSePE",
    label: "Cobrir-se · PE Gasto",
    tipo: "faixa",
    min: 0,
    max: (d) => 2 + 2 * (d?.aptidao?.efetivo?.cl ?? 0),
    requerAptidao: "cobrir_se",
  },
  {
    // "você pode gastar até uma quantidade de PE igual a seu Nível de Aptidão em
    // Controle e Leitura, recebendo um bônus de +1 para cada PE gasto" (+2 com
    // o Avançado).
    id: "estimuloTeste",
    label: "Estímulo Muscular · PE no Teste",
    tipo: "faixa",
    min: 0,
    max: (d) => d?.aptidao?.efetivo?.cl ?? 0,
    requerAptidao: "estimulo_muscular",
  },
  {
    // "gastar 2 PE para aumentar a distância em um valor igual ao seu Nível de
    // Aptidão em Controle e Leitura multiplicado por 1,5 metros."
    id: "estimuloEmpurrao",
    label: "Estímulo Muscular · Empurrão",
    tipo: "bool",
    requerAptidao: "estimulo_muscular",
  },
  {
    // "Você pode gastar um máximo de pontos de energia reversa por vez igual a
    // 1 + metade do seu nível de aptidão", que a Cura Amplificada sobe para
    // "1 + seu nível de aptidão". ⚠ A conta NÃO mora aqui: o teto vem pronto do
    // derive, lido dos mesmos efeitos da linha de Cura (Cura em Grupo e Treino
    // de Energia Reversa inclusos). Refazer a conta aqui foi o que deixou o
    // treino de fora.
    id: "fluxoPER",
    label: "Fluxo Constante · PER Gasto",
    tipo: "faixa",
    min: 0,
    max: (d) => d?.tetoPERDaCura ?? 0,
    requerAptidao: "fluxo_constante",
  },
  {
    // A expansão no ar. A sessão guarda o id da escolhida, porque uma criatura
    // pode ter várias e expandir é uma de cada vez.
    // ⚠ Basta a Incompleta para a linha aparecer: quem tem a Completa tem a
    // Incompleta como pré-requisito, então a checagem de uma cobre as duas.
    id: "dominioAtivo",
    label: "Expansão de Domínio",
    tipo: "dominio",
    requerAptidao: "expansao_de_dominio_incompleta",
  },
  {
    // Regeneração Corporal (Maldição) é AÇÃO COMUM, e por isso a aptidão base
    // não vira número de ficha sozinha. Quem a torna automática é o Fluxo
    // Imparável ("no começo do seu turno, como uma ação livre"), e cura no
    // início do turno É o canal de Regeneração. Exatamente o mesmo desenho do
    // fluxoPER da Energia Reversa, com a moeda trocada: aqui é PE.
    //
    // "gastar até 2 pontos... a quantidade máxima passa a ser igual ao seu
    // bônus de treinamento por rodada", que a Ampliada dobra.
    id: "regeneracaoPE",
    label: "Regeneração Corporal · PE Gasto",
    tipo: "faixa",
    min: 0,
    passo: 2,
    max: (d) => {
      const bt = d?.maestria ?? 2;
      const ids = d?.aptidoesEscolhidas ?? [];
      return ids.includes("mal_regeneracao_ampliada") ? 2 * bt : bt;
    },
    requerAptidao: "mal_fluxo_imparavel",
  },

  /* ============================================================ */
  /* CONTROLADOR: A POSIÇÃO DECLARADA (CX6, 2026-11-06)             */
  /* ============================================================ */
  /* A ficha não tem mapa: a mesa declara quantas invocações estão perto e o Motor faz a conta. O teto é o limite em campo. Os efeitos
     moram em `HABILIDADE_EFEITOS` (Guarda Viva e Rede de Detecção) e em `efeitosCombateEmAlcateia` (Combate em Alcateia). */
  {
    id: "invocacoes_a_3m",
    label: "Invocações a 3 m",
    tipo: "faixa",
    min: 0,
    max: (d) => d?.invocacoes?.controle?.limiteCampo ?? 1,
    requerHabilidade: ["ctr_guarda_viva", "ctr_rede_de_deteccao"],
  },
  {
    id: "invocacoes_no_alcance",
    label: "Invocações no Alcance do Alvo",
    tipo: "faixa",
    min: 0,
    max: (d) => d?.invocacoes?.controle?.limiteCampo ?? 1,
    requerHabilidade: "ctr_combate_em_alcateia",
  },
  /* A Inspiração do Suporte do Eclesiastes (P4, 2026-11-28). O valor é o bônus N (1 mais os degraus), gravado pelo uso da Inspiração
     (`usaInspiracaoEcl`, ficha/ficha-conteudo-suporte-ecl.js), e o DSL lê `inspiracao_ativa`. O teto é o do uso: max(0, BT - 2)
     degraus. O botão da habilidade também grava o bônus próprio como Fonte Externa, inclusive fora de combate. */
  {
    id: "inspiracaoAtiva",
    label: "Inspiração Ativa",
    tipo: "faixa",
    min: 1,
    max: (d) => 1 + Math.max(0, (d?.maestria ?? 0) - 2),
    requerHabilidade: "sup_ecl_inspiracao",
    ocultarEmBuffs: true,
  },
];

/**
 * Quantos incrementos de 2 PE a Brutalidade já liberou, pelo nível de Lutador.
 *
 * ⚠ PELO ESCALONAMENTO desde 2026-09-23 (autor), como a Precisão Definitiva: o
 * degrau é efeito de habilidade, e a multiclasse conta "seu nível da
 * Multiclasse + Metade do seu Nível em outras Especializações para efeitos de
 * habilidades". Um Lutador 6 / Combatente 6 conta como Lutador 9 aqui.
 */
export function degrausBrutalidade(derived) {
  const n = nivelDeEscalonamento(derived, "lutador");
  return (n >= 8 ? 1 : 0) + (n >= 12 ? 1 : 0) + (n >= 16 ? 1 : 0) + (n >= 20 ? 1 : 0);
}

const boolDe = (v) => (v ? 1 : 0);
const intDe = (v, min, max) => Math.min(max, Math.max(min, Math.trunc(Number(v) || 0)));

/** `brutalidadePE` → `brutalidade_pe`, que é o vocabulário do DSL. */
export const varDoEstado = (id) => normalizarVariavel(id);

/**
 * O Dado de Empolgação do nível atual, em quantidade e faces (`2d6` → 2 e 6).
 * O nível 1 não tem dado. A tabela é a de afty-habilidades.
 */
export function dadoEmpolgacaoDe(nivel, aprimorada = false) {
  const tabela = aprimorada ? EMPOLGACAO_DADOS.maxima : EMPOLGACAO_DADOS.base;
  const notacao = tabela[nivel];
  if (!notacao) return { qtd: 0, faces: 0 };
  const [qtd, faces] = notacao.split("d").map(Number);
  return { qtd: qtd || 0, faces: faces || 0 };
}

/**
 * Média do Dado de Empolgação do nível atual, ARREDONDADA PARA BAIXO.
 *
 * ⚠ A MÉDIA NÃO SERVE PARA TUDO (autor, 2026-09-15): *"Empolgação Ajuste não é
 * bônus fixo. É rolagem do dado de empolgação."* O Ajuste e o Desarme somam o
 * dado numa ROLAGEM (acerto e dano), e por isso entram pelos canais de dado
 * (`dadosAtaque` e `dadosNomeados`), com `dado_empolgacao_qtd` e
 * `dado_empolgacao_faces` no contexto. A média fica para o que é NÚMERO na
 * ficha e não tem onde rolar: a Defesa do Trabalho de Pés e a RD da Esquiva.
 */
export function mediaDadoEmpolgacao(nivel, aprimorada = false) {
  const { qtd, faces } = dadoEmpolgacaoDe(nivel, aprimorada);
  if (!qtd || !faces) return 0;
  return Math.floor((qtd * (faces + 1)) / 2);
}

/**
 * Normaliza o estado da ficha. Devolve sempre o objeto inteiro, com `ativo`
 * zerando tudo: é mais simples de raciocinar do que espalhar `if (ativo)` por
 * cada expressão do catálogo.
 *
 * `params` vem do deriveAfty, porque os limites dependem da ficha e este módulo
 * não calcula ficha:
 *   • `brutalidadePE`, `brutalidadePilha` — tetos das duas faixas.
 *   • `empolgacaoMaxima` — a habilidade de 12° que troca a tabela de dados,
 *     necessária para a média sair certa.
 */
/**
 * Estados que não vêm do catálogo, e sim da FICHA: as Habilidades Únicas de item
 * marcadas como ativas, e as Técnicas de Estilo do Novo Estilo da Sombra. O
 * formato é o mesmo que as outras fontes ativas do pool exclusivo vão pedir
 * quando existirem: um Feitiço Auxiliar e um Shikigami também são instâncias, e
 * não linhas de catálogo.
 *
 * ⚠ `bool` continua sendo o padrão, mas a instância pode declarar
 * `tipo: "faixa"` com `min`/`max` próprios (2026-08-10). Quem abriu a porta foi
 * a IMBUIÇÃO das Técnicas de Estilo, que não é liga-desliga: a mesma Técnica
 * ocupa várias vagas do Domínio Simples, e a quantidade É o valor que a
 * expressão lê. O teto sai da ficha (o Nível de Aptidão em Domínio) e por isso
 * viaja no próprio extra, e não no catálogo.
 */
const listaExtras = (params) => (Array.isArray(params?.estadosExtras) ? params.estadosExtras : [])
  .filter((e) => e?.id)
  .map((e) => (["faixa", "opcao", "multi"].includes(e.tipo) ? e : { ...e, tipo: "bool" }));

export function resolveCombate(creature, params = {}) {
  const c = (creature?.combate && typeof creature.combate === "object") ? creature.combate : {};
  const ativo = !!c.ativo;
  /* O teto de um `multi` pode depender da escolha de OUTRO estado
     (`maxPorOpcao`): as perícias do Auxiliar são 2, 3 ou 4 conforme a graduação
     dele. Lê o valor CRU, e não o resolvido, porque o teto também tem de chegar à
     tela fora de combate. Graduação ausente ou inválida dá teto zero. */
  const extras = listaExtras(params).map((e) => (e.maxPorOpcao
    ? { ...e, maxSelecionados: Math.max(0, Math.trunc(Number(e.maxPorOpcao.tetos?.[c[e.maxPorOpcao.estado]]) || 0)) }
    : e));
  // Insistência (10°): "até que realize um descanso longo, o seu nível máximo
  // de empolgação abaixa em 1". Não passa por canal porque é TETO de um estado,
  // e o estado é montado antes de o Motor rodar. Mesmo caso do brutalidadePE.
  const insistenciaUsada = !!c.insistenciaUsada;
  const empolgacaoMax = EMPOLGACAO_NIVEL_MAX - (insistenciaUsada ? 1 : 0);

  const opcaoDe = (id) => {
    const def = COMBATE_ESTADOS.find((e) => e.id === id);
    const escolhida = c[id];
    return def?.opcoes?.some((o) => o.id === escolhida) ? escolhida : null;
  };
  const dominioDe = () => {
    const ids = new Set((Array.isArray(params.dominios) ? params.dominios : []).map((d) => d.id));
    const escolhido = c.dominioAtivo;
    if (typeof escolhido === "string" && ids.has(escolhido)) return escolhido;
    if (escolhido === true) {
      if (ids.has(creature?.dominioAtivoId)) return creature.dominioAtivoId;
      if (ids.size === 1) return [...ids][0];
    }
    return null;
  };

  // Zerado é o padrão de TODO estado, e o que sai fora de combate. Vem do
  // catálogo para um estado novo não escapar da regra por esquecimento.
  const zerado = {
    ...Object.fromEntries(COMBATE_ESTADOS.map((e) => [
      e.id, e.tipo === "bool" ? false : ["opcao", "dominio"].includes(e.tipo) ? null : 0,
    ])),
    ...Object.fromEntries(extras.map((e) => [
      e.id,
      e.tipo === "faixa" ? 0
        : e.tipo === "opcao" ? null
          : e.tipo === "multi" ? []
            : e.foraCombate ? true : false,
    ])),
  };

  if (!ativo) {
    return {
      ...zerado,
      ativo: false, empolgacaoMax, dadoEmpolgacao: 0, estadosExtras: extras,
    };
  }
  const brutalidade = !!c.brutalidade;
  const empolgacao = intDe(c.empolgacao ?? 1, 1, empolgacaoMax);
  const espiritoDeLuta = !!c.espiritoDeLuta;
  // ⚠ TODA faixa precisa estar aqui. O clamp abaixo usa `tetoFaixa[e.id] ?? 0`,
  // então uma faixa ausente é aparada em ZERO e o estado nunca sai do lugar, sem
  // erro nenhum. O `max` do catálogo é só da UI, e não chega aqui.
  const tetoFaixa = {
    empolgacao: empolgacaoMax,
    brutalidadePE: params.brutalidadePE ?? 0,
    brutalidadePilha: params.brutalidadePilha ?? 0,
    resistirPE: 2,
    // "1 ponto de energia para +3 ou 2 pontos para +5": o teto é o gasto máximo.
    mentePlacida: 2,
    abates: 5,
    circularAlvos: 8,
    golpeDesfocado: 3,
    devastacaoPilha: params.devastacaoPilha ?? 0,
    precisaoPE: params.precisaoPE ?? 0,
    pistoleiroEmperrar: params.pistoleiroEmperrar ?? 0,
    ataqueConcentrado: params.ataqueConcentrado ?? 0,
    adrenalinaAtletismo: params.adrenalinaAtletismo ?? 0,
    cacadorFeiticeiros: params.cacadorFeiticeiros ?? 0,
    corpoDeAco: params.corpoDeAco ?? 0,
    cobrirSePE: params.cobrirSePE ?? 0,
    estimuloTeste: params.estimuloTeste ?? 0,
    fluxoPER: params.fluxoPER ?? 0,
    regeneracaoPE: params.regeneracaoPE ?? 0,
    conhecimentoAplicado: params.conhecimentoAplicado ?? 0,
    adeptoFeiticariaReducoesUsadas: params.adeptoFeiticariaReducoesUsadas ?? 0,
    tempestadeIdeiasUsos: params.tempestadeIdeiasUsos ?? 0,
    // Controlador (CX6): o teto da posição declarada é o limite de invocações em campo.
    invocacoes_a_3m: params.invocacoes_a_3m ?? 0,
    invocacoes_no_alcance: params.invocacoes_no_alcance ?? 0,
    // Suporte do Eclesiastes (P4): o bônus N da Inspiração Ativa, até 1 + max(0, BT - 2).
    inspiracaoAtiva: params.inspiracaoAtiva ?? 0,
  };
  /* ⚠ O AVISO ACIMA NÃO ERA TEÓRICO. Ao ligar o Conhecimento Aplicado em
     2026-09-07 eu declarei o `max` no catálogo, esqueci a linha aqui, e o
     contador ficou preso em zero sem erro nenhum: o efeito lia a variável, a
     variável era 0, e o bônus simplesmente não existia. O assert
     `t-estados-organiza.mjs` passou a cobrar que toda faixa tenha teto. */
  const out = { ...zerado, ativo: true, empolgacaoMax, estadosExtras: extras };
  for (const e of COMBATE_ESTADOS) {
    if (e.tipo === "bool") out[e.id] = (!e.requerApice || params.apiceId === e.requerApice) && !!c[e.id];
    else if (e.tipo === "opcao") out[e.id] = opcaoDe(e.id);
    else if (e.tipo === "dominio") out[e.id] = dominioDe();
    else {
      const min = e.min ?? 0;
      const passo = Math.max(1, Math.trunc(Number(e.passo) || 1));
      const valor = intDe(c[e.id], min, Math.max(min, tetoFaixa[e.id] ?? 0));
      out[e.id] = min + Math.floor((valor - min) / passo) * passo;
    }
  }
  for (const e of extras) {
    // O teto do extra vem PRONTO de quem o montou (a faixa de imbuição sai do
    // Nível de Aptidão em Domínio), então aqui é só aparar. Nunca é função: o
    // extra é instância da ficha, e quem o cria já enxergava a ficha inteira.
    if (e.tipo === "faixa") {
      out[e.id] = intDe(c[e.id], e.min ?? 0, Math.max(e.min ?? 0, e.max ?? 0));
    } else if (e.tipo === "opcao") {
      out[e.id] = (Array.isArray(e.opcoes) ? e.opcoes : []).some((o) => o.id === c[e.id])
        ? c[e.id]
        : null;
    } else if (e.tipo === "multi") {
      const validas = new Set((Array.isArray(e.opcoes) ? e.opcoes : []).map((o) => o.id));
      /* Um TEXTO gravado vale como lista de um: é o que um estado que era
         `opcao` deixou na sessão antes de virar `multi` (as Técnicas de Estilo,
         2026-10-11). Sem isto a escolha de antes sumia calada. */
      const cru = Array.isArray(c[e.id]) ? c[e.id] : (typeof c[e.id] === "string" && c[e.id] ? [c[e.id]] : []);
      out[e.id] = [...new Set(cru)]
        .filter((id) => validas.has(id))
        .slice(0, Math.max(0, Math.trunc(Number(e.maxSelecionados) || 0)));
    } else {
      out[e.id] = c[e.id] == null ? !!e.padrao : !!c[e.id];
    }
  }
  const surto = !!c.surtoAdrenalina;
  return {
    ...out,
    invencivelRodadas: out.invencivelSobOSol
      ? intDe(c.invencivelRodadas ?? 1, 1, 4) : 0,
    imuneCritico: !!out.invencivelSobOSol,
    imuneMovimentoForcado: !!out.invencivelSobOSol,
    // A rodada do Talismã do Ápice, para o chip da aba Buffs. Ver `afty-talisma-apice.js`.
    talismaApiceRodadas: out[ESTADO_APICE]
      ? intDe(c.talismaApiceRodadas ?? 1, 1, RODADAS_APICE) : 0,
    empolgacao,
    insistenciaUsada,
    dadoEmpolgacao: mediaDadoEmpolgacao(empolgacao, !!params.empolgacaoMaxima),
    // O dado em si, para quem ROLA em vez de somar a média.
    dadoEmpolgacaoQtd: dadoEmpolgacaoDe(empolgacao, !!params.empolgacaoMaxima).qtd,
    dadoEmpolgacaoFaces: dadoEmpolgacaoDe(empolgacao, !!params.empolgacaoMaxima).faces,
    // Os dois de Brutalidade e o upgrade do Espírito só valem com o dono ligado.
    brutalidadePE: brutalidade ? out.brutalidadePE : 0,
    brutalidadePilha: brutalidade ? out.brutalidadePilha : 0,
    espiritoIncansavel: espiritoDeLuta && !!c.espiritoIncansavel,
    // Os dois do Surto e o do Ataque Furtivo também.
    adrenalinaAbsoluta: surto && !!c.adrenalinaAbsoluta,
    adrenalinaAtletismo: surto ? out.adrenalinaAtletismo : 0,
    furtivoGarantido: !!c.ataqueFurtivo && !!c.furtivoGarantido,
  };
}

/**
 * O estado no vocabulário do DSL. Nomes em minúsculas e com underscore, igual
 * ao resto do contexto (ver buildCriaturaDslContext).
 *
 * Sai do próprio COMBATE_ESTADOS, para não haver estado sem variável. Cada
 * `opcao` rende uma booleana POR OPÇÃO (`armas_absolutas_defesa`), mais a
 * booleana do estado inteiro (`armas_absolutas`, ligada em qualquer opção):
 * assim o `quando` continua legível, sem número mágico.
 */
/**
 * ============================================================
 * AS DIVISÕES DA BANCADA
 * ============================================================
 * As sub-abas que a aba Buffs desenha, pedidas pelo autor em 2026-09-17:
 * *"Técnica | Especialização 1 | Especialização 2 | Aptidões | Interlúdio |
 * Outros"*.
 *
 * As Especializações não estão aqui porque elas saem da FICHA: uma sub-aba por
 * classe escolhida, com o nome dela, montada em `ficha-estados.js`. O que mora
 * aqui são as divisões FIXAS.
 *
 * ⚠ O id é gravado em lugar nenhum, então ele pode mudar. O `label` é o que a
 * pessoa lê na aba.
 */
export const SUB_TECNICA = { id: "tecnica", label: "Técnica" };
export const SUB_APTIDOES = { id: "aptidao", label: "Aptidões" };
export const SUB_INTERLUDIO = { id: "interludio", label: "Interlúdio" };
export const SUB_OUTROS = { id: "outros", label: "Outros" };

/** Carimba o dono numa lista de estados, sem passar por cima de quem já tem. */
export const comDonoDeBancada = (lista, dono) => (Array.isArray(lista) ? lista : [])
  .map((e) => (e?.dono ? e : { ...e, dono }));

/**
 * Uma linha da bancada deve aparecer?
 *
 * `requerEstado` sempre significou "esta linha só existe com aquela ligada", e
 * as duas telas (a bancada do criador e a aba Buffs da Ficha) repetiam a mesma
 * expressão de uma linha. Ela virou função em 2026-09-17, quando os Aliados
 * passaram a ser ESCOLHIDOS antes de graduados e o gate deixou de ser
 * booleano: a graduação do Protetor depende de `protetor` estar na lista do
 * seletor, e não de a lista ter qualquer coisa dentro.
 *
 * ⚠ LINHA COM VALOR PRÓPRIO NUNCA SOME, e essa é a regra que protege o
 * jogador: o valor de um filho não é zerado quando o pai muda, e o
 * `combateDslVars` não consulta `requerEstado` nenhum. Sem esta guarda, tirar
 * "protetor" do seletor esconderia a linha da graduação com ela ainda valendo,
 * e o bônus continuaria na ficha sem controle nenhum para desligá-lo. É o
 * mesmo motivo pelo qual uma ficha gravada antes do seletor existir continua
 * enxergando os aliados que ela já tinha.
 */
export function estadoVisivel(estado, combate = {}) {
  if (estado?.soConfiguracao) return false;
  if (!estado?.requerEstado) return true;
  const proprio = estado.soComPai ? null : combate[estado.id];
  if (Array.isArray(proprio) ? proprio.length > 0 : proprio) return true;
  const pai = combate[estado.requerEstado];
  if (!estado.requerOpcao) return Array.isArray(pai) ? pai.length > 0 : !!pai;
  return Array.isArray(pai) ? pai.includes(estado.requerOpcao) : pai === estado.requerOpcao;
}

export function combateDslVars(combate = {}) {
  const out = { em_combate: boolDe(combate.ativo) };
  for (const postura of POSTURA_OPCOES) {
    out[`apice_postura_${postura.id}`] = boolDe(combate.invencivelSobOSol);
  }
  for (const e of COMBATE_ESTADOS) {
    const nome = varDoEstado(e.id);
    const valor = combate[e.id];
    if (e.tipo === "faixa") {
      out[nome] = Math.max(0, Math.trunc(Number(valor) || 0));
    } else if (e.tipo === "opcao") {
      out[nome] = boolDe(valor);
      for (const o of e.opcoes) {
        out[`${nome}_${o.id}`] = boolDe(valor === o.id);
        // Slots da mesma família acendem uma booleana comum: `em_postura_sol` é
        // 1 com o Sol em QUALQUER slot, e é isso que o conteúdo lê.
        if (e.familia) {
          const comum = `em_${e.familia}_${o.id}`;
          out[comum] = boolDe(out[comum] || valor === o.id);
        }
      }
    } else {
      out[nome] = boolDe(valor);
    }
  }
  // Os estados que vieram da ficha (Habilidade Única ativa, imbuição de Técnica
  // de Estilo, e no futuro Feitiço Auxiliar e Shikigami). Entram DEPOIS do
  // catálogo: se um id colidisse com o de um estado de catálogo, quem manda é o
  // catálogo, que é o vocabulário que o conteúdo escrito à mão usa.
  for (const e of (Array.isArray(combate.estadosExtras) ? combate.estadosExtras : [])) {
    const nome = varDoEstado(e.id);
    if (nome in out) continue;
    if (e.tipo === "faixa") {
      out[nome] = Math.max(0, Math.trunc(Number(combate[e.id]) || 0));
    } else if (e.tipo === "opcao") {
      out[nome] = boolDe(combate[e.id]);
      for (const o of (Array.isArray(e.opcoes) ? e.opcoes : [])) {
        out[`${nome}_${varDoEstado(o.id)}`] = boolDe(combate[e.id] === o.id);
      }
    } else if (e.tipo === "multi") {
      // O texto de antes vale como lista de um, igual ao `resolveCombate`.
      const v = combate[e.id];
      const escolhidas = new Set(Array.isArray(v) ? v : (typeof v === "string" && v ? [v] : []));
      out[nome] = escolhidas.size;
      for (const o of (Array.isArray(e.opcoes) ? e.opcoes : [])) {
        out[`${nome}_${varDoEstado(o.id)}`] = boolDe(escolhidas.has(o.id));
      }
    } else {
      out[nome] = boolDe(combate[e.id]);
    }
  }
  // Média do Dado de Empolgação, o que as Manobras de número somam, mais o dado
  // em si, para as que ROLAM (Ajuste e Desarme).
  out.dado_empolgacao = Math.max(0, Math.trunc(Number(combate.dadoEmpolgacao) || 0));
  out.dado_empolgacao_qtd = Math.max(0, Math.trunc(Number(combate.dadoEmpolgacaoQtd) || 0));
  out.dado_empolgacao_faces = Math.max(0, Math.trunc(Number(combate.dadoEmpolgacaoFaces) || 0));
  return out;
}

/** Variáveis que o contexto expõe, para o validador de conteúdo conhecer. */
export const COMBATE_VARS = Object.keys(combateDslVars({}));

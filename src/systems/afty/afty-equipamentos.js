/**
 * ============================================================
 * EQUIPAMENTOS — GRIMÓRIO AFTY (Capítulo de Equipamentos)
 * ============================================================
 * Catálogo + resolvers da aba Equipamentos (ex-Inventário).
 * Texto do livro VERBATIM. Transcrição de referência em
 * ../../../docs/afty-equipamentos.md.
 *
 * Quatro tipos de equipamento: Armas, Uniformes, Escudos e Itens
 * Especiais. Mais os Kits de Ferramentas (o autor ainda não mandou
 * a lista, ver KITS_FERRAMENTAS).
 *
 * O que este arquivo NÃO faz:
 *   • Ferramentas Amaldiçoadas (encantar arma, subir de grau). É o
 *     próximo acréscimo do autor e traz os Graus de Equipamento.
 *   • Níveis de Dano. A escada canônica já existe em
 *     ./afty-invocacoes.js (subirNiveisDano) e o autor confirmou que
 *     ela vale para as armas. Nada no equipamento base sobe nível de
 *     dano, então a extração para arquivo comum fica para quando as
 *     Ferramentas Amaldiçoadas chegarem.
 *   • Efeitos de item que dependem de sistema inexistente (Perícias,
 *     Estamina, Dados de Vida, Exaustão, condições). Ficam como dado
 *     inerte no campo `efeito`, com `aplicado: false`.
 * ============================================================
 */

import { registrarFamilia, remendarLista, nivelDaFicha } from "./afty-addons";
import { formaDaArma } from "./afty-armas-transformaveis";
import { saneiaCriacaoDeArma } from "./afty-criacao-armas";
import { escudoCriadoParaCatalogo, LIBERACAO_DO_CRIADO, revestimentoCriadoParaCatalogo } from "./afty-criacao-equipamentos";
import { contaDaArmaPorNivel, efeitosDaEspecial, saneiaReceitaNiveis } from "./afty-criacao-equipamentos-armas";
import { ATAQUES_ITEM, itemCustoParaCatalogo } from "./afty-criacao-equipamentos-itens";
import {
  avisosDoFeiticoVinculado, estadoUsosFeitico, linhasDaReceitaUnica, saneiaReceitaUnica, usosDoFeiticoVinculado,
} from "./afty-criacao-equipamentos-encantamento";
import { ITEM_TALISMA_APICE } from "./afty-talisma-apice";
import { AFTY_PERICIAS, ALVO_QUATRO_MANOBRAS } from "./afty-pericias-catalogo";
import { AFTY_ATTRS, AFTY_RESISTENCIAS } from "./afty-schema";
import { ESCADA_DANO, nivelDoDado } from "./afty-niveis-dano";
import { evalNumber, normalizarVariavel, validateExpression } from "./afty-dsl";
import { normalizarAlvoEfeito } from "./afty-efeitos";
import { regraDo } from "./afty-sistema";
import { dadoDePropriedade } from "./afty-propriedades-armas";

/* ============================================================ */
/* GRAU DE EQUIPAMENTO                                          */
/* ============================================================ */
/* Os 5 graus da FERRAMENTA AMALDIÇOADA, os mesmos das Invocações
   (AFTY_INV_GRAUS). Não existe "Grau Zero" (removido a pedido do
   autor em 2026-07-22). É o grau do ITEM, escolhido na aba, e a
   chave de FA_CRIACAO, FA_BONUS_ARMA, DANO_ADICIONAL_ARMA e dos
   encantamentos.

   ⚠ Até 2026-08-19 esta lista fazia serviço duplo, e era também o
   Grau da CRIATURA por faixa de ND. As duas escadas se separaram
   quando a da criatura cresceu para 9 degraus: ver AFTY_GRAUS_CRIATURA
   logo abaixo. O item continua com 5. */

export const AFTY_GRAUS = [
  { value: "quarto",   label: "Quarto Grau",   rank: 1 },
  { value: "terceiro", label: "Terceiro Grau", rank: 2 },
  { value: "segundo",  label: "Segundo Grau",  rank: 3 },
  { value: "primeiro", label: "Primeiro Grau", rank: 4 },
  { value: "especial", label: "Grau Especial", rank: 5 },
];

/* ============================================================ */
/* GRAU DA CRIATURA (GRAU DO FEITICEIRO)                        */
/* ============================================================ */
/* Nove degraus (autor, 2026-08-19). O grau NÃO é campo da ficha:
   sai do ND por faixa, e a última faixa não fecha, porque o ND do
   Afty não tem teto.

   ⚠ `rank` PARA NO 5 de propósito (decisão do autor, 2026-08-19).
   Ele é o número que as fórmulas leem, e não a posição na escada:
   quem soma `rank` (o orçamento de Perícias e TR, e a variável `grau`
   do DSL) continua com o mesmo teto de antes, então os quatro degraus
   acima do Semi-Grau Especial são nome e faixa, e não número novo.
   Para comparar dois graus, use `ordem`, que é a posição de verdade. */

export const AFTY_GRAUS_CRIATURA = [
  { value: "quarto",         label: "Quarto Grau",          ordem: 1, rank: 1, ndMin: 1 },
  { value: "terceiro",       label: "Terceiro Grau",        ordem: 2, rank: 2, ndMin: 5 },
  { value: "segundo",        label: "Segundo Grau",         ordem: 3, rank: 3, ndMin: 9 },
  { value: "primeiro",       label: "Primeiro Grau",        ordem: 4, rank: 4, ndMin: 13 },
  { value: "semiEspecial",   label: "Semi-Grau Especial",   ordem: 5, rank: 5, ndMin: 17 },
  { value: "baixoEspecial",  label: "Baixo Grau Especial",  ordem: 6, rank: 5, ndMin: 21 },
  { value: "altoEspecial",   label: "Alto Grau Especial",   ordem: 7, rank: 5, ndMin: 26 },
  { value: "calamidade",     label: "Calamidade",           ordem: 8, rank: 5, ndMin: 31 },
  { value: "divino",         label: "Divino",               ordem: 9, rank: 5, ndMin: 36 },
];

/** Grau da criatura pela faixa de ND (autor, 2026-08-19). */
export function grauFeiticeiro(nd) {
  const n = Math.max(1, nd ?? 1);
  // Do mais alto para o mais baixo: o primeiro que couber é o grau.
  for (let i = AFTY_GRAUS_CRIATURA.length - 1; i >= 0; i--) {
    if (n >= AFTY_GRAUS_CRIATURA[i].ndMin) return AFTY_GRAUS_CRIATURA[i];
  }
  return AFTY_GRAUS_CRIATURA[0];
}

/* ============================================================ */
/* GRAU PARA CÁLCULO (redução por encantamento)                 */
/* ============================================================ */
/* Ficha de CRIATURA (autor, 2026-08-01): encantamento em arma, escudo ou
   uniforme não é recomendado para criatura, e o preço dele é o grau. Cada
   encantamento escolhido desce UM degrau na hora de calcular Dano, Acerto,
   Defesa e RD. Uma arma de Grau Especial com um encantamento calcula como
   Primeiro Grau, com dois calcula como Segundo, e assim por diante.

   Duas coisas ficam DE FORA da conta:
     • A Habilidade Única do Grau Especial (autor). Ela não é encantamento e
       não desce nada, e o `grau` que a expressão dela lê é o REAL.
     • Quantos encantamentos o item aceita, que segue vindo do grau real
       (faEncantamentosPermitidos). Se descesse junto, a conta se morderia:
       pegar um encantamento cortaria o limite que autorizou pegá-lo. */

/** Rank do grau depois da redução por encantamento. Piso 0, que é "sem grau"
    e não soma nada em lugar nenhum. */
export function grauRankCalculo(grauValue, nEncantamentos = 0) {
  const rank = AFTY_GRAUS.find((g) => g.value === grauValue)?.rank ?? 0;
  return Math.max(0, rank - Math.max(0, Math.trunc(nEncantamentos ?? 0)));
}

/** O grau de um rank, ou null no rank 0 (que não é grau nenhum). */
export const grauDoRank = (rank) => AFTY_GRAUS.find((g) => g.rank === rank) ?? null;

/**
 * Defesa de uma armadura vestida (autor, 2026-08-01, segunda passada): o CUSTO
 * dela, mais 1 por grau de Ferramenta. Um Revestimento Robusto (custo 3) de
 * Segundo Grau dá 3 + 3 = 6.
 *
 * ⚠ Substituiu o "+1 fixo para toda armadura" da primeira passada do mesmo dia.
 * A coluna de Defesa da tabela de modificações (Leve +2, Robusto +6) segue sem
 * valer: quem manda é o custo.
 *
 * O Uniforme Comum tem custo 0 (é o inicial), então ele dá 0 de Defesa.
 *
 * `defesaCriatura` no catálogo é a exceção declarada: hoje só Sob Medida a tem,
 * porque ela custa 2 e dá 1 (o benefício dela é em Perícia).
 */
export const defesaDaArmadura = (def, grauDefesa = 0, sistema = undefined) => {
  /* ⚠ NO JOGADOR VALE A COLUNA DO LIVRO, e o grau NÃO soma (autor, 2026-08-31:
     *"você não modificou os Uniformes. Ainda está fornecendo +3 de Defesa o
     Robusto"*). São duas coisas numa:

       1. o Bônus na Defesa é o da tabela (Leve +2, Médio +4, Robusto +6, Sob
          Medida +1), e não o custo da modificação;
       2. o GRAU da Ferramenta não acrescenta Defesa nenhuma. A tabela de grau do
          livro para UNIFORMES tem uma coluna só, "Recebe um Encantamento" — ela
          não tem coluna numérica, ao contrário da de escudos ("RD FÍSICO") e da
          de armas ("Bônus de Arma"). O "+1 por grau" é a régua da CRIATURA,
          escrita pelo autor em 2026-08-01.

     Ver a divergência `defesaUniforme`. */
  if (regraDo(sistema, "defesaUniforme") === "player") return def?.defesa ?? 0;
  return (def?.defesaCriatura ?? def?.custo ?? 0) + Math.max(0, grauDefesa);
};

/* ============================================================ */
/* ORÇAMENTO (INDICATIVO)                                       */
/* ============================================================ */
/* O autor definiu (2026-07-22) que o orçamento é INDICATIVO: a aba
   conta e mostra, mas não bloqueia nada. O livro já prevê itens
   vindos de talento, recompensa, saque e confecção, fora do conjunto
   concedido pelo Colégio. */

/** Equipamento inicial de todo personagem. */
export const EQUIP_INICIAL = {
  custo: { 1: 2 },              // dois equipamentos de custo 1
  uniforme: 1,                  // um uniforme comum
  kits: 1,                      // um kit de ferramentas a sua escolha
  texto: "Dois equipamentos de custo 1 (arma, escudo ou item especial), um uniforme comum e um kit de ferramentas a sua escolha.",
};

/** Conjunto concedido no começo de toda missão, por grau da CRIATURA
    (AFTY_GRAUS_CRIATURA, e não o grau do item).
    `Infinity` no custo 1 é o "Ilimitado" do livro.

    ⚠ A tabela do livro para no Grau Especial, e os quatro degraus criados
    em 2026-08-19 REPETEM essa linha (decisão do autor). Se a tabela real
    chegar, é aqui que ela entra. */
const EQUIP_GANHO_ESPECIAL = { 1: Infinity, 2: 4, 3: 3, 4: 2 };

export const EQUIP_GANHO_POR_GRAU = {
  quarto:        { 1: 2 },
  terceiro:      { 1: 3, 2: 1 },
  segundo:       { 1: 3, 2: 2, 3: 1 },
  primeiro:      { 1: 3, 2: 3, 3: 2, 4: 1 },
  semiEspecial:  EQUIP_GANHO_ESPECIAL,
  baixoEspecial: EQUIP_GANHO_ESPECIAL,
  altoEspecial:  EQUIP_GANHO_ESPECIAL,
  calamidade:    EQUIP_GANHO_ESPECIAL,
  divino:        EQUIP_GANHO_ESPECIAL,
};

export const CUSTOS = [1, 2, 3, 4];

/* ============================================================ */
/* ESPAÇOS E CARREGAMENTO                                       */
/* ============================================================ */

/** Limite de carga = 8 espaços + o dobro do modificador de Força.
    O "-2 por modificador negativo" do livro é a mesma conta: os dois
    exemplos dele (+2 Força dá 12, -1 Força dá 6) batem com esta fórmula. */
export const capacidadeCarga = (modForca) => 8 + 2 * (modForca ?? 0);

/** Sobrecarregado: -5 na Defesa e -4,5m no Deslocamento. */
export const SOBRECARGA_DEFESA = -5;
export const SOBRECARGA_MOVIMENTO = -4.5;

/* Espaços por categoria de Item Especial.
   ⚠ DECISÃO PENDENTE DO AUTOR: o livro diz "Itens consumíveis como
   talismãs e misturas, ocupam meio espaço". "Como" é exemplo, não
   lista fechada, então Fármacos e Espirituais (que também são
   consumidos) entram como meio espaço aqui. Acessórios são vestidos,
   não consumidos, e ficam com 1. Se o autor quiser a leitura literal
   (só talismã e mistura), é só mudar esta tabela. */
export const ESPACOS_POR_CATEGORIA_ITEM = {
  acessorio: 1,
  espiritual: 0.5,
  farmaco: 0.5,
  mistura: 0.5,
  talisma: 0.5,
};

/* ============================================================ */
/* ARMAS · GRUPOS                                               */
/* ============================================================ */

export const ARMA_GRUPOS = [
  { value: "faca",     label: "Faca" },
  { value: "bastao",   label: "Bastão" },
  { value: "espada",   label: "Espada" },
  { value: "pugilato", label: "Pugilato" },
  { value: "haste",    label: "Haste" },
  { value: "machado",  label: "Machado" },
  { value: "chicote",  label: "Chicote" },
  { value: "martelo",  label: "Martelo" },
  { value: "arco",     label: "Arco" },
  { value: "besta",    label: "Besta" },
  { value: "tiro",     label: "Tiro" },
  { value: "dardo",    label: "Dardo" },
];

export const grupoLabel = (v) => ARMA_GRUPOS.find((g) => g.value === v)?.label ?? "Sem grupo";

/* ============================================================ */
/* TIPOS DE DANO                                                 */
/* ============================================================ */
/*
 * OS QUINZE DO LIVRO, e não mais os quatro das armas (autor, 2026-08-31).
 *
 * Verbatim: *"Existem, no sistema, quinze tipos de dano diferentes — divididos
 * em categorias entre físicos, elementais, etéreos e biológicos — que são
 * responsáveis por caracterizar o resultado que ataques e habilidades têm nos
 * seus alvos."*
 *
 * ⚠ ATÉ HOJE ESTA TABELA TINHA QUATRO ENTRADAS e o comentário dela dizia "tipos
 * de dano usados pelas armas", que era honesto sobre a origem e virou mentira
 * assim que outra coisa passou a lê-la. Quem lê hoje: o tipo de dano da arma, o
 * escopo `tipo:` do Motor, o dano da Invocação, a Aura Elemental e a Afinidade
 * Ampliada. As duas últimas pedem um tipo ELEMENTAL e recebiam Cortante,
 * Impacto, Perfurante e Queimante, ou seja, três tipos físicos e um elemento só.
 *
 * ⚠ AS QUATRO CHAVES ANTIGAS FICARAM COMO ESTAVAM (`ct`, `im`, `pf`,
 * `queimante`). Elas estão gravadas em toda arma do catálogo e em toda ficha
 * salva, e renomeá-las por simetria trocaria o tipo de dano de armas existentes
 * por nada.
 *
 * ⚠ DANO NA ALMA ENTRA AQUI porque o livro o lista entre os quinze, e não
 * porque a mecânica dele caiba numa arma. Ele tem canal próprio de RD (`rdAlma`)
 * e um subtipo de Feitiço só dele, e nada disso muda por ele existir na tabela.
 *
 * PERDA DE VIDA não entra: o livro a separa dos tipos de propósito, *"alguns
 * efeitos especiais não causam dano, mas perda de vida"*, e ela não é afetada
 * por redução de dano nem por resistências.
 */
export const TIPOS_DANO = {
  // Físicos
  ct: "Cortante",
  im: "Impacto",
  pf: "Perfurante",
  // Elementais
  acido: "Ácido",
  congelante: "Congelante",
  chocante: "Chocante",
  queimante: "Queimante",
  sonico: "Sônico",
  // Etéreos
  alma: "Dano na Alma",
  energia_reversa: "Energia Reversa",
  energetico: "Energético",
  psiquico: "Psíquico",
  radiante: "Radiante",
  // Biológicos
  necrotico: "Necrótico",
  venenoso: "Venenoso",
};

/**
 * As quatro categorias, com os tipos de cada uma na ordem do livro.
 *
 * Existem porque REGRA CITA CATEGORIA, e não a lista: a Aura Elemental diz
 * *"escolher um tipo de dano da categoria Elementais"* e a Afinidade Ampliada
 * diz *"você escolhe um tipo de dano elemental"*. Sem a categoria no dado, cada
 * regra dessas teria de repetir os cinco nomes à mão, e a lista envelheceria
 * numa delas no dia em que um Addon acrescentasse um elemento.
 */
export const CATEGORIAS_DANO = [
  { id: "fisico",    nome: "Físicos",    tipos: ["ct", "im", "pf"] },
  { id: "elemental", nome: "Elementais", tipos: ["acido", "congelante", "chocante", "queimante", "sonico"] },
  { id: "etereo",    nome: "Etéreos",    tipos: ["alma", "energia_reversa", "energetico", "psiquico", "radiante"] },
  { id: "biologico", nome: "Biológicos", tipos: ["necrotico", "venenoso"] },
];

/* Tipo de dano que um Addon trouxe e declarou numa categoria. Fica fora do
   `CATEGORIAS_DANO`, que é o dado do livro, e o `tiposDeDanoDaCategoria` junta os
   dois na leitura. */
const CATEGORIA_EXTRA = {};

/**
 * Os tipos de uma categoria, como `[{ id, label }]`, já com o rótulo VIVO.
 *
 * Lê o `TIPOS_DANO` na hora em vez de guardar os rótulos: um Addon pode trocar
 * o rótulo de um tipo existente (acrescentar com o mesmo `value`), e uma cópia
 * congelada mostraria o nome antigo.
 */
export function tiposDeDanoDaCategoria(categoriaId) {
  const doLivro = CATEGORIAS_DANO.find((c) => c.id === categoriaId)?.tipos ?? [];
  const deAddon = Object.entries(CATEGORIA_EXTRA)
    .filter(([, cat]) => cat === categoriaId)
    .map(([id]) => id);
  return [...doLivro, ...deAddon]
    .filter((id) => TIPOS_DANO[id] != null)
    .map((id) => ({ id, label: TIPOS_DANO[id] }));
}

/** A categoria de um tipo, ou `null` para o que um Addon trouxe sem declarar. */
export const categoriaDoTipoDano = (tipoId) =>
  CATEGORIAS_DANO.find((c) => c.tipos.includes(tipoId))?.id ?? CATEGORIA_EXTRA[tipoId] ?? null;

/* ============================================================ */
/* ADDONS: Tipo de Dano                                          */
/* ============================================================ */
/* Sétima família (2026-08-20), e a PRIMEIRA que é TABELA em vez de catálogo: o
   `TIPOS_DANO` é um objeto `chave -> rótulo`, e não uma lista de entradas. Por
   isso a entrada do addon é `{ value, label }` e a `chave` da família é
   `value`.

   O autor nomeou "Novos Tipos de Dano" como primeiro exemplo do que um Addon
   deve poder fazer.

   ⚠ DUAS estruturas para religar, e a segunda é fácil de esquecer: o objeto e o
   `TIPO_DANO_OK`, que é o `Set` das chaves usado para SANEAR arma custom. Sem
   religar o Set, um tipo de dano de addon existiria na lista e seria rejeitado
   calado na hora de gravar a arma. */

const TIPOS_DANO_BASE = { ...TIPOS_DANO };

function aplicarExtrasTiposDano(extras = []) {
  for (const k of Object.keys(TIPOS_DANO)) delete TIPOS_DANO[k];
  Object.assign(TIPOS_DANO, TIPOS_DANO_BASE);
  /* ⚠ TERCEIRA estrutura para religar, e ela nasceu junto das categorias: o
     mapa de categoria de Addon. Sem limpá-lo, um tipo de dano que saiu com o
     Addon continuaria aparecendo na lista da categoria dele, apontando para um
     rótulo que não existe mais. */
  for (const k of Object.keys(CATEGORIA_EXTRA)) delete CATEGORIA_EXTRA[k];
  for (const e of extras) {
    TIPOS_DANO[e.value] = e.label;
    /* `categoria` é OPCIONAL: um tipo de dano novo não precisa caber nas quatro
       do livro, e quem não declara simplesmente não aparece em regra nenhuma
       que peça categoria (a Aura Elemental, por exemplo). Um id que não é
       categoria conhecida é ignorado em vez de criar uma quinta calada. */
    if (e.categoria && CATEGORIAS_DANO.some((c) => c.id === e.categoria)) {
      CATEGORIA_EXTRA[e.value] = e.categoria;
    }
  }
  TIPO_DANO_OK = new Set(Object.keys(TIPOS_DANO));
}

registrarFamilia("tiposDano", {
  rotulo: "Tipo de Dano",
  chave: "value",
  obrigatorios: ["label"],
  aplicar: aplicarExtrasTiposDano,
  // ⚠ NÃO ACEITA REMENDO: o catálogo é um mapa `{ value: label }`, e não uma
  // lista de entradas com campos. Trocar o rótulo de um tipo de dano é
  // acrescentar com o mesmo `value`, que já funciona.
  remendavel: false,
  /* Sem `resolver` nem `idsDaFicha`: tipo de dano não é escolhido em lista na
     ficha, ele é um campo de arma. Um tipo órfão numa arma custom já é aparado
     pelo saneamento do próprio módulo, que é onde essa checagem mora. */
  /* `categoria` é campo OPCIONAL da entrada ("fisico", "elemental", "etereo" ou
     "biologico") e por isso não entra em `obrigatorios`. Ele também fica fora de
     `caminhosDeId`: o valor aponta para uma categoria DO LIVRO, e prefixá-lo com
     o id do pacote faria o tipo novo cair fora de toda categoria, calado.
     Ver `aplicarExtrasTiposDano`. */
});

/* ============================================================ */
/* ARMAS · PROPRIEDADES GERAIS (texto verbatim)                 */
/* ============================================================ */
/* `param` diz o que o valor da propriedade significa na ficha da arma:
     null      -> booleana
     "dado"    -> tamanho de dado ("d10")
     "tipo"    -> tipo de dano ("ct")
     "numero"  -> número solto (Força mínima, número de ataques)
     "alcance" -> par [curto, longo] em metros */

export const ARMA_PROPRIEDADES = [
  { id: "ampla", nome: "Ampla", param: null,
    descricao: "A arma é boa para ataques amplos ou giratórios. Uma vez por rodada, quando atacar com ela, você pode escolher outro alvo adjacente a criatura, caso a Defesa dela seja menor do que o resultado do seu crítico, ela recebe metade do dano causado." },
  { id: "aparar", nome: "Aparar", param: null,
    descricao: "A arma pode ser usada de maneira defensiva, bloqueando ataques. Enquanto empunhando a arma, caso seja treinado, você pode usar uma ação de movimento para posicioná-la defensivamente, recebendo +2 em sua Defesa até o começo do próximo turno." },
  { id: "apunhaladora", nome: "Apunhaladora", param: null,
    descricao: "A arma é boa para apunhalar discretamente. Quando atingir uma criatura desprevenida, a arma causa dano adicional igual ao seu bônus de treinamento." },
  { id: "arremessavel", nome: "Arremessável", param: "alcance",
    descricao: "A arma pode ser usada em ataques de arremesso na distância especificada juntamente dos traços." },
  { id: "duas_maos", nome: "Duas Mãos", param: null,
    descricao: "A arma só pode ser manuseada de maneira apropriada com as duas mãos." },
  { id: "dupla", nome: "Dupla", param: null,
    descricao: "A arma pode ser usada com Lutando com Duas Armas, Estilo Duplo (e similares) para fazer ataques adicionais, como se fosse uma arma de uma mão e uma arma leve." },
  { id: "emperrar", nome: "Emperrar", param: null,
    descricao: "Em um desastre (1 natural em uma jogada de ataque), a arma emperra. A arma para de funcionar, sendo necessário uma ação comum para fazê-la funcionar novamente." },
  { id: "energica", nome: "Enérgica", param: null,
    descricao: "A arma acumula impulso para ficar mais poderosa. Quando realizar mais de um ataque com ela no mesmo turno, o segundo ataque recebe um bônus de dano igual à quantidade de dados de dano da arma. A cada outro ataque subsequente o bônus de dano aumenta em +1." },
  { id: "especial", nome: "Especial", param: null,
    descricao: "A arma possui um traço único dela." },
  /* ⚠ A ESTABILIDADE NÃO ESTÁ NA LISTA DE PROPRIEDADES DO LIVRO. Ela chegou com
     o padrão de criação de armas do autor, em 2026-09-09, e está aqui pela mesma
     razão da Alcance no fim desta lista: existe, é usada, e não ter entrada a
     tornaria immarcável. O padrão só escreve a conta de Ponto de Criação dela, e
     o efeito em jogo veio da resposta do autor no mesmo dia: *"Estabilidade é a
     mesma coisa que Pesada, só que para Destreza"*. O texto abaixo é o da Pesada
     com o atributo trocado, e nada além disso.

     ⚠ ELA NÃO AUMENTA O ESPAÇO DA ARMA, e essa é a única diferença entre as duas
     na hora de render PC. Ver `afty-criacao-armas.js`. */
  { id: "estabilidade", nome: "Estabilidade", param: "numero",
    descricao: "A arma requer uma Destreza maior para usar. Quando manejando uma arma com estabilidade, caso você não tenha um valor de Destreza igual ou superior ao especificado [X], você recebe desvantagem em rolagens de ataque com ela." },
  { id: "estendida", nome: "Estendida", param: null,
    descricao: "A arma tem um alcance maior. O alcance de seus ataques corpo a corpo com a arma aumenta em 1,5 metros." },
  { id: "fatal", nome: "Fatal", param: "dado",
    descricao: "A arma é perigosa ao atingir o ponto certo. Junto do traço, é especificado um tamanho de dado. Em um acerto crítico, o dado de dano da arma aumenta para esse tamanho listado, o qual é considerado também para calcular o dano adicional do crítico. Caso o dado da arma se torne maior que o dado listado por aumento de níveis de dano, ao invés do normal, adicione 1 dado da categoria indicada no dano do acerto crítico." },
  { id: "fineza", nome: "Fineza", param: null,
    descricao: "A arma tem certa fineza, permitindo-lhe escolher como manejar. Você pode escolher utilizar Destreza ao invés de Força em suas jogadas de ataque e rolagens de dano com a arma." },
  { id: "leve", nome: "Leve", param: null,
    descricao: "Uma arma leve pode ser usada no manuseio de duas armas." },
  { id: "marcial", nome: "Marcial", param: null,
    descricao: "A arma é integrada ao uso do corpo, podendo se beneficiar de diversas habilidades de caminhos focados em formar um Lutador." },
  { id: "modular", nome: "Modular", param: "tipo",
    descricao: "A arma pode ser moldada para causar um tipo diferente de dano. Junto do traço, será especificado um tipo de dano, o qual você pode optar por causar em ataques com a arma. Por exemplo, a Adaga tem como dano Perfurante, mas é Modular Ct, podendo causar dano cortante." },
  { id: "mortal", nome: "Mortal", param: "dado",
    descricao: "A arma é especialmente mortal. Em um acerto crítico, a arma adiciona um dado de dano adicional do tamanho listado." },
  { id: "oscilante", nome: "Oscilante", param: null,
    descricao: "A arma permite aproveitar um impulso errado em seu próximo ataque. Quando erra um ataque com esta arma você recebe +2 em sua próxima rolagem de ataque realizada antes do final do seu turno." },
  { id: "pesada", nome: "Pesada", param: "numero",
    descricao: "A arma requer uma Força maior para usar. Quando manejando uma arma pesada, caso você não tenha um valor de Força igual ou superior ao especificado [X], você recebe desvantagem em rolagens de ataque com ela." },
  { id: "recarga", nome: "Recarga", param: "numero",
    descricao: "Uma arma com a propriedade Recarga irá exigir o uso de munições. Após realizar um número de ataques [X] você deve gastar uma ação bônus para recarregar a arma. Após recarregada ela pode atirar o mesmo número de vezes até precisar ser recarregada novamente." },
  { id: "versatil", nome: "Versátil", param: null,
    descricao: "Uma arma versátil pode ser manuseada com uma mão ou com duas, modificando seu dano de acordo com a maneira usada. O primeiro dado mostrado é o dano com uma mão e o segundo é quando a arma é segurada com duas mãos." },
  // "Alcance" não está na lista de propriedades do livro, mas aparece na
  // tabela das armas a distância e de arremesso. O parágrafo de fechamento
  // da seção é a definição dela.
  { id: "alcance", nome: "Alcance", param: "alcance",
    descricao: "O alcance de uma arma é listado em metros nas suas propriedades, caso seja uma arma a distância, de arremesso ou que possua a propriedade arremessável. Por padrão, uma arma corpo-a-corpo tem o seu alcance dependente do tamanho da criatura a manejando. Caso seja uma criatura de tamanho Média, o alcance é de 1,5 metros." },
];

const PROP_BY_ID = Object.fromEntries(ARMA_PROPRIEDADES.map((p) => [p.id, p]));
export const getPropriedade = (id) => PROP_BY_ID[id] ?? null;

/** Rótulo de UMA propriedade com o parâmetro dela ("Pesada 14", "Fatal d10"). */
export function rotuloPropriedade(id, valor) {
  const p = PROP_BY_ID[id];
  const nome = p?.nome ?? id;
  if (valor === true || valor == null) return nome;
  if (Array.isArray(valor)) return `${nome} ${valor.map((v) => `${v}m`).join(" / ")}`;
  return `${nome} ${valor}`;
}

/**
 * Propriedades de uma arma prontas para exibição, na ordem do catálogo.
 * `especial: true` não vira linha: o texto próprio dela já é mostrado à parte.
 */
export function propriedadesDaArma(def, ferramenta = null) {
  const props = { ...(def?.props ?? {}) };
  const encantamentos = (ferramenta?.encantamentos ?? []).filter((e) => e.atende);
  const afiada = encantamentos.some((e) => e.id === "enc_arma_afiada");
  const defensora = encantamentos.some((e) => e.id === "enc_arma_defensora");
  if (afiada) {
    const atual = dadoDePropriedade(props.fatal);
    const faces = atual ? Number(atual.slice(2)) : 0;
    props.fatal = "1d" + (faces ? Math.min(12, faces + 2) : 8);
  }
  if (defensora) props.aparar = true;
  return ARMA_PROPRIEDADES
    .filter((p) => p.id !== "especial" && props[p.id] != null && props[p.id] !== false)
    .map((p) => ({ id: p.id, nome: p.nome, valor: props[p.id], rotulo: rotuloPropriedade(p.id, props[p.id]), descricao: p.descricao,
      ...(p.id === "aparar" ? { bonusDefesa: defensora && def?.props?.aparar ? 3 : 2 } : {}),
      ...((p.id === "fatal" && afiada) || (p.id === "aparar" && defensora) ? { concedida: true } : {}),
    }));
}

/**
 * A arma pode virar Arma Dedicada (Lutador 2°)? O texto: "as quais não podem
 * possuir as propriedades Duas Mãos ou Pesada, exceto caso já possuam a
 * propriedade Marcial".
 */
export function podeSerArmaDedicada(def) {
  const p = def?.props ?? {};
  if (p.marcial) return true;
  return !p.duas_maos && p.pesada == null;
}

/**
 * Alcance da arma, em metros. Vem da propriedade `alcance` (armas a distância)
 * ou de `arremessavel`. Arma corpo a corpo sem nenhuma das duas devolve null:
 * o alcance dela depende do tamanho de quem maneja, e não é da arma.
 *
 * Uma arma de addon pode declarar `alcancePorTreino`, no formato
 * `{ "2": [30, 60], "3": [60, 120] }`. Vale o maior degrau que não passe do
 * Bônus de Treinamento, e acima do último a arma conserva o último alcance.
 * O catálogo cru continua declarando só `props.alcance`.
 */
export function alcanceDaArma(def, bonusTreinamento = 0, grauFerramenta = null) {
  if (def?.categoria === "corpo" && Number.isFinite(def.alcanceCorpo) && def.alcanceCorpo >= 0) {
    return { curto: def.alcanceCorpo, longo: def.alcanceCorpo, texto: `${def.alcanceCorpo}m` };
  }
  let a = def?.props?.alcance ?? def?.props?.arremessavel;
  /* A arma criada pela conta do guia Criação de Equipamentos traz o alcance de
     cada grau da FERRAMENTA (autor, 2026-09-14). Sem Ferramenta vale o
     `props.alcance`, que já é o do 4° Grau. O grau é o REAL, e não o de cálculo:
     a descida por encantamento da criatura é preço de Acerto, Dano, Defesa e RD. */
  const porGrau = def?.alcancePorGrau?.[grauFerramenta];
  if (Array.isArray(porGrau)) a = porGrau;
  const porTreino = def?.alcancePorTreino;
  if (porTreino && typeof porTreino === "object" && !Array.isArray(porTreino)) {
    const treino = Math.max(0, Math.trunc(Number(bonusTreinamento) || 0));
    let melhor = -1;
    for (const [chave, alcance] of Object.entries(porTreino)) {
      const degrau = Math.trunc(Number(chave));
      if (degrau >= 0 && degrau <= treino && degrau >= melhor && Array.isArray(alcance)) {
        melhor = degrau;
        a = alcance;
      }
    }
  }
  if (!Array.isArray(a)) return null;
  const curto = Number(a[0]);
  const longo = Number(a[1] ?? a[0]);
  if (!Number.isFinite(curto) || !Number.isFinite(longo) || curto < 0 || longo < curto) return null;
  return {
    curto,
    longo,
    texto: a.length > 1 ? `${curto}m / ${longo}m` : `${curto}m`,
  };
}

/* ============================================================ */
/* ARMAS · PROPRIEDADES ESPECIAIS (texto verbatim)              */
/* ============================================================ */
/* Cada uma pertence a uma arma (ou a um conjunto delas). O id casa com
   o id da arma que a usa. O Chicote é referenciado por três armas. */

export const ARMA_ESPECIAIS = [
  { id: "adagas_duplas", nome: "Adagas Duplas",
    descricao: "Sendo duas adagas ligadas uma à outra e presas ao portador, você não pode ser desarmado. Além disso, contam como uma única arma de duas mãos." },
  { id: "alabarda", nome: "Alabarda",
    descricao: "De lâmina curva e amplo alcance, concede +2 em testes da manobra Derrubar." },
  { id: "bazuca", nome: "Bazuca",
    descricao: "Ao atacar um inimigo, compare seu teste contra a Defesa de todos os alvos a 7,5 metros do alvo original, causando o dano do ataque a todos cujo seu teste superar a Defesa. Recarregar uma bazuca custa uma Ação Completa. As munições da bazuca tem Custo e Espaço 1." },
  { id: "chakram", nome: "Chakram",
    descricao: "Feito para facilmente retornar ao portador. Sempre que realiza um ataque de arremesso com o Chakram a arma retorna para sua mão após o ataque." },
  { id: "chicote", nome: "Chicote",
    descricao: "Você pode usar a manobra Agarrar mesmo com a mão ocupada pelo chicote, desde que o alvo esteja dentro do seu alcance com a arma. Você recebe +2 em testes de Agarrar usando o chicote." },
  { id: "chicote_de_corrente", nome: "Chicote de Corrente",
    descricao: "Pesado e robusto, possui o traço especial de chicote. Além disso, como uma ação bônus você pode enrolar a corrente em volta do cabo de uma arma corpo a corpo que esteja empunhando. Enquanto uma arma está acoplada a uma corrente você passa a poder utilizar o alcance do chicote e efeito de crítico dele para os ataques dela e você ocupa duas mãos para se beneficiar deste efeito. Tirar uma corrente de uma arma gasta outra ação bônus." },
  { id: "chicote_espinhento", nome: "Chicote Espinhento",
    descricao: "Devido a sua estrutura, o chicote espinhento causa 1d6 de dano cortante e 1d6 de dano perfurante. Ao subir o nível de dano de um chicote espinhento, sobe-se o nível de cada dado individualmente. Apenas o menor RD/Resistência é contado para efeitos de diminuição de dano. Ele possui o traço especial de chicote." },
  { id: "dardo", nome: "Dardo",
    descricao: "O dardo é especialmente efetivo para aplicar venenos. Se o dardo atingir uma criatura, enquanto coberto por veneno, a CD do veneno aumenta em +2." },
  { id: "escopeta", nome: "Escopeta",
    descricao: "Ao realizar um ataque com uma escopeta, além do alvo original, criaturas em um cone de 3 metros a sua frente também são afetadas. Compare o resultado de sua jogada de ataque com a Defesa de cada uma das criaturas na área. Você causa dano igual aos dados de dano da arma em todas aquelas em que acertar. Recarregar uma escopeta custa uma ação comum." },
  { id: "espada_de_gancho", nome: "Espada de Gancho",
    descricao: "Um modelo específico e peculiar de espadas, cuja ponta tem forma de gancho. Ao acertar um ataque você pode puxar o alvo 1,5 metros na sua direção, não podendo entrar no quadrado. Caso você esteja equipando duas, as duas espadas de gancho passam a receber o traço Estendida." },
  { id: "espada_colossal", nome: "Espada Colossal",
    descricao: "Uma espada de tamanho excessivo, naturalmente mais forte. Como o efeito de Amplo, mas escolha uma terceira criatura adjacente ao alvo do primeiro ataque para também sofrer os efeitos." },
  { id: "faixas", nome: "Faixas",
    descricao: "Simples faixas enroladas na mão do portador. As faixas não são consideradas armas, mas sim equipamentos, e ataques realizados com elas são considerados como ataques desarmados, possuindo o mesmo dano deles e se beneficiando de habilidades que afetam esse tipo de ataque. Você pode utilizar uma ou duas faixas, embora o item seja um conjunto. Embora não sejam consideradas armas, você pode transformar Faixas em Ferramentas Amaldiçoadas, recebendo os benefícios comuns da tabela para armas." },
  { id: "kusarigama", nome: "Kusarigama",
    descricao: "A kusarigama permite o uso tanto da foice, que causa dano cortante quanto do peso, que causa dano de impacto. Uma kusarigama concede +2 em testes de manobra. Ao subir o nível de dano de uma kusarigama, sobe-se o nível de cada dado individualmente." },
  { id: "leque", nome: "Leque",
    descricao: "Você pode alternar entre usar o leque fechado, que causa dano de impacto, ou o leque aberto, que causa dano cortante. Alternar dentro de combate é uma ação livre. Enquanto fechado, conta como parte do grupo bastão; enquanto aberto, conta como parte do grupo faca. O leque também concede +2 em testes de Enganação para Fintar." },
  { id: "manoplas", nome: "Manoplas",
    descricao: "Manoplas que ocupam completamente as duas mãos. Contam como arma para todos os efeitos, mas usam do seu dano desarmado base para ser aplicado. É possível carregar itens e agarrar e levantar pessoas enquanto usa as manoplas, mas não é possível manejar outras armas. Seu dano desarmado aumenta em 1 nível para cada 2 no seu modificador de força." },
  { id: "metralhadora", nome: "Metralhadora",
    descricao: "Uma metralhadora possui uma cadência superior de disparo. Quando realizar um ataque com a metralhadora, você pode também utilizar a sua ação bônus para realizar um ataque adicional, consumindo mais uma munição. Utiliza uma ação comum para recarregar." },
  { id: "rede", nome: "Rede",
    descricao: "Caso acerte um ataque com uma rede, o alvo recebe a condição Enredado. Uma criatura enredada dessa maneira pode tentar escapar como uma Ação Completa, realizando um teste de Atletismo ou Acrobacia com CD20. Uma rede pode também ser atacada, possuindo 5 Pontos de Vida e, caso destruída, a criatura presa é solta." },
  { id: "soco_ingles", nome: "Soco Inglês",
    descricao: "Um soco inglês destrutivo, colocado em uma mão. Conta como arma para todos os efeitos, mas usa do seu dano desarmado para ser aplicado. É possível agarrar e levantar pessoas enquanto usa o soco inglês, mas não é possível manejar outras armas ou itens. Enquanto usando soco inglês, seus ataques com ele também aplicam os efeitos críticos do grupo Faca e testes de resistência para resistir a efeitos de crítico têm a CD aumentada em 1 para cada 2 no modificador de força ou destreza." },
];

const ESPECIAL_BY_ID = Object.fromEntries(ARMA_ESPECIAIS.map((e) => [e.id, e]));
export const getEspecial = (id) => ESPECIAL_BY_ID[id] ?? null;

/**
 * O texto do traço Especial de uma arma, venha ela do livro ou da bancada.
 * A arma do livro responde pelo id de `ARMA_ESPECIAIS`, e a arma criada responde
 * por si (`especialTexto`), que é o que a bancada guarda. Sem traço, vazio.
 */
export function textoEspecialDaArma(def) {
  if (!def) return "";
  if (typeof def.especialTexto === "string" && def.especialTexto.trim()) return def.especialTexto.trim();
  return def.especial ? getEspecial(def.especial)?.descricao ?? "" : "";
}

/* ============================================================ */
/* ARMAS · CATÁLOGO                                             */
/* ============================================================ */
/* Shape do dano:
     { dado, tipo }                    simples
     { dado, duasMaos, tipo }          versátil (o "/" da tabela)
     { dados: [{dado,tipo}, ...] }     dois dados de tipos diferentes
     { desarmado: true }               usa o dano desarmado do personagem
     null                              não causa dano

   ⚠ O "X/Y" da coluna DANO tem dois sentidos e a regra é: se a arma tem
   a propriedade `versatil`, é uma mão / duas mãos. Se não tem (só o
   Chicote Espinhento e a Kusarigama), são dois dados de tipos
   diferentes, e o tipo de cada um vem do texto especial delas, porque a
   coluna da tabela ficou sem tipo.

   ⚠ ESPAÇOS: a tabela é a autoridade. A regra geral ("armas de duas mãos
   ocupam dois espaços") é só o default de item sem valor declarado, e o
   próprio livro manda conferir a descrição. Por isso Manoplas e
   Kusarigama ficam em 1 mesmo sendo de duas mãos, confirmado pelo autor. */

export const ARMAS = [
  /* ---------- SIMPLES · corpo a corpo ---------- */
  { id: "arm_adaga", nome: "Adaga", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", tipo: "pf" }, critico: 18, espacos: 1, custo: 1, grupo: "faca",
    props: { apunhaladora: true, arremessavel: [6, 18], fineza: true, leve: true, marcial: true, modular: "ct" } },
  { id: "arm_bastao", nome: "Bastão", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", duasMaos: "1d8", tipo: "im" }, critico: 19, espacos: 2, custo: 1, grupo: "bastao",
    props: { ampla: true, dupla: true, marcial: true, versatil: true } },
  { id: "arm_clava", nome: "Clava", classe: "simples", categoria: "corpo",
    dano: { dado: "1d8", duasMaos: "1d10", tipo: "im" }, critico: 20, espacos: 1, custo: 1, grupo: "bastao",
    props: { versatil: true } },
  { id: "arm_espada_curta", nome: "Espada Curta", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", tipo: "ct" }, critico: 19, espacos: 1, custo: 1, grupo: "espada",
    props: { fineza: true, leve: true, marcial: true, modular: "pf" } },
  { id: "arm_faixas", nome: "Faixas", classe: "simples", categoria: "corpo",
    dano: { desarmado: true }, critico: null, espacos: 1, custo: 1, grupo: "pugilato",
    props: { especial: true }, especial: "faixas",
    // O texto diz que Faixas não são armas, e sim equipamentos. Ficam na
    // tabela de armas mesmo assim (autor, 2026-07-22) porque contam como
    // arma para Ferramenta Amaldiçoada.
    contaComoArma: false },
  { id: "arm_foice", nome: "Foice", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", tipo: "ct" }, critico: 19, espacos: 1, custo: 1, grupo: "haste",
    props: { fineza: true, leve: true, marcial: true } },
  { id: "arm_lanca", nome: "Lança", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", duasMaos: "1d8", tipo: "pf" }, critico: 19, espacos: 1, custo: 1, grupo: "haste",
    props: { arremessavel: [6, 18], estendida: true, versatil: true } },
  { id: "arm_leque", nome: "Leque", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", tipo: "im" }, critico: 18, espacos: 1, custo: 1, grupo: null,
    props: { fineza: true, energica: true, leve: true, especial: true }, especial: "leque" },
  { id: "arm_machado", nome: "Machado", classe: "simples", categoria: "corpo",
    dano: { dado: "1d8", duasMaos: "1d10", tipo: "ct" }, critico: 20, espacos: 1, custo: 1, grupo: "machado",
    props: { versatil: true } },
  { id: "arm_mangual", nome: "Mangual", classe: "simples", categoria: "corpo",
    dano: { dado: "1d8", tipo: "im" }, critico: 20, espacos: 1, custo: 1, grupo: "chicote",
    props: { ampla: true, energica: true } },
  { id: "arm_manoplas", nome: "Manoplas", classe: "simples", categoria: "corpo",
    dano: { desarmado: true }, critico: null, espacos: 1, custo: 2, grupo: "pugilato",
    props: { aparar: true, duas_maos: true, dupla: true, especial: true, pesada: 16 }, especial: "manoplas" },
  { id: "arm_martelo", nome: "Martelo", classe: "simples", categoria: "corpo",
    dano: { dado: "1d8", duasMaos: "1d10", tipo: "im" }, critico: 20, espacos: 1, custo: 1, grupo: "martelo",
    props: { versatil: true } },
  { id: "arm_soco_ingles", nome: "Soco Inglês", classe: "simples", categoria: "corpo",
    dano: { desarmado: true }, critico: null, espacos: 1, custo: 2, grupo: "pugilato",
    props: { energica: true, especial: true, fineza: true, marcial: true }, especial: "soco_ingles" },
  { id: "arm_tridente", nome: "Tridente", classe: "simples", categoria: "corpo",
    dano: { dado: "1d6", duasMaos: "1d8", tipo: "pf" }, critico: 19, espacos: 1, custo: 1, grupo: "haste",
    props: { arremessavel: [6, 18], estendida: true, versatil: true } },

  /* ---------- SIMPLES · a distância ---------- */
  { id: "arm_arco_curto", nome: "Arco Curto", classe: "simples", categoria: "distancia",
    dano: { dado: "1d6", tipo: "pf" }, critico: 19, espacos: 2, custo: 1, grupo: "arco",
    props: { duas_maos: true, mortal: "d10", alcance: [24, 48] } },
  { id: "arm_besta_leve", nome: "Besta Leve", classe: "simples", categoria: "distancia",
    // Grupo corrigido de "Arco" para "Besta" a pedido do autor (2026-07-22),
    // para casar com a Besta Pesada.
    dano: { dado: "1d8", tipo: "pf" }, critico: 19, espacos: 1, custo: 1, grupo: "besta",
    props: { mortal: "d10", leve: true, alcance: [24, 48], recarga: 1 } },
  { id: "arm_pistola", nome: "Pistola", classe: "simples", categoria: "distancia",
    dano: { dado: "1d10", tipo: "pf" }, critico: 20, espacos: 1, custo: 2, grupo: "tiro",
    props: { alcance: [36, 72], emperrar: true, leve: true, recarga: 12 } },

  /* ---------- SIMPLES · arremesso ---------- */
  { id: "arm_azagaia", nome: "Azagaia", classe: "simples", categoria: "arremesso",
    dano: { dado: "1d6", tipo: "pf" }, critico: 20, espacos: 1, custo: 1, grupo: "dardo",
    props: { leve: true, alcance: [12, 24] } },
  { id: "arm_dardo", nome: "Dardo", classe: "simples", categoria: "arremesso",
    dano: { dado: "1d4", tipo: "pf" }, critico: 18, espacos: 1, custo: 1, grupo: "dardo",
    props: { leve: true, alcance: [12, 24], especial: true }, especial: "dardo" },
  { id: "arm_faca_de_arremesso", nome: "Faca de Arremesso", classe: "simples", categoria: "arremesso",
    dano: { dado: "1d6", tipo: "pf" }, critico: 20, espacos: 1, custo: 1, grupo: "faca",
    props: { leve: true, alcance: [12, 24], modular: "ct" } },

  /* ---------- COMPLEXAS · corpo a corpo ---------- */
  { id: "arm_adagas_duplas", nome: "Adagas Duplas", classe: "complexa", categoria: "corpo",
    dano: { dado: "2d4", tipo: "pf" }, critico: 18, espacos: 2, custo: 2, grupo: "faca",
    props: { apunhaladora: true, duas_maos: true, fineza: true, leve: true, marcial: true, modular: "ct", especial: true }, especial: "adagas_duplas" },
  { id: "arm_adaga_de_aparar", nome: "Adaga de Aparar", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d4", tipo: "pf" }, critico: 18, espacos: 1, custo: 1, grupo: "faca",
    props: { aparar: true, apunhaladora: true, fineza: true, leve: true, marcial: true, modular: "ct" } },
  { id: "arm_alabarda", nome: "Alabarda", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d10", tipo: "ct" }, critico: 20, espacos: 2, custo: 2, grupo: "haste",
    props: { duas_maos: true, estendida: true, modular: "pf", pesada: 14, especial: true }, especial: "alabarda" },
  { id: "arm_chicote", nome: "Chicote", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d4", tipo: "ct" }, critico: 19, espacos: 1, custo: 1, grupo: "chicote",
    props: { estendida: true, fineza: true, leve: true, especial: true }, especial: "chicote" },
  { id: "arm_chicote_de_corrente", nome: "Chicote de Corrente", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d6", duasMaos: "1d8", tipo: "im" }, critico: 19, espacos: 2, custo: 2, grupo: "chicote",
    props: { estendida: true, pesada: 14, versatil: true, especial: true }, especial: "chicote_de_corrente" },
  { id: "arm_chicote_espinhento", nome: "Chicote Espinhento", classe: "complexa", categoria: "corpo",
    // Sem `versatil`, então o "1d6/1d6" da tabela são dois dados de tipos
    // diferentes. Os tipos vêm do texto especial (cortante e perfurante).
    dano: { dados: [{ dado: "1d6", tipo: "ct" }, { dado: "1d6", tipo: "pf" }] }, critico: 19, espacos: 1, custo: 3, grupo: "chicote",
    props: { estendida: true, fineza: true, leve: true, especial: true }, especial: "chicote_espinhento" },
  { id: "arm_clava_pesada", nome: "Clava Pesada", classe: "complexa", categoria: "corpo",
    dano: { dado: "2d6", tipo: "im" }, critico: 20, espacos: 2, custo: 2, grupo: "bastao",
    props: { duas_maos: true, pesada: 16, oscilante: true } },
  { id: "arm_corrente_de_aco", nome: "Corrente de Aço", classe: "complexa", categoria: "corpo",
    dano: { dado: "2d4", duasMaos: "2d6", tipo: "im" }, critico: 20, espacos: 2, custo: 1, grupo: "chicote",
    props: { estendida: true, energica: true, pesada: 14, versatil: true } },
  { id: "arm_espada_de_gancho", nome: "Espada de Gancho", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d8", tipo: "ct" }, critico: 20, espacos: 1, custo: 2, grupo: "espada",
    props: { fineza: true, leve: true, marcial: true, especial: true }, especial: "espada_de_gancho" },
  { id: "arm_espada_longa", nome: "Espada Longa", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d8", duasMaos: "1d10", tipo: "ct" }, critico: 20, espacos: 1, custo: 1, grupo: "espada",
    props: { modular: "pf", versatil: true } },
  { id: "arm_katana", nome: "Katana", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d6", duasMaos: "1d8", tipo: "ct" }, critico: 19, espacos: 1, custo: 1, grupo: "espada",
    props: { versatil: true, fatal: "d10", fineza: true } },
  { id: "arm_espada_grande", nome: "Espada Grande", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d12", tipo: "ct" }, critico: 20, espacos: 2, custo: 2, grupo: "espada",
    props: { ampla: true, duas_maos: true, modular: "pf", pesada: 14 } },
  { id: "arm_espada_colossal", nome: "Espada Colossal", classe: "complexa", categoria: "corpo",
    dano: { dado: "2d8", tipo: "ct" }, critico: 20, espacos: 4, custo: 3, grupo: "espada",
    props: { ampla: true, duas_maos: true, modular: "im", pesada: 20, especial: true }, especial: "espada_colossal" },
  { id: "arm_foice_grande", nome: "Foice Grande", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d8", duasMaos: "1d10", tipo: "ct" }, critico: 20, espacos: 2, custo: 2, grupo: "haste",
    props: { ampla: true, versatil: true } },
  { id: "arm_kusarigama", nome: "Kusarigama", classe: "complexa", categoria: "corpo",
    // Idem Chicote Espinhento: sem `versatil`, então são dois dados. Tipos
    // do texto especial (foice cortante, peso de impacto).
    dano: { dados: [{ dado: "1d6", tipo: "ct" }, { dado: "1d6", tipo: "im" }] }, critico: 19, espacos: 1, custo: 2, grupo: "haste",
    props: { duas_maos: true, dupla: true, especial: true, estendida: true, energica: true }, especial: "kusarigama" },
  { id: "arm_lanca_grande", nome: "Lança Grande", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d12", tipo: "pf" }, critico: 20, espacos: 2, custo: 1, grupo: "haste",
    props: { duas_maos: true, energica: true, estendida: true, pesada: 14 } },
  { id: "arm_machado_grande", nome: "Machado Grande", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d10", tipo: "ct" }, critico: 20, espacos: 2, custo: 1, grupo: "machado",
    props: { ampla: true, duas_maos: true, pesada: 16 } },
  { id: "arm_martelo_grande", nome: "Martelo Grande", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d12", tipo: "im" }, critico: 20, espacos: 2, custo: 1, grupo: "martelo",
    props: { duas_maos: true, pesada: 16 } },
  { id: "arm_nunchaku", nome: "Nunchaku", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d8", tipo: "im" }, critico: 19, espacos: 1, custo: 1, grupo: "bastao",
    props: { dupla: true, energica: true, fineza: true, marcial: true } },
  { id: "arm_nunchaku_pesado", nome: "Nunchaku Pesado", classe: "complexa", categoria: "corpo",
    dano: { dado: "2d6", tipo: "im" }, critico: 20, espacos: 2, custo: 2, grupo: "bastao",
    props: { duas_maos: true, dupla: true, estendida: true, marcial: true, pesada: 14, energica: true } },
  { id: "arm_rapieira", nome: "Rapieira", classe: "complexa", categoria: "corpo",
    dano: { dado: "1d8", tipo: "pf" }, critico: 19, espacos: 1, custo: 1, grupo: "espada",
    props: { fineza: true, mortal: "d10" } },

  /* ---------- COMPLEXAS · a distância ---------- */
  { id: "arm_arco_longo", nome: "Arco Longo", classe: "complexa", categoria: "distancia",
    dano: { dado: "1d10", tipo: "pf" }, critico: 19, espacos: 2, custo: 1, grupo: "arco",
    props: { duas_maos: true, mortal: "d12", alcance: [30, 60] } },
  { id: "arm_bazuca", nome: "Bazuca", classe: "complexa", categoria: "distancia",
    dano: { dado: "3d12", tipo: "im" }, critico: 19, espacos: 4, custo: 4, grupo: "tiro",
    props: { alcance: [9, 18], duas_maos: true, emperrar: true, recarga: 1, especial: true, pesada: 16 }, especial: "bazuca" },
  { id: "arm_besta_pesada", nome: "Besta Pesada", classe: "complexa", categoria: "distancia",
    dano: { dado: "1d12", tipo: "pf" }, critico: 20, espacos: 2, custo: 1, grupo: "besta",
    props: { pesada: 14, alcance: [45, 90], recarga: 1, mortal: "d12" } },
  { id: "arm_escopeta", nome: "Escopeta", classe: "complexa", categoria: "distancia",
    dano: { dado: "2d6", tipo: "pf" }, critico: 20, espacos: 2, custo: 2, grupo: "tiro",
    props: { alcance: [9, 18], duas_maos: true, emperrar: true, especial: true, recarga: 2 }, especial: "escopeta" },
  { id: "arm_metralhadora", nome: "Metralhadora", classe: "complexa", categoria: "distancia",
    dano: { dado: "1d12", tipo: "pf" }, critico: 19, espacos: 4, custo: 3, grupo: "tiro",
    props: { alcance: [30, 60], duas_maos: true, emperrar: true, especial: true, recarga: 30 }, especial: "metralhadora" },
  { id: "arm_rifle", nome: "Rifle", classe: "complexa", categoria: "distancia",
    dano: { dado: "2d8", tipo: "pf" }, critico: 20, espacos: 2, custo: 2, grupo: "tiro",
    props: { alcance: [60, 120], duas_maos: true, emperrar: true, recarga: 20 } },
  { id: "arm_rifle_de_precisao", nome: "Rifle de Precisão", classe: "complexa", categoria: "distancia",
    dano: { dado: "2d10", tipo: "pf" }, critico: 19, espacos: 4, custo: 3, grupo: "tiro",
    props: { alcance: [120, 240], duas_maos: true, emperrar: true, recarga: 5 } },

  /* ---------- COMPLEXAS · arremesso ---------- */
  { id: "arm_chakram", nome: "Chakram", classe: "complexa", categoria: "arremesso",
    dano: { dado: "2d4", tipo: "ct" }, critico: 20, espacos: 1, custo: 1, grupo: "faca",
    props: { arremessavel: [12, 24], especial: true, leve: true }, especial: "chakram" },
  { id: "arm_kunai", nome: "Kunai", classe: "complexa", categoria: "arremesso",
    dano: { dado: "1d6", tipo: "pf" }, critico: 19, espacos: 1, custo: 1, grupo: "dardo",
    props: { apunhaladora: true, arremessavel: [9, 18], fineza: true, leve: true } },
  { id: "arm_rede", nome: "Rede", classe: "complexa", categoria: "arremesso",
    dano: null, critico: null, espacos: 1, custo: 2, grupo: null,
    props: { alcance: [9, 27], especial: true }, especial: "rede" },
  { id: "arm_shuriken", nome: "Shuriken", classe: "complexa", categoria: "arremesso",
    dano: { dado: "1d4", tipo: "ct" }, critico: 18, espacos: 1, custo: 1, grupo: "dardo",
    props: { arremessavel: [12, 24], mortal: "d8", leve: true } },
];

/* Armas próprias de addon entram no mesmo catálogo das armas do livro. O
   pacote só fornece a definição. Adicionar, equipar, calcular dano e aplicar
   os efeitos continua sendo trabalho dos mecanismos normais de equipamento. */
const ARMAS_BASE = ARMAS.slice();

function aplicarExtrasArmas(extras = [], remendos = null) {
  ARMAS.splice(0, ARMAS.length, ...remendarLista(ARMAS_BASE, remendos), ...extras);
}

aplicarExtrasArmas();

registrarFamilia("armas", {
  rotulo: "Arma",
  chave: "id",
  obrigatorios: ["nome", "classe", "categoria", "espacos", "custo"],
  caminhosDeId: ["requerEstado"],
  aplicar: aplicarExtrasArmas,
  basicos: () => ARMAS_BASE,
  validador: validarCatalogoEquipamentos,
  resolver: (id) => getEquipamento("arma", id),
  idsDaFicha: (c) => (Array.isArray(c?.equipamentos?.itens) ? c.equipamentos.itens : [])
    .filter((e) => e?.tipo === "arma")
    .map((e) => e.refId),
});

/* ============================================================ */
/* PROFICIÊNCIA DE ARMA                                          */
/* ============================================================ */
/*
 * O que cada token de `treinamentos.armas` de uma Especialização recorta do
 * catálogo de armas. As Classes declaram `["simples", "marciais"]` e afins, e é
 * aqui que essas palavras viram um filtro de verdade.
 *
 * ⚠ AS TRÊS PALAVRAS FALAM DE EIXOS DIFERENTES DO CATÁLOGO, e foi isso que
 * segurou a ligação até 2026-08-30:
 *
 *   simples    a CLASSE da arma (simples ou complexa)
 *   marciais   a PROPRIEDADE `marcial`, e NÃO a classe complexa
 *   distancia  a CATEGORIA, e conta arremesso junto
 *   todas      qualquer arma
 *
 * ⚠ "Marciais" É A PROPRIEDADE (autor, 2026-08-30). São 10 armas, cinco simples
 * e cinco complexas, e o Lutador alcança 25 das 52. A outra leitura, de que
 * "marcial" fosse só outro nome para "complexa", daria 52 ao Lutador e o
 * tornaria idêntico ao Combatente, que é justamente quem o livro descreve como
 * "Todas as armas". Duas Classes escritas diferente não podem recortar igual.
 *
 * ⚠ "A Distância" INCLUI ARREMESSO (autor, 2026-08-30), então o recorte é "toda
 * arma que não seja corpo a corpo". No catálogo são dois valores de categoria, e
 * juntá-los aqui evita que cada leitor lembre de somar os dois, que é o mesmo
 * desenho do campo `distancia` já montado no `armasParaDano`.
 */
export const TREINO_ARMA_FILTRO = {
  todas: () => true,
  simples: (a) => a?.classe === "simples",
  marciais: (a) => !!a?.props?.marcial,
  distancia: (a) => a?.categoria === "distancia" || a?.categoria === "arremesso",
};

/**
 * A Especialização treina esta arma?
 *
 * `tokens` é o `armas` de `treinamentosDasEspecializacoes`. Token desconhecido
 * (de um Addon que invente um recorte) devolve `false` em vez de quebrar, e é a
 * mesma convenção do resto do sistema: uma palavra errada no catálogo tira o
 * bônus, e não derruba o criador de fichas.
 */
export const armaTreinadaPor = (arma, tokens = []) =>
  (Array.isArray(tokens) ? tokens : [])
    .some((t) => TREINO_ARMA_FILTRO[t]?.(arma) === true);

export const ARMA_CATEGORIAS = [
  { value: "corpo",     label: "Corpo a Corpo" },
  { value: "distancia", label: "A Distância" },
  { value: "arremesso", label: "De Arremesso" },
];

/* ============================================================ */
/* O TEXTO ESPECIAL DE UMA ARMA, QUANDO ELE É NÚMERO             */
/* ============================================================ */
/* A chave é o `especial` da arma, e o valor é o que ela concede ao Motor
   enquanto estiver EQUIPADA. Nasceu em 2026-08-08 com as Manoplas, que o autor
   pegou sem efeito nenhum.

   ⚠ Quase todo texto especial NÃO cabe aqui, e é por isso que o mapa é curto: a
   Metralhadora dá um ataque de ação bônus, a Rede aplica Enredado, o Leque
   troca o tipo de dano. Nada disso é canal, é procedimento de mesa. Entra aqui
   só o que é um número somando num canal que já existe.

   As Manoplas e as Faixas são o Ataque Básico (grupo pugilato), então o alvo
   delas é sempre `basico`. */
export const ARMA_ESPECIAL_EFEITOS = {
  // "Seu dano desarmado aumenta em 1 nível para cada 2 no seu modificador de
  // força." Piso em 0: Força ruim não TIRA nível, ela só não dá.
  manoplas: [
    { canal: "nivelDano", alvo: "basico", expr: "max(0, piso(mod_forca / 2))" },
  ],
};

/**
 * Os efeitos do texto especial das armas EQUIPADAS.
 *
 * Recebe as entradas já resolvidas (o que `resolveEquipamentos` devolve em
 * `entradas`, filtrado por `equipado`), e não a ficha crua: quem decide o que
 * está na mão é o equipamento, não o Motor.
 */
export function efeitosEspeciaisDeArma(equipadas = []) {
  const out = [];
  for (const e of Array.isArray(equipadas) ? equipadas : []) {
    // A Propriedade Especial personalizada da arma criada pelo guia Criação de
    // Equipamentos. Ela não tem id de catálogo, então as linhas vêm na própria arma.
    const efs = e?.def?.efeitosEspeciais ?? ARMA_ESPECIAL_EFEITOS[e?.def?.especial];
    if (!efs) continue;
    for (const ef of efs) out.push({ ...ef, origem: e.def.id, nome: e.def.nome });
  }
  return out;
}

/* ============================================================ */
/* ARMAS CRIADAS PELO JOGADOR                                   */
/* ============================================================ */
/* Uma arma custom é uma entrada NO MESMO SHAPE das do catálogo, e é isso que
   faz ela funcionar sem nenhum caso especial no resto do sistema. Ela mora na
   ficha (`creature.armasCustom`) e entra na lista pela `catalogoDoTipo`.

   ⚠ ELA É SANEADA NA LEITURA, e não na escrita. A ficha vem do localStorage e
   pode ter sido editada à mão, importada de outra versão ou salva no meio de um
   formulário. Um `dado` inválido ou um `custo` fora de 1 a 4 quebraria o cálculo
   de orçamento e o de dano em silêncio, então tudo passa por aqui antes de ser
   arma. O preço é uma passada por leitura, e a ficha não tem muitas. */

/**
 * Os dados que uma arma pode ter, que são os degraus da escada de NÍVEIS DE DANO
 * (autor, 2026-09-09): *"Segue o Nível de Dano (1d12 > 1d12 + 1d4 > 1d12 + 1d6 >
 * 1d12 + 1d8 > 1d12 + 1d10 > 2d12 > 2d12 + 1d4 e por ai vai)"*.
 *
 * ⚠ ATÉ AQUI ERAM SEIS DADOS À MÃO, e a lista acabava no `2d6`. Ela não dava
 * conta nem do próprio livro: a Espada Colossal é `2d8`, o Rifle de Precisão é
 * `2d10` e a Bazuca é `3d12`, e nenhuma das três podia ser recriada como arma
 * própria. O buraco apareceu pela criação de armas, quando a opção de limite de
 * Dano não tinha o que comprar numa arma Tática.
 *
 * ⚠ E ELA TINHA SEIS ENTRADAS PARA CINCO NÍVEIS: `1d12` e `2d6` são o MESMO
 * degrau (resultado máximo 12), e a tabela do livro escreve a célula como *"1d12
 * ou 2d6"*.
 *
 * O teto é o `3d12` da Bazuca, que é o maior dado impresso na tabela de armas.
 * A escada continua acima dele, e quem precisar de mais sobe o teto aqui.
 */
const DADO_TETO = "3d12";

export const ARMA_DADOS = ESCADA_DANO
  .slice(nivelDoDado("1d4"), nivelDoDado(DADO_TETO) + 1)
  .map((d) => d.texto);

/**
 * Os dados IMPRESSOS na tabela do livro que a escada escreve de outra forma.
 *
 * Eles não são OFERECIDOS (a lista de cima é a escada, e um nível com dois nomes
 * na mesma lista é escolha falsa), mas continuam ACEITOS: são o dado de armas do
 * catálogo e de toda arma própria salva antes de 2026-09-09. Recusá-los aqui
 * apagaria o dano dessas armas na próxima leitura da ficha.
 */
export const ARMA_DADOS_IMPRESSOS = ["2d4", "2d6", "2d8", "2d10"];

/**
 * O "tamanho de dado" da Fatal e da Mortal: *"Junto do traço, é especificado um
 * tamanho de dado"*. É UM dado, e não um degrau da escada, então esta lista não
 * cresceu junto com a de dano.
 */
export const ARMA_DADOS_PROP = ["1d4", "1d6", "1d8", "1d10", "1d12"];

/** Faixa de crítico. 20 é "só no 20 natural", 18 é a mais larga do livro. */
export const ARMA_CRITICOS = [20, 19, 18];

const DADO_OK = new Set([...ARMA_DADOS, ...ARMA_DADOS_IMPRESSOS]);
let TIPO_DANO_OK = new Set(Object.keys(TIPOS_DANO));
const CATEGORIA_OK = new Set(ARMA_CATEGORIAS.map((c) => c.value));
const GRUPO_OK = new Set(ARMA_GRUPOS.map((g) => g.value));

let armaCustomSeq = 0;

/** Uma arma custom nova, com os padrões de uma arma simples de corpo a corpo. */
export function novaArmaCustom(patch = {}) {
  armaCustomSeq += 1;
  return {
    id: `armc_${Date.now().toString(36)}_${armaCustomSeq}`,
    nome: "",
    classe: "simples",
    categoria: "corpo",
    dano: { dado: "1d6", tipo: "ct" },
    critico: 20,
    espacos: 1,
    custo: 1,
    grupo: "espada",
    props: {},
    ...patch,
  };
}

/** Um número inteiro dentro de uma faixa, ou o padrão. */
const naFaixa = (v, min, max, padrao) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : padrao;
};

/**
 * Saneia UMA propriedade escrita pelo jogador. Devolve `null` quando ela não
 * deve existir, e o valor pronto quando deve.
 *
 * O `param` do catálogo diz o que o valor significa, e cada forma tem a sua
 * validação. Uma propriedade booleana guarda `true` e nada mais.
 */
function saneiaValorProp(id, valor) {
  const def = PROP_BY_ID[id];
  if (!def || valor == null || valor === false) return null;
  if (def.param === "dado") return dadoDePropriedade(valor);
  if (def.param === "tipo") return TIPO_DANO_OK.has(valor) ? valor : "ct";
  if (def.param === "numero") return naFaixa(valor, 1, 30, 1);
  if (def.param === "alcance") {
    const a = Array.isArray(valor) ? valor : [];
    const curto = naFaixa(a[0], 1, 999, 6);
    return [curto, naFaixa(a[1], curto, 9999, curto * 3)];
  }
  return true;
}

/** Uma arma custom saneada, ou `null` quando nem isso dá para salvar. */
export function saneiaArmaCustom(bruta) {
  if (!bruta || typeof bruta !== "object") return null;
  const id = typeof bruta.id === "string" && bruta.id.startsWith("armc_") ? bruta.id : null;
  if (!id) return null;
  const props = {};
  const avisosPropriedades = [];
  for (const [k, v] of Object.entries(bruta.props || {})) {
    const val = saneiaValorProp(k, v);
    if (val != null) props[k] = val;
    else if (PROP_BY_ID[k]?.param === "dado" && v != null && v !== false) {
      avisosPropriedades.push(PROP_BY_ID[k].nome + ": tamanho de dado inválido (" + String(v) + ").");
    }
  }
  const criacao = saneiaCriacaoDeArma(bruta.criacao);
  const dado = DADO_OK.has(bruta.dano?.dado) ? bruta.dano.dado : "1d6";
  const duasMaos = DADO_OK.has(bruta.dano?.duasMaos) ? bruta.dano.duasMaos : null;
  const arma = {
    id,
    // Sem nome, a linha do catálogo ficaria em branco e o jogador não acharia a
    // arma que acabou de criar.
    nome: String(bruta.nome ?? "").trim() || "Arma sem Nome",
    classe: bruta.classe === "complexa" ? "complexa" : "simples",
    categoria: CATEGORIA_OK.has(bruta.categoria) ? bruta.categoria : "corpo",
    dano: {
      dado,
      // O segundo dado só existe com a propriedade Versátil, que é quem lhe dá
      // sentido ("o primeiro dado é com uma mão e o segundo com duas").
      ...(props.versatil && duasMaos ? { duasMaos } : {}),
      tipo: TIPO_DANO_OK.has(bruta.dano?.tipo) ? bruta.dano.tipo : "ct",
    },
    critico: ARMA_CRITICOS.includes(Math.trunc(Number(bruta.critico))) ? Math.trunc(Number(bruta.critico)) : 20,
    espacos: naFaixa(bruta.espacos, 0, 10, 1),
    custo: naFaixa(bruta.custo, 1, 4, 1),
    grupo: GRUPO_OK.has(bruta.grupo) ? bruta.grupo : "espada",
    props,
    ...(avisosPropriedades.length ? { avisosPropriedades } : {}),
    /* A bancada de Pontos de Criação, quando a arma passou por ela. Ela é dado
       da ARMA e não do addon, então continua gravada depois de desinstalar o
       pacote, pela mesma razão da Carteira: uma ficha que perdeu o addon não
       pode devolver zero e deixar a pessoa achar que o trabalho dela sumiu.
       Ver `afty-criacao-armas.js`. */
    ...(criacao ? { criacao } : {}),
    // A marca que a UI usa para dar botão de editar e apagar, e para o chip.
    custom: true,
  };
  const pronta = aplicaReceitaNiveis(arma, bruta.niveis);
  /* O traço Especial da arma criada (CX5). O texto era mostrado só na bancada, e
     a linha do inventário e a Ficha Final leem `descricao`. A arma criada passa
     a responder por si, como a do livro responde pelo id do traço. O texto da
     receita do guia tem precedência sobre o da bancada de Pontos de Criação. */
  const textoEspecial = props.especial
    ? String(pronta.especialTexto ?? criacao?.especialTexto ?? "").trim()
    : "";
  return textoEspecial ? { ...pronta, especialTexto: textoEspecial, descricao: textoEspecial } : pronta;
}

/**
 * A arma criada pela conta do guia Criação de Equipamentos (fase 2). Com a
 * receita em `niveis`, o DADO, o de duas mãos e o alcance saem da conta, e o que
 * estava digitado na arma deixa de valer. Sem receita a arma volta inteira.
 *
 * ⚠ NÃO DEPENDE DO ADDON (autor, 2026-09-14): a receita é dado da arma, e o
 * Addon só abre a bancada. Ver `afty-criacao-equipamentos-armas.js`.
 *
 * ⚠ O DADO CALCULADO PASSA POR FORA DO `DADO_OK`. O Custo 4 do guia é `3d10`,
 * que não é degrau oferecido nem dado impresso do livro, e o derive lê qualquer
 * dado pela escada.
 */
function aplicaReceitaNiveis(arma, brutaReceita) {
  const receita = saneiaReceitaNiveis(brutaReceita);
  if (!receita) return arma;
  const tiposFisicos = tiposDeDanoDaCategoria("fisico").map((t) => t.id);
  const comReceita = { ...arma, niveis: receita };
  const conta = contaDaArmaPorNivel(comReceita, { tiposFisicos });
  const props = { ...arma.props };
  if (conta.alcance) props.alcance = conta.alcance.quarto;
  const saida = {
    ...comReceita,
    ...(conta.desarmado
      // A arma de Dano Desarmado é o Ataque Básico, como as Faixas: sem dado
      // próprio e no grupo Pugilato, que é o que o derive lê para montar o golpe.
      ? { dano: { desarmado: true, tipo: arma.dano.tipo }, grupo: "pugilato" }
      : { dano: { dado: conta.dado, ...(conta.duasMaos ? { duasMaos: conta.duasMaos } : {}), tipo: arma.dano.tipo } }),
    props,
    ...(conta.alcance ? { alcancePorGrau: conta.alcance } : {}),
  };
  const efeitos = efeitosDaEspecial(saida);
  if (efeitos.length) saida.efeitosEspeciais = efeitos;
  const cenario = receita.especiais.filter((e) => e.tipo === "cenario" && e.texto.trim()).map((e) => e.texto.trim());
  if (props.especial && cenario.length) saida.especialTexto = cenario.join("\n\n");
  return saida;
}

/** As armas custom da ficha, saneadas e sem id repetido. */
export function armasCustomDaFicha(creature) {
  const brutas = Array.isArray(creature?.armasCustom) ? creature.armasCustom : [];
  const vistos = new Set();
  const out = [];
  for (const b of brutas) {
    const a = saneiaArmaCustom(b);
    if (!a || vistos.has(a.id)) continue;
    vistos.add(a.id);
    out.push(a);
  }
  return out;
}

/* ============================================================ */
/* O QUE CONTA COMO FAIXAS                                       */
/* ============================================================ */
/**
 * As Faixas do livro e a arma CRIADA que se apresenta como Faixas.
 *
 * Decisão do autor (2026-09-18), ao revisar o Addon Criação de Equipamentos:
 * uma arma criada com Dano Desarmado e com "Faixas" no nome É Faixas para toda
 * regra que pergunta, e não só para o Adepto de Briga. Quem lê esta função hoje:
 * o `outroPugilato` do `deriveAfty` (a condição do Talento) e o `itensEquipados`
 * logo abaixo (a Aptidão concedida por Addon com `enquantoEquipado`).
 *
 * ⚠ SÃO AS DUAS CONDIÇÕES JUNTAS, e nenhuma das duas basta sozinha. Uma Espada
 * chamada "Faixas de Sif" continua sendo uma espada, e não vira o Ataque Básico
 * de ninguém. E o Dano Desarmado sozinho é o que Manoplas e Soco Inglês também
 * têm, e esses dois BLOQUEIAM o Talento de propósito (autor, 2026-09-14).
 *
 * ⚠ O NOME É COMPARADO SEM CAIXA e em qualquer posição, que é o que o autor
 * pediu. O preço está pago de olho aberto: renomear o item tira a regra dele
 * calado, porque aqui o nome É a chave, e não existe outra para agarrar. Uma
 * marca explícita na bancada ("conta como Faixas") seria mais firme, e é a
 * troca a fazer no dia em que um renome surpreender alguém.
 *
 * ⚠ O id do livro é testado À PARTE, e não por confiar no nome dele. A entrada
 * `arm_faixas` casaria na regra do nome por coincidência, e depender disso seria
 * amarrar o item do livro a um rótulo que a regra nova pode querer mudar.
 */
export const ehFaixas = (def) => (
  def?.id === "arm_faixas"
  || (!!def?.dano?.desarmado && /faixas/i.test(String(def?.nome ?? "")))
);

/* ============================================================ */
/* UNIFORMES                                                    */
/* ============================================================ */
/* Um uniforme só pode possuir uma modificação, sendo ela uma alteração
   completa da sua forma e base. Os espaços vêm da seção de carregamento,
   não da tabela de modificações.

   ⚠ O campo `defesa` é o do LIVRO e vale no JOGADOR (2026-08-31). Na ficha de
   CRIATURA ele não é aplicado: lá a armadura dá o CUSTO dela de Defesa, mais o
   grau da Ferramenta (autor, 2026-08-01). Ver `defesaDaArmadura` e a divergência
   `defesaUniforme`.

   A `penalidade` VOLTOU a valer (autor, 2026-08-01, segunda passada) e é
   aplicada em testes de perícia que usam Destreza, cumulativa com a do
   escudo. */

export const UNIFORME_MODIFICACOES = [
  { id: "unif_comum", nome: "Uniforme Comum", defesa: 0, penalidade: 0, custo: 0, espacos: 0, inicial: true,
    descricao: "Todo personagem inicia com um uniforme comum, o qual define a Defesa de quem estiver o utilizando como o valor padrão do sistema." },
  { id: "unif_revestimento_leve", nome: "Revestimento Leve", defesa: 2, penalidade: 0, custo: 1, espacos: 0,
    descricao: "Um revestimento leve é colocado no uniforme, concedendo-o um leve reforço defensivo." },
  { id: "unif_revestimento_medio", nome: "Revestimento Médio", defesa: 4, penalidade: -2, custo: 2, espacos: 2,
    descricao: "O uniforme tem uma quantidade demorada de revestimentos colocados, através de algumas placas e camadas adicionais, o que dá um peso considerável ao uniforme." },
  { id: "unif_revestimento_robusto", nome: "Revestimento Robusto", defesa: 6, penalidade: -4, custo: 3, espacos: 4,
    descricao: "Um revestimento pesado é implementado no uniforme, com placas fortes, camadas densas e a adição de peças que se assemelham a armaduras ou coletes, o que o dá um peso equivalente." },
  // ⚠ `defesaCriatura` é a EXCEÇÃO à regra do custo (autor, 2026-08-01): Sob
  // Medida custa 2 mas dá 1 de Defesa, "já que ela já dá benefícios em Perícia".
  // É a única modificação com o campo, e ele bate com o +1 da tabela do livro.
  { id: "unif_sob_medida", nome: "Sob Medida", defesa: 1, defesaCriatura: 1, penalidade: 0, custo: 2, espacos: 0,
    descricao: "O uniforme é feito sob medida, encaixando-se perfeitamente no corpo do feiticeiro, beneficiando-o em acrobacias e destacando a sua agilidade. Enquanto estiver usando um uniforme sob medida, você recebe +2 em testes de Acrobacia e Furtividade.",
    efeito: { pericia: { acrobacia: 2, furtividade: 2 }, aplicado: true } },
];

/* ============================================================ */
/* ESCUDOS                                                      */
/* ============================================================ */
/* A RD do escudo é RD GERAL (autor, 2026-08-01), e não RD Física como valia
   desde 2026-07-22. As palavras dele foram "RD Geral, exceto Alma", que é a
   definição EXATA da RD Geral no Afty (é por isso que o Dano na Alma ganhou
   canal próprio em 2026-07-29), então o campo troca de destino sem precisar de
   canal novo. O campo se chama `rdEscudo` justamente para não sugerir tipo.

   A RD do grau da Ferramenta SOMA com a do escudo comum: um Escudo Pesado (6)
   de Grau Especial (5) dá 11 de RD Geral e -4 de penalidade (exemplo do autor).

   Todos ocupam 2 espaços pela regra geral de carregamento.
   O dano do escudo é de impacto (autor, o livro não diz).
   A penalidade É aplicada, em testes de perícia que usam Destreza, e é
   cumulativa com a do uniforme. */

export const ESCUDOS = [
  { id: "esc_pequeno", nome: "Escudo Pequeno", dano: { dado: "1d3", tipo: "im" }, rdEscudo: 2, penalidade: 0, custo: 2, espacos: 2, ocupaMao: false,
    descricao: "Um escudo pequeno, otimizado para ser preso ao braço, mantendo uma mão livre enquanto dá um impulso na guarda. O escudo pequeno não ocupa uma das suas mãos." },
  { id: "esc_leve", nome: "Escudo Leve", dano: { dado: "1d4", tipo: "im" }, rdEscudo: 2, penalidade: -1, custo: 1, espacos: 2, ocupaMao: true,
    descricao: "Um pequeno escudo, leve em peso e capaz de auxiliar na defesa de golpes mais simples." },
  { id: "esc_medio", nome: "Escudo Médio", dano: { dado: "1d6", tipo: "im" }, rdEscudo: 4, penalidade: -2, custo: 2, espacos: 2, ocupaMao: true,
    descricao: "Um escudo de porte médio, equilibrando uma boa defesa com um sacrifício mediano de sua agilidade." },
  { id: "esc_pesado", nome: "Escudo Pesado", dano: { dado: "1d8", tipo: "im" }, rdEscudo: 6, penalidade: -4, custo: 3, espacos: 2, ocupaMao: true,
    descricao: "Um escudo maior e pesado, cobrindo uma parte considerável do corpo, em troca de uma certa dificuldade no seu manejo." },
];

/* ============================================================ */
/* FERRAMENTAS AMALDIÇOADAS                                     */
/* ============================================================ */
/* Escudos e uniformes especiais usam o catálogo já consumido pelo inventário
   e pelo resolvedor. O addon fornece bases, sem passar pela bancada de criação,
   que recalcula equipamentos comuns a partir do custo. */
for (const [familia, tipo, lista, obrigatorios] of [
  ["escudos", "escudo", ESCUDOS, ["nome", "rdEscudo", "penalidade", "custo", "espacos"]],
  ["uniformes", "uniforme", UNIFORME_MODIFICACOES, ["nome", "defesa", "penalidade", "custo", "espacos"]],
]) {
  const basicos = lista.slice();
  registrarFamilia(familia, {
    rotulo: tipo === "escudo" ? "Escudo" : "Uniforme",
    chave: "id",
    obrigatorios,
    caminhosDeId: ["requerEstado"],
    aplicar: (extras = [], remendos = null) =>
      lista.splice(0, lista.length, ...remendarLista(basicos, remendos), ...extras),
    basicos: () => basicos,
    validador: validarCatalogoEquipamentos,
    resolver: (id) => getEquipamento(tipo, id),
    idsDaFicha: (c) => (Array.isArray(c?.equipamentos?.itens) ? c.equipamentos.itens : [])
      .filter((e) => e?.tipo === tipo)
      .map((e) => e.refId),
  });
}

/* Equipamentos genéricos (armas, escudos e uniformes) infundidos com
   energia amaldiçoada. Uma arma, escudo ou uniforme do catálogo comum vira
   Ferramenta Amaldiçoada recebendo um GRAU DE EQUIPAMENTO (os mesmos 5 nomes
   do Grau do Feiticeiro em AFTY_GRAUS, mas OUTRA coisa). Conforme sobe de
   grau, recebe benefícios garantidos e Encantamentos.

   Modelo na ficha: a entrada do inventário ganha um campo opcional
     fa: { grau, encantamentos: [ids], habilidadeUnica: "" }
   Só armas, escudos e uniformes podem ter `fa`. Faixas contam como arma para
   este fim (o próprio livro diz), então também podem.

   O que É aplicado no motor:
     • RD Física do escudo por grau (SOMA com a RD do escudo comum de base,
       decisão do autor 2026-07-22).
     • Defesa do uniforme por grau, somada ao +1 de toda armadura (2026-08-01).
     • Acerto da arma por grau, na linha de dano daquela arma (2026-08-01). O
       dano fixo por grau já vinha da DANO_ADICIONAL_ARMA.
     • Os quatro encantamentos com efeito de stat, e a Habilidade Única.
   Os três primeiros usam o grau de CÁLCULO, que desce um degrau por
   encantamento escolhido (ver grauRankCalculo).
   O que NÃO é aplicado:
     • Encantamentos situacionais ou de combate, que seguem como texto. */

/** Processo de criação por grau: bônus de treinamento necessário e CD do teste.
    São necessárias duas rolagens, Ofício (Ferreiro) e Ofício (Canalizador),
    e um número de falhas permitido antes da quebra (o livro não fecha o número
    de falhas em tabela, então fica só a CD e o BT). */
export const FA_CRIACAO = {
  quarto:   { btNecessario: 2, cd: 20 },
  terceiro: { btNecessario: 3, cd: 25 },
  segundo:  { btNecessario: 4, cd: 30 },
  primeiro: { btNecessario: 5, cd: 35 },
  especial: { btNecessario: 6, cd: 45 },
};

/** Bônus de Arma por grau, adicionado às rolagens de dano feitas com a arma.
    O item usa o bônus do grau atual, NÃO acumula com os anteriores. */
export const FA_BONUS_ARMA = { quarto: 1, terceiro: 2, segundo: 3, primeiro: 4, especial: 5 };

/** RD Física do escudo por grau. NÃO acumula entre graus, mas SOMA com a RD do
    escudo comum de base (autor, 2026-07-22). */
export const FA_RD_ESCUDO = { quarto: 1, terceiro: 2, segundo: 3, primeiro: 4, especial: 5 };

/** Encantamentos GANHOS ao atingir cada grau. Estes ACUMULAM: uma arma de
    Primeiro Grau tem 1+1+2 = 4 encantamentos. */
export const FA_ENCANT_GANHO = {
  arma:     { quarto: 0, terceiro: 1, segundo: 1, primeiro: 2, especial: 0 },
  escudo:   { quarto: 0, terceiro: 1, segundo: 1, primeiro: 1, especial: 0 },
  uniforme: { quarto: 1, terceiro: 1, segundo: 1, primeiro: 1, especial: 0 },
};

/** Só armas, escudos e uniformes viram Ferramenta Amaldiçoada. */
export const FA_TIPOS_EQUIP = ["arma", "escudo", "uniforme"];

/** Total de encantamentos permitidos num grau: soma dos ganhos até ele (acumula). */
export function faEncantamentosPermitidos(tipoEquip, grauValue) {
  const ganho = FA_ENCANT_GANHO[tipoEquip];
  if (!ganho) return 0;
  const rankAtual = AFTY_GRAUS.find((g) => g.value === grauValue)?.rank ?? 0;
  let total = 0;
  for (const g of AFTY_GRAUS) {
    if (g.rank <= rankAtual) total += ganho[g.value] ?? 0;
  }
  return total;
}

/** O Grau Especial sempre concede uma habilidade única (criada pelo jogador). */
export const faTemHabilidadeUnica = (grauValue) => grauValue === "especial";

/* ---------- MOTOR DE AUTOMAÇÃO (efeitos da Ferramenta) ---------- */
/* Efeitos estáticos de ficha que uma Ferramenta aplica ENQUANTO EQUIPADA (a
   arma empunhada, o escudo em guarda, o uniforme vestido), escritos como
   fórmulas da DSL (`{ canal, alvo?, expr }`), no mesmo espírito do Motor de
   Automação das Invocações.

   ⚠ Em 2026-08-01 os ENCANTAMENTOS seguiram a Habilidade Única e passaram a
   escrever no catálogo INTEIRO do Motor. A lista `EQUIP_EFEITO_CANAIS` de sete
   canais MORREU: ela era o teto que mantinha metade dos encantamentos como
   texto morto, porque Perícia, Manobra, TR, Iniciativa, Acerto e Dano não
   cabiam nela. Nada mais valida canal aqui: quem valida é o `aplicarEfeitos`,
   que já ignora canal desconhecido com aviso.

   Este arquivo NÃO importa afty-efeitos.js de propósito: afty-efeitos importa
   afty-combate, que importa afty-habilidades, que importa este arquivo. A seta
   de volta fecharia o ciclo. Por isso o canal passa cru.

   Dois campos são deste arquivo e não chegam ao Motor:
     alvoItem: true -> o alvo é o id do item (canais de `fonteDano`, que miram
                       "esta arma" e não uma categoria).
   E dois PSEUDO-CANAIS, resolvidos aqui porque não são stat de ficha:
     acertoArma      -> Acerto só quando manejando ESTA arma. O canal
                        `bonusAcerto` do Motor mira categoria (corpo, distância),
                        e usá-lo faria o bônus vazar para as outras armas.
     penalidadeEquip -> quanto a penalidade de Destreza DESTE item é reduzida
                        (Polido no escudo, Ajustado no uniforme). */

/** Contexto da DSL de um item, além do que dslEquipCtxBase já dá. */
const dslItemVars = (def, grauRank) => ({
  grau: grauRank,
  custo: def?.custo ?? 0,
  penalidade: def?.penalidade ?? 0,
});

/**
 * Dois canais desta lista têm nome diferente no Motor, e uma Habilidade Única
 * gravada antes de 2026-07-30 usa o nome velho. A troca é na LEITURA, sem
 * reescrever a ficha: quem abrir e salvar de novo já grava o id novo.
 */
const CANAL_UNICA_LEGADO = { pvMax: "hp", peMax: "pe" };

/**
 * As linhas do Motor de uma Habilidade Única, resolvidas no contexto do item.
 * Serve às duas Habilidades da Ferramenta e às duas do Acessório Único: o
 * formato é um só, e o que as separa é a família do pool, carimbada por quem
 * emite. `contextoDsl` viaja em cada linha porque o editor mostra as variáveis
 * do item (`grau`) com o valor que a expressão recebe.
 */
function resolverLinhasUnica(lista, ctx, contextoDsl) {
  return (Array.isArray(lista) ? lista : []).map((ef) => ({
    canal: CANAL_UNICA_LEGADO[ef?.canal] ?? ef?.canal ?? "defesa",
    alvo: normalizarAlvoEfeito(ef?.alvo) ?? "",
    expr: ef?.expr ?? "",
    // Ativa fica na bancada de Simulação de Combate, passiva vale sempre. Quem
    // decide é o item, não a família (autor, 2026-07-30).
    modo: ef?.modo === "ativa" ? "ativa" : "passiva",
    valor: evalNumber(ef?.expr ?? "", ctx),
    ok: validateExpression(ef?.expr ?? "").ok,
    contextoDsl,
  }));
}

/**
 * O estado da bancada de uma Habilidade Única ATIVA. Um por entrada de
 * equipamento, porque a ativação é do item: duas armas com habilidade ativa são
 * dois interruptores. O `uid` da entrada já é minúsculo com underscore, que é o
 * vocabulário do DSL, então ele entra inteiro.
 */
export const estadoDaUnica = (uid) => `unica_${uid}`;

/** O mesmo, para a segunda Habilidade Única do Addon. Um interruptor por Habilidade. */
export const estadoDaSegundaUnica = (uid) => `unica2_${uid}`;

/** O mesmo, para a Habilidade Única que o Aprimoramento do Espinho abre. */
export const estadoDaUnicaEspinho = (uid) => `unica3_${uid}`;

/**
 * A Segunda Habilidade Única está PREENCHIDA: tem texto ou uma linha do Motor
 * com expressão. Cada item preenchido custa um Slot de Feitiço (autor,
 * 2026-09-16: "Eu perco um Slot de Feitiço. Já que estou efetivamente colocando
 * Feitiços no objeto").
 *
 * ⚠ A linha sem expressão não conta: o editor cria a linha nova com canal
 * `defesa` e expressão vazia, e clicar em "adicionar" não é pôr nada no Motor.
 */
export function segundaUnicaPreenchida(texto, linhas) {
  if (String(texto ?? "").trim()) return true;
  return (Array.isArray(linhas) ? linhas : []).some((l) => String(l?.expr ?? "").trim());
}

/** Contexto base da DSL para os efeitos de equipamento (sem o grau, que é por item).
    Usa os atributos BASE da ficha (o efetivo ainda não fechou quando o
    equipamento é resolvido), o que basta para os efeitos constantes. */
function dslEquipCtxBase(creature, bt) {
  const a = creature?.attributes ?? {};
  const nd = nivelDaFicha(creature);
  const m = (v) => Math.floor(((v ?? 10) - 10) / 2);
  return {
    bt, nd,
    forca: a.forca ?? 10, destreza: a.destreza ?? 10, constituicao: a.constituicao ?? 10,
    inteligencia: a.inteligencia ?? 10, sabedoria: a.sabedoria ?? 10, presenca: a.presenca ?? 10,
    mod_forca: m(a.forca), mod_destreza: m(a.destreza), mod_constituicao: m(a.constituicao),
    mod_inteligencia: m(a.inteligencia), mod_sabedoria: m(a.sabedoria), mod_presenca: m(a.presenca),
  };
}

/* ---------- ENCANTAMENTOS · texto verbatim ---------- */
/* Cada lista é diferente (armas, escudos, uniformes). Ids prefixados por lista
   porque nomes repetem entre listas (Isolante existe em escudo e uniforme, com
   textos diferentes). Campos:
     usaCargas    -> gasta Cargas de Encantamento (número de cargas = BT).
     exclusivoCom -> ids que não podem coexistir na mesma arma.
     preReq       -> texto do [Pré-Requisito: ...] verbatim, quando há.
     requisitos   -> forma estruturada do pré-requisito, quando dá para checar.
     naoAcumula   -> o bônus do PORTADOR entra uma vez só, por mais armas com
                     ele que estejam empunhadas. O que mira o item segue por arma. */

export const ENCANTAMENTOS_ARMA = [
  { id: "enc_arma_afiada", nome: "Afiada",
    descricao: "A energia amaldiçoada se concentra na lâmina ou ponta da arma, deixando-a mais afiada e perigosa. A arma recebe o traço Fatal d8. Caso a arma já possua o traço, o dado dele aumenta em um nível.",
    preReq: "A arma causa dano cortante ou perfurante",
    requisitos: [{ tipo: "danoArma", danoTipos: ["ct", "pf"] }] },
  { id: "enc_arma_amplificadora", nome: "Amplificadora",
    descricao: "A sua ferramenta amaldiçoada se torna capaz de amplificar a capacidade da sua técnica, seja física ou marcial, estando conectada a ela. Após realizar um ataque com esta arma, o portador causa metade do bônus de treinamento em dados de dano a mais no próximo Feitiço de Dano ou Técnica Marcial de Ataque que cause dano que utilizar até o final do próximo turno (caso ela realize diversos golpes, é aplicado apenas no primeiro). O dano adicional deste Encantamento é considerado Após Ataque." },
  { id: "enc_arma_armazenadora", nome: "Armazenadora",
    descricao: "A ferramenta amaldiçoada é capaz de guardar energia e deixar a sua disposição. Durante um descanso longo você pode armazenar até 5 PE na arma, não gastando estes pontos de energia pois armazenou eles durante um longo período. Você pode, desde que esteja empunhando a arma, recuperar os cinco pontos de energia armazenados nela. Só é possível recuperar energia amaldiçoada de uma arma armazenadora por vez." },
  { id: "enc_arma_balanceada", nome: "Balanceada",
    descricao: "Uma ferramenta perfeitamente balanceada para permitir uma mobilidade maior. Enquanto empunhar a arma você recebe um bônus de +2 em testes de manobras.",
    /* Só as quatro Manobras, e dos dois lados: "testes de manobras" pega também
       o de resistir (autor, 2026-09-29). Duas armas Balanceadas empunhadas dão
       +2, e não +4, por isso o `naoAcumula`. */
    naoAcumula: true,
    efeitos: [
      { canal: "bonusManobra", alvo: ALVO_QUATRO_MANOBRAS, expr: "2" },
      { canal: "resistirManobra", alvo: ALVO_QUATRO_MANOBRAS, expr: "2" },
    ] },
  { id: "enc_arma_canalizadora", nome: "Canalizadora",
    descricao: "A ferramenta amaldiçoada serve como uma forma de canalizar a sua energia amaldiçoada. Enquanto empunhar a arma, a sua CD Amaldiçoada aumenta em 2.",
    naoAcumula: true,
    efeitos: [{ canal: "cd", expr: "2" }] },
  { id: "enc_arma_cano_alongado", nome: "Cano Alongado",
    descricao: "Enquanto modificando e encantando a arma, você estende o cano dela. A arma tem o seu alcance aumentado em 1/4 do total em metros.",
    preReq: "Só pode ser aplicada em armas a distância",
    requisitos: [{ tipo: "categoriaArma", categorias: ["distancia"] }] },
  { id: "enc_arma_certeira", nome: "Certeira",
    descricao: "A arma se torna perfeitamente balanceada para golpes certeiros. Reduza a margem de crítico da arma em 1. Uma arma não pode ser certeira e destruidora ao mesmo tempo.",
    exclusivoCom: ["enc_arma_destruidora"],
    efeitos: [{ canal: "margemCritico", alvoItem: true, expr: "1" }] },
  { id: "enc_arma_compartimento", nome: "Compartimento",
    descricao: "Um compartimento é criado na arma, o qual pode armazenar um item de Mistura que seja um óleo ou um veneno que possa ser aplicado na arma. Durante um combate, você pode usar a arma com a mistura armazenada como uma ação livre, consumindo o veneno ou óleo imediatamente." },
  { id: "enc_arma_complementar", nome: "Complementar",
    descricao: "A arma se torna perfeita para suas capacidades e forças, complementando com eficiência. Enquanto empunhar esta arma o portador da arma recebe +2 na sua CD de Especialização e de Estilo Marcial." },
  { id: "enc_arma_cruel", nome: "Cruel",
    descricao: "A arma passa a ter espinhos e partes que aumentam o perigo dela. Uma arma com esta melhoria recebe +3 em rolagens de dano.",
    efeitos: [{ canal: "danoBonus", alvoItem: true, expr: "3" }] },
  { id: "enc_arma_defensora", nome: "Defensora",
    descricao: "Esta arma lhe concede uma capacidade de defesa adicional. A arma recebe o traço de arma: Aparar. Se já possuir o traço o bônus em Defesa fornecido por Aparar aumenta em 1.",
    preReq: "Esta melhoria apenas pode ser aplicada em armas corpo a corpo",
    requisitos: [{ tipo: "categoriaArma", categorias: ["corpo"] }] },
  { id: "enc_arma_destruidora", nome: "Destruidora",
    descricao: "A arma causa um dado de dano adicional em um acerto crítico. Uma arma não pode ser destruidora e certeira ao mesmo tempo.",
    exclusivoCom: ["enc_arma_certeira"] },
  { id: "enc_arma_discreta", nome: "Discreta",
    descricao: "Uma arma com uma construção fácil de se esconder. Você recebe +5 em rolagens de Furtividade e Prestidigitação para esconder apenas a arma." },
  { id: "enc_arma_drenadora", nome: "Drenadora",
    descricao: "A ferramenta se torna capaz de drenar energia de uma criatura após exorcizá-la. Uma vez por turno, ao matar uma criatura que utiliza energia amaldiçoada com esta arma, o portador recebe 2 pontos de energia amaldiçoada temporária para cada grau que a criatura possua (2 para Quarto grau, 4 para Terceiro, 6 para Segundo, 8 para Primeiro e 10 para Especial)." },
  { id: "enc_arma_elemental", nome: "Elemental",
    descricao: "A arma é constantemente imbuída com um elemento, até alcançar um ponto em que esse elemento se torna característico dela. Você pode trocar o tipo de dano da arma para um dano elemental à sua escolha. Depois de feita essa escolha não pode ser mudada.",
    preReq: "Ferramenta de Segundo Grau",
    requisitos: [{ tipo: "grauMin", grauMin: "segundo" }] },
  { id: "enc_arma_harmonizada", nome: "Harmonizada",
    descricao: "Uma ferramenta harmonizada com a energia, permitindo que você administre o momentum dos seus golpes entre as suas habilidades. Sempre que acertar um ataque crítico, você reduz em 1 o custo da próxima habilidade que gaste PE ou Pontos de Estamina que você utilizar até o fim do seu próximo turno." },
  { id: "enc_arma_horrenda", nome: "Horrenda",
    descricao: "Esta arma possui uma aura macabra e horripilante capaz de assustar até a prole da negatividade humana, as maldições. Enquanto empunhar esta arma toda habilidade que exige um TR e cause Abalado ou Amedrontado tem sua CD aumentada em um valor igual ao bônus de ferramenta da arma.",
    preReq: "Já possuir outro encantamento.",
    requisitos: [{ tipo: "outroEncantamento" }] },
  { id: "enc_arma_longa", nome: "Longa",
    descricao: "O alcance da arma aumenta em 1,5 metros.",
    preReq: "Esta melhoria apenas pode ser aplicada em armas corpo a corpo",
    requisitos: [{ tipo: "categoriaArma", categorias: ["corpo"] }] },
  { id: "enc_arma_otimizada", nome: "Otimizada",
    descricao: "Uma arma cujo saque foi otimizado, para ser mais ágil e rápido. Sacar uma arma Otimizada é uma Ação Livre e, enquanto empunhar a arma, o portador recebe +2 em testes de Iniciativa.",
    naoAcumula: true,
    efeitos: [{ canal: "iniciativa", expr: "2" }] },
  { id: "enc_arma_penetrante", nome: "Penetrante",
    descricao: "Uma ferramenta preparada para penetrar através de resistências. Todo ataque com uma ferramenta penetrante ignora redução de dano em um valor igual ao bônus de treinamento do portador.",
    efeitos: [{ canal: "ignoraRD", alvoItem: true, expr: "bt" }] },
  { id: "enc_arma_poderosa", nome: "Poderosa",
    descricao: "Adiciona +2 as rolagens de dano da arma.",
    preReq: "Ter Cruel na arma",
    requisitos: [{ tipo: "encantamento", encantamento: "enc_arma_cruel" }],
    efeitos: [{ canal: "danoBonus", alvoItem: true, expr: "2" }] },
  { id: "enc_arma_potente", nome: "Potente",
    descricao: "Adiciona mais um dado de dano ao dano padrão da arma.",
    preReq: "Primeiro Grau",
    requisitos: [{ tipo: "grauMin", grauMin: "primeiro" }],
    efeitos: [{ canal: "dadosDano", alvoItem: true, expr: "1" }] },
  { id: "enc_arma_precisa", nome: "Precisa",
    descricao: "A arma foi modificada e trabalhada para permitir um manejo mais preciso. Você recebe um bônus de +2 em jogadas de ataque manejando esta arma.",
    efeitos: [{ canal: "acertoArma", expr: "2" }] },
  { id: "enc_arma_reluzente", nome: "Reluzente",
    descricao: "Sua arma reluz, distraindo o inimigo. Enquanto empunhar esta arma, seu portador recebe +2 em testes para fintar e quando tem um acerto crítico com esta arma contra uma criatura ela deve realizar um TR contra a CD de especialização ou estilo marcial do portador, em uma falha ela fica Desprevenida (e se já estiver, fica Cega) por uma rodada. Enquanto estiver empunhando esta arma ela causa -5 de penalidade em testes de Furtividade em qualquer lugar minimamente iluminado.",
    /* O +2 em Fintar virou número em 2026-09-15, quando o Fintar ganhou linha.
       O TR do crítico e a penalidade de Furtividade em lugar iluminado seguem no
       texto: o primeiro é do alvo, e a segunda depende da cena. */
    efeitos: [{ canal: "bonusManobra", alvo: "fintar", expr: "2" }] },
  { id: "enc_arma_retorno", nome: "Retorno",
    descricao: "Este encantamento apenas pode ser posto em uma arma de arremesso. Ao arremessar uma arma com este encantamento, desde que não esteja completamente presa, retorna para a mão do portador logo após completar o ataque.",
    requisitos: [{ tipo: "categoriaArma", categorias: ["arremesso"], arremessavel: true }] },
  { id: "enc_arma_sintonizada", nome: "Sintonizada",
    descricao: "Sua ferramenta amaldiçoada é sintonizada para um tipo de elemento em específico, ampliando seus danos. Escolha um tipo de dano, exceto danos físicos ou na alma; sempre que você causar dano desse tipo com algum Feitiço ou Aptidão, até o final do próximo turno, seus ataques com uma arma com este encantamento causam 1d8 de dano adicional do mesmo tipo.",
    preReq: "Ferramenta de Segundo Grau",
    requisitos: [{ tipo: "grauMin", grauMin: "segundo" }] },
];

/* ============================================================ */
/* SINTONIZADA — 1d8 depois de dano do tipo por Feitiço ou Aptidão */
/* ============================================================ */
/* "Escolha um tipo de dano, exceto danos físicos ou na alma; sempre que você
   causar dano desse tipo com algum Feitiço ou Aptidão, até o final do próximo
   turno, seus ataques com uma arma com este encantamento causam 1d8 de dano
   adicional do mesmo tipo."

   Não tinha efeito até 2026-09-15, quando o autor pediu que chegasse e disse que
   o dado é critável. O tipo mora na Ferramenta (`fa.sintonizadaTipo`), e o gatilho
   é um interruptor na bancada: quem sabe se o Feitiço ou a Aptidão causou dano
   daquele tipo é a mesa. */
export const SINTONIZADA_ID = "enc_arma_sintonizada";
export const ESTADO_SINTONIZADA = "sintonizada";

/** Os tipos que a Sintonizada aceita: toda categoria menos Físicos, e sem a Alma. */
export const tiposDaSintonizada = () =>
  CATEGORIAS_DANO
    .filter((c) => c.id !== "fisico")
    .flatMap((c) => tiposDeDanoDaCategoria(c.id))
    .filter((t) => t.id !== "alma");

export const tipoDaSintonizada = (bruto) =>
  (tiposDaSintonizada().some((t) => t.id === bruto) ? bruto : null);

/**
 * Soma o 1d8 nas linhas das armas que têm a Sintonizada, com o interruptor
 * ligado. Roda ANTES do `aplicarAptidoesNoDano`, que é quem fecha as fórmulas e o
 * hover de toda linha.
 *
 * `sintonizadas` = [{ entradaId, tipo }]. A linha é o id da arma, ou `basico`
 * quando a Ferramenta é o item de pugilato que define o golpe.
 */
export function aplicarSintonizadaNoDano(dano, sintonizadas, ligada) {
  const lista = Array.isArray(sintonizadas) ? sintonizadas : [];
  if (!ligada || !lista.length) return dano;
  const porEntrada = new Map(lista.map((s) => [s.entradaId, s.tipo]));
  return {
    ...dano,
    entradas: (dano?.entradas ?? []).map((entrada) => {
      if (!porEntrada.has(entrada.id)) return entrada;
      const tipo = porEntrada.get(entrada.id);
      return {
        ...entrada,
        gruposDano: [...(entrada.gruposDano ?? []), {
          nome: tipo ? `Sintonizada (${TIPOS_DANO[tipo]})` : "Sintonizada",
          dados: 1, faces: 8, fixo: 0,
          momento: "durante", multiplica: true,
          ...(tipo ? { tipoDano: tipo } : {}),
        }],
      };
    }),
  };
}

/* "Após realizar um ataque com esta arma, o portador causa metade do bônus de
   treinamento em dados de dano a mais no próximo Feitiço de Dano ou Técnica
   Marcial de Ataque que cause dano que utilizar até o final do próximo turno
   (caso ela realize diversos golpes, é aplicado apenas no primeiro). O dano
   adicional deste Encantamento é considerado Após Ataque." (p. 156)

   Não tinha efeito até 2026-10-27. O gatilho é um interruptor na bancada, como o
   da Sintonizada: quem sabe se o ataque com a arma já aconteceu e se o prazo do
   próximo turno ainda vale é a mesa. O derive lê o interruptor, e a Técnica de
   Ataque e o Feitiço de Dano recebem o dado no primeiro ataque. */
export const AMPLIFICADORA_ID = "enc_arma_amplificadora";
export const ESTADO_AMPLIFICADORA = "amplificadora";

export const ENCANTAMENTOS_ESCUDO = [
  { id: "enc_esc_avassalador", nome: "Avassalador",
    descricao: "O escudo é levado ao limite, para ter um impacto avassalador. Caso seja usado para atacar, o dano dele conta como três níveis acima.",
    preReq: "ter Destruidor no escudo",
    requisitos: [{ tipo: "encantamento", encantamento: "enc_esc_destruidor" }] },
  { id: "enc_esc_bloqueador", nome: "Bloqueador",
    descricao: "O escudo é construído de forma a ser maior e mais pesado, permitindo-o bloquear para criaturas atrás de você. Qualquer criatura atrás de você a 1,5 metros recebe os efeitos de Meia Cobertura." },
  { id: "enc_esc_destruidor", nome: "Destruidor",
    descricao: "O escudo é reforçado ainda mais com o intuito de ataques. Caso seja usado para atacar, o dano dele conta como dois níveis acima.",
    preReq: "ter Espinhoso no escudo",
    requisitos: [{ tipo: "encantamento", encantamento: "enc_esc_espinhoso" }] },
  { id: "enc_esc_disco", nome: "Disco",
    descricao: "Construído como um disco e feito de materiais mais maleável em sua ponta o permitindo ser arremessado. Este escudo recebe o traço Arremesso (6/18).",
    preReq: "Apenas pode ser colocada em escudos leves e médios",
    requisitos: [{ tipo: "refEscudo", refIds: ["esc_leve", "esc_medio"] }] },
  { id: "enc_esc_espinhoso", nome: "Espinhoso",
    descricao: "O escudo tem espinhos colocados. Caso seja usado para atacar, o dano dele conta como um nível acima." },
  { id: "enc_esc_esponja", nome: "Esponja",
    descricao: "Este escudo possui uma textura gelatinosa que se endurece nos momentos certos. Enquanto empunhar este escudo, sempre que cair ou sofrer dano de uma estrutura, o portador pode gastar sua reação para reduzir o dano recebido em 10. Se for uma ferramenta de segundo grau mude o dano reduzido para 15 e se for de primeiro o dano reduzido se torna 20." },
  { id: "enc_esc_expansao", nome: "Expansão de Escudo",
    descricao: "Como uma ação bônus, o escudo se fragmenta em uma versão maior dele feito de pura energia. Escolha uma segunda criatura dentro de 1,5 metros para receber os benefícios do escudo." },
  { id: "enc_esc_intangivel", nome: "Intangível",
    descricao: "O escudo se manifesta como uma mera sombra, uma torrente de água sempre em movimento ou qualquer outro meio que permita ao portador mover sua mão com liberdade. Utilizar um escudo com esta propriedade não ocupa a mão do portador para propósitos de habilidades, mas ainda não o permite empunhar ou carregar outros objetos." },
  /* ⚠ SÓ NO JOGADOR (autor, 2026-08-31: *"Volte o encantamento Isolante,
     somente para Jogador"*). Ele foi REMOVIDO em 2026-08-01 porque virou letra
     morta: a RD do escudo passou a ser RD Geral na criatura, que já cobre todo
     tipo menos alma, e não sobrou o que estender. No jogador a RD do escudo é
     FÍSICA, então o encantamento volta a ter função. Ver a divergência
     `rdEscudoFisico`.

     A escolha pertence à Ferramenta, e cada tipo adicional ocupa uma vaga.
     O valor estendido é só a RD deste escudo, incluindo grau e Reforçado. */
  { id: "enc_esc_isolante", nome: "Isolante", sistema: "player",
    descricao: "A redução de dano do escudo passa também a ser aplicado a um tipo de dano elemental à sua escolha. Esta propriedade pode ser pega diversas vezes para tipos de dano diferentes.",
    escolhaTipo: "elemental", repetivel: true,
    efeitos: [{ canal: "rdTipo", alvoEscolhido: true, expr: "rd_escudo" }] },
  { id: "enc_esc_polido", nome: "Polido",
    descricao: "O escudo foi polido, removendo pesos desnecessários e o dando uma forma e composição mais leve. A penalidade do escudo é reduzida em 2.",
    efeitos: [{ canal: "penalidadeEquip", expr: "2" }] },
  { id: "enc_esc_reforcado", nome: "Reforçado",
    descricao: "Recebe 2 de RD adicional contra dano físico.",
    /* ⚠ `rdEscudo` é PSEUDO-CANAL, e não um canal do motor: ele quer dizer "some
       na RD do escudo", e quem decide ONDE essa RD mora é o sistema. Na criatura
       ela é Geral (autor, 2026-08-01, mesmo o texto dizendo "contra dano
       físico"); no jogador ela é Física, como o livro escreve. Ver
       `canalRdEscudo` e a divergência `rdEscudoFisico`.

       Escrever `rdGeral` aqui fazia o encantamento decidir uma coisa que é do
       sistema, e o texto do livro ficava contradizendo o catálogo em silêncio. */
    efeitos: [{ canal: "rdEscudo", expr: "2" }] },
];

export const ENCANTAMENTOS_UNIFORME = [
  { id: "enc_unif_aeronauta", nome: "Aeronauta",
    descricao: "Seu uniforme possui uma espécie de capa ou tecido extra que lhe permite planar no ar normalmente. Enquanto estiver caindo, como uma reação o portador pode puxar suas roupas e planar no ar, no final dos turnos do portador ele cai apenas 6 metros até chegar ao chão ou alguma superfície." },
  { id: "enc_unif_ajustado", nome: "Ajustado",
    descricao: "Mesmo com modificações, o uniforme é ajustado perfeitamente para o seu próprio corpo, requerendo um sacrifício menor da agilidade. Ao utilizar um uniforme ajustado, a penalidade dele é reduzida em 1, caso possua. Se o uniforme já possuir 0 de penalidade ele concede um bônus em testes de Furtividade de +2.",
    // As duas metades da regra numa expressão só: a redução vale sempre (num
    // uniforme sem penalidade ela não tem o que reduzir) e o bônus de
    // Furtividade só existe quando a penalidade base é zero.
    efeitos: [
      { canal: "penalidadeEquip", expr: "1" },
      { canal: "bonusPericia", alvo: "furtividade", expr: "2 * (penalidade == 0)" },
    ] },
  { id: "enc_unif_blindado", nome: "Blindado",
    descricao: "Adiciona-se uma blindagem no uniforme, eliminando as possíveis brechas. A Defesa concedida pelo uniforme aumenta em 2.",
    efeitos: [{ canal: "defesa", expr: "2" }] },
  { id: "enc_unif_distorcivo", nome: "Distorcivo", usaCargas: true,
    descricao: "Com o uso de uma peculiar imbuição amaldiçoada, a energia distorce o uniforme, permitindo que ele também distorça o espaço. Este Encantamento possui cargas. Uma vez por turno, como uma Ação Livre, você pode usar uma carga para se mover imediatamente para um lugar desocupado dentro de 6 metros, sem permitir ataque de oportunidade, você deve ver ou perceber de forma eficaz para onde se move." },
  { id: "enc_unif_escaldante", nome: "Escaldante",
    descricao: "Coberto de energia altamente volátil e concentrada, o uniforme se torna quase escaldante, ferindo em caso de contato constante. Uma criatura agarrada ou que esteja agarrando o portador deve realizar um TR contra a CD de Especialização do portador, em uma falha ele receberá Xd6 de perda de vida ou metade disso em um sucesso (onde X é igual a metade do bônus de treinamento). Todo início de turno a criatura deve refazer o TR, recebendo o efeito do encantamento enquanto cumprir as condições dele." },
  { id: "enc_unif_estimulante", nome: "Estimulante", usaCargas: true,
    descricao: "O uniforme passa a contar com um compartimento cheio de estimulantes, os quais podem ser diretamente aplicados no usuário. Este Encantamento possui cargas. Você pode gastar uma reação e uma carga para conceder vantagem a uma rolagem de Fortitude, Reflexos ou Vontade que esteja fazendo." },
  { id: "enc_unif_furtivo", nome: "Furtivo",
    descricao: "Um uniforme que busca ocultar o fluxo de energia de um feiticeiro, além de ser mais fácil de se camuflar e eliminar o barulho de passos. O portador de um uniforme com esta melhoria recebe um bônus em rolagens de Furtividade igual ao custo do uniforme.",
    efeitos: [{ canal: "bonusPericia", alvo: "furtividade", expr: "custo" }] },
  { id: "enc_unif_impulso", nome: "Impulso", usaCargas: true,
    descricao: "Você propulsiona o uniforme por meio de uma explosão de energia amaldiçoada. Este Encantamento possui cargas. O portador pode gastar uma carga e uma ação de movimento, então ele deve traçar uma linha com tamanho igual ao dobro do movimento dele. Ele se move até o final da linha. Se o movimento do portador por meio da linha passar por uma estrutura, objeto ou criatura ela deve realizar um TR de Reflexos e recebe 1d10 de dano de impacto para cada 6 metros percorrido até ela em uma falha ou metade disso em um sucesso.",
    preReq: "Propulsor",
    requisitos: [{ tipo: "encantamento", encantamento: "enc_unif_propulsor" }] },
  { id: "enc_unif_isolante", nome: "Isolante",
    descricao: "Seu uniforme é feito de materiais únicos, propícios para resistir a altas e baixas temperaturas. Você recebe 5 de RD contra dano Queimante e Congelante.",
    efeitos: [
      { canal: "rdTipo", alvo: "queimante", expr: "5" },
      { canal: "rdTipo", alvo: "congelante", expr: "5" },
    ] },
  { id: "enc_unif_marcial", nome: "Marcial",
    descricao: "Pensado e projetado perfeitamente para artes marciais. Um uniforme marcial concede um bônus de +2 em testes para realizar manobras.",
    // "Para realizar": só o lado de executar, e só as quatro Manobras.
    efeitos: [{ canal: "bonusManobra", alvo: ALVO_QUATRO_MANOBRAS, expr: "2" }] },
  { id: "enc_unif_material_pesado", nome: "Material Pesado",
    descricao: "Este uniforme possui mais camadas de tecido, pedaços de metal ou uma capa embutida nele. Este uniforme concede +2 em TRs de Fortitude.",
    preReq: "O uniforme precisa possuir revestimento médio ou robusto",
    requisitos: [{ tipo: "refUniforme", refIds: ["unif_revestimento_medio", "unif_revestimento_robusto"] }],
    efeitos: [{ canal: "bonusTR", alvo: "fortitude", expr: "2" }] },
  { id: "enc_unif_propulsor", nome: "Propulsor",
    descricao: "Ao imbuir o uniforme com energia amaldiçoada, o fluxo constante parece acelerar o usuário. Enquanto vestir o uniforme o usuário recebe 3 metros de Deslocamento adicional.",
    efeitos: [{ canal: "movimento", expr: "3" }] },
  { id: "enc_unif_repulsor", nome: "Repulsor", usaCargas: true,
    descricao: "Ao armazenar recipientes lotados de energia amaldiçoada, possibilita os descarregar em resposta a uma tentativa de ataque. Este Encantamento possui cargas. Você pode consumir uma carga para, como uma Reação a um ataque corpo-a-corpo, liberar um impulso de repulsão à sua volta. Toda criatura a 1,5 metros de você deve realizar um TR de Fortitude contra sua CD de Especialização. Em uma falha ela é empurrada 3 metros na direção contrária do portador, ou metade disso se for bem sucedido.",
    preReq: "A ferramenta precisa ser de pelo menos segundo grau",
    requisitos: [{ tipo: "grauMin", grauMin: "segundo" }] },
  { id: "enc_unif_resiliente", nome: "Resiliente",
    descricao: "O uniforme é melhorado com foco em ser resistente a um tipo específico de danos. Concede redução de dano igual a 5 contra um tipo de dano (exceto os danos físicos, alma e energética). A RD aumenta para 10 se for uma ferramenta de Grau Especial.",
    escolhaTipo: "resiliente",
    efeitos: [{ canal: "rdTipo", alvoEscolhido: true, expr: "5 + 5 * (grau == 5)" }] },
  { id: "enc_unif_revestido_espinhos", nome: "Revestido com Espinhos",
    descricao: "O uniforme é revestido de espinhos. Sempre que o portador de um uniforme com esta Melhoria for alvo de um ataque corpo a corpo e o agressor estiver adjacente ao portador o agressor deve realizar um TR de Fortitude contra a CD de Especialização do portador, em uma falha ele recebe Xd6 + modificador de constituição do portador, de dano perfurante (onde X é igual ao bônus de treinamento) ou metade disso em um sucesso." },
  { id: "enc_unif_ricochete", nome: "Ricochete", usaCargas: true,
    descricao: "Emanando uma densa aura, o uniforme passa a poder ricochetear projéteis. Você recebe 20% (2 ou menos em 1d10) de chance de falha contra todo ataque a distância que o tenho como alvo. Este é um Encantamento com cargas. Você pode consumir uma carga para, como uma reação a um ataque a distância, aumentar a porcentagem de falha para 50% (5 ou menos em uma rolagem 1d10) até o começo do seu próximo turno." },
];

/** Lista de encantamentos disponível para um tipo de equipamento. */
export const ENCANTAMENTOS_POR_TIPO = {
  arma: ENCANTAMENTOS_ARMA,
  escudo: ENCANTAMENTOS_ESCUDO,
  uniforme: ENCANTAMENTOS_UNIFORME,
};

/**
 * Onde a RD do escudo mora, neste sistema.
 *
 * Na criatura é RD Geral (autor, 2026-08-01: *"RD Geral, exceto Alma"*), no
 * jogador é RD Física, como o livro escreve na tabela de grau e no Reforçado.
 * Vale para as três parcelas juntas: a RD base do escudo, a do grau da
 * Ferramenta e o encantamento Reforçado. Ver a divergência `rdEscudoFisico`.
 */
export const canalRdEscudo = (sistema) =>
  (regraDo(sistema, "rdEscudoFisico") === "player" ? "rdFisico" : "rdGeral");

/**
 * Este sistema cobra o grau por encantamento escolhido?
 *
 * Na criatura sim, e é preço deliberado. No jogador não: a própria tabela de
 * grau do livro dele CONCEDE encantamentos, e cobrar o grau por usar o que o
 * grau deu se morderia. Ver a divergência `reducaoDeGrau`.
 */
export const reduzGrauPorEncantamento = (sistema) =>
  regraDo(sistema, "reducaoDeGrau") !== "player";

/* ⚠ Chave de CONTEXTO, com `#` de propósito: o tokenizer do DSL nunca aceita
   `#` num identificador, então nenhuma expressão a lê como variável e o
   vocabulário a ignora pelo mesmo sinal. Mesmo truque do `#marcas`. Ela viaja
   assim porque o `resolveFerramenta` só recebe o contexto. */
const CHAVE_REDUZ_GRAU = "#reduzGrau";

/* A mesma forma, para a liberação `segundaHabilidadeUnica`: o `resolveFerramenta`
   só recebe o contexto, e é por ele que fica sabendo se a segunda existe. */
const CHAVE_SEGUNDA_UNICA = "#segundaUnica";

/**
 * Os encantamentos que ESTE sistema oferece.
 *
 * ⚠ Encantamento com `sistema` declarado só aparece lá. Hoje o único é o
 * Isolante de escudo, que é letra morta na criatura porque a RD do escudo dela é
 * Geral e já cobre todo tipo menos alma.
 *
 * Sem `sistema` na entrada, ela vale para os dois, que é o caso de 39 dos 40.
 */
export function encantamentosDe(tipo, sistema) {
  const lista = ENCANTAMENTOS_POR_TIPO[tipo] ?? [];
  return lista.filter((e) => !e.sistema || regraDo(sistema, "rdEscudoFisico") === e.sistema);
}

const ENCANT_BY_ID = Object.fromEntries(
  [...ENCANTAMENTOS_ARMA, ...ENCANTAMENTOS_ESCUDO, ...ENCANTAMENTOS_UNIFORME].map((e) => [e.id, e]),
);
export const getEncantamento = (id) => ENCANT_BY_ID[id] ?? null;

/** Opções vivas, incluindo os tipos que um Addon acrescentou à categoria. */
export function tiposDoEncantamento(encId) {
  const escolha = getEncantamento(encId)?.escolhaTipo;
  if (escolha === "elemental") return tiposDeDanoDaCategoria("elemental");
  if (escolha === "resiliente") return CATEGORIAS_DANO
    .filter((c) => c.id !== "fisico")
    .flatMap((c) => tiposDeDanoDaCategoria(c.id))
    .filter((t) => t.id !== "alma" && t.id !== "energetico");
  return [];
}

/** Uma posição sem resposta continua ocupando vaga, mas não concede RD. */
export function escolhasDeTiposEncantamento(encId, bruto) {
  const enc = getEncantamento(encId);
  if (!enc?.escolhaTipo) return [];
  const opcoes = new Set(tiposDoEncantamento(encId).map((t) => t.id));
  const lista = Array.isArray(bruto) && bruto.length ? bruto : [null];
  return (enc.repetivel ? lista : lista.slice(0, 1))
    .map((tipo) => opcoes.has(tipo) ? tipo : null);
}

/* ---------- Grau Especial: exemplo (Nuvem Brincalhona) ---------- */
/* Ferramentas de Grau Especial são únicas: cada uma tem uma habilidade própria,
   criada pelo jogador com o Narrador. O livro dá um exemplo. */
export const FA_GRAU_ESPECIAL_EXEMPLO = {
  nome: "Nuvem Brincalhona",
  subtitulo: "Ferramenta Amaldiçoada de Grau Especial, Nunchaku Pesado",
  descricao: "Um bastão dividido em três seções, conectadas por anéis entre as juntas. Surpreendentemente, essa é a única Ferramenta Amaldiçoada de grau especial que não tem um Feitiço, mas sim depende completamente da força bruta do usuário. A Nuvem Brincalhona é um Nunchaku Pesado de grau especial, com os Encantamentos: Amplificadora, Balanceada, Destruidora e Potente.",
  habilidade: {
    nome: "Potência Incomparável",
    descricao: "Para cada ponto em seu Modificador de Força, seus ataques com a Nuvem Brincalhona tem seu dano aumentado em 1 nível.",
  },
};

/* ---------- Identificação de Ferramentas Amaldiçoadas ---------- */
/* Teste de Feitiçaria, CD 20 + 5 por grau acima do quarto. +10 para descobrir a
   habilidade única de uma de Grau Especial. Texto de regra para a UI. */
export const FA_IDENTIFICACAO_CD = { quarto: 20, terceiro: 25, segundo: 30, primeiro: 35, especial: 40 };

/* ---------- Checagem de pré-requisito de encantamento ---------- */
/* ctx = { def, grauValue, escolhidos: [ids], selfId }. Devolve
   { ok, motivo }. `def` é a definição do equipamento base da entrada. */
export function avaliarRequisitoEncantamento(req, ctx) {
  const { def, grauValue, escolhidos = [] } = ctx;
  const rankAtual = AFTY_GRAUS.find((g) => g.value === grauValue)?.rank ?? 0;
  switch (req.tipo) {
    case "grauMin": {
      const rankReq = AFTY_GRAUS.find((g) => g.value === req.grauMin)?.rank ?? 99;
      const label = AFTY_GRAUS.find((g) => g.value === req.grauMin)?.label ?? req.grauMin;
      return { ok: rankAtual >= rankReq, motivo: `Ferramenta de ${label}` };
    }
    case "encantamento": {
      const alvo = getEncantamento(req.encantamento);
      return { ok: escolhidos.includes(req.encantamento), motivo: `Ter ${alvo?.nome ?? "encantamento"}` };
    }
    case "outroEncantamento": {
      const outros = escolhidos.filter((id) => id !== ctx.selfId);
      return { ok: outros.length >= 1, motivo: "Já possuir outro encantamento" };
    }
    case "danoArma": {
      const tipos = danoTiposDaArma(def);
      const ok = tipos.some((t) => req.danoTipos.includes(t));
      const nomes = req.danoTipos.map((t) => (TIPOS_DANO[t] ?? t).toLowerCase()).join(" ou ");
      return { ok, motivo: `Dano ${nomes}` };
    }
    case "categoriaArma": {
      const ok = req.categorias.includes(def?.categoria) ||
        (req.arremessavel && !!def?.props?.arremessavel);
      const nomes = req.categorias.map((c) => ARMA_CATEGORIAS.find((x) => x.value === c)?.label ?? c).join(" ou ");
      return { ok, motivo: nomes };
    }
    case "refEscudo":
      return { ok: req.refIds.includes(def?.id), motivo: "Escudo leve ou médio" };
    case "refUniforme":
      return { ok: req.refIds.includes(def?.id), motivo: "Revestimento médio ou robusto" };
    default:
      return { ok: true, motivo: "" };
  }
}

/** Tipos de dano que uma arma causa (para o pré-requisito de Afiada). */
function danoTiposDaArma(def) {
  const d = def?.dano;
  if (!d) return [];
  if (Array.isArray(d.dados)) return d.dados.map((x) => x.tipo).filter(Boolean);
  return d.tipo ? [d.tipo] : [];
}

/* ============================================================ */
/* ITENS ESPECIAIS                                              */
/* ============================================================ */

export const ITEM_CATEGORIAS = [
  { value: "acessorio",  label: "Acessórios",
    descricao: "Itens equipados pelos personagens e que, enquanto em sua posse, concedem efeitos especiais e melhorias." },
  { value: "espiritual", label: "Espirituais",
    descricao: "Criados a partir da conexão, controle e canalização da energia amaldiçoada pura e de pequenos espíritos amaldiçoados com funcionalidades específicas." },
  { value: "farmaco",    label: "Fármacos",
    descricao: "Sintetizados com kits de médicos e diferentes substâncias sendo refinadas e concentradas, cuidando da saúde tanto remediando quanto prevenindo." },
  { value: "mistura",    label: "Misturas",
    descricao: "Formadas a partir da combinação de elementos e substâncias, cuja mescla dá um novo efeito." },
  { value: "talisma",    label: "Talismãs",
    descricao: "Encravados na madeira e entalhados com símbolos e selos de proteção, que dão efeitos temporários, imediatos ou que perduram. Por padrão, um talismã tem que ocupar o espaço de uma mão para ser usado." },
];

/* `efeito` só existe nos itens cujo benefício o motor consegue ler.
   `aplicado: true` significa que deriveAfty realmente soma. Os demais
   dependem de sistema que não existe (Perícias, Estamina, Dados de Vida,
   Exaustão, condições) e ficam inertes de propósito.

   `efeito.motor` é a saída GERAL, aberta em 2026-08-03: `{ canal, alvo?, expr }`
   no catálogo inteiro do Motor, como os encantamentos já faziam. Os campos
   nomeados acima dela (`hpMax`, `cd`, `atributo`, `pericia`) são os antigos e
   continuam valendo, mas item novo deve usar o `motor`.

   `cura` marca o item que CURA, e vira uma linha no card de Cura da aba
   Habilidades. Basta CARREGAR (consumir um talismã não pede equipar):
     fixo      -> pontos de vida curados, número fechado
     fracaoPV  -> fração do PV MÁXIMO do portador (1 = tudo, 0,5 = metade)
     alcance   -> rótulo da linha
   ⚠ Item que cura é FLAT: os canais de cura não entram nele. "curando-se em 10
   pontos de vida" é número do talismã, e não uma cura que a criatura realiza.
   Ver o cabeçalho de afty-cura.js. */

export const ITENS_ESPECIAIS = [
  /* ---------- CUSTO 1 ---------- */
  { id: "it_antidoto_simples", nome: "Antídoto Simples", categoria: "farmaco", custo: 1,
    descricao: "Um simples antídoto, capaz de neutralizar venenos mais leves. O antídoto pode ser consumido como uma ação bônus, curando da condição envenenado e/ou qualquer veneno de custo 1 ou que venha de uma maldição de quarto grau." },
  { id: "it_brinco_da_comunicacao", nome: "Brinco da Comunicação", categoria: "acessorio", custo: 1,
    descricao: "Um par de brincos imbuídos com uma técnica de comunicação. Usar um desses brincos permite que o usuário sintonize com até 6 outras pessoas que também estejam usando um. Todos sintonizados na mesma conexão conseguem se comunicar mentalmente desde que estejam dentro de 30 metros. Sintonizar um brinco dentro de combate é uma ação completa, e enquanto se comunica o brinco brilha em um brilho perceptível por qualquer pessoa." },
  { id: "it_chaveiro_canalizador", nome: "Chaveiro Canalizador", categoria: "acessorio", custo: 1,
    descricao: "Um chaveiro que canaliza energia amaldiçoada, refinando-a e dificultando resistir. Um personagem com o chaveiro canalizador tem a sua CD Amaldiçoada aumentada em 1.",
    efeito: { cd: 1, aplicado: true } },
  { id: "it_injecao_estimulante", nome: "Injeção Estimulante", categoria: "farmaco", custo: 1,
    descricao: "Uma injeção criada a partir de uma mescla de medicina e controle de energia amaldiçoada. Ela tem uma única carga e a injetar faz com que você receba +2 de bônus em toda rolagem de perícia usando um atributo a sua escolha durante 10 minutos. Dentro de combate, injetar é uma ação bônus." },
  { id: "it_mix_energetico_pequeno", nome: "Mix Energético Pequeno", categoria: "farmaco", custo: 1,
    descricao: "Um conjunto de suplementos e substâncias que conseguem recuperar a energia e vigor físico, concentrados em uma cápsula. Como uma ação bônus, é possível consumir o mix, recuperando 3 pontos de estamina." },
  { id: "it_oleo_amolador", nome: "Óleo Amolador", categoria: "mistura", custo: 1,
    descricao: "Um pequeno recipiente cheio de um óleo que aumenta o potencial de uma arma, amolando-a. Pode ser aplicado em duas armas antes de acabar; uma arma coberta com óleo amolador recebe o traço Mortal d6. O óleo dura um dia." },
  { id: "it_oleo_flamejante", nome: "Óleo Flamejante", categoria: "mistura", custo: 1,
    descricao: "Um óleo que deixa a arma extremamente inflamável, cobrindo-se de chamas com o menor dos esforços. Pode ser aplicado em duas armas antes de acabar; uma arma coberta com óleo flamejante recebe o traço Modular Queimante. O óleo dura 10 minutos." },
  { id: "it_perola_carregada", nome: "Pérola Carregada", categoria: "espiritual", custo: 1,
    descricao: "Uma pequena pérola carregada com energia amaldiçoada, usada para recuperar do próprio estoque. Como uma ação bônus, é possível consumir a pérola, recuperando 3 pontos de energia amaldiçoada." },
  { id: "it_remedio_simples", nome: "Remédio Simples", categoria: "farmaco", custo: 1,
    descricao: "Um simples remédio, capaz de forçar uma reação regenerativa do corpo. Como uma ação comum, é possível consumir o remédio e gastar seus dados de vida para se curar, com um limite igual a quatro dados de vida." },
  { id: "it_simbolo_da_vida", nome: "Símbolo da Vida", categoria: "talisma", custo: 1,
    descricao: "Uma espécie de pequena ficha ou amuleto, encravado em madeira e imbuído com energia reversa. Como uma ação bônus, é possível o destruir para liberar a energia em si mesmo, curando-se em 10 pontos de vida.",
    cura: { fixo: 10, alcance: "Você" } },
  { id: "it_talisma_de_barreira", nome: "Talismã de Barreira", categoria: "talisma", custo: 1,
    descricao: "Um pequeno talismã que armazena uma barreira amaldiçoada. Pode usá-lo como uma ação bônus, invocando quatro paredes, cada uma possuindo 15 pontos de vida e ocupando 1,5 metros cada. Após usado, o talismã se esvai." },
  { id: "it_veneno_debilitante", nome: "Veneno Debilitante", categoria: "mistura", custo: 1,
    descricao: "Um pote de veneno cujo foco é atingir o corpo, debilitando-o. Contato, o alvo terá seu deslocamento reduzido pela metade." },
  { id: "it_veneno_intenso", nome: "Veneno Intenso", categoria: "mistura", custo: 1,
    descricao: "Um pote de veneno intenso e concentrado, com o propósito de invadir o corpo do alvo. Contato, o alvo ficará Envenenado durante uma rodada." },

  /* ---------- CUSTO 2 ---------- */
  { id: "it_amuleto_do_vislumbre", nome: "Amuleto do Vislumbre", categoria: "acessorio", custo: 2,
    descricao: "Um amuleto amaldiçoado que fornece ao portador capacidade de vislumbrar tudo ao seu redor com perfeição. O usuário deste item recebe visão no escuro com alcance de 9 metros, além de um bônus de +2 em rolagens de Percepção. Uma vez ao dia, você pode, como uma ação bônus, se tornar capaz de enxergar com os olhos fechados em 9 metros de diâmetro por 1 minuto.",
    /* ⚠ ESTES +2 FICARAM PARADOS DE 2026-07-22 A 2026-09-05, e o log dizia o
       contrário. A sessão de 2026-08-01 declarou que o Amuleto e o Sob Medida
       tinham entrado juntos pelo canal `bonusPericia`, e só o Sob Medida
       entrou: este ficou com `aplicado: false` e o consumidor lá embaixo
       (`if (ef?.aplicado ...)`) jogava a linha fora sem sintoma nenhum.

       As duas Pulseiras, que estão logo abaixo, seguem inertes com razão: elas
       concedem TREINO numa perícia à escolha, e escolha de item não tem tela.
       Este aqui nomeia a perícia, então nunca teve bloqueio. */
    efeito: { pericia: { percepcao: 2 }, aplicado: true } },
  { id: "it_antidoto_intermediario", nome: "Antídoto Intermediário", categoria: "farmaco", custo: 2,
    descricao: "Um simples antídoto, capaz de neutralizar venenos mais leves. O antídoto pode ser consumido como uma ação bônus, curando da condição envenenado e/ou qualquer veneno de custo 2 ou que venha de uma maldição de terceiro grau ou inferior." },
  { id: "it_apanhador_de_saude", nome: "Apanhador de Saúde", categoria: "acessorio", custo: 2,
    descricao: "Um pequeno amuleto com formato semelhante ao de um apanhador de sonhos, o qual atrai boas energias. Sempre que um portador do acessório for curado, recebe +1 de cura por dado, com um limite de cura adicional igual a metade do seu nível.",
    efeito: { aplicado: true, motor: [
      { canal: "curaPorDado", expr: "1" },
      { canal: "curaPorDadoTeto", expr: "piso(nd / 2)" },
    ] } },
  { id: "it_bracelete_do_vigor", nome: "Bracelete do Vigor", categoria: "acessorio", custo: 2,
    descricao: "Um bracelete que entra em sintonia com o corpo e acentua o físico, concedendo um maior vigor para o seu portador. Enquanto estiver utilizando o bracelete do vigor, os seus pontos de vida máximos aumentam em 10.",
    efeito: { hpMax: 10, aplicado: true } },
  { id: "it_conjunto_de_perolas_carregadas", nome: "Conjunto de Pérolas Carregadas", categoria: "espiritual", custo: 2,
    descricao: "Um conjunto de pérolas carregadas com energia amaldiçoada. Como uma ação bônus, é possível consumir o conjunto de pérolas, recuperando 6 pontos de energia amaldiçoada." },
  { id: "it_faixa_de_foco", nome: "Faixa de Foco", categoria: "acessorio", custo: 2,
    descricao: "Uma faixa que quando presa ao seu portador o permite focar e manter a concentração. Você recebe um bônus de +2 em testes para manter a concentração e, uma vez por dia, você pode escolher não perder a concentração ao invés de realizar um teste.",
    // O uso por dia ("não perder a concentração") é de mesa. O +2 virou número
    // em 2026-09-15, quando a Concentração ganhou linha própria.
    efeito: { aplicado: true, motor: [{ canal: "bonusManobra", alvo: "concentracao", expr: "2" }] } },
  { id: "it_injecao_de_adrenalina", nome: "Injeção de Adrenalina", categoria: "farmaco", custo: 2,
    descricao: "Uma injeção com uma dose considerável de adrenalina, que o faz esquecer temporariamente do cansaço. Usar a injeção é uma ação bônus; ao usar ela, seu nível de Exaustão é reduzido em 1 até o final da cena, voltando imediatamente após o término dela." },
  { id: "it_mix_energetico_medio", nome: "Mix Energético Médio", categoria: "farmaco", custo: 2,
    descricao: "Um conjunto reforçado de suplementos e substâncias que aumentam a recuperação do vigor físico. Como uma ação bônus, é possível consumir o mix, recuperando 6 pontos de estamina." },
  { id: "it_pulseira_magistral", nome: "Pulseira Magistral", categoria: "acessorio", custo: 2,
    descricao: "Uma pulseira cujas propriedades conseguem extrair mais as capacidades de quem a usa, melhorando uma perícia. Enquanto estiver usando a pulseira magistral, o usuário se torna treinado em uma perícia a sua escolha.",
    // A perícia é ESCOLHA da entrada do inventário (`escolhaPericia`). Sem a
    // escolha a linha não emite nada e a aba avisa. Ver `resolveEquipamentos`.
    efeito: { escolhePericia: "treinado", aplicado: true } },
  { id: "it_remedio_intermediario", nome: "Remédio Intermediário", categoria: "farmaco", custo: 2,
    descricao: "Um remédio mais complexo, capaz de forçar uma reação regenerativa avançada no corpo. Como uma ação comum, é possível consumir o remédio e gastar seus dados de vida para se curar, com um limite igual a oito dados de vida." },
  { id: "it_simbolo_de_vida_florescente", nome: "Símbolo de Vida Florescente", categoria: "talisma", custo: 2,
    descricao: "Uma ficha ou amuleto encravado em madeira e com quantidades modestas de energia reversa, o que dá um sutil brilho e calor. Como uma ação bônus, é possível o destruir para liberar energia em si mesmo, curando-se em 25 pontos de vida.",
    cura: { fixo: 25, alcance: "Você" } },
  { id: "it_talisma_de_barreira_superior", nome: "Talismã de Barreira Superior", categoria: "talisma", custo: 2,
    descricao: "Melhorando no talismã de barreira, ela é tecida com mais cuidado e foco em uma maior agilidade. Pode usá-lo como uma ação bônus ou como uma reação, invocando quatro paredes, cada uma possuindo 25 pontos de vida e ocupando 1,5 metros cada. Após usado, o talismã se esvai." },
  { id: "it_veneno_desnorteante", nome: "Veneno Desnorteante", categoria: "mistura", custo: 2,
    descricao: "Um pote de veneno cuja composição foca em atingir o sistema nervoso de uma criatura. Contato, o alvo ficará Desprevenido durante uma rodada." },

  /* ---------- CUSTO 3 ---------- */
  { id: "it_aneis_do_conhecimento", nome: "Anéis do Conhecimento", categoria: "acessorio", custo: 3,
    descricao: "Um conjunto de peculiares anéis, forjados e imbuídos com energia amaldiçoada e conhecimentos, prendendo-se na pele e se conectando ao usuário. Os anéis aumentam o valor de Sabedoria do usuário em 2, podendo superar o seu limite de atributo, até o máximo de 30.",
    efeito: { atributo: { sabedoria: 2 }, superaLimite: true, aplicado: true } },
  { id: "it_antidoto_superior", nome: "Antídoto Superior", categoria: "farmaco", custo: 3,
    descricao: "Um simples antídoto, capaz de neutralizar venenos mais leves. O antídoto pode ser consumido como uma ação bônus, curando da condição envenenado e/ou qualquer veneno de custo 3 ou que venha de uma maldição de segundo grau ou inferior." },
  { id: "it_bracelete_da_forca", nome: "Bracelete da Força", categoria: "acessorio", custo: 3,
    descricao: "Firme e forjado a partir do mais forte aço, esse bracelete aumenta o valor de Força do usuário em 2, podendo superar o seu limite de atributo, até o máximo de 30.",
    efeito: { atributo: { forca: 2 }, superaLimite: true, aplicado: true } },
  { id: "it_chaveiro_absorsor", nome: "Chaveiro Absorsor", categoria: "acessorio", custo: 3,
    descricao: "Um pequeno adereço espiritual, semelhante a um chaveiro, o qual é capaz de absorver energia amaldiçoada a partir de vestígios. Sempre que eliminar um inimigo que possua energia amaldiçoada ou seja formado por energia, você recupera 2 pontos de energia amaldiçoada." },
  { id: "it_cinturao_do_inabalavel", nome: "Cinturão do Inabalável", categoria: "acessorio", custo: 3,
    descricao: "Um robusto cinturão metálico, com uma correnteza de energia amaldiçoada que é transmitida e reforça o físico do usuário. O cinturão aumenta o valor de Constituição do usuário em 2, podendo superar o seu limite de atributo, até o máximo de 30.",
    efeito: { atributo: { constituicao: 2 }, superaLimite: true, aplicado: true } },
  { id: "it_dominio_simples_contido", nome: "Domínio Simples Contido", categoria: "talisma", custo: 3,
    descricao: "Um pequeno tubo com um domínio simples armazenado. Pode ser usado como uma ação comum, erguendo um domínio simples sem custo de energia, o qual se mantém por até 2 rodadas, protegendo apenas o portador do item. Após ser usado, o tubo se torna inútil, com a técnica armazenada se esvaindo." },
  { id: "it_faixas_celeres", nome: "Faixas Céleres", categoria: "acessorio", custo: 3,
    descricao: "Várias faixas leves e quase transparentes, as quais quando amarradas em uma pessoa, usam da energia imbuída para estimular os reflexos e agilidade. As faixas aumentam o valor de Destreza do usuário em 2, podendo superar o seu limite de atributo, até o máximo de 30.",
    efeito: { atributo: { destreza: 2 }, superaLimite: true, aplicado: true } },
  { id: "it_mistura_profana", nome: "Mistura Profana", categoria: "mistura", custo: 3,
    descricao: "Uma mistura feita a partir de energia amaldiçoada concentrada e em estado ativo, capaz de estimular o fluxo interno de energia de um feiticeiro, mas possuindo um preço. Como uma ação comum, pode-se consumir a mistura profana, reduzindo o custo de todas as habilidades que utilizem energia amaldiçoada em 1 ponto, durante uma cena. Após o fim da cena, o personagem recebe 1 nível de exaustão." },
  { id: "it_mix_energetico_grande", nome: "Mix Energético Grande", categoria: "farmaco", custo: 3,
    descricao: "Uma pílula robusta e com concentrações extremas de substâncias que recuperam o físico e vigor. Como uma ação bônus, é possível consumir o mix, recuperando 10 pontos de estamina." },
  { id: "it_ombreiras_do_vigor_superior", nome: "Ombreiras do Vigor Superior", categoria: "acessorio", custo: 3,
    descricao: "Ombreiras que quando usadas em conjunto dos Braceletes do Vigor, trazem todo o potencial de resistência de um feiticeiro. Enquanto estiver utilizando as Ombreiras do Vigor Superior, os seus pontos de vida máximos aumentam em 20.",
    efeito: { hpMax: 20, aplicado: true } },
  { id: "it_ornamento_fascinante", nome: "Ornamento Fascinante", categoria: "acessorio", custo: 3,
    descricao: "Um ornamento com joias e uma beleza notável, além de um toque do jujutsu para o conceder um aspecto agradável que um acessório não poderia alcançar normalmente. O ornamento aumenta o valor de Presença do usuário em 2, podendo superar o seu limite de atributo, até o máximo de 30.",
    efeito: { atributo: { presenca: 2 }, superaLimite: true, aplicado: true } },
  { id: "it_pingente_do_intelecto", nome: "Pingente do Intelecto", categoria: "acessorio", custo: 3,
    descricao: "Leve, sutil e coberto de inscrições anciãs, esse pingente aumenta o valor de Inteligência do usuário em 2, podendo superar o seu limite de atributo, até o máximo de 30.",
    efeito: { atributo: { inteligencia: 2 }, superaLimite: true, aplicado: true } },
  { id: "it_pulseira_primacial", nome: "Pulseira Primacial", categoria: "acessorio", custo: 3,
    descricao: "Uma pulseira especial, a qual consegue levar além uma perícia do usuário. Enquanto estiver usando a pulseira primacial, o usuário se torna mestre em uma perícia a sua escolha, desde que já seja treinado nela.",
    // "desde que já seja treinado nela": o Motor só concede a faixa de Mestre
    // quando a perícia escolhida já tem treino por outra fonte.
    efeito: { escolhePericia: "mestre", aplicado: true } },
  { id: "it_remedio_complexo", nome: "Remédio Complexo", categoria: "farmaco", custo: 3,
    descricao: "Um remédio de criação complexa. Como uma ação comum, é possível consumir o remédio e gastar seus dados de vida para se curar, com um limite igual a doze dados de vida." },
  { id: "it_terco_de_perolas_carregadas", nome: "Terço de Pérolas Carregadas", categoria: "espiritual", custo: 3,
    descricao: "Um terço criado a partir de pérolas carregadas com energia amaldiçoada. Como uma ação bônus, é possível consumir o terço, recuperando 10 pontos de energia amaldiçoada." },
  { id: "it_veneno_maldito", nome: "Veneno Maldito", categoria: "mistura", custo: 3,
    descricao: "Um veneno feito a partir de uma substância semelhante ao sangue de maldições, com propriedades extremamente nocivas. Contato, o alvo ficará Exposto (Envenenado) durante três rodadas." },

  /* ---------- CUSTO 4 ---------- */
  { id: "it_antidoto_absoluto", nome: "Antídoto Absoluto", categoria: "farmaco", custo: 4,
    descricao: "Um antídoto absoluto, confeccionado com a mais refinada medicina, capaz de neutralizar qualquer veneno ou toxina. O antídoto pode ser consumido como uma ação bônus, sendo curado da condição envenenado e/ou qualquer veneno de custo 4 ou que venha de uma maldição de primeiro grau ou inferior." },
  { id: "it_elixir_da_vida", nome: "Elixir da Vida", categoria: "espiritual", custo: 4,
    descricao: "Sendo o suprassumo da energia amaldiçoada, o elixir da vida incita uma vitalidade sem precedentes naquele que o consumir, usando da essência de várias maldições e junção de energia reversa. Como uma ação bônus, é possível consumir o elixir da vida, podendo usar todos os seus dados de vida para se curar, somando o dobro do seu modificador de constituição em cada um; você recebe vantagem e +5 em testes de resistência de Fortitude pelo resto da cena, assim como em Integridade." },
  { id: "it_laco_da_vida", nome: "Laço da Vida", categoria: "acessorio", custo: 4,
    descricao: "Um pequeno laço vermelho, imbuído com quantidades excessivas de energia reversa. Um feiticeiro que tenha o laço preso a si é capaz de se prender a vida: caso um personagem com um laço da vida vá morrer, tal morte é ignorada e o laço se desgasta, sumindo. Ao evitar a morte com este item, o personagem cura metade dos seus pontos de vida, mas recebe 1 nível de exaustão. O Laço da Vida não funciona caso o feiticeiro já esteja com 5 níveis de Exaustão.",
    cura: { fracaoPV: 0.5, alcance: "Você" } },
  { id: "evento_yamata_pingente_amaterasu", nome: "Pingente de Amaterasu", categoria: "acessorio", custo: 4,
    evento: true, exclusivoDe: "Yamata", unico: true, colecao: "tesouros_sagrados_japao",
    descricao: "Relíquia de evento de Yamata. Enquanto estiver equipado e sua portadora estiver sob a luz do sol, aumenta todos os seus atributos em 2. Quando reunido aos outros dois Tesouros Sagrados do Japão, o conjunto sempre traz o sol, mantendo o benefício ativo independentemente do ambiente.",
    efeito: { aplicado: true, condicao: "sol", motor: [
      { canal: "atributo", alvo: "forca", expr: "2" },
      { canal: "atributo", alvo: "destreza", expr: "2" },
      { canal: "atributo", alvo: "constituicao", expr: "2" },
      { canal: "atributo", alvo: "inteligencia", expr: "2" },
      { canal: "atributo", alvo: "sabedoria", expr: "2" },
      { canal: "atributo", alvo: "presenca", expr: "2" },
    ] } },
  { id: "it_lagrima_de_shinigami", nome: "Lágrima de Shinigami", categoria: "mistura", custo: 4,
    descricao: "O mais letal veneno já conhecido, capaz de imbuir uma arma com tamanha letalidade que passou a ser conhecido como a lágrima de um shinigami. Contato, o alvo perde 2d10 pontos de vida e tem sua Defesa reduzida em 4, e passa a gastar 2 PE adicionais sempre que usar energia amaldiçoada até o final da cena (perde 2d10 de vida, fica Amedrontado e Exposto por 2 rodadas)." },
  { id: "it_simbolo_de_vida_absoluta", nome: "Símbolo de Vida Absoluta", categoria: "talisma", custo: 4,
    descricao: "Encravado e entalhado com os símbolos de absoluta saúde e vida, esse símbolo consegue canalizar em sua máxima a vida. Como uma ação livre, é possível o destruir para liberar energia em si mesmo, recuperando todos os seus pontos de vida, até o máximo, além de receber pontos de vida temporários igual ao triplo do seu nível de personagem.",
    cura: { fracaoPV: 1, alcance: "Você" } },
  { id: "it_talisma_do_apice", nome: "Talismã do Ápice", categoria: "talisma", custo: 4,
    descricao: "Um talismã que quando destruído liberta uma quantidade excessiva de energia, a qual é direcionada a um atributo específico do usuário. Ao usar o talismã, o valor de um atributo a sua escolha se torna 30 durante um minuto (10 rodadas dentro de um combate) e ele se quebra." },
];

/* ============================================================ */
/* KITS DE FERRAMENTAS                                          */
/* ============================================================ */
/* Usados durante descansos ou interlúdios. Um personagem só pode usar um
   kit no qual possua TREINAMENTO, e ser treinado num Ofício dá
   treinamento no kit dele (Ofício (Cozinheiro) dá ferramentas de
   cozinheiro). Todo teste com o kit é um teste do Ofício respectivo.
   ⚠ Nada disso é validado: Perícias e Ofícios do personagem não existem.

   Ordem do array = ordem do livro (Ferreiro vem antes de Farmacêutico),
   mesma convenção das Aptidões e Especializações. */

export const KIT_CUSTO = 1;

/** Custo máximo de item que o personagem consegue CRIAR, por nível.
    O livro para no 20. Acima disso continua em 4, que é o teto da tabela. */
export function custoMaximoCriacao(nd) {
  const n = Math.max(1, nd ?? 1);
  if (n <= 5) return 1;
  if (n <= 10) return 2;
  if (n <= 16) return 3;
  return 4;
}

/** Benefícios de refeição do cozinheiro. CD 15, +5 por benefício adicional.
    `porGrau` multiplica pelo rank do grau do cozinheiro (1 a 5). */
export const REFEICOES_COZINHEIRO = [
  { id: "energetica", nome: "Energética",
    descricao: "Consumir uma refeição energética concede energia amaldiçoada temporária igual ao bônus de treinamento do cozinheiro." },
  { id: "leve", nome: "Leve", porGrau: 3,
    descricao: "Consumir uma refeição leve concede um aumento no Deslocamento de 3 metros para cada grau do cozinheiro. 3 para quarto, 6 para terceiro, 9 para segundo, 12 para primeiro e 15 para especial." },
  { id: "nutritiva", nome: "Nutritiva",
    descricao: "Consumir uma refeição nutritiva concede um bônus de +2 em um número de TRs igual a metade do bônus de treinamento do cozinheiro." },
  { id: "picante", nome: "Picante",
    descricao: "Consumir uma refeição picante concede +2 em jogadas de ataque." },
  { id: "reforcada", nome: "Reforçada",
    descricao: "Consumir uma refeição reforçada concede +2 na Defesa." },
  { id: "refrescante", nome: "Refrescante",
    descricao: "Consumir uma refeição refrescante permite a quem a comeu escolher realizar um teste com vantagem. Após isso, este benefício se encerra." },
  { id: "revigorante", nome: "Revigorante", porGrau: 5,
    descricao: "Consumir uma refeição revigorante concede 5 pontos de vida temporários para cada grau do cozinheiro." },
];

/* O livro não diz quantos espaços um kit ocupa, então vale o padrão dele:
   um item ocupa um espaço. ⚠ CONFIRMAR com o autor. */
export const KITS_FERRAMENTAS = [
  { id: "kit_alfaiate", nome: "Ferramentas de Alfaiate", oficio: "Alfaiate", custo: KIT_CUSTO, espacos: 1,
    cria: ["acessorio", "uniforme"],
    limite: "1 acessório por interlúdio até o nível 9, 2 a partir do 10. Um uniforme com revestimento por interlúdio.",
    descricao: "O kit de ferramentas de alfaiate é focado na criação de acessórios especiais e uniformes, feitos sob medida com o uso de habilidade manual e jujutsu. Entretanto, criar acessórios amaldiçoados é complexo e custoso: do nível 1 ao 9, você só pode criar 1 acessório por interlúdio; a partir do nível 10 você pode criar 2 acessórios por interlúdio. Você pode criar um uniforme com revestimento por interlúdio." },
  { id: "kit_alquimia", nome: "Ferramentas de Alquimia", oficio: "Alquimia", custo: KIT_CUSTO, espacos: 1,
    cria: ["mistura"], limite: "Sem limite.",
    descricao: "O kit de ferramentas de alquimia possibilita misturar elementos e substâncias para criar algo novo, podendo ser tanto venenos quanto misturas com efeitos diferenciados. Possuir treinamento em ferramentas de alquimia permite criar itens especiais do tipo Mistura; não há um limite de quantas misturas podem ser criadas." },
  { id: "kit_canalizador", nome: "Ferramentas de Canalizador", oficio: "Canalizador", custo: KIT_CUSTO, espacos: 1,
    cria: ["espiritual"], limite: "Sem limite.",
    descricao: "O kit de ferramentas de canalizador é um conjunto de peculiares amuletos, pérolas e outros itens espirituais, que permitem canalizar energia amaldiçoada e alguns espíritos amaldiçoados menores em itens. Possuir treinamento em ferramentas de canalizador permite criar itens especiais do tipo Espiritual; não há um limite de quantos itens espirituais podem ser criados." },
  { id: "kit_cozinheiro", nome: "Ferramentas de Cozinheiro", oficio: "Cozinheiro", custo: KIT_CUSTO, espacos: 1,
    cria: [], limite: "Mecânica própria: refeições com benefício, CD 15 e +5 por benefício adicional.",
    refeicoes: true,
    descricao: "O kit de ferramentas de cozinheiro dá a capacidade de extrair ao máximo habilidades culinárias, criando refeições da maior qualidade, as quais passam a até mesmo conferir benefícios para aqueles que as consumirem. Ser treinado em Ofício (cozinheiro) permite produzir refeições com propriedades especiais. Durante um descanso, um personagem treinado pode preparar uma refeição que concede benefícios especiais. Produzir uma refeição com um benefício exige sucesso em um teste de Ofício (Cozinheiro) CD 15. A CD aumenta em +5 para cada benefício adicional. Falhar no teste implica que a comida foi estragada e desperdiçada. Todos os benefícios duram até o próximo descanso longo e uma mesma refeição pode beneficiar um número de criaturas igual ao seu bônus de treinamento." },
  { id: "kit_entalhador", nome: "Ferramentas de Entalhador", oficio: "Entalhador", custo: KIT_CUSTO, espacos: 1,
    cria: ["talisma"], limite: "Sem limite.",
    descricao: "O kit de ferramentas de entalhador junta instrumentos e utensílios utilizados na arte de se entalhar e encravar, a qual quando unida a energia amaldiçoada permite criar amuletos e talismãs. Possuir treinamento em ferramentas de entalhador permite criar itens especiais do tipo Talismã; não há um limite de quantos talismãs podem ser criados." },
  { id: "kit_ferreiro", nome: "Ferramentas de Ferreiro", oficio: "Ferreiro", custo: KIT_CUSTO, espacos: 1,
    cria: ["arma", "escudo", "ferramenta_amaldicoada"],
    limite: "Melhoria temporária em metade do BT de equipamentos num descanso curto, ou o BT inteiro num longo.",
    descricao: "O kit de ferramentas de ferreiro é utilizado na criação e melhoria de armas e escudos, eventualmente utilizando do jujutsu para as transformar em ferramentas amaldiçoadas. Possuir treinamento nas ferramentas de ferreiro permite criar tanto armas e escudos comuns quanto ferramentas amaldiçoadas. Ao se tentar criar ou melhorar uma ferramenta amaldiçoada, segue-se o guia e as dificuldades especificadas no Capítulo 6: Itens e Ferramentas Amaldiçoadas. É o principal para se manter os equipamentos em um bom estado, realizando a sua manutenção e otimização, permitindo assim que o máximo do seu potencial seja extraído. Durante um descanso curto, um personagem com treinamento em ferramentas de ferreiro pode melhorar temporariamente uma quantidade de equipamentos igual a metade do seu bônus de treinamento; em um descanso longo, essa quantidade é igual ao bônus de treinamento. Uma arma melhorada adiciona +2 em jogadas de ataque realizadas com ela; um escudo melhorado adiciona metade do bônus de treinamento do ferreiro na RD concedida enquanto empunhado. As melhorias duram até o próximo descanso." },
  { id: "kit_farmaceutico", nome: "Ferramentas de Farmacêutico", oficio: "Farmacêutico", custo: KIT_CUSTO, espacos: 1,
    cria: ["farmaco"], limite: "Sem limite.",
    descricao: "O kit de ferramentas de farmacêutico permite cuidar efetivamente da saúde, além de sintetizar substâncias medicinais refinadas, criando antídotos ou remédios. Possuir treinamento nas ferramentas de farmacêutico permite criar itens especiais do tipo Fármacos; não há um limite de quantas medicinas podem ser criadas." },
];

/** Rótulo do que um kit consegue criar. */
export const CRIA_LABEL = {
  acessorio: "Acessórios",
  espiritual: "Espirituais",
  farmaco: "Fármacos",
  mistura: "Misturas",
  talisma: "Talismãs",
  uniforme: "Uniformes",
  arma: "Armas",
  escudo: "Escudos",
  ferramenta_amaldicoada: "Ferramentas Amaldiçoadas",
};

/* ============================================================ */
/* ÍNDICES E BUSCA                                              */
/* ============================================================ */

export const EQUIP_TIPOS = [
  { value: "arma",     label: "Armas" },
  { value: "uniforme", label: "Uniformes" },
  { value: "escudo",   label: "Escudos" },
  { value: "item",     label: "Itens Especiais" },
  { value: "kit",      label: "Kits de Ferramentas" },
];

const CATALOGO_POR_TIPO = {
  arma: ARMAS,
  uniforme: UNIFORME_MODIFICACOES,
  escudo: ESCUDOS,
  item: ITENS_ESPECIAIS,
  kit: KITS_FERRAMENTAS,
};

/**
 * O catálogo de um tipo. Passando a CRIATURA, as armas criadas por ela entram
 * na lista das armas.
 *
 * ⚠ É de propósito que elas entrem AQUI, e não numa lista paralela. Este é o
 * único lugar em que uma arma vira uma arma para o resto do sistema: a linha do
 * catálogo, o inventário, o `getEquipamento` do resolvedor, a Ferramenta
 * Amaldiçoada e a Arma Dedicada leem todos daqui. Uma lista paralela teria de
 * ser costurada em cinco lugares e esqueceria um.
 */
export const catalogoDoTipo = (tipo, creature = null) => {
  const base = CATALOGO_POR_TIPO[tipo] ?? [];
  if (!creature) return base;
  // Os Acessórios Únicos entram nos Itens Especiais pelo mesmo motivo das armas
  // criadas: é aqui que um item vira item para o inventário e o resolvedor.
  // Os Revestimentos e Escudos criados (Addon Criação de Equipamentos) também.
  const custom = tipo === "arma" ? armasCustomDaFicha(creature)
    : tipo === "item" ? [...acessoriosUnicosDaFicha(creature), ...itensCustoDaFicha(creature)]
    : tipo === "uniforme" ? revestimentosCriadosDaFicha(creature)
    : tipo === "escudo" ? escudosCriadosDaFicha(creature)
    : [];
  return custom.length ? [...base, ...custom] : base;
};

/* ============================================================ */
/* REVESTIMENTOS E ESCUDOS CRIADOS (Addon Criação de Equipamentos) */
/* ============================================================ */
/* As contas moram em `afty-criacao-equipamentos.js`. Aqui só a leitura da ficha,
   no molde das armas criadas e dos Acessórios Únicos: saneado na LEITURA, sem id
   repetido, e injetado no catálogo pela `catalogoDoTipo`.

   ⚠ SEM O ADDON O ITEM CONTINUA NO CATÁLOGO E DEIXA DE CONTAR. Tirá-lo do
   catálogo faria a entrada do inventário virar "equipamento desconhecido" e a
   pessoa perderia o nome do que tinha. Quem zera os números é o
   `resolveEquipamentos`, pela liberação, igual ao Acessório Único. */

const listaCriadaDaFicha = (brutos, paraCatalogo) => {
  const vistos = new Set();
  const out = [];
  for (const b of Array.isArray(brutos) ? brutos : []) {
    const item = paraCatalogo(b);
    if (!item || vistos.has(item.id)) continue;
    vistos.add(item.id);
    out.push(item);
  }
  return out;
};

/** Os Revestimentos criados da ficha, no formato de modificação de uniforme. */
export const revestimentosCriadosDaFicha = (creature) =>
  listaCriadaDaFicha(creature?.revestimentosCriados, revestimentoCriadoParaCatalogo);

/** Os Escudos criados da ficha, no formato de escudo do catálogo. */
export const escudosCriadosDaFicha = (creature) =>
  listaCriadaDaFicha(creature?.escudosCriados, escudoCriadoParaCatalogo);

/* Os nomes que o resumo do Item de Custo precisa e que o módulo dele, por ser
   folha, não conhece. Perícia inclui os Ofícios extras da ficha pelo id cru. */
export const rotulosDoItemCusto = () => ({
  pericia: Object.fromEntries(AFTY_PERICIAS.map((p) => [p.id, p.nome])),
  oficio: Object.fromEntries(AFTY_PERICIAS.filter((p) => p.id === "oficio").map((p) => [p.id, p.nome])),
  tr: Object.fromEntries(AFTY_RESISTENCIAS.map((r) => [r.value, r.label])),
  atributo: Object.fromEntries(AFTY_ATTRS.map((a) => [a.key, a.label])),
  ataque: Object.fromEntries(ATAQUES_ITEM.map((a) => [a.value, a.label])),
  tipoDano: { ...TIPOS_DANO },
});

/** Os Itens de Custo criados da ficha (fase 3), no formato de Item Especial. */
export const itensCustoDaFicha = (creature) => {
  if (!Array.isArray(creature?.itensCustoCriados) || !creature.itensCustoCriados.length) return [];
  const rotulos = rotulosDoItemCusto();
  return listaCriadaDaFicha(creature.itensCustoCriados, (b) => itemCustoParaCatalogo(b, rotulos));
};

/* ============================================================ */
/* ACESSÓRIOS ÚNICOS (Addon Benção do Grão Mestre da Forja)      */
/* ============================================================ */
/* Regras do autor (2026-09-11): conta sempre como Grau Especial e não recebe
   Encantamentos, só os efeitos de Habilidade Única. Não tem custo e pesa sempre
   1. Nenhum acessório do livro recebe isso, só os criados pelo Addon.

   Mora na ficha (`creature.acessoriosUnicos`) e entra no catálogo de Itens
   Especiais pela `catalogoDoTipo`, no molde das armas criadas. Saneado na
   LEITURA pela mesma razão delas: a ficha pode vir editada à mão. */

const PREFIXO_ACESSORIO_UNICO = "acsu_";

/** O `grau` que a expressão de um Acessório Único lê: o do Grau Especial. */
const RANK_GRAU_ESPECIAL = AFTY_GRAUS.find((g) => g.value === "especial")?.rank ?? 5;

let acessorioUnicoSeq = 0;

/** Um Acessório Único novo, sem nome e sem efeitos. */
export function novoAcessorioUnico(patch = {}) {
  acessorioUnicoSeq += 1;
  return {
    id: `${PREFIXO_ACESSORIO_UNICO}${Date.now().toString(36)}_${acessorioUnicoSeq}`,
    nome: "",
    habilidadeUnica: "",
    habilidadeEfeitos: [],
    segundaHabilidadeUnica: "",
    segundaHabilidadeEfeitos: [],
    ...patch,
  };
}

/** As linhas gravadas de uma Habilidade Única, só com os campos que o editor escreve. */
const linhasGravadasDeUnica = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((ef) => ef && typeof ef === "object")
  .map((ef) => ({
    canal: String(ef.canal ?? ""),
    ...(ef.alvo ? { alvo: String(ef.alvo) } : {}),
    expr: String(ef.expr ?? ""),
    ...(ef.modo === "ativa" ? { modo: "ativa" } : {}),
  }));

/** Um Acessório Único saneado, no formato de um item do catálogo, ou `null`. */
export function saneiaAcessorioUnico(bruto) {
  if (!bruto || typeof bruto !== "object") return null;
  const id = typeof bruto.id === "string" && bruto.id.startsWith(PREFIXO_ACESSORIO_UNICO) ? bruto.id : null;
  if (!id) return null;
  const habilidadeUnica = String(bruto.habilidadeUnica ?? "");
  const segundaHabilidadeUnica = String(bruto.segundaHabilidadeUnica ?? "");
  return {
    id,
    // Sem nome, a linha do catálogo ficaria em branco, como na arma criada.
    nome: String(bruto.nome ?? "").trim() || "Acessório sem Nome",
    categoria: "acessorio",
    custo: 0,
    espacos: 1,
    // Um por ficha: a trava de quantidade das relíquias serve igual.
    unico: true,
    // O texto do item é o das duas Habilidades, porque elas SÃO o acessório.
    // É o que a Ficha Final e a linha do catálogo mostram.
    descricao: [habilidadeUnica.trim(), segundaHabilidadeUnica.trim()].filter(Boolean).join("\n\n"),
    habilidadeUnica,
    habilidadeEfeitos: linhasGravadasDeUnica(bruto.habilidadeEfeitos),
    segundaHabilidadeUnica,
    segundaHabilidadeEfeitos: linhasGravadasDeUnica(bruto.segundaHabilidadeEfeitos),
    acessorioUnico: true,
    // A marca que a UI usa para o chip e para não oferecer Ferramenta.
    custom: true,
  };
}

/** Os Acessórios Únicos da ficha, saneados e sem id repetido. */
export function acessoriosUnicosDaFicha(creature) {
  const brutos = Array.isArray(creature?.acessoriosUnicos) ? creature.acessoriosUnicos : [];
  const vistos = new Set();
  const out = [];
  for (const b of brutos) {
    const a = saneiaAcessorioUnico(b);
    if (!a || vistos.has(a.id)) continue;
    vistos.add(a.id);
    out.push(a);
  }
  return out;
}

/** Busca uma entrada do catálogo pelo tipo + id. */
export function getEquipamento(tipo, id, creature = null) {
  const def = catalogoDoTipo(tipo, creature).find((e) => e.id === id) ?? null;
  return tipo === "arma" ? formaDaArma(def, creature) : def;
}

/** Espaços que UMA unidade do equipamento ocupa. */
export function espacosDoEquipamento(tipo, def) {
  if (!def) return 0;
  if (typeof def.espacos === "number") return def.espacos;
  if (tipo === "item") return ESPACOS_POR_CATEGORIA_ITEM[def.categoria] ?? 1;
  return 1; // default do livro: um item ocupa um espaço
}

/** Custo de UMA unidade. Kits são sempre custo 1. */
export function custoDoEquipamento(tipo, def) {
  if (tipo === "kit") return KIT_CUSTO;
  return def?.custo ?? 0;
}

/* ============================================================ */
/* FICHA: ENTRADAS DE EQUIPAMENTO                               */
/* ============================================================ */
/* Uma entrada = uma linha do inventário da ficha:
     { uid, tipo, refId, qtd, equipado }
   `equipado` é o que liga o efeito (Defesa do uniforme, RD Física do
   escudo, penalidade de Destreza, bônus de acessório). Carregar sem
   equipar continua ocupando espaço, como o livro manda. */

let uidSeq = 0;
export function novaEntradaEquip(tipo, refId, def = null) {
  uidSeq += 1;
  return {
    uid: `eq_${Date.now().toString(36)}_${uidSeq}`,
    tipo,
    refId,
    qtd: 1,
    equipado: !!def?.equipadoPadrao,
    ...(def?.faPadrao ? { fa: JSON.parse(JSON.stringify(def.faPadrao)) } : {}),
  };
}

/** Armas de Pugilato só escolhem acerto quando criadas pela receita do guia. */
export function podeEscolherAtaqueDaArma(def) {
  // A receita identifica a Criação de Equipamentos e continua na arma sem o addon.
  return !!def && (def.grupo !== "pugilato" || !!(def.custom && def.niveis));
}

/** Jogada de ataque usada por uma arma desta entrada do inventário.
    Fichas antigas e valores inválidos mantêm o ataque físico da categoria. */
export function ataqueDaArma(entrada, def) {
  const fisico = def?.categoria === "distancia" || def?.categoria === "arremesso"
    ? "distancia"
    : "corpo";
  return entrada?.ataqueId === "amaldicoado" ? "amaldicoado" : fisico;
}

const listaEntradas = (creature) => {
  const itens = creature?.equipamentos?.itens;
  return Array.isArray(itens) ? itens : [];
};

/** O Addon da Fórmula de Combate Entrópica está na ficha. Tudo do Engenho
    (Superior e Recebido) só existe com ele. */
export function temFormulaEntropica(creature) {
  return (creature?.addons ?? []).some((pacote) => pacote?.id === "formula-combate-entropica");
}

export function podeAplicarEngenhoSuperior(creature) {
  return creature?.core?.origem?.id === "formula-combate-entropica:restricao_intelectual"
    && temFormulaEntropica(creature);
}

const eficienciaDoEngenho = (valor) =>
  typeof valor === "number" && valor > 0 ? Math.floor(valor * 1.5) : valor;

const CANAIS_ENGENHO = new Set([
  "hp", "cd", "atributo", "bonusPericia", "bonusTR", "bonusAcerto", "acertoArma",
  "defesa", "rdFisico", "rdGeral", "rdTipo", "danoFixo", "movimento",
  "bonusManobra", "resistirManobra", "margemCritico", "danoBonus", "iniciativa", "ignoraRD", "rdEscudo", "curaPorDado",
]);

function equipamentoComEngenho(def, tipo) {
  const copia = { ...def };
  if (tipo === "escudo") copia.rdEscudo = eficienciaDoEngenho(def.rdEscudo);
  if (tipo === "uniforme") {
    copia.defesa = eficienciaDoEngenho(def.defesa);
    copia.defesaCriatura = eficienciaDoEngenho(def.defesaCriatura ?? def.custo);
  }
  if (def.efeito) {
    const efeito = { ...def.efeito };
    for (const chave of ["hpMax", "cd"]) {
      if (chave in efeito) efeito[chave] = eficienciaDoEngenho(efeito[chave]);
    }
    for (const chave of ["atributo", "pericia"]) {
      if (efeito[chave]) efeito[chave] = Object.fromEntries(
        Object.entries(efeito[chave]).map(([id, valor]) => [id, eficienciaDoEngenho(valor)]),
      );
    }
    copia.efeito = efeito;
  }
  return copia;
}

/**
 * Os itens EQUIPADOS da ficha, com o nome de catálogo: `[{ refId, tipo, nome }]`.
 *
 * Existe para a Aptidão concedida por Addon (`aptidoesConcedidasPorAddon`, em
 * afty-addons.js), que precisa saber o que está equipado ANTES de a lista de
 * Aptidões fechar. O `resolveEquipamentos` roda muito depois disso no derive,
 * porque ele depende do Bônus de Treinamento.
 *
 * ⚠ Lê a MESMA regra de "equipado" do `resolveEquipamentos` (o campo
 * `equipado` da entrada), e entrada de item desconhecido fica de fora, como lá.
 *
 * ⚠ AS FAIXAS CRIADAS ENTRAM DUAS VEZES, com o id próprio e com `arm_faixas`
 * (ver `ehFaixas`). O `enquantoEquipado` de um pacote casa por refId exato, e
 * sem o segundo par o Addon Faixas de Sif exigiria o item do livro para conceder
 * as Aptidões, que é o contrário da decisão do autor (2026-09-18). O NOME das
 * duas linhas é o do item de verdade, porque é ele que aparece na ficha como
 * fonte da concessão.
 */
export function itensEquipados(creature) {
  const out = [];
  for (const e of listaEntradas(creature)) {
    if (!e?.equipado) continue;
    const def = getEquipamento(e?.tipo, e?.refId, creature);
    if (!def) continue;
    out.push({ refId: e.refId, tipo: e.tipo, nome: def.nome });
    if (e.refId !== "arm_faixas" && ehFaixas(def)) {
      out.push({ refId: "arm_faixas", tipo: e.tipo, nome: def.nome });
    }
  }
  return out;
}

/**
 * Resolve a Ferramenta Amaldiçoada de UMA entrada (o campo `fa`).
 * Devolve o resumo pronto para a UI e para o motor: o bônus de grau, os
 * encantamentos escolhidos com o estado do pré-requisito de cada um, as
 * cargas (= BT) e a habilidade única. `bt` é o bônus de treinamento do
 * portador, de onde saem as cargas.
 */
export function resolveFerramenta(entrada, def, bt = 2, ctxBase = null, vagasLivres = 0, espinho = null, vagasAdicionais = 0) {
  const fa = entrada?.fa;
  if (!fa || !FA_TIPOS_EQUIP.includes(entrada?.tipo)) return null;

  const tipo = entrada.tipo;
  const grauValue = fa.grau ?? "quarto";
  const grauMeta = AFTY_GRAUS.find((g) => g.value === grauValue) ?? AFTY_GRAUS[0];
  const idsGravados = Array.isArray(fa.encantamentos) ? fa.encantamentos : [];
  const engenho = entrada.engenhoAtivo === true;
  const idsEscolhidos = engenho ? [...new Set(idsGravados)].slice(0, 2) : idsGravados;
  const encantamentoTipos = Object.fromEntries([...new Set([...Object.keys(fa.encantamentoTipos ?? {}), ...idsEscolhidos])]
    .filter((id) => getEncantamento(id)?.escolhaTipo)
    .map((id) => [id, escolhasDeTiposEncantamento(id, fa.encantamentoTipos?.[id])]));
  // O Isolante repetido grava tipos no mesmo item e conta uma vaga por tipo.
  const todasEscolhas = idsEscolhidos.flatMap((id) =>
    getEncantamento(id)?.repetivel ? Array(encantamentoTipos[id].length).fill(id) : [id]);
  const escolhidos = engenho ? todasEscolhas.slice(0, 2) : todasEscolhas;
  if (engenho) {
    for (const id of idsEscolhidos) {
      if (getEncantamento(id)?.repetivel) {
        encantamentoTipos[id] = encantamentoTipos[id].slice(0, escolhidos.filter((x) => x === id).length);
      }
    }
  }
  // Vaga LIVRE: encantamento a mais que a arma pode ter E que não cobra o grau
  // (Completo do Treino de Manejo de Arma). Ela soma no permitido e sai da
  // conta da redução, que é o que significa "não perder Acerto e Dano Fixo do
  // Grau" (autor, 2026-08-07).
  const livres = Math.max(0, Math.trunc(Number(vagasLivres) || 0));
  const permitidos = engenho ? 2 : faEncantamentosPermitidos(tipo, grauValue) + livres + vagasAdicionais;

  /* Grau PARA CÁLCULO: cada encantamento escolhido desce um degrau (ver
     grauRankCalculo), fora os que ocupam vaga livre. O `permitidos` acima segue
     no grau REAL, de propósito.

     ⚠ A REDUÇÃO NÃO EXISTE NO JOGADOR (autor, 2026-09-01: *"a Redução de Grau
     por Encantamento não funciona igual para Player. Jogador não perde Bônus
     Numérico ou qualquer bônus por pegar Encantamentos"*). Faz sentido pelo
     próprio livro dele: a tabela de grau CONCEDE encantamentos ("Terceiro:
     Recebe um Encantamento"), e cobrar o grau por usar o que o grau deu se
     morderia. Na criatura a regra fica, porque lá ela nasceu como preço
     ("encantamento não é recomendado para criatura"). Ver `reducaoDeGrau`. */
  const reduz = ctxBase?.[CHAVE_REDUZ_GRAU] !== false;
  const rankCalculo = reduz
    ? grauRankCalculo(grauValue, Math.max(0, escolhidos.length - livres))
    : (AFTY_GRAUS.find((g) => g.value === grauValue)?.rank ?? 0);
  const grauCalculo = grauDoRank(rankCalculo);

  // Os três benefícios de grau são o próprio rank: +1 por degrau. Bate com as
  // tabelas FA_BONUS_ARMA e FA_RD_ESCUDO do livro, e o rank ainda cobre o 0,
  // que é onde a redução por encantamento chega e as tabelas não iam.
  // Arma: o rank é o ACERTO. O dano fixo por grau é outra tabela, a
  // DANO_ADICIONAL_ARMA de afty-pericias.js, que a linha de dano consome.
  const bonusArma = tipo === "arma" ? rankCalculo : 0;
  const rdGrau = tipo === "escudo" ? rankCalculo : 0;
  const defesaGrau = tipo === "uniforme" ? rankCalculo : 0;

  // Contexto da DSL para este item. O grau aqui é o rank REAL, e não o de
  // cálculo: quem lê esta variável é a Habilidade Única, que o autor deixou
  // fora da redução por encantamento.
  const contextoDsl = dslItemVars(def, grauMeta.rank);
  const ctx = { ...(ctxBase ?? { bt, nd: 1 }), ...contextoDsl };

  // Cada encantamento escolhido com o estado dos pré-requisitos e da exclusão.
  const encantamentos = [...new Set(escolhidos)].map((id) => {
    const enc = getEncantamento(id);
    const reqs = (enc?.requisitos ?? []).map((r) =>
      avaliarRequisitoEncantamento(r, { def, grauValue, escolhidos, selfId: id }));
    const exclusivoAtivo = (enc?.exclusivoCom ?? []).filter((x) => escolhidos.includes(x));
    const disponivel = !enc?.sistema || enc.sistema === (ctxBase?.["#canalEscudo"] === "rdFisico" ? "player" : "afty");
    const doTipo = (ENCANTAMENTOS_POR_TIPO[tipo] ?? []).some((e) => e.id === id);
    return { id, enc, reqs, exclusivoAtivo, atende: doTipo && disponivel && reqs.every((r) => r.ok) && exclusivoAtivo.length === 0 };
  });

  const usaCargas = encantamentos.some((x) => x.enc?.usaCargas);
  const temHabUnica = faTemHabilidadeUnica(grauValue);

  const avisos = [];
  if (escolhidos.length > permitidos) {
    avisos.push(`${escolhidos.length} encantamentos escolhidos, o grau permite ${permitidos}.`);
  }
  for (const x of encantamentos) {
    const tipos = encantamentoTipos[x.id] ?? [];
    if (tipos.some((t) => !t)) avisos.push(x.enc.nome + ": escolha um tipo de dano permitido.");
    if (new Set(tipos.filter(Boolean)).size < tipos.filter(Boolean).length) {
      avisos.push(x.enc.nome + ": escolha tipos de dano diferentes.");
    }
    if (x.exclusivoAtivo.length) {
      const nomes = x.exclusivoAtivo.map((y) => getEncantamento(y)?.nome ?? y).join(", ");
      avisos.push(`${x.enc?.nome ?? x.id}: não coexiste com ${nomes}.`);
    }
    for (const r of x.reqs) {
      if (!r.ok) avisos.push(`${x.enc?.nome ?? x.id}: pré-requisito não atendido (${r.motivo}).`);
    }
  }

  // ---------- Motor de Automação: efeitos numéricos ----------
  // Encantamentos (só os que ATENDEM ao pré-requisito) + a Habilidade Única do
  // Grau Especial (editada pelo jogador). Resolvidos aqui, aplicados no motor
  // só quando a Ferramenta está equipada.
  const efeitos = [];        // o que vai virar efeito de MOTOR
  let acertoEncantamento = 0;  // pseudo-canal acertoArma
  let reducaoPenalidade = 0;   // pseudo-canal penalidadeEquip
  // Quem reduziu, pelo nome, para a parcela do hover da Penalidade de Armadura.
  const fontesReducaoPenalidade = [];
  const fontesAcerto = [];
  /* A CONTA DO GUIA na Habilidade Única (Criação de Equipamentos, fase 4). Só no
     Grau Especial, e opcional: sem receita ligada ela não gera nada. As
     melhorias de Encantamento Padrão dobram o valor aqui, antes da soma. */
  const guia = linhasDaReceitaUnica(temHabUnica ? fa.guiaUnica : null, {
    armaId: tipo === "arma" ? def?.id ?? null : null,
    tiposDaCategoria: (cat) => tiposDeDanoDaCategoria(cat).map((t) => t.id),
  });
  const dobraDe = (encId) => (guia.melhorias.some((m) => m.encantamento === encId && m.modo === "valor") ? 2 : 1);
  // O Isolante estende a RD do próprio escudo, sem copiar RD de outras fontes.
  ctx.rd_escudo = (def?.rdEscudo ?? 0) + rdGrau + encantamentos
    .filter((x) => x.atende)
    .reduce((total, x) => total + (x.enc?.efeitos ?? [])
      .filter((ef) => ef.canal === "rdEscudo")
      .reduce((s, ef) => s + evalNumber(ef.expr, ctx) * dobraDe(x.id), 0), 0);
  for (const x of encantamentos) {
    if (!x.atende) continue;
    for (const ef of x.enc?.efeitos ?? []) {
      // O catálogo pode fornecer dados finais já contendo Potente. Mantém o
      // encantamento e seus requisitos, sem acrescentar o mesmo dado novamente.
      if (ef.canal === "dadosDano" && def?.dano?.encantamentosIncluidos?.includes(x.id)) continue;
      const calculado = evalNumber(ef.expr, ctx) * dobraDe(x.id);
      const valor = engenho && CANAIS_ENGENHO.has(ef.canal)
        ? eficienciaDoEngenho(calculado) : calculado;
      // Efeito que resolve em zero não vira linha: é o caso do Ajustado num
      // uniforme que já tem penalidade, cuja metade de Furtividade não vale.
      if (!valor) continue;
      if (ef.canal === "acertoArma") {
        acertoEncantamento += valor;
        fontesAcerto.push({ label: x.enc.nome, valor });
        continue;
      }
      if (ef.canal === "penalidadeEquip") {
        reducaoPenalidade += valor;
        if (!fontesReducaoPenalidade.includes(x.enc.nome)) fontesReducaoPenalidade.push(x.enc.nome);
        continue;
      }
      /* `rdEscudo` é pseudo-canal, igual aos dois de cima: ele diz "some na RD do
         escudo" e o sistema decide onde essa RD mora. Hoje só o Reforçado usa. */
      const canal = ef.canal === "rdEscudo" ? (ctx?.["#canalEscudo"] ?? "rdGeral") : ef.canal;
      const alvos = ef.alvoEscolhido
        ? [...new Set((encantamentoTipos[x.id] ?? []).filter(Boolean))]
        : [ef.alvoItem ? def?.id : ef.alvo];
      for (const alvo of alvos) efeitos.push({
        canal,
        ...(alvo ? { alvo } : {}),
        valor,
        origem: x.enc.nome,
        fonte: "encantamento",
        // A chave do "uma vez só", que o `resolveEquipamentos` confere entre armas.
        ...(x.enc.naoAcumula && !ef.alvoItem ? { naoAcumula: `${x.id}|${ef.canal}|${ef.alvo ?? ""}` } : {}),
      });
    }
  }
  // ⚠ A Habilidade Única NÃO entra mais no `efeitos` daqui (2026-07-30). Ela é
  // uma das cinco fontes do pool exclusivo, que não acumula com Feitiço Auxiliar
  // nem com Shikigami, e essa disputa só existe dentro do Motor. Somá-la aqui,
  // junto dos encantamentos, a deixaria de fora da regra. O que sai deste
  // resolver é a lista RESOLVIDA, e quem a transforma em efeito de Motor é o
  // `resolveEquipamentos`.
  const habilidadeEfeitos = resolverLinhasUnica(fa.habilidadeEfeitos, ctx, contextoDsl);
  // As linhas da conta do guia ficam SEPARADAS das livres: o editor grava de volta
  // o `habilidadeEfeitos`, e misturar as duas escreveria a conta nas livres.
  const guiaEfeitos = resolverLinhasUnica(guia.linhas, ctx, contextoDsl);
  /* A SEGUNDA (Addon Benção do Grão Mestre da Forja, 2026-09-11). Mesmo formato
     e mesmo contexto da primeira, e a diferença entre as duas é só a família do
     pool, que o `resolveEquipamentos` carimba. Sem a liberação as linhas
     gravadas continuam resolvidas (a ficha não perde o que foi escrito), e só
     deixam de ser emitidas. */
  const temSegundaUnica = temHabUnica && ctxBase?.[CHAVE_SEGUNDA_UNICA] === true;
  const segundaHabilidadeEfeitos = resolverLinhasUnica(fa.segundaHabilidadeEfeitos, ctx, contextoDsl);
  /* A DO ESPINHO (Addon, 2026-09-30). O Aprimoramento dá ao item marcado "um
     Efeito de Grau Especial adicional", e ela é um espaço PRÓPRIO, separado da
     Segunda da Benção: as duas podem existir no mesmo item, e esta não custa Slot
     de Feitiço. Disputa na família `habilidadeUnica`, como a primeira (autor, por
     pergunta). As linhas gravadas continuam resolvidas sem o Aprimoramento, e só
     deixam de ser emitidas. */
  const temUnicaEspinho = temHabUnica && espinho?.aprimorado === true;
  const espinhoHabilidadeEfeitos = resolverLinhasUnica(fa.espinhoHabilidadeEfeitos, ctx, contextoDsl);
  // Penalidade DESTE item já com o Polido / Ajustado descontados. A redução
  // nunca inverte o sinal: reduzir -1 em 2 dá 0, e não +1.
  const penalidadeBase = def?.penalidade ?? 0;
  const penalidade = Math.min(0, penalidadeBase + reducaoPenalidade);

  return {
    grau: grauValue,
    grauLabel: grauMeta.label,
    rankCalculo,
    grauCalculoLabel: grauCalculo?.label ?? "Sem grau",
    reduzido: rankCalculo < grauMeta.rank,
    bonusArma,
    // Acerto total desta arma: o grau mais o que os encantamentos somam.
    acertoArma: bonusArma + acertoEncantamento,
    fontesAcerto,
    rdGrau,
    defesaGrau,
    penalidade,
    reducaoPenalidade,
    fontesReducaoPenalidade,
    permitidos,
    vagasLivres: livres,
    escolhidos,
    encantamentos,
    encantamentoTipos,
    excedeu: escolhidos.length > permitidos,
    usaCargas,
    cargas: usaCargas ? bt : 0,
    temHabUnica,
    habilidadeUnica: fa.habilidadeUnica ?? "",
    habilidadeEfeitos,   // resolvidos, com expr para a edição
    // A conta do guia (fase 4 da Criação de Equipamentos): a receita saneada, as
    // linhas que ela gerou já resolvidas, as melhorias e os avisos.
    guiaUnica: saneiaReceitaUnica(fa.guiaUnica),
    guiaEfeitos,
    guiaMelhorias: guia.melhorias,
    guiaAvisos: guia.avisos,
    temSegundaUnica,
    segundaHabilidadeUnica: fa.segundaHabilidadeUnica ?? "",
    segundaHabilidadeEfeitos,
    // Marcado pelo Espinho (o grau Especial veio dele) e o espaço da Habilidade
    // Única que o Aprimoramento abre.
    doEspinho: !!espinho,
    // O nome e a pele de quem marcou ("Espinho" ou "Lanterna Coletora de Almas").
    espinhoNome: espinho ? (espinho.nome ?? "Espinho") : null,
    espinhoArtigo: espinho ? (espinho.artigo ?? "o") : null,
    espinhoVisual: espinho ? (espinho.visual ?? "espinho") : null,
    temUnicaEspinho,
    espinhoHabilidadeUnica: fa.espinhoHabilidadeUnica ?? "",
    espinhoHabilidadeEfeitos,
    // O tipo escolhido na Sintonizada, já saneado. Ver `tiposDaSintonizada`.
    sintonizadaTipo: tipoDaSintonizada(fa.sintonizadaTipo),
    efeitos,             // efeitos de encantamento, prontos para o Motor
    avisos,
  };
}

/**
 * Resolve tudo que o equipamento carregado e equipado produz.
 * Não decide nada de Defesa/RD final: só devolve as parcelas, e o
 * deriveAfty soma. `bt` (bônus de treinamento do portador) só alimenta as
 * Cargas de Encantamento das Ferramentas Amaldiçoadas.
 *
 * ⚠ A CARGA fica de fora de propósito. Um acessório pode dar +2 de Força,
 * o que muda o modificador, que muda o limite de carga: se a carga fosse
 * resolvida aqui, ela usaria um modificador desatualizado. Então o motor
 * chama esta função primeiro, fecha os atributos com o bônus de item, e
 * só então chama resolveCarga com o modificador final.
 *
 * `opcoes` traz o que OUTROS sistemas concedem ao equipamento, e chega pronto
 * do deriveAfty porque este resolvedor roda antes de tudo:
 *   vagasEncantamento  { [armaId]: n } — vagas LIVRES de encantamento naquela
 *                       arma (Completo do Treino de Manejo de Arma). Livre =
 *                       não desce o grau de cálculo.
 *   vagasEncantamentoEscudo n: vagas LIVRES em todo escudo que for Ferramenta
 *                       (Treino de Escudo do pacote Stark, 2026-10-11).
 *   encantamentosExtras [encId] — encantamentos CONCEDIDOS a toda arma
 *                       equipada (Manejo Especial, Combatente 6°), também sem
 *                       custo de grau.
 */
export function resolveEquipamentos(creature, bt = 2, opcoes = {}) {
  /* Onde a RD do escudo mora neste sistema: `rdGeral` na criatura, `rdFisico` no
     jogador. Uma variável só, lida nos três pontos que somam RD de escudo. */
  const canalEscudo = canalRdEscudo(opcoes.sistema);
  const vagasEncantamento = opcoes.vagasEncantamento ?? {};
  // Vagas livres em TODO escudo que for Ferramenta (Treino de Escudo, 2026-10-11).
  const vagasEscudo = Math.max(0, Math.trunc(Number(opcoes.vagasEncantamentoEscudo) || 0));
  const encantamentosExtras = Array.isArray(opcoes.encantamentosExtras) ? opcoes.encantamentosExtras : [];
  // As liberações dos Addons desta ficha. Só as duas da Benção do Grão Mestre
  // da Forja são lidas aqui.
  const liberacoes = Array.isArray(opcoes.liberacoes) ? opcoes.liberacoes : [];
  const acessoriosLiberados = liberacoes.includes("acessoriosUnicos");
  /* Os itens marcados pelo Espinho: `Map(uid → aprimorado)`. Chega pronto do
     derive, que é quem sabe se o pacote existe. Ver `marcasDoEspinho`. */
  const marcasEspinho = opcoes.espinho instanceof Map ? opcoes.espinho : new Map();
  /* O nome e a pele do pacote dono da loja (a Lanterna Coletora de Almas é o
     mesmo verbo com outra cara, 2026-10-12). Só texto de tela: o selo do item e
     o rótulo da Habilidade Única. Ver `espinhoDaFicha`. */
  const identidadeEspinho = {
    nome: String(opcoes.espinhoIdentidade?.nome ?? "").trim() || "Espinho",
    artigo: opcoes.espinhoIdentidade?.artigo === "a" ? "a" : "o",
    visual: opcoes.espinhoIdentidade?.visual ?? "espinho",
  };
  // O Revestimento e o Escudo criados só contam com a liberação do tipo deles.
  const criadoVale = (def) => !def?.criado || liberacoes.includes(LIBERACAO_DO_CRIADO[def.criado]);
  /* O limite de Acessórios equipados (a Guilda, 2026-11-09). `null` é sem limite. */
  const limiteAcessorios = Number.isFinite(opcoes.limiteAcessorios) ? Math.max(0, Math.trunc(opcoes.limiteAcessorios)) : null;
  let acessoriosVestidos = 0;
  let acessoriosAcimaDoLimite = 0;
  const entradas = [];
  const custoGasto = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const attrBonus = { forca: 0, destreza: 0, constituicao: 0, inteligencia: 0, sabedoria: 0, presenca: 0 };
  const avisos = [];

  let espacosUsados = 0;
  let uniformeDefesa = 0;
  let rdEscudoBase = 0;
  /* Duas pilhas, e o escudo cai numa ou na outra conforme o sistema. Elas são
     separadas porque o destino DELAS é diferente lá no `deriveAfty`: uma soma na
     RD Geral e a outra na RD Física, que são canais distintos e aparecem em
     linhas distintas da ficha. */
  let rdGeralBonus = 0;
  let rdFisicoBonus = 0;
  /* ⚠ AS MESMAS SOMAS, MAS COM NOME. As duas pilhas acima são escalares e
     chegavam ao `deriveAfty` como uma linha só, "Equipamento: 9", que é a soma
     de coisas que o LIVRO lista separadas: a coluna de RD do escudo e a tabela
     de grau da Ferramenta são fontes diferentes, com regras diferentes, e uma
     delas (a base) é justamente a que o Especialista em Escudo lê.

     Um número certo com detalhamento errado é bug, e a aba de Resistências é a tela
     feita para consultar de ONDE a RD vem. Por isso a parcela viaja nomeada, e
     o escalar continua existindo para quem só quer o total. */
  const rdPartes = [];
  let penalidadeDestreza = 0;
  /* A mesma soma com nome, para o hover da Penalidade de Armadura: o item com a
     penalidade da tabela, e o encantamento que a reduz como parcela própria
     (Polido, Ajustado). As parcelas fecham com o total, porque a redução já
     vem aparada no item (ela nunca inverte o sinal). */
  const penalidadePartes = [];
  /* ⚠ SÓ PARA EXIBIÇÃO (2026-09-15). Os números abaixo já somam nos escalares
     (`uniformeDefesa`, `rdGeralBonus`, `attrBonus`...), e esta lista guarda de
     QUAL item cada um veio, que o escalar perde no caminho. O card "Efeito do
     Equipado" agrupa por item e precisa disso. Nada aqui entra em conta nenhuma:
     somar esta lista seria contar duas vezes. */
  const partesDeItem = [];
  const parteDoItem = (uid, canal, valor, nota = null, alvo = null) => {
    if (!valor) return;
    partesDeItem.push({ uid, canal, valor, ...(alvo ? { alvo } : {}), ...(nota ? { nota } : {}) });
  };
  const somaPenalidade = (def, fa, uid = null) => {
    const base = def?.penalidade ?? 0;
    const final = fa ? fa.penalidade : base;
    penalidadeDestreza += final;
    if (base) penalidadePartes.push({ label: def.nome, valor: base });
    if (final !== base) {
      penalidadePartes.push({
        label: (fa?.fontesReducaoPenalidade ?? []).join(" e ") || "Encantamento",
        valor: final - base,
      });
    }
    parteDoItem(uid, "penalidadeArmadura", final);
  };
  let hpMaxBonus = 0;
  let cdBonus = 0;
  let uniformesEquipados = 0;
  // Habilidade Única: efeitos para o Motor e os interruptores que as ativas
  // pedem na bancada. Ficam fora dos escalares acima de propósito (ver o
  // comentário no resolveFerramenta).
  const efeitosUnica = [];
  const estadosUnica = [];
  // Encantamentos: também viram efeito do MOTOR desde 2026-08-01, e não mais
  // uma soma em escalar por canal. Foi o que destravou Perícia, Manobra, TR,
  // Iniciativa e Dano, que não cabiam nos sete escalares de antes. Não levam
  // `exclusivo`: encantamento soma normal, não é fonte do pool exclusivo.
  const efeitosEncantamento = [];
  // Manejo Especial: quais bônus DO PORTADOR já foram emitidos. A propriedade
  // é UMA, concedida a todas as armas de uma vez, então "enquanto empunhar a
  // arma, sua CD aumenta em 2" não triplica por manejar três armas. O que mira
  // o ITEM (dano, crítico, acerto daquela arma) entra por arma, normalmente.
  // O encantamento comprado com `naoAcumula` usa o mesmo conjunto.
  const globaisConcedidos = new Set();

  // Contexto da DSL dos efeitos de Ferramenta (Motor de Automação).
  /* ⚠ `#canalEscudo` viaja com o contexto, e o `#` é de propósito: o tokenizer do
     DSL nunca aceita `#` num identificador, então nenhuma expressão consegue lê-lo
     como variável e o vocabulário o ignora pelo mesmo sinal. Mesmo truque do
     `#marcas`. Ele existe porque o pseudo-canal `rdEscudo` do Reforçado é
     resolvido lá dentro do `resolveFerramenta`, que só recebe o contexto. */
  const ctxBase = {
    ...dslEquipCtxBase(creature, bt),
    "#canalEscudo": canalEscudo,
    [CHAVE_REDUZ_GRAU]: reduzGrauPorEncantamento(opcoes.sistema),
    [CHAVE_SEGUNDA_UNICA]: liberacoes.includes("segundaHabilidadeUnica"),
  };

  /* Os Acessórios Únicos da ficha, com as linhas resolvidas. Saem SEMPRE, com ou
     sem a liberação, porque o card do criador os edita a partir daqui: tirar o
     Addon não pode esconder o que foi escrito. Quem decide se valem é a emissão,
     lá no laço. O grau é sempre o Especial (autor, 2026-09-11). */
  const acessoriosUnicos = acessoriosUnicosDaFicha(creature).map((a) => {
    const contextoDsl = dslItemVars(a, RANK_GRAU_ESPECIAL);
    const ctx = { ...ctxBase, ...contextoDsl };
    return {
      ...a,
      habilidadeEfeitos: resolverLinhasUnica(a.habilidadeEfeitos, ctx, contextoDsl),
      segundaHabilidadeEfeitos: resolverLinhasUnica(a.segundaHabilidadeEfeitos, ctx, contextoDsl),
    };
  });
  const acessorioResolvido = new Map(acessoriosUnicos.map((a) => [a.id, a]));

  /* ⚠ OS ITENS QUE CUSTAM UM SLOT DE FEITIÇO, um por item com a Segunda
     Habilidade Única preenchida (autor, 2026-09-16). Contam "sempre que o item
     existir": a Ferramenta no inventário, equipada ou guardada, e o Acessório
     Único criado no card, mesmo fora do inventário. Sem a liberação a segunda
     não existe, e não custa nada. Quem desconta do orçamento é o `deriveAfty`. */
  const segundasUnicasPreenchidas = acessoriosLiberados
    ? acessoriosUnicos
      .filter((a) => segundaUnicaPreenchida(a.segundaHabilidadeUnica, a.segundaHabilidadeEfeitos))
      .map((a) => ({ origem: a.id, nome: a.nome }))
    : [];

  /* Uma Habilidade Única vira efeito do MOTOR com a marca da família dela, e a
     ativa ganha um interruptor na bancada. Um lugar só para as quatro (duas da
     Ferramenta, duas do Acessório Único), porque a regra de emissão é a mesma e
     só a família e o interruptor mudam. */
  /* A do Espinho tem interruptor e rótulo próprios, mas disputa na família da
     PRIMEIRA (`familia`), que é o que vai no `exclusivo`. */
  const UNICA_POR_FAMILIA = {
    habilidadeUnica:        { estado: estadoDaUnica,        rotulo: "Habilidade Única" },
    segundaHabilidadeUnica: { estado: estadoDaSegundaUnica, rotulo: "Segunda Habilidade Única" },
    habilidadeUnicaEspinho: {
      estado: estadoDaUnicaEspinho,
      rotulo: `Habilidade Única d${identidadeEspinho.artigo} ${identidadeEspinho.nome}`,
      familia: "habilidadeUnica",
    },
  };
  const emitirUnica = (linhas, uid, nomeItem, chave) => {
    const { estado, rotulo, familia = chave } = UNICA_POR_FAMILIA[chave];
    const nome = `${nomeItem} (${rotulo})`;
    let temAtiva = false;
    for (const ex of linhas ?? []) {
      if (!ex.ok || !ex.canal || !String(ex.expr ?? "").trim()) continue;
      if (ex.modo === "ativa") temAtiva = true;
      efeitosUnica.push({
        canal: ex.canal,
        ...(ex.alvo ? { alvo: ex.alvo } : {}),
        expr: ex.expr,
        contextoDsl: ex.contextoDsl,
        // A ativa só entra com o interruptor dela ligado na bancada.
        ...(ex.modo === "ativa" ? { quando: estado(uid) } : {}),
        exclusivo: familia,
        origem: uid,
        nome,
      });
    }
    if (temAtiva) estadosUnica.push({ id: estado(uid), label: nome });
  };

  // Relíquias de coleção são contadas pelo que a criatura CARREGA, não pelo que
  // está equipado. Assim, quando os outros dois Tesouros Sagrados do Japão
  // forem cadastrados com a mesma `colecao`, o conjunto de três passa a ser
  // reconhecido sem qualquer regra nova no resolvedor. Até lá, a ficha da
  // Yamata oferece o marcador manual equivalente para a mesa.
  const tesourosSagrados = new Set();
  for (const entrada of listaEntradas(creature)) {
    const item = getEquipamento(entrada?.tipo, entrada?.refId, creature);
    if (item?.colecao === "tesouros_sagrados_japao") tesourosSagrados.add(item.id);
  }
  const conjuntoSagradoAutomatico = tesourosSagrados.size >= 3;
  let temApice = false;
  // Livro p.365: duas cópias do mesmo acessório são uma fonte de benefício.
  // Itens diferentes continuam independentes, inclusive conjuntos explícitos.
  const acessoriosAplicados = new Set();

  for (const e of listaEntradas(creature)) {
    // ⚠ A criatura vai junto porque as armas CUSTOM moram nela. Sem isso, uma
    // arma criada pelo jogador cairia no aviso de "equipamento desconhecido" e
    // sumiria do inventário na primeira releitura.
    let def = getEquipamento(e?.tipo, e?.refId, creature);
    if (!def) {
      avisos.push(`Equipamento desconhecido na ficha (${e?.tipo ?? "?"}/${e?.refId ?? "?"}).`);
      continue;
    }
    // O manejo de sessão é resolvido antes de requisitos e encantamentos.
    if (e.tipo === "arma" && opcoes.definicaoArma) def = opcoes.definicaoArma(def);
    // Aumento de RD BASE declarado pelo escudo. Só na cópia resolvida em uso,
    // para habilidades que leem rd_escudo e treinos lerem a mesma parcela.
    if (e?.tipo === "escudo" && e.equipado && def.rdEscudoAdicionalExpr) {
      const adicional = evalNumber(def.rdEscudoAdicionalExpr, ctxBase);
      def = { ...def, rdEscudo: (def.rdEscudo ?? 0) + adicional };
    }
    const engenhoAtivo = Number(e.qtd ?? 1) === 1 && (
      (e.engenhoRecebido === true && temFormulaEntropica(creature)) || (e.engenhoSuperior === true && podeAplicarEngenhoSuperior(creature))
    );
    if (engenhoAtivo) {
      def = equipamentoComEngenho(def, e.tipo);
    }
    // Relíquia única também é aparada na leitura. A UI já não oferece o botão
    // de quantidade, mas uma ficha importada ou editada à mão ainda poderia
    // chegar com `qtd` maior que 1.
    const qtd = def.unico ? 1 : Math.max(1, Math.floor(e?.qtd ?? 1));
    const espacosUn = espacosDoEquipamento(e.tipo, def);
    const custoUn = custoDoEquipamento(e.tipo, def);

    espacosUsados += espacosUn * qtd;
    // p.229: *"Itens de custo criados por um Feitiço não entram no seu limite de custo"*. Ocupam espaço, não gastam o orçamento.
    if (!e.criadoPorFeitico && custoUn >= 1 && custoUn <= 4) custoGasto[custoUn] += qtd;

    // Ferramenta Amaldiçoada da entrada (se houver e o tipo permitir). As vagas
    // livres são por ARMA do catálogo, a mesma chave que a Arma Dedicada usa.
    /* ⚠ O MARCADO PELO ESPINHO É GRAU ESPECIAL POR DERIVAÇÃO, e não por escrita:
       o `fa.grau` gravado fica como estava, e desmarcar devolve o grau antigo. Um
       item sem Ferramenta nenhuma vira uma, já no Especial. */
    const marcaEspinho = marcasEspinho.has(e.uid) && FA_TIPOS_EQUIP.includes(e?.tipo)
      ? { aprimorado: marcasEspinho.get(e.uid) === true, ...identidadeEspinho }
      : null;
    let entradaFa = marcaEspinho ? { ...e, fa: { ...(e?.fa ?? {}), grau: "especial" } } : e;
    const extrasTreino = e.equipado && entradaFa.fa
      ? (opcoes.encantamentosAdicionais?.[e.tipo] ?? []) : [];
    const novosEncantamentos = [...new Set(extrasTreino.map((x) => x.id))]
      .filter((id) => !(entradaFa.fa?.encantamentos ?? []).includes(id));
    if (novosEncantamentos.length) entradaFa = { ...entradaFa, fa: {
      ...entradaFa.fa, encantamentos: [...(entradaFa.fa.encantamentos ?? []), ...novosEncantamentos],
    } };
    const vagasLivres = (vagasEncantamento[def.id] ?? 0) + (e?.tipo === "escudo" ? vagasEscudo : 0);
    const fa = resolveFerramenta({ ...entradaFa, engenhoAtivo }, def, bt, ctxBase, vagasLivres,
      marcaEspinho, novosEncantamentos.length);
    /* O Feitiço da Técnica Inata (Criação de Equipamentos, fase 4): *"podendo ser
       conjurado uma quantidade de vezes igual a metade do seu BT"*. Resolvido
       aqui, e não no `resolveFerramenta`, porque ele precisa dos Feitiços da
       ficha. Os avisos vão para a bancada. */
    const idFeitico = fa?.temHabUnica && fa.guiaUnica?.ligada ? fa.guiaUnica.feitico : "";
    if (idFeitico) {
      const feitico = (creature?.feiticos ?? []).find((f) => f?.id === idFeitico);
      const usos = usosDoFeiticoVinculado(bt);
      fa.feiticoVinculado = feitico
        ? { id: feitico.id, nome: feitico.nome || "Feitiço sem Nome", tipo: feitico.tipo, usos, avisos: avisosDoFeiticoVinculado(feitico) }
        : { id: idFeitico, nome: null, tipo: null, usos, avisos: [{ id: "sumiu", texto: "O Feitiço vinculado não existe mais na ficha" }] };
    }
    const quandoDoItem = def?.requerEstado ? normalizarVariavel(def.requerEstado) : null;
    // Antes do `equipado` de propósito: o Slot de Feitiço sai com o item guardado.
    if (fa?.temSegundaUnica && segundaUnicaPreenchida(fa.segundaHabilidadeUnica, fa.segundaHabilidadeEfeitos)) {
      segundasUnicasPreenchidas.push({ origem: e.uid, nome: def.nome });
    }

    const equipado = !!e?.equipado;
    // O que falta ESCOLHER nesta entrada (hoje só a perícia das Pulseiras). A tela do seletor lê; a aba de avisos não o mostra.
    let faltaEscolha = null;
    /* ⚠ O CRIADO SEM O ADDON NÃO ENTRA EM EFEITO NENHUM: Defesa, RD, penalidade,
       bônus da troca e a Ferramenta. Continua carregado (os espaços e o custo
       acima já foram contados) e continua marcado como equipado na entrada,
       porque o interruptor da linha lê esse campo e escreveria o contrário. */
    const semAddon = !criadoVale(def);
    /* O Talismã do Ápice do livro, ou o Item de Custo criado que maximiza
       atributo. Basta CARREGAR: o talismã se usa na mão, e a quantidade é à mão
       (autor, 2026-09-14). Ver `afty-talisma-apice.js`. */
    if (def.id === ITEM_TALISMA_APICE || (def.maximizaAtributo && !semAddon)) temApice = true;
    const temCondicaoSolar = def.efeito?.condicao === "sol";
    const conjuntoSagradoReunido = temCondicaoSolar && (
      conjuntoSagradoAutomatico || !!e?.conjuntoSagradoCompleto
    );
    const solAtivo = temCondicaoSolar && (conjuntoSagradoReunido || !!e?.solDireto);
    /* O LIMITE DE ACESSÓRIOS EQUIPADOS da Guilda (2026-11-09, `opcoes.limiteAcessorios`).
       Conta na ordem do inventário, e o que passa do limite fica sem efeito nenhum,
       como o criado sem addon: continua marcado como equipado, e a bancada avisa. O
       criador não deixa equipar além do limite, então isto só pega ficha antiga ou
       importada. A cópia repetida conta, porque está vestida. */
    const vestido = equipado && !semAddon && def.categoria === "acessorio";
    if (vestido) acessoriosVestidos += 1;
    const acimaDoLimite = vestido && limiteAcessorios != null && acessoriosVestidos > limiteAcessorios;
    if (acimaDoLimite) acessoriosAcimaDoLimite += 1;
    const acessorioAtivo = vestido && !acimaDoLimite && (!temCondicaoSolar || solAtivo);
    const beneficioRepetido = acessorioAtivo && acessoriosAplicados.has(def.id);
    if (acessorioAtivo) acessoriosAplicados.add(def.id);
    if (equipado && !semAddon && !beneficioRepetido && !acimaDoLimite) {
      if (e.tipo === "uniforme") {
        uniformesEquipados += 1;
        // A armadura dá o CUSTO dela de Defesa, mais 1 por grau da Ferramenta
        // (autor, 2026-08-01). A tabela de Defesa por modificação não entra.
        const defesaDoUniforme = defesaDaArmadura(def, fa?.defesaGrau ?? 0, opcoes.sistema);
        uniformeDefesa += defesaDoUniforme;
        parteDoItem(e.uid, "defesa", defesaDoUniforme, "Armadura");
        // Com Ferramenta, a penalidade é a já reduzida pelo Ajustado.
        somaPenalidade(def, fa, e.uid);
      } else if (e.tipo === "escudo") {
        /* ⚠ O DESTINO DEPENDE DO SISTEMA. Na criatura a RD do escudo é RD Geral
           (autor, 2026-08-01: "RD Geral, exceto Alma", que é a definição exata da
           RD Geral no Afty). No jogador ela é RD FÍSICA, como a tabela de grau do
           livro escreve. Ver `canalRdEscudo` e a divergência `rdEscudoFisico`. */
        const soma = (v, label) => {
          if (canalEscudo === "rdFisico") rdFisicoBonus += v;
          else rdGeralBonus += v;
          if (v) rdPartes.push({ label, valor: v, canal: canalEscudo });
          parteDoItem(e.uid, canalEscudo, v, label);
        };
        soma(def.rdEscudo ?? 0, def.nome);
        // O "aumento BASE em RD do escudo", separado do que a Ferramenta soma.
        // O Especialista em Escudo (Combatente 4°) lê justamente essa parcela, e
        // ela é a mesma nos dois sistemas: o que muda é onde ela DESEMBOCA.
        rdEscudoBase += def.rdEscudo ?? 0;
        // RD por grau da Ferramenta: SOMA com a do escudo comum (autor).
        /* ⚠ O rótulo usa o grau de CÁLCULO, e não o real: na criatura cada
           encantamento desce um degrau (divergência `reducaoDeGrau`), e mostrar
           "Grau Especial: 3" ao lado de um 3 que veio do Segundo faria a linha
           de fonte contradizer o próprio número. No jogador os dois são iguais,
           porque lá o grau não é cobrado. */
        if (fa) soma(fa.rdGrau, fa.grauCalculoLabel);
        // Com Ferramenta, a penalidade é a já reduzida pelo Polido.
        somaPenalidade(def, fa);
      }
      // Efeitos de item, só os que o motor sabe aplicar.
      const ef = def.efeito;
      const condicaoAtiva = ef?.condicao !== "sol" || solAtivo;
      if (ef?.aplicado && condicaoAtiva) {
        if (ef.hpMax) hpMaxBonus += ef.hpMax;
        if (ef.cd) cdBonus += ef.cd;
        parteDoItem(e.uid, "hp", ef.hpMax ?? 0);
        parteDoItem(e.uid, "cd", ef.cd ?? 0);
        if (ef.atributo) {
          for (const [k, v] of Object.entries(ef.atributo)) {
            if (k in attrBonus) attrBonus[k] += v;
            parteDoItem(e.uid, "atributo", v, null, k);
          }
        }
        // Bônus de perícia de item. Ligado em 2026-08-01: as Perícias existem
        // desde 2026-07-29 e este dado ficou inerte esse tempo todo.
        for (const [pericia, valor] of Object.entries(ef.pericia ?? {})) {
          efeitosEncantamento.push({
            canal: "bonusPericia", alvo: pericia, expr: String(valor),
            origem: e.uid, nome: def.nome, fonte: "item",
          });
        }
        /* As Pulseiras (CX5, p.147 e p.149): treino ou maestria numa perícia
           ESCOLHIDA na entrada do inventário. A faixa viaja pelo canal
           `proficienciaPericia`, que nunca rebaixa o que a ficha já tem.
           ⚠ Sem a escolha nada é presumido: a linha não emite e a entrada sai
           com `faltaEscolha: "pericia"` para o seletor ler. NÃO vira aviso na aba
           Equipamentos enquanto o seletor não existir (um aviso que o jogador não
           consegue resolver vira ruído, o mesmo critério de `afty-vital.md`). A Primacial só concede Mestre onde a
           perícia JÁ é treinada (`quando`), e a Magistral equipada na mesma
           perícia conta como treino para isso, sem a Primacial ler a si mesma. */
        if (ef.escolhePericia) {
          const pericia = typeof e.escolhaPericia === "string" ? e.escolhaPericia.trim() : "";
          if (!pericia) {
            faltaEscolha = "pericia";
          } else {
            const mestre = ef.escolhePericia === "mestre";
            // Só a PRIMEIRA Magistral equipada vale (p.365: dois do mesmo acessório
            // são uma fonte), e é ela que pode servir de treino à Primacial.
            const magistral = mestre ? listaEntradas(creature).find((o) =>
              o?.equipado && o?.tipo === "item" && o?.refId === "it_pulseira_magistral") : null;
            const treinoPorOutroItem = !!magistral && magistral.escolhaPericia === pericia;
            efeitosEncantamento.push({
              canal: "proficienciaPericia", alvo: pericia, expr: mestre ? "2" : "1",
              ...(mestre && !treinoPorOutroItem ? { quando: `${normalizarVariavel(`prof_${pericia}`)} >= 1` } : {}),
              origem: e.uid, nome: def.nome, fonte: "item",
            });
          }
        }
        // Saída GERAL do item para o Motor (2026-08-03), no mesmo caminho dos
        // encantamentos: canal livre, expressão da DSL. Ela existe para o item
        // novo não precisar de um campo nomeado e de um `if` aqui a cada vez.
        // O valor viaja resolvido, como literal, porque o contexto de item tem
        // `grau`, `custo` e `penalidade`, que não existem no da criatura.
        for (const ex of ef.motor ?? []) {
          // O `rankCalculo` é o grau JÁ REBAIXADO por encantamento, que é o que
          // vale em toda conta do item desde 2026-08-01.
          const calculado = evalNumber(ex.expr, { ...ctxBase, ...dslItemVars(def, fa?.rankCalculo ?? 0) });
          const valor = engenhoAtivo && CANAIS_ENGENHO.has(ex.canal)
            ? eficienciaDoEngenho(calculado) : calculado;
          // Efeito que resolve em zero não vira linha, igual aos encantamentos.
          if (!valor) continue;
          efeitosEncantamento.push({
            canal: ex.canal,
            ...(ex.alvo ? { alvo: ex.alvo } : {}),
            expr: String(valor),
            ...(quandoDoItem ? { quando: quandoDoItem } : {}),
            origem: e.uid, nome: def.nome, fonte: "item",
          });
        }
      }
      // Habilidade Única: vira efeito do MOTOR, com a marca do pool exclusivo.
      // O valor já sai resolvido aqui e viaja como literal porque a expressão
      // dela lê `grau`, que é do item e não existe no contexto da criatura.
      if (fa?.temHabUnica) {
        // A conta do guia entra na MESMA família das linhas livres: as duas são a
        // Habilidade Única, e disputam o pool como uma coisa só.
        emitirUnica([...(fa.habilidadeEfeitos ?? []), ...(fa.guiaEfeitos ?? [])], e.uid, def.nome, "habilidadeUnica");
        // Os usos do Feitiço da Técnica Inata viram uma faixa na aba Buffs, que
        // zera no descanso, e só com a Ferramenta equipada. O vínculo em si foi
        // resolvido antes do `equipado`, para a bancada avisar mesmo guardada.
        if (fa.feiticoVinculado?.nome && fa.feiticoVinculado.usos > 0) {
          estadosUnica.push({
            id: estadoUsosFeitico(e.uid), label: `${fa.feiticoVinculado.nome} (${def.nome})`,
            tipo: "faixa", min: 0, max: fa.feiticoVinculado.usos, zeraNoDescanso: true,
          });
        }
        // A segunda só existe com a liberação (Addon Benção do Grão Mestre da
        // Forja), e disputa noutra família: não soma com Feitiço.
        if (fa.temSegundaUnica) emitirUnica(fa.segundaHabilidadeEfeitos, e.uid, def.nome, "segundaHabilidadeUnica");
        // A do Aprimoramento do Espinho: família da primeira, sem Slot de Feitiço.
        if (fa.temUnicaEspinho) emitirUnica(fa.espinhoHabilidadeEfeitos, e.uid, def.nome, "habilidadeUnicaEspinho");
      }
      // Acessório Único: as duas Habilidades dele, na mesma regra da Ferramenta.
      // Sem a liberação ele continua no inventário, ocupando espaço, e não dá nada.
      const acessorio = def.acessorioUnico && acessoriosLiberados ? acessorioResolvido.get(def.id) : null;
      if (acessorio) {
        emitirUnica(acessorio.habilidadeEfeitos, e.uid, def.nome, "habilidadeUnica");
        emitirUnica(acessorio.segundaHabilidadeEfeitos, e.uid, def.nome, "segundaHabilidadeUnica");
      }
      // Encantamentos (Motor de Automação): só enquanto a Ferramenta está
      // equipada. Viajam com o valor já resolvido, como literal, porque a
      // expressão lê `grau`, `custo` e `penalidade`, que são do item e não
      // existem no contexto da criatura.
      for (const ex of fa?.efeitos ?? []) {
        /* O encantamento que não acumula (Balanceada) entra uma vez só, venha de
           quantas armas vier. O conjunto é o mesmo do Manejo Especial, com a
           mesma chave, então o comprado numa arma e o concedido noutra também
           não somam. */
        if (ex.naoAcumula) {
          if (globaisConcedidos.has(ex.naoAcumula)) continue;
          globaisConcedidos.add(ex.naoAcumula);
        }
        efeitosEncantamento.push({
          canal: ex.canal,
          ...(ex.alvo ? { alvo: ex.alvo } : {}),
          expr: String(ex.valor),
          ...(quandoDoItem ? { quando: quandoDoItem } : {}),
          origem: e.uid,
          nome: `${def.nome} (${ex.origem})`,
        });
      }
      // ---------- Manejo Especial (Combatente 6°) ----------
      // "uma propriedade de ferramenta amaldiçoada aplicada em toda arma que
      // você estiver manejando, se possível." O encantamento é CONCEDIDO: não
      // entra no `fa.encantamentos`, não consome vaga e não desce o grau de
      // cálculo, então a arma não perde Acerto nem Dano Fixo do Grau.
      //
      // Vale para arma SEM Ferramenta Amaldiçoada também (o texto diz "toda
      // arma"), e nesse caso o `grau` da expressão é 0.
      if (e.tipo === "arma" && encantamentosExtras.length) {
        const jaNaArma = fa?.escolhidos ?? [];
        const ctxItem = { ...ctxBase, ...dslItemVars(def, fa?.rankCalculo ?? 0) };
        for (const encId of encantamentosExtras) {
          const enc = getEncantamento(encId);
          // A arma que já comprou o encantamento não o ganha duas vezes.
          if (!enc || jaNaArma.includes(encId)) continue;
          const reqs = (enc.requisitos ?? []).map((r) => avaliarRequisitoEncantamento(
            r, { def, grauValue: fa?.grau ?? null, escolhidos: jaNaArma, selfId: encId },
          ));
          // O "se possível" do texto: a arma que não atende ao pré-requisito
          // (Afiada num martelo, Cano Alongado num corpo a corpo) simplesmente
          // não recebe a propriedade, sem aviso.
          if (!reqs.every((r) => r.ok)) continue;
          if ((enc.exclusivoCom ?? []).some((x) => jaNaArma.includes(x))) continue;
          for (const ef of enc.efeitos ?? []) {
            const valor = evalNumber(ef.expr, ctxItem);
            if (!valor) continue;
            // `acertoArma` é canal de Motor com alvo de fonte de dano, então
            // ele mira o item como qualquer `alvoItem`. Aqui ele NÃO é o
            // pseudo-canal do caminho comprado, que resolve dentro do `fa`.
            const doItem = !!ef.alvoItem || ef.canal === "acertoArma";
            const chave = `${encId}|${ef.canal}|${ef.alvo ?? ""}`;
            if (!doItem) {
              if (globaisConcedidos.has(chave)) continue;
              globaisConcedidos.add(chave);
            }
            efeitosEncantamento.push({
              canal: ef.canal,
              ...(doItem ? { alvo: def.id } : ef.alvo ? { alvo: ef.alvo } : {}),
              expr: String(valor),
              origem: e.uid,
              nome: `${enc.nome} (Manejo Especial)`,
            });
          }
        }
      }
    }

    entradas.push({
      ...e,
      engenhoAtivo,
      qtd,
      def,
      fa,
      espacosUn,
      custoUn,
      espacos: espacosUn * qtd,
      equipado,
      ...(beneficioRepetido ? { beneficioRepetido: true } : {}),
      ...(acimaDoLimite ? { acimaDoLimite: true } : {}),
      ...(faltaEscolha ? { faltaEscolha } : {}),
      ...(semAddon ? { semAddon } : {}),
      ...(temCondicaoSolar ? {
        solAtivo,
        conjuntoSagradoReunido,
        conjuntoSagradoAutomatico,
      } : {}),
      ...(e.tipo === "arma" ? { ataqueId: ataqueDaArma(e, def) } : {}),
    });
  }

  if (uniformesEquipados > 1) {
    avisos.push("Mais de um uniforme equipado. Só um pode ser vestido por vez.");
  }
  if (acessoriosAcimaDoLimite > 0) {
    avisos.push(`${acessoriosAcimaDoLimite} ${acessoriosAcimaDoLimite === 1 ? "Acessório equipado passa" : "Acessórios equipados passam"} do limite de ${limiteAcessorios} e não ${acessoriosAcimaDoLimite === 1 ? "vale" : "valem"}.`);
  }

  return {
    entradas,
    // O limite de Acessórios equipados (`null` sem limite) e quantos estão vestidos.
    acessorios: { vestidos: acessoriosVestidos, limite: limiteAcessorios },
    temApice,            // a ficha carrega um Talismã do Ápice (do livro ou criado)
    espacosUsados,
    uniformeDefesa,
    rdEscudoBase,        // só a parcela do escudo, sem a Ferramenta Amaldiçoada
    rdGeralBonus,        // escudo + grau da Ferramenta, quando a RD dele é Geral
    rdFisicoBonus,       // as mesmas duas parcelas, quando a RD dele é Física
    rdPartes,            // as mesmas somas com nome, para o hover de fontes
    penalidadeDestreza,  // uniforme + escudos, cumulativos, já com Polido/Ajustado
    penalidadePartes,    // as mesmas parcelas, com nome, para o hover
    hpMaxBonus,
    cdBonus,
    attrBonus,
    partesDeItem,        // de QUAL item veio cada escalar, só para a tela agrupar
    custoGasto,
    efeitosUnica,        // para o Motor, já marcados como pool exclusivo
    efeitosEncantamento, // para o Motor, sem marca de pool (somam normal)
    estadosUnica,        // interruptores das ativas, para a bancada
    acessoriosUnicos,    // os da ficha, com as linhas resolvidas para o editor
    segundasUnicasPreenchidas, // cada uma custa um Slot de Feitiço, no deriveAfty
    avisos,
  };
}

/**
 * Fecha a carga com o modificador de Força JÁ com bônus de item aplicado.
 * Sobrecarregado dá -5 na Defesa e -4,5m no Deslocamento. Passar do dobro
 * do limite é impossível pelo livro, então vira aviso (a aba não impede,
 * do mesmo jeito que o orçamento não impede).
 */
export function resolveCarga(espacosUsados, modForca = 0, espacosExtras = 0) {
  // `espacosExtras` é o canal `espacosCarga` do Motor: "Você recebe espaços de
  // item adicionais no seu inventário" (Otimização de Espaço, Suporte 2°).
  const cargaLimite = capacidadeCarga(modForca) + espacosExtras;
  const cargaMaxima = cargaLimite * 2;
  const sobrecarregado = espacosUsados > cargaLimite;
  const acimaDoMaximo = espacosUsados > cargaMaxima;
  return {
    espacosUsados,
    cargaLimite,
    cargaMaxima,
    sobrecarregado,
    acimaDoMaximo,
    defesa: sobrecarregado ? SOBRECARGA_DEFESA : 0,
    movimento: sobrecarregado ? SOBRECARGA_MOVIMENTO : 0,
  };
}

/** Orçamento concedido no grau, para a leitura da aba (indicativo). */
export function orcamentoDoGrau(grauValue) {
  const base = EQUIP_GANHO_POR_GRAU[grauValue] ?? {};
  return { 1: base[1] ?? 0, 2: base[2] ?? 0, 3: base[3] ?? 0, 4: base[4] ?? 0 };
}

/* ============================================================ */
/* VALIDADOR DO CATÁLOGO                                        */
/* ============================================================ */
/* Roda no console em dev, no mesmo padrão dos outros catálogos do Afty. */

export function validarCatalogoEquipamentos() {
  const erros = [];
  const vistos = new Set();

  const checarIds = (lista, rotulo) => {
    for (const e of lista) {
      if (!e.id) erros.push(`${rotulo}: entrada sem id (${e.nome ?? "?"}).`);
      if (vistos.has(e.id)) erros.push(`${rotulo}: id duplicado "${e.id}".`);
      vistos.add(e.id);
      if (!e.nome) erros.push(`${rotulo}: "${e.id}" sem nome.`);
    }
  };

  // ---------- As duas escadas de grau ----------
  // Elas se separaram em 2026-08-19 e nada mais as obriga a bater, então o
  // validador é quem segura as invariantes de cada uma.
  const rankTetoEquip = Math.max(...AFTY_GRAUS.map((g) => g.rank));
  const vistosGrau = new Set();
  let ndAnterior = 0;
  let rankAnterior = 0;
  AFTY_GRAUS_CRIATURA.forEach((g, i) => {
    if (vistosGrau.has(g.value)) erros.push(`AFTY_GRAUS_CRIATURA: value duplicado "${g.value}".`);
    vistosGrau.add(g.value);
    if (!g.label) erros.push(`AFTY_GRAUS_CRIATURA: "${g.value}" sem label.`);
    if (g.ordem !== i + 1) erros.push(`AFTY_GRAUS_CRIATURA: "${g.value}" tem ordem ${g.ordem}, esperada ${i + 1}.`);
    if (i === 0 && g.ndMin !== 1) erros.push(`AFTY_GRAUS_CRIATURA: o primeiro grau tem de começar no ND 1.`);
    if (g.ndMin <= ndAnterior) erros.push(`AFTY_GRAUS_CRIATURA: "${g.value}" começa no ND ${g.ndMin}, que não é depois do grau anterior.`);
    ndAnterior = g.ndMin;
    if (g.rank < rankAnterior) erros.push(`AFTY_GRAUS_CRIATURA: "${g.value}" tem rank menor que o do grau anterior.`);
    rankAnterior = g.rank;
    // O rank é o número que as fórmulas leem, e o autor mandou parar no 5.
    if (g.rank > rankTetoEquip) erros.push(`AFTY_GRAUS_CRIATURA: "${g.value}" tem rank ${g.rank}, acima do teto ${rankTetoEquip}.`);
    if (!EQUIP_GANHO_POR_GRAU[g.value]) erros.push(`EQUIP_GANHO_POR_GRAU: falta a linha do grau "${g.value}".`);
  });
  for (const chave of Object.keys(EQUIP_GANHO_POR_GRAU)) {
    if (!vistosGrau.has(chave)) erros.push(`EQUIP_GANHO_POR_GRAU: "${chave}" não é grau de criatura.`);
  }
  for (const g of AFTY_GRAUS) {
    if (!FA_CRIACAO[g.value]) erros.push(`FA_CRIACAO: falta a linha do grau de equipamento "${g.value}".`);
  }

  checarIds(ARMAS, "ARMAS");
  checarIds(UNIFORME_MODIFICACOES, "UNIFORME_MODIFICACOES");
  checarIds(ESCUDOS, "ESCUDOS");
  checarIds(ITENS_ESPECIAIS, "ITENS_ESPECIAIS");
  checarIds(KITS_FERRAMENTAS, "KITS_FERRAMENTAS");

  const gruposValidos = new Set(ARMA_GRUPOS.map((g) => g.value));
  for (const a of ARMAS) {
    if (a.grupo != null && !gruposValidos.has(a.grupo)) {
      erros.push(`ARMAS: "${a.id}" tem grupo desconhecido "${a.grupo}".`);
    }
    for (const p of Object.keys(a.props ?? {})) {
      if (!PROP_BY_ID[p]) erros.push(`ARMAS: "${a.id}" tem propriedade desconhecida "${p}".`);
    }
    if (a.alcancePorTreino !== undefined) {
      if (!a.alcancePorTreino || typeof a.alcancePorTreino !== "object" || Array.isArray(a.alcancePorTreino)) {
        erros.push(`ARMAS: "${a.id}" tem alcancePorTreino inválido.`);
      } else {
        for (const [chave, alcance] of Object.entries(a.alcancePorTreino)) {
          const degrau = Number(chave);
          const curto = Number(alcance?.[0]);
          const longo = Number(alcance?.[1] ?? alcance?.[0]);
          if (!Number.isInteger(degrau) || degrau < 0 || !Array.isArray(alcance)
            || alcance.length < 1 || alcance.length > 2
            || !Number.isFinite(curto) || !Number.isFinite(longo)
            || curto < 0 || longo < curto) {
            erros.push(`ARMAS: "${a.id}" tem alcance inválido no Treino ${chave}.`);
          }
        }
      }
    }
    if (a.props?.especial && !a.especial) {
      erros.push(`ARMAS: "${a.id}" tem a propriedade Especial mas não aponta para um texto especial.`);
    }
    if (a.especial && !ESPECIAL_BY_ID[a.especial]) {
      erros.push(`ARMAS: "${a.id}" aponta para o especial inexistente "${a.especial}".`);
    }
    // O "/" do dano só é versátil quando a arma tem a propriedade versátil.
    if (a.dano?.duasMaos && !a.props?.versatil) {
      erros.push(`ARMAS: "${a.id}" tem dano de duas mãos sem a propriedade Versátil.`);
    }
    if (a.custo < 1 || a.custo > 4) erros.push(`ARMAS: "${a.id}" tem custo fora de 1 a 4.`);
  }

  const catsValidas = new Set(ITEM_CATEGORIAS.map((c) => c.value));
  for (const it of ITENS_ESPECIAIS) {
    if (!catsValidas.has(it.categoria)) {
      erros.push(`ITENS_ESPECIAIS: "${it.id}" tem categoria desconhecida "${it.categoria}".`);
    }
    if (it.custo < 1 || it.custo > 4) erros.push(`ITENS_ESPECIAIS: "${it.id}" tem custo fora de 1 a 4.`);
    if (!it.descricao) erros.push(`ITENS_ESPECIAIS: "${it.id}" sem descrição.`);
  }

  for (const k of KITS_FERRAMENTAS) {
    if (!k.descricao) erros.push(`KITS_FERRAMENTAS: "${k.id}" sem descrição.`);
    if (k.custo !== KIT_CUSTO) erros.push(`KITS_FERRAMENTAS: "${k.id}" não tem custo ${KIT_CUSTO}.`);
    for (const c of k.cria ?? []) {
      if (!CRIA_LABEL[c]) erros.push(`KITS_FERRAMENTAS: "${k.id}" cria "${c}", que não tem rótulo.`);
    }
  }

  // Todo especial transcrito precisa ser usado por pelo menos uma arma.
  const usados = new Set(ARMAS.map((a) => a.especial).filter(Boolean));
  for (const e of ARMA_ESPECIAIS) {
    if (!usados.has(e.id)) erros.push(`ARMA_ESPECIAIS: "${e.id}" não é usado por nenhuma arma.`);
  }

  // ---------- Ferramentas Amaldiçoadas ----------
  checarIds(ENCANTAMENTOS_ARMA, "ENCANTAMENTOS_ARMA");
  checarIds(ENCANTAMENTOS_ESCUDO, "ENCANTAMENTOS_ESCUDO");
  checarIds(ENCANTAMENTOS_UNIFORME, "ENCANTAMENTOS_UNIFORME");

  const refsEncant = new Set([...ENCANTAMENTOS_ARMA, ...ENCANTAMENTOS_ESCUDO, ...ENCANTAMENTOS_UNIFORME].map((e) => e.id));
  const refsEscudo = new Set(ESCUDOS.map((e) => e.id));
  const refsUnif = new Set(UNIFORME_MODIFICACOES.map((e) => e.id));
  const grausValidos = new Set(AFTY_GRAUS.map((g) => g.value));
  const tiposDano = new Set(Object.keys(TIPOS_DANO));

  for (const [tipo, lista] of Object.entries(ENCANTAMENTOS_POR_TIPO)) {
    for (const enc of lista) {
      if (!enc.descricao) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" sem descrição.`);
      for (const x of enc.exclusivoCom ?? []) {
        if (!refsEncant.has(x)) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" exclui "${x}", que não existe.`);
      }
      for (const ef of enc.efeitos ?? []) {
        // O canal não é conferido aqui: este arquivo não pode importar
        // afty-efeitos.js (fecharia o ciclo, ver o cabeçalho da seção), e quem
        // confere é o `aplicarEfeitos`, que avisa em canal desconhecido. Os
        // dois pseudo-canais deste arquivo nunca chegam lá.
        if (!ef.canal) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" tem efeito sem canal.`);
        if (ef.alvoItem && ef.alvo) {
          erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" declara alvoItem e alvo ao mesmo tempo.`);
        }
        const chk = validateExpression(ef.expr ?? "");
        if (!chk.ok) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" tem expressão inválida (${chk.error}).`);
      }
      for (const r of enc.requisitos ?? []) {
        switch (r.tipo) {
          case "grauMin":
            if (!grausValidos.has(r.grauMin)) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" pede grau inválido "${r.grauMin}".`);
            break;
          case "encantamento":
            if (!refsEncant.has(r.encantamento)) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" pede encantamento inexistente "${r.encantamento}".`);
            break;
          case "danoArma":
            for (const t of r.danoTipos ?? []) {
              if (!tiposDano.has(t)) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" pede dano desconhecido "${t}".`);
            }
            break;
          case "refEscudo":
            for (const id of r.refIds ?? []) {
              if (!refsEscudo.has(id)) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" referencia escudo inexistente "${id}".`);
            }
            break;
          case "refUniforme":
            for (const id of r.refIds ?? []) {
              if (!refsUnif.has(id)) erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" referencia uniforme inexistente "${id}".`);
            }
            break;
          case "categoriaArma":
          case "outroEncantamento":
            break;
          default:
            erros.push(`ENCANTAMENTOS(${tipo}): "${enc.id}" tem requisito de tipo desconhecido "${r.tipo}".`);
        }
      }
    }
  }

  return erros;
}

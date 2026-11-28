/**
 * ============================================================
 * VOCABULÁRIO DO DSL — o que existe, e quanto vale AGORA
 * ============================================================
 * Nasceu em 2026-08-10, a pedido do autor: *"O DSL mostrando os valores e
 * derivados não existe em nenhum lugar no Grimório Afty. Com eu precisando
 * adivinhar o nome das variáveis."*
 *
 * O `docs/automacao-dsl.md` espelha só o fm-dsl da 2.5.2, e o Afty acrescenta a
 * maior parte do vocabulário em `buildCriaturaDslContext`. Dentro do app não
 * havia nada: quem escrevia uma expressão tinha de lembrar o nome de cor.
 *
 * ------------------------------------------------------------
 * ⚠ ELE CLASSIFICA O CONTEXTO REAL, e não mantém uma lista paralela
 * ------------------------------------------------------------
 * A entrada é o próprio objeto que o `evalNumber` consome. Cada chave cai em
 * exatamente UM grupo, e o que nenhuma regra reconhece cai em "Outras" em vez de
 * sumir. É de propósito: uma lista escrita à mão envelheceria calada no dia em
 * que alguém somasse uma variável ao contexto, e o seletor passaria a mentir
 * sobre o que existe. Aqui, variável nova aparece sozinha.
 *
 * ------------------------------------------------------------
 * ⚠ AS FAMÍLIAS GRANDES MOSTRAM SÓ O QUE É VERDADE (autor, 2026-08-10)
 * ------------------------------------------------------------
 * `tem_*` tem uma entrada por habilidade do catálogo, e são ~497 numa criatura
 * qualquer: despejá-las todas afogaria os 15 valores que interessam. O grupo
 * marcado com `sobPedido` lista só as que não valem zero, e a BUSCA alcança as
 * outras, para escrever condição sobre habilidade que a criatura ainda não tem.
 * O cabeçalho do grupo mostra `visíveis de total`, então o que está escondido
 * nunca fica invisível.
 * ============================================================
 */

import { COMBATE_VARS } from "./afty-combate";

/* Nomes EXATOS, na ordem em que devem aparecer. O que estiver aqui sai do
   alcance das regras de prefixo mais abaixo. */
const POR_NOME = [
  {
    id: "nucleo",
    label: "Núcleo",
    nomes: [
      ["sempre", "Vale 1: a condição que nunca desliga"],
      ["nunca", "Vale 0: a condição que nunca liga"],
      ["nd", "Nível de Desafio"],
      ["bt", "Bônus de Treinamento"],
      ["maestria", "Maestria, o mesmo valor do Bônus de Treinamento"],
      ["escala_ataque", "Parcela de nível da Jogada de Ataque (zero em Eclesiastes, ND ÷ 1,5 na criatura e metade do Nível no jogador nas demais edições)"],
      ["grau", "Grau da ficha, Quarto 1 até Semi-Grau Especial 5"],
      ["vez", "Qual repetição está sendo avaliada"],
      ["alma_atual", "Integridade da Alma"],
      ["rd_escudo", "RD base do escudo equipado"],
      ["escudo_equipado", "1 com um escudo equipado, 0 sem"],
    ],
  },
  {
    id: "atributos",
    label: "Atributos",
    nomes: [
      ["forca", "Valor de Força"], ["mod_forca", "Modificador de Força"],
      ["destreza", "Valor de Destreza"], ["mod_destreza", "Modificador de Destreza"],
      ["constituicao", "Valor de Constituição"], ["mod_constituicao", "Modificador de Constituição"],
      ["inteligencia", "Valor de Inteligência"], ["mod_inteligencia", "Modificador de Inteligência"],
      ["sabedoria", "Valor de Sabedoria"], ["mod_sabedoria", "Modificador de Sabedoria"],
      ["presenca", "Valor de Presença"], ["mod_presenca", "Modificador de Presença"],
      ["mod_int_ou_sab", "O maior entre os modificadores de Inteligência e Sabedoria"],
      ["mod_pre_ou_sab", "O maior entre os modificadores de Presença e Sabedoria"],
      ["mod_suporte", "O atributo das habilidades do Suporte: o maior entre Presença e Sabedoria, ou o atributo que a origem põe no lugar"],
      ["mod_suporte_presenca", "O atributo do Suporte nas habilidades que citam só Presença, ou o atributo que a origem põe no lugar"],
    ],
  },
  {
    id: "aptidoes",
    label: "Níveis de Aptidão",
    nomes: [
      ["dom", "Domínio"], ["au", "Aura"], ["cl", "Controle e Leitura"],
      ["bar", "Barreira"], ["er", "Energia Reversa"],
    ],
  },
  {
    id: "tecnica",
    label: "Técnica",
    nomes: [
      ["mod_tecnica", "Modificador do atributo da Técnica"],
      ["tecnica_forca", "A Técnica usa Força"],
      ["tecnica_destreza", "A Técnica usa Destreza"],
      ["tecnica_constituicao", "A Técnica usa Constituição"],
      ["tecnica_inteligencia", "A Técnica usa Inteligência"],
      ["tecnica_sabedoria", "A Técnica usa Sabedoria"],
      ["tecnica_presenca", "A Técnica usa Presença"],
    ],
  },
  {
    id: "identidade",
    label: "Patamar e Tipo",
    nomes: [
      ["patamar_comum", "É do patamar Comum"], ["patamar_desafio", "É do patamar Desafio"],
      ["patamar_calamidade", "É do patamar Calamidade"], ["patamar_beyond", "É do patamar Beyond"],
      ["tipo_combatente", "É do Tipo Combatente"], ["tipo_misto", "É do Tipo Misto"],
      ["tipo_conjurador", "É do Tipo Conjurador"], ["tipo_restringido", "É do Tipo Restringido"],
    ],
  },
  {
    id: "manejo",
    label: "Manejo",
    nomes: [
      ["desarmado", "Nenhuma arma equipada, e item de pugilato conta como desarmado"],
      ["arma_marcial", "Está empunhando uma arma Marcial, incluindo a Arma Dedicada"],
      ["arma_pugilato", "Está com um equipamento do grupo Pugilato, o que NÃO é o contrário de desarmado"],
      ["outro_pugilato", "Está com equipamento do grupo Pugilato diferente de Faixas"],
      ["uniforme_revestimento", "Revestimento do uniforme vestido: 0 nenhum, 1 leve, 2 médio, 3 robusto"],
    ],
  },
  {
    id: "gemeos",
    label: "Gêmeos Feiticeiros",
    nomes: [
      ["irmao_morto", "O irmão morreu, o segundo estágio da Restrição Celestial"],
      ["iniciativa_irmao", "Bônus de Iniciativa do outro gêmeo"],
    ],
  },
];

/* Regras de PREFIXO, da mais específica para a mais geral. A ordem importa:
   `prof_tr_` tem de ser testada antes de `prof_`, senão um Teste de Resistência
   entraria no grupo de Perícias. */
const POR_PREFIXO = [
  { id: "resistencias", label: "Testes de Resistência", prefixo: "prof_tr_", sobPedido: true },
  { id: "pericias", label: "Perícias", prefixo: "prof_", sobPedido: true },
  { id: "habilidades", label: "Habilidades e Talentos", prefixo: "tem_", sobPedido: true },
  { id: "nivelEspec", label: "Nível por Especialização", prefixo: "nivel_" },
  { id: "escEspec", label: "Escalonamento por Especialização", prefixo: "esc_" },
  { id: "opcaoAptidao", label: "Escolhas de Aptidão", prefixo: "opt_", sobPedido: true },
  { id: "opcaoOrigem", label: "Escolhas de Origem", prefixo: "opcao_", sobPedido: true },
  { id: "estilo", label: "Estilo das Sombras", prefixo: "estilo_" },
];

const GRUPO_COMBATE = { id: "combate", label: "Simulação de Combate" };
const GRUPO_LINHA = { id: "linha", label: "Linha de Dano" };
const GRUPO_OUTRAS = { id: "outras", label: "Outras" };

/* Variáveis que só existem DEPOIS que a linha de dano fecha. Elas não estão no
   contexto geral, e mesmo assim precisam aparecer: quem escreve um efeito de
   Feitiço precisa saber que elas existem. Ver `efeitoUsaDadosDanoFinal`. */
const VARS_LINHA = [
  ["dados_dano_final", "Quantos dados a linha vai rolar, já fechada"],
  ["nivel_feitico", "Nível do Feitiço sendo conjurado"],
];

const COMBATE = new Set(COMBATE_VARS);

/** Onde esta variável mora. Uma chave cai em exatamente um grupo. */
function grupoDaVariavel(nome, extras) {
  for (const g of POR_NOME) {
    if (g.nomes.some(([n]) => n === nome)) return g.id;
  }
  if (COMBATE.has(nome) || extras.has(nome)) return GRUPO_COMBATE.id;
  for (const r of POR_PREFIXO) {
    if (nome.startsWith(r.prefixo)) return r.id;
  }
  // `em_postura_sol` e companhia: booleanas de família da bancada, que o
  // COMBATE_VARS já cobre, mas o prefixo pega o que nascer fora dele.
  if (nome.startsWith("em_")) return GRUPO_COMBATE.id;
  return GRUPO_OUTRAS.id;
}

const numero = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/**
 * O vocabulário agrupado, com o valor de cada variável no contexto dado.
 *
 * @param ctx     o objeto que o `evalNumber` consome (`derived.contextoDsl`)
 * @param extras  ids dos `estadosExtras` da bancada, que são de instância e não
 *                de catálogo, então não estão no `COMBATE_VARS`
 * @returns `[{ id, label, sobPedido, itens: [{ nome, valor, nota }] }]`
 */
export function vocabularioDsl(ctx = {}, extras = [], opcoes = {}) {
  const idsExtras = new Set((Array.isArray(extras) ? extras : []).map((e) => e?.id).filter(Boolean));
  const notaDe = new Map();
  for (const g of POR_NOME) for (const [n, nota] of g.nomes) notaDe.set(n, nota);
  for (const [n, nota] of VARS_LINHA) notaDe.set(n, nota);

  const balde = new Map();
  const guarda = (grupoId, item) => {
    if (!balde.has(grupoId)) balde.set(grupoId, []);
    balde.get(grupoId).push(item);
  };

  // `opcoes.esconder`: variáveis que esta ficha não oferece (as do Eclesiastes fora dele, `variaveisEscondidas`).
  const esconder = new Set(Array.isArray(opcoes.esconder) ? opcoes.esconder : []);
  for (const nome of Object.keys(ctx)) {
    /* ⚠ Chave que começa com `#` NÃO é variável: é dado interno do contexto, e
       o tokenizer nem aceita `#` num identificador, então ninguém consegue
       escrevê-la numa expressão. Hoje é só o `#marcas`, que o `contar()` lê.
       Listá-la mostraria "[object Object]" no seletor. */
    if (nome.startsWith("#") || esconder.has(nome)) continue;
    guarda(grupoDaVariavel(nome, idsExtras), {
      nome,
      valor: numero(ctx[nome]),
      nota: notaDe.get(nome) ?? null,
    });
  }
  for (const [nome, nota] of VARS_LINHA) {
    // ⚠ Valor `null`, e não zero: elas não têm valor fora de uma linha de dano, e
    // mostrar 0 faria o jogador achar que a expressão dele daria zero.
    guarda(GRUPO_LINHA.id, { nome, valor: null, nota });
  }

  // A ordem dos grupos é a de declaração, e dentro de cada um a ordem é a
  // declarada (nos por-nome) ou alfabética (nas famílias, que são catálogo).
  const ordemDeclarada = (g) => {
    const itens = balde.get(g.id) ?? [];
    const pos = new Map(g.nomes.map(([n], i) => [n, i]));
    return [...itens].sort((a, b) => (pos.get(a.nome) ?? 999) - (pos.get(b.nome) ?? 999));
  };

  const saida = [
    ...POR_NOME.map((g) => ({ id: g.id, label: g.label, sobPedido: false, itens: ordemDeclarada(g) })),
    { ...GRUPO_COMBATE, sobPedido: false, itens: (balde.get(GRUPO_COMBATE.id) ?? []).sort(porNome) },
    ...POR_PREFIXO.map((r) => ({
      id: r.id,
      label: r.label,
      sobPedido: !!r.sobPedido,
      itens: (balde.get(r.id) ?? []).sort(porNome),
    })),
    { ...GRUPO_LINHA, sobPedido: false, itens: balde.get(GRUPO_LINHA.id) ?? [] },
    /* MARCAS: uma linha por marca que a criatura carrega, escrita já como a
       chamada pronta (`contar("eco")`) e com a contagem atual como valor.

       ⚠ É o único jeito de o `contar()` ser DESCOBERTO sem texto explicativo na
       tela: uma "lista de funções" seria explicação, e a regra do autor não a
       permite. Aqui é o mesmo contrato do resto do seletor, "o nome e quanto ele
       vale agora", e clicar insere a chamada inteira no ponto do cursor.

       Sai do `#marcas` do próprio contexto, então marca que um Addon trouxe
       aparece sozinha, sem lista paralela para envelhecer. */
    {
      id: "marcas",
      label: "Marcas",
      sobPedido: false,
      /* ⚠ SÓ PARA QUEM PEDIU A PRIMITIVA. As marcas automáticas saem da família
         e da especialização de cada entrada, então uma criatura RAW com uma
         habilidade de Lutador já teria `contar("lutador")` e `contar("habilidade")`
         no seletor, sem addon nenhum. O `contar()` nasceu para um caso de Addon
         (habilidade que escala com quantas outras do mesmo arquétipo a ficha
         tem), e é lá que ele deve aparecer. Ver `ui/usar-primitiva.js`.

         O grupo vazio é descartado pelo `filter` do fim, então basta não
         preencher: quem chama sem a opção continua sem o grupo. */
      itens: opcoes.contar
        ? Object.entries(ctx?.["#marcas"] ?? {})
          .map(([marca, quantas]) => ({ nome: `contar("${marca}")`, valor: quantas, nota: null }))
          .sort(porNome)
        : [],
    },
    { ...GRUPO_OUTRAS, sobPedido: false, itens: (balde.get(GRUPO_OUTRAS.id) ?? []).sort(porNome) },
  ];
  return saida.filter((g) => g.itens.length);
}

const porNome = (a, b) => a.nome.localeCompare(b.nome);

/**
 * ============================================================
 * VOCABULÁRIO DA INVOCAÇÃO — outro namespace, outro seletor
 * ============================================================
 * A Invocação tem contexto PRÓPRIO (`buildInvocacaoDslContext`): ali `forca` é a
 * força DELA e `grau` é o grau DELA, não os da criatura. Passar esse contexto
 * pelo `vocabularioDsl` de cima daria rótulos errados ("Grau de feiticeiro") e
 * jogaria `pv_max`, `defesa` e os `marc_*` todos em "Outras".
 *
 * ⚠ Até 2026-08-17 o campo de expressão da Invocação era o ÚNICO do Afty sem
 * seletor: um input de texto com sete nomes escritos à mão no hint. Justo o
 * campo cujo namespace ninguém tem como adivinhar, que é o que motivou este
 * arquivo a existir.
 *
 * Mesma disciplina do de cima: classifica o contexto REAL. Variável nova no
 * `buildInvocacaoDslContext` aparece aqui sozinha, no pior caso em "Outras".
 */
const INV_POR_NOME = [
  /* As duas constantes do Motor. Entraram no contexto da invocação em
     2026-09-10, com o Motor da Característica Livre: o campo "enquanto" mostra
     "sempre" como exemplo, e o editor confere o nome contra ESTA lista. */
  {
    id: "constantes",
    label: "Constantes",
    nomes: [
      ["sempre", "Vale 1: a condição que nunca desliga"],
      ["nunca", "Vale 0: a condição que nunca liga"],
    ],
  },
  {
    id: "invocacao",
    label: "Invocação",
    nomes: [
      ["grau", "Grau dela, Quarto 1 até Especial 5"],
      ["grau_num", "Grau como número do livro (4 a 1, e 0 no Especial)"],
      ["pv_max", "Pontos de Vida máximos dela"],
      ["defesa", "Defesa dela"],
      ["deslocamento", "Deslocamento dela, em metros"],
      ["tamanho", "Tamanho como degrau, Miúdo 1 em diante"],
      ["acoes", "Quantas Ações ela tem"],
      ["caracteristicas", "Quantas Características ela tem"],
    ],
  },
  {
    id: "tipo",
    label: "Tipo Mecânico",
    nomes: [
      ["tipo_shikigami_puro", "É um Shikigami que não é de Técnica"],
      ["tipo_tecnica", "É uma Invocação de Técnica"],
      ["tipo_maldicao", "É uma Maldição"],
      ["tipo_marionete", "É uma Marionete"],
      ["tipo_corpo", "É um Corpo Amaldiçoado"],
      ["tipo_shikigami", "Legado: Shikigami ou Maldição"],
    ],
  },
  {
    id: "apogeu",
    label: "Estilo do Apogeu (dono)",
    nomes: [
      ["apogeu_concentrado", "O dono escolheu Controle Concentrado"],
      ["apogeu_disperso", "O dono escolheu Controle Disperso"],
      ["apogeu_sintonizado", "O dono escolheu Controle Sintonizado"],
    ],
  },
  {
    id: "atributos",
    label: "Atributos da Invocação",
    nomes: [
      ["forca", "Valor de Força"], ["mod_forca", "Modificador de Força"],
      ["destreza", "Valor de Destreza"], ["mod_destreza", "Modificador de Destreza"],
      ["constituicao", "Valor de Constituição"], ["mod_constituicao", "Modificador de Constituição"],
      ["inteligencia", "Valor de Inteligência"], ["mod_inteligencia", "Modificador de Inteligência"],
      ["sabedoria", "Valor de Sabedoria"], ["mod_sabedoria", "Modificador de Sabedoria"],
      ["presenca", "Valor de Presença"], ["mod_presenca", "Modificador de Presença"],
    ],
  },
  {
    id: "dono",
    label: "Dono",
    nomes: [
      ["nd", "Nível de Desafio do dono"],
      ["bt", "Bônus de Treinamento do dono"],
      ["nivel_controlador", "Nível de Controlador, que é o ND"],
    ],
  },
];

const INV_POR_PREFIXO = [
  { id: "marcadores", label: "Marcadores", prefixo: "marc_" },
];

/** O vocabulário do contexto de UMA invocação, no formato do seletor. */
export function vocabularioInvocacao(ctx = {}) {
  const notaDe = new Map();
  for (const g of INV_POR_NOME) for (const [n, nota] of g.nomes) notaDe.set(n, nota);
  // `marcada` é o alias antigo do Concentrar Poder e continua valendo em ficha
  // salva, então ele aparece no grupo dos marcadores com a nota que o explica.
  notaDe.set("marcada", "Alias antigo de marc_concentrar_poder");

  const balde = new Map();
  const guarda = (id, item) => {
    if (!balde.has(id)) balde.set(id, []);
    balde.get(id).push(item);
  };
  const grupoDe = (nome) => {
    for (const g of INV_POR_NOME) if (g.nomes.some(([n]) => n === nome)) return g.id;
    if (nome === "marcada") return "marcadores";
    for (const r of INV_POR_PREFIXO) if (nome.startsWith(r.prefixo)) return r.id;
    return GRUPO_OUTRAS.id;
  };

  for (const nome of Object.keys(ctx)) {
    if (nome.startsWith("#")) continue;   // dado interno, ver o laço do vocabularioDsl
    guarda(grupoDe(nome), { nome, valor: numero(ctx[nome]), nota: notaDe.get(nome) ?? null });
  }

  const naOrdem = (g) => {
    const pos = new Map(g.nomes.map(([n], i) => [n, i]));
    return [...(balde.get(g.id) ?? [])].sort((a, b) => (pos.get(a.nome) ?? 999) - (pos.get(b.nome) ?? 999));
  };

  return [
    ...INV_POR_NOME.map((g) => ({ id: g.id, label: g.label, sobPedido: false, itens: naOrdem(g) })),
    ...INV_POR_PREFIXO.map((r) => ({
      id: r.id, label: r.label, sobPedido: false, itens: (balde.get(r.id) ?? []).sort(porNome),
    })),
    { ...GRUPO_OUTRAS, sobPedido: false, itens: (balde.get(GRUPO_OUTRAS.id) ?? []).sort(porNome) },
  ].filter((g) => g.itens.length);
}

/** As funções do DSL, para o seletor oferecer o que não é variável. */
export const DSL_FUNCOES = [
  { nome: "metade(x)", insere: "metade()", nota: "Metade de x" },
  { nome: "dobro(x)", insere: "dobro()", nota: "Dobro de x" },
  { nome: "piso(x)", insere: "piso()", nota: "Arredonda para baixo" },
  { nome: "teto(x)", insere: "teto()", nota: "Arredonda para cima" },
  { nome: "arredonda(x)", insere: "arredonda()", nota: "Arredonda ao inteiro mais próximo" },
  { nome: "abs(x)", insere: "abs()", nota: "Valor absoluto" },
  { nome: "min(a, b)", insere: "min()", nota: "O menor valor" },
  { nome: "max(a, b)", insere: "max()", nota: "O maior valor" },
  /* ⚠ A única que não é matemática: ela pergunta à FICHA. Entrou em 2026-08-20
     com o avaliador próprio do Afty (`afty-dsl.js`), e é a irmã da booleana
     `tem_*`: uma pergunta se você tem, a outra conta quantas. As marcas que a
     criatura carrega AGORA aparecem no grupo "Marcas" do seletor de variáveis,
     já com a chamada pronta e a contagem do lado. */
  { nome: "contar(marca)", insere: 'contar("")', nota: "Quantas entradas da ficha têm aquela marca" },
];

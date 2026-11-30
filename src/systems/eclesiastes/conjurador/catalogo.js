/**
 * ============================================================
 * CONJURADOR DO ECLESIASTES: o catálogo do rework (P1, 2026-11-29)
 * ============================================================
 * Fonte: `C:/Projetos/Grimorio/Rework Conjurador.md`, SHA-256
 * 0f1a49392e780523e5f3ee422e3d6fe9e2401c00f213200f7ee6c2e6a492efa0. Plano aprovado pelo
 * autor em `C:/Projetos/Grimorio/PLANO-APROVADO-CONJURADOR-ECLESIASTES.md`.
 *
 * São 113 verbetes: as 4 bases automáticas (níveis 1, 5, 13 e 20) e os 109 poderes
 * CJ001 a CJ109 (23 no grupo 2, 20 no 5, 23 no 9, 18 no 13 e 25 no 17). Os níveis 21 e
 * 26 não são grupos: são o `nivelMin` de CJ083, CJ084, CJ099 e CJ100, que contam no
 * nível REAL de Conjurador (`nivelReal`). O Talento Sentidos Aguçados mora no pacote
 * nativo (`eclesiastes/pacotes-nativos.js`).
 *
 * ⚠ MÓDULO FOLHA. O único import é o texto em `catalogo.json`, que não importa nada. O
 * `afty-habilidades.js` espalha este array dentro do `AFTY_HABILIDADES` antes de congelar
 * o `HABILIDADES_BASE`, e um import de verdade aqui entraria no ciclo do catálogo
 * (`asserts/t-ordem-modulos.mjs`). Por isso os cinco Elementais, os quatro TR e as
 * perícias da Especialização são escritos à mão.
 *
 * ⚠ A EDIÇÃO É O CAMPO `edicao`, e quem decide se uma entrada vale numa ficha é
 * `habilidadeValeNaFicha` (eclesiastes/regras.js), nos dois sentidos: a ficha do
 * Eclesiastes não vê o Conjurador do livro, e as outras não veem este.
 *
 * O TEXTO mora em `catalogo.json`, VERBATIM do rework sem o cabeçalho (ID, Nível, Rota,
 * Acesso), sem a linha de pré-requisitos e sem as frases de regra descartada (decisão 18
 * do plano e respostas do autor de 2026-11-29). O negrito sai e o item de lista vira "•",
 * como no Suporte. As listas do Foco Amaldiçoado e do Familiar Amaldiçoado viraram as
 * opções da escolha, com a primeira letra em maiúscula. EXCEÇÕES do autor (2026-11-29):
 * o CJ076 (Explosão Encadeada) é o texto que ele escreveu no lugar do verbete do rework, e
 * o CJ080 (Explosão Máxima) perdeu a frase do limite que deixou de existir.
 *
 * Campos próprios:
 *   • `amaldicoada: true` é a marca ✦. Restringido não adquire, e as bases marcadas não
 *     chegam a ele pela concessão. Sem a marca: CJ003, CJ019, CJ062, CJ089 e CJ093.
 *   • `nivelReal: true` conta o nível REAL de Conjurador no acesso, sem a Alma Livre.
 *   • `rota`, o nome da rota do rework, que o requisito `cnjEclRota` conta.
 *   • `efeitos` nos passivos marcados M no plano, nos canais de Feitiço (F, P4) e nas
 *     automações de dano (D, P6). O que é U ou S fica sem efeito aqui, para o P5.
 */
import TEXTOS from "./catalogo.json" with { type: "json" };

export const EDICAO_CONJURADOR_ECL = "eclesiastes";
export const ID_CONJURADOR_ECL = "ecl_cnj_";
export const ehHabilidadeConjuradorEcl = (id) => typeof id === "string" && id.startsWith(ID_CONJURADOR_ECL);
/** O id de um poder pelo número do rework: `idCj(24)` é `ecl_cnj_cj024`. */
export const idCj = (n) => `${ID_CONJURADOR_ECL}cj${String(n).padStart(3, "0")}`;

export const BASE_CONJURACAO_APRIMORADA = "ecl_cnj_conjuracao_aprimorada";
export const BASE_MANIFESTACAO_REFINADA = "ecl_cnj_manifestacao_refinada";
export const BASE_FOCO_AMALDICOADO = "ecl_cnj_foco_amaldicoado";
export const BASE_O_HONRADO = "ecl_cnj_o_honrado";
export const BASES_CONJURADOR_ECL = Object.freeze([
  BASE_CONJURACAO_APRIMORADA, BASE_MANIFESTACAO_REFINADA, BASE_FOCO_AMALDICOADO, BASE_O_HONRADO,
]);

/** As opções do Foco Amaldiçoado, que O Honrado lê. O Refino virou duas (autor, 2026-11-29,
    "Quatro opções no Foco"): a escolha tem um nível só e não pergunta "Aptidão ou dois Feitiços". */
export const FOCO_DESTRUICAO = "ecl_cnj_foco_destruicao";
export const FOCO_ECONOMIA = "ecl_cnj_foco_economia";
export const FOCO_REFINO_APTIDAO = "ecl_cnj_foco_refino_aptidao";
export const FOCO_REFINO_FEITICOS = "ecl_cnj_foco_refino_feiticos";

/** As seis Afinidades, das quais a ficha tem uma só (seção 1.1 do rework). */
export const AFINIDADES_CONJURADOR_ECL = Object.freeze([24, 30, 36, 43, 48, 55].map(idCj));
/** A escolha que guarda a marca "A Técnica Atende" de cada Afinidade que a tem. */
export const ESCOLHA_NATUREZA = Object.freeze({
  [idCj(24)]: "ecl_cnj_natureza_elemental",
  [idCj(30)]: "ecl_cnj_natureza_psiquica",
  [idCj(36)]: "ecl_cnj_natureza_corporal",
  [idCj(48)]: "ecl_cnj_natureza_bastionaria",
});

const POR_ID = Object.fromEntries(TEXTOS.map((t) => [t.id, t]));
const texto = (id) => {
  const t = POR_ID[id];
  if (!t) throw new Error(`Conjurador do Eclesiastes: verbete sem texto (${id})`);
  return t;
};

const SEM_MARCA = new Set([3, 19, 62, 89, 93].map(idCj));

/* ---------- Requisitos (só o que o verbete escreve, decisão 19 do plano) ---------- */
const hab = (n) => ({ tipo: "habilidade", id: idCj(n) });
const qualquer = (label, ...opcoes) => ({ tipo: "qualquer", label, opcoes });
const treinado = (pericia) => ({ tipo: "pericia", pericia, nivel: "treinado" });
const mestre = (pericia) => ({ tipo: "pericia", pericia, nivel: "mestre" });
const tr = (resistencia) => ({ tipo: "resistencia", resistencia, nivel: "treinado" });
const aptidao = (id) => ({ tipo: "aptidao", id });
const bt = (minimo) => ({ tipo: "bt", minimo });
const natureza = (n) => ({ tipo: "cnjEclNatureza", afinidade: idCj(n) });
const rota = (nome, quantidade, alem = []) => ({ tipo: "cnjEclRota", rota: nome, quantidade, alem: alem.map(idCj) });
const afinidade = { tipo: "cnjEclAfinidadeUnica" };

const REQUISITOS = {
  4: [treinado("feiticaria")],
  6: [treinado("feiticaria")],
  24: [afinidade], 30: [afinidade], 36: [afinidade], 43: [afinidade], 48: [afinidade], 55: [afinidade],
  62: [treinado("feiticaria")],
  69: [treinado("prestidigitacao")],
  89: [{ tipo: "periciaOr", pericias: ["ocultismo", "feiticaria"], nivel: "treinado" }],
  12: [{ tipo: "cnjEclTrDaEscolha" }],
  25: [hab(24), natureza(24)],
  31: [hab(30), natureza(30)],
  37: [hab(36), natureza(36)],
  44: [hab(43)],
  49: [hab(48), natureza(48)],
  56: [hab(55)],
  63: [hab(62), { tipo: "oficios", quantidade: 1, nivel: "treinado" }],
  70: [hab(69)], 71: [hab(69)],
  77: [hab(76)],
  86: [hab(85)],
  90: [hab(89)],
  91: [hab(89), hab(10)],
  102: [hab(101)],
  104: [hab(2)],
  16: [tr("reflexos")],
  17: [hab(11), { tipo: "periciaOr", pericias: ["ocultismo", "feiticaria"], nivel: "mestre" }],
  18: [aptidao("cobrir_se")],
  19: [tr("vontade")],
  20: [treinado("feiticaria")],
  26: [hab(25)], 32: [hab(31)], 38: [hab(37)], 45: [hab(44)], 50: [hab(49)], 57: [hab(56)],
  64: [hab(63)], 65: [hab(63)],
  72: [hab(69), qualquer("Concentração Inabalável ou Feitiço Favorito", hab(70), hab(71))],
  73: [hab(70)],
  78: [hab(76), hab(77)],
  79: [hab(77), bt(4)],
  87: [hab(86)],
  92: [hab(90)],
  93: [hab(89), hab(90)],
  105: [hab(4)],
  // "Especialista em Feitiçaria (graduação de perícia)" é Mestre (decisão 7 do plano).
  109: [mestre("feiticaria"), rota("Erudita", 2)],
  21: [mestre("feiticaria")],
  22: [hab(4)],
  23: [aptidao("expansao_de_dominio_completa")],
  27: [hab(26)], 33: [hab(32)], 39: [hab(38)], 51: [hab(50)],
  58: [hab(57), hab(21)],
  66: [hab(64), mestre("feiticaria")],
  67: [hab(66), mestre("feiticaria")],
  74: [hab(72), hab(73)],
  80: [hab(76), hab(78)],
  81: [hab(79), bt(5)],
  88: [hab(87), hab(86)],
  94: [hab(90), hab(92)],
  95: [hab(92), hab(90)],
  // "Olhar Preciso; dois outros poderes anteriores de Erudita": dois além do Olhar Preciso.
  96: [hab(91), rota("Erudita", 2, [91])],
  107: [hab(101), hab(102)],
  28: [hab(27), mestre("feiticaria")],
  29: [hab(28)],
  34: [hab(33), mestre("feiticaria")],
  35: [hab(34)],
  40: [hab(39), mestre("feiticaria")],
  41: [hab(40)], 42: [hab(40)],
  46: [hab(45), hab(22), mestre("feiticaria")],
  47: [hab(46)],
  52: [hab(51), mestre("feiticaria")],
  53: [hab(52)], 54: [hab(52)],
  59: [hab(58), mestre("feiticaria")],
  60: [hab(59)], 61: [hab(59)],
  68: [hab(67), mestre("feiticaria")],
  75: [hab(74), mestre("feiticaria")],
  82: [hab(81), aptidao("tecnica_maxima"), mestre("feiticaria")],
  97: [qualquer("Manifestação Permanente ou Mestre das Aptidões", hab(94), hab(95)), mestre("feiticaria")],
  98: [hab(96), mestre("feiticaria")],
  108: [hab(59), hab(105)],
  83: [hab(81), hab(82)],
  99: [hab(98)],
  84: [hab(83), hab(82)],
  100: [hab(99)],
};
/* "21º/26º nível efetivo de Conjurador" e o "9º" da Autoridade: o nível REAL de Conjurador,
   que a Alma Livre não substitui (`avaliarAcessoHabilidade`). */
const NIVEL_REAL = new Set([83, 84, 99, 100, 109].map(idCj));

/* ---------- Escolhas ---------- */
const ELEMENTAIS = [
  ["acido", "Ácido"], ["congelante", "Congelante"], ["chocante", "Chocante"],
  ["queimante", "Queimante"], ["sonico", "Sônico"],
];
const RESISTENCIAS = [
  ["fortitude", "Fortitude"], ["reflexos", "Reflexos"], ["astucia", "Astúcia"], ["vontade", "Vontade"],
];
// As perícias da Especialização (CJ093), sem o Ofício, que é vaga e não perícia.
const PERICIAS = [
  ["acrobacia", "Acrobacia"], ["atletismo", "Atletismo"], ["direcao", "Direção"], ["enganacao", "Enganação"],
  ["feiticaria", "Feitiçaria"], ["furtividade", "Furtividade"], ["guerra", "Guerra"], ["historia", "História"],
  ["intimidacao", "Intimidação"], ["intuicao", "Intuição"], ["investigacao", "Investigação"],
  ["medicina", "Medicina"], ["ocultismo", "Ocultismo"], ["percepcao", "Percepção"],
  ["performance", "Performance"], ["persuasao", "Persuasão"], ["prestidigitacao", "Prestidigitação"],
  ["sobrevivencia", "Sobrevivência"], ["tecnologia", "Tecnologia"], ["teologia", "Teologia"],
];

const temHonrado = `tem_${BASE_O_HONRADO}`;
const tem = (n) => `tem_${idCj(n)}`;
const refino = (id, nome) => {
  const original = texto(BASE_FOCO_AMALDICOADO).opcoes.find((o) => o.nome === "Refino");
  return {
    id, nome, descricao: original.descricao,
    /* O Honrado SUBSTITUI os valores ("Os novos valores substituem os antigos"): +2 vira +4,
       uma parcela só, e nunca 2 + 4. As vagas do Honrado são as "novas aquisições". */
    efeitos: [
      { canal: "cdFeitico", expr: `2 + 2 * ${temHonrado}` },
      { canal: "bonusAcerto", alvo: "amaldicoado", expr: `2 + 2 * ${temHonrado}` },
      ...(id === FOCO_REFINO_APTIDAO ? [{ canal: "vagasAptidao", expr: "1" }] : [{ canal: "vagasFeitico", expr: "2" }]),
      { canal: "vagasAptidao", expr: temHonrado, nome: "O Honrado" },
      { canal: "vagasFeitico", expr: `2 * ${temHonrado}`, nome: "O Honrado" },
    ],
  };
};
const ESCOLHAS = {
  [BASE_FOCO_AMALDICOADO]: () => ({
    id: "ecl_foco_amaldicoado",
    label: "Foco Amaldiçoado",
    niveis: [13],
    opcoes: [
      /* "+1 de dano por dado rolado", que O Honrado leva a +2 ("os novos valores substituem os
         antigos"), e na Liberação Máxima o Honrado soma metade do BT em dados (P4). */
      { id: FOCO_DESTRUICAO, nome: "Destruição", descricao: texto(BASE_FOCO_AMALDICOADO).opcoes[0].descricao,
        efeitos: [
          { canal: "danoPorDadoFeiticoEcl", alvo: "dano", expr: `1 + ${temHonrado}` },
          { canal: "dadosFeiticoEcl", alvo: "dano+liberacao", expr: `${temHonrado} * piso(maestria / 2)`, nome: "O Honrado" },
        ] },
      { id: FOCO_ECONOMIA, nome: "Economia", descricao: texto(BASE_FOCO_AMALDICOADO).opcoes[1].descricao,
        // "−1 PE, mínimo 1", −2 com O Honrado (P4). O PE máximo vai ao dobro do BT com O Honrado.
        efeitos: [
          { canal: "pe", expr: `maestria * (1 + ${temHonrado})` },
          { canal: "custoPEFeiticoEcl", alvo: "ativo", expr: `1 + ${temHonrado}` },
        ] },
      refino(FOCO_REFINO_APTIDAO, "Refino (Aptidão)"),
      refino(FOCO_REFINO_FEITICOS, "Refino (Feitiços)"),
    ],
  }),
  /* As dez formas. Os bônus pedem o familiar presente, um interruptor de sessão que é do P5. */
  [idCj(11)]: () => ({
    id: "ecl_familiar_amaldicoado",
    label: "Forma",
    niveis: [2],
    opcoes: texto(idCj(11)).opcoes.map((o) => ({
      id: `${idCj(11)}_${o.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()}`,
      nome: o.nome, descricao: o.descricao,
    })),
  }),
  /* A marca "A Técnica Atende" da Afinidade Elemental é o elemento da Técnica. Os números do
     Domínio e da Soberania Elemental moram aqui porque falam do "elemento escolhido". */
  [idCj(24)]: () => ({
    id: ESCOLHA_NATUREZA[idCj(24)],
    label: "A Técnica Atende",
    niveis: [2],
    opcoes: ELEMENTAIS.map(([tipo, nome]) => ({
      id: `${idCj(24)}_${tipo}`,
      nome,
      descricao: `Sua Técnica é Monoelemental, de dano ${nome}.`,
      efeitos: [
        { canal: "hp", expr: "mod_tecnica", nome: "Afinidade Elemental" },
        { canal: "rdTipo", alvo: tipo, expr: "5", nome: "Afinidade Elemental" },
        // "Substitua o bônus de PV de Afinidade pelo dobro" e "passa ao maior entre 5 e duas vezes o BT".
        { canal: "hp", expr: `mod_tecnica * ${tem(27)}`, nome: "Domínio Elemental" },
        { canal: "rdTipo", alvo: tipo, expr: `${tem(27)} * (max(5, 2 * maestria) - 5)`, nome: "Domínio Elemental" },
        { canal: "resistenciaDano", alvo: tipo, expr: tem(27), nome: "Domínio Elemental" },
        { canal: "imunidadeDano", alvo: tipo, expr: tem(28), nome: "Soberania Elemental" },
      ],
    })),
  }),
  [idCj(30)]: () => ({
    id: ESCOLHA_NATUREZA[idCj(30)],
    label: "A Técnica Atende",
    niveis: [2],
    opcoes: [{
      id: `${idCj(30)}_natureza`, nome: "Técnica de Natureza Psíquica",
      descricao: "Sua Técnica é de natureza psíquica.",
      // A perícia mental e o Feitiço adicional são vagas: quem escolhe é o jogador, com o Mestre.
      efeitos: [{ canal: "vagasPericia", expr: "1" }, { canal: "vagasFeitico", expr: "1" }],
    }],
  }),
  [idCj(36)]: () => ({
    id: ESCOLHA_NATUREZA[idCj(36)],
    label: "A Técnica Atende",
    niveis: [2],
    opcoes: [{
      id: `${idCj(36)}_natureza`, nome: "Técnica de Natureza Corporal",
      descricao: "Sua Técnica é de natureza corporal.",
      efeitos: [
        { canal: "hp", expr: "mod_constituicao", nome: "Afinidade Corporal" },
        { canal: "bonusTR", alvo: "fortitude", expr: "2", nome: "Afinidade Corporal" },
        // A Soberania Corporal troca o bônus de PV pelo dobro do modificador de Constituição.
        { canal: "hp", expr: `mod_constituicao * ${tem(40)}`, nome: "Soberania Corporal" },
      ],
    }],
  }),
  [idCj(48)]: () => ({
    id: ESCOLHA_NATUREZA[idCj(48)],
    label: "A Técnica Atende",
    niveis: [2],
    opcoes: [{
      id: `${idCj(48)}_natureza`, nome: "Técnica com Capacidade Defensiva",
      descricao: "Sua Técnica tem capacidade defensiva.",
      efeitos: [{ canal: "proficienciaPericia", alvo: "percepcao", expr: "1" }, { canal: "vagasFeitico", expr: "1" }],
    }],
  }),
  [idCj(12)]: () => ({
    id: "ecl_energia_focalizada",
    label: "Teste de Resistência",
    niveis: [5],
    opcoes: RESISTENCIAS.map(([id, nome]) => ({
      id: `${idCj(12)}_${id}`, nome, resistenciaId: id,
      descricao: `Você recebe o bônus de Energia Focalizada em ${nome}.`,
      // +1, e a partir de 13 níveis de Conjurador metade do BT de Conjurador, limitado a +3.
      efeitos: [{ canal: "bonusTR", alvo: id, expr: "1 + (nivel_conjurador >= 13) * (min(3, piso(bt_conjurador / 2)) - 1)" }],
    })),
  }),
  [idCj(93)]: () => ({
    id: "ecl_especializacao_pericia",
    label: "Perícia",
    repetivel: true,
    opcoes: PERICIAS.map(([id, nome]) => ({
      id: `${idCj(93)}_${id}`, nome,
      descricao: `Você se torna Mestre em ${nome}.`,
      /* Sem crédito: a perícia já é treinada pela ficha, e subir a Mestre não devolve a vaga do treino. */
      efeitos: [{ canal: "proficienciaPericia", alvo: id, expr: "2", semCredito: true }],
    })),
  }),
};

/* ---------- Passivos (coluna M do plano) ---------- */
const ERUDITAS_ANTERIORES = [89, 90, 92, 93, 94, 95, 96, 97, 98, 99, 100, 109].map(tem).join(" + ");
const EFEITOS = {
  2: [{ canal: "vagasFeitico", expr: "2" }],
  // "Você pode utilizar seu atributo-chave de Técnica no lugar de Presença em Fintar."
  7: [{ canal: "bonusManobra", alvo: "fintar", expr: "max(0, mod_tecnica - mod_presenca)" }],
  8: [{ canal: "iniciativa", expr: "min(3, piso(mod_tecnica / 2))" }],
  18: [{ canal: "rdGeral", expr: "maestria" }],
  // "Seus PV máximos são reduzidos em um quarto, arredondando a redução para baixo."
  22: [{ canal: "hpMult", expr: "-0.25" }],
  43: [{ canal: "defesa", expr: "-2" }],
  55: [{ canal: "proficienciaPericia", alvo: "feiticaria", expr: "1" }, { canal: "pe", expr: "maestria" }],
  34: [{ canal: "atributo", alvo: "presenca", expr: "2" }],
  62: [{ canal: "vagasPericia", expr: "1" }],
  82: [{ canal: "recargaTecnicaMaxima", expr: "-1" }],
  90: [{ canal: "vagasAptidao", expr: "1 + (nivel_conjurador >= 13)" }],
  // +1, e a Faixa T a partir do nível 9 com dois poderes anteriores de Erudita.
  91: [{ canal: "bonusAcerto", alvo: "amaldicoado",
    expr: `1 + (nivel_conjurador >= 9) * ((${ERUDITAS_ANTERIORES}) >= 2) * (min(3, piso(mod_tecnica / 2)) - 1)` }],
  92: [{ canal: "pontosAptidao", expr: "1" }],
  96: [{ canal: "bonusAcerto", alvo: "amaldicoado", expr: "min(4, piso(bt_conjurador / 2))" }],
  98: [{ canal: "bonusAcerto", alvo: "amaldicoado", expr: "2" }],
  99: [{ canal: "bonusAcerto", alvo: "amaldicoado", expr: "2" }],
  100: [{ canal: "bonusAcerto", alvo: "amaldicoado", expr: "2" }],
  // "Sem níveis efetivos, use 1. Não acrescenta níveis de outra classe ao cálculo."
  103: [{ canal: "pe", expr: "max(1, piso(nivel_conjurador / 2))" }],
  109: [{ canal: "cdFeitico", expr: "piso(maestria / 2)" }],
};

/* ---------- A camada no Feitiço (coluna F do plano, P4, 2026-11-29) ----------
   Os sete canais de `eclesiastes/feiticos/classe.js`, lidos POR FEITIÇO. O alvo é a marca do
   Feitiço ("dano+elemento" pede as duas), `feitico_nd` e `feitico_tecnica_maxima` são as
   variáveis do Feitiço, e `grupoNaoAcumula` junta o que o verbete diz que não acumula (vale o
   maior). `NAO_ACUMULA_COM_OUTROS` disputa sozinho contra a soma de todo o resto. O resto soma. */
const NAO_ACUMULA_COM_OUTROS = "comOutros";   // o mesmo de feiticos/classe.js (esta folha não importa)
const metadeBt = "piso(maestria / 2)";
const metadeBtCnj = "piso(bt_conjurador / 2)";
const EFEITOS_F = {
  // "Uma vez por rodada [...] some seu modificador de Técnica ao dano. [...] não se acumula com Conjuração Aprimorada; utilize o maior."
  1: [{ canal: "danoFixoFeiticoEcl", alvo: "dano", expr: "mod_tecnica", grupoNaoAcumula: "arcanoDeBatalha" }],
  4: [{ canal: "cdFeiticoEcl", alvo: "escolhido", expr: "2" }],
  // "Seus Feitiços próprios de Dano recebem dados adicionais iguais à metade do BT", sem custo. O grupo é o da Supremacia
  // Icariana (CJ047), que troca este valor em vez de somar.
  22: [{ canal: "dadosFeiticoEcl", alvo: "dano", expr: metadeBt, grupoNaoAcumula: "fragilidade" }],
  25: [{ canal: "custoPEFeiticoEcl", alvo: "elemento", expr: "1" }],
  26: [{ canal: "danoPorDadoFeiticoEcl", alvo: "dano+elemento", expr: "1" }],
  // "Na Liberação Máxima elemental, o impacto inicial ignora RD redutível igual ao dobro do BT; não acumula com outras fontes de penetração."
  27: [{ canal: "penetracaoFeiticoEcl", alvo: "elemento+liberacao", expr: "2 * maestria", grupoNaoAcumula: "penetracao" }],
  // "Intensificação Elemental passa a conceder +2 de dano por dado, em vez de +1": o +1 que falta.
  29: [{ canal: "danoPorDadoFeiticoEcl", alvo: "dano+elemento", expr: "1" }],
  31: [{ canal: "custoPEFeiticoEcl", alvo: "psiquico", expr: "1" }],
  32: [{ canal: "cdFeiticoEcl", alvo: "psiquico", expr: "1" }],
  // Toda Condição e todo debuff do Feitiço Psíquico (autor, 2026-11-29, "Toda do Feitiço Psíquico").
  35: [{ canal: "distribuicaoFeitico", alvo: "psiquico", destino: "debuff", expr: metadeBtCnj }],
  37: [{ canal: "custoPEFeiticoEcl", alvo: "corporal", expr: "1" }],
  43: [{ canal: "dadosFeiticoEcl", alvo: "dano", expr: "1" }],
  /* AS AUTOMAÇÕES DE DANO (P6, 2026-11-29). As variáveis de mesa vêm de `situacaoDoFeiticoEcl`
     (`feiticos/classe.js`) e valem só com sessão: no criador e na Inscrição nada liga.
     "Enquanto seus PV atuais forem iguais ou inferiores à metade de seus PV máximos originais (antes de Fragilidade
     Sublime) [...] Dano Fixo igual ao BT no impacto inicial. Não acrescenta dano aos pulsos." */
  44: [{ canal: "danoFixoFeiticoEcl", alvo: "dano", expr: "maestria", quando: "feitico_pv_atual <= piso(feitico_pv_original / 2)" }],
  // "gaste sua Ação de Movimento para que o impacto inicial ignore RD redutível igual ao dobro do BT. Não acumula com outras fontes de penetração." O uso é o da Ficha.
  45: [{ canal: "penetracaoFeiticoEcl", alvo: "dano", expr: "2 * maestria", quando: "feitico_ofensiva", grupoNaoAcumula: "penetracao" }],
  /* "Enquanto seus PV atuais forem iguais ou inferiores a um quarto de seus PV máximos vigentes, Fragilidade Sublime
     passa a acrescentar dados iguais ao BT, em vez de metade." No grupo da Fragilidade, o maior substitui. */
  47: [{ canal: "dadosFeiticoEcl", alvo: "dano", expr: "maestria",
    quando: `tem_${idCj(22)} && feitico_pv_atual <= piso(feitico_pv_max / 4)`, grupoNaoAcumula: "fragilidade" }],
  49: [{ canal: "custoPEFeiticoEcl", alvo: "protecao", expr: "1" }],
  53: [{ canal: "distribuicaoFeitico", destino: "protecaoAliado", expr: metadeBtCnj }],
  /* "Feitiços próprios com ND base igual ou superior ao BT custam −2 PE", e a Soberania Energética
     (CJ059) leva ao "maior valor entre 2 e metade do BT". Disputa com a Manipulação Perfeita. */
  56: [{ canal: "custoPEFeiticoEcl", alvo: "ativo", quando: "feitico_nd >= maestria",
    expr: `max(2, tem_${idCj(59)} * ${metadeBt})`, grupoNaoAcumula: "conjuracaoEficiente" }],
  // A manutenção em jogo é da fase 2: aqui ela só aparece no número do Sustentado.
  57: [{ canal: "custoPEFeiticoEcl", alvo: "manutencao", expr: "1" }],
  58: [{ canal: "custoPEFeiticoEcl", alvo: "ritual", expr: metadeBt }],
  60: [{ canal: "custoPEFeiticoEcl", alvo: "liberacao", expr: metadeBt }],
  /* O texto do autor (2026-11-29), sem limite por rodada nem teto: cada dado no máximo rola mais um, que não explode.
     O dado extra é do rolador (`ficha-rolagem.js`), e aqui só se liga. */
  76: [{ canal: "explosaoFeiticoEcl", alvo: "dano", expr: "1" }],
  /* "Uma vez por rodada, ao conjurar um Feitiço próprio de Dano diferente do último [...] metade do BT. [...] Não
     acumula com Destruição Focada." `feitico_ciclagem` é a mesa quem responde (a vez da rodada e o último Feitiço). */
  77: [{ canal: "dadosFeiticoEcl", alvo: "dano", expr: metadeBt, quando: "feitico_ciclagem", grupoNaoAcumula: "ciclagemMaldita" }],
  // "Cada dado adicional efetivamente gerado por Explosão Encadeada também acrescenta +4 de Dano Fixo."
  80: [{ canal: "explosaoFixoFeiticoEcl", alvo: "dano", expr: "4" }],
  // "acrescente metade do BT em dados de dano e ignore RD redutível igual ao modificador de Técnica, até o BT."
  78: [
    { canal: "dadosFeiticoEcl", alvo: "dano+alvoUnico", expr: metadeBt, grupoNaoAcumula: "ciclagemMaldita" },
    { canal: "penetracaoFeiticoEcl", alvo: "dano+alvoUnico", expr: "min(maestria, max(0, mod_tecnica))", grupoNaoAcumula: "penetracao" },
  ],
  // Os pontos só compram dados de dano da Liberação. A Fadiga a mais é do uso (P5).
  81: [{ canal: "distribuicaoFeitico", alvo: "dano+liberacao", destino: "danoDados", expr: metadeBtCnj, grupoNaoAcumula: "liberacaoTranscendente" }],
  // "substituindo os pontos de Liberação Transcendente se ambos forem aplicáveis".
  84: [{ canal: "distribuicaoFeitico", alvo: "dano+liberacao+tecnicaMaxima", destino: "danoDados", expr: "bt_conjurador", grupoNaoAcumula: "liberacaoTranscendente" }],
  94: [{ canal: "distribuicaoFeitico", alvo: "passivo+escolhido", expr: metadeBtCnj }],
  97: [{ canal: "distribuicaoFeitico", alvo: "ativo+escolhido", expr: metadeBtCnj }],
  // "reduza seu custo-base em metade do BT, mínimo 1 PE. Não acumula com outro desconto de custo-base."
  104: [{ canal: "custoPEFeiticoEcl", alvo: "preparacao", quando: "feitico_nd <= maestria", expr: metadeBt, grupoNaoAcumula: NAO_ACUMULA_COM_OUTROS }],
  /* "Escolha o Feitiço de Especialista em Feitiço": o Feitiço é o da escolha do CJ004. A Manipulação
     Perfeita "Substitui Dominância", então com ela a Dominância vale zero. */
  105: [{ canal: "custoPEFeiticoEcl", alvo: `escolhido:${idCj(4)}`, expr: `(1 - tem_${idCj(108)}) * ${metadeBt}`, grupoNaoAcumula: NAO_ACUMULA_COM_OUTROS }],
  // "mesmo se o ND for inferior ao BT [...] não se acumula com Conjuração Eficiente; use a maior redução."
  108: [{ canal: "custoPEFeiticoEcl", alvo: "escolhido", expr: metadeBtCnj, grupoNaoAcumula: "conjuracaoEficiente" }],
};
/* As escolhas que apontam um Feitiço da ficha (`feiticos/classe.js`, `escolhaDeFeiticosEcl`). As
   opções nascem do `creature.feiticosEcl` no derive. */
const ESCOLHA_FEITICO = {
  4: { label: "Feitiço", natureza: "ativo", quantidade: 1 },
  94: { label: "Feitiço Passivo", natureza: "passivo", quantidade: 1 },
  97: { label: "Feitiço Ativo", natureza: "ativo", quantidade: 1 },
  108: { label: "Feitiços", natureza: "ativo", quantidade: "bt_conjurador" },
};
/* As bases. Conjuração Aprimorada: "Feitiços convencionais: ND + BT. Técnica Máxima: ND + (3 × BT) +
   nível efetivo de Conjurador", que é o nível REAL (`nivel_conjurador`), e "Não acumula com Arcano de
   Batalha; utilize o maior". Manifestação Refinada: "1 ponto adicional de distribuição". */
const EFEITOS_BASE = {
  [BASE_CONJURACAO_APRIMORADA]: [{ canal: "danoFixoFeiticoEcl", alvo: "dano",
    expr: "feitico_nd + maestria + feitico_tecnica_maxima * (2 * maestria + nivel_conjurador)", grupoNaoAcumula: "arcanoDeBatalha" }],
  [BASE_MANIFESTACAO_REFINADA]: [{ canal: "distribuicaoFeitico", expr: "1" }],
};

const REPETICAO = {
  [idCj(2)]: { maxVezes: "livre" },
  // "Pode adquirir este poder repetidamente até o BT."
  [idCj(92)]: { maxVezesExpr: "maestria" },
};

const USOS_LONGOS = { 5: "1", 61: "1", 72: "piso(maestria / 2)", 84: "1", 102: "1", 106: "1" };

function montar(t) {
  const n = t.id.startsWith(`${ID_CONJURADOR_ECL}cj`) ? Number(t.id.slice(-3)) : null;
  const escolha = ESCOLHAS[t.id]?.();
  const juntos = n != null ? [...(EFEITOS[n] ?? []), ...(EFEITOS_F[n] ?? [])] : EFEITOS_BASE[t.id] ?? [];
  const efeitos = juntos.length ? juntos : null;
  const escolhaFeiticoEcl = n != null ? ESCOLHA_FEITICO[n] : null;
  return {
    id: t.id,
    nome: t.nome,
    especializacaoId: "conjurador",
    edicao: EDICAO_CONJURADOR_ECL,
    tipo: t.tipo,
    nivel: t.nivel,
    ...(t.nivelMin ? { nivelMin: t.nivelMin } : {}),
    ...(t.rota ? { rota: t.rota } : {}),
    ...(t.tipo === "base" ? { automatica: true } : {}),
    ...(SEM_MARCA.has(t.id) ? {} : { amaldicoada: true }),
    ...(NIVEL_REAL.has(t.id) ? { nivelReal: true } : {}),
    ...(REPETICAO[t.id] ?? {}),
    ...(USOS_LONGOS[n] ? { usos: { recarga: "longo", expr: USOS_LONGOS[n] } } : {}),
    descricao: t.descricao,
    requisitos: n != null ? REQUISITOS[n] ?? [] : [],
    ...(escolha ? { escolha } : {}),
    ...(escolhaFeiticoEcl ? { escolhaFeiticoEcl } : {}),
    ...(efeitos ? { efeitos } : {}),
  };
}

export const CONJURADOR_ECLESIASTES = TEXTOS.map(montar);

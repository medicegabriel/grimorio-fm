import guerra from "../../../addons/guerra-de-feiticeiros.json" with { type: "json" };
import equipamentos from "../../../addons/criacao-de-equipamentos.json" with { type: "json" };
import { aceitaFichaEclesiastes } from "./regras";

const regrasDoJogador = guerra.porSistema.player;
const TALENTOS_INICIAIS_PADRAO = 0;
const ajustesDaEdicao = {
  progressaoEpica: { rotulo: "Calamidade" },
  talentosIniciais: { padrao: TALENTOS_INICIAIS_PADRAO },
};
export const ID_TREINO_TR_ECLESIASTES = `${guerra.id}:tr`;
const ATAQUE_EXTRA = "tal_ataque_extra_ecl";
export const ID_TALENTO_ATAQUE_EXTRA_ECL = `${guerra.id}:${ATAQUE_EXTRA}`;
export const CUSTO_ATAQUE_EXTRA_ECL = 3;
export const ID_TALENTO_SURTO_ECL = `${guerra.id}:tal_surto_acao_ecl`;
export const CHAVE_SURTO_ECL = `tal:${ID_TALENTO_SURTO_ECL}`;
export const CHAVE_FIO_DO_VAZIO = "acaoAddon:ciel-lucielus:maxima";

const TALENTO_SURTO = {
  id: "tal_surto_acao_ecl",
  nome: "Surto de Ação",
  grupo: "geral",
  descricao: "Uma vez por rodada, você pode gastar 12 PE para realizar uma Ação Comum adicional. Você possui uma quantidade de usos igual à metade do seu Bônus de Treinamento, arredondada para baixo, e recupera os usos após um Descanso Longo.",
};

const TALENTO_ATAQUE_EXTRA = {
  id: ATAQUE_EXTRA,
  nome: "Ataque Extra",
  grupo: "geral",
  descricao: "Após realizar a ação Atacar, você pode gastar 3 PE para realizar um ataque adicional, uma vez por ação Atacar.",
  requisitos: [{ tipo: "nd", valor: 5 }],
};

/* O Feitiço Rápido vira Talento só no Eclesiastes (decisão 7 do plano do Suporte,
   2026-11-28), com o texto aprovado e custo fixo de 10 PE. É o requisito da Punição
   Amaldiçoada (`TALENTO_FEITICO_RAPIDO_ECL` em suporte/catalogo.js, com o prefixo do
   pacote). A opção da Mudança de Fundamento some nas fichas da edição
   (`vetaOpcaoEclesiastes`). */
export const TALENTO_FEITICO_RAPIDO = {
  id: "tal_feitico_rapido",
  nome: "Feitiço Rápido",
  grupo: "geral",
  descricao:
    "Uma vez por rodada, quando for utilizar um Feitiço cuja conjuração seja uma Ação Completa ou Comum, " +
    "você pode gastar 10 PE para reduzir seu custo em ação em um (Completa para Comum ou Comum para Bônus).",
  requisitos: [{ tipo: "nd", valor: 5 }],
};

/* O Sentidos Aguçados do Conjurador do Eclesiastes é Talento separado (seção 4 do rework, decisão 17
   do plano, 2026-11-29), só da edição, como o Feitiço Rápido. Texto VERBATIM. O +2 em Percepção chega
   também à Atenção, que parte da Percepção. O uso (2 PE e Reação no ar) é do P5. */
export const TALENTO_SENTIDOS_AGUCADOS = {
  id: "tal_sentidos_agucados",
  nome: "Sentidos Aguçados",
  grupo: "geral",
  descricao:
    "Receba +2 em testes de Percepção e em Atenção, se esta for uma estatística vigente. Uma vez por rodada, " +
    "quando estiver no ar, gaste 2 PE e sua Reação para permanecer estável até o início de seu próximo turno, " +
    "sem cair durante esse período. Não concede deslocamento de voo, não permite deslocamento horizontal no ar " +
    "sem outro meio e não evita outros efeitos de queda já resolvidos. A interação com movimentação aérea deve " +
    "ser conferida no livro de regras.",
  requisitos: [
    { tipo: "pericia", pericia: "percepcao", nivel: "mestre" },
    { tipo: "energiaAmaldicoada" },
  ],
  efeitos: [{ canal: "bonusPericia", alvo: "percepcao", expr: "2" }],
};

// Mantém os IDs do addon original para aproveitar as escolhas de fichas antigas.
export const GUERRA_NATIVA = {
  ...guerra,
  ajustes: guerra.ajustes.map((ajuste) => ({ ...ajuste, ...ajustesDaEdicao[ajuste.id] })),
  acrescenta: {
    ...guerra.acrescenta,
    talentos: [...guerra.acrescenta.talentos, TALENTO_FEITICO_RAPIDO, TALENTO_SENTIDOS_AGUCADOS, TALENTO_ATAQUE_EXTRA, TALENTO_SURTO],
    treinamentos: guerra.acrescenta.treinamentos.map((treino) => treino.id === "tr" ? {
      ...treino,
      etapas: treino.etapas.map((etapa) => etapa.n === 4 ? { ...etapa, beneficio: treino.completo.beneficio } : etapa),
      completo: {
        beneficio: "Alcançando o ápice do seu conhecimento sobre esse Teste de Resistência, você quebra os limites do imaginável no uso dele. Você recebe metade do seu bônus de treinamento ao realizar o Teste de Resistência escolhido.",
        efeitos: [{ canal: "bonusTR", alvo: "instancia", expr: "piso(bt / 2)" }],
      },
    } : treino),
  },
  absorve: guerra.absorve.filter((id) => id !== equipamentos.id),
  permite: guerra.permite.filter((id) => !equipamentos.permite.includes(id)),
  libera: guerra.libera.filter((id) => !equipamentos.libera.includes(id)),
  incompativeis: guerra.incompativeis.filter((id) => !equipamentos.incompativeis.includes(id)),
  migra: {
    ...guerra.migra,
    talentosIniciais: {
      ...guerra.migra.talentosIniciais,
      senao: TALENTOS_INICIAIS_PADRAO,
    },
  },
  porSistema: {
    ...guerra.porSistema,
    player: {
      ...regrasDoJogador,
      substitui: {
        ...regrasDoJogador.substitui,
        treinosEspeciais: regrasDoJogador.substitui.treinosEspeciais.map((treino) => treino.id === "tes_habilidade"
          ? { ...treino, descricao: treino.descricao.replace("12 + metade do seu nível", "12") }
          : treino),
      },
    },
  },
};

export const guerraNativaNaFicha = (ficha, id) =>
  id === GUERRA_NATIVA.id && aceitaFichaEclesiastes(ficha);

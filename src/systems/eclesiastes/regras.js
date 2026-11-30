import { AFTY_RESISTENCIAS } from "../afty/afty-schema";
import { AFTY_PERICIAS, PERICIA_GUERRA } from "../afty/afty-pericias-catalogo";

export const ECLESIASTES = {
  id: "eclesiastes",
  label: "Eclesiastes",
};

export const ehFichaEclesiastes = (ficha) => ficha?.edicaoDeRegras === ECLESIASTES.id;

export const vetaTREclesiastes = (ficha, id) =>
  ehFichaEclesiastes(ficha) && id === "astucia";

/**
 * Uma Habilidade de Especialização vale nesta ficha? É o predicado ÚNICO do filtro de
 * edição, nos dois sentidos (P1 do Suporte do Eclesiastes, 2026-11-28):
 *   • a entrada que declara `edicao` só vale na ficha daquela edição (os `sup_ecl_*`
 *     só no Eclesiastes);
 *   • a ficha do Eclesiastes não vê o Suporte do livro, que o catálogo do rework
 *     substitui. A entrada de Addon fica de fora da troca: ela é conteúdo da mesa, e
 *     não o Suporte antigo.
 * Sem ficha na mão, vale a resposta das fichas de fora da edição.
 *
 * O Conjurador do livro sai também (P1 do Conjurador do Eclesiastes, 2026-11-29), com o
 * Domínio dos Fundamentos e as Mudanças de Fundamento. O catálogo novo é o `ecl_cnj_*`.
 */
const TROCADAS_NO_ECLESIASTES = Object.freeze(["suporte", "conjurador"]);
export function habilidadeValeNaFicha(h, ficha) {
  if (!h) return false;
  const ecl = ehFichaEclesiastes(ficha);
  if (h.edicao) return ecl && h.edicao === ECLESIASTES.id;
  if (ecl && TROCADAS_NO_ECLESIASTES.includes(h.especializacaoId) && !h.addonId) return false;
  return true;
}

/** O Talento Adepto de Feitiçaria oferece as Mudanças de Fundamento do Conjurador do livro, que
    saíram do Eclesiastes, e sai junto (autor, 2026-11-29, "Esconder o Adepto"). */
const TALENTOS_FORA_DO_ECLESIASTES = Object.freeze(["tal_adepto_de_feiticaria"]);
export const talentoValeNaFicha = (t, ficha) =>
  !!t && !(ehFichaEclesiastes(ficha) && TALENTOS_FORA_DO_ECLESIASTES.includes(t.id));

/** A opção Feitiço Rápido da Mudança de Fundamento some no Eclesiastes, onde o
    Feitiço Rápido virou Talento (decisão 7 do plano). */
export const vetaOpcaoEclesiastes = (ficha, opcaoId) =>
  ehFichaEclesiastes(ficha) && opcaoId === "cnj_fundamento_feitico_rapido";

/** Os canais e a variável do Motor que o Suporte do Eclesiastes pediu (P7) só aparecem nos seletores das fichas
    da edição (autor, 2026-11-28, "Restringir ao Eclesiastes"). É só a tela: a linha já gravada numa ficha de fora
    continua calculando. Aceita a ficha ou o `derived.eclesiastes` já resolvido. */
export const CANAIS_SO_ECLESIASTES = Object.freeze([
  "bonusAliadoPericia", "bonusAliadoDano", "bonusAliadoDefesa", "curaFeiticoPorDado", "ignoraPrimeiroDano", "acoesComuns",
  // A camada de classe do Feitiço por pontos (P4 do Conjurador, 2026-11-29), `eclesiastes/feiticos/classe.js`.
  "distribuicaoFeitico", "custoPEFeiticoEcl", "danoFixoFeiticoEcl", "dadosFeiticoEcl", "danoPorDadoFeiticoEcl",
  "penetracaoFeiticoEcl", "cdFeiticoEcl", "explosaoFeiticoEcl", "explosaoFixoFeiticoEcl",
]);
export const VARIAVEIS_SO_ECLESIASTES = Object.freeze(["uniforme_revestimento"]);
const daEdicao = (fichaOuEcl) => (typeof fichaOuEcl === "boolean" ? fichaOuEcl : ehFichaEclesiastes(fichaOuEcl));
export const canalValeNaFicha = (id, fichaOuEcl) => daEdicao(fichaOuEcl) || !CANAIS_SO_ECLESIASTES.includes(id);
/** Os grupos de canais do seletor sem os do Eclesiastes, fora da edição. `manter` segura o canal que a linha já usa. */
export function canaisDaFicha(grupos, fichaOuEcl, manter = null) {
  if (daEdicao(fichaOuEcl)) return grupos;
  return grupos
    .map((g) => ({ ...g, itens: g.itens.filter((c) => c.id === manter || !CANAIS_SO_ECLESIASTES.includes(c.id)) }))
    .filter((g) => g.itens.length > 0);
}
export const variaveisEscondidas = (fichaOuEcl) => (daEdicao(fichaOuEcl) ? [] : VARIAVEIS_SO_ECLESIASTES);

const RESISTENCIAS_ECLESIASTES = AFTY_RESISTENCIAS.filter((r) =>
  !vetaTREclesiastes({ edicaoDeRegras: ECLESIASTES.id }, r.value));

export const resistenciasDaFicha = (ficha) =>
  ehFichaEclesiastes(ficha) ? RESISTENCIAS_ECLESIASTES : AFTY_RESISTENCIAS;

// A Guerra entra na posição alfabética, antes de História, como na tabela do livro.
const PERICIAS_ECLESIASTES = Object.freeze(
  AFTY_PERICIAS.flatMap((p) => (p.id === "historia" ? [PERICIA_GUERRA, p] : [p])),
);

/** As perícias de catálogo desta ficha. As personalizadas e os Ofícios repetidos
    entram por cima, em `catalogoPericiasDaFicha` (afty-pericias.js). */
export const periciasDaFicha = (ficha) =>
  ehFichaEclesiastes(ficha) ? PERICIAS_ECLESIASTES : AFTY_PERICIAS;

export const DANO_CRIATURA_POR_PATAMAR = {
  comum: { nd: 1, escala: 1, escalaCL: 0, dado: "d6" },
  desafio: { nd: 2, escala: 1, escalaCL: 1, dado: "d8" },
  calamidade: { nd: 3, escala: 2, escalaCL: 2, dado: "d10" },
  beyond: { nd: 3, escala: 3, escalaCL: 3, dado: "d12" },
};

const ESPECIALIZACOES_DA_ORIGEM_RESTRINGIDO = Object.freeze(["lutador", "combatente", "conjurador", "suporte"]);

export const vetaEspecializacaoEclesiastes = (ficha, id) =>
  ehFichaEclesiastes(ficha) && (id === "controlador" || id === "restringido");

export const especializacoesDaOrigemEclesiastes = (ficha, origemId) =>
  ehFichaEclesiastes(ficha) && origemId === "restringido" ? ESPECIALIZACOES_DA_ORIGEM_RESTRINGIDO : null;

export function aceitaFichaEclesiastes(ficha) {
  return ehFichaEclesiastes(ficha)
    && ficha.mesa == null
    && (ficha.rulesVersion === "player" || ficha.rulesVersion === "afty");
}

export function prepararFichaEclesiastes(ficha) {
  return { ...ficha, edicaoDeRegras: ECLESIASTES.id };
}

/**
 * Ponto de entrada do livro de Eclesiastes. O motor compartilhado lê a
 * edição da ficha ao aplicar as diferenças de cálculo.
 */
export function derivarEclesiastes(ficha, opcoes, derivarBase) {
  return derivarBase(ficha, opcoes);
}

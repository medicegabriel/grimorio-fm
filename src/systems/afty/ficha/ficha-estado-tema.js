/**
 * ============================================================
 * O ESTADO DA FICHA PARA O TEMA (2026-11-26)
 * ============================================================
 * O tema da Ficha G2 é só CSS, e CSS não lê a sessão. Este módulo traduz o que a ficha está vivendo em ganchos que o CSS
 * enxerga na raiz, para um tema mudar cor, pôr vinheta ou gif quando a Vida cai, quando a Transformação liga ou quando a
 * ficha está morrendo, sem uma linha de JavaScript (autor, 2026-11-26).
 *
 * Duas formas de gancho, e as duas moram na raiz (`#afty-ficha`):
 *   • ATRIBUTOS `data-afty-*`, para trocar de regra: `[data-afty-nivel-pv="critico"]`, `[data-afty-transformacao="ligada"]`,
 *     `[data-afty-condicoes~="sangramento"]`. Ausente quer dizer o estado de repouso (vivo, sem condição, fora de combate).
 *   • VARIÁVEIS `--afty-pv-fracao`, `--afty-pe-fracao` e `--afty-alma-fracao`, de 0 a 1, para a cor andar junto com o
 *     número (`opacity: calc(1 - var(--afty-pv-fracao))`). O tema só lê: escrever nelas não muda a ficha.
 *
 * ⚠ PURO E SEM IMPORT. Quem junta a sessão e o derive é a Ficha (`AftyFichaG2.jsx`), e este módulo só decide nomes e
 * valores, que é o que o assert (`t-tema-estado.mjs`) confere.
 * ============================================================
 */

/* O prefixo do interruptor por Feitiço. É o `estadoLigadoDoFeitico` de `afty-combate-conjurador.js`, que este módulo não
   importa por ser pesado (ele puxa o motor). O assert confere que os dois batem. */
const LIGADO = "feiticoLigado_";
const VAGA_DE_SUSTENTACAO = /^sustentacaoFeitico\d+$/;

/** O Feitiço é uma Transformação (Especial de subtipo próprio, o mesmo teste do `feiticoServeAoVinculo`). */
export const ehTransformacao = (f) => !!f && f.tipo === "especial" && f.especialSubtipo === "transformacao";

/**
 * Alguma Transformação da ficha está ligada no interruptor GRAVADO?
 *
 * ⚠ LÊ O GRAVADO, E NÃO O QUE O MOTOR APLICA (autor, 2026-11-26). O motor zera todo estado de bancada fora de combate, mas o
 * interruptor continua gravado na sessão, e a face do tema segue o gravado: ligou a Transformação, a ficha fica transformada
 * até desligar, com ou sem combate. Vale o interruptor por Feitiço (Duradoura e Cena) e a vaga de Sustentação (a
 * Transformação Sustentada ocupa `sustentacaoFeitico<n>` com o id dela). Um id que a ficha não tem mais não conta.
 */
export function transformacaoLigada(feiticos, combate) {
  const c = combate && typeof combate === "object" ? combate : {};
  const ids = new Set((Array.isArray(feiticos) ? feiticos : []).filter(ehTransformacao).map((f) => f.id).filter(Boolean));
  if (!ids.size) return false;
  for (const id of ids) if (c[`${LIGADO}${id}`]) return true;
  return Object.keys(c).some((k) => VAGA_DE_SUSTENTACAO.test(k) && ids.has(c[k]));
}

/**
 * O nível da barra de um recurso, como a Ficha sempre pintou: âmbar abaixo da metade e vermelho abaixo de um quarto. É o
 * `data-afty-nivel` de cada `.afty-vital` (`efeitos/pecas.jsx`).
 */
export function nivelDoMedidor(atual, max) {
  const pct = max > 0 ? (atual / max) * 100 : 100;
  return pct <= 25 ? "critico" : pct <= 50 ? "baixo" : "normal";
}

/**
 * A faixa de um recurso para a raiz: o nível da barra mais as duas pontas, `cheio` e `zerado`, que a barra não distingue e
 * que um tema quer (o brilho de quem está inteiro, o apagão de quem caiu). Sem máximo é `normal`.
 */
export function faixaDoRecurso(atual, max) {
  if (!(max > 0)) return "normal";
  const a = Number(atual) || 0;
  if (a <= 0) return "zerado";
  if (a >= max) return "cheio";
  return nivelDoMedidor(a, max);
}

/** O recurso de 0 a 1, com três casas, para a variável CSS. Sem máximo vale 1. */
export function fracaoDoRecurso(atual, max) {
  if (!(max > 0)) return "1";
  const f = Math.min(1, Math.max(0, (Number(atual) || 0) / max));
  return String(Math.round(f * 1000) / 1000);
}

/** Minúsculas, sem acento e com hífen no lugar do espaço, a mesma forma do `data-afty-proprio`. */
export const slugDeTema = (texto) => String(texto ?? "")
  .normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * Os ganchos da raiz. Recebe números já prontos (a Ficha lê a sessão e o derive), e devolve `{ atributos, estilo }`:
 * os `data-afty-*` presentes e as três variáveis. O que está em repouso não entra, para o seletor de presença
 * (`[data-afty-combate]`) bastar.
 *
 *   pv, pe, alma    { atual, max, temp? }. `pe` nulo quando a ficha não tem a barra (o Bloodfeast troca a Energia)
 *   estadoAlma      a chave do Estado da Alma (`estavel`, `danificado`, `instavel`, `critico`, `destruido`)
 *   estadoVital     `vivo`, `morrendo`, `estabilizado` ou `morto` (`sessao.vital.estado`)
 *   combate         "Em Combate" ligado
 *   transformada    `transformacaoLigada(...)`
 *   condicoes       os nomes das Condições ativas
 *   dominio         a fase da Expansão de Domínio no ar, ou nulo
 *   exaustao        o Nível de Exaustão
 */
export function estadoParaTema({
  pv, pe = null, alma, estadoAlma = "estavel", estadoVital = "vivo", combate = false, transformada = false,
  condicoes = [], dominio = null, exaustao = 0,
} = {}) {
  const atributos = {};
  const estilo = {};
  if (pv) {
    atributos["data-afty-nivel-pv"] = faixaDoRecurso(pv.atual, pv.max);
    estilo["--afty-pv-fracao"] = fracaoDoRecurso(pv.atual, pv.max);
    if ((Number(pv.temp) || 0) > 0) atributos["data-afty-pv-temporario"] = "sim";
  }
  if (pe) {
    atributos["data-afty-nivel-pe"] = faixaDoRecurso(pe.atual, pe.max);
    estilo["--afty-pe-fracao"] = fracaoDoRecurso(pe.atual, pe.max);
  }
  if (alma) {
    atributos["data-afty-nivel-alma"] = faixaDoRecurso(alma.atual, alma.max);
    estilo["--afty-alma-fracao"] = fracaoDoRecurso(alma.atual, alma.max);
  }
  if (estadoAlma && estadoAlma !== "estavel") atributos["data-afty-estado-alma"] = String(estadoAlma);
  if (estadoVital && estadoVital !== "vivo") atributos["data-afty-estado-vital"] = String(estadoVital);
  if (combate) atributos["data-afty-combate"] = "sim";
  if (transformada) atributos["data-afty-transformacao"] = "ligada";
  const nomes = [...new Set((Array.isArray(condicoes) ? condicoes : []).map(slugDeTema).filter(Boolean))].sort();
  if (nomes.length) atributos["data-afty-condicoes"] = nomes.join(" ");
  if (dominio) atributos["data-afty-dominio"] = String(dominio);
  const nivelExaustao = Math.max(0, Math.trunc(Number(exaustao) || 0));
  if (nivelExaustao > 0) atributos["data-afty-exaustao"] = String(nivelExaustao);
  return { atributos, estilo };
}

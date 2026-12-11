/**
 * A COLA DOS FEITIÇOS DE ECLESIASTES COM O DERIVE (2026-11-23)
 *
 * O `afty-derive.js` chama estas funções só quando `ehFichaEclesiastes(creature)`,
 * no mesmo padrão das outras diferenças da edição (checagem direta no derive).
 * Tudo que vem do motor compartilhado (BT, ND, CD, categorias de dano, Aptidões)
 * chega por parâmetro: este arquivo não importa o `afty-derive.js` nem nada do
 * ciclo do equipamentos.
 */
import { calcularFeiticoEcl } from "./orcamento";
import { feiticosEclDaFicha } from "./modelo";
import { linhasDoMotorEcl, estadosDosPassivosEcl } from "./motor";
import { linhaDoFeiticoEcl, comLinhaSemMesaEcl } from "./resumo";
import { ehCanalFeiticoEcl, escolhaDeFeiticosEcl } from "./classe";

export { escolhaDeFeiticosEcl };

/**
 * O descarte dos Feitiços antigos numa ficha de Eclesiastes. Roda DEPOIS de
 * `marcarTecnicasMarciais`, porque numa ficha sem energia ou Restringido o item
 * sem marca vira Técnica lá dentro. Fica no array: Técnica Marcial, Feitiço
 * recebido de fora (buff de aliado, `ficha-recebidos.js`) e a passiva de Olhos
 * de Agulha. O resto é o Feitiço por Nível que a pessoa criou, e sai.
 */
export function feiticosAntigosVigentesEcl(feiticos, { ehTecnicaMarcial, ehOlhosDeAgulha }) {
  if (!Array.isArray(feiticos)) return feiticos;
  const ficam = feiticos.filter((f) => ehTecnicaMarcial(f)
    || f?.variacaoDe === "recebido-externo" || String(f?.id ?? "").startsWith("rec_")
    || !!ehOlhosDeAgulha(f));
  return ficam.length === feiticos.length ? feiticos : ficam;
}

/* As variáveis que só a mesa responde. Sem linha que as leia, a mesa não muda Feitiço nenhum. */
const LE_A_MESA = /\bfeitico_(?:ciclagem|ofensiva|pv_atual|pv_max|pv_original)\b/;

/**
 * Cada Feitiço calculado, na ordem da ficha. Com a mesa (`ctx.classe.mesa`, P6) e algum efeito
 * que a leia, cada um leva também o `semMesa`, o mesmo Feitiço sem os bônus de uma conjuração,
 * que a Inscrição congela.
 */
export function calcularFeiticosEcl(creature, ctx, temporarios = []) {
  const leMesa = !!ctx.classe?.mesa && !!ctx.classe.linhas?.some((l) => LE_A_MESA.test(`${l.quando ?? ""} ${l.expr ?? ""}`));
  const semMesa = leMesa ? { ...ctx, classe: { ...ctx.classe, mesa: null } } : null;
  const calcular = (f) => ({ f, calc: calcularFeiticoEcl(f, ctx), ...(semMesa ? { semMesa: calcularFeiticoEcl(f, semMesa) } : {}) });
  return [...feiticosEclDaFicha(creature).map(calcular), ...temporarios.map((f) => ({ ...calcular(f), temporario: true }))];
}

/** Aquisições gastas: um por Feitiço, mais os aprimoramentos de Passivo. A Técnica Máxima vem da Aptidão. */
export function aquisicoesEcl(calculados) {
  return calculados.reduce((s, { calc, temporario }) => {
    if (temporario) return s;
    const f = calc.feitico;
    if (f.natureza === "ativo" && f.tecnicaMaxima) return s;
    return s + 1 + (f.natureza === "passivo" ? f.passivo.aprimoramentos : 0);
  }, 0);
}

export { linhasDoMotorEcl, estadosDosPassivosEcl };

/** As linhas de resumo para `derived.feiticos.lista`. */
export function linhasDeResumoEcl(calculados, { cd = null, partesCd = null, trLabel = (id) => id, tipoDanoLabel = (id) => id } = {}) {
  const linhaDe = (calc) => {
    const comRotulos = calc.dano ? { ...calc, dano: { ...calc.dano, trLabel: trLabel(calc.dano.tr), tipoLabel: tipoDanoLabel(calc.dano.tipo) } } : calc;
    return linhaDoFeiticoEcl(comRotulos, { cd, partesCd });
  };
  return calculados.map(({ calc, semMesa }) => (semMesa ? comLinhaSemMesaEcl(linhaDe(calc), linhaDe(semMesa)) : linhaDe(calc)));
}

/**
 * O `ctx.classe` do extrato (P4 do Conjurador, 2026-11-29). `efeitos` são as linhas
 * cruas do Motor (o derive filtra pelos canais de `CANAIS_FEITICO_ECL`), `avaliar(linha,
 * vars)` devolve o valor dela com as variáveis do Feitiço, `escolhas` é o mapa das
 * escolhas aninhadas e `elemento` o tipo de dano da Afinidade Elemental. `mesa` (P6) é o
 * estado de sessão das automações de dano (`situacaoDoFeiticoEcl`), nulo sem sessão.
 */
export function classeDosFeiticosEcl({ efeitos = [], avaliar, escolhas = {}, elemento = null, btConjurador = 2, nivelConjurador = 0, modTecnica = 0, mesa = null } = {}) {
  return {
    linhas: efeitos.filter((e) => ehCanalFeiticoEcl(e?.canal)),
    avaliar, escolhas, elemento, btConjurador, nivelConjurador, modTecnica, mesa,
  };
}

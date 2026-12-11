import { tetoDoEfeitoEcl, valorDoEfeitoEcl } from "./orcamento";
import {
  AUX_POR_ID_ECL, LIBERACAO_BT_MIN, LIBERACAO_PONTOS_FIXOS, peExtraLiberacaoEcl, REQUISITOS_ECL,
} from "./tabelas";

const inteiroPositivo = (valor) => Math.max(0, Math.trunc(Number(valor) || 0));

function comprar(efeito, pontos, teto) {
  return Math.min(teto, Math.floor(pontos / AUX_POR_ID_ECL[efeito].custo));
}

/** As compras seguem a tabela do Auxiliar e usam o ND e o BT atuais. */
export function calcularAdaptacaoMecanicaEcl({ nd = 0, bt = 0 } = {}, narrativas, em = Date.now()) {
  nd = inteiroPositivo(nd);
  bt = inteiroPositivo(bt);
  narrativas = inteiroPositivo(narrativas);
  const requisito = REQUISITOS_ECL[Math.min(narrativas, REQUISITOS_ECL.length - 1)];
  const passiva = narrativas === 0;
  const impossivel = requisito.value === "impossivel";
  const acao = passiva ? "passiva" : impossivel ? "completa" : "bonus";
  const pontosBase = nd + 2 * bt;
  const pontos = pontosBase + requisito.pontos;
  const tetoAcerto = tetoDoEfeitoEcl("acerto", bt);
  const tetoRd = tetoDoEfeitoEcl("negacaoRd", bt);
  let acerto = comprar("acerto", pontos, tetoAcerto);
  let rd = passiva ? 0 : comprar("negacaoRd", pontos - acerto * AUX_POR_ID_ECL.acerto.custo, tetoRd);
  const melhorias = impossivel ? ["Ação Completa"] : [];

  if (impossivel && bt >= LIBERACAO_BT_MIN) {
    const pontosLiberacao = peExtraLiberacaoEcl(nd) + LIBERACAO_PONTOS_FIXOS;
    // Nas compras da Liberação, prioriza Negação de RD e usa a sobra em Acerto.
    // Quando a compra já atingiria o teto no base, a roda reserva parte para a camada liberada.
    const baseRd = Math.min(rd, comprar("negacaoRd", REQUISITOS_ECL[1].pontos, tetoRd));
    const extraRd = comprar("negacaoRd", pontosLiberacao, tetoRd - baseRd);
    const sobra = pontosLiberacao - extraRd * AUX_POR_ID_ECL.negacaoRd.custo;
    const baseAcerto = Math.min(acerto, comprar("acerto", nd, tetoAcerto));
    const extraAcerto = comprar("acerto", sobra, tetoAcerto - baseAcerto);
    if (extraRd || extraAcerto) melhorias.push("Liberação Máxima");
    rd = Math.max(rd, baseRd + extraRd);
    acerto = Math.max(acerto, baseAcerto + extraAcerto);
  }

  return {
    em, narrativas, acao, melhorias, nd, pontosBase, pontos,
    modo: passiva ? "passiva" : "ativa",
    requisito: requisito.value,
    requisitoNome: requisito.label,
    bonusAcerto: valorDoEfeitoEcl("acerto", acerto),
    ignoraRD: valorDoEfeitoEcl("negacaoRd", rd),
  };
}

import { CUSTO_ATAQUE_EXTRA_ECL, ID_TALENTO_ATAQUE_EXTRA_ECL } from "./pacotes-nativos";
import { combateCombatente } from "./combatente/combate";
import { ID_LUTADOR_ECL } from "./lutador/catalogo";
import { aprimoramentoFuriaAtivo, lerCombateLutador } from "./lutador/combate";
import { gastaAcao } from "../afty/ficha/ficha-acoes";
import { saldoParaUso } from "../afty/ficha/ficha-modo-mesa";
import { emCombateNaSessao, fontesPeElegiveis, gastaPe, peTempTotal } from "../afty/ficha/ficha-sessao";

export const CUSTO_GOLPE_RELAMPAGO_ECL = 3;
export const CUSTO_REVIDE_ECL = 2;

export const ataqueCorpoACorpoEcl = (linha) => linha?.id === "basico" || linha?.escoposDano?.includes("atq:corpo");

export function executaRevideEcl(sessao, derived, linha, confirmouGatilho) {
  const estado = lerCombateLutador(sessao);
  const id = ID_LUTADOR_ECL + "revide";
  if (!confirmouGatilho || !ataqueCorpoACorpoEcl(linha) || !emCombateNaSessao(sessao) || !derived.eclesiastes
    || !aprimoramentoFuriaAtivo(estado, "revide") || estado.revideRodada === sessao.rodada
    || !derived.habilidades?.efetivas?.includes(id) || derived.habilidades.inacessiveis?.includes(id)) return sessao;
  if (saldoParaUso(sessao, sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) })) < CUSTO_REVIDE_ECL) return sessao;
  const reacao = gastaAcao(sessao, derived, "reacao", { id });
  if (reacao.erro) return sessao;
  return { ...gastaPe(reacao.sessao, CUSTO_REVIDE_ECL), lutadorEcl: { ...estado, revideRodada: sessao.rodada, manteveFuria: true } };
}

export function podeAtaqueExtraEcl(derived) {
  const talentos = derived?.talentos;
  return Boolean(derived?.eclesiastes && talentos?.escolhidas?.includes(ID_TALENTO_ATAQUE_EXTRA_ECL)
    && !talentos.inacessiveis?.includes(ID_TALENTO_ATAQUE_EXTRA_ECL));
}

export function temGolpeRelampagoEcl(derived) {
  const id = ID_LUTADOR_ECL + "briga";
  return Boolean(derived?.eclesiastes && derived.habilidades?.efetivas?.includes(id)
    && !derived.habilidades.inacessiveis?.includes(id));
}

export function executaAtaqueEcl(sessao, derived, linha, tipo = "atacar") {
  if (!linha || !emCombateNaSessao(sessao) || !derived.eclesiastes) return sessao;
  const estado = combateCombatente(sessao);
  const precedente = estado.acaoAtacar;
  const desarmado = linha.id === "basico";
  if (tipo === "atacar") {
    const acao = gastaAcao(sessao, derived, "comum");
    if (acao.erro) return sessao;
    return { ...acao.sessao, combatenteEcl: { ...estado, atacou: true, acaoAtacar: { desarmado } } };
  }
  if (!precedente || precedente[tipo]) return sessao;
  if (tipo === "extra" ? !podeAtaqueExtraEcl(derived)
    : tipo !== "relampago" || !temGolpeRelampagoEcl(derived) || !precedente.desarmado || !desarmado) return sessao;
  const custo = tipo === "extra" ? CUSTO_ATAQUE_EXTRA_ECL : CUSTO_GOLPE_RELAMPAGO_ECL;
  if (saldoParaUso(sessao, sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) })) < custo) return sessao;
  return {
    ...gastaPe(sessao, custo),
    combatenteEcl: { ...estado, atacou: true, acaoAtacar: { ...precedente, [tipo]: true } },
  };
}

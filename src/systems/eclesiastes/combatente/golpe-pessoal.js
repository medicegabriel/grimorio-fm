import { alteraPreparo, aplicaPerdaDeVida, emCombateNaSessao, fontesPeElegiveis, gastaPe, peTempTotal,
  preparoDe, preparoTempDe, registraConjuracaoEcl } from "../../afty/ficha/ficha-sessao";
import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { pedidoAcerto } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { combateCombatente, temPoderCombatente } from "./combate";

export const PROPRIEDADES_PESSOAIS = [
  { id: "amplo", nome: "Amplo", custo: 3 },
  { id: "atroz", nome: "Atroz", custo: 5 },
  { id: "letal", nome: "Letal", custo: 3 },
  { id: "longo", nome: "Longo", custo: 1, distancia: 3 },
  { id: "preciso", nome: "Preciso", custo: 2 },
  { id: "lento", nome: "Lento", custo: -2 },
  { id: "desfocado", nome: "Desfocado", custo: -2, acerto: -4, repetivel: true, maximo: 3 },
  { id: "sacrificio", nome: "Sacrifício", custo: -1 },
  { id: "penetrante", nome: "Penetrante", custo: 1, repetivel: true },
  { id: "conjurador", nome: "Conjurador", custo: 6 },
];

export const ELEMENTOS_PESSOAIS = { acido: "Ácido", chocante: "Eletricidade", queimante: "Fogo", congelante: "Frio" };
const aDistancia = (arma) => arma?.escoposDano?.includes("atq:distancia") || arma?.ataqueId === "distancia"
  || ["distancia", "arremesso"].includes(arma?.categoria) || arma?.distancia === true;
const quantidade = (n) => Math.max(0, Math.trunc(Number(n) || 0));
const copias = (config, prop) =>
  Math.min(prop.maximo ?? (prop.repetivel ? Infinity : 1), quantidade(config?.propriedades?.[prop.id]));

export const alcanceExtraGolpePessoal = (arma) => aDistancia(arma) ? 9 : 1.5;

export const ajusteAcertoGolpePessoal = (config) =>
  PROPRIEDADES_PESSOAIS.reduce((total, prop) => total + (prop.acerto ? prop.acerto * copias(config, prop) : 0), 0);

export function custoGolpePessoal(config, arma, derived) {
  const custo = PROPRIEDADES_PESSOAIS.reduce((total, prop) => {
    const unitario = prop.id === "conjurador" && temPoderCombatente(derived, "c192") ? 4
      : prop.distancia != null && aDistancia(arma) ? prop.distancia : prop.custo;
    return total + unitario * copias(config, prop);
  }, 0);
  const elementos = Object.keys(ELEMENTOS_PESSOAIS).reduce((total, id) => total + quantidade(config?.elementos?.[id]), 0);
  return Math.max(1, custo + 3 * elementos);
}

export function feiticosDoGolpePessoal(derived) {
  const bt = derived?.contextoDsl?.bt ?? 0;
  const validos = new Set((derived?.feiticos?.ecl ?? []).filter(({ f, calc }) =>
    f.tipo === "comum" && f.nd <= bt && ["comum", "movimento", "bonus", "livre"].includes(f.acao)
    && calc.valido && (calc.entrega?.area || f.alcance?.modo !== "proprio"))
    .map(({ f }) => f.id));
  return (derived?.feiticos?.lista ?? []).filter((f) => validos.has(f.id) && !f.bloqueado && Number.isFinite(f.custoPE));
}

export function salvaGolpePessoal(sessao, derived, config, { interludio = false } = {}) {
  const estado = combateCombatente(sessao);
  if (!temPoderCombatente(derived, "c007") || !derived.dano?.entradas?.some((a) => a.id === config.armaId)
    || (estado.golpePessoal?.nivel >= derived.nd && !interludio)) return sessao;
  if (config.propriedades?.conjurador && !feiticosDoGolpePessoal(derived).some((f) => f.id === config.feiticoId)) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, golpePessoal: { ...config, nivel: derived.nd } } };
}

export function pedidoAcertoGolpePessoal(arma, config) {
  const pedido = pedidoAcerto(arma);
  const { letal, preciso, amplo, longo } = config.propriedades;
  return {
    ...pedido, rotulo: `${arma.nome} · Golpe Pessoal`, bonus: pedido.bonus + ajusteAcertoGolpePessoal(config),
    ...(letal ? { margem: Math.max(2, (pedido.margem ?? 20) - 1) } : {}),
    ...(preciso ? { modo: "vantagem" } : {}),
    detalhe: [amplo && "+1 alvo", longo && `+${alcanceExtraGolpePessoal(arma)} m`].filter(Boolean).join(" · "),
  };
}

export function desferirGolpePessoal(sessao, derived, arma, { reforcar = false, acaoPaga = false } = {}) {
  const estado = combateCombatente(sessao);
  const config = estado.golpePessoal;
  if (!emCombateNaSessao(sessao) || !temPoderCombatente(derived, "c007") || !config || !arma
    || config.armaId !== arma.id || estado.golpeNaRodada === sessao.rodada) return sessao;
  if (config.propriedades.conjurador && !feiticosDoGolpePessoal(derived).some((f) => f.id === config.feiticoId)) return sessao;
  const autossuficiente = temPoderCombatente(derived, "c190");
  const usouReforco = Boolean(autossuficiente && reforcar && !estado.autossuficienteUsado);
  const reserva = autossuficiente ? (usouReforco ? 12 : 6) : 0;
  const custo = Math.max(0, custoGolpePessoal(config, arma, derived) - reserva);
  if (preparoDe(sessao, derived.pontosPreparo) + preparoTempDe(sessao) < custo) return sessao;
  const acao = config.propriedades.lento && !acaoPaga ? gastaAcao(sessao, derived, "completa") : { sessao };
  if (acao.erro) return sessao;
  let proxima = alteraPreparo(acao.sessao, -custo, derived.pontosPreparo);
  if (config.propriedades.sacrificio) proxima = aplicaPerdaDeVida(proxima, 10);
  return { ...proxima, combatenteEcl: { ...proxima.combatenteEcl, golpeNaRodada: sessao.rodada,
    autossuficienteUsado: estado.autossuficienteUsado || usouReforco,
    golpeEmCurso: { ...config, acertou: null, conjurou: false, danoRolado: false },
  } };
}

export function confirmaGolpePessoal(sessao, acertou, critico = false) {
  const estado = combateCombatente(sessao);
  if (estado.golpeEmCurso?.acertou !== null) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, golpeEmCurso: { ...estado.golpeEmCurso, acertou, critico } } };
}

export function consomeDanoGolpePessoal(sessao) {
  const estado = combateCombatente(sessao);
  if (!estado.golpeEmCurso?.acertou || estado.golpeEmCurso.danoRolado) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, golpeEmCurso: { ...estado.golpeEmCurso, danoRolado: true } } };
}

export function consomeElementoGolpePessoal(sessao, elemento) {
  const estado = combateCombatente(sessao);
  const golpe = estado.golpeEmCurso;
  if (!golpe?.acertou || !golpe.danoRolado || golpe.elementosRolados?.includes(elemento)
    || !quantidade(golpe.elementos?.[elemento])) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, golpeEmCurso: {
    ...golpe, elementosRolados: [...(golpe.elementosRolados ?? []), elemento],
  } } };
}

export function conjuraGolpePessoal(sessao, derived, feiticoId) {
  const estado = combateCombatente(sessao);
  const golpe = estado.golpeEmCurso;
  const feitico = feiticosDoGolpePessoal(derived).find((f) => f.id === feiticoId);
  const contexto = { feiticoEcl: true };
  if (!golpe?.acertou || !golpe.propriedades.conjurador || golpe.feiticoId !== feiticoId || golpe.conjurou || !feitico
    || saldoParaUso(sessao, sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao, contexto) })) < feitico.custoPE) return sessao;
  const s = gastaPe(sessao, feitico.custoPE, contexto);
  return { ...registraConjuracaoEcl(s, feiticoId), combatenteEcl: { ...estado, golpeEmCurso: { ...golpe, conjurou: true } } };
}

import { idCombatenteEcl } from "./catalogo";
import { adversarioCombatente, temPoderCombatente } from "./combate";
import { bonusAprimoramentosCombatente } from "./progressao";

const faixaDaFonte = (ref, faixaCombatente, valor) =>
  ({ origem: idCombatenteEcl(ref), classe: "combatente", faixaCombatente, valor });

export function pilhaDevastacaoCombatente(acertos, faixaT) {
  const pilha = Math.max(0, Math.min(5, Math.trunc(Number(acertos) || 0)));
  return { pilha, acerto: Math.min(faixaT, pilha), ignoraRD: 2 * pilha, teto: 5 };
}

export function efeitosContraAlvoCombatente(estado, derived, nome, { vulneravel = false, investida = false, construto = false } = {}) {
  const alvo = adversarioCombatente(nome);
  const t = derived.habilidades?.combatenteEcl?.faixas.T ?? 0;
  const tem = (ref) => temPoderCombatente(derived, ref);
  const ativa = (ref) => tem(ref) && estado.posturas?.includes(idCombatenteEcl(ref));
  const duelo = !!alvo && adversarioCombatente(estado.duelo?.alvo) === alvo;
  const valentao = !!alvo && vulneravel && tem("c013");
  const devastacao = pilhaDevastacaoCombatente(
    alvo && ativa("c133") && estado.devastacao?.alvo === alvo ? estado.devastacao.acertos : 0, t);
  const distracao = alvo && Object.hasOwn(estado.distracoes ?? {}, alvo) ? estado.distracoes[alvo] : 0;
  const ariete = investida && ativa("c039");
  const reforcoAriete = ariete ? Math.max(0, Math.min(t, Number(estado.reforcos?.[idCombatenteEcl("c039")]?.T) || 0)) : 0;
  const parcelas = [
    ...(duelo && tem("c004") ? [faixaDaFonte("c004", "T", t)] : []),
    ...(valentao ? [faixaDaFonte("c013", "T", t)] : []),
    ...(devastacao.acerto ? [faixaDaFonte("c133", "T", devastacao.acerto)] : []),
    ...(distracao && tem("c007") ? [faixaDaFonte("c007", "T", Math.min(t, distracao))] : []),
    ...(reforcoAriete ? [faixaDaFonte("c039", "T", reforcoAriete)] : []),
  ].filter((p) => p.valor > 0);
  return {
    parcelas, ignoraRD: devastacao.ignoraRD, distracao,
    grupos: [
      ...(duelo && tem("c004") ? [{ nome: "Duelo", dados: 0, fixo: estado.duelo.pe, multiplica: false }] : []),
      ...(valentao ? [{ nome: "Valentão", dados: 0, fixo: 2, multiplica: false }] : []),
      ...(ariete && construto ? [{ nome: "Aríete Implacável", dados: 2, faces: 8, multiplica: false, momento: "depois" }] : []),
    ],
  };
}

export function bonusAcertoSituacionalCombatente(contexto, adicionais) {
  if (!contexto || adicionais.length === 0) return 0;
  const { parcelas, faixas, aprimoramentos } = contexto;
  const existente = bonusAprimoramentosCombatente(parcelas, faixas, aprimoramentos);
  const completo = bonusAprimoramentosCombatente([...parcelas, ...adicionais], faixas, aprimoramentos);
  return adicionais.reduce((s, p) => s + p.valor, 0) + completo - existente;
}

export function registrarAtaqueDeAlvoCombatente(estado, derived, nome, id, efeitos, { infusao = false, arma = null, etapa = null } = {}) {
  const alvo = adversarioCombatente(nome);
  if (!alvo || !id) return estado;
  const mudou = estado.devastacao?.alvo && estado.devastacao.alvo !== alvo;
  const devastacao = temPoderCombatente(derived, "c133") && estado.posturas?.includes(idCombatenteEcl("c133"));
  return {
    ...estado,
    ...(mudou ? { devastacao: null } : {}),
    ataqueDeAlvo: {
      id, alvo, nome: String(nome).trim(), devastacao: !!devastacao, infusao, arma, etapa,
      distracao: estado.arte === "distracao" && temPoderCombatente(derived, "c007"),
      ignoraRD: efeitos.ignoraRD, grupos: efeitos.grupos, confirmado: false,
    },
  };
}

export function confirmarAtaqueDeAlvoCombatente(estado, derived, id, acertou) {
  const ataque = estado.ataqueDeAlvo;
  if (!ataque || ataque.id !== id || ataque.confirmado) return estado;
  const anterior = estado.devastacao?.alvo === ataque.alvo ? estado.devastacao.acertos : 0;
  const acumula = acertou && ataque.devastacao && estado.posturas?.includes(idCombatenteEcl("c133"))
    && temPoderCombatente(derived, "c133");
  const distrai = acertou && ataque.distracao && temPoderCombatente(derived, "c007");
  return {
    ...estado, ataqueDeAlvo: { ...ataque, confirmado: true, acertou },
    ...(ataque.etapa ? { acertosDaAcao: { ...estado.acertosDaAcao, [ataque.etapa]: acertou } } : {}),
    ...(ataque.distracao ? { arte: null } : {}),
    ...(ataque.infusao && estado.ataqueAmaldicoado?.fase === "infundido" ? {
      ataqueAmaldicoado: { ...estado.ataqueAmaldicoado, fase: acertou ? "acertou" : "resolvido" },
    } : {}),
    ...(acumula ? { devastacao: { alvo: ataque.alvo, acertos: Math.min(5, anterior + 1) } } : {}),
    ...(distrai ? { distracoes: { ...estado.distracoes, [ataque.alvo]: derived.habilidades.combatenteEcl.faixas.T } } : {}),
  };
}

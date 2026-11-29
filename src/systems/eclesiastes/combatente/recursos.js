import { aplicaPeTemporario } from "../../afty/ficha/ficha-sessao";
import { adversarioCombatente, combateCombatente, temPoderCombatente } from "./combate";
import { idCombatenteEcl } from "./catalogo";

function ganharPeDeCena(sessao, derived, ref, quantidade) {
  if (!temPoderCombatente(derived, ref) || derived.semEnergia || sessao.energiaEmVida || sessao.vital?.estado === "morto") return sessao;
  const estado = combateCombatente(sessao);
  const entregue = estado.peTemporarioEntregue?.[ref] ?? 0;
  const ganho = Math.min(quantidade, Math.max(0, 8 - entregue));
  if (!ganho) return sessao;
  const chave = "ecl_cmb:" + ref;
  const abastecida = aplicaPeTemporario(sessao, [{ chave, valor: (sessao.peTempFontes?.[chave] ?? 0) + ganho }]);
  return {
    ...abastecida,
    combatenteEcl: { ...estado, peTemporarioEntregue: { ...estado.peTemporarioEntregue, [ref]: entregue + ganho } },
  };
}

export function registraAtaqueHostilContraCombatente(sessao, derived, inimigo) {
  if (!inimigo || !combateCombatente(sessao).posturas?.includes(idCombatenteEcl("c041"))) return sessao;
  return ganharPeDeCena(sessao, derived, "c041", 1);
}

export function recursosDoAtaqueCombatente(sessao, derived, {
  inimigo = false, acertou = false, critico = false, abateu = false, ameacaCivis = false, nomeAlvo = "",
} = {}) {
  if (!inimigo || !derived.habilidades?.combatenteEcl || derived.semEnergia || sessao.energiaEmVida) {
    return { sessao, recuperado: 0, fontes: null };
  }
  let s = acertou && ameacaCivis ? ganharPeDeCena(sessao, derived, "c180", 2) : sessao;
  const estado = combateCombatente(s);
  const fontes = [];
  const recuperar = (nome, qtd) => {
    const valor = Math.max(0, Math.min(qtd, derived.pe - s.peAtual));
    s = valor ? { ...s, peAtual: s.peAtual + valor } : s;
    fontes.push({ label: nome, valor });
    return valor;
  };
  const sangue = temPoderCombatente(derived, "c046") && ((acertou && critico) || abateu)
    && estado.rodadaRenovacao !== s.rodada;
  const marcou = abateu && nomeAlvo && adversarioCombatente(estado.marca?.alvo) === adversarioCombatente(nomeAlvo);
  const caca = marcou && temPoderCombatente(derived, "c188") && estado.rodadaMestreCacador !== s.rodada
    && (estado.peMestreCacador ?? 0) < 6;
  if (sangue || caca) {
    const ganhoSangue = sangue ? recuperar("Renovação pelo Sangue", 1) : 0;
    const ganhoCaca = caca ? recuperar("Mestre Caçador", Math.min(3, 6 - (estado.peMestreCacador ?? 0))) : 0;
    s = { ...s, combatenteEcl: {
      ...estado,
      ...(sangue ? { rodadaRenovacao: s.rodada } : {}),
      ...(caca ? { rodadaMestreCacador: s.rodada, peMestreCacador: (estado.peMestreCacador ?? 0) + ganhoCaca } : {}),
    } };
    return { sessao: s, recuperado: ganhoSangue + ganhoCaca, fontes };
  }
  return { sessao: s, recuperado: 0, fontes: null };
}

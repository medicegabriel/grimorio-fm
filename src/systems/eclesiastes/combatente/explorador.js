import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { emCombateNaSessao, gastaPe, peTempTotal } from "../../afty/ficha/ficha-sessao";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { combateCombatente, temPoderCombatente } from "./combate";

export function ajustesPercursoCombatente(derived) {
  const fuga = temPoderCombatente(derived, "c108");
  const passada = fuga && temPoderCombatente(derived, "passada_incansavel");
  return {
    corrida: fuga ? { metros: passada ? 15 : 6, teste: passada ? 4 : 2, ignoraTerreno: passada } : null,
    investida: temPoderCombatente(derived, "c036") ? 1.5 * Math.floor(derived.maestria / 2) : null,
  };
}

export function pagaCamuflagem(sessao, derived) {
  if (!temPoderCombatente(derived, "c139") || saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) < 5) return sessao;
  return gastaPe(sessao, 5);
}

export function preparaDesarmeInvestigador(sessao, derived) {
  if (!temPoderCombatente(derived, "c098")) return null;
  if (!emCombateNaSessao(sessao)) return { sessao };
  const uso = gastaAcao(sessao, derived, "bonus", { id: "ecl_cmb_c098" });
  return uso.erro ? null : uso;
}

export function limitePistasExplorador(derived, dominio) {
  return temPoderCombatente(derived, "explorador_ruinas") ? 3
    : dominio && temPoderCombatente(derived, "c121") ? 1 : 0;
}

const chaveLugar = (lugar, dominio) => `${dominio ? "dominio" : "local"}:${lugar.trim().toLocaleLowerCase("pt-BR")}`;
export const pistasExplorador = (sessao, lugar, dominio) => combateCombatente(sessao).pistasExplorador?.[chaveLugar(lugar, dominio)] ?? [];

export function registraPistaExplorador(sessao, derived, lugar, dominio, pista, evento) {
  const chave = chaveLugar(lugar, dominio);
  const estado = combateCombatente(sessao);
  const pistas = estado.pistasExplorador?.[chave] ?? [];
  if (!lugar.trim() || !pista.trim() || !evento || pistas.some((p) => p.evento === evento)
    || pistas.length >= limitePistasExplorador(derived, dominio)) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, pistasExplorador: {
    ...estado.pistasExplorador, [chave]: [...pistas, { evento, texto: pista.trim() }],
  } } };
}

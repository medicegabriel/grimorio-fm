/* VTT dos Encontros, as contas puras do PÚBLICO de nota e material (tarefa T-45). Sem React e sem estado.
   O corte de verdade é do banco: aqui só o nome do que está gravado e o valor que vai gravar. */

import { PUBLICO } from "../contrato-cena.js";

export const MODO_DE_PUBLICO = Object.freeze({ SO: "so", TODOS: "todos", ESCOLHIDOS: "escolhidos" });
const M = MODO_DE_PUBLICO;

/** O modo de um público gravado. A lista vazia ou só com o autor é o "só". */
export function modoDoPublico(publico, autor = null) {
  if (publico === PUBLICO.TODOS) return M.TODOS;
  if (Array.isArray(publico) && publico.some((c) => c !== autor)) return M.ESCOLHIDOS;
  return M.SO;
}

/** O valor que vai à nota. `so` é "mestre" para o Mestre e a própria conta para quem joga (D-15). */
export function publicoEscolhido({ modo, contas = [] }, { papel, conta = null }) {
  if (modo === M.TODOS) return PUBLICO.TODOS;
  if (modo === M.ESCOLHIDOS) return [...contas];
  return papel === "mestre" || conta == null ? PUBLICO.MESTRE : [conta];
}

/** O nome do "só" para quem olha: o Mestre lê toda nota de jogador, e por isso "Só Eu" seria falso para ele. */
export function rotuloDoSo({ papel, autorEhJogador = false, autor = null, conta = null }) {
  if (autorEhJogador) return autor === conta ? "Eu e o Mestre" : "Autor e Mestre";
  return papel === "mestre" ? "Só o Mestre" : "Eu e o Mestre";
}

/** O público gravado, escrito. `nomeDe(conta)` dá o nome de cada escolhido. */
export function textoDoPublico(publico, { autor = null, rotuloSo = "Só o Mestre", nomeDe = () => "Participante" } = {}) {
  const modo = modoDoPublico(publico, autor);
  if (modo === M.TODOS) return "Todos";
  if (modo === M.SO) return rotuloSo;
  return publico.filter((c) => c !== autor).map(nomeDe).join(", ");
}

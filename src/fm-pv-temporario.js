// fm-pv-temporario.js
// A reserva manual de PV Temporário da 2.5.2 (2026-11-27). FOLHA, zero imports.
//
// Lida pelo `CombatantPanel` (ficha da rota /) e pelo `m252-vital` (Encontro).
//
// O PV Temporário de um `combatState` tem duas partes:
//   - `hpTemp`: a reserva dada pelo controle. Gasta depois da Guarda Inabalável e antes da Vida.
//     Ficha que nunca a recebeu não tem o campo.
//   - o excedente de `hpCurrent` acima do máximo, que é como a automação `hp_temp` entrega.
//
// Livro p.366: temporários não se acumulam (vale o maior) e, por padrão, param na metade do
// máximo. Quem aplica as duas regras é o controle. A automação segue como sempre foi.

const inteiro = (v) => Math.max(0, Math.floor(Number(v) || 0));

export const limiteDePvTemporario = (pvMax) => Math.floor(inteiro(pvMax) / 2);

export const reservaDePvTemporario = (combatState) => inteiro(combatState?.hpTemp);

const excedenteDeVida = (combatState, pvMax) => inteiro((Number(combatState?.hpCurrent) || 0) - inteiro(pvMax));

export const pvTemporarioTotal = (combatState, pvMax) =>
  reservaDePvTemporario(combatState) + excedenteDeVida(combatState, pvMax);

/**
 * Dá `valor` de PV Temporário. Fica o maior entre o que já há e o novo, com o novo limitado à
 * metade do máximo. Quando o novo vence, ele passa a ser o único: o excedente antigo sai.
 * Devolve o MESMO objeto quando nada muda.
 */
export function darPvTemporario(combatState, pvMax, valor) {
  const novo = Math.min(inteiro(valor), limiteDePvTemporario(pvMax));
  if (novo <= pvTemporarioTotal(combatState, pvMax)) return combatState;
  const semExcedente = excedenteDeVida(combatState, pvMax) > 0 ? { hpCurrent: inteiro(pvMax) } : {};
  return { ...combatState, ...semExcedente, hpTemp: novo };
}

/** O aviso de um `darPvTemporario` que não entregou o valor pedido, ou `null`. */
export function avisoDePvTemporario(combatState, pvMax, valor) {
  const pedido = inteiro(valor);
  if (!pedido) return null;
  const limite = limiteDePvTemporario(pvMax);
  const atual = pvTemporarioTotal(combatState, pvMax);
  if (atual > 0 && Math.min(pedido, limite) <= atual) return `Mantido o Maior: ${atual}`;
  return pedido > limite ? `Limite de Vida Temporária: ${limite}` : null;
}

/** Tira todo o PV Temporário (a reserva e o excedente). Devolve o MESMO objeto quando não há. */
export function zerarPvTemporario(combatState, pvMax) {
  if (!pvTemporarioTotal(combatState, pvMax)) return combatState;
  return {
    ...combatState,
    ...(reservaDePvTemporario(combatState) > 0 ? { hpTemp: 0 } : {}),
    ...(excedenteDeVida(combatState, pvMax) > 0 ? { hpCurrent: inteiro(pvMax) } : {}),
  };
}

/**
 * O que um dano que chegou à Vida muda no `combatState`: a reserva absorve primeiro e o resto
 * desce em `hpCurrent`, que pode ficar negativo (Desafiando a Morte). Devolve só os campos
 * mudados, e sem reserva é a subtração de sempre.
 */
export function vidaAposDano(combatState, dano) {
  const reserva = reservaDePvTemporario(combatState);
  const absorvido = Math.max(0, Math.min(reserva, dano));
  return {
    ...(absorvido > 0 ? { hpTemp: reserva - absorvido } : {}),
    hpCurrent: combatState.hpCurrent - (dano - absorvido),
  };
}

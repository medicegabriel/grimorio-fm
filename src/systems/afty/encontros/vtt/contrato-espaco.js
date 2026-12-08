/* VTT dos Encontros, CONTRATO C-08: o espaço que o motor do combatente devolve (`espacoDe`).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4, e DR-15.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-06, em
   `motores/interface.js`, `afty.js`, `m252.js` e `marcador.js`. T-13, T-14, T-17 e T-38 usam.

   Só a FORMA mora aqui. O VTT não guarda número de regra (seção 2.9): metros por tamanho, deslocamento
   e sentidos vêm do motor de cada edição, e o sistema vem da ficha, nunca da rota.

   NULO NUNCA VIRA ZERO (DR-15). Campo ausente, desconhecido ou inválido volta null, e aquele item da
   automação fica Manual. Zero só fica zero quando o motor diz zero. Campo fora da forma sai: é saída
   calculada, e quem lê não deve achar nada além do contrato. */

export const TAMANHOS = Object.freeze(["minusculo", "pequeno", "medio", "grande", "enorme", "colossal"]);
export const CAMPOS_DESLOCAMENTO = Object.freeze(["caminhada", "voo", "escalada"]);
export const CAMPOS_SENTIDOS = Object.freeze(["visaoNoEscuro", "percepcaoAsCegas", "sentidoSismico"]);

/** Os caminhos que uma fonte pode explicar, no hover do número. */
export const CAMPOS_DO_ESPACO = Object.freeze([
  "tamanho", "metrosOcupados", "alcanceCorpoM",
  ...CAMPOS_DESLOCAMENTO.map((c) => `deslocamentoM.${c}`),
  ...CAMPOS_SENTIDOS.map((c) => `sentidosM.${c}`),
]);

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/* Metros com duas casas, nunca negativos. O que não é número fica null. */
const metrosOuNull = (v) => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
};

function camposDe(bruto, campos) {
  const b = ehObjeto(bruto) ? bruto : {};
  return Object.fromEntries(campos.map((c) => [c, metrosOuNull(b[c])]));
}

/** O espaço de quem o motor não sabe nada: tudo null, e tudo Manual. */
export const ESPACO_DESCONHECIDO = Object.freeze({
  tamanho: null,
  metrosOcupados: null,
  alcanceCorpoM: null,
  deslocamentoM: Object.freeze(Object.fromEntries(CAMPOS_DESLOCAMENTO.map((c) => [c, null]))),
  sentidosM: Object.freeze(Object.fromEntries(CAMPOS_SENTIDOS.map((c) => [c, null]))),
  fontes: Object.freeze([]),
});

/** Normaliza o que `espacoDe` devolveu. Idempotente. */
export function normalizarEspaco(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  const fontes = [];
  for (const f of Array.isArray(b.fontes) ? b.fontes : []) {
    if (!ehObjeto(f) || !CAMPOS_DO_ESPACO.includes(f.campo) || typeof f.rotulo !== "string" || !f.rotulo) continue;
    fontes.push({ campo: f.campo, rotulo: f.rotulo });
  }
  return {
    tamanho: TAMANHOS.includes(b.tamanho) ? b.tamanho : null,
    metrosOcupados: metrosOuNull(b.metrosOcupados),
    alcanceCorpoM: metrosOuNull(b.alcanceCorpoM),
    deslocamentoM: camposDe(b.deslocamentoM, CAMPOS_DESLOCAMENTO),
    sentidosM: camposDe(b.sentidosM, CAMPOS_SENTIDOS),
    fontes,
  };
}

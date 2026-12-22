/* VTT dos Encontros, CONTRATO C-19: um passo da automação (a prévia e o que vai para o Registro).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-37 (catálogo, modos e
   precedência), e T-38 a T-42, T-46 e T-57 usam. A precedência (Pausa, Exceção por Ação, Mesa,
   Padrão do Item) e as chaves do catálogo são de T-37: aqui só a forma do passo.

   O VTT NUNCA CALCULA multiplicador, RD ou custo: os números do resultado vêm do motor do atacante
   (rolagem, crítico, dados) e do motor do alvo (Defesa, TR, RD, tipo). Por isso o passo não tem campo
   de multiplicador. Motor desconhecido fica null, e aquele item vai para Manual.

   CAMPO DESCONHECIDO SAI: o passo é a linha do Registro, com forma fechada. As operações do resultado
   são as de encontros/operacoes.js e chegam copiadas, com o tipo conferido. */

export const MODO = Object.freeze({ DESLIGADO: "desligado", SUGERIR: "sugerir", AUTOMATICO: "automatico" });
/** Cópia de MOTOR de encontros/modelo.js. O assert confere. */
export const MOTORES = Object.freeze(["afty", "252"]);
export const ORIGEM = Object.freeze({ AUTOMATICO: "automatico", SUGERIDO: "sugerido", MANUAL: "manual", AJUSTADO: "ajustado" });
/** Cópia de TIPO_OPERACAO de encontros/operacoes.js. O assert confere. */
export const TIPOS_DE_OPERACAO = Object.freeze([
  "dano", "danoMetade", "cura", "gastarPe", "recuperarPe", "descansar", "alma", "condicao", "perdaDeVida", "sessao", "desfazer",
]);
/** A chave de um item do catálogo de T-37. */
export const CHAVE_DO_ITEM = /^[a-z][A-Za-z0-9]{0,63}$/;

const MODOS = Object.values(MODO);
const ORIGENS = Object.values(ORIGEM);
const ID_MAX = 128;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);

const clonarJson = (v) => {
  if (v === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(v));
  } catch {
    return undefined;
  }
};

const idOuNull = (v) => (typeof v === "string" && v.length > 0 && v.length <= ID_MAX && v !== "__proto__" ? v : null);
const opcao = (v, lista, padrao) => (lista.includes(v) ? v : padrao);

/** Um dado rolado: `{ lados, valor }`, com o valor entre 1 e o número de lados. */
const dadoDe = (d) => (ehObjeto(d) && Number.isInteger(d.lados) && d.lados >= 1 && Number.isInteger(d.valor)
  && d.valor >= 1 && d.valor <= d.lados ? { lados: d.lados, valor: d.valor } : null);
const dadosDe = (v) => (Array.isArray(v) ? v : []).map(dadoDe).filter(Boolean);

function rolagemDe(b) {
  if (!ehObjeto(b)) return null;
  return {
    formula: typeof b.formula === "string" && b.formula ? Array.from(b.formula).slice(0, 200).join("") : null,
    dados: dadosDe(b.dados),
    total: Number.isInteger(b.total) ? b.total : null,
  };
}

/** Normaliza o passo. Volta null sem a chave do item. Idempotente. */
export function normalizarPassoDeAutomacao(bruto) {
  if (!ehObjeto(bruto) || typeof bruto.chave !== "string" || !CHAVE_DO_ITEM.test(bruto.chave)) return null;
  const entrada = ehObjeto(bruto.entrada) ? bruto.entrada : {};
  const resultado = ehObjeto(bruto.resultado) ? bruto.resultado : {};
  const rd = resultado.rdAplicada;
  return {
    chave: bruto.chave,
    modoEfetivo: opcao(bruto.modoEfetivo, MODOS, MODO.DESLIGADO),
    motorDoAtacante: opcao(bruto.motorDoAtacante, MOTORES, null),
    motorDoAlvo: opcao(bruto.motorDoAlvo, MOTORES, null),
    entrada: {
      usoId: idOuNull(entrada.usoId),
      alvos: [...new Set((Array.isArray(entrada.alvos) ? entrada.alvos : []).filter((a) => idOuNull(a)))],
      rolagem: rolagemDe(entrada.rolagem),
    },
    resultado: {
      dados: dadosDe(resultado.dados),
      critico: resultado.critico === true,
      raioNegro: resultado.raioNegro === true,
      tipo: idOuNull(resultado.tipo),
      rdAplicada: ehNumero(rd) && rd >= 0 ? rd : null,
      operacoes: (Array.isArray(resultado.operacoes) ? resultado.operacoes : [])
        .filter((o) => ehObjeto(o) && TIPOS_DE_OPERACAO.includes(o.tipo))
        .map((o) => clonarJson(o))
        .filter(Boolean),
    },
    origem: opcao(bruto.origem, ORIGENS, ORIGEM.MANUAL),
  };
}

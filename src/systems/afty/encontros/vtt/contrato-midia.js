/* VTT dos Encontros, CONTRATO C-07: o registro de uma mídia (imagem de mapa, miniatura, retrato).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.1, 4.2 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-09 (o depósito
   `grimorio_midia_v1`, loja `blobs`), e T-17, T-18, T-20, T-23 e T-25 usam (seção 6.3).

   A mídia é endereçada pelo SHA-256 dos bytes, que é também o que a cena guarda: a mesma imagem
   nunca se repete. A imagem nunca vai numa chave do armazém nem da nuvem pessoal.

   CAMPO DESCONHECIDO É GUARDADO, como na chave do VTT e na cena: o registro mora no aparelho e um
   build mais novo pode acrescentar campo. Registro sem SHA-256, tipo, dimensões ou bytes válidos é
   inválido (volta null), porque esses são os dados críticos que a importação já conferiu.

   Os tetos de lado e de pixels são os de C-20 (contrato-limites.js), copiados aqui. O assert confere
   os dois arquivos. O registro acima deles continua lido, e `midiaNosTetos` avisa: quem recusa é a
   guarda da importação (T-59), antes de gravar. */

export const TIPOS_MIDIA = Object.freeze(["image/png", "image/jpeg", "image/webp"]);
/** Cópia de C-20: 16.384 px de lado. */
export const LADO_MAX_PX = 16_384;
/** Cópia de C-20: 67 MP é 8192 x 8192 (como 16,8 MP é 4096 x 4096 na mesma tabela). */
export const PIXELS_MAX = 8192 * 8192;
export const AVISO_IMAGEM_GRANDE = "Imagem Grande Demais";
export const AVISO_IMAGEM_INVALIDA = "Imagem Inválida";

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const clonarJson = (v) => {
  if (v === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(v));
  } catch {
    return undefined;
  }
};

function extrasDe(bruto, conhecidos) {
  const out = {};
  for (const k of Object.keys(bruto)) {
    if (k === "__proto__" || conhecidos.includes(k)) continue;
    const v = clonarJson(bruto[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const inteiroOuNull = (v, min = 0) => (Number.isInteger(v) && v >= min ? v : null);
const instanteOuNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 8.64e15 ? v : null);
const SHA256 = /^[0-9a-f]{64}$/;
const shaOuNull = (v) => (typeof v === "string" && SHA256.test(v.toLowerCase()) ? v.toLowerCase() : null);

const CAMPOS_MIDIA = ["sha256", "tipo", "largura", "altura", "bytes", "nomeOriginal", "criadoEm"];

/** Normaliza o registro da mídia. Volta null sem os dados críticos. Idempotente. */
export function normalizarMidia(bruto) {
  if (!ehObjeto(bruto)) return null;
  const sha256 = shaOuNull(bruto.sha256);
  const tipo = TIPOS_MIDIA.includes(bruto.tipo) ? bruto.tipo : null;
  const largura = inteiroOuNull(bruto.largura, 1);
  const altura = inteiroOuNull(bruto.altura, 1);
  const bytes = inteiroOuNull(bruto.bytes, 1);
  if (!sha256 || !tipo || !largura || !altura || !bytes) return null;
  return {
    sha256,
    tipo,
    largura,
    altura,
    bytes,
    nomeOriginal: typeof bruto.nomeOriginal === "string" ? bruto.nomeOriginal : null,
    criadoEm: instanteOuNull(bruto.criadoEm),
    ...extrasDe(bruto, CAMPOS_MIDIA),
  };
}

/** A imagem cabe nos tetos de lado e de pixels? Quando não cabe, o aviso de C-20. */
export function midiaNosTetos(midia) {
  const l = midia?.largura;
  const a = midia?.altura;
  if (!Number.isInteger(l) || !Number.isInteger(a) || l < 1 || a < 1) return { ok: false, aviso: AVISO_IMAGEM_INVALIDA };
  const ok = l <= LADO_MAX_PX && a <= LADO_MAX_PX && l * a <= PIXELS_MAX;
  return { ok, aviso: ok ? null : AVISO_IMAGEM_GRANDE };
}

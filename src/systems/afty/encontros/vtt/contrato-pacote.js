/* VTT dos Encontros, CONTRATO C-10: o pacote nativo `.grimorio-cena` (exportar e reimportar).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.9, com os limites de C-20.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-25 (`pacote.js`), e T-26 usa.

   O pacote é o JSON depois da descompressão: os tetos de C-20 (400 MB descomprimidos, pixels pelo
   cabeçalho) valem ANTES, na leitura do arquivo (T-59 e T-25). Aqui só o envelope.

   AS PARTES DE DENTRO são de outros contratos: as cenas são C-02, a chave do VTT do Encontro é C-01 e
   a estrutura do Encontro é de encontros/modelo.js. Uma folha não importa outra, então quem lê o
   pacote passa os normalizadores (`{ cena, chave }`). Sem eles, as partes vêm copiadas como estão.

   CAMPO DESCONHECIDO NO ENVELOPE SAI: o pacote vem de arquivo, às vezes de outra pessoa, e é dado de
   terceiro como um Addon. Dentro de cada cena vale a regra da cena (guardar). Ficha e Addon nunca
   entram no pacote de cena. */

export const FORMATO_PACOTE = "grimorio-cena";
export const VERSAO_PACOTE = 1;

export const AVISOS_PACOTE = Object.freeze({
  VERSAO_NOVA: "Pacote de Versão Mais Nova",
  VERSAO_NAO_SUPORTADA: "Versão Não Suportada",
  IMAGEM_INVALIDA: "Imagem Inválida",
});

export const TIPOS_MIDIA = Object.freeze(["image/png", "image/jpeg", "image/webp"]);

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const clonarJson = (v) => {
  if (v === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(v));
  } catch {
    return undefined;
  }
};

const inteiroOuNull = (v, min = 0) => (Number.isInteger(v) && v >= min ? v : null);
const instanteOuNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 8.64e15 ? v : null);
const SHA256 = /^[0-9a-f]{64}$/;
const shaOuNull = (v) => (typeof v === "string" && SHA256.test(v.toLowerCase()) ? v.toLowerCase() : null);
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

/** A mídia de dentro do pacote: o registro mais os bytes em base64. Volta null quando algo crítico falta. */
function normalizarMidiaDoPacote(bruto) {
  if (!ehObjeto(bruto)) return null;
  const sha256 = shaOuNull(bruto.sha256);
  const tipo = TIPOS_MIDIA.includes(bruto.tipo) ? bruto.tipo : null;
  const largura = inteiroOuNull(bruto.largura, 1);
  const altura = inteiroOuNull(bruto.altura, 1);
  const dados = typeof bruto.dados === "string" && bruto.dados.length > 0 && bruto.dados.length % 4 === 0
    && BASE64.test(bruto.dados) ? bruto.dados : null;
  if (!sha256 || !tipo || !largura || !altura || !dados) return null;
  return { sha256, tipo, largura, altura, dados };
}

const parte = (normalizar, v) => (typeof normalizar === "function" ? normalizar(v) : clonarJson(v) ?? null);

/**
 * Lê o pacote: `{ ok: true, pacote }` ou `{ ok: false, aviso }`. Pacote de versão mais nova que a do
 * site é recusado (Pacote de Versão Mais Nova). Formato ou versão inválidos, Versão Não Suportada.
 * Uma mídia corrompida recusa o pacote inteiro (Imagem Inválida): pacote corrompido não grava nada.
 * Cena que o normalizador recusa sai, e a mídia repetida pelo SHA-256 entra uma vez.
 */
export function lerPacote(bruto, normalizadores = {}) {
  if (!ehObjeto(bruto) || bruto.formato !== FORMATO_PACOTE || !Number.isInteger(bruto.versao) || bruto.versao < 1) {
    return { ok: false, aviso: AVISOS_PACOTE.VERSAO_NAO_SUPORTADA };
  }
  if (bruto.versao > VERSAO_PACOTE) return { ok: false, aviso: AVISOS_PACOTE.VERSAO_NOVA };
  const midia = [];
  const shas = new Set();
  for (const m of Array.isArray(bruto.midia) ? bruto.midia : []) {
    const n = normalizarMidiaDoPacote(m);
    if (!n) return { ok: false, aviso: AVISOS_PACOTE.IMAGEM_INVALIDA };
    if (shas.has(n.sha256)) continue;
    shas.add(n.sha256);
    midia.push(n);
  }
  const cenas = (Array.isArray(bruto.cenas) ? bruto.cenas : []).map((c) => parte(normalizadores.cena, c)).filter(Boolean);
  let encontro = null;
  if (ehObjeto(bruto.encontro) && ehObjeto(bruto.encontro.estrutura)) {
    encontro = {
      estrutura: clonarJson(bruto.encontro.estrutura),
      vtt: bruto.encontro.vtt == null ? null : parte(normalizadores.chave, bruto.encontro.vtt),
    };
  }
  return {
    ok: true,
    pacote: {
      formato: FORMATO_PACOTE,
      versao: VERSAO_PACOTE,
      geradoEm: instanteOuNull(bruto.geradoEm),
      app: typeof bruto.app === "string" ? bruto.app : null,
      cenas,
      midia,
      encontro,
      conteudoDoMestre: bruto.conteudoDoMestre === true,
    },
  };
}

/** O pacote normalizado, ou null quando ele é recusado. Idempotente. */
export const normalizarPacote = (bruto, normalizadores = {}) => lerPacote(bruto, normalizadores).pacote ?? null;

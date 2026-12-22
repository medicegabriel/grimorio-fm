/* VTT dos Encontros, CONTRATOS C-12 A C-14: macro, extensão declarativa e eventos.
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.10, 4.5 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-46 (macros) e T-47
   (extensões), e T-28 guarda o id do evento e o resultado de cada passo.

   MACRO E EXTENSÃO SÃO DADO, nunca JavaScript, como o Addon. CAMPO DESCONHECIDO SAI e permissão fora
   da lista fechada sai: o conteúdo vem de terceiros. Passo de tipo desconhecido invalida a macro
   inteira, porque tirar um passo mudaria a posição dos outros e, com ela, os ids.

   ============================================================
   O ID DE CADA OCORRÊNCIA (regra deste contrato)
   ============================================================
   1. EVENTO. O id do evento canônico é `<opId>:<tipo>:<posicao>`: o `opId` do lance (ou da operação)
      que o emitiu, o tipo do evento e a posição dele na lista `eventos` do lance, CONTADA A PARTIR DE
      ZERO. Dois eventos do mesmo tipo no mesmo lance dão ids diferentes, e o mesmo evento relido dá o
      mesmo id, porque o id sai dos três campos guardados e nunca é sorteado. No SQL (T-28), o
      `with ordinality` conta a partir de 1: subtraia 1.
   2. EXECUÇÃO DE MACRO. `<origem>#<macroId>@<versao>`. A origem é o id do evento, na macro de
      evento, ou o `opId` do clique, na macro manual. O id da macro não aceita `#`, `@` nem `:`, e a
      versão é inteira, então o id se lê de trás para a frente sem ambiguidade: dois pares diferentes
      nunca dão o mesmo id. Isso refina a seção 3.10, em que o evento canônico era só o `opId`.
   3. PASSO. `<execucao>:<passo>`, com o passo contado a partir de zero. O passo que age em cada alvo
      acrescenta `:<alvo>`, a posição do alvo na escolha, também a partir de zero. A execução sempre
      termina em `@<inteiro>`, então `<execucao>:<passo>` nunca se confunde com outra execução. */

/** Os eventos que uma macro ouve (C-14, seção 3.10). */
export const TIPOS_EVENTO = Object.freeze([
  "inicioDoTurno", "fimDoTurno", "novaRodada", "tokenMovido", "tokenEntrouNaRegiao", "portaMudou",
  "operacaoAplicada", "pedidoCriado", "cenaTrocada",
]);
/** Cópia dos eventos de sistema de src/nuvem/sala-projecao.js. No modelo 2 eles vêm do lance. O assert confere. */
export const EVENTOS_DO_SISTEMA = Object.freeze(["comecar", "turno", "rodada", "encerrar", "reabrir", "entrou", "saiu"]);
/** Tudo o que um lance pode emitir. A mesma lista mora em contrato-sala.js, e o assert confere as duas. */
export const TIPOS_DO_LANCE = Object.freeze([...TIPOS_EVENTO, ...EVENTOS_DO_SISTEMA]);

export const GATILHO_MANUAL = "manual";
/** Id de macro e de extensão: sem `#`, `@` e `:`, que separam as partes dos ids derivados. */
export const ID_MACRO = /^[A-Za-z0-9_.-]{1,64}$/;
export const VERSAO_EXTENSAO = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
export const OPID_MAX = 512;

/** Passos de uma macro. Teto novo de T-03. */
export const PASSOS_MAX = 64;
export const TEXTO_MAX = 500;
export const FORMULA_MAX = 200;

export const TIPOS_ESCOLHA = Object.freeze(["alvos", "gabarito", "token"]);
export const FORMAS_GABARITO = Object.freeze(["cone", "esfera", "linha", "cilindro"]);
/** As operações reais que a macro aplica: as de encontros/operacoes.js, menos `sessao` e `desfazer`. */
export const OPERACOES_DA_MACRO = Object.freeze(["dano", "danoMetade", "cura", "gastarPe", "recuperarPe", "descansar", "alma", "condicao",
  "perdaDeVida"]);
/* OPERAR CONDIÇÃO (T-46, 2026-12-21, aplicação de condições por macro aprovada pelo autor). O passo `operar` de tipo `condicao`
   diz QUAL condição em `condicao` (`{ nome, forca?, rodadas?, sangramento? }`, na forma do Afty, a mesma do uso da ficha) e o
   que fazer em `modo` (adicionar ou remover). O `valor` segue sendo a porta: zero não opera, como nos outros tipos. Quem
   aplica converte para o motor do alvo (`condicaoNoMotorDoAlvo` de automacao/ataque.js), e a Imunidade a Condições da 2.5.2
   barra. As listas abaixo são cópias das de automacao/ataque.js (esta é FOLHA), e o t-vtt-macro confere. */
export const MODOS_CONDICAO_DA_MACRO = Object.freeze(["adicionar", "remover"]);
export const FORCAS_DA_CONDICAO = Object.freeze(["fraca", "media", "forte", "extrema"]);
export const FAIXAS_DE_SANGRAMENTO = Object.freeze(["fraco", "medio", "forte", "extremo"]);
export const NOME_CONDICAO_MAX = 40;
export const RODADAS_CONDICAO_MAX = 999;
/** O alfabeto que `gravar_operacao` aceita na origem de um passo (supabase/salas.sql, modelo 2). A execução que vai à Sala
    precisa de uma origem assim: o clique usa `idDoClique` e o evento sai de `opId` no mesmo alfabeto (T-46). */
export const ORIGEM_DA_SALA = /^[A-Za-z0-9_:.-]{1,512}$/;

export const PERMISSOES = Object.freeze(["lerCena", "desenhar", "criarMacros", "ouvirEventos"]);
/** Uma extensão na Sala (`sala_extensoes`): 256 KB, medidos em bytes do JSON. */
export const TETO_EXTENSAO_BYTES = 256 * 1024;
export const AVISO_PERMISSAO = "Permissão Faltando";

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

const idOuNull = (v, max = ID_MAX) => (typeof v === "string" && v.length > 0 && v.length <= max && v !== "__proto__" ? v : null);
const idMacroOuNull = (v) => (typeof v === "string" && ID_MACRO.test(v) ? v : null);
const textoCurto = (v, max) => (typeof v === "string" ? Array.from(v).slice(0, max).join("") : "");
const instanteOuNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 8.64e15 ? v : null);
const opcao = (v, lista, padrao) => (lista.includes(v) ? v : padrao);
const SHA256 = /^[0-9a-f]{64}$/;
const shaOuNull = (v) => (typeof v === "string" && SHA256.test(v.toLowerCase()) ? v.toLowerCase() : null);
const bytesUtf8 = (texto) => new TextEncoder().encode(texto).length;

/* ============================================================ */
/* C-14: EVENTOS E O ID DA OCORRÊNCIA                            */
/* ============================================================ */

/** O id do evento canônico. Volta null quando um dos três campos não vale. */
export function idDoEvento(opId, tipo, posicao) {
  if (!idOuNull(opId, OPID_MAX) || !TIPOS_DO_LANCE.includes(tipo) || !Number.isInteger(posicao) || posicao < 0) return null;
  return `${opId}:${tipo}:${posicao}`;
}

/** O autor de um evento, como o de modelo.js: papel desconhecido vira espectador. */
const autorDe = (b) => ({
  conta: idOuNull(b?.conta),
  papel: opcao(b?.papel, ["mestre", "jogador", "espectador", "sistema"], "espectador"),
  combatente: idOuNull(b?.combatente),
});

/**
 * Normaliza um evento canônico. O `id` é sempre recalculado dos campos guardados, então reler o
 * evento dá o mesmo id. Volta null sem `opId`, tipo ou posição válidos.
 */
export function normalizarEvento(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idDoEvento(bruto.opId, bruto.tipo, bruto.posicao);
  if (!id) return null;
  return {
    id,
    opId: bruto.opId,
    posicao: bruto.posicao,
    tipo: bruto.tipo,
    encontroId: idOuNull(bruto.encontroId),
    cenaId: idOuNull(bruto.cenaId),
    autor: autorDe(bruto.autor),
    em: instanteOuNull(bruto.em),
    dados: ehObjeto(bruto.dados) ? clonarJson(bruto.dados) ?? {} : {},
  };
}

/**
 * Os eventos canônicos de um lance (C-18), com o id de cada um. A posição é a do evento na lista do
 * lance, contando todos os tipos. O evento de tipo desconhecido não vira evento, mas ocupa a posição.
 */
export function eventosDoLance(lance, { encontroId = null, cenaId = null, autor = null, em = null } = {}) {
  const lista = Array.isArray(lance?.eventos) ? lance.eventos : [];
  const out = [];
  lista.forEach((e, posicao) => {
    const n = normalizarEvento({ ...(ehObjeto(e) ? e : {}), opId: lance?.opId, posicao, encontroId, cenaId, autor, em });
    if (n) out.push(n);
  });
  return out;
}

/* ============================================================ */
/* C-12: MACRO, EXECUÇÃO E PASSO                                 */
/* ============================================================ */

/**
 * O id da execução: a origem (id do evento, ou `opId` do clique na macro manual), mais o id e a
 * versão da macro. Volta null quando algo não vale.
 */
export function idDaExecucao(origem, macro) {
  const id = idMacroOuNull(macro?.id);
  const versao = macro?.versao;
  if (!idOuNull(origem, OPID_MAX) || !id || !Number.isInteger(versao) || versao < 1) return null;
  return `${origem}#${id}@${versao}`;
}

/** O `opId` de um passo, e do alvo dentro dele quando o passo age em cada alvo. */
export function opIdDoPasso(idExecucao, passo, alvo = null) {
  if (typeof idExecucao !== "string" || !/@\d+$/.test(idExecucao) || !Number.isInteger(passo) || passo < 0) return null;
  if (alvo === null) return `${idExecucao}:${passo}`;
  return Number.isInteger(alvo) && alvo >= 0 ? `${idExecucao}:${passo}:${alvo}` : null;
}

/** A condição de um passo Operar: `{ nome, forca?, rodadas?, sangramento? }`, ou null sem nome. */
export function condicaoDaMacro(b) {
  if (!ehObjeto(b) || typeof b.nome !== "string" || !b.nome.trim()) return null;
  const forca = opcao(b.forca, FORCAS_DA_CONDICAO, null);
  const rodadas = Number.isInteger(b.rodadas) && b.rodadas > 0 ? Math.min(b.rodadas, RODADAS_CONDICAO_MAX) : null;
  const sangramento = opcao(b.sangramento, FAIXAS_DE_SANGRAMENTO, null);
  return {
    nome: textoCurto(b.nome.trim(), NOME_CONDICAO_MAX),
    ...(forca ? { forca } : {}), ...(rodadas ? { rodadas } : {}), ...(sangramento ? { sangramento } : {}),
  };
}

/** A origem cabe no id de passo que a Sala grava? (`ORIGEM_DA_SALA`). */
export const origemDaSala = (origem) => typeof origem === "string" && ORIGEM_DA_SALA.test(origem);

function normalizarPassoDaMacro(bruto, indice, total) {
  if (!ehObjeto(bruto)) return null;
  const chaves = Object.keys(bruto);
  if (chaves.length !== 1) return null;
  const [tipo] = chaves;
  const b = ehObjeto(bruto[tipo]) ? bruto[tipo] : null;
  if (!b) return null;
  if (tipo === "escolher") {
    const escolha = opcao(b.tipo, TIPOS_ESCOLHA, null);
    if (!escolha) return null;
    let gabarito = null;
    if (escolha === "gabarito") {
      const forma = opcao(b.gabarito?.forma, FORMAS_GABARITO, null);
      const raio = b.gabarito?.raioM;
      if (!forma || !ehNumero(raio) || raio <= 0) return null;
      gabarito = { forma, raioM: Math.round(raio * 100) / 100 };
    }
    return { escolher: { tipo: escolha, gabarito } };
  }
  if (tipo === "rolar") {
    const formula = typeof b.formula === "string" && b.formula ? textoCurto(b.formula, FORMULA_MAX) : null;
    const uso = idOuNull(b.uso);
    if (!!formula === !!uso) return null;
    return { rolar: { formula, uso, porAlvo: b.porAlvo === true, ...(/^(ataque|dano):/.test(uso) ? { consumir: b.consumir !== false } : {}) } };
  }
  if (tipo === "operar") {
    const op = opcao(b.tipo, OPERACOES_DA_MACRO, null);
    if (!op || typeof b.valor !== "string" || !b.valor) return null;
    // Condição sem nome continua uma macro válida: o intérprete recusa com Operação Sem Dados, antes do primeiro passo.
    const condicao = op === "condicao" ? condicaoDaMacro(b.condicao) : null;
    return {
      operar: {
        tipo: op,
        valor: textoCurto(b.valor, TEXTO_MAX),
        tipoDano: idOuNull(b.tipoDano),
        porAlvo: b.porAlvo === true,
        ...(op === "condicao" ? { modo: opcao(b.modo, MODOS_CONDICAO_DA_MACRO, "adicionar"), condicao } : {}),
      },
    };
  }
  if (tipo === "se") {
    if (typeof b.condicao !== "string" || !b.condicao || !Number.isInteger(b.pular) || b.pular < 1) return null;
    // Pular além do fim é pular até o fim.
    return { se: { condicao: textoCurto(b.condicao, TEXTO_MAX), pular: Math.min(b.pular, Math.max(1, total - indice - 1)) } };
  }
  if (tipo === "registrar") {
    if (typeof b.texto !== "string" || !b.texto) return null;
    return { registrar: { texto: textoCurto(b.texto, TEXTO_MAX) } };
  }
  return null;
}

/**
 * Normaliza a macro: `{ id, nome, versao, gatilho, passos }`. Passos: Escolher (alvos, gabarito ou
 * token), Rolar (fórmula ou uso da ficha, uma vez ou por alvo), Operar (operação real, com o valor
 * em expressão da DSL de automação), Se (condição sobre o resultado, que pula os próximos `pular`
 * passos quando falsa) e Registrar. Volta null quando algo não vale.
 */
export function normalizarMacro(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idMacroOuNull(bruto.id);
  const versao = Number.isInteger(bruto.versao) && bruto.versao >= 1 ? bruto.versao : null;
  const gatilho = bruto.gatilho === GATILHO_MANUAL || TIPOS_EVENTO.includes(bruto.gatilho) ? bruto.gatilho : null;
  const brutos = Array.isArray(bruto.passos) ? bruto.passos : [];
  if (!id || !versao || !gatilho || brutos.length === 0 || brutos.length > PASSOS_MAX) return null;
  const passos = brutos.map((p, i) => normalizarPassoDaMacro(p, i, brutos.length));
  if (passos.some((p) => !p)) return null;
  return { id, nome: textoCurto(bruto.nome, 80), versao, gatilho, passos };
}

/** O registro de uma execução: os passos já gravados, com o resultado de cada um (dados da rolagem incluídos). */
export function normalizarExecucao(bruto) {
  if (!ehObjeto(bruto) || !idOuNull(bruto.idExecucao, OPID_MAX)) return null;
  const vistos = new Set();
  const passos = [];
  for (const p of Array.isArray(bruto.passos) ? bruto.passos : []) {
    if (!ehObjeto(p) || !idOuNull(p.opId, OPID_MAX) || vistos.has(p.opId)) continue;
    vistos.add(p.opId);
    passos.push({ opId: p.opId, resultado: clonarJson(p.resultado) ?? null });
  }
  return { idExecucao: bruto.idExecucao, passos };
}

/* ============================================================ */
/* C-13: EXTENSÃO DECLARATIVA                                    */
/* ============================================================ */

function listaPorId(lista, normalizar) {
  const vistos = new Set();
  const out = [];
  for (const bruto of Array.isArray(lista) ? lista : []) {
    const n = normalizar(bruto);
    if (!n || vistos.has(n.id)) continue;
    vistos.add(n.id);
    out.push(n);
  }
  return out;
}

const marcadorDe = (b) => {
  const id = ehObjeto(b) ? idMacroOuNull(b.id) : null;
  return id ? { id, nome: textoCurto(b.nome, 80), icone: shaOuNull(b.icone) } : null;
};
const gabaritoDe = (b) => {
  const id = ehObjeto(b) ? idMacroOuNull(b.id) : null;
  const forma = id ? opcao(b.forma, FORMAS_GABARITO, null) : null;
  if (!forma || !ehNumero(b.raioM) || b.raioM <= 0) return null;
  return { id, nome: textoCurto(b.nome, 80), forma, raioM: Math.round(b.raioM * 100) / 100 };
};
const tabelaDe = (b) => {
  const id = ehObjeto(b) ? idMacroOuNull(b.id) : null;
  if (!id) return null;
  const linhas = (Array.isArray(b.linhas) ? b.linhas : []).filter((l) => typeof l === "string").map((l) => textoCurto(l, TEXTO_MAX));
  return { id, nome: textoCurto(b.nome, 80), linhas };
};

/**
 * Normaliza a extensão: `{ id, nome, versao, autor, permissoes, conteudo }`, com versão semântica. As
 * cenas modelo são C-02 e chegam pelo normalizador passado (`{ cena }`), sem ele vêm copiadas.
 * Item de conteúdo inválido sai e o resto fica. Volta null sem id ou versão válidos.
 */
export function normalizarExtensao(bruto, { cena: normalizarCena = null } = {}) {
  if (!ehObjeto(bruto)) return null;
  const id = idMacroOuNull(bruto.id);
  const versao = typeof bruto.versao === "string" && VERSAO_EXTENSAO.test(bruto.versao) ? bruto.versao : null;
  if (!id || !versao) return null;
  const conteudo = ehObjeto(bruto.conteudo) ? bruto.conteudo : {};
  const publico = ehObjeto(conteudo.publico) ? conteudo.publico : {};
  const mestre = ehObjeto(conteudo.mestre) ? conteudo.mestre : {};
  const cenas = (Array.isArray(publico.cenas) ? publico.cenas : [])
    .map((c) => (typeof normalizarCena === "function" ? normalizarCena(c) : clonarJson(c) ?? null))
    .filter(Boolean);
  return {
    id,
    nome: textoCurto(bruto.nome, 80),
    versao,
    autor: typeof bruto.autor === "string" && bruto.autor ? textoCurto(bruto.autor, 80) : null,
    permissoes: PERMISSOES.filter((p) => Array.isArray(bruto.permissoes) && bruto.permissoes.includes(p)),
    conteudo: {
      publico: {
        marcadores: listaPorId(publico.marcadores, marcadorDe),
        gabaritos: listaPorId(publico.gabaritos, gabaritoDe),
        cenas,
        tabelas: listaPorId(publico.tabelas, tabelaDe),
      },
      mestre: { macros: listaPorId(mestre.macros, normalizarMacro) },
    },
  };
}

/**
 * O que a extensão pede sem declarar no manifesto. Macro de evento sem `ouvirEventos`, ou qualquer
 * macro sem `criarMacros`, faz T-47 recusar a extensão (seção 3.10).
 */
export function permissoesFaltando(extensao) {
  const tem = new Set(Array.isArray(extensao?.permissoes) ? extensao.permissoes : []);
  const macros = Array.isArray(extensao?.conteudo?.mestre?.macros) ? extensao.conteudo.mestre.macros : [];
  const faltam = [];
  if (macros.length && !tem.has("criarMacros")) faltam.push("criarMacros");
  if (macros.some((m) => m.gatilho !== GATILHO_MANUAL) && !tem.has("ouvirEventos")) faltam.push("ouvirEventos");
  return faltam;
}

/** A extensão cabe nos 256 KB da Sala? */
export function medirExtensao(extensao) {
  const bytes = bytesUtf8(JSON.stringify(extensao ?? null));
  return { bytes, cabe: bytes <= TETO_EXTENSAO_BYTES };
}

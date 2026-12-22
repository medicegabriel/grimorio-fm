/* VTT dos Encontros, CONTRATO C-01 (a chave do VTT de um Encontro) e C-09 (movimento e trilha).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.4, 4.2, 4.4 e 4.6.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa a chave é T-04 (o gancho do
   Encontro), e T-05, T-13, T-14, T-18, T-31 e T-58 usam. Mudar a forma daqui pede versão nova do
   contrato e o acordo dessas tarefas (seção 6.3).

   A chave mora em `afty_vtt_v1:<encontroId>`, FORA do item do Encontro: o `normalizarCombatente` e
   o `normalizarEncontro` de modelo.js refazem o combatente e o `config` só com os campos que conhecem,
   e um build antigo apagaria o que o VTT pusesse lá (achado da seção 1.4).

   CAMPO DESCONHECIDO É GUARDADO. Pela mesma razão do achado, este normalizador copia como veio toda
   chave que não conhece, no topo e em cada elemento (token, avulso, configurações, movimento da
   trilha). Um build depois do piso (T-62) que regrava a chave não apaga o campo que um build mais
   novo escreveu. Valor desconhecido num campo conhecido volta ao padrão. A chave `__proto__` é
   descartada sempre, para o JSON da nuvem ou de um arquivo não mexer no protótipo.

   VERSÃO MAIS NOVA não é tocada: `normalizarChaveVtt` devolve a cópia como veio, e `versaoFutura`
   diz que quem grava (T-04) não pode escrever por cima.

   TETO: 200.000 caracteres, medidos como a nuvem pessoal mede (`JSON.stringify(...).length`, contra
   o LIMITE_LINHA de src/nuvem/nuvem-sync.js). Passar do teto RECUSA a gravação, nunca corta.

   TRILHA (C-09): a seção 4.4 manda uma trilha de 50 movimentos por Encontro, e a forma da C-01 não
   tinha onde guardá-la. Ela mora aqui, no campo `trilha`, porque nada do VTT entra no Encontro nem
   no combatente. A mais nova vem primeiro, como a `pilhaDoMestre`. */

export const VERSAO_CHAVE_VTT = 1;
export const PREFIXO_CHAVE_VTT = "afty_vtt_v1:";
export const TETO_CHAVE_VTT = 200_000;

/** Movimentos guardados na trilha de um Encontro (seção 4.4, C-09). */
export const TRILHA_MAX = 50;
/** Pontos de passagem de um movimento. Teto novo de T-03: 50 movimentos no teto cabem folgados nos 200.000. */
export const CAMINHO_MAX = 64;

/** O tamanho de um id de combatente, cena, piso ou avulso. A chave inteira fica abaixo dos 300 de `chaves_nome`. */
export const ID_MAX = 128;
/** Remoções versionadas mantidas por chave. As mais antigas saem primeiro. */
export const REMOVIDOS_MAX = 500;

export function normalizarRemovidos(bruto) {
  const removidos = {};
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return removidos;
  for (const [id, r] of Object.entries(bruto)) {
    if (id === "__proto__" || !id || id.length > ID_MAX || !Number.isInteger(r?.versao) || r.versao < 1) continue;
    removidos[id] = { versao: r.versao, em: Number.isInteger(r.em) && r.em >= 0 ? r.em : null };
  }
  return removidos;
}

export function limitarRemovidos(removidos) {
  return Object.entries(removidos)
    .sort(([, a], [, b]) => (b.em ?? 0) - (a.em ?? 0) || b.versao - a.versao)
    .slice(0, REMOVIDOS_MAX);
}

/** O `opId` cresce com a macro (`<evento>#<macro>@<versao>:<passo>:<alvo>`), por isso o teto é maior. */
export const OPID_MAX = 512;

export const MODO_MOVIMENTO = Object.freeze({ LIVRE: "livre", NA_VEZ: "naVez", APROVACAO: "aprovacao" });
export const LIMITAR_DESLOCAMENTO = Object.freeze({ NAO: "nao", SUGERIR: "sugerir", AUTOMATICO: "automatico" });
export const DIAGONAL = Object.freeze({ CHEBYSHEV: "chebyshev", ALTERNADA: "alternada", EUCLIDIANA: "euclidiana" });
export const MODO_AUTOMACAO = Object.freeze({ DESLIGADO: "desligado", SUGERIR: "sugerir", AUTOMATICO: "automatico" });
/** Cópia de C-08 (contrato-espaco.js). O assert confere as duas listas. */
export const TAMANHOS = Object.freeze(["minusculo", "pequeno", "medio", "grande", "enorme", "colossal"]);
/** Cópia de PAPEL de encontros/modelo.js. O assert confere contra o texto de lá. */
export const PAPEIS_DO_AUTOR = Object.freeze(["mestre", "jogador", "espectador", "sistema"]);

const MODOS_MOVIMENTO = Object.values(MODO_MOVIMENTO);
const LIMITES = Object.values(LIMITAR_DESLOCAMENTO);
const DIAGONAIS = Object.values(DIAGONAL);
const MODOS_AUTOMACAO = Object.values(MODO_AUTOMACAO);

/* Os padrões vêm das decisões do autor (seção 7). D-13 pede Livre fora da luta e Só na Vez na luta,
   e a tabela da seção 2.6 já faz todo modo mover fora da luta: por isso o padrão é `naVez`. D-01 dá
   Chebyshev, D-08 dá Sugerir ao Revelar ao Ser Visto e D-17 usa Visão Individual. O Limitar ao
   Deslocamento não tem padrão no plano, e fica desligado (a régua só informa). */
export const PADRAO_MOVIMENTO = Object.freeze({
  modo: MODO_MOVIMENTO.NA_VEZ, limitar: LIMITAR_DESLOCAMENTO.NAO, diagonal: DIAGONAL.CHEBYSHEV,
});
export const PADRAO_VISAO = Object.freeze({ revelarAoSerVisto: MODO_AUTOMACAO.SUGERIR, compartilhadaEntreJogadores: false });

/* ============================================================ */
/* UTILIDADES (copiadas em cada folha, que não importa nada)     */
/* ============================================================ */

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

/** O que o objeto traz além dos campos conhecidos, copiado como veio. */
function extrasDe(bruto, conhecidos) {
  const out = {};
  for (const k of Object.keys(bruto)) {
    if (k === "__proto__" || conhecidos.includes(k)) continue;
    const v = clonarJson(bruto[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const idOuNull = (v, max = ID_MAX) => (typeof v === "string" && v.length > 0 && v.length <= max && v !== "__proto__" ? v : null);

/* Posição em px da imagem base, com duas casas. Arredondar duas vezes dá o mesmo. */
const coordOuNull = (v) => {
  if (!ehNumero(v)) return null;
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
};

const inteiroOuNull = (v, min = 0) => (Number.isInteger(v) && v >= min ? v : null);
const instanteOuNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 8.64e15 ? v : null);
const opcao = (v, lista, padrao) => (lista.includes(v) ? v : padrao);
const SHA256 = /^[0-9a-f]{64}$/;
const shaOuNull = (v) => (typeof v === "string" && SHA256.test(v.toLowerCase()) ? v.toLowerCase() : null);

/** Mapa de id para valor, com o valor passado pelo normalizador e a chave `__proto__` fora. */
function mapaDe(bruto, normalizarValor) {
  const out = {};
  if (!ehObjeto(bruto)) return out;
  for (const k of Object.keys(bruto)) {
    if (!idOuNull(k)) continue;
    const v = normalizarValor(bruto[k]);
    if (v !== null && v !== undefined) out[k] = v;
  }
  return out;
}

const contasDe = (v) => [...new Set((Array.isArray(v) ? v : []).filter((c) => idOuNull(c)))];

/* ============================================================ */
/* CHAVE                                                         */
/* ============================================================ */

export const chaveDoVtt = (encontroId) => (idOuNull(encontroId) ? `${PREFIXO_CHAVE_VTT}${encontroId}` : null);

export function encontroDaChave(chave) {
  if (typeof chave !== "string" || !chave.startsWith(PREFIXO_CHAVE_VTT)) return null;
  return idOuNull(chave.slice(PREFIXO_CHAVE_VTT.length));
}

/* ============================================================ */
/* TOKEN E AVULSO                                                */
/* ============================================================ */

const CAMPOS_TOKEN = ["cenaId", "piso", "x", "y", "elevacao", "escondido", "tamanhoManual", "luzId", "versao"];

/**
 * Um token, guardado em `tokens[combatenteId]`. Sem cena ou sem posição ele não existe (volta null),
 * e o combatente vai para a bandeja. `piso` null é o primeiro piso da cena. `versao` é a do token,
 * a que decide a fusão entre aparelhos (seção 4.6).
 */
export function normalizarToken(bruto) {
  if (!ehObjeto(bruto)) return null;
  const cenaId = idOuNull(bruto.cenaId);
  const x = coordOuNull(bruto.x);
  const y = coordOuNull(bruto.y);
  if (!cenaId || x === null || y === null) return null;
  return {
    cenaId,
    piso: idOuNull(bruto.piso),
    x,
    y,
    elevacao: coordOuNull(bruto.elevacao) ?? 0,
    escondido: bruto.escondido === true,
    tamanhoManual: opcao(bruto.tamanhoManual, TAMANHOS, null),
    luzId: idOuNull(bruto.luzId),
    versao: inteiroOuNull(bruto.versao) ?? 0,
    ...extrasDe(bruto, CAMPOS_TOKEN),
  };
}

const CAMPOS_AVULSO = ["id", "cenaId", "piso", "x", "y", "midia", "nome", "escala"];

/** Imagem solta no mapa, sem combatente. */
export function normalizarAvulso(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const cenaId = idOuNull(bruto.cenaId);
  const x = coordOuNull(bruto.x);
  const y = coordOuNull(bruto.y);
  if (!id || !cenaId || x === null || y === null) return null;
  const escala = coordOuNull(bruto.escala);
  return {
    id,
    cenaId,
    piso: idOuNull(bruto.piso),
    x,
    y,
    midia: shaOuNull(bruto.midia),
    nome: typeof bruto.nome === "string" ? bruto.nome : "",
    escala: escala !== null && escala > 0 ? escala : 1,
    ...extrasDe(bruto, CAMPOS_AVULSO),
  };
}

/* ============================================================ */
/* MOVIMENTO E TRILHA (C-09)                                     */
/* ============================================================ */

const CAMPOS_POSICAO = ["cenaId", "piso", "x", "y"];

export function normalizarPosicao(bruto) {
  if (!ehObjeto(bruto)) return null;
  const cenaId = idOuNull(bruto.cenaId);
  const x = coordOuNull(bruto.x);
  const y = coordOuNull(bruto.y);
  if (!cenaId || x === null || y === null) return null;
  return { cenaId, piso: idOuNull(bruto.piso), x, y, ...extrasDe(bruto, CAMPOS_POSICAO) };
}

const pontoOuNull = (p) => {
  if (!Array.isArray(p) || p.length !== 2) return null;
  const x = coordOuNull(p[0]);
  const y = coordOuNull(p[1]);
  return x === null || y === null ? null : [x, y];
};

/** O autor, como `normalizarAutor` de modelo.js: papel desconhecido vira espectador. */
export function normalizarAutorDoMovimento(bruto) {
  return {
    conta: idOuNull(bruto?.conta),
    papel: opcao(bruto?.papel, PAPEIS_DO_AUTOR, "espectador"),
    combatente: idOuNull(bruto?.combatente),
  };
}

const CAMPOS_MOVIMENTO = ["opId", "tokenId", "de", "para", "caminho", "custoM", "autor", "modo", "publico", "em", "desfeito"];

/**
 * Um movimento (C-09). O caminho com mais de CAMINHO_MAX pontos é recusado inteiro (volta null),
 * porque cortar o meio de um caminho mudaria o que ele atravessa. Quem grava (T-14) simplifica antes.
 * `publico` são as contas que leem o movimento na Sala (os Mestres e quem controlava o token), e
 * fica vazio fora da Sala.
 */
export function normalizarMovimento(bruto) {
  if (!ehObjeto(bruto)) return null;
  const opId = idOuNull(bruto.opId, OPID_MAX);
  const tokenId = idOuNull(bruto.tokenId);
  const de = normalizarPosicao(bruto.de);
  const para = normalizarPosicao(bruto.para);
  if (!opId || !tokenId || !de || !para) return null;
  const caminho = (Array.isArray(bruto.caminho) ? bruto.caminho : []).map(pontoOuNull).filter(Boolean);
  if (caminho.length > CAMINHO_MAX) return null;
  const custo = coordOuNull(bruto.custoM);
  return {
    opId,
    tokenId,
    de,
    para,
    caminho,
    custoM: custo !== null && custo >= 0 ? custo : null,
    autor: normalizarAutorDoMovimento(bruto.autor),
    modo: opcao(bruto.modo, MODOS_MOVIMENTO, null),
    publico: contasDe(bruto.publico),
    em: instanteOuNull(bruto.em),
    desfeito: bruto.desfeito === true,
    ...extrasDe(bruto, CAMPOS_MOVIMENTO),
  };
}

/** A trilha: o mais novo primeiro, um por `opId` (o reenvio não duplica) e no máximo TRILHA_MAX. */
export function normalizarTrilha(lista) {
  const vistos = new Set();
  const out = [];
  for (const m of Array.isArray(lista) ? lista : []) {
    const n = normalizarMovimento(m);
    if (!n || vistos.has(n.opId)) continue;
    vistos.add(n.opId);
    out.push(n);
    if (out.length === TRILHA_MAX) break;
  }
  return out;
}

/** Acrescenta um movimento no topo da trilha. O mesmo `opId` troca o que estava, e o mais velho sai no teto. */
export function acrescentarNaTrilha(trilha, movimento) {
  const n = normalizarMovimento(movimento);
  const atual = normalizarTrilha(trilha);
  if (!n) return atual;
  return [n, ...atual.filter((m) => m.opId !== n.opId)].slice(0, TRILHA_MAX);
}

/* ============================================================ */
/* CONFIGURAÇÃO DA MESA                                          */
/* ============================================================ */

const CAMPOS_CONF_MOVIMENTO = ["modo", "limitar", "diagonal", "excecoes", "armas", "invocadores"];

/** Modo, limite e diagonal da mesa. `excecoes` é o modo por token (`{ [combatenteId]: modo }`). */
export function normalizarConfMovimento(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  return {
    modo: opcao(b.modo, MODOS_MOVIMENTO, PADRAO_MOVIMENTO.modo),
    limitar: opcao(b.limitar, LIMITES, PADRAO_MOVIMENTO.limitar),
    diagonal: opcao(b.diagonal, DIAGONAIS, PADRAO_MOVIMENTO.diagonal),
    excecoes: mapaDe(b.excecoes, (v) => opcao(v, MODOS_MOVIMENTO, null)),
    ...(ehObjeto(b.armas) && { armas: mapaDe(b.armas, (v) => typeof v === "string" && /^(linha|acao):[A-Za-z0-9_.:-]{1,120}$/.test(v) ? v : null) }),
    ...(ehObjeto(b.invocadores) && { invocadores: mapaDe(b.invocadores, (v) => idOuNull(v)) }),
    ...extrasDe(b, CAMPOS_CONF_MOVIMENTO),
  };
}

const CAMPOS_CONF_AUTOMACAO = ["pausada", "itens", "excecoes"];

/**
 * A automação da mesa. `itens` é o modo de cada item do catálogo de T-37 (`{ [chave]: modo }`), e a
 * chave de item que este build não conhece fica, para não apagar o item de um build mais novo.
 * `excecoes` é a Exceção por Ação, por combatente e por uso: `{ [combatenteId]: { [usoId]: modo } }`.
 */
export function normalizarConfAutomacao(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  const modo = (v) => opcao(v, MODOS_AUTOMACAO, null);
  return {
    pausada: b.pausada === true,
    itens: mapaDe(b.itens, modo),
    excecoes: mapaDe(b.excecoes, (porUso) => {
      const m = mapaDe(porUso, modo);
      return Object.keys(m).length ? m : null;
    }),
    ...extrasDe(b, CAMPOS_CONF_AUTOMACAO),
  };
}

const CAMPOS_CONF_VISAO = ["revelarAoSerVisto", "compartilhadaEntreJogadores"];

export function normalizarConfVisao(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  return {
    revelarAoSerVisto: opcao(b.revelarAoSerVisto, MODOS_AUTOMACAO, PADRAO_VISAO.revelarAoSerVisto),
    compartilhadaEntreJogadores: typeof b.compartilhadaEntreJogadores === "boolean"
      ? b.compartilhadaEntreJogadores : PADRAO_VISAO.compartilhadaEntreJogadores,
    ...extrasDe(b, CAMPOS_CONF_VISAO),
  };
}

/* ============================================================ */
/* A CHAVE INTEIRA                                               */
/* ============================================================ */

const CAMPOS_CHAVE = ["versao", "encontroId", "cenaAtiva", "tokens", "avulsos", "movimento", "automacao", "visao", "trilha", "removidos"];

/** A chave nova de um Encontro, já normalizada. */
export const criarChaveVtt = (encontroId) => normalizarChaveVtt({ encontroId });

/** A chave veio de um build mais novo? Quem grava não escreve por cima dela. */
export const versaoFutura = (chave) => ehObjeto(chave) && Number.isInteger(chave.versao) && chave.versao > VERSAO_CHAVE_VTT;

/**
 * Normaliza a chave do VTT. Volta null quando não é objeto ou não tem Encontro (nem no valor nem em
 * `opcoes.encontroId`). Idempotente: normalizar o resultado de novo dá o mesmo.
 */
export function normalizarChaveVtt(bruto, { encontroId: doEncontro = null } = {}) {
  if (!ehObjeto(bruto)) return null;
  if (versaoFutura(bruto)) return clonarJson(bruto);
  const encontroId = idOuNull(bruto.encontroId) ?? idOuNull(doEncontro);
  if (!encontroId) return null;
  const avulsos = [];
  const idsAvulsos = new Set();
  for (const a of Array.isArray(bruto.avulsos) ? bruto.avulsos : []) {
    const n = normalizarAvulso(a);
    if (!n || idsAvulsos.has(n.id)) continue;
    idsAvulsos.add(n.id);
    avulsos.push(n);
  }
  const removidos = limitarRemovidos(normalizarRemovidos(bruto.removidos));
  return {
    versao: VERSAO_CHAVE_VTT,
    encontroId,
    cenaAtiva: idOuNull(bruto.cenaAtiva),
    tokens: mapaDe(bruto.tokens, normalizarToken),
    avulsos,
    movimento: normalizarConfMovimento(bruto.movimento),
    automacao: normalizarConfAutomacao(bruto.automacao),
    visao: normalizarConfVisao(bruto.visao),
    trilha: normalizarTrilha(bruto.trilha),
    ...(removidos.length ? { removidos: Object.fromEntries(removidos) } : {}),
    ...extrasDe(bruto, CAMPOS_CHAVE),
  };
}

/**
 * Os tokens que valem para a lista de combatentes de agora, e a bandeja. Token de combatente que não
 * existe mais é ignorado (seção 4.4), e o combatente sem token vai para a bandeja, na ordem da lista.
 */
export function tokensDoEncontro(chave, idsDosCombatentes) {
  const ids = (Array.isArray(idsDosCombatentes) ? idsDosCombatentes : []).filter((id) => idOuNull(id));
  const tokens = ehObjeto(chave?.tokens) ? chave.tokens : {};
  const validos = {};
  const bandeja = [];
  for (const id of ids) {
    if (Object.prototype.hasOwnProperty.call(tokens, id)) validos[id] = tokens[id];
    else bandeja.push(id);
  }
  return { tokens: validos, bandeja };
}

/**
 * A chave sem o que é de combatente que saiu (tokens e exceções), para a próxima gravação
 * (seção 4.6, Token Órfão). A cena não muda: luz presa a token é de T-16.
 */
export function semOrfaos(chave, idsDosCombatentes) {
  const n = normalizarChaveVtt(chave);
  if (!n || versaoFutura(n)) return n;
  const vivos = new Set((Array.isArray(idsDosCombatentes) ? idsDosCombatentes : []).filter((id) => idOuNull(id)));
  const filtrar = (mapa) => Object.fromEntries(Object.entries(mapa).filter(([id]) => vivos.has(id)));
  return {
    ...n,
    tokens: filtrar(n.tokens),
    movimento: {
      ...n.movimento, excecoes: filtrar(n.movimento.excecoes),
      ...(n.movimento.armas && { armas: filtrar(n.movimento.armas) }),
      ...(n.movimento.invocadores && { invocadores: Object.fromEntries(Object.entries(filtrar(n.movimento.invocadores))
        .filter(([id, dono]) => id !== dono && vivos.has(dono))) }),
    },
    automacao: { ...n.automacao, excecoes: filtrar(n.automacao.excecoes) },
  };
}

/** Quantos caracteres a chave ocupa na nuvem pessoal, e se cabe no teto. */
export function medirChaveVtt(chave) {
  const caracteres = JSON.stringify(chave ?? null).length;
  return { caracteres, cabe: caracteres <= TETO_CHAVE_VTT };
}

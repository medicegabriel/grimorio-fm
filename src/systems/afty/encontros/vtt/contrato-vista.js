/* VTT dos Encontros, CONTRATOS C-16 (a vista de um participante) e C-17 (o lote de vistas).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.5, 4.3, 4.9 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa a vista é T-54
   (`projetarVista`, função pura), e o lote é de T-28 (`gravar_vistas`). T-55 e T-69 usam. As duas
   moram juntas porque cada item do lote leva a vista inteira.

   O aparelho do jogador recebe exatamente o que a tela dele mostra (seção 4.9), então a vista é uma
   forma FECHADA: CAMPO DESCONHECIDO SAI, em todo nível. Porta secreta nunca chega como porta, só
   como parede, e por isso a porta da vista não tem o campo `secreta`.

   ARREDONDAMENTO FIXO (a mesma entrada dá a mesma saída no projetor e na Prévia de Jogador): a
   geometria da área (polígono e segmentos recortados) em px inteiros, e a posição dos tokens com
   duas casas, como na chave do VTT. Um token fora da vista é a linha com `x` e `y` nulos, nunca
   apagada (C-17).

   O que T-03 acrescentou à forma da seção 4.4: `paredes` nos elementos (a geometria recortada da
   borda, que a seção 4.9 manda nos elementos da área), `regrasDeMovimento` na área (a Diagonal e o Limitar ao
   Deslocamento da mesa, para a régua e o arrasto de quem joga, A35), a `lembranca` em cada item do lote (o que só os Mestres
   leem de volta, A11 e A33: nunca entra na área) e `epoca` em cada item do lote (a época da conta
   usada no cálculo, que `gravar_vistas` confere, seção 4.9). E a forma da memória, que a seção 3.5
   chama de conjunto de células: faixas de células por linha. */

export const PAPEIS_PROJETADOS = Object.freeze(["jogador", "espectador"]);
/** Cópia das faixas de src/nuvem/sala-projecao.js (a Barra de Vida). O assert confere. */
export const FAIXAS = Object.freeze(["inteira", "acima_da_metade", "ate_a_metade", "ate_um_quarto", "caida"]);
export const ESTADOS_PORTA = Object.freeze(["aberta", "fechada", "trancada"]);
/** Cópia de DIAGONAL e LIMITAR_DESLOCAMENTO (contrato-chave.js), com o padrão primeiro. O assert confere. */
export const DIAGONAIS_DA_VISTA = Object.freeze(["chebyshev", "alternada", "euclidiana"]);
export const LIMITES_DA_VISTA = Object.freeze(["nao", "sugerir", "automatico"]);
export const TIPOS_FORMA = Object.freeze(["poligono", "retangulo", "circulo"]);

/** Os tetos de `sala_vista_area`, `sala_acesso_blocos` e `sala_vista_tokens` (seção 4.3), em bytes do JSON. */
export const TETOS_VISTA = Object.freeze({
  poligonoBytes: 16 * 1024,
  memoriaBytes: 32 * 1024,
  elementosBytes: 128 * 1024,
  blocos: 64,
  tokens: 500,
});
/** A memória de exploração fora da Sala, no aparelho (seção 4.2): 64 KB por cena e piso. */
export const TETO_MEMORIA_LOCAL_BYTES = 64 * 1024;
export const RECUSA_VISTA_VELHA = "Vista Velha";

const ID_MAX = 128;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const idOuNull = (v) => (typeof v === "string" && v.length > 0 && v.length <= ID_MAX && v !== "__proto__" ? v : null);
const opcao = (v, lista, padrao) => (lista.includes(v) ? v : padrao);
const SHA256 = /^[0-9a-f]{64}$/;
const shaOuNull = (v) => (typeof v === "string" && SHA256.test(v.toLowerCase()) ? v.toLowerCase() : null);
const COR = /^#[0-9a-f]{6}$/;
const corOuNull = (v) => (typeof v === "string" && COR.test(v.toLowerCase()) ? v.toLowerCase() : null);
const bytesUtf8 = (texto) => new TextEncoder().encode(texto).length;

const inteiroPx = (v) => {
  if (!ehNumero(v)) return null;
  const r = Math.round(v);
  return r === 0 ? 0 : r;
};
const duasCasas = (v) => {
  if (!ehNumero(v)) return null;
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
};
const pontoPx = (p) => {
  if (!Array.isArray(p) || p.length !== 2) return null;
  const x = inteiroPx(p[0]);
  const y = inteiroPx(p[1]);
  return x === null || y === null ? null : [x, y];
};
const naoNegativoInteiro = (v) => (Number.isInteger(v) && v >= 0 ? v : null);
const listaDeIds = (v) => [...new Set((Array.isArray(v) ? v : []).filter((id) => idOuNull(id)))];

/* ============================================================ */
/* ENTRADA DE projetarVista                                      */
/* ============================================================ */

/** O participante: conta, papel (jogador ou espectador, o Mestre não é projetado) e os combatentes que controla. */
export function normalizarParticipante(bruto) {
  if (!ehObjeto(bruto)) return null;
  const conta = idOuNull(bruto.conta);
  const papel = opcao(bruto.papel, PAPEIS_PROJETADOS, null);
  if (!conta || !papel) return null;
  return { conta, papel, controla: papel === "espectador" ? [] : listaDeIds(bruto.controla) };
}

/** As opções: Visão Compartilhada (D-17, desligada), a memória anterior e a versão do algoritmo. */
export function normalizarOpcoesDaVista(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  return {
    visaoCompartilhada: b.visaoCompartilhada === true,
    memoriaAnterior: normalizarMemoria(b.memoriaAnterior),
    versaoAlgoritmo: Number.isInteger(b.versaoAlgoritmo) && b.versaoAlgoritmo >= 1 ? b.versaoAlgoritmo : 1,
  };
}

/* ============================================================ */
/* SAÍDA: ÁREA, MEMÓRIA, ELEMENTOS, TOKENS E BLOCOS              */
/* ============================================================ */

/**
 * O polígono da área visível A: uma lista de anéis, cada um com 3 pontos ou mais, em px inteiros,
 * preenchidos pela regra par e ímpar (um anel dentro de outro é buraco).
 */
export function normalizarPoligono(bruto) {
  const out = [];
  for (const anel of Array.isArray(bruto) ? bruto : []) {
    const pontos = (Array.isArray(anel) ? anel : []).map(pontoPx).filter(Boolean);
    if (pontos.length >= 3) out.push(pontos);
  }
  return out;
}

/**
 * A memória M: `{ celulaPx, faixas }`, em que cada faixa `[linha, colunaInicial, colunaFinal]` marca as
 * células vistas de uma linha, com as duas pontas incluídas. As faixas saem ordenadas e fundidas,
 * então a mesma memória tem um texto só.
 */
export function normalizarMemoria(bruto) {
  if (!ehObjeto(bruto) || !Number.isInteger(bruto.celulaPx) || bruto.celulaPx < 1) return null;
  const faixas = (Array.isArray(bruto.faixas) ? bruto.faixas : [])
    .filter((f) => Array.isArray(f) && f.length === 3 && f.every((n) => Number.isInteger(n) && n >= 0) && f[1] <= f[2])
    .map((f) => [f[0], f[1], f[2]])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const fundidas = [];
  for (const f of faixas) {
    const ultima = fundidas[fundidas.length - 1];
    if (ultima && ultima[0] === f[0] && f[1] <= ultima[2] + 1) ultima[2] = Math.max(ultima[2], f[2]);
    else fundidas.push(f);
  }
  return { celulaPx: bruto.celulaPx, faixas: fundidas };
}

/* A grade dos blocos da imagem (`gradeDaMidia`), em px da cena (T-32). Só entra quando o projetor a conhece. */
function gradeDosBlocos(b) {
  if (!ehObjeto(b) || !ehNumero(b.x) || !ehNumero(b.y) || !ehNumero(b.pxPorBloco) || !(b.pxPorBloco > 0)) return {};
  const quantos = (v) => Number.isInteger(v) && v >= 1 && v <= 8;
  return { blocos: { x: b.x, y: b.y, pxPorBloco: b.pxPorBloco,
    ...(quantos(b.colunas) && quantos(b.linhas) ? { colunas: b.colunas, linhas: b.linhas } : {}) } };
}

function cabecalhoDe(b) {
  if (!ehObjeto(b)) return null;
  const cenaId = idOuNull(b.cenaId);
  if (!cenaId) return null;
  const g = ehObjeto(b.grade) ? b.grade : {};
  const amb = ehObjeto(b.ambiente) ? b.ambiente : {};
  return {
    cenaId,
    piso: idOuNull(b.piso),
    nome: typeof b.nome === "string" ? b.nome : "",
    grade: {
      tipo: opcao(g.tipo, ["quadrada", "hexColunas", "hexLinhas", "livre"], "quadrada"),
      celulaPx: duasCasas(g.celulaPx),
      deslocX: duasCasas(g.deslocX) ?? 0,
      deslocY: duasCasas(g.deslocY) ?? 0,
      metrosPorCelula: duasCasas(g.metrosPorCelula) ?? 1.5,
    },
    ambiente: {
      luz: opcao(amb.luz, ["plena", "penumbra", "escuridao"], "plena"),
      cor: corOuNull(amb.cor),
    },
    largura: Number.isInteger(b.largura) && b.largura >= 1 ? b.largura : null,
    altura: Number.isInteger(b.altura) && b.altura >= 1 ? b.altura : null,
    ...gradeDosBlocos(b.blocos),
  };
}

function segmentoDe(b) {
  const a = pontoPx(b?.a);
  const c = pontoPx(b?.b);
  return a && c && (a[0] !== c[0] || a[1] !== c[1]) ? { a, b: c } : null;
}

function listaDe(bruto, normalizar) {
  return (Array.isArray(bruto) ? bruto : []).map(normalizar).filter(Boolean);
}

/** Os elementos da área: cabeçalho da cena, paredes recortadas, portas, luzes, regiões públicas e notas. */
export function normalizarElementos(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  return {
    cabecalho: cabecalhoDe(b.cabecalho),
    paredes: listaDe(b.paredes, (p) => {
      const s = segmentoDe(p);
      return s ? { ...s, visao: opcao(p.visao, ["nao", "sim", "limitada"], "sim") } : null;
    }),
    portas: listaDe(b.portas, (p) => {
      const id = idOuNull(p?.id);
      const s = segmentoDe(p);
      return id && s ? { id, ...s, estado: opcao(p.estado, ESTADOS_PORTA, "fechada") } : null;
    }),
    luzes: listaDe(b.luzes, (l) => {
      const id = idOuNull(l?.id);
      if (!id) return null;
      const claro = Math.max(0, duasCasas(l.raioClaroM) ?? 0);
      return {
        id,
        x: inteiroPx(l.x) ?? 0,
        y: inteiroPx(l.y) ?? 0,
        raioClaroM: claro,
        raioPenumbraM: Math.max(claro, duasCasas(l.raioPenumbraM) ?? 0),
        cor: corOuNull(l.cor) ?? "#ffffff",
        intensidade: Math.min(1, Math.max(0, duasCasas(l.intensidade) ?? 1)),
      };
    }),
    regioes: listaDe(b.regioes, (r) => {
      const id = idOuNull(r?.id);
      const tipo = opcao(r?.forma?.tipo, TIPOS_FORMA, null);
      const pontos = listaDe(r?.forma?.pontos, pontoPx);
      const ok = tipo === "poligono" ? pontos.length >= 3 : pontos.length === 2;
      const comportamento = opcao(r?.comportamento, ["terrenoDificil", "passagem", "escuridao"], null);
      return id && tipo && ok && comportamento ? { id, forma: { tipo, pontos }, comportamento } : null;
    }),
    notas: listaDe(b.notas, (n) => {
      const id = idOuNull(n?.id);
      const solta = (n?.x ?? null) === null && (n?.y ?? null) === null; // sem alfinete
      const x = solta ? null : duasCasas(n?.x);
      const y = solta ? null : duasCasas(n?.y);
      if (!id || (!solta && (x === null || y === null))) return null;
      return { id, x, y, titulo: typeof n.titulo === "string" ? n.titulo : "", texto: typeof n.texto === "string" ? n.texto : "" };
    }),
  };
}

/**
 * A barra de um token na vista: null (Só Nome), a faixa (Barra de Vida) ou a Vida exata (Aberta e
 * personagem), como a ordem já corta hoje (`resumo_por_visao`).
 */
function barraDe(b) {
  if (!ehObjeto(b)) return null;
  if (FAIXAS.includes(b.faixa)) return { faixa: b.faixa };
  if (Number.isInteger(b.pv) && Number.isInteger(b.pvMax) && b.pvMax >= 0) return { pv: b.pv, pvMax: b.pvMax };
  return null;
}

/** Um token da vista. Fora da vista, `x` e `y` são nulos juntos. */
export function normalizarTokenDaVista(bruto) {
  if (!ehObjeto(bruto)) return null;
  const combatenteId = idOuNull(bruto.combatenteId);
  if (!combatenteId) return null;
  let x = duasCasas(bruto.x);
  let y = duasCasas(bruto.y);
  if (x === null || y === null) x = y = null;
  return {
    combatenteId,
    x,
    y,
    elevacao: x === null ? null : duasCasas(bruto.elevacao) ?? 0,
    nome: typeof bruto.nome === "string" ? bruto.nome : null,
    barra: x === null ? null : barraDe(bruto.barra),
    retrato: x === null ? null : shaOuNull(bruto.retrato),
  };
}

function tokensDe(bruto) {
  const vistos = new Set();
  const out = [];
  for (const t of Array.isArray(bruto) ? bruto : []) {
    const n = normalizarTokenDaVista(t);
    if (!n || vistos.has(n.combatenteId)) continue;
    vistos.add(n.combatenteId);
    out.push(n);
  }
  return out;
}

const blocosDe = (bruto) => [...new Set((Array.isArray(bruto) ? bruto : []).filter((i) => naoNegativoInteiro(i) !== null))]
  .sort((a, b) => a - b);

/** As regras da mesa que o movimento de quem joga segue, ou null quando a linha não as traz (build anterior). */
export function normalizarRegrasDeMovimento(bruto) {
  if (!ehObjeto(bruto)) return null;
  return {
    diagonal: opcao(bruto.diagonal, DIAGONAIS_DA_VISTA, DIAGONAIS_DA_VISTA[0]),
    limitarAoDeslocamento: opcao(bruto.limitarAoDeslocamento, LIMITES_DA_VISTA, LIMITES_DA_VISTA[0]),
  };
}

const portasLembradas = (v) => listaDe(v, (p) => {
  const id = idOuNull(p?.id);
  return id ? { id, estado: opcao(p.estado, ESTADOS_PORTA, "fechada") } : null;
});

/**
 * O que o projetor guarda para si: as portas como a conta as viu por último, e `propria` (`{ memoria, portas }`), o que ela viu
 * com os próprios personagens. `propria` null: não se sabe, e a perda do que se via pelos outros esquece tudo.
 */
export function normalizarLembranca(bruto) {
  if (!ehObjeto(bruto)) return null;
  const p = ehObjeto(bruto.propria) ? bruto.propria : null;
  return {
    portas: portasLembradas(bruto.portas),
    propria: p ? { memoria: normalizarMemoria(p.memoria), portas: portasLembradas(p.portas) } : null,
  };
}

/**
 * A saída de `projetarVista` (C-16): `{ area, tokens, blocos }`. `area` é null quando o participante
 * não tem presença naquele piso. Os blocos saem sem repetir e em ordem.
 */
export function normalizarVista(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  const a = ehObjeto(b.area) ? b.area : null;
  const regrasDeMovimento = normalizarRegrasDeMovimento(a?.regrasDeMovimento);
  return {
    area: a ? { poligono: normalizarPoligono(a.poligono), memoria: normalizarMemoria(a.memoria), elementos: normalizarElementos(a.elementos),
      ...(regrasDeMovimento && { regrasDeMovimento }) } : null,
    tokens: tokensDe(b.tokens),
    blocos: blocosDe(b.blocos),
  };
}

/** A vista cabe nos tetos da Sala? `excedidos` lista o que passou. */
export function medirVista(vista) {
  const v = normalizarVista(vista);
  const excedidos = [];
  if (v.area) {
    if (bytesUtf8(JSON.stringify(v.area.poligono)) > TETOS_VISTA.poligonoBytes) excedidos.push("poligono");
    if (bytesUtf8(JSON.stringify(v.area.memoria)) > TETOS_VISTA.memoriaBytes) excedidos.push("memoria");
    if (bytesUtf8(JSON.stringify(v.area.elementos)) > TETOS_VISTA.elementosBytes) excedidos.push("elementos");
  }
  if (v.blocos.length > TETOS_VISTA.blocos) excedidos.push("blocos");
  if (v.tokens.length > TETOS_VISTA.tokens) excedidos.push("tokens");
  return { cabe: excedidos.length === 0, excedidos };
}

/* ============================================================ */
/* C-17: O LOTE                                                  */
/* ============================================================ */

/**
 * O lote de `gravar_vistas`: uma vista por conta, cena e piso, com a época da conta usada no cálculo.
 * Volta null quando um item não vale ou se repete: o projetor recalcula em vez de gravar a metade.
 */
export function normalizarLoteDeVistas(bruto) {
  if (!Array.isArray(bruto)) return null;
  const vistos = new Set();
  const out = [];
  for (const item of bruto) {
    if (!ehObjeto(item)) return null;
    const conta = idOuNull(item.conta);
    const cenaId = idOuNull(item.cenaId);
    const epoca = naoNegativoInteiro(item.epoca);
    if (!conta || !cenaId || epoca === null) return null;
    const piso = idOuNull(item.piso);
    const chave = JSON.stringify([conta, cenaId, piso]);
    if (vistos.has(chave)) return null;
    vistos.add(chave);
    const lembranca = normalizarLembranca(item.lembranca);
    out.push({ conta, cenaId, piso, epoca, ...normalizarVista(item), ...(lembranca && { lembranca }) });
  }
  return out;
}

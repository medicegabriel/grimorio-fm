/* VTT dos Encontros, CONTRATOS C-02 A C-06: a cena e o que mora nela (paredes, portas, luzes,
   regiões, névoa, desenhos e notas), mais o material para jogadores.
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.1 a 3.5, 4.2 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-10 (a loja de cenas), e
   T-15 a T-18, T-20, T-23 e T-25 usam (seção 6.3).

   A cena mora em `afty_cena_v1:<id>`, uma chave por cena. O índice da biblioteca é derivado no
   aparelho e nunca sobe para a nuvem: nome, etiquetas, pasta, miniatura e `atualizadoEm` moram na
   própria cena.

   CAMPO DESCONHECIDO É GUARDADO, no topo e em cada elemento, pelo mesmo motivo da chave do VTT
   (contrato-chave.js e o achado da seção 1.4). Valor desconhecido num campo conhecido volta ao
   padrão. Elemento sem o que o define (id, ponto, segmento com comprimento) sai. A chave `__proto__`
   sai sempre. Cena de versão mais nova volta como veio, e `versaoFutura` diz que não se grava por cima.

   TETO: 1.200.000 caracteres, com aviso a partir de 1.000.000, medidos como a nuvem pessoal mede.
   Passar do teto RECUSA a edição no aparelho (Cena no Limite), nunca corta.

   O que T-03 acrescentou à forma da seção 4.4, para a projeção por piso funcionar (seção 3.4, o grupo
   dividido não recebe nada do piso do outro): `piso` no desenho e na nota (null é o primeiro piso da
   cena, o de menor `ordem`), `texto` no desenho da ferramenta Texto, e a forma da névoa manual
   (`{ ligada, passos }`), que a C-02 citava sem forma. */

export const VERSAO_CENA = 1;
export const PREFIXO_CENA = "afty_cena_v1:";
export const TETO_CENA = 1_200_000;
export const AVISO_CENA = 1_000_000;
export const AVISOS_CENA = Object.freeze({ PERTO: "Cena Perto do Limite", LIMITE: "Cena no Limite" });

export const ID_MAX = 128;
/** Cópia de GRUPO de encontros/modelo.js (uma biblioteca por lista, D-10). O assert confere. */
export const GRUPOS = Object.freeze(["site", "afty", "eradeouro", "eclesiastes"]);

export const TIPO_GRADE = Object.freeze({ QUADRADA: "quadrada", HEX_COLUNAS: "hexColunas", HEX_LINHAS: "hexLinhas", LIVRE: "livre" });
export const LUZ_AMBIENTE = Object.freeze({ PLENA: "plena", PENUMBRA: "penumbra", ESCURIDAO: "escuridao" });
/** 1 célula é 1,5 m (Livro p.293), editável em Metros por Célula. */
export const METROS_POR_CELULA_PADRAO = 1.5;

export const TIPO_PAREDE = Object.freeze({
  PAREDE: "parede", JANELA: "janela", OBJETO: "objeto", OBJETO_ALTO: "objetoAlto", TERRENO: "terreno", INVISIVEL: "invisivel",
});
export const BLOQUEIO = Object.freeze({ NAO: "nao", SIM: "sim", LIMITADA: "limitada" });
export const ESTADO_PORTA = Object.freeze({ ABERTA: "aberta", FECHADA: "fechada", TRANCADA: "trancada" });
export const FORMA = Object.freeze({ POLIGONO: "poligono", RETANGULO: "retangulo", CIRCULO: "circulo" });
export const COMPORTAMENTO_REGIAO = Object.freeze({ TERRENO_DIFICIL: "terrenoDificil", PASSAGEM: "passagem", ESCURIDAO: "escuridao" });
export const VISIVEL_PARA = Object.freeze({ TODOS: "todos", MESTRE: "mestre" });
export const CAMADA_DESENHO = Object.freeze({ PUBLICA: "publica", MESTRE: "mestre" });
/** As formas das ferramentas Traço, Forma e Texto (seção 3.3). */
export const FORMAS_DESENHO = Object.freeze(["traco", "linha", "retangulo", "circulo", "poligono", "texto"]);
export const MODO_NEVOA = Object.freeze({ REVELAR: "revelar", COBRIR: "cobrir" });
export const TIPO_MATERIAL = Object.freeze({ IMAGEM: "imagem", TEXTO: "texto" });
/** O público de nota e desenho (C-06). O material não aceita "mestre": ele existe para mostrar a jogadores. */
export const PUBLICO = Object.freeze({ MESTRE: "mestre", TODOS: "todos" });

const TIPOS_GRADE = Object.values(TIPO_GRADE);
const LUZES_AMBIENTE = Object.values(LUZ_AMBIENTE);
const TIPOS_PAREDE = Object.values(TIPO_PAREDE);
const BLOQUEIOS = Object.values(BLOQUEIO);
const ESTADOS_PORTA = Object.values(ESTADO_PORTA);
const FORMAS = Object.values(FORMA);
const COMPORTAMENTOS = Object.values(COMPORTAMENTO_REGIAO);
const VISIVEIS = Object.values(VISIVEL_PARA);
const CAMADAS = Object.values(CAMADA_DESENHO);
const MODOS_NEVOA = Object.values(MODO_NEVOA);
const TIPOS_MATERIAL = Object.values(TIPO_MATERIAL);

/* O que cada tipo de parede bloqueia (seção 3.5). O Objeto bloqueia movimento por padrão, e a prévia
   de importação pode liberar, gravando o `bloqueia` da parede. */
export const BLOQUEIO_PADRAO = Object.freeze({
  parede: Object.freeze({ movimento: true, visao: "sim", luz: "sim" }),
  janela: Object.freeze({ movimento: true, visao: "nao", luz: "nao" }),
  objeto: Object.freeze({ movimento: true, visao: "nao", luz: "nao" }),
  objetoAlto: Object.freeze({ movimento: true, visao: "sim", luz: "sim" }),
  terreno: Object.freeze({ movimento: false, visao: "limitada", luz: "limitada" }),
  invisivel: Object.freeze({ movimento: true, visao: "nao", luz: "nao" }),
});
export const NAO_BLOQUEIA = Object.freeze({ movimento: false, visao: "nao", luz: "nao" });
const BLOQUEIA_TUDO = Object.freeze({ movimento: true, visao: "sim", luz: "sim" });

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

function extrasDe(bruto, conhecidos) {
  const out = {};
  for (const k of Object.keys(bruto)) {
    if (k === "__proto__" || conhecidos.includes(k)) continue;
    const v = clonarJson(bruto[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

const idOuNull = (v) => (typeof v === "string" && v.length > 0 && v.length <= ID_MAX && v !== "__proto__" ? v : null);
const textoOu = (v, padrao) => (typeof v === "string" ? v : padrao);
const coordOuNull = (v) => {
  if (!ehNumero(v)) return null;
  const r = Math.round(v * 100) / 100;
  return r === 0 ? 0 : r;
};
const positivoOuNull = (v) => {
  const r = coordOuNull(v);
  return r !== null && r > 0 ? r : null;
};
const inteiroOuNull = (v, min = 0) => (Number.isInteger(v) && v >= min ? v : null);
const instanteOuNull = (v) => (Number.isInteger(v) && v >= 0 && v <= 8.64e15 ? v : null);
const opcao = (v, lista, padrao) => (lista.includes(v) ? v : padrao);
const SHA256 = /^[0-9a-f]{64}$/;
const shaOuNull = (v) => (typeof v === "string" && SHA256.test(v.toLowerCase()) ? v.toLowerCase() : null);
const COR = /^#[0-9a-f]{6}$/;
const corOuNull = (v) => (typeof v === "string" && COR.test(v.toLowerCase()) ? v.toLowerCase() : null);

const pontoOuNull = (p) => {
  if (!Array.isArray(p) || p.length !== 2) return null;
  const x = coordOuNull(p[0]);
  const y = coordOuNull(p[1]);
  return x === null || y === null ? null : [x, y];
};

/** Lista de elementos: cada um pelo normalizador, os nulos fora e um por id (o primeiro fica). */
function listaPorId(lista, normalizar) {
  const vistos = new Set();
  const out = [];
  (Array.isArray(lista) ? lista : []).forEach((bruto, i) => {
    const n = normalizar(bruto, i);
    if (!n || vistos.has(n.id)) return;
    vistos.add(n.id);
    out.push(n);
  });
  return out;
}

/** O público: um dos textos permitidos, ou a lista de contas (sem repetir, podendo ficar vazia). */
function publicoDe(v, permitidos, padrao) {
  if (permitidos.includes(v)) return v;
  if (Array.isArray(v)) return [...new Set(v.filter((c) => idOuNull(c)))];
  return padrao;
}

/* ============================================================ */
/* CHAVE E TAMANHO                                               */
/* ============================================================ */

export const chaveDaCena = (cenaId) => (idOuNull(cenaId) ? `${PREFIXO_CENA}${cenaId}` : null);

export function cenaDaChave(chave) {
  if (typeof chave !== "string" || !chave.startsWith(PREFIXO_CENA)) return null;
  return idOuNull(chave.slice(PREFIXO_CENA.length));
}

/** O estado de um tamanho em caracteres: "ok", "perto" (a partir de 1.000.000) ou "limite" (acima de 1.200.000, recusado). */
export function estadoDoTamanhoDaCena(caracteres) {
  if (caracteres > TETO_CENA) return { estado: "limite", aviso: AVISOS_CENA.LIMITE };
  if (caracteres >= AVISO_CENA) return { estado: "perto", aviso: AVISOS_CENA.PERTO };
  return { estado: "ok", aviso: null };
}

export function medirCena(cena) {
  const caracteres = JSON.stringify(cena ?? null).length;
  return { caracteres, ...estadoDoTamanhoDaCena(caracteres) };
}

/* ============================================================ */
/* C-03: PAREDE E PORTA                                          */
/* ============================================================ */

/** Segmento com as duas pontas válidas e comprimento maior que zero. */
function segmentoOuNull(bruto) {
  const a = pontoOuNull(bruto.a);
  const b = pontoOuNull(bruto.b);
  if (!a || !b || (a[0] === b[0] && a[1] === b[1])) return null;
  return { a, b };
}

const CAMPOS_BLOQUEIA = ["movimento", "visao", "luz"];
const CAMPOS_PAREDE = ["id", "a", "b", "tipo", "bloqueia"];

export function normalizarParede(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const seg = segmentoOuNull(bruto);
  if (!id || !seg) return null;
  const tipo = opcao(bruto.tipo, TIPOS_PAREDE, TIPO_PAREDE.PAREDE);
  const padrao = BLOQUEIO_PADRAO[tipo];
  const b = ehObjeto(bruto.bloqueia) ? bruto.bloqueia : {};
  return {
    id,
    a: seg.a,
    b: seg.b,
    tipo,
    bloqueia: {
      movimento: typeof b.movimento === "boolean" ? b.movimento : padrao.movimento,
      visao: opcao(b.visao, BLOQUEIOS, padrao.visao),
      luz: opcao(b.luz, BLOQUEIOS, padrao.luz),
      ...extrasDe(b, CAMPOS_BLOQUEIA),
    },
    ...extrasDe(bruto, CAMPOS_PAREDE),
  };
}

const CAMPOS_PORTA = ["id", "a", "b", "estado", "secreta", "solta"];

/** Porta. `solta` é a porta sem parede em volta (o `freestanding` do UVTT). */
export function normalizarPorta(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const seg = segmentoOuNull(bruto);
  if (!id || !seg) return null;
  return {
    id,
    a: seg.a,
    b: seg.b,
    estado: opcao(bruto.estado, ESTADOS_PORTA, ESTADO_PORTA.FECHADA),
    secreta: bruto.secreta === true,
    solta: bruto.solta === true,
    ...extrasDe(bruto, CAMPOS_PORTA),
  };
}

/** O que uma parede bloqueia: o `bloqueia` dela, que já vem com o padrão do tipo. */
export function bloqueioDaParede(parede) {
  const n = normalizarParede({ id: "p", a: [0, 0], b: [1, 0], tipo: parede?.tipo, bloqueia: parede?.bloqueia });
  return n ? { movimento: n.bloqueia.movimento, visao: n.bloqueia.visao, luz: n.bloqueia.luz } : { ...NAO_BLOQUEIA };
}

/**
 * O que uma porta bloqueia. Aberta libera tudo, Fechada e Trancada bloqueiam tudo (seção 3.5). Para
 * o jogador, a porta secreta é parede em qualquer estado, porque ela só existe na camada do Mestre.
 */
export function bloqueioDaPorta(porta, { paraJogador = true } = {}) {
  const n = normalizarPorta({ id: "p", a: [0, 0], b: [1, 0], estado: porta?.estado, secreta: porta?.secreta });
  if (!n) return { ...NAO_BLOQUEIA };
  if (paraJogador && n.secreta) return { ...BLOQUEIA_TUDO };
  return n.estado === ESTADO_PORTA.ABERTA ? { ...NAO_BLOQUEIA } : { ...BLOQUEIA_TUDO };
}

/* ============================================================ */
/* C-04: LUZ                                                     */
/* ============================================================ */

const CAMPOS_LUZ = ["id", "x", "y", "raioClaroM", "raioPenumbraM", "cor", "intensidade", "bloqueadaPorParede", "presaA", "ligada", "escondida", "visaoCompartilhada"];

/**
 * Luz. Os raios são em metros, e o de penumbra é o de fora (DR-11): nunca menor que o claro.
 * `intensidade` vai de 0 a 1. Luz presa a token (`presaA`) segue o token, e `x`, `y` ficam como vieram.
 */
export function normalizarLuz(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  if (!id) return null;
  const claro = Math.max(0, coordOuNull(bruto.raioClaroM) ?? 0);
  const penumbra = Math.max(claro, coordOuNull(bruto.raioPenumbraM) ?? 0);
  const intensidade = coordOuNull(bruto.intensidade);
  return {
    id,
    x: coordOuNull(bruto.x) ?? 0,
    y: coordOuNull(bruto.y) ?? 0,
    raioClaroM: claro,
    raioPenumbraM: penumbra,
    cor: corOuNull(bruto.cor) ?? "#ffffff",
    intensidade: intensidade === null ? 1 : Math.min(1, Math.max(0, intensidade)),
    bloqueadaPorParede: typeof bruto.bloqueadaPorParede === "boolean" ? bruto.bloqueadaPorParede : true,
    presaA: idOuNull(bruto.presaA),
    escondida: bruto.escondida === true,
    visaoCompartilhada: bruto.visaoCompartilhada === true,
    ligada: typeof bruto.ligada === "boolean" ? bruto.ligada : true,
    ...extrasDe(bruto, CAMPOS_LUZ),
  };
}

/* ============================================================ */
/* C-05: REGIÃO, E A FORMA QUE A NÉVOA TAMBÉM USA                */
/* ============================================================ */

const CAMPOS_FORMA = ["tipo", "pontos"];

/**
 * Forma de região e de névoa: polígono com 3 pontos ou mais, retângulo com 2 (cantos opostos) e
 * círculo com 2 (o centro e um ponto da borda).
 */
export function normalizarForma(bruto) {
  if (!ehObjeto(bruto)) return null;
  const tipo = opcao(bruto.tipo, FORMAS, null);
  if (!tipo) return null;
  const pontos = (Array.isArray(bruto.pontos) ? bruto.pontos : []).map(pontoOuNull).filter(Boolean);
  const ok = tipo === FORMA.POLIGONO ? pontos.length >= 3 : pontos.length === 2;
  return ok ? { tipo, pontos, ...extrasDe(bruto, CAMPOS_FORMA) } : null;
}

const CAMPOS_DESTINO = ["cenaId", "piso", "x", "y"];
const CAMPOS_REGIAO = ["id", "forma", "comportamento", "destino", "visivelPara"];

/** Região. Só a Passagem tem destino (outro piso da mesma cena ou outra cena). */
export function normalizarRegiao(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const forma = normalizarForma(bruto.forma);
  if (!id || !forma) return null;
  const comportamento = opcao(bruto.comportamento, COMPORTAMENTOS, COMPORTAMENTO_REGIAO.TERRENO_DIFICIL);
  let destino = null;
  const d = bruto.destino;
  if (comportamento === COMPORTAMENTO_REGIAO.PASSAGEM && ehObjeto(d)) {
    const cenaId = idOuNull(d.cenaId);
    const x = coordOuNull(d.x);
    const y = coordOuNull(d.y);
    if (cenaId && x !== null && y !== null) destino = { cenaId, piso: idOuNull(d.piso), x, y, ...extrasDe(d, CAMPOS_DESTINO) };
  }
  return {
    id,
    forma,
    comportamento,
    destino,
    visivelPara: opcao(bruto.visivelPara, VISIVEIS, VISIVEL_PARA.TODOS),
    ...extrasDe(bruto, CAMPOS_REGIAO),
  };
}

const CAMPOS_PASSO_NEVOA = ["modo", "forma"];
const CAMPOS_NEVOA = ["ligada", "passos"];

/**
 * Névoa manual de um piso: os passos de Revelar e Cobrir na ordem em que o Mestre fez. R (o revelado
 * da seção 3.5) é o resultado dos passos. Desligada, a cena inteira conta como revelada.
 */
export function normalizarNevoa(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  const passos = [];
  for (const p of Array.isArray(b.passos) ? b.passos : []) {
    if (!ehObjeto(p)) continue;
    const modo = opcao(p.modo, MODOS_NEVOA, null);
    const forma = normalizarForma(p.forma);
    if (modo && forma) passos.push({ modo, forma, ...extrasDe(p, CAMPOS_PASSO_NEVOA) });
  }
  return { ligada: b.ligada === true, passos, ...extrasDe(b, CAMPOS_NEVOA) };
}

/* ============================================================ */
/* C-06: DESENHO, NOTA E MATERIAL                                */
/* ============================================================ */

const CAMPOS_DESENHO = ["id", "autor", "camada", "forma", "cor", "pontos", "publico", "piso", "texto"];

/** Desenho. Na camada do Mestre o público é sempre "mestre". */
export function normalizarDesenho(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const pontos = (Array.isArray(bruto.pontos) ? bruto.pontos : []).map(pontoOuNull).filter(Boolean);
  if (!id || pontos.length === 0) return null;
  const camada = opcao(bruto.camada, CAMADAS, CAMADA_DESENHO.PUBLICA);
  const forma = opcao(bruto.forma, FORMAS_DESENHO, "traco");
  return {
    id,
    autor: idOuNull(bruto.autor),
    camada,
    forma,
    cor: corOuNull(bruto.cor) ?? "#ffffff",
    pontos,
    publico: camada === CAMADA_DESENHO.MESTRE ? PUBLICO.MESTRE
      : publicoDe(bruto.publico, [PUBLICO.MESTRE, PUBLICO.TODOS], PUBLICO.TODOS),
    piso: idOuNull(bruto.piso),
    texto: forma === "texto" ? textoOu(bruto.texto, "") : null,
    ...extrasDe(bruto, CAMPOS_DESENHO),
  };
}

/** A nota sem alfinete: nenhuma das duas coordenadas foi dada. */
export const notaSolta = (n) => (n?.x ?? null) === null && (n?.y ?? null) === null;

const CAMPOS_NOTA = ["id", "x", "y", "titulo", "texto", "publico", "piso"];

/**
 * Nota da cena. O texto é marcação do site, nunca HTML. Sem público válido ela fica só do Mestre.
 * `x` e `y` são o alfinete, e nulos juntos a nota é SOLTA: mora só na lista, e vale em qualquer piso (autor, 2026-12-25).
 * Uma coordenada só, ou uma que não é número, continua recusada.
 */
export function normalizarNota(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const solta = notaSolta(bruto);
  const x = solta ? null : coordOuNull(bruto.x);
  const y = solta ? null : coordOuNull(bruto.y);
  if (!id || (!solta && (x === null || y === null))) return null;
  return {
    id,
    x,
    y,
    titulo: textoOu(bruto.titulo, ""),
    texto: textoOu(bruto.texto, ""),
    publico: publicoDe(bruto.publico, [PUBLICO.MESTRE, PUBLICO.TODOS], PUBLICO.MESTRE),
    piso: idOuNull(bruto.piso),
    ...extrasDe(bruto, CAMPOS_NOTA),
  };
}

const CAMPOS_MATERIAL = ["id", "tipo", "midia", "texto", "publico"];

/**
 * Material para Jogadores. Imagem precisa de mídia, texto precisa de texto. Sem público válido a
 * lista fica vazia (só os Mestres), e nunca "todos" por engano.
 */
export function normalizarMaterial(bruto) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  const tipo = opcao(bruto.tipo, TIPOS_MATERIAL, null);
  if (!id || !tipo) return null;
  const midia = shaOuNull(bruto.midia);
  const texto = textoOu(bruto.texto, "");
  if (tipo === TIPO_MATERIAL.IMAGEM && !midia) return null;
  if (tipo === TIPO_MATERIAL.TEXTO && !texto) return null;
  return {
    id,
    tipo,
    midia: tipo === TIPO_MATERIAL.IMAGEM ? midia : null,
    texto,
    publico: publicoDe(bruto.publico, [PUBLICO.TODOS], []),
    ...extrasDe(bruto, CAMPOS_MATERIAL),
  };
}

/* ============================================================ */
/* C-02: PISO E CENA                                             */
/* ============================================================ */

const CAMPOS_MAPA = ["midia", "x", "y", "largura", "altura", "rotacao"];

function normalizarMapa(bruto) {
  if (!ehObjeto(bruto)) return null;
  const midia = shaOuNull(bruto.midia);
  if (!midia) return null;
  const r = coordOuNull(bruto.rotacao) ?? 0;
  const rotacao = coordOuNull(((r % 360) + 360) % 360);
  return {
    midia,
    x: coordOuNull(bruto.x) ?? 0,
    y: coordOuNull(bruto.y) ?? 0,
    largura: positivoOuNull(bruto.largura),
    altura: positivoOuNull(bruto.altura),
    rotacao: rotacao === 360 ? 0 : rotacao,
    ...extrasDe(bruto, CAMPOS_MAPA),
  };
}

const CAMPOS_PISO = ["id", "nome", "ordem", "alturaM", "mapas", "paredes", "portas", "luzes", "regioes", "nevoa"];

export function normalizarPiso(bruto, indice = 0) {
  if (!ehObjeto(bruto)) return null;
  const id = idOuNull(bruto.id);
  if (!id) return null;
  return {
    id,
    nome: textoOu(bruto.nome, ""),
    ordem: Number.isInteger(bruto.ordem) ? bruto.ordem : indice,
    alturaM: coordOuNull(bruto.alturaM) ?? 0,
    mapas: (Array.isArray(bruto.mapas) ? bruto.mapas : []).map(normalizarMapa).filter(Boolean),
    paredes: listaPorId(bruto.paredes, normalizarParede),
    portas: listaPorId(bruto.portas, normalizarPorta),
    luzes: listaPorId(bruto.luzes, normalizarLuz),
    regioes: listaPorId(bruto.regioes, normalizarRegiao),
    nevoa: normalizarNevoa(bruto.nevoa),
    ...extrasDe(bruto, CAMPOS_PISO),
  };
}

const CAMPOS_GRADE = ["tipo", "celulaPx", "deslocX", "deslocY", "metrosPorCelula"];

/** A grade. Sem tamanho de célula válido, `celulaPx` fica null: a cena pede a calibração (seção 3.8), nunca um valor suposto. */
export function normalizarGrade(bruto) {
  const b = ehObjeto(bruto) ? bruto : {};
  return {
    tipo: opcao(b.tipo, TIPOS_GRADE, TIPO_GRADE.QUADRADA),
    celulaPx: positivoOuNull(b.celulaPx),
    deslocX: coordOuNull(b.deslocX) ?? 0,
    deslocY: coordOuNull(b.deslocY) ?? 0,
    metrosPorCelula: positivoOuNull(b.metrosPorCelula) ?? METROS_POR_CELULA_PADRAO,
    ...extrasDe(b, CAMPOS_GRADE),
  };
}

const CAMPOS_AMBIENTE = ["luz", "cor"];
const CAMPOS_ORIGEM = ["formato", "versaoFormato", "produtor", "arquivo", "sha256", "importadoEm"];

/** De onde a cena veio, quando foi importada. `versaoFormato` guarda o que veio, número ou texto (seção 3.6). */
function normalizarOrigem(bruto) {
  if (!ehObjeto(bruto)) return null;
  const v = bruto.versaoFormato;
  return {
    formato: textoOu(bruto.formato, null),
    versaoFormato: typeof v === "string" || ehNumero(v) ? v : null,
    produtor: textoOu(bruto.produtor, null),
    arquivo: textoOu(bruto.arquivo, null),
    sha256: shaOuNull(bruto.sha256),
    importadoEm: instanteOuNull(bruto.importadoEm),
    ...extrasDe(bruto, CAMPOS_ORIGEM),
  };
}

const CAMPOS_CENA = [
  "id", "versao", "nome", "grupo", "etiquetas", "pasta", "miniatura", "grade", "largura", "altura",
  "ambiente", "pisos", "desenhos", "notas", "origem", "criadoEm", "atualizadoEm",
];

/** A cena veio de um build mais novo? Quem grava não escreve por cima dela. */
export const versaoFutura = (cena) => ehObjeto(cena) && Number.isInteger(cena.versao) && cena.versao > VERSAO_CENA;

/** Normaliza a cena. Volta null sem objeto ou sem id. Idempotente. */
export function normalizarCena(bruto) {
  if (!ehObjeto(bruto)) return null;
  if (versaoFutura(bruto)) return clonarJson(bruto);
  const id = idOuNull(bruto.id);
  if (!id) return null;
  const amb = ehObjeto(bruto.ambiente) ? bruto.ambiente : {};
  const etiquetas = [...new Set((Array.isArray(bruto.etiquetas) ? bruto.etiquetas : [])
    .filter((e) => typeof e === "string").map((e) => e.trim()).filter(Boolean))];
  return {
    id,
    versao: VERSAO_CENA,
    nome: textoOu(bruto.nome, ""),
    grupo: opcao(bruto.grupo, GRUPOS, null),
    etiquetas,
    pasta: idOuNull(bruto.pasta),
    miniatura: shaOuNull(bruto.miniatura),
    grade: normalizarGrade(bruto.grade),
    largura: inteiroOuNull(bruto.largura, 1),
    altura: inteiroOuNull(bruto.altura, 1),
    ambiente: {
      luz: opcao(amb.luz, LUZES_AMBIENTE, LUZ_AMBIENTE.PLENA),
      cor: corOuNull(amb.cor),
      ...extrasDe(amb, CAMPOS_AMBIENTE),
    },
    pisos: listaPorId(bruto.pisos, normalizarPiso),
    desenhos: listaPorId(bruto.desenhos, normalizarDesenho),
    notas: listaPorId(bruto.notas, normalizarNota),
    origem: normalizarOrigem(bruto.origem),
    criadoEm: instanteOuNull(bruto.criadoEm),
    atualizadoEm: instanteOuNull(bruto.atualizadoEm),
    ...extrasDe(bruto, CAMPOS_CENA),
  };
}

/** O lado da Cena em Branco, em casas. A borda do mundo é dela: sem tamanho a visão não teria onde acabar. */
export const CASAS_DA_CENA_EM_BRANCO = 30;

/** A Cena em Branco que o Mestre cria sem imagem (2026-12-29): um piso, a grade e um tamanho, como a de qualquer mapa. */
export function cenaEmBranco({ nome, grupo, celulaPx }) {
  const lado = Math.round(CASAS_DA_CENA_EM_BRANCO * celulaPx);
  return { nome, grupo, largura: lado, altura: lado, grade: { celulaPx }, pisos: [{ id: "terreo", nome: "Térreo" }] };
}

/** Quantos elementos a cena tem, somados em todos os pisos (os tetos de importação de C-20 contam assim). */
export function contarElementos(cena) {
  const pisos = Array.isArray(cena?.pisos) ? cena.pisos : [];
  const somar = (campo) => pisos.reduce((s, p) => s + (Array.isArray(p?.[campo]) ? p[campo].length : 0), 0);
  return { paredes: somar("paredes"), portais: somar("portas"), luzes: somar("luzes") };
}

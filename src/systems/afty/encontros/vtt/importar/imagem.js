/* VTT dos Encontros, a IMAGEM ESTÁTICA COM CALIBRAÇÃO MANUAL.
   Tarefa T-24, 2026-12-13. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.8 e 4.4 (C-20), entrega E-14.

   Sem tela. A conta da calibração é pura (roda no Node), e só `lerFaixas` e a importação usam o navegador.

   COORDENADAS. Toda marca é em px da IMAGEM, que são os px da cena: o mapa entra em (0, 0), no tamanho natural.
   A tela converte o toque pela câmera e NÃO arredonda, porque a fração é o que dá a precisão com zoom.

   A MARCA (quadrada). `marcaDoArrasto(a, b, MARCAR.UMA | MARCAR.TRES)` devolve `{ x, y, lado, n }`: o canto de cima
   à esquerda, o lado do quadrado arrastado e quantas células ele cobre. `ajustarMarca` são as setas (1 px por toque:
   deslocamento move o canto, tamanho move a borda de baixo e a da direita, então a célula muda 1/n px por toque).
   `gradeDaMarca` dá a `grade` da cena (C-02), que é o que se desenha por cima para conferir.

   O AJUSTE PELAS LINHAS. Um arrasto a olho erra de 1 a 2 px por borda, e 1 px no lado de 3 células já são 6,7 px
   na linha 20. `refinarMarca` procura, em faixas estreitas em volta de cada linha marcada, as linhas desenhadas na
   imagem, e ajusta célula e canto por mínimos quadrados. É um ajuste, não uma detecção: sem linhas que concordem
   entre si, a marca volta como veio. A tela aplica uma vez, ao soltar o arrasto, e depois disso mandam as setas.

   HEXAGONAL não se calibra: a decisão D-14 de 2026-12-08 tirou a grade hexagonal. A Livre é `gradeLivre`.

   A ORDEM DA IMPORTAÇÃO (a de T-59): `inspecionarMapa` (volume, assinatura, imagem parada e cabeçalho, sem
   decodificar), a calibração na tela, e `importarImagem`, que grava a mídia e depois a cena, tudo ou nada. Sem
   célula calibrada nada é gravado. */

import { AVISOS_IMPORTACAO } from "../contrato-limites.js";
import {
  METROS_POR_CELULA_PADRAO, TIPO_GRADE, VERSAO_CENA, normalizarCena, normalizarGrade,
} from "../contrato-cena.js";
import {
  comImagemDecodificada, conferirDadosCriticos, conferirLote, gravarLote, inspecionarImagem,
} from "./limites.js";
import { depositoDoAparelho, sha256De, tipoDaImagem } from "../midia.js";
import { lojaDeCenasDoAparelho, novoId, novoIdDeCena } from "../cena-loja.js";

export const MARCAR = Object.freeze({ UMA: 1, TRES: 3 });
/** Célula menor que isto, em px da imagem, é toque sem arrasto. */
export const CELULA_MINIMA_PX = 4;
/** Abaixo disto as linhas vizinhas se confundem dentro da faixa, e o ajuste não é tentado. */
const CELULA_MINIMA_PARA_AJUSTE = 16;
export const ETAPAS_DA_IMPORTACAO = Object.freeze({ CONFERINDO: "conferindo", GRAVANDO: "gravando" });

const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const ehPonto = (p) => ehNumero(p?.x) && ehNumero(p?.y);
const ehMarca = (m) => ehNumero(m?.x) && ehNumero(m?.y) && m.lado > 0 && m.n >= 1;
const duasCasas = (v) => Math.round(v * 100) / 100 || 0;
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

/* ============================================================ */
/* A MARCA E A GRADE                                             */
/* ============================================================ */

/**
 * O quadrado arrastado de `a` até `b`, em qualquer sentido. O lado é a média das duas direções, em torno do meio
 * do arrasto, o que divide o erro da mão. Volta `{ x, y, lado, n }`, ou null quando o arrasto é curto demais.
 */
export function marcaDoArrasto(a, b, n = MARCAR.TRES) {
  if (!ehPonto(a) || !ehPonto(b) || !Number.isInteger(n) || n < 1) return null;
  const lado = (Math.abs(b.x - a.x) + Math.abs(b.y - a.y)) / 2;
  if (lado / n < CELULA_MINIMA_PX) return null;
  return { x: (a.x + b.x - lado) / 2, y: (a.y + b.y - lado) / 2, lado, n };
}

/** As setas. `dx` e `dy` movem o quadrado, `dLado` cresce para a direita e para baixo, com o canto parado. */
export function ajustarMarca(marca, { dx = 0, dy = 0, dLado = 0 } = {}) {
  if (!ehMarca(marca)) return null;
  return {
    x: marca.x + dx,
    y: marca.y + dy,
    lado: Math.max(CELULA_MINIMA_PX * marca.n, marca.lado + dLado),
    n: marca.n,
  };
}

/**
 * A `grade` quadrada de uma marca. `deslocX` e `deslocY` ficam em [0, célula). A dobra é feita com a célula JÁ
 * arredondada e a partir do meio da marca, para o arredondamento não somar erro até a origem.
 */
export function gradeDaMarca(marca, { metrosPorCelula = METROS_POR_CELULA_PADRAO } = {}) {
  if (!ehMarca(marca)) return null;
  const celulaPx = duasCasas(marca.lado / marca.n);
  if (!(celulaPx >= CELULA_MINIMA_PX)) return null;
  const dobrar = (canto) => {
    const inicio = canto + marca.lado / 2 - (marca.n * celulaPx) / 2;
    const resto = duasCasas(((inicio % celulaPx) + celulaPx) % celulaPx);
    return resto >= celulaPx ? 0 : resto;
  };
  return normalizarGrade({
    tipo: TIPO_GRADE.QUADRADA, celulaPx, deslocX: dobrar(marca.x), deslocY: dobrar(marca.y), metrosPorCelula,
  });
}

/**
 * Livre: dois cliques numa medida conhecida e a distância em metros. A célula é a que faz a régua dar essa
 * distância com esse Metros por Célula. Volta null sem distância ou com os dois pontos quase juntos.
 */
export function gradeLivre(a, b, metros, { metrosPorCelula = METROS_POR_CELULA_PADRAO } = {}) {
  if (!ehPonto(a) || !ehPonto(b) || !(ehNumero(metros) && metros > 0)) return null;
  const mpc = ehNumero(metrosPorCelula) && metrosPorCelula > 0 ? metrosPorCelula : METROS_POR_CELULA_PADRAO;
  const px = Math.hypot(b.x - a.x, b.y - a.y);
  const celulaPx = duasCasas((px * mpc) / metros);
  if (px < CELULA_MINIMA_PX || !(celulaPx > 0)) return null;
  return normalizarGrade({ tipo: TIPO_GRADE.LIVRE, celulaPx, metrosPorCelula: mpc });
}

/* ============================================================ */
/* O AJUSTE PELAS LINHAS DESENHADAS                              */
/* ============================================================ */

/* Quanto uma linha pode estar longe da marca (`alcance`) e a meia largura que se espera dela. */
function janela(celula) {
  return {
    alcance: limitar(Math.round(celula * 0.08), 3, 10),
    meiaLinha: limitar(Math.round(celula * 0.06), 3, 6),
  };
}

/**
 * As faixas a ler da imagem: uma estreita por linha marcada, em cada eixo, do comprimento do quadrado. Lê-las é
 * muito mais barato que ler o quadrado inteiro. Linha encostada na borda da imagem fica de fora (só se veria um
 * lado dela). Volta `[{ eixo: "x" | "y", k, x, y, largura, altura }]`, em px inteiros.
 */
export function faixasDaMarca(marca, imagemLargura, imagemAltura) {
  if (!ehMarca(marca)) return [];
  const celula = marca.lado / marca.n;
  if (celula < CELULA_MINIMA_PARA_AJUSTE) return [];
  const { alcance, meiaLinha } = janela(celula);
  const meia = alcance + 3 * meiaLinha;
  const faixas = [];
  for (const eixo of ["x", "y"]) {
    const [posicao, extensao, cruzado, limite] = eixo === "x"
      ? [marca.x, imagemLargura, marca.y, imagemAltura]
      : [marca.y, imagemAltura, marca.x, imagemLargura];
    const de = Math.max(0, Math.floor(cruzado));
    const ate = Math.min(limite, Math.ceil(cruzado + marca.lado));
    if (ate - de < CELULA_MINIMA_PARA_AJUSTE / 2) continue;
    for (let k = 0; k <= marca.n; k++) {
      const esperada = posicao + k * celula;
      if (esperada - alcance - meiaLinha < 1 || esperada + alcance + meiaLinha > extensao - 1) continue;
      const inicio = Math.max(0, Math.floor(esperada - meia));
      const fim = Math.min(extensao, Math.ceil(esperada + meia));
      faixas.push(eixo === "x"
        ? { eixo, k, x: inicio, y: de, largura: fim - inicio, altura: ate - de }
        : { eixo, k, x: de, y: inicio, largura: ate - de, altura: fim - inicio });
    }
  }
  return faixas;
}

/* A claridade de cada coluna (eixo x) ou linha (eixo y) da faixa: a média da METADE DO MEIO dos valores ao longo
   dela. A linha da grade atravessa a faixa inteira e fica. Textura, móvel e parede que cobrem só um trecho caem nas
   pontas e saem da conta. Transparente conta sobre cinza médio. */
function perfilDaFaixa({ eixo, largura, altura, data }) {
  const colunas = eixo === "x";
  const perfil = new Float64Array(colunas ? largura : altura);
  const valores = new Float64Array(colunas ? altura : largura);
  const corte = Math.floor(valores.length / 4);
  for (let p = 0; p < perfil.length; p++) {
    for (let q = 0; q < valores.length; q++) {
      const i = (colunas ? q * largura + p : p * largura + q) * 4;
      const a = data[i + 3] / 255;
      const luz = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      valores[q] = a * luz + (1 - a) * 128;
    }
    valores.sort();
    let soma = 0;
    for (let q = corte; q < valores.length - corte; q++) soma += valores[q];
    perfil[p] = soma / (valores.length - 2 * corte);
  }
  return perfil;
}

const mediana = (lista) => {
  const ordenada = Float64Array.from(lista).sort();
  return ordenada.length ? ordenada[Math.floor(ordenada.length / 2)] : 0;
};

/* Degrau mínimo (0 a 255) para uma borda contar, mesmo numa imagem sem ruído nenhum. */
const CONTRASTE_MINIMO = 3;
/* Abaixo desta fração do degrau mais forte é sombra ou textura ao lado da linha, e não pesa no meio dela. */
const FRACAO_DO_PICO = 0.15;

/* O meio da linha que mais se destaca perto de `esperada`, com fração de px, ou null. Uma linha desenhada são
   duas bordas (um degrau simples entre dois pisos é uma), e o centro de massa dos degraus é o meio dela. */
function linhaNaFaixa(faixa, esperada, { alcance, meiaLinha }) {
  const perfil = perfilDaFaixa(faixa);
  const origem = faixa.eixo === "x" ? faixa.x : faixa.y;
  const degraus = [];
  for (let i = 0; i + 1 < perfil.length; i++) degraus.push(Math.abs(perfil[i + 1] - perfil[i]));
  const posicao = (i) => origem + i + 1;
  const base = mediana(degraus);
  const desvio = mediana(degraus.map((d) => Math.abs(d - base)));

  let pico = -1;
  for (let i = 0; i < degraus.length; i++) {
    if (Math.abs(posicao(i) - esperada) > alcance + meiaLinha) continue;
    if (pico === -1 || degraus[i] > degraus[pico]) pico = i;
  }
  if (pico === -1 || degraus[pico] < base + Math.max(CONTRASTE_MINIMO, 5 * desvio)) return null;

  const piso = Math.max(base + 2 * desvio, FRACAO_DO_PICO * degraus[pico]);
  let centro = posicao(pico);
  for (const raio of [2 * meiaLinha, meiaLinha + 1]) {
    let massa = 0;
    let momento = 0;
    for (let i = 0; i < degraus.length; i++) {
      const p = posicao(i);
      if (Math.abs(p - centro) > raio) continue;
      const peso = degraus[i] > piso ? degraus[i] - base : 0;
      massa += peso;
      momento += peso * p;
    }
    if (!(massa > 0)) return null;
    centro = momento / massa;
  }
  return Math.abs(centro - esperada) <= alcance + 1 ? centro : null;
}

/* A distância máxima, em px, de uma linha achada à reta ajustada, a distância até a qual nem se procura linha a
   descartar, e a diferença máxima de célula entre os eixos. */
const SOBRA_MAXIMA = 0.75;
const SOBRA_BOA = 0.35;
const DIFERENCA_ENTRE_EIXOS = 0.5;

/* Mínimos quadrados de `posição = a + k * celula`, com a maior distância de uma linha à reta. */
function reta(achadas) {
  const km = achadas.reduce((s, p) => s + p.k, 0) / achadas.length;
  const pm = achadas.reduce((s, p) => s + p.pos, 0) / achadas.length;
  const celula = achadas.reduce((s, p) => s + (p.k - km) * (p.pos - pm), 0)
    / achadas.reduce((s, p) => s + (p.k - km) ** 2, 0);
  const sobra = Math.max(...achadas.map((p) => Math.abs(p.pos - pm - celula * (p.k - km))));
  return { celula, km, pm, sobra };
}

/* As retas aceitáveis de um eixo, da menor sobra para a maior. Pede n linhas (no mínimo 2) que concordem entre si.
   Havendo uma a mais, qualquer uma pode ficar de fora (uma parede ao lado da linha, um móvel por cima). Qual delas,
   quem decide é a concordância com o outro eixo. */
function retasDoEixo(achadas, n) {
  const minimo = Math.max(2, n);
  if (achadas.length < minimo) return [];
  const retas = [reta(achadas)];
  if (retas[0].sobra > SOBRA_BOA && achadas.length > minimo) {
    for (const fora of achadas) retas.push(reta(achadas.filter((p) => p !== fora)));
  }
  return retas.filter((r) => r.sobra <= SOBRA_MAXIMA).sort((a, b) => a.sobra - b.sobra);
}

const discordam = (a, b) => Math.abs(a.celula - b.celula) > DIFERENCA_ENTRE_EIXOS;

/* A reta de cada eixo. Com os dois, o par de menor sobra somada entre os que dão a mesma célula (quadrada). Com um
   só, ele vale se não houver duas leituras dele que discordem. Sem certeza volta null. */
function escolherRetas(x, y) {
  if (x.length && y.length) {
    let melhor = null;
    for (const a of x) {
      for (const b of y) {
        if (!discordam(a, b) && (!melhor || a.sobra + b.sobra < melhor.x.sobra + melhor.y.sobra)) melhor = { x: a, y: b };
      }
    }
    return melhor;
  }
  const so = x.length ? x : y;
  if (!so.length || so.some((r) => discordam(r, so[0]))) return null;
  return x.length ? { x: so[0] } : { y: so[0] };
}

/**
 * Encosta a marca nas linhas desenhadas. `faixas` são as de `faixasDaMarca`, com `data` (RGBA) em cada uma.
 * Volta `{ marca, ajustada, eixos }`. Sem linhas que concordem, `ajustada: false` e a marca recebida.
 * A célula é quadrada: quando os dois eixos acham linhas e discordam, nada é ajustado.
 */
export function refinarMarca(marca, faixas) {
  const semAjuste = { marca, ajustada: false, eixos: [] };
  if (!ehMarca(marca) || !faixas?.length) return semAjuste;
  const celula = marca.lado / marca.n;
  const medidas = janela(celula);
  const retas = {};
  for (const eixo of ["x", "y"]) {
    const achadas = [];
    for (const faixa of faixas) {
      if (faixa.eixo !== eixo || !faixa.data) continue;
      const pos = linhaNaFaixa(faixa, marca[eixo] + faixa.k * celula, medidas);
      if (pos !== null) achadas.push({ k: faixa.k, pos });
    }
    retas[eixo] = retasDoEixo(achadas, marca.n);
  }
  const ajustes = escolherRetas(retas.x, retas.y);
  if (!ajustes) return semAjuste;
  const eixos = Object.keys(ajustes);
  const nova = eixos.reduce((s, e) => s + ajustes[e].celula, 0) / eixos.length;
  /* O eixo sem linhas fica no meio da marca, com a célula do outro. */
  const canto = (e) => (ajustes[e]
    ? ajustes[e].pm - nova * ajustes[e].km
    : marca[e] + marca.lado / 2 - (marca.n * nova) / 2);
  return { marca: { x: canto("x"), y: canto("y"), lado: nova * marca.n, n: marca.n }, ajustada: true, eixos };
}

/* Como em midia.js: onde não há OffscreenCanvas, um canvas solto do documento. */
const criarTela = (largura, altura) => (globalThis.OffscreenCanvas
  ? new globalThis.OffscreenCanvas(largura, altura)
  : Object.assign(globalThis.document.createElement("canvas"), { width: largura, height: altura }));

/**
 * Os pixels das faixas, do arquivo, numa só decodificação pela fila de T-59. Recorta antes de desenhar: desenhar o
 * original inteiro triplica o pico de memória (nota de T-59). Volta as faixas com `data`, ou null.
 */
export async function lerFaixas(arquivo, faixas, fila = comImagemDecodificada) {
  const feito = await fila(arquivo, async (imagem) => {
    const saida = [];
    for (const faixa of faixas) {
      const { x, y, largura, altura } = faixa;
      const pedaco = await globalThis.createImageBitmap(imagem, x, y, largura, altura);
      try {
        const contexto = criarTela(largura, altura).getContext("2d", { willReadFrequently: true });
        contexto.drawImage(pedaco, 0, 0);
        saida.push({ ...faixa, data: contexto.getImageData(0, 0, largura, altura).data });
      } finally {
        pedaco.close?.();
      }
    }
    return saida;
  });
  return feito.ok ? feito.valor : null;
}

/**
 * O ajuste direto do arquivo: `ficha` é a de `inspecionarMapa`. Qualquer falha de leitura devolve a marca sem
 * ajuste, porque a calibração manual não depende dele.
 */
export async function refinarMarcaNoArquivo(arquivo, marca, ficha, { ler = lerFaixas } = {}) {
  try {
    const faixas = faixasDaMarca(marca, ficha.largura, ficha.altura);
    return refinarMarca(marca, faixas.length ? await ler(arquivo, faixas) : null);
  } catch {
    return { marca, ajustada: false, eixos: [] };
  }
}

/**
 * A primeira das `marcas` que as linhas desenhadas confirmam nos DOIS eixos e na mesma célula, ou null. Uma decodificação só
 * para todas. Imagem sem grade, ou falha de leitura, devolve null.
 */
export async function marcaPelasLinhas(arquivo, ficha, marcas, { ler = lerFaixas } = {}) {
  try {
    const porMarca = marcas.map((m) => faixasDaMarca(m, ficha.largura, ficha.altura));
    const todas = porMarca.flat();
    const lidas = todas.length ? await ler(arquivo, todas) : null;
    if (!lidas) return null;
    let de = 0;
    for (const [i, marca] of marcas.entries()) {
      const r = refinarMarca(marca, lidas.slice(de, de += porMarca[i].length));
      if (r.ajustada && r.eixos.length === 2 && Math.abs(r.marca.lado / r.marca.n - marca.lado / marca.n) <= 1) return r.marca;
    }
  } catch { /* a calibração à mão não depende disto */ }
  return null;
}

/* ============================================================ */
/* O ARQUIVO                                                     */
/* ============================================================ */

const recusa = (aviso, extra) => ({ ok: false, aviso, ...extra });

const textoEm = (bytes, i, texto) => [...texto].every((letra, n) => bytes[i + n] === letra.charCodeAt(0));
const bytesDe = async (arquivo, de, ate) => new Uint8Array(await arquivo.slice(de, ate).arrayBuffer());

/* WEBP animado (a marca do VP8X) e APNG (bloco acTL antes dos pixels). O mapa é imagem parada (seção 3.8). */
async function ehAnimada(arquivo, tipo, comeco) {
  if (tipo === "image/webp") return textoEm(comeco, 12, "VP8X") && (comeco[20] & 0x02) !== 0;
  if (tipo !== "image/png") return false;
  for (let i = 8, blocos = 0; i + 8 <= arquivo.size && blocos < 1000; blocos++) {
    const b = await bytesDe(arquivo, i, i + 8);
    if (textoEm(b, 4, "acTL")) return true;
    if (textoEm(b, 4, "IDAT")) return false;
    i += 12 + ((b[0] * 16777216) + (b[1] << 16) + (b[2] << 8) + b[3]);
  }
  return false;
}

/**
 * Confere o arquivo sem decodificar nada: volume, assinatura (PNG, JPEG ou WEBP, então vídeo sai aqui), imagem
 * parada, cabeçalho e tetos de C-20. Volta `{ ok, tipo, largura, altura, bytes, calibrar: true }`, com a largura e
 * a altura que o navegador entrega, ou `{ ok: false, aviso }`.
 */
export async function inspecionarMapa(arquivo) {
  const lote = await conferirLote([arquivo], async (entrada) => {
    const comeco = await bytesDe(entrada, 0, 32);
    const tipo = tipoDaImagem(comeco);
    if (!tipo || await ehAnimada(entrada, tipo, comeco)) return recusa(AVISOS_IMPORTACAO.IMAGEM_INVALIDA);
    const ficha = await inspecionarImagem(entrada);
    const criticos = conferirDadosCriticos({ imagem: ficha, semVersao: true });
    /* Imagem solta nunca traz escala: o `calibrar` de C-20 é o caminho normal daqui. */
    if (!criticos.ok && !criticos.calibrar) return criticos;
    return { ok: true, imagens: [ficha], elementos: { paredes: 0, portais: 0, luzes: 0 }, ficha };
  });
  if (!lote.ok) return recusa(lote.aviso);
  return { ...lote.itens[0].ficha, calibrar: true };
}

const nomeDoMapa = (arquivo) => String(arquivo?.name ?? "").replace(/\.[^.]*$/, "").trim() || "Mapa";

/** A cena de um mapa de imagem: um piso, a imagem em (0, 0) no tamanho natural, e a grade calibrada. */
export function montarCenaDoMapa({ id, ficha, sha256, grade, nome, grupo = null, arquivo = null, instante }) {
  return normalizarCena({
    id,
    versao: VERSAO_CENA,
    nome,
    grupo,
    grade,
    largura: ficha.largura,
    altura: ficha.altura,
    pisos: [{ id: novoId("piso-"), nome: "Piso 1", ordem: 0, mapas: [{ midia: sha256, x: 0, y: 0 }] }],
    origem: { formato: "imagem", versaoFormato: null, produtor: null, arquivo, sha256, importadoEm: instante },
    criadoEm: instante,
    atualizadoEm: instante,
  });
}

/**
 * Grava a imagem calibrada como cena nova: a mídia primeiro, a cena depois, e nada fica se uma das duas falhar.
 * `grade` é a de `gradeDaMarca` ou `gradeLivre`, e sem ela volta `{ ok: false, calibrar: true }` sem ler o arquivo.
 * `aoAvancar(etapa)` avisa a tela, porque decodificar um mapa grande leva alguns segundos. Volta
 * `{ ok, cenaId, sha256, novas }` ou `{ ok: false, aviso }`.
 */
export async function importarImagem(arquivo, {
  grade, nome, grupo = null, loja = lojaDeCenasDoAparelho(), deposito = depositoDoAparelho(),
  agora = () => Date.now(), aoAvancar = () => {},
} = {}) {
  if (!(grade?.celulaPx > 0)) return { ok: false, aviso: null, calibrar: true };
  aoAvancar(ETAPAS_DA_IMPORTACAO.CONFERINDO);
  const ficha = await inspecionarMapa(arquivo);
  if (!ficha.ok) return ficha;
  let sha256;
  try {
    sha256 = await sha256De(arquivo);
  } catch {
    return recusa(AVISOS_IMPORTACAO.ARQUIVO_INVALIDO);
  }
  const cena = montarCenaDoMapa({
    id: novoIdDeCena(), ficha, sha256, grade, grupo,
    nome: nome?.trim() || nomeDoMapa(arquivo), arquivo: arquivo.name ?? null, instante: agora(),
  });
  let miniatura = null;
  aoAvancar(ETAPAS_DA_IMPORTACAO.GRAVANDO);
  const feito = await gravarLote({ midias: [{ sha256 }], cenas: [cena] }, {
    temMidia: (sha) => deposito.tem(sha),
    gravarMidia: async () => {
      const r = await deposito.guardar(arquivo, {
        largura: ficha.largura, altura: ficha.altura, nomeOriginal: arquivo.name ?? null, esperado: sha256,
      });
      miniatura = r.miniatura ?? null;
      return r;
    },
    apagarMidia: (sha) => deposito.recolher({ apenas: [sha], carenciaMs: 0 }),
    lerCena: (id) => loja.lerCena(id),
    gravarCena: async (pronta) => {
      /* Imagem que o aparelho já tinha não passa por `guardar`: a miniatura está no registro dela. */
      miniatura ??= (await deposito.registroDe(sha256))?.miniatura ?? sha256;
      return loja.gravarCena({ ...pronta, miniatura });
    },
    apagarCena: (id) => loja.apagar(id, { forcar: true }),
  });
  if (!feito.ok) return recusa(feito.aviso, feito.sobras?.length ? { sobras: feito.sobras } : undefined);
  return { ok: true, cenaId: cena.id, sha256, novas: feito.midiasNovas };
}

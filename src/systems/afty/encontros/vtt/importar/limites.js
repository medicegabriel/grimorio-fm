/* VTT dos Encontros, a GUARDA DE IMPORTAÇÃO (C-20).
   Tarefa T-59, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.6, 3.9, 4.4 (C-20) e 4.6.

   Os números e os avisos moram em ../contrato-limites.js. Aqui mora quem os cobra. T-20, T-23, T-24,
   T-25 e T-26 usam. Sem DOM e sem localStorage: roda no Worker, na tela e no Node. Só importa folhas.

   A ORDEM DE UMA IMPORTAÇÃO
     1. conferirLote(arquivos, inspecionar): o volume antes de ler o primeiro arquivo, e depois um
        arquivo por vez, somando pixels, paredes, portais e luzes do lote inteiro.
     2. Dentro do `inspecionar` do leitor, sem decodificar imagem nenhuma:
        - pacote: descomprimirPacote(arquivo);
        - abrirJson(bytes, caminhos): tira as imagens do texto antes do JSON.parse;
        - inspecionarBase64(trecho) ou inspecionarImagem(blob): o tamanho e o cabeçalho;
        - conferirDadosCriticos(...): versão, dimensão e escala.
     3. Só com o lote inteiro aprovado: abrirImagemBase64(trecho), comImagemDecodificada(blob, usar),
        que decodifica uma por vez, e gravarLote(plano, deposito), mídia primeiro e cena depois.

   Toda recusa é `{ ok: false, aviso }`. Falta de escala ou de grade é `{ ok: false, calibrar: true }`.
   Nunca um valor suposto. */

import {
  AVISOS_IMPORTACAO, COPIA_PARA_SALA, LIMITES_IMPORTACAO, avisoDoLimite, bytesDoBase64,
} from "../contrato-limites.js";
import { contarElementos, medirCena, versaoFutura } from "../contrato-cena.js";

const A = AVISOS_IMPORTACAO;
const recusa = (aviso, extra) => ({ ok: false, aviso, ...extra });
const pedirCalibracao = (extra) => ({ ok: false, aviso: null, calibrar: true, ...extra });

/* ============================================================ */
/* VOLUME, ANTES DE LER                                          */
/* ============================================================ */

/** Os arquivos pelo `size`, sem ler nada: o teto de cada um e a soma. `indice` aponta o arquivo recusado. */
export function conferirArquivos(arquivos) {
  const lista = Array.from(arquivos ?? []);
  let bytes = 0;
  for (let i = 0; i < lista.length; i++) {
    const aviso = avisoDoLimite("arquivoBytes", lista[i]?.size);
    if (aviso) return recusa(aviso, { indice: i });
    bytes += lista[i].size;
  }
  const aviso = avisoDoLimite("importacaoBytes", bytes);
  return aviso ? recusa(aviso, { indice: null }) : { ok: true, bytes };
}

/* ============================================================ */
/* PACOTE COMPRIMIDO                                             */
/* ============================================================ */

const LOTE_DE_SAIDA = 8 * 1024 * 1024;
const FATIA_DE_ENTRADA = 4096;

/* O descompressor do Chrome abre cada pedaço de entrada inteiro antes de parar, e o Blob entrega
   pedaços de até 200 KB, que num gzip de zeros viram 200 MB de uma vez. Medido em T-59: uma bomba de
   1 MB levava a aba a 1,2 GB. Em fatias de 4 KB ela abre no máximo uns 4 MB além do teto. */
function emFatias(origem) {
  const leitor = origem.getReader();
  let resto = null;
  return new ReadableStream({
    async pull(saida) {
      while (!resto?.byteLength) {
        const { done, value } = await leitor.read();
        if (done) {
          saida.close();
          return;
        }
        resto = value;
      }
      saida.enqueue(resto.subarray(0, FATIA_DE_ENTRADA));
      resto = resto.subarray(FATIA_DE_ENTRADA);
    },
    cancel: (motivo) => leitor.cancel(motivo),
  });
}

/**
 * Abre o gzip do `.grimorio-cena` contando o que SAI, e aborta ao passar do teto, antes de qualquer
 * parse. `fonte` é um Blob (o File) ou um ReadableStream. `teto` e `descompressor` existem para o assert.
 */
export async function descomprimirPacote(fonte, {
  teto = LIMITES_IMPORTACAO.pacoteDescomprimidoBytes,
  descompressor = () => new DecompressionStream("gzip"),
} = {}) {
  const blocos = [];
  let lote = [];
  let noLote = 0;
  let total = 0;
  try {
    const entrada = typeof fonte?.stream === "function" ? fonte.stream() : fonte;
    const leitor = emFatias(entrada).pipeThrough(descompressor()).getReader();
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.byteLength;
      if (total > teto) {
        await leitor.cancel().catch(() => {});
        return recusa(A.PACOTE_GRANDE);
      }
      lote.push(value);
      noLote += value.byteLength;
      /* Em Blobs, que o navegador pode tirar da memória da aba: juntar tudo num vetor só no fim
         custaria o dobro. */
      if (noLote >= LOTE_DE_SAIDA) {
        blocos.push(new Blob(lote));
        lote = [];
        noLote = 0;
      }
    }
  } catch {
    return recusa(A.ARQUIVO_INVALIDO);
  }
  blocos.push(new Blob(lote));
  return { ok: true, bytes: new Uint8Array(await new Blob(blocos).arrayBuffer()) };
}

/* ============================================================ */
/* JSON SEM AS IMAGENS                                           */
/* ============================================================ */

const ASPAS = 34;
const BARRA = 92;
const VIRGULA = 44;
const ABRE_LISTA = 91;
const FECHA_LISTA = 93;
const ABRE_OBJETO = 123;
const FECHA_OBJETO = 125;
/* Os arquivos reais passam de 8 níveis por pouco. O teto impede que um `[[[[[...` encha a memória. */
const FUNDURA_MAX = 128;

function fimDoTexto(bytes, inicio) {
  let i = bytes.indexOf(ASPAS, inicio);
  while (i !== -1) {
    let barras = 0;
    for (let j = i - 1; j >= inicio && bytes[j] === BARRA; j--) barras++;
    if (barras % 2 === 0) return i;
    i = bytes.indexOf(ASPAS, i + 1);
  }
  return -1;
}

function nomeDaChave(bytes, abre, fecha, decodificador) {
  if (fecha - abre > 256) return null;
  try {
    return JSON.parse(decodificador.decode(bytes.subarray(abre, fecha + 1)));
  } catch {
    return null;
  }
}

const noCaminho = (pilha, caminhos) => caminhos.some((c) => c.length === pilha.length
  && c.every((parte, i) => (pilha[i].objeto ? pilha[i].chave === parte : parte === "*")));

/**
 * Lê o JSON de um arquivo sem passar as imagens pelo `JSON.parse`. `bytes` é o arquivo (Uint8Array).
 * `caminhos` diz onde as imagens moram: `[["image"]]` no UVTT, `[["img"], ["background", "src"]]` no
 * Foundry, `[["midia", "*", "dados"]]` no pacote (`*` é qualquer posição de lista).
 *
 * Volta `{ ok, dados, trechos, jsonBytes }`. No lugar de cada texto retirado, `dados` guarda o
 * MARCADOR dele, oito dígitos (que passam pelo `lerPacote` de C-10 como base64): `trechos[Number(m)]`
 * é o texto, ainda como bytes, sem cópia. O resto do JSON acima de 20 MB é recusado antes do parse.
 */
export function abrirJson(bytes, caminhos) {
  const decodificador = new TextDecoder();
  const teto = LIMITES_IMPORTACAO.jsonSemImagemBytes;
  const pilha = [];
  const trechos = [];
  const cortes = [];
  let retirados = 0;
  const inicio = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  let i = inicio;
  while (i < bytes.length) {
    if (i - retirados > teto) return recusa(avisoDoLimite("jsonSemImagemBytes", i - retirados));
    const c = bytes[i];
    const topo = pilha[pilha.length - 1];
    if (c === ASPAS) {
      const fim = fimDoTexto(bytes, i + 1);
      if (fim === -1) return recusa(A.ARQUIVO_INVALIDO);
      if (topo?.objeto && topo.esperaChave) {
        topo.chave = nomeDaChave(bytes, i, fim, decodificador);
        topo.esperaChave = false;
      } else if (noCaminho(pilha, caminhos)) {
        cortes.push([i + 1, fim]);
        trechos.push(bytes.subarray(i + 1, fim));
        retirados += fim - i - 1;
      }
      i = fim + 1;
      continue;
    }
    if (c === ABRE_OBJETO || c === ABRE_LISTA) {
      if (pilha.length >= FUNDURA_MAX) return recusa(A.ARQUIVO_INVALIDO);
      pilha.push({ objeto: c === ABRE_OBJETO, esperaChave: c === ABRE_OBJETO, chave: null });
    } else if (c === FECHA_OBJETO || c === FECHA_LISTA) {
      pilha.pop();
    } else if (c === VIRGULA && topo?.objeto) {
      topo.esperaChave = true;
    }
    i++;
  }
  const jsonBytes = bytes.length - retirados;
  const aviso = avisoDoLimite("jsonSemImagemBytes", jsonBytes);
  if (aviso) return recusa(aviso);

  let texto = "";
  let de = inicio;
  cortes.forEach(([abre, fecha], n) => {
    texto += decodificador.decode(bytes.subarray(de, abre)) + String(n).padStart(8, "0");
    de = fecha;
  });
  texto += decodificador.decode(bytes.subarray(de));
  try {
    return { ok: true, dados: JSON.parse(texto), trechos, jsonBytes };
  } catch {
    return recusa(A.ARQUIVO_INVALIDO);
  }
}

/* ============================================================ */
/* BASE64                                                        */
/* ============================================================ */

const INVALIDO = -1;
const ESPACO = -2;
const IGUAL = -3;
const VALOR = new Int8Array(256).fill(INVALIDO);
[..."ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"]
  .forEach((letra, i) => { VALOR[letra.charCodeAt(0)] = i; });
for (const espaco of [9, 10, 13, 32]) VALOR[espaco] = ESPACO;
VALOR[61] = IGUAL;

/** Onde o base64 começa: depois do `data:...;base64,`, quando há. Volta -1 num data URI sem base64. */
function inicioDoBase64(trecho) {
  const cabeca = new TextDecoder().decode(trecho.subarray(0, 128));
  if (!cabeca.startsWith("data:")) return 0;
  const virgula = cabeca.indexOf(",");
  return virgula !== -1 && cabeca.slice(0, virgula).endsWith(";base64") ? virgula + 1 : -1;
}

/*
 * Percorre o base64 como ele está dentro do JSON, com os escapes (`\/`, `\n`, `\u002B`). Sem `saida`,
 * só valida e conta. Com `saida`, decodifica até enchê-la. Volta null quando não é base64.
 */
function percorrerBase64(trecho, de, saida) {
  let simbolos = 0;
  let iguais = 0;
  let acumulado = 0;
  let bits = 0;
  let escritos = 0;
  for (let i = de; i < trecho.length; i++) {
    let c = trecho[i];
    if (c === BARRA) {
      const e = trecho[++i];
      if (e === 47) c = 47;
      else if (e === 110 || e === 114 || e === 116) continue;
      else if (e === 117) {
        c = parseInt(String.fromCharCode(...trecho.subarray(i + 1, i + 5)), 16);
        i += 4;
        if (!(c < 256)) return null;
      } else return null;
    }
    const v = VALOR[c];
    if (v >= 0) {
      if (iguais) return null;
      simbolos++;
      if (!saida) continue;
      acumulado = ((acumulado << 6) | v) & 0xffffff;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        saida[escritos++] = (acumulado >> bits) & 255;
        if (escritos === saida.length) return { simbolos };
      }
    } else if (v === IGUAL) {
      if (++iguais > 2) return null;
    } else if (v !== ESPACO) return null;
  }
  if (simbolos % 4 === 1 || (iguais && (simbolos + iguais) % 4 !== 0)) return null;
  return { simbolos };
}

/* ============================================================ */
/* CABEÇALHO DA IMAGEM, SEM DECODIFICAR                          */
/* ============================================================ */

const FALTAM = Object.freeze({ faltam: true });

const u16 = (b, i) => (b[i] << 8) | b[i + 1];
const u16le = (b, i) => b[i] | (b[i + 1] << 8);
const u24le = (b, i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const u32 = (b, i) => u16(b, i) * 65536 + u16(b, i + 2);
const u32le = (b, i) => u16le(b, i) + u16le(b, i + 2) * 65536;
const comeca = (b, i, texto) => [...texto].every((letra, n) => b[i + n] === letra.charCodeAt(0));

const medida = (tipo, largura, altura) => (largura > 0 && altura > 0 ? { tipo, largura, altura } : null);

/* A Orientação do EXIF (tag 0x0112), a partir do cabeçalho TIFF: de 5 a 8 o navegador entrega a
   imagem deitada. Medido no Chrome em T-59: vale no JPEG e no eXIf do PNG antes dos pixels, e não no
   WEBP nem no eXIf depois deles. */
const deitada = (tipo, largura, altura, orientacao) => (orientacao >= 5 && orientacao <= 8
  ? medida(tipo, altura, largura)
  : medida(tipo, largura, altura));

function orientacaoExif(b, tiff, ate) {
  const pequeno = comeca(b, tiff, "II");
  if (!pequeno && !comeca(b, tiff, "MM")) return null;
  const ler16 = pequeno ? u16le : u16;
  const ler32 = pequeno ? u32le : u32;
  const ifd = tiff + ler32(b, tiff + 4);
  if (!(ifd + 2 <= ate)) return null;
  const entradas = ler16(b, ifd);
  for (let n = 0; n < entradas; n++) {
    const e = ifd + 2 + n * 12;
    if (e + 12 > ate) return null;
    if (ler16(b, e) === 0x0112) return ler16(b, e + 8);
  }
  return null;
}

function cabecalhoPng(b) {
  if (b.length < 24) return FALTAM;
  if (u32(b, 8) !== 13 || !comeca(b, 12, "IHDR")) return null;
  let orientacao = null;
  /* Os blocos até o primeiro IDAT, atrás do eXIf. */
  for (let i = 33; ;) {
    if (i + 8 > b.length) return FALTAM;
    if (comeca(b, i + 4, "IDAT")) return deitada("image/png", u32(b, 16), u32(b, 20), orientacao);
    const fim = i + 8 + u32(b, i);
    if (comeca(b, i + 4, "eXIf")) {
      if (fim > b.length) return FALTAM;
      orientacao = orientacaoExif(b, i + 8, fim);
    }
    i = fim + 4;
  }
}

function cabecalhoJpeg(b) {
  let i = 2;
  let orientacao = null;
  for (;;) {
    /* Como o libjpeg: pula o que sobra até o próximo 0xFF, e os 0xFF de preenchimento. */
    while (i < b.length && b[i] !== 0xff) i++;
    while (i < b.length && b[i] === 0xff) i++;
    if (i >= b.length) return FALTAM;
    const marcador = b[i++];
    if (marcador === 0x00 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd7)) continue;
    if (marcador >= 0xd8 && marcador <= 0xda) return null;
    if (i + 2 > b.length) return FALTAM;
    const tamanho = u16(b, i);
    if (tamanho < 2) return null;
    /* SOF0 a SOF15, menos DHT (C4), JPG (C8) e DAC (CC). */
    if (marcador >= 0xc0 && marcador <= 0xcf && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc) {
      if (tamanho < 8) return null;
      if (i + 7 > b.length) return FALTAM;
      return deitada("image/jpeg", u16(b, i + 5), u16(b, i + 3), orientacao);
    }
    if (i + tamanho > b.length) return FALTAM;
    if (marcador === 0xe1 && orientacao === null && comeca(b, i + 2, "Exif\0\0")) {
      orientacao = orientacaoExif(b, i + 8, i + tamanho);
    }
    i += tamanho;
  }
}

/* Os dois blocos que carregam os pixels de um WEBP, a partir do começo do bloco. */
function blocoWebp(b, i) {
  if (comeca(b, i, "VP8 ")) {
    if (i + 18 > b.length) return FALTAM;
    if ((b[i + 8] & 1) !== 0 || b[i + 11] !== 0x9d || b[i + 12] !== 0x01 || b[i + 13] !== 0x2a) return null;
    return medida("image/webp", u16le(b, i + 14) & 0x3fff, u16le(b, i + 16) & 0x3fff);
  }
  if (i + 13 > b.length) return FALTAM;
  if (b[i + 8] !== 0x2f) return null;
  const bits = u32le(b, i + 9);
  return medida("image/webp", (bits % 16384) + 1, (Math.floor(bits / 16384) % 16384) + 1);
}

function cabecalhoWebp(b) {
  if (b.length < 20) return FALTAM;
  if (comeca(b, 12, "VP8 ") || comeca(b, 12, "VP8L")) return blocoWebp(b, 12);
  if (!comeca(b, 12, "VP8X")) return null;
  if (b.length < 30) return FALTAM;
  const tela = medida("image/webp", u24le(b, 24) + 1, u24le(b, 27) + 1);
  if (b[20] & 0x02) return tela;
  /* Imagem parada: o bloco dos pixels tem de ter o tamanho que o VP8X anuncia. */
  let i = 12;
  for (;;) {
    const tamanho = u32le(b, i + 4);
    i += 8 + tamanho + (tamanho % 2);
    if (i + 8 > b.length) return FALTAM;
    if (comeca(b, i, "VP8 ") || comeca(b, i, "VP8L")) {
      const dentro = blocoWebp(b, i);
      if (!dentro || dentro.faltam) return dentro;
      return dentro.largura === tela.largura && dentro.altura === tela.altura ? tela : null;
    }
  }
}

/** `{ tipo, largura, altura }`, `{ faltam: true }` quando o começo é curto, ou null quando não é imagem. */
export function lerCabecalho(b) {
  if (b.length < 12) return FALTAM;
  if (comeca(b, 0, "\x89PNG\r\n\x1a\n")) return cabecalhoPng(b);
  if (b[0] === 0xff && b[1] === 0xd8) return cabecalhoJpeg(b);
  if (comeca(b, 0, "RIFF") && comeca(b, 8, "WEBP")) return cabecalhoWebp(b);
  return null;
}

/** Os tetos de lado e de pixels de uma imagem. Volta o aviso, ou null. */
export function conferirDimensoes(largura, altura) {
  if (!Number.isInteger(largura) || !Number.isInteger(altura) || largura < 1 || altura < 1) return A.IMAGEM_INVALIDA;
  return avisoDoLimite("ladoPx", Math.max(largura, altura)) ?? avisoDoLimite("pixels", largura * altura);
}

const PREFIXO_INICIAL = 64 * 1024;

function aprovarCabecalho(cabecalho, bytes) {
  if (!cabecalho || cabecalho.faltam) return recusa(A.IMAGEM_INVALIDA);
  const aviso = conferirDimensoes(cabecalho.largura, cabecalho.altura);
  return aviso ? recusa(aviso) : { ok: true, ...cabecalho, bytes };
}

/**
 * Uma imagem que já é arquivo (Blob ou Uint8Array): o tamanho e o cabeçalho, sem decodificar os
 * pixels. Volta `{ ok, tipo, largura, altura, bytes }`. Largura e altura são as que o navegador
 * entrega, com a orientação do EXIF aplicada.
 */
export async function inspecionarImagem(fonte) {
  const ehBytes = fonte instanceof Uint8Array;
  const bytes = ehBytes ? fonte.byteLength : fonte?.size;
  const aviso = avisoDoLimite("imagemDecodificadaBytes", bytes);
  if (aviso) return recusa(aviso);
  for (let n = PREFIXO_INICIAL; ; n *= 8) {
    const parte = ehBytes ? fonte.subarray(0, n) : new Uint8Array(await fonte.slice(0, n).arrayBuffer());
    const cabecalho = lerCabecalho(parte);
    if (!cabecalho?.faltam || n >= bytes) return aprovarCabecalho(cabecalho, bytes);
  }
}

/**
 * A imagem em base64 (o trecho de `abrirJson`): o tamanho decodificado sai do comprimento, vezes 3/4,
 * antes de qualquer decodificação, e o cabeçalho sai de um começo curto.
 */
export function inspecionarBase64(trecho) {
  const de = inicioDoBase64(trecho);
  const contado = de === -1 ? null : percorrerBase64(trecho, de);
  const bytes = contado ? bytesDoBase64(contado.simbolos) : 0;
  if (!bytes) return recusa(A.IMAGEM_INVALIDA);
  const aviso = avisoDoLimite("imagemDecodificadaBytes", bytes);
  if (aviso) return recusa(aviso);
  for (let n = PREFIXO_INICIAL; ; n *= 8) {
    const parte = new Uint8Array(Math.min(n, bytes));
    percorrerBase64(trecho, de, parte);
    const cabecalho = lerCabecalho(parte);
    if (!cabecalho?.faltam || n >= bytes) return aprovarCabecalho(cabecalho, bytes);
  }
}

/** Decodifica o base64 num Blob. Passa pela inspeção antes, então não decodifica o que é recusado. */
export function abrirImagemBase64(trecho) {
  const ficha = inspecionarBase64(trecho);
  if (!ficha.ok) return ficha;
  const saida = new Uint8Array(ficha.bytes);
  percorrerBase64(trecho, inicioDoBase64(trecho), saida);
  return { ...ficha, blob: new Blob([saida], { type: ficha.tipo }) };
}

/* ============================================================ */
/* DADO CRÍTICO                                                  */
/* ============================================================ */

const versaoValida = (v) => (typeof v === "number" ? Number.isFinite(v) && v > 0
  : typeof v === "string" && /^\d+(\.\d+)*$/.test(v) && /[1-9]/.test(v));

/**
 * Imagem, versão do formato, dimensão e escala, antes de gravar.
 * - `imagem`: o que `inspecionarImagem` ou `inspecionarBase64` devolveu.
 * - `versaoFormato`: número ou texto numérico. A imagem solta passa `semVersao: true`.
 * - `dimensaoDeclarada`: `{ largura, altura }` em px, só quando o formato a declara. Não passe a chave
 *   quando ele não declara.
 * - `celulaPx`: o tamanho da célula que o arquivo permite calcular. Sem ele, abre a calibração.
 * A diferença acima de 1% contra `pixels_per_grid` do UVTT não é recusa: é o ajuste do leitor.
 */
export function conferirDadosCriticos({ imagem, versaoFormato, semVersao = false, dimensaoDeclarada, celulaPx } = {}) {
  if (!semVersao && !versaoValida(versaoFormato)) return recusa(A.VERSAO_NAO_SUPORTADA);
  if (!imagem?.ok) return recusa(imagem?.aviso ?? A.IMAGEM_INVALIDA);
  if (dimensaoDeclarada !== undefined
    && (dimensaoDeclarada?.largura !== imagem.largura || dimensaoDeclarada?.altura !== imagem.altura)) {
    return recusa(A.DIMENSAO_NAO_CONFERE);
  }
  if (!Number.isFinite(celulaPx) || celulaPx <= 0) return pedirCalibracao();
  return { ok: true };
}

/* ============================================================ */
/* ORÇAMENTO DO LOTE                                             */
/* ============================================================ */

const ELEMENTOS = ["paredes", "portais", "luzes"];

/** Paredes, portais e luzes das cenas (C-02), somados em todos os pisos. */
export function elementosDasCenas(cenas) {
  const total = { paredes: 0, portais: 0, luzes: 0 };
  for (const cena of cenas ?? []) {
    const n = contarElementos(cena);
    for (const k of ELEMENTOS) total[k] += n[k];
  }
  return total;
}

/**
 * O que o lote já gastou. `somar` recebe o que um arquivo traz, `{ imagens, elementos }`, e volta o
 * aviso do primeiro teto passado, ou null. As duas chaves são obrigatórias: esquecer uma passaria o
 * lote sem conta, e isso é erro de quem chama.
 */
export function criarOrcamento() {
  const total = { pixels: 0, paredes: 0, portais: 0, luzes: 0 };
  return {
    total,
    somar({ imagens, elementos } = {}) {
      if (!Array.isArray(imagens) || !ELEMENTOS.every((k) => Number.isInteger(elementos?.[k]))) {
        throw new TypeError("O orçamento pede imagens e elementos { paredes, portais, luzes }");
      }
      for (const imagem of imagens) {
        const aviso = conferirDimensoes(imagem?.largura, imagem?.altura);
        if (aviso) return aviso;
        total.pixels += imagem.largura * imagem.altura;
      }
      for (const k of ELEMENTOS) total[k] += elementos[k];
      return avisoDoLimite("pixelsDoLote", total.pixels)
        ?? ELEMENTOS.map((k) => avisoDoLimite(k, total[k])).find(Boolean)
        ?? null;
    },
  };
}

/**
 * A primeira passada, antes de decodificar ou gravar qualquer coisa. `inspecionar(arquivo, indice)` é
 * do leitor e volta `{ ok: true, imagens, elementos, ... }` ou uma recusa. Um arquivo por vez, e o
 * primeiro recusado derruba o lote inteiro. Cena que precisa de calibração volta `ok: true` com a
 * marca do leitor: quem barra a gravação sem célula é `gravarLote`.
 */
export async function conferirLote(arquivos, inspecionar) {
  const lista = Array.from(arquivos ?? []);
  const volume = conferirArquivos(lista);
  if (!volume.ok) return volume;
  const orcamento = criarOrcamento();
  const itens = [];
  for (let i = 0; i < lista.length; i++) {
    const item = await inspecionar(lista[i], i);
    if (!item?.ok) return { aviso: A.ARQUIVO_INVALIDO, ...item, ok: false, indice: i };
    const aviso = orcamento.somar(item);
    if (aviso) return recusa(aviso, { indice: i });
    itens.push(item);
  }
  return { ok: true, itens, total: { ...orcamento.total, bytes: volume.bytes } };
}

/* ============================================================ */
/* UMA IMAGEM DECODIFICADA POR VEZ                               */
/* ============================================================ */

const nada = () => {};

/**
 * Uma fila de decodificação. `comImagem(blob, usar)` confere o cabeçalho, espera a vez, decodifica,
 * chama `usar(bitmap, ficha)` e libera o bitmap antes de a próxima decodificar. Volta
 * `{ ok: true, valor }` ou uma recusa. O erro de `usar` sobe para quem chamou. `usar` não guarda o
 * bitmap nem chama a mesma fila (ela esperaria por si mesma).
 */
export function criarFilaDeImagens(decodificar = (fonte) => globalThis.createImageBitmap(fonte)) {
  let cauda = Promise.resolve();
  return function comImagem(fonte, usar) {
    const vez = cauda.then(async () => {
      const ficha = await inspecionarImagem(fonte);
      if (!ficha.ok) return ficha;
      let imagem;
      try {
        imagem = await decodificar(fonte);
      } catch {
        return recusa(A.IMAGEM_INVALIDA);
      }
      try {
        if (imagem.width !== ficha.largura || imagem.height !== ficha.altura) return recusa(A.DIMENSAO_NAO_CONFERE);
        return { ok: true, valor: await usar(imagem, ficha) };
      } finally {
        imagem.close?.();
      }
    });
    cauda = vez.then(nada, nada);
    return vez;
  };
}

/** A fila do site: dois importadores juntos também decodificam uma imagem por vez. */
export const comImagemDecodificada = criarFilaDeImagens();

/** O tamanho da Versão para Jogadores: não é recusa, a cópia é reduzida até caber. */
export function medidaDaCopiaParaSala(largura, altura) {
  const fator = Math.min(1, COPIA_PARA_SALA.ladoPx / largura, COPIA_PARA_SALA.ladoPx / altura,
    Math.sqrt(COPIA_PARA_SALA.pixels / (largura * altura)));
  return { largura: Math.max(1, Math.floor(largura * fator)), altura: Math.max(1, Math.floor(altura * fator)) };
}

/* ============================================================ */
/* GRAVAR: TUDO OU NADA                                          */
/* ============================================================ */

function exigir(resposta) {
  if (resposta !== false && resposta?.ok !== false) return;
  throw Object.assign(new Error("Gravação recusada"), { aviso: resposta?.aviso ?? null });
}

/**
 * Grava um lote já aprovado: a mídia primeiro, as cenas depois. Falha no meio desfaz: a cena
 * substituída volta, a cena nova sai, e só a mídia que ESTE lote gravou é recolhida.
 *
 * `plano`: `{ midias: [{ sha256, ... }], cenas: [cena] }`. `deposito` vem de quem chama (T-09 e T-10):
 * `temMidia(sha256)`, `gravarMidia(midia)`, `apagarMidia(sha256)`, `lerCena(id)` (null quando não
 * existe), `gravarCena(cena)` e `apagarCena(id)`. Gravação recusada lança erro, ou volta `false` ou
 * `{ ok: false, aviso }`. `sobras` lista o que não deu para desfazer. Quando `gravarMidia` cria mais
 * de uma mídia (a miniatura), ela volta `{ criadas: [sha256] }`, e o desfazer recolhe todas.
 */
export async function gravarLote({ midias = [], cenas = [] } = {}, deposito) {
  const noLote = new Set(midias.map((m) => m.sha256));
  for (const cena of cenas) {
    if (!cena?.id || versaoFutura(cena)) return recusa(A.VERSAO_NAO_SUPORTADA);
    if (!(cena.grade?.celulaPx > 0)) return pedirCalibracao({ cenaId: cena.id });
    const tamanho = medirCena(cena);
    if (tamanho.estado === "limite") return recusa(tamanho.aviso, { cenaId: cena.id });
    for (const piso of cena.pisos ?? []) {
      for (const { midia } of piso.mapas ?? []) {
        if (!noLote.has(midia) && !(await deposito.temMidia(midia))) return recusa(A.IMAGEM_INVALIDA, { cenaId: cena.id });
      }
    }
  }
  const midiasNovas = [];
  const derivadas = [];
  const feitas = [];
  try {
    for (const midia of midias) {
      if (await deposito.temMidia(midia.sha256)) continue;
      midiasNovas.push(midia.sha256);
      const resposta = await deposito.gravarMidia(midia);
      for (const sha256 of resposta?.criadas ?? []) if (sha256 !== midia.sha256) derivadas.push(sha256);
      exigir(resposta);
    }
    for (const cena of cenas) {
      feitas.push({ id: cena.id, antes: await deposito.lerCena(cena.id) });
      exigir(await deposito.gravarCena(cena));
    }
  } catch (erro) {
    const sobras = [];
    const tentar = async (id, desfazer) => {
      try {
        exigir(await desfazer());
      } catch {
        sobras.push(id);
      }
    };
    for (const { id, antes } of feitas.reverse()) {
      await tentar(id, async () => {
        if (antes) return deposito.gravarCena(antes);
        return (await deposito.lerCena(id)) ? deposito.apagarCena(id) : true;
      });
    }
    for (const sha256 of [...midiasNovas, ...derivadas]) await tentar(sha256, () => deposito.apagarMidia(sha256));
    return recusa(erro?.aviso ?? null, { erro, sobras });
  }
  return { ok: true, midiasNovas };
}

/* ============================================================ */
/* EXPORTAÇÃO                                                    */
/* ============================================================ */

/**
 * Os mesmos tetos, antes de gerar o arquivo: o exportador recusa o que o importador recusaria.
 * `midias`: `[{ bytes, largura, altura }]`. `jsonBytes`: o JSON sem os bytes das imagens.
 * `descomprimidoBytes`: o JSON inteiro. Depois de comprimir, `conferirArquivos([blob])`.
 */
export function conferirExportacao({ midias = [], cenas = [], jsonBytes, descomprimidoBytes } = {}) {
  for (const midia of midias) {
    const aviso = avisoDoLimite("imagemDecodificadaBytes", midia?.bytes);
    if (aviso) return recusa(aviso);
  }
  const aviso = criarOrcamento().somar({ imagens: midias, elementos: elementosDasCenas(cenas) })
    ?? avisoDoLimite("jsonSemImagemBytes", jsonBytes)
    ?? avisoDoLimite("pacoteDescomprimidoBytes", descomprimidoBytes);
  return aviso ? recusa(aviso) : { ok: true };
}

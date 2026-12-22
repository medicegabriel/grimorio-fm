/* VTT dos Encontros, a EXPORTAÇÃO UVTT: uma cena vira um `.dd2vtt` por piso.
   Tarefa T-26, 2026-12-14. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.6 e 3.9, com os tetos de C-20.

   É o caminho de volta de ../importar/uvtt.js (T-20): o que ele lê, sai aqui do jeito que ele lê, e UVTT, Grimório,
   UVTT preserva paredes, portas e luzes a 0,01 célula. Antes de entregar, os arquivos prontos passam pelo próprio
   `lerLoteUvtt`, num lote só: o que o importador recusaria, a exportação recusa com o mesmo aviso. ⚠ O leitor se
   registra como Worker quando é carregado dentro de um: quem for exportar num Worker próprio trata isso antes.

   O QUE VAI. Parede em `line_of_sight` (um par de pontos por parede), Objeto e Objeto Alto em
   `objects_line_of_sight`, porta e Janela em `portals` (a Janela e a porta aberta saem como `closed: false`), luz com
   a cor AARRGGBB e o alcance em células, a imagem em PNG ou WEBP (o JPEG é reescrito pelo `converter`). A porta
   secreta sai como PAREDE, como na exportação para jogadores do pacote: tirá-la abriria um buraco.

   AS CÉLULAS. `map_size` é o tamanho da imagem dividido pela célula da grade, sem arredondar. Lado que fecha num
   número inteiro de células dentro do arredondamento de 0,01 px do `celulaPx` sai inteiro. O Dungeon Alchemist grava
   os dois eixos inteiros com escalas diferentes (V-03): enquanto a grade for a que a importação mediu, a altura volta
   ao número inteiro de células do arquivo de origem. A cena vinda de UVTT repete a chave `format` ou `version` dele.

   Sem DOM e sem localStorage: roda na tela e no Node (o `converter` padrão é que pede o navegador). */

import {
  BLOQUEIO_PADRAO, ESTADO_PORTA, METROS_POR_CELULA_PADRAO, TIPO_GRADE, TIPO_PAREDE, LUZ_AMBIENTE, AVISOS_CENA,
  medirCena, normalizarCena, versaoFutura,
} from "../contrato-cena.js";
import { AVISOS_IMPORTACAO } from "../contrato-limites.js";
import { comImagemDecodificada, inspecionarImagem } from "../importar/limites.js";
import { lerLoteUvtt } from "../importar/uvtt.js";
import { sha256De } from "../midia.js";
import { AVISOS_DO_PACOTE_VTT, EXTENSAO_PACOTE, nomeDoArquivo } from "../pacote.js";

export const EXTENSAO_UVTT = ".dd2vtt";
const VERSAO_PADRAO = 0.3;
const QUALIDADE_DO_WEBP = 0.92;
const LADO_MAXIMO_DO_WEBP = 16_383;

export const AVISOS_EXPORTACAO_UVTT = Object.freeze({
  VARIA_POR_LEITOR: "Janela e Objeto Variam por Leitor",
  INDISPONIVEL: "Exportar UVTT Indisponível",
  SEM_IMAGEM: "Piso sem Imagem",
  VARIAS_IMAGENS: "Várias Imagens no Piso",
  MAPA_GIRADO: "Mapa Girado Fora do Formato",
});
const E = AVISOS_EXPORTACAO_UVTT;
const A = AVISOS_IMPORTACAO;

/** A lista do que a cena tem e o formato não leva. A ordem aqui é a da resposta. */
export const FORA_DO_UVTT = Object.freeze({
  TOKENS: "Tokens",
  NEVOA: "Névoa",
  DESENHOS: "Desenhos",
  NOTAS: "Notas",
  REGIOES: "Regiões",
  ELEVACAO: "Elevação",
  PORTAS_SECRETAS: "Portas Secretas",
  TRANCAS: "Trancas das Portas",
  TERRENO: "Paredes de Terreno",
  INVISIVEIS: "Paredes Invisíveis",
  BLOQUEIOS: "Bloqueios Ajustados",
  LUZES_APAGADAS: "Luzes Apagadas",
  LUZES_PRESAS: "Luzes Presas a Tokens",
  RAIO_CLARO: "Raio Claro das Luzes",
  METROS: "Metros por Célula",
});
const F = FORA_DO_UVTT;

const recusa = (aviso, extra) => ({ ok: false, aviso, ...extra });
const arred = (v) => Math.round(v * 1e6) / 1e6 || 0;

/** O botão Exportar UVTT fica Indisponível fora da grade quadrada (seção 3.9). */
export const podeExportarUvtt = (cena) => (cena?.grade?.tipo ?? TIPO_GRADE.QUADRADA) === TIPO_GRADE.QUADRADA;

/* ============================================================ */
/* IMAGEM                                                        */
/* ============================================================ */

/** O JPEG reescrito no navegador, em WEBP (PNG quando o lado não cabe em WEBP), pela fila de uma imagem por vez. */
export async function converterNoNavegador(blob) {
  const feito = await comImagemDecodificada(blob, (imagem) => {
    const tela = new OffscreenCanvas(imagem.width, imagem.height);
    tela.getContext("2d").drawImage(imagem, 0, 0);
    const type = Math.max(imagem.width, imagem.height) > LADO_MAXIMO_DO_WEBP ? "image/png" : "image/webp";
    return tela.convertToBlob({ type, quality: QUALIDADE_DO_WEBP });
  });
  return feito.ok ? feito.valor : null;
}

/* A imagem de um piso como o formato a leva: os bytes do depósito conferidos, e PNG ou WEBP. */
async function imagemDoPiso(sha256, { deposito, converter }) {
  const original = await deposito.original(sha256);
  if (!original) return recusa(AVISOS_DO_PACOTE_VTT.IMAGEM_AUSENTE, { faltando: [sha256] });
  const ficha = await inspecionarImagem(original);
  if (!ficha.ok) return recusa(ficha.aviso);
  if (await sha256De(original) !== sha256) return recusa(A.IMAGEM_INVALIDA);
  const medida = { largura: ficha.largura, altura: ficha.altura };
  if (ficha.tipo !== "image/jpeg") return { ok: true, blob: original, ...medida };

  let blob = null;
  try {
    blob = await converter(original, medida);
  } catch {
    return recusa(A.IMAGEM_INVALIDA);
  }
  if (!blob) return recusa(A.IMAGEM_INVALIDA);
  const feita = await inspecionarImagem(blob);
  if (!feita.ok) return recusa(feita.aviso);
  if (feita.tipo === "image/jpeg" || feita.largura !== medida.largura || feita.altura !== medida.altura) {
    return recusa(A.IMAGEM_INVALIDA);
  }
  return { ok: true, blob, ...medida };
}

/* Cópia de base64EmPartes de ../pacote.js, que não a exporta. Múltiplo de 3: os pedaços se emendam. */
const PEDACO = 3 * 8192;

async function base64EmPartes(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const partes = [];
  for (let i = 0; i < bytes.length; i += PEDACO) {
    partes.push(btoa(String.fromCharCode.apply(null, bytes.subarray(i, i + PEDACO))));
  }
  return new Blob(partes);
}

/* ============================================================ */
/* CÉLULAS                                                       */
/* ============================================================ */

/* Quantas células a imagem cobre em cada eixo, e os px de cena por célula que saem disso. */
function escalaDoPiso(cena, piso, largura, altura) {
  const { celulaPx: c, deslocX, deslocY } = cena.grade;
  const origem = piso.importacaoUvtt;
  const tamanho = origem?.tamanho;
  if (origem?.largura === largura && origem.altura === altura
    && Math.abs(origem.grade?.celulaPx - c) <= 0.005 + 1e-9
    && Math.abs(origem.grade?.deslocX - deslocX) <= 0.005 + 1e-9
    && Math.abs(origem.grade?.deslocY - deslocY) <= 0.005 + 1e-9
    && tamanho?.x > 0 && tamanho?.y > 0 && Number.isFinite(tamanho.x) && Number.isFinite(tamanho.y)) {
    return { celulas: tamanho, sx: largura / tamanho.x, sy: altura / tamanho.y };
  }
  // O `celulaPx` é guardado com duas casas: o lado que fecha dentro desse arredondamento é inteiro.
  const inteiras = (lado) => {
    const n = Math.round(lado / c);
    return n >= 1 && Math.abs(lado / n - c) <= 0.005 + 1e-9 ? n : null;
  };
  const x = inteiras(largura);
  let y = inteiras(altura);
  if (y === null && x !== null && !deslocX && !deslocY
    && cena.origem?.formato === "uvtt" && cena.origem.produtor === "Dungeon Alchemist") {
    const n = Math.round(altura / c);
    if (n >= 1 && Math.abs(altura / n - c) / c <= 0.1) y = n;
  }
  const celulas = { x: x ?? largura / c, y: y ?? altura / c };
  return { celulas, sx: largura / celulas.x, sy: altura / celulas.y };
}

/* A chave e o valor de versão: os do arquivo de onde a cena veio, ou `format: 0.3`. */
function versaoDoArquivo(origem) {
  const v = origem?.formato === "uvtt" ? origem.versaoFormato : null;
  if (typeof v === "string" && /^\d+(\.\d+)*$/.test(v) && /[1-9]/.test(v)) return { version: v };
  return { format: typeof v === "number" && v > 0 ? v : VERSAO_PADRAO };
}

/* ============================================================ */
/* ELEMENTOS                                                     */
/* ============================================================ */

/* O nível que o leitor tira de uma cor de ambiente opaca (mesma conta de ../importar/uvtt.js). */
function luzDaCor(cor) {
  const n = parseInt(cor.slice(1), 16);
  const nivel = ((n >> 16) * 0.2126 + ((n >> 8) & 255) * 0.7152 + (n & 255) * 0.0722) / 255;
  return nivel <= 0.05 ? LUZ_AMBIENTE.ESCURIDAO : nivel < 0.8 ? LUZ_AMBIENTE.PENUMBRA : LUZ_AMBIENTE.PLENA;
}

const COR_DO_AMBIENTE = Object.freeze({ plena: "#ffffff", penumbra: "#808080", escuridao: "#000000" });

function ambienteDoUvtt({ luz, cor }) {
  const cabe = cor && luzDaCor(cor) === luz;
  // Plena com cor escura é a luz já pintada na imagem: só assim o leitor devolve as duas.
  const pintada = luz === LUZ_AMBIENTE.PLENA && !!cor && !cabe;
  const rgb = cabe || pintada ? cor : COR_DO_AMBIENTE[luz];
  return { baked_lighting: pintada, ambient_light: `ff${rgb.slice(1)}` };
}

const bloqueioAjustado = (parede) => {
  const padrao = BLOQUEIO_PADRAO[parede.tipo];
  return ["movimento", "visao", "luz"].some((k) => parede.bloqueia[k] !== padrao[k]);
};

/* As quatro listas de um piso em células. `fora` junta o que ficou de fora e `varia` diz se há o que cada leitor lê de um jeito. */
function elementosDoPiso(piso, { ponto, metros, fora }) {
  const paredes = [];
  const objetos = [];
  const portais = [];
  let varia = false;
  const portal = (a, b, closed, solta) => {
    const [p, q] = [ponto(a), ponto(b)];
    portais.push({
      position: { x: arred((p.x + q.x) / 2), y: arred((p.y + q.y) / 2) },
      bounds: [p, q],
      rotation: arred(Math.atan2(q.y - p.y, q.x - p.x)),
      closed,
      freestanding: solta,
    });
  };

  for (const parede of piso.paredes) {
    if (parede.tipo === TIPO_PAREDE.TERRENO) fora.add(F.TERRENO);
    else if (parede.tipo === TIPO_PAREDE.INVISIVEL) fora.add(F.INVISIVEIS);
    else {
      if (bloqueioAjustado(parede)) fora.add(F.BLOQUEIOS);
      if (parede.tipo === TIPO_PAREDE.PAREDE) paredes.push([ponto(parede.a), ponto(parede.b)]);
      else {
        varia = true;
        if (parede.tipo === TIPO_PAREDE.JANELA) portal(parede.a, parede.b, false, false);
        else objetos.push([ponto(parede.a), ponto(parede.b)]);
      }
    }
  }
  for (const porta of piso.portas) {
    if (porta.secreta) {
      fora.add(F.PORTAS_SECRETAS);
      paredes.push([ponto(porta.a), ponto(porta.b)]);
      continue;
    }
    if (porta.estado === ESTADO_PORTA.TRANCADA) fora.add(F.TRANCAS);
    const aberta = porta.estado === ESTADO_PORTA.ABERTA;
    if (aberta) varia = true;
    portal(porta.a, porta.b, !aberta, porta.solta);
  }

  const luzes = [];
  for (const luz of piso.luzes) {
    if (luz.presaA) fora.add(F.LUZES_PRESAS);
    else if (!luz.ligada || luz.escondida) fora.add(F.LUZES_APAGADAS);
    else {
      if (luz.raioClaroM !== luz.raioPenumbraM) fora.add(F.RAIO_CLARO);
      luzes.push({
        position: ponto([luz.x, luz.y]),
        range: arred(luz.raioPenumbraM / metros),
        intensity: luz.intensidade,
        color: `ff${luz.cor.slice(1)}`,
        shadows: luz.bloqueadaPorParede,
      });
    }
  }
  return { paredes, objetos, portais, luzes, varia };
}

/* O que a cena guarda fora das listas do formato. */
function foraDaCena(cena, vtt, fora) {
  const naCena = [...Object.values(vtt?.tokens ?? {}), ...(vtt?.avulsos ?? [])].filter((t) => t?.cenaId === cena.id);
  if (naCena.length) fora.add(F.TOKENS);
  if (cena.pisos.some((p) => p.nevoa.ligada || p.nevoa.passos.length)) fora.add(F.NEVOA);
  if (cena.desenhos.length) fora.add(F.DESENHOS);
  if (cena.notas.length) fora.add(F.NOTAS);
  if (cena.pisos.some((p) => p.regioes.length)) fora.add(F.REGIOES);
  if (cena.pisos.some((p) => p.alturaM) || naCena.some((t) => t.elevacao)) fora.add(F.ELEVACAO);
  if (cena.grade.metrosPorCelula !== METROS_POR_CELULA_PADRAO) fora.add(F.METROS);
}

/* ============================================================ */
/* EXPORTAR                                                      */
/* ============================================================ */

/**
 * Gera os arquivos UVTT de uma cena C-02 (o `lerCena` da loja). `deposito` precisa de `original(sha)`. `vtt` é a chave
 * do Encontro, opcional, só para dizer que os tokens ficaram de fora.
 * Volta `{ ok, arquivos: [{ nome, blob, piso }], avisos, foraDoArquivo }` ou uma recusa (`{ ok: false, aviso }`, com
 * `calibrar` na cena sem escala, `piso` quando o problema é de um piso e `faltando` na imagem ausente). Nada é gravado.
 */
export async function exportarUvtt(bruta, { deposito, vtt = null, converter = converterNoNavegador } = {}) {
  if (versaoFutura(bruta)) return recusa(A.VERSAO_NAO_SUPORTADA);
  const cena = normalizarCena(bruta);
  if (!cena) return recusa(A.ARQUIVO_INVALIDO);
  if (!podeExportarUvtt(cena)) return recusa(E.INDISPONIVEL);
  if (!(cena.grade.celulaPx > 0)) return recusa(null, { calibrar: true });
  if (medirCena(cena).estado === "limite") return recusa(AVISOS_CENA.LIMITE);

  const pisos = [...cena.pisos].sort((a, b) => a.ordem - b.ordem);
  if (!pisos.length) return recusa(E.SEM_IMAGEM);
  for (const piso of pisos) {
    const aviso = !piso.mapas.length ? E.SEM_IMAGEM
      : piso.mapas.length > 1 ? E.VARIAS_IMAGENS
        : piso.mapas[0].rotacao ? E.MAPA_GIRADO : null;
    if (aviso) return recusa(aviso, { piso: piso.id });
  }

  const nome = nomeDoArquivo([cena]).slice(0, -EXTENSAO_PACOTE.length);
  const fora = new Set();
  foraDaCena(cena, vtt, fora);
  const arquivos = [];
  let varia = false;

  for (let i = 0; i < pisos.length; i++) {
    const piso = pisos[i];
    const [mapa] = piso.mapas;
    const imagem = await imagemDoPiso(mapa.midia, { deposito, converter });
    if (!imagem.ok) return { ...imagem, piso: piso.id };

    const { celulas, sx, sy } = escalaDoPiso(cena, piso, mapa.largura ?? imagem.largura, mapa.altura ?? imagem.altura);
    const { celulaPx, deslocX, deslocY } = cena.grade;
    // A linha da grade passa em `deslocX` mais múltiplos da célula. A coordenada UVTT conta a partir dela.
    const dx = ((deslocX % celulaPx) + celulaPx) % celulaPx;
    const dy = ((deslocY % celulaPx) + celulaPx) % celulaPx;
    const ponto = ([x, y]) => ({ x: arred((x - dx) / sx), y: arred((y - dy) / sy) });
    const itens = elementosDoPiso(piso, { ponto, metros: cena.grade.metrosPorCelula, fora });
    varia ||= itens.varia;

    const cabeca = JSON.stringify({
      ...versaoDoArquivo(cena.origem),
      resolution: {
        map_origin: ponto([mapa.x, mapa.y]),
        map_size: celulas,
        pixels_per_grid: arred(imagem.largura / celulas.x),
      },
      line_of_sight: itens.paredes,
      objects_line_of_sight: itens.objetos,
      portals: itens.portais,
      lights: itens.luzes,
      environment: ambienteDoUvtt(cena.ambiente),
    });
    // `image` é a última chave, como nas amostras (V-21).
    const partes = [cabeca.slice(0, -1), ',"image":"', await base64EmPartes(imagem.blob), '"}'];
    const sufixo = pisos.length > 1 ? `_${String(i).padStart(2, "0")}` : "";
    const nomeDoPiso = `${nome}${sufixo}${EXTENSAO_UVTT}`;
    arquivos.push({
      nome: nomeDoPiso,
      blob: new File(partes, nomeDoPiso, { type: "application/json" }),
      piso: { id: piso.id, nome: piso.nome },
    });
  }

  const lido = await lerLoteUvtt(arquivos.map((a) => a.blob));
  if (!lido.ok) {
    return recusa(lido.aviso, {
      ...(lido.calibrar ? { calibrar: true } : {}),
      piso: arquivos[lido.indice]?.piso.id ?? null,
    });
  }
  return {
    ok: true,
    arquivos,
    avisos: varia ? [E.VARIA_POR_LEITOR] : [],
    foraDoArquivo: Object.values(F).filter((item) => fora.has(item)),
  };
}

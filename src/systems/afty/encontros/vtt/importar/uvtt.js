/* VTT dos Encontros, T-20. Leitura UVTT e entrada do Worker da importação (seção 3.6). */

import {
  ESTADO_PORTA, LUZ_AMBIENTE, METROS_POR_CELULA_PADRAO, TIPO_PAREDE, medirCena,
  normalizarCena, normalizarParede, normalizarPorta,
} from "../contrato-cena.js";
import { AVISOS_IMPORTACAO } from "../contrato-limites.js";
import { novoId, novoIdDeCena } from "../cena-loja.js";
import { sha256De } from "../midia.js";
import { abrirImagemBase64, abrirJson, conferirDadosCriticos, conferirLote, inspecionarBase64 } from "./limites.js";

export const AVISOS_UVTT = Object.freeze({
  AJUSTE_ESCALA: "Escala Ajustada pela Imagem",
  ORIGEM_PADRAO: "Origem Padrão da Grade",
  ESCALA_PADRAO: "Escala Declarada Ausente",
  OBSTACULOS_AUSENTES: "Obstáculos Ficaram de Fora",
  PORTAL_AMBIGUO: "Janela ou Porta Aberta",
  LUZ_PINTADA: "Luz Já Pintada na Imagem",
  MAPA_ANIMADO: "Mapa Animado Fora do Suporte",
  IMAGEM_SEPARADA: "Imagem Separada Necessária",
  PONTOS_FORA: "Pontos Fora da Imagem",
  ELEMENTOS_INVALIDOS: "Elementos Inválidos Ignorados",
  CAMPOS_PADRAO: "Campos Ausentes ou Inválidos",
  PASSAGENS_AUSENTES: "Passagens Entre Pisos Não Vieram",
  PISOS_DIVERGENTES: "Pisos com Grade ou Ambiente Diferente",
  PISOS_GRANDES: "Pisos Grandes Demais para Uma Cena",
});

const A = AVISOS_UVTT;
const U = AVISOS_IMPORTACAO;
const MIDIA_PENDENTE = "0".repeat(64);
const recusa = (aviso, extra) => ({ ok: false, aviso, ...extra });
const ehObjeto = (valor) => valor !== null && typeof valor === "object" && !Array.isArray(valor);
const positivo = (valor) => Number.isFinite(valor) && valor > 0;
const lista = (valor) => Array.isArray(valor) ? valor : [];
const rgbHex = (canais) => "#" + canais.map((v) => v.toString(16).padStart(2, "0")).join("");
const HEX = /^#?([0-9a-f]{6}|[0-9a-f]{8})$/i;
const FF_RGBA = /^ffRGBA\(([^()]*)\)$/i;
const CANAL = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

function lerCor(valor) {
  if (typeof valor !== "string" || valor.length > 128) return null;
  const texto = valor.trim();
  const hex = HEX.exec(texto)?.[1].toLowerCase();
  if (hex) {
    return { cor: "#" + hex.slice(-6), alfa: hex.length === 8 ? parseInt(hex.slice(0, 2), 16) / 255 : 1 };
  }

  // A amostra histórica V-21 usa componentes normalizados de 0 a 1, inclusive o alfa.
  const rgba = FF_RGBA.exec(texto)?.[1].split(",").map((v) => v.trim());
  if (rgba?.length !== 4 || !rgba.every((v) => CANAL.test(v) && Number(v) <= 1)) return null;
  const [r, g, b, alfa] = rgba.map(Number);
  return { cor: rgbHex([r, g, b].map((v) => Math.round(v * 255))), alfa };
}

function produtorProvavel(dados, versao, arquivo) {
  const software = typeof dados.software === "string" ? dados.software.toLowerCase() : "";
  if (software.includes("arkenforge")) return "Arkenforge";
  if (software.includes("dungeonfog") || /\.df2vtt$/i.test(arquivo)) return "DungeonFog";
  if (software.includes("dungeondraft")) return "Dungeondraft";
  if (software.includes("dungeon alchemist") || Number(versao) === 0.2) return "Dungeon Alchemist";
  return Number(versao) === 0.3 && /\.dd2vtt$/i.test(arquivo) ? "Dungeondraft" : null;
}

function escalaDoMapa(resolucao, imagem, calibracao, avisos) {
  const tamanho = resolucao?.map_size;
  const declarado = resolucao?.pixels_per_grid;
  const medida = positivo(tamanho?.x) && positivo(tamanho?.y)
    ? [imagem.largura / tamanho.x, imagem.altura / tamanho.y] : null;
  if (medida?.every(positivo)) {
    if (!positivo(declarado)) avisos.add(A.ESCALA_PADRAO);
    if ((positivo(declarado) && medida.some((v) => Math.abs(v - declarado) / declarado > 0.01))
      || Math.abs(medida[1] - medida[0]) / medida[0] > 0.01) avisos.add(A.AJUSTE_ESCALA);
    return medida;
  }
  if (tamanho === undefined && positivo(declarado)) {
    avisos.add(A.CAMPOS_PADRAO);
    return [declarado, declarado];
  }
  return positivo(calibracao) ? [calibracao, calibracao] : null;
}

const segmentos = (linhas) => linhas.reduce((soma, linha) => soma + Math.max(0, lista(linha).length - 1), 0);

async function inspecionarUvtt(fonte, calibracao) {
  let bytes;
  try {
    bytes = new Uint8Array(await fonte.arrayBuffer());
  } catch {
    return recusa(U.ARQUIVO_INVALIDO);
  }
  if (bytes.length !== fonte.size) return recusa(U.ARQUIVO_INVALIDO);
  const json = abrirJson(bytes, [["image"]]);
  if (!json.ok) return json;
  const { dados, trechos } = json;
  if (!ehObjeto(dados) || trechos.length > 1) return recusa(U.ARQUIVO_INVALIDO);

  const versaoFormato = Object.hasOwn(dados, "format") ? dados.format : dados.version;
  if (dados.image == null) return recusa(A.IMAGEM_SEPARADA);
  if (dados.image !== "00000000" || !trechos.length) return recusa(U.IMAGEM_INVALIDA);
  const trecho = trechos[0];
  if (!trecho.length) return recusa(A.MAPA_ANIMADO);
  const imagem = inspecionarBase64(trecho);
  if (!imagem.ok) return imagem;

  const avisos = new Set();
  const arquivo = typeof fonte.name === "string" ? fonte.name : null;
  const escala = escalaDoMapa(dados.resolution, imagem, calibracao, avisos);
  const criticos = conferirDadosCriticos({ imagem, versaoFormato, celulaPx: escala?.[0] });
  if (!criticos.ok) return { ...criticos, arquivo, imagem };

  const produtor = produtorProvavel(dados, versaoFormato, arquivo);
  const paredes = lista(dados.line_of_sight);
  const objetos = lista(dados.objects_line_of_sight);
  const portais = lista(dados.portals);
  const luzes = lista(dados.lights);
  const janelas = produtor === "Dungeon Alchemist" ? portais.filter((p) => p?.closed === false).length : 0;
  if (produtor === "Dungeon Alchemist" && !Array.isArray(dados.objects_line_of_sight)) {
    avisos.add(A.OBSTACULOS_AUSENTES);
  }
  const campos = [dados.line_of_sight, dados.portals, dados.lights];
  if (campos.some((campo) => !Array.isArray(campo))
    || (Object.hasOwn(dados, "objects_line_of_sight") && !Array.isArray(dados.objects_line_of_sight))) {
    avisos.add(A.CAMPOS_PADRAO);
  }

  const base64 = fonte.slice(trecho.byteOffset, trecho.byteOffset + trecho.length);
  return {
    ok: true,
    imagens: [imagem],
    elementos: { paredes: segmentos(paredes) + segmentos(objetos) + janelas, portais: portais.length, luzes: luzes.length },
    base64, sha256: await sha256De(bytes), arquivo, versaoFormato, produtor, escala, avisos, paredes, objetos, portais, luzes,
    origemGrade: dados.resolution?.map_origin, tamanhoGrade: dados.resolution?.map_size, ambiente: dados.environment,
  };
}

function converterPontos(item) {
  const { origemGrade, escala, imagens: [{ largura, altura }], avisos } = item;
  const x0 = Number.isFinite(origemGrade?.x) ? origemGrade.x : 0;
  const y0 = Number.isFinite(origemGrade?.y) ? origemGrade.y : 0;
  if (x0 !== origemGrade?.x || y0 !== origemGrade?.y) avisos.add(A.ORIGEM_PADRAO);

  return (ponto) => {
    if (!Number.isFinite(ponto?.x) || !Number.isFinite(ponto?.y)) return null;
    const x = (ponto.x - x0) * escala[0];
    const y = (ponto.y - y0) * escala[1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (x < 0 || x > largura || y < 0 || y > altura) avisos.add(A.PONTOS_FORA);
    return [x, y];
  };
}

function converterLinhas(linhas, tipo, ponto, avisos) {
  const paredes = [];
  for (const linha of linhas) {
    const pontos = lista(linha);
    if (pontos.length < 2) avisos.add(A.ELEMENTOS_INVALIDOS);
    let a = ponto(pontos[0]);
    for (let i = 1; i < pontos.length; i++) {
      const b = ponto(pontos[i]);
      const parede = normalizarParede({ id: novoId("parede-"), a, b, tipo });
      if (parede) paredes.push(parede);
      else avisos.add(A.ELEMENTOS_INVALIDOS);
      a = b;
    }
  }
  return paredes;
}

function converterPortais(item, ponto, paredes) {
  const portas = [];
  const ambiguos = [];
  const padraoJanela = item.produtor === "Dungeon Alchemist";
  for (const fonte of item.portais) {
    const [inicio, fim] = lista(fonte?.bounds);
    const a = ponto(inicio);
    const b = ponto(fim);
    const aberta = fonte?.closed === false;
    const porta = normalizarPorta({
      id: novoId("portal-"), a, b, solta: fonte?.freestanding,
      estado: aberta ? ESTADO_PORTA.ABERTA : ESTADO_PORTA.FECHADA,
    });
    if (!porta) {
      item.avisos.add(A.ELEMENTOS_INVALIDOS);
      continue;
    }
    if (typeof fonte.closed !== "boolean" || typeof fonte.freestanding !== "boolean") item.avisos.add(A.CAMPOS_PADRAO);
    if (!aberta) {
      portas.push(porta);
      continue;
    }

    const janela = normalizarParede({ id: porta.id, a, b, tipo: TIPO_PAREDE.JANELA });
    if (padraoJanela) paredes.push(janela);
    else portas.push(porta);
    ambiguos.push({ id: porta.id, padrao: padraoJanela ? TIPO_PAREDE.JANELA : ESTADO_PORTA.ABERTA, porta, janela });
    item.avisos.add(A.PORTAL_AMBIGUO);
  }
  return { portas, ambiguos, total: portas.length + (padraoJanela ? ambiguos.length : 0) };
}

function converterLuzes(fontes, ponto, avisos) {
  const luzes = [];
  for (const fonte of fontes) {
    const posicao = ponto(fonte?.position);
    if (!posicao) {
      avisos.add(A.ELEMENTOS_INVALIDOS);
      continue;
    }
    const [x, y] = posicao;
    const cor = lerCor(fonte.color);
    const raio = Number.isFinite(fonte.range) && fonte.range >= 0 ? fonte.range * METROS_POR_CELULA_PADRAO : NaN;
    const raioValido = Number.isFinite(raio);
    if (!raioValido || !Number.isFinite(fonte.intensity) || typeof fonte.shadows !== "boolean" || !cor) {
      avisos.add(A.CAMPOS_PADRAO);
    }
    const intensidade = Number.isFinite(fonte.intensity) ? Math.min(1, Math.max(0, fonte.intensity)) : 1;
    luzes.push({
      // Cor de transparência zero não apaga a luz, como no Foundry (autor, 2026-12-24). `intensity` zero continua apagando.
      id: novoId("luz-"), x, y, cor: cor?.cor, intensidade: intensidade * (cor?.alfa || 1),
      raioClaroM: raioValido ? raio : 0, raioPenumbraM: raioValido ? raio : 0, bloqueadaPorParede: fonte.shadows,
    });
  }
  return luzes;
}

function converterAmbiente(fonte, avisos) {
  const cor = lerCor(fonte?.ambient_light);
  if (!cor || typeof fonte?.baked_lighting !== "boolean") avisos.add(A.CAMPOS_PADRAO);
  if (fonte?.baked_lighting === true) avisos.add(A.LUZ_PINTADA);
  if (!cor || fonte?.baked_lighting === true) return { luz: LUZ_AMBIENTE.PLENA, cor: cor?.cor };
  const rgb = parseInt(cor.cor.slice(1), 16);
  const nivel = ((rgb >> 16) * 0.2126 + ((rgb >> 8) & 255) * 0.7152 + (rgb & 255) * 0.0722) * cor.alfa / 255;
  const luz = nivel <= 0.05 ? LUZ_AMBIENTE.ESCURIDAO : nivel < 0.8 ? LUZ_AMBIENTE.PENUMBRA : LUZ_AMBIENTE.PLENA;
  return { luz, cor: cor.cor };
}

function prepararCena(item, grupo, importadoEm) {
  const { arquivo, avisos, escala, produtor, versaoFormato, imagens: [{ largura, altura }] } = item;
  const ponto = converterPontos(item);
  const normais = converterLinhas(item.paredes, TIPO_PAREDE.PAREDE, ponto, avisos);
  const objetos = converterLinhas(item.objetos, TIPO_PAREDE.OBJETO_ALTO, ponto, avisos);
  const paredes = [...normais, ...objetos];
  const { portas, ambiguos, total } = converterPortais(item, ponto, paredes);
  const luzes = converterLuzes(item.luzes, ponto, avisos);
  const ambiente = converterAmbiente(item.ambiente, avisos);
  const nome = arquivo?.replace(/\.[^.]+$/, "").trim() || "Mapa Importado";
  const deslocamento = (origem, passo) => Number.isFinite(origem) ? ((-origem % 1 + 1) % 1) * passo : 0;
  const grade = {
    celulaPx: escala[0],
    deslocX: deslocamento(item.origemGrade?.x, escala[0]),
    deslocY: deslocamento(item.origemGrade?.y, escala[1]),
  };
  const tamanho = item.tamanhoGrade;
  const importacaoUvtt = positivo(tamanho?.x) && positivo(tamanho?.y) ? { tamanho: { x: tamanho.x, y: tamanho.y }, largura, altura } : null;
  const cena = normalizarCena({
    id: novoIdDeCena(), nome, grupo, largura, altura, ambiente, grade,
    pisos: [{
      id: novoId("piso-"), nome: "Piso 1", mapas: [{ midia: MIDIA_PENDENTE, largura, altura }], paredes, portas, luzes,
      ...(importacaoUvtt ? { importacaoUvtt: { ...importacaoUvtt, grade } } : {}),
    }],
    origem: { formato: "uvtt", versaoFormato, produtor, arquivo, sha256: item.sha256, importadoEm },
    criadoEm: importadoEm, atualizadoEm: importadoEm,
  });
  const previa = {
    cenaId: cena.id, escalaPx: escala,
    contagens: { paredes: normais.length, objetos: objetos.length, portais: total, luzes: luzes.length },
    escolhas: { portais: ambiguos, objetos: objetos.map((objeto) => objeto.id) },
    avisos: [...avisos],
  };
  return { cena, previa };
}

/* T-21: o Dungeon Alchemist exporta um arquivo por piso, com o mesmo nome base e o sufixo _00, _01 (seção 3.6,
   passo 12). A cena tem uma grade e um ambiente só, então arquivos que divergem neles seguem como cenas separadas. */
const SUFIXO_DE_PISO = /^(.+)_(\d{2,})$/;

function somarContagens(previas) {
  const soma = {};
  for (const { contagens } of previas) {
    for (const [tipo, n] of Object.entries(contagens)) soma[tipo] = (soma[tipo] ?? 0) + n;
  }
  return soma;
}

function agruparPisos(cenas, previas) {
  const grupos = new Map();
  for (const [i, cena] of cenas.entries()) {
    const parte = SUFIXO_DE_PISO.exec(cena.nome);
    if (!parte) continue;
    const chave = JSON.stringify([parte[1], cena.grade, cena.ambiente]);
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push({ i, nome: parte[1], ordem: Number(parte[2]) });
  }
  // Mesmo nome base com grade ou ambiente diferentes: a cena não comporta os dois, e a prévia avisa.
  const porNome = new Map();
  for (const entradas of grupos.values()) {
    const lote = porNome.get(entradas[0].nome) ?? [];
    lote.push(entradas);
    porNome.set(entradas[0].nome, lote);
  }
  const extras = new Map();
  const avisar = (i, aviso) => extras.set(i, [...(extras.get(i) ?? []), aviso]);
  for (const subgrupos of porNome.values()) {
    if (subgrupos.length > 1) for (const e of subgrupos.flat()) avisar(e.i, A.PISOS_DIVERGENTES);
  }
  const unidas = new Map();
  const agrupadas = new Set();
  const dono = new Map();
  for (const entradas of grupos.values()) {
    if (entradas.length < 2 || new Set(entradas.map((e) => e.ordem)).size !== entradas.length) continue;
    const ordenadas = [...entradas].sort((a, b) => a.ordem - b.ordem);
    const base = cenas[ordenadas[0].i];
    const junta = normalizarCena({
      ...base, nome: ordenadas[0].nome,
      largura: Math.max(...ordenadas.map(({ i }) => cenas[i].largura)),
      altura: Math.max(...ordenadas.map(({ i }) => cenas[i].altura)),
      pisos: ordenadas.map(({ i, ordem }, pos) => ({ ...cenas[i].pisos[0], ordem: pos, nome: `Piso ${ordem + 1}` })),
    });
    const tamanho = medirCena(junta);
    if (junta.pisos.length !== ordenadas.length || tamanho.estado === "limite") {
      for (const { i } of entradas) avisar(i, A.PISOS_GRANDES);
      continue;
    }
    const elementos = ordenadas.map(({ i }) => previas[i]);
    const avisos = new Set([...elementos.flatMap((p) => p.avisos), A.PASSAGENS_AUSENTES]);
    if (tamanho.aviso) avisos.add(tamanho.aviso);
    unidas.set(entradas[0].i, [junta, {
      ...elementos[0], cenaId: junta.id, contagens: somarContagens(elementos),
      escolhas: { portais: elementos.flatMap((p) => p.escolhas.portais), objetos: elementos.flatMap((p) => p.escolhas.objetos) },
      avisos: [...avisos],
    }]);
    for (const { i } of entradas) dono.set(i, entradas[0].i);
    for (const { i } of entradas.slice(1)) agrupadas.add(i);
  }
  for (const [i, avisos] of extras) {
    const previa = (unidas.get(dono.get(i) ?? i) ?? [null, previas[i]])[1];
    previa.avisos = [...new Set([...previa.avisos, ...avisos])];
  }
  const pares = cenas.flatMap((c, i) => agrupadas.has(i) ? [] : [unidas.get(i) ?? [c, previas[i]]]);
  return { cenas: pares.map(([c]) => c), previas: pares.map(([, p]) => p) };
}

/**
 * Files ou Blobs de UVTT. Resultado próprio para structured clone no Worker e para gravarLote após a prévia.
 * Arquivos numerados de uma mesma cena usam a mesma grade. Calibrações manuais são indexadas na ordem dos arquivos.
 * O depósito decodifica os pixels na fila de C-20 ao gerar os blocos de cada Blob.
 */
export async function lerLoteUvtt(arquivos, { grupo = null, calibracoes = [] } = {}) {
  const lote = await conferirLote(arquivos, (fonte, i) => inspecionarUvtt(fonte, calibracoes[i]));
  if (!lote.ok) return lote;

  const cenas = [];
  const previas = [];
  const midias = new Map();
  const importadoEm = Date.now();
  for (let indice = 0; indice < lote.itens.length; indice++) {
    const item = lote.itens[indice];
    const { cena, previa } = prepararCena(item, grupo, importadoEm);
    lote.itens[indice] = { base64: item.base64, arquivo: item.arquivo };
    const tamanho = medirCena(cena);
    if (tamanho.estado === "limite") return recusa(tamanho.aviso, { indice });
    if (tamanho.aviso) previa.avisos.push(tamanho.aviso);
    cenas.push(cena);
    previas.push(previa);
  }

  // Todos os cabeçalhos, elementos e tamanhos de cena passaram antes de abrir o primeiro base64 inteiro.
  for (let indice = 0; indice < lote.itens.length; indice++) {
    const { base64, arquivo } = lote.itens[indice];
    lote.itens[indice] = null;
    let trecho;
    try {
      trecho = new Uint8Array(await base64.arrayBuffer());
    } catch {
      return recusa(U.ARQUIVO_INVALIDO, { indice });
    }
    const imagem = abrirImagemBase64(trecho);
    if (!imagem.ok) return { ...imagem, indice };
    const { largura, altura, blob } = imagem;
    const sha256 = await sha256De(blob);
    cenas[indice].pisos[0].mapas[0].midia = sha256;
    if (!midias.has(sha256)) midias.set(sha256, { sha256, blob, largura, altura, nomeOriginal: arquivo });
  }
  return { ok: true, ...agruparPisos(cenas, previas), midias: [...midias.values()], total: lote.total };
}

/**
 * Entrada dedicada de Worker. Recebe { id, arquivos, opcoes } e devolve { id, resultado }.
 * A prévia cria o Worker de módulo quando o usuário escolhe o arquivo.
 */
const EscopoDoWorker = globalThis.DedicatedWorkerGlobalScope;
if (EscopoDoWorker && globalThis instanceof EscopoDoWorker) {
  globalThis.addEventListener("message", async ({ data }) => {
    if (!ehObjeto(data)) return;
    const { id, arquivos, opcoes } = data;
    let resultado;
    try {
      resultado = await lerLoteUvtt(arquivos, opcoes);
    } catch {
      resultado = recusa(U.ARQUIVO_INVALIDO);
    }
    globalThis.postMessage({ id, resultado });
  });
}

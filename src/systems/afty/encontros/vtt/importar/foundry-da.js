/* VTT dos Encontros, T-23. Exportações Foundry do Dungeon Alchemist (E-13). */

import {
  BLOQUEIO, ESTADO_PORTA, LUZ_AMBIENTE, METROS_POR_CELULA_PADRAO, TIPO_GRADE, TIPO_PAREDE,
  medirCena, normalizarCena, normalizarGrade, normalizarParede, normalizarPorta,
} from "../contrato-cena.js";
import { AVISOS_IMPORTACAO, avisoDoLimite } from "../contrato-limites.js";
import { novoId, novoIdDeCena } from "../cena-loja.js";
import { sha256De } from "../midia.js";
import {
  abrirImagemBase64, abrirJson, conferirArquivos, conferirDadosCriticos, conferirLote,
  inspecionarBase64, inspecionarImagem,
} from "./limites.js";

export const AVISOS_FOUNDRY_DA = Object.freeze({
  IMAGEM_SEPARADA: "Imagem Separada Necessária",
  MAPA_ANIMADO: "Mapa Animado Fora do Suporte",
  ESCALA_INVALIDA: "Escala em Pés Necessária",
  PONTOS_FORA: "Pontos Fora da Imagem",
  ELEMENTOS_INVALIDOS: "Elementos Inválidos Ignorados",
  CAMPOS_PADRAO: "Campos Ausentes ou Inválidos",
});

const A = AVISOS_FOUNDRY_DA;
const U = AVISOS_IMPORTACAO;
const CAMINHOS_DA_IMAGEM = [["img"], ["background", "src"], ["levels", "*", "background", "src"]];
const MIDIA_PENDENTE = "0".repeat(64);
const PES_POR_CELULA = 5;
const METROS_POR_PE = METROS_POR_CELULA_PADRAO / PES_POR_CELULA;
const BLOQUEIOS_LEGADOS = new Map([[0, BLOQUEIO.NAO], [1, BLOQUEIO.SIM], [2, BLOQUEIO.LIMITADA]]);
const BLOQUEIOS_MODERNOS = new Map([[0, BLOQUEIO.NAO], [10, BLOQUEIO.LIMITADA], [20, BLOQUEIO.SIM]]);
const ESTADOS_DA_PORTA = [ESTADO_PORTA.FECHADA, ESTADO_PORTA.ABERTA, ESTADO_PORTA.TRANCADA];

const recusa = (aviso, extra) => ({ ok: false, aviso, ...extra });
const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const coordenada = (v) => Number.isFinite(v) && Number.isFinite(v * 100);
const nomeDoArquivo = (fonte) => typeof fonte?.name === "string" ? fonte.name : null;
const corHex = (valor) => typeof valor === "string" && /^#[0-9a-f]{6}$/i.test(valor) ? valor.toLowerCase() : null;

function versaoDoEsquema(dados) {
  if (Array.isArray(dados.levels)) return 14;
  // Os dois exportadores da versão 1.8.10 escrevem a estrutura antiga, sem campo de versão.
  const moderna = ehObjeto(dados.grid) || ehObjeto(dados.background)
    || dados.walls.some((p) => p && (Object.hasOwn(p, "sight") || Object.hasOwn(p, "light")))
    || dados.lights.some((l) => l && Object.hasOwn(l, "config"));
  return moderna ? 10 : 9;
}

function gradeDoMapa(dados, calibracao) {
  const grid = ehObjeto(dados.grid) ? dados.grid : null;
  const distancia = grid?.distance ?? dados.gridDistance;
  const unidades = grid?.units ?? dados.gridUnits;
  const metrosPorCelula = Number.isFinite(distancia) ? distancia * METROS_POR_PE : null;
  if (!coordenada(distancia) || metrosPorCelula < 0.005 || typeof unidades !== "string"
    || !/^(?:ft|feet|foot)$/i.test(unidades.trim())) return null;

  const declarada = normalizarGrade({
    celulaPx: grid ? grid.size : dados.grid,
    deslocX: dados.shiftX,
    deslocY: dados.shiftY,
    metrosPorCelula,
  });
  if (declarada.celulaPx && (grid?.type == null || grid.type === 1)
    && (dados.shiftX == null || coordenada(dados.shiftX)) && (dados.shiftY == null || coordenada(dados.shiftY))) {
    return declarada;
  }
  if (calibracao?.tipo != null && calibracao.tipo !== TIPO_GRADE.QUADRADA) {
    return { ...declarada, celulaPx: null };
  }
  return normalizarGrade({
    celulaPx: calibracao?.celulaPx, deslocX: calibracao?.deslocX, deslocY: calibracao?.deslocY, metrosPorCelula,
  });
}

function fonteDaImagem(dados, trechos) {
  // Os valores das imagens são marcadores criados por abrirJson. Um caminho local ou URL
  // no JSON apenas remete ao arquivo que o usuário seleciona. Nunca é aberto pelo adaptador.
  const decodificador = new TextDecoder();
  const trecho = [dados.levels?.[0]?.background?.src, dados.background?.src, dados.img]
    .filter((v) => typeof v === "string" && /^\d{8}$/.test(v))
    .map((v) => trechos[Number(v)])
    .find((t) => t && decodificador.decode(t.subarray(0, 5)).toLowerCase() === "data:");
  return { trecho, video: trecho && decodificador.decode(trecho.subarray(0, 11)).toLowerCase() === "data:video/" };
}

async function inspecionarPar(fonte, imagemSeparada, calibracao) {
  const bytes = new Uint8Array(await fonte.arrayBuffer());
  if (bytes.length !== fonte.size) return recusa(U.ARQUIVO_INVALIDO);
  const json = abrirJson(bytes, CAMINHOS_DA_IMAGEM);
  if (!json.ok) return json;
  const { dados, trechos } = json;
  if (!ehObjeto(dados) || !Array.isArray(dados.walls) || !Array.isArray(dados.lights)) {
    return recusa(U.ARQUIVO_INVALIDO);
  }
  // O exportador V14 guarda a imagem dentro do nível. A conversão Foundry atual é de um piso.
  if (dados.levels != null && (!Array.isArray(dados.levels) || dados.levels.length !== 1 || !ehObjeto(dados.levels[0]))) {
    return recusa(U.VERSAO_NAO_SUPORTADA);
  }
  if (trechos.length > CAMINHOS_DA_IMAGEM.length) return recusa(U.ARQUIVO_INVALIDO);
  const { trecho, video } = fonteDaImagem(dados, trechos);
  const avisoJson = avisoDoLimite("jsonSemImagemBytes", bytes.length - (trecho?.length ?? 0));
  if (avisoJson) return recusa(avisoJson);
  if (video) return recusa(A.MAPA_ANIMADO);
  if (!trecho && !imagemSeparada) return recusa(A.IMAGEM_SEPARADA, { imagemSeparada: true });

  const imagem = trecho ? inspecionarBase64(trecho) : await inspecionarImagem(imagemSeparada);
  if (!imagem.ok) return imagem;
  const grade = gradeDoMapa(dados, calibracao);
  if (!grade) return recusa(A.ESCALA_INVALIDA);
  const versaoFormato = versaoDoEsquema(dados);
  const dimensaoDeclarada = { largura: dados.width, altura: dados.height };
  const criticos = conferirDadosCriticos({ imagem, versaoFormato, dimensaoDeclarada, celulaPx: grade.celulaPx });
  const arquivo = nomeDoArquivo(fonte);
  if (!criticos.ok) return { ...criticos, arquivo, imagem };

  // Conta segmentos antes de converter, inclusive os inválidos.
  const portais = dados.walls.filter((p) => p?.door === 1 || p?.door === 2).length;
  return {
    ok: true,
    imagens: [imagem],
    elementos: { paredes: dados.walls.length - portais, portais, luzes: dados.lights.length },
    dados, grade, arquivo, versaoFormato, sha256: await sha256De(bytes),
    imagemSeparada, base64: trecho ? fonte.slice(trecho.byteOffset, trecho.byteOffset + trecho.length) : null,
  };
}

function converterParede(fonte, segmento) {
  const porta = fonte.door ?? 0;
  if (porta === 1 || porta === 2) {
    const ds = fonte.ds ?? 0;
    const estado = Number.isInteger(ds) ? ESTADOS_DA_PORTA[ds] : null;
    return estado ? normalizarPorta({ ...segmento, estado, secreta: porta === 2 }) : null;
  }
  if (porta !== 0) return null;

  const moderna = Object.hasOwn(fonte, "sight") || Object.hasOwn(fonte, "light");
  const movimento = moderna ? fonte.move === 20 : fonte.move === 1;
  if (fonte.move !== 0 && !movimento) return null;
  const visao = moderna ? BLOQUEIOS_MODERNOS.get(fonte.sight) : BLOQUEIOS_LEGADOS.get(fonte.sense);
  const luz = moderna ? BLOQUEIOS_MODERNOS.get(fonte.light) : visao;
  if (!visao || !luz) return null;

  let tipo = TIPO_PAREDE.PAREDE;
  if (visao === BLOQUEIO.NAO && luz === BLOQUEIO.NAO) tipo = TIPO_PAREDE.JANELA;
  else if (visao === BLOQUEIO.LIMITADA || luz === BLOQUEIO.LIMITADA) {
    tipo = movimento ? TIPO_PAREDE.OBJETO_ALTO : TIPO_PAREDE.TERRENO;
  }
  return normalizarParede({ ...segmento, tipo, bloqueia: { movimento, visao, luz } });
}

function pontoFora(x, y, imagem) {
  return x < 0 || x > imagem.largura || y < 0 || y > imagem.altura;
}

function converterSegmentos(fontes, imagem, avisos) {
  const paredes = [];
  const portas = [];
  for (const fonte of fontes) {
    const c = fonte?.c;
    if (!Array.isArray(c) || c.length !== 4 || !c.every(coordenada)) {
      avisos.add(A.ELEMENTOS_INVALIDOS);
      continue;
    }
    const [x0, y0, x1, y1] = c;
    const convertida = converterParede(fonte, { id: novoId("segmento-"), a: [x0, y0], b: [x1, y1] });
    if (!convertida) {
      avisos.add(A.ELEMENTOS_INVALIDOS);
      continue;
    }
    if (pontoFora(x0, y0, imagem) || pontoFora(x1, y1, imagem)) avisos.add(A.PONTOS_FORA);
    (convertida.estado ? portas : paredes).push(convertida);
  }
  return { paredes, portas };
}

function converterLuzes(fontes, imagem, avisos) {
  const luzes = [];
  for (const fonte of fontes) {
    const { x, y } = fonte ?? {};
    const config = fonte?.config;
    const { bright, dim } = config ?? fonte ?? {};
    if (![x, y, bright, dim].every(coordenada) || bright < 0 || dim < 0) {
      avisos.add(A.ELEMENTOS_INVALIDOS);
      continue;
    }
    const corFonte = config ? config.color : fonte.tintColor;
    const alfa = config ? config.alpha : fonte.tintAlpha;
    const cor = corHex(corFonte);
    if ((corFonte != null && !cor) || !Number.isFinite(alfa) || alfa < 0 || alfa > 1 || bright > dim) {
      avisos.add(A.CAMPOS_PADRAO);
    }
    if (pontoFora(x, y, imagem)) avisos.add(A.PONTOS_FORA);
    luzes.push({
      // `tintAlpha` e `config.alpha` são a transparência da COR, e o Dungeon Alchemist exporta zero em luz acesa. Zero entra com
      // intensidade 1 (autor, 2026-12-24), porque zero aqui apagaria a luz. Quem a desliga é `hidden`.
      id: novoId("luz-"), x, y, cor, intensidade: alfa === 0 ? 1 : alfa,
      raioClaroM: bright * METROS_POR_PE, raioPenumbraM: dim * METROS_POR_PE,
      bloqueadaPorParede: fonte.walls, ligada: fonte.hidden !== true,
    });
  }
  return luzes;
}

function ambienteDaCena(dados, avisos) {
  const globalLight = dados.environment?.globalLight?.enabled ?? dados.globalLight;
  const darkness = dados.environment?.darknessLevel ?? dados.darkness;
  if (typeof globalLight !== "boolean" || !Number.isFinite(darkness) || darkness < 0 || darkness > 1) {
    avisos.add(A.CAMPOS_PADRAO);
  }
  if (globalLight === false || darkness >= 1) return { luz: LUZ_AMBIENTE.ESCURIDAO };
  return { luz: darkness > 0 ? LUZ_AMBIENTE.PENUMBRA : LUZ_AMBIENTE.PLENA };
}

function prepararCena(item, grupo, importadoEm) {
  const { dados, arquivo, grade, versaoFormato, imagens: [imagem] } = item;
  const { largura, altura } = imagem;
  const avisos = new Set();
  const { paredes, portas } = converterSegmentos(dados.walls, imagem, avisos);
  const luzes = converterLuzes(dados.lights, imagem, avisos);
  const ambiente = ambienteDaCena(dados, avisos);
  const nome = (typeof dados.name === "string" && dados.name.trim()) || arquivo?.replace(/\.[^.]+$/, "") || "Mapa Importado";
  const cena = normalizarCena({
    id: novoIdDeCena(), nome, grupo, largura, altura, ambiente, grade,
    pisos: [{ id: novoId("piso-"), nome: "Piso 1", mapas: [{ midia: MIDIA_PENDENTE, largura, altura }], paredes, portas, luzes }],
    origem: { formato: "foundry-da", versaoFormato, produtor: "Dungeon Alchemist", arquivo, sha256: item.sha256, importadoEm },
    criadoEm: importadoEm, atualizadoEm: importadoEm,
  });
  const previa = {
    cenaId: cena.id,
    contagens: {
      paredes: paredes.filter((p) => p.tipo === TIPO_PAREDE.PAREDE).length,
      janelas: paredes.filter((p) => p.tipo === TIPO_PAREDE.JANELA).length,
      objetos: paredes.filter((p) => p.tipo === TIPO_PAREDE.OBJETO_ALTO || p.tipo === TIPO_PAREDE.TERRENO).length,
      portais: portas.length, luzes: luzes.length,
    },
    escalaPx: [grade.celulaPx, grade.celulaPx], avisos: [...avisos],
    // O Foundry já declara as restrições; a prévia usa as mesmas listas de escolhas do UVTT.
    escolhas: { objetos: [], portais: [] },
  };
  return { cena, previa };
}

async function abrirMidia(item) {
  const [{ tipo, largura, altura }] = item.imagens;
  const { base64, imagemSeparada } = item;
  if (!base64) {
    return { ok: true, blob: imagemSeparada.slice(0, imagemSeparada.size, tipo), largura, altura };
  }
  const bytes = new Uint8Array(await base64.arrayBuffer());
  return abrirImagemBase64(bytes);
}

/**
 * Cada entrada traz { json: File ou Blob, imagem?: File ou Blob }. A calibração por índice recebe
 * { celulaPx, deslocX, deslocY } quando a grade declarada não serve. Devolve o plano de gravarLote
 * e as prévias, como o leitor UVTT. A imagem fica em Blob até o depósito abrir os pixels na fila.
 */
export async function lerLoteFoundryDa(entradas, { grupo = null, calibracoes = [] } = {}) {
  const pares = Array.from(entradas ?? []);
  const invalido = pares.findIndex((par) => !ehObjeto(par) || !par.json);
  if (invalido >= 0) return recusa(U.ARQUIVO_INVALIDO, { indice: invalido });
  const arquivos = pares.flatMap(({ json, imagem }, indice) => (
    imagem ? [{ fonte: json, indice }, { fonte: imagem, indice }] : [{ fonte: json, indice }]
  ));
  const volume = conferirArquivos(arquivos.map(({ fonte }) => fonte));
  if (!volume.ok) return { ...volume, indice: arquivos[volume.indice]?.indice ?? null };

  const lote = await conferirLote(pares.map(({ json }) => json), async (fonte, i) => {
    try {
      return await inspecionarPar(fonte, pares[i].imagem, calibracoes[i]);
    } catch {
      return recusa(U.ARQUIVO_INVALIDO);
    }
  });
  if (!lote.ok) return lote;

  const cenas = [];
  const previas = [];
  const importadoEm = Date.now();
  for (const [indice, item] of lote.itens.entries()) {
    const { cena, previa } = prepararCena(item, grupo, importadoEm);
    const tamanho = medirCena(cena);
    if (tamanho.estado === "limite") return recusa(tamanho.aviso, { indice });
    if (tamanho.aviso) previa.avisos.push(tamanho.aviso);
    cenas.push(cena);
    previas.push(previa);
  }

  const midias = new Map();
  for (const [indice, item] of lote.itens.entries()) {
    try {
      const imagem = await abrirMidia(item);
      if (!imagem.ok) return { ...imagem, indice };
      const { blob, largura, altura } = imagem;
      const sha256 = await sha256De(blob);
      cenas[indice].pisos[0].mapas[0].midia = sha256;
      const nomeOriginal = item.base64 ? item.arquivo : nomeDoArquivo(item.imagemSeparada);
      if (!midias.has(sha256)) midias.set(sha256, { sha256, blob, largura, altura, nomeOriginal });
    } catch {
      return recusa(U.IMAGEM_INVALIDA, { indice });
    }
  }
  return { ok: true, cenas, midias: [...midias.values()], previas, total: { ...lote.total, bytes: volume.bytes } };
}

const EscopoDoWorker = globalThis.DedicatedWorkerGlobalScope;
if (EscopoDoWorker && globalThis instanceof EscopoDoWorker) {
  globalThis.addEventListener("message", async ({ data }) => {
    if (!ehObjeto(data)) return;
    const { id, entradas, opcoes } = data;
    let resultado;
    try {
      resultado = await lerLoteFoundryDa(entradas, opcoes);
    } catch {
      resultado = recusa(U.ARQUIVO_INVALIDO);
    }
    globalThis.postMessage({ id, resultado });
  });
}

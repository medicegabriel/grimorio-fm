import { AVISOS_DO_VTT, passoDoVtt } from "../redutor.js";
import { chaveDaCena, COMPORTAMENTO_REGIAO, FORMA, versaoFutura, VISIVEL_PARA } from "./contrato-cena.js";
import { MODO_AUTOMACAO, normalizarPosicao } from "./contrato-chave.js";
import { segmentosCruzam } from "./paredes.js";
import { pisoDaCena } from "./telas/mapas.js";

export const AVISOS_DOS_PISOS = Object.freeze({
  CENA_MUDOU: "Cena Mudou",
  DESTINO_INVALIDO: "Destino da Passagem Inválido",
  PASSAGEM_MUDOU: "Passagem Mudou",
});

const cenaValida = (cena) => !!chaveDaCena(cena?.id) && !versaoFutura(cena);
const mesmoLocal = (a, b) => !!a && !!b && a.cenaId === b.cenaId && a.piso === b.piso;
const mesmaPosicao = (a, b) => mesmoLocal(a, b) && a.x === b.x && a.y === b.y;
const posicao = (t) => t && { cenaId: t.cenaId, piso: t.piso ?? null, x: t.x, y: t.y };

/** Configuração da mesa (C-01). Encontros anteriores à T-18 continuam em Sugerir. */
export function modoDasPassagens(chave) {
  const modo = chave?.automacao?.itens?.passagens;
  return Object.values(MODO_AUTOMACAO).includes(modo) ? modo : MODO_AUTOMACAO.SUGERIR;
}

export function modoEfetivoDasPassagens(chave) {
  const modo = modoDasPassagens(chave);
  return chave?.automacao?.pausada === true && modo === MODO_AUTOMACAO.AUTOMATICO ? MODO_AUTOMACAO.SUGERIR : modo;
}

export function pisosOrdenados(cena) {
  return cenaValida(cena) ? [...(cena.pisos ?? [])].sort((a, b) => a.ordem - b.ordem) : [];
}

/** Só Eu pode usar esta referência na câmera do aparelho. Piso omitido significa o primeiro (C-01). */
export function localDoPiso(cena, piso = null) {
  if (!cenaValida(cena)) return null;
  const achado = pisoDaCena(cena, piso);
  if (piso != null && achado?.id !== piso) return null;
  return { cenaId: cena.id, piso: achado?.id ?? null };
}

function localDaPosicao(cena, p) {
  return p && cena?.id === p.cenaId ? localDoPiso(cena, p.piso) : null;
}

/** O mesmo recorte vale para as fontes de visão individuais, compartilhadas e de espectador.
 * Quem chama fornece os tokens já autorizados para o participante. */
export function tokensNoPiso(tokens, cena, piso = null) {
  const local = localDoPiso(cena, piso);
  if (!local) return [];
  const primeiro = piso == null ? local.piso : pisoDaCena(cena, null)?.id ?? null;
  return tokens.filter((t) => t?.cenaId === local.cenaId && (t.piso ?? primeiro) === local.piso);
}

/** A câmera na própria vez recebe apenas a posição de um token que a pessoa controla. */
export function localDaVez(token, cena) {
  const local = localDaPosicao(cena, token);
  return local && Number.isFinite(token.x) && Number.isFinite(token.y) ? { ...local, x: token.x, y: token.y } : null;
}

/** A Ordem pode usar este rótulo sem mandar a posição do token ao participante. */
export function marcaNaOrdem(token, cenaDoToken, localVisto, controla = false) {
  const local = localDaPosicao(cenaDoToken, token);
  return !controla && localVisto && local && !mesmoLocal(local, localVisto) ? "Em Outra Cena" : null;
}

function contorno({ tipo, pontos }) {
  if (tipo === FORMA.POLIGONO) return pontos;
  const [[x0, y0], [x1, y1]] = pontos;
  if (x0 === x1 || y0 === y1) return [];
  return [pontos[0], [x1, y0], pontos[1], [x0, y1]];
}

function entrouNaForma(forma, de, para) {
  if (forma.tipo === FORMA.CIRCULO) {
    const [[x, y], [bordaX, bordaY]] = forma.pontos;
    const raio = Math.hypot(bordaX - x, bordaY - y);
    if (!raio || Math.hypot(de.x - x, de.y - y) <= raio) return false;
    const dx = para.x - de.x;
    const dy = para.y - de.y;
    const t = Math.max(0, Math.min(1, ((x - de.x) * dx + (y - de.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(de.x + t * dx - x, de.y + t * dy - y) <= raio;
  }

  const pontos = contorno(forma);
  let dentro = false;
  let cruzou = false;
  const trecho = { a: [de.x, de.y], b: [para.x, para.y] };
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[j];
    const b = pontos[i];
    const [x0, y0] = a;
    const [x1, y1] = b;
    const dx = x1 - x0;
    const dy = y1 - y0;
    if (Math.abs((de.x - x0) * dy - (de.y - y0) * dx) <= 1e-8 * Math.hypot(dx, dy)
        && (de.x - x0) * (de.x - x1) + (de.y - y0) * (de.y - y1) <= 0) return false;
    if ((y0 > de.y) !== (y1 > de.y) && de.x < x0 + dx * (de.y - y0) / dy) dentro = !dentro;
    if (!cruzou) cruzou = segmentosCruzam(trecho, { a, b });
  }
  return !dentro && cruzou;
}

function destinoNaCena(destino, cena) {
  const local = localDaPosicao(cena, destino);
  if (!local) return null;
  const p = normalizarPosicao({ ...local, x: destino.x, y: destino.y });
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
}

function rotuloDaPassagem(cena, de, para) {
  if (de.cenaId !== para.cenaId) return "Atravessar";
  const ordem = pisosOrdenados(cena).map((p) => p.id);
  return ordem.indexOf(para.piso) > ordem.indexOf(de.piso) ? "Subir" : "Descer";
}

/**
 * Avalia um trecho aceito pelo movimento. `de` é a posição anterior, `token` a posição após o trecho.
 * Se o trecho cruza várias passagens válidas, vale a primeira na lista do piso.
 * A confirmação em Sugerir e a decisão em Automático usam o mesmo passo.
 */
export function passagemAoEntrar({ cena, de, token, lerCena, modo = MODO_AUTOMACAO.SUGERIR, papel = "jogador" }) {
  if (modo !== MODO_AUTOMACAO.SUGERIR && modo !== MODO_AUTOMACAO.AUTOMATICO) return null;
  const origem = posicao(token);
  const anterior = posicao(de);
  const local = localDaPosicao(cena, origem);
  if (!mesmoLocal(local, localDaPosicao(cena, anterior))) return null;
  if (![origem.x, origem.y, anterior.x, anterior.y].every(Number.isFinite)) return null;
  if (origem.x === anterior.x && origem.y === anterior.y) return null;

  const piso = pisoDaCena(cena, local.piso);
  for (const regiao of piso?.regioes ?? []) {
    if (regiao.comportamento !== COMPORTAMENTO_REGIAO.PASSAGEM || !regiao.destino
        || (papel !== "mestre" && regiao.visivelPara !== VISIVEL_PARA.TODOS)
        || !entrouNaForma(regiao.forma, anterior, origem)) continue;
    const cenaAlvo = regiao.destino.cenaId === cena.id ? cena : lerCena?.(regiao.destino.cenaId);
    const destino = destinoNaCena(regiao.destino, cenaAlvo);
    if (!destino || mesmoLocal(local, destino)) continue;
    return { regiaoId: regiao.id, de: anterior, origem: { ...origem, versao: token.versao ?? 0 },
      destino, modo, rotulo: rotuloDaPassagem(cena, local, destino) };
  }
  return null;
}

/** Passo para acoes.vtt. Confere o token e a passagem no estado atual, inclusive após abrir a sugestão. */
export function passoDaPassagem(id, proposta, { lerCena, papel, movimento } = {}) {
  return (chave, contexto) => {
    if (movimento?.opId && chave.trilha?.some((m) => m.opId === movimento.opId)) return chave;
    const token = Object.hasOwn(chave.tokens ?? {}, id) ? chave.tokens[id] : null;
    if (!token) throw new Error(AVISOS_DO_VTT.FORA_DO_MAPA);
    const { origem, de, modo, regiaoId, destino } = proposta;
    if (origem.versao !== (token.versao ?? 0) || !mesmaPosicao(origem, posicao(token))) {
      throw new Error(AVISOS_DO_VTT.MOVIDO_POR_OUTRA_PESSOA);
    }
    const efetivo = modoEfetivoDasPassagens(chave);
    if (modo === MODO_AUTOMACAO.AUTOMATICO && efetivo !== MODO_AUTOMACAO.AUTOMATICO) {
      throw new Error(AVISOS_DOS_PISOS.PASSAGEM_MUDOU);
    }
    const atual = passagemAoEntrar({ cena: lerCena(token.cenaId), de, token, lerCena, modo: efetivo, papel });
    if (atual?.regiaoId !== regiaoId || !mesmaPosicao(atual?.destino, destino)) {
      throw new Error(AVISOS_DOS_PISOS.PASSAGEM_MUDOU);
    }
    const tipo = token.cenaId === atual.destino.cenaId ? "TROCAR_PISO" : "MOVER_TOKEN";
    return passoDoVtt({ tipo, id, ...atual.destino, movimento, versaoEsperada: origem.versao })(chave, contexto);
  };
}

/**
 * Levar Todos move os tokens da cena ativa, inclusive de outros pisos dela. Levar Selecionados
 * limita esse grupo a `ids`. `chegada` é o destino C-05 escolhido pelo Mestre, ou null para a bandeja.
 * O gancho aplica a troca e os movimentos de uma vez. Para Só Eu, use localDoPiso na câmera.
 */
export function passoDaTrocaDeCena({ deCenaId, cenaId, modo, ids = [], chegada = null, lerCena }) {
  const selecionados = new Set(ids);
  return (chave, contexto) => {
    if (cenaId && chave.cenaAtiva === cenaId) return chave;
    if ((chave.cenaAtiva ?? null) !== deCenaId) throw new Error(AVISOS_DOS_PISOS.CENA_MUDOU);
    const cena = lerCena(cenaId);
    if (cena?.id !== cenaId || !cenaValida(cena)) throw new Error(AVISOS_DO_VTT.CENA_INVALIDA);
    const destino = chegada && destinoNaCena(chegada, cena);
    if (chegada && !destino) throw new Error(AVISOS_DOS_PISOS.DESTINO_INVALIDO);
    if (modo !== "todos" && modo !== "selecionados") throw new Error(AVISOS_DO_VTT.ACAO_DESCONHECIDA);

    const levar = Object.entries(chave.tokens ?? {})
      .filter(([id, t]) => t.cenaId === deCenaId && (modo === "todos" || selecionados.has(id)))
      .map(([id]) => id);
    let nova = passoDoVtt({ tipo: "TROCAR_CENA", cenaId })(chave, contexto);
    if (!destino) return passoDoVtt({ tipo: "TIRAR_TOKEN", ids: levar })(nova, contexto);
    for (const id of levar) nova = passoDoVtt({ tipo: "MOVER_TOKEN", id, ...destino })(nova, contexto);
    return nova;
  };
}

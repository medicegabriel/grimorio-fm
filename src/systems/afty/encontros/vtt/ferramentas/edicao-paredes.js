import {
  BLOQUEIO_PADRAO, ESTADO_PORTA, LUZ_AMBIENTE, contarElementos,
  normalizarLuz, normalizarParede, normalizarPorta, versaoFutura,
} from "../contrato-cena.js";
import { AVISOS_IMPORTACAO, LIMITES_IMPORTACAO } from "../contrato-limites.js";

const NORMALIZAR = { paredes: normalizarParede, portas: normalizarPorta, luzes: normalizarLuz };
const TETO = { paredes: "paredes", portas: "portais", luzes: "luzes" };

const temPonto = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);

function pontoNaCena(cena, ponto) {
  return temPonto(ponto) && ponto[0] >= 0 && ponto[1] >= 0
    && !(cena.largura != null && ponto[0] > cena.largura)
    && !(cena.altura != null && ponto[1] > cena.altura);
}

function validarPosicao(cena, grupo, elemento, anterior) {
  let pontos;
  if (grupo === "luzes") {
    if (anterior?.x === elemento.x && anterior?.y === elemento.y) return;
    pontos = [[elemento.x, elemento.y]];
  } else {
    pontos = [elemento.a, elemento.b].filter((p, i) => {
      const velho = i === 0 ? anterior?.a : anterior?.b;
      return p[0] !== velho?.[0] || p[1] !== velho?.[1];
    });
  }
  if (pontos.some((p) => !pontoNaCena(cena, p))) throw new Error("Ponto Fora da Cena");
}

function exigirCena(cena, cenaId) {
  if (!cena || cena.id !== cenaId) throw new Error("Cena Indisponível");
  if (versaoFutura(cena)) throw new Error("Versão Não Suportada");
}

/** Passo da loja C-22. Reaplica sobre a cena atual para preservar outras edições e os campos da cena pessoal. */
export function passoDeGeometria({ cenaId, pisoId, grupo, id, criar = false, campos }) {
  if (!Object.hasOwn(NORMALIZAR, grupo)) throw new Error("Elemento Inválido");
  return (cena) => {
    exigirCena(cena, cenaId);
    const indice = cena.pisos.findIndex((p) => p.id === pisoId);
    if (indice < 0) throw new Error("Piso Indisponível");
    const piso = cena.pisos[indice];
    const lista = piso[grupo];
    const anterior = lista.find((item) => item.id === id);
    let nova;
    if (campos === null) {
      if (!anterior) return cena;
      nova = lista.filter((item) => item !== anterior);
    } else {
      if (criar && anterior) return cena;
      if (!criar && !anterior) throw new Error("Elemento Indisponível");
      const dados = { ...anterior, ...campos, id };
      if (grupo === "paredes") {
        const base = campos.tipo && campos.tipo !== anterior?.tipo ? BLOQUEIO_PADRAO[campos.tipo] : anterior?.bloqueia;
        dados.bloqueia = { ...anterior?.bloqueia, ...base, ...campos.bloqueia };
      }
      const elemento = NORMALIZAR[grupo](dados);
      if (!elemento) throw new Error("Segmento Inválido");
      validarPosicao(cena, grupo, elemento, anterior);
      if (!anterior && contarElementos(cena)[TETO[grupo]] >= LIMITES_IMPORTACAO[TETO[grupo]]) {
        throw new Error(AVISOS_IMPORTACAO.ELEMENTOS_DEMAIS);
      }
      nova = anterior ? lista.map((item) => (item === anterior ? elemento : item)) : [...lista, elemento];
    }
    const pisos = cena.pisos.slice();
    pisos[indice] = { ...piso, [grupo]: nova };
    return { ...cena, pisos };
  };
}

export function passoDaLuzAmbiente(cenaId, luz) {
  return (cena) => {
    exigirCena(cena, cenaId);
    if (!Object.values(LUZ_AMBIENTE).includes(luz)) throw new Error("Luz Ambiente Inválida");
    if (cena.ambiente.luz === luz) return cena;
    return { ...cena, ambiente: { ...cena.ambiente, luz } };
  };
}

/** O editor é do Mestre. A mesma regra serve a uma futura ação normal de abrir/fechar porta. */
export function estadoAoAcionarPorta(porta, { mestre = false } = {}) {
  if (!porta || (!mestre && (porta.secreta || porta.estado === ESTADO_PORTA.TRANCADA))) return null;
  return porta.estado === ESTADO_PORTA.ABERTA ? ESTADO_PORTA.FECHADA : ESTADO_PORTA.ABERTA;
}

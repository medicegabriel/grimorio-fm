/* VTT dos Encontros, AUTOMAÇÃO: Alcance e Linha de Visão (seção 2.9). Tarefa T-38, 2026-12-20.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4 (C-19), DR-09 e DR-12. Livro 2.5.2, p.298.

   Registra dois itens do catálogo (./catalogo.js): alcance e linhaDeVisao. Os dois só AVISAM (Fora de Alcance, Sem Linha
   de Visão): nunca bloqueiam e nunca mexem em nada, então a lista `operacoes` do passo sai sempre vazia.

   NENHUM NÚMERO DE REGRA MORA AQUI. O alcance vem da linha da Ficha ou do Feitiço (Afty), da Ação ao vivo (2.5.2) e do
   espaço do motor (C-08). Este módulo mede a distância no mapa e compara.

   O CONTEXTO, o mesmo de ./ataque.js (`atacante`, `alvo`) mais o do mapa:
     cena       a cena de C-02
     pisoId     o piso que a tela mostra (sem piso, o primeiro)
     tokens     os de `tokensDoMapa` (vtt/tokens.js), já da cena e do piso
     atacante   { id, motor, derivado, estado, espaco }, com o `espaco` de C-08
     alvo       { id, ... }
     alcance    { curto, longo } em metros, { pessoal: true } ou null. Os `alcanceDa*` abaixo montam este campo
     diagonal   o modo da mesa (`chaveVtt.movimento.diagonal`), Chebyshev sem ele
     ponto      { x, y, elevacao } em px da cena: a origem do gabarito, no uso em ÁREA

   ÁREA. O alcance do uso em área vale para a origem, não para quem está dentro dela. Com `ponto`, os dois itens
   medem até ele (um quadrado) e ignoram o `alvo`: a tela chama uma vez, pela origem, e nunca uma vez por criatura.

   A DISTÂNCIA é entre os quadrados mais próximos das duas pegadas, contada pela diagonal da mesa, e a diferença de
   elevação entra em 3D (DR-09). Exatamente no limite está dentro. Na arma de dois alcances só o MÁXIMO avisa: além do
   normal o ataque ainda é possível (Livro, desvantagem, que é da rolagem).

   A LINHA DE VISÃO é a mesma da visão do mapa (visao-worker.js, T-17): o polígono que sai do centro do atacante, pelas
   paredes que bloqueiam visão no piso, toca a pegada do alvo. Porta secreta é parede e o segundo Terreno bloqueia, como
   no mapa. Só paredes: luz e escuridão são Camuflagem (T-41).

   NULO NUNCA VIRA ZERO. Alcance desconhecido, token fora do mapa ou em outro piso, grade sem calibração ou hexagonal:
   o item pede Manual (`faltaDado`), sem avisar nada que não mediu. */

import { registrarItem, prepararPasso } from "./registro.js";
import { quadradosDoToken } from "./area.js";
import { caixaDoPiso, criarIndice, pegadaToca, pisoDe, poligonoDeVisao } from "../visao-worker.js";
import { distancia3dM, distanciaEmCelulas, DIAGONAL, METROS_POR_CELULA } from "../grade.js";
import { AVISOS_GABARITO } from "../ferramentas/gabaritos.js";
import { celulaDe } from "../telas/geometria.js";

export const AVISOS_DE_ALCANCE = Object.freeze({
  FORA_DE_ALCANCE: "Fora de Alcance",
  SEM_LINHA_DE_VISAO: "Sem Linha de Visão",
});

/** Folga de ponto flutuante da comparação em metros. */
const EPS_M = 0.005;
/** Quanto a pegada do alvo encolhe de cada lado, em px: encostar numa parede pelo outro lado não é ser visto. */
const RECUO_PX = 1;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);
const metros = (v) => (ehNumero(v) && v >= 0 ? v : null);

/* ============================================================ */
/* O ALCANCE DO USO                                              */
/* ============================================================ */

const par = (curto, longo = curto) => (metros(curto) != null && metros(longo) != null && longo >= curto ? { curto, longo } : null);

/** A linha de dano da Ficha (`derivado.dano.entradas[]`), já com bônus e multiplicadores. */
export function alcanceDaLinhaAfty(linha) {
  return par(linha?.alcance?.curto, linha?.alcance?.longo);
}

/**
 * Toque: "considere o seu alcance para ataques corpo a corpo desarmados" (Livro p.298). No Afty é a linha do Ataque
 * Básico. Sem ela (2.5.2), o corpo a corpo do espaço (C-08).
 */
export function alcanceDeToque({ derivado = null, espaco = null } = {}) {
  const basico = derivado?.dano?.entradas?.find((e) => e?.id === "basico");
  return basico ? alcanceDaLinhaAfty(basico) : par(espaco?.alcanceCorpoM);
}

/** O Feitiço do Afty: `calc.alcance` em metros, e 0 é Toque. Sem número, desconhecido. */
export function alcanceDoFeiticoAfty(calc, origem = {}) {
  const v = metros(calc?.alcance);
  if (v == null) return null;
  return v === 0 ? alcanceDeToque(origem) : par(v);
}

/**
 * A Ação da 2.5.2 como `motor252.acoesAoVivo` a devolve (o `range` já traz os buffs de alcance). O número segue a
 * leitura de `addMetersToRange` (components/fm-action-calc.js). "Visão", vazio e texto livre ficam desconhecidos.
 */
export function alcanceDaAcao252(acao, espaco = null) {
  if (!ehObjeto(acao)) return null;
  const texto = String(acao.range ?? "").trim();
  const n = /^(\d+(?:[.,]\d+)?)\s*m/i.exec(texto);
  if (n) return par(Number(n[1].replace(",", ".")));
  if (/^pessoal$/i.test(texto)) return { pessoal: true };
  const corpo = /^(corpo[ -]a[ -]corpo|toque)$/i.test(texto) || ((!texto || texto === "-") && acao.rangeType === "cac");
  return corpo ? par(espaco?.alcanceCorpoM) : null;
}

/**
 * O alcance corpo a corpo da linha escolhida, em metros ou null, na forma de `alcancesCorpoM[id]` do movimento (T-14,
 * Ataque de Oportunidade). Pendência de T-06: o `alcanceCorpoM` de C-08 sai sem os bônus da linha.
 */
export function alcanceCorpoDaLinha(derivado, linhaId = "basico") {
  const linha = derivado?.dano?.entradas?.find((e) => e?.id === linhaId);
  if (!linha || linha.categoria === "distancia" || linha.categoria === "arremesso") return null;
  return alcanceDaLinhaAfty(linha)?.curto ?? null;
}

/* ============================================================ */
/* A MEDIDA NO MAPA                                              */
/* ============================================================ */

const tokenValido = (t) => ehObjeto(t) && ehNumero(t.x) && ehNumero(t.y);
const ladoDe = (t) => (Number.isInteger(t.lado) && t.lado >= 1 ? t.lado : 1);

/** A distância no plano, em células, entre os quadrados mais próximos das duas pegadas. */
function celulasEntre(a, b, grade, diagonal) {
  const tipo = grade.tipo ?? "quadrada";
  if (tipo === "quadrada") {
    const [qa, qb] = [quadradosDoToken(a, grade), quadradosDoToken(b, grade)];
    const [ia, ib, la, lb] = [qa[0], qb[0], ladoDe(a), ladoDe(b)];
    const vao = (p, lp, q, lq) => Math.max(0, p - q - lq + 1, q - p - lp + 1);
    return distanciaEmCelulas(vao(ia.c, la, ib.c, lb), vao(ia.l, la, ib.l, lb), diagonal);
  }
  // Grade livre: a mesma conta em posição contínua, sempre em linha reta.
  const vao = (d) => Math.max(0, Math.abs(d) / grade.celulaPx - (ladoDe(a) + ladoDe(b)) / 2 + 1);
  return distanciaEmCelulas(vao(a.x - b.x), vao(a.y - b.y), DIAGONAL.EUCLIDIANA);
}

/**
 * Metros entre dois tokens, com a elevação. Volta `{ distanciaM }` ou `{ faltaDado }` (true, ou o texto do aviso).
 */
export function distanciaEntreTokens({ atacante, alvo, grade, diagonal } = {}) {
  if (!tokenValido(atacante) || !tokenValido(alvo)) return { faltaDado: true };
  if (!(grade?.celulaPx > 0)) return { faltaDado: AVISOS_GABARITO.SEM_CALIBRACAO };
  if (!["quadrada", "livre"].includes(grade.tipo ?? "quadrada")) return { faltaDado: true };
  if (atacante.id != null && atacante.id === alvo.id) return { distanciaM: 0 };
  const mpc = grade.metrosPorCelula > 0 ? grade.metrosPorCelula : METROS_POR_CELULA;
  const altura = Math.abs((ehNumero(atacante.elevacao) ? atacante.elevacao : 0) - (ehNumero(alvo.elevacao) ? alvo.elevacao : 0));
  return { distanciaM: distancia3dM(celulasEntre(atacante, alvo, grade, diagonal) * mpc, altura) };
}

/**
 * O centro do atacante vê alguma parte da pegada do alvo? `cache` (de `criarCacheDeIndices`) é opcional.
 */
export function temLinhaDeVisao({ cena, pisoId = null, atacante, alvo, cache = null } = {}) {
  const piso = pisoDe(cena, pisoId);
  if (!piso || !tokenValido(atacante) || !tokenValido(alvo)) return { faltaDado: true };
  if (atacante.id != null && atacante.id === alvo.id) return { ve: true };
  const celula = celulaDe(cena);
  // A borda do mundo cobre o piso e as duas pegadas: token fora do mapa não vira cego.
  let { x0, y0, x1, y1 } = caixaDoPiso(cena, piso) ?? { x0: atacante.x, y0: atacante.y, x1: atacante.x, y1: atacante.y };
  for (const t of [atacante, alvo]) {
    const meio = (ladoDe(t) * celula) / 2;
    x0 = Math.min(x0, t.x - meio); y0 = Math.min(y0, t.y - meio);
    x1 = Math.max(x1, t.x + meio); y1 = Math.max(y1, t.y + meio);
  }
  const caixa = { x0, y0, x1, y1 };
  // O índice do cache só serve quando a borda dele alcança os dois tokens.
  const borda = cache?.caixa(cena, piso);
  const cabe = borda && [atacante, alvo].every((t) => t.x >= borda.x0 && t.x <= borda.x1 && t.y >= borda.y0 && t.y <= borda.y1);
  const indice = cabe ? cache.indices(cena, piso, borda).visao : criarIndice(piso, caixa, "visao");
  if (!indice.total) return { ve: true };
  const poligono = poligonoDeVisao(indice, [atacante.x, atacante.y]);
  if (poligono.length < 3) return { ve: false };
  const encolhido = { x: alvo.x, y: alvo.y, lado: Math.max(0.5, ladoDe(alvo) - (2 * RECUO_PX) / celula) };
  return { ve: pegadaToca(encolhido, celula, [poligono]) };
}

/* ============================================================ */
/* OS ITENS DO CATÁLOGO                                          */
/* ============================================================ */

/* Os dois tokens do passo. Piso ou cena diferentes chegam como token ausente, porque a lista já vem filtrada, e o
   token que traz o próprio `piso` é conferido assim mesmo. */
function tokensDoPasso(contexto, entrada) {
  const lista = Array.isArray(contexto?.tokens) ? contexto.tokens : [];
  const piso = pisoDe(contexto?.cena, contexto?.pisoId ?? null)?.id ?? null;
  const achar = (id) => (typeof id === "string"
    ? lista.find((t) => t?.id === id && (t.piso == null || t.piso === piso) && (t.cenaId == null || t.cenaId === contexto.cena?.id)) ?? null
    : null);
  const p = contexto?.ponto;
  return {
    atacante: achar(contexto?.atacante?.id),
    alvo: ehObjeto(p) ? { id: null, x: p.x, y: p.y, elevacao: p.elevacao, lado: 1 } : achar(contexto?.alvo?.id ?? (Array.isArray(entrada?.alvos) ? entrada.alvos[0] : null)),
  };
}

/** `{ fora, distanciaM }` ou `{ faltaDado }`. */
export function conferirAlcance(contexto, entrada = null) {
  const { atacante, alvo } = tokensDoPasso(contexto, entrada);
  const uso = contexto?.alcance;
  if (uso?.pessoal === true) {
    if (!atacante || !alvo) return { faltaDado: true };
    // Pessoal em área: a origem tem de estar no próprio espaço.
    if (ehObjeto(contexto.ponto)) {
      const d = distanciaEntreTokens({ atacante, alvo, grade: contexto.cena?.grade, diagonal: contexto.diagonal });
      return d.faltaDado ? d : { fora: d.distanciaM > EPS_M, distanciaM: d.distanciaM };
    }
    return { fora: atacante.id !== alvo.id, distanciaM: null };
  }
  const alcance = par(uso?.curto, uso?.longo);
  if (!alcance) return { faltaDado: true };
  const d = distanciaEntreTokens({ atacante, alvo, grade: contexto.cena?.grade, diagonal: contexto.diagonal });
  if (d.faltaDado) return d;
  return { fora: d.distanciaM > alcance.longo + EPS_M, distanciaM: d.distanciaM };
}

/* ============================================================ */
/* A DESVANTAGEM POR DISTÂNCIA (Livro p.306)                     */
/* ============================================================ */

export const MOTIVOS_DE_DESVANTAGEM = Object.freeze({
  ALEM_DO_NORMAL: "Além do Alcance Normal",
  ALVO_CORPO_A_CORPO: "Alvo em Alcance Corpo a Corpo",
});

/**
 * Livro p.306 (fonte 1d0713d5...a733a): "caso ataque um alvo além do alcance normal, você possui desvantagem", e "você
 * também recebe desvantagem em ataques realizados contra alvos em alcance corpo a corpo, caso esteja usando armas a distância
 * ou de arremesso". Vale só para a jogada de ataque a distância (`categoria` "distancia" ou "arremesso"). Os dois motivos dão
 * UMA desvantagem (não acumulam, p.282), e quem junta com a vantagem de outra fonte é a rolagem (`modoCombinado`).
 *
 * O alcance corpo a corpo é o do alvo. Além do máximo, só o Mestre pode autorizar a exceção.
 */
export function desvantagemPorDistancia({ alcance = null, distanciaM = null, categoria = null, alcanceCorpoM = null } = {}) {
  if (categoria !== "distancia" && categoria !== "arremesso") return { desvantagem: false, motivos: [] };
  if (metros(distanciaM) == null) return { desvantagem: null, motivos: [] };
  const motivos = [];
  const faixa = par(alcance?.curto, alcance?.longo);
  if (faixa && distanciaM > faixa.curto + EPS_M && distanciaM <= faixa.longo + EPS_M) motivos.push(MOTIVOS_DE_DESVANTAGEM.ALEM_DO_NORMAL);
  if (metros(alcanceCorpoM) != null && alcanceCorpoM > 0 && distanciaM <= alcanceCorpoM + EPS_M) motivos.push(MOTIVOS_DE_DESVANTAGEM.ALVO_CORPO_A_CORPO);
  return { desvantagem: motivos.length > 0, motivos };
}

const RESULTADO_VAZIO = Object.freeze({ dados: [], critico: false, raioNegro: false, tipo: null, rdAplicada: null, operacoes: [] });
const saida = (aviso) => ({ avisos: aviso ? [aviso] : [], resultado: { ...RESULTADO_VAZIO } });

registrarItem("alcance", {
  calcular({ entrada, contexto }) {
    const r = conferirAlcance(contexto, entrada);
    if (r.faltaDado) return { faltaDado: r.faltaDado, ...saida() };
    return saida(r.fora ? AVISOS_DE_ALCANCE.FORA_DE_ALCANCE : null);
  },
});

registrarItem("linhaDeVisao", {
  calcular({ entrada, contexto }) {
    const { atacante, alvo } = tokensDoPasso(contexto, entrada);
    const r = temLinhaDeVisao({ cena: contexto?.cena, pisoId: contexto?.pisoId ?? null, atacante, alvo, cache: contexto?.cacheDeVisao ?? null });
    if (r.faltaDado) return { faltaDado: r.faltaDado, ...saida() };
    return saida(r.ve ? null : AVISOS_DE_ALCANCE.SEM_LINHA_DE_VISAO);
  },
});

/* ============================================================ */
/* OS PASSOS, UM POR ALVO                                        */
/* ============================================================ */

function passoDe(chave, { contexto = null, usoId = null, ...resto } = {}) {
  const alvoId = contexto?.alvo?.id;
  return prepararPasso({
    ...resto,
    chave,
    combatenteId: contexto?.atacante?.id ?? null,
    entrada: { usoId, alvos: typeof alvoId === "string" ? [alvoId] : [], rolagem: null },
    contexto,
  });
}

/** O passo do item Alcance, com a distância medida (`distanciaM`, null quando não dá para medir). */
export function passoDoAlcance(args = {}) {
  const passo = passoDe("alcance", args);
  return passo ? { ...passo, distanciaM: conferirAlcance(args.contexto).distanciaM ?? null } : null;
}

/** O passo do item Linha de Visão. */
export function passoDaLinhaDeVisao(args = {}) {
  return passoDe("linhaDeVisao", args);
}

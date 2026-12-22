/* VTT dos Encontros, a CONTA da Prévia de Importação (seção 3.6, passos 13 e 14). Tarefa T-22, 2026-12-14.

   Sem tela e sem DOM, para rodar no assert. A leitura do arquivo é de T-20 (`importar/uvtt.js`), os tetos e a
   gravação tudo ou nada são de T-59 (`importar/limites.js`). Aqui só moram as escolhas da prévia aplicadas sobre
   a cena lida, as contagens do que a tela mostra e a ligação do `gravarLote` ao depósito e à loja. */

import { LUZ_AMBIENTE, TIPO_PAREDE, normalizarCena } from "../contrato-cena.js";
import { criarOrcamento, elementosDasCenas, gravarLote } from "../importar/limites.js";

export const EXTENSOES_ACEITAS = ".dd2vtt,.df2vtt,.uvtt,.json,.grimorio-cena,.png,.jpg,.jpeg,.webp";

/** As duas respostas de Porta Aberta ou Janela. São os valores de `padrao` que o leitor devolve. */
export const PORTAL = Object.freeze({ JANELA: "janela", ABERTA: "aberta" });

export const METROS_MINIMOS = 0.1;
export const METROS_MAXIMOS = 1000;
export const metrosValidos = (v) => Number.isFinite(v) && v >= METROS_MINIMOS && v <= METROS_MAXIMOS;

const LUZES = Object.values(LUZ_AMBIENTE);
const lista = (v) => (Array.isArray(v) ? v : []);

/** O que a prévia mostra marcado antes de o Mestre mexer: o que o leitor sugeriu. */
export function escolhasIniciais(cena, previa) {
  return {
    luz: cena.ambiente.luz,
    metrosPorCelula: cena.grade.metrosPorCelula,
    objetosBloqueiam: true,
    portais: Object.fromEntries(lista(previa?.escolhas?.portais).map((p) => [p.id, p.padrao])),
  };
}

/**
 * A cena com as escolhas, sem tocar a recebida. Portal ambíguo vai para `paredes` (Janela) ou `portas` (Porta
 * Aberta) com o mesmo id. Os raios das luzes vieram em metros a partir das células do arquivo, então trocar Metros
 * por Célula os troca na mesma proporção.
 */
export function aplicarEscolhas(cena, previa, escolhas) {
  const ambiguos = lista(previa?.escolhas?.portais);
  const idsAmbiguos = new Set(ambiguos.map((p) => p.id));
  const objetos = new Set(lista(previa?.escolhas?.objetos));
  const metros = metrosValidos(escolhas?.metrosPorCelula) ? escolhas.metrosPorCelula : cena.grade.metrosPorCelula;
  const fator = metros / cena.grade.metrosPorCelula;

  const pisos = cena.pisos.map((piso) => {
    // Cada abertura volta para o piso em que o leitor a pôs.
    const daqui = new Set([...piso.paredes, ...piso.portas].map((p) => p.id));
    const paredes = piso.paredes
      .filter((p) => !idsAmbiguos.has(p.id))
      .map((p) => (objetos.has(p.id)
        ? { ...p, bloqueia: { ...p.bloqueia, movimento: escolhas?.objetosBloqueiam !== false } }
        : p));
    const portas = piso.portas.filter((p) => !idsAmbiguos.has(p.id));
    for (const ambiguo of ambiguos) {
      if (!daqui.has(ambiguo.id)) continue;
      if ((escolhas?.portais?.[ambiguo.id] ?? ambiguo.padrao) === PORTAL.JANELA) paredes.push(ambiguo.janela);
      else portas.push(ambiguo.porta);
    }
    const luzes = piso.luzes.map((l) => (fator === 1
      ? l
      : { ...l, raioClaroM: l.raioClaroM * fator, raioPenumbraM: l.raioPenumbraM * fator }));
    return { ...piso, paredes, portas, luzes };
  });

  const luz = LUZES.includes(escolhas?.luz) ? escolhas.luz : cena.ambiente.luz;
  return normalizarCena({
    ...cena,
    ambiente: { ...cena.ambiente, luz },
    grade: { ...cena.grade, metrosPorCelula: metros },
    pisos,
  });
}

/** Na ordem em que a tela mostra. */
export const ELEMENTOS_DA_PREVIA = Object.freeze([
  Object.freeze(["paredes", "Parede", "Paredes"]),
  Object.freeze(["objetos", "Objeto", "Objetos"]),
  Object.freeze(["janelas", "Janela", "Janelas"]),
  Object.freeze(["portas", "Porta", "Portas"]),
  Object.freeze(["luzes", "Luz", "Luzes"]),
]);

/** O que a cena tem agora, depois das escolhas. */
export function contagensDaCena(cena) {
  const total = { paredes: 0, objetos: 0, janelas: 0, portas: 0, luzes: 0 };
  for (const piso of lista(cena?.pisos)) {
    for (const parede of piso.paredes) {
      if (parede.tipo === TIPO_PAREDE.OBJETO_ALTO || parede.tipo === TIPO_PAREDE.OBJETO) total.objetos++;
      else if (parede.tipo === TIPO_PAREDE.JANELA) total.janelas++;
      else total.paredes++;
    }
    total.portas += piso.portas.length;
    total.luzes += piso.luzes.length;
  }
  return total;
}

export const textoDaContagem = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/**
 * Os seis do `gravarLote` (T-59) sobre o depósito de mídia (T-09) e a loja de cenas (T-10). A miniatura é da mídia,
 * e a cena a guarda para a biblioteca.
 */
export function depositoDoLote(midias, loja) {
  return {
    temMidia: (sha256) => midias.tem(sha256),
    gravarMidia: (m) => midias.guardar(m.blob, {
      largura: m.largura, altura: m.altura, nomeOriginal: m.nomeOriginal, esperado: m.sha256,
    }),
    apagarMidia: (sha256) => midias.recolher({ apenas: [sha256], carenciaMs: 0 }),
    lerCena: (id) => loja.lerCena(id),
    gravarCena: async (cena) => {
      const sha256 = cena.pisos?.[0]?.mapas?.[0]?.midia;
      const miniatura = cena.miniatura ?? (sha256 ? (await midias.registroDe(sha256))?.miniatura : null);
      return loja.gravarCena(miniatura ? { ...cena, miniatura } : cena);
    },
    apagarCena: (id) => loja.apagar(id),
  };
}

/**
 * O passo de `acoes.vtt` que abre a cena importada no Encontro. É a `TROCAR_CENA` do redutor escrita aqui, porque
 * `telas/` não importa o redutor nem o motor (asserts/t-vtt-telas.mjs). O asserts/t-vtt-previa.mjs compara as duas.
 */
export const comCenaAtiva = (cenaId) => (chave) => ((chave.cenaAtiva ?? null) === cenaId ? chave : { ...chave, cenaAtiva: cenaId });

/**
 * O botão Importar: as escolhas em cada cena e a gravação tudo ou nada, mídia primeiro. `lote` é o que o leitor
 * devolveu, e `escolhas` tem uma entrada por cena, na mesma ordem. Volta `{ ok: true, ids }` ou a recusa.
 */
export async function importarPrevia({ lote, escolhas, midias, loja }) {
  const cenas = lote.cenas.map((cena, i) => aplicarEscolhas(cena, lote.previas[i], escolhas[i]));
  // O leitor somou o lote com a abertura ambígua contada como portal. Janela a faz parede, então o orçamento é
  // refeito sobre o que vai ser gravado, e `gravarLote` só mede cena a cena.
  const excesso = criarOrcamento().somar({ imagens: lote.midias, elementos: elementosDasCenas(cenas) });
  if (excesso) return { ok: false, aviso: excesso };
  const feito = await gravarLote({ midias: lote.midias, cenas }, depositoDoLote(midias, loja));
  return feito.ok ? { ok: true, ids: cenas.map((c) => c.id) } : feito;
}

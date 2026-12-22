import { AVISO_VISAO_INDISPONIVEL, vistosPor } from "./visao-worker.js";
import { calcularParaMapa, criarCacheDaProjecao } from "./projecao.js";

/* ============================================================ */
/* A ENTRADA DO WORKER                                           */
/* ============================================================ */

/* Recebe `{ id, tipo, cena?, entrada, candidatos }` (tipo "vista" ou "vistos") e devolve `{ id, resultado, ms }` ou
   `{ id, erro }`. A cena só vem quando muda: o Worker guarda a última, e o índice das paredes fica no cache dela.
   `ms` é o tempo do cálculo medido aqui dentro, o número da seção 4.1, sem o vaivém da mensagem. */
const EscopoDoWorker = globalThis.DedicatedWorkerGlobalScope;
if (EscopoDoWorker && globalThis instanceof EscopoDoWorker) {
  const cache = criarCacheDaProjecao();
  let ultimaCena = null;
  globalThis.onmessage = ({ data }) => {
    const { id, tipo, cena, candidatos } = data ?? {};
    if (cena !== undefined) ultimaCena = cena;
    const entrada = { ...data?.entrada, cena: ultimaCena };
    try {
      const t = performance.now();
      const resultado = tipo === "vistos" ? vistosPor(entrada, candidatos, cache.visao) : calcularParaMapa(entrada, cache);
      globalThis.postMessage({ id, resultado, ms: performance.now() - t });
    } catch {
      globalThis.postMessage({ id, erro: AVISO_VISAO_INDISPONIVEL });
    }
  };
}

/* VTT dos Encontros, a VISÃO na linha principal: o cliente do Worker de visão e a memória de exploração no aparelho.
   Tarefa T-17, 2026-12-14. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.5, 4.1 e 4.2, contratos C-07, C-16 e C-21.

   O CÁLCULO mora em ../visao-worker.js. `criarClienteDaVisao` o roda num Worker (a cena só viaja quando muda, e o
   Worker guarda os índices) e, sem Worker (Node, navegador velho, Worker que caiu), na própria linha, com o mesmo código.
   Pedido novo do mesmo tipo troca o que ainda espera na fila: a tela recebe sempre a vista mais nova, e a que ficou para
   trás resolve `null`. Falha volta `{ erro: "Visão Indisponível" }`, nunca lança.

   A MEMÓRIA DE EXPLORAÇÃO fora da Sala (seção 4.2) fica na loja `exploracao` do depósito de mídia (C-07), na chave
   `chaveDaExploracao(cenaId, pisoId)` de cena-loja.js, que a exclusão da cena já limpa. O valor guarda a memória de cada
   olhar daquele piso: `{ versao: 1, olhares: { [olhar]: { celulaPx, faixas, em } } }`. O olhar é a chave que a tela dá
   (o participante, o grupo). O Encontro entra na chave do olhar (`olharDe`), para a mesma cena usada em dois Encontros
   não dividir o que já foi visto. O teto é de 64 KB por cena e piso (`TETO_MEMORIA_LOCAL_BYTES`), contados no JSON:
   a gravação que passaria dele é recusada com Memória no Limite, e a memória anterior fica como estava.
   Na Sala a memória é do projetor (T-54 e T-55, `sala_vista_area`), e este módulo não grava nada.

   Tudo atrás de `vttLigado` (rota-encontros.js): com o mapa desligado no grupo da página, nada é lido nem gravado. */

import { useEffect, useRef, useState } from "react";
import { chaveDaExploracao } from "../cena-loja.js";
import { TETO_MEMORIA_LOCAL_BYTES, normalizarMemoria } from "../contrato-vista.js";
import { LOJAS, depositoDoAparelho } from "../midia.js";
import { vttLigado } from "../telas/preferencia.js";
import { AVISO_VISAO_INDISPONIVEL, vistosPor } from "../visao-worker.js";
import { calcularParaMapa, criarCacheDaProjecao } from "../projecao.js";

export const AVISO_MEMORIA_NO_LIMITE = "Memória no Limite";
export const VERSAO_DA_EXPLORACAO = 1;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

function criarWorkerPadrao() {
  if (typeof Worker !== "function") return null;
  return new Worker(new URL("../visao-worker-mapa.js", import.meta.url), { type: "module" });
}

/* ============================================================ */
/* O CLIENTE                                                     */
/* ============================================================ */

/**
 * O cliente da visão. `calcular(entrada)` e `vistos(entrada, candidatos)` (as entradas de `calcularVista` e `vistosPor`)
 * voltam uma promessa de `{ resultado, ms }`, `{ erro }` ou `null` (trocada por um pedido mais novo).
 * `criarWorker` é para os asserts: devolve um objeto com `postMessage`, `terminate` e os ouvintes `onmessage` e `onerror`.
 */
export function criarClienteDaVisao({ criarWorker = criarWorkerPadrao } = {}) {
  const cacheLocal = criarCacheDaProjecao();
  let worker = null;
  try { worker = criarWorker?.() ?? null; } catch { worker = null; }
  let cenaNoWorker;
  let proximoId = 1;
  const emVoo = { vista: null, vistos: null };
  const naFila = { vista: null, vistos: null };

  const naLinha = ({ tipo, entrada, candidatos }) => {
    try {
      const t = globalThis.performance?.now?.() ?? Date.now();
      const resultado = tipo === "vistos" ? vistosPor(entrada, candidatos, cacheLocal.visao) : calcularParaMapa(entrada, cacheLocal);
      return { resultado, ms: (globalThis.performance?.now?.() ?? Date.now()) - t };
    } catch {
      return { erro: AVISO_VISAO_INDISPONIVEL };
    }
  };

  function enviar(pedido) {
    emVoo[pedido.tipo] = pedido;
    if (!worker) {
      // Sem Worker: a mesma conta, depois do código que pediu (a promessa nunca resolve antes de quem pediu seguir).
      queueMicrotask(() => terminar(pedido, naLinha(pedido)));
      return;
    }
    const { cena, ...resto } = pedido.entrada ?? {};
    const mensagem = { id: pedido.id, tipo: pedido.tipo, entrada: resto, candidatos: pedido.candidatos };
    if (cena !== cenaNoWorker) {
      mensagem.cena = cena ?? null;
      cenaNoWorker = cena;
    }
    try {
      worker.postMessage(mensagem);
    } catch {
      cair();
    }
  }

  function terminar(pedido, resposta) {
    if (emVoo[pedido.tipo] !== pedido) return;
    emVoo[pedido.tipo] = null;
    pedido.resolver(resposta);
    const seguinte = naFila[pedido.tipo];
    naFila[pedido.tipo] = null;
    if (seguinte) enviar(seguinte);
  }

  // O Worker caiu: os pedidos dele vão para a linha, e os próximos também.
  function cair() {
    try { worker?.terminate?.(); } catch { /* já caído */ }
    worker = null;
    cenaNoWorker = undefined;
    for (const tipo of Object.keys(emVoo)) {
      const pedido = emVoo[tipo];
      if (pedido) { emVoo[tipo] = null; enviar(pedido); }
    }
  }

  if (worker) {
    worker.onmessage = ({ data }) => {
      const pedido = [emVoo.vista, emVoo.vistos].find((p) => p && p.id === data?.id);
      if (!pedido) return;
      terminar(pedido, data.erro ? { erro: AVISO_VISAO_INDISPONIVEL } : { resultado: data.resultado, ms: data.ms });
    };
    worker.onerror = () => cair();
  }

  function pedir(tipo, entrada, candidatos) {
    return new Promise((resolver) => {
      const pedido = { id: proximoId++, tipo, entrada, candidatos, resolver };
      if (!emVoo[tipo]) { enviar(pedido); return; }
      naFila[tipo]?.resolver(null);
      naFila[tipo] = pedido;
    });
  }

  return {
    calcular: (entrada) => pedir("vista", entrada),
    vistos: (entrada, candidatos) => pedir("vistos", entrada, candidatos),
    /** Se a conta está no Worker agora. */
    noWorker: () => !!worker,
    encerrar() {
      for (const tipo of Object.keys(emVoo)) {
        naFila[tipo]?.resolver(null);
        emVoo[tipo]?.resolver(null);
        naFila[tipo] = emVoo[tipo] = null;
      }
      try { worker?.terminate?.(); } catch { /* já encerrado */ }
      worker = null;
    },
  };
}

/* ============================================================ */
/* A MEMÓRIA NO APARELHO                                         */
/* ============================================================ */

/** A chave do olhar dentro do piso: o Encontro e quem olha. */
export const olharDe = (encontroId, olhar) => JSON.stringify([encontroId ?? null, olhar ?? "mesa"]);

const bytesDe = (valor) => new TextEncoder().encode(JSON.stringify(valor)).length;

function valorDaLoja(bruto) {
  if (!ehObjeto(bruto) || bruto.versao !== VERSAO_DA_EXPLORACAO || !ehObjeto(bruto.olhares)) {
    return { versao: VERSAO_DA_EXPLORACAO, olhares: {} };
  }
  const olhares = {};
  for (const [k, v] of Object.entries(bruto.olhares)) {
    if (k === "__proto__") continue;
    const memoria = normalizarMemoria(v);
    if (memoria) olhares[k] = { ...memoria, em: Number.isFinite(v.em) ? v.em : 0 };
  }
  return { versao: VERSAO_DA_EXPLORACAO, olhares };
}

/**
 * A memória de exploração do aparelho, sobre a loja `exploracao`. `loja` e `ligado` são para os asserts.
 * `ler` volta a memória de C-16 ou null. `gravar` volta `{ ok }` ou `{ ok: false, erro }`. Uma gravação por vez.
 */
export function criarMemoriaDeExploracao({
  loja = null,
  ligado = () => vttLigado(),
  agora = () => Date.now(),
  teto = TETO_MEMORIA_LOCAL_BYTES,
} = {}) {
  const daLoja = () => loja ?? depositoDoAparelho().loja(LOJAS.EXPLORACAO);
  let fila = Promise.resolve();
  const emFila = (fazer) => {
    const feito = fila.then(fazer);
    fila = feito.catch(() => {});
    return feito;
  };

  async function ler(cenaId, pisoId, olhar) {
    if (!ligado() || !cenaId || !pisoId) return null;
    try {
      const valor = valorDaLoja(await daLoja().ler(chaveDaExploracao(cenaId, pisoId)));
      const m = Object.hasOwn(valor.olhares, olhar) ? valor.olhares[olhar] : null;
      return m ? { celulaPx: m.celulaPx, faixas: m.faixas } : null;
    } catch {
      return null;
    }
  }

  function gravar(cenaId, pisoId, olhar, memoria) {
    return emFila(async () => {
      if (!ligado()) return { ok: false, erro: "VTT Desligado" };
      const m = normalizarMemoria(memoria);
      if (!cenaId || !pisoId || typeof olhar !== "string" || olhar === "__proto__" || !m) return { ok: false, erro: AVISO_VISAO_INDISPONIVEL };
      const chave = chaveDaExploracao(cenaId, pisoId);
      try {
        const valor = valorDaLoja(await daLoja().ler(chave));
        const antes = Object.hasOwn(valor.olhares, olhar) ? valor.olhares[olhar] : null;
        if (antes && antes.celulaPx === m.celulaPx && JSON.stringify(antes.faixas) === JSON.stringify(m.faixas)) return { ok: true };
        const novo = { ...valor, olhares: { ...valor.olhares, [olhar]: { ...m, em: agora() } } };
        if (bytesDe(novo) > teto) return { ok: false, erro: AVISO_MEMORIA_NO_LIMITE };
        const r = await daLoja().gravar(chave, novo);
        return r?.ok === false ? { ok: false, erro: r.erro ?? AVISO_VISAO_INDISPONIVEL } : { ok: true };
      } catch {
        return { ok: false, erro: AVISO_VISAO_INDISPONIVEL };
      }
    });
  }

  /** Esquece a memória de um olhar (o Mestre recomeça a exploração), ou do piso inteiro sem `olhar`. */
  function esquecer(cenaId, pisoId, olhar = null) {
    return emFila(async () => {
      if (!ligado() || !cenaId || !pisoId) return { ok: false, erro: "VTT Desligado" };
      const chave = chaveDaExploracao(cenaId, pisoId);
      try {
        if (olhar === null) return await daLoja().apagar(chave);
        const valor = valorDaLoja(await daLoja().ler(chave));
        if (!Object.hasOwn(valor.olhares, olhar)) return { ok: true };
        const olhares = { ...valor.olhares };
        delete olhares[olhar];
        return await daLoja().gravar(chave, { ...valor, olhares });
      } catch {
        return { ok: false, erro: AVISO_VISAO_INDISPONIVEL };
      }
    });
  }

  return { ler, gravar, esquecer };
}

/* ============================================================ */
/* A VISTA DE UM OLHAR, PARA A TELA                               */
/* ============================================================ */

/**
 * Junta o cliente e a memória: `atualizar(pedido)` calcula a vista com a memória guardada e grava a nova.
 * `pedido` é a entrada de `calcularVista` sem `memoriaAnterior`, mais `encontroId` e `olhar`. Volta
 * `{ visao: { area, memoria }, revelado, ms, aviso }` (o `visao` na forma de `desenharVisao`), ou null quando um
 * pedido mais novo tomou o lugar. Sem `guardar`, a memória só vive enquanto o controlador vive (a Prévia de T-54).
 */
export function criarVisaoDoMapa({ cliente = criarClienteDaVisao(), memoria = criarMemoriaDeExploracao(), guardar = true } = {}) {
  const lembradas = new Map();
  return {
    async atualizar({ encontroId = null, olhar = "mesa", ...entrada }) {
      const cena = entrada.cena;
      const pisoId = entrada.pisoId ?? cena?.pisos?.[0]?.id ?? null;
      const chave = olharDe(encontroId, olhar);
      const lugar = JSON.stringify([cena?.id ?? null, pisoId, chave]);
      if (!lembradas.has(lugar) && guardar) lembradas.set(lugar, await memoria.ler(cena?.id, pisoId, chave));
      const r = await cliente.calcular({ ...entrada, pisoId, memoriaAnterior: lembradas.get(lugar) ?? null });
      if (!r) return null;
      if (r.erro) return { visao: null, revelado: null, ms: null, aviso: r.erro };
      const { area, memoria: nova, revelado, vistos, projetados, observadores } = r.resultado;
      lembradas.set(lugar, nova);
      let aviso = null;
      if (guardar && nova) {
        const g = await memoria.gravar(cena?.id, pisoId, chave, nova);
        if (!g.ok && g.erro !== "VTT Desligado") aviso = g.erro;
      }
      return { visao: { area, memoria: nova }, revelado, vistos, projetados, observadores, ms: r.ms, aviso };
    },
    /** Esquece o que este controlador lembra de um piso (depois de `memoria.esquecer`). */
    esquecer() { lembradas.clear(); },
    encerrar: () => cliente.encerrar(),
  };
}

/**
 * O gancho da tela (T-19 liga na moldura): `pedido` como em `atualizar`, ou null para nenhuma vista. Recalcula quando
 * o pedido muda (a tela memoriza o objeto). Volta `{ visao, aviso }`, com `visao` pronto para a prop da moldura.
 */
export function useVisaoDoMapa(pedido) {
  const controle = useRef(null);
  const [saida, setSaida] = useState({ visao: null, aviso: null });
  useEffect(() => {
    controle.current = criarVisaoDoMapa();
    return () => { controle.current?.encerrar(); controle.current = null; };
  }, []);
  useEffect(() => {
    if (!pedido || !controle.current || !vttLigado()) { setSaida({ visao: null, aviso: null }); return undefined; }
    let vivo = true;
    controle.current.atualizar(pedido).then((r) => {
      if (vivo && r) setSaida({ ...r, pedido });
    });
    return () => { vivo = false; };
  }, [pedido]);
  return saida.pedido === pedido ? saida : { visao: null, aviso: null };
}

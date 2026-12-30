/* VTT dos Encontros, o que o mapa guarda NESTE aparelho.
   Tarefa T-11, 2026-12-08. Decisão D-07 de 2026-12-08 (o renderizador) e norma S-37.

   O renderizador é preferência do APARELHO, não da mesa: não entra na chave do VTT (C-01) e a chave termina
   em `_aparelho_v1`, que a nuvem pessoal nunca sobe (`ehChaveDoAparelho` em src/nuvem/nuvem-config.js). */

export { CHAVE_DEV_VTT, vttLigado } from "../../rota-encontros.js";

export const CHAVE_DO_DESENHISTA = "afty_mapa_desenhista_aparelho_v1";
export const PREFERENCIAS = Object.freeze(["automatico", "pixijs", "canvas2d"]);

const doNavegador = () => (typeof window === "undefined" ? null : window.localStorage);

export function lerPreferencia(armazem) {
  try {
    const v = (armazem ?? doNavegador())?.getItem(CHAVE_DO_DESENHISTA);
    return PREFERENCIAS.includes(v) ? v : "automatico";
  } catch {
    return "automatico";
  }
}
/** Automático é a falta da chave: assim um build mais novo muda a regra sem a escolha antiga prender o aparelho. */
export function gravarPreferencia(preferencia, armazem) {
  try {
    const alvo = armazem ?? doNavegador();
    if (preferencia === "pixijs" || preferencia === "canvas2d") alvo?.setItem(CHAVE_DO_DESENHISTA, preferencia);
    else alvo?.removeItem(CHAVE_DO_DESENHISTA);
  } catch {
    /* armazenamento bloqueado: a escolha vale até recarregar */
  }
}

/* A largura que o Mestre deu ao painel com a Ficha (2026-12-30), em px. Sem a chave vale o tamanho de sempre, do vtt.css. */
export const CHAVE_DA_LARGURA_DA_FICHA = "afty_mapa_ficha_largura_aparelho_v1";

export function lerLarguraDaFicha(armazem) {
  try {
    const v = Number((armazem ?? doNavegador())?.getItem(CHAVE_DA_LARGURA_DA_FICHA));
    return Number.isFinite(v) && v > 0 ? Math.round(v) : null;
  } catch {
    return null;
  }
}
export function gravarLarguraDaFicha(largura, armazem) {
  try {
    const alvo = armazem ?? doNavegador();
    if (largura > 0) alvo?.setItem(CHAVE_DA_LARGURA_DA_FICHA, String(Math.round(largura)));
    else alvo?.removeItem(CHAVE_DA_LARGURA_DA_FICHA);
  } catch {
    /* armazenamento bloqueado: a largura vale até fechar o painel */
  }
}

/* A moldura do mapa (revisão visual, etapas 11 e 17): `flutuante` são as ilhas por cima do mapa, o padrão desde 2026-12-25, e
   `fixa` são as barras em volta dele, que ficam como volta de emergência. Também é do aparelho. Não é a
   `dev_moldura_encontros`, que repinta as telas dos Encontros. */
export const CHAVE_DA_MOLDURA = "afty_mapa_moldura_aparelho_v1";
export const MOLDURAS = Object.freeze(["fixa", "flutuante"]);
export const MOLDURA_PADRAO = "flutuante";

export function lerMoldura(armazem) {
  try {
    const v = (armazem ?? doNavegador())?.getItem(CHAVE_DA_MOLDURA);
    return MOLDURAS.includes(v) ? v : MOLDURA_PADRAO;
  } catch {
    return MOLDURA_PADRAO;
  }
}
/** As duas escolhas ficam gravadas: sem a chave vale o padrão, então a volta para a Fixa precisa estar escrita. */
export function gravarMoldura(moldura, armazem) {
  try {
    if (MOLDURAS.includes(moldura)) (armazem ?? doNavegador())?.setItem(CHAVE_DA_MOLDURA, moldura);
  } catch {
    /* armazenamento bloqueado: a escolha vale até recarregar */
  }
}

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

/* A moldura do mapa (revisão visual, etapa 11): `fixa` são as barras em volta do mapa, `flutuante` são as ilhas por cima
   dele. Também é do aparelho. Não é a `dev_moldura_encontros`, que repinta as telas dos Encontros. */
export const CHAVE_DA_MOLDURA = "afty_mapa_moldura_aparelho_v1";
export const MOLDURAS = Object.freeze(["fixa", "flutuante"]);
export const MOLDURA_PADRAO = "fixa"; // vira `flutuante` na etapa 17

export function lerMoldura(armazem) {
  try {
    const v = (armazem ?? doNavegador())?.getItem(CHAVE_DA_MOLDURA);
    return MOLDURAS.includes(v) ? v : MOLDURA_PADRAO;
  } catch {
    return MOLDURA_PADRAO;
  }
}
/** As duas escolhas ficam gravadas: quem escolheu a Fixa continua nela quando o padrão mudar. */
export function gravarMoldura(moldura, armazem) {
  try {
    if (MOLDURAS.includes(moldura)) (armazem ?? doNavegador())?.setItem(CHAVE_DA_MOLDURA, moldura);
  } catch {
    /* armazenamento bloqueado: a escolha vale até recarregar */
  }
}

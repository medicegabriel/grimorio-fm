/* VTT dos Encontros, o que o mapa guarda NESTE aparelho.
   Tarefa T-11, 2026-12-08. Decisão D-07 de 2026-12-08 (o renderizador) e norma S-37.

   FOLHA, zero imports.

   O renderizador é preferência do APARELHO, não da mesa: não entra na chave do VTT (C-01) e a chave termina
   em `_aparelho_v1`, que a nuvem pessoal nunca sobe (`ehChaveDoAparelho` em src/nuvem/nuvem-config.js).

   `dev_vtt` é a chave de aparelho que esconde o VTT até a liberação, lida do mesmo jeito que a nuvem pessoal
   a lê (`vttNaNuvemLigada` em nuvem-sync.js). T-51 troca esta leitura pela chave dela, e T-52 a tira. */

export const CHAVE_DO_DESENHISTA = "afty_mapa_desenhista_aparelho_v1";
export const PREFERENCIAS = Object.freeze(["automatico", "pixijs", "canvas2d"]);
export const CHAVE_DEV_VTT = "dev_vtt";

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

export function vttLigado(armazem) {
  try {
    return Boolean((armazem ?? doNavegador())?.getItem(CHAVE_DEV_VTT));
  } catch {
    return false;
  }
}

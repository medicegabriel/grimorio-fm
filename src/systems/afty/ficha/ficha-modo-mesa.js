const MODO_MESA = Symbol("usandoEmMesa");
const chave = (id) => `fm_ficha_modo_mesa:${id}`;

export const usandoEmMesa = (sessao) => sessao?.[MODO_MESA] === true;

export function comModoMesa(sessao) {
  return usandoEmMesa(sessao) ? sessao : { ...sessao, [MODO_MESA]: true };
}

export function semModoMesa(sessao) {
  if (!usandoEmMesa(sessao)) return sessao;
  const copia = { ...sessao };
  delete copia[MODO_MESA];
  return copia;
}

export function lerModoMesa(id) {
  try { return !!id && localStorage.getItem(chave(id)) === "1"; } catch { return false; }
}

export function salvarModoMesa(id, ativo) {
  if (!id) return;
  try {
    if (ativo) localStorage.setItem(chave(id), "1");
    else localStorage.removeItem(chave(id));
  } catch { /* A opção continua disponível na ficha aberta. */ }
}

export const saldoParaUso = (sessao, saldo) => usandoEmMesa(sessao) ? Infinity : saldo;

const identidadeCondicao = (condicao) => typeof condicao === "string" ? condicao : condicao?.id ?? condicao?.nome;

export function condicoesSemAplicacaoAutomatica(antes, depois) {
  if (!Array.isArray(depois)) return antes;
  const ids = new Set((antes ?? []).map(identidadeCondicao));
  return depois.every((c) => ids.has(identidadeCondicao(c))) ? depois : depois.filter((c) => ids.has(identidadeCondicao(c)));
}

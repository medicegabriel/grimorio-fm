/* LIMPEZA DE ÓRFÃOS (2026-11-28, decisão do autor: automática e só de órfãos). FOLHA, zero imports.

   Rascunho do criador e sessão da Ficha ficam numa chave por ficha. Apagar a ficha nunca apagava essas chaves, e o
   aparelho do autor juntou mais de 100 delas. Esta limpeza tira as que perderam o dono.

   ⚠ A remoção vai para a NUVEM também (o nuvem-sync apaga a chave lá), então um falso positivo se espalha por todo
   aparelho. Na dúvida, a chave FICA:
   - só sai id no formato gerado pelo app (`mw050r45-t28reoc`); `new`, `eclesiastes:player:novo` e afins nunca;
   - o id que aparecer em QUALQUER lista de fichas, Encontro ou cache de Sala fica;
   - o `main.jsx` só chama com a leitura da nuvem completa, ou sem conta (aí a remoção é só local);
   - o `fm_encounters_v1` antigo e os caches de Sala não são tocados.
   As chaves de teste `fm_ficha_sessao_afty_v1:qa-*` saem sempre. */

const RASCUNHO = /^fm_builder_draft(_[a-z]+)?_v1:(.+)$/;
const SESSAO = /^fm_ficha_sessao_afty_v1:(.+)$/;
const BALANCEAMENTO = /^balanceamento_(?:ficha|inclusao)_(.+)_aparelho_v1$/;
const LISTA_DE_FICHAS = /^fm_creatures(_[a-z]+)?_v1$/;
/* ⚠ COMPRIMENTO LIMITADO E FRONTEIRA (2026-11-28). Escrita como `[a-z0-9]{6,}-[a-z0-9]{4,}`, a expressão voltava atrás em
   cada posição de uma sequência longa sem hífen (uma anotação de 150 mil letras), em tempo quadrático, e TRAVAVA a página
   4 s depois de abrir. Com o tamanho limitado (o id do app tem 8 e 7) e a fronteira antes e depois, ela é linear. */
const ID_GERADO = /^[a-z0-9]{6,12}-[a-z0-9]{4,12}$/;
const ID_NO_TEXTO = /(?<![a-z0-9])[a-z0-9]{6,12}-[a-z0-9]{4,12}(?![a-z0-9])/g;
const ehCandidata = (k) => RASCUNHO.test(k) || SESSAO.test(k) || BALANCEAMENTO.test(k);

/* Devolve as chaves a apagar. `chaves` é a lista de nomes, `ler(k)` lê o valor. Pura, para os asserts.

   ⚠ "Citado" é QUALQUER ocorrência do id no texto de QUALQUER outra chave (fichas, Encontros, Addons, caches de Sala,
   modelos), e não só o `id` de topo das listas: invocação, aliado ou Shikigami dentro de uma ficha pode ter sessão ou
   rascunho próprios. Rascunhos e sessões ficam fora da busca, porque o texto deles cita o próprio id. Uma passada só
   por expressão regular, não uma busca por candidata. */
export function orfaosParaApagar(chaves, ler) {
  const citados = new Set();
  for (const k of chaves) {
    if (ehCandidata(k)) continue;
    const texto = ler(k) ?? "";
    if (LISTA_DE_FICHAS.test(k) && !k.startsWith("fm_creatures_meta")) {
      try { if (!Array.isArray(JSON.parse(texto || "[]"))) return []; } catch { return []; } // ilegível: não dá para saber
    }
    for (const m of texto.matchAll(ID_NO_TEXTO)) citados.add(m[0]);
  }
  const citado = (id) => citados.has(id);

  const apagar = [];
  for (const k of chaves) {
    const sessao = SESSAO.exec(k);
    if (sessao && sessao[1].startsWith("qa-")) { apagar.push(k); continue; }
    const id = (RASCUNHO.exec(k)?.[2]) ?? sessao?.[1] ?? BALANCEAMENTO.exec(k)?.[1];
    if (id == null || !ID_GERADO.test(id)) continue;
    if (!citado(id)) apagar.push(k);
  }
  return apagar;
}

/* Roda no `localStorage` (que o armazém intercepta). Devolve quantas chaves saíram. */
export function limparOrfaos(ls = globalThis.localStorage) {
  try {
    const chaves = [];
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k != null) chaves.push(k); }
    const apagar = orfaosParaApagar(chaves, (k) => ls.getItem(k));
    for (const k of apagar) ls.removeItem(k);
    return apagar.length;
  } catch {
    return 0;
  }
}

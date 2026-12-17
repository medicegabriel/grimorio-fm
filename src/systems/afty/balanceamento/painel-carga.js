/* A CARGA DA AMOSTRA do painel 2. Sempre os 90 dias, em páginas: os períodos de 7 e 30 dias e a Evolução saem do mesmo
   conjunto, filtrados pela data de recebimento, sem buscar de novo. A primeira página devolve o `ate` que congela o
   recorte, e todas as seguintes mandam o mesmo `ate` de volta (server/balanceamento.js, `lerPaginaDaAmostra`).
   `buscar` existe para o assert. */
export const ROTA_AMOSTRA = "/api/balanceamento/amostra";
const SIMULTANEAS = 3;

export async function carregarAmostra({ token, signal, buscar = fetch, aoProgredir = () => {} }) {
  const pedir = async (pagina, ate) => {
    const q = new URLSearchParams({ dias: "90", pagina: String(pagina) });
    if (ate) q.set("ate", ate);
    const resposta = await buscar(`${ROTA_AMOSTRA}?${q}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal,
    });
    if (!resposta.ok) throw Object.assign(new Error("amostra"), { status: resposta.status });
    return resposta.json();
  };
  try {
    const primeira = await pedir(0, null);
    const total = Number(primeira.total) || 0;
    const porPagina = Number(primeira.porPagina) || 120;
    const paginas = Math.max(1, Math.ceil(total / porPagina));
    const linhas = [...(primeira.linhas ?? [])];
    aoProgredir(linhas.length, total);
    let proxima = 1;
    const trabalhar = async () => {
      while (proxima < paginas) {
        const pagina = proxima;
        proxima += 1;
        const dados = await pedir(pagina, primeira.ate);
        linhas.push(...(dados.linhas ?? []));
        aoProgredir(linhas.length, total);
      }
    };
    await Promise.all(Array.from({ length: Math.min(SIMULTANEAS, paginas - 1) }, trabalhar));
    return { status: 200, linhas, total, ate: primeira.ate };
  } catch (erro) {
    if (signal?.aborted) throw erro;
    return { status: erro?.status ?? 503, linhas: [], total: 0, ate: null };
  }
}

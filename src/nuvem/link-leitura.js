/* Fichas por Link, a LEITURA do visitante (etapa 2, 2026-12-02). Guia: docs/fichas-por-link.md, seções 8 e 10.

   Um fetch direto ao PostgREST, sem o cliente do Supabase e sem sessão (D9): quem abre um link não baixa a biblioteca
   nem toca na conta dele. Não importa o motor: a página decide quando baixá-lo.

   ⚠ SEM `Authorization`, e de propósito (D9). A chave do projeto é `sb_publishable_...`, que não é um JWT: no
   `Authorization: Bearer` ela é recusada, e só no `apikey` o Supabase a troca pelo papel `anon` (conferido na etapa 4,
   guia seção 10). A etapa 5 confirma no banco real. */
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./nuvem-config.js";
import { ESTADOS_VISITANTE, RPC, VERSAO_CONTRATO, VERSOES_ACEITAS, corpoDaRpc, tokenValido } from "./link-contrato.js";

const { PRONTA, INDISPONIVEL, SEM_CONEXAO, VERSAO_NOVA } = ESTADOS_VISITANTE;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const cabecalhos = (chave) => ({ apikey: chave, "Content-Type": "application/json", Accept: "application/json" });

/**
 * O estado da tela para uma resposta do banco. `corpo` é o JSON já lido (`undefined` quando não era JSON).
 * Toda recusa é a mesma "indisponivel" (D9), inclusive a função que ainda não existe no banco (404 PGRST202).
 */
export function estadoDaResposta(status, corpo) {
  if (status === 408 || status === 429 || status >= 500) return SEM_CONEXAO;
  if (status >= 400) return INDISPONIVEL;
  if (!(status >= 200 && status < 300)) return SEM_CONEXAO;
  if (!ehObjeto(corpo)) return INDISPONIVEL;
  // Antes de olhar a ficha: um formato mais novo pode nem trazê-la no mesmo lugar.
  if (typeof corpo.versao === "number" && corpo.versao > VERSAO_CONTRATO) return VERSAO_NOVA;
  if (corpo.versao !== VERSAO_CONTRATO || !ehObjeto(corpo.ficha)) return INDISPONIVEL;
  if (!VERSOES_ACEITAS.includes(corpo.ficha.rulesVersion)) return VERSAO_NOVA;
  return PRONTA;
}

const so = (estado) => ({ estado, dados: null });

/**
 * Lê a ficha de um link. Nunca rejeita: devolve `{ estado, dados }`, com `dados` = `{ versao, atualizadoEm, ficha }`
 * só no estado "pronta". Token fora do formato e build sem nuvem não fazem pedido nenhum.
 */
export async function lerFichaPorLink(token, {
  fetch: pedir = globalThis.fetch,
  url = SUPABASE_URL,
  chave = SUPABASE_ANON_KEY,
  sinal,
} = {}) {
  if (!tokenValido(token) || !url || !chave) return so(INDISPONIVEL);
  let resposta;
  let texto;
  try {
    resposta = await pedir(`${url.replace(/\/+$/, "")}/rest/v1/rpc/${RPC.LER}`, {
      method: "POST",
      headers: cabecalhos(chave),
      body: JSON.stringify(corpoDaRpc(RPC.LER, token)),
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: sinal,
    });
    texto = await resposta.text();
  } catch {
    return so(SEM_CONEXAO);
  }
  let corpo;
  try {
    corpo = JSON.parse(texto);
  } catch {
    corpo = undefined;
  }
  const estado = estadoDaResposta(resposta.status, corpo);
  return estado === PRONTA ? { estado, dados: corpo } : so(estado);
}

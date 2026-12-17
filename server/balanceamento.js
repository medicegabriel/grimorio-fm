import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

// O Vite resolve os imports sem extensão do motor no navegador. Fazer o
// mesmo somente durante a carga dos catálogos no Node.
const fonte = new URL("../src/systems/afty/balanceamento/resumo.js", import.meta.url).href.split("/systems/")[0] + "/";
const resolucao = registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (erro) {
      if (erro.code === "ERR_MODULE_NOT_FOUND" && context.parentURL?.startsWith(fonte)
          && specifier.startsWith(".") && !specifier.endsWith(".js")) {
        return next(specifier + ".js", context);
      }
      throw erro;
    }
  },
});
const { ACEITE_POR_VERSAO, CATEGORIAS, MAX_NIVEL, PERIODOS, VERSOES_RESUMO, resumoValido } = await (async () => {
  try {
    return await import("../src/systems/afty/balanceamento/resumo.js");
  } finally {
    resolucao.deregister();
  }
})();

const UUID_ALEATORIO = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// O resumo 2 mede de 5 KB a 11 KB numa ficha de nível 30 a 35, e o pior caso teórico fica perto de 20 KB (2026-12-16).
export const MAX_BYTES = 32 * 1024;
/* Página da amostra do painel, medida pelo PIOR caso: cada linha pode ter até MAX_BYTES, e a resposta de uma função da
   Vercel não passa de 4,5 MB. 120 x 32 KB dá 3,75 MB, com folga para o invólucro. Quem mexer num dos dois confere o
   outro (o t-balanceamento reprova a conta). */
export const LINHAS_POR_PAGINA = 120;
export const TETO_RESPOSTA = 4.5 * 1024 * 1024;
const MINUTO = 60000;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const erro = (status) => new Response(null, { status, headers });

export function servicoSupabase(env = process.env) {
  if (env.BALANCEAMENTO_ATIVO !== "1" || !env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return null;
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function lerJson(request) {
  if (Number(request.headers.get("Content-Length")) > MAX_BYTES || !request.body) return null;
  const leitor = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let total = 0;
  let texto = "";
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) return JSON.parse(texto + decoder.decode());
      total += value.byteLength;
      if (total > MAX_BYTES) {
        await leitor.cancel();
        return null;
      }
      texto += decoder.decode(value, { stream: true });
    }
  } catch {
    return null;
  }
}

function contribuicaoValida(dados, agora) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)
      || !VERSOES_RESUMO.includes(dados.versao) || typeof dados.chave !== "string" || !UUID_ALEATORIO.test(dados.chave)
      || typeof dados.salvoEm !== "string" || dados.salvoEm.length !== 24) return false;
  const emLote = Object.hasOwn(dados, "aceiteLote");
  // Aba antiga aberta segue mandando o resumo 1 com o aceite 1. Cada versão só vale com o aceite dela.
  if (Object.keys(dados).length !== (emLote ? 5 : 4)
      || (emLote && (dados.aceiteLote !== ACEITE_POR_VERSAO[dados.versao] || dados.resumo === null))) return false;
  const salvo = Date.parse(dados.salvoEm);
  return salvo >= agora - 24 * 60 * MINUTO && salvo <= agora + 5 * MINUTO
    && (dados.resumo === null || resumoValido(dados.resumo, dados.versao));
}

// O Firewall limita a origem de rede neste caminho antes de executar a função.
export async function receberContribuicao(request, supabase, agora = Date.now()) {
  if (!supabase) return erro(404);
  if (request.method !== "POST") return erro(405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return erro(403);
  if (request.headers.get("Content-Type")?.split(";")[0] !== "application/json") return erro(415);

  const dados = await lerJson(request);
  if (!contribuicaoValida(dados, agora)) return erro(400);
  // A versão vai junto do resumo guardado, para o painel ler cada linha pela régua dela. Linha antiga sem o campo é a 1.
  const resumo = dados.resumo === null ? null : {
    ...dados.resumo, versao: dados.versao,
    ...(dados.aceiteLote ? { aceiteLote: { versao: dados.aceiteLote, aceitoEm: dados.salvoEm } } : {}),
  };
  const { error } = await supabase.rpc("balanceamento_gravar", {
    p_chave: createHash("sha256").update(dados.chave).digest("hex"),
    p_salvo_em: dados.salvoEm,
    p_resumo: resumo,
  });
  if (error) {
    console.error("balanceamento_gravar", error.code);
    return erro(503);
  }
  return new Response(null, { status: 204, headers });
}

function lerFiltros(url) {
  const q = new URL(url).searchParams;
  const dias = Number(q.get("dias") ?? 30);
  const nivel = q.has("nivel") ? Number(q.get("nivel")) : null;
  const origem = q.get("origem");
  const especializacao = q.get("especializacao");
  const addons = q.get("addons");
  if (!PERIODOS.includes(dias)
      || (nivel !== null && (!Number.isInteger(nivel) || nivel < 1 || nivel > MAX_NIVEL))
      || (origem !== null && !Object.hasOwn(CATEGORIAS.origens, origem))
      || (especializacao !== null && !Object.hasOwn(CATEGORIAS.especializacoes, especializacao))
      || (addons !== null && !["com", "sem"].includes(addons))) return null;
  return {
    p_dias: dias, p_nivel: nivel, p_origem: origem, p_especializacao: especializacao,
    p_addons: addons === null ? null : addons === "com",
  };
}

// Só a conta autorizada lê o painel. Devolve a resposta de recusa, ou nulo quando a conta é a do proprietário.
async function recusaDoPainel(request, supabase, proprietario) {
  if (!supabase || !proprietario) return erro(404);
  if (request.method !== "GET") return erro(405);
  const token = /^Bearer (\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return erro(401);
  const { data, error: erroSessao } = await supabase.auth.getUser(token);
  if (erroSessao?.status >= 500) return erro(503);
  if (erroSessao || !data?.user) return erro(401);
  if (data.user.id !== proprietario) return erro(403);
  return null;
}

/* O relatório agrupado do painel 1. Fica até o painel 2 ir ao ar: o bloco de limpeza do SQL apaga a função dele
   depois do deploy (docs/nuvem-supabase.md, Balanceamento de Jogador). */
export async function obterRelatorio(request, supabase, proprietario) {
  const recusa = await recusaDoPainel(request, supabase, proprietario);
  if (recusa) return recusa;

  const filtros = lerFiltros(request.url);
  if (!filtros) return erro(400);
  const { data: relatorio, error } = await supabase.rpc("balanceamento_relatorio", filtros);
  if (error) {
    console.error("balanceamento_relatorio", error.code);
    return erro(503);
  }
  return Response.json(relatorio, { headers });
}

/* A AMOSTRA do painel 2 (2026-12-16, decisão 1 do autor: as contas são feitas no painel). Uma página de resumos
   anônimos por vez, sem a `chave` da ficha. `ate` congela o recorte na primeira página, para as seguintes lerem o mesmo
   conjunto: o painel manda de volta o `ate` que recebeu. */
export function lerPaginaDaAmostra(url, agora = Date.now()) {
  const q = new URL(url).searchParams;
  const dias = Number(q.get("dias") ?? 90);
  const pagina = Number(q.get("pagina") ?? 0);
  const ate = q.get("ate");
  const ateEm = ate === null ? agora : Date.parse(ate);
  if (!PERIODOS.includes(dias) || !Number.isInteger(pagina) || pagina < 0 || pagina > 1000
      || (ate !== null && (ate.length !== 24 || !Number.isFinite(ateEm)))
      || ateEm > agora + 5 * MINUTO || ateEm < agora - 24 * 60 * MINUTO) return null;
  return { p_dias: dias, p_ate: new Date(ateEm).toISOString(), p_pagina: pagina, p_limite: LINHAS_POR_PAGINA };
}

export async function obterAmostra(request, supabase, proprietario, agora = Date.now()) {
  const recusa = await recusaDoPainel(request, supabase, proprietario);
  if (recusa) return recusa;
  const filtros = lerPaginaDaAmostra(request.url, agora);
  if (!filtros) return erro(400);
  const { data, error } = await supabase.rpc("balanceamento_amostra", filtros);
  if (error) {
    console.error("balanceamento_amostra", error.code);
    // Função que ainda não existe (o deploy chegou antes do SQL): o painel mostra "indisponível", não um erro.
    return erro(error.code === "PGRST202" ? 404 : 503);
  }
  return Response.json({ ...data, ate: filtros.p_ate, pagina: filtros.p_pagina, porPagina: LINHAS_POR_PAGINA }, { headers });
}

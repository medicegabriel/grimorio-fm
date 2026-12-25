/* O vínculo automático com a APOIA.se (2026-12-24). Só roda no servidor (api/apoiadores): a chave e o segredo da APOIA.se e a
   chave secreta do Supabase nunca chegam ao navegador. O banco decide quem pode consultar, a faixa e o prazo
   (supabase/salas.sql, "Vínculo automático"). O e-mail sai do login, pelo banco, e nunca do pedido.

   Variáveis na Vercel: SUPABASE_URL, SUPABASE_SECRET_KEY, APOIASE_API_KEY, APOIASE_API_SECRET e CRON_SECRET (a rotina diária).
   Faltando alguma, a rota responde 404 e nada é consultado. Nunca escreva e-mail nem endereço consultado no registro. */

import process from "node:process";
import { createClient } from "@supabase/supabase-js";

export const BASE_DA_APOIASE = "https://api.apoia.se/backers/charges/";
const PRAZO_DA_CONSULTA = 5000;
/* A APOIA.se aceita 5 consultas por segundo. */
export const PAUSA_ENTRE_CONSULTAS = 250;
/* Depois de um 429, uma espera e uma segunda tentativa. Persistindo, é o limite do mês, e para. */
export const PAUSA_DEPOIS_DO_LIMITE = 1500;
/* A função diária tem 60 s na Vercel (vercel.json). Para antes, com folga para a última conta. */
export const PRAZO_DO_LOTE = 45000;
export const CONTAS_POR_LOTE = 150;

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const erro = (status) => new Response(null, { status, headers });
const json = (corpo) => Response.json(corpo, { headers });

export function configuracao(env = process.env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY || !env.APOIASE_API_KEY || !env.APOIASE_API_SECRET) return null;
  return {
    supabase: createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }),
    chave: env.APOIASE_API_KEY,
    segredo: env.APOIASE_API_SECRET,
    cron: env.CRON_SECRET || null,
  };
}

/* Uma consulta. Só uma resposta 200 no formato documentado vale: qualquer outra coisa é "erro" ou "limite", e não muda o apoio
   de ninguém. */
export async function consultarApoiase(email, cfg, buscar = fetch) {
  try {
    const resposta = await buscar(BASE_DA_APOIASE + encodeURIComponent(email), {
      headers: { Accept: "application/json", "x-api-key": cfg.chave, authorization: `Bearer ${cfg.segredo}` },
      /* Sem seguir redirecionamento: o x-api-key iria junto para o outro endereço. */
      redirect: "error",
      signal: AbortSignal.timeout(PRAZO_DA_CONSULTA),
    });
    if (resposta.status === 429) return { tipo: "limite" };
    if (resposta.status !== 200) return { tipo: "erro", status: resposta.status };
    const dados = await resposta.json();
    if (typeof dados?.isBacker !== "boolean" || typeof dados.isPaidThisMonth !== "boolean") return { tipo: "erro", status: 200 };
    /* Número, ou texto que é só um número: Number() sozinho aceitaria [20] e "0x14". */
    const cru = dados.thisMonthPaidValue ?? 0;
    const valor = typeof cru === "number" || (typeof cru === "string" && /^\d+(\.\d+)?$/.test(cru)) ? Number(cru) : NaN;
    if (!Number.isFinite(valor) || valor < 0) return { tipo: "erro", status: 200 };
    return { tipo: "ok", apoia: dados.isBacker, pago: dados.isPaidThisMonth, valor: Math.min(Math.floor(valor), 1000000) };
  } catch {
    return { tipo: "erro", status: 0 };
  }
}

const pausa = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

/* Consulta uma conta e grava o que veio pago. Estados: "ativo", "pendente" (apoia, sem pagamento no mês), "nao_encontrado",
   "abaixo" (pagou menos que a menor faixa), "outra_conta", "sem_email", "bloqueado", "aguarde", "cota" e "indisponivel". */
export async function verificarConta(conta, botao, cfg, { buscar = fetch, esperar = pausa } = {}) {
  const reserva = await cfg.supabase.rpc("apoio_reservar_consulta", { p_conta: conta, p_botao: botao });
  if (reserva.error) {
    console.error("apoio_reservar_consulta", reserva.error.code);
    return "indisponivel";
  }
  const { motivo, emails, mes } = reserva.data ?? {};
  if (motivo) return motivo;
  if (!Array.isArray(emails) || !emails.length) return "indisponivel";

  let apoia = false;
  let ativo = false;
  let falhou = false;
  let recusa = null;
  for (const [i, email] of emails.entries()) {
    if (i) await esperar(PAUSA_ENTRE_CONSULTAS);
    let r = await consultarApoiase(email, cfg, buscar);
    if (r.tipo === "limite") {
      await esperar(PAUSA_DEPOIS_DO_LIMITE);
      r = await consultarApoiase(email, cfg, buscar);
    }
    /* O que o outro e-mail já gravou continua valendo. */
    if (r.tipo === "limite") return ativo ? "ativo" : "cota";
    if (r.tipo === "erro") {
      console.error("apoiase", r.status);
      falhou = true;
      continue;
    }
    if (!r.pago) {
      apoia = apoia || r.apoia;
      continue;
    }
    const gravado = await cfg.supabase.rpc("apoio_registrar", { p_conta: conta, p_email: email, p_mes: mes, p_valor: r.valor });
    if (gravado.error) {
      console.error("apoio_registrar", gravado.error.code);
      return ativo ? "ativo" : "indisponivel";
    }
    /* Os dois e-mails são consultados: o banco fica com o maior valor. */
    if (gravado.data === "ativo") ativo = true;
    else recusa = gravado.data;
  }
  if (ativo) return "ativo";
  if (recusa) return recusa === "mes_virou" ? "indisponivel" : recusa;
  if (falhou) return "indisponivel";
  return apoia ? "pendente" : "nao_encontrado";
}

/* POST com a sessão da própria conta: o botão Ativar Meu Apoio. */
export async function ativarApoio(request, cfg, deps) {
  if (!cfg) return erro(404);
  if (request.method !== "POST") return erro(405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return erro(403);
  const token = /^Bearer (\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!token) return erro(401);
  const { data, error } = await cfg.supabase.auth.getUser(token);
  if (error?.status >= 500) return erro(503);
  if (error || !data?.user || data.user.is_anonymous) return erro(401);
  return json({ estado: await verificarConta(data.user.id, true, cfg, deps) });
}

/* A rotina diária (cron da Vercel, que manda o CRON_SECRET). Só quem ativou e ainda não consta pago no mês. */
export async function renovarApoios(request, cfg, { buscar = fetch, esperar = pausa, agora = Date.now } = {}) {
  if (!cfg?.cron) return erro(404);
  if (request.method !== "GET") return erro(405);
  if (request.headers.get("Authorization") !== `Bearer ${cfg.cron}`) return erro(401);
  const fila = await cfg.supabase.rpc("apoio_para_renovar", { p_limite: CONTAS_POR_LOTE });
  if (fila.error) {
    console.error("apoio_para_renovar", fila.error.code);
    return erro(503);
  }
  const inicio = agora();
  const resumo = {};
  for (const conta of fila.data ?? []) {
    if (agora() - inicio > PRAZO_DO_LOTE) break;
    const estado = await verificarConta(conta, false, cfg, { buscar, esperar });
    resumo[estado] = (resumo[estado] ?? 0) + 1;
    if (estado === "cota") break;
    await esperar(PAUSA_ENTRE_CONSULTAS);
  }
  console.log("apoios renovados", JSON.stringify(resumo));
  return json(resumo);
}

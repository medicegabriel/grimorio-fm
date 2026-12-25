/* O vínculo automático com a APOIA.se (2026-12-24): o servidor (server/apoiadores.js) com um Supabase e uma APOIA.se de
   mentira. O banco é provado no PGlite por supabase/prova-apoio-automatico-pglite.mjs (fora do lançador, precisa do PGlite). */

import { readFileSync } from "node:fs";

const { ativarApoio, configuracao, consultarApoiase, renovarApoios, verificarConta, BASE_DA_APOIASE, PRAZO_DO_LOTE } =
  await import(new URL("../server/apoiadores.js", import.meta.url).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* O registro do servidor é guardado para conferir que e-mail nenhum passa por ele. */
const registro = [];
console.error = (...a) => registro.push(a.join(" "));
const escrever = console.log;
console.log = (...a) => registro.push(a.join(" "));

function supabaseDeMentira({ reserva = { emails: ["ana@exemplo.com"], mes: "2026-12-01" }, registrar = "ativo", fila = [], usuario } = {}) {
  const chamadas = [];
  return {
    chamadas,
    auth: { getUser: async (token) => usuario ? usuario(token)
      : token === "bom" ? { data: { user: { id: "conta-1" } } } : { data: {}, error: { status: 403 } } },
    rpc: async (nome, args) => {
      chamadas.push([nome, args]);
      if (nome === "apoio_reservar_consulta") return { data: typeof reserva === "function" ? reserva(args) : reserva };
      if (nome === "apoio_registrar") return { data: typeof registrar === "function" ? registrar(args) : registrar };
      if (nome === "apoio_para_renovar") return { data: fila };
      return { error: { code: "XX" } };
    },
  };
}
function apoiaseDeMentira(...respostas) {
  const pedidos = [];
  const buscar = async (url, opcoes) => {
    pedidos.push([url, opcoes.headers]);
    const r = respostas.length > 1 ? respostas.shift() : respostas[0];
    if (r instanceof Error) throw r;
    return new Response(typeof r.corpo === "string" ? r.corpo : JSON.stringify(r.corpo ?? {}), { status: r.status ?? 200 });
  };
  return { pedidos, buscar };
}
const paga = (valor) => ({ corpo: { isBacker: true, isPaidThisMonth: true, thisMonthPaidValue: valor } });
const semPagar = { corpo: { isBacker: true, isPaidThisMonth: false, thisMonthPaidValue: 0 } };
const ninguem = { corpo: { isBacker: false, isPaidThisMonth: false } };
const esperar = async () => {};
const cfg = (extra) => ({ supabase: supabaseDeMentira(extra), chave: "k", segredo: "s", cron: "c" });
const verificar = async (resposta, extra, botao = true) => {
  const c = cfg(extra);
  const api = apoiaseDeMentira(...[resposta].flat());
  const estado = await verificarConta("conta-1", botao, c, { buscar: api.buscar, esperar });
  return { estado, gravou: c.supabase.chamadas.filter(([n]) => n === "apoio_registrar").map(([, a]) => a), pedidos: api.pedidos };
};

/* ---------------------------------------------------------------- configuração */
const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "sk", APOIASE_API_KEY: "k", APOIASE_API_SECRET: "s" };
t("faltando qualquer variável, desligado", Object.keys(env).map((k) => configuracao({ ...env, [k]: "" })), [null, null, null, null]);
t("completa, sem a rotina", [configuracao(env)?.chave, configuracao(env)?.cron], ["k", null]);

/* ---------------------------------------------------------------- a consulta */
{
  const api = apoiaseDeMentira(paga(10));
  t("a resposta paga", await consultarApoiase("a+b@exemplo.com", { chave: "k", segredo: "s" }, api.buscar),
    { tipo: "ok", apoia: true, pago: true, valor: 10 });
  t("o endereço leva o e-mail codificado", api.pedidos[0][0], `${BASE_DA_APOIASE}a%2Bb%40exemplo.com`);
  t("a chave e o segredo vão nos cabeçalhos", [api.pedidos[0][1]["x-api-key"], api.pedidos[0][1].authorization], ["k", "Bearer s"]);
}
const crua = async (r) => (await consultarApoiase("a@b.c", { chave: "k", segredo: "s" }, apoiaseDeMentira(r).buscar)).tipo;
t("429 é limite", await crua({ status: 429 }), "limite");
t("o resto é erro", await Promise.all([{ status: 401 }, { status: 500 }, { status: 404 }, new Error("sem rede"),
  { corpo: "<html>" }, { corpo: {} }, { corpo: { isBacker: "sim", isPaidThisMonth: true } },
  { corpo: { isBacker: true, isPaidThisMonth: true, thisMonthPaidValue: "muito" } }].map(crua)),
  Array(8).fill("erro"));

for (const [valor, tipo] of [[10, "ok"], ["10", "ok"], ["10.00", "ok"], [[20], "erro"], ["0x14", "erro"], [" 20 ", "erro"], [true, "erro"], [-5, "erro"]]) {
  t(`o valor ${JSON.stringify(valor)}`, await crua(paga(valor)), tipo);
}
{
  let opcoes;
  await consultarApoiase("a@b.c", { chave: "k", segredo: "s" }, async (url, o) => { opcoes = o; return new Response("{}"); });
  t("redirecionamento não é seguido", opcoes.redirect, "error");
}

/* ---------------------------------------------------------------- uma conta */
{
  const r = await verificar(paga(10));
  t("pago grava e ativa", [r.estado, r.gravou],
    ["ativo", [{ p_conta: "conta-1", p_email: "ana@exemplo.com", p_mes: "2026-12-01", p_valor: 10 }]]);
}
for (const [nome, resposta, estado] of [
  ["sem pagamento no mês", semPagar, "pendente"],
  ["e-mail que não apoia", ninguem, "nao_encontrado"],
  ["erro da APOIA.se", { status: 500 }, "indisponivel"],
  ["limite da APOIA.se", { status: 429 }, "cota"],
]) {
  const r = await verificar(resposta);
  t(`${nome}: não grava nada`, [r.estado, r.gravou], [estado, []]);
}
for (const motivo of ["sem_email", "aguarde", "cota", "bloqueado"]) {
  const r = await verificar(paga(10), { reserva: { motivo } });
  t(`recusa do banco (${motivo}) não consulta`, [r.estado, r.pedidos.length], [motivo, 0]);
}
for (const [recusa, estado] of [["outra_conta", "outra_conta"], ["abaixo", "abaixo"], ["mes_virou", "indisponivel"]]) {
  t(`o banco recusou (${recusa})`, (await verificar(paga(10), { registrar: recusa })).estado, estado);
}
{
  const reserva = { emails: ["a@exemplo.com", "b@exemplo.com"], mes: "2026-12-01" };
  const r = await verificar([ninguem, paga(5)], { reserva });
  t("o segundo e-mail também é consultado", [r.estado, r.gravou.map((g) => g.p_email)], ["ativo", ["b@exemplo.com"]]);
  t("e um erro no primeiro não impede o segundo", (await verificar([{ status: 500 }, paga(5)], { reserva })).estado, "ativo");
  const dois = await verificar([paga(5), paga(20)], { reserva });
  t("os dois pagos vão para o banco, que fica com o maior", [dois.estado, dois.gravou.map((g) => g.p_valor)], ["ativo", [5, 20]]);
  t("o que o primeiro gravou vale mesmo com o limite no segundo",
    (await verificar([paga(5), { status: 429 }, { status: 429 }], { reserva })).estado, "ativo");
  const depois = await verificar([{ status: 429 }, paga(10)]);
  t("um 429 passageiro tem segunda tentativa", [depois.estado, depois.pedidos.length], ["ativo", 2]);
}

/* ---------------------------------------------------------------- a rota do botão */
const pedido = (extra = {}) => new Request("https://fichafm.com.br/api/apoiadores/ativar", {
  method: "POST", headers: { Origin: "https://fichafm.com.br", Authorization: "Bearer bom" }, ...extra,
});
const status = async (request, c) => (await ativarApoio(request, c, { buscar: apoiaseDeMentira(paga(10)).buscar, esperar })).status;
t("desligada é 404", await status(pedido(), null), 404);
t("só POST", await status(pedido({ method: "GET" }), cfg()), 405);
t("outra origem não", await status(pedido({ headers: { Origin: "https://outro.site", Authorization: "Bearer bom" } }), cfg()), 403);
t("sem sessão não", await status(pedido({ headers: { Origin: "https://fichafm.com.br" } }), cfg()), 401);
t("sessão falsa não", await status(pedido({ headers: { Origin: "https://fichafm.com.br", Authorization: "Bearer ruim" } }), cfg()), 401);
t("conta anônima não", await status(pedido(), cfg({ usuario: async () => ({ data: { user: { id: "x", is_anonymous: true } } }) })), 401);
{
  const c = cfg();
  const resposta = await ativarApoio(pedido({ body: JSON.stringify({ email: "outro@exemplo.com", conta: "outra" }) }), c,
    { buscar: apoiaseDeMentira(paga(10)).buscar, esperar });
  t("responde só o estado", [resposta.status, await resposta.json()], [200, { estado: "ativo" }]);
  t("o corpo do pedido não escolhe conta nem e-mail",
    [c.supabase.chamadas[0][1].p_conta, c.supabase.chamadas[1][1].p_email], ["conta-1", "ana@exemplo.com"]);
  t("sem cache", resposta.headers.get("Cache-Control"), "private, no-store");
}

/* ---------------------------------------------------------------- a rotina diária */
const rotina = (autorizacao) => new Request("https://fichafm.com.br/api/apoiadores/renovar",
  { headers: autorizacao ? { Authorization: autorizacao } : {} });
t("sem CRON_SECRET é 404", (await renovarApoios(rotina("Bearer null"), { ...cfg(), cron: null })).status, 404);
t("segredo errado ou ausente", [(await renovarApoios(rotina("Bearer x"), cfg())).status, (await renovarApoios(rotina(), cfg())).status], [401, 401]);
{
  const c = cfg({ fila: ["u1", "u2", "u3"] });
  const r = await renovarApoios(rotina("Bearer c"), c, { buscar: apoiaseDeMentira(paga(5), semPagar, ninguem).buscar, esperar });
  t("renova a fila", await r.json(), { ativo: 1, pendente: 1, nao_encontrado: 1 });
  t("como rotina, não como botão",
    c.supabase.chamadas.filter(([n]) => n === "apoio_reservar_consulta").map(([, a]) => a.p_botao), [false, false, false]);
}
{
  const api = apoiaseDeMentira({ status: 429 });
  const r = await renovarApoios(rotina("Bearer c"), cfg({ fila: ["u1", "u2", "u3"] }), { buscar: api.buscar, esperar });
  t("o limite encerra o lote, depois da segunda tentativa", [await r.json(), api.pedidos.length], [{ cota: 1 }, 2]);
}
{
  let relogio = 0;
  const api = apoiaseDeMentira(ninguem);
  await renovarApoios(rotina("Bearer c"), cfg({ fila: ["u1", "u2", "u3"] }),
    { buscar: api.buscar, esperar, agora: () => (relogio += PRAZO_DO_LOTE * 0.7) });
  t("para antes do prazo da função", api.pedidos.length, 1);
}

/* ---------------------------------------------------------------- o que não pode vazar e o que tem de estar ligado */
t("nenhum e-mail no registro do servidor", registro.some((l) => l.includes("@") || l.includes(BASE_DA_APOIASE)), false);
t("houve registro dos erros", registro.some((l) => l.startsWith("apoiase 500")), true);
const vercel = JSON.parse(ler("../vercel.json"));
t("a rotina está no cron e na função", [vercel.crons.map((c) => c.path), vercel.functions["api/apoiadores/renovar.js"]?.maxDuration * 1000 > PRAZO_DO_LOTE],
  [["/api/apoiadores/renovar"], true]);
t("a rotina roda no fim do dia de Brasília (22h)", vercel.crons[0].schedule, "0 1 * * *");
const sql = ler("../supabase/salas.sql");
const migracao = ler("../supabase/migrations/20261224130000_apoio_automatico.sql");
t("o banco tem as três funções que o servidor chama", ["apoio_reservar_consulta", "apoio_registrar", "apoio_para_renovar"]
  .map((f) => [sql, migracao].every((s) => s.includes(`function public.${f}(`))), [true, true, true]);
t("a chave da APOIA.se não é do navegador", /VITE_APOIASE_(API|SECRET|KEY)/.test(ler("../server/apoiadores.js")), false);

console.log = escrever;
if (bad.length) {
  process.stderr.write(bad.join("\n") + `\n${bad.length} FALHARAM, ${ok} passaram\n`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

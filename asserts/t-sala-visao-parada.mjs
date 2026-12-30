/* O AVISO "VISÃO PARADA" (2026-12-25): `vigiarVisao` (`src/nuvem/sala-visao.js`), com relógio e banco de mentira. A resposta do
   banco de verdade é de `supabase/prova-vista-em-dia-pglite.mjs`. */
import { readFileSync } from "node:fs";
import { AVISO_DA_VISAO_PARADA, CONFIRMAR_MS, ESPERA_DO_MESTRE_MS, PERGUNTAR_MS, vigiarVisao } from "../src/nuvem/sala-visao.js";

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };

/** Uma tela com as respostas em ordem (a última se repete). `anda(ms)` devolve o que está na tela depois. */
function tela(respostas, extra = {}) {
  let agora = 0;
  let timers = [];
  let parada = extra.parada ?? false;
  const mudancas = [];
  const pedidos = [];
  const relogio = { depois(fn, ms) { const x = { em: agora + ms, fn }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; } };
  const rpc = async (nome, args) => {
    pedidos.push([agora, nome, args]);
    const r = respostas.length > 1 ? respostas.shift() : respostas[0];
    if (r instanceof Error) throw r;
    return r;
  };
  const sair = vigiarVisao({ rpc, salaId: "s1", relogio, aoMudar: (v) => { parada = v; mudancas.push(v); }, ...extra });
  return {
    pedidos, mudancas, sair, quantos: () => timers.length,
    async anda(ms) {
      const ate = agora + ms;
      for (;;) {
        await new Promise((r) => setImmediate(r));
        const x = timers.filter((y) => y.em <= ate).sort((a, b) => a.em - b.em)[0];
        if (!x) break;
        agora = x.em;
        timers = timers.filter((y) => y !== x);
        x.fn();
      }
      agora = ate;
      return parada;
    },
  };
}
const erro = (code, rede = false) => Object.assign(new Error("x"), { rede, original: { code } });

{
  const x = tela([true]);
  t("em dia: nunca avisa, em dez minutos", [await x.anda(600_000), x.mudancas], [false, []]);
  t("o ritmo em dia", x.pedidos.length <= 600_000 / PERGUNTAR_MS + 1, true);
  t("a pergunta só leva a Sala", x.pedidos[0], [ESPERA_DO_MESTRE_MS, "vista_em_dia", { p_sala: "s1" }]);
}
{
  const x = tela([false]);
  t("não avisa enquanto o Mestre abre a Sala", await x.anda(ESPERA_DO_MESTRE_MS + CONFIRMAR_MS - 1), false);
  t("duas respostas falsas avisam", await x.anda(1), true);
}
{
  const x = tela([true, false, true]);
  t("uma falsa sozinha não avisa", [await x.anda(120_000), x.mudancas], [false, []]);
}
{
  const x = tela([false, false, false, true]);
  await x.anda(ESPERA_DO_MESTRE_MS + CONFIRMAR_MS);
  t("some sozinho quando volta", [await x.anda(2 * CONFIRMAR_MS), x.mudancas], [false, [true, false]]);
}
{
  const x = tela([null]);
  t("nulo não avisa", [await x.anda(120_000), x.mudancas], [false, []]);
  const y = tela([false, false, null]);
  await y.anda(ESPERA_DO_MESTRE_MS + CONFIRMAR_MS);
  t("nulo depois do aviso o tira", await y.anda(CONFIRMAR_MS), false);
}
{
  const x = tela([erro("PGRST202")]);
  t("banco sem a função: uma pergunta e mais nada", [await x.anda(600_000), x.pedidos.length, x.quantos()], [false, 1, 0]);
  const y = tela([erro("42883")]);
  t("o mesmo pelo código do Postgres", [await y.anda(600_000), y.pedidos.length], [false, 1]);
}
{
  const x = tela([erro("", true)]);
  t("sem rede: não avisa e segue tentando", [await x.anda(120_000), x.pedidos.length > 3], [false, true]);
  const y = tela([false, false, erro("", true)]);
  await y.anda(ESPERA_DO_MESTRE_MS + CONFIRMAR_MS);
  t("sem rede com o aviso na tela: ele fica", await y.anda(60_000), true);
}
{
  const x = tela([true], { parada: true });
  t("a volta à aba com o aviso pergunta na hora", [await x.anda(0), x.pedidos[0][0]], [false, 0]);
  const y = tela([false], { parada: true });
  t("e o mantém sem piscar", [await y.anda(60_000), y.mudancas], [true, []]);
}
{
  const x = tela([false]);
  await x.anda(ESPERA_DO_MESTRE_MS);
  x.sair();
  t("quem sai não pergunta mais", [await x.anda(600_000), x.pedidos.length, x.quantos()], [false, 1, 0]);
}
{
  const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const mapa = ler("../src/nuvem/sala-ui/MapaDoJogador.jsx");
  t("o texto curto", AVISO_DA_VISAO_PARADA, "Visão Parada");
  t("sem Mestre vem antes, e nunca os dois juntos", /\(mestreFora && AVISOS_DO_PROJETOR\.SEM_MESTRE\) \|\| \(visaoParada && AVISO_DA_VISAO_PARADA\)/.test(mapa), true);
  t("só pergunta com mapa, Mestre na Sala e mapa ligado", /teveCena && !mestreFora && retrato\.fase === "pronta" && estado\.ligado !== false/.test(mapa), true);
}

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

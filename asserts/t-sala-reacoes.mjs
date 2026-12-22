/* AS REAÇÕES PELA SALA (VTT, Onda 7, T-56 com T-42, contrato C-15, 2026-12-21).

   `src/nuvem/sala-reacoes.js`, puro, sem rede:
     1. a ida: só o pedido pendente sai (o Automático ao nascer, o Sugerir depois do Enviar), à conta do jogador pelo tópico
        pessoal e aos Mestres uma vez só, com o corpo do `pedidoParaSala`;
     2. o aparelho do controlador: recebe só o que é dele, o aceite gasta (`consumir`) e a dispensa não, e o sinal da resposta
        tem id determinístico que cabe no `operacao_id`;
     3. o aparelho do Mestre: lê a resposta do retrato, troca o estado na fila, NUNCA gasta, e recusa resposta de quem não é
        destinatário, sobre outro inimigo, com id trocado, escondida, repetida ou de pedido já respondido.

   A ida pelo `emitir` e a volta pelo `gravar_operacao` contra o `salas.sql` de verdade estão em `supabase/prova-vtt-pglite.mjs`. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const N = new URL("../src/nuvem/", import.meta.url).href;
const A = new URL("../src/systems/afty/encontros/vtt/automacao/", import.meta.url).href;
const R = await import(N + "sala-reacoes.js");
const { pedidosDeReacao, enviarPedidoDeReacao, ESTADOS_DE_REACAO: E } = await import(A + "reacoes.js");
const { MODO } = await import(A + "catalogo.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esperado)}`);
};

const MESTRA = "00000000-0000-4000-8000-0000000000a1";
const JOG = "00000000-0000-4000-8000-0000000000b1";
const ehMestre = (c) => c === MESTRA;

const pedido = (extra = {}) => ({
  id: "reacao:mov_1:pj1", tipo: "ataqueDeOportunidade", rotulo: "Ataque de Oportunidade", estado: E.PENDENTE, modo: MODO.AUTOMATICO,
  opId: "mov_1", atacanteId: "pj1", alvoId: "lobo", destinatarios: [JOG], ...extra,
});

/* ================================================================ 1. a ida */

{
  const envios = R.enviosDoPedido(pedido(), { ehMestre });
  t("o automático pendente vai à conta do controlador", envios.map((e) => [e.publico, e.conta, e.evento]), [["conta", JOG, "reacao"]]);
  t("com o corpo do pedidoParaSala", [envios[0].payload.v, envios[0].payload.id, envios[0].payload.estado], [1, "reacao:mov_1:pj1", "pendente"]);
  t("a prévia do Sugerir não sai do aparelho", R.enviosDoPedido(pedido({ estado: E.PREVIA, modo: MODO.SUGERIR }), { ehMestre }), []);
  const enviado = enviarPedidoDeReacao(pedido({ estado: E.PREVIA, modo: MODO.SUGERIR }), { papel: "mestre" }).pedido;
  t("o Sugerir sai depois do Enviar", R.enviosDoPedido(enviado, { ehMestre }).length, 1);
  t("o respondido não sai de novo", [R.enviosDoPedido(pedido({ estado: E.ACEITO })), R.enviosDoPedido(pedido({ estado: E.DISPENSADO }))], [[], []]);
  t("o inimigo do Mestre vai aos Mestres, uma vez só",
    R.enviosDoPedido(pedido({ destinatarios: [MESTRA, "00000000-0000-4000-8000-0000000000c1"] }), { ehMestre: (c) => c !== JOG })
      .map((e) => [e.publico, e.conta]),
    [["mestres", null]]);
  t("pedido malformado não sai", R.enviosDoPedido(pedido({ id: "outro" })), []);

  // Pelo planejamento de verdade: Automático nasce pendente com o controlador como destinatário.
  const plano = pedidosDeReacao({ grade: { celulaPx: 50 }, reacoes: [{ tipo: "ataqueDeOportunidade", opId: "mov_9", atacanteId: "pj1", alvoId: "lobo", destinatarios: [JOG] }] },
    MODO.AUTOMATICO);
  const p = plano.pedidos?.[0] ?? null;
  t("o automático do planejamento já nasce pendente e vai direto", [p?.estado, R.enviosDoPedido(p, { ehMestre }).map((e) => e.conta)], [E.PENDENTE, [JOG]]);

  const chamadas = [];
  let falhar = true;
  const saiu = await R.enviarPedidoPelaSala(pedido({ destinatarios: [JOG, MESTRA] }), {
    ehMestre,
    emitir: async (...a) => { chamadas.push(a.slice(0, 3)); if (falhar) { falhar = false; throw new Error("sem rede"); } },
  });
  t("a falha de um envio não para o outro", [saiu, chamadas], [1, [["conta", JOG, "reacao"], ["mestres", null, "reacao"]]]);
}

/* ================================================================ 2. o aparelho do controlador */

{
  // O corpo do Broadcast como o `emitir` grava: autor e papel reescritos pelo banco, o pedido em `dados`.
  const envelope = (papel = "mestre") => ({ autor: MESTRA, papel, dados: R.enviosDoPedido(pedido(), { ehMestre })[0].payload });
  const chegou = R.pedidoRecebido(envelope(), { conta: JOG });
  t("o controlador recebe o pedido", [chegou?.id, chegou?.estado], ["reacao:mov_1:pj1", E.PENDENTE]);
  t("outra conta não", R.pedidoRecebido(envelope(), { conta: MESTRA }), null);
  t("só o que um Mestre mandou", R.pedidoRecebido(envelope("jogador"), { conta: JOG }), null);
  t("corpo estranho não", [R.pedidoRecebido({ papel: "mestre", dados: { v: 9 } }, { conta: JOG }), R.pedidoRecebido(envelope().dados, { conta: JOG })], [null, null]);

  const aceite = R.responderNoControlador(chegou, { aceitar: true, conta: JOG });
  t("o aceite gasta a reação neste aparelho", [aceite.ok, aceite.consumir, aceite.pedido.estado], [true, true, E.ACEITO]);
  t("o sinal da resposta", [aceite.sinal.combatente, aceite.sinal.reacao, aceite.sinal.rolagem.tipo],
    ["pj1", { v: 1, id: "reacao:mov_1:pj1", aceitar: true, conta: JOG }, "info"]);
  const dispensa = R.responderNoControlador(chegou, { aceitar: false, conta: JOG });
  t("a dispensa não gasta", [dispensa.ok, dispensa.consumir, dispensa.pedido.estado], [true, false, E.DISPENSADO]);
  t("quem não é destinatário não responde", R.responderNoControlador(chegou, { aceitar: true, conta: "00000000-0000-4000-8000-0000000000c1" }).ok, false);
  t("o id da resposta é o mesmo nos dois aparelhos", R.idDaResposta(chegou.id), aceite.sinal.id);
  const longo = `reacao:${"m".repeat(100)}:${"a".repeat(100)}`;
  t("o id cabe no operacao_id do banco, com qualquer pedido", [/^[A-Za-z0-9_:.-]{1,120}$/.test(R.idDaResposta(longo)), R.idDaResposta(longo) !== R.idDaResposta(longo + "b")],
    [true, true]);
}

/* ================================================================ 3. o aparelho do Mestre */

{
  const fila = [pedido(), pedido({ id: "reacao:mov_2:pj2", opId: "mov_2", atacanteId: "pj2", destinatarios: [JOG] })];
  const sinal = R.responderNoControlador(fila[0], { aceitar: true, conta: JOG }).sinal;
  const linha = (extra = {}, dados = {}) => ({ seq: 10, especie: "rolagem", escondida: false, autor: JOG, dados: { ...sinal, ...dados }, ...extra });

  const r = R.aplicarRespostasDaSala(fila, { 10: linha() });
  t("o Mestre lê a resposta e troca o estado", [r.fila[0].estado, r.fila[1].estado], [E.ACEITO, E.PENDENTE]);
  t("e nunca gasta a reação deste lado", r.respondidos, [{ id: "reacao:mov_1:pj1", aceitar: true, conta: JOG, consumir: false }]);
  t("já respondido: a resposta de novo não muda nada", R.aplicarRespostasDaSala(r.fila, [linha({ seq: 11 })]).respondidos, []);
  t("de quem não é destinatário", R.aplicarRespostasDaSala(fila, [linha({ autor: "00000000-0000-4000-8000-0000000000c1" })]).respondidos, []);
  t("sobre outro inimigo", R.aplicarRespostasDaSala(fila, [linha({}, { combatente: "pj2" })]).respondidos, []);
  t("com id trocado", R.aplicarRespostasDaSala(fila, [linha({}, { id: "outro" })]).respondidos, []);
  t("escondida", R.aplicarRespostasDaSala(fila, [linha({ escondida: true })]).respondidos, []);
  t("de outra espécie", R.aplicarRespostasDaSala(fila, [linha({ especie: "chat" })]).respondidos, []);
  const dispensa = R.responderNoControlador(fila[0], { aceitar: false, conta: JOG }).sinal;
  t("a primeira pelo seq vale", R.aplicarRespostasDaSala(fila, [linha({ seq: 20 }), { ...linha({ seq: 5 }), dados: dispensa }]).fila[0].estado, E.DISPENSADO);
}

/* ================================================================ 4. a fronteira dos imports */

{
  const { readFileSync } = await import("node:fs");
  const texto = readFileSync(new URL("../src/nuvem/sala-reacoes.js", import.meta.url), "utf8");
  const imports = [...texto.matchAll(/^import[^;]*from "([^"]+)"/gm)].map((m) => m[1]);
  t("sala-reacoes importa só o contrato das reações", imports, ["../systems/afty/encontros/vtt/automacao/reacoes"]);
  t("sem U+2014", texto.includes("\u2014"), false);
}

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

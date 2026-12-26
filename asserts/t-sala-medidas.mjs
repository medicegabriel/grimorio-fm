/* A RÉGUA E A ÁREA AO VIVO NA SALA (autor, 2026-12-25): `src/nuvem/sala-medidas.js` e a parte das ferramentas, com um tempo real
   e um relógio de mentira. Quem entra e quem envia em cada tópico é de `supabase/prova-medida-ao-vivo-pglite.mjs`. */
import * as SM from "../src/nuvem/sala-medidas.js";
import * as V from "../src/nuvem/sala-vtt.js";
import "../src/systems/afty/encontros/vtt/ferramentas/area.js";
import { formasAoVivo } from "../src/systems/afty/encontros/vtt/ferramentas/ao-vivo.js";
import { estadoDasFerramentas } from "../src/systems/afty/encontros/vtt/ferramentas/estado.js";
import "../src/systems/afty/encontros/vtt/ferramentas/medir.js";
import { ferramentas } from "../src/systems/afty/encontros/vtt/telas/encaixes.js";

let ok = 0;
const bad = [];
const t = (nome, real, esp) => { if (JSON.stringify(real) === JSON.stringify(esp)) ok++; else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`); };
const vez = () => new Promise((r) => setImmediate(r));

const grade = { tipo: "quadrada", celulaPx: 64, metrosPorCelula: 1.5, deslocX: 0, deslocY: 0 };
const casa = (c, l) => [c * 64 + 32, l * 64 + 32];
const caixa = (c0, l0, c1, l1) => [[[c0 * 64, l0 * 64], [c1 * 64, l0 * 64], [c1 * 64, l1 * 64], [c0 * 64, l1 * 64]]];
const regua = (...pontos) => ({ tipo: "regua", cenaId: "c1", piso: "terreo", pontos });
const area = (forma, c, l, extra = {}) => ({ tipo: "area", cenaId: "c1", piso: "terreo", forma, tamanhoM: 3, origem: { c, l, lado: 1 }, ate: null, ...extra });

/* ---------- o que pode sair ---------- */
{
  const N = SM.normalizarMedida;
  t("a régua só leva os pontos, a cena e o piso", N({ ...regua([1.23456, 2], [3, 4]), nome: "Orc", tokenId: "orc", texto: "3 m" }), { tipo: "regua", cenaId: "c1", piso: "terreo", pontos: [[1.23, 2], [3, 4]] });
  t("a Área só leva a forma, o tamanho, a origem e a direção", N({ ...area("cone", 1, 1, { ate: { x: 300, y: 96, id: "orc" } }), alvos: ["orc"] }),
    { tipo: "area", cenaId: "c1", piso: "terreo", forma: "cone", tamanhoM: 3, origem: { c: 1, l: 1, lado: 1 }, ate: { x: 300, y: 96 } });
  t("o malfeito não passa", [null, {}, regua([1, 2]), regua([1, 2], [3, NaN]), regua([1, 2], ["3", 4]), regua(...Array(25).fill([1, 1])), { ...regua([1, 1], [2, 2]), piso: 4 }, area("cone", 1, 1),
    area("estrela", 1, 1), area("esfera", 1.5, 1), area("esfera", 1, 1, { tamanhoM: 1e9 }), area("esfera", 1, 1, { origem: { c: 1, l: 1, lado: 9999 } })].map(N), Array(12).fill(null));
}

/* ---------- quem pode ver ---------- */
{
  const orc = { id: "orc", x: casa(5, 5)[0], y: casa(5, 5)[1], lado: 1 };
  const ve = (medida, extra = {}) => SM.podeVerMedida(medida, { aneis: caixa(0, 0, 10, 10), recebe: new Set(), tokens: [], grade, ...extra });
  t("régua inteira dentro, com a ponta fora e atravessando um buraco", [
    ve(regua(casa(1, 1), casa(8, 1))), ve(regua(casa(1, 1), casa(12, 1))), ve(regua(casa(1, 1), casa(8, 1)), { aneis: [...caixa(0, 0, 10, 10), ...caixa(4, 0, 5, 10)] }),
  ], ["sim", "nao", "nao"]);
  t("Área inteira dentro, e com um quadrado fora", [ve(area("esfera", 5, 5)), ve(area("esfera", 1, 5))], ["sim", "nao"]);
  t("sem área nenhuma, ou sem grade, não", [ve(regua(casa(1, 1), casa(2, 1)), { aneis: [] }), ve(regua(casa(1, 1), casa(2, 1)), { aneis: null }), ve(regua(casa(1, 1), casa(2, 1)), { grade: null })], ["nao", "nao", "nao"]);
  const com = { tokens: [orc] };
  t("régua que sai do orc, chega nele ou passa por ele com ponto: quem não recebe o orc não vê", [
    ve(regua(casa(5, 5), casa(8, 5)), com), ve(regua(casa(8, 5), casa(5, 5)), com), ve(regua(casa(2, 5), casa(5, 5), casa(5, 8)), com), ve(regua(casa(5, 5), casa(8, 5)), { ...com, recebe: new Set(["orc"]) }),
  ], ["token", "token", "token", "sim"]);
  t("a Área que sai do orc também, e a vizinha dele não", [ve(area("esfera", 5, 5), com), ve(area("cone", 5, 5, { ate: { x: 600, y: 352 } }), com), ve(area("esfera", 4, 5), com)], ["token", "token", "sim"]);
  t("o Quadrado conta pelo centro", [ve(area("quadrado", 5, 5, { tamanhoM: 1.5 }), com), ve(area("quadrado", 3, 3, { tamanhoM: 4.5, origem: { c: 3, l: 3, lado: 3 } }), com)], ["token", "sim"]);
  t("o orc que nem quem mede conhece não cala nada", ve(regua(casa(5, 5), casa(8, 5)), { ...com, conhece: () => false }), "sim");
}

/* ---------- a Sala inteira, num tempo real de mentira ---------- */

function sala({ tokens = [], areas = {}, recebe = {}, epocas = { mestres: 1 }, velhas = {}, projeta = "Mestra" } = {}) {
  let agora = 1_000_000;
  const membros = { Mestra: { papel: "mestre" }, Caio: { papel: "mestre" }, Lia: { papel: "jogador" }, Rui: { papel: "jogador" }, Eva: { papel: "espectador" } };
  for (const m of Object.values(membros)) m.epoca_vista = 1;
  let online = Object.keys(membros);
  const canais = [];
  const fio = [];
  const batidas = new Set();
  const relogio = { agora: () => agora, aCada: (fn, ms) => { const b = { fn, ms, em: agora + ms }; batidas.add(b); return () => batidas.delete(b); } };
  const abrirDe = (quem) => async (topico, { aoReceber, aoEntrar }) => {
    const c = { quem, topico, aoReceber, dentro: false };
    canais.push(c);
    await null;
    setImmediate(() => { c.dentro = true; aoEntrar(); });
    return {
      enviar: (p) => { fio.push({ de: quem, topico, p, em: agora }); for (const o of canais) if (o !== c && o.topico === topico && o.dentro) o.aoReceber(JSON.parse(JSON.stringify(p))); },
      sair: () => { canais.splice(canais.indexOf(c), 1); },
    };
  };
  const olhos = {
    vistaDe: (c, cenaId, piso) => (areas[c] && cenaId === "c1" && piso === "terreo" ? { aneis: areas[c], recebe: new Set(recebe[c] ?? []), epoca: velhas[c] ?? 1 } : null),
    tokensEm: () => ({ grade, tokens }),
  };
  const P = {};
  for (const c of Object.keys(membros)) {
    P[c] = SM.criarMedidasDaSala({
      salaId: "s", conta: c, mestre: membros[c].papel === "mestre", abrir: abrirDe(c), membros: () => membros, online: () => online, nomeDe: (x) => `o ${x}`,
      olhos: () => (c === projeta ? olhos : null), relogio,
    });
    P[c].ajustar(epocas.mestres);
  }
  return {
    P, fio, canais, membros, areas, sairDoAr: (c) => { online = online.filter((x) => x !== c); },
    async anda(ms) {
      const ate = agora + ms;
      while (agora < ate) {
        agora = Math.min(ate, agora + 100);
        for (const b of [...batidas]) if (b.em <= agora) { b.em = agora + b.ms; b.fn(); }
        await vez(); await vez();
      }
    },
    ve: (c) => P[c].ler().map((x) => x.nome),
    para: (c) => fio.filter((f) => f.topico.includes(`:v:${c}:`)),
  };
}
const TUDO = caixa(0, 0, 20, 20);
const r1 = regua(casa(1, 1), casa(4, 1));

{
  const s = sala({ areas: { Lia: TUDO, Rui: caixa(0, 0, 3, 3), Eva: TUDO } });
  await s.anda(300);
  t("quem joga escuta só o tópico dele, e o Mestre o de todos", [s.canais.filter((c) => c.quem === "Lia").map((c) => c.topico), s.canais.filter((c) => c.quem === "Caio").length], [["sala:s:v:Lia:1:1"], 4]);
  s.P.Lia.medir(r1);
  await s.anda(300);
  t("a régua da Lia chega aos Mestres e à Eva, com o nome, e o Rui não vê o fim dela", ["Mestra", "Caio", "Eva", "Rui", "Lia"].map(s.ve), [["o Lia"], ["o Lia"], ["o Lia"], [], []]);
  t("e nada foi enviado ao Rui", s.para("Rui"), []);
  t("quem repassa é só quem projeta", [...new Set(s.fio.filter((f) => f.topico.includes(":v:")).map((f) => f.de))], ["Mestra"]);
  s.P.Lia.medir(regua(casa(1, 1), casa(2, 1)));
  await s.anda(300);
  t("num trecho que ele vê, o Rui vê", s.ve("Rui"), ["o Lia"]);
  s.P.Lia.medir(r1);
  await s.anda(300);
  t("saiu da área dele: some da tela, e o último envio é só o fim", [s.ve("Rui"), s.para("Rui").at(-1).p.m, JSON.stringify(s.para("Rui")).includes("288")], [[], null, false]);
  s.P.Lia.medir(null);
  await s.anda(200);
  t("soltou: some para todos", ["Mestra", "Caio", "Eva"].map(s.ve), [[], [], []]);
  const antes = s.fio.length;
  await s.anda(5000);
  t("e nada mais é enviado", s.fio.length, antes);
}
{
  const s = sala({ areas: { Lia: TUDO, Rui: TUDO, Eva: TUDO } });
  await s.anda(300);
  for (let i = 0; i < 100; i++) { s.P.Lia.medir(regua([32, 32], [40 + i, 32])); await s.anda(100); }
  const dela = s.fio.filter((f) => f.de === "Lia").length;
  t("10 s mexendo sem parar: no máximo 5 envios por segundo", [dela <= 51, dela >= 45], [true, true]);
  await s.anda(200);
  t("e o último lugar chega", s.P.Rui.ler()[0].medida.pontos[1], [139, 32]);
  const parado = s.fio.length;
  await s.anda(12000);
  t("parada, repete a cada 1,2 s e continua à vista", [s.fio.filter((f) => f.de === "Lia").length - dela <= 12, s.ve("Rui"), s.fio.length > parado], [true, ["o Lia"], true]);
  await s.anda(SM.PARADA_MS);
  t("parada por um minuto, sai", [s.ve("Rui"), s.ve("Mestra")], [[], []]);
  s.P.Lia.medir(r1);
  await s.anda(300);
  t("e volta quando muda", s.ve("Rui"), ["o Lia"]);
  s.canais.filter((c) => c.quem === "Lia").forEach((c) => { c.topico = "caiu"; });
  s.P.Lia.medir = null;
  s.P.Lia.desligar();
}
{ // cai sem mandar o fim
  const s = sala({ areas: { Lia: TUDO, Rui: TUDO } });
  await s.anda(300);
  const [m] = s.canais.filter((c) => c.quem === "Mestra" && c.topico === "sala:s:m:Lia:1");
  const n = 9e12;
  m.aoReceber({ n, m: r1 });
  await s.anda(200);
  const viu = s.ve("Rui");
  await s.anda(SM.SOME_EM_MS + 200);
  t("quem caiu some em quatro segundos, para o Mestre e para quem joga", [viu, s.ve("Rui"), s.ve("Mestra")], [["o Lia"], [], []]);
  m.aoReceber({ n: n + 2, m: r1 }); m.aoReceber({ n: n + 3, m: null }); m.aoReceber({ n: n + 2, m: r1 }); m.aoReceber({ n: n + 1, m: r1 });
  await s.anda(200);
  t("a atrasada não revive a que acabou", [s.ve("Mestra"), s.ve("Rui")], [[], []]);
  m.aoReceber({ n: n + 4, m: { tipo: "regua" } }); m.aoReceber({ n: "9", m: r1 }); m.aoReceber(null);
  await s.anda(200);
  t("a malfeita é ignorada", s.ve("Mestra"), []);
  const antes = s.para("Rui").length;
  for (let i = 0; i < 200; i++) m.aoReceber({ n: n + 10 + i, m: regua([32, 32], [40 + i, 32]) });
  await vez();
  t("quem envia sem ritmo não passa do teto no repasse", s.para("Rui").length - antes <= SM.TETO_DE_REPASSES, true);
}
{ // token que o outro não recebe
  const orc = { id: "orc", x: casa(5, 5)[0], y: casa(5, 5)[1], lado: 1 };
  const doOrc = regua(casa(5, 5), casa(8, 5));
  const s = sala({ tokens: [orc], areas: { Lia: TUDO, Rui: TUDO }, recebe: { Lia: ["orc"] } });
  await s.anda(300);
  s.P.Lia.medir(doOrc);
  await s.anda(300);
  t("a Lia vê o orc e mede dele: ao Rui não vai nada", [s.ve("Mestra"), s.para("Rui")], [["o Lia"], []]);
  s.P.Lia.medir(null); await s.anda(300);
  s.P.Lia.medir(regua(casa(2, 5), casa(4, 5))); await s.anda(300);
  const via = s.ve("Rui");
  s.P.Lia.medir(regua(casa(2, 5), casa(5, 5))); await s.anda(300);
  s.P.Lia.medir(regua(casa(2, 5), casa(6, 5))); await s.anda(3000);
  t("passou por cima do orc: acaba para o Rui até ela soltar, sem o buraco de uma casa", [via, s.ve("Rui")], [["o Lia"], []]);
  s.P.Lia.medir(null); await s.anda(300);
  s.P.Lia.medir(regua(casa(2, 5), casa(4, 5))); await s.anda(300);
  t("na medida seguinte volta", s.ve("Rui"), ["o Lia"]);
  const q = sala({ tokens: [orc], areas: { Lia: TUDO, Rui: TUDO } });
  await q.anda(300);
  q.P.Lia.medir(doOrc); await q.anda(300);
  t("se nem ela vê o orc, a régua chega: calar contaria", q.ve("Rui"), ["o Lia"]);
  q.P.Lia.medir(null); q.P.Mestra.medir(doOrc); await q.anda(300);
  t("o Mestre conhece todos: a dele, saindo do orc, não vai a ninguém", [q.ve("Rui"), q.ve("Lia"), q.ve("Caio")], [[], [], ["o Mestra"]]);
}
{ // o projetor sem a vista de agora de quem mede não sabe o que ela conhece, e a tela dela ainda pode mostrar o orc
  const orc = { id: "orc", x: casa(5, 5)[0], y: casa(5, 5)[1], lado: 1 };
  const doOrc = regua(casa(5, 5), casa(8, 5));
  const sem = sala({ tokens: [orc], areas: { Rui: TUDO } });
  await sem.anda(300); sem.P.Lia.medir(doOrc); await sem.anda(500);
  t("quem mede sem vista aqui: nada vai ao Rui", [sem.para("Rui"), sem.ve("Mestra")], [[], ["o Lia"]]);
  const velha = sala({ tokens: [orc], areas: { Lia: TUDO, Rui: TUDO }, velhas: { Lia: 0 } });
  await velha.anda(300); velha.P.Lia.medir(doOrc); await velha.anda(500);
  t("quem mede com a vista de outra época: nada vai ao Rui", velha.para("Rui"), []);
  const perde = sala({ tokens: [orc], areas: { Lia: TUDO, Rui: TUDO } });
  await perde.anda(300); perde.P.Lia.medir(r1); await perde.anda(500);
  const antes = perde.para("Rui").length;
  delete perde.areas.Lia; perde.P.Lia.medir(doOrc); await perde.anda(3000);
  t("perdeu a vista no meio: o Rui recebe só o fim", [antes > 0, perde.para("Rui").slice(antes).map((f) => f.p.m), perde.ve("Rui")], [true, [null], []]);
}
{ // o co-Mestre que não projeta, e quem não está
  const s = sala({ areas: { Lia: TUDO, Rui: TUDO } });
  await s.anda(300);
  s.P.Caio.medir(r1); await s.anda(300);
  t("o co-Mestre que não projeta alcança quem joga por quem projeta", [s.ve("Lia"), s.ve("Mestra")], [["o Caio"], ["o Caio"]]);
  s.P.Caio.medir(null); await s.anda(300);
  s.sairDoAr("Rui"); s.fio.length = 0;
  s.P.Mestra.medir(r1); await s.anda(300);
  t("a quem não está na Sala nada é enviado", [s.para("Rui").length, s.ve("Lia")], [0, ["o Mestra"]]);
  s.P.Mestra.medir(null); await s.anda(300);
  s.sairDoAr("Mestra"); s.sairDoAr("Caio"); s.fio.length = 0;
  s.P.Lia.medir(r1); await s.anda(2000);
  t("sem Mestre na Sala nada sai", s.fio.length, 0);
}
{ // sem mandato, e as épocas
  const s = sala({ areas: { Lia: TUDO, Rui: TUDO }, projeta: null });
  await s.anda(300);
  s.P.Lia.medir(r1); await s.anda(500);
  t("sem ninguém projetando, só os Mestres veem", [s.ve("Mestra"), s.ve("Rui"), s.para("Rui").length], [["o Lia"], [], 0]);
  const e = sala({ areas: { Lia: TUDO, Rui: TUDO } });
  await e.anda(300);
  e.membros.Rui.epoca_vista = 2;
  for (const p of Object.values(e.P)) p.ajustar();
  e.P.Lia.medir(r1); await e.anda(500);
  t("a vista gravada na época velha não serve à nova", [e.para("Rui").length, e.canais.filter((c) => c.quem === "Rui").map((c) => c.topico)], [0, ["sala:s:v:Rui:2:1"]]);
  for (const p of Object.values(e.P)) p.ajustar(2);
  await e.anda(1500);
  t("a época nova dos Mestres troca todos os tópicos", [...new Set(e.canais.map((c) => c.topico.split(":").at(-1)))], ["2"]);
  t("e a medida continua no tópico novo", [e.ve("Mestra"), e.fio.at(-1).topico.endsWith(":2")], [["o Lia"], true]);
  e.membros.Lia.removido_em = "agora";
  for (const p of Object.values(e.P)) p.ajustar(3);
  await e.anda(300);
  t("removida, ela some da tela e não tem canal", [e.ve("Mestra"), e.canais.filter((c) => c.quem === "Lia").length], [[], 0]);
  for (const p of Object.values(e.P)) p.desligar();
  t("desligar fecha tudo", e.canais.length, 0);
}

/* ---------- o que o projetor guarda, e o canal ---------- */
{
  let resposta = { mandato: true };
  const apoio = V.apoioDoProjetor({ transporte: { rpc: async () => resposta }, tokensDoMapa: () => [{ id: "orc", x: 1, y: 2, lado: 3 }] });
  apoio.tokensDoMapa({ cena: { id: "c1", grade }, pisoId: "terreo", chave: { tokens: {} } });
  t("os tokens e a grade do piso, com o tamanho de cada um", apoio.olhos.tokensEm("c1", "terreo"), { grade, tokens: [{ id: "orc", x: 1, y: 2, lado: 3 }] });
  const gravar = (conta, epoca, tokens = []) => apoio.transporte.rpc("gravar_vistas", { p_lote: [{ conta, cenaId: "c1", piso: "terreo", epoca, area: { poligono: TUDO }, tokens: tokens.map((combatenteId) => ({ combatenteId })) }] });
  await gravar("Lia", 4, ["orc"]);
  const v = apoio.olhos.vistaDe("Lia", "c1", "terreo");
  t("a vista gravada traz a área, os tokens e a época", [v.aneis === TUDO, [...v.recebe], v.epoca, apoio.olhos.vistaDe("Lia", "c1", "porao")], [true, ["orc"], 4, null]);
  resposta = { recusadas: [{ conta: "Lia" }] };
  await gravar("Lia", 3);
  t("a que o banco recusa não conta, e nem a de antes dela", [apoio.olhos.vistaDe("Lia", "c1", "terreo"), apoio.contasComVista({ cenaId: "c1", piso: "terreo", x: 50, y: 50 })], [null, []]);
  resposta = {};
  await gravar("Rui", 1);
  resposta = { mandato: false };
  await apoio.transporte.rpc("assumir_projetor", {});
  t("sem o mandato, ninguém tem vista aqui", apoio.olhos.vistaDe("Rui", "c1", "terreo"), null);

  const canais = [];
  const sb = { realtime: { setAuth: async () => {} }, removeChannel: async (c) => { c.fechado = true; }, channel: (nome, config) => {
    const c = { nome, config, enviados: [], on: (_t, _f, fn) => { c.chega = fn; return c; }, subscribe: (fn) => { c.estado = fn; return c; }, send: async (m) => { c.enviados.push(m); return "ok"; } };
    canais.push(c); return c;
  } };
  const tr = V.transporteDoMapa({ cliente: async () => sb, rpc: async () => {} });
  const chegou = [];
  let entradas = 0;
  const canal = await tr.abrirMedida("sala:s:m:Lia:1", { aoReceber: (p) => chegou.push(p), aoEntrar: () => { entradas++; } });
  canal.enviar({ n: 1 });
  canais[0].estado("SUBSCRIBED");
  canal.enviar({ n: 2 });
  canais[0].chega({ payload: { n: 3 } });
  t("o canal é privado, não se ouve, e só envia depois de entrar", [canais[0].config.config, canais[0].enviados, chegou, entradas], [{ private: true, broadcast: { self: false, ack: false } }, [{ type: "broadcast", event: "medida", payload: { n: 2 } }], [{ n: 3 }], 1]);
  canais[0].estado("CHANNEL_ERROR", new Error("channel error: connection lost"));
  canal.enviar({ n: 4 });
  t("a queda não fecha nem envia no escuro", [canais[0].fechado ?? false, canais[0].enviados.length], [false, 1]);
  await tr.abrirMedida("sala:s:m:Rui:1", { aoReceber() {}, aoEntrar() {} });
  canais[1].estado("CHANNEL_ERROR", new Error("Unauthorized: You do not have permissions to read from this Channel topic"));
  t("o banco sem a política: fecha, e não insiste", canais[1].fechado, true);
}

/* ---------- as ferramentas ---------- */
{
  const estado = estadoDasFerramentas();
  const montar = (id, contexto) => {
    const mandadas = [];
    const api = {
      cena: { id: "c1", grade }, piso: { id: "terreo" }, papel: "mestre", tokens: [{ id: "orc", x: casa(5, 5)[0], y: casa(5, 5)[1], lado: 1, nome: "Orc" }], selecao: [],
      camera: { estado: { z: 1 }, tamanho: () => ({ largura: 900, altura: 700 }) }, desenhar() {}, regua() {}, contexto: contexto && { ...contexto, aoMedir: (m) => mandadas.push(m) },
    };
    return { api, mandadas, f: ferramentas().find((x) => x.id === id).criar(api) };
  };
  const ev = (c, l, extra = {}) => ({ mundo: { x: casa(c, l)[0] + 7, y: casa(c, l)[1] - 9 }, tela: { x: c * 64, y: l * 64 }, tokenId: null, ...extra });
  const dados = (m) => m && SM.normalizarMedida(m);

  const j = montar("medir", {});
  j.f.aoApertar(ev(5, 5, { tokenId: "orc" })); j.f.aoMover(ev(8, 5)); j.f.aoSoltar(ev(8, 5));
  t("a Régua de quem joga sai ao medir e acaba ao soltar, sem dizer de qual token", j.mandadas.map(dados), [regua(casa(5, 5), casa(8, 5)), null]);
  t("e nenhum nome vai junto", JSON.stringify(j.mandadas).includes("rc"), false);
  j.f.aoApertar(ev(1, 1)); j.f.aoMover(ev(3, 1)); j.api.piso = { id: "porao" }; j.f.aoMudar();
  t("trocar de piso no meio acaba com ela", j.mandadas.at(-1), null);
  j.f.desmontar();

  const m = montar("medir", { mostrarMedida: "escolha" });
  m.f.aoApertar(ev(1, 1)); m.f.aoMover(ev(3, 1));
  t("a do Mestre nasce escondida", m.mandadas.filter(Boolean), []);
  estado.mudar({ mostrarNaSala: true });
  t("Mostrar à Sala no meio da medida já a mostra", dados(m.mandadas.at(-1)), regua(casa(1, 1), casa(3, 1)));
  estado.mudar({ mostrarNaSala: false });
  t("e desligar a esconde", m.mandadas.at(-1), null);
  estado.mudar({ mostrarNaSala: true });
  m.f.desmontar();
  t("largar a ferramenta esconde e desliga o botão", [m.mandadas.at(-1), estado.ler().mostrarNaSala], [null, false]);

  estado.mudar({ area: { tipo: "esfera", tamanhoM: 3, lado: 1 } });
  const a = montar("area", {});
  a.f.aoMover(ev(4, 4));
  t("a Esfera segue o cursor ao vivo", dados(a.mandadas.at(-1)), area("esfera", 4, 4));
  a.f.aoApertar(ev(4, 4)); a.f.aoSoltar(ev(4, 4));
  t("colocada, a mira acaba para os outros", a.mandadas.at(-1), null);
  const quantas = a.mandadas.length;
  a.f.aoMover(ev(6, 6));
  t("e a colocada não sai", a.mandadas.slice(quantas).filter(Boolean), []);
  a.f.aoApertar(ev(4, 4)); a.f.aoMover(ev(6, 4)); const arrastando = dados(a.mandadas.at(-1)); a.f.aoSoltar(ev(6, 4));
  t("arrastar a colocada é mirar de novo", [arrastando, a.mandadas.at(-1)], [area("esfera", 6, 4), null]);
  a.f.aoTecla({ key: "Delete" }); a.f.aoMover(ev(2, 2)); a.f.aoSair();
  t("o mouse que sai do mapa acaba com a mira", a.mandadas.at(-1), null);
  estado.mudar({ area: { tipo: "cone" } });
  a.f.aoApertar(ev(4, 4)); a.f.aoSoltar(ev(4, 4)); a.f.aoMover(ev(15, 4));
  const cone = dados(a.mandadas.at(-1));
  t("o Cone leva a direção na distância dele, e não o lugar do cursor", [cone.origem, cone.ate.x < 500, cone.ate.x > casa(4, 4)[0]], [{ c: 4, l: 4, lado: 1 }, true, true]);
  a.f.desmontar();
  t("largar a Área acaba com ela", a.mandadas.at(-1), null);
  const fora = montar("medir", null);
  fora.f.aoApertar(ev(1, 1)); fora.f.aoMover(ev(3, 1)); fora.f.desmontar();
  t("fora da Sala nada muda", fora.mandadas, []);

  /* o desenho de quem recebe */
  const ver = { cena: { id: "c1", grade }, piso: { id: "terreo" }, diagonal: "chebyshev" };
  const f1 = formasAoVivo({ nome: "Lia", medida: regua(casa(1, 1), casa(4, 1)) }, ver);
  t("a régua do outro tem o nome e a medida", f1.filter((x) => x.tipo === "etiqueta").map((x) => x.texto), ["Lia: 4,5 m"]);
  t("em outro piso ou cena, nada", [formasAoVivo({ nome: "Lia", medida: regua(casa(1, 1), casa(4, 1)) }, { ...ver, piso: { id: "porao" } }), formasAoVivo({ nome: "Lia", medida: regua(casa(1, 1), casa(4, 1)) }, { ...ver, cena: { id: "c2", grade } })], [[], []]);
  t("a Área do outro também", formasAoVivo({ nome: "Lia", medida: cone }, ver).filter((x) => x.tipo === "etiqueta").map((x) => x.texto), ["Lia: 3 m"]);
}

if (bad.length) { console.error(bad.join("\n")); console.error(`${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

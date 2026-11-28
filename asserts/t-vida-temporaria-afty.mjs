/* O PV Temporário dado à mão no Jogador e na criatura do Afty (2026-11-27): a fonte "Ajuste Manual" do pote da sessão
   (`ficha-sessao.js`), a absorção do dano e o Desfazer no Encontro. Valores escritos à mão. Regra do autor ("Soma, maior e
   teto"): fonte própria, o maior valor dado à mão, até metade do PV máximo, e soma com as outras fontes. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
const A = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const S = await import(A + "ficha/ficha-sessao.js");
const M = await import(A + "encontros/modelo.js");
const O = await import(A + "encontros/operacoes.js");
const { mundoDe } = await import(A + "encontros/redutor.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const MANUAL = S.FONTE_PV_TEMP_MANUAL;
const GUARDA = S.FONTE_GUARDA;

/* ============================================================ */
/* 1. A adição                                                   */
/* ============================================================ */
const base = { hpAtual: 100, pvTempFontes: {} };
t("a fonte tem nome de tela", MANUAL, "Ajuste Manual");
t("dar 20 cria a fonte e não mexe na Vida", (() => { const s = S.darPvTemporarioManual(base, 20, 100); return [s.hpAtual, s.pvTempFontes]; })(), [100, { [MANUAL]: 20 }]);
t("criatura ferida: não cura", S.darPvTemporarioManual({ hpAtual: 40, pvTempFontes: {} }, 10, 100).hpAtual, 40);
const com20 = S.darPvTemporarioManual(base, 20, 100);
t("menor ou igual não muda nada (a mesma sessão)", [S.darPvTemporarioManual(com20, 10, 100) === com20, S.darPvTemporarioManual(com20, 20, 100) === com20], [true, true]);
t("maior substitui o dado à mão e não soma com ele", S.darPvTemporarioManual(com20, 35, 100).pvTempFontes, { [MANUAL]: 35 });
t("o teto é metade do máximo, para baixo", S.pvTempManual(S.darPvTemporarioManual(base, 500, 101)), 50);
const comGuarda = { hpAtual: 100, pvTempFontes: { [GUARDA]: 80, "item:x": 5 } };
const somada = S.darPvTemporarioManual(comGuarda, 30, 100);
t("soma com as outras fontes, e o teto é só do dado à mão", [somada.pvTempFontes, S.pvTempTotal(somada)], [{ [GUARDA]: 80, "item:x": 5, [MANUAL]: 30 }, 115]);
t("zero, negativo e texto não fazem nada", [0, -3, "abc", null].map((v) => S.darPvTemporarioManual(base, v, 100) === base), [true, true, true, true]);
t("sem máximo não entra nada", S.darPvTemporarioManual(base, 10, 0) === base, true);
t("uma fonte antiga acima do novo teto não encolhe", S.pvTempManual(S.darPvTemporarioManual(com20, 30, 10)), 20);

t("aviso: valor aceito não avisa", S.avisoDePvTemporarioManual(base, 20, 100), null);
t("aviso do limite", S.avisoDePvTemporarioManual(base, 80, 100), "Limite de Vida Temporária: 50");
t("aviso do maior mantido", S.avisoDePvTemporarioManual(com20, 10, 100), "Mantido o Maior: 20");
t("o maior mantido olha o dado à mão, e não o total", S.avisoDePvTemporarioManual(comGuarda, 10, 100), null);

const semManual = S.removePvTemporarioManual(somada);
t("zerar tira só o dado à mão", semManual.pvTempFontes, { [GUARDA]: 80, "item:x": 5 });
t("zerar sem ele devolve a mesma sessão", S.removePvTemporarioManual(comGuarda) === comGuarda, true);

/* ============================================================ */
/* 2. A absorção, nos dois sistemas                              */
/* ============================================================ */
for (const sistema of ["afty", "player"]) {
  const ficha = { ...createBlankAfty(), id: `f_${sistema}`, name: "Teste", rulesVersion: sistema, especializacoes: [{ id: "lutador", nivel: 10 }] };
  ficha.core = { ...ficha.core, nd: 10 };
  const derived = deriveAfty(ficha);
  const max = derived.hp;
  t(`${sistema}: a ficha de teste tem Vida para o caso`, max >= 20, true);
  const cheia = { ...S.sessaoEmBranco(derived), hpAtual: max };
  const dada = S.darPvTemporarioManual(cheia, 10, max);
  const vitais = (s) => [s.hpAtual, S.pvTempManual(s)];
  t(`${sistema}: dano menor que a temporária`, vitais(S.aplicaDano(dada, 4, derived)), [max, 6]);
  t(`${sistema}: dano igual`, vitais(S.aplicaDano(dada, 10, derived)), [max, 0]);
  const passou = S.aplicaDano(dada, 17, derived);
  t(`${sistema}: dano maior consome tudo e o resto desce na Vida`, vitais(passou), [max - 7, 0]);
  t(`${sistema}: a fonte zerada sai do pote`, Object.hasOwn(passou.pvTempFontes, MANUAL), false);
  t(`${sistema}: o golpe seguinte vai direto na Vida`, S.aplicaDano(passou, 3, derived).hpAtual, max - 10);
  const tudo = S.aplicaDano(dada, max + 25, derived);
  t(`${sistema}: excedente maior que a Vida: PV 0 e a casca gasta`, vitais(tudo), [0, 0]);
  t(`${sistema}: e o estado vital guarda o saldo negativo (25 além da Vida, menos 10 de casca)`, [tudo.vital?.estado, tudo.vital?.saldo], ["morrendo", 15]);
  const comAsDuas = { ...dada, pvTempFontes: { ...dada.pvTempFontes, [GUARDA]: 6 } };
  const g = S.aplicaDano(comAsDuas, 9, derived);
  t(`${sistema}: a Guarda vai primeiro, depois o dado à mão`, [g.pvTempFontes, g.hpAtual], [{ [MANUAL]: 7 }, max]);
  t(`${sistema}: a cura não mexe na temporária`, vitais(S.aplicaCura({ ...dada, hpAtual: max - 5 }, 50, max)), [max, 10]);
  t(`${sistema}: o Dano na Alma não toca a temporária`, S.pvTempManual(S.aplicaDanoNaAlma(dada, 5, derived)), 10);
  t(`${sistema}: o Descanso apaga`, S.pvTempManual(S.descansar(dada, derived)), 0);
  t(`${sistema}: o estado passa pela normalização`, S.pvTempManual(S.normalizaSessao(JSON.parse(JSON.stringify(dada)), derived)), 10);

  /* Pelo Encontro: a operação genérica grava a fonte, e o Desfazer a trata como casca. */
  const c = M.criarCriatura(ficha, { chave: "fm_creatures_afty_v1", motor: "afty", id: `c_${sistema}`, derived });
  const m0 = mundoDe({ ...M.criarEncontro({ grupo: "afty", id: `e_${sistema}`, agora: () => 1 }), combatentes: [{ ...c, sessao: cheia }] }, {}, {});
  let nId = 0;
  let relogio = 100;
  const ctx = (m) => ({ derivados: M.derivarEncontro(m).mapa, gerarId: (p) => `${p}_a${nId++}`, agora: () => relogio++ });
  const MESTRE = { conta: null, papel: "mestre", combatente: null };
  const sessaoDe = (m) => m.encontro.combatentes[0].sessao;
  const dar = O.operar(m0, { tipo: "sessao", alvo: c.id, autor: MESTRE, passo: (s) => S.darPvTemporarioManual(s, 10, max) }, ctx(m0));
  t(`${sistema}: dar pelo Encontro grava a fonte`, [dar.ok, S.pvTempManual(sessaoDe(dar.mundo))], [true, 10]);
  const bate = O.operar(dar.mundo, { tipo: "dano", alvo: c.id, autor: MESTRE, entrada: { valor: 17 } }, ctx(dar.mundo));
  t(`${sistema}: dano pelo Encontro`, vitais(sessaoDe(bate.mundo)), [max - 7, 0]);
  const volta = O.desfazer(bate.mundo, { alvo: c.id, operacaoId: bate.operacao.id }, MESTRE, ctx(bate.mundo));
  t(`${sistema}: o Desfazer devolve a Vida e a temporária`, [volta.ok, vitais(sessaoDe(volta.mundo))], [true, [max, 10]]);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

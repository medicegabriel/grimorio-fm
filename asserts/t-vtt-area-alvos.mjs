/* Área em vários alvos e alvos pelo mapa do VTT (T-39, 2026-12-15, E-16, plano PLANO-VTT-GRIMORIO-v1.2, seção 2.9 e C-19),
   em src/systems/afty/encontros/vtt/automacao/area.js.

   O critério de aceite: o gabarito escolhe os alvos e alimenta a barra de grupo. Aqui: os quadrados do token por tamanho,
   os alvos de Esfera, Cone, Linha e Cilindro contra os gabaritos reais de T-15 (celulasDoGabarito), a pegada Grande,
   a altura do Cilindro que só avisa, Escondido, excluir, os tetos, a grade manual, o laço, a seleção da barra de grupo,
   os dois itens registrados no catálogo e o passo da C-19 nos três modos. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync } from "node:fs";

const V = new URL("../src/systems/afty/encontros/vtt/", import.meta.url).href;
const G = await import(V + "ferramentas/gabaritos.js");
const REG = await import(V + "automacao/registro.js");
const CAT = await import(V + "automacao/catalogo.js");
const A = await import(V + "automacao/area.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};

const GRADE = { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 };
const centro = (c, l, lado = 1) => ({ x: (c + lado / 2) * 100, y: (l + lado / 2) * 100, lado });
const tok = (id, c, l, extra = {}) => ({ id, ...centro(c, l, extra.lado ?? 1), ...extra });
const resumo = (gab, extra = {}) => {
  const r = G.celulasDoGabarito(gab, GRADE);
  return { tipo: gab.tipo, tamanhoM: gab.tamanhoM, alturaM: gab.alturaM ?? null, celulas: r.celulas, aviso: r.aviso, manual: r.manual, ...extra };
};
const idsDe = (r) => r.ids;

/* ---------------------------------------------------------------- 1. quadrados do token */

t("token Médio: um quadrado", A.quadradosDoToken(tok("a", 10, 10), GRADE), [{ c: 10, l: 10 }]);
t("token Grande: 2 por 2", A.quadradosDoToken(tok("g", 4, 6, { lado: 2 }), GRADE).map((q) => `${q.c},${q.l}`), ["4,6", "5,6", "4,7", "5,7"]);
t("token Enorme: 9 quadrados", A.quadradosDoToken(tok("e", 0, 0, { lado: 3 }), GRADE).length, 9);
t("token Colossal: 36 quadrados", A.quadradosDoToken(tok("k", 0, 0, { lado: 6 }), GRADE).length, 36);
t("grade deslocada", A.quadradosDoToken({ x: 175, y: 275, lado: 1 }, { celulaPx: 100, deslocX: 25, deslocY: 25 }), [{ c: 1, l: 2 }]);
t("sem grade ou sem posição: vazio", [A.quadradosDoToken(tok("a", 1, 1), null), A.quadradosDoToken({ id: "x" }, GRADE), A.quadradosDoToken(null, GRADE)], [[], [], []]);

/* ---------------------------------------------------------------- 2. esfera */

const esfera = resumo({ tipo: "esfera", origem: { c: 10, l: 10 }, tamanhoM: 3 }); // 21 quadrados, 5 de lado sem os cantos
const mapa = [
  tok("centro", 10, 10), tok("borda", 12, 10), tok("canto", 12, 12), tok("longe", 15, 10), tok("dentro", 9, 11),
  tok("grande", 11, 11, { lado: 2 }), tok("oculto", 11, 10, { escondido: true }), tok("caido", 10, 8, { abatido: true }),
];
const r1 = A.alvosDaArea({ area: esfera, tokens: mapa, grade: GRADE });
t("esfera 3 m: quem fica dentro, na ordem dos tokens", idsDe(r1), ["centro", "borda", "dentro", "grande", "oculto", "caido"]);
t("esfera: o canto do quadrado 5 por 5 fica de fora", r1.alvos.some((a) => a.id === "canto"), false);
t("esfera: o Grande pega 1 de 4 quadrados", r1.alvos.find((a) => a.id === "grande"), { id: "grande", quadrados: 3, de: 4, abatido: false, aviso: null });
t("esfera: abatido vem marcado e continua na lista", r1.alvos.find((a) => a.id === "caido").abatido, true);
t("esfera: forma do resultado", [r1.ok, r1.manual, r1.avisos], [true, false, []]);
t("esfera: vista do jogador não vê o Escondido", idsDe(A.alvosDaArea({ area: esfera, tokens: mapa, grade: GRADE, incluirEscondidos: false })).includes("oculto"), false);
t("esfera: excluir tira o conjurador", idsDe(A.alvosDaArea({ area: esfera, tokens: mapa, grade: GRADE, excluir: ["centro"] })).includes("centro"), false);
t("esfera: id repetido conta uma vez", idsDe(A.alvosDaArea({ area: esfera, tokens: [tok("a", 10, 10), tok("a", 10, 10)], grade: GRADE })), ["a"]);

/* ---------------------------------------------------------------- 3. cone e linha */

const cone = resumo({ tipo: "cone", origem: { c: 10, l: 10 }, ate: { x: 2000, y: 1050 }, tamanhoM: 9 });
const rc = A.alvosDaArea({ area: cone, tokens: [tok("frente", 14, 10), tok("lado", 14, 11), tok("atras", 8, 10), tok("fora", 14, 14), tok("aberto", 14, 9)], grade: GRADE });
t("cone 9 m para leste: frente e lado de dentro pegos, atrás e fora não", idsDe(rc), ["frente", "lado", "aberto"]);
const linha = resumo({ tipo: "linha", origem: { c: 10, l: 10 }, ate: { x: 2000, y: 1050 }, tamanhoM: 9 });
const rl = A.alvosDaArea({ area: linha, tokens: [tok("a", 13, 10), tok("b", 13, 11), tok("c", 17, 10)], grade: GRADE });
t("linha 9 m: só a fileira reta, até 6 quadrados", idsDe(rl), ["a"]);

/* ---------------------------------------------------------------- 4. cilindro: a altura só avisa */

const cil = resumo({ tipo: "cilindro", origem: { c: 10, l: 10 }, tamanhoM: 3, alturaM: 9 });
const rcl = A.alvosDaArea({ area: cil, tokens: [tok("chao", 11, 10, { elevacao: 0 }), tok("voa", 10, 11, { elevacao: 12 }), tok("sem", 9, 10)], grade: GRADE });
t("cilindro: o alvo no ar continua na lista, com o aviso", rcl.alvos.map((a) => [a.id, a.aviso]), [["chao", null], ["voa", "Acima do Cilindro"], ["sem", null]]);
t("cilindro: o aviso sobe ao passo, uma vez", rcl.avisos, ["Acima do Cilindro"]);
t("esfera ignora a elevação", A.alvosDaArea({ area: esfera, tokens: [tok("voa", 10, 11, { elevacao: 99 })], grade: GRADE }).avisos, []);

/* ---------------------------------------------------------------- 5. recusas e tetos */

const manual = G.celulasDoGabarito({ tipo: "esfera", origem: { c: 1, l: 1 }, tamanhoM: 3 }, { tipo: "hexColunas", celulaPx: 100 });
t("grade hexagonal: manual, sem alvos, com o aviso do gabarito", A.alvosDaArea({ area: { ...manual, tipo: "esfera" }, tokens: mapa, grade: GRADE }), { ok: false, manual: true, alvos: [], ids: [], avisos: ["Grade Sem Gabarito"] });
t("sem gabarito fixado", A.alvosDaArea({ area: null, tokens: mapa, grade: GRADE }).avisos, ["Sem Gabarito Fixado"]);
t("sem calibração da cena", A.alvosDaArea({ area: esfera, tokens: mapa, grade: { tipo: "quadrada" } }).avisos, ["Cena Sem Calibração"]);
t("sem tokens no piso", A.alvosDaArea({ area: esfera, tokens: [], grade: GRADE }).avisos, ["Sem Tokens no Piso"]);
t("ninguém na área", A.alvosDaArea({ area: esfera, tokens: [tok("longe", 30, 30)], grade: GRADE }), { ok: true, manual: false, alvos: [], ids: [], avisos: ["Sem Alvos na Área"] });
t("entrada torta não quebra", A.alvosDaArea({ area: esfera, tokens: [null, 3, { id: "__proto__", x: 1050, y: 1050 }, { id: "", x: 1050, y: 1050 }, { id: "z", x: "a", y: 1 }], grade: GRADE }).ids, []);
const muitos = Array.from({ length: 900 }, (_, i) => tok(`t${i}`, 10, 10));
t("teto de tokens e de alvos", A.alvosDaArea({ area: esfera, tokens: muitos, grade: GRADE }).ids.length, A.TETO_DE_ALVOS);

/* ---------------------------------------------------------------- 6. laço e barra de grupo */

const lacoR = A.alvosDoLaco({ laco: { tipo: "retangulo", de: { x: 1200, y: 1200 }, ate: { x: 900, y: 900 } }, tokens: mapa });
t("laço retangular: o centro dentro, em qualquer sentido do arrasto", lacoR.ids, ["centro", "dentro", "grande", "oculto"]);
const lacoL = A.alvosDoLaco({ laco: { tipo: "livre", pontos: [{ x: 900, y: 900 }, { x: 1300, y: 900 }, { x: 900, y: 1300 }] }, tokens: mapa, incluirEscondidos: false });
t("laço livre: triângulo, sem o Escondido", lacoL.ids, ["centro", "dentro"]);
t("laço com menos de 3 pontos recusa", A.alvosDoLaco({ laco: { tipo: "livre", pontos: [{ x: 1, y: 1 }] }, tokens: mapa }).ok, false);
t("laço vazio avisa", A.alvosDoLaco({ laco: { tipo: "retangulo", de: { x: 5000, y: 5000 }, ate: { x: 5100, y: 5100 } }, tokens: mapa }).avisos, ["Sem Alvos na Área"]);
t("barra de grupo: substitui", A.selecaoDaArea(["a", "b", "a"], { atual: ["z"] }), ["a", "b"]);
t("barra de grupo: soma sem repetir", A.selecaoDaArea(["a", "b"], { atual: ["z", "a"], somar: true }), ["z", "a", "b"]);
t("barra de grupo: lixo fora", A.selecaoDaArea([1, "", "__proto__", "ok"], {}), ["ok"]);

/* ---------------------------------------------------------------- 7. o registro e o passo da C-19 */

t("o carregador importa o arquivo", /^import "\.\/area\.js";/m.test(readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/itens.js", import.meta.url), "utf8")), true);
t("os dois itens estão registrados", [REG.itemRegistrado("areaEmVariosAlvos"), REG.itemRegistrado("alvosPeloMapa")], [true, true]);
t("os dois itens são de T-39 no catálogo", [CAT.ITEM_POR_CHAVE.areaEmVariosAlvos.tarefa, CAT.ITEM_POR_CHAVE.alvosPeloMapa.tarefa], ["T-39", "T-39"]);

const base = { combatenteId: "c1", usoId: "u1", motorDoAtacante: "afty", motorDoAlvo: "afty", area: esfera, tokens: mapa, grade: GRADE };
const sug = A.passoDaArea({ ...base, chaveVtt: null });
t("Sugerir: prévia com os ids na entrada e sem operações", [sug.modo, sug.acao, sug.passo.entrada.alvos, sug.passo.resultado.operacoes, sug.passo.origem], ["sugerir", "previa", ["centro", "borda", "dentro", "grande", "oculto", "caido"], [], "sugerido"]);
t("Sugerir: a lista detalhada acompanha", sug.alvos.length, 6);
const auto = A.passoDaArea({ ...base, chaveVtt: CAT.comModoDaMesa(null, "areaEmVariosAlvos", "automatico") });
t("Automático: aplica", [auto.modo, auto.acao, auto.passo.origem], ["automatico", "aplicar", "automatico"]);
const pausa = A.passoDaArea({ ...base, chaveVtt: CAT.comPausa(CAT.comModoDaMesa(null, "areaEmVariosAlvos", "automatico"), true) });
t("Pausa leva o Automático a Sugerir", [pausa.modo, pausa.camada], ["sugerir", "pausa"]);
const desl = A.passoDaArea({ ...base, chaveVtt: CAT.comModoDaMesa(null, "areaEmVariosAlvos", "desligado") });
t("Desligado: nada acontece sozinho", [desl.modo, desl.acao], ["desligado", "nada"]);
const exc = A.passoDaArea({ ...base, chaveVtt: CAT.comExcecao(CAT.comModoDaMesa(null, "areaEmVariosAlvos", "desligado"), "c1", "u1", "automatico") });
t("Exceção por Ação vence a mesa", [exc.modo, exc.camada], ["automatico", "excecao"]);
const man = A.passoDaArea({ ...base, area: { ...manual, tipo: "esfera" } });
t("gabarito manual: o item pede Manual com o aviso", [man.modo, man.manualPorque, man.aviso, man.passo.entrada.alvos], ["desligado", "semDado", "Grade Sem Gabarito", []]);
t("motor 252 nos dois lados também serve", A.passoDaArea({ ...base, motorDoAtacante: "252", motorDoAlvo: "252" }).modo, "sugerir");

const pm = REG.prepararPasso({ chave: "alvosPeloMapa", entrada: { alvos: ["centro", "borda"] }, contexto: { tokens: mapa } });
t("Alvos pelo Mapa: Automático por padrão, sem aviso", [pm.modo, pm.acao, pm.avisos], ["automatico", "aplicar", []]);
t("Alvos pelo Mapa: id que não está no mapa avisa", REG.prepararPasso({ chave: "alvosPeloMapa", entrada: { alvos: ["fantasma"] }, contexto: { tokens: mapa } }).avisos, ["Alvo Fora do Mapa"]);
t("passoDaArea só serve a chave do item", A.passoDaArea({ ...base, chave: "critico" }).passo.chave, "areaEmVariosAlvos");

/* ---------------------------------------------------------------- 8. higiene */

const texto = readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/area.js", import.meta.url), "utf8");
const TRAVESSAO = String.fromCharCode(0x2014);
t("sem travessão no módulo", texto.includes(TRAVESSAO), false);
t("imports do módulo: só o registro e a folha dos gabaritos", [...texto.matchAll(/^import[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]), ["./registro.js", "../ferramentas/gabaritos.js"]);
const avisos = Object.values(A.AVISOS_DA_AREA);
t("avisos em Title Case, sem ponto e vírgula", avisos.filter((x) => !x.split(" ").every((p, i) => (i > 0 && ["na", "da", "do", "de", "no"].includes(p)) || /^\p{Lu}/u.test(p)) || /[;.]/.test(x)), []);

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const b of bad) console.log(`  - ${b}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

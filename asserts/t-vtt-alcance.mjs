/* Alcance e linha de visão do VTT (T-38, 2026-12-20, E-16, plano PLANO-VTT-GRIMORIO-v1.2, seção 2.9, C-19, DR-09 e
   DR-12, Livro 2.5.2 p.298), em src/systems/afty/encontros/vtt/automacao/alcance.js.

   O critério de aceite: os avisos Fora de Alcance e Sem Linha de Visão nos casos certos. Aqui: o alcance de cada origem
   (linha da Ficha com o deriveAfty de verdade, Feitiço, Ação da 2.5.2), a distância entre pegadas nas três diagonais e
   com elevação, o que fica Manual, as paredes e portas, a paridade com a visão do mapa (vistosPor) e os três modos. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const armazem = new Map();
globalThis.localStorage = {
  getItem: (k) => (armazem.has(k) ? armazem.get(k) : null),
  setItem: (k, v) => armazem.set(k, String(v)),
  removeItem: (k) => armazem.delete(k),
  key: (i) => [...armazem.keys()][i] ?? null,
  get length() { return armazem.size; },
};

const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const V = new URL("../src/systems/afty/encontros/vtt/", import.meta.url).href;
const REG = await import(V + "automacao/registro.js");
const CAT = await import(V + "automacao/catalogo.js");
const A = await import(V + "automacao/alcance.js");
const VIS = await import(V + "visao-worker.js");
const { normalizarCena } = await import(V + "contrato-cena.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};

const FORA = "Fora de Alcance";
const CEGO = "Sem Linha de Visão";
t("os dois avisos", Object.values(A.AVISOS_DE_ALCANCE), [FORA, CEGO]);
t("os dois itens registrados", [REG.itemRegistrado("alcance"), REG.itemRegistrado("linhaDeVisao")], [true, true]);

/* ---------------------------------------------------------------- 1. o alcance de cada origem */

const par = (c, l = c) => ({ curto: c, longo: l });

const ficha = createBlankAfty();
const d = deriveAfty(ficha);
const basico = d.dano.entradas.find((e) => e.id === "basico");
t("deriveAfty: a linha do Ataque Básico traz o alcance", basico.alcance.curto > 0, true);
t("linha da Ficha", A.alcanceDaLinhaAfty(basico), par(basico.alcance.curto, basico.alcance.longo));
t("linha sem alcance", [A.alcanceDaLinhaAfty({ alcance: null }), A.alcanceDaLinhaAfty(null)], [null, null]);
t("linha de arma a distância", A.alcanceDaLinhaAfty({ alcance: { curto: 12, longo: 24 } }), par(12, 24));
t("Toque é o desarmado da linha", A.alcanceDeToque({ derivado: d, espaco: { alcanceCorpoM: 99 } }), A.alcanceDaLinhaAfty(basico));
t("Toque sem linha é o do espaço", A.alcanceDeToque({ espaco: { alcanceCorpoM: 3 } }), par(3));
t("Toque sem nada: desconhecido, nunca zero", A.alcanceDeToque({ espaco: { alcanceCorpoM: null } }), null);
t("Feitiço: metros", A.alcanceDoFeiticoAfty({ alcance: 18 }), par(18));
t("Feitiço: 0 é Toque", A.alcanceDoFeiticoAfty({ alcance: 0 }, { derivado: d }), A.alcanceDaLinhaAfty(basico));
t("Feitiço sem número", [A.alcanceDoFeiticoAfty({}), A.alcanceDoFeiticoAfty(null)], [null, null]);
const acao = (range, rangeType = "distancia") => A.alcanceDaAcao252({ range, rangeType }, { alcanceCorpoM: 1.5 });
t("252: 12 Metros", acao("12 Metros"), par(12));
t("252: 1.5m e 4,5 Metros", [acao("1.5m"), acao("4,5 Metros")], [par(1.5), par(4.5)]);
t("252: Corpo-a-Corpo e Toque", [acao("Corpo-a-Corpo", "cac"), acao("Toque")], [par(1.5), par(1.5)]);
t("252: cac sem texto", acao("-", "cac"), par(1.5));
t("252: Pessoal", acao("Pessoal"), { pessoal: true });
t("252: traço, Visão e vazio ficam desconhecidos", [acao("-"), acao("Visão"), acao("")], [null, null, null]);
t("linha corpo a corpo para o movimento", A.alcanceCorpoDaLinha(d), basico.alcance.curto);
t("linha a distância não serve de corpo a corpo", A.alcanceCorpoDaLinha({ dano: { entradas: [{ id: "x", categoria: "distancia", alcance: par(12) }] } }, "x"), null);
t("linha que não existe", A.alcanceCorpoDaLinha(d, "nada"), null);

/* ---------------------------------------------------------------- 2. a distância */

// Célula de 100 px e 1,5 m.
const GRADE = { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 };
const tok = (id, c, l, extra = {}) => ({ id, x: (c + (extra.lado ?? 1) / 2) * 100, y: (l + (extra.lado ?? 1) / 2) * 100, lado: 1, elevacao: 0, ...extra });
const dist = (a, b, diagonal, grade = GRADE) => {
  const r = A.distanciaEntreTokens({ atacante: a, alvo: b, grade, diagonal });
  return r.faltaDado ? r.faltaDado : Math.round(r.distanciaM * 100) / 100;
};
const eu = tok("eu", 0, 0);
t("adjacente", dist(eu, tok("a", 1, 0)), 1.5);
t("diagonal adjacente nas três", ["chebyshev", "alternada", "euclidiana"].map((m) => dist(eu, tok("a", 1, 1), m)), [1.5, 1.5, 2.12]);
t("4 na diagonal nas três", ["chebyshev", "alternada", "euclidiana"].map((m) => dist(eu, tok("a", 4, 4), m)), [6, 9, 8.49]);
t("sem modo vale Chebyshev", dist(eu, tok("a", 4, 4)), 6);
t("Grande adjacente mede pela borda", dist(eu, tok("g", 1, 0, { lado: 2 })), 1.5);
t("Grande como atacante", dist(tok("g", 0, 0, { lado: 2 }), tok("a", 3, 1)), 3);
t("o próprio token", dist(eu, eu), 0);
t("DR-09: 6 m no plano e 6 m de altura", dist(eu, tok("v", 4, 0, { elevacao: 6 })), 8.49);
t("grade livre em linha reta", dist(eu, tok("a", 4, 4), "chebyshev", { ...GRADE, tipo: "livre" }), 8.49);
t("sem calibração avisa a grade", dist(eu, tok("a", 1, 0), "chebyshev", { tipo: "quadrada" }), "Cena Sem Calibração");
t("hexagonal é Manual", dist(eu, tok("a", 1, 0), "chebyshev", { ...GRADE, tipo: "hexColunas" }), true);
t("token sem posição é Manual", dist(eu, { id: "x" }), true);

/* ---------------------------------------------------------------- 3. o item Alcance */

const cena = ({ paredes = [], portas = [], grade = GRADE } = {}) => normalizarCena({
  id: "c1", nome: "Teste", largura: 2000, altura: 2000, grade, ambiente: { luz: "plena" },
  pisos: [{ id: "p1", nome: "Térreo", ordem: 0, paredes, portas }],
});
const CENA = cena();
const passo = (fn, { alcance = null, tokens, alvo = "a", diagonal, c = CENA, chaveVtt = null, usoId = "u1", motor = "afty", extra = {} } = {}) => fn({
  chaveVtt, usoId, motorDoAtacante: motor, motorDoAlvo: "252",
  contexto: { cena: c, tokens, atacante: { id: "eu" }, alvo: { id: alvo }, alcance, diagonal, ...extra },
});
const al = (alvoTok, alcance, opcoes = {}) => passo(A.passoDoAlcance, { tokens: [eu, alvoTok], alcance, ...opcoes });

t("dentro: sem aviso", al(tok("a", 3, 0), par(6)).avisos, []);
t("exatamente no limite: dentro", al(tok("a", 4, 0), par(6)).avisos, []);
t("um quadrado além: Fora de Alcance", al(tok("a", 5, 0), par(6)).avisos, [FORA]);
t("a mesma posição muda com a diagonal da mesa", ["chebyshev", "alternada", "euclidiana"].map((m) => al(tok("a", 4, 4), par(8.5), { diagonal: m }).avisos), [[], [FORA], []]);
t("DR-09 com alcance de 9 m alcança", al(tok("a", 4, 0, { elevacao: 6 }), par(9)).avisos, []);
t("entre o alcance normal e o máximo não avisa", al(tok("a", 10, 0), par(12, 24)).avisos, []);
t("além do máximo avisa", al(tok("a", 17, 0), par(12, 24)).avisos, [FORA]);
t("o passo traz a distância", al(tok("a", 2, 0), par(6)).distanciaM, 3);
t("Pessoal em outro: Fora de Alcance", al(tok("a", 1, 0), { pessoal: true }).avisos, [FORA]);
t("Pessoal em si", passo(A.passoDoAlcance, { tokens: [eu], alvo: "eu", alcance: { pessoal: true } }).avisos, []);

const manual = (p) => [p.modo, p.manualPorque, p.aviso, p.avisos];
t("alcance desconhecido é Manual", manual(al(tok("a", 9, 0), null)), ["desligado", "semDado", null, []]);
t("alvo fora do mapa é Manual", manual(al(tok("b", 9, 0), par(6))), ["desligado", "semDado", null, []]);
t("alvo em outro piso é Manual", manual(al(tok("a", 9, 0, { piso: "p2" }), par(6))), ["desligado", "semDado", null, []]);
t("alvo em outra cena é Manual", manual(al(tok("a", 9, 0, { cenaId: "c2" }), par(6))), ["desligado", "semDado", null, []]);
t("sem calibração avisa", al(tok("a", 9, 0), par(6), { c: { ...CENA, grade: { tipo: "quadrada" } } }).aviso, "Cena Sem Calibração");
t("atacante sem motor é Manual", al(tok("a", 9, 0), par(6), { motor: null }).manualPorque, "motorDesconhecido");

/* ---------------------------------------------------------------- 4. linha de visão */

// Atacante em (50, 50), alvo na coluna 5 (500 a 600 px).
const parede = (id, x, y0 = -0, y1 = 2000, tipo = "parede") => ({ id, a: [x, y0], b: [x, y1], tipo });
const porta = (estado, secreta = false) => ({ id: "d", a: [300, 0], b: [300, 2000], estado, secreta });
const alvo = tok("a", 5, 0);
const ve = (op, alvoTok = alvo, atac = eu) => A.temLinhaDeVisao({ cena: cena(op), atacante: atac, alvo: alvoTok }).ve;
t("sem parede vê", ve({}), true);
t("parede no meio não vê", ve({ paredes: [parede("p", 300)] }), false);
t("porta fechada, aberta e trancada", ["fechada", "aberta", "trancada"].map((e) => ve({ portas: [porta(e)] })), [false, true, false]);
t("porta secreta é parede, aberta ou não", ve({ portas: [porta("aberta", true)] }), false);
t("janela e invisível deixam ver", [ve({ paredes: [parede("j", 300, 0, 2000, "janela")] }), ve({ paredes: [parede("i", 300, 0, 2000, "invisivel")] })], [true, true]);
t("um Terreno passa", ve({ paredes: [parede("t1", 300, 0, 2000, "terreno")] }), true);
t("dois Terrenos bloqueiam", ve({ paredes: [parede("t1", 250, 0, 2000, "terreno"), parede("t2", 350, 0, 2000, "terreno")] }), false);
t("parede rente ao alvo, na linha da grade: não vê", ve({ paredes: [parede("p", 500)] }), false);
t("parede atrás do alvo não atrapalha", ve({ paredes: [parede("p", 600)] }), true);
t("uma ponta do alvo já basta", ve({ paredes: [parede("p", 300, 90, 2000)] }, tok("a", 5, 1)), true);
t("Grande aparecendo por cima do muro", ve({ paredes: [parede("p", 300, 120, 2000)] }, tok("g", 5, 1, { lado: 2 })), true);
t("atacante e alvo além da borda da cena", ve({ paredes: [parede("p", 300)] }, tok("a", 25, 0), tok("eu", 22, 0)), true);
t("o próprio token se vê", ve({ paredes: [parede("p", 50)] }, eu), true);
const cache = VIS.criarCacheDeIndices();
t("com o cache dá o mesmo, antes e depois de abrir a porta", ["fechada", "aberta", "fechada"].map((e) => A.temLinhaDeVisao({ cena: cena({ portas: [porta(e)] }), atacante: eu, alvo, cache }).ve), [false, true, false]);

// Paridade com a visão do mapa (Revelar ao Ser Visto): o mesmo veredito, alvo a alvo.
const salas = cena({ paredes: [parede("p1", 300, 200, 900), { id: "p2", a: [300, 900], b: [1200, 900], tipo: "parede" }, parede("p3", 700, 0, 400)] });
const olho = tok("eu", 1, 5);
const grupo = [];
for (let c = 0; c < 14; c += 2) for (let l = 0; l < 14; l += 2) grupo.push(tok(`k${c}_${l}`, c, l));
const vistos = new Set(VIS.vistosPor({ cena: salas, observadores: [{ id: "eu", x: olho.x, y: olho.y }] }, grupo).map((v) => v.combatenteId));
const meus = new Set(grupo.filter((a) => A.temLinhaDeVisao({ cena: salas, atacante: olho, alvo: a }).ve).map((a) => a.id));
t("paridade: há vistos e não vistos", [vistos.size > 5, vistos.size < grupo.length], [true, true]);
t("paridade: ninguém diverge da visão do mapa", grupo.map((a) => a.id).filter((id) => vistos.has(id) !== meus.has(id)), []);

// A borda sobre a parede não revela o token em nenhum dos dois testes.
const rente = cena({ paredes: [parede("p", 500)] });
t("a visão do mapa também recusa o alvo rente", VIS.vistosPor({ cena: rente, observadores: [{ id: "eu", x: eu.x, y: eu.y }] }, [alvo]).length, 0);

const murada = cena({ paredes: [parede("p", 300)] });
const lv = (c, extra = {}) => passo(A.passoDaLinhaDeVisao, { tokens: [eu, alvo], c, ...extra });
t("item: Sem Linha de Visão", lv(murada).avisos, [CEGO]);
t("item: com visão não avisa", lv(CENA).avisos, []);
t("item: não depende do motor", lv(murada, { motor: null }).avisos, [CEGO]);
t("item: alvo fora do mapa é Manual", manual(lv(murada, { alvo: "z" })), ["desligado", "semDado", null, []]);
t("item: fora de alcance não é sem visão", [al(tok("a", 9, 0), par(6)).avisos, passo(A.passoDaLinhaDeVisao, { tokens: [eu, tok("a", 9, 0)] }).avisos], [[FORA], []]);

// Área: o alcance e a visão valem para a origem do gabarito, não para quem está dentro.
const noPonto = (c, l, extra = {}) => ({ ponto: { x: (c + 0.5) * 100, y: (l + 0.5) * 100 }, ...extra });
const dentroDaArea = tok("a", 14, 0); // 21 m do atacante
const area = (fn, c, l, alcance, cenaDaArea = CENA) => passo(fn, { tokens: [eu, dentroDaArea], c: cenaDaArea, alcance, extra: noPonto(c, l) });
t("área: origem no alcance não avisa o alvo distante", area(A.passoDoAlcance, 11, 0, par(18)).avisos, []);
t("área: origem além do alcance avisa", area(A.passoDoAlcance, 13, 0, par(18)).avisos, [FORA]);
t("área: origem atrás da parede", area(A.passoDaLinhaDeVisao, 5, 0, null, murada).avisos, [CEGO]);
t("área: origem antes da parede, alvo atrás dela", area(A.passoDaLinhaDeVisao, 1, 0, null, murada).avisos, []);
t("área Pessoal: no próprio espaço, e fora dele", [area(A.passoDoAlcance, 0, 0, { pessoal: true }).avisos, area(A.passoDoAlcance, 2, 0, { pessoal: true }).avisos], [[], [FORA]]);

/* ---------------------------------------------------------------- 4b. desvantagem por distância (Livro p.306) */

const DV = (args) => A.desvantagemPorDistancia(args);
const [NORMAL, CAC] = [A.MOTIVOS_DE_DESVANTAGEM.ALEM_DO_NORMAL, A.MOTIVOS_DE_DESVANTAGEM.ALVO_CORPO_A_CORPO];
const arco = par(18, 36);
t("dentro do alcance normal: sem desvantagem", DV({ alcance: arco, distanciaM: 18, categoria: "distancia", alcanceCorpoM: 1.5 }), { desvantagem: false, motivos: [] });
t("além do normal até o máximo: desvantagem", DV({ alcance: arco, distanciaM: 19.5, categoria: "distancia", alcanceCorpoM: 1.5 }), { desvantagem: true, motivos: [NORMAL] });
t("no máximo ainda é desvantagem", DV({ alcance: arco, distanciaM: 36, categoria: "distancia" }).motivos, [NORMAL]);
t("além do máximo não é desvantagem (é Fora de Alcance)", DV({ alcance: arco, distanciaM: 37.5, categoria: "distancia" }), { desvantagem: false, motivos: [] });
t("alvo no alcance corpo a corpo do atacante: desvantagem", DV({ alcance: arco, distanciaM: 1.5, categoria: "distancia", alcanceCorpoM: 1.5 }), { desvantagem: true, motivos: [CAC] });
t("arremesso também", DV({ alcance: par(6, 18), distanciaM: 1.5, categoria: "arremesso", alcanceCorpoM: 1.5 }).motivos, [CAC]);
t("alcance corpo a corpo maior (Haste) pega o alvo a 3 m", DV({ alcance: arco, distanciaM: 3, categoria: "distancia", alcanceCorpoM: 3 }).motivos, [CAC]);
t("os dois motivos dão uma desvantagem só", DV({ alcance: par(1.5, 9), distanciaM: 3, categoria: "distancia", alcanceCorpoM: 3 }), { desvantagem: true, motivos: [NORMAL, CAC] });
t("corpo a corpo nunca", DV({ alcance: par(1.5), distanciaM: 1.5, categoria: "corpo", alcanceCorpoM: 1.5 }), { desvantagem: false, motivos: [] });
t("categoria desconhecida nunca", DV({ alcance: arco, distanciaM: 30, categoria: null }), { desvantagem: false, motivos: [] });
t("sem a distância: indefinido", DV({ alcance: arco, distanciaM: null, categoria: "distancia" }), { desvantagem: null, motivos: [] });
t("sem o alcance corpo a corpo do atacante: só o motivo da faixa", DV({ alcance: arco, distanciaM: 1.5, categoria: "distancia", alcanceCorpoM: null }), { desvantagem: false, motivos: [] });

/* ---------------------------------------------------------------- 5. os modos (C-19) */

const longe = tok("a", 9, 0);
const sug = al(longe, par(6));
t("padrão é Sugerir, com prévia e sem operação", [sug.modo, sug.acao, sug.passo.resultado.operacoes, sug.passo.entrada.alvos, sug.passo.entrada.usoId], ["sugerir", "previa", [], ["a"], "u1"]);
const auto = CAT.comModoDaMesa(null, "alcance", "automatico");
t("Automático aplica sem operação", [al(longe, par(6), { chaveVtt: auto }).acao, al(longe, par(6), { chaveVtt: auto }).avisos, al(longe, par(6), { chaveVtt: auto }).passo.resultado.operacoes], ["aplicar", [FORA], []]);
const off = al(longe, par(6), { chaveVtt: CAT.comModoDaMesa(null, "alcance", "desligado") });
t("Desligado não avisa", [off.modo, off.acao, off.avisos], ["desligado", "nada", []]);
t("pausa rebaixa Automático", al(longe, par(6), { chaveVtt: { ...auto, automacao: { ...auto.automacao, pausada: true } } }).modo, "sugerir");
const excecao = { automacao: { excecoes: { eu: { u1: "desligado" } } } };
t("exceção por ação vale só no uso dela", [al(longe, par(6), { chaveVtt: excecao }).modo, al(longe, par(6), { chaveVtt: excecao, usoId: "u2" }).modo], ["desligado", "sugerir"]);

if (bad.length) { console.log(`FALHAS (${bad.length}):\n  - ${bad.join("\n  - ")}`); process.exitCode = 1; }
else console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

/* Cobertura, camuflagem e flanco do VTT (T-41, 2026-12-20, E-16, plano PLANO-VTT-GRIMORIO-v1.2, seção 2.9, C-19, DR-06,
   DR-07, DR-11 e DR-17, Livro 2.5.2 p.294 e p.295), em src/systems/afty/encontros/vtt/automacao/cobertura.js.

   O critério de aceite: os casos das p.294 e 295. Aqui: Meia, 3/4 e Total pela geometria, só do lado oposto, sem acumular,
   a criatura no caminho, a luz e os sentidos (DR-11), o Terreno, o d10 de ponta a ponta pelo ataque, o Flanco (lados
   opostos, adjacentes, Grande), a área com Total em Manual (DR-17), os três modos e os casos Manual. */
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

await import("../src/systems/afty/afty-derive.js");
const V = new URL("../src/systems/afty/encontros/vtt/", import.meta.url).href;
const FICHA = new URL("../src/systems/afty/ficha/", import.meta.url).href;
const REG = await import(V + "automacao/itens.js");
const CAT = await import(V + "automacao/catalogo.js");
const C = await import(V + "automacao/cobertura.js");
const AL = await import(V + "automacao/alcance.js");
const { normalizarCena } = await import(V + "contrato-cena.js");
const { COBERTURA, PERCENTUAL_DE_CAMUFLAGEM, FLANCO, resolveAtaque } = await import(FICHA + "ficha-ataque.js");
const { criarCacheDeIndices } = await import(V + "visao-worker.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};
const TRAVESSAO = String.fromCharCode(0x2014);

/* ---------------------------------------------------------------- 1. registro, imports e números */

const fonte = readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/cobertura.js", import.meta.url), "utf8");
const importsDe = (texto) => [...texto.matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);
t("cobertura.js: sem tela, sem tokens.js e sem o motor", importsDe(fonte).filter((i) => /telas\/(?!geometria)|\.jsx|tokens|motores|redutor|modelo/.test(i)), []);
t("cobertura.js: nenhum travessão", fonte.includes(TRAVESSAO), false);
t("cobertura.js: nenhum +2, +4, 20 ou 50 por cento escrito", /[+]\s?[24]\b|\b(20|50)\s?%/.test(fonte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), false);
const carregador = readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/itens.js", import.meta.url), "utf8");
t("o carregador importa o item", /^import "\.\/cobertura\.js";/m.test(carregador), true);
t("o item está registrado e é de T-41", [REG.itemRegistrado("cobertura"), CAT.ITEM_POR_CHAVE.cobertura.tarefa, CAT.ITEM_POR_CHAVE.cobertura.padrao], [true, "T-41", "sugerir"]);
t("os níveis do módulo são as chaves de COBERTURA (mais o Total)", C.NIVEIS_DE_COBERTURA.filter(Boolean), [...Object.keys(COBERTURA), "total"]);
t("os níveis de camuflagem são as chaves de PERCENTUAL_DE_CAMUFLAGEM", C.NIVEIS_DE_CAMUFLAGEM.filter(Boolean), Object.keys(PERCENTUAL_DE_CAMUFLAGEM));
t("as linhas por nível cobrem as chaves da cobertura", Object.keys(C.LINHAS_PARA_NIVEL), [...Object.keys(COBERTURA), "total"]);
t("os avisos em Title Case, sem ponto e vírgula e até 80 letras", Object.values(C.AVISOS_DE_COBERTURA).filter((a) => a.length > 80 || a.includes(";") || a.includes(TRAVESSAO)), []);
t("a tabela por tipo cobre os seis tipos de parede", Object.keys(C.COBERTURA_POR_TIPO).sort(), ["invisivel", "janela", "objeto", "objetoAlto", "parede", "terreno"]);

/* ---------------------------------------------------------------- 2. a cena */

// Célula de 100 px e 1,5 m: 66,67 px por metro.
const GRADE = { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 };
const cena = ({ paredes = [], portas = [], luzes = [], regioes = [], luz = "plena", grade = GRADE } = {}) => normalizarCena({
  id: "c1", nome: "Teste", largura: 2000, altura: 2000, grade, ambiente: { luz },
  pisos: [{ id: "p1", nome: "Térreo", ordem: 0, paredes, portas, luzes, regioes }],
});
const tok = (id, c, l, extra = {}) => ({
  id, x: (c + (extra.lado ?? 1) / 2) * 100, y: (l + (extra.lado ?? 1) / 2) * 100, lado: 1, elevacao: 0, ladoDaMesa: "jogador", ...extra,
});
const parede = (id, a, b, tipo = "parede") => ({ id, a, b, tipo });
const vertical = (id, x, y0, y1, tipo = "parede") => parede(id, [x, y0], [x, y1], tipo);
const luzEm = (id, x, y, claro, penumbra, extra = {}) => ({ id, x, y, raioClaroM: claro, raioPenumbraM: penumbra, ligada: true, intensidade: 1, ...extra });

// O atacante na coluna 0 e o alvo na coluna 5, na linha 5 (a pegada do alvo é de 500 a 600 em x e em y).
const eu = tok("eu", 0, 5);
const eu00 = tok("eu", 0, 0);
const alvo = tok("a", 5, 5, { ladoDaMesa: "inimigo" });
const ctx = (c, tokens, extra = {}) => ({ cena: c, tokens, atacante: { id: "eu" }, alvo: { id: "a" }, ...extra });
const posicao = (c, tokens, extra) => {
  const r = C.sugerirPosicao(ctx(c, tokens, extra));
  return r.faltaDado ? { faltaDado: r.faltaDado } : { ...r.posicao, avisos: r.avisos };
};
const cob = (opcoes, tokens = [eu, alvo], extra) => posicao(cena(opcoes), tokens, extra).cobertura;

/* ---------------------------------------------------------------- 3. cobertura (p.294) */

t("sem nada no caminho: sem cobertura, sem camuflagem, sem flanco", posicao(cena(), [eu, alvo]), {
  cobertura: null, camuflagem: null, flanqueado: false, ajusteDefesa: 0, bonusDefesa: 0, bonusReflexos: 0, fontesFalha: {}, chanceFalha: 0, d10Falha: 0, penalidadeFlanco: 0,
  motivos: { cobertura: null, camuflagem: null }, avisos: [],
});
t("muro curto que cobre metade do corpo: Meia", cob({ paredes: [vertical("w", 400, 0, 550)] }), "meia");
t("um canto só de quatro não chega à metade: nada", cob({ paredes: [vertical("w", 400, 0, 520)] }), null);
t("parede robusta que cobre três quartos: 3/4", cob({ paredes: [parede("w", [340, 440], [480, 450])] }, [eu00, alvo]), "tres_quartos");
t("parede que cobre tudo: Total", cob({ paredes: [vertical("w", 400, 0, 2000)] }), "total");
t("Objeto (mesa, caixote) cobre no máximo Meia, mesmo cobrindo tudo", cob({ paredes: [vertical("w", 400, 300, 800, "objeto")] }), "meia");
t("Objeto Alto cobre por inteiro", cob({ paredes: [vertical("w", 400, 0, 2000, "objetoAlto")] }), "total");
t("Janela, Invisível e Terreno não dão cobertura", ["janela", "invisivel", "terreno"].map((tp) => cob({ paredes: [vertical("w", 400, 0, 2000, tp)] })), [null, null, null]);
const porta = (estado, secreta = false) => ({ id: "d", a: [400, 0], b: [400, 2000], estado, secreta });
t("porta fechada e trancada cobrem, aberta não", ["fechada", "trancada", "aberta"].map((e) => cob({ portas: [porta(e)] })), ["total", "total", null]);
t("porta secreta é parede, aberta ou não", cob({ portas: [porta("aberta", true)] }), "total");
t("parede com a visão liberada pelo Mestre não cobre, como a Janela", cob({ paredes: [{ ...vertical("w", 400, 0, 2000), bloqueia: { visao: "nao" } }] }), null);
t("Objeto com o movimento liberado não cobre", cob({ paredes: [{ ...vertical("w", 400, 0, 2000, "objeto"), bloqueia: { movimento: false } }] }), null);

// Só do lado oposto: o atacante do mesmo lado do muro não o vê como cobertura.
const muroDoAlvo = { paredes: [vertical("w", 400, 0, 2000)] };
t("do lado oposto da parede: Total", cob(muroDoAlvo), "total");
t("do mesmo lado da parede: nada", cob(muroDoAlvo, [tok("eu", 4, 5, { x: 450 }), alvo]), null);
t("o atacante encostado na parede às costas dele não a usa", cob({ paredes: [vertical("w", 0, 0, 2000)] }), null);
t("parede rente à pegada do alvo, na linha da grade, não cobre quem vem de fora", cob({ paredes: [vertical("w", 600, 0, 2000)] }), null);
t("parede atrás do alvo não cobre", cob({ paredes: [vertical("w", 700, 0, 2000)] }), null);

// Decisão do autor (2026-12-21): só o obstáculo mais perto do alvo que do atacante cobre.
t("parede colada no atacante não cobre o alvo, mesmo cortando a visão", [
  cob({ paredes: [vertical("w", 150, 0, 2000)] }), AL.temLinhaDeVisao({ cena: cena({ paredes: [vertical("w", 150, 0, 2000)] }), atacante: eu, alvo }).ve,
], [null, false]);
t("parede no meio do caminho (empate) não cobre", cob({ paredes: [vertical("w", 300, 0, 2000)] }), null);
t("parede curta perto do atacante não dá Meia", cob({ paredes: [vertical("w", 150, 0, 550)] }), null);
t("a mesma parede curta perto do alvo dá Meia", cob({ paredes: [vertical("w", 450, 0, 550)] }), "meia");
t("criatura mais perto do atacante não cobre", cob({}, [eu, alvo, tok("m", 1, 5)]), null);
t("criatura no meio exato do caminho não cobre", cob({}, [eu, alvo, tok("m", 2, 5, { x: 300 })]), null);
t("maisPertoDoAlvo mede até as pegadas", [C.maisPertoDoAlvo([450, 550], eu, alvo, 100), C.maisPertoDoAlvo([150, 550], eu, alvo, 100), C.maisPertoDoAlvo([300, 550], eu, alvo, 100)], [true, false, false]);

// Não acumula: Meia e 3/4 juntas dão só 3/4, e o Total vale mais que tudo.
t("Meia e 3/4 juntas: vale a maior", cob({ paredes: [parede("w", [340, 440], [480, 450]), vertical("o", 450, 300, 800, "objeto")] }, [eu00, alvo]), "tres_quartos");
t("duas Meias juntas: continua Meia", cob({ paredes: [vertical("w", 400, 0, 550), vertical("o", 450, 300, 800, "objeto")] }), "meia");

// Criatura no caminho dá Meia, como o Livro diz.
const meio = tok("m", 3, 5);
t("criatura no caminho: Meia", cob({}, [eu, alvo, meio]), "meia");
t("a criatura que cobre só um canto não conta", cob({}, [eu, alvo, tok("m", 3, 4, { y: 440 })]), null);
t("criatura abatida não cobre", cob({}, [eu, alvo, { ...meio, abatido: true }]), null);
t("criatura voando alto demais não cobre", cob({}, [eu, alvo, { ...meio, elevacao: 9 }]), null);
t("criatura na altura da linha cobre", cob({}, [eu, alvo, { ...meio, elevacao: 0.5 }]), "meia");
t("criatura nunca dá mais que Meia, nem em fila", cob({}, [eu, alvo, meio, tok("n", 2, 5), tok("o", 4, 5)]), "meia");
t("marcador no caminho não cobre", cob({}, [eu, alvo, { ...meio, marcador: true }]), null);
t("criatura e parede de 3/4: vale a parede", cob({ paredes: [parede("w", [340, 440], [480, 450])] }, [eu00, alvo, tok("m", 3, 3)]), "tres_quartos");
t("o motivo diz se foi a criatura", [posicao(cena(), [eu, alvo, meio]).motivos.cobertura, posicao(cena(muroDoAlvo), [eu, alvo]).motivos.cobertura], ["criatura", "obstaculo"]);

// O bônus é o do CL1: a conta sai de resolveAtaque e dos números de ficha-ataque.js.
t("bônus de Meia e de 3/4 são os do CL1, na Defesa e em Reflexos", ["meia", "tres_quartos"].map((n) => {
  const p = posicao(cena(n === "meia" ? { paredes: [vertical("w", 400, 0, 550)] } : { paredes: [parede("w", [340, 440], [480, 450])] }), [n === "meia" ? eu : eu00, alvo]);
  return [p.cobertura, p.bonusDefesa, p.bonusReflexos];
}), [["meia", COBERTURA.meia, COBERTURA.meia], ["tres_quartos", COBERTURA.tres_quartos, COBERTURA.tres_quartos]]);
t("Cobertura Total não traz bônus (impede o ataque)", [posicao(cena(muroDoAlvo), [eu, alvo]).bonusDefesa, posicao(cena(muroDoAlvo), [eu, alvo]).avisos], [0, ["Cobertura Total"]]);

/* O Total concorda com a Linha de Visão de alcance.js, ponto a ponto, num sorteio de paredes. */
{
  let s = 7;
  const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const erros = [];
  let total = 0;
  for (let i = 0; i < 300; i++) {
    const ps = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, k) => parede(`w${k}`, [Math.round(r() * 1000), Math.round(r() * 1000)], [Math.round(r() * 1000), Math.round(r() * 1000)]))
      .filter((p) => p.a[0] !== p.b[0] || p.a[1] !== p.b[1]);
    const c = cena({ paredes: ps });
    const a = tok("eu", Math.floor(r() * 10), Math.floor(r() * 10));
    const b = tok("a", Math.floor(r() * 10), Math.floor(r() * 10), { ladoDaMesa: "inimigo" });
    if (a.x === b.x && a.y === b.y) continue;
    const ve = AL.temLinhaDeVisao({ cena: c, atacante: a, alvo: b }).ve;
    const nivel = posicao(c, [a, b]).cobertura;
    if (nivel === "total") total++;
    if (nivel === "total" && ve !== false) erros.push([i, nivel, ve]);
  }
  t("quem vê parte do alvo nunca está sob Total, em 300 cenas sorteadas", erros.slice(0, 3), []);
  t("o sorteio pegou Totais e não só vazios", total > 10, true);
}

/* ---------------------------------------------------------------- 4. camuflagem (p.294, p.295, p.296) */

const cam = (opcoes, tokens = [eu, alvo], extra) => posicao(cena(opcoes), tokens, extra).camuflagem;
t("luz plena: sem camuflagem", cam({}), null);
t("ambiente Penumbra é Escuridão Leve: Camuflagem Leve", cam({ luz: "penumbra" }), "leve");
t("ambiente Escuridão é Total: Camuflagem Total", cam({ luz: "escuridao" }), "total");
const tocha = luzEm("l", 350, 550, 1.5, 4.5);
t("na luz da tocha, no raio claro: sem camuflagem", cam({ luz: "escuridao", luzes: [luzEm("l", 450, 550, 1.5, 4.5)] }), null);
t("na penumbra da tocha: Camuflagem Leve", cam({ luz: "escuridao", luzes: [tocha] }), "leve");
t("fora da luz da tocha: Camuflagem Total", cam({ luz: "escuridao", luzes: [luzEm("l", 50, 50, 0.5, 1)] }), "total");
t("luz apagada não conta", cam({ luz: "escuridao", luzes: [{ ...luzEm("l", 450, 550, 1.5, 4.5), ligada: false }] }), "total");
t("região Escuridão (C-05) sobre o alvo é Total mesmo em luz plena", cam({
  regioes: [{ id: "r", forma: { tipo: "retangulo", pontos: [[450, 450], [650, 650]] }, comportamento: "escuridao" }],
}), "total");
const comSentidos = (sentidosM) => ctx(cena({ luz: "escuridao" }), [eu, alvo], { atacante: { id: "eu", espaco: { sentidosM } } });
const camDe = (c) => C.sugerirPosicao(c).posicao.camuflagem;
t("Visão no Escuro desce um nível dentro do alcance (7,5 m de distância)", [camDe(comSentidos({ visaoNoEscuro: 9 })), camDe(comSentidos({ visaoNoEscuro: 6 }))], ["leve", "total"]);
t("Visão no Escuro em Escuridão Leve some com a camuflagem", camDe(ctx(cena({ luz: "penumbra" }), [eu, alvo], { atacante: { id: "eu", espaco: { sentidosM: { visaoNoEscuro: 9 } } } })), null);
t("Percepção às Cegas no alcance percebe tudo", [camDe(comSentidos({ percepcaoAsCegas: 9 })), camDe(comSentidos({ percepcaoAsCegas: 6 }))], [null, "total"]);
t("sentido nulo ou zero não estende (DR-15)", camDe(comSentidos({ visaoNoEscuro: null, percepcaoAsCegas: 0 })), "total");
t("a parede entre os dois também corta a Visão no Escuro", camDe(ctx(cena({ luz: "escuridao", paredes: [vertical("w", 300, 0, 2000, "janela")] }), [eu, alvo], { atacante: { id: "eu", espaco: { sentidosM: { visaoNoEscuro: 9 } } } })), "leve");

// Terreno (mata alta, folhagem) no espaço entre os dois.
t("um Terreno entre os dois: Camuflagem Leve", cam({ paredes: [vertical("t1", 300, 0, 2000, "terreno")] }), "leve");
t("dois Terrenos: Camuflagem Total, e é camuflagem, não cobertura", [
  cam({ paredes: [vertical("t1", 250, 0, 2000, "terreno"), vertical("t2", 350, 0, 2000, "terreno")] }),
  cob({ paredes: [vertical("t1", 250, 0, 2000, "terreno"), vertical("t2", 350, 0, 2000, "terreno")] }),
], ["total", null]);
t("Terreno fora do caminho não conta", cam({ paredes: [vertical("t1", 700, 0, 2000, "terreno")] }), null);
// O rótulo ainda descreve a maior fonte. A Chance de Falha soma as contribuições.
t("Penumbra mais Terreno: nível Leve", cam({ luz: "penumbra", paredes: [vertical("t1", 300, 0, 2000, "terreno")] }), "leve");
t("Penumbra mais dois Terrenos: Total, e só Total", cam({ luz: "penumbra", paredes: [vertical("t1", 250, 0, 2000, "terreno"), vertical("t2", 350, 0, 2000, "terreno")] }), "total");
t("Escuridão Total mais Terreno: continua Total", cam({ luz: "escuridao", paredes: [vertical("t1", 300, 0, 2000, "terreno")] }), "total");
t("o motivo da camuflagem", [
  posicao(cena({ luz: "penumbra" }), [eu, alvo]).motivos.camuflagem, posicao(cena({ paredes: [vertical("t1", 300, 0, 2000, "terreno")] }), [eu, alvo]).motivos.camuflagem,
], ["luz", "terreno"]);
t("d10Falha vem de PERCENTUAL_DE_CAMUFLAGEM", ["penumbra", "escuridao"].map((l) => posicao(cena({ luz: l }), [eu, alvo]).d10Falha), [PERCENTUAL_DE_CAMUFLAGEM.leve, PERCENTUAL_DE_CAMUFLAGEM.total]);
t("os avisos da camuflagem", ["penumbra", "escuridao"].map((l) => posicao(cena({ luz: l }), [eu, alvo]).avisos), [["Camuflagem Leve"], ["Camuflagem Total"]]);
// A origem se conserva mesmo quando duas fontes têm o mesmo nível.
t("aura e penumbra somam 40%", posicao(cena({ luz: "penumbra" }), [eu, alvo], { alvo: { id: "a", camuflagemPropria: "leve" } }).chanceFalha, 40);
const cego = (nivel, furtividadeSuperior, alvoToken) => posicao(cena({ luz: "escuridao" }), [eu, alvoToken], {
  alvo: { id: "a", furtividadeSuperior, derivado: { habilidades: { efetivas: ["res_ponto_cego"], niveisPorEspec: { restringido: nivel } } } },
});
const junto = { ...alvo, x: eu.x, y: eu.y };
t("Ponto Cego exige o mesmo espaço", cego(10, true, alvo).fontesFalha.pontoCego ?? null, null);
t("Ponto Cego exige nível e Furtividade para os 40%", [cego(9, true, junto), cego(10, false, junto), cego(10, true, junto)].map((r) => r.fontesFalha.pontoCego), [20, 20, 40]);
const propria = (nivel, opcoes = {}) => { const r = posicao(cena(opcoes), [eu, alvo], { alvo: { id: "a", camuflagemPropria: nivel } }); return [r.camuflagem, r.motivos.camuflagem]; };
t("camuflagem da ficha sozinha: Leve", propria("leve"), ["leve", "ficha"]);
t("ficha Leve em Escuridão Total: a maior fonte é a luz", propria("leve", { luz: "escuridao" }), ["total", "luz"]);
t("ficha Leve e Penumbra: o nível individual é Leve", propria("leve", { luz: "penumbra" })[0], "leve");
t("valor desconhecido na ficha não conta", propria("meia")[0], null);
t("o cache de visão do aparelho serve e dá o mesmo resultado", (() => {
  const cache = criarCacheDeIndices();
  const c = cena({ luz: "escuridao", luzes: [tocha] });
  return [camDe(ctx(c, [eu, alvo], { cacheDeVisao: cache })), camDe(ctx(c, [eu, alvo], { cacheDeVisao: cache }))];
})(), ["leve", "leve"]);

/* ---------------------------------------------------------------- 5. flanco (p.295) */

const alcances = { eu: 1.5, f1: 1.5, f2: 1.5, f3: 1.5 };
const CORPO = { ataque: { categoria: "corpo" } };
const flan = (tokens, extra = {}) => posicao(cena(), tokens, { alcancesCorpoM: alcances, uso: CORPO, ...extra }).flanqueado;
const alvo1 = tok("a", 5, 5, { ladoDaMesa: "inimigo" });
const em = (id, c, l, extra = {}) => tok(id, c, l, extra);
t("dois lados opostos (oeste e leste): flanqueado", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)]), true);
t("norte e sul: flanqueado", flan([em("eu", 5, 4), alvo1, em("f1", 5, 6)]), true);
t("cantos opostos (noroeste e sudeste): flanqueado", flan([em("eu", 4, 4), alvo1, em("f1", 6, 6)]), true);
t("cantos opostos (nordeste e sudoeste): flanqueado", flan([em("eu", 6, 4), alvo1, em("f1", 4, 6)]), true);
t("lados adjacentes (oeste e norte): não", flan([em("eu", 4, 5), alvo1, em("f1", 5, 4)]), false);
t("dois no mesmo lado: não", flan([em("eu", 4, 5), alvo1, em("f1", 4, 4)]), false);
t("oeste e nordeste: não", flan([em("eu", 4, 5), alvo1, em("f1", 6, 4)]), false);
t("um atacante só: não", flan([em("eu", 4, 5), alvo1]), false);
t("quem não participa do par não recebe o flanco (autor, 2026-12-21)", flan([em("f1", 4, 5), alvo1, em("f2", 6, 5), em("eu", 0, 0)]), false);
t("engajado, mas fora do par oposto: não recebe", flan([em("f1", 4, 5), alvo1, em("f2", 6, 5), em("eu", 5, 4)]), false);
t("o participante com ataque a distância não recebe", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)], { uso: { ataque: { categoria: "distancia" } } }), false);
t("o arremesso conta como a distância", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)], { uso: { ataque: { categoria: "arremesso" } } }), false);
t("o ataque amaldiçoado não recebe", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)], { uso: { ataque: { categoria: "amaldicoado" } } }), false);
t("o participante com categoria desconhecida: nulo, não mediu", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)], { uso: null }), null);
t("estaFlanqueado sem atacante segue o estado do alvo", C.estaFlanqueado({ alvo: alvo1, tokens: [em("f1", 4, 5), alvo1, em("f2", 6, 5)], celula: 100, grade: GRADE, alcancesCorpoM: alcances }).flanqueado, true);
t("marcador não flanqueia", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5, { marcador: true })]), false);
t("três inimigos, o par oposto sem o atacante: não recebe", flan([em("eu", 4, 4), alvo1, em("f1", 4, 5), em("f2", 6, 5)]), false);
t("três inimigos, o atacante num par oposto: recebe", flan([em("eu", 4, 5), alvo1, em("f1", 4, 4), em("f2", 6, 5)]), true);
t("Grande de 2 por 2: oeste e leste opostos", flan([em("eu", 4, 5, { lado: 1, y: 550 }), tok("a", 5, 5, { lado: 2, ladoDaMesa: "inimigo" }), em("f1", 7, 5, { y: 550 })]), true);
t("Grande de 2 por 2: oeste e norte não são opostos", flan([em("eu", 4, 5), tok("a", 5, 5, { lado: 2, ladoDaMesa: "inimigo" }), em("f1", 5, 4)]), false);
t("quem está longe do corpo a corpo não flanqueia", flan([em("eu", 4, 5), alvo1, em("f1", 8, 5)]), false);
t("alcance maior dá o flanco de mais longe", flan([em("eu", 4, 5), alvo1, em("f1", 8, 5)], { alcancesCorpoM: { ...alcances, f1: 4.5 } }), true);
t("abatido não flanqueia", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5, { abatido: true })]), false);
t("aliado do alvo não flanqueia", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5, { ladoDaMesa: "inimigo" })]), false);
t("jogador e aliado são do mesmo grupo contra o inimigo", flan([em("eu", 4, 5, { ladoDaMesa: "aliado" }), alvo1, em("f1", 6, 5)]), true);
t("o alvo jogador é flanqueado por dois inimigos", flan([tok("a", 5, 5, { ladoDaMesa: "jogador" }), em("eu", 4, 5, { ladoDaMesa: "inimigo" }), em("f1", 6, 5, { ladoDaMesa: "inimigo" })]), true);
t("alcance que falta tira o token da conta, nunca vira zero", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)], { alcancesCorpoM: { eu: 1.5 } }), false);
t("alcance nulo ou zero também", flan([em("eu", 4, 5), alvo1, em("f1", 6, 5)], { alcancesCorpoM: { eu: 1.5, f1: null } }), false);
t("sem o lado da mesa do alvo: nulo, e o resto segue", (() => {
  const r = C.sugerirPosicao(ctx(cena({ luz: "penumbra" }), [em("eu", 4, 5), { ...alvo1, ladoDaMesa: null }, em("f1", 6, 5)], { alcancesCorpoM: alcances })).posicao;
  return [r.flanqueado, r.camuflagem];
})(), [null, "leve"]);
t("o atacante a distância não recebe o flanco dos outros", flan([em("eu", 0, 5), alvo1, em("f1", 4, 5), em("f2", 6, 5)], { uso: { ataque: { categoria: "distancia" } } }), false);
t("a diagonal da mesa vale: Euclidiana não engaja o vizinho de canto", flan([em("eu", 4, 4), alvo1, em("f1", 6, 6)], { diagonal: "euclidiana" }), false);
t("penalidade e aviso do flanco", (() => { const p = posicao(cena(), [em("eu", 4, 5), alvo1, em("f1", 6, 5)], { alcancesCorpoM: alcances, uso: CORPO }); return [p.penalidadeFlanco, p.avisos]; })(), [FLANCO, ["Flanqueado"]]);
t("direcoesOpostas: um dentro da pegada não conta", C.direcoesOpostas(em("x", 5, 5), em("y", 7, 5), alvo1, 100), false);

// Os tokens exatamente como `tokensDoMapa` os emite (sem `piso`, `cenaId` nem `alcanceCorpoM`): o alcance só chega pelo contexto.
const doMapa = (id, c, l, ladoDaMesa, extra = {}) => ({
  id, x: (c + (extra.lado ?? 1) / 2) * 100, y: (l + (extra.lado ?? 1) / 2) * 100, lado: 1, nome: id, cor: null, vida: null, retrato: null,
  personagem: false, abatido: false, escondido: false, elevacao: 0, versao: 0, ladoDaMesa, ...extra,
});
t("tokens na forma de tokensDoMapa: cobertura pela criatura no caminho", posicao(cena(), [doMapa("eu", 0, 5, "jogador"), doMapa("a", 5, 5, "inimigo"), doMapa("m", 3, 5, "aliado")]).cobertura, "meia");
t("tokens na forma de tokensDoMapa: flanco só com o alcance do contexto", [
  posicao(cena(), [doMapa("eu", 4, 5, "jogador"), doMapa("a", 5, 5, "inimigo"), doMapa("f1", 6, 5, "jogador")], { alcancesCorpoM: { eu: 1.5, f1: 1.5 }, uso: CORPO }).flanqueado,
  posicao(cena(), [doMapa("eu", 4, 5, "jogador"), doMapa("a", 5, 5, "inimigo"), doMapa("f1", 6, 5, "jogador")], { uso: CORPO }).flanqueado,
], [true, false]);

/* ---------------------------------------------------------------- 6. uso em área (DR-17) */

const emArea = (opcoes, tokens, ponto) => C.passoDaCobertura({
  contexto: { cena: cena(opcoes), tokens, atacante: { id: "eu" }, alvo: { id: "a" }, ponto },
  motorDoAtacante: "afty", motorDoAlvo: "afty",
});
{
  const meiaEmArea = emArea({ paredes: [vertical("w", 400, 0, 550)] }, [alvo], { x: 50, y: 550 });
  t("área: Meia ainda vale (Reflexos)", [meiaEmArea.acao, meiaEmArea.posicao?.cobertura, meiaEmArea.posicao?.bonusReflexos], ["previa", "meia", COBERTURA.meia]);
  t("área: sem camuflagem e sem flanco, que são da jogada de ataque", [meiaEmArea.posicao.camuflagem, meiaEmArea.posicao.flanqueado], [null, false]);
  const escuro = emArea({ luz: "escuridao" }, [alvo], { x: 50, y: 550 });
  t("área em escuridão total: sem camuflagem", escuro.posicao.camuflagem, null);
  const total = emArea({ paredes: [vertical("w", 400, 0, 2000)] }, [alvo], { x: 50, y: 550 });
  t("área com Cobertura Total: Manual, o Mestre resolve à mão", [total.acao, total.modo, total.manualPorque, total.aviso, total.posicao], ["nada", "desligado", "semDado", "Cobertura Total em Área, Resolver à Mão", null]);
  t("a origem da área na mesma casa do alvo", emArea({}, [alvo], { x: 550, y: 550 }).posicao.cobertura, null);
}

/* ---------------------------------------------------------------- 7. os modos e o Manual */

const passo = (extra = {}, tokens = [eu, alvo], c = cena(muroDoAlvo), chaveVtt = null) => C.passoDaCobertura({
  chaveVtt, usoId: "u1", motorDoAtacante: "afty", motorDoAlvo: "252",
  contexto: { cena: c, tokens, atacante: { id: "eu" }, alvo: { id: "a" }, ...extra },
});
{
  const p = passo();
  t("Sugerir: prévia com o aviso e a posição", [p.modo, p.acao, p.avisos, p.posicao.cobertura, p.passo.chave, p.passo.entrada.alvos], ["sugerir", "previa", ["Cobertura Total"], "total", "cobertura", ["a"]]);
  t("o resultado do passo não tem operação nem número de regra", p.passo.resultado, { dados: [], critico: false, raioNegro: false, tipo: null, rdAplicada: null, operacoes: [] });
  const auto = passo({}, [eu, alvo], cena(muroDoAlvo), CAT.comModoDaMesa(null, "cobertura", "automatico"));
  t("Automático: aplica, e o passo sai Automático", [auto.acao, auto.passo.origem, auto.posicao.cobertura], ["aplicar", "automatico", "total"]);
  const pausada = passo({}, [eu, alvo], cena(muroDoAlvo), CAT.comPausa(CAT.comModoDaMesa(null, "cobertura", "automatico"), true));
  t("a Pausa baixa o Automático para Sugerir", [pausada.modo, pausada.acao, pausada.camada], ["sugerir", "previa", "pausa"]);
  const desligado = passo({}, [eu, alvo], cena(muroDoAlvo), CAT.comModoDaMesa(null, "cobertura", "desligado"));
  t("Desligado: nada acontece, sem posição", [desligado.acao, desligado.modo, desligado.avisos, desligado.posicao], ["nada", "desligado", [], null]);
  const excecao = passo({}, [eu, alvo], cena(muroDoAlvo), CAT.comExcecao(null, "eu", "u1", "desligado"));
  t("a Exceção por Ação vale para o item", excecao.modo, "desligado");
  t("a posição não vaza de um passo para o outro", [passo().posicao.cobertura, passo({}, [eu, alvo], cena()).posicao.cobertura], ["total", null]);
}
const manual = (p) => [p.acao, p.modo, p.manualPorque, p.aviso, p.posicao];
t("alvo fora do mapa é Manual", manual(passo({}, [eu])), ["nada", "desligado", "semDado", null, null]);
t("atacante fora do mapa é Manual", manual(passo({}, [alvo])), ["nada", "desligado", "semDado", null, null]);
t("alvo em outro piso é Manual", manual(passo({}, [eu, { ...alvo, piso: "p2" }]))[2], "semDado");
t("alvo em outra cena é Manual", manual(passo({}, [eu, { ...alvo, cenaId: "c2" }]))[2], "semDado");
t("sem calibração avisa a grade", passo({}, [eu, alvo], cena({ grade: { tipo: "quadrada" } })).aviso, "Cena Sem Calibração");
t("grade hexagonal é Manual", passo({}, [eu, alvo], cena({ grade: { ...GRADE, tipo: "hexColunas" } })).manualPorque, "semDado");
t("motor do alvo desconhecido é Manual", C.passoDaCobertura({ motorDoAtacante: "afty", motorDoAlvo: null, contexto: { cena: cena(), tokens: [eu, alvo], atacante: { id: "eu" }, alvo: { id: "a" } } }).manualPorque, "motorDesconhecido");
t("sem contexto: Manual, sem erro", C.passoDaCobertura({ motorDoAtacante: "afty", motorDoAlvo: "afty" }).acao, "nada");
t("o atacante contra si mesmo: nada a sugerir", C.sugerirPosicao(ctx(cena(muroDoAlvo), [eu, { ...eu, ladoDaMesa: "inimigo" }], { alvo: { id: "eu" } })).avisos, []);

/* ---------------------------------------------------------------- 8. de ponta a ponta pelo ataque (CL1) */

{
  const DEF = 20;
  const d20 = (natural, bonus = 0) => ({ tipo: "teste", natural, total: natural + bonus, d20: [natural], formula: `d20+${bonus}`, critico: natural === 20, pifia: natural === 1 });
  const atac = { id: "eu", motor: "afty", derivado: {}, estado: {} };
  const alvoMotor = { id: "a", motor: "afty", derivado: { defesa: DEF }, estado: {} };
  const uso = { motor: "afty", id: "u1", rotulo: "Golpe", ataque: { bonus: 0, margem: 20, categoria: "corpo" }, tr: null, dano: null, custoPe: null, condicoes: [] };
  const bater = (opcoes, tokens, total, d10 = null, extraCtx = {}, natural = 10) => {
    const c = cena(opcoes);
    const sug = C.passoDaCobertura({ motorDoAtacante: "afty", motorDoAlvo: "afty", contexto: ctx(c, tokens, extraCtx) });
    const r = REG.prepararPasso({
      chave: "ataqueContraDefesa", chaveVtt: null, combatenteId: "eu", entrada: { usoId: "u1", alvos: ["a"], rolagem: null },
      motorDoAtacante: "afty", motorDoAlvo: "afty",
      contexto: { atacante: atac, alvo: alvoMotor, uso, rolagens: { ataque: d20(natural, total - natural), camuflagemD10: d10 }, posicao: sug.posicao },
    });
    return { sug: sug.posicao, acao: r.acao, avisos: r.avisos, aviso: r.aviso, operacoes: r.passo.resultado.operacoes };
  };
  const livre = bater({}, [eu, alvo], DEF);
  t("sem posição: o total igual à Defesa acerta", [livre.sug.cobertura, livre.avisos], [null, ["Acertou"]]);
  const meia = bater({ paredes: [vertical("w", 400, 0, 550)] }, [eu, alvo], DEF);
  t("Meia: o mesmo total erra, porque a Defesa subiu pelo bônus do CL1", meia.avisos, ["Errou"]);
  t("Meia: com o bônus a mais no total, acerta", bater({ paredes: [vertical("w", 400, 0, 550)] }, [eu, alvo], DEF + COBERTURA.meia).avisos, ["Acertou"]);
  t("o d20 natural 20 acerta mesmo contra a Meia", bater({ paredes: [vertical("w", 400, 0, 550)] }, [eu, alvo], 20, null, {}, 20).avisos, ["Acertou"]);
  const total = bater(muroDoAlvo, [eu, alvo], 20);
  // p.294: alvo único sob Cobertura Total não pode ser alvo direto. O item avisa sem operação, não vira Manual (T-41, 2026-12-21).
  t("Total: o ataque é recusado, com o aviso e sem operação", [total.sug.cobertura, total.acao, total.avisos, total.operacoes], ["total", "previa", ["Cobertura Total Impede o Ataque"], []]);
  const flanco = bater({}, [em("eu", 4, 5), alvo1, em("f1", 6, 5)], DEF - FLANCO, null, { alcancesCorpoM: alcances, uso: CORPO });
  t("Flanco: a Defesa cai o FLANCO e o total menor acerta", [flanco.sug.flanqueado, flanco.avisos], [true, ["Acertou"]]);
  // O d10 da camuflagem é da mesa: 1 ou 2 erra na Leve (20%), 1 a 5 na Total (50%), mesmo com o 20 natural.
  const leve = (d10) => bater({ luz: "penumbra" }, [eu, alvo], 20, d10, {}, 20);
  t("Camuflagem Leve: d10 1 e 2 erram, 3 acerta", [1, 2, 3].map((d) => leve(d).avisos[0]), ["Errou", "Errou", "Acertou"]);
  t("Camuflagem Leve: sem o d10, a mesa é avisada", leve(null).aviso, "Falta o d10 da Camuflagem");
  const totalCam = (d10) => bater({ luz: "escuridao" }, [eu, alvo], 20, d10, {}, 20);
  t("Camuflagem Total: d10 5 erra, 6 acerta", [5, 6].map((d) => totalCam(d).avisos[0]), ["Errou", "Acertou"]);
  t("o d10Falha da sugestão é o limite que o CL1 usa", [leve(1).sug.d10Falha, totalCam(1).sug.d10Falha], [PERCENTUAL_DE_CAMUFLAGEM.leve, PERCENTUAL_DE_CAMUFLAGEM.total]);
}

/* ---------------------------------------------------------------- 9. perto das bordas, e a ordem dos módulos */

t("o módulo carrega pelo carregador, sem ciclo, e os itens vizinhos seguem registrados", ["alcance", "linhaDeVisao", "cobertura"].every((k) => REG.itemRegistrado(k)), true);

if (bad.length) {
  console.error(`${bad.length} FALHAS de ${ok + bad.length}:\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

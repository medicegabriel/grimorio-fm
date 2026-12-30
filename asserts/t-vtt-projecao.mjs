/* T-54. A projeção da vista de um participante (C-16, `projetarVista`) e a Prévia de Jogador (plano v1.2, seções 3.4,
   3.5 e 4.9, E-28). Mesma entrada e mesma saída (com cache novo e com cache do lote), dois jogadores em pisos diferentes,
   o espectador com a vista do grupo, Visão Compartilhada ligada e desligada (padrão desligado, D-17), a porta secreta
   como parede, cobrir de novo apaga a memória, a criatura Oculta delegada só ao delegado (D-12), os níveis de visão na
   barra, as notas pelo público, a porta em M com o último estado visto, os blocos de 512 px, o painel da prévia no
   encaixe, a memória própria ao lado do total (A11) e as regras do movimento na área (A35). Os tempos do lote de oito se medem fora da suíte (ver docs/a-fazer.md). */
import { register } from "node:module";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../src/systems/afty/afty-derive.js");

const vtt = "../src/systems/afty/encontros/vtt/";
const P = await import(`${vtt}projecao.js`);
const { normalizarCena } = await import(`${vtt}contrato-cena.js`);
const { normalizarVista, medirVista } = await import(`${vtt}contrato-vista.js`);
const { faixaDeVida } = await import("../src/nuvem/sala-projecao.js");
const PREVIA = await import(`${vtt}telas/previa-de-jogador.js`);
const { paineis } = await import(`${vtt}telas/paineis.js`);

const falhas = [];
let ok = 0;
function t(nome, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else falhas.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
}

/* ------------------------------------------------------------------ ajudas */

/** Cena de 1000 x 1000 px, célula de 100 px e 1 m por célula. Uma parede no meio, x = 500, de cima a baixo. */
function cena({ paredes, portas = [], luzes = [], regioes = [], nevoa, luz = "plena", notas = [], pisos = null } = {}) {
  const meio = [{ id: "meio", a: [500, 0], b: [500, 1000], tipo: "parede" }];
  return normalizarCena({
    id: "c1", nome: "Teste", largura: 1000, altura: 1000, grade: { celulaPx: 100, metrosPorCelula: 1 },
    ambiente: { luz }, notas,
    pisos: pisos ?? [
      { id: "p1", nome: "Térreo", ordem: 0, paredes: paredes ?? meio, portas, luzes, regioes, nevoa },
      { id: "p2", nome: "Porão", ordem: 1, paredes: [], portas: [{ id: "porao", a: [100, 100], b: [200, 100], estado: "aberta" }] },
    ],
  });
}
const tk = (id, x, y, extra = {}) => ({ id, cenaId: "c1", piso: "p1", x, y, tipo: "criatura", nome: id.toUpperCase(), ...extra });
const pj = (id, x, y, extra = {}) => tk(id, x, y, { tipo: "personagem", pv: 20, pvMax: 20, ...extra });
const jogador = (conta, controla = []) => ({ conta, papel: "jogador", controla });
const ids = (vista) => (vista?.tokens ?? []).map((x) => x.combatenteId);
const retangulo = (x0, y0, x1, y1) => ({ tipo: "retangulo", pontos: [[x0, y0], [x1, y1]] });

/* ------------------------------------------------------------------ o grupo de teste */
// A (conta a) e B (conta b) no térreo, um de cada lado da parede. C (conta c) no porão. Uma criatura Só Nome do lado de
// A, uma Barra de Vida do lado de B, uma Oculta e uma Escondida no Mapa do lado de A.
const tokens = [
  pj("a", 250, 250), pj("b", 750, 250), pj("c", 150, 150, { piso: "p2" }),
  tk("lobo", 250, 750, { pv: 7, pvMax: 10 }),
  tk("urso", 750, 750, { pv: 2, pvMax: 10 }),
  tk("sombra", 350, 450),
  tk("espiao", 150, 450, { escondido: true }),
  pj("fora", 900, 900, { cenaId: null }),
];
const visoes = { lobo: "nome", urso: "barra", sombra: "oculta", espiao: "aberta" };
const donos = { a: "a", b: "b", c: "c" };
const base = (extra = {}) => ({ cena: cena(), piso: "p1", tokens, visoes, donos, ...extra });

/* ------------------------------------------------------------------ 1. mesma entrada, mesma saída */
{
  const entrada = base();
  const v1 = P.projetarVista(entrada, jogador("a"), {});
  const v2 = P.projetarVista(base(), jogador("a"), {});
  t("1. mesma entrada, mesma saída", JSON.stringify(v1), JSON.stringify(v2));
  t("1. a saída já é a forma fechada da C-16", JSON.stringify(normalizarVista(v1)), JSON.stringify(v1));
  const cache = P.criarCacheDaProjecao();
  P.projetarVista(entrada, jogador("b"), {}, cache);
  const quente = P.projetarVista(entrada, jogador("a"), {}, cache);
  t("1. o cache do lote não muda a resposta", JSON.stringify(quente), JSON.stringify(v1));
  const reordenada = { ...entrada, tokens: [...tokens].reverse() };
  t("1. a ordem dos tokens na entrada não muda a saída", JSON.stringify(P.projetarVista(reordenada, jogador("a"), {})), JSON.stringify(v1));
  t("1. versão de algoritmo desconhecida não projeta", P.projetarVista(entrada, jogador("a"), { versaoAlgoritmo: 2 }), null);
  t("1. o Mestre não é projetado", P.projetarVista(entrada, { conta: "m", papel: "mestre" }, {}), null);
  t("1. a vista cabe nos tetos da Sala", medirVista(v1), { cabe: true, excedidos: [] });
  t("1. a área de A é a metade esquerda", v1.area.poligono, [[[500, 1000], [0, 1000], [0, 0], [500, 0]]]);
}

/* ------------------------------------------------------------------ 2. os tokens de A, Visão Compartilhada desligada */
{
  const v = P.projetarVista(base(), jogador("a"), {});
  t("2. A recebe o próprio token, o Só Nome do lado dele, e nada atrás da parede", ids(v), ["a", "lobo"]);
  t("2. Só Nome chega sem barra", v.tokens.find((x) => x.combatenteId === "lobo").barra, null);
  t("2. o próprio personagem chega com a Vida exata", v.tokens.find((x) => x.combatenteId === "a").barra, { pv: 20, pvMax: 20 });
  t("2. Oculta e Escondida no Mapa nunca chegam", ids(v).filter((id) => id === "sombra" || id === "espiao"), []);
  const vb = P.projetarVista(base(), jogador("b"), {});
  t("2. B vê o urso com a faixa da Barra de Vida", vb.tokens.find((x) => x.combatenteId === "urso")?.barra, { faixa: "ate_um_quarto" });
  t("2. o padrão da Visão Compartilhada é desligado (D-17)", JSON.stringify(v), JSON.stringify(P.projetarVista(base(), jogador("a"), { visaoCompartilhada: false })));
  t("2. controle pelo participante.controla vale como o dono", ids(P.projetarVista(base({ donos: {} }), jogador("a", ["a"]), {})), ["a", "lobo"]);
}

/* ------------------------------------------------------------------ 3. Visão Compartilhada ligada */
{
  const v = P.projetarVista(base(), jogador("a"), { visaoCompartilhada: true });
  t("3. ligada, A recebe B e o que B vê", ids(v), ["a", "b", "lobo", "urso"]);
  t("3. ligada, a área é a cena inteira do térreo", v.area.poligono, [[[0, 0], [1000, 0], [1000, 1000], [0, 1000]]]);
  t("3. ligada, o personagem do porão nunca entra", ids(v).includes("c"), false);
  // B sob a névoa manual: com a névoa revelando só a metade de A, B não chega nem com Visão Compartilhada.
  const comNevoa = base({ nevoa: { ligada: true, passos: [{ modo: "revelar", forma: retangulo(0, 0, 500, 1000) }] } });
  t("3. ligada, o personagem sob a névoa não chega", ids(P.projetarVista(comNevoa, jogador("a"), { visaoCompartilhada: true })), ["a", "lobo"]);
  // Criatura delegada a A: soma visão só para A, mesmo ligada.
  const delegacoes = [{ id: "d1", combatente: "urso", de: "m", para: "a", encerradaEm: null }];
  const comDelegacao = base({ delegacoes, tokens: tokens.map((x) => (x.id === "b" ? { ...x, piso: "p2" } : x)) });
  const va = P.projetarVista(comDelegacao, jogador("a"), { visaoCompartilhada: true });
  const vc = P.projetarVista({ ...comDelegacao, tokens: comDelegacao.tokens.map((x) => (x.id === "c" ? { ...x, piso: "p1", x: 150, y: 950 } : x)) }, jogador("c"), { visaoCompartilhada: true });
  t("3. a criatura delegada dá visão a quem a controla", ids(va).includes("urso") && va.area.poligono.length > 0 && JSON.stringify(va.area.poligono).includes("1000,0"), true);
  t("3. a criatura delegada não dá visão aos outros jogadores", ids(vc).includes("urso"), false);
  const encerrada = base({ delegacoes: [{ ...delegacoes[0], encerradaEm: 5, motivo: "revogada" }] });
  t("3. delegação encerrada não controla", ids(P.projetarVista(encerrada, jogador("a"), {})), ["a", "lobo"]);
}

/* ------------------------------------------------------------------ 4. dois jogadores em pisos diferentes */
{
  for (const visaoCompartilhada of [false, true]) {
    const rotulo = visaoCompartilhada ? "ligada" : "desligada";
    const noPorao = P.projetarVista(base(), jogador("a"), { visaoCompartilhada, levado: false });
    const cNoTerreo = P.projetarVista(base(), jogador("c"), { visaoCompartilhada });
    t(`4. ${rotulo}: C não tem presença no térreo`, cNoTerreo, { area: null, tokens: [], blocos: [] });
    const aNoPorao = P.projetarVista(base({ piso: "p2" }), jogador("a"), { visaoCompartilhada });
    t(`4. ${rotulo}: A não tem presença no porão`, aNoPorao, { area: null, tokens: [], blocos: [] });
    const cNoPorao = P.projetarVista(base({ piso: "p2" }), jogador("c"), { visaoCompartilhada });
    t(`4. ${rotulo}: no porão, C recebe só o porão`, ids(cNoPorao), ["c"]);
    t(`4. ${rotulo}: a porta do porão chega a C`, cNoPorao.area.elementos.portas.map((p) => p.id), ["porao"]);
    t(`4. ${rotulo}: nenhum token do porão chega a A`, ids(noPorao).includes("c"), false);
    t(`4. ${rotulo}: nenhuma porta do porão chega a A`, noPorao.area.elementos.portas.map((p) => p.id), []);
    t(`4. ${rotulo}: o cabeçalho de A é o do térreo`, noPorao.area.elementos.cabecalho.piso, "p1");
  }
  // Nota e desenho de outro piso: a nota do porão nunca entra na vista do térreo.
  const comNotas = base({ cena: cena({ notas: [{ id: "n1", x: 250, y: 300, publico: "todos" }, { id: "n2", x: 250, y: 300, publico: "todos", piso: "p2" }] }) });
  t("4. a nota do outro piso não chega", P.projetarVista(comNotas, jogador("a"), {}).area.elementos.notas.map((n) => n.id), ["n1"]);
  // A solta não tem lugar: chega por público, em todo piso, sem depender de visão, e nunca a quem está fora dele.
  const soltas = base({ cena: cena({ notas: [
    { id: "todos", titulo: "T", texto: "x", publico: "todos", piso: "p2" }, { id: "so-a", publico: ["a"] }, { id: "so-c", publico: ["c"] },
    { id: "mestre", titulo: "SEGREDO", publico: "mestre" }, { id: "longe", x: 99999, y: 99999, publico: "todos" },
  ] }) });
  const notasDe = (quem, piso) => P.projetarVista({ ...soltas, ...(piso ? { piso } : {}) }, quem, {}).area?.elementos.notas ?? null;
  t("4. a solta segue o público, e não o piso nem a visão", [notasDe(jogador("a")).map((n) => n.id), notasDe(jogador("c"), "p2").map((n) => n.id)], [["so-a", "todos"], ["so-c", "todos"]]);
  t("4. ela viaja sem lugar e sem público", notasDe(jogador("a"))[1], { id: "todos", x: null, y: null, titulo: "T", texto: "x" });
  t("4. a do Mestre não vai a ninguém", [jogador("a"), jogador("c"), { ...jogador("a"), papel: "espectador" }].map((q) => JSON.stringify(P.projetarVista(soltas, q, {})).includes("SEGREDO")), [false, false, false]);
  t("4. levado pelo Mestre ao porão, A ganha presença sem token lá", P.projetarVista(base({ piso: "p2" }), jogador("a"), { levado: true }).area !== null, true);
}

/* ------------------------------------------------------------------ 5. espectador */
{
  const comSecreta = base({ cena: cena({ portas: [{ id: "secreta", a: [500, 400], b: [500, 600], estado: "aberta", secreta: true }] }) });
  const v = P.projetarVista(comSecreta, { conta: "e", papel: "espectador", controla: ["sombra"] }, {});
  t("5. o espectador recebe a vista do grupo do piso", ids(v), ["a", "b", "lobo", "urso"]);
  t("5. o espectador nunca recebe Oculta nem Escondida", ids(v).some((id) => id === "sombra" || id === "espiao"), false);
  t("5. o espectador não controla nada", ids(v).includes("sombra"), false);
  t("5. o espectador nunca recebe a porta secreta", v.area.elementos.portas, []);
  t("5. o espectador vê a porta secreta como parede", v.area.elementos.paredes.some((p) => p.a[0] === 500 && p.a[1] === 400 && p.b[1] === 600), true);
  t("5. a Visão Compartilhada desligada não tira a vista do grupo do espectador",
    JSON.stringify(v), JSON.stringify(P.projetarVista(comSecreta, { conta: "e", papel: "espectador" }, { visaoCompartilhada: false })));
  t("5. sem personagem no porão, o espectador não tem presença lá", P.projetarVista(base({ piso: "p2", tokens: tokens.filter((x) => x.id !== "c") }), { conta: "e", papel: "espectador" }, {}).area, null);
}

/* ------------------------------------------------------------------ 6. porta secreta como parede */
{
  // Sem a parede do meio: só uma parede com uma porta secreta aberta no vão (y de 400 a 600).
  const paredes = [{ id: "cima", a: [500, 0], b: [500, 400], tipo: "parede" }, { id: "baixo", a: [500, 600], b: [500, 1000], tipo: "parede" }];
  const portas = [{ id: "secreta", a: [500, 400], b: [500, 600], estado: "aberta", secreta: true }];
  const v = P.projetarVista(base({ cena: cena({ paredes, portas }) }), jogador("a"), {});
  t("6. a porta secreta não chega como porta", v.area.elementos.portas, []);
  t("6. ela chega como parede, sem id", v.area.elementos.paredes.filter((p) => p.a[0] === 500), [
    { a: [500, 0], b: [500, 400], visao: "sim" }, { a: [500, 400], b: [500, 600], visao: "sim" }, { a: [500, 600], b: [500, 1000], visao: "sim" },
  ]);
  t("6. a porta secreta aberta bloqueia a visão", ids(v), ["a", "lobo"]);
  t("6. o texto da vista não tem o id da porta secreta", JSON.stringify(v).includes("secreta"), false);
  const comum = P.projetarVista(base({ cena: cena({ paredes, portas: [{ ...portas[0], secreta: false }] }) }), jogador("a"), {});
  // Pelo vão aberto, A vê o urso embaixo à direita, mas B fica fora do cone que passa pela porta.
  t("6. a mesma porta não secreta e aberta deixa ver", ids(comum), ["a", "lobo", "urso"]);
  t("6. e chega como porta, com o estado", comum.area.elementos.portas, [{ id: "secreta", a: [500, 400], b: [500, 600], estado: "aberta" }]);
}

/* ------------------------------------------------------------------ 7. cobrir de novo apaga a memória */
{
  const revelar = { modo: "revelar", forma: retangulo(0, 0, 500, 1000) };
  const primeira = P.projetarVista(base({ nevoa: { ligada: true, passos: [revelar] } }), jogador("a"), {});
  const linhas = primeira.area.memoria.faixas.map((f) => f[0]);
  t("7. a memória guarda as dez linhas da metade vista", [linhas.length, primeira.area.memoria.faixas[0]], [10, [0, 0, 4]]);
  // A anda para baixo, e o Mestre cobre de novo as seis linhas de cima.
  const cobrir = { modo: "cobrir", forma: retangulo(0, 0, 500, 600) };
  const andou = tokens.map((x) => (x.id === "a" ? { ...x, y: 750 } : x));
  const segunda = P.projetarVista(base({ tokens: andou, nevoa: { ligada: true, passos: [revelar, cobrir] } }), jogador("a"), { memoriaAnterior: primeira.area.memoria });
  t("7. cobrir de novo tira da memória a área coberta", segunda.area.memoria.faixas.every((f) => f[0] >= 6), true);
  t("7. a memória do resto fica", segunda.area.memoria.faixas.length, 4);
  t("7. os blocos seguem A ∪ M (só a linha de baixo)", segunda.blocos, [8]);
  t("7. sem a cobertura, a memória de cima ficaria", P.projetarVista(base({ tokens: andou, nevoa: { ligada: true, passos: [revelar] } }), jogador("a"), { memoriaAnterior: primeira.area.memoria }).area.memoria.faixas.length, 10);
  const tudoCoberto = P.projetarVista(base({ nevoa: { ligada: true, passos: [revelar, { modo: "cobrir", forma: retangulo(0, 0, 1000, 1000) }] } }), jogador("a"), { memoriaAnterior: primeira.area.memoria });
  t("7. tudo coberto: área vazia, memória vazia, só o próprio token", [tudoCoberto.area.poligono, tudoCoberto.area.memoria.faixas, ids(tudoCoberto), tudoCoberto.blocos], [[], [], ["a"], []]);
  // A névoa da Sala (tabela própria) vence a da cena.
  const daSala = P.projetarVista(base({ cena: cena({ nevoa: { ligada: false, passos: [] } }), nevoa: { ligada: true, passos: [revelar, cobrir] } }), jogador("a"), {});
  t("7. a névoa canônica vence a do piso", daSala.area.poligono, [[[500, 1000], [0, 1000], [0, 600], [500, 600]]]);
}

/* ------------------------------------------------------------------ 8. Oculta delegada (D-12) */
{
  const delegacoes = [{ id: "d1", combatente: "sombra", de: "m", para: "a", encerradaEm: null }];
  const va = P.projetarVista(base({ delegacoes }), jogador("a"), {});
  const vb = P.projetarVista(base({ delegacoes }), jogador("b"), { visaoCompartilhada: true });
  const ve = P.projetarVista(base({ delegacoes }), { conta: "e", papel: "espectador" }, {});
  t("8. a Oculta delegada chega ao delegado", ids(va).includes("sombra"), true);
  t("8. com o nome e sem barra", va.tokens.find((x) => x.combatenteId === "sombra").barra, null);
  t("8. não chega a outro jogador, nem com Visão Compartilhada", ids(vb).includes("sombra"), false);
  t("8. não chega ao espectador", ids(ve).includes("sombra"), false);
}

// T-17 e C-16 têm de concordar nos dois lados da parede, também com pegada grande.
{
  for (const [x, lado, chega] of [[550, 1, false], [600, 2, false], [540, 1, true]]) {
    const c = base({ tokens: [pj("a", 250, 250), tk("lobo", x, 250, { lado })] });
    t("parede e pegada " + x, ids(P.projetarVista(c, jogador("a"))).includes("lobo"), chega);
  }
}

// A presença de outro personagem garante que a exclusão não dependa de um piso vazio.
{
  const delegado = jogador("a", ["a", "sombra"]);
  const sombra = tk("sombra", 750, 750, { pv: 9, pvMax: 17, ficha: "privada", retrato: "f".repeat(64) });
  const d = { id: "d", combatente: "sombra", de: "m", para: "a", escopo: "mover" };
  const agir = { ...d, escopo: "moverEAgir" };
  const c = base({ tokens: [tokens[0], sombra], delegacoes: [d] });
  const cache = P.criarCacheDaProjecao();
  const vista = (delegacao, p = delegado) => P.projetarVista({ ...c, delegacoes: [delegacao] }, p, {}, cache);
  const mover = vista(d);
  t("Mover controla sem agir", [P.controlesDaVista(c, delegado).meus.has("sombra"), P.controlesDaVista(c, delegado).agir.size], [true, 0]);
  t("Mover sem PV", mover.tokens[1].barra, null);
  t("Mover e Agir com PV", vista(agir).tokens[1].barra, { pv: 9, pvMax: 17 });
  t("nem ao agir vai a ficha", JSON.stringify(vista(agir)).includes("privada"), false);
  const sem = P.projetarVista(base({ tokens: [tokens[0]] }), jogador("a"));
  for (const negada of [{ ...agir, encerradaEm: 0, motivo: "revogada" }, { ...agir, intervencao: true },
    { ...agir, para: "b" }, { ...agir, escopo: "invalido" }, { ...agir, encerradaEm: "ontem" }]) {
    t("nenhum vestígio da Oculta com controle antigo", vista(negada), sem);
  }
  t("espectador não herda olhos nem tokens da delegação", vista(agir, { ...delegado, papel: "espectador" }), sem);
  t("sem delegação não há presença pela criatura", P.projetarVista(base({ tokens: [sombra] }), delegado).area, null);
  const p = { participante: delegado };
  t("revogar troca a memória da prévia", PREVIA.olharDaPrevia(p, [agir]) === PREVIA.olharDaPrevia(p, []), false);
  const desenho = P.calcularParaMapa({ cena: c.cena, previa: { canonico: c, participante: delegado } });
  t("mapa aplica o corte da projeção", desenho.projetados, mover.tokens);
  const proprios = (participante, delegacao = d) => PREVIA.tokensDaPrevia([{ id: "a" }, { id: "sombra" }], desenho.projetados, { canonico: { ...c, delegacoes: [delegacao] }, participante }).map((x) => x.proprio);
  t("a prévia marca como próprio só o que o participante controla, como na tela dele", [
    proprios(delegado), proprios(delegado, { ...d, intervencao: true }), proprios(jogador("b", ["b"])), proprios({ ...delegado, papel: "espectador" }),
  ], [[true, true], [true, false], [false, false], [false, false]]);
  t("sem barra do Mestre no mapa", PREVIA.tokensDaPrevia([{ id: "a" }, { id: "sombra", vida: 0.53 }], desenho.projetados)[1].vida, null);
  t("a prévia não recebe a marca de Oculto nem a de Escondido", PREVIA.tokensDaPrevia([{ id: "a" }, { id: "sombra", oculto: true, escondido: true }], desenho.projetados)
    .filter((x) => "oculto" in x || "escondido" in x), []);
  const marcada = P.calcularParaMapa({ cena: c.cena, previa: { canonico: { ...c, tokens: c.tokens.map((x) => ({ ...x, oculto: true })) }, participante: delegado } }).projetados;
  t("nem a projeção leva o campo", [marcada.map((x) => x.combatenteId), JSON.stringify(marcada).includes("oculto")], [["a", "sombra"], false]);
}

// Uma luz sem vínculo público segue a posição atual. Esconder a fonte corta iluminação e concessão.
{
  const luz = { id: "magia-ladino", presaA: "ladino", raioClaroM: 1, raioPenumbraM: 2, autor: "privado" };
  const c = (x, extra = {}, op = {}) => base({
    cena: cena({ luz: "escuridao", luzes: [{ ...luz, ...extra }], ...op }),
    tokens: [tokens[0], tk("ladino", x, 250, { escondido: true, nome: "privado" }), tk("lobo", x, 350), tk("urso", 960, 900)],
  });
  const proj = (...args) => P.projetarVista(c(...args), jogador("a"));
  const v = proj(350);
  t("ilumina mesmo sem portador público", ids(v), ["a", "lobo"]);
  t("origem correta", v.area.elementos.luzes[0].x, 350);
  t("nenhum vínculo na vista serializada", /ladino|presaA|privado/.test(JSON.stringify(v)), false);
  t("luz barrada pela parede, mesmo com penumbra além dela", proj(550, {}, { luz: "plena" }).area.elementos.luzes, []);
  t("sem concessão a luz atrás da parede não amplia A", ids(proj(750)), ["a"]);
  const outra = c(450, {}, { luz: "plena" });
  outra.tokens.push(tokens[1]);
  const inversa = P.projetarVista(outra, jogador("b"));
  t("do outro lado da parede a borda também não basta", inversa.area.elementos.luzes, []);
  const fonte = { visaoCompartilhada: true };
  t("fonte compartilha só até a penumbra", ids(proj(750, fonte)), ["a", "lobo"]);
  t("fonte não concede presença", P.projetarVista(c(750, fonte), jogador("c")).area, null);
  t("fonte respeita a névoa", ids(proj(750, fonte, { nevoa: { ligada: true, passos: [] } })), ["a"]);
  t("fonte respeita escuridão mágica", ids(proj(750, fonte, { regioes: [
    { id: "magia", comportamento: "escuridao", forma: retangulo(500, 0, 1000, 1000) },
  ] })), ["a"]);
  for (const extra of [{ escondida: true }, { ligada: false }, { intensidade: 0 }]) {
    const sem = proj(350, { ...fonte, ...extra });
    t("fonte inativa não ilumina nem chega", [sem.area.poligono, sem.area.elementos.luzes, ids(sem)], [[], [], ["a"]]);
  }
  t("Sala vazia sem participantes fictícios", PREVIA.participantesDaPrevia({ participantes: [] }), []);
  t("só participantes ativos da Sala", PREVIA.participantesDaSala([{ conta: "a", papel: "jogador" },
    { conta: "e", papel: "espectador" }, { conta: "m", papel: "mestre" }, { conta: "b", papel: "jogador", removido_em: 1 }])
    .map((p) => p.id), ["a", "e"]);
}

/* ------------------------------------------------------------------ 9. elementos */
{
  const luzes = [
    { id: "tocha", x: 200, y: 200, raioClaroM: 1, raioPenumbraM: 2, ligada: true },
    { id: "longe", x: 800, y: 800, raioClaroM: 1, raioPenumbraM: 1, ligada: true },
    { id: "apagada", x: 200, y: 800, raioClaroM: 1, raioPenumbraM: 2, ligada: false },
    { id: "naSombra", raioClaroM: 1, raioPenumbraM: 2, ligada: true, presaA: "sombra" },
  ];
  const regioes = [
    { id: "lama", forma: retangulo(100, 100, 300, 300), comportamento: "terrenoDificil" },
    { id: "armadilha", forma: retangulo(100, 600, 200, 700), comportamento: "terrenoDificil", visivelPara: "mestre" },
    { id: "alem", forma: retangulo(700, 100, 900, 300), comportamento: "terrenoDificil" },
  ];
  const notas = [
    { id: "todos", x: 300, y: 300, publico: "todos", texto: "Oi" },
    { id: "soA", x: 300, y: 300, publico: ["a"] },
    { id: "soB", x: 300, y: 300, publico: ["b"] },
    { id: "mestre", x: 300, y: 300, publico: "mestre" },
    { id: "alem", x: 800, y: 300, publico: "todos" },
  ];
  const v = P.projetarVista(base({ cena: cena({ luzes, regioes, notas }) }), jogador("a"), {});
  const el = v.area.elementos;
  t("9. luz do portador oculto também chega, sem vínculo", el.luzes.map((l) => [l.id, l.x, l.y]), [["luz-0", 200, 200], ["luz-1", 350, 450]]);
  t("9. a luz chega na forma do contrato", el.luzes[0], { id: "luz-0", x: 200, y: 200, raioClaroM: 1, raioPenumbraM: 2, cor: "#ffffff", intensidade: 1 });
  t("9. regiões públicas em A ∪ M", el.regioes.map((r) => r.id), ["lama"]);
  t("9. notas pelo público e pela zona", el.notas.map((n) => n.id), ["soA", "todos"]);
  t("9. a parede do meio chega recortada pela zona", el.paredes, [{ a: [500, 0], b: [500, 1000], visao: "sim" }]);
  t("9. parede Invisível não sai", P.projetarVista(base({ cena: cena({ paredes: [{ id: "inv", a: [100, 0], b: [100, 1000], tipo: "invisivel" }] }) }), jogador("a"), {}).area.elementos.paredes, []);
  // Recorte de uma parede longa: com a névoa só na faixa x de 0 a 300, a parede horizontal y = 500 sai cortada.
  const longa = [{ id: "longa", a: [0, 500], b: [1000, 500], tipo: "parede" }];
  const recorte = P.projetarVista(base({ cena: cena({ paredes: longa, nevoa: { ligada: true, passos: [{ modo: "revelar", forma: retangulo(0, 0, 300, 1000) }] } }) }), jogador("a"), {});
  t("9. a parede longa sai cortada na borda da zona (modo Estrito)", recorte.area.elementos.paredes, [{ a: [0, 500], b: [300, 500], visao: "sim" }]);
}

/* ------------------------------------------------------------------ 10. porta em M fora de A */
{
  const portas = [{ id: "p", a: [100, 400], b: [200, 400], estado: "fechada" }];
  const primeira = P.projetarVista(base({ cena: cena({ portas }) }), jogador("a"), {});
  t("10. a porta em A chega com o estado atual", primeira.area.elementos.portas[0].estado, "fechada");
  // A passa para o outro lado de uma parede nova (y = 600) e a porta abre: ela fica em M, fora de A.
  const fechada = [{ id: "meio", a: [500, 0], b: [500, 1000], tipo: "parede" }, { id: "corte", a: [0, 600], b: [500, 600], tipo: "parede" }];
  const andou = tokens.map((x) => (x.id === "a" ? { ...x, y: 800 } : x));
  const depois = base({ tokens: andou, cena: cena({ paredes: fechada, portas: [{ ...portas[0], estado: "aberta" }] }) });
  const lembrada = P.projetarVista(depois, jogador("a"), { memoriaAnterior: primeira.area.memoria, elementosAnteriores: primeira.area.elementos });
  t("10. em M fora de A, a porta fica com o último estado visto", lembrada.area.elementos.portas, [{ id: "p", a: [100, 400], b: [200, 400], estado: "fechada" }]);
  const semAnterior = P.projetarVista(depois, jogador("a"), { memoriaAnterior: primeira.area.memoria });
  t("10. sem a vista anterior, a porta em M chega Fechada", semAnterior.area.elementos.portas[0].estado, "fechada");
}

/* ------------------------------------------------------------------ 11. blocos */
{
  t("11. a grade padrão começa na origem com 512 px", P.gradeDeBlocos(cena(), cena().pisos[0]), { x: 0, y: 0, pxPorBloco: 512 });
  const grande = { largura: 8192, altura: 6000 };
  t("11. cena de 8192 px reduz à metade (blocos de 1024 px)", P.gradeDeBlocos(grande, { mapas: [] }).pxPorBloco, 1024);
  const v = P.projetarVista(base(), jogador("a"), {});
  t("11. A na metade esquerda toca os blocos 0 e 8", v.blocos, [0, 8]);
  t("11. a grade dada pela Sala vence a padrão", P.projetarVista(base({ blocos: { x: 0, y: 0, pxPorBloco: 250 } }), jogador("a"), {}).blocos, [0, 1, 8, 9, 16, 17, 24, 25]);
}

/* ------------------------------------------------------------------ 12. faixa e lote */
{
  const pares = [];
  for (let max = 0; max <= 12; max++) for (let pv = -2; pv <= max + 1; pv++) pares.push([pv, max]);
  t("12. a faixa é a mesma de sala-projecao.js", pares.map(([pv, m]) => P.faixaDaVida(pv, m)), pares.map(([pv, m]) => faixaDeVida(pv, m)));
  const lote = P.projetarLote(base(), [jogador("a"), jogador("b"), { conta: "e", papel: "espectador" }, { conta: "x", papel: "rei" }], {});
  t("12. o lote projeta cada participante como sozinho", JSON.stringify(lote.slice(0, 3).map((l) => l.vista)),
    JSON.stringify([P.projetarVista(base(), jogador("a"), {}), P.projetarVista(base(), jogador("b"), {}), P.projetarVista(base(), { conta: "e", papel: "espectador" }, {})]));
  t("12. participante inválido sai null, só ele", lote.map((l) => l.vista === null), [false, false, false, true]);
}

/* ------------------------------------------------------------------ 12b. o recorte com os índices é o da força bruta */
{
  // A referência corta cada parede contra TODAS as arestas de A e TODAS as faixas de M, sem índice nem descarte.
  const { pontoNosAneis } = await import(`${vtt}visao-worker.js`);
  function bruto(vista, piso) {
    const A = vista.area.poligono;
    const m = vista.area.memoria;
    const faixas = (m?.faixas ?? []).map(([l, c0, c1]) => ({ x0: c0 * m.celulaPx, y0: l * m.celulaPx, x1: (c1 + 1) * m.celulaPx, y1: (l + 1) * m.celulaPx }));
    const out = [];
    for (const p of piso.paredes) {
      if (p.tipo === "invisivel") continue;
      const [a, b] = [p.a, p.b];
      const ts = [0, 1];
      for (const anel of A) for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
        const c = anel[j];
        const d = anel[i];
        const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
        const den = rx * sy - ry * sx;
        if (den === 0) continue;
        const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
        const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
        if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
      }
      ts.sort((x, y) => x - y);
      const trechos = [];
      for (let k = 0; k + 1 < ts.length; k++) {
        if (ts[k + 1] - ts[k] <= 0) continue;
        const md = (ts[k] + ts[k + 1]) / 2;
        if (pontoNosAneis(a[0] + (b[0] - a[0]) * md, a[1] + (b[1] - a[1]) * md, A)) trechos.push([ts[k], ts[k + 1]]);
      }
      for (const f of faixas) {
        let t0 = 0, t1 = 1, vale = true;
        const dx = b[0] - a[0], dy = b[1] - a[1];
        for (const [pp, qq] of [[-dx, a[0] - f.x0], [dx, f.x1 - a[0]], [-dy, a[1] - f.y0], [dy, f.y1 - a[1]]]) {
          if (pp === 0) { if (qq < 0) vale = false; continue; }
          const r = qq / pp;
          if (pp < 0) { if (r > t1) vale = false; else if (r > t0) t0 = r; } else if (r < t0) vale = false; else if (r < t1) t1 = r;
        }
        if (vale && t1 > t0) trechos.push([t0, t1]);
      }
      trechos.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      const unidos = [];
      for (const tr of trechos) {
        const u = unidos[unidos.length - 1];
        if (u && tr[0] <= u[1] + 1e-9) u[1] = Math.max(u[1], tr[1]);
        else unidos.push([...tr]);
      }
      const pt = (t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t)];
      for (const [t0, t1] of unidos) {
        const s = { a: pt(t0), b: pt(t1), visao: p.bloqueia.visao };
        if (s.a[0] !== s.b[0] || s.a[1] !== s.b[1]) out.push(s);
      }
    }
    return out.sort((x, y) => x.a[0] - y.a[0] || x.a[1] - y.a[1] || x.b[0] - y.b[0] || x.b[1] - y.b[1] || (x.visao < y.visao ? -1 : x.visao > y.visao ? 1 : 0));
  }
  let semente = 5054;
  const sortear = () => { semente = (semente * 1103515245 + 12345) % 2147483648; return semente / 2147483648; };
  let iguais = 0;
  const diferentes = [];
  for (let caso = 0; caso < 40; caso++) {
    const paredes = Array.from({ length: 60 }, (_, i) => {
      const x = Math.round(sortear() * 1000);
      const y = Math.round(sortear() * 1000);
      const longa = sortear() < 0.2;
      const dx = Math.round((sortear() - 0.5) * (longa ? 1600 : 200));
      const dy = Math.round((sortear() - 0.5) * (longa ? 1600 : 200));
      return { id: `w${i}`, a: [x, y], b: [x + dx || x + 1, y + dy], tipo: sortear() < 0.15 ? "janela" : "parede" };
    });
    const passos = sortear() < 0.5 ? [{ modo: "revelar", forma: retangulo(0, 0, 1000, 1000) }, { modo: "cobrir", forma: retangulo(Math.round(sortear() * 600), Math.round(sortear() * 600), 1000, 1000) }] : [];
    const c = cena({ paredes, nevoa: { ligada: passos.length > 0, passos } });
    const ts = [pj("a", 50 + Math.round(sortear() * 900), 50 + Math.round(sortear() * 900))];
    const memoria = { celulaPx: 100, faixas: [[Math.floor(sortear() * 10), 0, Math.floor(sortear() * 9)], [Math.floor(sortear() * 10), 2, 9]] };
    const v = P.projetarVista({ cena: c, piso: "p1", tokens: ts, donos: { a: "a" } }, jogador("a"), { memoriaAnterior: memoria });
    const ref = bruto(v, c.pisos[0]);
    if (JSON.stringify(v.area.elementos.paredes) === JSON.stringify(ref)) iguais++;
    else diferentes.push(caso);
  }
  t("12b. 40 cenas sorteadas: o recorte é o da força bruta", [iguais, diferentes], [40, []]);
}

/* ------------------------------------------------------------------ 13. a Prévia de Jogador */
{
  const painel = paineis().find((p) => p.id === PREVIA.ID_PAINEL_PREVIA);
  t("13. o painel da prévia está no encaixe", !!painel && typeof painel.carregar, "function");
  t("13. o painel é só do Mestre e no lado direito", [painel?.papeis, painel?.lado], [["mestre"], "direito"]);
  const encontro = {
    id: "e1",
    combatentes: [
      { id: "a", tipo: "personagem", nome: "Ana", dono: null },
      { id: "b", tipo: "personagem", nome: "Bia" },
      { id: "lobo", tipo: "criatura", nome: "Lobo", visao: "nome" },
      { id: "sombra", tipo: "criatura", nome: "Sombra", visao: "oculta" },
    ],
  };
  const mapa = [
    { id: "a", x: 250, y: 250, lado: 1, nome: "Ana", personagem: true, abatido: false, escondido: false, elevacao: 0 },
    { id: "b", x: 750, y: 250, lado: 1, nome: "Bia", personagem: true, abatido: false, escondido: false, elevacao: 0 },
    { id: "lobo", x: 250, y: 750, lado: 1, nome: "Lobo", personagem: false, abatido: false, escondido: false, elevacao: 0 },
    { id: "sombra", x: 350, y: 450, lado: 1, nome: "Sombra", personagem: false, abatido: false, escondido: false, elevacao: 0 },
  ];
  const participantes = PREVIA.participantesDaPrevia({ encontro, tokensDoPiso: mapa });
  t("13. os participantes locais: um por personagem no mapa e o Espectador", participantes.map((p) => [p.id, p.rotulo]), [["a", "Ana"], ["b", "Bia"], ["espectador", "Espectador"]]);
  const c = cena();
  const canonico = PREVIA.canonicoDaPrevia({ cena: c, piso: "p1", encontro, tokensDoPiso: mapa });
  const local = P.projetarVista(canonico, participantes[0].participante, {});
  t("13. a prévia de Ana roda a mesma projeção", ids(local), ["a", "lobo"]);
  const sala = P.projetarVista({ cena: c, piso: "p1", tokens: canonico.tokens, visoes: canonico.visoes, donos: { a: "conta-a" } }, jogador("conta-a"), {});
  t("13. a prévia de Ana é a vista da conta dela na Sala", JSON.stringify(local), JSON.stringify(sala));
  t("13. o resumo da prévia conta o que chegou", PREVIA.resumoDaPrevia(local), { tokens: ["Ana", "Lobo"], blocos: 2, portas: 0, luzes: 0, regioes: 0, notas: 0, paredes: 1 });
  const formas = PREVIA.formasDaPrevia(local, 100);
  t("13. o desenho da prévia contorna A e pinta as células de M", [formas[0].tipo, formas.filter((f) => f.tipo === "retangulo").length], ["poligono", 10]);
  t("13. sem presença, nada a desenhar", PREVIA.formasDaPrevia({ area: null, tokens: [], blocos: [] }, 100), []);
}

/* ------------------------------------------------------------------ 14. a memória própria (A11) e as regras do movimento (A35) */
{
  const porta = (id, x, estado) => ({ id, a: [x, 0], b: [x, 60], estado });
  const c = (esquerda, direita) => cena({ portas: [porta("de", 200, esquerda), porta("dd", 800, direita)] });
  const celulas = (m) => m.faixas.reduce((n, [, a, b]) => n + b - a + 1, 0);
  const lote = (canonico, participante, opcoes, antes) => P.projetarLote(canonico, [participante], opcoes,
    { memorias: { [participante.conta]: antes?.total?.memoria }, anteriores: { [participante.conta]: { portas: antes?.total?.portas ?? [] } }, proprias: { [participante.conta]: antes?.propria ?? null } })[0];
  const guardar = (x) => ({ total: { memoria: x.vista.area.memoria, portas: x.vista.area.elementos.portas }, propria: x.propria });
  const delegacoes = [{ id: "d1", combatente: "urso", de: "m", para: "a", encerradaEm: null }];

  t("14. sem pedir, a saída do lote é a de sempre", Object.keys(P.projetarLote(base(), [jogador("a")], {})[0]), ["conta", "vista"]);
  const so = lote(base({ cena: c("fechada", "aberta") }), jogador("a"), {});
  t("14. só com o próprio personagem, a própria é o total", [so.propria.memoria, so.propria.portas], [so.vista.area.memoria, [{ id: "de", estado: "fechada" }]]);
  t("14. e ela não entra na vista", JSON.stringify(so.vista), JSON.stringify(P.projetarVista(base({ cena: c("fechada", "aberta") }), jogador("a"), {})));

  const com = lote(base({ cena: c("fechada", "aberta"), delegacoes }), jogador("a"), {}, guardar(so));
  t("14. a delegada soma no total e não na própria", [celulas(com.vista.area.memoria), com.propria], [100, so.propria]);
  t("14. a porta que só a delegada viu fica fora da própria", com.vista.area.elementos.portas.map((p) => p.id).sort(), ["dd", "de"]);
  const junta = lote(base({ cena: c("fechada", "aberta") }), jogador("a"), { visaoCompartilhada: true }, guardar(so));
  t("14. Visão Compartilhada: o mesmo", [celulas(junta.vista.area.memoria), junta.propria], [100, so.propria]);

  // O corte do banco: o total volta a ser a própria.
  const cortada = { total: { memoria: com.propria.memoria, portas: com.propria.portas }, propria: com.propria };
  const depois = lote(base({ cena: c("fechada", "aberta") }), jogador("a"), {}, cortada);
  t("14. depois do corte, nada do lado da delegada", [depois.vista.area.memoria, depois.vista.area.elementos.portas.map((p) => p.id)], [so.vista.area.memoria, ["de"]]);

  // O personagem desceu, e só a delegada olha: a própria não cresce, e a porta fica como ELE a viu por último.
  const embaixo = tokens.map((x) => (x.id === "a" ? { ...x, piso: "p2" } : x));
  const semEle = lote(base({ cena: c("aberta", "aberta"), delegacoes, tokens: embaixo.map((x) => (x.id === "urso" ? { ...x, x: 250 } : x)) }), jogador("a"), {}, guardar(com));
  t("14. sem o personagem no piso, a própria não muda, e a porta fica como ele a viu",
    [semEle.propria, semEle.vista.area.elementos.portas.find((p) => p.id === "de").estado], [com.propria, "aberta"]);
  const coberta = lote(base({ cena: c("fechada", "aberta"), delegacoes, tokens: embaixo, nevoa: { ligada: true, passos: [{ modo: "revelar", forma: retangulo(0, 500, 1000, 1000) }] } }), jogador("a"), {}, guardar(com));
  t("14. a névoa que cobre também tira da própria", [celulas(com.propria.memoria), celulas(coberta.propria.memoria), coberta.propria.memoria.faixas[0][0]], [50, 25, 5]);
  // O personagem próprio Abatido, ou só levado ao piso: nenhum olho próprio, e a vista sai normal com a própria intacta.
  const caido = lote(base({ cena: c("fechada", "aberta"), delegacoes, tokens: tokens.map((x) => (x.id === "a" ? { ...x, abatido: true } : x)) }), jogador("a"), {}, guardar(so));
  t("14. Abatido, com a delegada olhando: a própria não cresce", [celulas(caido.vista.area.memoria), caido.propria], [100, so.propria]);
  const levado = lote(base({ cena: c("fechada", "aberta"), delegacoes, tokens: embaixo }), jogador("a"), { levado: true }, guardar(so));
  t("14. levado ao piso sem o personagem: o mesmo", [celulas(levado.vista.area.memoria), levado.propria], [100, so.propria]);
  const olho = lote(base(), { conta: "e", papel: "espectador", controla: [] }, {});
  t("14. do espectador, tudo é próprio", olho.propria.memoria, olho.vista.area.memoria);

  const regras = { diagonal: "euclidiana", limitarAoDeslocamento: "sugerir" };
  t("14. as regras do movimento saem na área, no fim", Object.entries(P.projetarVista(base(), jogador("a"), { regrasDeMovimento: regras }).area).at(-1), ["regrasDeMovimento", regras]);
  t("14. sem elas, a área não ganha campo", "regrasDeMovimento" in so.vista.area, false);
}

/* ------------------------------------------------------------------ 15. a porta fechada no próprio limite da visão */
{
  // Ela cai inteira na aresta reta de A, sem vértice nela. Dos quatro lados, a que fechou à vista sai Fechada.
  const lados = { direita: [[500, 400], [500, 500], 400, 450], esquerda: [[500, 400], [500, 500], 600, 450], pe: [[400, 500], [500, 500], 450, 400], topo: [[400, 500], [500, 500], 450, 600] };
  const fechou = ([a, b, x, y]) => {
    const emPe = a[0] === b[0];
    const paredes = [[emPe ? [500, 0] : [0, 500], a], [b, emPe ? [500, 1000] : [1000, 500]]].map(([p, q], i) => ({ id: `m${i}`, a: p, b: q, tipo: "parede" }));
    let antes = null;
    return ["aberta", "fechada"].map((estado) => {
      antes = P.projetarVista(base({ cena: cena({ paredes, portas: [{ id: "d", a, b, estado }] }), tokens: [pj("a", x, y)] }), jogador("a"),
        { memoriaAnterior: antes?.memoria ?? null, elementosAnteriores: antes?.elementos ?? null }).area;
      return antes.elementos.portas[0].estado;
    });
  };
  t("15. a porta que fecha à vista sai Fechada, dos quatro lados", Object.fromEntries(Object.entries(lados).map(([k, v]) => [k, fechou(v)])),
    { direita: ["aberta", "fechada"], esquerda: ["aberta", "fechada"], pe: ["aberta", "fechada"], topo: ["aberta", "fechada"] });
  // Rente ao limite, a 1 px, mas do lado de lá da parede: não chega.
  const rente = P.projetarVista(base({ cena: cena({ portas: [{ id: "la", a: [501, 400], b: [501, 500], estado: "aberta" }] }), tokens: [pj("a", 400, 450)] }), jogador("a"), {});
  t("15. a porta a 1 px do limite, atrás da parede, não chega a quem joga", rente.area.elementos.portas, []);
}

/* ------------------------------------------------------------------ 16. a Cena em Branco: a que nasce agora e a que já existia */
{
  const { cenaEmBranco, normalizarNevoa } = await import(`${vtt}contrato-cena.js`);
  const { caixaDoPiso } = await import(`${vtt}visao-worker.js`);
  const nova = (piso = {}, extra = {}) => { const c = cenaEmBranco({ nome: "Mesa", grupo: "site", celulaPx: 100 }); return normalizarCena({ ...c, ...extra, id: "c1", pisos: [{ ...c.pisos[0], ...piso }] }); };
  const antiga = (piso) => nova(piso, { largura: null, altura: null });
  const gente = (dx = 0) => [pj("a", 150 + dx, 150), tk("lobo", 550 + dx, 250), tk("sombra", 350 + dx, 150), tk("espiao", 250 + dx, 350, { escondido: true })].map((x) => ({ ...x, piso: "terreo" }));
  const ver = (c, tokens, extra = {}, opcoes = {}) => P.projetarVista({ cena: c, piso: "terreo", tokens, visoes, donos, ...extra }, jogador("a"), opcoes);
  // As contas: sem o conserto, a nova e a antiga entregavam só o próprio token, com a área vazia.
  t("16. nova: tem tamanho, a grade e um piso", [nova().largura, nova().altura, nova().grade.celulaPx, nova().pisos.length], [3000, 3000, 100, 1]);
  t("16. nova: quem joga vê a cena inteira", ver(nova(), gente()).area.poligono, [[[3000, 3000], [0, 3000], [0, 0], [3000, 0]]]);
  t("16. nova: chegam o próprio e o revelado, nunca o Oculto nem o Escondido no Mapa", ids(ver(nova(), gente())), ["a", "lobo"]);
  for (const [nome, dx] of [["positiva", 0], ["negativa", -1000]]) {
    t(`16. antiga, posição ${nome}: o mesmo que a nova`, [ids(ver(antiga(), gente(dx))), ver(antiga(), gente(dx)).area.poligono.length], [["a", "lobo"], 1]);
    t(`16. antiga, posição ${nome}, com Visão Compartilhada: o Oculto segue de fora`, ids(ver(antiga(), gente(dx), {}, { visaoCompartilhada: true })), ["a", "lobo"]);
  }
  const muro = { paredes: [{ id: "m", a: [450, 0], b: [450, 3000], tipo: "parede" }] };
  t("16. a parede esconde quem está atrás dela, na nova", ids(ver(nova(muro), gente())), ["a"]);
  const sala = { paredes: [[[0, 0], [450, 0]], [[450, 0], [450, 450]], [[450, 450], [0, 450]], [[0, 450], [0, 0]]].map(([a, b], i) => ({ id: "s" + i, a, b, tipo: "parede" })) };
  t("16. antiga fechada por paredes: a mesma área da nova, até a parede", ver(antiga(sala), gente()).area.poligono, ver(nova(sala), gente()).area.poligono);
  t("16. antiga fechada por paredes: quem está fora não chega", ids(ver(antiga(sala), gente())), ["a"]);
  for (const [nome, c] of [["nova", nova], ["antiga", antiga]]) {
    const nevoa = (passos) => ({ nevoa: { ligada: true, passos } });
    const coberta = ver(c(nevoa([])), gente());
    t(`16. ${nome} com a névoa ligada e nada revelado: só o próprio token`, [ids(coberta), coberta.area.poligono, coberta.area.memoria?.faixas], [["a"], [], []]);
    const parte = ver(c(nevoa([{ modo: "revelar", forma: retangulo(100, 100, 400, 200) }])), gente());
    t(`16. ${nome} com um Revelar: só o retângulo dele`, [ids(parte), parte.area.poligono.map((anel) => anel.map(String).sort())], [["a"], [["100,100", "100,200", "400,100", "400,200"]]]);
    t(`16. ${nome} na Escuridão sem luz: nada à vista`, ver({ ...c(), ambiente: { luz: "escuridao", cor: null } }, gente()).area.poligono, []);
    // A névoa da Sala vem na linha dela, e vale por cima da cena.
    t(`16. ${nome} com a névoa que veio do banco`, ids(ver(c(), gente(), { nevoa: normalizarNevoa({ ligada: true, passos: [] }) })), ["a"]);
  }
  // A borda é a única coisa que muda: a cena sem tamanho dá a mesma vista que a declarada de 40.000 px, com tudo 20.000 px para o lado.
  let semente = 7;
  const acaso = (n) => { semente = (semente * 1664525 + 1013904223) >>> 0; return Math.floor((semente / 2 ** 32) * n); };
  const diferentes = [];
  let escondidos = 0;
  for (let k = 0; k < 60; k++) {
    const ponto = () => [acaso(2400) - 1200, acaso(2400) - 1200];
    const paredes = Array.from({ length: 10 }, (_, i) => ({ id: "w" + i, a: ponto(), b: ponto(), tipo: ["parede", "terreno", "janela"][acaso(3)] }));
    const portas = [{ id: "d", a: ponto(), b: ponto(), estado: ["aberta", "fechada"][acaso(2)] }];
    const passos = k % 3 ? [] : [{ modo: "revelar", forma: retangulo(...ponto(), ...ponto()) }];
    const lugares = ["a", "lobo", "urso", "sombra"].map((id) => [id, ...ponto()]);
    const S = 20000;
    const mais = ([x, y], d) => [x + d, y + d];
    const montar = (c, d) => ver(c({
      paredes: paredes.map((w) => ({ ...w, a: mais(w.a, d), b: mais(w.b, d) })), portas: portas.map((w) => ({ ...w, a: mais(w.a, d), b: mais(w.b, d) })),
      nevoa: { ligada: passos.length > 0, passos: passos.map((p) => ({ ...p, forma: { ...p.forma, pontos: p.forma.pontos.map((q) => mais(q, d)) } })) },
    }), lugares.map(([id, x, y]) => ({ ...(id === "a" ? pj : tk)(id, x + d, y + d), piso: "terreo" })));
    const sem = montar(antiga, 0);
    const com = montar((piso) => nova(piso, { largura: 2 * S, altura: 2 * S }), S);
    const volta = com.area.poligono.map((anel) => anel.map((q) => mais(q, -S)));
    if (JSON.stringify([ids(sem), sem.area.poligono]) !== JSON.stringify([ids(com), volta])) diferentes.push(k);
    if (ids(sem).length < 3) escondidos++;
    if (ids(sem).includes("sombra")) diferentes.push(`oculto em ${k}`);
  }
  t("16. antiga: 60 cenas sorteadas com paredes, portas e névoa, a mesma vista da cena com tamanho", diferentes, []);
  t("16. e nelas as paredes esconderam alguém de verdade", escondidos > 10, true);
  // Quem tem tamanho ou imagem não muda.
  const caixa = (c) => caixaDoPiso(c, c.pisos[0]);
  const sha = "a".repeat(64);
  t("16. com tamanho, a borda é a de antes", caixa(cena()), { x0: 0, y0: 0, x1: 1000, y1: 1000 });
  t("16. com a imagem no lugar, a borda é a dela", caixa(antiga({ mapas: [{ midia: sha, x: 10, y: 20, largura: 300, altura: 200 }] })), { x0: 10, y0: 20, x1: 310, y1: 220 });
  t("16. com a imagem ainda sem tamanho, segue sem borda", caixa(antiga({ mapas: [{ midia: sha }] })), null);
}

if (falhas.length) {
  console.log(`FALHAS (${falhas.length}):`);
  for (const f of falhas) console.log("  " + f);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

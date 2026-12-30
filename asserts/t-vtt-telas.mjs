/* O renderizador, a câmera e a moldura do mapa do VTT (T-11, 2026-12-08).
   Código em src/systems/afty/encontros/vtt/telas/ e ferramentas/. Plano: PLANO-VTT-GRIMORIO-v1.2,
   seções 4.1, 4.4 (C-21) e 6.3. O que precisa de navegador (o desenho em si) é conferido com Playwright.

   Este assert prende:
   1. os dois desenhistas e o que troca entre eles cumprem C-21;
   2. a escolha do renderizador (decisão D-07), a queda para o Canvas 2D e o remontar;
   3. os encaixes de painel, de ação da barra e de ferramenta;
   4. as contas puras: câmera, blocos da imagem, anéis de C-16, grade, camadas por papel e luz ambiente;
   5. a fonte de blocos e a preferência de aparelho (S-37) e a chave `dev_vtt`;
   6. no texto das fontes: o `pixi.js` só no desenhista dele, os desenhistas só por `import()`, nada do
      motor nem das chaves do VTT, e nenhum travessão. */

import { readFileSync, readdirSync } from "node:fs";

const VTT = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const modulo = (nome) => import(new URL(`telas/${nome}`, VTT).href);
const CAM = await modulo("camera.js");
const MAP = await modulo("mapas.js");
const GEO = await modulo("geometria.js");
const PRI = await modulo("primitivas.js");
const SEL = await modulo("selecao.js");
const ENC = await modulo("encaixes.js");
const PRE = await modulo("preferencia.js");
const BLO = await modulo("blocos.js");
const COM = await modulo("desenho-comum.js");
const MED = await modulo("medidas-do-token.js").catch(() => ({}));
const RET = await modulo("retrato-do-token.js").catch(() => ({}));
const ARR = await modulo("arranjo.js").catch(() => ({}));
const PORTA = await modulo("lugar-das-portas.js").catch(() => ({}));
const { criarDesenhistaCanvas } = await modulo("desenhista-canvas.js");
const { criarDesenhistaPixi } = await modulo("desenhista-pixi.js");
const { faltasDoDesenhista, normalizarMedida } = await import(new URL("contrato-desenhista.js", VTT).href);
const { normalizarCena } = await import(new URL("contrato-cena.js", VTT).href);
const GEOM = await import(new URL("ferramentas/paredes-e-luzes.js", VTT).href).catch(() => ({}));
const DADOS = await import(new URL("../telas/pecas-dados.js", VTT).href);
const { chaveDaPessoa } = await import("../src/nuvem/nuvem-config.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};
const perto = (a, b) => Math.abs(a - b) < 1e-6;
const espera = () => new Promise((r) => setTimeout(r, 0));

/* ---------------------------------------------------------------- 1. C-21 */

t("C-21: Canvas 2D cumpre o contrato", faltasDoDesenhista(criarDesenhistaCanvas()), []);
t("C-21: PixiJS cumpre o contrato", faltasDoDesenhista(criarDesenhistaPixi()), []);
t("os nomes", [criarDesenhistaCanvas().nome, criarDesenhistaPixi().nome], ["canvas2d", "pixijs"]);
t("medir sem montar", normalizarMedida(criarDesenhistaCanvas().medir()), { quadrosPorSegundo: null, memoriaMb: 0 });
{
  const d = criarDesenhistaCanvas();
  d.desenharTokens([{ id: "a", x: 10, y: 20 }]);
  d.camera.seguir("a");
  t("seguir prende o centro ao token", [d.camera.estado.x, d.camera.estado.y], [10, 20]);
  d.desenharTokens([{ id: "a", x: 50, y: 60 }]);
  t("o token andou e a câmera foi junto", [d.camera.estado.x, d.camera.estado.y], [50, 60]);
}

/* ---------------------------------------------------------------- 2. a escolha */

const COM_GPU = { contexto: true, semRessalva: true, nome: "ANGLE (NVIDIA GeForce)" };
const EM_CPU = { contexto: true, semRessalva: true, nome: "Google SwiftShader" };
const SEM_WEBGL = { contexto: false, semRessalva: false, nome: null };

t("aceleração: GPU", SEL.temAceleracao(COM_GPU), true);
t("aceleração: nome de CPU não conta, mesmo sem ressalva", SEL.temAceleracao(EM_CPU), false);
t("aceleração: llvmpipe e Basic Render", [
  SEL.temAceleracao({ ...COM_GPU, nome: "llvmpipe (LLVM 15)" }),
  SEL.temAceleracao({ ...COM_GPU, nome: "Microsoft Basic Render Driver" }),
], [false, false]);
t("automático com GPU", SEL.escolherDesenhista("automatico", COM_GPU, false), { nome: "pixijs", aviso: null, economico: false });
t("automático em CPU", SEL.escolherDesenhista("automatico", EM_CPU, false), { nome: "canvas2d", aviso: null, economico: true });
t("automático sem WebGL", SEL.escolherDesenhista("automatico", SEM_WEBGL, false), { nome: "canvas2d", aviso: null, economico: true });
t("manual Canvas 2D com GPU", SEL.escolherDesenhista("canvas2d", COM_GPU, false).nome, "canvas2d");
t("manual PixiJS em CPU é respeitado", SEL.escolherDesenhista("pixijs", EM_CPU, false), { nome: "pixijs", aviso: null, economico: true });
t("manual PixiJS sem WebGL cai com aviso", SEL.escolherDesenhista("pixijs", SEM_WEBGL, false), { nome: "canvas2d", aviso: SEL.AVISO_SEM_ACELERACAO, economico: true });
t("depois do contexto perdido, Canvas 2D", SEL.escolherDesenhista("automatico", COM_GPU, true), { nome: "canvas2d", aviso: SEL.AVISO_SEM_ACELERACAO, economico: false });

function falso(nome, diario, { falhaAoMontar = false } = {}) {
  return () => ({
    nome,
    aoPerder: null,
    async montar() {
      if (falhaAoMontar) throw new Error("não montou");
      diario.push(`${nome}:montar`);
    },
    desenharCena: (d) => diario.push(`${nome}:cena:${d.n}`),
    desenharTokens: () => diario.push(`${nome}:tokens`),
    desenharVisao: () => diario.push(`${nome}:visao`),
    desenharInterface: () => diario.push(`${nome}:interface`),
    medir: () => ({ quadrosPorSegundo: 60, memoriaMb: 1 }),
    desmontar: () => diario.push(`${nome}:desmontar`),
  });
}
const elemento = () => {
  const filhos = new Set();
  const alvo = {
    ownerDocument: { createElement: () => { const c = { style: {}, remove: () => filhos.delete(c) }; return c; } },
    appendChild: (c) => filhos.add(c),
    filhos,
  };
  return alvo;
};
const carregar = (diario, opcoes = {}) => ({
  canvas2d: async () => falso("canvas2d", diario),
  pixijs: async () => falso("pixijs", diario, opcoes),
});

{
  SEL.esquecerPerda();
  const diario = [];
  let sondas = 0;
  let trocas = [];
  const d = SEL.criarDesenhistaComQueda({
    preferencia: "automatico", sonda: () => { sondas++; return COM_GPU; }, carregar: carregar(diario),
    camera: CAM.criarCamera(), aoTrocar: (...a) => trocas.push(a),
  });
  t("criar não sonda nem carrega", [sondas, diario.length, d.nome], [0, 0, null]);
  t("C-21: o que troca de desenhista cumpre o contrato", faltasDoDesenhista(d), []);
  d.desenharCena({ n: 1 });
  d.desenharCena({ n: 2 });
  const alvo = elemento();
  await d.montar(alvo);
  t("montar refaz só o último pedido", diario, ["pixijs:montar", "pixijs:cena:2"]);
  t("em uso e sem aviso", [d.nome, d.aviso, alvo.filhos.size], ["pixijs", null, 1]);
  diario.length = 0;
  // o contexto WebGL se perde: o desenhista avisa
  let atual;
  const d2diario = [];
  const d2 = SEL.criarDesenhistaComQueda({
    preferencia: "automatico", sonda: COM_GPU, camera: CAM.criarCamera(), aoTrocar: (...a) => trocas.push(a),
    carregar: { canvas2d: async () => falso("canvas2d", d2diario), pixijs: async () => () => (atual = falso("pixijs", d2diario)()) },
  });
  d2.desenharCena({ n: 7 });
  await d2.montar(elemento());
  d2diario.length = 0;
  atual.aoPerder();
  await espera();
  await espera();
  t("perdeu o contexto: solta o PixiJS e refaz a mesa no Canvas 2D", d2diario, ["pixijs:desmontar", "canvas2d:montar", "canvas2d:cena:7"]);
  t("com o aviso", [d2.nome, d2.aviso], ["canvas2d", SEL.AVISO_SEM_ACELERACAO]);
  t("e avisa quem criou", trocas.at(-1), ["canvas2d", SEL.AVISO_SEM_ACELERACAO]);
  const d3 = SEL.criarDesenhistaComQueda({ preferencia: "automatico", sonda: COM_GPU, carregar: carregar([]), camera: CAM.criarCamera() });
  await d3.montar(elemento());
  t("fica no Canvas 2D até recarregar", d3.nome, "canvas2d");
  SEL.esquecerPerda();
}
{
  const diario = [];
  const d = SEL.criarDesenhistaComQueda({
    preferencia: "automatico", sonda: COM_GPU, carregar: carregar(diario, { falhaAoMontar: true }), camera: CAM.criarCamera(),
  });
  const alvo = elemento();
  await d.montar(alvo);
  t("PixiJS que não monta cai no Canvas 2D", [d.nome, d.aviso, alvo.filhos.size], ["canvas2d", SEL.AVISO_SEM_ACELERACAO, 1]);
}
{
  const diario = [];
  const d = SEL.criarDesenhistaComQueda({ preferencia: "canvas2d", sonda: COM_GPU, carregar: carregar(diario), camera: CAM.criarCamera() });
  const alvo = elemento();
  const primeiro = d.montar(alvo); // o React monta, desmonta e monta de novo na mesma passada
  d.desmontar();
  const segundo = d.montar(alvo);
  await Promise.all([primeiro, segundo]);
  t("remontar não deixa dois desenhistas", [diario.filter((x) => x === "canvas2d:montar").length, alvo.filhos.size], [1, 1]);
  d.desmontar();
  t("desmontar limpa a caixa", alvo.filhos.size, 0);
}

/* ---------------------------------------------------------------- 3. os encaixes */

{
  const e = ENC.criarEncaixes();
  let avisos = 0;
  e.assinar(() => avisos++);
  const icone = () => null;
  e.registrarPainel({ id: "b", titulo: "Registro", icone, ordem: 20, carregar: () => null });
  const soltar = e.registrarPainel({ id: "a", titulo: "Ordem", icone, ordem: 10, carregar: () => null, papeis: ["mestre", "jogador", "intruso"] });
  t("painéis em ordem", e.paineis().map((p) => p.id), ["a", "b"]);
  t("lado e papéis por omissão", [e.paineis()[1].lado, e.paineis()[1].papeis, e.paineis()[0].papeis], ["direito", ["mestre"], ["mestre", "jogador"]]);
  t("a lista é a mesma até alguém registrar", e.paineis() === e.paineis(), true);
  t("do papel", ENC.doPapel(e.paineis(), "jogador").map((p) => p.id), ["a"]);
  soltar();
  t("desregistrar", [e.paineis().map((p) => p.id), avisos], [["b"], 3]);
  e.registrarAcaoDaBarra({ id: "pausar", rotulo: "Pausar", icone, aoAcionar: () => {} });
  e.registrarAcaoDaBarra({ id: "pausar", rotulo: "Pausar Automação", icone, aoAcionar: () => {} });
  t("mesmo id troca o anterior", e.acoes().map((a) => a.rotulo), ["Pausar Automação"]);
  e.registrarFerramenta({ id: "medir", rotulo: "Medir", icone, criar: () => ({}) });
  t("ferramenta", [e.ferramentas().length, e.ferramentas()[0].soNoComputador], [1, false]);
  e.registrarAcaoDaBarra({ id: "importar", rotulo: "Importar Mapa", icone, soNoComputador: true, aoAcionar: () => {} });
  t("soNoComputador por omissão é falso em painel e ação, e vale quando dado", [e.paineis()[0].soNoComputador, e.acoes().find((a) => a.id === "pausar").soNoComputador, e.acoes().find((a) => a.id === "importar").soNoComputador], [false, false, true]);
  const recusa = (f) => { try { f(); return false; } catch { return true; } };
  t("recusa o incompleto", [
    recusa(() => e.registrarPainel({ id: "x", titulo: "X", icone })),
    recusa(() => e.registrarAcaoDaBarra({ id: "x", icone, aoAcionar: () => {} })),
    recusa(() => e.registrarFerramenta({ rotulo: "X", icone, criar: () => ({}) })),
  ], [true, true, true]);
}

/* ---------------------------------------------------------------- 4. as contas */

{
  const c = CAM.criarCamera();
  c.medida(800, 600);
  c.centrar(100, 100);
  c.zoom(2);
  t("tela e mundo são inversos", c.paraTela(...Object.values(c.paraMundo(37, 59))), { x: 37, y: 59 });
  const antes = c.paraMundo(10, 20);
  c.zoomEm(1.5, 10, 20);
  const depois = c.paraMundo(10, 20);
  t("zoom no cursor deixa o ponto parado", perto(antes.x, depois.x) && perto(antes.y, depois.y), true);
  c.zoom(1000);
  t("teto do zoom", c.estado.z, CAM.ZOOM_MAX);
  c.zoom(0.000001);
  t("piso do zoom", c.estado.z, CAM.ZOOM_MIN);
  c.acompanhar(() => ({ x: 5, y: 6 }));
  c.seguir("t1");
  c.mover(10, 10);
  t("arrastar solta o token seguido", c.estado.seguindo, null);
  t("enquadrar", [c.enquadrar({ x0: 0, y0: 0, x1: 1600, y1: 600 }, 0), c.estado.z, c.estado.x, c.estado.y], [true, 0.5, 800, 300]);
  t("não enquadra o vazio", c.enquadrar(null), false);
  t("pinça", CAM.pinca({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: -50, y: 10 }, { x: 150, y: 10 }), { fator: 2, centro: { x: 50, y: 10 }, dx: 0, dy: 10 });
  t("a roda aproxima e afasta, com limite", [CAM.fatorDaRoda(-100) > 1, CAM.fatorDaRoda(100) < 1, CAM.fatorDaRoda(-99999)], [true, true, 1.5]);
}

{
  const m = MAP.manifestoDaImagem(8192, 8192);
  t("a imagem de referência em três níveis", m.niveis, [{ colunas: 4, linhas: 4 }, { colunas: 2, linhas: 2 }, { colunas: 1, linhas: 1 }]);
  t("Versão para Jogadores", [MAP.nivelDosJogadores(m), MAP.nivelDosJogadores(MAP.manifestoDaImagem(4096, 3000)), MAP.nivelDosJogadores(MAP.manifestoDaImagem(16384, 100))], [1, 0, 2]);
  const tudo = { x0: 0, y0: 0, x1: 8192, y1: 8192 };
  t("de longe, só o nível reduzido", MAP.blocosVisiveis(m, tudo, 0.2).map((b) => b.nome), ["n2_0_0"]);
  t("de perto, o reduzido por baixo e os finos da tela", MAP.blocosVisiveis(m, { x0: 100, y0: 100, x1: 2100, y1: 200 }, 1).map((b) => b.nome), ["n2_0_0", "n0_0_0", "n0_1_0"]);
  t("o jogador não pede o nível cheio", MAP.blocosVisiveis(m, { x0: 0, y0: 0, x1: 10, y1: 10 }, 4, 1).map((b) => b.nivel), [2, 1]);
  t("fora da imagem não pede nada", MAP.blocosVisiveis(m, { x0: 9000, y0: 0, x1: 9100, y1: 10 }, 1), []);
  const torta = MAP.manifestoDaImagem(5000, 3000);
  const borda = MAP.blocosVisiveis(torta, { x0: 4500, y0: 2500, x1: 4600, y1: 2600 }, 1).at(-1);
  t("o bloco da borda vem recortado", [borda.nome, borda.largura, borda.altura], ["n0_2_1", 904, 952]);
  const girado = MAP.colocacaoDoMapa({ x: 0, y: 0, largura: 200, altura: 100, rotacao: 90 }, null);
  const lim = MAP.limitesDoMapa(girado);
  t("girar é em torno do centro", [lim.x0, lim.y0, lim.x1, lim.y1].map((v) => Math.round(v)), [50, -50, 150, 150]);
  const volta = MAP.retanguloNaImagem(girado, lim);
  t("e desfaz o giro", [volta.x0, volta.y0, volta.x1, volta.y1].map((v) => Math.round(v)), [0, 0, 200, 100]);
  t("sem tamanho e sem manifesto não há onde pôr", MAP.colocacaoDoMapa({ x: 0, y: 0, largura: null, altura: null }, null), null);
  const cena = { pisos: [{ id: "b", ordem: 1 }, { id: "a", ordem: 0, mapas: [] }] };
  t("piso nulo é o primeiro pela ordem", MAP.pisoDaCena(cena, null).id, "a");
  t("cena vazia não tem limite", MAP.limitesDaCena({}, cena.pisos[1]), null);
}

const quadrado = (x, y, lado) => [[x, y], [x + lado, y], [x + lado, y + lado], [x, y + lado]];
{
  const fora = quadrado(0, 0, 100);
  const buraco = quadrado(20, 20, 60);
  const ilha = quadrado(40, 40, 20);
  const longe = quadrado(300, 0, 30);
  const r = GEO.classificarAneis([ilha, buraco, longe, fora]);
  t("anel, buraco, ilha no buraco e outro anel", r.map((c) => [c.anel[0], c.buracos.length]), [[[0, 0], 1], [[300, 0], 0], [[40, 40], 0]]);
  t("anel degenerado sai", GEO.classificarAneis([[[0, 0], [1, 1]], null]), []);
  t("memória em retângulos", GEO.retangulosDaMemoria({ celulaPx: 10, faixas: [[2, 1, 3]] }), [[10, 20, 30, 10]]);
  const vista = { x0: -5, y0: -5, x1: 205, y1: 105 };
  t("grade com deslocamento, presa aos limites", GEO.linhasDaGrade({ tipo: "quadrada", celulaPx: 100, deslocX: 10, deslocY: 0 }, vista, { x0: 0, y0: 0, x1: 200, y1: 100 }, 1).verticais, [10, 110]);
  t("grade sem fim na cena vazia", GEO.linhasDaGrade({ tipo: "quadrada", celulaPx: 100 }, vista, null, 1).verticais, [0, 100, 200]);
  t("sem grade: hexagonal, livre, sem calibrar e longe demais", [
    GEO.linhasDaGrade({ tipo: "hexLinhas", celulaPx: 100 }, vista, null, 1),
    GEO.linhasDaGrade({ tipo: "livre", celulaPx: 100 }, vista, null, 1),
    GEO.linhasDaGrade({ tipo: "quadrada", celulaPx: null }, vista, null, 1),
    GEO.linhasDaGrade({ tipo: "quadrada", celulaPx: 100 }, vista, null, 0.01),
  ], [null, null, null, null]);
  const tokens = [{ id: "baixo", x: 0, y: 0, lado: 2 }, { id: "cima", x: 0, y: 0, lado: 1 }];
  t("o token de cima ganha, e o Grande pega mais longe", [GEO.tokenNoPonto(tokens, 10, 0, 100), GEO.tokenNoPonto(tokens, 80, 0, 100), GEO.tokenNoPonto(tokens, 500, 0, 100)], ["cima", "baixo", null]);
  t("tracejado", GEO.tracejar([[0, 0], [25, 0]], false, 10, 5), [[[0, 0], [10, 0]], [[15, 0], [25, 0]]]);
}

{
  const cena = normalizarCena({
    id: "c1", nome: "Cena", grade: { tipo: "quadrada", celulaPx: 100 },
    pisos: [{
      id: "p1", ordem: 0,
      paredes: [{ id: "w1", a: [0, 0], b: [10, 0], tipo: "parede" }],
      portas: [{ id: "d1", a: [0, 5], b: [10, 5], estado: "fechada" }, { id: "d2", a: [0, 9], b: [10, 9], estado: "aberta" }],
      regioes: [{ id: "r1", forma: { tipo: "retangulo", pontos: [[0, 0], [5, 5]] }, comportamento: "terrenoDificil", visivelPara: "mestre" }],
    }],
    desenhos: [
      { id: "x1", camada: "publica", forma: "traco", pontos: [[0, 0], [1, 1]], publico: "todos" },
      { id: "x2", camada: "mestre", forma: "traco", pontos: [[0, 0], [1, 1]] },
    ],
    notas: [{ id: "n1", x: 1, y: 1, titulo: "Só do Mestre" }, { id: "n2", x: 2, y: 2, titulo: "De Todos", publico: "todos" }],
  });
  const piso = cena.pisos[0];
  const ver = (papel) => {
    const r = PRI.primitivasDaCena(cena, piso, { papel });
    return [r.paredes.reduce((n, [, s]) => n + s.length, 0), r.regioes.length, r.desenhos.length, r.desenhosDoMestre.length, r.notas.length];
  };
  t("o Mestre vê paredes (a porta aberta não), regiões, desenhos e notas", ver("mestre"), [2, 1, 1, 1, 2]);
  t("o jogador não recebe nada da camada do Mestre", ver("jogador"), [0, 0, 1, 0, 1]);
  t("o espectador também não", ver("espectador"), [0, 0, 1, 0, 1]);
  const soltas = normalizarCena({ id: "c", pisos: [{ id: "p" }], notas: [{ id: "s", titulo: "Solta", publico: "todos" }, { id: "p", x: 0, y: 0, publico: "todos" }] });
  t("a nota solta não vira alfinete, nem na origem do mapa", PRI.primitivasDaCena(soltas, soltas.pisos[0]).notas.map((n) => n.id), ["p"]);
}

t("luz plena sem cor não muda nada", [COM.corDoAmbiente({ luz: "plena" }, true), COM.corDoAmbiente({ luz: "plena", cor: "#ffffff" }, false)], [null, null]);
t("escuridão de quem vê é mais escura que a do Mestre", COM.corDoAmbiente({ luz: "escuridao" }, true) < COM.corDoAmbiente({ luz: "escuridao" }, false), true);
t("a cor ambiente tinge", COM.corDoAmbiente({ luz: "plena", cor: "#8080ff" }, true), "#8080ff");
{
  const base = { id: "a", nome: "Ana", lado: 1, vida: 1, x: 0, y: 0 };
  const a = COM.assinaturaDoToken(base, 100);
  t("mover não redesenha o token", COM.assinaturaDoToken({ ...base, x: 9, y: 9 }, 100), a);
  // Desde a etapa 7 o nome e a Vida são outra camada. Sem retrato, a inicial ainda é da imagem.
  t("a Vida e o nome não redesenham a imagem do token", [{ vida: 0.5 }, { nome: "Alma" }].map((m) => COM.assinaturaDoToken({ ...base, ...m }, 100) === a), [true, true]);
  t("com retrato, nem a inicial importa", ((r) => COM.assinaturaDoToken({ ...base, retrato: r }, 100) === COM.assinaturaDoToken({ ...base, retrato: r, nome: "Bia" }, 100))({}), true);
  t("o estado, o retrato e a inicial redesenham", [{ abatido: true }, { escondido: true }, { oculto: true }, { retrato: {} }, { nome: "Bia" }]
    .every((mudanca) => COM.assinaturaDoToken({ ...base, ...mudanca }, 100) !== a), true);
}

/* ---------------------------------------------------------------- 5. blocos e aparelho */

{
  const midia = "a".repeat(64);
  const manifestos = { [midia]: MAP.manifestoDaImagem(8192, 8192) };
  const fechadas = [];
  const fonte = BLO.criarFonteDeBlocos({
    manifestos, jogadores: true, orcamento: 100,
    ler: (_, nome) => (nome === "n0_3_3" ? null : { nome }),
    decodificar: async ({ nome }) => ({ width: 5, height: 5, close: () => fechadas.push(nome) }),
  });
  const chegou = [];
  fonte.assinar({ aoChegar: (c) => chegou.push(c.split("/")[1]) });
  t("a Versão para Jogadores vem da fonte", [fonte.nivelMinimoDe(midia), fonte.ausente(midia), fonte.ausente("outra")], [1, false, true]);
  t("o primeiro pedido devolve nada e lê", fonte.obter(midia, "n2_0_0"), null);
  await espera();
  t("chegou", [chegou, Boolean(fonte.obter(midia, "n2_0_0")), fonte.bytes()], [["n2_0_0"], true, 100]);
  fonte.obter(midia, "n1_0_0");
  await espera();
  fonte.reter(new Set([`${midia}/n1_0_0`]));
  t("acima do orçamento sai o que não está na tela", [fechadas, fonte.bytes()], [["n2_0_0"], 100]);
  fonte.obter(midia, "n0_3_3");
  await espera();
  t("um bloco que falta não derruba a imagem que já apareceu", fonte.ausente(midia), false);
  fonte.encerrar();
  t("encerrar fecha tudo e para de ler", [fonte.bytes(), fonte.obter(midia, "n2_0_0"), fonte.pendentes()], [0, null, 0]);
  fonte.abrir();
  fonte.obter(midia, "n2_0_0");
  await espera();
  t("abrir volta a ler", fonte.bytes(), 100);
  const vazia = BLO.criarFonteDeBlocos({ manifestos, ler: () => null });
  vazia.obter(midia, "n2_0_0");
  await espera();
  t("nenhum bloco legível é Imagem Ausente", vazia.ausente(midia), true);
}

{
  const guardado = new Map();
  const armazem = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v), removeItem: (k) => guardado.delete(k) };
  t("sem escolha é Automático", PRE.lerPreferencia(armazem), "automatico");
  PRE.gravarPreferencia("canvas2d", armazem);
  t("a escolha fica", [PRE.lerPreferencia(armazem), [...guardado.keys()]], ["canvas2d", [PRE.CHAVE_DO_DESENHISTA]]);
  PRE.gravarPreferencia("automatico", armazem);
  t("voltar ao Automático apaga a chave", guardado.size, 0);
  guardado.set(PRE.CHAVE_DO_DESENHISTA, "lixo");
  t("valor estranho é Automático", PRE.lerPreferencia(armazem), "automatico");
  t("a nuvem pessoal não sobe a escolha (S-37)", chaveDaPessoa(PRE.CHAVE_DO_DESENHISTA), false);
  t("sem dev_vtt o mapa fica desligado", PRE.vttLigado(armazem), false);
  guardado.set("dev_vtt", "1");
  t("com dev_vtt, ligado", PRE.vttLigado(armazem), true);
  t("armazenamento bloqueado não quebra", [PRE.vttLigado({ getItem: () => { throw new Error("x"); } }), PRE.lerPreferencia({ getItem: () => { throw new Error("x"); } })], [false, "automatico"]);
}

/* ---------------------------------------------------------------- 6. o texto das fontes */

const fontes = ["telas", "ferramentas"].flatMap((pasta) => readdirSync(new URL(`${pasta}/`, VTT))
  .map((nome) => [`${pasta}/${nome}`, readFileSync(new URL(`${pasta}/${nome}`, VTT), "utf8")]));
const importsDe = (texto) => [...texto.matchAll(/^\s*(?:import|export)\b[^"'`;]*?(?:from\s*)?["']([^"']+)["']/gm)].map((m) => m[1]);
const quem = (filtro) => fontes.filter(([nome, texto]) => filtro(texto, nome)).map(([nome]) => nome);

t("só o desenhista do PixiJS importa o pixi.js", quem((x) => importsDe(x).some((i) => i === "pixi.js")), ["telas/desenhista-pixi.js"]);
t("os desenhistas só entram por import()", quem((x) => importsDe(x).some((i) => /desenhista-(canvas|pixi)/.test(i))), []);
t("nada do motor nem do modelo do Encontro", quem((x) => importsDe(x).some((i) => /(^|\/)(modelo|operacoes|redutor)(\.js)?$|\/motores\/|\/afty-[a-z-]+(\.js)?$/.test(i))), []);
t("a moldura não toca nas chaves do VTT", quem((x) => /["'`]afty_(vtt|cena)_v1:/.test(x)), []);
t("sem travessão", quem((x) => x.includes(String.fromCharCode(0x2014))), []);
t("a porta respeita a chave de aparelho", /if \(!vttLigado\(\)/.test(fontes.find(([n]) => n === "telas/MapaDoEncontro.jsx")[1]), true);
t("o pixi.js está travado na versão aprovada", JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).dependencies["pixi.js"], "8.23.0");

/* ---------------------------------------------------------------- 7. revisão visual, etapa 1A */

{
  const encontroTela = readFileSync(new URL("../telas/EncontroTela.jsx", VTT), "utf8");
  const icones = [
    ...fontes.flatMap(([, x]) => [...x.matchAll(/registrarPainel\(\{[^}]*?icone: (\w+)/g)].map((m) => m[1])),
    ...[...encontroTela.matchAll(/\bpainel\("mesa-[a-z]+", "[^"]+", (\w+)/g)].map((m) => m[1]),
  ];
  t("todos os painéis entram na conferência de ícone", icones.length, 13);
  t("cada painel tem o seu ícone", icones.filter((x, i) => icones.indexOf(x) !== i), []);
}
/* Etapa 1B: o rótulo da arma, a busca das cenas, o diálogo sem corpo e o respiro do Registro. */
{
  const ler = (n) => readFileSync(new URL(n, VTT), "utf8").replace(/\r\n/g, "\n");
  const tela = ler("../telas/EncontroTela.jsx");
  const css = ler("../encontro-g2.css");
  t("a arma tem o rótulo fora do campo", [/className="ec-rotulado ec-arma-corpo"><span>Arma Corpo a Corpo<\/span>/.test(tela), css.includes(".ec-arma-corpo {")], [true, true]);
  t("a busca das Cenas Salvas usa a caixa com a lupa", /<label className="ec-busca">\s*<Search aria-hidden="true" \/>\s*<input aria-label="Buscar Cena"/.test(tela), true);
  t("cada cena salva tem o nome na própria linha", [tela.includes('className="ec-cena-nome"'), /\.ec-cena-nome \{ flex: 1 0 100%/.test(css)], [true, true]);
  t("o diálogo sem conteúdo não desenha o corpo", /toArray\(children\)\.length > 0 && <div className="ec-dialogo-corpo">/.test(ler("../telas/pecas-encontro.jsx")), true);
  t("o respiro do Registro vence o da lista", ler("../../../../nuvem/sala-ui/sala-ui.css").includes(".sl-feed.ec-linhas { padding: 6px 10px; }"), true);
}
t("no trilho só um fica aceso", [
  ENC.acesoNoTrilho?.({}), ENC.acesoNoTrilho?.({ ferramenta: "medir" }), ENC.acesoNoTrilho?.({ somando: true }),
  ENC.acesoNoTrilho?.({ gaveta: "importar-mapa" }), ENC.acesoNoTrilho?.({ gaveta: "importar-mapa", ferramenta: "medir", somando: true }),
], ["mover", "medir", "somar", "importar-mapa", "importar-mapa"]);
{
  const de = (nome) => fontes.find(([n]) => n === nome)[1];
  const moldura = de("telas/MolduraDoMapa.jsx");
  t("os quatro botões do trilho leem o mesmo aceso", (moldura.match(/aria-pressed=\{aceso === /g) ?? []).length, 4);
  t("Névoa e Macros usam a caixa do Encontro", ["ferramentas/PainelDaNevoa.jsx", "telas/PainelDeMacros.jsx"]
    .map((n) => [(de(n).match(/type="checkbox"/g) ?? []).length, /className="ec-caixa">\s*<input type="checkbox"/.test(de(n))]), [[1, true], [1, true]]);
  t("Execuções só aparece com alguma", /\{macros\.execucoes\.length > 0 && <section aria-label="Execuções"/.test(de("telas/PainelDeMacros.jsx")), true);
  t("Avançadas tem a seta que gira", [/<summary><ChevronRight /.test(moldura), /\.vtt-avancadas\[open\] summary > svg \{ transform: rotate/.test(de("telas/vtt.css"))], [true, true]);
  t("o menu do token cresce com o rótulo", [/\.vtt-menu \{[^}]*width: max-content;/.test(de("telas/vtt.css")), /- 232/.test(moldura)], [true, false]);
}

/* ---------------------------------------------------------------- 8. revisão visual, etapa 6: Câmera Só se Precisar */

{
  const limites = { x0: 0, y0: 0, x1: 2000, y1: 1000 };
  // Tela de 400 x 300 com o centro em (500, 500), num mapa de 2000 x 1000.
  const c = (z = 1, x = 500, y = 500) => {
    const k = CAM.criarCamera();
    k.medida(400, 300);
    k.zoom(z);
    k.centrar(x, y);
    k.avisos = 0;
    k.assinar(() => { k.avisos++; });
    return k;
  };
  const mostrar = (k, x, y, opcoes) => [k.mostrar?.(x, y, opcoes), k.estado.x, k.estado.y];
  let k = c();
  t("câmera: ponto à vista não move nem avisa", [mostrar(k, 690, 640, { limites }), k.avisos], [[false, 500, 500], 0]);
  t("câmera: ponto fora vai para o centro, só no eixo que precisa", mostrar(k, 900, 500, { limites }), [true, 900, 500]);
  t("câmera: a borda do mapa segura", mostrar(c(), 1950, 20, { limites }), [true, 1800, 150]);
  t("câmera: já na borda, com o token no canto à vista, fica parada", (() => { const x = c(1, 1800, 150); return [mostrar(x, 1968, 32, { limites, raio: 32 }), x.avisos]; })(), [[false, 1800, 150], 0]);
  t("câmera: a borda do mapa cede só o que falta para o token caber", mostrar(c(1, 1800, 150), 1990, 10, { limites, raio: 32 }), [true, 1822, 128]);
  // O defeito do canto: Orc Oculto na última casa, com o anel, a ponta da vez, a barra e o nome fora do círculo.
  const volta = { cima: 26, direita: 14, baixo: 30, esquerda: 14 };
  t("câmera: anel, ponta, barra e nome cabem inteiros nos quatro cantos", [[1968, 32], [32, 32], [32, 968], [1968, 968]].map(([x, y]) => {
    const noCanto = c(1, Math.min(1800, Math.max(200, x)), Math.min(850, Math.max(150, y)));
    return mostrar(noCanto, x, y, { limites, raio: 32, volta });
  }), [[true, 1814, 124], [true, 186, 124], [true, 186, 880], [true, 1814, 880]]);
  t("câmera: a volta é da tela, e o zoom a encolhe na cena", mostrar(c(2, 1900, 75), 1968, 32, { limites, raio: 32, volta }), [true, 1907, 62]);
  t("câmera: com a volta, a folga dos painéis continua valendo", mostrar(c(1, 1900, 500), 1968, 500, { limites, raio: 32, volta, folga: { direita: 100 } }), [true, 1914, 500]);
  t("câmera: token maior que a área livre fica no meio dela", mostrar(c(), 900, 500, { limites, raio: 400 }), [true, 900, 500]);
  t("câmera: token cortado na beirada conta como fora", [mostrar(c(), 690, 500, { limites, raio: 32 })[0], mostrar(c(), 690, 500, { limites })[0]], [true, false]);
  t("câmera: a folga de cada lado conta", [
    mostrar(c(), 650, 500, { limites, folga: { direita: 100 } }), // coberto pela direita: vai para o meio da área livre
    mostrar(c(), 350, 500, { limites, folga: { direita: 100 } }),
    mostrar(c(), 500, 400, { limites, folga: { cima: 80 } }),
  ], [[true, 700, 500], [false, 500, 500], [true, 500, 360]]);
  t("câmera: com folga, a borda do mapa encosta na área livre", mostrar(c(), 1990, 500, { limites, folga: { direita: 100 } }), [true, 1900, 500]);
  t("câmera: mapa menor que a tela fica no centro", mostrar(c(0.1, 9000, 9000), 100, 100, { limites }), [true, 1000, 500]);
  t("câmera: token fora do mapa aparece mesmo assim", mostrar(c(), 3000, 500, { limites }), [true, 3000, 500]);
  t("câmera: sem limites, só centraliza", mostrar(c(), 3000, 2000), [true, 3000, 2000]);
  k = c();
  k.acompanhar(() => ({ x: 500, y: 500 }));
  k.seguir("a");
  t("câmera: mostrar o que já está à vista não solta quem ela segue", [mostrar(k, 520, 500, { limites })[0], k.estado.seguindo], [false, "a"]);
  k = c();
  k.enquadrar({ x0: 0, y0: 0, x1: 200, y1: 100 }, 0, { direita: 200 });
  t("câmera: Ver o Mapa Inteiro aceita folga por lado", [k.estado.z, k.estado.x, k.estado.y], [1, 200, 50]);
  k.enquadrar({ x0: 0, y0: 0, x1: 200, y1: 100 }, 0);
  t("câmera: sem folga, o enquadramento é o de sempre", [k.estado.z, k.estado.x, k.estado.y], [2, 100, 50]);

  const moldura = fontes.find(([n]) => n === "telas/MolduraDoMapa.jsx")[1];
  t("a vez, o Tab, o cartão da Ordem e o aviso que volta só andam se precisar, e o pedido direto centraliza", [
    (moldura.match(/mostrarToken\(t\)/g) ?? []).length, (moldura.match(/camera\.centrar\(t\.x, t\.y\)/g) ?? []).length,
  ], [4, 1]);
  t("o painel por cima do mapa e a gaveta contam como folga", moldura.includes(`direita: larguraDe('.vtt-painel[data-por-cima="sim"]'), esquerda: larguraDe(".vtt-gaveta"),`), true);
  t("os avisos do topo também contam como folga, só quando há algum", moldura.includes("cima: avisos?.offsetHeight ? avisos.offsetTop + avisos.offsetHeight : 0,"), true);
  t("o aviso que volta depois faz a câmera conferir de novo, menos se a pessoa mexeu no mapa", [
    moldura.includes("observador.observe(avisos, { childList: true, subtree: true });"), moldura.includes("performance.now() > m.ate || m.x !== x || m.y !== y || m.z !== z) return;"),
  ], [true, true]);
}

/* ---------------------------------------------------------------- 9. a vez, a seleção e a régua. Sem anel na vez desde 2026-12-25 (autor) */

{
  const marcas = (x) => MED.marcasDoToken?.({ d: 60, ...x }) ?? { arcos: [], ponta: null };
  const dentro = (m) => Math.min(...m.arcos.map((a) => a.r - a.largura / 2));
  const [so, vez, juntas] = [marcas({ selecionado: true }), marcas({ vez: true }), marcas({ vez: true, selecionado: true })];
  t("sem vez nem seleção, nada em volta do token", marcas({}), { arcos: [], ponta: null, alcance: 30, topo: 30 });
  t("a seleção é um contorno contínuo, neutro e fino, com base escura por baixo e sem ponta", [so.arcos.map((a) => [a.contorno, a.claro, Math.round((a.ate - a.de) / Math.PI * 180), a.largura <= 2 || a.contorno]), so.ponta], [[[true, false, 360, true], [false, true, 360, true]], null]);
  t("a vez é só a ponta, sem traço em volta", [vez.arcos, vez.ponta?.length, juntas.arcos], [[], 3, so.arcos]);
  t("o contorno da seleção fica por fora do token", dentro(so) >= 30, true);
  t("a ponta aponta para o token, fora dele e do contorno", [vez, juntas].map((m) => [m.ponta[2][0], m.ponta[2][1] < -m.alcance, m.ponta[0][1] < m.ponta[2][1], -m.ponta[0][1] <= m.topo]), [[0, true, true, true], [0, true, true, true]]);
  t("de longe a ponta tem no mínimo 20 px de largura", [8, 16, 24, 40].map((d) => ((p) => p[1][0] - p[0][0] >= 20)(marcas({ d, vez: true }).ponta)), [true, true, true, true]);
  t("o alcance cobre todo o contorno", [so, vez, juntas].every((m) => m.arcos.every((a) => a.r + a.largura / 2 <= m.alcance + 1e-9)), true);

  const pintores = ["telas/desenhista-canvas.js", "telas/desenhista-pixi.js"].map((n) => fontes.find(([m]) => m === n)[1]);
  t("nenhum desenhista marca a vez em âmbar", pintores.map((x) => /(vez|anelDoToken)[^\n]*cores\.aviso/.test(x)), [false, false]);
  // Marcar Como Alvo do Mestre (autor, 2026-12-25): quatro riscos para fora do contorno, em qualquer combinação.
  const riscos = (x) => { const so = marcas(x).arcos; return marcas({ ...x, alvo: true }).arcos.slice(so.length); };
  t("o alvo são quatro riscos com base escura, e nada mais muda", [riscos({}).map((a) => a.contorno), marcas({ alvo: true }).ponta], [[true, true, true, true, false, false, false, false], null]);
  t("os riscos do alvo levam a cor de destaque, e não a neutra da seleção", riscos({}).some((a) => a.claro), false);
  t("os riscos do alvo ficam fora do contorno da seleção", [25, 60, 200].flatMap((d) => [{}, { vez: true }, { selecionado: true }, { vez: true, selecionado: true }].map((x) => {
    const [r] = riscos({ d, ...x });
    return Boolean(r) && r.r - r.largura / 2 > marcas({ d, ...x }).alcance;
  })).every(Boolean), true);
  t("os dois desenhistas pintam o alvo", pintores.map((x) => [x.includes("alvo: id === s.interface.alvo"), x.includes("[...selecao, vez, alvo]")]), [[true, true], [true, true]]);
  t("os dois usam a mesma conta e a mesma caixa da régua", pintores.map((x) => [x.includes("marcasDoToken({"), x.includes("TEXTO_DA_REGUA;")]), [[true, true], [true, true]]);
  t("a opacidade de quem não é visto mora na imagem do token, e não no desenhista", pintores.map((x) => /escondido|oculto/.test(x)), [false, false]);
  t("as medidas do token são folha", /^\s*import\b|\bfrom "/m.test(fontes.find(([n]) => n === "telas/medidas-do-token.js")?.[1] ?? 'import "x"'), false);
}

/* ---------------------------------------------------------------- 10. revisão visual, etapa 7: nome e Vida na escala da tela */

{
  const mostra = (x) => MED.mostraNome?.({ casa: 24, ...x });
  t("de perto todos mostram o nome, e a casa de 40 px já é perto", [mostra({ casa: 40 }), mostra({ casa: 39.9 })], [true, false]);
  t("de longe só a vez, a seleção e o que está sob o mouse", [mostra({}), mostra({ vez: true }), mostra({ selecionado: true }), mostra({ sobre: true })], [false, true, true, true]);
  t("o nome comprido ganha reticências, e o que cabe fica inteiro", [MED.nomeCurto?.("Dhegdheer, a Devoradora", 16), MED.nomeCurto?.("Dhegdheer, a Dev", 16), MED.nomeCurto?.(null, 16)], ["Dhegdheer, a De…", "Dhegdheer, a Dev", ""]);
  const faixa = (x) => MED.faixaDoToken?.({ d: 24, casa: 24, nome: "Ana", vida: 0.5, ...x }) ?? {};
  t("a barra tem no mínimo 4 px de altura e 26 de largura, embaixo do círculo", ((b) => b && [b.altura, b.largura, b.cheio, b.topo >= 11.5])(faixa().barra), [4, 26, 13, true]);
  t("sem Vida conhecida, ou Abatido, não há barra", [faixa({ vida: null }).barra, faixa({ abatido: true }).barra], [null, null]);
  t("o nome tem no mínimo 12 px, e o da vez é maior", [{ sobre: true }, { vez: true }, { d: 72, casa: 72 }, { d: 72, casa: 72, vez: true }].map((x) => faixa(x).nome?.px), [12, 14, 13, 15]);
  t("o nome fica abaixo da barra e do contorno", [[24, true, true], [72, true, false], [72, false, true], [300, true, true], [60, false, false]].map(([d, vez, selecionado]) => {
    const f = faixa({ d, casa: Math.min(d, 72), vez, selecionado });
    return Boolean(f.nome) && f.nome.y > f.barra.base && f.nome.y > (vez || selecionado ? MED.marcasDoToken({ d, vez, selecionado }).alcance : 0);
  }), [true, true, true, true, true]);
  // O contorno da interface é pintado por cima, e por isso abre onde a barra está.
  const cruza = (arcos, b) => arcos.filter((a) => !a.contorno).some((a) => Array.from({ length: 41 }, (_, i) => a.de + ((a.ate - a.de) * i) / 40)
    .some((g) => { const [x, y] = [Math.cos(g) * a.r, Math.sin(g) * a.r]; return Math.abs(x) < b.largura / 2 && y > b.topo && y < b.base; }));
  t("nenhum contorno passa por cima da barra, em nenhum tamanho", [16, 24, 40, 72, 144, 288].map((d) => [[true, false], [false, true], [true, true]].some(([vez, selecionado]) => {
    const barra = MED.barraDoToken?.({ d, vida: 1 });
    return !barra || cruza(MED.marcasDoToken({ d, vez, selecionado, barra }).arcos, barra);
  })), [false, false, false, false, false, false]);

  const visao = (poligono) => ({ comVisao: true, area: GEO.classificarAneis(poligono) });
  const quadrado = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const tokens = [{ id: "dentro", x: 50, y: 50, nome: "D", vida: 1 }, { id: "coberto", x: 150, y: 250, nome: "C", vida: 1 }, { id: "beira", x: 150, y: 60, nome: "B", vida: 1 }];
  const ids = (extra) => [...(COM.faixasDosTokens?.({ tokens, celula: 100, z: 0.1, ...extra }) ?? new Map()).entries()].map(([id, f]) => [id, f.nome?.texto ?? null, Boolean(f.barra)]);
  // A área encosta por baixo do token coberto: de longe, o nome dele cairia no claro.
  const area = visao([quadrado(0, 0, 130, 100), quadrado(100, 301, 300, 600)]);
  t("token coberto pela névoa não deixa nome nem barra, nem na vez, selecionado ou sob o mouse", ids({ visao: area, vez: "coberto", selecao: ["coberto", "dentro"], sobre: "coberto" }).map((x) => x[0]), ["beira", "dentro"]);
  t("token no buraco da área também está coberto", ids({ visao: visao([quadrado(0, 0, 400, 400), quadrado(80, 180, 220, 320)]) }).map((x) => x[0]), ["dentro", "beira"]);
  t("sem névoa todos têm barra, e de longe só o de foco tem nome, pintado por último", ids({ visao: { comVisao: false, area: [] }, sobre: "dentro" }), [["coberto", null, true], ["beira", null, true], ["dentro", "D", true]]);

  /* A jogadora passou pela porta e a vista ainda não andou: do token dela só apareciam a seta e o contorno (autor, 2026-12-25). */
  const minha = tokens.map((x) => ({ ...x, proprio: x.id === "coberto" }));
  const deCima = (lista, v) => lista.filter((x) => COM.porCimaDaNevoa?.(x, 100, v)).map((x) => x.id);
  t("o token de quem joga fica por cima da névoa que o cobre, e o dos outros não", [deCima(minha, area), deCima(tokens, area)], [["coberto"], []]);
  t("o próprio token meio coberto também, e o que está inteiro na área fica embaixo da luz", deCima(tokens.map((x) => ({ ...x, proprio: true })), area), ["coberto", "beira"]);
  t("sem névoa ninguém passa para cima", deCima(minha, { comVisao: false, area: [] }), []);
  t("o nome e a barra do próprio token acompanham a arte", [...COM.faixasDosTokens({ tokens: minha, celula: 100, z: 0.1, visao: area, vez: "coberto" }).keys()], ["dentro", "beira", "coberto"]);

  let feitos = 0;
  const desfeitos = [];
  const nomes = COM.criarCacheDeNomes?.((texto) => ({ texto, n: ++feitos }), (v) => desfeitos.push(v.texto));
  if (nomes) { nomes.de("Ana", 12, 2); nomes.de("Ana", 12, 2); nomes.de("Bia", 12, 2); nomes.reter(new Set([nomes.de("Bia", 12, 2)])); }
  t("a imagem do nome é feita uma vez e desfeita quando sai", [feitos, desfeitos, nomes?.valores().length], [2, ["Ana"], 1]);
  const guardados = COM.criarCacheDeNomes((texto) => ({ texto }));
  for (const n of ["a", "b", "c", "d"]) guardados.de(n, 12, 2);
  guardados.reter(new Set([guardados.de("a", 12, 2)]), 2);
  t("os nomes que saíram da tela ficam prontos até a reserva, e os mais antigos saem", guardados.valores().map((v) => v.texto), ["a", "c", "d"]);

  // Mudar o zoom refaz aos poucos só quem tem o tracejado. Mudar o token refaz na hora.
  let refeitos = [];
  const cache = COM.criarCacheDeSprites((x) => { refeitos.push(x.id); return x.id; });
  const mesa = Array.from({ length: 20 }, (_, i) => ({ id: `t${i}`, nome: "T", lado: 1, x: 0, y: 0, oculto: true }));
  const quadro = (z, lista = mesa) => { refeitos = []; const falta = cache.atualizar(lista, 100, z); return [refeitos.length, falta]; };
  t("token novo é desenhado na hora, e parado nada se refaz", [quadro(0.5), quadro(0.5)], [[20, false], [0, false]]);
  const ida = [quadro(0.12)];
  while (ida.at(-1)[1] && ida.length < 50) ida.push(quadro(0.12));
  t("o zoom refaz no máximo um décimo da mesa por quadro, e termina", [Math.max(...ida.map(([n]) => n)), ida.reduce((n, [x]) => n + x, 0), ida.at(-1)[1], quadro(0.12)], [2, 20, false, [0, false]]);
  quadro(0.5);
  const aberto = mesa.map((x) => (x.id === "t19" ? { ...x, oculto: false } : x));
  t("sair de Oculto no meio do zoom aparece na hora", quadro(0.5, aberto) && refeitos.includes("t19"), true);
  const semMarca = mesa.map((x) => ({ ...x, oculto: false }));
  quadro(2, semMarca);
  t("quem os jogadores veem não se refaz com o zoom", [quadro(0.12, semMarca), quadro(0.12, semMarca)], [[0, false], [0, false]]);
  if (COM.criarFaixas) {
    const s = { camera: { estado: { x: 0, y: 0, z: 1 } }, modelo: { celula: 100 }, tokens, visao: { comVisao: false, area: [] }, sujo: {}, interface: { vez: null, selecao: [], sobre: null } };
    const faixas = COM.criarFaixas();
    const a = faixas(s);
    s.camera.estado.x = 500;
    const arrastou = faixas(s) === a;
    s.camera.estado.z = 0.5;
    const b = faixas(s);
    s.interface = { ...s.interface, sobre: "dentro" };
    t("arrastar o mapa não refaz os nomes, e o zoom e o foco refazem", [arrastou, b === a, faixas(s) === b], [true, false, false]);
  } else t("arrastar o mapa não refaz os nomes, e o zoom e o foco refazem", null, true);

  const [canvas, pixi] = ["telas/desenhista-canvas.js", "telas/desenhista-pixi.js"].map((n) => fontes.find(([m]) => m === n)[1]);
  t("nome e Vida entram depois dos tokens e antes da luz e da névoa", [
    /tokens\(false\);\s*nomesEVidas\(z, false\);\s*luzENevoa\(\);/.test(canvas), /mundo\.addChild\([^)]*camadaTokens, barras, camadaNomes\)/.test(pixi), /stage\.addChild\(mundo, spriteDeLuz, spriteDeNevoa, cima\)/.test(pixi),
  ], [true, true, true]);
  t("o próprio token coberto entra depois da névoa, nos dois desenhistas, e quem o marca é o mapa de quem joga", [
    /luzENevoa\(\);\s*tokens\(true\);\s*nomesEVidas\(z, true\);/.test(canvas), /cima\.addChild\(tokensDeCima, barrasDeCima, nomesDeCima,/.test(pixi),
    /proprio: controla\(t\.id\)/.test(readFileSync(new URL("../src/nuvem/sala-ui/MapaDoJogador.jsx", import.meta.url), "utf8")),
  ], [true, true, true]);
}

/* ---------------------------------------------------------------- 11. a arte inteira (etapa 7B) e o tracejado de quem não é visto. Sem aro de lado desde 2026-12-25 (autor) */

{
  /* Imagens feitas aqui: `dentro(x, y)` diz se o ponto, de -1 a 1 em cada eixo, é opaco. */
  const gerar = (dentro, largura = 200, altura = 200) => {
    const dados = new Uint8ClampedArray(largura * altura * 4);
    for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) if (dentro(((x + 0.5) / largura) * 2 - 1, ((y + 0.5) / altura) * 2 - 1)) dados[(y * largura + x) * 4 + 3] = 255;
    return { dados, largura, altura };
  };
  const medir = (...a) => { const g = gerar(...a); const m = RET.medirArte?.(g.dados, g.largura, g.altura); return m && [m.modo, Math.round(m.fora * 100), m.caixa && [m.caixa.x, m.caixa.y, m.caixa.largura, m.caixa.altura]]; };
  const cantos = (r) => (x, y) => { const [a, b] = [Math.max(0, Math.abs(x) - (1 - r)), Math.max(0, Math.abs(y) - (1 - r))]; return a * a + b * b <= r * r; };
  const espinhos = (x, y) => Math.hypot(x, y) <= 0.72 + 0.28 * Math.max(0, Math.cos(8 * Math.atan2(y, x))) ** 6;
  t("arte: foto opaca vira círculo", medir(() => true), ["recortada", 100, [0, 0, 200, 200]]);
  t("arte: foto retangular também", medir(() => true, 120, 200), ["recortada", 100, [0, 0, 120, 200]]);
  t("arte: a margem transparente sai da conta", medir((x, y) => Math.abs(x) < 0.7 && Math.abs(y) < 0.8), ["recortada", 100, [30, 20, 140, 160]]);
  t("arte: cantos arredondados em 10% e 25% do lado ainda são foto", [medir(cantos(0.2)), medir(cantos(0.5))].map((m) => m?.slice(0, 2)), [["recortada", 96], ["recortada", 75]]);
  t("arte: moldura redonda, vazada ou não, aparece inteira", [medir((x, y) => Math.hypot(x, y) <= 1), medir((x, y) => Math.hypot(x, y) <= 0.9 && Math.hypot(x, y) > 0.7)].map((m) => m?.slice(0, 2)), [["inteira", 0], ["inteira", 0]]);
  t("arte: figura com pontas aparece inteira", medir(espinhos)?.[0], "inteira");
  t("arte: silhueta em pé aparece inteira, com a caixa dela", medir((x, y) => (Math.hypot(x, (y + 0.7) / 1) < 0.2) || (Math.abs(x) < 0.15 + 0.15 * y && y > -0.6)), ["inteira", medir((x, y) => (Math.hypot(x, (y + 0.7) / 1) < 0.2) || (Math.abs(x) < 0.15 + 0.15 * y && y > -0.6))?.[1], [70, 10, 60, 190]]);
  t("arte: toda transparente fica com a inicial", medir(() => false), ["vazia", 0, null]);
  t("arte: brilho fraco não aumenta a caixa", (() => { const g = gerar((x, y) => Math.hypot(x, y) <= 0.5); for (let i = 3; i < g.dados.length; i += 4) if (!g.dados[i]) g.dados[i] = 100; return RET.medirArte?.(g.dados, 200, 200).caixa.largura; })(), 100);

  let leituras = 0;
  const imagem = { width: 400, height: 200 };
  const ler = () => { leituras++; return gerar((x) => Math.abs(x) < 0.5, 200, 100); };
  const [a, b] = [RET.arteDoRetrato?.(imagem, ler), RET.arteDoRetrato?.(imagem, ler)];
  t("arte: uma leitura por imagem, mesmo em dois tokens", [leituras, Boolean(a) && a === b], [1, true]);
  t("arte: a caixa volta no tamanho da imagem", a?.caixa, { x: 100, y: 0, largura: 200, altura: 200 });
  const ruim = { width: 90, height: 60 };
  const barrada = () => { leituras++; throw new Error("SecurityError"); };
  t("arte: a que não deixa ler vira círculo sem erro, e não é lida de novo", [RET.arteDoRetrato?.(ruim, barrada)?.modo, RET.arteDoRetrato?.(ruim, barrada)?.legivel, leituras], ["recortada", false, 2]);
  t("arte: sem retrato, nada", RET.arteDoRetrato?.(null, ler), null);

  const riscado = (d) => MED.tracejadoDoNaoVisto?.(d) ?? {};
  t("tracejado: 7,5% do lado, e nunca menos de 2,4 px na tela", [Math.round(riscado(72).largura / 72 * 1000), [8, 12, 18, 26, 36, 44, 60].every((d) => riscado(d).largura >= 2.4 - 1e-9)], [75, true]);
  t("tracejado: fica na beira, para dentro, com a base escura dos dois lados", [18, 72, 300].every((d) => { const x = riscado(d); return Math.abs(x.r + x.base / 2 - d / 2) < 1e-9 && x.base > x.largura; }), true);
  t("o passo do zoom só anda no token pequeno na tela", [300, 60, 59, 42, 30, 15].map((d) => MED.passoDoZoom?.(d)), [0, 0, 1, 2, 2, 4]);

  const base = { id: "a", nome: "Ana", lado: 1, x: 0, y: 0 };
  const assinatura = (m, z) => COM.assinaturaDoToken({ ...base, ...m }, 72, z);
  t("trocar de lado e mover não redesenham o token, e o zoom só o de quem não é visto", [
    assinatura({ ladoDaMesa: "inimigo" }) === assinatura({}), assinatura({ x: 9 }) === assinatura({}), assinatura({}, 1) === assinatura({}, 0.3),
    assinatura({ oculto: true }, 1) === assinatura({ oculto: true }, 3), assinatura({ oculto: true }, 1) === assinatura({ oculto: true }, 0.3),
  ], [true, true, true, true, false]);
  t("nenhuma cor de lado chega ao token do mapa", quem((x) => /aroDeste|aroDoToken|COR_DO_LADO|token\.cor\b/.test(x)), []);
  t("nem pelas duas telas", ["../telas/EncontroTela.jsx", "../../../../nuvem/sala-ui/MapaDoJogador.jsx"].map((n) => /COR_DO_LADO|coresDosLados/.test(readFileSync(new URL(n, VTT), "utf8"))), [false, false]);
}

/* ---------------------------------------------------------------- 12. revisão visual, etapa 9: os Livros no trilho */

{
  const doSite = (n) => readFileSync(new URL(`../src/${n}`, import.meta.url), "utf8");
  const [moldura, registro, painel] = ["MolduraDoMapa.jsx", "livros.js", "PainelDeLivros.jsx"].map((n) => fontes.find(([m]) => m === `telas/${n}`)?.[1] ?? "");
  const lista = (nome) => registro.match(new RegExp(`${nome}: ([^\\n]+),`))?.[1] ?? null;
  t("Livros é item do trilho nos três papéis, no celular e no Encontro Finalizado", ["lado", "papeis", "naFaixaEstreita", "soLeitura", "soNoComputador"].map(lista),
    ['"esquerdo"', '["mestre", "jogador", "espectador"]', "true", "true", null]);
  t("o painel entra pelos encaixes", /^import "\.\/livros\.js";/m.test(fontes.find(([n]) => n === "telas/paineis.js")[1]), true);
  t("na faixa estreita jogador e espectador só veem o que pede para aparecer", moldura.includes('(!estreita || papel === "mestre" || p.naFaixaEstreita)'), true);
  t("a janela do livro não entra no pedaço do mapa, nem os documentos no da moldura", [quem((x) => importsDe(x).some((i) => /PdfViewerModal|PdfFab|LivrosDoSite/.test(i))), quem((x) => importsDe(x).some((i) => /fm-docs/.test(i))), registro.includes('() => import("./PainelDeLivros.jsx")')],
    [[], ["telas/PainelDeLivros.jsx"], true]);
  t("escolher o livro abre e fecha o painel", /abrirLivro\(livro\); fechar\(\);/.test(painel), true);
  t("a moldura põe a marca na página e a tira ao sair", [/dataset\.mapaAberto = "sim";/.test(moldura), /return \(\) => \{ delete document\.documentElement\.dataset\.mapaAberto; \}/.test(moldura)], [true, true]);
  const app = doSite("App.jsx");
  t("o botão flutuante só some pelo envoltório, e nunca desmonta", [
    /:root\[data-mapa-aberto\] \.botao-dos-livros \{ display: none; \}/.test(doSite("home/biblioteca-publica.css")),
    app.includes("        <LivrosDoSite />"), app.includes("PdfFab"),
  ], [true, true, false]);
  t("o envoltório só tem o botão", (await import("node:fs")).existsSync(new URL("../src/home/LivrosDoSite.jsx", import.meta.url)) && doSite("home/LivrosDoSite.jsx").includes('<div className="botao-dos-livros"><PdfFab /></div>'), true);
  const L = await import("../src/home/livro-aberto.js").catch(() => null);
  const vistos = [];
  const doc = { id: "x", label: "X", file: "/x.pdf" };
  const parar = L?.assinarLivro(() => vistos.push(L.livroAberto()));
  L?.abrirLivro(doc);
  L?.abrirLivro(doc);
  L?.abrirLivro(null);
  parar?.();
  L?.abrirLivro(doc);
  t("cada escolha é um pedido novo, que restaura o minimizado, e fechar limpa", [vistos.length, vistos[0]?.id, vistos[0] !== vistos[1], vistos[2]], [3, "x", true, null]);
}

/* ---------------------------------------------------------------- 13. revisão visual, etapa 10: o Menu do Site só com ícones */

{
  const doSite = (n) => readFileSync(new URL(`../src/${n}`, import.meta.url), "utf8").replaceAll("\r", "");
  const css = doSite("home/biblioteca-publica.css");
  const [, media, regra] = css.match(/@media ([^{]+) \{\n {2}\.biblioteca-publica:has\(> \.biblioteca-painel-encontros > (\.ec-raiz\[[^)]+)\) \{\n {4}--central-menu-largura: 68px;/) ?? [];
  t("a coluna de 68 px vale em qualquer largura de computador", [media, regra], ["(min-width: 761px)", '.ec-raiz[data-menu-do-site="icones"]']);
  const tela = doSite("systems/afty/encontros/telas/EncontroTela.jsx");
  t("ela vale com o mapa em qualquer momento, e na luta sem mapa só até 1399 px, como antes", [
    tela.includes('data-menu-do-site={noMapa || (encontro.status === "ativo" && larguraMedia) ? "icones" : undefined}'),
    tela.includes('const larguraMedia = useCelular("(max-width: 1399px)");'),
  ], [true, true]);
  const barra = doSite("home/BarraLateralSite.jsx");
  t("cada ícone do menu tem a dica com o nome", [
    barra.includes("href={href} title={rotulo}"), barra.includes("title={`${rotulo}, Destino a Definir`}"), /<a [^>]*title="Início">/.test(doSite("home/MarcaFichaFm.jsx")),
    /title=\{rotulo\}\s*aria-label=\{rotulo\}/.test(doSite("nuvem/ContaNuvem.jsx")),
  ], [true, true, true, true]);
  t("o menu da conta abre por cima do mapa", /:root\[data-mapa-aberto\] \.biblioteca-publica > \.barra-lateral-site \{ z-index: 42; \}/.test(css), true);
}

/* ---------------------------------------------------------------- 14. revisão visual, etapa 11: a moldura flutuante */

{
  const texto = (n) => (fontes.find(([m]) => m === `telas/${n}`)?.[1] ?? "").replaceAll("\r", "");
  const moldura = texto("MolduraDoMapa.jsx");
  const guardado = new Map();
  const armazem = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v), removeItem: (k) => guardado.delete(k) };
  const quebrado = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
  t("moldura: sem a chave vale a Flutuante", PRE.lerMoldura?.(armazem), "flutuante");
  PRE.gravarMoldura?.("flutuante", armazem);
  t("moldura: a escolha fica", [PRE.lerMoldura?.(armazem), [...guardado.entries()]], ["flutuante", [["afty_mapa_moldura_aparelho_v1", "flutuante"]]]);
  PRE.gravarMoldura?.("fixa", armazem);
  PRE.gravarMoldura?.("lixo", armazem);
  t("moldura: a Fixa fica escrita na chave e vale, e valor estranho não entra", [[...guardado.values()], PRE.lerMoldura?.(armazem)], [["fixa"], "fixa"]);
  guardado.set("afty_mapa_moldura_aparelho_v1", "lixo");
  t("moldura: valor estranho e armazenamento bloqueado são a Flutuante", [PRE.lerMoldura?.(armazem), PRE.lerMoldura?.(quebrado), PRE.gravarMoldura?.("fixa", quebrado)], ["flutuante", "flutuante", undefined]);
  t("moldura: Avançadas escreve a escolha antes de trocar a tela, e a Fixa segue na lista", [
    /aoEscolherMoldura=\{\(valor\) => \{\s*gravarMoldura\(valor\);\s*setMoldura\(valor\);/.test(moldura), moldura.includes('const OPCOES_DE_MOLDURA = [["fixa", "Fixa"], ["flutuante", "Flutuante"]];'),
  ], [true, true]);
  t("moldura: todos os papéis e todos os tamanhos, e com ela desligada a faixa continua na raiz", [
    moldura.includes('useArranjo(raizRef, moldura === "flutuante", noToque, Boolean(aoLugarDaBarra))'), moldura.includes("const flutuante = Boolean(arranjo);") && moldura.includes('const emIlhas = flutuante && !noCelular;'),
    moldura.includes('data-faixa={flutuante ? undefined : faixa} data-moldura={flutuante ? "flutuante" : undefined} data-barra={comBarra ? "sim" : undefined}'),
  ], [true, true, true]);
  t("moldura: há um palco só, que não troca de elemento", (moldura.match(/className="vtt-palco"/g) ?? []).length, 1);
  t("moldura: a raiz não vira contêiner, que prenderia a folha e a dica", /container(-type|-name)?\s*:/.test(texto("vtt.css")), false);

  const em = (largura, altura, dedo = false) => ARR.arranjar?.({ largura, altura, dedo }) ?? {};
  // Cada limite da seção 9.2, um pixel antes e nele.
  const doisLados = (campo, de, ate) => [em(...de)[campo], em(...ate)[campo]];
  t("arranjo: celular é menos de 640 de largura ou de 560 de altura", [doisLados("leiaute", [639, 900], [640, 900]), doisLados("leiaute", [1200, 559], [1200, 560])], [["celular", "ilhas"], ["celular", "ilhas"]]);
  t("arranjo: 1360, 1240 e 900 de largura", [
    doisLados("turnoInteiro", [1359, 900], [1360, 900]), doisLados("painelAcima", [1239, 900], [1240, 900]), doisLados("painel", [899, 900], [900, 900]), doisLados("salaInteira", [899, 900], [900, 900]),
  ], [[false, true], [true, false], ["baixo", "lado"], [false, true]]);
  t("arranjo: duas colunas de 740 a 899, e o nome da cena a partir de 700", [
    doisLados("duasColunas", [739, 900], [740, 900]), doisLados("duasColunas", [899, 900], [900, 900]), doisLados("nomeDaCena", [699, 900], [700, 900]),
  ], [[false, true], [true, false], [false, true]]);
  t("arranjo: 660 de altura no trilho, e 620 ou 720 no toque na câmera", [
    doisLados("trilhoInteiro", [1200, 659], [1200, 660]), doisLados("cameraInteira", [1200, 619], [1200, 620]), doisLados("cameraInteira", [1200, 719, true], [1200, 720, true]),
  ], [[false, true], [false, true], [false, true]]);

  /* 11B: o trilho. Os itens de verdade se registram em arquivos que o Node não abre, então a forma deles é lida do texto. */
  const tela = readFileSync(new URL("../telas/EncontroTela.jsx", VTT), "utf8").replaceAll("\r", "");
  const ferramentas = ["medir", "area", "desenhar", "nota", "ping", "paredes", "luzes", "nevoa"].map((id) => ({ id, soNoComputador: ["paredes", "luzes", "nevoa"].includes(id) }));
  const importar = { id: "importar-mapa", ordem: 20, soNoComputador: true, raro: /raro: true/.test(texto("importacao.js")) };
  const livros = { id: "livros", ordem: Number(texto("livros.js").match(/ordem: (\d+)/)[1]) };
  const daCena = [...tela.matchAll(/daCena\("([a-z-]+)"/g)].map((m) => ({ id: m[1], lugar: "trilho", raro: true }));
  const barra = [...tela.matchAll(/\bacao\("([a-z-]+)"/g)].map((m) => ({ id: m[1], lugar: "turno" }));
  const trilho = (x) => {
    const r = ARR.itensDoTrilho?.({ ferramentas, paineis: [importar, livros], acoes: [...barra, ...daCena], ...x });
    return r && [r.grupos.map((g) => g.map((i) => i.id)), r.mais.map((i) => i.id)];
  };
  const soFerramentas = ["mover", "medir", "area", "desenhar", "nota", "ping", "paredes", "luzes", "nevoa"];
  t("trilho: 15 itens em três grupos, com os Livros no fim, e nada da ilha do turno", trilho({}), [[[...soFerramentas, "importar-mapa"], ["mesa-cenas", "mesa-grade", "mesa-regioes", "mesa-macros"], ["livros"]], []]);
  t("trilho: sem altura, os cinco raros vão para o Mais, e nenhum some", trilho({ inteiro: false }), [[soFerramentas, ["livros"]], ["importar-mapa", "mesa-cenas", "mesa-grade", "mesa-regioes", "mesa-macros"]]);
  t("trilho: no toque entra Selecionar Vários e sai o que só funciona no computador", trilho({ dedo: true, podeSomar: true })?.[0], [["mover", "somar", "medir", "area", "desenhar", "nota", "ping"], ["mesa-cenas", "mesa-grade", "mesa-regioes", "mesa-macros"], ["livros"]]);
  t("trilho: no Finalizado as Cenas Salvas ficam, e Regiões e Macros somem", [
    trilho({ acoes: daCena.slice(0, 1) })?.[0][1], tela.includes("visivel: (api) => !!mesaDe(api)?.[fazer], aoAcionar"),
    tela.includes("regioes: !finalizado && piso ? () => setEditarRegioes(true) : null,"), tela.includes("macros: finalizado ? null : () => setMacrosAbertas(true),"), /cenasSalvas: \(\) => aoAbrirBiblioteca\(selecaoViva\),/.test(tela),
  ], [["mesa-cenas"], true, true, true, true]);
  t("trilho: na moldura fixa os três continuam na barra da cena, uma vez só", [
    moldura.includes('acoes.filter((a) => a.lugar !== "trilho").map((a) => botaoDeAcao(a, comNome))'), /\{!ilhas && \(\s*<>\s*<button [^\n]*>Cenas Salvas<\/button>[^]*?Regiões<\/button>\}[^]*?Macros<\/button>\}\s*<\/>\s*\)\}/.test(tela),
    moldura.includes('typeof controlesDaCena === "function" ? controlesDaCena(flutuante) : controlesDaCena'),
  ], [true, true, true]);
  /* 11C: a ilha do turno, lida do que a tela registra. Fora da luta somem as que só valem nela. */
  const registradas = [...tela.matchAll(/\bacao\("([a-z-]+)", "[^"]+", \w+, (\d+), "\w+"(, true)?(?:, \{ ([^}]*) \})?\)/g)]
    .map(([, id, ordem, naLuta, extra = ""]) => ({ id, ordem: Number(ordem), naLuta: Boolean(naLuta), raro: /raro: true/.test(extra), ordemNaIlha: Number(extra.match(/ordemNaIlha: (\d+)/)?.[1]) || undefined }))
    .concat({ id: "mesa-config", ordem: 50, raro: /ordem: 50, papeis: \["mestre"\], raro: true,/.test(tela) });
  const turno = (x) => { const r = ARR.itensDoTurno?.({ acoes: [...registradas, ...daCena], pausa: true, ...x }); return r && [r.itens.map((i) => i.id), r.mais.map((i) => i.id)]; };
  const foraDaLuta = [...registradas.filter((a) => !a.naLuta), ...daCena];
  t("turno: na luta, os seis na ordem da maquete, com Encerrar por último", turno({}), [["mesa-lista", "mesa-reforcos", "pausa", "mesa-rodada", "mesa-config", "mesa-encerrar"], []]);
  t("turno: em 1359 os três últimos vão para o Mais, e em 1360 não", [1359, 1360].map((l) => turno({ inteiro: em(l, 900).turnoInteiro })?.[1]), [["mesa-rodada", "mesa-config", "mesa-encerrar"], []]);
  t("turno: Planejando e Finalizado só têm o que vale fora da luta, sem um Mais de um item só", [turno({ acoes: foraDaLuta, inteiro: false }), turno({ acoes: foraDaLuta, pausa: false, inteiro: false })], [[["mesa-lista", "pausa", "mesa-config"], []], [["mesa-lista", "mesa-config"], []]]);
  t("turno: o que a câmera perde por falta de altura vai para o Mais dele", turno({ cameraInteira: false })?.[1], ["vez", "seguir"]);

  t("câmera: os cinco botões num lugar só, e o quinto é Seguir Token", ["Aproximar", "Afastar", "Ver o Mapa Inteiro", "Centralizar na Vez", "Seguir Token"].map((n) => (moldura.match(new RegExp(`<BotaoDeIcone [^\\n]*rotulo="${n}"`, "g")) ?? []).length), [1, 1, 1, 1, 1]);
  /* 11D: cada controle da barra antiga mora em uma ilha só. As ilhas são trechos do arquivo da moldura. */
  const trecho = (de) => { const i = moldura.indexOf(de); return i < 0 ? "" : moldura.slice(i, moldura.indexOf("\n  );", i)); };
  const deCima = trecho("const ilhasDeCima = flutuante && (");
  const [cena = "", sala = ""] = deCima.split('aria-label="Sala"');
  const ilhas = { cena, sala, turno: trecho("const ilhaDoTurno = turno && ("), trilho: trecho("const ilhaDoTrilho = trilho && (") };
  const ondeEsta = (x) => Object.entries(ilhas).flatMap(([n, tx]) => Array(tx.split(x).length - 1).fill(n));
  t("ilhas: cada controle da barra antiga está em uma ilha, uma vez só", ["{voltar}", "&& nome}", "{controles}", "{botoesDaSala}", "{botaoPrincipal}", "{turno.itens.map(botaoDaIlha)}", "{rodada}", "Vez de"].map(ondeEsta),
    [["cena", "cena"], ["cena"], ["cena"], ["sala"], ["turno"], ["turno"], ["turno"], ["turno"]]);
  t("ilhas: na flutuante a barra antiga não é montada, e na fixa os controles continuam fora dela", [/\{!flutuante && \(\s*<header className="vtt-topo">/.test(moldura), moldura.includes("{!flutuante && controles}")], [true, true]);
  t("ilhas: sem botões da Sala não sobra uma ilha vazia, e o painel sobe", [moldura.includes('{botoesDaSala && !noCelular && <section className="vtt-ilha vtt-sala" aria-label="Sala">{botoesDaSala}</section>}'), texto("vtt.css").includes(".vtt-sala:empty { display: none; }") && texto("vtt.css").includes(':not(:has(.vtt-sala:not(:empty))) :is(.vtt-coluna, .vtt-painel) { --vtt-sobe:'), tela.includes("acoesDaSala={sala?.acoesTopo ?? acoesSala}")], [true, true, true]);
  t("ilhas: Piso só com mais de um, e Desfazer só com movimento a desfazer, nas duas molduras", [tela.includes("{pisos.length > 1 && ("), /\{!finalizado && ultimoMovimento && \(ilhas\s*\? <button [^\n]*aria-label="Desfazer Movimento" title="Desfazer Movimento"[^\n]*\s*: <button [^\n]*>Desfazer Movimento<\/button>\)\}/.test(tela)], [true, true]);
  t("avisos: os da tela vão para a camada do mapa só com as ilhas, e Sem Conexão não aparece duas vezes", [
    tela.includes("{lugarDosAvisos ? createPortal(avisos, lugarDosAvisos) : avisos}"), moldura.includes("{flutuante && aoLugarDosAvisos && <div ref={aoLugarDosAvisos}"), tela.includes("{!avisosNoMapa && sala?.semConexao && !finalizado && <Aviso>"),
  ], [true, true, true]);
  t("ilhas: o fundo é opaco com as duas chaves de moldura ligadas", ((css) => [/\.vtt-ilha \{[^}]*background: var\(--afty-card\);/.test(css), /\.vtt-rodape > \* \{[^}]*background: var\(--afty-card\);/.test(css), /\.ec-aviso \{ background: color-mix\(in oklab, var\(--afty-aviso\) 10%, var\(--afty-card\)\); \}/.test(css)])(texto("vtt.css")), [true, true, true]);
  /* 11E: a folga. As ilhas são retângulos num mapa de 1400 x 860, como na maquete. */
  const caixa = (left, top, w, h, extra) => ({ left, top, right: left + w, bottom: top + h, ...extra });
  const area = caixa(0, 0, 1400, 860);
  const deCena = caixa(12, 12, 446, 48), daSala = caixa(1140, 12, 248, 48), noTrilho = caixa(12, 72, 48, 564), noTurno = caixa(432, 800, 536, 48), naCamera = caixa(1340, 640, 48, 208);
  const painel = (h) => caixa(992, 72, 340, h, { cresce: true });
  const cartao = caixa(68, 72, 280, 200, { lado: "esquerda", passageira: true });
  const folga = (ilhas, a = area) => ((f) => f && [f.cima, f.direita, f.baixo, f.esquerda])(ARR.folgaDasIlhas?.(a, ilhas));
  const base = [deCena, daSala, noTrilho, noTurno, naCamera];
  t("folga: sem ilha nenhuma, nada", folga([]), [0, 0, 0, 0]);
  t("folga: cada ilha conta no lado em que está", [folga([deCena]), folga([noTrilho]), folga([noTurno]), folga([naCamera]), folga(base)], [[60, 0, 0, 0], [0, 0, 0, 60], [0, 0, 60, 0], [0, 60, 0, 0], [60, 60, 60, 60]]);
  t("folga: o painel conta à direita, com muita ou pouca coisa dentro", [folga([...base, painel(776)]), folga([...base, painel(120)])], [[60, 408, 60, 60], [60, 408, 60, 60]]);
  t("folga: o cartão ao lado do trilho conta à esquerda, e avisos e barra de grupo em cima e embaixo", [folga([...base, cartao]), folga([...base, caixa(68, 72, 1264, 40), caixa(68, 730, 1264, 62)])], [[60, 60, 60, 348], [112, 60, 130, 60]]);
  const estreito = caixa(0, 0, 768, 1024);
  t("folga: o painel que desceu conta embaixo, pelo lugar e não pelo nome", folga([caixa(12, 12, 446, 48), caixa(12, 72, 48, 564), caixa(68, 574, 632, 374, { cresce: true })], estreito), [60, 0, 450, 60]);
  t("folga: com menos de 160 px livres o cartão da ferramenta sai da conta, e com 160 fica", [159, 160].map((livre) => folga([noTrilho, cartao, caixa(348 + livre, 72, 1400 - 348 - livre, 700, { cresce: true })])?.[3]), [60, 348]);
  t("folga: o cartão baixo e curto continua contando à esquerda, nunca embaixo", folga([caixa(68, 540, 280, 168, { lado: "esquerda", passageira: true })], caixa(0, 0, 956, 768)), [0, 0, 0, 348]);
  t("folga: peça de tamanho zero não conta", folga([caixa(68, 792, 1264, 0), caixa(0, 0, 0, 0)]), [0, 0, 0, 0]);

  const camera = (f) => { const c = CAM.criarCamera(); c.medida(1000, 800); let avisos = 0; c.assinar(() => { avisos += 1; }); if (f) c.guardarFolga?.(f); return { c, avisos: () => avisos, onde: (x, y) => ((p) => [p.x, p.y].map(Math.round))(c.paraTela(x, y)) }; };
  const cobre = { cima: 100, direita: 300, baixo: 60, esquerda: 60 }; // o meio livre é (380, 420), e o da tela (500, 400)
  const fazer = {
    centrar: (k) => { k.c.centrar(700, 700); return k.onde(700, 700); },
    seguir: (k) => { k.c.acompanhar(() => ({ x: 700, y: 700 })); k.c.seguir("a"); return k.onde(700, 700); },
    enquadrar: (k) => { k.c.enquadrar({ x0: 0, y0: 0, x1: 2000, y1: 2000 }); return k.onde(1000, 1000); },
    mostrar: (k) => { k.c.mostrar(5000, 5000); return k.onde(5000, 5000); },
  };
  t("câmera: os quatro movimentos usam o meio da tela sem folga, e o meio da área livre com ela", Object.values(fazer).map((f) => [f(camera()), f(camera(cobre))]), Array(4).fill([[500, 400], [380, 420]]));
  t("câmera: guardar a folga não anda nem avisa, e o menu do token continua aberto", (() => { const k = camera(); k.c.guardarFolga?.(cobre); return [Boolean(k.c.guardarFolga), k.avisos(), k.c.estado.x, k.c.estado.y]; })(), [true, 0, 0, 0]);
  t("câmera: seguindo um token, a folga nova o traz ao meio e avisa uma vez, e a mesma folga não", (() => { const k = camera(); k.c.acompanhar(() => ({ x: 700, y: 700 })); k.c.seguir("a"); const antes = k.avisos(); k.c.guardarFolga?.(cobre); k.c.guardarFolga?.({ ...cobre }); return [k.onde(700, 700), k.avisos() - antes]; })(), [[380, 420], 1]);
  t("câmera: o zoom dos botões deixa parado o meio livre, e o da roda o ponto do mouse", (() => { const k = camera(cobre); k.c.centrar(700, 700); k.c.zoom(2); const a = k.onde(700, 700); const p = k.c.paraMundo(100, 200); k.c.zoomEm(1.5, 100, 200); return [a, k.onde(p.x, p.y)]; })(), [[380, 420], [100, 200]]);
  t("câmera: seguindo um token, nenhum zoom o tira do meio livre", (() => { const k = camera(cobre); k.c.acompanhar(() => ({ x: 700, y: 700 })); k.c.seguir("a"); k.c.zoom(2); const a = k.onde(700, 700); k.c.zoomEm(0.4, 10, 10); return [a, k.onde(700, 700)]; })(), [[380, 420], [380, 420]]);
  t("câmera: o desenho e o menu continuam vendo a tela inteira", (() => { const k = camera(cobre); const v = k.c.visiveis(); return [k.c.tamanho(), v.x1 - v.x0, v.y1 - v.y0]; })(), [{ largura: 1000, altura: 800 }, 1000, 800]);
  t("câmera: a moldura usa a medida das ilhas, e ao voltar para a fixa a folga some", [moldura.includes('dataset.moldura === "flutuante" ? medirFolga(raizRef.current) : {'), texto("usar-ilhas.js").includes("camera.guardarFolga(SEM_FOLGA);")], [true, true]);
  t("ilhas: a ficha da 2.5.2 com nome longo não passa do painel", /\[data-moldura="flutuante"\] :is\(\.ec-p252, \.ec-p252 \.ec-secao\) \{ grid-template-columns: minmax\(0, 1fr\); \}/.test(texto("vtt.css")), true);
  t("ficha: no painel baixo da flutuante o cabeçalho do jogador não gruda, e a parte pedida vai para o começo", [
    /\[data-moldura="flutuante"\]\[data-arranjo~="painel-baixo"\] \.vtt-painel \.afty-ficha \.afty-cabecalho \{ position: static; \}/.test(texto("vtt.css")),
    /getComputedStyle\(topo\)\.position === "static";\s*\(\(solto \? null : ficha\) \?\? el\)\.scrollIntoView\(/.test(readFileSync(new URL("../src/systems/afty/encontros/telas/parte-da-ficha.js", import.meta.url), "utf8")),
  ], [true, true]);
  /* Etapa 12: os ícones dos painéis e o cartão da Ordem. */
  t("coluna: na flutuante as abas são ícones em pé, cada um com nome e dica, e o botão Painel não existe", [
    moldura.includes("{emIlhas && abas(true)}"), moldura.includes('aria-orientation={coluna ? "vertical" : undefined}'),
    moldura.includes("title={coluna && a.motivo ? `${a.titulo}: ${a.motivo}` : a.motivo ?? a.titulo}"), moldura.includes("aria-label={coluna || a.soIcone ? a.titulo : undefined}"), deCima.length > 0 && !deCima.includes("botaoPainel"),
  ], [true, true, true, true, true]);
  t("coluna: o ícone do painel aberto o fecha, e o foco volta ao ícone de quem estava aberto", [
    moldura.includes("coluna && id === idDireito ? fecharDireito() : escolherAba(id)"), moldura.includes("useFocoNaColuna(raizRef, emIlhas, idDireito);"),
    texto("usar-ilhas.js").includes('`.vtt-coluna [data-aba="${CSS.escape(antes)}"]`'),
  ], [true, true, true]);
  t("coluna: com o painel fechado o Tab ainda chega a um ícone, e as setas para cima e para baixo andam entre eles", [
    moldura.includes("const noTab = ativa ?? livre(focada) ?? abas.find((a) => !a.motivo)?.id;"), moldura.includes("tabIndex={noTab === a.id ? 0 : -1}"),
    /ArrowDown/.test(moldura) && /ArrowUp/.test(moldura), moldura.includes("if (ativa) aoEscolher(alvo.id);"),
  ], [true, true, true, true]);
  t("coluna: a marca de câmera curta sai no limite de altura da câmera", [[1200, 619], [1200, 620], [1200, 719, true], [1200, 720, true]].map((x) => ARR.marcasDoArranjo(em(...x)).split(" ").includes("camera-curta")), [true, false, true, false]);
  t("painel: a Ficha larga só termina acima da ilha do turno quando as duas dividem a mesma largura", [1024, 1240, 1440, 1920].map((l) => {
    const direita = l - 56, larga = l < 1240 ? 430 : 560;
    return ARR.cruzaNaLargura?.({ left: direita - larga, right: direita }, { left: l / 2 - 250, right: l / 2 + 250 });
  }), [true, true, true, false]);
  t("painel: o vão de 8 px entre as peças conta", [7, 8].map((v) => ARR.cruzaNaLargura?.({ left: 500 + v, right: 900 }, { left: 0, right: 500 })), [true, false]);
  const luta = readFileSync(new URL("../telas/LutaDoMestre.jsx", VTT), "utf8").replaceAll("\r", "");
  t("Ordem: na flutuante a contagem e a caixa de todos vão para o cabeçalho do cartão, e a lista rola até a vez", [
    moldura.includes("lugarDoTopo={flutuante ? topoDoPainel : null}"), luta.includes("lugarDoTopo ? createPortal(resumo, lugarDoTopo) : ("), /if \(lugarDoTopo\) lista\.current\?\.querySelector\("\[data-vez\]"\)/.test(luta),
    (luta.match(/aria-label="Selecionar Todos com Ficha"/g) ?? []).length,
  ], [true, true, true, 1]);
  t("Ordem: cada Visão tem um ícone só dela no cartão, e no mapa o personagem não ganha nenhum", [
    new Set(Object.values(DADOS.VISAO_ICONE)).size, Object.keys(DADOS.VISAO_ICONE).join(), /\.vtt-painel \.ec-fila-meta > \.ec-marca \{ order: 1; \}/.test(texto("vtt.css")),
  ], [4, "oculta,nome,barra,aberta", true]);
  t("Ordem: as barras reservam o lugar do maior PV e do maior PE da lista", [
    DADOS.larguraDosNumeros?.([{ pv: 34, pvMax: 34, pe: 6, peMax: 8 }, { pv: 1240, pvMax: 1980 }]), DADOS.larguraDosNumeros?.([{ pv: 34, pvMax: 34, pvTemp: 12 }])?.["--ec-num-pv"],
  ], [{ "--ec-num-pv": "calc(8.35ch)", "--ec-num-pe": "calc(2.80ch)" }, "calc(4.65ch + 3ch + 4px)"]);
  /* Etapa 13: o cartão junto da ferramenta. */
  const nevoa = readFileSync(new URL("ferramentas/nevoa.js", VTT), "utf8").replaceAll("\r", ""), geo = readFileSync(new URL("ferramentas/paredes-e-luzes.js", VTT), "utf8").replaceAll("\r", "");
  t("cartão: a Névoa tem um, Paredes e Luzes dividem outro, e na flutuante nenhum dos dois é ícone da coluna", [
    nevoa.includes('ferramentas: ["nevoa"]'), geo.includes('ferramentas: ["paredes", "luzes"], aoEscolher: assinarEscolha'), moldura.includes("daDireita.filter((p) => !p.soNoCartao && (!emIlhas || !p.ferramentas))"),
    moldura.includes("(emIlhas && ferramenta && daDireita.find((p) => p.ferramentas?.includes(ferramenta.id))) || null"),
  ], [true, true, true, true]);
  // Autor, 2026-12-25: as opções da Área e do Desenhar estavam escondidas na coluna da direita.
  const registro = readFileSync(new URL("ferramentas/painel.js", VTT), "utf8");
  t("cartão: a Área e o Desenhar têm o deles, nunca como aba, e no celular ele abre na folha ao escolher a ferramenta", [
    /ferramentas: \["area", "desenhar"\],\s*soNoCartao: true,\s*soLeitura: true/.test(registro),
    moldura.includes("const com = opcoesDoCelular(id); if (com && !com.aVista) abrirOpcoes(); else fecharFolha();"), moldura.includes('opcoes && opcoesNaFolha ? "opcoes" : '),
    moldura.includes("opcoesFora={flutuante}"),
  ], [true, true, true, true]);
  t("o aviso da ferramenta sai com os avisos do mapa, e não só no painel", moldura.includes("{flutuante && avisoDaFerramenta && ("), true);
  t("cartão: o título segue a ferramenta, e fechar só o esconde, com os Livros e o Importar Mapa na mesma camada do Voltar", [
    moldura.includes('<aside className="vtt-gaveta" aria-label={ferramenta.rotulo} hidden={!cartaoAberto}>'), texto("vtt.css").includes(".vtt-gaveta[hidden] { display: none; }"),
    /useDuasCamadas\(\s*\[!abreEmFolha && !colunaFixa && \(Boolean\(idDireito\) \|\| salaAberta\), \(\) => \(salaAberta \? painelDaSala\.fechar\(\) : fecharDireito\(\)\)\],\s*\[!abreEmFolha && \(Boolean\(painelEsquerdo\) \|\| cartaoAberto\),/.test(moldura),
  ], [true, true, true]);
  t("Voltar: fecha o último que abriu, painel ou cartão, seja qual for a ordem", (() => {
    if (!ARR.ordemDasCamadas) return null;
    const passos = [[true, false], [true, true], [false, true], [true, true], [false, false]];
    let o = []; return passos.map((p) => (o = ARR.ordemDasCamadas(o, p)).join());
  })(), ["0", "0,1", "1", "1,0", ""]);
  t("cartão: a escolha de outro piso ou de outra cena não vale neste", (() => {
    const pisoDe = (id) => ({ id, luzes: [{ id: "a" }], paredes: [], portas: [] }), sel = { selecionado: { cenaId: "c", pisoId: "p", grupo: "luzes", id: "a" } };
    return geo.includes("aoEscolher: assinarEscolha") && [["c", "p"], ["c", "q"], ["d", "p"]].map(([c, p]) => Boolean(GEOM.selecaoDaGeometria({ cena: { id: c }, piso: pisoDe(p) }, sel)));
  })(), [true, false, false]);
  t("cartão: trocar de piso ou de cena larga a luz escolhida e o Vincular armado, e ficar no mesmo piso não", [["c", "p"], ["c", "q"], ["d", "p"]].map(([c, p]) => {
    const e = GEOM.estadoDaGeometria({}); e.mudar({ selecionado: { cenaId: "c", pisoId: "p", grupo: "luzes", id: "a" }, vincular: true });
    GEOM.largarDeOutroPiso?.(e, { cena: { id: c }, piso: { id: p } });
    return [e.ler().selecionado?.id ?? null, e.ler().vincular];
  }), [["a", true], [null, false], [null, false]]);
  t("cartão: escolher a ferramenta não fecha o painel da direita, e o botão dela reabre o cartão fechado", [
    (moldura.match(/const botaoDeFerramenta = [^]*?\n {2}\);/)?.[0] ?? "").includes("if (ferramentaId === f.id && cartaoFechado === f.id) setCartaoFechado(null);"),
    /setPainelAberto|fecharDireito/.test(moldura.match(/const botaoDeFerramenta = [^]*?\n {2}\);/)?.[0] ?? "fecharDireito"),
  ], [true, false]);
  t("cartão: o Esc fecha o cartão antes de largar a ferramenta", moldura.indexOf("else if (cartaoAberto) fecharCartao();") > 0 && moldura.indexOf("else if (cartaoAberto) fecharCartao();") < moldura.indexOf("else if (ferramenta) setFerramentaId(null);"), true);
  t("cartão: o título desce até a altura do botão, e nunca passa do alto livre", [[400, 72], [90, 72], [400, 390]].map(([m, l]) => ARR.descidaDoCartao?.(m, l)), [301, 0, 0]);
  t("cartão: o bico aponta para o botão, e some quando ele não está ao lado", [[400, 373], [630, 373], [380, 373], [900, 373]].map(([m, top]) => ARR.bicoDoCartao?.(m, { top, bottom: 640 })), [27, null, null, null]);
  t("cartão: cada clique em algo do mapa avisa, até no que já estava escolhido, e mudar uma opção não", (() => {
    const cam = {}; let n = 0;
    const cancelar = GEOM.assinarEscolha?.(cam, () => { n += 1; });
    if (!cancelar) return null;
    const e = GEOM.estadoDaGeometria(cam), clicar = () => e.mudar({ selecionado: { grupo: "luzes", id: "a" }, escolhas: e.ler().escolhas + 1 });
    e.mudar({ tipo: "porta" }); clicar(); e.mudar({ aviso: "X" }); clicar(); e.mudar({ selecionado: null });
    cancelar(); clicar();
    return [n, geo.includes("escolhas: estado.ler().escolhas + (inicio.alvo ? 1 : 0)")];
  })(), [2, true]);
  t("encaixe: a ação sem lugar é da ilha do turno", (() => { const e = ENC.criarEncaixes(); const a = { id: "x", rotulo: "X", icone: {}, aoAcionar() {} }; e.registrarAcaoDaBarra(a); e.registrarAcaoDaBarra({ ...a, id: "y", lugar: "trilho" }); return e.acoes().map((i) => i.lugar); })(), ["turno", "trilho"]);
}

/* As opções desenhadas: num objeto, as chaves inteiras (3 e 6 m) passariam na frente de 0,75. */
{
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createServer } = await import("vite");
  const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom", logLevel: "silent", optimizeDeps: { noDiscovery: true } });
  try {
    const camera = {};
    (await server.ssrLoadModule("/src/systems/afty/encontros/vtt/ferramentas/nevoa.js")).estadoDaNevoa(camera).mudar({ forma: "pincel" });
    const { default: PainelDaNevoa } = await server.ssrLoadModule("/src/systems/afty/encontros/vtt/ferramentas/PainelDaNevoa.jsx");
    const html = renderToStaticMarkup(createElement(PainelDaNevoa, { cena: { id: "c" }, piso: { id: "p", nevoa: { ligada: true, passos: [] } }, papel: "mestre", camera, contexto: {}, formas() {} }));
    t("Névoa: o Raio do Pincel vai do menor ao maior", (html.split("Raio do Pincel").at(-1).match(/>[\d,]+ m</g) ?? []).map((x) => x.slice(1, -1)), ["0,75 m", "1,5 m", "3 m", "6 m"]);
  } finally {
    await server.close();
  }
}

t("toda caixa de marcar do mapa é a do site (a do Atacar é de outra tarefa)", fontes
  .filter(([nome, x]) => nome.endsWith(".jsx") && nome !== "telas/AtaqueNoMapa.jsx" && (x.match(/type="checkbox"/g) ?? []).length !== (x.match(/className="ec-caixa">\s*<input type="checkbox"/g) ?? []).length)
  .map(([nome]) => nome), []);

/* ---------------------------------------------------------------- o botão na porta (etapa 14B) */

{
  const texto = (f) => readFileSync(new URL(`telas/${f}`, VTT), "utf8");
  const { portasAoAlcance = () => null, nomesDasPortas = () => null, lugarDasPortas = () => ({ botoes: [], fora: [], naIlha: [], lugares: {} }) } = PORTA;
  const lia = { id: "lia", nome: "Lia (Delegado)", x: 500, y: 500 };
  const porta = (id, a, b, estado = "fechada") => ({ id, a, b, estado });
  const [n, l, s, o] = [porta("n", [470, 468], [530, 468]), porta("l", [532, 470], [532, 530]), porta("s", [470, 532], [530, 532]), porta("o", [468, 470], [468, 530])];
  t("porta: só a que está a até uma casa, sem a trancada nem a secreta, que chega sem id", portasAoAlcance([
    n, porta("longe", [565, 470], [565, 530]), porta("trancada", [532, 470], [532, 530], "trancada"), porta(undefined, [468, 470], [468, 530]), porta("aberta", [564, 470], [564, 530], "aberta"),
  ], [lia], 64)?.map((p) => [p.id, p.por.id]), [["n", "lia"], ["aberta", "lia"]]);
  t("porta: sem token meu, nenhuma", portasAoAlcance([n], [], 64), []);

  const com = (...portas) => portas.map((p) => ({ ...p, por: lia }));
  const nomes = (portas) => nomesDasPortas(portas, 64, () => "Lia");
  t("porta: a ação, a direção a partir do token e o nome dele", nomes(com(n, l, s, { ...o, estado: "aberta" })), {
    n: "Abrir Porta ao Norte de Lia", l: "Abrir Porta a Leste de Lia", s: "Abrir Porta ao Sul de Lia", o: "Fechar Porta a Oeste de Lia",
  });
  t("porta: as diagonais, e o token em cima dela", nomes(com(porta("ne", [530, 440], [560, 470]), porta("so", [440, 530], [470, 560]), porta("j", [470, 505], [530, 505]))), {
    ne: "Abrir Porta a Nordeste de Lia", j: "Abrir Porta Junto de Lia", so: "Abrir Porta a Sudoeste de Lia",
  });
  const repetidas = nomes(com(porta("b", [505, 440], [525, 440]), porta("a", [475, 440], [495, 440]), porta("c", [490, 430], [510, 430])));
  t("porta: nome repetido ganha número, em ordem horária, e nenhum se repete", [repetidas, new Set(Object.values(repetidas ?? {})).size], [
    { c: "Abrir Porta 1 ao Norte de Lia", b: "Abrir Porta 2 ao Norte de Lia", a: "Abrir Porta 3 ao Norte de Lia" }, 3]);

  const tela = { largura: 1000, altura: 800 };
  const em = (p, z = 1, cx = 500, cy = 400) => { const f = ([x, y]) => ({ x: (x - 500) * z + cx, y: (y - 500) * z + cy }); return { id: p.id, a: f(p.a), b: f(p.b), token: f([500, 500]) }; };
  const token = (r = 30, cx = 500, cy = 400) => ({ left: cx - r, right: cx + r, top: cy - r, bottom: cy + r });
  const livre = (r, ocupado, tamanho = 36) => r.botoes.every((b) => ocupado.every((c) => b.x + tamanho / 2 <= c.left || b.x - tamanho / 2 >= c.right || b.y + tamanho / 2 <= c.top || b.y - tamanho / 2 >= c.bottom));
  const quatro = lugarDasPortas({ portas: [n, l, s, o].map((p) => em(p)), tamanho: 36, tela, ocupado: [token()] });
  t("porta: nos quatro lados, o botão fica do lado oposto ao token, colado nela", quatro.botoes.map((b) => [b.ids[0], b.x, b.y]), [["l", 556, 400], ["n", 500, 344], ["o", 444, 400], ["s", 500, 456]]);
  const entre = lugarDasPortas({ portas: [em(l), em(o)], tamanho: 44, tela, ocupado: [token(46)] });
  t("porta: com o token entre duas, na vez e selecionado, nenhum botão o cobre, nem o outro", [entre.botoes.map((b) => b.ids[0]), livre(entre, [token(46)], 44)], [["l", "o"], true]);

  // De longe as quatro portas ficam em poucos px, e em volta só há lugar para dois botões.
  const corredor = [{ left: 0, top: 0, right: 1000, bottom: 370 }, { left: 0, top: 430, right: 1000, bottom: 800 }, { left: 0, top: 370, right: 440, bottom: 430 }, { left: 560, top: 370, right: 1000, bottom: 430 }];
  const longe = lugarDasPortas({ portas: [n, l, s, o].map((p) => em(p, 0.1)), tamanho: 36, tela, ocupado: [token(16)], ilhas: corredor });
  t("porta: de longe, as que não cabem viram um botão só, que não cobre nada", [longe.botoes.map((b) => b.ids), longe.fora, longe.naIlha, livre(longe, [token(16), ...corredor])], [[["l", "n", "o", "s"]], [], [], true]);
  const cheio = { ocupado: [{ left: 0, top: 0, right: 1000, bottom: 800 }] };
  t("porta: sem lugar nenhum, vai para a ilha", (({ botoes, fora, naIlha }) => [botoes, fora, naIlha])(lugarDasPortas({ portas: [em(n), em(l)], tamanho: 36, tela, ...cheio })), [[], [], ["l", "n"]]);

  const ilha = { left: 460, top: 300, right: 540, bottom: 366 };
  const desviou = lugarDasPortas({ portas: [em(n)], tamanho: 36, tela, ocupado: [token()], ilhas: [ilha] });
  t("porta: com uma ilha no caminho o botão desvia, a até 96 px da porta", [desviou.botoes.length, livre(desviou, [token(), ilha]), Math.hypot(desviou.botoes[0]?.x - 500, desviou.botoes[0]?.y - 368) <= 96], [1, true, true]);
  t("porta: fora da tela ou embaixo de uma ilha não aparece, nem gruda na borda", (({ botoes, fora }) => [botoes.map((b) => b.ids), fora])(lugarDasPortas({
    portas: [em(n, 1, 500, -100), em(l), em(o)], tamanho: 36, tela, ilhas: [{ left: 460, top: 390, right: 475, bottom: 410 }],
  })), [[["l"]], ["n", "o"]]);

  // Uma ilha empurrou o botão. Ela saiu, e o mapa andou: ele fica onde estava em relação à porta.
  const depois = lugarDasPortas({ portas: [em(n, 1, 520, 430)], tamanho: 36, tela, ocupado: [token(30, 520, 430)], antes: desviou.lugares });
  t("porta: o lugar que serve não muda quando o mapa anda", [depois.botoes.length, depois.botoes[0]?.x - 520, depois.botoes[0]?.y - 430], [1, desviou.botoes[0]?.x - 500, desviou.botoes[0]?.y - 400]);
  const chegou = lugarDasPortas({ portas: [em(porta("a", [470, 462], [530, 462])), em(n)], tamanho: 36, tela, antes: lugarDasPortas({ portas: [em(n)], tamanho: 36, tela }).lugares });
  t("porta: a que chega não empurra o botão da que já estava", chegou.botoes.find((b) => b.ids[0] === "n")?.y, 344);

  t("porta: o foco espera a ilha montar", texto("BotoesDasPortas.jsx").includes("if (!novo && arranjo.naIlha.includes(id)) return;"), true);
  t("porta: o desenho comum avisa a cada quadro pintado, e só a barra de quem joga tem os botões", [
    /relogio\.desenhou\(inicio, performance\.now\(\)\);\s*aoPintar\?\.\(\);/.test(texto("desenho-comum.js")), texto("MolduraDoMapa.jsx").includes("{comBarra && aoAcionarPorta && ("),
  ], [true, true]);
}

/* ---------------------------------------------------------------- 17. a máscara de visão acompanha a tela (PixiJS) */
{
  const { RenderTexture, Sprite } = await import("pixi.js");
  const criadas = [...readFileSync(new URL("telas/desenhista-pixi.js", VTT), "utf8").matchAll(/RenderTexture\.create\((\{[^}]*\})\)/g)].map((m) => Function(`return ${m[1]}`)());
  // O tamanho com que o sprite é pintado, depois de crescer, encolher e girar.
  t("máscara: a da luz e a da névoa cobrem a tela em todo tamanho", criadas.map((opcoes) => {
    const textura = RenderTexture.create(opcoes), sprite = new Sprite(textura);
    return [[800, 600], [1440, 900], [390, 844], [844, 390]].map(([l, a]) => {
      textura.resize(l / 2, a / 2);
      sprite.setSize(l, a);
      return [sprite.bounds.maxX * sprite.scale.x, sprite.bounds.maxY * sprite.scale.y].join("x");
    });
  }), Array(2).fill(["800x600", "1440x900", "390x844", "844x390"]));
}

/* ---------------------------------------------------------------- 18. de longe, o nome não cobre o token vizinho */
{
  const em = (id, x, y) => ({ id, nome: "Dhegdheer 1", x, y, tamanho: 1 });
  const y = (tokens, z = 0.25, extra = {}) => COM.faixasDosTokens({ tokens, celula: 100, z, vez: "a", ...extra }).get("a").nome.y;
  const [a, baixo, cima, lado, longe] = [em("a", 500, 500), em("b", 500, 600), em("c", 500, 400), em("d", 600, 600), em("e", 500, 900)];
  const noLugar = y([a]);
  const { topo } = MED.marcasDoToken({ d: 25, vez: true });
  t("nome: sem vizinho fica embaixo, e o de longe não conta", [noLugar > 0, y([a, longe]) === noLugar], [true, true]);
  t("nome: com um token embaixo, ou embaixo e ao lado, sobe para cima da ponta", [y([a, baixo]) + 15 < -topo, y([a, lado]) + 15 < -topo], [true, true]);
  t("nome: com token em cima e embaixo não tem para onde ir, e fica", y([a, baixo, cima]) === noLugar, true);
  t("nome: de perto nada muda", y([a, baixo], 1) === y([a], 1), true);
  const visao = { comVisao: true, area: [{ anel: [[400, 400], [560, 400], [560, 549], [400, 549]], buracos: [] }], memoria: [], luzes: [] };
  t("nome: o token que quem olha não vê não muda o lugar do nome", y([a, baixo], 0.25, { visao }) === noLugar, true);
}

t("tracejado: nenhum zoom dá raio negativo, que parava o desenho do mapa", [0.64, 1.28, 2, 3, 5, 9, 60].map((d) => MED.tracejadoDoNaoVisto(d).r >= 0), Array(7).fill(true));

/* ---------------------------------------------------------------- 19. o celular da moldura flutuante (etapa 16) */
{
  const texto = (n) => (fontes.find(([m]) => m === `telas/${n}`)?.[1] ?? "").replaceAll("\r", "");
  const [moldura, css, ilhasUi] = ["MolduraDoMapa.jsx", "vtt.css", "ilhas.jsx"].map(texto);
  const em = (largura, altura, dedo = true) => ARR.arranjar({ largura, altura, dedo });
  t("celular: 639 e 640 de largura, 559 e 560 de altura, e o deitado só com pouca altura e mais largura que altura", [[639, 900], [640, 900], [1200, 559], [1200, 560], [639, 600], [360, 500], [844, 390], [640, 360]]
    .map((x) => ARR.marcasDoArranjo(em(...x)).split(" ").filter((m) => ["celular", "deitado", "em-pe", "painel-lado", "painel-baixo"].includes(m)).join(" ")),
  ["celular em-pe", "painel-baixo", "celular deitado", "painel-lado", "celular em-pe", "celular em-pe", "celular deitado", "celular deitado"]);
  t("celular: sem altura para os cinco botões da câmera, dois vão para o Mais", [[844, 319], [844, 320], [360, 459], [360, 460]].map((x) => em(...x).cameraInteira), [false, true, false, true]);

  const ferramentas = ["medir", "area", "desenhar", "nota", "ping", "paredes", "luzes", "nevoa"].map((id) => ({ id, soNoComputador: ["paredes", "luzes", "nevoa"].includes(id) }));
  const paineis = [{ id: "importar-mapa", ordem: 20, soNoComputador: true, raro: true }, { id: "livros", ordem: 200 }];
  const acoes = [["mesa-lista", 10], ["mesa-reforcos", 20], ["mesa-rodada", 30], ["mesa-config", 50], ["mesa-encerrar", 40, 60]].map(([id, ordem, ordemNaIlha]) => ({ id, ordem, ordemNaIlha, lugar: "turno" }))
    .concat(["mesa-cenas", "mesa-regioes", "mesa-macros"].map((id) => ({ id, ordem: 60, lugar: "trilho" })));
  const abas = ["mesa-ordem", "mesa-ficha", "mesa-registro", "config"].map((id) => ({ id }));
  const forma = (x) => { const r = ARR.itensDoCelular?.(x); return r && [r.barra.map((i) => i.id), Object.fromEntries(r.grupos.map((g) => [g.titulo, g.itens.map((i) => i.id)]))]; };
  const mestre = { ferramentas, paineis, abas, acoes, pausa: true, podeSomar: true };
  t("celular: a barra do Mestre tem a Ordem, e o Mais separa Ferramentas, Luta e Painéis, sem o que só funciona no computador", forma({ ...mestre, dedo: true }), [["mover", "medir", "mesa-ordem", "mais"], {
    Ferramentas: ["area", "desenhar", "nota", "ping", "mesa-cenas", "mesa-regioes", "mesa-macros", "livros"],
    Luta: ["mesa-lista", "mesa-reforcos", "pausa", "mesa-rodada", "mesa-config", "mesa-encerrar", "somar"], Painéis: ["mesa-ficha", "mesa-registro", "config"],
  }]);
  t("celular: na janela estreita com mouse, Paredes, Luzes, Névoa e Importar Mapa ficam no Mais", forma({ ...mestre, dedo: false })?.[1].Ferramentas,
    ["area", "desenhar", "nota", "ping", "paredes", "luzes", "nevoa", "importar-mapa", "mesa-cenas", "mesa-regioes", "mesa-macros", "livros"]);
  t("celular: quem joga e quem assiste têm o Ping na barra, e não há grupo vazio", [
    forma({ ferramentas: ferramentas.slice(0, 5), paineis: paineis.slice(1), abas: abas.slice(3), dedo: true }), forma({ ferramentas: [ferramentas[0], ferramentas[4]], abas: abas.slice(3), dedo: true }),
  ], [[["mover", "medir", "ping", "mais"], { Ferramentas: ["area", "desenhar", "nota", "livros"], Painéis: ["config"] }], [["mover", "medir", "ping", "mais"], { Painéis: ["config"] }]]);
  t("celular: a câmera curta manda Centralizar na Vez e Seguir Token para o Mais", forma({ ferramentas, dedo: true, cameraInteira: false })?.[1].Ferramentas.slice(-2), ["vez", "seguir"]);

  t("celular: tudo abre numa folha só, que fica na grade, sem prender o foco, e o botão redondo é só da moldura fixa", [
    (moldura.match(/<FolhaInferior aberta=\{Boolean\(naFolha\)\}[^>]*dentro=\{corpo\}[^>]*>/g) ?? []).map((x) => x.includes("conterFoco")), /\.vtt-corpo > \.vtt-folha > \.fm-folha \{\s*position: relative;[^}]*grid-area: folha;/.test(css),
    /\{estreita && \(\s*<button [^\n]*vtt-abrir-folha/.test(moldura), /^\.vtt-corpo > \.vtt-folha > \.fm-folha-veu[^{]*\{ display: none; \}/m.test(css),
  ], [[false], true, true, true]);
  t("celular: em pé a Ordem deixa a metade de cima para o token tocado", css.includes('.vtt[data-arranjo~="em-pe"] .fm-folha:has(> .vtt-painel .ec-ordem) { max-height: min(100%, 46dvh); }'), true);
  t("celular: o recuo do aparelho entra nas quatro bordas, e à esquerda uma vez só no app", [
    ["top", "right", "bottom", "left"].every((l) => new RegExp(`--vtt-seguro-\\w+: env\\(safe-area-inset-${l}, 0px\\);`).test(css)), css.includes(':root[data-fm-app] .ec-raiz[data-mapa] .vtt[data-arranjo~="celular"] { --vtt-seguro-esquerda: 0px; }'),
  ], [true, true]);
  t("celular: o que abre a folha diz se está aberto, e o que se usa no mapa diz se está em uso", ilhasUi.includes("aria-pressed={i.aberto === undefined ? i.ativo : undefined} aria-expanded={i.aberto}"), true);
}

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const b of bad) console.log(`  - ${b}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

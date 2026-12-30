/* A FORMA DO TOKEN (2026-12-29): o redondo e o de imagem inteira (Original). A medida que o desenho, o clique e a câmera dividem, o sprite,
   o retrato que sobe para a Sala com a proporção dizendo a forma, o que o jogador recebe, os itens do menu e a troca de imagem. A arte no
   modelo e no redutor está em t-vtt-ligar-ficha.mjs. */
import { readFileSync } from "node:fs";
import { register } from "node:module";
register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } };

const A = new URL("../src/systems/afty/", import.meta.url);
await import(new URL("afty-derive.js", A).href);
const E = new URL("encontros/", A);
const doVtt = (n) => import(new URL(`vtt/${n}`, E).href);
const [MED, RET, GEO, COM, PREVIA, MIDIA, TOK, MENU] = await Promise.all([
  "telas/medidas-do-token.js", "telas/retrato-do-token.js", "telas/geometria.js", "telas/desenho-comum.js", "telas/previa-de-jogador.js", "midia.js", "tokens.js", "menu/menu-do-token.js",
].map(doVtt));
const M = await import(new URL("modelo.js", E).href);
const K = await doVtt("contrato-chave.js");
const V = await import(new URL("../src/nuvem/sala-vtt.js", import.meta.url).href);
const ler = (n) => readFileSync(new URL(n, E), "utf8");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};

/* Uma imagem de mentira: `opaco(x, y)` de -1 a 1 em cada eixo. A primeira leitura fica guardada na memória de `arteDoRetrato`. */
function imagem(width, height, opaco = () => true) {
  const img = { width, height };
  const dados = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (opaco(((x + 0.5) / width) * 2 - 1, ((y + 0.5) / height) * 2 - 1)) dados[(y * width + x) * 4 + 3] = 255;
  RET.arteDoRetrato(img, () => ({ dados, largura: width, altura: height }));
  return img;
}
const larga = imagem(200, 100);
const alta = imagem(100, 200);
const quadrada = imagem(100, 100);
const figura = imagem(100, 200, (x, y) => (x * 2) ** 2 + (y * 2 - 1) ** 2 < 1); // uma elipse, só na metade de baixo e no meio
const nada = imagem(50, 50, () => false);

/* ---------- 1. a forma ---------- */
{
  const quadro = (retrato, livre = true) => RET.quadroDoToken({ retrato, livre });
  t("a forma é a da imagem, com o lado maior em 1", [quadro(larga), quadro(alta), quadro(quadrada)], [{ x: 1, y: 0.5 }, { x: 0.5, y: 1 }, { x: 1, y: 1 }]);
  t("na figura transparente vale só a parte visível", quadro(figura), { x: 0.5, y: 1 });
  t("o redondo, o que ainda não tem a imagem e a toda transparente seguem no círculo", [quadro(larga, false), quadro(null), quadro(nada)], [null, null, null]);
  const redondos = [{ id: "a", retrato: larga }];
  const misto = [...redondos, { id: "b", retrato: larga, livre: true }, { id: "c", retrato: null, livre: true }];
  t("sem imagem inteira na cena volta a mesma lista", RET.comQuadros(redondos) === redondos, true);
  t("com uma, só ela ganha o quadro", RET.comQuadros(misto).map((x) => x.quadro ?? null), [null, { x: 1, y: 0.5 }, null]);
}

/* ---------- 2. as medidas ---------- */
{
  const deitado = { x: 1, y: 0.5 };
  t("o círculo não muda em nada", [MED.marcasDoToken({ d: 60 }), MED.barraDoToken({ d: 60, vida: 1 }).y], [{ arcos: [], ponta: null, alcance: 30, topo: 30 }, 31.5]);
  t("a barra de Vida fica logo embaixo da imagem, na largura dela", [deitado, { x: 0.5, y: 1 }].map((quadro) => { const b = MED.barraDoToken({ d: 100, vida: 0.5, quadro }); return [b.largura, b.y]; }), [[100, 26.5], [50, 51.5]]);
  const barra = MED.barraDoToken({ d: 100, vida: 1, quadro: deitado });
  const sel = MED.marcasDoToken({ d: 100, selecionado: true, barra, quadro: deitado });
  const caixa = (l) => [Math.min(...l.pontos.map((p) => p[0])), Math.min(...l.pontos.map((p) => p[1])), Math.max(...l.pontos.map((p) => p[0])), Math.max(...l.pontos.map((p) => p[1]))];
  t("a seleção é um retângulo fechado, com a base escura por baixo", [sel.arcos.length, sel.tracos.map((l) => [l.fechado, l.contorno, l.claro])], [0, [[true, true, false], [true, false, true]]]);
  t("ela passa por fora da imagem e da barra, sem cruzar nenhuma das duas", sel.tracos.map((l) => { const [x0, y0, x1, y1] = caixa(l); const m = l.largura / 2; return x0 + m <= -50 && y0 + m <= -25 && x1 - m >= 50 && y1 - m >= barra.base; }), [true, true]);
  t("sem barra ela abraça só a imagem", caixa(MED.marcasDoToken({ d: 100, selecionado: true, quadro: deitado }).tracos[1]), [-52.5, -27.5, 52.5, 27.5]);
  const vez = MED.marcasDoToken({ d: 100, vez: true, quadro: deitado });
  t("a ponta da vez encosta no topo da imagem, e não no do círculo", [vez.ponta[2], vez.tracos.length], [[0, -29], 0]);
  const alvo = MED.marcasDoToken({ d: 100, alvo: true, barra, quadro: deitado }).tracos;
  t("os riscos do alvo saem dos quatro cantos, para fora", [alvo.length, alvo.filter((l) => l.contorno).map((l) => [Math.sign(l.pontos[0][0]), Math.sign(l.pontos[0][1])].join()).sort(),
    alvo.every((l) => Math.abs(l.pontos[0][0]) > 49 && Math.abs(l.pontos[1][0]) > Math.abs(l.pontos[0][0]) && Math.abs(l.pontos[1][1]) > Math.abs(l.pontos[0][1]))], [8, ["-1,-1", "-1,1", "1,-1", "1,1"], true]);
  const faixa = (extra) => MED.faixaDoToken({ d: 100, casa: 100, nome: "Oni", vida: 1, quadro: deitado, ...extra });
  t("o nome começa depois da barra e do contorno", [faixa({}).nome.y > barra.base, faixa({ selecionado: true }).nome.y > caixa(sel.tracos[0])[3]], [true, true]);
  t("e sobe junto com a imagem deitada", faixa({}).nome.y < MED.faixaDoToken({ d: 100, casa: 100, nome: "Oni", vida: 1 }).nome.y, true);
}

/* ---------- 3. o clique e o toque ---------- */
{
  const tk = (quadro) => [{ id: "a", x: 0, y: 0, lado: 1, ...(quadro && { quadro }) }];
  const em = (quadro, x, y, folga) => GEO.tokenNoPonto(tk(quadro), x, y, 100, folga);
  t("o canto da imagem quadrada recebe o clique, e o do círculo não", [em({ x: 1, y: 1 }, 48, 48), em(null, 48, 48)], ["a", null]);
  t("o vazio em cima da imagem deitada não recebe", [em({ x: 1, y: 0.5 }, 0, 40), em({ x: 1, y: 0.5 }, 0, 24), em(null, 0, 40)], [null, "a", "a"]);
  t("a folga vale em volta do retângulo", [em({ x: 1, y: 0.5 }, 0, 30, 6), em({ x: 1, y: 0.5 }, 0, 32, 6)], ["a", null]);
  t("no dedo a imagem fina ainda tem o alvo mínimo", [GEO.tokenNoToque(tk({ x: 1, y: 0.1 }), 0, 20, 100, 24, 8), GEO.tokenNoToque(tk({ x: 1, y: 0.1 }), 0, 30, 100, 24, 8)], ["a", null]);
}

/* ---------- 4. quem monta o token: o Mestre, a Prévia e o jogador ---------- */
const SHA = "a".repeat(64);
{
  const cena = { id: "c1", pisos: [{ id: "p1", nome: "T", ordem: 0 }], grade: { celulaPx: 100, metrosPorCelula: 1.5 } };
  const cmb = (id, arte) => M.criarMarcador({ nome: id, id, arte });
  const encontro = { combatentes: [cmb("redondo", { midia: SHA }), cmb("inteiro", { midia: SHA, forma: "livre" }), cmb("limpo", null)] };
  const chave = K.normalizarChaveVtt({ encontroId: "e", cenaAtiva: "c1", tokens: Object.fromEntries(encontro.combatentes.map((c, i) => [c.id, { cenaId: "c1", piso: "p1", x: i * 100, y: 0 }])) });
  const tokens = TOK.tokensDoMapa({ encontro, chave, cena, pisoId: "p1", retratos: { redondo: larga, inteiro: larga } });
  t("no mapa do Mestre a forma vem do combatente, e nunca da proporção da imagem", tokens.map((x) => [x.id, x.livre ?? false]).sort(), [["inteiro", true], ["limpo", false], ["redondo", false]]);
  const vistos = PREVIA.tokensDaPrevia(tokens, tokens.map((x) => ({ combatenteId: x.id, nome: x.nome, x: x.x, y: x.y, elevacao: 0, barra: null })));
  t("a Prévia de Jogador mostra o mesmo formato", vistos.map((x) => [x.id, x.livre ?? false]).sort(), [["inteiro", true], ["limpo", false], ["redondo", false]]);

  const linha = (id, retrato) => ({ id, cenaId: "c1", piso: "p1", x: 1, y: 2, lado: 1, nome: id, barra: null, retrato, elevacao: 0, versao: 1 });
  const doJogador = V.tokensDaVista([linha("redondo", "q"), linha("inteiro", "l"), linha("chegando", "x"), linha("limpo", null)], { cenaId: "c1", piso: "p1", retratos: { q: quadrada, l: alta } });
  t("o jogador reconhece a forma pelo retrato que recebeu", doJogador.map((x) => [x.id, x.livre ?? false]), [["redondo", false], ["inteiro", true], ["chegando", false], ["limpo", false]]);
  t("e mede o token como o Mestre", RET.comQuadros(doJogador).map((x) => x.quadro ?? null), [null, { x: 0.5, y: 1 }, null, null]);
}

/* ---------- 5. o retrato que sobe ---------- */
{
  const medida = (largura, altura, extra) => { const m = V.medidaDoRetrato({ largura, altura, ...extra }); return [m.largura, m.altura]; };
  const LIVRE = { livre: true };
  t("inteiro, ele guarda a proporção e cabe em 256", [medida(1000, 500, LIVRE), medida(300, 600, LIVRE), medida(80, 40, LIVRE)], [[256, 128], [128, 256], [80, 40]]);
  t("e nunca sai quadrado, nem quando o arredondamento o deixaria assim", [medida(512, 512, LIVRE), medida(1000, 999, LIVRE), medida(1, 1, LIVRE), medida(2, 2, LIVRE)], [[256, 255], [256, 255], [2, 1], [2, 1]]);
  t("nem a tira muito fina some", medida(4000, 4, LIVRE), [256, 1]);
  const formatos = []; for (let l = 1; l < 700; l += 7) for (let a = 1; a < 700; a += 11) formatos.push([l, a]);
  t("em qualquer tamanho: inteiro nunca é quadrado, e redondo sempre é", [formatos.filter(([l, a]) => { const [x, y] = medida(l, a, LIVRE); return x === y || x > 256 || y > 256 || x < 1 || y < 1; }),
    formatos.filter(([l, a]) => [false, true].some((contorno) => { const [x, y] = medida(l, a, { contorno }); return x !== y || x > 256; }))], [[], []]);
  t("o redondo é o recorte de sempre, pelo topo", V.medidaDoRetrato({ largura: 300, altura: 600 }), { largura: 256, altura: 256, de: [0, 0, 300, 300], em: [0, 0, 256, 256] });
  t("a figura com contorno próprio vai inteira no meio do quadrado, sem perder a cabeça nem os pés", V.medidaDoRetrato({ largura: 100, altura: 200, contorno: true }), { largura: 200, altura: 200, de: [0, 0, 100, 200], em: [50, 0, 100, 200] });

  t("trocar o formato troca o endereço, e o do redondo é o de antes", [V.enderecoDoRetrato("midia:x", false), V.enderecoDoRetrato("midia:x", true), V.enderecoDoRetrato(null, true), V.enderecoDoRetrato(undefined, false)], ["midia:x", "livre:midia:x", null, null]);
  const pedidos = [];
  const enviados = [];
  const guardado = new Map();
  const retratos = V.criarRetratosDaSala({
    salaId: "s", armazem: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) },
    midia: { ligada: () => true, enviar: async (caminho) => { enviados.push(caminho); return { ok: true }; } },
    converter: async (url, forma) => { pedidos.push([url, forma]); return { ok: true, bytes: new Uint8Array(forma.livre ? [1] : [2]) }; },
  });
  const passar = async (livre) => { let mudou = 0; retratos.atualizar({ oni: V.enderecoDoRetrato("midia:x", livre) }, () => { mudou++; }); await retratos.esperar(); return [mudou, retratos.ler().oni]; };
  const [um, dois, tres] = [await passar(false), await passar(true), await passar(false)];
  t("cada formato converte e sobe uma vez, e o endereço chega limpo ao conversor", [pedidos, enviados.length], [[["midia:x", { livre: false }], ["midia:x", { livre: true }]], 2]);
  t("trocar de formato avisa o projetor com outro retrato, e voltar traz o primeiro sem subir de novo", [um[0], dois[0], tres[0], um[1] !== dois[1], um[1] === tres[1]], [1, 1, 1, true, true]);
  const pagina = readFileSync(new URL("../src/nuvem/SalaPagina.jsx", import.meta.url), "utf8");
  t("a página da Sala passa a forma dos dois lados", [/enderecoDoRetrato\(\s*c\.arte\?\.midia[^;]*Boolean\(c\.arte\?\.forma\)/.test(pagina), (pagina.match(/retratoNoNavegador\((url|blob), forma\)/g) ?? []).length], [true, 2]);
}

/* ---------- 6. o sprite ---------- */
{
  /* Um canvas que só anota. */
  const feitos = [];
  globalThis.document = { createElement: () => {
    const nota = []; feitos.push(nota);
    const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { nota.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; return true; } });
    return { width: 0, height: 0, getContext: () => ctx };
  } };
  const pintar = (extra) => { feitos.length = 0; COM.spriteDoToken({ id: "a", nome: "Oni", lado: 1, ...extra }, 100, { pv: "#f00" }); return feitos.at(-1); };
  const so = (nota, k) => nota.filter(([n]) => n === k);
  const d = 60;
  const inteiro = pintar({ retrato: alta, livre: true });
  t("a imagem inteira cabe no quadrado do token, na proporção dela e sem recorte", [so(inteiro, "clip").length, so(inteiro, "drawImage").map((x) => x.slice(2))], [0, [[-d / 4, -d / 2, d / 2, d]]]);
  const redondo = pintar({ retrato: alta });
  t("a mesma imagem no redondo é recortada em círculo, pelo topo", [so(redondo, "clip").length, so(redondo, "drawImage").map((x) => x.slice(2))], [1, [[0, 0, 100, 100, -d / 2, -d / 2, d, d]]]);
  t("a de contorno próprio segue inteira no redondo", so(pintar({ retrato: figura }), "clip").length, 0);
  t("sem a imagem, a inicial no círculo", [so(pintar({ livre: true }), "fillText").map((x) => x[1]), so(pintar({ livre: true }), "arc").length], [["O"], 1]);
  const marcado = pintar({ retrato: alta, livre: true, oculto: true });
  t("o tracejado de quem os jogadores não veem segue o retângulo, para dentro", [so(marcado, "arc").length, so(marcado, "rect").every(([, x, y, w, h]) => x > -d / 4 && y > -d / 2 && w < d / 2 && h < d), so(marcado, "stroke").length], [0, true, 2]);
  const longe = [0.001, 0.01, 0.1, 1].map((z) => { feitos.length = 0; COM.spriteDoToken({ id: "a", nome: "Oni", lado: 1, oculto: true }, 100, {}, z); return so(feitos.at(-1), "arc").every(([, , , r]) => r >= 0); });
  t("nem de muito longe o tracejado pede raio negativo", longe, [true, true, true, true]);
  const assinatura = (extra) => COM.assinaturaDoToken({ id: "a", nome: "Oni", lado: 1, retrato: alta, ...extra }, 100);
  t("trocar só o formato refaz a imagem do token", assinatura({}) === assinatura({ livre: true }), false);
  delete globalThis.document;
}

/* ---------- 7. a névoa ---------- */
{
  const quadrado = (x0, y0, x1, y1) => ({ comVisao: true, area: [{ anel: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], buracos: [] }] });
  const tk = { id: "a", x: 0, y: 0, lado: 1 };
  const canto = quadrado(35, 35, 60, 60);
  t("o canto da imagem à vista mostra o token, e o canto vazio do círculo não", [COM.tokenAVista({ ...tk, quadro: { x: 1, y: 1 } }, 100, canto), COM.tokenAVista(tk, 100, canto)], [true, false]);
  t("a imagem deitada não aparece por um pedaço do quadrado que ela não ocupa", [COM.tokenAVista({ ...tk, quadro: { x: 1, y: 0.3 } }, 100, quadrado(-10, 30, 10, 60)), COM.tokenAVista(tk, 100, quadrado(-10, 30, 10, 60))], [false, true]);
}

/* ---------- 8. o menu, a troca e o depósito ---------- */
{
  await doVtt("menu/item-imagem.js");
  const chamadas = [];
  const imagemDoToken = { tem: (id) => id === "com", livre: () => true, trocar: (id) => chamadas.push(["trocar", id]), definirForma: (id, livre) => chamadas.push([id, livre]) };
  const menu = (id, papel, contexto, tipo = "criatura") => MENU.montarMenu({ id, papel, combatente: { id, tipo }, token: {}, contexto }).filter((i) => i.doEncaixe).map((i) => i.id);
  t("Formato e Trocar Imagem valem em qualquer tipo de combatente", ["marcador", "criatura", "personagem"].map((x) => menu("com", "mestre", { imagemDoToken }, x)), Array(3).fill(["formato", "trocarImagem"]));
  t("sem imagem não há Formato, e o jogador e o Finalizado não têm nenhum dos dois", [menu("sem", "mestre", { imagemDoToken }), menu("com", "jogador", { imagemDoToken }), menu("com", "mestre", {})], [["trocarImagem"], [], []]);
  const [formato, trocar] = ["formato", "trocarImagem"].map((id) => MENU.itensDoEncaixe().find((i) => i.id === id));
  const ctx = { id: "com", contexto: { imagemDoToken } };
  const campos = MENU.camposDoItem(formato, ctx);
  t("o Formato nasce no de agora", [MENU.valoresDosCampos(campos), campos[0].opcoes.map((o) => o.rotulo)], [{ forma: "livre" }, ["Redondo", "Original"]]);
  formato.aoAcionar(ctx, { forma: "redonda" }); trocar.aoAcionar(ctx);
  t("e cada item chama o que a tela mandou", chamadas, [["com", false], ["trocar", "com"]]);

  const gaveta = ler("telas/usar-gaveta.jsx");
  t("a gaveta guarda a imagem inteira, para o formato mudar depois", /drawImage\(imagem, 0, 0, width, height\)/.test(gaveta), true);
  t("mudar só o formato manda a imagem junto, e trocar a imagem no mapa mantém o formato", [gaveta.includes("definirArte(id, arteDe(combatenteDe(encontro, id)?.arte?.midia, livre))"), gaveta.includes("definirArte(alvo, arteDe(sha, formaDe(alvo)))")], [true, true]);
  t("soltar um arquivo pergunta pelo token embaixo dele", /perguntar\(imagens\[0\][^;]*tokenEm\(janela\.x, janela\.y\)/.test(gaveta), true);

  mem.clear();
  const outra = (c) => c.repeat(64);
  const lista = [{ id: "e", combatentes: [{ id: "a", tipo: "criatura", arte: { midia: outra("1"), forma: "livre" } }, { id: "b", tipo: "personagem", arte: { midia: outra("2") } }, { id: "c", tipo: "marcador", arte: { midia: outra("3") } }] }];
  mem.set("afty_encontros_v1", JSON.stringify(lista));
  t("a limpeza de mídia poupa a arte de qualquer tipo de combatente", [...MIDIA.referenciasDoAparelho({ ls: globalThis.localStorage, armazem: null })].sort(), ["1", "2", "3"].map(outra));
}

if (bad.length) { console.log(bad.join("\n\n") + `\n\n${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

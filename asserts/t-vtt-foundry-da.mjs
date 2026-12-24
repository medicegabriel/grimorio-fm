/* T-23, E-13. Fixtures sintéticas em memória, sem exportação real no repositório. */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { AVISOS_FOUNDRY_DA as A, lerLoteFoundryDa } from "../src/systems/afty/encontros/vtt/importar/foundry-da.js";
import { AVISOS_CENA, VERSAO_CENA } from "../src/systems/afty/encontros/vtt/contrato-cena.js";
import { AVISOS_IMPORTACAO as U, LIMITES_IMPORTACAO as L } from "../src/systems/afty/encontros/vtt/contrato-limites.js";
import { gravarLote } from "../src/systems/afty/encontros/vtt/importar/limites.js";
import { faixaDaLuz } from "../src/systems/afty/encontros/vtt/paredes.js";

let ok = 0;
function t(nome, atual, esperado) {
  assert.deepEqual(atual, esperado, nome);
  ok++;
}

// O assert só inspeciona cabeçalhos de mídia. As dimensões foram trocadas na fixture de propósito.
const png = (largura = 120, altura = 80) => {
  const bytes = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aGUQAAAAASUVORK5CYII=", "base64");
  bytes.writeUInt32BE(largura, 16);
  bytes.writeUInt32BE(altura, 20);
  return bytes;
};
const arquivoImagem = (largura, altura) => new File([png(largura, altura)], "Mapa.png");
const embutida = "data:image/jpeg;base64," + png().toString("base64");
const jsonDe = (dados, nome = "Sala.json") => new File([JSON.stringify(dados)], nome);
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const bloco = (c, move, sense, door = 0) => ({ c, move, sense, sound: 1, door });

const antiga = {
  name: "Masmorra", width: 120, height: 80, grid: 40, gridDistance: 5, gridUnits: "ft",
  shiftX: -3, shiftY: 5, darkness: 0.6, globalLight: true, img: null,
  walls: [
    bloco([0, 0, 100, 0], 1, 1),
    bloco([2, 3, 2, 30], 1, 0),
    bloco([2, 30, 2, 40], 1, 0),
    bloco([21, 25, 35, 39], 1, 2),
    bloco([40, 0, 55, 0], 1, 1, 1),
    bloco([70, 12, 80, 16], 0, 2),
  ],
  lights: [
    { x: 20, y: 40, bright: 10, dim: 20, tintColor: "#ABCDEF", tintAlpha: 0.13 },
    { x: 30, y: 50, bright: 2.5, dim: 5, tintColor: "#123456", tintAlpha: 0 },
  ],
};

const moderna = {
  name: "Masmorra Moderna", width: 120, height: 80,
  grid: { size: 40, distance: 5, units: "ft", type: 1 },
  background: { src: embutida },
  environment: { darknessLevel: 0, globalLight: { enabled: false } },
  walls: [
    { c: [0, 0, 100, 0], move: 20, sight: 20, light: 20 },
    { c: [2, 3, 2, 30], move: 20, sight: 0, light: 0 },
    { c: [21, 25, 35, 39], move: 20, sight: 10, light: 20 },
    { c: [40, 0, 55, 0], move: 20, sight: 20, light: 20, door: 1, ds: 1 },
    { c: [70, 12, 80, 16], move: 0, sight: 20, light: 10 },
    { c: [80, 12, 80, 16], move: 20, sight: 20, light: 20, door: 2, ds: 2 },
  ],
  lights: [
    { x: 20, y: 40, config: { bright: 10, dim: 20, color: "#fedcba", alpha: 0.3 }, walls: false },
    { x: 30, y: 50, config: { bright: 0, dim: 5, color: null, alpha: 0 }, hidden: true },
  ],
};

const par = (dados = antiga, imagem = arquivoImagem()) => ({ json: jsonDe(dados), imagem });
const soJson = (dados, nome) => ({ json: jsonDe(dados, nome) });
const ler = (entrada, opcoes) => lerLoteFoundryDa([entrada], opcoes);
const movel = (piso) => piso.paredes.map(({ tipo, bloqueia }) => [tipo, bloqueia.movimento, bloqueia.visao, bloqueia.luz]);
const raios = (piso) => piso.luzes.map((l) => [l.x, l.y, l.raioClaroM, l.raioPenumbraM, l.cor, l.intensidade, l.bloqueadaPorParede, l.ligada]);

const legadoSeparado = par();
const legadoEmbutido = soJson({ ...antiga, img: embutida }, "Foundry V10.json");
const moderno = soJson(moderna, "Moderno.json");
const lote = await lerLoteFoundryDa([legadoSeparado, legadoEmbutido, moderno], { grupo: "site" });
t("lote aceito", lote.ok, true);
t("volume inclui arquivo da imagem separada", lote.total.bytes,
  legadoSeparado.json.size + legadoSeparado.imagem.size + legadoEmbutido.json.size + moderno.json.size);
t("orçamento de imagem mesmo com SHA repetido", lote.total.pixels, 3 * 120 * 80);
t("orçamento conta paredes, portas e luzes", [lote.total.paredes, lote.total.portais, lote.total.luzes], [14, 4, 6]);
t("uma mídia para os três arquivos com a mesma imagem", lote.midias.length, 1);
const [midia] = lote.midias;
t("assinatura real corrige a etiqueta JPEG do exportador", midia.blob.type, "image/png");
t("nome de mídia do primeiro arquivo local", midia.nomeOriginal, "Mapa.png");
t("hash da mídia vem dos bytes", midia.sha256, hash(png()));
t("origem usa o hash de cada JSON", lote.cenas.map((c) => c.origem.sha256),
  await Promise.all([legadoSeparado, legadoEmbutido, moderno].map(async (e) => hash(Buffer.from(await e.json.arrayBuffer())))));
t("o modo V10 do DA conserva o esquema 9 que ele escreve", lote.cenas.map((c) => c.origem.versaoFormato), [9, 9, 10]);
t("cenas novas do contrato C-02", lote.cenas.map((c) => [c.versao, c.grupo, c.largura, c.altura, c.pisos.length]),
  Array.from({ length: 3 }, () => [VERSAO_CENA, "site", 120, 80, 1]));
t("origem e nome da cena", [lote.cenas[0].origem.formato, lote.cenas[0].origem.produtor, lote.cenas[0].origem.arquivo, lote.cenas[0].nome],
  ["foundry-da", "Dungeon Alchemist", "Sala.json", "Masmorra"]);
t("grau de luz ambiente nos dois esquemas", lote.cenas.map((c) => c.ambiente.luz), ["penumbra", "penumbra", "escuridao"]);
t("o mapa ocupa a imagem sem deslocar paredes e luzes", lote.cenas.map((c) => c.pisos[0].mapas[0]),
  Array.from({ length: 3 }, () => ({ midia: midia.sha256, x: 0, y: 0, largura: 120, altura: 80, rotacao: 0 })));
t("grade antiga com deslocamento e moderna com grade aninhada", lote.cenas.map((c) => c.grade), [
  { tipo: "quadrada", celulaPx: 40, deslocX: -3, deslocY: 5, metrosPorCelula: 1.5 },
  { tipo: "quadrada", celulaPx: 40, deslocX: -3, deslocY: 5, metrosPorCelula: 1.5 },
  { tipo: "quadrada", celulaPx: 40, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 },
]);
const [pisoAntigo, pisoEmbutido, pisoModerno] = lote.cenas.map((c) => c.pisos[0]);
t("parede, janela, meia parede e dois obstáculos mantêm o bloqueio", movel(pisoAntigo), [
  ["parede", true, "sim", "sim"], ["janela", true, "nao", "nao"], ["janela", true, "nao", "nao"],
  ["objetoAlto", true, "limitada", "limitada"], ["terreno", false, "limitada", "limitada"],
]);
t("o modo com imagem embutida converte a mesma geometria", movel(pisoEmbutido), movel(pisoAntigo));
t("esquema moderno mantém visão e luz separadas", movel(pisoModerno), [
  ["parede", true, "sim", "sim"], ["janela", true, "nao", "nao"],
  ["objetoAlto", true, "limitada", "sim"], ["terreno", false, "sim", "limitada"],
]);
t("preserva coordenadas em pixels sem usar o shift da grade", pisoAntigo.paredes.map((p) => [p.a, p.b]),
  antiga.walls.filter((w) => !w.door).map((w) => [w.c.slice(0, 2), w.c.slice(2, 4)]));
t("porta legada fechada", pisoAntigo.portas.map((p) => [p.a, p.b, p.estado, p.secreta, p.solta]),
  [[[40, 0], [55, 0], "fechada", false, false]]);
t("porta aberta e porta secreta trancada", pisoModerno.portas.map((p) => [p.estado, p.secreta]),
  [["aberta", false], ["trancada", true]]);
t("raios antigos em pés convertidos em metros, e cor de transparência zero entra acesa", raios(pisoAntigo), [
  [20, 40, 3, 6, "#abcdef", 0.13, true, true], [30, 50, 0.75, 1.5, "#123456", 1, true, true],
]);
t("raios do config, cor, alfa e flags da luz moderna", raios(pisoModerno), [
  [20, 40, 3, 6, "#fedcba", 0.3, false, true], [30, 50, 0, 1.5, "#ffffff", 1, true, false],
]);
{
  // Como o Dungeon Alchemist exporta: cor pronta, `tintAlpha` zero, sem `hidden` nem `walls`.
  const lida = await ler(par({ ...antiga, walls: [], lights: [{ x: 60, y: 40, dim: 20, bright: 10, tintColor: "#00CADD", tintAlpha: 0 }] }));
  const piso = lida.cenas[0].pisos[0];
  t("a luz do Dungeon Alchemist ilumina e guarda a cor", [piso.luzes[0].cor, piso.luzes[0].intensidade, piso.luzes[0].ligada, faixaDaLuz(piso.luzes[0], [61, 40], { piso, pxPorMetro: 40 / 1.5 })],
    ["#00cadd", 1, true, "clara"]);
}
t("contagens distintas da prévia", lote.previas.map((p) => p.contagens), [
  { paredes: 1, janelas: 2, objetos: 2, portais: 1, luzes: 2 },
  { paredes: 1, janelas: 2, objetos: 2, portais: 1, luzes: 2 },
  { paredes: 1, janelas: 1, objetos: 2, portais: 2, luzes: 2 },
]);
t("prévia ligada à cena e sem aviso para as fixtures completas",
  lote.previas.map((p) => [p.cenaId, p.avisos]), lote.cenas.map((c) => [c.id, []]));
t("prévia dos dois esquemas entrega as listas de escolhas da interface",
  lote.previas.map((p) => p.escolhas), lote.cenas.map(() => ({ objetos: [], portais: [] })));
t("resultado clona para o Worker", structuredClone(lote).midias[0].blob.size, midia.blob.size);
t("nomes e ids de terceiros são filtrados", (await ler(par({
  ...antiga, _id: "terceiro", tokens: [{ nome: "Invasor" }], constructor: "ignorar",
  walls: [{ ...antiga.walls[0], _id: "terceiro", flags: { extrapolado: true } }],
  lights: [{ ...antiga.lights[0], extra: true }],
}))).cenas.map((c) => [
  Object.hasOwn(c, "_id"), Object.hasOwn(c, "tokens"), Object.hasOwn(c, "constructor"),
  Object.hasOwn(c.pisos[0].paredes[0], "flags"), Object.hasOwn(c.pisos[0].luzes[0], "extra"),
]), [[false, false, false, false, false]]);
const comProto = JSON.stringify(antiga).replace("{", '{"__proto__":{"invadido":true},');
const filtrada = await ler({ json: new File([comProto], "Proto.json"), imagem: arquivoImagem() });
t("chave __proto__ ignorada na fronteira", [Object.hasOwn(filtrada.cenas[0], "__proto__"), ({}).invadido], [false, undefined]);

const dadosRuins = await ler(par({
  ...antiga,
  walls: [bloco([-1, 0, 150, 0], 1, 1), bloco([0, 0, 0, 0], 1, 1), bloco([0, 0, 40, 0], 1, "1")],
  lights: [{ x: "20" }, { ...antiga.lights[0], tintColor: "ruim" }],
}));
t("elementos ruins saem e pontos fora ficam com aviso", [...dadosRuins.previas[0].avisos].sort(),
  [A.ELEMENTOS_INVALIDOS, A.CAMPOS_PADRAO, A.PONTOS_FORA].sort());
t("coordenadas fora ficam no original", dadosRuins.cenas[0].pisos[0].paredes.map((p) => p.b), [[150, 0]]);
t("JSON sem imagem aponta o arquivo necessário", (await ler(soJson(antiga))).aviso, A.IMAGEM_SEPARADA);
t("URL remota só é uma referência externa", (await ler(soJson({ ...antiga, img: "https://example.invalid/mapa.jpg" }))).aviso, A.IMAGEM_SEPARADA);
t("caminho no JSON aceita arquivo fornecido sem abrir a URL", (await ler(par({ ...antiga, img: "https://example.invalid/mapa.jpg" }))).ok, true);
t("vídeo embutido é recusado", (await ler(soJson({ ...antiga, img: "data:video/mp4;base64,AA==" }))).aviso, A.MAPA_ANIMADO);
t("imagem embutida de assinatura inválida é recusada", (await ler(soJson({ ...antiga, img: "data:image/jpeg;base64,AA==" }))).aviso, U.IMAGEM_INVALIDA);
t("imagem separada de assinatura inválida é recusada", (await ler(par(antiga, new Blob(["mapa"])))).aviso, U.IMAGEM_INVALIDA);
t("JSON malformado", (await ler({ json: new File(["{"], "Ruim.json") })).aviso, U.ARQUIVO_INVALIDO);
t("JSON de outro formato", (await ler(soJson({ image: embutida }))).aviso, U.ARQUIVO_INVALIDO);
t("entrada nula recusa no índice correto", await ler(null), { ok: false, aviso: U.ARQUIVO_INVALIDO, indice: 0 });
t("dimensões não são inferidas quando faltam no JSON", (await ler(par({ ...antiga, width: undefined }))).aviso, U.DIMENSAO_NAO_CONFERE);
t("largura do cabeçalho deve coincidir com a declaração", (await ler(par({ ...antiga, width: 121 }))).aviso, U.DIMENSAO_NAO_CONFERE);
t("unidades alheias à exportação em pés são recusadas", (await ler(par({ ...antiga, gridUnits: "m" }))).aviso, A.ESCALA_INVALIDA);
t("distância perdida não recebe um padrão", (await ler(par({ ...antiga, gridDistance: null }))).aviso, A.ESCALA_INVALIDA);
t("grade ausente abre a calibração com informação da imagem", (await ler(par({ ...antiga, grid: undefined }))).calibrar, true);
t("grade não quadrada abre a calibração", (await ler(soJson({ ...moderna, grid: { ...moderna.grid, type: 2 } }))).calibrar, true);
const calibrado = await ler(par({ ...antiga, grid: 0 }), { calibracoes: [{ celulaPx: 32, deslocX: 1, deslocY: -2 }] });
t("calibração explícita aplica a escala e a origem pedidas", calibrado.cenas[0].grade,
  { tipo: "quadrada", celulaPx: 32, deslocX: 1, deslocY: -2, metrosPorCelula: 1.5 });
t("calibração não troca uma grade declarada válida", (await ler(legadoSeparado, { calibracoes: [{ celulaPx: 32 }] })).cenas[0].grade.celulaPx, 40);
const modernaEmSeparado = await ler(par({ ...moderna, background: { src: "mapa.png" }, environment: undefined, darkness: 0, globalLight: true }));
t("esquema moderno também tem imagem separada e ambiente no topo", [modernaEmSeparado.ok, modernaEmSeparado.cenas[0].ambiente.luz], [true, "plena"]);
const v14 = { ...moderna, background: undefined, levels: [{ name: "Layer_00", background: { src: embutida } }], _stats: { coreVersion: "14.359" } };
const lidoV14 = await ler(soJson(v14));
t("V14 de um piso lê a imagem do nível e registra o esquema", [lidoV14.ok, lidoV14.cenas[0].origem.versaoFormato, lidoV14.midias[0].sha256], [true, 14, hash(png())]);
t("V14 com mais de um nível não achata pisos", (await ler(soJson({ ...v14, levels: [...v14.levels, v14.levels[0]] }))).aviso, U.VERSAO_NAO_SUPORTADA);
t("V14 sem imagem embutida pede a imagem separada", (await ler(soJson({ ...v14, levels: [{ background: { src: "mapa.jpg" } }] }))).aviso, A.IMAGEM_SEPARADA);

let leu = false;
const grande = (size) => ({ size, arrayBuffer: () => { leu = true; throw new Error("Leitura fora da ordem"); } });
t("volume limita o JSON antes de ler", (await ler({ json: grande(L.arquivoBytes + 1) })).aviso, U.ARQUIVO_GRANDE);
t("volume limita a imagem separada antes de ler o JSON", (await ler({ json: grande(1), imagem: grande(L.arquivoBytes + 1) })).aviso, U.ARQUIVO_GRANDE);
t("volume é agregado entre pares e inclui a imagem separada",
  (await lerLoteFoundryDa([{ json: grande(L.arquivoBytes), imagem: grande(L.arquivoBytes) }, { json: grande(1) }])).aviso, U.IMPORTACAO_GRANDE);
t("preflight recusado sem leitura", leu, false);
t("JSON sem imagem acima do teto", (await ler(par({ ...antiga, excesso: "x".repeat(L.jsonSemImagemBytes) }))).aviso, U.ARQUIVO_GRANDE);
t("imagem separada acima do teto de bytes", (await ler(par(antiga, grande(L.imagemDecodificadaBytes + 1)))).aviso, U.IMAGEM_GRANDE);
t("cabeçalho com lado acima do limite", (await ler(par({ ...antiga, width: L.ladoPx + 1 }, arquivoImagem(L.ladoPx + 1, 80)))).aviso, U.IMAGEM_GRANDE);
t("cabeçalho com pixels acima do limite", (await ler(par({ ...antiga, width: 8193, height: 8192 }, arquivoImagem(8193, 8192)))).aviso, U.IMAGEM_GRANDE);
const imagemGrande = arquivoImagem(8192, 8192);
const mapaGrande = par({ ...antiga, width: 8192, height: 8192 }, imagemGrande);
t("orçamento de pixels soma imagens antes de abrir as mídias",
  (await lerLoteFoundryDa([mapaGrande, mapaGrande, mapaGrande])).aviso, U.IMPORTACAO_GRANDE);
t("cota das paredes conta linhas inválidas antes da conversão",
  (await ler(par({ ...antiga, walls: Array(L.paredes + 1).fill(null) }))).aviso, U.ELEMENTOS_DEMAIS);
t("cota das portas conta linhas inválidas antes da conversão",
  (await ler(par({ ...antiga, walls: Array(L.portais + 1).fill({ door: 1 }) }))).aviso, U.ELEMENTOS_DEMAIS);
const muitasLuzes = par({ ...antiga, lights: Array(L.luzes).fill(null) });
t("cota das luzes soma o lote", (await lerLoteFoundryDa([muitasLuzes, muitasLuzes])).aviso, U.ELEMENTOS_DEMAIS);
const cenaGrande = par({ ...antiga, walls: Array(10000).fill(antiga.walls[0]) });
t("recusa o tamanho canônico mesmo dentro do teto de paredes", (await ler(cenaGrande)).aviso, AVISOS_CENA.LIMITE);
const incompleto = await lerLoteFoundryDa([legadoSeparado, soJson(antiga)]);
t("segundo par recusado aponta a imagem separada sem cena parcial", incompleto, {
  ok: false, aviso: A.IMAGEM_SEPARADA, indice: 1, imagemSeparada: true,
});

const operacoes = [];
const feito = await gravarLote(lote, {
  temMidia: () => false,
  gravarMidia: (m) => { operacoes.push(m.sha256); return true; },
  lerCena: () => null,
  gravarCena: (c) => { operacoes.push(c.id); return true; },
});
t("resultado entra na guarda com a mídia antes de todas as cenas",
  [feito.ok, operacoes], [true, [midia.sha256, ...lote.cenas.map((c) => c.id)]]);

class WorkerDeMentira {
  static [Symbol.hasInstance]() { return true; }
}
let receberMensagem;
let respostaDoWorker;
globalThis.DedicatedWorkerGlobalScope = WorkerDeMentira;
globalThis.addEventListener = (evento, receber) => { if (evento === "message") receberMensagem = receber; };
globalThis.postMessage = (resposta) => { respostaDoWorker = structuredClone(resposta); };
try {
  await import("../src/systems/afty/encontros/vtt/importar/foundry-da.js?worker");
  await receberMensagem({ data: { id: 7, entradas: [legadoEmbutido], opcoes: { grupo: "site" } } });
  t("Worker devolve o id, a cena e o Blob", [respostaDoWorker.id, respostaDoWorker.resultado.cenas.length, respostaDoWorker.resultado.midias[0].blob.type], [7, 1, "image/png"]);
} finally {
  delete globalThis.DedicatedWorkerGlobalScope;
  delete globalThis.addEventListener;
  delete globalThis.postMessage;
}

// Os pares reais ficam fora do repositório. O esquema é reconhecido pelo conteúdo, não pelo nome do export.
for (const prefixo of ["VTT_FOUNDRY_DA", "VTT_FOUNDRY_RP1_A", "VTT_FOUNDRY_RP1_A_V10", "VTT_FOUNDRY_RP1_A_V14"]) {
  const caminhoJson = process.env[`${prefixo}_JSON`];
  const caminhoImagem = process.env[`${prefixo}_IMAGEM`];
  if (!caminhoJson && !caminhoImagem) continue;
  assert(caminhoJson, `${prefixo}: caminho do JSON ausente`);
  const bytes = await readFile(caminhoJson);
  const dados = JSON.parse(bytes);
  const imagem = caminhoImagem ? await readFile(caminhoImagem) : null;
  const entrada = {
    json: new File([bytes], basename(caminhoJson)),
    ...(imagem ? { imagem: new File([imagem], basename(caminhoImagem)) } : {}),
  };
  const real = await ler(entrada);
  t(`${prefixo}: par real aceito`, real.ok, true);
  const cena = real.cenas[0];
  const piso = cena.pisos[0];
  const arredondar = (n) => Math.round(n * 100) / 100;
  const grid = typeof dados.grid === "object" ? dados.grid : null;
  t(`${prefixo}: dimensões e grade`, [cena.largura, cena.altura, cena.grade.celulaPx, cena.grade.deslocX,
    cena.grade.deslocY, cena.grade.metrosPorCelula], [dados.width, dados.height,
    grid ? grid.size : dados.grid, dados.shiftX ?? 0, dados.shiftY ?? 0,
    arredondar((grid?.distance ?? dados.gridDistance) * 0.3)]);
  const coordenadas = (lista) => lista.map((s) => [...s.a, ...s.b]);
  const fonteParedes = dados.walls.filter((s) => !s.door);
  const fontePortas = dados.walls.filter((s) => s.door === 1 || s.door === 2);
  t(`${prefixo}: posições de paredes e portas`, [coordenadas(piso.paredes), coordenadas(piso.portas)],
    [fonteParedes.map((s) => s.c.map(arredondar)), fontePortas.map((s) => s.c.map(arredondar))]);
  t(`${prefixo}: posição e raios das luzes`, piso.luzes.map((l) => [l.x, l.y, l.raioClaroM, l.raioPenumbraM]),
    dados.lights.map((l) => {
      const { bright, dim } = l.config ?? l;
      return [arredondar(l.x), arredondar(l.y), arredondar(Math.min(bright, dim) * 0.3), arredondar(dim * 0.3)];
    }));
  t(`${prefixo}: origem e mídia`, [cena.origem.sha256, piso.mapas[0].midia], [hash(bytes), real.midias[0].sha256]);
  const imagemEmbutida = [dados.levels?.[0]?.background?.src, dados.background?.src, dados.img]
    .find((v) => typeof v === "string" && v.startsWith("data:"));
  if (imagemEmbutida) {
    t(`${prefixo}: imagem embutida original`, real.midias[0].sha256, hash(Buffer.from(imagemEmbutida.split(",")[1], "base64")));
  } else if (imagem) {
    t(`${prefixo}: imagem separada original`, real.midias[0].sha256, hash(imagem));
  }
}

console.log("TODOS OS " + ok + " ASSERTS PASSARAM");

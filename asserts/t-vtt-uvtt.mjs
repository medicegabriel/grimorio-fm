/** T-20 e C-20. Os dois mapas pequenos são sintéticos e têm paredes desenhadas em pixels conhecidos. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";
import { register } from "node:module";
import { Worker } from "node:worker_threads";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
await import("../src/systems/afty/afty-derive.js");
const { normalizarCena, TIPO_PAREDE } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");
const { AVISOS_IMPORTACAO: I, LIMITES_IMPORTACAO: L } = await import("../src/systems/afty/encontros/vtt/contrato-limites.js");
const { gravarLote } = await import("../src/systems/afty/encontros/vtt/importar/limites.js");
const { AVISOS_UVTT: U, lerLoteUvtt } = await import("../src/systems/afty/encontros/vtt/importar/uvtt.js");

let ok = 0;
const bad = [];
function t(nome, atual, esperado) {
  try {
    assert.deepEqual(atual, esperado, nome);
    ok++;
  } catch (erro) {
    bad.push(erro.message);
  }
}
const dadosDe = async (nome) => JSON.parse(await readFile(new URL("./fixtures/uvtt/" + nome, import.meta.url), "utf8"));
const dd = await dadosDe("dungeondraft.dd2vtt");
const da = await dadosDe("dungeon-alchemist.dd2vtt");
const arquivo = (dados, nome = "Teste.dd2vtt") => new File([JSON.stringify(dados)], nome);
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const ponto = (x, y) => ({ x, y });
const perto = (nome, paredes, alvos) => {
  const pares = paredes.map(({ a, b }) => [a, b]);
  t(nome, pares.length === alvos.length && pares.every((par, i) => par.every(([x, y], j) => {
    const [alvoX, alvoY] = alvos[i][j];
    return Math.hypot(x - alvoX, y - alvoY) <= 1;
  })), true);
};

const entradas = [arquivo(dd, "Mapa_00.dd2vtt"), arquivo(da, "Mapa_01.dd2vtt")];
const lote = await lerLoteUvtt(entradas, { grupo: "site" });
t("duas variantes aceitas sem escrever", lote.ok, true);
const [cdd, cda] = lote.cenas;
const [pdd, pda] = [cdd.pisos[0], cda.pisos[0]];
const [vdd, vda] = lote.previas;
t("um arquivo por cena, inclusive com sufixos de piso", lote.cenas.map((c) => [c.nome, c.pisos.length]), [["Mapa_00", 1], ["Mapa_01", 1]]);
t("o grupo da biblioteca é preservado", lote.cenas.map((c) => c.grupo), ["site", "site"]);
t("versões em seus tipos originais", [cdd.origem.versaoFormato, cda.origem.versaoFormato], [0.3, "0.2"]);
t("produtor provável", [cdd.origem.produtor, cda.origem.produtor], ["Dungeondraft", "Dungeon Alchemist"]);
t("origem registra SHA do arquivo e seu nome", [cdd.origem.sha256, cdd.origem.arquivo], [sha(Buffer.from(JSON.stringify(dd))), "Mapa_00.dd2vtt"]);
t("imagem por SHA e dimensões do cabeçalho", pdd.mapas[0], {
  midia: sha(Buffer.from(dd.image, "base64")), largura: 120, altura: 80, x: 0, y: 0, rotacao: 0,
});
t("o SHA da mídia cobre o JPEG original", lote.midias[1].sha256, sha(Buffer.from(da.image, "base64")));
t("os bytes do JPEG continuam intactos", Buffer.from(await lote.midias[1].blob.arrayBuffer()), Buffer.from(da.image, "base64"));
t("o tipo vem da assinatura", lote.midias.map((m) => m.blob.type), ["image/png", "image/jpeg"]);
t("a cena pronta segue C-02 a C-06", lote.cenas.map(normalizarCena), lote.cenas);
t("não repete ids dos elementos do piso", new Set([...pdd.paredes, ...pdd.portas, ...pdd.luzes].map((x) => x.id)).size, 8);
t("contagens por categoria de origem", [vdd.contagens, vda.contagens], [
  { paredes: 3, objetos: 1, portais: 2, luzes: 2 }, { paredes: 2, objetos: 0, portais: 2, luzes: 1 },
]);
t("contagem da guarda inclui janela convertida e segmentos do objeto", lote.total, {
  pixels: 120 * 80 + 113 * 79, paredes: 7, portais: 4, luzes: 3, bytes: entradas[0].size + entradas[1].size,
});
perto("paredes PNG a até 1 px dos traços, com origem deslocada", pdd.paredes,
  [[[20, 20], [80, 20]], [[80, 20], [80, 60]], [[20, 40], [40, 40]], [[90, 50], [110, 50]]]);
perto("paredes JPEG a até 1 px dos traços nos eixos arredondados", pda.paredes.slice(0, 2),
  [[[14, 20], [56, 20]], [[56, 20], [56, 59]]]);
t("escala por eixo, grade quadrada e unidade do contrato", [vda.escalaPx, cda.grade.celulaPx, cda.grade.metrosPorCelula], [[28.25, 79 / 3], 28.25, 1.5]);
t("avisa escala divergente", [vdd.avisos.includes(U.AJUSTE_ESCALA), vda.avisos.includes(U.AJUSTE_ESCALA)], [false, true]);
t("objeto alto oferece escolha de movimento", [pdd.paredes[3].tipo, pdd.paredes[3].bloqueia, vdd.escolhas.objetos], [
  TIPO_PAREDE.OBJETO_ALTO, { movimento: true, visao: "sim", luz: "sim" }, [pdd.paredes[3].id],
]);
t("obstáculos ausentes no histórico geram aviso", vda.avisos.includes(U.OBSTACULOS_AUSENTES), true);
t("portas fechadas, aberta e solta", pdd.portas.map((p) => [p.estado, p.solta, p.a, p.b]), [
  ["fechada", false, [20, 50], [40, 50]], ["aberta", true, [50, 50], [70, 50]],
]);
const [janela] = pda.paredes.filter((p) => p.tipo === TIPO_PAREDE.JANELA);
t("DA sugere janela e mantém a alternativa de porta solta com o mesmo id", [
  pda.portas.length, janela.bloqueia, vda.escolhas.portais[0].padrao, vda.escolhas.portais[0].porta.solta,
  vda.escolhas.portais[0].porta.id === janela.id,
], [1, { movimento: true, visao: "nao", luz: "nao" }, "janela", true, true]);
t("os dois produtores mostram o aviso para escolhas de portal", [vdd, vda].map((v) => v.avisos.includes(U.PORTAL_AMBIGUO)), [true, true]);
t("posição, raios, AARRGGBB, intensidade e sombra", { ...pdd.luzes[0], id: null }, {
  id: null, x: 40, y: 30, raioClaroM: 3, raioPenumbraM: 3, cor: "#a1b2c3", intensidade: 0.35,
  bloqueadaPorParede: false, presaA: null, ligada: true, escondida: false, visaoCompartilhada: false,
});
t("hexadecimal de seis dígitos", pdd.luzes[1].cor, "#ffaa00");
t("ffRGBA normalizado converte cor e alfa", [pda.luzes[0].cor, pda.luzes[0].intensidade, pda.luzes[0].y], ["#4080bf", 0.4, 39.5]);
{
  const luz = (extra) => ({ ...dd.lights[0], intensity: 0.6, ...extra });
  const zero = await lerLoteUvtt([arquivo({ ...dd, lights: [luz({ color: "00a1b2c3" }), luz({ color: "80a1b2c3" }), luz({ color: "00a1b2c3", intensity: 0 })] })]);
  t("cor de transparência zero entra acesa, e intensity zero continua apagada", zero.cenas[0].pisos[0].luzes.map((l) => [l.cor, l.intensidade]),
    [["#a1b2c3", 0.6], ["#a1b2c3", 0.3], ["#a1b2c3", 0]]);
}
t("nível ambiente e sugestão para luz pintada", [cdd.ambiente, cda.ambiente, vda.avisos.includes(U.LUZ_PINTADA)], [
  { luz: "penumbra", cor: "#808080" }, { luz: "plena", cor: "#ffffff" }, true,
]);
t("um mesmo mapa em dois arquivos usa uma mídia", (await lerLoteUvtt([arquivo(dd), arquivo(dd, "Cópia.dd2vtt")])).midias.length, 1);

const { image, ...semImagem } = dd;
const imagemPrimeiro = await lerLoteUvtt([arquivo({ image, ...semImagem })]);
t("image pode aparecer antes de outros campos", imagemPrimeiro.ok, true);
const dupla = new File(['{"image":null,' + JSON.stringify(dd).slice(1, -1) + ',"image":null}'], "Dupla.dd2vtt");
t("a primeira imagem não substitui outra chave image", (await lerLoteUvtt([dupla])).aviso, U.IMAGEM_SEPARADA);
t("imagem vazia recebe aviso de mapa animado", (await lerLoteUvtt([arquivo({ ...dd, image: "" })])).aviso, U.MAPA_ANIMADO);
t("imagem ausente pede imagem separada", (await lerLoteUvtt([arquivo(semImagem)])).aviso, U.IMAGEM_SEPARADA);
t("imagem corrompida recebe aviso de C-20", (await lerLoteUvtt([arquivo({ ...dd, image: "YWJjZA==" })])).aviso, I.IMAGEM_INVALIDA);
t("versão malformada é recusada pela guarda", (await lerLoteUvtt([arquivo({ ...dd, format: "versão" })])).aviso, I.VERSAO_NAO_SUPORTADA);
t("versão ausente é recusada pela guarda", (await lerLoteUvtt([arquivo({ ...dd, format: undefined })])).aviso, I.VERSAO_NAO_SUPORTADA);
t("JSON malformado é recusado", (await lerLoteUvtt([new File(["{"], "Ruim.uvtt")])).aviso, I.ARQUIVO_INVALIDO);

const semEscala = arquivo({ ...dd, resolution: { map_size: ponto(0, -1), pixels_per_grid: 20 } });
const calibrar = await lerLoteUvtt([semEscala]);
t("grade inválida pede calibração com os dados da imagem", [calibrar.ok, calibrar.calibrar, calibrar.indice, calibrar.imagem.largura], [false, true, 0, 120]);
const calibrado = await lerLoteUvtt([semEscala], { calibracoes: [30] });
t("calibração explícita pode retomar o arquivo", [calibrado.ok, calibrado.cenas[0].grade.celulaPx], [true, 30]);
t("com tamanho válido e sem escala declarada, usa só a medida da imagem", (await lerLoteUvtt([
  arquivo({ ...dd, resolution: { ...dd.resolution, pixels_per_grid: undefined } }),
])).previas[0].avisos.includes(U.ESCALA_PADRAO), true);
const dadosRuins = await lerLoteUvtt([arquivo({
  ...dd, resolution: { pixels_per_grid: 20 },
  line_of_sight: [[ponto(-1, 1), ponto(1, 1), null, ponto(0, 2)]],
  lights: [{ position: ponto(1, 1), range: { valueOf: null, toString: null }, color: "bad" }, null],
  environment: { baked_lighting: false, ambient_light: "000000" },
})]);
t("um ponto inválido não costura os lados da polilinha", dadosRuins.cenas[0].pisos[0].paredes.filter((p) => p.tipo === "parede").length, 1);
t("ponto fora da imagem permanece com aviso", dadosRuins.cenas[0].pisos[0].paredes[0].a, [-20, 20]);
t("avisos de dados opcionais e geometria inválida", [U.PONTOS_FORA, U.ORIGEM_PADRAO, U.CAMPOS_PADRAO, U.ELEMENTOS_INVALIDOS]
  .every((aviso) => dadosRuins.previas[0].avisos.includes(aviso)), true);
t("cor e raio inválidos viram padrão e ambiente escuro permanece", [
  dadosRuins.cenas[0].pisos[0].luzes[0].cor, dadosRuins.cenas[0].pisos[0].luzes[0].raioClaroM, dadosRuins.cenas[0].ambiente.luz,
], ["#ffffff", 0, "escuridao"]);
const terceiro = new File(['{"__proto__":{"perigo":1},"extra":{"privado":1},' + JSON.stringify(dd).slice(1)], "Terceiro.uvtt");
const filtrado = await lerLoteUvtt([terceiro]);
t("campos externos desconhecidos e __proto__ não atravessam o leitor", [filtrado.ok, /__proto__|privado|perigo/.test(JSON.stringify(filtrado.cenas))], [true, false]);

let leituras = 0;
const grande = (size) => ({ size, arrayBuffer: async () => { leituras++; throw new Error("Não deve ler"); } });
t("teto por arquivo vem antes da leitura", (await lerLoteUvtt([grande(L.arquivoBytes + 1)])).aviso, I.ARQUIVO_GRANDE);
t("teto do lote vem antes da primeira leitura", (await lerLoteUvtt([grande(L.arquivoBytes), grande(L.arquivoBytes), grande(1)])).aviso, I.IMPORTACAO_GRANDE);
t("nenhuma leitura de arquivo recusado por volume", leituras, 0);

const imagemComDimensoes = (w, h) => {
  const png = Buffer.from(image, "base64");
  png.writeUInt32BE(w, 16);
  png.writeUInt32BE(h, 20);
  return arquivo({ ...dd, image: png.toString("base64") });
};
const imagemNoTeto = imagemComDimensoes(8192, 8192);
const lotePixels = [imagemNoTeto, imagemNoTeto, imagemNoTeto];
const muitaLuz = arquivo({ ...dd, lights: Array(251).fill(dd.lights[0]) });
const muitosPortais = arquivo({ ...dd, portals: Array(L.portais + 1).fill(null) });
const muitosSegmentos = arquivo({ ...dd, line_of_sight: [Array(L.paredes + 2).fill(ponto(2, 1))] });
const muitoJson = arquivo({ ...dd, extra: "a".repeat(L.jsonSemImagemBytes) });
let imagensAbertas = 0;
const BlobOriginal = globalThis.Blob;
globalThis.Blob = class extends BlobOriginal {
  constructor(...args) {
    super(...args);
    imagensAbertas++;
  }
};
try {
  t("pixel somado barra o lote antes de abrir base64 inteiro", (await lerLoteUvtt(lotePixels)).aviso, I.IMPORTACAO_GRANDE);
  t("lado acima do teto é recusado pelo cabeçalho", (await lerLoteUvtt([entradas[0], imagemComDimensoes(L.ladoPx + 1, 2)])).aviso, I.IMAGEM_GRANDE);
  t("luzes são somadas no lote", (await lerLoteUvtt([muitaLuz, muitaLuz])).aviso, I.ELEMENTOS_DEMAIS);
  t("portais inválidos ainda contam no orçamento", (await lerLoteUvtt([muitosPortais])).aviso, I.ELEMENTOS_DEMAIS);
  t("conta segmentos, inclusive os de tamanho zero, antes de convertê-los", (await lerLoteUvtt([muitosSegmentos])).aviso, I.ELEMENTOS_DEMAIS);
  t("JSON sem a imagem acima do teto", (await lerLoteUvtt([muitoJson])).aviso, I.ARQUIVO_GRANDE);
  t("não abre a primeira imagem se o segundo arquivo pede calibração", (await lerLoteUvtt([entradas[0], semEscala])).calibrar, true);
  t("nenhuma imagem inteira aberta nas recusas de C-20", imagensAbertas, 0);
} finally {
  globalThis.Blob = BlobOriginal;
}

const registro = new Map();
const estoque = new Map();
const deposito = {
  temMidia: (id) => estoque.has(id),
  gravarMidia: (m) => estoque.set(m.sha256, m),
  apagarMidia: (id) => estoque.delete(id),
  lerCena: (id) => registro.get(id),
  gravarCena: (cena) => cena === cda ? { ok: false, aviso: "Sem Espaço" } : registro.set(cena.id, cena),
  apagarCena: (id) => registro.delete(id),
};
t("falha após a primeira cena desfaz o lote", (await gravarLote(lote, deposito)).aviso, "Sem Espaço");
t("nenhuma cena parcial nem mídia sobra após a recusa", [registro.size, estoque.size], [0, 0]);
deposito.gravarCena = (cena) => registro.set(cena.id, cena);
t("o lote aprovado grava pelo contrato de T-59", (await gravarLote(lote, deposito)).ok, true);
t("o mapa de cada cena aponta para o SHA de sua mídia", lote.cenas.every((c) => estoque.has(registro.get(c.id).pisos[0].mapas[0].midia)), true);

// Worker separado com a interface de mensagens do módulo, também sob o Node.
const modulo = new URL("../src/systems/afty/encontros/vtt/importar/uvtt.js", import.meta.url);
const script = [
  'import { parentPort } from "node:worker_threads";',
  'globalThis.DedicatedWorkerGlobalScope = { [Symbol.hasInstance]: () => true };',
  'globalThis.addEventListener = (_, ouvir) => parentPort.on("message", (data) => ouvir({ data }));',
  'globalThis.postMessage = (data) => parentPort.postMessage(data);',
  'await import(' + JSON.stringify(modulo.href) + ');',
].join("\n");
const worker = new Worker(new URL("data:text/javascript," + encodeURIComponent(script)));
try {
  const mensagem = new Promise((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
  });
  worker.postMessage({ id: 7, arquivos: [entradas[1]], opcoes: { grupo: "afty" } });
  const { id, resultado } = await mensagem;
  t("Worker responde pelo id e devolve cena e Blob clonáveis", [id, resultado.ok, resultado.cenas[0].grupo, resultado.midias[0].blob.type],
    [7, true, "afty", "image/jpeg"]);
} finally {
  await worker.terminate();
}

// Arquivos reais só são lidos quando seus caminhos de fora do repositório são fornecidos.
const reais = [
  ["VTT_UVTT_DUNGEONDRAFT", 0.3, [7, 59, 2, 2], "#eccd8b"],
  ["VTT_UVTT_DA_HISTORICO", "0.2", [74, 0, 67, 70], "#bfbfbf"],
  ["VTT_UVTT_RP1_A", 0.2, [14, 0, 3, 4], "#ffffff"],
];
for (const [variavel, versao, contagens, cor] of reais) {
  if (!process.env[variavel]) continue;
  const fonte = new File([await readFile(process.env[variavel])], "Amostra.dd2vtt");
  const lido = await lerLoteUvtt([fonte]);
  t(variavel + " aceita versão e cor", [lido.ok, lido.cenas?.[0].origem.versaoFormato, lido.cenas?.[0].pisos[0].luzes[0].cor], [true, versao, cor]);
  t(variavel + " mantém contagens", Object.values(lido.previas[0].contagens), contagens);
}
const caminhosB = [process.env.VTT_UVTT_RP1_B_00, process.env.VTT_UVTT_RP1_B_01];
if (caminhosB.some(Boolean)) {
  assert(caminhosB.every(Boolean), "RP-1 B exige os dois pisos");
  const fontes = await Promise.all(caminhosB.map(async (caminho) => new File([await readFile(caminho)], basename(caminho))));
  const separados = await Promise.all(fontes.map((fonte) => lerLoteUvtt([fonte])));
  const agrupado = await lerLoteUvtt([...fontes].reverse());
  t("RP-1 B: arquivos reais aceitos e agrupados", [separados.every((lido) => lido.ok), agrupado.ok, agrupado.cenas?.length], [true, true, 1]);
  const cena = agrupado.cenas[0];
  t("RP-1 B: nome e ordem dos pisos", [cena.nome, cena.pisos.map(({ nome, ordem }) => [nome, ordem])], ["B-Universal", [["Piso 1", 0], ["Piso 2", 1]]]);
  t("RP-1 B: cada piso mantém sua geometria e mídia", cena.pisos.map(({ mapas, paredes, portas, luzes }) => [mapas, paredes.map(p => [p.a, p.b]), portas.map(p => [p.a, p.b]), luzes.map(l => [l.x, l.y])]), separados.map(({ cenas }) => {
    const { mapas, paredes, portas, luzes } = cenas[0].pisos[0];
    return [mapas, paredes.map(p => [p.a, p.b]), portas.map(p => [p.a, p.b]), luzes.map(l => [l.x, l.y])];
  }));
  t("RP-1 B: duas mídias e mapas correspondentes", agrupado.midias.map(m => m.sha256).sort(), separados.map(lido => lido.midias[0].sha256).sort());
  t("RP-1 B: nenhuma passagem inventada", cena.pisos.map(p => p.regioes.length), [0, 0]);
  t("RP-1 B: aviso de passagens ausentes", agrupado.previas[0].avisos.includes("Passagens Entre Pisos Não Vieram"), true);
}
if (bad.length) {
  console.log("FALHAS (" + bad.length + "):");
  for (const falha of bad) console.log(falha);
} else {
  console.log("TODOS OS " + ok + " ASSERTS PASSARAM");
}
process.exitCode = bad.length ? 1 : 0;

/* O pacote nativo `.grimorio-cena` do VTT dos Encontros (T-25, 2026-12-13), C-10 com os tetos de C-20, em
   `src/systems/afty/encontros/vtt/pacote.js`.

   Prende o aceite do plano, um bloco por item: ida e volta igual, segunda importação não duplica, Importar Como
   Cópia remapeia, acima de 400 MB descomprimidos aborta antes do parse, e o pacote exportado respeita os tetos.
   A loja, o depósito, a guarda, o modelo e o gravador do mapa são os de verdade. O `localStorage`, o IndexedDB, a
   lista de Encontros e o recorte das imagens são de mentira. Nada escreve no repositório. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { createHash, randomFillSync } from "node:crypto";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const AFTY = new URL("../src/systems/afty/", import.meta.url).href;
const ENC = AFTY + "encontros/";
const VTT = ENC + "vtt/";
await import(AFTY + "afty-derive.js");
const M = await import(ENC + "modelo.js");
const { gravarVttDoEncontro, lerVttDoEncontro } = await import(ENC + "usar-encontro.js");
const P = await import(VTT + "pacote.js");
const L = await import(VTT + "cena-loja.js");
const C = await import(VTT + "contrato-cena.js");
const K = await import(VTT + "contrato-chave.js");
const PA = await import(VTT + "contrato-pacote.js");
const LIM = await import(VTT + "contrato-limites.js");
const { criarDepositoDeMidia, adaptadorEmMemoria, referenciasDoAparelho, LOJAS } = await import(VTT + "midia.js");
const { conferirLote } = await import(VTT + "importar/limites.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)?.slice(0, 400)} != ${JSON.stringify(esperado)?.slice(0, 400)}`);
};
const { AVISOS_IMPORTACAO: A, MB } = LIM;
const aviso = (r) => (r.ok ? "ok" : r.aviso);
const T0 = 1_800_000_000_000;
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

/* ============================================================ */
/* IMAGENS E APARELHOS DE MENTIRA                                */
/* ============================================================ */

/* PNG com o IHDR de verdade e o resto de mentira: só o cabeçalho é lido, nada é decodificado. */
function png(largura, altura, sal = "a", sobra = 0) {
  const u32 = (n) => Buffer.from([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  const bloco = (nome, dados) => Buffer.concat([u32(dados.length), Buffer.from(nome, "latin1"), dados, u32(0)]);
  const ihdr = Buffer.concat([u32(largura), u32(altura), Buffer.from([8, 6, 0, 0, 0])]);
  const resto = Buffer.concat([Buffer.from(sal, "latin1"), Buffer.alloc(sobra)]);
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), bloco("IHDR", ihdr), bloco("IDAT", resto)]);
}
const blobDe = (bytes) => new Blob([bytes], { type: "image/png" });

function criarStorage() {
  const m = new Map();
  const log = [];
  return {
    m, log,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { log.push(["set", k]); m.set(k, String(v)); },
    removeItem(k) { log.push(["del", k]); m.delete(k); },
  };
}

/** Um aparelho: armazém, depósito, loja e a lista de Encontros. `sal` muda a miniatura, como outro navegador. */
function aparelho(sal, { dev = true } = {}) {
  const storage = criarStorage();
  if (dev) storage.m.set("dev_vtt", "1");
  const adaptador = adaptadorEmMemoria();
  const deposito = criarDepositoDeMidia({
    adaptador,
    referencias: () => referenciasDoAparelho({ ls: storage, armazem: undefined }),
    estimar: () => null,
    gerar: async (_blob, base) => ({
      largura: base.largura,
      altura: base.altura,
      blocos: [],
      miniatura: base.largura > 320 ? { blob: blobDe(png(320, 200, `mini-${sal}`)), largura: 320, altura: 200 } : null,
    }),
  });
  let n = 0;
  const loja = L.criarLojaDeCenas({
    armazem: storage, deposito: () => deposito, estadoDoArmazem: () => undefined, ponte: () => undefined,
    agora: () => T0, gerarId: () => `cena-${sal}-${++n}`,
  });
  const lista = new Map();
  const encontros = {
    lista,
    ler: (id) => lista.get(id) ?? null,
    lerVtt: (id) => lerVttDoEncontro(id, storage).chave,
    gravar: (e) => { lista.set(e.id, M.normalizarEncontro(JSON.parse(JSON.stringify(e)))); return true; },
    gravarVtt: (id, chave) => gravarVttDoEncontro(id, () => chave, { armazem: storage }),
    apagar: (id) => { lista.delete(id); storage.removeItem(K.chaveDoVtt(id)); return true; },
  };
  let copias = 0;
  const opcoes = { loja, deposito, encontros, armazem: storage, gerarIdDeCena: () => `cena-copia-${sal}-${++copias}` };
  const blobs = () => adaptador.dados[LOJAS.BLOBS].size;
  const gravacoes = () => storage.log.filter(([op, k]) => op === "set" && /^afty_(cena|vtt)_v1:/.test(k)).length;
  return { storage, adaptador, deposito, loja, encontros, opcoes, blobs, gravacoes };
}

/* ============================================================ */
/* O CONTEÚDO DE PARTIDA                                         */
/* ============================================================ */

const MAPA = png(1000, 800, "mapa");
const ESTATUA = png(100, 100, "estatua");
const SHA_MAPA = sha(MAPA);
const SHA_ESTATUA = sha(ESTATUA);

const piso = (extra = {}) => ({
  id: "terreo", nome: "Térreo", ordem: 0, mapas: [{ midia: SHA_MAPA, x: 0, y: 0, largura: 1000, altura: 800 }], ...extra,
});

const cenaA = {
  id: "arena", nome: "Arena de Treino", grupo: "site", etiquetas: ["teste"], criadoEm: T0, atualizadoEm: T0,
  grade: { celulaPx: 70 }, largura: 1000, altura: 800, extraDoFuturo: { segredo: "campo-novo" },
  origem: { formato: "uvtt", versaoFormato: 0.3, produtor: "x", arquivo: "covil-secreto.dd2vtt", importadoEm: T0 },
  pisos: [piso({
    paredes: [{ id: "par1", a: [0, 0], b: [100, 0], extraParede: 1 }],
    portas: [
      { id: "porta-normal", a: [100, 0], b: [170, 0] },
      { id: "porta-secreta", a: [170, 0], b: [240, 0], secreta: true },
    ],
    luzes: [
      { id: "tocha", x: 10, y: 10, raioClaroM: 3, raioPenumbraM: 6 },
      { id: "lanterna", x: 0, y: 0, presaA: "cmb-marcador" },
      { id: "aura", x: 0, y: 0, presaA: "cmb-criatura" },
    ],
    regioes: [
      { id: "escada", forma: { tipo: "retangulo", pontos: [[0, 0], [70, 70]] }, comportamento: "passagem", destino: { cenaId: "porao", x: 35, y: 35 } },
      { id: "armadilha", forma: { tipo: "circulo", pontos: [[200, 200], [230, 200]] }, visivelPara: "mestre" },
    ],
  })],
  desenhos: [
    { id: "d-todos", autor: "conta-do-mestre", forma: "linha", pontos: [[0, 0], [1, 1]] },
    { id: "d-mestre", camada: "mestre", forma: "linha", pontos: [[0, 0], [2, 2]] },
  ],
  notas: [
    { id: "n-todos", x: 1, y: 1, titulo: "Placa", publico: "todos" },
    { id: "n-solta", titulo: "Aviso da Guilda", texto: "Sem lugar", publico: "todos" },
    { id: "n-mestre", x: 2, y: 2, titulo: "O Vilão é o Prefeito", publico: "mestre" },
    { id: "n-lista", x: 3, y: 3, titulo: "Só Para Um", publico: ["conta-do-jogador"] },
  ],
};
const cenaB = {
  id: "porao", nome: "Porão", criadoEm: T0, atualizadoEm: T0, grade: { celulaPx: 70 },
  pisos: [piso({ regioes: [{ id: "volta", forma: { tipo: "retangulo", pontos: [[0, 0], [70, 70]] }, comportamento: "passagem", destino: { cenaId: "arena", x: 35, y: 35 } }] })],
};

const combatentes = [
  { id: "cmb-marcador", tipo: "marcador", nome: "Aliado", vida: { pv: 7, pvMax: 10 }, visao: "aberta", flags: { lado: "aliado" }, iniciativa: { rolagem: 12, mod: 2, total: 14 }, dono: { conta: "conta-do-jogador", papel: "jogador" } },
  { id: "cmb-criatura", tipo: "criatura", motor: "afty", nome: "Chefe Oculto", visao: "oculta", flags: { lado: "inimigo" }, ficha: { nome: "SEGREDO-DA-FICHA", addons: [{ id: "addon-privado" }] } },
  { id: "cmb-pj", tipo: "personagem", motor: "afty", nome: "Heroína", fichaRef: { chave: "fm_creatures_player_v1", id: "ficha-da-heroina" }, flags: { lado: "jogador" } },
];
const encontroInicial = M.normalizarEncontro({
  ...M.criarEncontro({ id: "enc-1", nome: "Emboscada", grupo: "site", agora: () => T0 }),
  status: "ativo", rodada: 3, ativoId: "cmb-pj", log: [{ id: "l1", texto: "log-secreto" }], combatentes,
});
const chaveInicial = {
  versao: 1, encontroId: "enc-1", cenaAtiva: "arena",
  tokens: {
    "cmb-marcador": { cenaId: "arena", x: 100, y: 100, luzId: "tocha" },
    "cmb-criatura": { cenaId: "arena", x: 200, y: 100 },
    "cmb-pj": { cenaId: "porao", x: 50, y: 50 },
  },
  avulsos: [{ id: "estatua", cenaId: "arena", x: 300, y: 300, midia: SHA_ESTATUA, nome: "Estátua" }],
  movimento: { excecoes: { "cmb-criatura": "livre" } },
  trilha: [{ opId: "m1", tokenId: "cmb-pj", de: { cenaId: "porao", x: 1, y: 1 }, para: { cenaId: "porao", x: 50, y: 50 } }],
};

/** O aparelho do Mestre, já com as cenas, a mídia e o Encontro. */
async function origem() {
  const a = aparelho("origem");
  await a.deposito.guardar(blobDe(MAPA), { largura: 1000, altura: 800 });
  await a.deposito.guardar(blobDe(ESTATUA), { largura: 100, altura: 100 });
  const mini = (await a.deposito.registroDe(SHA_MAPA)).miniatura;
  await a.loja.gravarCena({ ...cenaA, miniatura: mini });
  await a.loja.gravarCena({ ...cenaB, miniatura: mini });
  a.encontros.gravar(encontroInicial);
  a.encontros.gravarVtt("enc-1", chaveInicial);
  return a;
}

const exportar = (a, { ids = ["arena", "porao"], encontro = "enc-1", ...extra } = {}) => P.exportarPacote({
  cenas: ids.map((id) => a.loja.lerCena(id)),
  encontro: encontro ? a.encontros.ler(encontro) : null,
  vtt: encontro ? a.encontros.lerVtt(encontro) : null,
  app: "0.0", agora: () => T0, deposito: a.deposito, ...extra,
});
const textoDoPacote = async (r) => gunzipSync(Buffer.from(await r.blob.arrayBuffer())).toString("utf8");
const jsonDoPacote = async (r) => JSON.parse(await textoDoPacote(r));
const arquivoDe = (json) => new Blob([gzipSync(Buffer.from(typeof json === "string" ? json : JSON.stringify(json)))]);
const dados = (p) => P.jsonCanonico({ cenas: p.cenas, midia: p.midia, encontro: p.encontro, conteudoDoMestre: p.conteudoDoMestre });
const acoes = (r) => r.cenas.map((c) => c.acao);
const texto = (a, chave) => a.storage.m.get(chave) ?? null;

/* ============================================================ */
/* 1. O PACOTE                                                   */
/* ============================================================ */

const A0 = await origem();
const antesDaExportacao = JSON.stringify([...A0.storage.m]);
const mestre = await exportar(A0);
t("exporta", [mestre.ok, mestre.nome, mestre.cenas, mestre.midias, mestre.blob.type], [true, "arena-de-treino.grimorio-cena", 2, 2, "application/gzip"]);
t("exportar não grava nada", JSON.stringify([...A0.storage.m]) === antesDaExportacao, true);
const pacoteMestre = await jsonDoPacote(mestre);
const textoMestre = await textoDoPacote(mestre);
t("o envelope é o de C-10", [pacoteMestre.formato, pacoteMestre.versao, pacoteMestre.geradoEm, pacoteMestre.app, pacoteMestre.conteudoDoMestre], ["grimorio-cena", 1, T0, "0.0", true]);
t("o envelope passa pelo lerPacote", PA.lerPacote(pacoteMestre, { cena: C.normalizarCena, chave: K.normalizarChaveVtt }).ok, true);
t("a mídia vai byte a byte, em ordem de SHA-256", pacoteMestre.midia.map((m) => [m.sha256, Buffer.from(m.dados, "base64").equals(m.sha256 === SHA_MAPA ? MAPA : ESTATUA)]),
  [SHA_MAPA, SHA_ESTATUA].sort().map((s) => [s, true]));
t("medidas lidas do cabeçalho", pacoteMestre.midia.filter((m) => m.sha256 === SHA_MAPA).map((m) => [m.tipo, m.largura, m.altura]), [["image/png", 1000, 800]]);
t("a miniatura não vai", pacoteMestre.cenas.map((c) => c.miniatura), [null, null]);
t("nada de ficha, Addon, sessão, conta ou log no arquivo",
  ["SEGREDO-DA-FICHA", "addon-privado", "\"ficha\"", "fichaRef", "ficha-da-heroina", "\"sessao\"", "\"snapshot\"", "log-secreto"].filter((s) => textoMestre.includes(s)), []);
t("o dono perde a conta e o combatente vira marcador",
  pacoteMestre.encontro.estrutura.combatentes.map((c) => [c.id, c.tipo, c.dono.conta, c.visao, c.vida ?? null]),
  [["cmb-marcador", "marcador", null, "aberta", { pv: 7, pvMax: 10 }], ["cmb-criatura", "marcador", null, "oculta", null], ["cmb-pj", "marcador", null, "nome", null]]);
t("a luta não vai", [pacoteMestre.encontro.estrutura.status, pacoteMestre.encontro.estrutura.rodada, pacoteMestre.encontro.estrutura.ativoId, pacoteMestre.encontro.estrutura.combatentes[0].iniciativa],
  ["planejando", 1, null, { rolagem: 0, mod: 2, total: 0, manual: false }]);
t("token sem versão, chave sem trilha", [Object.values(pacoteMestre.encontro.vtt.tokens).map((k) => k.versao), pacoteMestre.encontro.vtt.trilha], [[0, 0, 0], []]);
t("o Conteúdo do Mestre vai por padrão",
  [pacoteMestre.cenas[0].notas.length, pacoteMestre.cenas[0].desenhos.length, pacoteMestre.cenas[0].pisos[0].portas.length, pacoteMestre.cenas[0].pisos[0].regioes.length, pacoteMestre.cenas[0].extraDoFuturo],
  [4, 2, 2, 2, { segredo: "campo-novo" }]);

/* ============================================================ */
/* 2. IDA E VOLTA                                                */
/* ============================================================ */

const B = aparelho("destino");
const primeira = await P.importarPacote(mestre.blob, B.opcoes);
t("importa em outro aparelho", [primeira.ok, acoes(primeira), primeira.encontro], [true, ["criar", "criar"], { id: "enc-1", acao: "criar" }]);
const miniB = (await B.deposito.registroDe(SHA_MAPA)).miniatura;
t("a miniatura nasce no aparelho novo", [B.loja.lerCena("arena").miniatura === miniB, miniB !== A0.loja.lerCena("arena").miniatura], [true, true]);
const semMiniatura = (c) => ({ ...c, miniatura: null });
t("a cena volta igual", P.jsonCanonico(semMiniatura(B.loja.lerCena("arena"))), P.jsonCanonico(semMiniatura(A0.loja.lerCena("arena"))));
t("o mapa foi gravado pelo gravador do Encontro", [Object.keys(B.encontros.lerVtt("enc-1").tokens).sort(), B.encontros.lerVtt("enc-1").tokens["cmb-pj"].versao],
  [["cmb-criatura", "cmb-marcador", "cmb-pj"], 1]);
t("a mídia chegou", [await B.deposito.tem(SHA_MAPA), await B.deposito.tem(SHA_ESTATUA)], [true, true]);
const deVolta = await exportar(B);
t("pacote, importação e nova exportação dão os mesmos dados", dados(await jsonDoPacote(deVolta)), dados(pacoteMestre));

/* ============================================================ */
/* 3. A SEGUNDA IMPORTAÇÃO NÃO DUPLICA                           */
/* ============================================================ */

for (const [nome, a] of [["no destino", B], ["na origem, com as fichas", A0]]) {
  const gravadas = a.gravacoes();
  const blobs = a.blobs();
  const chaves = a.storage.m.size;
  const r = await P.importarPacote(mestre.blob, a.opcoes);
  t(`${nome}: pula tudo, sem perguntar`, [r.ok, acoes(r), r.encontro, r.midiasNovas], [true, ["pular", "pular"], { id: "enc-1", acao: "pular" }, []]);
  t(`${nome}: nada gravado e nada novo`, [a.gravacoes() - gravadas, a.blobs() - blobs, a.storage.m.size - chaves, a.encontros.lista.size], [0, 0, 0, 1]);
}
t("na origem a ficha continua no combatente", A0.encontros.ler("enc-1").combatentes[1].ficha.nome, "SEGREDO-DA-FICHA");

/* ============================================================ */
/* 4. CONTEÚDO DIFERENTE: PERGUNTA, COPIA OU SUBSTITUI           */
/* ============================================================ */

B.loja.editar("arena", (c) => ({ ...c, nome: "Arena Mudada" }));
B.loja.editar("porao", (c) => ({ ...c, nome: "Porão Mudado" }));
await B.loja.flush();
const textoArena = texto(B, "afty_cena_v1:arena");
const textoVtt = texto(B, "afty_vtt_v1:enc-1");
let gravadas = B.gravacoes();
const pergunta = await P.importarPacote(mestre.blob, B.opcoes);
t("pergunta por cena e nada é gravado", [pergunta.ok, pergunta.perguntar, pergunta.conflitos.map((c) => [c.tipo, c.id, c.podeSubstituir]), B.gravacoes() - gravadas],
  [false, true, [["cena", "arena", true], ["cena", "porao", true]], 0]);

const copia = await P.importarPacote(mestre.blob, { ...B.opcoes, decisoes: "copia" });
t("Importar Como Cópia: cenas e Encontro com ids novos", [copia.ok, copia.cenas.map((c) => [c.idDoPacote, c.id, c.acao]), copia.encontro.acao, copia.encontro.id !== "enc-1"],
  [true, [["arena", "cena-copia-destino-1", "copia"], ["porao", "cena-copia-destino-2", "copia"]], "copia", true]);
t("as originais e o mapa delas não mudam", [texto(B, "afty_cena_v1:arena") === textoArena, texto(B, "afty_vtt_v1:enc-1") === textoVtt], [true, true]);
const arenaNova = B.loja.lerCena("cena-copia-destino-1");
const poraoNovo = B.loja.lerCena("cena-copia-destino-2");
t("o nome ganha (Cópia)", [arenaNova.nome, poraoNovo.nome], ["Arena de Treino (Cópia)", "Porão (Cópia)"]);
t("a passagem aponta para a cópia nos dois sentidos", [arenaNova.pisos[0].regioes[0].destino.cenaId, poraoNovo.pisos[0].regioes[0].destino.cenaId],
  ["cena-copia-destino-2", "cena-copia-destino-1"]);
const encontroNovo = B.encontros.ler(copia.encontro.id);
const chaveNova = B.encontros.lerVtt(copia.encontro.id);
const idsNovos = encontroNovo.combatentes.map((c) => c.id);
t("o mesmo remapeamento de Duplicar: ids novos e nome (cópia)", [encontroNovo.nome, idsNovos.some((id) => combatentes.some((c) => c.id === id))], ["Emboscada (cópia)", false]);
t("os tokens seguem os combatentes e as cenas novas",
  idsNovos.map((id) => [chaveNova.tokens[id].cenaId, chaveNova.tokens[id].x]),
  [["cena-copia-destino-1", 100], ["cena-copia-destino-1", 200], ["cena-copia-destino-2", 50]]);
t("cena ativa, avulso e exceção também", [chaveNova.cenaAtiva, chaveNova.avulsos[0].cenaId, Object.keys(chaveNova.movimento.excecoes)],
  ["cena-copia-destino-1", "cena-copia-destino-1", [idsNovos[1]]]);
t("a luz presa segue o combatente novo", arenaNova.pisos[0].luzes.map((l) => l.presaA), [null, idsNovos[0], idsNovos[1]]);

/* Só uma das duas difere: a igual fica, e o Encontro é copiado para apontar à cópia. */
const C1 = aparelho("um");
await P.importarPacote(mestre.blob, C1.opcoes);
C1.loja.editar("arena", (c) => ({ ...c, nome: "Outra" }));
await C1.loja.flush();
const parcial = await P.importarPacote(mestre.blob, { ...C1.opcoes, decisoes: { arena: "copia" } });
t("a cena igual é pulada e o Encontro igual é copiado", [acoes(parcial), parcial.encontro.acao], [["copia", "pular"], "copia"]);
t("o token do porão segue na cena de sempre", Object.values(C1.encontros.lerVtt(parcial.encontro.id).tokens).map((k) => k.cenaId),
  ["cena-copia-um-1", "cena-copia-um-1", "porao"]);

const substituida = await P.importarPacote(mestre.blob, { ...B.opcoes, decisoes: "substituir" });
t("Substituir: mesmos ids, conteúdo do arquivo", [substituida.ok, acoes(substituida), B.loja.lerCena("arena").nome, B.loja.lerCena("porao").nome],
  [true, ["substituir", "substituir"], "Arena de Treino", "Porão"]);

/* Substituir o Encontro na origem não tira ficha nem combatente. */
const A1 = await origem();
A1.encontros.gravar(M.normalizarEncontro({ ...encontroInicial, combatentes: [...encontroInicial.combatentes, { id: "cmb-reforco", tipo: "marcador", nome: "Reforço" }] }));
A1.encontros.gravarVtt("enc-1", { ...A1.encontros.lerVtt("enc-1"), tokens: { ...A1.encontros.lerVtt("enc-1").tokens, "cmb-marcador": { cenaId: "arena", x: 999, y: 999 } } });
const perguntaEncontro = await P.importarPacote(mestre.blob, A1.opcoes);
t("Encontro diferente pergunta", perguntaEncontro.conflitos?.map((c) => [c.tipo, c.id]), [["encontro", "enc-1"]]);
const subEncontro = await P.importarPacote(mestre.blob, { ...A1.opcoes, decisoes: { "enc-1": "substituir" } });
const depois = A1.encontros.ler("enc-1");
t("a posição volta a do arquivo", [subEncontro.encontro, A1.encontros.lerVtt("enc-1").tokens["cmb-marcador"].x], [{ id: "enc-1", acao: "substituir" }, 100]);
t("ficha, referência, luta e combatente só daqui ficam",
  [depois.combatentes[1].ficha?.nome, depois.combatentes[2].fichaRef?.id, depois.status, depois.rodada, depois.combatentes.map((c) => c.id)],
  ["SEGREDO-DA-FICHA", "ficha-da-heroina", "ativo", 3, ["cmb-marcador", "cmb-criatura", "cmb-pj", "cmb-reforco"]]);

/* ============================================================ */
/* 5. ACIMA DE 400 MB, ANTES DO PARSE                            */
/* ============================================================ */

{
  const um = new Uint8Array(MB);
  let faltam = 401;
  const zeros = new ReadableStream({ pull(c) { if (faltam-- === 0) c.close(); else c.enqueue(um); } });
  const bomba = await new Response(zeros.pipeThrough(new CompressionStream("gzip"))).blob();
  const E = aparelho("bomba");
  const parse = JSON.parse;
  let chamadas = 0;
  JSON.parse = (...args) => { chamadas++; return parse(...args); };
  let r;
  try { r = await P.importarPacote(bomba, E.opcoes); } finally { JSON.parse = parse; }
  t("acima de 400 MB descomprimidos aborta", [aviso(r), r.indice], [A.PACOTE_GRANDE, 0]);
  t("sem parse e sem gravar nada", [chamadas, E.gravacoes(), E.blobs()], [0, 0, 0]);
}

/* ============================================================ */
/* 6. O EXPORTADOR RECUSA O QUE O IMPORTADOR RECUSARIA           */
/* ============================================================ */

{
  const imagens = new Map();
  const registrar = (bytes) => { const s = sha(bytes); imagens.set(s, bytes); return s; };
  const deposito = { original: async (s) => (imagens.has(s) ? blobDe(imagens.get(s)) : null) };
  const cenaCom = (id, extra = {}) => ({ id, nome: id, grade: { celulaPx: 70 }, pisos: [{ id: "p", ...extra }] });
  const comMapas = (...shas) => cenaCom("c", { mapas: shas.map((midia) => ({ midia })) });
  const tentar = async (cenas) => aviso(await P.exportarPacote({ cenas, deposito, agora: () => T0 }));
  const paredes = (n, prefixo) => Array.from({ length: n }, (_, i) => ({ id: `${prefixo}${i}`, a: [i, 0], b: [i, 1] }));

  t("imagem de 8192 x 8192 passa", await tentar([comMapas(registrar(png(8192, 8192, "teto")))]), "ok");
  t("acima de 67 MP", await tentar([comMapas(registrar(png(8193, 8192, "pixels")))]), A.IMAGEM_GRANDE);
  t("lado acima de 16.384", await tentar([comMapas(registrar(png(16385, 10, "lado")))]), A.IMAGEM_GRANDE);
  t("imagem acima de 50 MB", await tentar([comMapas(registrar(png(10, 10, "peso", 50 * MB)))]), A.IMAGEM_GRANDE);
  t("mais de 200 MP no lote", await tentar([comMapas(...["1", "2", "3"].map((s) => registrar(png(8192, 8192, `lote${s}`))))]), A.IMPORTACAO_GRANDE);
  t("500 luzes passam", await tentar([cenaCom("c", { luzes: Array.from({ length: 500 }, (_, i) => ({ id: `l${i}` })) })]), "ok");
  t("501 luzes", await tentar([cenaCom("c", { luzes: Array.from({ length: 501 }, (_, i) => ({ id: `l${i}` })) })]), A.ELEMENTOS_DEMAIS);
  t("2001 portais", await tentar([cenaCom("c", { portas: Array.from({ length: 2001 }, (_, i) => ({ id: `d${i}`, a: [i, 0], b: [i, 1] })) })]), A.ELEMENTOS_DEMAIS);
  t("20.001 paredes somadas entre cenas", await tentar([1, 2, 3].map((n) => cenaCom(`c${n}`, { paredes: paredes(6667, "w") }))), A.ELEMENTOS_DEMAIS);
  const gorda = (id) => ({ ...cenaCom(id), texto: "x".repeat(1_190_000) });
  t("JSON sem imagem acima de 20 MB", await tentar(Array.from({ length: 18 }, (_, i) => gorda(`g${i}`))), A.ARQUIVO_GRANDE);
  t("cena acima de 1.200.000", await tentar([{ ...cenaCom("c"), texto: "x".repeat(1_200_001) }]), "Cena no Limite");
  const semEscala = await P.exportarPacote({ cenas: [{ id: "s", pisos: [] }], deposito });
  t("cena sem escala pede calibração", [semEscala.ok, semEscala.calibrar, semEscala.cenaId], [false, true, "s"]);
  const falta = await P.exportarPacote({ cenas: [comMapas("f".repeat(64))], deposito });
  t("imagem que o aparelho não tem", [aviso(falta), falta.faltando], ["Imagem Ausente", ["f".repeat(64)]]);
  t("cena de versão mais nova", await tentar([{ ...cenaCom("c"), versao: 2 }]), A.VERSAO_NAO_SUPORTADA);
  t("sem cena", await tentar([]), "Pacote sem Cena");
  t("nome do arquivo sem acento", [P.nomeDoArquivo([{ nome: "  Porão: Ala Leste! " }]), P.nomeDoArquivo([{ nome: "" }])], ["porao-ala-leste.grimorio-cena", "cena.grimorio-cena"]);
  const traidor = P.estruturaDoEncontro({ id: "e", combatentes: [{ id: "x", tipo: "personagem", visao: null, flags: { lado: "inimigo" } }] });
  t("personagem do lado inimigo não fica Oculto", traidor.combatentes[0].visao, "nome");
  const forcado = P.estruturaDoEncontro({ id: "e", combatentes: [{ id: "x", tipo: "personagem", visao: "oculta" }] });
  t("visão escrita num personagem não vale", forcado.combatentes[0].visao, "nome");

  /* 4 imagens de 40 MB que o gzip não encolhe: o arquivo passaria de 150 MB. */
  const ruidosas = [0, 1, 2, 3].map(() => registrar(png(10, 10, "r", 0)));
  ruidosas.forEach((_, i) => {
    const bytes = Buffer.concat([png(10, 10, `ruido${i}`), randomFillSync(Buffer.alloc(40 * MB))]);
    ruidosas[i] = registrar(bytes);
  });
  t("arquivo comprimido acima de 150 MB", await tentar([comMapas(...ruidosas)]), A.ARQUIVO_GRANDE);
  imagens.clear();
}

/* ============================================================ */
/* 7. ARQUIVO RUIM NÃO GRAVA NADA                                */
/* ============================================================ */

{
  const E = aparelho("ruim");
  const com = async (muda) => {
    const p = JSON.parse(textoMestre);
    muda(p);
    const r = await P.importarPacote(arquivoDe(p), E.opcoes);
    return aviso(r);
  };
  t("bytes trocados não batem com o SHA-256", await com((p) => {
    const b = Buffer.from(p.midia[1].dados, "base64");
    b[b.length - 6] ^= 1;
    p.midia[1].dados = b.toString("base64");
  }), A.IMAGEM_INVALIDA);
  t("dimensão declarada diferente do cabeçalho", await com((p) => { p.midia[0].largura += 1; }), A.DIMENSAO_NAO_CONFERE);
  t("tipo declarado diferente", await com((p) => { p.midia[0].tipo = "image/webp"; }), A.IMAGEM_INVALIDA);
  t("imagem que falta", await com((p) => { p.midia = []; }), A.IMAGEM_INVALIDA);
  t("versão mais nova", await com((p) => { p.versao = 2; }), "Pacote de Versão Mais Nova");
  t("formato de outro arquivo", await com((p) => { p.formato = "outro"; }), A.VERSAO_NAO_SUPORTADA);
  t("cena que o normalizador recusa não some calada", await com((p) => { delete p.cenas[0].id; }), A.ARQUIVO_INVALIDO);
  t("duas cenas com o mesmo id", await com((p) => { p.cenas[1].id = p.cenas[0].id; }), A.ARQUIVO_INVALIDO);
  t("cena de versão mais nova no arquivo", await com((p) => { p.cenas[0].versao = 2; }), A.VERSAO_NAO_SUPORTADA);
  t("mapa de versão mais nova no arquivo", await com((p) => { p.encontro.vtt.versao = 2; }), A.VERSAO_NAO_SUPORTADA);
  t("paredes demais no arquivo", await com((p) => {
    p.cenas[0].pisos[0].paredes = Array.from({ length: 20001 }, (_, i) => ({ id: `w${i}`, a: [i, 0], b: [i, 1] }));
  }), A.ELEMENTOS_DEMAIS);
  t("cena sem escala pede calibração", await com((p) => { p.cenas[0].grade.celulaPx = null; }), null);
  t("gzip inválido", aviso(await P.importarPacote(new Blob([Buffer.from("nada")]), E.opcoes)), A.ARQUIVO_INVALIDO);
  t("nada foi gravado por nenhum deles", [E.gravacoes(), E.blobs(), E.encontros.lista.size], [0, 0, 0]);

  /* Ficha e `__proto__` colados por um terceiro não entram. */
  const sujo = textoMestre
    .replace('"motor":null', '"motor":"afty","ficha":{"nome":"INTRUSO"},"__proto__":{"x":1}')
    .replace('"extraDoFuturo":{', '"extraDoFuturo":{"__proto__":{"x":1},');
  const r = await P.importarPacote(arquivoDe(sujo), E.opcoes);
  t("pacote de terceiro entra limpo", [r.ok, texto(E, "afty_cena_v1:arena").includes("__proto__"), JSON.stringify([...E.encontros.lista.values()]).includes("INTRUSO")], [true, false, false]);

  const F = aparelho("sem-dev", { dev: false });
  t("sem dev_vtt nada é feito", [aviso(await P.importarPacote(mestre.blob, F.opcoes)), F.gravacoes(), F.blobs()], ["VTT Desligado", 0, 0]);
}

/* Falha no meio desfaz. */
{
  const E = aparelho("meio");
  const r = await P.importarPacote(mestre.blob, { ...E.opcoes, encontros: { ...E.encontros, gravarVtt: () => ({ ok: false, erro: "Sem Espaço" }) } });
  t("o mapa que não grava desfaz as cenas, o Encontro e a mídia",
    [aviso(r), r.sobras, E.loja.lerCena("arena"), E.loja.lerCena("porao"), E.encontros.lista.size, E.blobs()],
    ["Sem Espaço", [], null, null, 0, 0]);

  const F = aparelho("meio2");
  await P.importarPacote(mestre.blob, F.opcoes);
  F.loja.editar("arena", (c) => ({ ...c, nome: "Daqui" }));
  await F.loja.flush();
  F.encontros.gravarVtt("enc-1", { ...F.encontros.lerVtt("enc-1"), cenaAtiva: "porao" });
  const antes = [texto(F, "afty_cena_v1:arena"), texto(F, "afty_vtt_v1:enc-1")];
  let chamadas = 0;
  const encontros = { ...F.encontros, gravar: (e) => (++chamadas === 1 ? false : F.encontros.gravar(e)) };
  const falha = await P.importarPacote(mestre.blob, { ...F.opcoes, encontros, decisoes: "substituir" });
  t("Substituir que falha devolve a cena byte a byte e o mapa de antes",
    [falha.ok, falha.aviso, falha.sobras, texto(F, "afty_cena_v1:arena") === antes[0], texto(F, "afty_vtt_v1:enc-1") === antes[1]],
    [false, "Encontro Não Gravado", [], true, true]);
}

/* Lote de dois arquivos: o segundo ruim impede o primeiro, porque preparar não grava. */
{
  const E = aparelho("lote");
  const ruim = JSON.parse(textoMestre);
  ruim.midia[0].largura += 1;
  const r = await conferirLote([mestre.blob, arquivoDe(ruim)], P.inspecionarPacote);
  t("o lote inteiro é recusado", [aviso(r), r.indice], [A.DIMENSAO_NAO_CONFERE, 1]);
  const bom = await conferirLote([mestre.blob], P.inspecionarPacote);
  const preparo = await P.prepararImportacao(bom.itens[0], E.opcoes);
  t("preparar não grava", [preparo.ok, E.gravacoes(), E.blobs()], [true, 0, 0]);

  const semPorta = await P.importarPacote(mestre.blob, { ...E.opcoes, encontros: null });
  t("sem a lista, o Encontro volta preparado", [semPorta.ok, semPorta.encontro, semPorta.encontroPendente.estrutura.id, E.storage.m.has("afty_vtt_v1:enc-1")],
    [true, null, "enc-1", false]);
}

/* Cena apagada na nuvem: id novo, sempre o mesmo. */
{
  const E = aparelho("lapide");
  E.storage.m.set("nuvem_vtt_estado_v1", JSON.stringify({ usuario: "u", apagadas: { "afty_cena_v1:arena": 3, "afty_vtt_v1:enc-1": 2 } }));
  const r = await P.importarPacote(mestre.blob, E.opcoes);
  t("o id apagado entra como -r1", [r.cenas.map((c) => c.id), r.encontro], [["arena-r1", "porao"], { id: "enc-1-r1", acao: "criar" }]);
  t("as referências seguem o id novo", [E.loja.lerCena("porao").pisos[0].regioes[0].destino.cenaId, E.encontros.lerVtt("enc-1-r1").tokens["cmb-marcador"].cenaId], ["arena-r1", "arena-r1"]);
  const gravado = E.gravacoes();
  const de = await P.importarPacote(mestre.blob, E.opcoes);
  t("a segunda importação também não duplica", [acoes(de), de.encontro.acao, E.gravacoes() - gravado], [["pular", "pular"], "pular", 0]);
}

/* ============================================================ */
/* 8. SEM CONTEÚDO DO MESTRE                                     */
/* ============================================================ */

{
  const A2 = await origem();
  A2.encontros.gravarVtt("enc-1", {
    ...A2.encontros.lerVtt("enc-1"),
    tokens: { ...A2.encontros.lerVtt("enc-1").tokens, "cmb-pj": { cenaId: "porao", x: 50, y: 50, escondido: true } },
  });
  const jogadores = await exportar(A2, { incluirMestre: false });
  const pj = await jsonDoPacote(jogadores);
  const escrito = await textoDoPacote(jogadores);
  const arena = pj.cenas[0];
  const p0 = arena.pisos[0];
  t("nada do Mestre aparece no arquivo",
    ["O Vilão é o Prefeito", "Só Para Um", "conta-do-mestre", "conta-do-jogador", "d-mestre", "armadilha", "porta-secreta", "campo-novo", "extraParede",
      "covil-secreto", "Chefe Oculto", "cmb-criatura", "Heroína", "cmb-pj", "aura"].filter((s) => escrito.includes(s)), []);
  t("notas e desenhos para todos", [arena.notas.map((n) => n.id), arena.desenhos.map((d) => [d.id, d.autor]), pj.conteudoDoMestre], [["n-todos", "n-solta"], [["d-todos", null]], false]);
  t("a nota solta vai sem lugar", [arena.notas[1].x, arena.notas[1].y, arena.notas[1].texto], [null, null, "Sem lugar"]);
  t("a porta secreta vira parede no mesmo lugar", [p0.portas.map((p) => p.id), p0.paredes.filter((p) => p.a[0] === 170).map((p) => [p.tipo, p.a, p.b, p.bloqueia])],
    [["porta-normal"], [["parede", [170, 0], [240, 0], { movimento: true, visao: "sim", luz: "sim" }]]]);
  t("luz presa a quem eles não veem sai", [p0.luzes.map((l) => l.id), p0.regioes.map((r) => r.id)], [["tocha", "lanterna"], ["escada"]]);
  t("Oculto e Esconder no Mapa saem do Encontro e do mapa",
    [pj.encontro.estrutura.combatentes.map((c) => c.id), Object.keys(pj.encontro.vtt.tokens), pj.encontro.vtt.movimento.excecoes],
    [["cmb-marcador"], ["cmb-marcador"], {}]);
  t("a Vida vai só de quem está Aberto", pj.encontro.estrutura.combatentes[0].vida, { pv: 7, pvMax: 10 });

  const G = aparelho("jogador");
  const r = await P.importarPacote(jogadores.blob, G.opcoes);
  t("o pacote dos jogadores importa", [r.ok, acoes(r)], [true, ["criar", "criar"]]);
  const volta = await exportar(G, { incluirMestre: false });
  t("e volta igual", dados(await jsonDoPacote(volta)), dados(pj));
  const naOrigem = await P.importarPacote(jogadores.blob, A2.opcoes);
  t("no aparelho do Mestre não pede para apagar os segredos", [naOrigem.ok, acoes(naOrigem), naOrigem.encontro?.acao], [true, ["pular", "pular"], "pular"]);
}

/* Uma cena sem Encontro e sem conteúdo do Mestre sai igual nos dois modos. */
{
  const limpa = {
    id: "l", nome: "Limpa", criadoEm: T0, atualizadoEm: T0, grade: { celulaPx: 50 }, ambiente: { luz: "penumbra", cor: "#112233" },
    pisos: [{
      id: "p", nome: "P", alturaM: 3, paredes: [{ id: "w", a: [0, 0], b: [1, 0], tipo: "janela" }], portas: [{ id: "d", a: [1, 0], b: [2, 0], solta: true }],
      luzes: [{ id: "z", x: 1, y: 1, cor: "#ff0000" }], regioes: [{ id: "r", forma: { tipo: "poligono", pontos: [[0, 0], [1, 0], [1, 1]] }, comportamento: "escuridao" }],
      nevoa: { ligada: true, passos: [{ modo: "revelar", forma: { tipo: "circulo", pontos: [[0, 0], [1, 0]] } }] },
    }],
    desenhos: [{ id: "t", forma: "texto", texto: "oi", pontos: [[0, 0]] }], notas: [{ id: "n", x: 0, y: 0, texto: "a", publico: "todos" }],
  };
  t("nenhum campo conhecido se perde sem Conteúdo do Mestre", P.jsonCanonico(P.cenaParaJogadores(limpa)), P.jsonCanonico(C.normalizarCena(limpa)));
}

/* ============================================================ */
/* 9. O MÓDULO                                                   */
/* ============================================================ */

const fonte = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const codigo = fonte("../src/systems/afty/encontros/vtt/pacote.js");
t("o módulo nunca grava chave direto", /\.setItem\(|\.removeItem\(|from "\.\.\/(modelo|usar-encontro|listas)|nuvem\//.test(codigo.replace(/\/\*[\s\S]*?\*\//g, "")), false);
t("sem U+2014", [codigo, fonte("./t-vtt-pacote.mjs")].some((s) => s.includes(String.fromCharCode(0x2014))), false);
t("a chave do estado da nuvem é a de lá", fonte("../src/nuvem/nuvem-sync.js").includes('const CHAVE_ESTADO_VTT = "nuvem_vtt_estado_v1"'), true);
t("visões, lados e versão do Encontro são os do modelo",
  [codigo.includes(`const VISOES = ${JSON.stringify(M.VISAO_ORDEM).replace(/,/g, ", ")};`), codigo.includes('const LADOS = ["inimigo", "jogador", "aliado"];'), M.VERSAO_ENCONTRO],
  [true, true, 2]);
t("a estrutura exportada é um Encontro que o modelo lê sem mudar", P.jsonCanonico(M.normalizarEncontro(pacoteMestre.encontro.estrutura).combatentes), P.jsonCanonico(pacoteMestre.encontro.estrutura.combatentes));

/* T-61: Cenas Salvas exporta o pacote. */
{
  const tela = fonte("../src/systems/afty/encontros/telas/EncontroTela.jsx");
  t("T-61. Cenas Salvas tem o botão do pacote, com o Encontro só na cena que ele usa, e a recusa vira aviso",
    [tela.includes("onClick={() => exportarDoPacote(e.id)}>Exportar Pacote</button>"), tela.includes("encontro: comEncontro ? encontro : null, vtt: comEncontro ? vtt.chave : null"), tela.includes("else setErroDaCena(r.aviso ??")], [true, true, true]);
}

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

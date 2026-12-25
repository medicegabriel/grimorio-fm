/* Os contratos do VTT dos Encontros, C-01 a C-21 (T-03, 2026-12-07).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 4.4 e 6.3. Os módulos moram em
   src/systems/afty/encontros/vtt/contrato-*.js, todos FOLHA (zero imports).

   Este assert prende:
   1. a forma das folhas: nenhum import e nenhum travessão U+2014;
   2. todo normalizador é idempotente, não muda a entrada e não quebra com lixo;
   3. campo desconhecido: guardado nos documentos que moram no aparelho e na nuvem
      pessoal (chave do VTT, cena, mídia), descartado no que cruza a fronteira
      (vista, lance, delegação, evento, macro, extensão, espaço, automação, pacote).
      A chave `__proto__` sai sempre;
   4. os tetos exatos (igual passa, um a mais recusa) e os padrões do plano;
   5. o id de evento, de execução e de passo de macro (C-12 a C-14): dois eventos do
      mesmo tipo no mesmo lance dão ids diferentes, e o mesmo evento relido dá o mesmo id;
   6. os casos de asserts/vtt-segmentos-casos.json (que T-16 e T-28 também rodam):
      a forma, cada `cruza` recalculado por um teste de orientação exato e cada
      `bloqueia` contra contrato-cena.js;
   7. as cópias: cada constante copiada de outro módulo confere com o original,
      lido como texto quando importar puxaria o motor. */

import { readFileSync, readdirSync } from "node:fs";

const PASTA = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const MODULOS = [
  "contrato-chave.js", "contrato-cena.js", "contrato-midia.js", "contrato-espaco.js", "contrato-limites.js",
  "contrato-pacote.js", "contrato-delegacao.js", "contrato-macro.js", "contrato-sala.js", "contrato-vista.js",
  "contrato-automacao.js", "contrato-desenhista.js",
];
const M = {};
for (const nome of MODULOS) M[nome] = await import(new URL(nome, PASTA).href);
const K = M["contrato-chave.js"];
const C = M["contrato-cena.js"];
const MI = M["contrato-midia.js"];
const E = M["contrato-espaco.js"];
const L = M["contrato-limites.js"];
const PA = M["contrato-pacote.js"];
const D = M["contrato-delegacao.js"];
const MA = M["contrato-macro.js"];
const S = M["contrato-sala.js"];
const V = M["contrato-vista.js"];
const AU = M["contrato-automacao.js"];
const DE = M["contrato-desenhista.js"];
const P = await import(new URL("../src/nuvem/sala-projecao.js", import.meta.url).href);
const casos = JSON.parse(ler("./vtt-segmentos-casos.json"));

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
/* Igualdade do TEXTO, com a ordem das chaves: é o que a nuvem guarda e compara. */
const tTexto = (nome, real, esp) => t(nome, JSON.stringify(real), JSON.stringify(esp));
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const temProprio = (o, k) => !!o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k);
const TRAVESSAO = String.fromCharCode(0x2014);
const SHA = "a".repeat(64);
const SHA2 = "b".repeat(64);

/* ---------------------------------------------------------------- 1. as folhas */

for (const nome of MODULOS) {
  const texto = readFileSync(new URL(nome, PASTA), "utf8");
  t(`${nome}: sem import`, /^\s*import\b|\bimport\s*\(|\brequire\s*\(/m.test(texto), false);
  t(`${nome}: sem travessão`, texto.includes(TRAVESSAO), false);
}
t("todo contrato-*.js da pasta está na lista", readdirSync(PASTA).filter((f) => /^contrato-.*\.js$/.test(f)).sort(), [...MODULOS].sort());
t("casos de segmentos sem travessão", ler("./vtt-segmentos-casos.json").includes(TRAVESSAO), false);
t("este assert sem travessão", ler("./t-vtt-contrato.mjs").includes(TRAVESSAO), false);

/* ---------------------------------------------------------------- 2. idempotência, entrada intacta e lixo */

const LIXO = [undefined, null, 0, 1, -1, "", "x", "__proto__", [], [1, 2], {}, { a: 1 }, true, NaN, Infinity, [[1, 2], [3, 4]]];

function idempotente(nome, f, entrada) {
  const antes = clone(entrada);
  let a;
  let b;
  try {
    a = f(entrada);
    b = f(clone(a));
  } catch (e) {
    bad.push(`${nome}: quebrou com ${JSON.stringify(entrada)}: ${e.message}`);
    return undefined;
  }
  tTexto(`idempotente: ${nome}`, b, a);
  t(`entrada intacta: ${nome}`, entrada, antes);
  return a;
}

function aguentaLixo(nome, f) {
  for (const lixo of LIXO) {
    let r;
    try {
      r = f(lixo);
      f(clone(r));
    } catch (e) {
      bad.push(`${nome}: quebrou com o lixo ${String(lixo)}: ${e.message}`);
      continue;
    }
    t(`${nome}: lixo ${String(lixo)} volta JSON`, r === undefined ? "undefined" : typeof JSON.stringify(r), "string");
  }
}

/* As entradas completas, com um campo desconhecido em cada nível. */
const FUT = { veioDoFuturo: { n: [1, 2] } };
const movimento = (opId, extra = {}) => ({
  opId, tokenId: "c1", de: { cenaId: "cena1", piso: "p1", x: 0, y: 0, ...FUT }, para: { cenaId: "cena1", x: 150, y: 75.257 },
  caminho: [[0, 0], [75, 0], [150, 75.257]], custoM: 4.5, autor: { conta: "u1", papel: "jogador", combatente: "c1" },
  modo: "naVez", publico: ["u1", "u1", "m1"], em: 1765000000000, desfeito: false, ...FUT, ...extra,
});
const chaveCompleta = {
  versao: 1, encontroId: "e1", cenaAtiva: "cena1",
  tokens: {
    c1: { cenaId: "cena1", piso: "p1", x: 10.257, y: -0.001, elevacao: 3, escondido: true, tamanhoManual: "grande", luzId: "l1", versao: 4, ...FUT },
    c2: { cenaId: "cena1", x: 5 },
    __proto__: { cenaId: "cena1", x: 1, y: 1 },
  },
  avulsos: [{ id: "a1", cenaId: "cena1", x: 1, y: 2, midia: SHA.toUpperCase(), nome: "Barril", escala: 2, ...FUT }, { id: "a1", cenaId: "cena1", x: 9, y: 9 }],
  movimento: { modo: "aprovacao", limitar: "sugerir", diagonal: "alternada", excecoes: { c1: "livre", c2: "voar" }, ...FUT },
  automacao: { pausada: true, itens: { ataqueBasico: "automatico", itemDoFuturo: "sugerir", ruim: "talvez" }, excecoes: { c1: { u1: "desligado" }, c2: {} }, ...FUT },
  visao: { revelarAoSerVisto: "automatico", compartilhadaEntreJogadores: false, ...FUT },
  trilha: [movimento("m2"), movimento("m1")],
  ...FUT,
};
const cenaCompleta = {
  id: "cena1", versao: 1, nome: "Cripta", grupo: "afty", etiquetas: [" masmorra ", "masmorra", "", 3], pasta: "pasta1", miniatura: SHA,
  grade: { tipo: "hexColunas", celulaPx: 70, deslocX: 3.333, deslocY: -0.004, metrosPorCelula: 1.5, ...FUT },
  largura: 2000, altura: 1500, ambiente: { luz: "penumbra", cor: "#AABBCC", ...FUT },
  pisos: [
    "lixo",
    {
      id: "p1", nome: "Térreo", alturaM: 0,
      mapas: [{ midia: SHA, x: 0, y: 0, largura: 2000, altura: 1500, rotacao: -90, ...FUT }, { midia: "ruim" }],
      paredes: [
        { id: "w1", a: [0, 0], b: [100, 0], tipo: "objeto", bloqueia: { movimento: false, ...FUT }, ...FUT },
        { id: "w2", a: [5, 5], b: [5, 5] },
        { id: "w1", a: [0, 0], b: [0, 100] },
      ],
      portas: [{ id: "d1", a: [0, 0], b: [0, 50], estado: "trancada", secreta: true, solta: true, ...FUT }, { id: "d2", a: [1, 1], b: [2, 2], estado: "quebrada" }],
      luzes: [{ id: "l1", x: 10, y: 10, raioClaroM: 6, raioPenumbraM: 3, cor: "#FFAA00", intensidade: 2, bloqueadaPorParede: false, presaA: "c1", ligada: false, ...FUT }],
      regioes: [
        { id: "r1", forma: { tipo: "poligono", pontos: [[0, 0], [10, 0], [10, 10]], ...FUT }, comportamento: "passagem", destino: { cenaId: "cena2", piso: "p9", x: 1, y: 2, ...FUT }, visivelPara: "mestre", ...FUT },
        { id: "r2", forma: { tipo: "circulo", pontos: [[0, 0], [5, 0]] }, comportamento: "terrenoDificil", destino: { cenaId: "cena2", x: 1, y: 2 } },
        { id: "r3", forma: { tipo: "retangulo", pontos: [[0, 0], [5, 0], [9, 9]] } },
      ],
      nevoa: { ligada: true, passos: [{ modo: "revelar", forma: { tipo: "retangulo", pontos: [[0, 0], [50, 50]] }, ...FUT }, { modo: "apagar", forma: { tipo: "retangulo", pontos: [[0, 0], [1, 1]] } }], ...FUT },
      ...FUT,
    },
    { id: "p2", ordem: 5 },
  ],
  desenhos: [
    { id: "d1", autor: "u1", camada: "mestre", forma: "texto", cor: "#123ABC", pontos: [[1, 1]], publico: "todos", piso: "p1", texto: "Aqui", ...FUT },
    { id: "d2", camada: "publica", forma: "linha", pontos: [[0, 0], [1, 1]], publico: ["u1", "u1", "u2"], texto: "some" },
    { id: "d3", pontos: [] },
  ],
  notas: [{ id: "n1", x: 1, y: 1, titulo: "Baú", texto: "**Ouro**", publico: ["u1"], piso: "p1", ...FUT }, { id: "n2", x: 3, y: 4 }],
  origem: { formato: "uvtt", versaoFormato: 0.3, produtor: "Dungeondraft", arquivo: "cripta.dd2vtt", sha256: SHA, importadoEm: 1765000000000, ...FUT },
  criadoEm: 1765000000000, atualizadoEm: 1765000000001,
  ...FUT,
};
const vistaCompleta = {
  area: {
    poligono: [[[0.4, 0.6], [100.5, 0], [100, 99.49], ["x", 1]], [[0, 0], [1, 1]]],
    memoria: { celulaPx: 70, faixas: [[0, 5, 7], [0, 1, 3], [0, 4, 4], [1, 0, 0], [2, 3, 1], [1, -1, 2]], ...FUT },
    elementos: {
      cabecalho: { cenaId: "cena1", piso: "p1", nome: "Cripta", grade: { tipo: "hexLinhas", celulaPx: 70, ...FUT }, ambiente: { luz: "escuridao", cor: "#ABCDEF" }, largura: 2000, altura: 1500, ...FUT },
      paredes: [{ a: [0, 0], b: [10.4, 0], visao: "limitada", tipo: "terreno", ...FUT }, { a: [1, 1], b: [1.2, 1.4] }],
      portas: [{ id: "d1", a: [0, 0], b: [0, 50], estado: "aberta", secreta: true, ...FUT }],
      luzes: [{ id: "l1", x: 10.6, y: 10, raioClaroM: 6, raioPenumbraM: 3, cor: "#FFAA00", intensidade: 2, presaA: "c1" }],
      regioes: [{ id: "r1", forma: { tipo: "poligono", pontos: [[0, 0], [10, 0], [10, 10]] }, comportamento: "passagem", destino: { cenaId: "x" } }],
      notas: [{ id: "n1", x: 1, y: 1, titulo: "Baú", texto: "Ouro", publico: "todos" }],
      ...FUT,
    },
    ...FUT,
  },
  tokens: [
    { combatenteId: "c1", x: 10.257, y: 5, elevacao: 1, nome: "Ana", barra: { faixa: "ate_a_metade", pv: 3 }, retrato: SHA, ...FUT },
    { combatenteId: "c2", x: 3, nome: "Lobo", barra: { pv: 7, pvMax: 10 }, retrato: SHA },
    { combatenteId: "c1", x: 99, y: 99 },
  ],
  blocos: [3, 1, 3, -1, 2.5, 0],
  ...FUT,
};
const macroCompleta = {
  id: "golpe.duplo", nome: "Golpe Duplo", versao: 2, gatilho: "inicioDoTurno",
  passos: [
    { escolher: { tipo: "gabarito", gabarito: { forma: "cone", raioM: 4.555 }, ...FUT } },
    { rolar: { formula: "1d20+5", porAlvo: true } },
    { se: { condicao: "total >= 15", pular: 9 } },
    { operar: { tipo: "dano", valor: "2d6", tipoDano: "cortante", porAlvo: true } },
    { registrar: { texto: "Golpe Duplo" } },
  ],
  ...FUT,
};
const lanceCompleto = {
  opId: "op-1", esperado: { versao: 3, status: "ativo", rodada: 2, ativoId: "c1", ...FUT },
  documento: { id: "e1", ordem: ["c1", "c2"] },
  sessoes: [{ combatente: "c1", versaoEsperada: 4, sessao: { hp: 10 }, ...FUT }],
  eventos: [{ tipo: "tokenMovido", dados: { tokenId: "c1" }, ...FUT }, { tipo: "tokenMovido", dados: { tokenId: "c2" } }, { tipo: "turno" }],
  ...FUT,
};
const passoCompleto = {
  chave: "ataqueBasico", modoEfetivo: "sugerir", motorDoAtacante: "afty", motorDoAlvo: "252",
  entrada: { usoId: "u1", alvos: ["c2", "c2", "c3", 7], rolagem: { formula: "1d20+5", dados: [{ lados: 20, valor: 17 }, { lados: 20, valor: 21 }], total: 22, ...FUT }, ...FUT },
  resultado: {
    dados: [{ lados: 6, valor: 4 }], critico: true, raioNegro: false, tipo: "cortante", rdAplicada: 2, multiplicador: 1.5,
    operacoes: [{ tipo: "dano", alvo: "c2", valor: 9 }, { tipo: "explodir" }], ...FUT,
  },
  origem: "automatico", ...FUT,
};
const delegacaoCompleta = { id: "g1", combatente: "c1", de: "u1", para: "u2", escopo: "mover", ate: "fimDoTurno", desde: { rodada: 2, vez: "c1", ...FUT }, encerradaEm: null, motivo: "revogada", intervencao: false, ...FUT };
const extensaoCompleta = {
  id: "kit.cripta", nome: "Kit da Cripta", versao: "1.2.3", autor: "Mesa", permissoes: ["criarMacros", "rootDoBanco", "criarMacros"],
  conteudo: {
    publico: {
      marcadores: [{ id: "veneno", nome: "Veneno", icone: SHA, ...FUT }, { id: "ruim#1" }],
      gabaritos: [{ id: "cone6", nome: "Cone", forma: "cone", raioM: 6 }, { id: "sem-raio", forma: "cone" }],
      cenas: [cenaCompleta, { semId: true }],
      tabelas: [{ id: "saque", nome: "Saque", linhas: ["Ouro", 3, "Prata"] }],
      ...FUT,
    },
    mestre: { macros: [macroCompleta, { id: "ruim", versao: 1, gatilho: "manual", passos: [{ voar: {} }] }], ...FUT },
  },
  ...FUT,
};
const pacoteCompleto = {
  formato: "grimorio-cena", versao: 1, geradoEm: 1765000000000, app: "FichaFM",
  cenas: [cenaCompleta, { semId: true }],
  midia: [{ sha256: SHA, tipo: "image/webp", largura: 10, altura: 10, dados: "AAAA", ...FUT }, { sha256: SHA, tipo: "image/webp", largura: 10, altura: 10, dados: "BBBB" }],
  encontro: { estrutura: { id: "e1", combatentes: [] }, vtt: chaveCompleta, ...FUT },
  conteudoDoMestre: true,
  ficha: { nome: "Nunca Entra" },
  ...FUT,
};

const NORMALIZADORES = [
  ["chave: normalizarToken", K.normalizarToken, chaveCompleta.tokens.c1],
  ["chave: normalizarAvulso", K.normalizarAvulso, chaveCompleta.avulsos[0]],
  ["chave: normalizarPosicao", K.normalizarPosicao, movimento("m").de],
  ["chave: normalizarMovimento", K.normalizarMovimento, movimento("m")],
  ["chave: normalizarTrilha", K.normalizarTrilha, chaveCompleta.trilha],
  ["chave: normalizarConfMovimento", K.normalizarConfMovimento, chaveCompleta.movimento],
  ["chave: normalizarConfAutomacao", K.normalizarConfAutomacao, chaveCompleta.automacao],
  ["chave: normalizarConfVisao", K.normalizarConfVisao, chaveCompleta.visao],
  ["chave: normalizarChaveVtt", K.normalizarChaveVtt, chaveCompleta],
  ["chave: normalizarAutorDoMovimento", K.normalizarAutorDoMovimento, { conta: "u1", papel: "rei" }],
  ["cena: normalizarParede", C.normalizarParede, cenaCompleta.pisos[1].paredes[0]],
  ["cena: normalizarPorta", C.normalizarPorta, cenaCompleta.pisos[1].portas[0]],
  ["cena: normalizarLuz", C.normalizarLuz, cenaCompleta.pisos[1].luzes[0]],
  ["cena: normalizarForma", C.normalizarForma, cenaCompleta.pisos[1].regioes[0].forma],
  ["cena: normalizarRegiao", C.normalizarRegiao, cenaCompleta.pisos[1].regioes[0]],
  ["cena: normalizarNevoa", C.normalizarNevoa, cenaCompleta.pisos[1].nevoa],
  ["cena: normalizarDesenho", C.normalizarDesenho, cenaCompleta.desenhos[0]],
  ["cena: normalizarNota", C.normalizarNota, cenaCompleta.notas[0]],
  ["cena: normalizarMaterial", C.normalizarMaterial, { id: "m1", tipo: "imagem", midia: SHA, texto: "Mapa", publico: ["u1"], ...FUT }],
  ["cena: normalizarPiso", C.normalizarPiso, cenaCompleta.pisos[1]],
  ["cena: normalizarGrade", C.normalizarGrade, cenaCompleta.grade],
  ["cena: normalizarCena", C.normalizarCena, cenaCompleta],
  ["mídia: normalizarMidia", MI.normalizarMidia, { sha256: SHA.toUpperCase(), tipo: "image/png", largura: 10, altura: 20, bytes: 300, nomeOriginal: "a.png", criadoEm: 1, ...FUT }],
  ["espaço: normalizarEspaco", E.normalizarEspaco, { tamanho: "grande", metrosOcupados: 3, alcanceCorpoM: 1.5, deslocamentoM: { caminhada: 9, voo: 0, nadar: 5 }, sentidosM: { visaoNoEscuro: 18 }, fontes: [{ campo: "deslocamentoM.voo", rotulo: "Asas" }, { campo: "nada", rotulo: "x" }], ...FUT }],
  ["pacote: normalizarPacote sem normalizadores", (b) => PA.normalizarPacote(b), pacoteCompleto],
  ["pacote: normalizarPacote com normalizadores", (b) => PA.normalizarPacote(b, { cena: C.normalizarCena, chave: K.normalizarChaveVtt }), pacoteCompleto],
  ["delegação: normalizarDelegacao", D.normalizarDelegacao, delegacaoCompleta],
  ["delegação: normalizarDelegacoes", D.normalizarDelegacoes, [delegacaoCompleta, delegacaoCompleta, { ...delegacaoCompleta, id: "g2", encerradaEm: 5 }]],
  ["macro: normalizarEvento", MA.normalizarEvento, { opId: "op-1", tipo: "portaMudou", posicao: 2, encontroId: "e1", cenaId: "cena1", autor: { conta: "u1", papel: "mestre" }, em: 1, dados: { portaId: "d1" }, ...FUT }],
  ["macro: normalizarMacro", MA.normalizarMacro, macroCompleta],
  ["macro: normalizarExecucao", MA.normalizarExecucao, { idExecucao: "op#m@1", passos: [{ opId: "op#m@1:0", resultado: { total: 3 } }, { opId: "op#m@1:0", resultado: 9 }, { opId: "op#m@1:1" }], ...FUT }],
  ["macro: normalizarExtensao", MA.normalizarExtensao, extensaoCompleta],
  ["macro: normalizarExtensao com cena", (b) => MA.normalizarExtensao(b, { cena: C.normalizarCena }), extensaoCompleta],
  ["sala: normalizarLance", S.normalizarLance, lanceCompleto],
  ["vista: normalizarParticipante", V.normalizarParticipante, { conta: "u1", papel: "jogador", controla: ["c1", "c1", 3], ...FUT }],
  ["vista: normalizarOpcoesDaVista", V.normalizarOpcoesDaVista, { visaoCompartilhada: false, memoriaAnterior: vistaCompleta.area.memoria, versaoAlgoritmo: 2, ...FUT }],
  ["vista: normalizarPoligono", V.normalizarPoligono, vistaCompleta.area.poligono],
  ["vista: normalizarMemoria", V.normalizarMemoria, vistaCompleta.area.memoria],
  ["vista: normalizarElementos", V.normalizarElementos, vistaCompleta.area.elementos],
  ["vista: normalizarTokenDaVista", V.normalizarTokenDaVista, vistaCompleta.tokens[0]],
  ["vista: normalizarVista", V.normalizarVista, vistaCompleta],
  ["vista: normalizarLoteDeVistas", V.normalizarLoteDeVistas, [{ conta: "u1", cenaId: "cena1", piso: "p1", epoca: 3, ...vistaCompleta }]],
  ["automação: normalizarPassoDeAutomacao", AU.normalizarPassoDeAutomacao, passoCompleto],
  ["desenhista: normalizarMedida", DE.normalizarMedida, { quadrosPorSegundo: 59.999, memoriaMb: 120.5, ...FUT }],
];
const SAIDAS = {};
for (const [nome, f, entrada] of NORMALIZADORES) {
  SAIDAS[nome] = idempotente(nome, f, entrada);
  aguentaLixo(nome, f);
}
t("toda saída completa existe", NORMALIZADORES.filter(([nome]) => SAIDAS[nome] == null).map(([nome]) => nome), []);

/* Normalizar uma saída mínima também é ponto fixo. */
idempotente("chave mínima", K.normalizarChaveVtt, { encontroId: "e1" });
idempotente("chave pelo Encontro", (b) => K.normalizarChaveVtt(b, { encontroId: "e9" }), {});
idempotente("cena mínima", C.normalizarCena, { id: "c" });
idempotente("vista vazia", V.normalizarVista, {});
idempotente("espaço vazio", E.normalizarEspaco, undefined);

/* ---------------------------------------------------------------- 3. campo desconhecido */

const ch = SAIDAS["chave: normalizarChaveVtt"];
t("chave guarda o desconhecido no topo", ch.veioDoFuturo, FUT.veioDoFuturo);
t("chave guarda no token", ch.tokens.c1.veioDoFuturo, FUT.veioDoFuturo);
t("chave guarda no avulso", ch.avulsos[0].veioDoFuturo, FUT.veioDoFuturo);
t("chave guarda nas configurações", [ch.movimento.veioDoFuturo, ch.automacao.veioDoFuturo, ch.visao.veioDoFuturo], [FUT.veioDoFuturo, FUT.veioDoFuturo, FUT.veioDoFuturo]);
t("chave guarda no movimento e na posição da trilha", [ch.trilha[0].veioDoFuturo, ch.trilha[0].de.veioDoFuturo], [FUT.veioDoFuturo, FUT.veioDoFuturo]);
t("chave guarda o item de catálogo que não conhece", ch.automacao.itens, { ataqueBasico: "automatico", itemDoFuturo: "sugerir" });
const ce = SAIDAS["cena: normalizarCena"];
const piso = ce.pisos[0];
t("cena guarda no topo, na grade, no ambiente e na origem", [ce.veioDoFuturo, ce.grade.veioDoFuturo, ce.ambiente.veioDoFuturo, ce.origem.veioDoFuturo], Array(4).fill(FUT.veioDoFuturo));
t("cena guarda no piso, no mapa, na parede e no bloqueio", [piso.veioDoFuturo, piso.mapas[0].veioDoFuturo, piso.paredes[0].veioDoFuturo, piso.paredes[0].bloqueia.veioDoFuturo], Array(4).fill(FUT.veioDoFuturo));
t("cena guarda na porta, na luz, na região, na forma e no destino", [piso.portas[0].veioDoFuturo, piso.luzes[0].veioDoFuturo, piso.regioes[0].veioDoFuturo, piso.regioes[0].forma.veioDoFuturo, piso.regioes[0].destino.veioDoFuturo], Array(5).fill(FUT.veioDoFuturo));
t("cena guarda na névoa, no passo, no desenho e na nota", [piso.nevoa.veioDoFuturo, piso.nevoa.passos[0].veioDoFuturo, ce.desenhos[0].veioDoFuturo, ce.notas[0].veioDoFuturo], Array(4).fill(FUT.veioDoFuturo));
t("mídia guarda o desconhecido", SAIDAS["mídia: normalizarMidia"].veioDoFuturo, FUT.veioDoFuturo);
t("material guarda o desconhecido", SAIDAS["cena: normalizarMaterial"].veioDoFuturo, FUT.veioDoFuturo);

/* Formas fechadas: nenhum `veioDoFuturo` em nenhum nível. */
const temDesconhecido = (v) => JSON.stringify(v).includes("veioDoFuturo");
for (const nome of [
  "espaço: normalizarEspaco", "delegação: normalizarDelegacao", "macro: normalizarEvento", "macro: normalizarMacro",
  "macro: normalizarExecucao", "sala: normalizarLance", "vista: normalizarParticipante", "vista: normalizarOpcoesDaVista",
  "vista: normalizarVista", "vista: normalizarLoteDeVistas", "automação: normalizarPassoDeAutomacao", "desenhista: normalizarMedida",
]) t(`forma fechada: ${nome}`, temDesconhecido(SAIDAS[nome]), false);
const pac = SAIDAS["pacote: normalizarPacote com normalizadores"];
t("pacote: o envelope descarta o desconhecido e a ficha", [temProprio(pac, "veioDoFuturo"), temProprio(pac, "ficha"), temProprio(pac.encontro, "veioDoFuturo"), temProprio(pac.midia[0], "veioDoFuturo")], [false, false, false, false]);
t("pacote: dentro da cena vale a regra da cena", pac.cenas[0].veioDoFuturo, FUT.veioDoFuturo);
const ext = SAIDAS["macro: normalizarExtensao"];
t("extensão: o envelope e os itens descartam o desconhecido", [temProprio(ext, "veioDoFuturo"), temProprio(ext.conteudo.publico, "veioDoFuturo"), temProprio(ext.conteudo.publico.marcadores[0], "veioDoFuturo"), temProprio(ext.conteudo.mestre, "veioDoFuturo")], [false, false, false, false]);

/* `__proto__` nunca entra, nem como chave do mapa, nem como campo. */
const venenoso = JSON.parse(`{"encontroId":"e1","__proto__":{"polu":1},"tokens":{"__proto__":{"cenaId":"c","x":1,"y":1},"c1":{"cenaId":"c","x":1,"y":1,"__proto__":{"polu":2}}},
  "automacao":{"itens":{"__proto__":"automatico"},"excecoes":{"__proto__":{"u":"sugerir"}}},"movimento":{"excecoes":{"__proto__":"livre"}}}`);
const limpa = K.normalizarChaveVtt(venenoso);
t("__proto__: fora do topo", temProprio(limpa, "__proto__"), false);
t("__proto__: fora do mapa de tokens", Object.keys(limpa.tokens), ["c1"]);
t("__proto__: fora do token", temProprio(limpa.tokens.c1, "__proto__"), false);
t("__proto__: fora dos mapas de configuração", [Object.keys(limpa.automacao.itens), Object.keys(limpa.automacao.excecoes), Object.keys(limpa.movimento.excecoes)], [[], [], []]);
t("__proto__: o protótipo de Object segue limpo", [({}).polu, Object.getPrototypeOf(limpa) === Object.prototype], [undefined, true]);
const cenaVenenosa = C.normalizarCena(JSON.parse(`{"id":"c","__proto__":{"polu":3},"pisos":[{"id":"p","__proto__":{"polu":4}}]}`));
t("__proto__: fora da cena e do piso", [temProprio(cenaVenenosa, "__proto__"), temProprio(cenaVenenosa.pisos[0], "__proto__"), ({}).polu], [false, false, undefined]);
t("__proto__: id de token, delegação e vista recusam", [K.chaveDoVtt("__proto__"), D.normalizarDelegacao({ id: "__proto__", combatente: "c", de: "a", para: "b" }), V.normalizarTokenDaVista({ combatenteId: "__proto__" })], [null, null, null]);

/* ---------------------------------------------------------------- 4a. padrões e valores */

t("chave nova: padrões do plano", K.criarChaveVtt("e1"), {
  versao: 1, encontroId: "e1", cenaAtiva: null, tokens: {}, avulsos: [],
  movimento: { modo: "naVez", limitar: "nao", diagonal: "chebyshev", excecoes: {} },
  automacao: { pausada: false, itens: {}, excecoes: {} },
  visao: { revelarAoSerVisto: "sugerir", compartilhadaEntreJogadores: false },
  trilha: [],
});
t("chave: sem Encontro volta null", [K.normalizarChaveVtt({}), K.normalizarChaveVtt([]), K.criarChaveVtt("")], [null, null, null]);
t("chave: o Encontro vem das opções quando falta", K.normalizarChaveVtt({}, { encontroId: "e9" }).encontroId, "e9");
t("chave: o Encontro do valor vence o das opções", K.normalizarChaveVtt({ encontroId: "e1" }, { encontroId: "e9" }).encontroId, "e1");
const vinculos = K.semOrfaos({ encontroId: "e", movimento: {
  armas: { c1: "linha:haste", c2: "acao:garra", c3: "invalida", removido: "linha:espada" },
  invocadores: { c1: "c1", c2: "c1", c3: "removido" },
} }, ["c1", "c2", "c3"]).movimento;
t("arma ativa e invocador persistem sem órfãos", [vinculos.armas, vinculos.invocadores], [{ c1: "linha:haste", c2: "acao:garra" }, { c2: "c1" }]);
t("chave: valor desconhecido volta ao padrão", K.normalizarConfMovimento({ modo: "voar", limitar: 1, diagonal: "torta" }), { modo: "naVez", limitar: "nao", diagonal: "chebyshev", excecoes: {} });
t("chave: exceção de modo desconhecido sai", ch.movimento.excecoes, { c1: "livre" });
t("chave: exceção de automação vazia sai", ch.automacao.excecoes, { c1: { u1: "desligado" } });
t("chave: token sem posição vai para a bandeja", Object.keys(ch.tokens), ["c1"]);
t("chave: token arredonda em duas casas e -0 vira 0", [ch.tokens.c1.x, ch.tokens.c1.y, Object.is(ch.tokens.c1.y, -0)], [10.26, 0, false]);
t("chave: avulso repetido sai, SHA em minúsculas", [ch.avulsos.length, ch.avulsos[0].midia], [1, SHA]);
t("chave: público do movimento sem repetir", ch.trilha[0].publico, ["u1", "m1"]);
t("chave: papel desconhecido vira espectador", K.normalizarAutorDoMovimento({ conta: "u1", papel: "rei" }), { conta: "u1", papel: "espectador", combatente: null });
const futura = { versao: 2, encontroId: "e1", tokens: "formato novo", coisa: [1] };
t("chave: versão mais nova volta como veio", [K.normalizarChaveVtt(futura), K.versaoFutura(futura), K.versaoFutura(ch)], [futura, true, false]);
t("chave: semOrfaos não toca a versão mais nova", K.semOrfaos(futura, []), futura);
t("chave: tokensDoEncontro e a bandeja", K.tokensDoEncontro({ tokens: { c1: { x: 1 }, z9: { x: 2 } } }, ["c1", "c2", "c3"]), { tokens: { c1: { x: 1 } }, bandeja: ["c2", "c3"] });
t("chave: tokensDoEncontro sem chave", K.tokensDoEncontro(null, ["c1"]), { tokens: {}, bandeja: ["c1"] });
const orfa = K.semOrfaos({ encontroId: "e1", tokens: { c1: { cenaId: "x", x: 1, y: 1 }, z9: { cenaId: "x", x: 1, y: 1 } }, movimento: { excecoes: { c1: "livre", z9: "livre" } }, automacao: { excecoes: { z9: { u: "sugerir" } } } }, ["c1"]);
t("chave: semOrfaos tira token e exceções de quem saiu", [Object.keys(orfa.tokens), orfa.movimento.excecoes, orfa.automacao.excecoes], [["c1"], { c1: "livre" }, {}]);

t("cena mínima: padrões", C.normalizarCena({ id: "c" }), {
  id: "c", versao: 1, nome: "", grupo: null, etiquetas: [], pasta: null, miniatura: null,
  grade: { tipo: "quadrada", celulaPx: null, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 },
  largura: null, altura: null, ambiente: { luz: "plena", cor: null }, pisos: [], desenhos: [], notas: [],
  origem: null, criadoEm: null, atualizadoEm: null,
});
t("cena: sem id volta null", [C.normalizarCena({}), C.normalizarCena(null)], [null, null]);
t("cena: etiquetas aparadas e sem repetir", ce.etiquetas, ["masmorra"]);
t("cena: cor em minúsculas", ce.ambiente.cor, "#aabbcc");
t("cena: piso inválido sai e a ordem vem do índice", ce.pisos.map((p) => [p.id, p.ordem]), [["p1", 1], ["p2", 5]]);
t("cena: mapa sem SHA sai, rotação entre 0 e 360", [piso.mapas.length, piso.mapas[0].rotacao], [1, 270]);
t("cena: parede sem comprimento sai, id repetido sai", piso.paredes.map((p) => p.id), ["w1"]);
t("cena: objeto liberado guarda o bloqueio", piso.paredes[0].bloqueia, { movimento: false, visao: "nao", luz: "nao", ...FUT });
t("cena: porta de estado desconhecido fica fechada", piso.portas[1].estado, "fechada");
t("cena: luz com penumbra nunca menor que o claro e intensidade até 1", [piso.luzes[0].raioClaroM, piso.luzes[0].raioPenumbraM, piso.luzes[0].intensidade, piso.luzes[0].cor], [6, 6, 1, "#ffaa00"]);
t("cena: retângulo com 3 pontos sai", piso.regioes.map((r) => r.id), ["r1", "r2"]);
t("cena: só a Passagem tem destino", [piso.regioes[0].destino?.cenaId, piso.regioes[1].destino], ["cena2", null]);
t("cena: passo de névoa desconhecido sai", piso.nevoa.passos.length, 1);
t("cena: desenho na camada do Mestre é sempre do Mestre", ce.desenhos[0].publico, "mestre");
t("cena: texto só na ferramenta Texto", [ce.desenhos[0].texto, ce.desenhos[1].texto], ["Aqui", null]);
t("cena: desenho sem ponto sai, público em lista sem repetir", [ce.desenhos.length, ce.desenhos[1].publico], [2, ["u1", "u2"]]);
t("cena: nota sem público é do Mestre", ce.notas[1].publico, "mestre");
t("cena: a nota sem lugar é solta, e a de lugar pela metade sai", [
  { id: "n" }, { id: "n", x: null, y: null }, { id: "n", x: 1 }, { id: "n", y: 2 }, { id: "n", x: "1", y: "2" }, { id: "n", x: NaN, y: 1 },
].map((n) => { const r = C.normalizarNota(n); return r && [r.x, r.y]; }), [[null, null], [null, null], null, null, null, null]);
t("cena: material sem público fica só com os Mestres", C.normalizarMaterial({ id: "m", tipo: "texto", texto: "Oi", publico: "mestre" }).publico, []);
t("cena: material de imagem sem mídia e de texto vazio saem", [C.normalizarMaterial({ id: "m", tipo: "imagem" }), C.normalizarMaterial({ id: "m", tipo: "texto", texto: "" })], [null, null]);
t("cena: grade sem célula pede calibração", C.normalizarGrade({ celulaPx: 0 }).celulaPx, null);
t("cena: origem guarda a versão do formato como veio", [ce.origem.versaoFormato, C.normalizarCena({ id: "c", origem: { versaoFormato: "1.0" } }).origem.versaoFormato], [0.3, "1.0"]);
const cenaFutura = { id: "c", versao: 9, tudo: "novo" };
t("cena: versão mais nova volta como veio", [C.normalizarCena(cenaFutura), C.versaoFutura(cenaFutura)], [cenaFutura, true]);
t("cena: contarElementos soma os pisos", C.contarElementos({ pisos: [{ paredes: [1, 2], portas: [1], luzes: [] }, { paredes: [3], luzes: [1, 2] }, null] }), { paredes: 3, portais: 1, luzes: 2 });
t("cena: contarElementos sem cena", C.contarElementos(null), { paredes: 0, portais: 0, luzes: 0 });
t("cena: bloqueio padrão de cada tipo", Object.values(C.TIPO_PAREDE).map((tipo) => C.bloqueioDaParede({ tipo })), Object.values(C.TIPO_PAREDE).map((tipo) => C.BLOQUEIO_PADRAO[tipo]));
t("cena: tipo desconhecido bloqueia como parede", C.bloqueioDaParede({ tipo: "muro" }), C.BLOQUEIO_PADRAO.parede);
t("cena: bloqueioDaParede não depende da geometria", C.bloqueioDaParede({ tipo: "janela", a: [1, 1], b: [1, 1] }), C.BLOQUEIO_PADRAO.janela);
t("cena: porta secreta para o Mestre segue o estado", [C.bloqueioDaPorta({ estado: "aberta", secreta: true }, { paraJogador: false }), C.bloqueioDaPorta({ estado: "aberta", secreta: true })], [C.NAO_BLOQUEIA, { movimento: true, visao: "sim", luz: "sim" }]);

t("espaço: vazio é tudo null", E.normalizarEspaco({}), E.ESPACO_DESCONHECIDO);
t("espaço: zero fica zero e inválido fica null", [E.normalizarEspaco({ metrosOcupados: 0 }).metrosOcupados, E.normalizarEspaco({ metrosOcupados: -1 }).metrosOcupados, E.normalizarEspaco({ metrosOcupados: "3" }).metrosOcupados], [0, null, null]);
t("espaço: deslocamento fora da lista sai", SAIDAS["espaço: normalizarEspaco"].deslocamentoM, { caminhada: 9, voo: 0, escalada: null });
t("espaço: fonte de campo desconhecido sai", SAIDAS["espaço: normalizarEspaco"].fontes, [{ campo: "deslocamentoM.voo", rotulo: "Asas" }]);

t("mídia: sem dado crítico volta null", [MI.normalizarMidia({ sha256: SHA, tipo: "image/png", largura: 1, altura: 1 }), MI.normalizarMidia({ sha256: SHA, tipo: "image/gif", largura: 1, altura: 1, bytes: 1 })], [null, null]);

t("delegação: padrões de D-18", D.normalizarDelegacao({ id: "g", combatente: "c", de: "u1", para: "u2" }), {
  id: "g", combatente: "c", de: "u1", para: "u2", escopo: "moverEAgir", ate: "fimDoEncontro", desde: { rodada: 0, vez: null }, encerradaEm: null, motivo: null, intervencao: false,
});
t("delegação: a mesma conta dos dois lados volta null", D.normalizarDelegacao({ id: "g", combatente: "c", de: "u1", para: "u1" }), null);
t("delegação: motivo só na encerrada", [SAIDAS["delegação: normalizarDelegacao"].motivo, D.normalizarDelegacao({ ...delegacaoCompleta, encerradaEm: 9 }).motivo], [null, "revogada"]);
t("delegação: uma ativa por combatente", [
  D.umaAtivaPorCombatente([delegacaoCompleta, { ...delegacaoCompleta, id: "g2" }]),
  D.umaAtivaPorCombatente([delegacaoCompleta, { ...delegacaoCompleta, id: "g2", encerradaEm: 1 }]),
  D.umaAtivaPorCombatente([delegacaoCompleta, { ...delegacaoCompleta, id: "g2", combatente: "c2" }]),
], [false, true, true]);
t("delegação: escopo", [D.escopoCobre("moverEAgir", "mover"), D.escopoCobre("moverEAgir", "moverEAgir"), D.escopoCobre("mover", "mover"), D.escopoCobre("mover", "moverEAgir"), D.escopoCobre("x", "mover")], [true, true, true, false, false]);
t("delegação: controla", [
  D.controlaPorDelegacao(delegacaoCompleta, "u2", "mover"),
  D.controlaPorDelegacao(delegacaoCompleta, "u2", "moverEAgir"),
  D.controlaPorDelegacao(delegacaoCompleta, "u3", "mover"),
  D.controlaPorDelegacao({ ...delegacaoCompleta, intervencao: true }, "u2", "mover"),
  D.controlaPorDelegacao({ ...delegacaoCompleta, encerradaEm: 1 }, "u2", "mover"),
], [true, false, false, false, false]);

t("vista: participante", [V.normalizarParticipante({ conta: "u", papel: "espectador", controla: ["c1"] }), V.normalizarParticipante({ conta: "u", papel: "mestre" })], [{ conta: "u", papel: "espectador", controla: [] }, null]);
t("luz: opções da fonte", C.normalizarLuz({ id: "l", escondida: true, visaoCompartilhada: true }),
  { ...C.normalizarLuz({ id: "l" }), escondida: true, visaoCompartilhada: true });
t("luz: sem concessão implícita", C.normalizarLuz({ id: "l" }).visaoCompartilhada, false);
t("vista: opções padrão", V.normalizarOpcoesDaVista(null), { visaoCompartilhada: false, memoriaAnterior: null, versaoAlgoritmo: 1 });
const vi = SAIDAS["vista: normalizarVista"];
t("vista: polígono em px inteiros e anel curto sai", vi.area.poligono, [[[0, 1], [101, 0], [100, 99]]]);
t("vista: memória ordenada e fundida", vi.area.memoria, { celulaPx: 70, faixas: [[0, 1, 7], [1, 0, 0]] });
t("vista: porta sem o campo secreta", Object.keys(vi.area.elementos.portas[0]).sort(), ["a", "b", "estado", "id"]);
t("vista: parede recortada em px e sem comprimento sai", vi.area.elementos.paredes, [{ a: [0, 0], b: [10, 0], visao: "limitada" }]);
t("vista: cabeçalho e luz com cor em minúsculas", [vi.area.elementos.cabecalho.ambiente.cor, vi.area.elementos.luzes[0].cor, vi.area.elementos.luzes[0].x], ["#abcdef", "#ffaa00", 11]);
t("vista: região sem destino e nota sem público", [Object.keys(vi.area.elementos.regioes[0]).sort(), Object.keys(vi.area.elementos.notas[0]).sort()], [["comportamento", "forma", "id"], ["id", "texto", "titulo", "x", "y"]]);
t("vista: a nota solta passa sem lugar, e a de lugar pela metade sai", V.normalizarElementos({
  cabecalho: vi.area.elementos.cabecalho, notas: [{ id: "a", titulo: "T" }, { id: "b", x: 1 }, { id: "c", x: 1, y: 2 }],
})?.notas.map((n) => [n.id, n.x, n.y]), [["a", null, null], ["c", 1, 2]]);
t("vista: token fora da vista tem x e y nulos juntos", vi.tokens[1], { combatenteId: "c2", x: null, y: null, elevacao: null, nome: "Lobo", barra: null, retrato: null });
t("vista: token repetido sai e a faixa vence a Vida", [vi.tokens.length, vi.tokens[0].barra, vi.tokens[0].x], [2, { faixa: "ate_a_metade" }, 10.26]);
t("vista: Vida exata", V.normalizarTokenDaVista({ combatenteId: "c", x: 1, y: 1, barra: { pv: -3, pvMax: 10 } }).barra, { pv: -3, pvMax: 10 });
t("vista: blocos sem repetir e em ordem", vi.blocos, [0, 1, 3]);
t("vista: sem área", V.normalizarVista({ tokens: [] }), { area: null, tokens: [], blocos: [] });
t("lote: repetido volta null", V.normalizarLoteDeVistas([{ conta: "u", cenaId: "c", epoca: 1 }, { conta: "u", cenaId: "c", piso: null, epoca: 2 }]), null);
t("lote: sem época volta null", V.normalizarLoteDeVistas([{ conta: "u", cenaId: "c" }]), null);
{
  const X = await import("../src/systems/afty/encontros/vtt/contrato-chave.js");
  const comoLista = (v) => [...(Array.isArray(v) ? v : Object.values(v))].sort();
  t("entre contratos: as regras do movimento da vista são as da chave", [[...V.DIAGONAIS_DA_VISTA].sort(), [...V.LIMITES_DA_VISTA].sort()], [comoLista(X.DIAGONAL), comoLista(X.LIMITAR_DESLOCAMENTO)]);
  t("regras do movimento: ausentes ficam null, estranhas caem no padrão, e nada a mais passa", [V.normalizarRegrasDeMovimento(undefined), V.normalizarRegrasDeMovimento({ diagonal: "x", armas: 1 })],
    [null, { diagonal: "chebyshev", limitarAoDeslocamento: "nao" }]);
  const [item] = V.normalizarLoteDeVistas([{ conta: "u", cenaId: "c", epoca: 1, area: { memoria: null }, lembranca: { portas: [{ id: "d", estado: "aberta", secreta: true }], propria: { memoria: { celulaPx: 64, faixas: [[0, 0, 1]] }, nota: "x" } } }]);
  t("lembrança: forma fechada, ao lado da área e nunca dentro", [item.lembranca, "lembranca" in item.area],
    [{ portas: [{ id: "d", estado: "aberta" }], propria: { memoria: { celulaPx: 64, faixas: [[0, 0, 1]] }, portas: [] } }, false]);
}
t("lote: outro piso é outra vista", V.normalizarLoteDeVistas([{ conta: "u", cenaId: "c", epoca: 1 }, { conta: "u", cenaId: "c", piso: "p2", epoca: 1 }]).length, 2);
t("lote: não é lista volta null", V.normalizarLoteDeVistas({}), null);

const au = SAIDAS["automação: normalizarPassoDeAutomacao"];
t("automação: o resultado não tem multiplicador", Object.keys(au.resultado).sort(), ["critico", "dados", "operacoes", "raioNegro", "rdAplicada", "tipo"]);
t("automação: dado fora do dado sai", au.entrada.rolagem.dados, [{ lados: 20, valor: 17 }]);
t("automação: alvos sem repetir", au.entrada.alvos, ["c2", "c3"]);
t("automação: operação desconhecida sai", au.resultado.operacoes, [{ tipo: "dano", alvo: "c2", valor: 9 }]);
t("automação: motor desconhecido fica null", [AU.normalizarPassoDeAutomacao({ chave: "x", motorDoAtacante: "pf2e" }).motorDoAtacante, AU.normalizarPassoDeAutomacao({ chave: "x" }).modoEfetivo, AU.normalizarPassoDeAutomacao({ chave: "x" }).origem], [null, "desligado", "manual"]);
t("automação: sem chave volta null", [AU.normalizarPassoDeAutomacao({}), AU.normalizarPassoDeAutomacao({ chave: "Maiuscula" })], [null, null]);

const la = SAIDAS["sala: normalizarLance"];
t("lance: forma fechada", la, {
  opId: "op-1", esperado: { versao: 3, status: "ativo", rodada: 2, ativoId: "c1" },
  documento: { id: "e1", ordem: ["c1", "c2"] },
  sessoes: [{ combatente: "c1", versaoEsperada: 4, sessao: { hp: 10 } }],
  eventos: [{ tipo: "tokenMovido", dados: { tokenId: "c1" } }, { tipo: "tokenMovido", dados: { tokenId: "c2" } }, { tipo: "turno", dados: {} }],
});
t("lance: tudo ou nada", [
  S.normalizarLance({ ...lanceCompleto, opId: "" }),
  S.normalizarLance({ ...lanceCompleto, documento: null }),
  S.normalizarLance({ ...lanceCompleto, esperado: { ...lanceCompleto.esperado, status: "pausado" } }),
  S.normalizarLance({ ...lanceCompleto, sessoes: [lanceCompleto.sessoes[0], lanceCompleto.sessoes[0]] }),
  S.normalizarLance({ ...lanceCompleto, eventos: [{ tipo: "explodiu" }] }),
], [null, null, null, null, null]);
t("lance: resposta repetida", S.respostaRepetida(7), { versao: 7, repetido: true });
t("sala: corpo da RPC pelos argumentos", [
  S.corpoDaRpc("gravar_encontro", "s1", { opId: "x" }), S.corpoDaRpc("recuperar_encontro"),
  S.corpoDaRpc("mover_token", "s1", "m1", "pj1", 2, 90, 180, [], 3, 6), S.corpoDaRpc("nao_existe"),
], [
  { p_sala: "s1", p_lance: { opId: "x" } }, { p_sala: null },
  { p_sala: "s1", p_op: "m1", p_combatente: "pj1", p_versao: 2, p_x: 90, p_y: 180, p_caminho: [], p_custo_m: 3, p_elevacao: 6 }, null,
]);

const mac = SAIDAS["macro: normalizarMacro"];
t("macro: passos normalizados", mac.passos, [
  { escolher: { tipo: "gabarito", gabarito: { forma: "cone", raioM: 4.56 } } },
  { rolar: { formula: "1d20+5", uso: null, porAlvo: true } },
  { se: { condicao: "total >= 15", pular: 2 } },
  { operar: { tipo: "dano", valor: "2d6", tipoDano: "cortante", porAlvo: true } },
  { registrar: { texto: "Golpe Duplo" } },
]);
const passos = (lista) => ({ id: "m", versao: 1, gatilho: "manual", passos: lista });
t("macro: passo inválido invalida a macro inteira", [
  MA.normalizarMacro(passos([{ voar: {} }])),
  MA.normalizarMacro(passos([{ registrar: { texto: "a" }, rolar: { formula: "1d6" } }])),
  MA.normalizarMacro(passos([{ rolar: { formula: "1d6", uso: "u1" } }])),
  MA.normalizarMacro(passos([{ operar: { tipo: "sessao", valor: "1" } }])),
  MA.normalizarMacro(passos([{ operar: { tipo: "desfazer", valor: "1" } }])),
  MA.normalizarMacro(passos([])),
  MA.normalizarMacro({ ...passos([{ registrar: { texto: "a" } }]), gatilho: "quandoQuiser" }),
], [null, null, null, null, null, null, null]);
t("macro: Se no último passo pula um", MA.normalizarMacro(passos([{ registrar: { texto: "a" } }, { se: { condicao: "x", pular: 5 } }])).passos[1].se.pular, 1);
t("macro: execução sem passo repetido", SAIDAS["macro: normalizarExecucao"], { idExecucao: "op#m@1", passos: [{ opId: "op#m@1:0", resultado: { total: 3 } }, { opId: "op#m@1:1", resultado: null }] });
t("extensão: permissão fora da lista sai", ext.permissoes, ["criarMacros"]);
t("extensão: item inválido sai e o resto fica", [ext.conteudo.publico.marcadores.length, ext.conteudo.publico.gabaritos.length, ext.conteudo.mestre.macros.length, ext.conteudo.publico.tabelas[0].linhas], [1, 1, 1, ["Ouro", "Prata"]]);
t("extensão: cena passa pelo normalizador quando vem", [ext.conteudo.publico.cenas.length, SAIDAS["macro: normalizarExtensao com cena"].conteudo.publico.cenas.length], [2, 1]);
t("extensão: versão semântica", [MA.normalizarExtensao({ id: "x", versao: "1.2" }), MA.normalizarExtensao({ id: "x", versao: 1 }), MA.normalizarExtensao({ id: "x", versao: "0.0.1" })?.versao], [null, null, "0.0.1"]);
t("extensão: permissões faltando", [
  MA.permissoesFaltando(MA.normalizarExtensao({ ...extensaoCompleta, permissoes: [] })),
  MA.permissoesFaltando(ext),
  MA.permissoesFaltando(MA.normalizarExtensao({ id: "x", versao: "1.0.0", permissoes: ["criarMacros"], conteudo: { mestre: { macros: [passos([{ registrar: { texto: "a" } }])] } } })),
  MA.permissoesFaltando(MA.normalizarExtensao({ id: "x", versao: "1.0.0" })),
], [["criarMacros", "ouvirEventos"], ["ouvirEventos"], [], []]);

t("pacote: versão mais nova", PA.lerPacote({ formato: "grimorio-cena", versao: 2 }), { ok: false, aviso: "Pacote de Versão Mais Nova" });
t("pacote: formato ou versão inválidos", [PA.lerPacote({ formato: "outro", versao: 1 }), PA.lerPacote({ formato: "grimorio-cena", versao: 0 }), PA.lerPacote(null)].map((r) => r.aviso), Array(3).fill("Versão Não Suportada"));
t("pacote: mídia corrompida recusa tudo", [
  PA.lerPacote({ ...pacoteCompleto, midia: [{ sha256: SHA, tipo: "image/webp", largura: 1, altura: 1, dados: "AAA" }] }).aviso,
  PA.lerPacote({ ...pacoteCompleto, midia: [{ sha256: SHA, tipo: "image/webp", largura: 1, altura: 1, dados: "AA!A" }] }).aviso,
  PA.lerPacote({ ...pacoteCompleto, midia: [{ sha256: "x", tipo: "image/webp", largura: 1, altura: 1, dados: "AAAA" }] }).aviso,
], Array(3).fill("Imagem Inválida"));
t("pacote: mídia repetida entra uma vez", pac.midia.length, 1);
t("pacote: cena recusada sai e a chave passa pelo normalizador", [pac.cenas.length, pac.encontro.vtt.encontroId, pac.encontro.vtt.movimento.modo], [1, "e1", "aprovacao"]);
t("pacote: sem normalizadores as partes vêm copiadas", SAIDAS["pacote: normalizarPacote sem normalizadores"].cenas.length, 2);
t("pacote: sem estrutura não há Encontro", PA.normalizarPacote({ formato: "grimorio-cena", versao: 1, encontro: { vtt: {} } }).encontro, null);
t("pacote: normalizarPacote recusado é null", PA.normalizarPacote({ formato: "grimorio-cena", versao: 3 }), null);

t("desenhista: objeto completo cumpre", DE.faltasDoDesenhista({
  montar() {}, desenharCena() {}, desenharTokens() {}, desenharVisao() {}, desenharInterface() {},
  camera: { centrar() {}, zoom() {}, seguir() {} }, medir() {}, desmontar() {}, extra() {},
}), []);
t("desenhista: o que falta, pelo caminho", DE.faltasDoDesenhista({ montar() {}, camera: { centrar() {}, zoom: 3 } }), ["desenharCena", "desenharTokens", "desenharVisao", "desenharInterface", "camera.zoom", "camera.seguir", "medir", "desmontar"]);
t("desenhista: nada cumpre nada", DE.faltasDoDesenhista(null).length, DE.METODOS_DESENHISTA.length);
t("desenhista: medida", SAIDAS["desenhista: normalizarMedida"], { quadrosPorSegundo: 60, memoriaMb: 120.5 });
t("desenhista: medida negativa fica null", DE.normalizarMedida({ quadrosPorSegundo: -1 }), { quadrosPorSegundo: null, memoriaMb: null });

/* ---------------------------------------------------------------- 4b. tetos exatos */

const encher = (base, alvo, medir) => {
  const vazio = medir({ ...base, enchimento: "" });
  return { ...base, enchimento: "a".repeat(alvo - vazio) };
};
const medirTexto = (v) => JSON.stringify(v).length;
const chaveNoTeto = encher(K.criarChaveVtt("e1"), K.TETO_CHAVE_VTT, medirTexto);
t("chave: no teto cabe", K.medirChaveVtt(chaveNoTeto), { caracteres: 200_000, cabe: true });
t("chave: um a mais não cabe", K.medirChaveVtt({ ...chaveNoTeto, enchimento: `${chaveNoTeto.enchimento}a` }), { caracteres: 200_001, cabe: false });
t("chave: o enchimento sobrevive à normalização (nada é cortado)", K.medirChaveVtt(K.normalizarChaveVtt(chaveNoTeto)).caracteres, 200_000);
t("cena: estados do tamanho", [999_999, 1_000_000, 1_200_000, 1_200_001].map((n) => C.estadoDoTamanhoDaCena(n)), [
  { estado: "ok", aviso: null }, { estado: "perto", aviso: "Cena Perto do Limite" },
  { estado: "perto", aviso: "Cena Perto do Limite" }, { estado: "limite", aviso: "Cena no Limite" },
]);
const cenaNoTeto = encher(C.normalizarCena({ id: "c" }), C.TETO_CENA, medirTexto);
t("cena: medirCena no teto e um a mais", [C.medirCena(cenaNoTeto).estado, C.medirCena({ ...cenaNoTeto, enchimento: `${cenaNoTeto.enchimento}a` }).estado], ["perto", "limite"]);

const cinquentaEUm = Array.from({ length: 51 }, (_, i) => movimento(`m${i}`));
const trilha = K.normalizarTrilha(cinquentaEUm);
t("trilha: 51 viram 50, o mais novo primeiro", [trilha.length, trilha[0].opId, trilha[49].opId], [50, "m0", "m49"]);
const comNovo = K.acrescentarNaTrilha(trilha, movimento("novo"));
t("trilha: o novo entra no topo e o mais velho sai", [comNovo.length, comNovo[0].opId, comNovo[49].opId], [50, "novo", "m48"]);
const reenvio = K.acrescentarNaTrilha(trilha, movimento("m5", { custoM: 9 }));
t("trilha: o reenvio troca, sem duplicar", [reenvio.length, reenvio[0].opId, reenvio[0].custoM, reenvio.filter((m) => m.opId === "m5").length], [50, "m5", 9, 1]);
t("trilha: opId repetido na lista fica o primeiro", K.normalizarTrilha([movimento("a", { custoM: 1 }), movimento("a", { custoM: 2 })]).map((m) => m.custoM), [1]);
t("trilha: movimento inválido não entra", K.acrescentarNaTrilha([movimento("a")], { opId: "b" }).map((m) => m.opId), ["a"]);
const pontos = (n) => Array.from({ length: n }, (_, i) => [i, i]);
t("caminho: 64 pontos passam e 65 recusam inteiro", [K.normalizarMovimento(movimento("m", { caminho: pontos(64) }))?.caminho.length, K.normalizarMovimento(movimento("m", { caminho: pontos(65) }))], [64, null]);
t("caminho: ponto inválido sai antes de contar", K.normalizarMovimento(movimento("m", { caminho: [...pontos(64), ["x", 1]] }))?.caminho.length, 64);
t("trilha cheia cabe no teto da chave", K.medirChaveVtt(K.normalizarChaveVtt({
  encontroId: "e1", trilha: Array.from({ length: 50 }, (_, i) => movimento(`${"o".repeat(K.OPID_MAX - 4)}${String(i).padStart(4, "0")}`, { caminho: pontos(64).map(([x, y]) => [x * 123.45, y * 678.91]), veioDoFuturo: undefined })),
})).cabe, true);

t("ids: 128 passa e 129 recusa", [K.chaveDoVtt("x".repeat(128))?.length, K.chaveDoVtt("x".repeat(129)), C.chaveDaCena("x".repeat(129))], [K.PREFIXO_CHAVE_VTT.length + 128, null, null]);
t("opId: 512 passa e 513 recusa", [!!MA.idDoEvento("x".repeat(512), "turno", 0), MA.idDoEvento("x".repeat(513), "turno", 0), !!K.normalizarMovimento(movimento("x".repeat(512))), K.normalizarMovimento(movimento("x".repeat(513)))], [true, null, true, null]);
t("macro: 64 passos passam e 65 recusam", [MA.normalizarMacro(passos(Array(64).fill({ registrar: { texto: "a" } })))?.passos.length, MA.normalizarMacro(passos(Array(65).fill({ registrar: { texto: "a" } })))], [64, null]);
t("macro: id de 64 passa e 65 recusa", [MA.normalizarMacro({ ...passos([{ registrar: { texto: "a" } }]), id: "m".repeat(64) })?.id.length, MA.normalizarMacro({ ...passos([{ registrar: { texto: "a" } }]), id: "m".repeat(65) })], [64, null]);
t("macro: texto cortado em 500 caracteres", MA.normalizarMacro(passos([{ registrar: { texto: "ç".repeat(600) } }])).passos[0].registrar.texto.length, 500);

const bytesDe = (v) => new TextEncoder().encode(JSON.stringify(v)).length;
const encherBytes = (base, alvo) => encher(base, alvo, bytesDe);
const extNoTeto = encherBytes({}, MA.TETO_EXTENSAO_BYTES);
t("extensão: no teto cabe e um byte a mais não", [MA.medirExtensao(extNoTeto), MA.medirExtensao({ ...extNoTeto, enchimento: `${extNoTeto.enchimento}a` }).cabe], [{ bytes: 262_144, cabe: true }, false]);
t("extensão: mede bytes, não caracteres", MA.medirExtensao({ x: "ç" }).bytes, 10);
const docNoTeto = { documento: encherBytes({}, S.TETOS_SALA.documentoBytes) };
t("lance: documento no teto cabe e um byte a mais não", [S.medirDocumento(docNoTeto), S.medirDocumento({ documento: { ...docNoTeto.documento, enchimento: `${docNoTeto.documento.enchimento}a` } }).cabe], [{ bytes: 524_288, cabe: true }, false]);
const tokensN = (n) => Array.from({ length: n }, (_, i) => ({ combatenteId: `c${i}`, x: 1, y: 1 }));
t("vista: 500 tokens cabem e 501 não", [V.medirVista({ tokens: tokensN(500) }), V.medirVista({ tokens: tokensN(501) })], [{ cabe: true, excedidos: [] }, { cabe: false, excedidos: ["tokens"] }]);
t("vista: 64 blocos cabem e 65 não", [V.medirVista({ blocos: [...Array(64).keys()] }).cabe, V.medirVista({ blocos: [...Array(65).keys()] }).excedidos], [true, ["blocos"]]);
t("vista: polígono grande demais", V.medirVista({ area: { poligono: [Array.from({ length: 2000 }, (_, i) => [100000 + i, 100000 + i])] } }).excedidos, ["poligono"]);
t("vista: memória grande demais", V.medirVista({ area: { memoria: { celulaPx: 1, faixas: Array.from({ length: 4000 }, (_, i) => [i, 0, 1]) } } }).excedidos, ["memoria"]);

t("limites: igual ao teto passa, um a mais recusa", Object.keys(L.LIMITES_IMPORTACAO).map((k) => [k, L.avisoDoLimite(k, L.LIMITES_IMPORTACAO[k]), L.avisoDoLimite(k, L.LIMITES_IMPORTACAO[k] + 1)]),
  Object.keys(L.LIMITES_IMPORTACAO).map((k) => [k, null, L.AVISO_DO_LIMITE[k]]));
t("limites: valor inválido recusa com o aviso do item", [L.avisoDoLimite("luzes", -1), L.avisoDoLimite("luzes", 1.5), L.avisoDoLimite("luzes", "3"), L.avisoDoLimite("luzes", null)], Array(4).fill("Elementos Demais"));
t("limites: teto desconhecido não opina", L.avisoDoLimite("nada", 5), null);
t("limites: todo teto tem aviso", Object.keys(L.AVISO_DO_LIMITE).sort(), Object.keys(L.LIMITES_IMPORTACAO).sort());
t("limites: unidades", [L.MB, L.LIMITES_IMPORTACAO.arquivoBytes, L.LIMITES_IMPORTACAO.pixels, L.COPIA_PARA_SALA.pixels], [1_048_576, 157_286_400, 67_108_864, 16_777_216]);
t("limites: base64 sem decodificar", [L.bytesDoBase64(8), L.bytesDoBase64(6), L.bytesDoBase64(0), L.bytesDoBase64(-4), L.bytesDoBase64("8")], [6, 4, 0, 0, 0]);
t("mídia: tetos de lado e pixels", [
  MI.midiaNosTetos({ largura: 16_384, altura: 4096 }),
  MI.midiaNosTetos({ largura: 16_385, altura: 1 }),
  MI.midiaNosTetos({ largura: 8193, altura: 8192 }),
  MI.midiaNosTetos({ largura: 0, altura: 10 }),
], [{ ok: true, aviso: null }, { ok: false, aviso: "Imagem Grande Demais" }, { ok: false, aviso: "Imagem Grande Demais" }, { ok: false, aviso: "Imagem Inválida" }]);

/* ---------------------------------------------------------------- 5. o id de cada ocorrência (C-12 a C-14) */

const lance = { opId: "op-1", eventos: [{ tipo: "tokenMovido", dados: { tokenId: "c1" } }, { tipo: "tokenMovido", dados: { tokenId: "c2" } }, { tipo: "turno" }] };
const eventos = MA.eventosDoLance(lance, { encontroId: "e1", cenaId: "cena1", autor: { conta: "m1", papel: "mestre" }, em: 5 });
const ids = eventos.map((e) => e.id);
t("evento: o id é opId, tipo e posição a partir de zero", ids, ["op-1:tokenMovido:0", "op-1:tokenMovido:1", "op-1:turno:2"]);
t("evento: dois do mesmo tipo no mesmo lance dão ids diferentes", ids[0] !== ids[1], true);
t("evento: o mesmo lance relido dá os mesmos ids", MA.eventosDoLance(clone(lance)).map((e) => e.id), ids);
t("evento: o evento relido dá o mesmo id", eventos.map((e) => MA.normalizarEvento(clone(e)).id), ids);
t("evento: o id guardado é recalculado, nunca confiado", MA.normalizarEvento({ ...eventos[0], id: "forjado" }).id, ids[0]);
t("evento: outro lance na mesma posição dá outro id", MA.eventosDoLance({ ...lance, opId: "op-2" })[0].id, "op-2:tokenMovido:0");
t("evento: o desconhecido ocupa a posição", MA.eventosDoLance({ opId: "op", eventos: [{ tipo: "xyz" }, "lixo", { tipo: "turno" }] }).map((e) => e.id), ["op:turno:2"]);
t("evento: campo inválido volta null", [MA.idDoEvento("", "turno", 0), MA.idDoEvento("op", "voar", 0), MA.idDoEvento("op", "turno", -1), MA.idDoEvento("op", "turno", 1.5)], [null, null, null, null]);
t("evento: a regra está escrita no contrato", readFileSync(new URL("contrato-macro.js", PASTA), "utf8").includes("`<opId>:<tipo>:<posicao>`"), true);

t("execução: macro de evento", MA.idDaExecucao(ids[2], { id: "golpe", versao: 3 }), "op-1:turno:2#golpe@3");
t("execução: macro manual usa o opId do clique", MA.idDaExecucao("clique-7", { id: "golpe", versao: 1 }), "clique-7#golpe@1");
t("execução: id de macro com separador recusa", ["a#b", "a@b", "a:b", "", "x".repeat(65)].map((id) => MA.idDaExecucao("op", { id, versao: 1 })), Array(5).fill(null));
t("execução: versão inteira a partir de 1", [MA.idDaExecucao("op", { id: "m", versao: 0 }), MA.idDaExecucao("op", { id: "m", versao: "1" }), MA.idDaExecucao("op", { id: "m", versao: 1.5 })], [null, null, null]);
t("passo: o opId do passo e do alvo", [MA.opIdDoPasso("op#m@1", 0), MA.opIdDoPasso("op#m@1", 3, 2)], ["op#m@1:0", "op#m@1:3:2"]);
t("passo: recusa o que não é execução ou posição", [MA.opIdDoPasso("op#m", 0), MA.opIdDoPasso("op#m@1", -1), MA.opIdDoPasso("op#m@1", 0, -1), MA.opIdDoPasso("op#m@1", 0, 1.5), MA.opIdDoPasso("op#m@1:0", 0)], [null, null, null, null, null]);

/* Nenhum par de entradas diferentes dá o mesmo id, nem um id de execução igual ao de um passo. */
const origens = ["a", "a#b", "a#b@1", "a:0", "a@1", "op:turno:1", "op:turno:12", "op:turno:1#m@1"];
const macrosTeste = ["m", "m1", "m.1", "b"];
const todos = new Map();
let colisoes = 0;
const anotar = (id, entrada) => {
  if (id === null) return;
  if (todos.has(id) && todos.get(id) !== entrada) colisoes++;
  todos.set(id, entrada);
};
for (const origem of origens) {
  for (const id of macrosTeste) {
    for (const versao of [1, 2, 12]) {
      const exec = MA.idDaExecucao(origem, { id, versao });
      anotar(exec, `e|${origem}|${id}|${versao}`);
      for (const passo of [0, 1, 2, 12]) {
        anotar(MA.opIdDoPasso(exec, passo), `p|${origem}|${id}|${versao}|${passo}`);
        for (const alvo of [0, 1, 2, 12]) anotar(MA.opIdDoPasso(exec, passo, alvo), `a|${origem}|${id}|${versao}|${passo}|${alvo}`);
      }
    }
  }
}
t("ids: entradas diferentes nunca colidem", [colisoes, todos.size], [0, origens.length * macrosTeste.length * 3 * (1 + 4 + 16)]);

/* ---------------------------------------------------------------- 6. casos de segmentos */

t("segmentos: versão 1 e lista", [casos.versao, Array.isArray(casos.casos) && casos.casos.length >= 20], [1, true]);
t("segmentos: nomes sem repetir", new Set(casos.casos.map((c) => c.nome)).size, casos.casos.length);
const ehPonto = (p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === "number" && Number.isFinite(n) && Math.round(n * 100) / 100 === n);
const cem = (v) => BigInt(Math.round(v * 100));
const ponto = (p) => [cem(p[0]), cem(p[1])];
const orientacao = (p, q, r) => {
  const v = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return v > 0n ? 1 : v < 0n ? -1 : 0;
};
const min = (a, b) => (a < b ? a : b);
const max = (a, b) => (a > b ? a : b);
const naCaixa = (p, q, r) => min(p[0], q[0]) <= r[0] && r[0] <= max(p[0], q[0]) && min(p[1], q[1]) <= r[1] && r[1] <= max(p[1], q[1]);
/* O teste de cruzamento de segmentos fechados (orientação e caixa), em inteiros exatos. */
function cruzam(a1, a2, b1, b2) {
  const [p1, p2, q1, q2] = [a1, a2, b1, b2].map(ponto);
  const d1 = orientacao(q1, q2, p1);
  const d2 = orientacao(q1, q2, p2);
  const d3 = orientacao(p1, p2, q1);
  const d4 = orientacao(p1, p2, q2);
  if (d1 * d2 < 0 && d3 * d4 < 0) return true;
  return (d1 === 0 && naCaixa(q1, q2, p1)) || (d2 === 0 && naCaixa(q1, q2, p2))
    || (d3 === 0 && naCaixa(p1, p2, q1)) || (d4 === 0 && naCaixa(p1, p2, q2));
}
const tiposVistos = new Set();
const estadosVistos = new Set();
for (const c of casos.casos) {
  const s = c.segmento ?? {};
  const forma = ehPonto(c.caminho?.a) && ehPonto(c.caminho?.b) && ehPonto(s.a) && ehPonto(s.b)
    && ["parede", "porta"].includes(s.elemento) && typeof c.cruza === "boolean"
    && JSON.stringify(Object.keys(c.bloqueia ?? {}).sort()) === JSON.stringify(["luz", "movimento", "visao"]);
  t(`segmento: forma de "${c.nome}"`, forma, true);
  if (!forma) continue;
  t(`segmento: "${c.nome}" sem comprimento zero`, [s.a[0] === s.b[0] && s.a[1] === s.b[1], c.caminho.a[0] === c.caminho.b[0] && c.caminho.a[1] === c.caminho.b[1]], [false, false]);
  const guardado = s.elemento === "parede" ? C.normalizarParede({ id: "x", ...s }) : C.normalizarPorta({ id: "x", ...s });
  t(`segmento: "${c.nome}" é um elemento válido da cena`, guardado && [guardado.a, guardado.b], [s.a, s.b]);
  t(`segmento: cruza em "${c.nome}"`, cruzam(c.caminho.a, c.caminho.b, s.a, s.b), c.cruza);
  t(`segmento: cruza é simétrico em "${c.nome}"`, cruzam(s.a, s.b, c.caminho.a, c.caminho.b), c.cruza);
  const bloqueio = !c.cruza ? C.NAO_BLOQUEIA
    : s.elemento === "parede" ? C.bloqueioDaParede({ tipo: s.tipo, bloqueia: s.bloqueia }) : C.bloqueioDaPorta({ estado: s.estado, secreta: s.secreta });
  t(`segmento: bloqueia em "${c.nome}"`, c.bloqueia, bloqueio);
  if (s.elemento === "parede") tiposVistos.add(s.tipo);
  else estadosVistos.add(s.secreta ? "secreta" : s.estado);
}
t("segmentos: todo tipo de parede tem caso", [...tiposVistos].sort(), Object.values(C.TIPO_PAREDE).sort());
t("segmentos: todo estado de porta e a secreta têm caso", [...estadosVistos].sort(), [...Object.values(C.ESTADO_PORTA), "secreta"].sort());
t("segmentos: há casos que cruzam e que não cruzam", [casos.casos.some((c) => c.cruza), casos.casos.some((c) => !c.cruza)], [true, true]);
t("segmentos: há caso que estoura 32 bits na conta", casos.casos.some((c) => [c.caminho.a, c.caminho.b, c.segmento.a, c.segmento.b].flat().some((n) => Math.abs(n) > 46_341)), true);
t("segmentos: há caso com duas casas", casos.casos.some((c) => [c.caminho.a, c.caminho.b, c.segmento.a, c.segmento.b].flat().some((n) => !Number.isInteger(n))), true);
t("segmentos: há colinear sobreposto e colinear separado", ["colinear sobreposto", "colinear separado"].every((n) => casos.casos.some((c) => c.nome === n)), true);

/* ---------------------------------------------------------------- 7. as cópias */

const textoDe = (caminho) => ler(caminho);
/* Os valores de `export const NOME = { ... }` (com ou sem Object.freeze), lidos do texto. */
function valoresDe(texto, nome) {
  const m = texto.match(new RegExp(`export const ${nome} = (?:Object\\.freeze\\()?\\{([^}]*)\\}`));
  return m ? [...m[1].matchAll(/:\s*"([^"]+)"/g)].map((x) => x[1]) : null;
}
const modeloTexto = textoDe("../src/systems/afty/encontros/modelo.js");
const operacoesTexto = textoDe("../src/systems/afty/encontros/operacoes.js");
const encontroTexto = textoDe("../src/systems/afty/encontros/afty-encontro.js");
const nuvemTexto = textoDe("../src/nuvem/nuvem-sync.js");
const esquemaTexto = textoDe("../supabase/esquema.sql");
const salasTexto = textoDe("../supabase/salas.sql");

t("cópia: PAPEL de modelo.js", K.PAPEIS_DO_AUTOR, valoresDe(modeloTexto, "PAPEL"));
t("cópia: o papel do evento aceita todo PAPEL", valoresDe(modeloTexto, "PAPEL").map((papel) => MA.normalizarEvento({ opId: "o", tipo: "turno", posicao: 0, autor: { papel } }).autor.papel), valoresDe(modeloTexto, "PAPEL"));
t("cópia: GRUPO de modelo.js", C.GRUPOS, valoresDe(modeloTexto, "GRUPO"));
t("cópia: MOTOR de modelo.js", AU.MOTORES, valoresDe(modeloTexto, "MOTOR"));
t("cópia: TIPO_OPERACAO de operacoes.js", AU.TIPOS_DE_OPERACAO, valoresDe(operacoesTexto, "TIPO_OPERACAO"));
t("cópia: a macro opera tudo menos sessao e desfazer", MA.OPERACOES_DA_MACRO, valoresDe(operacoesTexto, "TIPO_OPERACAO").filter((tipo) => !["sessao", "desfazer"].includes(tipo)));
t("cópia: ENCONTRO_STATUS de afty-encontro.js", S.STATUS_DO_ENCONTRO, valoresDe(encontroTexto, "ENCONTRO_STATUS"));
t("cópia: eventos de sistema de sala-projecao.js", MA.EVENTOS_DO_SISTEMA, [...P.EVENTOS_DO_SISTEMA]);
t("cópia: faixas de sala-projecao.js", V.FAIXAS, Object.values(P.FAIXA));
t("cópia: tipos de operação da Sala de hoje", AU.TIPOS_DE_OPERACAO.filter((tipo) => P.TIPOS_DE_OPERACAO.includes(tipo)).length, P.TIPOS_DE_OPERACAO.length);

const limiteLinha = Number((nuvemTexto.match(/const LIMITE_LINHA = ([\d_]+)/)?.[1] ?? "0").replaceAll("_", ""));
t("nuvem: os tetos cabem na linha da nuvem pessoal", [limiteLinha > 0, K.TETO_CHAVE_VTT < limiteLinha, C.TETO_CENA < limiteLinha], [true, true, true]);
const [, regraChave, tamanhoChave] = esquemaTexto.match(/chave ~ '([^']+)' and char_length\(chave\) <= (\d+)/) ?? [];
const regexChave = new RegExp(regraChave ?? "^$");
const maiorChave = [K.chaveDoVtt("x".repeat(K.ID_MAX)), C.chaveDaCena("x".repeat(C.ID_MAX))];
t("nuvem: os prefixos passam no check de chaves_nome", maiorChave.map((k) => regexChave.test(k) && k.length <= Number(tamanhoChave)), [true, true]);
t("chave: ida e volta do nome", [K.encontroDaChave(K.chaveDoVtt("e1")), C.cenaDaChave(C.chaveDaCena("c1")), K.encontroDaChave(C.chaveDaCena("c1")), C.cenaDaChave(K.chaveDoVtt("e1"))], ["e1", "c1", null, null]);

t("entre contratos: TAMANHOS da chave e do espaço", K.TAMANHOS, E.TAMANHOS);
t("entre contratos: modos da automação", Object.values(AU.MODO), Object.values(K.MODO_AUTOMACAO));
t("entre contratos: tipos do lance", S.TIPOS_DO_LANCE, MA.TIPOS_DO_LANCE);
t("entre contratos: tipos de mídia", MI.TIPOS_MIDIA, PA.TIPOS_MIDIA);
t("entre contratos: lado e pixels da mídia e dos limites", [MI.LADO_MAX_PX, MI.PIXELS_MAX], [L.LIMITES_IMPORTACAO.ladoPx, L.LIMITES_IMPORTACAO.pixels]);
t("entre contratos: avisos de imagem", [MI.AVISO_IMAGEM_GRANDE, MI.AVISO_IMAGEM_INVALIDA, PA.AVISOS_PACOTE.IMAGEM_INVALIDA, PA.AVISOS_PACOTE.VERSAO_NAO_SUPORTADA], [L.AVISOS_IMPORTACAO.IMAGEM_GRANDE, L.AVISOS_IMPORTACAO.IMAGEM_INVALIDA, L.AVISOS_IMPORTACAO.IMAGEM_INVALIDA, L.AVISOS_IMPORTACAO.VERSAO_NAO_SUPORTADA]);
t("entre contratos: estados de porta e formas da vista", [V.ESTADOS_PORTA, V.TIPOS_FORMA], [Object.values(C.ESTADO_PORTA), Object.values(C.FORMA)]);
t("entre contratos: tetos da vista e da Sala", [V.TETOS_VISTA.poligonoBytes, V.TETOS_VISTA.memoriaBytes, V.TETOS_VISTA.elementosBytes, V.TETOS_VISTA.blocos, V.TETOS_VISTA.tokens],
  [S.TETOS_SALA.poligonoBytes, S.TETOS_SALA.memoriaBytes, S.TETOS_SALA.elementosBytes, S.TETOS_SALA.acessoBlocosPorPiso, S.TETOS_SALA.vistaTokensPorConta]);
t("entre contratos: teto da cena e da extensão na Sala", [S.TETOS_SALA.cenaCaracteres, S.TETOS_SALA.extensaoBytes], [C.TETO_CENA, MA.TETO_EXTENSAO_BYTES]);
t("entre contratos: recusa da vista velha", V.RECUSA_VISTA_VELHA, S.RECUSAS.VISTA_VELHA);
t("entre contratos: tetos de id e de opId", [K.ID_MAX, K.OPID_MAX], [C.ID_MAX, MA.OPID_MAX]);
t("entre contratos: a vista aceita toda grade, luz, bloqueio e comportamento da cena", [
  Object.values(C.TIPO_GRADE).map((tipo) => V.normalizarElementos({ cabecalho: { cenaId: "c", grade: { tipo } } }).cabecalho.grade.tipo),
  Object.values(C.LUZ_AMBIENTE).map((luz) => V.normalizarElementos({ cabecalho: { cenaId: "c", ambiente: { luz } } }).cabecalho.ambiente.luz),
  Object.values(C.BLOQUEIO).map((visao) => V.normalizarElementos({ paredes: [{ a: [0, 0], b: [1, 0], visao }] }).paredes[0].visao),
  Object.values(C.COMPORTAMENTO_REGIAO).map((comportamento) => V.normalizarElementos({ regioes: [{ id: "r", forma: { tipo: "circulo", pontos: [[0, 0], [1, 0]] }, comportamento }] }).regioes[0].comportamento),
], [Object.values(C.TIPO_GRADE), Object.values(C.LUZ_AMBIENTE), Object.values(C.BLOQUEIO), Object.values(C.COMPORTAMENTO_REGIAO)]);

t("sala: RPCs novas sem repetir e em snake_case", [new Set(S.RPC_NOVAS).size, S.RPC_NOVAS.every((n) => /^[a-z]+(_[a-z0-9]+)*$/.test(n))], [S.RPC_NOVAS.length, true]);
t("sala: todo nome novo tem linha de argumentos", Object.keys(S.ARGUMENTOS).sort(), [...S.RPC_NOVAS].sort());
t("sala: nova não se confunde com legada", S.RPC_NOVAS.filter((n) => n in S.RPC_QUE_MUDAM || S.RPC_RECUSADAS_NO_MODELO_2.includes(n)), []);
t("sala: as RPCs que mudam e as recusadas existem hoje", [...Object.keys(S.RPC_QUE_MUDAM), ...S.RPC_RECUSADAS_NO_MODELO_2].filter((n) => !salasTexto.includes(`function public.${n}(`)), []);
t("sala: argumentos começam por p_", Object.values(S.ARGUMENTOS).filter(Array.isArray).flat().every((a) => /^p_[a-z_]+$/.test(a)), true);

/* Texto de tela: Title Case, sem ponto e vírgula, sem travessão, sem ponto final. */
const CONECTORES = new Set(["a", "o", "e", "de", "do", "da", "dos", "das", "no", "na", "por", "para", "com", "em"]);
const textosDeTela = [
  ...Object.values(C.AVISOS_CENA), MI.AVISO_IMAGEM_GRANDE, MI.AVISO_IMAGEM_INVALIDA, ...Object.values(L.AVISOS_IMPORTACAO),
  ...Object.values(PA.AVISOS_PACOTE), MA.AVISO_PERMISSAO, ...Object.values(S.RECUSAS), ...Object.values(S.AVISOS_DO_CLIENTE), V.RECUSA_VISTA_VELHA,
];
const emTitleCase = (texto) => texto.split(" ").every((p, i) => (i > 0 && CONECTORES.has(p)) || /^\p{Lu}/u.test(p));
t("tela: Title Case, sem ponto e vírgula, travessão ou ponto final", textosDeTela.filter((x) => !emTitleCase(x) || /[;.]/.test(x) || x.includes(TRAVESSAO)), []);

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const b of bad) console.log(`  - ${b}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

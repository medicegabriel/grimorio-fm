/* O estado da ficha para o tema e a face que segue a Transformação (2026-11-26, pedido do autor para a ficha da Li Bao).
   Confere os ganchos que a raiz do G2 escreve (`ficha-estado-tema.js`), a leitura do interruptor GRAVADO da Transformação, o
   token `--afty-face-segue`, as duas faces e a virada (que não tinham assert), o prompt e a lista de atributos do tema, e a
   ligação na Ficha. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!/\\.[a-z]+$/.test(s))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
await import(R + "afty-derive.js");
const T = await import(R + "ficha/ficha-tema.js");
const E = await import(R + "ficha/ficha-estado-tema.js");
const CC = await import(R + "afty-combate-conjurador.js");
const RA = await import(R + "afty-recursos-addon.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(real) + " != " + JSON.stringify(esperado));
};
const le = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");

/* ------------------------------------------------------------ */
/* A TRANSFORMAÇÃO, PELO INTERRUPTOR GRAVADO                     */
/* ------------------------------------------------------------ */
const transf = (id, transfDuracao) => ({ id, nome: id, tipo: "especial", especialSubtipo: "transformacao", transfDuracao });
const feiticos = [transf("tf", "duradoura"), transf("ts", "sustentada"), { id: "aux", tipo: "auxiliar" }];
const ligado = (id) => CC.estadoLigadoDoFeitico(id);
t("o teste de Transformação é o do vínculo", feiticos.map(E.ehTransformacao), feiticos.map((f) => RA.feiticoServeAoVinculo(f, "transformacao")));
t("nada ligado", E.transformacaoLigada(feiticos, {}), false);
t("o interruptor por Feitiço liga, com o prefixo do conjurador", E.transformacaoLigada(feiticos, { [ligado("tf")]: true }), true);
t("vale fora de combate (o gravado, não o que o motor aplica)", E.transformacaoLigada(feiticos, { ativo: false, [ligado("tf")]: true }), true);
t("desligado não conta", E.transformacaoLigada(feiticos, { ativo: true, [ligado("tf")]: false }), false);
t("a Transformação Sustentada liga pela vaga", E.transformacaoLigada(feiticos, { sustentacaoFeitico2: "ts" }), true);
t("a vaga com outro Feitiço não conta", E.transformacaoLigada(feiticos, { sustentacaoFeitico1: "aux" }), false);
t("o Auxiliar ligado não é Transformação", E.transformacaoLigada(feiticos, { [ligado("aux")]: true }), false);
t("um id que a ficha não tem mais não conta", E.transformacaoLigada([transf("outro", "duradoura")], { [ligado("tf")]: true }), false);
t("entrada vazia", [E.transformacaoLigada(null, null), E.transformacaoLigada(undefined, { [ligado("tf")]: true })], [false, false]);

/* ------------------------------------------------------------ */
/* AS FAIXAS E AS FRAÇÕES                                        */
/* ------------------------------------------------------------ */
/* O nível da barra é o mesmo de antes do módulo (a conta que morava dentro do Medidor). */
const antigo = (atual, max) => { const pct = max > 0 ? (atual / max) * 100 : 100; return pct <= 25 ? "critico" : pct <= 50 ? "baixo" : "normal"; };
const casos = [];
for (const max of [0, 1, 4, 37, 100, 2184]) for (let a = -3; a <= max + 3; a += Math.max(1, Math.floor(max / 40))) casos.push([a, max]);
t("o nível da barra não mudou", casos.filter(([a, m]) => E.nivelDoMedidor(a, m) !== antigo(a, m)), []);
t("as faixas da raiz", [[0, 100], [-5, 100], [1, 100], [25, 100], [26, 100], [50, 100], [51, 100], [99, 100], [100, 100], [130, 100], [7, 0]]
  .map(([a, m]) => E.faixaDoRecurso(a, m)), ["zerado", "zerado", "critico", "critico", "baixo", "baixo", "normal", "normal", "cheio", "cheio", "normal"]);
t("as frações", [[42, 100], [0, 100], [150, 100], [1, 3], [5, 0], [-2, 10]].map(([a, m]) => E.fracaoDoRecurso(a, m)), ["0.42", "0", "1", "0.333", "1", "0"]);
t("o nome da Condição vira gancho", ["Sangramento", "Em Chamas", "Exposto", "Ação Lenta"].map(E.slugDeTema), ["sangramento", "em-chamas", "exposto", "acao-lenta"]);

/* ------------------------------------------------------------ */
/* OS GANCHOS DA RAIZ                                            */
/* ------------------------------------------------------------ */
const repouso = E.estadoParaTema({ pv: { atual: 80, max: 80, temp: 0 }, pe: { atual: 30, max: 40 }, alma: { atual: 80, max: 80 } });
t("em repouso, só as faixas", repouso.atributos, { "data-afty-nivel-pv": "cheio", "data-afty-nivel-pe": "normal", "data-afty-nivel-alma": "cheio" });
t("em repouso, as três frações", repouso.estilo, { "--afty-pv-fracao": "1", "--afty-pe-fracao": "0.75", "--afty-alma-fracao": "1" });
const aperto = E.estadoParaTema({
  pv: { atual: 10, max: 80, temp: 6 }, pe: null, alma: { atual: 30, max: 80 }, estadoAlma: "instavel", estadoVital: "morrendo",
  combate: true, transformada: true, condicoes: ["Sangramento", "Exposto", "Sangramento", ""], dominio: "confronto", exaustao: 2.7,
});
t("no aperto, tudo na raiz", aperto.atributos, {
  "data-afty-nivel-pv": "critico", "data-afty-pv-temporario": "sim", "data-afty-nivel-alma": "baixo",
  "data-afty-estado-alma": "instavel", "data-afty-estado-vital": "morrendo", "data-afty-combate": "sim",
  "data-afty-transformacao": "ligada", "data-afty-condicoes": "exposto sangramento", "data-afty-dominio": "confronto",
  "data-afty-exaustao": "2",
});
t("sem a barra de Energia (Bloodfeast), sem a fração dela", Object.keys(aperto.estilo), ["--afty-pv-fracao", "--afty-alma-fracao"]);
t("todo atributo é data-afty e todo valor é texto",
  Object.entries(aperto.atributos).every(([k, v]) => /^data-afty-[a-z-]+$/.test(k) && typeof v === "string"), true);

/* ------------------------------------------------------------ */
/* AS DUAS FACES, A VIRADA E O SEGUIR                            */
/* ------------------------------------------------------------ */
const tema = (css, ligadoTema = true) => ({ ...T.temaEmBranco(), css, ligado: ligadoTema });
const FACES = ':is(:scope#afty-ficha) [data-afty-face="2"] { color: red; }';
t("duas faces quando o CSS cita o atributo", [T.temDuasFaces(tema(FACES)), T.temDuasFaces(tema("a{}")), T.temDuasFaces(tema(FACES, false))], [true, false, false]);
t("citado só em comentário não conta", T.temDuasFaces(tema('/* [data-afty-face="2"] */ a{}')), false);
t("a duração da virada", ["2400ms", "2.6s", " 3000ms ", "9s", "calc(1s)", "", "0ms", "abc"].map(T.duracaoDaVirada), [2400, 2600, 3000, 8000, 0, 0, 0, 0]);
t("a outra face", [T.outraFace("1"), T.outraFace("2"), T.outraFace(undefined)], ["2", "1", "2"]);
const SEGUE = `${FACES} :is(#afty-ficha#afty-ficha) { --afty-face-segue: transformacao; }`;
t("segue a Transformação com o token", T.segueATransformacao(tema(SEGUE)), true);
t("o token em qualquer bloco (o da Li Bao fica no bloco das cores)",
  T.segueATransformacao(tema(`${FACES} :is(:scope#afty-ficha, #afty-ficha#afty-ficha) { color-scheme: dark; --afty-face-segue:transformacao; }`)), true);
t("sem duas faces não segue", T.segueATransformacao(tema(":is(#afty-ficha) { --afty-face-segue: transformacao; }")), false);
t("token em comentário não segue", T.segueATransformacao(tema(`${FACES} /* --afty-face-segue: transformacao; */`)), false);
t("outro valor não segue", T.segueATransformacao(tema(`${FACES} a { --afty-face-segue: rodada; }`)), false);
t("tema desligado não segue", T.segueATransformacao(tema(SEGUE, false)), false);

/* ------------------------------------------------------------ */
/* O QUE O TEMA LÊ: PROMPT, ATRIBUTOS E CONTRATO                 */
/* ------------------------------------------------------------ */
const g2 = T.promptParaIA({}, { estrutura: "g2" });
const classica = T.promptParaIA({}, { estrutura: "classica" });
t("o prompt do G2 ensina o seguir, o estado e a camada",
  ["--afty-face-segue: transformacao", "17. O estado da ficha", "data-afty-nivel-pv", "--afty-pv-fracao", ".afty-camada-efeito", "data-afty-transformacao"].map((x) => g2.includes(x)),
  [true, true, true, true, true, true]);
t("o prompt da clássica não fala da camada nem do estado", [classica.includes(".afty-camada-efeito"), classica.includes("data-afty-nivel-pv")], [false, false]);
t("as exceções do bloco forte incluem os tokens das faces", g2.includes("(\`--afty-face-virada\` e \`--afty-face-segue\`)"), true);
const seletores = (estrutura) => T.atributosDaEstrutura(estrutura).map((a) => a.seletor);
t("o G2 lista o estado da ficha",
  ['[data-afty-nivel-pv="critico"]', '[data-afty-transformacao="ligada"]', '[data-afty-condicoes~="sangramento"]', "var(--afty-pv-fracao)"].every((s) => seletores("g2").includes(s)), true);
t("a clássica não lista o que é do G2",
  seletores("classica").filter((s) => /nivel-pv|transformacao|condicoes|fracao|face|virando|estrutura|combate|exaustao|dominio|estado-/.test(s)), []);
t("a invocação continua com os quatro de antes", seletores("invocacao"),
  ['[data-afty-vital="pv"]', '[data-afty-nivel="critico"]', '[data-afty-stat="defesa"]', '[data-afty-tom="destaque"]']);
t("a camada está no contrato do G2 e só nele",
  [T.contratoDaEstrutura("g2").some((c) => c.seletor === ".afty-camada-efeito"), T.contratoDaEstrutura("classica").some((c) => c.seletor === ".afty-camada-efeito")], [true, false]);

/* ------------------------------------------------------------ */
/* O CONTROLE DO TEMA: MEDIDOR E INTERRUPTORES (2026-12-16)      */
/* ------------------------------------------------------------ */
const MEDIDOR = ':is(:scope#afty-ficha) { --afty-fundo: color-mix(in oklab, #123, #000 calc(var(--afty-medidor, 0) * 100%)); }';
t("o medidor nasce do CSS que lê a variável", [T.temMedidor(tema(MEDIDOR)), T.temMedidor(tema("a{}")), T.temMedidor(tema(MEDIDOR, false))], [true, false, false]);
t("variável em comentário ou de outro nome não conta",
  [T.temMedidor(tema("/* var(--afty-medidor) */ a{}")), T.temMedidor(tema("a { opacity: var(--afty-medidor-velho); }")), T.temMedidor(tema("a { opacity: var( --afty-medidor ); }"))], [false, false, true]);
t("o valor fica inteiro de 0 a 100", [-5, 0, 37.6, 100, 140, "42", "abc", null, undefined].map(T.medidorDe), [0, 0, 38, 100, 100, 42, 0, 0, 0]);
t("a faixa vai de 0 a 10", [0, 9, 10, 55, 99, 100].map(T.faixaDoMedidor), [0, 0, 1, 5, 9, 10]);
const INTER = '[data-afty-interruptor~="roda"] a{} [data-afty-interruptor~=\'Mar Negro\'] b{} [data-afty-interruptor~=roda] c{} /* [data-afty-interruptor~="velho"] */';
t("os interruptores declarados, sem repetir e na forma da raiz", T.interruptoresDoTema(tema(INTER)), ["roda", "mar-negro"]);
t("tema desligado não tem interruptor", T.interruptoresDoTema(tema(INTER, false)), []);
t("no máximo quatro", T.interruptoresDoTema(tema("abcdef".split("").map((x) => `[data-afty-interruptor~="${x}"]{}`).join(" "))).length, 4);
t("só os declarados e ligados vão para a raiz",
  [T.interruptoresLigados({ ...tema(INTER), interruptores: { roda: true, "mar-negro": true, sumido: true } }), T.interruptoresLigados(tema(INTER))], ["roda mar-negro", null]);
t("a normalização guarda só true sob nome limpo",
  T.normalizaTema({ medidor: 250, interruptores: { roda: true, "Mar Negro": true, sombra: "sim", "x\"]": true } }), { ...T.normalizaTema({}), medidor: 100, interruptores: { roda: true } });
t("o tema em branco começa zerado", [T.temaEmBranco().medidor, T.temaEmBranco().interruptores], [0, {}]);
t("os três ganchos são só do G2", seletores("classica").filter((s) => /medidor|interruptor/.test(s)), []);
t("as duas peças estão no contrato",
  [".afty-medidor", ".afty-interruptor-botao"].map((x) => T.contratoDaEstrutura("g2").some((c) => c.seletor === x)), [true, true]);
t("o prompt do G2 ensina o controle", T.promptParaIA(T.temaEmBranco(), { estrutura: "g2" }).includes("18. O Controle do Tema"), true);

/* ------------------------------------------------------------ */
/* A LIGAÇÃO NA FICHA                                            */
/* ------------------------------------------------------------ */
const G2 = le("../src/systems/afty/ficha/AftyFichaG2.jsx");
const PECAS = le("../src/systems/afty/ficha/efeitos/pecas.jsx");
const CSS = le("../src/systems/afty/ficha/ficha.css");
t("a Ficha segue a Transformação pelo tema", [G2.includes("segueATransformacao(tema)"), G2.includes("transformacaoLigada(ficha.feiticos, sessao.combate)")], [true, true]);
t("os ganchos vão na raiz, sem tema nada", [G2.includes("{...estadoTema?.atributos} style={estiloRaiz}"), G2.includes("semTema ? null : estadoParaTema(")], [true, true]);
const CAB = le("../src/systems/afty/ficha/efeitos/CabecalhoG2.jsx");
t("o medidor vai no mesmo style do estado, e sem tema não existe",
  [G2.includes("{ ...(estadoTema?.estilo ?? {}), \"--afty-medidor\": String(valorMedidor / 100) }"), G2.includes("!semTema && temMedidor(tema)"), G2.includes("semTema ? [] : interruptoresDoTema(tema)")], [true, true, true]);
t("o arrasto não grava a cada passo", [CAB.includes("onPointerUp={grava} onKeyUp={grava} onBlur={grava}"), G2.includes('raiz.style.setProperty("--afty-medidor"')], [true, true]);
t("a camada existe com tema ligado", G2.includes('{!semTema && <div className="afty-camada-efeito" aria-hidden="true" />}'), true);
t("o botão continua trocando à mão", G2.includes("face: duasFaces ? { atual: tema.face, alterna: alternaFace } : null"), true);
t("a barra usa o mesmo nível", PECAS.includes("const nivel = nivelDoMedidor(r.atual, r.max);"), true);
const regra = CSS.slice(CSS.indexOf(".afty-ficha > .afty-camada-efeito {"));
t("a camada é fixa, sem clique, acima do cabeçalho e abaixo dos painéis",
  ["position: fixed;", "inset: 0;", "z-index: 50;", "pointer-events: none;"].map((x) => regra.slice(0, regra.indexOf("}")).includes(x)), [true, true, true, true]);
t("a camada some na impressão e para com menos movimento",
  [/@media print \{\s*\.afty-ficha > \.afty-camada-efeito \{ display: none; \}/.test(CSS),
    /prefers-reduced-motion: reduce\) \{\s*\.afty-ficha > \.afty-camada-efeito,[\s\S]{0,140}animation: none !important;/.test(CSS)], [true, true]);

const DASH = String.fromCharCode(0x2014);
t("sem travessão no módulo novo", le("../src/systems/afty/ficha/ficha-estado-tema.js").includes(DASH), false);

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

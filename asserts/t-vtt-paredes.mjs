/* T-16. A geometria usa os mesmos casos que a RPC da Sala (T-28). */
import { readFileSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);
await import("../src/systems/afty/afty-derive.js");

const vtt = "../src/systems/afty/encontros/vtt/";
const { bloqueioNoCruzamento, bloqueioNoPiso, faixaDaLuz, posicaoDaLuz, segmentosCruzam } = await import(`${vtt}paredes.js`);
const { NAO_BLOQUEIA, normalizarCena, normalizarLuz } = await import(`${vtt}contrato-cena.js`);
const { LIMITES_IMPORTACAO } = await import(`${vtt}contrato-limites.js`);
const { estadoAoAcionarPorta, passoDaLuzAmbiente, passoDeGeometria } = await import(`${vtt}ferramentas/edicao-paredes.js`);

const { casos } = JSON.parse(readFileSync(new URL("./vtt-segmentos-casos.json", import.meta.url), "utf8"));
const falhas = [];
let ok = 0;
function t(nome, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else falhas.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
}
function recusa(nome, f, esperado) {
  try { f(); t(nome, null, esperado); } catch (e) { t(nome, e.message, esperado); }
}

for (const { nome, caminho, segmento, cruza, bloqueia } of casos) {
  t(`${nome}: cruza`, segmentosCruzam(caminho, segmento), cruza);
  t(`${nome}: bloqueio do segmento`, bloqueioNoCruzamento(caminho, segmento), bloqueia);
  const piso = segmento.elemento === "porta" ? { portas: [segmento] } : { paredes: [segmento] };
  t(`${nome}: bloqueio do piso`, bloqueioNoPiso(caminho, piso), bloqueia);
}

const trecho = (a, b) => ({ a, b });
const vertical = (x) => trecho([x, -10], [x, 10]);
const caminho = trecho([0, 0], [100, 0]);
t("arredonda empates negativos como SQL", segmentosCruzam(trecho([-2, 0], [-1.005, 0]), vertical(-1.01)), true);
t("arredonda empates positivos como SQL", segmentosCruzam(trecho([0, 0], [1.005, 0]), vertical(1.01)), true);
t("um centésimo de distância não cruza", segmentosCruzam(trecho([0, 0], [1.004, 0]), vertical(1.01)), false);
t("coordenadas fora do intervalo do SQL", segmentosCruzam(trecho([0, 0], [100_000_001, 0]), vertical(1)), false);
t("deslocamento abaixo da precisão é caminho parado", segmentosCruzam(trecho([1, 0], [1.001, 0]), vertical(1)), false);
t("produtos acima de Number.MAX_SAFE_INTEGER mantêm a orientação", segmentosCruzam(
  trecho([0, 0], [99_999_999.99, 100_000_000]), trecho([99_999_999.98, 99_999_999.99], [99_999_999.97, 99_999_999.98]),
), false);
t("produtos grandes também cruzam", segmentosCruzam(
  trecho([0, 0], [100_000_000, 100_000_000]), trecho([100_000_000, 0], [0, 100_000_000]),
), true);

const terreno = (x) => ({ ...vertical(x), tipo: "terreno" });
const janela = { ...vertical(30), tipo: "janela" };
const porta = { ...vertical(10), estado: "aberta", secreta: true };
t("um terreno limita visão e luz", bloqueioNoPiso(caminho, { paredes: [terreno(20)] }), { movimento: false, visao: "limitada", luz: "limitada" });
t("dois terrenos bloqueiam visão e luz", bloqueioNoPiso(caminho, { paredes: [terreno(20), terreno(80)] }), { movimento: false, visao: "sim", luz: "sim" });
t("um terreno atrás do ponto fica fora", bloqueioNoPiso(caminho, { paredes: [terreno(20), terreno(110), janela] }), { movimento: true, visao: "limitada", luz: "limitada" });
t("Mestre ignora movimento e vê porta secreta aberta", bloqueioNoPiso(caminho, { portas: [porta], paredes: [janela] }, { paraJogador: false, ignoraMovimento: true }), NAO_BLOQUEIA);
t("porta secreta aberta funciona como parede para jogador", bloqueioNoPiso(caminho, { portas: [porta] }), { movimento: true, visao: "sim", luz: "sim" });
t("jogador não abre porta secreta", estadoAoAcionarPorta(porta), null);
t("jogador não abre porta trancada", estadoAoAcionarPorta({ estado: "trancada" }), null);
t("Mestre abre porta trancada", estadoAoAcionarPorta({ estado: "trancada" }, { mestre: true }), "aberta");
t("jogador pode fechar porta comum aberta", estadoAoAcionarPorta({ estado: "aberta" }), "fechada");

const luz = normalizarLuz({ id: "tocha", x: 0, y: 0, raioClaroM: 3, raioPenumbraM: 6 });
const amostrar = (p, fonte = luz, piso = {}, token = null) => faixaDaLuz(fonte, p, { pxPorMetro: 10, piso, token });
t("raio claro inclui o limite", amostrar([30, 0]), "clara");
t("penumbra inclui o limite", amostrar([60, 0]), "penumbra");
t("fora do raio de penumbra", amostrar([60.01, 0]), null);
t("luz desligada", amostrar([0, 0], { ...luz, ligada: false }), null);
t("intensidade zero", amostrar([0, 0], { ...luz, intensidade: 0 }), null);
t("janela deixa a luz passar", amostrar([40, 0], luz, { paredes: [janela] }), "penumbra");
t("parede corta a luz", amostrar([40, 0], luz, { paredes: [vertical(30)] }), null);
t("luz sem bloqueio atravessa a parede", amostrar([40, 0], { ...luz, bloqueadaPorParede: false }, { paredes: [vertical(30)] }), "penumbra");
const presa = { ...luz, presaA: "token" };
t("fonte presa acompanha a posição recebida do token", posicaoDaLuz(presa, { id: "token", x: 100, y: 20 }), [100, 20]);
t("sem token no piso, fonte presa fica sem posição", posicaoDaLuz(presa), null);
t("luz presa no novo ponto do token", amostrar([100, 20], presa, {}, { id: "token", x: 100, y: 20 }), "clara");

const cena = normalizarCena({ id: "cena", largura: 200, altura: 200, pisos: [{ id: "p1" }, { id: "p2" }] });
const criar = (grupo, id, campos) => passoDeGeometria({ cenaId: "cena", pisoId: "p1", grupo, id, criar: true, campos });
const editar = (grupo, id, campos) => passoDeGeometria({ cenaId: "cena", pisoId: "p1", grupo, id, campos });
const p1 = (c) => c.pisos[0];
const segmento = trecho([10, 10], [10, 40]);
const comParede = criar("paredes", "parede", segmento)(cena);
t("criação preserva o objeto da cena original", p1(cena).paredes.length, 0);
t("criação preserva os outros pisos", comParede.pisos[1] === cena.pisos[1], true);
t("criação reaplicada tem o mesmo efeito", criar("paredes", "parede", segmento)(comParede) === comParede, true);
const comJanela = editar("paredes", "parede", { tipo: "janela" })(comParede);
t("mudar tipo aplica bloqueio padrão novo", p1(comJanela).paredes[0].bloqueia, { movimento: true, visao: "nao", luz: "nao" });
const semMovimento = editar("paredes", "parede", { bloqueia: { movimento: false } })(comJanela);
t("ajuste de canal preserva os outros bloqueios", p1(semMovimento).paredes[0].bloqueia, NAO_BLOQUEIA);
const comPorta = criar("portas", "porta", { ...segmento, secreta: true })(comParede);
t("porta nova começa fechada", p1(comPorta).portas[0].estado, "fechada");
t("exclusão apaga só o elemento", p1(editar("portas", "porta", null)(comPorta)).paredes, p1(comParede).paredes);
const comLuz = criar("luzes", "luz", { x: 60, y: 70, raioClaroM: 3, raioPenumbraM: 1 })(comPorta);
t("raio de penumbra nunca é menor que o claro", p1(comLuz).luzes[0].raioPenumbraM, 3);
const luzPresa = editar("luzes", "luz", { presaA: "token", ligada: false })(comLuz);
t("vínculo e interruptor são gravados juntos no C-04", [p1(luzPresa).luzes[0].presaA, p1(luzPresa).luzes[0].ligada], ["token", false]);
t("soltar luz mantém a posição fixa anterior", p1(editar("luzes", "luz", { presaA: null })(luzPresa)).luzes[0], { ...p1(luzPresa).luzes[0], presaA: null });
t("luz ambiente da cena", passoDaLuzAmbiente("cena", "escuridao")(cena).ambiente, { luz: "escuridao", cor: null });
recusa("segmento de comprimento zero", () => criar("paredes", "z", trecho([10, 10], [10, 10]))(cena), "Segmento Inválido");
recusa("fora dos limites da cena", () => criar("luzes", "l", { x: 200.1, y: 0 })(cena), "Ponto Fora da Cena");
recusa("não grava uma cena futura", () => criar("paredes", "x", segmento)({ ...cena, versao: 2 }), "Versão Não Suportada");
recusa("passo aguarda o piso de origem", () => editar("paredes", "parede", null)({ ...cena, pisos: [cena.pisos[1]] }), "Piso Indisponível");
const cheia = (n) => ({ ...cena, pisos: [p1(cena), { ...cena.pisos[1], luzes: Array(n).fill(luz) }] });
t("contagem inclui os demais pisos e permite alcançar o teto", p1(criar("luzes", "nova", { x: 1, y: 1 })(cheia(LIMITES_IMPORTACAO.luzes - 1))).luzes.length, 1);
recusa("teto das luzes é por cena", () => criar("luzes", "nova", { x: 1, y: 1 })(cheia(LIMITES_IMPORTACAO.luzes)), "Elementos Demais");

if (falhas.length) {
  console.error(falhas.join("\n"));
  process.exitCode = 1;
} else console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

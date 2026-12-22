/** T-21: pisos pelo sufixo (seção 3.6, passo 12), sobre a fixture sintética de T-20. */
import { readFile } from "node:fs/promises";
import { register } from "node:module";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
await import("../src/systems/afty/afty-derive.js");
const { normalizarCena } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");
const { AVISOS_UVTT: U, lerLoteUvtt } = await import("../src/systems/afty/encontros/vtt/importar/uvtt.js");

let ok = 0;
const bad = [];
function t(nome, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(real) + " != " + JSON.stringify(esperado));
}
const dd = JSON.parse(await readFile(new URL("./fixtures/uvtt/dungeondraft.dd2vtt", import.meta.url), "utf8"));
const arquivo = (nome, dados = dd) => new File([JSON.stringify(dados)], nome + ".dd2vtt");
const ler = (...arquivos) => lerLoteUvtt(arquivos);
const resumo = (lote) => lote.cenas.map((c) => [c.nome, c.pisos.map((p) => [p.nome, p.ordem])]);
const separadas = (lote, ...nomes) => t(nomes.join(" e ") + " seguem separadas",
  [lote.cenas.map((c) => [c.nome, c.pisos.length]), lote.previas.some((p) => p.avisos.includes(U.PASSAGENS_AUSENTES))],
  [nomes.map((n) => [n, 1]), false]);

/* O segundo piso tem uma parede só e nenhuma abertura, para os pisos se distinguirem. */
const cima = { ...dd, line_of_sight: [dd.line_of_sight[0].slice(0, 2)], objects_line_of_sight: [], portals: [], lights: [] };
const sozinhos = [(await ler(arquivo("Torre_00"))), (await ler(arquivo("Torre_01", cima)))];
const lote = await ler(arquivo("Torre_01", cima), arquivo("Torre_00"));
t("dois arquivos viram uma cena com dois pisos, em ordem", resumo(lote), [["Torre", [["Piso 1", 0], ["Piso 2", 1]]]]);
const [cena] = lote.cenas;
const [previa] = lote.previas;
t("uma prévia, apontando para a cena unida", [lote.previas.length, previa.cenaId === cena.id], [1, true]);
t("a cena unida segue o contrato", normalizarCena(cena), cena);
t("aviso das passagens", previa.avisos.includes(U.PASSAGENS_AUSENTES), true);
t("texto do aviso", U.PASSAGENS_AUSENTES, "Passagens Entre Pisos Não Vieram");
t("nenhuma passagem inventada", cena.pisos.map((p) => p.regioes.length), [0, 0]);
const elementos = (p) => [p.paredes.length, p.portas.length, p.luzes.length];
t("cada piso guarda a própria geometria", cena.pisos.map(elementos), sozinhos.map((s) => elementos(s.cenas[0].pisos[0])));
t("contagens somam os pisos", previa.contagens, Object.fromEntries(Object.entries(sozinhos[0].previas[0].contagens)
  .map(([tipo, n]) => [tipo, n + sozinhos[1].previas[0].contagens[tipo]])));
t("escolhas juntam os pisos", [previa.escolhas.portais.length, previa.escolhas.objetos.length],
  [0, 1].reduce((soma, i) => [soma[0] + sozinhos[i].previas[0].escolhas.portais.length, soma[1] + sozinhos[i].previas[0].escolhas.objetos.length], [0, 0]));
t("o mesmo mapa nos dois pisos grava uma mídia", [lote.midias.length, cena.pisos[0].mapas[0].midia === cena.pisos[1].mapas[0].midia], [1, true]);
t("ids de piso distintos", cena.pisos[0].id !== cena.pisos[1].id, true);

t("sufixo de três dígitos", resumo(await ler(arquivo("Torre_000"), arquivo("Torre_001"))),
  [["Torre", [["Piso 1", 0], ["Piso 2", 1]]]]);
t("o nome do piso segue o número do sufixo", resumo(await ler(arquivo("Torre_02"), arquivo("Torre_00"))),
  [["Torre", [["Piso 1", 0], ["Piso 3", 1]]]]);
separadas(await ler(arquivo("Torre_00")), "Torre_00");
separadas(await ler(arquivo("Torre_1"), arquivo("Torre_2")), "Torre_1", "Torre_2");
separadas(await ler(arquivo("Torre_00"), arquivo("Casa_01")), "Torre_00", "Casa_01");
separadas(await ler(arquivo("Torre_01"), arquivo("Torre_001")), "Torre_01", "Torre_001");
separadas(await ler(arquivo("_00"), arquivo("_01")), "_00", "_01");
const outraGrade = { ...dd, resolution: { ...dd.resolution, map_size: { x: 12, y: 8 }, pixels_per_grid: 10 } };
const divergentes = await ler(arquivo("Torre_00"), arquivo("Torre_01", outraGrade));
t("grade diferente segue separada e avisa em cada cena", [divergentes.cenas.map((c) => c.pisos.length),
  divergentes.previas.map((p) => p.avisos.includes(U.PISOS_DIVERGENTES))], [[1, 1], [true, true]]);
t("sem divergência nenhum aviso de piso aparece", [U.PISOS_DIVERGENTES, U.PISOS_GRANDES].some((a) => lote.previas[0].avisos.includes(a)), false);
t("o aviso de divergência vale também para o piso que se uniu", (await ler(arquivo("Torre_00"), arquivo("Torre_01"),
  arquivo("Torre_02", outraGrade))).previas.map((p) => p.avisos.includes(U.PISOS_DIVERGENTES)), [true, true]);

const misto = await ler(arquivo("Torre_01"), arquivo("Casa"), arquivo("Torre_00"));
t("o resto do lote fica como veio", misto.cenas.map((c) => [c.nome, c.pisos.length]), [["Torre", 2], ["Casa", 1]]);
t("cada prévia segue a sua cena", misto.previas.map((p, i) => p.cenaId === misto.cenas[i].id), [true, true]);

if (bad.length) {
  console.log("FALHAS (" + bad.length + "):");
  for (const falha of bad) console.log(falha);
} else {
  console.log("TODOS OS " + ok + " ASSERTS PASSARAM");
}
process.exitCode = bad.length ? 1 : 0;

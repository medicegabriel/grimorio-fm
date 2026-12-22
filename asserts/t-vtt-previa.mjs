/* T-22: a conta da Prévia de Importação (seção 3.6, passos 13 e 14) e o registro do painel.

   A tela é conferida no navegador. Aqui ficam as escolhas aplicadas sobre a cena que o leitor de T-20 devolve, as
   contagens, a gravação tudo ou nada com o depósito de mídia e a loja de cenas de verdade (adaptador em memória,
   blocos de mentira), o passo que abre a cena contra a TROCAR_CENA do redutor e o encaixe do painel. */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { register } from "node:module";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
await import("../src/systems/afty/afty-derive.js");
const PASTA = "../src/systems/afty/encontros/";
const D = await import(PASTA + "vtt/telas/importacao-dados.js");
const { paineis } = await import(PASTA + "vtt/telas/paineis.js");
const { lerLoteUvtt } = await import(PASTA + "vtt/importar/uvtt.js");
const { criarDepositoDeMidia, adaptadorEmMemoria } = await import(PASTA + "vtt/midia.js");
const { criarLojaDeCenas } = await import(PASTA + "vtt/cena-loja.js");
const { passoDoVtt } = await import(PASTA + "redutor.js");
const { ENCONTRO_STATUS } = await import(PASTA + "afty-encontro.js");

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
const arquivo = (dados, nome) => new File([JSON.stringify(dados)], nome);
const dd = await dadosDe("dungeondraft.dd2vtt");
const da = await dadosDe("dungeon-alchemist.dd2vtt");
const lerLote = () => lerLoteUvtt([arquivo(dd, "Salao.dd2vtt"), arquivo(da, "Cripta.dd2vtt")], { grupo: "afty" });

/* ---------------------------------------------------------------- o painel no encaixe */
const painel = paineis().find((p) => p.id === "importar-mapa");
t("painel Importar Mapa no lado esquerdo, só do Mestre e só no computador",
  [painel?.titulo, painel?.lado, painel?.papeis, painel?.soNoComputador, typeof painel?.carregar],
  ["Importar Mapa", "esquerdo", ["mestre"], true, "function"]);

/* ---------------------------------------------------------------- escolhas */
const lote = await lerLote();
t("as fixtures abrem", lote.ok, true);
const [cdd, cda] = lote.cenas;
const [pdd, pda] = lote.previas;
const congelada = JSON.stringify(lote.cenas);
const idd = D.escolhasIniciais(cdd, pdd);
const ida = D.escolhasIniciais(cda, pda);
t("padrão do portal ambíguo: Porta Aberta fora do Dungeon Alchemist, Janela nele",
  [Object.values(idd.portais), Object.values(ida.portais)], [[D.PORTAL.ABERTA], [D.PORTAL.JANELA]]);
t("o ambiente sugerido e os metros vêm da cena lida",
  [idd.luz, ida.luz, idd.metrosPorCelula, idd.objetosBloqueiam], ["penumbra", "plena", 1.5, true]);

const elementos = (cena) => ({
  paredes: cena.pisos[0].paredes.map((p) => `${p.id}:${p.tipo}:${p.bloqueia.movimento}`).sort(),
  portas: cena.pisos[0].portas.map((p) => `${p.id}:${p.estado}`).sort(),
});
t("sem mexer, a cena importada é a lida",
  [elementos(D.aplicarEscolhas(cdd, pdd, idd)), elementos(D.aplicarEscolhas(cda, pda, ida))],
  [elementos(cdd), elementos(cda)]);

const contagemDe = (cena, previa, escolhas) => D.contagensDaCena(D.aplicarEscolhas(cena, previa, escolhas));
t("contagens do Dungeondraft", contagemDe(cdd, pdd, idd), { paredes: 3, objetos: 1, janelas: 0, portas: 2, luzes: 2 });
t("contagens do Dungeon Alchemist", contagemDe(cda, pda, ida), { paredes: 2, objetos: 0, janelas: 1, portas: 1, luzes: 1 });

const trocadas = (previa, resposta) => Object.fromEntries(previa.escolhas.portais.map((p) => [p.id, resposta]));
const comoJanela = D.aplicarEscolhas(cdd, pdd, { ...idd, portais: trocadas(pdd, D.PORTAL.JANELA) });
const idDoAmbiguo = pdd.escolhas.portais[0].id;
t("Porta Aberta vira Janela com o mesmo id, e sai das portas", [
  comoJanela.pisos[0].paredes.find((p) => p.id === idDoAmbiguo)?.tipo,
  comoJanela.pisos[0].paredes.find((p) => p.id === idDoAmbiguo)?.bloqueia,
  comoJanela.pisos[0].portas.some((p) => p.id === idDoAmbiguo),
], ["janela", { movimento: true, visao: "nao", luz: "nao" }, false]);
const comoPorta = D.aplicarEscolhas(cda, pda, { ...ida, portais: trocadas(pda, D.PORTAL.ABERTA) });
t("Janela vira Porta Aberta", [
  comoPorta.pisos[0].portas.find((p) => p.id === pda.escolhas.portais[0].id)?.estado,
  comoPorta.pisos[0].paredes.some((p) => p.id === pda.escolhas.portais[0].id),
], ["aberta", false]);

const solto = D.aplicarEscolhas(cdd, pdd, { ...idd, objetosBloqueiam: false });
t("objeto liberado do movimento continua bloqueando visão e luz, e a parede não muda", [
  solto.pisos[0].paredes.filter((p) => p.tipo === "objetoAlto").map((p) => p.bloqueia),
  solto.pisos[0].paredes.filter((p) => p.tipo === "parede").every((p) => p.bloqueia.movimento),
], [[{ movimento: false, visao: "sim", luz: "sim" }], true]);

const larga = D.aplicarEscolhas(cdd, pdd, { ...idd, metrosPorCelula: 3, luz: "escuridao" });
t("Metros por Célula troca os raios na mesma proporção, e o ambiente é o escolhido", [
  larga.grade.metrosPorCelula, larga.ambiente.luz,
  larga.pisos[0].luzes.map((l) => l.raioPenumbraM / cdd.pisos[0].luzes.find((x) => x.id === l.id).raioPenumbraM),
], [3, "escuridao", [2, 2]]);
t("metros inválidos e ambiente desconhecido não entram", [0, -1, NaN, 2000].map((m) => {
  const c = D.aplicarEscolhas(cdd, pdd, { ...idd, metrosPorCelula: m, luz: "lixo" });
  return [c.grade.metrosPorCelula, c.ambiente.luz];
}), Array(4).fill([1.5, "penumbra"]));
t("as escolhas não tocam a cena lida", JSON.stringify(lote.cenas), congelada);
const [terreo] = cdd.pisos;
const doisPisos = { ...cdd, pisos: [{ ...terreo, id: "piso-terreo", paredes: [], portas: [], luzes: [] }, terreo] };
const noAndar = D.aplicarEscolhas(doisPisos, pdd, { ...idd, portais: trocadas(pdd, D.PORTAL.JANELA) });
t("a abertura de um piso de cima não muda de piso", noAndar.pisos.map((p) => p.paredes.some((x) => x.id === idDoAmbiguo)), [false, true]);
t("singular e plural", [0, 1, 2].map((n) => D.textoDaContagem(n, "Luz", "Luzes")), ["0 Luzes", "1 Luz", "2 Luzes"]);

/* ---------------------------------------------------------------- gravar, com o depósito e a loja de verdade */
function aparelho({ encher = false } = {}) {
  const mapa = new Map([["dev_vtt", "1"]]);
  const armazem = {
    get length() { return mapa.size; },
    key: (i) => [...mapa.keys()][i] ?? null,
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => {
      if (encher && k.startsWith("afty_cena_v1:")) throw Object.assign(new Error("cheio"), { name: "QuotaExceededError" });
      mapa.set(k, String(v));
    },
    removeItem: (k) => { mapa.delete(k); },
  };
  const midias = criarDepositoDeMidia({
    adaptador: adaptadorEmMemoria(),
    gerar: async (_, { largura, altura }) => ({ largura, altura, blocos: [], miniatura: null }),
    estimar: () => null,
    referencias: () => new Set(),
  });
  const loja = criarLojaDeCenas({ armazem, deposito: () => midias, estadoDoArmazem: () => undefined, ponte: () => undefined });
  const cenas = () => [...mapa.keys()].filter((k) => k.startsWith("afty_cena_v1:"));
  return { midias, loja, cenas };
}

const bom = aparelho();
const feito = await D.importarPrevia({
  lote: await lerLote(),
  escolhas: [{ ...idd, portais: {}, metrosPorCelula: 3 }, ida],
  midias: bom.midias, loja: bom.loja,
});
t("as duas cenas entram", [feito.ok, feito.ids?.length, bom.cenas().length], [true, 2, 2]);
const gravada = bom.loja.lerCena(feito.ids[0]);
t("com as escolhas, o nome, o grupo e a miniatura da mídia", [
  gravada.nome, gravada.grupo, gravada.grade.metrosPorCelula, gravada.miniatura,
], ["Salao", "afty", 3, gravada.pisos[0].mapas[0].midia]);
t("as imagens estão no depósito", (await bom.midias.listar()).length, 2);

const cheio = aparelho({ encher: true });
const falha = await D.importarPrevia({ lote: await lerLote(), escolhas: [idd, ida], midias: cheio.midias, loja: cheio.loja });
t("falha na cena não deixa cena nem mídia", [falha.ok, typeof falha.aviso, cheio.cenas(), await cheio.midias.listar()], [false, "string", [], []]);

const noTeto = await lerLote();
const [molde] = noTeto.cenas[0].pisos[0].paredes;
noTeto.cenas[0].pisos[0].paredes = Array.from({ length: 20_000 - noTeto.cenas[1].pisos[0].paredes.length }, (_, i) => ({ ...molde, id: `par-${i}` }));
const vazio = aparelho();
const comJanela = await D.importarPrevia({
  lote: noTeto, escolhas: [{ ...idd, portais: trocadas(noTeto.previas[0], D.PORTAL.JANELA) }, ida],
  midias: vazio.midias, loja: vazio.loja,
});
t("Janela que estoura o teto de paredes do lote é recusada antes de gravar",
  [comJanela.ok, comJanela.aviso, vazio.cenas(), await vazio.midias.listar()], [false, "Elementos Demais", [], []]);

/* ---------------------------------------------------------------- abrir a cena importada */
const chaves = [{ cenaAtiva: null, tokens: {} }, { cenaAtiva: "cena-a", tokens: {} }, { tokens: {} }];
for (const chave of chaves) {
  for (const cenaId of ["cena-a", "cena-b"]) {
    const nosso = D.comCenaAtiva(cenaId)(chave);
    const doRedutor = passoDoVtt({ tipo: "TROCAR_CENA", cenaId })(chave, undefined);
    t(`abrir ${cenaId} sobre ${chave.cenaAtiva} é a TROCAR_CENA do redutor`,
      [nosso.cenaAtiva, nosso === chave], [doRedutor.cenaAtiva, doRedutor === chave]);
  }
}
t("o painel lê o Finalizado pelo mesmo texto do Encontro", ENCONTRO_STATUS.FINALIZADO, "finalizado");

if (bad.length) {
  for (const falhaDoAssert of bad) console.log(falhaDoAssert);
  console.log(`${bad.length} FALHARAM, ${ok} PASSARAM`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

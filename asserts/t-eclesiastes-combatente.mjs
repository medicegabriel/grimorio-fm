import assert from "node:assert/strict";
import { register } from "node:module";

register(
  'data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}',
  import.meta.url,
);

const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { aplicarAddons, limparAddons } = await import("../src/systems/afty/afty-addons.js");
const { avaliarAcessoHabilidade, getHabilidade, gruposDeHabilidade, resolveHabilidades } = await import("../src/systems/afty/afty-habilidades.js");
const { prepararFichaEclesiastes } = await import("../src/systems/eclesiastes/regras.js");
const {
  HABILIDADES_COMBATENTE_ECL, migrarCombatenteEcl, nomeCombatenteRemovido, ESTILO_UNICO_ID, idCombatenteEcl: id,
} = await import("../src/systems/eclesiastes/combatente/catalogo.js");
const { bonusAprimoramentosCombatente, faixasCombatente } = await import("../src/systems/eclesiastes/combatente/progressao.js");
const { entradaDaPostura, proximasPosturas, passarTurnoCombatente } = await import("../src/systems/eclesiastes/combatente/combate.js");
const { custoDoGolpeDaSessao } = await import("../src/systems/afty/ficha/ficha-sessao.js");

let total = 0;
function confere(real, esperado, rotulo) {
  assert.deepEqual(real, esperado, rotulo);
  total++;
}

function ficha(nivel, poderes = [], regras = "player") {
  const c = createBlankAfty();
  c.rulesVersion = regras;
  Object.assign(c.core, { nd: nivel, origem: { id: "inato" } });
  c.attributes = { forca: 14, destreza: 14, constituicao: 14, inteligencia: 16, sabedoria: 16, presenca: 14 };
  c.especializacoes = [{ id: "combatente", nivel }];
  c.habilidades = poderes;
  return c;
}

const ecl = (...args) => prepararFichaEclesiastes(ficha(...args));
const regular = HABILIDADES_COMBATENTE_ECL.filter((h) => h.tipo === "nivel" && !h.aprimoramento);
const bases = HABILIDADES_COMBATENTE_ECL.filter((h) => h.automatica);
confere(regular.length, 193, "186 do catálogo e Armadilhas, sem o Dragão e com os 7 poderes da revisão de 09/12/2026");
confere(bases.map((h) => [h.nome, h.nivel]), [
  ["Duelo", 2], ["Durão", 3], ["Artes do Combate", 1], ["Golpe Especial", 4], ["Ataque Extra", 5],
]);
confere(regular.some((h) => /Alma Livre/.test(h.descricao)), false);
confere(regular.flatMap((h) => h.requisitos.filter((r) => r.tipo === "nota").map((r) => r.texto)),
  ["Treinado em Guerra", "Treinado em Guerra", "Talento Surto de Ação"], "Únicos requisitos manuais do catálogo");
confere(HABILIDADES_COMBATENTE_ECL.some((h) => h.aprimoramento), false, "Sem Especialização Avançada, Maestria e Domínio");
confere(HABILIDADES_COMBATENTE_ECL.some((h) => h.id === id("c132")), false, "Postura do Dragão removida");
confere(gruposDeHabilidade("combatente", ficha(26)).flatMap((g) => g.habilidades).some((h) => h.id.startsWith("ecl_cmb_")), false);

for (const sistema of ["player", "afty"]) {
  for (let nivel = 1; nivel <= 5; nivel++) {
    const d = deriveAfty(ecl(nivel, [], sistema));
    confere(d.habilidades.concedidas.filter((p) => p.startsWith("ecl_cmb_")), bases.filter((h) => h.nivel <= nivel).map((h) => h.id));
    confere(d.golpeEspecial.disponivel, nivel >= 4);
    confere(d.habilidades.efetivas.includes("cmb_artes_do_combate"), false);
  }
}
confere(deriveAfty(ecl(5)).pontosPreparo, 8);
const multi = ecl(12);
multi.especializacoes = [{ id: "combatente", nivel: 4 }, { id: "lutador", nivel: 8 }];
confere(deriveAfty(multi).pontosPreparo, 7, "Preparo usa nível real da classe");
const golpePenetrante = deriveAfty({ ...multi, combate: { ativo: true, golpePenetrante: true } });
confere(golpePenetrante.dano.entradas.find((a) => a.id === "basico")?.ignoraRD, 2, "Penetrante usa N / 2");
const golpeDeUmPe = { combate: { golpeAtroz: true }, golpeEspecial: {} };
confere(custoDoGolpeDaSessao(golpeDeUmPe, { golpeEspecial: { autossuficiente: true, minimoProprio: 1 } }).aPagar, 1);
confere(custoDoGolpeDaSessao(golpeDeUmPe, { golpeEspecial: { autossuficiente: true } }).aPagar, 0);
confere(deriveAfty(ecl(9, [id("c028")])).habilidades.efetivas.includes(id("c028")), false, "Armadilha exige a regra adquirida");
confere(deriveAfty(ecl(9, [id("c006"), id("c028")])).habilidades.efetivas.includes(id("c028")), true);
confere(deriveAfty(ecl(4, [id("c063")])).habilidades.efetivas.includes(id("c063")), false);
confere(deriveAfty(ecl(5, [id("c063")])).habilidades.efetivas.includes(id("c063")), true);
const maoNaBoca = id("c059");
const ataqueFurtivo = id("c018");
const fichaMaoNaBoca = ecl(5, [ataqueFurtivo, maoNaBoca]);
const maoNaBocaDerivada = deriveAfty(fichaMaoNaBoca).habilidades;
const acessoMaoNaBoca = avaliarAcessoHabilidade(getHabilidade(maoNaBoca), {
  ficha: fichaMaoNaBoca, escolhidas: maoNaBocaDerivada.canonicas, niveisPorEspec: maoNaBocaDerivada.niveisPorEspec,
  treinosCombatente: maoNaBocaDerivada.combatenteEcl.treinos,
});
confere(acessoMaoNaBoca.extras.find((r) => r.label === "Proficiência em Ataques Desarmados"),
  { ok: true, verificavel: true, label: "Proficiência em Ataques Desarmados" });
confere(acessoMaoNaBoca.ok, true, "Mão na Boca disponível no nível 5 com Ataque Furtivo e treino desarmado");
confere(maoNaBocaDerivada.inacessiveis.includes(maoNaBoca), false);
confere(deriveAfty(ecl(5, [maoNaBoca])).habilidades.efetivas.includes(maoNaBoca), false,
  "Mão na Boca continua exigindo Ataque Furtivo");
confere(deriveAfty(ecl(9, [id("c115"), id("c021")])).habilidades.efetivas.includes(id("c115")), false, "Mais um exclui o antecedente nominal");
confere(deriveAfty(ecl(9, [id("c115"), id("c021"), id("c022")])).habilidades.efetivas.includes(id("c115")), true);
confere(deriveAfty(ecl(1, [id("c043")])).habilidades.efetivas.includes(id("c043")), false);
confere(deriveAfty(ecl(2, [id("c043")])).habilidades.efetivas.includes(id("c043")), true,
  "Arma Amaldiçoada dá entrada à distinção sem seletor");
const guerreiro = ecl(5, [id("c088")]);
guerreiro.pericias = { feiticaria: "treinado" };
guerreiro.especializacaoConfig = { distincaoCombatenteEcl: true };
confere(deriveAfty(guerreiro).habilidades.efetivas.includes(id("c088")), false,
  "O seletor antigo não substitui Arma Amaldiçoada");
guerreiro.habilidades.push(id("c043"));
confere(deriveAfty(guerreiro).habilidades.efetivas.includes(id("c088")), true);
const alma = resolveHabilidades(ecl(21, [id("c193")]), [{ id: "suporte", nivel: 21 }], 0, 5, 0, 0,
  { nd: 21, almaLivreEspecializacao: "combatente", sistema: "player" });
confere(alma.almaLivre, null);
confere(alma.efetivas.includes(id("c193")), false);

// Fichas com poderes que a revisão tirou: a vaga volta e o criador avisa.
const comRemovidos = ecl(21, [id("c010"), id("c132"), id("aprimorar_17_acerto")]);
comRemovidos.escolhasHabilidade = { [id("aprimorar_17_acerto")]: [id("c129")] };
const semRemovidos = migrarCombatenteEcl(comRemovidos);
confere(semRemovidos.habilidades, [id("c010")]);
confere(semRemovidos.especializacaoConfig.combatentePoderesAnteriores, [id("c132"), id("aprimorar_17_acerto")]);
confere(semRemovidos.escolhasHabilidade, {});
confere(nomeCombatenteRemovido(id("aprimorar_21_defesa")), "Maestria Marcial (Defesa)");
confere(nomeCombatenteRemovido(id("c132")), "Postura do Dragão");
confere(nomeCombatenteRemovido(id("c010")), null);

const velha = ecl(13, ["cmb_extensao_do_corpo", "cmb_assumir_postura", "cmb_implemento_marcial"]);
velha.escolhasHabilidade = { cmb_assumir_postura: ["cmb_postura_do_sol"] };
const migrada = migrarCombatenteEcl(velha);
confere(migrada.habilidades, [id("c010"), id("c129")]);
confere(migrarCombatenteEcl(migrada) === migrada, true);
confere(migrarCombatenteEcl(ficha(13))?.habilidades, []);
const outra = deriveAfty(ficha(13, [id("c010"), "cmb_extensao_do_corpo"]));
confere(outra.habilidades.efetivas.includes(id("c010")), false);
confere(outra.habilidades.efetivas.includes("cmb_extensao_do_corpo"), true);

// Revisão de 09/12/2026: Sol é N13, pede Armamento Pesado ou En Garde e dá +3 fixo de Acerto.
const golpe = (d) => d.dano.entradas.find((a) => a.id === "basico");
confere(deriveAfty(ecl(13, [id("c039"), id("c129")])).habilidades.efetivas.includes(id("c129")), false,
  "Sol exige Armamento Pesado ou En Garde");
const sol = ecl(13, [id("c039"), id("c086"), id("c129")]);
const semPostura = deriveAfty(sol);
const naPostura = deriveAfty(sol, { combatenteEcl: { posturas: [id("c129")] } });
confere(naPostura.defesa - semPostura.defesa, -4);
confere(golpe(naPostura).acerto - golpe(semPostura).acerto, 3);
confere(golpe(deriveAfty(ecl(17, [id("c039"), id("c086"), id("c129")]), { combatenteEcl: { posturas: [id("c129")] } })).acerto
  - golpe(deriveAfty(ecl(17, [id("c039"), id("c086"), id("c129")]))).acerto, 4, "Sol sobe +1 a cada quatro níveis após o 13º");
confere(golpe(semPostura).bonusDueloEcl, 1, "Duelo fornece T só contra o próprio alvo");
confere(proximasPosturas({}, semPostura, id("c129")), [id("c129")]);

// Entradas em PP da tabela A12.2 e o desconto de Estilo Único.
confere(["c042", "c085", "c131", "c086", "c115", "c129", "c133", "c039", "c171", "c040", "c128", "c084", "n204", "c087", "c130", "c041", "c172"]
  .map((ref) => HABILIDADES_COMBATENTE_ECL.find((h) => h.id === id(ref))).map((h) => [h.postura, h.entrada]),
  [[true, 5], [true, 4], [true, 7], [true, 5], [true, 5], [true, 6], [true, 7], [true, 5], [true, 8], [true, 3],
    [true, 8], [true, 5], [true, 5], [true, 6], [true, 4], [true, 3], [true, 9]]);
confere(HABILIDADES_COMBATENTE_ECL.filter((h) => h.postura).length, 17, "17 posturas: 10 de nível 5 e 7 de nível 13");
confere(HABILIDADES_COMBATENTE_ECL.filter((h) => h.postura && h.nivel === 5).length, 10);
const estilo = ecl(9, [id("c039"), id("c040"), ESTILO_UNICO_ID]);
estilo.escolhasHabilidade = { [ESTILO_UNICO_ID]: [id("c039")] };
const dEstilo = deriveAfty(estilo);
confere(dEstilo.habilidades.efetivas.includes(ESTILO_UNICO_ID), true);
confere([entradaDaPostura(dEstilo, id("c039")), entradaDaPostura(dEstilo, id("c040"))], [3, 3], "Estilo Único: só a escolhida, 5 para 3");
confere(entradaDaPostura(deriveAfty({ ...estilo, escolhasHabilidade: { [ESTILO_UNICO_ID]: [id("c040")] } }), id("c040")), 1);

// Muralha, Terra, En Garde, Lua e Céu com os valores da revisão.
const muralha = ecl(13, [id("c042"), id("c085"), id("c131")]);
const dMuralha = deriveAfty(muralha);
const muralhaAtiva = deriveAfty(muralha, { combatenteEcl: { posturas: [id("c042")] } });
confere(muralhaAtiva.defesa - dMuralha.defesa, 2, "Muralha dá +2 de Defesa fixo");
confere(dMuralha.habilidades.efetivas.includes(id("c131")), true, "Terra no 13º com Muralha e Torre");
confere(deriveAfty(ecl(9, [id("c042"), id("c085"), id("c131")])).habilidades.efetivas.includes(id("c131")), false, "Terra é de nível 13");
const enGarde = ecl(9, [id("c021"), id("c022"), id("c115")]);
confere(deriveAfty(enGarde, { combatenteEcl: { posturas: [id("c115")] } }).defesa - deriveAfty(enGarde).defesa, 3,
  "En Garde no 9º: +2 e mais 1");
const lua = ecl(5, [id("c039"), id("c130")]);
confere(deriveAfty(lua, { combatenteEcl: { posturas: [id("c130")] } }).defesa - deriveAfty(lua).defesa, 2);
confere(golpe(deriveAfty(lua, { combatenteEcl: { posturas: [id("c130")] } })).acerto - golpe(deriveAfty(lua)).acerto, -2,
  "Lua tira 2 de Acerto no 5º, sem perder o atributo no dano");
confere(golpe(deriveAfty(lua, { combatenteEcl: { posturas: [id("c130")] } })).dano, golpe(deriveAfty(lua)).dano);

// Perícias com progressão: Escalada, Sombra e Presença Suprimida somam.
const furtivo = ecl(9, [id("c047"), id("c061"), id("c015")]);
furtivo.pericias = { furtividade: "treinado" };
const furtividade = (d) => d.testes.pericias.find((p) => p.id === "furtividade").bonus;
const atletismoDe = (d) => d.testes.pericias.find((p) => p.id === "atletismo").bonus;
const dFurtivo = deriveAfty(furtivo);
confere(furtividade(dFurtivo) - furtividade(deriveAfty({ ...furtivo, habilidades: [] })), 5, "Presença +2 e Sombra +3 no 9º");
confere(atletismoDe(dFurtivo) - atletismoDe(deriveAfty({ ...furtivo, habilidades: [] })), 3, "Escalada +2 e mais 1 no 6º");
confere(passarTurnoCombatente({ combatenteEcl: { posturas: [id("c039"), id("c129")] } }).posturas, [id("c129")]);
const critico = golpe(deriveAfty(ecl(9, [id("c019"), id("c020"), id("c114")])));
confere(critico.margemCritico, 18, "Aperfeiçoado substitui Melhorado");
confere(critico.gruposDano.find((g) => g.nome === "Crítico Potente")?.multiplica, false);

const faixas = faixasCombatente(26, 8, 6);
confere(faixas, { T: 3, B: 4, E: 2, M: 2, A: 2 });
confere(faixasCombatente(8, 8, 6), { T: 0, B: 0, E: 0, M: 0, A: 0 });
confere(faixasCombatente(26, 12, 10), { T: 5, B: 6, E: 2, M: 2, A: 2 });
const parcelas = [
  { origem: "duelo", faixaCombatente: "T", valor: 3 },
  { origem: "duelo", faixaCombatente: "T", valor: 3 },
  { origem: "sincronia", faixaCombatente: "B", valor: 4 },
];
confere(bonusAprimoramentosCombatente(parcelas, faixas, [
  { fonte: "duelo", faixa: "E" }, { fonte: "sincronia", faixa: "M" }, { fonte: "inativa", faixa: "A" },
]), 4, "Cada melhoria conta uma vez se a sua fonte estiver ativa");

const defesaMulticlasse = ecl(22, [id("c092"), "ecl_lut_corpo_calejado"]);
defesaMulticlasse.especializacoes = [{ id: "combatente", nivel: 9 }, { id: "lutador", nivel: 13 }];
defesaMulticlasse.attributes.inteligencia = 18;
const semBonus = deriveAfty({ ...defesaMulticlasse, habilidades: [] });
const comBonus = deriveAfty(defesaMulticlasse, { combatenteEcl: { descendente: true } });
confere(comBonus.defesa - semBonus.defesa, 5, "Duas fontes T somam entre si e à Defesa de Lutador");
// Os N17 novos exigem só o poder que desenvolvem.
confere(deriveAfty(ecl(17, [id("c193"), id("n206")])).habilidades.efetivas.includes(id("n206")), true, "Recuo Impune");
confere(deriveAfty(ecl(17, [id("n206")])).habilidades.efetivas.includes(id("n206")), false);
confere(deriveAfty(ecl(17, [id("c197"), id("n207")])).habilidades.efetivas.includes(id("n207")), true, "Desvio de Lâmina");
confere(deriveAfty(ecl(17, [id("c036"), id("n202"), id("n203")])).habilidades.efetivas.includes(id("n203")), true,
  "Investida em Cadeia sobre Corrida em Zigue-Zague");
confere(deriveAfty(ecl(5, [id("c036"), id("n201")])).habilidades.efetivas.includes(id("n201")), true, "Avanço Contínuo");

const comPericia = ecl(17, ["teste-p2:pericia_combatente"]);
comPericia.addons = [{
  id: "teste-p2", nome: "Teste P2", versao: "1.0.0",
  acrescenta: { habilidades: [{
    id: "pericia_combatente", nome: "Perícia do Combatente", especializacaoId: "combatente",
    tipo: "nivel", nivel: 2, descricao: "Fonte de teste.", requisitos: [],
    efeitos: [{ canal: "bonusPericia", alvo: "atletismo", expr: "14" }],
  }] },
}];
aplicarAddons(comPericia.addons);
const atletismo = (d) => d.testes.pericias.find((p) => p.id === "atletismo");
confere(atletismo(deriveAfty(comPericia)).bonus - atletismo(deriveAfty({ ...comPericia, habilidades: [] })).bonus, 14,
  "Perícia de Combatente conserva a parcela inteira acima de +13");
limparAddons();

console.log(`TODOS OS ${total} ASSERTS PASSARAM`);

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
const { entradaDaPostura, proximasPosturas, passarTurnoCombatente, registraAtaqueCombatente, confirmaAcertosCombatente,
  custoDurao, danoDuelo, maximoDuelo } = await import("../src/systems/eclesiastes/combatente/combate.js");
const { custoDoGolpeDaSessao, alteraPreparo, encerraTurnoFicha, iniciaTurnoFicha, preparoTempDe, proximaRodada, sessaoEmBranco } =
  await import("../src/systems/afty/ficha/ficha-sessao.js");
const { aplicaDanoRecebido } = await import("../src/systems/afty/ficha/ficha-dano-recebido.js");
const { executaAtaqueEcl, realizaAtaqueDaLinhaEcl, danoPendenteEcl, pedidoDanoDaLinhaEcl, resolveDanoDaLinhaEcl } =
  await import("../src/systems/eclesiastes/ataques.js");
const { ID_TALENTO_ATAQUE_EXTRA_ECL, ID_TALENTO_SURTO_ECL } = await import("../src/systems/eclesiastes/pacotes-nativos.js");
const { situacaoSurtoEcl, ativaSurtoEcl, intensidadesConcentracaoEcl, preparaFioDoVazioEcl } = await import("../src/systems/eclesiastes/concentracao.js");
const { vinculoFioDoVazioEcl } = await import("../src/systems/eclesiastes/feiticos/fio-do-vazio.js");
const { descansar } = await import("../src/systems/afty/ficha/ficha-sessao.js");
const { rolarDano, rolarTeste } = await import("../src/systems/afty/ficha/ficha-rolagem.js");
const { formulaModoDano } = await import("../src/systems/afty/afty-dano.js");
const { ajusteAcertoGolpePessoal, alcanceExtraGolpePessoal, custoGolpePessoal, desferirGolpePessoal, salvaGolpePessoal,
  conjuraGolpePessoal, confirmaGolpePessoal, pedidoAcertoGolpePessoal } =
  await import("../src/systems/eclesiastes/combatente/golpe-pessoal.js");
const { calcularArmadilha, custoInstalacaoArmadilha, danificaArmadilha, instalaArmadilha, registraAtivacaoArmadilha, registraFugaArmadilha } =
  await import("../src/systems/eclesiastes/combatente/armadilhas.js");
const { coordenaRetirada, distribuiDiscursoMotivador, iniciaDiscursoMotivador, recebeDiscursoMotivador,
  registraAcaoEstrategista, registraPlanejamentoMarcial, valorDiscursoMotivador } =
  await import("../src/systems/eclesiastes/combatente/estrategista.js");
const { planejaDisparoPistoleiro, preparaCargaAmaldicoada, registraMiraEcl, situacaoCargaAmaldicoada } =
  await import("../src/systems/eclesiastes/combatente/pistoleiro.js");
const { desafiaSorte, preparaSucessoAtraiSucesso, registraCriticoBucaneiro, registraPercursoEscaramuca } =
  await import("../src/systems/eclesiastes/combatente/bucaneiro.js");
const { gruposConcentradosEcl, preparaConcentracaoEcl } = await import("../src/systems/eclesiastes/concentracao.js");
const { registraAtaqueDevastacao, situacaoDevastacao } = await import("../src/systems/eclesiastes/combatente/combate.js");
const { bonusTrocaArsenal, preparaArremessosPotentes, rdArremessosPotentes, registraAtaqueArsenal, registraTrocaArsenal } =
  await import("../src/systems/eclesiastes/combatente/arsenal.js");
const { ajustesPercursoCombatente, pistasExplorador, registraPistaExplorador } = await import("../src/systems/eclesiastes/combatente/explorador.js");
const { resolveAtaque } = await import("../src/systems/afty/ficha/ficha-ataque.js");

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
const bases = HABILIDADES_COMBATENTE_ECL.filter((h) => h.tipo === "base");
confere(regular.length, 248, "Escolhas reconciliadas com a V16 e decisões de 01/01");
confere(new Set(HABILIDADES_COMBATENTE_ECL.map((h) => h.id)).size, HABILIDADES_COMBATENTE_ECL.length);
confere(HABILIDADES_COMBATENTE_ECL.filter((h) => h.tipo === "fundamento").map((h) => h.id), [id("c006")]);
confere(regular.every((h) => [2, 5, 9, 13, 17].includes(h.nivel)), true);
confere(bases.map((h) => [h.nome, h.nivel]), [
  ["Duelo", 5], ["Durão", 13], ["Artes do Combate", 1], ["Autossuficiente", 20],
]);
for (const sistema of ["player", "afty"]) {
  const grupoBase = gruposDeHabilidade("combatente", ecl(20, [], sistema)).find((g) => g.id === "base");
  confere(grupoBase.habilidades.map((h) => [h.nome, h.nivel]), [
    ["Artes do Combate", 1], ["Duelo", 5], ["Durão", 13], ["Autossuficiente", 20],
  ]);
}
confere(regular.some((h) => /Alma Livre/.test(h.descricao)), false);
confere(regular.flatMap((h) => h.requisitos.filter((r) => r.tipo === "nota").map((r) => r.texto)), [],
  "Os requisitos de aquisição do catálogo são verificáveis");
confere(HABILIDADES_COMBATENTE_ECL.some((h) => h.aprimoramento), false, "Sem Especialização Avançada, Maestria e Domínio");
confere(HABILIDADES_COMBATENTE_ECL.some((h) => h.id === id("c132")), false, "Postura do Dragão removida");
confere(gruposDeHabilidade("combatente", ficha(26)).flatMap((g) => g.habilidades).some((h) => h.id.startsWith("ecl_cmb_")), false);

for (const sistema of ["player", "afty"]) {
  for (let nivel = 1; nivel <= 5; nivel++) {
    const d = deriveAfty(ecl(nivel, [], sistema));
    confere(d.habilidades.concedidas.filter((p) => p.startsWith("ecl_cmb_")), bases.filter((h) => h.nivel <= nivel).map((h) => h.id));
    confere(d.golpeEspecial.disponivel, false);
    confere(d.habilidades.efetivas.includes("cmb_artes_do_combate"), false);
  }
}
const combatente5 = deriveAfty(ecl(5));
confere(combatente5.pontosPreparo, 5 + combatente5.contextoDsl.bt);
const multi = ecl(12);
multi.especializacoes = [{ id: "combatente", nivel: 4 }, { id: "lutador", nivel: 8 }];
const comMulti = deriveAfty(multi);
confere(comMulti.pontosPreparo, 4 + comMulti.contextoDsl.bt, "Preparo usa nível real da classe");
const golpeDeUmPe = { combate: { golpeAtroz: true }, golpeEspecial: {} };
confere(custoDoGolpeDaSessao(golpeDeUmPe, { golpeEspecial: { autossuficiente: true, minimoProprio: 1 } }).aPagar, 1);
confere(custoDoGolpeDaSessao(golpeDeUmPe, { golpeEspecial: { autossuficiente: true } }).aPagar, 0);
confere(deriveAfty(ecl(9, [id("c028")])).habilidades.efetivas.includes(id("c006")), true, "O primeiro modelo concede Armadilhas");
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
const cadeiaGuerreiro = ["c043", "c088", "c135", "c173", "c192"].map(id);
for (const sistema of ["player", "afty"]) {
  const cadeia = ecl(17, cadeiaGuerreiro, sistema);
  confere(deriveAfty(cadeia).habilidades.inacessiveis.filter((p) => cadeiaGuerreiro.includes(p)), cadeiaGuerreiro.slice(1),
    "Perder treino em Feitiçaria invalida os poderes dependentes do Estilo");
  confere(deriveAfty({ ...cadeia, pericias: { feiticaria: "treinado" } })
    .habilidades.inacessiveis.filter((p) => cadeiaGuerreiro.includes(p)), []);
}

const arts13 = ecl(13, [id("c016"), id("fluxo_perfeito")]);
const arts = deriveAfty(arts13);
const emCombate = { ...sessaoEmBranco(arts), rodada: 1, preparoAtual: 3 };
const fim = (s) => encerraTurnoFicha(s, arts);
const inicio = (s) => iniciaTurnoFicha(s, arts);
const ataque = (s) => registraAtaqueCombatente(s, arts);
confere(preparoTempDe(inicio(fim(emCombate))), 0);
confere(preparoTempDe(inicio(fim(ataque(emCombate)))), 2);
const fluxo5 = inicio(fim(confirmaAcertosCombatente(ataque(ataque(emCombate)))));
confere(preparoTempDe(fluxo5), 5);
confere(preparoTempDe(inicio(fim(confirmaAcertosCombatente(ataque(fluxo5))))), 5, "Fluxo renova para o próximo turno");
confere(preparoTempDe(fim(fluxo5)), 0);
const pagouPP = alteraPreparo(fluxo5, -4, arts.pontosPreparo);
confere([preparoTempDe(pagouPP), pagouPP.preparoAtual], [1, 3]);
confere([maximoDuelo(5), maximoDuelo(9), danoDuelo(2), danoDuelo(4)], [2, 3, 15, 19]);

const resistente = { ...arts, defesasDano: { porTipo: { im: { rd: 20, estados: ["resistente"] } } } };
const ferido = { ...emCombate, hpAtual: 100, peAtual: 10 };
const pedidoDurao = { total: 100, tipo: "im", durao: true };
const comDurao = aplicaDanoRecebido(ferido, resistente, pedidoDurao, { opId: "durao" });
confere(comDurao.calculo.passos.map((p) => [p.id, p.para]), [["durao", 50], ["reducao", 30], ["resistencia", 15]]);
confere([comDurao.sessao.hpAtual, comDurao.sessao.peAtual], [85, 4]);
confere(aplicaDanoRecebido(comDurao.sessao, resistente, pedidoDurao, { opId: "durao" }).repetida, true);

const lutadorComTalento = prepararFichaEclesiastes(ficha(5));
lutadorComTalento.especializacoes = [{ id: "lutador", nivel: 5 }];
lutadorComTalento.talentos = [ID_TALENTO_ATAQUE_EXTRA_ECL];
const lutadorAtaques = deriveAfty(lutadorComTalento);
const ataqueBasico = lutadorAtaques.dano.entradas.find((linha) => linha.id === "basico");
const antesDeAtacar = { ...sessaoEmBranco(lutadorAtaques), rodada: 1, peAtual: 9 };
confere(executaAtaqueEcl(antesDeAtacar, lutadorAtaques, ataqueBasico, "extra"), antesDeAtacar);
const atacou = executaAtaqueEcl(antesDeAtacar, lutadorAtaques, ataqueBasico);
const pagouExtra = executaAtaqueEcl(atacou, lutadorAtaques, ataqueBasico, "extra");
confere(pagouExtra.peAtual, 6);
confere(executaAtaqueEcl(pagouExtra, lutadorAtaques, ataqueBasico, "extra"), pagouExtra);
confere(executaAtaqueEcl(pagouExtra, lutadorAtaques, ataqueBasico, "relampago").peAtual, 3);

const magia = { id: "magia", custoPE: 4 };
const artesComMagia = { ...arts, feiticos: { lista: [magia], ecl: [{
  f: { id: magia.id, nd: 2, tipo: "comum", acao: "comum", alcance: { modo: "toque" } },
  calc: { valido: true },
}] } };
const armaPessoal = arts.dano.entradas.find((linha) => linha.id === "basico");
const configPessoal = { armaId: armaPessoal.id, propriedades: { conjurador: true, atroz: true, sacrificio: true },
  elementos: {}, feiticoId: magia.id };
const fundoPessoal = { ...fluxo5, peAtual: 10, hpAtual: 100, preparoAtual: 8 };
const montado = salvaGolpePessoal(fundoPessoal, artesComMagia, configPessoal);
confere(salvaGolpePessoal(montado, artesComMagia, configPessoal), montado, "Reconstrução exige nível novo ou interlúdio");
confere(custoGolpePessoal(configPessoal, armaPessoal), 10);
for (const [quantidade, acerto, custo] of [[0, 0, 10], [1, -4, 8], [3, -12, 4], [4, -12, 4]]) {
  const desfocado = { ...configPessoal, propriedades: { ...configPessoal.propriedades, desfocado: quantidade } };
  confere([ajusteAcertoGolpePessoal(desfocado), custoGolpePessoal(desfocado, armaPessoal)], [acerto, custo]);
}
confere(custoGolpePessoal({ propriedades: { desfocado: 3 } }, armaPessoal), 1);
for (const sistema of ["player", "afty"]) {
  const fichaArmada = ecl(13, [], sistema);
  fichaArmada.equipamentos.itens = ["lanca", "dardo", "arco_curto"].map((id) => ({
    uid: id, tipo: "arma", refId: `arm_${id}`, equipado: true, qtd: 1,
  }));
  const armas = deriveAfty(fichaArmada).dano.entradas;
  for (const [id, custo, metros] of [["lanca", 1, 1.5], ["dardo", 3, 9], ["arco_curto", 3, 9]]) {
    const linha = armas.find((a) => a.chaveArma === id);
    confere([custoGolpePessoal({ propriedades: { longo: 1 } }, linha), alcanceExtraGolpePessoal(linha)], [custo, metros]);
  }
}
const executado = desferirGolpePessoal(montado, artesComMagia, armaPessoal);
confere([preparoTempDe(executado), executado.preparoAtual, executado.hpAtual, executado.peAtual], [0, 3, 90, 10]);
confere(desferirGolpePessoal(executado, artesComMagia, armaPessoal), executado, "Um Golpe Pessoal por rodada");
const outraArma = { ...armaPessoal, id: "outra-arma" };
const dueloDaLinha = { id: "duelo-teste", alvo: "Alvo", pe: 3 };
const montadoComDuelo = { ...montado, combatenteEcl: { ...montado.combatenteEcl, duelo: dueloDaLinha } };
const selecaoDaLinha = { duelo: dueloDaLinha, golpe: montado.combatenteEcl.golpePessoal };
confere(realizaAtaqueDaLinhaEcl(montadoComDuelo, artesComMagia, outraArma, selecaoDaLinha), montadoComDuelo,
  "Golpe Pessoal de outra arma não consome ação nem PP");
const golpeDaLinha = realizaAtaqueDaLinhaEcl(montadoComDuelo, artesComMagia, armaPessoal, selecaoDaLinha);
confere([preparoTempDe(golpeDaLinha), golpeDaLinha.preparoAtual, golpeDaLinha.hpAtual], [0, 3, 90]);
confere(golpeDaLinha.combatenteEcl.acaoAtacar.desarmado, true);
confere(danoPendenteEcl(golpeDaLinha, outraArma.id), { duelo: null, golpe: null });
const pendenteDaLinha = danoPendenteEcl(golpeDaLinha, armaPessoal.id);
const danoDaLinha = pedidoDanoDaLinhaEcl(armaPessoal, "normal", pendenteDaLinha);
confere(danoDaLinha.grupos.slice(-2).map(({ nome, dados, faces, fixo }) => [nome, dados, faces, fixo ?? 0]),
  [["Duelo", 0, 0, 17], ["Atroz", 1, 12, 0]], "Duelo e Golpe Pessoal entram na mesma rolagem de Dano");
const persistido = JSON.parse(JSON.stringify(golpeDaLinha));
const pendentePersistido = danoPendenteEcl(persistido, armaPessoal.id);
const resolveu = resolveDanoDaLinhaEcl(persistido, artesComMagia, armaPessoal.id, pendentePersistido);
confere([resolveu.preparoAtual, resolveu.combatenteEcl.golpeEmCurso.danoRolado], [4, true], "O dano confirma o acerto uma vez, inclusive após recarregar");
confere(resolveDanoDaLinhaEcl(resolveu, artesComMagia, armaPessoal.id, pendentePersistido), resolveu);
const errou = resolveDanoDaLinhaEcl(golpeDaLinha, artesComMagia, armaPessoal.id, pendenteDaLinha, { acertou: false });
confere([errou.preparoAtual, errou.combatenteEcl.golpeEmCurso.acertou], [3, false]);
confere(danoPendenteEcl(encerraTurnoFicha(golpeDaLinha, artesComMagia), armaPessoal.id), { duelo: null, golpe: null });
const outroAlvo = realizaAtaqueDaLinhaEcl(montadoComDuelo, artesComMagia, outraArma);
confere(preparoTempDe(outroAlvo), 4, "Outro alvo custa 1 PP mesmo antes de confirmar acerto");
confere(danoPendenteEcl(outroAlvo, outraArma.id), { duelo: null, golpe: null });
const lento = { armaId: armaPessoal.id, propriedades: { lento: true, atroz: true, desfocado: 1 }, elementos: {} };
const fundoLento = salvaGolpePessoal(fundoPessoal, artesComMagia, lento);
const golpeLento = realizaAtaqueDaLinhaEcl(fundoLento, artesComMagia, armaPessoal, { golpe: fundoLento.combatenteEcl.golpePessoal });
confere(golpeLento.combatenteEcl.acaoAtacar.desarmado, true, "Lento paga a ação completa em um único clique");
confere(pedidoAcertoGolpePessoal(armaPessoal, lento).bonus, armaPessoal.acerto - 4);
confere(conjuraGolpePessoal(executado, artesComMagia, magia.id), executado, "Conjurador depende de acerto");
const acertouGolpe = confirmaGolpePessoal(executado, true);
const conjurou = conjuraGolpePessoal(acertouGolpe, artesComMagia, magia.id);
confere(conjurou.peAtual, 6);
confere(conjuraGolpePessoal(conjurou, artesComMagia, magia.id), conjurou, "O Feitiço só é pago e conjurado uma vez");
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
confere(golpe(naPostura).bonusDueloEcl, undefined, "Duelo da V6 fornece Dano, sem parcela própria de Acerto");
const durao = (hpAtual, poderes) => custoDurao({ hpAtual }, { hp: 100, habilidades: { efetivas: poderes, inacessiveis: [] } });
confere([durao(1000, [id("c151")]), durao(1, [id("c151")]), durao(1, [])], [6, 4, 6], "Determinação tira 2 PE de Durão");
confere(proximasPosturas({}, semPostura, id("c129")), [id("c129")]);
const mestrePosturas = { habilidades: { efetivas: ["c191", "c085", "c039", "c040"].map(id), inacessiveis: [] } };
const duasPosturas = { posturas: [id("c085"), id("c040")] };
confere(proximasPosturas(duasPosturas, mestrePosturas, id("c039")), null, "Terceira postura pede escolha explícita");
confere(proximasPosturas(duasPosturas, mestrePosturas, id("c039"), id("c040")), null, "Torre e Aríete são incompatíveis");
confere(proximasPosturas(duasPosturas, mestrePosturas, id("c039"), id("c085")), [id("c040"), id("c039")]);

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
confere(deriveAfty(enGarde, { combatenteEcl: { posturas: [id("c115")] } }).defesa - deriveAfty(enGarde).defesa,
  Math.floor(deriveAfty(enGarde).maestria / 2), "En Garde usa metade do BT desde a aquisição");
const lua = ecl(5, [id("c039"), id("c130")]);
confere(deriveAfty(lua, { combatenteEcl: { posturas: [id("c130")] } }).defesa - deriveAfty(lua).defesa, 2);
confere(golpe(deriveAfty(lua, { combatenteEcl: { posturas: [id("c130")] } })).acerto - golpe(deriveAfty(lua)).acerto, -2,
  "Lua tira 2 de Acerto no 5º, sem perder o atributo no dano");
confere(golpe(deriveAfty(lua, { combatenteEcl: { posturas: [id("c130")] } })).dano, golpe(deriveAfty(lua)).dano);

// Sombra e Presença Suprimida somam. Escalada Tática usa metade do BT.
const furtivo = ecl(9, [id("c047"), id("c061"), id("c015")]);
furtivo.pericias = { furtividade: "treinado" };
const furtividade = (d) => d.testes.pericias.find((p) => p.id === "furtividade").bonus;
const atletismoDe = (d) => d.testes.pericias.find((p) => p.id === "atletismo").bonus;
const dFurtivo = deriveAfty(furtivo);
confere(furtividade(dFurtivo) - furtividade(deriveAfty({ ...furtivo, habilidades: [] })), 4, "Presença +2 e Sombra +2");
confere(atletismoDe(dFurtivo) - atletismoDe(deriveAfty({ ...furtivo, habilidades: [] })), Math.floor(dFurtivo.maestria / 2));
confere(passarTurnoCombatente({ combatenteEcl: { posturas: [id("c039"), id("c129")] } }).posturas, [id("c129")]);
const critico = golpe(deriveAfty(ecl(9, [id("c019"), id("c020"), id("c114")])));
confere(critico.margemCritico, 18, "Aperfeiçoado substitui Melhorado");
confere(critico.gruposDano.find((g) => g.nome === "Crítico Potente")?.multiplica, false);

const faixas = faixasCombatente(26, 8, 6);
confere(faixas, { T: 3, B: 4, E: 2, M: 2, A: 2 });
confere(faixasCombatente(8, 8, 6), { T: 0, B: 4, E: 0, M: 0, A: 0 });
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
confere(comBonus.defesa, deriveAfty(defesaMulticlasse).defesa, "Golpe Descendente antigo não acrescenta Defesa");
confere(comBonus.defesa - semBonus.defesa, 3, "Esquiva Sagaz soma à Defesa de Lutador");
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

const concentrador = ecl(29, [id("c063"), id("c176")], "afty");
concentrador.talentos = [ID_TALENTO_ATAQUE_EXTRA_ECL, ID_TALENTO_SURTO_ECL];
const doisFluxos = deriveAfty(concentrador);
const bala = {
  id: "ciel-lucielus:sniper", nome: "Sniper", tipoDano: "pf", gruposDano: [
    { nome: "Ataque", dados: 2, faces: 12, fixo: 6, momento: "durante", multiplica: true },
    { nome: "Efeito aplicado uma vez", dados: 1, faces: 12, fixo: 4, momento: "apos", multiplica: false },
  ],
};
const inicioDoDisparo = { ...sessaoEmBranco(doisFluxos), peAtual: 100, rodada: 1, combate: { ativo: true } };
const acertouDisparo = { sucesso: true, critico: false };
confere(intensidadesConcentracaoEcl(inicioDoDisparo, doisFluxos, true).map(({ vezes, id }) => [vezes, id]),
  [[1, "concentradoExtra"], [2, "concentradoAmbos"], [3, "concentradoCompleto"]], "O seletor oferece uma escolha por intensidade");
const concentrou = realizaAtaqueDaLinhaEcl(inicioDoDisparo, doisFluxos, bala, { tipo: "concentradoCompleto" }, acertouDisparo);
confere(concentrou.peAtual, 84, "Três parcelas sacrificadas custam 3 + 10 + 3 PE com Aventureiro Ávido");
confere(situacaoSurtoEcl(concentrou, doisFluxos).disponivel, false);
const pendenteConcentrado = danoPendenteEcl(concentrou, bala.id);
confere(pendenteConcentrado.especial.grupos.map(({ dados, fixo }) => [dados, fixo]), [[6, 18]], "Repete somente dados-base e fixo recorrente");
confere(pedidoDanoDaLinhaEcl(bala, "normal", pendenteConcentrado).grupos.length, 3, "Preserva o efeito aplicado uma vez");
const jaRolou = resolveDanoDaLinhaEcl(concentrou, doisFluxos, bala.id, pendenteConcentrado);
confere(danoPendenteEcl(jaRolou, bala.id), { duelo: null, golpe: null });
confere(resolveDanoDaLinhaEcl(jaRolou, doisFluxos, bala.id, pendenteConcentrado), jaRolou);
confere(executaAtaqueEcl(jaRolou, doisFluxos, bala, "extra"), jaRolou, "Ataque Extra já sacrificado");
const surtoAvulso = ativaSurtoEcl(inicioDoDisparo, doisFluxos);
confere([surtoAvulso.peAtual, surtoAvulso.especializacaoSessao.acoesComuns], [90, 1]);
confere(situacaoSurtoEcl(descansar(surtoAvulso, doisFluxos, { tipo: "curto" }), doisFluxos).restante, situacaoSurtoEcl(surtoAvulso, doisFluxos).restante);
confere(situacaoSurtoEcl(descansar(surtoAvulso, doisFluxos, { tipo: "longo" }), doisFluxos).restante, Math.floor(doisFluxos.maestria / 2));

const viaArma = vinculoFioDoVazioEcl({ nome: "Fio do Vazio", armaId: bala.id }, { dano: { dado: "1d12", tipo: "pf" } }, {
  efeitos: [{ efeito: "nivelDano", sentido: "bonus", valor: 1 }], dano: { dados: 67, faces: 12, tipo: "pf", fixo: { total: 65 } },
});
const conjuracaoFio = { id: "fio", nome: "Fio do Vazio", custoPE: 37, tecnicaMaxima: { recarga: 2, viaArma } };
const comFio = { ...doisFluxos, feiticos: { lista: [conjuracaoFio] }, dano: { entradas: [bala] } };
confere(realizaAtaqueDaLinhaEcl(inicioDoDisparo, comFio, bala, { tipo: "fioDoVazio" }, acertouDisparo), inicioDoDisparo,
  "É preciso preparar o Feitiço antes de atacar");
const preparadoFio = preparaFioDoVazioEcl(inicioDoDisparo, comFio, conjuracaoFio);
confere([preparadoFio.peAtual, preparadoFio.recargas.fio.restantes], [63, 2]);
confere(situacaoSurtoEcl(preparadoFio, comFio).restante, situacaoSurtoEcl(inicioDoDisparo, comFio).restante - 1);
confere(realizaAtaqueDaLinhaEcl(preparadoFio, comFio, bala, { tipo: "concentradoExtra" }, acertouDisparo), preparadoFio);
confere(preparaFioDoVazioEcl(preparadoFio, comFio, conjuracaoFio), preparadoFio, "Preparar já pago não cobra novamente");
const fio = realizaAtaqueDaLinhaEcl(preparadoFio, comFio, bala, { tipo: "fioDoVazio" }, { sucesso: true, critico: true });
confere([fio.peAtual, fio.combatenteEcl.fioDoVazio], [63, null]);
const pendenteFio = danoPendenteEcl(fio, bala.id);
confere(pendenteFio.especial.critico, true);
confere(pendenteFio.especial.grupos.map(({ dados, faces, fixo, multiplica }) => [dados, faces, fixo, multiplica]),
  [[8, 12, 24, true], [2, 4, 0, true], [134, 12, 0, false], [0, undefined, 130, false]],
  "O Fio acrescenta quatro bases e dobra uma vez os três bônus da Máxima");
const pedidoFio = pedidoDanoDaLinhaEcl(bala, "normal", pendenteFio);
confere(formulaModoDano(pedidoFio.grupos, "normal"), "100d12 + 45d12 + 2d4 + 164", "Cinco bases e o efeito de uso único");
confere(formulaModoDano(pedidoFio.grupos, "critico"), "100d12 + 55d12 + 4d4 + 164", "Crítico multiplica só os dados durante o disparo");
confere(rolarDano(pedidoFio, () => 0).total, 311, "A rolagem inclui todos os dados, inclusive acima de 100 por face");
const fimFio = resolveDanoDaLinhaEcl(fio, comFio, bala.id, pendenteFio);
confere(executaAtaqueEcl(fimFio, comFio, bala), fimFio, "Fio é o único ataque do turno");
const poucoPe = { ...inicioDoDisparo, peAtual: 36 };
confere(preparaFioDoVazioEcl(poucoPe, comFio, conjuracaoFio), poucoPe);
const errouFio = realizaAtaqueDaLinhaEcl(preparadoFio, comFio, bala, { tipo: "fioDoVazio" }, { sucesso: false });
confere([errouFio.peAtual, errouFio.combatenteEcl.ataqueEspecial], [63, null], "Erro consome o Fio preparado e não cria dano");
confere(encerraTurnoFicha(preparadoFio, comFio).combatenteEcl.fioDoVazio, null, "Fio expira no fim do turno");
for (const [natural, bonus, total, critico] of [[19, 76, 105, true], [19, 66, 95, false], [18, 82, 100, true]]) {
  const teste = rolarTeste({ tipoTeste: "ataque", cd: 90, margem: 19, bonus, criticoPorDefesa: true }, () => (natural - 0.5) / 20);
  confere([teste.total, teste.critico], [total, critico]);
}

const analiseAntiga = ecl(2, [id("c017")]);
confere(migrarCombatenteEcl(analiseAntiga).habilidades, [id("c017")]);
confere(deriveAfty(analiseAntiga).habilidades.inacessiveis.includes(id("c017")), true);
const analiseNova = ecl(5, [id("c017")]);
confere(deriveAfty(analiseNova).habilidades.inacessiveis.includes(id("c017")), true);
const analiseTreinada = { ...analiseNova, pericias: { guerra: "treinado" } };
const dAnalise = deriveAfty(analiseTreinada);
const guerra = (d) => d.testes.pericias.find((p) => p.id === "guerra").bonus;
confere(guerra(dAnalise) - guerra(deriveAfty({ ...analiseTreinada, habilidades: [] })), Math.floor(dAnalise.maestria / 2));
confere(getHabilidade(id("c045")).nome, "Desafiar a Sorte");
confere(migrarCombatenteEcl(ecl(2, ["cmb_audacia"])).habilidades, [id("c045")]);
const ambienteInicial = id("ambiente_floresta");
const ambienteAdicional = id("ambiente_gelo");
const fichaExplorador = ecl(9, ["c027", "c073", "c074"].map(id));
fichaExplorador.escolhasHabilidade = { [id("c073")]: [ambienteInicial], [id("c074")]: [ambienteAdicional] };
const emGelo = { combatenteEcl: { ambienteAtual: ambienteAdicional } };
const dExplorador = deriveAfty(fichaExplorador, emGelo);
const dSemAmbiente = deriveAfty(fichaExplorador);
confere(atletismoDe(dExplorador) - atletismoDe(dSemAmbiente), Math.floor(dExplorador.maestria / 2));
confere(atletismoDe(deriveAfty(fichaExplorador, { ...emGelo, combateCombatenteEcl: true })), atletismoDe(dSemAmbiente));
const fichaAmbienteRepetido = { ...fichaExplorador, escolhasHabilidade: { ...fichaExplorador.escolhasHabilidade, [id("c074")]: [ambienteInicial] } };
confere(deriveAfty(fichaAmbienteRepetido).habilidades.escolhas.mapa[id("c074")], []);

const cenarioArmadilha = custoInstalacaoArmadilha(10, { dano: 3, intensidade: 2, integridade: 2, ampliacao: 1 });
confere(cenarioArmadilha, { pe: 29, cd: 41, total: 8, maximo: 15 });
confere(custoInstalacaoArmadilha(9, { dano: 9, integridade: 5 }), null);
const dArmadilha = deriveAfty(ecl(9, ["c028", "c075", "mecanismo_condutor", "instalacao_rapida"].map(id)));
const pedidoArmadilha = { modelo: id("c028"), grau: "2", local: "Entrada", chave: "armadilha-v16", resultado: 40,
  compras: { integridade: 1 }, preparoConfirmado: true };
const previaArmadilha = calcularArmadilha(dArmadilha, pedidoArmadilha);
confere([previaArmadilha.pv, previaArmadilha.cargas], [110, 1]);
const antesArmadilha = { ...sessaoEmBranco(dArmadilha), peAtual: 100 };
confere(instalaArmadilha(antesArmadilha, dArmadilha, { ...pedidoArmadilha, resultado: 1 }), antesArmadilha);
const comArmadilha = instalaArmadilha(antesArmadilha, dArmadilha, pedidoArmadilha);
confere([comArmadilha.peAtual, comArmadilha.combatenteEcl.armadilhas.length], [100 - previaArmadilha.pe, 1]);
confere(instalaArmadilha(comArmadilha, dArmadilha, pedidoArmadilha), comArmadilha);
const ativouArmadilha = registraAtivacaoArmadilha(comArmadilha, pedidoArmadilha.chave, "ativacao-1");
confere(ativouArmadilha.combatenteEcl.armadilhas[0].cargas, 0);
confere(registraAtivacaoArmadilha(ativouArmadilha, pedidoArmadilha.chave, "ativacao-1"), ativouArmadilha);

const dEstrategista = deriveAfty(ecl(5, [id("c049")]));
const antesFinta = { ...sessaoEmBranco(dEstrategista), rodada: 1, peAtual: 10 };
const finta = { id: "c049", evento: "aliado-1-ataque", alvo: "Aliado", confirmado: true };
const depoisFinta = registraAcaoEstrategista(antesFinta, dEstrategista, finta);
confere([depoisFinta.peAtual, depoisFinta.combatenteEcl.acoesEstrategista.length], [7, 1]);
confere(registraAcaoEstrategista(depoisFinta, dEstrategista, finta), depoisFinta);
confere(registraAcaoEstrategista(depoisFinta, dEstrategista, { ...finta, evento: "aliado-2-ataque" }), depoisFinta);
confere([valorDiscursoMotivador(17, 20), valorDiscursoMotivador(30, 32)], [57, 94]);
const discursou = recebeDiscursoMotivador(antesFinta, "A", 57);
const repetiuDiscurso = recebeDiscursoMotivador(discursou, "B", 94);
confere(repetiuDiscurso.pvTempFontes["Discurso Motivador"], 94);
confere(recebeDiscursoMotivador(discursou, "A", 94), discursou);

const fichaPistola = ecl(9, ["c025", "c071", "c096"].map(id));
fichaPistola.equipamentos.itens = [{ uid: "pistola-v16", tipo: "arma", refId: "arm_pistola", equipado: true, qtd: 1 }];
const dPistola = { ...deriveAfty(fichaPistola), maestria: 9 };
const pistola = dPistola.dano.entradas.find((a) => a.grupo === "tiro");
confere(pistola.treinada, true);
let sessaoPistola = { ...sessaoEmBranco(dPistola), rodada: 1, peAtual: 32 };
for (let rodada = 1; rodada <= 4; rodada++) {
  if (rodada > 1) sessaoPistola = proximaRodada(sessaoPistola, dPistola).sessao;
  sessaoPistola = preparaCargaAmaldicoada(sessaoPistola, dPistola, pistola);
}
confere([sessaoPistola.peAtual, situacaoCargaAmaldicoada(sessaoPistola, dPistola, pistola).cargas], [20, 4]);
confere(preparaCargaAmaldicoada(sessaoPistola, dPistola, pistola), sessaoPistola);
const erroPistola = realizaAtaqueDaLinhaEcl(sessaoPistola, dPistola, pistola, {}, { sucesso: false, criticoPorDefesa: true });
confere(situacaoCargaAmaldicoada(erroPistola, dPistola, pistola).cargas, 0, "O erro consome todas as cargas da arma");
confere(erroPistola.combatenteEcl.ataqueEspecial ?? null, null);
confere(gruposConcentradosEcl(pistola, 1, 0, true).some((g) => g.nome === "Concentração Potente"), false);
confere(gruposConcentradosEcl(pistola, 2, 0, true).find((g) => g.nome === "Concentração Potente").dados, 2);
const dAbsoluta = { ...dPistola, habilidades: { ...dPistola.habilidades, efetivas: [id("c063"), id("concentracao_absoluta"), "ecl_lut_briga"] } };
confere(preparaConcentracaoEcl(sessaoPistola, dAbsoluta, "concentradoRelampago", true, pistola), null);
confere(preparaConcentracaoEcl(sessaoPistola, dAbsoluta, "concentradoRelampago", true, { id: "basico" }).custo, 3);

const dDevastacao = { maestria: 8, habilidades: { efetivas: [id("c133")], inacessiveis: [] } };
let devastando = { combatenteEcl: { posturas: [id("c133")] } };
for (let ataque = 0; ataque < 9; ataque++) {
  devastando = registraAtaqueDevastacao(devastando, situacaoDevastacao(devastando, dDevastacao, "A"), true);
}
const maxDevastacao = situacaoDevastacao(devastando, dDevastacao, "A");
confere([maxDevastacao.acumulos, maxDevastacao.ignoraRD], [8, 16]);
confere(registraAtaqueDevastacao(devastando, maxDevastacao, false).combatenteEcl.devastacao, devastando.combatenteEcl.devastacao);
confere(registraAtaqueDevastacao(devastando, situacaoDevastacao(devastando, dDevastacao, "B"), false).combatenteEcl.devastacao,
  { alvo: "b", acumulos: 0 });
const armasArsenal = ["arco", "lança", "dardo", "pistola"].map((id) => ({ id, fonte: "arma" }));
const dArsenal = { maestria: 8, pontosPreparo: 26, dano: { entradas: armasArsenal },
  habilidades: { efetivas: [id("c052")], inacessiveis: [], combatenteEcl: { nivel: 18 } } };
const antesArsenal = { rodada: 1, preparoAtual: 10 };
const prontoArsenal = preparaArremessosPotentes(antesArsenal, dArsenal, armasArsenal.map((arma) => arma.id), true);
confere([prontoArsenal.preparoAtual, rdArremessosPotentes(prontoArsenal, dArsenal, armasArsenal[0])], [5, 13]);
confere(preparaArremessosPotentes(prontoArsenal, dArsenal, ["arco"], true), prontoArsenal);
confere(rdArremessosPotentes({ ...prontoArsenal, rodada: 2 }, dArsenal, armasArsenal[0]), 0);

const mirador = { ...dPistola, pontosPreparo: 39, habilidades: { ...dPistola.habilidades, combatenteEcl: { nivel: 30 },
  efetivas: [...dPistola.habilidades.efetivas, ...["c118", "c160", "c161", "disparo_calculado", "disparo_absoluto",
    "disparo_horizonte", "sobrecarga_suprema", "impacto_perfeito", "apoteose_balistica"].map(id)], inacessiveis: [] } };
const antesMira = { ...sessaoEmBranco(mirador), rodada: 1, peAtual: 30, preparoAtual: 20 };
const mirou = registraMiraEcl(antesMira, mirador, pistola, true);
confere(mirou.preparoAtual, 17);
confere(registraMiraEcl(mirou, mirador, pistola, true), mirou);
const disparo = { ruptura: true, absoluto: true, horizonte: true, emperrar: 18 };
const planoDisparo = planejaDisparoPistoleiro(mirou, mirador, pistola, disparo);
confere([planoDisparo.ignoraRD, planoDisparo.extras[0].dados, planoDisparo.pp, planoDisparo.pe, planoDisparo.impacto], [18, 9, 9, 3, 2]);
const facesPistola = pistola.gruposDano.find((g) => g.nome === "Ataque").faces;
confere(planoDisparo.extras[0].faces, facesPistola, "A sobrecarga preserva as faces da arma após os passos");
const carregouMirando = preparaCargaAmaldicoada(mirou, mirador, pistola);
const disparouCarga = realizaAtaqueDaLinhaEcl(carregouMirando, mirador, pistola, { disparo }, { sucesso: true, criticoPorDefesa: true });
confere(danoPendenteEcl(disparouCarga, pistola.id).especial.grupos.find((g) => g.nome === "Carga Amaldiçoada").faces,
  facesPistola, "Carga mantém as faces da arma original em um disparo com passos extras");
confere(planejaDisparoPistoleiro(mirou, mirador, pistola, { ...disparo, emperrar: 20 }), null);
const arma12 = { ...pistola, dado: "d12", gruposDano: [{ nome: "Ataque", dados: 1, dadosBaseArma: 1, faces: 12, fixo: 6 }] };
const impacto = rolarDano({ grupos: [
  { dados: 3, faces: 12, fixoPorMaximo: 2 }, { dados: 1, faces: 10, fixoPorMaximo: 2 },
] }, (() => { const valores = [0.99, 0.3, 0.99, 0.99]; return () => valores.shift(); })());
confere([impacto.danoPorMaximos, impacto.total], [6, 44]);
const acertouMira = realizaAtaqueDaLinhaEcl(mirou, mirador, arma12, { disparo }, { sucesso: true, critico: true, criticoPorDefesa: true });
const pendenteMirado = danoPendenteEcl(acertouMira, arma12.id);
const pedidoMirado = pedidoDanoDaLinhaEcl(arma12, "critico", pendenteMirado);
confere([acertouMira.preparoAtual, acertouMira.peAtual, pendenteMirado.especial.ignoraRD], [8, 27, 18]);
confere(pedidoMirado.grupos.every((g) => g.multiplicadorCritico === 3 && g.fixoPorMaximo === 2), true);
confere(acertouMira.combatenteEcl.mirasPorArma[arma12.id], undefined);
const fichaArco = ecl(9, [id("c023"), id("c070")], { sabedoria: 16 });
fichaArco.pericias = { percepcao: "treinado" };
fichaArco.equipamentos.itens = [{ uid: "arco-v16", tipo: "arma", refId: "arm_arco_curto", equipado: true, qtd: 1 }];
const dArco = deriveAfty(fichaArco);
const arco = dArco.dano.entradas.find((a) => a.nome === "Arco Curto");
const antesMiraArco = { ...sessaoEmBranco(dArco), rodada: 1 };
const miraArco = registraMiraEcl(antesMiraArco, dArco, arco, false, "Braço");
const arcoMirado = planejaDisparoPistoleiro(miraArco, dArco, arco);
confere(arcoMirado.mira?.ferimento, "Braço", "Mira Destrutiva também funciona com arco, sem Pistoleiro");
confere([arcoMirado.arma, arcoMirado.impacto, arcoMirado.extras], [arco, 0, []]);
confere(registraMiraEcl(antesMiraArco, dArco, golpe(dArco), false, "Braço"), antesMiraArco);
const emperrou = rolarTeste({ tipoTeste: "ataque", cd: 1, limiarEmperrar: 19, bonus: 10, criticoPorDefesa: true }, () => 0.9);
confere([emperrou.natural, emperrou.emperrou, emperrou.sucesso], [19, true, true]);

const aventureiro = { ...dPistola, habilidades: { ...dPistola.habilidades, efetivas: [id("c045"), id("c095"), id("c137")], inacessiveis: [] } };
const testeFalho = rolarTeste({ periciaId: "atletismo", rotulo: "Atletismo", cd: 21, bonus: 4 }, () => 0.5);
const antesSorte = { ...sessaoEmBranco(aventureiro), rodada: 1, peAtual: 15, log: [testeFalho] };
const novaSorte = desafiaSorte(antesSorte, aventureiro, testeFalho.id, false, () => 0);
confere([novaSorte.peAtual, novaSorte.log[0].total, novaSorte.log[0].desafiouSorte], [13, 5, true]);
confere(desafiaSorte(novaSorte, aventureiro, testeFalho.id, true), novaSorte);
const sucessoPreparado = preparaSucessoAtraiSucesso(antesSorte, aventureiro);
confere(registraCriticoBucaneiro(sucessoPreparado, aventureiro, { critico: true, sucesso: true }, false), sucessoPreparado);
const sucessoAtivo = registraCriticoBucaneiro(sucessoPreparado, aventureiro, { critico: true, sucesso: true }, true);
confere([sucessoAtivo.peAtual, sucessoAtivo.combatenteEcl.sucessoAtraiSucesso], [9, "ativo"]);
const comPercurso = registraPercursoEscaramuca(antesSorte, aventureiro, 6, "percurso");
confere(registraPercursoEscaramuca(comPercurso, aventureiro, 6, "percurso"), comPercurso);
confere(iniciaTurnoFicha(comPercurso, aventureiro).combatenteEcl.percursoEscaramuca, null);

const fichaPlanejamento = ecl(17, ["c049", "c050", "c051", "c152"].map(id));
fichaPlanejamento.pericias = { guerra: "treinado" };
const dPlanejamento = deriveAfty(fichaPlanejamento);
const planoGeral = registraPlanejamentoMarcial({ ...sessaoEmBranco(dPlanejamento), peAtual: 10 }, dPlanejamento, [id("c019")], true);
const comEmprestimo = deriveAfty(fichaPlanejamento, { combatenteEcl: planoGeral.combatenteEcl });
confere([planoGeral.peAtual, comEmprestimo.habilidades.efetivas.includes(id("c019")),
  comEmprestimo.habilidades.canonicas.includes(id("c019"))], [7, true, false]);
const comDependente = deriveAfty({ ...fichaPlanejamento, habilidades: [...fichaPlanejamento.habilidades, id("c114")] },
  { combatenteEcl: planoGeral.combatenteEcl });
confere(comDependente.habilidades.inacessiveis.includes(id("c114")), true, "Empréstimo não satisfaz pré-requisito");

const armadilhaReforcada = { ...comArmadilha.combatenteEcl.armadilhas[0], sucessosFuga: 2,
  cargas: 2, pvAtual: 20, rd: 10, redundancia: 50, resistenciaContidos: true };
const reservada = { ...comArmadilha, combatenteEcl: { armadilhas: [armadilhaReforcada] } };
const captura = registraAtivacaoArmadilha(reservada, pedidoArmadilha.chave, "captura-a", "Alvo A", true);
const quase = registraFugaArmadilha(captura, { chave: pedidoArmadilha.chave, alvo: "Alvo A", evento: "fuga-a", sucesso: true });
const falhou = registraFugaArmadilha(quase, { chave: pedidoArmadilha.chave, alvo: "Alvo A", evento: "fuga-b", sucesso: false });
confere(falhou.combatenteEcl.armadilhas[0].capturas[0].sucessos, 1);
const fugiu = registraFugaArmadilha(falhou, { chave: pedidoArmadilha.chave, alvo: "Alvo A", evento: "fuga-c", sucesso: true });
confere(fugiu.combatenteEcl.armadilhas[0].capturas, []);
const redundancia = danificaArmadilha(captura, { chave: pedidoArmadilha.chave, evento: "dano-a", dano: 50, fonteContida: true });
confere([redundancia.combatenteEcl.armadilhas[0].pvAtual, redundancia.combatenteEcl.armadilhas[0].cargas], [50, 0]);
confere(danificaArmadilha(redundancia, { chave: pedidoArmadilha.chave, evento: "dano-a", dano: 50 }), redundancia);
const dGrupo = { ...dEstrategista, nd: 17, attrEff: { presenca: 20 }, habilidades: { ...dEstrategista.habilidades,
  efetivas: ["c184", "c198", "c200"].map(id), inacessiveis: [] } };
const antesGrupo = { ...sessaoEmBranco(dGrupo), rodada: 1, peAtual: 10 };
const aliados = Array.from({ length: 5 }, (_, i) => ({ id: "aliado-" + i, sessao: antesGrupo,
  derived: { ...dGrupo, movimento: i < 3 ? 9 : 0 } }));
const padrao = Object.fromEntries(aliados.map((item) => [item.id, 12]));
const retirou = coordenaRetirada(antesGrupo, dGrupo, aliados, { evento: "retirada-1", padrao, grupo: true, confirmado: true });
confere([retirou.sessao.peAtual, Object.keys(retirou.sessoesAlvo).length], [8, 3]);
confere(retirou.sessoesAlvo["aliado-0"].combatenteEcl.retiradaRecebida.metros, 12);
const discurso = iniciaDiscursoMotivador(antesGrupo, dGrupo);
const distribuiu = distribuiDiscursoMotivador(discurso, dGrupo, aliados, "origem", true);
confere(distribuiu.sessoesAlvo["aliado-4"].pvTempFontes["Discurso Motivador"], 57);
confere(distribuiDiscursoMotivador(discurso, dGrupo, [{ ...aliados[0], sessao: distribuiu.sessoesAlvo["aliado-0"] }], "origem", true).aplicado, false);

const dCiclagem = { ...dArsenal, habilidades: { ...dArsenal.habilidades,
  efetivas: [id("c034"), id("c125")], combatenteEcl: { nivel: 18, faixas: { T: 4 } } } };
const primeiraArma = { id: "espada", grupo: "espada", fonte: "arma", dado: "d8" };
const segundaArma = { id: "martelo", grupo: "martelo", fonte: "arma", dado: "d10" };
const atacouAntes = registraAtaqueArsenal(antesArsenal, dCiclagem, primeiraArma, { id: "ataque-1" });
const trocaArsenal = registraTrocaArsenal(atacouAntes, dCiclagem, segundaArma);
confere([bonusTrocaArsenal(trocaArsenal, dCiclagem, segundaArma).acerto,
  bonusTrocaArsenal(trocaArsenal, dCiclagem, segundaArma).grupos[0].faces], [4, 10]);
confere(bonusTrocaArsenal(registraAtaqueArsenal(trocaArsenal, dCiclagem, segundaArma, { id: "ataque-2" }),
  dCiclagem, segundaArma).acerto, 0);

const dPercurso = { ...dExplorador, maestria: 9, habilidades: { ...dExplorador.habilidades,
  efetivas: ["c036", "c108", "passada_incansavel", "c121", "explorador_ruinas"].map(id) } };
confere(ajustesPercursoCombatente(dPercurso), { corrida: { metros: 15, teste: 4, ignoraTerreno: true }, investida: 6 });
let comPistas = {};
for (let i = 1; i <= 4; i++) comPistas = registraPistaExplorador(comPistas, dPercurso, "Domínio A", true, "pista " + i, "pista-" + i);
confere(pistasExplorador(comPistas, "Domínio A", true).length, 3);

const ataqueVttCritico = resolveAtaque({ rolagem: { natural: 19, total: 105, bonusMargem: 10 }, alvo: { defesa: 90 }, margem: 19, criticoPorDefesa: true });
confere([ataqueVttCritico.critico, ataqueVttCritico.total], [true, 105]);
const ataqueVttSemCritico = resolveAtaque({ rolagem: { natural: 19, total: 85 }, alvo: { defesa: 90 }, margem: 19, criticoPorDefesa: true });
confere([ataqueVttSemCritico.acertou, ataqueVttSemCritico.critico, ataqueVttSemCritico.total], [true, false, 95]);

console.log(`TODOS OS ${total} ASSERTS PASSARAM`);

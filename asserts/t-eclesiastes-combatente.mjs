import assert from "node:assert/strict";
import { register } from "node:module";

register(
  'data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}',
  import.meta.url,
);

const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { avaliarAcessoHabilidade, getHabilidade, gruposDeHabilidade, resolveHabilidades } = await import("../src/systems/afty/afty-habilidades.js");
const { prepararFichaEclesiastes } = await import("../src/systems/eclesiastes/regras.js");
const {
  HABILIDADES_COMBATENTE_ECL, migrarCombatenteEcl, idCombatenteEcl: id,
} = await import("../src/systems/eclesiastes/combatente/catalogo.js");
const { bonusAprimoramentosCombatente, faixasCombatente, fonteDeAprimoramentoValida } = await import("../src/systems/eclesiastes/combatente/progressao.js");
const { proximasPosturas, passarTurnoCombatente, dadosAtaqueFurtivo, maximoMarcaDaPresa,
  grupoAtaqueFurtivo, grupoMarcaDaPresa, iniciaCenaCombatente, registraPrimeiroNaIniciativa,
  modoDuasArmasCombatente, registrarAcaoAtacar, registrarAtaqueAdicional } = await import("../src/systems/eclesiastes/combatente/combate.js");
const { bonusAcertoSituacionalCombatente, confirmarAtaqueDeAlvoCombatente, efeitosContraAlvoCombatente,
  registrarAtaqueDeAlvoCombatente } = await import("../src/systems/eclesiastes/combatente/alvos.js");
const { ativacaoDevastacao, devastacaoContra } = await import("../src/systems/afty/ficha/ficha-conteudo-devastacao.js");
const { comOperacao } = await import("../src/systems/afty/ficha/ficha-uso-estado.js");
const { derivarCombatente } = await import("../src/systems/afty/encontros/usar-encontro-afty.js");
const { feiticosDeGuerreiroAmaldicoado, preparaConjuracaoGuerreiro, rolagensConjuracaoGuerreiro,
  marcaRolagemConjuracaoGuerreiro, preparaApararTecnica, resultadoApararTecnica } = await import("../src/systems/eclesiastes/combatente/guerreiro.js");
const { aplicaEfeitoGuerreiroComAlvo, aplicaEfeitoProprioGuerreiro } = await import("../src/systems/eclesiastes/combatente/impacto.js");
const { recursosDoAtaqueCombatente, registraAtaqueHostilContraCombatente } = await import("../src/systems/eclesiastes/combatente/recursos.js");
const { preparaDanoRecebido } = await import("../src/systems/afty/ficha/ficha-dano-recebido.js");
const { parcelasDeReducaoDoAtaque, reacoesAoDano, preparaReacaoAoDano } = await import("../src/systems/afty/ficha/ficha-conteudo-reacoes.js");
const { custoDoGolpeDaSessao, aplicaDano, pvTempTotal, proximaRodada, normalizaSessao } = await import("../src/systems/afty/ficha/ficha-sessao.js");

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
confere(regular.length, 187);
confere(new Set(HABILIDADES_COMBATENTE_ECL.map((h) => h.id)).size, 198);
confere([2, 5, 9, 13, 17].map((n) =>
  HABILIDADES_COMBATENTE_ECL.filter((h) => h.tipo === "nivel" && h.nivel === n).length), [44, 48, 43, 40, 18]);
confere(HABILIDADES_COMBATENTE_ECL.filter((h) => h.almaLivre).length, 20);
confere(bases.map((h) => [h.nome, h.nivel]), [
  ["Artes do Combate", 1], ["Duelo", 2], ["Durão", 3], ["Golpe Especial", 4], ["Ataque Extra", 5],
]);
confere(regular.some((h) => /Alma Livre/.test(h.descricao)), false);
confere(regular.flatMap((h) => h.requisitos.filter((r) => r.tipo === "nota").map((r) => r.texto)),
  ["Treinado em Guerra", "Treinado em Guerra"], "Únicos requisitos manuais do catálogo");
confere(gruposDeHabilidade("combatente", ecl(26)).filter((g) => g.id === "nivel_17").flatMap((g) =>
  g.habilidades.filter((h) => h.aprimoramento).map((h) => [h.nivel, h.nivelMin])),
  Array.from({ length: 6 }, () => [17, 17]));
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
confere(golpePenetrante.dano.entradas.find((a) => a.id === "basico")?.ignoraRD, 5, "Penetrante ignora 5 RD antes do nível 13");
const golpeDeUmPe = { combate: { golpeAtroz: true }, golpeEspecial: {} };
confere(custoDoGolpeDaSessao(golpeDeUmPe, { golpeEspecial: { autossuficiente: true, minimoProprio: 1 } }).aPagar, 1);
confere(custoDoGolpeDaSessao(golpeDeUmPe, { golpeEspecial: { autossuficiente: true } }).aPagar, 0);
confere(deriveAfty(ecl(9, [id("c028")])).habilidades.efetivas.includes(id("c028")), false, "Armadilha exige a regra adquirida");
confere(deriveAfty(ecl(9, [id("c006"), id("c028")])).habilidades.efetivas.includes(id("c028")), true);
confere(deriveAfty(ecl(4, [id("c063")])).habilidades.efetivas.includes(id("c063")), false);
confere(deriveAfty(ecl(5, [id("c063")])).habilidades.efetivas.includes(id("c063")), true);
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
const alma = resolveHabilidades(ecl(21, [id("c006")]), [{ id: "suporte", nivel: 21 }], 0, 5, 0, 0,
  { nd: 21, almaLivreEspecializacao: "combatente", sistema: "player" });
confere(alma.almaLivre.habilidadeId, null);
confere(alma.efetivas.includes(id("c006")), false);
confere(avaliarAcessoHabilidade(getHabilidade(id("aprimorar_21_acerto")), {
  ficha: ecl(20), niveisPorEspec: { combatente: 20 },
}).ok, false);

const ramos = ["c043", "c088", "c135"].map(id);
for (const ramo of ["c173", "c174"]) {
  const fichaGuerreiro = ecl(17, [...ramos, id(ramo), id("c192")]);
  fichaGuerreiro.pericias = { feiticaria: "treinado" };
  fichaGuerreiro.especializacaoConfig = { distincaoCombatenteEcl: true };
  confere(deriveAfty(fichaGuerreiro).habilidades.inacessiveis.includes(id("c192")), false);
  confere(deriveAfty({ ...fichaGuerreiro, habilidades: [...ramos, id("c192")] }).habilidades.efetivas.includes(id("c192")), false);
  confere(deriveAfty({ ...fichaGuerreiro, pericias: {} }).habilidades.efetivas.includes(id("c192")), false);
}

const pessoal = { id: "pessoal", nome: "Proteção", nivel: 2, custoPE: 1, alcanceProprio: true, conjuracaoId: "comum" };
const dirigido = { id: "dirigido", nome: "Feitiço Dirigido", nivel: 3, custoPE: 3, alcanceProprio: false, conjuracaoId: "comum",
  acertoFeitico: { bonus: 8 }, rolagens: [{ rotulo: "Impacto", dados: 2, faces: 6 }] };
const longo = { ...dirigido, id: "completa", conjuracaoId: "completa" };
const bloqueado = { ...dirigido, id: "bloqueado", bloqueiosDeConjuracao: ["Orçamento excedido"] };
confere(feiticosDeGuerreiroAmaldicoado([pessoal, dirigido, longo, bloqueado], "preparacao").map((f) => f.id), ["pessoal"]);
confere(feiticosDeGuerreiroAmaldicoado([pessoal, dirigido, longo, bloqueado], "ataque").map((f) => f.id), ["dirigido"]);

const poderesGuerreiro = [...ramos, id("c173"), id("c174"), id("c192")];
const fichaDoGuerreiro = ecl(17, poderesGuerreiro);
fichaDoGuerreiro.pericias = { feiticaria: "treinado" };
fichaDoGuerreiro.especializacaoConfig = { distincaoCombatenteEcl: true };
const g = deriveAfty(fichaDoGuerreiro);
g.feiticos.lista = [pessoal, dirigido, longo, bloqueado];
const combateGuerreiro = normalizaSessao({ rodada: 1, peAtual: 8,
  combatenteEcl: { ataqueAmaldicoado: { fase: "acertou", alvo: "Oponente" } } }, g);
const primeira = preparaConjuracaoGuerreiro(combateGuerreiro, g, "preparacao", pessoal.id).sessao;
confere(primeira.peAtual, 7);
confere(primeira.combatenteEcl.usouPreparacao, true);
confere(!!preparaConjuracaoGuerreiro(primeira, g, "preparacao", pessoal.id).erro, true);
const segunda = preparaConjuracaoGuerreiro(primeira, g, "ataque", dirigido.id).sessao;
confere(segunda.peAtual, 4);
confere(segunda.combatenteEcl.fogoAco, { nivel: 3, expira: 2 });
confere(!!preparaConjuracaoGuerreiro(segunda, g, "ataque", dirigido.id).erro, true);
const rolagensGuerreiro = rolagensConjuracaoGuerreiro(segunda, g, "ataque");
confere(rolagensGuerreiro.registro.alvo, "Oponente");
confere(rolagensGuerreiro.rolagens.map((r) => [r.pedido.tipo, r.pedido.detalhe]), [
  ["teste", "Alvo: Oponente"], ["dano", "Alvo: Oponente"],
]);
const marcou = marcaRolagemConjuracaoGuerreiro(segunda, "ataque", dirigido.id, "acerto", "r1");
confere(marcou.combatenteEcl.conjuracoes.ataque.rolagens, { acerto: "r1" });
confere(marcaRolagemConjuracaoGuerreiro(marcou, "ataque", dirigido.id, "acerto", "r2"), marcou);
confere(rolagensConjuracaoGuerreiro({ ...marcou, rodada: 2 }, g, "ataque"), null);
const armaDoGuerreiro = g.dano.entradas.find((a) => a.id === "basico");
const defesaGuerreiro = preparaApararTecnica(segunda, g, armaDoGuerreiro, { cd: 20, tr: 12, fonte: "Oponente" });
confere(defesaGuerreiro.sessao.peAtual, 2);
confere([defesaGuerreiro.pedido.cd, defesaGuerreiro.pedido.tipoTeste, defesaGuerreiro.pedido.bonus], [20, "resistencia", armaDoGuerreiro.acerto]);
confere(!!preparaApararTecnica(segunda, g, armaDoGuerreiro, { cd: 20, tr: 20, fonte: "Oponente" }).erro, true);
confere([19, 20, 29, 30].map((total) => resultadoApararTecnica(total, 20)),
  ["falhou", "resistiu", "resistiu", "refletiu"]);

const gImpacto = { ...g, feiticos: { ...g.feiticos, lista: [
  { ...pessoal, rolagens: [{ rotulo: "Cura", tom: "cura" }], resolucaoGuerreiro: { tom: "cura" } },
  { ...dirigido, acertoFeitico: null, rolagens: [{ rotulo: "Dano", tom: "dano" }],
    resolucaoGuerreiro: { tom: "dano", tipoDano: "im", resistenciaId: "reflexos", cd: 15 } },
] } };
const fichaComAlvo = { ...combateGuerreiro, combatenteEcl: { ...combateGuerreiro.combatenteEcl,
  ataqueAmaldicoado: { fase: "acertou", alvo: "Oponente", alvoId: "id-oponente" },
} };
const conjurou = preparaConjuracaoGuerreiro(fichaComAlvo, gImpacto, "ataque", dirigido.id).sessao;
const comDano = marcaRolagemConjuracaoGuerreiro({ ...conjurou,
  log: [{ id: "dano-energ", tipo: "dano", tom: "dano", total: 20 }] }, "ataque", dirigido.id, "0", "dano-energ");
const estadoDoAlvo = normalizaSessao({ rodada: 1, hpAtual: g.hp, peAtual: 8 }, g);
const entradaImpacto = { indice: "0", alvoId: "id-oponente", emAlcance: true, efeitoTR: "metade", nomeOrigem: "Fonte", rng: () => 0 };
const resolveu = aplicaEfeitoGuerreiroComAlvo(comDano, gImpacto, estadoDoAlvo, g, entradaImpacto);
confere(resolveu.aplicado, true);
confere(resolveu.sessaoAlvo.hpAtual, estadoDoAlvo.hpAtual - 20);
confere(aplicaEfeitoGuerreiroComAlvo(resolveu.sessao, gImpacto, resolveu.sessaoAlvo, g, entradaImpacto).aplicado, false);
confere(aplicaEfeitoGuerreiroComAlvo(comDano, gImpacto, estadoDoAlvo, g, { ...entradaImpacto, alvoId: "outro" }).aplicado, false);
let passosRng = 0;
const refletiu = aplicaEfeitoGuerreiroComAlvo(comDano, gImpacto, estadoDoAlvo, g, {
  ...entradaImpacto, aparar: true, rng: () => passosRng++ ? 0.99 : 0,
});
confere(refletiu.aplicado, true);
confere(refletiu.sessaoAlvo.hpAtual, estadoDoAlvo.hpAtual);
confere(refletiu.sessaoAlvo.peAtual, 6);
confere(refletiu.sessaoAlvo.combatenteEcl.aparouTecnica.resultado, "refletiu");
confere(refletiu.sessao.hpAtual, comDano.hpAtual - 20);

const preparouCura = preparaConjuracaoGuerreiro({ ...combateGuerreiro, hpAtual: g.hp - 10 }, gImpacto, "preparacao", pessoal.id).sessao;
const comCura = marcaRolagemConjuracaoGuerreiro({ ...preparouCura, log: [{ id: "cura", tipo: "dano", tom: "cura", total: 5 }] },
  "preparacao", pessoal.id, "0", "cura");
confere(aplicaEfeitoProprioGuerreiro(comCura, gImpacto, "0").sessao.hpAtual, g.hp - 5);

const velha = ecl(13, ["cmb_extensao_do_corpo", "cmb_assumir_postura", "cmb_implemento_marcial"]);
velha.escolhasHabilidade = { cmb_assumir_postura: ["cmb_postura_do_sol"] };
const migrada = migrarCombatenteEcl(velha);
confere(migrada.habilidades, [id("c010"), id("c129")]);
confere(migrarCombatenteEcl(migrada) === migrada, true);
confere(migrarCombatenteEcl(ficha(13))?.habilidades, []);
const outra = deriveAfty(ficha(13, [id("c010"), "cmb_extensao_do_corpo"]));
confere(outra.habilidades.efetivas.includes(id("c010")), false);
confere(outra.habilidades.efetivas.includes("cmb_extensao_do_corpo"), true);

const sol = ecl(9, [id("c039"), id("c040"), id("c129")]);
const semPostura = deriveAfty(sol);
const naPostura = deriveAfty(sol, { combatenteEcl: { posturas: [id("c129")] } });
const golpe = (d) => d.dano.entradas.find((a) => a.id === "basico");
confere(naPostura.defesa - semPostura.defesa, -4);
confere(golpe(naPostura).acerto - golpe(semPostura).acerto, 1);
confere(golpe(naPostura).bonusDueloEcl, 1, "Duelo T soma à postura T contra o alvo registrado");
confere(golpe(semPostura).bonusDueloEcl, 1, "Duelo fornece T só contra o próprio alvo");
confere(proximasPosturas({}, semPostura, id("c129")), [id("c129")]);
confere(passarTurnoCombatente({ combatenteEcl: { posturas: [id("c039"), id("c129")] } }).posturas, [id("c129")]);
const fichaDevastacao = ecl(17, ["c013", "c039", "c040", "c041", "c129", "c133"].map(id));
const estadoDevastacao = { posturas: [id("c133")], devastacaoAtivacao: "devastacao-1" };
const dDevastacao = deriveAfty(fichaDevastacao, { combatenteEcl: estadoDevastacao });
const linhaDevastacao = golpe(dDevastacao);
const semAcertos = efeitosContraAlvoCombatente(estadoDevastacao, dDevastacao, "Alvo");
confere(semAcertos.ignoraRD, 0);
const primeiro = registrarAtaqueDeAlvoCombatente(estadoDevastacao, dDevastacao, "Alvo", "r1", semAcertos);
const acertou = confirmarAtaqueDeAlvoCombatente(primeiro, dDevastacao, "r1", true);
confere(acertou.devastacao.acertos, 1);
confere(confirmarAtaqueDeAlvoCombatente(acertou, dDevastacao, "r1", true), acertou);
const efeitosDoSegundoAtaque = efeitosContraAlvoCombatente(acertou, dDevastacao, " ALVO ", { vulneravel: true });
confere(efeitosDoSegundoAtaque.ignoraRD, 2);
confere(efeitosDoSegundoAtaque.grupos.map((g) => [g.nome, g.fixo]), [["Valentão", 2]]);
const somaSituacional = dDevastacao.habilidades.combatenteEcl.faixas.T + 1;
confere(bonusAcertoSituacionalCombatente(linhaDevastacao.acertoCombatente, efeitosDoSegundoAtaque.parcelas), somaSituacional);
const outraPosturaT = golpe(deriveAfty(fichaDevastacao, { combatenteEcl: { posturas: [id("c129")] } }));
confere(bonusAcertoSituacionalCombatente(outraPosturaT.acertoCombatente, efeitosDoSegundoAtaque.parcelas), somaSituacional);
const outroAlvo = registrarAtaqueDeAlvoCombatente(acertou, dDevastacao, "Outro", "r2", semAcertos);
confere(outroAlvo.devastacao, null);
confere(confirmarAtaqueDeAlvoCombatente(outroAlvo, dDevastacao, "r2", false).devastacao, null);
const distracao = registrarAtaqueDeAlvoCombatente({ ...estadoDevastacao, arte: "distracao" }, dDevastacao, "Alvo", "r3", semAcertos);
const distraiu = confirmarAtaqueDeAlvoCombatente(distracao, dDevastacao, "r3", true);
confere(distraiu.distracoes.alvo, dDevastacao.habilidades.combatenteEcl.faixas.T);
confere(passarTurnoCombatente({ combatenteEcl: distraiu }).distracoes, {});

const sessaoEncontroDevastacao = normalizaSessao({ rodada: 1, combatenteEcl: estadoDevastacao,
  log: [{ tipo: "teste", ataqueId: "r1", ataque: { alvo: { id: "alvo" } }, devastacao: { ativacaoId: "devastacao-1", pilha: 5 } }],
}, dDevastacao);
const encontroComPilha = comOperacao(sessaoEncontroDevastacao, { id: "ataque-confirmado:r1", tipo: "teste" });
const dEncontro = derivarCombatente({ ficha: fichaDevastacao, sessao: encontroComPilha });
const roladaComPostura = { contextoTurno: { devastacao: ativacaoDevastacao(encontroComPilha) } };
const pilhaEncontro = devastacaoContra(encontroComPilha, dEncontro, roladaComPostura, "alvo", golpe(dEncontro));
confere([pilhaEncontro.pilha, pilhaEncontro.acerto, pilhaEncontro.ignoraRD],
  [5, dEncontro.habilidades.combatenteEcl.faixas.T, 10]);
confere(devastacaoContra(encontroComPilha, dEncontro, roladaComPostura, "outro", golpe(dEncontro)).pilha, 0);

const fichaMuralha = ecl(13, [id("c042")]);
fichaMuralha.equipamentos.itens = [{ uid: "esc", tipo: "escudo", refId: "esc_leve", qtd: 1, equipado: true }];
const naMuralha = deriveAfty(fichaMuralha, { combatenteEcl: { posturas: [id("c042")] } });
confere(naMuralha.movimento, 3);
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
const fonte = getHabilidade(id("c129"));
const antecedentes = ["c039", "c040", "c041", "c129"].map((ref) => getHabilidade(id(ref)));
const marco = getHabilidade(id("aprimorar_17_acerto")).aprimoramento;
confere(fonteDeAprimoramentoValida(marco, fonte, antecedentes, 17), true);
confere(fonteDeAprimoramentoValida(marco, fonte, antecedentes.slice(1), 17), false);
const ha = getHabilidade(id("aprimorar_17_acerto"));
confere(avaliarAcessoHabilidade(ha, { ficha: ecl(17), niveisPorEspec: { combatente: 17 },
  escolhidas: antecedentes.map((p) => p.id) }).ok, true);
confere(avaliarAcessoHabilidade(ha, { ficha: ecl(17), niveisPorEspec: { combatente: 17 },
  escolhidas: antecedentes.slice(1).map((p) => p.id) }).ok, false);
const posturas = ["c039", "c040", "c041", "c129", "c084", "c130", "c085"].map(id);
const idsDeAcerto = [17, 21, 26].map((n) => id("aprimorar_" + n + "_acerto"));
const marcos = ecl(17, [...posturas, ...idsDeAcerto]);
marcos.escolhasHabilidade = {
  [idsDeAcerto[0]]: [id("c129")], [idsDeAcerto[1]]: [id("c039")],
};
const estadoSol = { combatenteEcl: { posturas: [id("c129")] } };
const comMarco = deriveAfty(marcos, estadoSol);
const semMarco = deriveAfty({ ...marcos, escolhasHabilidade: {} }, estadoSol);
confere(comMarco.habilidades.combatenteEcl.aprimoramentos.map((a) => [a.faixa, a.fonte]),
  ["E", "M", "A"].map((f) => [f, id("c129")]), "A cadeia mantém a fonte da primeira etapa");
confere(golpe(comMarco).acerto - golpe(semMarco).acerto, 6);
confere(golpe(deriveAfty(marcos)).acerto, golpe(deriveAfty({ ...marcos, escolhasHabilidade: {} })).acerto);
const semPrimeira = deriveAfty({ ...marcos, habilidades: [...posturas, ...idsDeAcerto.slice(1)] });
confere(semPrimeira.habilidades.efetivas.filter((h) => idsDeAcerto.includes(h)), []);

const idsDeDefesa = [17, 21, 26].map((n) => id("aprimorar_" + n + "_defesa"));
const marcosDef = ecl(17, [...posturas, ...idsDeDefesa]);
marcosDef.escolhasHabilidade = { [idsDeDefesa[0]]: [id("c130")] };
const lua = { combatenteEcl: { posturas: [id("c130")] } };
confere(deriveAfty(marcosDef, lua).defesa - deriveAfty({ ...marcosDef, escolhasHabilidade: {} }, lua).defesa, 6);

const fichaAcerto27 = ecl(26, [...posturas, ...idsDeAcerto, id("c010"), id("c104")]);
fichaAcerto27.escolhasHabilidade = marcos.escolhasHabilidade;
fichaAcerto27.attrLimite = { forca: 22, inteligencia: 22 };
fichaAcerto27.attributes.forca = 22;
fichaAcerto27.attributes.inteligencia = 22;
const acerto27 = deriveAfty(fichaAcerto27, estadoSol);
confere([acerto27.maestria, acerto27.modTecnica, golpe(acerto27).acerto], [8, 6, 27],
  JSON.stringify(golpe(acerto27).partesAcerto));
const acimaDoAntigoTeto = deriveAfty({ ...fichaAcerto27,
  attributes: { ...fichaAcerto27.attributes, inteligencia: 26 },
  attrLimite: { ...fichaAcerto27.attrLimite, inteligencia: 26 },
}, estadoSol);
confere(golpe(acimaDoAntigoTeto).acerto, 28, "Os antigos tetos de T e de Acerto não se aplicam");


const fontesDefesa = ["c039", "c040", "c041", "c092", "c130", "c180"].map(id);
const fichaFaixas = ecl(13, fontesDefesa);
fichaFaixas.attributes.presenca = 16;
const comFaixas = deriveAfty(fichaFaixas, { combatenteEcl: { posturas: [id("c130")] } });
const semFaixas = deriveAfty({ ...fichaFaixas, habilidades: [] });
confere(comFaixas.defesa - semFaixas.defesa, 2 * comFaixas.habilidades.combatenteEcl.faixas.T + comFaixas.habilidades.combatenteEcl.faixas.B,
  "As duas fontes T reais e a fonte B somam na Defesa");
confere(faixasCombatente(9, 8, 6).B, 0);
confere(faixasCombatente(13, 8, 6).B, 4);
confere(faixasCombatente(16, 8, 6).M, 0);

const iniciante = deriveAfty(ecl(2, [id("c006"), id("c018")]));
confere(iniciante.habilidades.efetivas.includes(id("c006")), true);
confere(iniciante.habilidades.efetivas.includes(id("c018")), true);
confere([2, 5, 9, 13, 17, 21, 26].map((n) => dadosAtaqueFurtivo(n)), [2, 3, 4, 5, 6, 7, 8]);
confere(dadosAtaqueFurtivo(26, true), 2);
confere([2, 5, 9, 13, 17, 26].map((n) => maximoMarcaDaPresa(n)), [1, 2, 3, 4, 5, 5]);
confere(maximoMarcaDaPresa(26, true), 1);
const assassino = deriveAfty({ ...ecl(9, ["c018", "c065", "c066", "c067"].map(id)),
  pericias: { medicina: "treinado" } });
const furtivo = grupoAtaqueFurtivo({ assassinar: { alvo: "Alvo" } }, assassino, { humanoide: true, alvo: "Alvo" });
confere([furtivo.dados, furtivo.faces, furtivo.estouraUmaVez], [8, 8, true]);
confere(grupoAtaqueFurtivo({ ataqueFurtivo: true }, assassino), null);
confere(grupoMarcaDaPresa({ marca: { alvo: "Presa", pe: 5 } }, "Alvo"), null);
confere(grupoMarcaDaPresa({ marca: { alvo: "Presa", pe: 5 } }, "Presa").dados, 5);

const comAlma = ecl(17, [id("c018"), id("c026"), id("c006")], "afty");
const almaFurtivo = resolveHabilidades(comAlma, [{ id: "suporte", nivel: 17 }], 0, 6, 0, 0,
  { nd: 17, almaLivreEspecializacao: "combatente", sistema: "afty" });
confere(almaFurtivo.efetivas.filter((h) => h.startsWith("ecl_cmb_")), [id("c018")]);
confere(almaFurtivo.niveisPorEfeito.combatente, undefined);

const fichaDupla = ecl(17, ["c033", "c078", "c079", "c167", "c189"].map(id));
fichaDupla.attributes.destreza = 18;
const armasDuplas = deriveAfty(fichaDupla);
const acao = registrarAcaoAtacar({}, "Alvo", { duasArmas: true });
const segundo = registrarAtaqueAdicional(acao, "ambidestria", armasDuplas);
confere(registrarAtaqueAdicional(acao, "chuva", armasDuplas), null);
confere(registrarAtaqueAdicional(segundo, "ambidestria", armasDuplas), null);
const terceiro = registrarAtaqueAdicional(segundo, "chuva", armasDuplas);
const quarto = registrarAtaqueAdicional(terceiro, "tempestade", armasDuplas);
confere(!!quarto, true);
confere(registrarAtaqueAdicional(registrarAcaoAtacar(quarto, "Alvo"), "chuva", armasDuplas), null);
const extra = registrarAtaqueAdicional(acao, "extra", armasDuplas);
confere(registrarAtaqueAdicional(registrarAcaoAtacar(extra, "Alvo"), "extra", armasDuplas), null);

const mestre = deriveAfty(ecl(17, ["c039", "c040", "c041", "c134", "c191", "c131", "c085"].map(id)));
confere(proximasPosturas({ posturas: [id("c039")] }, mestre, id("c131")), [id("c039"), id("c131")]);
confere(proximasPosturas({ posturas: [id("c039")] }, mestre, id("c085")), null);
const sessaoTerra = { rodada: 2, hpAtual: 50, combatenteEcl: { posturas: [id("c131")], pvTerra: 10 }, pvTempFontes: { Outra: 5 } };
confere(pvTempTotal(sessaoTerra), 10);
const atroz = golpe(deriveAfty({ ...ecl(13), combate: { ativo: true, golpeAtroz: true, golpePenetrante: true } }));
confere(atroz.ignoraRD, 10);
confere(atroz.gruposDano.some((g) => g.faces === 8 && g.dados === 1), true);
confere(critico.gruposDano.find((g) => g.nome === "Crítico Potente")?.faces, 8);
const idsCatalogo = new Set(HABILIDADES_COMBATENTE_ECL.map((h) => h.id));
for (const poder of HABILIDADES_COMBATENTE_ECL) {
  for (const requisito of poder.requisitos) {
    for (const idReq of requisito.ids ?? []) assert.ok(idsCatalogo.has(idReq), poder.nome + " tem referência ausente");
  }
}
confere(aplicaDano(sessaoTerra, 13).hpAtual, 47);
confere(proximaRodada(normalizaSessao(sessaoTerra, mestre), mestre).sessao.combatenteEcl.pvTerra, 10);

const dRes = deriveAfty(ecl(13, ["c041", "c039", "c040", "c130", "c014", "c046"].map(id)));
const sDefesa = normalizaSessao({ rodada: 2, peAtual: 12, combate: { ativo: true }, combatenteEcl: { posturas: [id("c130")] } }, dRes);
const danosCompostos = [{ tipo: "im", modo: "dano", calculo: { final: 11 } }, { tipo: "pf", modo: "dano", calculo: { final: 12 } }];
const contextoDano = { opId: "defensivo", origemId: "origem", turnoEmCurso: { id: "origem" }, danos: danosCompostos };
const defensiva = preparaReacaoAoDano(sDefesa, dRes, contextoDano, null, 1).janelaReacao;
confere(reacoesAoDano(sDefesa, dRes, contextoDano).map((o) => o.id), ["lua-ecl", "durao-ecl", "lua-durao-ecl"]);
const luaDurao = preparaReacaoAoDano(sDefesa, dRes, contextoDano, { chave: defensiva.chave, id: "lua-durao-ecl", tipo: "im" }, 1).aplicar();
confere(luaDurao.sessao.peAtual, 8);
confere([...parcelasDeReducaoDoAtaque(danosCompostos, luaDurao.reacao)].map(([tipo, reducao]) => [tipo, reducao.valor]),
  [["im", 11], ["pf", 6]]);
const evasiva = deriveAfty(ecl(13, [id("c090")]));
const efeitoReflexos = { tipo: "im", total: 19, tr: { resultado: "sucesso", resistenciaId: "reflexos", efeito: "metade" } };
confere(preparaDanoRecebido(evasiva, efeitoReflexos).calculo.final, 0);
confere(preparaDanoRecebido(evasiva, { ...efeitoReflexos, tr: { ...efeitoReflexos.tr, resistenciaId: "fortitude" } }).calculo.final, 9);

const firmeza = iniciaCenaCombatente(sDefesa, dRes);
confere(pvTempTotal(firmeza), 27);
confere(pvTempTotal(aplicaDano(firmeza, 3)), 24);
confere(iniciaCenaCombatente(firmeza, dRes), firmeza);
const primeiroDaOrdem = deriveAfty(ecl(17, [id("c049"), id("c064"), id("c184")]));
confere(registraPrimeiroNaIniciativa({ rodada: 1 }, primeiroDaOrdem).combatenteEcl.primeiroNaIniciativa, true);
const sSangue = recursosDoAtaqueCombatente({ ...sDefesa, peAtual: 1 }, dRes, { inimigo: true, acertou: true, critico: true });
confere(sSangue.recuperado, 1);
confere(recursosDoAtaqueCombatente(sSangue.sessao, dRes, { inimigo: true, abateu: true }).recuperado, 0);
let sFoco = { ...sDefesa, combatenteEcl: { posturas: [id("c041")] } };
for (let i = 0; i < 10; i++) sFoco = registraAtaqueHostilContraCombatente(sFoco, dRes, true);
confere(sFoco.peTempFontes["ecl_cmb:c041"], 8);
const semAtaqueExtra = registrarAcaoAtacar({}, "Alvo", { concentrado: true });
confere(registrarAtaqueAdicional(semAtaqueExtra, "extra", armasDuplas), null);
const mao1 = { id: "espada", corpo: true, leve: true, agil: true };
const mao2 = { id: "punhal", corpo: true, leve: true, agil: false };
const maos = deriveAfty(ecl(13, ["c021", "c022", "c116"].map(id)));
confere(modoDuasArmasCombatente(maos, mao1, mao2), { custo: 1, penalidade: false, esgrima: true });
confere(modoDuasArmasCombatente(armasDuplas, mao1, mao2), { custo: 0, penalidade: true, esgrima: false });

console.log("TODOS OS " + total + " ASSERTS PASSARAM");

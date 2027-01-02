import assert from "node:assert/strict";
import { register } from "node:module";

register(
  'data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}',
  import.meta.url,
);

const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const { avaliarAcessoHabilidade, escolhasMaximas, getHabilidade, gruposDeHabilidade, resolveHabilidades } = await import("../src/systems/afty/afty-habilidades.js");
const { HABILIDADES_LUTADOR_ECL, migrarLutadorEcl } = await import("../src/systems/eclesiastes/lutador/catalogo.js");
const { dadoBrigaEcl, limiteCombinacoesDoLutador } = await import("../src/systems/eclesiastes/lutador/progressao.js");
const { ALMA_LIVRE_TALENTO_ID, resolveEscolhasTalento } = await import("../src/systems/afty/afty-talentos.js");
const { prepararFichaEclesiastes } = await import("../src/systems/eclesiastes/regras.js");
const { alcancePular, iniciaPulo, concluiPulo } = await import("../src/systems/afty/ficha/ficha-conteudo-salto.js");
const { iniciarTurnoEspecializacao, prepararRolagemEspecializacao, registrarAtaqueEspecializacao } = await import("../src/systems/afty/ficha/ficha-especializacoes.js");
const { aplicaDanoRecebido, preparaDanoRecebido } = await import("../src/systems/afty/ficha/ficha-dano-recebido.js");
const { registraAtaqueRealizado, registraAtaqueRecebido } = await import("../src/systems/afty/ficha/ficha-combate-eventos.js");
const { aplicaCura, aplicaDano, defineCondicoes, gastaPe, normalizaSessao, proximaRodada, renovaGuarda } = await import("../src/systems/afty/ficha/ficha-sessao.js");
const { comModoMesa, semModoMesa, usandoEmMesa } = await import("../src/systems/afty/ficha/ficha-modo-mesa.js");
const { usa, encerraUso } = await import("../src/systems/afty/ficha/ficha-uso.js");
const { montarOpcoes } = await import("../src/systems/afty/ficha/efeitos/efeitos-dados.js");
const { acaoDaLinha, ativarOpcao } = await import("../src/systems/afty/ficha/efeitos/catalogo-logica.js");
const { gastaAcao } = await import("../src/systems/afty/ficha/ficha-acoes.js");
const { bonusCdMahou, CHAVE_INDOMAVEL, configuraFuria, encerrarCenaLutador, encerrarFuriaLutador, iniciarCombinacao,
  limiteCombinacoesDaFicha, pvTemporarioLutador, recuperaBronzeImplacavel, resultadoDaCombinacao,
  variaveisCombateLutador, virarRodadaLutador } = await import("../src/systems/eclesiastes/lutador/combate.js");
const { pvAlmaDeBronze } = await import("../src/systems/eclesiastes/lutador/furia-v2.js");
const { executaRevideEcl } = await import("../src/systems/eclesiastes/ataques.js");
const id = (chave) => "ecl_lut_" + chave;
let total = 0;

function confere(real, esperado, mensagem) {
  assert.deepEqual(real, esperado, mensagem);
  total++;
}

function ficha(nivel, habilidades = []) {
  const c = createBlankAfty();
  c.rulesVersion = "player";
  c.core.nd = nivel;
  c.core.origem = { id: "inato" };
  c.attributes = { forca: 18, destreza: 10, constituicao: 18, inteligencia: 16, sabedoria: 14, presenca: 10 };
  c.especializacoes = [{ id: "lutador", nivel }];
  c.habilidades = habilidades;
  return c;
}

const ecl = (n, poderes) => prepararFichaEclesiastes(ficha(n, poderes));
const opcoesLutador = montarOpcoes({ rep: { todas: [
  { id: id("furia"), chave: "furia", nome: "Fúria", grupo: "especializacao" },
  { id: id("golpe_relampago"), chave: "golpe_relampago", nome: "Golpe Relâmpago", grupo: "especializacao" },
  { id: id("furia_titanica"), chave: "furia_titanica", nome: "Fúria Titânica", grupo: "especializacao" },
  { id: id("danca_marcial"), chave: "danca_marcial", nome: "Dança Marcial", grupo: "especializacao", aviso: "Pré-requisito não atendido" },
] } }, []);
const gestorCatalogo = { ligado: () => false };
confere(opcoesLutador.map((opcao) => acaoDaLinha(opcao, gestorCatalogo, {})), ["ativar", null, null, null]);
let abriuFuria;
confere(ativarOpcao(opcoesLutador[0], gestorCatalogo, {}, (opcao) => { abriuFuria = opcao.chave; }), false);
confere(abriuFuria, "furia");
const selecionavel = HABILIDADES_LUTADOR_ECL.filter((h) => !h.automatica);
confere(HABILIDADES_LUTADOR_ECL.length, 112);
confere(selecionavel.length, 108);
confere(HABILIDADES_LUTADOR_ECL.filter((h) => h.automatica).map((h) => h.nivel), [1, 5, 13, 20]);
confere([...new Set(selecionavel.map((h) => h.nivel))], [2, 5, 9, 13, 17]);
confere(gruposDeHabilidade("lutador", ecl(1)).flatMap((g) => g.habilidades).length, 112);
for (const [nivel, vagas] of [[1, 1], [2, 1], [4, 1], [5, 2], [6, 2], [13, 3], [19, 3], [20, 4], [26, 4]]) {
  const personagem = ecl(nivel);
  const orcamento = resolveHabilidades(personagem, personagem.especializacoes);
  confere(orcamento.exclusivasLutador, vagas, `Vagas das bases no nível ${nivel}`);
  confere(orcamento.exclusivasLutadorUsadas, 0);
}
const comPoderes = ecl(2, ["briga", "sarado", "lutador_de_chao", "corpo_fechado"].map(id));
const vagasOcupadas = resolveHabilidades(comPoderes, comPoderes.especializacoes, 0, 0, 1);
confere([vagasOcupadas.exclusivasLutadorUsadas, vagasOcupadas.gastosNoComum, vagasOcupadas.excedeu], [1, 2, true]);
const outraClasse = resolveHabilidades(ecl(4, ["ecl_cmb_c028"]), [{ id: "lutador", nivel: 2 }, { id: "combatente", nivel: 2 }]);
confere([outraClasse.exclusivasLutadorUsadas, outraClasse.gastosNoComum, outraClasse.excedeu], [0, 1, true]);
confere(outraClasse.concedidas.includes("ecl_cmb_c006"), true, "O fundamento do modelo não ocupa vaga");
const umTalento = resolveHabilidades(ecl(2), [{ id: "lutador", nivel: 2 }], 1);
confere([umTalento.exclusivasLutadorUsadas, umTalento.gastosNoComum, umTalento.excedeu], [0, 1, true]);
const aptidoesPagas = ecl(9, [id("aptidoes_de_luta")]);
aptidoesPagas.escolhasHabilidade = { [id("aptidoes_de_luta")]: [id("aptidao_au"), id("aptidao_cl")] };
const orcamentoFinal = deriveAfty(aptidoesPagas).habilidades;
confere([orcamentoFinal.exclusivasLutador, orcamentoFinal.exclusivasLutadorUsadas, orcamentoFinal.gastosNoComum], [2, 2, 0]);
confere(deriveAfty(ficha(20)).habilidades.exclusivasLutador, 0, "Vagas exclusivas só em Eclesiastes");
const gruposLutador = gruposDeHabilidade("lutador", ecl(26));
const grupo17 = gruposLutador.find((g) => g.id === "nivel_17");
confere(grupo17.habilidades.length, 19);
confere(grupo17.habilidades.every((h) => (h.nivelMin ?? h.nivel) === 17), true);
for (const [nivel, chaves] of [
  [5, ["pressao_implacavel", "foot_first", "punhos_de_demolicao", "guarda_de_terceiros"]],
  [9, ["dominio_do_clinche", "punhos_da_ruina", "redirecionamento_de_forca", "respiracao_de_combate",
    "mente_limpa", "a_arte_da_alavanca"]],
  [13, ["duro_na_queda", "sentidos_do_tigre", "dominio_do_clinche_controle_duplo", "o_peso_do_mundo"]],
  [17, ["o_corpo_e_a_arma", "sequencia_perfeita", "fortaleza_viva", "o_ultimo_ensinamento", "brinde_ao_impossivel",
    "unidade_entre_punho_e_feitico", "furia_indomavel"]],
]) {
  const grupo = gruposLutador.find((g) => g.id === `nivel_${nivel}`);
  for (const chave of chaves) {
    const poder = grupo.habilidades.find((h) => h.id === id(chave));
    confere(poder?.nivelMin ?? poder?.nivel, nivel, chave);
  }
}
for (const [chave, minimo, antecedentes] of [
  ["dominio_do_clinche", 9, []],
  ["dominio_do_clinche_controle_duplo", 13, [id("dominio_do_clinche")]],
  ["guarda_de_terceiros", 5, []],
  ["punhos_da_ruina", 9, [id("punhos_de_demolicao")]],
  ["o_peso_do_mundo", 13, []],
]) {
  const poder = getHabilidade(id(chave));
  const acesso = (nivel) => avaliarAcessoHabilidade(poder, {
    ficha: ecl(nivel), niveisPorEspec: { lutador: nivel }, escolhidas: antecedentes,
  });
  confere(acesso(minimo - 1).ok, false);
  confere(acesso(minimo - 1).titulo, `Requer nível ${minimo} em Lutador`);
  confere(acesso(minimo).ok, true);
}
const controleDuplo = getHabilidade(id("dominio_do_clinche_controle_duplo"));
confere(controleDuplo.descricao.includes("13º nível de Lutador"), true);
confere(getHabilidade(id("punhos_da_ruina")).descricao.includes("9º nível de Lutador"), true);
confere(getHabilidade(id("o_peso_do_mundo")).descricao.includes("13º nível de Lutador"), true);
confere(avaliarAcessoHabilidade(controleDuplo, {
  ficha: ecl(13), niveisPorEspec: { lutador: 13 }, escolhidas: [],
}).ok, false, "Controle Duplo ainda exige Domínio do Clinche");
const esplendor = getHabilidade(id("esplendor_vitorioso_inigualavel"));
const alunoMahou = ecl(13);
for (const [bt, esperado] of [[3, false], [4, true], [5, true], [8, true]]) {
  confere(avaliarAcessoHabilidade(esplendor, {
    ficha: alunoMahou, bt, niveisPorEspec: { lutador: 13 }, escolhidas: [id("punho_dos_feiticos"), id("palma_mistica")],
  }).ok, esperado, `Esplendor com BT ${bt}`);
}
for (const [entrada, maestria, apice, requisitos] of [
  [null, "maestria_do_punho", "o_corpo_e_a_arma", ["caminho_da_mao_vazia"]],
  [null, "ritmo_ininterrupto", "sequencia_perfeita", ["mestre_das_combinacoes"]],
  [null, "corpo_inabalavel", "fortaleza_viva", ["corpo_calejado", "bracos_calejados"]],
  ["golpe_concentrado", "harmonia_do_dojo", "o_ultimo_ensinamento", ["controlar_a_respiracao"]],
  ["felicidade_engarrafada", "embriaguez_perfeita", "brinde_ao_impossivel", ["logica_alcoolica"]],
  ["palma_mistica", "confluencia_marcial", "unidade_entre_punho_e_feitico", ["punho_dos_feiticos"]],
]) {
  const acesso = (chave, nivel, escolhidas, comEntrada = true) => avaliarAcessoHabilidade(getHabilidade(id(chave)), {
    ficha: ecl(nivel),
    niveisPorEspec: { lutador: nivel },
    escolhidas: [...escolhidas, ...(entrada && comEntrada ? [entrada] : [])].map(id),
  }).ok;
  for (const requisito of requisitos) confere(acesso(maestria, 17, [requisito]), true, maestria);
  confere(acesso(maestria, 16, requisitos), false, maestria);
  confere(acesso(maestria, 17, []), false, maestria);
  confere(acesso(apice, 17, [maestria]), true, apice);
  confere(acesso(apice, 17, requisitos), false, apice);
  if (entrada) {
    confere(acesso(maestria, 17, requisitos, false), false, `${maestria} exige o poder de entrada`);
    confere(acesso(apice, 17, [maestria], false), false, `${apice} exige o poder de entrada`);
  }
}
const poderesDesarmado = ["caminho_da_mao_vazia", "maestria_do_punho", "o_corpo_e_a_arma"].map(id);
for (const nivel of [9, 16, 17]) {
  const desarmado = { ...ecl(nivel, poderesDesarmado), especializacaoConfig: { lutadorPerfil: "defesa" } };
  confere(deriveAfty(desarmado).habilidades.efetivas.includes(id("o_corpo_e_a_arma")), nivel >= 17,
    "O Corpo é a Arma ainda exige Maestria do Punho");
}
confere(gruposDeHabilidade("lutador", ficha(1)).some((g) => g.habilidades.some((h) => h.id.startsWith("ecl_lut_"))), false);

for (const [n, rd, deltaPV, dado] of [
  [1, 0, undefined, "1d8"], [5, 2, 5, "1d10"], [9, 4, 13, "1d12"], [13, 6, 21, "2d8"],
  [17, 12, 33, "2d12"], [20, 17, 42, "3d12"], [21, 18, 45, "3d12 + 1d4"], [26, 26, 60, "3d12 + 1d6"],
]) {
  const d = deriveAfty(ecl(n, n >= 2 ? [id("desenvolvimento_corporal")] : []));
  confere(d.habilidades.efetivas.includes(id("briga")), true, "Briga automática");
  confere(d.habilidades.efetivas.includes("lut_corpo_treinado"), false, "Substitui a base anterior");
  confere(d.rdGeral, rd, `Reflexo Evasivo no nível ${n}`);
  confere(d.partes.hp.find((fonte) => fonte.label === "Desenvolvimento Corporal")?.valor, deltaPV);
  confere(d.dano.entradas.find((linha) => linha.id === "basico")?.partes.find((fonte) => fonte.label === "Briga")?.texto,
    dado, `Dano de Briga no nível ${n}`);
}
confere(dadoBrigaEcl(29, "medio").dado, "3d12 + 1d8", "Briga avança um degrau a cada quatro níveis");
confere(dadoBrigaEcl(21, "minusculo").dado, "3d12", "O tamanho reduz um degrau depois da progressão");

const corpoCalejado = id("corpo_calejado");
const bracosCalejados = id("bracos_calejados");
const corpoInabalavel = id("corpo_inabalavel");
const fichaComDefesas = ecl(17, [corpoCalejado, bracosCalejados, id("sentidos_do_tigre"), id("golpe_concentrado"), corpoInabalavel]);
const defesas = deriveAfty(fichaComDefesas).habilidades;
confere(fichaComDefesas.habilidades.every((poder) => defesas.efetivas.includes(poder)), true, "As defesas podem coexistir");
confere(defesas.inacessiveis.filter((poder) => fichaComDefesas.habilidades.includes(poder)), []);
const semConflito = ecl(17, [corpoCalejado, corpoInabalavel]);
confere(deriveAfty(semConflito).habilidades.efetivas.includes(corpoInabalavel), true,
  "Corpo Calejado sozinho libera Corpo Inabalável no nível 17");
const acessoCorpoCalejado = avaliarAcessoHabilidade(getHabilidade(corpoCalejado), {
  ficha: semConflito, niveisPorEspec: { lutador: 17 }, escolhidas: [corpoCalejado],
});
confere(acessoCorpoCalejado.extras, []);
const somenteBracos = (n) => deriveAfty(ecl(n, [id("bracos_calejados")])).defesa - deriveAfty(ecl(n)).defesa;
confere(somenteBracos(5), 0);
confere(somenteBracos(9), 4, "Braços Calejados concede o modificador integral dentro do próprio poder");
const palma = deriveAfty(ecl(6, [id("palma_mistica")]));
confere(palma.habilidades.lutadorEcl.acertoPalma, 2);

const manobra = (d, chave) => d.testes.manobras.find((linha) => linha.id === chave);
const margemDesarmada = (d) => d.dano.entradas.find((linha) => linha.id === "basico").margemCritico;
for (const sistema of ["player", "afty"]) {
  const fichaArmada = (nivel) => {
    const f = ecl(nivel);
    f.rulesVersion = sistema;
    f.equipamentos.itens = [{ uid: "lanca", tipo: "arma", refId: "arm_lanca", equipado: true, qtd: 1 }];
    return deriveAfty(f);
  };
  const antes = fichaArmada(19);
  const depois = fichaArmada(20);
  const margemDaLanca = (d) => d.dano.entradas.find((l) => l.chaveArma === "lanca").margemCritico;
  confere([margemDesarmada(antes), margemDesarmada(depois), margemDaLanca(depois)], [20, 19, margemDaLanca(antes)]);
}
const atletica = ecl(9, [id("acrobata"), id("finta_melhorada")]);
atletica.attributes = { ...atletica.attributes, forca: 10, destreza: 18 };
const derivadaAtletica = deriveAfty(atletica);
confere(alcancePular({}, derivadaAtletica).comum, 6);
confere(alcancePular({}, derivadaAtletica).pericias, ["atletismo", "acrobacia"]);
const semFinta = deriveAfty({ ...atletica, habilidades: [id("acrobata")] });
confere(manobra(derivadaAtletica, "fintar").executar - manobra(semFinta, "fintar").executar, 4);
confere(derivadaAtletica.testes.pericias.find((p) => p.id === "enganacao").bonus,
  semFinta.testes.pericias.find((p) => p.id === "enganacao").bonus);

const esquiva = deriveAfty(ecl(5, [id("esquiva_sobrenatural")]), { condicoes: ["Cego", "Surpreso"] });
confere(esquiva.condicoes.lista.some((c) => c.nome === "Surpreso"), false);
confere(esquiva.condicoes.lista.some((c) => c.nome === "Cego"), true);
const semSurpresa = deriveAfty(ecl(5, [id("esquiva_sobrenatural")]), { condicoes: ["Surpreso"] });
confere(semSurpresa.defesa, deriveAfty(ecl(5)).defesa);

const lutadorChao = ecl(17, [id("lutador_de_chao")]);
const comChao = deriveAfty(lutadorChao);
const semChao = deriveAfty(ecl(17));
confere(manobra(comChao, "agarrar").executar - manobra(semChao, "agarrar").executar, 2);
confere(manobra(comChao, "derrubar").resistir, manobra(semChao, "derrubar").resistir);
confere(manobra(deriveAfty(ecl(5, [id("lutador_de_chao")])), "agarrar").executar,
  manobra(deriveAfty(ecl(5)), "agarrar").executar);

const supersticao = deriveAfty(ecl(5, [id("supersticao")]));
const dano = { total: 30, tipo: "im" };
confere(preparaDanoRecebido(supersticao, dano).calculo.final
  - preparaDanoRecebido(supersticao, { ...dano, fonte: "feitico" }).calculo.final, 5);
const almaDireta = { total: 30, tipo: "alma" };
confere(preparaDanoRecebido(supersticao, { ...almaDireta, fonte: "feitico" }).calculo.final,
  preparaDanoRecebido(supersticao, almaDireta).calculo.final);

const regenerante = ecl(17, ["furia", "alma_de_bronze", "vigor_primal", "regeneracao_sobrenatural", "espirito_inquebravel"].map(id));
regenerante.attributes.constituicao = 20;
const emCena = { hpAtual: 10, rodada: 2, lutadorEcl: { furia: 2, furiaAprimoramentos: ["regeneracao_sobrenatural", "espirito_inquebravel"] }, vital: { estado: "vivo" } };
const regen = deriveAfty(regenerante, { vidaAtual: 10, lutadorEcl: emCena.lutadorEcl });
confere(iniciarTurnoEspecializacao(emCena, regen).hpAtual, 20);
confere(iniciarTurnoEspecializacao({ ...emCena, lutadorEcl: { furia: 0 } }, regen).hpAtual, 10);
const caido = { ...emCena, hpAtual: 0, vital: { estado: "morrendo", saldo: 2 } };
confere(gastaAcao(caido, regen, "comum").erro, undefined);
confere(gastaAcao({ ...caido, vital: { estado: "morto" } }, regen, "comum").erro, "Corpo Morto Não Age");

const elemental = ecl(9, [id("furia"), id("furia_elemental")]);
elemental.escolhasHabilidade = { [id("furia_elemental")]: [id("elemento_queimante")] };
const poderElemental = getHabilidade(id("furia_elemental"));
confere([8, 9, 26].map((nivel) => escolhasMaximas(poderElemental, nivel)), [0, 1, 1]);
const escolhaElemental = deriveAfty(elemental).habilidades.escolhas.porHab[id("furia_elemental")];
confere([escolhaElemental.allowance, escolhaElemental.excedeu, escolhaElemental.opcoes], [1, false, [id("elemento_queimante")]]);
const dadosElementais = (d) => d.dano.entradas.find((linha) => linha.id === "basico").gruposDano.find((g) => g.nome === "Fúria Elemental");
confere(dadosElementais(deriveAfty(elemental)), undefined);
const grupoElemental = dadosElementais(deriveAfty(elemental, { lutadorEcl: { furia: 2, furiaAprimoramentos: ["furia_elemental"] } }));
confere([grupoElemental?.dados, grupoElemental?.faces, grupoElemental?.tipoDano], [1, 12, "queimante"]);

const armasDoLutador = ecl(17, ["enigma_do_aco", "quebrando_tudo", "golpe_concentrado", "caminho_da_mao_armada"].map(id));
armasDoLutador.equipamentos.itens = [
  { uid: "mundana", tipo: "arma", refId: "arm_espada_curta", equipado: true, qtd: 1 },
  { uid: "amaldicoada", tipo: "arma", refId: "arm_bastao", equipado: true, qtd: 1, fa: { grau: "quarto" } },
];
armasDoLutador.especializacaoConfig.lutadorMaoArmada = ["arm_espada_curta"];
const danoArmado = deriveAfty(armasDoLutador, { lutadorEcl: { objetoImprovisado: "mundana" } }).dano;
const armaMundana = danoArmado.entradas.find((l) => l.chaveArma === "mundana");
const armaAmaldicoada = danoArmado.entradas.find((l) => l.chaveArma === "amaldicoada");
confere(armaMundana?.partesAcerto.find((p) => p.label === "Enigma do Aço")?.valor, 3);
confere(armaMundana?.partes.find((p) => p.label === "Enigma do Aço")?.texto, "2d8");
confere(armaMundana?.partes.find((p) => p.label === "Quebrando Tudo")?.texto, "1d6");
confere(armaMundana?.propriedades.some((p) => p.id === "marcial"), true);
confere(armaAmaldicoada?.partes.some((p) => p.label === "Enigma do Aço"), false);
confere(armaMundana?.maoArmada, true);
confere(armaMundana?.partes.find((p) => p.label === "Caminho da Mão Armada")?.texto, "2d12");

const sequencia = deriveAfty(ecl(17, [id("sequencia_defensiva")]), { lutadorEcl: { defensiva: { Rival: 2 } } });
confere(sequencia.habilidades.lutadorEcl.defesasPorAlvo.Rival - sequencia.defesa, 4);
const fimDaSequencia = iniciarTurnoEspecializacao({ ...emCena, lutadorEcl: { defensiva: { Rival: 2 } } }, sequencia);
confere(fimDaSequencia.lutadorEcl.defensiva, {});

const empurrar = (n, poderes) => manobra(deriveAfty(ecl(n, poderes.map(id))), "empurrar").distancia;
confere(empurrar(13, ["lutador_de_chao", "potencia_superior"]), 4.5);
confere(empurrar(12, ["lutador_de_chao", "potencia_superior"]), 1.5);
confere(empurrar(13, ["potencia_superior"]), 1.5, "Potência Superior exige Lutador de Chão");

const fichaDanca = ecl(11, [id("danca_marcial")]);
fichaDanca.pericias = { acrobacia: "treinado", performance: "treinado" };
const semDanca = deriveAfty(fichaDanca);
const comDanca = deriveAfty(fichaDanca, { lutadorEcl: { danca: 5 } });
confere(manobra(comDanca, "fintar").executar - manobra(semDanca, "fintar").executar, 4);
confere(manobra(comDanca, "fintar").partesExecutar.find((p) => p.label === "Dança Marcial")?.valor, 4);
confere(manobra(comDanca, "provocar").executar, manobra(semDanca, "provocar").executar);
confere(comDanca.testes.pericias.find((p) => p.id === "enganacao").bonus,
  semDanca.testes.pericias.find((p) => p.id === "enganacao").bonus);

const fichaFuriaFria = ecl(9, ["furia", "furia_raivosa", "furia_fria"].map(id));
fichaFuriaFria.pericias = { atletismo: "treinado", sobrevivencia: "treinado" };
fichaFuriaFria.resistenciasProf = { vontade: "treinado" };
const estadoFuriaFria = { furia: 3, furiaAprimoramentos: ["furia_raivosa", "furia_fria"] };
const furiaFria = deriveAfty(fichaFuriaFria, { lutadorEcl: estadoFuriaFria });
confere(margemDesarmada(furiaFria), margemDesarmada(deriveAfty(fichaFuriaFria)) - 1);
confere(margemDesarmada(deriveAfty({ ...fichaFuriaFria,
  habilidades: fichaFuriaFria.habilidades.filter((chave) => chave !== id("furia_raivosa")),
}, { lutadorEcl: estadoFuriaFria })), margemDesarmada(deriveAfty(fichaFuriaFria)));

const furiaAtiva = ecl(26, [id("furia"), id("furia_titanica"), id("rigidez_selvagem"), id("alma_de_bronze"), id("corpo_supremo"), id("convencido")]);
const semFuria = deriveAfty(furiaAtiva);
const emFuria = deriveAfty(furiaAtiva, { lutadorEcl: { furia: 7, furiaIntensidade: 1, furiaAprimoramentos: ["rigidez_selvagem", "furia_titanica"] } });
confere(emFuria.rdGeral - semFuria.rdGeral, 18, "Rigidez Selvagem cresce independentemente de Titânica");
confere(emFuria.rdFisico, 10, "Corpo Supremo");
confere(emFuria.defesa - semFuria.defesa, 5, "A Defesa de Rigidez soma ao Corpo Supremo");
confere(emFuria.dano.entradas.find((linha) => linha.id === "basico")?.partes.find((fonte) => fonte.label === "Fúria")?.valor, 48);
confere(emFuria.habilidades.lutadorEcl.trMedo, 3);
confere(deriveAfty(ecl(5, [id("supersticao")])).habilidades.lutadorEcl.rdContraFeitico, 5);
const fortalecido = deriveAfty(ecl(13, [id("sarado"), id("corpo_calejado")]));
confere(fortalecido.partes.hp.find((fonte) => fonte.label === "Sarado")?.valor, 4);
confere(fortalecido.partes.hp.find((fonte) => fonte.label === "Corpo Calejado")?.valor, 20);
const habilidadesFuria = { efetivas: [id("furia")] };
for (const [nivel, maxima, dano] of [[2, 1, 6], [5, 1, 6], [6, 2, 9], [13, 3, 12], [14, 4, 15], [26, 7, 24], [30, 8, 27]]) {
  const config = configuraFuria({ habilidades: { ...habilidadesFuria, lutadorEcl: { nivel } } }, { intensidade: 99 });
  confere([config.intensidade, config.custo], [maxima, 2 + maxima]);
  const estado = variaveisCombateLutador({ furia: config.custo, furiaIntensidade: config.intensidade }, habilidadesFuria, nivel);
  confere([estado.ecl_lut_furia_dano, estado.ecl_lut_furia_acerto], [dano, maxima]);
}
const furiaComOpcionais = deriveAfty(ecl(17, ["furia", "furia_da_savana", "arremesso_violento", "furia_bestial"].map(id)));
confere(configuraFuria(furiaComOpcionais), { intensidade: 0, maxima: 4, custo: 2, ativos: ["furia_da_savana"] });
confere(configuraFuria(furiaComOpcionais, { aprimoramentos: ["arremesso_violento", "furia_bestial", "rigidez_selvagem"] }),
  { intensidade: 0, maxima: 4, custo: 6, ativos: ["furia_da_savana", "arremesso_violento", "furia_bestial"] });
confere(configuraFuria(furiaComOpcionais, { intensidade: 2, aprimoramentos: ["arremesso_violento", "furia_da_savana"] }),
  { intensidade: 2, maxima: 4, custo: 6, ativos: ["furia_da_savana", "arremesso_violento"] });
confere(configuraFuria(furiaFria, { aprimoramentos: ["furia_fria"] }).ativos, ["furia_raivosa", "furia_fria"]);
const lutaRaivosa = deriveAfty(ecl(5, ["furia", "furia_raivosa", "alma_de_bronze"].map(id)));
const rodando = normalizaSessao({
  rodada: 1, hpAtual: 15, peAtual: 3, pvTempFontes: { "Alma de Bronze": 5 }, lutadorEcl: { furia: 2, furiaAprimoramentos: ["alma_de_bronze", "furia_raivosa"] },
}, lutaRaivosa);
const estadoNaVirada = (s) => proximaRodada(s, lutaRaivosa).sessao;
const movimentoGasto = gastaAcao({ ...rodando, peAtual: 0 }, lutaRaivosa, "movimento").sessao;
const testeMesa = comModoMesa({ ...movimentoGasto, combate: {} });
const operacaoMesa = { id: "efeito-mesa", acao: "movimento", emCombate: true, custo: { pe: 2 }, cobranca: "confirmada",
  limite: { por: "rodada", max: 1 }, duracao: { rodadas: 1 }, efeitos: [{ tipo: "buff", canal: "defesa", expr: "3" }] };
const pedidoMesa = { opId: "modo-mesa-ligar", registraAcao: true };
confere(usa(movimentoGasto, lutaRaivosa, operacaoMesa, pedidoMesa).aplicado, false);
const efeitoMesa = usa(testeMesa, lutaRaivosa, operacaoMesa, pedidoMesa);
confere([efeitoMesa.aplicado, efeitoMesa.custo.pe.cobrado, efeitoMesa.sessao.peAtual], [true, 0, 0]);
confere(efeitoMesa.sessao.uso.acoes, movimentoGasto.uso.acoes);
confere(efeitoMesa.sessao.usos, movimentoGasto.usos);
confere(efeitoMesa.sessao.buffs.some((buff) => buff.expr === "3"), true);
confere(usa(efeitoMesa.sessao, lutaRaivosa, operacaoMesa, pedidoMesa).repetida, true);
const rodadaMesa = proximaRodada(efeitoMesa.sessao, lutaRaivosa).sessao;
confere([rodadaMesa.rodada, rodadaMesa.lutadorEcl.furia, rodadaMesa.buffs.length],
  [efeitoMesa.sessao.rodada, 2, efeitoMesa.sessao.buffs.length]);
const encerradoMesa = encerraUso(rodadaMesa, lutaRaivosa, operacaoMesa.id, { opId: "modo-mesa-encerrar" });
confere(encerradoMesa.aplicado, true);
confere(usa(encerradoMesa.sessao, lutaRaivosa, operacaoMesa, { ...pedidoMesa, opId: "modo-mesa-repetir" }).aplicado, true);
confere(gastaPe(comModoMesa({ ...rodando, peAtual: 3 }), 2, { manual: true }).peAtual, 1);
const feridoNaMesa = aplicaDano(testeMesa, 6, lutaRaivosa);
confere([feridoNaMesa.hpAtual, aplicaCura(feridoNaMesa, 2, lutaRaivosa.hp).hpAtual], [14, 16]);
const guardaNaMesa = renovaGuarda({ ...rodadaMesa, guardaGolpes: 2 }, { guarda: { ativa: true, vidaMax: 12 } });
confere([guardaNaMesa.guardaGolpes, guardaNaMesa.pvTempFontes["Guarda Inabalável"], guardaNaMesa.rodada], [0, 12, rodadaMesa.rodada]);
confere(usandoEmMesa(semModoMesa(testeMesa)), false);
confere(defineCondicoes(testeMesa, ["Caído"]).condicoes, []);
confere(defineCondicoes(testeMesa, ["Caído"], { manual: true }).condicoes, ["Caído"]);
const puloMesa = iniciaPulo(testeMesa, lutaRaivosa, { direcao: "horizontal", pericia: "atletismo", emSeuTurno: true, rng: () => 0 }, { opId: "modo-mesa-pular" });
confere(puloMesa.aplicado, true);
const pousoMesa = concluiPulo(puloMesa.sessao, lutaRaivosa, { puloId: puloMesa.rolagem.id }, { opId: "modo-mesa-pousar" });
confere([pousoMesa.aplicado, pousoMesa.caiu, pousoMesa.sessao.condicoes], [true, true, []]);
const dojo = deriveAfty(ecl(5, [id("golpe_concentrado")]));
const dojoSessao = { ...rodando, lutadorEcl: { golpeConcentrado: true } };
const linhaDojo = dojo.dano.entradas.find((linha) => linha.id === "basico");
const danoDojo = { tipo: "dano", linhaArma: linhaDojo, grupos: linhaDojo.gruposDano };
const primeiroDojo = prepararRolagemEspecializacao(danoDojo, dojoSessao, dojo);
confere(primeiroDojo.grupos.at(-1).faces, 8);
const usouDojo = registrarAtaqueEspecializacao(dojoSessao, primeiroDojo, dojo);
confere(prepararRolagemEspecializacao(danoDojo, usouDojo, dojo).golpeConcentradoLutador, undefined);
const usouDojoMesa = registrarAtaqueEspecializacao(comModoMesa(dojoSessao), primeiroDojo, dojo);
confere(usouDojoMesa.lutadorEcl.golpeConcentradoTurno, undefined);
confere(usouDojoMesa.lutadorEcl.golpeConcentradoDisponivel, false);
confere(estadoNaVirada(rodando).lutadorEcl.furia, 0);
confere(estadoNaVirada(rodando).pvTempFontes["Alma de Bronze"], undefined);
const fezAtaque = registrarAtaqueEspecializacao(rodando, { tipo: "teste", linhaArma: { id: "basico" } }, lutaRaivosa);
confere(estadoNaVirada(fezAtaque).lutadorEcl.furia, 2);
confere(estadoNaVirada(estadoNaVirada(fezAtaque)).lutadorEcl.furia, 0);
confere(registrarAtaqueEspecializacao(rodando, { tipo: "teste", periciaId: "atletismo" }, lutaRaivosa), rodando);
const erro = { acertou: false };
confere(estadoNaVirada(registraAtaqueRealizado(rodando, lutaRaivosa, erro, { opId: "feito" }).sessao).lutadorEcl.furia, 2);
confere(estadoNaVirada(registraAtaqueRecebido(rodando, lutaRaivosa, erro, { opId: "recebido" }).sessao).lutadorEcl.furia, 2);
confere(estadoNaVirada(aplicaDano(rodando, 1, lutaRaivosa)).lutadorEcl.furia, 2);
confere(estadoNaVirada(aplicaDano(rodando, 1, lutaRaivosa, { hostil: false })).lutadorEcl.furia, 0);
const efeitoHostil = aplicaDanoRecebido(rodando, lutaRaivosa,
  { total: 1, tipo: "im", reducaoReacao: 10 }, { opId: "efeito-hostil" });
confere(efeitoHostil.calculo.final, 0);
confere(estadoNaVirada(efeitoHostil.sessao).lutadorEcl.furia, 2);
const auto = { ...rodando, lutadorEcl: { ...rodando.lutadorEcl, manterFuriaRaivosa: true } };
confere(estadoNaVirada(auto).peAtual, 2);
confere(estadoNaVirada(auto).lutadorEcl.furia, 2);
confere(estadoNaVirada(auto).lutadorEcl.manterFuriaRaivosa, false);
confere(estadoNaVirada({ ...auto, peAtual: 0 }).lutadorEcl.furia, 0);
confere(estadoNaVirada(registrarAtaqueEspecializacao(auto, { tipo: "teste", tipoTeste: "ataque" }, lutaRaivosa)).peAtual, 3);
const sessaoFria = { ...rodando, lutadorEcl: estadoFuriaFria };
confere(proximaRodada(sessaoFria, furiaFria).sessao.lutadorEcl.furia, 3);
const furtividade = { tipo: "teste", periciaId: "furtividade" };
const conjuracao = { tipo: "dano", feiticoId: "exemplo" };
confere(prepararRolagemEspecializacao(furtividade, rodando, lutaRaivosa), null);
confere(prepararRolagemEspecializacao(conjuracao, rodando, lutaRaivosa), null);
confere(prepararRolagemEspecializacao(furtividade, sessaoFria, furiaFria), furtividade);
confere(prepararRolagemEspecializacao(conjuracao, sessaoFria, furiaFria), conjuracao);
confere([1, 4, 5, 8, 9, 13, 17, 26].map(limiteCombinacoesDoLutador), [1, 1, 2, 2, 3, 4, 5, 5]);
confere([2, 5, 9, 13, 17].map((n) => pvAlmaDeBronze(n, 3)), [13, 13, 18, 23, 28]);
confere(pvAlmaDeBronze(17, 8), 33);
confere(pvAlmaDeBronze(5, -1), 9);
const logica = { efetivas: [id("logica_alcoolica")] };
confere(variaveisCombateLutador({ logicaAlcoolica: 1 }, logica, 5).ecl_lut_logica_dano, 3);
confere(variaveisCombateLutador({ logicaAlcoolica: 3 }, logica, 9).ecl_lut_logica_movimento, 4.5);
confere(variaveisCombateLutador({ logicaAlcoolica: 4 }, logica, 17).ecl_lut_logica_defesa, 5);
const cdMahou = ["palma_mistica", "punho_dos_feiticos", "esplendor_vitorioso_inigualavel"];
confere(bonusCdMahou({ habilidades: { efetivas: cdMahou.map(id) } }, cdMahou), 5);
confere(bonusCdMahou({ habilidades: { efetivas: [id("palma_mistica")] } }, cdMahou), 2);
const bruto = { lutadorEcl: { furia: 3 }, pvTempFontes: { "Alma de Bronze": 5, outra: 2 } };
confere(encerrarFuriaLutador(bruto).pvTempFontes, { outra: 2 });
const persistente = { ...bruto, lutadorEcl: { ...bruto.lutadorEcl, bronzeNaCena: true, golesGastos: 2 },
  peTempFontes: { "Confiança dos Ringues": 4, outra: 2 } };
confere(encerrarFuriaLutador(persistente).pvTempFontes, { outra: 2 });
const novaCena = encerrarCenaLutador(persistente);
confere(novaCena.lutadorEcl, { golesGastos: 2 });
confere(novaCena.pvTempFontes, { outra: 2 });
confere(novaCena.peTempFontes, { outra: 2 });
confere(pvTemporarioLutador(bruto.pvTempFontes, "Aquecimento", 7), { Aquecimento: 7, outra: 2 });
const poderesBarbaro = ["furia", "alma_de_bronze", "espirito_inquebravel", "rigidez_selvagem", "furia_implacavel",
  "furia_indomavel", "revide", "furia_titanica"];
const barbaro = ecl(17, poderesBarbaro.map(id));
const estadoBarbaro = { furia: 6, furiaIntensidade: 0, furiaAprimoramentos: poderesBarbaro.slice(1),
  bronzeMaximo: 50, usarIndomavel: true };
const derivadoBarbaro = (vidaAtual) => deriveAfty(barbaro, { lutadorEcl: estadoBarbaro, vidaAtual });
const barbaroComVidaBaixa = derivadoBarbaro(5);
const encontraDano = (d, label) => d.dano.entradas.find((l) => l.id === "basico").partes.find((p) => p.label === label)?.valor;
const furiaAutomatica = configuraFuria(barbaroComVidaBaixa);
confere(furiaAutomatica, { custo: 2, intensidade: 0, maxima: 4,
  ativos: ["alma_de_bronze", "espirito_inquebravel", "revide", "furia_titanica", "furia_implacavel", "furia_indomavel"] });
const barbaroSemOpcionais = deriveAfty(barbaro, { vidaAtual: 5, lutadorEcl: {
  furia: furiaAutomatica.custo, furiaIntensidade: furiaAutomatica.intensidade, furiaAprimoramentos: furiaAutomatica.ativos,
} });
confere([encontraDano(barbaroSemOpcionais, "Fúria"), encontraDano(barbaroSemOpcionais, "Fúria Indomável")], [30, 15]);
confere(barbaroComVidaBaixa.habilidades.inacessiveis?.includes(id("furia_indomavel")) ?? false, false);
confere(encontraDano(barbaroComVidaBaixa, "Fúria"), 30);
confere(encontraDano(barbaroComVidaBaixa, "Fúria Indomável"), 15);
confere(encontraDano(derivadoBarbaro(barbaroComVidaBaixa.hp), "Fúria Indomável"), undefined);
const sessaoBarbaro = normalizaSessao({ hpAtual: 5, rodada: 2, peAtual: 12, lutadorEcl: estadoBarbaro }, barbaroComVidaBaixa);
const implacavel = recuperaBronzeImplacavel({ ...sessaoBarbaro, pvTempFontes: { "Alma de Bronze": 15 } }, barbaroComVidaBaixa);
confere(implacavel.pvTempFontes["Alma de Bronze"], 40);
confere(recuperaBronzeImplacavel(implacavel, barbaroComVidaBaixa), implacavel);
const golpeFatal = barbaroComVidaBaixa.hp + 6;
const indomavel = aplicaDano(sessaoBarbaro, golpeFatal, barbaroComVidaBaixa);
confere([indomavel.hpAtual, indomavel.peAtual, indomavel.vital.estado, indomavel.usos[CHAVE_INDOMAVEL]], [1, 9, "vivo", 1]);
confere(aplicaDano(indomavel, golpeFatal, barbaroComVidaBaixa).vital.estado, "morto");
confere(aplicaDano(sessaoBarbaro, golpeFatal, barbaroComVidaBaixa, { hostil: false }).vital.estado, "morto");
confere(aplicaDano({ ...sessaoBarbaro, peAtual: 2 }, golpeFatal, barbaroComVidaBaixa).vital.estado, "morto");
confere(encerrarCenaLutador(indomavel).usos[CHAVE_INDOMAVEL], undefined);
const ataqueRevide = barbaroComVidaBaixa.dano.entradas.find((l) => l.id === "basico");
confere(executaRevideEcl(sessaoBarbaro, barbaroComVidaBaixa, ataqueRevide, false), sessaoBarbaro);
const revide = executaRevideEcl(sessaoBarbaro, barbaroComVidaBaixa, ataqueRevide, true);
confere([revide.peAtual, revide.especializacaoSessao.reacoesGastas, revide.combatenteEcl?.acaoAtacar], [10, 1, undefined]);
confere(executaRevideEcl(revide, barbaroComVidaBaixa, ataqueRevide, true), revide);
const fora = deriveAfty(ficha(10, [id("furia"), "lut_aparar_ataque"]));
confere(fora.habilidades.efetivas.includes(id("furia")), false, "Poder de Eclesiastes fora da edição");
confere(fora.habilidades.efetivas.includes("lut_aparar_ataque"), true, "Poder antigo preservado fora da edição");
const antes = ecl(9, ["lut_aparar_ataque", "lut_brutalidade", "lut_corpo_treinado", "lut_aparar_ataque"]);
const migrada = migrarLutadorEcl(antes);
confere(migrada.habilidades, [id("aparar_ataque")]);
confere(migrada.especializacaoConfig.lutadorPoderesAnteriores, ["lut_brutalidade"]);
confere(migrarLutadorEcl(migrada) === migrada, true);

const entradasDistincao = ["golpe_concentrado", "felicidade_engarrafada", "palma_mistica"].map(id);
const velhaDistincao = { ...ecl(2), especializacaoConfig: { lutadorPerfil: "bebado", lutadorDistincao: "bebado" } };
confere(deriveAfty(velhaDistincao).habilidades.efetivas.includes(id("felicidade_engarrafada")), false,
  "A distinção antiga não concede um poder que agora é escolhido");
for (const nivel of [1, 2]) {
  const lutador = deriveAfty(ecl(nivel, entradasDistincao.slice(1))).habilidades;
  confere(lutador.efetivas.filter((chave) => entradasDistincao.includes(chave)), nivel === 2 ? entradasDistincao.slice(1) : []);
  if (nivel === 2) confere(lutador.exclusivasLutadorUsadas, 1);
}
const idLogica = id("logica_alcoolica");
const fichaLogica = { ...ecl(2, [id("felicidade_engarrafada"), idLogica]), trDaClasse: ["fortitude"] };
const logicaDerivada = deriveAfty(fichaLogica);
const acessoLogica = avaliarAcessoHabilidade(getHabilidade(idLogica), {
  ficha: fichaLogica, niveisPorEspec: logicaDerivada.habilidades.niveisPorEspec,
  escolhidas: logicaDerivada.habilidades.canonicas,
  resistenciaProf: logicaDerivada.resistenciaProf,
});
confere(acessoLogica.ok, true, "Lógica Alcoólica aceita o treino desarmado do jogador sem arma equipada");
confere(acessoLogica.extras.find((r) => r.label === "Proficiência em Ataques Desarmados"),
  { ok: true, verificavel: true, label: "Proficiência em Ataques Desarmados" });
confere(logicaDerivada.habilidades.inacessiveis.includes(idLogica), false);
confere(deriveAfty({ ...fichaLogica, trDaClasse: ["reflexos"] }).habilidades.inacessiveis.includes(idLogica),
  true, "Lógica Alcoólica continua exigindo Fortitude");
confere(deriveAfty({ ...fichaLogica, habilidades: [idLogica] }).habilidades.inacessiveis.includes(idLogica),
  true, "Lógica Alcoólica continua exigindo Felicidade Engarrafada");
const multiclasses = ecl(7, [...entradasDistincao, "ecl_cmb_c043"]);
multiclasses.especializacoes = [{ id: "lutador", nivel: 5 }, { id: "combatente", nivel: 2 }];
const poderesMulticlasses = deriveAfty(multiclasses).habilidades.efetivas;
confere([...entradasDistincao, "ecl_cmb_c043"].every((chave) => poderesMulticlasses.includes(chave)), true,
  "As quatro distinções podem coexistir na mesma ficha");

for (const [chave, entrada, requisito] of [
  ["caminho_da_mao_armada", "golpe_concentrado", null],
  ["bafo_de_troll", "felicidade_engarrafada", "logica_alcoolica"],
  ["punho_dos_feiticos", "palma_mistica", "mahou_jutsu"],
]) {
  const acesso = (poderes) => avaliarAcessoHabilidade(getHabilidade(id(chave)), {
    ficha: ecl(9), niveisPorEspec: { lutador: 9 }, escolhidas: poderes.filter(Boolean).map(id),
  }).ok;
  confere(acesso([requisito]), false);
  confere(acesso([entrada, requisito]), true);
}

const almaFicha = ecl(9, [id("furia"), id("sarado"), id("golpe_concentrado")]);
const alma = resolveHabilidades(almaFicha, [{ id: "combatente", nivel: 9 }], 0, 4, 0, 0,
  { nd: 9, almaLivreEspecializacao: "lutador", sistema: "player" });
confere(alma.efetivas.filter((chave) => chave.startsWith("ecl_lut_")), [id("furia")], "Alma Livre concede um poder compatível");
const comboAlma = id("combinacao_boca_do_estomago");
const classeAtual = [{ id: "combatente", nivel: 9 }, { id: "lutador", nivel: 3 }];
const escolhasAlma = { [ALMA_LIVRE_TALENTO_ID]: ["tal_alma_livre_esp_lutador"] };
const lote = { ...ecl(12), especializacaoConfig: { lutadorAlmaLivrePoder: comboAlma } };
const opcoesAlma = { nd: 12, almaLivreEspecializacao: "lutador", sistema: "player" };
confere(resolveEscolhasTalento([ALMA_LIVRE_TALENTO_ID], escolhasAlma, 12, classeAtual, { ficha: lote }).mapa,
  escolhasAlma);
confere(resolveEscolhasTalento([ALMA_LIVRE_TALENTO_ID], escolhasAlma, 12, classeAtual, { ficha: ficha(12) }).mapa,
  { [ALMA_LIVRE_TALENTO_ID]: [] });
const comAlmaEClasse = resolveHabilidades(lote, classeAtual, 0, 4, 3, 0, opcoesAlma);
confere(comAlmaEClasse.almaLivre.habilidadeId, comboAlma);
confere(comAlmaEClasse.efetivas.includes(comboAlma), true);
confere(limiteCombinacoesDaFicha(3, comAlmaEClasse), 2);
confere(limiteCombinacoesDaFicha(13, comAlmaEClasse), 4);
confere(comAlmaEClasse.gastosHabilidade, 1);
const duplicada = resolveHabilidades({ ...lote, habilidades: [comboAlma] }, classeAtual, 0, 4, 3, 0, opcoesAlma);
confere(duplicada.gastosHabilidade, 1);
confere(duplicada.almaLivre.habilidadeId, null);
const furiaDeAlma = resolveHabilidades({ ...lote, habilidades: [id("alma_de_bronze")],
  especializacaoConfig: { lutadorAlmaLivrePoder: id("furia") } }, classeAtual, 0, 4, 3, 0, opcoesAlma);
confere(furiaDeAlma.efetivas.includes(id("alma_de_bronze")), false);
confere(variaveisCombateLutador({ furia: 4 }, furiaDeAlma, 13).ecl_lut_furia, 2);
confere(variaveisCombateLutador({ furia: 4 }, furiaDeAlma, 13).ecl_lut_furia_dano, 6);
confere(variaveisCombateLutador({ furia: 4 }, furiaDeAlma, 13).ecl_lut_furia_acerto, 0);
confere(avaliarAcessoHabilidade(getHabilidade(id("sarado")), { ficha: almaFicha, bt: 4,
  niveisPorEspec: { lutador: 2 }, attrEff: { forca: 17 } }).ok, false);

const lutador = deriveAfty(ecl(13, [id("combinacao_boca_do_estomago")]));
const chave = "combinacao_boca_do_estomago";
const armada = iniciarCombinacao({}, lutador, chave, "um");
confere(armada.pendente.antes, 0);
confere(iniciarCombinacao(armada, lutador, chave, "dois"), null);
const resultado = resultadoDaCombinacao(armada, lutador, true);
confere(resultado.alvos.um.contagem, 1);
const repetida = iniciarCombinacao({ alvos: { um: { contagem: 4 } } }, lutador, chave, "um");
confere(resultadoDaCombinacao(repetida, lutador, true).ultimaCombinacao, { dano: 8 });
const perfilCombo = { habilidades: { lutadorEcl: { nivel: 17 },
  efetivas: [chave, "ritmo_ininterrupto", "sequencia_perfeita"].map(id) } };
const noTeto = iniciarCombinacao({ alvos: { um: { contagem: 5 } } }, perfilCombo, chave, "um");
const finalizada = resultadoDaCombinacao(noTeto, perfilCombo, true, "sequencia");
confere(finalizada.ultimaCombinacao, { dano: 10, dadosImpacto: 10 });
confere(finalizada.alvos.um.contagem, 0);
const preservada = resultadoDaCombinacao(noTeto, perfilCombo, false, "ritmo");
confere(virarRodadaLutador({ lutadorEcl: preservada }, perfilCombo).alvos.um.contagem, 5);
confere(virarRodadaLutador({ lutadorEcl: virarRodadaLutador({ lutadorEcl: resultado }) }).alvos, {});

console.log(`TODOS OS ${total} ASSERTS PASSARAM`);

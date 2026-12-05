import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";

register(
  'data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}',
  import.meta.url,
);

const pasta = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(pasta + "afty-derive.js");
const { createBlankAfty } = await import(pasta + "afty-schema.js");
const { aplicarAddons, normalizarPacote, validarPacote } = await import(pasta + "afty-addons.js");
const { hidratarFicha } = await import(pasta + "afty-addons-compostos.js");
const { escolherAdaptacaoMecanica, escolherAdaptacaoNarrativa, girarAdaptacao, guardarAdaptacao, marcarDificuldadeDeAcerto,
  resetarAdaptacao, vagasParaGuardarAdaptacao } = await import(pasta + "afty-adaptacao.js");
const { funcionamentosDaFicha } = await import(pasta + "afty-schema.js");
const { resolveOrigemAttrBonus } = await import(pasta + "afty-origens.js");
const { conteudoDaFicha } = await import(pasta + "ficha/ficha-conteudo.js");
const { usaForcarGiro } = await import(pasta + "ficha/ficha-mahoraga.js");
const { gastaAcao } = await import(pasta + "ficha/ficha-acoes.js");
const { FORCAR_GIRO } = await import("../src/systems/eclesiastes/mahoraga.js");
const { calcularAdaptacaoMecanicaEcl } = await import("../src/systems/eclesiastes/feiticos/adaptacao.js");
const { criarFeiticoEcl, criarAuxiliarEcl, criarRequisitoEcl } = await import("../src/systems/eclesiastes/feiticos/modelo.js");
const { estadoDoPassivoEcl } = await import("../src/systems/eclesiastes/feiticos/motor.js");
const { habilidadeLutadorEcl } = await import("../src/systems/eclesiastes/lutador/catalogo.js");
const { opcoesDeriveDaSessao } = await import(pasta + "ficha/ficha-opcoes-derive.js");
const { aplicaDanoRecebido } = await import(pasta + "ficha/ficha-dano-recebido.js");
const {
  aparaSessao, aplicaCura, aplicaDano, darPvTemporarioManual, iniciaCombate, iniciaTurnoFicha,
  normalizaSessao, proximaRodada, recargaDe, sessaoEmBranco,
} = await import(pasta + "ficha/ficha-sessao.js");

const pacote = normalizarPacote(JSON.parse(readFileSync(new URL("../addons/ciclo-adaptacao-mahoraga.json", import.meta.url), "utf8")));
let ok = 0;
const t = (mensagem, recebido, esperado) => {
  assert.deepEqual(recebido, esperado, mensagem);
  ok += 1;
};
t("Lia é um pacote válido", validarPacote(pacote), []);
t("Nome do pacote", pacote.nome, "Lia");
aplicarAddons([pacote]);
const claId = `${pacote.id}:cla_vaticano`;
const talentoId = `${pacote.id}:tal_cura_perfeita`;
const ficha = (rulesVersion = "afty", nd = 20) => ({
  ...createBlankAfty(), rulesVersion, edicaoDeRegras: "eclesiastes", addons: [pacote],
  core: { ...createBlankAfty().core, nd, origem: { id: "herdado", cla: claId } },
  aptidoesAmaldicoadas: ["energia_reversa"],
  aptidoes: { ...createBlankAfty().aptidoes, er: 2 },
  feiticosEcl: [
    { id: "curar", nome: "Curar", nd: 5, cura: { dados: 5 } },
    { id: "vampirico", nome: "Vampírico", nd: 5, dano: { dados: 5, tipo: "im", vampirico: true } },
    { id: "continua", nome: "Cura Contínua", nd: 8, cura: { dados: 5, continuo: true, duracaoContinuo: "duradouro" } },
    { id: "grupo", nome: "Cura do Grupo", nd: 8, cura: { dados: 5 }, multiplos: { ativo: true, alvos: 2 } },
    { id: "misto", nome: "Cura e Dano", nd: 8, dano: { dados: 1, tipo: "im" }, cura: { dados: 2 } },
  ],
});

for (const sistema of ["afty", "player"]) {
  const base = ficha(sistema, 8);
  const perfeita = { ...base, talentos: [talentoId] };
  const dBase = deriveAfty(base);
  const dPerfeita = deriveAfty(perfeita);
  const semOrigem = deriveAfty({ ...perfeita, core: { ...base.core, origem: { id: "inato" } } });
  const abaixo = deriveAfty({ ...perfeita, core: { ...base.core, nd: 7 } });
  const rolagem = (d, id = "curar") => d.feiticos.lista.find((l) => l.id === id)?.rolagens?.[0];
  t(`${sistema}: o clã Vaticano dá os atributos fixos`, [dBase.attrEff.constituicao - semOrigem.attrEff.constituicao,
    dBase.attrEff.sabedoria - semOrigem.attrEff.sabedoria], [1, 2]);
  t(`${sistema}: treinamentos`, ["teologia", "ocultismo"].map((id) => dBase.testes.pericias.find((p) => p.id === id)?.prof), ["treinado", "treinado"]);
  t(`${sistema}: talento não é concedido pela origem`, dBase.talentos.escolhidas.includes(talentoId), false);
  t(`${sistema}: Cura Perfeita exige nível 8`, abaixo.talentos.inacessiveis.includes(talentoId), true);
  t(`${sistema}: Cura Perfeita exige a origem`, semOrigem.talentos.inacessiveis.includes(talentoId), true);
  const outroHerdado = deriveAfty({ ...perfeita, core: { ...base.core, origem: { id: "herdado", cla: "cla_gojo" } } });
  t(`${sistema}: Cura Perfeita exige o clã Vaticano`, outroHerdado.talentos.inacessiveis.includes(talentoId), true);
  t(`${sistema}: talento concede um nível de Energia Reversa`, dPerfeita.aptidao.concedido.er, 1);
  t(`${sistema}: bônus de cura de Feitiço usa apenas dados de cura`, [rolagem(dBase)?.fixo, rolagem(dPerfeita)?.fixo], [5, 10]);
  t(`${sistema}: dados de dano vampírico não recebem Aprimorar Cura`, rolagem(dPerfeita, "vampirico")?.fixo ?? 0, 0);
  const soTemporaria = deriveAfty({ ...perfeita, aptidoesAmaldicoadas: [] });
  t(`${sistema}: Aprimorar Cura se aplica a PV recuperados`, rolagem(soTemporaria)?.fixo ?? 0, 0);
  const rolagens = (id) => dPerfeita.feiticos.lista.find((l) => l.id === id).rolagens;
  t(`${sistema}: Cura Contínua usa os dados do pulso`, rolagens("continua").map((r) => [r.dados, r.fixo]), [[5, 10], [2, 4]]);
  t(`${sistema}: o bônus acompanha a parcela de cada alvo`, rolagens("grupo").map((r) => [r.dados, r.fixo]), [[3, 6], [2, 4]]);
  t(`${sistema}: o bônus só alcança os dados de cura em Feitiço misto`, rolagens("misto").map((r) => [r.tom, r.fixo ?? 0]),
    [["dano", 0], ["cura", 4]]);
}

const criatura = ficha();
const comAlocacao = { ...criatura, core: { ...criatura.core, origem: {
  ...criatura.core.origem, bonusAtributos: { forca: 1 },
} } };
t("Cartão da Origem inclui os bônus fixos do clã sem repetir a alocação", resolveOrigemAttrBonus(comAlocacao, { soFixos: true }),
  { constituicao: 1, sabedoria: 2 });
t("O cálculo normal inclui os bônus fixos e a alocação", resolveOrigemAttrBonus(comAlocacao),
  { constituicao: 1, sabedoria: 2, forca: 1 });
const original = deriveAfty(criatura);
const d = { ...original, hp: 400, attrEff: { ...original.attrEff, constituicao: 10 }, mahoraga: { ...original.mahoraga, pvBase: 400 } };
const chave = d.mahoraga.chave;
t("Habilidades recebe o Funcionamento Básico do addon", funcionamentosDaFicha(criatura)
  .some((f) => f.nome === "Ciclo de Adaptação do Mahoraga" && f.descricao.includes("quinto Giro") && f.descricao.includes("ND Adaptativo")), true);
const legada = { ...criatura, core: { ...criatura.core, origem: { id: `${pacote.id}:santa_do_vaticano` } } };
t("Ficha antiga do Lia conserva o clã e os bônus ao atualizar o pacote", deriveAfty(legada).attrEff, original.attrEff);
const avulso = JSON.parse(readFileSync(new URL("../addons/herdado-vaticano.json", import.meta.url), "utf8"));
const pacoteAntigo = { ...pacote, versao: "1.0.0", acrescenta: {}, adaptacoes: [] };
const fichaAntiga = {
  ...ficha("afty", 6), addons: [pacoteAntigo, avulso], feiticosEcl: [],
  core: { ...ficha().core, nd: 6, origem: { id: "herdado", cla: `${avulso.id}:cla_vaticano`, bonusAtributos: { forca: 3 } } },
  attributes: { forca: 11, destreza: 13, constituicao: 17, inteligencia: 12, sabedoria: 13, presenca: 18 },
  attrNivel: { constituicao: 2 },
  talentos: [`${avulso.id}:tal_cura_perfeita`],
};
const migrada = hidratarFicha(fichaAntiga);
const migradaDerivada = deriveAfty(fichaAntiga);
const nomesIniciais = ["Gosto pela Luta", "Aprisionamento Reológico", "Resistência Adaptativa à Tração", "Policial"];
t("Atualiza a cópia do Lia e troca a referência do Vaticano avulso na ficha", [migrada.addons[0].versao, migrada.core.origem.cla, migrada.talentos],
  [pacote.versao, claId, [talentoId]]);
t("Os atributos efetivos da ficha antiga já incluem Vaticano", [migradaDerivada.attrEff.constituicao, migradaDerivada.attrEff.sabedoria,
  migradaDerivada.attrEff.forca], [20, 15, 11]);
t("A ficha antiga recebe as quatro adaptações diretamente", migradaDerivada.adaptacoesGuardadas.map((f) => f.nome), nomesIniciais);
t("Gosto pela Luta está disponível mesmo sem nível de Lutador", migradaDerivada.habilidades.inacessiveis.includes("ecl_lut_gosto_pela_luta"), false);
t("As quatro adaptações aparecem em Habilidades", nomesIniciais.every((nome) =>
  conteudoDaFicha(migrada, migradaDerivada).some((i) => i.nome === nome)), true);
t("Cada memória inicial ocupa uma vaga de Técnica", migradaDerivada.orcamentoHabilidades.proprioFeiticoUsado
  + migradaDerivada.orcamentoHabilidades.exclusivasUsadas, 4);
t("O Vaticano avulso continua usando os pontos livres em fichas sem o Lia", deriveAfty({ ...fichaAntiga, addons: [avulso] }).attrEff.forca, 14);
t("Hidratar de novo devolve a mesma ficha sem duplicar memórias", hidratarFicha(migrada), migrada);
const editada = JSON.parse(JSON.stringify({ ...migrada, feiticosEcl: migrada.feiticosEcl.slice(1) }));
t("Remover uma memória e salvar não faz a atualização recriá-la", hidratarFicha(editada).feiticosEcl.map((f) => f.nome), nomesIniciais.slice(1));
const parcialmenteGuardada = hidratarFicha({ ...fichaAntiga, feiticosEcl: [migrada.feiticosEcl[0]] });
t("Preserva a memória que já estava na ficha e só completa as que faltam", parcialmenteGuardada.feiticosEcl.map((f) => f.nome), nomesIniciais);

const jovem = { ...ficha("afty", 8), liaMemoriasIniciais: true, feiticosEcl: [], especializacoes: [] };
const antesDeGuardar = deriveAfty(jovem);
const comGosto = guardarAdaptacao([], antesDeGuardar, chave, "gosto_pela_luta");
t("Gosto pela Luta da sessão anterior é guardado no nível 13", comGosto[0]?.adaptacaoDaRoda.nivel, 13);
const salvo = { ...jovem, feiticosEcl: comGosto };
const memoria = deriveAfty(salvo);
t("Adaptação guardada consome uma única vaga de Técnica", vagasParaGuardarAdaptacao(antesDeGuardar.orcamentoHabilidades)
  - vagasParaGuardarAdaptacao(memoria.orcamentoHabilidades), 1);
t("Gosto pela Luta continua ativo acima do ND da ficha", memoria.efeitos.detalhes.filter((e) =>
  e.origem === "ecl_lut_gosto_pela_luta" && ["danoBonus", "bonusTR"].includes(e.canal)).map((e) => e.valor), [15, 3]);
t("Guardar Gosto pela Luta não concede nível de Lutador", memoria.especializacoes.escolhidas, antesDeGuardar.especializacoes.escolhidas);
const idGosto = "ecl_lut_gosto_pela_luta";
const bonusGosto = (derivado) => derivado.efeitos.detalhes.filter((e) => e.origem === idGosto && e.canal === "danoBonus").map((e) => e.valor);
const acima = { ...salvo, core: { ...salvo.core, nd: 20 } };
t("Lia acima de 13 ainda usa o nível-base da memória", bonusGosto(deriveAfty(acima)), [15]);
const comClasse = { ...acima, especializacoes: [{ id: "lutador", nivel: 17 }] };
t("Base adquirida pela classe vale uma vez com seu próprio nível", bonusGosto(deriveAfty(comClasse)), [20]);
t("Retirar a memória conserva o poder da classe", bonusGosto(deriveAfty({ ...comClasse, feiticosEcl: [] })), [20]);
t("A mesma habilidade não ocupa outra vaga", guardarAdaptacao(comGosto, memoria, chave, "gosto_pela_luta"), comGosto);
const restaurada = deriveAfty(JSON.parse(JSON.stringify(salvo)), opcoesDeriveDaSessao(resetarAdaptacao(sessaoEmBranco(memoria), chave)));
t("Adaptação guardada sobrevive ao reset e à exportação", restaurada.habilidades.efetivas.includes("ecl_lut_gosto_pela_luta"), true);
const comNarrativa = guardarAdaptacao(comGosto, memoria, chave, "policial");
t("Policial conserva a narrativa e não ganha habilidade mecânica", [comNarrativa.at(-1).nome,
  comNarrativa.at(-1).adaptacaoDaRoda.habilidadeId], ["Policial", ""]);
const fichaComNarrativa = { ...jovem, feiticosEcl: comNarrativa };
const itensGuardados = conteudoDaFicha(fichaComNarrativa, deriveAfty(fichaComNarrativa));
t("Habilidades lista uma vez cada adaptação guardada", ["Policial", "Gosto pela Luta"].map((nome) =>
  itensGuardados.filter((i) => i.nome === nome).length), [1, 1]);
const giroAoVivo = girarAdaptacao(sessaoEmBranco(antesDeGuardar), antesDeGuardar, chave);
const destaqueAoVivo = giroAoVivo.adaptacoes[chave].ganhos[0];
const noCombate = deriveAfty(jovem, opcoesDeriveDaSessao(giroAoVivo));
t("Habilidade recebida na luta pode ser guardada no nível do giro", guardarAdaptacao([], noCombate, chave, destaqueAoVivo.id)
  .map((f) => [f.adaptacaoDaRoda.habilidadeId, f.adaptacaoDaRoda.nivel]), [[destaqueAoVivo.habilidadeId, destaqueAoVivo.nivel]]);
const comRoda = (f, sessao) => deriveAfty({ ...f, combate: sessao.combate }, opcoesDeriveDaSessao(sessao));
let rodaNatural = marcarDificuldadeDeAcerto(giroAoVivo, chave, true);
let ganho13 = null;
for (let i = 0; i < 60 && !ganho13; i += 1) {
  rodaNatural = proximaRodada(rodaNatural, comRoda(jovem, rodaNatural)).sessao;
  ganho13 = rodaNatural.adaptacoes[chave].ganhos.find((g) => g.habilidadeId === idGosto);
}
t("Giro natural chega ao Gosto pela Luta canônico com Lia abaixo do nível 13", [ganho13?.habilidadeId, ganho13?.nivel],
  [idGosto, habilidadeLutadorEcl(idGosto).nivel]);
t("ND Adaptativo começa no ND real, esgota Passivas antes da primeira Ativa e sobe um por giro comum", [
  giroAoVivo.adaptacoes[chave].ndAdaptativo,
  rodaNatural.adaptacoes[chave].ganhos.find((g) => g.habilidadeId === "ecl_lut_furia")?.giro,
  rodaNatural.adaptacoes[chave].ganhos.filter((g) => g.ndAdaptativo).map((g) => [g.giro, g.ndAdaptativo]),
  ganho13.giro,
], [8, 6, [[7, 9], [11, 10], [12, 11], [13, 12], [14, 13]], 16]);
t("O quinto giro não aumenta o ND Adaptativo mesmo sem poderes elegíveis", rodaNatural.adaptacoes[chave].ganhos
  .filter((g) => g.giro % 5 === 0), []);
const dependenciasOlhar = rodaNatural.adaptacoes[chave].ganhos.filter((g) => g.alvoId === "ecl_cnj_cj091");
t("Os pré-requisitos de Olhar Preciso ocupam giros anteriores", dependenciasOlhar.map((g) => [g.giro, g.habilidadeId, g.requisito]), [
  [2, "ecl_cnj_cj089", true], [3, "ecl_cnj_cj010", true], [4, "ecl_cnj_cj091", false],
]);
t("Felicidade Engarrafada e Lógica Alcoólica não entram no ciclo", rodaNatural.concedido.some((c) =>
  ["ecl_lut_felicidade_engarrafada", "ecl_lut_logica_alcoolica"].includes(c.id)), false);
const ateEsgotar = (nd, sessao) => {
  let atual = sessao;
  while ((atual.adaptacoes[chave]?.giros ?? 0) < 6) atual = girarAdaptacao(atual, comRoda(nd, atual), chave);
  return atual;
};
const rodaSemRelato = ateEsgotar(jovem, giroAoVivo);
const giroSemRelato = girarAdaptacao(rodaSemRelato, comRoda(jovem, rodaSemRelato), chave);
t("Esgotar habilidades sem erro confirmado não eleva o ND Adaptativo", giroSemRelato.adaptacoes[chave].ndAdaptativo, 8);
const erro = { rotulo: "Ataque Confirmado", ts: rodaSemRelato.adaptacoes[chave].inicioEm + 1, ataque: { acertou: false } };
const rodaComErro = { ...rodaSemRelato, log: [erro] };
const giroComErro = girarAdaptacao(rodaComErro, comRoda(jovem, rodaComErro), chave);
t("Um erro confirmado ativa o aumento ao esgotar as opções", giroComErro.adaptacoes[chave].ndAdaptativo, 9);
const statsReaisDaRoda = (s) => {
  const dRoda = comRoda(jovem, s);
  return [dRoda.nd, dRoda.maestria, dRoda.hp, dRoda.pe, dRoda.attrEff];
};
const comNivelDeCena = comRoda(jovem, giroComErro);
t("A Roda aumenta ND, BT e PE máximo nos cálculos de sessão", [comNivelDeCena.nd, comNivelDeCena.maestria, comNivelDeCena.pe], [9, 4, 36]);
const nivelNove = { ...jovem, core: { ...jovem.core, nd: 9 } };
const statsNivelNove = comRoda(nivelNove, giroSemRelato);
t("A subida temporária usa os mesmos cálculos de um nível real", statsReaisDaRoda(giroComErro),
  [statsNivelNove.nd, statsNivelNove.maestria, statsNivelNove.hp, statsNivelNove.pe, statsNivelNove.attrEff]);
const rodaComAcerto = { ...rodaSemRelato, log: [{ ...erro, ts: erro.ts + 1, ataque: { acertou: true } }, erro] };
t("Um acerto mais recente interrompe o aumento", girarAdaptacao(rodaComAcerto, comRoda(jovem, rodaComAcerto), chave)
  .adaptacoes[chave].ndAdaptativo, 8);
const rodaReaberta = normalizaSessao(JSON.parse(JSON.stringify(rodaNatural)));
const jovemReaberta = comRoda(jovem, rodaReaberta);
t("Poder temporário recarregado mostra a Roda como fonte e mantém a descrição canônica", conteudoDaFicha(jovem, jovemReaberta)
  .filter((i) => i.id === idGosto).map((i) => [i.tags.some((tag) => tag.label === "Roda de Adaptação · Nível 13"), i.texto]),
  [[true, habilidadeLutadorEcl(idGosto).descricao]]);
t("O poder temporário entra no Motor uma vez e não ocupa vaga da Especialização", [bonusGosto(jovemReaberta), jovemReaberta.habilidades.gastosHabilidade], [[15], 0]);
t("Reabrir a sessão conserva o nível efetivo da Roda e o nível gravado da ficha", [jovemReaberta.adaptacoes[0].estado.ndAdaptativo,
  jovemReaberta.nd, jovemReaberta.ndBase, jovem.core.nd], [13, 13, 8, 8]);
t("ND baixo também preserva o requisito de modificador para o Acerto", jovemReaberta.efeitos.detalhes.some((e) => e.origem === idGosto && e.canal === "acertoArma"), false);
const jovemComTecnica = { ...jovem, attributes: { ...jovem.attributes, inteligencia: 20 } };
t("O Acerto original entra com modificador de Técnica +5", comRoda(jovemComTecnica, rodaReaberta).efeitos.detalhes
  .filter((e) => e.origem === idGosto && e.canal === "acertoArma").map((e) => e.valor), [1]);
t("Retirar o addon durante a luta desativa as concessões da Roda", bonusGosto(comRoda({ ...jovem, addons: [] }, rodaReaberta)), []);
const salvoAoVivo = { ...jovem, feiticosEcl: guardarAdaptacao([], jovemReaberta, chave, ganho13.id) };
t("A mesma habilidade temporária e guardada entra uma vez em Habilidades e no Motor", [bonusGosto(comRoda(salvoAoVivo, rodaReaberta)),
  conteudoDaFicha(salvoAoVivo, comRoda(salvoAoVivo, rodaReaberta)).filter((i) => i.id === idGosto).length], [[15], 1]);
const rodaZerada = resetarAdaptacao(rodaReaberta, chave);
t("Reset mantém apenas Gosto pela Luta guardado e tira as demais concessões temporárias", [bonusGosto(comRoda(jovem, rodaZerada)),
  comRoda(salvoAoVivo, rodaZerada).habilidades.concedidasNaRoda], [[], [idGosto]]);
t("Reiniciar usa novamente o ND real e preserva a memória acima dele", [comRoda(salvoAoVivo, rodaZerada).adaptacoes[0].estado.ndAdaptativo,
  bonusGosto(comRoda(salvoAoVivo, rodaZerada))], [8, [15]]);
t("Reiniciar remove o aumento de ND, BT e PE máximo", statsReaisDaRoda(rodaZerada), statsReaisDaRoda(sessaoEmBranco(antesDeGuardar)));
const lotada = { ...memoria, orcamentoHabilidades: { ...memoria.orcamentoHabilidades, proprioFeitico: 0, exclusivasFeitico: 0 } };
t("Sem vaga, guardar não altera a ficha", guardarAdaptacao(comGosto, lotada, chave, "policial"), comGosto);

t("ND 30 e BT 8 usam apenas os pontos do requisito atual", [0, 1, 2, 3].map((narrativas) =>
  calcularAdaptacaoMecanicaEcl({ nd: 30, bt: 8 }, narrativas).pontos), [48, 50, 52, 56]);
const narrativas = [{ id: "n1", texto: "Fenômeno", giro: 5 }];
const pendente = { ...sessaoEmBranco(antesDeGuardar), adaptacoes: { [chave]: { narrativas, pendentes: 2 } } };
const medio = escolherAdaptacaoMecanica(pendente, antesDeGuardar, chave);
const facil = escolherAdaptacaoMecanica(medio, antesDeGuardar, chave);
t("Mecânica reinicia a progressão sem apagar as Narrativas", [medio.adaptacoes[chave].mecanica.requisito,
  facil.adaptacoes[chave].mecanica.requisito, facil.adaptacoes[chave].narrativas.length], ["medio", "facil", 1]);
const derivaMecanica = deriveAfty(jovem, opcoesDeriveDaSessao(medio));
t("A Mecânica temporária aparece em Habilidades com os mesmos valores do Motor", conteudoDaFicha(jovem, derivaMecanica)
  .find((i) => i.nome === "Adaptação Mecânica")?.tags.some((tag) => tag.label === `Acerto +${medio.adaptacoes[chave].mecanica.bonusAcerto}`), true);
const mecanicaId = `mecanica:${medio.adaptacoes[chave].mecanica.em}`;
const mecanicaSalva = guardarAdaptacao([], derivaMecanica, chave, mecanicaId);
t("Memória mecânica guarda a dificuldade da aquisição", mecanicaSalva[0]?.adaptacaoDaRoda.narrativas, 1);
const fichaMecanica = { ...jovem, feiticosEcl: mecanicaSalva };
const bonusMecanica = (d) => d.efeitos.detalhes.filter((e) => e.origem === mecanicaSalva[0].id && e.canal === "bonusAcerto").map((e) => e.valor);
const reiniciada = deriveAfty(fichaMecanica, opcoesDeriveDaSessao(resetarAdaptacao(medio, chave)));
const madura = deriveAfty({ ...fichaMecanica, core: { ...fichaMecanica.core, nd: 20 } });
t("Mecânica guardada sobrevive ao reset e escala com a ficha", [bonusMecanica(reiniciada), bonusMecanica(madura)],
  [[reiniciada.maestria], [madura.maestria]]);
const narrativaCondicional = criarFeiticoEcl({ natureza: "passivo", nome: "Proteção contra fogo",
  auxiliares: [{ ...criarAuxiliarEcl("rdTipo"), escolha: "fogo", unidades: 1, condicional: true }],
  passivo: { modo: "condicional", requisitos: [{ ...criarRequisitoEcl(), dificuldade: "facil", texto: "Contra o fogo adaptado" }] },
});
const comNarrativaTemporaria = escolherAdaptacaoNarrativa(pendente, chave, "Proteção contra fogo", narrativaCondicional);
const derivadaNarrativa = comRoda(jovem, comNarrativaTemporaria);
const efeitoNarrativa = (d) => d.feiticos.ecl.find(({ f }) => f.nome === "Proteção contra fogo");
const calcNarrativa = efeitoNarrativa(derivadaNarrativa);
t("Narrativa temporária aparece com um Feitiço nativo no ND e orçamento atuais", [calcNarrativa.calc.feitico.nd,
  calcNarrativa.calc.geral.total, calcNarrativa.temporario], [derivadaNarrativa.nd, derivadaNarrativa.nd + 2 * derivadaNarrativa.maestria, true]);
t("Narrativa temporária com efeitos aparece em Habilidades", conteudoDaFicha(jovem, derivadaNarrativa)
  .some((i) => i.nome === "Proteção contra fogo"), true);
const estadoNarrativa = estadoDoPassivoEcl(calcNarrativa.f.id);
const cenaComFenomeno = { ...comNarrativaTemporaria, combate: { ...comNarrativaTemporaria.combate, ativo: true, [estadoNarrativa]: true } };
const rdNarrativa = (d) => d.efeitos.detalhes.filter((e) => e.origem === `feitico:${calcNarrativa.f.id}`)
  .map((e) => [e.alvo, e.valor]);
t("O Passivo da Narrativa só aplica a RD de fogo com seu gatilho ativo", [rdNarrativa(derivadaNarrativa), rdNarrativa(comRoda(jovem, cenaComFenomeno))],
  [[], [["fogo", 4]]]);
const listaNarrativa = guardarAdaptacao([], derivadaNarrativa, chave, calcNarrativa.f.adaptacaoDaRoda.id);
const jovemComNarrativa = { ...jovem, feiticosEcl: listaNarrativa };
const derivadaGuardada = comRoda(jovemComNarrativa, comNarrativaTemporaria);
const narrativaMadura = comRoda({ ...jovemComNarrativa, core: { ...jovem.core, nd: 20 } }, resetarAdaptacao(comNarrativaTemporaria, chave));
t("Narrativa guardada preserva as compras e recalcula ND e BT", [efeitoNarrativa(narrativaMadura).calc.feitico.nd,
  efeitoNarrativa(narrativaMadura).calc.geral.total, efeitoNarrativa(narrativaMadura).calc.feitico.auxiliares[0].efeito],
  [20, 20 + 2 * narrativaMadura.maestria, "rdTipo"]);
t("Guardar a Narrativa retira a cópia de sessão e ocupa uma vaga de Técnica", [derivadaGuardada.feiticos.ecl
  .filter(({ f }) => f.nome === "Proteção contra fogo").length,
  vagasParaGuardarAdaptacao(derivadaNarrativa.orcamentoHabilidades) - vagasParaGuardarAdaptacao(derivadaGuardada.orcamentoHabilidades)], [1, 1]);
t("O Feitiço temporário ou guardado conserva o mesmo interruptor e aplica sua RD uma vez", rdNarrativa(comRoda(jovemComNarrativa, cenaComFenomeno)),
  [["fogo", 4]]);
const s = () => sessaoEmBranco(d);
const segundo = () => ({ ...s(), hpAtual: 20, estagiosMahoraga: { estagio: 2 } });
t("General Divino é exclusivo da edição", deriveAfty({ ...criatura, edicaoDeRegras: undefined }).mahoraga, undefined);
t("Dano que não zera os PV não muda o estágio", aplicaDano(segundo(), 19, d).estagiosMahoraga.estagio, 2);
const avancou = aplicaDano(segundo(), 120, d);
t("Excedente igual ao limiar supera o estágio", [avancou.estagiosMahoraga.estagio, avancou.estagiosMahoraga.aguardaTurno, avancou.hpAtual], [3, true, 0]);
t("Aparar os PV preserva o despertar pendente", aparaSessao(avancou, d).hpAtual, 0);
t("Despertar não pode ser antecipado por cura", aplicaCura(avancou, 10, 100), avancou);
t("Despertar pendente impede ações", gastaAcao(avancou, d, "bonus").codigo, "aguarda-despertar");
t("Despertar e estágio sobrevivem a recarregar a sessão", normalizaSessao(avancou, d).estagiosMahoraga, avancou.estagiosMahoraga);
t("O próximo turno desperta com 25% dos PV", iniciaTurnoFicha(avancou, d).hpAtual, 100);
t("No Encontro a virada da rodada não antecipa o turno", proximaRodada(avancou, d, { preservarTurnoArmas: true }).sessao.hpAtual, 0);
t("A ficha individual desperta quando avança a rodada", proximaRodada(avancou, d).sessao.hpAtual, 100);
const falhou = aplicaDano(segundo(), 119, d);
t("Excedente abaixo do limiar retrocede, cura imediatamente e gira", [falhou.estagiosMahoraga.estagio, falhou.hpAtual, falhou.adaptacoes[chave].giros], [1, 30, 1]);
t("Fenômeno adaptado não supera estágio", aplicaDano(segundo(), 500, d, { fenomenoAdaptado: true }).hpAtual, 30);
t("Morte Direta respeita o limiar do estágio", aplicaDanoRecebido(segundo(), d, { total: 0, morteDireta: true }, { opId: "morte" }).sessao.hpAtual, 30);
t("Vida Temporária consome o excedente antes do teste", aplicaDano(darPvTemporarioManual(segundo(), 1, 200), 120, d).estagiosMahoraga.estagio, 1);
const terceiro = { ...s(), estagiosMahoraga: { estagio: 3 }, hpAtual: 20 };
t("Excedente insuficiente no terceiro estágio volta ao segundo", aplicaDano(terceiro, 69, d).estagiosMahoraga.estagio, 2);
const destruido = aplicaDano(terceiro, 70, d);
t("Finalização válida do terceiro estágio é definitiva", [destruido.vital.estado, destruido.estagiosMahoraga.destruido], ["morto", true]);
t("Nova cena não ressuscita General Divino destruído", iniciaCombate(destruido, d).vital.estado, "morto");
t("Nova cena zera o estágio e a roda", [iniciaCombate(falhou, d).estagiosMahoraga.estagio, iniciaCombate(falhou, d).adaptacoes[chave]], [1, undefined]);
t("O derive publica o novo máximo de PV", deriveAfty(criatura, opcoesDeriveDaSessao({ ...s(), estagiosMahoraga: { estagio: 2 } })).hp, Math.floor(original.hp / 2));

const antes = s();
t("Forçar Giro exige a roda iniciada", usaForcarGiro(antes, d, "sem-roda").sessao, antes);
const girou = girarAdaptacao(antes, d, chave);
t("Forçar Giro exige ND 12", usaForcarGiro(girou, { ...d, nd: 11 }, "sem-nd").sessao, girou);
t("Sem PE nada é gasto nem concedido", usaForcarGiro({ ...girou, peAtual: 11 }, d, "sem-pe").aplicado, false);
const forca = usaForcarGiro(girou, d, "forcar");
t("Forçar Giro adianta exatamente um giro e paga os 12 PE", [forca.aplicado, forca.sessao.adaptacoes[chave].giros, forca.sessao.peAtual], [true, 2, girou.peAtual - 12]);
t("Forçar Giro gasta Ação Bônus", forca.sessao.uso.acoes.gastas.bonus, 1);
t("Recarga começa em duas rodadas", recargaDe(forca.sessao, FORCAR_GIRO.id).restantes, 2);
t("A mesma operação não pode duplicar giro e custo", usaForcarGiro(forca.sessao, d, "forcar").repetida, true);
const outraRodada = proximaRodada(forca.sessao, d).sessao;
t("O giro natural seguinte continua normal", outraRodada.adaptacoes[chave].giros, 3);
t("Ainda em recarga na rodada seguinte", usaForcarGiro(outraRodada, d, "um").aplicado, false);
t("Disponível duas rodadas depois", usaForcarGiro(proximaRodada(outraRodada, d).sessao, d, "dois").aplicado, true);

console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

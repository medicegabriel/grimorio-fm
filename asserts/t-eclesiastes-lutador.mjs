import assert from "node:assert/strict";
import { register } from "node:module";

register(
  'data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}',
  import.meta.url,
);

const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const { avaliarAcessoHabilidade, getHabilidade, gruposDeHabilidade, resolveHabilidades } = await import("../src/systems/afty/afty-habilidades.js");
const { HABILIDADES_LUTADOR_ECL, migrarLutadorEcl } = await import("../src/systems/eclesiastes/lutador/catalogo.js");
const { limitesDoLutadorEcl } = await import("../src/systems/eclesiastes/lutador/progressao.js");
const { prepararFichaEclesiastes } = await import("../src/systems/eclesiastes/regras.js");
const { encerrarFuriaLutador, iniciarCombinacao, pvTemporarioLutador,
  resultadoDaCombinacao, virarRodadaLutador } = await import("../src/systems/eclesiastes/lutador/combate.js");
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
  c.especializacaoConfig = { lutadorPerfil: "defesa" };
  c.habilidades = habilidades;
  return c;
}

const ecl = (n, poderes) => prepararFichaEclesiastes(ficha(n, poderes));
const selecionavel = HABILIDADES_LUTADOR_ECL.filter((h) => !h.automatica);
confere(HABILIDADES_LUTADOR_ECL.length, 115);
confere(selecionavel.length, 104);
confere(HABILIDADES_LUTADOR_ECL.filter((h) => h.marca).length, 2);
confere([...new Set(selecionavel.map((h) => h.nivel))], [2, 5, 9, 13, 17]);
confere(gruposDeHabilidade("lutador", ecl(1)).flatMap((g) => g.habilidades).length, 115);
const grupo17 = gruposDeHabilidade("lutador", ecl(26)).find((g) => g.id === "nivel_17");
confere(grupo17.habilidades.filter((h) => h.nivelMin === 21).length, 14);
confere(grupo17.habilidades.filter((h) => h.nivelMin === 26).length, 8);
for (const [chave, minimo, antecedentes] of [
  ["dominio_do_clinche_controle_duplo", 21, [id("dominio_do_clinche")]],
  ["o_peso_do_mundo", 26, []],
]) {
  const poder = getHabilidade(id(chave));
  const acesso = (nivel) => avaliarAcessoHabilidade(poder, {
    ficha: ecl(nivel), niveisPorEspec: { lutador: nivel }, escolhidas: antecedentes,
  });
  confere(acesso(minimo - 1).ok, false);
  confere(acesso(minimo - 1).titulo, `Requer nível ${minimo} em Lutador`);
  confere(acesso(minimo).ok, true);
}
confere(gruposDeHabilidade("lutador", ficha(1)).some((g) => g.habilidades.some((h) => h.id.startsWith("ecl_lut_"))), false);
confere(limitesDoLutadorEcl(5, 8, 10, "defesa"), { acerto: 0, defesa: 0 });
confere(limitesDoLutadorEcl(26, 8, 10, "defesa"), { acerto: 7, defesa: 13 });
confere(limitesDoLutadorEcl(13, 3, 1, "desarmado"), { acerto: 1, defesa: 1 });

for (const [n, rd, deltaPV, dado] of [
  [1, 0, 1, "1d8"], [5, 2, 5, "1d10"], [9, 4, 13, "1d12"], [13, 6, 21, "2d8"],
  [17, 12, 33, "2d12"], [20, 17, 42, "3d12"], [26, 26, 60, "3d12"],
]) {
  const d = deriveAfty(ecl(n));
  confere(d.habilidades.efetivas.includes(id("briga")), true, "Briga automática");
  confere(d.habilidades.efetivas.includes("lut_corpo_treinado"), false, "Substitui a base anterior");
  confere(d.rdGeral, rd, `Reflexo Evasivo no nível ${n}`);
  confere(d.partes.hp.find((fonte) => fonte.label === "Desenvolvimento Corporal")?.valor, deltaPV);
  confere(d.dano.entradas.find((linha) => linha.id === "basico")?.partes.find((fonte) => fonte.label === "Briga")?.texto,
    dado, `Dano de Briga no nível ${n}`);
}

const defesas = deriveAfty(ecl(13, [id("corpo_calejado"), id("bracos_calejados")]));
confere(defesas.habilidades.efetivas.includes(id("corpo_calejado")), false, "Incompatibilidade na ficha importada");
const somenteBracos = (n) => deriveAfty(ecl(n, [id("bracos_calejados")])).defesa - deriveAfty(ecl(n)).defesa;
confere(somenteBracos(5), 0);
confere(somenteBracos(9), 1, "Bônus de Defesa limitado pelo orçamento efetivo");
const furiaAtiva = ecl(26, [id("furia"), id("furia_titanica"), id("rigidez_selvagem"), id("corpo_supremo"), id("convencido")]);
const semFuria = deriveAfty(furiaAtiva);
const emFuria = deriveAfty(furiaAtiva, { lutadorEcl: { furia: 7 } });
confere(emFuria.rdGeral - semFuria.rdGeral, 7, "Rigidez Selvagem usa o dano antes da dobra");
confere(emFuria.rdFisico, 13, "Corpo Supremo");
confere(emFuria.dano.entradas.find((linha) => linha.id === "basico")?.partes.find((fonte) => fonte.label === "Fúria")?.valor, 14);
confere(emFuria.habilidades.lutadorEcl.trMedo, 1);
const bruto = { lutadorEcl: { furia: 3 }, pvTempFontes: { "Alma de Bronze": 5, outra: 2 } };
confere(encerrarFuriaLutador(bruto).pvTempFontes, { outra: 2 });
confere(pvTemporarioLutador(bruto.pvTempFontes, "Aquecimento", 7), { Aquecimento: 7, outra: 2 });
const fora = deriveAfty(ficha(10, [id("furia"), "lut_aparar_ataque"]));
confere(fora.habilidades.efetivas.includes(id("furia")), false, "Poder de Eclesiastes fora da edição");
confere(fora.habilidades.efetivas.includes("lut_aparar_ataque"), true, "Poder antigo preservado fora da edição");
const antes = ecl(9, ["lut_aparar_ataque", "lut_brutalidade", "lut_corpo_treinado", "lut_aparar_ataque"]);
const migrada = migrarLutadorEcl(antes);
confere(migrada.habilidades, [id("aparar_ataque")]);
confere(migrada.especializacaoConfig.lutadorPoderesAnteriores, ["lut_brutalidade"]);
confere(migrarLutadorEcl(migrada) === migrada, true);

const comDistincao = (n, distincao) => ({ ...ecl(n), especializacaoConfig: { lutadorPerfil: "bebado", lutadorDistincao: distincao } });
confere(deriveAfty(comDistincao(1, "bebado")).habilidades.efetivas.includes(id("felicidade_engarrafada")), false);
confere(deriveAfty(comDistincao(2, "bebado")).habilidades.efetivas.includes(id("felicidade_engarrafada")), true);
confere(deriveAfty(comDistincao(2, "mahou")).habilidades.efetivas.includes(id("palma_mistica")), false);

const almaFicha = ecl(9, [id("furia"), id("sarado"), id("golpe_concentrado")]);
const alma = resolveHabilidades(almaFicha, [{ id: "combatente", nivel: 9 }], 0, 4, 0, 0,
  { nd: 9, almaLivreEspecializacao: "lutador", sistema: "player" });
confere(alma.efetivas.filter((chave) => chave.startsWith("ecl_lut_")), [id("furia")], "Alma Livre concede um poder compatível");
confere(avaliarAcessoHabilidade(getHabilidade(id("sarado")), { ficha: almaFicha, bt: 4,
  niveisPorEspec: { lutador: 2 }, attrEff: { forca: 17 } }).ok, false);

const lutador = deriveAfty(ecl(13, [id("combinacao_boca_do_estomago")]));
const chave = "combinacao_boca_do_estomago";
const armada = iniciarCombinacao({}, lutador, chave, "um");
confere(armada.pendente.antes, 0);
confere(iniciarCombinacao(armada, lutador, chave, "dois"), null);
const resultado = resultadoDaCombinacao(armada, lutador, true);
confere(resultado.alvos.um.contagem, 1);
confere(virarRodadaLutador({ lutadorEcl: virarRodadaLutador({ lutadorEcl: resultado }) }).alvos, {});

console.log(`TODOS OS ${total} ASSERTS PASSARAM`);

import { register } from "node:module";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { createBlankAfty } = await import(R + "afty-schema.js");
const S = await import(R + "ficha/ficha-sessao.js");
const { prepararCalculo } = await import(R + "ficha/efeitos/recebidos.js");
const { beneficiosPvTemp } = await import(R + "ficha/efeitos/efeitos-dados.js");
const { avancaRodadaComRegistro, daSessao } = await import(R + "ficha/efeitos/sessao-g2.js");

const ficha = createBlankAfty();
ficha.name = "Mika, Lutadora de Teste";
ficha.rulesVersion = "player";
ficha.core = { ...ficha.core, nd: 4, tipo: "combatente", patamar: "comum" };
ficha.especializacoes = [{ id: "lutador", nivel: 4 }];
ficha.habilidades = ["lut_fluxo"];
ficha.attributes = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 };

let acertos = 0;
let falhas = 0;
function confere(caso, obtido, esperado) {
  const passou = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (passou) acertos++;
  else falhas++;
  console.log(`${passou ? "PASSOU" : "FALHOU"} | ${caso}: ${JSON.stringify(obtido)} (esperado ${JSON.stringify(esperado)})`);
}

const calcula = (s, personagem = ficha) => prepararCalculo(personagem, s).derived;
const saldoFluxo = (s) => s.pvTempFontes.Fluxo ?? 0;
const inicio = { ...S.sessaoEmBranco(), rodada: 1, combate: { ativo: true, empolgacao: 3 } };
const derived = calcula(inicio);
const sessao = { ...inicio, hpAtual: derived.hp, peAtual: derived.pe };
const virou = avancaRodadaComRegistro(sessao, derived);
const parcial = S.aplicaDano(virou, 7, derived);
const excesso = S.aplicaDano(parcial, 3, derived);

console.log(`${ficha.name} | Empolgação 3 | Fluxo (Livro p.55)`);
confere("PV temporários calculados pelo motor", derived.pvTemporario, 8);
confere("Reserva na rodada 1, antes de avançar", saldoFluxo(sessao), 0);
confere("Reserva na rodada 2", [virou.rodada, saldoFluxo(virou)], [2, 8]);
confere("Após dano direto de 7, reserva e Vida", [saldoFluxo(parcial), parcial.hpAtual], [1, derived.hp]);
confere("Após mais 3 de dano, reserva e Vida", [saldoFluxo(excesso), excesso.hpAtual], [0, derived.hp - 2]);
confere("O gestor não oferece concessão manual na mesma rodada",
  beneficiosPvTemp({ sessao: parcial, derived, mesa: daSessao(parcial) }).get("lut_fluxo")?.podeRegistrar, false);
confere("Próxima rodada repõe o que foi consumido", saldoFluxo(avancaRodadaComRegistro(parcial, derived)), 8);
confere("Rodadas sucessivas sem dano mantêm 8", saldoFluxo(avancaRodadaComRegistro(virou, derived)), 8);
confere("Reserva maior do Fluxo e fonte alheia são preservadas",
  avancaRodadaComRegistro({ ...sessao, pvTempFontes: { Fluxo: 12, Outra: 2 } }, derived).pvTempFontes, { Fluxo: 12, Outra: 2 });
confere("Começo do combate também entrega a reserva", saldoFluxo(S.iniciaCombate(sessao, derived)), 8);

const empolgacaoUm = { ...sessao, combate: { ...sessao.combate, empolgacao: 1 } };
confere("Empolgação 1 não concede", saldoFluxo(avancaRodadaComRegistro(empolgacaoUm, calcula(empolgacaoUm))), 0);
confere("Lutador sem Fluxo não recebe a reserva", saldoFluxo(avancaRodadaComRegistro(sessao, calcula(sessao, { ...ficha, habilidades: [] }))), 0);

if (falhas) process.exitCode = 1;
else console.log(`TODOS OS ${acertos} ASSERTS PASSARAM`);

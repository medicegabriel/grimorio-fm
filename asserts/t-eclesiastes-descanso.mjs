/* Os Descansos do Eclesiastes (P3 do Conjurador, 2026-11-29): o PV base, o Curto e o
   Longo, a recarga dos usos, a Fadiga, o fim dos Dados de Vida, o Encontro e a ficha de
   fora da edição sem nenhuma mudança. Plano: decisão 21 e parte C. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const E = new URL("../src/systems/eclesiastes/", import.meta.url).href;
// O derive PRIMEIRO, por causa do ciclo do afty-combate (asserts/LEIA.md).
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const { aplicarAddons } = await import(R + "afty-addons.js");
const { prepararFichaEclesiastes } = await import(E + "regras.js");
const S = await import(R + "ficha/ficha-sessao.js");
const DV = await import(R + "ficha/ficha-dados-vida.js");
const { USO_DE_ITEM, itemForaDoEclesiastes } = await import(R + "afty-itens-uso.js");
const { itensCriaveis } = await import(R + "afty-producao.js");
const M = await import(R + "encontros/modelo.js");
const O = await import(R + "encontros/operacoes.js");
const { mundoDe } = await import(R + "encontros/redutor.js");
const { motorAfty } = await import(R + "encontros/motores/afty.js");
const { redutorDeEncontro } = await import(R + "encontros/usar-encontro-afty.js");
const { descansaComRegistro } = await import(R + "ficha/efeitos/sessao-g2.js");
aplicarAddons([]);

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* ============================================================ */
/* 1. O PV BASE                                                  */
/* ============================================================ */
// Criatura, Tipo Restringido ND 20 com Constituição 26: 240 do Tipo mais 160 de Constituição = 400.
const ficha = ({ ecl = true, sistema = "afty", patamar = "desafio", ...extra } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core = { ...c.core, nd: 20, nivel: 20, tipo: "restringido", patamar };
  c.attrMethod = "fixos";
  c.attributes = { forca: 10, destreza: 10, constituicao: 26, inteligencia: 10, presenca: 10, sabedoria: 10 };
  Object.assign(c, extra);
  return ecl ? prepararFichaEclesiastes(c) : c;
};
const comum = deriveAfty(ficha({ patamar: "comum" }));
const desafio = deriveAfty(ficha());
const lenda = deriveAfty(ficha({ habilidadesLendarias: ["len_consciencia_absoluta_da_alma"] }));
t("PV base 400 no comum", [comum.hp, comum.hpBase], [400, 400]);
t("Desafio dobra o PV e não o PV base", [desafio.hp, desafio.hpBase], [800, 400]);
t("os pontos de Alma sobem o PV e não o PV base", [lenda.hp, lenda.hpBase], [850, 400]);
t("as partes do PV base somam o PV base", desafio.partes.hpBase.reduce((s, p) => s + (p.valor ?? 0), 0), 400);
t("nenhuma parte do PV base é de Patamar ou de Alma",
  lenda.partes.hpBase.some((p) => /Patamar|Alma/.test(p.label)), false);
const dobrado = deriveAfty(ficha({ patamar: "comum", addons: [{ id: "dobra", nome: "Dobra", versao: "1.0.0",
  regrasAfty: { multiplicadorPvFinal: 2 } }] }));
t("o multiplicador final de Addon (o ×2 da Guerra) fica fora do PV base", [dobrado.hp, dobrado.hpBase], [800, 400]);

/* O PERSONAGEM da edição tem a Alma em porcentagem e o ×2 da Guerra de Feiticeiros nativa. Os dois ficam fora do PV base. */
const personagem = (extra = {}) => deriveAfty(ficha({ sistema: "player", patamar: "comum",
  especializacoes: [{ id: "combatente", nivel: 20 }], ...extra }));
const semAlma = personagem();
const comAlma = personagem({ habilidadesLendarias: ["len_consciencia_absoluta_da_alma"] });
t("Personagem: a Guerra nativa traz a Alma em porcentagem", [semAlma.almaPilha, semAlma.almaMax, comAlma.almaMax], [false, 100, 125]);
t("o PV base são as parcelas de Classe e Constituição", semAlma.hpBase,
  semAlma.partes.hpBase.reduce((s, p) => s + (p.valor ?? 0), 0));
t("sem a Lendária o PV é o dobro do PV base", semAlma.hp, semAlma.hpBase * 2);
t("com Alma 125 o PV leva ×1,25 e ×2, e o PV base não muda",
  [comAlma.hp, comAlma.hpBase], [Math.round(semAlma.hpBase * 1.25) * 2, semAlma.hpBase]);

/* ============================================================ */
/* 2. CURTO E LONGO: PV E PE                                     */
/* ============================================================ */
// O exemplo do autor: PV base 400 num total de 1200 (Desafio e Alma 150).
const ex = { ...desafio, hp: 1200, hpBase: 400, pe: 90, maestria: 6 };
const em = (hpAtual, extra = {}) => ({ ...S.sessaoEmBranco(ex), hpAtual, peAtual: 0, ...extra });
const curto = (s, d = ex) => S.descansar(s, d, { tipo: "curto" });
const longo = (s, d = ex) => S.descansar(s, d, { tipo: "longo" });
t("Curto cura 200", curto(em(0)).hpAtual, 200);
t("Longo cura 400", longo(em(0)).hpAtual, 400);
t("a 900 de 1200 o Longo chega a 1200", longo(em(900)).hpAtual, 1200);
t("a 100 de 1200: Curto 300 e Longo 500", [curto(em(100)).hpAtual, longo(em(100)).hpAtual], [300, 500]);
t("sem passar do máximo", [curto(em(1150)).hpAtual, longo(em(1200)).hpAtual], [1200, 1200]);
t("PE: metade no Curto e inteiro no Longo", [curto(em(0)).peAtual, longo(em(0)).peAtual], [45, 90]);
t("PE até o máximo", [curto(em(0, { peAtual: 80 })).peAtual, longo(em(0, { peAtual: 80 })).peAtual], [90, 90]);
t("PE máximo ímpar arredonda para baixo", curto(em(0), { ...ex, pe: 91 }).peAtual, 45);
t("sem `tipo`, a ficha da edição faz o Longo", S.descansar(em(0), ex).hpAtual, 400);
t("sem derivados nada muda", S.descansar(em(7), null, { tipo: "curto" }).hpAtual, 7);

/* ============================================================ */
/* 3. PORTAS DA MORTE                                            */
/* ============================================================ */
const morrendo = (saldo, falhas = 2) => em(0, { vital: { ...S.sessaoEmBranco(ex).vital, estado: "morrendo", saldo, falhas, sucessos: 1 } });
const cm = curto(morrendo(50));
t("Curto quita o saldo antes do PV e mantém as Falhas", [cm.hpAtual, cm.vital.estado, cm.vital.saldo, cm.vital.falhas], [150, "vivo", 0, 2]);
const lm = longo(morrendo(50));
t("Longo quita o saldo e derruba as Falhas", [lm.hpAtual, lm.vital.estado, lm.vital.saldo, lm.vital.falhas], [350, "vivo", 0, 0]);
const fundo = curto(morrendo(500));
t("saldo maior que a cura segue nas Portas", [fundo.hpAtual, fundo.vital.estado, fundo.vital.saldo, fundo.vital.falhas], [0, "morrendo", 300, 2]);
t("falhas de quem está de pé: ficam no Curto e caem no Longo", (() => {
  const s = em(10, { vital: { ...S.sessaoEmBranco(ex).vital, falhas: 1 } });
  return [curto(s).vital.falhas, longo(s).vital.falhas];
})(), [1, 0]);
const morto = em(0, { vital: { ...S.sessaoEmBranco(ex).vital, estado: "morto" } });
t("quem morreu não descansa", [curto(morto) === morto, longo(morto) === morto], [true, true]);

/* ============================================================ */
/* 4. A RECARGA DOS USOS                                         */
/* ============================================================ */
const talentos = ["tal_favorecido_pela_sorte", "tal_tempestade_de_ideias", "tal_tecnicas_defensivas_de_escudo", "tal_adepto_de_medicina"];
const comTalentos = deriveAfty(ficha({ talentos }));
const d4 = { ...comTalentos,
  usosHabilidades: { x: { chave: "hab:x_longo", max: 1, recarga: "longo" }, y: { chave: "hab:y", max: 1, recarga: "descanso" } },
  origensUso: { vigor: { usos: { chave: "origem:vigor_maldito", max: 1, recarga: "longo" } },
    energia: { usos: { chave: "manual:origem:energia_antinatural", max: 1, recarga: "manual" } } } };
const doLongo = ["hab:x_longo", "talento:tal_favorecido_pela_sorte", "talento:tal_tecnicas_defensivas_de_escudo", "origem:vigor_maldito",
  "aptidao:anular_tecnica", "aptidao:aura_anuladora", "cargas:u1", "criacao:f1", "item:u2:dia", "cnj_ritualista", "longo:qualquer"];
const doCurto = ["hab:y", "talento:tal_tempestade_de_ideias", "talento:tal_adepto_de_medicina", "hab:sup_ecl_purificacao_da_alma",
  "cura:cura_suporte_em_combate", "cena:x", "rodada:x", "turno:x", "treino:pericia:x:vantagem"];
const gastos = Object.fromEntries([...doLongo, ...doCurto, "manual:doses"].map((k) => [k, 1]));
const usos = S.sessaoEmBranco(d4);
const aposCurto = curto({ ...usos, usos: gastos }, d4);
const aposLongo = longo({ ...usos, usos: gastos }, d4);
t("o Curto mantém só os de Longo e os manuais", Object.keys(aposCurto.usos).sort(), [...doLongo, "manual:doses"].sort());
t("o Longo zera tudo menos o manual", Object.keys(aposLongo.usos), ["manual:doses"]);
t("o uso de Longo continua gasto no Curto", S.usosGastosDe(aposCurto, "talento:tal_favorecido_pela_sorte"), 1);

/* ============================================================ */
/* 5. FADIGA E EXAUSTÃO                                          */
/* ============================================================ */
t("limite é a metade do BT, para baixo", [S.limiteFadigaEcl(2), S.limiteFadigaEcl(5), S.limiteFadigaEcl(6), S.limiteFadigaEcl(0)], [1, 2, 3, 0]);
t("a conversão", [S.converteFadigaEcl(2, 6), S.converteFadigaEcl(3, 6), S.converteFadigaEcl(7, 6), S.converteFadigaEcl(4, 0)],
  [{ fadiga: 2, exaustao: 0 }, { fadiga: 0, exaustao: 1 }, { fadiga: 1, exaustao: 2 }, { fadiga: 4, exaustao: 0 }]);
const s5 = S.sessaoEmBranco(ex);
const soma = (s, n) => { const r = S.somaFadigaEcl(s, ex, n); return [r.fadigaEcl, r.exaustao]; };
t("somar 2 no limite 3 só acumula", soma(s5, 2), [2, 0]);
t("o terceiro ponto vira 1 Exaustão", soma({ ...s5, fadigaEcl: 2 }, 1), [0, 1]);
t("vários de uma vez viram vários Níveis", soma(s5, 7), [1, 2]);
t("a Exaustão para no 6", soma({ ...s5, exaustao: 6 }, 3), [0, 6]);
t("tirar não passa de 0 nem converte", soma({ ...s5, fadigaEcl: 1 }, -4), [0, 0]);
const cansado = em(10, { fadigaEcl: 2, exaustao: 3 });
t("Curto: Fadiga -1 e Exaustão igual", [curto(cansado).fadigaEcl, curto(cansado).exaustao], [1, 3]);
t("Longo: Fadiga -1 e Exaustão -1", [longo(cansado).fadigaEcl, longo(cansado).exaustao], [1, 2]);
t("sem passar de 0", [longo(em(10)).fadigaEcl, longo(em(10)).exaustao], [0, 0]);
t("a Fadiga sobrevive à leitura", S.normalizaSessao(JSON.parse(JSON.stringify(cansado)), ex).fadigaEcl, 2);

/* ============================================================ */
/* 6. PREPARO (Artes do Combate: metade no Curto)                */
/* ============================================================ */
const comPp = { ...ex, pontosPreparo: 9 };
t("Curto recupera metade do Preparo", S.preparoDe(curto(em(10, { preparoAtual: 1 }), comPp), 9), 5);
t("sem passar do máximo", curto(em(10, { preparoAtual: 8 }), comPp).preparoAtual, null);
t("Longo enche", longo(em(10, { preparoAtual: 1 }), comPp).preparoAtual, null);

/* ============================================================ */
/* 7. SEM DADOS DE VIDA                                          */
/* ============================================================ */
const dEsp = deriveAfty(ficha({ sistema: "player", patamar: "comum", especializacoes: [{ id: "combatente", nivel: 20 }] }));
const sEcl = S.sessaoEmBranco(dEsp);
t("a sessão nova não tem o campo", ["dadosVida" in sEcl, sEcl.fadigaEcl], [false, 0]);
t("a leitura tira o campo gravado", "dadosVida" in S.normalizaSessao({ ...sEcl, dadosVida: { gastos: { combatente: 2 } } }, dEsp), false);
t("o descanso não o devolve", ["dadosVida" in curto(sEcl, dEsp), "dadosVida" in longo(sEcl, dEsp)], [false, false]);
t("a pilha é vazia", DV.pilhaDeDadosDeVida(dEsp, { treinamentos: { resistencia: 4 } }), []);
t("gastar recusa e não muda nada", (() => {
  const r = DV.gastaDadosDeVida(sEcl, dEsp, { classeId: "combatente", quantidade: 1 }, { opId: "dv" });
  return [r.aplicado, r.erro, r.sessao === sEcl];
})(), [false, "Sem Dados de Vida", true]);
t("só os Remédios e o Elixir saem da lista", Object.keys(USO_DE_ITEM).filter(itemForaDoEclesiastes),
  ["it_remedio_simples", "it_remedio_intermediario", "it_remedio_complexo", "it_elixir_da_vida"]);
const criaveis = (ecl) => itensCriaveis(ficha({ ecl }), { nd: 20 }, "Farmacêutico").map((i) => i.refId);
const comRemedio = criaveis(false).filter(itemForaDoEclesiastes);
t("fora da edição o Ofício cria Remédio", comRemedio.length > 0, true);
t("no Eclesiastes o Ofício não o oferece", criaveis(true).some(itemForaDoEclesiastes), false);

/* ============================================================ */
/* 8. O ENCONTRO E O HISTÓRICO                                   */
/* ============================================================ */
const fEnc = ficha();
const dEnc = deriveAfty(fEnc);
const ligado = M.criarCriatura(fEnc, { id: "a", derived: dEnc });
ligado.sessao = { ...ligado.sessao, hpAtual: 100, peAtual: 0 };
const mundo = mundoDe({ combatentes: [ligado] });
const ctx = { derivados: { a: dEnc } };
const opera = (entrada) => O.acaoEmGrupo(mundo, { acao: "descansar", alvos: ["a"], autor: { papel: "mestre" }, entrada }, ctx);
const hpApos = (r) => r.mundo.encontro.combatentes[0].sessao.hpAtual;
t("o grupo leva o Curto", hpApos(opera({ descanso: "curto" })), 300);
t("o grupo leva o Longo", hpApos(opera({ descanso: "longo" })), 500);
t("o Registro diz qual descanso", O.mensagemDaOperacao(opera({ descanso: "curto" }).operacoes[0], { nome: "Ryu" }), "Descanso Curto: Ryu.");
t("sem o campo, a frase de sempre", O.mensagemDaOperacao({ tipo: "descansar", entrada: {} }, { nome: "Ryu" }), "Descansar: Ryu.");
t("o motor repassa o tipo", motorAfty.descansar(ligado.sessao, dEnc, { descanso: "curto" }).hpAtual, 300);
const antigo = { combatentes: [ligado] };
t("o Descansar Todos leva o tipo", ["curto", "longo"].map((descanso) =>
  redutorDeEncontro(antigo, { tipo: "DESCANSAR_TODOS", derivados: { a: dEnc }, descanso }).combatentes[0].sessao.hpAtual), [300, 500]);
t("o histórico da Ficha G2 diz qual descanso",
  JSON.stringify(descansaComRegistro(ligado.sessao, dEnc, { tipo: "curto" })).includes("Descanso Curto: recursos recuperados"), true);

/* ============================================================ */
/* 9. FORA DO ECLESIASTES NADA MUDA                              */
/* ============================================================ */
const jog = deriveAfty(ficha({ ecl: false, sistema: "player", patamar: "comum", especializacoes: [{ id: "combatente", nivel: 20 }] }));
t("o Jogador não tem PV base publicado", ["hpBase" in jog, "hpBase" in jog.partes], [false, false]);
const sJog = { ...S.sessaoEmBranco(jog), hpAtual: 1, peAtual: 0, exaustao: 3, usos: { "talento:tal_favorecido_pela_sorte": 1 } };
t("a sessão do Jogador segue com Dados de Vida e sem Fadiga", ["dadosVida" in sJog, "fadigaEcl" in sJog], [true, false]);
const um = S.descansar(sJog, jog);
t("um botão: devolve tudo", [um.hpAtual, um.peAtual, um.exaustao, um.usos], [jog.hp, jog.pe, 3, {}]);
t("o tipo é ignorado", [JSON.stringify(S.descansar(sJog, jog, { tipo: "curto" })) === JSON.stringify(um),
  JSON.stringify(S.descansar(sJog, jog, { tipo: "longo" })) === JSON.stringify(um)], [true, true]);
t("somar Fadiga fora da edição não faz nada", S.somaFadigaEcl(sJog, jog, 5) === sJog, true);
t("a pilha de Dados de Vida continua", DV.pilhaDeDadosDeVida(jog).length > 0, true);

if (bad.length) {
  console.log(`FALHAS (${bad.length}):\n` + bad.join("\n"));
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

/* A automação do VTT: ataque, crítico, TR, dano por tipo, RD, cura, custos e buffs em aliados (T-40, 2026-12-09).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.9 e 4.4 (C-19), DR-18. Módulos: encontros/vtt/automacao/ataque.js, as leituras
   novas de encontros/motores/m252.js e m252-vital.js, e `operarPassoDeAutomacao` de encontros/operacoes.js.

   Os valores esperados foram escritos à mão a partir da regra (Livro p.279, p.307, p.309 e p.365) e da conta do painel da
   2.5.2 (setVital: RD Geral antes da Vida), e as rolagens são comparadas com o rolador de cada edição chamado direto, com o
   mesmo sorteio. Este assert prende:
   1. os imports (o motor primeiro, o item entra pelo carregador) e o registro dos sete itens;
   2. a tabela DR-18, completa nos dois sentidos e sem par inventado;
   3. as leituras da 2.5.2: Ações ao vivo com o delta de Acerto, TR do painel, RD antes do dano;
   4. ataque e crítico da 2.5.2 pelo rolagem-252.js e pelo CL1, com o crítico dobrando só os dados (p.307);
   5. o crítico e o Raio Negro lidos da rolagem, com o gatilho do Afty, e a rolagem que não bate vira Manual;
   6. o dano no alvo de cada motor com a RD abatida UMA vez, a metade do TR, o tipo sem par em Manual;
   7. o adaptador da 2.5.2 aplicando dano, cura, PE, Alma, condição e descanso pelos verbos do m252;
   8. Buffs em Aliados no Afty, e Manual na 2.5.2;
   8b. as decisões do autor de 2026-12-09: as defesas da ficha 2.5.2 antes da RD, o dano sem tipo com a RD Geral, o Raio
       Negro com a conta do Afty nas duas edições e as condições na falha do TR, com a Imunidade a Condições;
   9. os textos dos avisos: Title Case, sem ponto e vírgula nem travessão. */

import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
const SRC = new URL("../src/", import.meta.url).href;
const A = SRC + "systems/afty/";
const E = A + "encontros/";
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const { TIPOS_DANO } = await import(A + "afty-equipamentos.js");
const S = await import(A + "ficha/ficha-sessao.js");
const Mo = await import(E + "motores/index.js");
const V = await import(E + "motores/m252-vital.js");
const M = await import(E + "modelo.js");
const O = await import(E + "operacoes.js");
const { redutorDoEncontro: R, mundoDe } = await import(E + "redutor.js");
const REG = await import(E + "vtt/automacao/itens.js");
const AT = await import(E + "vtt/automacao/ataque.js");
const CAT = await import(E + "vtt/automacao/catalogo.js");
const AU = await import(E + "vtt/contrato-automacao.js");
const { normalizarChaveVtt } = await import(E + "vtt/contrato-chave.js");
const { rolarPedido252 } = await import(A + "ui/rolagem-252.js");
const { rolarDano, rolarTeste } = await import(A + "ficha/ficha-rolagem.js");
const { resolveAtaque } = await import(A + "ficha/ficha-ataque.js");
const { DAMAGE_TYPE_LABELS } = await import(SRC + "components/fm-action-calc.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const TRAVESSAO = String.fromCharCode(0x2014);
const MESTRE = { conta: null, papel: "mestre", combatente: null };
/* Sorteio repetível: a mesma semente dá a mesma sequência. */
const sorteio = (semente) => { let x = semente; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; };
const fixo = (v) => () => v;

/* ---------------------------------------------------------------- 1. imports e registro */

const fonte = readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/ataque.js", import.meta.url), "utf8");
const importsDe = (texto) => [...texto.matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);
t("ataque.js: o motor entra primeiro", importsDe(fonte)[0], "../../motores/index");
t("ataque.js: só o registro da pasta, nada de tela", importsDe(fonte).filter((i) => /telas|\.jsx/.test(i)), []);
t("ataque.js: nenhum travessão", fonte.includes(TRAVESSAO), false);
const carregador = readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/itens.js", import.meta.url), "utf8");
t("o carregador importa o item", /^import "\.\/ataque\.js";/m.test(carregador), true);
const SETE = ["ataqueContraDefesa", "critico", "trDoAlvo", "danoPorTipo", "danoECura", "custosDePe", "buffsEmAliados"];
t("os sete itens registrados", SETE.filter((k) => REG.itemRegistrado(k)), SETE);
t("todo item registrado é de T-40 no catálogo", SETE.map((k) => CAT.ITEM_POR_CHAVE[k].tarefa), Array(7).fill("T-40"));
t("Tipo de Dano Entre Motores saiu do catálogo e do registro", [CAT.ITEM_POR_CHAVE.tipoEntreMotores ?? null, REG.itemRegistrado("tipoEntreMotores")], [null, false]);
t("só Buffs em Aliados segue sem verbo no 252", CAT.ITENS_DE_AUTOMACAO.filter((i) => i.semVerboEm.includes("252")).map((i) => i.chave), ["buffsEmAliados"]);

/* ---------------------------------------------------------------- 2. DR-18 */

t("DR-18: os 15 tipos do Afty têm par", Object.keys(TIPOS_DANO).filter((k) => !Object.hasOwn(AT.TIPO_AFTY_PARA_252, k)), []);
t("DR-18: toda chave da 2.5.2 tem par", Object.keys(DAMAGE_TYPE_LABELS).filter((k) => !Object.hasOwn(AT.TIPO_252_PARA_AFTY, k)), []);
t("DR-18: ida e volta", Object.entries(AT.TIPO_AFTY_PARA_252).filter(([a, b]) => AT.TIPO_252_PARA_AFTY[b] !== a), []);
t("DR-18: o par vai para um tipo que existe do outro lado", [
  Object.values(AT.TIPO_AFTY_PARA_252).filter((b) => !DAMAGE_TYPE_LABELS[b]),
  Object.values(AT.TIPO_252_PARA_AFTY).filter((a) => !TIPOS_DANO[a]),
], [[], []]);
t("DR-18: casos", [
  AT.tipoNoMotorDoAlvo("Cortante ", "252", "afty"), AT.tipoNoMotorDoAlvo("sonoro", "252", "afty"), AT.tipoNoMotorDoAlvo("ct", "afty", "252"),
  AT.tipoNoMotorDoAlvo("luz", "252", "afty"), AT.tipoNoMotorDoAlvo("xyz", "afty", "252"), AT.tipoNoMotorDoAlvo("xyz", "afty", "afty"),
  AT.tipoNoMotorDoAlvo(null, "252", "afty"), AT.tipoNoMotorDoAlvo("__proto__", "252", "afty"),
], [{ tipo: "ct" }, { tipo: "sonico" }, { tipo: "cortante" }, { semPar: true }, { semPar: true }, { tipo: "xyz" }, { tipo: null }, { semPar: true }]);

/* ---------------------------------------------------------------- 3. as fichas */

const GARRA = { id: "a_garra", name: "Garra", type: "comum", cost: 3, attackType: "acerto", toHit: 7, cd: null, trType: null, damage: { roll: "2d6+3", type: "cortante" } };
const SOPRO = { id: "a_sopro", name: "Sopro", type: "comum", attackType: "tr_area", toHit: null, cd: 15, trType: "reflexos", damage: { roll: "4d6", type: "queimante" } };
const SEM_CUSTO = { id: "a_toque", name: "Toque", type: "comum", attackType: "acerto", toHit: 2, damage: { roll: "1d4", type: "venenoso" } };
const snapGob = {
  id: "gob252", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 100, peMax: 20, guardaInabavalMax: 10, rdGeral: 5, rdIrredutivel: 2, defesa: 15, iniciativa: 3, acerto: 7, cdBase: 15 },
  saves: { fortitude: 4, reflexos: 6 }, critMargins: { ataque: 19, reflexos: 20 }, features: [],
  actions: { list: [GARRA, SOPRO, SEM_CUSTO] },
  combatSettings: { guardaAbsorbsFirst: false, rdReducao: true },
};
const ogroF = (() => {
  const f = createBlankAfty();
  return { ...f, id: "ogro", name: "Ogro", rulesVersion: "afty", core: { ...f.core, nd: 12, tipo: "combatente", patamar: "calamidade", origem: { id: "inato" } },
    defesasDano: { ct: { rd: 4 }, queimante: { estado: "resistente" } } };
})();
const liaF = (() => { const f = createBlankAfty(); return { ...f, id: "lia", name: "Lia", rulesVersion: "afty", core: { ...f.core, nd: 10, tipo: "combatente", patamar: "comum", origem: { id: "inato" } } }; })();
const dOgro = deriveAfty(ogroF);
const dLia = deriveAfty(liaF);

let nId = 1;
const gerarId = (p) => `${p}_t${nId++}`;
let relogio = 9000;
const agora = () => relogio++;
const ctxDe = (m) => ({ derivados: M.derivarEncontro(m).mapa, gerarId, agora });

function mundo() {
  let w = mundoDe(M.criarEncontro({ grupo: "site", id: "eT40", agora: () => 1 }), {}, {});
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(snapGob, { chave: "fm_creatures_v1", motor: "252", id: "c_gob" }), iniciativa: 20 });
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(ogroF, { chave: "fm_creatures_afty_v1", derived: dOgro, id: "c_ogro" }), iniciativa: 15 });
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(liaF, { chave: "fm_creatures_afty_v1", derived: dLia, id: "c_lia" }), iniciativa: 10 });
  return w;
}
const combatente = (w, id) => w.encontro.combatentes.find((c) => c.id === id);
const estadoDe = (w, id) => M.estadoDoCombatente(combatente(w, id), w.sessoes);
const lado = (w, id) => {
  const c = combatente(w, id);
  return { id, motor: c.motor, derivado: M.derivarEncontro(w).mapa[id], estado: estadoDe(w, id) };
};
let w = mundo();
t("as três fichas derivam", Object.keys(M.derivarEncontro(w).erros), []);
const dGob = lado(w, "c_gob").derivado;

/* ---------------------------------------------------------------- 3b. leituras da 2.5.2 */

t("Ações ao vivo sem modificador: a lista da ficha", Mo.motor252.acoesAoVivo(estadoDe(w, "c_gob"), dGob).map((a) => a.toHit), [7, null, 2]);
{
  const bencao = V.novoModificadorManual({ nome: "Bênção", stat: "acerto", valor: 2, duracao: "manual" });
  const cs = { ...estadoDe(w, "c_gob"), activeModifiers: [bencao] };
  const d = Mo.motor252.derivar(snapGob, cs);
  // Acerto 7 na ficha, +2 ao vivo: o delta (2) entra no toHit das Ações de Acerto (CombatantPanel.jsx:1511-1513).
  t("Ações ao vivo com +2 de Acerto: só as de Acerto sobem", Mo.motor252.acoesAoVivo(cs, d).map((a) => [a.toHit, a._acertoBuff ?? null]), [[9, 2], [null, null], [4, 2]]);
}
t("TR do painel: os quatro com ?? 0, a Integridade só se a ficha tem", [
  Mo.motor252.testeDeResistencia(dGob, "reflexos"), Mo.motor252.testeDeResistencia(dGob, "vontade"), Mo.motor252.testeDeResistencia(dGob, "integridade"),
], [{ tipo: "reflexos", rotulo: "Reflexos", bonus: 6, margem: 20 }, { tipo: "vontade", rotulo: "Vontade", bonus: 0 }, null]);
t("RD antes do dano: Geral 5, e com Ignorar RD sobra a Irredutível 2", [
  Mo.motor252.rdAntesDoDano(estadoDe(w, "c_gob"), dGob), Mo.motor252.rdAntesDoDano({ ...estadoDe(w, "c_gob"), ignorarRdAtivo: true }, dGob),
], [5, 2]);
t("leitura sem derivado lança Ficha sem Cálculo", (() => { try { Mo.motor252.acoesAoVivo({}, null); return "sem erro"; } catch (e) { return e.message; } })(), "Ficha sem Cálculo");
t("as leituras novas não entram na interface obrigatória", ["acoesAoVivo", "margemDeAtaque", "testeDeResistencia", "rdAntesDoDano", "condicaoImune"].filter((v) => Mo.VERBOS_DO_MOTOR.includes(v)), []);
t("o marcador continua com a interface inteira", Mo.faltasDoAdaptador(Mo.motorMarcador), []);

/* ---------------------------------------------------------------- 4. ataque e crítico da 2.5.2 */

const usoGarra = AT.usoDaAcao252(GARRA, dGob);
t("uso da Garra", usoGarra, {
  motor: "252", id: "a_garra", rotulo: "Garra", ataque: { bonus: 7, margem: 19, categoria: null }, tr: null,
  dano: { notacao: "2d6+3", tipo: "cortante" }, custoPe: 3, raioNegro: null, condicoes: [],
});
t("rangeType da Ação: cac é corpo a corpo, distancia é distância", [AT.usoDaAcao252({ ...GARRA, rangeType: "cac" }, dGob).ataque.categoria, AT.usoDaAcao252({ ...GARRA, rangeType: "distancia" }, dGob).ataque.categoria], ["corpo", "distancia"]);
{
  const comAptidao = (chaves) => ({ ...dGob, snapshot: { ...dGob.snapshot, aptidoesEspeciais: chaves.map((key) => ({ key })) } });
  t("Raio Negro da criatura: a Aptidão dá o 20, o Abençoado dá o 19", [
    AT.usoDaAcao252(GARRA, comAptidao(["raio_negro"])).raioNegro, AT.usoDaAcao252(GARRA, comAptidao(["raio_negro", "abencoado_faiscas_negras"])).raioNegro,
    AT.usoDaAcao252(GARRA, comAptidao(["abencoado_faiscas_negras"])).raioNegro,
  ], [{ limiar: 20 }, { limiar: 19 }, null]);
}
t("condições da Ação no uso", AT.usoDaAcao252({ ...SOPRO, conditions: [{ name: "Caído", level: "fraca" }, { name: "" }, null] }, dGob).condicoes, [{ nome: "Caído", forca: "fraca" }]);
t("uso do Sopro: TR de Reflexos, metade no sucesso", AT.usoDaAcao252(SOPRO, dGob).tr, { cd: 15, tipo: "reflexos", efeito: "metade" });
t("uso sem cost: custo desconhecido (null), não zero", AT.usoDaAcao252(SEM_CUSTO, dGob).custoPe, null);

const semFicha = (r) => { if (!r) return r; const { id: _i, ts: _t, ...resto } = r; return resto; };
t("ataque da 2.5.2 = rolarPedido252 com o mesmo sorteio", semFicha(AT.rolarAtaqueDoUso(usoGarra, {}, sorteio(7))),
  semFicha(rolarPedido252({ tipo: "teste", rotulo: "Garra · Acerto", bonus: 7, margem: 19 }, {}, sorteio(7))));
t("dano da 2.5.2 = rolarPedido252 com o mesmo sorteio", semFicha(AT.rolarDanoDoUso(usoGarra, {}, sorteio(3))),
  semFicha(rolarPedido252({ tipo: "dano", rotulo: "Garra · Dano", notacao: "2d6+3" }, {}, sorteio(3))));
// Todo d6 sai 4 com o sorteio 0,5: normal 2d6+3 = 11, crítico 4d6+3 = 19 (p.307: os dados duas vezes, o modificador uma).
const danoNormal = AT.rolarDanoDoUso(usoGarra, {}, fixo(0.5));
const danoCrit = AT.rolarDanoDoUso(usoGarra, { critico: true }, fixo(0.5));
t("crítico da 2.5.2: dobra os dados, o fixo uma vez", [danoNormal.total, danoCrit.total, danoCrit.critico, danoCrit.dados.length, danoCrit.formula], [11, 19, true, 4, "2d6+3"]);

/* Uma rolagem de ataque montada à mão, na forma do rolarTeste. */
const d20 = (natural, bonus = 7) => ({ tipo: "teste", natural, total: natural + bonus, d20: [natural], formula: `d20+${bonus}`, critico: natural === 20, pifia: natural === 1 });
const passo = (chave, { atacante, alvo, uso, rolagens = {}, extra = {}, chaveVtt = null }) => REG.prepararPasso({
  chave, chaveVtt, combatenteId: atacante.id, entrada: { usoId: uso.id ?? "u", alvos: [alvo.id], rolagem: AT.rolagemParaPasso(rolagens.ataque ?? rolagens.dano ?? null) },
  motorDoAtacante: atacante.motor, motorDoAlvo: alvo.motor, contexto: { atacante, alvo, uso, rolagens, ...extra },
});
const gob = lado(w, "c_gob");
const ogro = lado(w, "c_ogro");
const lia = lado(w, "c_lia");
t("controle: Defesa do Ogro no derivado", Number.isFinite(ogro.derivado.defesa), true);
const DEF = ogro.derivado.defesa;
{
  const acerto = passo("ataqueContraDefesa", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(DEF - 7) } });
  t("2.5.2 contra Afty: total igual à Defesa acerta (p.279)", [acerto.acao, acerto.avisos, acerto.passo.motorDoAtacante, acerto.passo.resultado.dados], ["previa", ["Acertou"], "252", [{ lados: 20, valor: DEF - 7 }]]);
  const erro = passo("ataqueContraDefesa", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(DEF - 8 > 1 ? DEF - 8 : 2) } });
  t("um abaixo erra", erro.avisos, ["Errou"]);
  t("o mesmo resultado do CL1 direto", acerto.passo.resultado.critico, resolveAtaque({ rolagem: d20(DEF - 7), alvo: { defesa: DEF }, margem: 19 }).critico);
  const um = passo("ataqueContraDefesa", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(1, 99) } });
  t("1 natural erra e é desastre (p.307)", um.avisos, ["Errou", "Desastre"]);
  const total = passo("ataqueContraDefesa", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(15) }, extra: { posicao: { cobertura: "total" } } });
  t("Cobertura Total: aviso sem operação, não é Manual (p.294)", [total.acao, total.manualPorque, total.avisos, total.passo.resultado.operacoes], ["previa", null, ["Cobertura Total Impede o Ataque"], []]);
  const camuflado = passo("ataqueContraDefesa", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(18) }, extra: { posicao: { camuflagem: "leve" } } });
  t("camuflagem sem o d10: Manual", camuflado.aviso, "Falta o d10 da Camuflagem");
  const semRolagem = passo("ataqueContraDefesa", { atacante: gob, alvo: ogro, uso: usoGarra });
  t("sem rolagem: Manual", semRolagem.aviso, "Falta a Rolagem do Ataque");

  // Crítico pela margem 19 da ficha, desde que acerte pela Defesa.
  const crit = passo("critico", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(19, 50), dano: danoCrit } });
  t("crítico 2.5.2 na margem 19: Automático, com os 4 dados", [crit.acao, crit.passo.resultado.critico, crit.passo.resultado.raioNegro, crit.passo.resultado.dados.length], ["aplicar", true, false, 4]);
  const naoBate = passo("critico", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(20), dano: danoNormal } });
  t("crítico com o dano normal: Manual", [naoBate.acao, naoBate.aviso], ["nada", "Dano Sem o Crítico"]);
  // Raio Negro da 2.5.2, a conta do Afty (autor, 2026-12-09): 4d6 critáveis (16) mais a metade (24), o fixo uma vez: 27.
  const usoRaio = { ...usoGarra, ataque: { ...usoGarra.ataque, categoria: "corpo" }, raioNegro: { limiar: 20 } };
  const danoRaio = AT.rolarDanoDoUso(usoRaio, { modoDano: "raio_negro" }, fixo(0.5));
  t("dano do Raio Negro da 2.5.2 = rolarDano no modo raio_negro", [danoRaio.total, danoRaio.critico, danoRaio.raioNegro, danoRaio.formula], [27, true, true, "2d6+3"]);
  const raio = passo("critico", { atacante: gob, alvo: ogro, uso: usoRaio, rolagens: { ataque: d20(20), dano: danoRaio } });
  t("Raio Negro da 2.5.2: Automático, sem aviso", [raio.acao, raio.passo.resultado.critico, raio.passo.resultado.raioNegro, raio.avisos], ["aplicar", true, true, []]);
  const gatilho = (uso, natural) => passo("critico", { atacante: gob, alvo: ogro, uso, rolagens: { ataque: d20(natural, 50), dano: danoRaio } }).aviso;
  t("gatilho do Raio Negro como no Afty", [
    gatilho(usoRaio, 19), gatilho({ ...usoRaio, raioNegro: { limiar: 19 } }, 19) ?? null, gatilho({ ...usoRaio, raioNegro: null }, 20),
    gatilho({ ...usoRaio, ataque: { ...usoRaio.ataque, categoria: "distancia" } }, 20), gatilho({ ...usoRaio, ataque: { ...usoRaio.ataque, categoria: null } }, 20),
  ], ["Raio Negro Sem o Natural", null, "Raio Negro Sem a Aptidão", "Raio Negro Só Corpo a Corpo", "Falta o Alcance do Ataque"]);
}

/* ---------------------------------------------------------------- 5. crítico e Raio Negro do Afty */
{
  const grupos = [{ dados: 2, faces: 8, fixo: 4, momento: "durante", multiplica: true }, { dados: 1, faces: 6, fixo: 0, momento: "apos", multiplica: true }];
  const usoAfty = { motor: "afty", id: "u_soco", rotulo: "Soco", ataque: { bonus: 5, margem: 20, categoria: "corpo" }, tr: null, dano: { grupos, tipo: "ct" }, custoPe: 2, raioNegro: { limiar: 20 } };
  const rCrit = AT.rolarDanoDoUso(usoAfty, { critico: true }, fixo(0.5));
  const rRaio = AT.rolarDanoDoUso(usoAfty, { modoDano: "raio_negro" }, fixo(0.5));
  // d8 sai 5 e d6 sai 4. Crítico: 4d8 (20) + 4 + 1d6 após (4) = 28. Raio Negro: os 20 critáveis viram 30, e o resto soma: 38.
  t("o dano do Afty é o rolarDano da Ficha", [rCrit.total, rRaio.total, rRaio.raioNegro], [28, 38, true]);
  t("e igual ao rolarDano direto", semFicha(rCrit), semFicha(rolarDano({ rotulo: "Soco · Dano", grupos, fixo: 0, modoDano: "critico", tom: "dano", detalharDados: true }, fixo(0.5))));
  const ataque = { ...rolarTeste({ rotulo: "Soco", bonus: 5, tipoTeste: "ataque" }, fixo(0.999)) };
  t("controle: o d20 da Ficha saiu 20", ataque.natural, 20);
  const c = passo("critico", { atacante: lia, alvo: ogro, uso: usoAfty, rolagens: { ataque, dano: rRaio } });
  t("Afty: crítico e Raio Negro lidos da rolagem", [c.acao, c.passo.resultado.critico, c.passo.resultado.raioNegro, c.passo.motorDoAtacante], ["aplicar", true, true, "afty"]);
  t("os dados no passo, com as faces de cada grupo", c.passo.resultado.dados.map((x) => x.lados), [8, 8, 8, 8, 6]);
  const naoCrit = passo("critico", { atacante: lia, alvo: ogro, uso: usoAfty, rolagens: { ataque: d20(10, 30), dano: rCrit } });
  t("acerto comum com dano crítico: Manual", naoCrit.aviso, "Dano Crítico Sem Crítico");
}

/* ---------------------------------------------------------------- 6. dano no alvo, RD uma vez */
{
  const dano20 = { tipo: "dano", total: 20, dados: [5, 5], formula: "2d6+10" };
  const dano100 = { tipo: "dano", total: 100, dados: [], formula: "20d6+30" };
  // A RD de cada tipo é a do derivado do Ogro (a Geral do Patamar mais a do tipo, aba Defesas): o item não a calcula.
  const rdCt = ogro.derivado.defesasDano.porTipo.ct.rd;
  const rdQ = ogro.derivado.defesasDano.porTipo.queimante.rd;
  t("controle: a RD de ct inclui os 4 da aba Defesas e o Ogro resiste a queimante", [rdCt >= 4, ogro.derivado.defesasDano.porTipo.queimante.estados], [true, ["resistente"]]);
  // Garra (cortante) no Ogro: o par é ct. 100 menos a RD do tipo, e a operação sai com o final e sem tipoDano.
  const p = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { dano: dano100 }, extra: { acertou: true } });
  const semRecebido = (ops) => ops.map(({ entrada: { recebido: _r, ...entrada }, ...o }) => ({ ...o, entrada }));
  t("2.5.2 no Afty: tipo ct e a RD do Afty", [p.passo.resultado.tipo, p.passo.resultado.rdAplicada, semRecebido(p.passo.resultado.operacoes)], ["ct", rdCt, [{ tipo: "dano", alvo: "c_ogro", entrada: { valor: 100 - rdCt } }]]);
  // T-46: a operação leva a entrada crua do CL1 para o aplicaDanoRecebido do motor do alvo.
  t("o dano no Afty leva a entrada crua do CL1", p.passo.resultado.operacoes[0].entrada.recebido,
    { total: 100, tipo: "ct", tr: null, desempate: null, rdIgnorada: 0, ataqueId: "a_garra", acertou: true, ataque: { acertou: true, categoria: null } });
  const pv0 = estadoDe(w, "c_ogro").hpAtual;
  const ap = O.operarPassoDeAutomacao(w, p.passo, { autor: MESTRE }, ctxDe(w));
  t("aplicado: o Ogro perde o final, a RD não sai de novo", [ap.resultados.map((r) => [r.ok, r.erro]), pv0 - estadoDe(ap.mundo, "c_ogro").hpAtual], [[[true, null]], 100 - rdCt]);
  t("a operação leva a origem e os motores para o Registro", ap.operacoes[0].entrada.automacao, { chave: "danoECura", origem: "sugerido", motorDoAtacante: "252", motorDoAlvo: "afty" });
  t("e tem Desfazer como toda operação", O.prepararDesfazer(ap.mundo, { alvo: "c_ogro", operacaoId: ap.operacoes[0].id }, MESTRE, ctxDe(ap.mundo)).erro ?? null, null);

  const prev = passo("danoPorTipo", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { dano: dano100 }, extra: { acertou: true } });
  t("Dano por Tipo só mostra: nenhuma operação", [prev.passo.resultado.tipo, prev.passo.resultado.rdAplicada, prev.passo.resultado.operacoes], ["ct", rdCt, []]);

  // Sopro (queimante) no Ogro resistente, TR com sucesso: 100, metade do TR 50, Resistência 25, menos a RD (p.365).
  const usoSopro = AT.usoDaAcao252(SOPRO, dGob);
  const s = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano100, tr: { total: 30, natural: 20 } } });
  t("TR com sucesso e Resistência", semRecebido(s.passo.resultado.operacoes), [{ tipo: "dano", alvo: "c_ogro", entrada: { valor: Math.max(0, 25 - rdQ) } }]);
  t("uso sem ataque: o recebido sem ataqueId e sem Sequência", [s.passo.resultado.operacoes[0].entrada.recebido.ataqueId, "ataque" in s.passo.resultado.operacoes[0].entrada.recebido], [null, false]);

  // T-41: a cobertura soma no TR de Reflexos do alvo (p.294). Rolou 13 contra CD 15: com Meia (+2) passa, sem ela falha.
  const comMeia = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano100, tr: { total: 13, natural: 9 } }, extra: { posicao: { cobertura: "meia" } } });
  const semCob = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano100, tr: { total: 13, natural: 9 } } });
  t("Meia Cobertura soma +2 no TR de Reflexos", [comMeia.passo.resultado.operacoes[0].entrada.valor, semCob.passo.resultado.operacoes[0].entrada.valor], [Math.max(0, 25 - rdQ), Math.max(0, 50 - rdQ)]);
  const trMeia = passo("trDoAlvo", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { tr: { total: 13, natural: 9 } }, extra: { posicao: { cobertura: "meia" } } });
  t("o TR mostra o bônus da cobertura", trMeia.avisos, ["Sucesso no TR", "Cobertura +2 no TR"]);
  const trTres = passo("trDoAlvo", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { tr: { total: 11, natural: 7 } }, extra: { posicao: { cobertura: "tres_quartos" } } });
  t("Três Quartos soma +4", trTres.avisos, ["Sucesso no TR", "Cobertura +4 no TR"]);
  const usoFort = { ...usoSopro, tr: { ...usoSopro.tr, tipo: "fortitude" } };
  t("outro TR não ganha a cobertura", passo("trDoAlvo", { atacante: gob, alvo: ogro, uso: usoFort, rolagens: { tr: { total: 13, natural: 9 } }, extra: { posicao: { cobertura: "meia" } } }).avisos, ["Falha no TR"]);

  // Cobertura Total: alvo único não pode ser alvo direto (p.294). Área fica com a DR-17.
  const tot = { posicao: { cobertura: "total" } };
  const bloqueios = ["trDoAlvo", "danoPorTipo", "danoECura"].map((ch) => passo(ch, { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano100, tr: { total: 3, natural: 1 } }, extra: tot }));
  t("Cobertura Total bloqueia TR, Dano por Tipo e Dano Aplicado", bloqueios.map((b) => [b.manualPorque, b.avisos, b.passo.resultado.operacoes]), Array(3).fill([null, ["Cobertura Total Impede o Ataque"], []]));
  const naArea = passo("danoECura", { atacante: gob, alvo: ogro, uso: { ...usoSopro, area: true }, rolagens: { dano: dano100, tr: { total: 3, natural: 1 } }, extra: tot });
  t("em área a Cobertura Total não bloqueia aqui", naArea.passo.resultado.operacoes.length, 1);

  // T-46: Perda de Vida tem operação própria, sem tipo, TR nem RD.
  const usoPerda = { ...usoSopro, tr: null, dano: { notacao: "2d6", tipo: null, modo: "perdaDeVida" } };
  const perda = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoPerda, rolagens: { dano: dano20 } });
  t("Perda de Vida vira a operação perdaDeVida", [perda.aviso, perda.avisos, perda.manualPorque, perda.passo.resultado.operacoes], [null, [], null, [{ tipo: "perdaDeVida", alvo: "c_ogro", entrada: { valor: 20 } }]]);
  const f = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano100, tr: { total: 3, natural: 1 } } });
  t("TR com falha: só a Resistência", f.passo.resultado.operacoes[0].entrada.valor, Math.max(0, 50 - rdQ));
  const semTr = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano20 } });
  t("sem a rolagem do TR: Manual", semTr.aviso, "Falta a Rolagem do TR");
  const dito = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoSopro, rolagens: { dano: dano100 }, extra: { trResultado: "sucesso" } });
  t("o TR dito pela mesa vale", dito.passo.resultado.operacoes[0].entrada.valor, Math.max(0, 25 - rdQ));
  const errou = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(2), dano: dano20 } });
  t("errou: nada a aplicar", [errou.acao, errou.passo.resultado.operacoes, errou.avisos], ["previa", [], ["Errou"]]);

  // Afty (ct) no Goblin: o par é cortante, a operação sai com 20, e o verbo do m252 abate a RD Geral 5: Vida 100 para 85.
  const usoLia = { motor: "afty", id: "u_corte", rotulo: "Corte", ataque: null, tr: null, dano: { grupos: [{ dados: 2, faces: 6 }], tipo: "ct" }, custoPe: 0 };
  const g = passo("danoECura", { atacante: lia, alvo: gob, uso: usoLia, rolagens: { dano: dano20 } });
  t("Afty na 2.5.2: cortante, RD 5 informada, operação antes da RD", [g.passo.resultado.tipo, g.passo.resultado.rdAplicada, g.passo.resultado.operacoes], ["cortante", 5, [{ tipo: "dano", alvo: "c_gob", entrada: { valor: 20 } }]]);
  const ag = O.operarPassoDeAutomacao(w, g.passo, { autor: MESTRE }, ctxDe(w));
  t("aplicado pelo verbo do m252: Vida 85 (RD uma vez)", estadoDe(ag.mundo, "c_gob").hpCurrent, 85);
  const xyz = passo("danoECura", { atacante: lia, alvo: gob, uso: { ...usoLia, dano: { ...usoLia.dano, tipo: "xyz" } }, rolagens: { dano: dano20 } });
  t("tipo sem par: Manual com o aviso do item", [xyz.acao, xyz.manualPorque, xyz.aviso], ["nada", "semDado", "Tipo Sem Equivalente"]);
  /* Encontro salvo com a chave da opção que saiu: ela fica guardada, ninguém a lê, e a tradução acontece. */
  const salvo = normalizarChaveVtt({ versao: 1, encontroId: "eT40", automacao: { itens: { tipoEntreMotores: "desligado", critico: "sugerir" } } });
  t("a chave salva segue guardada", salvo.automacao.itens, { tipoEntreMotores: "desligado", critico: "sugerir" });
  t("mexer noutro item não a apaga", CAT.comModoDaMesa(salvo, "critico", "automatico").automacao.itens, { tipoEntreMotores: "desligado", critico: "automatico" });
  const comSalvo = passo("danoECura", { atacante: lia, alvo: gob, uso: usoLia, rolagens: { dano: dano20 }, chaveVtt: salvo });
  t("com Desligado salvo, o dano entre livros ainda sai traduzido", [comSalvo.acao, comSalvo.passo.resultado.tipo], ["previa", "cortante"]);
  const almaPasso = passo("danoECura", { atacante: lia, alvo: gob, uso: { ...usoLia, dano: { ...usoLia.dano, tipo: "alma" } }, rolagens: { dano: dano20 } });
  t("dano na Alma da 2.5.2: operação de Alma", almaPasso.passo.resultado.operacoes, [{ tipo: "alma", alvo: "c_gob", entrada: { modo: "dano", valor: 20 } }]);
  const ajustado = passo("danoECura", { atacante: lia, alvo: gob, uso: usoLia, rolagens: { dano: dano20 }, extra: { valorFinal: 7 } });
  t("valor digitado: usado como está", [ajustado.passo.resultado.operacoes, ajustado.avisos], [[{ tipo: "dano", alvo: "c_gob", entrada: { valor: 7 } }], ["Valor Ajustado"]]);
  const cura = passo("danoECura", { atacante: lia, alvo: gob, uso: { ...usoLia, dano: { ...usoLia.dano, cura: true } }, rolagens: { dano: { tipo: "dano", total: 12, dados: [] } } });
  t("cura: operação de Cura com o total", cura.passo.resultado.operacoes, [{ tipo: "cura", alvo: "c_gob", entrada: { valor: 12, externa: false } }]);
  // As defesas da ficha da 2.5.2 ANTES da RD (autor, 2026-12-09): Imunidade anula, Resistência é metade, Vulnerabilidade
  // é 1,5x. O tipo da ficha é texto livre ("veneno", "energia_reversa"), lido pela tabela da DR-18, e o nível não conta.
  const comDefesas = (defenses) => ({ ...gob, derivado: { ...gob.derivado, snapshot: { ...gob.derivado.snapshot, defenses } } });
  const gobDef = comDefesas({ imunidades: [{ tipo: "veneno", nivel: "extrema" }], resistencias: [{ tipo: "queimante", nivel: "forte" }], vulnerabilidades: [{ tipo: "energia_reversa", nivel: "forte" }], condicoesImunes: ["envenenado"] });
  const noGob = (tipo, extra = {}, alvo = gobDef, rolagem = dano20) => passo("danoECura", { atacante: lia, alvo, uso: { ...usoLia, dano: { ...usoLia.dano, tipo } }, rolagens: { dano: rolagem }, extra });
  t("defesas da ficha 2.5.2: imune 0, resistente metade, vulnerável 1,5x, o resto como veio", [
    noGob("venenoso").passo.resultado.operacoes[0].entrada.valor, noGob("queimante").passo.resultado.operacoes[0].entrada.valor,
    noGob("energia_reversa").passo.resultado.operacoes[0].entrada.valor, noGob("ct").passo.resultado.operacoes[0].entrada.valor,
  ], [0, 10, 30, 20]);
  t("a RD informada sai do valor depois das defesas", [noGob("venenoso").passo.resultado.rdAplicada, noGob("queimante").passo.resultado.rdAplicada], [0, 5]);
  const aq = O.operarPassoDeAutomacao(w, noGob("queimante").passo, { autor: MESTRE }, ctxDe(w));
  t("aplicado: Resistência antes da RD Geral, 20 vira 10, menos 5: Vida 95", estadoDe(aq.mundo, "c_gob").hpCurrent, 95);
  const sopro2 = passo("danoECura", { atacante: lia, alvo: gobDef, uso: { ...usoLia, tr: { cd: 15, tipo: "reflexos", efeito: "metade" }, dano: { ...usoLia.dano, tipo: "queimante" } }, rolagens: { dano: dano100, tr: { total: 30, natural: 15 } } });
  t("metade do TR e Resistência: 100, 50, 25 (p.365)", sopro2.passo.resultado.operacoes[0].entrada.valor, 25);
  t("nome da ficha casa exato, sem prefixo", noGob("queimante", {}, comDefesas({ resistencias: [{ tipo: "queim" }] })).passo.resultado.operacoes[0].entrada.valor, 20);
  const conflito = comDefesas({ resistencias: [{ tipo: "queimante" }], vulnerabilidades: [{ tipo: "queimante" }] });
  t("defesas em conflito: Manual, e o desempate da mesa resolve", [noGob("queimante", {}, conflito).aviso, noGob("queimante", { desempate: "vulneravel" }, conflito).passo.resultado.operacoes[0].entrada.valor], ["Defesas em Conflito", 30]);
  t("Imunidade a Condições não mexe no dano", noGob("ct", {}, comDefesas({ condicoesImunes: ["ct", "cortante"] })).passo.resultado.operacoes[0].entrada.valor, 20);

  // Dano sem tipo: só a RD Geral, com aviso (autor, 2026-12-09).
  const semTipoGob = noGob(null, {}, gob);
  t("sem tipo na 2.5.2: a operação antes da RD Geral, com aviso", [semTipoGob.acao, semTipoGob.passo.resultado.operacoes[0].entrada, semTipoGob.passo.resultado.rdAplicada, semTipoGob.avisos], ["previa", { valor: 20 }, 5, ["Sem Tipo de Dano"]]);
  t("controle: o Ogro tem RD Geral no derivado", Number.isInteger(ogro.derivado.rdGeral) && ogro.derivado.rdGeral > 0, true);
  const semTipoOgro = passo("danoECura", { atacante: gob, alvo: ogro, uso: { ...usoGarra, dano: { notacao: "2d6+3", tipo: null } }, rolagens: { dano: dano100 }, extra: { acertou: true } });
  t("sem tipo no Afty: 100 menos a RD Geral, com aviso", [semTipoOgro.passo.resultado.operacoes, semTipoOgro.passo.resultado.rdAplicada, semTipoOgro.avisos],
    [[{ tipo: "dano", alvo: "c_ogro", entrada: { valor: 100 - ogro.derivado.rdGeral } }], ogro.derivado.rdGeral, ["Sem Tipo de Dano"]]);
  const semDerivado = passo("danoECura", { atacante: lia, alvo: { ...gob, derivado: null }, uso: usoLia, rolagens: { dano: dano20 } });
  t("alvo sem cálculo: Manual", semDerivado.aviso, "Ficha sem Cálculo");
}

/* ---------------------------------------------------------------- 6a. Raio Negro no alvo: sem Resistência e sem RD */
{
  const dano100 = { tipo: "dano", total: 100, dados: [], formula: "20d6+30" };
  const raio100 = { ...dano100, critico: true, raioNegro: true };
  const rdQ = ogro.derivado.defesasDano.porTipo.queimante.rd;
  const usoQ = { ...usoGarra, ataque: { ...usoGarra.ataque, categoria: "corpo" }, raioNegro: { limiar: 20 }, dano: { notacao: "2d6+3", tipo: "queimante" } };
  const normal = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoQ, rolagens: { ataque: d20(20, 50), dano: { ...dano100, critico: true } } });
  const comRaio = passo("danoECura", { atacante: gob, alvo: ogro, uso: usoQ, rolagens: { ataque: d20(20, 50), dano: raio100 } });
  // Ogro resiste a queimante: sem Raio Negro 100 vira 50 menos a RD do tipo. Com Raio Negro chegam os 100 (Livro p.192).
  t("Raio Negro no Afty: a Resistência e a RD saem", [normal.passo.resultado.operacoes[0].entrada.valor, comRaio.passo.resultado.operacoes[0].entrada.valor, comRaio.passo.resultado.rdAplicada], [Math.max(0, 50 - rdQ), 100, 0]);
  const semGatilho = passo("danoECura", { atacante: gob, alvo: ogro, uso: { ...usoQ, raioNegro: null }, rolagens: { ataque: d20(20, 50), dano: raio100 } });
  t("Raio Negro sem o gatilho: Manual também no dano", [semGatilho.acao, semGatilho.aviso], ["nada", "Raio Negro Sem a Aptidão"]);

  // Afty no Goblin: o verbo do m252 ignora a RD Geral só neste dano, e a Irredutível segue de piso como no painel (o Raio
  // Negro não atravessa a Irredutível, autor 2026-12-09).
  const usoSoco = { motor: "afty", id: "u_soco2", rotulo: "Soco", ataque: { bonus: 5, margem: 20, categoria: "corpo" }, tr: null, dano: { grupos: [{ dados: 2, faces: 6 }], tipo: "ct" }, custoPe: 0, raioNegro: { limiar: 20 } };
  const noGob = passo("danoECura", { atacante: lia, alvo: gob, uso: usoSoco, rolagens: { ataque: d20(20, 50), dano: { tipo: "dano", total: 20, dados: [], critico: true, raioNegro: true } } });
  t("Raio Negro na 2.5.2: a operação leva o ignoraRD, a RD informada é a Irredutível", [noGob.passo.resultado.operacoes[0].entrada, noGob.passo.resultado.rdAplicada], [{ valor: 20, ignoraRD: Number.MAX_SAFE_INTEGER }, 2]);
  const ap = O.operarPassoDeAutomacao(w, noGob.passo, { autor: MESTRE }, ctxDe(w));
  t("aplicado: 20 menos a Irredutível 2, Vida 82, e o Ignorar RD do painel volta como estava", [ap.resultados[0].ok, estadoDe(ap.mundo, "c_gob").hpCurrent, estadoDe(ap.mundo, "c_gob").ignorarRdValor ?? "sem campo"], [true, 82, estadoDe(w, "c_gob").ignorarRdValor ?? "sem campo"]);
  const gobDef = { ...gob, derivado: { ...gob.derivado, snapshot: { ...gob.derivado.snapshot, defenses: { resistencias: [{ tipo: "cortante" }], vulnerabilidades: [{ tipo: "perfurante" }], imunidades: [{ tipo: "impacto" }] } } } };
  const r = (tipo) => passo("danoECura", { atacante: lia, alvo: gobDef, uso: { ...usoSoco, dano: { ...usoSoco.dano, tipo } }, rolagens: { ataque: d20(20, 50), dano: { tipo: "dano", total: 20, dados: [], critico: true, raioNegro: true } } }).passo.resultado.operacoes[0].entrada.valor;
  t("Raio Negro na ficha 2.5.2: tira a Resistência, a Vulnerabilidade e a Imunidade ficam", [r("ct"), r("pf"), r("im")], [20, 30, 0]);
  t("o verbo do m252 sem ignoraRD é o setVital de sempre", Mo.motor252.aplicarDano(estadoDe(w, "c_gob"), dGob, 20).hpCurrent, 85);
}

/* ---------------------------------------------------------------- 6c. condições na falha do TR */
{
  t("condições entre as edições: tabela explícita, Sangramento muda de forma", [
    AT.condicaoNoMotorDoAlvo({ nome: "caido", forca: "fraca" }, "252", "afty"), AT.condicaoNoMotorDoAlvo({ nome: "sangramento forte" }, "252", "afty"),
    AT.condicaoNoMotorDoAlvo({ nome: "desarmar" }, "252", "afty"), AT.condicaoNoMotorDoAlvo({ nome: "Imóvel", forca: "forte" }, "afty", "252"),
    AT.condicaoNoMotorDoAlvo({ nome: "Sangramento", sangramento: "medio" }, "afty", "252"), AT.condicaoNoMotorDoAlvo({ nome: "Indefeso" }, "afty", "252"),
    AT.condicaoNoMotorDoAlvo({ nome: "Envenenado", rodadas: 2 }, "afty", "afty"), AT.condicaoNoMotorDoAlvo({ nome: "Enjoado" }, "252", "252"),
  ], [
    { condicao: { nome: "Caído", forca: "fraca" } }, { condicao: { nome: "Sangramento", sangramento: "forte" } }, { semPar: true },
    { condicao: { name: "imovel", level: "forte" } }, { condicao: { name: "sangramento medio", level: null } }, { semPar: true },
    { condicao: { nome: "Envenenado", rodadas: 2 } }, { condicao: { name: "enjoado", level: null } },
  ]);
  t("toda condição da 2.5.2 com par tem a volta", Object.keys(AT.CONDICAO_252_PARA_AFTY).filter((k) => AT.condicaoNoMotorDoAlvo({ nome: AT.CONDICAO_252_PARA_AFTY[k] }, "afty", "252").condicao?.name !== k), []);

  const PICADA = { id: "a_picada", name: "Picada", type: "comum", attackType: "tr_individual", cd: 15, trType: "fortitude", damage: null, conditions: [{ name: "envenenado", level: "media" }] };
  const usoPicada = AT.usoDaAcao252(PICADA, dGob);
  t("uso da Picada: TR sem dano e a condição", [usoPicada.tr, usoPicada.dano, usoPicada.condicoes], [{ cd: 15, tipo: "fortitude", efeito: "nenhum" }, null, [{ nome: "envenenado", forca: "media" }]]);
  const falha = passo("trDoAlvo", { atacante: gob, alvo: lia, uso: usoPicada, rolagens: { tr: { total: 3, natural: 2 } } });
  t("falha no TR: a condição entra, no nome do Afty", [falha.acao, falha.avisos, falha.passo.resultado.operacoes],
    ["previa", ["Falha no TR"], [{ tipo: "condicao", alvo: "c_lia", entrada: { modo: "adicionar", condicao: { nome: "Envenenado", forca: "media", rodadas: 1 }, aplicadorId: "c_gob" } }]]);
  t("sucesso no TR: nenhuma condição", passo("trDoAlvo", { atacante: gob, alvo: lia, uso: usoPicada, rolagens: { tr: { total: 30, natural: 20 } } }).passo.resultado.operacoes, []);
  const ap = O.operarPassoDeAutomacao(w, falha.passo, { autor: MESTRE }, ctxDe(w));
  t("aplicada pelo verbo do Afty: Lia Envenenada", [ap.resultados[0].ok, (estadoDe(ap.mundo, "c_lia").condicoes ?? []).map((c) => c.nome ?? c)], [true, ["Envenenado"]]);

  const noGob = passo("trDoAlvo", { atacante: gob, alvo: gob, uso: usoPicada, rolagens: { tr: { total: 3, natural: 2 } } });
  const ag = O.operarPassoDeAutomacao(w, noGob.passo, { autor: MESTRE }, ctxDe(w));
  t("2.5.2 na 2.5.2: aplicada pelo verbo do m252", [ag.resultados[0].ok, (estadoDe(ag.mundo, "c_gob").activeConditions ?? []).map((c) => c.name)], [true, ["envenenado"]]);
  const gobImune = { ...gob, derivado: { ...gob.derivado, snapshot: { ...gob.derivado.snapshot, defenses: { condicoesImunes: ["Envenenado"] } } } };
  const imune = passo("trDoAlvo", { atacante: gob, alvo: gobImune, uso: usoPicada, rolagens: { tr: { total: 3, natural: 2 } } });
  t("Imunidade a Condições da 2.5.2: barra com aviso", [imune.acao, imune.avisos, imune.passo.resultado.operacoes], ["previa", ["Falha no TR", "Imune a Condição"], []]);
  const escada = { ...gob, derivado: { ...gob.derivado, snapshot: { ...gob.derivado.snapshot, defenses: { condicoesImunes: ["sangramento medio"] } } } };
  const sangra = passo("trDoAlvo", { atacante: gob, alvo: escada, uso: { ...usoPicada, condicoes: [{ nome: "sangramento fraco" }] }, rolagens: { tr: { total: 3, natural: 2 } } });
  t("a escada do Sangramento: imune ao Médio é imune ao Fraco", sangra.avisos, ["Falha no TR", "Imune a Condição"]);
  const semPar = passo("trDoAlvo", { atacante: gob, alvo: lia, uso: { ...usoPicada, condicoes: [{ nome: "desarmar" }] }, rolagens: { tr: { total: 3, natural: 2 } } });
  t("condição sem par: Manual", [semPar.acao, semPar.aviso], ["nada", "Condição Sem Equivalente"]);

  const comAtaque = { ...usoPicada, ataque: { bonus: 7, margem: 20, categoria: "corpo" } };
  t("com ataque: a condição só entra se o ataque acertou", [
    passo("trDoAlvo", { atacante: gob, alvo: lia, uso: comAtaque, rolagens: { tr: { total: 3, natural: 2 } }, extra: { acertou: false } }).passo.resultado.operacoes.length,
    passo("trDoAlvo", { atacante: gob, alvo: lia, uso: comAtaque, rolagens: { tr: { total: 3, natural: 2 } }, extra: { acertou: true } }).passo.resultado.operacoes.length,
  ], [0, 1]);
  const acertoCerto = passo("ataqueContraDefesa", { atacante: gob, alvo: lia, uso: { ...comAtaque, tr: null, ataque: { bonus: 99, margem: 20 } }, rolagens: { ataque: d20(10, 99) } });
  t("acertou sem TR: aviso Condição Sem TR", acertoCerto.avisos, ["Acertou", "Condição Sem TR"]);
}

/* ---------------------------------------------------------------- 6a. a duração desce no turno de quem atacou (autor, 2026-12-22) */
{
  const passar = (m) => R(m, { tipo: "PROXIMO_TURNO", derivados: M.derivarEncontro(m).mapa });
  const inicio = R(mundo(), { tipo: "COMECAR", derivados: M.derivarEncontro(w).mapa });
  t("a luta começa na vez do Goblin", inicio.encontro.ativoId, "c_gob");
  const falhar = (m, de, em, uso) => {
    const p = passo("trDoAlvo", { atacante: lado(m, de), alvo: lado(m, em), uso, rolagens: { tr: { total: 3, natural: 2 } } });
    return O.operarPassoDeAutomacao(m, p.passo, { autor: MESTRE }, ctxDe(m)).mundo;
  };
  const uso = { motor: "252", rotulo: "Picada", tr: { cd: 15, tipo: "fortitude", efeito: "nenhum" }, dano: null, condicoes: [{ nome: "envenenado", rodadas: 1 }] };
  const lia = (m) => (estadoDe(m, "c_lia").condicoes ?? []).map((c) => [c.nome, c.aplicadorId ?? null]);
  const posta = falhar(inicio, "c_gob", "c_lia", uso);
  t("a condição em Lia leva quem atacou", lia(posta), [["Envenenado", "c_gob"]]);
  const fimGob = passar(posta);
  const fimOgro = passar(fimGob);
  const fimLia = passar(fimOgro);
  t("o fim do turno do alvo não a tira", [fimLia.encontro.ativoId, lia(fimLia)], ["c_gob", [["Envenenado", "c_gob"]]]);
  t("ela acaba no fim do turno seguinte de quem atacou", lia(passar(fimLia)), []);

  /* Alvo da 2.5.2 atacado fora do turno do atacante: cai no fim do turno dele, não no do alvo. */
  const gob = (m) => (estadoDe(m, "c_gob").activeConditions ?? []).map((c) => [c.name, c.duracao, c.aplicadorId ?? null]);
  const no252 = falhar(inicio, "c_ogro", "c_gob", { ...uso, motor: "afty", condicoes: [{ nome: "Envenenado" }] });
  t("a condição no alvo da 2.5.2 leva quem atacou", gob(no252), [["envenenado", 1, "c_ogro"]]);
  const vezDoOgro = passar(no252);
  t("o fim do turno do alvo não a tira da 2.5.2", gob(vezDoOgro), [["envenenado", 1, "c_ogro"]]);
  t("o fim do turno de quem atacou tira", gob(passar(vezDoOgro)), []);
}

/* ---------------------------------------------------------------- 6a2. Ação da 2.5.2 em alvo do Afty: a regra da 2.5.2 (N1, autor, 2026-12-22) */
{
  const conv = (c) => AT.condicaoNoMotorDoAlvo(c, "252", "afty").condicao;
  t("1 rodada, menos as permanentes (Caído e a escada do Sangramento), e a rodada que veio vale", [
    conv({ nome: "envenenado" }).rodadas, conv({ nome: "Caído" }).rodadas, conv({ nome: "sangramento fraco" }).rodadas,
    conv({ nome: "sangramento extremo" }).rodadas, conv({ nome: "envenenado", rodadas: 3 }).rodadas,
  ], [1, undefined, undefined, undefined, 3]);
  const passar = (m) => R(m, { tipo: "PROXIMO_TURNO", derivados: M.derivarEncontro(m).mapa });
  const inicio = R(mundo(), { tipo: "COMECAR", derivados: M.derivarEncontro(w).mapa });
  const mordida = { id: "a_mordida", name: "Mordida", attackType: "tr_individual", cd: 15, trType: "fortitude", damage: null, conditions: [{ name: "envenenado", level: "fraca" }, { name: "caido", level: "fraca" }] };
  const p = passo("trDoAlvo", { atacante: lado(inicio, "c_gob"), alvo: lado(inicio, "c_lia"), uso: AT.usoDaAcao252(mordida, dGob), rolagens: { tr: { total: 3, natural: 2 } } });
  const posta = O.operarPassoDeAutomacao(inicio, p.passo, { autor: MESTRE }, ctxDe(inicio)).mundo;
  const lia = (m) => (estadoDe(m, "c_lia").condicoes ?? []).map((c) => [c.nome, c.aplicadorId ?? null]);
  // Quem não tem duração não ganha a marca do aplicador (redutor.js), como já era.
  t("as duas entram, a de 1 rodada com quem atacou", lia(posta), [["Envenenado", "c_gob"], ["Caído", null]]);
  const fimLia = passar(passar(passar(posta)));
  t("valem até o turno seguinte de quem atacou", lia(fimLia), [["Envenenado", "c_gob"], ["Caído", null]]);
  t("no fim dele a de 1 rodada sai e Caído fica", lia(passar(fimLia)), [["Caído", null]]);
}

/* ---------------------------------------------------------------- 6b. TR do alvo da 2.5.2 */
{
  const usoAfty = { motor: "afty", id: "u_onda", rotulo: "Onda", ataque: null, tr: { cd: 15, tipo: "reflexos", efeito: "metade" }, dano: null, custoPe: null };
  const r = AT.rolarTRDoAlvo252(dGob, "reflexos", {}, sorteio(11));
  t("TR da 2.5.2 = rolarPedido252 com o bônus do painel", semFicha(r), semFicha(rolarPedido252({ tipo: "teste", rotulo: "Reflexos", bonus: 6, margem: 20 }, {}, sorteio(11))));
  t("TR que a ficha não tem: nada a rolar", AT.rolarTRDoAlvo252(dGob, "integridade"), null);
  const p = passo("trDoAlvo", { atacante: lia, alvo: gob, uso: usoAfty, rolagens: { tr: { ...r, total: 15 } } });
  t("TR igual à CD é sucesso", [p.acao, p.avisos, p.passo.motorDoAlvo], ["previa", ["Sucesso no TR"], "252"]);
  t("TR abaixo é falha", passo("trDoAlvo", { atacante: lia, alvo: gob, uso: usoAfty, rolagens: { tr: { ...r, total: 14 } } }).avisos, ["Falha no TR"]);
}

/* ---------------------------------------------------------------- 7. o adaptador da 2.5.2 */
{
  const pe = passo("custosDePe", { atacante: gob, alvo: ogro, uso: usoGarra, chaveVtt: { automacao: { itens: { custosDePe: "automatico" } } } });
  t("Custos de PE da Garra: gastarPe 3 no atacante", [pe.acao, pe.passo.resultado.operacoes], ["aplicar", [{ tipo: "gastarPe", alvo: "c_gob", entrada: { valor: 3 } }]]);
  const a = O.operarPassoDeAutomacao(w, pe.passo, { autor: MESTRE }, ctxDe(w));
  t("aplicado pelo gastarPe do m252: PE 20 para 17", estadoDe(a.mundo, "c_gob").peCurrent, 17);
  t("Custos de PE nasce Manual", passo("custosDePe", { atacante: gob, alvo: ogro, uso: usoGarra }).acao, "nada");
  const semCusto = passo("custosDePe", { atacante: gob, alvo: ogro, uso: AT.usoDaAcao252(SEM_CUSTO, dGob), chaveVtt: { automacao: { itens: { custosDePe: "sugerir" } } } });
  t("Ação sem custo na ficha: Manual com aviso", [semCusto.acao, semCusto.aviso], ["nada", "Sem Custo no Uso"]);

  // Assumir: a mesa edita o resultado na prévia. Alma, condição, cura, recuperar PE e descanso passam pelos verbos do m252.
  const base = passo("danoECura", { atacante: lia, alvo: gob, uso: { motor: "afty", rotulo: "X", dano: { grupos: [{ dados: 1, faces: 6 }], tipo: "ct" } }, rolagens: { dano: { tipo: "dano", total: 30, dados: [] } } });
  const editado = REG.assumirPasso(base.passo, { operacoes: [
    { tipo: "dano", alvo: "c_gob", entrada: { valor: 30 } },
    { tipo: "alma", alvo: "c_gob", entrada: { modo: "dano", valor: 10 } },
    { tipo: "condicao", alvo: "c_gob", entrada: { modo: "adicionar", condicao: "abalado" } },
    { tipo: "gastarPe", alvo: "c_gob", entrada: { valor: 5 } },
    { tipo: "recuperarPe", alvo: "c_gob", entrada: { valor: 2 } },
  ] });
  t("Assumir marca Ajustado", editado.origem, "ajustado");
  const r = O.operarPassoDeAutomacao(w, editado, { autor: MESTRE }, ctxDe(w));
  const e = estadoDe(r.mundo, "c_gob");
  // Dano 30 menos a RD 5 (75). O Dano na Alma da 2.5.2 desce a Alma E a Vida, ignorando a Guarda (emAlma, CombatantPanel.jsx:1650-1671): 65.
  t("dano 30 menos RD 5, Alma 90 e Vida 65, Abalado, PE 20 - 5 + 2", [r.resultados.every((x) => x.ok), e.hpCurrent, e.almaAtual, e.activeConditions.map((c) => c.name), e.peCurrent], [true, 65, 90, ["abalado"], 17]);
  t("um grupo só para o passo", new Set(r.operacoes.map((o) => o.grupo)).size, 1);
  t("Registro com origem Ajustado", r.operacoes.every((o) => o.entrada.automacao.origem === "ajustado"), true);
  const cura = REG.assumirPasso(base.passo, { operacoes: [{ tipo: "cura", alvo: "c_gob", entrada: { valor: 10 } }] });
  const rc = O.operarPassoDeAutomacao(r.mundo, cura, { autor: MESTRE }, ctxDe(r.mundo));
  t("cura pelo aplicarCura do m252: 65 para 75", estadoDe(rc.mundo, "c_gob").hpCurrent, 75);
  const desc = REG.assumirPasso(base.passo, { operacoes: [{ tipo: "descansar", alvo: "c_gob", entrada: {} }] });
  const rd = O.operarPassoDeAutomacao(rc.mundo, desc, { autor: MESTRE }, ctxDe(rc.mundo));
  t("descanso pelo Reset do m252: Vida 100, PE 20", [estadoDe(rd.mundo, "c_gob").hpCurrent, estadoDe(rd.mundo, "c_gob").peCurrent], [100, 20]);
  t("sem derivado: Ficha sem Cálculo, e as outras seguem", O.operarPassoDeAutomacao(w, editado, { autor: MESTRE }, { derivados: {}, gerarId, agora }).resultados.map((x) => x.erro), Array(5).fill("Ficha sem Cálculo"));
  const manual = passo("custosDePe", { atacante: gob, alvo: ogro, uso: usoGarra });
  t("passo Desligado não aplica", O.operarPassoDeAutomacao(w, manual.passo, { autor: MESTRE }, ctxDe(w)).erro, "Nada a Aplicar");
  t("passo desligado com operação forçada: recusa", O.operarPassoDeAutomacao(w, { ...editado, modoEfetivo: "desligado" }, { autor: MESTRE }, ctxDe(w)).erro, "Automação Desligada");
  t("operação fora da lista: erro, sem derrubar", O.operarPassoDeAutomacao(w, { ...editado, resultado: { operacoes: [{ tipo: "inventado", alvo: "c_gob" }] } }, { autor: MESTRE }, ctxDe(w)).resultados[0].erro, "Operação Desconhecida");
}

/* ---------------------------------------------------------------- 8. Buffs em Aliados */
{
  const efeitosAlvo = [{ tipo: "pvTemporario", fonte: "Bênção", valor: 5 }];
  const uso = { motor: "afty", id: "u_bencao", rotulo: "Bênção", efeitosAlvo };
  const p = passo("buffsEmAliados", { atacante: lia, alvo: ogro, uso });
  t("Buffs em Aliados no Afty: uma sessão com os efeitos", [p.acao, p.passo.resultado.operacoes.map((o) => [o.tipo, o.alvo, o.entrada.aplicadorId])], ["previa", [["sessao", "c_ogro", "c_lia"]]]);
  const r = O.operarPassoDeAutomacao(w, p.passo, { autor: MESTRE }, ctxDe(w));
  t("aplicado: a casca de PV temporário da fonte", [r.resultados[0].ok, estadoDe(r.mundo, "c_ogro").pvTempFontes?.["Bênção"]], [true, 5]);
  t("na 2.5.2 como atacante: Manual, sem verbo", passo("buffsEmAliados", { atacante: gob, alvo: ogro, uso }).manualPorque, "semVerbo");
  t("no alvo da 2.5.2: Manual", passo("buffsEmAliados", { atacante: lia, alvo: gob, uso }).aviso, "Alvo Sem Verbo");
  t("aliado sob Cobertura Total não recebe o efeito direto", passo("buffsEmAliados", { atacante: lia, alvo: ogro, uso, extra: { posicao: { cobertura: "total" } } }).avisos, ["Cobertura Total Impede o Ataque"]);
}

/* ---------------------------------------------------------------- 9. textos */
const avisos = [...fonte.matchAll(/(?:semDado|falta: |avisos\.push|aviso[A-Z_]*\s*=)\(?\s*"([^"]+)"/g)].map((m) => m[1]);
t("há avisos para conferir", avisos.length > 10, true);
t("avisos em Title Case, sem ponto e vírgula, travessão ou ponto final", avisos.filter((a) => a.includes(";") || a.includes(TRAVESSAO) || a.endsWith(".")
  || a.split(" ").some((p, i) => i > 0 && p.length > 3 && p[0] !== p[0].toUpperCase())), []);
t("o passo segue a forma da C-19", AU.normalizarPassoDeAutomacao(passo("critico", { atacante: gob, alvo: ogro, uso: usoGarra, rolagens: { ataque: d20(20), dano: danoCrit } }).passo).chave, "critico");
t("a sessão de teste não vazou", typeof S.sessaoEmBranco, "function");

if (bad.length) {
  console.error(`FALHAS (${bad.length}):`);
  for (const b of bad) console.error("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

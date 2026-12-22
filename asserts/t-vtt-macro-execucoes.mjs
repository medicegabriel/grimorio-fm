/* As pendências da T-46 (Onda 7 do VTT, 2026-12-21): Perda de Vida, o dano pela entrada completa da ficha, Dano pela Metade
   como Dano, Operar Condição, Rolar pelo uso da ficha, as execuções guardadas no Encontro (retomada, reenvio, duplicada e
   Desfazer da execução inteira com mais de 50 operações), as macros de evento no passo da ação, os ids no alfabeto do SQL e o
   Registro da Sala (Registrar, Dano Anulado, Dano pela Metade e Perda de Vida).

   Módulos: encontros/operacoes.js, motores/*, vtt/contrato-macro.js, vtt/macros.js, vtt/macros-execucoes.js,
   src/nuvem/sala-projecao.js, sala-frases.js, sala-lance.js e o supabase/salas.sql (só o texto: nada roda no Supabase).

   O mundo é o do t-vtt-macro: um Goblin da 2.5.2 com RD Geral 5, um Ogro do Afty Resistente a queimante com RD 4 em
   cortante, e a Lia do Afty (66 de Vida). O gravador falso copia o `gravar_operacao` do modelo 2. Regra da Perda de Vida:
   Livro 2.5.2 p.316 (SHA-256 1d0713d5...a7a733a), "não é afetado por redução de dano ou resistências". */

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
const M = await import(E + "modelo.js");
const O = await import(E + "operacoes.js");
const { redutorDoEncontro: R, mundoDe } = await import(E + "redutor.js");
const { motorAfty } = await import(E + "motores/index.js");
const MC = await import(E + "vtt/macros.js");
const MX = await import(E + "vtt/macros-execucoes.js");
const CM = await import(E + "vtt/contrato-macro.js");
const PROJ = await import(SRC + "nuvem/sala-projecao.js");
const FR = await import(SRC + "nuvem/sala-frases.js");
const LANCE = await import(SRC + "nuvem/sala-lance.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const TRAVESSAO = String.fromCharCode(0x2014);

/* ---------------------------------------------------------------- o mundo */

const snapGob = {
  id: "gob252", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 100, peMax: 20, guardaInabavalMax: 10, rdGeral: 5, rdIrredutivel: 2, defesa: 15, iniciativa: 3, acerto: 7, cdBase: 15 },
  saves: { fortitude: 4, reflexos: 6 }, critMargins: { ataque: 19, reflexos: 20 }, features: [],
  actions: { total: { reacao: 1 }, list: [
    { id: "garra", name: "Garra", type: "reacao", cost: 3, attackType: "acerto", toHit: 7, rangeType: "cac", range: "3m", damage: { roll: "2d6+3", type: "cortante" } },
  ] },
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

let relogio = 70000;
const agora = () => relogio++;
const ctxDe = (m, rng = Math.random) => ({ derivados: M.derivarEncontro(m).mapa, agora, rng });

function mundo() {
  let w = mundoDe(M.criarEncontro({ grupo: "site", id: "eT46b", agora: () => 1 }), {}, {});
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(snapGob, { chave: "fm_creatures_v1", motor: "252", id: "c_gob" }), iniciativa: 20 });
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(ogroF, { chave: "fm_creatures_afty_v1", derived: dOgro, id: "c_ogro" }), iniciativa: 15 });
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(liaF, { chave: "fm_creatures_afty_v1", derived: dLia, id: "c_lia" }), iniciativa: 10 });
  return w;
}
const estadoDe = (w, id) => M.estadoDoCombatente(M.combatenteDe(w.encontro, id), w.sessoes);
const vida = (w) => [estadoDe(w, "c_gob").hpCurrent, estadoDe(w, "c_ogro").hpAtual, estadoDe(w, "c_lia").hpAtual];
const W0 = mundo();
const VIDA0 = vida(W0);
const MESTRE = { conta: null, papel: "mestre", combatente: null };
const MESTRE_LIA = { conta: null, papel: "mestre", combatente: "c_lia" };
const logDe = (w, opId) => w.encontro.log.find((l) => l.operacaoId === opId || l.id === `log_${opId}`)?.mensagem ?? null;

const PASSO_SQL = /^([A-Za-z0-9_:.-]+)#([A-Za-z0-9_.-]{1,64})@([0-9]{1,9}):([0-9]{1,4})(:[0-9]{1,6})?$/;
const ID_SQL = /^[A-Za-z0-9_:.-]{1,120}$/;
const cabeNoSql = (id) => ID_SQL.test(id) || (id.length <= 600 && PASSO_SQL.test(id));
const TIPOS_SQL = ["dano", "danoMetade", "cura", "gastarPe", "recuperarPe", "descansar", "alma", "condicao", "perdaDeVida", "sessao", "desfazer"];

/* O gravar_operacao do modelo 2 (o do t-vtt-macro, com a escondida guardada). */
function sala() {
  const loja = new Map();
  const escondidas = new Set();
  return {
    loja,
    escondidas,
    linhas: () => [...loja.entries()].map(([chave, e], seq) => ({ seq, especie: e.especie, operacao_id: chave.slice(chave.indexOf("|") + 1), dados: clone(e.dados) })),
    gravador({ conta, papel = "mestre", caiAntes = Infinity }) {
      let n = 0;
      return (opId, resultado, { especie, escondida = false } = {}) => {
        const passo = opId.length <= 600 ? PASSO_SQL.exec(opId) : null;
        if (!passo && !ID_SQL.test(opId)) throw new Error("Operação Inválida");
        const chave = `${especie}|${opId}`;
        const existe = loja.get(chave);
        if (existe) {
          if (existe.conta === conta || (passo && papel === "mestre")) return { resultado: clone(existe.dados), repetido: true };
          throw new Error("Operação Repetida");
        }
        if (escondida && !(especie === "rolagem" && papel === "mestre")) throw new Error("Sem Permissão");
        const dados = { ...clone(resultado) };
        delete dados.pedido;
        if (especie === "rolagem") {
          if (!dados.rolagem || typeof dados.rolagem !== "object") throw new Error("Operação Inválida");
        } else if (especie === "operacao" || especie === "pedido") {
          if (typeof dados.alvo !== "string" || !TIPOS_SQL.includes(dados.tipo) || !Array.isArray(dados.delta)) throw new Error("Operação Inválida");
        } else throw new Error("Operação Inválida");
        n++;
        if (n > caiAntes) throw new Error("Conexão Perdida");
        loja.set(chave, { conta, especie, dados });
        if (escondida) escondidas.add(opId);
        return { resultado: clone(dados), repetido: false };
      };
    },
  };
}

/* ---------------------------------------------------------------- 1. Perda de Vida, operação própria (autor) */

t("Perda de Vida é tipo de operação, com rótulo", [O.TIPO_OPERACAO.PERDA_DE_VIDA, O.ROTULO_OPERACAO.perdaDeVida], ["perdaDeVida", "Perda de Vida"]);
const pvOgro = O.operar(W0, { tipo: "perdaDeVida", alvo: "c_ogro", autor: MESTRE, id: "op_pv1", entrada: { valor: 7 } }, ctxDe(W0));
t("Perda de Vida no Afty: tira 7 exatos, sem RD nem Resistência (p.316)", [pvOgro.ok, VIDA0[1] - vida(pvOgro.mundo)[1], pvOgro.operacao?.tipo], [true, 7, "perdaDeVida"]);
t("Perda de Vida no Registro", logDe(pvOgro.mundo, "op_pv1"), "Perda de Vida: 7 em Ogro.");
t("Perda de Vida marca o id na ficha (CL1)", estadoDe(pvOgro.mundo, "c_ogro").uso?.ops?.some((u) => u.id === "op_pv1"), true);
const pvDeNovo = O.operar(pvOgro.mundo, { tipo: "perdaDeVida", alvo: "c_ogro", autor: MESTRE, id: "op_pv1", entrada: { valor: 7 } }, ctxDe(pvOgro.mundo));
t("a mesma Perda de Vida não entra duas vezes", [pvDeNovo.ok, vida(pvDeNovo.mundo)[1]], [false, vida(pvOgro.mundo)[1]]);
const pvGob = O.operar(W0, { tipo: "perdaDeVida", alvo: "c_gob", autor: MESTRE, id: "op_pv2", entrada: { valor: 7 } }, ctxDe(W0));
t("Perda de Vida na 2.5.2: a RD Geral 5 não abate", [pvGob.ok, VIDA0[0] - vida(pvGob.mundo)[0]], [true, 7]);
const protegido = M.comEstado(W0, "c_gob", { ...estadoDe(W0, "c_gob"), hpCurrent: 30, hpTemp: 2, guardaInabavalCurrent: 3, lastDamage: 4 });
const recursosGob = (w) => {
  const e = estadoDe(w, "c_gob");
  return [e.hpCurrent, e.hpTemp, e.guardaInabavalCurrent, e.lastDamage];
};
for (const [valor, esperado] of [[1, [30, 1, 3, 4]], [2, [30, 0, 3, 4]], [8, [24, 0, 3, 4]]]) {
  const id = "op_reserva_" + valor;
  const r = O.operar(protegido, { tipo: "perdaDeVida", alvo: "c_gob", autor: MESTRE, id, entrada: { valor } }, ctxDe(protegido));
  t("2.5.2 consome a reserva e preserva Guarda e último dano, perda " + valor, recursosGob(r.mundo), esperado);
  const volta = O.desfazer(r.mundo, { alvo: "c_gob", operacaoId: id }, MESTRE, ctxDe(r.mundo));
  t("Desfazer restaura Vida e reserva, perda " + valor, recursosGob(volta.mundo), [30, 2, 3, 4]);
}
const danoGob = O.operar(W0, { tipo: "dano", alvo: "c_gob", autor: MESTRE, id: "op_d2", entrada: { valor: 7 } }, ctxDe(W0));
t("o Dano igual na 2.5.2 passa pela RD (contraste)", VIDA0[0] - vida(danoGob.mundo)[0], 2);
const desPv = O.desfazer(pvOgro.mundo, { alvo: "c_ogro", operacaoId: "op_pv1" }, MESTRE, ctxDe(pvOgro.mundo));
t("Desfazer a Perda de Vida volta a Vida", [desPv.ok, vida(desPv.mundo)[1]], [true, VIDA0[1]]);

/* ---------------------------------------------------------------- 2. o dano pela entrada completa da ficha (autor) */

const viaFicha = (w, alvo, recebido, opId) => {
  const c = M.combatenteDe(w.encontro, alvo);
  const d = M.derivarEncontro(w).mapa[alvo];
  return motorAfty.aplicarDanoRecebido(motorAfty.aparar(estadoDe(w, alvo), d), d, recebido, { opId });
};
const dQ = O.operar(W0, { tipo: "dano", alvo: "c_ogro", autor: MESTRE, id: "op_q1", entrada: { valor: 100, recebido: { total: 100, tipo: "queimante" } } }, ctxDe(W0));
const fQ = viaFicha(W0, "c_ogro", { total: 100, tipo: "queimante" }, "op_q1");
const passosQ = fQ.calculo.passos.map((p) => p.id);
t("dano completo: a mesma conta da Ficha (Resistência e RD, uma vez cada)", [dQ.ok, dQ.operacao.entrada.calculo, passosQ.filter((id) => id === "reducao").length, passosQ[0]],
  [true, { base: 100, final: fQ.calculo.final, passos: fQ.calculo.passos.map(({ id, label, de, para }) => ({ id, label, de, para })) }, 1, "resistencia"]);
t("dano completo: o valor gravado é o que entrou, e a Vida é a da Ficha", [dQ.operacao.entrada.valor, vida(dQ.mundo)[1], fQ.calculo.final > 0], [fQ.calculo.final, fQ.sessao.hpAtual, true]);
t("dano completo: o Registro diz o bruto", logDe(dQ.mundo, "op_q1"), `Dano: ${fQ.calculo.final} em Ogro (Bruto 100).`);
const dRN = O.operar(W0, { tipo: "dano", alvo: "c_ogro", autor: MESTRE, id: "op_q2", entrada: { valor: 100, recebido: { total: 100, tipo: "queimante", removeResistencia: true } } }, ctxDe(W0));
t("Raio Negro: a Resistência sai do derivado só para este dano", [dRN.ok, dRN.operacao.entrada.calculo.passos.some((p) => p.id === "resistencia"), dRN.operacao.entrada.valor > dQ.operacao.entrada.valor], [true, false, true]);
const dMet = O.operar(W0, { tipo: "danoMetade", alvo: "c_ogro", autor: MESTRE, id: "op_m1", entrada: { valor: 100, recebido: { total: 100, tipo: "ct" } } }, ctxDe(W0));
const fMet = viaFicha(W0, "c_ogro", { total: 100, tipo: "ct", tr: { resultado: "sucesso", efeito: "metade" } }, "op_m1");
t("Dano pela Metade continua Dano, com a marca (autor)", [dMet.ok, dMet.operacao.tipo, dMet.operacao.entrada.metade], [true, "dano", true]);
t("Dano pela Metade: a metade antes das defesas, a conta da Ficha", [dMet.operacao.entrada.valor, fMet.calculo.passos[0]?.para, fMet.calculo.passos[0]?.de], [fMet.calculo.final, 50, 100]);
t("Dano pela Metade no Registro", logDe(dMet.mundo, "op_m1"), `Dano pela Metade: ${fMet.calculo.final} em Ogro (Bruto 100).`);
// Concentração: o dano abre o teste, como na Ficha (p.320).
const concentrado = M.comEstado(W0, "c_ogro", { ...estadoDe(W0, "c_ogro"), uso: { ...estadoDe(W0, "c_ogro").uso, concentracao: { id: "x", nome: "Efeito X", ritualFeiticoId: null, desde: 1 } } });
const dC = O.operar(concentrado, { tipo: "dano", alvo: "c_ogro", autor: MESTRE, id: "op_c1", entrada: { valor: 100, recebido: { total: 100, tipo: "ct" } } }, ctxDe(concentrado));
const fC = viaFicha(concentrado, "c_ogro", { total: 100, tipo: "ct" }, "op_c1");
t("Concentração: o dano abre o teste, igual à Ficha", [dC.ok, estadoDe(dC.mundo, "c_ogro").uso?.teste, fC.sessao.uso?.teste != null], [true, fC.sessao.uso.teste, true]);
const dCsem = O.operar(concentrado, { tipo: "dano", alvo: "c_ogro", autor: MESTRE, id: "op_c2", entrada: { valor: 100, recebido: { total: 100, tipo: "ct", concentracao: false } } }, ctxDe(concentrado));
t("Concentração: a entrada pode recusar o teste", estadoDe(dCsem.mundo, "c_ogro").uso?.teste ?? null, null);
const pvC = O.operar(concentrado, { tipo: "perdaDeVida", alvo: "c_ogro", autor: MESTRE, id: "op_c3", entrada: { valor: 40 } }, ctxDe(concentrado));
t("Perda de Vida não abre teste de Concentração (não é dano)", estadoDe(pvC.mundo, "c_ogro").uso?.teste ?? null, null);
// Durão: só quem tem o poder c005. O erro da Ficha chega à operação, e nada muda.
const dDurao = O.operar(W0, { tipo: "dano", alvo: "c_ogro", autor: MESTRE, id: "op_du", entrada: { valor: 100, recebido: { total: 100, tipo: "ct", durao: true } } }, ctxDe(W0));
t("Durão sem o poder: o erro da Ficha, e a Vida fica", [dDurao.ok, dDurao.erro, vida(dDurao.mundo)[1]], [false, "Durão Indisponível", VIDA0[1]]);
// Sequência de Ataques e o primeiro acerto: a operação dá o mesmo estado que o caminho da Ficha.
const ataque = { acertou: true, categoria: "corpo" };
const dSeq = O.operar(W0, { tipo: "dano", alvo: "c_ogro", autor: MESTRE, id: "op_s1", entrada: { valor: 100, recebido: { total: 100, tipo: "ct", ataqueId: "basico", acertou: true, ataque } } }, ctxDe(W0));
const fSeq = viaFicha(W0, "c_ogro", { total: 100, tipo: "ct", ataqueId: "basico", acertou: true, ataque }, "op_s1");
const semHora = (s) => { const { atualizadoEm: _h, log: _l, ...r } = s; return r; };
t("ataque recebido: o mesmo estado da Ficha (Sequência, primeiro acerto, marca)", JSON.stringify(semHora(motorAfty.aparar(estadoDe(dSeq.mundo, "c_ogro"), M.derivarEncontro(W0).mapa.c_ogro))) === JSON.stringify(semHora(motorAfty.aparar(fSeq.sessao, M.derivarEncontro(W0).mapa.c_ogro))), true);
t("ataque recebido: o id do ataque marcado na ficha", estadoDe(dSeq.mundo, "c_ogro").uso?.ops?.map((u) => u.id).filter((id) => id.startsWith("op_s1")).sort(), fSeq.sessao.uso.ops.map((u) => u.id).filter((id) => id.startsWith("op_s1")).sort());
// Dano Anulado: com nada além da marca, não há operação.
const imuneF = { ...ogroF, defesasDano: { queimante: { estado: "imune" } } };
let wImune = mundoDe(M.criarEncontro({ grupo: "site", id: "eImune", agora: () => 1 }), {}, {});
wImune = R(wImune, { tipo: "ADICIONAR", combatente: M.criarCriatura(imuneF, { chave: "fm_creatures_afty_v1", derived: deriveAfty(imuneF), id: "c_im" }), iniciativa: 1 });
const anulado = O.operar(wImune, { tipo: "dano", alvo: "c_im", autor: MESTRE, id: "op_an", entrada: { valor: 30, recebido: { total: 30, tipo: "queimante" } } }, ctxDe(wImune));
t("dano anulado pela Imunidade: sem operação, com o aviso", [anulado.ok, anulado.erro, anulado.semMudanca], [false, "Dano Anulado", true]);
// O Desfazer do dano completo volta a Vida e tira a marca.
const desQ = O.desfazer(dQ.mundo, { alvo: "c_ogro", operacaoId: "op_q1" }, MESTRE, ctxDe(dQ.mundo));
t("Desfazer o dano completo: Vida e marca voltam", [desQ.ok, vida(desQ.mundo)[1], estadoDe(desQ.mundo, "c_ogro").uso?.ops?.some((u) => u.id === "op_q1") ?? false], [true, VIDA0[1], false]);

/* ---------------------------------------------------------------- 3. o contrato C-12: condição, Perda de Vida e a origem */

t("C-12: a macro opera Perda de Vida", CM.OPERACOES_DA_MACRO.includes("perdaDeVida"), true);
t("C-12: a condição normalizada", CM.condicaoDaMacro({ nome: " Sangramento ", forca: "forte", rodadas: 5000, sangramento: "medio", extra: 1 }), { nome: "Sangramento", forca: "forte", rodadas: 999, sangramento: "medio" });
t("C-12: condição sem nome é null", [CM.condicaoDaMacro({}), CM.condicaoDaMacro({ nome: "  " })], [null, null]);
const mCond = CM.normalizarMacro({ id: "cegar", versao: 1, gatilho: "manual", passos: [{ operar: { tipo: "condicao", valor: "1", porAlvo: true, condicao: { nome: "Cego" }, modo: "x" } }] });
t("C-12: Operar Condição guarda a condição e o modo (padrão adicionar)", mCond.passos[0].operar, { tipo: "condicao", valor: "1", tipoDano: null, porAlvo: true, modo: "adicionar", condicao: { nome: "Cego" } });
t("C-12: os outros tipos não ganham modo nem condição", Object.keys(CM.normalizarMacro({ id: "a", versao: 1, gatilho: "manual", passos: [{ operar: { tipo: "dano", valor: "1" } }] }).passos[0].operar), ["tipo", "valor", "tipoDano", "porAlvo"]);
t("C-12: as cópias das listas de condição batem com a automação", [CM.FORCAS_DA_CONDICAO, CM.FAIXAS_DE_SANGRAMENTO], [["fraca", "media", "forte", "extrema"], ["fraco", "medio", "forte", "extremo"]]);
t("C-12: a origem da Sala", ["clq_abc_123", "ev_3:fimDoTurno:0", "a#b", "a b", "", "x".repeat(513)].map(CM.origemDaSala), [true, true, false, false, false, false]);
const foraDoAlfabeto = MC.executarMacro(W0, { macro: MC.MACRO_EXPLOSAO_EM_AREA, origem: "clique com espaço", autor: MESTRE, parametros: { cd: 15 } }, ctxDe(W0));
t("origem fora do alfabeto recusa antes do primeiro passo", [foraDoAlfabeto.ok, foraDoAlfabeto.erro, vida(foraDoAlfabeto.mundo)], [false, "Origem Fora do Alfabeto", VIDA0]);
t("o clique nasce no alfabeto", Array.from({ length: 20 }, () => MX.idDoClique()).every((id) => CM.origemDaSala(id) && ID_SQL.test(id)), true);

/* ---------------------------------------------------------------- 4. Operar Condição e Perda de Vida pela macro */

const cegar = (modo) => CM.normalizarMacro({ id: `cegar_${modo}`, nome: "Cegar", versao: 1, gatilho: "manual",
  passos: [{ escolher: { tipo: "alvos" } }, { operar: { tipo: "condicao", valor: "1", porAlvo: true, condicao: { nome: "Cego" }, modo } }] });
const rCond = MC.executarMacro(W0, { macro: cegar("adicionar"), origem: "clq_c1", autor: MESTRE, contexto: { alvos: ["c_ogro", "c_gob"] } }, ctxDe(W0));
const temCego = (w) => [
  (estadoDe(w, "c_ogro").condicoes ?? []).some((c) => (typeof c === "string" ? c : c.nome) === "Cego"),
  (estadoDe(w, "c_gob").activeConditions ?? []).some((c) => /cego/i.test(c.name)),
];
t("Operar Condição: o Afty e a 2.5.2 ganham Cego, cada um no motor dele", [rCond.ok, rCond.aplicados.length, temCego(rCond.mundo)], [true, 2, [true, true]]);
t("Operar Condição: o Registro diz Condições", logDe(rCond.mundo, "clq_c1#cegar_adicionar@1:1:0"), "Condições: Ogro.");
const rTira = MC.executarMacro(rCond.mundo, { macro: cegar("remover"), origem: "clq_c2", autor: MESTRE, contexto: { alvos: ["c_ogro", "c_gob"] } }, ctxDe(rCond.mundo));
t("Operar Condição: remover tira dos dois", [rTira.ok, temCego(rTira.mundo)], [true, [false, false]]);
const semNome = CM.normalizarMacro({ id: "sem", versao: 1, gatilho: "manual", passos: [{ operar: { tipo: "condicao", valor: "1" } }] });
t("Operar Condição sem a condição: Operação Sem Dados, antes do primeiro passo", MC.executarMacro(W0, { macro: semNome, origem: "clq_c3", autor: MESTRE_LIA }, ctxDe(W0)).erro, "Operação Sem Dados");
const sangrar = CM.normalizarMacro({ id: "sangrar", versao: 1, gatilho: "manual",
  passos: [{ escolher: { tipo: "alvos" } }, { operar: { tipo: "condicao", valor: "1", porAlvo: true, condicao: { nome: "Sangramento" } } }] });
const rSangra = MC.executarMacro(W0, { macro: sangrar, origem: "clq_c4", autor: MESTRE, contexto: { alvos: ["c_gob"] } }, ctxDe(W0));
t("Sangramento sem faixa não tem par na 2.5.2: avisa e não opera", [rSangra.aplicados, rSangra.avisos], [[], ["Condição Sem Equivalente"]]);
const perder = CM.normalizarMacro({ id: "perder", versao: 1, gatilho: "manual",
  passos: [{ escolher: { tipo: "alvos" } }, { operar: { tipo: "perdaDeVida", valor: "9", porAlvo: true } }] });
const rPerde = MC.executarMacro(W0, { macro: perder, origem: "clq_p1", autor: MESTRE, contexto: { alvos: ["c_gob", "c_ogro"] } }, ctxDe(W0));
t("Perda de Vida pela macro: 9 exatos em cada um", [rPerde.ok, VIDA0.map((v, i) => v - vida(rPerde.mundo)[i])], [true, [9, 9, 0]]);

/* ---------------------------------------------------------------- 5. Dano pela Metade, Registrar e Dano Anulado na macro */

const metadeMacro = CM.normalizarMacro({ id: "meia", nome: "Meia", versao: 1, gatilho: "manual",
  passos: [{ escolher: { tipo: "alvos" } }, { operar: { tipo: "danoMetade", valor: "100", tipoDano: "ct", porAlvo: true } }, { registrar: { texto: "Meia Explosão" } }] });
const sM = sala();
const rMeia = MC.executarMacro(W0, { macro: metadeMacro, origem: "clq_m1", autor: MESTRE, contexto: { alvos: ["c_ogro"] }, gravar: sM.gravador({ conta: "a" }) }, ctxDe(W0));
const opMeia = rMeia.operacoes[0];
t("macro: Dano pela Metade sai como Dano com a marca, a mesma conta da Ficha", [rMeia.ok, opMeia.tipo, opMeia.entrada.metade, opMeia.entrada.valor], [true, "dano", true, fMet.calculo.final]);
t("macro: o Registro diz Dano pela Metade", logDe(rMeia.mundo, opMeia.id), `Dano pela Metade: ${fMet.calculo.final} em Ogro (Bruto 100).`);
t("macro: o Registrar grava como rolagem informativa", sM.loja.get("rolagem|clq_m1#meia@1:2")?.dados.rolagem, { tipo: "info", rotulo: "Meia Explosão", total: 0 });
t("macro: a escolha do Mestre grava escondida", sM.escondidas.has("clq_m1#meia@1:0"), true);
t("macro: o primeiro registro leva a definição da macro", CM.normalizarMacro(sM.loja.get("rolagem|clq_m1#meia@1:0")?.dados.macro), metadeMacro);
const sJ = sala();
const rJog = MC.executarMacro(W0, { macro: metadeMacro, origem: "clq_m2", autor: { conta: "j1", papel: "jogador", combatente: null }, contexto: { alvos: ["c_ogro"] }, gravar: sJ.gravador({ conta: "j1", papel: "jogador" }) }, ctxDe(W0));
t("macro do jogador: a escolha não vai escondida (o SQL recusaria)", [rJog.ok, sJ.escondidas.size], [true, 0]);
let wIm2 = R(wImune, { tipo: "ADICIONAR", combatente: M.criarCriatura(liaF, { chave: "fm_creatures_afty_v1", derived: dLia, id: "c_lia" }), iniciativa: 2 });
const queimar = CM.normalizarMacro({ id: "queimar", versao: 1, gatilho: "manual",
  passos: [{ escolher: { tipo: "alvos" } }, { operar: { tipo: "dano", valor: "30", tipoDano: "queimante", porAlvo: true } }] });
const sA = sala();
const rAn = MC.executarMacro(wIm2, { macro: queimar, origem: "clq_a1", autor: MESTRE, contexto: { alvos: ["c_im", "c_lia"] }, gravar: sA.gravador({ conta: "a" }) }, ctxDe(wIm2));
const linhaAnulada = sA.loja.get("rolagem|clq_a1#queimar@1:1:0")?.dados;
t("Dano Anulado: gravado como rolagem informativa, com o combatente", [linhaAnulada?.rolagem, linhaAnulada?.combatente, linhaAnulada?.anulado], [{ tipo: "info", rotulo: "Dano Anulado", total: 0 }, "c_im", true]);
t("Dano Anulado: a linha local tem o nome", wIm2 && rAn.mundo.encontro.log.find((l) => l.id === "log_clq_a1#queimar@1:1:0")?.mensagem, "Dano Anulado em Ogro.");
t("Dano Anulado: a Lia ao lado leva o dano", [rAn.aplicados, rAn.linhas.map((l) => !!l.anulado)], [["clq_a1#queimar@1:1:1"], [true, false]]);
const rAn2 = MC.executarMacro(rAn.mundo, { macro: queimar, origem: "clq_a1", autor: { ...MESTRE, conta: "b" }, contexto: { alvos: ["c_im", "c_lia"] }, gravar: sA.gravador({ conta: "b" }) }, ctxDe(rAn.mundo));
t("Dano Anulado: outro Mestre recebe o gravado e não repete", [rAn2.ok, rAn2.aplicados, rAn2.mundo.encontro.log.filter((l) => /Dano Anulado/.test(l.mensagem)).length], [true, [], 1]);
t("os ids gravados cabem no SQL", [...sM.loja.keys(), ...sA.loja.keys()].map((k) => k.slice(k.indexOf("|") + 1)).every(cabeNoSql), true);

/* ---------------------------------------------------------------- 6. Rolar pelo uso da ficha (autor) */

const golpe = CM.normalizarMacro({ id: "golpe", versao: 1, gatilho: "manual",
  passos: [{ rolar: { uso: "ataque:linha:basico" } }, { rolar: { uso: "dano:linha:basico" } }, { escolher: { tipo: "alvos" } }, { operar: { tipo: "dano", valor: "rolagem_1 * (rolagem_0 >= 0)", porAlvo: true } }] });
const rGolpe = MC.executarMacro(W0, { macro: golpe, origem: "clq_g1", autor: MESTRE_LIA, contexto: { alvos: ["c_gob"] } }, ctxDe(W0, () => 0.5));
const rolagensDo = (r) => r.execucao.passos.filter((p) => p.resultado?.tipo === "rolagem").map((p) => Number.isInteger(p.resultado.rolagem.total));
t("Rolar o Acerto e o Dano do Ataque Básico da Lia", [rGolpe.ok, rolagensDo(rGolpe)], [true, [true, true]]);
t("o dano rolado entra no alvo", vida(rGolpe.mundo)[0] < VIDA0[0], true);
t("ataque e dano consomem só uma ação", rGolpe.operacoes.filter((o) => o.id.endsWith(":custo")).length, 1);
const repeteGolpe = MC.executarMacro(rGolpe.mundo, { macro: golpe, origem: "clq_g1", autor: MESTRE_LIA, execucao: rGolpe.execucao }, ctxDe(rGolpe.mundo));
t("retomar não cobra outra ação", [repeteGolpe.ok, repeteGolpe.operacoes.length], [true, 0]);
const devolveGolpe = MC.desfazerExecucao(rGolpe.mundo, rGolpe.idExecucao, MESTRE_LIA, ctxDe(rGolpe.mundo), { execucao: rGolpe.execucao });
t("Desfazer devolve ação e PV", [devolveGolpe.ok, estadoDe(devolveGolpe.mundo, "c_lia").uso.acoes, vida(devolveGolpe.mundo)], [true, estadoDe(W0, "c_lia").uso.acoes, VIDA0]);
const garra = CM.normalizarMacro({ ...golpe, passos: ["ataque", "dano"].map((p) => ({ rolar: { uso: p + ":acao:garra" } })) });
const usarGarra = (m, origem) => MC.executarMacro(m, { macro: garra, origem, autor: { ...MESTRE, combatente: "c_gob" } }, ctxDe(m));
const ataqueGob = usarGarra(W0, "clq_garra");
const gob = estadoDe(ataqueGob.mundo, "c_gob");
t("a macro 2.5.2 de acerto e dano consome 3 PE e uma reação", [ataqueGob.ok, gob.peCurrent, gob.acoesVtt?.reacao], [true, 17, 1]);
const semReacao = usarGarra(ataqueGob.mundo, "clq_garra2");
t("sem reação não desconta os PE nem rola", [semReacao.ok, estadoDe(semReacao.mundo, "c_gob").peCurrent, semReacao.execucao.passos.length], [false, 17, 0]);
const semPe = usarGarra(M.comEstado(W0, "c_gob", { ...estadoDe(W0, "c_gob"), peCurrent: 2 }), "clq_garra3");
t("sem PE a reação fica disponível", [semPe.erro, estadoDe(semPe.mundo, "c_gob").acoesVtt ?? null], ["PE Insuficiente", null]);
const livre = CM.normalizarMacro({ ...golpe, passos: golpe.passos.slice(0, 2).map(({ rolar }) => ({ rolar: { ...rolar, consumir: false } })) });
const simula = MC.executarMacro(W0, { macro: livre, origem: "clq_livre", autor: MESTRE_LIA }, ctxDe(W0));
t("simular sem custos", [simula.ok, simula.operacoes.length], [true, 0]);
const semUso = MC.executarMacro(W0, { macro: CM.normalizarMacro({ id: "nada", versao: 1, gatilho: "manual", passos: [{ rolar: { uso: "ataque:linha:inexistente" } }] }), origem: "clq_g2", autor: MESTRE_LIA }, ctxDe(W0));
t("uso que a ficha não tem: Uso Indisponível", [semUso.ok, semUso.erro], [false, "Uso Indisponível"]);
const semQuem = MC.executarMacro(W0, { macro: golpe, origem: "clq_g3", autor: MESTRE, contexto: { alvos: ["c_gob"] } }, ctxDe(W0));
t("sem combatente de quem executa: Uso Indisponível", semQuem.erro, "Uso Indisponível");
t("uso com formato estranho recusa antes", MC.executarMacro(W0, { macro: CM.normalizarMacro({ id: "x", versao: 1, gatilho: "manual", passos: [{ rolar: { uso: "magia:x" } }] }), origem: "clq_g4", autor: MESTRE_LIA }, ctxDe(W0)).erro, "Uso Indisponível");

/* ---------------------------------------------------------------- 7. as execuções guardadas: duplicada, reenvio e Desfazer de 60 */

const SESSENTA = CM.normalizarMacro({ id: "sessenta", nome: "Sessenta", versao: 1, gatilho: "manual",
  passos: Array.from({ length: 60 }, () => ({ operar: { tipo: "perdaDeVida", valor: "1" } })) });
const e60 = MX.executarNoEncontro(W0, { macro: SESSENTA, origem: "clq_60", autor: MESTRE_LIA }, ctxDe(W0));
const ID60 = "clq_60#sessenta@1";
const guardada = MX.execucaoGuardada(e60.mundo.encontro, ID60);
t("60 operações: aplicadas e guardadas no Encontro", [e60.ok, e60.aplicados.length, vida(e60.mundo)[2], guardada?.estado, guardada?.passos.length], [true, 60, VIDA0[2] - 60, "concluida", 60]);
t("a pilha do Mestre segura só 50", e60.mundo.encontro.pilhaDoMestre.length, 50);
t("o registro guarda a macro e os parâmetros para retomar", [guardada.macro?.id, guardada.parametros, guardada.origem], ["sessenta", {}, "clq_60"]);
const dup = MX.executarNoEncontro(e60.mundo, { macro: SESSENTA, origem: "clq_60", autor: MESTRE_LIA }, ctxDe(e60.mundo));
t("execução duplicada: tudo repetido, nada muda", [dup.ok, dup.repetidos.length, dup.aplicados.length, vida(dup.mundo)], [true, 60, 0, vida(e60.mundo)]);
const soPilha = MC.desfazerExecucao(e60.mundo, ID60, MESTRE_LIA, ctxDe(e60.mundo));
t("sem o registro, o Desfazer só alcança a pilha (50 de 60)", [soPilha.operacoes.length, vida(soPilha.mundo)[2]], [50, VIDA0[2] - 10]);
const des60 = MX.desfazerNoEncontro(e60.mundo, ID60, MESTRE_LIA, ctxDe(e60.mundo));
t("Desfazer da execução inteira pelo registro: as 60, de trás para a frente", [des60.ok, des60.operacoes.length, vida(des60.mundo)[2], des60.operacoes[0].desfaz, des60.operacoes[59].desfaz], [true, 60, VIDA0[2], `${ID60}:59`, `${ID60}:0`]);
t("os ids do Desfazer cabem no SQL", des60.operacoes.every((o) => ID_SQL.test(o.id)), true);
t("a execução fica marcada como desfeita", (({ estado, desfeita, desfeitas }) => [estado, desfeita, desfeitas.length])(MX.execucaoGuardada(des60.mundo.encontro, ID60)), ["desfeita", true, 60]);
const des60b = MX.desfazerNoEncontro(des60.mundo, ID60, MESTRE_LIA, ctxDe(des60.mundo));
t("desfazer de novo não faz nada", [des60b.ok, des60b.nada, vida(des60b.mundo)], [true, true, vida(des60.mundo)]);
const reenvio = MX.executarNoEncontro(des60.mundo, { macro: SESSENTA, origem: "clq_60", autor: MESTRE_LIA }, ctxDe(des60.mundo));
t("reenvio depois do Desfazer: recusado, nada volta", [reenvio.ok, reenvio.erro, vida(reenvio.mundo)], [false, "Execução Desfeita", vida(des60.mundo)]);
const crua = MC.executarMacro(des60.mundo, { macro: SESSENTA, origem: "clq_60", autor: MESTRE_LIA, execucao: { ...guardada, desfeitas: [] } }, ctxDe(des60.mundo));
t("reenvio com o registro sem a marca: o Desfazer no mundo segura", [crua.aplicados.length, vida(crua.mundo)], [0, vida(des60.mundo)]);
const parcial = MC.desfazerExecucao(e60.mundo, ID60, { conta: "j9", papel: "jogador", combatente: null }, ctxDe(e60.mundo), { execucao: guardada });
t("Desfazer sem permissão: tudo ou nada", [parcial.ok, parcial.erro, vida(parcial.mundo)], [false, "Sem Permissão", vida(e60.mundo)]);

/* ---------------------------------------------------------------- 8. a retomada depois da queda e a troca de aparelho */

const CONTEXTO = { ponto: { c: 10, l: 10 }, tokens: [
  { id: "c_gob", x: 1050, y: 1050, lado: 1 }, { id: "c_ogro", x: 1250, y: 1050, lado: 1 }, { id: "c_lia", x: 1450, y: 1050, lado: 1 },
], grade: { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 } };
const EXPT = MC.macroExplosaoEmArea({ dano: "10d6" });
const EXID = "clq_ex#explosao_em_area@1";
const seq = (lista) => { let i = 0; return () => lista[i++ % lista.length]; };
const DADOS = () => seq([...Array(10).fill(5.5 / 6), 0.5 / 20, 19.5 / 20, 0.5 / 20]);
const sQ = sala();
const caiu = MX.executarNoEncontro(W0, { macro: EXPT, origem: "clq_ex", autor: { ...MESTRE, conta: "a" }, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: sQ.gravador({ conta: "a", caiAntes: 6 }) }, ctxDe(W0, DADOS()));
t("queda: a execução fica guardada como interrompida", [caiu.ok, caiu.erro, MX.execucaoGuardada(caiu.mundo.encontro, EXID)?.estado], [false, "Conexão Perdida", "interrompida"]);
const retomada = MX.retomarNoEncontro(caiu.mundo, EXID, { ...MESTRE, conta: "b" }, ctxDe(caiu.mundo, () => 0.99), { gravar: sQ.gravador({ conta: "b" }) });
t("retomada: completa com os parâmetros guardados, sem repetir passo", [retomada.ok, retomada.parametros, retomada.repetidos.length, MX.execucaoGuardada(retomada.mundo.encontro, EXID)?.estado], [true, { cd: 15 }, 6, "concluida"]);
const inteira = MX.executarNoEncontro(W0, { macro: EXPT, origem: "clq_ex", autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO }, ctxDe(W0, DADOS()));
t("retomada: a mesma Vida da execução sem queda", vida(retomada.mundo), vida(inteira.mundo));
// Troca de aparelho: B não tem a pilha nem o registro local, só as linhas da Sala e o mundo sincronizado.
const linhasDaSala = sQ.linhas();
const registroB = MX.execucaoDasLinhas(linhasDaSala, EXID);
t("o registro lido das linhas: os passos, a macro e os parâmetros", [registroB.passos.length, registroB.macro?.id, registroB.parametros, registroB.desfeitas], [sQ.loja.size, "explosao_em_area", { cd: 15 }, []]);
const mundoB = { ...retomada.mundo, encontro: { ...MX.semExecucoes(retomada.mundo.encontro), pilhaDoMestre: [] } };
const desB = MC.desfazerExecucao(mundoB, EXID, { ...MESTRE, conta: "b" }, ctxDe(mundoB), { execucao: registroB });
t("Desfazer em outro aparelho pelas linhas da Sala: volta tudo", [desB.ok, desB.operacoes.length, vida(desB.mundo)], [true, 3, VIDA0]);
const gravarB = sQ.gravador({ conta: "b" });
for (const op of desB.operacoes) gravarB(op.id, op, { especie: "operacao" });
const registroA = MX.execucaoDasLinhas(sQ.linhas(), EXID);
t("o Desfazer gravado vira desfeitas para quem relê", registroA.desfeitas.sort(), desB.operacoes.map((o) => o.desfaz).sort());
const desA = MC.desfazerExecucao(retomada.mundo, EXID, { ...MESTRE, conta: "a" }, ctxDe(retomada.mundo), { execucao: registroA });
t("o aparelho A não desfaz de novo o que B desfez", [desA.ok, desA.nada, desA.operacoes.length], [true, true, 0]);
t("o LIKE escapa o sublinhado e a barra", MX.padraoDaExecucao("clq_a%b\\c#m@1"), "clq\\_a\\%b\\\\c#m@1:%");
const pedidoLinha = MX.execucaoDasLinhas([{ seq: 1, especie: "pedido", operacao_id: "clq_p#m@1:1:0", dados: { id: "clq_p#m@1:1:0", tipo: "dano", alvo: "c_gob", delta: [], quando: 5 } }], "clq_p#m@1");
t("o pedido lido da Sala volta pendente", pedidoLinha.passos[0].resultado.pedido, { estado: "pendente", em: 5 });
// O gravador da Sala: o id vai em dados.id, o repetido devolve o gravado, a exceção vira erro.
const chamadas = [];
const gS = MX.gravadorDaSala(async (sala, especie, dados, escondida) => { chamadas.push([sala, especie, dados.id, escondida]); return chamadas.length === 1 ? { repetido: false } : { repetido: true, dados: { id: dados.id, ja: 1 } }; }, "S1");
const g1 = await gS("x:1", { a: 1 }, { especie: "rolagem", escondida: true });
const g2 = await gS("x:1", { a: 1 }, { especie: "rolagem" });
const g3 = await MX.gravadorDaSala(async () => { throw new Error("Sem Conexão"); }, "S1")("x:2", {}, { especie: "rolagem" });
t("gravadorDaSala: id, escondida, repetido e erro", [chamadas[0], g1, g2, g3], [["S1", "rolagem", "x:1", true], { resultado: { a: 1 }, repetido: false }, { resultado: { id: "x:1", ja: 1 }, repetido: true }, { erro: "Sem Conexão" }]);
const assinc = await MC.executarMacroAssincrona(W0, { macro: perder, origem: "clq_as", autor: MESTRE, contexto: { alvos: ["c_ogro"] }, gravar: async (opId, r, o) => sala().gravador({ conta: "a" })(opId, r, o) }, ctxDe(W0));
t("o condutor assíncrono com o gravador da Sala", [assinc.ok, VIDA0[1] - vida(assinc.mundo)[1]], [true, 9]);

/* T-47 (2026-12-22). A macro do Mestre que não começa por Escolher: a operação vai ao dono do alvo e não leva a definição nem os
   parâmetros. Os dois vão na linha escondida da abertura, e é dela que outro Mestre retoma. */
const DO_MESTRE = CM.normalizarMacro({ id: "segredo", nome: "NOME_SECRETO", versao: 1, gatilho: "manual", passos: [
  { operar: { tipo: "dano", valor: "bonus_dele", tipoDano: "ct", porAlvo: false } }, { registrar: { texto: "TEXTO_SECRETO" } }] });
const rodarSegredo = (w, s, conta, extra = {}, caiAntes = Infinity) => MX.executarNoEncontro(w, { macro: DO_MESTRE, origem: "clq_sg", autor: { ...MESTRE_LIA, conta }, parametros: { bonus_dele: 40 },
  gravar: s.gravador({ conta, caiAntes }), ...extra }, ctxDe(w));
const IDSG = "clq_sg#segredo@1";
const sG = sala();
const caiuSg = rodarSegredo(W0, sG, "a", {}, 2); // a abertura e o dano entram, o Registrar cai
const visiveis = (s) => s.linhas().filter((l) => !s.escondidas.has(l.operacao_id));
t("abertura: escondida, primeira, no id depois do último passo", [caiuSg.erro, sG.linhas().map((l) => [l.operacao_id, sG.escondidas.has(l.operacao_id)])],
  ["Conexão Perdida", [[`${IDSG}:2`, true], [`${IDSG}:0`, false]]]);
t("o dano entrou como operação na ficha do alvo", [visiveis(sG)[0]?.especie, vida(caiuSg.mundo)[2] < VIDA0[2]], ["operacao", true]);
t("o que a mesa pode ler não traz a definição nem os parâmetros", [visiveis(sG).length, ["SECRETO", "definicao", "bonus_dele", "parametros"].filter((x) => JSON.stringify(visiveis(sG)).includes(x))], [1, []]);
t("nem o histórico da ficha do alvo", ["SECRETO", "definicao", "bonus_dele"].filter((x) => JSON.stringify(estadoDe(caiuSg.mundo, "c_lia")).includes(x)), []);
const lidaSg = MX.execucaoDasLinhas(sG.linhas(), IDSG);
t("outro Mestre acha a macro e os parâmetros na abertura, que não conta como passo", [lidaSg.macro?.nome, lidaSg.parametros, lidaSg.passos.length], ["NOME_SECRETO", { bonus_dele: 40 }, 1]);
const voltaSg = MC.executarMacro(caiuSg.mundo, { macro: lidaSg.macro, origem: "clq_sg", autor: { ...MESTRE_LIA, conta: "b" }, parametros: {}, execucao: lidaSg, gravar: sG.gravador({ conta: "b" }) }, ctxDe(caiuSg.mundo));
t("e retoma: o dano não entra de novo, e o texto sai", [voltaSg.ok, voltaSg.parametros, vida(voltaSg.mundo), sG.loja.size], [true, { bonus_dele: 40 }, vida(caiuSg.mundo), 3]);
const sN = sala();
rodarSegredo(W0, sN, "a", {}, 1); // cai logo depois da abertura
t("queda antes do primeiro passo: a macro já está guardada", [sN.loja.size, MX.execucaoDasLinhas(sN.linhas(), IDSG).macro?.nome, MX.execucaoDasLinhas(sN.linhas(), IDSG).passos.length], [1, "NOME_SECRETO", 0]);
const antigas = [{ seq: 1, especie: "operacao", operacao_id: `${IDSG}:0`, dados: { id: `${IDSG}:0`, tipo: "dano", alvo: "c_lia", delta: [], entrada: { macro: { definicao: DO_MESTRE, parametros: { bonus_dele: 4 } } } } }];
t("a execução gravada antes do conserto ainda se lê", [MX.execucaoDasLinhas(antigas, IDSG).macro?.nome, MX.execucaoDasLinhas(antigas, IDSG).parametros], ["NOME_SECRETO", { bonus_dele: 4 }]);

/* Na Sala a operação entra antes da Escolha (o lance grava a operação, e só depois saem os passos escondidos). */
const linhaDe = (n, especie, passo, dados) => ({ seq: n, especie, operacao_id: `${IDSG}:${passo}`, dados: { id: `${IDSG}:${passo}`, ...dados } });
const aoVivo = MX.execucaoDasLinhas([linhaDe(1, "operacao", "1:0", { tipo: "dano", alvo: "c_lia", delta: [], entrada: { macro: { execucao: IDSG, passo: 1, alvo: 0, tipo: "dano" } } }),
  linhaDe(2, "rolagem", "0", { tipo: "escolha", rolagem: { tipo: "escolha", alvos: ["c_lia"] }, macro: DO_MESTRE, parametros: { bonus_dele: 40 } })], IDSG);
t("a macro e os parâmetros se acham mesmo com a operação antes da Escolha", [aoVivo.macro?.nome, aoVivo.parametros, aoVivo.passos.length], ["NOME_SECRETO", { bonus_dele: 40 }, 2]);
/* Todo tipo de Operar: nem a operação nem a ficha do alvo levam o nome, o texto ou os parâmetros. */
const vazou = {};
const fez = [];
for (const b of [{ tipo: "dano", valor: "bonus_dele", tipoDano: "ct" }, { tipo: "danoMetade", valor: "bonus_dele + 60", tipoDano: "ct" }, { tipo: "cura", valor: "bonus_dele" }, { tipo: "gastarPe", valor: "3 + bonus_dele * 0" },
  { tipo: "recuperarPe", valor: "2 + bonus_dele * 0" }, { tipo: "alma", valor: "bonus_dele" }, { tipo: "perdaDeVida", valor: "bonus_dele" }, { tipo: "condicao", valor: "1 + bonus_dele * 0", condicao: { nome: "Cego" } }]) {
  const pre = O.operar(W0, { tipo: "perdaDeVida", alvo: "c_lia", autor: MESTRE, id: "op_pre", entrada: { valor: 50 } }, ctxDe(W0)).mundo;
  const w1 = b.tipo === "recuperarPe" ? O.operar(pre, { tipo: "gastarPe", alvo: "c_lia", autor: MESTRE, id: "op_pe", entrada: { valor: 5 } }, ctxDe(pre)).mundo : b.tipo === "cura" ? pre : W0;
  const macro = CM.normalizarMacro({ ...DO_MESTRE, passos: [{ operar: { porAlvo: false, ...b } }, DO_MESTRE.passos[1]] });
  const s = sala();
  const r = rodarSegredo(w1, s, "a", { macro });
  if (r.operacoes.length === 1) fez.push(b.tipo); else vazou[b.tipo] = r.erro ?? r.linhas.map((l) => l.aviso);
  const legivel = JSON.stringify([r.operacoes, s.linhas().filter((l) => l.especie === "operacao"), estadoDe(r.mundo, "c_lia")]);
  const achados = ["SECRETO", "definicao", "bonus_dele", "parametros"].filter((x) => legivel.includes(x));
  if (achados.length) vazou[b.tipo] = achados;
}
t("todo tipo de Operar entra e nenhum leva o que é do Mestre", [fez.length, vazou], [8, {}]);

/* ---------------------------------------------------------------- 9. o Encontro: tetos, cópia, documento da Sala */

let enc = W0.encontro;
for (let i = 0; i < 25; i++) enc = MX.comExecucao(enc, { idExecucao: `clq_${i}#m@1`, em: i, estado: "concluida", passos: [] });
t("teto de execuções guardadas", [MX.macrosDoEncontro(enc).execucoes.length, MX.macrosDoEncontro(enc).execucoes.some((e) => e.idExecucao === "clq_0#m@1")], [MX.EXECUCOES_MAX, false]);
enc = MX.comExecucao(enc, { idExecucao: "clq_int#m@1", em: -5, estado: "interrompida", passos: [] });
enc = MX.comExecucao(enc, { idExecucao: "clq_novo#m@1", em: 99, estado: "concluida", passos: [] });
t("a interrompida fica, a concluída mais velha sai", MX.macrosDoEncontro(enc).execucoes.map((e) => e.idExecucao).includes("clq_int#m@1"), true);
const comLista = MX.comMacros(e60.mundo.encontro, { ...MX.macrosDoEncontro(e60.mundo.encontro), lista: [SESSENTA, metadeMacro], eventos: true });
t("normalizarEncontro preserva as macros", M.normalizarEncontro(clone(comLista)).macros.lista.map((m) => m.id), ["sessenta", "meia"]);
const copia = M.duplicarEncontro(comLista);
t("o Encontro duplicado leva as macros e não as execuções", [copia.macros.lista.length, copia.macros.eventos, "execucoes" in copia.macros], [2, true, false]);
t("o documento da Sala não leva as macros nem o registro", "macros" in LANCE.documentoDoEncontro(comLista), false);

/* ---------------------------------------------------------------- 10. as macros de evento no passo da ação */

const QUEIMA = CM.normalizarMacro({ id: "queima", nome: "Queima", versao: 1, gatilho: "inicioDoTurno",
  passos: [{ escolher: { tipo: "token" } }, { operar: { tipo: "perdaDeVida", valor: "3", porAlvo: true } }] });
const wEv = { ...W0, encontro: MX.comMacros(W0.encontro, { lista: [QUEIMA], eventos: true }) };
const depois = R(wEv, { tipo: "COMECAR", derivados: M.derivarEncontro(wEv).mapa });
const lance = MX.lanceLocal(wEv.encontro, depois.encontro, 0);
t("o lance local do Começar: comecar, turno e inicioDoTurno", lance.eventos.map((e) => e.tipo), ["comecar", "turno", "inicioDoTurno"]);
const ev = MX.comMacrosDeEvento(wEv, { mundo: depois, ok: true }, { autor: MESTRE, ctxDe: (m) => ctxDe(m) });
t("a macro de evento roda no mesmo passo: o Goblin, na vez, perde 3", [ev.macros.length, ev.macros[0].ok, VIDA0[0] - vida(ev.mundo)[0]], [1, true, 3]);
t("a execução de evento fica guardada com a origem do evento", MX.macrosDoEncontro(ev.mundo.encontro).execucoes.map((e) => e.idExecucao), ["ev_0:inicioDoTurno:2#queima@1"]);
t("o contador do lance anda", MX.macrosDoEncontro(ev.mundo.encontro).seq, 1);
t("o id do passo de evento cabe no SQL", cabeNoSql("ev_0:inicioDoTurno:2#queima@1:1:0"), true);
t("o jogador não dispara macro de evento", MX.comMacrosDeEvento(wEv, { mundo: depois }, { autor: { conta: "j", papel: "jogador" }, ctxDe: (m) => ctxDe(m) }).mundo, depois);
const desligado = { ...W0, encontro: MX.comMacros(W0.encontro, { lista: [QUEIMA], eventos: false }) };
const depoisD = R(desligado, { tipo: "COMECAR", derivados: M.derivarEncontro(desligado).mapa });
t("com as macros de evento desligadas, nada roda", MX.comMacrosDeEvento(desligado, { mundo: depoisD }, { autor: MESTRE, ctxDe: (m) => ctxDe(m) }).macros, undefined);
const opsDaMacro = MX.lanceLocal(depois.encontro, ev.mundo.encontro, 1);
t("operação de macro não gera operacaoAplicada (macro não dispara macro)", (opsDaMacro?.eventos ?? []).filter((e) => e.tipo === "operacaoAplicada"), []);
const comOp = O.operar(ev.mundo, { tipo: "cura", alvo: "c_gob", autor: MESTRE, id: "op_cura", entrada: { valor: 1 } }, ctxDe(ev.mundo));
const lanceOp = MX.lanceLocal(ev.mundo.encontro, comOp.mundo.encontro, 4);
t("a operação do Mestre gera operacaoAplicada", lanceOp?.eventos, [{ tipo: "operacaoAplicada", dados: { operacaoId: "op_cura", combatente: "c_gob" } }]);
const virou = R(ev.mundo, { tipo: "PROXIMO_TURNO", derivados: M.derivarEncontro(ev.mundo).mapa });
t("o Próximo Turno: fimDoTurno de quem saiu e inicioDoTurno de quem entrou", MX.lanceLocal(ev.mundo.encontro, virou.encontro, 2).eventos.map((e) => [e.tipo, e.dados.combatente ?? null]),
  [["turno", "c_ogro"], ["fimDoTurno", "c_gob"], ["inicioDoTurno", "c_ogro"]]);

/* ---------------------------------------------------------------- 11. o Registro da Sala */

const pub = (dados) => PROJ.versaoPublica({ especie: "operacao", dados }, { combatente: () => ({ tipo: "criatura", visao: "barra", completo: null }) });
t("projeção: Dano pela Metade leva a marca", pub({ tipo: "dano", alvo: "c_ogro", entrada: { valor: 6, metade: true }, delta: [] }).metade, true);
t("projeção: Perda de Vida mostra o valor em toda visão", pub({ tipo: "perdaDeVida", alvo: "c_ogro", entrada: { valor: 7 }, delta: [] }).valor, 7);
t("projeção: desfazer da Perda de Vida", pub({ tipo: "desfazer", alvo: "c_ogro", entrada: { tipoDesfeito: "perdaDeVida" }, delta: [] }).tipoDesfeito, "perdaDeVida");
const frase = (publica, especie = "operacao") => FR.fraseDaPublica({ especie, publica });
t("frase: Dano pela Metade", frase({ tipo: "dano", metade: true, valor: 6, alvo: { nome: "Ogro" } }), "Dano pela Metade: 6 em Ogro.");
t("frase: Perda de Vida", frase({ tipo: "perdaDeVida", valor: 7, alvo: { nome: "Ogro" } }), "Ogro perdeu 7 PV.");
t("frase: Dano Anulado do Mestre", frase({ tipo: "info", rotulo: "Dano Anulado", combatente: { nome: "Ogro" }, total: 0 }, "rolagem"), "Ogro: Dano Anulado.");
t("frase: a informativa sem rótulo (combatente em Barra)", frase({ tipo: "info", combatente: { nome: "Ogro" }, total: 0 }, "rolagem"), "Ogro: Registro.");
t("frase: a linha completa do Mestre leva a marca", FR.publicaDaCompleta({ especie: "operacao", dados: { tipo: "dano", alvo: "c", entrada: { valor: 6, metade: true } } }).metade, true);
t("as listas de tipo da projeção", PROJ.TIPOS_DE_OPERACAO, TIPOS_SQL);

const sql = readFileSync(new URL("../supabase/salas.sql", import.meta.url), "utf8");
t("salas.sql: as duas gravar_operacao aceitam perdaDeVida", sql.split("'descansar', 'alma', 'condicao', 'perdaDeVida', 'sessao', 'desfazer')").length - 1, 2);
t("salas.sql: a publica mostra o valor da Perda de Vida e a marca da Metade", [
  sql.includes("v_tipo in ('dano', 'danoMetade', 'cura', 'perdaDeVida')"), sql.includes("v_entrada -> 'metade' = 'true'::jsonb"),
  sql.includes("'recuperarPe', 'descansar', 'alma', 'condicao', 'perdaDeVida', 'sessao') then v_entrada ->> 'tipoDesfeito'"),
], [true, true, true]);

/* ---------------------------------------------------------------- 12. os textos */

const fontes = ["vtt/macros.js", "vtt/macros-execucoes.js", "vtt/telas/PainelDeMacros.jsx", "vtt/contrato-macro.js", "operacoes.js"]
  .map((f) => [f, readFileSync(new URL(`../src/systems/afty/encontros/${f}`, import.meta.url), "utf8")]);
t("sem travessão nos módulos da T-46", fontes.filter(([, x]) => x.includes(TRAVESSAO)).map(([f]) => f), []);
t("avisos novos em Title Case, sem ponto e vírgula", [MC.AVISOS_DA_MACRO.ORIGEM_FORA_DO_ALFABETO, MC.AVISOS_DA_MACRO.EXECUCAO_DESFEITA, MC.AVISOS_DA_MACRO.IMUNE_A_CONDICAO]
  .every((a) => !a.includes(";") && a.split(" ").every((p) => ["do", "da", "a", "de"].includes(p) || /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(p))), true);
t("o painel sem ponto e vírgula no texto da tela", /(>[^<>{}\n]*;[^<>{}\n]*<\/)|((titulo|rotulo|aria-label|title)=["{][^"}]*;)/.test(fontes[2][1]), false);

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const b of bad) console.log(`  - ${b}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

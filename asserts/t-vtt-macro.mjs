/* As macros do VTT dos Encontros e a macro Explosão em Área (T-46, 2026-12-20).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.10, 4.4 (C-12 a C-14, C-19) e 4.5. Módulo: encontros/vtt/macros.js.

   O mundo é fixo (um Goblin da 2.5.2 com RD Geral 5, um Ogro do Afty Resistente a queimante e a Lia do Afty) e os dados
   vêm de uma sequência escrita à mão, então os valores esperados saem da regra: o TR de Reflexos contra a CD 15 (sucesso
   com total igual ou maior, `resolveTR` do CL1), a metade antes da Resistência e da RD (Livro p.309 e p.365) e a RD
   Geral da 2.5.2 abatida pelo verbo. O gravador falso copia o `gravar_operacao` do modelo 2 (supabase/salas.sql, T-28):
   o primeiro a gravar vence, o passo repetido volta com o resultado gravado a qualquer Mestre, o jogador que repete o de
   outro recebe Operação Repetida, o id precisa casar com o padrão do passo, a forma de cada espécie é conferida (`rolagem`
   com o objeto, `operacao` e `pedido` com alvo, tipo e delta, `pedido` só do jogador) e o servidor guarda sem o `pedido`
   e com o autor dele.

   Este assert prende:
   1. os imports (o motor primeiro, nada de tela) e a macro Explosão em Área, que passa pelo normalizador de T-03;
   2. os ids: dois eventos do mesmo tipo no mesmo lance dão duas execuções, o lance relido não dispara de novo, a versão
      nova é outra execução, e todo id de passo e de Desfazer cabe no padrão do SQL;
   3. a Explosão em Área: alvos pelo gabarito, uma rolagem de dano, o TR de cada alvo, Dano na falha e Dano pela Metade no
      sucesso, deltas conferidos e uma linha por alvo no Registro;
   4. o reenvio: todos os passos voltam como repetidos e nada muda, no gravador da Sala e no registro local;
   5. a queda: o Mestre A cai no meio, o Mestre B completa com os mesmos dados sem repetir passo, também quando a resposta
      da gravação se perdeu, e quem retoma sem os parâmetros os lê do registro relido da Sala; o pedido gravado volta
      pendente, e a Explosão padrão (6d6) dá ao Ogro a linha Dano Anulado;
   6. o Desfazer da execução em grupo, de trás para a frente, tudo ou nada, e desfazer de novo não faz nada;
   7. as permissões de quem executa (o jogador vira pedido, o espectador é recusado), a conferência das expressões e o
      condutor assíncrono;
   8. os textos de aviso: Title Case, sem ponto e vírgula nem travessão. */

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
const MC = await import(E + "vtt/macros.js");
const CM = await import(E + "vtt/contrato-macro.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const TRAVESSAO = String.fromCharCode(0x2014);
const clone = (v) => JSON.parse(JSON.stringify(v));

/* ---------------------------------------------------------------- 1. imports e a macro */

const fonte = readFileSync(new URL("../src/systems/afty/encontros/vtt/macros.js", import.meta.url), "utf8");
const importsDe = (texto) => [...texto.matchAll(/^\s*import\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);
t("macros.js: o motor entra primeiro", importsDe(fonte)[0], "../motores/index");
t("macros.js: nada de tela", importsDe(fonte).filter((i) => /telas|\.jsx|sala-/.test(i)), []);
t("macros.js: sem travessão", fonte.includes(TRAVESSAO), false);
t("macros.js: macro é dado, sem eval nem Function", /\beval\s*\(|new Function/.test(fonte), false);

const EXP = MC.MACRO_EXPLOSAO_EM_AREA;
t("Explosão em Área passa pelo normalizador de T-03", CM.normalizarMacro(clone(EXP)), clone(EXP));
t("Explosão em Área: seis passos, manual", [EXP.passos.length, EXP.gatilho, EXP.nome, Object.isFrozen(EXP)], [6, "manual", "Explosão em Área", true]);
t("Explosão em Área: Esfera de 6 m", EXP.passos[0], { escolher: { tipo: "gabarito", gabarito: { forma: "esfera", raioM: 6 } } });
t("Explosão em Área: Dano na falha e Dano pela Metade no sucesso", EXP.passos.slice(3, 5).map((p) => [p.operar.tipo, p.operar.valor]), [
  ["dano", "rolagem_1 * (rolagem_2 < cd)"], ["danoMetade", "rolagem_1 * (rolagem_2 >= cd)"]]);

/* ---------------------------------------------------------------- o mundo */

const snapGob = {
  id: "gob252", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 100, peMax: 20, guardaInabavalMax: 10, rdGeral: 5, rdIrredutivel: 2, defesa: 15, iniciativa: 3, acerto: 7, cdBase: 15 },
  saves: { fortitude: 4, reflexos: 6 }, critMargins: { ataque: 19, reflexos: 20 }, features: [],
  actions: { list: [] },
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

let relogio = 50000;
const agora = () => relogio++;
const ctxDe = (m, rng) => ({ derivados: M.derivarEncontro(m).mapa, agora, rng });

function mundo() {
  let w = mundoDe(M.criarEncontro({ grupo: "site", id: "eT46", agora: () => 1 }), {}, {});
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(snapGob, { chave: "fm_creatures_v1", motor: "252", id: "c_gob" }), iniciativa: 20 });
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(ogroF, { chave: "fm_creatures_afty_v1", derived: dOgro, id: "c_ogro" }), iniciativa: 15 });
  w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(liaF, { chave: "fm_creatures_afty_v1", derived: dLia, id: "c_lia" }), iniciativa: 10 });
  return w;
}
const combatente = (w, id) => w.encontro.combatentes.find((c) => c.id === id);
const estadoDe = (w, id) => M.estadoDoCombatente(combatente(w, id), w.sessoes);
const vida = (w) => [estadoDe(w, "c_gob").hpCurrent, estadoDe(w, "c_ogro").hpAtual, estadoDe(w, "c_lia").hpAtual];

/* A grade da cena: quadrada, 100 px por quadrado de 1,5 m. A Esfera de 6 m sai do quadrado (10, 10). */
const GRADE = { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 };
const centro = (c, l) => ({ x: c * 100 + 50, y: l * 100 + 50 });
const TOKENS = [
  { id: "c_gob", ...centro(10, 10), lado: 1 },
  { id: "c_ogro", ...centro(12, 10), lado: 1 },
  { id: "c_lia", ...centro(14, 10), lado: 1 },
  { id: "c_longe", ...centro(25, 25), lado: 1 },
];
const CONTEXTO = { ponto: { c: 10, l: 10 }, tokens: TOKENS, grade: GRADE };

/* Os dados, na ordem em que a execução os pede: os 6d6 do dano (todos 4) e o d20 do TR de cada alvo, na ordem dos tokens. */
const seq = (lista) => { let i = 0; return () => { if (i >= lista.length) throw new Error("dados acabaram"); return lista[i++]; }; };
const D6_6 = 5.5 / 6;
const d20 = (n) => (n - 0.5) / 20;
const DADOS = () => seq([...Array(10).fill(D6_6), d20(1), d20(20), d20(1)]);
/* A Explosão do teste rola 10d6 (todos 6, total 60), para o dano passar da RD do Ogro (12) e da Lia (10). */
const EXPT = MC.macroExplosaoEmArea({ dano: "10d6" });

/* O gravar_operacao do modelo 2, copiado do supabase/salas.sql. Uma loja por Sala, um gravador por conta. */
const PASSO_SQL = /^([A-Za-z0-9_:.-]+)#([A-Za-z0-9_.-]{1,64})@([0-9]{1,9}):([0-9]{1,4})(:[0-9]{1,6})?$/;
const ID_SQL = /^[A-Za-z0-9_:.-]{1,120}$/;
const TIPOS_SQL = ["dano", "danoMetade", "cura", "gastarPe", "recuperarPe", "descansar", "alma", "condicao", "perdaDeVida", "sessao", "desfazer"];
function sala() {
  const loja = new Map();
  const ids = [];
  return {
    loja,
    ids,
    gravador({ conta, papel = "mestre", caiAntes = Infinity, caiDepois = Infinity }) {
      let n = 0;
      return (opId, resultado, { especie }) => {
        const passo = opId.length <= 600 ? PASSO_SQL.exec(opId) : null;
        if (!passo && !ID_SQL.test(opId)) throw new Error("Operação Inválida");
        ids.push(opId);
        const chave = `${especie}|${opId}`;
        const existe = loja.get(chave);
        if (existe) {
          if (existe.conta === conta || (passo && papel === "mestre")) return { resultado: clone(existe.dados), repetido: true };
          throw new Error("Operação Repetida");
        }
        if (papel === "espectador") throw new Error("Sem Permissão");
        /* O servidor guarda sem o `pedido` e com o autor dele, e confere a forma de cada espécie. */
        const dados = { ...clone(resultado) };
        delete dados.pedido;
        const comb = resultado?.autor?.combatente;
        dados.autor = { conta: conta == null ? null : String(conta), papel, ...(typeof comb === "string" ? { combatente: comb } : {}) };
        if (!dados || typeof dados !== "object" || Array.isArray(dados)) throw new Error("Operação Inválida");
        if (especie === "rolagem") {
          if (!dados.rolagem || typeof dados.rolagem !== "object" || Array.isArray(dados.rolagem)) throw new Error("Operação Inválida");
        } else if (especie === "operacao" || especie === "pedido") {
          if (typeof dados.alvo !== "string" || !TIPOS_SQL.includes(dados.tipo) || !Array.isArray(dados.delta)) throw new Error("Operação Inválida");
          if (especie === "pedido" && papel !== "jogador") throw new Error("Sem Permissão");
        } else throw new Error("Operação Inválida");
        n++;
        if (n > caiAntes) throw new Error("Conexão Perdida");
        loja.set(chave, { conta, especie, dados });
        if (n > caiDepois) throw new Error("Resposta Perdida");
        return { resultado: clone(dados), repetido: false };
      };
    },
  };
}

const MESTRE = { conta: null, papel: "mestre", combatente: null };
const MESTRE_A = { conta: "conta_a", papel: "mestre", combatente: null };
const MESTRE_B = { conta: "conta_b", papel: "mestre", combatente: null };
const CLIQUE = "clique_1";

/* ---------------------------------------------------------------- 2. os ids */

const QUEIMANDO = CM.normalizarMacro({
  id: "queimando", nome: "Queimando", versao: 1, gatilho: "fimDoTurno",
  passos: [{ escolher: { tipo: "token" } }, { operar: { tipo: "dano", valor: "20", porAlvo: true } }],
});
const LANCE = { opId: "L9", eventos: [{ tipo: "fimDoTurno" }, { tipo: "tokenMovido" }, { tipo: "fimDoTurno" }] };
const disparos = MC.execucoesDoLance(LANCE, [QUEIMANDO, EXP]);
t("dois fimDoTurno no lance: duas execuções", disparos.map((d) => d.idExecucao), ["L9:fimDoTurno:0#queimando@1", "L9:fimDoTurno:2#queimando@1"]);
t("o lance relido dá as mesmas", MC.execucoesDoLance(clone(LANCE), [QUEIMANDO]).map((d) => d.idExecucao), disparos.map((d) => d.idExecucao));
t("o lance relido com as concluídas não dispara de novo", MC.execucoesDoLance(LANCE, [QUEIMANDO], { concluidas: disparos.map((d) => d.idExecucao) }), []);
t("a versão nova é outra execução", MC.execucoesDoLance(LANCE, [{ ...QUEIMANDO, versao: 2 }]).map((d) => d.idExecucao), ["L9:fimDoTurno:0#queimando@2", "L9:fimDoTurno:2#queimando@2"]);
t("macro manual não dispara por evento", MC.execucoesDoLance(LANCE, [EXP]), []);
t("macro inválida não dispara", MC.execucoesDoLance(LANCE, [{ ...QUEIMANDO, passos: [{ pular: {} }] }]), []);
t("o id do Desfazer cabe no SQL e é o mesmo em todo aparelho", [ID_SQL.test(MC.idDoDesfazer("clique_1#explosao_em_area@1:3:2")), MC.idDoDesfazer("x") === MC.idDoDesfazer("x"), MC.idDoDesfazer("x") !== MC.idDoDesfazer("y")], [true, true, true]);

/* ---------------------------------------------------------------- 3. a Explosão em Área */

const W0 = mundo();
const VIDA0 = vida(W0);
t("o mundo começa cheio", VIDA0, [100, dOgro.hp, dLia.hp]);
const trLia = dLia.testes.resistencias.find((r) => r.value === "reflexos").bonus;
const trOgro = dOgro.testes.resistencias.find((r) => r.value === "reflexos").bonus;

const s1 = sala();
const r1 = MC.executarMacro(W0, { macro: EXPT, origem: CLIQUE, autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s1.gravador({ conta: null }) }, ctxDe(W0, DADOS()));
const EX = "clique_1#explosao_em_area@1";
t("Explosão: executou inteira", [r1.ok, r1.erro ?? null, r1.idExecucao], [true, null, EX]);
const escolha = r1.execucao.passos.find((p) => p.opId === `${EX}:0`).resultado;
t("Explosão: os alvos pelo gabarito, na ordem dos tokens, sem o de longe", escolha.rolagem.alvos, ["c_gob", "c_ogro", "c_lia"]);
const dano = r1.execucao.passos.find((p) => p.opId === `${EX}:1`).resultado.rolagem;
t("Explosão: o dano rolado uma vez, 10d6 todos 6", [dano.total, dano.dados.map((d) => `${d.lados}:${d.valor}`)], [60, Array(10).fill("6:6")]);
const trs = [0, 1, 2].map((i) => r1.execucao.passos.find((p) => p.opId === `${EX}:2:${i}`).resultado);
t("Explosão: o TR de cada alvo, com o d20 da sequência", trs.map((x) => [x.alvo, x.rolagem.dados[0].valor, x.rolagem.total]), [
  ["c_gob", 1, 1 + 6], ["c_ogro", 20, 20 + trOgro], ["c_lia", 1, 1 + trLia]]);
t("a sequência deixa o Ogro no sucesso e os outros na falha (contra a CD 15)", [7 >= 15, 20 + trOgro >= 15, 1 + trLia >= 15], [false, true, false]);
/* Goblin, falha: 60, menos a RD Geral 5 no verbo. Ogro, sucesso: metade 30, Resistente a queimante 15, RD 12 do tipo, 3.
   Lia, falha: 60 menos a RD 10. A metade vem antes da Resistência, e a RD por último (Livro p.309 e p.365). */
t("as RD do Afty que a conta usa", [dOgro.defesasDano.porTipo.queimante.rd, dLia.defesasDano.porTipo.queimante.rd], [12, 10]);
const PERDA = [55, 3, 50];
t("Explosão: os deltas pela regra", VIDA0.map((v, i) => v - vida(r1.mundo)[i]), PERDA);
t("Explosão: uma operação por alvo, com o id do passo e o grupo da execução", r1.operacoes.map((o) => [o.id, o.alvo, o.tipo, o.grupo]), [
  [`${EX}:3:0`, "c_gob", "dano", EX], [`${EX}:3:2`, "c_lia", "dano", EX], [`${EX}:4:1`, "c_ogro", "dano", EX]]);
t("Explosão: a operação lembra a execução e o tipo pedido", r1.operacoes.map((o) => [o.entrada.macro.passo, o.entrada.macro.alvo, o.entrada.macro.tipo]), [
  [3, 0, "dano"], [3, 2, "dano"], [4, 1, "danoMetade"]]);
const linhasDoRegistro = (w) => w.encontro.log.filter((l) => typeof l.operacaoId === "string" && l.operacaoId.startsWith(EX)).map((l) => l.operacaoId);
t("Explosão: uma linha por alvo no Registro", linhasDoRegistro(r1.mundo).sort(), [`${EX}:3:0`, `${EX}:3:2`, `${EX}:4:1`]);
t("Explosão: e a linha do Registrar", r1.mundo.encontro.log.filter((l) => l.id === `log_${EX}:5`).map((l) => l.mensagem), ["Explosão em Área"]);
t("Explosão: o Goblin da 2.5.2 leva o valor antes da RD (o verbo abate), o Afty o final", r1.operacoes.map((o) => o.entrada.valor), [60, 50, 3]);
t("Explosão: todo id gravado cabe no padrão do passo do SQL", s1.ids.filter((id) => !PASSO_SQL.test(id)), []);
t("Explosão: o registro da execução tem escolha, dano, três TR, três operações e o Registrar (T-46: ele também grava)", r1.execucao.passos.length, 9);

/* ---------------------------------------------------------------- 4. o reenvio */

const r1b = MC.executarMacro(r1.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s1.gravador({ conta: null }) }, ctxDe(r1.mundo, () => 0.99));
t("reenvio: todos os passos voltam repetidos", [r1b.ok, r1b.repetidos.length, r1b.aplicados.length, r1b.operacoes.length], [true, 9, 0, 0]);
t("reenvio: nada muda", vida(r1b.mundo), vida(r1.mundo));
t("reenvio: o Registrar não repete a linha", r1b.mundo.encontro.log.length, r1.mundo.encontro.log.length);
const local = MC.executarMacro(r1.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO, execucao: r1.execucao }, ctxDe(r1.mundo, () => 0.99));
t("reenvio local pelo registro da execução: tudo repetido, nada muda", [local.repetidos.length, local.aplicados.length, vida(local.mundo)], [9, 0, vida(r1.mundo)]);
const semRegistro = MC.executarMacro(r1.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO }, ctxDe(r1.mundo, DADOS()));
t("reenvio local sem o registro: as operações já estão no mundo e não entram de novo", [semRegistro.aplicados.length, vida(semRegistro.mundo)], [0, vida(r1.mundo)]);

/* ---------------------------------------------------------------- 5. a queda */

/* O Mestre A grava escolha, dano, três TR e o dano do Goblin (6 gravações) e cai na sétima, antes de gravar. */
const s2 = sala();
const a = MC.executarMacro(W0, { macro: EXPT, origem: CLIQUE, autor: MESTRE_A, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s2.gravador({ conta: "conta_a", caiAntes: 6 }) }, ctxDe(W0, DADOS()));
t("queda: A para no meio, com o erro da conexão", [a.ok, a.erro, a.parouEm], [false, "Conexão Perdida", `${EX}:3:2`]);
t("queda: o que A aplicou fica (o Goblin levou)", VIDA0.map((v, i) => v - vida(a.mundo)[i]), [55, 0, 0]);
/* O Mestre B retoma com outros dados, outra CD e os tokens mexidos: vale o que foi gravado. */
const mexidos = [{ ...TOKENS[0], ...centro(30, 30) }, ...TOKENS.slice(1)];
const b = MC.executarMacro(a.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE_B, parametros: { cd: 99 }, contexto: { ...CONTEXTO, tokens: mexidos }, gravar: s2.gravador({ conta: "conta_b" }) }, ctxDe(a.mundo, () => 0.99));
t("retomada: B completa", [b.ok, b.erro ?? null], [true, null]);
t("retomada: B adota os parâmetros gravados", b.parametros, { cd: 15 });
t("retomada: B não repete passo (escolha, dano, TR e o Goblin voltam repetidos)", b.repetidos, [`${EX}:0`, `${EX}:1`, `${EX}:2:0`, `${EX}:2:1`, `${EX}:2:2`, `${EX}:3:0`]);
t("retomada: B aplica só o que faltava", b.aplicados, [`${EX}:3:2`, `${EX}:4:1`]);
t("retomada: os deltas são os da execução sem queda", VIDA0.map((v, i) => v - vida(b.mundo)[i]), PERDA);
t("retomada: cada operação uma vez no Registro", linhasDoRegistro(b.mundo).sort(), [`${EX}:3:0`, `${EX}:3:2`, `${EX}:4:1`]);

/* A resposta da gravação se perde: o passo foi gravado, mas A não aplicou. B recebe o gravado e aplica. */
const s3 = sala();
const a2 = MC.executarMacro(W0, { macro: EXPT, origem: CLIQUE, autor: MESTRE_A, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s3.gravador({ conta: "conta_a", caiDepois: 6 }) }, ctxDe(W0, DADOS()));
t("resposta perdida: A para com o passo gravado e não aplicado", [a2.erro, s3.loja.has(`operacao|${EX}:3:2`), VIDA0.map((v, i) => v - vida(a2.mundo)[i])], ["Resposta Perdida", true, [55, 0, 0]]);
const b2 = MC.executarMacro(a2.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE_B, parametros: { cd: 99 }, contexto: CONTEXTO, gravar: s3.gravador({ conta: "conta_b" }) }, ctxDe(a2.mundo, () => 0.99));
t("resposta perdida: B aplica o gravado por A, com os mesmos dados", [b2.ok, b2.aplicados, VIDA0.map((v, i) => v - vida(b2.mundo)[i])], [true, [`${EX}:3:2`, `${EX}:4:1`], PERDA]);
t("resposta perdida: a operação aplicada é a de A (autor e valor)", b2.operacoes.find((o) => o.id === `${EX}:3:2`)?.autor?.conta, "conta_a");
/* Gravado e já aplicado, mas fora do que o mundo lista: a pré-condição do delta segura. */
const semPilha = { ...b2.mundo, encontro: { ...b2.mundo.encontro, pilhaDoMestre: [], log: [] } };
const b3 = MC.executarMacro(semPilha, { macro: EXPT, origem: CLIQUE, autor: MESTRE_B, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s3.gravador({ conta: "conta_b" }) }, ctxDe(semPilha, () => 0.99));
t("gravado e já aplicado, fora da pilha: não entra duas vezes", [vida(b3.mundo), b3.aplicados], [vida(b2.mundo), []]);
/* O jogador que repete o passo de outra conta recebe a recusa do SQL e para. */
const jog = MC.executarMacro(W0, { macro: EXPT, origem: CLIQUE, autor: { conta: "j1", papel: "jogador", combatente: null }, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s2.gravador({ conta: "j1", papel: "jogador" }) }, ctxDe(W0, DADOS()));
t("o jogador que repete o passo de outro: Operação Repetida", [jog.ok, jog.erro, jog.parouEm], [false, "Operação Repetida", `${EX}:0`]);

/* A forma que o SQL confere: escolha e rolagens como `rolagem`, com o objeto, e as operações com alvo, tipo e delta. */
const especies = (s) => [...s.loja.values()].reduce((n, e) => ({ ...n, [e.especie]: (n[e.especie] ?? 0) + 1 }), {});
t("a forma de cada espécie passa no SQL: seis rolagens (o Registrar é uma informativa) e três operações", especies(s1), { rolagem: 6, operacao: 3 });
t("a escolha grava a lista dentro do objeto rolagem", s1.loja.get(`rolagem|${EX}:0`).dados.rolagem.alvos, ["c_gob", "c_ogro", "c_lia"]);
t("o servidor guarda o autor dele", s2.loja.get(`operacao|${EX}:3:0`).dados.autor, { conta: "conta_a", papel: "mestre" });
/* Quem retoma sem saber os parâmetros lê o registro da execução, relido da Sala. */
const registroDaLoja = (s, ex) => ({ idExecucao: ex, passos: [...s.loja].filter(([k]) => k.split("|")[1].startsWith(`${ex}:`)).map(([k, e]) => ({ opId: k.split("|")[1], resultado: clone(e.dados) })) });
const sR = sala();
const aR = MC.executarMacro(W0, { macro: EXPT, origem: CLIQUE, autor: MESTRE_A, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: sR.gravador({ conta: "conta_a", caiAntes: 6 }) }, ctxDe(W0, DADOS()));
const idsAntes = sR.ids.length;
const bRsem = MC.executarMacro(aR.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE_B, parametros: {}, contexto: CONTEXTO, gravar: sR.gravador({ conta: "conta_b" }) }, ctxDe(aR.mundo, () => 0.99));
t("retomada sem parâmetros e sem o registro: recusa antes de gravar", [bRsem.ok, bRsem.erro, sR.ids.length - idsAntes], [false, "Expressão Inválida", 0]);
const bR = MC.executarMacro(aR.mundo, { macro: EXPT, origem: CLIQUE, autor: MESTRE_B, parametros: {}, contexto: CONTEXTO, execucao: registroDaLoja(sR, EX), gravar: sR.gravador({ conta: "conta_b" }) }, ctxDe(aR.mundo, () => 0.99));
t("retomada sem parâmetros, pelo registro relido: completa com a CD gravada", [bR.ok, bR.erro ?? null, bR.parametros, VIDA0.map((v, i) => v - vida(bR.mundo)[i])], [true, null, { cd: 15 }, PERDA]);
/* O jogador na Sala: o pedido gravado volta pendente a quem reenvia de um aparelho sem ele. */
const sJ = sala();
const JOG_SALA = { conta: "j1", papel: "jogador", combatente: null };
const pj = MC.executarMacro(W0, { macro: EXPT, origem: "clique_js", autor: JOG_SALA, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: sJ.gravador({ conta: "j1", papel: "jogador" }) }, ctxDe(W0, DADOS()));
t("o jogador na Sala: três pedidos gravados como pedido, sem o campo pedido", [pj.ok, especies(sJ), [...sJ.loja.values()].filter((e) => e.especie === "pedido").map((e) => "pedido" in e.dados)], [true, { rolagem: 6, pedido: 3 }, [false, false, false]]);
t("o jogador na Sala: os pedidos ficam pendentes e nada é aplicado", [O.pedidosDe(pj.mundo.encontro).map((x) => x.pedido?.estado), vida(pj.mundo)], [Array(3).fill(O.ESTADO_PEDIDO.PENDENTE), VIDA0]);
const pj2 = MC.executarMacro(W0, { macro: EXPT, origem: "clique_js", autor: JOG_SALA, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: sJ.gravador({ conta: "j1", papel: "jogador" }) }, ctxDe(W0, () => 0.99));
t("o pedido reenviado de outro aparelho volta pendente, uma vez", [pj2.ok, O.pedidosDe(pj2.mundo.encontro).map((x) => x.pedido?.estado), vida(pj2.mundo)], [true, Array(3).fill(O.ESTADO_PEDIDO.PENDENTE), VIDA0]);
/* A Explosão do livro (6d6): o Ogro absorve tudo e ganha a linha Dano Anulado, sem operação. */
const r6 = MC.executarMacro(W0, { macro: EXP, origem: "clique_6", autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: sala().gravador({ conta: null }) }, ctxDe(W0, seq([...Array(6).fill(D6_6), d20(1), d20(20), d20(1)])));
const EX6 = "clique_6#explosao_em_area@1";
t("Explosão padrão: Goblin 31, Ogro 0, Lia 26", [r6.ok, VIDA0.map((v, i) => v - vida(r6.mundo)[i]), r6.operacoes.map((o) => o.alvo)], [true, [31, 0, 26], ["c_gob", "c_lia"]]);
t("Explosão padrão: uma linha por alvo no Registro, a do Ogro anulada", r6.mundo.encontro.log.filter((l) => (l.operacaoId ?? "").startsWith(EX6) || l.id === `log_${EX6}:4:1`).map((l) => l.operacaoId ?? l.mensagem).sort(), [
  `${EX6}:3:0`, `${EX6}:3:2`, "Dano Anulado em Ogro."].sort());
const anuladas = (w) => w.encontro.log.filter((l) => /Dano Anulado/.test(l.mensagem ?? "")).map((l) => [l.id, l.mensagem]);
t("Dano Anulado só no alvo que a RD absorveu, nunca no ramo zerado", [anuladas(r6.mundo), anuladas(r1.mundo)], [[[`log_${EX6}:4:1`, "Dano Anulado em Ogro."]], []]);
t("as linhas da execução: uma por alvo e a do Registrar, nenhuma do ramo zerado", r6.mundo.encontro.log.filter((l) => l.id.startsWith(`log_${EX6}`)).map((l) => l.id).sort(), [
  `log_${EX6}:3:0`, `log_${EX6}:3:2`, `log_${EX6}:4:1`, `log_${EX6}:5`].sort());

/* ---------------------------------------------------------------- 6. Desfazer da execução */

t("as operações da execução, da última para a primeira", MC.operacoesDaExecucao(r1.mundo, EX).map((o) => o.id), [`${EX}:4:1`, `${EX}:3:2`, `${EX}:3:0`]);
const dz = MC.desfazerExecucao(r1.mundo, EX, MESTRE, ctxDe(r1.mundo));
t("Desfazer da execução: volta tudo", [dz.ok, dz.erro ?? null, vida(dz.mundo)], [true, null, VIDA0]);
t("Desfazer da execução: de trás para a frente, com o id derivado", dz.operacoes.map((o) => [o.desfaz, o.id]), [
  [`${EX}:4:1`, MC.idDoDesfazer(`${EX}:4:1`)], [`${EX}:3:2`, MC.idDoDesfazer(`${EX}:3:2`)], [`${EX}:3:0`, MC.idDoDesfazer(`${EX}:3:0`)]]);
const dz2 = MC.desfazerExecucao(dz.mundo, EX, MESTRE, ctxDe(dz.mundo));
t("desfazer de novo não faz nada", [dz2.ok, dz2.nada, dz2.operacoes.length, vida(dz2.mundo)], [true, true, 0, VIDA0]);
/* Tudo ou nada: a Lia cura além do que o Desfazer devolveria, e nada é desfeito. */
const curada = O.operar(r1.mundo, { tipo: "cura", alvo: "c_lia", autor: MESTRE, entrada: { valor: 999 } }, ctxDe(r1.mundo)).mundo;
const dz3 = MC.desfazerExecucao(curada, EX, MESTRE, ctxDe(curada));
t("tudo ou nada: um alvo que não fecha devolve o mundo de antes", [dz3.ok, dz3.erro, dz3.operacaoId, vida(dz3.mundo)], [false, "Não Fecha", `${EX}:3:2`, vida(curada)]);
const dzb = MC.desfazerExecucao(b.mundo, EX, MESTRE_B, ctxDe(b.mundo));
t("Desfazer da execução retomada, por quem retomou", [dzb.ok, dzb.erro ?? null, vida(dzb.mundo)], [true, null, VIDA0]);
const dza = MC.desfazerExecucao(b.mundo, EX, MESTRE_A, ctxDe(b.mundo));
t("Desfazer da execução retomada, por quem caiu", [dza.ok, dza.erro ?? null, vida(dza.mundo)], [true, null, VIDA0]);
t("o Desfazer cabe no padrão do SQL", dz.operacoes.filter((o) => !ID_SQL.test(o.id)), []);
/* Onde as operações moram: sem conta, na pilha do Mestre (teto de 50), com conta, no histórico do alvo (teto de 500). */
const ondeMora = (w) => [(w.encontro.pilhaDoMestre ?? []).filter((e) => e.id.startsWith(EX)).length,
  w.encontro.combatentes.flatMap((c) => estadoDe(w, c.id).historico ?? []).filter((e) => e.id.startsWith(EX)).length];
t("sem conta, na pilha do Mestre, com conta, no histórico do alvo", [ondeMora(r1.mundo), ondeMora(b.mundo)], [[3, 0], [0, 3]]);

/* ---------------------------------------------------------------- 7. versão, evento, permissões, conferência */

const v2 = MC.executarMacro(r1.mundo, { macro: MC.macroExplosaoEmArea({ dano: "10d6", versao: 2 }), origem: CLIQUE, autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: s1.gravador({ conta: null }) }, ctxDe(r1.mundo, DADOS()));
/* A Lia tinha 16 depois da primeira: a segunda leva o que resta. */
t("a versão nova é outra execução e opera de novo", [v2.idExecucao, v2.aplicados.length, vida(r1.mundo).map((v, i) => v - vida(v2.mundo)[i])], ["clique_1#explosao_em_area@2", 3, [55, 3, 16]]);

/* A macro de evento: dois fimDoTurno, duas execuções, cada uma com o próprio dano. */
let we = W0;
const sEv = sala();
for (const d of MC.execucoesDoLance(LANCE, [QUEIMANDO])) {
  we = MC.executarMacro(we, { macro: d.macro, origem: d.evento.id, autor: MESTRE, contexto: { token: "c_lia" }, gravar: sEv.gravador({ conta: null }) }, ctxDe(we)).mundo;
}
t("dois eventos do mesmo tipo: dois danos na Lia (20 menos a RD 10, duas vezes)", VIDA0[2] - vida(we)[2], 20);
for (const d of MC.execucoesDoLance(clone(LANCE), [QUEIMANDO])) {
  we = MC.executarMacro(we, { macro: d.macro, origem: d.evento.id, autor: MESTRE, contexto: { token: "c_lia" }, gravar: sEv.gravador({ conta: null }) }, ctxDe(we)).mundo;
}
t("o mesmo lance relido e executado de novo: nada muda", VIDA0[2] - vida(we)[2], 20);

/* As permissões de quem executa: o jogador pede, o espectador não opera. */
const JOGADOR = { conta: "j1", papel: "jogador", combatente: null };
const rj = MC.executarMacro(W0, { macro: EXPT, origem: "clique_j", autor: JOGADOR, parametros: { cd: 15 }, contexto: CONTEXTO }, ctxDe(W0, DADOS()));
t("o jogador: a criatura do Mestre vira pedido, com o id do passo", [rj.ok, rj.operacoes.length, rj.pedidos.map((p) => p.id), vida(rj.mundo)], [
  true, 0, ["clique_j#explosao_em_area@1:3:0", "clique_j#explosao_em_area@1:3:2", "clique_j#explosao_em_area@1:4:1"], VIDA0]);
const rj2 = MC.executarMacro(rj.mundo, { macro: EXPT, origem: "clique_j", autor: JOGADOR, parametros: { cd: 15 }, contexto: CONTEXTO, execucao: rj.execucao }, ctxDe(rj.mundo, () => 0.99));
t("o pedido reenviado não se repete", [rj2.pedidos.length, O.pedidosDe(rj2.mundo.encontro).length], [0, 3]);
const re = MC.executarMacro(W0, { macro: EXPT, origem: "clique_e", autor: { conta: "e1", papel: "espectador", combatente: null }, parametros: { cd: 15 }, contexto: CONTEXTO }, ctxDe(W0, DADOS()));
t("o espectador: nada opera", [re.operacoes.length, re.pedidos.length, [...new Set(re.linhas.filter((l) => l.tipo !== "rolar").map((l) => l.erro))]], [0, 0, ["Sem Permissão"]]);

/* A conferência antes do primeiro passo: nada é gravado. */
const conferir = (passos, parametros = {}) => {
  const s = sala();
  const r = MC.executarMacro(W0, { macro: { id: "m", nome: "M", versao: 1, gatilho: "manual", passos }, origem: "c", autor: MESTRE, parametros, contexto: CONTEXTO, gravar: s.gravador({ conta: null }) }, ctxDe(W0, () => 0.5));
  return [r.erro ?? null, r.passo ?? null, s.ids.length];
};
t("variável desconhecida recusa a macro", conferir([{ operar: { tipo: "cura", valor: "cd + nada", porAlvo: false } }], { cd: 1 }), ["Expressão Inválida", 0, 0]);
t("rolagem de passo que não rolou recusa", conferir([{ operar: { tipo: "cura", valor: "rolagem_1" } }, { rolar: { formula: "1d6" } }]), ["Expressão Inválida", 0, 0]);
t("fórmula inválida recusa", conferir([{ rolar: { formula: "1d6+banana" } }]), ["Fórmula Inválida", 0, 0]);
t("uso que não é TR recusa", conferir([{ rolar: { uso: "a_garra" } }]), ["Uso Indisponível", 0, 0]);
t("condição sem dados recusa", conferir([{ operar: { tipo: "condicao", valor: "1" } }]), ["Operação Sem Dados", 0, 0]);
t("macro fora do contrato", MC.executarMacro(W0, { macro: { id: "m#1", versao: 1, gatilho: "manual", passos: [{ registrar: { texto: "x" } }] }, origem: "c", autor: MESTRE }).erro, "Macro Inválida");
t("sem origem", MC.executarMacro(W0, { macro: QUEIMANDO, origem: "", autor: MESTRE }).erro, "Execução Sem Origem");
t("parâmetro reservado e não número saem", MC.normalizarParametros({ cd: 15, rolagem_1: 3, alvos: 2, nome: "x", "Bônus Extra": 2 }), { cd: 15, bonus_extra: 2 });

/* O Se sem alvos pula os passos seguintes. */
const sem = MC.executarMacro(W0, {
  macro: { id: "s", nome: "S", versao: 1, gatilho: "manual", passos: [{ se: { condicao: "cd > 10", pular: 1 } }, { registrar: { texto: "Pulado" } }, { registrar: { texto: "Fica" } }] },
  origem: "c_se", autor: MESTRE, parametros: { cd: 5 },
}, ctxDe(W0));
t("Se falso pula o próximo", sem.mundo.encontro.log.filter((l) => l.id.startsWith("log_c_se")).map((l) => l.mensagem), ["Fica"]);
/* O teste que a ficha não tem: o alvo sai da execução, com aviso. */
const integ = MC.executarMacro(W0, {
  macro: { id: "i", nome: "I", versao: 1, gatilho: "manual", passos: [{ escolher: { tipo: "alvos" } }, { rolar: { uso: "tr_integridade", porAlvo: true } }, { operar: { tipo: "dano", valor: "30", porAlvo: true } }] },
  origem: "c_i", autor: MESTRE, contexto: { alvos: ["c_gob", "c_lia"] },
}, ctxDe(W0, () => 0.5));
t("TR que a ficha não tem: o alvo fica de fora", [integ.avisos.includes("Teste Indisponível"), integ.operacoes.map((o) => o.alvo)], [true, ["c_lia"]]);

/* O condutor assíncrono dá o mesmo resultado. */
const s4 = sala();
const gs = s4.gravador({ conta: null });
const ra = await MC.executarMacroAssincrona(W0, { macro: EXPT, origem: CLIQUE, autor: MESTRE, parametros: { cd: 15 }, contexto: CONTEXTO, gravar: async (...x) => gs(...x) }, ctxDe(W0, DADOS()));
t("assíncrono: mesmos deltas e mesmo registro", [VIDA0.map((v, i) => v - vida(ra.mundo)[i]), ra.execucao.passos.map((p) => p.opId)], [PERDA, r1.execucao.passos.map((p) => p.opId)]);

/* ---------------------------------------------------------------- 8. textos */

const textos = Object.values(MC.AVISOS_DA_MACRO);
const conectores = new Set(["de", "da", "do", "das", "dos", "a", "e", "em", "no", "na", "sem", "com", "fora"]);
t("avisos em Title Case", textos.filter((s) => s.split(" ").some((p, i) => (i === 0 || !conectores.has(p)) && p[0] !== p[0].toUpperCase())), []);
t("avisos sem ponto e vírgula, travessão ou ponto final", textos.filter((s) => /[;.]/.test(s) || s.includes(TRAVESSAO)), []);

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

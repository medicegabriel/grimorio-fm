/* O Limpar Histórico do Encontro (2026-11-27, `limparHistorico` em encontros/operacoes.js e a ação `LIMPAR_HISTORICO`): a
   lista esvazia só neste Encontro, o estado do combate e o histórico da sessão ficam, o registro seguinte aparece e a
   marca atravessa a gravação. Ver docs/afty-encontros.md, seção "Histórico". */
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
const A = new URL("../src/systems/afty/", import.meta.url).href;
const E = A + "encontros/";
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const S = await import(A + "ficha/ficha-sessao.js");
const M = await import(E + "modelo.js");
const O = await import(E + "operacoes.js");
const Li = await import(E + "listas.js");
const Mig = await import(E + "migracao.js");
const { redutorDoEncontro: R, mundoDe, ACOES_DO_REDUTOR } = await import(E + "redutor.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

let n = 0;
const gerarId = (p) => `${p}_t${n++}`;
let relogio = 9000;
const agora = () => relogio++;

const comCore = (core, extra) => {
  const f = createBlankAfty();
  return { ...f, ...extra, core: { ...f.core, ...core } };
};
const ogroF = comCore({ nd: 12, tipo: "combatente", patamar: "calamidade", origem: { id: "inato" } }, { id: "ogro", name: "Ogro", rulesVersion: "afty" });
const liaF = comCore({ nd: 19 }, { id: "lia", name: "Lia", rulesVersion: "player", system: "player", especializacoes: [{ id: "combatente", nivel: 19 }] });
const dOgro = deriveAfty(ogroF);
const dLia = deriveAfty(liaF);

const MESTRE = { conta: null, papel: "mestre", combatente: null };
const JOGADOR = { conta: null, papel: "jogador", combatente: "c_lia" };
const der = (m) => M.derivarEncontro(m).mapa;
const ctx = (m) => ({ derivados: der(m), gerarId, agora });
const combatente = (m, id) => M.combatenteDe(m.encontro, id);
const estado = (m, id) => M.estadoDoCombatente(combatente(m, id), m.sessoes);
const ids = (m) => O.historicoDoEncontro(m).map((e) => e.id);
const dano = (m, alvo, valor, autor = MESTRE) => O.operar(m, { tipo: "dano", alvo, autor, entrada: { valor } }, ctx(m));

let m0 = mundoDe(M.criarEncontro({ grupo: "afty", id: "e_h", agora: () => 1 }), {}, { lia: liaF });
m0 = R(m0, { tipo: "ADICIONAR", combatente: M.criarCriatura(ogroF, { chave: "fm_creatures_afty_v1", derived: dOgro, id: "c_ogro" }), iniciativa: 20 });
m0 = R(m0, { tipo: "ADICIONAR", combatente: M.criarPersonagem(liaF, { chave: "fm_creatures_player_v1", derived: dLia, id: "c_lia" }), sessao: S.sessaoEmBranco(dLia), iniciativa: 15 });
m0 = R(m0, { tipo: "COMECAR", derivados: der(m0) });

t("a ação existe no redutor", ACOES_DO_REDUTOR.includes("LIMPAR_HISTORICO"), true);
t("sem entrada nenhuma o mundo volta o MESMO (nada é gravado)", R(m0, { tipo: "LIMPAR_HISTORICO" }) === m0, true);

// Duas no personagem (histórico) e uma na criatura do Mestre (pilha, que a lista não mostra).
const a = dano(m0, "c_lia", 7);
const b = dano(a.mundo, "c_lia", 5);
const c = dano(b.mundo, "c_ogro", 10);
const cheio = c.mundo;
t("antes: a lista tem as duas do personagem, da mais nova para a mais antiga", ids(cheio), [b.operacao.id, a.operacao.id]);

const limpo = R(cheio, { tipo: "LIMPAR_HISTORICO" });
t("depois: lista e contador zerados", ids(limpo), []);
t("o Encontro guarda os ids tirados", limpo.encontro.historicoLimpo, [b.operacao.id, a.operacao.id]);
t("nenhuma sessão muda (a mesma referência)", [limpo.sessoes === cheio.sessoes, limpo.encontro.combatentes === cheio.encontro.combatentes], [true, true]);
t("a entrada continua na sessão da ficha", O.historicoDe(estado(limpo, "c_lia")).map((e) => e.id), [b.operacao.id, a.operacao.id]);
const semLimpo = ({ historicoLimpo: _l, ...resto }) => resto;
t("no Encontro, só a marca muda (rodada, vez, Registro, pedidos, pilha e virada ficam)", semLimpo(limpo.encontro), semLimpo(cheio.encontro));
t("limpar de novo não muda nada", R(limpo, { tipo: "LIMPAR_HISTORICO" }) === limpo, true);

const outro = { ...limpo, encontro: { ...M.criarEncontro({ grupo: "afty", id: "e_outro", agora: () => 1 }), combatentes: limpo.encontro.combatentes } };
t("em outro Encontro com a mesma ficha as entradas seguem à vista", ids(outro), [b.operacao.id, a.operacao.id]);

const d = dano(limpo, "c_lia", 3);
t("o registro seguinte aparece, sozinho", ids(d.mundo), [d.operacao.id]);
const limpoDeNovo = R(d.mundo, { tipo: "LIMPAR_HISTORICO" });
t("a segunda limpeza junta os ids", [ids(limpoDeNovo), limpoDeNovo.encontro.historicoLimpo], [[], [d.operacao.id, b.operacao.id, a.operacao.id]]);

// O Desfazer usa o dado, que não saiu.
const u = O.desfazer(limpo, { alvo: "c_lia", operacaoId: b.operacao.id }, JOGADOR, ctx(limpo));
t("o dono ainda desfaz a entrada limpa, e ela segue fora da lista do Mestre", [u.ok, estado(u.mundo, "c_lia").hpAtual, ids(u.mundo).includes(b.operacao.id)], [true, dLia.hp - 7, false]);
const um = O.desfazer(d.mundo, { alvo: "c_lia", operacaoId: d.operacao.id }, MESTRE, ctx(d.mundo));
t("a entrada nova se desfaz como sempre", [um.ok, estado(um.mundo, "c_lia").hpAtual], [true, dLia.hp - 12]);
const uo = O.desfazer(limpo, { alvo: "c_ogro", operacaoId: c.operacao.id }, MESTRE, ctx(limpo));
t("a pilha do Mestre não é tocada", [uo.ok, estado(uo.mundo, "c_ogro").hpAtual], [true, dOgro.hp]);

// O pedido guarda a hora de quando foi pedido: aceito depois da limpeza, aparece.
const pedido = dano(m0, "c_ogro", 2, JOGADOR);
const antigo = dano(pedido.mundo, "c_lia", 1);
const limpoComPedido = R(antigo.mundo, { tipo: "LIMPAR_HISTORICO" });
const aceito = O.aceitarPedido(limpoComPedido, pedido.pedido.id, MESTRE, ctx(limpoComPedido));
t("o pedido anterior aceito depois da limpeza entra na lista, mesmo com hora antiga", [aceito.ok, pedido.pedido.quando < antigo.operacao.quando, ids(aceito.mundo)], [true, true, [pedido.pedido.id]]);

// Reabertura: a gravação da lista e a leitura de volta.
Li.gravarLista("afty", [limpo.encontro], globalThis.localStorage, { telaAntigaDesligada: true });
const relido = Mig.lerListaDeEncontros("afty", { armazem: globalThis.localStorage }).find((e) => e.id === "e_h");
t("gravar e reler mantém a lista limpa", [relido.historicoLimpo, ids({ ...limpo, encontro: relido })], [[b.operacao.id, a.operacao.id], []]);
t("o Encontro que nunca limpou não ganha a chave", "historicoLimpo" in M.normalizarEncontro(cheio.encontro), false);
t("a leitura tira o que não é id, sem cortar", M.normalizarEncontro({ ...cheio.encontro, historicoLimpo: ["x", "", 3, null, "x", "y"] }).historicoLimpo, ["x", "y"]);

const encerrado = R(limpo, { tipo: "ENCERRAR" });
const reaberto = R(encerrado, { tipo: "REABRIR" });
t("Encerrar e Reabrir mantêm a lista limpa", [encerrado.encontro.status, reaberto.encontro.status, ids(reaberto)], ["finalizado", "ativo", []]);
t("voltar ao Planejamento também", ids(R(limpo, { tipo: "REABRIR" })), []);
t("a cópia do Encontro leva a marca, e o limpo não volta nela", M.duplicarEncontro(limpo.encontro, { gerarId }).historicoLimpo, [b.operacao.id, a.operacao.id]);

// O teto corta só o antigo, nunca o que estava à vista.
const velhos = Array.from({ length: O.HISTORICO_LIMPO_MAX }, (_, i) => `velho_${i}`);
const noTeto = R({ ...cheio, encontro: { ...cheio.encontro, historicoLimpo: velhos } }, { tipo: "LIMPAR_HISTORICO" });
t("no teto, os à vista entram e os mais antigos saem",
  [noTeto.encontro.historicoLimpo.length, noTeto.encontro.historicoLimpo.slice(0, 3), noTeto.encontro.historicoLimpo.at(-1), ids(noTeto)],
  [O.HISTORICO_LIMPO_MAX, [b.operacao.id, a.operacao.id, "velho_0"], `velho_${O.HISTORICO_LIMPO_MAX - 3}`, []]);

if (bad.length) {
  console.log(`FALHARAM ${bad.length}:`);
  for (const b2 of bad) console.log(b2);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

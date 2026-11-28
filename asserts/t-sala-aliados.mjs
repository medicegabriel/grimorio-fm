import assert from "node:assert/strict";
import { register } from "node:module";

register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const A = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const S = await import(A + "ficha/ficha-sessao.js");
const M = await import(A + "encontros/modelo.js");
const O = await import(A + "encontros/operacoes.js");
const U = await import(A + "ficha/ficha-conteudo-uso.js");
const J = await import("../src/nuvem/sala-jogador.js");
const E = await import("../src/nuvem/sala-encontro.js");
const T = await import("../src/nuvem/sala-telas.js");
const P = await import("../src/nuvem/sala-projecao.js");
const { sessaoParaODono } = await import("../src/nuvem/sala-oculto.js");

let total = 0;
const igual = (real, esperado, mensagem) => { assert.deepEqual(real, esperado, mensagem); total++; };
const copia = (x) => JSON.parse(JSON.stringify(x));
const base = createBlankAfty();
const ficha = {
  ...base, id: "suporte", rulesVersion: "player", attrMethod: "fixos",
  core: { ...base.core, nd: 20, origem: { id: "inato", bonusAtributos: { sabedoria: 2, destreza: 1 } } },
  attributes: { forca: 14, destreza: 12, constituicao: 13, inteligencia: 10, sabedoria: 15, presenca: 8 },
  attrNivel: { ...base.attrNivel, sabedoria: 3 },
  especializacoes: [{ id: "suporte", nivel: 20 }], pericias: { medicina: "treinado", feiticaria: "treinado" },
  aptidoes: { cl: 3, er: 4, au: 0, dom: 0, bar: 0 },
  aptidoesAmaldicoadas: ["energia_reversa", "liberacao_de_energia_reversa", "cura_em_grupo"],
  habilidades: ["sup_suporte_em_combate", "sup_medicina_infalivel"],
};
const derived = deriveAfty(ficha);
const origem = "pj:suporte", alvo = "pj:aliado", outro = "pj:outro";
const criaResumo = (id, dono, extra = {}) => ({ combatente: id, tipo: "personagem", nome: id, lado: "jogador", dono, ...extra });
const resumos = {
  [origem]: criaResumo(origem, "suporte", { na_vez: true }),
  [alvo]: criaResumo(alvo, "aliado"),
  [outro]: criaResumo(outro, "outro", { lado: "aliado" }),
  inimigo: criaResumo("inimigo", "inimigo", { lado: "inimigo" }),
  segredo: criaResumo("segredo", null, { tipo: "criatura", visao: "oculta", lado: "aliado" }),
};
const retrato = { eu: { conta: "suporte", papel: "jogador" }, estado: { status: "ativo", rodada: 1 }, resumos, operacoes: {} };
const inicial = { ...S.iniciaTurnoFicha(S.iniciaCombate(S.sessaoEmBranco(derived), derived), derived), rodada: 1 };
const ferida = { ...inicial, hpAtual: 1 };
const fichaAliada = { ...ficha, id: "aliado" };
const combatentes = [origem, alvo, outro].map((id) => E.combatenteDaSala(resumos[id], { ...ficha, id }));
const mundo = {
  encontro: { ...M.criarEncontro({ nome: "Sala" }), status: "ativo", rodada: 1, ativoId: origem, combatentes },
  sessoes: { [origem]: inicial, [alvo]: ferida, [outro]: ferida },
};
const ctx = { derivados: { [origem]: derived, [alvo]: derived, [outro]: derived }, agora: () => 1000 };
const mestre = { conta: "mestre", papel: "mestre" };
const dono = { conta: "aliado", papel: "jogador", combatente: alvo };
const meu = { resumo: resumos[origem], ficha, sessao: inicial };
const comPedido = (m, p) => ({ ...m, encontro: { ...m.encontro, pedidos: [p] } });
const pendente = (p) => ({ ...p, pedido: { estado: "pendente", em: p.quando } });
const linhaPedido = (p) => ({ especie: "pedido", operacao_id: p.id, estado_pedido: "pendente", dados: p });
const gravar = (m, ops) => ops.reduce((atual, op) => M.comEstado(atual, op.alvo,
  E.aplicarParcelaDaSala(atual.sessoes[op.alvo], op, M.combatenteDe(atual.encontro, op.alvo))), m);

igual(T.alvosAliadosDaSala(retrato, origem).map((a) => a.id), [alvo, outro], "Só lista aliados visíveis");
let dadosRolados = 0;
const envio = J.prepararUsoEmAliados(retrato, { meu, alvos: [alvo], fn: (s, d, sa, da, mesa) =>
  U.conteudoComAlvo(s, d, sa, da, {
    id: "cura_suporte_em_combate", operacao: "cura", aliado: true, alvoId: alvo,
    turnoEmCurso: mesa.turnoEmCurso, rng: () => { dadosRolados++; return 0.5; },
  }, { opId: "cura-de-toque", registraAcao: true }),
});
igual(envio.aplicado, true, envio.erro);
const p = pendente(copia(envio.pedidos[0]));
const linhaCusto = ({ origemDoPedido: dados }) => ({ especie: "rolagem", operacao_id: dados.id, autor: "suporte", dados });
const comCusto = (env, pedido) => ({ ...ctx, custoPrivado: E.custoNoRegistro({ operacoes: { 1: linhaCusto(env) } }, pedido) });
const ctxAceite = comCusto(envio, p);
igual(p.entrada.custo.delta, undefined, "O dono do alvo só recebe o resumo do custo");
igual(E.custoNoRegistro({ operacoes: { 1: { ...linhaCusto(envio), autor: "terceiro" } } }, p), null);
const valor = p.entrada.efeitosAlvo.find((e) => e.tipo === "cura").valor;
const rolagensDoEnvio = dadosRolados;
igual([p.tipo, p.delta, p.entrada.aplicadorId, !!p.grupo], ["sessao", [], origem, true]);
igual([inicial.uso.acoes.gastas.bonus, mundo.sessoes[alvo].hpAtual], [0, 1], "Enviar preserva as duas sessões");

const chamadas = [];
const cli = {
  ler: () => ({ ...retrato, eu: { conta: "aliado", papel: "jogador" } }),
  registrar: async (especie, dados) => { chamadas.push({ especie, dados, autor: "aliado" }); },
  responderPedido: async (id, aceitar) => { chamadas.push({ id, aceitar }); },
};
const pedidoDaTela = { id: p.id, dados: p };
const rDono = await J.aceitarPedidoRecebido(cli, { pedido: pedidoDaTela, meu: { resumo: resumos[alvo], ficha: fichaAliada, sessao: ferida } });
igual(rDono, { ok: true, pendente: true }, "O dono envia consentimento, sem mexer em nenhuma sessão");
igual(chamadas.map((x) => x.especie), ["rolagem"]);
const linha = linhaPedido(p);
const lido = { ...retrato, operacoes: { 1: linha, 2: chamadas[0] } };
igual(E.acaoAliadaPendente(lido, [linha], false, () => null), { tipo: "aceitar", pedido: p.id, conta: "aliado", automatico: false });
igual(E.acaoAliadaPendente({ ...lido, operacoes: { 1: linha, 2: { ...chamadas[0], autor: "outra-conta" } } }, [linha], false, () => null), null);
igual(E.acaoAliadaPendente(retrato, [linha], true, () => null), { tipo: "aceitar", pedido: p.id, conta: undefined, automatico: true });

for (const quem of [dono, mestre, O.AUTOR_SISTEMA]) {
  const { operacao, erro } = E.prepararAceiteEmAliado(comPedido(mundo, p), p, quem, ctxAceite);
  igual(erro, undefined);
  igual(operacao.pedido.por, quem);
  igual(!!operacao.pedido.automatico, quem === O.AUTOR_SISTEMA);
  let m = mundo;
  await E.confirmarAceiteEmAliado({ responderPedido: async (id, aceitou, dados) => {
    igual([id, aceitou, dados.loteAliado.length], [p.id, true, 2]);
    igual(m, mundo, "O banco decide antes de escrever as sessões");
  } }, operacao, async (lote) => { m = gravar(m, lote); });
  igual(m.sessoes[alvo].hpAtual, Math.min(derived.hp, 1 + valor));
  igual(m.sessoes[origem].uso.acoes.gastas.bonus, 1);
  igual(S.usosGastosDe(m.sessoes[origem], "cura:cura_suporte_em_combate"), 1, "O uso saiu só no aceite");
  igual(operacao.loteAliado.map((op) => op.entrada.aplicadorId), [origem, origem]);
  igual(dadosRolados, rolagensDoEnvio, "O aceite nunca rola o dado de novo");
  igual(gravar(m, copia(operacao.loteAliado)), m, "Uma retomada não cobra ou cura de novo");

  const manual = E.prepararDesfazerEmAliado(m, { alvo, operacaoId: p.id }, mestre, ctx);
  igual(manual.erro, undefined);
  const voltaram = gravar(m, manual.registro.loteAliado);
  igual(voltaram.sessoes[origem].uso, inicial.uso);
  igual(voltaram.sessoes[alvo].hpAtual, ferida.hpAtual);
  igual(voltaram.sessoes[origem].peAtual, inicial.peAtual);
  igual(gravar(voltaram, manual.registro.loteAliado), voltaram);
}

const { operacao } = E.prepararAceiteEmAliado(comPedido(mundo, p), p, mestre, ctxAceite);
await assert.rejects(E.confirmarAceiteEmAliado({ responderPedido: async () => { throw Error("Pedido Respondido"); } },
  operacao, async () => assert.fail("Uma resposta que perdeu a disputa não grava sessões")), /Pedido Respondido/);
total++;
let pelaMetade = gravar(mundo, operacao.loteAliado.slice(0, 1));
const confirmada = { especie: "operacao", papel: "mestre", responde: "id-do-pedido", dados: copia(operacao), seq: 2 };
const retomar = E.lotesAliadosDoRegistro({ operacoes: { 1: linha, 2: confirmada } });
pelaMetade = gravar(pelaMetade, retomar[0].dados.loteAliado);
igual(pelaMetade.sessoes[origem].uso.acoes.gastas.bonus, 1);
igual(pelaMetade.sessoes[alvo].hpAtual, Math.min(derived.hp, 1 + valor));

const recusou = await J.recusarPedidoRecebido(cli, { pedido: pedidoDaTela });
igual([recusou.ok, chamadas.at(-1).aceitar, inicial.uso.acoes.gastas.bonus, ferida.hpAtual], [true, false, 0, 1]);
const vazio = { ...p, entrada: { ...p.entrada, efeitosAlvo: [] } };
igual(E.prepararAceiteEmAliado(comPedido(mundo, vazio), vazio, mestre, ctx).erro, "Pedido sem Efeito");
const antigoVazio = { ...vazio, entrada: {} };
igual(O.aceitarPedido(comPedido(mundo, antigoVazio), p.id, mestre, ctx).erro, "Pedido sem Efeito");
igual(J.prepararUsoEmAliados(retrato, { meu, alvos: [alvo], fn: () => ({ aplicado: true, soDireto: true }) }),
  { aplicado: false, erro: "Uso Disponível no Mestre" });

const alvos = [alvo, outro];
const rolada = J.prepararUsoEmAliados(retrato, { meu, alvos, emGrupo: true, fn: (s, d, lista, mesa) => U.rolaCuraEmGrupo(s, d, lista, {
  alvoIds: alvos, voceId: origem, turnoEmCurso: mesa.turnoEmCurso, blocos: 1, todosEmAlcance: true, rng: () => 0.5,
}, { opId: "rolar-grupo" }) });
igual([rolada.aplicado, rolada.pedidos, mundo.sessoes[origem].peAtual], [true, undefined, inicial.peAtual]);
const curaGrupo = rolada.rascunho.rolagem;
const metade = Math.floor(curaGrupo.total / 2);
const distribuida = J.prepararUsoEmAliados(retrato, { meu, alvos, emGrupo: true, rascunho: rolada.rascunho,
  fn: (s, _d, lista, mesa) => U.aplicaCuraEmGrupo(s, lista, {
    curaId: curaGrupo.id, voceId: origem, turnoEmCurso: mesa.turnoEmCurso,
    parcelas: { [alvo]: metade, [outro]: curaGrupo.total - metade },
  }, { opId: "aplicar-grupo" }),
});
igual(distribuida.aplicado, true, distribuida.erro);
const [p1, p2] = distribuida.pedidos.map(pendente);
igual(p1.grupo, p2.grupo);
igual(p1.entrada.custo.pe.cobrado, 2);
const primeira = E.prepararAceiteEmAliado(comPedido(mundo, p1), p1, mestre, comCusto(distribuida, p1)).operacao;
const m1 = gravar(mundo, primeira.loteAliado);
igual([m1.sessoes[origem].peAtual, m1.sessoes[origem].uso.acoes.gastas.comum, m1.sessoes[outro].hpAtual],
  [inicial.peAtual - 2, 1, 1]);
const segunda = E.prepararAceiteEmAliado(comPedido(m1, p2), p2, mestre, comCusto(distribuida, p2)).operacao;
igual(segunda.loteAliado.length, 1, "A parcela do segundo aliado reaproveita o custo pago");
const m2 = gravar(m1, segunda.loteAliado);
const desfazGrupo = E.prepararDesfazerEmAliado(m2, { alvo, operacaoId: p1.id }, mestre, ctx).registro;
igual(desfazGrupo.loteAliado.length, 3, "Desfazer trata o grupo inteiro e estorna o custo uma vez");
const m3 = gravar(m2, desfazGrupo.loteAliado);
igual([m3.sessoes[origem].peAtual, m3.sessoes[origem].uso.acoes.gastas.comum, m3.sessoes[alvo].hpAtual, m3.sessoes[outro].hpAtual],
  [inicial.peAtual, 0, 1, 1]);
const linhaDesfazer = { especie: "rolagem", papel: "mestre", escondida: true, dados: desfazGrupo, seq: 4 };
igual(E.lotesAliadosDoRegistro({ operacoes: { 4: linhaDesfazer } }), [linhaDesfazer], "O lote inteiro do Desfazer fica restrito ao Mestre");

const { prepararFichaEclesiastes } = await import("../src/systems/eclesiastes/regras.js");
const { usaInspiracaoEcl } = await import(A + "ficha/ficha-conteudo-suporte-ecl.js");
const fichaEcl = prepararFichaEclesiastes({ ...ficha, core: { ...ficha.core, nivel: 20, tipo: "combatente" },
  habilidades: ["sup_ecl_inspiracao_revigorante", "sup_ecl_inspiracao_espirituosa"] });
const dEcl = deriveAfty(fichaEcl);
const sEcl = { ...S.iniciaTurnoFicha(S.iniciaCombate(S.sessaoEmBranco(dEcl), dEcl), dEcl), rodada: 1 };
const inspirou = J.prepararUsoEmAliados(retrato, { meu: { ...meu, ficha: fichaEcl, sessao: sEcl }, alvos: [alvo], emGrupo: true,
  fn: (s, d, lista, mesa) => usaInspiracaoEcl(s, d, { degraus: 0, descontarPE: false, todosEmAlcance: true,
    voceId: origem, turnoEmCurso: mesa.turnoEmCurso }, { opId: "inspiracao-manual", registraAcao: true }, lista) });
igual(inspirou.aplicado, true, inspirou.erro);
const inspiracao = pendente(inspirou.pedidos[0]);
igual([inspiracao.entrada.custo.pe.naoDescontado, inspiracao.entrada.grupo], [2, inspiracao.grupo]);
const mundoEcl = M.comEstado(mundo, origem, sEcl);
const aceitaInspiracao = E.prepararAceiteEmAliado(comPedido(mundoEcl, inspiracao), inspiracao, mestre, comCusto(inspirou, inspiracao));
igual(aceitaInspiracao.erro, undefined);
const inspirado = gravar(mundoEcl, aceitaInspiracao.operacao.loteAliado);
igual([inspirado.sessoes[origem].peAtual, inspirado.sessoes[origem].uso.acoes.gastas.comum,
  inspirado.sessoes[alvo].buffs.length], [sEcl.peAtual, 1, 1], "Inspiração conserva PE manual e aplica a ação e o efeito no aceite");

const oculta = { id: "criatura-secreta", tipo: "criatura", visao: "oculta" };
const opOculta = { ...operacao, autor: mestre, entrada: { aplicadorId: oculta.id }, loteAliado: undefined };
igual(P.versaoPublica({ especie: "operacao", dados: opOculta }, {
  combatente: (id) => id === oculta.id ? oculta : combatentes.find((c) => c.id === id),
}), null);
igual(JSON.stringify(sessaoParaODono({ historico: [opOculta] }, { segredo: "teste", ocultos: [oculta.id] })).includes(oculta.id), false);

console.log(`TODOS OS ${total} ASSERTS PASSARAM`);

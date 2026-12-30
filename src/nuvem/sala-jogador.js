/* O QUE O JOGADOR FAZ NA SALA (Encontro Unificado, etapa 7c, 2026-11-18).

   As escritas da tela do jogador por cima do cliente da Sala (sala-cliente.js) e do motor do Encontro: pedir Dano e Cura em
   colega ou criatura, aceitar e recusar os pedidos que chegam num personagem dele, Desfazer uma mudança que outra pessoa fez
   nele, e os avisos ao aparelho do Mestre (iniciativa e Encerrar Meu Turno, ver `sala-telas.js`).

   ⚠ O JOGADOR SÓ DERIVA O QUE É DELE. A criatura que ele não pode ler nunca passa por aqui: o pedido leva a intenção (tipo e
   valor, sem delta) e quem mede é o dono do alvo, no aceite.

   ⚠ ACEITAR É O BANCO PRIMEIRO. `responder_pedido` é a conferência final (o Mestre pode ter aceitado na mesma hora, ou o
   Aceitar Sozinho estar ligado): se ele recusa, a Vida do personagem não muda. Só depois de ele aceitar a operação medida vai
   para a sessão do aparelho, e de lá o espelho a sobe. */

/* Os motores entram PRIMEIRO (ver o topo de encontros/modelo.js). */
import { MOTORES } from "../systems/afty/encontros/motores/index";
import { MOTOR, idNovo, criarEncontro } from "../systems/afty/encontros/modelo";
import { aceitarPedido, diferencaEstrutural, desfazer as desfazerOperacao, ESTADO_PEDIDO, historicoDe } from "../systems/afty/encontros/operacoes";
import { reaplicarSobre } from "../systems/afty/encontros/usar-encontro";
import { atualizar as atualizarNaLoja } from "../systems/afty/ficha/sessao-loja";
import { deriveAfty } from "../systems/afty/afty-derive";
import { unirAddons, aplicarAddons, epocaAddons } from "../systems/afty/afty-addons";
import { combatenteDaSala } from "./sala-encontro";
import { alvosAliadosDaSala, pedidoComEfeito, pedidoDeAliado, pedidoDoJogador, sinalDeAliado,
  sinalDeIniciativa, sinalDeFimDeTurno, rolarFormula } from "./sala-telas";

const motorAfty = MOTORES[MOTOR.AFTY];

/** A operação como o banco a recebe (JSON puro). O autor é reescrito lá. */
const paraASala = (op) => JSON.parse(JSON.stringify(op));

/* ---------- o mundo de um personagem meu ---------- */

function derivadoDe(ficha, sessao) {
  const { pacotes } = unirAddons([ficha]);
  aplicarAddons(pacotes);
  return motorAfty.derivar(ficha, sessao, epocaAddons());
}

/**
 * O Encontro de um combatente só, com o personagem dele ligado à sessão do aparelho: o bastante para o motor medir um pedido
 * e um Desfazer. A sessão e a ficha moram sob o id do combatente, como no Encontro do Mestre (`combatenteDaSala`).
 */
export function mundoDoMeuPersonagem({ resumo, ficha, sessao, pedidos = [], rodada = 1 }) {
  const c = combatenteDaSala(resumo, ficha);
  const encontro = { ...criarEncontro({ nome: "Sala", grupo: null }), rodada, combatentes: [c], pedidos };
  const d = derivadoDe(ficha, sessao);
  return {
    mundo: { encontro, sessoes: { [c.id]: sessao }, fichas: { [c.id]: ficha } },
    combatente: c,
    ctx: {
      derivados: { [c.id]: d },
      derivar: (_c, estado) => { try { return derivadoDe(ficha, estado); } catch { return null; } },
    },
  };
}

/** Aplica a sessão nova na loja do aparelho (o espelho a sobe), sobre a versão de agora e sem apagar nada que chegou no meio. */
function aplicarNaLoja(fichaId, antes, depois) {
  atualizarNaLoja(String(fichaId), (atual) => reaplicarSobre(atual, antes, depois));
}

/* ---------- pedir ---------- */

/** O jogador pede Dano ou Cura num colega ou numa criatura. Vira uma linha de pedido no Registro, e o dono do alvo responde. */
export async function pedirNoAlvo(cliente, { meuCombatente, alvo, tipo, valor }) {
  const conta = cliente.ler().eu?.conta ?? null;
  const pedido = pedidoDoJogador({ id: idNovo("op"), autor: { conta, combatente: meuCombatente }, alvo, tipo, valor });
  await cliente.registrar("pedido", pedido);
  return pedido;
}

/** A vez da Sala, com o contador local apenas quando a origem está na vez. */
export function turnoDoAliado(retrato, origem, sessao) {
  if (retrato.estado?.status !== "ativo") return null;
  const vez = Object.values(retrato.resumos ?? {}).find((r) => r.na_vez)?.combatente;
  return vez ? { id: vez, rodada: retrato.estado.rodada, turno: vez === origem ? sessao?.uso?.acoes?.turno ?? 0 : 0 } : null;
}

/** Roda o uso uma vez. As sessões de outras contas só serão usadas no aceite. */
export function prepararUsoEmAliados(retrato, { meu, alvos, fn, emGrupo = false, rascunho = null }) {
  const origem = meu.resumo.combatente;
  const ids = [...new Set(alvos)];
  const elegiveis = new Set(alvosAliadosDaSala(retrato, origem).map((a) => a.id));
  if (!ids.length || ids.some((id) => id !== origem && !elegiveis.has(id)) || (!emGrupo && ids[0] === origem)) {
    return { aplicado: false, erro: "Alvo Indisponível" };
  }
  const antes = meu.sessao;
  if (rascunho && (rascunho.emGrupo !== emGrupo || ids.length !== rascunho.ids.length || ids.some((id) => !rascunho.ids.includes(id)))) {
    return { aplicado: false, erro: "Conclua a Rolagem Pendente" };
  }
  const sessao = rascunho?.sessao ?? antes;
  const derived = derivadoDe(meu.ficha, sessao);
  const mesa = { origemId: origem, turnoEmCurso: turnoDoAliado(retrato, origem, sessao) };
  const destinos = ids.map((id) => id === origem ? { id, sessao, derived } : {
    id, sessao: { hpAtual: 0, log: [] }, derived: { hp: 0 },
  });
  const r = emGrupo ? fn(sessao, derived, destinos, mesa) : fn(sessao, derived, destinos[0].sessao, destinos[0].derived, mesa);
  if (r?.soDireto) return { aplicado: false, erro: "Uso Disponível no Mestre" };
  if (!r?.aplicado) return { aplicado: false, erro: r?.erro ?? "Uso Disponível no Mestre" };
  if (rascunho && !r.sessao.log?.some((linha) => linha.id === rascunho.rolagem.id && linha.consequenciasAplicadas)) {
    return { aplicado: false, erro: "Conclua a Rolagem Pendente" };
  }
  const efeitos = emGrupo ? r.efeitosAlvo : { [ids[0]]: r.efeitosAlvo };
  if ((r.rolagem?.contextoCuraGrupo && !r.rolagem.consequenciasAplicadas)
      || r.rolagem?.contextoCura?.tipo === "medicinaPendente") {
    return { aplicado: true, rascunho: { antes, sessao: r.sessao, rolagem: r.rolagem, ids, emGrupo,
      custo: r.custo, acao: r.acao, uso: r.evento?.usoId } };
  }
  const destinosComEfeito = destinos.filter((a) => efeitos?.[a.id]?.length);
  if (!destinosComEfeito.length) return { aplicado: false, erro: "Pedido sem Efeito" };
  const grupo = idNovo("grp");
  const base = rascunho?.antes ?? antes;
  const depois = motorAfty.aparar(r.sessao, derived);
  const idsDoLog = new Set((base.log ?? []).map((linha) => linha.id));
  const custo = {
    ref: `custo:${grupo}`,
    pe: r.custo?.pe ?? rascunho?.custo?.pe ?? null,
    acao: r.acao ?? rascunho?.acao ?? null,
    uso: r.evento?.usoId ?? rascunho?.uso ?? null,
  };
  const rotulo = String(r.evento?.nome ?? r.rolagem?.rotulo ?? rascunho?.rolagem.rotulo ?? "Uso em Aliado").slice(0, 120);
  const autor = { conta: retrato.eu.conta, combatente: origem };
  const pedidos = destinosComEfeito.map(({ id }) => pedidoDeAliado({
    id: idNovo("op"), autor, alvo: id, efeitosAlvo: efeitos[id], custo, rotulo, grupo,
  }));
  const origemDoPedido = {
    id: custo.ref, combatente: origem, rolagem: { tipo: "info", rotulo: "Uso em Aliado", total: 0 },
    custoAliado: { grupo, delta: diferencaEstrutural(base, depois, motorAfty),
      registros: (depois.log ?? []).filter((linha) => !idsDoLog.has(linha.id)) },
  };
  return { aplicado: true, pedidos, origemDoPedido };
}

/* ---------- responder o pedido de outra pessoa num personagem meu ---------- */

/** O pedido de `pedidosDoJogador().recebidos` como o Encontro o guarda (a intenção, pendente). */
const pedidoNoEncontro = (p) => ({
  ...p.dados, id: p.id, delta: p.dados.delta ?? [], pedido: { estado: ESTADO_PEDIDO.PENDENTE, em: p.dados.quando ?? Date.parse(p.criadoEm) },
});

/**
 * Aceita no aparelho de quem recebeu. `meu`: `{ resumo, ficha, sessao }` do personagem alvo. Mede a operação contra a sessão
 * de agora, pergunta ao banco e só então aplica. Devolve `{ ok, erro?, conflitos?, operacao? }`.
 */
export async function aceitarPedidoRecebido(cliente, { pedido, meu }) {
  const conta = cliente.ler().eu?.conta ?? null;
  const w = mundoDoMeuPersonagem({ ...meu, pedidos: [pedidoNoEncontro(pedido)], rodada: cliente.ler().estado?.rodada ?? 1 });
  const r = aceitarPedido(w.mundo, pedido.id, { conta, papel: "jogador", combatente: null }, w.ctx);
  if (!r.ok) return { ok: false, erro: r.erro ?? "Não Fecha", conflitos: r.conflitos ?? [] };
  try {
    if (pedidoComEfeito(pedido.dados)) {
      await cliente.registrar("rolagem", sinalDeAliado(w.combatente.id, pedido.id, "aceitar"));
      return { ok: true, pendente: true };
    }
    await cliente.responderPedido(pedido.id, true, paraASala(r.operacao));
  } catch (e) {
    return { ok: false, erro: e?.codigo ?? "Falha na Sala" };
  }
  aplicarNaLoja(meu.ficha.id, meu.sessao, r.mundo.sessoes[w.combatente.id]);
  return { ok: true, operacao: r.operacao };
}

export async function recusarPedidoRecebido(cliente, { pedido }) {
  try {
    await cliente.responderPedido(pedido.id, false);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: e?.codigo ?? "Falha na Sala" };
  }
}

/* ---------- Desfazer ---------- */

/**
 * Desfaz no aparelho de quem sofreu a mudança uma entrada do Histórico da própria Ficha: a regra relativa nos números e o
 * motivo de cada caminho que não fecha são os do Encontro (`operacoes.js`). A operação `desfazer` vai para o Registro.
 */
export async function desfazerNoMeuPersonagem(cliente, { meu, operacaoId }) {
  const original = historicoDe(meu.sessao).find((op) => op.id === operacaoId);
  if (original?.entrada?.pedidoAliado) {
    try {
      await cliente.registrar("rolagem", sinalDeAliado(meu.resumo.combatente, operacaoId, "desfazer"));
      return { ok: true, pendente: true };
    } catch (e) {
      return { ok: false, erro: e?.codigo ?? "Falha na Sala" };
    }
  }
  const conta = cliente.ler().eu?.conta ?? null;
  const w = mundoDoMeuPersonagem({ ...meu, rodada: cliente.ler().estado?.rodada ?? 1 });
  const r = desfazerOperacao(w.mundo, { alvo: w.combatente.id, operacaoId }, { conta, papel: "jogador", combatente: null }, w.ctx);
  if (!r.ok) return { ok: false, erro: r.erro ?? "Não Fecha", conflitos: r.conflitos ?? [] };
  aplicarNaLoja(meu.ficha.id, meu.sessao, r.mundo.sessoes[w.combatente.id]);
  try {
    await cliente.registrar("operacao", paraASala(r.operacao));
  } catch (e) {
    return { ok: true, operacao: r.operacao, aviso: e?.codigo ?? "Falha na Sala" };
  }
  return { ok: true, operacao: r.operacao };
}

/* ---------- os avisos ao Mestre ---------- */

/** O d20 mais o modificador de iniciativa da Ficha. */
export function rolarIniciativaDe(ficha) {
  let mod = 0;
  try { mod = Math.trunc(Number(deriveAfty(ficha)?.iniciativa) || 0); } catch { mod = 0; }
  const r = rolarFormula(`d20${mod >= 0 ? "+" : "-"}${Math.abs(mod)}`, { rotulo: "Iniciativa" });
  return { total: r.rolagem.total, natural: r.rolagem.natural, mod };
}

/** A iniciativa de um personagem meu: rolada (d20 mais o modificador da Ficha) ou o valor escrito pela pessoa. */
export async function enviarIniciativa(cliente, { combatente, ficha, total = null }) {
  let sinal;
  if (total == null) {
    const r = rolarIniciativaDe(ficha);
    sinal = sinalDeIniciativa({ combatente, total: r.total, mod: r.mod, natural: r.natural });
  } else {
    sinal = sinalDeIniciativa({ combatente, total });
  }
  await cliente.registrar("rolagem", sinal);
  return sinal;
}

export async function enviarFimDeTurno(cliente, { combatente, rodada }) {
  const sinal = sinalDeFimDeTurno({ combatente, rodada });
  await cliente.registrar("rolagem", sinal);
  return sinal;
}

export async function enviarChat(cliente, texto) {
  const limpo = String(texto ?? "").trim().slice(0, 1000);
  if (!limpo) return null;
  const dados = { id: idNovo("ch"), texto: limpo };
  await cliente.registrar("chat", dados);
  return dados;
}

/** Dados à mão, de fórmula. Todos leem a linha, e com `escondida` só quem rolou e o Mestre. */
export async function rolarNaSala(cliente, texto, { escondida = false } = {}) {
  const r = rolarFormula(texto, escondida ? { rotulo: "Rolagem Escondida" } : {});
  if (!r.ok) return r;
  // O rótulo leva a fórmula, para o Registro separar os dados à mão das rolagens da Ficha.
  const rolagem = escondida ? r.rolagem : { ...r.rolagem, rotulo: `Dados (${r.rolagem.formula})` };
  await cliente.registrar("rolagem", { id: idNovo("rol"), rolagem }, { escondida });
  return { ...r, rolagem };
}

/** A rolagem de fórmula cujo resultado só quem rolou e o Mestre leem. */
export const rolarEscondido = (cliente, texto) => rolarNaSala(cliente, texto, { escondida: true });


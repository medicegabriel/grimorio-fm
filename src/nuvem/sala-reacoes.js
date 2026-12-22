/* AS REAÇÕES PELA SALA (VTT, Onda 7, T-56 com T-42, contrato C-15, 2026-12-21).

   O pedido de reação (o Ataque de Oportunidade de `encontros/vtt/automacao/reacoes.js`) sai do aparelho do Mestre que moveu e
   chega a quem controla o inimigo. Decisão do autor (2026-12-21): o pedido automático vai DIRETO ao controlador, e a reação só
   é gasta no aceite.

   O TRANSPORTE, nas duas mãos:
   - ida: `emitir` (Broadcast com época, seção 4.9) com o evento `reacao` e o `pedidoParaSala` no corpo. À conta do jogador
     pelo tópico pessoal (`publico: "conta"`), e aos Mestres pelo tópico dos Mestres, uma vez só. O automático sai ao nascer
     (já pendente), o Sugerir só depois do Enviar do Mestre (a prévia nunca sai do aparelho). O Broadcast é efêmero: quem
     estava sem rede não recebe, e o pedido segue pendente na fila do Mestre, que responde por ele.
   - volta: uma linha de rolagem `info` (o mesmo caminho dos sinais de `sala-telas.js`), com `combatente` = o inimigo que
     reage e `reacao` = `respostaParaSala`. O banco confere que a conta controla o inimigo (`controla(..., 'moverEAgir')`) e
     o id é determinístico pelo pedido, então a resposta repetida volta `repetido` e não duplica.

   GASTAR UMA VEZ: quem aceita gasta a reação na sessão que controla (o aparelho do controlador, com `consumir` de
   `responderPedidoDeReacao`). O aparelho do Mestre, ao ler a resposta, só troca o estado do pedido na fila: `consumir` é
   sempre falso deste lado.

   Puro, sem rede: `emitir` e `gravarOperacao` chegam por parâmetro. A tela do controlador no mapa da Sala é de T-32. */
import {
  ESTADOS_DE_REACAO as E, filaComPedidoTrocado, pedidoDaSala, pedidoParaSala, podeResponderReacao, respostaDaSala,
  respostaParaSala, responderPedidoDeReacao, ROTULO_ATAQUE_DE_OPORTUNIDADE,
} from "../systems/afty/encontros/vtt/automacao/reacoes";

export const EVENTO_DE_REACAO = "reacao";

const ehObjeto = (v) => v != null && typeof v === "object" && !Array.isArray(v);
const idSeguro = (s) => String(s ?? "").replace(/[^A-Za-z0-9_.:-]/g, "_");

/* FNV-1a de 32 bits em base 36: o id da resposta cabe nos 120 caracteres do `operacao_id` qualquer que seja o pedido. */
function resumoDoId(texto) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** O id da linha de resposta: o mesmo para o mesmo pedido, em qualquer aparelho. */
export const idDaResposta = (pedidoId) => `reacao_r:${resumoDoId(String(pedidoId))}:${idSeguro(pedidoId).slice(-60)}`;

/**
 * Os envios de um pedido: `[{ publico, conta, evento, payload }]`, os argumentos do `emitir` sem a Sala. Só o pedido pendente
 * sai (o Automático ao nascer, o Sugerir depois do Enviar). `ehMestre(conta)` diz quem recebe pelo tópico dos Mestres.
 */
export function enviosDoPedido(pedido, { ehMestre = () => false } = {}) {
  if (!ehObjeto(pedido) || pedido.estado !== E.PENDENTE) return [];
  const payload = pedidoParaSala(pedido);
  if (!payload) return [];
  const envios = [];
  let aosMestres = false;
  for (const conta of payload.destinatarios) {
    if (ehMestre(conta)) {
      if (!aosMestres) envios.push({ publico: "mestres", conta: null, evento: EVENTO_DE_REACAO, payload });
      aosMestres = true;
    } else {
      envios.push({ publico: "conta", conta, evento: EVENTO_DE_REACAO, payload });
    }
  }
  return envios;
}

/** Manda os envios pelo `emitir(publico, conta, evento, payload)`. Falha de um não para o outro. Devolve quantos saíram. */
export async function enviarPedidoPelaSala(pedido, { emitir, ehMestre } = {}) {
  let saiu = 0;
  for (const e of enviosDoPedido(pedido, { ehMestre })) {
    try {
      await emitir(e.publico, e.conta, e.evento, e.payload);
      saiu += 1;
    } catch {
      // Sem rede o pedido segue pendente na fila do Mestre, que pode responder por ele.
    }
  }
  return saiu;
}

/**
 * O pedido que chegou ao aparelho do controlador. `mensagem` é o corpo do Broadcast como o `emitir` o grava:
 * `{ autor, papel, dados }`, com autor e papel reescritos pelo banco. Só vale o que um Mestre mandou, normalizado, e só se
 * esta conta é destinatária.
 */
export function pedidoRecebido(mensagem, { conta } = {}) {
  if (!ehObjeto(mensagem) || mensagem.papel !== "mestre") return null;
  const p = pedidoDaSala(mensagem.dados);
  return p && conta && p.destinatarios.includes(conta) ? p : null;
}

/**
 * O aceite (ou a dispensa) no aparelho do controlador. Devolve `{ ok, pedido, consumir, sinal }`: `consumir` é verdadeiro só
 * no aceite e é ESTE aparelho que gasta a reação; `sinal` é o corpo do `gravar_operacao` (espécie `rolagem`).
 */
export function responderNoControlador(pedido, { aceitar, conta } = {}) {
  const r = responderPedidoDeReacao(pedido, { aceitar, autor: { conta } });
  if (!r.ok) return r;
  const reacao = respostaParaSala({ id: pedido.id, aceitar: !!aceitar, conta });
  return {
    ...r,
    sinal: {
      id: idDaResposta(pedido.id), combatente: pedido.atacanteId, reacao,
      rolagem: { tipo: "info", rotulo: ROTULO_ATAQUE_DE_OPORTUNIDADE, total: 0 },
    },
  };
}

/**
 * O aparelho do Mestre lê as respostas do retrato (`operacoes` da Sala) e troca o estado dos pedidos pendentes da fila. A
 * primeira resposta válida de cada pedido vale (por `seq`): de uma conta destinatária, sobre o inimigo do pedido e com o id
 * esperado. Nunca gasta a reação aqui. Devolve `{ fila, respondidos: [{ id, aceitar, conta }] }`. Puro.
 */
export function aplicarRespostasDaSala(fila, operacoes) {
  const linhas = (Array.isArray(operacoes) ? operacoes : Object.values(operacoes ?? {}))
    .filter((o) => ehObjeto(o) && o.especie === "rolagem" && !o.escondida && ehObjeto(o.dados?.reacao))
    .sort((a, b) => Number(a.seq) - Number(b.seq));
  let nova = Array.isArray(fila) ? fila : [];
  const respondidos = [];
  for (const o of linhas) {
    const resp = respostaDaSala(o.dados.reacao);
    if (!resp) continue;
    const pedido = nova.find((p) => ehObjeto(p) && p.id === resp.id);
    if (!pedido || pedido.estado !== E.PENDENTE) continue;
    if (o.dados.id !== idDaResposta(pedido.id) || o.dados.combatente !== pedido.atacanteId) continue;
    if (!o.autor || !podeResponderReacao(pedido, { conta: o.autor })) continue;
    const trocado = { ...pedido, estado: resp.aceitar ? E.ACEITO : E.DISPENSADO };
    nova = filaComPedidoTrocado(nova, trocado);
    respondidos.push({ id: pedido.id, aceitar: resp.aceitar, conta: o.autor, consumir: false });
  }
  return { fila: nova, respondidos };
}

export function controladorAtual(retrato, atacanteId) {
  const resumo = retrato?.resumos?.[atacanteId];
  const membro = retrato?.membros?.[resumo?.dono];
  return resumo?.tipo === "personagem" && membro?.papel === "jogador" && !membro.removido_em ? resumo.dono : null;
}

// O controlador precisa conhecer só quem reage. A saída e a identidade do alvo ficam no mapa do Mestre.
export function enviarAoControlador(cliente, pedido) {
  const dono = controladorAtual(cliente.ler(), pedido.atacanteId);
  if (!dono || !pedido.destinatarios.includes(dono)) return Promise.resolve(0);
  return enviarPedidoPelaSala({ ...pedido, alvoId: "alvo", saida: null, destinatarios: [dono] }, { emitir: cliente.emitirReacao });
}

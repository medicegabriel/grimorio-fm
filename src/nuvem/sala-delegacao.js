/* A DELEGAÇÃO DE UM COMBATENTE NA SALA (VTT, tarefa T-34, E-26, 2026-12-21). Plano v1.2, seções 2.7, 2.8 e 4.5, contratos C-11
   e C-15.

   Quem decide é o BANCO (`delegar`, `encerrar_delegacao` e `intervir`, em supabase/salas.sql): quem pode conceder, a quem, a
   recusa dos pedidos pendentes, a época da conta e a vista, tudo numa transação. Este módulo é o lado do aparelho:

   - a LOJA (`criarLojaDaDelegacao`) lê `sala_delegacoes` (a RLS entrega ao dono, ao delegado e aos Mestres), manda os três
     comandos e diz à tela quem controla o quê. O menu do token recebe `ler().menu` por `contexto.delegacao`, e os itens moram em
     encontros/vtt/menu/item-delegacao.js.
   - a RECUSA (`comControle`): o banco recusa a escrita do ex-delegado com Sem Permissão, ou Combatente Ausente quando ele já nem
     enxerga a criatura Oculta. A loja relê a delegação que valia quando a escrita entrou na fila e, se ela acabou ou está em
     Intervenção, o erro vira Controle Retomado, que ninguém reenvia.

   QUANDO RELER. `sala_delegacoes` não está no canal do cliente, mas toda concessão, retomada, revogação, devolução, expiração e
   Intervenção sobe a `versao` de `sala_estado` na mesma transação. Versão nova, papel novo ou a volta da conexão relê.

   NADA FICA NO APARELHO: a delegação é linha do banco, então a recarga e a troca de aparelho leem de novo.

   O MESMO `opId` EM TODO REENVIO. Sem rede não dá para saber se o comando gravou. Com o mesmo id o banco devolve o que gravou, e
   com um id novo a concessão repetida voltaria Já Delegado.

   Puro, sem React. O transporte chega por parâmetro (`transporteDaDelegacao` é o de verdade). */
import {
  ATE, controlaPorDelegacao, delegacaoAtiva, ESCOPO, MOTIVO, normalizarDelegacao, PADRAO_DELEGACAO,
} from "../systems/afty/encontros/vtt/contrato-delegacao";
import { RECUSAS } from "../systems/afty/encontros/vtt/contrato-sala";
import { ErroDaSala } from "./sala-rede";
import { nomesDosCombatentes, nomesDosMembros } from "./sala-telas";

export const ROTULO_DO_ESCOPO = Object.freeze({ [ESCOPO.MOVER]: "Mover", [ESCOPO.MOVER_E_AGIR]: "Mover e Agir" });
export const ROTULO_DO_PRAZO = Object.freeze({
  [ATE.FIM_DO_TURNO]: "Fim do Turno", [ATE.FIM_DA_RODADA]: "Fim da Rodada", [ATE.FIM_DO_ENCONTRO]: "Fim do Encontro", [ATE.REVOGAR]: "Até Revogar",
});
export const MARCA_DELEGADO = "Delegado";
export const SEM_CONEXAO = "Sem Conexão com a Sala";

const COLUNAS = "id,combatente,de,para,escopo,ate,desde_rodada,intervencao,criada_em,encerrada_em,motivo";
const ESPERAS_DE_REDE = [1000, 2000, 4000, 8000, 15000];
/* O que o banco diz a quem perdeu o controle: a conferência recusa, a criatura Oculta já não existe para ele, ou o pedido feito ao
   combatente não é mais dele para responder. */
const RECUSAS_DE_CONTROLE = new Set([RECUSAS.SEM_PERMISSAO, "Combatente Ausente", "Pedido Ausente"]);

const espera = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const instante = (v) => {
  const ms = typeof v === "number" ? v : Date.parse(v ?? "");
  return Number.isFinite(ms) ? Math.max(0, Math.trunc(ms)) : null;
};

/* ============================================================ */
/* AS PEÇAS PURAS                                                */
/* ============================================================ */

/** Uma linha de `sala_delegacoes` na forma de C-11, com a hora da concessão (que o Registro mostra). */
export function delegacaoDaLinha(l) {
  const d = normalizarDelegacao({
    id: l?.id, combatente: l?.combatente, de: l?.de, para: l?.para, escopo: l?.escopo, ate: l?.ate,
    desde: { rodada: Number(l?.desde_rodada) || 0, vez: l?.desde_vez ?? null },
    encerradaEm: instante(l?.encerrada_em), motivo: l?.motivo ?? null, intervencao: l?.intervencao === true,
  });
  return d && { ...d, criadaEm: instante(l.criada_em) };
}

/** A delegação ativa de um combatente, ou null. */
export const ativaDe = (delegacoes, combatente) => delegacoes.find((d) => d.combatente === combatente && delegacaoAtiva(d)) ?? null;

/**
 * O motivo com que esta conta encerra a delegação de um combatente, ou null se ela não pode: Mestre revoga (mesmo no que é
 * dele), o dono retoma e o delegado devolve. É a mesma ordem de `encerrar_delegacao`.
 */
export function motivoDeEncerrar(delegacao, { conta, papel, dono }) {
  if (!delegacao || !conta) return null;
  if (papel === "mestre") return MOTIVO.REVOGADA;
  if (papel !== "jogador") return null;
  if (dono === conta) return MOTIVO.RETOMADA;
  return delegacao.para === conta ? MOTIVO.DEVOLVIDA : null;
}

/** Quem pode receber: jogador ativo na Sala, que não seja o dono, por nome. */
export function candidatosDaDelegacao(retrato, combatente) {
  const dono = retrato?.resumos?.[combatente]?.dono ?? null;
  return Object.values(retrato?.membros ?? {})
    .filter((m) => m?.conta && !m.removido_em && m.papel === "jogador" && m.conta !== dono)
    .map((m) => ({ conta: m.conta, nome: m.nome || "Participante" }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || (a.conta < b.conta ? -1 : 1));
}

/** A marca de cada token delegado: `{ [combatente]: { rotulo, nome, intervencao } }`. */
export function marcasDaDelegacao(delegacoes, nomes = {}) {
  const out = {};
  for (const d of delegacoes) {
    if (delegacaoAtiva(d)) out[d.combatente] = { rotulo: MARCA_DELEGADO, nome: nomes[d.para] ?? "Participante", intervencao: d.intervencao };
  }
  return out;
}

const FRASE_DO_FIM = {
  [MOTIVO.RETOMADA]: (quem, para) => `Controle de ${quem} retomado de ${para}.`,
  [MOTIVO.REVOGADA]: (quem, para) => `Delegação de ${quem} a ${para} revogada.`,
  [MOTIVO.DEVOLVIDA]: (quem, para) => `${para} devolveu o controle de ${quem}.`,
  [MOTIVO.EXPIRADA]: (quem, para) => `Delegação de ${quem} a ${para} expirou.`,
};

/** As linhas do Registro, da mais antiga à mais nova: uma da concessão e uma do fim de cada delegação. */
export function registroDaDelegacao(delegacoes, { membros = {}, combatentes = {} } = {}) {
  const linhas = [];
  for (const d of delegacoes) {
    const quem = combatentes[d.combatente] ?? "Combatente";
    const para = membros[d.para] ?? "Participante";
    linhas.push({
      id: `${d.id}:concedida`, em: d.criadaEm ?? 0, tipo: "concedida", combatente: d.combatente,
      texto: `${membros[d.de] ?? "Participante"} delegou ${quem} a ${para}: ${ROTULO_DO_ESCOPO[d.escopo]}, ${ROTULO_DO_PRAZO[d.ate]}.`,
    });
    if (delegacaoAtiva(d)) continue;
    const motivo = d.motivo ?? MOTIVO.REVOGADA;
    linhas.push({ id: `${d.id}:${motivo}`, em: d.encerradaEm, tipo: motivo, combatente: d.combatente, texto: FRASE_DO_FIM[motivo](quem, para) });
  }
  // Na mesma hora, a concessão vem antes do fim dela (a ordenação é estável).
  return linhas.sort((a, b) => a.em - b.em);
}

/* ============================================================ */
/* O TRANSPORTE                                                  */
/* ============================================================ */

/** O de verdade. `cliente` é o da nuvem (`rede.cliente`) e `rpc` o de `transporteSupabase()` (sala-lance.js). */
export function transporteDaDelegacao({ cliente, rpc }) {
  return {
    rpc,
    async ler(salaId) {
      const sb = await cliente();
      if (!sb) throw new ErroDaSala("Nuvem Desligada");
      const linhas = [];
      const passo = 1000;
      for (let de = 0; ; de += passo) {
        let r;
        try {
          r = await sb.from("sala_delegacoes").select(COLUNAS).eq("sala_id", salaId).order("criada_em").order("id").range(de, de + passo - 1);
        } catch (e) {
          throw new ErroDaSala("Sem Conexão", { rede: true, original: e });
        }
        if (r.error) throw new ErroDaSala(String(r.error.message ?? "Falha na Sala"), { rede: true, original: r.error });
        linhas.push(...r.data);
        if (r.data.length < passo) return linhas;
      }
    },
  };
}

function opNovo(prefixo) {
  const b = new Uint8Array(8);
  crypto.getRandomValues(b);
  return `${prefixo}:${Date.now().toString(36)}:${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/* ============================================================ */
/* A LOJA                                                        */
/* ============================================================ */

/**
 * A delegação da Sala aberta em `cliente` (sala-cliente.js). `ler()` devolve o mesmo objeto até algo mudar:
 *
 *   carregado    a primeira leitura chegou
 *   delegacoes   as linhas que esta conta lê, ativas e encerradas (C-11 mais `criadaEm`)
 *   marcas       a marca Delegado por combatente
 *   registro     as linhas do Registro
 *   aviso        o que não deu certo no último comando, ou null
 *   menu         o `contexto.delegacao` do menu do token
 */
export function criarLojaDaDelegacao({ cliente, transporte, esperar = espera, novoOp = opNovo }) {
  const { salaId } = cliente;
  const ouvintes = new Set();
  const emCurso = new Map(); // combatente -> o comando que está indo
  let delegacoes = [];
  let carregado = false;
  let aviso = null;
  let desligada = false;
  let pedida = 0;
  let aplicada = 0;
  let entrada = null; // o que do retrato da Sala muda a tela daqui
  let vista = null;

  const contaDe = (r) => r?.eu?.conta ?? null;
  const papelDe = (r) => (r?.eu?.removido ? null : r?.eu?.papel ?? null);

  function montar() {
    const r = cliente.ler();
    const conta = contaDe(r);
    const papel = papelDe(r);
    const membros = nomesDosMembros(r);
    const donoDe = (id) => r.resumos?.[id]?.dono ?? null;
    const lista = delegacoes;
    const ocupados = new Set(emCurso.keys());
    vista = Object.freeze({
      carregado, delegacoes: lista, aviso,
      marcas: marcasDaDelegacao(lista, membros),
      registro: registroDaDelegacao(lista, { membros, combatentes: nomesDosCombatentes(r) }),
      menu: Object.freeze({
        conta, papel, carregado,
        ativa: (id) => ativaDe(lista, id),
        souDono: (id) => papel === "jogador" && !!conta && donoDe(id) === conta,
        escopoMeu: (id) => {
          const d = ativaDe(lista, id);
          return papel === "jogador" && controlaPorDelegacao(d, conta, ESCOPO.MOVER) ? d.escopo : null;
        },
        motivoDeEncerrar: (id) => motivoDeEncerrar(ativaDe(lista, id), { conta, papel, dono: donoDe(id) }),
        candidatos: (id) => candidatosDaDelegacao(r, id),
        ocupado: (id) => ocupados.has(id),
        delegar, encerrar, intervir,
      }),
    });
  }
  function mudar() {
    if (desligada) return;
    montar();
    for (const f of [...ouvintes]) f();
  }

  /* A leitura mais nova manda: a resposta atrasada de uma leitura velha é descartada. */
  async function reler() {
    const vez = ++pedida;
    const linhas = await transporte.ler(salaId);
    if (desligada || vez <= aplicada) return delegacoes;
    aplicada = vez;
    delegacoes = linhas.map(delegacaoDaLinha).filter(Boolean);
    carregado = true;
    mudar();
    return delegacoes;
  }
  let tentando = false;
  let denovo = false;
  /* A releitura pedida pela Sala insiste sem rede. Um pedido no meio vira mais uma volta, nunca duas ao mesmo tempo. */
  async function relerInsistindo() {
    if (tentando) { denovo = true; return; }
    tentando = true;
    try {
      for (let k = 0; !desligada; ) {
        denovo = false;
        try {
          await reler();
          k = 0;
          if (!denovo) return;
        } catch (e) {
          if (!e?.rede || k >= ESPERAS_DE_REDE.length) { console.warn("[sala] delegação", e?.codigo ?? e); return; }
          await esperar(ESPERAS_DE_REDE[k++]);
        }
      }
    } finally {
      tentando = false;
    }
  }

  function aoMudarSala() {
    if (desligada) return;
    const r = cliente.ler();
    const antes = entrada;
    entrada = {
      versao: Number(r.estado?.versao) || 0, fase: r.fase, conta: contaDe(r), papel: papelDe(r), membros: r.membros, resumos: r.resumos,
    };
    const perdeu = !entrada.conta || !entrada.papel || r.fase === "removido" || r.fase === "fechada";
    if (perdeu) {
      // Quem saiu da Sala não fica com quem controla o quê na tela. A leitura no ar não vale mais.
      aplicada = pedida;
      if (delegacoes.length || !antes) { delegacoes = []; mudar(); }
      return;
    }
    const voltou = r.fase === "pronta" && antes?.fase !== "pronta";
    if (!antes || voltou || antes.versao !== entrada.versao || antes.papel !== entrada.papel || antes.conta !== entrada.conta) relerInsistindo();
    if (!antes || antes.membros !== entrada.membros || antes.resumos !== entrada.resumos || antes.papel !== entrada.papel) mudar();
  }

  /* ---------- os comandos ---------- */

  /* Um por combatente de cada vez. Devolve `{ ok, erro? }` e nunca rejeita: o menu já fechou, e a falha vira o aviso. */
  async function comandar(combatente, nome, args) {
    if (desligada) return { ok: false, erro: SEM_CONEXAO };
    if (emCurso.has(combatente)) return { ok: false, erro: "Pedido em Andamento" };
    const corpo = { p_sala: salaId, p_op: novoOp(nome), p_combatente: combatente, ...args };
    emCurso.set(combatente, nome);
    aviso = null;
    mudar();
    let saida;
    for (let k = 0; ; k++) {
      try {
        saida = { ok: true, resultado: await transporte.rpc(nome, corpo) };
        break;
      } catch (e) {
        if (e?.rede && k < ESPERAS_DE_REDE.length && !desligada) { await esperar(ESPERAS_DE_REDE[k]); continue; }
        saida = { ok: false, erro: e?.rede ? SEM_CONEXAO : e?.codigo ?? "Falha na Sala" };
        break;
      }
    }
    // O banco é quem diz como ficou, também na recusa (outra pessoa pode ter mudado antes).
    await reler().catch(() => {});
    emCurso.delete(combatente);
    aviso = saida.ok ? null : saida.erro;
    mudar();
    return saida;
  }

  const delegar = (combatente, { para, escopo = PADRAO_DELEGACAO.escopo, ate = PADRAO_DELEGACAO.ate } = {}) =>
    comandar(combatente, "delegar", { p_para: para, p_escopo: escopo, p_ate: ate });

  /** Retoma, revoga ou devolve, conforme quem chama. Sem delegação ativa no banco também é sucesso: não há o que encerrar. */
  function encerrar(combatente) {
    const r = cliente.ler();
    const motivo = motivoDeEncerrar(ativaDe(delegacoes, combatente), {
      conta: contaDe(r), papel: papelDe(r), dono: r.resumos?.[combatente]?.dono ?? null,
    });
    if (!motivo) return Promise.resolve({ ok: false, erro: RECUSAS.SEM_PERMISSAO });
    return comandar(combatente, "encerrar_delegacao", { p_motivo: motivo });
  }

  const intervir = (combatente, ligado = true) => comandar(combatente, "intervir", { p_ligado: ligado });

  /* ---------- a escrita de quem controla por delegação ---------- */

  /* A delegação que sustenta a escrita AGORA. Sem a primeira leitura ainda não se sabe qual é: vale a última da conta. */
  function sustento(combatentes) {
    const conta = contaDe(cliente.ler());
    return [...new Set(combatentes)].filter(Boolean).map((combatente) => {
      const d = delegacoes.find((x) => x.combatente === combatente && x.para === conta && delegacaoAtiva(x));
      return d ? { id: d.id } : carregado ? null : { combatente, conta };
    }).filter(Boolean);
  }
  async function perdeu(marcas) {
    if (!marcas.length) return false;
    let lista;
    try { lista = await reler(); } catch { return false; }
    return marcas.some((m) => {
      const d = m.id ? lista.find((x) => x.id === m.id)
        : lista.filter((x) => x.combatente === m.combatente && x.para === m.conta).sort((a, b) => (b.criadaEm ?? 0) - (a.criadaEm ?? 0))[0];
      return !!d && (!delegacaoAtiva(d) || d.intervencao);
    });
  }

  /**
   * Roda uma escrita feita em nome de `combatentes` (um id ou uma lista). Se o banco recusar porque a delegação acabou ou está
   * em Intervenção, o erro é Controle Retomado. O resto passa como veio. Chame ao ENTRAR na fila, não na hora de enviar: é aí que
   * se guarda a delegação que valia.
   */
  function comControle(combatentes, fn) {
    const marcas = sustento(Array.isArray(combatentes) ? combatentes : [combatentes]);
    const retomado = (original = null) => new ErroDaSala(RECUSAS.CONTROLE_RETOMADO, { original });
    return (async () => {
      let r;
      try {
        r = await fn();
      } catch (e) {
        if (RECUSAS_DE_CONTROLE.has(e?.codigo) && await perdeu(marcas)) throw retomado(e);
        throw e;
      }
      // A ficha que sumiu do retrato faz a escrita com versão achar que não há o que gravar: sem isto a edição cairia calada.
      if (r?.mudou === false && await perdeu(marcas)) throw retomado();
      return r;
    })();
  }

  /* A quem o pedido foi feito: é quem controla o alvo que responde. */
  const alvoDoPedido = (id) => Object.values(cliente.ler().operacoes ?? {})
    .find((o) => o.especie === "pedido" && o.operacao_id === id)?.dados?.alvo ?? null;

  /* Com a mesma assinatura do cliente da Sala. */
  const escritas = Object.freeze({
    gravarParte: (combatente, parte, transformar) => comControle(combatente, () => cliente.gravarParte(combatente, parte, transformar)),
    // Os mesmos combatentes que o banco confere (`sala_interno.envolvidos`), mais o da rolagem.
    registrar: (especie, dados, opcoes) => comControle(
      [dados?.autor?.combatente, dados?.entrada?.aplicadorId, dados?.combatente, dados?.alvo], () => cliente.registrar(especie, dados, opcoes),
    ),
    responderPedido: (pedido, aceitar, operacao = null) => comControle(
      operacao?.alvo ?? alvoDoPedido(pedido), () => cliente.responderPedido(pedido, aceitar, operacao),
    ),
    publicarResumo: (combatente, resumo) => comControle(combatente, () => cliente.publicarResumo(combatente, resumo)),
  });

  montar();
  const sairDoCliente = cliente.ouvir(aoMudarSala);
  aoMudarSala();

  return {
    ouvir(f) { ouvintes.add(f); return () => { ouvintes.delete(f); }; },
    ler: () => vista,
    reler, delegar, encerrar, intervir, comControle, escritas,
    limparAviso() { if (aviso) { aviso = null; mudar(); } },
    desligar() { desligada = true; sairDoCliente(); ouvintes.clear(); },
  };
}

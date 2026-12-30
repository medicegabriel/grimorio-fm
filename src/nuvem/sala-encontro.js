/* O ENCONTRO DO MESTRE LIGADO À SALA (Encontro Unificado, etapa 7b, 2026-11-18).

   O Mestre que abre a Sala segue rodando o Encontro no aparelho dele (a lista de Encontros, o redutor, as telas da 6a), e
   esta ligação conversa com a Sala nos dois sentidos:

   SOBE   o cadastro dos combatentes (pôr, tirar, nome, lado, visão), o estado da luta (status, rodada, Aceitar Sozinho, a
          ordem completa e a vez), a ficha e a sessão de cada criatura e de cada personagem que o Mestre pôs, o resumo
          derivado de todo combatente que ele deriva, e cada operação e evento do Encontro no registro.
   DESCE  os personagens que os jogadores puseram (entram no Encontro ligados à Sala), as sessões deles, e os pedidos.

   ⚠ A SESSÃO DO JOGADOR NUNCA PASSA PELA LOJA DO MESTRE. Ela vem por uma FONTE (`useEncontro`, opção `fonte`) que lê e grava
   em `sala_fichas`, porque a loja gravaria em `fm_ficha_sessao_afty_v1:<id>` e a nuvem pessoal do Mestre levaria a sessão
   de outra pessoa.

   ⚠ O QUE SOBE NA SESSÃO DO JOGADOR É A VERSÃO QUE ELE PODE LER: o id de toda criatura Oculta vira apelido
   (`sessaoParaODono`, sala-oculto.js, decisão do autor "Apelido Opaco"), e a leitura traduz de volta.

   O co-Mestre (decisão do autor, 2026-11-18, "Mexe nas Fichas") lê tudo e mexe nas sessões: a mudança dele numa criatura
   chega aqui como versão nova da linha e entra no Encontro. Turno e iniciativa seguem neste aparelho. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
/* Os motores entram PRIMEIRO (ver o topo de encontros/modelo.js). */
import { motorDe, MOTORES } from "../systems/afty/encontros/motores/index";
import {
  MOTOR, TIPO, ehLigado, fichaDoCombatente, estadoDoCombatente, combatenteDe, idNovo, campoDoEstado, comEstado,
} from "../systems/afty/encontros/modelo";
import { ordenarPorIniciativa, ENCONTRO_STATUS } from "../systems/afty/encontros/afty-encontro";
import { aceitarPedido, aplicarNoEstado, AUTOR_SISTEMA, historicoDe, HISTORICO_MAX, medirPedidoEmAliado,
  prepararDesfazer, VERSAO_OPERACAO, esperaOMestre } from "../systems/afty/encontros/operacoes";
import { derivarMundo, gravarVttDoEncontro, lerVttDoEncontro, reaplicarSobre } from "../systems/afty/encontros/usar-encontro";
import { CHAVES_INVENTARIO, inventarioDoGrupo } from "../systems/afty/encontros/listas";
import { aplicarRemoto, ler as lerDaLoja } from "../systems/afty/ficha/sessao-loja";
import { deriveAfty } from "../systems/afty/afty-derive";
import { estavel, FASE, partesRecuperadas } from "./sala-cliente";
import { sessaoParaODono, sessaoDoMestre } from "./sala-oculto";
import { sinaisDoJogador, guardarSinais, rolagensNovas, rolagemParaASala, nomesDosMembros,
  pedidoComEfeito, sinaisDeAliados } from "./sala-telas";
import { registroParaGuardar, idDoFinalizado, marcarRecebida } from "./sala-fechamento";
import { cliente as clienteDaNuvem, lerTabela } from "./sala-rede";
import { eventosEntre, encontroDoDocumento, locaisDoEncontro, publicarEncontro, redeDaSala, transporteSupabase } from "./sala-lance";
import { vttLigado } from "../systems/afty/encontros/vtt/telas/preferencia";
import { MODELO_SALA } from "../systems/afty/encontros/vtt/contrato-sala";

export const CHAVE_DA_SALA = "sala";
const ATRASO_SESSAO = 300;

const ehDaSala = (c) => c?.tipo === TIPO.PERSONAGEM && c?.fichaRef?.chave === CHAVE_DA_SALA;
const ocultosDe = (encontro) => (encontro?.combatentes ?? [])
  .filter((c) => c.tipo !== TIPO.PERSONAGEM && c.visao === "oculta").map((c) => c.id);
const idsDe = (encontro) => (encontro?.combatentes ?? []).map((c) => c.id);
const segredoDe = (encontro) => encontro?.sala?.segredo ?? "";

/** O personagem de um jogador, como o Encontro do Mestre o guarda: ligado à Sala pelo id do combatente. */
export function combatenteDaSala(resumo, ficha = null) {
  let mod = 0;
  if (ficha) { try { mod = Math.trunc(Number(deriveAfty(ficha)?.iniciativa) || 0); } catch { mod = 0; } }
  return {
    id: resumo.combatente,
    motor: MOTOR.AFTY,
    tipo: TIPO.PERSONAGEM,
    nome: resumo.nome,
    fichaRef: { chave: CHAVE_DA_SALA, id: resumo.combatente },
    iniciativa: { rolagem: 0, mod, total: 0, manual: false },
    flags: { abatido: false, foraDaOrdem: false, lado: resumo.lado ?? "jogador" },
    visao: null,
    dono: { conta: resumo.dono, papel: "jogador" },
  };
}

/**
 * A sessão que sobe de um combatente do Mestre (criatura, ou personagem que o Mestre pôs). A edição local vai por cima da
 * versão do banco (relativa nos números), e o id de toda Oculta vira apelido (revisão final, 2026-11-18, "Corrigir Agora"): a
 * criatura Aberta é lida inteira por todo membro, e o Aplicado Por de uma Oculta contaria que ela existe. `base` fica na
 * VISTA DO MESTRE (ids de verdade), senão a troca dos apelidos pareceria edição.
 */
export function sessaoQueSobe({ remota, base, local, segredo = "", ids = [], ocultos = [], motor = null }) {
  const vista = remota ? sessaoDoMestre(remota, { segredo, ids }) : null;
  const novo = vista && base && estavel(vista) !== estavel(base) ? reaplicarSobre(vista, base, local, motor ?? undefined) : local;
  return sessaoParaODono(novo, { segredo, ocultos });
}

/**
 * A sessão do personagem de um jogador que sobe pelo Mestre: os passos da ação (um, ou os que desistiram antes e o Tentar de
 * Novo refaz) por cima da versão do banco na vista do Mestre, e a volta com os apelidos.
 */
export function sessaoDoJogadorQueSobe({ remota, passos, segredo = "", ids = [], ocultos = [] }) {
  const vista = remota ? sessaoDoMestre(remota, { segredo, ids }) : null;
  return sessaoParaODono(passos.reduce((s, p) => p(s), vista), { segredo, ocultos });
}

/** A operação como o banco a recebe (JSON puro). O autor é reescrito lá. */
const paraASala = (op) => {
  const copia = JSON.parse(JSON.stringify(op));
  if (copia.entrada?.macro) delete copia.entrada.macro;
  return copia;
};

const erroAliado = (codigo) => Object.assign(new Error(codigo), { codigo });
const reciboDe = (sessao, id) => Object.hasOwn(sessao?.salaUsos ?? {}, id);
const paganteDoGrupo = (sessao, grupo) => Object.hasOwn(sessao?.salaCustos ?? {}, grupo) ? sessao.salaCustos[grupo] : null;

export function custoNoRegistro(retrato, pedido) {
  const ref = pedido.entrada?.custo?.ref;
  if (!ref) return null;
  const linha = Object.values(retrato.operacoes ?? {}).find((o) => o.especie === "rolagem" && o.operacao_id === ref
    && o.autor === pedido.autor?.conta && o.dados?.combatente === pedido.entrada.aplicadorId
    && o.dados.custoAliado?.grupo === pedido.grupo);
  return linha?.dados.custoAliado ?? null;
}

/** O recibo sai na mesma versão que o efeito. Uma resposta perdida ou outro Mestre repetindo a gravação não duplica a ação. */
export function aplicarParcelaDaSala(sessao, op, c) {
  if (!sessao) throw erroAliado("Ficha Ausente");
  if (reciboDe(sessao, op.id)) return sessao;
  const recibos = { ...sessao.salaUsos, [op.id]: true };
  const custo = op.entrada?.custoAliado;
  if (custo && paganteDoGrupo(sessao, op.grupo)) return { ...sessao, salaUsos: recibos };
  const r = aplicarNoEstado(sessao, op, c);
  if (r.conflitos.length) throw erroAliado("Não Fecha");
  const out = { ...r.estado, salaUsos: recibos };
  if (op.entrada?.pedidoAliado && !historicoDe(out).some((x) => x.id === op.id)) {
    const { registros: _registros, ...linha } = op;
    out.historico = [linha, ...historicoDe(out)].slice(0, HISTORICO_MAX);
  }
  if (custo) out.salaCustos = { ...out.salaCustos, [op.grupo]: op.id };
  if (op.entrada?.estornoAliado && paganteDoGrupo(sessao, op.grupo) === op.desfaz) {
    out.salaCustos = { ...out.salaCustos };
    delete out.salaCustos[op.grupo];
  }
  return out;
}

const estadoDe = (mundo, id) => estadoDoCombatente(combatenteDe(mundo.encontro, id), mundo.sessoes);

/** Nenhuma das duas sessões sai daqui antes de o banco decidir qual resposta ao pedido venceu. */
export function prepararAceiteEmAliado(mundo, pedido, quem, ctx) {
  const origemId = pedido.entrada?.aplicadorId;
  const origem = combatenteDe(mundo.encontro, origemId);
  const alvo = combatenteDe(mundo.encontro, pedido.alvo);
  if (!origem || !alvo) return { erro: "Alvo Indisponível" };
  if (!pedidoComEfeito(pedido) || origem === alvo || origem.id !== pedido.autor?.combatente || alvo.motor !== MOTOR.AFTY
    || origem.tipo !== TIPO.PERSONAGEM || origem.motor !== MOTOR.AFTY || origem.dono?.conta !== pedido.autor?.conta
    || (origem.flags?.lado === "inimigo") !== (alvo.flags?.lado === "inimigo")) return { erro: "Alvo Incompatível" };
  const r = aceitarPedido(mundo, pedido.id, quem.papel === "sistema" ? { papel: "mestre" } : quem, ctx);
  if (!r.ok) return { erro: r.erro ?? "Não Fecha" };
  const sessao = estadoDe(mundo, origemId);
  const custo = ctx.custoPrivado;
  if (!custo) return { erro: "Custo Não Chegou" };
  if (!sessao || typeof pedido.grupo !== "string" || !pedido.grupo || !Array.isArray(custo.delta) || !Array.isArray(custo.registros)
    || custo.delta.some((d) => !Array.isArray(d?.caminho) || !d.caminho.length
      || d.caminho.some((p) => ["__proto__", "prototype", "constructor", "salaCustos", "salaUsos", "historico"].includes(p)))) {
    return { erro: "Custo Indisponível" };
  }
  const op = { ...r.operacao, pedido: { ...r.operacao.pedido, por: quem, ...(quem.papel === "sistema" ? { automatico: true } : {}) } };
  const lote = [op];
  if (!paganteDoGrupo(sessao, pedido.grupo) && (custo.delta.length || custo.registros.length)) {
    const pagamento = {
      id: `custo:${pedido.id}`, versao: VERSAO_OPERACAO, tipo: "sessao", autor: pedido.autor, alvo: origemId,
      quando: pedido.quando, grupo: pedido.grupo, entrada: { aplicadorId: origemId, custoAliado: true, pedidoAliado: pedido.id, rotulo: pedido.entrada.rotulo },
      delta: custo.delta, registros: custo.registros.map((linha) => op.registros?.find((r) => r.id === linha.id) ?? linha),
    };
    try { aplicarParcelaDaSala(sessao, pagamento, origem); } catch { return { erro: "Custo Indisponível" }; }
    lote.unshift(pagamento);
  }
  return { operacao: { ...op, loteAliado: lote } };
}

export function prepararDesfazerEmAliado(mundo, { alvo, operacaoId }, mestre, ctx) {
  const prep = prepararDesfazer(mundo, { alvo, operacaoId }, mestre, ctx);
  if (prep.erro) return prep;
  const { original } = prep;
  const origem = original.entrada?.aplicadorId;
  const grupo = original.grupo;
  if (!original.entrada?.pedidoAliado) return { erro: "Operação Indisponível" };
  const noGrupo = mundo.encontro.combatentes.flatMap((c) => historicoDe(estadoDe(mundo, c.id)).filter((op) =>
    op.grupo === grupo && op.entrada?.pedidoAliado && !op.entrada.custoAliado && !op.desfeita));
  if (!noGrupo.length || ctx.idsAceitos?.some((id) => !noGrupo.some((p) => p.id === id))) return { erro: "Operação Ausente" };
  const lote = [];
  for (const op of noGrupo) {
    const medida = op.id === original.id ? prep : prepararDesfazer(mundo, { alvo: op.alvo, operacaoId: op.id }, mestre, ctx);
    if (medida.erro) return medida;
    lote.push({ ...medida.operacao, id: `des:${op.id}`, grupo });
  }
  const sessao = estadoDe(mundo, origem);
  const custo = paganteDoGrupo(sessao, grupo);
  if (!sessao) return { erro: "Ficha Ausente" };
  if (custo) {
    const estorno = prepararDesfazer(mundo, { alvo: origem, operacaoId: custo }, mestre, ctx);
    if (estorno.erro) return estorno;
    lote.push({ ...estorno.operacao, id: `des:${custo}`, grupo, entrada: { ...estorno.operacao.entrada, estornoAliado: true } });
  }
  return { registro: { id: `des:${grupo}`, grupoDesfeito: grupo, rolagem: { tipo: "info", rotulo: "Desfazer", total: 0 }, loteAliado: lote } };
}

/** O Registro confirmado é a fonte para retomar a gravação das sessões. */
export function lotesAliadosDoRegistro(retrato) {
  return Object.values(retrato.operacoes ?? {}).filter((o) => o.papel === "mestre" && o.dados?.loteAliado?.length
    && ((o.especie === "operacao" && o.responde) || (o.especie === "rolagem" && o.escondida && o.dados.grupoDesfeito)))
    .sort((a, b) => a.seq - b.seq);
}

export async function confirmarAceiteEmAliado(cliente, operacao, gravarLote) {
  await cliente.responderPedido(operacao.id, true, paraASala(operacao));
  await gravarLote(operacao.loteAliado);
}

/** Os pedidos sem efeito em aliado que o Aceitar Sozinho aceita agora. O que espera o Mestre (`esperaOMestre`) fica na fila. */
export const pedidosQueEntramSozinhos = (pedidos, idsPendentes, jaAceitos = new Set()) => (pedidos ?? [])
  .filter((p) => !pedidoComEfeito(p) && !esperaOMestre(p) && idsPendentes.has(p.id) && !jaAceitos.has(p.id));

export function acaoAliadaPendente(retrato, pedidos, aceitarSozinho, lerSessao, respondidos = new Set()) {
  const sinais = sinaisDeAliados(retrato);
  const desfazer = sinais.find((s) => s.tipo === "desfazer" && historicoDe(lerSessao(s.combatente)).some((op) =>
    op.id === s.pedido && op.entrada?.pedidoAliado && !op.entrada.custoAliado && !op.desfeita));
  if (desfazer) return desfazer;
  for (const o of pedidos) {
    if (!pedidoComEfeito(o.dados) || respondidos.has(o.operacao_id)) continue;
    const consentimento = sinais.find((s) => s.tipo === "aceitar" && s.pedido === o.operacao_id && s.combatente === o.dados.alvo);
    if (consentimento || aceitarSozinho) return { tipo: "aceitar", pedido: o.operacao_id, conta: consentimento?.conta, automatico: !consentimento };
  }
  return null;
}

/**
 * A ligação. `cliente` é o da Sala (sala-cliente.js), `lista` a lista de Encontros do grupo, `encontroId` o Encontro que
 * a Sala carrega. Devolve `{ sala, fechar }`: `sala` vai para o `EncontroTela` (`fonte`, `autor`, `aoExecutar`, `aoEstado`).
 *
 * MODELO 2 (T-31): com `loja` (a lista da Sala, sala-lance.js) o Encontro é o do banco, e `lista` é a vista dela. Toda mudança
 * vira lance pela loja: o cadastro, o estado da luta e as sessões não sobem mais um a um. `lerSessaoLocal` só no aparelho
 * do Mestre que criou (a sessão dos personagens dele que o banco ainda não tem).
 */
export function useSalaDoEncontro({ cliente, lista, encontroId, loja = null, lerSessaoLocal = null }) {
  const retrato = useSyncExternalStore(cliente.ouvir, cliente.ler);
  const conta = retrato.eu?.conta ?? null;
  const encontro = useMemo(() => lista.encontros.find((e) => e.id === encontroId) ?? null, [lista.encontros, encontroId]);
  const m2 = !!loja;
  const segredo = m2 ? loja.segredo() : encontro?.sala?.segredo ?? "";
  const encontroRef = useRef(encontro);
  const estadoRef = useRef(null);
  const listaRef = useRef(lista);
  const { grupo } = lista;
  useLayoutEffect(() => { encontroRef.current = encontro; listaRef.current = lista; });

  const autor = useMemo(() => ({ conta, papel: "mestre", combatente: null }), [conta]);

  /* ---------- a fonte: as sessões e fichas dos personagens dos jogadores ---------- */

  /* AS ESCRITAS QUE DESISTEM (7c, a-fazer da 7b): depois de todas as tentativas a rede ou o conflito vence e a operação já está
     no Registro, mas a sessão não mudou. A tela mostra o aviso com Tentar de Novo, e some sozinho quando a escrita volta. */
  const [falhas, setFalhas] = useState([]);
  const registrarFalha = useCallback((onde, err) => {
    console.warn(`[sala] ${onde}`, err?.codigo ?? err);
    setFalhas((f) => (f.some((x) => x.onde === onde) ? f : [...f, { onde, codigo: err?.codigo ?? "Falha na Sala", rede: !!err?.rede }]));
  }, []);
  const resolvida = useCallback((onde) => setFalhas((f) => (f.some((x) => x.onde === onde) ? f.filter((x) => x.onde !== onde) : f)), []);
  const emCurso = useRef(new Set());

  const otimistas = useRef(new Map());
  /* A sessão de jogador cuja escrita desistiu: os passos guardados, que o Tentar de Novo aplica por cima da versão de agora. */
  const desistidas = useRef(new Map());
  const traducoes = useRef(new WeakMap());
  const ouvintesLocais = useRef(new Set());
  const avisarLocais = () => { for (const fn of [...ouvintesLocais.current]) fn(); };

  /* No modelo 2 a fonte é a de TODO personagem ligado do documento, pelo `fichaRef.id` (o do jogador e o do Mestre). */
  const ligadoPorRef = useCallback((ref) => (encontroRef.current?.combatentes ?? []).find((c) => ehLigado(c) && c.fichaRef.id === ref) ?? null, []);

  /* Modelo 2: o personagem do Mestre que está no inventário DESTE aparelho usa a ficha daqui, que o useEncontro relê quando
     outra aba grava, e a sincronização a sobe quando muda (autor, 2026-12-14). Quem não a tem no aparelho lê a do banco. */
  const [versaoInventario, setVersaoInventario] = useState(0);
  useEffect(() => {
    if (!m2 || typeof window === "undefined") return undefined;
    const chaves = new Set(CHAVES_INVENTARIO[lista.grupo] ?? []);
    const aoMudar = (ev) => { if (ev.key == null || chaves.has(ev.key)) setVersaoInventario((v) => v + 1); };
    window.addEventListener("storage", aoMudar);
    return () => window.removeEventListener("storage", aoMudar);
  }, [m2, lista.grupo]);
  const noAparelho = useMemo(() => (m2 ? inventarioDoGrupo(lista.grupo).porId : null), [m2, lista.grupo, versaoInventario]); // eslint-disable-line react-hooks/exhaustive-deps

  const fichasDaFonte = useMemo(() => {
    if (m2) return fichasDaSalaNoModelo2(encontro, retrato.fichas, noAparelho);
    const out = {};
    for (const [id, partes] of Object.entries(retrato.fichas ?? {})) {
      const res = retrato.resumos?.[id];
      if (res?.tipo === TIPO.PERSONAGEM && res.dono && partes.ficha?.dados) out[id] = partes.ficha.dados;
    }
    return out;
  }, [m2, encontro, retrato.fichas, retrato.resumos, noAparelho]);

  const tem = useCallback((id) => {
    if (m2) return !!ligadoPorRef(id);
    const res = cliente.ler().resumos?.[id];
    return res?.tipo === TIPO.PERSONAGEM && !!res.dono;
  }, [cliente, m2, ligadoPorRef]);

  const lerFonte = useCallback((id) => {
    if (otimistas.current.has(id)) return otimistas.current.get(id);
    const c = m2 ? ligadoPorRef(id) : null;
    const dados = m2 ? (c ? loja.linhaDaSessao(c.id)?.dados ?? null : null) : cliente.ler().fichas?.[id]?.sessao?.dados ?? null;
    if (!dados) return c && !ehDaSala(c) && lerSessaoLocal ? lerSessaoLocal(id) : null;
    const memo = traducoes.current.get(dados);
    const chaveIds = idsDe(encontroRef.current).join("|");
    if (memo && memo.chaveIds === chaveIds) return memo.valor;
    const valor = sessaoDoMestre(dados, { segredo, ids: idsDe(encontroRef.current) });
    traducoes.current.set(dados, { chaveIds, valor });
    return valor;
  }, [cliente, segredo, m2, loja, ligadoPorRef, lerSessaoLocal]);

  const gravarSessaoDoJogador = useCallback((id, passos) => cliente.gravarParte(id, "sessao", (remota) => sessaoDoJogadorQueSobe({
    remota, passos, segredo, ids: idsDe(encontroRef.current), ocultos: ocultosDe(encontroRef.current),
  })).then(() => resolvida("sessão do jogador"))
    .catch((e) => {
      // A ação já está no Registro: o passo fica guardado para o Tentar de Novo, e não se perde calado.
      desistidas.current.set(id, [...(desistidas.current.get(id) ?? []), ...passos]);
      registrarFalha("sessão do jogador", e);
    }), [cliente, segredo, registrarFalha, resolvida]);

  const fonte = useMemo(() => ({
    tem,
    ler: lerFonte,
    fichas: fichasDaFonte,
    ouvir: (fn) => {
      ouvintesLocais.current.add(fn);
      const sair = cliente.ouvir(fn);
      const sairDaLoja = m2 ? loja.ouvir(fn) : null;
      return () => { ouvintesLocais.current.delete(fn); sair(); sairDaLoja?.(); };
    },
    atualizar: (id, passo, s1) => {
      otimistas.current.set(id, s1);
      avisarLocais();
      if (m2) {
        // A sessão vai no lance da ação (a loja guarda o passo no item aberto).
        const c = ligadoPorRef(id);
        const feito = c ? loja.capturarPasso(c.id, passo) : Promise.resolve(false);
        feito.finally(() => { otimistas.current.delete(id); avisarLocais(); });
        return;
      }
      gravarSessaoDoJogador(id, [passo]).finally(() => { otimistas.current.delete(id); avisarLocais(); });
    },
  }), [tem, lerFonte, fichasDaFonte, cliente, gravarSessaoDoJogador, m2, loja, ligadoPorRef]);

  /* O que a sincronização lembra de uma rodada para a outra. */
  const pendentes = useRef(new Set());
  const removendo = useRef(new Set());
  const fichasPublicadas = useRef(new Map());
  const bases = useRef(new Map()); // combatente -> { dados, versao, local } da sessão que subiu (ou desceu)
  const timers = useRef(new Map());
  const aceitosSozinhos = useRef(new Set());
  const fechando = useRef(false);
  const iniciados = useRef(new Set());
  const filaAliada = useRef(null);
  const falhouAliado = useRef(false);
  const cicloAliado = useRef(null);
  const ultimoLoteAliado = useRef(0);
  const pedidosAliadosRespondidos = useRef(new Set());
  const acaoAliadaParaRetentar = useRef(null);

  const mundoDaSala = useCallback(() => {
    const r = cliente.ler();
    const e = encontroRef.current;
    const est = estadoRef.current;
    let mundo = { encontro: e, sessoes: est?.sessoes ?? {}, fichas: est?.fichas ?? {} };
    for (const c of e.combatentes) {
      const dados = r.fichas?.[c.id]?.sessao?.dados;
      if (dados) mundo = comEstado(mundo, c.id, sessaoDoMestre(dados, { segredo, ids: idsDe(e) }));
    }
    const d = derivarMundo(mundo);
    const derivar = (c, estado) => {
      const ficha = fichaDoCombatente(c, mundo.fichas);
      return ficha && motorDe(c)?.derivar(ficha, estado, d.epoca);
    };
    return { mundo, ctx: { derivados: d.mapa, derivar } };
  }, [cliente, segredo]);

  const gravarLoteAliado = useCallback(async (lote) => {
    for (const op of lote) {
      const e = encontroRef.current;
      const c = combatenteDe(e, op.alvo);
      const dados = cliente.ler().fichas?.[op.alvo]?.sessao?.dados;
      if (reciboDe(dados, op.id)) continue;
      if (!c || !dados) throw erroAliado("Ficha Ausente");
      clearTimeout(timers.current.get(c.id));
      const opcoes = { segredo, ids: idsDe(e), ocultos: ocultosDe(e) };
      const res = await cliente.gravarParte(op.alvo, "sessao", (remota) => {
        const s = sessaoDoMestre(remota, opcoes);
        try {
          return sessaoParaODono(aplicarParcelaDaSala(s, op, c), opcoes);
        } catch (err) {
          // Outra edição do alvo pode ter chegado após o aceite. Meça o mesmo efeito, com o mesmo dado.
          const original = Object.values(cliente.ler().operacoes ?? {}).find((o) => o.especie === "pedido" && o.operacao_id === op.id)?.dados;
          if (err.codigo !== "Não Fecha" || !pedidoComEfeito(original)) throw err;
          const atual = mundoDaSala();
          const mundo = comEstado(atual.mundo, op.alvo, s);
          const derived = atual.ctx.derivar(c, s);
          const medida = medirPedidoEmAliado(mundo, original, { derivados: { [c.id]: derived } });
          if (!medida.operacao) throw erroAliado(medida.erro);
          return sessaoParaODono(aplicarParcelaDaSala(s, { ...medida.operacao, pedido: op.pedido }, c), opcoes);
        }
      });
      if (ehDaSala(c)) continue;
      const vista = sessaoDoMestre(res.dados, opcoes);
      bases.current.set(c.id, { dados: vista, versao: res.versao, local: vista });
      if (ehLigado(c)) aplicarRemoto(c.fichaRef.id, vista);
      else listaRef.current.atualizar(e.id, (atual) => comEstado({ encontro: atual }, c.id, vista).encontro);
    }
  }, [cliente, mundoDaSala, segredo]);

  const concluirDesfazerAliado = useCallback(async ({ grupoDesfeito, loteAliado }) => {
    for (const o of Object.values(cliente.ler().operacoes ?? {})) {
      if (o.especie !== "pedido" || o.estado_pedido !== "pendente" || o.dados?.grupo !== grupoDesfeito
        || pedidosAliadosRespondidos.current.has(o.operacao_id)) continue;
      try { await cliente.responderPedido(o.operacao_id, false); } catch (err) {
        if (err.codigo !== "Pedido Respondido") throw err;
      }
      pedidosAliadosRespondidos.current.add(o.operacao_id);
    }
    for (const op of loteAliado) {
      try { await cliente.registrar("operacao", paraASala(op)); } catch (err) {
        if (err.codigo !== "Operação Repetida") throw err;
      }
    }
  }, [cliente]);

  const tratarAliado = useCallback((acao = null) => {
    if (filaAliada.current) return { ok: false, erro: "Pedido em Andamento" };
    const rodada = async () => {
      if (cliente.ler().fase !== FASE.PRONTA) throw erroAliado("Sem Conexão com a Sala");
      for (const o of lotesAliadosDoRegistro(cliente.ler())) {
        const e = encontroRef.current;
        if (Number(o.seq) <= Math.max(ultimoLoteAliado.current, e.sala?.ultimoLoteAliado ?? 0)) continue;
        await gravarLoteAliado(o.dados.loteAliado);
        if (o.dados.grupoDesfeito) await concluirDesfazerAliado(o.dados);
        ultimoLoteAliado.current = Number(o.seq);
        listaRef.current.atualizar(e.id, (atual) => ({
          ...atual, sala: { ...atual.sala, ultimoLoteAliado: Math.max(atual.sala?.ultimoLoteAliado ?? 0, Number(o.seq)) },
        }));
      }
      if (!acao) return;
      const retratoAtual = cliente.ler();
      const { mundo, ctx } = mundoDaSala();
      if (acao.tipo === "aceitar") {
        const linha = Object.values(retratoAtual.operacoes ?? {}).find((o) => o.especie === "pedido" && o.operacao_id === acao.pedido);
        if (linha?.estado_pedido !== "pendente") return;
        const pedido = { ...linha.dados, pedido: { estado: "pendente", em: linha.dados.quando } };
        if (lotesAliadosDoRegistro(retratoAtual).some((o) => o.dados.grupoDesfeito === pedido.grupo)) {
          await cliente.responderPedido(pedido.id, false);
          pedidosAliadosRespondidos.current.add(pedido.id);
          return;
        }
        const quem = acao.conta ? { conta: acao.conta, papel: "jogador", combatente: pedido.alvo }
          : acao.automatico ? AUTOR_SISTEMA : autor;
        let custoPrivado = custoNoRegistro(retratoAtual, pedido);
        const ref = pedido.entrada.custo?.ref;
        if (!custoPrivado && typeof ref === "string" && ref === `custo:${pedido.grupo}`) {
          const operacoes = await lerTabela("sala_operacoes", cliente.salaId, { filtro: (q) => q.eq("operacao_id", ref).eq("especie", "rolagem") });
          custoPrivado = custoNoRegistro({ operacoes }, pedido);
        }
        const p = prepararAceiteEmAliado({ ...mundo, encontro: { ...mundo.encontro, pedidos: [pedido] } }, pedido, quem, { ...ctx, custoPrivado });
        if (p.erro) {
          if (["Pedido sem Efeito", "Custo Indisponível", "Cura Indisponível", "Alvo Incompatível"].includes(p.erro)) {
            await cliente.responderPedido(pedido.id, false);
            pedidosAliadosRespondidos.current.add(pedido.id);
            return;
          }
          throw erroAliado(p.erro);
        }
        await confirmarAceiteEmAliado(cliente, p.operacao, gravarLoteAliado);
        pedidosAliadosRespondidos.current.add(pedido.id);
      } else {
        const grupo = historicoDe(estadoDe(mundo, acao.combatente)).find((op) => op.id === acao.pedido)?.grupo;
        const idsAceitos = lotesAliadosDoRegistro(retratoAtual).filter((o) => o.responde && o.dados.grupo === grupo)
          .map((o) => o.operacao_id);
        const p = prepararDesfazerEmAliado(mundo, { alvo: acao.combatente, operacaoId: acao.pedido }, autor, { ...ctx, idsAceitos });
        if (p.erro) throw erroAliado(p.erro);
        try { await cliente.registrar("rolagem", paraASala(p.registro), { escondida: true }); } catch (err) {
          if (err.codigo !== "Operação Repetida") throw err;
        }
        await cliente.relerTudo();
      }
    };
    filaAliada.current = rodada().then(() => resolvida("pedido de aliado")).catch((err) => {
      if (err.codigo === "Pedido Respondido") {
        if (acao?.tipo === "aceitar") pedidosAliadosRespondidos.current.add(acao.pedido);
        cliente.relerTudo().catch((e) => registrarFalha("pedido de aliado", e));
        return;
      }
      falhouAliado.current = true;
      if (err.rede || err.codigo === "Custo Não Chegou") acaoAliadaParaRetentar.current = acao;
      registrarFalha("pedido de aliado", err);
    }).finally(() => { filaAliada.current = null; cicloAliado.current?.(); });
    return { ok: true };
  }, [autor, cliente, concluirDesfazerAliado, gravarLoteAliado, mundoDaSala, registrarFalha, resolvida]);

  /* ---------- o que o Mestre faz vai para o registro ---------- */

  const registrarDaAcao = useCallback((saida, antes, { comSistema }) => {
    const r = cliente.ler();
    const pedidosDaSala = new Set(Object.values(r.operacoes ?? {}).filter((o) => o.especie === "pedido").map((o) => o.operacao_id));
    const ops = [...(saida.operacao ? [saida.operacao] : []), ...(saida.operacoes ?? [])];
    for (const op of ops) {
      const promessa = op.pedido?.estado === "aceito" && pedidosDaSala.has(op.id)
        ? cliente.responderPedido(op.id, true, paraASala(op))
        : cliente.registrar("operacao", paraASala(op));
      promessa.catch((e) => registrarFalha("operação", e));
    }
    // As rolagens que a Ficha anotou (a do Mestre numa criatura, a do Mestre no personagem de um jogador) viram linha do Registro.
    const depoisM = saida.mundo;
    for (const c of depoisM?.encontro?.combatentes ?? []) {
      const antesC = antes.encontro?.combatentes?.find((x) => x.id === c.id);
      if (!antesC || c.tipo === TIPO.MARCADOR) continue;
      for (const rol of rolagensNovas(estadoDoCombatente(antesC, antes.sessoes), estadoDoCombatente(c, depoisM.sessoes))) {
        cliente.registrar("rolagem", { id: `rol:${rol.id}`, combatente: c.id, rolagem: rolagemParaASala(rol) })
          .catch((e) => registrarFalha("rolagem", e));
      }
    }
    const depois = saida.mundo?.encontro;
    // Pedido recusado: saiu da lista sem operação com o id dele.
    const comOp = new Set(ops.map((o) => o.id));
    for (const p of antes.encontro?.pedidos ?? []) {
      if (!pedidosDaSala.has(p.id) || comOp.has(p.id) || (depois?.pedidos ?? []).some((x) => x.id === p.id)) continue;
      cliente.responderPedido(p.id, false).catch((e) => registrarFalha("recusa", e));
    }
    if (!comSistema) return;
    for (const ev of eventosEntre(antes.encontro, depois)) {
      cliente.registrar("sistema", { id: idNovo("ev"), ...ev }).catch((e) => registrarFalha("evento", e));
    }
    // O Mestre tirou o personagem de um jogador do Encontro: sai da Sala também.
    const ficou = new Set((depois?.combatentes ?? []).map((c) => c.id));
    for (const c of antes.encontro?.combatentes ?? []) {
      if (ehDaSala(c) && !ficou.has(c.id)) {
        removendo.current.add(c.id);
        cliente.removerCombatente(c.id).catch((e) => registrarFalha("tirar", e));
      }
    }
  }, [cliente, registrarFalha]);

  useEffect(() => {
    if (!loja || !vttLigado(undefined, grupo)) return;
    let vivo = true;
    import("./sala-macros").then(({ receberMacros }) => {
      if (vivo) loja.receberMacros(receberMacros(retrato.operacoes, encontroRef.current?.macros));
    }).catch((e) => registrarFalha("macros", e));
    return () => { vivo = false; };
  }, [loja, grupo, retrato.operacoes, registrarFalha]);

  const aoExecutar = useCallback((saida, antes) => {
    // Modelo 2: o Registro conta só o que o banco aceitou, então tudo daqui espera o lance da ação. Os eventos de sistema vão
    // no próprio lance, e quem sai do Encontro sai da Sala pelo documento.
    if (m2) {
      loja.depoisDoLance((lance) => {
        registrarDaAcao(saida, antes, { comSistema: false });
        const depois = saida.mundo?.encontro;
        if (!vttLigado(undefined, grupo) || (!depois?.macros && !antes.encontro.macros)) return;
        import("./sala-macros").then(async ({ publicarMacros, eventosDaSala }) => {
          await publicarMacros(cliente, antes, saida, () => idNovo("mx"));
          if (!saida.idExecucao) eventosDaSala(lance, depois, autor, estadoRef.current?.acoes);
        }).catch((e) => registrarFalha("macros", e));
      });
      return;
    }
    registrarDaAcao(saida, antes, { comSistema: true });
  }, [m2, loja, grupo, registrarDaAcao, cliente, registrarFalha, autor]);

  /* ---------- a sincronização, a cada mudança do Encontro ou da Sala ---------- */

  const sincronizar = useCallback(() => {
    const r = cliente.ler();
    const e = encontroRef.current;
    const est = estadoRef.current;
    const l = listaRef.current;
    if (!e || r.fase !== FASE.PRONTA || r.eu?.papel !== "mestre" || fechando.current) return;
    const falha = (onde) => (err) => registrarFalha(onde, err);
    // Modelo 2: o que a sincronização faz sozinha (sinal de jogador, Aceitar Sozinho) não mostra Turno Já Passou, porque o
    // outro Mestre pode ter feito o mesmo antes.
    const emSilencio = (fn) => (m2 ? loja.emSilencio(fn) : fn());

    /* 1. Os personagens dos jogadores entram (e saem) do Encontro. No modelo 2 eles entram pelo documento (trazer_personagem). */
    const noEncontro = new Set(e.combatentes.map((c) => c.id));
    const daSala = m2 ? [] : Object.values(r.resumos ?? {}).filter((x) => x.tipo === TIPO.PERSONAGEM && x.dono);
    const novos = daSala.filter((x) => !noEncontro.has(x.combatente) && !removendo.current.has(x.combatente));
    const sairam = m2 ? [] : e.combatentes.filter((c) => ehDaSala(c) && !r.resumos?.[c.id]);
    if (novos.length || sairam.length) {
      const fora = new Set(sairam.map((c) => c.id));
      l.atualizar(e.id, (atual) => ({
        ...atual,
        combatentes: [
          ...atual.combatentes.filter((c) => !fora.has(c.id)),
          ...novos.filter((x) => !atual.combatentes.some((c) => c.id === x.combatente))
            .map((x) => combatenteDaSala(x, r.fichas?.[x.combatente]?.ficha?.dados ?? null)),
        ],
      }));
    }
    for (const id of [...removendo.current]) if (!r.resumos?.[id]) removendo.current.delete(id);

    /* 1b. A sessão do jogador que chega com a luta já começada (ele entrou depois do Começar, ou a sessão dele chegou depois):
       o combate começa nela também, como o Começar faz com quem já estava. Uma vez por combatente e por luta. */
    if (e.status === ENCONTRO_STATUS.ATIVO) {
      for (const c of e.combatentes) {
        if (!ehDaSala(c) || iniciados.current.has(c.id)) continue;
        const s = fonte.ler(c.id);
        if (!s) continue;
        iniciados.current.add(c.id);
        if (s.combate?.ativo) continue;
        const d = est?.derivado?.derivados?.[c.id] ?? null;
        // A rodada da sessão acompanha a da luta (o verbo começa na 1).
        const rodada = Math.max(1, Number(e.rodada) || 1);
        const comecar = (atual) => (atual && !atual.combate?.ativo ? { ...MOTORES[MOTOR.AFTY].iniciaCombate(atual, d), rodada } : atual);
        emSilencio(() => fonte.atualizar(c.id, comecar, comecar(s)));
      }
    } else {
      iniciados.current.clear();
    }

    /* 2. O cadastro dos combatentes do Mestre (no modelo 2 o documento é o cadastro). */
    for (const c of m2 ? [] : e.combatentes) {
      if (ehDaSala(c)) {
        const res = r.resumos?.[c.id];
        if (res && res.lado !== c.flags.lado) cliente.adicionarCombatente({ combatente: c.id, tipo: res.tipo, nome: res.nome, lado: c.flags.lado }).catch(falha("lado"));
        continue;
      }
      const res = r.resumos?.[c.id];
      if (!res) {
        if (pendentes.current.has(c.id)) continue;
        pendentes.current.add(c.id);
        cliente.adicionarCombatente({
          combatente: c.id, tipo: c.tipo, nome: c.nome, lado: c.flags.lado, visao: c.tipo === TIPO.PERSONAGEM ? null : c.visao,
        }).catch(falha("pôr")).finally(() => { pendentes.current.delete(c.id); cliente.relerTudo().catch(falha("reler")); });
        continue;
      }
      if (c.tipo !== TIPO.PERSONAGEM && c.visao && res.visao !== c.visao) cliente.definirVisao(c.id, c.visao).catch(falha("visão"));
      if (res.nome !== c.nome || res.lado !== c.flags.lado) {
        cliente.adicionarCombatente({ combatente: c.id, tipo: c.tipo, nome: c.nome, lado: c.flags.lado }).catch(falha("nome"));
      }
    }
    for (const res of m2 ? [] : Object.values(r.resumos ?? {})) {
      if (noEncontro.has(res.combatente) || res.dono || pendentes.current.has(res.combatente)) continue;
      removendo.current.add(res.combatente);
      cliente.removerCombatente(res.combatente).catch(falha("tirar"));
    }

    /* 3. A ficha e a sessão de cada combatente do Mestre (com o que o co-Mestre mudou descendo). */
    const fichasDoMundo = est?.fichas ?? {};
    const sessoesDoMundo = est?.sessoes ?? {};
    for (const c of e.combatentes) {
      if (ehDaSala(c) || c.tipo === TIPO.MARCADOR || !r.resumos?.[c.id] || aindaMarcadorNaSala(c, r.resumos[c.id])) continue;
      if (m2) {
        // Modelo 2: só a ficha sobe daqui (a sessão vai no lance). A ficha do banco já está lá, e o marcador de lugar
        // (a ficha que ainda não chegou) não sobe.
        const ficha = fichaDoCombatente(c, fichasDoMundo);
        if (!ficha || fichasPublicadas.current.get(c.id) === ficha) continue;
        fichasPublicadas.current.set(c.id, ficha);
        if (fichaParaSubir(ficha, r.fichas?.[c.id]?.ficha?.dados)) cliente.gravarParte(c.id, "ficha", () => ficha).catch(falha("ficha"));
        continue;
      }
      const ficha = fichaDoCombatente(c, fichasDoMundo);
      if (ficha && fichasPublicadas.current.get(c.id) !== ficha) {
        fichasPublicadas.current.set(c.id, ficha);
        cliente.gravarParte(c.id, "ficha", () => ficha).catch(falha("ficha"));
      }
      const linha = r.fichas?.[c.id]?.sessao ?? null;
      const base = bases.current.get(c.id);
      if (linha && base && Number(linha.versao) > Number(base.versao) && linha.atualizado_por !== conta) {
        // O co-Mestre mexeu: a versão dele entra no Encontro, com os apelidos traduzidos de volta.
        const vista = sessaoDoMestre(linha.dados, { segredo: segredoDe(e), ids: idsDe(e) });
        bases.current.set(c.id, { dados: vista, versao: linha.versao });
        if (ehLigado(c)) aplicarRemoto(c.fichaRef.id, vista);
        else {
          const campo = campoDoEstado(c);
          l.atualizar(e.id, (atual) => ({ ...atual, combatentes: atual.combatentes.map((x) => (x.id === c.id ? { ...x, [campo]: vista } : x)) }));
        }
        continue;
      }
      const local = ehLigado(c) ? (sessoesDoMundo[c.fichaRef.id] ?? lerDaLoja(c.fichaRef.id)) : estadoDoCombatente(c, sessoesDoMundo);
      if (!local || (base && base.local === local)) continue;
      clearTimeout(timers.current.get(c.id));
      timers.current.set(c.id, setTimeout(() => {
        const b = bases.current.get(c.id);
        const agora = encontroRef.current;
        const opcoes = { segredo: segredoDe(agora), ids: idsDe(agora), ocultos: ocultosDe(agora) };
        cliente.gravarParte(c.id, "sessao", (remota) => sessaoQueSobe({ remota, base: b?.dados ?? null, local, motor: motorDe(c), ...opcoes }))
          .then((res) => {
            const vista = res.dados ? sessaoDoMestre(res.dados, opcoes) : res.dados;
            bases.current.set(c.id, { dados: vista, versao: res.versao, local });
            resolvida("sessão");
          })
          .catch(falha("sessão"));
      }, ATRASO_SESSAO));
    }

    /* 4. O resumo de quem o Mestre deriva (o do jogador também: assim o resumo fica em dia com o dono fora). */
    for (const c of e.combatentes) {
      if (c.tipo === TIPO.MARCADOR || !r.resumos?.[c.id] || aindaMarcadorNaSala(c, r.resumos[c.id])) continue;
      const resumo = est?.derivado?.resumos?.[c.id];
      if (resumo) cliente.publicarResumo(c.id, resumo).catch(falha("resumo"));
    }

    /* 5. O estado da luta e a ordem completa (no modelo 2 o banco tira do documento). */
    const naSala = (id) => !!r.resumos?.[id];
    if (!m2) cliente.gravarEstado({
      status: e.status,
      rodada: Math.max(1, Number(e.rodada) || 1),
      config: { aceitarSozinho: !!e.config?.aceitarSozinho },
      ordem: ordenarPorIniciativa(e.combatentes).map((c) => c.id).filter(naSala),
      vez: e.ativoId && naSala(e.ativoId) ? e.ativoId : null,
    }).catch(falha("estado"));

    /* 6. Os pedidos pendentes da Sala viram os pedidos do Encontro. */
    const pendentesDaSala = Object.values(r.operacoes ?? {})
      .filter((o) => o.especie === "pedido" && o.estado_pedido === "pendente" && combatenteDe(e, o.dados?.alvo));
    const idsPendentes = new Set(pendentesDaSala.map((o) => o.operacao_id));
    const faltam = pendentesDaSala.filter((o) => !(e.pedidos ?? []).some((p) => p.id === o.operacao_id));
    const respondidos = (e.pedidos ?? []).filter((p) => !idsPendentes.has(p.id)
      && Object.values(r.operacoes ?? {}).some((o) => o.especie === "pedido" && o.operacao_id === p.id));
    if (faltam.length || respondidos.length) {
      const fora = new Set(respondidos.map((p) => p.id));
      l.atualizar(e.id, (atual) => ({
        ...atual,
        pedidos: [
          ...(atual.pedidos ?? []).filter((p) => !fora.has(p.id)),
          ...faltam.filter((o) => !(atual.pedidos ?? []).some((p) => p.id === o.operacao_id))
            .map((o) => ({ ...o.dados, delta: o.dados.delta ?? [], pedido: { estado: "pendente", em: o.dados.quando ?? Date.parse(o.criado_em) } })),
        ],
      }));
    }
    if (e.config?.aceitarSozinho && est?.acoes) {
      for (const p of pedidosQueEntramSozinhos(e.pedidos, idsPendentes, aceitosSozinhos.current)) {
        aceitosSozinhos.current.add(p.id);
        emSilencio(() => est.acoes.aceitar(p.id));
      }
    }

    if (est && !filaAliada.current && !falhouAliado.current) {
      const acao = acaoAliadaPendente(r, pendentesDaSala, e.config?.aceitarSozinho, fonte.ler, pedidosAliadosRespondidos.current);
      if (acao) tratarAliado(acao);
      else if (lotesAliadosDoRegistro(r).some((o) => Number(o.seq) > Math.max(ultimoLoteAliado.current, e.sala?.ultimoLoteAliado ?? 0))) tratarAliado();
    }

    /* 7. Os sinais dos jogadores (iniciativa e Encerrar Meu Turno, 7c). Cada um age uma vez: o que já foi tratado mora no
       Encontro (`sala.sinais`), e o que está a caminho de ser gravado, na memória, para o próximo ciclo não repetir. */
    if (est?.acoes) {
      const { agir, tratados } = sinaisDoJogador({ operacoes: r.operacoes, resumos: r.resumos, encontro: e, modelo2: m2 });
      const novos = tratados.filter((id) => !emCurso.current.has(id));
      if (novos.length) {
        for (const id of novos) emCurso.current.add(id);
        emSilencio(() => {
          for (const sinal of agir.filter((x) => novos.includes(x.id))) {
            if (sinal.tipo === "iniciativa") est.acoes.definirIniciativa(sinal.combatente, sinal.total);
            else est.acoes.proximoTurno();
          }
          l.atualizar(e.id, (atual) => ({ ...atual, sala: { ...(atual.sala ?? {}), sinais: guardarSinais(atual.sala?.sinais, novos) } }));
        });
      }
    }
  }, [cliente, conta, fonte, registrarFalha, resolvida, tratarAliado, m2, loja]);

  /* O EncontroTela entrega o estado do gancho a cada render, e a Sala avisa a cada evento. */
  const agendado = useRef(null);
  const agendar = useCallback(() => {
    if (agendado.current) return;
    agendado.current = setTimeout(() => { agendado.current = null; sincronizar(); }, 60);
  }, [sincronizar]);
  useLayoutEffect(() => { cicloAliado.current = agendar; return () => { cicloAliado.current = null; }; }, [agendar]);
  useEffect(() => cliente.ouvir(agendar), [cliente, agendar]);
  // Zera a referência junto: o StrictMode do dev desmonta e monta de novo, e um timer cancelado que ficasse guardado
  // travaria o `agendar` para sempre.
  useEffect(() => () => {
    clearTimeout(agendado.current);
    agendado.current = null;
    for (const t of timers.current.values()) clearTimeout(t);
    timers.current.clear();
  }, []);

  const aoEstado = useCallback((estado) => { estadoRef.current = estado; agendar(); }, [agendar]);

  /* ---------- fechar ---------- */

  /** Encerra a luta (se ainda está ativa), fecha a Sala e grava o Finalizado na lista do Mestre. */
  const fechar = useCallback(async () => {
    if (filaAliada.current) await filaAliada.current;
    if (falhouAliado.current) throw erroAliado("Pedido de Aliado Pendente");
    tratarAliado();
    await filaAliada.current;
    if (falhouAliado.current) throw erroAliado("Pedido de Aliado Pendente");
    const est = estadoRef.current;
    if (m2) {
      // O banco recusa fechar com a luta ativa ("Luta em Andamento"): o Encerrar vai como lance, e o fechamento espera a fila.
      if (est?.encontro?.status === ENCONTRO_STATUS.ATIVO) est.acoes.encerrar();
      await loja.esperar();
      if (loja.ler().encontros[0]?.status === ENCONTRO_STATUS.ATIVO) throw erroAliado("Luta em Andamento");
      await cliente.esperarFilas();
      fechando.current = true;
      try {
        await cliente.fecharSala();
      } catch (e) {
        fechando.current = false;
        throw e;
      }
      // O Finalizado vem do banco, pelo `aoFechar` da página (`finalizarDoCriador` ou o do membro).
      return;
    }
    if (est?.encontro?.status === ENCONTRO_STATUS.ATIVO) est.acoes.encerrar();
    // A luta encerrada (o estado Finalizado e o evento Encerrar) chega ao banco ANTES de a Sala fechar: depois do fechamento
    // o banco recusa toda escrita ("Sala Fechada"), e o Registro de quem estava na Sala ficaria sem o fim.
    await new Promise((ok) => { setTimeout(ok, 150); });
    sincronizar();
    await cliente.esperarFilas();
    fechando.current = true;
    try {
      await cliente.fecharSala();
    } catch (e) {
      fechando.current = false;
      throw e;
    }
    /* Só o Registro (autor, 2026-11-18, "Só o Registro"): a sessão do personagem de um jogador fica com o jogador, e não vai
       para a lista (e a nuvem pessoal) do Mestre. */
    const r = cliente.ler();
    listaRef.current.atualizar(encontroId, (atual) => ({
      ...atual,
      status: ENCONTRO_STATUS.FINALIZADO,
      ativoId: null,
      sala: { ...(atual.sala ?? {}), fechadaEm: r.sala?.fechada_em ?? new Date().toISOString(), membros: nomesDosMembros(r) },
      registroSala: registroParaGuardar(r, { ehMestre: true }),
    }));
    marcarRecebida(r.sala?.id ?? cliente.salaId);
  }, [cliente, encontroId, sincronizar, tratarAliado, m2, loja]);

  return {
    sala: { fonte, autor, aoExecutar, aoEstado, tratarAliado },
    fechar,
    retrato,
    encontro,
    falhas,
    /** Tenta de novo o que desistiu: a sessão de jogador guardada sobe de novo, e o resto é gravado no próximo ciclo da sincronização. */
    tentarDeNovo: () => {
      setFalhas([]);
      falhouAliado.current = false;
      const guardadas = [...desistidas.current];
      desistidas.current.clear();
      const acao = acaoAliadaParaRetentar.current;
      acaoAliadaParaRetentar.current = null;
      cliente.relerTudo().catch(() => {}).finally(() => {
        for (const [id, passos] of guardadas) gravarSessaoDoJogador(id, passos);
        if (acao) tratarAliado(acao);
        agendar();
      });
    },
  };
}

/* ---------- abrir a Sala a partir de um Encontro ---------- */

/* Um segredo por Sala para os apelidos (sala-oculto.js), só no aparelho do Mestre. */
function segredoNovo() {
  try {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

/* As regras da mesa que o lance leva em `documento.regras` (o banco copia o modo e as exceções para `sala_encontro.regras`): o
   modo e as exceções do movimento e a visão, da chave do VTT do aparelho. Sem chave, o banco usa o padrão. */
const MODOS_DA_SALA = ["livre", "naVez", "aprovacao"];
function regrasDoVtt(chave) {
  const mov = chave?.movimento;
  if (!mov || !MODOS_DA_SALA.includes(mov.modo)) return null;
  const excecoes = Object.fromEntries(Object.entries(mov.excecoes ?? {}).filter(([, v]) => MODOS_DA_SALA.includes(v)));
  return { modo: mov.modo, excecoes, ...(chave.visao ? { visao: chave.visao } : {}) };
}

/** O Encontro do aparelho pronto para a publicação: com as regras da chave do VTT, quando há. O que as regras já traziam e a
 *  chave não conhece (a arte do mapa, T-69, e a mesa, T-32) fica. */
export function comRegrasDoVtt(encontro, armazem = globalThis.localStorage) {
  const regras = regrasDoVtt(lerVttDoEncontro(encontro.id, armazem).chave);
  return regras ? { ...encontro, regras: { ...encontro.regras, ...regras } } : encontro;
}

/**
 * O gancho do mapa (T-32): sobe as cenas e os blocos do Encontro ANTES da publicação e devolve o Encontro com a mesa do mapa em
 * `regras`. Tudo chega por `import()`, só com o mapa ligado no `grupo` da Sala e com cena na chave. Qualquer falha devolve o Encontro como veio.
 */
export async function prepararMapaNaSala({ salaId, encontro, grupo, armazem = globalThis.localStorage }) {
  const chave = vttLigado(armazem, grupo) ? lerVttDoEncontro(encontro.id, armazem).chave : null;
  if (!chave) return encontro;
  try {
    const [vtt, cenas, midia, { baseDaMidia }] = await Promise.all([
      import("./sala-vtt"), import("../systems/afty/encontros/vtt/cena-loja"), import("../systems/afty/encontros/vtt/midia"), import("./sala-recuperacao"),
    ]);
    const { rpc } = transporteSupabase();
    return await vtt.prepararMapaDaSala({
      salaId, encontro, chave, rpc, lojaDeCenas: cenas.lojaDeCenasDoAparelho(), deposito: midia.depositoDoAparelho(),
      midia: vtt.criarMidiaDaSala({ salaId, rpc, base: baseDaMidia(), token: tokenDaSessao }),
    });
  } catch (e) {
    console.warn("[sala] mapa na abertura", e?.codigo ?? e);
    return encontro;
  }
}
/** O JWT de agora, que o Worker da mídia confere no banco a cada pedido. */
export const tokenDaSessao = async () => (await (await clienteDaNuvem())?.auth.getSession())?.data?.session?.access_token ?? null;

/**
 * As fichas que a fonte da Sala cobre no modelo 2, pelo `fichaRef.id`: a do banco de cada personagem ligado, salvo o do
 * Mestre que está no inventário deste aparelho (`noAparelho`, um Map ou Set por id), que fica com a ficha local.
 */
export function fichasDaSalaNoModelo2(encontro, fichasDoBanco, noAparelho = null) {
  const out = {};
  for (const c of encontro?.combatentes ?? []) {
    if (!ehLigado(c)) continue;
    if (!ehDaSala(c) && noAparelho?.has(c.fichaRef.id)) continue;
    const dados = fichasDoBanco?.[c.id]?.ficha?.dados;
    if (dados) out[c.fichaRef.id] = dados;
  }
  return out;
}

/**
 * Se a ficha de um combatente do Mestre sobe para o banco: a vazia (o marcador de lugar da ficha que ainda não chegou) nunca,
 * e a igual à do banco, pelo objeto ou pelo conteúdo, também não. Quem chama só pergunta quando o objeto da ficha mudou.
 */
export function fichaParaSubir(ficha, doBanco) {
  if (!ficha || !Object.keys(ficha).length || ficha === doBanco) return false;
  return !doBanco || estavel(ficha) !== estavel(doBanco);
}

/**
 * O Ligar Ficha (2026-12-29) já trocou o marcador aqui, e o banco ainda não. A ficha e o resumo esperam o lance: antes dele o banco os
 * recusa ("Combatente sem Ficha"), e a ficha ficaria marcada como enviada. A linha nova do resumo chama a sincronização de novo.
 */
export const aindaMarcadorNaSala = (c, resumo) => c.tipo !== TIPO.MARCADOR && resumo?.tipo === TIPO.MARCADOR;

/* A ficha de cada personagem do Mestre, pelo inventário do aparelho (a lista não guarda a ficha do ligado). */
function fichasDosLigados(encontro, lerFicha) {
  const out = {};
  for (const c of encontro.combatentes) {
    if (!ehLigado(c) || ehDaSala(c)) continue;
    const f = lerFicha?.(c);
    if (f) out[c.fichaRef.id] = f;
  }
  return out;
}

/* Os Encontros cuja Sala este aparelho ainda está abrindo. O Encontro ganha a Sala antes de os blocos do mapa subirem, e a
   tela só pode mostrar o código depois: sair da página no meio corta o envio (T-61). */
const abrindo = new Set();
const ouvintesDoAbrindo = new Set();
export const salaAbrindo = (encontroId) => abrindo.has(encontroId);
export const ouvirSalasAbrindo = (fn) => { ouvintesDoAbrindo.add(fn); return () => ouvintesDoAbrindo.delete(fn); };
function marcarAbrindo(encontroId, sim) {
  if (sim) abrindo.add(encontroId); else abrindo.delete(encontroId);
  for (const fn of [...ouvintesDoAbrindo]) fn();
}

/**
 * Cria a Sala para um Encontro do Mestre e marca o Encontro com ela. `criarSala` é a RPC (sala-rede.js). A tela da 7c
 * chama isto pelo botão Abrir Sala. Devolve `{ salaId, codigo }`.
 *
 * Com o mapa ligado no grupo da lista (T-31, T-52) a Sala nasce no modelo 2, se o interruptor do servidor deixar (`criar_sala` devolve o modelo que
 * valeu, lido de volta em `salas.modelo`): o Encontro preparado é publicado pelo primeiro lance ANTES de qualquer jogador
 * entrar, e o Encontro do aparelho guarda só `{ id, codigo, modelo }` (o segredo é do servidor).
 */
export async function abrirSalaDoEncontro({ lista, encontroId, senha, criarSala, verSala = null, armazem = globalThis.localStorage,
  redeVtt = null, lerSessaoLocal = lerDaLoja, lerFicha = null, prepararMapa = redeVtt ? null : prepararMapaNaSala }) {
  const e = lista.encontros.find((x) => x.id === encontroId);
  if (!e) throw new Error("Encontro Ausente");
  // A Sala que o Encontro guarda só é reaproveitada se ainda está aberta (ela pode ter fechado sozinha, parada).
  if (e.sala?.id && !e.sala.fechadaEm && (!verSala || await verSala(e.sala.codigo))) return { salaId: e.sala.id, codigo: e.sala.codigo };
  if (vttLigado(armazem, lista.grupo)) {
    marcarAbrindo(encontroId, true);
    try {
      const rede = redeVtt ?? redeDaSala();
      // O banco sem o SQL do VTT não conhece o `p_modelo` (PostgREST PGRST202): a Sala nasce no legado.
      const nova = await rede.criarSala(lista.grupo, senha, e.nome, MODELO_SALA.VTT).catch((err) => {
        if (err?.original?.code !== "PGRST202") throw err;
        return criarSala(lista.grupo, senha, e.nome);
      });
      const modelo = await rede.modeloDaSala(nova.sala_id);
      if (modelo === MODELO_SALA.VTT) {
        const segredo = await rede.segredoDaSala(nova.sala_id);
        lista.atualizar(encontroId, (atual) => ({ ...atual, sala: { id: nova.sala_id, codigo: nova.codigo, modelo: MODELO_SALA.VTT } }));
        const comRegras = comRegrasDoVtt({ ...e, sala: { id: nova.sala_id, codigo: nova.codigo, modelo: MODELO_SALA.VTT } }, armazem);
        await publicarEncontro({
          salaId: nova.sala_id, rede,
          encontro: prepararMapa ? await prepararMapa({ salaId: nova.sala_id, encontro: comRegras, grupo: lista.grupo, armazem }) : comRegras,
          segredo, lerSessaoLocal, fichasLocais: fichasDosLigados(e, lerFicha),
        });
        return { salaId: nova.sala_id, codigo: nova.codigo, modelo: MODELO_SALA.VTT };
      }
      lista.atualizar(encontroId, (atual) => ({ ...atual, sala: { id: nova.sala_id, codigo: nova.codigo, segredo: segredoNovo() } }));
      return { salaId: nova.sala_id, codigo: nova.codigo };
    } finally {
      marcarAbrindo(encontroId, false);
    }
  }
  const nova = await criarSala(lista.grupo, senha, e.nome);
  lista.atualizar(encontroId, (atual) => ({ ...atual, sala: { id: nova.sala_id, codigo: nova.codigo, segredo: segredoNovo() } }));
  return { salaId: nova.sala_id, codigo: nova.codigo };
}

/**
 * O Finalizado do Mestre que criou uma Sala do modelo 2 (T-31): o Encontro vem do banco (`recuperar_encontro`) com as fichas e
 * as sessões das criaturas, o Registro vem do retrato, e a chave do VTT do aparelho recebe o movimento e as fichas no mapa
 * do servidor (por `gravarVttDoEncontro`, o único caminho, que só grava com o mapa ligado no grupo da lista). A confirmação da recuperação (que
 * apaga a mídia) é de T-66 e não sai daqui.
 */
export async function finalizarDoCriador({ salaId, lista, retrato, rede = redeDaSala(), armazem = globalThis.localStorage }) {
  const rec = await rede.recuperarEncontro(salaId);
  if (!rec?.documento) return null;
  const { fichas, sessoes } = partesRecuperadas(rec.fichas);
  let segredo = "";
  try { segredo = await rede.segredoDaSala(salaId); } catch { segredo = ""; }
  const local = lista.encontros.find((x) => x.sala?.id === salaId) ?? null;
  const montado = encontroDoDocumento(rec.documento, { fichas, sessoes, locais: locaisDoEncontro(local), segredo });
  if (!montado) return null;
  const final = {
    ...montado,
    status: ENCONTRO_STATUS.FINALIZADO,
    ativoId: null,
    sala: {
      ...(montado.sala ?? {}), id: salaId, codigo: retrato.sala?.codigo ?? local?.sala?.codigo ?? montado.sala?.codigo ?? null,
      modelo: MODELO_SALA.VTT, fechadaEm: rec.fechadaEm ?? retrato.sala?.fechada_em ?? new Date().toISOString(), membros: nomesDosMembros(retrato),
    },
    registroSala: registroParaGuardar(retrato, { ehMestre: true }),
  };
  if (local) lista.atualizar(local.id, () => ({ ...final, id: local.id }));
  else lista.importar(final);
  // A sessão de cada personagem do Mestre andou no banco durante a Sala: volta para a Ficha dele aqui.
  const ids = final.combatentes.map((c) => c.id);
  for (const c of final.combatentes) {
    if (!ehLigado(c) || ehDaSala(c) || !sessoes[c.id]) continue;
    try { aplicarRemoto(c.fichaRef.id, sessaoDoMestre(sessoes[c.id], { segredo, ids })); } catch { /* a Ficha segue com a de antes */ }
  }
  const id = local?.id ?? final.id;
  const chave = rec.chaveVtt ?? null;
  const tokens = chave?.tokens && Object.keys(chave.tokens).length ? chave.tokens : null;
  const vtt = gravarVttDoEncontro(id, (base) => ({
    ...base,
    ...(chave?.movimento ? { movimento: { ...(base.movimento ?? {}), ...chave.movimento } } : {}),
    ...(tokens ? { tokens } : {}),
  }), { armazem, grupo: lista.grupo, idsDosCombatentes: final.combatentes.map((c) => c.id) });
  marcarRecebida(salaId);
  return { encontroId: id, vtt };
}

export { idDoFinalizado, eventosEntre };

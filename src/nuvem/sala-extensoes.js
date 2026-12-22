/* AS EXTENSÕES NA SALA (VTT dos Encontros, tarefa T-47, entrega E-22, 2026-12-22).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.10, 4.3 e 4.9, contratos C-12 a C-14, decisão D-09.

   ⚠ NENHUM CORTE MORA AQUI. O jogador lê só a linha ATIVA de `sala_extensoes` (manifesto e público), e `sala_extensoes_mestre`
   só os Mestres leem: é a RLS do `salas.sql`. As partes do pacote saem de `paraASala` (encontros/vtt/extensoes.js).

   ENTRA PELO REGISTRO das ações de `sala-vtt.js`: `ativarExtensao` e `desativarExtensao`, só do Mestre.

   QUEM EXECUTA. As macros de evento e os eventos do código saem no aparelho do Mestre que GRAVOU o lance (`aoLance`), e em nenhum
   outro. A origem da execução é o id do evento que o banco guardou, então nem dois despachos do mesmo evento valem duas vezes.
   Antes de cada despacho a lista é relida: a extensão que outro Mestre desativou há um segundo não roda mais.

   COMO OS APARELHOS SABEM DA MUDANÇA. A linha desativada some da RLS do jogador, e o tempo real não manda esse UPDATE a ele. Quem
   grava avisa por Broadcast no tópico `todos` (evento `extensoes`), sem conteúdo, e a releitura periódica cobre o aviso perdido.

   O CÓDIGO DE TERCEIRO só roda no aparelho do Mestre, isolado (`criarIsolado`). Desativar o revoga em todos os aparelhos.

   Fica atrás de `dev_vtt` até a T-52: quem importa este módulo confere a chave antes. */

import {
  AVISOS_DA_EXTENSAO, alternarLuz, comDesenhos, criarIsolado, disparosDasExtensoes, eventoPublico, eventosParaMacro, extensaoDaSala,
  luzesDaExtensao, macroDaExtensao, mesaPublica, paraASala, prepararExtensao, semRestoDaExtensao,
} from "../systems/afty/encontros/vtt/extensoes.js";
import { ID_MAX } from "../systems/afty/encontros/vtt/contrato-cena.js";
import { pisoDaCena } from "../systems/afty/encontros/vtt/telas/mapas.js";
import { criarAcoesDaSala, registrarAcaoDaSala } from "./sala-vtt.js";

registrarAcaoDaSala({
  id: "ativarExtensao", rpc: "ativar_extensao",
  corpo: (a) => ({ p_extensao_id: a.id, p_manifesto: a.manifesto, p_conteudo_publico: a.publico, p_conteudo_mestre: a.mestre }),
});
registrarAcaoDaSala({ id: "desativarExtensao", rpc: "desativar_extensao", corpo: (a) => ({ p_extensao_id: a.id }) });

const A = AVISOS_DA_EXTENSAO;
export const EVENTO_DAS_EXTENSOES = "extensoes";
export const RELER_EXTENSOES_MS = 30_000;
const SEM_CONEXAO = "Sem Conexão com a Sala";
/** Quantos eventos entregues ao código ainda servem de origem para uma macro dele. */
const EVENTOS_GUARDADOS = 20;

const RELOGIO = Object.freeze({ aCada: (fn, ms) => { const t = setInterval(fn, ms); return () => clearInterval(t); } });
const VAZIO = Object.freeze({ pronto: false, extensoes: Object.freeze([]), aviso: null });
const avisoDe = (e) => (e?.rede ? SEM_CONEXAO : e?.codigo ?? e?.message ?? "Falha na Sala");
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * As extensões de uma Sala, para uma conta.
 *   transporte   `transporteDoMapa` (sala-vtt.js): `rpc`, `ler` e `ouvirEventos`
 *   mapa         `criarMapaDaSala`, só do Mestre: `fonteVtt` (a chave) e `lojaDeCenas`
 *   encontro()   o Encontro de agora, só do Mestre
 *   acoes()      as ações do `useEncontro`, só do Mestre: a execução passa por `acoes.macro`
 *   isolar       `criarIsolado`, trocável no assert
 */
export function criarExtensoesDaSala({
  salaId, papel, transporte, mapa = null, encontro = () => null, acoes = () => null, relogio = RELOGIO, isolar = criarIsolado,
}) {
  const mestre = papel === "mestre";
  const daSala = criarAcoesDaSala({ salaId, rpc: transporte.rpc, papel: () => papel });
  const ouvintes = new Set();
  const isolados = new Map(); // extensão -> { chave, isolado, eventos: Map(ref -> { origem, combatente, macros }) }
  let estado = VAZIO;
  let desligado = false;
  let falhou = false;
  let ultimoLance = null;
  let lendo = null;
  let deNovo = false;
  let topico = null;
  let sairDoTopico = null;

  const mudar = (parte) => {
    estado = Object.freeze({ ...estado, ...parte });
    for (const fn of [...ouvintes]) { try { fn(); } catch (e) { console.warn("[sala] extensões", e); } }
  };
  const recusa = (aviso) => { mudar({ aviso }); return { ok: false, aviso }; };
  const ativa = (id) => estado.extensoes.find((x) => x.id === id && x.ativa) ?? null;

  /* ---------- a leitura ---------- */

  async function ouvirTopico(epoca) {
    const novo = `sala:${salaId}:todos:${Number(epoca) || 0}`;
    if (novo === topico || desligado) return;
    topico = novo;
    sairDoTopico?.();
    sairDoTopico = null;
    try {
      // `soExistente`: o canal é do mapa, que escuta tabelas nele.
      const sair = await transporte.ouvirEventos(novo, [EVENTO_DAS_EXTENSOES], () => reler(), { soExistente: true, aoReligar: () => reler() });
      if (desligado || topico !== novo) sair(); else sairDoTopico = sair;
    } catch (e) {
      topico = null;
      console.warn("[sala] tempo real das extensões", avisoDe(e));
    }
  }

  async function lerUmaVez() {
    const [sala] = await transporte.ler("salas", "id,epoca_todos", { igual: { id: salaId }, ordem: "id" });
    if (sala) await ouvirTopico(sala.epoca_todos);
    const [linhas, doMestre] = await Promise.all([
      transporte.ler("sala_extensoes", "id,extensao_id,manifesto,conteudo_publico,ativa", { igual: { sala_id: salaId }, ordem: "id" }),
      mestre ? transporte.ler("sala_extensoes_mestre", "extensao,conteudo_mestre", { igual: { sala_id: salaId }, ordem: "extensao" }) : [],
    ]);
    if (desligado) return;
    const porId = new Map(doMestre.map((l) => [l.extensao, l.conteudo_mestre]));
    const lidas = linhas.map((l) => extensaoDaSala(l, mestre ? porId.get(l.id) ?? {} : null));
    const extensoes = lidas.filter(Boolean).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    const sairam = estado.extensoes.filter((x) => x.ativa && !extensoes.some((y) => y.id === x.id && y.ativa));
    falhou = false;
    if (!estado.pronto || !igual(extensoes, estado.extensoes)) mudar({ pronto: true, extensoes, ...(lidas.includes(null) ? { aviso: A.INVALIDA } : {}) });
    ligarIsolados();
    for (const x of sairam) limparAMesa(x.id);
  }

  function reler() {
    if (desligado) return Promise.resolve();
    deNovo = true;
    lendo ??= (async () => {
      try {
        while (deNovo && !desligado) { deNovo = false; await lerUmaVez(); }
      } catch (e) {
        falhou = true;
        mudar({ aviso: avisoDe(e) });
      } finally { lendo = null; } // aqui dentro: um pedido entre o fim do laço e isto se perderia
    })();
    return lendo;
  }

  /* ---------- ativar, desativar e marcar ---------- */

  async function gravar(id, args) {
    try {
      await daSala.executar(id, args);
    } catch (e) {
      return recusa(avisoDe(e));
    }
    mudar({ aviso: null });
    transporte.rpc("emitir", { p_sala: salaId, p_publico: "todos", p_conta: null, p_evento: EVENTO_DAS_EXTENSOES, p_payload: {} })
      .catch((e) => console.warn("[sala] aviso das extensões", avisoDe(e)));
    await reler();
    return { ok: true };
  }

  /** Ativa um pacote na Sala. O que já estava marcado nele continua. */
  async function ativar(pacote) {
    const r = prepararExtensao(pacote);
    if (!r.ok) return recusa(r.aviso);
    await reler();
    const marcados = estado.extensoes.find((x) => x.id === r.extensao.id)?.marcados ?? {};
    return gravar("ativarExtensao", { id: r.extensao.id, ...paraASala(r.extensao, marcados) });
  }

  async function desativar(id) {
    revogar(id); // já neste aparelho, antes da rede
    const r = await gravar("desativarExtensao", { id });
    if (!r.ok) ligarIsolados(); // o banco não desativou: ela segue ativa
    return r;
  }

  /** Marca ou desmarca o combatente numa macro de `soMarcados`. */
  async function marcar(id, macro, combatente) {
    await reler(); // o outro Mestre pode ter marcado alguém, ou desativado
    const x = ativa(id);
    if (falhou || !x?.conteudo.mestre.soMarcados.includes(macro)) return recusa(falhou ? SEM_CONEXAO : A.AUSENTE);
    const { ativa: _a, marcados, ...pacote } = x;
    const atuais = marcados[macro] ?? [];
    const novos = atuais.includes(combatente) ? atuais.filter((c) => c !== combatente) : [...atuais, combatente];
    return gravar("ativarExtensao", { id, ...paraASala(pacote, { ...marcados, [macro]: novos }) });
  }

  /* ---------- a mesa ---------- */

  const chave = () => mapa?.fonteVtt.ler() ?? null;
  const cenaAtiva = () => {
    const id = chave()?.cenaAtiva;
    return id ? mapa.lojaDeCenas.lerCena(id) : null;
  };

  /** Tira da mesa as luzes e os desenhos da extensão. O histórico das macros dela fica, porque o Desfazer depende dele. */
  async function limparAMesa(id) {
    if (!mapa) return;
    try {
      const cenas = await transporte.ler("sala_cenas", "cena_id", { igual: { sala_id: salaId }, ordem: "cena_id" });
      for (const { cena_id: cenaId } of cenas) mapa.lojaDeCenas.editar(cenaId, (c) => semRestoDaExtensao(c, id));
    } catch (e) {
      mudar({ aviso: avisoDe(e) });
    }
  }

  function editarCena(cenaId, passo) {
    const r = mapa.lojaDeCenas.editar(cenaId, passo);
    return r.ok ? { ok: true } : recusa(r.erro);
  }

  /** Prende a luz da cena modelo ao token, ou a tira. `modelo` é o id de `luzesDaExtensao`. */
  function luz(id, modelo, combatente) {
    const x = ativa(id);
    const m = x && luzesDaExtensao(x).find((l) => l.id === modelo);
    const t = chave()?.tokens[combatente];
    if (!m || !t) return recusa(A.SEM_MESA);
    if (`ext:${id}:luz:${modelo}:${combatente}`.length > ID_MAX) return recusa(A.CONTEUDO);
    return editarCena(t.cenaId, (c) => alternarLuz(c, { extensaoId: id, modelo: m, pisoId: t.piso ?? pisoDaCena(c, null)?.id, token: combatente }));
  }

  async function rodar(disparo) {
    const { macro, origem, combatente, alvos = combatente ? [combatente] : [] } = disparo;
    const r = await acoes()?.macro({
      macro, origem, executor: combatente, contexto: { ...(combatente ? { token: combatente } : {}), ...(alvos.length ? { alvos } : {}) },
    });
    // O passo que não valeu (Tipo de Dano Desconhecido, Sem Alvos) termina a macro sem erro: só o aviso conta.
    const aviso = r?.erro ?? r?.avisos?.[0] ?? null;
    if (aviso) mudar({ aviso });
    return r?.ok !== false;
  }

  /** A macro manual da extensão, pelo clique do Mestre. */
  function executar(id, macroId, { alvos = [], executor = null } = {}) {
    const x = ativa(id);
    const m = x?.conteudo.mestre.macros.find((y) => y.id === macroId);
    return m ? rodar({ macro: macroDaExtensao(x, m), origem: null, combatente: executor, alvos }) : Promise.resolve(recusa(A.AUSENTE));
  }

  /* ---------- o código isolado ---------- */

  function revogar(id) {
    isolados.get(id)?.isolado.revogar();
    isolados.delete(id);
  }

  function ligarIsolados() {
    if (!mestre || desligado) return;
    const querem = new Map(estado.extensoes.filter((x) => x.ativa && x.conteudo.mestre.codigo)
      .map((x) => [x.id, { x, chave: JSON.stringify([x.versao, x.permissoes, x.conteudo.mestre.codigo]) }]));
    for (const [id, i] of isolados) if (querem.get(id)?.chave !== i.chave) revogar(id);
    for (const [id, { x, chave: k }] of querem) {
      if (isolados.has(id)) continue;
      const eventos = new Map();
      const isolado = isolar({
        codigo: x.conteudo.mestre.codigo, permissoes: x.permissoes,
        atender: (metodo, args) => atender(id, eventos, metodo, args),
        aoInterromper: (aviso) => mudar({ aviso }),
      });
      isolados.set(id, { chave: k, isolado, eventos });
    }
  }

  /* O que o código pode pedir. A permissão já foi conferida, e a extensão é conferida de novo aqui. */
  function atender(id, eventos, metodo, args) {
    const x = ativa(id);
    const e = encontro();
    if (!x || !e) throw new Error(A.SEM_MESA);
    const publicos = new Set(mesaPublica(e).combatentes.map((c) => c.id));
    if (metodo === "lerCena") return mesaPublica(e, cenaAtiva());
    if (metodo === "desenhar") {
      const cena = cenaAtiva();
      if (!cena) throw new Error(A.SEM_MESA);
      const { tokens } = chave();
      const pisoId = pisoDaCena(cena, null)?.id;
      const posicaoDe = (c) => {
        const t = publicos.has(c) && Object.hasOwn(tokens, c) ? tokens[c] : null;
        return t && !t.escondido && t.cenaId === cena.id && (t.piso ?? pisoId) === pisoId ? t : null;
      };
      const r = editarCena(cena.id, (c) => comDesenhos(c, { extensaoId: id, pisoId, formas: args.formas, posicaoDe }));
      if (!r.ok) throw new Error(r.aviso);
      return true;
    }
    // Sem o evento não há origem que os dois Mestres repitam: cada aparelho rodaria a sua.
    const evento = eventos.get(args.evento);
    const macro = x.conteudo.mestre.macros.find((m) => m.id === args.macro);
    if (!evento || !macro) throw new Error(A.AUSENTE);
    // O fim e o início do mesmo turno têm a MESMA origem no banco: a segunda execução da macro seria lida como repetida.
    if ([...eventos.values()].some((o) => o !== evento && o.origem === evento.origem && o.macros.has(macro.id))) throw new Error(A.REPETIDA);
    evento.macros.add(macro.id);
    const alvos = Array.isArray(args.alvos) ? args.alvos.filter((c) => publicos.has(c)) : undefined;
    return rodar({ macro: macroDaExtensao(x, macro), origem: evento.origem, combatente: evento.combatente, ...(alvos ? { alvos } : {}) });
  }

  /* ---------- os eventos ---------- */

  /** O lance que ESTE aparelho gravou e o banco aceitou. `depois` é o Encontro que ele deixou. */
  async function aoLance(lance, depois) {
    const id = depois?.id ?? null;
    const eventos = mestre && !desligado ? eventosParaMacro(lance, { encontroId: id }) : [];
    // Duas ações no mesmo instante saem num lance só, e cada uma avisa.
    if (!eventos.length || !estado.extensoes.length || lance.opId === ultimoLance) return;
    ultimoLance = lance.opId;
    await reler();
    if (falhou || desligado) return;
    const naMesa = new Set(depois.combatentes.map((c) => c.id));
    for (const d of disparosDasExtensoes(eventos, estado.extensoes)) {
      if (d.combatente === null || naMesa.has(d.combatente)) await rodar(d);
    }
    for (const evento of eventos) {
      const publico = eventoPublico(evento, depois);
      if (!publico) continue;
      for (const i of isolados.values()) {
        const ref = `${evento.id}|${evento.tipo}`;
        i.eventos.set(ref, { origem: evento.id, combatente: publico.combatente?.id ?? null, macros: new Set() });
        if (i.eventos.size > EVENTOS_GUARDADOS) i.eventos.delete(i.eventos.keys().next().value);
        i.isolado.emitir(publico, ref);
      }
    }
  }

  const pararDeReler = relogio.aCada(reler, RELER_EXTENSOES_MS);

  return {
    pronto: reler(),
    ler: () => estado,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    reler, ativar, desativar, marcar, luz, executar, aoLance,
    limparAviso: () => mudar({ aviso: null }),
    desligar() {
      desligado = true;
      pararDeReler();
      sairDoTopico?.();
      for (const id of [...isolados.keys()]) revogar(id);
      ouvintes.clear();
    },
  };
}

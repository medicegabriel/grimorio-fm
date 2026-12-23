/* O PROJETOR DA SALA, com mandato (VTT dos Encontros, T-55, entrega E-28, 2026-12-21).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 4.3, 4.5 e 4.9, contratos C-11, C-15, C-16 e C-17.

   No aparelho de UM Mestre por vez, calcula o que cada jogador e espectador pode ver e grava as linhas de vista dele. O
   corte que vale é o do banco (`gravar_vistas`, supabase/salas.sql): daqui sai só QUEM vê cada token e a área. A posição,
   o nome, a faixa da barra, a Oculta e o Escondido o banco refaz.

   O CICLO
     1. MANDATO. `assumir_projetor` dá 10 s a um aparelho, renovados a cada 4 s. Os outros ficam de reserva e tentam de
        novo quando ele vence. O id do aparelho é sorteado POR INSTÂNCIA: duas abas com o mesmo id teriam o mandato juntas.
     2. GATILHO. O tempo real avisa que uma tabela mudou (é só sinal, o conteúdo grande chega cortado), e a renovação
        compara a versão canônica, para um evento perdido não parar a vista. Junta 150 ms a partir do PRIMEIRO aviso.
     3. LEITURA. A versão canônica é pedida ANTES de ler as tabelas. Se algo mudar no meio, a gravação volta com Vista Velha
        e o ciclo recomeça. O Encontro da tela pode estar adiantado ou atrasado, então dele só vêm os sentidos, o espaço e
        a Vida. Dono, visão, Abatido, posição, névoa e delegação vêm do banco, dentro desse intervalo.
     4. CÁLCULO num Worker (este mesmo arquivo é a entrada dele), com as funções da Prévia de Jogador montando a entrada.
     5. GRAVAÇÃO só do que mudou, tudo ou nada por conta: erro ou vista acima do teto numa conta não grava nada dela.
        A memória e as portas vistas só avançam depois de gravadas.

   FECHADO POR PADRÃO. Sem mandato nada é gravado, e o banco recusa quem tentar. Mapa sem o manifesto da imagem neste
   aparelho não concede bloco nenhum, porque a grade padrão erraria o índice (asserts/t-sala-blocos.mjs).

   O ENCAIXE DA MÁSCARA (T-69, `sala-mascara.js`). A opção `mascara` é o objeto de `criarMascara`:
     preparar({ salaId, conta, epoca, papel, cena, piso, grade, vista })  antes de gravar cada vista com área. Pode ser
                     async. Devolve `{ blocos, area }`, os dois opcionais. `blocos` só pode TIRAR da lista da vista (o da
                     borda, que vai mascarado pelo caminho da conta). Se falhar, a conta não grava nada naquele ciclo
     gravada({ ...o mesmo, item })     depois que o banco aceitou o item
     desligar()                        ao sair
   Os outros são opcionais:
     ligar({ relogio, aoMudar })       na criação. `aoMudar(aviso)` põe o aviso dela na tela do Mestre, e null o tira
     ciclo({ documento, contas, cenas })  no começo de cada ciclo. O que devolve entra na assinatura do piso: o modo da Sala
                     que mudou refaz as vistas
     perdeu()                          quando o mandato se vai: nada mais sai daqui em nome dela
   `preparar` também pode devolver `assinatura`, um texto que faz o item ir de novo quando muda.
   Quem precisa de outra volta (a máscara que ficou pronta, o modo que mudou) chama `pedirCiclo({ tudo: true })`, que
   chega na criação. Sem máscara o bloco da borda vai inteiro, que é o modo Padrão.

   A MEMÓRIA de exploração vive em `sala_memorias`, que só os Mestres leem e `gravar_vistas` escreve na mesma transação da vista
   (A33, 2026-12-22). Quem assume lê de lá, e nada dela fica no aparelho. Cada linha tem o total e a PRÓPRIA (o que a conta viu com
   os próprios personagens, `projecao.js`). Quem corta é o banco: no fim da delegação ou da Visão Compartilhada o total volta a ser
   a própria, e na remoção, no rebaixamento e na troca de dono a linha sai (A11). A época da conta sobe junto, e é por ela que este
   arquivo sabe que tem de ler de novo.

   O TÓPICO é o pessoal deste Mestre (`sala:<id>:p:<conta>:<época>`). O dos Mestres já está inscrito por `sala-lance.js`, e o
   realtime-js devolve o MESMO canal para o mesmo nome, sem aceitar outra tabela nele. O `emitir` recusa mandar ao tópico
   pessoal de um Mestre, então ele está livre.

   ⚠ TOPO LEVE. Este arquivo vira o Worker: nada de motor, Supabase, React ou telas aqui. Cliente, funções da Prévia,
   manifestos e armazém chegam por parâmetro (SalaPagina.jsx monta). */

import { corpoDaRpc, RECUSAS } from "../systems/afty/encontros/vtt/contrato-sala.js";
import { medirVista, normalizarLoteDeVistas, normalizarRegrasDeMovimento, TETOS_VISTA } from "../systems/afty/encontros/vtt/contrato-vista.js";
import { normalizarCena, versaoFutura } from "../systems/afty/encontros/vtt/contrato-cena.js";
import { criarCacheDaProjecao, projetarLote, VERSAO_ALGORITMO_PROJECAO } from "../systems/afty/encontros/vtt/projecao.js";
import { gradeDaMidia, posicaoDoBloco } from "./sala-midia.js";

/** O mandato do banco, a renovação e a janela que junta mudanças (plano 4.9). */
export const MANDATO_MS = 10_000;
export const RENOVAR_MS = 4_000;
export const JUNTAR_MS = 150;
const ESPERA_DO_CALCULO_MS = 15_000;
const ESPERA_MAPA_DESLIGADO_MS = 30_000;
/* Uma chamada que não responde nem falha seguraria o mandato e o ciclo para sempre. */
const PRAZO_DA_CHAMADA_MS = 12_000;
const ESPERAS_DE_ERRO = [1_000, 2_000, 4_000, 8_000, 15_000, 30_000];
/* `gravar_vistas` aceita 400 itens e 8 MB contados como jsonb, que põe espaço depois de vírgula e dois-pontos. */
export const ITENS_POR_LOTE = 400;
export const BYTES_POR_LOTE = 4 * 1024 * 1024;

export const FASE_DO_PROJETOR = Object.freeze({
  ESPERANDO: "esperando",
  CONDUZINDO: "conduzindo",
  RESERVA: "reserva",
  SEM_CONEXAO: "semConexao",
  MAPA_DESLIGADO: "mapaDesligado",
  PARADO: "parado",
});

/** Os avisos de tela. O do jogador (seção 4.9) é de quem desenha o mapa dele (T-32), com `semMestre`. */
export const AVISOS_DO_PROJETOR = Object.freeze({
  ATUALIZE: RECUSAS.ATUALIZE_A_PAGINA,
  ACIMA: "Vista Acima do Limite",
  FALHOU: "Vista Não Atualizada",
  SEM_IMAGEM: "Imagem Ausente Neste Aparelho, Jogadores Sem Mapa",
  SEM_MESTRE: "Vista Pausada Sem Mestre",
});

/** A cópia que os builds de antes de `sala_memorias` guardavam. Só se apaga. */
export const CHAVE_DO_PROJETOR = (salaId) => `sala_cache_v1:${salaId}:projetor`;

/** As tabelas que mudam a vista. `sala_membros` e `sala_resumos` não sobem a versão canônica (membro novo, faixa da barra). */
export const TABELAS_DO_PROJETOR = Object.freeze([
  "sala_encontro", "sala_cenas", "sala_tokens", "sala_nevoa", "sala_delegacoes", "sala_membros", "sala_resumos",
]);

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const chaveDe = (...partes) => JSON.stringify(partes);
const numero = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const instante = (v) => {
  const n = v ? new Date(v).getTime() : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Um id de aparelho que `assumir_projetor` aceita. */
export function aparelhoNovo() {
  try {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

/* ============================================================ */
/* O CÁLCULO (roda no Worker, e direto nos asserts)              */
/* ============================================================ */

/**
 * O atendente do cálculo. `pedido` é `{ cenas: [{ cenaId, versao, cena }], nevoas: [{ chave, versao, dados }], vivas, grupos }`.
 * A cena e a névoa só vêm quando mudam: o objeto guardado aqui é o que faz o cache da visão valer de um ciclo para o outro.
 * Cada grupo é uma cena e um piso, e a resposta é a lista de `[{ conta, vista, propria }]` na mesma ordem.
 */
export function criarCalculador() {
  const cache = criarCacheDaProjecao();
  const cenas = new Map();
  const nevoas = new Map();
  return (pedido) => {
    const vivas = new Set(pedido.vivas);
    for (const id of [...cenas.keys()]) if (!vivas.has(id)) cenas.delete(id);
    for (const { cenaId, cena } of pedido.cenas) cenas.set(cenaId, cena);
    for (const { chave, dados } of pedido.nevoas) nevoas.set(chave, dados);
    return pedido.grupos.map(({ cenaId, nevoa, canonico, participantes, opcoes, memorias, anteriores, proprias }) => projetarLote(
      { ...canonico, cena: cenas.get(cenaId) ?? null, ...(nevoa ? { nevoa: nevoas.get(nevoa) } : {}) },
      participantes, opcoes, { memorias, anteriores, proprias, cache },
    ));
  };
}

const EscopoDoWorker = globalThis.DedicatedWorkerGlobalScope;
if (EscopoDoWorker && globalThis instanceof EscopoDoWorker) {
  const calcular = criarCalculador();
  globalThis.onmessage = ({ data }) => {
    const { id, tipo } = data ?? {};
    // O despertador: o navegador segura os timers de uma aba oculta, e o mandato venceria com o Mestre em outra aba.
    if (tipo === "esperar") { setTimeout(() => globalThis.postMessage({ id }), data.ms); return; }
    try {
      const t = performance.now();
      const resultado = calcular(data.pedido);
      globalThis.postMessage({ id, resultado, ms: performance.now() - t });
    } catch {
      globalThis.postMessage({ id, erro: true });
    }
  };
}

const relogioDaPagina = Object.freeze({
  agora: () => Date.now(),
  depois(fn, ms) { const t = setTimeout(fn, ms); return () => clearTimeout(t); },
});

/**
 * O cálculo e o relógio por cima de um Worker (`criarWorker()`), ou no próprio fio sem ele. O Worker que quebra ou trava é
 * trocado, e a cena volta inteira no pedido seguinte. O timer da página vale junto do timer do Worker: ganha o primeiro.
 */
export function criarCalculo({ criarWorker = null } = {}) {
  let worker = null;
  let semWorker = !criarWorker;
  let direto = null;
  let proximo = 1;
  let fora = false;
  const esperando = new Map(); // id -> { ok, falha } do cálculo, ou { fn } do relógio
  const conhecidas = new Map(); // o que o Worker de agora já tem: `cena:<id>` e `nevoa:<chave>` -> versão

  function trocar() {
    const velho = worker;
    worker = null;
    conhecidas.clear();
    if (velho) { velho.onmessage = null; velho.onerror = null; velho.terminate(); }
    for (const [id, x] of [...esperando]) if (x.falha) { esperando.delete(id); x.falha(new Error("Projetor Parou")); }
  }

  function oWorker() {
    if (worker || semWorker || fora) return worker;
    try {
      worker = criarWorker();
    } catch {
      semWorker = true;
      return null;
    }
    worker.onmessage = ({ data }) => {
      const x = esperando.get(data?.id);
      if (!x) return;
      esperando.delete(data.id);
      if (x.fn) x.fn();
      else if (data.erro) x.falha(new Error("Projetor Falhou"));
      else x.ok({ vistas: data.resultado, ms: data.ms });
    };
    worker.onerror = () => trocar();
    return worker;
  }

  const novas = (lista, prefixo, chave) => lista.filter((x) => {
    const id = `${prefixo}:${x[chave]}`;
    if (conhecidas.get(id) === x.versao) return false;
    conhecidas.set(id, x.versao);
    return true;
  });

  return {
    calcular(pedido) {
      const w = oWorker();
      const enxuto = { ...pedido, cenas: novas(pedido.cenas, "cena", "cenaId"), nevoas: novas(pedido.nevoas, "nevoa", "chave") };
      for (const id of [...conhecidas.keys()]) {
        if (id.startsWith("cena:") && !pedido.vivas.includes(id.slice(5))) conhecidas.delete(id);
      }
      if (!w) {
        direto ??= criarCalculador();
        const t = globalThis.performance?.now?.() ?? 0;
        return Promise.resolve().then(() => ({ vistas: direto(enxuto), ms: (globalThis.performance?.now?.() ?? 0) - t }));
      }
      const id = proximo++;
      return new Promise((ok, falha) => {
        const limite = setTimeout(() => { if (esperando.has(id)) trocar(); }, ESPERA_DO_CALCULO_MS);
        const fim = (f) => (v) => { clearTimeout(limite); f(v); };
        esperando.set(id, { ok: fim(ok), falha: fim(falha) });
        try { w.postMessage({ id, tipo: "lote", pedido: enxuto }); } catch { trocar(); }
      });
    },
    relogio: {
      agora: relogioDaPagina.agora,
      depois(fn, ms) {
        const id = proximo++;
        let feito = false;
        const rodar = () => { if (feito) return; cancelar(); fn(); };
        const daPagina = relogioDaPagina.depois(rodar, ms);
        const cancelar = () => { feito = true; esperando.delete(id); daPagina(); };
        const w = oWorker();
        if (w) {
          esperando.set(id, { fn: rodar });
          try { w.postMessage({ id, tipo: "esperar", ms }); } catch { esperando.delete(id); }
        }
        return cancelar;
      },
    },
    desligar() { fora = true; trocar(); esperando.clear(); },
  };
}

/* ============================================================ */
/* O TRANSPORTE (trocável na prova)                              */
/* ============================================================ */

/* O canal que ainda está saindo, por tópico: abrir o mesmo nome antes de ele sair devolveria o canal velho. */
const saindo = new Map();

/**
 * O transporte de verdade. `cliente()` é o Supabase da nuvem pessoal e `rpc(nome, args)` a chamada que já traduz a recusa do
 * banco em `codigo` e a falha de rede em `rede` (a de `transporteSupabase`, sala-lance.js).
 */
export function transporteDoProjetor({ cliente, rpc }) {
  const sbOuErro = async () => {
    const sb = await cliente();
    if (!sb) throw Object.assign(new Error("Nuvem Desligada"), { codigo: "Nuvem Desligada" });
    return sb;
  };
  return {
    rpc,
    async ler(tabela, colunas, { igual = {}, em = {}, nulo = [], ordem } = {}) {
      const sb = await sbOuErro();
      const linhas = [];
      const passo = 1000;
      for (let de = 0; ; de += passo) {
        let q = sb.from(tabela).select(colunas);
        for (const [c, v] of Object.entries(igual)) q = q.eq(c, v);
        for (const [c, v] of Object.entries(em)) q = q.in(c, v);
        for (const c of nulo) q = q.is(c, null);
        const r = await q.order(ordem).range(de, de + passo - 1);
        if (r.error) throw Object.assign(new Error(String(r.error.message ?? "Falha na Sala")), { rede: true, original: r.error });
        linhas.push(...r.data);
        if (r.data.length < passo) return linhas;
      }
    },
    async ouvir(topico, tabelas, salaId, fn, aoEntrar) {
      const sb = await sbOuErro();
      await saindo.get(topico);
      await sb.realtime.setAuth();
      const canal = sb.channel(topico, { config: { private: true } });
      for (const table of tabelas) {
        canal.on("postgres_changes", { event: "*", schema: "public", table, filter: `sala_id=eq.${salaId}` }, () => fn(table));
      }
      canal.subscribe((estado) => { if (estado === "SUBSCRIBED") aoEntrar?.(); });
      return () => {
        const saida = Promise.resolve(sb.removeChannel(canal)).catch(() => {}).then(() => {
          if (saindo.get(topico) === saida) saindo.delete(topico);
        });
        saindo.set(topico, saida);
      };
    },
  };
}

/* ============================================================ */
/* DO BANCO PARA A ENTRADA DA PROJEÇÃO                           */
/* ============================================================ */

/**
 * Quem recebe vista, na forma da Prévia (`sala.previaDeJogador.participantes`): os membros ativos que não são Mestre.
 * `controla` vai vazio: o dono e a delegação de agora decidem, nunca uma lista copiada de uma vista passada.
 * `memorias` (`sala_ordem_mestre`, T-68) diz desde que época vale o que a Prévia de Jogador lembra de cada conta: quem só deixou o lugar fica com o mapa.
 */
export function participantesDoBanco(membros, memorias = null) {
  return Object.values(membros ?? {})
    .filter((m) => m?.conta && !m.removido_em && (m.papel === "jogador" || m.papel === "espectador"))
    .map((m) => ({
      id: m.conta, rotulo: m.nome || "Participante", epoca: Number(m.epoca_vista) || 0,
      memoria: Number(memorias ? memorias[m.conta] : m.epoca_vista) || 0,
      participante: { conta: m.conta, papel: m.papel, controla: [] },
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Uma linha de `sala_delegacoes` na forma de C-11. */
export const delegacaoDoBanco = (l) => ({
  id: l.id, combatente: l.combatente, de: l.de, para: l.para, escopo: l.escopo, ate: l.ate,
  desde: { rodada: Number(l.desde_rodada) || 0, vez: l.desde_vez ?? null },
  encerradaEm: instante(l.encerrada_em), motivo: l.motivo ?? null, intervencao: l.intervencao === true,
});

/* O `trazer_personagem` sem iniciativa grava o combatente sem o campo, e quem ordena os tokens lê `iniciativa.total`. A tela do
   Mestre conserta no `normalizarEncontro`, que aqui não serve: sem a ficha, ele rebaixa a criatura a marcador. */
const iniciativaDe = (i) => ({ ...i, total: Number(i?.total) || 0, mod: Number(i?.mod) || 0 });

/** O Encontro do documento com o que o banco usa no corte por cima (`sala_resumos`). Combatente sem resumo fica de fora. */
export function encontroDoBanco(documento, resumos) {
  const porId = new Map(resumos.map((r) => [r.combatente, r]));
  const combatentes = (Array.isArray(documento?.combatentes) ? documento.combatentes : [])
    .filter((c) => porId.has(c?.id))
    .map((c) => {
      const r = porId.get(c.id);
      return {
        ...c, tipo: r.tipo, nome: r.nome, visao: r.visao ?? null, iniciativa: iniciativaDe(c.iniciativa),
        dono: r.dono ? { ...c.dono, conta: r.dono } : null,
      };
    });
  return { ...documento, combatentes };
}

/**
 * As opções da vista (C-16), do documento do Encontro no banco: a chave deste aparelho mudaria a regra quando outro Mestre
 * assumisse. Ausentes, desligadas (D-17).
 */
export function opcoesDaVista(documento) {
  const v = documento?.regras?.visao;
  return {
    visaoCompartilhada: v?.compartilhadaEntreJogadores === true,
    visaoNoEscuroEmEscuridaoMagica: v?.visaoNoEscuroEmEscuridaoMagica === true,
  };
}

/** A Diagonal e o Limitar ao Deslocamento da mesa (`mesaDaChave`, sala-vtt.js), só os dois, para a régua e o arrasto de quem joga (A35). */
export function regrasDeMovimentoDaMesa(documento) {
  const m = documento?.regras?.mesa?.movimento;
  return normalizarRegrasDeMovimento({ diagonal: m?.diagonal, limitarAoDeslocamento: m?.limitar });
}

/**
 * O que a projeção usa do Encontro da tela: o espaço (C-08), os sentidos em metros e a Vida de cada um, do estado que o
 * `EncontroTela` manda por `aoEstado`. Tudo do motor, que o banco não sabe calcular.
 */
export function localDoEstado(estado, espacosDoEncontro) {
  const { encontro, sessoes, fichas, derivado } = estado ?? {};
  const espacos = espacosDoEncontro({ encontro, sessoes, fichas, derivados: derivado?.derivados ?? {} });
  const resumos = {};
  for (const c of encontro?.combatentes ?? []) {
    const r = derivado?.resumos?.[c.id];
    if (r) resumos[c.id] = { pv: r.pv, pvMax: r.pvMax };
  }
  return { espacos, resumos };
}

/* As tabelas canônicas. O documento, a cena e a névoa só são baixados quando a versão deles muda (`guardado`). */
async function lerCanonico(tr, salaId, guardado) {
  const igual = { sala_id: salaId };
  const [encontros, cenas, tokens, nevoas, membros, resumos, delegacoes, ordens] = await Promise.all([
    tr.ler("sala_encontro", "versao", { igual, ordem: "sala_id" }),
    tr.ler("sala_cenas", "cena_id,versao", { igual, ordem: "cena_id" }),
    tr.ler("sala_tokens", "combatente,cena_id,piso,x,y,elevacao,escondido,versao", { igual, ordem: "combatente" }),
    tr.ler("sala_nevoa", "cena_id,piso,versao", { igual, ordem: "id" }),
    tr.ler("sala_membros", "conta,papel,nome,epoca_vista,removido_em", { igual, ordem: "conta" }),
    tr.ler("sala_resumos", "combatente,tipo,dono,visao,nome,atualizado_em", { igual, ordem: "combatente" }),
    lerDelegacoes(tr, salaId),
    tr.ler("sala_ordem_mestre", "*", { igual, ordem: "sala_id" }),
  ]);
  const versaoDoEncontro = encontros[0] ? Number(encontros[0].versao) : null;
  const cenasMudadas = cenas.filter((c) => guardado.cenas.get(c.cena_id)?.versao !== Number(c.versao)).map((c) => c.cena_id);
  const daNevoa = (n) => chaveDe(n.cena_id, n.piso);
  const nevoasMudadas = [...new Set(nevoas.filter((n) => guardado.nevoas.get(daNevoa(n))?.versao !== Number(n.versao)).map((n) => n.cena_id))];
  const [docs, dadosDasCenas, dadosDasNevoas] = await Promise.all([
    versaoDoEncontro !== null && guardado.encontro?.versao !== versaoDoEncontro
      ? tr.ler("sala_encontro", "versao,documento", { igual, ordem: "sala_id" }) : [],
    cenasMudadas.length ? tr.ler("sala_cenas", "cena_id,versao,dados", { igual, em: { cena_id: cenasMudadas }, ordem: "cena_id" }) : [],
    nevoasMudadas.length ? tr.ler("sala_nevoa", "cena_id,piso,versao,dados", { igual, em: { cena_id: nevoasMudadas }, ordem: "id" }) : [],
  ]);
  if (docs[0]) guardado.encontro = { versao: Number(docs[0].versao), documento: docs[0].documento };
  for (const c of dadosDasCenas) {
    // A cena de uma versão mais nova do app não é projetada: esta não sabe o que ela esconde.
    const cena = versaoFutura(c.dados) ? null : normalizarCena({ ...c.dados, id: c.cena_id });
    guardado.cenas.set(c.cena_id, { versao: Number(c.versao), cena });
  }
  for (const n of dadosDasNevoas) guardado.nevoas.set(daNevoa(n), { versao: Number(n.versao), dados: n.dados });
  const vivas = new Set(cenas.map((c) => c.cena_id));
  for (const id of [...guardado.cenas.keys()]) if (!vivas.has(id)) guardado.cenas.delete(id);
  return {
    documento: versaoDoEncontro === null ? null : guardado.encontro?.documento ?? null,
    cenas: [...guardado.cenas].map(([id, c]) => ({ id, ...c })).filter((c) => c.cena),
    nevoas: guardado.nevoas,
    tokens: tokens.filter((t) => t.cena_id && numero(t.x) !== null && numero(t.y) !== null),
    membros, memorias: ordens?.[0]?.memorias ?? null, resumos, delegacoes,
  };
}

const lerDelegacoes = async (tr, salaId) => (await tr.ler(
  "sala_delegacoes", "id,combatente,de,para,escopo,ate,desde_rodada,desde_vez,intervencao,encerrada_em,motivo",
  { igual: { sala_id: salaId }, nulo: ["encerrada_em"], ordem: "id" },
)).map(delegacaoDoBanco);

/** Os tokens do banco na forma da chave do VTT, que `tokensDoMapa` lê. */
const chaveDosTokens = (linhas) => ({
  tokens: Object.fromEntries(linhas.map((t) => [t.combatente, {
    cenaId: t.cena_id, piso: t.piso, x: Number(t.x), y: Number(t.y), elevacao: numero(t.elevacao) ?? 0,
    escondido: t.escondido === true, versao: Number(t.versao), tamanhoManual: null,
  }])),
});

/**
 * Os blocos que a imagem tem, dos que a projeção pediu: ela varre os 8 por 8 da grade, e a imagem pode ser menor. Sem a grade
 * da imagem o índice não é confiável, e nenhum bloco é concedido.
 */
export const blocosDaImagem = (blocos, grade) => (grade
  ? blocos.filter((b) => posicaoDoBloco(b).coluna < grade.colunas && posicaoDoBloco(b).linha < grade.linhas) : []);

const mapaDoPiso = (piso) => (piso.mapas ?? []).find((m) => m?.largura > 0 && m?.altura > 0) ?? null;

/* ============================================================ */
/* O LOTE                                                        */
/* ============================================================ */

/** O tamanho de um valor como `jsonb::text`, que é como o banco mede: o JSON mais um espaço por vírgula e dois-pontos. */
export function bytesNoBanco(v) {
  const espacos = (x) => {
    if (x === null || typeof x !== "object") return 0;
    const filhos = Array.isArray(x) ? x : Object.values(x);
    const proprios = Math.max(0, filhos.length - 1) + (Array.isArray(x) ? 0 : filhos.length);
    return filhos.reduce((s, f) => s + espacos(f), proprios);
  };
  return new TextEncoder().encode(JSON.stringify(v ?? null)).length + espacos(v);
}

/** A vista cabe no banco? `medirVista` conta o JSON puro, e o `check` da tabela conta o jsonb. */
export function cabeNoBanco(vista) {
  if (!medirVista(vista).cabe) return false;
  const a = vista.area;
  return !a || (bytesNoBanco(a.poligono) <= TETOS_VISTA.poligonoBytes && bytesNoBanco(a.memoria) <= TETOS_VISTA.memoriaBytes
    && bytesNoBanco(a.elementos) <= TETOS_VISTA.elementosBytes);
}

/** Divide as contas em lotes que o banco aceita. Uma conta só é partida se sozinha passar do teto. */
export function dividirEmLotes(contas, { itens = ITENS_POR_LOTE, bytes = BYTES_POR_LOTE } = {}) {
  const lotes = [];
  let atual = [];
  let nItens = 0;
  let nBytes = 0;
  const fechar = () => { if (atual.length) lotes.push(atual); atual = []; nItens = 0; nBytes = 0; };
  for (const c of contas) {
    const pedacos = [];
    let pedaco = [];
    let tamanho = 0;
    for (const e of c.envios) {
      const b = JSON.stringify(e.item).length;
      if (pedaco.length && (pedaco.length >= itens || tamanho + b > bytes)) { pedacos.push([pedaco, tamanho]); pedaco = []; tamanho = 0; }
      pedaco.push(e);
      tamanho += b;
    }
    if (pedaco.length) pedacos.push([pedaco, tamanho]);
    for (const [envios, b] of pedacos) {
      if (nItens && (nItens + envios.length > itens || nBytes + b > bytes)) fechar();
      atual.push({ conta: c.conta, envios });
      nItens += envios.length;
      nBytes += b;
    }
  }
  fechar();
  return lotes;
}

/* ============================================================ */
/* A MEMÓRIA GUARDADA                                            */
/* ============================================================ */

const chaveDaMemoria = (conta, cenaId, piso) => chaveDe(conta, cenaId, piso);
/* Menos que a memória própria do banco (163.840 bytes), com folga para a conta de espaços do jsonb. */
const TETO_DA_PROPRIA = 160_000;
const TETO_DAS_PORTAS = TETOS_VISTA.elementosBytes;
/* No corte ela vira o total, então cada parte também cabe no teto do total. Com menos células, ela pode ter mais faixas. */
export const propriaCabe = (p) => bytesNoBanco(p) <= TETO_DA_PROPRIA && bytesNoBanco(p?.memoria) <= TETOS_VISTA.memoriaBytes
  && bytesNoBanco(p?.portas ?? []) <= TETO_DAS_PORTAS;

/** Apaga do aparelho a cópia da memória que um build anterior guardou. */
export function esquecerProjetor(salaId, armazem = globalThis.localStorage ?? null) {
  try { armazem?.removeItem?.(CHAVE_DO_PROJETOR(salaId)); } catch { /* sai com o cache do navegador */ }
}

/* ============================================================ */
/* O PROJETOR                                                    */
/* ============================================================ */

/* As recusas que param o projetor de vez, com o aviso da tela. */
const PARA_DE_VEZ = Object.freeze({
  [RECUSAS.ATUALIZE_A_PAGINA]: AVISOS_DO_PROJETOR.ATUALIZE,
  [RECUSAS.SALA_FECHADA]: null,
  [RECUSAS.MODELO_ERRADO]: null,
  "Sala Ausente": null,
});

/**
 * Liga o projetor de uma Sala do modelo 2 no aparelho de um Mestre.
 *
 * `conta` e `epoca` são as deste Mestre (o tópico pessoal dele). `tokensDoMapa` e `canonicoDaPrevia` são as da Prévia de
 * Jogador, para a entrada ser a mesma por construção. `lerManifestos(shas)` devolve `{ [sha]: manifesto }`. `levados()`, sem
 * dono ainda, devolve `{ [conta]: [{ cenaId, piso }] }` (para onde o Mestre levou cada um).
 *
 * Volta `{ receber, pedir, ouvir, ler, medida, desligar }`. `ler()` é `{ fase, aviso, contas, semImagem,
 * delegacoes }` (`contas` são as que ficaram sem gravar, com o aviso de cada uma) e só muda de objeto quando algo muda. `medida()` é o último ciclo gravado.
 */
export function criarProjetorDaSala({
  salaId, conta, epoca = 0, transporte, tokensDoMapa, canonicoDaPrevia, lerManifestos = async () => ({}), mascara = null,
  levados = () => ({}), calculo = criarCalculo(), relogio = calculo.relogio, armazem = globalThis.localStorage ?? null,
  aparelho = aparelhoNovo(), versaoAlgoritmo = VERSAO_ALGORITMO_PROJECAO,
}) {
  const comPrazo = (fazer) => new Promise((ok, falha) => {
    const cancelar = relogio.depois(() => falha(Object.assign(new Error("Sem Resposta"), { rede: true })), PRAZO_DA_CHAMADA_MS);
    fazer().then(ok, falha).finally(cancelar);
  });
  const tr = {
    rpc: (nome, args) => comPrazo(() => transporte.rpc(nome, args)),
    ler: (tabela, colunas, filtro) => comPrazo(() => transporte.ler(tabela, colunas, filtro)),
  };
  const guardado = { encontro: null, cenas: new Map(), nevoas: new Map() };
  const manifestos = new Map();
  const enviados = new Map();     // conta, cena e piso -> assinatura do último item que o banco aceitou
  const pisosFeitos = new Map();  // cena e piso -> assinatura da entrada com todas as contas gravadas
  const memorias = new Map();     // conta, cena e piso -> { memoria, portas, propria }, como está no banco
  const lidas = new Map();        // conta -> a época em que a memória dela foi lida do banco

  let local = null;
  let assinaturaLocal = "";
  let temMandato = false;
  let venceEm = 0;
  let geracao = 0;                // sobe a cada mandato novo: o que foi comparado antes não vale mais
  let versaoVista = null;         // a versão canônica do último ciclo completo, ou do que está rodando
  let sujo = false;
  let rodando = false;
  let desligado = false;
  let parado = false;
  let errosDoCiclo = 0;
  let errosDoPulso = 0;
  let medida = null;
  let velhasSeguidas = 0;
  let cancelarJanela = null;
  let cancelarPulso = null;
  let filaDoMandato = Promise.resolve();
  let sairDoCanal = null;
  let epocaDoCanal = null;
  let minhaEpoca = Number(epoca) || 0;

  /* ---------- o que a tela lê ---------- */

  let retrato = Object.freeze({ fase: FASE_DO_PROJETOR.ESPERANDO, aviso: null, contas: [], semImagem: false, delegacoes: [] });
  const ouvintes = new Set();
  function mudar(parte) {
    if (desligado) return;
    const novo = { ...retrato };
    let mudou = false;
    for (const [k, v] of Object.entries(parte)) {
      if (JSON.stringify(v) === JSON.stringify(retrato[k])) continue;
      novo[k] = v;
      mudou = true;
    }
    if (!mudou) return;
    retrato = Object.freeze(novo);
    for (const fn of [...ouvintes]) { try { fn(); } catch { /* uma tela que quebrou não para as outras */ } }
  }

  /* ---------- parar, perder e errar ---------- */

  function perder() {
    if (temMandato) mascara?.perdeu?.();
    temMandato = false;
    enviados.clear();
    pisosFeitos.clear();
    versaoVista = null;
  }

  function parar(aviso) {
    parado = true;
    perder();
    cancelarJanela?.();
    cancelarPulso?.();
    sairDoCanal?.();
    cancelarJanela = cancelarPulso = sairDoCanal = null;
    mudar({ fase: FASE_DO_PROJETOR.PARADO, aviso, contas: [], semImagem: false });
  }

  /** Trata a recusa ou a queda. Volta quanto esperar até a próxima tentativa, ou null quando parou de vez. */
  function tratar(e, erros) {
    const codigo = e?.codigo ?? null;
    if (Object.hasOwn(PARA_DE_VEZ, codigo)) {
      if (codigo === RECUSAS.SALA_FECHADA) { memorias.clear(); lidas.clear(); }
      parar(PARA_DE_VEZ[codigo]);
      return null;
    }
    if (codigo === RECUSAS.MAPA_DESLIGADO) {
      perder();
      mudar({ fase: FASE_DO_PROJETOR.MAPA_DESLIGADO, aviso: null, contas: [], semImagem: false });
      return ESPERA_MAPA_DESLIGADO_MS;
    }
    if (relogio.agora() >= venceEm) {
      perder();
      mudar({ fase: FASE_DO_PROJETOR.SEM_CONEXAO });
    }
    return ESPERAS_DE_ERRO[Math.min(erros, ESPERAS_DE_ERRO.length - 1)];
  }

  /* ---------- o mandato ---------- */

  /* Uma chamada por vez. O mandato só é o mesmo de antes se a resposta chegou com o anterior ainda valendo: passado disso,
     outro aparelho pode ter gravado no meio, e a comparação com o último envio não vale mais. */
  function renovar() {
    const vez = filaDoMandato.then(async () => {
      if (desligado || parado) return null;
      const pedidoEm = relogio.agora();
      const r = await tr.rpc("assumir_projetor", corpoDaRpc("assumir_projetor", salaId, aparelho, versaoAlgoritmo));
      if (desligado || parado) return null;
      if (r?.mandato !== true) {
        perder();
        mudar({ fase: FASE_DO_PROJETOR.RESERVA, contas: [], semImagem: false });
        return { mandato: false, venceEm: instante(r?.venceEm) };
      }
      if (!temMandato || relogio.agora() >= venceEm) {
        perder();
        geracao += 1;
        lidas.clear(); // outro aparelho pode ter gravado no meio
      }
      temMandato = true;
      venceEm = pedidoEm + MANDATO_MS;
      mudar({ fase: FASE_DO_PROJETOR.CONDUZINDO });
      return { mandato: true, versao: Number(r.versaoCanonica) };
    });
    filaDoMandato = vez.catch(() => {});
    return vez;
  }

  async function pulso() {
    if (desligado || parado) return;
    let ms = RENOVAR_MS;
    try {
      const r = await renovar();
      if (desligado || parado) return;
      errosDoPulso = 0;
      if (epocaDoCanal === null) ouvirBanco(minhaEpoca);
      if (r?.mandato) {
        if (r.versao !== versaoVista) pedir();
      } else if (r?.venceEm) {
        // De reserva: tenta logo depois de o mandato do outro vencer (o relógio do banco pode não bater com o daqui).
        ms = Math.min(RENOVAR_MS, Math.max(1_000, r.venceEm - relogio.agora() + 250));
      }
    } catch (e) {
      if (desligado) return;
      if (e?.codigo === RECUSAS.SEM_PERMISSAO) { parar(null); return; } // deixou de ser Mestre
      const espera = tratar(e, errosDoPulso++);
      if (espera === null) return;
      ms = Math.min(temMandato ? RENOVAR_MS : ESPERA_MAPA_DESLIGADO_MS, espera);
    }
    cancelarPulso = relogio.depois(pulso, ms);
  }

  /* ---------- o gatilho ---------- */

  /** Pede um ciclo. A janela é fixa a partir do primeiro pedido, para uma mudança atrás da outra não adiar sem fim. */
  function pedir({ tudo = false, em = JUNTAR_MS } = {}) {
    if (desligado || parado) return;
    if (tudo) pisosFeitos.clear();
    sujo = true;
    if (cancelarJanela || rodando || !temMandato || !local) return;
    cancelarJanela = relogio.depois(() => { cancelarJanela = null; rodar(); }, em);
  }

  async function rodar() {
    if (rodando || desligado || parado || !temMandato || !local) return;
    rodando = true;
    sujo = false;
    let em = JUNTAR_MS;
    try {
      const r = await ciclo();
      errosDoCiclo = 0;
      if (r === "velha") {
        velhasSeguidas += 1;
        sujo = true;
        if (velhasSeguidas > 3) em = 500;
      } else velhasSeguidas = 0;
    } catch (e) {
      if (!desligado) {
        // Sem Permissão ao gravar é o mandato que se foi. A renovação diz se ainda é Mestre.
        if (e?.codigo === RECUSAS.SEM_PERMISSAO) perder();
        else {
          console.warn("[sala] projetor", e?.codigo ?? e?.message ?? e);
          em = tratar(e, errosDoCiclo++);
        }
        sujo = true;
      }
    } finally {
      rodando = false;
      if (sujo && em !== null) pedir({ em });
    }
  }

  function aoMudarTabela(tabela) {
    if (!temMandato && (tabela === "sala_delegacoes" || tabela === "sala_membros")) lerParaPrevia();
    pedir();
  }

  /* O aparelho de reserva não roda o ciclo, e a Prévia dele precisa das delegações mesmo assim. */
  function lerParaPrevia() {
    lerDelegacoes(tr, salaId).then((delegacoes) => mudar({ delegacoes })).catch(() => {});
  }

  async function ouvirBanco(ep) {
    if (desligado || parado || epocaDoCanal === ep) return;
    epocaDoCanal = ep;
    const velho = sairDoCanal;
    sairDoCanal = null;
    velho?.();
    try {
      // A cada (re)entrada, o que mudou com o canal fora não chega como evento.
      const sair = await transporte.ouvir(`sala:${salaId}:p:${conta}:${ep}`, TABELAS_DO_PROJETOR, salaId, aoMudarTabela, () => pedir());
      if (desligado || parado || epocaDoCanal !== ep) sair();
      else sairDoCanal = sair;
    } catch {
      if (epocaDoCanal === ep) epocaDoCanal = null; // a renovação segue comparando a versão, e o próximo ciclo tenta de novo
    }
  }

  /* ---------- a memória ---------- */

  /* Lê do banco a de quem ainda não foi lida nesta época. ⚠ Sempre DEPOIS de `lerCanonico`: se o corte cair no meio, a memória já
     vem cortada, e a gravação volta com Vista Velha. */
  async function carregarMemorias(participantes) {
    const faltam = participantes.filter((p) => lidas.get(p.participante.conta) !== p.epoca);
    if (!faltam.length) return;
    const epocas = new Map(faltam.map((p) => [p.participante.conta, p.epoca]));
    const linhas = await tr.ler("sala_memorias", "conta,cena_id,piso,memoria,portas,propria",
      { igual: { sala_id: salaId }, em: { conta: [...epocas.keys()] }, ordem: "id" });
    for (const k of [...memorias.keys()]) if (epocas.has(JSON.parse(k)[0])) memorias.delete(k);
    for (const l of linhas) memorias.set(chaveDaMemoria(l.conta, l.cena_id, l.piso), { memoria: l.memoria, portas: l.portas ?? [], propria: l.propria });
    for (const [c, ep] of epocas) lidas.set(c, ep);
  }

  /* Quem saiu e o piso que saiu da cena não ocupam lugar aqui. No banco quem apaga é o banco. */
  function podarMemorias(participantes, cenas) {
    const contas = new Set(participantes.map((p) => p.participante.conta));
    const pisos = new Set(cenas.flatMap((c) => c.cena.pisos.map((piso) => chaveDe(c.id, piso.id))));
    for (const k of [...memorias.keys()]) {
      const [c, cenaId, piso] = JSON.parse(k);
      if (!contas.has(c) || !pisos.has(chaveDe(cenaId, piso))) memorias.delete(k);
    }
    for (const c of [...lidas.keys()]) if (!contas.has(c)) lidas.delete(c);
  }

  /* ---------- o ciclo ---------- */

  async function gradesDosPisos(cenas) {
    const shas = new Set();
    for (const c of cenas) for (const piso of c.cena.pisos) {
      const midia = mapaDoPiso(piso)?.midia;
      if (midia && !manifestos.has(midia)) shas.add(midia);
    }
    if (shas.size) {
      const lidos = await lerManifestos([...shas]).catch(() => ({}));
      for (const [sha, m] of Object.entries(lidos ?? {})) if (m) manifestos.set(sha, m);
    }
    return (piso) => {
      const mapa = mapaDoPiso(piso);
      return mapa?.midia ? gradeDaMidia(mapa, manifestos.get(mapa.midia)) : null;
    };
  }

  /* As entradas de cada cena e piso. Piso com a mesma entrada do último ciclo gravado não é calculado de novo. */
  function montarPisos(leitura, participantes, gradeDo, daMascara) {
    const encontro = encontroDoBanco(leitura.documento, leitura.resumos);
    const chave = chaveDosTokens(leitura.tokens);
    const versaoDoToken = new Map(leitura.tokens.map((t) => [t.combatente, Number(t.versao)]));
    const horaDoResumo = new Map(leitura.resumos.map((r) => [r.combatente, r.atualizado_em]));
    const marcas = (ids) => ids.map((id) => [id, versaoDoToken.get(id) ?? null, horaDoResumo.get(id) ?? null]);
    const sentidos = Object.fromEntries(Object.entries(local.espacos ?? {}).map(([id, e]) => [id, e?.sentidosM ?? null]));
    const opcoes = { ...opcoesDaVista(leitura.documento), regrasDeMovimento: regrasDeMovimentoDaMesa(leitura.documento), versaoAlgoritmo };
    const paraOnde = levados() ?? {};
    const pisos = [];
    for (const { id: cenaId, versao, cena } of leitura.cenas) {
      for (const piso of cena.pisos) {
        const tokensDoPiso = tokensDoMapa({ encontro, chave, cena, pisoId: piso.id, resumos: local.resumos, espacos: local.espacos });
        const grade = gradeDo(piso);
        const nevoa = leitura.nevoas.get(chaveDe(cenaId, piso.id)) ?? null;
        const { cena: _cena, tokens, ...resto } = canonicoDaPrevia({
          cena, cenaId, piso: piso.id, encontro, tokensDoPiso, resumos: local.resumos, sentidos, sala: { delegacoes: leitura.delegacoes },
        });
        const canonico = {
          ...resto,
          tokens: tokens.map((t) => ({ ...t, retrato: local.retratos?.[t.id] ?? null })),
          ...(grade ? { blocos: { x: grade.x, y: grade.y, pxPorBloco: grade.pxPorBloco, colunas: grade.colunas, linhas: grade.linhas } } : {}),
        };
        const levadosAqui = new Set(Object.entries(paraOnde)
          .filter(([, onde]) => (onde ?? []).some((o) => o?.cenaId === cenaId && o?.piso === piso.id)).map(([c]) => c));
        const assinatura = JSON.stringify([
          versao, nevoa?.versao ?? 0, canonico, marcas(tokens.map((t) => t.id)), opcoes, [...levadosAqui],
          participantes.map((p) => [p.participante.conta, p.participante.papel, p.epoca]), daMascara,
        ]);
        const onde = chaveDe(cenaId, piso.id);
        pisos.push({
          onde, cenaId, cena, versao, piso: piso.id, grade, nevoa, canonico, opcoes, levadosAqui, assinatura, marcas,
          feito: pisosFeitos.get(onde) === assinatura, vazio: !tokens.length && !levadosAqui.size,
          semImagem: !grade && !!mapaDoPiso(piso)?.midia && (tokens.length > 0 || levadosAqui.size > 0),
        });
      }
    }
    return pisos;
  }

  /* Os grupos do Worker: por piso, os que o Mestre levou para lá separados dos outros (a opção é do lote inteiro). */
  function montarPedido(pisos, participantes, cenas) {
    const grupos = [];
    const donos = [];
    for (const p of pisos) {
      if (p.feito || p.vazio) continue;
      for (const levado of [false, true]) {
        const quem = participantes.filter((x) => p.levadosAqui.has(x.participante.conta) === levado);
        if (!quem.length) continue;
        const mems = {};
        const antes = {};
        const proprias = {};
        for (const x of quem) {
          const m = memorias.get(chaveDaMemoria(x.participante.conta, p.cenaId, p.piso));
          if (!m) continue;
          mems[x.participante.conta] = m.memoria;
          antes[x.participante.conta] = { portas: m.portas };
          proprias[x.participante.conta] = m.propria;
        }
        grupos.push({
          cenaId: p.cenaId, nevoa: p.nevoa ? p.onde : null, canonico: p.canonico, participantes: quem.map((x) => x.participante),
          opcoes: { ...p.opcoes, levado }, memorias: mems, anteriores: antes, proprias,
        });
        donos.push(p);
      }
    }
    return {
      donos,
      pedido: {
        grupos,
        vivas: cenas.map((c) => c.id),
        cenas: [...new Map(donos.map((p) => [p.cenaId, { cenaId: p.cenaId, versao: p.versao, cena: p.cena }])).values()],
        nevoas: [...new Map(donos.filter((p) => p.nevoa).map((p) => [p.onde, { chave: p.onde, ...p.nevoa }])).values()],
      },
    };
  }

  /* O item pronto para gravar, ou a razão de não ir. */
  async function prepararItem(p, piso, { vista, propria = null }) {
    let v = vista;
    let daMascara = null;
    v = { ...v, blocos: blocosDaImagem(v.blocos, piso.grade) };
    const contexto = { salaId, conta: p.participante.conta, epoca: p.epoca, papel: p.participante.papel, cena: piso.cena, piso: piso.piso, grade: piso.grade, vista: v };
    if (mascara?.preparar && v.area) {
      const m = await mascara.preparar(contexto);
      daMascara = m?.assinatura ?? null;
      const permitidos = new Set(v.blocos);
      v = {
        ...v,
        ...(Array.isArray(m?.blocos) ? { blocos: m.blocos.filter((b) => permitidos.has(b)) } : {}),
        ...(ehObjeto(m?.area) ? { area: m.area } : {}),
      };
    }
    // As portas da projeção, e não as que a máscara devolveu: é delas que o próximo cálculo parte.
    const lembranca = vista.area ? { portas: vista.area.elementos?.portas ?? [], propria } : null;
    const item = normalizarLoteDeVistas([{ conta: p.participante.conta, cenaId: piso.cenaId, piso: piso.piso, epoca: p.epoca, ...v, lembranca }])?.[0];
    if (!item) return { falha: "calculo" };
    if (!cabeNoBanco(item) || (item.lembranca && bytesNoBanco(item.lembranca.portas) > TETO_DAS_PORTAS)) return { falha: "acima" };
    // A própria só passa do teto muito picotada. Sem ela a conta segue com a vista, e esquece tudo se perder o que via pelos outros.
    if (item.lembranca && !propriaCabe(item.lembranca.propria)) item.lembranca.propria = null;
    return {
      item, contexto,
      chave: chaveDe(p.participante.conta, piso.cenaId, piso.piso),
      memoria: chaveDaMemoria(p.participante.conta, piso.cenaId, piso.piso),
      // Esconder e Mostrar na mesma janela zera a linha no banco e deixa o item igual: a versão do token e a hora do resumo
      // (visão, nome, faixa) entram na conta para a linha voltar.
      assinatura: JSON.stringify([p.participante.papel, item, piso.marcas(item.tokens.map((t) => t.combatenteId)), daMascara]),
    };
  }

  async function ciclo() {
    const mandato = await renovar();
    if (!mandato?.mandato) return null;
    // ⚠ A versão que vai a `gravar_vistas` é ESTA, pedida antes de ler. Uma renovação no meio do ciclo não a troca.
    const { versao } = mandato;
    const g = geracao;
    versaoVista = versao;
    const leitura = await lerCanonico(tr, salaId, guardado);
    if (desligado) return null;
    const participantes = participantesDoBanco(leitura.membros, leitura.memorias);
    mudar({ delegacoes: leitura.delegacoes });
    const eu = leitura.membros.find((m) => m.conta === conta);
    if (eu) minhaEpoca = Number(eu.epoca_vista) || 0;
    ouvirBanco(minhaEpoca);
    if (!leitura.documento) return null;
    await carregarMemorias(participantes);
    podarMemorias(participantes, leitura.cenas);
    const daMascara = mascara?.ciclo?.({ documento: leitura.documento, contas: participantes.map((p) => p.participante.conta), cenas: leitura.cenas }) ?? null;
    const pisos = montarPisos(leitura, participantes, await gradesDosPisos(leitura.cenas), daMascara);
    mudar({ semImagem: pisos.some((p) => p.semImagem) });
    const aFazer = pisos.filter((p) => !p.feito);
    if (!aFazer.length || !participantes.length) { mudar({ contas: [] }); return "feito"; }

    const { pedido, donos } = montarPedido(pisos, participantes, leitura.cenas);
    const { vistas, ms } = pedido.grupos.length ? await calculo.calcular(pedido) : { vistas: [], ms: 0 };
    if (desligado) return null;
    const porPiso = new Map(aFazer.map((p) => [p.onde, new Map()]));
    vistas.forEach((lista, i) => { for (const x of lista) if (x.vista) porPiso.get(donos[i].onde).set(x.conta, x); });

    // Todas as contas e pisos juntos: a máscara pode esperar por cada um, e as esperas não podem somar.
    const preparados = await Promise.all(participantes.map((p) => Promise.all(aFazer.map(async (piso) => {
      const calculada = piso.vazio ? { vista: { area: null, tokens: [], blocos: [] } } : porPiso.get(piso.onde).get(p.participante.conta);
      try {
        return calculada ? await prepararItem(p, piso, calculada) : { falha: "calculo" };
      } catch (e) {
        console.warn("[sala] máscara", e?.codigo ?? e?.message ?? e);
        return { falha: "calculo" };
      }
    }))));
    if (desligado) return null;

    // Tudo ou nada por conta: um piso que falhou segura os outros dela.
    const problemas = new Map();
    const contas = [];
    participantes.forEach((p, i) => {
      const quem = p.participante.conta;
      const falha = preparados[i].find((x) => x.falha)?.falha;
      if (falha) problemas.set(quem, falha);
      else contas.push({ conta: quem, envios: preparados[i].filter((x) => enviados.get(x.chave) !== x.assinatura) });
    });

    let gravadas = 0;
    const aceitar = (envios) => {
      for (const e of envios) {
        if (g === geracao) enviados.set(e.chave, e.assinatura);
        if (e.item.lembranca) memorias.set(e.memoria, { memoria: e.item.area.memoria, ...e.item.lembranca });
        // Com o mandato perdido no meio, a máscara já largou tudo, e o ciclo seguinte grava de novo.
        if (g !== geracao || !temMandato) continue;
        try { mascara?.gravada?.({ ...e.contexto, item: e.item }); } catch (x) { console.warn("[sala] máscara", x?.message ?? x); }
      }
    };
    const gravar = async (partes) => {
      const envios = partes.flatMap((c) => c.envios);
      let r;
      try {
        r = await tr.rpc("gravar_vistas", corpoDaRpc("gravar_vistas", salaId, aparelho, versao, envios.map((e) => e.item)));
      } catch (e) {
        // Um item que o banco recusa derruba o lote: cada conta vai sozinha, e só a dele fica de fora.
        if (e?.codigo === "Operação Grande Demais" || e?.codigo === "Operação Inválida") {
          if (partes.length === 1) { problemas.set(partes[0].conta, e.codigo === "Operação Inválida" ? "calculo" : "acima"); return; }
          for (const c of partes) await gravar([c]);
          return;
        }
        // Sem resposta não se sabe se gravou: o que foi comparado antes não vale mais.
        if (e?.rede) for (const x of envios) { enviados.delete(x.chave); lidas.delete(x.item.conta); }
        throw e;
      }
      const recusadas = new Set((r?.recusadas ?? []).map((x) => x.conta));
      for (const c of recusadas) problemas.set(c, "epoca");
      aceitar(envios.filter((e) => !recusadas.has(e.item.conta)));
      gravadas += Number(r?.gravadas) || 0;
    };
    try {
      for (const lote of dividirEmLotes(contas.filter((c) => c.envios.length))) {
        await gravar(lote);
        if (desligado) return null;
      }
    } catch (e) {
      if (e?.codigo === RECUSAS.VISTA_VELHA) return "velha";
      throw e;
    }

    // Um mandato novo no meio do ciclo: a comparação foi com o que outro aparelho pode ter trocado. Faz de novo.
    if (g !== geracao) return "velha";
    const semProblema = participantes.every((p) => !problemas.has(p.participante.conta));
    if (semProblema) for (const p of aFazer) pisosFeitos.set(p.onde, p.assinatura);
    const nomes = new Map(participantes.map((p) => [p.participante.conta, p.rotulo]));
    medida = { versao, ms: Math.round(ms * 10) / 10, gravadas };
    mudar({
      contas: [...problemas].filter(([, porque]) => porque !== "epoca").map(([c, porque]) => ({
        conta: c, nome: nomes.get(c) ?? "Participante", aviso: porque === "acima" ? AVISOS_DO_PROJETOR.ACIMA : AVISOS_DO_PROJETOR.FALHOU,
      })),
    });
    return [...problemas.values()].includes("epoca") ? "velha" : "feito";
  }

  /* ---------- a ligação ---------- */

  /** O que a tela do Mestre sabe e o banco não: `localDoEstado(...)`, mais `retratos` (`{ [id]: sha }`) quando houver. */
  function receber(novo) {
    if (desligado || !novo) return;
    const assinatura = JSON.stringify([novo.espacos, novo.resumos, novo.retratos ?? null]);
    if (local && assinatura === assinaturaLocal) return;
    local = novo;
    assinaturaLocal = assinatura;
    pedir();
  }

  esquecerProjetor(salaId, armazem);
  mascara?.ligar?.({ relogio, aoMudar: (aviso) => mudar({ aviso }) });
  ouvirBanco(minhaEpoca);
  lerParaPrevia();
  pulso();

  return {
    aparelho,
    receber,
    pedir,
    ler: () => retrato,
    medida: () => medida,
    ouvir(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    desligar() {
      if (desligado) return;
      cancelarJanela?.();
      cancelarPulso?.();
      sairDoCanal?.();
      desligado = true;
      ouvintes.clear();
      mascara?.desligar?.();
      calculo.desligar();
    },
  };
}

/* ============================================================ */
/* O LADO DO JOGADOR                                             */
/* ============================================================ */

/**
 * Sem Mestre na Sala a vista não anda: o mapa do jogador mostra `AVISOS_DO_PROJETOR.SEM_MESTRE` (seção 4.9). Só os Mestres
 * leem `sala_projetor`, então o jogador sabe pela presença. `retrato` é o do cliente da Sala.
 */
export function semMestre(retrato) {
  if (retrato?.fase !== "pronta") return false;
  return !(retrato.online ?? []).some((c) => {
    const m = retrato.membros?.[c];
    return m?.papel === "mestre" && !m.removido_em;
  });
}

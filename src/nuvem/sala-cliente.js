/* O CLIENTE DE UMA SALA (Encontro Unificado, etapa 7b, 2026-11-18).

   Uma Sala aberta no aparelho: o retrato do que a RLS deixa esta conta ler, o tempo real, quem está online e as
   escritas com conferência de versão. Não sabe nada de React nem do Encontro: o espelho do jogador (sala-espelho.js),
   o do Mestre (sala-encontro.js) e as telas leem daqui.

   ⚠ O QUE A REDE NÃO MANDA. Nenhum DELETE sai do banco (salas.sql, item 8), e quando uma linha deixa de passar pela RLS
   (a criatura ficou Oculta, o colega tirou o compartilhamento, o papel mudou) o assinante não recebe nada. O sinal é a
   `versao` de `sala_estado`: subiu, o cliente RELÊ resumos, fichas, compartilhamentos e membros e TROCA o retrato (não
   mescla), para a linha que sumiu sumir daqui também. Toda (re)inscrição no canal também relê tudo, que é o que cobre
   o buraco de uma queda de conexão.

   ⚠ O CACHE LOCAL usa a chave `sala_cache_v1:<id>`, fora de `fm_` e `afty_`: o nuvem-sync.js intercepta o `setItem` e
   mandaria para a nuvem PESSOAL o que é da Sala (a ficha de outra pessoa, a criatura do Mestre). Ele só volta à tela depois de
   conferidas a conta, o papel e a época: outra conta no mesmo aparelho, ou a perda que veio com ele fechado, começa do zero.

   ⚠ QUEM PERDE O ACESSO NÃO FICA COM O QUE JÁ LEU (VTT, T-68). A releitura troca tudo, menos o Registro, que só cresce:
   quem deixa de ser Mestre o solta inteiro e lê de novo. Quem é removido fica sem retrato, sem cache e fora do canal.

   ⚠ TROCAR DE CONTA NÃO É PERDER O ACESSO. O aparelho guarda uma sessão só, e outra aba a troca por baixo desta: o que a outra
   conta lê, ou não lê, não diz nada da de antes. O cliente é da conta com que abriu, para quando ela muda, e só apaga o que é dela.

   ⚠ A ESCRITA COM VERSÃO. `gravarParte(combatente, parte, transformar)` lê a versão que conhece, aplica `transformar`
   sobre os dados dela e grava com a versão esperada. "Versão Mudou" relê a linha e aplica `transformar` de novo, sobre
   a versão nova. Quem chama passa uma TRANSFORMAÇÃO (a diferença da edição), nunca o estado inteiro, e é isso que faz
   uma mudança simultânea não apagar a outra. As escritas de uma mesma parte vão em fila. */

import * as rede from "./sala-rede";

export const FASE = Object.freeze({
  CONECTANDO: "conectando",
  PRONTA: "pronta",
  SEM_CONEXAO: "semConexao",
  FECHADA: "fechada",
  REMOVIDO: "removido",
  ERRO: "erro",
});

const TABELAS_DO_CANAL = [
  "sala_membros", "sala_estado", "sala_ordem_mestre", "sala_resumos", "sala_fichas",
  "sala_compartilhamentos", "sala_operacoes", "sala_operacoes_publicas",
];
/* A Vida, o PE e a Alma escondidos (2026-12-23). O site sobe antes do SQL: a tabela só entra no canal depois de lida, porque um
   canal com tabela que não existe não recebe evento de NENHUMA. */
const TABELA_DOS_VITAIS = "sala_vitais";
const TABELA_AUSENTE = ["PGRST205", "42P01"]; // o PostgREST e o Postgres dizendo que a tabela não existe
export const CHAVE_CACHE = (salaId) => `sala_cache_v1:${salaId}`;
const TENTATIVAS_DE_VERSAO = 6;
/* Quanto esperar a cada falha de rede numa escrita, antes de desistir (uns 2 minutos no total). */
const ESPERAS_DE_REDE = [1000, 2000, 4000, 8000, 15000, 30000, 60000];

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/* ---------- o que fica no aparelho ---------- */

/* O que está guardado na chave, ou null: nada, texto torto ou sem armazém. */
const lerGuardado = (armazem, chave) => { try { return JSON.parse(armazem?.getItem(chave) ?? "null"); } catch { return null; } };
function gravarGuardado(armazem, chave, valor) {
  try { if (valor) armazem?.setItem(chave, JSON.stringify(valor)); else armazem?.removeItem(chave); } catch { /* sem armazém */ }
}

/* As contas que conduzem a Sala por este aparelho (`:mestres`). A memória do projetor e os retratos enviados não dizem de quem são. */
const mestresDaqui = (salaId, armazem) => {
  const contas = lerGuardado(armazem, `${CHAVE_CACHE(salaId)}:mestres`);
  return Array.isArray(contas) ? contas : [];
};
function anotarMestre(salaId, conta, armazem) {
  const contas = mestresDaqui(salaId, armazem);
  if (!contas.includes(conta)) gravarGuardado(armazem, `${CHAVE_CACHE(salaId)}:mestres`, [...contas, conta]);
}
/* O aparelho que vem do site de antes não tem a lista: quem conduzia dele está no retrato guardado. Vale a linha de membro, porque aquele
   site punha a conta de fora por cima do papel do Mestre. */
function anotarODoRetrato(salaId, armazem) {
  const c = lerGuardado(armazem, CHAVE_CACHE(salaId));
  const eu = c?.membros?.[c.eu?.conta];
  if (eu?.papel === "mestre") anotarMestre(salaId, eu.conta, armazem);
}

/**
 * Apaga do aparelho o que `conta` não pode mais ver de uma Sala, e só o que é dela: outra conta do mesmo aparelho não perdeu nada.
 * Sem `tudo`, o que só um Mestre guarda: o lance em voo (que leva o documento inteiro), a memória do projetor e os retratos
 * enviados. Com `tudo`, quem saiu da Sala: o retrato e a vista também. O que não diz de quem é sai. As macros (`:macros`) ficam:
 * o Finalizado não as leva, e a cópia daqui pode ser a única.
 */
export function esquecerNoAparelho(salaId, { conta, tudo = false, armazem = globalThis.localStorage } = {}) {
  if (!conta) return;
  const chave = CHAVE_CACHE(salaId);
  const dela = (dono) => !dono || dono === conta;
  const fila = lerGuardado(armazem, `${chave}:fila`);
  const deOutras = Object.entries(ehObjeto(fila?.itens) ? fila.itens : {}).filter(([, item]) => !dela(item?.conta));
  gravarGuardado(armazem, `${chave}:fila`, deOutras.length ? { ...fila, itens: Object.fromEntries(deOutras) } : null);
  // A memória do projetor e os retratos servem a todo Mestre que conduz daqui, e saem com o último.
  anotarODoRetrato(salaId, armazem);
  const mestres = mestresDaqui(salaId, armazem).filter((c) => c !== conta);
  gravarGuardado(armazem, `${chave}:mestres`, mestres.length ? mestres : null);
  if (!mestres.length) for (const parte of [":projetor", ":retratos"]) gravarGuardado(armazem, chave + parte, null);
  if (!tudo) return;
  if (dela(lerGuardado(armazem, chave)?.eu?.conta)) gravarGuardado(armazem, chave, null);
  if (dela(lerGuardado(armazem, `${chave}:vista`)?.conta)) gravarGuardado(armazem, `${chave}:vista`, null);
}

/** O que a conta do retrato perdeu sai do aparelho: tudo, se foi removida, e o que só um Mestre guarda, se não é (ou deixou de ser) um. */
export function esquecerOPerdido({ salaId, fase, eu }, armazem = globalThis.localStorage) {
  if (fase === FASE.REMOVIDO) esquecerNoAparelho(salaId, { conta: eu?.conta, tudo: true, armazem });
  else if (eu?.papel && eu.papel !== "mestre") esquecerNoAparelho(salaId, { conta: eu.conta, armazem });
}

/* Texto estável (chaves em ordem) para dizer se dois dados são o mesmo, venha o objeto de onde vier. */
export function estavel(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map(estavel).join(",")}]`;
  return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${estavel(v[k])}`).join(",")}}`;
}

/**
 * As contas que estão no Presence, uma vez cada, em ordem. A chave do Presence é a conta (`presence.key` no canal), então duas
 * abas da mesma conta são duas entradas debaixo da MESMA chave: a conta segue presente enquanto sobrar uma, e some quando a
 * última sai. Chave sem entrada nenhuma não conta.
 */
export const contasDoPresence = (estado) =>
  Object.entries(estado ?? {}).filter(([, metas]) => Array.isArray(metas) && metas.length > 0).map(([conta]) => conta).sort();

/* As Notas do Narrador da criatura 2.5.2 chegam numa linha à parte (`parte` = "mestre"), que o banco separa da ficha e
   que só Mestre lê (supabase/salas.sql). Aqui elas voltam para dentro da ficha. */
export function comNotasDoMestre(partes) {
  const notas = partes?.mestre?.dados?.narratorNotes;
  const dados = partes?.ficha?.dados;
  if (typeof notas !== "string" || !dados || (dados.narratorNotes ?? "") === notas) return partes;
  return { ...partes, ficha: { ...partes.ficha, dados: { ...dados, narratorNotes: notas } } };
}

/** As linhas de `recuperar_encontro` por combatente, com as notas já dentro da ficha: `{ fichas, sessoes }`, só os `dados`. */
export function partesRecuperadas(linhas) {
  const porComb = {};
  for (const f of Array.isArray(linhas) ? linhas : []) if (f?.combatente) (porComb[f.combatente] ??= {})[f.parte] = f;
  const fichas = {};
  const sessoes = {};
  for (const [id, partes] of Object.entries(porComb)) {
    const { ficha, sessao } = comNotasDoMestre(partes);
    if (ficha) fichas[id] = ficha.dados;
    if (sessao) sessoes[id] = sessao.dados;
  }
  return { fichas, sessoes };
}

const porChave = (linhas, chave) => Object.fromEntries(linhas.map((l) => [l[chave], l]));
/* Quem está na Sala, mais a própria linha, que diz se esta conta foi removida. */
const membrosDaSala = (linhas, conta) => porChave(linhas.filter((m) => !m.removido_em || m.conta === conta), "conta");
const maiorSeq = (mapa) => Object.keys(mapa ?? {}).reduce((m, k) => Math.max(m, Number(k) || 0), 0);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- o retrato ---------- */

function retratoVazio(salaId) {
  return {
    salaId,
    fase: FASE.CONECTANDO,
    erro: null,
    eu: null,            // { conta, papel, nome }
    sala: null,          // a linha de `salas`, sem o senha_hash
    membros: {},         // conta -> linha
    estado: null,        // a linha de `sala_estado`
    ordem: null,         // a linha de `sala_ordem_mestre` (só Mestre)
    resumos: {},         // combatente -> linha
    vitais: null,        // combatente -> linha de `sala_vitais` (só do dono e dos Mestres), ou null: o banco ainda não a tem
    fichas: {},          // combatente -> { ficha?: linha, sessao?: linha }
    compartilhamentos: [],
    operacoes: {},       // seq -> linha completa (o que esta conta lê)
    publicas: {},        // seq -> linha pública
    online: [],          // contas no Presence
    recebidasAoVivo: {}, // seq -> true: as completas que chegaram pelo tempo real (o Encontro Finalizado usa)
  };
}

/* ---------- a escrita com versão ---------- */

/**
 * O laço de toda escrita de ficha e sessão, separado do cliente para o assert provar o conflito sem rede de verdade.
 * `transformar(dadosDeAgora | null) -> novos | null` (null ou o mesmo texto: nada a gravar). "Versão Mudou" relê a linha e
 * aplica `transformar` de novo sobre a versão nova. Sem rede, espera e tenta de novo, conferindo antes se a gravação que
 * parecia perdida chegou ao banco (a linha de agora é a nossa): sem isso a mudança relativa entraria duas vezes.
 * Devolve `{ ok, dados, versao, mudou }`.
 */
export async function gravarComVersao({ lerAtual, guardar, esquecer, gravar, lerLinha, conta, rotulo = "", esperar = espera }, transformar) {
  let falhasDeRede = 0;
  const ehNossa = (linha, novos) => !!linha && linha.atualizado_por === conta && estavel(linha.dados) === estavel(novos);
  for (let i = 0; i < TENTATIVAS_DE_VERSAO; i++) {
    const atual = lerAtual();
    const novos = transformar(atual?.dados ?? null);
    if (novos == null || (atual && estavel(novos) === estavel(atual.dados))) {
      return { ok: true, dados: atual?.dados ?? null, versao: atual?.versao ?? 0, mudou: false };
    }
    try {
      const versao = await gravar(novos, atual?.versao ?? 0);
      guardar({ ...(atual ?? {}), dados: novos, versao, atualizado_por: conta });
      return { ok: true, dados: novos, versao, mudou: true };
    } catch (e) {
      if (e?.rede && falhasDeRede < ESPERAS_DE_REDE.length) {
        // Sem rede: a volta não conta como conflito.
        await esperar(ESPERAS_DE_REDE[falhasDeRede++]);
        i -= 1;
        const linha = await lerLinha().catch(() => null);
        if (linha) guardar(linha);
        if (ehNossa(linha, novos)) return { ok: true, dados: linha.dados, versao: linha.versao, mudou: true };
        continue;
      }
      if (e?.codigo !== "Versão Mudou") throw e;
      console.info("[sala] versão mudou, relendo", rotulo);
      const linha = await lerLinha();
      if (ehNossa(linha, novos)) { guardar(linha); return { ok: true, dados: linha.dados, versao: linha.versao, mudou: true }; }
      if (linha) guardar(linha);
      else esquecer();
      await esperar(40 * (i + 1));
    }
  }
  throw new rede.ErroDaSala("Versão Mudou");
}

/* ---------- o cliente ---------- */

/**
 * Abre a Sala `salaId` com a conta logada. `aoFechar` roda uma vez quando a Sala fecha com o cliente aberto (o Encontro
 * Finalizado de quem estava presente).
 */
export function abrirCliente(salaId, { armazem = globalThis.localStorage, aoFechar = null } = {}) {
  let r = retratoVazio(salaId);
  let versaoDaTela = 0;
  const ouvintes = new Set();
  let canal = null;
  let sb = null;
  let conta = null;   // a da sessão com que este cliente abriu
  let largarConta = null;
  let acabou = false; // a conta saiu da Sala, ou outra entrou no aparelho: este cliente não volta
  let fechado = false;
  let relendo = null;
  let releituraPedida = false;
  let tentativasDeCanal = 0;
  let timerCanal = null;
  let avisouFechada = false;
  const filas = new Map();
  let temVitais = false;        // o banco já respondeu a tabela dos vitais
  let canalComVitais = false;   // e o canal de agora a escuta

  function definir(proximo) {
    r = proximo;
    versaoDaTela += 1;
    for (const fn of [...ouvintes]) { try { fn(); } catch { /* tela que quebrou não para as outras */ } }
    gravarCache();
  }
  const mudar = (fn) => definir(fn(r));

  /* O cache guarda o que a tela mostra enquanto a rede não volta. Só leitura: nada sai dele para o banco. */
  let timerCache = null;
  function gravarCache() {
    clearTimeout(timerCache);
    if (!r.eu?.papel || acabou) return;
    timerCache = setTimeout(() => {
      try {
        const { recebidasAoVivo: _v, ...resto } = r;
        armazem?.setItem(CHAVE_CACHE(salaId), JSON.stringify({ ...resto, fase: undefined, erro: undefined, online: [] }));
      } catch { /* cota cheia: o cache é só conforto */ }
    }, 400);
  }
  function lerCache() {
    const c = lerGuardado(armazem, CHAVE_CACHE(salaId)); // quebrado, ou de outra conta: começa do zero
    if (ehObjeto(c) && c.salaId === salaId && c.eu?.conta === conta) r = { ...retratoVazio(salaId), ...c, fase: FASE.CONECTANDO, online: [] };
  }

  /* ---------- o fim: a conta perdeu a Sala, ou o aparelho trocou de conta ---------- */

  function encerrar(fim) {
    if (acabou) return;
    acabou = true;
    const velho = canal;
    canal = null;
    clearTimeout(timerCanal);
    clearTimeout(timerCache);
    definir({ ...retratoVazio(salaId), ...fim });
    if (velho) Promise.resolve(sb.removeChannel(velho)).catch(() => {});
  }
  /* A conta saiu da Sala: o que o aparelho tinha dela sai do retrato e do guardado, e o canal fecha. */
  function esvaziar() {
    if (acabou) return;
    esquecerNoAparelho(salaId, { conta, tudo: true, armazem });
    encerrar({ eu: { ...r.eu, conta, removido: true }, fase: FASE.REMOVIDO });
  }
  /* Outra conta entrou neste aparelho, ou a daqui saiu. Ninguém perdeu acesso: o guardado fica, com o lance que ainda não saiu, e volta
     com a conta. Parar já importa: dali em diante, o que a tela mandasse iria em nome da outra. */
  function trocarDeConta(agora) {
    encerrar({ fase: FASE.ERRO, erro: agora ? "Conta Trocada, Atualize a Página" : "Conta Necessária" });
  }

  const contaDaSessao = async () => (await sb.auth.getSession()).data?.session?.user?.id ?? null;
  /* O que acabou de ser lido foi lido por esta conta? A linha que falta só diz alguma coisa se foi. */
  async function leuEstaConta() {
    const agora = await contaDaSessao();
    if (!agora) throw new rede.ErroDaSala("Conta Necessária");
    if (agora !== conta) trocarDeConta(agora);
    return !acabou;
  }
  /* A troca feita em outra aba chega como aviso, antes de qualquer leitura. */
  function seguirConta() {
    const escuta = sb.auth.onAuthStateChange?.((evento, sessao) => {
      const agora = sessao?.user?.id ?? null;
      if (agora ? agora !== conta : evento === "SIGNED_OUT") trocarDeConta(agora);
    });
    largarConta = () => escuta?.data?.subscription?.unsubscribe();
    if (fechado) largarConta();
  }

  /* ---------- a leitura inteira ---------- */

  /* null: o banco ainda não tem a tabela, e a Sala segue sem o controle (toda releitura pergunta de novo, porque o SQL pode chegar com a
     aba aberta). undefined: a leitura falhou por outro motivo, e fica o que já se sabia. A falta de rede sobe, como nas outras tabelas. */
  async function lerVitais() {
    try {
      const linhas = await rede.lerTabela(TABELA_DOS_VITAIS, salaId);
      temVitais = true;
      return porChave(linhas, "combatente");
    } catch (e) {
      if (e?.rede) throw e;
      if (TABELA_AUSENTE.includes(String(e?.original?.code ?? ""))) { temVitais = false; return null; }
      console.warn("[sala] vitais", e?.codigo ?? e);
      return undefined;
    }
  }

  async function relerTudo() {
    if (acabou) return undefined;
    if (relendo) { releituraPedida = true; return relendo; }
    relendo = (async () => {
      do {
        releituraPedida = false;
        const leuOrdem = r.eu?.papel === "mestre";
        const [salas, membros, estados, ordens, resumos, fichas, comps, ops, pubs, vitais] = await Promise.all([
          rede.lerTabela("salas", salaId),
          rede.lerTabela("sala_membros", salaId),
          rede.lerTabela("sala_estado", salaId),
          leuOrdem ? rede.lerTabela("sala_ordem_mestre", salaId) : Promise.resolve([]),
          rede.lerTabela("sala_resumos", salaId),
          rede.lerTabela("sala_fichas", salaId),
          rede.lerTabela("sala_compartilhamentos", salaId),
          // O registro só cresce: lê só o que passou da última linha conhecida (a linha pública vale pela visão da hora
          // em que foi escrita, e reler o registro inteiro a cada troca de visão custaria até 10 mil linhas por membro).
          rede.lerTabela("sala_operacoes", salaId, { ordem: "seq", filtro: (q) => q.gt("seq", maiorSeq(r.operacoes)) }),
          rede.lerTabela("sala_operacoes_publicas", salaId, { ordem: "seq", filtro: (q) => q.gt("seq", maiorSeq(r.publicas)) }),
          lerVitais(),
        ]);
        if (!await leuEstaConta()) return; // saiu da Sala, ou outra conta entrou, enquanto lia: o que chegou não vale
        const eu = membros.find((m) => m.conta === r.eu?.conta) ?? null;
        if (eu?.papel === "mestre") anotarMestre(salaId, conta, armazem);
        const rebaixado = leuOrdem && !!eu && eu.papel !== "mestre";
        const porComb = {};
        for (const f of fichas) (porComb[f.combatente] ??= {})[f.parte] = f;
        for (const id of Object.keys(porComb)) porComb[id] = comNotasDoMestre(porComb[id]);
        const sala = salas[0] ?? null;
        // Quem saiu da Sala volta sem os números: esquece o último resumo dele, para publicar de novo mesmo sem nada ter mudado.
        const comResumo = new Set(resumos.map((x) => x.combatente));
        for (const c of ultimosResumos.keys()) if (!comResumo.has(c)) ultimosResumos.delete(c);
        mudar((x) => ({
          ...x,
          sala,
          eu: x.eu ? { ...x.eu, papel: eu?.papel ?? x.eu.papel, removido: !!eu?.removido_em || !eu } : x.eu,
          membros: membrosDaSala(membros, x.eu?.conta),
          estado: estados[0] ?? null,
          ordem: rebaixado ? null : ordens[0] ?? null,
          resumos: porChave(resumos, "combatente"),
          vitais: vitais !== undefined ? vitais : rebaixado ? null : x.vitais,
          fichas: porComb,
          compartilhamentos: comps,
          operacoes: rebaixado ? {} : ops.length ? { ...x.operacoes, ...porChave(ops, "seq") } : x.operacoes,
          recebidasAoVivo: rebaixado ? {} : x.recebidasAoVivo,
          publicas: pubs.length ? { ...x.publicas, ...porChave(pubs, "seq") } : x.publicas,
        }));
        // Promovido a co-Mestre nesta leitura: a ordem completa passa a ser lida, na próxima volta. Rebaixado: a próxima volta lê o
        // que a RLS deixa agora, porque parte desta pode ser de antes de o papel mudar.
        if (rebaixado || (eu?.papel === "mestre" && !leuOrdem)) releituraPedida = true;
      } while (releituraPedida);
      atualizarFase();
      // A tabela dos vitais apareceu com o canal já aberto: ele abre de novo, agora com ela.
      if (canal && temVitais && !canalComVitais && !fechado && !acabou) inscrever().catch(falhaDeRede);
    })().finally(() => { relendo = null; });
    return relendo;
  }

  function atualizarFase() {
    if (acabou) return;
    if (r.eu?.removido) { esvaziar(); return; }
    const fechada = r.sala?.status === "fechada";
    let fase = r.fase;
    if (fechada) fase = FASE.FECHADA;
    else if (canal && r.fase !== FASE.SEM_CONEXAO) fase = FASE.PRONTA;
    if (fase !== r.fase) mudar((x) => ({ ...x, fase }));
    if (fechada && !avisouFechada) {
      avisouFechada = true;
      try { aoFechar?.(api); } catch (e) { console.warn("[sala] fechamento", e); }
    }
  }

  /* ---------- o tempo real ---------- */

  function aoEvento(tabela, p) {
    const n = p.new;
    if (!ehObjeto(n) || n.sala_id !== salaId || acabou) return;
    switch (tabela) {
      case "sala_estado": {
        const antes = r.estado?.versao ?? 0;
        mudar((x) => ({ ...x, estado: n }));
        // A versão subiu: alguma linha pode ter deixado de passar pela RLS. Relê tudo e troca o retrato.
        if (Number(n.versao) > Number(antes)) relerTudo().catch(falhaDeRede);
        else atualizarFase();
        break;
      }
      case "sala_ordem_mestre": mudar((x) => ({ ...x, ordem: n })); break;
      case "sala_membros": {
        mudar((x) => ({ ...x, membros: { ...x.membros, [n.conta]: n } }));
        if (n.conta === r.eu?.conta && n.removido_em) mudar((x) => ({ ...x, eu: { ...x.eu, removido: true } }));
        atualizarFase();
        break;
      }
      case "sala_resumos": mudar((x) => ({ ...x, resumos: { ...x.resumos, [n.combatente]: n } })); break;
      case TABELA_DOS_VITAIS: mudar((x) => ({ ...x, vitais: { ...x.vitais, [n.combatente]: n } })); break;
      case "sala_fichas": {
        const atual = r.fichas[n.combatente]?.[n.parte];
        // O eco da própria gravação (ou um evento atrasado) não volta a versão.
        if (atual && Number(atual.versao) >= Number(n.versao)) break;
        // Acima de 1 MB o evento chega sem os campos grandes: relê a linha.
        if (!ehObjeto(n.dados)) {
          rede.lerParte(salaId, n.combatente, n.parte).then((linha) => { if (linha) guardarParte(linha); }).catch(falhaDeRede);
          break;
        }
        guardarParte(n);
        break;
      }
      case "sala_compartilhamentos":
        mudar((x) => ({ ...x, compartilhamentos: [...x.compartilhamentos.filter((c) => c.id !== n.id), n] }));
        break;
      case "sala_operacoes":
        mudar((x) => ({ ...x, operacoes: { ...x.operacoes, [n.seq]: n }, recebidasAoVivo: { ...x.recebidasAoVivo, [n.seq]: true } }));
        break;
      case "sala_operacoes_publicas": mudar((x) => ({ ...x, publicas: { ...x.publicas, [n.seq]: n } })); break;
      default: break;
    }
  }

  function guardarParte(linha) {
    mudar((x) => {
      const atual = x.fichas[linha.combatente]?.[linha.parte];
      if (atual && Number(atual.versao) > Number(linha.versao)) return x;
      const partes = { ...(x.fichas[linha.combatente] ?? {}), [linha.parte]: linha };
      // A ficha gravada daqui ainda traz as notas: elas valem mais que a linha do Mestre que está na memória.
      if (linha.parte === "ficha" && partes.mestre && typeof linha.dados?.narratorNotes === "string") {
        partes.mestre = { ...partes.mestre, dados: { narratorNotes: linha.dados.narratorNotes } };
      }
      return { ...x, fichas: { ...x.fichas, [linha.combatente]: comNotasDoMestre(partes) } };
    });
  }

  function falhaDeRede(e) {
    if (fechado || acabou) return;
    console.warn("[sala]", e?.codigo ?? e);
    if (e?.rede) mudar((x) => ({ ...x, fase: FASE.SEM_CONEXAO }));
    else if (e?.codigo === "Sala Ausente") esvaziar();
  }

  /* Canal privado `sala:<id>` com as postgres_changes e o Presence juntos: com "Allow public access" desligado todo
     canal é privado, e a política de realtime.messages deixa o membro entrar nele. */
  /* Uma inscrição por vez: a volta da rede, a volta da aba e a espera da reconexão podem chegar juntas, e duas inscrições
     deixariam um canal órfão inscrito. */
  let inscrevendo = null;
  function inscrever() {
    if (!inscrevendo) inscrevendo = inscreverAgora().finally(() => { inscrevendo = null; });
    return inscrevendo;
  }
  async function inscreverAgora() {
    if (fechado) return;
    clearTimeout(timerCanal);
    // O `removeChannel` dispara CLOSED no canal velho. Ele deixa de ser o `canal` ANTES, senão o CLOSED dele agenda uma
    // reinscrição que derruba o canal novo segundos depois (e o seguinte, e assim por diante).
    if (canal) { const velho = canal; canal = null; try { await sb.removeChannel(velho); } catch { /* já caiu */ } }
    await sb.realtime.setAuth();
    if (fechado || acabou) return;
    const c = sb.channel(`sala:${salaId}`, { config: { private: true, presence: { key: r.eu.conta } } });
    canalComVitais = temVitais;
    for (const t of temVitais ? [...TABELAS_DO_CANAL, TABELA_DOS_VITAIS] : TABELAS_DO_CANAL) {
      c.on("postgres_changes", { event: "*", schema: "public", table: t, filter: `sala_id=eq.${salaId}` }, (p) => aoEvento(t, p));
    }
    c.on("presence", { event: "sync" }, () => {
      // O canal velho de uma reinscrição não escreve mais na lista.
      if (fechado || canal !== c) return;
      const online = contasDoPresence(c.presenceState());
      mudar((x) => (x.online.join("|") === online.join("|") ? x : { ...x, online }));
    });
    canal = c;
    c.subscribe(async (status) => {
      if (fechado || canal !== c) return;
      if (status === "SUBSCRIBED") {
        // O canal voltou sozinho (o realtime-js religa o canal na volta do socket): a reinscrição agendada não faz falta.
        clearTimeout(timerCanal);
        tentativasDeCanal = 0;
        try { await c.track({ conta: r.eu.conta, desde: Date.now() }); } catch { /* Presence é só conforto */ }
        mudar((x) => ({ ...x, fase: x.fase === FASE.SEM_CONEXAO || x.fase === FASE.CONECTANDO ? FASE.PRONTA : x.fase }));
        // O que mudou enquanto o canal estava fora não chega como evento.
        relerTudo().catch(falhaDeRede);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        // Fora do canal a lista de presentes é velha: some, e volta com o primeiro `sync` da reinscrição.
        mudar((x) => ({ ...x, online: [], fase: [FASE.FECHADA, FASE.REMOVIDO].includes(x.fase) ? x.fase : FASE.SEM_CONEXAO }));
        if (status === "CLOSED" && fechado) return;
        // RECONEXÃO: de novo, cada vez mais devagar, até 30 s.
        tentativasDeCanal += 1;
        clearTimeout(timerCanal);
        timerCanal = setTimeout(() => { inscrever().catch(falhaDeRede); }, Math.min(30000, 1000 * 2 ** Math.min(5, tentativasDeCanal)));
      }
    });
  }

  const aoVoltarARede = () => { if (r.fase === FASE.SEM_CONEXAO) inscrever().catch(falhaDeRede); };
  /* O aparelho saiu da rede: a lista de presentes já não vale, sem esperar o canal perceber pela batida (dezenas de segundos). */
  const aoSairDaRede = () => {
    if (fechado || ![FASE.PRONTA, FASE.CONECTANDO].includes(r.fase)) return;
    mudar((x) => ({ ...x, online: [], fase: FASE.SEM_CONEXAO }));
  };
  const aoVoltarAVista = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible" && r.fase === FASE.SEM_CONEXAO) aoVoltarARede();
  };

  async function conectar() {
    sb = await rede.cliente();
    if (!sb) throw new rede.ErroDaSala("Nuvem Desligada");
    conta = await contaDaSessao();
    if (!conta) throw new rede.ErroDaSala("Conta Necessária");
    seguirConta();
    anotarODoRetrato(salaId, armazem); // antes que o retrato desta conta vá por cima do dele
    lerCache();
    // O papel e a época vêm da linha de membro, e o guardado só volta à tela depois dela.
    const membros = await rede.lerTabela("sala_membros", salaId);
    if (!await leuEstaConta()) return;
    const eu = membros.find((m) => m.conta === conta);
    if (!eu) throw new rede.ErroDaSala("Sala Ausente");
    if (eu.removido_em) { esvaziar(); return; }
    // A conta perdeu alguma coisa com o aparelho fechado (a época dela andou): o guardado é de antes. O Registro só cresce e fica, menos o
    // de quem deixou de ser Mestre.
    const rebaixado = r.eu?.papel === "mestre" && eu.papel !== "mestre";
    const perdeu = rebaixado || r.membros[conta]?.epoca_vista !== eu.epoca_vista;
    const base = !perdeu ? r : { ...retratoVazio(salaId), ...(rebaixado ? null : { operacoes: r.operacoes, publicas: r.publicas }) };
    definir({ ...base, membros: membrosDaSala(membros, conta), eu: { conta, papel: eu.papel, nome: eu.nome, removido: false } });
    await relerTudo();
    if (typeof window !== "undefined") {
      window.addEventListener("online", aoVoltarARede);
      window.addEventListener("offline", aoSairDaRede);
      document.addEventListener("visibilitychange", aoVoltarAVista);
    }
    if (r.fase !== FASE.FECHADA && !acabou) await inscrever();
  }

  /* ---------- as escritas ---------- */

  /* Uma fila por chave: duas escritas na mesma parte nunca correm juntas (a segunda leria a versão de antes da primeira). */
  function emFila(chave, fn) {
    const antes = filas.get(chave) ?? Promise.resolve();
    const agora = antes.catch(() => {}).then(fn);
    filas.set(chave, agora);
    agora.finally(() => { if (filas.get(chave) === agora) filas.delete(chave); }).catch(() => {});
    return agora;
  }

  /**
   * Grava a ficha ou a sessão de um combatente. `transformar(dadosDeAgora | null) -> novos | null` (null ou o mesmo
   * texto: nada a gravar). No conflito de versão relê e aplica `transformar` de novo sobre a versão nova. Devolve
   * `{ ok, dados, versao, mudou }`.
   */
  function gravarParte(combatente, parte, transformar) {
    return emFila(`${combatente}|${parte}`, () => gravarComVersao({
      lerAtual: () => r.fichas[combatente]?.[parte] ?? null,
      guardar: (linha) => guardarParte({ sala_id: salaId, combatente, parte, ...linha }),
      esquecer: () => mudar((x) => {
        const f = { ...(x.fichas[combatente] ?? {}) };
        delete f[parte];
        return { ...x, fichas: { ...x.fichas, [combatente]: f } };
      }),
      gravar: (dados, versao) => rede.gravarFicha(salaId, combatente, parte, dados, versao),
      lerLinha: () => rede.lerParte(salaId, combatente, parte),
      conta: r.eu?.conta ?? null,
      rotulo: `${combatente} ${parte}`,
    }, transformar));
  }

  /** Grava uma operação, pedido, rolagem, chat ou evento. O mesmo id duas vezes devolve o que já foi gravado. */
  function registrar(especie, dados, { escondida = false } = {}) {
    // O mesmo id de novo devolve o que já foi gravado, então tentar de novo sem rede é seguro.
    return emFila("registro", async () => {
      for (let k = 0; ; k++) {
        try {
          return await rede.gravarOperacao(salaId, especie, dados, escondida);
        } catch (e) {
          if (!e?.rede || k >= ESPERAS_DE_REDE.length) throw e;
          await espera(ESPERAS_DE_REDE[k]);
        }
      }
    });
  }

  /* Publica o resumo só quando o texto muda (cada chamada é uma escrita e, para todo membro, um evento). */
  const ultimosResumos = new Map();
  function publicarResumo(combatente, resumo) {
    const texto = estavel(resumo);
    if (ultimosResumos.get(combatente) === texto) return Promise.resolve(false);
    ultimosResumos.set(combatente, texto);
    return emFila(`resumo|${combatente}`, () => rede.publicarResumo(salaId, combatente, resumo).then(() => true))
      .catch((e) => { ultimosResumos.delete(combatente); throw e; });
  }

  let ultimoEstado = null;
  function gravarEstado(e) {
    const texto = estavel(e);
    if (texto === ultimoEstado) return Promise.resolve(false);
    ultimoEstado = texto;
    return emFila("estado", () => rede.gravarEstado(salaId, e).then(() => true)).catch((err) => { ultimoEstado = null; throw err; });
  }

  async function fechar() {
    fechado = true;
    largarConta?.();
    clearTimeout(timerCanal);
    clearTimeout(timerCache);
    if (typeof window !== "undefined") {
      window.removeEventListener("online", aoVoltarARede);
      window.removeEventListener("offline", aoSairDaRede);
      document.removeEventListener("visibilitychange", aoVoltarAVista);
    }
    if (canal && sb) { try { await sb.removeChannel(canal); } catch { /* já caiu */ } }
    canal = null;
    ouvintes.clear();
  }

  const api = {
    salaId,
    emitirReacao: (...args) => rede.emitirReacao(salaId, ...args),
    ouvirReacoes: (...args) => rede.ouvirReacoes(salaId, ...args),
    ler: () => r,
    versao: () => versaoDaTela,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    pronto: null,
    relerTudo,
    gravarParte,
    registrar,
    publicarResumo,
    gravarEstado,
    adicionarCombatente: (dados) => rede.adicionarCombatente(salaId, dados),
    removerCombatente: (combatente) => rede.removerCombatente(salaId, combatente),
    definirVisao: (combatente, visao) => rede.definirVisao(salaId, combatente, visao),
    ocultarVitais: async (combatente, acao) => { const estado = await rede.ocultarVitais(salaId, combatente, acao); await relerTudo(); return estado; },
    definirDono: (combatente, dono) => rede.definirDono(salaId, combatente, dono),
    compartilhar: (combatente, para, ligado = true) => rede.compartilharFicha(salaId, combatente, para, ligado),
    responderPedido: (pedido, aceitar, operacao = null) => rede.responderPedido(salaId, pedido, aceitar, operacao),
    trancar: (trancada = true) => rede.trancar(salaId, trancada),
    trocarSenha: (senha) => rede.trocarSenha(salaId, senha),
    removerMembro: (conta) => rede.removerMembro(salaId, conta),
    promoverMestre: (conta, ligado = true) => rede.promoverMestre(salaId, conta, ligado),
    fecharSala: async () => { await rede.fecharSala(salaId); await relerTudo(); },
    /** Espera as escritas que estão na fila (o Mestre fecha a Sala só depois de a luta encerrada chegar ao banco). */
    esperarFilas: () => Promise.allSettled([...filas.values()]),
    desligar: fechar,
  };
  api.pronto = conectar().catch((e) => {
    if (e?.codigo === "Sala Ausente") esvaziar();
    else if (!acabou) mudar((x) => ({ ...x, fase: FASE.ERRO, erro: e?.codigo ?? String(e) }));
    throw e;
  });
  api.pronto.catch(() => {});
  return api;
}

/* ---------- leituras do retrato, para as telas ---------- */

/** A sessão (ou a ficha) de um combatente no retrato, com a versão. */
export const parteDe = (retrato, combatente, parte) => retrato?.fichas?.[combatente]?.[parte] ?? null;

/** Os combatentes de que esta conta é dona. */
export const meusCombatentes = (retrato) =>
  Object.values(retrato?.resumos ?? {}).filter((x) => x.dono && x.dono === retrato?.eu?.conta);

/** O registro em ordem: as linhas públicas, mais as completas que esta conta lê. */
export const registroEmOrdem = (retrato) => ({
  publicas: Object.values(retrato?.publicas ?? {}).sort((a, b) => a.seq - b.seq),
  completas: Object.values(retrato?.operacoes ?? {}).sort((a, b) => a.seq - b.seq),
});

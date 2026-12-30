/* A CONVERSA COM O BANCO DA SALA (Encontro Unificado, etapa 7b, 2026-11-18).

   Uma função por RPC de supabase/salas.sql e as leituras das tabelas, todas por cima do `cliente()` da nuvem pessoal
   (nuvem-sync.js): a mesma sessão de login, o mesmo cliente, nenhuma chave nova. Toda escrita é RPC (o banco não dá grant
   de escrita em tabela nenhuma), e cada leitura lista as colunas, porque `select *` em `salas` falha (o `senha_hash`
   está fora do grant).

   O erro sai como `ErroDaSala` com o `codigo` em Title Case que o banco levantou ("Versão Mudou", "Sala Fechada"...), e
   o `detalhe` (a versão de agora, no "Versão Mudou"). Erro de rede e de sessão sai com `rede: true`, para quem chama
   tentar de novo em vez de desistir. */

import { cliente } from "./nuvem-sync";

export class ErroDaSala extends Error {
  constructor(codigo, { detalhe = null, rede = false, original = null } = {}) {
    super(codigo);
    this.name = "ErroDaSala";
    this.codigo = codigo;
    this.detalhe = detalhe;
    this.rede = rede;
    this.original = original;
  }
}

/* O que o banco levanta com `raise exception` chega com código P0001 e a mensagem como texto. O resto (rede, JWT vencido,
   PostgREST fora) é falha de transporte. */
function erroDe(error) {
  if (!error) return null;
  const codigo = String(error.code ?? "");
  if (codigo === "P0001") return new ErroDaSala(error.message, { detalhe: error.details ?? null, original: error });
  const rede = !codigo || codigo === "PGRST301" || /fetch|network|Failed|timeout/i.test(String(error.message ?? ""));
  return new ErroDaSala(rede ? "Sem Conexão" : String(error.message ?? "Falha na Sala"), { rede, original: error });
}

async function sbOuErro() {
  const sb = await cliente();
  if (!sb) throw new ErroDaSala("Nuvem Desligada");
  return sb;
}

async function rpc(nome, args) {
  const sb = await sbOuErro();
  let r;
  try {
    r = await sb.rpc(nome, args);
  } catch (e) {
    throw new ErroDaSala("Sem Conexão", { rede: true, original: e });
  }
  if (r.error) throw erroDe(r.error);
  return r.data;
}

const umaLinha = (data) => (Array.isArray(data) ? data[0] ?? null : data ?? null);

/* ---------- entrar, criar e controlar ---------- */

/**
 * O número deste cliente para `entrar_na_sala` (`p_build`, VTT T-31). O servidor recusa o Mestre de uma Sala do modelo 2
 * abaixo de `versao_minima_cliente`. Vai SEMPRE, com ou sem `dev_vtt` (Onda 7, 2026-12-21): o build atualizado sem a chave
 * conduz o modelo 2 na Visão Compacta, e o build anterior, que não manda o número (vale 0), segue barrado quando o autor sobe
 * o mínimo para 1. Sobe à mão na tarefa que mudar o formato do lance ou do documento (autor, 2026-12-14).
 */
export const BUILD_DA_SALA = 1;

/* O banco sem o SQL do VTT só conhece `entrar_na_sala` de três argumentos (PostgREST PGRST202, ou 42883 do Postgres): a
   mesma entrada vai de novo sem o número, como o `criar_sala` sem `p_modelo`. Só esse erro volta: o resto sobe. */
const semAFuncao = (e) => ["PGRST202", "42883"].includes(String(e?.original?.code ?? e?.code ?? ""));
export async function entrarComBuild(chamar, args) {
  try {
    return await chamar("entrar_na_sala", { ...args, p_build: BUILD_DA_SALA });
  } catch (e) {
    if (!semAFuncao(e)) throw e;
    return chamar("entrar_na_sala", args);
  }
}

export const emitirReacao = (sala, publico, conta, evento, payload) => rpc("emitir", {
  p_sala: sala, p_publico: publico, p_conta: conta, p_evento: evento, p_payload: payload,
});

export async function ouvirReacoes(sala, conta, epoca, receber) {
  const sb = await sbOuErro();
  const canal = sb.channel(["sala", sala, "p", conta, epoca].join(":"), { config: { private: true } })
    .on("broadcast", { event: "reacao" }, ({ payload }) => receber(payload)).subscribe();
  return () => sb.removeChannel(canal);
}

export const verSala = async (codigo) => umaLinha(await rpc("ver_sala", { p_codigo: codigo }));
export const criarSala = async (grupo, senha, nome) => umaLinha(await rpc("criar_sala", { p_grupo: grupo, p_senha: senha, p_nome: nome }));
export async function entrarNaSala(codigo, senha, papel = "jogador") {
  const linha = umaLinha(await entrarComBuild(rpc, { p_codigo: codigo, p_senha: senha, p_papel: papel }));
  if (linha?.erro) throw new ErroDaSala(linha.erro);
  return linha;
}
export const minhasSalas = async () => (await rpc("minhas_salas", {})) ?? [];

/* ---------- a aba Encontros e Salas (2026-12-28) ---------- */

/** O que cada Sala desta conta ocupa, com os limites e as datas (`supabase/salas.sql`, `uso_das_salas`). `null` no banco sem a função. */
export async function usoDasSalas() {
  try {
    return await rpc("uso_das_salas", {});
  } catch (e) {
    if (semAFuncao(e)) return null;
    throw e;
  }
}

/** O dono, o modelo e a recuperação de várias Salas de uma vez, que o `minhas_salas` não traz. */
export async function detalhesDasSalas(ids) {
  if (!ids.length) return [];
  const sb = await sbOuErro();
  const r = await sb.from("salas").select("id,dono,modelo,recuperada_em").in("id", ids);
  if (r.error) throw erroDe(r.error);
  return r.data ?? [];
}

/** O estado da luta de várias Salas, `{ [sala]: { status, rodada, combatentes } }`. Na Sala com mapa a luta mora no banco, e a cópia do aparelho para no dia em que ela abriu. */
export async function lutasDasSalas(ids) {
  if (!ids.length) return {};
  const sb = await sbOuErro();
  const [estados, resumos] = await Promise.all([
    sb.from("sala_estado").select("sala_id,status,rodada").in("sala_id", ids),
    sb.from("sala_resumos").select("sala_id,lado").in("sala_id", ids),
  ]);
  if (estados.error || resumos.error) throw erroDe(estados.error ?? resumos.error);
  return Object.fromEntries((estados.data ?? []).map((e) => [e.sala_id, {
    status: e.status, rodada: e.rodada,
    combatentes: (resumos.data ?? []).filter((r) => r.sala_id === e.sala_id).map((r) => ({ flags: { lado: r.lado } })),
  }]));
}

export const trocarSenha = (sala, senha) => rpc("trocar_senha", { p_sala: sala, p_senha: senha });
export const trancar = (sala, trancada = true) => rpc("trancar", { p_sala: sala, p_trancada: trancada });
export const removerMembro = (sala, conta) => rpc("remover_membro", { p_sala: sala, p_conta: conta });
export const promoverMestre = (sala, conta, ligado = true) => rpc("promover_mestre", { p_sala: sala, p_conta: conta, p_ligado: ligado });
export const fecharSala = (sala) => rpc("fechar_sala", { p_sala: sala });

/* ---------- combatentes, resumo, ficha, compartilhamento, estado ---------- */

export const adicionarCombatente = (sala, { combatente, tipo, nome, lado = null, visao = null, dono = null }) =>
  rpc("adicionar_combatente", {
    p_sala: sala, p_combatente: combatente, p_tipo: tipo, p_nome: nome, p_lado: lado, p_visao: visao, p_dono: dono,
  });
export const removerCombatente = (sala, combatente) => rpc("remover_combatente", { p_sala: sala, p_combatente: combatente });
export const definirVisao = (sala, combatente, visao) => rpc("definir_visao", { p_sala: sala, p_combatente: combatente, p_visao: visao });
export const definirDono = (sala, combatente, dono) => rpc("definir_dono", { p_sala: sala, p_combatente: combatente, p_dono: dono });
export const publicarResumo = (sala, combatente, resumo) => rpc("publicar_resumo", { p_sala: sala, p_combatente: combatente, p_resumo: resumo });
/** Devolve a versão nova. Recusa com `codigo: "Versão Mudou"` e a versão de agora em `detalhe`. */
export const gravarFicha = async (sala, combatente, parte, dados, versao) =>
  Number(await rpc("gravar_ficha", { p_sala: sala, p_combatente: combatente, p_parte: parte, p_dados: dados, p_versao: versao ?? 0 }));
/** Vida, PE e Alma escondidos: `acao` é pedir, cancelar, aceitar, negar ou mostrar. Devolve o estado de agora. */
export const ocultarVitais = (sala, combatente, acao) => rpc("ocultar_vitais", { p_sala: sala, p_combatente: combatente, p_acao: acao });
export const compartilharFicha = (sala, combatente, para, ligado = true) =>
  rpc("compartilhar_ficha", { p_sala: sala, p_combatente: combatente, p_para: para, p_ligado: ligado });
export const gravarEstado = (sala, { status, rodada, config, ordem, vez }) =>
  rpc("gravar_estado", { p_sala: sala, p_status: status, p_rodada: rodada, p_config: config, p_ordem: ordem, p_vez: vez });

/* ---------- o registro ---------- */

export const gravarOperacao = async (sala, especie, dados, escondida = false) =>
  umaLinha(await rpc("gravar_operacao", { p_sala: sala, p_especie: especie, p_dados: dados, p_escondida: escondida }));
export const responderPedido = async (sala, pedido, aceitar, operacao = null) =>
  umaLinha(await rpc("responder_pedido", { p_sala: sala, p_pedido: pedido, p_aceitar: aceitar, p_operacao: operacao }));

/* ---------- leituras (a RLS escolhe as linhas) ---------- */

export const COLUNAS = {
  salas: "id,codigo,grupo,nome,dono,trancada,status,criada_em,ultima_atividade,fechada_em,fechada_por",
  sala_membros: "id,sala_id,conta,papel,nome,avatar,entrou_em,removido_em,epoca_vista",
  sala_estado: "sala_id,status,rodada,config,versao,atualizado_em",
  sala_ordem_mestre: "*", // com `memorias` (T-68) quando o banco já a tem: o site pode subir antes do SQL
  sala_resumos: "id,sala_id,combatente,tipo,dono,visao,nome,lado,posicao,na_vez,publico,atualizado_em",
  sala_fichas: "id,sala_id,combatente,parte,dados,versao,atualizado_em,atualizado_por",
  sala_compartilhamentos: "id,sala_id,combatente,para,criado_em",
  sala_operacoes: "id,sala_id,seq,especie,operacao_id,autor,papel,dados,envolvidos,escondida,estado_pedido,respondido_por,respondido_em,responde,publica_id,criado_em",
  sala_operacoes_publicas: "id,sala_id,seq,especie,publica,estado_pedido,criado_em",
  sala_vitais: "id,sala_id,combatente,estado,resumo,atualizado_em",
};

/** Todas as linhas de uma tabela desta Sala que a RLS deixa ler, em páginas de mil. */
export async function lerTabela(tabela, salaId, { filtro = null, ordem = null } = {}) {
  const sb = await sbOuErro();
  const linhas = [];
  const passo = 1000;
  for (let de = 0; ; de += passo) {
    let q = sb.from(tabela).select(COLUNAS[tabela]).eq(tabela === "salas" ? "id" : "sala_id", salaId);
    if (filtro) q = filtro(q);
    if (ordem) q = q.order(ordem);
    let r;
    try { r = await q.range(de, de + passo - 1); } catch (e) { throw new ErroDaSala("Sem Conexão", { rede: true, original: e }); }
    if (r.error) throw erroDe(r.error);
    linhas.push(...r.data);
    if (r.data.length < passo) return linhas;
  }
}

/** Uma linha de `sala_fichas` (para o conflito de versão e o evento grande demais). */
export async function lerParte(salaId, combatente, parte) {
  const linhas = await lerTabela("sala_fichas", salaId, { filtro: (q) => q.eq("combatente", combatente).eq("parte", parte) });
  return linhas[0] ?? null;
}

/** As Salas de que a conta da sessão foi removida: `[{ salaId, conta }]`. A própria linha de membro é a única coisa que ela ainda lê
 *  delas. A conta vai junto porque quem chama apaga em nome dela, e a página pode ainda achar que está com outra. */
export async function salasDeQueSai() {
  const sb = await sbOuErro();
  const conta = (await sb.auth.getSession()).data?.session?.user?.id;
  if (!conta) return [];
  const r = await sb.from("sala_membros").select("sala_id").eq("conta", conta).not("removido_em", "is", null);
  if (r.error) throw erroDe(r.error);
  return r.data.map((l) => ({ salaId: l.sala_id, conta }));
}

/* ---------- a época dos Mestres (VTT, T-68) ---------- */

/* Quem está na Sala, com a época de cada Mestre, ou "" quando esta conta não é (ou deixou de ser) Mestre. Quem joga entra na conta
   porque remover QUALQUER membro sobe a época dos Mestres, e não só rebaixar um deles. */
function sinalDosMestres({ membros, eu }) {
  const minha = membros?.[eu?.conta];
  if (minha ? minha.papel !== "mestre" || minha.removido_em : eu?.papel !== "mestre") return "";
  return ["m", ...Object.values(membros ?? {}).filter((m) => !m.removido_em)
    .map((m) => (m.papel === "mestre" ? `${m.conta}:${m.epoca_vista}` : m.conta)).sort()].join("|");
}

/**
 * Mantém aberto o tópico `sala:<id>:mestres:<época>` da época de agora. Rebaixar um Mestre ou remover alguém sobe a época, e daí em diante
 * o banco só manda no tópico novo: quem ficou e continuasse no velho pararia de receber sem erro nenhum. O sinal é a lista de
 * membros do retrato (`cliente`), que muda no mesmo lance, e a época vem de `lerSala`. `abrir(época)` abre o tópico e devolve a
 * função que sai dele, e `aoTrocar` pede a leitura do que passou entre um e outro. Quem deixou de ser Mestre sai e não tenta o
 * novo. Sem rede, a próxima mudança do retrato confere de novo. Devolve a função que para de seguir.
 */
export function seguirMestres({ salaId, cliente: daSala, lerSala, abrir, aoTrocar = null }) {
  let epoca = null;
  let sair = null;
  let visto = null;
  let conferindo = false;
  let parado = false;
  const largar = () => { const s = sair; sair = null; epoca = null; s?.(); };

  async function conferir() {
    const agora = sinalDosMestres(daSala.ler());
    if (parado || conferindo || agora === visto) return;
    if (!agora) { visto = agora; largar(); return; }
    conferindo = true;
    try {
      const sala = await lerSala(salaId);
      const nova = Number(sala?.epoca_mestres) || 0;
      if (sala && nova !== epoca && !parado && sinalDosMestres(daSala.ler())) {
        const daNova = await abrir(nova);
        const velho = sair;
        const trocou = epoca !== null;
        [sair, epoca] = [daNova, nova];
        velho?.();
        if (parado) largar();
        else if (trocou) aoTrocar?.();
      }
      visto = agora;
    } catch (e) {
      console.warn("[sala] época dos Mestres", e?.codigo ?? e);
    } finally { conferindo = false; }
    if (sinalDosMestres(daSala.ler()) !== agora) conferir();
  }
  const deixar = daSala.ouvir(conferir);
  conferir();
  return () => { parado = true; deixar(); largar(); };
}

export { cliente };

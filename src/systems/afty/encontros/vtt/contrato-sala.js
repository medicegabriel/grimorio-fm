/* VTT dos Encontros, CONTRATOS C-15 (as RPCs da Sala no modelo 2) e C-18 (o lance).
   Tarefa T-03, 2026-12-07. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 4.3, 4.5 e 4.4.

   FOLHA, zero imports (asserts/t-ordem-modulos.mjs). Quem implementa é T-28 (`supabase/salas.sql`),
   e T-31 a T-35, T-55, T-56, T-66 e T-68 usam. O SQL o autor cola, e todo corte é feito no banco.

   Aqui moram os NOMES: as RPCs novas e as que mudam, os argumentos que o plano já dá, as recusas
   (o texto exato do `raise exception`, em Title Case como o `salas.sql` de hoje), os interruptores e
   os tetos das tabelas novas. O argumento que o plano não fixa fica para T-28 (`null` abaixo). As RPCs
   da guarda da nuvem pessoal (C-22) não são desta tarefa.

   O LANCE (C-18) é o corpo de `gravar_encontro`. CAMPO DESCONHECIDO SAI: o corpo vai ao servidor, que
   confere uma forma fechada. O `documento` é o Encontro sem fichas e sem sessões, e quem o normaliza é
   encontros/modelo.js: aqui ele só é copiado. */

export const MODELO_SALA = Object.freeze({ LEGADO: 1, VTT: 2 });

/** As RPCs novas do modelo 2 (C-15). */
export const RPC_NOVAS = Object.freeze([
  "gravar_encontro", "segredo_da_sala", "trazer_personagem", "retirar_personagem", "recuperar_encontro",
  "confirmar_recuperacao", "gravar_cena", "colocar_token", "mover_token", "tirar_token", "pedir_movimento",
  "responder_movimento", "abrir_porta", "gravar_nevoa", "gravar_desenho", "apagar_desenho", "mostrar_material",
  "delegar", "encerrar_delegacao", "intervir", "assumir_projetor", "gravar_vistas", "registrar_midia",
  "ativar_extensao", "desativar_extensao",
]);

/** As que já existem e mudam no modelo 2, e o que muda em cada uma. */
export const RPC_QUE_MUDAM = Object.freeze({
  criar_sala: "recebe p_modelo, limitado pelo interruptor",
  entrar_na_sala: "recebe p_build, e recusa Mestre de build velho no modelo 2",
  gravar_ficha: "a parte sessao confere controla()",
  gravar_operacao: "confere controla(), e o passo de macro repetido devolve o resultado gravado a qualquer Mestre",
  responder_pedido: "confere o controle de novo ao aceitar",
  promover_mestre: "rebaixar sobe a época da conta e a dos tópicos",
  remover_membro: "encerra as delegações e sobe as épocas",
  fechar_sala: "grava o Finalizado e abre a janela de recuperação",
});

/** As legadas que recusam numa Sala do modelo 2 (seção 4.3). `gravar_operacao` recusa só com evento de sistema. */
export const RPC_RECUSADAS_NO_MODELO_2 = Object.freeze([
  "gravar_estado", "adicionar_combatente", "remover_combatente", "definir_visao", "definir_dono",
]);

/* Os argumentos que o plano já dá, na ordem. O PostgREST acha a função pelos NOMES dos argumentos, então
   o cliente monta o corpo daqui. `null`: T-28 fixa. */
export const ARGUMENTOS = Object.freeze({
  gravar_encontro: Object.freeze(["p_sala", "p_lance"]),
  trazer_personagem: Object.freeze(["p_sala", "p_op", "p_combatente", "p_ficha_ref", "p_nome", "p_iniciativa"]),
  retirar_personagem: Object.freeze(["p_sala", "p_op", "p_combatente"]),
  recuperar_encontro: Object.freeze(["p_sala"]),
  confirmar_recuperacao: Object.freeze(["p_sala"]),
  assumir_projetor: Object.freeze(["p_sala", "p_aparelho", "p_versao_algoritmo"]),
  gravar_vistas: Object.freeze(["p_sala", "p_aparelho", "p_versao_canonica", "p_lote"]),
  segredo_da_sala: null, gravar_cena: null, colocar_token: null, tirar_token: null,
  mover_token: Object.freeze(["p_sala", "p_op", "p_combatente", "p_versao", "p_x", "p_y", "p_caminho", "p_custo_m", "p_elevacao"]),
  pedir_movimento: Object.freeze(["p_sala", "p_op", "p_combatente", "p_versao", "p_x", "p_y", "p_caminho", "p_custo_m", "p_elevacao"]),
  responder_movimento: Object.freeze(["p_sala", "p_op", "p_pedido", "p_aceitar"]),
  abrir_porta: null, gravar_nevoa: null, gravar_desenho: null,
  apagar_desenho: null, mostrar_material: null, delegar: null, encerrar_delegacao: null, intervir: null,
  registrar_midia: null, ativar_extensao: null, desativar_extensao: null,
});

/** O corpo JSON de uma chamada, pelos argumentos fixados. Volta null quando o argumento ainda não foi fixado. */
export function corpoDaRpc(funcao, ...valores) {
  const args = ARGUMENTOS[funcao];
  return Array.isArray(args) ? Object.fromEntries(args.map((nome, i) => [nome, valores[i] ?? null])) : null;
}

/** Os interruptores, linhas de `sala_interno.tetos` que o autor muda sem deploy. */
export const INTERRUPTORES = Object.freeze({
  MODELO_MAXIMO: "modelo_maximo_salas_novas",
  MAPA: "vtt_mapa",
  VERSAO_MINIMA_CLIENTE: "versao_minima_cliente",
  VERSAO_MINIMA_PROJETOR: "versao_minima_projetor",
});

/** O texto de cada recusa do servidor, igual ao do `raise exception`. */
export const RECUSAS = Object.freeze({
  VERSAO_MUDOU: "Versão Mudou",
  SESSAO_MUDOU: "Sessão Mudou",
  MODELO_ERRADO: "Modelo Errado",
  MAPA_DESLIGADO: "Mapa Desligado",
  MOVIDO_POR_OUTRA_PESSOA: "Movido por Outra Pessoa",
  PRECISA_DE_APROVACAO: "Precisa de Aprovação",
  PEDIDO_DESATUALIZADO: "Pedido Desatualizado",
  CAMINHO_BLOQUEADO: "Caminho Bloqueado",
  CONTROLE_RETOMADO: "Controle Retomado",
  VISTA_VELHA: "Vista Velha",
  SALA_FECHADA: "Sala Fechada",
  ATUALIZE_A_PAGINA: "Atualize a Página",
  SEM_PERMISSAO: "Sem Permissão",
  OPERACAO_REPETIDA: "Operação Repetida",
});

/** O que o cliente decide sozinho depois de reler, sem ser recusa do banco. */
export const AVISOS_DO_CLIENTE = Object.freeze({ TURNO_JA_PASSOU: "Turno Já Passou" });

/** Os tetos das tabelas novas (seção 4.3). Os de KB e MB são em bytes. */
export const TETOS_SALA = Object.freeze({
  documentoBytes: 512 * 1024,
  lancesPorSala: 1000,
  cenaCaracteres: 1_200_000,
  cenaBytesNoBanco: 1_900_000,
  blocoPx: 512,
  blocosPorPiso: 64,
  tokensPorSala: 500,
  nevoaBytes: 256 * 1024,
  vistaTokensPorConta: 500,
  poligonoBytes: 16 * 1024,
  memoriaBytes: 32 * 1024,
  elementosBytes: 128 * 1024,
  acessoBlocosPorPiso: 64,
  desenhoBytes: 32 * 1024,
  desenhosPorSala: 500,
  materiaisPorSala: 50,
  extensoesPorSala: 10,
  extensaoBytes: 256 * 1024,
  movimentosPorSala: 2000,
  midiaBytesPorSala: 40 * 1024 * 1024,
  diasGuardada: 14,
  tentativasDoLance: 3,
});

/* ============================================================ */
/* C-18: O LANCE                                                 */
/* ============================================================ */

/** Cópia de ENCONTRO_STATUS de encontros/afty-encontro.js. O assert confere. */
export const STATUS_DO_ENCONTRO = Object.freeze(["planejando", "ativo", "finalizado"]);
/** O que um lance pode emitir. A mesma lista mora em contrato-macro.js, e o assert confere as duas. */
export const TIPOS_DO_LANCE = Object.freeze([
  "inicioDoTurno", "fimDoTurno", "novaRodada", "tokenMovido", "tokenEntrouNaRegiao", "portaMudou",
  "operacaoAplicada", "pedidoCriado", "cenaTrocada",
  "comecar", "turno", "rodada", "encerrar", "reabrir", "entrou", "saiu",
]);

const ID_MAX = 128;
const OPID_MAX = 512;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

const clonarJson = (v) => {
  if (v === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(v));
  } catch {
    return undefined;
  }
};

const idOuNull = (v, max = ID_MAX) => (typeof v === "string" && v.length > 0 && v.length <= max && v !== "__proto__" ? v : null);
const naoNegativo = (v) => (Number.isInteger(v) && v >= 0 ? v : null);
const bytesUtf8 = (texto) => new TextEncoder().encode(texto).length;

/**
 * Normaliza o lance: `{ opId, esperado: { versao, status, rodada, ativoId }, documento, sessoes, eventos }`.
 * Volta null sem `opId`, sem documento, com o estado esperado inválido, com evento de tipo fora da
 * lista ou com duas sessões do mesmo combatente: o lance é tudo ou nada, como a transação.
 */
export function normalizarLance(bruto) {
  if (!ehObjeto(bruto)) return null;
  const opId = idOuNull(bruto.opId, OPID_MAX);
  const e = ehObjeto(bruto.esperado) ? bruto.esperado : null;
  if (!opId || !e || !ehObjeto(bruto.documento)) return null;
  const esperado = {
    versao: naoNegativo(e.versao),
    status: STATUS_DO_ENCONTRO.includes(e.status) ? e.status : null,
    rodada: naoNegativo(e.rodada),
    ativoId: idOuNull(e.ativoId),
  };
  if (esperado.versao === null || esperado.status === null || esperado.rodada === null) return null;
  const sessoes = [];
  const combatentes = new Set();
  for (const s of Array.isArray(bruto.sessoes) ? bruto.sessoes : []) {
    const combatente = ehObjeto(s) ? idOuNull(s.combatente) : null;
    const versaoEsperada = combatente ? naoNegativo(s.versaoEsperada) : null;
    if (!combatente || versaoEsperada === null || !ehObjeto(s.sessao) || combatentes.has(combatente)) return null;
    combatentes.add(combatente);
    sessoes.push({ combatente, versaoEsperada, sessao: clonarJson(s.sessao) });
  }
  const eventos = [];
  for (const ev of Array.isArray(bruto.eventos) ? bruto.eventos : []) {
    if (!ehObjeto(ev) || !TIPOS_DO_LANCE.includes(ev.tipo)) return null;
    eventos.push({ tipo: ev.tipo, dados: ehObjeto(ev.dados) ? clonarJson(ev.dados) ?? {} : {} });
  }
  return { opId, esperado, documento: clonarJson(bruto.documento), sessoes, eventos };
}

/** O documento do lance cabe nos 512 KB de `sala_encontro`? */
export function medirDocumento(lance) {
  const bytes = bytesUtf8(JSON.stringify(lance?.documento ?? null));
  return { bytes, cabe: bytes <= TETOS_SALA.documentoBytes };
}

/** A resposta do lance repetido (mesmo `opId`): o que já foi gravado, sem refazer. */
export const respostaRepetida = (versao) => ({ versao: naoNegativo(versao), repetido: true });

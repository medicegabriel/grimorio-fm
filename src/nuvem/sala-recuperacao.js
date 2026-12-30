/* A RECUPERAÇÃO DO ENCONTRO DA SALA DO MODELO 2 (VTT dos Encontros, tarefa T-66, 2026-12-15).
   Plano PLANO-VTT-GRIMORIO-v1.2, seções 4.3 ("Fechamento e recuperação no modelo 2"), 4.5, 4.6, 4.8 e 4.10, contratos C-15 e
   C-22, com a decisão D-04 do autor (a mídia da Sala mora no Cloudflare R2).

   QUALQUER MESTRE FECHA. O co-Mestre fecha a Sala com o criador desligado: `fechar_sala` (T-28) grava o Encontro como
   Finalizado em `sala_encontro` e abre a janela de recuperação (`dias_guardada`, 14 dias). Até o criador recuperar, o banco
   guarda o documento, as cenas, as posições, as fichas e sessões das criaturas dos Mestres e a lista da mídia, e o R2 guarda a
   mídia. Nada entra na fila de apagamento ao fechar.

   O ENCERRAR UMA VEZ SÓ.
   - Pelo Fechar, com a luta ativa: o banco recusa (Luta em Andamento) e o cliente do Mestre manda ANTES o lance ENCERRAR, com
     os efeitos e o registro de agora (`fechar` em `sala-encontro.js`, T-31). O documento chega aqui já Finalizado, com
     `encerrarPendente` falso, e nada se refaz.
   - Pela varredura (a Sala parada há `horas_parada`, só com `salas_permanentes` desligado no banco): ninguém manda lance, e o banco marca `encerrar_pendente`. O ENCERRAR roda
     AQUI, no aparelho do criador, sobre o documento e as sessões do banco, e só quando o documento ainda diz `ativo`. Como a
     base é sempre a do banco e o Finalizado volta pelo mesmo id, tentar de novo dá o mesmo resultado: o efeito vale uma vez.
     O redutor também recusa ENCERRAR fora de Em Combate (`podeTransicionar`).

   QUEM PRECISA. O critério é do BANCO, nunca de `afty_salas_recebidas_v1`: a conta é a dona (`salas.dono`), a Sala é do modelo
   2, está fechada no banco (não a fechada calculada por `minhas_salas`) e `recuperada_em` é nulo. A recuperação do modelo 1
   (`recuperarSalasFechadas`, sala-fechamento.js) roda ANTES, e esta escreve por cima do que ela deixou.

   A ORDEM, com a confirmação por último:
     1. `recuperar_encontro`, a montagem (`encontroDoDocumento`) e o ENCERRAR pendente;
     2. o Registro (todas as operações, como Mestre) e o Finalizado na lista do grupo, pelo id do Encontro (o mesmo nos
        aparelhos do criador). O Finalizado de membro (`sala_<id>`) que a recuperação do modelo 1 deixou sai da lista;
     3. a sessão de cada personagem do próprio criador volta para a Ficha dele, só se a da Sala for a mais nova;
     4. a chave do VTT (`gravarVttDoEncontro`, o caminho único, C-22) com as posições finais e a cena ativa;
     5. as cenas, com a névoa de cada piso, pela loja de cenas (`gravarCena`, o caminho da guarda C-22). A cena do aparelho
        mexida depois do fechamento fica (a mais nova vence);
     6. a mídia: o mapa que o depósito do aparelho já tem pelo SHA-256 não baixa nada. O que falta é remontado dos blocos da
        Versão para Jogadores e o piso passa a apontar para a imagem remontada. Retrato e material faltando são baixados;
     7. só então `confirmar_recuperacao`, que marca `recuperada_em` e põe a mídia na fila. Qualquer falha antes deixa tudo
        sem confirmar, e o aviso vira Encontro a Recuperar, com o botão.

   O MAPA É PELO GRUPO DA SALA, e não pela rota aberta (2026-12-26): a Sala do grupo com o mapa ligado (`vttLigado`) volta
   inteira mesmo com a pessoa em /Jogador. Na de outro grupo, sem a chave de aparelho, só vêm o Finalizado e a sessão: cenas,
   mídia e a confirmação ficam para depois, e nada some do servidor. Antes de gravar a cena, a nuvem pessoal lê as chaves do
   mapa (`garantirLeitura`, nuvem-sync.js): fora do /Afty ela pode não ter lido ainda, e a cena recuperada subiria como
   Cópia de Conflito. Texto de tela em Title Case, sem ponto e vírgula. */

/* Os motores entram PRIMEIRO (ver o topo de encontros/modelo.js). */
import "../systems/afty/encontros/motores/index";
import { TIPO, ehLigado } from "../systems/afty/encontros/modelo";
import { CHAVE_LISTA, gravarLista, lerListaCrua } from "../systems/afty/encontros/listas";
import { ENCONTRO_STATUS } from "../systems/afty/encontros/afty-encontro";
import { mundoDe, redutorDoEncontro } from "../systems/afty/encontros/redutor";
import { gravarVttDoEncontro } from "../systems/afty/encontros/usar-encontro";
import { aplicarRemoto } from "../systems/afty/ficha/sessao-loja";
import { MODELO_SALA } from "../systems/afty/encontros/vtt/contrato-sala";
import { chaveDaCena, normalizarCena, normalizarNevoa, versaoFutura } from "../systems/afty/encontros/vtt/contrato-cena";
import { vttLigado } from "../systems/afty/encontros/vtt/telas/preferencia";
import { lerCabecalho } from "../systems/afty/encontros/vtt/importar/limites";
import { partesRecuperadas } from "./sala-cliente";
import { sessaoDoMestre } from "./sala-oculto";
import { nomesDosMembros } from "./sala-telas";
import { CHAVE_DA_SALA, encontroDoDocumento, locaisDoEncontro } from "./sala-lance";
import { idDoFinalizado, marcarRecebida, recuperarSalasFechadas, registroParaGuardar, salaMaisNova } from "./sala-fechamento";
import { baixarMidia, LADO_DO_BLOCO, lerCaminho, posicaoDoBloco } from "./sala-midia";
export { BLOCOS_POR_LINHA, LADO_DO_BLOCO, indiceDoBloco, posicaoDoBloco } from "./sala-midia";
import { ErroDaSala, cliente as clienteDaNuvem, lerTabela } from "./sala-rede";

/* ============================================================ */
/* OS AVISOS                                                     */
/* ============================================================ */

export const AVISOS_RECUPERACAO = Object.freeze({
  RECUPERADO: "Encontro Recuperado",
  A_RECUPERAR: "Encontro a Recuperar",
  BOTAO: "Recuperar",
});

/** Por que uma recuperação parou. Vai no `title` do aviso Encontro a Recuperar. */
export const MOTIVOS = Object.freeze({
  SEM_CONEXAO: "Sem Conexão",
  SEM_ESPACO: "Sem Espaço no Aparelho",
  SEM_MIDIA: "Mídia Indisponível",
  CENA_NOVA: "Cena de Versão Mais Nova",
  LISTA: "Lista Ilegível",
  CHAVE: "Mapa Não Gravado",
  CENA: "Cena Não Gravada",
  FALHA: "Falha na Recuperação",
});

/* ============================================================ */
/* OS BLOCOS DA VERSÃO PARA JOGADORES                            */
/* ============================================================ */

/**
 * Remonta a imagem de um piso a partir dos blocos baixados (`[{ bloco, blob, largura, altura }]`), no navegador. Devolve
 * `{ blob, largura, altura }` em WebP. A largura é a do canto mais à direita, e a altura a do canto mais abaixo.
 */
export async function remontarNoNavegador(blocos) {
  const medidos = [];
  for (const b of blocos) {
    const img = await createImageBitmap(b.blob);
    const { coluna, linha } = posicaoDoBloco(b.bloco);
    medidos.push({ img, x: coluna * LADO_DO_BLOCO, y: linha * LADO_DO_BLOCO });
  }
  const largura = Math.max(...medidos.map((m) => m.x + m.img.width));
  const altura = Math.max(...medidos.map((m) => m.y + m.img.height));
  const tela = new OffscreenCanvas(largura, altura);
  const ctx = tela.getContext("2d");
  for (const m of medidos) { ctx.drawImage(m.img, m.x, m.y); m.img.close?.(); }
  const blob = await tela.convertToBlob({ type: "image/webp", quality: 0.85 });
  return { blob, largura, altura };
}

/* ============================================================ */
/* AS PEÇAS PURAS                                                */
/* ============================================================ */

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const quando = (t) => { const n = typeof t === "number" ? t : Date.parse(t ?? ""); return Number.isFinite(n) ? n : 0; };
const ehDaSala = (c) => c?.tipo === TIPO.PERSONAGEM && c?.fichaRef?.chave === CHAVE_DA_SALA;

/**
 * O Finalizado recuperado, a partir da resposta de `recuperar_encontro`. Puro. `local` é o Encontro que o aparelho já tem
 * desta Sala (ou null). Devolve `{ encontro, sessoes, encerrou }`, com `sessoes` pelo id da ficha de cada personagem ligado.
 * O ENCERRAR só roda com `encerrarPendente` e o documento ainda Em Combate.
 */
export function finalizadoRecuperado({ rec, salaId, local = null, segredo = "", membros = [], registro = null, codigo = null }) {
  if (!ehObjeto(rec?.documento)) return null;
  const { fichas, sessoes: sessoesDoBanco } = partesRecuperadas(rec.fichas);
  const montado = encontroDoDocumento(rec.documento, { fichas, sessoes: sessoesDoBanco, locais: locaisDoEncontro(local), segredo });
  if (!montado) return null;
  const ids = montado.combatentes.map((c) => c.id);
  const sessoes = {};
  for (const c of montado.combatentes) {
    if (!ehLigado(c) || !ehObjeto(sessoesDoBanco[c.id])) continue;
    sessoes[c.fichaRef.id] = sessaoDoMestre(sessoesDoBanco[c.id], { segredo, ids });
  }
  let mundo = mundoDe(montado, sessoes);
  const encerrou = !!rec.encerrarPendente && montado.status === ENCONTRO_STATUS.ATIVO;
  if (encerrou) mundo = redutorDoEncontro(mundo, { tipo: "ENCERRAR" });
  const e = mundo.encontro;
  const encontro = {
    ...e,
    id: local?.id ?? e.id,
    status: ENCONTRO_STATUS.FINALIZADO,
    ativoId: null,
    atualizadoEm: Date.now(),
    sala: {
      ...(ehObjeto(e.sala) ? e.sala : {}), id: salaId, codigo: codigo ?? local?.sala?.codigo ?? e.sala?.codigo ?? null,
      modelo: MODELO_SALA.VTT, fechadaEm: rec.fechadaEm ?? null, membros: nomesDosMembros({ membros }),
    },
    ...(registro ? { registroSala: registro } : {}),
  };
  return { encontro, sessoes: mundo.sessoes ?? {}, encerrou };
}

/**
 * A chave do VTT com as posições finais do banco por cima da do aparelho. Puro. A cena ativa fica a do aparelho quando ela
 * ainda está entre as recuperadas, senão a cena da maioria dos tokens, senão a primeira cena.
 */
export function chaveRecuperada(base, doBanco, cenasIds = []) {
  const tokens = ehObjeto(doBanco?.tokens) && Object.keys(doBanco.tokens).length ? doBanco.tokens : null;
  const contagem = new Map();
  for (const tk of Object.values(tokens ?? {})) if (tk?.cenaId) contagem.set(tk.cenaId, (contagem.get(tk.cenaId) ?? 0) + 1);
  const daMaioria = [...contagem.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
  const conhecidas = new Set([...cenasIds, ...contagem.keys()]);
  const cenaAtiva = base?.cenaAtiva && conhecidas.has(base.cenaAtiva) ? base.cenaAtiva : daMaioria ?? cenasIds[0] ?? base?.cenaAtiva ?? null;
  return {
    ...(base ?? {}),
    cenaAtiva,
    ...(ehObjeto(doBanco?.movimento) ? { movimento: { ...(base?.movimento ?? {}), ...doBanco.movimento } } : {}),
    ...(tokens ? { tokens } : {}),
  };
}

/** A cena do banco com a névoa de cada piso (`sala_nevoa`) posta no piso. Puro. Volta null se não é cena. */
export function cenaRecuperada(linha) {
  const bruto = ehObjeto(linha?.dados) ? { ...linha.dados, id: linha.cenaId ?? linha.dados.id } : null;
  if (!bruto) return null;
  if (versaoFutura(bruto)) return { futura: true, cena: bruto };
  const nevoa = ehObjeto(linha.nevoa) ? linha.nevoa : {};
  const pisos = (Array.isArray(bruto.pisos) ? bruto.pisos : []).map((p) => (
    ehObjeto(p) && ehObjeto(nevoa[p.id]) ? { ...p, nevoa: normalizarNevoa(nevoa[p.id]) } : p
  ));
  const cena = normalizarCena({ ...bruto, pisos });
  return cena ? { futura: false, cena } : null;
}

/**
 * O que a mídia pede. Puro, salvo `tem(sha)` (o depósito). Devolve `{ pisos, avulsas }`:
 * - `pisos`: `[{ cenaId, pisoId, blocos }]`, o piso com algum mapa que o aparelho não tem e com blocos na Sala;
 * - `avulsas`: os retratos e materiais da Sala que o aparelho não tem, pelo SHA-256 do caminho.
 */
export async function planoDaMidia({ cenas, midia, tem }) {
  const porPiso = new Map();
  const avulsas = [];
  for (const m of Array.isArray(midia) ? midia : []) {
    const c = lerCaminho(m?.caminho);
    if (!c) continue;
    if (c.tipo === "bloco") {
      const k = JSON.stringify([c.cena, c.piso]);
      if (!porPiso.has(k)) porPiso.set(k, []);
      porPiso.get(k).push({ ...m, bloco: c.bloco });
    } else if ((c.tipo === "retrato" || c.tipo === "material") && !(await tem(c.sha))) {
      avulsas.push({ ...m, sha: c.sha });
    }
  }
  const pisos = [];
  for (const cena of cenas) {
    for (const p of cena.pisos ?? []) {
      const blocos = porPiso.get(JSON.stringify([cena.id, p.id]));
      if (!blocos?.length) continue;
      let falta = false;
      for (const mapa of p.mapas ?? []) if (!(await tem(mapa.midia))) { falta = true; break; }
      if (falta) pisos.push({ cenaId: cena.id, pisoId: p.id, blocos: blocos.sort((a, b) => a.bloco - b.bloco) });
    }
  }
  return { pisos, avulsas };
}

/** O tamanho da imagem avulsa baixada. Vale o dos bytes: a linha do material e do retrato enviados antes da 0.21.1 veio
 *  sem largura e altura, e o depósito recusa imagem sem elas. A linha só responde quando o cabeçalho não se lê. */
async function medidasDaAvulsa(blob, linha) {
  const lido = lerCabecalho(new Uint8Array(await blob.arrayBuffer()));
  return { largura: lido?.largura ?? linha.largura ?? null, altura: lido?.altura ?? linha.altura ?? null };
}

/** O piso passa a mostrar a imagem remontada, do tamanho da cena. Puro. */
export function comMapaRemontado(cena, pisoId, sha) {
  return {
    ...cena,
    pisos: cena.pisos.map((p) => (p.id !== pisoId ? p : {
      ...p, mapas: [{ midia: sha, x: 0, y: 0, largura: cena.largura ?? null, altura: cena.altura ?? null, rotacao: 0 }],
    })),
  };
}

/* ============================================================ */
/* A REDE (trocável no assert)                                   */
/* ============================================================ */

function erroDe(error) {
  const codigo = String(error?.code ?? "");
  if (codigo === "P0001") return new ErroDaSala(error.message, { detalhe: error.details ?? null, original: error });
  return new ErroDaSala(MOTIVOS.SEM_CONEXAO, { rede: true, original: error });
}

/** O transporte de verdade, pelo cliente Supabase da nuvem pessoal (a mesma sessão de login). */
export function transporteDaRecuperacao() {
  const sb = async () => {
    const s = await clienteDaNuvem();
    if (!s) throw new ErroDaSala("Nuvem Desligada");
    return s;
  };
  return {
    async sessao() {
      const { data } = await (await sb()).auth.getSession();
      return { conta: data?.session?.user?.id ?? null, token: data?.session?.access_token ?? null };
    },
    async rpc(nome, args) {
      let r;
      try { r = await (await sb()).rpc(nome, args); } catch (e) { throw new ErroDaSala(MOTIVOS.SEM_CONEXAO, { rede: true, original: e }); }
      if (r.error) throw erroDe(r.error);
      return r.data;
    },
    async salasDoDono(conta) {
      let r;
      try {
        r = await (await sb()).from("salas").select("id,codigo,grupo,nome,dono,status,modelo,recuperada_em,fechada_em")
          .eq("dono", conta).eq("modelo", MODELO_SALA.VTT).eq("status", "fechada").is("recuperada_em", null).order("fechada_em");
      } catch (e) { throw new ErroDaSala(MOTIVOS.SEM_CONEXAO, { rede: true, original: e }); }
      if (r.error) throw erroDe(r.error);
      return r.data ?? [];
    },
    tabela: (nome, salaId, opcoes) => lerTabela(nome, salaId, opcoes),
  };
}

/** As chamadas da recuperação, por cima de um transporte. */
export function criarRedeDaRecuperacao(tr = transporteDaRecuperacao()) {
  return {
    sessao: () => tr.sessao(),
    minhasSalas: () => tr.rpc("minhas_salas", {}),
    /** O critério do banco: dono, modelo 2, fechada no banco e sem `recuperada_em`. A RLS só mostra Sala de que a conta é membro. */
    salasParaRecuperar: async (conta) => (await tr.salasDoDono(conta)).filter((s) => s.dono === conta && Number(s.modelo) === MODELO_SALA.VTT
      && s.status === "fechada" && !s.recuperada_em),
    recuperar: (salaId) => tr.rpc("recuperar_encontro", { p_sala: salaId }),
    confirmar: (salaId) => tr.rpc("confirmar_recuperacao", { p_sala: salaId }),
    segredo: async (salaId) => String((await tr.rpc("segredo_da_sala", { p_sala: salaId }))?.segredo ?? ""),
    membros: (salaId) => tr.tabela("sala_membros", salaId),
    operacoes: (salaId) => tr.tabela("sala_operacoes", salaId, { ordem: "seq" }),
    publicas: (salaId) => tr.tabela("sala_operacoes_publicas", salaId, { ordem: "seq" }),
  };
}

/** O endereço do Worker da mídia da Sala (T-32 cria a variável com este nome). Sem ele, nada se baixa. */
export const baseDaMidia = () => {
  try { return import.meta.env?.VITE_SALA_MIDIA_URL || null; } catch { return null; }
};

/* ============================================================ */
/* UMA SALA                                                      */
/* ============================================================ */

class Parada extends Error {
  constructor(motivo, detalhe = null) { super(motivo); this.motivo = motivo; this.detalhe = detalhe; }
}
const pararSe = (r, motivo) => { if (!r?.ok) throw new Parada(r?.erro === "Sem Espaço" || r?.motivo === "cota" ? MOTIVOS.SEM_ESPACO : motivo, r?.erro ?? r?.aviso ?? null); };

/**
 * O que a lista do grupo já tem desta Sala: `real` é o Encontro do criador (o id do documento, que os outros aparelhos dele
 * também guardam), e `membro` é o Finalizado de membro (`sala_<id>`) que a recuperação do modelo 1 cria no aparelho sem o
 * Encontro. A lista viva vale quando é do grupo, senão a chave do grupo.
 */
function locaisDaSala(grupo, salaId, lista, armazem) {
  const doMembro = idDoFinalizado(salaId);
  let itens;
  if (lista?.grupo === grupo) itens = lista.encontros ?? [];
  else itens = (lerListaCrua(CHAVE_LISTA[grupo], armazem) ?? []).filter(Boolean);
  return {
    real: itens.find((e) => e?.sala?.id === salaId && e.id !== doMembro) ?? null,
    membro: itens.find((e) => e?.id === doMembro) ?? null,
  };
}

/** Grava o Finalizado na lista do grupo e tira o Finalizado de membro desta Sala, se houver. */
function gravarFinalizado(grupo, encontro, membro, lista, armazem) {
  if (lista?.grupo === grupo && typeof lista.importar === "function") {
    if (membro && membro.id !== encontro.id) lista.removerVarios?.([membro.id]);
    if (lista.encontros?.some((e) => e?.id === encontro.id)) lista.atualizar(encontro.id, () => encontro);
    else lista.importar(encontro);
    return;
  }
  const crua = lerListaCrua(CHAVE_LISTA[grupo], armazem);
  if (crua === null) throw new Parada(MOTIVOS.LISTA, "Lista Ilegível");
  const fora = new Set([encontro.id, membro?.id].filter(Boolean));
  const r = gravarLista(grupo, [encontro, ...crua.filter((e) => !fora.has(e?.id))], armazem, { telaAntigaDesligada: true });
  if (!r.ok) throw new Parada(r.erro === "Sem Espaço" ? MOTIVOS.SEM_ESPACO : MOTIVOS.LISTA, r.erro ?? null);
}

/**
 * Recupera uma Sala. Devolve `{ ok: true, encontroId, encerrou }` ou `{ ok: false, motivo, adiar }`. `adiar` é a Sala que o
 * banco ainda não deu por fechada (a varredura não rodou): tenta de novo na próxima abertura, sem aviso.
 */
export async function recuperarUma({
  sala, rede, lista = null, armazem = globalThis.localStorage, lojaDeCenas, deposito, token = null,
  base = baseDaMidia(), baixar = baixarMidia, remontar = remontarNoNavegador, ponte = () => globalThis.__fmNuvemVtt,
}) {
  const salaId = sala.id;
  try {
    let rec;
    try { rec = await rede.recuperar(salaId); } catch (e) {
      if (e?.codigo === "Operação Inválida" || e?.codigo === "Sala Ausente") return { ok: false, adiar: true, motivo: e.codigo };
      throw e;
    }
    if (!ehObjeto(rec?.documento)) return { ok: false, adiar: true, motivo: "Sem Documento" };
    if (rec.recuperadaEm) return { ok: true, encontroId: null, encerrou: false, ja: true };
    const [segredo, membros, operacoes, publicas] = await Promise.all([
      rede.segredo(salaId).catch(() => ""), rede.membros(salaId), rede.operacoes(salaId), rede.publicas(salaId),
    ]);
    const retrato = {
      operacoes: Object.fromEntries(operacoes.map((o) => [o.seq, o])),
      publicas: Object.fromEntries(publicas.map((p) => [p.seq, p])),
    };
    const registro = registroParaGuardar(retrato, { ehMestre: true });

    /* 1 e 2. O Finalizado na lista. O Encontro que já recebeu um Finalizado e foi Reaberto no aparelho fica. */
    const grupo = sala.grupo;
    const { real: local, membro } = locaisDaSala(grupo, salaId, lista, armazem);
    const fim = finalizadoRecuperado({ rec, salaId, local, segredo, membros, registro, codigo: sala.codigo });
    if (!fim) throw new Parada(MOTIVOS.FALHA, "Documento Ilegível");
    const reaberto = !!local?.sala?.fechadaEm && local.status !== ENCONTRO_STATUS.FINALIZADO;
    const encontroId = fim.encontro.id;
    if (!reaberto) {
      gravarFinalizado(grupo, fim.encontro, membro, lista, armazem);

      /* 3. A sessão do personagem do próprio criador volta para a Ficha, se a da Sala for a mais nova. */
      for (const c of fim.encontro.combatentes) {
        if (!ehLigado(c) || ehDaSala(c) || !fim.sessoes[c.fichaRef.id]) continue;
        if (!salaMaisNova({ fichaId: c.fichaRef.id, sessaoEm: null }, armazem, rec.fechadaEm)) continue;
        try { aplicarRemoto(c.fichaRef.id, fim.sessoes[c.fichaRef.id]); } catch { /* a Ficha segue com a de antes */ }
      }
    }

    if (!vttLigado(armazem, grupo)) return { ok: true, encontroId, encerrou: false, soFinalizado: true };
    if (await ponte()?.garantirLeitura?.() === false) throw new Parada(MOTIVOS.SEM_CONEXAO, "Nuvem Pessoal");

    /* 5. As cenas (antes da chave, que aponta para elas). */
    const cenas = [];
    for (const linha of Array.isArray(rec.cenas) ? rec.cenas : []) {
      const r = cenaRecuperada(linha);
      if (!r) continue;
      if (r.futura) throw new Parada(MOTIVOS.CENA_NOVA, linha.cenaId ?? null);
      cenas.push(r.cena);
    }
    const lojaCenas = lojaDeCenas();
    const paraGravar = [];
    for (const cena of cenas) {
      let textoLocal = null;
      try { textoLocal = armazem.getItem(chaveDaCena(cena.id)); } catch { textoLocal = null; }
      let doAparelho = null;
      try { doAparelho = textoLocal ? JSON.parse(textoLocal) : null; } catch { doAparelho = null; }
      if (doAparelho && versaoFutura(doAparelho)) throw new Parada(MOTIVOS.CENA_NOVA, cena.id);
      // A mexida no aparelho depois do fechamento vence.
      if (doAparelho && quando(doAparelho.atualizadoEm) > quando(rec.fechadaEm)) continue;
      paraGravar.push(cena);
    }

    /* 6. A mídia, antes de gravar as cenas: o piso remontado muda o mapa da cena. */
    const plano = await planoDaMidia({ cenas: paraGravar, midia: rec.midia, tem: (sha) => deposito.tem(sha) });
    if ((plano.pisos.length || plano.avulsas.length) && (!base || !token)) throw new Parada(MOTIVOS.SEM_MIDIA, "Sem Endereço da Mídia");
    const finais = new Map(paraGravar.map((c) => [c.id, c]));
    for (const piso of plano.pisos) {
      const baixados = [];
      for (const b of piso.blocos) {
        const r = await baixar({ base, token, caminho: b.caminho });
        if (!r?.ok) throw new Parada(MOTIVOS.SEM_MIDIA, b.caminho);
        baixados.push({ bloco: b.bloco, blob: r.blob, largura: b.largura ?? null, altura: b.altura ?? null });
      }
      const img = await remontar(baixados);
      const g = await deposito.guardar(img.blob, { largura: img.largura, altura: img.altura, nomeOriginal: `${piso.cenaId}-${piso.pisoId}.webp` });
      pararSe(g, MOTIVOS.SEM_MIDIA); // a cota cheia o `pararSe` já chama de Sem Espaço
      finais.set(piso.cenaId, comMapaRemontado(finais.get(piso.cenaId), piso.pisoId, g.sha256));
    }
    for (const a of plano.avulsas) {
      const r = await baixar({ base, token, caminho: a.caminho });
      if (!r?.ok) throw new Parada(MOTIVOS.SEM_MIDIA, a.caminho);
      const g = await deposito.guardar(r.blob, { ...(await medidasDaAvulsa(r.blob, a)), esperado: a.sha });
      pararSe(g, MOTIVOS.SEM_MIDIA);
    }
    for (const cena of finais.values()) {
      const r = await lojaCenas.gravarCena(cena, { grupo });
      pararSe(r, MOTIVOS.CENA);
    }

    /* 4. A chave do VTT, pelo caminho único. */
    if (!reaberto) {
      const r = gravarVttDoEncontro(encontroId, (b) => chaveRecuperada(b, rec.chaveVtt, cenas.map((c) => c.id)), {
        armazem, grupo, idsDosCombatentes: fim.encontro.combatentes.map((c) => c.id),
      });
      pararSe(r, MOTIVOS.CHAVE);
    }

    /* 7. Tudo gravado: confirma, e a mídia vai para a fila. */
    await rede.confirmar(salaId);
    marcarRecebida(salaId, armazem);
    return { ok: true, encontroId, encerrou: fim.encerrou, reaberto };
  } catch (e) {
    if (e instanceof Parada) return { ok: false, motivo: e.motivo, detalhe: e.detalhe };
    return { ok: false, motivo: e?.rede ? MOTIVOS.SEM_CONEXAO : MOTIVOS.FALHA, detalhe: e?.codigo ?? e?.message ?? null };
  }
}

/* ============================================================ */
/* O ESTADO DOS AVISOS                                           */
/* ============================================================ */

let estado = Object.freeze({ recuperados: [], aRecuperar: [], rodando: false });
const ouvintes = new Set();
function mudar(fn) {
  estado = Object.freeze(fn(estado));
  for (const o of [...ouvintes]) { try { o(); } catch { /* quem ouve não derruba a recuperação */ } }
}

/** `{ recuperados: [{ salaId, nome, encontroId }], aRecuperar: [{ salaId, nome, motivo }], rodando }`, a mesma referência até mudar. */
export const estadoDaRecuperacao = () => estado;
/** Avisa a cada mudança. Devolve o cancelamento (no molde do `useSyncExternalStore`). */
export function ouvirRecuperacao(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); }
/** Tira o aviso de uma Sala da tela. */
export function dispensarAviso(salaId) {
  mudar((s) => ({ ...s, recuperados: s.recuperados.filter((x) => x.salaId !== salaId), aRecuperar: s.aRecuperar.filter((x) => x.salaId !== salaId) }));
}

function anotar(sala, r) {
  const nome = sala.nome || "Encontro";
  mudar((s) => {
    const sem = { recuperados: s.recuperados.filter((x) => x.salaId !== sala.id), aRecuperar: s.aRecuperar.filter((x) => x.salaId !== sala.id) };
    if (r.ok && !r.ja) return { ...s, ...sem, recuperados: [...sem.recuperados, { salaId: sala.id, nome, encontroId: r.encontroId }] };
    if (!r.ok && !r.adiar) return { ...s, ...sem, aRecuperar: [...sem.aRecuperar, { salaId: sala.id, nome, motivo: r.motivo }] };
    return { ...s, ...sem };
  });
}

/* ============================================================ */
/* AO ABRIR A LISTA DE ENCONTROS                                 */
/* ============================================================ */

/**
 * Recupera todas as Salas desta conta que esperam. `lista()` devolve a lista viva da tela (a que a ponte sob demanda entregou),
 * lida na hora de gravar. A do modelo 1 (`recuperarSalasFechadas`) roda antes, e as duas nunca gravam o mesmo Encontro ao
 * mesmo tempo. A Sala de um grupo sem o mapa ligado recebe só a lista e a sessão do criador, sem aviso.
 */
export async function recuperarEncontrosDoCriador({
  lista = () => null, armazem = globalThis.localStorage, rede = criarRedeDaRecuperacao(), lojaDeCenas = null, deposito = null,
  base = baseDaMidia(), baixar = baixarMidia, remontar = remontarNoNavegador, antes = null, so = null, ponte,
} = {}) {
  const comMapa = (sala) => vttLigado(armazem, sala.grupo);
  // Sem a nuvem (site só local) ou sem conta, nada, e em silêncio.
  const { conta = null, token = null } = (await rede.sessao().catch(() => null)) ?? {};
  if (!conta) return [];
  const viva = lista();
  if (antes) await antes(viva);
  // `minhas_salas` passa a varredura antes, e a parada fecha no banco.
  await rede.minhasSalas().catch(() => []);
  const salas = (await rede.salasParaRecuperar(conta)).filter((s) => !so || s.id === so);
  if (!salas.length) return [];
  const mapa = salas.some(comMapa);
  const loja = !mapa ? null : lojaDeCenas ?? (await import("../systems/afty/encontros/vtt/cena-loja")).lojaDeCenasDoAparelho;
  const dep = !mapa ? null : deposito ?? (await import("../systems/afty/encontros/vtt/midia")).depositoDoAparelho();
  mudar((s) => ({ ...s, rodando: true }));
  const feitas = [];
  try {
    for (const sala of salas) {
      const r = await recuperarUma({ sala, rede, lista: lista(), armazem, lojaDeCenas: loja, deposito: dep, token, base, baixar, remontar, ponte });
      if (comMapa(sala)) anotar(sala, r);
      feitas.push({ salaId: sala.id, ...r });
    }
  } finally {
    mudar((s) => ({ ...s, rodando: false }));
  }
  return feitas;
}

let naPagina = null;

/**
 * O gatilho da ponte sob demanda (`src/celular/usar-lista-adiada.js`): uma vez por página, depois de a lista viva chegar.
 * A recuperação do modelo 1 vem antes, com o `importar` da lista viva (é a mesma promessa que o App já pediu).
 */
export function recuperarAoAbrirALista({ lista, armazem = globalThis.localStorage } = {}) {
  naPagina ??= recuperarEncontrosDoCriador({
    lista, armazem,
    antes: async (viva) => {
      const importarPorGrupo = viva?.grupo && typeof viva.importar === "function" ? { [viva.grupo]: viva.importar } : {};
      await recuperarSalasFechadas({ armazem, importarPorGrupo }).catch(() => []);
    },
  }).catch((e) => { console.warn("[sala] recuperação do modelo 2", e?.codigo ?? e); naPagina = null; return []; });
  return naPagina;
}

/** O botão Recuperar do aviso Encontro a Recuperar: tenta de novo só aquela Sala. */
export function tentarDeNovo(salaId, opcoes = {}) {
  return recuperarEncontrosDoCriador({ ...opcoes, so: salaId })
    .catch((e) => { console.warn("[sala] recuperação do modelo 2", e?.codigo ?? e); return []; });
}

/** Só para os asserts: esquece a rodada da página e os avisos. */
export function esquecerParaTeste() {
  naPagina = null;
  estado = Object.freeze({ recuperados: [], aRecuperar: [], rodando: false });
}


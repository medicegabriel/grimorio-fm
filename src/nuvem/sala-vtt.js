/* O MAPA NA SALA (VTT dos Encontros, tarefa T-32, entrega E-18, 2026-12-21).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 2.8, 3.4, 4.5, 4.6, 4.8, 4.9 e 6.3, contratos C-09 e C-15.

   QUATRO PARTES, nesta ordem:
     1. O REGISTRO DAS AÇÕES. Cada escrita do mapa na Sala é uma ação com id, RPC, papéis e corpo. `sala-notas.js` (T-45) e
        `sala-extensoes.js` (T-47) chamam `registrarAcaoDaSala` do próprio arquivo e não abrem este. A SalaPagina os carrega
        sozinha quando existirem.
     2. A SUBIDA DA CENA. `prepararMapaDaSala` é o gancho da abertura: as cenas que o Encontro usa e os blocos da imagem sobem
        ANTES da publicação, e portanto antes de qualquer jogador entrar.
     3. O LADO DO MESTRE, `criarMapaDaSala`: as tabelas canônicas viram a `fonteVtt` do `useEncontro`, a loja de cenas e a
        fonte de imagens que a tela do Encontro já sabe usar. Toda ação aparece na hora e volta atrás se o banco recusar.
     4. O LADO DO JOGADOR, `criarVistaDaSala`: SÓ as linhas da própria conta (vista de tokens, área e concessões). Nada aqui
        esconde: o que a tela não mostra é porque o banco não entregou.

   ⚠ NENHUM CORTE MORA AQUI. Oculto, camada do Mestre, porta secreta e o piso do outro são cortados pelo projetor e pela RLS.

   ONDE MORA CADA PARTE DA CHAVE DO VTT (C-01) NA SALA. Os tokens e a trilha são tabelas. O modo e as exceções do movimento, a
   visão e o resto da mesa (cena ativa, avulsos, limite, diagonal, automação, tamanho manual e luz presa) moram em
   `documento.regras`, que só os Mestres leem, e andam pelo lance como qualquer mudança do Encontro.

   GEOMETRIA. `gravar_cena` recebe os blocos SEM parede e SEM porta: a parede e a porta do jogador vêm de
   `sala_vista_area.area.elementos`, já recortadas pela área. Um bloco da borda com a parede inteira contaria o que há fora
   da vista, e um bloco só lembrado contaria o estado de agora da porta (T-69).

   TEMPO REAL. As mudanças chegam pelo tópico `sala:<id>:todos:<época>`. O tópico dos Mestres é da lista da Sala (sala-lance.js)
   e o pessoal é do projetor e das reações: escutar tabela num canal já aberto é erro no cliente do Supabase. Evento de
   Broadcast pode ser somado a um canal aberto, e é assim que o ping e a máscara entram nos tópicos deles.

   Quem liga o mapa confere `vttLigado` antes (só o `esquecerMapa` roda sempre). Só importa folhas. */

import { chaveDaCena, normalizarCena, versaoFutura } from "../systems/afty/encontros/vtt/contrato-cena.js";
import { buscarImagem } from "../systems/afty/encontros/vtt/imagem-de-fora.js";
import { normalizarChaveVtt, TRILHA_MAX } from "../systems/afty/encontros/vtt/contrato-chave.js";
import { normalizarRegrasDeMovimento } from "../systems/afty/encontros/vtt/contrato-vista.js";
import { bloqueioNoPiso } from "../systems/afty/encontros/vtt/paredes.js";
import { MODO, arteDoRetrato } from "../systems/afty/encontros/vtt/telas/retrato-do-token.js";
import { lerCabecalho } from "../systems/afty/encontros/vtt/importar/limites.js";
import { LADO_DO_BLOCO as LADO_LOCAL, manifestoDaImagem, nomeDoBloco, pisoDaCena } from "../systems/afty/encontros/vtt/telas/mapas.js";
import { caminhoMascarado, EVENTO_DA_MASCARA } from "./sala-arte.js";
import { EVENTO_DA_MEDIDA } from "./sala-medidas.js";
import {
  baixarMidia, BLOCOS_POR_LINHA, caminhoDoBloco, caminhoDoRetrato, enviarMidia, faltaNoWorker, gradeDaMidia, indiceDoBloco,
  LADO_DO_BLOCO, paraWebp, RECUSAS_POR_TETO, sha256Hex,
} from "./sala-midia.js";

export const AVISOS_DO_MAPA = Object.freeze({
  SEM_PERMISSAO: "Sem Permissão",
  ACAO_AUSENTE: "Ação Indisponível",
  MAPA_DESLIGADO: "Mapa Desligado",
  VERSAO_MUDOU: "Versão Mudou",
  MOVIDO: "Movido por Outra Pessoa",
  APROVACAO: "Precisa de Aprovação",
  ENVIANDO: "Enviando a Cena para a Sala",
  SEM_IMAGENS: "Imagens do Mapa Não Enviadas",
  CENA_FALHOU: "Não Foi Possível Enviar a Cena",
  CENA_AUSENTE: "Cena Não Encontrada",
  CENA_LIMITE: "Cena no Limite",
  MESA_LIMITE: "Mapa no Limite",
  VISTA_EM_PREPARO: "Vista em Preparo",
  SEM_CONEXAO: "Sem Conexão com a Sala",
});
const A = AVISOS_DO_MAPA;

export const JUNTAR_LEITURAS_MS = 120;
export const RELER_MS = 45_000;
/** De quanto em quanto tempo a leitura periódica também pergunta se o mapa segue ligado no servidor. */
export const SONDAR_MS = 120_000;
export const JUNTAR_EDICOES_MS = 250;
const TENTAR_DE_NOVO_MS = 3_000;
const COMBATENTE_AUSENTE = "Combatente Ausente";
const ESPERA_PELO_DOCUMENTO_MS = 500;
const ESPERAS_PELO_DOCUMENTO = 20;
const TENTATIVAS = 3;
const ENVIOS_JUNTOS = 4;
const TETO_DAS_REGRAS = 16_000; // o banco aceita 16.384 bytes de jsonb em `documento.regras`
const TETO_DA_CENA = 1_900_000;
const PING_NA_TELA_MS = 3_600;
const RELIGAR_MS = 3_000;

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const numero = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const quando = (v) => { const n = Date.parse(v ?? ""); return Number.isFinite(n) ? n : null; };
const chaveDe = (...partes) => JSON.stringify(partes);
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const falha = (codigo) => Object.assign(new Error(codigo), { codigo });
const codigoDe = (e) => e?.codigo ?? e?.message ?? "Falha na Sala";

/** Id de operação novo, no formato que o banco aceita. */
export function opDoMapa(prefixo = "mapa") {
  const b = new Uint8Array(9);
  globalThis.crypto.getRandomValues(b);
  return `${prefixo}:${Date.now().toString(36)}:${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** Bytes de um valor como jsonb, por cima (o banco põe espaço depois de vírgula e de dois-pontos). */
const bytesDoJson = (v) => {
  const texto = JSON.stringify(v) ?? "";
  return new TextEncoder().encode(texto).length + (texto.match(/[,:]/g)?.length ?? 0);
};

/* ============================================================ */
/* 1. O REGISTRO DAS AÇÕES                                       */
/* ============================================================ */

const registro = new Map();
const MESTRE = Object.freeze(["mestre"]);
const TODOS = Object.freeze(["mestre", "jogador", "espectador"]);

/**
 * Põe uma ação da Sala no registro. `corpo(args)` devolve os argumentos da RPC sem `p_sala` e sem `p_op`, que o executor
 * acrescenta (`semOp` para a RPC que não tem operação). `papeis` ausente é só o Mestre. O papel daqui só poupa a viagem:
 * quem decide é o banco. O mesmo id troca o anterior.
 */
export function registrarAcaoDaSala({ id, rpc, corpo, papeis = MESTRE, semOp = false }) {
  if (typeof id !== "string" || !id || typeof rpc !== "string" || !rpc || typeof corpo !== "function") {
    throw new Error(`Ação da Sala Inválida: ${id ?? "sem id"}`);
  }
  const acao = Object.freeze({ id, rpc, corpo, papeis: Object.freeze([...papeis]), semOp });
  registro.set(id, acao);
  return acao;
}

export const acoesRegistradas = () => [...registro.keys()].sort();

/** O executor de uma Sala. `executar(id, args, { op })` devolve o que a RPC devolveu, ou lança erro com `codigo`. */
export function criarAcoesDaSala({ salaId, rpc, papel = () => "mestre" }) {
  return {
    tem: (id) => registro.has(id) && registro.get(id).papeis.includes(papel()),
    async executar(id, args = {}, { op = null } = {}) {
      const acao = registro.get(id);
      if (!acao) throw falha(A.ACAO_AUSENTE);
      if (!acao.papeis.includes(papel())) throw falha(A.SEM_PERMISSAO);
      return rpc(acao.rpc, { p_sala: salaId, ...(acao.semOp ? {} : { p_op: op ?? opDoMapa(id) }), ...acao.corpo(args) });
    },
  };
}

const doMovimento = (a) => ({
  p_combatente: a.combatente, p_versao: a.versao, p_x: a.x, p_y: a.y, p_caminho: a.caminho?.length ? a.caminho : null,
  p_custo_m: a.custoM ?? null, p_elevacao: a.elevacao ?? null,
});
for (const acao of [
  { id: "gravarCena", rpc: "gravar_cena", corpo: (a) => ({ p_cena_id: a.cenaId, p_versao: a.versao ?? 0, p_dados: a.dados, p_blocos: [] }) },
  {
    id: "colocarToken", rpc: "colocar_token",
    corpo: (a) => ({
      p_combatente: a.combatente, p_cena_id: a.cenaId, p_piso: a.piso, p_x: a.x, p_y: a.y, p_elevacao: a.elevacao ?? 0,
      p_escondido: a.escondido === true,
    }),
  },
  { id: "tirarToken", rpc: "tirar_token", corpo: (a) => ({ p_combatente: a.combatente }) },
  { id: "moverToken", rpc: "mover_token", papeis: ["mestre", "jogador"], corpo: doMovimento },
  { id: "pedirMovimento", rpc: "pedir_movimento", papeis: ["jogador"], corpo: doMovimento },
  { id: "responderMovimento", rpc: "responder_movimento", corpo: (a) => ({ p_pedido: a.pedido, p_aceitar: a.aceitar === true }) },
  {
    id: "abrirPorta", rpc: "abrir_porta", papeis: ["mestre", "jogador"],
    corpo: (a) => ({ p_combatente: a.combatente ?? null, p_cena_id: a.cenaId, p_piso: a.piso, p_porta: a.porta, p_estado: a.estado }),
  },
  {
    id: "gravarNevoa", rpc: "gravar_nevoa",
    corpo: (a) => ({ p_cena_id: a.cenaId, p_piso: a.piso, p_versao: a.versao ?? 0, p_dados: a.dados }),
  },
  {
    id: "gravarDesenho", rpc: "gravar_desenho", papeis: ["mestre", "jogador"],
    corpo: (a) => ({ p_desenho_id: a.desenho, p_cena_id: a.cenaId, p_piso: a.piso, p_dados: a.dados, p_publico: a.publico }),
  },
  { id: "apagarDesenho", rpc: "apagar_desenho", papeis: ["mestre", "jogador"], corpo: (a) => ({ p_desenho_id: a.desenho }) },
  {
    id: "ping", rpc: "emitir", papeis: TODOS, semOp: true,
    corpo: (a) => ({
      p_publico: a.conta ? "conta" : "mestres", p_conta: a.conta ?? null, p_evento: "ping",
      p_payload: { cenaId: a.cenaId, piso: a.piso, x: a.x, y: a.y, ...(a.de ? { de: a.de } : {}) },
    }),
  },
]) registrarAcaoDaSala(acao);

/* ============================================================ */
/* O TRANSPORTE                                                  */
/* ============================================================ */

const saindo = new Map(); // tópico -> a saída em andamento: abrir de novo antes de ela terminar devolveria o canal velho

/** O caminho de verdade até o Supabase. `cliente()` é o da nuvem pessoal e `rpc` o de `transporteSupabase` (sala-lance.js). */
export function transporteDoMapa({ cliente, rpc }) {
  const pegar = async () => {
    const sb = await cliente();
    if (!sb) throw falha("Nuvem Desligada");
    return sb;
  };
  const sair = (sb, topico, canal) => {
    const fim = Promise.resolve(sb.removeChannel(canal)).catch(() => {}).then(() => { if (saindo.get(topico) === fim) saindo.delete(topico); });
    saindo.set(topico, fim);
  };
  return {
    rpc,
    async ler(tabela, colunas, { igual: filtros = {}, em = {}, ordem = "id", desc = false, limite = null } = {}) {
      const sb = await pegar();
      const linhas = [];
      const passo = limite ?? 1000;
      for (let de = 0; ; de += passo) {
        let q = sb.from(tabela).select(colunas);
        for (const [c, v] of Object.entries(filtros)) q = q.eq(c, v);
        for (const [c, v] of Object.entries(em)) q = q.in(c, v);
        const r = await q.order(ordem, { ascending: !desc }).range(de, de + passo - 1);
        if (r.error) throw Object.assign(falha("Sem Conexão"), { rede: true, original: r.error });
        linhas.push(...r.data);
        if (limite || r.data.length < passo) return linhas;
      }
    },
    /** As mudanças de várias tabelas num canal só deste módulo. `aoEntrar` roda a cada entrada, para reler o que se perdeu. */
    async ouvirTabelas(topico, tabelas, salaId, fn, aoEntrar) {
      const sb = await pegar();
      await saindo.get(topico);
      await sb.realtime.setAuth();
      const canal = sb.channel(topico, { config: { private: true } });
      for (const table of tabelas) {
        canal.on("postgres_changes", { event: "*", schema: "public", table, filter: `sala_id=eq.${salaId}` }, () => fn(table));
      }
      canal.subscribe((estado) => { if (estado === "SUBSCRIBED") aoEntrar?.(); });
      return () => sair(sb, topico, canal);
    },
    /**
     * Os eventos de Broadcast de um tópico que outra parte da Sala também usa. A outra parte fecha e abre o canal quando quer (as
     * Reações, a cada rodada), então a ligação é conferida de tempo em tempo e refeita, e `aoReligar` avisa que algo pode ter
     * passado. Com `soExistente` o canal nunca nasce aqui: o dono dele ainda vai pôr escuta de tabela. E quando o dono sai dele,
     * `aoReligar` avisa também: a época pode ter andado, e quem escuta confere o endereço.
     */
    async ouvirEventos(topico, eventos, fn, { soExistente = false, aoReligar = null } = {}) {
      const sb = await pegar();
      await saindo.get(topico);
      await sb.realtime.setAuth();
      let vivo = true;
      let canal = null;
      let meu = false;
      let fora = false;
      const ligar = () => {
        const existente = (sb.getChannels?.() ?? []).find((c) => c.topic === `realtime:${topico}`) ?? null;
        if (canal && existente === canal) return;
        if (!existente && soExistente) {
          if (canal && !fora) aoReligar?.();
          fora = true;
          return;
        }
        fora = false;
        const outraVez = canal !== null;
        canal = existente ?? sb.channel(topico, { config: { private: true } });
        meu = !existente;
        for (const event of eventos) canal.on("broadcast", { event }, (m) => { if (vivo) fn(event, m?.payload ?? null); });
        if (meu) canal.subscribe();
        if (outraVez) aoReligar?.();
      };
      ligar();
      const parar = RELOGIO.aCada(ligar, RELIGAR_MS);
      return () => { vivo = false; parar(); if (meu && canal) sair(sb, topico, canal); };
    },
    /**
     * Um canal em que o cliente também ENVIA, sem o banco (a medida ao vivo). A entrada recusada, como no banco que ainda não tem
     * `pode_medir`, fecha o canal e não tenta de novo: quem o pediu abre outro quando a época mudar.
     */
    async abrirMedida(topico, { aoReceber, aoEntrar }) {
      const sb = await pegar();
      await saindo.get(topico);
      await sb.realtime.setAuth();
      const canal = sb.channel(topico, { config: { private: true, broadcast: { self: false, ack: false } } });
      let dentro = false;
      let entrou = false;
      let fora = false;
      const fechar = () => { if (fora) return; fora = true; dentro = false; sair(sb, topico, canal); };
      canal.on("broadcast", { event: EVENTO_DA_MEDIDA }, (m) => { if (!fora) aoReceber(m?.payload ?? null); });
      canal.subscribe((estado, e) => {
        if (fora) return;
        dentro = estado === "SUBSCRIBED";
        if (dentro) { entrou = true; aoEntrar(); } else if (estado === "CHANNEL_ERROR" && !entrou && /unauthorized|permission/i.test(e?.message ?? "")) fechar();
      });
      return { enviar: (payload) => { if (dentro) Promise.resolve(canal.send({ type: "broadcast", event: EVENTO_DA_MEDIDA, payload })).catch(() => {}); }, sair: fechar };
    },
  };
}

const RELOGIO = Object.freeze({
  agora: () => Date.now(),
  depois: (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); },
  aCada: (fn, ms) => { const t = setInterval(fn, ms); return () => clearInterval(t); },
});

/** Pergunta se o mapa está ligado no servidor, sem gravar nem enviar nada: o público inválido é recusado depois do interruptor. */
export async function mapaLigado({ rpc, salaId }) {
  try {
    await rpc("emitir", { p_sala: salaId, p_publico: null, p_conta: null, p_evento: "sonda", p_payload: {} });
    return true;
  } catch (e) {
    if (e?.rede) throw e;
    // Mapa Desligado, ou o banco sem o SQL do VTT. A recusa que diz que o mapa está ligado é a do público inválido.
    return codigoDe(e) === "Operação Inválida";
  }
}

/** A mídia de uma Sala: `enviar` e `baixar`, sem endereço do Worker nada sobe e nada desce. `token()` é o JWT de agora. */
export function criarMidiaDaSala({ salaId, rpc, base, token, enviar = enviarMidia, baixar = baixarMidia, faltando = faltaNoWorker }) {
  return {
    ligada: () => !!base,
    async falta(caminho) {
      return base ? faltando({ base, token: await token(), caminho }) : false;
    },
    async enviar(caminho, bytes, largura = null, altura = null) {
      if (!base) return { ok: false, aviso: A.SEM_IMAGENS };
      // O material e o retrato chegam sem tamanho. A linha do banco precisa dele: a recuperação da Sala fechada não guarda imagem sem.
      const lido = largura && altura ? null : lerCabecalho(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
      largura ??= lido?.largura ?? null;
      altura ??= lido?.altura ?? null;
      return enviar({
        base, token: await token(), sala: salaId, opId: opDoMapa("midia"), caminho, bytes, largura, altura,
        rpc: async (nome, args) => {
          try { return { data: await rpc(nome, args), error: null }; } catch (e) { return { data: null, error: { message: codigoDe(e) } }; }
        },
      });
    },
    async baixar(caminho) {
      if (!base || !caminho) return null;
      const r = await baixar({ base, token: await token(), caminho });
      return r.ok ? r.blob : null;
    },
  };
}

/* ============================================================ */
/* 2. A SUBIDA DA CENA                                           */
/* ============================================================ */

/** O mapa de um piso que tem lugar na cena: é ele que o projetor usa para a grade dos blocos. */
const mapaComLugar = (piso) => (piso?.mapas ?? []).find((m) => m?.midia && m.largura > 0 && m.altura > 0) ?? null;

/**
 * A cena como vai ao banco e as imagens que sobem com ela. Cada mapa leva o tamanho da própria imagem (`imagem`), para o
 * co-Mestre, que não tem a imagem no aparelho, saber a grade dos blocos e poder projetar.
 */
export function materialDaCena(cena, manifestos = {}) {
  const { id, ...resto } = cena;
  const imagens = [];
  const pisos = (cena.pisos ?? []).map((piso) => {
    const mapas = (piso.mapas ?? []).map((m) => {
      const manifesto = manifestos[m.midia];
      return manifesto ? {
        ...m, largura: m.largura ?? manifesto.largura, altura: m.altura ?? manifesto.altura,
        imagem: { largura: manifesto.largura, altura: manifesto.altura },
      } : m;
    });
    const mapa = mapaComLugar({ mapas });
    const manifesto = mapa ? manifestos[mapa.midia] : null;
    const grade = manifesto ? gradeDaMidia(mapa, manifesto) : null;
    if (grade) imagens.push({ piso: piso.id, midia: mapa.midia, manifesto, grade });
    return { ...piso, mapas };
  });
  return { cenaId: id, dados: { ...resto, pisos }, imagens };
}

/** Os recortes de 512 px de uma imagem, cada um com o pedaço do depósito de onde ele sai. */
export function recortesDaImagem({ manifesto, grade }) {
  const largura = Math.ceil(manifesto.largura / 2 ** grade.nivel);
  const altura = Math.ceil(manifesto.altura / 2 ** grade.nivel);
  const lado = manifesto.lado ?? LADO_LOCAL;
  const out = [];
  for (let linha = 0; linha < grade.linhas; linha++) {
    for (let coluna = 0; coluna < grade.colunas; coluna++) {
      const x = coluna * LADO_DO_BLOCO;
      const y = linha * LADO_DO_BLOCO;
      const [c, l] = [Math.floor(x / lado), Math.floor(y / lado)];
      out.push({
        bloco: indiceDoBloco(coluna, linha), nome: nomeDoBloco(grade.nivel, c, l), sx: x - c * lado, sy: y - l * lado,
        largura: Math.min(LADO_DO_BLOCO, largura - x), altura: Math.min(LADO_DO_BLOCO, altura - y),
      });
    }
  }
  return out;
}

/** O recorte em WebP limpo. Devolve `{ ok, bytes }` ou `{ ok: false, aviso }`, como `paraWebp`. */
export async function recortarNoNavegador(blob, { sx, sy, largura, altura }) {
  const imagem = await createImageBitmap(blob, sx, sy, largura, altura);
  try { return await paraWebp(imagem); } finally { imagem.close?.(); }
}

async function emParalelo(itens, quantos, fazer) {
  const fila = [...itens];
  await Promise.all(Array.from({ length: Math.min(quantos, fila.length) }, async () => {
    while (fila.length) await fazer(fila.shift());
  }));
}

/**
 * Sobe os blocos das imagens de uma cena. `jaTem(caminho)` pula o que a Sala já tem. Para na primeira falha: sem espaço ou
 * sem WebP, o próximo falharia igual. Volta `{ enviados, aviso }`.
 */
export async function enviarImagensDaCena({ salaId, cenaId, imagens, deposito, midia, recortar = recortarNoNavegador, jaTem = () => false }) {
  let enviados = 0;
  let aviso = midia.ligada() || !imagens.length ? null : A.SEM_IMAGENS;
  if (aviso) return { enviados, aviso };
  const pedacos = new Map(); // o mesmo pedaço do depósito serve a dezesseis recortes
  for (const imagem of imagens) {
    const faltam = recortesDaImagem(imagem).map((r) => ({ ...r, caminho: caminhoDoBloco(salaId, cenaId, imagem.piso, r.bloco) }))
      .filter((r) => r.caminho && !jaTem(r.caminho));
    await emParalelo(faltam, ENVIOS_JUNTOS, async (r) => {
      if (aviso) return;
      try {
        const chave = `${imagem.midia}/${r.nome}`;
        if (!pedacos.has(chave)) pedacos.set(chave, deposito.lerBloco(imagem.midia, r.nome));
        const blob = await pedacos.get(chave);
        if (!blob) { aviso ??= A.SEM_IMAGENS; return; }
        const webp = await recortar(blob, r);
        if (!webp.ok) { aviso ??= webp.aviso; return; }
        const envio = await midia.enviar(r.caminho, webp.bytes, r.largura, r.altura);
        if (envio.ok) enviados += 1; else aviso ??= envio.aviso;
      } catch (e) {
        console.warn("[sala] bloco do mapa", e?.message ?? e);
        aviso ??= A.SEM_IMAGENS;
      }
    });
    pedacos.clear();
    if (aviso) break;
  }
  return { enviados, aviso };
}

/**
 * Os blocos registrados cujo arquivo não chegou (a aba fechou no meio do envio). `registrar_midia` vem antes do PUT, então a
 * linha sozinha não prova que o arquivo está lá, e sem isto ele nunca subiria (T-61).
 */
export async function blocosSemArquivo({ salaId, cenaId, imagens, midia, registrados }) {
  const faltam = new Set();
  if (!midia.falta) return faltam;
  const caminhos = imagens.flatMap((i) => recortesDaImagem(i).map((r) => caminhoDoBloco(salaId, cenaId, i.piso, r.bloco)))
    .filter((c) => c && registrados.has(c));
  await emParalelo(caminhos, ENVIOS_JUNTOS, async (c) => { if (await midia.falta(c).catch(() => false)) faltam.add(c); });
  return faltam;
}

/** As cenas que uma chave do VTT usa: a ativa primeiro, e as dos tokens. */
export const cenasDaChave = (chave) => [...new Set([chave?.cenaAtiva, ...Object.values(chave?.tokens ?? {}).map((t) => t.cenaId)].filter(Boolean))];

/** Sobe uma cena nova (a que já está no banco fica como está). Volta `{ ok, versao?, aviso }`, com o aviso das imagens. */
export async function subirCena({ salaId, cena, acoes, deposito, midia, recortar, jaTem }) {
  const shas = (cena.pisos ?? []).flatMap((p) => (p.mapas ?? []).map((m) => m.midia)).filter(Boolean);
  const manifestos = shas.length ? await deposito.manifestos(shas).catch(() => ({})) : {};
  const { cenaId, dados, imagens } = materialDaCena(cena, manifestos);
  if (bytesDoJson(dados) > TETO_DA_CENA) return { ok: false, aviso: A.CENA_LIMITE };
  let versao = null;
  try {
    versao = Number((await acoes.executar("gravarCena", { cenaId, versao: 0, dados }))?.versao) || 1;
  } catch (e) {
    if (codigoDe(e) !== A.VERSAO_MUDOU) return { ok: false, aviso: codigoDe(e), rede: e?.rede === true };
  }
  const r = await enviarImagensDaCena({ salaId, cenaId, imagens, deposito, midia, recortar, jaTem });
  return { ok: true, versao, aviso: r.aviso };
}

/* ---------- a mesa em documento.regras ---------- */

const MODOS = ["livre", "naVez", "aprovacao"];
const extrasDoToken = (t) => ({ ...(t.tamanhoManual ? { tamanhoManual: t.tamanhoManual } : {}), ...(t.luzId ? { luzId: t.luzId } : {}) });
const mesaDosTokens = (tokens) => Object.fromEntries(Object.entries(tokens ?? {})
  .map(([id, t]) => [id, extrasDoToken(t)]).filter(([, e]) => Object.keys(e).length));

/** As partes da chave que moram em `documento.regras`. Quem grava compara parte por parte: duas mudanças juntas ficam as duas. */
export function mesaDaChave(chave) {
  const { modo: _modo, excecoes: _excecoes, ...movimento } = chave?.movimento ?? {};
  return {
    cenaAtiva: chave?.cenaAtiva ?? null, avulsos: chave?.avulsos ?? [], movimento, automacao: chave?.automacao ?? null,
    tokens: mesaDosTokens(chave?.tokens),
  };
}

/**
 * As regras com o que mudou de `antes` para `depois` (duas chaves do VTT). O que estas regras têm e a chave não conhece fica
 * (a arte do mapa de T-69 e o que um build mais novo gravar). Sem `antes`, vale a chave inteira.
 */
export function regrasComChave(regras, antes, depois) {
  const base = ehObjeto(regras) ? regras : {};
  const saida = { modo: "naVez", excecoes: {}, ...base };
  if (!antes || !igual(antes.movimento?.modo, depois.movimento?.modo)) saida.modo = MODOS.includes(depois.movimento?.modo) ? depois.movimento.modo : saida.modo;
  if (!antes || !igual(antes.movimento?.excecoes, depois.movimento?.excecoes)) {
    saida.excecoes = Object.fromEntries(Object.entries(depois.movimento?.excecoes ?? {}).filter(([, v]) => MODOS.includes(v)));
  }
  if (!antes || !igual(antes.visao, depois.visao)) saida.visao = depois.visao;
  const [a, d] = [antes ? mesaDaChave(antes) : null, mesaDaChave(depois)];
  const mudou = Object.keys(d).filter((k) => !a || !igual(a[k], d[k]));
  if (mudou.length) {
    saida.mesa = { ...(ehObjeto(base.mesa) ? base.mesa : {}) };
    for (const k of mudou) saida.mesa[k] = d[k];
  }
  return saida;
}
export const cabemAsRegras = (regras) => bytesDoJson(regras) <= TETO_DAS_REGRAS;

/** A chave do VTT (C-01) montada do banco. `cenaPadrao` vale quando a mesa ainda não disse a cena. */
export function chaveDaSala({ encontroId, regras, tokens = {}, trilha = [], removidos = {}, cenaPadrao = null }) {
  const mesa = ehObjeto(regras?.mesa) ? regras.mesa : {};
  const extras = ehObjeto(mesa.tokens) ? mesa.tokens : {};
  return normalizarChaveVtt({
    encontroId, cenaAtiva: Object.hasOwn(mesa, "cenaAtiva") ? mesa.cenaAtiva : cenaPadrao, avulsos: mesa.avulsos, automacao: mesa.automacao,
    movimento: { ...mesa.movimento, modo: regras?.modo, excecoes: regras?.excecoes }, visao: regras?.visao,
    tokens: Object.fromEntries(Object.entries(tokens).map(([id, t]) => [id, { ...t, ...(Object.hasOwn(extras, id) ? extras[id] : {}) }])),
    trilha, removidos,
  });
}

/**
 * O gancho da abertura (`abrirSalaDoEncontro`) e da Sala Abrindo: sobe as cenas da chave do aparelho e devolve o Encontro com
 * a mesa em `regras`, para a mesma publicação levar os dois. Nada daqui impede a publicação: o mapa desligado e a falha de
 * envio devolvem o Encontro do mesmo jeito, e a tela do Mestre completa o que faltou ao abrir.
 */
export async function prepararMapaDaSala({ salaId, encontro, chave, rpc, midia, lojaDeCenas, deposito, recortar }) {
  if (!chave) return encontro;
  const regras = regrasComChave(encontro.regras, null, chave);
  const pronto = cabemAsRegras(regras) ? { ...encontro, regras } : encontro;
  try {
    if (!await mapaLigado({ rpc, salaId })) return pronto;
    const acoes = criarAcoesDaSala({ salaId, rpc });
    for (const id of cenasDaChave(chave)) {
      const cena = lojaDeCenas.lerCena(id);
      if (!cena || versaoFutura(cena)) continue;
      const r = await subirCena({ salaId, cena, acoes, deposito, midia, recortar });
      if (r.aviso) console.warn("[sala] cena na abertura", r.aviso);
    }
  } catch (e) {
    console.warn("[sala] mapa na abertura", codigoDe(e));
  }
  return pronto;
}

/* ============================================================ */
/* 3. O LADO DO MESTRE                                           */
/* ============================================================ */

export const TABELAS_DO_MESTRE = Object.freeze([
  "sala_cenas", "sala_tokens", "sala_nevoa", "sala_movimentos", "sala_pedidos_movimento", "sala_midia",
]);
const DESFAZ = "desf:";

const posicaoDoBanco = (p) => (ehObjeto(p) ? { cenaId: p.cenaId, piso: p.piso ?? null, x: numero(p.x), y: numero(p.y) } : null);

/** A trilha (C-09) das linhas de `sala_movimentos`, da mais nova para a mais velha. O Desfazer é uma linha nova que aponta para
 *  a desfeita: ela some da trilha e marca a outra. */
export function trilhaDoBanco(linhas, papelDe = () => "jogador") {
  const desfeitos = new Set(linhas.filter((m) => m.op_id.startsWith(DESFAZ)).map((m) => m.op_id.slice(DESFAZ.length)));
  return linhas.filter((m) => !m.op_id.startsWith(DESFAZ)).slice(0, TRILHA_MAX).map((m) => {
    const [de, para] = [numero(m.de?.elevacao) ?? 0, numero(m.para?.elevacao) ?? 0];
    return {
      opId: m.op_id, tokenId: m.combatente, de: posicaoDoBanco(m.de), para: posicaoDoBanco(m.para), caminho: m.caminho ?? [],
      custoM: numero(m.custo_m), autor: { conta: m.autor, papel: papelDe(m.autor) }, modo: m.modo, publico: m.publico ?? [],
      em: quando(m.em), desfeito: m.desfeito === true || desfeitos.has(m.op_id),
      ...(de !== para ? { elevacaoM: { de, para } } : {}),
    };
  });
}

const tokenDaLinha = (l) => ({
  cenaId: l.cena_id, piso: l.piso, x: numero(l.x), y: numero(l.y), elevacao: numero(l.elevacao) ?? 0, escondido: l.escondido === true,
  versao: Number(l.versao) || 0,
});

/** Só a névoa mudou de uma cena para a outra? Devolve os pisos dela, ou null quando há mais coisa. */
export function pisosSoComNevoa(antes, depois) {
  const semNevoa = (c) => ({ ...c, atualizadoEm: null, pisos: (c.pisos ?? []).map((p) => ({ ...p, nevoa: null })) });
  if (!igual(semNevoa(antes), semNevoa(depois))) return null;
  return depois.pisos.filter((p) => !igual(p.nevoa, antes.pisos.find((q) => q.id === p.id)?.nevoa));
}

const LONGE = 1e6; // além de qualquer cena
const TUDO_REVELADO = { modo: "revelar", forma: { tipo: "retangulo", pontos: [[-LONGE, -LONGE], [LONGE, LONGE]] } };
const revelaTudo = ({ forma }) => igual(forma, TUDO_REVELADO.forma) || (forma?.tipo === "poligono" && forma.pontos.length === 4
  && new Set(forma.pontos.filter((p) => p.every((v) => Math.abs(v) === LONGE)).map(String)).size === 4);

/**
 * Os pisos em que as edições só REVELAM. Elas são refeitas numa cópia da cena com tudo revelado: se nada ficou coberto ali, nada
 * foi coberto na de verdade. Só este lado sabe disso quando o Pincel junta os passos num desenho novo (`compactarNevoa`) ou o
 * Revelar Tudo troca a lista. Sem o aviso `soRevela` o banco conta como cobrir, e a vista de quem joga sai e volta (T-68).
 */
export function pisosSoRevelados(antes, depois, edicoes) {
  let sonda = {
    ...antes,
    pisos: antes.pisos.map((p) => ({
      ...p, nevoa: { ...p.nevoa, ligada: true, passos: [TUDO_REVELADO] },
      paredes: [...p.paredes, { id: "sonda", a: [-LONGE, -LONGE], b: [LONGE, LONGE] }], // a caixa do piso passa a ser a do retângulo
    })),
  };
  try { for (const passo of edicoes) sonda = passo(sonda) ?? sonda; } catch { return new Set(); }
  const ligada = (cena, id) => cena.pisos.find((p) => p.id === id)?.nevoa?.ligada === true;
  return new Set(sonda.pisos.filter(({ id, nevoa }) => nevoa.passos.every((p) => p.modo === "revelar") && nevoa.passos.some(revelaTudo)
    // Ligar a névoa esconde o que aparecia com ela desligada.
    && (ligada(antes, id) || !ligada(depois, id))).map((p) => p.id));
}

/**
 * O mapa do Mestre na Sala. `lista` é a da Sala (`criarListaDaSala`): `ler`, `ouvir` e `atualizar`. `aplicarNoVtt` é a do
 * `usar-encontro.js`, por parâmetro para este módulo não puxar o motor. `lojaLocal` é a biblioteca de cenas do aparelho e
 * `deposito` as imagens dele. Volta o que a tela do Encontro recebe:
 *   fonteVtt      `{ ler, ouvir, gravar }`, ou null com o mapa desligado no servidor (a Visão Compacta)
 *   lojaDeCenas   a cena do banco, com a edição na hora
 *   fonteDeMidia  `{ manifestos, lerBloco }`: a imagem do aparelho, senão os blocos da Sala
 */
export function criarMapaDaSala({
  salaId, encontroId, transporte, lista, aplicarNoVtt, lojaLocal, deposito, midia, recortar = recortarNoNavegador,
  papelDe = () => "jogador", contasComVista = () => [], jogadores = () => [], relogio = RELOGIO,
}) {
  const acoes = criarAcoesDaSala({ salaId, rpc: transporte.rpc });
  const cenas = new Map();      // id -> { versao, cena, futura }
  const nevoas = new Map();     // chaveDe(cena, piso) -> { versao, dados }
  const linhas = new Map();     // combatente -> linha de sala_tokens
  const gravadas = new Map();   // combatente -> a leitura que já existia quando a gravação voltou
  const naFila = new Map();     // combatente -> [{ tipo, alvo, movimento, op }]
  const andando = new Set();
  const passos = new Map();     // cena -> { lista: [passo], cancelar, promessa }
  const movimentosNovos = new Map(); // opId -> o movimento que a trilha do banco ainda não tem
  const desfeitosAgora = new Set();
  const enviando = new Set();
  const falhasDeImagem = new Set();
  const remotas = new Map();    // sha -> { cenaId, piso, manifesto }
  const ouvintes = new Set();
  const ouvintesDaCena = new Map();
  const saidas = [];
  let movimentos = [];
  let pedidos = [];
  let caminhos = new Set();
  let ligado = null;
  let desligado = false;
  let pronto = false;
  let leitura = 0;
  let cache = null;
  let epoca = null;
  let sairDasTabelas = null;
  let ultimaSonda = 0;
  let estado = Object.freeze({ pronto: false, ligado: null, avisos: [], pedidos: [], revisaoDaMidia: 0, pings: [] });

  const avisarTodos = () => { for (const fn of [...ouvintes]) { try { fn(); } catch (e) { console.warn("[sala] mapa", e); } } };
  const mudar = (parte = {}) => { estado = Object.freeze({ ...estado, ...parte }); avisarTodos(); };
  const avisarCena = (id) => { for (const fn of [...(ouvintesDaCena.get(id) ?? [])]) fn(); avisarTodos(); };
  const avisar = (texto) => { if (texto && !estado.avisos.includes(texto)) mudar({ avisos: [...estado.avisos, texto].slice(-3) }); };
  const tirarAviso = (texto) => { if (estado.avisos.includes(texto)) mudar({ avisos: estado.avisos.filter((a) => a !== texto) }); };
  const encontroAgora = () => lista.ler().encontros.find((e) => e.id === encontroId) ?? null;

  function erro(e, texto = null) {
    if (codigoDe(e) === A.MAPA_DESLIGADO) { ligado = false; mudar({ ligado: false, avisos: [] }); return; }
    avisar(e?.rede ? A.SEM_CONEXAO : texto ?? codigoDe(e));
  }

  /* ---------- a chave, montada do banco e do que está saindo ---------- */

  function tokensDeAgora() {
    const tokens = {};
    const removidos = {};
    for (const [id, l] of linhas) {
      if (l.cena_id) tokens[id] = tokenDaLinha(l);
      else removidos[id] = { versao: Number(l.versao) || 0, em: quando(l.atualizado_em) ?? 0 };
    }
    for (const [id, fila] of naFila) {
      const ultimo = fila.at(-1);
      if (!ultimo) continue;
      if (ultimo.alvo) { tokens[id] = ultimo.alvo; delete removidos[id]; }
      else { removidos[id] = { versao: ultimo.versao, em: relogio.agora() }; delete tokens[id]; }
    }
    return { tokens, removidos };
  }

  function trilhaDeAgora() {
    const doBanco = trilhaDoBanco(movimentos, papelDe);
    const conhecidos = new Set(doBanco.map((m) => m.opId));
    const novos = [...movimentosNovos.values()].filter((m) => !conhecidos.has(m.opId)).reverse();
    return [...novos, ...doBanco].map((m) => (desfeitosAgora.has(m.opId) ? { ...m, desfeito: true } : m));
  }

  /** Sempre o MESMO objeto enquanto nada muda, como o `useSyncExternalStore` pede. */
  function ler() {
    if (!pronto || ligado !== true) return null;
    const encontro = encontroAgora();
    if (!encontro) return null;
    if (cache && cache.encontro === encontro && cache.estado === estado) return cache.chave;
    const { tokens, removidos } = tokensDeAgora();
    const chave = chaveDaSala({ encontroId, regras: encontro.regras, tokens, removidos, trilha: trilhaDeAgora(), cenaPadrao: [...cenas.keys()][0] ?? null });
    const texto = JSON.stringify(chave);
    cache = { encontro, estado, texto, chave: cache?.texto === texto ? cache.chave : chave };
    return cache.chave;
  }

  /* ---------- gravar a chave: cada diferença vira a ação dela ---------- */

  const pisoDe = (t) => t.piso ?? pisoDaCena(lojaDeCenas.lerCena(t.cenaId), null)?.id ?? null;

  function enfileirar(id, item) {
    naFila.set(id, [...(naFila.get(id) ?? []), item]);
    andar(id);
  }

  /* A fila de um token, uma ação por vez. A primeira confere a versão que a pessoa viu, e as seguintes a que a anterior
     devolveu. A recusa joga fora o que vinha atrás dela: tudo partia de um lugar que não valeu. */
  async function andar(id) {
    if (andando.has(id)) return;
    andando.add(id);
    let versao = null;
    let esperas = 0;
    try {
      while (!desligado && naFila.get(id)?.length) {
        const item = naFila.get(id)[0];
        const { alvo } = item;
        try {
          let r;
          if (item.tipo === "tirar") r = await acoes.executar("tirarToken", { combatente: id }, { op: item.op });
          else if (item.tipo === "colocar") r = await acoes.executar("colocarToken", { combatente: id, ...alvo, piso: pisoDe(alvo) }, { op: item.op });
          else {
            r = await acoes.executar("moverToken", {
              combatente: id, versao: versao ?? item.base, x: alvo.x, y: alvo.y, elevacao: alvo.elevacao,
              caminho: item.movimento?.caminho, custoM: item.movimento?.custoM,
            }, { op: item.op });
          }
          versao = Number(r?.versao) || null;
          const anterior = linhas.get(id);
          linhas.set(id, {
            ...anterior, combatente: id, versao, atualizado_em: new Date(relogio.agora()).toISOString(),
            cena_id: alvo?.cenaId ?? null, piso: alvo ? pisoDe(alvo) : null, x: alvo?.x ?? null, y: alvo?.y ?? null,
            elevacao: alvo?.elevacao ?? 0, escondido: alvo?.escondido === true,
          });
          gravadas.set(id, leitura);
          // A passagem e a colocação não entram na trilha do banco: o movimento delas sai daqui também.
          if (item.tipo === "colocar" && item.movimento) movimentosNovos.delete(item.movimento.opId);
          naFila.set(id, naFila.get(id).slice(1));
          mudar();
        } catch (e) {
          if (e?.rede) {
            avisar(A.SEM_CONEXAO);
            await new Promise((ok) => { relogio.depois(ok, TENTAR_DE_NOVO_MS); });
            continue; // o mesmo `op`: se a primeira tinha chegado, o banco devolve o resultado dela
          }
          /* Quem acabou de entrar no Encontro ainda está na fila do documento, que é outra: o token espera por ele. */
          if (codigoDe(e) === COMBATENTE_AUSENTE && item.tipo === "colocar" && esperas < ESPERAS_PELO_DOCUMENTO
            && encontroAgora()?.combatentes.some((c) => c.id === id)) {
            esperas += 1;
            await new Promise((ok) => { relogio.depois(ok, ESPERA_PELO_DOCUMENTO_MS); });
            continue;
          }
          for (const x of naFila.get(id)) {
            if (x.movimento) { movimentosNovos.delete(x.movimento.opId); desfeitosAgora.delete(x.movimento.opId); }
          }
          naFila.delete(id);
          erro(e);
          pedirLeitura();
        }
      }
      tirarAviso(A.SEM_CONEXAO);
    } finally {
      andando.delete(id);
      if (!naFila.get(id)?.length) naFila.delete(id);
    }
  }

  function gravar(passo, contexto = {}) {
    const atual = ler();
    if (!atual) return { ok: false, erro: ligado === false ? A.MAPA_DESLIGADO : A.SEM_CONEXAO };
    const encontro = contexto.encontro ?? encontroAgora();
    const r = aplicarNoVtt(JSON.stringify(atual), passo, {
      encontroId, idsDosCombatentes: (encontro?.combatentes ?? []).map((c) => c.id), contexto: { ...contexto, encontro }, agora: relogio.agora,
    });
    if (!r.ok || !r.mudou) return r;

    /* A cena que ainda não está na Sala sobe primeiro, e a ação é refeita quando ela chegar. */
    const novas = cenasDaChave(r.chave).filter((id) => !cenas.has(id) && !cenasDaChave(atual).includes(id));
    if (novas.length) {
      if (novas.some((id) => !lojaLocal?.lerCena(id))) return { ok: false, erro: A.CENA_AUSENTE };
      Promise.all(novas.map(enviarCena)).then((feitas) => {
        if (desligado || !feitas.every(Boolean)) return;
        const de_novo = gravar(passo);
        if (!de_novo.ok) avisar(de_novo.erro);
      });
      return { ok: true, chave: atual, mudou: false };
    }

    const regras = regrasComChave(encontro?.regras, atual, r.chave);
    const mudouAMesa = !igual(regrasComChave(encontro?.regras, atual, atual), regras);
    if (mudouAMesa && !cabemAsRegras(regras)) return { ok: false, erro: A.MESA_LIMITE };

    const trilhaAntes = new Map(atual.trilha.map((m) => [m.opId, m]));
    const novos = new Map(r.chave.trilha.filter((m) => !trilhaAntes.has(m.opId)).map((m) => [m.tokenId, m]));
    const desfeitos = new Map(r.chave.trilha.filter((m) => m.desfeito && trilhaAntes.get(m.opId)?.desfeito === false).map((m) => [m.tokenId, m]));
    for (const id of new Set([...Object.keys(atual.tokens), ...Object.keys(r.chave.tokens)])) {
      const antes = atual.tokens[id];
      const alvo = r.chave.tokens[id];
      if (!alvo) { enfileirar(id, { tipo: "tirar", alvo: null, versao: (antes.versao ?? 0) + 1, op: opDoMapa("tirar") }); continue; }
      const mudouLugar = !antes || antes.cenaId !== alvo.cenaId || pisoDe(antes) !== pisoDe(alvo) || antes.escondido !== alvo.escondido;
      const mudouPosicao = !antes || antes.x !== alvo.x || antes.y !== alvo.y || antes.elevacao !== alvo.elevacao;
      if (!mudouLugar && !mudouPosicao) continue;
      const desfeito = desfeitos.get(id);
      const movimento = novos.get(id) ?? null;
      if (movimento) movimentosNovos.set(movimento.opId, movimento);
      if (desfeito) desfeitosAgora.add(desfeito.opId);
      enfileirar(id, {
        tipo: mudouLugar ? "colocar" : "mover", alvo, base: antes?.versao ?? 0, movimento: desfeito ?? movimento,
        op: desfeito ? `${DESFAZ}${desfeito.opId}` : movimento?.opId ?? opDoMapa("mover"),
      });
    }
    if (mudouAMesa) lista.atualizar(encontroId, (e) => ({ ...e, regras: regrasComChave(e.regras, atual, r.chave) }));
    mudar();
    return { ...r, chave: ler() };
  }

  /* ---------- as cenas ---------- */

  const daCena = (id) => {
    const c = cenas.get(id);
    if (!c?.cena) return null;
    const temNevoa = c.cena.pisos.some((p) => nevoas.has(chaveDe(id, p.id)));
    if (!temNevoa) return c.cena;
    if (c.comNevoa?.nevoas === c.revisaoDaNevoa && c.comNevoa) return c.comNevoa.cena;
    const cena = { ...c.cena, pisos: c.cena.pisos.map((p) => ({ ...p, nevoa: nevoas.get(chaveDe(id, p.id))?.dados ?? p.nevoa })) };
    c.comNevoa = { nevoas: c.revisaoDaNevoa, cena: normalizarCena(cena) };
    return c.comNevoa.cena;
  };
  function cenaVisivel(id) {
    const base = daCena(id);
    const p = passos.get(id);
    if (!base || !p?.lista.length) return base;
    if (p.sobre === base && p.quantos === p.lista.length) return p.cena;
    let cena = base;
    for (const passo of p.lista) { try { cena = passo(cena) ?? cena; } catch { /* o passo não cabe mais nesta cena */ } }
    Object.assign(p, { sobre: base, quantos: p.lista.length, cena: normalizarCena({ ...cena, id }) ?? base });
    return p.cena;
  }

  /** Sobe a cena do aparelho. Uma vez por cena de cada vez. Volta true com ela no banco. */
  const subidas = new Map();
  function enviarCena(id) {
    if (cenas.has(id)) return Promise.resolve(true);
    if (subidas.has(id)) return subidas.get(id);
    const p = (async () => {
      const cena = lojaLocal?.lerCena(id);
      if (!cena || versaoFutura(cena)) { avisar(A.CENA_AUSENTE); return false; }
      enviando.add(id);
      avisar(A.ENVIANDO);
      try {
        await lojaLocal.flush?.(id);
        const r = await subirCena({ salaId, cena: lojaLocal.lerCena(id) ?? cena, acoes, deposito, midia, recortar });
        if (!r.ok) { erro({ codigo: r.aviso, rede: r.rede }, r.rede ? null : r.aviso ?? A.CENA_FALHOU); return false; }
        if (r.aviso) avisar(r.aviso);
        await reler();
        return cenas.has(id);
      } catch (e) {
        erro(e, A.CENA_FALHOU);
        return false;
      } finally {
        enviando.delete(id);
        if (!enviando.size) tirarAviso(A.ENVIANDO);
        subidas.delete(id);
      }
    })();
    subidas.set(id, p);
    return p;
  }

  /* Os blocos que faltam das cenas que este aparelho tem em imagem (a abertura que falhou no meio, ou o mapa ligado depois). */
  const conferidas = new Map(); // cena -> as mídias já conferidas
  async function completarImagens(id, trocou = null) {
    const cena = daCena(id);
    if (!cena || !midia.ligada() || !deposito || (!trocou && subidas.has(id))) return; // subindo agora: tudo ainda falta
    const shas = cena.pisos.map((p) => mapaComLugar(p)?.midia).filter(Boolean);
    const marca = shas.join("|");
    if (!shas.length || (!trocou && conferidas.get(id) === marca)) return;
    conferidas.set(id, marca);
    const manifestos = await deposito.manifestos(shas).catch(() => ({}));
    const { imagens } = materialDaCena(cena, manifestos);
    const faltam = trocou ? null : await blocosSemArquivo({ salaId, cenaId: id, imagens, midia, registrados: caminhos });
    if (desligado) return;
    // O piso pode ter trocado de imagem durante as esperas: o bloco velho não sobe por cima do novo.
    const deAgora = materialDaCena(daCena(id) ?? { pisos: [] }, manifestos).imagens;
    const atuais = imagens.filter((i) => deAgora.some((a) => a.piso === i.piso && a.midia === i.midia));
    const r = await enviarImagensDaCena({
      salaId, cenaId: id, deposito, midia, recortar, imagens: trocou ? atuais.filter((i) => trocou.has(i.piso)) : atuais,
      jaTem: (c) => !trocou && caminhos.has(c) && !faltam.has(c),
    });
    if (desligado) return;
    if (r.aviso) avisar(r.aviso);
    if (r.enviados) pedirLeitura();
    // O endereço do bloco é o mesmo com a imagem nova: quem já o baixou só relê com este aviso, que não diz a cena nem o piso.
    if (trocou && r.enviados) {
      for (const conta of jogadores()) {
        transporte.rpc("emitir", { p_sala: salaId, p_publico: "conta", p_conta: conta, p_evento: EVENTO_DA_MASCARA, p_payload: { imagens: true } })
          .catch((e) => console.warn("[sala] aviso da imagem trocada", codigoDe(e)));
      }
    }
  }

  /* As edições de uma cena saem juntas, refeitas sobre a cena de agora. Versão Mudou relê e tenta de novo. */
  async function enviarPassos(id) {
    const p = passos.get(id);
    if (!p?.lista.length) return { ok: true };
    p.cancelar?.();
    p.cancelar = null;
    const indo = p.lista.length;
    let ultimo = null;
    for (let t = 0; t < TENTATIVAS && !desligado; t++) {
      const antes = daCena(id);
      if (!antes) { ultimo = falha(A.CENA_AUSENTE); break; }
      let depois = antes;
      for (const passo of p.lista.slice(0, indo)) { try { depois = passo(depois) ?? depois; } catch { /* não cabe mais */ } }
      depois = normalizarCena({ ...depois, id }) ?? antes;
      try {
        if (!igual(antes, depois)) {
          const soNevoa = pisosSoComNevoa(antes, depois);
          const revelados = pisosSoRevelados(antes, depois, p.lista.slice(0, indo));
          const daNevoa = ({ id: piso, nevoa }) => (revelados.has(piso) ? { ...nevoa, soRevela: true } : nevoa);
          if (soNevoa) {
            for (const piso of soNevoa) {
              const k = chaveDe(id, piso.id);
              const r = await acoes.executar("gravarNevoa", { cenaId: id, piso: piso.id, versao: nevoas.get(k)?.versao ?? 0, dados: daNevoa(piso) });
              nevoas.set(k, { versao: Number(r?.versao) || 1, dados: piso.nevoa });
              tocarNevoa(id);
            }
          } else {
            const shas = depois.pisos.flatMap((x) => x.mapas.map((m) => m.midia)).filter(Boolean);
            const manifestos = shas.length && deposito ? await deposito.manifestos(shas).catch(() => ({})) : {};
            const { dados } = materialDaCena(depois, manifestos);
            const r = await acoes.executar("gravarCena", { cenaId: id, versao: cenas.get(id).versao, dados });
            // A linha da névoa vence a da cena: a edição que mexeu nas duas grava as duas.
            for (const piso of depois.pisos) {
              const k = chaveDe(id, piso.id);
              if (!nevoas.has(k) || igual(piso.nevoa, nevoas.get(k).dados)) continue;
              const n = await acoes.executar("gravarNevoa", { cenaId: id, piso: piso.id, versao: nevoas.get(k).versao, dados: daNevoa(piso) });
              nevoas.set(k, { versao: Number(n?.versao) || 1, dados: piso.nevoa });
            }
            cenas.set(id, { versao: Number(r?.versao) || cenas.get(id).versao + 1, cena: normalizarCena({ ...dados, id }), revisaoDaNevoa: {} });
            const trocou = new Set(depois.pisos.filter((x) => mapaComLugar(x)?.midia
              && mapaComLugar(x).midia !== mapaComLugar(antes.pisos.find((q) => q.id === x.id))?.midia).map((x) => x.id));
            if (trocou.size) completarImagens(id, trocou);
          }
        }
        p.lista = p.lista.slice(indo);
        p.quantos = -1;
        avisarCena(id);
        if (p.lista.length) return enviarPassos(id);
        tirarAviso(A.SEM_CONEXAO);
        return { ok: true };
      } catch (e) {
        ultimo = e;
        if (e?.rede) {
          avisar(A.SEM_CONEXAO);
          await new Promise((ok) => { relogio.depois(ok, TENTAR_DE_NOVO_MS); });
          t -= 1;
          continue;
        }
        if (codigoDe(e) !== A.VERSAO_MUDOU) break;
        await reler().catch(() => {});
      }
    }
    p.lista = p.lista.slice(indo);
    p.quantos = -1;
    if (ultimo) erro(ultimo);
    avisarCena(id);
    pedirLeitura();
    return { ok: false, erro: codigoDe(ultimo) };
  }

  const tocarNevoa = (id) => { const c = cenas.get(id); if (c) c.revisaoDaNevoa = {}; };

  const lojaDeCenas = {
    ler(id) {
      const c = cenas.get(id);
      if (c?.futura) return { existe: true, cena: null, futura: true, ilegivel: false };
      const cena = cenaVisivel(id) ?? (c ? null : lojaLocal?.lerCena(id) ?? null);
      return { existe: !!c || !!cena, cena, futura: false, ilegivel: !!c && !cena };
    },
    /** A cena do banco, senão a do aparelho: a passagem para uma cena que ainda não subiu precisa da chegada dela. */
    lerCena: (id) => (cenas.has(id) ? cenaVisivel(id) : lojaLocal?.lerCena(id) ?? null),
    ouvir(id, fn) {
      if (!ouvintesDaCena.has(id)) ouvintesDaCena.set(id, new Set());
      ouvintesDaCena.get(id).add(fn);
      return () => ouvintesDaCena.get(id)?.delete(fn);
    },
    editar(id, passo) {
      if (ligado !== true) return { ok: false, erro: A.MAPA_DESLIGADO };
      const atual = cenaVisivel(id);
      if (!atual) return { ok: false, erro: A.CENA_AUSENTE };
      let proposta;
      try { proposta = passo(atual); } catch (e) { return { ok: false, erro: e?.message ?? A.CENA_FALHOU }; }
      if (!proposta || proposta === atual) return { ok: true, cena: atual, mudou: false };
      const cena = normalizarCena({ ...proposta, id });
      if (!cena || versaoFutura(cena)) return { ok: false, erro: A.CENA_FALHOU };
      if (igual(cena, atual)) return { ok: true, cena: atual, mudou: false };
      if (bytesDoJson(cena) > TETO_DA_CENA) return { ok: false, erro: A.CENA_LIMITE };
      const p = passos.get(id) ?? { lista: [], cancelar: null, saindo: null };
      passos.set(id, p);
      p.lista = [...p.lista, passo];
      if (!p.saindo && !p.cancelar) p.cancelar = relogio.depois(() => { p.cancelar = null; lojaDeCenas.flush(id); }, JUNTAR_EDICOES_MS);
      avisarCena(id);
      return { ok: true, cena: cenaVisivel(id), mudou: true };
    },
    /** Manda o que falta agora e espera. */
    flush(id) {
      const p = passos.get(id);
      if (!p?.lista.length) return Promise.resolve({ ok: true });
      p.saindo ??= enviarPassos(id).finally(() => { p.saindo = null; });
      return p.saindo;
    },
  };

  /* ---------- as imagens ---------- */

  /** O manifesto de um nível só, com os blocos de 512 px que a Sala tem, para o Mestre que não tem a imagem no aparelho. */
  function manifestoRemoto(sha) {
    for (const [cenaId, c] of cenas) for (const piso of c.cena?.pisos ?? []) {
      const mapa = mapaComLugar(piso);
      if (mapa?.midia !== sha || !(mapa.imagem?.largura > 0) || !(mapa.imagem?.altura > 0)) continue;
      const grade = gradeDaMidia(mapa, manifestoDaImagem(mapa.imagem.largura, mapa.imagem.altura));
      if (!grade) continue;
      const manifesto = {
        lado: LADO_DO_BLOCO, largura: Math.ceil(mapa.imagem.largura / 2 ** grade.nivel), altura: Math.ceil(mapa.imagem.altura / 2 ** grade.nivel),
        niveis: [{ colunas: grade.colunas, linhas: grade.linhas }],
      };
      remotas.set(sha, { cenaId, piso: piso.id, manifesto });
      return manifesto;
    }
    return null;
  }
  const fonteDeMidia = {
    async manifestos(shas) {
      const locais = await Promise.resolve(deposito?.manifestos(shas)).catch(() => ({})) ?? {};
      const saida = {};
      for (const sha of new Set(shas)) {
        if (locais[sha]) { saida[sha] = locais[sha]; remotas.delete(sha); continue; }
        const m = midia.ligada() ? manifestoRemoto(sha) : null;
        if (m) saida[sha] = m;
      }
      return saida;
    },
    async lerBloco(sha, nome) {
      const remota = remotas.get(sha);
      if (!remota) return deposito?.lerBloco(sha, nome) ?? null;
      const [, c, l] = /^n0_(\d+)_(\d+)$/.exec(nome) ?? [];
      const caminho = c === undefined ? null : caminhoDoBloco(salaId, remota.cenaId, remota.piso, indiceDoBloco(Number(c), Number(l)));
      const blob = await midia.baixar(caminho);
      if (!blob && caminho) falhasDeImagem.add(caminho);
      return blob;
    },
  };
  /** Para o projetor de um Mestre sem a imagem: o manifesto da imagem inteira, só com o tamanho que a cena guarda. */
  async function manifestosDoProjetor(shas) {
    const locais = await Promise.resolve(deposito?.manifestos(shas)).catch(() => ({})) ?? {};
    const saida = { ...locais };
    for (const sha of shas) {
      if (saida[sha]) continue;
      for (const c of cenas.values()) for (const p of c.cena?.pisos ?? []) for (const m of p.mapas) {
        if (m.midia === sha && m.imagem) saida[sha] ??= manifestoDaImagem(m.imagem.largura, m.imagem.altura);
      }
    }
    return saida;
  }

  /* ---------- ler o banco ---------- */

  async function lerTudo() {
    const filtro = { sala_id: salaId };
    const n = ++leitura;
    const [cabecas, tokens, dasNevoas, trilha, abertos, arquivos] = await Promise.all([
      transporte.ler("sala_cenas", "cena_id,versao", { igual: filtro, ordem: "cena_id" }),
      transporte.ler("sala_tokens", "combatente,cena_id,piso,x,y,elevacao,escondido,versao,atualizado_em", { igual: filtro, ordem: "combatente" }),
      transporte.ler("sala_nevoa", "cena_id,piso,versao", { igual: filtro, ordem: "id" }),
      transporte.ler("sala_movimentos", "op_id,combatente,autor,de,para,caminho,custo_m,modo,publico,desfeito,em", { igual: filtro, ordem: "em", desc: true, limite: TRILHA_MAX * 2 }),
      transporte.ler("sala_pedidos_movimento", "pedido_id,combatente,autor,versao_token,para,caminho,estado,motivo", { igual: { ...filtro, estado: "pendente" }, ordem: "id" }),
      transporte.ler("sala_midia", "caminho", { igual: filtro, ordem: "caminho" }),
    ]);
    const mudadas = cabecas.filter((c) => !cenas.has(c.cena_id) || cenas.get(c.cena_id).versao < Number(c.versao)).map((c) => c.cena_id);
    const nevoasMudadas = dasNevoas.filter((x) => (nevoas.get(chaveDe(x.cena_id, x.piso))?.versao ?? 0) < Number(x.versao));
    const [dados, dadosDaNevoa] = await Promise.all([
      mudadas.length ? transporte.ler("sala_cenas", "cena_id,versao,dados", { igual: filtro, em: { cena_id: mudadas }, ordem: "cena_id" }) : [],
      nevoasMudadas.length ? transporte.ler("sala_nevoa", "cena_id,piso,versao,dados", { igual: filtro, em: { cena_id: [...new Set(nevoasMudadas.map((x) => x.cena_id))] }, ordem: "id" }) : [],
    ]);
    if (desligado) return;
    const tocadas = new Set();
    for (const c of dados) {
      if ((cenas.get(c.cena_id)?.versao ?? 0) >= Number(c.versao)) continue;
      const futura = versaoFutura(c.dados);
      cenas.set(c.cena_id, { versao: Number(c.versao), futura, cena: futura ? null : normalizarCena({ ...c.dados, id: c.cena_id }), revisaoDaNevoa: {} });
      tocadas.add(c.cena_id);
    }
    for (const x of dadosDaNevoa) {
      const k = chaveDe(x.cena_id, x.piso);
      if ((nevoas.get(k)?.versao ?? 0) >= Number(x.versao)) continue;
      nevoas.set(k, { versao: Number(x.versao), dados: x.dados });
      tocarNevoa(x.cena_id);
      tocadas.add(x.cena_id);
    }
    const vistos = new Set();
    for (const t of tokens) {
      vistos.add(t.combatente);
      if ((Number(linhas.get(t.combatente)?.versao) || 0) <= Number(t.versao)) linhas.set(t.combatente, t);
    }
    // Quem saiu do Encontro perde a linha. A gravada depois que esta leitura começou ainda não estava nela.
    for (const id of [...linhas.keys()]) if (!vistos.has(id) && (gravadas.get(id) ?? 0) < n) linhas.delete(id);
    movimentos = trilha;
    for (const m of trilha) {
      movimentosNovos.delete(m.op_id);
      if (m.op_id.startsWith(DESFAZ)) desfeitosAgora.delete(m.op_id.slice(DESFAZ.length));
    }
    pedidos = abertos.map((p) => ({
      id: p.pedido_id, combatente: p.combatente, autor: p.autor, versao: Number(p.versao_token) || 0, para: posicaoDoBanco(p.para),
    }));
    caminhos = new Set(arquivos.map((a) => a.caminho));
    const chegaram = [...falhasDeImagem].filter((c) => caminhos.has(c));
    for (const c of chegaram) falhasDeImagem.delete(c);
    pronto = true;
    mudar({ pronto: true, pedidos, revisaoDaMidia: estado.revisaoDaMidia + (chegaram.length ? 1 : 0) });
    for (const id of tocadas) avisarCena(id);
  }

  async function sondar() {
    ultimaSonda = relogio.agora();
    const agora = await mapaLigado({ rpc: transporte.rpc, salaId });
    if (agora !== ligado) { ligado = agora; mudar({ ligado: agora }); }
    return agora;
  }

  let lendo = null;
  let deNovo = false;
  function reler() {
    if (lendo) { deNovo = true; return lendo; }
    lendo = (async () => {
      do {
        deNovo = false;
        if (ligado !== true && !await sondar()) return;
        await acompanharEpoca();
        await lerTudo();
      } while (deNovo && !desligado);
      tirarAviso(A.SEM_CONEXAO);
    })().finally(() => { lendo = null; });
    return lendo;
  }
  let cancelarLeitura = null;
  function pedirLeitura() {
    if (cancelarLeitura || desligado) return;
    cancelarLeitura = relogio.depois(() => {
      cancelarLeitura = null;
      reler().then(conferirCenas).catch((e) => { if (e?.rede) avisar(A.SEM_CONEXAO); else console.warn("[sala] mapa", e); });
    }, JUNTAR_LEITURAS_MS);
  }

  /** A época que muda (um co-Mestre promovido ou removido) troca o tópico: sai do velho e entra no de agora. */
  async function acompanharEpoca() {
    const [sala] = await transporte.ler("salas", "id,epoca_todos", { igual: { id: salaId }, ordem: "id" });
    const nova = sala ? Number(sala.epoca_todos) || 0 : null; // null: a conta saiu da Sala, e sai do tópico também
    if (nova === epoca || desligado) return;
    epoca = nova;
    sairDasTabelas?.();
    sairDasTabelas = null;
    if (!sala) return;
    try {
      const sair = await transporte.ouvirTabelas(`sala:${salaId}:todos:${nova}`, TABELAS_DO_MESTRE, salaId, pedirLeitura, pedirLeitura);
      if (desligado || epoca !== nova) sair(); else sairDasTabelas = sair;
    } catch (e) { console.warn("[sala] tempo real do mapa", codigoDe(e)); }
  }

  /** A cena que a mesa usa e o banco não tem (a abertura sem rede, ou o mapa ligado depois) sobe do aparelho que a tiver. */
  function conferirCenas() {
    if (ligado !== true || desligado) return;
    const encontro = encontroAgora();
    const ativa = encontro?.regras?.mesa?.cenaAtiva;
    if (ativa && !cenas.has(ativa) && chaveDaCena(ativa) && lojaLocal?.lerCena(ativa) && !subidas.has(ativa) && !tentadas.has(ativa)) {
      tentadas.add(ativa);
      enviarCena(ativa);
    }
    for (const id of cenas.keys()) completarImagens(id);
  }
  const tentadas = new Set();

  /**
   * Os tokens do aparelho que abriu a Sala e ainda não estão no banco, com um `op` fixo por token: recarregar não coloca de
   * novo quem o Mestre já tirou.
   */
  async function semearTokens(chaveLocal) {
    await reler();
    if (ligado !== true || !chaveLocal) return;
    const ids = new Set((encontroAgora()?.combatentes ?? []).map((c) => c.id));
    await Promise.all(cenasDaChave(chaveLocal).map(enviarCena));
    for (const [id, t] of Object.entries(chaveLocal.tokens ?? {})) {
      if (!ids.has(id) || linhas.has(id) || naFila.has(id) || !cenas.has(t.cenaId)) continue;
      enfileirar(id, { tipo: "colocar", alvo: { ...t, versao: 1 }, base: 0, movimento: null, op: `semente:${id}`.replace(/[^A-Za-z0-9_:.-]/g, "_") });
    }
    mudar();
  }

  /* ---------- pedidos e pings ---------- */

  async function responderPedido(id, aceitar) {
    mudar({ pedidos: estado.pedidos.filter((p) => p.id !== id) });
    try {
      const r = await acoes.executar("responderMovimento", { pedido: id, aceitar }, { op: `resp:${id}` });
      if (r?.motivo) avisar(r.motivo);
    } catch (e) { erro(e); }
    pedirLeitura();
  }

  function mostrarPing({ cenaId, piso, x, y }) {
    if (numero(x) === null || numero(y) === null) return;
    const ping = { cenaId, piso, x: numero(x), y: numero(y), inicio: globalThis.performance.now() };
    mudar({ pings: [...estado.pings.filter((p) => ping.inicio - p.inicio < PING_NA_TELA_MS), ping].slice(-20) });
  }
  /** O ping do Mestre: na própria tela, para os outros Mestres, e a cada conta que tem o ponto na área. */
  function ping(ponto, { de = null, soRepassar = false } = {}) {
    if (!soRepassar) {
      mostrarPing(ponto);
      acoes.executar("ping", { ...ponto }).catch(() => {});
    }
    for (const conta of contasComVista(ponto)) {
      if (conta !== de) acoes.executar("ping", { ...ponto, conta, ...(de ? { de } : {}) }).catch(() => {});
    }
  }
  /**
   * O que chega no tópico dos Mestres, de quem joga ou de outro Mestre. Só quem projeta repassa: sem o mandato as áreas são
   * apagadas (`apoioDoProjetor`), então o Mestre que não projeta não alcança conta nenhuma, e o ping dele sai por aqui.
   */
  function receberPing(mensagem, minhaConta) {
    const dados = mensagem?.dados;
    if (!ehObjeto(dados) || mensagem.autor === minhaConta) return;
    mostrarPing(dados);
    ping(dados, { de: mensagem.autor, soRepassar: true });
  }

  /* ---------- a vida ---------- */

  saidas.push(relogio.aCada(() => {
    if (ligado === true && relogio.agora() - ultimaSonda > SONDAR_MS) sondar().then((ok) => { if (ok) pedirLeitura(); }).catch(() => {});
    else pedirLeitura();
  }, RELER_MS));
  if (typeof document !== "undefined") {
    const voltou = () => { if (document.visibilityState === "visible") { sondar().then(pedirLeitura).catch(() => {}); } };
    document.addEventListener("visibilitychange", voltou);
    saidas.push(() => document.removeEventListener("visibilitychange", voltou));
  }
  saidas.push(lista.ouvir(avisarTodos));
  const inicio = reler().then(conferirCenas);
  inicio.catch((e) => erro(e));

  const fonteVtt = { ler, gravar, ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); } };
  return {
    pronto: inicio,
    fonteVtt, lojaDeCenas, fonteDeMidia, manifestosDoProjetor, acoes,
    ler: () => estado,
    ouvir: fonteVtt.ouvir,
    reler, semearTokens, responderPedido, ping, receberPing,
    avisar,
    limparAviso: (texto) => tirarAviso(texto),
    /** O tamanho escolhido à mão, que o projetor não acha em `sala_tokens`. */
    tamanhoManual: (id) => encontroAgora()?.regras?.mesa?.tokens?.[id]?.tamanhoManual ?? null,
    /** Espera tudo o que está saindo (o assert e o Fechar). */
    async esperar() {
      while (!desligado && (andando.size || [...passos.values()].some((p) => p.lista.length || p.saindo) || subidas.size)) {
        await Promise.all([...[...passos.keys()].map((id) => lojaDeCenas.flush(id)), ...subidas.values(), new Promise((ok) => { relogio.depois(ok, 5); })]);
      }
    },
    desligar() {
      desligado = true;
      cancelarLeitura?.();
      for (const p of passos.values()) p.cancelar?.();
      sairDasTabelas?.();
      for (const s of saidas) s();
      ouvintes.clear();
      ouvintesDaCena.clear();
    },
  };
}

/* ---------- o que o projetor precisa saber da mesa ---------- */

const dentroDosAneis = (aneis, x, y) => {
  let dentro = false;
  for (const anel of aneis ?? []) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [ax, ay] = anel[i];
      const [bx, by] = anel[j];
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro;
    }
  }
  return dentro;
};

/**
 * Embrulha o transporte e o `tokensDoMapa` do projetor (sala-projetor.js), sem abrir aquele arquivo:
 *   - cada token da vista leva o `lado` da pegada, que o contrato C-16 não tem e `gravar_vistas` guarda;
 *   - o tamanho escolhido à mão entra na conta da pegada;
 *   - a última vista que o banco aceitou de cada conta fica aqui, para o ping e a medida ao vivo (sala-medidas.js) só serem
 *     repassados a quem os vê. Sem o mandato (`assumir_projetor` diz de quem é), este aparelho não sabe de ninguém e não repassa nada.
 */
export function apoioDoProjetor({ transporte, tokensDoMapa, tamanhoManual = () => null }) {
  const lados = new Map();
  const vistas = new Map(); // chaveDe(conta, cena, piso) -> { aneis, recebe, epoca }
  const pisos = new Map(); // chaveDe(cena, piso) -> { grade, tokens }
  return {
    tokensDoMapa(entrada) {
      const tokens = Object.fromEntries(Object.entries(entrada.chave?.tokens ?? {})
        .map(([id, t]) => [id, { ...t, tamanhoManual: t.tamanhoManual ?? tamanhoManual(id) }]));
      const saida = tokensDoMapa({ ...entrada, chave: { ...entrada.chave, tokens } });
      for (const t of saida) lados.set(t.id, t.lado);
      pisos.set(chaveDe(entrada.cena?.id, entrada.pisoId), { grade: entrada.cena?.grade ?? null, tokens: saida });
      return saida;
    },
    transporte: {
      ...transporte,
      async rpc(nome, args) {
        if (nome === "assumir_projetor") {
          const r = await transporte.rpc(nome, args);
          if (!r?.mandato) vistas.clear();
          return r;
        }
        if (nome !== "gravar_vistas" || !Array.isArray(args?.p_lote)) return transporte.rpc(nome, args);
        const p_lote = args.p_lote.map((item) => ({
          ...item, tokens: (item.tokens ?? []).map((t) => (lados.get(t.combatenteId) > 0 ? { ...t, lado: lados.get(t.combatenteId) } : t)),
        }));
        const r = await transporte.rpc(nome, { ...args, p_lote });
        // A recusada é de uma época que já passou: a conta fica sem nada aqui até a próxima.
        const recusadas = new Set((r?.recusadas ?? []).map((x) => x.conta));
        for (const k of [...vistas.keys()]) if (recusadas.has(JSON.parse(k)[0])) vistas.delete(k);
        for (const i of p_lote) {
          if (!recusadas.has(i.conta)) vistas.set(chaveDe(i.conta, i.cenaId, i.piso), {
            aneis: i.area?.poligono ?? null, recebe: new Set((i.tokens ?? []).map((t) => t.combatenteId)), epoca: Number(i.epoca) || 0,
          });
        }
        return r;
      },
    },
    olhos: {
      vistaDe: (conta, cenaId, piso) => { const v = vistas.get(chaveDe(conta, cenaId, piso)); return v?.aneis ? v : null; },
      tokensEm: (cenaId, piso) => pisos.get(chaveDe(cenaId, piso)) ?? null,
    },
    contasComVista: ({ cenaId, piso, x, y }) => [...vistas].map(([k, v]) => [JSON.parse(k), v.aneis])
      .filter(([[, c, p], aneis]) => c === cenaId && p === piso && dentroDosAneis(aneis, x, y)).map(([[conta]]) => conta),
  };
}

/* ---------- os retratos ---------- */

export const CHAVE_DOS_RETRATOS = (salaId) => `sala_cache_v1:${salaId}:retratos`;
const LADO_DO_RETRATO = 256;

/* A FORMA DO TOKEN vai na proporção do retrato, sem campo no banco (2026-12-29): o quadrado é o token redondo, como em todo retrato que
   já subiu, e o que não é quadrado é o de imagem inteira (a forma Original). Quem lê é `tokensDaVista`. */

/** A marca no endereço do retrato que sobe inteiro. Trocar a forma troca o endereço, e o retrato sobe de novo. */
export const RETRATO_LIVRE = "livre:";
export const enderecoDoRetrato = (url, livre) => (url && livre ? RETRATO_LIVRE + url : url || null);

/**
 * Onde a imagem entra no retrato: `{ largura, altura, de: [x, y, l, a], em: [x, y, l, a] }`. O `livre` leva ela inteira e nunca sai
 * quadrado. O redondo é sempre quadrado: o recorte pelo topo, ou, com `contorno` próprio, ela inteira no meio.
 */
export function medidaDoRetrato({ largura: l, altura: a, livre = false, contorno = false }) {
  const maior = Math.max(l, a);
  const cabe = (v) => Math.max(1, Math.round(v * Math.min(1, LADO_DO_RETRATO / maior)));
  if (livre) {
    let [largura, altura] = [cabe(l), cabe(a)];
    if (largura === altura) { if (altura > 1) altura -= 1; else largura += 1; }
    return { largura, altura, de: [0, 0, l, a], em: [0, 0, largura, altura] };
  }
  if (contorno && l !== a) {
    const [lado, w, h] = [cabe(maior), cabe(l), cabe(a)];
    return { largura: lado, altura: lado, de: [0, 0, l, a], em: [Math.floor((lado - w) / 2), Math.floor((lado - h) / 2), w, h] };
  }
  const lado = Math.min(l, a);
  const tela = Math.min(LADO_DO_RETRATO, lado);
  return { largura: tela, altura: tela, de: [(l - lado) / 2, 0, lado, lado], em: [0, 0, tela, tela] };
}

/** O retrato pequeno do token, em WebP limpo. `url` é o endereço da imagem, ou ela mesma, e `livre` a manda inteira. */
export async function retratoNoNavegador(url, { livre = false } = {}) {
  const blob = typeof url === "string" ? await buscarImagem(url) : url;
  const imagem = await createImageBitmap(blob);
  try {
    const contorno = !livre && imagem.width !== imagem.height && arteDoRetrato(imagem).modo === MODO.INTEIRA;
    const m = medidaDoRetrato({ largura: imagem.width, altura: imagem.height, livre, contorno });
    const tela = new OffscreenCanvas(m.largura, m.altura);
    tela.getContext("2d").drawImage(imagem, ...m.de, ...m.em);
    return await paraWebp(tela.transferToImageBitmap());
  } finally { imagem.close?.(); }
}

/**
 * Sobe o retrato de quem está no mapa e guarda `{ [combatente]: sha }` para o projetor. O endereço da imagem do aparelho
 * não vai a lugar nenhum: só os bytes, com o nome do próprio SHA-256. O que falha uma vez só tenta de novo na outra abertura.
 */
export function criarRetratosDaSala({ salaId, midia, armazem = globalThis.localStorage, converter = retratoNoNavegador, assinar = sha256Hex, aoFalhar = () => {} }) {
  const chave = CHAVE_DOS_RETRATOS(salaId);
  let guardados = {};
  try { guardados = JSON.parse(armazem?.getItem(chave) ?? "{}") ?? {}; } catch { guardados = {}; }
  const falhas = new Set();
  let fila = Promise.resolve();
  const atuais = {};
  return {
    ler: () => atuais,
    /** `retratos` é `{ [combatente]: endereço }`, de `enderecoDoRetrato`. `aoMudar` roda quando um retrato novo fica pronto. */
    atualizar(retratos, aoMudar) {
      if (!midia.ligada()) return;
      for (const id of Object.keys(atuais)) if (!retratos[id]) delete atuais[id];
      for (const [id, url] of Object.entries(retratos)) {
        if (!url || falhas.has(url)) continue;
        fila = fila.then(async () => {
          const marca = await assinar(new TextEncoder().encode(url));
          if (!guardados[marca]) {
            const livre = url.startsWith(RETRATO_LIVRE);
            const webp = await converter(livre ? url.slice(RETRATO_LIVRE.length) : url, { livre });
            if (!webp?.ok) throw falha(webp?.aviso ?? "Imagem Inválida");
            const sha = await assinar(webp.bytes);
            const r = await midia.enviar(caminhoDoRetrato(salaId, sha), webp.bytes);
            if (!r.ok) throw falha(r.aviso);
            guardados[marca] = sha;
            try { armazem?.setItem(chave, JSON.stringify(guardados)); } catch { /* sem espaço: sobe de novo na próxima vez */ }
          }
          if (atuais[id] !== guardados[marca]) { atuais[id] = guardados[marca]; aoMudar?.(); }
        }).catch((e) => {
          falhas.add(url);
          console.warn("[sala] retrato", codigoDe(e));
          if (RECUSAS_POR_TETO.includes(codigoDe(e))) aoFalhar(codigoDe(e));
        });
      }
    },
    esperar: () => fila,
  };
}

/* ============================================================ */
/* 4. O LADO DO JOGADOR                                          */
/* ============================================================ */

export const TABELAS_DO_JOGADOR = Object.freeze(["sala_vista_tokens", "sala_vista_area", "sala_acesso_blocos", "sala_pedidos_movimento"]);
export const CHAVE_DA_VISTA = (salaId) => `sala_cache_v1:${salaId}:vista`;
const VERSAO_DO_CACHE = 1;
const FAIXAS = Object.freeze({ inteira: 1, acima_da_metade: 0.75, ate_a_metade: 0.5, ate_um_quarto: 0.25, caida: 0 });

/** Apaga o que o aparelho guardou de uma Sala que fechou. As macros ficam: o Finalizado não as leva, e a cópia de `:macros` pode
 *  ser a única. Quem saiu da Sala, ou deixou de ser Mestre, passa por `esquecerNoAparelho` (sala-cliente.js). */
export function esquecerMapa(salaId, armazem = globalThis.localStorage) {
  for (const parte of ["vista", "retratos", "fila", "projetor", "mestres"]) {
    try { armazem?.removeItem(`sala_cache_v1:${salaId}:${parte}`); } catch { /* sem armazém */ }
  }
}

const tocaRetangulo = (aneis, x0, y0, x1, y1) => {
  if (dentroDosAneis(aneis, (x0 + x1) / 2, (y0 + y1) / 2) || dentroDosAneis(aneis, x0, y0) || dentroDosAneis(aneis, x1, y1)) return true;
  for (const anel of aneis ?? []) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [ax, ay] = anel[j];
      const [bx, by] = anel[i];
      let t0 = 0;
      let t1 = 1;
      let fora = false;
      for (const [d, o, de, ate] of [[bx - ax, ax, x0, x1], [by - ay, ay, y0, y1]]) {
        if (d === 0) { if (o <= de || o >= ate) fora = true; continue; }
        t0 = Math.max(t0, Math.min((de - o) / d, (ate - o) / d));
        t1 = Math.min(t1, Math.max((de - o) / d, (ate - o) / d));
      }
      if (!fora && t0 < t1) return true;
    }
  }
  return false;
};

/** Os blocos da imagem que tocam a área ou a memória de um piso, pela grade que veio no cabeçalho. */
export function blocosQueTocam(area) {
  const g = area?.elementos?.cabecalho?.blocos;
  if (!g) return [];
  const m = area.memoria;
  const out = [];
  for (let l = 0; l < (g.linhas ?? BLOCOS_POR_LINHA); l++) {
    for (let c = 0; c < (g.colunas ?? BLOCOS_POR_LINHA); c++) {
      const [x0, y0] = [g.x + c * g.pxPorBloco, g.y + l * g.pxPorBloco];
      const [x1, y1] = [x0 + g.pxPorBloco, y0 + g.pxPorBloco];
      const lembrado = (m?.faixas ?? []).some(([linha, de, ate]) => de * m.celulaPx < x1 && (ate + 1) * m.celulaPx > x0
        && linha * m.celulaPx < y1 && (linha + 1) * m.celulaPx > y0);
      if (lembrado || tocaRetangulo(area.poligono, x0, y0, x1, y1)) out.push(indiceDoBloco(c, l));
    }
  }
  return out;
}

/**
 * A cena que o desenhista recebe, montada SÓ do que chegou à conta: o cabeçalho e os elementos da área, e cada bloco da imagem
 * como um mapa do tamanho dele. Assim o bloco que chega (ou o da borda que mudou) carrega sozinho, sem refazer os outros.
 */
export function cenaDaVista(area, mapas = []) {
  const e = area?.elementos;
  const c = e?.cabecalho;
  if (!c) return null;
  const piso = c.piso ?? "piso";
  const cena = normalizarCena({
    id: c.cenaId, nome: c.nome, grade: c.grade, ambiente: c.ambiente, largura: c.largura, altura: c.altura,
    pisos: [{
      id: piso, nome: "", ordem: 0,
      portas: (e.portas ?? []).map((p) => ({ ...p })),
      paredes: (e.paredes ?? []).map((p, i) => ({ id: `parede-${i}`, a: p.a, b: p.b, tipo: "parede" })),
      regioes: (e.regioes ?? []).map((r) => ({ ...r, visivelPara: "todos" })),
    }],
    notas: (e.notas ?? []).map((n) => ({ ...n, piso, publico: "todos" })),
  });
  return cena && { ...cena, pisos: cena.pisos.map((p) => ({ ...p, mapas })) };
}

/** O estado de uma porta nas áreas que chegaram, ou null sem ela. */
const naVista = (areas, cenaId, piso, porta) => areas[chaveDe(cenaId, piso)]?.elementos?.portas?.find((p) => p.id === porta)?.estado ?? null;

const PONTA_DA_PORTA = 4; // px da cena que não contam em cada ponta: a quina que a porta divide com a parede aparece do outro lado
const AO_LADO_DA_PORTA = 3; // a área vem em px inteiros e acaba na porta fechada, então o olhar pergunta ao lado dela
const EM_CIMA_DA_PORTA = 2;

function pontoNaArea(poligono, x, y) {
  let dentro = false;
  for (const anel of poligono) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const [[ax, ay], [bx, by]] = [anel[j], anel[i]];
      if ((ay <= y) !== (by <= y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) dentro = !dentro;
    }
  }
  return dentro;
}

/**
 * Quem vê qual porta agora (autor, 2026-12-25): `(porta, token) => boolean`, para o botão dela. `portas` são as de `comMinhasPortas`.
 *
 * A área é a união de todos os olhos da conta (os delegados, o grupo com Visão Compartilhada), já com a luz e a névoa. Ela diz o que
 * está à vista, e o caminho sem parede nem porta fechada até o token diz que é ELE quem vê. Um pedaço da porta basta, de qualquer
 * lado. Token em cima da porta a vê, e também a que ele acabou de abrir ou fechar.
 */
export function olharDasPortas(area, portas) {
  const poligono = area?.poligono ?? [];
  const piso = { portas, paredes: (area?.elementos?.paredes ?? []).map((p) => ({ a: p.a, b: p.b, bloqueia: { visao: p.visao } })) };
  return ({ a: [ax, ay], b: [bx, by], feitaPor }, token) => {
    if (feitaPor === token.id) return true;
    const longo = Math.hypot(bx - ax, by - ay);
    if (!longo) return false;
    const [ux, uy] = [(bx - ax) / longo, (by - ay) / longo];
    const ate = (token.x - ax) * ux + (token.y - ay) * uy;
    if (ate >= 0 && ate <= longo && Math.abs((token.y - ay) * ux - (token.x - ax) * uy) <= EM_CIMA_DA_PORTA) return true;
    const ponta = Math.min(PONTA_DA_PORTA, longo / 4);
    const partes = Math.min(48, Math.ceil((longo - ponta * 2) / 4));
    for (let i = 0; i <= partes; i++) {
      const d = ponta + ((longo - ponta * 2) * i) / partes;
      for (const lado of [AO_LADO_DA_PORTA, -AO_LADO_DA_PORTA]) {
        const [x, y] = [ax + ux * d - uy * lado, ay + uy * d + ux * lado];
        if (pontoNaArea(poligono, x, y) && bloqueioNoPiso({ a: [token.x, token.y], b: [x, y] }, piso).visao !== "sim") return true;
      }
    }
    return false;
  };
}

/** A névoa e a luz para o desenhista. A luz da área vem em metros, e a tela pede px da cena. */
export function visaoDaVista(area) {
  if (!area) return { area: { poligono: [], luzes: [] }, memoria: null };
  const g = area.elementos?.cabecalho?.grade;
  const px = g?.celulaPx > 0 && g.metrosPorCelula > 0 ? g.celulaPx / g.metrosPorCelula : 0;
  return {
    area: {
      poligono: area.poligono ?? [],
      luzes: px ? (area.elementos.luzes ?? []).filter((l) => l.raioPenumbraM > 0).map((l) => ({
        x: l.x, y: l.y, claro: l.raioClaroM * px, penumbra: l.raioPenumbraM * px, cor: l.cor, intensidade: l.intensidade,
      })) : [],
    },
    memoria: area.memoria ?? null,
  };
}

const MANIFESTO_DO_BLOCO = Object.freeze({ lado: LADO_DO_BLOCO, largura: LADO_DO_BLOCO, altura: LADO_DO_BLOCO, niveis: [{ colunas: 1, linhas: 1 }] });

/** O bloco da ponta da imagem vem menor que 512 px: completa com transparente, senão a tela o esticaria. */
export async function completarNoNavegador(blob) {
  const tela = new OffscreenCanvas(LADO_DO_BLOCO, LADO_DO_BLOCO);
  if (blob) {
    const imagem = await createImageBitmap(blob);
    try {
      if (imagem.width === LADO_DO_BLOCO && imagem.height === LADO_DO_BLOCO) return blob;
      tela.getContext("2d").drawImage(imagem, 0, 0);
    } finally { imagem.close?.(); }
  } else tela.getContext("2d");
  return tela.convertToBlob();
}

/**
 * A vista de quem joga (ou assiste). `epocaVista()` é a da própria conta, do retrato da Sala. Quando ela muda (perdeu o
 * controle, foi rebaixado, virou espectador), tudo o que estava na memória e no aparelho sai ANTES de ler de novo.
 */
export function criarVistaDaSala({
  salaId, conta, papel, epocaVista, medidas = null, transporte, midia, armazem = globalThis.localStorage, completar = completarNoNavegador, relogio = RELOGIO,
  comControle = (_combatente, fn) => fn(),
}) {
  const acoes = criarAcoesDaSala({ salaId, rpc: transporte.rpc, papel: () => papel });
  const ouvintes = new Set();
  const saidas = [];
  const manifestos = {};        // o mesmo objeto sempre: trocá-lo refaria todas as imagens
  const caminhos = new Map();   // chave da imagem -> { caminho, borda }
  const imagens = new Map();    // chave da imagem -> a promessa do Blob
  const revisoes = new Map();   // chaveDe(cena, piso, bloco) -> quantas vezes a borda mudou
  const montadas = new Map();   // chaveDe(cena, piso) -> { area, blocos, revisao, cena, visao }
  const minhasPortas = new Map(); // chaveDe(cena, piso, porta) -> { estado, vista, pedido, por, vez }: o que o banco respondeu, o que a vista diz, o que se pediu e de onde o token agiu
  let desligado = false;
  let ligado = null;
  let epocaLida = null;
  let epocaDoTopico = null;
  let sairDasTabelas = null;
  let sairDosEventos = null;
  let revisaoDaBorda = 0;
  let ultimaSonda = 0;
  let estado = Object.freeze({ pronto: false, ligado: null, tokens: [], areas: {}, blocos: {}, pedido: null, aviso: null, pings: [], saindo: null });

  const mudar = (parte) => {
    estado = Object.freeze({ ...estado, ...parte });
    for (const fn of [...ouvintes]) { try { fn(); } catch (e) { console.warn("[sala] vista", e); } }
  };

  function limpar() {
    imagens.clear();
    caminhos.clear();
    montadas.clear();
    minhasPortas.clear();
    revisoes.clear();
    for (const k of Object.keys(manifestos)) delete manifestos[k];
    try { armazem?.removeItem(CHAVE_DA_VISTA(salaId)); } catch { /* sem armazém */ }
    mudar({ pronto: false, tokens: [], areas: {}, blocos: {}, pedido: null, pings: [], saindo: null });
  }

  /* O cache é SÓ a vista desta conta, com o papel e a época dela. Serve para a recarga não piscar, e a leitura do banco o troca. */
  function doCache() {
    try {
      const c = JSON.parse(armazem?.getItem(CHAVE_DA_VISTA(salaId)) ?? "null");
      if (c?.v !== VERSAO_DO_CACHE || c.conta !== conta || c.papel !== papel || c.epoca !== epocaVista()) {
        if (c) armazem.removeItem(CHAVE_DA_VISTA(salaId));
        return null;
      }
      return c;
    } catch { return null; }
  }
  function guardar() {
    try {
      armazem?.setItem(CHAVE_DA_VISTA(salaId), JSON.stringify({
        v: VERSAO_DO_CACHE, conta, papel, epoca: epocaLida, tokens: estado.tokens, areas: estado.areas, blocos: estado.blocos,
      }));
    } catch { /* sem espaço: a vista vem do banco */ }
  }

  async function sondar() {
    ultimaSonda = relogio.agora();
    const agora = await mapaLigado({ rpc: transporte.rpc, salaId });
    if (agora !== ligado) { ligado = agora; mudar({ ligado: agora }); }
    return agora;
  }

  async function lerTudo() {
    const epoca = epocaVista();
    if (epocaLida !== null && epocaLida !== epoca) limpar();
    epocaLida = epoca;
    const filtro = { sala_id: salaId, conta };
    const [tokens, areas, blocos, pedidos] = await Promise.all([
      transporte.ler("sala_vista_tokens", "combatente,cena_id,piso,x,y,elevacao,versao,lado,nome,barra,retrato,epoca", { igual: filtro, ordem: "combatente" }),
      transporte.ler("sala_vista_area", "cena_id,piso,area,epoca", { igual: filtro, ordem: "id" }),
      transporte.ler("sala_acesso_blocos", "cena_id,piso,bloco", { igual: filtro, ordem: "id" }),
      papel === "jogador" ? transporte.ler("sala_pedidos_movimento", "pedido_id,combatente,para,estado,motivo,criado_em", { igual: { sala_id: salaId, autor: conta }, ordem: "criado_em", desc: true, limite: 1 }) : [],
    ]);
    // A época andou enquanto lia: o que chegou é de antes, e não fica.
    if (desligado || epocaVista() !== epoca) return false;
    const dasAreas = {};
    for (const a of areas) if (a.area) dasAreas[chaveDe(a.cena_id, a.piso)] = a.area;
    const dosBlocos = {};
    for (const b of blocos) (dosBlocos[chaveDe(b.cena_id, b.piso)] ??= []).push(b.bloco);
    for (const lista of Object.values(dosBlocos)) lista.sort((a, b) => a - b);
    // A área que não mudou fica com o mesmo objeto: a tela não redesenha a cena por causa de um token.
    const areasNovas = Object.fromEntries(Object.entries(dasAreas).map(([k, a]) => [k, igual(estado.areas[k], a) ? estado.areas[k] : a]));
    // Sai daqui, e não na leitura do botão: a porta que voltasse ao estado de antes reviveria a resposta velha.
    for (const [k, minha] of minhasPortas) {
      const [cenaId, piso, porta] = JSON.parse(k);
      const nova = naVista(areasNovas, cenaId, piso, porta);
      if (nova === minha.vista) continue;
      if (nova === minha.pedido) minhasPortas.set(k, { ...minha, estado: nova, vista: nova });
      else minhasPortas.delete(k);
    }
    const p = pedidos[0];
    mudar({
      pronto: true, areas: areasNovas, blocos: dosBlocos,
      tokens: tokens.filter((t) => t.cena_id && numero(t.x) !== null && numero(t.y) !== null).map((t) => ({
        id: t.combatente, cenaId: t.cena_id, piso: t.piso, x: numero(t.x), y: numero(t.y), elevacao: numero(t.elevacao) ?? 0,
        versao: numero(t.versao), lado: numero(t.lado) ?? 1, nome: t.nome ?? "", barra: t.barra ?? null, retrato: t.retrato ?? null,
      })),
      pedido: p ? { id: p.pedido_id, combatente: p.combatente, para: posicaoDoBanco(p.para), estado: p.estado, motivo: p.motivo ?? null } : null,
    });
    guardar();
    return true;
  }

  /** Os dois tópicos desta conta: as mudanças da vista e os eventos (ping e a borda refeita). */
  async function acompanharEpoca() {
    const [sala] = await transporte.ler("salas", "id,epoca_todos,epoca_mestres", { igual: { id: salaId }, ordem: "id" });
    if (desligado) return;
    medidas?.ajustar(sala ? Number(sala.epoca_mestres) || 0 : null);
    const nova = sala ? chaveDe(Number(sala.epoca_todos) || 0, epocaVista()) : null; // null: a conta saiu da Sala, e sai dos dois
    if (nova === epocaDoTopico || desligado) return;
    epocaDoTopico = nova;
    sairDasTabelas?.();
    sairDosEventos?.();
    sairDasTabelas = sairDosEventos = null;
    if (!sala) return;
    try {
      const [a, b] = await Promise.all([
        transporte.ouvirTabelas(`sala:${salaId}:todos:${Number(sala.epoca_todos) || 0}`, TABELAS_DO_JOGADOR, salaId, pedirLeitura, pedirLeitura),
        transporte.ouvirEventos(`sala:${salaId}:p:${conta}:${epocaVista()}`, ["ping", EVENTO_DA_MASCARA], receberEvento, { aoReligar: () => refazerBordas() }),
      ]);
      if (desligado || epocaDoTopico !== nova) { a(); b(); } else { sairDasTabelas = a; sairDosEventos = b; }
    } catch (e) { console.warn("[sala] tempo real da vista", codigoDe(e)); }
  }

  /** O aviso da borda pode ter passado enquanto o canal estava fora: todas são lidas de novo. `tudo`: a imagem do piso é outra. */
  function refazerBordas({ tudo = false } = {}) {
    const refeitas = new Set();
    for (const chave of [...caminhos.keys()]) {
      if (!tudo && !chave.startsWith("borda:")) continue;
      refeitas.add(chave.slice("borda:".length, chave.lastIndexOf(":")));
      caminhos.delete(chave);
    }
    for (const k of refeitas) revisoes.set(k, (revisoes.get(k) ?? 0) + 1);
    revisaoDaBorda += 1;
    mudar({});
  }

  function receberEvento(evento, mensagem) {
    const d = mensagem?.dados;
    if (!ehObjeto(d)) return;
    if (evento === EVENTO_DA_MASCARA) {
      if (d.imagens === true) { refazerBordas({ tudo: true }); return; }
      for (const b of Array.isArray(d.blocos) ? d.blocos : []) {
        const k = chaveDe(d.cenaId, d.piso, b);
        revisoes.set(k, (revisoes.get(k) ?? 0) + 1);
      }
      revisaoDaBorda += 1;
      mudar({});
      return;
    }
    if (numero(d.x) === null || numero(d.y) === null) return;
    const ping = { cenaId: d.cenaId, piso: d.piso, x: numero(d.x), y: numero(d.y), inicio: globalThis.performance.now() };
    mudar({ pings: [...estado.pings.filter((p) => ping.inicio - p.inicio < PING_NA_TELA_MS), ping].slice(-20) });
  }

  let lendo = null;
  let deNovo = false;
  function reler() {
    if (lendo) { deNovo = true; return lendo; }
    lendo = (async () => {
      do {
        deNovo = false;
        if (ligado !== true && !await sondar()) return;
        await acompanharEpoca();
        if (await lerTudo() === false) deNovo = !desligado;
      } while (deNovo && !desligado);
      if (estado.aviso === A.SEM_CONEXAO) mudar({ aviso: null });
    })().finally(() => { lendo = null; });
    return lendo;
  }
  let cancelarLeitura = null;
  function pedirLeitura() {
    if (cancelarLeitura || desligado) return;
    cancelarLeitura = relogio.depois(() => {
      cancelarLeitura = null;
      reler().catch((e) => { if (e?.rede) mudar({ aviso: A.SEM_CONEXAO }); else console.warn("[sala] vista", e); });
    }, JUNTAR_LEITURAS_MS);
  }

  /* ---------- as imagens ---------- */

  function mapasDoPiso(cenaId, piso, area, concedidos) {
    const g = area.elementos?.cabecalho?.blocos;
    if (!g) return [];
    const livres = new Set(concedidos ?? []);
    const mapas = [];
    for (const bloco of new Set([...blocosQueTocam(area), ...livres])) {
      const borda = !livres.has(bloco);
      const caminho = borda ? caminhoMascarado({ sala: salaId, conta, cenaId, piso, bloco }) : caminhoDoBloco(salaId, cenaId, piso, bloco);
      if (!caminho) continue;
      const k = chaveDe(cenaId, piso, bloco);
      const chave = `${borda ? "borda" : "bloco"}:${k}:${revisoes.get(k) ?? 0}`;
      caminhos.set(chave, { caminho, borda });
      manifestos[chave] = MANIFESTO_DO_BLOCO;
      mapas.push({
        midia: chave, x: g.x + (bloco % BLOCOS_POR_LINHA) * g.pxPorBloco, y: g.y + Math.floor(bloco / BLOCOS_POR_LINHA) * g.pxPorBloco,
        largura: g.pxPorBloco, altura: g.pxPorBloco, rotacao: 0,
      });
    }
    return mapas;
  }
  /** O Blob de um bloco. A borda sem arquivo fica sem arte e sem aviso, porque o recorte dela pode ainda estar subindo. */
  function lerBloco(chave) {
    if (!imagens.has(chave)) {
      const alvo = caminhos.get(chave);
      if (!alvo) return Promise.resolve(null);
      imagens.set(chave, (async () => {
        const blob = await midia.baixar(alvo.caminho);
        // O bloco que ainda não chegou não fica guardado: reabrir o mapa pede de novo (T-61).
        if (!blob && !alvo.borda) imagens.delete(chave);
        return blob || alvo.borda ? completar(blob) : null;
      })());
      for (const outra of imagens.keys()) if (outra !== chave && outra.startsWith(`${chave.slice(0, chave.lastIndexOf(":"))}:`)) imagens.delete(outra);
    }
    return imagens.get(chave);
  }

  /** A cena, a névoa e as `regrasDeMovimento` (null na linha de build anterior) de um piso, ou null sem área nele. O mesmo objeto enquanto a área e os blocos não mudam. */
  function vistaDoPiso(cenaId, piso) {
    const k = chaveDe(cenaId, piso);
    const area = estado.areas[k];
    if (!area) return null;
    const blocos = estado.blocos[k];
    const m = montadas.get(k);
    if (m && m.area === area && igual(m.blocos, blocos) && m.revisao === revisaoDaBorda) return m;
    const nova = { area, blocos, revisao: revisaoDaBorda, cena: cenaDaVista(area, mapasDoPiso(cenaId, piso, area, blocos)), visao: visaoDaVista(area),
      regrasDeMovimento: normalizarRegrasDeMovimento(area.regrasDeMovimento) };
    montadas.set(k, nova);
    return nova;
  }

  /* ---------- as ações ---------- */

  async function agir(fazer) {
    try { return { ok: true, resultado: await fazer() }; } catch (e) {
      const codigo = codigoDe(e);
      if (codigo === A.MAPA_DESLIGADO) { ligado = false; mudar({ ligado: false }); } else mudar({ aviso: e?.rede ? A.SEM_CONEXAO : codigo });
      return { ok: false, codigo, rede: e?.rede === true };
    }
  }

  /**
   * Move um token que a conta controla. Com a mesa em Com Aprovação, o mesmo movimento vira pedido. A versão é a que a conta
   * recebeu: sem ela o token não anda, porque inventar uma passaria por cima de quem moveu antes.
   */
  async function mover(token, ponto, { caminho = null, custoM = null, elevacao = null } = {}) {
    if (token?.versao === null || token?.versao === undefined || estado.saindo) return { ok: false, codigo: A.SEM_PERMISSAO };
    const args = { combatente: token.id, versao: token.versao, x: ponto.x, y: ponto.y, caminho, custoM, elevacao };
    mudar({ saindo: { id: token.id, x: ponto.x, y: ponto.y }, aviso: null });
    const op = opDoMapa("mover");
    // `comControle` (sala-delegacao.js) guarda a delegação que vale AGORA: se ela acabar no caminho, a recusa vira Controle Retomado.
    const r = await agir(() => comControle(token.id, async () => {
      try { return await acoes.executar("moverToken", args, { op }); } catch (e) {
        if (codigoDe(e) !== A.APROVACAO) throw e;
        return { ...await acoes.executar("pedirMovimento", args, { op: opDoMapa("pedir") }), pedido: true };
      }
    }));
    await reler().catch(() => {});
    mudar({ saindo: null });
    return r;
  }
  const abrirPorta = async (porta, combatente, { cenaId, piso, aberta }) => {
    const pedido = aberta ? "aberta" : "fechada";
    const vista = naVista(estado.areas, cenaId, piso, porta);
    const k = chaveDe(cenaId, piso, porta);
    const antes = minhasPortas.get(k);
    const token = estado.tokens.find((t) => t.id === combatente);
    // Entra antes da resposta: a vista nova pode chegar primeiro, já sem a porta à vista, e o botão piscaria.
    const vez = {};
    if (vista !== null) minhasPortas.set(k, { estado: antes?.estado ?? vista, vista, pedido, vez, por: token ? { id: token.id, x: token.x, y: token.y } : null });
    const r = await agir(() => acoes.executar("abrirPorta", { combatente, cenaId, piso, porta, estado: pedido }));
    // A vista que já chegou com outro estado, ou a época nova, tirou a entrada e vale mais do que a resposta.
    const minha = minhasPortas.get(k);
    if (minha?.vez === vez) {
      if (r.ok) minhasPortas.set(k, { ...minha, estado: r.resultado?.estado ?? pedido });
      else if (antes?.vista === minha.vista) minhasPortas.set(k, antes);
      else minhasPortas.delete(k);
      mudar({});
    }
    pedirLeitura();
    return r;
  };
  /**
   * As portas da vista para o botão. Quem fecha a porta por onde vinha a luz, ou com o token em cima dela, deixa de vê-la no mesmo
   * instante, e ela segue na vista com o último estado VISTO: o botão ficaria em Fechar. A resposta do banco vale até a vista
   * trazer outro estado, e `feitaPor` é o token que agiu, enquanto ele não sai do lugar. O desenho do mapa continua com o da vista.
   */
  function comMinhasPortas(cenaId, piso, portas) {
    return portas.map((p) => {
      const minha = minhasPortas.get(chaveDe(cenaId, piso, p.id));
      const { por } = minha ?? {};
      const parado = !!por && estado.saindo?.id !== por.id && estado.tokens.some((t) => t.id === por.id && t.cenaId === cenaId && t.piso === piso && t.x === por.x && t.y === por.y);
      return { ...p, estado: minha?.estado ?? p.estado, feitaPor: parado ? por.id : null };
    });
  }
  const ping = (ponto) => agir(() => acoes.executar("ping", ponto));

  /* ---------- a vida ---------- */

  const c = doCache();
  if (c) mudar({ tokens: c.tokens ?? [], areas: c.areas ?? {}, blocos: c.blocos ?? {} });
  epocaLida = c ? c.epoca : null;
  saidas.push(relogio.aCada(() => {
    if (relogio.agora() - ultimaSonda > SONDAR_MS) sondar().then((ok) => { if (ok) pedirLeitura(); }).catch(() => {});
    else if (ligado === true) pedirLeitura();
  }, RELER_MS));
  if (typeof document !== "undefined") {
    const voltou = () => { if (document.visibilityState === "visible") sondar().then((ok) => { if (ok) pedirLeitura(); }).catch(() => {}); };
    document.addEventListener("visibilitychange", voltou);
    saidas.push(() => document.removeEventListener("visibilitychange", voltou));
  }
  const inicio = reler();
  inicio.catch((e) => { mudar({ aviso: e?.rede ? A.SEM_CONEXAO : null }); });

  return {
    pronto: inicio, ler: () => estado, ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    reler, vistaDoPiso, lerBloco, manifestos, mover, abrirPorta, comMinhasPortas, ping, acoes, receberEvento, medidas,
    /** O retrato da Sala mudou: a época nova limpa na hora, sem esperar a leitura. */
    conferirEpoca() {
      if (epocaLida === null || epocaVista() === epocaLida) return;
      limpar();
      epocaLida = epocaVista();
      medidas?.ajustar();
      reler().catch(() => {});
    },
    baixarRetrato: (sha) => midia.baixar(caminhoDoRetrato(salaId, sha)),
    limparAviso: () => mudar({ aviso: null }),
    limpar,
    desligar() {
      desligado = true;
      cancelarLeitura?.();
      sairDasTabelas?.();
      sairDosEventos?.();
      medidas?.desligar();
      for (const s of saidas) s();
      ouvintes.clear();
      imagens.clear();
    },
  };
}

/** A vista de um token na forma do desenhista. A barra é a faixa que o banco deixou, nunca a Vida exata. */
export const tokensDaVista = (tokens, { cenaId, piso, retratos = {}, lados = {}, personagens = {} }) => tokens
  .filter((t) => t.cenaId === cenaId && t.piso === piso)
  .map((t) => {
    const retrato = t.retrato ? retratos[t.retrato] ?? null : null;
    return {
      id: t.id, x: t.x, y: t.y, lado: t.lado, nome: t.nome, vida: FAIXAS[t.barra] ?? null,
      // O retrato que não é quadrado veio inteiro (`medidaDoRetrato`): o token mostra a imagem toda.
      retrato, ...(retrato && retrato.width !== retrato.height && { livre: true }), personagem: personagens[t.id] === true, abatido: t.barra === "caida",
      escondido: false, elevacao: t.elevacao, versao: t.versao, ladoDaMesa: lados[t.id] ?? null, marcador: false,
    };
  });

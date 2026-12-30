/* VTT dos Encontros, o DEPÓSITO DE MÍDIA do aparelho: IndexedDB `grimorio_midia_v1`, fora do armazém de chaves.
   Tarefa T-09, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.1, 4.2, 4.5 e 6.3, contrato C-07.

   IDENTIDADE. A mídia é o SHA-256 dos BYTES RECEBIDOS, guardados como vieram: a cena e o pacote apontam para ele, e
   o mesmo arquivo nunca entra duas vezes. WEBP é só das cópias derivadas (blocos e miniatura). O tipo sai da
   assinatura dos bytes. As dimensões vêm de quem chama (`inspecionarImagem` de T-59, já com o giro do EXIF), e a
   decodificação passa pela fila dela, que confere os tetos de C-20 no cabeçalho e libera uma imagem por vez.

   LOJAS (as três nascem aqui, na versão 1, para T-10 e T-17 não subirem a versão do banco):
   - `blobs`: `<sha>` é o registro de C-07 (só JSON, com `manifesto`, `miniatura` e `tocadoEm` a mais),
     `<sha>/original` o Blob e `<sha>/n<nível>_<coluna>_<linha>` os blocos (formato de telas/mapas.js). A imagem
     que cabe num bloco só não é recortada: o `n0_0_0` dela é o original.
   - `indice` (T-10) e `exploracao` (T-17): lidas e gravadas por `loja(nome)`. O recolhimento não toca nelas.

   TUDO OU NADA. Blocos e miniatura são gerados ANTES, e a gravação é uma transação só: cota cheia não deixa
   metade, e nada é despejado para abrir espaço. A mídia que não coube segue ausente, que o mapa mostra como Imagem
   Ausente, e Procurar Arquivo é `guardar(arquivo, { largura, altura, esperado })`.

   A GAVETA DO MAPA (2026-12-28, decisão do autor: as imagens da pessoa ficam só neste aparelho). O que está nela é um campo
   do próprio registro, `gaveta: { tipo: "token" | "imagem", nome, em }`, então não há chave nova, nada vai à nuvem e o build
   anterior o mantém. Não mora na loja `indice` porque `refazerIndice` (cena-loja.js) a esvazia. Tirar da gaveta só apaga o
   campo: a imagem segue enquanto uma cena ou um marcador a usar.

   RECOLHIMENTO, só quando alguém chama, e na dúvida a mídia FICA. Usada é a que aparece (64 hexadecimais) no
   texto de qualquer `afty_cena_v1:` ou `afty_vtt_v1:`, ou das listas de Encontros (a arte do marcador), o que cobre cena de
   versão futura, campo desconhecido, Cópia de Conflito e avulso. A que está na gaveta também fica. Sem como ler essas chaves com certeza, nada é apagado. Quem guardar mídia por
   conta de outra chave precisa somar o prefixo a `PREFIXOS_DE_USO`.

   Nada abre o banco ao importar: só na primeira chamada. */

import { PREFIXO_CENA } from "./contrato-cena.js";
import { PREFIXO_CHAVE_VTT } from "./contrato-chave.js";
import { normalizarMidia, AVISO_IMAGEM_INVALIDA } from "./contrato-midia.js";
import { AVISOS_IMPORTACAO } from "./contrato-limites.js";
import { comImagemDecodificada } from "./importar/limites.js";
import { manifestoDaImagem, nomeDoBloco } from "./telas/mapas.js";

export const NOME_BANCO_MIDIA = "grimorio_midia_v1";
export const VERSAO_BANCO_MIDIA = 1;
export const LOJAS = Object.freeze({ BLOBS: "blobs", INDICE: "indice", EXPLORACAO: "exploracao" });

export const LADO_DA_MINIATURA = 320;
const QUALIDADE_DO_BLOCO = 0.85; // a medida da T-08
const QUALIDADE_DA_MINIATURA = 0.8;
/** A partir desta fração da cota do navegador, o aviso de pouco espaço. */
export const FRACAO_DE_AVISO = 0.8;
/** Mídia gravada ou reaproveitada há menos que isto não é recolhida: a cena dela pode ainda não estar gravada. */
export const CARENCIA_PADRAO_MS = 60 * 60 * 1000;

/** Cópia das listas de `CHAVE_LISTA` (listas.js), onde moram os marcadores com arte. O assert confere. */
const LISTAS_DE_ENCONTROS = ["afty_encontros_site_v1", "afty_encontros_v1", "afty_encontros_eradeouro_v1", "afty_encontros_eclesiastes_v1"];
export const PREFIXOS_DE_USO = Object.freeze([PREFIXO_CENA, PREFIXO_CHAVE_VTT, ...LISTAS_DE_ENCONTROS]);
/** O que a gaveta do mapa guarda. Mapa não entra: cada um já é uma Cena Salva. */
export const TIPOS_DA_GAVETA = Object.freeze({ TOKEN: "token", IMAGEM: "imagem" });
const NOME_NA_GAVETA = 80;
/* Cópia de MARCA_MIGRADO de src/armazem/armazem.js (o assert confere). */
const MARCA_ARMAZEM_MIGRADO = "armazem_migrado_aparelho_v1";
const SHA = /^[0-9a-f]{64}$/;
/* Tamanho fixo e fronteira: linear mesmo numa cena de 1.200.000 caracteres. */
const SHA_NO_TEXTO = /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/gi;

export const AVISOS_MIDIA = Object.freeze({
  POUCO_ESPACO: "Pouco Espaço no Aparelho",
  SEM_ESPACO: "Sem Espaço no Aparelho",
  INDISPONIVEL: "Armazenamento Indisponível",
});
const AVISO_DO_MOTIVO = Object.freeze({
  invalida: AVISO_IMAGEM_INVALIDA,
  naoConfere: AVISO_IMAGEM_INVALIDA,
  dimensao: AVISOS_IMPORTACAO.DIMENSAO_NAO_CONFERE,
  cota: AVISOS_MIDIA.SEM_ESPACO,
  indisponivel: AVISOS_MIDIA.INDISPONIVEL,
});

const recusa = (motivo, sha256 = null, registro = null) => (
  { ok: false, motivo, aviso: AVISO_DO_MOTIVO[motivo], sha256, registro }
);
const aceita = (registro, nova, criadas) => (
  { ok: true, nova, criadas, sha256: registro.sha256, registro, miniatura: registro.miniatura ?? registro.sha256 }
);
const ehCota = (e) => e?.name === "QuotaExceededError" || e?.name === "NS_ERROR_DOM_QUOTA_REACHED";
const chaveDoOriginal = (sha) => `${sha}/original`;

/* ------------------------------------------------------------------ bytes */

/** O tipo pela assinatura (os três de C-07), ou null. */
export function tipoDaImagem(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const igual = (esperado, de = 0) => b.length >= de + esperado.length && esperado.every((v, i) => b[de + i] === v);
  if (igual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (igual([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (igual([0x52, 0x49, 0x46, 0x46]) && igual([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

export async function sha256De(dados) {
  const bytes = typeof Blob !== "undefined" && dados instanceof Blob ? await dados.arrayBuffer() : dados;
  const resumo = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(resumo), (v) => v.toString(16).padStart(2, "0")).join("");
}

/* ------------------------------------------------------------------ adaptadores

   Um adaptador é `{ transacao(lojas, modo, fazer) }`, com `fazer({ ler, gravar, apagar, chaves })`. Erro em
   `fazer` ou na gravação desfaz tudo. ⚠ Dentro de `fazer` só se espera pedido do próprio banco: o IndexedDB
   fecha a transação sozinho em qualquer outra espera, e o adaptador em memória não mostra isso. */

export function adaptadorIndexedDB(idb = globalThis.indexedDB) {
  let abrindo = null;
  function abrir() {
    abrindo ??= new Promise((ok, falha) => {
      if (!idb) throw new Error("Sem IndexedDB");
      // Um build mais novo que tenha subido a versão faz este pedido falhar: o depósito fica indisponível.
      const pedido = idb.open(NOME_BANCO_MIDIA, VERSAO_BANCO_MIDIA);
      pedido.onupgradeneeded = () => {
        for (const loja of Object.values(LOJAS)) {
          if (!pedido.result.objectStoreNames.contains(loja)) pedido.result.createObjectStore(loja);
        }
      };
      pedido.onsuccess = () => {
        const banco = pedido.result;
        banco.onversionchange = () => { banco.close(); abrindo = null; };
        banco.onclose = () => { abrindo = null; };
        ok(banco);
      };
      pedido.onerror = () => falha(pedido.error);
    }).catch((e) => { abrindo = null; throw e; });
    return abrindo;
  }

  const esperar = (pedido) => new Promise((ok, falha) => {
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => falha(pedido.error);
  });

  return {
    async transacao(lojas, modo, fazer) {
      const banco = await abrir();
      return new Promise((ok, falha) => {
        const tx = banco.transaction(lojas, modo);
        let resultado;
        let erro = null;
        tx.oncomplete = () => ok(resultado);
        tx.onabort = () => falha(erro ?? tx.error ?? new Error("Transação Desfeita"));
        const em = (loja) => tx.objectStore(loja);
        const acesso = {
          ler: (loja, chave) => esperar(em(loja).get(chave)),
          gravar: (loja, chave, valor) => esperar(em(loja).put(valor, chave)),
          apagar: (loja, chave) => esperar(em(loja).delete(chave)),
          chaves: (loja, de, ate) => esperar(em(loja).getAllKeys(de === undefined ? undefined : globalThis.IDBKeyRange.bound(de, ate))),
        };
        (async () => fazer(acesso))().then(
          (r) => { resultado = r; },
          (e) => {
            erro = e;
            try { tx.abort(); } catch { /* já abortada */ }
          },
        );
      });
    },
  };
}

/** Para os asserts, deste módulo e de quem grava mídia. `aoGravar` pode estourar para simular a cota cheia. */
export function adaptadorEmMemoria({ aoGravar } = {}) {
  const dados = Object.fromEntries(Object.values(LOJAS).map((l) => [l, new Map()]));
  let fila = Promise.resolve();
  return {
    dados,
    transacao(lojas, modo, fazer) {
      const rodar = async () => {
        const rascunho = Object.fromEntries(lojas.map((l) => [l, new Map(dados[l])]));
        const escrever = () => { if (modo !== "readwrite") throw new Error("Transação Só de Leitura"); };
        const resultado = await fazer({
          ler: async (loja, chave) => structuredClone(rascunho[loja].get(chave)),
          gravar: async (loja, chave, valor) => {
            escrever();
            aoGravar?.(loja, chave, valor);
            rascunho[loja].set(chave, structuredClone(valor));
          },
          apagar: async (loja, chave) => { escrever(); rascunho[loja].delete(chave); },
          chaves: async (loja, de, ate) => [...rascunho[loja].keys()].filter((k) => de === undefined || (k >= de && k <= ate)).sort(),
        });
        if (modo === "readwrite") for (const l of lojas) dados[l] = rascunho[l];
        return resultado;
      };
      const feita = fila.then(rodar);
      fila = feita.catch(() => {});
      return feita;
    },
  };
}

/* ------------------------------------------------------------------ blocos e miniatura no navegador */

function criarRecorte() {
  const tela = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
  const exportar = (type, quality) => (tela.convertToBlob
    ? tela.convertToBlob({ type, quality })
    : new Promise((ok, falha) => tela.toBlob((b) => (b ? ok(b) : falha(new Error("Sem Imagem"))), type, quality)));
  return {
    async recortar(fonte, [x, y, w, h], largura, altura, tipoOrigem, qualidade) {
      // Recorte e redução saem do createImageBitmap: o canvas só vê o pedaço pronto, nunca o original inteiro.
      const pedaco = await createImageBitmap(fonte, x, y, w, h, { resizeWidth: largura, resizeHeight: altura, resizeQuality: "high" });
      try {
        tela.width = largura;
        tela.height = altura;
        // Com a medida: um navegador que ignore o resize entregaria o pedaço grande, e ele sairia cortado.
        tela.getContext("2d").drawImage(pedaco, 0, 0, largura, altura);
      } finally {
        pedaco.close();
      }
      const webp = await exportar("image/webp", qualidade);
      // Navegador que não escreve WEBP devolve PNG. Para foto em JPEG isso pesaria demais.
      if (webp.type === "image/webp" || tipoOrigem !== "image/jpeg") return webp;
      return exportar("image/jpeg", 0.9);
    },
    liberar() {
      tela.width = 0;
      tela.height = 0;
    },
  };
}

async function cortar(imagem, tipo) {
  const recorte = criarRecorte();
  try {
    const { width: largura, height: altura } = imagem;
    const manifesto = manifestoDaImagem(largura, altura);
    const blocos = [];
    if (manifesto.niveis.length > 1) {
      for (const [n, { colunas, linhas }] of manifesto.niveis.entries()) {
        const passo = manifesto.lado * 2 ** n;
        for (let l = 0; l < linhas; l++) {
          for (let c = 0; c < colunas; c++) {
            const x = c * passo;
            const y = l * passo;
            const w = Math.min(passo, largura - x);
            const h = Math.min(passo, altura - y);
            blocos.push({
              nome: nomeDoBloco(n, c, l),
              blob: await recorte.recortar(imagem, [x, y, w, h], Math.ceil(w / 2 ** n), Math.ceil(h / 2 ** n), tipo, QUALIDADE_DO_BLOCO),
            });
          }
        }
      }
    }
    let miniatura = null;
    const maior = Math.max(largura, altura);
    if (maior > LADO_DA_MINIATURA) {
      const w = Math.max(1, Math.floor((largura * LADO_DA_MINIATURA) / maior));
      const h = Math.max(1, Math.floor((altura * LADO_DA_MINIATURA) / maior));
      // Da imagem grande, a miniatura sai do último bloco, que já é ela inteira reduzida.
      const topo = blocos.length ? await createImageBitmap(blocos.at(-1).blob) : null;
      try {
        const fonte = topo ?? imagem;
        const blob = await recorte.recortar(fonte, [0, 0, fonte.width, fonte.height], w, h, tipo, QUALIDADE_DA_MINIATURA);
        miniatura = { blob, largura: w, altura: h };
      } finally {
        topo?.close();
      }
    }
    return { largura, altura, blocos, miniatura };
  } finally {
    recorte.liberar();
  }
}

/** Decodifica UMA vez, na fila de T-59, e devolve `{ largura, altura, blocos: [{ nome, blob }], miniatura | null }`. */
export async function gerarNoNavegador(blob, { tipo }) {
  const feito = await comImagemDecodificada(blob, (imagem) => cortar(imagem, tipo));
  if (!feito.ok) throw Object.assign(new Error("Imagem Recusada"), { aviso: feito.aviso });
  return feito.valor;
}

/* ------------------------------------------------------------------ o que está em uso */

/**
 * Os SHA-256 citados pelas cenas e pelas chaves do VTT deste aparelho, ou NULL quando não dá para saber (e aí nada
 * é recolhido): armazém desligado num aparelho já migrado (as chaves pesadas não aparecem), chave de um build mais
 * novo no armazém, ou valor ilegível.
 */
export function referenciasDoAparelho({ ls = globalThis.localStorage, armazem = globalThis.__fmArmazem } = {}) {
  try {
    if (!ls) return null;
    if (armazem && !armazem.ligado() && ls.getItem(MARCA_ARMAZEM_MIGRADO) === "1") return null;
    if (armazem?.desconhecidas?.().size) return null;
    const chaves = [];
    for (let i = 0; i < ls.length; i++) {
      const chave = ls.key(i);
      if (PREFIXOS_DE_USO.some((p) => chave?.startsWith(p))) chaves.push(chave);
    }
    const usadas = new Set();
    for (const chave of chaves) {
      const texto = ls.getItem(chave);
      JSON.parse(texto ?? "?"); // ilegível: estoura e nada é recolhido
      for (const achado of texto.matchAll(SHA_NO_TEXTO)) usadas.add(achado[0].toLowerCase());
    }
    return usadas;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ o depósito */

export function criarDepositoDeMidia({
  adaptador = adaptadorIndexedDB(),
  sha256 = sha256De,
  gerar = gerarNoNavegador,
  estimar = () => globalThis.navigator?.storage?.estimate?.(),
  referencias = () => referenciasDoAparelho(),
  agora = () => Date.now(),
} = {}) {
  const { BLOBS } = LOJAS;
  // Uma gravação ou um recolhimento por vez: uma imagem decodificada por vez (C-20).
  let fila = Promise.resolve();
  const naFila = (fazer) => {
    const feito = fila.then(fazer);
    fila = feito.catch(() => {});
    return feito;
  };

  const lendo = async (fazer, padrao) => {
    try {
      return await adaptador.transacao([BLOBS], "readonly", fazer);
    } catch {
      return padrao;
    }
  };

  async function tocar(t, registro) {
    const tocado = { ...registro, tocadoEm: agora() };
    await t.gravar(BLOBS, registro.sha256, tocado);
    return tocado;
  }

  /** O registro já guardado, renovado. Sem espaço nem para renovar, volta como está. */
  async function jaGuardada(sha) {
    try {
      return await adaptador.transacao([BLOBS], "readwrite", async (t) => {
        const antes = await t.ler(BLOBS, sha);
        return antes ? tocar(t, antes) : null;
      });
    } catch {
      return lendo(async (t) => (await t.ler(BLOBS, sha)) ?? null, null);
    }
  }

  /** O `temMidia` do `gravarLote` de T-59. Quem pergunta vai usar, então a carência é renovada. */
  const tem = async (sha) => !!(await jaGuardada(sha));

  async function cota() {
    try {
      const e = await estimar();
      if (!(e?.quota > 0)) return null;
      const usado = e.usage ?? 0;
      let aviso = null;
      if (usado >= e.quota) aviso = AVISOS_MIDIA.SEM_ESPACO;
      else if (usado >= e.quota * FRACAO_DE_AVISO) aviso = AVISOS_MIDIA.POUCO_ESPACO;
      return { usado, total: e.quota, aviso };
    } catch {
      return null;
    }
  }

  async function prepararMiniatura(gerada, criadoEm) {
    if (!gerada) return null;
    const bytes = await gerada.blob.arrayBuffer();
    const tipo = tipoDaImagem(bytes);
    const sha = await sha256(bytes);
    const base = normalizarMidia({
      sha256: sha, tipo, largura: gerada.largura, altura: gerada.altura, bytes: bytes.byteLength, criadoEm,
    });
    if (!base) return null;
    return {
      registro: { ...base, manifesto: manifestoDaImagem(base.largura, base.altura), miniatura: sha },
      blob: new Blob([bytes], { type: tipo }),
    };
  }

  async function gravarImagem(base, original) {
    const sha = base.sha256;
    const antiga = await jaGuardada(sha);
    if (antiga) return aceita(antiga, false, []);

    let gerado;
    let mini;
    try {
      gerado = await gerar(original, base);
      if (gerado.largura !== base.largura || gerado.altura !== base.altura) return recusa("dimensao", sha);
      mini = await prepararMiniatura(gerado.miniatura, base.criadoEm);
    } catch (e) {
      const r = recusa("invalida", sha);
      return e?.aviso ? { ...r, aviso: e.aviso } : r;
    }

    const registro = {
      ...base,
      manifesto: manifestoDaImagem(base.largura, base.altura),
      miniatura: mini?.registro.sha256 ?? sha,
    };
    const peso = registro.bytes + gerado.blocos.reduce((s, b) => s + b.blob.size, 0) + (mini?.registro.bytes ?? 0);
    const livre = await cota();
    if (livre && livre.usado + peso > livre.total) return recusa("cota", sha, registro);

    try {
      return await adaptador.transacao([BLOBS], "readwrite", async (t) => {
        const outraAba = await t.ler(BLOBS, sha);
        if (outraAba) return aceita(await tocar(t, outraAba), false, []);
        const criadas = [sha];
        await t.gravar(BLOBS, sha, registro);
        await t.gravar(BLOBS, chaveDoOriginal(sha), original);
        for (const bloco of gerado.blocos) await t.gravar(BLOBS, `${sha}/${bloco.nome}`, bloco.blob);
        if (mini) {
          const msha = mini.registro.sha256;
          const existente = await t.ler(BLOBS, msha);
          if (existente) await tocar(t, existente);
          else {
            await t.gravar(BLOBS, msha, mini.registro);
            await t.gravar(BLOBS, chaveDoOriginal(msha), mini.blob);
            criadas.push(msha);
          }
        }
        return aceita(registro, true, criadas);
      });
    } catch (e) {
      return ehCota(e) ? recusa("cota", sha, registro) : recusa("indisponivel", sha);
    }
  }

  /**
   * Guarda uma imagem. `largura` e `altura` vêm do cabeçalho (T-59). `esperado` recusa bytes que não são os do
   * SHA-256 pedido (pacote corrompido, Procurar Arquivo, recuperação da Sala).
   * Devolve `{ ok, nova, criadas, sha256, registro, miniatura }` ou `{ ok: false, motivo, aviso, sha256, registro }`.
   * `criadas` são as mídias que ESTA chamada criou: a importação que falhar depois chama
   * `recolher({ apenas: criadas, carenciaMs: 0 })`.
   * ⚠ Não chamar de dentro do `usar` de `comImagemDecodificada`: a fila esperaria por si mesma.
   */
  async function guardar(blob, { largura, altura, nomeOriginal = null, esperado = null } = {}) {
    let bytes;
    let tipo;
    try {
      if (!(blob?.size > 0)) return recusa("invalida");
      bytes = await blob.arrayBuffer();
      tipo = tipoDaImagem(bytes);
    } catch {
      return recusa("invalida");
    }
    if (!tipo) return recusa("invalida");
    let sha;
    try {
      sha = await sha256(bytes);
    } catch {
      return recusa("indisponivel");
    }
    if (esperado && String(esperado).toLowerCase() !== sha) return recusa("naoConfere", sha);
    const base = normalizarMidia({
      sha256: sha, tipo, largura, altura, bytes: bytes.byteLength, nomeOriginal, criadoEm: agora(),
    });
    if (!base) return recusa("invalida", sha);
    return naFila(() => gravarImagem(base, new Blob([bytes], { type: tipo })));
  }

  const registroDe = (sha) => lendo(async (t) => normalizarMidia(await t.ler(BLOBS, sha)), null);

  const original = (sha) => lendo(async (t) => (await t.ler(BLOBS, chaveDoOriginal(sha))) ?? null, null);

  /** O que a fonte de blocos do mapa pede (telas/blocos.js). Nunca estoura: sem o bloco, null. */
  const lerBloco = (sha, nome) => lendo(async (t) => {
    const bloco = await t.ler(BLOBS, `${sha}/${nome}`);
    if (bloco) return bloco;
    if (nome !== nomeDoBloco(0, 0, 0)) return null;
    const registro = await t.ler(BLOBS, sha);
    if (registro?.manifesto?.niveis?.length !== 1) return null;
    return (await t.ler(BLOBS, chaveDoOriginal(sha))) ?? null;
  }, null);

  /** `{ [sha]: manifesto }` das que existem, como o MapaDoEncontro pede. */
  const manifestos = (shas) => lendo(async (t) => {
    const saida = {};
    for (const sha of new Set(shas)) {
      const manifesto = (await t.ler(BLOBS, sha))?.manifesto;
      if (manifesto) saida[sha] = manifesto;
    }
    return saida;
  }, {});

  /** Das pedidas, as que o aparelho não tem (Imagem Ausente, Procurar Arquivo). */
  const faltando = (shas) => lendo(async (t) => {
    const saida = [];
    for (const sha of new Set(shas)) if (!(await t.ler(BLOBS, sha))) saida.push(sha);
    return saida;
  }, [...new Set(shas)]);

  async function lerTodos(t) {
    const saida = [];
    for (const chave of await t.chaves(BLOBS)) {
      if (SHA.test(chave)) saida.push([chave, await t.ler(BLOBS, chave)]);
    }
    return saida;
  }

  const listar = () => lendo(async (t) => (await lerTodos(t)).map(([, r]) => normalizarMidia(r)).filter(Boolean), []);

  /**
   * Apaga o que nenhuma cena usa. `apenas` limita às mídias dadas. `referencias` (um Set) troca a leitura do
   * aparelho. Chamar depois de `armazemPronto` e da leitura da nuvem, como a limpeza de órfãos.
   */
  function recolher({ apenas = null, carenciaMs = CARENCIA_PADRAO_MS, referencias: dadas } = {}) {
    return naFila(async () => {
      const apagadas = [];
      try {
        const usadas = dadas !== undefined ? dadas : await referencias();
        if (!(usadas instanceof Set)) return { ok: false, motivo: "semReferencias", apagadas };
        const todos = await adaptador.transacao([BLOBS], "readonly", lerTodos);
        const limite = agora() - Math.max(0, carenciaMs);
        const recente = (r) => (r?.tocadoEm ?? r?.criadoEm ?? 0) > limite;
        const so = apenas ? new Set(apenas) : null;
        // Quem pede para apagar uma imagem leva a miniatura dela, se mais ninguém a usar.
        for (const [sha, r] of todos) if (so?.has(sha) && r?.miniatura) so.add(r.miniatura);
        const fica = new Set();
        for (const [sha, r] of todos) if (usadas.has(sha) || r?.gaveta || recente(r) || (so && !so.has(sha))) fica.add(sha);
        // A miniatura de quem fica também fica.
        for (const [sha, r] of todos) if (fica.has(sha) && r?.miniatura) fica.add(r.miniatura);
        for (const [sha] of todos) {
          if (fica.has(sha)) continue;
          const saiu = await adaptador.transacao([BLOBS], "readwrite", async (t) => {
            const atual = await t.ler(BLOBS, sha);
            if (!atual || atual.gaveta || recente(atual)) return false; // outra aba reaproveitou agora
            for (const chave of await t.chaves(BLOBS, `${sha}/`, `${sha}/\uffff`)) await t.apagar(BLOBS, chave);
            await t.apagar(BLOBS, sha);
            return true;
          });
          if (saiu) apagadas.push(sha);
        }
        return { ok: true, motivo: null, apagadas };
      } catch {
        return { ok: false, motivo: "indisponivel", apagadas };
      }
    });
  }

  /* ---------- a gaveta do mapa ---------- */

  const mudarNaGaveta = (sha, mudar) => naFila(async () => {
    try {
      return await adaptador.transacao([BLOBS], "readwrite", async (t) => {
        const registro = await t.ler(BLOBS, sha);
        if (!registro) return recusa("indisponivel", sha);
        await t.gravar(BLOBS, sha, mudar(registro));
        return { ok: true };
      });
    } catch (e) {
      return recusa(ehCota(e) ? "cota" : "indisponivel", sha);
    }
  });
  /** Põe na gaveta uma imagem que já está no depósito, ou troca o tipo e o nome da que já está nela. */
  const porNaGaveta = (sha, { tipo, nome = "" } = {}) => mudarNaGaveta(sha, (r) => ({
    ...r,
    gaveta: {
      tipo: tipo === TIPOS_DA_GAVETA.TOKEN ? tipo : TIPOS_DA_GAVETA.IMAGEM,
      nome: String(nome ?? "").trim().slice(0, NOME_NA_GAVETA) || "Imagem", em: agora(),
    },
  }));
  const tirarDaGaveta = (sha) => mudarNaGaveta(sha, (r) => { const limpo = { ...r }; delete limpo.gaveta; return limpo; });
  /** `[{ sha256, tipo, nome, em, largura, altura, bytes, miniatura }]`, da mais nova para a mais velha. */
  const daGaveta = () => lendo(async (t) => (await lerTodos(t)).map(([sha, r]) => r?.gaveta && {
    sha256: sha, ...r.gaveta, largura: r.largura, altura: r.altura, bytes: r.bytes, miniatura: r.miniatura ?? sha,
  }).filter(Boolean).sort((a, b) => b.em - a.em), []);

  /** O encaixe das outras duas lojas: `indice` (T-10) e `exploracao` (T-17). O formato e o teto são de quem usa. */
  function loja(nome) {
    if (nome !== LOJAS.INDICE && nome !== LOJAS.EXPLORACAO) throw new Error(`Loja Desconhecida: ${nome}`);
    const escrevendo = (fazer) => adaptador.transacao([nome], "readwrite", fazer).then(
      () => ({ ok: true }),
      (e) => recusa(ehCota(e) ? "cota" : "indisponivel"),
    );
    const buscando = (fazer, padrao) => adaptador.transacao([nome], "readonly", fazer).catch(() => padrao);
    return {
      ler: (chave) => buscando(async (t) => (await t.ler(nome, chave)) ?? null, null),
      gravar: (chave, valor) => escrevendo((t) => t.gravar(nome, chave, valor)),
      apagar: (chave) => escrevendo((t) => t.apagar(nome, chave)),
      chaves: () => buscando((t) => t.chaves(nome), []),
    };
  }

  return {
    guardar, tem, registroDe, original, lerBloco, manifestos, faltando, listar, recolher, loja, cota, porNaGaveta, tirarDaGaveta, daGaveta,
    avisoDeCota: async () => (await cota())?.aviso ?? null,
  };
}

let doAparelho = null;
/** O depósito do site: um só por aba, e `lerBloco` dele é estável entre renders. */
export const depositoDoAparelho = () => (doAparelho ??= criarDepositoDeMidia());

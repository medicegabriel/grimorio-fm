/* A MÍDIA DA SALA no Cloudflare R2 e a faxina da fila de apagamento (VTT dos Encontros, T-33, 2026-12-09).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seção 4.10, com a decisão D-04 do autor (2026-12-08): Supabase Pro para os
   serviços, Cloudflare R2 para mapas e tokens, WebP e a mesma cota de 40 MB por Sala para todos.

   FOLHA, zero imports. O mesmo arquivo serve o aparelho (enviar e baixar) e o Worker da Cloudflare (atender
   o pedido e esvaziar a fila), e tudo o que fala com fora entra por parâmetro: o rpc do Supabase, o fetch, o
   vínculo do bucket R2 e a pergunta de autorização. Por isso o assert roda com adaptadores em memória e a
   prova no PGlite roda o atendimento de verdade contra o SQL de verdade.

   ⚠ QUEM DECIDE É O BANCO. O R2 não tem RLS: o Worker não guarda regra nenhuma, ele pergunta.
   - Leitura (GET /m/<caminho>): `public.midia_pode_ler` com o JWT de quem pediu, que é a
     `sala_interno.pode_ler_midia` da T-28 (o bloco só com a concessão na época atual, o bloco mascarado só à
     conta do caminho, o retrato com o token na vista agora, o material ao público). Cada pedido vai ao banco,
     sem cache na borda (`private, no-store`): Esconder no Mapa, a concessão que saiu e o membro removido
     valem no pedido seguinte, mesmo com o JWT antigo ainda válido.
   - Envio (PUT /m/<caminho>): só WebP (pela assinatura e pelos blocos, sem EXIF nem XMP), e só com a linha de `sala_midia` gravada por
     `registrar_midia` com o MESMO SHA-256, o MESMO tamanho e o tipo image/webp. Sem registro nada sobe.
   - A TRAVA DE CUSTO (2026-12-23): `midia_pode_enviar` COBRA cada envio (os tetos por arquivo, Sala, conta e site, em
     `sala_interno.tetos`), então ela é a ÚLTIMA pergunta, com o corpo já lido. Só o Worker a faz: ela pede o segredo dele
     (`SEGREDO_FAXINA`, 2026-12-24), senão a conta logada cobrava sem enviar arquivo. Depois dela só vêm o `head` e o `put`: nada que
     dependa de quem pediu pode ficar no meio, senão um envio segurado cairia no R2 depois da faxina. O Worker corta o corpo no
     tamanho máximo enquanto lê, e o arquivo igual ao que já está lá não é regravado.
   - Apagamento: o gatilho de horário do Worker pega `sala_interno.fila_apagar_midia` (sem chave estrangeira
     com `salas`), apaga pelo vínculo do bucket, CONFERE que sumiu e só então conclui. O que falha volta numa
     rodada seguinte. Não depende do criador: a fila nasce na recuperação, na varredura do fim da janela de
     14 dias e no gatilho de apagamento de `salas` (a conta apagada). Apagar a linha por SQL nunca apaga o
     arquivo: só esta faxina apaga.

   O token vai SÓ no cabeçalho Authorization, nunca no endereço. Para mostrar a imagem, a tela baixa com
   `baixarMidia` e faz um endereço de objeto (`URL.createObjectURL`), nunca `<img src>` direto no Worker.

   CAMINHOS. Os quatro de `sala_interno.ler_caminho` (salas.sql), na mesma ordem de teste, que `lerCaminho`
   espelha (a prova roda os mesmos casos nos dois):
     <sala>/<cena>/<piso>/<bloco>.webp                          bloco do mapa (0 a 63, 512 px)
     <sala>/vistas/<conta>/<cena>/<piso>/<bloco>-<máscara>.webp bloco da borda, modo Estrito
     <sala>/retratos/<sha256>.webp                              retrato de token
     <sala>/materiais/<sha256>.webp                             material */

/** Cópia de TETOS_SALA.midiaBytesPorSala (contrato-sala.js) e de tetos.midia_sala_bytes. O assert confere. É o teto do GRATUITO: a
 *  Sala de quem apoia tem o da faixa (sala_interno.apoio_faixas, salas.sql), e quem decide é sempre o banco. */
export const COTA_SALA_BYTES = 40 * 1024 * 1024;
/** Cópias de tetos.midia_arquivo_bytes (bloco, vista e retrato) e tetos.midia_material_bytes. O assert confere. Subir o teto só
 *  no banco não basta: o Worker corta aqui. */
export const TETO_ARQUIVO_BYTES = 512 * 1024;
export const TETO_MATERIAL_BYTES = 2 * 1024 * 1024;
/** Cópia de TETOS_SALA.diasGuardada (contrato-sala.js). O assert confere. */
export const DIAS_GUARDADA = 14;
export const TIPO_WEBP = "image/webp";
export const QUALIDADE_WEBP = 0.85; // a mesma dos blocos do depósito (T-09)
/** As qualidades seguintes, quando a imagem não cabe no teto do arquivo. */
export const QUALIDADES_MENORES = Object.freeze([0.7, 0.5, 0.3, 0.1]);
/** Um WebP parado tem até uns oito blocos. Milhares de blocos vazios só gastam o tempo do Worker. */
export const BLOCOS_DO_WEBP = 32;
export const LADO_DO_BLOCO = 512;
/** A Versão para Jogadores tem até 4096 px por lado. A numeração conserva oito blocos por linha. */
export const BLOCOS_POR_LINHA = 8;
export const indiceDoBloco = (coluna, linha) => linha * BLOCOS_POR_LINHA + coluna;
export const posicaoDoBloco = (bloco) => ({ coluna: bloco % BLOCOS_POR_LINHA, linha: Math.floor(bloco / BLOCOS_POR_LINHA) });
const LADO_PARA_JOGADORES = LADO_DO_BLOCO * BLOCOS_POR_LINHA;

/**
 * A grade dos blocos da Versão para Jogadores de um piso (Onda 7, T-56): a MESMA para a projeção (`canonico.blocos` de C-16,
 * que `gradeDeBlocos` de encontros/vtt/projecao.js usa tal como vem), para o corte que sobe ao Worker (`caminhoDoBloco`) e
 * para a remontagem da recuperação (`posicaoDoBloco` vezes 512 px da imagem reduzida).
 *
 * `mapa` é o mapa posto na cena (`{ x, y, largura, altura }`, px da cena) e `manifesto` o da imagem (`{ largura, altura,
 * niveis }`, px da imagem). O nível é o de `nivelDosJogadores` (encontros/vtt/telas/mapas.js, conferido no assert): o
 * primeiro que põe o lado maior em até 4096 px, sem passar do último nível da imagem. Devolve `{ x, y, pxPorBloco, nivel,
 * colunas, linhas }` com a origem e o lado do bloco em px da CENA (o mapa pode estar em escala diferente da imagem), ou null.
 * Imagem que não cabe em 8 por 8 blocos no nível dos jogadores (faltou nível reduzido) também é null: o índice passaria de 63.
 * Sem import: o Worker importa este arquivo.
 */
export function gradeDaMidia(mapa, manifesto) {
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  if (!mapa || !manifesto || !(manifesto.largura > 0) || !(manifesto.altura > 0) || !(mapa.largura > 0) || !Array.isArray(manifesto.niveis)
    || !manifesto.niveis.length) return null;
  const maior = Math.max(manifesto.largura, manifesto.altura);
  let nivel = 0;
  while (nivel < manifesto.niveis.length - 1 && Math.ceil(maior / 2 ** nivel) > LADO_PARA_JOGADORES) nivel++;
  const colunas = Math.ceil(Math.ceil(manifesto.largura / 2 ** nivel) / LADO_DO_BLOCO);
  const linhas = Math.ceil(Math.ceil(manifesto.altura / 2 ** nivel) / LADO_DO_BLOCO);
  if (colunas > BLOCOS_POR_LINHA || linhas > BLOCOS_POR_LINHA) return null;
  const escala = mapa.largura / manifesto.largura; // px da cena por px da imagem
  return {
    x: num(mapa.x) ? mapa.x : 0, y: num(mapa.y) ? mapa.y : 0, pxPorBloco: LADO_DO_BLOCO * 2 ** nivel * escala, nivel, colunas, linhas,
  };
}

/** O bloco que cobre um ponto da cena numa grade de `gradeDaMidia`, ou null fora dela. */
export function blocoDoPonto(grade, px, py) {
  if (!grade) return null;
  const coluna = Math.floor((px - grade.x) / grade.pxPorBloco);
  const linha = Math.floor((py - grade.y) / grade.pxPorBloco);
  if (coluna < 0 || linha < 0 || coluna >= grade.colunas || linha >= grade.linhas) return null;
  return indiceDoBloco(coluna, linha);
}
/** O prefixo do endereço do Worker. */
export const ROTA = "/m/";
/** O cabeçalho de cache de toda resposta com imagem: nada guardado na borda nem entre contas. */
export const SEM_CACHE = "private, no-store";
/** Quantas entradas da fila numa ida ao banco, quantas idas por rodada do gatilho de horário e quantas listagens por prefixo.
 *  Listar é operação paga do R2 (Classe A): 50 entradas, 4 listagens e 96 rodadas por dia são no máximo 595.200 em 31 dias. */
export const LOTE_DA_FAXINA = 50;
export const IDAS_POR_RODADA = 1;
export const VOLTAS_POR_PREFIXO = 4;

export const AVISOS_MIDIA_SALA = Object.freeze({
  // Os cinco seguintes são os textos de sala_interno.midia_recusa (salas.sql).
  SALA_SEM_ESPACO: "Sala Sem Espaço",
  CONTA_SEM_ESPACO: "Conta Sem Espaço",
  SITE_SEM_ESPACO: "Site Sem Espaço",
  LIMITE_DO_DIA: "Limite de Envios do Dia",
  IMAGEM_GRANDE: "Imagem Grande Demais",
  SEM_WEBP: "Navegador Sem WebP",
  IMAGEM_INVALIDA: "Imagem Inválida", // o mesmo de AVISO_IMAGEM_INVALIDA (contrato-midia.js)
  FALHA_NO_ENVIO: "Falha no Envio",
  SEM_ACESSO: "Sem Acesso à Imagem",
});
/** As recusas por teto: tentar de novo logo em seguida dá na mesma. */
export const RECUSAS_POR_TETO = Object.freeze(["SALA_SEM_ESPACO", "CONTA_SEM_ESPACO", "SITE_SEM_ESPACO", "LIMITE_DO_DIA", "IMAGEM_GRANDE"]
  .map((k) => AVISOS_MIDIA_SALA[k]));

/* ------------------------------------------------------------------ caminhos */

const UUID = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const ID = "([A-Za-z0-9_-]{1,100})";
const RE_RETRATO = new RegExp(`^${UUID}/retratos/([0-9a-f]{64})\\.webp$`);
const RE_MATERIAL = new RegExp(`^${UUID}/materiais/([0-9a-f]{64})\\.webp$`);
const RE_VISTA = new RegExp(`^${UUID}/vistas/${UUID}/${ID}/${ID}/([0-9]{1,2})-([0-9a-f]{8,64})\\.webp$`);
const RE_BLOCO = new RegExp(`^${UUID}/${ID}/${ID}/([0-9]{1,2})\\.webp$`);
const RE_UUID = new RegExp(`^${UUID}$`);
const RE_SHA = /^[0-9a-f]{64}$/;

/** O espelho de `sala_interno.ler_caminho`: o que o caminho é, ou null. */
export function lerCaminho(nome) {
  if (typeof nome !== "string" || nome.length > 600) return null;
  let v = RE_RETRATO.exec(nome);
  if (v) return { tipo: "retrato", sala: v[1], sha: v[2] };
  v = RE_MATERIAL.exec(nome);
  if (v) return { tipo: "material", sala: v[1], sha: v[2] };
  v = RE_VISTA.exec(nome);
  if (v && Number(v[5]) <= 63) return { tipo: "vista", sala: v[1], conta: v[2], cena: v[3], piso: v[4], bloco: Number(v[5]) };
  v = RE_BLOCO.exec(nome);
  if (v && Number(v[4]) <= 63) return { tipo: "bloco", sala: v[1], cena: v[2], piso: v[3], bloco: Number(v[4]) };
  return null;
}

/** O maior arquivo que o caminho aceita. */
export const tetoDoCaminho = (caminho) => (lerCaminho(caminho)?.tipo === "material" ? TETO_MATERIAL_BYTES : TETO_ARQUIVO_BYTES);

const conferido = (caminho) => (lerCaminho(caminho) ? caminho : null);
export const caminhoDoBloco = (sala, cena, piso, bloco) => conferido(`${sala}/${cena}/${piso}/${bloco}.webp`);
export const caminhoDaVista = (sala, conta, cena, piso, bloco, mascara) =>
  conferido(`${sala}/vistas/${conta}/${cena}/${piso}/${bloco}-${mascara}.webp`);
export const caminhoDoRetrato = (sala, sha) => conferido(`${sala}/retratos/${sha}.webp`);
export const caminhoDoMaterial = (sala, sha) => conferido(`${sala}/materiais/${sha}.webp`);
/** O prefixo de todos os arquivos de uma Sala, que a fila apaga de uma vez. */
export const prefixoDaSala = (sala) => (RE_UUID.test(sala ?? "") ? `${sala}/` : null);

/** O endereço do arquivo no Worker. O caminho aceito só tem letras, algarismos, `_`, `-`, `.` e `/`. */
export function urlDaMidia(base, caminho) {
  return `${String(base ?? "").replace(/\/+$/, "")}${ROTA}${caminho.split("/").map(encodeURIComponent).join("/")}`;
}

/* ------------------------------------------------------------------ bytes */

const comoBytes = (b) => (b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b)
  : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : null);

/** WebP inteiro: "RIFF", o tamanho do RIFF igual ao do arquivo menos 8, e "WEBP". */
export function ehWebp(bytes) {
  const b = comoBytes(bytes);
  if (!b || b.length < 12) return false;
  const ascii = (de, texto) => [...texto].every((c, i) => b[de + i] === c.charCodeAt(0));
  const tamanho = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) >>> 0;
  return ascii(0, "RIFF") && ascii(8, "WEBP") && tamanho === b.length - 8;
}

const lerU32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;

/** O WebP sem os blocos EXIF e XMP (onde moram o GPS e o aparelho da foto), com as marcas do VP8X apagadas e o
 *  tamanho do RIFF refeito. O resto (imagem, alfa, animação, perfil de cor) fica byte a byte. Devolve os mesmos
 *  bytes quando não há o que tirar, e null quando a estrutura dos blocos não fecha ou passa de `BLOCOS_DO_WEBP`. */
export function webpSemMetadados(bytes) {
  const b = comoBytes(bytes);
  if (!ehWebp(b)) return null;
  const partes = [];
  let tirou = false;
  let i = 12;
  let blocos = 0;
  while (i + 8 <= b.length) {
    if (++blocos > BLOCOS_DO_WEBP) return null;
    const tipo = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
    const tamanho = lerU32(b, i + 4);
    const semPreenchimento = i + 8 + tamanho;
    // O último bloco de tamanho ímpar às vezes vem sem o byte de preenchimento.
    const fim = semPreenchimento === b.length ? b.length : semPreenchimento + (tamanho & 1);
    if (fim > b.length) return null;
    if (tipo === "EXIF" || tipo === "XMP ") {
      tirou = true;
    } else {
      const pedaco = b.slice(i, fim);
      if (tipo === "VP8X" && tamanho >= 1 && pedaco[8] & 0x0c) {
        pedaco[8] &= ~0x0c;
        tirou = true;
      }
      partes.push(pedaco);
    }
    i = fim;
  }
  if (i !== b.length) return null;
  if (!tirou) return b;
  const total = 12 + partes.reduce((s, p) => s + p.length, 0);
  const saida = new Uint8Array(total);
  saida.set(b.subarray(0, 12));
  new DataView(saida.buffer).setUint32(4, total - 8, true);
  let pos = 12;
  for (const p of partes) { saida.set(p, pos); pos += p.length; }
  return saida;
}

/** WebP com a estrutura certa e sem EXIF nem XMP: o único que sobe ao R2. */
export const webpLimpo = (bytes) => { const l = webpSemMetadados(bytes); return !!l && l.length === comoBytes(bytes).length; };

export async function sha256Hex(bytes, subtle = globalThis.crypto?.subtle) {
  const resumo = new Uint8Array(await subtle.digest("SHA-256", comoBytes(bytes)));
  return [...resumo].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/* ------------------------------------------------------------------ o aparelho */

async function codificarNoNavegador(fonte, qualidade) {
  const imagem = await createImageBitmap(fonte);
  try {
    const tela = new OffscreenCanvas(imagem.width, imagem.height);
    tela.getContext("2d").drawImage(imagem, 0, 0);
    return await tela.convertToBlob({ type: TIPO_WEBP, quality: qualidade });
  } finally {
    imagem.close?.();
  }
}

/** Converte para WebP o que vai ao R2 (D-04), inclusive a imagem de um bloco só, e tira EXIF e XMP (o retrato
 *  que já chega em WebP pode trazer o GPS da foto). Navegador que devolve PNG quando se pede WebP (o Safari) é
 *  recusado: nada sobe com bytes que não são WebP num caminho `.webp`. Calcule o caminho e o SHA-256 DEPOIS.
 *  Decisão do autor (2026-12-09): no Safari basta o aviso Navegador Sem WebP, sem codificador em WebAssembly.
 *  `teto` é o maior arquivo aceito (`tetoDoCaminho`): a qualidade cai até caber, e o que não cabe nem assim é Imagem Grande Demais. */
export async function paraWebp(fonte, { codificar = codificarNoNavegador, qualidade = QUALIDADE_WEBP, teto = TETO_ARQUIVO_BYTES } = {}) {
  const proprios = comoBytes(fonte);
  const limpar = (bytes) => {
    const limpo = webpSemMetadados(bytes);
    return limpo ? { ok: true, bytes: limpo } : { ok: false, aviso: AVISOS_MIDIA_SALA.IMAGEM_INVALIDA };
  };
  if (proprios && ehWebp(proprios)) {
    const pronto = limpar(proprios);
    if (!pronto.ok || pronto.bytes.byteLength <= teto) return pronto;
  }
  for (const q of [qualidade, ...QUALIDADES_MENORES.filter((menor) => menor < qualidade)]) {
    const saida = await codificar(proprios ? new Blob([proprios]) : fonte, q);
    const bytes = comoBytes(saida instanceof Uint8Array || saida instanceof ArrayBuffer ? saida : await saida.arrayBuffer());
    if (!ehWebp(bytes)) return { ok: false, aviso: AVISOS_MIDIA_SALA.SEM_WEBP };
    const pronto = limpar(bytes);
    if (!pronto.ok || pronto.bytes.byteLength <= teto) return pronto;
  }
  return { ok: false, aviso: AVISOS_MIDIA_SALA.IMAGEM_GRANDE };
}

const recusa = (aviso, detalhe = null) => ({ ok: false, aviso, detalhe });

/** Registra (a cota) e sobe um arquivo WebP da Sala. `rpc(funcao, argumentos)` devolve `{ data, error }`,
 *  como o `supabase.rpc`. O `opId` repetido devolve o registro gravado (registrar_midia). */
export async function enviarMidia({ rpc, enviar = globalThis.fetch, base, token, sala, opId, caminho, bytes,
  largura = null, altura = null, subtle = globalThis.crypto?.subtle }) {
  const b = comoBytes(bytes);
  const c = lerCaminho(caminho);
  if (!c || c.sala !== sala || !b) return recusa(AVISOS_MIDIA_SALA.IMAGEM_INVALIDA);
  if (!ehWebp(b)) return recusa(AVISOS_MIDIA_SALA.SEM_WEBP);
  if (!webpLimpo(b)) return recusa(AVISOS_MIDIA_SALA.IMAGEM_INVALIDA);
  if (b.byteLength > tetoDoCaminho(caminho)) return recusa(AVISOS_MIDIA_SALA.IMAGEM_GRANDE);
  const sha = await sha256Hex(b, subtle);
  if ((c.tipo === "retrato" || c.tipo === "material") && c.sha !== sha) return recusa(AVISOS_MIDIA_SALA.IMAGEM_INVALIDA);
  const { error } = await rpc("registrar_midia", { p_sala: sala, p_op: opId, p_sha256: sha, p_tipo: TIPO_WEBP,
    p_bytes: b.byteLength, p_caminho: caminho, p_largura: largura, p_altura: altura });
  if (error) {
    const msg = error.message ?? String(error);
    return recusa(RECUSAS_POR_TETO.includes(msg) ? msg : AVISOS_MIDIA_SALA.FALHA_NO_ENVIO, msg);
  }
  let resposta;
  try {
    resposta = await enviar(urlDaMidia(base, caminho), { method: "PUT", body: b,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": TIPO_WEBP } });
  } catch (e) {
    return recusa(AVISOS_MIDIA_SALA.FALHA_NO_ENVIO, e?.message ?? String(e));
  }
  if (!resposta.ok) return recusa(resposta.status === 413 ? AVISOS_MIDIA_SALA.IMAGEM_GRANDE : AVISOS_MIDIA_SALA.FALHA_NO_ENVIO, resposta.status);
  return { ok: true, caminho, sha256: sha, bytes: b.byteLength };
}

/** Baixa um arquivo da Sala com o token no cabeçalho. Devolve o Blob, para `URL.createObjectURL`. */
export async function baixarMidia({ base, token, caminho, buscar = globalThis.fetch }) {
  if (!lerCaminho(caminho)) return recusa(AVISOS_MIDIA_SALA.IMAGEM_INVALIDA);
  let r;
  try {
    r = await buscar(urlDaMidia(base, caminho), { method: "GET", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
  } catch (e) {
    return recusa(AVISOS_MIDIA_SALA.SEM_ACESSO, e?.message ?? String(e));
  }
  if (!r.ok) return recusa(AVISOS_MIDIA_SALA.SEM_ACESSO, r.status);
  return { ok: true, blob: await r.blob() };
}

/** O arquivo registrado não está no R2. Só o 404 diz isso: sem rede, sem acesso e com o Worker fora a resposta é não. O
 *  corpo do que existe é largado sem baixar. */
export async function faltaNoWorker({ base, token, caminho, buscar = globalThis.fetch }) {
  if (!base || !lerCaminho(caminho)) return false;
  try {
    const r = await buscar(urlDaMidia(base, caminho), { method: "GET", headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    await r.body?.cancel();
    return r.status === 404;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ o Worker: atender o pedido */

const RE_TOKEN = /^[A-Za-z0-9._~+/=-]{1,8192}$/;

function tokenDoPedido(pedido) {
  const m = /^Bearer (.+)$/.exec(pedido.headers.get("Authorization") ?? "");
  return m && RE_TOKEN.test(m[1]) ? m[1] : null;
}

function cabecalhosCors(pedido, origens) {
  const origem = pedido.headers.get("Origin");
  if (!origem) return { permitida: true, cabecalhos: {} };
  if (!origens.includes(origem)) return { permitida: false, cabecalhos: { Vary: "Origin" } };
  return { permitida: true, cabecalhos: { "Access-Control-Allow-Origin": origem, Vary: "Origin",
    "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Max-Age": "600" } };
}

/** O caminho do endereço, ou null. Nada de `%` nem `..`: o caminho aceito nunca precisa. */
export function caminhoDoEndereco(endereco) {
  let caminho;
  try {
    const { pathname } = new URL(endereco);
    if (!pathname.startsWith(ROTA) || pathname.includes("%")) return null;
    caminho = pathname.slice(ROTA.length);
  } catch {
    return null;
  }
  return lerCaminho(caminho) ? caminho : null;
}

/** O corpo do pedido até `teto` bytes, ou null quando passa: o que excede não é lido. */
async function lerAte(pedido, teto) {
  const leitor = pedido.body?.getReader();
  if (!leitor) return new Uint8Array(0);
  const partes = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > teto) {
      leitor.cancel().catch(() => {});
      return null;
    }
    partes.push(value);
  }
  const saida = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) { saida.set(p, pos); pos += p.byteLength; }
  return saida;
}

/** Atende GET, PUT e OPTIONS em /m/<caminho>. `autorizar.podeLer(caminho, token)` e
 *  `autorizar.podeEnviar(caminho, sha256, bytes, token)` são a pergunta ao banco. Erro do banco dá 503, e a
 *  dúvida nunca vira acesso. `autorizar.podeComecar(caminho, token)` é a pergunta barata antes de ler o corpo: só poupa
 *  trabalho, quem autoriza e cobra é `podeEnviar`. */
export async function atenderPedido(pedido, { r2, autorizar, origens = [] }) {
  const cors = cabecalhosCors(pedido, origens);
  const responder = (status, corpo = null, extra = {}) =>
    new Response(corpo, { status, headers: { ...cors.cabecalhos, "Cache-Control": SEM_CACHE, "X-Content-Type-Options": "nosniff", ...extra } });
  if (!cors.permitida) return responder(403);
  if (pedido.method === "OPTIONS") return responder(204);
  if (pedido.method !== "GET" && pedido.method !== "PUT") return responder(405, null, { Allow: "GET, PUT, OPTIONS" });
  const caminho = caminhoDoEndereco(pedido.url);
  if (!caminho) return responder(404);
  const token = tokenDoPedido(pedido);
  if (!token) return responder(401);
  try {
    if (pedido.method === "GET") {
      if ((await autorizar.podeLer(caminho, token)) !== true) return responder(403);
      const objeto = await r2.get(caminho);
      if (!objeto) return responder(404);
      return responder(200, objeto.body, { "Content-Type": TIPO_WEBP });
    }
    const declarado = Number(pedido.headers.get("Content-Length") ?? 0);
    const teto = tetoDoCaminho(caminho);
    if (declarado > teto) return responder(413);
    if (autorizar.podeComecar && (await autorizar.podeComecar(caminho, token)) !== true) return responder(403);
    const bytes = await lerAte(pedido, teto);
    if (!bytes) return responder(413);
    if (!webpLimpo(bytes)) return responder(415);
    const sha = await sha256Hex(bytes);
    if ((await autorizar.podeEnviar(caminho, sha, bytes.byteLength, token)) !== true) return responder(403);
    // Daqui ao put, nada que dependa de quem pediu (ver o cabeçalho). O head é Classe B, dez vezes mais barato que gravar.
    const atual = await r2.head(caminho);
    if (atual?.customMetadata?.sha256 === sha && atual.size === bytes.byteLength) return responder(201);
    await r2.put(caminho, bytes, { httpMetadata: { contentType: TIPO_WEBP, cacheControl: SEM_CACHE }, customMetadata: { sha256: sha } });
    return responder(201);
  } catch {
    return responder(503);
  }
}

/* ------------------------------------------------------------------ o Worker: a faxina da fila */

/** A entrada que a faxina aceita apagar: o arquivo de um caminho aceito daquela Sala, ou o prefixo exato
 *  `<sala>/`. Qualquer outra coisa é recusada sem apagar nada. */
export function alvoDaEntrada(e) {
  if (!e || !Number.isSafeInteger(Number(e.id)) || !RE_UUID.test(e.sala_id ?? "")) return null;
  if (e.tipo === "arquivo") {
    const c = lerCaminho(e.caminho);
    return c && c.sala === e.sala_id ? { tipo: "arquivo", caminho: e.caminho } : null;
  }
  if (e.tipo === "prefixo") return e.caminho === prefixoDaSala(e.sala_id) ? { tipo: "prefixo", caminho: e.caminho } : null;
  return null;
}

/** Devolve true quando a listagem voltou vazia, que é a conferência de que sumiu. */
async function apagarPrefixo(r2, prefixo) {
  // Lista do começo a cada volta (o que foi apagado some da lista). Com 2.000 arquivos por Sala bastam três voltas. Os 3.000 da faixa
  // de apoio usam as quatro, sem folga: é por isso que o banco não aceita faixa maior. O teto evita laço sem fim se o bucket não
  // apagar: a entrada falha e volta numa rodada seguinte.
  for (let volta = 0; volta < VOLTAS_POR_PREFIXO; volta++) {
    const pagina = await r2.list({ prefix: prefixo, limit: 1000 });
    const chaves = (pagina?.objects ?? []).map((o) => o.key).filter((k) => typeof k === "string" && k.startsWith(prefixo));
    if (!chaves.length) return true;
    await r2.delete(chaves);
  }
  return false;
}

/** Uma ida: pega até `limite` entradas, apaga cada uma no R2, confere que sumiu e conclui. `fila.pegar(limite)`
 *  e `fila.concluir(feitos, falhas)` são as RPCs midia_fila_pegar e midia_fila_concluir. */
export async function esvaziarFila({ r2, fila, limite = LOTE_DA_FAXINA }) {
  const entradas = (await fila.pegar(limite)) ?? [];
  const feitos = [];
  const falhas = [];
  for (const e of entradas) {
    const alvo = alvoDaEntrada(e);
    try {
      if (!alvo) throw new Error("Caminho Inválido");
      if (alvo.tipo === "arquivo") {
        await r2.delete(alvo.caminho);
        if (await r2.head(alvo.caminho)) throw new Error("Arquivo Ainda Existe");
      } else if (!(await apagarPrefixo(r2, alvo.caminho))) throw new Error("Arquivo Ainda Existe");
      feitos.push(Number(e.id));
    } catch (erro) {
      falhas.push({ id: Number(e?.id), erro: String(erro?.message ?? erro).slice(0, 200) });
    }
  }
  if (feitos.length || falhas.length) await fila.concluir(feitos, falhas.filter((f) => Number.isSafeInteger(f.id)));
  return { lidas: entradas.length, feitos, falhas };
}

/** Uma rodada do gatilho de horário: idas seguidas enquanto a fila vier cheia, até `IDAS_POR_RODADA`. */
export async function rodadaDaFaxina({ r2, fila, limite = LOTE_DA_FAXINA, idas = IDAS_POR_RODADA }) {
  const total = { lidas: 0, feitos: [], falhas: [] };
  for (let i = 0; i < idas; i++) {
    const r = await esvaziarFila({ r2, fila, limite });
    total.lidas += r.lidas;
    total.feitos.push(...r.feitos);
    total.falhas.push(...r.falhas);
    if (r.lidas < limite) break;
  }
  return total;
}

/* ------------------------------------------------------------------ o Worker: a ponte com o Supabase */

const chamarRpc = ({ url, chaveAnon, buscar }, funcao, argumentos, token) =>
  buscar(`${String(url).replace(/\/+$/, "")}/rest/v1/rpc/${funcao}`, { method: "POST",
    headers: { apikey: chaveAnon, Authorization: `Bearer ${token ?? chaveAnon}`, "Content-Type": "application/json" },
    body: JSON.stringify(argumentos) });

/** A pergunta de autorização pelo PostgREST, com o JWT de quem pediu. JWT recusado (401 ou 403) é "não". O `segredo` do
 *  Worker vai só na que cobra o envio: sem ele, ou com o errado, o banco recusa e o pedido vira 503. */
export function autorizarPeloSupabase({ url, chaveAnon, segredo, buscar = globalThis.fetch }) {
  const perguntar = async (funcao, argumentos, token) => {
    const r = await chamarRpc({ url, chaveAnon, buscar }, funcao, argumentos, token);
    if (r.status === 401 || r.status === 403) return false;
    if (!r.ok) throw new Error(`Supabase ${r.status}`);
    return (await r.json()) === true;
  };
  return {
    podeLer: (caminho, token) => perguntar("midia_pode_ler", { p_caminho: caminho }, token),
    podeComecar: (caminho, token) => perguntar("midia_pode_comecar", { p_caminho: caminho }, token),
    podeEnviar: (caminho, sha, bytes, token) =>
      perguntar("midia_pode_enviar", { p_caminho: caminho, p_sha256: sha, p_bytes: bytes, p_segredo: segredo }, token),
  };
}

/** A fila pelo PostgREST, com a chave anon e o segredo da faxina (o banco guarda só o SHA-256 dele). */
export function filaPeloSupabase({ url, chaveAnon, segredo, buscar = globalThis.fetch }) {
  const chamar = async (funcao, argumentos) => {
    const r = await chamarRpc({ url, chaveAnon, buscar }, funcao, argumentos, null);
    if (!r.ok) throw new Error(`Supabase ${r.status}`);
    return r.json();
  };
  return {
    pegar: (limite) => chamar("midia_fila_pegar", { p_segredo: segredo, p_limite: limite }),
    concluir: (feitos, falhas) => chamar("midia_fila_concluir", { p_segredo: segredo, p_feitos: feitos, p_falhas: falhas }),
  };
}

/** O Worker inteiro. `env`: MIDIA (o vínculo do bucket R2), SUPABASE_URL, SUPABASE_ANON_KEY, SEGREDO_FAXINA
 *  (segredo do Worker) e ORIGENS (os endereços do site, separados por vírgula). */
export function criarWorker() {
  const origensDe = (env) => String(env.ORIGENS ?? "").split(",").map((o) => o.trim()).filter(Boolean);
  return {
    fetch: (pedido, env) => atenderPedido(pedido, { r2: env.MIDIA, origens: origensDe(env),
      autorizar: autorizarPeloSupabase({ url: env.SUPABASE_URL, chaveAnon: env.SUPABASE_ANON_KEY, segredo: env.SEGREDO_FAXINA }) }),
    scheduled: (_evento, env, ctx) => ctx.waitUntil(rodadaDaFaxina({ r2: env.MIDIA,
      fila: filaPeloSupabase({ url: env.SUPABASE_URL, chaveAnon: env.SUPABASE_ANON_KEY, segredo: env.SEGREDO_FAXINA }) })),
  };
}

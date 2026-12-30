/* A mídia da Sala no Cloudflare R2 e a faxina da fila (VTT dos Encontros, T-33, 2026-12-09).

   O src/nuvem/sala-midia.js serve o aparelho e o Worker, e tudo o que fala com fora entra por parâmetro. Este assert
   roda com adaptadores em memória: a forma do módulo (FOLHA, sem U+2014), as cópias contra contrato-sala.js e
   salas.sql, os caminhos, a assinatura WebP, a conversão, o atendimento (a dúvida nunca vira acesso), a faxina (só
   conclui o que conferiu, nunca apaga entrada estranha) e a ponte com o PostgREST. O SQL de verdade, com o mesmo
   atendimento, é provado no PGlite por supabase/prova-midia-pglite.mjs (fora do lançador, precisa do PGlite). */

import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const M = await import(new URL("../src/nuvem/sala-midia.js", import.meta.url).href);
const C = await import(new URL("../src/systems/afty/encontros/vtt/contrato-sala.js", import.meta.url).href);
const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const texto = ler("../src/nuvem/sala-midia.js");
const sql = ler("../supabase/salas.sql");

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const erroDe = async (p) => { try { await p; return null; } catch (e) { return e.message; } };

/* ---------------------------------------------------------------- a forma e as cópias */

t("FOLHA: zero imports", /^\s*import\s/m.test(texto) || /\bimport\(/.test(texto), false);
t("sem U+2014", texto.includes("\u2014"), false);
t("a cota é a de contrato-sala.js", M.COTA_SALA_BYTES, C.TETOS_SALA.midiaBytesPorSala);
t("a janela é a de contrato-sala.js", M.DIAS_GUARDADA, C.TETOS_SALA.diasGuardada);
const tetoDoSql = (col) => Number(new RegExp(`add column if not exists ${col} \\w+ not null default (\\d+)`).exec(sql)?.[1]);
t("os tetos são os do salas.sql", [tetoDoSql("midia_sala_bytes"), tetoDoSql("midia_arquivo_bytes"), tetoDoSql("midia_material_bytes")],
  [M.COTA_SALA_BYTES, M.TETO_ARQUIVO_BYTES, M.TETO_MATERIAL_BYTES]);
t("as partes do caminho são as de ler_caminho", [sql.includes("u constant text := '([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})';"),
  sql.includes("i constant text := '([A-Za-z0-9_-]{1,100})';"), sql.includes("char_length(p_nome) > 600")], [true, true, true]);
t("as recusas por teto são os textos de midia_recusa", M.RECUSAS_POR_TETO.map((a) => sql.includes(`return '${a}';`)), Array(5).fill(true));
{ // O custo no pior mês (docs/nuvem-supabase.md, "Travas de custo"): mudar um destes números pede refazer a conta.
  const dias = 31;
  const classeA = tetoDoSql("midia_envios_global_dia") * dias + M.LOTE_DA_FAXINA * M.IDAS_POR_RODADA * M.VOLTAS_POR_PREFIXO * 96 * dias;
  const custo = Math.max(0, tetoDoSql("midia_global_bytes") / 1e9 - 10) * 0.015 * (dias / 30) * 1.2 + Math.ceil(Math.max(0, classeA - 1e6) / 1e6) * 4.5;
  t("o pior mês fica abaixo de 10 dólares", [classeA, custo < 10], [1525200, true]);
}
t("avisos sem ponto e vírgula e em Title Case", Object.values(M.AVISOS_MIDIA_SALA).every((a) => !a.includes(";")
  && a.split(" ").every((p) => ["à", "de", "do", "da", "no", "na"].includes(p) || /^[A-ZÀ-Ú]/.test(p))), true);

/* ---------------------------------------------------------------- caminhos */

const S = "11111111-2222-4333-8444-555555555555";
const CONTA = "00000000-0000-4000-8000-0000000000b1";
const SHA = "a".repeat(64);
t("bloco", M.lerCaminho(`${S}/c1/p1/7.webp`), { tipo: "bloco", sala: S, cena: "c1", piso: "p1", bloco: 7 });
t("bloco 63 e 64", [!!M.lerCaminho(`${S}/c/p/63.webp`), M.lerCaminho(`${S}/c/p/64.webp`)], [true, null]);
t("vista", M.lerCaminho(`${S}/vistas/${CONTA}/c1/p1/2-deadbeef.webp`), { tipo: "vista", sala: S, conta: CONTA, cena: "c1", piso: "p1", bloco: 2 });
t("retrato e material", [M.lerCaminho(`${S}/retratos/${SHA}.webp`), M.lerCaminho(`${S}/materiais/${SHA}.webp`)],
  [{ tipo: "retrato", sala: S, sha: SHA }, { tipo: "material", sala: S, sha: SHA }]);
t("recusas", [`${S}/c/p/1.png`, `../${S}/c/p/1.webp`, `${S}/c/p/1.webp\n`, "ABCDEF01-2222-4333-8444-555555555555/c/p/1.webp", `${S}/retratos/${"A".repeat(64)}.webp`,
  `${S}/c 1/p/1.webp`, `${S}/c/${"p".repeat(600)}/1.webp`, 7, null, ""].map((c) => M.lerCaminho(c)), Array(10).fill(null));
t("os construtores recusam o que o SQL recusa", [M.caminhoDoBloco(S, "c", "p", 64), M.caminhoDoRetrato(S, "x"), M.caminhoDaVista(S, "x", "c", "p", 1, "deadbeef"),
  M.caminhoDoMaterial("nao-e-uuid", SHA)], [null, null, null, null]);
t("prefixo da Sala", [M.prefixoDaSala(S), M.prefixoDaSala("../"), M.prefixoDaSala(undefined)], [`${S}/`, null, null]);
t("o endereço e a volta", M.caminhoDoEndereco(M.urlDaMidia("https://m.exemplo/", `${S}/c1/p1/7.webp`)), `${S}/c1/p1/7.webp`);
t("o endereço com % ou fora da rota", [M.caminhoDoEndereco(`https://m.exemplo/m/${S}/c1/p1/7%2ewebp`), M.caminhoDoEndereco(`https://m.exemplo/x/${S}/c1/p1/7.webp`),
  M.caminhoDoEndereco("lixo")], [null, null, null]);

/* ---------------------------------------------------------------- bytes */

function webp(n, semente = 1) {
  const b = new Uint8Array(Math.max(n, 20));
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(b.buffer).setUint32(4, b.length - 8, true);
  b.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c], 8);
  new DataView(b.buffer).setUint32(16, b.length - 20, true); // um bloco VP8L com o resto
  for (let i = 20; i < b.length; i++) b[i] = (i * 31 + semente) & 255;
  return b;
}
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2, 3, 4]);
const truncado = webp(100).slice(0, 90);
t("WebP pela assinatura e pelo tamanho do RIFF", [M.ehWebp(webp(100)), M.ehWebp(webp(100).buffer), M.ehWebp(PNG), M.ehWebp(truncado), M.ehWebp(null), M.ehWebp(new Uint8Array(4))],
  [true, true, false, false, false, false]);
t("SHA-256 de abc", await M.sha256Hex(new TextEncoder().encode("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");

t("paraWebp: o que já é WebP passa como veio", (await M.paraWebp(webp(50), { codificar: () => { throw new Error("não devia codificar"); } })).ok, true);
t("paraWebp: navegador que devolve PNG é recusado", await M.paraWebp(PNG, { codificar: async () => new Blob([PNG]) }), { ok: false, aviso: "Navegador Sem WebP" });
const conv = await M.paraWebp(new Blob([PNG]), { codificar: async (_f, q) => (q === M.QUALIDADE_WEBP ? new Blob([webp(60)]) : new Blob([PNG])) });
t("paraWebp: converte com a qualidade dos blocos", [conv.ok, conv.bytes?.length], [true, 60]);

// Um WebP com VP8X (marcas de EXIF e XMP ligadas), a imagem, um EXIF de 5 bytes (ímpar, com preenchimento) e um XMP.
const bloco = (tipo, dados) => {
  const pad = dados.length & 1;
  const b = new Uint8Array(8 + dados.length + pad);
  b.set([...tipo].map((c) => c.charCodeAt(0)), 0);
  new DataView(b.buffer).setUint32(4, dados.length, true);
  b.set(dados, 8);
  return b;
};
const montar = (...blocos) => {
  const corpo = blocos.reduce((s, x) => s + x.length, 0);
  const b = new Uint8Array(12 + corpo);
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(b.buffer).setUint32(4, 4 + corpo, true);
  b.set([0x57, 0x45, 0x42, 0x50], 8);
  let p = 12;
  for (const x of blocos) { b.set(x, p); p += x.length; }
  return b;
};
const VP8X = bloco("VP8X", [0x0c | 0x10, 0, 0, 0, 9, 0, 0, 9, 0, 0]);
const IMG = bloco("VP8L", [1, 2, 3, 4, 5, 6]);
const COM_GPS = montar(VP8X, IMG, bloco("EXIF", [0x47, 0x50, 0x53, 0x21, 0x21]), bloco("XMP ", [1, 2, 3, 4]));
const limpo = M.webpSemMetadados(COM_GPS);
const tem = (b, txt) => Buffer.from(b).includes(Buffer.from(txt));
t("EXIF e XMP saem, a imagem e o alfa ficam, o RIFF fecha", [M.ehWebp(COM_GPS), tem(COM_GPS, "EXIF"), M.ehWebp(limpo), tem(limpo, "EXIF"), tem(limpo, "XMP "),
  limpo[20] & 0x0c, limpo[20] & 0x10, Buffer.from(limpo.subarray(30)).equals(Buffer.from(IMG))], [true, true, true, false, false, 0, 0x10, true]);
t("sem metadados, os mesmos bytes", M.webpSemMetadados(montar(IMG)).length, montar(IMG).length);
t("milhares de blocos vazios não passam", [M.webpSemMetadados(montar(IMG, ...Array(M.BLOCOS_DO_WEBP).fill(bloco("ABCD", [])))),
  M.webpSemMetadados(montar(IMG, ...Array(M.BLOCOS_DO_WEBP - 1).fill(bloco("ABCD", [])))) !== null], [null, true]);
{ // A qualidade cai até caber no teto, e o que não cabe nunca sai grande.
  const usadas = [];
  const pesada = (passo) => async (_f, q) => { usadas.push(q); return new Blob([webp(Math.round(q * passo))]); };
  const r = await M.paraWebp(new Blob([PNG]), { codificar: pesada(1000), teto: 600 });
  t("paraWebp: baixa a qualidade até caber", [r.ok, r.bytes?.length, usadas], [true, 500, [0.85, 0.7, 0.5]]);
  t("paraWebp: nem a menor cabe", await M.paraWebp(new Blob([PNG]), { codificar: pesada(10000), teto: 600 }), { ok: false, aviso: "Imagem Grande Demais" });
  t("paraWebp: o WebP grande é reconvertido", (await M.paraWebp(webp(900), { codificar: pesada(1000), teto: 600 })).bytes.length, 500);
}
t("o teto de cada caminho", [`${"1".repeat(8)}-2222-4333-8444-555555555555/materiais/${"a".repeat(64)}.webp`, `${"1".repeat(8)}-2222-4333-8444-555555555555/c/p/1.webp`, "lixo"].map(M.tetoDoCaminho),
  [2097152, 524288, 524288]);
t("bloco que passa do fim não é WebP aceito", M.webpSemMetadados((() => { const b = montar(IMG); new DataView(b.buffer).setUint32(16, 999, true); return b; })()), null);
t("só o limpo sobe", [M.webpLimpo(COM_GPS), M.webpLimpo(limpo), M.webpLimpo(PNG)], [false, true, false]);
t("paraWebp tira o GPS do retrato que já é WebP", tem((await M.paraWebp(COM_GPS)).bytes, "EXIF"), false);

/* ---------------------------------------------------------------- o atendimento */

function r2EmMemoria() {
  const objetos = new Map();
  const metas = new Map();
  return {
    objetos, gravacoes: 0,
    async get(k) { const o = objetos.get(k); return o ? { body: o } : null; },
    async head(k) { return objetos.has(k) ? { size: objetos.get(k).length, customMetadata: metas.get(k) } : null; },
    async put(k, b, o) { this.gravacoes++; objetos.set(k, new Uint8Array(b)); metas.set(k, o?.customMetadata); },
    async delete(k) { for (const c of Array.isArray(k) ? k : [k]) objetos.delete(c); },
    async list({ prefix = "", limit = 1000 } = {}) {
      const chaves = [...objetos.keys()].filter((c) => c.startsWith(prefix)).sort().slice(0, Math.min(limit, 2));
      return { objects: chaves.map((key) => ({ key })) };
    },
  };
}
const CAM = `${S}/c1/p1/0.webp`;
const B = webp(300);
const SHA_B = createHash("sha256").update(B).digest("hex");
const perguntas = [];
const autorizar = (resposta) => ({
  podeLer: async (c, tok) => { perguntas.push(["ler", c, tok]); if (resposta instanceof Error) throw resposta; return resposta; },
  podeEnviar: async (c, s, n, tok) => { perguntas.push(["enviar", c, s, n, tok]); if (resposta instanceof Error) throw resposta; return resposta; },
});
const pedido = (metodo, { tok = "jwt.de.teste", corpo, origem, url = M.urlDaMidia("https://m.exemplo", CAM), extra = {} } = {}) =>
  new Request(url, { method: metodo, body: corpo, headers: { ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...(origem ? { Origin: origem } : {}), ...extra } });
let r2 = r2EmMemoria();
const atender = (p, resp, origens = ["https://site.exemplo"]) => M.atenderPedido(p, { r2, autorizar: autorizar(resp), origens });

t("PUT autorizado sobe, e a pergunta leva o sha e o tamanho dos bytes recebidos", [(await atender(pedido("PUT", { corpo: B }), true)).status, perguntas.at(-1)],
  [201, ["enviar", CAM, SHA_B, B.length, "jwt.de.teste"]]);
t("o mesmo arquivo de novo: 201 sem regravar, e a pergunta que cobra é feita do mesmo jeito", [(await atender(pedido("PUT", { corpo: B }), true)).status, r2.gravacoes, perguntas.length], [201, 1, 2]);
t("outro conteúdo no caminho regrava", [(await atender(pedido("PUT", { corpo: webp(300, 9) }), true)).status, r2.gravacoes, (await atender(pedido("PUT", { corpo: B }), true)).status, r2.gravacoes], [201, 2, 201, 3]);
{ // O corpo só é lido depois da pergunta barata, e nunca além do teto.
  const contado = (total, passo = 65536) => { let lidos = 0; return { lidos: () => lidos, corpo: new ReadableStream({ pull(c) { if (lidos >= total) c.close(); else { lidos += passo; c.enqueue(new Uint8Array(passo)); } } }, { highWaterMark: 0 }) }; };
  const mandar = (corpo, autorizacao) => M.atenderPedido(new Request(M.urlDaMidia("https://m.exemplo", CAM), { method: "PUT", body: corpo, duplex: "half", headers: { Authorization: "Bearer j" } }), { r2, autorizar: autorizacao });
  const semPermissao = contado(10e6);
  t("sem permissão, 403 sem ler o corpo nem cobrar", [(await mandar(semPermissao.corpo, { podeComecar: async () => false, podeEnviar: async () => { throw new Error("não devia"); } })).status, semPermissao.lidos()], [403, 0]);
  const enorme = contado(1e9);
  t("sem Content-Length, corta no teto", [(await mandar(enorme.corpo, { podeComecar: async () => true, podeEnviar: async () => true })).status, enorme.lidos() <= M.TETO_ARQUIVO_BYTES + 65536], [413, true]);
  t("o Worker publicado faz a pergunta barata", typeof M.autorizarPeloSupabase({ url: "https://p", chaveAnon: "k" }).podeComecar, "function");
}
t("PUT com EXIF: 415, mesmo autorizado", (await atender(pedido("PUT", { corpo: COM_GPS }), true)).status, 415);
t("enviarMidia com EXIF não sai do aparelho", (await M.enviarMidia({ rpc: async () => ({ error: null }), enviar: async () => new Response(null, { status: 201 }),
  base: "x", token: "j", sala: S, opId: "o", caminho: CAM, bytes: COM_GPS })).aviso, "Imagem Inválida");
t("GET autorizado devolve os bytes", Buffer.from(await (await atender(pedido("GET"), true)).arrayBuffer()).equals(Buffer.from(B)), true);
t("só true autoriza (\"true\" e 1 não)", [(await atender(pedido("GET"), "true")).status, (await atender(pedido("GET"), 1)).status], [403, 403]);
t("erro do banco é 503, nunca acesso", [(await atender(pedido("GET"), new Error("caiu"))).status, (await atender(pedido("PUT", { corpo: B }), new Error("caiu"))).status], [503, 503]);
const nPerguntas = perguntas.length;
t("sem token e token estranho: 401 sem perguntar", [(await atender(pedido("GET", { tok: null }), true)).status,
  (await atender(pedido("GET", { tok: "a b" }), true)).status, perguntas.length === nPerguntas], [401, 401, true]);
t("PUT que não é WebP: 415 sem perguntar", [(await atender(pedido("PUT", { corpo: PNG }), true)).status, perguntas.length === nPerguntas], [415, true]);
t("PUT acima da cota pelo cabeçalho: 413", (await atender(pedido("PUT", { corpo: B, extra: { "Content-Length": String(M.TETO_ARQUIVO_BYTES + 1) } }), true)).status, 413);
t("caminho inválido: 404", (await atender(pedido("GET", { url: `https://m.exemplo/m/${S}/c1/p1/99.webp` }), true)).status, 404);
t("origem de fora: 403, e a do site leva CORS", [(await atender(pedido("GET", { origem: "https://mal.exemplo" }), true)).status,
  (await atender(pedido("GET", { origem: "https://site.exemplo" }), true)).headers.get("access-control-allow-origin")], [403, "https://site.exemplo"]);
t("toda resposta sai sem cache", [(await atender(pedido("GET"), true)).headers.get("cache-control"), (await atender(pedido("GET"), false)).headers.get("cache-control")],
  ["private, no-store", "private, no-store"]);
t("objeto ausente para quem pode: 404", (r2.objetos.clear(), (await atender(pedido("GET"), true)).status), 404);

/* ---------------------------------------------------------------- a faxina */

const filaDe = (entradas) => {
  const concluidas = [];
  return { concluidas, pegar: async () => entradas.splice(0), concluir: async (feitos, falhas) => { concluidas.push({ feitos, falhas }); } };
};
r2 = r2EmMemoria();
for (let i = 0; i < 5; i++) r2.objetos.set(`${S}/c1/p1/${i}.webp`, B);
r2.objetos.set(`${S}0/c1/p1/0.webp`, B); // começa com o texto da Sala, mas não é dela
const OUTRA = "99999999-2222-4333-8444-555555555555";
r2.objetos.set(`${OUTRA}/c1/p1/0.webp`, B);
const f1 = filaDe([{ id: 1, sala_id: S, caminho: `${S}/`, tipo: "prefixo" }, { id: 2, sala_id: S, caminho: `${S}/c1/p1/0.webp`, tipo: "arquivo" }]);
const r1 = await M.esvaziarFila({ r2, fila: f1 });
t("o prefixo apaga em várias páginas e o arquivo já apagado conta como feito", [r1.feitos, r1.falhas, [...r2.objetos.keys()].sort()],
  [[1, 2], [], [`${S}0/c1/p1/0.webp`, `${OUTRA}/c1/p1/0.webp`].sort()]);
t("conclui numa chamada só", f1.concluidas, [{ feitos: [1, 2], falhas: [] }]);
const estranhas = filaDe([{ id: 3, sala_id: S, caminho: `${OUTRA}/c1/p1/0.webp`, tipo: "arquivo" }, { id: 4, sala_id: S, caminho: "", tipo: "prefixo" },
  { id: 5, sala_id: S, caminho: `${S}`, tipo: "prefixo" }, { id: 6, sala_id: "x", caminho: "x/", tipo: "prefixo" }, { id: 7, sala_id: S, caminho: `${S}/`, tipo: "tudo" }]);
const r2e = await M.esvaziarFila({ r2, fila: estranhas });
t("entrada estranha nunca apaga", [r2e.feitos, r2e.falhas.map((f) => f.erro), r2.objetos.size], [[], Array(5).fill("Caminho Inválido"), 2]);
r2.objetos.set(`${S}/c1/p1/9.webp`, B);
const calado = { ...r2, delete: async () => {} };
const r3 = await M.esvaziarFila({ r2: calado, fila: filaDe([{ id: 8, sala_id: S, caminho: `${S}/c1/p1/9.webp`, tipo: "arquivo" }, { id: 9, sala_id: S, caminho: `${S}/`, tipo: "prefixo" }]) });
t("R2 que não apaga: nada é concluído", [r3.feitos, r3.falhas.map((f) => f.erro)], [[], ["Arquivo Ainda Existe", "Arquivo Ainda Existe"]]);
const vazia = filaDe([]);
t("fila vazia não chama concluir", [(await M.esvaziarFila({ r2, fila: vazia })).lidas, vazia.concluidas.length], [0, 0]);
let idas = 0;
const cheia = { pegar: async (n) => { idas++; return Array.from({ length: n }, (_, i) => ({ id: idas * 1000 + i, sala_id: S, caminho: `${S}/c1/p1/1.webp`, tipo: "arquivo" })); },
  concluir: async () => {} };
t("a rodada para no teto de idas", [(await M.rodadaDaFaxina({ r2, fila: cheia, limite: 3, idas: 4 })).lidas, idas], [12, 4]);
t("a pegada que falha propaga (a rodada seguinte tenta de novo)", await erroDe(M.esvaziarFila({ r2, fila: { pegar: async () => { throw new Error("Sem Permissão"); } } })), "Sem Permissão");

/* A Sala de quem apoia chega a 3000 arquivos (sala_interno.apoio_faixas), e o R2 lista de mil em mil. Com um a mais a rodada
   apaga tudo mas não confirma, e a entrada volta depois. */
for (const [arquivos, esperado] of [[3000, [1, 0, 0]], [3001, [0, 1, 0]]]) {
  const objetos = new Set(Array.from({ length: arquivos }, (_, i) => `${S}/c1/p1/${i}.webp`));
  const grande = {
    head: async (k) => (objetos.has(k) ? {} : null),
    delete: async (k) => { for (const c of Array.isArray(k) ? k : [k]) objetos.delete(c); },
    list: async ({ prefix, limit }) => ({ objects: [...objetos].filter((c) => c.startsWith(prefix)).slice(0, Math.min(limit, 1000)).map((key) => ({ key })) }),
  };
  const r = await M.esvaziarFila({ r2: grande, fila: filaDe([{ id: 1, sala_id: S, caminho: `${S}/`, tipo: "prefixo" }]) });
  t(`prefixo com ${arquivos} arquivos`, [r.feitos.length, r.falhas.length, objetos.size > 0 ? 1 : 0], esperado);
}
/* O teto diário do gratuito: o salas.sql e a migração que o autor cola têm a mesma midia_recusa, e a cobrança pede o segredo. */
const recusaDe = (arquivo) => /create or replace function sala_interno\.midia_recusa\([\s\S]*?\nend \$\$;/.exec(ler(arquivo).replace(/\r\n/g, "\n"))?.[0];
const naMigracao = recusaDe("../supabase/migrations/20261224140000_teto_de_envios.sql");
t("a midia_recusa do salas.sql é a da migração do teto", [!!naMigracao, recusaDe("../supabase/salas.sql") === naMigracao], [true, true]);
t("o gratuito para antes do limite do dia do site", Number(/midia_envios_gratuito_dia integer not null default (\d+)/.exec(sql)?.[1]) < tetoDoSql("midia_envios_global_dia"), true);
const sqlMidia = ler("../supabase/sala-midia.sql");
t("a cobrança sem segredo sai do banco", [/drop function if exists public\.midia_pode_enviar\(text, text, bigint\);/.test(sqlMidia),
  /perform sala_interno\.faxina_confere\(p_segredo\);/.test(sqlMidia)], [true, true]);
t("as faixas de apoio não passam do que uma rodada apaga", /sala_arquivos between 0 and 3000/.test(sql), true);

/* ---------------------------------------------------------------- a ponte com o PostgREST */

const chamadas = [];
const buscarCom = (status, corpo) => async (url, init) => { chamadas.push({ url, init }); return new Response(JSON.stringify(corpo), { status }); };
const az = M.autorizarPeloSupabase({ url: "https://proj.supabase.co/", chaveAnon: "anon-chave", segredo: "so-do-envio", buscar: buscarCom(200, true) });
t("leitura pelo PostgREST: true", await az.podeLer(CAM, "jwt.do.usuario"), true);
t("a pergunta vai à RPC com o JWT de quem pediu", [chamadas.at(-1).url, chamadas.at(-1).init.headers.Authorization, chamadas.at(-1).init.headers.apikey, JSON.parse(chamadas.at(-1).init.body)],
  ["https://proj.supabase.co/rest/v1/rpc/midia_pode_ler", "Bearer jwt.do.usuario", "anon-chave", { p_caminho: CAM }]);
await M.autorizarPeloSupabase({ url: "https://p", chaveAnon: "k", segredo: "s3gr3do", buscar: buscarCom(200, true) }).podeEnviar(CAM, SHA_B, 300, "j");
t("o envio pergunta com sha, tamanho e o segredo do Worker", JSON.parse(chamadas.at(-1).init.body), { p_caminho: CAM, p_sha256: SHA_B, p_bytes: 300, p_segredo: "s3gr3do" });
await az.podeComecar(CAM, "jwt.do.usuario");
t("o segredo não vai nas outras perguntas", chamadas.filter((c) => !c.url.endsWith("/midia_pode_enviar")).some((c) => "p_segredo" in JSON.parse(c.init.body)), false);
t("JWT vencido (401) é não", await M.autorizarPeloSupabase({ url: "https://p", chaveAnon: "k", buscar: buscarCom(401, {}) }).podeLer(CAM, "j"), false);
t("resposta false é não", await M.autorizarPeloSupabase({ url: "https://p", chaveAnon: "k", buscar: buscarCom(200, false) }).podeLer(CAM, "j"), false);
t("erro do servidor propaga (vira 503)", await erroDe(M.autorizarPeloSupabase({ url: "https://p", chaveAnon: "k", buscar: buscarCom(500, {}) }).podeLer(CAM, "j")), "Supabase 500");
const fp = M.filaPeloSupabase({ url: "https://p", chaveAnon: "k", segredo: "s3gr3do", buscar: buscarCom(200, []) });
await fp.pegar(10);
t("a fila vai com a chave anon e o segredo no corpo", [chamadas.at(-1).url, chamadas.at(-1).init.headers.Authorization, JSON.parse(chamadas.at(-1).init.body)],
  ["https://p/rest/v1/rpc/midia_fila_pegar", "Bearer k", { p_segredo: "s3gr3do", p_limite: 10 }]);
await fp.concluir([1], [{ id: 2, erro: "x" }]);
t("concluir manda feitos e falhas", JSON.parse(chamadas.at(-1).init.body), { p_segredo: "s3gr3do", p_feitos: [1], p_falhas: [{ id: 2, erro: "x" }] });
t("segredo recusado propaga", await erroDe(M.filaPeloSupabase({ url: "https://p", chaveAnon: "k", segredo: "x", buscar: buscarCom(400, { message: "Sem Permissão" }) }).pegar(1)),
  "Supabase 400");

/* ---------------------------------------------------------------- o Worker e o aparelho */

const w = M.criarWorker();
let esperado = null;
w.scheduled({}, { MIDIA: r2EmMemoria(), SUPABASE_URL: "https://p", SUPABASE_ANON_KEY: "k", SEGREDO_FAXINA: "s" }, { waitUntil: (p) => { esperado = p; } });
t("o gatilho de horário entrega a rodada ao waitUntil", typeof esperado?.then, "function");
await esperado.catch(() => {});
const fetchDeAntes = globalThis.fetch;
globalThis.fetch = buscarCom(200, true);
chamadas.length = 0;
await w.fetch(pedido("PUT", { corpo: B }), { MIDIA: r2EmMemoria(), SUPABASE_URL: "https://p", SUPABASE_ANON_KEY: "k", SEGREDO_FAXINA: "do-env" });
globalThis.fetch = fetchDeAntes;
t("o Worker tira o segredo do envio do próprio ambiente", chamadas.filter((c) => c.url.endsWith("/midia_pode_enviar")).map((c) => JSON.parse(c.init.body).p_segredo), ["do-env"]);
t("o Worker recusa origem que não está em ORIGENS", (await w.fetch(pedido("GET", { origem: "https://mal.exemplo" }), { ORIGENS: "https://site.exemplo, https://outro.exemplo" })).status, 403);

const pedidos = [];
const rpcOk = async (fn, args) => { pedidos.push([fn, args]); return { data: { caminho: args.p_caminho }, error: null }; };
const enviarOk = async (url, init) => { pedidos.push(["PUT", url, init.headers.Authorization, init.body.length]); return new Response(null, { status: 201 }); };
const env1 = await M.enviarMidia({ rpc: rpcOk, enviar: enviarOk, base: "https://m.exemplo", token: "jwt", sala: S, opId: "o1", caminho: CAM, bytes: B, largura: 512, altura: 512 });
t("enviarMidia registra antes e sobe depois, com o token no cabeçalho", [env1.ok, pedidos.map((p) => p[0]), pedidos[0][1].p_tipo, pedidos[0][1].p_sha256, pedidos[1][2]],
  [true, ["registrar_midia", "PUT"], "image/webp", SHA_B, "Bearer jwt"]);
pedidos.length = 0;
t("enviarMidia: caminho de outra Sala nem pergunta", [(await M.enviarMidia({ rpc: rpcOk, enviar: enviarOk, base: "x", token: "j", sala: OUTRA, opId: "o", caminho: CAM, bytes: B })).aviso,
  pedidos.length], ["Imagem Inválida", 0]);
t("enviarMidia: Sala Sem Espaço do banco", (await M.enviarMidia({ rpc: async () => ({ error: { message: "Sala Sem Espaço" } }), enviar: enviarOk, base: "x", token: "j",
  sala: S, opId: "o", caminho: CAM, bytes: B })).aviso, "Sala Sem Espaço");
t("enviarMidia: cada teto tem o seu aviso, e o 413 também", [...await Promise.all(M.RECUSAS_POR_TETO.map(async (a) => (await M.enviarMidia({ rpc: async () => ({ error: { message: a } }), enviar: enviarOk,
  base: "x", token: "j", sala: S, opId: "o", caminho: CAM, bytes: B })).aviso)), (await M.enviarMidia({ rpc: rpcOk, enviar: async () => new Response(null, { status: 413 }), base: "x", token: "j", sala: S, opId: "o", caminho: CAM, bytes: B })).aviso],
[...M.RECUSAS_POR_TETO, "Imagem Grande Demais"]);
t("enviarMidia: o PUT recusado", (await M.enviarMidia({ rpc: rpcOk, enviar: async () => new Response(null, { status: 403 }), base: "x", token: "j", sala: S, opId: "o",
  caminho: CAM, bytes: B })).detalhe, 403);
const baixado = await M.baixarMidia({ base: "https://m.exemplo", token: "jwt", caminho: CAM, buscar: async (url, init) => {
  pedidos.push([url, init.headers.Authorization, init.cache]); return new Response(B, { status: 200 }); } });
t("baixarMidia: token no cabeçalho, sem cache, e o Blob para o endereço de objeto", [baixado.ok, baixado.blob?.size, pedidos.at(-1)],
  [true, B.length, [M.urlDaMidia("https://m.exemplo", CAM), "Bearer jwt", "no-store"]]);
t("baixarMidia: sem acesso", (await M.baixarMidia({ base: "x", token: "j", caminho: CAM, buscar: async () => new Response(null, { status: 403 }) })).aviso, "Sem Acesso à Imagem");

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

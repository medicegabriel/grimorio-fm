/* O depósito de mídia do VTT (T-09, 2026-12-08), contrato C-07, `src/systems/afty/encontros/vtt/midia.js`.

   Prende o aceite do plano (sem repetição por SHA-256, recolhimento correto, aviso de cota) com o adaptador em
   memória, mais o formato de blocos que o mapa lê (telas/blocos.js). O gerador de blocos e miniatura é de
   mentira: o do navegador usa createImageBitmap e OffscreenCanvas. */

import { readFileSync } from "node:fs";

/* Importar o módulo não pode abrir banco nenhum. */
let aberturas = 0;
globalThis.indexedDB = { open() { aberturas++; throw new Error("não era para abrir"); } };

const PASTA = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const M = await import(new URL("midia.js", PASTA).href);
const { normalizarMidia } = await import(new URL("contrato-midia.js", PASTA).href);
const { manifestoDaImagem, nomeDoBloco } = await import(new URL("telas/mapas.js", PASTA).href);
const { criarFonteDeBlocos } = await import(new URL("telas/blocos.js", PASTA).href);
const { gravarLote } = await import(new URL("importar/limites.js", PASTA).href);

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const { BLOBS, INDICE, EXPLORACAO } = M.LOJAS;

/* ---------------------------------------------------------------- imagens de mentira */
const ASSINATURAS = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  webp: [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};
const imagem = (semente, formato = "png", tipoDito = "") => new Blob(
  [new Uint8Array(ASSINATURAS[formato]), new TextEncoder().encode(semente)], { type: tipoDito },
);

let decodificacoes = 0;
const gerarFalso = async (blob, { largura, altura }) => {
  decodificacoes++;
  const nome = await M.sha256De(blob);
  const manifesto = manifestoDaImagem(largura, altura);
  const blocos = [];
  if (manifesto.niveis.length > 1) {
    for (const [n, { colunas, linhas }] of manifesto.niveis.entries()) {
      for (let l = 0; l < linhas; l++) {
        for (let c = 0; c < colunas; c++) {
          blocos.push({ nome: nomeDoBloco(n, c, l), blob: imagem(`${nome}:${nomeDoBloco(n, c, l)}`, "webp", "image/webp") });
        }
      }
    }
  }
  const miniatura = Math.max(largura, altura) > M.LADO_DA_MINIATURA
    ? { blob: imagem(`mini:${nome}`, "webp", "image/webp"), largura: 320, altura: 200 }
    : null;
  return { largura, altura, blocos, miniatura };
};

let relogio = 1_000_000;
const montar = (extra = {}) => {
  const adaptador = extra.adaptador ?? M.adaptadorEmMemoria();
  const deposito = M.criarDepositoDeMidia({
    adaptador, gerar: gerarFalso, estimar: () => null, referencias: () => new Set(), agora: () => relogio, ...extra,
  });
  return { adaptador, deposito };
};
const chavesDe = (adaptador, loja = BLOBS) => [...adaptador.dados[loja].keys()].sort();
const GRANDE = { largura: 5000, altura: 3000 };
const PEQUENA = { largura: 200, altura: 100 };
const HORA = M.CARENCIA_PADRAO_MS;

/* ============================================================ */
/* 1. O MÓDULO                                                   */
/* ============================================================ */
const fonte = readFileSync(new URL("midia.js", PASTA), "utf8");
t("importar não abre o banco", aberturas, 0);
t("sem travessão", fonte.includes("\u2014"), false);
t("só importa folhas e a guarda de T-59", [...fonte.matchAll(/^import .* from "(.*)";$/gm)].map((m) => m[1]),
  ["./contrato-cena.js", "./contrato-chave.js", "./contrato-midia.js", "./contrato-limites.js", "./importar/limites.js", "./telas/mapas.js"]);
t("não escreve no localStorage", /(setItem|removeItem)\(/.test(fonte), false);
t("o banco e as três lojas do plano", [M.NOME_BANCO_MIDIA, M.VERSAO_BANCO_MIDIA, Object.values(M.LOJAS)],
  ["grimorio_midia_v1", 1, ["blobs", "indice", "exploracao"]]);
const CHAVES_DE_LISTA = [.../CHAVE_LISTA = \{([^}]*)\}/.exec(readFileSync(new URL("../listas.js", PASTA), "utf8"))[1].matchAll(/"(afty_[^"]+)"/g)].map((x) => x[1]);
t("o uso é lido das cenas, das chaves do VTT e de toda lista de Encontros, onde mora a arte dos marcadores", [...M.PREFIXOS_DE_USO].sort(), ["afty_cena_v1:", "afty_vtt_v1:", ...CHAVES_DE_LISTA].sort());
const armazemFonte = readFileSync(new URL("../src/armazem/armazem.js", import.meta.url), "utf8");
const marca = /const MARCA_MIGRADO = "(.*)";/.exec(armazemFonte)?.[1];
t("a marca de aparelho migrado é a do armazém", [marca, fonte.includes(`"${marca}"`)], ["armazem_migrado_aparelho_v1", true]);
const avisos = Object.values(M.AVISOS_MIDIA);
t("avisos em Title Case, sem ponto e vírgula", avisos.map((a) => !a.includes(";") && a.split(" ").every((p) => /^[A-ZÀ-Ú]|^(no|de|em)$/.test(p))), [true, true, true]);

t("assinaturas", ["png", "jpeg", "webp"].map((f) => M.tipoDaImagem(new Uint8Array(ASSINATURAS[f]))), ["image/png", "image/jpeg", "image/webp"]);
t("GIF e lixo não são imagem aceita", [M.tipoDaImagem(new TextEncoder().encode("GIF89a......")), M.tipoDaImagem(new Uint8Array(2))], [null, null]);
const ABC = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
t("SHA-256 de bytes e de Blob", [await M.sha256De(new TextEncoder().encode("abc")), await M.sha256De(new Blob(["abc"]))], [ABC, ABC]);

/* ============================================================ */
/* 2. GUARDAR                                                    */
/* ============================================================ */
{
  const { deposito, adaptador } = montar();
  const arquivo = imagem("mapa", "jpeg", "image/png");
  const r = await deposito.guardar(arquivo, { ...GRANDE, nomeOriginal: "mapa.png" });
  t("guardou", [r.ok, r.nova, r.criadas.length, r.sha256], [true, true, 2, await M.sha256De(arquivo)]);
  t("o tipo vem dos bytes e o tamanho é o real", [r.registro.tipo, r.registro.bytes], ["image/jpeg", arquivo.size]);
  t("o registro de C-07", [r.registro.largura, r.registro.altura, r.registro.nomeOriginal, r.registro.criadoEm], [5000, 3000, "mapa.png", relogio]);
  t("o registro normaliza sem mudar", normalizarMidia(r.registro), r.registro);
  t("o registro guardado é o devolvido", await deposito.registroDe(r.sha256), r.registro);
  t("o original sai byte a byte", await M.sha256De(await deposito.original(r.sha256)), r.sha256);
  t("o original sai com o tipo certo", (await deposito.original(r.sha256)).type, "image/jpeg");
  t("o manifesto é o de telas/mapas.js", r.registro.manifesto, manifestoDaImagem(5000, 3000));
  t("listar traz a imagem e a miniatura", (await deposito.listar()).map((x) => x.sha256).sort(), [r.sha256, r.miniatura].sort());

  /* Miniatura: mídia própria, porque `cena.miniatura` é um SHA-256. */
  const mini = await deposito.registroDe(r.miniatura);
  t("a miniatura é outra mídia", [r.miniatura === r.sha256, mini.tipo, mini.largura, mini.altura, mini.miniatura], [false, "image/webp", 320, 200, r.miniatura]);

  /* Sem repetição */
  const chaves = chavesDe(adaptador);
  const antes = decodificacoes;
  relogio += 5000;
  const de2 = await deposito.guardar(imagem("mapa", "jpeg"), { ...GRANDE, nomeOriginal: "outro nome.jpg" });
  t("a segunda não repete", [de2.ok, de2.nova, de2.criadas, de2.sha256, de2.miniatura], [true, false, [], r.sha256, r.miniatura]);
  t("e não grava chave nova", chavesDe(adaptador), chaves);
  t("e não decodifica de novo", decodificacoes, antes);
  t("guarda a data e o nome da primeira, e renova o uso", [de2.registro.criadoEm, de2.registro.nomeOriginal, de2.registro.tocadoEm], [r.registro.criadoEm, "mapa.png", relogio]);

  /* Blocos, no formato que o mapa pede */
  t("bloco do meio", await M.sha256De(await deposito.lerBloco(r.sha256, "n0_2_1")), await M.sha256De(imagem(`${r.sha256}:n0_2_1`, "webp")));
  t("todos os blocos do manifesto existem", (await Promise.all(r.registro.manifesto.niveis.flatMap(({ colunas, linhas }, n) => (
    Array.from({ length: colunas * linhas }, (_, i) => deposito.lerBloco(r.sha256, nomeDoBloco(n, i % colunas, Math.floor(i / colunas))))
  )))).every(Boolean), true);
  t("bloco que não existe", await deposito.lerBloco(r.sha256, "n0_9_9"), null);
  t("bloco de mídia que não existe", await deposito.lerBloco(ABC, "n0_0_0"), null);
  t("manifestos só das que existem", await deposito.manifestos([r.sha256, ABC]), { [r.sha256]: manifestoDaImagem(5000, 3000) });
  t("faltando", await deposito.faltando([ABC, r.sha256, ABC]), [ABC]);

  const fonteDeBlocos = criarFonteDeBlocos({
    ler: deposito.lerBloco, manifestos: await deposito.manifestos([r.sha256]), decodificar: async () => ({ width: 4, height: 4 }),
  });
  await new Promise((fim) => {
    fonteDeBlocos.assinar({ aoChegar: fim, aoFalhar: fim });
    fonteDeBlocos.obter(r.sha256, "n0_0_0");
  });
  t("a fonte de blocos do mapa lê do depósito", [!!fonteDeBlocos.obter(r.sha256, "n0_0_0"), fonteDeBlocos.ausente(r.sha256)], [true, false]);
  fonteDeBlocos.encerrar();

  /* A que cabe num bloco só não é recortada */
  const p = await deposito.guardar(imagem("ficha"), PEQUENA);
  t("pequena: o n0_0_0 é o original", await M.sha256De(await deposito.lerBloco(p.sha256, "n0_0_0")), p.sha256);
  t("pequena: nenhuma chave de bloco", chavesDe(adaptador).filter((k) => k.startsWith(`${p.sha256}/`)), [`${p.sha256}/original`]);
  t("pequena: a miniatura é ela mesma", [p.miniatura, p.criadas], [p.sha256, [p.sha256]]);
  t("grande sem o bloco não devolve o original", await deposito.lerBloco(r.sha256, "n3_0_0"), null);
}

/* Ao mesmo tempo, na mesma aba e em duas abas */
{
  const { deposito, adaptador } = montar();
  const antes = decodificacoes;
  const juntas = await Promise.all([1, 2, 3].map(() => deposito.guardar(imagem("junta"), GRANDE)));
  t("três ao mesmo tempo: uma nova", juntas.map((r) => r.nova), [true, false, false]);
  t("e uma decodificação", decodificacoes - antes, 1);
  const outraAba = montar({ adaptador }).deposito;
  const duas = await Promise.all([deposito.guardar(imagem("abas"), GRANDE), outraAba.guardar(imagem("abas"), GRANDE)]);
  t("duas abas: uma só cria", [duas.map((r) => r.ok), duas.filter((r) => r.nova).length], [[true, true], 1]);
  t("e há um registro por conteúdo", (await deposito.listar()).length, 4);
}

/* ============================================================ */
/* 3. O QUE É RECUSADO                                           */
/* ============================================================ */
{
  const { deposito, adaptador } = montar();
  const resumo = (r) => [r.ok, r.motivo, r.aviso];
  t("vazio", resumo(await deposito.guardar(new Blob([]), GRANDE)), [false, "invalida", "Imagem Inválida"]);
  t("nada", resumo(await deposito.guardar(null, GRANDE)), [false, "invalida", "Imagem Inválida"]);
  t("GIF", resumo(await deposito.guardar(new Blob(["GIF89a......"]), GRANDE)), [false, "invalida", "Imagem Inválida"]);
  t("sem dimensões", resumo(await deposito.guardar(imagem("x"))), [false, "invalida", "Imagem Inválida"]);
  t("dimensão zero", resumo(await deposito.guardar(imagem("x"), { largura: 0, altura: 10 })), [false, "invalida", "Imagem Inválida"]);
  t("outro conteúdo no lugar do esperado", resumo(await deposito.guardar(imagem("x"), { ...GRANDE, esperado: ABC })), [false, "naoConfere", "Imagem Inválida"]);
  t("nada foi gravado", chavesDe(adaptador), []);
  const sha = await M.sha256De(imagem("x"));
  t("o esperado certo, em maiúsculas", (await deposito.guardar(imagem("x"), { ...GRANDE, esperado: sha.toUpperCase() })).ok, true);

  const trocado = montar({ gerar: async () => ({ largura: 10, altura: 20, blocos: [], miniatura: null }) });
  t("dimensão que não confere", resumo(await trocado.deposito.guardar(imagem("d"), { largura: 30, altura: 40 })), [false, "dimensao", "Dimensão Não Confere"]);
  t("e nada foi gravado", chavesDe(trocado.adaptador), []);
  t("lados trocados também não passam (T-59 já entrega a medida com o EXIF)", (await trocado.deposito.guardar(imagem("d"), { largura: 20, altura: 10 })).motivo, "dimensao");
  const daGuarda = montar({ gerar: async () => { throw Object.assign(new Error("x"), { aviso: "Imagem Grande Demais" }); } });
  t("o aviso da guarda chega a quem chamou", resumo(await daGuarda.deposito.guardar(imagem("g"), GRANDE)), [false, "invalida", "Imagem Grande Demais"]);

  const quebrado = montar({ gerar: async () => { throw new Error("não decodifica"); } });
  t("imagem que não decodifica", resumo(await quebrado.deposito.guardar(imagem("q"), GRANDE)), [false, "invalida", "Imagem Inválida"]);
  t("a fila segue depois do erro", (await quebrado.deposito.guardar(imagem("q"), GRANDE)).motivo, "invalida");
  const semHash = montar({ sha256: async () => { throw new Error("contexto inseguro"); } });
  t("sem SHA-256 no navegador", resumo(await semHash.deposito.guardar(imagem("h"), GRANDE)), [false, "indisponivel", "Armazenamento Indisponível"]);
}

/* ============================================================ */
/* 4. COTA                                                       */
/* ============================================================ */
{
  const comUso = (usage, quota = 1000) => montar({ estimar: async () => ({ usage, quota }) }).deposito.avisoDeCota();
  t("folga", await comUso(799), null);
  t("perto", await comUso(800), "Pouco Espaço no Aparelho");
  t("cheia", await comUso(1000), "Sem Espaço no Aparelho");
  t("navegador sem a medida", [await montar().deposito.avisoDeCota(), await montar().deposito.cota()], [null, null]);
  t("medida que estoura", await montar({ estimar: async () => { throw new Error("x"); } }).deposito.avisoDeCota(), null);
  t("a medida crua", await montar({ estimar: async () => ({ usage: 5, quota: 10 }) }).deposito.cota(), { usado: 5, total: 10, aviso: null });

  /* Não cabe: recusa antes de gravar, com o SHA-256 para a cena marcar Procurar Arquivo. */
  let livre = 1_000_000;
  const { deposito, adaptador } = montar({ estimar: async () => ({ usage: 1_000_000 - livre, quota: 1_000_000 }) });
  const primeira = await deposito.guardar(imagem("fica"), PEQUENA);
  const chaves = chavesDe(adaptador);
  livre = 5;
  const cheia = await deposito.guardar(imagem("grande demais"), PEQUENA);
  t("sem espaço", [cheia.ok, cheia.motivo, cheia.aviso], [false, "cota", "Sem Espaço no Aparelho"]);
  t("com o SHA-256 e o registro", [cheia.sha256, cheia.registro.sha256], [await M.sha256De(imagem("grande demais")), cheia.sha256]);
  t("nada some", chavesDe(adaptador), chaves);
  t("a que falhou aparece como faltando", await deposito.faltando([primeira.sha256, cheia.sha256]), [cheia.sha256]);
  livre = imagem("grande demais").size;
  t("o que cabe na conta exata entra (Procurar Arquivo)", (await deposito.guardar(imagem("grande demais"), { ...PEQUENA, esperado: cheia.sha256 })).ok, true);
}
{
  /* O navegador estoura no meio da gravação: nada fica pela metade. */
  let recusar = () => false;
  const estouro = () => Object.assign(new Error("cheio"), { name: "QuotaExceededError" });
  const adaptador = M.adaptadorEmMemoria({ aoGravar: (loja, chave) => { if (recusar(loja, chave)) throw estouro(); } });
  const { deposito } = montar({ adaptador });
  const primeira = await deposito.guardar(imagem("antes"), GRANDE);
  const chaves = chavesDe(adaptador);
  recusar = (loja, chave) => chave.endsWith("/n0_1_0");
  const r = await deposito.guardar(imagem("meio"), GRANDE);
  t("cota no meio dos blocos", [r.ok, r.motivo, r.aviso], [false, "cota", "Sem Espaço no Aparelho"]);
  t("transação desfeita inteira", chavesDe(adaptador), chaves);
  recusar = () => true;
  const repetida = await deposito.guardar(imagem("antes"), GRANDE);
  t("cheio, a que já existe continua valendo", [repetida.ok, repetida.nova, repetida.sha256], [true, false, primeira.sha256]);
  t("e a loja avisa", await deposito.loja(INDICE).gravar("a", 1), { ok: false, motivo: "cota", aviso: "Sem Espaço no Aparelho", sha256: null, registro: null });
}

/* ============================================================ */
/* 5. O QUE ESTÁ EM USO                                          */
/* ============================================================ */
const lsDe = (obj) => {
  const chaves = Object.keys(obj);
  return { length: chaves.length, key: (i) => chaves[i] ?? null, getItem: (k) => (k in obj ? obj[k] : null) };
};
const armazemDe = (ligado, desconhecidas = []) => ({ ligado: () => ligado, desconhecidas: () => new Set(desconhecidas) });
const sha = (c) => c.repeat(64);
{
  const guardado = {
    "afty_cena_v1:a": JSON.stringify({ id: "a", miniatura: sha("1"), pisos: [{ mapas: [{ midia: sha("2") }] }] }),
    "afty_cena_v1:futura": JSON.stringify({ id: "f", versao: 9, coisaNova: { retrato: sha("3").toUpperCase() } }),
    "afty_cena_v1:a-conflito-x": JSON.stringify({ materiais: [{ midia: sha("4") }] }),
    "afty_vtt_v1:e1": JSON.stringify({ avulsos: [{ midia: sha("5") }] }),
    "fm_creatures_v1": JSON.stringify([{ retrato: sha("6") }]),
    "afty_cena_v1:longa": JSON.stringify({ x: "a".repeat(65), y: "0".repeat(128) }),
  };
  t("cita cena, versão futura, Cópia de Conflito e avulso", [...M.referenciasDoAparelho({ ls: lsDe(guardado), armazem: null })].sort(),
    [sha("1"), sha("2"), sha("3"), sha("4"), sha("5")]);
  t("aparelho sem nenhuma cena", [...M.referenciasDoAparelho({ ls: lsDe({}), armazem: null })], []);
  t("valor ilegível: não dá para saber", M.referenciasDoAparelho({ ls: lsDe({ ...guardado, "afty_cena_v1:x": "{corta" }), armazem: null }), null);
  t("sem localStorage", M.referenciasDoAparelho({ ls: null, armazem: null }), null);
  const migrado = lsDe({ [marca]: "1" });
  t("armazém desligado num aparelho migrado", M.referenciasDoAparelho({ ls: migrado, armazem: armazemDe(false) }), null);
  t("armazém desligado num aparelho nunca migrado lê o nativo", M.referenciasDoAparelho({ ls: lsDe(guardado), armazem: armazemDe(false) }).size, 5);
  t("armazém ligado e migrado", M.referenciasDoAparelho({ ls: migrado, armazem: armazemDe(true) }).size, 0);
  t("chave de um build mais novo no armazém", M.referenciasDoAparelho({ ls: lsDe(guardado), armazem: armazemDe(true, ["afty_material_v9:1"]) }), null);
}

/* ============================================================ */
/* 6. RECOLHIMENTO                                               */
/* ============================================================ */
{
  let usadas = new Set();
  const { deposito, adaptador } = montar({ referencias: () => usadas });
  await deposito.loja(INDICE).gravar("site", { n: 1 });
  await deposito.loja(EXPLORACAO).gravar("c1/p1", "celulas");
  const usada = await deposito.guardar(imagem("usada"), GRANDE);
  const solta = await deposito.guardar(imagem("solta"), GRANDE);
  const soMini = await deposito.guardar(imagem("so a miniatura"), GRANDE);
  usadas = new Set([usada.sha256, soMini.miniatura]);

  t("dentro da carência nada sai", await deposito.recolher(), { ok: true, motivo: null, apagadas: [] });
  relogio += HORA + 1;
  const r = await deposito.recolher();
  t("saem a solta, a miniatura dela e a imagem que só a miniatura cita", r.apagadas.sort(), [solta.sha256, solta.miniatura, soMini.sha256].sort());
  t("a usada fica com a miniatura, que a cena nem cita", (await deposito.listar()).map((x) => x.sha256).sort(),
    [usada.sha256, usada.miniatura, soMini.miniatura].sort());
  t("registro, original e blocos saem juntos", chavesDe(adaptador).filter((k) => k.startsWith(solta.sha256)), []);
  t("os blocos da usada ficam", !!(await deposito.lerBloco(usada.sha256, "n0_2_1")), true);
  t("o índice e a exploração ficam", [chavesDe(adaptador, INDICE), chavesDe(adaptador, EXPLORACAO)], [["site"], ["c1/p1"]]);
  t("recolher de novo não acha nada", (await deposito.recolher()).apagadas, []);

  /* Sem saber o que está em uso, nada sai. */
  const chaves = chavesDe(adaptador);
  usadas = null;
  t("sem referências", await deposito.recolher(), { ok: false, motivo: "semReferencias", apagadas: [] });
  t("referências que estouram", (await montar({ adaptador, referencias: () => { throw new Error("x"); } }).deposito.recolher()).ok, false);
  t("e nada saiu", chavesDe(adaptador), chaves);

  /* Reaproveitar renova a carência: a cena ainda não foi gravada. */
  usadas = new Set();
  await deposito.guardar(imagem("usada"), GRANDE);
  const depois = await deposito.recolher();
  t("a reaproveitada agora fica, com a miniatura", depois.apagadas, [soMini.miniatura]);
  t("e segue lá", await deposito.faltando([usada.sha256, usada.miniatura]), []);

  /* Importação que falhou: só o que ela criou, na hora, e nunca o que outra cena usa. */
  const velha = await deposito.guardar(imagem("de outra cena"), GRANDE);
  const falha1 = await deposito.guardar(imagem("de outra cena"), GRANDE);
  const falha2 = await deposito.guardar(imagem("do lote"), GRANDE);
  usadas = new Set();
  const desfeita = await deposito.recolher({ apenas: [...falha1.criadas, ...falha2.criadas], carenciaMs: 0 });
  t("desfaz só o criado pelo lote", desfeita.apagadas.sort(), [falha2.sha256, falha2.miniatura].sort());
  t("o reaproveitado fica", await deposito.faltando([velha.sha256, velha.miniatura, usada.sha256]), []);
  t("referências dadas na chamada", (await deposito.recolher({ carenciaMs: 0, referencias: new Set([velha.sha256]) })).apagadas.sort(),
    [usada.sha256, usada.miniatura].sort());
}

/* O lote de T-59 ligado ao depósito: a cena que falha leva a mídia e a miniatura que o lote gravou. */
{
  const cenas = new Map();
  let usadas = () => new Set([...cenas.values()].flatMap((c) => c.pisos.flatMap((p) => p.mapas.map((m) => m.midia))));
  const { deposito, adaptador } = montar({ referencias: () => usadas() });
  const antiga = await deposito.guardar(imagem("ja estava"), GRANDE);
  cenas.set("velha", { id: "velha", pisos: [{ mapas: [{ midia: antiga.sha256 }] }] });
  const chaves = chavesDe(adaptador);
  const midia = async (semente) => ({ sha256: await M.sha256De(imagem(semente)), blob: imagem(semente), ...GRANDE });
  const porta = (gravarCena) => ({
    temMidia: deposito.tem,
    gravarMidia: (m) => deposito.guardar(m.blob, { largura: m.largura, altura: m.altura, esperado: m.sha256 }),
    apagarMidia: (s) => deposito.recolher({ apenas: [s], carenciaMs: 0 }),
    lerCena: (id) => cenas.get(id) ?? null,
    gravarCena,
    apagarCena: (id) => cenas.delete(id),
  });
  const plano = {
    midias: [await midia("ja estava"), await midia("do pacote")],
    cenas: [{ id: "nova", grade: { celulaPx: 70 }, pisos: [{ mapas: [{ midia: await M.sha256De(imagem("do pacote")) }] }] }],
  };
  relogio += 10;
  const falhou = await gravarLote(plano, porta(() => ({ ok: false, aviso: "Cena no Limite" })));
  t("o lote que falha não deixa sobra", [falhou.ok, falhou.aviso, falhou.sobras], [false, "Cena no Limite", []]);
  t("sai só o que ele gravou, com a miniatura", chavesDe(adaptador), chaves);
  t("quem pergunta renova a carência", (await deposito.registroDe(antiga.sha256)).tocadoEm, relogio);
  const passou = await gravarLote(plano, porta((c) => { cenas.set(c.id, c); return { ok: true }; }));
  t("o lote que passa fica", [passou.ok, passou.midiasNovas, await deposito.faltando(plano.midias.map((m) => m.sha256))],
    [true, [plano.midias[1].sha256], []]);
}

/* ============================================================ */
/* 7. AS OUTRAS LOJAS E O BANCO FORA DO AR                       */
/* ============================================================ */
{
  const { deposito } = montar();
  const exp = deposito.loja(EXPLORACAO);
  t("grava", await exp.gravar("c1/p1", new Uint8Array([1, 2])), { ok: true });
  t("lê", [...(await exp.ler("c1/p1"))], [1, 2]);
  t("o que não há é null", await exp.ler("c9"), null);
  t("chaves", await exp.chaves(), ["c1/p1"]);
  await exp.apagar("c1/p1");
  t("apaga", await exp.chaves(), []);
  let recusou = false;
  try { deposito.loja(BLOBS); } catch { recusou = true; }
  t("a loja de blobs não é exposta", recusou, true);
}
{
  const fora = { transacao: async () => { throw new Error("fora do ar"); } };
  const { deposito } = montar({ adaptador: fora });
  t("guardar sem banco", (await deposito.guardar(imagem("f"), GRANDE)).motivo, "indisponivel");
  t("leituras sem banco", [
    await deposito.lerBloco(ABC, "n0_0_0"), await deposito.original(ABC), await deposito.registroDe(ABC),
    await deposito.manifestos([ABC]), await deposito.listar(), await deposito.faltando([ABC]),
    await deposito.loja(INDICE).ler("a"), await deposito.loja(INDICE).chaves(),
  ], [null, null, null, {}, [], [ABC], null, []]);
  t("recolher sem banco", await deposito.recolher(), { ok: false, motivo: "indisponivel", apagadas: [] });

  const semIdb = montar({ adaptador: M.adaptadorIndexedDB(null) }).deposito;
  t("navegador sem IndexedDB", (await semIdb.guardar(imagem("f"), GRANDE)).motivo, "indisponivel");

  /* Banco numa versão mais nova (reversão do site): indisponível, sem quebrar, e tenta de novo depois. */
  let pedidos = 0;
  const idb = {
    open() {
      pedidos++;
      const pedido = { error: Object.assign(new Error("versão"), { name: "VersionError" }) };
      queueMicrotask(() => pedido.onerror());
      return pedido;
    },
  };
  const novo = montar({ adaptador: M.adaptadorIndexedDB(idb) }).deposito;
  t("versão mais nova do banco", [await novo.lerBloco(ABC, "n0_0_0"), await novo.listar()], [null, []]);
  t("cada pedido tenta abrir de novo", pedidos, 2);
}

if (bad.length) {
  console.log(`${bad.length} FALHARAM de ${ok + bad.length}:\n` + bad.map((x) => "  " + x).join("\n"));
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

/* A loja e a biblioteca de cenas do VTT (T-10, 2026-12-09), contratos C-02 a C-06 e C-22 do plano
   `PLANO-VTT-GRIMORIO-v1.2`, em `src/systems/afty/encontros/vtt/cena-loja.js`.

   Prende o aceite do plano: cena até 1.200.000 caracteres com aviso em 1.000.000, nome aceito por `chaves_nome`, índice
   refeito das cenas e nunca sincronizado. O `localStorage`, o armazém, a ponte da nuvem e o depósito de mídia são de
   mentira (o depósito usa o adaptador em memória). Nada escreve no repositório. */

import { readFileSync } from "node:fs";

/* Importar o módulo não pode abrir banco nenhum. */
let aberturas = 0;
globalThis.indexedDB = { open() { aberturas++; throw new Error("não era para abrir"); } };

const PASTA = new URL("../src/systems/afty/encontros/vtt/", import.meta.url);
const L = await import(new URL("cena-loja.js", PASTA).href);
const C = await import(new URL("contrato-cena.js", PASTA).href);
const { criarDepositoDeMidia, adaptadorEmMemoria, LOJAS } = await import(new URL("midia.js", PASTA).href);
const { gravarLote } = await import(new URL("importar/limites.js", PASTA).href);

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)?.slice(0, 300)} != ${JSON.stringify(esperado)?.slice(0, 300)}`);
};
t("importar não abre o banco", aberturas, 0);

const lerFonte = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const T0 = 1_800_000_000_000; // 13 dígitos, como todo instante de hoje até o ano 2286
const SHA_A = "a".repeat(64);
const SHA_B = "b".repeat(64);
const pausa = () => new Promise((r) => setTimeout(r, 0));

/* ---------------------------------------------------------------- aparelho de mentira */
function criarStorage() {
  const m = new Map();
  const log = [];
  const s = {
    m, log, falhar: null,
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      log.push(["set", k]);
      if (s.falhar?.(k)) throw new Error("cota");
      m.set(k, String(v));
    },
    removeItem(k) { log.push(["del", k]); m.delete(k); },
  };
  return s;
}

function montar({ dev = true, armazemDeMentira = undefined, ponte = undefined } = {}) {
  const storage = criarStorage();
  if (dev) storage.m.set("dev_vtt", "1");
  globalThis.localStorage = storage;
  const adaptador = adaptadorEmMemoria();
  const deposito = criarDepositoDeMidia({ adaptador, referencias: () => new Set() });
  const relogio = { agora: T0, timers: [], cancelados: 0, esperas: [] };
  let n = 0;
  const loja = L.criarLojaDeCenas({
    armazem: storage,
    deposito: () => deposito,
    estadoDoArmazem: () => armazemDeMentira,
    ponte: () => ponte,
    agora: () => relogio.agora,
    gerarId: () => `cena-t${++n}`,
    esperar: (fn, ms) => { const timer = { fn, ms, vivo: true }; relogio.timers.push(timer); relogio.esperas.push(ms); return timer; },
    cancelar: (timer) => { if (timer?.vivo) { timer.vivo = false; relogio.cancelados++; } },
  });
  const disparar = () => {
    for (const timer of relogio.timers) if (timer.vivo) { timer.vivo = false; timer.fn(); }
  };
  return { storage, adaptador, deposito, loja, relogio, disparar, indice: deposito.loja(LOJAS.INDICE), exploracao: deposito.loja(LOJAS.EXPLORACAO) };
}

const chaveDe = (id) => C.chaveDaCena(id);
const gravadas = (s) => s.log.filter(([op]) => op === "set").map(([, k]) => k).filter((k) => k.startsWith("afty_cena_v1:"));
const molde = (id, extra = {}) => ({ id, nome: `Cena ${id}`, criadoEm: T0, atualizadoEm: T0, grade: { celulaPx: 70 }, ...extra });

/* ---------------------------------------------------------------- o nome da chave contra o servidor */
{
  const esquema = lerFonte("../supabase/esquema.sql");
  const rotina = lerFonte("../supabase/migrations/20261208190132_guarda_chaves_vtt.sql");
  const regra = /constraint chaves_nome check \(chave ~ '([^']+)' and char_length\(chave\) <= (\d+)\)/.exec(esquema);
  const guarda = /p_chave !~ '([^']+)' or char_length\(p_chave\) > (\d+)/.exec(rotina);
  t("a regra do esquema foi achada", !!regra && !!guarda, true);
  const nomeOk = new RegExp(regra[1]);
  const guardaOk = new RegExp(guarda[1]);
  const aceita = (chave) => nomeOk.test(chave) && chave.length <= Number(regra[2]) && guardaOk.test(chave) && chave.length <= Number(guarda[2]);
  t("o prefixo é o do contrato", C.PREFIXO_CENA, "afty_cena_v1:");
  t("o nome mais curto passa no chaves_nome e na guarda", aceita(chaveDe("a")), true);
  t("o id de 128 caracteres passa", aceita(chaveDe("x".repeat(128))), true);
  t("o id de 129 não vira chave", chaveDe("x".repeat(129)), null);
  t("id vazio não vira chave", chaveDe(""), null);
  let todosPassam = true;
  const vistos = new Set();
  for (let i = 0; i < 500; i++) {
    const id = L.novoIdDeCena();
    todosPassam &&= aceita(chaveDe(id)) && !vistos.has(id);
    vistos.add(id);
  }
  t("500 ids gerados passam no servidor e nunca repetem", todosPassam, true);
  const comuns = new Set();
  for (let i = 0; i < 500; i++) { comuns.add(L.novoId("parede-")); comuns.add(L.novoId("porta-")); }
  t("parede e porta saem do mesmo gerador sem repetir", comuns.size, 1000);
  t("o teto da chave cabe nos 300 do esquema", Number(regra[2]) >= C.PREFIXO_CENA.length + C.ID_MAX, true);
}

/* ---------------------------------------------------------------- o teto da conta (40 MB, decisão do autor de 09/12) */
{
  const a = montar();
  const base = JSON.stringify(C.normalizarCena(molde("c01", { nome: "" }))).length;
  const com = (id, alvo) => molde(id, { nome: "x".repeat(alvo - base) });
  const nomeDe = (i) => `c${String(i).padStart(2, "0")}`;
  t("o teto e o aviso da conta", [L.TETO_DA_CONTA, L.AVISO_DA_CONTA], [40_000_000, 32_000_000]);
  t("sem cenas a conta está em zero", [a.loja.usoDaConta().caracteres, a.loja.usoDaConta().estado], [0, "ok"]);
  let todas = true;
  for (let i = 1; i <= 26; i++) todas &&= (await a.loja.gravarCena(com(nomeDe(i), 1_200_000))).ok;
  t("26 cenas de 1.200.000 passam", todas, true);
  t("31.200.000 ainda não avisa", [a.loja.usoDaConta().caracteres, a.loja.usoDaConta().estado], [31_200_000, "ok"]);
  const r27 = await a.loja.gravarCena(com(nomeDe(27), 1_200_000));
  t("a 27ª passa e a conta passa a avisar", [r27.ok, r27.conta, a.loja.usoDaConta().estado, a.loja.usoDaConta().aviso], [true, 32_400_000, "perto", "Biblioteca Perto do Limite"]);
  const pq = await a.loja.gravarCena(molde("peq"));
  t("uma cena pequena que cresce a conta leva o aviso da conta", [pq.ok, pq.estado, pq.aviso], [true, "ok", "Biblioteca Perto do Limite"]);
  for (let i = 28; i <= 33; i++) await a.loja.gravarCena(com(nomeDe(i), 1_200_000));
  const antes = a.loja.usoDaConta().caracteres;
  const r34 = await a.loja.gravarCena(com(nomeDe(34), 1_200_000));
  t("a que passa de 40.000.000 é recusada como Biblioteca no Limite", [r34.ok, r34.erro], [false, "Biblioteca no Limite"]);
  t("a recusa da conta não grava nada", [a.storage.getItem(chaveDe(nomeDe(34))), a.loja.usoDaConta().caracteres], [null, antes]);
  const resto = 40_000_000 - antes;
  const fim = await a.loja.gravarCena(com("fim", resto + (JSON.stringify(C.normalizarCena(molde("fim", { nome: "" }))).length - base)));
  t("o que fecha a conta em exatamente 40.000.000 passa", [fim.ok, a.loja.usoDaConta().caracteres, a.loja.usoDaConta().estado], [true, 40_000_000, "perto"]);
  const cresce = a.loja.editar("fim", (c) => ({ ...c, nome: `${c.nome}x` }));
  t("crescer um caractere com a conta cheia é recusado", [cresce.ok, cresce.erro], [false, "Biblioteca no Limite"]);
  t("a edição recusada não deixa nada esperando", a.loja.pendentes(), []);
  const igual = a.loja.editar("fim", (c) => ({ ...c, nome: `${c.nome.slice(0, -1)}y` }));
  t("editar sem crescer passa com a conta cheia", [igual.ok, igual.pendente], [true, true]);
  const encolhe = a.loja.editar("c01", (c) => ({ ...c, nome: c.nome.slice(0, -1000) }));
  t("encolher passa com a conta cheia", encolhe.ok, true);
  await a.loja.flush();
  t("o que encolheu abre espaço na conta", a.loja.usoDaConta().caracteres < 40_000_000, true);
  const volta = a.loja.editar("fim", (c) => ({ ...c, nome: `${c.nome}x` }));
  t("com o espaço aberto o crescimento passa", volta.ok, true);
  await a.loja.flush();
  const apagou = await a.loja.apagar("c02");
  t("apagar uma cena libera a conta", [apagou.ok, a.loja.usoDaConta().caracteres < 38_900_000], [true, true]);
  t("o aparelho sem dev_vtt também não soma", montar({ dev: false }).loja.usoDaConta().caracteres, 0);
}

/* ---------------------------------------------------------------- os tetos da cena, nas pontas */
{
  const a = montar();
  const tamanhoDoMolde = (n) => JSON.stringify(C.normalizarCena(molde("grande", { nome: "x".repeat(n) }))).length;
  const base = tamanhoDoMolde(0);
  const com = (alvo) => molde("grande", { nome: "x".repeat(alvo - base) });
  t("o molde mede o que se espera", tamanhoDoMolde(1000), base + 1000);

  await a.loja.criar({ nome: "pequena" }); // cena-t1
  const r1 = await a.loja.gravarCena(com(999_999));
  t("999.999 passa sem aviso", [r1.ok, r1.caracteres, r1.estado, r1.aviso], [true, 999_999, "ok", null]);
  const r2 = await a.loja.gravarCena(com(1_000_000));
  t("1.000.000 passa com o aviso Cena Perto do Limite", [r2.ok, r2.caracteres, r2.estado, r2.aviso], [true, 1_000_000, "perto", "Cena Perto do Limite"]);
  const r3 = await a.loja.gravarCena(com(1_200_000));
  t("1.200.000 ainda passa, no aviso", [r3.ok, r3.caracteres, r3.estado, r3.aviso], [true, 1_200_000, "perto", "Cena Perto do Limite"]);
  t("o texto gravado tem o tamanho medido", a.storage.getItem(chaveDe("grande")).length, 1_200_000);
  const antes = a.storage.getItem(chaveDe("grande"));
  const r4 = await a.loja.gravarCena(com(1_200_001));
  t("1.200.001 é recusado como Cena no Limite", [r4.ok, r4.erro, r4.caracteres], [false, "Cena no Limite", 1_200_001]);
  t("a recusa não grava nem corta", a.storage.getItem(chaveDe("grande")), antes);
  const e1 = a.loja.editar("grande", (c) => ({ ...c, nome: `${c.nome}y` }));
  t("a edição que passaria do teto é recusada na hora", [e1.ok, e1.erro], [false, "Cena no Limite"]);
  t("a recusa da edição não deixa nada esperando", a.loja.pendentes(), []);
  const e2 = a.loja.editar("grande", (c) => ({ ...c, nome: c.nome.slice(0, -5) }));
  t("encolher a cena grande passa", [e2.ok, e2.estado], [true, "perto"]);
  await a.loja.flush();
  t("o texto mais curto foi gravado", a.storage.getItem(chaveDe("grande")).length, 1_199_995);
  const e3 = a.loja.editar("grande", (c) => ({ ...c, nome: c.nome.slice(0, -300_000) }));
  t("abaixo de 1.000.000 o aviso some", [e3.ok, e3.estado, e3.aviso], [true, "ok", null]);
  await a.loja.flush();
  const lista = await a.loja.listar();
  const g = lista.entradas.find((e) => e.id === "grande");
  t("o índice leva o tamanho e o estado", [g.caracteres, g.estado], [a.storage.getItem(chaveDe("grande")).length, "ok"]);
}

/* ---------------------------------------------------------------- o gate, o armazém e as recusas */
{
  const off = montar({ dev: false });
  t("sem dev_vtt nada grava", [
    (await off.loja.criar({ nome: "x" })).erro,
    (await off.loja.gravarCena(molde("a"))).erro,
    off.loja.editar("a", (c) => c).erro,
    (await off.loja.apagar("a")).erro,
    (await off.loja.listar()).erro,
    (await off.loja.recolherMidiaSemUso()).motivo,
  ], ["VTT Desligado", "VTT Desligado", "VTT Desligado", "VTT Desligado", "VTT Desligado", "indisponivel"]);
  t("sem dev_vtt o log de escrita está vazio", off.storage.log, []);

  /* Aparelho migrado com o armazém desligado: as chaves pesadas estão fora da vista. */
  const fora = montar({ armazemDeMentira: { ligado: () => false, desconhecidas: () => new Set() } });
  fora.storage.m.set("armazem_migrado_aparelho_v1", "1");
  fora.storage.m.set(chaveDe("x"), JSON.stringify(molde("x")));
  await fora.indice.gravar(chaveDe("velha"), { v: 1, chave: chaveDe("velha"), assinatura: "0:0" });
  const l = await fora.loja.listar();
  t("armazém desligado no migrado responde Cenas Indisponíveis, nunca lista vazia", [l.ok, l.erro, l.entradas], [false, "Cenas Indisponíveis", []]);
  t("e não grava, não edita, não apaga", [
    (await fora.loja.gravarCena(molde("y"))).erro, fora.loja.editar("x", (c) => c).erro, (await fora.loja.apagar("x")).erro,
    (await fora.loja.refazerIndice()).erro, fora.loja.ler("x").erro,
  ], ["Cenas Indisponíveis", "Cenas Indisponíveis", "Cenas Indisponíveis", "Cenas Indisponíveis", "Cenas Indisponíveis"]);
  t("o índice não foi tocado", await fora.indice.chaves(), [chaveDe("velha")]);
  t("nada foi gravado no aparelho", gravadas(fora.storage), []);
  const ligadoMesmo = montar({ armazemDeMentira: { ligado: () => true, desconhecidas: () => new Set() } });
  ligadoMesmo.storage.m.set("armazem_migrado_aparelho_v1", "1");
  t("armazém ligado no migrado funciona", (await ligadoMesmo.loja.criar({ nome: "ok" })).ok, true);
  const semPonte = montar({ armazemDeMentira: undefined });
  semPonte.storage.m.set("armazem_migrado_aparelho_v1", "1");
  t("migrado e sem a ponte do armazém também é indisponível (a regra da nuvem)", (await semPonte.loja.listar()).erro, "Cenas Indisponíveis");
  const semMarca = montar({ armazemDeMentira: { ligado: () => false, desconhecidas: () => new Set() } });
  t("armazém desligado sem a marca de migrado funciona (aparelho que nunca migrou)", (await semMarca.loja.criar({ nome: "ok" })).ok, true);

  /* Versão futura e texto ilegível ficam como estão. */
  const b = montar();
  const futuro = JSON.stringify({ id: "f", versao: 9, nome: "Do Futuro", campoNovo: { a: 1 } });
  b.storage.m.set(chaveDe("f"), futuro);
  b.storage.m.set(chaveDe("i"), "{isto não é json");
  b.storage.m.set(chaveDe("lista"), "[1,2]");
  t("versão futura: ler marca e devolve como veio", [b.loja.ler("f").futura, b.loja.ler("f").cena.campoNovo], [true, { a: 1 }]);
  t("versão futura: editar recusa", b.loja.editar("f", (c) => ({ ...c, nome: "x" })).erro, "Cena de Versão Mais Nova");
  t("versão futura: gravarCena recusa", (await b.loja.gravarCena(molde("f"))).erro, "Cena de Versão Mais Nova");
  t("versão futura: duplicar recusa", (await b.loja.duplicar("f")).erro, "Cena de Versão Mais Nova");
  t("versão futura: o texto é o mesmo", b.storage.getItem(chaveDe("f")), futuro);
  t("ilegível: editar, gravar e duplicar recusam", [
    b.loja.editar("i", (c) => c).erro, (await b.loja.gravarCena(molde("i"))).erro, (await b.loja.duplicar("i")).erro,
  ], ["Cena Ilegível", "Cena Ilegível", "Cena Ilegível"]);
  t("ilegível: o texto é o mesmo", b.storage.getItem(chaveDe("i")), "{isto não é json");
  t("texto que não é objeto também é ilegível", b.loja.ler("lista").ilegivel, true);
  const lista = await b.loja.listar();
  const marcas = Object.fromEntries(lista.entradas.map((e) => [e.id, [e.futura, e.ilegivel, e.nome]]));
  t("as duas ficam na biblioteca, com marca", [marcas.f, marcas.i, marcas.lista], [[true, false, "Do Futuro"], [false, true, ""], [false, true, ""]]);
  t("editar o que não existe", b.loja.editar("nao-existe", (c) => c).erro, "Cena Não Encontrada");
  const passoRuim = b.loja.editar("f", () => { throw new Error("quebrou"); });
  t("a versão futura recusa antes de rodar o passo", passoRuim.erro, "Cena de Versão Mais Nova");
  await b.loja.criar({ nome: "boa" });
  const ruim = b.loja.editar("cena-t1", () => { throw new Error("quebrou"); });
  t("o passo que lança recusa com a mensagem", [ruim.ok, ruim.erro], [false, "quebrou"]);
  t("passo que devolve cena de versão nova recusa", b.loja.editar("cena-t1", (c) => ({ ...c, versao: 99 })).erro, "Cena de Versão Mais Nova");
  t("passo que devolve lixo recusa", b.loja.editar("cena-t1", () => 42).erro, "Cena Inválida");
  t("passo que não muda nada não grava", [b.loja.editar("cena-t1", (c) => c).mudou, b.loja.pendentes()], [false, []]);

  /* Cota cheia. */
  const c = montar();
  await c.loja.criar({ nome: "cheia" });
  c.storage.falhar = (k) => k === chaveDe("cena-t1");
  c.loja.editar("cena-t1", (x) => ({ ...x, nome: "novo" }));
  const fl = await c.loja.flush();
  t("sem espaço no flush: recusa registrada", [fl[0].ok, fl[0].erro, c.loja.ultimoErro("cena-t1")], [false, "Sem Espaço", "Sem Espaço"]);
  t("sem espaço: a cena guardada segue como estava", JSON.parse(c.storage.getItem(chaveDe("cena-t1"))).nome, "cheia");
  t("sem espaço ao criar", (await c.loja.gravarCena(molde("cena-t1"))).erro, "Sem Espaço");
}

/* ---------------------------------------------------------------- criar, duplicar, miniatura */
{
  const a = montar();
  const nova = await a.loja.criar({ nome: "Caverna", grupo: "afty", etiquetas: ["gruta", "gruta", " frio "] });
  t("criar devolve id novo e a cena", [nova.ok, nova.id, nova.cena.nome, nova.cena.grupo, nova.cena.etiquetas], [true, "cena-t1", "Caverna", "afty", ["gruta", "frio"]]);
  t("a cena nova tem criadoEm, atualizadoEm e um piso", [nova.cena.criadoEm, nova.cena.atualizadoEm, nova.cena.pisos.map((p) => [p.nome, p.ordem])], [T0, T0, [["Piso 1", 0]]]);
  t("grava a chave certa, uma vez", gravadas(a.storage), [chaveDe("cena-t1")]);
  const ignora = await a.loja.criar({ id: "imposto", nome: "Outra" });
  t("criar ignora o id que vier", ignora.id, "cena-t2");
  const lerNovo = a.loja.ler("cena-t1");
  t("a mesma leitura é o mesmo objeto", a.loja.ler("cena-t1") === lerNovo, true);

  const piso = { id: "p1", nome: "Térreo", ordem: 0, mapas: [{ id: "m1", midia: SHA_A, x: 0, y: 0 }], paredes: [{ id: "w1", a: [0, 0], b: [5, 0], tipo: "parede" }], portas: [{ id: "d1", a: [5, 0], b: [5, 3] }] };
  await a.loja.gravarCena(molde("origem", { miniatura: SHA_B, pisos: [piso], origem: { formato: "uvtt" } }));
  const copia = await a.loja.duplicar("origem");
  t("duplicar: id novo, nome com sufixo", [copia.ok, copia.id !== "origem", copia.cena.nome], [true, true, "Cena origem (Cópia)"]);
  const shas = (c) => JSON.stringify(c.pisos.map((p) => p.mapas.map((m) => m.midia)));
  t("duplicar: as mesmas imagens por SHA-256", [shas(copia.cena), copia.cena.miniatura], [shas(a.loja.lerCena("origem")), SHA_B]);
  t("duplicar: a original não mudou", a.loja.lerCena("origem").nome, "Cena origem");
  t("duplicar: criadoEm e atualizadoEm novos", [copia.cena.criadoEm, copia.cena.atualizadoEm], [T0, T0]);
  const com = await a.loja.duplicar("origem", { nome: "Meu Nome" });
  t("duplicar com nome", com.cena.nome, "Meu Nome");
  t("duplicar o que não existe", (await a.loja.duplicar("nada")).erro, "Cena Não Encontrada");

  const m = a.loja.definirMiniatura("cena-t1", SHA_A);
  t("miniatura: pendente até gravar", [m.ok, a.loja.ler("cena-t1").cena.miniatura, JSON.parse(a.storage.getItem(chaveDe("cena-t1"))).miniatura], [true, SHA_A, null]);
  await a.loja.flush();
  t("miniatura: gravada na cena", JSON.parse(a.storage.getItem(chaveDe("cena-t1"))).miniatura, SHA_A);
  a.loja.definirMiniatura("cena-t1", "não é sha");
  await a.loja.flush();
  t("miniatura inválida volta a nenhuma", JSON.parse(a.storage.getItem(chaveDe("cena-t1"))).miniatura, null);
  t("gravarCena mantém o atualizadoEm que a cena traz", (await a.loja.gravarCena(molde("velha", { atualizadoEm: 1_700_000_000_000 }))).cena.atualizadoEm, 1_700_000_000_000);
  a.relogio.agora = T0 + 5000;
  a.loja.editar("velha", (c) => ({ ...c, nome: "Nova" }));
  await a.loja.flush();
  t("só a edição renova o atualizadoEm", JSON.parse(a.storage.getItem(chaveDe("velha"))).atualizadoEm, T0 + 5000);
  t("campo desconhecido é guardado", (await a.loja.gravarCena(molde("extra", { campoNovo: { n: 1 } }))).cena.campoNovo, { n: 1 });
}

/* ---------------------------------------------------------------- a edição com atraso */
{
  const a = montar();
  await a.loja.criar({ nome: "Antes" });
  const chave = chaveDe("cena-t1");
  const escritas = () => gravadas(a.storage).filter((k) => k === chave).length;
  t("a criação gravou uma vez", escritas(), 1);
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Um" }));
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Dois" }));
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Tres" }));
  t("nada grava antes do atraso", [escritas(), JSON.parse(a.storage.getItem(chave)).nome], [1, "Antes"]);
  t("a tela já vê a cena nova", [a.loja.ler("cena-t1").cena.nome, a.loja.ler("cena-t1").pendente], ["Tres", true]);
  t("cada passo espera 300 ms e o anterior é cancelado", [a.relogio.esperas.slice(-3), a.relogio.cancelados], [[300, 300, 300], 2]);
  t("uma cena esperando", a.loja.pendentes(), ["cena-t1"]);
  a.disparar();
  await pausa();
  t("passado o atraso, uma gravação só, com tudo", [escritas(), JSON.parse(a.storage.getItem(chave)).nome, a.loja.pendentes()], [2, "Tres", []]);

  /* A espera máxima: um arrasto contínuo grava no máximo 2 s depois do primeiro passo. */
  a.relogio.esperas.length = 0;
  a.relogio.agora = T0 + 10_000;
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "a" }));
  a.relogio.agora = T0 + 11_900;
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "b" }));
  a.relogio.agora = T0 + 12_500;
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "c" }));
  t("a espera encurta até a máxima de 2 s", a.relogio.esperas, [300, 100, 0]);
  await a.loja.flush();

  /* No flush a cena é lida de novo: outra aba que mexeu em outra parte não se perde. */
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Meu Nome" }));
  const outra = JSON.parse(a.storage.getItem(chave));
  outra.etiquetas = ["da-outra-aba"];
  a.storage.m.set(chave, JSON.stringify(outra));
  a.disparar();
  await pausa();
  const final = JSON.parse(a.storage.getItem(chave));
  t("duas abas em partes diferentes ficam as duas", [final.nome, final.etiquetas], ["Meu Nome", ["da-outra-aba"]]);

  /* Ao sair da página: todos os setItem saem antes da primeira espera, e o índice vem depois. */
  await a.loja.criar({ nome: "Segunda" }); // cena-t2
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Saida Um" }));
  a.loja.editar("cena-t2", (c) => ({ ...c, nome: "Saida Dois" }));
  const emVoo = a.loja.flush();
  t("flush sem await já gravou as duas cenas", [
    JSON.parse(a.storage.getItem(chave)).nome, JSON.parse(a.storage.getItem(chaveDe("cena-t2"))).nome, a.loja.pendentes(),
  ], ["Saida Um", "Saida Dois", []]);
  await emVoo;
  t("e o índice a seguir", (await a.indice.ler(chaveDe("cena-t2"))).nome, "Saida Dois");

  /* Passo que depende do estado: roda sobre o texto de agora. */
  a.loja.editar("cena-t1", (c) => ({ ...c, etiquetas: [...c.etiquetas, "minha"] }));
  const outra2 = JSON.parse(a.storage.getItem(chave));
  outra2.etiquetas = ["x", "y"];
  a.storage.m.set(chave, JSON.stringify(outra2));
  await a.loja.flush();
  t("o passo refeito vê o texto de agora", JSON.parse(a.storage.getItem(chave)).etiquetas, ["x", "y", "minha"]);

  /* Mudou desde a edição: a cena virou versão nova, foi apagada ou passou do teto. */
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Perdida" }));
  a.storage.m.set(chave, JSON.stringify({ id: "cena-t1", versao: 7 }));
  const f1 = await a.loja.flush();
  t("virou versão nova no meio: recusa e não grava", [f1[0].erro, a.loja.ultimoErro("cena-t1"), JSON.parse(a.storage.getItem(chave)).versao], ["Cena de Versão Mais Nova", "Cena de Versão Mais Nova", 7]);
  a.storage.m.set(chave, JSON.stringify(C.normalizarCena(molde("cena-t1"))));
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Perdida" }));
  a.storage.m.delete(chave);
  const f2 = await a.loja.flush();
  t("apagada no meio: não ressuscita", [f2[0].erro, a.storage.getItem(chave)], ["Cena Não Encontrada", null]);
  const ouvidos = [];
  const parar = a.loja.ouvir("cena-t1", (k) => ouvidos.push(k));
  await a.loja.gravarCena(molde("cena-t1"));
  a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Ouvida" }));
  await a.loja.flush();
  parar();
  t("ouvir avisa a gravação e a edição", ouvidos.length >= 3, true);
  t("gravarCena descarta a edição esperando", (() => {
    a.loja.editar("cena-t1", (c) => ({ ...c, nome: "Esperando" }));
    return a.loja.pendentes();
  })(), ["cena-t1"]);
  await a.loja.gravarCena(molde("cena-t1", { nome: "Troca Inteira" }));
  t("a troca inteira vence a espera", [a.loja.pendentes(), JSON.parse(a.storage.getItem(chave)).nome], [[], "Troca Inteira"]);
}

/* ---------------------------------------------------------------- o índice derivado */
{
  const a = montar();
  await a.loja.gravarCena(molde("caverna", { nome: "Caverna das Sombras", etiquetas: ["gruta", "Frio"], grupo: "afty", pisos: [
    { id: "p1", nome: "Entrada", ordem: 0, paredes: [{ id: "w1", a: [0, 0], b: [4, 0], tipo: "parede" }] },
    { id: "p2", nome: "Fundo", ordem: 1 },
  ], origem: { formato: "uvtt" } }));
  await a.loja.gravarCena(molde("taverna", { nome: "Taverna do Javali", etiquetas: ["cidade"], grupo: "afty", pasta: "urbano", atualizadoEm: T0 + 50 }));
  await a.loja.gravarCena(molde("campo", { nome: "Campo Aberto", grupo: "site", atualizadoEm: T0 + 10 }));
  await a.loja.gravarCena(molde("solta", { nome: "Sem Lista", atualizadoEm: T0 + 20 }));
  const l1 = await a.loja.listar();
  t("lista as quatro, mais recente primeiro", l1.entradas.map((e) => e.id), ["taverna", "solta", "campo", "caverna"]);
  const cav = l1.entradas.find((e) => e.id === "caverna");
  t("a entrada leva o que a biblioteca mostra", [cav.nome, cav.etiquetas, cav.grupo, cav.pisos, cav.paredes, cav.comParedes, cav.comPisos, cav.importada], ["Caverna das Sombras", ["gruta", "Frio"], "afty", 2, 1, true, true, true]);
  t("o índice está na loja indice e só lá", [(await a.indice.chaves()).length, gravadas(a.storage).every((k) => !k.includes("indice"))], [4, true]);
  const logAntes = a.storage.log.length;
  await a.loja.listar();
  t("listar nunca escreve no localStorage (o índice não sobe para a nuvem)", a.storage.log.length, logAntes);
  t("e nunca cria chave fora do prefixo da cena", [...a.storage.m.keys()].filter((k) => k !== "dev_vtt" && !k.startsWith("afty_cena_v1:")), []);

  /* Apagar o cache inteiro devolve o mesmo índice. */
  const antes = JSON.stringify((await a.loja.listar()).entradas);
  for (const k of await a.indice.chaves()) await a.indice.apagar(k);
  t("cache vazio", await a.indice.chaves(), []);
  t("refeito, o mesmo índice", JSON.stringify((await a.loja.listar()).entradas), antes);
  t("e o cache voltou", (await a.indice.chaves()).length, 4);
  const r = await a.loja.refazerIndice();
  t("refazerIndice dá o mesmo", JSON.stringify(r.entradas), antes);

  /* Cache corrompido ou velho é corrigido. */
  await a.indice.gravar(chaveDe("taverna"), { v: 1, chave: chaveDe("taverna"), assinatura: "0:0", nome: "MENTIRA" });
  await a.indice.gravar(chaveDe("campo"), "lixo");
  await a.indice.gravar(chaveDe("solta"), { v: 99, chave: chaveDe("solta"), assinatura: "x", nome: "MENTIRA" });
  await a.indice.gravar("outra-chave", { v: 1, chave: "outra-chave", assinatura: "x" });
  t("cache corrompido: refeito das cenas", JSON.stringify((await a.loja.listar()).entradas), antes);
  t("cache corrompido: a entrada podre sai", (await a.indice.chaves()).includes("outra-chave"), false);

  /* Entrada de cache cuja assinatura bate é reaproveitada. */
  const sentinela = { ...JSON.parse(antes).find((e) => e.id === "campo"), nome: "DO CACHE" };
  await a.indice.gravar(chaveDe("campo"), sentinela);
  t("assinatura igual: reaproveita o cache", (await a.loja.listar()).entradas.find((e) => e.id === "campo").nome, "DO CACHE");
  await a.loja.refazerIndice();

  /* Mudança por trás do índice: Cópia de Conflito, lápide e cena que chega da nuvem na mesma aba. */
  a.storage.m.set(chaveDe("chegou"), JSON.stringify(molde("chegou", { nome: "Chegou da Nuvem" })));
  a.storage.m.delete(chaveDe("campo"));
  const tex = JSON.parse(a.storage.getItem(chaveDe("taverna")));
  tex.nome = "Taverna Mudada";
  a.storage.m.set(chaveDe("taverna"), JSON.stringify(tex));
  const l2 = await a.loja.listar();
  t("cena que chegou aparece, a que sumiu sai, a mudada vale", [
    l2.entradas.some((e) => e.id === "chegou"), l2.entradas.some((e) => e.id === "campo"), l2.entradas.find((e) => e.id === "taverna").nome,
  ], [true, false, "Taverna Mudada"]);
  t("o cache acompanha", (await a.indice.chaves()).sort(), [chaveDe("caverna"), chaveDe("chegou"), chaveDe("solta"), chaveDe("taverna")].sort());
  a.storage.m.set(chaveDe("chegou"), a.storage.getItem(chaveDe("chegou")).replace("Chegou da Nuvem", "Chegou da Nuvex"));
  t("mesmo tamanho, nome trocado: o hash pega", (await a.loja.listar()).entradas.find((e) => e.id === "chegou").nome, "Chegou da Nuvex");

  /* Chave que não é de cena e chave de nome torto não entram. */
  a.storage.m.set("afty_vtt_v1:enc", "{}");
  a.storage.m.set("afty_cena_v1:", "{}");
  a.storage.m.set(`afty_cena_v1:${"z".repeat(129)}`, "{}");
  t("só chaves de nome aceito", (await a.loja.listar()).entradas.map((e) => e.id).sort(), ["caverna", "chegou", "solta", "taverna"]);

  /* Armazém com chave desconhecida: lista, mas não poda. */
  const b = montar({ armazemDeMentira: { ligado: () => true, desconhecidas: () => new Set(["fm_novo_v9"]) } });
  await b.loja.gravarCena(molde("q1"));
  await b.indice.gravar(chaveDe("fantasma"), { v: 1, chave: chaveDe("fantasma"), assinatura: "0:0" });
  const lb = await b.loja.listar();
  t("com chave desconhecida lista e não poda o cache", [lb.ok, lb.entradas.map((e) => e.id), (await b.indice.chaves()).includes(chaveDe("fantasma"))], [true, ["q1"], true]);

  /* Sem banco de índice a biblioteca sai igual das cenas. */
  const sem = L.criarLojaDeCenas({ armazem: a.storage, deposito: () => { throw new Error("sem IndexedDB"); }, agora: () => T0 });
  const ls = await sem.listar();
  t("sem o banco do índice, a lista vem das cenas", [ls.ok, ls.entradas.map((e) => e.id).sort()], [true, ["caverna", "chegou", "solta", "taverna"]]);
}

/* ---------------------------------------------------------------- busca e filtros */
{
  const e = (id, nome, extra = {}) => ({ id, nome, etiquetas: [], grupo: null, pasta: null, comParedes: false, comPisos: false, importada: false, atualizadoEm: 0, ...extra });
  const lista = [
    e("a", "Caverna das Sombras", { etiquetas: ["Gruta", "Frio"], grupo: "afty", comParedes: true, comPisos: true, importada: true }),
    e("b", "Taverna do Javali", { etiquetas: ["cidade"], grupo: "afty", pasta: "urbano" }),
    e("c", "Campo Aberto", { grupo: "site", importada: true }),
    e("d", "Sem Lista"),
  ];
  const ids = (f) => L.filtrarIndice(lista, f).map((x) => x.id);
  t("sem filtro, tudo", ids({}), ["a", "b", "c", "d"]);
  t("por nome, sem acento nem caixa", ids({ texto: "CAVERNA" }), ["a"]);
  t("por parte do nome", ids({ texto: "taver" }), ["b"]);
  t("por etiqueta no texto", ids({ texto: "gruta" }), ["a"]);
  t("palavras de nome e etiqueta juntas", ids({ texto: "caverna frio" }), ["a"]);
  t("toda palavra tem de bater", ids({ texto: "caverna javali" }), []);
  t("acento no pedido", ids({ texto: "sombrás" }), ["a"]);
  t("por etiqueta exata", ids({ etiqueta: "frio" }), ["a"]);
  t("Com Paredes", ids({ comParedes: true }), ["a"]);
  t("Com Pisos", ids({ comPisos: true }), ["a"]);
  t("Importadas", ids({ importadas: true }), ["a", "c"]);
  t("a lista (D-10) mostra as dela e as sem lista", ids({ grupo: "afty" }), ["a", "b", "d"]);
  t("outra lista", ids({ grupo: "site" }), ["c", "d"]);
  t("pasta", ids({ pasta: "urbano" }), ["b"]);
  t("sem pasta", ids({ pasta: null }), ["a", "c", "d"]);
  t("filtros se somam", ids({ grupo: "afty", importadas: true, comPisos: true }), ["a"]);
  t("a ordem é a mais recente primeiro, depois o nome", L.ordenarIndice([e("x", "B", { atualizadoEm: 1 }), e("y", "A", { atualizadoEm: 1 }), e("z", "C", { atualizadoEm: 2 })]).map((x) => x.id), ["z", "y", "x"]);
  const a = montar();
  await a.loja.gravarCena(molde("p", { nome: "Pátio Interno", etiquetas: ["Noite"] }));
  t("listar com filtro", (await a.loja.listar({ texto: "patio noite" })).entradas.map((x) => x.id), ["p"]);
}

/* ---------------------------------------------------------------- apagar, usos e exploração */
{
  const chamadas = [];
  const avisos = [{ chave: chaveDe("cena-t1"), tipo: "Mudou em Outro Aparelho" }, { chave: chaveDe("outra"), tipo: "Apagada em Outro Aparelho" }];
  const ponte = { apagar: (k) => { chamadas.push(k); globalThis.localStorage.m.delete(k); return true; }, avisos: () => avisos };
  const a = montar({ ponte });
  await a.loja.criar({ nome: "Para Apagar" }); // cena-t1
  await a.loja.criar({ nome: "Fica" }); // cena-t2
  await a.exploracao.gravar(L.chaveDaExploracao("cena-t1", "p1"), { celulas: [1] });
  await a.exploracao.gravar(L.chaveDaExploracao("cena-t1", "p2"), { celulas: [2] });
  await a.exploracao.gravar(L.chaveDaExploracao("cena-t2", "p1"), { celulas: [3] });
  await a.exploracao.gravar(L.chaveDaExploracao("cena-t1x", "p1"), { celulas: [4] });
  await a.exploracao.gravar(L.chaveDaExploracao("cena-t1:p", "p1"), { celulas: [5] });
  await a.loja.listar();
  t("os avisos da nuvem são os da cena", a.loja.avisosDaCena("cena-t1"), [avisos[0]]);
  t("ehExploracaoDaCena não confunde prefixos de ids", [
    L.ehExploracaoDaCena(L.chaveDaExploracao("a", "p"), "a"), L.ehExploracaoDaCena(L.chaveDaExploracao("ab", "p"), "a"), L.ehExploracaoDaCena(L.chaveDaExploracao("a:b", "p"), "a"),
  ], [true, false, false]);
  const r = await a.loja.apagar("cena-t1");
  t("apagar vai pela ponte da nuvem", [r.ok, chamadas], [true, [chaveDe("cena-t1")]]);
  t("e a ponte é quem tira a chave (a loja não regrava)", a.storage.log.filter(([op, k]) => k === chaveDe("cena-t1") && op === "del"), []);
  t("sai do índice", (await a.indice.chaves()), [chaveDe("cena-t2")]);
  t("leva a exploração da cena e só dela", (await a.exploracao.chaves()).sort(), [
    L.chaveDaExploracao("cena-t1x", "p1"), L.chaveDaExploracao("cena-t1:p", "p1"), L.chaveDaExploracao("cena-t2", "p1"),
  ].sort());
  t("a biblioteca não a mostra mais", (await a.loja.listar()).entradas.map((e) => e.id), ["cena-t2"]);
  t("apagar de novo", (await a.loja.apagar("cena-t1")).erro, "Cena Não Encontrada");

  /* Sem a ponte, só o aparelho. */
  const b = montar();
  await b.loja.criar({ nome: "Sem Ponte" });
  const rb = await b.loja.apagar("cena-t1");
  t("sem a ponte, removeItem da chave", [rb.ok, b.storage.log.filter(([op, k]) => op === "del" && k === chaveDe("cena-t1")).length], [true, 1]);

  /* A ponte que recusa. */
  const c = montar({ ponte: { apagar: () => false } });
  await c.loja.criar({ nome: "Recusada" });
  await c.exploracao.gravar(L.chaveDaExploracao("cena-t1", "p1"), { celulas: [1] });
  await c.loja.listar();
  const logC = c.storage.log.length;
  const rc = await c.loja.apagar("cena-t1");
  t("a ponte que diz não é repassada", [rc.ok, rc.erro], [false, "Cenas Indisponíveis"]);
  t("e deixa tudo como está: cena, índice e exploração", [
    c.storage.getItem(chaveDe("cena-t1")) !== null, await c.indice.chaves(), await c.exploracao.chaves(), c.storage.log.length,
  ], [true, [chaveDe("cena-t1")], [L.chaveDaExploracao("cena-t1", "p1")], logC]);

  /* Cena em uso por Encontro (D-10). */
  const d = montar();
  await d.loja.criar({ nome: "Usada" });
  await d.loja.criar({ nome: "Livre" });
  d.storage.m.set("afty_vtt_v1:enc1", JSON.stringify({ versao: 1, encontroId: "enc1", cenaAtiva: "cena-t1", tokens: {} }));
  d.storage.m.set("afty_vtt_v1:enc2", JSON.stringify({ versao: 1, encontroId: "enc2", cenaAtiva: "outra", tokens: { c1: { cenaId: "cena-t1", x: 1, y: 1 } } }));
  d.storage.m.set("afty_vtt_v1:enc3", JSON.stringify({ versao: 1, encontroId: "enc3", cenaAtiva: "outra2", tokens: {} }));
  t("usos: os Encontros que citam a cena", d.loja.usosDaCena("cena-t1").map((u) => u.encontroId).sort(), ["enc1", "enc2"]);
  const ru = await d.loja.apagar("cena-t1");
  t("em uso: recusa e devolve quem usa", [ru.ok, ru.erro, ru.usos.length, d.storage.getItem(chaveDe("cena-t1")) !== null], [false, "Cena em Uso", 2, true]);
  t("sem uso apaga", (await d.loja.apagar("cena-t2")).ok, true);
  t("em uso e forçado apaga", [(await d.loja.apagar("cena-t1", { forcar: true })).ok, d.storage.getItem(chaveDe("cena-t1"))], [true, null]);
  t("a chave do VTT do Encontro não é tocada", d.storage.getItem("afty_vtt_v1:enc1") !== null, true);
}

/* ---------------------------------------------------------------- o depósito do gravarLote (T-59) */
{
  const a = montar();
  const deposito = {
    temMidia: async () => true, gravarMidia: async () => ({ ok: true }), apagarMidia: async () => true,
    lerCena: async (id) => a.loja.lerCena(id), gravarCena: (c) => a.loja.gravarCena(c), apagarCena: (id) => a.loja.apagar(id, { forcar: true }),
  };
  const cena = (id, extra = {}) => ({ id, nome: id, grade: { celulaPx: 70 }, pisos: [{ id: "p", mapas: [] }], ...extra });
  const bom = await gravarLote({ cenas: [cena("l1"), cena("l2")] }, deposito);
  t("o lote grava as duas cenas pela loja", [bom.ok, a.loja.lerCena("l1")?.nome, a.loja.lerCena("l2")?.nome], [true, "l1", "l2"]);

  /* Falha no meio: a cena nova sai e a substituída volta como estava. */
  await a.loja.gravarCena(molde("l3", { nome: "Original", atualizadoEm: 1_700_000_000_000 }));
  const textoAntes = a.storage.getItem(chaveDe("l3"));
  a.storage.falhar = (k) => k === chaveDe("l5");
  const ruim = await gravarLote({ cenas: [cena("l3", { nome: "Trocada" }), cena("l4"), cena("l5")] }, deposito);
  a.storage.falhar = null;
  t("o lote que falha no meio é desfeito", [ruim.ok, a.loja.lerCena("l4"), a.loja.lerCena("l5"), a.loja.lerCena("l3").nome], [false, null, null, "Original"]);
  t("a cena substituída volta byte a byte", a.storage.getItem(chaveDe("l3")), textoAntes);
  const grande = cena("l6", { nome: "x".repeat(1_250_000) });
  const recusado = await gravarLote({ cenas: [grande] }, deposito);
  t("o lote acima do teto é recusado antes de gravar", [recusado.ok, a.loja.lerCena("l6")], [false, null]);
}

/* ---------------------------------------------------------------- recolher a mídia sem uso */
{
  const a = montar();
  let recolhimentos = 0;
  const falso = { loja: (n) => a.deposito.loja(n), recolher: async (o) => { recolhimentos++; return { ok: true, motivo: null, apagadas: [], opcoes: o }; } };
  const loja = L.criarLojaDeCenas({ armazem: a.storage, deposito: () => falso, agora: () => T0, estadoDoArmazem: () => undefined, esperar: () => ({}), cancelar: () => {} });
  await loja.gravarCena(molde("r1"));
  loja.editar("r1", (c) => ({ ...c, nome: "Esperando" }));
  const rr = await loja.recolherMidiaSemUso({ carenciaMs: 5 });
  t("recolhe depois de gravar o que esperava", [rr.ok, rr.opcoes, recolhimentos, JSON.parse(a.storage.getItem(chaveDe("r1"))).nome], [true, { carenciaMs: 5 }, 1, "Esperando"]);
}

/* ---------------------------------------------------------------- o fonte */
{
  const fonte = lerFonte("../src/systems/afty/encontros/vtt/cena-loja.js");
  const TRAVESSAO = String.fromCharCode(0x2014);
  t("nenhum U+2014 no módulo nem no assert", [fonte.includes(TRAVESSAO), lerFonte("./t-vtt-cenas.mjs").includes(TRAVESSAO)], [false, false]);
  const importa = [...fonte.matchAll(/^import[^;]*from\s+"([^"]+)"/gm)].map((m) => m[1]);
  t("os imports", importa.sort(), ["./contrato-cena.js", "./contrato-chave.js", "./midia.js", "./telas/preferencia.js"]);
  t("não importa a nuvem nem o armazém", /nuvem|armazem\/armazem/.test(importa.join(" ")), false);
  t("a marca de aparelho migrado é a do armazém", lerFonte("../src/armazem/armazem.js").includes('const MARCA_MIGRADO = "armazem_migrado_aparelho_v1"') && fonte.includes('MARCA_ARMAZEM_MIGRADO = "armazem_migrado_aparelho_v1"'), true);
  t("o prefixo das cenas é pesado no armazém e o do nuvem-sync é o mesmo", [
    lerFonte("../src/armazem/armazem.js").includes('"afty_cena_v1:"'), lerFonte("../src/nuvem/nuvem-sync.js").includes('const PREFIXO_CENA = "afty_cena_v1:"'),
  ], [true, true]);
  t("só grava pelo setItem do aparelho, nunca em IndexedDB direto", [/indexedDB/.test(fonte), (fonte.match(/\.setItem\(/g) ?? []).length], [false, 1]);
  const gancho = lerFonte("../src/nuvem/nuvem-sync.js");
  t("a nuvem deixa o prefixo das cenas fora da sincronia genérica (RE_CHAVE_VTT)", gancho.includes("const RE_CHAVE_VTT = /^afty_(vtt|cena)_v1:/"), true);
}

if (bad.length) {
  console.log(`${bad.length} FALHARAM de ${ok + bad.length}:\n` + bad.map((x) => "  " + x).join("\n"));
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

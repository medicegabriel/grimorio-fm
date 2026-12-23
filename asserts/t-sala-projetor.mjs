/* T-55 (2026-12-21, E-28, contratos C-11 e C-15 a C-17). O projetor da Sala, src/nuvem/sala-projetor.js, sem banco: as peças
   puras, o Worker e o despertador, o transporte com um Supabase de mentira, e a agenda (150 ms, 4 s, um ciclo por vez, prazo da
   chamada, lote partido, parar e desligar) com relógio e servidor de mentira. O mandato, a Vista Velha, o corte e a Prévia igual às
   linhas estão contra o salas.sql de verdade em supabase/prova-projetor-pglite.mjs. */
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);

// ⚠ O PRIMEIRO import é o próprio projetor, sem o afty-derive: ele é a entrada do Worker, e tem de carregar sozinho e leve.
const antes = performance.now();
const P = await import("../src/nuvem/sala-projetor.js");
const msDoImport = performance.now() - antes;

const bad = [];
let ok = 0;
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
console.warn = () => {};
const ler = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

/* ================================================================ 1. o topo leve e a ligação na página */
{
  const fonte = ler("../src/nuvem/sala-projetor.js");
  const imports = [...fonte.matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1].split("/").pop()).sort();
  t("1. só os contratos, a projeção e a mídia no topo", imports, ["contrato-cena.js", "contrato-sala.js", "contrato-vista.js", "projecao.js", "sala-midia.js"]);
  t("1. nenhum import() dentro dele (o Worker sai num arquivo só)", /\bimport\(/.test(fonte.replace(/\/\*[\s\S]*?\*\//g, "")), false);
  t("1. carrega sozinho em menos de 2 s", msDoImport < 2_000, true);
  const pagina = ler("../src/nuvem/SalaPagina.jsx").replaceAll("\r\n", "\n");
  t("1. a página só baixa o projetor por import()", [/from "\.\/sala-projetor"/.test(pagina), pagina.includes('import("./sala-projetor")')], [false, true]);
  t("1. e só no modelo 2 com dev_vtt", pagina.includes("ligado: !!loja && vtt"), true);
  t("1. a máscara da T-69 entra pelo arquivo dela", pagina.includes('import.meta.glob("./sala-mascara.js")'), true);
  t("1. o Encontro recebe o aoEstado e a Prévia da Sala", pagina.includes("aoEstado: projetor.receber, previaDeJogador: projetor.previaDeJogador"), true);
  const novos = ["../src/nuvem/sala-projetor.js", "../src/nuvem/SalaPagina.jsx", "../supabase/prova-projetor-pglite.mjs", "./t-sala-projetor.mjs"].map(ler).join("\n");
  t("1. sem travessão", novos.includes(String.fromCharCode(0x2014)), false);
  t("1. aviso de tela sem ponto e vírgula", Object.values(P.AVISOS_DO_PROJETOR).filter((a) => /[;]/.test(a)), []);
}

/* ================================================================ 2. as peças puras */
{
  const [a, b] = [P.aparelhoNovo(), P.aparelhoNovo()];
  t("2. o id do aparelho passa na regra do banco e nunca repete", [/^[A-Za-z0-9_-]{1,64}$/.test(a), a !== b], [true, true]);
  const membros = {
    m: { conta: "m", papel: "mestre", nome: "Mestra", epoca_vista: 1 }, b: { conta: "b", papel: "jogador", nome: "Lia", epoca_vista: "3" },
    a: { conta: "a", papel: "espectador", nome: "", epoca_vista: 2 }, x: { conta: "x", papel: "jogador", nome: "Saiu", epoca_vista: 1, removido_em: "2026-12-21" },
  };
  t("2. recebe vista quem é jogador ou espectador ativo, com a época", P.participantesDoBanco(membros).map((p) => [p.id, p.rotulo, p.epoca, p.participante.papel, p.participante.controla]),
    [["a", "Participante", 2, "espectador", []], ["b", "Lia", 3, "jogador", []]]);
  t("2. a delegação na forma de C-11", P.delegacaoDoBanco({ id: "d", combatente: "c", de: "m", para: "b", escopo: "mover", ate: "revogar", desde_rodada: "2", desde_vez: null, intervencao: false, encerrada_em: null, motivo: null }),
    { id: "d", combatente: "c", de: "m", para: "b", escopo: "mover", ate: "revogar", desde: { rodada: 2, vez: null }, encerradaEm: null, motivo: null, intervencao: false });
  const e = P.encontroDoBanco({ status: "ativo", combatentes: [{ id: "c1", nome: "Velho", visao: "aberta", flags: { abatido: true } }, { id: "c2", nome: "Sem Resumo" }] },
    [{ combatente: "c1", tipo: "criatura", nome: "Novo", visao: "oculta", dono: null }]);
  t("2. o corte do banco vence o documento, e quem não tem resumo fica de fora", e.combatentes, [{ id: "c1", nome: "Novo", visao: "oculta", flags: { abatido: true }, tipo: "criatura", iniciativa: { total: 0, mod: 0 }, dono: null }]);
  t("2. a iniciativa que falta vira zero, e a que veio fica", [undefined, null, { rolagem: null, mod: 2, total: null, manual: false }, { rolagem: 9, mod: 1, total: 10, manual: true }]
    .map((iniciativa) => P.encontroDoBanco({ combatentes: [{ id: "c1", iniciativa }] }, [{ combatente: "c1", tipo: "personagem", nome: "N" }]).combatentes[0].iniciativa),
  [{ total: 0, mod: 0 }, { total: 0, mod: 0 }, { rolagem: null, mod: 2, total: 0, manual: false }, { rolagem: 9, mod: 1, total: 10, manual: true }]);
  t("2. sem a regra, as opções nascem desligadas", P.opcoesDaVista({ regras: { modo: "livre" } }), { visaoCompartilhada: false, visaoNoEscuroEmEscuridaoMagica: false });
  t("2. as regras do movimento: só as duas da mesa, com o padrão", [P.regrasDeMovimentoDaMesa({ regras: { mesa: { movimento: { limitar: "sugerir", diagonal: "alternada", armas: "armada" } } } }), P.regrasDeMovimentoDaMesa({})],
    [{ diagonal: "alternada", limitarAoDeslocamento: "sugerir" }, { diagonal: "chebyshev", limitarAoDeslocamento: "nao" }]);
  t("2. e só o verdadeiro liga", P.opcoesDaVista({ regras: { visao: { compartilhadaEntreJogadores: true, visaoNoEscuroEmEscuridaoMagica: 1 } } }), { visaoCompartilhada: true, visaoNoEscuroEmEscuridaoMagica: false });
  t("2. o bloco além da imagem sai (7 colunas por 2 linhas)", P.blocosDaImagem([0, 6, 7, 8, 14, 15, 16], { colunas: 7, linhas: 2 }), [0, 6, 8, 14]);
  t("2. sem a grade da imagem, nenhum bloco", P.blocosDaImagem([0, 1], null), []);
  t("2. o tamanho no banco conta os espaços do jsonb", [P.bytesNoBanco({ a: [1, 2, { b: "é", c: {} }], d: null, e: [] }), P.bytesNoBanco(null)],
    [Buffer.byteLength('{"a": [1, 2, {"b": "é", "c": {}}], "d": null, "e": []}'), 4]);
}
{
  const conta = (nome, n, peso = 10) => ({ conta: nome, envios: Array.from({ length: n }, (_, i) => ({ item: { i, s: "x".repeat(peso) } })) });
  const forma = (lotes) => lotes.map((l) => l.map((c) => [c.conta, c.envios.length]));
  t("2. junta as contas até o teto de itens, sem partir nenhuma", forma(P.dividirEmLotes([conta("a", 3), conta("b", 3), conta("c", 3)], { itens: 7 })), [[["a", 3], ["b", 3]], [["c", 3]]]);
  t("2. e até o teto de bytes", forma(P.dividirEmLotes([conta("a", 1, 100), conta("b", 1, 100)], { bytes: 150 })), [[["a", 1]], [["b", 1]]]);
  t("2. a conta que sozinha passa do teto é partida", forma(P.dividirEmLotes([conta("a", 5)], { itens: 2 })), [[["a", 2]], [["a", 2]], [["a", 1]]]);
  t("2. nada a gravar, nenhum lote", P.dividirEmLotes([]), []);
  t("2. o teto do lote é o do banco, com folga nos bytes", [P.ITENS_POR_LOTE, P.BYTES_POR_LOTE < 8 * 1024 * 1024], [400, true]);
}
{
  const r = (online, extra = {}) => ({ fase: "pronta", online, membros: { m: { papel: "mestre" }, c: { papel: "mestre", removido_em: "x" }, j: { papel: "jogador" } }, ...extra });
  t("2. Vista Pausada Sem Mestre: só com nenhum Mestre ativo à vista", [r(["j"]), r(["j", "m"]), r(["j", "c"]), r(["j"], { fase: "conectando" }), null].map(P.semMestre), [true, false, true, false, false]);
  t("2. o texto do aviso", P.AVISOS_DO_PROJETOR.SEM_MESTRE, "Vista Pausada Sem Mestre");
}

/* ================================================================ 3. o Worker, a troca e o despertador */
{
  const criados = [];
  let modo = "normal";
  const criarWorker = () => {
    const w = { recebidos: [], calcular: P.criarCalculador(), terminate() { this.fora = true; } };
    w.postMessage = (m) => {
      w.recebidos.push(structuredClone(m));
      if (m.tipo === "esperar") { if (modo === "desperta") queueMicrotask(() => w.onmessage?.({ data: { id: m.id } })); return; }
      queueMicrotask(() => {
        if (modo === "quebra") { w.onerror?.({}); return; }
        w.onmessage?.({ data: structuredClone(modo === "erra" ? { id: m.id, erro: true } : { id: m.id, resultado: w.calcular(m.pedido), ms: 2 }) });
      });
    };
    criados.push(w);
    return w;
  };
  const c = P.criarCalculo({ criarWorker });
  const cena = { id: "c1", largura: 512, altura: 512, grade: { celulaPx: 64, metrosPorCelula: 1 }, ambiente: { luz: "plena" }, pisos: [{ id: "p", paredes: [], portas: [] }] };
  const pedido = (versao = 1) => ({
    vivas: ["c1"], cenas: [{ cenaId: "c1", versao, cena }], nevoas: [],
    grupos: [{ cenaId: "c1", nevoa: null, participantes: [{ conta: "a", papel: "jogador", controla: [] }], opcoes: { versaoAlgoritmo: 1, levado: false }, memorias: {}, anteriores: {},
      canonico: { piso: "p", tokens: [{ id: "pj", cenaId: "c1", piso: "p", x: 100, y: 100, tipo: "personagem", nome: "Lia", lado: 1 }], visoes: {}, donos: { pj: "a" }, delegacoes: [] } }],
  });
  const r1 = await c.calcular(pedido());
  t("3. o Worker devolve a vista de cada conta", [r1.vistas[0][0].conta, r1.vistas[0][0].vista.tokens.map((x) => x.combatenteId), r1.ms], ["a", ["pj"], 2]);
  await c.calcular(pedido());
  await c.calcular(pedido(2));
  t("3. a cena só viaja quando a versão muda", criados[0].recebidos.map((m) => m.pedido.cenas.length), [1, 0, 1]);
  modo = "erra";
  t("3. o erro do cálculo recusa o pedido", await c.calcular(pedido(2)).catch((e) => e.message), "Projetor Falhou");
  modo = "quebra";
  t("3. o Worker que quebra recusa e sai", [await c.calcular(pedido(2)).catch((e) => e.message), criados[0].fora], ["Projetor Parou", true]);
  modo = "normal";
  await c.calcular(pedido(2));
  t("3. o seguinte nasce novo e recebe a cena inteira", [criados.length, criados[1].recebidos[0].pedido.cenas.length], [2, 1]);

  modo = "desperta";
  const esperou = performance.now();
  let vezes = 0;
  await new Promise((r) => { c.relogio.depois(() => { vezes++; r(); }, 40); });
  await new Promise((r) => setTimeout(r, 60));
  t("3. aba oculta: o timer do Worker acorda antes do da página, e uma vez só", [vezes, performance.now() - esperou < 5_000], [1, true]);
  modo = "normal";
  let tocou = false;
  await new Promise((r) => { c.relogio.depois(r, 5); });
  t("3. sem o Worker responder, o da página serve", true, true);
  c.relogio.depois(() => { tocou = true; }, 5)();
  await new Promise((r) => setTimeout(r, 20));
  t("3. cancelado não toca", tocou, false);
  c.desligar();
  t("3. desligar encerra o Worker", criados[1].fora, true);

  const semWorker = P.criarCalculo({ criarWorker: () => { throw new Error("CSP"); } });
  t("3. sem Worker, calcula no próprio fio", (await semWorker.calcular(pedido())).vistas[0][0].vista.tokens.length, 1);
  semWorker.desligar();
}

/* ================================================================ 4. o transporte, com o Supabase de mentira */
{
  const eventos = [];
  let soltar = null;
  const canais = [];
  const sb = {
    from: (tabela) => {
      const q = { tabela, filtros: [] };
      const eu = {
        select(c) { q.colunas = c; return eu; }, eq(c, v) { q.filtros.push(["eq", c, v]); return eu; }, in(c, v) { q.filtros.push(["in", c, v]); return eu; },
        is(c, v) { q.filtros.push(["is", c, v]); return eu; }, order(c) { q.ordem = c; return eu; },
        async range(de, ate) { eventos.push([tabela, de, ate, q.filtros, q.ordem]); if (tabela === "ruim") return { error: { message: "Failed to fetch" } }; return { data: Array.from({ length: de ? 3 : 1000 }, (_, i) => de + i) }; },
      };
      return eu;
    },
    realtime: { setAuth: async () => { eventos.push("setAuth"); } },
    channel(topico, opcoes) { const c = { topico, opcoes, ouve: [], on(_, f) { this.ouve.push(f); return this; }, subscribe(fn) { this.estado = fn; } }; canais.push(c); return c; },
    removeChannel: (c) => new Promise((r) => { eventos.push(["sai", c.topico]); soltar = r; }),
  };
  const tr = P.transporteDoProjetor({ cliente: async () => sb, rpc: async () => "ok" });
  t("4. lê em páginas de mil até acabar", (await tr.ler("sala_tokens", "a", { igual: { sala_id: "s" }, em: { cena_id: ["c"] }, nulo: ["encerrada_em"], ordem: "id" })).length, 1003);
  t("4. com os filtros e a ordem em todas", eventos.slice(0, 2), [0, 1000].map((de) => ["sala_tokens", de, de + 999, [["eq", "sala_id", "s"], ["in", "cena_id", ["c"]], ["is", "encerrada_em", null]], "id"]));
  t("4. a leitura que falha é queda de rede", await tr.ler("ruim", "a", { ordem: "id" }).catch((e) => e.rede), true);
  eventos.length = 0;
  let entrou = 0;
  const vindas = [];
  const sair = await tr.ouvir("sala:s:p:m:1", ["sala_tokens", "sala_nevoa"], "s", (x) => vindas.push(x), () => { entrou++; });
  t("4. canal privado, com o token antes e o filtro da Sala", [eventos, canais[0].opcoes, canais[0].ouve.map((o) => [o.table, o.filter, o.event])],
    [["setAuth"], { config: { private: true } }, [["sala_tokens", "sala_id=eq.s", "*"], ["sala_nevoa", "sala_id=eq.s", "*"]]]);
  canais[0].estado("CHANNEL_ERROR");
  canais[0].estado("SUBSCRIBED");
  t("4. só a entrada de verdade conta", entrou, 1);
  sair();
  let reabriu = false;
  const segundo = tr.ouvir("sala:s:p:m:1", ["sala_tokens"], "s", () => {}).then(() => { reabriu = true; });
  await new Promise((r) => setTimeout(r, 5));
  t("4. o mesmo tópico só reabre depois de o velho sair", [reabriu, canais.length], [false, 1]);
  soltar();
  await segundo;
  t("4. e aí nasce um canal novo", [reabriu, canais.length], [true, 2]);
}

/* ================================================================ 5. a agenda, com relógio e servidor de mentira */

let noAr = 0;
const quieto = async () => { for (let n = 0; n < 4;) { await new Promise((r) => setImmediate(r)); n = noAr ? 0 : n + 1; } };
function mundo(extra = {}) {
  let agora = 1_000_000;
  let timers = [];
  const relogio = {
    agora: () => agora,
    depois(fn, ms) { const x = { em: agora + ms, fn }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; },
    pendentes: () => timers.length,
    async avancar(ms) {
      const ate = agora + ms;
      await quieto();
      for (;;) {
        const x = timers.filter((y) => y.em <= ate).sort((a, b) => a.em - b.em)[0];
        if (!x) break;
        timers = timers.filter((y) => y !== x);
        agora = Math.max(agora, x.em);
        x.fn();
        await quieto();
      }
      agora = ate;
    },
  };
  const s = {
    versao: 1, chamadas: [], canais: [], recusar: null, pendurar: null, aoMesmoTempo: 0, maximo: 0,
    tabelas: {
      sala_encontro: [{ versao: 1, documento: { combatentes: [{ id: "pj", tipo: "personagem", nome: "Lia", iniciativa: {} }, { id: "px", tipo: "personagem", nome: "Rui", iniciativa: {} }] } }],
      sala_cenas: [{ cena_id: "c1", versao: 1, dados: { largura: 512, altura: 512, grade: { celulaPx: 64, metrosPorCelula: 1 }, ambiente: { luz: "plena" }, pisos: [{ id: "p", paredes: [], portas: [] }] } }],
      sala_tokens: ["pj", "px"].map((c, i) => ({ combatente: c, cena_id: "c1", piso: "p", x: "100", y: 100 + i * 64, elevacao: 0, escondido: false, versao: 1 })),
      sala_nevoa: [], sala_delegacoes: [], sala_memorias: [],
      sala_membros: [{ conta: "m", papel: "mestre", nome: "M", epoca_vista: 1 }, { conta: "a", papel: "jogador", nome: "Lia", epoca_vista: 1 }, { conta: "b", papel: "jogador", nome: "Rui", epoca_vista: 1 }],
      sala_resumos: [["pj", "a", "Lia"], ["px", "b", "Rui"]].map(([combatente, dono, nome]) => ({ combatente, tipo: "personagem", dono, visao: null, nome, atualizado_em: "t1" })),
    },
  };
  const gravacoes = () => s.chamadas.filter((c) => c.nome === "gravar_vistas");
  const transporte = {
    async rpc(nome, args) {
      s.chamadas.push({ nome, args, em: agora });
      if (s.pendurar?.(nome)) return new Promise(() => {});
      noAr++;
      try {
        await new Promise((r) => setImmediate(r));
        const recusa = s.recusar?.(nome, args);
        if (recusa) throw recusa;
        if (nome === "assumir_projetor") return { mandato: true, venceEm: new Date(agora + 10_000).toISOString(), versaoCanonica: s.versao };
        s.aoMesmoTempo++;
        s.maximo = Math.max(s.maximo, s.aoMesmoTempo);
        await new Promise((r) => setImmediate(r));
        s.aoMesmoTempo--;
        return { gravadas: args.p_lote.length, recusadas: [] };
      } finally { noAr--; }
    },
    async ler(tabela) { return structuredClone(s.tabelas[tabela]); },
    async ouvir(topico, tabelas, salaId, fn, aoEntrar) { const c = { topico, fn }; s.canais.push(c); await extra.antesDeOuvir?.(); aoEntrar?.(); return () => { c.saiu = true; }; },
  };
  const calcular = P.criarCalculador();
  const projetor = P.criarProjetorDaSala({
    salaId: "s", conta: "m", epoca: 1, transporte, relogio, armazem: null,
    calculo: { calcular: async (p) => ({ vistas: calcular(p), ms: 1 }), desligar() { s.calculoFora = true; } },
    tokensDoMapa: ({ encontro, chave }) => encontro.combatentes.map((c) => ({ id: c.id, ...chave.tokens[c.id], lado: 1 })),
    canonicoDaPrevia: ({ cena, piso, encontro, tokensDoPiso, sala }) => ({
      cena, piso, visoes: {}, donos: Object.fromEntries(encontro.combatentes.map((c) => [c.id, c.dono?.conta])), delegacoes: sala.delegacoes,
      tokens: tokensDoPiso.map((k) => ({ ...k, cenaId: "c1", piso, tipo: "personagem", nome: "N" })),
    }),
    ...extra.opcoes,
  });
  return { s, relogio, projetor, gravacoes };
}
const LOCAL = { espacos: {}, resumos: {} };
const erroDe = (codigo, mais = {}) => Object.assign(new Error(codigo), { codigo, ...mais });
const moverPj = (s, x) => { s.versao++; s.tabelas.sala_tokens[0] = { ...s.tabelas.sala_tokens[0], x, versao: s.versao }; };

{
  const faixas = (n) => ({ celulaPx: 1, faixas: Array.from({ length: n }, (_, i) => [i, 10, 10]) });
  t("5. a própria cabe por parte, e não só no total dela", [P.propriaCabe(null), P.propriaCabe({ memoria: faixas(100), portas: [] }), P.propriaCabe({ memoria: faixas(2600), portas: [] }),
    P.propriaCabe({ memoria: null, portas: Array.from({ length: 4000 }, (_, i) => ({ id: "porta-" + i, estado: "trancada" })) })], [true, true, false, false]);
}
{
  // A memória vem do banco (A33), e a cópia que um build anterior deixou no aparelho sai.
  const m = new Map([[P.CHAVE_DO_PROJETOR("s"), "{}"], ["outra", "1"]]);
  const armazem = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  const { s, relogio, projetor, gravacoes } = mundo({ opcoes: { armazem } });
  // A célula 0 da linha 0 Lia viu com o próprio, e a 1 pelos outros. Longe do olho dela não faz diferença: a cena é aberta.
  s.tabelas.sala_cenas[0].dados.pisos[0].paredes = [{ id: "w", a: [0, 64], b: [512, 64] }];
  s.tabelas.sala_memorias = [{ conta: "a", cena_id: "c1", piso: "p", memoria: { celulaPx: 64, faixas: [[0, 0, 1]] }, portas: [], propria: { memoria: { celulaPx: 64, faixas: [[0, 0, 0]] }, portas: [] } }];
  await relogio.avancar(0);
  projetor.receber(LOCAL);
  await relogio.avancar(150);
  const daLia = gravacoes()[0].args.p_lote.find((i) => i.conta === "a");
  const naLinha0 = (x) => x.faixas.filter(([l]) => l === 0);
  t("5. quem assume parte da memória do banco, com a própria à parte", [naLinha0(daLia.area.memoria), naLinha0(daLia.lembranca.propria.memoria)], [[[0, 0, 1]], [[0, 0, 0]]]);
  t("5. a cópia de um build anterior sai do aparelho, e só ela", [...m.keys()], ["outra"]);
  // O corte do banco com a época nova: lê de novo, e só a memória de Lia.
  s.tabelas.sala_membros[1].epoca_vista = 2;
  s.tabelas.sala_memorias[0].memoria = { celulaPx: 64, faixas: [[0, 0, 0]] };
  s.versao++;
  s.canais[0].fn("sala_membros");
  await relogio.avancar(150);
  t("5. a época nova relê a memória cortada", naLinha0(gravacoes().at(-1).args.p_lote.find((i) => i.conta === "a").area.memoria), [[0, 0, 0]]);
  projetor.desligar();
}
{
  const { s, relogio, projetor, gravacoes } = mundo();
  await relogio.avancar(0);
  projetor.receber(LOCAL);
  await relogio.avancar(150);
  t("5. o primeiro lote aos 150 ms", gravacoes().map((c) => c.args.p_lote.length), [2]);
  // Uma mudança a cada 50 ms, dez vezes: a janela não recomeça, então sai um lote por janela.
  const inicio = relogio.agora();
  for (let i = 0; i < 10; i++) { moverPj(s, 110 + i); s.canais[0].fn("sala_tokens"); await relogio.avancar(50); }
  await relogio.avancar(200);
  const saidas = gravacoes().slice(1).map((c) => c.em - inicio);
  t("5. mudança atrás de mudança não adia sem fim", [saidas[0], saidas.length >= 3], [150, true]);
  t("5. a última posição chegou", gravacoes().at(-1).args.p_lote[0].tokens.find((x) => x.combatenteId === "pj").x, 119);
  t("5. um lote por vez", s.maximo, 1);
  const n = gravacoes().length;
  projetor.receber({ ...LOCAL });
  await relogio.avancar(300);
  t("5. o mesmo estado da tela não pede ciclo", gravacoes().length, n);
  const renovacoes = s.chamadas.filter((c) => c.nome === "assumir_projetor").length;
  await relogio.avancar(20_000);
  t("5. parado: só a renovação de 4 em 4 s", [s.chamadas.filter((c) => c.nome === "assumir_projetor").length - renovacoes, gravacoes().length - n], [5, 0]);

  // Uma conta que o banco recusa derruba o lote: as outras vão sozinhas.
  s.recusar = (nome, args) => (nome === "gravar_vistas" && args.p_lote.some((i) => i.conta === "a") ? erroDe("Operação Grande Demais") : null);
  moverPj(s, 200);
  s.canais[0].fn("sala_tokens");
  await relogio.avancar(150);
  t("5. o lote recusado vai conta a conta, e só a dela fica de fora", [gravacoes().slice(-3).map((c) => c.args.p_lote.map((i) => i.conta)), projetor.ler().contas],
    [[["a", "b"], ["a"], ["b"]], [{ conta: "a", nome: "Lia", aviso: "Vista Acima do Limite" }]]);
  s.recusar = null;

  // A chamada pendurada: passa do prazo, conta como queda, e depois volta.
  s.pendurar = () => true;
  await relogio.avancar(17_000);
  t("5. chamada sem resposta: solta no prazo e diz Sem Conexão", projetor.ler().fase, "semConexao");
  s.pendurar = null;
  const m = gravacoes().length;
  await relogio.avancar(20_000);
  t("5. a rede volta: conduz e regrava tudo", [projetor.ler().fase, gravacoes().length > m, gravacoes().at(-1).args.p_lote.length], ["conduzindo", true, 2]);

  projetor.desligar();
  const total = s.chamadas.length;
  await relogio.avancar(60_000);
  t("5. desligado: canal fora, cálculo fora, nenhum timer, nenhuma chamada", [s.canais.every((c) => c.saiu), s.calculoFora, relogio.pendentes(), s.chamadas.length - total], [true, true, 0, 0]);
}
{
  let abrir = null;
  const { s, relogio, projetor } = mundo({ antesDeOuvir: () => new Promise((r) => { abrir = r; }) });
  await relogio.avancar(0);
  projetor.desligar();
  abrir();
  await quieto();
  t("5. desligar com o canal ainda abrindo não deixa canal vivo (StrictMode)", s.canais.map((c) => c.saiu), [true]);
}
{
  for (const [codigo, fase, aviso] of [["Atualize a Página", "parado", "Atualize a Página"], ["Sala Fechada", "parado", null], ["Modelo Errado", "parado", null], ["Sem Permissão", "parado", null], ["Mapa Desligado", "mapaDesligado", null]]) {
    const { s, relogio, projetor } = mundo();
    s.recusar = () => erroDe(codigo);
    projetor.receber(LOCAL);
    await relogio.avancar(20_000);
    t(`5. ${codigo} ao assumir`, [projetor.ler().fase, projetor.ler().aviso, s.chamadas.length], [fase, aviso, 1]);
    projetor.desligar();
  }
}
{
  // A cena de uma versão mais nova do app: esta não sabe o que ela esconde.
  const { s, relogio, projetor, gravacoes } = mundo();
  s.tabelas.sala_cenas[0].dados.versao = 999;
  projetor.receber(LOCAL);
  await relogio.avancar(400);
  t("5. cena de versão futura não é projetada", gravacoes().length, 0);
  projetor.desligar();
}
{
  // A época errada na abertura (o cliente ainda não tinha os membros): o primeiro ciclo acerta o tópico.
  const { s, relogio, projetor } = mundo({ opcoes: { epoca: 0 } });
  projetor.receber(LOCAL);
  await relogio.avancar(400);
  t("5. o tópico segue a época deste Mestre", s.canais.map((c) => [c.topico, c.saiu === true]), [["sala:s:p:m:0", true], ["sala:s:p:m:1", false]]);
  projetor.desligar();
}

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

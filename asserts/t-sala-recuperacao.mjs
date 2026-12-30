/* FECHAR SEM O CRIADOR E RECUPERAR O ENCONTRO COM A CENA E A MÍDIA (VTT, tarefa T-66, 2026-12-15).

   `src/nuvem/sala-recuperacao.js`, plano PLANO-VTT-GRIMORIO-v1.2, seções 4.3, 4.5, 4.6, 4.8 e 4.10 (C-15 e C-22). Sem rede:
     1. as peças puras: a numeração dos blocos (passo 8), a montagem do Finalizado com o ENCERRAR pendente (uma vez só, e
        nunca sobre documento já Finalizado), a chave do VTT com a cena ativa, a cena com a névoa, o plano da mídia (o que o
        aparelho tem pelo SHA-256 não baixa) e o mapa remontado;
     2. uma Sala inteira contra um banco de mentira, com a loja de cenas e o depósito de mídia de verdade (em memória): a
        confirmação vem por último, e cada falha (sem endereço da mídia, sem espaço, cena de versão nova, a chave que não
        grava) deixa sem confirmar, com o aviso Encontro a Recuperar; o Encontro Reaberto fica; a sessão do personagem do
        criador volta só se a da Sala for a mais nova; sem dev_vtt, só o Finalizado.

   Com o caminho do PGlite (`node asserts/t-sala-recuperacao.mjs <dist do @electric-sql/pglite>`, ou PGLITE_DIST no ambiente)
   o roteiro roda contra `supabase/salas.sql` e `supabase/sala-midia.sql` de verdade, com o criador, o co-Mestre e um jogador:
   a varredura fecha com a luta ativa e a recuperação roda o ENCERRAR uma vez, o Fechar do co-Mestre manda o ENCERRAR pelo
   lance e a recuperação não repete, a mídia só entra na fila depois da confirmação ou no fim da janela, e o Reabrir volta à
   mesma rodada e à mesma Vez. Sem o caminho, essa parte é pulada e dita no fim. */
import { register } from "node:module";
import { IDENTIDADES } from "../supabase/prova-apoio.mjs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
const A = new URL("../src/systems/afty/", import.meta.url).href;
const E = A + "encontros/";
const N = new URL("../src/nuvem/", import.meta.url).href;
await import(A + "afty-derive.js");
await import(E + "motores/index.js");
const M = await import(E + "modelo.js");
const { redutorDoEncontro, mundoDe } = await import(E + "redutor.js");
const L = await import(N + "sala-lance.js");
const R = await import(N + "sala-recuperacao.js");
const { ErroDaSala } = await import(N + "sala-rede.js");
const { idDoFinalizado, salasRecebidas } = await import(N + "sala-fechamento.js");
const { chaveDaSessao } = await import(A + "ficha/ficha-sessao.js");
const { criarDepositoDeMidia, adaptadorEmMemoria } = await import(E + "vtt/midia.js");
const { criarLojaDeCenas } = await import(E + "vtt/cena-loja.js");
const { TETOS_SALA } = await import(E + "vtt/contrato-sala.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esperado)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const SALA = "00000000-0000-4000-8000-000000000001";
const SHA = (n) => n.toString(16).padStart(2, "0").repeat(32);
const encerrados = (e) => (e.log ?? []).filter((l) => l.mensagem === "Combate encerrado.").length;

function webp(n, semente = 1) {
  const b = new Uint8Array(Math.max(n, 20));
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(b.buffer).setUint32(4, b.length - 8, true);
  b.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x4c], 8);
  new DataView(b.buffer).setUint32(16, b.length - 20, true);
  for (let i = 20; i < b.length; i++) b[i] = (i * 31 + semente) & 255;
  return b;
}
const sha256 = async (bytes) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (x) => x.toString(16).padStart(2, "0")).join("");

/* ---------------------------------------------------------------- o Encontro de teste */

function encontroPreparado(salaId = SALA) {
  const e = M.criarEncontro({ nome: "Mesa", grupo: "site", id: "enc1" });
  return M.normalizarEncontro({
    ...e,
    sala: { id: salaId, codigo: "ABCD", modelo: 2 },
    combatentes: [
      { id: "lobo", tipo: "criatura", motor: "afty", nome: "Lobo", ficha: { name: "Lobo" }, sessao: { dur: 3 }, iniciativa: { rolagem: 15, mod: 0, total: 15 } },
      { id: "m1", tipo: "marcador", nome: "Guarda", iniciativa: { rolagem: 10, mod: 0, total: 10 } },
      { id: "m2", tipo: "marcador", nome: "Arqueiro", iniciativa: { rolagem: 5, mod: 0, total: 5 } },
    ],
  });
}
const comecado = (e) => redutorDoEncontro(mundoDe(e, {}), { tipo: "COMECAR", rolagens: {} }).encontro;
const passado = (e) => redutorDoEncontro(mundoDe(e, {}), { tipo: "PROXIMO_TURNO" }).encontro;

/* ================================================================ 1. as peças puras */

t("blocos: passo 8, de 0 a 63", [R.posicaoDoBloco(0), R.posicaoDoBloco(9), R.posicaoDoBloco(63), R.indiceDoBloco(7, 7), R.indiceDoBloco(2, 1)],
  [{ coluna: 0, linha: 0 }, { coluna: 1, linha: 1 }, { coluna: 7, linha: 7 }, 63, 10]);
t("blocos: o lado é o do contrato e cabem 64 num piso", [R.LADO_DO_BLOCO, R.LADO_DO_BLOCO * R.BLOCOS_POR_LINHA, R.BLOCOS_POR_LINHA ** 2], [TETOS_SALA.blocoPx, 4096, 64]);
t("avisos em Title Case", Object.values(R.AVISOS_RECUPERACAO), ["Encontro Recuperado", "Encontro a Recuperar", "Recuperar"]);

{
  const ativo = passado(comecado(encontroPreparado()));
  const doc = L.documentoDoEncontro(ativo);
  const rec = {
    documento: doc, encerrarPendente: true, fechadaEm: "2026-12-15T10:00:00Z",
    fichas: [{ combatente: "lobo", parte: "ficha", dados: { name: "Lobo" } }, { combatente: "lobo", parte: "sessao", dados: { dur: 2 } }],
  };
  const a = R.finalizadoRecuperado({ rec, salaId: SALA, membros: [{ conta: "c1", nome: "Caio" }] });
  const b = R.finalizadoRecuperado({ rec: clone(rec), salaId: SALA, membros: [{ conta: "c1", nome: "Caio" }] });
  t("pendente e Em Combate: o ENCERRAR roda", [a.encerrou, a.encontro.status, a.encontro.ativoId, encerrados(a.encontro)], [true, "finalizado", null, 1]);
  t("o ENCERRAR leva a Vez e a rodada de quando parou", [a.encontro.ultimaVirada?.de?.ativoId ?? null, a.encontro.rodada], [ativo.ativoId, ativo.rodada]);
  const semHora = (x) => ({ ...x, atualizadoEm: 0, log: x.log.map((l) => ({ ...l, id: "", em: 0, lote: "" })), ultimaVirada: x.ultimaVirada ? { ...x.ultimaVirada, quando: 0, id: "" } : null });
  t("a mesma resposta dá o mesmo Finalizado (tentar de novo não encerra duas vezes)", JSON.stringify(semHora(a.encontro)) === JSON.stringify(semHora(b.encontro)), true);
  t("a ficha da criatura volta do banco", a.encontro.combatentes.find((c) => c.id === "lobo").ficha.name, "Lobo");
  t("a Sala do Finalizado: modelo 2, fechada, com os membros", [a.encontro.sala.modelo, a.encontro.sala.fechadaEm, a.encontro.sala.membros], [2, rec.fechadaEm, { c1: "Caio" }]);
  const jaFim = R.finalizadoRecuperado({ rec: { ...rec, documento: { ...doc, status: "finalizado", ativoId: null }, encerrarPendente: true }, salaId: SALA });
  t("documento já Finalizado: nada se refaz, mesmo com a marca", [jaFim.encerrou, encerrados(jaFim.encontro)], [false, 0]);
  const peloFechar = R.finalizadoRecuperado({ rec: { ...rec, encerrarPendente: false }, salaId: SALA });
  t("sem a marca (o Fechar já mandou o lance): nada se refaz", [peloFechar.encerrou, encerrados(peloFechar.encontro)], [false, 0]);
  const local = { ...encontroPreparado(), id: "enc-local", sala: { id: SALA, codigo: "ZZZZ", modelo: 2 } };
  t("o Encontro local dá o id e o código", [R.finalizadoRecuperado({ rec, salaId: SALA, local }).encontro.id, R.finalizadoRecuperado({ rec, salaId: SALA, local }).encontro.sala.codigo], ["enc-local", "ZZZZ"]);
  t("documento ilegível volta null", R.finalizadoRecuperado({ rec: { documento: null }, salaId: SALA }), null);
  const comNota = { ...rec, fichas: [...rec.fichas, { combatente: "lobo", parte: "mestre", dados: { narratorNotes: "Segredo" } }] };
  t("o Finalizado recuperado leva as notas do Mestre",
    R.finalizadoRecuperado({ rec: comNota, salaId: SALA }).encontro.combatentes.find((x) => x.id === "lobo").ficha.narratorNotes, "Segredo");

  // Reabrir o Finalizado recuperado volta à luta na mesma rodada e na mesma Vez.
  const reaberto = redutorDoEncontro(mundoDe(a.encontro, a.sessoes), { tipo: "REABRIR" }).encontro;
  t("Reabrir o recuperado: Em Combate, mesma rodada, mesma Vez", [reaberto.status, reaberto.rodada, reaberto.ativoId], ["ativo", ativo.rodada, ativo.ativoId]);
}

{
  const doBanco = { movimento: { modo: "livre", excecoes: { lobo: "naVez" } }, tokens: { lobo: { cenaId: "c2", piso: "p1", x: 10, y: 20, versao: 3 }, m1: { cenaId: "c2", piso: "p1", x: 1, y: 1 }, m2: { cenaId: "c1", piso: "p1", x: 2, y: 2 } } };
  const k = R.chaveRecuperada({ versao: 1, encontroId: "enc1", cenaAtiva: null, movimento: { modo: "naVez", diagonal: "alternada" }, automacao: { pausada: true } }, doBanco, ["c1", "c2"]);
  t("chave: posições do banco, movimento por cima, diagonal e automação do aparelho ficam",
    [k.tokens.lobo.x, k.movimento.modo, k.movimento.diagonal, k.movimento.excecoes.lobo, k.automacao.pausada], [10, "livre", "alternada", "naVez", true]);
  t("chave: sem cena ativa, a da maioria dos tokens", k.cenaAtiva, "c2");
  t("chave: a cena ativa do aparelho fica quando ainda existe", R.chaveRecuperada({ cenaAtiva: "c1" }, doBanco, ["c1", "c2"]).cenaAtiva, "c1");
  t("chave: a que sumiu dá lugar à da maioria", R.chaveRecuperada({ cenaAtiva: "velha" }, doBanco, ["c1", "c2"]).cenaAtiva, "c2");
  t("chave: sem tokens, a primeira cena", R.chaveRecuperada({}, { tokens: {} }, ["c9"]).cenaAtiva, "c9");
  t("chave: sem tokens no banco, os do aparelho ficam", R.chaveRecuperada({ tokens: { x: { cenaId: "c1" } } }, { tokens: {} }, []).tokens.x.cenaId, "c1");
}

const cenaDoBanco = (id = "c1", midia = SHA(1)) => ({
  cenaId: id, versao: 2,
  dados: { id, versao: 1, nome: "Taverna", largura: 1000, altura: 600, grade: { celulaPx: 70 }, atualizadoEm: 5,
    pisos: [{ id: "p1", nome: "Térreo", mapas: [{ midia, x: 0, y: 0, largura: 1000, altura: 600 }], paredes: [], portas: [] }] },
  nevoa: { p1: { ligada: true, passos: [{ modo: "revelar", forma: { tipo: "retangulo", x: 0, y: 0, largura: 100, altura: 100 } }] } },
});

{
  const c = R.cenaRecuperada(cenaDoBanco());
  t("cena: a névoa do banco entra no piso", [c.futura, c.cena.id, c.cena.pisos[0].nevoa.ligada], [false, "c1", true]);
  t("cena: versão mais nova não é tocada", R.cenaRecuperada({ cenaId: "x", dados: { id: "x", versao: 99 } }).futura, true);
  t("cena: sem dados, null", R.cenaRecuperada({ cenaId: "x", dados: null }), null);
  const tem = new Set([SHA(1)]);
  const midia = [
    { caminho: `${SALA}/c1/p1/0.webp`, sha256: SHA(10), largura: 512, altura: 512 },
    { caminho: `${SALA}/c2/p1/1.webp`, sha256: SHA(11) },
    { caminho: `${SALA}/c2/p1/0.webp`, sha256: SHA(12) },
    { caminho: `${SALA}/retratos/${SHA(20)}.webp`, sha256: SHA(20) },
    { caminho: `${SALA}/materiais/${SHA(1)}.webp`, sha256: SHA(1) },
    { caminho: "lixo", sha256: SHA(30) },
  ];
  const plano = await R.planoDaMidia({ cenas: [R.cenaRecuperada(cenaDoBanco()).cena, R.cenaRecuperada(cenaDoBanco("c2", SHA(2))).cena], midia, tem: async (s) => tem.has(s) });
  t("mídia: o mapa que o aparelho tem não baixa nada", plano.pisos.map((p) => p.cenaId), ["c2"]);
  t("mídia: os blocos do piso que falta, em ordem", plano.pisos[0].blocos.map((b) => b.bloco), [0, 1]);
  t("mídia: só o retrato que falta (o material já está)", plano.avulsas.map((a) => a.sha), [SHA(20)]);
  const remontada = R.comMapaRemontado(R.cenaRecuperada(cenaDoBanco("c2", SHA(2))).cena, "p1", SHA(40));
  t("mídia: o piso passa a mostrar a remontada, do tamanho da cena", remontada.pisos[0].mapas, [{ midia: SHA(40), x: 0, y: 0, largura: 1000, altura: 600, rotacao: 0 }]);
}

/* ================================================================ 2. uma Sala contra um banco de mentira */

function aparelho({ cota = 1e9, usado = 0 } = {}) {
  mem.clear();
  mem.set("dev_vtt", "1");
  const deposito = criarDepositoDeMidia({
    adaptador: adaptadorEmMemoria(), referencias: () => new Set(), estimar: async () => ({ quota: cota, usage: usado }),
    gerar: async (_b, base) => ({ largura: base.largura, altura: base.altura, blocos: [], miniatura: null }),
  });
  const cenas = criarLojaDeCenas({ armazem: globalThis.localStorage, deposito: () => deposito, estadoDoArmazem: () => undefined, ponte: () => undefined });
  return { deposito, lojaDeCenas: () => cenas };
}

function bancoFalso({ rec, recusa = null, grupo = "site" }) {
  const chamadas = [];
  return {
    chamadas,
    sessao: async () => ({ conta: "dono", token: "tk" }),
    minhasSalas: async () => { chamadas.push("minhas"); return []; },
    salasParaRecuperar: async () => { chamadas.push("lista"); return [{ id: SALA, grupo, nome: "Mesa", codigo: "ABCD" }]; },
    recuperar: async () => { chamadas.push("recuperar"); if (recusa) throw new ErroDaSala(recusa); return clone(rec); },
    confirmar: async () => { chamadas.push("confirmar"); return { recuperadaEm: "agora" }; },
    segredo: async () => "",
    membros: async () => [{ conta: "dono", nome: "Mestra" }],
    operacoes: async () => [{ seq: 1, especie: "dano", dados: { valor: 3 }, autor: "co", criado_em: "2026-12-15T09:00:00Z" }],
    publicas: async () => [{ seq: 1, especie: "sistema", publica: { evento: "comecar", rodada: 1 }, criado_em: "2026-12-15T09:00:00Z" }],
  };
}

const BLOCO = webp(64, 7);
const SHA_BLOCO = await sha256(BLOCO);
const REMONTADA = webp(200, 9);
const recBase = () => {
  const ativo = passado(comecado(encontroPreparado()));
  return {
    documento: L.documentoDoEncontro(ativo), encerrarPendente: true, fechadaEm: "2026-12-15T10:00:00Z", recuperadaEm: null,
    fichas: [{ combatente: "lobo", parte: "ficha", dados: { name: "Lobo" } }, { combatente: "lobo", parte: "sessao", dados: { dur: 2 } }],
    chaveVtt: { versao: 1, movimento: { modo: "naVez", excecoes: {} }, tokens: { lobo: { cenaId: "c1", piso: "p1", x: 140, y: 70, elevacao: 0, escondido: false, versao: 4 } } },
    cenas: [cenaDoBanco("c1", SHA(1))],
    midia: [{ caminho: `${SALA}/c1/p1/0.webp`, sha256: SHA_BLOCO, largura: 512, altura: 512 }, { caminho: `${SALA}/c1/p1/1.webp`, sha256: SHA_BLOCO, largura: 488, altura: 512 }],
  };
};
const baixar = (falhar = false) => async ({ caminho, base, token }) => (falhar || !base || token !== "tk" ? { ok: false, aviso: "Sem Acesso à Imagem" } : { ok: true, blob: new Blob([BLOCO]), caminho });
let remontagens = 0;
const remontar = async (blocos) => { remontagens += 1; return { blob: new Blob([REMONTADA]), largura: Math.max(...blocos.map((b) => R.posicaoDoBloco(b.bloco).coluna * 512 + (b.largura ?? 512))), altura: 512 }; };
const lista = () => {
  const itens = [];
  return { grupo: "site", encontros: itens, removerVarios: (ids) => { for (const id of ids) { const i = itens.findIndex((e) => e.id === id); if (i >= 0) itens.splice(i, 1); } }, atualizar: (id, fn) => { const i = itens.findIndex((e) => e.id === id); itens[i] = fn(itens[i]); }, importar: (e) => { const i = itens.findIndex((x) => x.id === e.id); if (i >= 0) itens.splice(i, 1); itens.unshift(e); } };
};
const roda = (banco, ap, extra = {}) => R.recuperarEncontrosDoCriador({ rede: banco, armazem: globalThis.localStorage, ...ap, base: "https://midia.teste", baixar: baixar(), remontar, ...extra });

{
  R.esquecerParaTeste();
  const ap = aparelho();
  const banco = bancoFalso({ rec: recBase() });
  const l = lista();
  let antes = null;
  const [r] = await roda(banco, ap, { lista: () => l, antes: async (viva) => { antes = banco.chamadas.length; t("a do modelo 1 roda antes, com a lista viva", viva === l, true); } });
  t("Sala inteira: recuperada", [r.ok, r.encerrou], [true, true]);
  t("o modelo 1 antes de procurar, e a confirmação por último", [antes, banco.chamadas.at(-1)], [0, "confirmar"]);
  t("confirma uma vez", banco.chamadas.filter((c) => c === "confirmar").length, 1);
  const fim = l.encontros[0];
  t("o Finalizado na lista viva, com o id do documento", [l.encontros.length, fim.id, fim.status, encerrados(fim)], [1, "enc1", "finalizado", 1]);
  t("com o Registro de todas as operações", [fim.registroSala.completas.length, fim.registroSala.publicas.length], [1, 1]);
  const chave = JSON.parse(mem.get("afty_vtt_v1:enc1"));
  t("a chave do VTT com as posições finais e a cena ativa", [chave.tokens.lobo.x, chave.tokens.lobo.y, chave.cenaAtiva, chave.movimento.modo], [140, 70, "c1", "naVez"]);
  const cena = JSON.parse(mem.get("afty_cena_v1:c1"));
  t("a cena gravada com a névoa", [cena.nome, cena.pisos[0].nevoa.ligada], ["Taverna", true]);
  const remontadaSha = await sha256(REMONTADA);
  t("o mapa que faltava remontado dos blocos, e a cena aponta para ele", [remontagens, cena.pisos[0].mapas[0].midia, await ap.deposito.tem(remontadaSha)], [1, remontadaSha, true]);
  t("a Sala marcada como recebida", salasRecebidas(globalThis.localStorage).has(SALA), true);
  t("o aviso Encontro Recuperado", R.estadoDaRecuperacao().recuperados.map((x) => x.nome), ["Mesa"]);
  R.dispensarAviso(SALA);
  t("o aviso sai ao dispensar", R.estadoDaRecuperacao().recuperados.length, 0);
}

{
  // O aparelho que já tem o mapa pelo SHA-256 não baixa nada.
  R.esquecerParaTeste();
  const ap = aparelho();
  const g = await ap.deposito.guardar(new Blob([webp(120, 3)]), { largura: 1000, altura: 600 });
  const rec = recBase();
  rec.cenas = [cenaDoBanco("c1", g.sha256)];
  let baixou = 0;
  const [r] = await roda(bancoFalso({ rec }), ap, { lista: () => lista(), baixar: async () => { baixou += 1; return { ok: false }; } });
  t("já tem a imagem: nada baixa e a cena fica com o original", [r.ok, baixou, JSON.parse(mem.get("afty_cena_v1:c1")).pisos[0].mapas[0].midia], [true, 0, g.sha256]);
}

{
  // Cada falha deixa sem confirmar, com o aviso Encontro a Recuperar.
  const casos = [
    ["sem o endereço da mídia", {}, { base: null }, R.MOTIVOS.SEM_MIDIA],
    ["o bloco não baixa", {}, { baixar: baixar(true) }, R.MOTIVOS.SEM_MIDIA],
    ["sem espaço no navegador", { cota: 1000, usado: 999 }, {}, R.MOTIVOS.SEM_ESPACO],
  ];
  for (const [nome, cota, extra, motivo] of casos) {
    R.esquecerParaTeste();
    const ap = aparelho(cota);
    const banco = bancoFalso({ rec: recBase() });
    const [r] = await roda(banco, ap, { lista: () => lista(), ...extra });
    t(`${nome}: não confirma`, [r.ok, r.motivo, banco.chamadas.includes("confirmar")], [false, motivo, false]);
    t(`${nome}: Encontro a Recuperar`, R.estadoDaRecuperacao().aRecuperar.map((x) => [x.nome, x.motivo]), [["Mesa", motivo]]);
    t(`${nome}: não marca como recebida`, salasRecebidas(globalThis.localStorage).has(SALA), false);
  }
  R.esquecerParaTeste();
  const ap = aparelho();
  const rec = recBase();
  rec.cenas = [{ cenaId: "c1", dados: { id: "c1", versao: 99 } }];
  const banco = bancoFalso({ rec });
  const [r] = await roda(banco, ap, { lista: () => lista() });
  t("cena de versão mais nova: não confirma", [r.ok, r.motivo, banco.chamadas.includes("confirmar")], [false, R.MOTIVOS.CENA_NOVA, false]);

  R.esquecerParaTeste();
  const ap2 = aparelho();
  const banco2 = bancoFalso({ rec: recBase() });
  const setItem = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = (k, v) => { if (k.startsWith("afty_vtt_v1:")) throw new Error("QuotaExceededError"); mem.set(k, String(v)); };
  const [r2] = await roda(banco2, ap2, { lista: () => lista() });
  globalThis.localStorage.setItem = setItem;
  t("a chave do VTT que não grava: não confirma", [r2.ok, r2.motivo, banco2.chamadas.includes("confirmar")], [false, R.MOTIVOS.SEM_ESPACO, false]);

  // O botão Recuperar tenta de novo só aquela Sala, e agora passa.
  const [r3] = await R.tentarDeNovo(SALA, { lista: () => lista(), rede: banco2, ...ap2, base: "https://midia.teste", baixar: baixar(), remontar });
  t("Recuperar de novo: passa e o aviso muda", [r3.ok, R.estadoDaRecuperacao().aRecuperar.length, R.estadoDaRecuperacao().recuperados.length], [true, 0, 1]);
}

/* A imagem avulsa (material e retrato) sobe sem largura e altura na linha do banco: a medida vem dos bytes (2026-12-30). */
function webpMedido(largura, altura, semente) {
  const b = webp(64, semente);
  b[20] = 0x2f;
  new DataView(b.buffer).setUint32(21, (largura - 1) | ((altura - 1) << 14), true);
  return b;
}
{
  const material = webpMedido(1600, 1200, 11);
  const retrato = webpMedido(256, 255, 12);
  const [shaM, shaR] = [await sha256(material), await sha256(retrato)];
  const recAvulsas = (bytesM = material, sha = shaM) => {
    const rec = recBase();
    rec.midia.push(
      { caminho: `${SALA}/materiais/${sha}.webp`, sha256: sha, largura: null, altura: null, bytes: bytesM.byteLength },
      { caminho: `${SALA}/retratos/${shaR}.webp`, sha256: shaR, largura: null, altura: null, bytes: retrato.byteLength },
    );
    return rec;
  };
  const baixarCada = (bytesM) => async ({ caminho }) => ({ ok: true, blob: new Blob([caminho.includes("/materiais/") ? bytesM : caminho.includes("/retratos/") ? retrato : BLOCO]) });
  const medida = async (ap, sha) => { const r = await ap.deposito.registroDe(sha); return r ? [r.largura, r.altura] : null; };

  R.esquecerParaTeste();
  const ap = aparelho();
  const banco = bancoFalso({ rec: recAvulsas() });
  const [r] = await roda(banco, ap, { lista: () => lista(), baixar: baixarCada(material) });
  t("material e retrato sem medidas no banco: recupera e confirma", [r.ok, r.motivo ?? null, banco.chamadas.includes("confirmar")], [true, null, true]);
  t("guardados com o tamanho lido dos bytes", [await medida(ap, shaM), await medida(ap, shaR)], [[1600, 1200], [256, 255]]);

  // Imagem que não se lê não é falta de espaço.
  const ruim = webp(64, 13);
  const shaRuim = await sha256(ruim);
  R.esquecerParaTeste();
  const ap2 = aparelho();
  const banco2 = bancoFalso({ rec: recAvulsas(ruim, shaRuim) });
  const [r2] = await roda(banco2, ap2, { lista: () => lista(), baixar: baixarCada(ruim) });
  t("imagem ilegível: Mídia Indisponível, sem confirmar", [r2.ok, r2.motivo, banco2.chamadas.includes("confirmar")], [false, R.MOTIVOS.SEM_MIDIA, false]);

  // Cota cheia na imagem avulsa continua sendo falta de espaço.
  R.esquecerParaTeste();
  const ap3 = aparelho({ cota: 1000, usado: 999 });
  const rec3 = recAvulsas();
  rec3.cenas = [];
  const [r3] = await roda(bancoFalso({ rec: rec3 }), ap3, { lista: () => lista(), baixar: baixarCada(material) });
  t("cota cheia na avulsa: Sem Espaço no Aparelho", [r3.ok, r3.motivo], [false, R.MOTIVOS.SEM_ESPACO]);
}

{
  // Quem envia sem dizer o tamanho (material e retrato) manda o lido dos bytes, para a linha do banco não nascer vazia.
  const V = await import(N + "sala-vtt.js");
  const enviados = [];
  const midia = V.criarMidiaDaSala({ salaId: SALA, rpc: async () => ({}), base: "https://midia.teste", token: async () => "tk", enviar: async (a) => { enviados.push([a.largura, a.altura]); return { ok: true }; } });
  await midia.enviar("a", webpMedido(640, 360, 14));
  await midia.enviar("b", webpMedido(640, 360, 15), 512, 26);
  await midia.enviar("c", webp(64, 16));
  t("envio: lê dos bytes, respeita o que veio e não trava no ilegível", enviados, [[640, 360], [512, 26], [null, null]]);
}

{
  // A Sala que o banco ainda não fechou (a varredura não rodou) espera, sem aviso.
  R.esquecerParaTeste();
  const ap = aparelho();
  const banco = bancoFalso({ rec: recBase(), recusa: "Operação Inválida" });
  const [r] = await roda(banco, ap, { lista: () => lista() });
  t("ainda aberta no banco: adia sem aviso", [r.ok, r.adiar, R.estadoDaRecuperacao().aRecuperar.length, banco.chamadas.includes("confirmar")], [false, true, 0, false]);
}

{
  // O Encontro que já recebeu o Finalizado e foi Reaberto fica, e o resto se recupera.
  R.esquecerParaTeste();
  const ap = aparelho();
  const l = lista();
  const meu = { ...encontroPreparado(), id: "meu", status: "ativo", sala: { id: SALA, codigo: "ABCD", modelo: 2, fechadaEm: "2026-12-15T10:00:00Z" } };
  l.encontros.push(meu);
  const banco = bancoFalso({ rec: recBase() });
  const [r] = await roda(banco, ap, { lista: () => l });
  t("Reaberto no aparelho: o Encontro fica, a cena e a mídia vêm, e confirma", [r.ok, r.reaberto, l.encontros[0] === meu, !!mem.get("afty_cena_v1:c1"), banco.chamadas.at(-1)], [true, true, true, true, "confirmar"]);
  t("e a chave do Reaberto não é trocada", mem.get("afty_vtt_v1:meu") ?? null, null);
}

{
  // Lista de outro grupo: o Finalizado vai direto para a chave da lista, por cima do que o modelo 1 deixou.
  R.esquecerParaTeste();
  const ap = aparelho();
  mem.set("afty_encontros_site_v1", JSON.stringify([{ id: idDoFinalizado(SALA), versao: 2, grupo: "site", nome: "Mesa", status: "finalizado", combatentes: [], sala: { id: SALA } }]));
  const [r] = await roda(bancoFalso({ rec: recBase() }), ap, { lista: () => ({ grupo: "afty", encontros: [] }) });
  const gravada = JSON.parse(mem.get("afty_encontros_site_v1"));
  t("outro grupo: o Finalizado do banco, no id do Encontro, e o de membro do modelo 1 sai", [r.ok, gravada.map((e) => e.id), gravada[0].combatentes.length, encerrados(gravada[0])], [true, ["enc1"], 3, 1]);
}

{
  // Na lista viva, o Finalizado de membro que o modelo 1 deixou sai, e o do banco entra com o id do Encontro.
  R.esquecerParaTeste();
  const ap = aparelho();
  const l = lista();
  l.encontros.push({ id: idDoFinalizado(SALA), grupo: "site", status: "finalizado", combatentes: [], sala: { id: SALA } }, { id: "outro", grupo: "site" });
  const [r] = await roda(bancoFalso({ rec: recBase() }), ap, { lista: () => l });
  t("lista viva: o de membro sai, o do Encontro entra, o resto fica", [r.ok, l.encontros.map((e) => e.id).sort()], [true, ["enc1", "outro"]]);
}

{
  // A sessão do personagem do criador volta só se a da Sala for a mais nova.
  for (const [nome, localEm, espera] of [["sem sessão no aparelho", null, 7], ["a do aparelho é mais velha", Date.parse("2026-12-15T09:00:00Z"), 7], ["a do aparelho é mais nova", Date.parse("2026-12-16T09:00:00Z"), 1]]) {
    R.esquecerParaTeste();
    const ap = aparelho();
    if (localEm) mem.set(chaveDaSessao("f-meu"), JSON.stringify({ pv: 1, atualizadoEm: localEm }));
    const comPj = encontroPreparado();
    comPj.combatentes.push(M.normalizarEncontro({ ...comPj, combatentes: [{ id: "pj-meu", tipo: "personagem", motor: "afty", nome: "Eu", fichaRef: { chave: "fm_creatures_afty_v1", id: "f-meu" }, iniciativa: { rolagem: 1, mod: 0, total: 1 } }] }).combatentes[0]);
    const rec = recBase();
    rec.documento = L.documentoDoEncontro(comPj);
    rec.encerrarPendente = false;
    rec.fichas.push({ combatente: "pj-meu", parte: "sessao", dados: { pv: 7 } });
    await roda(bancoFalso({ rec }), ap, { lista: () => lista() });
    t(`sessão do criador, ${nome}`, JSON.parse(mem.get(chaveDaSessao("f-meu")) ?? "{}").pv ?? null, espera);
  }
}

{
  R.esquecerParaTeste();
  const ap = aparelho();
  mem.delete("dev_vtt");
  const banco = bancoFalso({ rec: recBase(), grupo: "eradeouro" });
  const l = { ...lista(), grupo: "eradeouro" };
  const feitas = await roda(banco, ap, { lista: () => l, lojaDeCenas: () => { throw Error("Cenas sem chave"); } });
  t("no grupo sem mapa recupera só o Finalizado", [feitas[0]?.soFinalizado, l.encontros.length, banco.chamadas.includes("confirmar")], [true, 1, false]);
  mem.set("dev_vtt", "1");
  const [comMapa] = await roda(banco, ap, { lista: () => l });
  t("com chave completa sem duplicar", [comMapa.ok, l.encontros.length, banco.chamadas.at(-1)], [true, 1, "confirmar"]);
}

{
  // O arquivo novo: sem travessão, e o gatilho da ponte é import sob demanda.
  const texto = readFileSync(new URL("../src/nuvem/sala-recuperacao.js", import.meta.url), "utf8");
  t("sem travessão no módulo", texto.includes(String.fromCharCode(0x2014)), false);
  const adiada = readFileSync(new URL("../src/celular/usar-lista-adiada.js", import.meta.url), "utf8");
  t("a ponte chama a recuperação sob demanda", [adiada.includes('import("../nuvem/sala-recuperacao")'), /^import .*sala-recuperacao/m.test(adiada)], [true, false]);
}

/* ================================================================ 3. PGlite: o mesmo roteiro contra o SQL de verdade */

const dist = process.argv[2] ?? process.env.PGLITE_DIST ?? null;
let pulouPglite = !dist;
if (dist) await provaNoPglite(dist);

async function provaNoPglite(pasta) {
  const { join } = await import("node:path");
  const { pathToFileURL } = await import("node:url");
  const { PGlite } = await import(pathToFileURL(join(pasta, "index.js")).href);
  const { pgcrypto } = await import(pathToFileURL(join(pasta, "contrib", "pgcrypto.js")).href);
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb not null default '{}', email text);
${IDENTIDADES}    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
    create schema realtime;
    create function realtime.topic() returns text language sql stable as $$ select nullif(current_setting('realtime.topic', true), '') $$;
    create table realtime.messages (id bigint generated always as identity primary key, topic text not null, extension text not null, event text, payload jsonb, private boolean default true);
    alter table realtime.messages enable row level security;
    create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql security definer as
      $$ insert into realtime.messages (topic, extension, event, payload, private) values (topic, 'broadcast', event, payload, private) $$;
    grant usage on schema realtime to authenticated; grant select, insert on realtime.messages to authenticated; grant execute on function realtime.topic() to authenticated;
    create schema storage;
    create table storage.buckets (id text primary key, name text not null, public boolean not null default false, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text not null, owner uuid);
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated; grant select, insert, update on storage.objects to authenticated;
    create publication supabase_realtime;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  const uid = (s) => `00000000-0000-4000-8000-0000000000${s}`;
  const U = { M: uid("a1"), C: uid("c1"), J: uid("b1") };
  await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, '{"full_name":"Mestra"}'), ($2, '{"full_name":"Caio"}'), ($3, '{"full_name":"Lia"}')`, [U.M, U.C, U.J]);
  await db.exec(readFileSync(new URL("../supabase/salas.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/sala-midia.sql", import.meta.url), "utf8"));
  await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2, vtt_mapa = true, salas_por_mestre = 20");
  const SEGREDO = "f".repeat(64); // o segredo do Worker, que o midia_pode_enviar pede
  await db.query("update sala_interno.faxina_midia set segredo_sha256 = encode(sha256(convert_to($1, 'UTF8')), 'hex')", [SEGREDO]);

  async function como(conta, sql, params = []) {
    try {
      const rows = await db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: conta, role: "authenticated", is_anonymous: false })]);
        return (await tx.query(sql, params)).rows;
      });
      return { rows };
    } catch (e) {
      return { erro: e.message, detalhe: e.detail ?? null };
    }
  }
  const su = async (sql, params = []) => (await db.query(sql, params)).rows;
  const TIPOS = {
    p_sala: "uuid", p_lance: "jsonb", p_ficha_ref: "jsonb", p_iniciativa: "jsonb", p_dados: "jsonb", p_modelo: "integer",
    p_build: "integer", p_versao: "bigint", p_conta: "uuid", p_ligado: "boolean", p_blocos: "jsonb", p_bytes: "bigint", p_largura: "integer", p_altura: "integer",
  };
  const trDe = (conta) => ({
    async rpc(nome, args) {
      const nomes = Object.keys(args);
      const params = nomes.map((k) => (TIPOS[k] === "jsonb" && args[k] != null ? JSON.stringify(args[k]) : args[k] ?? null));
      const r = await como(conta, `select * from public.${nome}(${nomes.map((k, i) => `${k} => $${i + 1}::${TIPOS[k] ?? "text"}`).join(", ")})`, params);
      if (r.erro) throw new ErroDaSala(r.erro, { detalhe: r.detalhe });
      const rows = r.rows;
      return rows.length === 1 && Object.keys(rows[0]).length === 1 && nome in rows[0] ? rows[0][nome] : rows;
    },
    async umaLinha(tabela, colunas, coluna, valor) {
      const r = await como(conta, `select ${colunas} from public.${tabela} where ${coluna} = $1 limit 1`, [valor]);
      if (r.erro) throw new ErroDaSala(r.erro);
      return r.rows[0] ?? null;
    },
    ouvir: async () => () => {},
    // O transporte da recuperação (o mesmo corte da RLS e das colunas liberadas).
    sessao: async () => ({ conta, token: `tk-${conta}` }),
    async salasDoDono(c) {
      const r = await como(conta, "select id, codigo, grupo, nome, dono, status, modelo, recuperada_em, fechada_em from public.salas where dono = $1 and modelo = 2 and status = 'fechada' and recuperada_em is null order by fechada_em", [c]);
      if (r.erro) throw new ErroDaSala(r.erro);
      return r.rows;
    },
    async tabela(nome, salaId, { ordem = null } = {}) {
      const r = await como(conta, `select * from public.${nome} where sala_id = $1${ordem ? ` order by ${ordem}` : ""}`, [salaId]);
      if (r.erro) throw new ErroDaSala(r.erro);
      return r.rows;
    },
  });
  const clienteFalso = (lerLinhas) => {
    let r = { fichas: {} };
    return { salaId: null, ler: () => r, ouvir: () => () => {}, async relerTudo() { r = { fichas: await lerLinhas() }; } };
  };
  const linhasDe = (conta, sala) => async () => {
    const r = await como(conta, "select combatente, parte, dados, versao from public.sala_fichas where sala_id = $1", [sala]);
    const out = {};
    for (const l of r.rows ?? []) (out[l.combatente] ??= {})[l.parte] = { dados: l.dados, versao: Number(l.versao) };
    return out;
  };
  const fila = async (sala) => (await su("select motivo, count(*)::int as n from sala_interno.fila_apagar_midia where sala_id = $1 group by motivo order by motivo", [sala]));
  const sistemas = async (sala, evento) => Number((await su("select count(*)::int as n from public.sala_operacoes where sala_id = $1 and especie = 'sistema' and dados ->> 'evento' = $2", [sala, evento]))[0].n);
  const sem = () => Promise.resolve();

  /* Abre uma Sala do modelo 2 com o criador (M), o co-Mestre (C) e um jogador (J), começa a luta pelo co-Mestre, põe uma cena,
     um token, a névoa e dois blocos registrados. Devolve a Sala, a lista do co-Mestre e o Encontro do aparelho do criador. */
  async function salaComLuta(nome) {
    const RM = L.criarRede(trDe(U.M));
    const RC = L.criarRede(trDe(U.C));
    const nova = await RM.criarSala("site", "abcd", nome, 2);
    const S = nova.sala_id;
    const preparado = { ...encontroPreparado(S), id: `enc-${nome}`, nome, sala: { id: S, codigo: nova.codigo, modelo: 2 } };
    await L.publicarEncontro({ salaId: S, rede: RM, encontro: preparado, segredo: await RM.segredoDaSala(S) });
    await L.criarRede(trDe(U.J)).entrarNaSala(nova.codigo, "abcd", "jogador");
    await L.criarRede(trDe(U.J)).trazerPersonagem(S, L.argumentosDeTrazer({ op: `t-${nome}`, combatente: "pj:f1", nome: "Lia", rolagem: { natural: 11, mod: 2, total: 13 } }));
    await RC.entrarNaSala(nova.codigo, "abcd", "jogador");
    await trDe(U.M).rpc("promover_mestre", { p_sala: S, p_conta: U.C, p_ligado: true });
    const cc = clienteFalso(linhasDe(U.C, S));
    await cc.relerTudo();
    const LC = L.criarListaDaSala({ salaId: S, grupo: "site", esperar: sem, intervalo: 3_600_000, cliente: cc, rede: RC });
    await LC.pronto;
    const id = LC.ler().encontros[0].id;
    LC.atualizar(id, comecado);
    await LC.esperar();
    LC.atualizar(id, passado);
    await LC.esperar();
    const cena = cenaDoBanco("c1", SHA(1)).dados;
    await trDe(U.C).rpc("gravar_cena", { p_sala: S, p_op: `cena-${nome}`, p_cena_id: "c1", p_versao: 0, p_dados: cena, p_blocos: [] });
    await su("insert into public.sala_nevoa (sala_id, cena_id, piso, dados) values ($1, 'c1', 'p1', $2)", [S, JSON.stringify(cenaDoBanco().nevoa.p1)]);
    await su("insert into public.sala_tokens (sala_id, combatente, cena_id, piso, x, y, versao) values ($1, 'lobo', 'c1', 'p1', 140, 70, 4)", [S]);
    for (const b of [0, 1]) {
      await trDe(U.C).rpc("registrar_midia", { p_sala: S, p_op: `m${b}-${nome}`, p_sha256: SHA_BLOCO, p_tipo: "image/webp", p_bytes: BLOCO.length,
        p_caminho: `${S}/c1/p1/${b}.webp`, p_largura: 512, p_altura: 512 });
      await trDe(U.C).rpc("midia_pode_enviar", { p_caminho: `${S}/c1/p1/${b}.webp`, p_sha256: SHA_BLOCO, p_bytes: BLOCO.length, p_segredo: SEGREDO }); // o envio que o Worker faria
    }
    return { S, LC, id, preparado, RM };
  }

  /* ---------- a varredura fecha com a luta ativa ---------- */
  {
    const { S, LC, id, preparado } = await salaComLuta("Varrida");
    const vezAntes = LC.ler().encontros[0].ativoId;
    const rodadaAntes = LC.ler().encontros[0].rodada;
    const lutaNoBanco = (await su("select dados from public.sala_fichas where sala_id = $1 and combatente = 'lobo' and parte = 'sessao'", [S]))[0].dados?.combate?.ativo;
    LC.desligar();
    await su("update public.salas set ultima_atividade = now() - interval '7 hours' where id = $1", [S]);
    await su("select sala_interno.varrer(true)");
    const e = (await su("select finalizado_por, encerrar_pendente, documento ->> 'status' as status from public.sala_encontro where sala_id = $1", [S]))[0];
    t("PGlite varredura: fecha com a marca do ENCERRAR pendente", [e.finalizado_por, e.encerrar_pendente, e.status], ["varredura", true, "ativo"]);
    t("PGlite varredura: fechar não põe a mídia na fila", await fila(S), []);
    t("PGlite: o co-Mestre não recupera (só o criador)", await trDe(U.C).rpc("recuperar_encontro", { p_sala: S }).then(() => null, (x) => x.codigo), "Sala Ausente");
    t("PGlite: o co-Mestre não confirma", await trDe(U.C).rpc("confirmar_recuperacao", { p_sala: S }).then(() => null, (x) => x.codigo), "Sala Ausente");

    // O criador abre o site num aparelho que tem o Encontro: primeiro sem o endereço da mídia.
    R.esquecerParaTeste();
    const ap = aparelho();
    const l = lista();
    l.encontros.push(preparado);
    const rede = R.criarRedeDaRecuperacao(trDe(U.M));
    const [falhou] = await R.recuperarEncontrosDoCriador({ rede, lista: () => l, ...ap, base: null, baixar: baixar(), remontar });
    t("PGlite: sem o endereço da mídia, não confirma", [falhou.ok, falhou.motivo, (await su("select recuperada_em from public.salas where id = $1", [S]))[0].recuperada_em], [false, R.MOTIVOS.SEM_MIDIA, null]);
    t("PGlite: e a mídia segue fora da fila", await fila(S), []);
    t("PGlite: o aviso é Encontro a Recuperar", R.estadoDaRecuperacao().aRecuperar.map((x) => x.nome), ["Varrida"]);

    // O botão: agora com o Worker.
    const [r] = await R.recuperarEncontrosDoCriador({ rede, lista: () => l, ...ap, base: "https://midia.teste", baixar: async ({ caminho, token }) => (token === `tk-${U.M}` && caminho.startsWith(`${S}/`) ? { ok: true, blob: new Blob([BLOCO]) } : { ok: false }), remontar, so: S });
    const fim = l.encontros[0];
    t("PGlite: recuperada, com o ENCERRAR", [r.ok, r.encerrou, fim.id, fim.status, encerrados(fim)], [true, true, preparado.id, "finalizado", 1]);
    t("PGlite: o ENCERRAR guarda a Vez e a rodada da luta", [fim.ultimaVirada?.de?.ativoId, fim.rodada], [vezAntes, rodadaAntes]);
    t("PGlite: o personagem do jogador segue no Finalizado", fim.combatentes.some((c) => c.id === "pj:f1"), true);
    t("PGlite: o efeito do ENCERRAR na sessão do lobo (o combate desliga)", [lutaNoBanco, fim.combatentes.find((c) => c.id === "lobo").sessao?.combate?.ativo], [true, false]);
    const chave = JSON.parse(mem.get(`afty_vtt_v1:${preparado.id}`));
    t("PGlite: as posições finais e a cena", [chave.tokens.lobo.x, chave.tokens.lobo.y, chave.cenaAtiva, JSON.parse(mem.get("afty_cena_v1:c1")).pisos[0].nevoa.ligada], [140, 70, "c1", true]);
    t("PGlite: confirmada, e a mídia vai para a fila só agora", [(await su("select recuperada_em is not null as r from public.salas where id = $1", [S]))[0].r, await fila(S)],
      [true, [{ motivo: "recuperada", n: 1 }]]);
    t("PGlite: o aviso é Encontro Recuperado", [R.estadoDaRecuperacao().recuperados.map((x) => x.nome), R.estadoDaRecuperacao().aRecuperar.length], [["Varrida"], 0]);

    // De novo: nada a recuperar, e o ENCERRAR não volta.
    R.esquecerParaTeste();
    const outra = await R.recuperarEncontrosDoCriador({ rede, lista: () => l, ...ap, base: "https://midia.teste", baixar: baixar(), remontar });
    t("PGlite: a recuperada não volta à lista de espera", [outra.length, encerrados(l.encontros[0])], [0, 1]);
    t("PGlite: confirmar de novo não enfileira de novo", [await trDe(U.M).rpc("confirmar_recuperacao", { p_sala: S }).then(() => "ok"), await fila(S)], ["ok", [{ motivo: "recuperada", n: 1 }]]);

    // Reabrir o recuperado volta à luta, e Abrir Sala com ele cria uma Sala nova (a fechada não é reaproveitada).
    const reaberto = redutorDoEncontro(mundoDe(fim, {}), { tipo: "REABRIR" }).encontro;
    t("PGlite: Reabrir volta à mesma rodada e à mesma Vez", [reaberto.status, reaberto.rodada, reaberto.ativoId], ["ativo", rodadaAntes, vezAntes]);
    t("PGlite: o Finalizado guarda o fechamento (Abrir Sala cria outra)", !!fim.sala.fechadaEm, true);
  }

  /* ---------- o co-Mestre fecha com a luta ativa, o criador desligado ---------- */
  {
    const { S, LC, id, preparado } = await salaComLuta("Fechada");
    t("PGlite Fechar: com a luta ativa o banco recusa", await trDe(U.C).rpc("fechar_sala", { p_sala: S }).then(() => null, (x) => x.codigo), "Luta em Andamento");
    // O `fechar` do Mestre (sala-encontro.js) manda o ENCERRAR pelo lance e só então fecha.
    LC.atualizar(id, (e) => redutorDoEncontro(mundoDe(e, {}), { tipo: "ENCERRAR" }).encontro);
    await LC.esperar();
    await trDe(U.C).rpc("fechar_sala", { p_sala: S });
    LC.desligar();
    const e = (await su("select finalizado_por, encerrar_pendente, documento ->> 'status' as status from public.sala_encontro where sala_id = $1", [S]))[0];
    t("PGlite Fechar: o co-Mestre fecha, Finalizado pelo lance, sem marca pendente", [e.finalizado_por, e.encerrar_pendente, e.status], ["lance", false, "finalizado"]);
    t("PGlite Fechar: um evento Encerrar no Registro", await sistemas(S, "encerrar"), 1);
    t("PGlite Fechar: nada na fila ao fechar", await fila(S), []);

    R.esquecerParaTeste();
    const ap = aparelho();
    const l = lista();
    l.encontros.push(preparado);
    const rede = R.criarRedeDaRecuperacao(trDe(U.M));
    const [r] = await R.recuperarEncontrosDoCriador({ rede, lista: () => l, ...ap, base: "https://midia.teste", baixar: async () => ({ ok: true, blob: new Blob([BLOCO]) }), remontar });
    t("PGlite Fechar: recuperada sem refazer o ENCERRAR", [r.ok, r.encerrou, l.encontros[0].status, encerrados(l.encontros[0])], [true, false, "finalizado", 1]);
    t("PGlite Fechar: a mídia na fila depois da recuperação", await fila(S), [{ motivo: "recuperada", n: 1 }]);
  }

  /* ---------- sem recuperação até o fim da janela ---------- */
  {
    const { S, LC, id } = await salaComLuta("Esquecida");
    LC.atualizar(id, (e) => redutorDoEncontro(mundoDe(e, {}), { tipo: "ENCERRAR" }).encontro);
    await LC.esperar();
    await trDe(U.C).rpc("fechar_sala", { p_sala: S });
    LC.desligar();
    await su("select sala_interno.varrer(true)");
    t("PGlite janela: dentro dos 14 dias a Sala e a mídia ficam", [(await su("select count(*)::int as n from public.salas where id = $1", [S]))[0].n, await fila(S)], [1, []]);
    await su("update public.salas set fechada_em = now() - interval '15 days' where id = $1", [S]);
    await su("select sala_interno.varrer(true)");
    t("PGlite janela: depois, a Sala sai e a mídia vai para a fila com o motivo janela",
      [(await su("select count(*)::int as n from public.salas where id = $1", [S]))[0].n, await fila(S)], [0, [{ motivo: "janela", n: 1 }]]);
  }
  pulouPglite = false;
}

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
if (pulouPglite) console.log("(bloco PGlite pulado: passe o dist do @electric-sql/pglite para rodar o roteiro contra o salas.sql e o sala-midia.sql)");
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

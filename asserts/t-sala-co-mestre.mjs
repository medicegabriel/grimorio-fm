/* O ENCONTRO DA SALA PELO LANCE, O CO-MESTRE CONDUZINDO E A ENTRADA DO JOGADOR (VTT, tarefa T-31, 2026-12-14).

   `src/nuvem/sala-lance.js` e o ramo do modelo 2 de `sala-encontro.js`. Sem rede, contra um servidor de mentira com as mesmas
   regras do `gravar_encontro` (versão, estado esperado, versão de cada sessão, `opId` repetido):
     1. o documento sai sem ficha, sem sessão de criatura, sem o segredo, e a montagem devolve a ficha (a do banco, senão a do
        aparelho, senão um marcador de lugar, para a criatura não virar marcador);
     2. o lance: a sessão que mudou sobe com a versão esperada, a ligada sobe pelos passos da ação por cima da do banco, a
        Oculta sobe com apelido, e os eventos de sistema saem da diferença;
     3. os dois Mestres apertam Próximo Turno juntos: a vez anda UMA vez, a duração desce UMA vez, e um deles vê Turno Já
        Passou; a montagem é refeita sobre o documento novo; o fluxo cujo momento não mudou também; sem rede o mesmo lance
        vai de novo e não grava duas vezes; a sessão mudada pelo jogador no meio é relida e o passo vale por cima;
     4. o Finalizado do Mestre que criou vem do banco e grava a chave do VTT pelo caminho único (com `dev_vtt`);
     5. a iniciativa do `trazer_personagem` (escrita vale manual, vazia rola) e o corpo de cada RPC pelos nomes do contrato.

   Com o caminho do PGlite (`node asserts/t-sala-co-mestre.mjs <dist do @electric-sql/pglite>`, ou PGLITE_DIST no ambiente)
   o mesmo roteiro roda contra o `supabase/salas.sql` de verdade, com duas contas de Mestre, um jogador e o fechamento. Sem
   o caminho, essa parte é pulada e dita no fim. */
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
const L = await import(N + "sala-lance.js");
const SE = await import(N + "sala-encontro.js");
const { ErroDaSala } = await import(N + "sala-rede.js");
const { estavel } = await import(N + "sala-cliente.js");
const { apelidoDe } = await import(N + "sala-oculto.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esperado)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const SALA = "00000000-0000-4000-8000-000000000001";

/* ---------------------------------------------------------------- o Encontro preparado */

function encontroPreparado() {
  const e = M.criarEncontro({ nome: "Mesa", grupo: "site", id: "enc1" });
  return M.normalizarEncontro({
    ...e,
    sala: { id: SALA, codigo: "ABCD", modelo: 2, segredo: "nao-sobe" },
    atualizadoEm: 123,
    combatentes: [
      { id: "lobo", tipo: "criatura", motor: "afty", nome: "Lobo", ficha: { name: "Lobo" }, sessao: { dur: 3 }, iniciativa: { rolagem: 15, mod: 0, total: 15 } },
      { id: "m1", tipo: "marcador", nome: "Guarda", iniciativa: { rolagem: 10, mod: 0, total: 10 } },
      { id: "m2", tipo: "marcador", nome: "Arqueiro", iniciativa: { rolagem: 5, mod: 0, total: 5 } },
    ],
  });
}
const ORDEM = ["lobo", "m1", "m2"];
const comecar = (e) => ({ ...e, status: "ativo", rodada: 1, ativoId: "lobo" });
/* Próximo Turno de mentira: a vez anda e a duração na sessão do lobo desce (o redutor de verdade faz isto no fim do turno de
   quem aplicou; aqui o que se prova é que a ação vale UMA vez). */
function proximo(e) {
  const i = ORDEM.indexOf(e.ativoId);
  const volta = i === ORDEM.length - 1;
  return {
    ...e,
    ativoId: ORDEM[(i + 1) % ORDEM.length],
    rodada: volta ? e.rodada + 1 : e.rodada,
    combatentes: e.combatentes.map((c) => (c.id === "lobo" ? { ...c, sessao: { ...c.sessao, dur: (c.sessao.dur ?? 0) - 1 } } : c)),
  };
}
const renomear = (id, nome) => (e) => ({ ...e, combatentes: e.combatentes.map((c) => (c.id === id ? { ...c, nome } : c)) });

/* ================================================================ 1. documento e montagem */

{
  const e = encontroPreparado();
  const doc = L.documentoDoEncontro(e);
  const lobo = doc.combatentes.find((c) => c.id === "lobo");
  t("o documento não leva a ficha da criatura", "ficha" in lobo, false);
  t("nem a sessão", "sessao" in lobo, false);
  t("nem o segredo da Sala", doc.sala, { id: SALA, codigo: "ABCD", modelo: 2 });
  t("nem a hora do aparelho", "atualizadoEm" in doc, false);
  t("rodada no mínimo 1", L.documentoDoEncontro({ ...e, rodada: 0 }).rodada, 1);
  t("o documento é JSON puro e cabe", L.documentoDoEncontro(e).combatentes.length, 3);

  const doBanco = L.encontroDoDocumento(doc, { fichas: { lobo: { name: "Lobo do Banco" } }, sessoes: { lobo: { dur: 2 } } });
  const c = doBanco.combatentes.find((x) => x.id === "lobo");
  t("montagem: a ficha do banco", [c.tipo, c.ficha.name, c.sessao.dur], ["criatura", "Lobo do Banco", 2]);
  const local = L.encontroDoDocumento(doc, { locais: L.locaisDoEncontro(e) });
  const cl = local.combatentes.find((x) => x.id === "lobo");
  t("montagem: sem banco, a ficha e a sessão do aparelho", [cl.tipo, cl.ficha.name, cl.sessao.dur], ["criatura", "Lobo", 3]);
  const nada = L.encontroDoDocumento(doc, {});
  t("montagem: sem ficha nenhuma a criatura não vira marcador", nada.combatentes.find((x) => x.id === "lobo").tipo, "criatura");
  t("montagem: os marcadores passam como estão", nada.combatentes.filter((x) => x.tipo === "marcador").map((x) => x.id), ["m1", "m2"]);
}

/* ================================================================ 2. o lance */

{
  const e = encontroPreparado();
  const base = L.encontroDoDocumento(L.documentoDoEncontro(e), { fichas: { lobo: { name: "Lobo" } }, sessoes: { lobo: { dur: 3 } } });
  const linhas = { lobo: { dados: { ...base.combatentes[0].sessao }, versao: 4 } };
  const linhaDaSessao = (id) => linhas[id] ?? null;
  t("nada mudou: não há lance", L.montarLance({ opId: "x", base, novo: base, versao: 7, linhaDaSessao }), null);
  const novo = proximo(comecar(base));
  const lance = L.montarLance({ opId: "op1", base, novo, versao: 7, linhaDaSessao });
  t("o estado esperado é o da base", lance.esperado, { versao: 7, status: "planejando", rodada: 1, ativoId: null });
  t("a sessão que mudou sobe com a versão esperada", lance.sessoes.map((s) => [s.combatente, s.versaoEsperada, s.sessao.dur]), [["lobo", 4, 2]]);
  t("os eventos de sistema saem da diferença", lance.eventos, [{ tipo: "comecar", dados: { rodada: 1 } }, { tipo: "turno", dados: { rodada: 1, combatente: "m1" } }]);
  t("o documento do lance não tem sessão", "sessao" in lance.documento.combatentes[0], false);
  const pub = L.montarLance({ opId: "pub", base: e, novo: e, versao: 0, forcar: true });
  t("a publicação leva a sessão que o banco ainda não tem", pub.sessoes.map((s) => [s.combatente, s.versaoEsperada]), [["lobo", 0]]);

  // A Oculta: a sessão ligada que sobe leva o apelido, e a ligada sobe pelos passos sobre a do banco.
  const comPj = M.normalizarEncontro({
    ...base,
    combatentes: [
      ...base.combatentes.map((c) => (c.id === "lobo" ? { ...c, visao: "oculta" } : c)),
      { id: "pj:f1", tipo: "personagem", nome: "Lia", fichaRef: { chave: "sala", id: "pj:f1" }, dono: { conta: "j1", papel: "jogador" } },
    ],
  });
  const segredo = "s3gr3d0";
  const apelido = apelidoDe(segredo, "lobo");
  const remota = { pv: 10, historico: [{ id: "h1", autor: { combatente: apelido } }] };
  const passos = new Map([["pj:f1", [(s) => ({ ...s, pv: s.pv - 3, historico: [{ id: "h2", autor: { combatente: "lobo" } }, ...s.historico] })]]]);
  const l2 = L.montarLance({
    opId: "op2", base: comPj, novo: renomear("m1", "Capitão")(comPj), versao: 8, passos, segredo,
    linhaDaSessao: (id) => (id === "pj:f1" ? { dados: remota, versao: 2 } : id === "lobo" ? { dados: comPj.combatentes[0].sessao, versao: 1 } : null),
  });
  const pj = l2.sessoes.find((s) => s.combatente === "pj:f1");
  t("a ligada sobe pelo passo sobre a do banco", [pj.versaoEsperada, pj.sessao.pv], [2, 7]);
  t("a Oculta sobe com apelido na sessão do jogador", JSON.stringify(pj.sessao).includes('"lobo"'), false);
  t("e a criatura que não mudou não sobe", l2.sessoes.map((s) => s.combatente), ["pj:f1"]);
  t("a montagem não gera evento", l2.eventos, []);
}

/* ================================================================ 3. a recusa, a iniciativa e os corpos */

{
  const ref = { status: "ativo", rodada: 1, ativoId: "a" };
  const outro = { status: "ativo", rodada: 1, ativoId: "b" };
  const versao = new ErroDaSala("Versão Mudou");
  t("rede: o mesmo lance de novo", L.decidirAposRecusa({ rede: true }), "reenviar");
  t("montagem com versão mudada: refaz", L.decidirAposRecusa(versao, { fluxo: false, momentoEsperado: ref, momentoAgora: outro }), "reaplicar");
  t("fluxo com a vez mudada: Turno Já Passou", L.decidirAposRecusa(versao, { fluxo: true, momentoEsperado: ref, momentoAgora: outro }), "turnoJaPassou");
  t("fluxo com o momento igual: refaz", L.decidirAposRecusa(versao, { fluxo: true, momentoEsperado: ref, momentoAgora: { ...ref } }), "reaplicar");
  t("sessão mudada também refaz", L.decidirAposRecusa(new ErroDaSala("Sessão Mudou"), {}), "reaplicar");
  t("o teto de 3 tentativas", L.decidirAposRecusa(versao, { tentativa: 2 }), "desistir");
  t("outra recusa desiste", L.decidirAposRecusa(new ErroDaSala("Sem Permissão")), "desistir");

  const rol = { natural: 14, mod: 3, total: 17 };
  t("iniciativa vazia: a rolada", L.argumentosDeTrazer({ op: "o", combatente: "pj:f1", nome: "Lia", digitado: "", rolagem: rol }).iniciativa,
    { rolagem: 14, mod: 3, total: 17, manual: false });
  t("iniciativa escrita: manual", L.argumentosDeTrazer({ op: "o", combatente: "pj:f1", nome: "Lia", digitado: "12", rolagem: rol }).iniciativa,
    { rolagem: null, mod: 3, total: 12, manual: true });
  t("a ficha ligada pela Sala", L.argumentosDeTrazer({ op: "o", combatente: "pj:f1", rolagem: rol }).fichaRef, { chave: "sala", id: "pj:f1" });

  const chamadas = [];
  const rede = L.criarRede({ rpc: async (nome, args) => { chamadas.push([nome, args]); return nome === "segredo_da_sala" ? { segredo: "abc" } : [{}]; } });
  await rede.gravarEncontro(SALA, { opId: "l" });
  await rede.trazerPersonagem(SALA, L.argumentosDeTrazer({ op: "t1", combatente: "pj:f1", nome: "Lia", rolagem: rol }));
  await rede.retirarPersonagem(SALA, "r1", "pj:f1");
  await rede.criarSala("site", "abcd", "Mesa");
  await rede.entrarNaSala("ABCD", null, "jogador");
  t("segredo do servidor", await rede.segredoDaSala(SALA), "abc");
  t("corpos das RPCs pelos nomes do contrato", chamadas.map(([n, a]) => [n, Object.keys(a)]), [
    ["gravar_encontro", ["p_sala", "p_lance"]],
    ["trazer_personagem", ["p_sala", "p_op", "p_combatente", "p_ficha_ref", "p_nome", "p_iniciativa"]],
    ["retirar_personagem", ["p_sala", "p_op", "p_combatente"]],
    ["criar_sala", ["p_grupo", "p_senha", "p_nome", "p_modelo"]],
    ["entrar_na_sala", ["p_codigo", "p_senha", "p_papel", "p_build"]],
    ["segredo_da_sala", ["p_sala"]],
  ]);
  t("a Sala nova pede o modelo 2 e o build vai junto", [chamadas[3][1].p_modelo, chamadas[4][1].p_build], [2, L.BUILD_DA_SALA]);
  t("eventosEntre segue exportado por sala-encontro", typeof SE.eventosEntre, "function");
}

/* ================================================================ servidor de mentira */

function servidorFalso() {
  const st = { doc: null, versao: 0, linhas: {}, lances: new Map(), eventos: [], falharRede: 0, chamadas: 0 };
  const linha = (comb, parte) => st.linhas[comb]?.[parte] ?? null;
  return {
    st,
    gravarEncontro(_sala, lance) {
      st.chamadas += 1;
      if (st.lances.has(lance.opId)) return { versao: st.lances.get(lance.opId), repetido: true };
      const e = lance.esperado;
      if (st.versao !== e.versao || (st.doc && (e.status !== st.doc.status || e.rodada !== st.doc.rodada || (e.ativoId ?? null) !== (st.doc.ativoId ?? null)))) {
        throw new ErroDaSala("Versão Mudou", { detalhe: String(st.versao) });
      }
      for (const s of lance.sessoes) {
        if ((linha(s.combatente, "sessao")?.versao ?? 0) !== s.versaoEsperada) throw new ErroDaSala("Sessão Mudou", { detalhe: s.combatente });
      }
      st.doc = clone(lance.documento);
      st.versao += 1;
      for (const s of lance.sessoes) {
        (st.linhas[s.combatente] ??= {}).sessao = { dados: clone(s.sessao), versao: s.versaoEsperada + 1 };
      }
      for (const ev of lance.eventos) st.eventos.push(ev.tipo);
      st.lances.set(lance.opId, st.versao);
      if (st.falharRede > 0) { st.falharRede -= 1; throw new ErroDaSala("Sem Conexão", { rede: true }); }
      return { versao: st.versao, repetido: false };
    },
    gravarFicha(_sala, comb, parte, dados) {
      const atual = linha(comb, parte);
      (st.linhas[comb] ??= {})[parte] = { dados: clone(dados), versao: (atual?.versao ?? 0) + 1 };
      return (atual?.versao ?? 0) + 1;
    },
    linhasDoCliente: () => clone(st.linhas),
  };
}

function redeDe(srv) {
  return {
    gravarEncontro: async (s, l) => srv.gravarEncontro(s, l),
    gravarFicha: async (...a) => srv.gravarFicha(...a),
    lerEncontro: async () => (srv.st.doc ? { documento: clone(srv.st.doc), versao: srv.st.versao } : null),
    lerVersao: async () => srv.st.versao,
    lerSala: async () => ({ id: SALA, modelo: 2, epoca_mestres: 0 }),
    segredoDaSala: async () => "seg",
    ouvirEncontro: async () => () => {},
  };
}

function clienteFalso(lerLinhas) {
  let r = { fichas: {} };
  const ouvintes = new Set();
  return {
    salaId: SALA,
    ler: () => r,
    ouvir: (fn) => { ouvintes.add(fn); return () => ouvintes.delete(fn); },
    async relerTudo() { r = { fichas: await lerLinhas() }; for (const fn of [...ouvintes]) fn(); },
  };
}

const sem = () => Promise.resolve();
const docDe = (loja) => loja.ler().encontros[0];

/* ================================================================ 4. a fila contra o servidor de mentira */

{
  const srv = servidorFalso();
  const preparado = encontroPreparado();
  const pub = await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: preparado, segredo: "seg" });
  t("publicar: versão 1, sessão do lobo na versão 1", [pub.versao, srv.st.linhas.lobo.sessao.versao, srv.st.linhas.lobo.sessao.dados.dur], [1, 1, 3]);
  t("publicar: a ficha subiu", srv.st.linhas.lobo.ficha.dados.name, "Lobo");
  const deNovo = await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: preparado, segredo: "seg" }).then(() => srv.st.versao);
  t("publicar de novo devolve a primeira (o mesmo opId)", deNovo, 1);

  const linhas = async () => srv.linhasDoCliente();
  const ca = clienteFalso(linhas);
  const cb = clienteFalso(linhas);
  await ca.relerTudo();
  await cb.relerTudo();
  const opcoes = { salaId: SALA, grupo: "site", esperar: sem, intervalo: 3_600_000 };
  const A1 = L.criarListaDaSala({ ...opcoes, cliente: ca, rede: redeDe(srv), locais: L.locaisDoEncontro(preparado) });
  const B1 = L.criarListaDaSala({ ...opcoes, cliente: cb, rede: redeDe(srv) });
  await A1.pronto;
  await B1.pronto;
  const lobB = docDe(B1).combatentes.find((c) => c.id === "lobo");
  t("o co-Mestre monta a criatura com a ficha do banco", [lobB.tipo, lobB.ficha.name, lobB.sessao.dur], ["criatura", "Lobo", 3]);
  t("a lista da Sala parece uma lista de Encontros", [B1.ler().grupo, B1.ler().semGravar, B1.ler().ilegivel, B1.ler().encontros.length], ["site", false, false, 1]);
  const id = docDe(B1).id;

  // O co-Mestre rola iniciativa (montagem) e começa a luta (fluxo).
  B1.atualizar(id, (e) => ({ ...e, combatentes: e.combatentes.map((c) => (c.id === "m2" ? { ...c, iniciativa: { rolagem: 20, mod: 0, total: 20, manual: false } } : c)) }));
  t("a tela mostra na hora", docDe(B1).combatentes.find((c) => c.id === "m2").iniciativa.total, 20);
  await B1.esperar();
  t("co-Mestre rolou iniciativa: gravado", [srv.st.versao, srv.st.doc.combatentes.find((c) => c.id === "m2").iniciativa.total], [2, 20]);
  B1.atualizar(id, comecar);
  await B1.esperar();
  t("co-Mestre começou a luta", [srv.st.doc.status, srv.st.doc.ativoId, srv.st.eventos], ["ativo", "lobo", ["comecar", "turno"]]);

  // Os dois apertam Próximo Turno sobre o mesmo momento.
  await A1.reler();
  const antes = { versao: srv.st.versao, sessao: srv.st.linhas.lobo.sessao.versao, eventos: srv.st.eventos.length };
  A1.atualizar(id, proximo);
  B1.atualizar(id, proximo);
  await Promise.all([A1.esperar(), B1.esperar()]);
  t("Próximo Turno nos dois: a vez anda uma vez", [srv.st.versao - antes.versao, srv.st.doc.ativoId], [1, "m1"]);
  t("e a duração desce uma vez", [srv.st.linhas.lobo.sessao.dados.dur, srv.st.linhas.lobo.sessao.versao - antes.sessao], [2, 1]);
  t("um evento de turno só", srv.st.eventos.slice(antes.eventos), ["turno"]);
  const avisos = [A1.ler().aviso?.codigo ?? null, B1.ler().aviso?.codigo ?? null].sort();
  t("um dos dois vê Turno Já Passou", avisos, [null, "Turno Já Passou"].sort());
  A1.limparAviso();
  B1.limparAviso();

  // A montagem é refeita sobre o documento novo.
  await A1.reler();
  await B1.reler();
  A1.atualizar(id, renomear("m2", "Arqueira"));
  await A1.esperar();
  B1.atualizar(id, renomear("m1", "Capitão"));
  await B1.esperar();
  t("a montagem velha é refeita e vale junto", ["m1", "m2"].map((x) => srv.st.doc.combatentes.find((c) => c.id === x).nome), ["Capitão", "Arqueira"]);
  t("sem aviso na montagem refeita", B1.ler().aviso, null);

  // O fluxo cujo momento não mudou é refeito (o outro Mestre só renomeou).
  await A1.reler();
  A1.atualizar(id, renomear("m1", "Sargento"));
  await A1.esperar();
  B1.atualizar(id, proximo);
  await B1.esperar();
  t("fluxo com o momento igual: refeito sobre o documento novo", [srv.st.doc.ativoId, srv.st.doc.combatentes.find((c) => c.id === "m1").nome], ["m2", "Sargento"]);
  t("sem Turno Já Passou nesse caso", B1.ler().aviso, null);

  // Sem rede: o banco gravou e a resposta se perdeu. O mesmo opId vai de novo e não grava duas vezes.
  await A1.reler();
  srv.st.falharRede = 1;
  const v0 = srv.st.versao;
  A1.atualizar(id, renomear("m2", "Besteira"));
  await A1.esperar();
  t("sem rede: gravado uma vez só", [srv.st.versao - v0, srv.st.doc.combatentes.find((c) => c.id === "m2").nome], [1, "Besteira"]);
  t("sem aviso depois da volta", A1.ler().aviso, null);

  // A ação que não muda nada não vira lance.
  const v1 = srv.st.versao;
  A1.atualizar(id, (e) => e);
  await A1.esperar();
  t("nada mudou: nenhum lance", srv.st.versao, v1);

  // O que o Registro grava espera o lance: o fluxo recusado não registra.
  await B1.reler();
  const feitos = [];
  A1.atualizar(id, proximo);
  A1.depoisDoLance(() => feitos.push("A"));
  B1.atualizar(id, proximo);
  B1.depoisDoLance(() => feitos.push("B"));
  t("antes do banco responder, nada no Registro", feitos.length, 0);
  await Promise.all([A1.esperar(), B1.esperar()]);
  t("depois, só o que valeu", feitos.length, 1);

  // Ação automática (sinal de jogador) recusada não avisa.
  await A1.reler();
  await B1.reler();
  A1.limparAviso();
  B1.limparAviso();
  A1.emSilencio(() => A1.atualizar(id, proximo));
  B1.emSilencio(() => B1.atualizar(id, proximo));
  await Promise.all([A1.esperar(), B1.esperar()]);
  t("em silêncio: nenhum aviso", [A1.ler().aviso, B1.ler().aviso], [null, null]);

  // O personagem do jogador: a sessão mudou no banco no meio, o passo do Mestre vale por cima.
  srv.st.doc.combatentes.push({ id: "pj:f1", tipo: "personagem", nome: "Lia", fichaRef: { chave: "sala", id: "pj:f1" }, dono: { conta: "j1", papel: "jogador" }, flags: { lado: "jogador" } });
  srv.st.versao += 1;
  srv.st.linhas["pj:f1"] = { sessao: { dados: { pv: 10 }, versao: 1 } };
  await A1.reler();
  srv.st.linhas["pj:f1"].sessao = { dados: { pv: 10, pe: 5 }, versao: 2 };
  const vs = srv.st.versao;
  await A1.capturarPasso("pj:f1", (s) => ({ ...s, pv: s.pv - 3 }));
  t("Sessão Mudou: relida, e o passo vale por cima", [srv.st.linhas["pj:f1"].sessao.dados, srv.st.linhas["pj:f1"].sessao.versao, srv.st.versao - vs],
    [{ pv: 7, pe: 5 }, 3, 1]);

  A1.desligar();
  B1.desligar();
}

/* ================================================================ 4b. a corrida com o redutor de verdade */

{
  const { deriveAfty } = await import(A + "afty-derive.js");
  const { createBlankAfty } = await import(A + "afty-schema.js");
  const O = await import(E + "operacoes.js");
  const { redutorDoEncontro: R, mundoDe } = await import(E + "redutor.js");
  const ficha = (core, extra) => { const f = createBlankAfty(); f.core = { ...f.core, ...core }; return { ...f, ...extra }; };
  const ogroF = ficha({ nd: 12, tipo: "combatente", patamar: "calamidade", origem: { id: "inato" } }, { id: "ogro", name: "Ogro", rulesVersion: "afty" });
  const gobF = ficha({ nd: 3, tipo: "combatente", origem: { id: "inato" } }, { id: "gob", name: "Goblin", rulesVersion: "afty" });
  const der = (m) => M.derivarEncontro(m).mapa;
  let n = 0;
  const ctx = (m) => ({ derivados: der(m), gerarId: (p) => `${p}_r${n++}`, agora: () => 1 });
  const MESTRE = { conta: null, papel: "mestre", combatente: null };
  let m = mundoDe(M.criarEncontro({ grupo: "afty", id: "e_real", agora: () => 1 }), {}, {});
  m = R(m, { tipo: "ADICIONAR", combatente: M.criarCriatura(ogroF, { chave: "fm_creatures_afty_v1", derived: deriveAfty(ogroF), id: "c_ogro" }), iniciativa: 20 });
  m = R(m, { tipo: "ADICIONAR", combatente: M.criarCriatura(gobF, { chave: "fm_creatures_afty_v1", derived: deriveAfty(gobF), id: "c_gob" }), iniciativa: 10 });
  m = R(m, { tipo: "COMECAR", derivados: der(m) });
  m = O.operar(m, { tipo: "condicao", alvo: "c_gob", autor: MESTRE, entrada: { modo: "adicionar", aplicadorId: "c_ogro", condicao: { nome: "Atordoado", rodadas: 2 } } }, ctx(m)).mundo;
  m = R(m, { tipo: "PROXIMO_TURNO", derivados: der(m) }); // Goblin
  m = R(m, { tipo: "PROXIMO_TURNO", derivados: der(m) }); // Rodada 2, Ogro
  const rodadas = (sessao) => sessao?.condicoes?.find((c) => (c.nome ?? c) === "Atordoado")?.rodadas;
  t("controle: o Ogro tem a vez na rodada 2 e o Atordoado tem 2 rodadas", [m.encontro.ativoId, m.encontro.rodada, rodadas(m.encontro.combatentes.find((c) => c.id === "c_gob").sessao)], ["c_ogro", 2, 2]);

  const srv = servidorFalso();
  await L.publicarEncontro({ salaId: SALA, rede: redeDe(srv), encontro: { ...m.encontro, sala: { id: SALA, codigo: "ABCD", modelo: 2 } }, segredo: "seg" });
  const linhas = async () => srv.linhasDoCliente();
  const ca = clienteFalso(linhas);
  const cb = clienteFalso(linhas);
  await ca.relerTudo();
  await cb.relerTudo();
  const opcoes = { salaId: SALA, grupo: "afty", esperar: sem, intervalo: 3_600_000 };
  const LA = L.criarListaDaSala({ ...opcoes, cliente: ca, rede: redeDe(srv) });
  const LB = L.criarListaDaSala({ ...opcoes, cliente: cb, rede: redeDe(srv) });
  await LA.pronto;
  await LB.pronto;
  // O Próximo Turno como o `despachar` do useEncontro faz: o redutor sobre o mundo de agora, com os derivados.
  const proximoReal = (e) => { const x = mundoDe(e, {}, {}); return R(x, { tipo: "PROXIMO_TURNO", derivados: der(x) }).encontro; };
  const v0 = srv.st.versao;
  LA.atualizar("e_real", proximoReal);
  LB.atualizar("e_real", proximoReal);
  await Promise.all([LA.esperar(), LB.esperar()]);
  t("redutor de verdade nos dois aparelhos: a vez anda uma vez", [srv.st.versao - v0, srv.st.doc.ativoId], [1, "c_gob"]);
  t("e o Atordoado desce uma rodada só no fim do turno do Ogro", [rodadas(srv.st.linhas.c_gob.sessao.dados), srv.st.linhas.c_gob.sessao.versao], [1, 2]);
  t("um dos dois vê Turno Já Passou", [LA.ler().aviso?.codigo ?? null, LB.ler().aviso?.codigo ?? null].sort(), [null, "Turno Já Passou"].sort());
  LA.desligar();
  LB.desligar();
}

/* ================================================================ 5. o Finalizado do Mestre que criou */

{
  const preparado = encontroPreparado();
  const doc = { ...L.documentoDoEncontro(comecar(preparado)), status: "finalizado", ativoId: null };
  const tokens = { lobo: { cenaId: "cena1", piso: null, x: 2, y: 3, versao: 4 } };
  const rede = {
    recuperarEncontro: async () => ({
      documento: doc, versao: 9, fechadaEm: "2026-12-14T00:00:00Z",
      fichas: [{ combatente: "lobo", parte: "ficha", dados: { name: "Lobo" }, versao: 1 }, { combatente: "lobo", parte: "sessao", dados: { dur: 1 }, versao: 6 }],
      chaveVtt: { versao: 1, movimento: { modo: "livre", excecoes: { lobo: "naVez" } }, tokens },
    }),
    segredoDaSala: async () => "seg",
  };
  const local = { ...preparado, sala: { id: SALA, codigo: "ABCD", modelo: 2 } };
  const itens = [local];
  const lista = {
    encontros: itens,
    atualizar: (id, fn) => { const i = itens.findIndex((x) => x.id === id); itens[i] = fn(itens[i]); },
    importar: (e) => itens.unshift(e),
  };
  const retrato = { eu: { conta: "m" }, sala: { codigo: "ABCD", fechada_em: "2026-12-14T00:00:00Z" }, membros: {}, operacoes: {}, publicas: {} };
  const semVtt = await SE.finalizarDoCriador({ salaId: SALA, lista, retrato, rede });
  t("sem dev_vtt a chave do VTT não é gravada", semVtt.vtt.ok, false);
  mem.set("dev_vtt", "1");
  const r = await SE.finalizarDoCriador({ salaId: SALA, lista, retrato, rede });
  const fim = itens.find((x) => x.id === local.id);
  const lobo = fim.combatentes.find((c) => c.id === "lobo");
  t("Finalizado do banco: status, ficha e sessão", [fim.status, fim.ativoId, lobo.tipo, lobo.ficha.name, lobo.sessao.dur], ["finalizado", null, "criatura", "Lobo", 1]);
  t("a Sala do Finalizado sem segredo", [fim.sala.id, fim.sala.modelo, "segredo" in fim.sala, !!fim.registroSala], [SALA, 2, false, true]);
  const chave = JSON.parse(mem.get(`afty_vtt_v1:${local.id}`));
  t("o Finalizado grava a chave do VTT", [r.vtt.ok, chave.movimento.modo, chave.movimento.excecoes, chave.tokens.lobo.x], [true, "livre", { lobo: "naVez" }, 2]);
  t("a recuperação não é confirmada aqui (é de T-66)", "confirmarRecuperacao" in rede, false);
  mem.delete("dev_vtt");
}

/* ================================================================ 5b. abrir a Sala */

{
  const { gravarVttDoEncontro, lerVttDoEncontro } = await import(E + "usar-encontro.js");
  const preparado = encontroPreparado();
  const semSala = { ...preparado, sala: null };
  const fazerLista = (grupo = "site") => {
    const itens = [semSala];
    return { grupo, encontros: itens, atualizar: (id, fn) => { const i = itens.findIndex((x) => x.id === id); itens[i] = fn(itens[i]); } };
  };
  const lances = [];
  const legado = [];
  const redeVtt = {
    criarSala: async () => ({ sala_id: SALA, codigo: "WXYZ" }),
    modeloDaSala: async () => 2,
    segredoDaSala: async () => "seg",
    gravarEncontro: async (_s, l) => { lances.push(l); return { versao: 1 }; },
    gravarFicha: async () => 1,
  };
  const criarSala = async (...a) => { legado.push(a); return { sala_id: SALA, codigo: "LEGA" }; };
  const l1 = fazerLista("eradeouro"); // um grupo sem o mapa
  await SE.abrirSalaDoEncontro({ lista: l1, encontroId: semSala.id, senha: "abcd", criarSala, redeVtt, lerSessaoLocal: () => null });
  t("no grupo sem mapa a Sala nasce no legado, com o segredo no aparelho", [legado.length, lances.length, !!l1.encontros[0].sala.segredo], [1, 0, true]);
  mem.set("dev_vtt", "1");
  gravarVttDoEncontro(semSala.id, (b) => ({ ...b, movimento: { ...b.movimento, modo: "livre", excecoes: { lobo: "naVez" } } }));
  const l2 = fazerLista();
  const r = await SE.abrirSalaDoEncontro({ lista: l2, encontroId: semSala.id, senha: "abcd", criarSala, redeVtt, lerSessaoLocal: () => null });
  t("com o mapa: modelo 2 e publicado antes de devolver o código", [r.modelo, r.codigo, lances.length, lances[0]?.opId], [2, "WXYZ", 1, `pub:${SALA}`]);
  t("a publicação leva as regras de movimento e a visão", lances[0].documento.regras,
    { modo: "livre", excecoes: { lobo: "naVez" }, visao: lerVttDoEncontro(semSala.id).chave.visao });
  t("a visão vai inteira", [typeof lances[0].documento.regras.visao, lances[0].documento.regras.visao.compartilhadaEntreJogadores], ["object", false]);
  t("o que as regras já traziam fica (a arte do mapa)", SE.comRegrasDoVtt({ ...semSala, regras: { modo: "naVez", excecoes: {}, arteDoMapa: "padrao" } }).regras,
    { modo: "livre", excecoes: { lobo: "naVez" }, arteDoMapa: "padrao", visao: lances[0].documento.regras.visao });
  t("o Encontro do aparelho guarda a Sala sem segredo", l2.encontros[0].sala, { id: SALA, codigo: "WXYZ", modelo: 2 });
  mem.delete("dev_vtt");
  mem.delete(`afty_vtt_v1:${semSala.id}`);
}

/* ================================================================ 5c. a ficha do personagem do Mestre editada durante a Sala */

{
  // Decisão do autor (2026-12-14): a edição sobe sozinha. A fonte da Sala deixa de cobrir o personagem que está no inventário
  // do aparelho, então a mistura do useEncontro ({ ...locais, ...fonte }) fica com a ficha local, e a sincronização a sobe.
  const enc = {
    combatentes: [
      { id: "c_kai", tipo: "personagem", motor: "afty", fichaRef: { chave: "fm_creatures_player_v1", id: "kai" } },
      { id: "pj:lia", tipo: "personagem", motor: "afty", fichaRef: { chave: "sala", id: "pj:lia" } },
      { id: "c_lobo", tipo: "criatura", motor: "afty", ficha: { name: "Lobo" } },
    ],
  };
  const doBanco = { c_kai: { ficha: { dados: { name: "Kai", nivel: 3 } } }, "pj:lia": { ficha: { dados: { name: "Lia" } } } };
  const editada = { name: "Kai", nivel: 4 };
  const mistura = (noAparelho, locais) => ({ ...locais, ...SE.fichasDaSalaNoModelo2(enc, doBanco, noAparelho) });
  t("no aparelho do criador vale a ficha local editada", mistura(new Map([["kai", {}]]), { kai: editada }).kai, editada);
  t("e a do jogador segue a do banco", mistura(new Map([["kai", {}], ["pj:lia", {}]]), { kai: editada })["pj:lia"], { name: "Lia" });
  t("no co-Mestre (sem a ficha no aparelho) vale a do banco", mistura(new Map(), {}).kai, { name: "Kai", nivel: 3 });
  t("a criatura não entra na fonte", Object.keys(SE.fichasDaSalaNoModelo2(enc, doBanco, null)).sort(), ["kai", "pj:lia"]);
  t("a editada sobe", SE.fichaParaSubir(editada, doBanco.c_kai.ficha.dados), true);
  t("a igual pelo conteúdo, com outra ordem de chaves, não sobe", SE.fichaParaSubir({ nivel: 3, name: "Kai" }, doBanco.c_kai.ficha.dados), false);
  t("a que o banco ainda não tem sobe", SE.fichaParaSubir(editada, undefined), true);
  t("o marcador de lugar (ficha vazia) não sobe", [SE.fichaParaSubir({}, undefined), SE.fichaParaSubir(null, undefined)], [false, false]);
}

/* ================================================================ 6. as telas, pelo texto */

{
  const ler = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  const escolha = ler("../src/nuvem/sala-ui/EscolhaDeFichas.jsx");
  t("Pôr na Sala do modelo 2 vai por trazer_personagem", escolha.includes("rede.trazerPersonagem("), true);
  t("Retirar vai por retirar_personagem", escolha.includes(".retirarPersonagem("), true);
  t("o modelo 1 segue com o cadastro antigo", escolha.includes("cliente.adicionarCombatente("), true);
  const pagina = ler("../src/nuvem/SalaPagina.jsx");
  t("Sala Abrindo na página", (pagina.match(/titulo="Sala Abrindo"/g) ?? []).length, 2);
  const novos = ["../src/nuvem/sala-lance.js", "./t-sala-co-mestre.mjs"].map(ler).join("\n");
  t("sem travessão nos arquivos novos", novos.includes(String.fromCharCode(0x2014)), false);
}

/* ================================================================ 7. PGlite: o mesmo roteiro contra o salas.sql */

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
  await db.exec("update sala_interno.tetos set modelo_maximo_salas_novas = 2");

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
    p_build: "integer", p_versao: "bigint", p_conta: "uuid", p_ligado: "boolean", p_rodada: "integer", p_config: "jsonb", p_ordem: "text[]",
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
  });
  const linhasDe = (conta, sala) => async () => {
    const r = await como(conta, "select combatente, parte, dados, versao from public.sala_fichas where sala_id = $1", [sala]);
    const out = {};
    for (const l of r.rows ?? []) (out[l.combatente] ??= {})[l.parte] = { dados: l.dados, versao: Number(l.versao) };
    return out;
  };
  const doc = async (sala) => (await su("select documento, versao from public.sala_encontro where sala_id = $1", [sala]))[0] ?? null;
  const sistemas = async (sala) => Number((await su("select count(*)::int as n from public.sala_operacoes where sala_id = $1 and especie = 'sistema'", [sala]))[0].n);

  const RM = L.criarRede(trDe(U.M));
  const RC = L.criarRede(trDe(U.C));
  const RJ = L.criarRede(trDe(U.J));
  const nova = await RM.criarSala("site", "abcd", "Mesa", 2);
  const S = nova.sala_id;
  t("PGlite: a Sala nasce no modelo 2 com o interruptor em 2", await RM.modeloDaSala(S), 2);
  const antesDePublicar = await RJ.entrarNaSala(nova.codigo, "abcd", "jogador").then(() => null, (e) => e.codigo);
  t("PGlite: o jogador espera a publicação (Sala Abrindo)", antesDePublicar, "Sala em Preparo");
  const volta = await RM.entrarNaSala(nova.codigo, null, "jogador");
  t("PGlite: o Mestre que criou volta antes da publicação (e a página dele publica)", [volta.sala_id, volta.papel], [S, "mestre"]);
  const preparado = { ...encontroPreparado(), sala: { id: S, codigo: nova.codigo, modelo: 2 } };
  const segredo = await RM.segredoDaSala(S);
  t("PGlite: o segredo vem do servidor", segredo.length, 64);
  await L.publicarEncontro({ salaId: S, rede: RM, encontro: preparado, segredo });
  const d1 = await doc(S);
  t("PGlite: publicado na versão 1, sem ficha no documento", [Number(d1.versao), "ficha" in d1.documento.combatentes[0], "segredo" in d1.documento.sala], [1, false, false]);
  t("PGlite: a ficha e a sessão do lobo no banco", (await su("select parte, versao::int from public.sala_fichas where sala_id = $1 and combatente = 'lobo' order by parte", [S])),
    [{ parte: "ficha", versao: 1 }, { parte: "sessao", versao: 1 }]);
  await RJ.entrarNaSala(nova.codigo, "abcd", "jogador");
  await RC.entrarNaSala(nova.codigo, "abcd", "jogador");
  await trDe(U.M).rpc("promover_mestre", { p_sala: S, p_conta: U.C, p_ligado: true });

  // O jogador traz o personagem dele, e o cadastro antigo é recusado.
  const trazido = await RJ.trazerPersonagem(S, L.argumentosDeTrazer({ op: "t1", combatente: "pj:f1", nome: "Lia", digitado: "", rolagem: { natural: 11, mod: 2, total: 13 } }));
  t("PGlite: trazer_personagem", [trazido.combatente, trazido.repetido], ["pj:f1", false]);
  const pj = (await doc(S)).documento.combatentes.find((c) => c.id === "pj:f1");
  t("PGlite: o personagem entra ligado pela Sala com a iniciativa", [estavel(pj.fichaRef), estavel(pj.iniciativa), pj.dono.conta], [estavel({ chave: "sala", id: "pj:f1" }), estavel({ rolagem: 11, mod: 2, total: 13, manual: false }), U.J]);
  t("PGlite: o mesmo op não traz duas vezes", (await RJ.trazerPersonagem(S, L.argumentosDeTrazer({ op: "t1", combatente: "pj:f1", nome: "Lia", rolagem: {} }))).repetido, true);
  const legado = await trDe(U.J).rpc("adicionar_combatente", { p_sala: S, p_combatente: "pj:x", p_tipo: "personagem", p_nome: "X" }).then(() => null, (e) => e.codigo);
  t("PGlite: adicionar_combatente recusa no modelo 2", legado, "Atualize a Página");
  const legadoMestre = await trDe(U.M).rpc("gravar_estado", { p_sala: S, p_status: "ativo", p_rodada: 1, p_config: {}, p_ordem: [], p_vez: null }).then(() => null, (e) => e.codigo);
  t("PGlite: gravar_estado também", legadoMestre, "Atualize a Página");

  // As duas contas de Mestre conduzem pela lista da Sala.
  const ca = clienteFalso(linhasDe(U.M, S));
  const cc = clienteFalso(linhasDe(U.C, S));
  await ca.relerTudo();
  await cc.relerTudo();
  const opcoes = { salaId: S, grupo: "site", esperar: sem, intervalo: 3_600_000 };
  const LA = L.criarListaDaSala({ ...opcoes, cliente: ca, rede: RM, locais: L.locaisDoEncontro(preparado) });
  const LC = L.criarListaDaSala({ ...opcoes, cliente: cc, rede: RC });
  await LA.pronto;
  await LC.pronto;
  const id = docDe(LC).id;
  t("PGlite: o co-Mestre lê o Encontro com o personagem do jogador", docDe(LC).combatentes.map((c) => c.id), ["lobo", "m1", "m2", "pj:f1"]);
  t("PGlite: e a criatura com a ficha do banco", docDe(LC).combatentes[0].ficha.name, "Lobo");
  LC.atualizar(id, (e) => ({ ...e, combatentes: e.combatentes.map((c) => (c.id === "m2" ? { ...c, iniciativa: { rolagem: 19, mod: 0, total: 19, manual: false } } : c)) }));
  await LC.esperar();
  t("PGlite: o co-Mestre rola iniciativa", (await doc(S)).documento.combatentes.find((c) => c.id === "m2").iniciativa.total, 19);
  const ordem = (await su("select ordem from public.sala_ordem_mestre where sala_id = $1", [S]))[0].ordem;
  t("PGlite: a ordem do banco segue o documento", ordem, ["m2", "lobo", "pj:f1", "m1"]);
  LC.atualizar(id, comecar);
  await LC.esperar();
  const d2 = await doc(S);
  t("PGlite: o co-Mestre começa a luta", [d2.documento.status, d2.documento.ativoId, await sistemas(S) >= 2], ["ativo", "lobo", true]);
  const fecharNaLuta = await trDe(U.M).rpc("fechar_sala", { p_sala: S }).then(() => null, (e) => e.codigo);
  t("PGlite: fechar com a luta ativa recusa", fecharNaLuta, "Luta em Andamento");

  await LA.reler();
  const antes = { versao: Number(d2.versao), sistemas: await sistemas(S), sessao: (await su("select versao::int from public.sala_fichas where sala_id = $1 and combatente = 'lobo' and parte = 'sessao'", [S]))[0].versao };
  LA.atualizar(id, proximo);
  LC.atualizar(id, proximo);
  await Promise.all([LA.esperar(), LC.esperar()]);
  const d3 = await doc(S);
  const sessaoLobo = (await su("select dados, versao::int from public.sala_fichas where sala_id = $1 and combatente = 'lobo' and parte = 'sessao'", [S]))[0];
  t("PGlite: Próximo Turno nos dois aparelhos anda uma vez", [Number(d3.versao) - antes.versao, d3.documento.ativoId], [1, "m1"]);
  t("PGlite: a duração desce uma vez", [sessaoLobo.dados.dur, sessaoLobo.versao - antes.sessao], [2, 1]);
  t("PGlite: um evento de turno só", (await sistemas(S)) - antes.sistemas, 1);
  t("PGlite: e um aparelho vê Turno Já Passou", [LA.ler().aviso?.codigo ?? null, LC.ler().aviso?.codigo ?? null].sort(), [null, "Turno Já Passou"].sort());

  // Montagem velha refeita contra o banco de verdade.
  await LA.reler();
  await LC.reler();
  LA.atualizar(id, renomear("m2", "Arqueira"));
  await LA.esperar();
  LC.atualizar(id, renomear("m1", "Capitão"));
  await LC.esperar();
  t("PGlite: a montagem velha é refeita", (await doc(S)).documento.combatentes.filter((c) => c.tipo === "marcador").map((c) => c.nome), ["Capitão", "Arqueira"]);

  // O jogador retira o personagem dele.
  const retirado = await RJ.retirarPersonagem(S, "r1", "pj:f1");
  t("PGlite: retirar_personagem", [retirado.combatente, (await doc(S)).documento.combatentes.some((c) => c.id === "pj:f1")], ["pj:f1", false]);
  t("PGlite: o Mestre não retira o personagem de outro", await RC.retirarPersonagem(S, "r2", "lobo").then(() => null, (e) => e.codigo), "Sem Permissão");

  // Encerrar, fechar e o Finalizado com a chave do VTT.
  await LA.reler();
  LA.atualizar(id, (e) => ({ ...e, status: "finalizado", ativoId: null }));
  await LA.esperar();
  await trDe(U.M).rpc("fechar_sala", { p_sala: S });
  LA.desligar();
  LC.desligar();
  mem.set("dev_vtt", "1");
  const itens = [preparado];
  const lista = {
    encontros: itens,
    atualizar: (x, fn) => { const i = itens.findIndex((e) => e.id === x); itens[i] = fn(itens[i]); },
    importar: (e) => itens.unshift(e),
  };
  const r = await SE.finalizarDoCriador({ salaId: S, lista, retrato: { eu: { conta: U.M }, sala: { codigo: nova.codigo }, membros: {}, operacoes: {}, publicas: {} }, rede: RM });
  const fim = itens[0];
  t("PGlite: o Finalizado do Mestre que criou vem do banco", [fim.status, fim.combatentes.find((c) => c.id === "lobo").sessao.dur, fim.combatentes.find((c) => c.id === "m1").nome],
    ["finalizado", 2, "Capitão"]);
  t("PGlite: o Finalizado grava a chave do VTT", [r.vtt.ok, JSON.parse(mem.get(`afty_vtt_v1:${fim.id}`)).movimento.modo], [true, "naVez"]);
  t("PGlite: a recuperação fica sem confirmar (T-66)", (await su("select recuperada_em from public.salas where id = $1", [S]))[0].recuperada_em, null);
  mem.delete("dev_vtt");
  pulouPglite = false;
}

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
if (pulouPglite) console.log("(bloco PGlite pulado: passe o dist do @electric-sql/pglite para rodar o roteiro contra o salas.sql)");
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

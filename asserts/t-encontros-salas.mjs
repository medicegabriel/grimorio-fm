/* A aba única Encontros e Salas (2026-12-28, src/home/encontros-salas/): o que ela mostra das Salas, os Encontros que sobram embaixo,
   a criação da Sala em um passo, o rascunho que atravessa o login e as ligações na barra lateral e no App. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const lê = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const M = await import("../src/home/encontros-salas/minhas-salas.js");
const C = await import("../src/home/encontros-salas/criar-sala.js");
const L = await import("../src/systems/afty/encontros/telas/lista-na-tela.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp = true) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

/* ---------- 1. as Salas ---------- */
const MB = 1048576, AGORA = Date.parse("2026-12-28T12:00:00Z"), HORA = 3600000, DIA = 24 * HORA;
const em = (ms) => new Date(AGORA + ms).toISOString();
const membro = (id, extra = {}) => ({ sala_id: id, codigo: "C" + id, nome: "Sala " + id, grupo: "site", papel: "mestre", status: "aberta", criada_em: em(-DIA), ...extra });
const doUso = (id, extra = {}) => ({ salaId: id, codigo: "C" + id, nome: "Sala " + id, grupo: "site", modelo: 2, status: "aberta", criadaEm: em(-DIA), fechaEm: em(5 * HORA), usadoBytes: 10 * MB, limiteBytes: 25 * MB, ...extra });
const encontros = { site: [{ id: "e1", sala: { id: "a" } }, { id: "e2" }, { id: "e3", sala: { id: "f" } }], afty: [{ id: "x1", sala: { id: "b" } }] };
const achar = (id, grupo) => M.encontroDaSala(encontros, id, grupo);
const SALAS = [membro("a"), membro("b", { grupo: "afty" }), membro("f", { status: "fechada" }), membro("j", { papel: "jogador" }), membro("k", { papel: "mestre" }), membro("l", { papel: "jogador", status: "fechada" })];
const DETALHES = [["a", "eu"], ["b", "eu"], ["f", "eu"], ["j", "ela"], ["k", "ela"], ["l", "ela"]].map(([id, dono]) => ({ id, dono, modelo: 2, recuperada_em: null }));
const USO = { conta: { usadoBytes: 45 * MB, limiteBytes: 100 * MB, apagandoBytes: 5 * MB, limiteAbertas: 3 },
  salas: [doUso("a"), doUso("b", { criadaEm: em(-HORA) }), doUso("f", { status: "fechada", fechaEm: null, fechadaEm: em(-2 * DIA), apagaEm: em(12 * DIA), usadoBytes: 20 * MB }), doUso("p", { status: "fechada", modelo: 1, usadoBytes: 0, fechaEm: null })] };
const ids = (l) => l.map((s) => s.id);
const com = M.montarSalas({ salas: SALAS, detalhes: DETALHES, uso: USO, conta: "eu", acharEncontro: achar });
t("abertas, da mais nova para a mais velha", ids(com.abertas), ["b", "a"]);
t("fechadas com algo a recuperar ou a pesar", ids(com.fechadas), ["f"]);
t("a Sala em que sou co-Mestre não é minha", ids(com.jogo).sort(), ["j", "k"]);
t("os limites são os do banco", [com.limiteAbertas, com.limite, com.abertas[0].limite, com.conta.limite], [3, false, 25 * MB, 100 * MB]);
t("o total é o da conta, com a que está sendo apagada em Fechadas", [com.conta.usado, com.conta.emAbertas, com.conta.emFechadas], [45 * MB, 20 * MB, 25 * MB]);
t("a vaga acaba no limite que o banco mandar", M.montarSalas({ salas: SALAS, detalhes: DETALHES, uso: { ...USO, conta: { ...USO.conta, limiteAbertas: 2 } }, conta: "eu" }).limite);
const sem = M.montarSalas({ salas: SALAS, detalhes: DETALHES, uso: null, conta: "eu", acharEncontro: achar });
t("sem a função no banco, nada de número nem de limite", [sem.conta, sem.limiteAbertas, sem.limite, sem.abertas.map((s) => s.usado), sem.abertas.map((s) => s.fechaEm)], [null, null, false, [null, null], [null, null]]);
t("sem a função, as listas são as mesmas", [ids(sem.abertas).sort(), ids(sem.fechadas), ids(sem.jogo).sort()], [["a", "b"], ["f"], ["j", "k"]]);
t("a já recuperada, sem peso, sai", ids(M.montarSalas({ salas: [membro("f", { status: "fechada" })], detalhes: [{ id: "f", dono: "eu", modelo: 2, recuperada_em: em(0) }], conta: "eu" }).fechadas), []);
t("a já recuperada que ainda pesa fica, sem Recuperar", M.montarSalas({ uso: { salas: [doUso("f", { status: "fechada", recuperadaEm: em(0) })] }, conta: "eu" }).fechadas.map((s) => s.recuperavel), [false]);
const comLuta = M.montarSalas({ salas: [membro("a"), membro("b")], detalhes: [{ id: "a", dono: "eu", modelo: 2 }, { id: "b", dono: "eu", modelo: 1 }], lutas: { a: { status: "ativo", rodada: 3, combatentes: [] }, b: { status: "ativo", rodada: 9, combatentes: [] } }, conta: "eu", acharEncontro: achar });
t("a luta do banco vale só na Sala com mapa", ["a", "b"].map((id) => comLuta.abertas.find((s) => s.id === id).luta?.rodada ?? null), [3, null]);
t("sem nenhum dado, tudo vazio", M.montarSalas({}), { abertas: [], fechadas: [], jogo: [], conta: null, limiteAbertas: null, limite: false });
t("nenhum limite escrito na tela", ["minhas-salas.js", "SecaoDeSalas.jsx", "pecas.jsx", "CriarSala.jsx", "EncontrosESalas.jsx", "usar-minhas-salas.js"]
  .filter((a) => /\b(40|200) MB\b|41943040|209715200|\* ?1024/.test(lê("../src/home/encontros-salas/" + a))), []);

/* ---------- 2. nenhum Encontro some nem aparece duas vezes ---------- */
const embaixo = M.encontrosSemSala(encontros.site, com.abertas).map((e) => e.id);
t("o da Sala aberta sobe, o da fechada fica", embaixo, ["e2", "e3"]);
t("sem conta, todos ficam", M.encontrosSemSala(encontros.site, []).length, 3);
t("a Sala acha o Encontro na lista de outra rota", M.encontroDaSala(encontros, "b", "site").grupo, "afty");
t("a Sala de outro aparelho não acha nada", M.encontroDaSala(encontros, "zzz", "site"), null);

/* ---------- 3. os textos ---------- */
t("MB com vírgula, e o pouco não vira zero", [18.44 * MB, 0, 1, 40 * MB].map(M.emMb), ["18,4 MB", "0 MB", "0,1 MB", "40 MB"]);
t("fecha em", [5 * HORA, 90000, 5 * DIA, -1].map((x) => M.fechaEmTexto(em(x), AGORA)), ["Fecha em 5 h sem Atividade", "Fecha em 2 min sem Atividade", "Fecha em 5 Dias sem Atividade", "Fecha em 1 min sem Atividade"]);
t("some em", [M.someEmTexto(em(-1), AGORA), M.someEmTexto(null, AGORA), /^Some em 9 Dias \(\d\d\/\d\d\)$/.test(M.someEmTexto(em(9 * DIA), AGORA)), /^Some em 1 Dia \(/.test(M.someEmTexto(em(HORA), AGORA))], ["Some Hoje", null, true, true]);
t("cheio e a fatia da barra", [M.cheio(39 * MB, 40 * MB), M.cheio(38 * MB, 40 * MB), M.cheio(null, 40 * MB), M.fatia(1, 40 * MB), M.fatia(0, 1), M.fatia(9, 3)], [true, false, false, 1, 0, 100]);

/* ---------- 4. criar em um passo ---------- */
const listaDe = (inicio = []) => {
  const l = { encontros: inicio, guardado: [...inicio],
    criar: ({ nome }) => { const e = { id: "novo" + l.guardado.length, nome, sala: null }; l.guardado = [e, ...l.guardado]; return e; },
    atualizar: (id, fn) => { l.guardado = l.guardado.map((e) => (e.id === id ? (typeof fn === "function" ? fn(e) : { ...e, ...fn }) : e)); },
    remover: (id) => { l.guardado = l.guardado.filter((e) => e.id !== id); } };
  return l;
};
const abre = async ({ lista, encontroId }) => { const e = lista.encontros.find((x) => x.id === encontroId); lista.atualizar(encontroId, (x) => ({ ...x, sala: { id: "S" } })); return { salaId: "S", codigo: "AB12CD", nome: e.nome }; };
const recusa = (extra = {}) => async () => { throw Object.assign(new Error("Limite de Salas Abertas"), { codigo: "Limite de Salas Abertas", ...extra }); };
const falha = async (p) => { try { await C.criarSalaEmUmPasso(p); return null; } catch (e) { return e.message; } };
let l = listaDe();
t("a Sala recebe o nome, e o Encontro nasce com ele", [(await C.criarSalaEmUmPasso({ lista: l, nome: " Emboscada ", senha: "abcd", abrir: abre })).nome, l.guardado], ["Emboscada", [{ id: "novo0", nome: "Emboscada", sala: { id: "S" } }]]);
l = listaDe(); await C.criarSalaEmUmPasso({ lista: l, nome: "  ", senha: "abcd", abrir: abre }); t("sem nome, o padrão", l.guardado[0].nome, C.NOME_PADRAO);
l = listaDe([{ id: "e", nome: "Ritual", sala: null }]);
await C.criarSalaEmUmPasso({ lista: l, nome: "Ritual", senha: "abcd", encontroId: "e", abrir: abre }); t("com Encontro escolhido, nenhum nasce", l.guardado.map((e) => [e.id, e.sala.id]), [["e", "S"]]);
l = listaDe(); let pendente = {};
t("recusa do banco não deixa sobra", [await falha({ lista: l, nome: "X", senha: "abcd", pendente, abrir: recusa() }), l.guardado, pendente], ["Limite de Salas Abertas", [], {}]);
t("queda da rede guarda o Encontro", [await falha({ lista: l, nome: "X", senha: "abcd", pendente, abrir: recusa({ rede: true }) }), l.guardado.length, pendente.id], ["Limite de Salas Abertas", 1, "novo0"]);
l.encontros = l.guardado; await C.criarSalaEmUmPasso({ lista: l, nome: "X", senha: "abcd", pendente, abrir: abre }); t("e a nova tentativa usa o mesmo", [l.guardado.length, l.guardado[0].sala.id, pendente], [1, "S", {}]);
l = listaDe([{ id: "e", nome: "Ritual", sala: null }]);
t("a recusa não apaga o Encontro escolhido", [await falha({ lista: l, nome: "Outro", senha: "abcd", encontroId: "e", abrir: recusa() }), l.guardado], ["Limite de Salas Abertas", [{ id: "e", nome: "Ritual", sala: null }]]);
const meio = async (p) => { await abre(p); await recusa()(); }, fechadas = [];
l = listaDe(); await falha({ lista: l, nome: "X", senha: "abcd", abrir: meio, fechar: async (id) => fechadas.push(id) }); t("a Sala que não publicou é fechada e não prende a vaga", [fechadas, l.guardado], [["S"], []]);
l = listaDe(); await falha({ lista: l, nome: "X", senha: "abcd", abrir: meio, fechar: recusa({ rede: true }) }); t("se nem fechar deu, o Encontro segue ligado à Sala", l.guardado.map((e) => e.sala.id), ["S"]);
t("a senha tem o mínimo do banco", [C.senhaValida("abc"), C.senhaValida("abcd"), C.senhaValida("a".repeat(65)), new RegExp(`length\\(.*senha.*\\).*${C.SENHA_MINIMA}`, "i").test(lê("../supabase/salas.sql"))], [false, true, false, true]);

/* ---------- 5. o rascunho do login ---------- */
const caixa = new Map(), armazem = { getItem: (k) => caixa.get(k) ?? null, setItem: (k, v) => caixa.set(k, v), removeItem: (k) => caixa.delete(k) };
C.guardarRascunho({ nome: "X", encontroId: "e", grupo: "site", senha: "segredo" }, armazem, 0);
t("volta com o nome e o Encontro, só na mesma rota", [C.lerRascunho("site", armazem, 1000), C.lerRascunho("afty", armazem, 1000)], [{ nome: "X", encontroId: "e" }, null]);
t("vale 15 minutos e nunca leva a senha", [C.lerRascunho("site", armazem, 16 * 60000), /segredo|senha/.test([...caixa.values()].join())], [null, false]);
C.esquecerRascunho(armazem); t("fechar o diálogo esquece", C.lerRascunho("site", armazem, 1), null);

/* ---------- 6. a busca, o estado e a pasta ---------- */
const E = [{ id: "1", nome: "Caçada em Shibuya", status: "ativo", pastaId: null, combatentes: [] }, { id: "2", nome: "Ritual", status: "planejando", pastaId: "p", combatentes: [] }, { id: "3", nome: "Órfão", status: "planejando", pastaId: "sumiu", combatentes: [] }];
const filtrar = (x) => L.filtrarEncontros(E, [{ id: "p", name: "P" }], x).map((e) => e.id);
t("sem filtro, todos", filtrar({}), ["1", "2", "3"]);
t("por nome, por estado e por pasta", [filtrar({ busca: "shib" }), filtrar({ status: "planejando" }), filtrar({ pasta: "p" }), filtrar({ pasta: L.SEM_PASTA })], [["1"], ["2", "3"], ["2"], ["1", "3"]]);

/* ---------- 7. as ligações ---------- */
const APP = lê("../src/App.jsx"), BARRA = lê("../src/home/BarraLateralSite.jsx");
t("a aba única vale nas rotas públicas e no /Afty", /const comAbaUnica = rotaPublica \|\| rotaId === "afty";/.test(APP));
t("um item só no menu do site, e a Era de Ouro com os dois", [/guilda \? "Encontros" : "Encontros e Salas"/.test(BARRA), /\.\.\.\(guilda \? \[\{ id: "salas"/.test(BARRA)], [true, true]);
t("o #salas da página inicial segue", /id="salas"/.test(lê("../src/home/CentralDeJogo.jsx")));

/* ---------- 8. o que a confirmação de apagar diz ---------- */
/* Na Sala com mapa o Encontro de verdade é o do banco, e a cópia do aparelho fica parada: ela dizia "0 Combatentes" com três na Sala. */
const tres = [{ id: "1" }, { id: "2" }, { id: "3" }];
const noAparelho = (sala, combatentes = []) => ({ id: "e", combatentes, ...(sala ? { sala } : {}) });
const cartao = (modelo, luta = null) => ({ id: "a", modelo, fechadaEm: null, luta });
const comTres = { status: "ativo", rodada: 1, combatentes: tres };
const FICA = "O Encontro some da sua lista. A Sala continua aberta, com os Combatentes e o Registro.";
const diz = (e, sala) => M.textoDeApagar?.(e, sala) ?? null;
t("com mapa, o banco tem combatentes: eles ficam na Sala", diz(noAparelho({ id: "a", modelo: 2 }), cartao(2, comTres)), FICA);
t("com mapa, sem a resposta do banco: nem número nem promessa", diz(noAparelho({ id: "a", modelo: 2 }), cartao(2)), "O Encontro some da sua lista. A Sala continua aberta.");
t("com mapa, o banco sem combatente: também sem promessa", diz(noAparelho({ id: "a", modelo: 2 }, tres), cartao(2, { ...comTres, combatentes: [] })), "O Encontro some da sua lista. A Sala continua aberta.");
t("o cartão sem os detalhes ainda sabe do mapa pelo Encontro", diz(noAparelho({ id: "a", modelo: 2 }), cartao(1)), "O Encontro some da sua lista. A Sala continua aberta.");
t("sem mapa, a conta é a do aparelho", diz(noAparelho({ id: "a" }, tres), cartao(1)), "3 Combatentes e o Registro somem. A Sala continua aberta.");
t("sem Sala, como era", [diz(noAparelho(null, [tres[0]])), diz(noAparelho(null))], ["1 Combatente e o Registro somem.", "0 Combatentes e o Registro somem."]);
t("Sala com mapa que a tela ainda não leu: sem número e sem falar da Sala", diz(noAparelho({ id: "a", modelo: 2 })), "O Encontro some da sua lista.");
t("Sala com mapa já fechada: o Encontro voltou ao aparelho", diz(noAparelho({ id: "a", modelo: 2, fechadaEm: em(0) }, tres)), "3 Combatentes e o Registro somem.");
t("a janela usa essa frase", /textoDeApagar\(aApagar\.encontro, aApagar\.sala\)/.test(lê("../src/home/encontros-salas/EncontrosESalas.jsx")));

if (bad.length) { console.log(`FALHAS (${bad.length}):`); for (const b of bad) console.log("  " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

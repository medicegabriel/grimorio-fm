/* A VIDA, O PE E A ALMA ESCONDIDOS NA SALA (2026-12-23). O corte é do banco, provado em supabase/prova-vitais-ocultos-pglite.mjs.

   Aqui é o lado do aparelho:
     1. o que cada conta mostra: o dono e o Mestre com os números de `sala_vitais`, o colega e o espectador sem barra, e os alvos de
        Pedir Dano e Pedir Cura iguais;
     2. o cliente com o banco ANTIGO: a tabela que não existe não derruba a leitura nem entra no canal, cada releitura pergunta de novo, e
        o SQL colado com a aba aberta faz o canal abrir de novo com ela. Outro erro não desliga nada;
     3. o cliente com o banco novo: a tabela entra no canal, e o evento e a releitura atualizam o retrato;
     4. a Prévia de Jogador não mostra a barra escondida. */
import { register } from "node:module";

const FALSO = `data:text/javascript,${encodeURIComponent(`
  const f = () => globalThis.__redeFalsa;
  export class ErroDaSala extends Error { constructor(codigo, extra) { super(codigo); this.codigo = codigo; Object.assign(this, extra); } }
  globalThis.__ErroFalso = ErroDaSala;
  export const cliente = async () => f().cliente();
  export const lerTabela = async (t) => f().lerTabela(t);
  export const lerParte = async () => null;
  export const ocultarVitais = async (...a) => f().ocultarVitais(...a);
`)}`;
register(
  `data:text/javascript,${encodeURIComponent(`
    export async function resolve(s, c, n) {
      if (/\\/sala-rede(\\.js)?$/.test(s) && String(c.parentURL).endsWith("/sala-cliente.js")) return { url: ${JSON.stringify(FALSO)}, shortCircuit: true };
      try { return await n(s, c); } catch (e) { if (s.startsWith(".") && !s.endsWith(".js")) return n(s + ".js", c); throw e; }
    }
  `)}`,
  import.meta.url,
);
await import("../src/systems/afty/afty-derive.js");
const T = await import("../src/nuvem/sala-telas.js");
const { resumoSemVitais } = await import("../src/nuvem/sala-projecao.js");
const { abrirCliente, FASE } = await import("../src/nuvem/sala-cliente.js");
const { canonicoDaPrevia } = await import("../src/systems/afty/encontros/vtt/telas/previa-de-jogador.js");
const { projetarVista } = await import("../src/systems/afty/encontros/vtt/projecao.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok += 1;
  else bad.push(`FALHOU ${nome}\n   real:     ${JSON.stringify(real)}\n   esperado: ${JSON.stringify(esp)}`);
};

/* ---------- 1. o que cada conta mostra ---------- */

const CHEIO = { pv: 12, pvMax: 52, pvTemp: 3, pe: 4, peMax: 14, peTemp: 0, alma: 31, almaMax: 52, condicoes: ["Caído"], efeitos: ["Bênção"], caido: false, morto: false };
const CORTE = resumoSemVitais(CHEIO);
t("o corte guarda só o que não é número", CORTE, { condicoes: ["Caído"], efeitos: ["Bênção"], caido: false, morto: false, vitaisOcultos: true });
t("sem resumo publicado", resumoSemVitais(null), { vitaisOcultos: true });

const linha = (combatente, dono, nome, publico) => ({ combatente, tipo: "personagem", dono, visao: null, nome, lado: "jogador", posicao: combatente === "lia" ? 1 : 2, na_vez: false, publico });
const retrato = (conta, papel, vitais) => ({
  eu: { conta, papel }, estado: { status: "ativo", rodada: 1 }, online: [],
  membros: { m: { conta: "m", papel: "mestre", nome: "Yuki" }, a: { conta: "a", papel: "jogador", nome: "Ana" }, b: { conta: "b", papel: "jogador", nome: "Bia" } },
  resumos: { lia: linha("lia", "a", "Lia", { ...CHEIO, pv: 40 }), rui: linha("rui", "b", "Rui", CORTE) }, vitais,
});
const oculto = { rui: { combatente: "rui", estado: "oculto", resumo: CHEIO } };
const barraDoRui = (r) => T.faixaDoJogador(r).ordem.find((c) => c.id === "rui").barra;
t("dono: a faixa tem a barra", barraDoRui(retrato("b", "jogador", oculto)), { atual: 12, max: 52, temp: 3 });
t("Mestre: também", barraDoRui(retrato("m", "mestre", oculto)), { atual: 12, max: 52, temp: 3 });
for (const [quem, r] of [["colega", retrato("a", "jogador", {})], ["espectador", retrato("e", "espectador", {})], ["colega no banco antigo", retrato("a", "jogador", null)]]) {
  t(`${quem}: sem barra na faixa`, barraDoRui(r), null);
  t(`${quem}: nome e ordem seguem`, T.faixaDoJogador(r).ordem.map((c) => c.nome), ["Lia", "Rui"]);
  const rui = T.colegasDaSala(r).find((c) => c.id === "rui").resumo;
  t(`${quem}: condições no painel, sem número`, [rui.vitaisOcultos, rui.temNumeros, rui.pv, rui.condicoes], [true, false, 0, ["Caído"]]);
}
const doMestre = T.colegasDaSala(retrato("m", "mestre", oculto)).find((c) => c.id === "rui").resumo;
t("Mestre: os números no painel", [doMestre.vitaisOcultos, doMestre.temNumeros, doMestre.pv, doMestre.alma], [false, true, 12, 31]);
t("Pedir Dano e Cura seguem com o alvo", T.alvosDePedido(retrato("a", "jogador", {})), [{ id: "rui", nome: "Rui", tipo: "colega" }]);
t("e o uso em aliado também", T.alvosAliadosDaSala(retrato("a", "jogador", {}), "lia").map((a) => a.id), ["rui"]);

t("estado sem linha", T.estadoDosVitais(retrato("a", "jogador", {}), "lia"), "visivel");
t("estado com linha", T.estadoDosVitais(retrato("b", "jogador", oculto), "rui"), "oculto");
t("banco antigo: sem controle", T.estadoDosVitais(retrato("b", "jogador", null), "rui"), null);
const doisPedidos = { rui: oculto.rui, lia: { combatente: "lia", estado: "pedido", resumo: null } };
t("a lista do Mestre, pendente primeiro", T.vitaisDoMestre(retrato("m", "mestre", doisPedidos)),
  [{ id: "lia", nome: "Lia", jogador: "Ana", estado: "pedido" }, { id: "rui", nome: "Rui", jogador: "Bia", estado: "oculto" }]);
t("o jogador não tem essa lista", T.vitaisDoMestre(retrato("a", "jogador", doisPedidos)), []);
t("o negado e o visível não entram", T.vitaisDoMestre(retrato("m", "mestre", { rui: { combatente: "rui", estado: "negado" }, lia: { combatente: "lia", estado: "visivel" } })), []);

/* ---------- 2 e 3. o cliente ---------- */

globalThis.window = new EventTarget();
globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });
const SALA = "s1";
function rede({ temTabela, codigo = "PGRST205" }) {
  const estado = { temTabela, codigo, erro: null, vitais: [], leituras: 0, canais: [] };
  globalThis.__redeFalsa = {
    cliente: async () => ({
      auth: { getSession: async () => ({ data: { session: { user: { id: "b" } } } }), onAuthStateChange: () => null },
      realtime: { setAuth: async () => {} },
      channel() {
        const c = { tabelas: {}, presenceState: () => ({}), track: async () => {},
          on(tipo, f, fn) { if (tipo === "postgres_changes") c.tabelas[f.table] = fn; return c; },
          subscribe(fn) { c.status = fn; estado.canais.push(c); queueMicrotask(() => fn("SUBSCRIBED")); return c; } };
        return c;
      },
      removeChannel: async () => {},
    }),
    lerTabela: async (tabela) => {
      if (tabela === "salas") return [{ id: SALA, status: "aberta" }];
      if (tabela === "sala_membros") return [{ sala_id: SALA, conta: "b", papel: "jogador", nome: "Bia", epoca_vista: 1 }];
      if (tabela === "sala_resumos") return [linha("rui", "b", "Rui", CHEIO)];
      if (tabela === "sala_vitais") {
        estado.leituras += 1;
        if (estado.erro) throw new globalThis.__ErroFalso(estado.erro.message, { rede: false, original: estado.erro });
        if (!estado.temTabela) throw new globalThis.__ErroFalso("Tabela Ausente", { rede: false, original: { code: estado.codigo } });
        return estado.vitais;
      }
      return [];
    },
    ocultarVitais: async (_s, combatente, acao) => { estado.vitais = [{ sala_id: SALA, combatente, estado: acao === "pedir" ? "pedido" : "visivel", resumo: null }]; return estado.vitais[0].estado; },
  };
  return estado;
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
for (const codigo of ["PGRST205", "42P01"]) {
  const e = rede({ temTabela: false, codigo });
  const c = abrirCliente(SALA, { armazem: null });
  await c.pronto;
  await espera(20);
  t("banco antigo: a Sala abre", [c.ler().fase, Object.keys(c.ler().resumos)], [FASE.PRONTA, ["rui"]]);
  t("banco antigo: sem o recurso", c.ler().vitais, null);
  t("banco antigo: a tabela fica fora do canal", "sala_vitais" in e.canais[0].tabelas, false);
  t("banco antigo: as outras seguem nele", Object.keys(e.canais[0].tabelas).length, 8);
  const antes = e.leituras;
  await c.relerTudo();
  await espera(20);
  t("banco antigo: a releitura pergunta de novo, sem trocar de canal", [e.leituras - antes, e.canais.length], [1, 1]);
  e.temTabela = true;
  await c.relerTudo();
  await espera(20);
  t("SQL colado com a aba aberta: o canal novo escuta a tabela", [e.canais.length, "sala_vitais" in e.canais[1].tabelas], [2, true]);
  t("e o recurso aparece", c.ler().vitais, {});
  await c.relerTudo();
  await espera(20);
  t("e o canal não abre de novo à toa", e.canais.length, 2);
  await c.desligar();
}
{
  const e = rede({ temTabela: true });
  const c = abrirCliente(SALA, { armazem: null });
  await c.pronto;
  await espera(20);
  t("banco novo: a tabela no canal", "sala_vitais" in e.canais[0].tabelas, true);
  await c.ocultarVitais("rui", "pedir");
  t("pedir relê o retrato", T.estadoDosVitais(c.ler(), "rui"), "pedido");
  e.canais[0].tabelas.sala_vitais({ new: { sala_id: SALA, combatente: "rui", estado: "oculto", resumo: CHEIO } });
  t("o aceite chega ao vivo", T.estadoDosVitais(c.ler(), "rui"), "oculto");
  e.canais[0].tabelas.sala_vitais({ new: { sala_id: "outra", combatente: "rui", estado: "visivel" } });
  t("evento de outra Sala não vale", T.estadoDosVitais(c.ler(), "rui"), "oculto");
  const aviso = console.warn;
  console.warn = () => {};
  e.erro = { code: "57014", message: "canceling statement due to statement timeout" };
  await c.relerTudo();
  console.warn = aviso;
  t("um erro que não é de tabela ausente mantém o que se sabia", [c.ler().fase, T.estadoDosVitais(c.ler(), "rui")], [FASE.PRONTA, "oculto"]);
  e.erro = null;
  e.canais[0].status("CHANNEL_ERROR");
  await espera(2300);
  t("e a reinscrição segue escutando a tabela", "sala_vitais" in e.canais.at(-1).tabelas, true);
  await c.desligar();
}

/* ---------- 4. a Prévia de Jogador ---------- */
{
  const cena = { id: "c1", nome: "Sala", largura: 1024, altura: 1024, grade: { celulaPx: 64, metrosPorCelula: 1 }, ambiente: { luz: "plena" },
    pisos: [{ id: "p1", nome: "P", ordem: 0, mapas: [], paredes: [], portas: [], luzes: [], regioes: [] }] };
  const encontro = { combatentes: [{ id: "lia", tipo: "personagem", nome: "Lia", dono: { conta: "a" } }, { id: "rui", tipo: "personagem", nome: "Rui", dono: { conta: "b" } }] };
  const tokens = [{ id: "lia", x: 100, y: 100, personagem: true }, { id: "rui", x: 200, y: 100, personagem: true }];
  const barras = (conta, vitaisOcultos) => {
    const canonico = canonicoDaPrevia({ cena, piso: "p1", encontro, tokensDoPiso: tokens, resumos: { lia: { pv: 9, pvMax: 10 }, rui: { pv: 5, pvMax: 10 } }, sala: { delegacoes: [], vitaisOcultos } });
    const vista = projetarVista(canonico, { conta, papel: "jogador", controla: [] }, {});
    return Object.fromEntries((vista.tokens ?? []).map((x) => [x.combatenteId, x.barra]));
  };
  t("prévia sem ninguém escondido", barras("a", []).rui, { pv: 5, pvMax: 10 });
  t("prévia da colega: o token fica, sem a barra", barras("a", ["rui"]), { lia: { pv: 9, pvMax: 10 }, rui: null });
  t("prévia do dono: a barra dele fica", barras("b", ["rui"]).rui, { pv: 5, pvMax: 10 });
}

if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

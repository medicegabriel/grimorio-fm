/* QUEM ESTÁ COM O ENCONTRO DA SALA ABERTO, PELO CLIENTE DE VERDADE (2026-11-27).

   Roda o `abrirCliente` de `src/nuvem/sala-cliente.js` (com o `sala-rede` trocado por um falso) contra um canal falso que
   imita o Presence do Realtime: cada canal guarda a própria cópia do estado e só a atualiza enquanto está inscrito, a chave
   é a conta (`presence.key`), duas abas da mesma conta são duas entradas na mesma chave, e a queda de um canal tira as
   entradas dele dos outros (o servidor percebe pela batida) sem mexer na cópia velha de quem caiu.

   O que este arquivo prova, lendo a tela pela `presencaNaSala`:
     1. entrada: o Mestre vê o jogador quando ele abre a Sala, e o jogador vê o Mestre e a si mesmo;
     2. duas abas da mesma conta: a conta aparece uma vez, e segue presente quando uma das abas fecha;
     3. saída: fechada a última aba, a conta vira Ausente;
     4. queda do canal: quem caiu deixa de afirmar presença (não sobra a lista velha) e os outros o veem Ausente;
     5. volta: a reinscrição do cliente (a espera de 2 s) traz a presença de volta nas duas pontas;
     6. saída da rede do aparelho (`offline`): a lista some na hora, e o `online` reinscreve;
     7. o canal velho de uma reinscrição não escreve mais na lista.
   O servidor de verdade (Supabase Realtime) com duas contas fica para a prova de ponta a ponta. */
import { register } from "node:module";

const FALSO = `data:text/javascript,${encodeURIComponent(`
  const f = () => globalThis.__redeFalsa;
  export class ErroDaSala extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
  export const cliente = async () => f().cliente();
  export const lerTabela = async (tabela) => f().lerTabela(tabela);
  export const lerParte = async () => null;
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

/* ---------- o navegador mínimo que o cliente olha ---------- */

const janela = new EventTarget();
globalThis.window = janela;
globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });

/* ---------- o Realtime falso ---------- */

const SALA = "sala-1";
const MEMBROS = [
  { sala_id: SALA, conta: "m", nome: "Yuki", papel: "mestre" },
  { sala_id: SALA, conta: "b", nome: "Bruno", papel: "jogador" },
];
let refs = 0;
const servidor = { canais: new Set(), fora: new Set() }; // `fora`: os sb sem rede

function estadoDoServidor() {
  const e = {};
  for (const c of servidor.canais) {
    if (c.status !== "SUBSCRIBED" || !c.meta) continue;
    (e[c.chave] ??= []).push({ ...c.meta, presence_ref: c.ref });
  }
  return e;
}
function espalhar() {
  const e = estadoDoServidor();
  for (const c of servidor.canais) {
    if (c.status !== "SUBSCRIBED") continue;
    c.estado = JSON.parse(JSON.stringify(e)); // a cópia de cada canal
    for (const fn of c.aoSync) fn();
  }
}

function novoSb(conta) {
  const sb = {
    conta,
    auth: { getSession: async () => ({ data: { session: { user: { id: conta } } } }) },
    realtime: { setAuth: async () => {} },
    channel(nome, { config }) {
      const c = {
        sb, nome, chave: config.presence.key, ref: `r${++refs}`, status: "novo", meta: null, estado: {}, aoSync: [], aoStatus: null,
        on(tipo, filtro, fn) { if (tipo === "presence" && filtro.event === "sync") c.aoSync.push(fn); return c; },
        subscribe(fn) {
          c.aoStatus = fn;
          servidor.canais.add(c);
          setTimeout(() => {
            if (servidor.fora.has(sb)) { c.status = "erro"; fn("CHANNEL_ERROR"); return; }
            c.status = "SUBSCRIBED";
            fn("SUBSCRIBED");
          }, 5);
          return c;
        },
        async track(meta) { c.meta = meta; espalhar(); },
        presenceState: () => c.estado,
      };
      return c;
    },
    // Como o realtime-js: sair do canal dispara CLOSED na função do `subscribe` dele.
    async removeChannel(c) { c.status = "fechado"; servidor.canais.delete(c); espalhar(); await null; c.aoStatus?.("CLOSED"); },
    criados: 0,
  };
  const channel = sb.channel;
  sb.channel = (...a) => { sb.criados += 1; return channel(...a); };
  return sb;
}

/* A rede de um aparelho cai: o servidor tira as entradas dos canais dele, e cada um recebe o erro. A cópia de quem caiu fica. */
function derrubar(sb) {
  servidor.fora.add(sb);
  const deles = [...servidor.canais].filter((c) => c.sb === sb && c.status === "SUBSCRIBED");
  for (const c of deles) c.status = "erro";
  espalhar();
  for (const c of deles) c.aoStatus?.("CHANNEL_ERROR");
}
const religar = (sb) => servidor.fora.delete(sb);

let contaAtual = null;
const sbs = [];
globalThis.__redeFalsa = {
  cliente: () => { const sb = novoSb(contaAtual); sbs.push(sb); return sb; },
  lerTabela: (tabela) => {
    if (tabela === "salas") return [{ id: SALA, status: "aberta", codigo: "ABC123", dono: "m" }];
    if (tabela === "sala_membros") return MEMBROS.map((m) => ({ ...m }));
    return [];
  },
};

const N = new URL("../src/nuvem/", import.meta.url).href;
const { abrirCliente } = await import(N + "sala-cliente.js");
const { presencaNaSala } = await import(N + "sala-telas.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  const a = JSON.stringify(real);
  const b = JSON.stringify(esperado);
  if (a === b) ok += 1;
  else bad.push(`FALHOU ${nome}\n  real:     ${a}\n  esperado: ${b}`);
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const armazem = { getItem: () => null, setItem: () => {} };

async function abrir(conta) {
  contaAtual = conta;
  const c = abrirCliente(SALA, { armazem });
  const sb = sbs[sbs.length - 1];
  await c.pronto;
  await espera(30);
  return { c, sb };
}
const presentes = (cl) => presencaNaSala(cl.c.ler()).presentes.map((p) => p.conta);
const ausentes = (cl) => presencaNaSala(cl.c.ler()).ausentes.map((p) => p.conta);
const conectado = (cl) => presencaNaSala(cl.c.ler()).conectado;

/* ---------- 1. entrada ---------- */

const mestre = await abrir("m");
t("1 Mestre sozinho", [presentes(mestre), ausentes(mestre)], [["m"], ["b"]]);
const aba1 = await abrir("b");
t("1 Mestre vê o jogador entrar", presentes(mestre), ["m", "b"]);
t("1 jogador vê o Mestre e a si", presentes(aba1), ["m", "b"]);

/* ---------- 2. duas abas da mesma conta ---------- */

const aba2 = await abrir("b");
t("2 duas abas: a conta uma vez no retrato", mestre.c.ler().online, ["b", "m"]);
t("2 duas abas: uma vez na tela", presentes(mestre), ["m", "b"]);
t("2 o servidor tem duas entradas na chave b", (estadoDoServidor().b ?? []).length, 2);
await aba1.c.desligar();
await espera(10);
t("2 uma aba fechou: segue presente", presentes(mestre), ["m", "b"]);
t("2 a outra aba segue vendo os dois", presentes(aba2), ["m", "b"]);

/* ---------- 4 e 5. queda e volta do canal ---------- */

const canalAntesDaQueda = [...servidor.canais].find((c) => c.sb === aba2.sb);
derrubar(aba2.sb);
await espera(10);
t("4 quem caiu: sem conexão", [aba2.c.ler().fase, conectado(aba2)], ["semConexao", false]);
t("4 quem caiu: sem lista velha", [aba2.c.ler().online, presentes(aba2)], [[], []]);
t("4 o Mestre vê o jogador Ausente", [presentes(mestre), ausentes(mestre)], [["m"], ["b"]]);
religar(aba2.sb);
await espera(2300); // a primeira reinscrição do cliente espera 2 s
t("5 voltou: conectado", [aba2.c.ler().fase, conectado(aba2)], ["pronta", true]);
t("5 voltou: o jogador vê os dois", presentes(aba2), ["m", "b"]);
t("5 voltou: o Mestre vê o jogador", presentes(mestre), ["m", "b"]);

/* ---------- 7. o canal velho não escreve ---------- */

t("7 um canal só do jogador no servidor", [...servidor.canais].filter((c) => c.sb === aba2.sb).length, 1);
t("7 o canal de agora é outro", canalAntesDaQueda && !servidor.canais.has(canalAntesDaQueda), true);
// Um `sync` atrasado do canal de antes da queda, com a cópia velha: o retrato fica como está.
const antes = aba2.c.ler().online;
canalAntesDaQueda.estado = { b: [{ presence_ref: "velho" }] };
for (const fn of canalAntesDaQueda.aoSync) fn();
t("7 o sync do canal velho não muda a lista", aba2.c.ler().online, antes);

/* ---------- 6. o aparelho sai da rede ---------- */

janela.dispatchEvent(new Event("offline"));
t("6 offline: a lista some na hora", [mestre.c.ler().online, conectado(mestre), aba2.c.ler().online], [[], false, []]);
janela.dispatchEvent(new Event("online"));
await espera(60);
t("6 online: o Mestre volta a ver os dois", presentes(mestre), ["m", "b"]);
t("6 online: o jogador volta a ver os dois", presentes(aba2), ["m", "b"]);

/* ---------- 8. a reinscrição não se repete ---------- */

// O CLOSED do canal que a reinscrição tira não pode agendar outra reinscrição, que derrubaria o canal novo (e o jogador
// piscaria Ausente para os outros a cada poucos segundos).
const criadosAntes = [mestre.sb.criados, aba2.sb.criados];
const vistoPeloMestre = [];
const vigia = setInterval(() => vistoPeloMestre.push(presentes(mestre).join(",")), 100);
await espera(4500);
clearInterval(vigia);
t("8 nenhum canal novo depois da volta", [mestre.sb.criados, aba2.sb.criados], criadosAntes);
t("8 o jogador não piscou Ausente", [...new Set(vistoPeloMestre)], ["m,b"]);
t("8 fases prontas", [mestre.c.ler().fase, aba2.c.ler().fase], ["pronta", "pronta"]);

/* ---------- 3. saída ---------- */

await aba2.c.desligar();
await espera(10);
t("3 a última aba fechou: Ausente", [presentes(mestre), ausentes(mestre)], [["m"], ["b"]]);
await mestre.c.desligar();
t("3 o servidor ficou vazio", estadoDoServidor(), {});

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

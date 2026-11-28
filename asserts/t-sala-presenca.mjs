/* QUEM ESTÁ COM O ENCONTRO DA SALA ABERTO (2026-11-27): `contasDoPresence` (`src/nuvem/sala-cliente.js`) e `presencaNaSala`
   (`src/nuvem/sala-telas.js`).

   O canal da Sala guarda o Presence com a conta como chave, então duas abas da mesma conta são duas entradas debaixo da
   mesma chave. O que este arquivo prova sem rede:
     1. a conta aparece uma vez, por mais abas que tenha, e segue presente enquanto sobrar uma aba;
     2. a chave sem entrada nenhuma (a última aba saiu) não conta;
     3. presentes e ausentes saem dos membros, Mestre primeiro, e quem foi removido da Sala não aparece;
     4. sem conexão (ou conectando) a lista não dá ninguém como ausente, e conectado a própria conta conta como presente
        mesmo antes do primeiro `sync`;
     5. a conta no Presence que não é membro (a linha de membro ainda não chegou) não entra.
   A entrada, a saída, a queda de conexão e as duas abas de verdade ficam na prova de ponta a ponta com duas contas. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const N = new URL("../src/nuvem/", import.meta.url).href;
const { contasDoPresence } = await import(N + "sala-cliente.js");
const { presencaNaSala } = await import(N + "sala-telas.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  const a = JSON.stringify(real);
  const b = JSON.stringify(esperado);
  if (a === b) ok += 1;
  else bad.push(`FALHOU ${nome}\n  real:     ${a}\n  esperado: ${b}`);
};

/* ---------- 1 e 2. o Presence, uma vez por conta ---------- */

const meta = (ref) => ({ conta: "x", desde: 1, presence_ref: ref });
t("vazio", contasDoPresence({}), []);
t("nulo", contasDoPresence(null), []);
t("uma aba", contasDoPresence({ b: [meta("1")] }), ["b"]);
t("duas abas da mesma conta: uma vez", contasDoPresence({ b: [meta("1"), meta("2")] }), ["b"]);
t("duas contas em ordem", contasDoPresence({ m: [meta("3")], b: [meta("1"), meta("2")] }), ["b", "m"]);
t("uma aba fechou, a outra segue", contasDoPresence({ b: [meta("2")], m: [meta("3")] }), ["b", "m"]);
t("a última aba saiu: chave vazia não conta", contasDoPresence({ b: [], m: [meta("3")] }), ["m"]);
t("entrada que não é lista não conta", contasDoPresence({ b: null, m: [meta("3")] }), ["m"]);

/* ---------- 3 a 5. presentes e ausentes ---------- */

const membros = {
  m: { conta: "m", nome: "Yuki", papel: "mestre", avatar: "https://x/m.png" },
  b: { conta: "b", nome: "Bruno", papel: "jogador" },
  a: { conta: "a", nome: "Ana", papel: "jogador" },
  e: { conta: "e", nome: "Espia", papel: "espectador" },
  r: { conta: "r", nome: "Removido", papel: "jogador", removido_em: "2026-11-27T10:00:00Z" },
};
const retrato = (fase, online, eu = "m") => ({ fase, online, eu: { conta: eu }, membros });
const contas = (l) => l.map((p) => p.conta);

const p1 = presencaNaSala(retrato("pronta", ["b", "m"]));
t("conectado", p1.conectado, true);
t("presentes, Mestre primeiro", contas(p1.presentes), ["m", "b"]);
t("ausentes, jogadores por nome e Espectador por último", contas(p1.ausentes), ["a", "e"]);
t("total sem o removido", p1.total, 4);
t("eu marcado", p1.presentes.map((p) => p.eu), [true, false]);
t("avatar e papel", [p1.presentes[0].avatar, p1.presentes[0].papel], ["https://x/m.png", "mestre"]);

t("removido no Presence não aparece", contas(presencaNaSala(retrato("pronta", ["r", "m"])).presentes), ["m"]);
t("conta fora dos membros não aparece", contas(presencaNaSala(retrato("pronta", ["z", "m"])).presentes), ["m"]);
t("eu antes do primeiro sync", contas(presencaNaSala(retrato("pronta", [], "b")).presentes), ["b"]);

const semRede = presencaNaSala(retrato("semConexao", ["b", "m"]));
t("sem conexão: ninguém presente", [semRede.conectado, contas(semRede.presentes)], [false, []]);
t("sem conexão: todos na lista, para a tela dizer Sem Conexão", contas(semRede.ausentes), ["m", "a", "b", "e"]);
t("conectando também não afirma nada", presencaNaSala(retrato("conectando", ["b"])).conectado, false);
t("retrato vazio", presencaNaSala(null), { conectado: false, presentes: [], ausentes: [], total: 0 });

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

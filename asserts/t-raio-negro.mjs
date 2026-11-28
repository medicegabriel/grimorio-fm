/* Os benefícios do Raio Negro (Livro p.192). No jogador eles esperam o primeiro Kokusen (a marca `primeiroKokusen` da ficha):
   com a Aptidão, +Nível de PE e +1 em Aura, sem ela, metade do Nível de PE pela Regra Geral "Raio Negro Geral" (autor, 2026-11-27).
   A criatura segue como antes: a Aptidão dá +ND de PE e 1 ponto de Nível de Aptidão assim que é pega.
   Os números são escritos à mão: cada caso diz a conta contra a ficha sem Aptidão e sem marca. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const Se = await import(R + "ficha/ficha-sessao.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const ficha = ({ sistema = "player", nd = 10, aptidao = false, marca = false, au = 0, classe = "conjurador" } = {}) => {
  const f = createBlankAfty();
  f.rulesVersion = sistema;
  f.core.nd = nd;
  f.especializacoes = [{ id: classe, nivel: nd }];
  f.aptidoes = { ...f.aptidoes, au };
  f.aptidoesAmaldicoadas = aptidao ? ["raio_negro"] : [];
  f.primeiroKokusen = marca;
  return f;
};
const deriva = (opcoes) => deriveAfty(ficha(opcoes));
const fontesDePe = (d) => (d.partes.pe ?? []).filter((p) => /Raio Negro/.test(p.label)).map((p) => [p.label, p.valor]);
const retrato = (d, base) => ({
  pe: d.pe - base.pe,
  au: d.aptidao.efetivo.au - base.aptidao.efetivo.au,
  pontos: d.totalAptidao - base.totalAptidao,
  fontes: fontesDePe(d),
});
const NADA = { pe: 0, au: 0, pontos: 0, fontes: [] };

t("a ficha em branco nasce sem a marca", createBlankAfty().primeiroKokusen, false);

/* ---------- Jogador ---------- */
const base = deriva();
t("sem Aptidão e sem marca não há Raio Negro nenhum", fontesDePe(base), []);
t("pegar a Aptidão não dá nada antes do primeiro Kokusen", retrato(deriva({ aptidao: true }), base), NADA);
t("sem Aptidão, a marca dá metade do Nível de PE e nenhum Nível de Aptidão", retrato(deriva({ marca: true }), base),
  { pe: 5, au: 0, pontos: 0, fontes: [["Raio Negro Geral", 5]] });
t("a metade arredonda para baixo", retrato(deriva({ nd: 11, marca: true }), deriva({ nd: 11 })).pe, 5);
t("no Nível 1 a metade é zero", retrato(deriva({ nd: 1, marca: true }), deriva({ nd: 1 })).pe, 0);
t("com a Aptidão, a marca dá o Nível de PE e +1 em Aura, sem somar a metade", retrato(deriva({ aptidao: true, marca: true }), base),
  { pe: 10, au: 1, pontos: 0, fontes: [["Raio Negro", 10]] });
t("subir de nível atualiza o PE", [
  retrato(deriva({ nd: 15, aptidao: true, marca: true }), deriva({ nd: 15 })).pe,
  retrato(deriva({ nd: 15, marca: true }), deriva({ nd: 15 })).pe,
], [15, 7]);

/* Aura no teto: o nível vira uma Aptidão de Aura à escolha (p.366). */
const noTeto = deriva({ au: 5, aptidao: true, marca: true });
t("com a Aura em 5 o ganho vira excedente", [noTeto.aptidao.efetivo.au, noTeto.aptidao.excedentes.au], [5, 1]);
t("sem a marca não há excedente", deriva({ au: 5, aptidao: true }).aptidao.excedentes.au ?? 0, 0);
t("o excedente não nasce da Regra Geral", deriva({ au: 5, marca: true }).aptidao.excedentes.au ?? 0, 0);

/* A Aptidão concedida em jogo (pelo mestre) segue a mesma marca. */
const concedida = (marca) => {
  const f = ficha({ marca });
  const s = Se.concedeNaSessao(Se.sessaoEmBranco(deriveAfty(f)), "aptidoes", "raio_negro");
  return deriveAfty(f, { concedido: s.concedido });
};
t("a concedida sem marca não dá nada", retrato(concedida(false), base), NADA);
t("a concedida com marca vale o cheio", retrato(concedida(true), base), { pe: 10, au: 1, pontos: 0, fontes: [["Raio Negro", 10]] });

/* Durante o jogo: o máximo sobe e desce, o PE atual só é aparado. */
const antes = Se.sessaoEmBranco(base);
const marcada = deriva({ aptidao: true, marca: true });
t("marcar em jogo não enche o PE atual", Se.aparaSessao(antes, marcada).peAtual, base.pe);
t("desmarcar apara o PE atual no novo máximo", Se.aparaSessao(Se.sessaoEmBranco(marcada), base).peAtual, base.pe);

t("o controle existe no jogador", [base.primeiroKokusen, marcada.primeiroKokusen],
  [{ disponivel: true, marcado: false }, { disponivel: true, marcado: true }]);

/* Sem Energia Amaldiçoada não há Kokusen. */
const semEnergia = deriva({ classe: "restringido", marca: true, aptidao: true });
t("o Restringido não recebe nada nem vê o controle",
  [semEnergia.primeiroKokusen.disponivel, fontesDePe(semEnergia)], [false, []]);

/* ---------- Criatura: igual a antes ---------- */
const criatura = deriva({ sistema: "afty" });
const aAptidao = { pe: 10, au: 0, pontos: 1, fontes: [["Raio Negro", 10]] };
t("na criatura a Aptidão vale ao ser pega", retrato(deriva({ sistema: "afty", aptidao: true }), criatura), aAptidao);
t("na criatura a marca não muda a Aptidão", retrato(deriva({ sistema: "afty", aptidao: true, marca: true }), criatura), aAptidao);
t("na criatura a marca sozinha não dá nada", retrato(deriva({ sistema: "afty", marca: true }), criatura), NADA);
t("a criatura não tem o controle", criatura.primeiroKokusen.disponivel, false);

if (bad.length) {
  console.log(`FALHAS (${bad.length}):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

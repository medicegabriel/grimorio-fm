/* PRECISÃO FORÇADA: A LINHA DE DANO MOSTRA O TOTAL, 2026-12-23.

   Livro 2.5.2, Restringido: "Se acertar o ataque, causa dano máximo, sem
   necessidade de rolar danos". O número da linha tem de ser o da rolagem. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const guardado = new Map();
globalThis.localStorage ??= {
  getItem: (k) => guardado.get(k) ?? null,
  setItem: (k, v) => { guardado.set(k, String(v)); },
  removeItem: (k) => { guardado.delete(k); },
};
const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const S = await import(R + "ficha/ficha-sessao.js");
const { prepararRolagem, danoMaximizado } = await import(R + "ficha/abas-g2/rolagem-g2.js");
const { pedidoDano } = await import(R + "ficha/abas-g2/rolagens-acoes.js");
const { rolarDano } = await import(R + "ficha/ficha-rolagem.js");
const { usarEfeitoEspecializacao } = await import(R + "ficha/ficha-especializacoes.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

for (const sistema of ["afty", "player"]) {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core.nd = 10; c.core.nivel = 10;
  c.especializacoes = [{ id: "restringido", nivel: 10 }];
  c.habilidades = ["res_precisao_forcada"];
  const d = deriveAfty(c);
  const e = d.dano.entradas.find((x) => x.ataqueId === "corpo" || x.categoria === "corpo");
  const base = S.normalizaSessao(null, d);
  const armada = usarEfeitoEspecializacao(base, d, "res_precisao_forcada");
  const total = (s, modo, linha = e) => danoMaximizado(prepararRolagem(pedidoDano(linha, modo), { sessao: s, derived: d }));
  t(`[${sistema}] desarmada não mostra total`, total(base, "normal"), null);
  const maximo = e.gruposDano.filter((g) => !g.apenasCritico).reduce((n, g) => n + g.dados * g.faces + (g.fixo || 0), 0);
  t(`[${sistema}] total é o máximo dos dados mais o fixo`, total(armada, "normal"), maximo);
  for (const modo of ["normal", "critico", "raio_negro"]) {
    const { pronta } = prepararRolagem(pedidoDano(e, modo), { sessao: armada, derived: d });
    t(`[${sistema}] ${modo}: igual à rolagem com sorteio no mínimo`, total(armada, modo), rolarDano(pronta, () => 0).total);
  }
  t(`[${sistema}] crítico passa do normal`, total(armada, "critico") > total(armada, "normal"), true);
  t(`[${sistema}] ataque à distância não é maximizado`, total(armada, "normal", { ...e, ataqueId: "distancia", categoria: "distancia" }), null);
}
if (bad.length) { console.log(`FALHAS (${bad.length}):`); for (const b of bad) console.log("  " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

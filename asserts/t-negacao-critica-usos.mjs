/* NEGAÇÃO CRÍTICA COM CONTADOR DE USOS, 2026-12-23.

   Livro 2.5.2, Suporte: "Uma quantidade de vezes igual a 1 + metade do seu bônus
   de treinamento, por cena". A habilidade não tinha contador na Ficha. */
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

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ID = "sup_negacao_critica";
const derivado = (sistema, nd) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core.nd = nd; c.core.nivel = nd;
  c.especializacoes = [{ id: "suporte", nivel: nd }];
  c.habilidades = [ID];
  return deriveAfty(c);
};

for (const sistema of ["afty", "player"]) {
  const tag = `[${sistema}]`;
  for (const nd of [4, 5, 9, 13]) {
    const d = derivado(sistema, nd);
    t(`${tag} máximo no ND ${nd} é 1 + metade do BT`, d.usosHabilidades[ID]?.max, 1 + Math.floor(d.maestria / 2));
  }
  const d = derivado(sistema, 9);
  const usos = d.usosHabilidades[ID];
  t(`${tag} volta por cena`, [usos.recarga, usos.chave], ["cena", `cena:hab:${ID}`]);

  const base = S.normalizaSessao(null, d);
  const um = S.marcaUso(base, usos, 1);
  t(`${tag} gasta um uso`, S.usosGastosDe(um, usos.chave), 1);
  t(`${tag} devolve o uso`, S.usosGastosDe(S.marcaUso(um, usos, -1), usos.chave), 0);
  t(`${tag} não passa do máximo`, S.usosGastosDe(S.marcaUso(um, usos, 99), usos.chave), usos.max);
  t(`${tag} combate novo devolve`, S.usosGastosDe(S.iniciaCombate(um, d), usos.chave), 0);
  t(`${tag} descanso devolve`, S.usosGastosDe(S.descansar(um, d), usos.chave), 0);
}

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

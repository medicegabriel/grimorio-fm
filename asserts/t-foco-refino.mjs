/* FOCO AMALDIÇOADO: REFINO (Conjurador 10, feedback de 2026-12-23).
   "Você recebe uma Aptidão Amaldiçoada ou Feitiço adicional a sua escolha", mais metade do BT nas CDs
   e no ataque amaldiçoado. A vaga adicional mora em `especializacaoConfig.refinoAdicional`. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const medir = (sistema, foco, refinoAdicional) => {
  const f = createBlankAfty();
  f.rulesVersion = sistema;
  f.core = { ...f.core, nd: 10, tipo: "conjurador", patamar: "comum", tecnicaAttr: "inteligencia" };
  f.especializacoes = [{ id: "conjurador", nivel: 10 }];
  f.attributes = { ...f.attributes, inteligencia: 20 };
  f.habilidades = ["cnj_foco_amaldicoado"];
  f.escolhasHabilidade = foco ? { cnj_foco_amaldicoado: [`cnj_foco_${foco}`] } : {};
  f.especializacaoConfig = { refinoAdicional };
  const d = deriveAfty(f);
  return [d.cd, d.testes.ataques.find((a) => a.id === "amaldicoado").bonus,
    d.totalAptidoesAmaldicoadas, d.orcamentoHabilidades.exclusivasFeitico];
};
for (const s of ["player", "afty"]) {
  const base = medir(s, null);
  const ganho = (...a) => medir(s, ...a).map((v, i) => v - base[i]);
  t(`${s}: sem escolher o adicional, só CD e ataque`, ganho("refino"), [2, 2, 0, 0]);
  t(`${s}: Aptidão adicional`, ganho("refino", "aptidao"), [2, 2, 1, 0]);
  t(`${s}: Feitiço adicional`, ganho("refino", "feitico"), [2, 2, 0, 1]);
  t(`${s}: valor desconhecido não concede`, ganho("refino", "x"), [2, 2, 0, 0]);
  t(`${s}: trocar de Foco tira a vaga`, ganho("destruicao", "feitico"), [0, 0, 0, 0]);
}
console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;

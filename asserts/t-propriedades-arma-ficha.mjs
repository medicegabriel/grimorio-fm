// Propriedades da arma no inventário da Ficha, com o texto do catálogo (2026-12-23, pedido de Maty).
import { register } from "node:module";
register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);

const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const { equipamentosDaFicha } = await import("../src/systems/afty/ficha/ficha-conteudo.js");
const { ARMA_PROPRIEDADES } = await import("../src/systems/afty/afty-equipamentos.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ficha = createBlankAfty();
ficha.equipamentos.itens = [
  { uid: "a", tipo: "arma", refId: "arm_katana", qtd: 1, equipado: true },
  { uid: "b", tipo: "arma", refId: "arm_katana", qtd: 1, equipado: false },
];
const derived = deriveAfty(ficha);
const [equipada, guardada] = equipamentosDaFicha(derived);
const linha = derived.dano.entradas.find((e) => e.propriedades?.length && e.fonte !== "basico");

t("a arma equipada tem Propriedades", equipada.propriedades.length > 0, true);
t("iguais às da linha de Dano", equipada.propriedades.map((p) => p.rotulo), linha.propriedades.map((p) => p.rotulo));
t("a arma guardada também", guardada.propriedades.map((p) => p.rotulo), equipada.propriedades.map((p) => p.rotulo));
t("cada uma leva o texto do catálogo",
  equipada.propriedades.every((p) => p.descricao === ARMA_PROPRIEDADES.find((x) => x.id === p.id).descricao && p.descricao), true);

if (bad.length) {
  console.log(`FALHAS (${bad.length}):\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

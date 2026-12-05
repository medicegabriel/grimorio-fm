import assertBase from "node:assert/strict";
let totalAsserts = 0;
const assert = new Proxy(assertBase, {
  apply(alvo, contexto, args) { totalAsserts++; return Reflect.apply(alvo, contexto, args); },
  get(alvo, chave) {
    const metodo = alvo[chave];
    return typeof metodo === "function" ? (...args) => { totalAsserts++; return Reflect.apply(metodo, alvo, args); } : metodo;
  },
});
import { register } from "node:module";
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
const { resolverFundamentoGuia: resolver, FUNDAMENTOS_GUIA, TERRENO_FUNDAMENTO, quantidadeItensFundamento, NIVEIS_APTIDAO_FUNDAMENTO } = await import(R + "afty-fundamentos-guia.js");
const { createBlankAfty, mesclaFichaAfty } = await import(R + "afty-schema.js");
const { deriveAfty } = await import(R + "afty-derive.js");
const { efeitosDaTecnica } = await import(R + "afty-efeitos.js");
const g = (...escolhas) => ({ versao: 1, escolhas });
const defesa = { tipo: "bonusMetade", bonus: [{ canal: "defesa" }] };
assert.equal(FUNDAMENTOS_GUIA.length, 23);
assert.equal(resolver(g(defesa)).pontos, 1);
assert.deepEqual(resolver(g(defesa)).efeitos, [{ canal: "defesa", expr: "piso(bt / 2)" }]);
assert.equal(resolver(g(...Array(5).fill(defesa))).efeitos.length, 0);
assert.equal(resolver(g({ tipo: "desconhecido" })).avisos.length, 1);
assert.equal(resolver(g({ tipo: "bonusInteiro", bonus: [{ canal: "bonusPericia" }] })).efeitos.length, 0);
assert.equal(resolver(g({ tipo: "bonusInteiro", bonus: [{ canal: "defesa" }] })).efeitos.length, 0);
const dividido = { tipo: "bonusInteiro", dividir: true, bonus: [{ canal: "bonusPericia", alvo: "atletismo" }, { canal: "rdTipo", alvo: "fogo" }] };
assert.equal(resolver(g(dividido)).efeitos.length, 2);
assert.equal(resolver(g({ ...dividido, bonus: [dividido.bonus[0], dividido.bonus[0]] })).efeitos.length, 0);
for (const nivel of [1, 8, 9, 14, 15, 20]) {
  const r = resolver(g({ tipo: "critico", alvo: "basico" }), nivel);
  assert.equal(Number(r.efeitos[0]?.expr ?? 0), Number(nivel >= 9) + Number(nivel >= 15));
}
assert.equal(resolver(g({ tipo: "critico", alvo: "arma" }), 20).efeitos.length, 0);
assert(resolver(g({ tipo: "compreenderAlma", detalhes: "Alma" })).avisos.some((a) => a.includes("requer Ver")));
assert(!resolver(g({ tipo: "compreenderAlma", detalhes: "Alma" }, { tipo: "verAlma", detalhes: "Alma" })).avisos.some((a) => a.includes("requer Ver")));
for (const bt of [2, 3, 4, 5, 6]) assert.equal(quantidadeItensFundamento(bt), 5 * bt);
assert.equal(quantidadeItensFundamento(undefined), 0);
assert.deepEqual(NIVEIS_APTIDAO_FUNDAMENTO, [1, 5, 9, 13]);
assert.deepEqual(resolver(g({ tipo: "itens", itensPorBT: 10 })), resolver(g({ tipo: "itens" })));
assert.deepEqual(resolver(g({ tipo: "aptidao", progressao: "1/5/7/13" })), resolver(g({ tipo: "aptidao" })));
assert.deepEqual(TERRENO_FUNDAMENTO[6], { area: 18, profundidade: 21, pe: 10 });

const ficha = createBlankAfty();
ficha.core.nd = 9;
ficha.core.tecnicaEfeitos = [{ canal: "pv", expr: "5" }];
const antes = deriveAfty(ficha);
ficha.core.fundamentoGuia = g(defesa, { tipo: "critico", alvo: "basico" });
const depois = deriveAfty(ficha);
assert.equal(depois.defesa - antes.defesa, Math.floor(antes.maestria / 2));
assert.deepEqual(depois.tecnicaEfeitos.map((e) => e.canal), ["pv"]);
assert.equal(efeitosDaTecnica(ficha).filter((e) => e.canal === "defesa").length, 1);
assert(efeitosDaTecnica(ficha).every((e) => e.exclusivo === "funcionamentoBasico"));
const recarregada = mesclaFichaAfty(JSON.parse(JSON.stringify(ficha)));
assert.deepEqual(recarregada.core.fundamentoGuia, ficha.core.fundamentoGuia);
assert.equal(deriveAfty(recarregada).defesa, depois.defesa);
ficha.core.fundamentoGuia = g();
assert.equal(deriveAfty(ficha).defesa, antes.defesa);
assert.deepEqual(ficha.core.tecnicaEfeitos, [{ canal: "pv", expr: "5" }]);
console.log("Fundamentos: orçamento, escolhas, pré-requisitos, bônus, crítico, persistência e compatibilidade passaram.");

console.log(`TODOS OS ${totalAsserts} ASSERTS PASSARAM` );

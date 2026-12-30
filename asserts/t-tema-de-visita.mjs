/* O CSS Personalizado de outra pessoa, na Ficha aberta no mapa e na Sala, não sai da Ficha (2026-12-30). O analisador de verdade é o do
   navegador: aqui uma folha de mentira responde quantas regras ele veria. */
import { register } from "node:module";
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!/\\.[a-z]+$/.test(s))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
await import(R + "afty-derive.js");
const T = await import(R + "ficha/ficha-tema.js");

let n = 0;
let ruins = 0;
function t(nome, real, esperado) {
  n += 1;
  if (JSON.stringify(real) === JSON.stringify(esperado)) return;
  ruins += 1;
  console.log(`FALHOU: ${nome}\n  veio    ${JSON.stringify(real)}\n  esperado ${JSON.stringify(esperado)}`);
}

const folhaCom = (quantas) => class {
  replaceSync() { this.cssRules = { length: quantas }; }
};
const bloco = "@scope (#afty-ficha) {\n.x { position: fixed; background-attachment: fixed; }\n}";

t("uma regra só entra, e o fixed vira absolute", T.presoNaFicha(bloco, folhaCom(1)),
  "@scope (#afty-ficha) {\n.x { position: absolute; background-attachment: fixed; }\n}");
t("com !important e sem espaço também", T.presoNaFicha(".x{POSITION:FIXED !important}", folhaCom(1)), ".x{POSITION:absolute !important}");
t("o bloco que escapou do escopo não entra", T.presoNaFicha(bloco, folhaCom(2)), "");
t("sem analisador não entra", T.presoNaFicha(bloco, undefined), "");

const tema = { ...T.temaEmBranco(), css: ".x { color: red; }", ligado: true };
t("sem @scope (aqui no node), de visita o CSS livre fica de fora", T.cssDoUsuario(tema, undefined, true), "");
t("e o próprio segue como era", T.cssDoUsuario(tema), ".x { color: red; }");
t("id de invocação que escreveria regra não entra de visita", T.cssDaInvocacao({ id: "a{}body", aparencia: tema }, true), "");

console.log(ruins ? `${ruins} de ${n} FALHARAM` : `TODOS OS ${n} ASSERTS PASSARAM`);
process.exit(ruins ? 1 : 0);

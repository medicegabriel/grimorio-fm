/* Os modelos de tema de Jujutsu Kaisen (2026-12-04, pedido do autor), só na Guilda por enquanto. Confere que cada modelo é um tema
   comum (cores que o bloco de variáveis aceita, fonte da lista fechada, CSS que o auditor não acusa), que só o Itadori tem duas faces
   e segue a Transformação, que aplicar preserva a imagem da pessoa, e a ligação com a Guilda na Ficha G2. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!/\\.[a-z]+$/.test(s))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
await import(R + "afty-derive.js");
const T = await import(R + "ficha/ficha-tema.js");
const J = await import(R + "ficha/temas-modelo-jjk.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(real) + " != " + JSON.stringify(esperado));
};
const le = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const DASH = String.fromCharCode(0x2014);

t("oito modelos", J.MODELOS_JJK.length, 8);
t("ids únicos", new Set(J.MODELOS_JJK.map((m) => m.id)).size, 8);

const vazio = T.temaEmBranco();
const imagem = { url: "https://exemplo.test/retrato.png", opacidade: 0.4, encaixe: "cover", posicao: "center top" };
for (const m of J.MODELOS_JJK) {
  const tema = T.normalizaTema(J.temaDoModelo(m, { ...vazio, imagem }, T.temaEmBranco()));
  const bloco = T.cssDasVars(tema);
  t(`${m.nome}: toda cor entra no bloco`, Object.keys(m.vars).filter((k) => !bloco.includes(`${k}: ${m.vars[k]};`)), []);
  t(`${m.nome}: fonte da lista fechada`, tema.fonte, m.fonte);
  t(`${m.nome}: a fonte é baixada`, T.fontesWebDoTema(tema).length > 0, true);
  t(`${m.nome}: o auditor não acusa nada`, T.auditaCss(m.css), []);
  t(`${m.nome}: CSS ligado`, T.cssDoUsuario(tema).length > 0, true);
  t(`${m.nome}: preserva a imagem da pessoa`, tema.imagem.url, imagem.url);
  t(`${m.nome}: usa a camada de efeito`, m.css.includes(".afty-camada-efeito"), true);
  t(`${m.nome}: fecha com menos movimento`, m.css.includes("prefers-reduced-motion"), true);
  t(`${m.nome}: duas faces só no Itadori`, T.temDuasFaces(tema), m.id === "jjk-itadori");
  t(`${m.nome}: segue a Transformação só no Itadori`, T.segueATransformacao(tema), m.id === "jjk-itadori");
  t(`${m.nome}: sem travessão nem ponto e vírgula no nome`, m.nome.includes(";") || m.nome.includes(DASH), false);
}
t("sem tema anterior, a imagem é a do tema em branco", J.temaDoModelo(J.MODELOS_JJK[0], null, vazio).imagem, vazio.imagem);

const g2 = le("../src/systems/afty/ficha/AftyFichaG2.jsx");
t("a Ficha G2 só entrega os modelos à Guilda", /modelos=\{ficha\?\.mesa === MESA_ERA_DE_OURO \? MODELOS_JJK : null\}/.test(g2), true);
t("sem travessão no módulo novo", le("../src/systems/afty/ficha/temas-modelo-jjk.js").includes(DASH), false);

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

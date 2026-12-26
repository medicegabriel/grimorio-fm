// Explosão Encadeada e Explosão Máxima do Conjurador na rolagem (autor, 2026-12-25, feedback do Lucky).
// node asserts/t-explosao-conjurador.mjs
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const R = new URL("../src/systems/afty/", import.meta.url).href;
await import(R + "afty-derive.js");
const F = await import(R + "afty-feiticos.js");
const { rolarDano } = await import(R + "ficha/ficha-rolagem.js");
const { pedidoFeitico } = await import(R + "ficha/abas-g2/rolagens-acoes.js");

let ok = 0;
const falhas = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else falhas.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const ENC = "cnj_explosao_encadeada";
const MAX = "cnj_explosao_maxima";
const dano = (extra = {}) => ({ id: "x", nome: "Raio", tipo: "dano", nivel: 3, alvo: "unico", resolucao: "ataque", acao: "comum", ...extra });
const rolagens = (f, habilidades) => F.rolagensDoFeitico(f, F.calcularFeitico(f, { nd: 14, habilidades }));
const marcas = (lista) => lista.map((r) => [!!r.explosiva, r.explosao ?? null]);

t("sem o poder, nada explode", marcas(rolagens(dano(), [])), [[false, null]]);
t("Explosão Encadeada rola o dado a mais, sem fixo", marcas(rolagens(dano(), [ENC])), [[true, { fixoPorDado: 0 }]]);
t("Explosão Máxima soma 4 por dado gerado", marcas(rolagens(dano(), [ENC, MAX])), [[true, { fixoPorDado: 4 }]]);
t("a Máxima sozinha não explode", marcas(rolagens(dano(), [MAX])), [[false, null]]);

const disparos = rolagens(dano({ subtipo: "multiplos", disparos: 3 }), [ENC, MAX]);
t("Múltiplos Disparos explodem em toda linha", disparos.length > 0 && disparos.every((r) => r.explosao?.fixoPorDado === 4), true);
const continuo = rolagens(dano({ subtipo: "continuo", duracao: "sustentada" }), [ENC]);
t("o contínuo explode no golpe e por rodada", [continuo.length, continuo.every((r) => !!r.explosao)], [2, true]);
const cura = rolagens({ id: "c", nome: "Cura", tipo: "curativo", nivel: 3, acao: "comum" }, [ENC, MAX]);
t("a cura não leva explosão", cura.length > 0 && cura.every((r) => r.explosao === undefined), true);

// Do pedido da Ficha até o resultado: todo dado no máximo gera outro, e o gerado não explode de novo.
const linha = { id: "x", nome: "Raio", tipo: "dano", nivelLabel: "Nível 3" };
const [r] = rolagens(dano(), [ENC, MAX]);
const tudoMaximo = rolarDano(pedidoFeitico(linha, r, 0, 1), () => 0.999999);
t("o pedido da Ficha leva a explosão", tudoMaximo.explosao?.dados.length, r.dados);
t("o total soma os dados, os gerados, o fixo e o +4 de cada um",
  tudoMaximo.total, r.dados * r.faces * 2 + (r.fixo || 0) + r.dados * 4);

if (falhas.length) { console.error(falhas.join("\n")); console.error(`${falhas.length} FALHARAM, ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

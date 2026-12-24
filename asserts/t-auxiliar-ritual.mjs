/* AUXILIAR EM RITUAL, 2026-12-23 (p. 322 e 323 do livro).

   Qualquer Feitiço que não use a Reação pode ser conjurado em Ritual. No Auxiliar entram a Conversão de Sustento e
   a Potencialização de Efeito, e o buff ligado usa o mesmo número da linha. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const { createBlankFeitico } = await import(R + "afty-feiticos.js");
const { estadoLigadoDoFeitico } = await import(R + "afty-combate-conjurador.js");
const { fontesParaAliados } = await import(R + "ficha/pacotes-familias.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const POT = { ativo: true, melhorias: { potencializacaoEfeito: 1 } };
const CONV = { ativo: true, melhorias: { conversaoSustento: 1 } };
for (const sistema of ["afty", "player"]) {
  const deriva = (extra, ritual = null, combate = null) => {
    const c = createBlankAfty();
    c.rulesVersion = sistema;
    c.core.nd = 10; c.core.nivel = 10;
    c.especializacoes = [{ id: "conjurador", nivel: 10 }];
    c.feiticos = [{ ...createBlankFeitico(), id: "a", nome: "Aux", tipo: "auxiliar", nivel: 3, efeitoAux: "defesa",
      duracaoAux: "imediata", ...extra }];
    if (combate) c.combate = combate;
    return deriveAfty(c, ritual ? { rituais: { a: ritual } } : {});
  };
  const linha = (...a) => deriva(...a).feiticos.lista[0];
  const prop = (l, id) => l.propriedades.find((p) => p.id === id)?.valor;

  const base = linha({});
  t(`${sistema}: sem Ritual o número não muda`, base.valor, "+6 DEF");
  t(`${sistema}: o Ritual aparece, desligado`, [base.ritual?.ativo, base.ritual?.melhoriasDisponiveis], [false, ["potencializacaoEfeito"]]);
  const pot = linha({}, POT);
  t(`${sistema}: Imediata soma o nível`, pot.valor, "+9 DEF");
  t(`${sistema}: a Ação Comum vira Completa`, prop(pot, "conjuracao"), "Ação Completa");
  t(`${sistema}: CD 10 + dobro do nível + 2 por melhoria`, pot.ritual.teste?.cd, 18);
  t(`${sistema}: duas vagas da Comum para a Completa`, pot.ritual.limite, 2);
  t(`${sistema}: Duradoura soma metade do nível`, linha({ duracaoAux: "duradoura", rodadasDur: 3 }, POT).valor,
    `+${parseInt(linha({ duracaoAux: "duradoura", rodadasDur: 3 }).valor, 10) + 1} DEF`);
  t(`${sistema}: Ação Bônus dá uma vaga`, linha({ acaoAux: "bonus" }, POT).ritual.limite, 1);
  t(`${sistema}: Ação Completa vira Ritual Estendido, sem teste`, (() => {
    const r = linha({ acaoAux: "completa" }, POT).ritual;
    return [r.estendido, r.limite, r.teste];
  })(), [true, 5, null]);
  const reacao = linha({ efeitoAux: "tr" }, POT);
  t(`${sistema}: Reação não aceita Ritual`, [reacao.ritual?.proibido, reacao.valor], [true, linha({ efeitoAux: "tr" }).valor]);

  const sust = { duracaoAux: "sustentada" };
  t(`${sistema}: Sustentado mostra a manutenção`, [prop(linha(sust), "duracao"), prop(linha(sust), "sustentacaoAux") != null
    || JSON.stringify(linha(sust).propriedades).includes("PE")], ["Sustentada", true]);
  const conv = linha(sust, CONV);
  t(`${sistema}: Conversão de Sustento vira Concentração, sem manutenção`,
    [prop(conv, "duracao"), JSON.stringify(conv.propriedades).includes(" PE"), conv.valor], ["Concentração", false, linha(sust).valor]);

  // O que ainda é pergunta ao autor não soma nada.
  t(`${sistema}: dado adicional não recebe a Potencialização`, linha({ efeitoAux: "danoDurante" }).ritual, null);
  const mult = { multiplosAtivo: true, duracaoMult: "sustentada", efeitosMult: [
    { id: "1", efeito: "defesa", nivel: 2 }, { id: "2", efeito: "rd", nivel: 1 }] };
  t(`${sistema}: Múltiplos Efeitos só tem a Conversão`, linha(mult).ritual?.melhoriasDisponiveis, ["conversaoSustento"]);
  t(`${sistema}: Técnica Marcial não tem Ritual`, linha({ marcial: true }, POT).ritual, null);

  // O buff ligado usa o número da linha.
  const ligado = { ativo: true, [estadoLigadoDoFeitico("a")]: true };
  const def = (ritual) => deriva({}, ritual, ligado).defesa;
  t(`${sistema}: o buff ligado entra na Defesa`, def(null) - deriva({}).defesa, 6);
  t(`${sistema}: e o Ritual soma o nível nele`, def(POT) - deriva({}).defesa, 9);

  // O Pacote para Aliados: o Ritual é uma escolha do efeito, e sem ela o número é o de sempre.
  const pacote = (extra) => {
    const c = createBlankAfty();
    c.rulesVersion = sistema;
    c.core.nd = 10; c.core.nivel = 10;
    c.especializacoes = [{ id: "conjurador", nivel: 10 }];
    c.feiticos = [{ ...createBlankFeitico(), id: "a", nome: "Aux", tipo: "auxiliar", nivel: 3, efeitoAux: "defesa", duracaoAux: "imediata", ...extra }];
    return fontesParaAliados(c, deriveAfty(c)).porChave.get("feitico|a");
  };
  const fonte = pacote({});
  t(`${sistema}: aliado sem Ritual`, fonte.resolver({}).beneficios.map((b) => b.valor), [6]);
  t(`${sistema}: aliado em Ritual`, fonte.resolver({ ritual: "potencializacaoEfeito" }).beneficios.map((b) => b.valor), [9]);
  t(`${sistema}: a escolha aparece`, fonte.escolhas[0]?.opcoes.map((o) => o.id), ["nao", "potencializacaoEfeito"]);
  const manut = pacote({ duracaoAux: "sustentada" }).resolver({ ritual: "conversaoSustento" });
  t(`${sistema}: aliado com Conversão não paga manutenção`, [manut.custoEmissor.includes("Rodada"), manut.condicoes.includes("Concentração do Emissor")], [false, true]);
  t(`${sistema}: Reação não oferece Ritual`, pacote({ efeitoAux: "tr" }).escolhas, []);
}

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

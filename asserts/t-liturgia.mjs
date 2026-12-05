import assertBase from "node:assert/strict";
let totalAsserts = 0;
const assert = new Proxy(assertBase, {
  apply(alvo, contexto, args) { totalAsserts++; return Reflect.apply(alvo, contexto, args); },
  get(alvo, chave) {
    const metodo = alvo[chave];
    return typeof metodo === "function" ? (...args) => { totalAsserts++; return Reflect.apply(metodo, alvo, args); } : metodo;
  },
});
import { readFileSync } from "node:fs";
import { register } from "node:module";
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
const { createBlankAfty } = await import(R + "afty-schema.js");
const { deriveAfty } = await import(R + "afty-derive.js");
const { normalizarPacote, validarPacote, aplicarAddons, feiticosDeAddon } = await import(R + "afty-addons.js");
const { sessaoEmBranco, normalizaSessao } = await import(R + "ficha/ficha-sessao.js");
const { executarLiturgia, sincronizarLiturgia, manterLiturgia } = await import(R + "encontros/liturgia-encontro.js");
const { consumirEventoLiturgia } = await import(R + "afty-liturgia-modelos.js");
const { pedidoTeste } = await import(R + "ficha/abas-g2/rolagens-acoes.js");
const pedidoResistenciaG2 = pedidoTeste({ nome: "Vontade", bonus: 5, resistenciaId: "vontade" });
assert.equal(pedidoResistenciaG2.resistenciaId, "vontade");
assert.equal(pedidoTeste({ nome: "Percepcao", bonus: 4 }).resistenciaId, undefined);
const pacote = normalizarPacote(JSON.parse(readFileSync(new URL("../addons/liturgia-ressonancia.json", import.meta.url), "utf8")));
assert.deepEqual(validarPacote(pacote), []);
aplicarAddons([pacote]);
const ficha = createBlankAfty();
ficha.core.nd = 40;
ficha.core.tecnicaAttr = "sabedoria";
ficha.addons = [pacote];
ficha.feiticos = feiticosDeAddon(ficha, 5);
assert.equal(ficha.feiticos.length, 9);
const derivar = (c) => deriveAfty({ ...c.ficha, combate: c.sessao.combate, buffsSessao: c.sessao.buffs },
  { condicoes: c.sessao.condicoes, almaAtual: c.sessao.almaAtual, vidaAtual: c.sessao.hpAtual });
const ator = (id, lado, x) => ({ id, nome: id, ficha: structuredClone(ficha), flags: { lado },
  posicaoLiturgia: { x, y: 0, z: 0 }, sessao: { ...sessaoEmBranco(deriveAfty(ficha)), peAtual: 500, rodada: 1, combate: { ativo: true } } });
const novo = () => ({ status: "ativo", rodada: 1, ativoId: "a", combatentes: [ator("a", "jogador", 0), ator("b", "aliado", 3), ator("c", "inimigo", 6)], log: [] });
const id = (chave) => `liturgia-ressonancia:${chave}`;
const cast = (e, chave, extra = {}) => executarLiturgia(e, { tipo: "conjurar", origem: "a", feitico: id(chave), alvo: "b", ...extra }, derivar, () => 0);
const eid = (e, chave, valor) => executarLiturgia(e, { tipo: "eid", origem: "a", feitico: id(chave), eid: valor }, derivar);
const actor = (e, quem = "a") => e.combatentes.find((c) => c.id === quem);
const linha = (e, chave) => derivar(actor(e)).feiticos.lista.find((f) => f.id === id(chave));
const ok = (e) => assert.equal(e.liturgiaAviso ?? null, null);

let e = novo();
assert.equal(linha(e, "melodie").liturgia.calc.valor, 4);
assert.equal(linha(e, "autosuggestion").liturgia.calc.valor, 4);
assert.equal(linha(e, "aurora").liturgia.calc.valor, 4);
assert.equal(linha(e, "blume").liturgia.calc.dados, 5);
assert.equal(linha(eid(e, "blume", "wille"), "blume").liturgia.calc.dados, 3);
assert.equal(linha(eid(e, "requiem", "wille"), "requiem").liturgia.calc.dados, 8);
assert.equal(linha(eid(e, "requiem", "rein"), "requiem").liturgia.calc.dados, 12);
const base = derivar(actor(e, "b"));
e = cast(e, "autosuggestion", { presence: "b" }); ok(e);
assert.equal(actor(e).sessao.peAtual, 495);
assert.equal(actor(e).sessao.liturgiaPresenceRodada, 1);
assert.equal(actor(e, "b").sessao.buffs.length, 2);
const comBuff = derivar(actor(e, "b"));
assert.equal(comBuff.testes.ataques[0].bonus - base.testes.ataques[0].bonus, 4, "Fontes usam exclusividade nativa");
assert.equal(derivar(actor(e)).testes.ataques[0].bonus, derivar(actor(novo())).testes.ataques[0].bonus, "Não aplica ao conjurador");
e = cast(e, "autosuggestion", { presence: "b" }); ok(e);
assert.equal(actor(e, "b").sessao.buffs.length, 2, "Sem empilhar cópias");
const persistida = normalizaSessao(JSON.parse(JSON.stringify(actor(e, "b").sessao)));
assert.equal(persistida.buffs.length, 2);
const consumida = consumirEventoLiturgia(persistida, { tipo: "teste", ataqueId: "corpo" });
assert.equal(consumida.buffs.length, 1);
assert.equal(consumirEventoLiturgia(persistida, { tipo: "dano", ataqueId: "corpo" }).buffs.length, 2);
e = sincronizarLiturgia(e, { inicioTurno: "a" });
assert.equal(actor(e, "b").sessao.buffs.length, 1);
e = sincronizarLiturgia({ ...e, rodada: 2 });
assert.equal(actor(e, "b").sessao.buffs.length, 0);

e = cast(novo(), "melodie"); ok(e);
assert.equal(derivar(actor(e, "b")).defesasDano.porTipo.im.rd - base.defesasDano.porTipo.im.rd, 4);
e = sincronizarLiturgia({ ...e, rodada: 2 });
assert.equal(actor(e, "b").sessao.buffs.length, 3);
e = sincronizarLiturgia({ ...e, rodada: 3 });
assert.equal(actor(e, "b").sessao.buffs.length, 0);

e = cast(novo(), "alchimie"); ok(e);
assert.equal(actor(e).sessao.peAtual, 500);
e = eid(e, "alchimie", "rein");
e = cast(e, "alchimie"); ok(e);
assert.equal(actor(e, "b").sessao.buffs.length, 5, "Trocar Eid substitui o anterior");
assert.equal(consumirEventoLiturgia(actor(e, "b").sessao, { resistenciaId: "vontade" }).buffs.length, 0);

e = cast(novo(), "aurora", { presence: "b" }); ok(e);
assert.ok(actor(e).sessao.liturgiaAura);
const pe = actor(e).sessao.peAtual;
e = manterLiturgia({ ...e, rodada: 2 }, derivar); ok(e);
assert.equal(actor(e).sessao.peAtual, pe - 2);
e = manterLiturgia(e, derivar);
assert.equal(actor(e).sessao.peAtual, pe - 2, "Manutenção idempotente");
e = executarLiturgia(e, { tipo: "posicao", origem: "b", posicao: { x: 7, y: 0, z: 0 } }, derivar);
assert.equal(actor(e, "b").sessao.buffs.filter((b) => b.habilidade === "aurora").length, 0);
e = executarLiturgia(e, { tipo: "posicao", origem: "b", posicao: { x: 3, y: 0, z: 0 } }, derivar);
assert.equal(actor(e, "b").sessao.buffs.filter((b) => b.habilidade === "aurora").length, 0, "Voltar não reaplica");
e = sincronizarLiturgia(e, { inicioTurno: "a" });
e = executarLiturgia(e, { tipo: "aura", origem: "a", feitico: id("aurora"), alvo: "b" }, derivar, () => 0); ok(e);
assert.equal(actor(e, "b").sessao.buffs.length, 1);
assert.equal(actor(e).sessao.peAtual, pe - 2);

e = cast(eid(novo(), "blume", "wille"), "blume", { centro: { x: 0, y: 0, z: 0 } }); ok(e);
assert.equal(actor(e, "c").posicaoLiturgia.x, 3);
assert.equal(actor(e, "c").sessao.liturgiaDanos.length, 1);
assert.equal(actor(e, "c").sessao.hpAtual, actor(novo(), "c").sessao.hpAtual, "PV aguarda defesa confirmada");
const pendente = actor(e, "c").sessao.liturgiaDanos[0];
e = executarLiturgia(e, { tipo: "dano", origem: "c", id: pendente.id, valor: 2 }, derivar); ok(e);
assert.equal(actor(e, "c").sessao.liturgiaDanos.length, 0);

e = cast(eid(novo(), "blume", "rein"), "blume", { centro: { x: 0, y: 0, z: 0 } }); ok(e);
assert.ok(actor(e, "b").sessao.pvTempFontes["Liturgia: Blatt Blume"] > 0);
e = sincronizarLiturgia(e, { limpar: true });
assert.deepEqual(actor(e, "b").sessao.pvTempFontes, {});

const antes = novo();
const fora = cast(antes, "autosuggestion", { alvo: "c" });
assert.ok(fora.liturgiaAviso);
assert.deepEqual(fora.combatentes, antes.combatentes, "Erro é atômico");
const semPE = novo(); actor(semPE).sessao.peAtual = 0;
assert.ok(cast(semPE, "melodie").liturgiaAviso);
console.log("Liturgia: cálculos, destinatários, eventos, aura, persistência e atomicidade passaram.");

console.log(`TODOS OS ${totalAsserts} ASSERTS PASSARAM` );

import assert from "node:assert/strict";
import { register } from "node:module";

register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
const { createBlankAfty } = await import(R + "afty-schema.js");
const { deriveAfty } = await import(R + "afty-derive.js");
const { aplicarAddons } = await import(R + "afty-addons.js");
const S = await import(R + "ficha/ficha-sessao.js");
const { daSessao } = await import(R + "ficha/efeitos/sessao-g2.js");
const { derivarCom, montarGrupos, montarOpcoes } = await import(R + "ficha/efeitos/efeitos-dados.js");
const { montarRepertorio, estadosDaFicha, controlesEmJogo } = await import(R + "ficha/efeitos/repertorio.js");
const { planoDoPreparo, previaDoPlano } = await import(R + "ficha/efeitos/g2-preparo.js");
const { aplicaEstados, registraPv } = await import(R + "ficha/efeitos/operacoes.js");

aplicarAddons([]);
const base = createBlankAfty();
base.core.nd = 10;
base.aptidoes.cl = 2;
const peGasto = 3;
let verificacoes = 0;

for (const rulesVersion of ["player", "afty"]) {
  for (const avancada of [false, true]) {
    const ficha = { ...base, rulesVersion, aptidoesAmaldicoadas: avancada ? ["cobrir_se", "cobertura_avancada"] : ["cobrir_se"] };
    const calculo = (sessao) => derivarCom(ficha, sessao);
    const inicial = deriveAfty(ficha);
    const sessao = S.iniciaCombate(S.sessaoEmBranco(inicial), inicial);
    const derived = calculo(sessao);
    const mesa = daSessao(sessao);
    const rep = montarRepertorio(ficha, derived);
    const estados = estadosDaFicha(derived);
    const pacote = { rep, estados, controles: controlesEmJogo(estados, rep) };
    const o = montarOpcoes(pacote, montarGrupos(pacote)).find((opcao) => opcao.item?.id === "cobrir_se");
    const deps = { derived, calculo };
    const m = { ficha, derived, sessao, mesa, combate: true, simularEstados: (pedido) => aplicaEstados(mesa, pedido, deps) };
    const plano = planoDoPreparo({ o, valores: { cobrirSePE: peGasto }, m });
    const pvEsperado = peGasto * (avancada ? 8 : 4);
    const caso = `${rulesVersion}, ${avancada ? "com" : "sem"} Cobertura Avançada`;

    assert.equal(derived.aptidao.disponiveisConteudo.includes("cobertura_avancada"), avancada, caso);
    assert.equal(plano.custo.manual, peGasto, caso);
    assert.equal(previaDoPlano(plano, m, derived).pv?.concede, pvEsperado, `${caso}: prévia de Cobrir-se`);

    const confirmado = aplicaEstados(mesa, plano.pedido, deps);
    assert.ok(!confirmado.erro, confirmado.erro);
    const registrado = registraPv(confirmado.mesa, { beneficio: "cobrir", concede: pvEsperado, rodadaVista: sessao.rodada }, deps);
    assert.ok(!registrado.erro, registrado.erro);
    assert.deepEqual(registrado.mesa.sessao.pvTempFontes, { "Cobrir-se": pvEsperado }, `${caso}: reserva avulsa`);
    verificacoes += 6;
  }
}

console.log(`TODOS OS ${verificacoes} ASSERTS PASSARAM`);

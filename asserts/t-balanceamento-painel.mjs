import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// A entrada do servidor prepara a resolução dos módulos do catálogo no Node.
import "../server/balanceamento.js";

/* O PAINEL DE BALANCEAMENTO 2 (2026-12-16): as contas de `painel-dados.js` e a carga paginada de `painel-carga.js`.
   A amostra é fictícia (`balanceamento-ficticio.mjs`, semente fixa), nunca a base real. */
const R = await import("../src/systems/afty/balanceamento/resumo.js");
const D = await import("../src/systems/afty/balanceamento/painel-dados.js");
const { carregarAmostra } = await import("../src/systems/afty/balanceamento/painel-carga.js");
const { gerarAmostra } = await import("./balanceamento-ficticio.mjs");
const { CATEGORIAS, HABILIDADE_ESPECIALIZACAO, DONOS_ESCOLHA_ORIGEM, TIPO_DO_ENCANTAMENTO_ID } = R;

let ok = 0;
const t = (real, esperado, nome = "") => {
  assert.deepEqual(real, esperado, nome);
  ok += 1;
};
const AGORA = Date.parse("2026-12-16T12:00:00.000Z");
const DIA = 86400000;
const quando = (dias) => new Date(AGORA - dias * DIA).toISOString();

/* ---------- Linhas à mão ---------- */
const vazio = (chaves) => Object.fromEntries(chaves.map((k) => [k, {}]));
const SURTO = "cmb_surto_de_acao";
t(HABILIDADE_ESPECIALIZACAO[SURTO], { especializacao: "combatente", nivel: 8 }, "Surto de Ação pede Combatente 8");
const ENC_ARMA = Object.keys(TIPO_DO_ENCANTAMENTO_ID).find((e) => TIPO_DO_ENCANTAMENTO_ID[e] === "arma");
const POSTURA = Object.keys(CATEGORIAS.internasHabilidades).find((k) => CATEGORIAS.habilidades[k.split(">")[0]]);
const [PAI_POSTURA] = POSTURA.split(">");
const ESC_ORIGEM = Object.keys(CATEGORIAS.internasOrigem)[0];
const [DONO_ORIGEM_CAT, DONO_ORIGEM_ID] = DONOS_ESCOLHA_ORIGEM[ESC_ORIGEM.split(">")[0]][0].split(":");

function v2({ nivel = 10, esp = { combatente: 10 }, esc = {}, eleg = {}, conc = {}, auto = {}, numeros = {}, marcas = {}, addons = false,
  dias = 1, versao = 2 } = {}) {
  const resumo = {
    nivel, addons,
    escolhas: { ...vazio(Object.keys(CATEGORIAS)), origens: { inato: 1 }, especializacoes: esp, metodos: { fixos: 1 }, ...esc },
    concedidas: { ...vazio(R.CONCEDIDAS), ...conc },
    automaticas: { habilidades: auto },
    elegiveis: { ...Object.fromEntries(R.ELEGIVEIS.map((k) => [k, []])), ...eleg },
    criados: { feiticos: [], armas: [], habilidadesUnicas: 0, forjas: [], dominios: [], votos: { contratuais: 0, mecanicos: 0 },
      invocacoes: [], outros: { pacto: 0, modificacoes: 0, tita: 0, oficios: 0 } },
    numeros: { ...Object.fromEntries(R.NUMEROS.map((k) => [k, 0])), tr: { fortitude: 0, reflexos: 0, vontade: 0, astucia: 0, integridade: 0 }, ...numeros },
    marcas: { ajusteManual: [], orcamentoEstourado: [], ...marcas },
    atributos: { base: {}, nivel: {}, origem: {}, final: {}, permanente: {} },
  };
  assert.ok(R.resumoValido(resumo, 2), "resumo 2 à mão válido");
  return { recebidoEm: quando(dias), resumo: versao === null ? resumo : { ...resumo, versao: 2 } };
}
function v1({ nivel = 10, esp = { combatente: 10 }, habilidades = {}, dias = 1, comVersao = false } = {}) {
  const resumo = {
    nivel, addons: false,
    escolhas: { origens: { inato: 1 }, clas: {}, especializacoes: esp, metodos: { fixos: 1 }, pericias: {}, talentos: {}, habilidades,
      aptidoes: {}, trilhas: {}, treinamentos: {}, treinosEspeciais: {}, feiticos: {} },
    atributos: { base: {}, nivel: {}, origem: {} },
  };
  return { recebidoEm: quando(dias), resumo: comVersao ? { ...resumo, versao: 1 } : resumo };
}

/* ---------- Normalização ---------- */
const ECL = R.CATEGORIAS && Object.keys(CATEGORIAS.habilidades).includes("ecl_qualquer") ? null : "sup_ecl_inexistente";
const GERAL = Object.keys(CATEGORIAS.gerais)[0];
const linhaV1 = D.normalizarLinha(v1({ habilidades: { [SURTO]: 1, [GERAL]: 1, [ECL]: 1, cmb_que_nao_existe: 1 } }));
t(linhaV1.versao, 1, "sem versão e sem elegíveis é 1");
t(linhaV1.esc.habilidades, { [SURTO]: 1 }, "resumo 1: Geral sai de Habilidades e id fora do catálogo cai");
t(linhaV1.esc.gerais, { [GERAL]: 1 });
t(linhaV1.eleg, null);
t(D.normalizarLinha(v1({ comVersao: true })).versao, 1);
t(D.normalizarLinha(v2({ versao: null })).versao, 2, "sem versão mas com elegíveis é 2");
t(D.normalizarLinha({ recebidoEm: quando(1), resumo: null }), null);
t(D.normalizarLinha({ recebidoEm: quando(1), resumo: { nivel: 3, escolhas: { especializacoes: {} } } }), null);
const multi = D.normalizarLinha(v2({ esp: { lutador: 3, combatente: 7 } }));
t([multi.principal, multi.combinacao], ["combatente", "combatente+lutador"]);
t(D.informa(linhaV1, "habilidades"), true);
t(D.informa(linhaV1, "itens"), false, "resumo 1 não informa equipamento");

/* ---------- A pergunta do autor: das fichas que podem ter Surto de Ação, quantas pegaram? ---------- */
const surto = D.prepararAmostra([
  v2({ esp: { combatente: 8 }, esc: { habilidades: { [SURTO]: 1 } } }),
  v2({ esp: { combatente: 9 }, esc: { habilidades: { [SURTO]: 1 } } }),
  v2({ esp: { combatente: 12 }, eleg: { habilidades: [SURTO] } }),
  v2({ esp: { combatente: 5 } }), // abaixo do nível: nem pega nem elegível, fica fora da base
  v2({ esp: { combatente: 10 }, conc: { habilidades: { [SURTO]: 1 } } }), // recebeu sem escolher: fora da base, conta em Recebem
  v1({ esp: { combatente: 10 }, habilidades: { [SURTO]: 1 } }), // resumo 1 não diz elegibilidade: fora da base e do numerador
]);
const linhaSurto = D.adesao(surto, "habilidades").find((x) => x.id === SURTO);
t([linhaSurto.escolheram, linhaSurto.base, linhaSurto.recebem], [2, 3, 1], "adesão entre elegíveis");
t(D.adesaoDe(surto, "habilidades", SURTO), { escolheram: 2, base: 3, taxa: 2 / 3 });
const porNivel = D.adesaoPorNivel(surto, "habilidades", SURTO);
t(porNivel.porEspecializacao, "combatente", "adesão por nível NA Especialização");
t(porNivel.faixas.filter((f) => f.base).map((f) => [f.rotulo, f.escolheram, f.base]), [["8", 1, 1], ["9", 1, 1], ["12", 0, 1]]);
const det = D.detalhe(surto, "habilidades", SURTO);
t([det.recebem, det.baseRecebem], [1, 5]);

/* ---------- Bases das outras famílias ---------- */
const ENC_OUTRO_TIPO = Object.keys(TIPO_DO_ENCANTAMENTO_ID).find((e) => TIPO_DO_ENCANTAMENTO_ID[e] === "escudo");
const familias = D.prepararAmostra([
  v2({ esc: { grausFerramenta: { "arma:quarto": 1 }, encantamentos: { [ENC_ARMA]: 1 } } }),
  v2({ esc: { grausFerramenta: { "arma:terceiro": 1 } } }),
  v2({ esc: { grausFerramenta: { "escudo:quarto": 1 } } }),
  v2({}),
  v2({ esc: { habilidades: {} }, auto: Object.fromEntries([[Object.keys(R.AUTOMATICAS)[0], 1]]) }),
  v2({ esc: { [DONO_ORIGEM_CAT]: { [DONO_ORIGEM_ID]: 1 }, internasOrigem: { [ESC_ORIGEM]: 1 } } }),
  v2({ esc: { [DONO_ORIGEM_CAT]: { [DONO_ORIGEM_ID]: 1 } } }),
]);
const enc = D.adesao(familias, "encantamentos");
t([enc.find((x) => x.id === ENC_ARMA).escolheram, enc.find((x) => x.id === ENC_ARMA).base], [1, 2], "Encantamento de arma sobre quem tem arma Ferramenta");
t(enc.find((x) => x.id === ENC_OUTRO_TIPO).base, 1, "Encantamento de escudo sobre quem tem escudo Ferramenta");
const graus = D.adesao(familias, "grausFerramenta");
t([graus.find((x) => x.id === "arma:quarto").escolheram, graus.find((x) => x.id === "arma:quarto").base], [1, 2]);
t(D.adesao(familias, "itens")[0].base, 7, "Itens sobre todas as fichas do resumo 2");
const origem = D.adesao(familias, "internasOrigem").find((x) => x.id === ESC_ORIGEM);
t([origem.escolheram, origem.base], [1, 2], "escolha de Origem sobre quem tem o dono");
const postura = D.prepararAmostra([
  v2({ esc: { habilidades: { [PAI_POSTURA]: 1 }, internasHabilidades: { [POSTURA]: 1 } } }),
  v2({ conc: { habilidades: { [PAI_POSTURA]: 1 } } }),
  v2({}),
]);
const linhaPostura = D.adesao(postura, "internasHabilidades").find((x) => x.id === POSTURA);
t([linhaPostura.escolheram, linhaPostura.base], [1, 2], "escolha interna sobre quem tem a Habilidade, escolhida ou recebida");
const DE_AUTOMATICA = Object.keys(CATEGORIAS.internasHabilidades).find((k) => R.AUTOMATICAS[k.split(">")[0]]);
if (DE_AUTOMATICA) {
  const pai = DE_AUTOMATICA.split(">")[0];
  const auto = D.prepararAmostra([v2({ auto: { [pai]: 1 }, esc: { internasHabilidades: { [DE_AUTOMATICA]: 1 } } }), v2({ auto: { [pai]: 1 } }), v2({})]);
  const x = D.adesao(auto, "internasHabilidades").find((i) => i.id === DE_AUTOMATICA);
  t([x.escolheram, x.base], [1, 2], "escolha interna de Habilidade automática sobre quem a recebe");
}

/* ---------- Filtros ---------- */
const filtro = D.prepararAmostra([
  v2({ nivel: 4, esp: { lutador: 4 }, dias: 3 }),
  v2({ nivel: 12, esp: { combatente: 8, lutador: 4 }, esc: { habilidades: { [SURTO]: 1 } }, dias: 20, addons: true }),
  v2({ nivel: 20, esp: { combatente: 20 }, eleg: { habilidades: [SURTO] }, dias: 60 }),
  v1({ nivel: 9, esp: { combatente: 9 }, habilidades: { [SURTO]: 1 }, dias: 2 }),
  v1({ nivel: 9, esp: { combatente: 9 }, dias: 100 }), // fora dos 90 dias
]);
const f = (mudar) => D.filtrar(filtro, { ...D.FILTROS_INICIAIS, ...mudar }, AGORA).length;
t(f({}), 4);
t([f({ dias: 7 }), f({ dias: 30 })], [2, 3], "período pela data do último envio");
t(f({ nivelMin: 9, nivelMax: 12 }), 2);
t(f({ especializacao: "combatente" }), 3);
t(f({ especializacao: "combatente", espMin: 8, espMax: 9 }), 2, "nível NA Especialização");
t(f({ addons: "com" }), 1);
t(f({ addons: "sem" }), 3);
t(f({ tem: [`habilidades:${SURTO}`] }), 1, "Tem: a família tem concessão, então só o resumo 2 informa");
t(f({ naoTem: [`habilidades:${SURTO}`] }), 2);
t(f({ tem: ["especializacoes:lutador"] }), 2, "Tem em família sem concessão vale para o resumo 1 também");
t(f({ naoTem: ["especializacoes:lutador"] }), 2);
t(f({ tem: [`habilidades:${SURTO}`], naoTem: ["especializacoes:lutador"] }), 0, "condições combinadas");

/* ---------- Estatística, curvas e fora da curva ---------- */
t(D.percentil([1, 2, 3, 4], 0.5), 2.5);
t(D.percentil([10], 0.9), 10);
t(D.mediana([5, 1, 3]), 3);
t(D.faixasDeNivel([1, 2, 3]).map((x) => x.rotulo), ["1", "2", "3"]);
t(D.faixasDeNivel([1, 100]).length <= 40, true, "nível alto vira blocos");
const curvaLinhas = D.prepararAmostra([
  ...Array.from({ length: 10 }, (_, i) => v2({ nivel: 5, esp: { lutador: 5 }, numeros: { pv: 50 + i } })),
  v2({ nivel: 5, esp: { lutador: 5 }, numeros: { pv: 900 }, marcas: { ajusteManual: ["pv"] } }),
  v2({ nivel: 5, esp: { lutador: 5 }, numeros: { pv: 54 }, marcas: { orcamentoEstourado: ["habilidades"] } }),
]);
const c = D.curva(curvaLinhas, "pv");
t([c.base, c.faixas[0].n, c.faixas[0].p50], [12, 12, 54.5]);
t(D.curva(curvaLinhas, "pv", { semEstouro: true }).base, 11);
const fora = D.foraDaCurva(curvaLinhas, "pv");
t(fora.map((x) => [x.valor, x.acima, x.ajusteManual]), [[900, true, true]], "só o ponto absurdo sai da curva");
t(D.valorNumero(curvaLinhas[0], "tr.fortitude"), 0);
t(D.curva(D.prepararAmostra([v1()]), "pv").base, 0, "resumo 1 não tem números");

/* ---------- O que aparece junto (lift) ---------- */
const TAL = Object.keys(CATEGORIAS.talentos)[0];
const juntos = D.prepararAmostra([
  ...Array.from({ length: 6 }, () => v2({ esc: { habilidades: { [SURTO]: 1 }, talentos: { [TAL]: 1 } } })),
  ...Array.from({ length: 6 }, () => v2({ esc: { habilidades: {} } })),
  ...Array.from({ length: 2 }, () => v2({ esc: { talentos: { [TAL]: 1 } } })),
]);
const jt = D.coocorrencia(juntos, "habilidades", SURTO).find((x) => x.chave === `talentos:${TAL}`);
t([jt.juntos, jt.base, jt.entreQuemTem, jt.noRecorte], [6, 6, 1, 8 / 14]);
t(Math.abs(jt.lift - 14 / 8) < 1e-9, true, "lift sobre o recorte");
const pares = D.paresFortes(juntos, { minimo: 5 });
t(pares.length, 1);
t([pares[0].juntos, pares[0].fichasA + pares[0].fichasB], [6, 14]);

/* ---------- Evolução ---------- */
const sem = D.evolucao(filtro, AGORA, 90, { cat: "habilidades", id: SURTO });
t(sem.length, 13);
t(sem.reduce((s, x) => s + x.fichas, 0), 4, "toda ficha dos 90 dias cai numa semana só");
t(sem.at(-1).fichas, 2);

/* ---------- Endereço e CSV ---------- */
const estado = {
  filtros: { ...D.FILTROS_INICIAIS, dias: 30, nivelMin: 3, especializacao: "combatente", espMin: 8, tem: [`habilidades:${SURTO}`],
    naoTem: ["especializacoes:lutador"] },
  area: "adesao", familia: "habilidades", opcao: `habilidades:${SURTO}`, numero: "pv",
};
const url = D.urlDosFiltros(estado);
const lido = D.filtrosDaUrl(url);
t(lido.filtros, estado.filtros, "os filtros voltam do endereço");
t([lido.area, lido.familia, lido.opcao, lido.numero], ["adesao", "habilidades", `habilidades:${SURTO}`, "pv"]);
t(D.filtrosDaUrl("?tem=habilidades:inventada&dias=45&esp=mago").filtros, D.FILTROS_INICIAIS, "endereço inválido cai no padrão");
t(D.urlDosFiltros({ filtros: D.FILTROS_INICIAIS }), "");
const csv = D.paraCsv(["A", "B"], [['tem "aspas"; e ponto e vírgula', 1.5], ["x", 2]]);
t(csv, '﻿A;B\r\n"tem ""aspas""; e ponto e vírgula";1,5000\r\nx;2\r\n');
const recorte = D.csvDoRecorte(filtro.slice(0, 1));
t(recorte.split("\r\n")[0].includes("Chave"), false, "o CSV do recorte não leva chave");
t(recorte.split("\r\n").length, 3);

/* ---------- Busca de opções ---------- */
t(D.buscarOpcoes("surto acao").some((o) => o.chave === `habilidades:${SURTO}`), true, "busca sem acento");
t(D.buscarOpcoes("").length, 0);

/* ---------- Amostra fictícia grande: coerência e custo ---------- */
const grande = gerarAmostra({ total: 3000, agora: AGORA });
let inicio = performance.now();
const prep = D.prepararAmostra(grande);
const recorteGrande = D.filtrar(prep, D.FILTROS_INICIAIS, AGORA);
const custoPreparar = performance.now() - inicio;
t(prep.length, 3000);
t(prep.some((l) => l.versao === 1) && prep.some((l) => l.versao === 2), true);
inicio = performance.now();
let acima = 0, menorQueEscolheram = 0;
for (const [familia] of D.FAMILIAS_ADESAO) {
  for (const x of D.adesao(recorteGrande, familia)) {
    if (x.taxa > 1) acima += 1;
    if (x.base < x.escolheram) menorQueEscolheram += 1;
  }
}
const custoAdesao = performance.now() - inicio;
t([acima, menorQueEscolheram], [0, 0], "nenhuma adesão passa de 100%");
inicio = performance.now();
D.detalhe(recorteGrande, "habilidades", SURTO);
D.paresFortes(recorteGrande);
const custoDetalhe = performance.now() - inicio;
// O critério do plano: menos de 1 s de contas com 3 mil fichas. Folga larga, porque o Node da suíte roda em paralelo.
t(custoPreparar < 1500 && custoAdesao < 1500 && custoDetalhe < 1500, true,
  `custo ${Math.round(custoPreparar)} ms, ${Math.round(custoAdesao)} ms, ${Math.round(custoDetalhe)} ms`);
const v = D.visaoGeral(recorteGrande, recorteGrande.length);
t(v.niveis.reduce((s, x) => s + x.fichas, 0), recorteGrande.length);
t(v.especializacoes.find((x) => x.id === "combatente").base, recorteGrande.length);

/* ---------- Carga paginada ---------- */
const paginas = (total, porPagina = 120) => {
  const pedidos = [];
  const buscar = async (rota, init) => {
    const q = new URL(rota, "https://site.test").searchParams;
    pedidos.push({ pagina: Number(q.get("pagina")), ate: q.get("ate"), dias: q.get("dias"), auth: init.headers.Authorization });
    const pagina = Number(q.get("pagina"));
    const linhas = grande.slice(pagina * porPagina, Math.min(total, (pagina + 1) * porPagina));
    return { ok: true, status: 200, json: async () => ({ total, linhas, ate: "2026-12-16T12:00:00.000Z", pagina, porPagina }) };
  };
  return { pedidos, buscar };
};
const p1 = paginas(250);
let progresso = [];
const carga = await carregarAmostra({ token: "tk", buscar: p1.buscar, aoProgredir: (feitas, total) => progresso.push([feitas, total]) });
t([carga.status, carga.linhas.length, carga.total, carga.ate], [200, 250, 250, "2026-12-16T12:00:00.000Z"]);
t(p1.pedidos.map((x) => x.pagina).sort(), [0, 1, 2], "três páginas para 250 fichas");
t(p1.pedidos.every((x) => x.dias === "90" && x.auth === "Bearer tk"), true);
t(p1.pedidos.filter((x) => x.pagina > 0).every((x) => x.ate === "2026-12-16T12:00:00.000Z"), true, "as páginas seguintes mandam o mesmo ate");
t(p1.pedidos.find((x) => x.pagina === 0).ate, null);
t(progresso.at(-1), [250, 250]);
const p0 = paginas(0);
t((await carregarAmostra({ token: "tk", buscar: p0.buscar })).linhas, []);
t(p0.pedidos.length, 1);
for (const status of [401, 403, 404, 503]) {
  const r = await carregarAmostra({ token: "tk", buscar: async () => ({ ok: false, status }) });
  t(r.status, status);
}
t((await carregarAmostra({ token: "tk", buscar: async () => { throw new TypeError("rede"); } })).status, 503);

/* ---------- Fronteira do módulo ---------- */
const fonte = readFileSync(new URL("../src/systems/afty/balanceamento/painel-dados.js", import.meta.url), "utf8");
t(/from "react"|import\.meta\.env|localStorage/.test(fonte), false, "as contas não tocam tela, ambiente nem armazenamento");
const telas = ["PainelBalanceamento.jsx", "painel-areas.jsx", "painel-graficos.jsx", "painel.css", "painel-dados.js", "painel-carga.js"]
  .map((n) => readFileSync(new URL(`../src/systems/afty/balanceamento/${n}`, import.meta.url), "utf8")).join("\n");
t(telas.includes("\u2014"), false, "sem travessão");
t(telas.includes("\u26a0"), false, "aviso usa o ícone, nunca o caractere");
t(/localStorage|sessionStorage/.test(telas), false, "o painel não grava nada no aparelho");

console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

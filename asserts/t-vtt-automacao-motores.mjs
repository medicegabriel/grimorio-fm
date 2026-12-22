/* T-57, E-30. A matriz de automação por motor e edição (plano VTT v1.2, seção 2.9).
   Livro 2.5.2, fonte 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a: p.192 (Raio Negro), p.293 (reação),
   p.307 (crítico).

   Cada LINHA da matriz (motor e edição, mais as duas direções do encontro misto) roda os CINCO EIXOS: crítico, RD, custos,
   reações e Desfazer. O livro-razão no fim reprova linha que pulou eixo.

   Linhas: 252 (ficha montada à mão e Criatura Base do compêndio), afty/player (/Jogador e /EraDeOuro), afty/afty (/Afty e
   /EraDeOuro), Eclesiastes (/Eclesiastes) e o misto 252 contra player (só a lista site).

   Fora da matriz, na mesma corrida: com os quinze itens Desligados nada acontece sozinho no ataque e a manutenção de turno
   segue (iniciaCombate, iniciaTurno, encerraTurno, viraRodada, duração no fim do turno de quem aplicou, abateAutomatico,
   aceitarSozinho e Voltar Turno sem mover token).

   Nas linhas do motor Afty roda também o caminho que o diálogo usa de Afty para Afty (a confirmação da Ficha).

   Os dados saem de um rng fixo: o d20 é o natural pedido, e cada dado de dano sai no meio para cima (d4 3, d6 4, d8 5,
   d10 6, d12 7). Por isso todo número esperado abaixo é conta de mão. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}export async function load(u,c,n){if(u.endsWith('.json'))return n(u,{...c,importAttributes:{type:'json'}});return n(u,c)}",
  import.meta.url,
);
const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => memoria.get(k) ?? null,
  setItem: (k, v) => memoria.set(k, String(v)),
  removeItem: (k) => memoria.delete(k),
};

const AFTY = "../src/systems/afty/";
const VTT = AFTY + "encontros/vtt/";
const { deriveAfty } = await import(AFTY + "afty-derive.js");
const { createBlankAfty } = await import(AFTY + "afty-schema.js");
const { createBlankFeitico } = await import(AFTY + "afty-feiticos.js");
const { aplicarAddons } = await import(AFTY + "afty-addons.js");
const { instalarPacote } = await import(AFTY + "afty-addons-biblioteca.js");
const M = await import(AFTY + "encontros/modelo.js");
const RED = await import(AFTY + "encontros/redutor.js");
const O = await import(AFTY + "encontros/operacoes.js");
const L = await import(AFTY + "encontros/listas.js");
const { motorDe, motor252, motorAfty } = await import(AFTY + "encontros/motores/index.js");
const A = await import(VTT + "automacao/ataque-no-mapa.js");
const AT = await import(VTT + "automacao/ataque.js");
const CAT = await import(VTT + "automacao/catalogo.js");
const REG = await import(VTT + "automacao/registro.js");
const RE = await import(VTT + "automacao/reacoes.js");
const { planejarMovimento } = await import(VTT + "movimento.js");
const { normalizarChaveVtt } = await import(VTT + "contrato-chave.js");
const { normalizarCena } = await import(VTT + "contrato-cena.js");
const { rolarPedido252 } = await import(AFTY + "ui/rolagem-252.js");
const { confirmaAtaqueConteudo } = await import(AFTY + "ficha/ficha-conteudo-combate.js");
const { COMPENDIUM } = await import("../src/fm-compendium.js");

let ok = 0;
const bad = [];
function t(nome, achou, esperado) {
  if (JSON.stringify(achou) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(achou) + " != " + JSON.stringify(esperado));
}
const clonar = (v) => JSON.parse(JSON.stringify(v));
const redutor = RED.redutorDoEncontro;

/* ---------------------------------------------------------------- os dados fixos */

const d20 = (natural) => () => (natural - 1) / 20 + 1e-9;
const meio = () => 0.5;

/* ---------------------------------------------------------------- a mesa (a chave do VTT) */

const chaveVazia = () => normalizarChaveVtt({ versao: 1, encontroId: "enc", tokens: {} });
const mesaCom = (modo) => {
  const itens = Object.fromEntries(CAT.ITENS_DE_AUTOMACAO.filter((i) => i.mesaEm !== "visao").map((i) => [i.chave, modo]));
  const r = RED.aplicarAcaoDoVtt(chaveVazia(), { tipo: "CONFIGURAR_VTT", automacao: { itens }, visao: { revelarAoSerVisto: modo } });
  t("CONFIGURAR_VTT grava os quinze itens em " + modo,
    [r.ok, CAT.ITENS_DE_AUTOMACAO.map((i) => CAT.modoDaMesa(r.chave, i.chave)).filter((m) => m.modo === modo && m.camada === "mesa").length], [true, 15]);
  return r.chave;
};
const TUDO_AUTOMATICO = mesaCom("automatico");
const TUDO_DESLIGADO = mesaCom("desligado");

/* ---------------------------------------------------------------- as fichas */

const MESTRE = { conta: null, papel: "mestre", combatente: null };

/* Alvo 2.5.2: RD Geral 5, Irredutível 2, Guarda 10 que não absorve primeiro, PV 100, PE 20. */
const acao252 = (id, extra) => ({ id, type: "comum", toHit: null, cd: null, trType: null, ...extra });
const GARRA = acao252("a_garra", { name: "Garra", cost: 3, attackType: "acerto", rangeType: "cac", toHit: 7, damage: { roll: "2d6+3", type: "cortante" } });
const SOPRO = acao252("a_sopro", { name: "Sopro", cost: 2, attackType: "tr_area", cd: 15, trType: "reflexos", damage: { roll: "4d6", type: "queimante" } });
const snap252 = (id, extra = {}) => ({
  id, name: id, core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 100, peMax: 20, guardaInabavalMax: 10, rdGeral: 5, rdIrredutivel: 2, defesa: 15, iniciativa: 3, acerto: 7, cdBase: 15, espaco: 1.5, deslocamento: 9 },
  saves: { fortitude: 4, reflexos: 6 }, critMargins: { ataque: 19, reflexos: 20 }, features: [],
  actions: { list: [GARRA, SOPRO] },
  aptidoesEspeciais: [{ key: "raio_negro" }],
  combatSettings: { guardaAbsorbsFirst: false, rdReducao: true },
  ...extra,
});

const TAKUMA = COMPENDIUM.find((c) => c.id === "builtin_takuma_ino");

/* Fichas do Afty e do Player: Lutador ND 15 com a Aptidão Raio Negro, o Feitiço Chama e RD 4 de Impacto. */
const fichaAfty = (id, marca, extra = {}) => {
  const f = createBlankAfty();
  f.id = id;
  f.name = id;
  f.rulesVersion = marca;
  f.core = { ...f.core, nd: 15, origem: { id: "inato" } };
  f.especializacoes = [{ id: "lutador", nivel: 15 }];
  f.aptidoesAmaldicoadas = ["raio_negro"];
  f.aptidoes = { ...f.aptidoes, au: 3, cl: 4 };
  f.attributes = { ...f.attributes, forca: 18 };
  f.defesasDano = { im: { rd: 4 } };
  f.feiticos = [{ ...createBlankFeitico(), id: "f1", nome: "Chama", nivel: 1, resolucao: "ataque" }];
  return { ...f, ...extra };
};
/* No Eclesiastes o Feitiço é o de pontos (`feiticosEcl`), e o antigo não entra na lista. */
const ECL = { edicaoDeRegras: "eclesiastes", feiticosEcl: [{ id: "e1", nome: "Chama", nd: 2, dano: { dados: 3, tipo: "queimante" } }] };

/* ---------------------------------------------------------------- o mundo */

/* Uma peça: `{ id, tipo: "252" | "criatura" | "personagem", ficha, chave, lado, ini }`. */
function montar(grupo, pecas, { rolagens = null, comecar = true } = {}) {
  let w = RED.mundoDe(M.criarEncontro({ grupo, id: "enc", agora: () => 1 }), {}, {});
  for (const p of pecas) {
    if (p.ficha.addons) aplicarAddons(p.ficha.addons);
    let combatente;
    let sessao = null;
    if (p.tipo === "personagem") {
      const derived = deriveAfty(p.ficha);
      combatente = M.criarPersonagem(p.ficha, { chave: p.chave, derived, id: p.id, lado: p.lado });
      sessao = motorAfty.estadoInicial(p.ficha, derived);
      w = { ...w, fichas: { ...w.fichas, [p.ficha.id]: p.ficha } };
    } else if (p.tipo === "252") {
      combatente = M.criarCriatura(p.ficha, { chave: p.chave, motor: "252", id: p.id, lado: p.lado });
    } else {
      combatente = M.criarCriatura(p.ficha, { chave: p.chave, id: p.id, lado: p.lado, derived: deriveAfty(p.ficha) });
    }
    w = redutor(w, { tipo: "ADICIONAR", combatente, sessao, iniciativa: p.ini ?? null });
  }
  return comecar ? redutor(w, { tipo: "COMECAR", derivados: der(w), rolagens: rolagens ?? {} }) : w;
}

const der = (w) => M.derivarEncontro(w).mapa;
const comb = (w, id) => M.combatenteDe(w.encontro, id);
const estado = (w, id) => M.estadoDoCombatente(comb(w, id), w.sessoes);
const resumo = (w, id) => M.resumoDoCombatente(comb(w, id), { sessoes: w.sessoes, derivados: der(w) });
let serie = 0;
const ctx = (w) => ({ derivados: der(w), gerarId: (p) => `${p}${++serie}`, agora: () => 100 });
const lado = (w, id, derivados = der(w)) => ({ id, motor: comb(w, id).motor, derivado: derivados[id], estado: estado(w, id) });
/* O estado sem o Registro e sem o histórico, que só crescem, e sem o que o motor declara solto no Desfazer (`lastDamage` na 2.5.2). */
const semRegistro = (w, id) => {
  const motor = motorDe(comb(w, id));
  const e = { ...estado(w, id) };
  for (const k of [motor.campoDoRegistro, "historico", ...(motor.soltosNoDesfazer ?? [])]) delete e[k];
  return e;
};

const diferencas = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])]
  .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => [k, a[k] ?? null, b[k] ?? null]);

/* Os usos como a tela os monta. */
const usosDe = (w, id) => A.usosDoCombatente({ combatente: comb(w, id), derivado: der(w)[id], estado: estado(w, id) });
const usoQue = (w, id, achar, nome) => {
  const u = usosDe(w, id).find(achar);
  if (!u) throw Error("Sem o uso " + nome + " em " + id + ": " + usosDe(w, id).map((x) => x.id).join(", "));
  return u.uso;
};
const daAcao = (w, id, acaoId) => usoQue(w, id, (u) => u.id === "acao:" + acaoId, acaoId);
const daLinha = (w, id) => usoQue(w, id, (u) => u.id === "linha:basico", "linha:basico");
const doFeitico = (w, id) => usoQue(w, id, (u) => u.id.startsWith("feitico:"), "feitiço");

/* O ataque como o diálogo do mapa: rola, monta o contexto e pede os passos ao registro. */
function atacar(w, { de, em, uso, chaveVtt = TUDO_AUTOMATICO, natural = 15, modoDano = null, naturalTr = 1, posicao = {} }) {
  const derivados = der(w);
  const atacante = lado(w, de, derivados);
  const alvo = lado(w, em, derivados);
  const rolagens = {
    ataque: uso.ataque ? AT.rolarAtaqueDoUso(uso, {}, d20(natural)) : null,
    tr: uso.tr ? A.rolarTRDoAlvo(alvo, uso.tr.tipo, {}, d20(naturalTr)) : null,
  };
  const critico = !!uso.ataque && natural >= (uso.ataque.margem ?? 20);
  rolagens.dano = uso.dano ? AT.rolarDanoDoUso(uso, { modoDano: modoDano ?? (critico ? "critico" : "normal") }, meio) : null;
  const passos = A.passosDoAtaque({ chaveVtt, contexto: { atacante, alvo, uso, posicao: A.posicaoParaAtaque(posicao) }, rolagens });
  return { passos, rolagens };
}
const passoDe = (r, chave) => r.passos.find((p) => p.chave === chave);

/* Aplica, como a tela, só os passos com ação "aplicar". */
function aplicarPassos(w, r) {
  let mundo = w;
  const operacoes = [];
  const erros = [];
  for (const p of r.passos) {
    if (p.acao !== "aplicar" || !p.passo.resultado.operacoes.length) continue;
    const x = O.operarPassoDeAutomacao(mundo, p.passo, { autor: MESTRE }, ctx(mundo));
    mundo = x.mundo;
    operacoes.push(...x.operacoes);
    erros.push(...x.resultados.filter((y) => !y.ok).map((y) => y.erro));
  }
  return { mundo, operacoes, erros };
}

/* Desfaz tudo, da última para a primeira, e confere que a segunda vez é recusada. */
function desfazerTudo(w, operacoes, nome) {
  let mundo = w;
  const recusas = [];
  t(nome + " · há o que desfazer", operacoes.length > 0, true);
  for (const op of [...operacoes].reverse()) {
    const r = O.desfazer(mundo, { alvo: op.alvo, operacaoId: op.id }, MESTRE, ctx(mundo));
    t(nome + " · Desfazer de " + op.tipo, [r.ok, r.erro ?? null], [true, null]);
    mundo = r.mundo;
    const de_novo = O.desfazer(mundo, { alvo: op.alvo, operacaoId: op.id }, MESTRE, ctx(mundo));
    recusas.push(de_novo.ok);
  }
  t(nome + " · o segundo Desfazer é recusado", recusas.some(Boolean), false);
  return mundo;
}

/* ---------------------------------------------------------------- o livro-razão */

const EIXOS = ["crítico", "RD", "custos", "reações", "Desfazer"];
const razao = new Map();
const rodou = (linha, eixo) => {
  if (!razao.has(linha)) razao.set(linha, new Set());
  razao.get(linha).add(eixo);
};

/* ---------------------------------------------------------------- reações, pelo movimento do mapa */

const CENA = normalizarCena({
  id: "cena", versao: 1, nome: "Cena", largura: 4000, altura: 4000,
  grade: { tipo: "quadrada", celulaPx: 100, metrosPorCelula: 1.5 }, pisos: [{ id: "piso" }],
});
const token = (x) => ({ cenaId: "cena", piso: "piso", x, y: 50, elevacao: 0, versao: 1 });

/* O alvo sai do alcance de quem atacou: pedido, aceite, reação gasta na ficha, e o Desfazer devolve. */
function eixoReacoes(linha, w, { reator, movente }) {
  const derivados = der(w);
  const espacos = Object.fromEntries([reator, movente].map((id) => {
    const c = comb(w, id);
    return [id, motorDe(c).espacoDe({ ficha: c.snapshot ?? null, estado: estado(w, id), derivado: derivados[id] })];
  }));
  const chave = normalizarChaveVtt({ versao: 1, encontroId: "enc", tokens: { [movente]: token(50), [reator]: token(150) } });
  const mover = (opId) => planejarMovimento(
    { chave, encontro: w.encontro, cena: CENA, espacos, autor: MESTRE, controla: [movente], controladores: {}, mestres: ["mestre"] },
    { id: movente, opId, em: 1, destino: { x: 350, y: 50 } },
  );
  const oferta = (mundo, opId) => RE.passoDasReacoes({
    chaveVtt: TUDO_AUTOMATICO, plano: mover(opId),
    contexto: {
      grade: CENA.grade, mestres: ["mestre"],
      semReacao: A.semReacaoDoEncontro({ encontro: mundo.encontro, sessoes: mundo.sessoes, derivados: der(mundo) }),
    },
  });
  const p = oferta(w, "op_" + reator);
  t(linha + " · sair do alcance pede a reação de quem atacou", p.pedidos.map((x) => [x.atacanteId, x.alvoId, x.estado]), [[reator, movente, "pendente"]]);
  t(linha + " · o pedido não ataca", p.passo.resultado.operacoes, []);
  if (!p.pedidos.length) throw Error(linha + ": sem pedido de reação, o resto do eixo não roda");
  const resposta = RE.responderPedidoDeReacao(p.pedidos[0], { aceitar: true, autor: MESTRE });
  t(linha + " · o aceite manda gastar a reação", [resposta.ok, resposta.consumir], [true, true]);
  const gastar = A.passoDeConsumirReacao(derivados[reator], {
    motor: comb(w, reator).motor, rodada: w.encontro.rodada, alvoId: movente, voceId: reator, opId: p.pedidos[0].opId,
  });
  const gasto = O.operar(w, { tipo: "sessao", alvo: reator, autor: MESTRE, passo: gastar, entrada: {} }, ctx(w));
  t(linha + " · a reação sai da ficha por uma operação", [gasto.ok, gasto.erro ?? null], [true, null]);
  t(linha + " · quem gastou fica sem reação na rodada",
    A.semReacaoDoEncontro({ encontro: gasto.mundo.encontro, sessoes: gasto.mundo.sessoes, derivados: der(gasto.mundo) })[reator], true);
  t(linha + " · sem reação não há novo pedido", oferta(gasto.mundo, "op2_" + reator).pedidos, []);
  const volta = desfazerTudo(gasto.mundo, [gasto.operacao], linha + " · reação");
  t(linha + " · o Desfazer devolve a reação",
    !!A.semReacaoDoEncontro({ encontro: volta.encontro, sessoes: volta.sessoes, derivados: der(volta) })[reator], false);
  rodou(linha, "reações");
}

/* Ataque, dano sem crítico e TR da 2.5.2 contra o `rolarPedido252`, o rolador da ficha, com o mesmo sorteio. */
const miolo = (r) => ({ total: r.total, natural: r.natural ?? null, d20: r.d20 ?? null, dados: r.dados ?? null, formula: r.formula ?? null });
function rolaComoA252(linha, w, { golpe, emArea, natural }) {
  const alvo = lado(w, "alv");
  t(linha + " · o ataque é o do rolagem-252.js", miolo(AT.rolarAtaqueDoUso(golpe, {}, d20(natural))),
    miolo(rolarPedido252({ tipo: "teste", rotulo: golpe.rotulo + " · Acerto", bonus: golpe.ataque.bonus, margem: golpe.ataque.margem }, { modo: "normal" }, d20(natural))));
  t(linha + " · o dano é o do rolagem-252.js", miolo(AT.rolarDanoDoUso(golpe, {}, meio)),
    miolo(rolarPedido252({ tipo: "dano", rotulo: golpe.rotulo + " · Dano", notacao: golpe.dano.notacao }, {}, meio)));
  const teste = motor252.testeDeResistencia(alvo.derivado, emArea.tr.tipo);
  t(linha + " · o TR é o do rolagem-252.js, com o bônus do painel do alvo", miolo(A.rolarTRDoAlvo(alvo, emArea.tr.tipo, {}, d20(natural))),
    miolo(rolarPedido252({ tipo: "teste", rotulo: teste.rotulo, bonus: teste.bonus, margem: teste.margem }, { modo: "normal" }, d20(natural))));
}

/* ============================================================ */
/* AS FRONTEIRAS DAS LISTAS                                      */
/* ============================================================ */

const CHAVES = ["fm_creatures_v1", "fm_creatures_player_v1", "fm_creatures_afty_v1", "fm_creatures_eradeouro_v1", "fm_creatures_eclesiastes_v1"];
const entra = (ficha) => CHAVES.map((k) => {
  const c = L.classificarNaChave(ficha, k);
  return c ? c.motor + "/" + c.marca : null;
});
/* A ficha sem marca é do sistema da chave onde está: 2.5.2 no /Criatura, e o Eclesiastes nunca a aceita. */
t("lista: a ficha sem marca segue a chave", entra(snap252("x")), ["252/2.5.2", "afty/player", "afty/afty", "afty/afty", null]);
t("lista: a Criatura Base não tem marca", entra(TAKUMA), ["252/2.5.2", "afty/player", "afty/afty", "afty/afty", null]);
t("lista: a de Player entra ligada em /Jogador, /Afty e /EraDeOuro", entra(fichaAfty("x", "player")), [null, "afty/player", "afty/player", "afty/player", null]);
t("lista: a do Afty entra nas mesmas, como criatura", entra(fichaAfty("x", "afty")), [null, "afty/afty", "afty/afty", "afty/afty", null]);
t("lista: a do Eclesiastes só entra no /Eclesiastes", entra(fichaAfty("x", "player", ECL)), [null, null, null, null, "afty/player"]);
t("lista: o encontro misto só existe no site", Object.entries(L.CHAVES_INVENTARIO)
  .filter(([, ks]) => ks.includes("fm_creatures_v1") && ks.length > 1).map(([g]) => g), ["site"]);

/* ============================================================ */
/* LINHA 252, /Criatura                                          */
/* ============================================================ */

const par252 = () => montar("site", [
  { id: "atk", tipo: "252", ficha: snap252("ogro252"), chave: "fm_creatures_v1", lado: "inimigo", ini: 20 },
  { id: "alv", tipo: "252", ficha: snap252("gob252"), chave: "fm_creatures_v1", lado: "jogador", ini: 10 },
]);

{
  const L252 = "252 · /Criatura";
  const w = par252();
  const garra = daAcao(w, "atk", "a_garra");

  /* A 2.5.2 rola pelo rolador da ficha dela. */
  rolaComoA252(L252, w, { golpe: garra, emArea: daAcao(w, "atk", "a_sopro"), natural: 12 });
  t(L252 + " · a margem de crítico vem da ficha", garra.ataque.margem, 19);
  const tr = A.rolarTRDoAlvo(lado(w, "alv"), "reflexos", {}, d20(9));
  t(L252 + " · o TR é o do painel do alvo", [tr.total, tr.natural], [15, 9]);

  /* Crítico: 2d6+3 vira 4d6+3. Raio Negro: os dados críticos mais a metade. */
  const normal = atacar(w, { de: "atk", em: "alv", uso: garra, natural: 12 });
  const critico = atacar(w, { de: "atk", em: "alv", uso: garra, natural: 19 });
  const raio = atacar(w, { de: "atk", em: "alv", uso: garra, natural: 20, modoDano: "raio_negro" });
  t(L252 + " · dano sem crítico", [normal.rolagens.dano.total, passoDe(normal, "critico").passo.resultado.critico], [11, false]);
  t(L252 + " · crítico dobra os dados e soma o fixo uma vez",
    [critico.rolagens.dano.total, passoDe(critico, "critico").passo.resultado.critico, passoDe(critico, "critico").passo.resultado.dados.length], [19, true, 4]);
  t(L252 + " · Raio Negro com a Aptidão", [raio.rolagens.dano.total, passoDe(raio, "critico").passo.resultado.raioNegro], [27, true]);
  rodou(L252, "crítico");

  /* RD: 11 contra RD Geral 5 tira 6 de Vida. No Raio Negro só a Irredutível 2 fica. */
  const custoAntes = estado(w, "atk");
  t(L252 + " · a RD do alvo aparece no passo", passoDe(normal, "danoECura").passo.resultado.rdAplicada, 5);
  t(L252 + " · o passo guarda o dano antes da RD, o verbo abate uma vez",
    passoDe(normal, "danoECura").passo.resultado.operacoes.map((o) => [o.tipo, o.entrada.valor]), [["dano", 11]]);

  /* Custos: o PE sai pelo gastarPe do adaptador, espionado. */
  const original = motor252.gastarPe;
  const chamadas = [];
  motor252.gastarPe = (cs, d, v) => { chamadas.push(v); return original(cs, d, v); };
  const feito = aplicarPassos(w, normal);
  motor252.gastarPe = original;
  t(L252 + " · aplicar não erra", feito.erros, []);
  t(L252 + " · PV do alvo depois da RD", [resumo(w, "alv").pv, resumo(feito.mundo, "alv").pv], [100, 94]);
  t(L252 + " · o PE passa pelo adaptador", [chamadas, estado(feito.mundo, "atk").peCurrent], [[3], 17]);
  t(L252 + " · é o mesmo número do adaptador", motor252.gastarPe(custoAntes, der(w).atk, 3).peCurrent, 17);
  rodou(L252, "RD");
  const recuperado = O.operar(feito.mundo, { tipo: "recuperarPe", alvo: "atk", autor: MESTRE, entrada: { valor: 3 } }, ctx(feito.mundo));
  t(L252 + " · Recuperar PE pelo adaptador", [recuperado.ok, estado(recuperado.mundo, "atk").peCurrent], [true, 20]);
  rodou(L252, "custos");

  const volta = desfazerTudo(feito.mundo, feito.operacoes, L252);
  t(L252 + " · o Desfazer devolve Vida e PE", [resumo(volta, "alv").pv, estado(volta, "atk").peCurrent], [100, 20]);
  t(L252 + " · o Desfazer devolve o estado inteiro", ["alv", "atk"].map((id) => diferencas(semRegistro(volta, id), semRegistro(w, id))), [[], []]);

  const feitoRaio = aplicarPassos(w, raio);
  t(L252 + " · Raio Negro atravessa a RD Geral e não a Irredutível", resumo(feitoRaio.mundo, "alv").pv, 75);
  desfazerTudo(feitoRaio.mundo, feitoRaio.operacoes, L252 + " · Raio Negro");
  rodou(L252, "Desfazer");

  /* TR em área: falha leva tudo, sucesso leva a metade, e a RD vem depois. 4d6 no meio dá 16. */
  const sopro = daAcao(w, "atk", "a_sopro");
  const falha = atacar(w, { de: "atk", em: "alv", uso: sopro, naturalTr: 8 });
  const sucesso = atacar(w, { de: "atk", em: "alv", uso: sopro, naturalTr: 9 });
  t(L252 + " · TR contra a CD 15 (bônus 6)", [passoDe(falha, "trDoAlvo").avisos, passoDe(sucesso, "trDoAlvo").avisos], [["Falha no TR"], ["Sucesso no TR"]]);
  t(L252 + " · falha no TR e RD", resumo(aplicarPassos(w, falha).mundo, "alv").pv, 89);
  t(L252 + " · sucesso no TR é metade, depois a RD", resumo(aplicarPassos(w, sucesso).mundo, "alv").pv, 97);

  eixoReacoes(L252, w, { reator: "atk", movente: "alv" });

  /* Manual só na lacuna real: ficha sem o teste pedido e Ação sem custo de PE. */
  const semTipoDeTr = atacar(w, { de: "atk", em: "alv", uso: { ...sopro, tr: { ...sopro.tr, tipo: null } } });
  t(L252 + " · Ação sem o tipo do TR cai para Manual, sem operação",
    ["trDoAlvo", "danoECura"].map((k) => [passoDe(semTipoDeTr, k).acao, passoDe(semTipoDeTr, k).aviso, passoDe(semTipoDeTr, k).passo.resultado.operacoes]),
    [["nada", "Falta a Rolagem do TR", []], ["nada", "Falta a Rolagem do TR", []]]);
  const semCusto = REG.prepararPasso({
    chave: "custosDePe", chaveVtt: TUDO_AUTOMATICO, combatenteId: "atk", entrada: { usoId: garra.id, alvos: ["alv"], rolagem: null },
    motorDoAtacante: "252", motorDoAlvo: "252", contexto: { atacante: lado(w, "atk"), alvo: lado(w, "alv"), uso: { ...garra, custoPe: null } },
  });
  t(L252 + " · Ação sem custo cai para Manual, sem operação",
    [semCusto.acao, semCusto.manualPorque != null, semCusto.aviso, semCusto.passo.resultado.operacoes], ["nada", true, "Sem Custo no Uso", []]);
}

/* A Criatura Base do compêndio, pela mesma porta: Ryu cobra 3 PE e pede Reflexos CD 17. */
{
  const LB = "252 · Criatura Base";
  const w = montar("site", [
    { id: "atk", tipo: "252", ficha: TAKUMA, chave: "fm_creatures_v1", lado: "inimigo", ini: 20 },
    { id: "alv", tipo: "252", ficha: { ...TAKUMA, id: "takuma_alvo" }, chave: "fm_creatures_v1", lado: "jogador", ini: 10 },
  ]);
  const combate = daAcao(w, "atk", "act-mrct94qi");
  const ryu = daAcao(w, "atk", "act-mrcuizke");
  t(LB + " · a ficha real dá acerto, margem, CD e custo", [combate.ataque.bonus, combate.ataque.margem, ryu.tr.cd, ryu.tr.tipo, ryu.custoPe], [18, 20, 17, "reflexos", 3]);
  rolaComoA252(LB, w, { golpe: combate, emArea: ryu, natural: 12 });

  /* 6d4+19 dá 37, crítico 12d4+19 dá 55. RD Geral 11: 26 passam, e a Guarda da ficha come o que for dela. */
  const normal = atacar(w, { de: "atk", em: "alv", uso: combate, natural: 12 });
  const critico = atacar(w, { de: "atk", em: "alv", uso: combate, natural: 20 });
  t(LB + " · crítico", [normal.rolagens.dano.total, critico.rolagens.dano.total, passoDe(critico, "critico").passo.resultado.critico], [37, 55, true]);
  rodou(LB, "crítico");
  t(LB + " · a RD da ficha real", passoDe(normal, "danoECura").passo.resultado.rdAplicada, 11);
  const feito = aplicarPassos(w, normal);
  const antes = resumo(w, "alv");
  const depois = resumo(feito.mundo, "alv");
  const guarda = (x) => estado(x, "alv").guardaInabavalCurrent ?? 0;
  t(LB + " · Vida mais Guarda caem o dano menos a RD", (antes.pv - depois.pv) + (guarda(w) - guarda(feito.mundo)), 26);
  rodou(LB, "RD");

  const golpe = atacar(w, { de: "atk", em: "alv", uso: ryu, naturalTr: 1 });
  const pago = aplicarPassos(w, golpe);
  t(LB + " · Ryu gasta 3 PE pelo adaptador", [estado(w, "atk").peCurrent, estado(pago.mundo, "atk").peCurrent, pago.erros], [16, 13, []]);
  rodou(LB, "custos");

  const volta = desfazerTudo(pago.mundo, pago.operacoes, LB);
  t(LB + " · o Desfazer devolve Vida e PE", ["alv", "atk"].map((id) => diferencas(semRegistro(volta, id), semRegistro(w, id))), [[], []]);
  rodou(LB, "Desfazer");
  eixoReacoes(LB, w, { reator: "atk", movente: "alv" });
}

/* ============================================================ */
/* LINHAS DO MOTOR AFTY: player, afty e Eclesiastes              */
/* ============================================================ */

/* A segunda ficha real com multiplicador diferente de 2: o Servo da Guerra com `criticoMultBonus` 1 (só no Afty). */
const servos = JSON.parse(readFileSync(new URL("../addons/servos-da-guerra.json", import.meta.url), "utf8"));
const instalado = instalarPacote(servos);
const fichaServo = (() => {
  const f = fichaAfty("servo", "afty", { addons: instalado.biblioteca.filter((p) => p.id === servos.id), servosGuerra: { classe: "Saber" } });
  f.core = { ...f.core, tecnicaEfeitos: [{ canal: "criticoMultBonus", expr: "1" }] };
  return f;
})();

/* Na Guilda o Nível vem do XP da Carteira: 280 de XP é o Nível 15. */
const GUILDA = { mesa: "eradeouro", carteira: { entradas: [{ id: "c1", nome: "Missões", xp: 280, dinheiro: 0, interludios: 0, tipo: "" }], gastos: [] } };

/* Os dados e o fixo vêm da linha derivada de cada ficha, e a conta do crítico é feita aqui, à mão. */
const LINHAS_AFTY = [
  { nome: "afty/player · /Jogador", grupo: "site", chave: "fm_creatures_player_v1", tipo: "personagem", marca: "player", extra: {} },
  { nome: "afty/player · /EraDeOuro", grupo: "eradeouro", chave: "fm_creatures_eradeouro_v1", tipo: "personagem", marca: "player", extra: GUILDA },
  { nome: "afty/afty · /Afty", grupo: "afty", chave: "fm_creatures_afty_v1", tipo: "criatura", marca: "afty", extra: {} },
  { nome: "afty/afty · /EraDeOuro", grupo: "eradeouro", chave: "fm_creatures_eradeouro_v1", tipo: "criatura", marca: "afty", extra: GUILDA },
  { nome: "eclesiastes · /Eclesiastes", grupo: "eclesiastes", chave: "fm_creatures_eclesiastes_v1", tipo: "personagem", marca: "player", extra: ECL },
];

for (const linha of LINHAS_AFTY) {
  const N = linha.nome;
  const peca = (id, ladoDaPeca, ini) => ({
    id, tipo: linha.tipo, ficha: fichaAfty("f_" + id, linha.marca, linha.extra), chave: linha.chave, lado: ladoDaPeca, ini,
  });
  const w = montar(linha.grupo, [peca("atk", "inimigo", 20), peca("alv", "jogador", 10)]);
  const derivados = der(w);
  t(N + " · a ficha é da linha", [comb(w, "atk").tipo, !!derivados.atk.eclesiastes], [linha.tipo, linha.extra === ECL]);
  t(N + " · a ficha entra pela chave da rota", L.classificarNaChave(peca("atk").ficha, linha.chave), { motor: "afty", tipo: linha.tipo, marca: linha.marca });

  const basico = daLinha(w, "atk");
  const grupo = basico.dano.grupos[0];
  const { dados, fixo } = grupo;
  const face = Math.floor(grupo.faces / 2) + 1;
  const rd = derivados.alv.defesasDano.porTipo.im.rd;
  t(N + " · a linha tem um grupo só, de Impacto, sem tipo misto", [basico.dano.grupos.length, dados > 0, basico.dano.tipo, basico.tiposMistos], [1, true, "im", false]);
  t(N + " · a RD de Impacto é a Geral mais a do tipo", rd, derivados.alv.rdGeral + 4);

  /* Crítico 2, outro multiplicador e Raio Negro. */
  const normal = atacar(w, { de: "atk", em: "alv", uso: basico, natural: 19 });
  const critico = atacar(w, { de: "atk", em: "alv", uso: basico, natural: 20 });
  const triplo = atacar(w, {
    de: "atk", em: "alv", natural: 20,
    uso: { ...basico, dano: { ...basico.dano, grupos: [{ ...grupo, multiplicadorCritico: 3 }] } },
  });
  const raio = atacar(w, { de: "atk", em: "alv", uso: basico, natural: 20, modoDano: "raio_negro" });
  t(N + " · dano sem crítico", [normal.rolagens.dano.total, passoDe(normal, "critico").passo.resultado.critico], [dados * face + fixo, false]);
  t(N + " · crítico de multiplicador 2", [critico.rolagens.dano.total, passoDe(critico, "critico").passo.resultado.critico], [2 * dados * face + fixo, true]);
  t(N + " · crítico de outro multiplicador", [triplo.rolagens.dano.total, passoDe(triplo, "critico").passo.resultado.critico], [3 * dados * face + fixo, true]);
  t(N + " · Raio Negro", [raio.rolagens.dano.total, passoDe(raio, "critico").passo.resultado.raioNegro], [3 * dados * face + fixo, true]);
  rodou(N, "crítico");

  /* RD pela aba Defesas, uma vez só. O crítico passa da RD nas três edições, ou a linha não mede nada. */
  const bruto = critico.rolagens.dano.total;
  t(N + " · o crítico passa da RD do alvo", bruto > rd, true);
  const feito = aplicarPassos(w, critico);
  t(N + " · aplicar não erra", feito.erros, []);
  t(N + " · a RD do tipo, uma vez", [passoDe(critico, "danoECura").passo.resultado.rdAplicada, resumo(w, "alv").pv - resumo(feito.mundo, "alv").pv], [rd, bruto - rd]);
  const feitoRaio = aplicarPassos(w, raio);
  t(N + " · Raio Negro ignora a RD", resumo(w, "alv").pv - resumo(feitoRaio.mundo, "alv").pv, raio.rolagens.dano.total);
  desfazerTudo(feitoRaio.mundo, feitoRaio.operacoes, N + " · Raio Negro");
  rodou(N, "RD");

  /* Custos: o Feitiço cobra PE pelo adaptador, e o Recuperar devolve. */
  const chama = doFeitico(w, "atk");
  t(N + " · o Feitiço tem custo em PE", chama.custoPe > 0, true);
  const lancado = atacar(w, { de: "atk", em: "alv", uso: chama, natural: 15 });
  const original = motorAfty.gastarPe;
  const chamadas = [];
  motorAfty.gastarPe = (s, d, v) => { chamadas.push(v); return original(s, d, v); };
  const pago = aplicarPassos(w, lancado);
  motorAfty.gastarPe = original;
  const peAntes = resumo(w, "atk").pe;
  t(N + " · o PE sai pelo adaptador", [chamadas, peAntes - resumo(pago.mundo, "atk").pe, pago.erros], [[chama.custoPe], chama.custoPe, []]);
  const rec = O.operar(pago.mundo, { tipo: "recuperarPe", alvo: "atk", autor: MESTRE, entrada: { valor: chama.custoPe } }, ctx(pago.mundo));
  t(N + " · Recuperar PE", resumo(rec.mundo, "atk").pe, peAntes);
  rodou(N, "custos");

  const volta = desfazerTudo(feito.mundo, feito.operacoes, N);
  t(N + " · o Desfazer devolve o estado inteiro", diferencas(semRegistro(volta, "alv"), semRegistro(w, "alv")), []);
  const voltaPe = desfazerTudo(pago.mundo, pago.operacoes, N + " · custo");
  t(N + " · o Desfazer devolve o PE", resumo(voltaPe, "atk").pe, peAntes);
  rodou(N, "Desfazer");

  eixoReacoes(N, w, { reator: "atk", movente: "alv" });

  /* O CAMINHO DA FICHA, que o diálogo usa de Afty para Afty: registrar o ataque, rolar o dano e confirmar nas duas
     sessões pelo `operarComAlvo`. O natural 20 é crítico e Raio Negro, e o 19 é acerto comum, que paga a RD. */
  for (const [natural, esperado] of [[20, raio.rolagens.dano.total], [19, Math.max(0, normal.rolagens.dano.total - rd)]]) {
    const caso = N + " · caminho da Ficha, natural " + natural;
    const golpe = A.ataqueDaFicha({ atacante: lado(w, "atk"), alvoId: "alv", uso: basico, modo: "normal", turno: { rodada: w.encontro.rodada } }, d20(natural));
    const registrado = O.operar(w, { tipo: "sessao", alvo: "atk", autor: MESTRE, passo: golpe.registrar, entrada: {} }, ctx(w));
    const m1 = registrado.mundo;
    const rolado = O.operar(m1, {
      tipo: "sessao", alvo: "atk", autor: MESTRE, passo: (s) => A.danoDaFicha(s, der(m1).atk, basico, golpe.ataque, meio), entrada: {},
    }, ctx(m1));
    const m2 = rolado.mundo;
    const danoId = estado(m2, "atk").log.find((l) => l.tipo === "dano")?.id ?? null;
    const confirmado = O.operarComAlvo(m2, {
      origem: "atk", alvo: "alv", autor: MESTRE,
      fn: (s, d, sa, da, mesa) => confirmaAtaqueConteudo(s, d, sa, da, {
        ...A.posicaoParaAtaque({}), ataqueId: golpe.ataque.id, danoId, alvoId: "alv", camuflagemD10: null, inimigo: true, mesa,
      }, { opId: "vtt_" + natural + "_" + (++serie) }),
    }, ctx(m2));
    t(caso + " · registra, rola e confirma", [registrado.ok, rolado.ok, confirmado.ok, confirmado.resultado?.erro ?? null], [true, true, true, null]);
    t(caso + " · a Vida do alvo", resumo(w, "alv").pv - resumo(confirmado.mundo, "alv").pv, esperado);
    const desfeito = O.desfazer(confirmado.mundo, { alvo: "alv", operacaoId: confirmado.operacoes?.find((o) => o.alvo === "alv")?.id }, MESTRE, ctx(confirmado.mundo));
    t(caso + " · o Desfazer devolve a Vida", [desfeito.ok, resumo(desfeito.mundo, "alv").pv], [true, resumo(w, "alv").pv]);
  }
}

/* A linha Afty com o multiplicador 3 de ficha de verdade. */
{
  const N = "afty/afty · /Afty";
  const w = montar("afty", [
    { id: "atk", tipo: "criatura", ficha: fichaServo, chave: "fm_creatures_afty_v1", lado: "inimigo", ini: 20 },
    { id: "alv", tipo: "criatura", ficha: fichaAfty("f_alvo_servo", "afty"), chave: "fm_creatures_afty_v1", lado: "jogador", ini: 10 },
  ]);
  const basico = daLinha(w, "atk");
  const grupo = basico.dano.grupos[0];
  const face = Math.floor(grupo.faces / 2) + 1;
  const critico = atacar(w, { de: "atk", em: "alv", uso: basico, natural: 20 });
  t(N + " · o Servo da Guerra deriva o multiplicador 3", [basico.dano.grupos.length, grupo.multiplicadorCritico], [1, 3]);
  t(N + " · e o VTT o usa no dano", critico.rolagens.dano.total, grupo.dados * 3 * face + grupo.fixo);
}

/* ============================================================ */
/* O ENCONTRO MISTO, só na lista site                            */
/* ============================================================ */

{
  const jogador = fichaAfty("f_mix", "player");
  const misto = (ini252, iniPlayer) => montar("site", [
    { id: "m252", tipo: "252", ficha: snap252("mix252"), chave: "fm_creatures_v1", lado: "inimigo", ini: ini252 },
    { id: "jog", tipo: "personagem", ficha: jogador, chave: "fm_creatures_player_v1", lado: "jogador", ini: iniPlayer },
  ]);

  for (const [N, de, em] of [["misto · 252 ataca player", "m252", "jog"], ["misto · player ataca 252", "jog", "m252"]]) {
    const w = de === "m252" ? misto(20, 10) : misto(10, 20);
    const derivados = der(w);
    const uso = de === "m252" ? daAcao(w, de, "a_garra") : daLinha(w, de);
    const normal = atacar(w, { de, em, uso, natural: 18 });
    const critico = atacar(w, { de, em, uso, natural: 20 });
    t(N + " · crítico", [passoDe(normal, "critico").passo.resultado.critico, passoDe(critico, "critico").passo.resultado.critico], [false, true]);
    rodou(N, "crítico");

    const bruto = critico.rolagens.dano.total;
    const rd = de === "m252" ? derivados.jog.rdGeral : 5;
    const passo = passoDe(critico, "danoECura").passo;
    /* A tabela DR-18: o "cortante" da 2.5.2 chega como "ct" no Afty, e o "im" do Afty chega como "impacto". */
    t(N + " · o tipo atravessa pela tabela", passo.resultado.tipo, de === "m252" ? "ct" : "impacto");
    const feito = aplicarPassos(w, critico);
    t(N + " · a RD é a do motor do alvo, uma vez",
      [passo.resultado.rdAplicada, resumo(w, em).pv - resumo(feito.mundo, em).pv, feito.erros], [rd, bruto - rd, []]);
    rodou(N, "RD");

    const semPar = atacar(w, { de, em, uso: { ...uso, dano: { ...uso.dano, tipo: "tipo que não existe" } }, natural: 18 });
    t(N + " · tipo sem par fica Manual, sem operação",
      [passoDe(semPar, "danoPorTipo").aviso, passoDe(semPar, "danoECura").passo.resultado.operacoes], ["Tipo Sem Equivalente", []]);

    const entreMotores = (u) => REG.prepararPasso({
      chave: "tipoEntreMotores", chaveVtt: TUDO_AUTOMATICO, combatenteId: de, entrada: { usoId: u.id, alvos: [em], rolagem: null },
      motorDoAtacante: comb(w, de).motor, motorDoAlvo: comb(w, em).motor, contexto: { atacante: lado(w, de), alvo: lado(w, em), uso: u },
    });
    t(N + " · o item Tipo Entre Motores traduz e acusa o par que falta",
      [entreMotores(uso).passo.resultado.tipo, entreMotores({ ...uso, dano: { ...uso.dano, tipo: "tipo que não existe" } }).aviso],
      [de === "m252" ? "ct" : "impacto", "Tipo Sem Equivalente"]);

    const comCusto = de === "m252" ? uso : doFeitico(w, de);
    const antesPe = resumo(w, de).pe;
    const pago = aplicarPassos(w, atacar(w, { de, em, uso: comCusto, natural: 15 }));
    t(N + " · o PE é do motor do atacante", [antesPe - resumo(pago.mundo, de).pe, comCusto.custoPe > 0], [comCusto.custoPe, true]);
    t(N + " · o Desfazer devolve o PE", resumo(desfazerTudo(pago.mundo, pago.operacoes, N + " · custo"), de).pe, antesPe);
    rodou(N, "custos");

    const volta = desfazerTudo(feito.mundo, feito.operacoes, N);
    t(N + " · o Desfazer devolve os dois lados", [de, em].map((id) => diferencas(semRegistro(volta, id), semRegistro(w, id))), [[], []]);
    rodou(N, "Desfazer");
    eixoReacoes(N, w, { reator: de, movente: em });
  }
}

/* ============================================================ */
/* COM TUDO DESLIGADO, A MANUTENÇÃO DE TURNO SEGUE               */
/* ============================================================ */

{
  const N = "tudo Desligado";
  const pecas = [
    { id: "a", tipo: "criatura", ficha: fichaAfty("f_a", "afty"), chave: "fm_creatures_afty_v1", lado: "inimigo" },
    { id: "b", tipo: "personagem", ficha: fichaAfty("f_b", "player"), chave: "fm_creatures_player_v1", lado: "jogador" },
    { id: "m", tipo: "252", ficha: snap252("desl252"), chave: "fm_creatures_v1", lado: "inimigo" },
  ];
  /* COMECAR rola a iniciativa de quem está sem ela. */
  const parado = montar("site", pecas, { comecar: false });
  t(N + " · antes de começar ninguém tem iniciativa", parado.encontro.combatentes.map((c) => c.iniciativa.rolagem), [0, 0, 0]);
  const chaveAntes = JSON.stringify(TUDO_DESLIGADO);
  let w = redutor(parado, { tipo: "COMECAR", derivados: der(parado), rolagens: { a: 19, b: 10, m: 2 } });
  t(N + " · o começo rola, ordena e abre a rodada 1",
    [w.encontro.status, w.encontro.rodada, w.encontro.ativoId, w.encontro.combatentes.map((c) => c.iniciativa.rolagem)], ["ativo", 1, "a", [19, 10, 2]]);

  /* Nenhum item faz nada no ataque. */
  const ataque = atacar(w, { de: "a", em: "b", uso: daLinha(w, "a"), chaveVtt: TUDO_DESLIGADO, natural: 20 });
  t(N + " · todo passo do ataque fica em nada", [...new Set(ataque.passos.map((p) => p.acao))], ["nada"]);
  /* Desligado pela mesa, e não Manual por falta de dado: o mesmo contexto vazio em Automático não dá esta resposta. */
  const registrados = CAT.ITENS_DE_AUTOMACAO.filter((i) => REG.itemRegistrado(i.chave));
  const desligadoPelaMesa = (chaveVtt) => registrados.filter((i) => {
    const p = REG.prepararPasso({
      chave: i.chave, chaveVtt, combatenteId: "a", entrada: { usoId: null, alvos: ["b"], rolagem: null },
      motorDoAtacante: "afty", motorDoAlvo: "afty", contexto: {},
    });
    return p.acao === "nada" && p.modo === "desligado" && p.camada === "mesa" && p.manualPorque === null && p.aviso === null;
  }).length;
  t(N + " · os itens do registro saem Desligados pela mesa", [registrados.length, desligadoPelaMesa(TUDO_DESLIGADO), desligadoPelaMesa(TUDO_AUTOMATICO)], [14, 14, 0]);
  /* Revelar ao Ser Visto não passa pelo registro: a tela lê o modo direto da mesa (vtt/ferramentas/revelar-ao-ser-visto.js). */
  t(N + " · Revelar ao Ser Visto lê Desligado da mesa", REG.estadoNaMesa(TUDO_DESLIGADO, "revelarAoSerVisto"),
    { modo: "desligado", camada: "mesa", implementado: false });
  /* O movimento que em Automático pede a reação, com tudo Desligado não pede nada. */
  const derivadosDoInicio = der(w);
  const plano = planejarMovimento({
    chave: normalizarChaveVtt({ versao: 1, encontroId: "enc", tokens: { b: token(50), a: token(150) } }),
    encontro: w.encontro, cena: CENA, autor: MESTRE, controla: ["b"], controladores: {}, mestres: ["mestre"],
    espacos: Object.fromEntries(["a", "b"].map((id) => [id, motorDe(comb(w, id)).espacoDe({ estado: estado(w, id), derivado: derivadosDoInicio[id] })])),
  }, { id: "b", opId: "op_desligado", em: 1, destino: { x: 350, y: 50 } });
  const pedidosCom = (chaveVtt) => RE.passoDasReacoes({ chaveVtt, plano, contexto: { grade: CENA.grade, mestres: ["mestre"], semReacao: {} } }).pedidos.length;
  t(N + " · nem a reação é oferecida", [pedidosCom(TUDO_AUTOMATICO), pedidosCom(TUDO_DESLIGADO)], [1, 0]);
  t(N + " · aplicar não muda o mundo", aplicarPassos(w, ataque).mundo === w, true);

  /* Uma condição de uma rodada posta por `a` no jogador: desce no fim do turno de `a`, não no de quem a carrega. */
  const posta = O.operar(w, { tipo: "condicao", alvo: "b", autor: MESTRE, entrada: { modo: "adicionar", aplicadorId: "a", condicao: { nome: "Abalado", rodadas: 1 } } }, ctx(w));
  w = posta.mundo;
  const condicoes = (x, id) => (estado(x, id).condicoes ?? []).map((c) => c.nome);
  t(N + " · a condição entra", condicoes(w, "b"), ["Abalado"]);
  w = O.operar(w, { tipo: "condicao", alvo: "m", autor: MESTRE, entrada: { modo: "adicionar", aplicadorId: "a", condicao: { name: "abalado", level: null } } }, ctx(w)).mundo;
  const condicoes252 = (x) => (estado(x, "m").activeConditions ?? []).map((c) => [c.name, c.duracao]);
  t(N + " · a condição entra também no alvo da 2.5.2", condicoes252(w), [["abalado", 1]]);
  const passar = (x) => redutor(x, { tipo: "PROXIMO_TURNO", derivados: der(x) });
  const t2 = passar(w); // fim do turno de a, em que ela entrou: só perde a marca
  const t3 = passar(t2); // fim do turno de b
  const t4 = passar(t3); // fim do turno de m, vira a rodada
  t(N + " · os turnos seguem a ordem e a rodada vira", [t2.encontro.ativoId, t3.encontro.ativoId, t4.encontro.ativoId, t4.encontro.rodada], ["b", "m", "a", 2]);
  t(N + " · o fim do turno de quem a carrega não a conta", condicoes(t3, "b"), ["Abalado"]);
  t(N + " · a virada da rodada não a conta", condicoes(t4, "b"), ["Abalado"]);
  t(N + " · ela acaba no fim do turno seguinte de quem aplicou", condicoes(passar(t4), "b"), []);
  t(N + " · no alvo da 2.5.2 a duração segue a mesma ordem", [t3, t4, passar(t4)].map(condicoes252), [[["abalado", 1]], [["abalado", 1]], []]);
  t(N + " · a sessão do Afty acompanha a rodada", [estado(w, "a").rodada, estado(t4, "a").rodada], [1, 2]);

  /* A reação gasta volta com os turnos e a rodada, nos dois motores. */
  const gastarReacao = (mundo, id) => O.operar(mundo, {
    tipo: "sessao", alvo: id, autor: MESTRE, entrada: {},
    passo: A.passoDeConsumirReacao(der(mundo)[id], { motor: comb(mundo, id).motor, rodada: mundo.encontro.rodada, voceId: id, opId: "op_r" }),
  }, ctx(mundo)).mundo;
  const semReacao = (mundo) => Object.keys(A.semReacaoDoEncontro({ encontro: mundo.encontro, sessoes: mundo.sessoes, derivados: der(mundo) })).sort();
  const gastas = gastarReacao(gastarReacao(t4, "a"), "m");
  t(N + " · as duas reações saem", semReacao(gastas), ["a", "m"]);
  let depois = gastas;
  for (let i = 0; i < 3; i++) depois = passar(depois);
  t(N + " · a rodada seguinte devolve as duas", [depois.encontro.rodada, semReacao(depois)], [3, []]);

  /* abateAutomatico: três erros seguidos derrubam a criatura da 2.5.2. */
  const erros = redutor(t3, { tipo: "OPERACAO", operacao: O.prepararOperacao(t3, { tipo: "sessao", alvo: "m", autor: MESTRE, passo: (cs) => ({ ...cs, missCounter: 3 }), entrada: {} }, ctx(t3)).operacao });
  t(N + " · o contador de erros abate sozinho", [comb(t3, "m").flags.abatido, comb(erros, "m").flags.abatido], [false, true]);

  /* aceitarSozinho: o pedido de outro jogador aplica sem o Mestre. */
  const outro = { conta: "outra", papel: "jogador", combatente: "b" };
  const intencao = { tipo: "dano", alvo: "a", autor: outro, entrada: { valor: 30 } };
  t(N + " · sem Aceitar Sozinho vira pedido", O.operar(w, intencao, ctx(w)).pendente, true);
  const sozinho = redutor(w, { tipo: "CONFIGURAR", chave: "aceitarSozinho", valor: true });
  const aceito = O.operar(sozinho, intencao, ctx(sozinho));
  t(N + " · com Aceitar Sozinho aplica na hora", [!!aceito.pendente, aceito.operacao?.pedido?.automatico], [false, true]);

  /* Voltar Turno devolve a vez e não toca a chave do VTT. */
  const voltou = redutor(t2, { tipo: "VOLTAR_TURNO" });
  t(N + " · Voltar Turno devolve a vez", [voltou.encontro.ativoId, voltou.encontro.rodada], ["a", 1]);
  t(N + " · nada do turno mexe na chave do VTT", JSON.stringify(TUDO_DESLIGADO), chaveAntes);
  t(N + " · o redutor do Encontro e os motores não importam a automação",
    ["encontros/redutor.js", "encontros/motores/index.js", "encontros/motores/afty.js", "encontros/motores/m252.js"]
      .map((f) => /from\s+"[^"]*vtt\/automacao/.test(readFileSync(new URL(AFTY + f, import.meta.url), "utf8"))), [false, false, false, false]);
}

/* ============================================================ */
/* O LIVRO-RAZÃO E OS TEXTOS                                     */
/* ============================================================ */

const TODAS = ["252 · /Criatura", "252 · Criatura Base", ...LINHAS_AFTY.map((l) => l.nome), "misto · 252 ataca player", "misto · player ataca 252"];
for (const linha of TODAS) t("matriz completa: " + linha, EIXOS.filter((e) => !razao.get(linha)?.has(e)), []);
t("a automação da 2.5.2 importa o rolador da ficha",
  /import \{ rolarPedido252, gruposDaNotacao \} from "\.\.\/\.\.\/\.\.\/ui\/rolagem-252";/.test(readFileSync(new URL(VTT + "automacao/ataque.js", import.meta.url), "utf8")), true);
t("sem travessão neste assert", readFileSync(new URL(import.meta.url), "utf8").includes(String.fromCharCode(0x2014)), false);

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

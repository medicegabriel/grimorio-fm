/* A ponte entre o mapa e o ataque (T-38, T-41 e T-42 com T-19, T-40 e T-14, 2026-12-21). Módulo:
   encontros/vtt/automacao/ataque-no-mapa.js. Livro 2.5.2, fonte 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a.

   Este assert prende:
   1. os imports (o carregador dos itens primeiro, nada de tela) e os ids dos usos no formato do SQL da Sala;
   2. a linha de ataque do Afty na forma do uso (categoria, tipo base e Raio Negro como a Ficha) e as Ações da 2.5.2;
   3. os alcances corpo a corpo do Encontro, quem já gastou a reação e o consumo da reação no aceite;
   4. a camuflagem da própria ficha (Aura Embaçada) e a soma por origem até 75%;
   5. a análise no mapa: distância, desvantagem por distância (p.306), Fora de Alcance exige exceção, Cobertura Total bloqueia;
   6. o bônus de Defesa da cobertura entra UMA vez (a posição passada ao ataque não leva o bônus no ajuste);
   7. o Ataque de Oportunidade medido do ponto de saída do movimento. */

import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
};
const SRC = new URL("../src/", import.meta.url).href;
const A = SRC + "systems/afty/";
const E = A + "encontros/";
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const M = await import(E + "modelo.js");
const { redutorDoEncontro: R, mundoDe } = await import(E + "redutor.js");
const P = await import(E + "vtt/automacao/ataque-no-mapa.js");
const AT = await import(E + "vtt/automacao/ataque.js");
const AL = await import(E + "vtt/automacao/alcance.js");
const CAT = await import(E + "vtt/automacao/catalogo.js");
const { normalizarCena } = await import(E + "vtt/contrato-cena.js");
const { normalizarChaveVtt } = await import(E + "vtt/contrato-chave.js");
const { planejarMovimento } = await import(E + "vtt/movimento.js");
const { rolarTeste } = await import(A + "ficha/ficha-rolagem.js");
const { bloqueioDeAcao } = await import(A + "ficha/ficha-acoes.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const TRAVESSAO = String.fromCharCode(0x2014);
const sorteio = (semente) => { let x = semente; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; };

/* ---------------------------------------------------------------- 1. imports e ids */

const fonte = readFileSync(new URL("../src/systems/afty/encontros/vtt/automacao/ataque-no-mapa.js", import.meta.url), "utf8");
const importsDe = (texto) => [...texto.matchAll(/^\s*import\s(?:[^;]*?from\s+)?"([^"]+)"/gms)].map((m) => m[1]);
t("o carregador dos itens entra primeiro", importsDe(fonte)[0], "./itens.js");
t("nada de tela", importsDe(fonte).filter((i) => /telas|\.jsx/.test(i)), []);
t("nenhum travessão no módulo e no assert", [fonte, readFileSync(new URL(import.meta.url), "utf8")].map((s) => s.includes(TRAVESSAO)), [false, false]);
t("o id do uso só tem o que o SQL aceita", [P.idDeUso("linha", "arma é/1", "x y"), P.idDeUso("acao", "a_garra")], ["linha:arma___1:x_y", "acao:a_garra"]);

/* ---------------------------------------------------------------- 2. o uso */

const arco = {
  id: "arco", nome: "Arco Longo", acerto: 8, margemCritico: 19, categoria: "arremesso", alcance: { curto: 18, longo: 36 },
  escoposDano: ["atq_tipo:arco:pf"], gruposDano: [{ nome: "Arco", dados: 1, faces: 8, fixo: 2 }], acertoDados: [{ qtd: 1, faces: 4 }],
  chaveArma: "arco_1", vantagemAtaque: { desvantagem: true },
};
const raio = { aptidao: { disponiveisConteudo: ["raio_negro", "abencoado_pelas_faiscas_negras"] } };
const uArco = P.usoDaLinhaAfty(arco, raio);
t("o arremesso joga como distância e mede como arremesso", [uArco.ataque.categoria, uArco.categoriaDeAlcance], ["distancia", "arremesso"]);
t("o tipo base vem do escopo, como a Ficha", uArco.dano.tipo, "pf");
t("o Raio Negro com Abençoado é no 19", uArco.raioNegro, { limiar: 19 });
t("sem a Aptidão, sem Raio Negro", P.usoDaLinhaAfty(arco, { aptidao: { disponiveisConteudo: [] } }).raioNegro, null);
t("o acerto, a margem, os dados e a desvantagem da linha", [uArco.ataque.bonus, uArco.ataque.margem, uArco.ataque.dados, uArco.ataque.desvantagem], [8, 19, [{ qtd: 1, faces: 4 }], true]);
t("o id e o alcance", [uArco.id, uArco.alcance], ["linha:arco:arco_1", { curto: 18, longo: 36 }]);
t("linha sem acerto não é uso", P.usoDaLinhaAfty({ id: "x", nome: "Cura" }), null);

const blank = (id, nome) => { const f = createBlankAfty(); return { ...f, id, name: nome, rulesVersion: "afty", core: { ...f.core, nd: 10, tipo: "combatente", patamar: "comum", origem: { id: "inato" } } }; };
const liaF = blank("lia", "Lia");
const dLia = deriveAfty(liaF);
const GARRA = { id: "a_garra", name: "Garra", type: "comum", cost: 3, attackType: "acerto", toHit: 7, rangeType: "cac", range: "1,5m", damage: { roll: "2d6+3", type: "cortante" } };
const SOPRO = { id: "a_sopro", name: "Sopro", type: "comum", attackType: "tr_area", cd: 15, trType: "reflexos", range: "9m", damage: { roll: "4d6", type: "queimante" } };
const snapGob = {
  id: "gob252", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 100, peMax: 20, rdGeral: 0, defesa: 15, iniciativa: 3, acerto: 7, cdBase: 15 },
  saves: { fortitude: 4, reflexos: 6 }, critMargins: { ataque: 20 }, features: [], actions: { list: [GARRA, SOPRO] },
};
let w = mundoDe(M.criarEncontro({ grupo: "site", id: "eMapa", agora: () => 1 }), {}, {});
w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(snapGob, { chave: "fm_creatures_v1", motor: "252", id: "c_gob" }), iniciativa: 20 });
w = R(w, { tipo: "ADICIONAR", combatente: M.criarCriatura(liaF, { chave: "fm_creatures_afty_v1", derived: dLia, id: "c_lia" }), iniciativa: 10 });
const der = M.derivarEncontro(w).mapa;
const combatente = (id) => w.encontro.combatentes.find((c) => c.id === id);
const lado = (id, extra = {}) => ({ id, motor: combatente(id).motor, derivado: der[id], estado: M.estadoDoCombatente(combatente(id), w.sessoes), ...extra });

const usosLia = P.usosDoCombatente({ combatente: combatente("c_lia"), derivado: der.c_lia });
t("Afty: o Ataque Básico vira uso corpo a corpo", usosLia.map((u) => [u.id, u.uso.ataque.categoria, u.emArea]), [["linha:basico", "corpo", false]]);
const { createBlankFeitico } = await import(A + "afty-feiticos.js");
const conjurador = deriveAfty({ ...liaF, feiticos: [{ ...createBlankFeitico(), id: "f1", nome: "Chama", nivel: 1, resolucao: "ataque" }] });
const magia = P.usosDoCombatente({ combatente: combatente("c_lia"), derivado: conjurador }).find((u) => u.id.startsWith("feitico:"));
t("Feitiço com ataque usa o pedido da Ficha", [magia?.uso.ataque?.categoria, !!magia?.uso.pedido], ["amaldicoado", true]);
const usosGob = P.usosDoCombatente({ combatente: combatente("c_gob"), derivado: der.c_gob, estado: lado("c_gob").estado, espaco: { alcanceCorpoM: 1.5 } });
t("2.5.2: as Ações, o Sopro em área", usosGob.map((u) => [u.id, !!u.uso.ataque, !!u.uso.tr, u.emArea]), [["acao:a_garra", true, false, false], ["acao:a_sopro", false, true, true]]);
t("2.5.2: o alcance da Ação", usosGob.map((u) => u.alcance), [{ curto: 1.5, longo: 1.5 }, { curto: 9, longo: 9 }]);
t("todo id de uso casa com o SQL", [...usosLia, ...usosGob].every((u) => /^[A-Za-z0-9_:.-]+$/.test(u.id)), true);
t("marcador e combatente sem derivado não têm uso", [P.usosDoCombatente({ combatente: { tipo: "marcador" }, derivado: dLia }), P.usosDoCombatente({ combatente: combatente("c_lia") })], [[], []]);

/* ---------------------------------------------------------------- 3. alcances, reação e consumo */

t("o alcance corpo a corpo pelo Ataque Básico, a 2.5.2 fica com o espaço", P.alcancesCorpoDoEncontro({ encontro: w.encontro, derivados: der }), { c_lia: 1.5 });
t("linha escolhida sem alcance corpo fica nula", P.alcancesCorpoDoEncontro({ encontro: w.encontro, derivados: der, linhas: { c_lia: "nenhuma" } }), { c_lia: null });

t("ficha de pé tem reação", P.semReacaoDoEncontro({ encontro: w.encontro, sessoes: w.sessoes, derivados: der }), {});
const sessaoLia = lado("c_lia").estado;
const reacao252 = (rodada) => P.passoDeConsumirReacao(der.c_gob, { motor: "252", rodada });
const gasto252 = reacao252(1)(lado("c_gob").estado);
let recusou252 = false;
try { reacao252(1)(gasto252); } catch { recusou252 = true; }
let recusouNaVirada = false;
try { reacao252(2)(gasto252); } catch { recusouNaVirada = true; }
const { turnoIniciaTurno } = await import(E + "motores/m252-vital.js");
t("a reação da 2.5.2 volta no começo do turno dela, e não na virada", [recusou252, recusouNaVirada, reacao252(2)(turnoIniciaTurno(gasto252, der.c_gob, {})).acoesVtt], [true, true, { rodada: 2, reacao: 1 }]);
const perceber = { ...der.c_lia, talentos: { escolhidas: ["tal_perceber_oportunidade"] } };
const golpe = (n) => P.passoDeConsumirReacao(perceber, { linha: perceber.dano.entradas[0], opId: "op" + n, alvoId: "c_gob", voceId: "c_lia" });
const primeiro = golpe(1)({ ...sessaoLia, combate: { ...sessaoLia.combate, ativo: true } });
let semSaldo = false;
try { golpe(2)(primeiro); } catch { semSaldo = true; }
t("Perceber não concede reação extra", semSaldo, true);
const segundo = golpe(2)({ ...primeiro, especializacaoSessao: { ...primeiro.especializacaoSessao, reacoesExtras: 2 } });
let recusou = false;
try { golpe(3)(segundo); } catch { recusou = true; }
t("Perceber limita a dois golpes mesmo com saldo", [segundo.usos["rodada:uso:golpe-oportunidade"], recusou], [2, true]);
const { chanceDeFalha } = await import(E + "vtt/automacao/cobertura.js");
const { resolveAtaque } = await import(A + "ficha/ficha-ataque.js");
t("fontes distintas somam até 75%", [chanceDeFalha({ luz: 20, ficha: 20 }), chanceDeFalha({ pontoCego: 40, luz: 50 })], [40, 75]);
const acertoComChance = (chanceFalha, dado) => resolveAtaque({ rolagem: { total: 30, natural: 20 }, alvo: { defesa: 12, chanceFalha }, camuflagemD10: dado }).acertou;
t("d4 no teto e d10 abaixo dele", [acertoComChance(75, 3), acertoComChance(75, 4), acertoComChance(40, 4), acertoComChance(40, 5)], [false, true, false, true]);
const gasta = P.passoDeConsumirReacao(der.c_lia)(sessaoLia);
t("o aceite gasta a reação com a identidade do Golpe de Oportunidade", Object.keys(gasta.uso?.acoes?.reacoes ?? {}), ["golpe-oportunidade:1"]);
const encontroGasto = { ...w.encontro, combatentes: w.encontro.combatentes.map((c) => (c.id === "c_lia" ? { ...c, sessao: gasta } : c)) };
const lidoDepois = P.semReacaoDoEncontro({ encontro: encontroGasto, sessoes: w.sessoes, derivados: der });
t("depois do aceite a Ficha diz Sem Reação, como o bloqueio dela", [lidoDepois, bloqueioDeAcao(gasta, der.c_lia, "reacao", { id: "outra" })], [{ c_lia: true }, "Sem Reação Disponível"]);
let erro = null;
try { P.passoDeConsumirReacao(der.c_lia)(gasta); } catch (e) { erro = e.message; }
t("aceitar de novo na mesma rodada recusa", erro, "Reação Já Usada Nesta Rodada");

/* ---------------------------------------------------------------- 4. camuflagem da ficha */

const aura = (ligada, concentrada = false) => ({ motor: "afty", derivado: { aptidao: { disponiveisConteudo: ["aura_embacada"] }, combate: { auraEmbacada: ligada, concentrarAura: concentrada ? ["aura_embacada"] : [] } } });
t("Aura Embaçada ligada dá camuflagem leve", P.camuflagemPropria(aura(true)), "leve");
t("desligada, concentrada em outra aura ou sem a Aptidão, nada", [P.camuflagemPropria(aura(false)), P.camuflagemPropria(aura(true, true)), P.camuflagemPropria({ motor: "afty", derivado: { aptidao: { disponiveisConteudo: [] }, combate: { auraEmbacada: true } } })], [null, null, null]);
t("2.5.2 sem fonte na ficha", P.camuflagemPropria({ motor: "252", derivado: {} }), null);

/* ---------------------------------------------------------------- 5. a análise */

const GRADE = { tipo: "quadrada", celulaPx: 100, deslocX: 0, deslocY: 0, metrosPorCelula: 1.5 };
const cenaDe = (paredes = []) => normalizarCena({
  id: "c1", nome: "Teste", largura: 6000, altura: 2000, grade: GRADE, ambiente: { luz: "plena" },
  pisos: [{ id: "p1", nome: "Térreo", ordem: 0, paredes, portas: [], luzes: [], regioes: [] }],
});
const tok = (id, c, l, ladoDaMesa = "jogador") => ({ id, x: (c + 0.5) * 100, y: (l + 0.5) * 100, lado: 1, elevacao: 0, ladoDaMesa });
const CENA = cenaDe();
const analisar = (col, extra = {}) => P.analisarAtaqueNoMapa({
  cena: CENA, pisoId: "p1", tokens: [tok("c_lia", 0, 5), tok("c_gob", col, 5, "inimigo")],
  atacante: lado("c_lia", { espaco: { alcanceCorpoM: 1.5, sentidosM: {} } }), alvo: lado("c_gob"), uso: uArco,
  diagonal: "chebyshev", alcancesCorpoM: { c_lia: 1.5, c_gob: 1.5 }, ...extra,
});
const DV = AL.MOTIVOS_DE_DESVANTAGEM;
t("no alcance normal: sem desvantagem", [analisar(8).distanciaM, analisar(8).desvantagem], [12, { desvantagem: false, motivos: [] }]);
t("adjacente com arma a distância: desvantagem (p.306)", analisar(1).desvantagem, { desvantagem: true, motivos: [DV.ALVO_CORPO_A_CORPO] });
t("além do normal: desvantagem", analisar(16).desvantagem.motivos, [DV.ALEM_DO_NORMAL]);
t("o alcance é do alvo, não do arqueiro", [analisar(2, { alcancesCorpoM: { c_lia: 3, c_gob: 1.5 } }).desvantagem.desvantagem, analisar(2, { alcancesCorpoM: { c_lia: 1.5, c_gob: 3 } }).desvantagem.desvantagem], [false, true]);
const longe = analisar(26);
t("além do máximo exige exceção do Mestre", [longe.alcance.avisos, longe.desvantagem.desvantagem, longe.bloqueio], [["Fora de Alcance"], false, "Fora de Alcance"]);
t("corpo a corpo nunca tem a desvantagem da distância", analisar(1, { uso: usosLia[0].uso }).desvantagem.desvantagem, false);

t("modo: a desvantagem da distância entra no modo da rolagem", [
  P.modoDoAtaque(usosLia[0].uso, { desvantagemPorDistancia: true }), P.modoDoAtaque(usosLia[0].uso, { modo: "vantagem", desvantagemPorDistancia: true }),
  P.modoDoAtaque(uArco, {}), P.modoDoAtaque(uArco, { desvantagemPorDistancia: true }), P.modoDoAtaque(usosLia[0].uso, { modo: "vantagem" }),
], ["desvantagem", "normal", "desvantagem", "desvantagem", "vantagem"]);
const rolada = P.rolarAtaqueNoMapa(usosLia[0].uso, analisar(1, { uso: { ...usosLia[0].uso, alcance: uArco.alcance, categoriaDeAlcance: "distancia" } }), {}, sorteio(5));
t("a rolagem do mapa sai no modo da análise", rolada.modo, "desvantagem");
t("os dados extras de acerto da linha entram na rolagem", AT.rolarAtaqueDoUso(uArco, {}, sorteio(3)).dados?.length ?? null, rolarTeste({ rotulo: "x", bonus: 8, dados: arco.acertoDados, margem: 19, tipoTeste: "ataque" }, sorteio(3)).dados?.length ?? null);

// Parede perto do alvo (x = 750, alvo na coluna 8): cobertura. A mesma parede perto do atacante não cobre (autor, 2026-12-21).
const meio = (x) => [{ id: "m", a: [x, 0], b: [x, 1000], tipo: "objeto" }];
const coberto = P.analisarAtaqueNoMapa({
  cena: cenaDe(meio(750)), pisoId: "p1", tokens: [tok("c_lia", 0, 5), tok("c_gob", 8, 5, "inimigo")],
  atacante: lado("c_lia"), alvo: lado("c_gob"), uso: usosLia[0].uso, diagonal: "chebyshev", alcancesCorpoM: { c_lia: 1.5 },
});
const pertoDoAtacante = P.analisarAtaqueNoMapa({
  cena: cenaDe(meio(150)), pisoId: "p1", tokens: [tok("c_lia", 0, 5), tok("c_gob", 8, 5, "inimigo")],
  atacante: lado("c_lia"), alvo: lado("c_gob"), uso: usosLia[0].uso, diagonal: "chebyshev", alcancesCorpoM: { c_lia: 1.5 },
});
t("o obstáculo perto do alvo cobre, perto do atacante não", [coberto.posicao?.cobertura != null, pertoDoAtacante.posicao?.cobertura], [true, null]);

/* ---------------------------------------------------------------- 6. o bônus de Defesa uma vez só */

const sugestao = { cobertura: "meia", camuflagem: null, flanqueado: false, ajusteDefesa: 0, bonusDefesa: 2, bonusReflexos: 2, d10Falha: 0, penalidadeFlanco: 0, motivos: {} };
t("a posição passada ao ataque fica só com os quatro campos", P.posicaoParaAtaque(sugestao), { cobertura: "meia", camuflagem: null, flanqueado: false, ajusteDefesa: 0 });
t("nível inválido cai fora", P.posicaoParaAtaque({ cobertura: "muita", camuflagem: "x", flanqueado: "sim", ajusteDefesa: 1.5 }), { cobertura: null, camuflagem: null, flanqueado: false, ajusteDefesa: 0 });
const DEF = der.c_gob.stats.defesa;
const usoBasico = usosLia[0].uso;
const bonus = usoBasico.ataque.bonus;
const d20 = (total) => ({ tipo: "teste", natural: Math.max(2, Math.min(19, total - bonus)), total, d20: [total - bonus], critico: false, pifia: false });
const contexto = { ...coberto.contexto, alvo: { ...coberto.contexto.alvo, id: "c_gob" } };
const acerto = (total) => P.passosDoAtaque({ contexto, rolagens: { ataque: d20(total) }, posicao: P.posicaoParaAtaque(sugestao) })
  .find((p) => p.chave === "ataqueContraDefesa").avisos[0];
t("com Meia Cobertura a Defesa sobe 2, uma vez: DEF+1 erra, DEF+2 acerta", [acerto(DEF + 1), acerto(DEF + 2)], ["Errou", "Acertou"]);
t("os passos do Ataque Básico e do Sopro", [
  P.passosDoAtaque({ contexto, rolagens: {} }).map((p) => p.chave),
  P.passosDoAtaque({ contexto: { ...contexto, uso: usosGob[1].uso }, rolagens: {} }).map((p) => p.chave),
], [["ataqueContraDefesa", "critico", "danoPorTipo", "danoECura"], ["trDoAlvo", "danoPorTipo", "danoECura"]]);

const total = P.analisarAtaqueNoMapa({
  cena: cenaDe([{ id: "m", a: [750, 0], b: [750, 1000], tipo: "parede" }]), pisoId: "p1", tokens: [tok("c_lia", 0, 5), tok("c_gob", 8, 5, "inimigo")],
  atacante: lado("c_lia"), alvo: lado("c_gob"), uso: usoBasico, diagonal: "chebyshev",
});
t("Cobertura Total em alvo único bloqueia antes de rolar", [total.posicao?.cobertura, total.bloqueio], ["total", AT.AVISO_COBERTURA_TOTAL]);

const trAfty = P.rolarTRDoAlvo(lado("c_lia"), "reflexos", {}, sorteio(9));
const r = der.c_lia.testes.resistencias.find((x) => x.value === "reflexos");
t("o TR do alvo do Afty pela Resistência da Ficha", trAfty.total, rolarTeste({ rotulo: r.label, bonus: r.bonus, dados: r.dadosExtras ?? [], margem: r.margemCritico ?? 20, resistenciaId: "reflexos" }, sorteio(9)).total);
t("TR que a ficha não tem é nulo", P.rolarTRDoAlvo(lado("c_lia"), "inexistente"), null);

/* ---------------------------------------------------------------- 7. o Ataque de Oportunidade da saída */

const encontro = { id: "eMapa", status: "ativo", ativoId: "c_lia", combatentes: [
  { id: "c_lia", nome: "Lia", tipo: "personagem", flags: { lado: "jogador" } }, { id: "c_gob", nome: "Goblin", tipo: "criatura", flags: { lado: "inimigo" } },
] };
const tk = (c, l) => ({ cenaId: "c1", piso: "p1", x: (c + 0.5) * 100, y: (l + 0.5) * 100, elevacao: 0, versao: 1 });
const plano = planejarMovimento({
  chave: normalizarChaveVtt({ versao: 1, encontroId: "eMapa", tokens: { c_lia: tk(1, 5), c_gob: tk(0, 5) } }), encontro, cena: CENA,
  espacos: { c_lia: { deslocamentoM: { caminhada: 9 }, alcanceCorpoM: 1.5 }, c_gob: { deslocamentoM: { caminhada: 9 }, alcanceCorpoM: 1.5 } },
  autor: { papel: "mestre" }, controla: ["c_lia"], controladores: {}, mestres: [],
}, { id: "c_lia", opId: "op1", em: 1, destino: tk(5, 5) });
const pedido = plano.reacoes?.[0];
t("o movimento oferece a reação com o ponto de saída", [pedido?.atacanteId, pedido?.saida], ["c_gob", { x: 150, y: 550, elevacao: 0 }]);
const aoo = (posicaoDoAlvo) => P.analisarAtaqueNoMapa({
  cena: CENA, pisoId: "p1", tokens: [tok("c_gob", 0, 5, "inimigo"), tok("c_lia", 5, 5)], atacante: lado("c_gob"), alvo: lado("c_lia"),
  uso: usosGob[0].uso, diagonal: "chebyshev", posicaoDoAlvo,
});
t("o golpe é medido da saída, não de onde o token parou", [aoo(pedido.saida).distanciaM, aoo(null).distanciaM, aoo(pedido.saida).alcance.avisos], [1.5, 7.5, []]);
t("posicaoDoAlvo malformada é ignorada", aoo({ x: "a" }).distanciaM, 7.5);

/* ---------------------------------------------------------------- 8. o modo da mesa vale na análise */

const off = P.analisarAtaqueNoMapa({
  chaveVtt: CAT.comModoDaMesa(CAT.comModoDaMesa(null, "alcance", "desligado"), "cobertura", "desligado"),
  cena: CENA, pisoId: "p1", tokens: [tok("c_lia", 0, 5), tok("c_gob", 26, 5, "inimigo")],
  atacante: lado("c_lia"), alvo: lado("c_gob"), uso: uArco, diagonal: "chebyshev",
});
t("Alcance Desligado não avisa, mas a distância segue medida", [off.alcance.avisos, off.distanciaM], [[], 39]);
t("Cobertura Desligada não sugere posição", off.posicao, null);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`\n${bad.length} FALHA(S), ${ok} ok`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

/* LIGAR FICHA A UM TOKEN (2026-12-29): a arte em qualquer tipo de combatente, e as duas conversões do marcador no redutor, com a luta
   parada e ativa. O mapa junto, pelo gancho de verdade, está em t-vtt-tokens.mjs, e a Sala em t-sala-vtt.mjs. */
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { isDeepStrictEqual } from "node:util";
register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}`), import.meta.url);
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

const A = new URL("../src/systems/afty/", import.meta.url);
const { deriveAfty } = await import(new URL("afty-derive.js", A).href);
const { createBlankAfty } = await import(new URL("afty-schema.js", A).href);
const E = new URL("encontros/", A);
const M = await import(new URL("modelo.js", E).href);
const O = await import(new URL("operacoes.js", E).href);
const { ordenarPorIniciativa } = await import(new URL("afty-encontro.js", E).href);
const { redutorDoEncontro: R, mundoDe, podeVoltarTurno } = await import(new URL("redutor.js", E).href);

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}\n      esperado ${JSON.stringify(esperado)}\n      veio     ${JSON.stringify(real)}`);
};

/* ---------- as fichas ---------- */
const gob = { id: "gob", name: "Goblin", core: { nd: 5, bonusTreinamento: 4, patamar: "comum" },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 100, peMax: 20, defesa: 15, iniciativa: 3 }, saves: {}, features: [] };
const branca = createBlankAfty();
const ogro = { ...branca, id: "ogro", name: "Ogro", rulesVersion: "afty", core: { ...branca.core, nd: 12, tipo: "combatente", patamar: "calamidade", origem: { id: "inato" } } };
const dOgro = deriveAfty(ogro);
const heroi = { ...ogro, id: "heroi", name: "Yuji" };
const SHA = "a".repeat(64);
const novo252 = (id) => ({ combatente: M.criarCriatura(gob, { chave: "fm_creatures_v1", motor: "252", id }) });
const novoAfty = (id) => ({ combatente: M.criarCriatura(ogro, { chave: "fm_creatures_afty_v1", derived: dOgro, id }) });
const novoPersonagem = (id) => ({ combatente: M.criarPersonagem(heroi, { chave: "fm_creatures_player_v1", derived: dOgro, id }), sessao: { hpAtual: 7 } });
const encontro = (combatentes, extra = {}) => ({ ...M.criarEncontro({ id: "e1", grupo: "site", agora: () => 1 }), combatentes, ...extra });
const releitura = (e) => M.normalizarEncontro(JSON.parse(JSON.stringify(e)));
const de = (m, id) => M.combatenteDe(m.encontro, id);
const semIndefinido = (o) => JSON.parse(JSON.stringify(o));

/* ============================================================ */
/* 1. A arte                                                     */
/* ============================================================ */
const artes = [{ midia: SHA }, { forma: "livre" }, { midia: SHA, forma: "livre" }];
for (const [nome, c] of [["marcador", M.criarMarcador({ nome: "X", id: "x" })], ["personagem", novoPersonagem("x").combatente],
  ["criatura da 2.5.2", novo252("x").combatente], ["criatura do Afty", novoAfty("x").combatente]]) {
  t(`${nome}: a imagem, o formato e os dois sobrevivem à releitura`, artes.map((arte) => releitura(encontro([{ ...c, arte }])).combatentes[0].arte), artes);
  t(`${nome}: sem arte a releitura não inventa a chave, e arte torta sai`,
    [undefined, null, {}, { forma: "redonda" }, { midia: "torta", forma: 3 }].map((arte) => Object.hasOwn(M.normalizarCombatente({ ...c, arte }), "arte")), [false, false, false, false, false]);
  const m = mundoDe(encontro([c]));
  const com = R(m, { tipo: "DEFINIR_ARTE", id: "x", arte: { midia: SHA, forma: "livre", lixo: 1 } });
  t(`${nome}: DEFINIR_ARTE troca a arte inteira, e sem arte válida tira`, [de(com, "x").arte, de(R(com, { tipo: "DEFINIR_ARTE", id: "x", arte: { midia: SHA, forma: "redonda" } }), "x").arte,
    Object.hasOwn(de(R(com, { tipo: "DEFINIR_ARTE", id: "x", arte: null }), "x"), "arte")], [{ midia: SHA, forma: "livre" }, { midia: SHA }, false]);
  t(`${nome}: a arte não mexe em mais nada`, semIndefinido({ ...de(com, "x"), arte: undefined }), semIndefinido(c));
}

/* ============================================================ */
/* 2. O marcador vira a ficha do inventário                      */
/* ============================================================ */
const serpente = M.criarMarcador({ nome: "Serpente", id: "tk", lado: "aliado", mod: 1, pvMax: 30, arte: { midia: SHA } });
{
  const parado = mundoDe(encontro([serpente, M.criarMarcador({ nome: "Ana", id: "m1" })]));
  for (const [nome, novo, visao] of [["criatura da 2.5.2", novo252, "nome"], ["criatura do Afty", novoAfty, "nome"], ["personagem", novoPersonagem, null]]) {
    const pronto = novo("tk");
    const m = R(parado, { tipo: "LIGAR_FICHA", id: "tk", ...pronto });
    const c = de(m, "tk");
    t(`${nome}: fica o id, o lado e a arte, e vêm o nome e o tipo da ficha`, [c.id, c.flags, c.arte, c.nome, c.tipo], ["tk", serpente.flags, { midia: SHA }, pronto.combatente.nome, pronto.combatente.tipo]);
    t(`${nome}: a visão do token não muda (o que aparecia segue aparecendo)`, c.visao, visao);
    t(`${nome}: sem rolagem, a iniciativa é a da ficha`, c.iniciativa, pronto.combatente.iniciativa);
    t(`${nome}: a Vida é a da ficha, e a do marcador sai`, [Object.hasOwn(c, "vida"), M.estadoDoCombatente(c, m.sessoes)], [false, M.estadoDoCombatente(pronto.combatente, { heroi: pronto.sessao })]);
    t(`${nome}: a releitura devolve o mesmo combatente`, isDeepStrictEqual(releitura(m.encontro).combatentes.find((x) => x.id === "tk"), semIndefinido(c)), true);
    t(`${nome}: ninguém entra nem sai`, m.encontro.combatentes.map((x) => x.id).sort(), ["m1", "tk"]);
  }
  const oculto = mundoDe(encontro([{ ...serpente, visao: "oculta" }]));
  t("o token Oculto continua Oculto", de(R(oculto, { tipo: "LIGAR_FICHA", id: "tk", ...novo252("tk") }), "tk").visao, "oculta");
  const aVista = mundoDe(encontro([{ ...serpente, visao: "aberta" }]));
  t("a criatura, que nasceria Oculta, não some do token à vista", de(R(aVista, { tipo: "LIGAR_FICHA", id: "tk", ...novoAfty("tk") }), "tk").visao, "aberta");

  const rolado = mundoDe(encontro([{ ...serpente, iniciativa: { rolagem: 14, mod: 1, total: 15, manual: false } }]));
  t("no planejamento a iniciativa rolada fica, com o modificador da ficha", de(R(rolado, { tipo: "LIGAR_FICHA", id: "tk", ...novo252("tk") }), "tk").iniciativa, { rolagem: 14, mod: 3, total: 15, manual: false });

  const comHeroi = R(parado, { tipo: "LIGAR_FICHA", id: "tk", ...novoPersonagem("tk") });
  t("a mesma ficha de personagem não entra duas vezes", R(comHeroi, { tipo: "LIGAR_FICHA", id: "m1", ...novoPersonagem("m1") }) === comHeroi, true);
  t("só o marcador recebe ficha, e quem não existe não muda nada", [R(comHeroi, { tipo: "LIGAR_FICHA", id: "tk", ...novo252("tk") }) === comHeroi, R(parado, { tipo: "LIGAR_FICHA", id: "zz", ...novo252("zz") }) === parado], [true, true]);
}
{
  const base = R(R(mundoDe(encontro([serpente])), { tipo: "ADICIONAR", ...novo252("g1") }), { tipo: "ADICIONAR", ...novo252("g2") });
  const m = R(base, { tipo: "LIGAR_FICHA", id: "tk", ...novo252("tk") });
  t("a cópia nova vira a #3, e as que estavam na mesa não trocam de número", ["g1", "g2", "tk"].map((id) => de(m, id).nome), ["Goblin #1", "Goblin #2", "Goblin #3"]);
}

/* ============================================================ */
/* 3. Com a luta ativa                                           */
/* ============================================================ */
const ini = (total, manual = true) => ({ rolagem: manual ? 0 : total, mod: 0, total, manual });
const mesa = [
  { ...M.criarMarcador({ nome: "Ana", id: "ana" }), iniciativa: ini(20) },
  { ...serpente, iniciativa: ini(15) },
  { ...M.criarMarcador({ nome: "Bia", id: "bia" }), iniciativa: ini(10) },
];
const luta = (vezes = 0, combatentes = mesa) => {
  let m = R(mundoDe(encontro(combatentes)), { tipo: "COMECAR" });
  for (let i = 0; i < vezes; i++) m = R(m, { tipo: "PROXIMO_TURNO" });
  return m;
};
const ordem = (m) => ordenarPorIniciativa(m.encontro.combatentes).map((c) => c.id);
const momento = (m) => [m.encontro.status, m.encontro.rodada, m.encontro.ativoId];
for (const [nome, novo] of [["2.5.2", novo252], ["Afty", novoAfty], ["personagem", novoPersonagem]]) {
  for (const vezes of [0, 1, 2]) {
    const antes = luta(vezes);
    const m = R(antes, { tipo: "LIGAR_FICHA", id: "tk", ...novo("tk") });
    const derivados = M.derivarEncontro({ encontro: m.encontro, sessoes: m.sessoes, fichas: { heroi } }).mapa;
    t(`${nome}, turno ${vezes}: a ordem, a rodada e a vez não mudam`, [ordem(m), momento(m)], [["ana", "tk", "bia"], momento(antes)]);
    t(`${nome}, turno ${vezes}: o Próximo Turno vai para quem iria`, momento(R(m, { tipo: "PROXIMO_TURNO", derivados })), momento(R(antes, { tipo: "PROXIMO_TURNO" })));
  }
}
{
  /* O Desfazer do dano no marcador media a Vida dele: depois da troca não há o que desfazer, e nada cai na sessão nova. */
  const mestre = { conta: null, papel: "mestre" };
  const ferido = O.operar(luta(), { tipo: "dano", alvo: "tk", autor: mestre, entrada: { valor: 5 } });
  t("a pilha do Mestre tinha o dano do marcador", [ferido.ok, O.ultimaDesfazivel(ferido.mundo, mestre)?.alvo], [true, "tk"]);
  const m = R(ferido.mundo, { tipo: "LIGAR_FICHA", id: "tk", ...novoAfty("tk") });
  const r = O.desfazer(m, { alvo: "tk", operacaoId: ferido.operacao.id }, mestre);
  t("ligada a ficha, o Desfazer do dano antigo é recusado e a sessão fica como nasceu", [O.ultimaDesfazivel(m, mestre), r.ok, r.mundo === m, Object.hasOwn(de(m, "tk").sessao, "pv")], [null, false, true, false]);
  const outro = O.operar(ferido.mundo, { tipo: "dano", alvo: "tk", autor: mestre, entrada: { valor: 1 } });
  t("o Voltar Turno continua valendo depois da troca", podeVoltarTurno(R(luta(1), { tipo: "LIGAR_FICHA", id: "tk", ...novoAfty("tk") })).pode, true);
  t("a pilha dos outros fica", (() => {
    const b = O.operar(R(outro.mundo, { tipo: "ADICIONAR", combatente: M.criarMarcador({ nome: "Alvo", id: "alvo", pvMax: 9 }) }), { tipo: "dano", alvo: "alvo", autor: mestre, entrada: { valor: 2 } });
    return R(b.mundo, { tipo: "LIGAR_FICHA", id: "tk", ...novoAfty("tk") }).encontro.pilhaDoMestre.map((x) => x.alvo);
  })(), ["alvo"]);
}

/* ============================================================ */
/* 4. O personagem que já está no Encontro                       */
/* ============================================================ */
const daSala = (extra = {}) => ({ ...M.criarPersonagem({ id: "yuji", name: "Yuji" }, { chave: "sala", id: "yuji", dono: { conta: "conta-do-jogador", papel: "jogador" } }), ...extra });
const ligar = (m) => R(m, { tipo: "LIGAR_PERSONAGEM", id: "tk", personagemId: "yuji" });
{
  const m = ligar(mundoDe(encontro([serpente, daSala()])));
  t("o marcador sai, e o personagem fica com o id, o dono, o nome e a arte do token", m.encontro.combatentes.map((c) => [c.id, c.dono.conta, c.nome, c.arte]), [["yuji", "conta-do-jogador", "Yuji", { midia: SHA }]]);
  t("no planejamento ele não herda a iniciativa: o Começar rola a dele", de(ligar(mundoDe(encontro([{ ...serpente, iniciativa: ini(15) }, daSala()]))), "yuji").iniciativa.total, 0);
  t("a imagem redonda do marcador não pega o formato livre que o personagem tinha", de(ligar(mundoDe(encontro([serpente, daSala({ arte: { forma: "livre" } })]))), "yuji").arte, { midia: SHA });
  t("marcador sem arte deixa a do personagem", de(ligar(mundoDe(encontro([M.criarMarcador({ nome: "X", id: "tk" }), daSala({ arte: { forma: "livre" } })]))), "yuji").arte, { forma: "livre" });
  const m0 = mundoDe(encontro([serpente, novo252("g1").combatente, daSala()]));
  t("só vale de um marcador para um personagem", [["tk", "g1"], ["g1", "yuji"], ["tk", "zz"], ["yuji", "tk"]].map(([id, personagemId]) => R(m0, { tipo: "LIGAR_PERSONAGEM", id, personagemId }) === m0), [true, true, true, true]);
}
{
  const comYuji = (extra) => [...mesa, daSala(extra)];
  for (const vezes of [0, 1, 2]) {
    /* Com iniciativa própria (12, entre a do token e a da Bia). */
    const m = ligar(luta(vezes, comYuji({ iniciativa: ini(12) })));
    t(`com iniciativa própria, turno ${vezes}: ele fica no lugar dele, e a vez nunca fica vazia`, [ordem(m), m.encontro.rodada, m.encontro.ativoId], [["ana", "yuji", "bia"], 1, ["ana", "yuji", "yuji"][vezes]]);
    /* Entrou no meio da luta, sem iniciativa: assume a do token. */
    const semNada = R(luta(vezes), { tipo: "ADICIONAR", combatente: daSala() });
    const h = ligar(semNada);
    t(`sem iniciativa, turno ${vezes}: ele herda o lugar do token na ordem, e a vez`, [ordem(h), h.encontro.rodada, h.encontro.ativoId], [["ana", "yuji", "bia"], 1, ["ana", "yuji", "bia"][vezes]]);
  }
  const fora = ligar(R(luta(1), { tipo: "ADICIONAR", combatente: daSala({ flags: { abatido: false, foraDaOrdem: true, lado: "jogador" } }) }));
  t("quem está Fora da Ordem não recebe a vez do token: ela passa adiante", fora.encontro.ativoId, "bia");
  /* A última virada fala do token que saiu da luta: o Voltar Turno fica indisponível até o próximo Próximo Turno, como no Remover. */
  const passou = ligar(luta(1, comYuji({ iniciativa: ini(12) })));
  t("o Voltar Turno não leva a vez para o token que saiu", [podeVoltarTurno(passou), R(passou, { tipo: "VOLTAR_TURNO" }).encontro.ativoId], [{ pode: false, erro: "Turno Mudou" }, "yuji"]);
  t("nem quando a vez já era do seguinte", podeVoltarTurno(ligar(luta(2, comYuji({ iniciativa: ini(3) })))), { pode: false, erro: "Combatente Ausente" });
  const seguinte = R(passou, { tipo: "PROXIMO_TURNO", derivados: {} });
  t("e vale de novo no turno seguinte", [seguinte.encontro.ativoId, R(seguinte, { tipo: "VOLTAR_TURNO" }).encontro.ativoId], ["bia", "yuji"]);
}

/* ============================================================ */
/* 5. As telas                                                   */
/* ============================================================ */
{
  const ler = (arq) => readFileSync(new URL(arq, E), "utf8").replaceAll("\r", "");
  const item = ler("vtt/menu/item-ligar-ficha.js");
  t("o item do menu é do Mestre, só no token sem ficha e só quando a tela sabe ligar", [/papeis: \["mestre"\]/.test(item), /aoLigarFicha === "function" && ctx\.combatente\?\.tipo === "marcador"/.test(item), ler("vtt/menu/itens.js").includes('import "./item-ligar-ficha.js";')], [true, true, true]);
  const tela = ler("telas/EncontroTela.jsx");
  t("o Finalizado, quem só lê e a Sala do modelo 1 não ligam ficha", tela.includes("encontro && !finalizado && !soLeitura && (!sala || sala.modelo2) ? setLigando : null"), true);
  t("a tela com mapa usa as ações que cuidam do token", tela.includes("acoes: acoesComMapa(comAliado.acoes, base.encontro)"), true);
}

if (bad.length) { console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`); for (const b of bad) console.log("  - " + b); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

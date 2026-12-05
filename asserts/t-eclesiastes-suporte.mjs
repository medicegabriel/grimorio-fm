/* O Suporte do Eclesiastes (P1, 2026-11-28): o catálogo do rework, o filtro de edição
   nos dois sentidos, as Bases automáticas e as Aptidões do nível 2, a marca ✦, os
   requisitos novos (modificador, talento, Guerra, equivalentes e `dispensadoEm`), a
   cura de toque, a Purificação e os passivos com canal.
   Fonte: C:/Projetos/Grimorio/Rework Suporte.md, SHA-256
   7e2330786df45e605bdc241ba9a524030b02b9ac0345157be974d14dd104e118.
   P4 e P6 acrescentam aqui a Inspiração e a perícia Guerra. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const R = new URL("../src/systems/afty/", import.meta.url).href;
const E = new URL("../src/systems/eclesiastes/", import.meta.url).href;
// O derive PRIMEIRO, por causa do ciclo do afty-combate (asserts/LEIA.md).
const { deriveAfty } = await import(R + "afty-derive.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const H = await import(R + "afty-habilidades.js");
const { getHabilidadeApice, avaliarAcessoAltoNivel, avaliarRequisitoAltoNivel } = await import(R + "afty-alto-nivel.js");
const { addonsDaFicha } = await import(R + "afty-addons-compostos.js");
const { prepararFichaEclesiastes, habilidadeValeNaFicha, vetaOpcaoEclesiastes } = await import(E + "regras.js");
const { GUERRA_NATIVA } = await import(E + "pacotes-nativos.js");
const { SUPORTE_ECLESIASTES, TALENTO_FEITICO_RAPIDO_ECL, MARCA_AMALDICOADA } = await import(E + "suporte/catalogo.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ficha = (sistema, nd, { ecl = true, origem = "inato", tipo = "combatente", especs = null, ...extra } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core = { ...c.core, nd, nivel: nd, tipo, origem: { id: origem } };
  c.especializacoes = especs ?? [{ id: "suporte", nivel: nd }];
  c.attrMethod = "fixos";
  c.attributes = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 14, presenca: 16, sabedoria: 12 };
  Object.assign(c, extra);
  return ecl ? prepararFichaEclesiastes(c) : c;
};
// O valor que o Motor aplicou de uma fonte num canal (a mesma lista do hover de fontes).
const aplicado = (d, origem, canal) => (d.efeitos?.detalhes ?? [])
  .filter((e) => e.origem === origem && e.canal === canal)
  .reduce((s, e) => s + (Number(e.valor) || 0), 0);
const doSuporte = (lista) => lista.filter((id) => H.getHabilidade(id)?.especializacaoId === "suporte");

/* ============================================================ */
/* 1. O CATÁLOGO: 64 verbetes, sem a Intervenção                 */
/* ============================================================ */
// Só o Suporte: o Conjurador do Eclesiastes (2026-11-29, autor consultado) também tem `edicao`.
const ECL = H.AFTY_HABILIDADES.filter((h) => h.edicao === "eclesiastes" && h.especializacaoId === "suporte");
t("64 verbetes no catálogo de Habilidades", [SUPORTE_ECLESIASTES.length, ECL.length], [64, 64]);
t("todos são do Suporte, com id sup_ecl_", ECL.every((h) => h.especializacaoId === "suporte" && /^sup_ecl_[a-z_]+$/.test(h.id)), true);
t("as quatro Bases nos níveis 1, 5, 13 e 20, automáticas",
  ECL.filter((h) => h.tipo === "base").map((h) => [h.id, h.nivel, !!h.automatica]),
  [["sup_ecl_suporte_em_combate", 1, true], ["sup_ecl_inspiracao", 5, true],
    ["sup_ecl_inspiracao_de_batalha", 13, true], ["sup_ecl_inspiracao_poderosa", 20, true]]);
t("Nenhuma escolha no nível 1, 11 na faixa 2 e 14, 14, 13 e 8 nas demais",
  [1, 2, 5, 9, 13, 17].map((n) => ECL.filter((h) => h.tipo === "nivel" && h.nivel === n).length), [0, 11, 14, 14, 13, 8]);
for (const sistema of ["player", "afty"]) {
  const habilidade = "sup_ecl_expandir_repertorio";
  const escolha = "sup_ecl_repertorio_medicina";
  const fichaSalva = (nivel) => {
    const f = ficha(sistema, nivel, { habilidades: [habilidade] });
    f.escolhasHabilidade = { [habilidade]: [escolha] };
    return f;
  };
  const antes = deriveAfty(fichaSalva(1));
  const depois = deriveAfty(fichaSalva(2));
  t(`[${sistema}] Poder gravado pede nível 2 e volta com a opção de Perícia original`,
    [antes.habilidades.inacessiveis.includes(habilidade), depois.habilidades.efetivas.includes(habilidade),
      depois.habilidades.escolhas.mapa[habilidade]], [true, true, [escolha]]);
}
t("a Intervenção ficou fora", ECL.some((h) => /intervencao/.test(h.id)), false);
t("nove com a marca ✦, a Inspiração Poderosa sem ela",
  [ECL.filter((h) => h.amaldicoada).length, !!H.getHabilidade("sup_ecl_inspiracao_poderosa").amaldicoada], [9, false]);
t("o nome vai sem a marca", ECL.some((h) => h.nome.includes(MARCA_AMALDICOADA.simbolo)), false);
t("Conhecimento de Feitiçaria repete sem teto", H.getHabilidade("sup_ecl_conhecimento_de_feiticaria").maxVezes, "livre");
t("o catálogo continua válido", H.validarCatalogoHabilidades(), []);
t("sem travessão U+2014 no catálogo", JSON.stringify(SUPORTE_ECLESIASTES).includes("\u2014"), false);
t("Suporte em Combate traz o texto novo do plano",
  H.getHabilidade("sup_ecl_suporte_em_combate").descricao.split("\n\n").map((p) => p.slice(0, 40)),
  ["Você pode usar Apoiar como ação bônus. A", "Você pode, como uma ação bônus, curar um"]);
t("Negação Crítica com reação e 6 PE", H.getHabilidade("sup_ecl_negacao_critica").descricao.startsWith("Como uma reação, por 6 PE,"), true);

/* ============================================================ */
/* 2. O FILTRO NOS DOIS SENTIDOS                                 */
/* ============================================================ */
const jogEcl = ficha("player", 20);
const jogLivro = ficha("player", 20, { ecl: false });
const idsDosGrupos = (c) => H.gruposDeHabilidade("suporte", c).flatMap((g) => g.habilidades.map((h) => h.id));
t("Eclesiastes só vê sup_ecl_", idsDosGrupos(jogEcl).every((id) => id.startsWith("sup_ecl_")), true);
t("e vê os 64", idsDosGrupos(jogEcl).length, 64);
t("a ficha de fora não vê nenhum sup_ecl_", idsDosGrupos(jogLivro).some((id) => id.startsWith("sup_ecl_")), false);
t("sem ficha, a lista é a de fora da edição", idsDosGrupos(null).some((id) => id.startsWith("sup_ecl_")), false);
t("a lista de fora não mudou de tamanho",
  idsDosGrupos(jogLivro).length, H.habilidadesDaEspecializacao("suporte").filter((h) => !h.edicao).length);
t("predicado: Suporte do livro fora do Eclesiastes, rework fora das outras",
  [habilidadeValeNaFicha(H.getHabilidade("sup_mobilidade_avancada"), jogEcl),
    habilidadeValeNaFicha(H.getHabilidade("sup_ecl_mobilidade_avancada"), jogLivro),
    habilidadeValeNaFicha(H.getHabilidade("cmb_artes_do_combate"), jogEcl),
    habilidadeValeNaFicha({ id: "x", especializacaoId: "suporte", addonId: "pacote" }, jogEcl)],
  [false, false, true, true]);

const pegas = ["sup_mobilidade_avancada", "sup_ecl_mobilidade_avancada"];
const dEcl = deriveAfty(ficha("player", 5, { habilidades: pegas }));
const dLivro = deriveAfty(ficha("player", 5, { ecl: false, habilidades: pegas }));
t("a pega do livro é inacessível no Eclesiastes", dEcl.habilidades.inacessiveis, ["sup_mobilidade_avancada"]);
t("e a do rework é inacessível fora dele", dLivro.habilidades.inacessiveis, ["sup_ecl_mobilidade_avancada"]);

// A Alma Livre é da Criatura (fora do jogador), e pede Nível 10.
const almaLivre = (ecl, escolhida) => deriveAfty(ficha("afty", 10, {
  ecl, especs: [{ id: "lutador", nivel: 10 }],
  talentos: ["tal_alma_livre"], escolhasTalento: { tal_alma_livre: ["tal_alma_livre_esp_suporte"] },
  habilidades: [escolhida],
}));
const alEclBoa = almaLivre(true, "sup_ecl_mobilidade_avancada");
const alEclRuim = almaLivre(true, "sup_mobilidade_avancada");
const alLivroBoa = almaLivre(false, "sup_mobilidade_avancada");
const alLivroRuim = almaLivre(false, "sup_ecl_mobilidade_avancada");
t("Alma Livre no Eclesiastes pega o rework",
  [alEclBoa.habilidades.almaLivre?.habilidadeId, alEclBoa.habilidades.inacessiveis], ["sup_ecl_mobilidade_avancada", []]);
t("e a pega do livro não ocupa a vaga dela",
  [alEclRuim.habilidades.almaLivre?.habilidadeId, alEclRuim.habilidades.inacessiveis], [null, ["sup_mobilidade_avancada"]]);
t("Alma Livre fora do Eclesiastes pega o livro",
  [alLivroBoa.habilidades.almaLivre?.habilidadeId, alLivroBoa.habilidades.inacessiveis], ["sup_mobilidade_avancada", []]);
t("e o rework não ocupa a vaga dela",
  [alLivroRuim.habilidades.almaLivre?.habilidadeId, alLivroRuim.habilidades.inacessiveis], [null, ["sup_ecl_mobilidade_avancada"]]);
t("o grupo da Alma Livre segue a edição",
  [idsDosGrupos(ficha("afty", 10, { especs: [{ id: "lutador", nivel: 10 }] })).every((id) => id.startsWith("sup_ecl_")),
    idsDosGrupos(ficha("afty", 10, { ecl: false, especs: [{ id: "lutador", nivel: 10 }] })).some((id) => id.startsWith("sup_ecl_"))],
  [true, false]);

/* ============================================================ */
/* 3. AS BASES E AS APTIDÕES DO NÍVEL 2                          */
/* ============================================================ */
const BASES_POR_NIVEL = {
  1: ["sup_ecl_suporte_em_combate"],
  2: ["sup_ecl_suporte_em_combate"],
  5: ["sup_ecl_suporte_em_combate", "sup_ecl_inspiracao"],
  13: ["sup_ecl_suporte_em_combate", "sup_ecl_inspiracao", "sup_ecl_inspiracao_de_batalha"],
  20: ["sup_ecl_suporte_em_combate", "sup_ecl_inspiracao", "sup_ecl_inspiracao_de_batalha", "sup_ecl_inspiracao_poderosa"],
};
const APTIDOES_ER = ["energia_reversa", "liberacao_de_energia_reversa"];
for (const sistema of ["afty", "player"]) {
  for (const [nivel, esperadas] of Object.entries(BASES_POR_NIVEL)) {
    const d = deriveAfty(ficha(sistema, Number(nivel)));
    t(`[${sistema}] Suporte ${nivel}: as Bases do rework`, doSuporte(d.habilidades.concedidas), esperadas);
    t(`[${sistema}] Suporte ${nivel}: Energia Reversa só a partir do 2`,
      APTIDOES_ER.every((id) => (d.aptidoesEscolhidas ?? []).includes(id)), Number(nivel) >= 2);
    t(`[${sistema}] Suporte ${nivel}: as Bases não gastam vaga`, d.habilidades.gastos, 0);
  }
  const fora = deriveAfty(ficha(sistema, 20, { ecl: false }));
  t(`[${sistema}] fora do Eclesiastes nenhuma Base do rework`, doSuporte(fora.habilidades.concedidas).some((id) => id.startsWith("sup_ecl_")), false);
}
t("o Personagem de fora segue com as Bases do livro",
  doSuporte(deriveAfty(ficha("player", 5, { ecl: false })).habilidades.concedidas),
  ["sup_suporte_em_combate", "sup_presenca_inspiradora", "sup_versatilidade"]);
t("concessão sem ficha segue a de fora da edição",
  H.habilidadesConcedidasPelasEspecializacoes([{ id: "suporte", nivel: 20 }], "afty"),
  ["sup_suporte_em_combate", "sup_energia_reversa", "sup_liberacao_de_energia_reversa"]);
t("concedeAptidao em lista lê o nível mínimo",
  [H.aptidoesConcedidasPelasHabilidades(["sup_ecl_suporte_em_combate"], { suporte: 1 }),
    H.aptidoesConcedidasPelasHabilidades(["sup_ecl_suporte_em_combate"], { suporte: 2 }),
    H.aptidoesConcedidasPelasHabilidades(["sup_ecl_suporte_em_combate"]),
    H.aptidoesConcedidasPelasHabilidades(["sup_energia_reversa"])],
  [[], APTIDOES_ER, [], ["energia_reversa"]]);
// A trava de sempre continua por cima: sem energia, nenhuma Aptidão.
const restr = deriveAfty(ficha("player", 5, { origem: "restringido", tipo: "restringido" }));
t("Restringido do Eclesiastes recebe as Bases e nenhuma Aptidão",
  [restr.semEnergia, doSuporte(restr.habilidades.concedidas), APTIDOES_ER.some((id) => (restr.aptidoesEscolhidas ?? []).includes(id))],
  [true, BASES_POR_NIVEL[5], false]);
t("Restringido 20 recebe a Inspiração Poderosa",
  doSuporte(deriveAfty(ficha("player", 20, { origem: "restringido", tipo: "restringido" })).habilidades.concedidas), BASES_POR_NIVEL[20]);

/* ============================================================ */
/* 4. A MARCA ✦ NA ORIGEM RESTRINGIDO                            */
/* ============================================================ */
const comunhao = H.getHabilidade("sup_ecl_comunhao_vital");
const ctxBase = { niveisPorEspec: { suporte: 5 }, escolhidas: [] };
t("✦ trava quem é sem energia", H.avaliarAcessoHabilidade(comunhao, { ...ctxBase, semEnergia: true }).ok, false);
t("e diz o motivo", H.avaliarAcessoHabilidade(comunhao, { ...ctxBase, semEnergia: true }).extras.map((e) => e.label), ["Exclusivamente Amaldiçoada"]);
t("e não trava quem tem energia", H.avaliarAcessoHabilidade(comunhao, ctxBase).ok, true);
t("sem marca, sem trava", H.avaliarAcessoHabilidade(H.getHabilidade("sup_ecl_resoluto"), { ...ctxBase, semEnergia: true }).ok, true);
const dRestr = deriveAfty(ficha("player", 5, { origem: "restringido", tipo: "restringido", habilidades: ["sup_ecl_comunhao_vital", "sup_ecl_resoluto"] }));
const dInato = deriveAfty(ficha("player", 5, { habilidades: ["sup_ecl_comunhao_vital", "sup_ecl_resoluto"] }));
t("no derive a pega ✦ do Restringido é inacessível", dRestr.habilidades.inacessiveis, ["sup_ecl_comunhao_vital"]);
t("e a do Inato não", dInato.habilidades.inacessiveis, []);
const poderesRestr = ["sup_ecl_purificacao_da_alma", "sup_ecl_conviccao_heroica",
  "sup_ecl_inspiracao_invencivel", "sup_ecl_inspiracao_antifeiticaria"];
const restr20 = deriveAfty(ficha("player", 20, { origem: "restringido", tipo: "restringido", habilidades: poderesRestr }));
t("Restringido pode aprender os três poderes e a Purificação fica inacessível",
  restr20.habilidades.inacessiveis, ["sup_ecl_purificacao_da_alma"]);
t("Suporte em Combate ainda não concede Aptidões ao Restringido no nível 20",
  APTIDOES_ER.filter((id) => restr20.aptidoesEscolhidas.includes(id)), []);

/* ============================================================ */
/* 5. CONHECIMENTO DE FEITIÇARIA PEGO DUAS VEZES                 */
/* ============================================================ */
const CONH = "sup_ecl_conhecimento_de_feiticaria";
const dConh = (n) => deriveAfty(ficha("player", 5, { habilidades: Array(n).fill(CONH) }));
t("uma pega, duas vagas de Feitiço", aplicado(dConh(1), CONH, "vagasFeitico"), 2);
t("duas pegas, quatro vagas", aplicado(dConh(2), CONH, "vagasFeitico"), 4);
t("e as duas pegas gastam duas vagas", [dConh(2).habilidades.vezes[CONH], dConh(2).habilidades.gastos], [2, 2]);
// A vaga chega ao contador que os Feitiços do Eclesiastes gastam, nos dois sistemas.
for (const sistema of ["afty", "player"]) {
  const total = (n) => deriveAfty(ficha(sistema, 5, { habilidades: Array(n).fill(CONH) })).orcamentoHabilidades.total;
  t(`[${sistema}] o contador de Feitiços sobe 2 e 4`, [total(1) - total(0), total(2) - total(0)], [2, 4]);
}

/* ============================================================ */
/* 6. OS REQUISITOS NOVOS                                        */
/* ============================================================ */
const reqMod = { tipo: "modificador", attr: "inteligencia", valor: 1 };
t("modificador: Inteligência 12 tem +1", H.avaliarRequisitoHabilidade(reqMod, { attrEff: { inteligencia: 12 } }), { ok: true, verificavel: true, label: "Mod. Inteligência +1" });
t("modificador: Inteligência 11 tem +0", H.avaliarRequisitoHabilidade(reqMod, { attrEff: { inteligencia: 11 } }).ok, false);
t("modificador sem atributos na mão exibe e não trava", H.avaliarRequisitoHabilidade(reqMod, {}), { ok: true, verificavel: false, label: "Mod. Inteligência +1" });
t("Estrategista pede Mod. Inteligência +1 e Guerra",
  H.getHabilidade("sup_ecl_estrategista").requisitos.map((r) => H.avaliarRequisitoHabilidade(r, {}).label),
  ["Mod. Inteligência +1", "Treinado em Guerra"]);
t("Feitiçaria Performática pede Mod. Presença +1 e Performance",
  H.getHabilidade("sup_ecl_feiticaria_performatica").requisitos.map((r) => H.avaliarRequisitoHabilidade(r, {}).label),
  ["Mod. Presença +1", "Treinado em Performance"]);

const reqTal = H.getHabilidade("sup_ecl_punicao_amaldicoada").requisitos[0];
t("Punição pede o Talento Feitiço Rápido do pacote nativo",
  [reqTal.tipo, reqTal.id, TALENTO_FEITICO_RAPIDO_ECL], ["talento", `${GUERRA_NATIVA.id}:tal_feitico_rapido`, `${GUERRA_NATIVA.id}:tal_feitico_rapido`]);
t("talento: com e sem o Talento",
  [H.avaliarRequisitoHabilidade(reqTal, { talentos: [TALENTO_FEITICO_RAPIDO_ECL] }).ok, H.avaliarRequisitoHabilidade(reqTal, { talentos: [] }).ok],
  [true, false]);
t("talento sem a lista na mão exibe e não trava", H.avaliarRequisitoHabilidade(reqTal, {}), { ok: true, verificavel: false, label: "Feitiço Rápido" });

/* A Guerra (P6): sem o mapa de proficiência o avaliador exibe e não trava, com o mapa
   trava quem não é treinado nela. */
const reqGuerra = H.getHabilidade("sup_ecl_xadrez_de_batalha").requisitos[0];
t("Guerra sem mapa: exibe e não trava", H.avaliarRequisitoHabilidade(reqGuerra, {}), { ok: true, verificavel: false, label: "Treinado em Guerra" });
t("Guerra com mapa e sem treino: trava", H.avaliarRequisitoHabilidade(reqGuerra, { periciaProf: { atletismo: "treinado" } }).ok, false);
t("Guerra treinada passa", H.avaliarRequisitoHabilidade(reqGuerra, { periciaProf: { guerra: "treinado" } }).ok, true);
t("Líder Enérgico sem requisito", H.getHabilidade("sup_ecl_lider_energico").requisitos, []);
const reqFort = H.getHabilidade("sup_ecl_fisico_controlado").requisitos[0];
t("Físico Controlado pede Fortitude treinada",
  [H.avaliarRequisitoHabilidade(reqFort, { resistenciaProf: { fortitude: "treinado" } }).ok, H.avaliarRequisitoHabilidade(reqFort, { resistenciaProf: {} }).ok],
  [true, false]);
t("requisito de habilidade aponta para sup_ecl_",
  H.getHabilidade("sup_ecl_inspirar_gloria").requisitos, [{ tipo: "habilidade", id: "sup_ecl_inspirar_confianca" }]);
t("a Base concedida conta para requisito",
  deriveAfty(ficha("player", 5, { habilidades: ["sup_ecl_inspiracao_marcial"] })).habilidades.inacessiveis, []);
t("equivalentes no requisito de habilidade",
  H.avaliarRequisitoHabilidade({ tipo: "habilidade", id: "sup_purificacao_da_alma", equivalentes: ["sup_ecl_purificacao_da_alma"] },
    { escolhidas: ["sup_ecl_purificacao_da_alma"] }).ok, true);

// A Ápice Maré da Vida: a Purificação do rework atende, e a Intervenção é dispensada no Eclesiastes.
const mare = getHabilidadeApice("api_mare_da_vida");
const ctxMare = { nd: 30, niveisPorEspec: { suporte: 20 }, habilidades: ["sup_ecl_purificacao_da_alma"] };
t("Maré da Vida no Eclesiastes sem a Intervenção", avaliarAcessoAltoNivel(mare, { ...ctxMare, edicao: "eclesiastes" }).ok, true);
t("fora dele a Intervenção continua exigida", avaliarAcessoAltoNivel(mare, ctxMare).ok, false);
t("o requisito dispensado some da lista",
  avaliarRequisitoAltoNivel(mare.requisitos[1], { edicao: "eclesiastes" }), { ok: true, verificavel: true, label: null });
t("e o livro segue igual",
  avaliarAcessoAltoNivel(mare, { nd: 30, niveisPorEspec: { suporte: 20 }, habilidades: ["sup_intervencao", "sup_purificacao_da_alma"] }).ok, true);

/* ============================================================ */
/* 7. O FEITIÇO RÁPIDO                                           */
/* ============================================================ */
const nativo = addonsDaFicha(jogEcl).find((p) => p.id === GUERRA_NATIVA.id);
const talento = nativo.acrescenta.talentos.find((x) => x.id === "tal_feitico_rapido");
t("o Talento entra pelo pacote nativo, de nível 5", [talento?.nome, talento?.requisitos], ["Feitiço Rápido", [{ tipo: "nd", valor: 5 }]]);
t("com o custo fixo de 10 PE", talento?.descricao.includes("gastar 10 PE"), true);
const dTal = deriveAfty(ficha("player", 5, { talentos: [TALENTO_FEITICO_RAPIDO_ECL] }));
t("a ficha do Eclesiastes pega o Talento", [dTal.talentos.escolhidas.includes(TALENTO_FEITICO_RAPIDO_ECL), dTal.talentos.inacessiveis], [true, []]);
t("e a Punição destrava no criador",
  H.avaliarAcessoHabilidade(H.getHabilidade("sup_ecl_punicao_amaldicoada"), { niveisPorEspec: { suporte: 5 }, talentos: dTal.talentos.escolhidas }).ok, true);
const fundamento = (ecl) => deriveAfty(ficha("player", 6, {
  ecl, especs: [{ id: "conjurador", nivel: 6 }], habilidades: ["cnj_dominio_dos_fundamentos"],
  escolhasHabilidade: { cnj_dominio_dos_fundamentos: ["cnj_fundamento_feitico_rapido"] },
})).habilidades.escolhas.mapa.cnj_dominio_dos_fundamentos;
t("a opção do Conjurador some no Eclesiastes", fundamento(true), []);
t("e continua fora dele", fundamento(false), ["cnj_fundamento_feitico_rapido"]);
t("o veto só pega essa opção",
  [vetaOpcaoEclesiastes(jogEcl, "cnj_fundamento_feitico_rapido"), vetaOpcaoEclesiastes(jogLivro, "cnj_fundamento_feitico_rapido"),
    vetaOpcaoEclesiastes(jogEcl, "cnj_fundamento_feitico_preciso")], [true, false, false]);

/* ============================================================ */
/* 8. A CURA DE TOQUE E A PURIFICAÇÃO                            */
/* ============================================================ */
const linhaCura = (d) => d.cura.linhas.find((l) => l.id === "cura_suporte_em_combate");
for (const sistema of ["afty", "player"]) {
  for (const nivel of [1, 4, 8, 12, 16]) {
    const nova = linhaCura(deriveAfty(ficha(sistema, nivel)));
    const livro = linhaCura(deriveAfty(ficha(sistema, nivel, { ecl: false, habilidades: ["sup_suporte_em_combate"] })));
    t(`[${sistema}] cura de toque no Suporte ${nivel}`, [nova?.dados, nova?.dado, nova?.usos, nova?.alcance],
      [livro?.dados, livro?.dado, livro?.usos, "Toque"]);
    /* O fixo só na Criatura: no Personagem do livro toda Base chega, e a Medicina
       Infalível (Base do 10) soma o BT em toda cura. O rework não a tem. */
    if (sistema === "afty") t(`[afty] fixo da cura de toque no Suporte ${nivel}`, nova?.fixo, livro?.fixo);
    else t(`[player] fixo da cura de toque no Suporte ${nivel} é só o modificador`, nova?.fixo, 3);
  }
}
t("a escada 2d6, 2d12, 3d12, 6d8 e 6d10",
  [1, 4, 8, 12, 16].map((n) => `${linhaCura(deriveAfty(ficha("player", n))).dados}${linhaCura(deriveAfty(ficha("player", n))).dado}`),
  ["2d6", "2d12", "3d12", "6d8", "6d10"]);
t("usos e fixo pelo modificador de Presença ou Sabedoria", [linhaCura(deriveAfty(ficha("player", 1))).usos, linhaCura(deriveAfty(ficha("player", 1))).fixo], [3, 3]);
const dPur = deriveAfty(ficha("player", 17, { habilidades: ["sup_ecl_purificacao_da_alma"] }));
const dSemPur = deriveAfty(ficha("player", 17));
t("Purificação soma o BT aos usos da cura de toque",
  [linhaCura(dPur).usos - linhaCura(dSemPur).usos, aplicado(dPur, "sup_ecl_purificacao_da_alma", "curaUsos")], [dPur.maestria, dPur.maestria]);

/* ============================================================ */
/* 9. OS PASSIVOS                                                */
/* ============================================================ */
const passivos = deriveAfty(ficha("player", 13, {
  habilidades: ["sup_ecl_expandir_repertorio", "sup_ecl_mobilidade_avancada", "sup_ecl_otimizacao_de_espaco",
    "sup_ecl_fisico_controlado", "sup_ecl_cura_aperfeicoada", "sup_ecl_lider_energico"],
  escolhasHabilidade: { sup_ecl_expandir_repertorio: ["sup_ecl_repertorio_medicina"], sup_ecl_lider_energico: ["sup_ecl_lider_energico_presenca"] },
  // O Físico Controlado pede Fortitude treinada.
  resistenciasProf: { fortitude: "treinado" },
}));
const bt = passivos.maestria;
t("Expandir Repertório: perícias treinadas igual à metade do BT", aplicado(passivos, "sup_ecl_expandir_repertorio", "vagasPericia"), Math.floor(bt / 2));
t("e +2 na perícia escolhida", aplicado(passivos, "sup_ecl_repertorio_medicina", "bonusPericia"), 2);
t("as 17 opções do rework",
  H.getHabilidade("sup_ecl_expandir_repertorio").escolha.opcoes.map((o) => o.id.replace("sup_ecl_repertorio_", "")),
  ["acrobacia", "atletismo", "enganacao", "feiticaria", "furtividade", "historia", "intimidacao", "intuicao",
    "investigacao", "medicina", "ocultismo", "oficio", "percepcao", "performance", "persuasao", "prestidigitacao", "tecnologia"]);
t("Mobilidade Avançada: +3 de movimento", aplicado(passivos, "sup_ecl_mobilidade_avancada", "movimento"), 3);
t("Otimização de Espaço: espaços igual ao BT", aplicado(passivos, "sup_ecl_otimizacao_de_espaco", "espacosCarga"), bt);
// Presença 16 (+3) no lugar da Constituição 10 (+0), teto de +4: 13 × 3.
t("Físico Controlado: troca a Constituição pela Presença", aplicado(passivos, "sup_ecl_fisico_controlado", "hp"), 13 * 3);
t("Cura Aperfeiçoada: rerrola 1 e 2", aplicado(passivos, "sup_ecl_cura_aperfeicoada", "rerrolaCura"), 2);
t("Líder Enérgico: metade do mod de Presença na Iniciativa", aplicado(passivos, "sup_ecl_lider_energico_presenca", "iniciativa"), 1);
const liderInt = deriveAfty(ficha("player", 13, {
  habilidades: ["sup_ecl_lider_energico"], escolhasHabilidade: { sup_ecl_lider_energico: ["sup_ecl_lider_energico_inteligencia"] },
}));
t("ou metade do mod de Inteligência", aplicado(liderInt, "sup_ecl_lider_energico_inteligencia", "iniciativa"), 1);
t("os passivos não trancam nada", passivos.habilidades.inacessiveis, []);
// A lista final do derive reavalia com a ficha inteira (o mesmo ctx do criador).
const reqNoDerive = deriveAfty(ficha("player", 9, {
  habilidades: ["sup_ecl_fisico_controlado", "sup_ecl_xadrez_de_batalha", "sup_ecl_punicao_amaldicoada"],
}));
t("no derive: sem Fortitude, sem Guerra e sem o Talento, três inacessíveis",
  reqNoDerive.habilidades.inacessiveis, ["sup_ecl_fisico_controlado", "sup_ecl_xadrez_de_batalha", "sup_ecl_punicao_amaldicoada"]);
t("e o Talento destrava a Punição no derive",
  deriveAfty(ficha("player", 9, { habilidades: ["sup_ecl_punicao_amaldicoada"], talentos: [TALENTO_FEITICO_RAPIDO_ECL] })).habilidades.inacessiveis, []);
t("os passivos com efeito no Motor (P1 e P7), e o resto é uso",
  ECL.filter((h) => h.efeitos?.length).map((h) => h.id).sort(),
  ["sup_ecl_armadura_brilhante", "sup_ecl_conhecimento_de_feiticaria", "sup_ecl_cura_aperfeicoada", "sup_ecl_esgrima_amaldicoada",
    "sup_ecl_especializacao_em_armadura", "sup_ecl_expandir_repertorio", "sup_ecl_feiticeiro_branco", "sup_ecl_fisico_controlado",
    "sup_ecl_inspiracao_imponente", "sup_ecl_mente_disciplinada", "sup_ecl_mobilidade_avancada", "sup_ecl_otimizacao_de_espaco",
    "sup_ecl_purificacao_da_alma", "sup_ecl_suporte_em_combate"]);

/* ============================================================ */
/* P4. A INSPIRAÇÃO E OS USOS NA FICHA E NO ENCONTRO             */
/* ============================================================ */
/* Num bloco, para os nomes não colidirem com os do P1 e do P6. */
{
const S4 = await import(R + "ficha/ficha-sessao.js");
const X4 = await import(R + "ficha/ficha-conteudo-suporte-ecl.js");
const { calcularRecebidos } = await import(R + "ficha/ficha-recebidos.js");
const { opcoesDeriveDaSessao } = await import(R + "ficha/ficha-opcoes-derive.js");
const { fontesParaAliados } = await import(R + "ficha/pacotes-familias.js");
const { instanciaDaOpcao } = await import(R + "ficha/pacotes-aliados.js");
const { aplicarEfeitosEmAliado } = await import(R + "ficha/efeito-em-aliado.js");
const { conteudoDaFicha } = await import(R + "ficha/ficha-conteudo.js");
const { usaCuraConteudo } = await import(R + "ficha/ficha-conteudo-uso.js");
const { usaMobilidadeAvancada } = await import(R + "ficha/ficha-conteudo-manobras.js");
const M4 = await import(R + "encontros/modelo.js");
const O4 = await import(R + "encontros/operacoes.js");
const { mundoDe } = await import(R + "encontros/redutor.js");

const sessaoDe = (d) => ({ ...S4.sessaoEmBranco(d), combate: { ativo: true }, rodada: 1, peAtual: d.pe });
const deriveSessao = (f, s) => deriveAfty({ ...f, combate: s.combate, buffsSessao: s.buffs }, opcoesDeriveDaSessao(s));
const comSessao = (f, s) => calcularRecebidos(f, s, deriveSessao).derived;
const per = (d) => d.testes.pericias.find((p) => p.id === "atletismo").bonus;
let op4 = 0;
const p4 = () => ({ opId: `p4-${++op4}` });
const rng20 = () => 0.999;
const inspira = (s, d, extra = {}, grupo = null) =>
  X4.usaInspiracaoEcl(s, d, { degraus: X4.degrausMaxInspiracaoEcl(d), descontarPE: true, ...extra }, p4(), grupo);

/* ---------- custo e degraus por BT ---------- */
for (const [nd, bt, max] of [[5, 3, 1], [13, 5, 3], [20, 6, 4]]) {
  const d = deriveAfty(ficha("player", nd));
  t(`Inspiração no nível ${nd}: BT ${bt} e ${max} degraus`, [d.maestria, X4.degrausMaxInspiracaoEcl(d)], [bt, max]);
  t(`e custa 2 PE mais 2 por degrau (nível ${nd})`, [0, max].map((g) => X4.custoInspiracaoEcl(d, g).valor), [2, 2 + 2 * max]);
}
const d13 = deriveAfty(ficha("player", 13));
t("degrau acima do teto recusa", inspira(sessaoDe(d13), d13, { degraus: 4 }).erro, "Degraus Fora do Limite");
const manual = inspira(sessaoDe(d13), d13, { descontarPE: false });
t("cobrança manual por padrão: não debita e devolve o que falta descontar",
  [manual.aplicado, manual.sessao.peAtual, manual.custo.pe.naoDescontado], [true, d13.pe, 8]);
t("e grava o estado Inspiração Ativa com N", [manual.sessao.combate.inspiracaoAtiva, X4.inspiracaoAtivaEcl(manual.sessao)], [4, 4]);
t("ação de movimento na primeira rodada com a Inspiração de Batalha", inspira(sessaoDe(d13), d13, { comoMovimento: true }).aplicado, true);
t("e não na segunda rodada", inspira({ ...sessaoDe(d13), rodada: 2 }, d13, { comoMovimento: true }).erro,
  "Ação de Movimento Só na Primeira Rodada com Inspiração de Batalha");
const d9 = deriveAfty(ficha("player", 9));
t("nem sem a Inspiração de Batalha", inspira(sessaoDe(d9), d9, { comoMovimento: true }).aplicado, false);

/* ---------- Voz Límpida ---------- */
const fVoz = ficha("player", 5, { habilidades: ["sup_ecl_voz_limpida", "sup_ecl_gritar_ordens"] });
const dVoz = deriveAfty(fVoz);
t("Voz Límpida tira 1 PE da Inspiração", [X4.custoInspiracaoEcl(dVoz, 1).valor, X4.custoInspiracaoEcl(dVoz, 1).partes.at(-1)],
  [3, { label: "Voz Límpida", valor: -1 }]);
t("e não fica abaixo de 0", X4.custoComVozEcl(dVoz, [{ label: "Uso", valor: 0 }], true).valor, 0);
t("Interferência custa 3 PE", X4.custoDoUsoEcl("sup_ecl_interferencia", dVoz).valor, 3);
t("Inspirar Glória e Reação Necessária custam 6 PE",
  ["sup_ecl_inspirar_gloria", "sup_ecl_reacao_necessaria"].map((id) => X4.custoDoUsoEcl(id, d13).valor), [6, 6]);
const ordens = X4.usaPoderEcl(sessaoDe(dVoz), dVoz, { id: "sup_ecl_gritar_ordens", valores: { pe: 2 }, descontarPE: true, voceId: "eu", emissorNome: "Suporte" },
  p4(), [{ id: "aliado", sessao: sessaoDe(d9), derived: d9 }]);
t("Gritar Ordens com 2 PE custa 1, e o bônus segue o PE pago (+1)",
  [ordens.custo.pe.cobrado, ordens.efeitosAlvo.aliado[0].instancia.beneficios], [1, [{ canal: "bonusPericia", valor: 1 }]]);

/* ---------- o próprio bônus só com Batalha, sem dobrar ---------- */
const f9 = ficha("player", 9), f13 = ficha("player", 13);
const s9 = inspira(sessaoDe(d9), d9).sessao, s13 = inspira(sessaoDe(d13), d13).sessao;
const { linhasDeEstado } = await import(R + "ficha/ficha-buffs.js");
t("Inspiração só é ativada pelo botão da habilidade na ficha",
  linhasDeEstado(d13).some((e) => e.id === "inspiracaoAtiva"), false);
t("sem a Inspiração de Batalha, o Suporte não recebe", [s9.buffs.length, per(comSessao(f9, s9)) - per(d9)], [0, 0]);
t("com ela, recebe +N", per(comSessao(f13, s13)) - per(d13), 4);
const foraDeCombate = inspira(S4.sessaoEmBranco(d13), d13).sessao;
const reaberta = S4.normalizaSessao(JSON.parse(JSON.stringify(foraDeCombate)), d13);
const bonusProprios = comSessao(f13, reaberta).efeitos.detalhes
  .filter((e) => e.nome === "Inspiração").map((e) => [e.canal, e.valor]);
t("os três bônus próprios são aplicados fora de combate e persistem ao reabrir a ficha",
  bonusProprios, [["bonusPericia", 4], ["bonusAcerto", 4], ["bonusTR", 4]]);
const fonte13 = fontesParaAliados(f13, d13).porChave.get("habilidade|sup_ecl_inspiracao");
const opcao13 = { id: "o1", ...fonte13.resolver({ degraus: "3" }) };
const entradaPacote = { chave: "k", id: "pac", nome: "Pacote", revisao: 1, emissor: { id: "e", nome: "Eu" } };
const doPacote = instanciaDaOpcao(entradaPacote, opcao13, { id: "rec-pacote" });
t("o Pacote da Inspiração vale +N sozinho", per(comSessao(f13, { ...sessaoDe(d13), buffs: [doPacote] })) - per(d13), 4);
t("e não dobra com o próprio bônus", per(comSessao(f13, { ...s13, buffs: [...s13.buffs, doPacote] })) - per(d13), 4);
const encerrada = (await import(R + "ficha/ficha-uso.js")).encerraUso(s13, d13, "sup_ecl_inspiracao", p4());
t("encerrar a Inspiração tira o próprio bônus e desliga o estado", [encerrada.sessao.buffs.length, !!encerrada.sessao.combate.inspiracaoAtiva], [0, false]);

/* ---------- Marcial, Resoluta, Poderosa, Revigorante e Espirituosa ---------- */
const f20 = ficha("player", 20, { habilidades: ["sup_ecl_inspiracao_marcial", "sup_ecl_inspiracao_resoluta", "sup_ecl_inspiracao_revigorante",
  "sup_ecl_inspiracao_espirituosa", "sup_ecl_inspiracao_antifeiticaria", "sup_ecl_inspiracao_invencivel"] });
const d20 = deriveAfty(f20);
const b20 = X4.beneficiosInspiracaoEcl(d20, 5);
t("Marcial, Resoluta e Poderosa somam dano, Defesa e CD",
  b20.beneficios.map((b) => [b.canal, b.valor]),
  [["bonusPericia", 5], ["bonusAcerto", 5], ["bonusTR", 5], ["danoBonus", 5], ["defesa", 5], ["cd", 2], ["ignoraPrimeiroDano", 1]]);
t("Inspiração Poderosa com bônus +1 não aumenta CD",
  X4.beneficiosInspiracaoEcl(d20, 1).beneficios.some((b) => b.canal === "cd"), false);
t("Revigorante dá 5 × N de PV temporário e Espirituosa N de PE", [b20.pv, b20.pe], [25, 5]);
t("só a Antifeitiçaria vai como texto, o Invencível é benefício", b20.textos.map((x) => x.label), ["Inspiração Antifeitiçaria"]);
const s20 = inspira(sessaoDe(d20), d20).sessao;
const c20 = comSessao(f20, s20);
t("no próprio Suporte: Defesa +5 e CD +2", [c20.defesa - d20.defesa, c20.cd - d20.cd], [5, 2]);
t("e os PV e PE temporários", [s20.pvTempFontes["Inspiração Revigorante"], s20.peTempFontes["Inspiração Espirituosa"]], [25, 5]);
const gasto20 = { ...s20, peTempFontes: {} };
const segunda = inspira(gasto20, d20).sessao;
t("Espirituosa só na primeira ativação do combate", segunda.peTempFontes["Inspiração Espirituosa"] ?? 0, 0);
const novoCombate = inspira(S4.iniciaCombate({ ...segunda, peTempFontes: {} }, d20), d20).sessao;
t("e de novo no combate seguinte", novoCombate.peTempFontes["Inspiração Espirituosa"], 5);

/* ---------- 9 m e 30 m ---------- */
t("alcance de 9 m com a Inspiração", deriveAfty(ficha("player", 5)).alcanceInspiracao, { valor: 9, partes: [{ label: "Inspiração", valor: 9 }] });
t("e 30 m com a Inspiração Poderosa", d20.alcanceInspiracao, { valor: 30, partes: [{ label: "Inspiração Poderosa", valor: 30 }] });
t("sem a Inspiração, 9 m de referência", deriveAfty(ficha("player", 1)).alcanceInspiracao.partes, [{ label: "Inspiração (Referência)", valor: 9 }]);
t("inclusive pela Alma Livre", alEclBoa.alcanceInspiracao?.valor, 9);
t("fora do rework, sem alcance", deriveAfty(ficha("player", 20, { ecl: false })).alcanceInspiracao, null);
for (const [nivel, alcance] of [[13, "9 m"], [20, "30 m"]]) {
  const poderes = ["sup_ecl_negacao_critica", "sup_ecl_interferencia"];
  const d = deriveAfty(ficha("player", nivel, { habilidades: poderes }));
  for (const id of poderes) {
    const r = X4.usaPoderEcl(sessaoDe(d), d, { id, descontarPE: true }, p4());
    t(`${id} no nível ${nivel} usa o alcance da Inspiração`, r.registro?.fontes.find((f) => f.label === "Alcance")?.texto, alcance);
  }
}

/* ---------- os usos com contador ---------- */
const nega = (s) => X4.usaPoderEcl(s, dNeg, { id: "sup_ecl_negacao_critica", descontarPE: true }, p4());
const dNeg = deriveAfty(ficha("player", 13, { habilidades: ["sup_ecl_negacao_critica"] }));
let sNeg = sessaoDe(dNeg);
const negs = [];
for (let i = 0; i < 4; i++) { const r = nega(sNeg); negs.push(r.aplicado ? r.custo.pe.cobrado : r.erro); if (r.aplicado) sNeg = r.sessao; }
t("Negação Crítica: 6 PE e 1 + metade do BT usos por cena", negs, [6, 6, 6, "Sem Usos Restantes"]);
const dConv = deriveAfty(ficha("player", 17, { habilidades: ["sup_ecl_conviccao_heroica"] }));
const conv = (s) => X4.usaPoderEcl(s, dConv, { id: "sup_ecl_conviccao_heroica", descontarPE: true }, p4());
t("Convicção Heroica só com 0 PV ou menos", conv({ ...sessaoDe(dConv), hpAtual: 5 }).erro, "Só com PV em 0 ou Menos");
const conv1 = conv({ ...sessaoDe(dConv), hpAtual: 0 });
t("6 PE e cura 50", [conv1.custo.pe.cobrado, conv1.sessao.hpAtual], [6, 50]);
t("uma vez por cena", conv({ ...conv1.sessao, hpAtual: 0 }).erro, "Já Usado Nesta Cena");
const dGolpe = deriveAfty(ficha("player", 9, { habilidades: ["sup_ecl_esgrima_amaldicoada", "sup_ecl_golpe_amaldicoado"] }));
const golpe = (s) => X4.usaPoderEcl(s, dGolpe, { id: "sup_ecl_golpe_amaldicoado" }, p4());
t("Golpe Amaldiçoado exige a Inspiração ativa", golpe(sessaoDe(dGolpe)).erro, "Exige Inspiração Ativa");
let sGolpe = inspira(sessaoDe(dGolpe), dGolpe).sessao;
const ganhos = [];
for (let i = 0; i < 6; i++) { const r = golpe(sGolpe); ganhos.push(r.aplicado ? r.sessao.peTempFontes["Golpe Amaldiçoado"] : r.erro); if (r.aplicado) sGolpe = r.sessao; }
t("+2 PE temporários cumulativos por acerto, teto igual ao nível na cena", ganhos, [2, 4, 6, 8, 9, "Teto da Cena Atingido"]);
const dSac = deriveAfty(ficha("player", 5, { habilidades: ["sup_ecl_sacrificio"] }));
const sac = X4.usaPoderEcl(sessaoDe(dSac), dSac, { id: "sup_ecl_sacrificio", descontarPE: true, rng: () => 0.5 }, p4());
t("Sacrifício: 5 × BT de PV e +BT d10 no dano", [dSac.hp - sac.sessao.hpAtual, sac.rolagem.dados.length, sac.rolagem.dados.every((x) => x === 6)], [15, 3, true]);
t("uma vez por rodada", X4.usaPoderEcl(sac.sessao, dSac, { id: "sup_ecl_sacrificio", descontarPE: true }, p4()).erro, "Já Usado Nesta Rodada");
const dRes = deriveAfty(ficha("player", 5, { habilidades: ["sup_ecl_resoluto"] }));
const sRes = { ...sessaoDe(dRes), condicoes: [{ id: "c1", nome: "Abalado" }] };
const res = X4.usaResolutoEcl(sRes, dRes, { condicaoId: "c1", resistencia: "vontade", cd: 15, descontarPE: true, rng: rng20 }, p4());
const vontade = dRes.testes.resistencias.find((r) => r.value === "vontade").bonus;
t("Resoluto: 2 PE, TR com metade do BT e encerra a condição",
  [res.custo.pe.cobrado, res.rolagem.bonus, res.sessao.condicoes.length], [2, vontade + Math.floor(dRes.maestria / 2), 0]);
t("uma vez por efeito", X4.usaResolutoEcl({ ...res.sessao, condicoes: [{ id: "c1", nome: "Abalado" }] }, dRes,
  { condicaoId: "c1", resistencia: "vontade", cd: 15 }, p4()).erro, "Condição Indisponível");
const dEi = deriveAfty(ficha("player", 5, { habilidades: ["sup_ecl_estrategista_inspirador"], pericias: { guerra: "treinado" } }));
const temGuerra = !!dEi.testes.pericias.find((p) => p.id === "guerra");
const ei = X4.usaPoderEcl(sessaoDe(dEi), dEi, { id: "sup_ecl_estrategista_inspirador", rng: rng20 }, p4());
t("Estrategista Inspirador lê a perícia pelo id guerra", temGuerra ? ei.aplicado : ei.erro, temGuerra ? true : "Perícia Guerra Indisponível");
if (temGuerra) t("e dá 1 PE temporário a cada 10 pontos de Guerra", ei.sessao.peTempFontes["Estrategista Inspirador"], Math.floor(ei.rolagem.total / 10));

/* ---------- os ids novos onde o antigo estava fixo ---------- */
const fCura = ficha("player", 5);
const dCura = deriveAfty(fCura);
const linhaCura = conteudoDaFicha(fCura, dCura).find((i) => i.id === "sup_ecl_suporte_em_combate");
t("o contador da cura de toque aparece na habilidade do rework", linhaCura?.usos?.chave, "cura:cura_suporte_em_combate");
const curou = usaCuraConteudo(sessaoDe(dCura), dCura, { id: "cura_suporte_em_combate", rng: () => 0.5 }, { opId: "cura-ecl", registraAcao: true });
t("e a cura de toque é ação bônus", [curou.aplicado, curou.acao], [true, "bonus"]);
const dMob = deriveAfty(ficha("player", 5, { habilidades: ["sup_ecl_mobilidade_avancada"] }));
t("Mobilidade Avançada aceita o id do rework (passa do acesso)",
  usaMobilidadeAvancada(sessaoDe(dMob), dMob, sessaoDe(dMob), dMob, { aliadoEmDirecao: true }, p4()).erro, "Aliado Não Está nas Portas da Morte");

/* ---------- Sobrecura, Comunhão Vital e Cuidado de Reserva sobre a cura ---------- */
const dCur = deriveAfty(ficha("player", 9, { habilidades: ["sup_ecl_sobrecura", "sup_ecl_cuidado_de_reserva", "sup_ecl_comunhao_vital", "sup_ecl_voz_limpida"] }));
const aliadoCur = { ...sessaoDe(d9), hpAtual: d9.hp - 3 };
const curaNoAliado = usaCuraConteudo(sessaoDe(dCur), dCur, { id: "cura_suporte_em_combate", alvoId: "a", aliado: true, rng: () => 0.999 },
  { opId: "cura-al" }, { sessao: aliadoCur, derived: d9 });
const curaReg = curaNoAliado.sessao.log.find((r) => r.tom === "cura");
const excedente = curaReg.contextoCura.valor - curaReg.contextoCura.recuperado;
const sobre = X4.usaCuraEcl(curaNoAliado.sessao, dCur, { id: "sup_ecl_sobrecura", curaId: curaReg.id, alvoId: "a" }, p4(),
  { sessao: curaNoAliado.sessaoAlvo, derived: d9 });
t("Sobrecura: o dobro do excedente em PV temporário, até 2 × nível de Suporte",
  sobre.sessaoAlvo.pvTempFontes.Sobrecura, Math.min(2 * excedente, 18));
const comunhao = X4.usaCuraEcl(curaNoAliado.sessao, dCur, { id: "sup_ecl_comunhao_vital", curaId: curaReg.id, emAlcance: true, descontarPE: true }, p4());
t("Comunhão Vital em você: 3 PE e metade da cura", [comunhao.custo.pe.cobrado, comunhao.registro.detalhe], [3, `Cura: ${Math.floor(curaReg.contextoCura.valor / 2)}`]);
const cuidado = X4.usaCuraEcl(curaNoAliado.sessao, dCur, { id: "sup_ecl_cuidado_de_reserva", curaId: curaReg.id, alvoId: "a", alvoNome: "Aliado", descontarPE: true }, p4(),
  { sessao: curaNoAliado.sessaoAlvo, derived: d9 });
const reserva = X4.reservasDoCuidadoEcl(cuidado.sessao)[0];
t("Cuidado de Reserva em aliado: 2 PE (Voz Límpida) e guarda metade do recuperado",
  [cuidado.custo.pe.cobrado, reserva.parametros.valor], [2, Math.floor(curaReg.contextoCura.recuperado / 2)]);
const aplicada = X4.aplicaReservaEcl(cuidado.sessao, dCur, { reservaId: reserva.id, alvoId: "a" }, p4(), { sessao: { ...aliadoCur, hpAtual: 1 }, derived: d9 });
t("e Aplicar Reserva cura o aliado e encerra a reserva", [aplicada.sessaoAlvo.hpAtual, X4.reservasDoCuidadoEcl(aplicada.sessao).length], [1 + reserva.parametros.valor, 0]);

/* ---------- os efeitos em aliado pelo caminho do P2 ---------- */
const fSup = { ...ficha("player", 20, { habilidades: ["sup_ecl_inspiracao_revigorante", "sup_ecl_inspiracao_espirituosa", "sup_ecl_inspiracao_resoluta"] }), id: "sup", name: "Suporte" };
const fAl = { ...ficha("player", 9), id: "al", name: "Aliado" };
const fCr = { ...ficha("afty", 9), id: "cr", name: "Criatura" };
const dSup = deriveAfty(fSup), dAl = deriveAfty(fAl), dCr = deriveAfty(fCr);
const cSup = M4.criarPersonagem(fSup, { id: "sup", derived: dSup });
const cAl = M4.criarPersonagem(fAl, { id: "al", derived: dAl });
const cCr = M4.criarCriatura(fCr, { id: "cr", derived: dCr, lado: "aliado" });
const mundo4 = mundoDe({ combatentes: [cSup, cAl, cCr] }, { sup: sessaoDe(dSup), al: sessaoDe(dAl) });
const ctx4 = { derivados: { sup: dSup, al: dAl, cr: dCr } };
const pelaMesa = (entrada) => O4.operarComGrupo(mundo4, { origem: "sup", alvos: ["al", "cr"], autor: { papel: "mestre" }, soAliados: true,
  fn: (s, d, g, mesa) => X4.usaInspiracaoEcl(s, d, { degraus: 4, descontarPE: true, voceId: "sup", emissorNome: "Suporte", turnoEmCurso: mesa.turnoEmCurso, ...entrada }, p4(), g) }, ctx4);
t("sem confirmar o alcance, recusa", pelaMesa({}).resultado?.erro, "Confirme os Aliados no Alcance");
const mesa = pelaMesa({ todosEmAlcance: true });
const sessao4 = (id) => M4.estadoDoCombatente(M4.combatenteDe(mesa.mundo.encontro, id), mesa.mundo.sessoes);
t("a Inspiração chega ao Personagem e à Criatura", [mesa.ok, ...["al", "cr"].map((id) => sessao4(id).buffs.filter((b) => b.origemId === "habilidade:sup_ecl_inspiracao").length)], [true, 1, 1]);
t("com o bônus nas perícias e na Defesa",
  [per(comSessao(fAl, sessao4("al"))) - per(dAl), comSessao(fCr, sessao4("cr")).defesa - dCr.defesa], [5, 5]);
t("e o PV e o PE temporários", ["al", "cr"].map((id) => [sessao4(id).pvTempFontes["Inspiração Revigorante · Suporte"], sessao4(id).peTempFontes["Inspiração Espirituosa · Suporte"]]),
  [[25, 5], [25, 5]]);
t("o Suporte recebe o próprio uma vez só", sessao4("sup").buffs.filter((b) => b.origemId === "habilidade:sup_ecl_inspiracao").length, 1);
const direto = X4.usaInspiracaoEcl(sessaoDe(dSup), dSup, { degraus: 4, todosEmAlcance: true, voceId: "sup", emissorNome: "Suporte" }, { opId: "dir" },
  [{ id: "al", sessao: sessaoDe(dAl), derived: dAl }]);
const viaDado = aplicarEfeitosEmAliado(sessaoDe(dAl), dAl, JSON.parse(JSON.stringify(direto.efeitosAlvo.al)));
t("os efeitos são serializáveis e dão a mesma sessão", [viaDado.buffs, viaDado.pvTempFontes, viaDado.peTempFontes],
  [direto.sessoesAlvo.al.buffs, direto.sessoesAlvo.al.pvTempFontes, direto.sessoesAlvo.al.peTempFontes]);
const fEst = { ...ficha("player", 9, { habilidades: ["sup_ecl_estandarte"] }), id: "sup", name: "Suporte" };
const dEst = deriveAfty(fEst);
const mEst = mundoDe({ combatentes: [M4.criarPersonagem(fEst, { id: "sup", derived: dEst }), cAl] }, { sup: sessaoDe(dEst), al: sessaoDe(dAl) });
const est = O4.operarComGrupo(mEst, { origem: "sup", alvos: ["al"], autor: { papel: "mestre" }, soAliados: true,
  fn: (s, d, g) => X4.usaPoderEcl(s, d, { id: "sup_ecl_estandarte", voceId: "sup", emissorNome: "Suporte" }, p4(), g) }, { derivados: { sup: dEst, al: dAl } });
const sEst = (id) => M4.estadoDoCombatente(M4.combatenteDe(est.mundo.encontro, id), est.mundo.sessoes);
t("Estandarte: PE temporário igual à Presença para você e o aliado", [sEst("sup").peTempFontes.Estandarte, sEst("al").peTempFontes["Estandarte · Suporte"]], [3, 3]);
const fConf = { ...ficha("player", 5, { habilidades: ["sup_ecl_inspirar_confianca"] }), id: "sup", name: "Suporte" };
const dConf = deriveAfty(fConf);
const testeAl = { id: "t1", ts: 1, tipo: "teste", rotulo: "Atletismo", total: 3, bonus: 0, natural: 3, d20: [3], periciaId: "atletismo" };
const mConf = mundoDe({ combatentes: [M4.criarPersonagem(fConf, { id: "sup", derived: dConf }), cAl] }, { sup: sessaoDe(dConf), al: { ...sessaoDe(dAl), log: [testeAl] } });
const conf = O4.operarComAlvo(mConf, { origem: "sup", alvo: "al", autor: { papel: "mestre" }, soAliados: true,
  fn: (s, d, sa, da) => X4.usaInspirarConfiancaEcl(s, d, { id: "t1", alvoId: "al", emAlcance: true, descontarPE: true, rng: rng20 }, p4(), { sessao: sa, derived: da }) },
  { derivados: { sup: dConf, al: dAl } });
const sConf = M4.estadoDoCombatente(M4.combatenteDe(conf.mundo.encontro, "al"), conf.mundo.sessoes);
t("Inspirar Confiança repete o teste do aliado (qualquer teste, fica o melhor) só no caminho direto",
  [conf.ok, sConf.log.find((r) => r.id === "t1").total > 3, conf.resultado?.soDireto ?? true], [true, true, true]);
/* O DSL lê o estado (o teto vem do derive: sem ele a faixa ficava presa em zero). */
t("o DSL lê inspiracao_ativa com o N da sessão, até 1 + max(0, BT - 2)",
  [4, 9].map((n) => deriveAfty({ ...f13, combate: { ativo: true, inspiracaoAtiva: n } }).contextoDsl?.inspiracao_ativa), [4, 4]);
}

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);

/* sai diferente de zero quando falha, para o lancador e o CI enxergarem */
process.exitCode = bad.length ? 1 : 0;

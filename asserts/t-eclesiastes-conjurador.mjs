/* O Conjurador do Eclesiastes (P1, 2026-11-29): o catálogo do rework, o filtro de edição nos dois
   sentidos, as quatro bases automáticas, os requisitos novos, a marca ✦, a Alma Livre, o
   `bt_conjurador`, o Talento Sentidos Aguçados e os passivos com canal.
   Fonte: C:/Projetos/Grimorio/Rework Conjurador.md, SHA-256
   0f1a49392e780523e5f3ee422e3d6fe9e2401c00f213200f7ee6c2e6a492efa0.
   Os números são os das decisões do plano (PLANO-APROVADO-CONJURADOR-ECLESIASTES.md, "Validação"),
   e não os da tabela 5.3 do rework. P4, P5 e P6 acrescentam aqui. */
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
const { buildCriaturaDslContext } = await import(R + "afty-efeitos.js");
const { gruposDeTalento } = await import(R + "afty-talentos.js");
const { getHabilidadeApice, avaliarRequisitoAltoNivel } = await import(R + "afty-alto-nivel.js");
const { atributosDasTecnicas } = await import(R + "afty-combate-conjurador.js");
const { prepararFichaEclesiastes, habilidadeValeNaFicha } = await import(E + "regras.js");
const { GUERRA_NATIVA, TALENTO_SENTIDOS_AGUCADOS } = await import(E + "pacotes-nativos.js");
const C = await import(E + "conjurador/catalogo.js");
const TEXTOS = (await import(E + "conjurador/catalogo.json", { with: { type: "json" } })).default;

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const { idCj } = C;
const ficha = (sistema, nd, { ecl = true, origem = "inato", especs = null, attrs = {}, ...extra } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core = { ...c.core, nd, nivel: nd, tipo: "conjurador", origem: { id: origem }, tecnicaAttr: "inteligencia" };
  c.especializacoes = especs ?? [{ id: "conjurador", nivel: nd }];
  c.attrMethod = "fixos";
  c.attributes = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 18, presenca: 12, sabedoria: 12, ...attrs };
  Object.assign(c, extra);
  return ecl ? prepararFichaEclesiastes(c) : c;
};
const aplicado = (d, origem, canal) => (d.efeitos?.detalhes ?? [])
  // A opção de escolha aninhada carrega o próprio id, que começa pelo id da habilidade dona.
  .filter((e) => (e.origem === origem || String(e.origem).startsWith(`${origem}_`)) && e.canal === canal && !e.suplantado)
  .reduce((s, e) => s + (Number(e.valor) || 0), 0);
const doConjuradorEcl = (lista) => lista.filter(C.ehHabilidadeConjuradorEcl);

/* ============================================================ */
/* 1. O CATÁLOGO: 113 verbetes                                  */
/* ============================================================ */
const ECL = H.AFTY_HABILIDADES.filter((h) => h.edicao === "eclesiastes" && h.especializacaoId === "conjurador");
t("113 verbetes no catálogo de Habilidades", [C.CONJURADOR_ECLESIASTES.length, ECL.length, TEXTOS.length], [113, 113, 113]);
t("ids ecl_cnj_cj001 a ecl_cnj_cj109, sem buraco",
  ECL.filter((h) => h.tipo === "nivel").map((h) => h.id).sort(),
  Array.from({ length: 109 }, (_, i) => idCj(i + 1)).sort());
t("as quatro bases automáticas nos níveis 1, 5, 13 e 20",
  ECL.filter((h) => h.tipo === "base").map((h) => [h.id, h.nivel, !!h.automatica]),
  [["ecl_cnj_conjuracao_aprimorada", 1, true], ["ecl_cnj_manifestacao_refinada", 5, true],
    ["ecl_cnj_foco_amaldicoado", 13, true], ["ecl_cnj_o_honrado", 20, true]]);
t("23, 20, 23, 18 e 25 poderes nos grupos 2, 5, 9, 13 e 17",
  [2, 5, 9, 13, 17].map((n) => ECL.filter((h) => h.tipo === "nivel" && h.nivel === n).length), [23, 20, 23, 18, 25]);
t("nivelMin 21 em CJ083 e CJ099, 26 em CJ084 e CJ100, todos do grupo 17",
  ECL.filter((h) => h.nivelMin).map((h) => [h.id, h.nivel, h.nivelMin]).sort(),
  [[idCj(83), 17, 21], [idCj(84), 17, 26], [idCj(99), 17, 21], [idCj(100), 17, 26]]);
t("os grupos da tela: Base, 2, 5, 9, 13 e 17 (sem 21 nem 26)",
  H.gruposDeHabilidade("conjurador", ficha("player", 20)).map((g) => g.id),
  ["base", "nivel_2", "nivel_5", "nivel_9", "nivel_13", "nivel_17"]);
t("✦ em todos, menos CJ003, CJ019, CJ062, CJ089 e CJ093",
  ECL.filter((h) => !h.amaldicoada).map((h) => h.id).sort(), [3, 19, 62, 89, 93].map(idCj));
t("texto sem travessão U+2014", TEXTOS.some((x) => JSON.stringify(x).includes("\u2014")), false);
t("frases de regra descartada fora do texto",
  TEXTOS.filter((x) => /orçamento de CD|orçamento estrutural|orçamentos|integram o orçamento|limites estruturais|teto estrutural|antecedente/.test(JSON.stringify(x))).map((x) => x.id), []);
t("Especialista em Feitiço termina no +2 (sem o orçamento de CD)",
  H.getHabilidade(idCj(4)).descricao.endsWith("A CD para resistir a ele aumenta em +2. A escolha é permanente."), true);
t("rotas do rework", [...new Set(ECL.filter((h) => h.rota).map((h) => h.rota))],
  ["Geral", "Elemental", "Psíquica", "Corporal", "Icariana", "Bastionária", "Parcimônia", "Inscritor", "Litúrgica",
    "Destrutiva", "Guerreiro Amaldiçoado", "Erudita"]);
t("Foco Amaldiçoado com as quatro opções (o Refino em duas)",
  H.getHabilidade(C.BASE_FOCO_AMALDICOADO).escolha.opcoes.map((o) => o.nome),
  ["Destruição", "Economia", "Refino (Aptidão)", "Refino (Feitiços)"]);
t("Familiar Amaldiçoado com as dez formas", H.getHabilidade(idCj(11)).escolha.opcoes.length, 10);
t("repetição: CJ002 livre, CJ092 até o BT, CJ093 escolha repetível",
  [H.maxVezesHabilidade(idCj(2)), H.maxVezesHabilidade(idCj(92), { maestria: 4 }), !!H.getHabilidade(idCj(93)).escolha.repetivel],
  [Infinity, 4, true]);
t("OPCAO_ESCOLHA_NOME conhece as opções novas", H.OPCAO_ESCOLHA_NOME[C.FOCO_REFINO_APTIDAO], "Refino (Aptidão)");

/* ============================================================ */
/* 2. O FILTRO NOS DOIS SENTIDOS                                */
/* ============================================================ */
const ecl20 = ficha("player", 20);
const fora20 = ficha("player", 20, { ecl: false });
const cnjDoLivro = H.AFTY_HABILIDADES.filter((h) => h.especializacaoId === "conjurador" && !h.edicao && !h.addonId);
t("o Eclesiastes não vê nenhuma do Conjurador do livro", cnjDoLivro.some((h) => habilidadeValeNaFicha(h, ecl20)), false);
t("Domínio dos Fundamentos fora do Eclesiastes", habilidadeValeNaFicha(H.getHabilidade("cnj_dominio_dos_fundamentos"), ecl20), false);
t("as fichas de fora não veem o rework", ECL.some((h) => habilidadeValeNaFicha(h, fora20)), false);
t("sem ficha na mão vale a resposta de fora", habilidadeValeNaFicha(H.getHabilidade(idCj(1)), null), false);
const idsGrupos = (f) => H.gruposDeHabilidade("conjurador", f).flatMap((g) => g.habilidades.map((h) => h.id));
t("os grupos do Eclesiastes são só os ecl_cnj_", idsGrupos(ecl20).every(C.ehHabilidadeConjuradorEcl) && idsGrupos(ecl20).length, 113);
t("os grupos de fora não têm ecl_cnj_", idsGrupos(fora20).some(C.ehHabilidadeConjuradorEcl), false);
const gravadaDoLivro = deriveAfty(ficha("player", 20, { habilidades: ["cnj_reacao_rapida"] }));
t("a pega gravada do livro fica inacessível no Eclesiastes", gravadaDoLivro.habilidades.inacessiveis.includes("cnj_reacao_rapida"), true);
const gravadaDoRework = deriveAfty(ficha("player", 20, { ecl: false, habilidades: [idCj(8)] }));
t("a pega gravada do rework fica inacessível fora", gravadaDoRework.habilidades.inacessiveis.includes(idCj(8)), true);
t("o Talento Adepto de Feitiçaria some do Eclesiastes e fica fora dele",
  [gruposDeTalento(ecl20).some((g) => g.talentos.some((x) => x.id === "tal_adepto_de_feiticaria")),
    gruposDeTalento(fora20).some((g) => g.talentos.some((x) => x.id === "tal_adepto_de_feiticaria"))], [false, true]);

/* ============================================================ */
/* 3. AS BASES EM CRIATURA E PERSONAGEM                         */
/* ============================================================ */
for (const sistema of ["afty", "player"]) {
  for (const [nivel, esperadas] of [[1, 1], [5, 2], [13, 3], [20, 4]]) {
    const d = deriveAfty(ficha(sistema, nivel));
    t(`${sistema} nível ${nivel}: ${esperadas} bases do rework e nenhuma do livro`,
      [doConjuradorEcl(d.habilidades.concedidas), d.habilidades.concedidas.filter((id) => id.startsWith("cnj_"))],
      [C.BASES_CONJURADOR_ECL.slice(0, esperadas), []]);
  }
}
const jogadorFora = deriveAfty(ficha("player", 20, { ecl: false }));
t("o Conjurador do /Jogador segue com as bases do livro",
  [jogadorFora.habilidades.concedidas.includes("cnj_conjuracao_aprimorada"), doConjuradorEcl(jogadorFora.habilidades.concedidas)],
  [true, []]);

/* ============================================================ */
/* 4. REQUISITOS                                                */
/* ============================================================ */
const acesso = (d, id, f) => H.avaliarAcessoHabilidade(H.getHabilidade(id), {
  ficha: f, bt: d.bt, niveisPorEspec: d.habilidades.niveisPorEspec, escolhidas: d.habilidades.efetivas,
  escolhasHabilidade: d.habilidades.escolhas?.mapa, almaLivre: d.habilidades.almaLivre,
  semEnergia: false, periciaProf: {}, resistenciaProf: {},
});
// Afinidade única: a Icariana trava a Elemental.
const comIcariana = ficha("player", 5, { habilidades: [idCj(43)] });
const dIc = deriveAfty(comIcariana);
t("Icariana escolhida", dIc.habilidades.efetivas.includes(idCj(43)), true);
t("Afinidade Elemental recusada ao lado da Icariana", acesso(dIc, idCj(24), comIcariana).ok, false);
const ambas = deriveAfty(ficha("player", 5, { habilidades: [idCj(43), idCj(24)] }));
t("com as duas gravadas, vale a primeira e a segunda trava",
  [ambas.habilidades.efetivas.includes(idCj(43)), ambas.habilidades.inacessiveis.includes(idCj(43)),
    ambas.habilidades.efetivas.includes(idCj(24)), ambas.habilidades.inacessiveis.includes(idCj(24))], [true, false, false, true]);
t("Afinidade pede o nível real 2 de Conjurador", acesso(deriveAfty(ficha("player", 1)), idCj(43), ficha("player", 1)).ok, false);

// A marca "A Técnica Atende".
const semMarca = ficha("player", 9, { habilidades: [idCj(24), idCj(25), idCj(26)] });
const dSem = deriveAfty(semMarca);
t("sem a marca, a Proficiência Elemental trava e a cadeia cai",
  [idCj(25), idCj(26)].map((id) => [dSem.habilidades.efetivas.includes(id), dSem.habilidades.inacessiveis.includes(id)]),
  [[false, true], [false, true]]);
t("sem a marca, a Afinidade não dá PV nem RD", [aplicado(dSem, idCj(24), "hp"), aplicado(dSem, idCj(24), "rdTipo")], [0, 0]);
const comMarca = ficha("player", 9, { habilidades: [idCj(24), idCj(25), idCj(26)],
  escolhasHabilidade: { [idCj(24)]: [`${idCj(24)}_queimante`] } });
const dCom = deriveAfty(comMarca);
t("com a marca, a cadeia vale", [idCj(25), idCj(26)].every((id) => dCom.habilidades.efetivas.includes(id)), true);
t("com a marca, PV da Técnica (Int 18, +4) e RD 5 contra Queimante",
  [aplicado(dCom, idCj(24), "hp"), (dCom.efeitos?.detalhes ?? []).find((e) => e.canal === "rdTipo" && e.alvo === "queimante")?.valor],
  [4, 5]);

// Rota da Erudita, BT e nível real.
const erudita = (extra) => ficha("player", 9, { habilidades: [idCj(89), idCj(90), ...extra], pericias: { feiticaria: "mestre" } });
const dEr = deriveAfty(erudita([idCj(109)]));
t("Autoridade com Mestre em Feitiçaria e dois poderes da Erudita vale", dEr.habilidades.inacessiveis.includes(idCj(109)), false);
const dEr1 = deriveAfty(ficha("player", 9, { habilidades: [idCj(89), idCj(109)], pericias: { feiticaria: "mestre" } }));
t("Autoridade com um poder só da Erudita fica inacessível", dEr1.habilidades.inacessiveis.includes(idCj(109)), true);
t("BT 4 ou superior: Liberação Refinada", [
  H.avaliarRequisitoHabilidade({ tipo: "bt", minimo: 4 }, { bt: 3 }).ok,
  H.avaliarRequisitoHabilidade({ tipo: "bt", minimo: 4 }, { bt: 4 }).ok], [false, true]);
const nivelReal = (nivel, id) => H.avaliarAcessoHabilidade(H.getHabilidade(id),
  { niveisPorEspec: { conjurador: nivel }, escolhidas: [idCj(98), idCj(81), idCj(82)], bt: 7 }).nivelOk;
t("Precisão Magistral pede o 21 real e Precisão Absoluta o 26", [nivelReal(20, idCj(99)), nivelReal(21, idCj(99)),
  nivelReal(25, idCj(100)), nivelReal(26, idCj(100))], [false, true, false, true]);
t("o nível 21 da Magistral não vem da Alma Livre", H.avaliarAcessoHabilidade(H.getHabilidade(idCj(99)), {
  niveisPorEspec: {}, escolhidas: [idCj(98)], almaLivre: { especializacaoId: "conjurador", habilidadeId: idCj(99), nivel: 30 },
}).nivelOk, false);
t("aptidão de requisito: Revestimento Constante pede Cobrir-se", [
  H.avaliarRequisitoHabilidade(H.getHabilidade(idCj(18)).requisitos[0], { aptidoes: [] }).ok,
  H.avaliarRequisitoHabilidade(H.getHabilidade(idCj(18)).requisitos[0], { aptidoes: ["cobrir_se"] }).ok], [false, true]);
t("\"ou\" do Mestre dos Rituais", H.avaliarRequisitoHabilidade(H.getHabilidade(idCj(72)).requisitos[1],
  { escolhidas: [idCj(71)] }).ok, true);
t("Energia Focalizada pede treino no TR escolhido", [
  H.avaliarRequisitoHabilidade({ tipo: "cnjEclTrDaEscolha" }, { habilidadeId: idCj(12),
    escolhasHabilidade: { [idCj(12)]: [`${idCj(12)}_vontade`] }, resistenciaProf: {} }).ok,
  H.avaliarRequisitoHabilidade({ tipo: "cnjEclTrDaEscolha" }, { habilidadeId: idCj(12),
    escolhasHabilidade: { [idCj(12)]: [`${idCj(12)}_vontade`] }, resistenciaProf: { vontade: "treinado" } }).ok], [false, true]);

/* ============================================================ */
/* 5. ✦ NO RESTRINGIDO E ALMA LIVRE                             */
/* ============================================================ */
const restr = ficha("player", 20, { origem: "restringido", habilidades: [idCj(1), idCj(3), idCj(19)] });
const dR = deriveAfty(restr);
t("Restringido: nenhuma base do rework concedida", doConjuradorEcl(dR.habilidades.concedidas), []);
t("Restringido: nenhuma base nos inacessíveis", dR.habilidades.inacessiveis.some((id) => C.BASES_CONJURADOR_ECL.includes(id)), false);
t("Restringido: ✦ travada e os sem marca valem",
  [dR.habilidades.inacessiveis.includes(idCj(1)), dR.habilidades.efetivas.includes(idCj(3)), dR.habilidades.efetivas.includes(idCj(19))],
  [true, true, true]);

const almaLivre = (habilidades) => ficha("afty", 12, {
  especs: [{ id: "combatente", nivel: 12 }], talentos: ["tal_alma_livre"],
  escolhasTalento: { tal_alma_livre: ["tal_alma_livre_esp_conjurador"] }, habilidades,
});
const dAl = deriveAfty(almaLivre([idCj(8)]));
t("Alma Livre pega um poder do Conjurador", [dAl.habilidades.almaLivre?.habilidadeId, dAl.habilidades.inacessiveis.includes(idCj(8))],
  [idCj(8), false]);
const dAlBase = deriveAfty(almaLivre([C.BASE_MANIFESTACAO_REFINADA]));
t("Alma Livre não pega base", [dAlBase.habilidades.almaLivre?.habilidadeId ?? null, dAlBase.habilidades.efetivas.includes(C.BASE_MANIFESTACAO_REFINADA)],
  [null, false]);
const dAlAf = deriveAfty(almaLivre([idCj(43)]));
t("Alma Livre não pega Afinidade (nível real)", dAlAf.habilidades.inacessiveis.includes(idCj(43)), true);

/* ============================================================ */
/* 6. bt_conjurador                                              */
/* ============================================================ */
const btc = (real, escalonamento) => buildCriaturaDslContext({ nivelEspec: { conjurador: { real, escalonamento } } }).bt_conjurador;
t("bt_conjurador pela régua de 2 a 8, pelo escalonamento, teto 26",
  [btc(1, 1), btc(4, 4), btc(5, 5), btc(13, 13), btc(13, 19), btc(26, 26), btc(30, 30), buildCriaturaDslContext({}).bt_conjurador],
  [2, 2, 3, 5, 6, 8, 8, 2]);

/* ============================================================ */
/* 7. PASSIVOS                                                  */
/* ============================================================ */
// Refino: +2 vira +4 com O Honrado, numa parcela só.
const refino = (nivel) => deriveAfty(ficha("player", nivel, { escolhasHabilidade: { [C.BASE_FOCO_AMALDICOADO]: [C.FOCO_REFINO_FEITICOS] } }));
const r13 = refino(13);
const r20 = refino(20);
const parcelas = (d, canal) => (d.efeitos?.detalhes ?? []).filter((e) => e.origem === C.FOCO_REFINO_FEITICOS && e.canal === canal && e.valor)
  .map((e) => e.valor);
t("Refino no 13: +2 de CD e de Acerto, e 2 Feitiços", [parcelas(r13, "cdFeitico"), parcelas(r13, "bonusAcerto"), parcelas(r13, "vagasFeitico")],
  [[2], [2], [2]]);
t("Refino no 20: +4 (e não +6), e as vagas do Honrado", [parcelas(r20, "cdFeitico"), parcelas(r20, "bonusAcerto"),
  aplicado(r20, C.FOCO_REFINO_FEITICOS, "vagasAptidao"), aplicado(r20, C.FOCO_REFINO_FEITICOS, "vagasFeitico")], [[4], [4], 1, 4]);
const economia = (nivel) => aplicado(deriveAfty(ficha("player", nivel, { escolhasHabilidade: { [C.BASE_FOCO_AMALDICOADO]: [C.FOCO_ECONOMIA] } })),
  C.FOCO_ECONOMIA, "pe");
t("Economia: BT de PE no 13 e o dobro no 20", [economia(13), economia(20)], [5, 12]);

// Na linha do Feitiço por pontos: CD e ataque amaldiçoado, sem e com o Refino no 20.
const { criarFeiticoEcl } = await import(E + "feiticos/modelo.js");
const fe = criarFeiticoEcl({ nome: "Teste", nd: 2, dano: { tipo: "queimante", resolucao: "tr", tr: "reflexos", dados: 2 } });
const linhaCd = (esc) => {
  const d = deriveAfty(ficha("player", 20, { feiticosEcl: [fe], escolhasHabilidade: esc }));
  return [Number(d.feiticos.lista.find((x) => x.id === fe.id)?.propriedades.find((p) => p.id === "cd")?.valor),
    d.testes.ataques.find((a) => a.id === "amaldicoado")?.bonus];
};
const [cdSem, ataqueSem] = linhaCd({});
t("Refino no 20 sobe a CD da linha do Feitiço e o ataque amaldiçoado em 4",
  linhaCd({ [C.BASE_FOCO_AMALDICOADO]: [C.FOCO_REFINO_APTIDAO] }), [cdSem + 4, ataqueSem + 4]);

// Autoridade no nível 9, BT 4: +2 na CD base.
t("Autoridade no nível 9 com BT 4: +2 de CD de Feitiço", aplicado(dEr, idCj(109), "cdFeitico"), 2);

// Fragilidade: 100 PV vira 75, e 101 vira 76 (a redução arredonda para baixo).
const pvBase = (f) => deriveAfty(f).hp;
const semFrag = ficha("afty", 13, { habilidades: [idCj(4)] });
const comFrag = ficha("afty", 13, { habilidades: [idCj(4), idCj(22)] });
const hpSem = pvBase(semFrag);
t("Fragilidade tira um quarto do PV, com a redução arredondada para baixo",
  pvBase(comFrag), hpSem - Math.floor(hpSem / 4));
/* O corte em toda a faixa de Constituição 10 a 17 (resto 0, 1, 2 e 3 na divisão por 4). Com 100 o piso
   e o arredondamento comum dão 75 os dois, e só um PV de resto não zero prova o piso. */
const cortes = [10, 11, 12, 13, 14, 15, 16, 17].map((constituicao) => {
  const sem = pvBase(ficha("afty", 13, { attrs: { constituicao }, habilidades: [idCj(4)] }));
  const com = pvBase(ficha("afty", 13, { attrs: { constituicao }, habilidades: [idCj(4), idCj(22)] }));
  return [sem % 4, com === sem - Math.floor(sem / 4)];
});
t("Fragilidade: o corte é o piso de um quarto em todo resto", [...new Set(cortes.map(([resto]) => resto))].sort().length > 1
  && cortes.every(([, certo]) => certo), true);
t("Fragilidade: a conta pedida (100 vira 75, 101 vira 76)", [100 - Math.floor(100 / 4), 101 - Math.floor(101 / 4)], [75, 76]);
t("o hover do PV mostra o corte da Fragilidade como parcela negativa",
  deriveAfty(comFrag).partes?.hp?.find((p) => p.label === "Fragilidade Sublime")?.valor, -Math.floor(hpSem / 4));

// Os outros passivos.
const passivos = deriveAfty(ficha("player", 13, {
  attrs: { inteligencia: 18 },
  habilidades: [idCj(2), idCj(2), idCj(8), idCj(43), idCj(103), idCj(89), idCj(90), idCj(10), idCj(91), idCj(92)],
  pericias: { ocultismo: "treinado" },
}));
t("Conhecimento Amaldiçoado pego duas vezes: 4 vagas de Feitiço", aplicado(passivos, idCj(2), "vagasFeitico"), 4);
t("Reação Rápida: metade do mod. de Técnica (+4) até 3", aplicado(passivos, idCj(8), "iniciativa"), 2);
t("Afinidade Icariana: -2 de Defesa", aplicado(passivos, idCj(43), "defesa"), -2);
t("Energia Inacabável: metade do nível de Conjurador", aplicado(passivos, idCj(103), "pe"), 6);
t("Epifania: 2 Aptidões no nível 13", aplicado(passivos, idCj(90), "vagasAptidao"), 2);
t("Olhar Preciso: Faixa T no 9 com dois poderes anteriores da Erudita (mod. 4: +2)", aplicado(passivos, idCj(91), "bonusAcerto"), 2);
t("Elevar Aptidão: 1 nível de Aptidão", aplicado(passivos, idCj(92), "pontosAptidao"), 1);
const precisao = deriveAfty(ficha("player", 26, { habilidades: [idCj(96), idCj(98), idCj(99), idCj(100)] }));
t("Precisão Refinada (metade do BT de Conjurador 8, até 4), Superior, Magistral e Absoluta",
  [96, 98, 99, 100].map((n) => aplicado(precisao, idCj(n), "bonusAcerto")), [4, 2, 2, 2]);
const focal = (nivel) => aplicado(deriveAfty(ficha("player", nivel, { habilidades: [idCj(12)],
  escolhasHabilidade: { [idCj(12)]: [`${idCj(12)}_vontade`] } })), idCj(12), "bonusTR");
t("Energia Focalizada: +1, e metade do BT de Conjurador até 3 a partir do 13", [focal(5), focal(13), focal(17), focal(26)], [1, 2, 3, 3]);
const corporal = deriveAfty(ficha("player", 5, { attrs: { constituicao: 16 }, habilidades: [idCj(36)],
  escolhasHabilidade: { [idCj(36)]: [`${idCj(36)}_natureza`] } }));
t("Afinidade Corporal: Con no PV e +2 em Fortitude", [aplicado(corporal, idCj(36), "hp"), aplicado(corporal, idCj(36), "bonusTR")], [3, 2]);
const energetica = deriveAfty(ficha("player", 5, { habilidades: [idCj(55)] }));
t("Afinidade Energética: BT de PE", aplicado(energetica, idCj(55), "pe"), 3);
const revest = deriveAfty(ficha("player", 9, { habilidades: [idCj(18)], aptidoes: { cl: 1 } }));
t("Revestimento Constante: RD Geral igual ao BT", aplicado(revest, idCj(18), "rdGeral"), 4);
t("Domínio da Técnica Máxima: recarga -1", H.getHabilidade(idCj(82)).efeitos, [{ canal: "recargaTecnicaMaxima", expr: "-1" }]);
t("Técnicas de Combate do Eclesiastes: atributo da Técnica", atributosDasTecnicas([idCj(85)], "sabedoria"), ["sabedoria"]);

/* ============================================================ */
/* 8. SENTIDOS AGUÇADOS E A LENDÁRIA                            */
/* ============================================================ */
const idSentidos = `${GUERRA_NATIVA.id}:tal_sentidos_agucados`;
t("Sentidos Aguçados no pacote nativo", GUERRA_NATIVA.acrescenta.talentos.some((x) => x.id === TALENTO_SENTIDOS_AGUCADOS.id), true);
const dSent = deriveAfty(ficha("player", 5, { talentos: [idSentidos], pericias: { percepcao: "mestre" } }));
t("Sentidos Aguçados: +2 em Percepção", aplicado(dSent, idSentidos, "bonusPericia"), 2);
t("Sentidos Aguçados vale no Eclesiastes", [dSent.talentos.escolhidas.includes(idSentidos), dSent.talentos.inacessiveis.includes(idSentidos)], [true, false]);
t("e não existe fora dele", deriveAfty(ficha("player", 5, { ecl: false, talentos: [idSentidos] })).talentos.escolhidas.includes(idSentidos), false);
const dSentR = deriveAfty(ficha("player", 5, { origem: "restringido", talentos: [idSentidos], pericias: { percepcao: "mestre" } }));
t("Sentidos Aguçados pede energia amaldiçoada", dSentR.talentos.inacessiveis.includes(idSentidos), true);
const apice = getHabilidadeApice("api_forca_do_infinito") ?? null;
const reqApice = apice?.requisitos?.filter((r) => r.tipo === "habilidade") ?? [];
t("a Ápice do Conjurador aceita a Manipulação Perfeita e a Dominância do rework",
  reqApice.map((r) => avaliarRequisitoAltoNivel(r, { habilidades: [idCj(108), idCj(105)] }).ok), [true, true]);

/* ============================================================ */
/* P4. A CAMADA DE CLASSE NOS FEITIÇOS POR PONTOS               */
/* ============================================================ */
const { calcularFeiticoEcl } = await import(E + "feiticos/orcamento.js");
const { linhaDoFeiticoEcl } = await import(E + "feiticos/resumo.js");
const CL = await import(E + "feiticos/classe.js");
const RG_P4 = await import(E + "regras.js");
const { totalFeiticosEcl, totalFeiticosJogador } = await import(R + "afty-feiticos.js");
const feiticoDano = (extra = {}) => criarFeiticoEcl({ nome: "Raio", nd: 13, dano: { tipo: "queimante", resolucao: "tr", tr: "reflexos", dados: 5 }, ...extra });
const calcNa = (d, id) => d.feiticos.ecl.find((x) => x.f.id === id)?.calc;
const linhaNa = (d, id) => d.feiticos.lista.find((x) => x.id === id);
/* Uma classe montada à mão: as linhas valem o número da `expr`, sem o Motor. */
const classeMao = (...linhas) => ({ linhas, avaliar: (l) => Number(l.expr), escolhas: {}, elemento: null });

// Conjuração Aprimorada: ND + BT no convencional, ND + 3 × BT + nível de Conjurador na Técnica Máxima.
const aprimorada = (especs, nd) => {
  const fC = feiticoDano({ id: "conv", nd });
  const fT = feiticoDano({ id: "tm", nd, tecnicaMaxima: true });
  const d = deriveAfty(ficha("player", 26 >= nd ? nd : 26, { especs, feiticosEcl: [fC, fT] }));
  return [calcNa(d, "conv")?.dano?.fixo.total, calcNa(d, "tm")?.dano?.fixo.total];
};
t("Conjuração Aprimorada no 13 com BT 5 e ND 13: +18 e +41", aprimorada([{ id: "conjurador", nivel: 13 }], 13), [18, 41]);
t("Conjuração Aprimorada no 26 com BT 8 e ND 26: +34 e +76", aprimorada([{ id: "conjurador", nivel: 26 }], 26), [34, 76]);
t("Conjurador 1 / Lutador 25 com BT 8 e ND 26: +34 e +51 (o nível real de Conjurador)",
  aprimorada([{ id: "conjurador", nivel: 1 }, { id: "lutador", nivel: 25 }], 26), [34, 51]);
const fTm = feiticoDano({ id: "tmlib", nd: 13, tecnicaMaxima: true, liberacao: { dano: { dados: 2 } } });
const dTmLib = deriveAfty(ficha("player", 13, { feiticosEcl: [fTm] }));
t("a fórmula da Técnica Máxima vale também na Liberação Máxima",
  linhaNa(dTmLib, "tmlib").rolagens.find((r) => r.rotulo === "Liberação Máxima")?.fixo, 41);

// Arcano de Batalha: o maior entre ele e a Conjuração Aprimorada, e o perdedor riscado no hover.
const dArc = deriveAfty(ficha("player", 13, { habilidades: [idCj(1)], feiticosEcl: [feiticoDano({ id: "a" })] }));
t("Arcano de Batalha não acumula com a Conjuração Aprimorada: vale o maior",
  [calcNa(dArc, "a").dano.fixo.total, calcNa(dArc, "a").dano.fixo.partes.map((p) => [p.label, p.valor, !!p.suplantado])],
  [18, [["Conjuração Aprimorada", 18, false], ["Arcano de Batalha", 4, true]]]);
const arcanoSo = calcularFeiticoEcl(feiticoDano({ nd: 1 }), { bt: 5, classe: classeMao(
  { canal: "danoFixoFeiticoEcl", alvo: "dano", expr: "6", nome: "Conjuração Aprimorada", grupoNaoAcumula: "arcanoDeBatalha" },
  { canal: "danoFixoFeiticoEcl", alvo: "dano", expr: "7", nome: "Arcano de Batalha", grupoNaoAcumula: "arcanoDeBatalha" }) });
t("quando o Arcano é maior, ele vence", arcanoSo.dano.fixo.total, 7);

// Manifestação Refinada com fontes de +3 e +2 no mesmo Feitiço: tudo soma.
const manif = calcularFeiticoEcl(feiticoDano(), { bt: 5, classe: classeMao(
  { canal: "distribuicaoFeitico", expr: "1", nome: "Manifestação Refinada" },
  { canal: "distribuicaoFeitico", expr: "3", nome: "Fonte de +3" },
  { canal: "distribuicaoFeitico", expr: "2", nome: "Fonte de +2" }) });
const semClasse = calcularFeiticoEcl(feiticoDano(), { bt: 5 });
t("Manifestação Refinada com fontes de +3 e +2: +6 no orçamento", manif.geral.total - semClasse.geral.total, 6);
t("o orçamento mostra cada fonte de classe no hover",
  manif.geral.partes.slice(-3).map((p) => [p.label, p.valor]), [["Manifestação Refinada", 1], ["Fonte de +3", 3], ["Fonte de +2", 2]]);
const dManif = deriveAfty(ficha("player", 5, { feiticosEcl: [feiticoDano({ id: "m", nd: 5 })] }));
t("Manifestação Refinada na ficha: +1 em todo Feitiço próprio", calcNa(dManif, "m").geral.partes.find((p) => p.label === "Manifestação Refinada")?.valor, 1);

// Fragilidade Sublime: +2 dados com BT 5, antes da divisão e sem custo.
const fDiv = feiticoDano({ id: "div", nd: 13, dano: { tipo: "queimante", dados: 4 }, multiplos: { ativo: true, alvos: 2 } });
const dFrag = deriveAfty(ficha("player", 13, { habilidades: [idCj(4), idCj(22)], pericias: { feiticaria: "treinado" }, feiticosEcl: [feiticoDano({ id: "fr" }), fDiv] }));
t("Fragilidade com BT 5: +2 dados", [calcNa(dFrag, "fr").dano.dados, calcNa(dFrag, "fr").dano.partesDados.find((p) => p.label === "Fragilidade Sublime")?.valor], [7, 2]);
t("os dados de classe entram antes da divisão entre alvos", [calcNa(dFrag, "div").dano.dados, calcNa(dFrag, "div").dano.porParte], [6, 3]);
t("os dados de classe não custam pontos", calcNa(dFrag, "fr").gastos.find((g) => g.id === "danoDados").custo, 5);

// Descontos de PE somando, com o piso de 1 PE.
const desc = (nd, extra = {}) => calcularFeiticoEcl(feiticoDano({ nd, ...extra }), { bt: 5, classe: classeMao(
  { canal: "custoPEFeiticoEcl", alvo: "ativo", expr: "1", nome: "Foco Amaldiçoado (Economia)" },
  { canal: "custoPEFeiticoEcl", alvo: "elemento", expr: "1", nome: "Proficiência Elemental" },
  { canal: "custoPEFeiticoEcl", alvo: "ativo", expr: "2", nome: "Conjuração Eficiente" }) });
t("Economia, Proficiência (sem a marca do elemento) e Eficiente: 10 vira 7", desc(10).pe.total, 7);
t("o piso de 1 PE", [desc(2).pe.total, desc(2).pe.partes.find((p) => p.label === "Custo Mínimo")?.valor], [1, 2]);
const descElem = calcularFeiticoEcl(feiticoDano({ nd: 10 }), { bt: 5, classe: { ...classeMao(
  { canal: "custoPEFeiticoEcl", alvo: "ativo", expr: "1", nome: "Economia" },
  { canal: "custoPEFeiticoEcl", alvo: "elemento", expr: "1", nome: "Proficiência Elemental" }), elemento: "queimante" } });
t("com o elemento da Afinidade, a Proficiência Elemental soma", descElem.pe.total, 8);
const dEco = deriveAfty(ficha("player", 13, { feiticosEcl: [feiticoDano({ id: "e", nd: 10 })],
  habilidades: [idCj(55), idCj(56)], escolhasHabilidade: { [C.BASE_FOCO_AMALDICOADO]: [C.FOCO_ECONOMIA] } }));
t("na ficha: Economia (-1) e Conjuração Eficiente (-2, ND 10 contra BT 5) somam", calcNa(dEco, "e").pe.total, 7);
t("a linha da Ficha cobra o mesmo e mostra as partes", [linhaNa(dEco, "e").custoPE, linhaNa(dEco, "e").custoPEBase,
  linhaNa(dEco, "e").partesCustoPE.map((p) => p.valor).sort((a, b) => a - b)], [7, 10, [-2, -1, 10]]);
const dEcoBaixo = deriveAfty(ficha("player", 13, { feiticosEcl: [feiticoDano({ id: "e", nd: 3 })], habilidades: [idCj(55), idCj(56)] }));
t("Conjuração Eficiente pede ND igual ou maior que o BT", calcNa(dEcoBaixo, "e").pe.total, 3);
// Manipulação Perfeita contra Conjuração Eficiente: a maior redução.
const manip = calcularFeiticoEcl(feiticoDano({ id: "mp", nd: 10 }), { bt: 5, classe: { ...classeMao(
  { canal: "custoPEFeiticoEcl", alvo: "ativo", expr: "2", nome: "Conjuração Eficiente", grupoNaoAcumula: "conjuracaoEficiente" },
  { canal: "custoPEFeiticoEcl", alvo: "escolhido", origem: "mp_dona", expr: "3", nome: "Manipulação Perfeita", grupoNaoAcumula: "conjuracaoEficiente" }),
escolhas: { mp_dona: ["mp"] } } });
t("Manipulação Perfeita não acumula com Conjuração Eficiente", manip.pe.total, 7);
// Dominância: não acumula com outros descontos de custo-base, e disputa sozinha contra a soma.
const domin = (outros) => calcularFeiticoEcl(feiticoDano({ id: "dm", nd: 10 }), { bt: 5, classe: { ...classeMao(
  { canal: "custoPEFeiticoEcl", alvo: "escolhido", origem: "esp", expr: "2", nome: "Dominância em Feitiço", grupoNaoAcumula: CL.NAO_ACUMULA_COM_OUTROS },
  ...outros.map((v, i) => ({ canal: "custoPEFeiticoEcl", alvo: "ativo", expr: String(v), nome: `Outro ${i}` }))),
escolhas: { esp: ["dm"] } } }).pe.total;
t("Dominância vence quando é maior que a soma dos outros, e perde quando não é", [domin([1]), domin([1, 2])], [8, 7]);
// Liberação Máxima: o adicional zero fica zero, e o desconto do adicional para em 1.
const lib = (nd) => calcularFeiticoEcl(feiticoDano({ nd, liberacao: { dano: { dados: 1 } } }), { bt: 5, classe: classeMao(
  { canal: "custoPEFeiticoEcl", alvo: "liberacao", expr: "2", nome: "Supremacia Energética" }) }).liberacao;
t("Supremacia Energética: ND 1 sem adicional fica sem adicional", [lib(1).peExtra, lib(1).peExtraPago], [0, 0]);
t("Supremacia Energética: ND 6 (+3) paga +1, e a Fadiga usa o original", [lib(6).peExtraPago, lib(6).pe.total, lib(6).fadiga], [1, 7, 1]);

// Dano Fixo na rolagem: no impacto inicial, nunca no pulso. O dano por dado vale nos dois.
const fCont = feiticoDano({ id: "ct", nd: 13, dano: { tipo: "queimante", dados: 6, continuo: true },
  auxiliares: [{ efeito: "danoFixo", sentido: "bonus", unidades: 2 }] });
const dRol = deriveAfty(ficha("player", 13, { feiticosEcl: [fCont], escolhasHabilidade: { [C.BASE_FOCO_AMALDICOADO]: [C.FOCO_DESTRUICAO] } }));
const rolCt = linhaNa(dRol, "ct").rolagens;
t("Dano Fixo de classe e comprado no impacto, mais o +1 por dado da Destruição", rolCt[0].fixo, 18 + 6 + 6);
t("o pulso de Dano Contínuo leva só o dano por dado", [rolCt[1].continuacao, rolCt[1].fixo], [true, 3]);
t("as partes da rolagem nomeiam cada fonte", rolCt[0].partes.map((p) => p.label),
  ["Conjuração Aprimorada", "Dano Fixo Comprado (2 × 3)", "Foco Amaldiçoado (Destruição) (1 × 6)"]);
t("o valor da linha mostra o fixo", linhaNa(dRol, "ct").valor, "6d10+30");
const fDiv2 = feiticoDano({ id: "d2", nd: 13, dano: { tipo: "queimante", dados: 6 }, multiplos: { ativo: true, alvos: 2 } });
const dDiv2 = deriveAfty(ficha("player", 13, { feiticosEcl: [fDiv2] }));
t("dividido entre alvos, cada parte leva o Dano Fixo uma vez", [linhaNa(dDiv2, "d2").rolagens[0].vezes, linhaNa(dDiv2, "d2").rolagens[0].fixo], [2, 18]);

// Marcas: Psíquico no editor, alvo único e o elemento pelo tipo de dano.
const fPsi = criarFeiticoEcl({ id: "psi", nome: "Mente", nd: 9, marcas: { psiquico: true }, dano: { tipo: "psiquico", dados: 3 } });
const fNao = criarFeiticoEcl({ id: "nao", nome: "Soco", nd: 9, dano: { tipo: "impacto", dados: 3 } });
t("a marca sobrevive à normalização e à Liberação", [criarFeiticoEcl({ marcas: { corporal: true } }).marcas.corporal,
  (await import(E + "feiticos/modelo.js")).aplicarLiberacaoEcl({ marcas: { protecao: true } }).marcas.protecao], [true, true]);
const dPsi = deriveAfty(ficha("player", 9, { habilidades: [idCj(30), idCj(31), idCj(32)], feiticosEcl: [fPsi, fNao],
  escolhasHabilidade: { [idCj(30)]: [`${idCj(30)}_natureza`] } }));
t("Proficiência e Intrusão Psíquica só no Feitiço marcado", [calcNa(dPsi, "psi").pe.total, calcNa(dPsi, "nao").pe.total,
  calcNa(dPsi, "psi").cdClasse.total, calcNa(dPsi, "nao").cdClasse.total], [8, 9, 1, 0]);
t("a CD da linha soma a de classe, com as partes", [Number(linhaNa(dPsi, "psi").propriedades.find((p) => p.id === "cd")?.valor) - Number(linhaNa(dPsi, "nao").propriedades.find((p) => p.id === "cd")?.valor),
  linhaNa(dPsi, "psi").cdFeitico.partes.at(-1)], [1, { label: "Intrusão Psíquica", valor: 1 }]);
t("marcas do Feitiço", [[...CL.marcasDoFeiticoEcl(criarFeiticoEcl({ nd: 3, dano: { tipo: "queimante", dados: 2 } }), { elemento: "queimante" })].sort(),
  [...CL.marcasDoFeiticoEcl(criarFeiticoEcl({ nd: 3, area: { ativa: true }, dano: { dados: 2 } }))].sort()],
[["alvoUnico", "ativo", "dano", "elemento"], ["ativo", "dano"]]);

// Escolha que aponta Feitiços: Especialista em Feitiço, e a Dominância no mesmo Feitiço.
const dEsp = deriveAfty(ficha("player", 9, { habilidades: [idCj(4), idCj(105)], pericias: { feiticaria: "treinado" },
  feiticosEcl: [fNao, fPsi], escolhasHabilidade: { [idCj(4)]: ["nao"] } }));
t("a escolha do Especialista lista os Feitiços da ficha", dEsp.feiticos.escolhasEcl[idCj(4)].opcoes.map((o) => [o.id, o.nome]), [["nao", "Soco"], ["psi", "Mente"]]);
t("Especialista em Feitiço: +2 de CD só no escolhido", [calcNa(dEsp, "nao").cdClasse.total, calcNa(dEsp, "psi").cdClasse.total], [2, 0]);
t("Dominância: metade do BT 4 no Feitiço do Especialista", [calcNa(dEsp, "nao").pe.total, calcNa(dEsp, "psi").pe.total], [7, 9]);
t("a escolha guarda o Feitiço na ficha", dEsp.habilidades.escolhas.mapa[idCj(4)], ["nao"]);
const dManip = deriveAfty(ficha("player", 17, { habilidades: [idCj(108)], feiticosEcl: [fNao, fPsi] }));
t("Manipulação Perfeita escolhe até o BT de Conjurador", dManip.feiticos.escolhasEcl[idCj(108)].niveis.length, 6);
const dPerf = deriveAfty(ficha("player", 17, { habilidades: [idCj(89), idCj(90), idCj(92), idCj(94), idCj(97)], pericias: { feiticaria: "mestre" },
  feiticosEcl: [fNao, fPsi], escolhasHabilidade: { [idCj(97)]: ["psi"] } }));
t("Conjuração Perfeita: metade do BT de Conjurador (6) em pontos só no escolhido",
  [calcNa(dPerf, "psi").geral.partes.find((p) => p.label === "Conjuração Perfeita")?.valor ?? 0,
    calcNa(dPerf, "nao").geral.partes.find((p) => p.label === "Conjuração Perfeita")?.valor ?? 0], [3, 0]);

// Destino: os pontos de Liberação Transcendente só compram dados de dano da Liberação.
const fTr = feiticoDano({ id: "tr", nd: 13, liberacao: { dano: { dados: 3 }, alcance: { distancia: true, pontos: 4 } } });
const cTr = calcularFeiticoEcl(fTr, { bt: 5, classe: classeMao(
  { canal: "distribuicaoFeitico", alvo: "dano+liberacao", destino: "danoDados", expr: "3", nome: "Liberação Transcendente" }) });
const fonteTr = cTr.fontes.find((x) => x.id === "classeLib:danoDados");
t("Liberação Transcendente: fonte própria na Liberação, paga só os dados", [fonteTr?.total, fonteTr?.gasto,
  cTr.gastos.find((g) => g.id === "lib:danoDados").pagoPor.map((p) => p.fonte)], [3, 3, ["classeLib:danoDados"]]);

// O `destino` chega do catálogo pelo derive (o coletor de efeitos não o perde).
const dTr = deriveAfty(ficha("player", 13, { habilidades: [idCj(76), idCj(77), idCj(79), idCj(81)],
  feiticosEcl: [feiticoDano({ id: "trd", nd: 13, liberacao: { dano: { dados: 3 } } })] }));
t("na ficha, Liberação Transcendente abre a fonte dos dados da Liberação (metade do BT de Conjurador 5)",
  [calcNa(dTr, "trd").fontes.find((x) => x.id === "classeLib:danoDados")?.total, calcNa(dTr, "trd").fontes.find((x) => x.id === "liberacao")?.partes.some((p) => p.label === "Liberação Transcendente")],
  [2, false]);

// A contagem de Feitiços (decisão 20).
t("Conjurador 5 / Lutador 5: 10 Feitiços", totalFeiticosEcl(10, { nivelConjurador: 5 }).total, 10);
t("Conjurador 5 / Lutador 5 na ficha, com as partes", (() => {
  const o = deriveAfty(ficha("player", 10, { especs: [{ id: "conjurador", nivel: 5 }, { id: "lutador", nivel: 5 }] })).orcamentoHabilidades;
  return [o.proprioFeiticoAtivo, o.proprioFeitico, o.proprioFeiticoPartes.map((p) => p.valor)];
})(), [true, 10, [2, 5, 2, 1]]);
t("sem Conjurador vale a cadência dos níveis pares", totalFeiticosEcl(10, { nivelConjurador: 0 }).total, totalFeiticosJogador(10).total);
t("marcos 10 e 20: Conjurador 20 tem 24", totalFeiticosEcl(20, { nivelConjurador: 20 }).total, 24);
const oCri = deriveAfty(ficha("afty", 10, { especs: [{ id: "conjurador", nivel: 5 }, { id: "lutador", nivel: 5 }] })).orcamentoHabilidades;
t("na Criatura do Eclesiastes o Feitiço também tem caixa próprio", [oCri.proprioFeiticoAtivo, oCri.proprioFeitico], [true, 10]);
const oFora = deriveAfty(ficha("afty", 10, { ecl: false, especs: [{ id: "conjurador", nivel: 5 }, { id: "lutador", nivel: 5 }] })).orcamentoHabilidades;
t("fora do Eclesiastes a Criatura segue no contador comum", [oFora.proprioFeiticoAtivo, oFora.proprioFeitico], [false, 0]);

// Os canais novos são do Eclesiastes, e a linha da Ficha traz o que o P5 e o P6 leem.
t("os sete canais só no Eclesiastes", CL.CANAIS_FEITICO_ECL.every((id) => RG_P4.CANAIS_SO_ECLESIASTES.includes(id)), true);
t("a linha traz Dano Fixo, RD ignorada e o custo preparado", (() => {
  const d = deriveAfty(ficha("player", 9, { habilidades: [idCj(104), idCj(2), idCj(76), idCj(77), idCj(78)],
    feiticosEcl: [feiticoDano({ id: "u", nd: 3 })] }));
  const l = linhaNa(d, "u");
  return [l.danoFixoFeitico?.total, l.ignoraRD?.total, l.rolagens[0].ignoraRD?.total, l.custoPEPreparado];
})(), [7, 4, 4, 1]);

/* P5: usos, estado de sessão, Inscrição congelada e Fluxo Amaldiçoado. */
const S = await import(R + "ficha/ficha-sessao.js");
const U = await import(R + "ficha/ficha-conteudo-conjurador-ecl.js");
const K = await import(R + "ficha/ficha-concentracao.js");
const { opcoesDeriveDaSessao } = await import(R + "ficha/ficha-opcoes-derive.js");
const { usa, encerraUso } = await import(R + "ficha/ficha-uso.js");
const poderesP5 = (...ids) => ({
  eclesiastes: true, bt: 5, maestria: 5, hp: 100, hpBase: 100, pe: 20,
  contextoDsl: { bt_conjurador: 3, nivel_conjurador: 13, mod_tecnica: 4 }, habilidades: { efetivas: ids.map(idCj) },
});
const baseReserva = poderesP5(101);
const reservaAvancada = poderesP5(101, 107);
for (const [d, valores] of [[baseReserva, [2, 5]], [reservaAvancada, [5, 10]]]) {
  const s = S.sessaoEmBranco(d);
  t("reserva por descanso", ["curto", "longo"].map((tipo) => S.descansar(s, d, { tipo }).conjuradorEcl.reservaEnergia), valores);
}
let sP5 = { ...S.descansar(S.sessaoEmBranco(reservaAvancada), reservaAvancada), peAtual: 18 };
let rP5 = U.usaPoderEcl(sP5, reservaAvancada, { id: idCj(101) }, { opId: "reserva", registraAcao: true });
t("transferência avançada respeita o máximo e usa ação bônus", [rP5.aplicado, rP5.acao, rP5.sessao.peAtual, rP5.sessao.conjuradorEcl.reservaEnergia], [true, "bonus", 20, 8]);
sP5 = { ...rP5.sessao, peAtual: 10 };
t("transferência fica gasta na cena", U.usaPoderEcl(sP5, reservaAvancada, { id: idCj(101) }, { opId: "reserva-2" }).codigo, "limite");

const dTemp = poderesP5(9, 28, 61);
sP5 = { ...S.sessaoEmBranco(dTemp), peAtual: 2 };
for (const n of [9, 28, 61]) sP5 = U.usaPoderEcl(sP5, dTemp, { id: idCj(n), valor: 3 }, { opId: `temp-${n}` }).sessao;
t("as três fontes de PE temporário somam", [S.peTempTotal(sP5), Object.values(sP5.peTempFontes)], [10, [2, 3, 5]]);
t("PE temporários do Conjurador não pagam outros poderes", S.gastaPe(sP5, 2).peTempFontes, sP5.peTempFontes);
t("só Feitiço elemental pode gastar Soberania", Object.keys(S.fontesPeElegiveis(sP5, { feiticoEcl: true })), [idCj(9), idCj(61)]);
t("a próxima conjuração consome Zelo e Última Reserva", Object.values(S.registraConjuracaoEcl(sP5, "a").peTempFontes), [3]);
t("último Feitiço de dano fica na cena", S.registraFeiticoDano(sP5, "a").conjuradorEcl.ultimoFeiticoDanoId, "a");
t("uma cena nova limpa último Feitiço e PE temporário", S.iniciaCombate(S.registraFeiticoDano(sP5, "a"), dTemp).conjuradorEcl.ultimoFeiticoDanoId, null);

const fichaFamiliar = ficha("player", 13, { habilidades: [idCj(11)], escolhasHabilidade: { [idCj(11)]: [`${idCj(11)}_gato`] } });
const dFamiliar = deriveAfty(fichaFamiliar);
const sFamiliar = S.sessaoEmBranco(dFamiliar);
const furtividade = (s) => deriveAfty(fichaFamiliar, opcoesDeriveDaSessao(s)).testes.pericias.find((p) => p.id === "furtividade").bonus;
const presente = U.defineFamiliarPresenteEcl(sFamiliar, dFamiliar, true);
t("Familiar Gato liga e desliga o bônus de Furtividade", [furtividade(presente) - furtividade(sFamiliar), furtividade(U.defineFamiliarPresenteEcl(presente, dFamiliar, false)) - furtividade(sFamiliar)], [2, 0]);

const danoInscrito = criarFeiticoEcl({ id: "inscrito", nome: "Centelha", nd: 3, dano: { dados: 1, tipo: "queimante" } });
const dInscricao = { ...deriveAfty(ficha("player", 13, { feiticosEcl: [danoInscrito] })), ...poderesP5(63, 64, 66, 67, 68) };
const sSemInscricao = S.sessaoEmBranco(dInscricao);
sP5 = sSemInscricao;
for (let n = 0; n < 3; n++) {
  rP5 = U.inscreveFeiticoEcl(sP5, dInscricao, { objeto: `Anel ${n}`, feiticoId: danoInscrito.id, descontarPE: true }, { opId: `anel-${n}` });
  t(`inscrição ${n + 1} cobra metade do custo integral arredondada para cima`, [rP5.aplicado, rP5.custo?.pe?.cobrado], [true, 2]);
  sP5 = rP5.sessao;
}
t("o BT de Conjurador limita os objetos", U.inscreveFeiticoEcl(sP5, dInscricao, { objeto: "Excesso", feiticoId: danoInscrito.id }, { opId: "excesso" }).aplicado, false);
danoInscrito.nome = "Editado";
const dEditada = { ...dInscricao, feiticos: deriveAfty(ficha("player", 13, { feiticosEcl: [danoInscrito] })).feiticos };
rP5 = U.liberaInscricaoEcl(sP5, dEditada, { inscricaoId: "anel-0", sucesso: false }, { opId: "falhou-anel" });
t("inscrição congelada é consumida ao falhar", [rP5.aplicado, rP5.sucesso, rP5.inscricao?.versao.nome, U.inscricoesEclDe(rP5.sessao).length], [true, false, "Centelha", 2]);
const liberadaP5 = U.liberaInscricaoEcl(rP5.sessao, dEditada, { inscricaoId: "anel-1", rng: () => 0 }, { opId: "liberou-anel" });
t("a liberação bem-sucedida rola a linha congelada e não cobra novamente", [liberadaP5.rolagens?.[0]?.rotulo,
  liberadaP5.parametros.diasDeTrabalho, liberadaP5.sessao.peAtual, liberadaP5.sessao.conjuradorEcl.ultimoFeiticoDanoId],
["Centelha", 2, rP5.sessao.peAtual, "inscrito"]);
const pRessoa = { id: "outro", sessao: sSemInscricao, derived: dInscricao };
const ressoa = U.inscreveFeiticoEcl(sSemInscricao, dInscricao, { objeto: "Primeiro", feiticoId: danoInscrito.id, origem: pRessoa, transcendente: true }, { opId: "outro-1" });
t("objetos de terceiro contam dentro do limite total", [ressoa.aplicado, U.inscreveFeiticoEcl(ressoa.sessao, dInscricao,
  { objeto: "Segundo", feiticoId: danoInscrito.id, origem: pRessoa, transcendente: true }, { opId: "outro-2" }).aplicado], [true, false]);

const dConc = poderesP5(21);
const iniciarConc = (s, d, id) => usa(s, d, { id, nome: id, duracao: { ate: "cena" }, concentracao: true }, { opId: `conc-${id}` });
sP5 = iniciarConc(S.sessaoEmBranco(dConc), dConc, "Primeira").sessao;
t("sem Fluxo ou fora da edição só cabe uma Concentração", [poderesP5(), { ...dConc, eclesiastes: false }]
  .map((d) => iniciarConc(sP5, d, "Segunda").codigo), ["concentrado", "concentrado"]);
sP5 = iniciarConc(sP5, dConc, "Segunda").sessao;
t("Fluxo mantém duas Concentrações e recusa uma terceira", [K.concentracoesDe(S.normalizaSessao(sP5, dConc)).map((c) => c.id), iniciarConc(sP5, dConc, "Terceira").codigo], [["Primeira", "Segunda"], "concentrado"]);
const pendenteP5 = K.abreTesteDeConcentracao(sP5, "dano", { valor: 20 }).sessao;
const soSegundaP5 = encerraUso(pendenteP5, dConc, "Primeira", { opId: "para-primeira" }).sessao;
t("encerrar a primeira preserva o teste da segunda", [K.concentracoesDe(soSegundaP5).map((c) => c.id), K.testeDeConcentracaoPendente(soSegundaP5)?.cd], [["Segunda"], 10]);
const falhaP5 = K.resolveTesteDeConcentracao(pendenteP5, dConc, { total: 9, opId: "falha-conc" });
t("um teste falho encerra ambos os usos", [falhaP5.sucesso, K.concentracoesDe(falhaP5.sessao), Object.keys(falhaP5.sessao.uso.ativos)], [false, [], []]);

const dSac = poderesP5(106);
sP5 = { ...S.sessaoEmBranco(dSac), peAtual: 10 };
rP5 = U.usaPoderEcl(sP5, dSac, { id: idCj(106), valor: 2 }, { opId: "sac", registraAcao: true });
t("Sacrifício recupera PE sem dano e bloqueia a cura até o Longo", [rP5.aplicado, rP5.sessao.hpAtual, rP5.sessao.peAtual,
  K.testeDeConcentracaoPendente(rP5.sessao), S.aplicaCura(rP5.sessao, 20, dSac.hp).hpAtual,
  ...["curto", "longo"].map((tipo) => S.descansar(rP5.sessao, dSac, { tipo }).hpAtual)], [true, 94, 12, null, 94, 94, 100]);

/* ============================================================ */
/* P6. AS AUTOMAÇÕES DE DANO E A RD IGNORADA NO ENCONTRO        */
/* ============================================================ */
const { rolarDano } = await import(R + "ficha/ficha-rolagem.js");
const { prepararRolagem } = await import(R + "ficha/abas-g2/rolagem-g2.js");
const { pedidoFeitico } = await import(R + "ficha/abas-g2/rolagens-acoes.js");
const { linhaSemMesaEcl } = await import(E + "feiticos/resumo.js");
const { motorAfty, rdDoDanoNoEncontro } = await import(R + "encontros/motores/afty.js");
const MOD = await import(R + "encontros/modelo.js");
const OP = await import(R + "encontros/operacoes.js");
const { mundoDe } = await import(R + "encontros/redutor.js");

/* Sorteio escrito à mão: cada número pedido vira o próximo dado de `faces`. */
const dadosFixos = (faces, ...valores) => { let i = 0; return () => (valores[i++] - 0.5) / faces; };
const semHora = ({ id: _id, ts: _ts, ...r }) => r;

/* ---------- A Explosão Encadeada, com o texto do autor ---------- */
t("o texto de CJ076 é o do autor (2026-11-29)", TEXTOS.find((x) => x.id === idCj(76)).descricao,
  "Um bom desempenho em uma conjuração o permite aumentar o poder destrutivo, encadeando a força. Ao rolar o dano máximo em um dado de dano de um Feitiço de dano, você rola mais um dado de dano de mesmo valor, adicionando o resultado ao total de dano. Tal habilidade funciona apenas uma vez por dado do Feitiço: caso role-se um dado adicional por causa de Explosão Encadeada, e tal seja dano máximo, não se ativa novamente.");
const exp = rolarDano({ rotulo: "x", dados: 3, faces: 10, fixo: 2, explosao: { fixoPorDado: 0 } }, dadosFixos(10, 10, 1, 10, 10, 5));
t("cada dado no máximo rola mais um, e o dado gerado no máximo não explode",
  [exp.dados, exp.total, exp.explosao], [[10, 1, 10, 10, 5], 38, { dados: [10, 5], fixo: 0 }]);
const cinco = rolarDano({ rotulo: "x", dados: 5, faces: 8, explosao: {} }, dadosFixos(8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8));
t("sem teto por rodada nem por BT: cinco máximos geram cinco dados, e só cinco", [cinco.dados.length, cinco.total], [10, 80]);
const maxima = rolarDano({ rotulo: "x", dados: 3, faces: 10, fixo: 2, explosao: { fixoPorDado: 4 } }, dadosFixos(10, 10, 1, 10, 3, 5));
t("Explosão Máxima: +4 por dado gerado", [maxima.total, maxima.explosao.fixo, maxima.fixo], [39, 8, 10]);
const nada = rolarDano({ rotulo: "x", dados: 2, faces: 10, explosao: { fixoPorDado: 4 } }, dadosFixos(10, 3, 9));
t("sem máximo, nada é gerado", [nada.dados, nada.total, nada.explosao], [[3, 9], 12, undefined]);
t("sem o campo, a rolagem é a de sempre, com a marca explosiva só no texto",
  (() => { const r = rolarDano({ rotulo: "x", dados: 2, faces: 6, explosiva: true }, dadosFixos(6, 6, 6, 6)); return [r.dados, r.total, r.formula]; })(),
  [[6, 6], 12, "2d6!"]);
t("a cura não explode", rolarDano({ rotulo: "x", dados: 1, faces: 8, tom: "cura", explosao: {} }, dadosFixos(8, 8, 8)).dados, [8]);

const conj = (nd, ids, feiticos, extra = {}) => ficha("player", nd, { habilidades: ids.map(idCj), feiticosEcl: feiticos, ...extra });
const naMesa = (f, mudar = {}) => {
  const base = deriveAfty(f);
  const s = { ...S.sessaoEmBranco(base), rodada: 1, ...mudar };
  return { base, s, d: deriveAfty(f, opcoesDeriveDaSessao(s)) };
};
const rederiva = (f, s) => deriveAfty(f, opcoesDeriveDaSessao(s));
const impacto = (d, id) => linhaNa(d, id).rolagens[0];
const fx = (id, extra = {}) => feiticoDano({ id, nd: 9, ...extra });

const fExp = conj(13, [76, 77, 78, 80], [fx("x"), criarFeiticoEcl({ id: "cu", nome: "Cura", nd: 9, cura: { dados: 3 } })]);
const dExp = deriveAfty(fExp);
t("os poderes da rota estão válidos", dExp.habilidades.inacessiveis.filter((h) => [idCj(76), idCj(80)].includes(h)), []);
t("a rolagem do Feitiço de dano sai explosiva com +4 por dado", [impacto(dExp, "x").explosiva, impacto(dExp, "x").explosao], [true, { fixoPorDado: 4 }]);
t("só com a Explosão Encadeada, o fixo é zero", impacto(deriveAfty(conj(13, [76], [fx("x")])), "x").explosao, { fixoPorDado: 0 });
t("sem o poder, nada explode", [impacto(deriveAfty(conj(13, [], [fx("x")])), "x").explosao, impacto(deriveAfty(conj(13, [], [fx("x")])), "x").explosiva], [undefined, undefined]);
t("a cura não leva explosão", linhaNa(dExp, "cu").rolagens[0].explosao, undefined);
const fPulso = conj(9, [76], [fx("p", { dano: { tipo: "queimante", dados: 6, continuo: true } })]);
const dPulso = deriveAfty(fPulso);
t("o pulso também explode, sem mudar os dados dele", [linhaNa(dPulso, "p").rolagens[1].explosiva, linhaNa(dPulso, "p").rolagens[1].dados], [true, 3]);

/* O caminho inteiro do clique: o pedido da aba, a preparação do G2 e o rolador. */
const sExp = S.sessaoEmBranco(dExp);
const linhaX = linhaNa(dExp, "x");
const prova = prepararRolagem(pedidoFeitico(linhaX, linhaX.rolagens[0], 0, 1), { sessao: sExp, derived: dExp });
const faces = linhaX.rolagens[0].faces;
const rolX = rolarDano(prova.pronta, () => 0.999);
t("o clique rola com a explosão e guarda o recibo do Feitiço",
  [rolX.dados.length, rolX.explosao.fixo, rolX.feiticoEcl.feiticoId, rolX.feiticoEcl.tipoDano, rolX.total],
  [2 * linhaX.rolagens[0].dados, 4 * linhaX.rolagens[0].dados, "x", "queimante",
    2 * linhaX.rolagens[0].dados * faces + 4 * linhaX.rolagens[0].dados + linhaX.rolagens[0].fixo]);

/* ---------- Ciclagem Maldita ---------- */
const fCic = conj(9, [76, 77], [fx("x", { liberacao: { dano: { dados: 2 } } }), fx("y", { liberacao: { dano: { dados: 2 } } }), fx("z")]);
const cic = (ultimo, mudar = {}) => {
  const { s, d } = naMesa(fCic, mudar);
  const sessao = { ...s, conjuradorEcl: { ...s.conjuradorEcl, ultimoFeiticoDanoId: ultimo } };
  return { s: sessao, d: rederiva(fCic, sessao) };
};
const dadosDe = (d, ids = ["x", "y", "z"]) => ids.map((id) => impacto(d, id).dados);
t("sem conjuração anterior na cena, sem Ciclagem", dadosDe(cic(null).d), [5, 5, 5]);
t("com BT 4, Feitiço diferente do último ganha 2 dados e o mesmo não", dadosDe(cic("x").d), [5, 7, 7]);
const libDe = (d, id) => linhaNa(d, id).rolagens.find((r) => r.rotulo === "Liberação Máxima").dados;
t("a Liberação Máxima do mesmo Feitiço não conta como diferente", [libDe(cic("x").d, "x"), libDe(cic("x").d, "y")], [7, 9]);
t("sem sessão (criador), nada liga", dadosDe(deriveAfty(fCic)), [5, 5, 5]);
let m = cic("x");
let sC = S.registraDanoEcl(m.s, impacto(m.d, "y").feiticoEcl);
let dC = rederiva(fCic, sC);
t("rolar o impacto marca a vez da rodada e o último Feitiço",
  [sC.conjuradorEcl.ciclagemRodada, sC.conjuradorEcl.ultimoFeiticoDanoId, dadosDe(dC)], [1, "y", [5, 5, 5]]);
t("na rodada seguinte, um Feitiço diferente ganha de novo", dadosDe(rederiva(fCic, { ...sC, rodada: 2 })), [7, 5, 7]);
t("a Liberação Máxima rolada também conta a conjuração", (() => {
  const s = S.registraDanoEcl(m.s, linhaNa(m.d, "y").rolagens.find((r) => r.rotulo === "Liberação Máxima").feiticoEcl);
  return [s.conjuradorEcl.ultimoFeiticoDanoId, s.conjuradorEcl.ciclagemRodada];
})(), ["y", 1]);
t("o pulso não conjura nada", S.registraDanoEcl(m.s, { ...impacto(m.d, "y").feiticoEcl, parte: "pulso" }), m.s);
t("o fim da cena esquece a Ciclagem", (() => {
  const s = S.aplicaPatchCombate(sC, { ativo: false }).conjuradorEcl;
  return [s.ultimoFeiticoDanoId, s.ciclagemRodada, s.conjuracaoDano, s.ciclagemNosPulsos];
})(), [null, null, null, []]);
t("o descanso também", ["curto", "longo"].map((tipo) => S.descansar(sC, m.base ?? m.d, { tipo }).conjuradorEcl.ciclagemRodada), [null, null]);

// Dividido: as partes da mesma conjuração seguem com a Ciclagem, e a terceira rolagem é conjuração nova.
const fDivC = conj(9, [76, 77], [fx("x"), fx("w", { dano: { tipo: "queimante", dados: 6 }, multiplos: { ativo: true, alvos: 2 } })]);
const mesaDiv = naMesa(fDivC);
let sD = { ...mesaDiv.s, conjuradorEcl: { ...mesaDiv.s.conjuradorEcl, ultimoFeiticoDanoId: "x" } };
const passos = [];
for (let i = 0; i < 3; i += 1) {
  const d = rederiva(fDivC, sD);
  passos.push([impacto(d, "w").dados, impacto(d, "w").vezes]);
  sD = S.registraDanoEcl(sD, impacto(d, "w").feiticoEcl);
}
t("os dados entram antes da divisão e valem nas duas partes da conjuração", passos, [[4, 2], [4, 2], [3, 2]]);

// O pulso segue os dados da conjuração que o criou.
const fPulsoC = conj(9, [76, 77], [fx("x"), fx("p", { dano: { tipo: "queimante", dados: 6, continuo: true } })]);
const mesaP = naMesa(fPulsoC);
let sP = { ...mesaP.s, conjuradorEcl: { ...mesaP.s.conjuradorEcl, ultimoFeiticoDanoId: "x" } };
sP = S.registraDanoEcl(sP, impacto(rederiva(fPulsoC, sP), "p").feiticoEcl);
t("o pulso da conjuração com Ciclagem leva a metade dos 8 dados, também na rodada seguinte",
  [1, 2].map((rodada) => linhaNa(rederiva(fPulsoC, { ...sP, rodada }), "p").rolagens[1].dados), [4, 4]);
sP = S.registraDanoEcl({ ...sP, rodada: 2 }, impacto(rederiva(fPulsoC, { ...sP, rodada: 2 }), "p").feiticoEcl);
t("a conjuração seguinte sem Ciclagem volta o pulso a 3", linhaNa(rederiva(fPulsoC, sP), "p").rolagens[1].dados, 3);

// Com a Destruição Focada não acumula, e a vez da Ciclagem fica guardada.
const fDf = conj(9, [76, 77, 78], [fx("x"), fx("y")]);
const mesaDf = naMesa(fDf);
const sDf = { ...mesaDf.s, conjuradorEcl: { ...mesaDf.s.conjuradorEcl, ultimoFeiticoDanoId: "x" } };
const dDf = rederiva(fDf, sDf);
t("Ciclagem e Destruição Focada: metade do BT uma vez só", [impacto(dDf, "y").dados, impacto(dDf, "y").feiticoEcl.ciclagem], [7, false]);
t("e a vez da Ciclagem não é gasta", S.registraDanoEcl(sDf, impacto(dDf, "y").feiticoEcl).conjuradorEcl.ciclagemRodada, null);

/* ---------- Esplendor da Ruína ---------- */
const fEsp = conj(9, [43, 44], [fx("x", { dano: { tipo: "queimante", dados: 5, continuo: true } })]);
const hpEsp = deriveAfty(fEsp).hp;
const fixoEm = (f, hpAtual) => impacto(naMesa(f, { hpAtual }).d, "x").fixo;
const metadeEsp = Math.floor(hpEsp / 2);
t("Esplendor: na metade do PV soma o BT no impacto, um acima não",
  [fixoEm(fEsp, metadeEsp) - fixoEm(fEsp, metadeEsp + 1), fixoEm(fEsp, metadeEsp + 1) === fixoEm(fEsp, hpEsp)], [4, true]);
t("Esplendor não entra no pulso", naMesa(fEsp, { hpAtual: 1 }).d.feiticos.lista.find((l) => l.id === "x").rolagens[1].fixo, undefined);
const fFrag = conj(13, [4, 22, 43, 44], [fx("x")], { pericias: { feiticaria: "treinado" } });
const dFragEsp = deriveAfty(fFrag);
const original = deriveAfty(conj(13, [4, 43, 44], [fx("x")], { pericias: { feiticaria: "treinado" } })).hp;
const meio = Math.floor(original / 2);
t("a Fragilidade corta o máximo, e o Esplendor segue o PV original",
  [dFragEsp.hp < original, meio > Math.floor(dFragEsp.hp / 2), fixoEm(fFrag, meio) - fixoEm(fFrag, meio + 1)], [true, true, 5]);

/* ---------- Supremacia Icariana ---------- */
const fSup = conj(17, [4, 22, 43, 44, 45, 46, 47], [fx("x")], { pericias: { feiticaria: "mestre" } });
const dSup = deriveAfty(fSup);
t("a cadeia Icariana está válida", dSup.habilidades.inacessiveis.filter((h) => C.ehHabilidadeConjuradorEcl(h)), []);
const quarto = Math.floor(dSup.hp / 4);
const dadosSup = (hpAtual) => impacto(naMesa(fSup, { hpAtual }).d, "x").dados;
t("Supremacia: em um quarto do PV vigente a Fragilidade vale o BT, um acima não",
  [dadosSup(quarto), dadosSup(quarto + 1), dSup.maestria], [5 + 1 + 6, 5 + 1 + 3, 6]);
// "Verifique o gatilho após pagar sacrifícios da conjuração": a Soberania Icariana tira um quarto, e a linha já muda.
const antesDoSacrificio = naMesa(fSup, { hpAtual: quarto + Math.floor(dSup.hp / 4) });
const sacrificio = U.usaPoderEcl(antesDoSacrificio.s, antesDoSacrificio.d, { id: idCj(46) }, { opId: "soberania", registraAcao: true });
t("depois do sacrifício da Soberania Icariana a Supremacia liga",
  [impacto(antesDoSacrificio.d, "x").dados, sacrificio.aplicado, sacrificio.sessao.hpAtual, impacto(rederiva(fSup, sacrificio.sessao), "x").dados], [9, true, quarto, 12]);

/* ---------- Ofensiva Irrestrita e a RD ignorada na linha ---------- */
const fOf = conj(9, [43, 44, 45], [fx("x"), fx("y")]);
const mesaOf = naMesa(fOf);
t("sem o uso, sem penetração", impacto(mesaOf.d, "x").ignoraRD, undefined);
const armada = U.usaPoderEcl(mesaOf.s, mesaOf.d, { id: idCj(45) }, { opId: "ofensiva", registraAcao: true });
const dArmada = rederiva(fOf, armada.sessao);
t("o uso arma o dobro do BT no impacto desta rodada",
  [armada.aplicado, impacto(dArmada, "x").ignoraRD.total, impacto(dArmada, "x").feiticoEcl.ignoraRD], [true, 8, 8]);
t("armar duas vezes na rodada é recusado", U.usaPoderEcl(armada.sessao, dArmada, { id: idCj(45) }, { opId: "ofensiva-2" }).erro, "Ofensiva Já Preparada");
t("na rodada seguinte, sem conjurar, ela passou", impacto(rederiva(fOf, { ...armada.sessao, rodada: 2 }), "x").ignoraRD, undefined);
const gasta = S.registraDanoEcl(armada.sessao, impacto(dArmada, "x").feiticoEcl);
t("uma conjuração consome a Ofensiva", [gasta.conjuradorEcl.ofensivaRodada, impacto(rederiva(fOf, gasta), "y").ignoraRD], [null, undefined]);
const fOfDf = conj(9, [43, 44, 45, 76, 77, 78], [fx("x")]);
const mesaOfDf = naMesa(fOfDf);
const armadaDf = U.usaPoderEcl(mesaOfDf.s, mesaOfDf.d, { id: idCj(45) }, { opId: "ofensiva-df" });
const rdDf = impacto(rederiva(fOfDf, armadaDf.sessao), "x").ignoraRD;
t("Ofensiva e Destruição Focada não acumulam a penetração: vale a maior",
  [impacto(mesaOfDf.d, "x").ignoraRD.total, rdDf.total, rdDf.partes.filter((p) => p.suplantado).map((p) => p.valor)], [4, 8, [4]]);

/* ---------- A Inscrição não congela o que é da conjuração ---------- */
const fIns = conj(9, [76, 77], [fx("x"), fx("y")]);
const mesaIns = naMesa(fIns);
const sIns = { ...mesaIns.s, conjuradorEcl: { ...mesaIns.s.conjuradorEcl, ultimoFeiticoDanoId: "x" } };
const dIns = rederiva(fIns, sIns);
t("a linha com mesa guarda a versão sem ela", [impacto(dIns, "y").dados, linhaSemMesaEcl(linhaNa(dIns, "y")).rolagens[0].dados,
  linhaSemMesaEcl(linhaNa(dIns, "y")).valor, linhaNa(dIns, "x").semMesa], [7, 5, linhaNa(mesaIns.d, "y").valor, undefined]);
const dComOficio = { ...dIns, habilidades: { ...dIns.habilidades, efetivas: [...dIns.habilidades.efetivas, idCj(63)] } };
const inscrito = U.inscreveFeiticoEcl(sIns, dComOficio, { objeto: "Selo", feiticoId: "y" }, { opId: "inscreve-y" });
t("a Inscrição congela os dados sem a Ciclagem e mantém a explosão",
  [inscrito.aplicado, inscrito.inscricao?.parametros.linha.rolagens[0].dados, inscrito.inscricao?.parametros.linha.rolagens[0].explosiva], [true, 5, true]);

/* ---------- A RD ignorada no Encontro ---------- */
const alvoRd = (rd, extra = {}) => ({ eclesiastes: true, defesasDano: { porTipo: { queimante: { rd } } }, ...extra });
t("sem RD Irredutível, a ignorada sai da RD inteira", rdDoDanoNoEncontro(alvoRd(10), { tipoDano: "queimante", ignoraRD: 4 }), { rd: 10, ignorada: 4, aplicada: 6 });
t("ignorar mais que a RD zera, nunca abaixo", rdDoDanoNoEncontro(alvoRd(10), { tipoDano: "queimante", ignoraRD: 30 }), { rd: 10, ignorada: 10, aplicada: 0 });
t("com RD Irredutível, ela fica", [4, 30].map((ignoraRD) => rdDoDanoNoEncontro(alvoRd(10, { rdIrredutivel: 8 }), { tipoDano: "queimante", ignoraRD }).aplicada), [8, 8]);
t("a Irredutível maior que a RD do tipo não a aumenta", rdDoDanoNoEncontro(alvoRd(3, { rdIrredutivel: 8 }), { tipoDano: "queimante" }).aplicada, 3);
t("sem tipo, fora da edição ou tipo desconhecido, o dano entra cru", [rdDoDanoNoEncontro(alvoRd(10), {}),
  rdDoDanoNoEncontro({ ...alvoRd(10), eclesiastes: false }, { tipoDano: "queimante" }), rdDoDanoNoEncontro(alvoRd(10), { tipoDano: "outro" })], [null, null, null]);

const fAlvo = ficha("player", 9, { defesasDano: { queimante: { rd: 10 } } });
fAlvo.id = "alvo-rd";
fAlvo.name = "Alvo";
const dAlvo = deriveAfty(fAlvo);
t("a ficha alvo tem RD 10 contra Queimante", dAlvo.defesasDano.porTipo.queimante.rd, 10);
const sAlvo = S.sessaoEmBranco(dAlvo);
const hpDepois = (valor, opcoes) => sAlvo.hpAtual - motorAfty.aplicarDano(sAlvo, dAlvo, valor, opcoes).hpAtual;
t("o adaptador abate RD menos a ignorada", [hpDepois(30, { tipoDano: "queimante", ignoraRD: 4 }), hpDepois(30, { tipoDano: "queimante" }), hpDepois(30)], [24, 20, 30]);

const combatente = MOD.criarCriatura(fAlvo, { id: "alvo", derived: dAlvo });
const mundoRd = mundoDe({ combatentes: [{ ...combatente, sessao: sAlvo }] }, {});
const ctxRd = { derivados: { alvo: dAlvo } };
const mestre9 = { papel: "mestre" };
const opera = (tipo, entrada, ctx = ctxRd) => OP.operar(mundoRd, { tipo, alvo: "alvo", autor: mestre9, entrada }, ctx);
const hpDaOp = (r) => sAlvo.hpAtual - MOD.estadoDoCombatente(MOD.combatenteDe(r.mundo.encontro, "alvo"), r.mundo.sessoes).hpAtual;
const comRd = opera("dano", { valor: 30, tipoDano: "queimante", ignoraRD: 4 });
t("a operação leva o ignoraRD legível e o que foi abatido",
  [comRd.operacao.entrada.ignoraRD, comRd.operacao.entrada.rdAbatida, hpDaOp(comRd)], [4, { rd: 10, ignorada: 4, aplicada: 6, final: 24 }, 24]);
t("o Registro diz o que entrou", comRd.mundo.encontro.log[0].mensagem, "Dano: 24 em Alvo (Bruto 30, RD 6, Ignorada 4).");
const meia = opera("danoMetade", { valor: 31, tipoDano: "queimante" });
t("Dano pela Metade: a metade antes da RD", [hpDaOp(meia), meia.mundo.encontro.log[0].mensagem], [5, "Dano pela Metade: 5 em Alvo (Bruto 15, RD 10)."]);
t("a RD que cobre o golpe inteiro avisa", opera("dano", { valor: 8, tipoDano: "queimante" }).erro, "Dano Anulado pela RD");
t("com tipo e sem cálculo, recusa em vez de entrar cru", opera("dano", { valor: 30, tipoDano: "queimante" }, { derivados: {} }).erro, "Ficha sem Cálculo");
const cru = opera("dano", { valor: 30 });
t("sem tipo, o dano é o de sempre", [hpDaOp(cru), cru.operacao.entrada.rdAbatida, cru.mundo.encontro.log[0].mensagem], [30, undefined, "Dano: 30 em Alvo."]);
const grupoRd = OP.acaoEmGrupo(mundoRd, { acao: "dano", valor: 30, alvos: ["alvo"], autor: mestre9, entrada: { tipoDano: "queimante", ignoraRD: 4 } }, ctxRd);
t("a ação em grupo leva o tipo e a RD ignorada", [grupoRd.resultados[0].ok, hpDaOp(grupoRd)], [true, 24]);
const desfeito = OP.desfazer(comRd.mundo, { alvo: "alvo", operacaoId: comRd.operacao.id }, mestre9, ctxRd);
t("o Desfazer devolve o que foi tirado depois da RD", hpDaOp(desfeito), 0);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} DE ${ok + bad.length} ASSERTS FALHARAM`);
  process.exitCode = 1;
} else {
  console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
}

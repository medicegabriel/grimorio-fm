/* A perícia Guerra, só do Eclesiastes (P6, 2026-11-28): existe em Criatura e Personagem
   da edição e em mais nenhuma ficha, é de Inteligência e usável sem treino, o treino
   gasta o orçamento (também pelo Treino de Perícia) e o requisito "Treinado em Guerra"
   do rework bloqueia e libera. As listas de escolha do livro ficam sem ela. */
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
const C = await import(R + "afty-pericias-catalogo.js");
const P = await import(R + "afty-pericias.js");
const H = await import(R + "afty-habilidades.js");
const TR = await import(R + "afty-treinamentos.js");
const { prepararFichaEclesiastes, periciasDaFicha } = await import(E + "regras.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ficha = (sistema, { ecl = true, nd = 9, extra = {} } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core = { ...c.core, nd, nivel: nd, tipo: "combatente", origem: { id: "inato" } };
  c.especializacoes = [{ id: "suporte", nivel: nd }];
  c.attrMethod = "fixos";
  c.attributes = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 16, presenca: 14, sabedoria: 12 };
  Object.assign(c, extra);
  return ecl ? prepararFichaEclesiastes(c) : c;
};
const linha = (d, id = "guerra") => d.testes.pericias.find((p) => p.id === id) ?? null;
const idsDe = (d) => d.testes.pericias.map((p) => p.id);
const SISTEMAS = [["afty", "Criatura"], ["player", "Personagem"]];

/* ============================================================ */
/* 1. O CATÁLOGO: fora do livro, e as listas de escolha iguais   */
/* ============================================================ */
const { PERICIA_GUERRA, AFTY_PERICIAS } = C;
t("id, nome e atributo", [PERICIA_GUERRA.id, PERICIA_GUERRA.nome, PERICIA_GUERRA.atributo], ["guerra", "Guerra", "inteligencia"]);
t("descrição e exemplos vazios", [PERICIA_GUERRA.descricao, PERICIA_GUERRA.exemplos], ["", ""]);
t("usável sem treino", [!!PERICIA_GUERRA.requerTreinamento, !!PERICIA_GUERRA.complementar], [false, false]);
t("o livro segue com vinte e sem a Guerra", [AFTY_PERICIAS.length, AFTY_PERICIAS.some((p) => p.id === "guerra")], [20, false]);
t("o nome existe para o requisito", C.PERICIA_NOME.guerra, "Guerra");
t("o catálogo de perícias segue válido", P.validarCatalogoPericias(), []);
t("o catálogo de Habilidades segue válido", H.validarCatalogoHabilidades?.() ?? [], []);
const repertorio = H.getHabilidade("sup_ecl_expandir_repertorio").escolha.opcoes;
t("o +2 do Expandir Repertório segue com as 17 do rework, sem Guerra",
  [repertorio.length, repertorio.some((o) => o.id.endsWith("_guerra"))], [17, false]);
const repertorioLivro = H.getHabilidade("sup_expandir_repertorio")?.escolha?.opcoes ?? [];
t("o +2 do livro também não a ganha", repertorioLivro.some((o) => o.id.endsWith("_guerra")), false);

t("periciasDaFicha: o livro, na mesma lista, fora da edição",
  [periciasDaFicha(ficha("player", { ecl: false })) === AFTY_PERICIAS, periciasDaFicha(null) === AFTY_PERICIAS], [true, true]);
const daEdicao = periciasDaFicha(ficha("player")).map((p) => p.id);
t("periciasDaFicha: 21 na edição, a Guerra entre Furtividade e História",
  [daEdicao.length, daEdicao.slice(daEdicao.indexOf("furtividade"), daEdicao.indexOf("furtividade") + 3)],
  [21, ["furtividade", "guerra", "historia"]]);

/* ============================================================ */
/* 2. NO ECLESIASTES, em Criatura e em Personagem                */
/* ============================================================ */
for (const [sistema, nome] of SISTEMAS) {
  const crua = ficha(sistema);
  const d = deriveAfty(crua);
  const g = linha(d);
  t(`${nome}: a Guerra aparece uma vez`, idsDe(d).filter((id) => id === "guerra").length, 1);
  t(`${nome}: de Inteligência, sem treino`, [g?.nome, g?.atributo, g?.atributoPadrao, g?.prof], ["Guerra", "inteligencia", "inteligencia", null]);
  // Sem treino ela rola: o modificador de Inteligência (+3), sem metade do nível na edição.
  t(`${nome}: sem treino soma o modificador de Inteligência`, g?.bonus, 3);
  t(`${nome}: a lista fica depois de Furtividade`, idsDe(d)[idsDe(d).indexOf("furtividade") + 1], "guerra");
  // 21 do catálogo é ímpar, e a regra de sempre põe o Ofício de desempate.
  t(`${nome}: a lista segue par`, idsDe(d).length % 2, 0);
  t(`${nome}: o contexto do Motor tem prof_guerra`, d.contextoDsl?.prof_guerra, 0);

  const treinada = deriveAfty(ficha(sistema, { extra: { pericias: { guerra: "treinado" } } }));
  const mestre = deriveAfty(ficha(sistema, { extra: { pericias: { guerra: "mestre" } } }));
  t(`${nome}: o treino gasta 1 vaga e Mestre gasta 2`,
    [treinada.testes.orcamento.gastos - d.testes.orcamento.gastos, mestre.testes.orcamento.gastos - d.testes.orcamento.gastos], [1, 2]);
  t(`${nome}: o treino soma o BT`, [linha(treinada).prof, linha(treinada).bonus - g.bonus], ["treinado", treinada.maestria]);
  t(`${nome}: o orçamento total não muda`, treinada.testes.orcamento.total, d.testes.orcamento.total);

  // A ordem salva antes da Guerra existir a recebe no lugar do catálogo.
  const antiga = AFTY_PERICIAS.map((p) => p.id);
  t(`${nome}: ordem salva sem ela a recebe depois de Furtividade`,
    P.idsPericiasAtivas(ficha(sistema, { extra: { periciasOrdem: antiga } })).indexOf("guerra"),
    antiga.indexOf("furtividade") + 1);

  /* ---------- Treino de Perícia ---------- */
  const comTreino = ficha(sistema, { extra: { treinamentos: { pericia: [{ alvo: "guerra", progresso: 1 }] } } });
  const dt = deriveAfty(comTreino);
  t(`${nome}: o Treino de Perícia concede a Guerra sem gastar vaga`,
    [linha(dt).prof, linha(dt).concedida, dt.testes.orcamento.gastos], ["treinado", true, d.testes.orcamento.gastos]);
  t(`${nome}: e a ficha mostra o nome no benefício`,
    TR.beneficiosDeTreinoNaFicha(comTreino).map((b) => b.nome), ["Treino de Perícia (Guerra): 1ª Etapa"]);
  t(`${nome}: o requisito de atributo do alvo lê Inteligência`,
    TR.atributoDoAlvo({ alvoTipo: "pericia" }, "guerra", dt.testes.pericias), "inteligencia");
}

/* ============================================================ */
/* 3. O REQUISITO "TREINADO EM GUERRA"                           */
/* ============================================================ */
const PEDEM_GUERRA = ["sup_ecl_xadrez_de_batalha", "sup_ecl_estrategista", "sup_ecl_estrategista_inspirador", "sup_ecl_instigar_violencia"];
t("quatro poderes pedem a Guerra",
  H.AFTY_HABILIDADES.filter((h) => (h.requisitos ?? []).some((r) => r.tipo === "pericia" && r.pericia === "guerra")).map((h) => h.id).sort(),
  [...PEDEM_GUERRA].sort());
const req = H.getHabilidade("sup_ecl_xadrez_de_batalha").requisitos[0];
t("o requisito tem nome e é aceito pelo conferidor", [C.conferirRequisitoDeTreino(req), C.avaliarRequisitoDeTreino({ tipo: "pericia", pericia: "guerra" }, {}).label],
  [null, "Treinado em Guerra"]);

for (const [sistema, nome] of SISTEMAS) {
  const habilidades = [...PEDEM_GUERRA];
  const semTreino = deriveAfty(ficha(sistema, { nd: 17, extra: { habilidades } }));
  const comTreino = deriveAfty(ficha(sistema, { nd: 17, extra: { habilidades, pericias: { guerra: "treinado" } } }));
  const mestre = deriveAfty(ficha(sistema, { nd: 17, extra: { habilidades, pericias: { guerra: "mestre" } } }));
  const porTreino = deriveAfty(ficha(sistema, { nd: 17, extra: { habilidades, treinamentos: { pericia: [{ alvo: "guerra", progresso: 1 }] } } }));
  t(`${nome}: sem treino os quatro ficam bloqueados`,
    PEDEM_GUERRA.map((id) => semTreino.habilidades.inacessiveis.includes(id)), [true, true, true, true]);
  t(`${nome}: treinado libera`, PEDEM_GUERRA.filter((id) => comTreino.habilidades.inacessiveis.includes(id)), []);
  t(`${nome}: Mestre também libera`, PEDEM_GUERRA.filter((id) => mestre.habilidades.inacessiveis.includes(id)), []);
  t(`${nome}: o Treino de Perícia libera`, PEDEM_GUERRA.filter((id) => porTreino.habilidades.inacessiveis.includes(id)), []);
  const avalia = (d) => H.avaliarRequisitoHabilidade(req, { periciaProf: d.periciaProf });
  t(`${nome}: o avaliador do criador é verificável e bloqueia`,
    [avalia(semTreino).verificavel, avalia(semTreino).ok, avalia(comTreino).ok], [true, false, true]);
  const alguma = { tipo: "periciaAtributo", attr: "inteligencia", nivel: "treinado" };
  t(`${nome}: conta como perícia de Inteligência`,
    [C.avaliarRequisitoDeTreino(alguma, { periciaProf: semTreino.periciaProf }).ok,
      C.avaliarRequisitoDeTreino(alguma, { periciaProf: comTreino.periciaProf }).ok], [false, true]);
}

/* ============================================================ */
/* 4. NENHUMA FICHA DE FORA DA EDIÇÃO VÊ A GUERRA                */
/* ============================================================ */
const FORA = [
  ["/Afty", () => ficha("afty", { ecl: false })],
  ["/Jogador", () => ficha("player", { ecl: false })],
  ["/EraDeOuro Criatura", () => ficha("afty", { ecl: false, extra: { mesa: "eradeouro" } })],
  ["/EraDeOuro Personagem", () => ficha("player", { ecl: false, extra: { mesa: "eradeouro" } })],
];
for (const [rota, nova] of FORA) {
  const limpa = nova();
  const d = deriveAfty(limpa);
  t(`${rota}: sem Guerra nos testes`, idsDe(d).includes("guerra"), false);
  t(`${rota}: sem Guerra no catálogo e na ordem`,
    [P.catalogoPericiasDaFicha(limpa).some((p) => p.id === "guerra"), P.idsPericiasAtivas(limpa).includes("guerra")], [false, false]);
  t(`${rota}: sem prof_guerra no contexto`, Object.hasOwn(d.contextoDsl ?? {}, "prof_guerra"), false);
  // Dado solto de ficha editada ou importada não aparece e não gasta vaga.
  const suja = { ...nova(), pericias: { guerra: "mestre" }, periciasOrdem: ["guerra", "atletismo"] };
  const ds = deriveAfty(suja);
  t(`${rota}: Guerra gravada não aparece nem gasta`,
    [idsDe(ds).includes("guerra"), ds.testes.orcamento.gastos, ds.periciaProf.guerra ?? null], [false, d.testes.orcamento.gastos, null]);
}

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(bad.length ? 1 : 0);

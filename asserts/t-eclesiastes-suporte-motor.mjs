/* As extensões do motor que o Suporte do Eclesiastes pede (P7, 2026-11-28, parte G do plano). Cada uma aparece ISOLADA, por uma
   linha de Funcionamento que qualquer ficha pode escrever, e depois no poder do rework que a usa: a variável do uniforme, a troca
   de atributo presa à arma, a CD da Inspiração Imponente, o custo e o PV por dado do Feitiço de Cura, o bônus recebido de aliado, o primeiro
   dano da cena e a ação a mais no próximo turno.
   Fonte: C:/Projetos/Grimorio/Rework Suporte.md, SHA-256
   7e2330786df45e605bdc241ba9a524030b02b9ac0345157be974d14dd104e118. */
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
const EF = await import(R + "afty-efeitos.js");
const F = await import(R + "afty-feiticos.js");
const { prepararFichaEclesiastes } = await import(E + "regras.js");
const S = await import(R + "ficha/ficha-sessao.js");
const A = await import(R + "ficha/ficha-acoes.js");
const D = await import(R + "ficha/ficha-dano-recebido.js");
const { registraAtaqueRecebido } = await import(R + "ficha/ficha-combate-eventos.js");
const X = await import(R + "ficha/ficha-conteudo-suporte-ecl.js");
const P = await import(R + "ficha/pacotes-aliados.js");
const { fontesParaAliados } = await import(R + "ficha/pacotes-familias.js");
const { calcularRecebidos } = await import(R + "ficha/ficha-recebidos.js");
const { opcoesDeriveDaSessao } = await import(R + "ficha/ficha-opcoes-derive.js");
const { aplicarEfeitosEmAliado } = await import(R + "ficha/efeito-em-aliado.js");
const M = await import(R + "encontros/modelo.js");
const O = await import(R + "encontros/operacoes.js");
const { mundoDe } = await import(R + "encontros/redutor.js");
const { motorAfty } = await import(R + "encontros/motores/afty.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const ficha = (sistema, nd, { ecl = true, especs = null, attrs = {}, linhas = null, itens = null, core = {}, ...extra } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core = { ...c.core, nd, nivel: nd, tipo: "combatente", origem: { id: "inato" }, ...core };
  c.especializacoes = especs ?? [{ id: "suporte", nivel: nd }];
  c.attrMethod = "fixos";
  c.attributes = { forca: 10, destreza: 10, constituicao: 10, inteligencia: 14, presenca: 16, sabedoria: 12, ...attrs };
  if (linhas) c.core.funcionamentosAdicionais = [{ id: "teste", nome: "Fonte de Teste", acumula: true, efeitos: linhas }];
  if (itens) c.equipamentos = { itens: itens.map((i, n) => ({ uid: `u${n}`, qtd: 1, equipado: true, ...i })) };
  Object.assign(c, extra);
  return ecl ? prepararFichaEclesiastes(c) : c;
};
const uniforme = (grau) => ({ tipo: "uniforme", refId: `unif_revestimento_${grau}` });
const doPoder = (id, nd = 9, mais = {}) => ficha("player", nd, { habilidades: [id], ...mais });
const nomes = (partes) => (partes ?? []).map((p) => p.label);
const rotulo = (d, canal) => (d.efeitos?.detalhes ?? []).filter((e) => e.canal === canal).map((e) => e.nome);

/* ============================================================ */
/* 1. O UNIFORME NA EXPRESSÃO                                    */
/* ============================================================ */
const degrau = (itens) => deriveAfty(ficha("afty", 5, { ecl: false, itens })).contextoDsl.uniforme_revestimento;
t("uniforme_revestimento: nenhum, leve, médio e robusto",
  [degrau([]), degrau([uniforme("leve")]), degrau([uniforme("medio")]), degrau([uniforme("robusto")])], [0, 1, 2, 3]);
t("desequipado não conta", degrau([{ ...uniforme("robusto"), equipado: false }]), 0);
const rdLinha = [{ canal: "rdGeral", expr: "5", quando: "uniforme_revestimento >= 2" }];
t("isolado: a linha com a condição só vale no médio ou robusto",
  ["leve", "medio"].map((g) => {
    const com = deriveAfty(ficha("afty", 5, { ecl: false, itens: [uniforme(g)], linhas: rdLinha }));
    return com.rdGeral - deriveAfty(ficha("afty", 5, { ecl: false, itens: [uniforme(g)] })).rdGeral;
  }), [0, 5]);

/* ---------- Armadura Brilhante ---------- */
for (const sistema of ["player", "afty"]) {
  const base = (itens, attrs) => deriveAfty(ficha(sistema, 9, { itens, attrs }));
  const com = (itens, attrs) => deriveAfty(ficha(sistema, 9, { itens, attrs, habilidades: ["sup_ecl_armadura_brilhante"] }));
  t(`[${sistema}] Armadura Brilhante: Presença no lugar da Destreza no médio`,
    com([uniforme("medio")]).defesa - base([uniforme("medio")]).defesa, 3);
  t(`[${sistema}] e no robusto, sem somar a Destreza`,
    com([uniforme("robusto")], { destreza: 12 }).defesa - base([uniforme("robusto")], { destreza: 12 }).defesa, 2);
  const partes = nomes(com([uniforme("medio")], { destreza: 12 }).partes.defesa);
  t(`[${sistema}] o hover troca a Destreza e nomeia a habilidade`,
    [partes.includes("Presença (no lugar da Destreza)"), partes.includes("Armadura Brilhante"), partes.includes("Destreza")], [true, true, false]);
  t(`[${sistema}] com Destreza maior, a ficha não opta`, com([uniforme("medio")], { destreza: 20 }).defesa - base([uniforme("medio")], { destreza: 20 }).defesa, 0);
  t(`[${sistema}] no leve não vale`, com([uniforme("leve")]).defesa - base([uniforme("leve")]).defesa, 0);
}

/* ---------- Especialização em Armadura ---------- */
for (const sistema of ["player", "afty"]) {
  const rd = (hab, g) => deriveAfty(ficha(sistema, 13, { itens: [uniforme(g)], habilidades: hab ? ["sup_ecl_especializacao_em_armadura"] : [] }));
  t(`[${sistema}] Especialização em Armadura: RD Geral igual ao BT`,
    ["leve", "medio", "robusto"].map((g) => rd(true, g).rdGeral - rd(false, g).rdGeral), [0, rd(true, "medio").maestria, rd(true, "robusto").maestria]);
  t(`[${sistema}] com o nome no hover`, nomes(rd(true, "medio").partes.rdGeral).includes("Especialização em Armadura"), true);
}

/* ============================================================ */
/* 2. A TROCA DE ATRIBUTO PRESA À ARMA                           */
/* ============================================================ */
t("escopo da arma: uma mão e duas mãos", [
  EF.escoposDaArma({ id: "a", propriedades: [{ id: "versatil" }] }).includes("empunho:uma_mao"),
  EF.escoposDaArma({ id: "a", propriedades: [{ id: "versatil" }], duasMaos: true }).includes("empunho:uma_mao"),
  EF.escoposDaArma({ id: "a", propriedades: [{ id: "duas_maos" }] }).includes("empunho:uma_mao"),
  EF.escoposDaArma(null),
], [true, false, false, ["basico"]]);

const ARMAS = ["arm_espada_curta", "arm_katana", "arm_besta_leve", "arm_adagas_duplas", "arm_espada_grande"];
const armas = ARMAS.map((refId) => ({ tipo: "arma", refId }));
const fArmas = (sistema, mais = {}) => ficha(sistema, 9, { itens: armas, attrs: { inteligencia: 20 }, core: { tecnicaAttr: "inteligencia" }, ...mais });
// A linha de dano de cada arma tem o uid do item em `chaveArma` (`u0` em diante, na ordem de ARMAS), e o básico é `basico`.
const linhas = (d) => ["u0", "u1", "u2", "u3", "u4", "basico"].map((chave) => d.dano.entradas.find((l) => l.chaveArma === chave));
for (const sistema of ["player", "afty"]) {
  const antes = linhas(deriveAfty(fArmas(sistema)));
  const dEsg = deriveAfty(fArmas(sistema, { habilidades: ["sup_ecl_esgrima_amaldicoada"] }));
  const depois = linhas(dEsg);
  t(`[${sistema}] as seis linhas existem`, depois.map(Boolean), [true, true, true, true, true, true]);
  t(`[${sistema}] Esgrima: atributo da Técnica nas leves e de uma mão, no dano`,
    depois.map((l) => l.atributo === "inteligencia"), [true, true, true, true, false, false]);
  t(`[${sistema}] e no acerto, só nelas`, depois.map((l, i) => l.acerto > antes[i].acerto), [true, true, true, true, false, false]);
  t(`[${sistema}] o acerto sobe a diferença do modificador`, depois[0].acerto - antes[0].acerto,
    5 - Math.max(dEsg.mods.forca, dEsg.mods.destreza));
  t(`[${sistema}] com o nome da habilidade nas partes do acerto e do dano`,
    [depois[0].partesAcerto[0].label, nomes(depois[0].partes).some((n) => n.startsWith("Inteligência (Esgrima Amaldiçoada)"))],
    ["Inteligência (Esgrima Amaldiçoada)", true]);
  t(`[${sistema}] o Ataque Corpo a Corpo da aba de Testes não muda`,
    dEsg.testes.ataques.find((a) => a.id === "corpo").atributo, "forca");
  const fraca = deriveAfty(fArmas(sistema, { habilidades: ["sup_ecl_esgrima_amaldicoada"], attrs: { forca: 20, destreza: 20, inteligencia: 12 } }));
  t(`[${sistema}] com a Técnica menor, a arma não piora`, linhas(fraca)[0].atributo !== "inteligencia", true);
}
t("Katana nas duas mãos sai da Esgrima", linhas(deriveAfty(ficha("player", 9, {
  itens: [armas[0], { ...armas[1], duasMaos: true }], attrs: { inteligencia: 20 }, core: { tecnicaAttr: "inteligencia" },
  habilidades: ["sup_ecl_esgrima_amaldicoada"],
}))).slice(0, 2).map((l) => l.atributo === "inteligencia"), [true, false]);
t("sem escopoLinha o canal segue valendo em tudo",
  (() => {
    const d = deriveAfty(ficha("afty", 9, { ecl: false, itens: armas, attrs: { inteligencia: 20 },
      linhas: [{ canal: "ataqueAtributo", alvo: "inteligencia", expr: "1" }] }));
    return [d.testes.ataques.find((a) => a.id === "corpo").atributo, linhas(d)[4].atributo, linhas(d)[5].atributo];
  })(), ["inteligencia", "inteligencia", "inteligencia"]);

/* ============================================================ */
/* 3. A INSPIRAÇÃO IMPONENTE NA CD GERAL                        */
/* ============================================================ */
/* O texto dizia "habilidades de Suporte" por erro de escrita: é a CD geral (autor, 2026-11-28). Não há canal novo, é o `cd`. */
const comPoderes = (habilidades) => ficha("player", 13, { habilidades, pericias: { guerra: "treinado" } });
const fSemImp = comPoderes(["sup_ecl_quebrar_o_ritmo", "sup_ecl_xadrez_de_batalha"]);
const fImp = comPoderes(["sup_ecl_inspiracao_imponente", "sup_ecl_quebrar_o_ritmo", "sup_ecl_xadrez_de_batalha"]);
const ligada = (f) => deriveAfty({ ...f, combate: { ativo: true, inspiracaoAtiva: 3 } });
const [semImp, comImp] = [ligada(fSemImp), ligada(fImp)];
const metadeBt = Math.floor(comImp.maestria / 2);
t("Inspiração Imponente: nada sem a Inspiração ativa", deriveAfty(fImp).cd - deriveAfty(fSemImp).cd, 0);
t("e metade do BT na CD e na CD de Feitiço com ela", [comImp.cd - semImp.cd, comImp.feiticos.cdBase - semImp.feiticos.cdBase], [metadeBt, metadeBt]);
t("com o nome no hover", comImp.partes.cd.filter((p) => p.label === "Inspiração Imponente"),
  [{ label: "Inspiração Imponente", valor: metadeBt }]);
t("o texto fala das habilidades em geral",
  (await import(E + "suporte/catalogo.js")).SUPORTE_ECLESIASTES.find((h) => h.id === "sup_ecl_inspiracao_imponente").descricao.includes("de Suporte"), false);
let op = 0;
const pedido = () => ({ opId: `p7-${++op}` });
const sessaoDe = (d) => ({ ...S.sessaoEmBranco(d), combate: { ativo: true }, rodada: 1, peAtual: d.pe });
const quebra = X.usaPoderEcl(sessaoDe(comImp), comImp, { id: "sup_ecl_quebrar_o_ritmo" }, pedido());
t("Quebrar o Ritmo mostra a CD já somada", [quebra.aplicado, quebra.registro.detalhe], [true, `Vontade Contra CD ${comImp.cd}`]);

/* ============================================================ */
/* 4. O FEITIÇO DE CURA (Feiticeiro Branco)                      */
/* ============================================================ */
const efeitos = (...linhasEf) => EF.aplicarEfeitos(linhasEf.map((l, i) => ({ nome: `Fonte ${i}`, ...l })), {});
const cura = { id: "c", nome: "Cura", tipo: "curativo", nivel: 2 };
const dano = { id: "d", nome: "Dano", tipo: "dano", nivel: 2 };
const ctxDe = (...l) => ({ efeitos: efeitos(...l), temEnergiaReversa: true, nd: 20 });
const custo = (f, ...l) => F.aplicaReducoesCustoFeitico(f, F.calcularFeitico(f, ctxDe(...l)), ctxDe(...l)).custoPE;
const soCura = { canal: "custoPE", alvo: "feiticoCura", expr: "1" };
t("isolado: custoPE do Feitiço de Cura não toca o de Dano", [custo(cura) - custo(cura, soCura), custo(dano) - custo(dano, soCura)], [1, 0]);
t("soma com a redução de Feitiço e a ampla entra uma vez só",
  [custo(cura) - custo(cura, soCura, { canal: "custoPE", alvo: "feitico", expr: "1" }), custo(cura) - custo(cura, { canal: "custoPE", expr: "1" })], [2, 1]);
t("e respeita o custo mínimo", custo(cura, { canal: "custoPE", alvo: "feiticoCura", expr: "99" }), 1);
t("o alvo é conhecido", EF.custoPeValido("feiticoCura"), true);
const porDado = { canal: "curaFeiticoPorDado", expr: "1" };
const semBonus = F.calcularFeitico(cura, ctxDe());
const comBonus = F.calcularFeitico(cura, ctxDe(porDado));
t("isolado: +1 por dado da cura, com o nome", [comBonus.bonusCura, comBonus.partesCura, comBonus.media - semBonus.media],
  [semBonus.dados, [{ label: "Fonte 0", valor: semBonus.dados }], semBonus.dados]);
t("a rolagem leva o fixo e as partes", F.rolagensDoFeitico(cura, comBonus).map((r) => [r.fixo, r.partes]),
  [[semBonus.dados, [{ label: "Fonte 0", valor: semBonus.dados }]]]);
t("o curaPorDado das linhas de cura não vaza para o Feitiço", F.calcularFeitico(cura, ctxDe({ canal: "curaPorDado", expr: "5" })).bonusCura, 0);
t("a Técnica Marcial não recebe", F.calcularFeitico({ ...cura, marcial: true }, ctxDe(porDado)).bonusCura, 0);
/* ⚠ No Eclesiastes o Feitiço é por PONTOS (`feiticosEcl`), e o do livro sai da lista: é este o caminho que o poder alcança em jogo. */
const porPontos = [
  { id: "cura", nome: "Cura", nd: 5, cura: { dados: 4 } },
  { id: "pouco", nome: "Cura Menor", nd: 1, cura: { dados: 1 } },
  { id: "raio", nome: "Raio", nd: 5, dano: { dados: 6, tipo: "queimante" } },
];
for (const sistema of ["player", "afty"]) {
  const base = (hab) => deriveAfty(ficha(sistema, 9, { habilidades: hab ? ["sup_ecl_feiticeiro_branco"] : [], feiticosEcl: porPontos }));
  const linha = (d, id) => d.feiticos.lista.find((l) => l.id === id);
  const [sem, comFB] = [base(false), base(true)];
  t(`[${sistema}] a cura por pontos é uma linha curativa da ficha`, [linha(sem, "cura")?.tipo, linha(sem, "cura")?.custoPE], ["curativo", 5]);
  t(`[${sistema}] Feiticeiro Branco: -1 PE na cura, com o nome, e nada no dano`,
    [linha(comFB, "cura").custoPE, linha(comFB, "cura").partesCustoPE.at(-1), linha(comFB, "raio").custoPE, linha(comFB, "raio").rolagens],
    [4, { label: "Feiticeiro Branco", valor: -1 }, 5, linha(sem, "raio").rolagens]);
  t(`[${sistema}] e respeita o custo mínimo`, linha(comFB, "pouco").custoPE, 1);
  const r = linha(comFB, "cura").rolagens[0];
  t(`[${sistema}] +1 PV por dado, com o nome, no número e na rolagem`,
    [r.fixo, r.partes, linha(comFB, "cura").valor, linha(comFB, "cura").propriedades.find((p) => p.id === "valor").valor],
    [r.dados, [{ label: "Feiticeiro Branco", valor: r.dados }], `${linha(sem, "cura").valor}+${r.dados}`, `${linha(sem, "cura").valor}+${r.dados}`]);
}

/* ============================================================ */
/* 5. O BÔNUS RECEBIDO DE ALIADO (Mente Disciplinada)            */
/* ============================================================ */
const derivar = (f, s) => deriveAfty({ ...f, combate: s.combate, buffsSessao: s.buffs }, opcoesDeriveDaSessao(s));
const com = (f, buffs) => calcularRecebidos(f, { ...sessaoDe(deriveAfty(f)), buffs }, derivar);
const per = (d) => d.testes.pericias.find((p) => p.id === "atletismo");
const registro = (id, beneficios, mais = {}) => ({ id, rec: true, tipoFonte: "catalogo", origemId: `habilidade:${id}`, origemNome: id,
  aplicadoPor: "Ana", beneficios, rodadas: null, ...mais });
const TRES = [{ canal: "bonusPericia", valor: 2 }, { canal: "danoBonus", valor: 2 }, { canal: "defesa", valor: 2 }, { canal: "bonusAcerto", valor: 2 }];
const linhasDeAliado = ["bonusAliadoPericia", "bonusAliadoDano", "bonusAliadoDefesa"].map((canal) => ({ canal, expr: "1" }));
const fRec = ficha("afty", 9, { ecl: false, linhas: linhasDeAliado });
const dRec = deriveAfty(fRec);
const ganho = (r) => [per(r.derived).bonus - per(dRec).bonus, r.derived.dano.entradas[0].total - dRec.dano.entradas[0].total,
  r.derived.defesa - dRec.defesa, r.derived.testes.ataques[0].bonus - dRec.testes.ataques[0].bonus];
const recebido = com(fRec, [registro("ordens", TRES)]);
t("isolado: +1 em perícia, dano e Defesa recebidos, e nada no acerto", ganho(recebido), [3, 3, 3, 2]);
t("a parcela sai separada, com o nome de quem aumentou",
  per(recebido.derived).partes.filter((p) => ["ordens · Ana", "Fonte de Teste"].includes(p.label)).map((p) => [p.label, p.valor]),
  [["ordens · Ana", 2], ["Fonte de Teste", 1]]);
t("o próprio bônus (sem aplicadoPor) não aumenta", ganho(com(fRec, [registro("minha", TRES, { aplicadoPor: undefined })])), [2, 2, 2, 2]);
const fEmissor = { ...fRec, pacotesAliados: { emissorId: "emi_eu", pacotes: [] } };
t("o Pacote que a própria ficha emitiu não aumenta",
  per(com(fEmissor, [registro("meu", TRES, { pacote: { emissorId: "emi_eu" } })]).derived).bonus - per(dRec).bonus, 2);
t("bônus negativo não aumenta", per(com(fRec, [registro("praga", [{ canal: "bonusPericia", valor: -2 }])]).derived).bonus - per(dRec).bonus, -2);
t("Feitiço recebido também conta (autor: Tudo de aliado)",
  ganho(com(fRec, [registro("feit", TRES, { tipoFonte: "feitico", origemId: null })])), [3, 3, 3, 2]);
t("e o somaPresumida de origem sem regra",
  ganho(com(fRec, [registro("outra", TRES, { tipoFonte: "outro", origemId: null, somaPresumida: true })])), [3, 3, 3, 2]);
// "A mesma Habilidade vale uma vez": o aumentado disputa contra o próprio.
const dupla = com(fRec, [registro("insp", [{ canal: "bonusPericia", valor: 2 }], { aplicadoPor: undefined }),
  { ...registro("insp", [{ canal: "bonusPericia", valor: 2 }]), id: "insp-ana" }]);
t("o de aliado, aumentado, vence o próprio igual, sem somar os dois", per(dupla.derived).bonus - per(dRec).bonus, 3);
t("sem o canal, o registro vale o que vale", (() => {
  const f = ficha("afty", 9, { ecl: false });
  return per(com(f, [registro("ordens", TRES)]).derived).bonus - per(deriveAfty(f)).bonus;
})(), 2);
// Quem não tem os canais não paga derive a mais: o de base (Catálogo) e o final, como antes.
const contaDerives = (f, buffs) => {
  let n = 0;
  calcularRecebidos(f, { ...sessaoDe(deriveAfty(f)), buffs }, (x, s) => { n += 1; return derivar(x, s); });
  return n;
};
const semCanais = ficha("afty", 9, { ecl: false });
t("derives por conta: sem os canais, os mesmos de antes",
  [contaDerives(semCanais, [registro("ordens", TRES)]), contaDerives(semCanais, [registro("outra", TRES, { tipoFonte: "outro", origemId: null, somaPresumida: true })])], [2, 1]);

for (const sistema of ["player", "afty"]) {
  const f = ficha(sistema, 9, { habilidades: ["sup_ecl_mente_disciplinada"] });
  const d = deriveAfty(f);
  const r = com(f, [registro("sup_ecl_inspiracao", [{ canal: "bonusPericia", valor: 2 }, { canal: "defesa", valor: 2 }])]);
  t(`[${sistema}] Mente Disciplinada: +1 com o nome`,
    [per(r.derived).bonus - per(d).bonus, r.derived.defesa - d.defesa, nomes(per(r.derived).partes).includes("Mente Disciplinada"),
      nomes(r.derived.partes.defesa).includes("Mente Disciplinada")], [3, 3, true, true]);
}

/* ============================================================ */
/* 6. O PRIMEIRO DANO DA CENA (Inspiração Invencível)            */
/* ============================================================ */
const fMarca = ficha("afty", 9, { ecl: false, linhas: [{ canal: "ignoraPrimeiroDano", expr: "1" }] });
const dMarca = deriveAfty(fMarca);
const cheia = { ...sessaoDe(dMarca), pvTempFontes: { Casca: 5 } };
const primeiro = S.aplicaDano(cheia, 30, dMarca);
t("isolado: o primeiro dano é zerado, sem gastar casca", [primeiro.hpAtual, primeiro.pvTempFontes.Casca, primeiro.usos[S.CHAVE_PRIMEIRO_DANO]],
  [cheia.hpAtual, 5, 1]);
t("o histórico diz quem zerou", [primeiro.log[0].rotulo, primeiro.log[0].fontes], ["Primeiro Dano Ignorado", [{ label: "Fonte de Teste", valor: -30 }]]);
t("o segundo entra", S.aplicaDano(primeiro, 30, dMarca).hpAtual, cheia.hpAtual - 25);
t("dano 0 não gasta", S.aplicaDano(cheia, 0, dMarca) === cheia, true);
t("Dano na Alma e perda de vida passam e não gastam",
  [S.aplicaDanoNaAlma(cheia, 10, dMarca).usos?.[S.CHAVE_PRIMEIRO_DANO], S.aplicaPerdaDeVida(cheia, 10, dMarca).hpAtual],
  [undefined, cheia.hpAtual - 10]);
t("sem a marca, o dano é o de sempre", S.aplicaDano(cheia, 30, deriveAfty(ficha("afty", 9, { ecl: false }))).hpAtual, cheia.hpAtual - 25);
t("o começo do combate devolve, que é a cena nova", S.aplicaDano(S.iniciaCombate(primeiro, dMarca), 30, dMarca).hpAtual, cheia.hpAtual);
t("o Descanso também", S.descansar(primeiro, dMarca).usos[S.CHAVE_PRIMEIRO_DANO], undefined);
const peloPipeline = D.aplicaDanoRecebido(cheia, dMarca, { total: 30 }, pedido());
t("pipeline: o passo leva o nome, nada muda e não há teste de concentração",
  [peloPipeline.calculo.final, peloPipeline.calculo.passos.at(-1), peloPipeline.mudou.vida, peloPipeline.abateu, !!peloPipeline.teste],
  [0, { id: "primeiro-dano", label: "Fonte de Teste", de: 30, para: 0 }, 0, false, false]);
t("e gasta a marca", D.aplicaDanoRecebido(peloPipeline.sessao, dMarca, { total: 30 }, pedido()).calculo.final, 30);
const rdAlta = { ...dMarca, eclesiastes: true, defesasDano: { porTipo: { ct: { estados: [], rd: 99 } } } };
t("dano avulso zerado pela RD não comprova acerto", D.aplicaDanoRecebido(cheia, rdAlta, { total: 30, tipo: "ct" },
  pedido()).sessao.usos?.[S.CHAVE_PRIMEIRO_DANO], undefined);
for (const defesa of [{ estados: [], rd: 99 }, { estados: ["imune"], rd: 0 }, { estados: ["resistente"], rd: 0 }]) {
  const d = { ...rdAlta, defesasDano: { porTipo: { ct: defesa } } };
  const r = D.aplicaDanoRecebido(cheia, d, { total: 1, tipo: "ct", ataqueId: "acerto-zero" }, pedido());
  t("acerto com zero por RD, imunidade ou resistência gasta a proteção",
    [r.calculo.final, r.sessao.pvTempFontes.Casca, r.sessao.usos[S.CHAVE_PRIMEIRO_DANO]], [0, 5, 1]);
  t("continua protegendo o mesmo golpe de vários tipos",
    D.aplicaDanoRecebido(r.sessao, d, { total: 30, ataqueId: "acerto-zero" }, pedido()).calculo.final, 0);
  t("um acerto seguinte passa", D.aplicaDanoRecebido(r.sessao, d, { total: 30, ataqueId: "novo-acerto" }, pedido()).calculo.final, 30);
}
const erro = registraAtaqueRecebido(cheia, dMarca, { acertou: false }, pedido());
const acertoSemDano = registraAtaqueRecebido(erro.sessao, dMarca, { acertou: true }, { ...pedido(), ataqueId: "acerto-sem-dano" });
t("erro não gasta, acerto sem rolagem de dano gasta",
  [erro.sessao.usos?.[S.CHAVE_PRIMEIRO_DANO], acertoSemDano.sessao.usos[S.CHAVE_PRIMEIRO_DANO]], [undefined, 1]);
t("Encontro gasta quando um acerto tem o dano zerado pela RD",
  motorAfty.aplicarDano(cheia, rdAlta, 30, { tipoDano: "ct", ataqueId: "acerto-encontro" }).usos[S.CHAVE_PRIMEIRO_DANO], 1);
t("pelo motor do Encontro também", motorAfty.aplicarDano(cheia, dMarca, 30).hpAtual, cheia.hpAtual);
const parte = (s, ataqueId) => D.aplicaDanoRecebido(s, dMarca, { total: 30, ataqueId }, pedido());
const um = parte(cheia, "golpe-1");
t("um ataque de dois tipos é um dano só, e o ataque seguinte entra",
  [um.calculo.final, parte(um.sessao, "golpe-1").calculo.final, parte(um.sessao, "golpe-2").calculo.final], [0, 0, 30]);

/* ---------- a Inspiração Invencível: no Encontro e no Pacote ---------- */
const fSup = { ...ficha("player", 17, { habilidades: ["sup_ecl_inspiracao_invencivel"] }), id: "sup", name: "Suporte" };
const fAl = { ...ficha("player", 9, { habilidades: [] }), id: "al", name: "Aliado" };
const dSup = deriveAfty(fSup), dAl = deriveAfty(fAl);
const grupo = [{ id: "al", sessao: sessaoDe(dAl), derived: dAl }];
const insp = X.usaInspiracaoEcl(sessaoDe(dSup), dSup, { degraus: 0, voceId: "sup", emissorNome: "Suporte", todosEmAlcance: true }, pedido(), grupo);
const doAliado = (f, s) => calcularRecebidos(f, s, derivar).derived;
const sAl = insp.sessoesAlvo.al;
const apanhou = S.aplicaDano(sAl, 40, doAliado(fAl, sAl));
t("quem está sob a Inspiração ignora o primeiro dano", [apanhou.hpAtual, apanhou.usos[S.CHAVE_PRIMEIRO_DANO], apanhou.log[0].fontes[0].label],
  [sAl.hpAtual, 1, "Inspiração · Suporte"]);
t("e não de novo, nem com a Inspiração renovada", (() => {
  const de_novo = aplicarEfeitosEmAliado(apanhou, dAl, insp.efeitosAlvo.al);
  return S.aplicaDano(de_novo, 40, doAliado(fAl, de_novo)).hpAtual < de_novo.hpAtual;
})(), true);
const fonte = fontesParaAliados(fSup, dSup).porChave.get("habilidade|sup_ecl_inspiracao");
const opcao = { id: "o1", ...fonte.resolver({ degraus: "0" }) };
const doPacote = P.instanciaDaOpcao({ chave: "k", id: "pac", nome: "Pacote", revisao: 1, emissor: { id: "emi", nome: "Suporte" } }, opcao, { id: "rec-pac" });
const sPac = { ...sessaoDe(dAl), buffs: [doPacote] };
t("o Pacote leva a marca", S.aplicaDano(sPac, 40, doAliado(fAl, sPac)).hpAtual, sPac.hpAtual);
t("o canal está entre os do Pacote", P.canalDoPacote("ignoraPrimeiroDano")?.marca, true);

/* ============================================================ */
/* 7. A AÇÃO A MAIS NO PRÓXIMO TURNO                             */
/* ============================================================ */
const dAcoes = deriveAfty(ficha("afty", 9, { ecl: false, linhas: [{ canal: "acoesComuns", expr: "1" }, { canal: "acoesMovimento", expr: "1" }] }));
const limpa = sessaoDe(dAcoes);
t("isolado: uma comum e uma de movimento a mais", [A.acoesDisponiveis(limpa, dAcoes).comum, A.acoesDisponiveis(limpa, dAcoes).movimento], [2, 2]);
t("com as partes", A.acoesDoMotor(dAcoes, "movimento"), { valor: 1, partes: [{ label: "Fonte de Teste", valor: 1 }] });
const gasta = (s, d, tipo, n) => Array.from({ length: n }).reduce((acc) => {
  const r = A.gastaAcao(acc.s, d, tipo);
  return { s: r.sessao, saida: [...acc.saida, r.erro ?? r.usou] };
}, { s, saida: [] });
t("duas comuns e a terceira recusa", gasta(limpa, dAcoes, "comum", 3).saida, ["comum", "comum", "Sem Ação Comum"]);
t("duas de movimento antes de converter", gasta(limpa, dAcoes, "movimento", 3).saida, ["movimento", "movimento", "bonus"]);
const dNada = deriveAfty(ficha("afty", 9, { ecl: false }));
t("sem o canal, uma de cada", gasta(sessaoDe(dNada), dNada, "movimento", 3).saida, ["movimento", "bonus", "comum"]);
t("o movimento do Servo não entra no contador comum",
  A.acoesDoMotor({ efeitos: { detalhes: [{ canal: "acoesMovimento", valor: 1, origem: "servos-da-guerra", nome: "Servos da Guerra: Lancer" }] } }, "movimento").valor, 0);

/* ---------- Estrategista e Inspirar Glória no Encontro ---------- */
const fCmd = { ...ficha("player", 17, { habilidades: ["sup_ecl_estrategista", "sup_ecl_inspirar_confianca", "sup_ecl_inspirar_gloria"],
  pericias: { guerra: "treinado" } }), id: "cmd", name: "Comandante" };
const fAli = { ...ficha("player", 9), id: "ali", name: "Aliado" };
const dCmd = deriveAfty(fCmd), dAli = deriveAfty(fAli);
let mundo = mundoDe({ combatentes: [M.criarPersonagem(fCmd, { id: "cmd", derived: dCmd }), M.criarPersonagem(fAli, { id: "ali", derived: dAli })] },
  { cmd: sessaoDe(dCmd), ali: sessaoDe(dAli) });
const ctxO = { derivados: { cmd: dCmd, ali: dAli } };
const usa = (m, id, funcao) => funcao === "grupo"
  ? O.operarComGrupo(m, { origem: "cmd", alvos: ["ali"], autor: { papel: "mestre" }, soAliados: true,
    fn: (s, d, g, mesa) => X.usaPoderEcl(s, d, { id, valores: {}, voceId: "cmd", emissorNome: "Comandante", turnoEmCurso: mesa.turnoEmCurso }, pedido(), g) }, ctxO)
  : O.operarComAlvo(m, { origem: "cmd", alvo: "ali", autor: { papel: "mestre" }, soAliados: true,
    fn: (s, d, a, da, mesa) => X.usaPoderEcl(s, d, { id, valores: {}, voceId: "cmd", emissorNome: "Comandante", turnoEmCurso: mesa.turnoEmCurso }, pedido(), [{ id: "ali", sessao: a, derived: da }]) }, ctxO);
const estr = usa(mundo, "sup_ecl_estrategista", "grupo");
const sessaoDoMundo = (m, id) => M.estadoDoCombatente(M.combatenteDe(m.encontro, id), m.sessoes);
const disp = (s) => A.acoesDisponiveis(s, doAliado(fAli, s));
// Os mesmos verbos que o redutor chama no começo e no fim de cada turno.
const comeca = (s) => motorAfty.iniciaTurno(s, doAliado(fAli, s));
const termina = (s) => motorAfty.encerraTurno(s, doAliado(fAli, s));
const daMesa = sessaoDoMundo(estr.mundo, "ali");
t("Estrategista entrega o registro, que ainda não conta", [estr.ok, daMesa.buffs.length, disp(daMesa).movimento], [true, 1, 1]);
const noTurno = comeca(daMesa);
t("no próximo turno do aliado, a ação de movimento", [disp(noTurno).movimento, disp(noTurno).comum], [2, 1]);
t("com o nome da habilidade nas partes", A.acoesDoMotor(doAliado(fAli, noTurno), "movimento", noTurno).partes,
  [{ label: "Estrategista · Comandante", valor: 1 }]);
t("e gasta duas antes de converter", gasta(noTurno, doAliado(fAli, noTurno), "movimento", 3).saida, ["movimento", "movimento", "bonus"]);
t("o fim do turno do Suporte não tira", S.desceDuracoesDe(daMesa, "cmd").sessao.buffs.length, 1);
const depois = comeca(termina(noTurno));
t("e no turno seguinte já saiu", [disp(depois).movimento, depois.buffs.length], [1, 0]);
const glo = usa(mundo, "sup_ecl_inspirar_gloria", "alvo");
const comGloria = sessaoDoMundo(glo.mundo, "ali");
t("Inspirar Glória entrega a ação comum no turno do aliado", [glo.ok, disp(comeca(comGloria)).comum, disp(comeca(comGloria)).movimento], [true, 2, 1]);
// Dada no meio do turno do aliado: não vale agora, vale no seguinte.
const meio = { ...comeca(sessaoDe(dAli)) };
const dadaNoMeio = { ...meio, buffs: comGloria.buffs };
t("dada no meio do turno dele, não vale agora", disp(dadaNoMeio).comum, 1);
const seguinte = comeca(termina(dadaNoMeio));
t("e vale no turno seguinte", disp(seguinte).comum, 2);
t("por um turno só", disp(comeca(termina(seguinte))).comum, 1);
t("na Ficha sozinha, Encerrar Meu Turno liga e depois tira", (() => {
  const um = S.proximaRodada(comGloria, doAliado(fAli, comGloria)).sessao;
  const dois = S.proximaRodada(um, doAliado(fAli, um)).sessao;
  return [disp(um).comum, disp(dois).comum];
})(), [2, 1]);
t("a luta nova não herda", S.iniciaCombate(comGloria, dAli).buffs.length, 0);

// O seletor de variáveis lista a do uniforme no grupo Manejo, com nota (P9, 2026-11-28).
const { vocabularioDsl } = await import(R + "afty-dsl-vocabulario.js");
const manejo = vocabularioDsl({ uniforme_revestimento: 2 }).find((g) => g.id === "manejo");
t("uniforme_revestimento no grupo Manejo, com nota",
  [!!manejo?.itens.find((i) => i.nome === "uniforme_revestimento")?.nota, manejo?.itens.find((i) => i.nome === "uniforme_revestimento")?.valor], [true, 2]);

/* Os canais e a variável do P7 só aparecem nos seletores do Eclesiastes (autor, 2026-11-28, "Restringir ao Eclesiastes"). */
const RG = await import(E + "regras.js");
const idsDe = (grupos) => grupos.flatMap((g) => g.itens.map((c) => c.id));
const SO = RG.CANAIS_SO_ECLESIASTES;
t("os canais restritos existem no catálogo do Motor", SO.every((id) => idsDe(EF.EFEITO_CANAL_GRUPOS).includes(id)), true);
t("derived.eclesiastes diz a edição", [deriveAfty(ficha("player", 5)).eclesiastes, deriveAfty(ficha("player", 5, { ecl: false })).eclesiastes], [true, false]);
t("na ficha do Eclesiastes o seletor mostra os seis", SO.every((id) => idsDe(RG.canaisDaFicha(EF.EFEITO_CANAL_GRUPOS, ficha("afty", 5))).includes(id)), true);
t("fora dele, nenhum", SO.some((id) => idsDe(RG.canaisDaFicha(EF.EFEITO_CANAL_GRUPOS, ficha("afty", 5, { ecl: false }))).includes(id)), false);
t("pelo booleano do derived, o mesmo", [RG.canaisDaFicha(EF.EFEITO_CANAL_GRUPOS, true).length, SO.some((id) => idsDe(RG.canaisDaFicha(EF.EFEITO_CANAL_GRUPOS, false)).includes(id))],
  [EF.EFEITO_CANAL_GRUPOS.length, false]);
t("o resto do catálogo fica igual fora dele",
  idsDe(RG.canaisDaFicha(EF.EFEITO_CANAL_GRUPOS, false)).length, idsDe(EF.EFEITO_CANAL_GRUPOS).length - SO.length);
t("a linha que já usa o canal o mantém", idsDe(RG.canaisDaFicha(EF.EFEITO_CANAL_GRUPOS, false, "ignoraPrimeiroDano")).includes("ignoraPrimeiroDano"), true);
t("Para Aliados: Ignora o Primeiro Dano só no Eclesiastes",
  [RG.canalValeNaFicha("ignoraPrimeiroDano", ficha("player", 5)), RG.canalValeNaFicha("ignoraPrimeiroDano", ficha("player", 5, { ecl: false })), RG.canalValeNaFicha("defesa", false)],
  [true, false, true]);
const varsDe = (esconder) => vocabularioDsl({ uniforme_revestimento: 1, desarmado: 1 }, [], { esconder }).flatMap((g) => g.itens.map((i) => i.nome));
t("a variável do uniforme some fora do Eclesiastes", [varsDe(RG.variaveisEscondidas(false)).includes("uniforme_revestimento"), varsDe(RG.variaveisEscondidas(true)).includes("uniforme_revestimento"), varsDe(RG.variaveisEscondidas(false)).includes("desarmado")],
  [false, true, true]);
t("e a linha gravada fora dele continua calculando", deriveAfty(ficha("afty", 5, { ecl: false })).contextoDsl.uniforme_revestimento, 0);

console.log(bad.length ? `FALHAS (${bad.length}):\n${bad.join("\n")}` : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(bad.length ? 1 : 0);

/* O Criar Homebrew (2026-11-24): o formulário que vira pacote.
   Prova que cada tipo vira um pacote que o motor aceita, que o número muda na ficha, que a ida e
   volta não perde nada e que o "Padrão do Livro" mede o catálogo de verdade. */
import { register } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
register('data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(".")&&!s.endsWith(".js"))return n(s+".js",c);throw e}}', import.meta.url);
const R = new URL("../src/systems/afty/", import.meta.url).href;
const { deriveAfty } = await import(R + "afty-derive.js");
const AD = await import(R + "afty-addons.js");
const EF = await import(R + "afty-efeitos.js");
const DSL = await import(R + "afty-dsl.js");
const T = await import(R + "afty-talentos.js");
const O = await import(R + "afty-origens.js");
const TR = await import(R + "afty-treinamentos.js");
const EQ = await import(R + "afty-equipamentos.js");
const CONT = await import(R + "afty-efeitos-conteudo.js");
const { createBlankAfty } = await import(R + "afty-schema.js");
const H = await import(R + "homebrew/homebrew-formas.js");
const P = await import(R + "homebrew/homebrew-padrao.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(real) + " != " + JSON.stringify(esperado));
};

/* ------------------------------------------------------------ */
/* UM RASCUNHO COM OS 13 TIPOS                                   */
/* ------------------------------------------------------------ */
const item = (tipo, chave, parcial) => ({ ...H.novoItem(tipo, chave), ...parcial });
const linha = (canal, valor, quando = "sempre", alvo = "") => ({ canal, valor, alvo, quando });
const rascunho = {
  ...H.novoRascunho(),
  nome: "Mesa de Teste", autor: "Templas", resumo: "Homebrew de teste do formulário",
  itens: [
    item("estado", "e1", { nome: "Em Fúria" }),
    item("talento", "t1", { nome: "Pele de Ferro", descricao: "Você recebe +2 de Defesa.", bonus: { avancado: false, linhas: [linha("defesa", 2)], efeitos: [] } }),
    item("talento", "t2", { nome: "Fúria Controlada", descricao: "Em Fúria, +3 de Defesa.", bonus: { avancado: false, linhas: [linha("defesa", 3, "estado:e1")], efeitos: [] } }),
    item("talento", "t3", { nome: "Filho do Vale", grupo: "origem", origem: "item:o1", descricao: "Talento da origem do pacote.", requisitos: [{ tipo: "nd", valor: 3 }] }),
    item("aptidao", "a1", { nome: "Aura Densa", categoria: "aura", descricao: "Aptidão de teste.", requisitos: [{ tipo: "trilha", trilha: "au", valor: 2 }], bonus: { avancado: false, linhas: [linha("rdGeral", 1)], efeitos: [] } }),
    item("tipoDano", "d1", { nome: "Lunar", categoria: "etereo" }),
    item("arma", "w1", { nome: "Foice Lunar", tipoDano: "item:d1", dado: "1d8", props: { fineza: true } }),
    item("escudo", "s1", { nome: "Broquel de Teste", rdEscudo: 2, custo: 1 }),
    item("uniforme", "u1", { nome: "Manto de Teste", defesa: 1, custo: 1 }),
    item("apice", "p1", { nome: "Ápice de Teste", descricao: "Um ápice.", requisitos: [{ tipo: "nd", valor: 20 }] }),
    item("melhoria", "m1", { nome: "Melhoria de Teste", descricao: "Uma melhoria.", maxVezes: 2, bonus: { avancado: false, linhas: [linha("hp", 5)], efeitos: [] } }),
    item("condicao", "c1", { nome: "Atordoado pela Lua", forca: "media" }),
    item("treinamento", "r1", {
      nome: "Treino do Vale",
      etapas: [
        { focos: 1, beneficio: "Etapa 1.", bonus: { avancado: false, linhas: [linha("defesa", 1)], efeitos: [] } },
        { focos: 1, beneficio: "Etapa 2.", bonus: { avancado: false, linhas: [linha("iniciativa", 2)], efeitos: [] } },
        { focos: 1, beneficio: "Etapa 3.", bonus: { avancado: false, linhas: [linha("movimento", 3)], efeitos: [] } },
        { focos: 2, beneficio: "Etapa 4.", bonus: { avancado: false, linhas: [linha("hp", 4)], efeitos: [] } },
      ],
      completo: { beneficio: "Completo.", bonus: { avancado: false, linhas: [linha("pe", 5)], efeitos: [] } },
    }),
    item("origem", "o1", {
      nome: "Nascido do Vale", lore: "Uma origem de teste.",
      fixos: [{ attr: "forca", valor: 2 }],
      caracteristicas: [{ chave: "oc1", id: "", nome: "Sangue do Vale", descricao: "Texto da característica." }],
      bonus: { avancado: false, linhas: [linha("pe", 2)], efeitos: [] },
    }),
    item("cla", "l1", { nome: "Clã da Lua", dono: "item:o1", caracteristicas: [{ chave: "lc1", id: "", nome: "Olhos de Prata", descricao: "Texto." }], bonus: { avancado: false, linhas: [linha("movimento", 1.5)], efeitos: [] } }),
    item("cla", "l2", { nome: "Clã do Teste", dono: "herdado", caracteristicas: [{ chave: "lc2", id: "", nome: "Herança", descricao: "Texto." }], bonus: { avancado: false, linhas: [linha("hp", 3)], efeitos: [] } }),
  ],
};

t("o rascunho completo não tem problema de formulário", H.problemasDoRascunho(rascunho), []);
const { pacote, ids } = H.paraPacote(rascunho);
const ID = (chave) => `${pacote.id}:${ids[chave]}`;
t("o id do pacote sai do nome", pacote.id, "mesa-de-teste");
t("a categoria sugerida é Origens", pacote.categoria, "origens");
t("o pacote passa no validarPacote", AD.validarPacote(pacote), []);
const aplicado = AD.aplicarAddons([pacote]);
t("e instala sem problema", aplicado.problemas, []);
t("sem problema novo nos validadores de catálogo", AD.problemasDaAplicacao(), []);

/* ------------------------------------------------------------ */
/* IDS                                                           */
/* ------------------------------------------------------------ */
const ID_PACOTE_OK = /^[a-z0-9][a-z0-9-]{1,39}$/;
const ID_ENTRADA_OK = /^[a-z0-9][a-z0-9_]{0,63}$/;
t("id de pacote com acento e espaço", H.idDoPacote("Regras da Ação Ímpar!"), "regras-da-acao-impar");
t("id de pacote curto ganha sufixo", ID_PACOTE_OK.test(H.idDoPacote("A")), true);
t("id de pacote longo cabe em 40", H.idDoPacote("x".repeat(80)).length <= 40, true);
const usados = new Set();
const a = H.idDoNome("Pele de Ferro", usados, "tal");
const b = H.idDoNome("Pele de Ferro", usados, "tal");
t("id de entrada", [a, b], ["tal_pele_de_ferro", "tal_pele_de_ferro_2"]);
t("todo id de entrada do pacote passa na regex", Object.values(ids).every((x) => ID_ENTRADA_OK.test(x)), true);
t("id de entrada sem nome", ID_ENTRADA_OK.test(H.idDoNome("", new Set(), "tal")), true);
t("id já gravado nunca muda", H.paraPacote({ ...rascunho, itens: rascunho.itens.map((i) => (i.chave === "t1" ? { ...i, id: "tal_velho", nome: "Outro Nome" } : i)) }).ids.t1, "tal_velho");

/* ------------------------------------------------------------ */
/* O NÚMERO MUDA NA FICHA, NOS DOIS SISTEMAS                     */
/* ------------------------------------------------------------ */
const ficha = (sistema, parcial = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  if (sistema === "player") c.system = "player";
  c.core.nd = 6;
  c.core.origem = { id: "inato" };
  c.addons = [pacote];
  return { ...c, ...parcial };
};
for (const sistema of ["afty", "player"]) {
  const sem = deriveAfty(ficha(sistema));
  const com = deriveAfty(ficha(sistema, { talentos: [ID("t1")] }));
  t(`${sistema}: o Talento com +2 de Defesa sobe a Defesa em 2`, com.defesa - sem.defesa, 2);
  t(`${sistema}: a parte da Defesa leva o nome do Talento`,
    (com.efeitos?.detalhes ?? []).some((d) => d.canal === "defesa" && d.nome === "Pele de Ferro"), true);
}

/* "Quando" preso a um Estado de Combate do pacote. */
const varEstado = H.variavelDoEstado(pacote.id, ids.e1);
t("a variável do Estado é o normalizarVariavel do id prefixado", varEstado, DSL.normalizarVariavel(ID("e1")));
const furia = (combate) => deriveAfty(ficha("player", { talentos: [ID("t2")], combate })).defesa;
const fora = furia(undefined);
t("Estado desligado não soma", furia({ ativo: true }) - fora, 0);
t("Estado ligado e Em Combate soma 3", furia({ ativo: true, [ID("e1")]: true }) - fora, 3);
t("Estado ligado fora de combate não soma", furia({ ativo: false, [ID("e1")]: true }) - fora, 0);

/* A Origem do pacote: o bônus de atributo, o Bônus da Origem e o Talento de Origem. */
const doVale = ficha("player", { core: { ...ficha("player").core, origem: { id: ID("o1") } } });
const inato = ficha("player");
const dVale = deriveAfty(doVale);
const dInato = deriveAfty(inato);
t("a Origem do pacote dá +2 de Força fixo (a ficha em branco tem 10)", dVale.attrEff.forca, 12);
t("a Origem do pacote existe no catálogo", O.getOrigem(ID("o1"))?.nome, "Nascido do Vale");
t("a Origem guarda o bônus fixo", O.getOrigem(ID("o1"))?.bonusAtributos, { forca: 2 });
t("os Pontos Livres viram a característica com bonus.distribuir",
  O.getOrigem(ID("o1"))?.caracteristicas?.[0]?.bonus, { distribuir: 1, maxPorAtributo: 1, entre: ["forca", "destreza", "constituicao", "inteligencia", "sabedoria", "presenca"] });
t("o Bônus da Origem (+2 PE) entra", dVale.pe - dInato.pe, 2);
const reqOrigem = T.getTalento(ID("t3"))?.requisitos?.[0];
t("o Talento de Origem exige a Origem do pacote, prefixada", reqOrigem, { tipo: "origem", id: ID("o1") });
t("quem não tem a Origem não qualifica",
  T.avaliarRequisitoTalento(reqOrigem, { origemId: "inato" }).ok, false);
t("quem tem a Origem qualifica",
  T.avaliarRequisitoTalento(reqOrigem, { origemId: ID("o1") }).ok, true);

/* Os clãs: o do Herdado e o da Origem do pacote. */
t("o clã do Herdado entra na lista do Herdado", (O.clasDaOrigem("herdado") ?? []).some((c) => c.id === ID("l2")), true);
t("o clã da Origem do pacote entra na lista dela", (O.clasDaOrigem(ID("o1")) ?? []).map((c) => c.id), [ID("l1")]);
t("e sai da lista do Herdado", (O.clasDaOrigem("herdado") ?? []).some((c) => c.id === ID("l1")), false);
const comCla = deriveAfty(ficha("player", { core: { ...ficha("player").core, origem: { id: ID("o1"), cla: ID("l1") } } }));
t("o Bônus do Clã (+1,5 de Movimento) entra", comCla.movimento - dVale.movimento, 1.5);

/* O Treinamento: a etapa 2 soma as etapas 1 e 2, e não as outras nem o Completo. */
const treino = (etapa) => deriveAfty(ficha("player", { treinamentos: { [ID("r1")]: etapa } }));
const t0 = deriveAfty(ficha("player"));
const t2 = treino(2);
t("o Treinamento existe", !!TR.getTreinamento(ID("r1")), true);
t("etapa 2: +1 Defesa e +2 Iniciativa", [t2.defesa - t0.defesa, (t2.iniciativa ?? 0) - (t0.iniciativa ?? 0)], [1, 2]);
t("etapa 2: nada das etapas 3 e 4 nem do Completo", [t2.movimento - t0.movimento, t2.hp - t0.hp, t2.pe - t0.pe], [0, 0, 0]);
t("Completo: +5 PE", treino(5).pe - t0.pe, 5);

/* A Arma com o Tipo de Dano do próprio pacote. */
const arma = EQ.getEquipamento("arma", ID("w1"));
t("a Arma aponta para o Tipo de Dano prefixado", arma?.dano?.tipo, ID("d1"));
t("e o Tipo de Dano existe", EQ.TIPOS_DANO[ID("d1")], "Lunar");

/* ------------------------------------------------------------ */
/* QUANDO EM ORIGEM, CLÃ E TREINAMENTO, E O BÔNUS DA CARACTERÍSTICA */
/* ------------------------------------------------------------ */
/* Os três entram no estágio MONTANTE, e o efeito que lê a bancada desce ao
   principal (`separarEfeitosDeBancada`). O "Desarmado" desce desde 2026-11-24. */
const dois = {
  ...H.novoRascunho(), nome: "Mesa Dois",
  itens: [
    item("estado", "e2", { nome: "Concentrado" }),
    item("origem", "o2", {
      nome: "Filho da Névoa", fixos: [], livres: { quantidade: 0, maximo: 1, entre: [] },
      caracteristicas: [{ chave: "c2", id: "", nome: "Passos Leves", descricao: "Texto.", bonus: { avancado: false, linhas: [linha("iniciativa", 4)], efeitos: [] } }],
      bonus: { avancado: false, linhas: [linha("defesa", 2, "combate"), linha("movimento", 3, "desarmado")], efeitos: [] },
    }),
    item("cla", "l3", { nome: "Clã da Névoa", dono: "item:o2", caracteristicas: [{ chave: "c3", id: "", nome: "Olhar", descricao: "Texto.", bonus: H.bonusVazio() }], bonus: { avancado: false, linhas: [linha("atencao", 5, "estado:e2")], efeitos: [] } }),
    item("treinamento", "r2", {
      nome: "Treino da Névoa",
      etapas: [
        { focos: 1, beneficio: "Etapa 1.", bonus: { avancado: false, linhas: [linha("cd", 3, "estado:e2")], efeitos: [] } },
        { focos: 1, beneficio: "Etapa 2.", bonus: H.bonusVazio() },
        { focos: 1, beneficio: "Etapa 3.", bonus: H.bonusVazio() },
        { focos: 2, beneficio: "Etapa 4.", bonus: H.bonusVazio() },
      ],
      completo: { beneficio: "", bonus: H.bonusVazio() },
    }),
  ],
};
t("o segundo rascunho não tem problema", H.problemasDoRascunho(dois), []);
const P2 = H.paraPacote(dois);
const ID2 = (chave) => `${P2.pacote.id}:${P2.ids[chave]}`;
t("o segundo pacote passa no validarPacote", AD.validarPacote(P2.pacote), []);
t("o bônus da característica sai na raiz da Origem com o nome dela",
  P2.pacote.acrescenta.origens[0].efeitos.at(-1), { canal: "iniciativa", expr: "4", nome: "Passos Leves" });
const fichaDois = (combate, parcial = {}) => {
  AD.aplicarAddons([P2.pacote]);
  const c = createBlankAfty();
  c.rulesVersion = "player"; c.system = "player"; c.core.nd = 6;
  c.core.origem = { id: ID2("o2"), cla: ID2("l3") };
  c.treinamentos = { [ID2("r2")]: 1 };
  c.addons = [P2.pacote];
  return deriveAfty({ ...c, combate, ...parcial });
};
const fora2 = fichaDois(undefined);
const comb2 = fichaDois({ ativo: true });
const conc2 = fichaDois({ ativo: true, [ID2("e2")]: true });
t("Origem: +2 de Defesa só Em Combate", [comb2.defesa - fora2.defesa, conc2.defesa - comb2.defesa], [2, 0]);
t("Clã: +5 de Atenção só com o Estado do pacote", [comb2.atencao - fora2.atencao, conc2.atencao - comb2.atencao], [0, 5]);
t("Treinamento: +3 de CD só com o Estado do pacote", [comb2.cd - fora2.cd, conc2.cd - comb2.cd], [0, 3]);
t("Característica: +4 de Iniciativa sempre", fora2.iniciativa, 4);
t("e o hover mostra o nome da característica",
  (fora2.efeitos?.detalhes ?? []).some((d) => d.canal === "iniciativa" && d.nome === "Passos Leves"), true);
const armado = fichaDois(undefined, { equipamentos: { itens: [{ uid: "a1", tipo: "arma", refId: "arm_adaga", equipado: true }] } });
t("Origem: +3 de Movimento Desarmado, e nada com a arma na mão", [fora2.movimento - armado.movimento], [3]);
const volta2 = H.doPacote(P2.pacote);
t("o pacote com bônus de característica volta ao formulário", volta2 !== null, true);
t("a característica recebe o bônus de volta", volta2?.itens.find((i) => i.tipo === "origem")?.caracteristicas[0].bonus.linhas, [linha("iniciativa", 4)]);
t("e o Quando da Origem volta", volta2?.itens.find((i) => i.tipo === "origem")?.bonus.linhas.map((l) => l.quando), ["combate", "desarmado"]);
t("efeito com nome que não é de característica não volta",
  H.doPacote({ ...P2.pacote, acrescenta: { ...P2.pacote.acrescenta, origens: [{ ...P2.pacote.acrescenta.origens[0], efeitos: [{ canal: "pe", expr: "1", nome: "Outro" }] }] } }), null);
t("duas características com o mesmo nome é problema",
  H.problemasDoRascunho({ ...dois, itens: [item("origem", "z", { nome: "Z", caracteristicas: [
    { chave: "a", id: "", nome: "Igual", descricao: "T", bonus: H.bonusVazio() }, { chave: "b", id: "", nome: "Igual", descricao: "T", bonus: H.bonusVazio() }] })] }).map((p) => p.texto),
  ["Z: Duas Características com o Mesmo Nome"]);
AD.aplicarAddons([pacote]);

/* ------------------------------------------------------------ */
/* O AVISO DE EFEITO NA COLAGEM (sem recusar)                    */
/* ------------------------------------------------------------ */
const torto = { id: "torto", nome: "Torto", versao: "1.0.0", paraRaw: "afty", acrescenta: { talentos: [
  { id: "t", nome: "T", grupo: "geral", descricao: "D", efeitos: [{ canal: "defesaa", expr: "2" }, { canal: "pe", expr: "2 +" }] },
] } };
t("o pacote com canal errado continua sendo aceito", AD.validarPacote(torto), []);
const apTorto = AD.aplicarAddons([torto]);
t("e o canal e a fórmula errados viram aviso da aplicação",
  apTorto.problemas.filter((p) => p.pacote === "torto").flatMap((p) => p.problemas).length, 2);
const reais = readdirSync(new URL("../addons/", import.meta.url)).filter((f) => f.endsWith(".json"))
  .filter((f) => AD.avisosDeEfeitosDoPacote(AD.normalizarPacote(JSON.parse(readFileSync(new URL(`../addons/${f}`, import.meta.url), "utf8")))).length);
t("nenhum addon do repositório ganha aviso de efeito", reais, []);
AD.aplicarAddons([pacote]);

/* ------------------------------------------------------------ */
/* IDA E VOLTA                                                   */
/* ------------------------------------------------------------ */
/* A ordem das famílias no objeto não importa (o registro lê por nome), então a
   comparação ordena as chaves. A ordem das LISTAS continua valendo. */
const canon = (x) => (Array.isArray(x) ? x.map(canon)
  : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const volta = H.doPacote(pacote);
t("o pacote do formulário volta ao formulário", volta !== null, true);
t("e volta ao mesmo pacote", canon(H.paraPacote(volta).pacote), canon(pacote));
const normalizado = AD.normalizarPacote(pacote);
t("o pacote gravado pela biblioteca (normalizado) também volta", canon(H.paraPacote(H.doPacote(normalizado)).pacote), canon(pacote));
t("o Bônus preso ao Estado volta como Estado", volta.itens.find((i) => i.nome === "Fúria Controlada").bonus.linhas[0].quando, `estado:${ids.e1}`);
t("a categoria automática volta vazia", volta.categoria, "");

const avancado = { ...rascunho, itens: [item("talento", "x", { nome: "Fórmula", descricao: "Texto.", bonus: { avancado: true, linhas: [], efeitos: [{ canal: "cd", expr: "piso(nd / 2)" }] } })] };
const pAv = H.paraPacote(avancado).pacote;
t("o Avançado sai como escrito", pAv.acrescenta.talentos[0].efeitos, [{ canal: "cd", expr: "piso(nd / 2)" }]);
t("e volta como Avançado", H.doPacote(pAv).itens[0].bonus.avancado, true);
t("Avançado em Origem volta como Avançado (desde que o Quando vale lá)", H.doPacote({ ...pacote, acrescenta: { origens: [{ id: "x", nome: "X", bonusAtributos: {}, caracteristicas: [], efeitos: [{ canal: "pe", expr: "nd" }] }] } })?.itens.find((i) => i.tipo === "origem")?.bonus.avancado, true);

/* A volta é estrita: nenhum pacote complexo abre no formulário. */
t("pacote com permite não volta", H.doPacote({ ...pacote, permite: ["contar"] }), null);
t("pacote com família fora do formulário não volta", H.doPacote({ ...pacote, acrescenta: { ...pacote.acrescenta, habilidades: [{ id: "h", nome: "H" }] } }), null);
t("entrada com campo desconhecido não volta", H.doPacote({ ...pacote, acrescenta: { talentos: [{ ...pacote.acrescenta.talentos[0], usos: 2 }] } }), null);
t("origem com variacaoDe não volta", H.doPacote({ ...pacote, acrescenta: { origens: [{ ...pacote.acrescenta.origens[0], variacaoDe: "inato" }] } }), null);
const repo = readdirSync(new URL("../addons/", import.meta.url)).filter((f) => f.endsWith(".json"));
const abrem = repo.filter((f) => H.doPacote(JSON.parse(readFileSync(new URL(`../addons/${f}`, import.meta.url), "utf8"))));
for (const f of abrem) {
  const p = AD.normalizarPacote(JSON.parse(readFileSync(new URL(`../addons/${f}`, import.meta.url), "utf8")));
  const r = H.doPacote(p);
  t(`${f}: o que abre volta igual nas famílias`, canon(H.paraPacote(r).pacote.acrescenta ?? {}), canon(Object.fromEntries(Object.entries(p.acrescenta ?? {}).filter(([, l]) => l.length))));
}

/* ------------------------------------------------------------ */
/* PROBLEMAS DO FORMULÁRIO                                       */
/* ------------------------------------------------------------ */
const vazio = H.problemasDoRascunho(H.novoRascunho()).map((p) => p.texto);
t("rascunho vazio pede nome e item", vazio, ["Falta o Nome do Homebrew", "O Homebrew Ainda Não Tem Nenhum Item"]);
const semOrigem = H.problemasDoRascunho({ ...rascunho, itens: [item("talento", "q", { nome: "Q", descricao: "D", grupo: "origem", origem: "" })] }).map((p) => p.texto);
t("Talento de Origem sem origem", semOrigem, ["Q: Escolha a Origem do Talento"]);
const semAlvo = H.problemasDoRascunho({ ...rascunho, itens: [item("talento", "q", { nome: "Q", descricao: "D", bonus: { avancado: false, linhas: [linha("atributo", 1)], efeitos: [] } })] }).map((p) => p.texto);
t("Bônus de Atributo sem alvo", semAlvo, ["Q: Escolha o Alvo do Bônus"]);

/* ------------------------------------------------------------ */
/* CANAIS, QUANDO E VERSÃO                                       */
/* ------------------------------------------------------------ */
const canais = new Set(EF.EFEITO_CANAIS.map((c) => c.id));
t("todo canal do Bônus simples existe no Motor", H.BONUS_SIMPLES.filter((b) => !canais.has(b.canal)).map((b) => b.canal), []);
t("o alvo do Bônus simples bate com o do canal",
  H.BONUS_SIMPLES.filter((b) => b.alvo && EF.EFEITO_CANAIS.find((c) => c.id === b.canal)?.alvo !== b.alvo).map((b) => b.canal), []);
t("todo Quando simples é expressão válida", H.QUANDO_SIMPLES.filter((q) => q.expr && !DSL.validateExpression(q.expr).ok).map((q) => q.id), []);
t("valor negativo é expressão válida", DSL.validateExpression("-2").ok, true);
t("a versão sobe no patch", [H.proximaVersao("1.0.0"), H.proximaVersao("2.3.9"), H.proximaVersao("x")], ["1.0.1", "2.3.10", "1.0.0"]);
t("a chave do rascunho fica no aparelho (S-37)", H.CHAVE_RASCUNHO.endsWith("_aparelho_v1"), true);

/* ------------------------------------------------------------ */
/* PADRÃO DO LIVRO                                               */
/* ------------------------------------------------------------ */
const padrao = P.medirPadrao({
  talentos: AD.catalogoBasicoDaFamilia("talentos"), aptidoes: AD.catalogoBasicoDaFamilia("aptidoes"),
  apices: AD.catalogoBasicoDaFamilia("apices"), melhoriasSuperiores: AD.catalogoBasicoDaFamilia("melhoriasSuperiores"),
  origens: AD.catalogoBasicoDaFamilia("origens"), clas: AD.catalogoBasicoDaFamilia("clas"),
  treinamentos: AD.catalogoBasicoDaFamilia("treinamentos"), armas: AD.catalogoBasicoDaFamilia("armas"),
  escudos: AD.catalogoBasicoDaFamilia("escudos"), uniformes: AD.catalogoBasicoDaFamilia("uniformes"),
}, {
  talentos: CONT.TALENTO_EFEITOS, aptidoes: CONT.APTIDAO_EFEITOS, apices: CONT.APICE_EFEITOS,
  melhoriasSuperiores: CONT.MELHORIA_EFEITOS, origens: CONT.ORIGEM_EFEITOS, clas: CONT.CLA_EFEITOS,
});
/* Os tetos são medidos, nunca escritos: o assert recalcula à mão um deles. */
const tetoDefesaTalento = Math.max(...AD.catalogoBasicoDaFamilia("talentos")
  .flatMap((tal) => [...(tal.efeitos ?? []), ...(CONT.TALENTO_EFEITOS[tal.id] ?? [])])
  .filter((e) => e.canal === "defesa" && !e.quando && /^-?\d+(\.\d+)?$/.test(String(e.expr).trim()))
  .map((e) => Number(e.expr)));
t("o teto de Defesa do Talento é o maior constante do livro", padrao.bonus.talentos.defesa ?? -Infinity, tetoDefesaTalento);
t("a Origem do livro tem um teto de pontos", Number.isFinite(padrao.origemPontos), true);
t("há teto de arma por classe e categoria", Object.keys(padrao.armas).length > 0, true);
const exagero = { ...rascunho, itens: [item("talento", "z", { nome: "Exagero", descricao: "D", bonus: { avancado: false, linhas: [linha("defesa", 999)], efeitos: [] } })] };
const avisos = P.avisosDePadrao(exagero, padrao, (c) => c);
t("bônus acima do livro avisa", avisos.length === 1 && avisos[0].texto.startsWith("Exagero: Acima do Padrão do Livro"), Number.isFinite(padrao.bonus.talentos.defesa));
t("bônus dentro do livro não avisa", P.avisosDePadrao({ itens: [item("talento", "z", { nome: "Ok", bonus: { avancado: false, linhas: [linha("defesa", 1)], efeitos: [] } })] }, padrao).length, 0);
t("o aviso nunca vira problema do formulário", H.problemasDoRascunho(exagero), []);
t("origem com mais pontos que o livro avisa",
  P.avisosDePadrao({ itens: [item("origem", "o", { nome: "Forte", fixos: [{ attr: "forca", valor: 50 }] })] }, padrao).length, 1);
t("Avançado não passa pela comparação",
  P.avisosDePadrao({ itens: [item("talento", "z", { nome: "F", bonus: { avancado: true, linhas: [], efeitos: [{ canal: "defesa", expr: "999" }] } })] }, padrao).length, 0);

/* ------------------------------------------------------------ */
/* TEXTO DE TELA                                                 */
/* ------------------------------------------------------------ */
const DASH = String.fromCharCode(0x2014);
const pasta = new URL("../src/systems/afty/homebrew/", import.meta.url);
for (const f of readdirSync(pasta)) {
  const src = readFileSync(new URL(f, pasta), "utf8");
  t(`${f}: sem U+2014`, src.includes(DASH), false);
  /* Os textos de tela (rótulos e mensagens entre aspas) não usam ponto e vírgula. */
  const textos = [...src.matchAll(/(?:rotulo|label|texto|titulo)[=:]\s*"([^"]*)"/g)].map((m) => m[1]);
  t(`${f}: texto de tela sem ponto e vírgula`, textos.filter((x) => x.includes(";")), []);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

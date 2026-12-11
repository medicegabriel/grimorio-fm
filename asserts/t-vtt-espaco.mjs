/* VTT dos Encontros, T-06 (2026-12-08): o `espacoDe` dos três motores do Encontro (contrato C-08, E-27).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 4.4 e 6.2. O que se prende aqui: cada edição lê o próprio motor, o que o
   motor não sabe volta null (nunca um padrão), zero só quando o motor diz zero, e a saída já está na forma do contrato. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync } from "node:fs";

const SRC = new URL("../src/", import.meta.url).href;
const A = SRC + "systems/afty/";
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty, AFTY_TAMANHOS } = await import(A + "afty-schema.js");
const { aplicarAddons, limparAddons } = await import(A + "afty-addons.js");
const S = await import(A + "ficha/ficha-sessao.js");
const Mo = await import(A + "encontros/motores/index.js");
const E = await import(A + "encontros/vtt/contrato-espaco.js");
const M = await import(A + "encontros/modelo.js");
const { TAMANHO_INFO } = await import(SRC + "components/fm-tables.js");
const { motorAfty, motor252, motorMarcador, espacoDoCombatente } = Mo;

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

const congelar = (v) => {
  if (v && typeof v === "object" && !Object.isFrozen(v)) {
    Object.values(v).forEach(congelar);
    Object.freeze(v);
  }
  return v;
};
const rotulos = (esp, campo) => esp.fontes.filter((f) => f.campo === campo).map((f) => f.rotulo);
const numeros = (esp) => [esp.tamanho, esp.metrosOcupados, esp.alcanceCorpoM];
const andar = (esp) => [esp.deslocamentoM.caminhada, esp.deslocamentoM.voo, esp.deslocamentoM.escalada];
const sentidos = (esp) => [esp.sentidosM.visaoNoEscuro, esp.sentidosM.percepcaoAsCegas, esp.sentidosM.sentidoSismico];
/* Toda saída já sai na forma do contrato: normalizar de novo não muda nada, nem a ordem das chaves. */
const naForma = (nome, esp) => t(`${nome}: na forma do contrato`, esp, E.normalizarEspaco(esp));
const C = (nome) => ({ id: `c_${nome}`, nome });

/* ============================================================ */
/* 1. A INTERFACE                                                */
/* ============================================================ */
t("espacoDe está na interface", Mo.VERBOS_DO_MOTOR.includes("espacoDe"), true);
t("os três adaptadores têm a interface inteira", [motorAfty, motor252, motorMarcador].map(Mo.faltasDoAdaptador), [[], [], []]);
t("chamar sem argumento não quebra", [motorAfty, motor252, motorMarcador].map((m) => E.normalizarEspaco(m.espacoDe()).fontes.length >= 0), [true, true, true]);
t("os tamanhos dos dois livros são os do contrato", [AFTY_TAMANHOS.map((x) => x.value), Object.keys(TAMANHO_INFO)], [[...E.TAMANHOS], [...E.TAMANHOS]]);

/* ============================================================ */
/* 2. O AFTY                                                     */
/* ============================================================ */
const ficha = ({ sistema = "afty", aptidoes = [], efeitos = [], extra = {} } = {}) => {
  const c = createBlankAfty();
  c.rulesVersion = sistema;
  c.core = { ...c.core, nd: 10, tecnicaEfeitos: efeitos };
  c.aptidoesAmaldicoadas = aptidoes.map(() => "mal_crescimento_corporal");
  c.aptidaoOpcoesRepetidas = aptidoes.length ? { mal_crescimento_corporal: aptidoes } : {};
  return { ...c, ...extra };
};
const afty = (d) => motorAfty.espacoDe({ derivado: d });

for (const sistema of ["afty", "player"]) {
  const tag = (s) => `${sistema}: ${s}`;
  const d = deriveAfty(ficha({ sistema }));
  // Congelar o derivado inteiro congelaria os catálogos que ele cita: o que se confere é o que o `espacoDe` lê.
  const lido = () => JSON.stringify([d.tamanho, d.tamanhoEspacoAlcance, d.movimento, d.voo, d.partes.tamanho, d.partes.movimento, d.partes.voo]);
  const antes = lido();
  const medio = afty(d);
  t(tag("não muda o derivado"), lido(), antes);
  naForma(tag("médio"), medio);
  t(tag("médio ocupa e alcança 1,5"), numeros(medio), ["medio", 1.5, 1.5]);
  t(tag("o movimento é o do derivado, voo zero é não voar e escalada não existe"), andar(medio), [d.movimento, 0, null]);
  t(tag("sentidos sem campo ficam null"), sentidos(medio), [null, null, null]);
  t(tag("o hover do movimento começa na Base"), rotulos(medio, "deslocamentoM.caminhada")[0], "Base: 9");
  t(tag("e o do espaço diz o Tamanho"), rotulos(medio, "metrosOcupados"), ["Tamanho: Médio"]);

  const grande = afty(deriveAfty(ficha({ sistema, aptidoes: ["aumentar"] })));
  t(tag("Crescimento Corporal: Grande, 3 e 3"), numeros(grande), ["grande", 3, 3]);
  t(tag("com a origem do Tamanho no hover"), rotulos(grande, "tamanho").length >= 2, true);
  t(tag("Enorme ocupa 4,5"), numeros(afty(deriveAfty(ficha({ sistema, aptidoes: ["aumentar", "aumentar"] })))), ["enorme", 4.5, 4.5]);

  const voador = deriveAfty(ficha({ sistema, efeitos: [{ canal: "voo", expr: "6" }] }));
  t(tag("o voo vem do derivado"), afty(voador).deslocamentoM.voo, 6);
  t(tag("e a fonte do voo aparece"), rotulos(afty(voador), "deslocamentoM.voo").length, 1);

  const imovel = afty(deriveAfty(ficha({ sistema }), { condicoes: [C("Imóvel")] }));
  t(tag("Imóvel é zero, e não null"), [imovel.deslocamentoM.caminhada, imovel.deslocamentoM.voo], [0, 0]);

  const fixo = afty(deriveAfty(ficha({ sistema, extra: { statOverrides: { movimento: 24 } } })));
  t(tag("o valor fixado na aba Cálculos vale"), fixo.deslocamentoM.caminhada, 24);
  t(tag("e o hover diz que foi à mão"), rotulos(fixo, "deslocamentoM.caminhada"), ["Ajuste Manual"]);
}

/* O caminho do Encontro: a sessão com condição passa pelo derive do motor. */
{
  const f = ficha({ extra: { id: "f1", name: "Alvo" } });
  const sessao = S.sessaoEmBranco(deriveAfty(f));
  const lento = motorAfty.condicao(sessao, null, { modo: "adicionar", condicao: C("Imóvel") });
  const d = motorAfty.derivar(f, lento, 0);
  t("a condição da sessão chega ao espaço", motorAfty.espacoDe({ ficha: f, estado: lento, derivado: d }).deslocamentoM.caminhada, 0);
}

/* DR-15: o personagem do Eclesiastes lê o mesmo motor do Afty. */
{
  const d = deriveAfty(ficha({ sistema: "player", extra: { edicaoDeRegras: "eclesiastes" } }));
  const esp = afty(d);
  t("Eclesiastes: a ficha é mesmo da edição", !!d.eclesiastes, true);
  naForma("Eclesiastes", esp);
  t("Eclesiastes: o que o derivado diz", [...numeros(esp), esp.deslocamentoM.caminhada], [d.tamanho, d.tamanhoEspacoAlcance, d.tamanhoEspacoAlcance, d.movimento]);
}

/* Vislumbre Celeste: o único sentido com alcance em metros. */
{
  const pacote = JSON.parse(readFileSync(new URL("../addons/vislumbre-celeste.json", import.meta.url), "utf8"));
  aplicarAddons([pacote]);
  const d = deriveAfty(ficha({ extra: { addons: [pacote], aptidoes: { au: 0, cl: 4, bar: 0, dom: 0, er: 0 } } }));
  const esp = afty(d);
  t("Vislumbre: o alcance da percepção às cegas é o do derivado", [d.vislumbre.tem, d.vislumbre.visao > 0, esp.sentidosM.percepcaoAsCegas === d.vislumbre.visao], [true, true, true]);
  t("Vislumbre: com a fonte no hover", rotulos(esp, "sentidosM.percepcaoAsCegas"), ["Vislumbre Celeste"]);
  limparAddons();
}

t("sem derivado tudo é null", afty(null), E.ESPACO_DESCONHECIDO);
t("derivado vazio também", afty({}), E.ESPACO_DESCONHECIDO);

/* ============================================================ */
/* 3. A 2.5.2                                                    */
/* ============================================================ */
const criatura = ({ size = "grande", stats = {}, ...resto } = {}) => congelar({
  id: "x",
  name: "Velha",
  core: { nd: 5, patamar: "comum", ...(size === null ? {} : { size }) },
  attributes: { forca: 10, destreza: 10, constituicao: 10, inteligencia: 10, sabedoria: 10, presenca: 10 },
  stats: { hpMax: 40, peMax: 6, guardaInabavalMax: 3, iniciativa: 2, espaco: 3, deslocamento: 12, ...stats },
  ...resto,
});
const comCondicoes = (snapshot, ...nomes) => congelar({
  ...motor252.estadoInicial(snapshot),
  activeConditions: nomes.map((name) => ({ id: `k_${name}`, name })),
});
const v252 = (snapshot, estado = motor252.estadoInicial(snapshot), derivado = motor252.derivar(snapshot, estado)) =>
  motor252.espacoDe({ ficha: snapshot, estado, derivado });

{
  const snap = criatura();
  const esp = v252(snap);
  naForma("2.5.2", esp);
  t("2.5.2: do snapshot", [...numeros(esp), ...andar(esp)], ["grande", 3, 3, 12, null, null]);
  t("2.5.2: nenhum sentido tem alcance", sentidos(esp), [null, null, null]);
  t("2.5.2: a fonte é a ficha", [rotulos(esp, "deslocamentoM.caminhada"), rotulos(esp, "tamanho")], [["Ficha"], ["Ficha"]]);
}

t("2.5.2: sem tamanho na ficha, o Tamanho é null e não Médio", v252(criatura({ size: null })).tamanho, null);
t("2.5.2: tamanho desconhecido é null", v252(criatura({ size: "titanico" })).tamanho, null);
t("2.5.2: nome herdado de objeto não vira tamanho", v252(criatura({ size: "toString" })).tamanho, null);
t("2.5.2: sem o espaço gravado, vale a tabela do Tamanho da ficha", numeros(v252(criatura({ size: "enorme", stats: { espaco: undefined } }))), ["enorme", 4.5, 4.5]);
t("2.5.2: sem tamanho nem espaço, tudo null", numeros(v252(criatura({ size: null, stats: { espaco: undefined } }))), [null, null, null]);
t("2.5.2: sem deslocamento na ficha é null", v252(criatura({ stats: { deslocamento: undefined } })).deslocamentoM.caminhada, null);
{
  const snap = criatura({ stats: { deslocamento: undefined } });
  t("2.5.2: nem com condição o derive inventa o deslocamento", v252(snap, comCondicoes(snap, "Lento")).deslocamentoM.caminhada, null);
}
{
  const snap = criatura();
  const lento = v252(snap, comCondicoes(snap, "Lento"));
  t("2.5.2: Lento corta o deslocamento pela metade", lento.deslocamentoM.caminhada, 6);
  t("2.5.2: e o hover avisa", rotulos(lento, "deslocamentoM.caminhada"), ["Ficha", "Modificado em Combate"]);
  t("2.5.2: Imóvel é zero, e não null", v252(snap, comCondicoes(snap, "Imóvel")).deslocamentoM.caminhada, 0);
  t("2.5.2: penalidade que passa de zero é zero", v252(criatura({ stats: { deslocamento: 1.5 } }), comCondicoes(snap, "Sofrendo")).deslocamentoM.caminhada, 0);
  t("2.5.2: sem derivado e com estado, o deslocamento é desconhecido", andar(v252(snap, comCondicoes(snap, "Imóvel"), null)), [null, null, null]);
  t("2.5.2: e o espaço continua", numeros(v252(snap, comCondicoes(snap), null)), ["grande", 3, 3]);
  t("2.5.2: sem estado de combate vale o da ficha", motor252.espacoDe({ ficha: snap }).deslocamentoM.caminhada, 12);
  t("2.5.2: sem a ficha, vale o snapshot do derivado", motor252.espacoDe({ derivado: motor252.derivar(snap, comCondicoes(snap)) }).deslocamentoM.caminhada, 12);
}
{
  const alada = criatura({ caracteristicas: [{ key: "deslocamento_aereo", nome: "Deslocamento Aéreo" }] });
  const esp = v252(alada);
  naForma("2.5.2 alada", esp);
  t("2.5.2: Deslocamento Aéreo voa o mesmo que anda", andar(esp), [12, 12, null]);
  t("2.5.2: com a fonte", rotulos(esp, "deslocamentoM.voo"), ["Deslocamento Aéreo"]);
  t("2.5.2: o voo acompanha o Lento", v252(alada, comCondicoes(alada, "Lento")).deslocamentoM.voo, 6);
  const caida = v252(alada, comCondicoes(alada, "Caído"));
  naForma("2.5.2 caída", caida);
  t("2.5.2: Caído zera o voo e o chão fica no rastejo", andar(caida), [4.5, 0, null]);
  t("2.5.2: com Caído como fonte do voo", rotulos(caida, "deslocamentoM.voo"), ["Caído"]);
  const semCaracteristica = criatura();
  t("2.5.2: Caído zera o voo de quem voa por outra via", v252(semCaracteristica, comCondicoes(semCaracteristica, "Caído")).deslocamentoM.voo, 0);
  t("2.5.2: sem derivado, Caído ainda zera o voo", andar(v252(alada, comCondicoes(alada, "Caído"), null)), [null, 0, null]);
  t("2.5.2: só pelo nome também conta", v252(criatura({ caracteristicas: [{ nome: "Deslocamento Aéreo" }] })).deslocamentoM.voo, 12);
  t("2.5.2: a personalizada de mesmo nome não conta", v252(criatura({ caracteristicas: [{ tipo: "custom", nome: "Deslocamento Aéreo" }] })).deslocamentoM.voo, null);
}

/* ============================================================ */
/* 4. O MARCADOR E O COMBATENTE                                  */
/* ============================================================ */
{
  const esp = motorMarcador.espacoDe({ estado: { pv: 5, pvMax: 10 } });
  naForma("marcador", esp);
  t("marcador: Médio, 1,5 e 1,5", numeros(esp), ["medio", 1.5, 1.5]);
  t("marcador: sem deslocamento é null, e não zero", andar(esp), [null, null, null]);
  t("marcador: sem sentidos", sentidos(esp), [null, null, null]);
  t("com Vida e sem Vida dão o mesmo espaço", [
    espacoDoCombatente({ tipo: "marcador", motor: null, vida: { pv: 5, pvMax: 10 } }),
    espacoDoCombatente({ tipo: "marcador", motor: null, vida: null }),
  ], [esp, esp]);
}
{
  const snap = criatura();
  const c = M.criarCriatura(snap, { motor: "252" });
  const estado = c.combatState;
  t("o combatente da 2.5.2 fala com o motor dele", numeros(espacoDoCombatente(c, { ficha: c.snapshot, estado, derivado: motor252.derivar(c.snapshot, estado) })), ["grande", 3, 3]);
  t("o combatente do Afty também", numeros(espacoDoCombatente({ tipo: "criatura", motor: "afty" }, { derivado: deriveAfty(ficha()) })), ["medio", 1.5, 1.5]);
  t("o motor é o do combatente, e não o que o derivado parece", numeros(espacoDoCombatente({ tipo: "criatura", motor: "afty" }, { ficha: snap, derivado: null })), [null, null, null]);
  t("sem motor conhecido tudo é null", [espacoDoCombatente({ tipo: "criatura", motor: "outro" }), espacoDoCombatente(null)], [E.ESPACO_DESCONHECIDO, E.ESPACO_DESCONHECIDO]);
}

/* ============================================================ */
/* 5. FRONTEIRA                                                  */
/* ============================================================ */
{
  const ler = (arq) => readFileSync(new URL(`../src/systems/afty/encontros/motores/${arq}`, import.meta.url), "utf8");
  t("o marcador e a interface seguem sem import", ["marcador.js", "interface.js"].map((a) => /^import\s/m.test(ler(a))), [false, false]);
  t("nenhum travessão nos motores", ["interface.js", "afty.js", "m252.js", "m252-vital.js", "marcador.js", "index.js"].filter((a) => ler(a).includes(String.fromCharCode(0x2014))), []);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

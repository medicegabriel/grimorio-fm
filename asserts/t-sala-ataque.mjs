/* O ATAQUE E O PASSO DE QUEM JOGA PELO MAPA (A0 e A35, 2026-12-22). Módulo: `src/nuvem/sala-ataque.js`.

   Este assert prende:
   1. os motores entram primeiro no módulo, e a tela não importa nada do Mestre;
   2. o que a parede bloqueia e as luzes da vista chegam à prévia (janela não vira Cobertura Total);
   3. os alvos são os do painel da Sala, e quem ataca é só o personagem da conta, no aparelho, na vez e sem delegação;
   4. a rolagem sai uma vez: reaplicar a edição na loja não troca o dano que foi no pedido, e a ação gasta não paga outro ataque.
      Alcance e cobertura avisam, não impedem, e o pedido leva o aviso ao Mestre, nunca a outro jogador;
   5. as três diagonais e os três modos do Limitar ao Deslocamento, com o gasto somado na vez;
   6. sem `regrasDeMovimento` na vista nada muda. */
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
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
const { readFileSync } = await import("node:fs");
const SRC = new URL("../src/", import.meta.url);
const Q = await import(new URL("nuvem/sala-ataque.js", SRC).href);
const A = new URL("systems/afty/", SRC).href;
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const S = await import(A + "ficha/ficha-sessao.js");
const Loja = await import(A + "ficha/sessao-loja.js");
await import(A + "encontros/vtt/menu/itens.js");
const { montarMenu } = await import(A + "encontros/vtt/menu/menu-do-token.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

/* ---------- 1. as fontes ---------- */
const ler = (c) => readFileSync(new URL(c, SRC), "utf8");
const modulo = ler("nuvem/sala-ataque.js"), tela = ler("nuvem/sala-ui/AtaqueDoJogador.jsx"), mapa = ler("nuvem/sala-ui/MapaDoJogador.jsx");
t("os motores primeiro", modulo.match(/^import .* from "([^"]+)"/m)[1], "../systems/afty/encontros/motores/index");
t("nada do Mestre", /sala-projetor|sala-mascara|sala_encontro|AtaqueNoMapa"/.test(modulo + tela), false);
t("nenhum travessão", [modulo, tela, mapa, ler("nuvem/sala-ui/ataque-do-jogador.css")].some((s) => s.includes(String.fromCharCode(0x2014))), false);

/* ---------- a mesa ---------- */
const b = createBlankAfty();
const ficha = { ...b, id: "rui-1", name: "Rui", rulesVersion: "player", system: "player", core: { ...b.core, nd: 5 }, especializacoes: [{ id: "combatente", nivel: 5 }] };
const RUI = "pj:rui-1", LIA = "pj:lia-1";
const pub = { visivel: true };
const resumos = {
  [RUI]: { combatente: RUI, tipo: "personagem", nome: "Rui", lado: "jogador", dono: "c-rui", publico: pub },
  [LIA]: { combatente: LIA, tipo: "personagem", nome: "Lia", lado: "jogador", dono: "c-lia", publico: pub },
  lobo: { combatente: "lobo", tipo: "criatura", nome: "Lobo", lado: "inimigo", dono: null, visao: "aberta", publico: pub },
  pino: { combatente: "pino", tipo: "marcador", nome: "Pino", lado: "neutro", dono: null, publico: pub },
};
const derivada = deriveAfty(ficha);
const retratoCom = (sessao) => ({
  eu: { conta: "c-rui", papel: "jogador" }, estado: { status: "ativo", rodada: 2 }, resumos, membros: {}, compartilhamentos: [], operacoes: [],
  fichas: { [RUI]: { ficha: { dados: ficha }, sessao: { dados: sessao } } },
});
Loja.gravar("rui-1", S.sessaoEmBranco(derivada));
const retrato = retratoCom(Loja.ler("rui-1", () => derivada));
const tok = (id, x, y) => ({ id, x, y, lado: 1, nome: resumos[id].nome, elevacao: 0, versao: 1, cenaId: "c1", piso: "p1" });
const tokens = [tok(RUI, 160, 160), tok(LIA, 480, 480), tok("lobo", 224, 160), tok("pino", 32, 32)];
const { normalizarElementos } = await import(A + "encontros/vtt/contrato-vista.js");
const normalizarElementosDaVista = (e) => ({ elementos: normalizarElementos({ cabecalho: { cenaId: "c1", piso: "p1", nome: "C", largura: 1280, altura: 1280, grade: { tipo: "quadrada", celulaPx: 64, metrosPorCelula: 1.5 }, ambiente: { iluminacao: "plena" } }, ...e }) });
const { cenaDaVista } = await import(new URL("nuvem/sala-vtt.js", SRC).href);
const cena = cenaDaVista({ elementos: { cabecalho: { cenaId: "c1", piso: "p1", nome: "C", largura: 1280, altura: 1280, grade: { tipo: "quadrada", celulaPx: 64, metrosPorCelula: 1.5 }, ambiente: { iluminacao: "plena" } } } });

/* ---------- 2. a cena da prévia ---------- */
const seg = (visao) => ({ a: [192, 0], b: [192, 640], visao });
const previaCom = (visao) => Q.cenaDaPrevia(cena, { paredes: visao ? [seg(visao)] : [], luzes: [{ id: "l1", x: 160, y: 160, raioClaroM: 6, raioPenumbraM: 9, intensidade: 1 }] });
t("a parede leva o que bloqueia", ["sim", "nao", "limitada"].map((v) => previaCom(v).pisos[0].paredes[0].bloqueia.visao), ["sim", "nao", "limitada"]);
t("a luz entra ligada", [previaCom(null).pisos[0].luzes[0].ligada, previaCom(null).pisos[0].luzes[0].raioClaroM], [true, 6]);

/* ---------- 3. quem ---------- */
t("os alvos do painel, sem o marcador e sem mim", Q.alvosNoMapa(retrato, tokens).map((x) => x.id), [LIA, "lobo"]);
const naVez = { ativa: true, rodada: 2, vezId: RUI };
const quem = (extra) => Q.atacantesNoMapa({ retrato, tokens, faixa: naVez, ...extra });
t("na vez, o meu", quem(), { ids: [RUI], motivo: null });
t("fora da vez", quem({ faixa: { ...naVez, vezId: "lobo" } }).motivo, "Fora da Vez");
t("sem combate, livre", quem({ faixa: { ativa: false, vezId: null, rodada: 0 } }).ids, [RUI]);
t("delegado", quem({ delegado: () => true }).motivo, "Personagem Delegado");
t("sem ficha aqui", quem({ noAparelho: () => false }).motivo, "Ficha Fora do Aparelho");
t("sem token aqui", quem({ tokens: tokens.slice(1) }).motivo, "Sem Personagem Neste Piso");
t("o Mestre não ataca por aqui", Q.atacantesNoMapa({ retrato: { ...retrato, eu: { conta: "c-rui", papel: "mestre" } }, tokens, faixa: naVez }).ids, []);
const itemDe = (papel, contexto, extra = {}) => montarMenu({ id: "lobo", combatente: resumos.lobo, token: {}, papel, contexto, ...extra }).filter((i) => /^atacar/.test(i.id)).map((i) => i.id);
t("o item do jogador só com a ligação", [itemDe("jogador", {}), itemDe("jogador", { aoAtacarAlvo() {} }), itemDe("mestre", { aoAtacarAlvo() {} })], [[], ["atacarAlvo"], []]);

/* ---------- 4. a rolagem ---------- */
const meu = Q.criarLeitorDoPersonagem()(retrato, RUI, { noAparelho: true });
const armas = Q.armasDoPersonagem(meu);
t("há arma na ficha", armas.length > 0 && armas.every((a) => a.id.startsWith("linha:")), true);
const uso = armas[0].uso;
const ver = (visao, extra) => Q.previaDoAtaque({ cena: previaCom(visao), tokens, resumos, meu, alvoId: "lobo", uso, ...extra });
t("adjacente, sem aviso", [ver(null).distanciaM, ver(null).avisos], [1.5, []]);
t("a parede tira a linha de visão, a janela não", [ver("nao").avisos, ver("sim").avisos], [[], ["Sem Linha de Visão"]]);
const longo = { ...uso, alcance: null, categoriaDeAlcance: null };
const pertoDoAlvo = (visao) => Q.previaDoAtaque({ cena: Q.cenaDaPrevia(cena, { paredes: [{ a: [300, 0], b: [300, 640], visao }] }), tokens: tokens.map((x) => (x.id === "lobo" ? { ...x, x: 352 } : x)), resumos, meu, alvoId: "lobo", uso: longo }).avisos.includes("Cobertura Total");
t("a Cobertura Total avisa, a janela não", ["nao", "sim"].map(pertoDoAlvo), [false, true]);
const longe = tokens.map((x) => (x.id === "lobo" ? { ...x, x: 1120, y: 1120 } : x));
const previaLonge = Q.previaDoAtaque({ cena: previaCom(null), tokens: longe, resumos, meu, alvoId: "lobo", uso });
t("fora de alcance avisa e não impede (plano, 2.9)", [previaLonge.avisos.includes("Fora de Alcance"), Object.hasOwn(previaLonge, "bloqueio"), /bloqueio/.test(tela)], [true, false, false]);
let sorteios = 0;
const rng = () => { sorteios++; return ((sorteios * 37) % 97) / 97; };
const r = Q.rolarAtaqueDoJogador({ retrato, meu, uso, alvoId: "lobo", previa: ver(null) }, rng);
const gravada = () => Loja.ler("rui-1", () => derivada);
const linhas = (tipo) => gravada().log.filter((l) => l.tipo === tipo).map((l) => l.total);
t("rolou e gravou", [r.ok, linhas("dano")], [true, [r.dano?.total]]);
t("o pedido é o do painel, com o tipo do dano da arma", [r.pedido?.entrada?.valor, typeof r.pedido?.entrada?.tipoDano, r.pedido?.alvo], [r.dano?.total, "string", "lobo"]);
const antes = sorteios;
Loja.atualizar("rui-1", (s) => ({ ...s, notaDeTeste: 1 }));
t("ler e gravar de novo não rola outra vez", [sorteios, linhas("dano")], [antes, [r.dano?.total]]);

t("sem aviso, o pedido não leva a lista", Object.hasOwn(r.pedido.entrada, "avisos"), false);
{
  // Em combate e na vez: a ação sai uma vez, e o mesmo desenho da tela não rola de novo com ela já gasta.
  const { motorAfty } = await import(A + "encontros/motores/afty.js");
  const emLuta = motorAfty.iniciaTurno(motorAfty.iniciaCombate(S.sessaoEmBranco(derivada), derivada), derivada);
  Loja.gravar("rui-1", emLuta);
  const naLuta = { ...retratoCom(emLuta), resumos: { ...resumos, [RUI]: { ...resumos[RUI], na_vez: true } } };
  const eu = Q.criarLeitorDoPersonagem()(naLuta, RUI, { noAparelho: true });
  const rolar = () => Q.rolarAtaqueDoJogador({ retrato: naLuta, meu: eu, uso: Q.armasDoPersonagem(eu)[0].uso, alvoId: "lobo", previa: previaLonge }, rng);
  const primeira = rolar();
  const depois = gravada();
  t("rolou fora de alcance, e o pedido avisa o Mestre", [primeira.ok, primeira.pedido?.entrada.avisos, Object.hasOwn(primeira.pedido?.entrada ?? {}, "esperaMestre")], [true, ["Fora de Alcance"], false]);
  t("a ação saiu", JSON.stringify(depois.uso) !== JSON.stringify(emLuta.uso), true);
  const segunda = rolar();
  t("a segunda com a mesma tela recusa, sem gastar nem rolar", [segunda.ok, typeof segunda.erro, gravada() === depois], [false, "string", true]);
  Loja.gravar("rui-1", emLuta);
  const naLia = Q.rolarAtaqueDoJogador({ retrato: naLuta, meu: eu, uso: Q.armasDoPersonagem(eu)[0].uso, alvoId: LIA, previa: previaLonge }, rng);
  t("o alvo de outra conta não recebe o aviso", [naLia.ok, Object.hasOwn(naLia.pedido?.entrada ?? {}, "avisos")], [true, false]);
  // N3 (autor, 2026-12-22): a marca que não diz o motivo, e o Aceitar Sozinho deixa os dois na fila.
  t("o alvo de outra conta leva só a marca, sem o motivo", [naLia.pedido?.entrada.esperaMestre, /Alcance|Vis|Cobertura/.test(JSON.stringify(naLia.pedido?.entrada))], [true, false]);
  const { pedidosQueEntramSozinhos } = await import(new URL("nuvem/sala-encontro.js", SRC).href);
  const fila = [{ ...primeira.pedido, id: "com-aviso" }, { ...naLia.pedido, id: "com-marca" }, { ...r.pedido, id: "sem-nada" }];
  const ids = new Set(fila.map((p) => p.id));
  t("Aceitar Sozinho aceita só o pedido sem aviso", pedidosQueEntramSozinhos(fila, ids).map((p) => p.id), ["sem-nada"]);
  t("e não repete o que já aceitou", pedidosQueEntramSozinhos(fila, ids, new Set(["sem-nada"])), []);
}
const { AVISOS_DO_PEDIDO } = await import(A + "encontros/operacoes.js");
const { AVISOS_DE_ALCANCE } = await import(A + "encontros/vtt/automacao/alcance.js");
const { AVISOS_DE_COBERTURA } = await import(A + "encontros/vtt/automacao/cobertura.js");
t("os avisos do pedido têm o texto da automação", AVISOS_DO_PEDIDO, [AVISOS_DE_ALCANCE.FORA_DE_ALCANCE, AVISOS_DE_ALCANCE.SEM_LINHA_DE_VISAO, AVISOS_DE_COBERTURA.TOTAL]);

/* ---------- 5 e 6. o passo ---------- */
t("sem o campo, nada muda", [Q.regrasDoPasso(undefined), Q.planejarPassoDoJogador({ regras: null })], [null, null]);
t("valor desconhecido vira o padrão", Q.regrasDoPasso({ diagonal: "x", limitarAoDeslocamento: 3 }), { diagonal: "chebyshev", limitarAoDeslocamento: "nao" });
const passo = (regras, x, y, extra = {}) => Q.planejarPassoDoJogador({ regras: Q.regrasDoPasso(regras), cena, tokens, token: tokens[0], ponto: { x, y }, espaco: { deslocamentoM: { caminhada: 9 } }, faixa: naVez, ...extra });
t("duas diagonais nas três contas", ["chebyshev", "alternada", "euclidiana"].map((diagonal) => Math.round(passo({ diagonal, limitarAoDeslocamento: "nao" }, 288, 288).custoM * 10) / 10), [3, 4.5, 4.2]);
const L = (celulas) => [160, 160 + 64 * celulas]; // para baixo, sem ninguém no caminho: 1,5 m por quadrado, com 9 m de Deslocamento
const AUTO = { limitarAoDeslocamento: "automatico" }, SUG = { limitarAoDeslocamento: "sugerir" };
const FALTA = "Deslocamento Insuficiente";
t("nao deixa passar", passo({ limitarAoDeslocamento: "nao" }, ...L(17), { faixa: { ...naVez, vezId: "lobo" } }).erro ?? null, null);
const sug = passo(SUG, ...L(8));
t("sugerir pergunta a ação que falta", [sug.estado, sug.escolha?.sugeridas], ["escolherAcao", ["bonus"]]);
t("e com ela anda", passo(SUG, ...L(8), { usarAcoes: ["bonus"] }).estado, "mover");
t("sem ação que baste, nenhum dos dois pergunta", [passo(SUG, 160 + 64 * 0, 160 + 64 * 17, { espaco: { deslocamentoM: { caminhada: 6 } } }).erro, passo(AUTO, ...L(17), { espaco: { deslocamentoM: { caminhada: 6 } } }).erro], [FALTA, FALTA]);
t("fora da vez não há orçamento, e o jogador não anda", [SUG, AUTO].map((r2) => passo(r2, ...L(4), { faixa: { ...naVez, vezId: "lobo" } }).erro), [FALTA, FALTA]);
t("sem combate anda", passo(AUTO, ...L(17), { faixa: { ativa: false, rodada: 0, vezId: null } }).erro ?? null, null);
const primeiro = passo(AUTO, ...L(12));
t("automatico gasta as ações que precisa", [primeiro.custoM, primeiro.gasto?.acoes], [18, ["movimento", "bonus"]]);
const gasto = Q.somarGasto(null, naVez, primeiro.gasto);
t("o gasto soma na vez, e a rodada nova começa do zero", [passo(AUTO, ...L(12), { gasto }).erro ?? null, passo(AUTO, ...L(12), { gasto, faixa: { ...naVez, rodada: 3 } }).erro ?? null], [FALTA, null]);
const comTerreno = cenaDaVista(normalizarElementosDaVista({
  regioes: [{ id: "r1", comportamento: "terrenoDificil", forma: { tipo: "poligono", pontos: [[128, 192], [192, 192], [192, 832], [128, 832]] } }],
}));
t("o Terreno Difícil público dobra o custo", [passo({}, ...L(3)).custoM, passo({}, ...L(3), { cena: comTerreno }).custoM], [4.5, 9]);
const { regrasDeMovimentoDaMesa } = await import(new URL("nuvem/sala-projetor.js", SRC).href);
t("a mesa que nunca abriu as Configurações manda o padrão", regrasDeMovimentoDaMesa({}), { diagonal: "chebyshev", limitarAoDeslocamento: "nao" });
t("sem deslocamento conhecido anda", passo(AUTO, ...L(17), { espaco: null }).erro ?? null, null);

if (bad.length) { console.log(bad.join("\n")); console.log(`\n${bad.length} FALHA(S), ${ok} passaram`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

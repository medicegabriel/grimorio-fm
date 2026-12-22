/* T-42, E-16, C-19. Reações pelo mapa: o Ataque de Oportunidade como pedido, nunca como golpe.
   Livro 2.5.2, p.293. Fonte: 1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4, DR-08.

   Este assert prende:
   1. os imports do módulo: só ./registro.js e ./catalogo.js, nenhum U+2014, e o carregador com a linha do item;
   2. o critério de aceite: sair do alcance sem Desengajar gera pedido de reação (planejarMovimento, T-14, até o item);
   3. o pedido nunca ataca (`operacoes` vazias) e cada modo faz o seu: Desligado, Sugerir, Automático e a Pausa;
   4. nada que impeça a oferta passa: Desengajar por flag e pela sessão, aliado, luta parada, plano que não moveu,
      reação já gasta, pedido repetido e entrada malformada;
   5. nulo nunca vira zero: grade sem calibração ou hexagonal cai para Manual com o aviso do campo;
   6. a Exceção por Ação não alcança o item, e o destino do pedido (controlador, senão os Mestres);
   7. os textos de tela: Title Case, sem ponto e vírgula, travessão ou ponto final. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}",
  import.meta.url,
);

await import("../src/systems/afty/afty-derive.js");
const { planejarMovimento } = await import("../src/systems/afty/encontros/vtt/movimento.js");
const { normalizarChaveVtt } = await import("../src/systems/afty/encontros/vtt/contrato-chave.js");
const { normalizarCena } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");
const CAT = await import("../src/systems/afty/encontros/vtt/automacao/catalogo.js");
const REG = await import("../src/systems/afty/encontros/vtt/automacao/registro.js");
const R = await import("../src/systems/afty/encontros/vtt/automacao/reacoes.js");

let ok = 0;
const bad = [];
function t(nome, achou, esperado) {
  if (JSON.stringify(achou) === JSON.stringify(esperado)) ok++;
  else bad.push(nome + ": " + JSON.stringify(achou) + " != " + JSON.stringify(esperado));
}

const PASTA = new URL("../src/systems/afty/encontros/vtt/automacao/", import.meta.url);
const TRAVESSAO = String.fromCharCode(0x2014);
const { MODO } = CAT;

/* ---------------------------------------------------------------- 1. imports */

const fonte = readFileSync(new URL("reacoes.js", PASTA), "utf8");
const importsDe = (texto) => [...texto.matchAll(/^\s*(?:import|export)\s[^;]*?from\s+"([^"]+)"/gms)].map((m) => m[1]);
t("imports: só o registro e o catálogo", importsDe(fonte), ["./registro.js", "./catalogo.js"]);
t("sem travessão no módulo e no assert", [fonte, readFileSync(new URL(import.meta.url), "utf8")].map((s) => s.includes(TRAVESSAO)), [false, false]);
t("o carregador tem a linha do item", /^import "\.\/reacoes\.js";/m.test(readFileSync(new URL("itens.js", PASTA), "utf8")), true);
t("o item do catálogo é o de T-42", [CAT.ITEM_POR_CHAVE.reacoes.tarefa, CAT.ITEM_POR_CHAVE.reacoes.porUso, CAT.ITEM_POR_CHAVE.reacoes.padrao], ["T-42", false, "sugerir"]);
t("o item está registrado", REG.itemRegistrado("reacoes"), true);

/* ---------------------------------------------------------------- 2. o movimento até o pedido */

const autor = { conta: "bia", papel: "jogador", combatente: "p" };
const encontro = {
  id: "encontro", status: "ativo", ativoId: "p",
  combatentes: [
    { id: "p", nome: "Bia", tipo: "personagem", flags: { lado: "jogador" } },
    { id: "c", nome: "Cai", tipo: "criatura", flags: { lado: "inimigo" } },
  ],
};
const cenaDe = (grade = {}) => normalizarCena({
  id: "cena", versao: 1, nome: "Cena", largura: 4000, altura: 4000,
  grade: { tipo: "quadrada", celulaPx: 100, metrosPorCelula: 1.5, ...grade },
  pisos: [{ id: "piso" }],
});
const token = { cenaId: "cena", piso: "piso", x: 50, y: 50, elevacao: 0, versao: 3 };
const monstro = { ...token, x: 150 };
const c08 = () => ({ deslocamentoM: { caminhada: 9, voo: 9, escalada: 6 }, alcanceCorpoM: 1.5 });
const base = {
  chave: normalizarChaveVtt({ versao: 1, encontroId: "encontro", tokens: { p: token, c: monstro } }),
  encontro, cena: cenaDe(), espacos: { p: c08(), c: c08() }, autor, controla: ["p"],
  controladores: { p: ["bia"], c: ["cai"] }, mestres: ["ana", "rui"],
};
const sai = { id: "p", opId: "op1", em: 1000, destino: { x: 350, y: 50 } };
const fica = { id: "p", opId: "op2", em: 1000, destino: { x: 250, y: 50 } };
const plano = (contexto = base, entrada = sai) => planejarMovimento(contexto, entrada);
const GRADE = { celulaPx: 100, tipo: "quadrada" };
const passo = (p, extra = {}, chaveVtt = null) => R.passoDasReacoes({ chaveVtt, plano: p, contexto: { grade: GRADE, mestres: base.mestres, ...extra } });
const pedidoEsperado = (modo, destinatarios = ["cai"]) => ({
  // Sugerir nasce na prévia do Mestre, Automático vai direto ao controlador (autor, 2026-12-21).
  id: "reacao:op1:c", tipo: "ataqueDeOportunidade", rotulo: "Ataque de Oportunidade", estado: modo === "automatico" ? "pendente" : "previa", modo,
  opId: "op1", atacanteId: "c", alvoId: "p", destinatarios, saida: { x: 250, y: 50, elevacao: 0 },
});

const saiu = plano();
t("pré-condição, o movimento do plano oferece uma reação", [saiu.estado, saiu.reacoes.length], ["mover", 1]);
const sugerido = passo(saiu);
t("critério de aceite, sair do alcance sem Desengajar gera pedido de reação a quem controla o inimigo",
  [sugerido.modo, sugerido.acao, sugerido.pedidos], ["sugerir", "previa", [pedidoEsperado("sugerir")]]);
t("o pedido nunca ataca, as operações do passo saem vazias", sugerido.passo.resultado.operacoes, []);
t("o passo sai na forma da C-19, com o movente como alvo", [sugerido.passo.chave, sugerido.passo.entrada.alvos, sugerido.passo.origem], ["reacoes", ["p"], "sugerido"]);
t("o aviso diz que a oferta saiu", sugerido.avisos, ["Ataque de Oportunidade Oferecido"]);
t("permanecer ao alcance não gera pedido", passo(plano(base, fica)).pedidos, []);
t("sem aviso quando ninguém reage", passo(plano(base, fica)).avisos, []);

const desengajou = { ...base, desengajou: true };
t("Desengajar pela flag do contexto não gera pedido", passo(plano(desengajou)).pedidos, []);
const sessaoDesengajada = { uso: { ativos: { a: { origem: "lut_acao_agil", parametros: { comando: "desengajar" } } } } };
t("Desengajar da Ação Ágil na sessão não gera pedido", passo(plano({ ...base, sessaoMovente: sessaoDesengajada })).pedidos, []);
const comAliado = { ...base, encontro: { ...encontro, combatentes: [encontro.combatentes[0], { id: "c", nome: "Cai", flags: { lado: "aliado" } }] } };
t("aliado não faz Ataque de Oportunidade", passo(plano(comAliado)).pedidos, []);
const parada = { ...base, encontro: { ...encontro, status: "planejando" } };
t("fora da luta não gera pedido", passo(plano(parada)).pedidos, []);
t("emLuta falso no contexto também corta", passo(saiu, { emLuta: false }).pedidos, []);

/* ---------------------------------------------------------------- 3. os modos */

const mesa = (modo, extra = {}) => ({ versao: 1, encontroId: "encontro", tokens: {}, automacao: { pausada: false, itens: { reacoes: modo }, excecoes: {}, ...extra } });
const desligado = passo(saiu, {}, mesa("desligado"));
t("Desligado: nenhum pedido e nada acontece sozinho", [desligado.modo, desligado.acao, desligado.pedidos, desligado.passo.origem], ["desligado", "nada", [], "manual"]);
t("Desligado também não chama o item, sem aviso", desligado.avisos, []);
const automatico = passo(saiu, {}, mesa("automatico"));
t("Automático: o pedido sai direto, sem prévia, e continua sem atacar",
  [automatico.modo, automatico.acao, automatico.pedidos, automatico.passo.origem, automatico.passo.resultado.operacoes],
  ["automatico", "aplicar", [pedidoEsperado("automatico")], "automatico", []]);
const pausado = passo(saiu, {}, mesa("automatico", { pausada: true }));
t("Pausa leva Automático a Sugerir e o pedido continua", [pausado.modo, pausado.camada, pausado.acao, pausado.pedidos], ["sugerir", "pausa", "previa", [pedidoEsperado("sugerir")]]);
t("Pausa deixa Desligado como está", passo(saiu, {}, mesa("desligado", { pausada: true })).modo, "desligado");
t("sem a mesa, vale o padrão do item, Sugerir", passo(saiu, {}, { versao: 1, encontroId: "encontro", tokens: {} }).modo, "sugerir");
const excecao = passo(saiu, {}, mesa("sugerir", { excecoes: { c: { op1: "desligado" }, p: { op1: "desligado" } } }));
t("a Exceção por Ação não alcança Reações", [excecao.modo, excecao.camada, excecao.pedidos.length], ["sugerir", "mesa", 1]);
t("o passo de cada modo é um passo da C-19 normalizado", [automatico.passo.modoEfetivo, sugerido.passo.modoEfetivo, desligado.passo.modoEfetivo], ["automatico", "sugerir", "desligado"]);

/* ---------------------------------------------------------------- 4. o que não passa */

const comEstado = (estado) => ({ ...saiu, estado });
t("pedido de mover do jogador ainda sem aprovação não gera reação", passo({ ...saiu, estado: "pedido" }).pedidos, []);
t("recusa do plano não gera reação", passo({ ...saiu, estado: "recusado" }).pedidos, []);
t("escolha de ação do plano não gera reação", passo(comEstado("escolherAcao")).pedidos, []);
t("plano ausente não gera reação nem estoura", passo(null).pedidos, []);
const gasta = passo(saiu, { semReacao: { c: true } });
t("quem já gastou a reação não recebe pedido, e o aviso diz isso", [gasta.pedidos, gasta.descartados, gasta.avisos], [[], [{ atacanteId: "c", motivo: "Sem Reação Disponível" }], ["Sem Reação Disponível"]]);
t("semReacao ausente não é sem reação", passo(saiu, { semReacao: null }).pedidos.length, 1);
t("semReacao com a chave de outro inimigo deixa o pedido", passo(saiu, { semReacao: { outro: true } }).pedidos.length, 1);
t("semReacao não herda do protótipo", passo(saiu, { semReacao: JSON.parse('{"__proto__":{"c":true}}') }).pedidos.length, 1);

const dois = { ...saiu, reacoes: [...saiu.reacoes, { ...saiu.reacoes[0] }, { ...saiu.reacoes[0], atacanteId: "d", destinatarios: ["rui"] }] };
t("o mesmo inimigo não gera dois pedidos", passo(dois).pedidos.map((p) => p.atacanteId), ["c", "d"]);
t("o id do pedido é estável pelo movimento e pelo inimigo, para não duplicar", passo(dois).pedidos.map((p) => p.id), ["reacao:op1:c", "reacao:op1:d"]);
const suja = { ...saiu, reacoes: [null, 3, { tipo: "ataqueDeOportunidade" }, { ...saiu.reacoes[0], tipo: "outra" }, { ...saiu.reacoes[0], atacanteId: "__proto__" }, { ...saiu.reacoes[0], opId: "" }] };
t("entrada malformada é descartada sem estourar", passo(suja).pedidos, []);
t("destinatário inválido sai da lista", passo({ ...saiu, reacoes: [{ ...saiu.reacoes[0], destinatarios: ["cai", "", 7, "__proto__", "cai"] }] }).pedidos[0].destinatarios, ["cai"]);

/* ---------------------------------------------------------------- 5. nulo nunca vira zero */

for (const [nome, grade, aviso] of [
  ["sem calibração", { tipo: "quadrada", celulaPx: 0 }, "Grade Sem Calibração"],
  ["sem grade", null, "Grade Sem Calibração"],
  ["hexagonal", { tipo: "hexagonal", celulaPx: 100 }, "Grade Não Quadrada"],
]) {
  const r = R.passoDasReacoes({ plano: saiu, contexto: { grade, mestres: [] } });
  t(`grade ${nome}: Manual com o aviso do campo`, [r.modo, r.manualPorque, r.aviso, r.pedidos], ["desligado", "semDado", aviso, []]);
}
t("grade sem calibração no plano real: o movimento não mede e o item avisa em vez de calar",
  passo(plano({ ...base, cena: cenaDe({ celulaPx: 0 }) }), { grade: { tipo: "quadrada", celulaPx: 0 } }).aviso, "Grade Sem Calibração");

/* ---------------------------------------------------------------- 6. destino do pedido */

const semDono = { ...saiu, reacoes: [{ ...saiu.reacoes[0], destinatarios: [] }] };
t("inimigo sem controlador na Sala vai para os Mestres", passo(semDono).pedidos[0].destinatarios, ["ana", "rui"]);
t("fora da Sala, sem contas, a lista fica vazia", R.passoDasReacoes({ plano: semDono, contexto: { grade: GRADE } }).pedidos[0].destinatarios, []);
t("o controlador do inimigo vence os Mestres", passo(saiu).pedidos[0].destinatarios, ["cai"]);
t("dois controladores recebem o mesmo pedido", passo({ ...saiu, reacoes: [{ ...saiu.reacoes[0], destinatarios: ["cai", "lia"] }] }).pedidos[0].destinatarios, ["cai", "lia"]);

/* ---------------------------------------------------------------- 7. calcular direto, o contrato do registro */

const direto = (contexto, modo = MODO.SUGERIR) => REG.prepararPasso({ chave: "reacoes", contexto, entrada: { usoId: null, alvos: ["p"], rolagem: null } });
t("o registro chama o item e devolve o aviso", direto({ grade: GRADE, reacoes: saiu.reacoes, estado: "mover" }).avisos, ["Ataque de Oportunidade Oferecido"]);
t("motor desconhecido não importa, o item não consulta motor", [direto({ grade: GRADE, reacoes: saiu.reacoes }).modo, REG.prepararPasso({ chave: "reacoes", motorDoAtacante: "xyz", contexto: { grade: GRADE, reacoes: [] } }).modo], ["sugerir", "sugerir"]);
t("contexto ausente cai para Manual, sem erro", [direto(null).modo, direto(null).manualPorque], ["desligado", "semDado"]);

/* ---------------------------------------------------------------- 7b. prévia, envio, aceite e dispensa (decisão 3 do autor) */

const MESTRE = { papel: "mestre", conta: "ana" };
const CAI = { papel: "jogador", conta: "cai" };
const BIA = { papel: "jogador", conta: "bia" };
const [previa] = sugerido.pedidos;
t("Sugerir: o controlador não responde à prévia", R.responderPedidoDeReacao(previa, { aceitar: true, autor: CAI }), { ok: false, erro: "Sem Permissão para Responder" });
t("Sugerir: o Mestre não aceita antes de enviar", R.responderPedidoDeReacao(previa, { aceitar: true, autor: MESTRE }).erro, "Pedido Ainda na Prévia");
t("Sugerir: o Mestre dispensa na prévia, sem gastar a reação", [R.responderPedidoDeReacao(previa, { aceitar: false, autor: MESTRE }).pedido.estado, R.responderPedidoDeReacao(previa, { aceitar: false, autor: MESTRE }).consumir], ["dispensado", false]);
t("só o Mestre envia", R.enviarPedidoDeReacao(previa, CAI).erro, "Sem Permissão para Responder");
const enviado = R.enviarPedidoDeReacao(previa, MESTRE).pedido;
t("o envio leva o pedido ao controlador", enviado.estado, "pendente");
t("enviar duas vezes recusa", R.enviarPedidoDeReacao(enviado, MESTRE).erro, "Pedido Já Respondido");
const aceito = R.responderPedidoDeReacao(enviado, { aceitar: true, autor: CAI });
t("o controlador aceita e só o aceite consome a reação", [aceito.ok, aceito.pedido.estado, aceito.consumir], [true, "aceito", true]);
t("outra conta não responde", R.responderPedidoDeReacao(enviado, { aceitar: true, autor: BIA }).erro, "Sem Permissão para Responder");
t("dispensar não consome", [R.responderPedidoDeReacao(enviado, { aceitar: false, autor: CAI }).pedido.estado, R.responderPedidoDeReacao(enviado, { aceitar: false, autor: CAI }).consumir], ["dispensado", false]);
t("responder de novo recusa", R.responderPedidoDeReacao(aceito.pedido, { aceitar: false, autor: CAI }).erro, "Pedido Já Respondido");
const [direto2] = automatico.pedidos;
t("Automático: o controlador aceita direto", R.responderPedidoDeReacao(direto2, { aceitar: true, autor: CAI }).consumir, true);
t("o Mestre também responde ao pendente", R.responderPedidoDeReacao(direto2, { aceitar: false, autor: MESTRE }).ok, true);
t("lista vazia de destinatários é só do Mestre", [R.podeResponderReacao({ ...direto2, destinatarios: [] }, CAI), R.podeResponderReacao({ ...direto2, destinatarios: [] }, MESTRE)], [false, true]);

const fila = R.filaComPedidos([], sugerido.pedidos);
t("a fila não duplica o mesmo pedido", R.filaComPedidos(fila, sugerido.pedidos).length, 1);
t("a troca por id muda só aquele pedido", R.filaComPedidoTrocado(fila, enviado)[0].estado, "pendente");
const muitos = Array.from({ length: R.FILA_MAX + 5 }, (_, i) => ({ id: "r" + i, estado: i < 10 ? "aceito" : "pendente" }));
t("a fila tem teto e tira primeiro os já respondidos", [R.filaComPedidos([], muitos).length, R.filaComPedidos([], muitos).some((p) => p.id === "r0"), R.filaComPedidos([], muitos).some((p) => p.id === "r10")], [R.FILA_MAX, false, true]);

// A forma que viaja pela Sala (T-32): fechada, com ida e volta.
const naSala = R.pedidoParaSala({ ...enviado, extra: "sai", destinatarios: ["cai", "", "__proto__"] });
t("pela Sala: forma fechada com versão", naSala, { v: 1, ...enviado, destinatarios: ["cai"] });
t("ida e volta mantém o pedido", R.pedidoDaSala(naSala), { ...enviado, destinatarios: ["cai"] });
t("id que não bate com o movimento e o inimigo é descartado", R.pedidoDaSala({ ...naSala, id: "reacao:op1:x" }), null);
t("estado desconhecido ou versão errada são descartados", [R.pedidoDaSala({ ...naSala, estado: "x" }), R.pedidoDaSala({ ...naSala, v: 2 })], [null, null]);
t("saída malformada sai do pedido", "saida" in R.pedidoDaSala({ ...naSala, saida: { x: "a", y: 1 } }), false);
t("resposta pela Sala", [R.respostaParaSala({ id: enviado.id, aceitar: true, conta: "cai" }), R.respostaDaSala({ v: 1, id: enviado.id, aceitar: "sim" })],
  [{ v: 1, id: enviado.id, aceitar: true, conta: "cai" }, { v: 1, id: enviado.id, aceitar: false, conta: null }]);
t("resposta sem id é nula", R.respostaParaSala({ aceitar: true }), null);

/* ---------------------------------------------------------------- 8. textos de tela */

const textos = [...Object.values(R.AVISOS_DE_REACAO), ...Object.values(R.RECUSAS_DE_REACAO), R.ROTULO_ATAQUE_DE_OPORTUNIDADE];
const titleCase = (s) => s.split(" ").every((p) => ["de", "do", "da", "dos", "das", "e", "em", "a", "o", "na", "no", "para", "com"].includes(p) || /^[A-ZÀ-Ý]/.test(p));
t("textos de tela em Title Case, sem ponto e vírgula, travessão ou ponto final", textos.filter((s) => !titleCase(s) || /[;.]/.test(s) || s.includes(TRAVESSAO)), []);

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`\n${bad.length} FALHA(S), ${ok} ok`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

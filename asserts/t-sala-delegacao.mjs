/* A DELEGAÇÃO NA SALA (VTT, T-34, E-26, 2026-12-21, contratos C-11 e C-15, plano v1.2 seções 2.4, 2.7 e 4.5).

   `src/nuvem/sala-delegacao.js` e os itens do menu do token (`encontros/vtt/menu/item-delegacao.js`), sem banco:
     1. as peças puras: a linha do banco em C-11, quem encerra com que motivo, os candidatos, a marca e o Registro;
     2. a loja: quando relê, a leitura atrasada descartada, a releitura que insiste sem rede, e a tela limpa ao sair da Sala;
     3. os comandos: os argumentos de cada RPC (contra a assinatura do salas.sql), o MESMO opId no reenvio, um por combatente, o aviso;
     4. a fila do ex-delegado: Sem Permissão e Combatente Ausente viram Controle Retomado só quando a delegação acabou;
     5. o menu: o que cada papel vê, as escolhas com os padrões de D-18 e os itens do dono liberados pela permissão;
     6. as fontes e os textos.
   O banco de verdade (a mesma transação, os pedidos, a vista e a ficha do ex-delegado, a recarga) está em
   `supabase/prova-delegacao-pglite.mjs`, que traz também o roteiro com três contas. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const D = await import("../src/nuvem/sala-delegacao.js");
const { ErroDaSala } = await import("../src/nuvem/sala-rede.js");
const MENU = await import("../src/systems/afty/encontros/vtt/menu/itens.js");
const { montarMenu, camposDoItem, valoresDosCampos } = await import("../src/systems/afty/encontros/vtt/menu/menu-do-token.js");
const { MOTIVOS_DA_DELEGACAO } = await import("../src/systems/afty/encontros/vtt/menu/item-delegacao.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)}\n    esperado: ${JSON.stringify(esperado)}`);
};
console.warn = () => {}; // as falhas daqui são de propósito
const volta = () => new Promise((r) => { setTimeout(r, 0); });
const assentar = async () => { for (let i = 0; i < 5; i++) await volta(); };

const MESTRA = "a1"; const LIA = "b1"; const RUI = "b2"; const ANA = "b3"; const ESP = "e1";
const membro = (conta, papel, nome, extra = {}) => ({ conta, papel, nome, removido_em: null, ...extra });
const MEMBROS = {
  [MESTRA]: membro(MESTRA, "mestre", "Mestra"), [LIA]: membro(LIA, "jogador", "Lia"), [RUI]: membro(RUI, "jogador", "Rui"),
  [ANA]: membro(ANA, "jogador", "Ana", { removido_em: "2026-12-01T00:00:00Z" }), [ESP]: membro(ESP, "espectador", "Eva"),
};
const RESUMOS = {
  kaio: { combatente: "kaio", tipo: "personagem", nome: "Kaio", dono: LIA },
  orc: { combatente: "orc", tipo: "criatura", nome: "Orc", dono: null },
  duo: { combatente: "duo", tipo: "personagem", nome: "Duo", dono: MESTRA },
};
let nLinha = 0;
const linha = (extra = {}) => ({
  id: `d${++nLinha}`, combatente: "kaio", de: LIA, para: RUI, escopo: "moverEAgir", ate: "fimDoEncontro", desde_rodada: 2, desde_vez: "orc",
  intervencao: false, criada_em: `2026-12-21T10:00:0${nLinha % 10}.000Z`, encerrada_em: null, motivo: null, ...extra,
});

/* ================================================================ 1. as peças puras */
{
  const l = linha({ id: "d", criada_em: "2026-12-21T10:00:00.000Z", segredo: "x" });
  t("a linha vira C-11 com a hora da concessão, sem campo a mais", D.delegacaoDaLinha(l), {
    id: "d", combatente: "kaio", de: LIA, para: RUI, escopo: "moverEAgir", ate: "fimDoEncontro", desde: { rodada: 2, vez: "orc" },
    encerradaEm: null, motivo: null, intervencao: false, criadaEm: Date.parse("2026-12-21T10:00:00.000Z"),
  });
  t("linha quebrada sai", [D.delegacaoDaLinha(null), D.delegacaoDaLinha({ ...l, para: null })], [null, null]);
  const ativa = D.delegacaoDaLinha(l);
  const motivo = (conta, papel, dono = LIA) => D.motivoDeEncerrar(ativa, { conta, papel, dono });
  t("quem encerra com que motivo", [motivo(LIA, "jogador"), motivo(RUI, "jogador"), motivo(MESTRA, "mestre"), motivo(MESTRA, "mestre", MESTRA)],
    ["retomada", "devolvida", "revogada", "revogada"]);
  t("os outros não encerram", [motivo(ANA, "jogador"), motivo(RUI, "espectador"), motivo(null, "mestre"), D.motivoDeEncerrar(null, { conta: LIA, papel: "jogador", dono: LIA })],
    [null, null, null, null]);
  const retrato = { membros: MEMBROS, resumos: RESUMOS };
  const nomes = (id) => D.candidatosDaDelegacao(retrato, id).map((c) => c.nome);
  t("recebe só jogador ativo que não é o dono", [nomes("kaio"), nomes("orc")], [["Rui"], ["Lia", "Rui"]]);
  t("a marca leva o nome de quem controla, só na ativa", D.marcasDaDelegacao([ativa, D.delegacaoDaLinha(linha({ combatente: "orc", encerrada_em: "2026-12-21T11:00:00Z", motivo: "revogada" }))], { [RUI]: "Rui" }),
    { kaio: { rotulo: "Delegado", nome: "Rui", intervencao: false } });
  const fim = (motivoDoFim) => D.registroDaDelegacao([D.delegacaoDaLinha({ ...l, encerrada_em: "2026-12-21T10:00:00.000Z", motivo: motivoDoFim })],
    { membros: { [LIA]: "Lia", [RUI]: "Rui" }, combatentes: { kaio: "Kaio" } });
  t("o Registro conta a concessão e a retomada, nessa ordem mesmo na mesma hora", fim("retomada").map((x) => [x.tipo, x.texto]), [
    ["concedida", "Lia delegou Kaio a Rui: Mover e Agir, Fim do Encontro."], ["retomada", "Controle de Kaio retomado de Rui."],
  ]);
  t("e os outros fins", ["revogada", "devolvida", "expirada"].map((m) => fim(m)[1].texto),
    ["Delegação de Kaio a Rui revogada.", "Rui devolveu o controle de Kaio.", "Delegação de Kaio a Rui expirou."]);
  t("nome que sumiu não quebra a frase", D.registroDaDelegacao([ativa])[0].texto, "Participante delegou Combatente a Participante: Mover e Agir, Fim do Encontro.");
}

/* ================================================================ o cliente e o banco de mentira */

function mesa(conta, { linhas = [], papel = MEMBROS[conta].papel } = {}) {
  let r = { eu: { conta, papel }, fase: "pronta", estado: { versao: 1 }, membros: MEMBROS, resumos: RESUMOS };
  const ouvintes = new Set();
  const m = {
    banco: linhas, leituras: 0, chamadas: [], esperas: [], escritas: [], falharLeitura: null, responder: async () => ({}), escrever: async () => ({ mudou: true }), segurar: null,
    por(mudanca) { r = { ...r, ...mudanca }; for (const f of [...ouvintes]) f(); },
    subir() { m.por({ estado: { versao: r.estado.versao + 1 } }); },
    ouvintes,
  };
  m.cliente = {
    salaId: "S", ler: () => r, ouvir: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    gravarParte: (...a) => { m.escritas.push(["gravarParte", ...a.slice(0, 2)]); return m.escrever(); },
    registrar: (...a) => { m.escritas.push(["registrar", a[0], a[1].id]); return m.escrever(); },
    publicarResumo: (...a) => { m.escritas.push(["publicarResumo", a[0]]); return m.escrever(); },
    responderPedido: (...a) => { m.escritas.push(["responderPedido", ...a]); return m.escrever(); },
  };
  let nOp = 0;
  m.loja = D.criarLojaDaDelegacao({
    cliente: m.cliente, novoOp: (p) => `${p}:${++nOp}`, esperar: async (ms) => { m.esperas.push(ms); await volta(); },
    transporte: {
      async ler() {
        m.leituras += 1;
        if (m.falharLeitura) throw m.falharLeitura;
        const agora = structuredClone(m.banco);
        if (m.segurar) await m.segurar;
        return agora;
      },
      rpc: (nome, args) => { m.chamadas.push([nome, args]); return m.responder(nome, args); },
    },
  });
  return m;
}
const REDE = () => new ErroDaSala("Sem Conexão", { rede: true });
const nega = (codigo) => async () => { throw new ErroDaSala(codigo); };

/* ================================================================ 2. a loja */
{
  const m = mesa(LIA);
  t("antes da leitura o menu não tem o que mostrar", [m.loja.ler().carregado, m.loja.ler().menu.carregado], [false, false]);
  await assentar();
  t("a primeira leitura chega", [m.leituras, m.loja.ler().carregado, m.loja.ler().delegacoes], [1, true, []]);
  const antes = m.loja.ler();
  m.por({ online: ["x"] });
  await assentar();
  t("o que não é da delegação não relê nem muda a tela", [m.leituras, m.loja.ler() === antes], [1, true]);
  m.banco = [linha({ id: "n1" })];
  m.subir();
  await assentar();
  t("a versão da Sala subiu: relê", [m.leituras, m.loja.ler().menu.ativa("kaio")?.id, Object.keys(m.loja.ler().marcas)], [2, "n1", ["kaio"]]);
  m.por({ fase: "semConexao" });
  m.por({ fase: "pronta" });
  await assentar();
  t("a conexão voltou: relê", m.leituras, 3);
  m.por({ eu: { conta: LIA, papel: "mestre" } });
  await assentar();
  t("o papel mudou: relê, e o menu já é o do papel novo", [m.leituras, m.loja.ler().menu.motivoDeEncerrar("kaio")], [4, "revogada"]);

  // A resposta atrasada.
  const g = mesa(LIA);
  await assentar();
  let soltar;
  g.banco = [linha({ id: "velha" })];
  g.segurar = new Promise((r) => { soltar = r; });
  const lenta = g.loja.reler();
  await volta();
  g.segurar = null;
  g.banco = [];
  await g.loja.reler();
  soltar();
  await lenta;
  t("a leitura atrasada não volta por cima da nova", g.loja.ler().delegacoes, []);

  // Sem rede.
  const s = mesa(LIA);
  await assentar();
  s.falharLeitura = REDE();
  s.banco = [linha({ id: "n2" })];
  s.subir();
  await volta(); await volta();
  s.falharLeitura = null;
  await assentar();
  t("a releitura insiste sem rede", [s.esperas.length > 0, s.loja.ler().delegacoes.map((d) => d.id)], [true, ["n2"]]);
  s.por({ fase: "removido" });
  t("removido da Sala: a tela não guarda quem controla o quê", [s.loja.ler().delegacoes, s.loja.ler().marcas, s.loja.ler().registro], [[], {}, []]);

  // A recarga: uma loja nova lê o banco, nada vem do aparelho.
  const r1 = mesa(RUI, { linhas: [linha({ id: "n3" })] });
  await assentar();
  r1.loja.desligar();
  const r2 = mesa(RUI, { linhas: r1.banco });
  await assentar();
  t("a delegação sobrevive à recarga", [r2.loja.ler().menu.escopoMeu("kaio"), r1.ouvintes.size], ["moverEAgir", 0]);
}

/* ================================================================ 3. os comandos */
{
  const sql = readFileSync(new URL("../supabase/salas.sql", import.meta.url), "utf8");
  const assinatura = (nome) => sql.match(new RegExp(`function public\\.${nome}\\(([^)]*)\\)`))[1].split(",").map((a) => a.trim().split(/\s+/)[0]);
  const m = mesa(LIA);
  await assentar();
  m.responder = async () => { m.banco = [linha({ id: "c1" })]; return { delegacao: "c1" }; };
  const r = await m.loja.ler().menu.delegar("kaio", { para: RUI });
  t("delegar com os padrões de D-18", m.chamadas[0], ["delegar", { p_sala: "S", p_op: "delegar:1", p_combatente: "kaio", p_para: RUI, p_escopo: "moverEAgir", p_ate: "fimDoEncontro" }]);
  t("e a tela já mostra o que o banco gravou", [r.ok, m.loja.ler().menu.ativa("kaio")?.id, m.loja.ler().aviso], [true, "c1", null]);
  m.responder = async () => { m.banco = [linha({ id: "c1", encerrada_em: "2026-12-21T12:00:00Z", motivo: "retomada" })]; return { encerrada: true }; };
  await m.loja.ler().menu.encerrar("kaio");
  t("o dono retoma", [m.chamadas[1], m.loja.ler().menu.ativa("kaio")], [["encerrar_delegacao", { p_sala: "S", p_op: "encerrar_delegacao:2", p_combatente: "kaio", p_motivo: "retomada" }], null]);

  const me = mesa(MESTRA, { linhas: [linha()] });
  await assentar();
  await me.loja.intervir("kaio", true);
  await me.loja.intervir("kaio", false);
  await me.loja.encerrar("kaio");
  t("o Mestre intervém, encerra a Intervenção e revoga", me.chamadas.map(([n, a]) => [n, a.p_ligado ?? a.p_motivo]), [["intervir", true], ["intervir", false], ["encerrar_delegacao", "revogada"]]);
  for (const [nome, corpo] of [...m.chamadas, ...me.chamadas]) {
    t(`os argumentos de ${nome} são os do salas.sql`, Object.keys(corpo), assinatura(nome));
  }
  const ru = mesa(RUI, { linhas: [linha()] });
  await assentar();
  await ru.loja.encerrar("kaio");
  t("o delegado devolve", ru.chamadas[0][1].p_motivo, "devolvida");
  t("quem não pode nem chama o banco", [await ru.loja.encerrar("orc"), ru.chamadas.length], [{ ok: false, erro: "Sem Permissão" }, 1]);

  // O mesmo opId.
  const q = mesa(LIA);
  await assentar();
  let falhas = 2;
  q.responder = async () => { if (falhas-- > 0) throw REDE(); return { delegacao: "x", repetido: true }; };
  t("sem rede, o comando vai de novo com o MESMO opId", [(await q.loja.delegar("kaio", { para: RUI })).ok, q.chamadas.map(([, a]) => a.p_op)], [true, ["delegar:1", "delegar:1", "delegar:1"]]);
  q.responder = async () => { throw REDE(); };
  t("e depois das esperas vira aviso", [await q.loja.delegar("kaio", { para: RUI }), q.loja.ler().aviso, q.loja.ler().menu.ocupado("kaio")],
    [{ ok: false, erro: "Sem Conexão com a Sala" }, "Sem Conexão com a Sala", false]);
  q.loja.limparAviso();
  t("o aviso some", q.loja.ler().aviso, null);

  // Um por combatente, e a recusa relê.
  const u = mesa(LIA);
  await assentar();
  let soltar;
  u.responder = () => new Promise((_, falha) => { soltar = () => falha(new ErroDaSala("Já Delegado")); });
  const primeiro = u.loja.delegar("kaio", { para: RUI });
  t("ocupado enquanto vai, e o segundo toque não manda outro", [u.loja.ler().menu.ocupado("kaio"), (await u.loja.delegar("kaio", { para: RUI })).erro, u.chamadas.length], [true, "Pedido em Andamento", 1]);
  u.banco = [linha({ id: "deOutro" })];
  soltar();
  t("a recusa vira aviso, e a tela mostra a delegação que já existia", [(await primeiro).erro, u.loja.ler().aviso, u.loja.ler().menu.ativa("kaio")?.id], ["Já Delegado", "Já Delegado", "deOutro"]);
}

/* ================================================================ 4. a fila do ex-delegado */
{
  const erroDe = (p) => p.then(() => null, (e) => [e.codigo, !!e.rede]);
  const encerrada = (motivo = "retomada") => [linha({ id: "f1", encerrada_em: "2026-12-21T12:00:00Z", motivo })];
  const nova = async (extra = {}) => { const m = mesa(RUI, { linhas: [linha({ id: "f1", ...extra })] }); await assentar(); return m; };

  for (const [nome, chamar] of [
    ["a sessão", (l) => l.escritas.gravarParte("kaio", "sessao", (s) => s)],
    ["a operação", (l) => l.escritas.registrar("operacao", { id: "o1", alvo: "kaio" })],
    ["o pedido em nome dele", (l) => l.escritas.registrar("pedido", { id: "q1", alvo: "orc", autor: { combatente: "kaio" } })],
    ["o pedido com o delegado só como aplicador", (l) => l.escritas.registrar("pedido", { id: "q2", alvo: "orc", entrada: { aplicadorId: "kaio" } })],
    ["a rolagem", (l) => l.escritas.registrar("rolagem", { id: "r1", combatente: "kaio" })],
    ["o resumo", (l) => l.escritas.publicarResumo("kaio", {})],
    ["o movimento", (l) => l.comControle("kaio", nega("Sem Permissão"))],
  ]) {
    const m = await nova();
    m.escrever = async () => { m.banco = encerrada(); throw new ErroDaSala("Sem Permissão"); };
    if (nome === "o movimento") m.banco = encerrada();
    t(`${nome} que estava na fila recebe Controle Retomado, sem voltar para ela`, await erroDe(chamar(m.loja)), ["Controle Retomado", false]);
  }
  let m = await nova({ combatente: "orc" });
  m.banco = [linha({ id: "f1", combatente: "orc", encerrada_em: "2026-12-21T12:00:00Z", motivo: "revogada" })];
  t("a criatura Oculta que sumiu também", await erroDe(m.loja.comControle("orc", nega("Combatente Ausente"))), ["Controle Retomado", false]);
  m = await nova();
  m.banco = [linha({ id: "f1", intervencao: true })];
  t("em Intervenção também", await erroDe(m.loja.comControle("kaio", nega("Sem Permissão"))), ["Controle Retomado", false]);
  // Responder o pedido feito ao combatente delegado: o banco diz Pedido Ausente a quem já não o controla.
  const pedidos = { operacoes: { 7: { seq: 7, especie: "pedido", operacao_id: "p7", dados: { alvo: "kaio" } }, 8: { seq: 8, especie: "pedido", operacao_id: "p8", dados: { alvo: "rex" } } } };
  for (const [nome, chamar] of [["aceitar", (l) => l.escritas.responderPedido("p7", true, { id: "p7", alvo: "kaio" })], ["recusar", (l) => l.escritas.responderPedido("p7", false)]]) {
    m = await nova();
    m.por(pedidos);
    m.escrever = async () => { m.banco = encerrada(); throw new ErroDaSala("Pedido Ausente"); };
    t(`${nome} o pedido feito ao delegado também`, await erroDe(chamar(m.loja)), ["Controle Retomado", false]);
  }
  t("responder passa ao cliente os mesmos argumentos", m.escritas, [["responderPedido", "p7", false, null]]);
  t("o pedido de outro combatente segue Pedido Ausente", await erroDe(m.loja.escritas.responderPedido("p8", false)), ["Pedido Ausente", false]);
  m = await nova();
  m.por(pedidos);
  t("com a delegação de pé, segue Pedido Ausente", await erroDe(m.loja.comControle("kaio", nega("Pedido Ausente"))), ["Pedido Ausente", false]);
  m = await nova({ escopo: "mover" });
  t("permissão que não cobre continua Sem Permissão", await erroDe(m.loja.comControle("kaio", nega("Sem Permissão"))), ["Sem Permissão", false]);
  m.banco = encerrada();
  t("outra recusa passa como veio", await erroDe(m.loja.comControle("kaio", nega("Fora da Vez"))), ["Fora da Vez", false]);
  t("a falha de rede também, e a fila de quem chama decide", await erroDe(m.loja.comControle("kaio", async () => { throw REDE(); })), ["Sem Conexão", true]);
  await assentar();
  t("quem nunca recebeu não ganha Controle Retomado", await erroDe(m.loja.comControle("orc", nega("Sem Permissão"))), ["Sem Permissão", false]);
  m = await nova();
  m.escrever = async () => { m.banco = encerrada(); return { ok: true, mudou: false }; };
  t("a edição sobre a ficha que sumiu não cai calada", await erroDe(m.loja.escritas.gravarParte("kaio", "sessao", () => null)), ["Controle Retomado", false]);
  m = await nova();
  t("sem mudança, com a delegação de pé, segue", await m.loja.comControle("kaio", async () => ({ mudou: false })), { mudou: false });
  m = await nova();
  m.falharLeitura = REDE();
  t("sem conseguir reler, o erro do banco fica", await erroDe(m.loja.comControle("kaio", nega("Sem Permissão"))), ["Sem Permissão", false]);
  // Antes da primeira leitura.
  const cedo = mesa(RUI, { linhas: encerrada() });
  t("a escrita feita antes da primeira leitura usa a última delegação da conta", await erroDe(cedo.loja.comControle("kaio", nega("Sem Permissão"))), ["Controle Retomado", false]);
  // Encerrada e concedida de novo enquanto a escrita esperava: quem vale é a que sustentava.
  m = await nova();
  m.banco = [...encerrada(), linha({ id: "f2", escopo: "mover" })];
  t("a escrita feita na delegação velha cai mesmo com uma nova", await erroDe(m.loja.comControle("kaio", nega("Sem Permissão"))), ["Controle Retomado", false]);
}

/* ================================================================ 5. o menu */
{
  const token = { escondido: false };
  const ligados = { aoAbrirFicha: true, aoMarcarAlvo: true, aoAbrirAcoes: true, aoDanoECura: true, aoCondicoes: true };
  const ctxDe = (m, id, papel, ehDono = false) => ({ id, papel, ehDono, combatente: { tipo: "personagem" }, token, ligados, contexto: { delegacao: m.loja.ler().menu } });
  const daqui = (ctx) => montarMenu(ctx).filter((i) => i.doEncaixe && i.id !== "atacar").map((i) => (i.motivo ? [i.rotulo, i.motivo] : i.rotulo));
  const abrir = async (conta, linhas = []) => { const m = mesa(conta, { linhas }); await assentar(); return m; };

  t("sem a Sala, nada aparece", ["mestre", "jogador", "espectador"].flatMap((papel) => daqui({ id: "kaio", papel, ehDono: true, combatente: {}, token, contexto: {} })), []);
  const atacar = (tipo) => montarMenu({ id: "x", papel: "mestre", combatente: { tipo }, token, contexto: { aoAtacar() {} } }).some((i) => i.id === "atacar");
  t("Atacar aparece na criatura e nunca no marcador", [atacar("criatura"), atacar("marcador")], [true, false]);
  const livre = { lia: await abrir(LIA), rui: await abrir(RUI), mestra: await abrir(MESTRA) };
  t("livre: o dono delega o dele, o colega nada, o Mestre delega qualquer um",
    [daqui(ctxDe(livre.lia, "kaio", "jogador", true)), daqui(ctxDe(livre.lia, "orc", "jogador")), daqui(ctxDe(livre.rui, "kaio", "jogador")), daqui(ctxDe(livre.mestra, "orc", "mestre"))],
    [["Delegar Meu Personagem"], [], [], ["Delegar"]]);
  const com = { lia: await abrir(LIA, [linha()]), rui: await abrir(RUI, [linha()]), mestra: await abrir(MESTRA, [linha()]) };
  t("delegado: o dono retoma, o delegado devolve, o Mestre intervém ou revoga",
    [daqui(ctxDe(com.lia, "kaio", "jogador", true)), daqui(ctxDe(com.rui, "kaio", "jogador")), daqui(ctxDe(com.mestra, "kaio", "mestre"))],
    [["Retomar Controle"], ["Devolver Controle"], ["Intervir", "Revogar Delegação"]]);
  const parado = await abrir(MESTRA, [linha({ intervencao: true })]);
  t("em Intervenção, o Mestre a encerra", daqui(ctxDe(parado, "kaio", "mestre")), ["Encerrar Intervenção", "Revogar Delegação"]);

  // As escolhas.
  const ctx = ctxDe(livre.mestra, "orc", "mestre");
  const item = montarMenu(ctx).find((i) => i.id === "delegar");
  const campos = camposDoItem(item.doEncaixe, ctx);
  t("Delegar abre as escolhas", [item.submenu, campos.map((c) => [c.rotulo, c.opcoes.map((o) => o.rotulo)])], [true, [
    ["Jogador", ["Lia", "Rui"]], ["Permissão", ["Mover e Agir", "Mover"]], ["Duração", ["Fim do Turno", "Fim da Rodada", "Fim do Encontro", "Até Revogar"]],
  ]]);
  t("com os padrões de D-18 e o jogador por escolher", valoresDosCampos(campos), { para: null, escopo: "moverEAgir", ate: "fimDoEncontro" });
  t("a escolha vale, e a que saiu das opções não", [valoresDosCampos(campos, { para: RUI, escopo: "mover" }), valoresDosCampos(campos, { para: ANA }).para], [{ para: RUI, escopo: "mover", ate: "fimDoEncontro" }, null]);
  const ctxLia = ctxDe(livre.lia, "kaio", "jogador", true);
  t("com um jogador só, ele já vem escolhido", valoresDosCampos(camposDoItem(montarMenu(ctxLia).find((i) => i.id === "delegarPersonagem").doEncaixe, ctxLia)).para, RUI);
  item.doEncaixe.aoAcionar(ctx, { para: LIA, escopo: "mover", ate: "fimDoTurno" });
  t("e o item manda o comando", livre.mestra.chamadas.map(([n, a]) => [n, a.p_combatente, a.p_para, a.p_escopo, a.p_ate]), [["delegar", "orc", LIA, "mover", "fimDoTurno"]]);
  t("enquanto vai, o item espera", daqui(ctxDe(livre.mestra, "orc", "mestre")), [["Delegar", MOTIVOS_DA_DELEGACAO.ENVIANDO]]);
  await assentar();
  const so = await abrir(LIA);
  so.por({ membros: { [LIA]: MEMBROS[LIA], [MESTRA]: MEMBROS[MESTRA], [ESP]: MEMBROS[ESP] } });
  t("sem outro jogador, fica à vista e apagado", daqui(ctxDe(so, "kaio", "jogador", true)), [["Delegar Meu Personagem", "Nenhum Outro Jogador na Sala"]]);

  // Os itens do dono na mão do delegado.
  const doDono = (m) => montarMenu(ctxDe(m, "kaio", "jogador")).map((i) => i.id).filter((id) => ["acoes", "condicoes", "elevacao"].includes(id));
  t("Mover e Agir libera Ações, Condições e Elevação, e Mover só a Elevação",
    [doDono(com.rui), doDono(await abrir(RUI, [linha({ escopo: "mover" })])), doDono(await abrir(RUI, [linha({ intervencao: true })])), doDono(livre.rui)],
    [["acoes", "condicoes", "elevacao"], ["elevacao"], [], []]);
  t("Visão, Dono e Tirar da Cena seguem do Mestre", montarMenu(ctxDe(com.rui, "kaio", "jogador")).filter((i) => ["visao", "dono", "tirar", "tamanho", "esconder"].includes(i.id)), []);
  for (const [nome, errado] of [["campos que não são função", { campos: [], rotuloDoEnvio: "X" }], ["campos sem o rótulo do envio", { campos: () => [] }]]) {
    t(`o encaixe recusa ${nome}`, (() => { try { MENU.registrarItemDoMenu({ id: "z", rotulo: "Z", icone: () => null, aoAcionar() {}, ...errado }); return "aceitou"; } catch { return "recusou"; } })(), "recusou");
  }
}

/* ================================================================ 6. as fontes e os textos */
{
  const ler = (u) => readFileSync(new URL(u, import.meta.url), "utf8");
  const item = ler("../src/systems/afty/encontros/vtt/menu/item-delegacao.js");
  const loja = ler("../src/nuvem/sala-delegacao.js");
  const prova = ler("../supabase/prova-delegacao-pglite.mjs");
  const imports = (s) => [...s.matchAll(/^\s*(?:import|\})[^;]*?from\s+"([^"]+)"/gm)].map((x) => x[1]);
  t("o item não importa a Sala nem tela", imports(item), ["lucide-react", "../contrato-delegacao.js", "./menu-do-token.js"]);
  t("a loja não importa o motor nem o React", imports(loja), ["../systems/afty/encontros/vtt/contrato-delegacao", "../systems/afty/encontros/vtt/contrato-sala", "./sala-rede", "./sala-telas"]);
  t("a loja não guarda nada no aparelho", /localStorage|setItem|indexedDB/.test(loja), false);
  t("nenhum travessão", [item, loja, prova, ler(import.meta.url)].filter((s) => s.includes(String.fromCharCode(0x2014))).length, 0);
  const itens = MENU.itensDoEncaixe().filter((i) => i.id !== "atacar");
  const m = mesa(MESTRA);
  await assentar();
  const ctx = { id: "orc", contexto: { delegacao: m.loja.ler().menu } };
  const textos = [...itens.flatMap((i) => [i.rotulo, i.rotuloDoEnvio, ...camposDoItem(i, ctx).flatMap((c) => [c.rotulo, ...c.opcoes.map((o) => o.rotulo)])]).filter(Boolean),
    ...Object.values(MOTIVOS_DA_DELEGACAO), ...Object.values(D.ROTULO_DO_ESCOPO), ...Object.values(D.ROTULO_DO_PRAZO), D.MARCA_DELEGADO, D.SEM_CONEXAO];
  const MINUSCULAS = new Set(["e", "de", "da", "do", "no", "na", "com", "a"]);
  t("textos em Title Case, sem ponto e vírgula", textos.filter((s) => s.includes(";") || s.split(" ").some((p) => !MINUSCULAS.has(p) && !/^[A-ZÀ-Ú]/.test(p))), []);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

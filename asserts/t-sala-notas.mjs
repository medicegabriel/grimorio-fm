/* NOTAS E MATERIAIS COM PÚBLICO (VTT, tarefa T-45, entrega E-21, 2026-12-22).

   `src/nuvem/sala-notas.js`, os dois painéis e as ligações deles, sem rede e sem banco. O corte de verdade (quem lê o quê) é do
   banco e está em supabase/prova-notas-pglite.mjs. Aqui:
     1. o público: o que vai à coluna, o nome na tela e o "só" de cada papel;
     2. a linha lida: autor, público, piso e camada vêm das colunas, os tetos valem, e o que não serve é ignorado;
     3. o `editarCena` do jogador e do Mestre: o que vira linha, o que fica na cena canônica e o que é recusado;
     4. a recusa que desfaz e avisa, a releitura que não perde a escrita, e a época nova que limpa;
     5. os materiais: público, janela que abre uma vez, imagem antes da linha;
     6. o aviso entre aparelhos, sem conteúdo;
     7. os painéis pelo encaixe, sem nada no armazém e sem HTML. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; },
};
await import("../src/systems/afty/afty-derive.js");
const N = await import("../src/nuvem/sala-notas.js");
const V = await import("../src/nuvem/sala-vtt.js");
const VTT = "../src/systems/afty/encontros/vtt/";
const P = await import(`${VTT}telas/publico-da-mesa.js`);
const ED = await import(`${VTT}ferramentas/edicao.js`);
const { normalizarCena } = await import(`${VTT}contrato-cena.js`);
const encaixes = await import(`${VTT}telas/paineis.js`);

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)?.slice(0, 900)}\n    esperado: ${JSON.stringify(esperado)?.slice(0, 900)}`);
};
console.warn = () => {};
const fonte = (c) => readFileSync(new URL(`../src/${c}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const respirar = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const S = "00000000-0000-4000-8000-000000000001";
const [MES, LIA, RUI] = ["00000000-0000-4000-8000-0000000000a1", "00000000-0000-4000-8000-0000000000b1", "00000000-0000-4000-8000-0000000000b2"];

/* ============================================================ */
/* 1. O público                                                  */
/* ============================================================ */

t("a ação do material entra no registro da Sala", ["mostrarMaterial", "gravarDesenho", "apagarDesenho"].every((a) => V.acoesRegistradas().includes(a)), true);
t("o público da linha", [N.publicoDaLinha("todos", LIA), N.publicoDaLinha("mestre", LIA), N.publicoDaLinha([RUI, RUI, "x"], LIA), N.publicoDaLinha([], LIA), N.publicoDaLinha("qualquer", LIA)],
  ["todos", [LIA], [RUI], [], [LIA]]);
t("o modo do público gravado", [P.modoDoPublico("todos"), P.modoDoPublico("mestre"), P.modoDoPublico([LIA], LIA), P.modoDoPublico([RUI], LIA), P.modoDoPublico([], LIA)],
  ["todos", "so", "so", "escolhidos", "so"]);
t("o valor gravado", [
  P.publicoEscolhido({ modo: "so" }, { papel: "mestre", conta: MES }), P.publicoEscolhido({ modo: "so" }, { papel: "jogador", conta: LIA }),
  P.publicoEscolhido({ modo: "escolhidos", contas: [RUI] }, { papel: "mestre" }), P.publicoEscolhido({ modo: "todos" }, { papel: "jogador", conta: LIA }),
], ["mestre", [LIA], [RUI], "todos"]);
t("o só, por quem olha: o Mestre lê a nota de jogador, então Só Eu seria falso", [
  P.rotuloDoSo({ papel: "mestre" }), P.rotuloDoSo({ papel: "mestre", autorEhJogador: true, autor: LIA, conta: MES }),
  P.rotuloDoSo({ papel: "jogador", autorEhJogador: true, autor: LIA, conta: LIA }),
], ["Só o Mestre", "Autor e Mestre", "Eu e o Mestre"]);
t("o público escrito", P.textoDoPublico([LIA, RUI], { autor: LIA, nomeDe: () => "Rui" }), "Rui");

/* ============================================================ */
/* 2. A linha lida                                               */
/* ============================================================ */

const linha = (id, dados, extra = {}) => ({ desenho_id: id, autor: LIA, cena_id: "c1", piso: "p1", camada: "publica", publico: "todos", apagado: false, dados, ...extra });
const notaDe = (titulo, extra = {}) => ({ tipo: "nota", x: 10, y: 20, titulo, texto: "t", ...extra });
{
  const e = N.elementoDaLinha(linha("n1", notaDe("A", { autor: MES, publico: "todos", piso: "p9" }), { publico: [LIA] }));
  t("autor, público e piso das colunas, nunca de dados", [e.el.autor, e.el.publico, e.el.piso, e.cenaId], [LIA, [LIA], "p1", "c1"]);
  t("a nota sem lugar é solta", [N.elementoDaLinha(linha("n3", { tipo: "nota", titulo: "s" })).el.x, N.elementoDaLinha(linha("n3", { tipo: "nota", x: null, y: null })).el.y], [null, null]);
  t("nota acima do teto, com lugar pela metade, apagada ou sem dados é ignorada", [
    N.elementoDaLinha(linha("n2", notaDe("x".repeat(121)))), N.elementoDaLinha(linha("n3", { tipo: "nota", x: 1, titulo: "s" })),
    N.elementoDaLinha(linha("n4", notaDe("A"), { apagado: true })), N.elementoDaLinha(linha("n5", null)),
  ], [null, null, null, null]);
  t("público estranho vira lista vazia, nunca todos", N.elementoDaLinha(linha("n6", notaDe("A"), { publico: "mestre" })).el.publico, []);
  const d = N.elementoDaLinha(linha("d1", { tipo: "desenho", camada: "publica", forma: "linha", cor: "#ff0000", pontos: [[0, 0], [1, 1]] }, { camada: "mestre" }));
  t("a camada é a da coluna", [d.el.camada, d.el.publico], ["mestre", "mestre"]);
  const subida = N.linhaDoElemento({ tipo: "nota", el: e.el });
  t("o que sobe leva a camada escrita e o público explícito", [subida.dados.camada, subida.dados.tipo, subida.publico, "autor" in subida.dados], ["publica", "nota", [LIA], false]);
}
{
  const m = N.materialDaLinha({ material_id: "m1", dados: { tipo: "texto", titulo: "T", texto: "oi", publico: "todos" }, publico: [LIA] });
  t("o material: o público da coluna, o título à parte", [m.publico, m.titulo, m.tipo], [[LIA], "T", "texto"]);
  t("material sem texto ou sem imagem é ignorado", [N.materialDaLinha({ material_id: "m2", dados: { tipo: "texto" }, publico: "todos" }),
    N.materialDaLinha({ material_id: "m3", dados: { tipo: "imagem", midia: "x" }, publico: "todos" })], [null, null]);
}

/* ---------- um banco de mentira: tabelas na memória, sem corte nenhum ---------- */

function relogioFalso() {
  let timers = [];
  let agora = 0;
  const por = (fn, ms, cada) => { const x = { em: agora + ms, fn, cada }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; };
  return {
    depois: (fn, ms) => por(fn, ms, 0), aCada: (fn, ms) => por(fn, ms, ms),
    async avancar(ms) {
      const ate = agora + ms;
      await respirar();
      for (;;) {
        const x = timers.filter((y) => y.em <= ate).sort((a, b) => a.em - b.em)[0];
        if (!x) break;
        agora = x.em;
        if (x.cada) x.em += x.cada; else timers = timers.filter((y) => y !== x);
        x.fn();
        await respirar();
      }
      agora = ate;
    },
  };
}
function bancoFalso() {
  const banco = {
    desenhos: new Map(), materiais: new Map(), chamadas: [], ouvintes: [], recusa: null, semRede: false,
    async rpc(nome, args) {
      banco.chamadas.push({ nome, args });
      if (banco.semRede) throw Object.assign(new Error("x"), { codigo: "x", rede: true });
      if (banco.recusa && nome !== "emitir") throw Object.assign(new Error(banco.recusa), { codigo: banco.recusa });
      if (nome === "gravar_desenho") {
        const antes = banco.desenhos.get(args.p_desenho_id);
        banco.desenhos.set(args.p_desenho_id, linha(args.p_desenho_id, args.p_dados, {
          autor: antes?.autor ?? banco.quem, cena_id: args.p_cena_id, piso: args.p_piso, camada: args.p_dados.camada, publico: args.p_publico,
        }));
      }
      if (nome === "apagar_desenho") banco.desenhos.delete(args.p_desenho_id);
      if (nome === "mostrar_material") banco.materiais.set(args.p_material_id, { material_id: args.p_material_id, dados: args.p_dados, publico: args.p_publico });
      return {};
    },
    async ler(tabela) {
      if (banco.semRede) throw Object.assign(new Error("x"), { rede: true });
      if (tabela === "salas") return [{ id: S, epoca_todos: 1, epoca_mestres: 2 }];
      return [...(tabela === "sala_desenhos" ? banco.desenhos : banco.materiais).values()];
    },
    async ouvirEventos(topico, eventos, fn, opcoes) {
      const o = { topico, eventos, fn, opcoes };
      banco.ouvintes.push(o);
      return () => { banco.ouvintes = banco.ouvintes.filter((x) => x !== o); };
    },
  };
  return banco;
}
const midiaFalsa = (ligada = true) => {
  const m = { enviados: [], ligada: () => ligada, async enviar(caminho) { m.enviados.push(caminho); return { ok: true }; }, async baixar(c) { return `blob:${c}`; } };
  return m;
};
async function loja(papel, conta, { banco = bancoFalso(), midia = midiaFalsa(), epoca = { v: 1 } } = {}) {
  banco.quem = conta;
  const relogio = relogioFalso();
  const l = N.criarNotasDaSala({
    salaId: S, conta, papel, transporte: banco, midia, relogio, epocaVista: () => epoca.v,
    membros: () => ({ [MES]: { conta: MES, papel: "mestre" }, [LIA]: { conta: LIA, papel: "jogador", nome: "Lia" }, [RUI]: { conta: RUI, papel: "jogador", nome: "Rui" } }),
    converter: async () => ({ ok: true, bytes: new Uint8Array([1, 2, 3]) }),
  });
  await l.pronto;
  return { l, banco, midia, relogio, epoca };
}
const cena = normalizarCena({ id: "c1", nome: "C", pisos: [{ id: "p1", nome: "", ordem: 0 }] });
const nota = (id, titulo, publico, autor) => ED.montarNota({ id, x: 1, y: 2, titulo, texto: "", publico, piso: "p1", autor }).nota;
const traco = (id, autor, camada = "publica") => ED.montarDesenho({ id, autor, camada, forma: "linha", pontos: [[0, 0], [1, 1]], piso: "p1" }).desenho;

/* ============================================================ */
/* 3. O editarCena                                               */
/* ============================================================ */
{
  const banco = bancoFalso();
  banco.desenhos.set("n-rui", linha("n-rui", notaDe("DoRui"), { autor: RUI }));
  banco.desenhos.set("n-fora", linha("n-fora", notaDe("OutraCena"), { cena_id: "c2" }));
  banco.desenhos.set("n-piso", linha("n-piso", notaDe("OutroPiso"), { piso: "p2" }));
  const vista = { ...cena, notas: [nota("n-mestre", "DoMestre", "todos", null)] };
  const { l, relogio } = await loja("jogador", LIA, { banco });
  const tela = l.cenaCom(vista);
  t("a cena da tela soma só as linhas daquela cena e daquele piso", tela.notas.map((n) => n.id), ["n-mestre", "n-rui"]);
  banco.desenhos.set("n-solta", linha("n-solta", { tipo: "nota", x: null, y: null, titulo: "Solta" }, { piso: "p2", autor: LIA }));
  await l.reler();
  t("a solta gravada noutro piso aparece neste", l.cenaCom(vista).notas.map((n) => [n.id, n.x]), [["n-mestre", 1], ["n-rui", 10], ["n-solta", null]]);
  l.editar(vista, ED.passoEditarNota("n-solta", { titulo: "Mudou" }));
  await l.esperar();
  const daSolta = banco.chamadas.find((c) => c.args.p_desenho_id === "n-solta").args;
  t("editada daqui, ela sobe sem lugar e com o piso em que o autor está", [daSolta.p_piso, daSolta.p_dados.x, daSolta.p_dados.y, daSolta.p_dados.titulo], ["p1", null, null, "Mudou"]);
  banco.desenhos.delete("n-solta");
  banco.chamadas.length = 0;
  await relogio.avancar(500);
  await l.reler();
  banco.chamadas.length = 0;
  t("o mesmo objeto enquanto nada muda", l.cenaCom(vista) === l.cenaCom(vista), true);
  t("sem linha, a própria cena", (await loja("jogador", LIA)).l.cenaCom(vista) === vista, true);
  t("o jogador não mexe na nota do Mestre, na de outro nem no resto da cena", [
    l.editar(vista, ED.passoEditarNota("n-mestre", { titulo: "x" })), l.editar(vista, ED.passoApagarNota("n-rui")),
    l.editar(vista, (c) => ({ ...c, nome: "x" })), l.editar(vista, ED.passoAdicionarDesenho(traco("d-m", LIA, "mestre"))),
  ], Array(4).fill({ ok: false, erro: "Sem Permissão" }));
  t("passo que não muda nada não grava", [l.editar(vista, (c) => c), banco.chamadas.length], [{ ok: true }, 0]);
  t("o passo que lança volta como recusa", l.editar(vista, () => { throw new Error("Notas Demais"); }), { ok: false, erro: "Notas Demais" });
  t("a nota nova aparece na hora", [l.editar(vista, ED.passoAdicionarNota(nota("n-lia", "DaLia", [LIA], RUI))), l.cenaCom(vista).notas.map((n) => n.id)],
    [{ ok: true }, ["n-mestre", "n-rui", "n-lia"]]);
  t("o autor é quem grava, mesmo que o passo diga outro", l.cenaCom(vista).notas.at(-1).autor, LIA);
  await l.esperar();
  const g = banco.chamadas.find((c) => c.nome === "gravar_desenho");
  t("a RPC leva cena, piso, camada e público", [g.args.p_cena_id, g.args.p_piso, g.args.p_dados.camada, g.args.p_publico], ["c1", "p1", "publica", [LIA]]);
  await relogio.avancar(500);
  t("o aviso de quem joga: o ping sem ponto, aos Mestres", banco.chamadas.filter((c) => c.nome === "emitir").map((c) => [c.args.p_publico, c.args.p_evento, c.args.p_payload]),
    [["mestres", "ping", { sinal: "notas" }]]);
  t("apaga a própria", [l.editar(vista, ED.passoApagarNota("n-lia")), l.cenaCom(vista).notas.map((n) => n.id)], [{ ok: true }, ["n-mestre", "n-rui"]]);
  t("o espectador não escreve", (await loja("espectador", LIA)).l.editar(vista, ED.passoAdicionarNota(nota("n-e", "E", "todos", LIA))), { ok: false, erro: "Sem Permissão" });
}
{
  const banco = bancoFalso();
  banco.desenhos.set("n-lia", linha("n-lia", notaDe("DaLia"), { publico: [LIA] }));
  const { l, relogio } = await loja("mestre", MES, { banco });
  let canonica = { ...cena, notas: [nota("n-mestre", "DoMestre", "mestre", MES)] };
  const gravadas = [];
  const gravar = (passo) => { const d = passo(canonica); if (d !== canonica) gravadas.push(d); canonica = d; return { ok: true }; };
  const editar = (passo) => l.editar(canonica, passo, gravar);
  editar(ED.passoEditarNota("n-mestre", { titulo: "Revista" }));
  await l.esperar();
  t("a nota do Mestre muda só na cena canônica", [canonica.notas[0].titulo, gravadas.length, banco.chamadas.filter((c) => c.nome === "gravar_desenho").length], ["Revista", 1, 0]);
  editar(ED.passoAdicionarNota(nota("n-m2", "Outra", [RUI], MES)));
  await l.esperar();
  t("a nota nova do Mestre, também", [canonica.notas.map((n) => n.id), banco.chamadas.filter((c) => c.nome === "gravar_desenho").length], [["n-mestre", "n-m2"], 0]);
  editar(ED.passoEditarNota("n-lia", { titulo: "DaLiaRevista" }));
  await l.esperar();
  t("a de jogador volta para a linha, ainda privada e dela, e a canônica não é tocada",
    [gravadas.length, banco.desenhos.get("n-lia").dados.titulo, banco.desenhos.get("n-lia").publico, banco.desenhos.get("n-lia").autor], [2, "DaLiaRevista", [LIA], LIA]);
  editar(ED.passoEditarNota("n-lia", { publico: "mestre" }));
  await l.esperar();
  t("Só o Mestre numa nota de jogador é só o autor", banco.desenhos.get("n-lia").publico, [LIA]);
  editar(ED.passoAdicionarDesenho(traco("d-pub", MES)));
  editar(ED.passoAdicionarDesenho(traco("d-mes", MES, "mestre")));
  await l.esperar();
  t("o desenho público do Mestre vai à cena e a uma linha, a camada do Mestre só à cena", [[...banco.desenhos.keys()].sort(), (canonica.desenhos ?? []).map((d) => d.id)],
    [["d-pub", "n-lia"], ["d-pub", "d-mes"]]);
  t("e aparece uma vez só na tela do Mestre", l.cenaCom(canonica).desenhos.map((d) => d.id), ["d-pub", "d-mes"]);
  editar(ED.passoApagarDesenhos(["d-pub", "d-mes"]));
  await l.esperar();
  t("apagar os dois vai aos dois lugares", [[...banco.desenhos.keys()], canonica.desenhos], [["n-lia"], []]);
  t("a recusa da cena canônica não grava linha", [l.editar(canonica, ED.passoAdicionarDesenho(traco("d-x", MES, "mestre")), () => ({ ok: false, erro: "Cena no Limite" }))],
    [{ ok: false, erro: "Cena no Limite" }]);
  await relogio.avancar(500);
  t("o aviso do Mestre vai a todos, sem conteúdo", banco.chamadas.filter((c) => c.nome === "emitir").map((c) => [c.args.p_publico, c.args.p_evento, c.args.p_payload])[0],
    ["todos", "notas", {}]);
}

/* ---------- o id repetido: quem joga escolhe o id da linha que grava ---------- */
{
  const banco = bancoFalso();
  const desenho = { tipo: "desenho", camada: "publica", forma: "linha", cor: "#ff0000", pontos: [[0, 0], [1, 1]] };
  banco.desenhos.set("n-m", linha("n-m", notaDe("Isca"), { autor: RUI, publico: [RUI] }));
  banco.desenhos.set("d-velho", linha("d-velho", desenho, { autor: RUI, publico: [RUI] })); // o desenho sem linha de uma Sala reaberta
  banco.desenhos.set("d-ex", linha("d-ex", desenho, { autor: RUI })); // o espelho de um co-Mestre que voltou a ser jogador
  const { l } = await loja("mestre", MES, { banco });
  let canonica = { ...cena, notas: [nota("n-m", "DoMestre", "todos", MES)], desenhos: [traco("d-velho", MES), traco("d-ex", RUI)] };
  const gravar = (passo) => { canonica = passo(canonica); return { ok: true }; };
  t("a linha que repete o id não aparece no lugar da cena", l.cenaCom(canonica) === canonica, true);
  l.editar(canonica, ED.passoEditarNota("n-m", { texto: "SEGREDO", publico: "mestre" }), gravar);
  l.editar(canonica, (c) => ({ ...c, desenhos: c.desenhos.map((d) => ({ ...d, camada: "mestre", cor: "#abcdef" })) }), gravar);
  await l.esperar();
  const escritas = banco.chamadas.filter((c) => c.nome === "gravar_desenho");
  t("nenhuma escrita leva o texto do Mestre a uma linha alheia", escritas, []);
  t("o que sobrava com o id mudado sai, sem conteúdo", banco.chamadas.filter((c) => c.nome === "apagar_desenho").map((c) => c.args.p_desenho_id).sort(), ["d-ex", "d-velho", "n-m"]);
  t("a cena recebeu as mudanças", [canonica.notas[0].texto, canonica.desenhos.map((d) => d.camada)], ["SEGREDO", ["mestre", "mestre"]]);
  banco.desenhos.set("n-m", linha("n-m", notaDe("Isca"), { autor: RUI, publico: [RUI] })); // o jogador a recria
  await l.reler();
  canonica = { ...canonica, notas: [] }; // outro Mestre apagou a nota com o formulário aberto
  const antes = banco.chamadas.length;
  l.editar(canonica, ED.passoEditarNota("n-m", { texto: "SEGREDO2" }), gravar);
  await l.esperar();
  t("depois de apagada na cena, o id segue do Mestre", [banco.chamadas.slice(antes).filter((c) => c.nome === "gravar_desenho"), l.cenaCom(canonica).notas.length], [[], 0]);

  const b2 = bancoFalso();
  b2.desenhos.set("n-m", linha("n-m", notaDe("Isca")));
  const j = await loja("jogador", LIA, { banco: b2 });
  const vista = { ...cena, notas: [nota("n-m", "DoMestre", "todos", null)] };
  t("o jogador não mexe no que veio pela vista, haja linha dele com o mesmo id", j.l.editar(vista, ED.passoEditarNota("n-m", { titulo: "x" })), { ok: false, erro: "Sem Permissão" });
}

/* ============================================================ */
/* 4. Recusa, releitura e época                                  */
/* ============================================================ */
{
  const banco = bancoFalso();
  const { l, relogio } = await loja("jogador", LIA, { banco });
  banco.recusa = "Sem Permissão";
  l.editar(cena, ED.passoAdicionarNota(nota("n-r", "Recusada", [LIA], LIA)));
  t("antes da resposta ela está na tela", l.cenaCom(cena).notas.length, 1);
  await l.esperar();
  t("recusada: sai e avisa", [l.cenaCom(cena).notas.length, l.ler().aviso], [0, "Sem Permissão"]);
  banco.recusa = null;
  banco.semRede = true;
  l.editar(cena, ED.passoAdicionarNota(nota("n-s", "SemRede", [LIA], LIA)));
  for (let i = 0; i < 6; i++) await relogio.avancar(2_000);
  await l.esperar();
  const ops = banco.chamadas.filter((c) => c.args.p_desenho_id === "n-s").map((c) => c.args.p_op);
  t("sem rede: três vezes com o mesmo op, depois desfaz", [ops.length, new Set(ops).size, l.cenaCom(cena).notas.length, l.ler().aviso], [3, 1, 0, "Sem Conexão com a Sala"]);
  await l.reler();
  t("a leitura sem rede vira estado de erro", l.ler().erro, "Sem Conexão com a Sala");
  banco.semRede = false;
  await l.reler();
  t("e a volta limpa o erro", l.ler().erro, null);
  const ler = banco.ler;
  banco.ler = async () => { throw new TypeError("Failed to fetch"); };
  await l.reler();
  t("falha sem código nunca mostra a mensagem crua do navegador", l.ler().erro, "Sem Conexão com a Sala");
  banco.ler = ler;
}
{
  const banco = bancoFalso();
  banco.desenhos.set("n1", linha("n1", notaDe("A")));
  const epoca = { v: 1 };
  const { l } = await loja("jogador", LIA, { banco, epoca });
  banco.desenhos.clear();
  epoca.v = 2;
  l.conferirEpoca();
  t("época nova: a memória sai na hora", [l.ler().pronto, l.cenaCom(cena).notas.length], [false, 0]);
  await l.esperar();
}
{
  const banco = bancoFalso();
  const { l, relogio } = await loja("mestre", MES, { banco });
  t("os canais são dos outros: escuta só o que existe", banco.ouvintes.map((o) => [o.topico.split(":").slice(2).join(":"), o.eventos, o.opcoes.soExistente]),
    [["todos:1", ["notas"], true], ["mestres:2", ["ping"], true]]);
  const [, mestres] = banco.ouvintes;
  banco.desenhos.set("n1", linha("n1", notaDe("A")));
  mestres.fn("ping", { autor: RUI, dados: { cenaId: "c1", x: 1, y: 1 } });
  await relogio.avancar(500);
  t("um ping de verdade não faz reler", l.cenaCom(cena).notas.length, 0);
  mestres.fn("ping", { autor: LIA, dados: { sinal: "notas" } });
  await relogio.avancar(500);
  t("o sinal de quem joga faz reler e é repassado a todos", [l.cenaCom(cena).notas.length, banco.chamadas.filter((c) => c.nome === "emitir").map((c) => c.args.p_publico)], [1, ["todos"]]);
  l.desligar();
  t("desligar sai dos canais", banco.ouvintes.length, 0);
}

/* ============================================================ */
/* 5. Os materiais                                               */
/* ============================================================ */
{
  const m = await loja("mestre", MES);
  const r = await m.l.mostrar({ tipo: "imagem", titulo: "Mapa", arquivo: {}, publico: [LIA] });
  const sha = m.banco.materiais.get(r.id).dados.midia;
  t("a imagem sobe antes da linha, no caminho do material", [r.ok, m.midia.enviados, sha?.length], [true, [`${S}/materiais/${sha}.webp`], 64]);
  t("a linha leva o público escolhido", m.banco.materiais.get(r.id).publico, [LIA]);
  t("imagem sem Worker e sem arquivo", [
    (await (await loja("mestre", MES, { midia: midiaFalsa(false) })).l.mostrar({ tipo: "imagem", arquivo: {}, publico: "todos" })).aviso,
    (await m.l.mostrar({ tipo: "imagem", publico: "todos" })).aviso,
  ], ["Imagens da Sala Indisponíveis", "Escolha uma Imagem"]);
  t("tetos: nada é cortado", [(await m.l.mostrar({ tipo: "texto", texto: "a".repeat(4001), publico: "todos" })).aviso,
    (await m.l.mostrar({ tipo: "texto", titulo: "a".repeat(121), texto: "a", publico: "todos" })).aviso], ["Texto Grande Demais", "Texto Grande Demais"]);
  t("o jogador não mostra", [(await (await loja("jogador", LIA)).l.mostrar({ tipo: "texto", texto: "a", publico: "todos" })).aviso], ["Sem Permissão"]);
}
{
  const banco = bancoFalso();
  const posto = (id, texto, publico = "todos", mostradoEm = 1) => banco.materiais.set(id, { material_id: id, dados: { tipo: "texto", titulo: id, texto, mostradoEm }, publico });
  posto("velho", "a");
  const { l } = await loja("jogador", LIA, { banco });
  t("o que já estava lá não abre janela sozinho", [l.ler().materiais.length, l.ler().chegaram], [1, []]);
  posto("novo", "b");
  await l.reler();
  t("o novo abre", l.ler().chegaram, ["novo"]);
  l.vi("novo");
  posto("novo", "b", [LIA]);
  await l.reler();
  t("mudar só o público não reabre", l.ler().chegaram, []);
  posto("novo", "b", [LIA], 2);
  await l.reler();
  t("mostrar de novo reabre", l.ler().chegaram, ["novo"]);
  banco.materiais.delete("novo");
  await l.reler();
  t("saiu do público: sai da lista e da fila da janela", [l.ler().materiais.map((m) => m.id), l.ler().chegaram], [["velho"], []]);
}

/* ============================================================ */
/* 6. Painéis e arquivos                                         */
/* ============================================================ */

const painel = (id) => encaixes.paineis().find((p) => p.id === id);
t("os dois painéis pelo encaixe, à direita e para os três papéis", ["notas-do-mapa", "materiais"].map((id) => [painel(id)?.lado, painel(id)?.papeis]),
  [["direito", ["mestre", "jogador", "espectador"]], ["direito", ["mestre", "jogador", "espectador"]]]);
t("uma entrada só, chamada Notas", painel("notas-do-mapa").titulo, "Notas");
t("materiais só na Sala", [painel("materiais").indisponivel({ contexto: null }), painel("materiais").indisponivel({ contexto: { materiais: {} } })], ["Só na Sala", null]);
const meus = ["nuvem/sala-notas.js", "nuvem/sala-ui/usar-notas.js", "nuvem/sala-ui/MateriaisNaSala.jsx",
  ...["notas-e-materiais.js", "publico-da-mesa.js", "EscolhaDePublico.jsx", "PainelDeNotas.jsx", "PainelDeMateriais.jsx", "MaterialAberto.jsx"]
    .map((a) => `systems/afty/encontros/vtt/telas/${a}`)];
const semComentario = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const codigo = meus.map((a) => semComentario(fonte(a))).join("\n");
t("nada no armazém do aparelho", /localStorage|sessionStorage|indexedDB/.test(codigo), false);
t("nada de HTML cru", /dangerouslySetInnerHTML|innerHTML/.test(codigo), false);
t("os painéis não importam a nuvem", meus.filter((a) => a.startsWith("systems/") && /from ["'][./]*nuvem\/|import\([^)]*nuvem/.test(fonte(a))), []);
t("o gancho da Sala só baixa a loja com a chave: por import()", [/from "\.\.\/sala-notas"/.test(fonte("nuvem/sala-ui/usar-notas.js")), /import\("\.\.\/sala-notas"\)/.test(fonte("nuvem/sala-ui/usar-notas.js"))], [false, true]);
const janela = fonte("nuvem/sala-ui/MateriaisNaSala.jsx");
t("o botão Materiais fica montado sob a janela, para o foco voltar a ele", [/\{!mostrando && \(\s*<div/.test(janela), janela.includes("vtt-notas-flutuante")], [false, true]);
t("e sai de cena sob a folha de baixo do mapa", fonte("systems/afty/encontros/vtt/telas/notas.css").includes("body:has(.vtt-folha .fm-folha) .vtt-notas-flutuante { display: none; }"), true);
t("sem travessão", meus.concat("systems/afty/encontros/vtt/telas/notas.css").filter((a) => fonte(a).includes(String.fromCharCode(0x2014))), []);

if (bad.length) { console.error(`${bad.length} FALHA(S), ${ok} passaram:\n  ${bad.join("\n  ")}`); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

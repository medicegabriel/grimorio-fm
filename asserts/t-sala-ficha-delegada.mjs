/* A ficha de quem recebeu a delegação com Mover e Agir (VTT, decisão A6 do autor, 2026-12-22), em `src/nuvem/sala-ficha-delegada.js`,
   com a loja da delegação e a escrita com versão de verdade contra um banco de mentira:
     1. só Mover e Agir, sem Intervenção, abre a ficha;
     2. a edição grava a sessão, o resumo e a rolagem pelas escritas da delegação, com o combatente delegado, e nada no aparelho;
     3. a edição do dono no meio e a resposta perdida: nada some e nada entra em dobro;
     4. a retomada, a Intervenção e a delegação nova: a edição atrasada não grava;
     5. a tela que fecha, a recusa por outro motivo e a criatura da 2.5.2;
     6. as ligações da Tela do Jogador. */
import { register } from "node:module";
import { readFileSync } from "node:fs";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const gravadosNoAparelho = [];
globalThis.localStorage = { getItem: () => null, setItem: (k) => gravadosNoAparelho.push(k), removeItem() {}, key: () => null, length: 0 };
const F = await import("../src/nuvem/sala-ficha-delegada.js");
const { criarLojaDaDelegacao } = await import("../src/nuvem/sala-delegacao.js");
const { ErroDaSala } = await import("../src/nuvem/sala-rede.js");
const { gravarComVersao } = await import("../src/nuvem/sala-cliente.js");
const { MOTORES } = await import("../src/systems/afty/encontros/motores/index.js");
const { createBlankAfty } = await import("../src/systems/afty/afty-schema.js");
const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { sessaoEmBranco } = await import("../src/systems/afty/ficha/ficha-sessao.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)?.slice(0, 400)} != ${JSON.stringify(esperado)?.slice(0, 400)}`);
};
console.warn = () => {};
console.info = () => {};
const assentar = async () => { for (let i = 0; i < 25; i++) await new Promise((r) => setImmediate(r)); };

const LIA = "conta-lia", RUI = "conta-rui";
const branca = createBlankAfty();
const KAIO = { ...branca, id: "kaio-1", name: "Kaio", rulesVersion: "player", system: "player", core: { ...branca.core, nd: 5 }, especializacoes: [{ id: "combatente", nivel: 5 }] };
const dKaio = deriveAfty(KAIO);
const linhaDe = (extra = {}) => ({ id: "d1", combatente: "kaio", de: LIA, para: RUI, escopo: "moverEAgir", ate: "fimDoEncontro", desde_rodada: 1,
  intervencao: false, criada_em: "2026-12-22T10:00:00Z", encerrada_em: null, motivo: null, ...extra });
const FIM = { encerrada_em: "2026-12-22T11:00:00Z", motivo: "retomada" };

/* O aparelho do Rui: a loja da delegação e a escrita com versão são as de verdade. `banco` é o que o servidor tem. */
async function mesa({ delegacoes = [linhaDe()], ficha = KAIO, sessao = sessaoEmBranco(dKaio) } = {}) {
  const m = { gravacoes: [], registros: [], resumos: [], erros: [], agendados: [], antesDeGravar: null, depoisDeGravar: null };
  m.banco = { delegacoes, linha: { dados: structuredClone(sessao), versao: 1, atualizado_por: LIA } };
  let r = {
    eu: { conta: RUI, papel: "jogador" }, fase: "pronta", estado: { versao: 1, status: "ativo", rodada: 1 }, operacoes: {},
    membros: { [LIA]: { conta: LIA, nome: "Lia", papel: "jogador" }, [RUI]: { conta: RUI, nome: "Rui", papel: "jogador" } },
    resumos: { kaio: { combatente: "kaio", tipo: "personagem", nome: "Kaio", dono: LIA }, tocha: { combatente: "tocha", tipo: "marcador", nome: "Tocha", dono: null } },
    fichas: { kaio: { ficha: { dados: ficha }, sessao: structuredClone(m.banco.linha) } },
  };
  const ouvintes = new Set();
  const por = (mudanca) => { r = { ...r, ...mudanca }; for (const f of [...ouvintes]) f(); };
  const guardar = (linha) => por({ fichas: { kaio: { ...r.fichas.kaio, sessao: linha } } });
  const ativa = () => m.banco.delegacoes.find((d) => d.combatente === "kaio" && !d.encerrada_em && !d.intervencao && d.escopo === "moverEAgir");
  const exige = () => { if (!ativa()) throw new ErroDaSala("Sem Permissão"); };
  m.cliente = {
    salaId: "S", ler: () => r, ouvir: (f) => { ouvintes.add(f); return () => ouvintes.delete(f); },
    gravarParte: (combatente, parte, transformar) => gravarComVersao({
      lerAtual: () => r.fichas[combatente]?.[parte] ?? null, guardar, esquecer: () => por({ fichas: {} }), conta: RUI, esperar: async () => {},
      lerLinha: async () => { if (m.semLeitura?.()) throw new ErroDaSala("Sem Conexão", { rede: true }); return (ativa() ? structuredClone(m.banco.linha) : null); },
      async gravar(dados, versao) {
        await m.antesDeGravar?.();
        exige();
        if (versao !== m.banco.linha.versao) throw new ErroDaSala("Versão Mudou");
        m.banco.linha = { dados: structuredClone(dados), versao: versao + 1, atualizado_por: RUI };
        m.gravacoes.push(dados.hpAtual ?? dados.hpCurrent);
        await m.depoisDeGravar?.();
        return versao + 1;
      },
    }, transformar),
    registrar: async (especie, dados) => { exige(); m.registros.push([especie, dados.id, dados.combatente, dados.autor?.combatente]); return {}; },
    publicarResumo: async (combatente, resumo) => { exige(); m.resumos.push([combatente, resumo.pv]); return true; },
  };
  m.loja = criarLojaDaDelegacao({ cliente: m.cliente, esperar: async () => {}, transporte: { ler: async () => structuredClone(m.banco.delegacoes), rpc: async () => ({}) } });
  await assentar();
  m.abrir = (id = "d1") => F.criarSessaoDelegada({
    cliente: m.cliente, loja: m.loja, id, combatente: "kaio", ficha: () => ficha, aoErro: (e) => m.erros.push(e),
    agendar: (fn) => { m.agendados.push(fn); return fn; }, cancelar() {},
  });
  /** Outra pessoa grava a sessão, e o aviso chega. */
  m.outro = (fn, avisar = true, soAvisa = false) => {
    if (!soAvisa) m.banco.linha = { dados: fn(m.banco.linha.dados), versao: m.banco.linha.versao + 1, atualizado_por: LIA };
    if (avisar) guardar(structuredClone(m.banco.linha));
  };
  m.delegar = async (linhas) => { m.banco.delegacoes = linhas; por({ estado: { ...r.estado, versao: r.estado.versao + 1 } }); await assentar(); };
  return m;
}
const fere = (n) => (s) => ({ ...s, hpAtual: s.hpAtual - n });
const PV = dKaio.hp;

/* ================================================================ 1. quem abre */
{
  const lista = async (linha) => { const m = await mesa({ delegacoes: [linha] }); return F.controladasPorDelegacao(m.cliente.ler(), m.loja.ler()); };
  t("Mover e Agir abre a ficha", await lista(linhaDe()), [{ id: "d1", combatente: "kaio", nome: "Kaio", temFicha: true }]);
  t("Só Mover não", await lista(linhaDe({ escopo: "mover" })), []);
  t("em Intervenção não", await lista(linhaDe({ intervencao: true })), []);
  t("encerrada não", await lista(linhaDe(FIM)), []);
  t("a delegação de outra pessoa não", await lista(linhaDe({ de: RUI, para: LIA })), []);
  t("o marcador é controlado, e não tem ficha", (await lista(linhaDe({ combatente: "tocha" })))[0].temFicha, false);
  t("sem a loja, nada", F.controladasPorDelegacao({ resumos: { a: {} } }, null), []);
  const m = await mesa({ delegacoes: [linhaDe({ escopo: "mover" })] });
  const s = m.abrir();
  s.atualizar(fere(3));
  await assentar();
  t("Só Mover: nem a sessão nem a escrita", [s.ler(), m.gravacoes], [null, []]);
}

/* ================================================================ 2. a edição */
{
  const m = await mesa();
  const s = m.abrir();
  t("a sessão do banco aparece", [s.ler().estado.hpAtual, s.ler().derivado.hp], [PV, PV]);
  let rodou = 0;
  s.atualizar((x) => { rodou += 1; return { ...fere(5)(x), log: [{ id: "r1", tipo: "teste", rotulo: "Luta", total: 17 }, ...x.log] }; });
  t("na hora, antes de o banco responder", s.ler().estado.hpAtual, PV - 5);
  s.atualizar(fere(2));
  await assentar();
  t("as duas edições gravam", [m.gravacoes, m.banco.linha.dados.hpAtual, s.ler().estado.hpAtual], [[PV - 5, PV - 7], PV - 7, PV - 7]);
  t("o passo da Ficha roda uma vez só", rodou, 1);
  t("a rolagem vai com o combatente delegado, uma vez", m.registros, [["rolagem", "rol:r1", "kaio", "kaio"]]);
  t("o resumo é o do delegado", m.resumos.at(-1), ["kaio", PV - 7]);
  t("sem aviso", m.erros, []);
  t("e nada no aparelho de quem recebeu", gravadosNoAparelho, []);
}

/* ================================================================ 3. o conflito e a rede */
{
  const m = await mesa();
  const s = m.abrir();
  m.outro(fere(4));
  t("a edição do dono chega à ficha aberta", s.ler().estado.hpAtual, PV - 4);
  m.antesDeGravar = async () => { m.antesDeGravar = null; m.outro(fere(10), false); };
  s.atualizar(fere(1));
  await assentar();
  t("o dono feriu no meio: as duas mudanças ficam", [m.banco.linha.dados.hpAtual, s.ler().estado.hpAtual], [PV - 15, PV - 15]);
  m.depoisDeGravar = async () => { m.depoisDeGravar = null; throw new ErroDaSala("Sem Conexão", { rede: true }); };
  s.atualizar(fere(3));
  await assentar();
  t("a resposta perdida não fere duas vezes", [m.banco.linha.dados.hpAtual, s.ler().estado.hpAtual], [PV - 18, PV - 18]);
  const vistos = [];
  s.ouvir(() => vistos.push(s.ler().estado.hpAtual));
  s.atualizar(fere(1));
  await assentar();
  t("a tela nunca mostra a edição em dobro", [...new Set(vistos)], [PV - 19]);
  m.antesDeGravar = async () => { throw new ErroDaSala("Sem Conexão", { rede: true }); };
  s.atualizar(fere(2));
  await assentar();
  t("sem rede a edição fica na tela e espera", [s.ler().estado.hpAtual, m.banco.linha.dados.hpAtual, m.agendados.length], [PV - 21, PV - 19, 1]);
  m.antesDeGravar = null;
  m.agendados[0]();
  await assentar();
  t("e sobe na volta", m.banco.linha.dados.hpAtual, PV - 21);
  // Grava, e a resposta se perde em todas as tentativas, junto com a releitura.
  let fora = true;
  m.depoisDeGravar = async () => { m.antesDeGravar = async () => { throw new ErroDaSala("Sem Conexão", { rede: true }); }; throw new ErroDaSala("Sem Conexão", { rede: true }); };
  m.semLeitura = () => fora;
  s.atualizar(fere(4));
  await assentar();
  t("a resposta perdida de vez: gravou, e o aparelho ainda não sabe", [m.banco.linha.dados.hpAtual, m.cliente.ler().fichas.kaio.sessao.dados.hpAtual, m.agendados.length], [PV - 25, PV - 21, 2]);
  fora = false; m.antesDeGravar = null; m.depoisDeGravar = null;
  m.outro((x) => x, true, true);
  m.agendados[1]();
  await assentar();
  t("a linha chega depois: não fere duas vezes", [m.banco.linha.dados.hpAtual, s.ler().estado.hpAtual], [PV - 25, PV - 25]);
}

/* ================================================================ 4. a retomada */
for (const [nome, depois] of [
  ["retomada", [linhaDe(FIM)]],
  ["retomada e delegada de novo", [linhaDe(FIM), linhaDe({ id: "d2", criada_em: "2026-12-22T12:00:00Z" })]],
  ["Intervenção", [linhaDe({ intervencao: true })]],
  ["rebaixada a Só Mover", [linhaDe(FIM), linhaDe({ id: "d2", escopo: "mover", criada_em: "2026-12-22T12:00:00Z" })]],
]) {
  // A edição está no ar, sem rede, quando o controle muda.
  const m = await mesa();
  const s = m.abrir();
  m.antesDeGravar = async () => { m.antesDeGravar = null; await m.delegar(depois); throw new ErroDaSala("Sem Conexão", { rede: true }); };
  s.atualizar(fere(6));
  await assentar();
  t(`${nome}: a edição atrasada não grava, nem o resumo`, [m.gravacoes, m.banco.linha.versao, m.resumos], [[], 1, []]);
  s.atualizar(fere(6));
  await assentar();
  t(`${nome}: e a sessão velha não escreve mais`, m.gravacoes, []);
}
{
  // O aparelho não soube da retomada: quem recusa é o banco.
  const m = await mesa();
  const s = m.abrir();
  m.banco.delegacoes = [linhaDe(FIM)];
  s.atualizar(fere(6));
  await assentar();
  t("sem o aviso da Sala, o banco recusa, a loja relê e a ficha deixa de ser controlada",
    [m.gravacoes, F.controladasPorDelegacao(m.cliente.ler(), m.loja.ler())], [[], []]);
  t("o aviso de quem perdeu", [F.avisoDaPerda(m.loja.ler(), "d1"), F.avisoDaPerda({ delegacoes: [{ id: "d1", motivo: "devolvida" }] }, "d1")], ["Controle Retomado", null]);
  const n = await mesa({ delegacoes: [linhaDe(FIM), linhaDe({ id: "d2", criada_em: "2026-12-22T12:00:00Z" })] });
  const nova = n.abrir("d2");
  nova.atualizar(fere(1));
  await assentar();
  t("a delegação nova abre outra sessão, que grava", n.gravacoes, [PV - 1]);
}

/* ================================================================ 5. fechar, a recusa e a 2.5.2 */
{
  const m = await mesa();
  const s = m.abrir();
  s.atualizar(fere(2));
  s.soltar();
  await assentar();
  t("fechar a tela não perde a edição feita", m.gravacoes, [PV - 2]);
  s.atualizar(fere(2));
  await assentar();
  t("e a sessão solta para", m.gravacoes, [PV - 2]);

  const n = await mesa();
  const z = n.abrir();
  n.antesDeGravar = async () => { throw new ErroDaSala("Ficha Grande Demais"); };
  z.atualizar(fere(2));
  await assentar();
  t("a recusa por outro motivo volta a tela ao banco e avisa", [z.ler().estado.hpAtual, n.erros], [PV, ["Ficha Grande Demais"]]);
}
{
  const LOBO = { id: "lobo-1", name: "Lobo", stats: { hpMax: 40, peMax: 10 } };
  const motor = MOTORES[252];
  t("o motor vem da marca da ficha", [F.motorDaFicha(KAIO).motor, F.motorDaFicha(LOBO).motor], ["afty", "252"]);
  const inicial = motor.estadoInicial(LOBO, motor.derivar(LOBO, {}));
  const m = await mesa({ ficha: LOBO, sessao: inicial });
  const s = m.abrir();
  const a = F.acoesDa252(s, { combatente: "kaio", vezId: () => "kaio", aoErro: (e) => m.erros.push(e) });
  a.dano("kaio", 7);
  a.operar({ tipo: "gastarPe", alvo: "kaio", entrada: { valor: 3 } });
  a.operar({ tipo: "condicao", alvo: "kaio", entrada: { modo: "adicionar", condicao: "caído" } });
  await assentar();
  const { dados } = m.banco.linha;
  t("a criatura da 2.5.2 grava pelos verbos dela", [dados.hpCurrent, dados.peCurrent, dados.activeConditions.length], [33, 7, 1]);
  a.ajustarCombate("kaio", {});
  t("o Ajuste de Combate, que muda a ficha, avisa", m.erros, ["Ajuste Indisponível na Ficha Delegada"]);
}

/* ================================================================ 6. as fontes */
{
  const ler = (u) => readFileSync(new URL(u, import.meta.url), "utf8");
  const tela = ler("../src/nuvem/sala-ui/TelaDoJogador.jsx");
  const modulo = ler("../src/nuvem/sala-ficha-delegada.js");
  t("o módulo não toca na loja da sessão nem no armazenamento", /from "[^"]*sessao-loja|localStorage\./.test(modulo), false);
  t("o painel e o Encerrar Turno usam as escritas da delegação", [tela.includes("{ ...cliente, ...delegacao.escritas }"), tela.includes("enviarFimDeTurno(escritor,"), tela.includes("cliente={escritor} meus={meus}")], [true, true, true]);
  t("o pedido sai em nome do delegado aberto", tela.includes("meuCombatente={controle?.combatente ?? meuCombatente}"), true);
  t("a ficha delegada nasce por delegação", tela.includes("key={controle.id}"), true);
  t("nenhum travessão", [tela, modulo, ler(import.meta.url)].some((s) => s.includes(String.fromCharCode(0x2014))), false);
}

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`\n${bad.length} FALHA(S), ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

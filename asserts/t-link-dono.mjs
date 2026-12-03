/* Fichas por Link, etapa 3 (2026-12-02): o lado do dono, sem banco e sem navegador.

   1. proximoEstadoDono em todos os caminhos, e o evento fora de hora que não muda nada;
   2. as quatro funções do banco com um cliente falso: argumentos, respostas e o mapa de erros;
   3. a espera do envio com uma nuvem falsa que imita o nuvem-sync.js: sem conta, abertura ainda lendo a sessão,
      envio de outro já no ar, linha recusada, sincronização que demora, queda e cancelamento;
   4. os textos do diálogo (os do contrato, mais os quatro extras que o autor pediu) e a ligação nas telas. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync } from "node:fs";

const C = await import("../src/nuvem/link-contrato.js");
const D = await import("../src/nuvem/link-dono.js");

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const E = C.ESTADOS_DONO;
const TOKEN = "A".repeat(43);
const OUTRO = "b_-9".padEnd(43, "x");
const link = { token: TOKEN, criadoEm: "2026-12-02T12:00:00.000Z", atualizadoEm: "2026-12-02T12:30:00.000Z" };
const CHAVE = "fm_creatures_player_v1";
const ficha = { id: "f1", name: "Yuji", system: "afty", rulesVersion: "player", core: { nd: 3 } };
const REF = { chave: CHAVE, id: "f1" };

/* ---------------------------------------------------------------- 1. os estados */

const passa = (e, ...eventos) => eventos.reduce(D.proximoEstadoDono, e);
const preparo = (resultado) => ({ tipo: "preparo", resultado });
const resposta = (r) => ({ tipo: "resposta", resposta: r });
const certo = (l) => resposta({ ok: true, link: l });
const errado = (erro) => resposta({ ok: false, erro });
const resumo = (e) => [e.estado, e.pedido, e.link?.token ?? null];
const ini = D.ESTADO_INICIAL;

t("abre sincronizando", resumo(ini), [E.ENVIANDO, null, null]);
t("ficha enviada vai buscar o link", resumo(passa(ini, preparo("pronta"))), [E.CARREGANDO, "obter", null]);
for (const [resultado, estado] of [["sem_conta", E.SEM_CONTA], ["grande_demais", E.GRANDE_DEMAIS], ["nao_suportada", E.NAO_SUPORTADA],
  ["indisponivel", D.ESTADO_INDISPONIVEL], ["erro", E.ERRO], ["qualquer coisa", E.ERRO]]) {
  t(`preparo ${resultado}`, passa(ini, preparo(resultado)).estado, estado);
}
t("preparo cancelado não muda nada", passa(ini, preparo("cancelado")) === ini, true);

const carregando = passa(ini, preparo("pronta"));
const semLink = passa(carregando, certo(null));
const comLink = passa(carregando, certo(link));
t("sem link", resumo(semLink), [E.SEM_LINK, null, null]);
t("sem link não diz revogado", semLink.revogado, false);
t("com link", resumo(comLink), [E.COM_LINK, null, TOKEN]);

const criando = passa(semLink, { tipo: "criar" });
t("Criar Link é explícito", resumo(criando), [E.CARREGANDO, "criar", null]);
t("criado", resumo(passa(criando, certo(link))), [E.COM_LINK, null, TOKEN]);

const confirmaTroca = passa(comLink, { tipo: "trocar" });
t("trocar pede confirmação e guarda o link", resumo(confirmaTroca), [E.CONFIRMAR_TROCA, null, TOKEN]);
t("cancelar a troca volta ao link", resumo(passa(confirmaTroca, { tipo: "cancelar" })), [E.COM_LINK, null, TOKEN]);
const trocando = passa(confirmaTroca, { tipo: "confirmar" });
t("confirmar troca", [trocando.estado, trocando.pedido], [E.CARREGANDO, "trocar"]);
t("token novo", resumo(passa(trocando, certo({ ...link, token: OUTRO }))), [E.COM_LINK, null, OUTRO]);

const confirmaRevoga = passa(comLink, { tipo: "revogar" });
t("revogar pede confirmação", resumo(confirmaRevoga), [E.CONFIRMAR_REVOGACAO, null, TOKEN]);
t("cancelar a revogação volta ao link", resumo(passa(confirmaRevoga, { tipo: "cancelar" })), [E.COM_LINK, null, TOKEN]);
const revogando = passa(confirmaRevoga, { tipo: "confirmar" });
t("confirmar revogação", [revogando.estado, revogando.pedido], [E.CARREGANDO, "revogar"]);
const revogado = passa(revogando, resposta({ ok: true, havia: true }));
t("revogado cai em sem link, marcado", [resumo(revogado), revogado.revogado], [[E.SEM_LINK, null, null], true]);
t("revogar quando já não havia dá no mesmo", passa(revogando, resposta({ ok: true, havia: false })).revogado, true);
const recriando = passa(revogado, { tipo: "criar" });
t("depois de revogar dá para criar, sem a marca", [recriando.pedido, recriando.revogado], ["criar", false]);

t("conta anônima", passa(carregando, errado(C.ERROS.CONTA_ANONIMA)).estado, E.CONTA_ANONIMA);
t("tipo não suportado", passa(carregando, errado(C.ERROS.TIPO_NAO_SUPORTADO)).estado, E.NAO_SUPORTADA);
t("função ausente", passa(carregando, errado(D.FALHAS.INDISPONIVEL)).estado, D.ESTADO_INDISPONIVEL);
const falhou = passa(trocando, errado(D.FALHAS.NUVEM));
t("falha de nuvem vira erro e esquece o link", resumo(falhou), [E.ERRO, null, null]);
t("resposta sem forma vira erro", passa(carregando, resposta(undefined)).estado, E.ERRO);
t("tentar de novo volta a sincronizar", passa(falhou, { tipo: "tentar" }).estado, E.ENVIANDO);

const ausente = passa(carregando, errado(C.ERROS.FICHA_AUSENTE));
t("ficha ausente uma vez volta a sincronizar", [ausente.estado, ausente.repetiu], [E.ENVIANDO, true]);
const ausente2 = passa(ausente, preparo("pronta"), errado(C.ERROS.FICHA_AUSENTE));
t("ficha ausente repetida vira erro", ausente2.estado, E.ERRO);
t("tentar de novo libera mais uma volta", passa(ausente2, { tipo: "tentar" }, preparo("pronta"), errado(C.ERROS.FICHA_AUSENTE)).estado, E.ENVIANDO);
t("um sucesso no meio zera a volta", passa(ausente, preparo("pronta"), certo(null)).repetiu, false);

const FORA_DE_HORA = [
  ["criar com link", comLink, { tipo: "criar" }], ["trocar sem link", semLink, { tipo: "trocar" }],
  ["revogar sem link", semLink, { tipo: "revogar" }], ["confirmar sem pergunta", comLink, { tipo: "confirmar" }],
  ["cancelar sem pergunta", comLink, { tipo: "cancelar" }], ["resposta atrasada", comLink, certo(null)],
  ["preparo atrasado", comLink, preparo("erro")], ["tentar sem erro", comLink, { tipo: "tentar" }],
  ["toque dobrado em criar", criando, { tipo: "criar" }], ["toque dobrado em confirmar", trocando, { tipo: "confirmar" }],
  ["evento desconhecido", comLink, { tipo: "xis" }], ["sem evento", comLink, undefined],
];
for (const [nome, e, evento] of FORA_DE_HORA) t(`fora de hora: ${nome}`, D.proximoEstadoDono(e, evento) === e, true);
t("o estado inicial não é mutado", resumo(D.ESTADO_INICIAL), [E.ENVIANDO, null, null]);

/* ---------------------------------------------------------------- 2. o banco, com um cliente falso */

const falso = (resultado) => {
  const chamadas = [];
  const sb = { rpc: async (nome, args) => { chamadas.push([nome, args]); if (resultado instanceof Error) throw resultado; return resultado; } };
  return { chamadas, deps: { cliente: async () => sb } };
};
const dados = (data) => falso({ data, error: null });
const erro = (e) => falso({ data: null, error: e });
const ARGS = { p_chave: CHAVE, p_id: "f1" };

for (const [funcao, nome] of [["obterLink", C.RPC.LINK_DA_FICHA], ["criarLink", C.RPC.CRIAR], ["trocarLink", C.RPC.TROCAR]]) {
  const f = dados({ ...link, extra: "x" });
  t(`${funcao} devolve só os três campos`, await D[funcao](REF, f.deps), { ok: true, link });
  t(`${funcao} chama a função certa`, f.chamadas, [[nome, ARGS]]);
}
{
  const f = dados(true);
  t("revogarLink diz se havia", await D.revogarLink(REF, f.deps), { ok: true, havia: true });
  t("revogarLink chama a função certa", f.chamadas, [[C.RPC.REVOGAR, ARGS]]);
  t("revogarLink sem link", await D.revogarLink(REF, dados(false).deps), { ok: true, havia: false });
}
{
  const f = dados(null);
  t("id numérico vai como texto", [await D.obterLink({ chave: CHAVE, id: 7 }, f.deps), f.chamadas[0][1].p_id], [{ ok: true, link: null }, "7"]);
}
t("criar sem corpo é falha", await D.criarLink(REF, dados(null).deps), { ok: false, erro: D.FALHAS.NUVEM });
t("trocar sem corpo é falha", await D.trocarLink(REF, dados(null).deps), { ok: false, erro: D.FALHAS.NUVEM });
t("token torto é falha", await D.obterLink(REF, dados({ token: "curto" }).deps), { ok: false, erro: D.FALHAS.NUVEM });
for (const codigo of Object.values(C.ERROS)) {
  t(`erro do banco ${codigo}`, await D.criarLink(REF, erro({ code: "P0001", message: codigo }).deps), { ok: false, erro: codigo });
}
t("função ausente (PGRST202)", await D.obterLink(REF, erro({ code: "PGRST202", message: "Could not find the function public.link_da_ficha" }).deps), { ok: false, erro: D.FALHAS.INDISPONIVEL });
t("sessão vencida é falha de nuvem", await D.obterLink(REF, erro({ code: "PGRST301", message: "JWT expired" }).deps), { ok: false, erro: D.FALHAS.NUVEM });
t("rede no retorno", await D.obterLink(REF, erro({ code: "", message: "TypeError: Failed to fetch" }).deps), { ok: false, erro: D.FALHAS.NUVEM });
t("rede por exceção", await D.revogarLink(REF, falso(new TypeError("Failed to fetch")).deps), { ok: false, erro: D.FALHAS.NUVEM });
t("cliente que não carrega", await D.obterLink(REF, { cliente: async () => { throw new Error("chunk"); } }), { ok: false, erro: D.FALHAS.NUVEM });
t("sem nuvem", await D.obterLink(REF, { cliente: async () => null }), { ok: false, erro: D.FALHAS.INDISPONIVEL });
t("o pedido da máquina escolhe a função", (await (async () => { const f = dados(link); await D.executarPedido("trocar", REF, f.deps); return f.chamadas[0][0]; })()), C.RPC.TROCAR);

/* ---------------------------------------------------------------- 3. a espera do envio */

/* A nuvem falsa imita o nuvem-sync.js: `enviar` volta na hora se não está pronta ou se já há envio no ar, avisa
   "enviando" na mesma pilha e avisa o fim ANTES de se dar por livre. */
function nuvem({ fase = "pronta", usuario = { id: "u" }, pronta = fase !== "sincronizando", desfechos = ["pronta"], demora = 1 } = {}) {
  let estado = { fase, usuario };
  const ouvintes = new Set();
  const n = { envios: 0, pedidos: 0, ouvintes };
  const definir = (p) => { estado = { ...estado, ...p }; ouvintes.forEach((f) => f()); };
  let enviando = false;
  n.lerEstado = () => estado;
  n.ouvir = (f) => { ouvintes.add(f); return () => ouvintes.delete(f); };
  n.mandar = async () => {
    n.pedidos += 1;
    if (!pronta || enviando) return;
    enviando = true;
    n.envios += 1;
    definir({ fase: "enviando" });
    try {
      await new Promise((r) => setTimeout(r, demora));
      const d = desfechos.shift() ?? "pronta";
      if (d === "pronta") definir({ fase: "pronta", erro: null });
      else definir({ fase: "erro", erro: d });
    } finally { enviando = false; }
  };
  n.definir = definir;
  n.ficarPronta = async () => { pronta = true; definir({ fase: "pronta" }); await n.mandar(); };
  return n;
}
const esperar = (n, mais = {}) => D.esperarEnvio({ lerEstado: n.lerEstado, ouvir: n.ouvir, mandar: n.mandar, limiteMs: 400, ...mais });
const preparar0 = (alvo, n) => D.prepararParaCompartilhar(alvo, { lerEstado: n.lerEstado, ouvir: n.ouvir, mandar: n.mandar, limiteMs: 400 });
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));

{
  const n = nuvem();
  t("com conta e pronta: manda e resolve", [await esperar(n), n.envios], ["pronta", 1]);
  t("não deixa ouvinte", n.ouvintes.size, 0);
}
{
  const n = nuvem({ fase: "desligada", usuario: null, pronta: false });
  t("sem conta", [await esperar(n), n.pedidos], ["sem_conta", 0]);
}
t("login que falhou continua sem conta", await esperar(nuvem({ fase: "erro", usuario: null, pronta: false })), "sem_conta");
t("voltou do provedor sem entrar", await esperar(nuvem({ fase: "entrando", usuario: null, pronta: false })), "sem_conta");
{
  const n = nuvem({ fase: "sincronizando", usuario: null });
  const p = esperar(n);
  await dorme(5);
  t("abertura lendo a sessão não é sem conta", n.pedidos, 0);
  n.definir({ usuario: { id: "u" } });
  await dorme(5);
  await n.ficarPronta();
  t("depois da leitura, envia", await p, "pronta");
}
{
  const n = nuvem({ fase: "sincronizando", usuario: null });
  const p = esperar(n);
  await dorme(5);
  n.definir({ fase: "desligada" });
  t("a leitura achou sessão nenhuma", await p, "sem_conta");
}
{
  const n = nuvem({ demora: 40 });
  const outro = n.mandar();
  const resultado = await esperar(n);
  await outro;
  t("com envio de outro no ar, espera e manda o seu", [resultado, n.envios], ["pronta", 2]);
}
/* "N itens recusados" é do lote inteiro: o tamanho DESTA ficha já foi conferido antes, e quem responde por ela é o banco
   (link_ficha_ausente, uma volta, erro). Até a etapa 4 virava "Ficha Grande Demais" por causa de OUTRA ficha. */
t("linha recusada no lote segue para o banco", await esperar(nuvem({ desfechos: ["1 itens recusados"] })), "pronta");
{
  const n = nuvem({ desfechos: ["1 itens recusados"] });
  t("a ficha pequena com outra linha recusada segue", await preparar0({ chave: CHAVE, ficha }, n), "pronta");
}
t("queda de rede no envio", await esperar(nuvem({ desfechos: ["TypeError: Failed to fetch"] })), "erro");
t("erro velho não conta se o envio de agora dá certo", await esperar(nuvem({ fase: "erro", pronta: true })), "pronta");
{
  // A primeira leitura caiu: enviar() não faz nada, e a resposta vem sem esperar o prazo.
  const n = nuvem({ fase: "erro", pronta: false });
  const antes = Date.now();
  t("nuvem que nunca leu vira erro na hora", await esperar(n, { limiteMs: 5000 }), "erro");
  t("sem esperar o prazo", Date.now() - antes < 1000, true);
}
{
  const n = nuvem({ demora: 120 });
  t("sincronização que demora além do prazo vira erro", await esperar(n, { limiteMs: 30 }), "erro");
  t("e solta o ouvinte", n.ouvintes.size, 0);
}
t("demora dentro do prazo passa", await esperar(nuvem({ demora: 40 }), { limiteMs: 500 }), "pronta");
{
  const n = nuvem({ demora: 60 });
  const controle = new AbortController();
  const p = esperar(n, { sinal: controle.signal });
  await dorme(5);
  controle.abort();
  t("fechar o diálogo cancela a espera", [await p, n.ouvintes.size], ["cancelado", 0]);
  t("sinal já abortado", await esperar(nuvem(), { sinal: controle.signal }), "cancelado");
}
t("o prazo é de 15 s", D.ESPERA_DO_ENVIO_MS, 15000);

const preparar = (alvo, n) => D.prepararParaCompartilhar(alvo, { lerEstado: n.lerEstado, ouvir: n.ouvir, mandar: n.mandar, limiteMs: 400 });
{
  const n = nuvem();
  t("ficha elegível e pequena segue", await preparar({ chave: CHAVE, ficha }, n), "pronta");
  const gorda = { ...ficha, narratorNotes: "x".repeat(C.LIMITE_FICHA_NUVEM) };
  const m = nuvem();
  t("grande demais nem manda", [await preparar({ chave: CHAVE, ficha: gorda }, m), m.pedidos], ["grande_demais", 0]);
  t("grande demais vale sem conta também", await preparar({ chave: CHAVE, ficha: gorda }, nuvem({ fase: "desligada", usuario: null, pronta: false })), "grande_demais");
  const noLimite = { ...ficha, narratorNotes: "" };
  noLimite.narratorNotes = "x".repeat(C.LIMITE_FICHA_NUVEM - JSON.stringify(noLimite).length);
  t("no limite exato ainda sobe", await preparar({ chave: CHAVE, ficha: noLimite }, nuvem()), "pronta");
  t("2.5.2 não é suportada", await preparar({ chave: "fm_creatures_v1", ficha }, nuvem()), "nao_suportada");
  t("modelo não é suportado", await preparar({ chave: CHAVE, ficha: { ...ficha, isTemplate: true } }, nuvem()), "nao_suportada");
  t("sem ficha", await preparar({ chave: CHAVE, ficha: null }, nuvem()), "erro");
}

/* ---------------------------------------------------------------- 4. textos e ligação */

t("os rótulos do diálogo são os do contrato", D.ROTULOS === C.TEXTOS.dono, true);
/* Os extras que o autor pediu na etapa 3 ("Contrato, com extras") moram no contrato desde a etapa 4. */
t("os quatro extras do autor estão no contrato",
  ["indisponivel", "entrarGoogle", "entrarDiscord", "enviarLink"].map((k) => C.TEXTOS.dono[k]),
  ["Compartilhamento Indisponível", "Entrar com Google", "Entrar com Discord", "Enviar Link"]);
t("o Entrar único saiu (dois botões de provedor)", "entrar" in C.TEXTOS.dono, false);
t("texto de tela sem ponto e vírgula nem travessão", Object.values(D.ROTULOS).filter((v) => v.includes(";") || v.includes(String.fromCharCode(0x2014))), []);
t("o estado de função ausente é do contrato", [D.ESTADO_INDISPONIVEL, E.INDISPONIVEL], ["indisponivel", "indisponivel"]);
t("o corpo da chamada sai do contrato", ler("../src/nuvem/link-dono.js").includes("corpoDaRpc(funcao, chave, String(id))"), true);

const DIALOGO = ler("../src/nuvem/link-ui/CompartilharFicha.jsx");
t("o diálogo trata todo estado do dono", Object.keys(E).filter((k) => !new RegExp(`ESTADOS_DONO\\.${k}\\b|D\\.${k}\\b`).test(DIALOGO)), []);
t("o diálogo cabe em 600 linhas", DIALOGO.split("\n").length <= 600, true);
const NO_CONSOLE = /console\.(log|info|warn|error|debug)\(/;
t("nem o diálogo nem o lado do dono escrevem no console", [DIALOGO, ler("../src/nuvem/link-dono.js")].some((x) => NO_CONSOLE.test(x)), false);

const APP = ler("../src/App.jsx");
t("o diálogo é sob demanda no App, com a rede da Nova Versão",
  /const CompartilharFicha = telaSobDemanda\(\(\) => import\("\.\/nuvem\/link-ui\/CompartilharFicha"\)\);/.test(APP), true);
t("o App não importa o lado do dono na abertura", /^import .*(link-dono|CompartilharFicha)/m.test(APP), false);
t("a elegibilidade vem da folha", /^import \{ fichaCompartilhavel \} from "\.\/nuvem\/link-projecao";/m.test(APP), true);
t("a chave do inventário é a do armazenamento da rota", APP.includes('const chaveDoInventario = aftyMode ? `fm_creatures_${rotaId}_v1` : "fm_creatures_v1";'), true);
t("só com a nuvem e ficha elegível", APP.includes("nuvemAtiva && fichaCompartilhavel(chaveDoInventario, activeCreature).ok"), true);
const G2 = ler("../src/systems/afty/ficha/AftyFichaG2.jsx");
t("embutida e Sala não compartilham", G2.includes("onCompartilhar: (embutida || naSala) ? null : onCompartilhar ?? null,"), true);
const CAB = ler("../src/systems/afty/ficha/efeitos/CabecalhoG2.jsx");
t("o item do menu só existe com a prop", /\{onCompartilhar && item\("Compartilhar", onCompartilhar, \{ "data-menu-compartilhar": "" \}\)\}/.test(CAB), true);
t("o rótulo do menu é o do contrato", C.TEXTOS.dono.botao, "Compartilhar");

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;

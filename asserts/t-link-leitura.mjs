/* Fichas por Link, etapa 2 (2026-12-02): a leitura do visitante e a página.

   1. a tabela de `estadoDaResposta` (docs/fichas-por-link.md, seção 8);
   2. `lerFichaPorLink` com um fetch falso alimentado pelos casos da etapa 0: o pedido que sai e a resposta que volta;
   3. nenhum pedido com token fora do formato nem em build sem nuvem;
   4. os pacotes nativos da Guilda e do Eclesiastes chegam à ficha projetada, só com os imports que a página faz;
   5. a página fica fora do App e da nuvem pessoal (grafo de imports), o ramo do main.jsx e os cabeçalhos do vercel.json. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")){for(const x of [\".js\",\".jsx\"]){try{return await n(s+x,c)}catch{}}}throw e}}",
  import.meta.url,
);
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

// A porta do motor primeiro, como a página faz (`carregarMotor`).
const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { createBlankAfty, mesclaFichaAfty } = await import("../src/systems/afty/afty-schema.js");
const { aplicarAddons, unirAddons, addonsDaCriatura } = await import("../src/systems/afty/afty-addons.js");
const { fontesCompostas, registrarFonteComposta, removerFonteComposta } = await import("../src/systems/afty/afty-addons-compostos.js");
const { sessaoEmBranco } = await import("../src/systems/afty/ficha/ficha-sessao.js");
const { temaEmBranco, carregarTema, getPreset } = await import("../src/systems/afty/ficha/ficha-tema.js");
const { NATIVOS_DA_GUILDA_IDS } = await import("../src/systems/eradeouro/era-de-ouro.js");
const { GUERRA_NATIVA } = await import("../src/systems/eclesiastes/pacotes-nativos.js");
const C = await import("../src/nuvem/link-contrato.js");
const L = await import("../src/nuvem/link-leitura.js");

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const casos = JSON.parse(ler("./link-projecao-casos.json"));

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const E = C.ESTADOS_VISITANTE;
const boa = { versao: 1, atualizadoEm: "2026-12-01T12:00:00.000Z", ficha: { rulesVersion: "afty", name: "N" } };

/* ---------------------------------------------------------------- 1. a tabela dos estados */

const TABELA = [
  ["ficha do Afty", 200, boa, E.PRONTA],
  ["ficha de jogador", 200, { ...boa, ficha: { rulesVersion: "player" } }, E.PRONTA],
  ["null do banco", 200, null, E.INDISPONIVEL],
  ["corpo que não é JSON", 200, undefined, E.INDISPONIVEL],
  ["lista no lugar do objeto", 200, [boa], E.INDISPONIVEL],
  ["texto no lugar do objeto", 200, "ok", E.INDISPONIVEL],
  ["objeto sem versão", 200, { ficha: boa.ficha }, E.INDISPONIVEL],
  ["versão zero", 200, { ...boa, versao: 0 }, E.INDISPONIVEL],
  ["objeto sem ficha", 200, { versao: 1 }, E.INDISPONIVEL],
  ["versão acima da suportada", 200, { ...boa, versao: C.VERSAO_CONTRATO + 1 }, E.VERSAO_NOVA],
  ["versão nova sem a ficha no lugar de hoje", 200, { versao: 9 }, E.VERSAO_NOVA],
  ["ficha da 2.5.2", 200, { ...boa, ficha: { rulesVersion: "2.5.2" } }, E.VERSAO_NOVA],
  ["ficha sem rulesVersion", 200, { ...boa, ficha: { name: "N" } }, E.VERSAO_NOVA],
  ["função ausente (PGRST202)", 404, { code: "PGRST202" }, E.INDISPONIVEL],
  ["400", 400, {}, E.INDISPONIVEL],
  ["401", 401, { message: "Invalid API key" }, E.INDISPONIVEL],
  ["403", 403, {}, E.INDISPONIVEL],
  ["408", 408, undefined, E.SEM_CONEXAO],
  ["429", 429, {}, E.SEM_CONEXAO],
  ["500", 500, {}, E.SEM_CONEXAO],
  ["502 em HTML", 502, undefined, E.SEM_CONEXAO],
  ["503", 503, boa, E.SEM_CONEXAO],
  ["sem status", 0, undefined, E.SEM_CONEXAO],
];
for (const [nome, status, corpo, esp] of TABELA) t(`estado: ${nome}`, L.estadoDaResposta(status, corpo), esp);

/* ---------------------------------------------------------------- 2. o pedido e a resposta */

const falso = (status, texto) => {
  const pedidos = [];
  const fetch = async (url, opcoes) => {
    pedidos.push({ url, opcoes });
    return { status, text: async () => texto };
  };
  return { fetch, pedidos };
};
const amb = { url: "https://exemplo.supabase.co", chave: "sb_publishable_teste" };
const token = casos.tokens.ativo;

{
  const { fetch, pedidos } = falso(200, JSON.stringify(boa));
  const sinal = new AbortController().signal;
  const r = await L.lerFichaPorLink(token, { ...amb, fetch, sinal });
  t("a resposta boa volta inteira", r, { estado: E.PRONTA, dados: boa });
  t("um pedido só", pedidos.length, 1);
  const { url, opcoes } = pedidos[0];
  t("o endereço é a RPC de leitura", url, "https://exemplo.supabase.co/rest/v1/rpc/ler_ficha_por_link");
  t("POST", opcoes.method, "POST");
  t("os três cabeçalhos, sem Authorization", opcoes.headers,
    { apikey: "sb_publishable_teste", "Content-Type": "application/json", Accept: "application/json" });
  t("o corpo é o token", opcoes.body, JSON.stringify({ p_token: token }));
  t("sem cache, sem cookie e sem referrer", [opcoes.cache, opcoes.credentials, opcoes.referrerPolicy], ["no-store", "omit", "no-referrer"]);
  t("o sinal de corte vai junto", opcoes.signal === sinal, true);
  t("o token não vai no endereço", url.includes(token), false);
}
{
  const { fetch, pedidos } = falso(200, "null");
  await L.lerFichaPorLink(token, { ...amb, url: "https://exemplo.supabase.co/", fetch });
  t("a barra final da URL não duplica", pedidos[0].url, "https://exemplo.supabase.co/rest/v1/rpc/ler_ficha_por_link");
}

/* Os casos da etapa 0 como respostas do banco: o que ele devolveria para o pedido de cada um. */
let abertos = 0;
for (const c of casos.casos) {
  const { fetch, pedidos } = falso(200, JSON.stringify(c.esperado));
  const r = await L.lerFichaPorLink(c.pedido, { ...amb, fetch });
  if (c.esperado) abertos++;
  t(`caso: ${c.nome}`, r, c.esperado ? { estado: E.PRONTA, dados: c.esperado } : { estado: E.INDISPONIVEL, dados: null });
  t(`caso, pedidos feitos: ${c.nome}`, pedidos.length, C.tokenValido(c.pedido) ? 1 : 0);
}
t("há casos que abrem", abertos >= 8, true);

t("rede caída é sem conexão", await L.lerFichaPorLink(token, { ...amb, fetch: async () => { throw new TypeError("Failed to fetch"); } }),
  { estado: E.SEM_CONEXAO, dados: null });
t("corpo que se perde no caminho é sem conexão",
  await L.lerFichaPorLink(token, { ...amb, fetch: async () => ({ status: 200, text: async () => { throw new TypeError("network"); } }) }),
  { estado: E.SEM_CONEXAO, dados: null });
t("página de portal no lugar do JSON é indisponível", (await L.lerFichaPorLink(token, { ...amb, fetch: falso(200, "<html></html>").fetch })).estado, E.INDISPONIVEL);
t("500 é sem conexão", (await L.lerFichaPorLink(token, { ...amb, fetch: falso(500, "{}").fetch })).estado, E.SEM_CONEXAO);
t("PGRST202 é indisponível", (await L.lerFichaPorLink(token, { ...amb, fetch: falso(404, "{\"code\":\"PGRST202\"}").fetch })).estado, E.INDISPONIVEL);
t("dados só saem na ficha pronta", (await L.lerFichaPorLink(token, { ...amb, fetch: falso(500, JSON.stringify(boa)).fetch })).dados, null);

/* ---------------------------------------------------------------- 3. quando não há pedido */

{
  const { fetch, pedidos } = falso(200, JSON.stringify(boa));
  const ruins = [null, undefined, "", "curto", `${token}x`, token.slice(1), `${token.slice(0, 42)}.`, 123];
  for (const ruim of ruins) t(`token ${JSON.stringify(ruim)} é indisponível`, (await L.lerFichaPorLink(ruim, { ...amb, fetch })).estado, E.INDISPONIVEL);
  t("token fora do formato não faz pedido", pedidos.length, 0);
  t("build sem URL é indisponível", (await L.lerFichaPorLink(token, { ...amb, url: "", fetch })).estado, E.INDISPONIVEL);
  t("build sem chave é indisponível", (await L.lerFichaPorLink(token, { ...amb, chave: "", fetch })).estado, E.INDISPONIVEL);
  // Os padrões são as constantes reais, vazias fora do Vite: é o build sem `VITE_SUPABASE_*`.
  t("sem nuvemAtiva é indisponível", (await L.lerFichaPorLink(token, { fetch })).estado, E.INDISPONIVEL);
  t("sem nuvem não faz pedido", pedidos.length, 0);
}

/* ---------------------------------------------------------------- 4. os pacotes nativos e a sessão */

/* O mesmo caminho de `montarFicha` (FichaPorLink.jsx). */
const montar = (projecao) => {
  const ficha = { ...projecao, id: "link:teste", aparencia: projecao.aparencia ?? temaEmBranco() };
  aplicarAddons(unirAddons([ficha]).pacotes);
  const derived = deriveAfty(mesclaFichaAfty(ficha));
  return { ficha, derived, sessao: sessaoEmBranco(derived) };
};
const casoDe = (nome) => casos.casos.find((c) => c.nome === nome).esperado.ficha;

const guilda = montar(casoDe("ficha da Era de Ouro com mesa"));
const idsDaGuilda = addonsDaCriatura(guilda.ficha).map((p) => p.id);
t("a ficha da Guilda ganha os nativos dela", NATIVOS_DA_GUILDA_IDS.filter((id) => !idsDaGuilda.includes(id)), []);
t("a projeção não os trazia", casoDe("ficha da Era de Ouro com mesa").addons, undefined);

const ecl = montar(casoDe("ficha do Eclesiastes com edicaoDeRegras"));
t("a ficha do Eclesiastes ganha o pacote nativo", addonsDaCriatura(ecl.ficha).map((p) => p.id).includes(GUERRA_NATIVA.id), true);
t("a sessão nasce cheia", [ecl.sessao.hpAtual, ecl.sessao.peAtual], [Math.max(0, ecl.derived.hp), Math.max(0, ecl.derived.pe)]);

/* A ficha projetada deriva os mesmos máximos da do dono. */
{
  // Personagem sem Especialização deriva Vida zero, e a conta não provaria nada.
  const doDono = { ...createBlankAfty(), id: "dono-1", name: "Dona", mesa: "eradeouro", rulesVersion: "player", especializacoes: [{ id: "lutador", nivel: 20 }], narratorNotes: "x" };
  const P = await import("../src/nuvem/link-projecao.js");
  const daqui = montar(P.projetarFicha("fm_creatures_eradeouro_v1", doDono)).sessao;
  aplicarAddons(unirAddons([doDono]).pacotes);
  const dela = sessaoEmBranco(deriveAfty(mesclaFichaAfty(doDono)));
  t("visitante e dono abrem com a mesma Vida, Energia e Alma", [daqui.hpAtual, daqui.peAtual, daqui.almaAtual], [dela.hpAtual, dela.peAtual, dela.almaAtual]);
  t("e a Vida não é zero", dela.hpAtual > 0, true);
}

/* A fonte de composto do aparelho do visitante sai só da memória, sem gravar. */
{
  const gravado = new Map();
  globalThis.localStorage = {
    getItem: (k) => gravado.get(k) ?? null, setItem: (k, v) => gravado.set(k, String(v)), removeItem: (k) => gravado.delete(k),
  };
  registrarFonteComposta({ id: "fonte-de-teste", nome: "Fonte" }, { persistir: false });
  t("a fonte está na memória", fontesCompostas().map((f) => f.id), ["fonte-de-teste"]);
  for (const f of fontesCompostas()) removerFonteComposta(f.id, { persistir: false });
  t("e sai sem gravar nada", [fontesCompostas(), gravado.size], [[], 0]);

  /* O tema do aparelho: sem `aparencia` a Ficha o leria, com o tema em branco não lê. */
  gravado.set("fm_ficha_tema_afty_v1:global", JSON.stringify({ presetId: "padrao", css: "body{}", fonte: null }));
  t("sem aparencia, o tema do aparelho entraria", carregarTema({ rulesVersion: "afty" }, "link:teste").css, "body{}");
  t("o tema em branco o barra", carregarTema({ rulesVersion: "afty", aparencia: temaEmBranco() }, "link:teste"), temaEmBranco());
  t("e é o visual padrão", [temaEmBranco().presetId, temaEmBranco().css, temaEmBranco().vars, getPreset("padrao").id], ["padrao", "", {}, "padrao"]);
  delete globalThis.localStorage;
}

/* ---------------------------------------------------------------- 5. a página fora do App */

const raizSrc = fileURLToPath(new URL("../src/", import.meta.url));
const semComentario = (texto) => texto.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const resolver = (de, s) => {
  if (!s.startsWith(".")) return null;
  const b = path.resolve(path.dirname(de), s);
  return [b, `${b}.js`, `${b}.jsx`].find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
};
const ESTATICO = /^\s*(?:import|export)\s[^;]*?from\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']/gm;
const DINAMICO = /import\(\s*["'](\.[^"']+)["']\s*\)/g;
const grafo = (inicio, comDinamicos) => {
  const vistos = new Set([inicio]);
  for (const f of vistos) {
    if (!/\.jsx?$/.test(f)) continue;
    const texto = semComentario(readFileSync(f, "utf8"));
    const alvos = [...texto.matchAll(ESTATICO)].map((m) => m[1] ?? m[2]);
    if (comDinamicos) alvos.push(...[...texto.matchAll(DINAMICO)].map((m) => m[1]));
    for (const a of alvos) { const r = resolver(f, a); if (r) vistos.add(r); }
  }
  return [...vistos].map((x) => path.relative(raizSrc, x).split(path.sep).join("/"));
};
const PAGINA = path.join(raizSrc, "nuvem", "link-ui", "FichaPorLink.jsx");
const deAbertura = grafo(PAGINA, false);
t("o motor não entra pelos imports do topo", deAbertura.filter((x) => /afty-derive|afty-habilidades|afty-addons|ficha-sessao|AftyFichaG2/.test(x)), []);
/* Lista FECHADA (etapa 4): o nome do arquivo não basta, o ciclo do motor também passa por afty-equipamentos, afty-efeitos e
   afty-combate (CLAUDE.md, "Ordem de módulos"). Da pasta systems/ a abertura da página só traz estes dois, mais CSS. */
t("da pasta systems/ a abertura só traz o medidor de largura e o esqueleto",
  deAbertura.filter((x) => x.startsWith("systems/") && !x.endsWith(".css")).sort(),
  ["systems/afty/encontros/telas/pecas-dados.js", "systems/afty/ficha/EsqueletoDaFicha.jsx"]);
const tudo = grafo(PAGINA, true);
t("a página alcança o motor e a Ficha sob demanda", ["systems/afty/afty-derive.js", "systems/afty/ficha/AftyFichaG2.jsx"].filter((x) => !tudo.includes(x)), []);
t("nada do que a página alcança é o App, a nuvem pessoal ou o armazenamento de fichas",
  tudo.filter((x) => /(^|\/)App\.jsx$|nuvem-sync|nuvem-mudanca|useCreatureStorage|armazem\/limpeza|sala-cliente/.test(x)), []);
const TELA = semComentario(readFileSync(PAGINA, "utf8"));
t("a tela não chama a nuvem, a loja da sessão nem o Analytics",
  ["useCreatureStorage", "prepararNuvem", "sessao-loja", "limparOrfaos", "@vercel/analytics", "localStorage"].filter((x) => TELA.includes(x)), []);
t("o motor entra pelo afty-derive, sozinho e primeiro",
  TELA.indexOf('await import("../../systems/afty/afty-derive")') > 0
    && TELA.indexOf('await import("../../systems/afty/afty-derive")') < TELA.indexOf('import("../../systems/afty/afty-schema")'), true);
t("a tela cabe no teto de 600 linhas", readFileSync(PAGINA, "utf8").split("\n").length <= 600, true);

const MAIN = semComentario(ler("../src/main.jsx"));
const ramo = MAIN.indexOf("if (ROTA_DE_FICHA.test(location.pathname)) return abrirFichaPorLink()");
t("o ramo do link sai antes de escolher a tela e de pensar na nuvem",
  [ramo > 0, ramo < MAIN.indexOf("const central ="), ramo < MAIN.indexOf("temSessaoOuRetorno()"), ramo < MAIN.indexOf("const comNuvem")], [true, true, true, true]);
t("a página tem o import() dela", MAIN.includes("const pedirFichaPorLink = () => import('./nuvem/link-ui/FichaPorLink.jsx')"), true);
const corpoDoRamo = MAIN.slice(MAIN.indexOf("function abrirFichaPorLink()"), MAIN.lastIndexOf("iniciar()"));
t("o ramo não pede a nuvem, o armazém nem a limpeza",
  ["nuvem-sync", "nuvem-mudanca", "armazemPronto", "limparOrfaos", "pedirApp", "prepararNuvem"].filter((x) => corpoDoRamo.includes(x)), []);
t("o token sai do contrato", corpoDoRamo.includes("tokenDoCaminho(location.pathname)"), true);
const rota = new RegExp(MAIN.match(/const ROTA_DE_FICHA = \/(.*)\/$/m)[1]);
t("a rota pega a ficha, com token bom ou não", [`/Ficha/${token}`, `/ficha/${token}/`, "/Ficha/cortado", "/Ficha"].map((p) => rota.test(p)), [true, true, true, true]);
t("e não pega as outras", ["/", "/Fichas", "/Jogador", "/Sala/K7QX2M", "/Afty", "/EraDeOuro"].map((p) => rota.test(p)), [false, false, false, false, false, false]);

const VERCEL = JSON.parse(ler("../vercel.json"));
const bloco = VERCEL.headers.find((h) => h.source === "/:ficha(Ficha|ficha)/:token");
t("os cabeçalhos da rota", Object.fromEntries((bloco?.headers ?? []).map((h) => [h.key, h.value])),
  { "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" });
t("a reescrita segue uma só e cobre a rota", [VERCEL.rewrites.length, new RegExp(`^${VERCEL.rewrites[0].source}$`).test(`/Ficha/${token}`)], [1, true]);

/* Textos próprios da tela: sem ponto e vírgula e sem travessão. */
const proprios = [...Object.values(C.TEXTOS.visitante), "Ficha de", "Sem Nome"];
t("textos sem ponto e vírgula nem travessão", proprios.filter((x) => x.includes(";") || x.includes(String.fromCharCode(0x2014))), []);

/* ---------------------------------------------------------------- 6. só leitura (etapa 4) */

/* A página pede a G2 em `soLeitura`: o tema do dono aparece (D3) e nada do que a pessoa toca grava no aparelho dela. Até a
   etapa 4, Densidade Compacta gravava `fm_ficha_densidade_afty_v1` (que vale para as fichas de quem abriu e sobe na nuvem
   dele), o botão Efeitos gravava `fm_ficha_painel_efeitos_v1`, e o menu ainda oferecia o Cofre. */
t("a página pede a G2 só leitura", /<AftyFichaG2 [^>]*\bsoLeitura\b[^>]*\/>/.test(TELA), true);
const G2 = semComentario(ler("../src/systems/afty/ficha/AftyFichaG2.jsx"));
t("só leitura: o tema do dono aparece no embutido", G2.includes("const semTema = SEM_CSS || (embutida && !soLeitura && !comTema);"), true);
t("só leitura: a densidade não grava", G2.includes("if (!soLeitura) salvarDensidade(proxima);"), true);
t("só leitura: o painel Efeitos não grava", G2.includes("lembrarPainel: !soLeitura"), true);
t("só leitura: o Cofre não é oferecido", G2.includes("cofre: !soLeitura && cofreTrancado(ficha)"), true);
t("só leitura: o painel só grava quando pedem", semComentario(ler("../src/systems/afty/ficha/efeitos/useEfeitosG2.js")).includes("if (lembrarPainel) guardaPainelAberto(v);"), true);
t("o padrão segue o de sempre", [/\bsoLeitura = false\b/.test(G2), /lembrarPainel = true\b/.test(ler("../src/systems/afty/ficha/efeitos/useEfeitosG2.js"))], [true, true]);
t("o corpo do pedido sai do contrato", ler("../src/nuvem/link-leitura.js").includes("corpoDaRpc(RPC.LER, token)"), true);

console.log(bad.length ? `FALHAS (${bad.length}):\n` + bad.join("\n") : `TODOS OS ${ok} ASSERTS PASSARAM`);
process.exitCode = bad.length ? 1 : 0;

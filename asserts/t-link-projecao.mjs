/* Fichas por Link, etapa 0 (2026-12-02): o contrato e a projeção.

   Esconder é papel do BANCO (`ler_ficha_por_link`, etapa 1). O
   src/nuvem/link-projecao.js é o espelho, e este assert o prende de cinco jeitos:
   1. os casos de asserts/link-projecao-casos.json (os mesmos da prova PGlite);
   2. o PORTÃO DE CLASSIFICAÇÃO: todo campo de topo que o schema, o App, a tela do
      jogador da Sala, o armazenamento ou o criador gravam tem de estar em
      CAMPOS_VAO ou em CAMPOS_SAEM. Campo novo sem classe acende aqui, porque a
      projeção é remoção e um campo sem classe viajaria calado;
   3. a prova de comportamento: a ficha projetada deriva os MESMOS números da
      original (fora a bancada e a sessão, que o link não leva de propósito). Um
      "sai" errado mudaria o que o visitante vê;
   4. as cópias que a folha da projeção carrega (versão, códigos, regex, chaves,
      padrões) contra o contrato, o nuvem-sync.js, a Comunidade e o App;
   5. o token, o caminho, a URL e os textos de tela;
   6. (etapa 4) a migração lida como texto contra o contrato e o espelho: lista que sai, assinaturas com os NOMES dos
      argumentos, grants, search_path, check de inventário, padrões, regex, códigos, versão e hora. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
import { readFileSync, readdirSync } from "node:fs";

const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
const { createBlankAfty, mesclaFichaAfty } = await import("../src/systems/afty/afty-schema.js");
const { aplicarAddons, unirAddons } = await import("../src/systems/afty/afty-addons.js");
const C = await import("../src/nuvem/link-contrato.js");
const P = await import("../src/nuvem/link-projecao.js");

const ler = (caminho) => readFileSync(new URL(caminho, import.meta.url), "utf8");
const casos = JSON.parse(ler("./link-projecao-casos.json"));

let ok = 0;
const bad = [];
const ordenar = (v) => (Array.isArray(v) ? v.map(ordenar)
  : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, ordenar(v[k])])) : v);
const t = (nome, real, esp) => {
  if (JSON.stringify(ordenar(real)) === JSON.stringify(ordenar(esp))) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};
const congelar = (v) => { if (v && typeof v === "object") { Object.values(v).forEach(congelar); Object.freeze(v); } return v; };

/* ---------------------------------------------------------------- 1. os casos */

t("os casos falam a versão do contrato", casos.versaoContrato, C.VERSAO_CONTRATO);
t("há casos", casos.casos.length >= 20, true);
for (const c of casos.casos) {
  if (c.linha) t(`elegível: ${c.nome}`, P.fichaCompartilhavel(c.linha.chave, c.linha.dados), c.elegivel);
  const aoCriar = !c.linha || c.linha.apagado || !c.elegivel ? C.ERROS.FICHA_AUSENTE : c.elegivel.ok ? null : c.elegivel.motivo;
  t(`a recusa de criar bate com a elegibilidade: ${c.nome}`, aoCriar, c.aoCriar);
  const entrada = c.linha ? congelar(JSON.parse(JSON.stringify(c.linha))) : null;
  t(`leitura: ${c.nome}`, P.respostaDeLeitura({ pedido: c.pedido, link: c.link, linha: entrada }), c.esperado);
}

/* A projeção nunca muta a entrada: a entrada congelada acima passaria calada por
   um `delete`, então aqui a comparação é do texto antes e depois. */
const crua = { id: "x", combate: { ativo: true }, name: "N", core: { nd: 1 } };
const antes = JSON.stringify(crua);
const projetada = P.projetarFicha("fm_creatures_afty_v1", crua);
t("projetar não muta a entrada", JSON.stringify(crua), antes);
t("projetar devolve outra referência", projetada !== crua, true);
t("projetar resolve o rulesVersion que falta", projetada.rulesVersion, "afty");
t("projetar não inventa rulesVersion fora dos inventários", "rulesVersion" in P.projetarFicha("fm_creatures_v1", { name: "N" }), false);
t("projetar de não objeto é null", [P.projetarFicha("fm_creatures_afty_v1", null), P.projetarFicha("fm_creatures_afty_v1", [1])], [null, null]);
t("leitura sem argumentos é null", P.respostaDeLeitura(), null);
t("hora inválida recusa", P.respostaDeLeitura({ pedido: casos.tokens.ativo, link: { estado: "ativo", token: casos.tokens.ativo },
  linha: { chave: "fm_creatures_afty_v1", dados: { rulesVersion: "afty" }, apagado: false, atualizado_em: "ontem" } }), null);
t("versaoResolvida mantém o gravado", P.versaoResolvida("fm_creatures_player_v1", { rulesVersion: "afty" }), "afty");
t("versaoResolvida de chave desconhecida sem gravado é null", P.versaoResolvida("fm_creatures_v1", {}), null);

/* ---------------------------------------------------------------- 2. o portão de classificação */

const VAO = new Set(P.CAMPOS_VAO);
const SAEM = new Set(P.CAMPOS_SAEM);
t("CAMPOS_VAO sem repetição", P.CAMPOS_VAO.length, VAO.size);
t("CAMPOS_SAEM sem repetição", P.CAMPOS_SAEM.length, SAEM.size);
t("CAMPOS_VAO e CAMPOS_SAEM são disjuntos", P.CAMPOS_VAO.filter((k) => SAEM.has(k)), []);
t("os dez campos fechados antes da etapa 0 saem",
  ["id", "folderId", "createdAt", "updatedAt", "editLog", "isBuiltIn", "isTemplate", "narratorNotes", "combatState", "combate"].filter((k) => !SAEM.has(k)), []);

const appTexto = ler("../src/App.jsx");
const salaTexto = ler("../src/nuvem/sala-ui/TelaDoJogador.jsx");
const criadorTexto = ler("../src/systems/afty/AftyCreatureBuilder.jsx");
const storageTexto = ler("../src/components/useCreatureStorage.js");
const regrasEclTexto = ler("../src/systems/eclesiastes/regras.js");
const cofreTexto = ler("../src/systems/afty/afty-cofre.js");
const compostosTexto = ler("../src/systems/afty/afty-addons-compostos.js");
const todos = (texto, re) => [...texto.matchAll(re)].map((m) => m[1]);

/* O que o App e a Sala gravam em jogo: `storage.update(<id>, { campo })`. Um
   `onSalvarX` novo entra aqui sozinho. */
const gravadosEmJogo = [...new Set([
  ...todos(appTexto, /storage\.update\([^,()]+,\s*\{\s*([A-Za-z_]+)\s*\}\s*\)/g),
  ...todos(salaTexto, /storage\.update\([^,()]+,\s*\{\s*([A-Za-z_]+)\s*\}\s*\)/g),
])];
t("o App grava em jogo os campos de sempre (a leitura do texto funciona)",
  ["aparencia", "invocacoes", "espinho", "fundamentosPerdidos", "preferenciasFicha", "recursoProprio", "primeiroKokusen", "pacotesAliados", "pacotesRecebidos"]
    .filter((k) => !gravadosEmJogo.includes(k)), []);

/* O que o criador grava no rascunho (`...d, campo:`), escreve direto (`ficha.campo =`) e apaga antes de gravar. */
const doCriador = [...new Set([
  ...todos(criadorTexto, /\.\.\.(?:d|draft),\s*([A-Za-z_]+)\s*:/g),
  ...todos(criadorTexto, /\bficha\.([A-Za-z_]+)\s*=[^=]/g),
  ...todos(criadorTexto, /delete creature\.([A-Za-z_]+)/g),
])];
t("a leitura do criador acha o rascunho", doCriador.includes("imitacaoAtivarAoSalvar") && doCriador.includes("mesa"), true);

/* O armazenamento (src/components/useCreatureStorage.js, somente leitura) carimba estes. */
const doArmazenamento = ["folderId", "rulesVersion", "isBuiltIn", "createdAt", "updatedAt", "editLog"];
t("o armazenamento ainda carimba os campos de sempre", doArmazenamento.filter((k) => !new RegExp(`\\b${k}\\s*:`).test(storageTexto)), []);

/* As marcas de mesa e edição, o cofre e os ajustes de addon. */
const marcas = ["mesa", "edicaoDeRegras", "cofre", "addonAjustes"];
t("as marcas ainda existem no código", [
  /edicaoDeRegras:\s*ECLESIASTES\.id/.test(regrasEclTexto),
  /creature\?\.cofre/.test(cofreTexto),
  /addonAjustes/.test(compostosTexto),
  /ficha\.mesa\s*=/.test(criadorTexto),
], [true, true, true, true]);

const conhecidos = [...new Set([
  ...Object.keys(createBlankAfty()),
  ...Object.keys(mesclaFichaAfty({})),
  ...gravadosEmJogo,
  ...doCriador,
  ...doArmazenamento,
  ...marcas,
])];
t("todo campo de topo conhecido tem classe (VAI ou SAI)", conhecidos.filter((k) => !VAO.has(k) && !SAEM.has(k)), []);

/* ---------------------------------------------------------------- 3. o comportamento */

/* Uma ficha cheia de campos, com tudo que sai, e a mesma sem a bancada e a sessão.
   A projetada deriva igual à original sem o que o link não leva de propósito. */
const semDeliberados = (f) => { const c = { ...f }; delete c.combate; delete c.combatState; delete c.buffsSessao; return c; };
const derivado = (f) => {
  const ficha = mesclaFichaAfty(f);
  aplicarAddons(unirAddons([ficha]).pacotes);
  const d = deriveAfty(ficha);
  return JSON.stringify(ordenar(JSON.parse(JSON.stringify(d))));
};
const cheia = (rulesVersion) => ({
  ...createBlankAfty(), rulesVersion, name: "Cheia", id: "f-cheia", folderId: "p", createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-02T00:00:00.000Z", editLog: ["2026-11-02T00:00:00.000Z"], isBuiltIn: false, isTemplate: false,
  narratorNotes: "Segredo", imitacaoAtivarAoSalvar: "x",
  pacotesRecebidos: [{ chave: "p1", emissor: { id: "e1", nome: "Lia", sistema: "player" }, opcoes: [] }],
  core: { ...createBlankAfty().core, nd: 7 }, attributes: { ...createBlankAfty().attributes, forca: 16, constituicao: 14 },
});
for (const [chave, rv] of [["fm_creatures_player_v1", "player"], ["fm_creatures_afty_v1", "afty"]]) {
  const f = cheia(rv);
  t(`a ficha cheia (${rv}) é elegível`, P.fichaCompartilhavel(chave, f), { ok: true });
  t(`a ficha cheia (${rv}) projetada deriva os mesmos números`, derivado(P.projetarFicha(chave, f)), derivado(semDeliberados(f)));
}
for (const c of casos.casos.filter((x) => x.esperado)) {
  let deu;
  try { deriveAfty(mesclaFichaAfty(c.esperado.ficha)); deu = "ok"; } catch (e) { deu = String(e?.message ?? e); }
  t(`a ficha devolvida deriva sem erro: ${c.nome}`, deu, "ok");
}
/* A contraprova: tirar um campo que o derive LÊ muda os números, então a
   comparação de cima enxerga um "sai" errado. */
{
  const f = cheia("player");
  const semAtributos = { ...P.projetarFicha("fm_creatures_player_v1", f) };
  delete semAtributos.attributes;
  t("contraprova: sem attributes o derivado muda", derivado(semAtributos) !== derivado(semDeliberados(f)), true);
}

/* ---------------------------------------------------------------- 4. as cópias da folha */

const projTexto = ler("../src/nuvem/link-projecao.js");
const syncTexto = ler("../src/nuvem/nuvem-sync.js");
const comunidadeTexto = ler("../src/home/comunidade/comunidade-conteudo.js");

t("a versão da resposta é a do contrato", P.respostaDeLeitura({ pedido: casos.tokens.ativo, link: { estado: "ativo", token: casos.tokens.ativo },
  linha: { chave: "fm_creatures_afty_v1", dados: { rulesVersion: "afty" }, apagado: false, atualizado_em: "2026-12-01T00:00:00Z" } })?.versao, C.VERSAO_CONTRATO);
const motivos = new Set(casos.casos.map((c) => c.elegivel?.motivo).filter(Boolean));
t("todo motivo da projeção é um código do contrato", [...motivos].filter((m) => !Object.values(C.ERROS).includes(m)), []);
t("os dois motivos da projeção aparecem nos casos", motivos.size, 2);
t("a regex da folha é a do contrato", (projTexto.match(/const TOKEN = (\/[^\n]+\/);/) ?? [])[1], String(C.REGEX_TOKEN));
t("CHAVES_ACEITAS = chaves de PADRAO_DO_INVENTARIO", [...C.CHAVES_ACEITAS].sort(), Object.keys(P.PADRAO_DO_INVENTARIO).sort());
t("todo padrão é uma versão aceita", Object.values(P.PADRAO_DO_INVENTARIO).filter((v) => !C.VERSOES_ACEITAS.includes(v)), []);
t("as versões da folha são as do contrato", (projTexto.match(/const VERSOES = Object\.freeze\((\[[^\]]+\])\)/) ?? [])[1], JSON.stringify(C.VERSOES_ACEITAS).replace(/,/g, ", "));
const limiteSync = Number((syncTexto.match(/const LIMITE_LINHA = ([\d_]+);/) ?? [])[1]?.replace(/_/g, ""));
t("LIMITE_FICHA_NUVEM espelha o LIMITE_LINHA do nuvem-sync", C.LIMITE_FICHA_NUVEM, limiteSync);
const inventarios = Object.fromEntries([...comunidadeTexto.matchAll(/\{\s*chave:\s*"([a-z_0-9]+)",\s*rotulo:\s*"[^"]*",\s*versao:\s*"([^"]+)"\s*\}/g)]
  .map((m) => [m[1], m[2]]));
t("o INVENTARIOS da Comunidade foi lido", Object.keys(inventarios).length, 5);
t("os padrões batem com o INVENTARIOS da Comunidade",
  Object.fromEntries(Object.keys(P.PADRAO_DO_INVENTARIO).map((k) => [k, inventarios[k]])), { ...P.PADRAO_DO_INVENTARIO });
t("a 2.5.2 fica fora (D1)", [inventarios.fm_creatures_v1, C.CHAVES_ACEITAS.includes("fm_creatures_v1")], ["2.5.2", false]);
t("o App ainda dá \"afty\" às bibliotecas mistas e a rota às outras",
  /const sistemaDaRota = bibliotecaMista \? "afty" : rotaId;/.test(appTexto), true);
t("o App ainda passa o padrão ao armazenamento", /defaultRulesVersion: sistemaDaRota/.test(appTexto), true);

/* ---------------------------------------------------------------- 5. token, caminho, URL e textos */

const T = casos.tokens.ativo;
t("token de 43 caracteres passa", C.REGEX_TOKEN.test(T), true);
t("TAMANHO_TOKEN", C.TAMANHO_TOKEN, 43);
t("42 e 44 caracteres não passam", [C.REGEX_TOKEN.test(T.slice(1)), C.REGEX_TOKEN.test(T + "A")], [false, false]);
t("padding, ponto, barra e mais não passam", ["=", ".", "/", "+"].map((x) => C.REGEX_TOKEN.test(T.slice(1) + x)), [false, false, false, false]);
t("tokenValido recusa não texto", [C.tokenValido(null), C.tokenValido(43), C.tokenValido(T)], [false, false, true]);
t("caminho /Ficha/<t>", C.tokenDoCaminho(`/Ficha/${T}`), T);
t("caminho /ficha/<t>", C.tokenDoCaminho(`/ficha/${T}`), T);
t("caminho com barra final", C.tokenDoCaminho(`/Ficha/${T}/`), T);
t("caminho preserva a caixa do token", C.tokenDoCaminho(`/Ficha/${T.toLowerCase()}`), T.toLowerCase());
t("outras grafias do prefixo não valem", [C.tokenDoCaminho(`/FICHA/${T}`), C.tokenDoCaminho(`/fIcha/${T}`)], [null, null]);
t("caminho com sobra não vale", [C.tokenDoCaminho(`/Ficha/${T}/x`), C.tokenDoCaminho(`/x/Ficha/${T}`), C.tokenDoCaminho(`/Ficha/${T}//`)], [null, null, null]);
t("caminho com token ruim não vale", [C.tokenDoCaminho("/Ficha/curto"), C.tokenDoCaminho("/Ficha/"), C.tokenDoCaminho(null)], [null, null, null]);
t("urlDoLink", C.urlDoLink("https://fichafm.example", T), `https://fichafm.example/Ficha/${T}`);
t("urlDoLink tira a barra final da origem", C.urlDoLink("https://fichafm.example/", T), `https://fichafm.example/Ficha/${T}`);
t("urlDoLink e tokenDoCaminho fazem ida e volta", C.tokenDoCaminho(new URL(C.urlDoLink("http://localhost:5173", T)).pathname), T);
t("urlDoLink recusa token ruim e origem vazia", [C.urlDoLink("https://x", "curto"), C.urlDoLink("", T)], [null, null]);
t("PREFIXO_ROTA", C.PREFIXO_ROTA, "/Ficha/");
t("cinco funções no banco", Object.values(C.RPC).sort(),
  ["criar_link_ficha", "ler_ficha_por_link", "link_da_ficha", "revogar_link_ficha", "trocar_link_ficha"]);
t("cada estado do visitante com tela tem texto",
  Object.values(C.ESTADOS_VISITANTE).filter((e) => e !== "pronta" && !C.TEXTOS.visitante[e]), []);
t("cada estado do dono tem texto", Object.values(C.ESTADOS_DONO).filter((e) => !C.TEXTOS.dono[e]), []);

const textos = [...Object.values(C.TEXTOS.visitante), ...Object.values(C.TEXTOS.dono)];
const TRAVESSAO = String.fromCharCode(0x2014);
const AVISO = String.fromCharCode(0x26a0);
const proibidos = textos.filter((s) => s.includes(";") || s.includes(TRAVESSAO) || s.includes(AVISO));
t("texto de tela sem ponto e vírgula, travessão ou o caractere de aviso", proibidos, []);
const CONECTORES = new Set(["a", "o", "e", "de", "da", "do", "das", "dos", "em", "no", "na", "com", "para", "por", "ou", "um", "uma"]);
const foraDoTitleCase = textos.filter((s) => s.split(/\s+/).some((p, i) => {
  const limpa = p.replace(/[^\p{L}]/gu, "");
  if (!limpa) return false;
  if (i > 0 && CONECTORES.has(limpa.toLowerCase())) return limpa !== limpa.toLowerCase();
  return limpa[0] !== limpa[0].toUpperCase();
}));
t("texto de tela em Title Case", foraDoTitleCase, []);

/* ---------------------------------------------------------------- 6. paridade com o SQL (etapa 4) */

/* A prova PGlite (supabase/prova-links-pglite.mjs) confere o SQL rodando, mas fica fora do `npm run asserts`, porque precisa
   do PGlite. Aqui a mesma migração é lida como TEXTO e cada regra escrita duas vezes é comparada com o JavaScript: assim
   uma mudança de um lado só acende na suíte de todo dia. O que mais importa são os NOMES dos argumentos: o PostgREST acha a
   função pelo corpo JSON, e a prova chama tudo por posição ($1, $2), então um nome trocado passaria por ela. */
const migracoes = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((f) => /^\d{14}_fichas_por_link\.sql$/.test(f));
t("uma migração das Fichas por Link", migracoes.length, 1);
const SQL = ler(`../supabase/migrations/${migracoes[0]}`).replace(/\r\n/g, "\n");
const SQL_LIMPO = SQL.replace(/--[^\n]*/g, "");

const literais = [...SQL_LIMPO.matchAll(/array\[([^\]]*)\]::text\[\]/g)];
t("SQL: um só array literal", [literais.length, (SQL_LIMPO.match(/array\[/gi) ?? []).length], [1, 1]);
t("SQL: a lista que sai = CAMPOS_SAEM, na mesma ordem",
  (literais[0]?.[1] ?? "").split(",").map((s) => s.trim().replace(/^'|'$/g, "")), [...P.CAMPOS_SAEM]);

/* Toda função: cabeçalho até o `as $$`. */
const cabecalhos = [...SQL_LIMPO.matchAll(/create or replace function ([\w.]+)\(([^)]*)\)\s*returns (\w+(?:\[\])?)([\s\S]*?)\bas \$\$/g)]
  .map((m) => ({ nome: m[1], args: m[2].trim(), devolve: m[3], resto: m[4] }));
t("SQL: as funções foram lidas", cabecalhos.length >= 17, true);
t("SQL: search_path vazio em TODA função", cabecalhos.filter((c) => !/set search_path = ''/.test(c.resto)).map((c) => c.nome), []);
t("SQL: toda função é de public ou link_interno", cabecalhos.filter((c) => !/^(public|link_interno)\./.test(c.nome)).map((c) => c.nome), []);
t("SQL: security definer só nas cinco de public",
  cabecalhos.filter((c) => /security definer/.test(c.resto) !== c.nome.startsWith("public.")).map((c) => c.nome), []);
const publicas = cabecalhos.filter((c) => c.nome.startsWith("public."));
t("SQL: as funções de public são as cinco de RPC", publicas.map((c) => c.nome.slice(7)).sort(), Object.values(C.RPC).sort());
t("contrato: ASSINATURAS cobre as cinco de RPC", Object.keys(C.ASSINATURAS).sort(), Object.values(C.RPC).sort());
for (const c of publicas) {
  const nome = c.nome.slice(7);
  const a = C.ASSINATURAS[nome];
  const args = c.args.split(",").map((x) => x.trim().split(/\s+/));
  t(`SQL x contrato: argumentos de ${nome}`, args.map(([n]) => n), [...(a?.args ?? [])]);
  t(`SQL: argumentos de ${nome} são text`, args.map(([, tipo]) => tipo), (a?.args ?? []).map(() => "text"));
  t(`SQL x contrato: ${nome} devolve ${a?.devolve}`, c.devolve, a?.devolve);
}
t("contrato: corpoDaRpc monta o corpo pelos nomes",
  [C.corpoDaRpc(C.RPC.LER, "t"), C.corpoDaRpc(C.RPC.CRIAR, "c", "i")], [{ p_token: "t" }, { p_chave: "c", p_id: "i" }]);
t("SQL: a leitura é stable e as três que gravam são volatile", [
  /\bstable\b/.test(publicas.find((c) => c.nome === `public.${C.RPC.LER}`)?.resto ?? ""),
  /\bstable\b/.test(publicas.find((c) => c.nome === `public.${C.RPC.LINK_DA_FICHA}`)?.resto ?? ""),
  ...[C.RPC.CRIAR, C.RPC.TROCAR, C.RPC.REVOGAR].map((n) => /\bvolatile\b/.test(publicas.find((c) => c.nome === `public.${n}`)?.resto ?? "")),
], [true, true, true, true, true]);

/* Privilégios: cada grant tem um revoke de public, anon e authenticated ANTES dele, e quem recebe é o do contrato. */
const listaDeFuncoes = (txt) => [...txt.matchAll(/public\.(\w+)\(/g)].map((m) => m[1]);
const papeisDe = (txt) => txt.split(",").map((x) => x.trim()).sort();
const revogados = new Map();
const concedidos = new Map();
for (const m of SQL_LIMPO.matchAll(/revoke all on function ([^;]+?) from ([^;]+);/g)) {
  for (const f of listaDeFuncoes(m[1])) revogados.set(f, { papeis: papeisDe(m[2]), pos: m.index });
}
for (const m of SQL_LIMPO.matchAll(/grant execute on function ([^;]+?) to ([^;]+);/g)) {
  for (const f of listaDeFuncoes(m[1])) concedidos.set(f, { papeis: papeisDe(m[2]), pos: m.index });
}
for (const nome of Object.values(C.RPC)) {
  const r = revogados.get(nome);
  const g = concedidos.get(nome);
  t(`SQL: revoke de public, anon e authenticated em ${nome}`, r?.papeis, ["anon", "authenticated", "public"]);
  t(`SQL: o revoke vem antes do grant em ${nome}`, !!r && !!g && r.pos < g.pos, true);
  t(`SQL x contrato: grant de ${nome}`, g?.papeis, [...C.ASSINATURAS[nome].papeis].sort());
}
t("SQL: nenhum grant em tabela, esquema ou sequência", /grant\s+(?!execute on function)/i.test(SQL_LIMPO), false);
t("SQL: link_interno sem usage para ninguém", /revoke all on schema link_interno from public, anon, authenticated;/.test(SQL_LIMPO), true);
t("SQL: internas, tabelas e sequências de link_interno revogadas", [
  /revoke all on all tables in schema link_interno from public, anon, authenticated;/.test(SQL_LIMPO),
  /revoke all on all sequences in schema link_interno from public, anon, authenticated;/.test(SQL_LIMPO),
  /revoke all on all functions in schema link_interno from public, anon, authenticated;/.test(SQL_LIMPO),
], [true, true, true]);
t("SQL: RLS ligada na tabela dos links, sem política", [
  /alter table link_interno\.links enable row level security;/.test(SQL_LIMPO), /create policy/i.test(SQL_LIMPO)], [true, false]);
t("SQL: nada novo em public além das funções",
  /create (?:table|view|materialized view|sequence|schema|type)(?: if not exists)? public\b/i.test(SQL_LIMPO), false);

/* As outras regras escritas duas vezes. */
const chavesDoCheck = (SQL_LIMPO.match(/add constraint links_chave check \(chave in \(([^)]*)\)\)/) ?? [])[1];
t("SQL x contrato: o check de inventário = CHAVES_ACEITAS",
  (chavesDoCheck ?? "").split(",").map((s) => s.trim().replace(/^'|'$/g, "")).filter(Boolean), [...C.CHAVES_ACEITAS]);
const corpoPadrao = SQL_LIMPO.slice(SQL_LIMPO.indexOf("function link_interno.padrao_do_inventario"), SQL_LIMPO.indexOf("function link_interno.versao_resolvida"));
t("SQL x espelho: padrao_do_inventario = PADRAO_DO_INVENTARIO",
  Object.fromEntries([...corpoPadrao.matchAll(/when '(fm_creatures_\w+)' then '(\w+)'/g)].map((m) => [m[1], m[2]])), { ...P.PADRAO_DO_INVENTARIO });
const regexesDoSql = [...SQL_LIMPO.matchAll(/!?~ '([^']+)'/g)].map((m) => m[1]);
t("SQL x contrato: o token tem a regex do contrato em todo lugar (check e leitura)",
  [regexesDoSql.length >= 2, regexesDoSql.every((r) => r === C.REGEX_TOKEN.source)], [true, true]);
t("SQL x contrato: os códigos de recusa são os de ERROS",
  [...new Set([...SQL_LIMPO.matchAll(/raise exception '(\w+)'/g)].map((m) => m[1]))].sort(), Object.values(C.ERROS).sort());
t("SQL x contrato: a versão da resposta", Number((SQL_LIMPO.match(/'versao', (\d+)/) ?? [])[1]), C.VERSAO_CONTRATO);
t("SQL x espelho: o formato da hora", SQL_LIMPO.includes(`to_char(p at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`), true);
t("SQL x espelho: as versões aceitas",
  [...((SQL_LIMPO.match(/versao_resolvida\(p_chave, p_dados\) in \(([^)]*)\)/) ?? [])[1] ?? "").matchAll(/'"(\w+)"'::jsonb/g)].map((m) => m[1]),
  [...C.VERSOES_ACEITAS]);
const corpoLer = SQL_LIMPO.slice(SQL_LIMPO.indexOf(`function public.${C.RPC.LER}`), SQL_LIMPO.indexOf(`function public.${C.RPC.LINK_DA_FICHA}`));
t("SQL: a leitura confere a regex antes de ler qualquer tabela",
  corpoLer.indexOf("!~") > 0 && corpoLer.indexOf("!~") < corpoLer.indexOf("from link_interno.links"), true);
t("SQL: a leitura não levanta erro (recusa uniforme, D9)", /raise/.test(corpoLer), false);
t("SQL: a resposta da leitura só leva versao, atualizadoEm e ficha",
  [...(corpoLer.match(/jsonb_build_object\(([\s\S]*?)\)\s*from/) ?? [])[1]?.matchAll(/'(\w+)',/g) ?? []].map((m) => m[1]), ["versao", "atualizadoEm", "ficha"]);
t("SQL: a migração é uma transação só", [/^\s*begin;/m.test(SQL_LIMPO), /commit;\s*$/.test(SQL_LIMPO)], [true, true]);

/* Nenhum U+2014 nos arquivos da frente (etapas 0 a 4). O App.jsx e o AftyFichaG2.jsx ficam fora: trazem travessões ANTIGOS, de
   antes da frente, e a conferência deles é pelo diff (nenhuma linha nova com o caractere). */
const arquivos = [
  "../src/nuvem/link-contrato.js", "../src/nuvem/link-projecao.js", "../src/nuvem/link-leitura.js", "../src/nuvem/link-dono.js",
  "../src/nuvem/link-ui/FichaPorLink.jsx", "../src/nuvem/link-ui/CompartilharFicha.jsx", "../src/nuvem/link-ui/ficha-por-link.css",
  "../src/nuvem/link-ui/compartilhar.css", "../src/main.jsx", "../vercel.json", "../src/systems/afty/ficha/efeitos/CabecalhoG2.jsx",
  "../src/systems/afty/ficha/efeitos/useEfeitosG2.js", `../supabase/migrations/${migracoes[0]}`, "../supabase/prova-links-pglite.mjs",
  "./link-projecao-casos.json", "./t-link-projecao.mjs", "./t-link-leitura.mjs", "./t-link-dono.mjs", "./t-app-entradas.mjs",
  "../docs/fichas-por-link.md", "./playwright/link-pagina.mjs", "./playwright/link-dono.mjs",
];
t("nenhum U+2014 nos arquivos da frente", arquivos.filter((a) => ler(a).includes(TRAVESSAO)), []);

if (bad.length) {
  console.log(`FALHAS (${bad.length}):`);
  for (const b of bad) console.log("  " + b);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

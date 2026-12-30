/* A mesclagem da nuvem (src/nuvem/nuvem-sync.js), 2026-11-16.

   É a parte que pode perder ficha, então cada regra de conflito tem um caso:
   ficha nova de outro aparelho entra, ficha apagada lá sai, ficha apagada AQUI
   não volta, a mais nova vence, e o primeiro login de um aparelho une as listas
   em vez de jogar a local fora. Também confere quais chaves viajam. */

import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);

const N = new URL("../src/nuvem/", import.meta.url).href;
const C = await import(N + "nuvem-config.js");
const { _mesclar: mesclar } = await import(N + "nuvem-sync.js");

let ok = 0;
const bad = [];
const t = (nome, real, esp) => {
  if (JSON.stringify(real) === JSON.stringify(esp)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esp)}`);
};

const K = "fm_creatures_player_v1";
const f = (id, quando, extra = {}) => ({ id, updatedAt: quando, ...extra });
const linha = (id, dados, extra = {}) => ({ chave: K, id, dados, apagado: false, atualizado_em: "2026-11-10T00:00:00Z", ...extra });
const ids = (r) => JSON.parse(r.gravar[K] ?? "null")?.map((x) => x.id) ?? null;

// Quais chaves viajam.
t("criatura viaja", C.chaveDaPessoa("fm_creatures_v1"), true);
t("encontro do afty viaja", C.chaveDaPessoa("afty_encontros_v1"), true);
t("erro fica", C.chaveDaPessoa("fm_last_error_v1"), false);
t("medidor fica", C.chaveDaPessoa("fm_storage_limit_v1"), false);
t("vista fica", C.chaveDaPessoa("fm_dashboard_view_player_v1"), false);
t("sessao do supabase fica", C.chaveDaPessoa("sb-abc-auth-token"), false);
t("retrato fica", C.chaveDaPessoa("nuvem_estado_v1"), false);
t("inventario e de fichas", C.ehChaveDeFichas("fm_creatures_eradeouro_v1"), true);
t("meta nao e de fichas", C.ehChaveDeFichas("fm_creatures_meta_v1"), false);
t("sem env a nuvem dorme", C.nuvemAtiva, false);

// 2026-11-19, app do celular: preferência do aparelho termina em `_aparelho_vN` e não viaja (S-37).
t("convite do app fica no aparelho", C.chaveDaPessoa("fm_app_convite_aparelho_v1"), false);
{
  const { CHAVE_DA_MOLDURA } = await import("../src/systems/afty/encontros/vtt/telas/preferencia.js");
  t("a moldura do mapa fica no aparelho", [CHAVE_DA_MOLDURA, C.chaveDaPessoa(CHAVE_DA_MOLDURA ?? "afty_x_v1")], ["afty_mapa_moldura_aparelho_v1", false]);
}
t("qualquer _aparelho_ fica", C.chaveDaPessoa("afty_densidade_aparelho_v2"), false);
t("o inventario da Guilda segue viajando", C.chaveDaPessoa("fm_creatures_eradeouro_v1"), true);
t("aparelho no meio do nome nao conta", C.chaveDaPessoa("fm_aparelho_lista_v1"), true);
t("ehChaveDoAparelho", ["fm_x_aparelho_v1", "fm_x_v1", "", undefined].map(C.ehChaveDoAparelho), [true, false, false, false]);

// O login volta para a MESMA página com a query (a Sala Nova precisa do encontro e do grupo).
t("a query da Sala Nova vai junto",
  C.destinoDoLogin("https://fichafm.com.br/Sala/Nova?encontro=enc_1&grupo=eradeouro"),
  "https://fichafm.com.br/Sala/Nova?encontro=enc_1&grupo=eradeouro");
t("os parametros do login saem",
  C.destinoDoLogin("https://fichafm.com.br/EraDeOuro?code=abc&state=x&receber-fichas=1"),
  "https://fichafm.com.br/EraDeOuro");
t("um erro de login antigo sai, o resto fica",
  C.destinoDoLogin("https://fichafm.com.br/Player?error=access_denied&error_code=1&error_description=nao&x=1"),
  "https://fichafm.com.br/Player?x=1");
t("o hash sai", C.destinoDoLogin("https://fichafm.com.br/Afty#access_token=abc"), "https://fichafm.com.br/Afty");
t("lixo volta como veio", C.destinoDoLogin("nao e url"), "nao e url");

// Primeiro login do aparelho: a local e a da nuvem se unem.
{
  const local = { [K]: JSON.stringify([f("a", "2026-11-01")]) };
  const r = mesclar(local, [linha("b", f("b", "2026-11-02"))], [], null);
  t("primeiro login une", ids(r), ["a", "b"]);
  t("retrato tem a da nuvem", Object.keys(r.retrato.fichas[K]), ["b"]);
}

// A mais nova vence nos dois sentidos.
{
  const local = { [K]: JSON.stringify([f("a", "2026-11-05", { nome: "local" })]) };
  const r1 = mesclar(local, [linha("a", f("a", "2026-11-06", { nome: "nuvem" }))], [], null);
  t("nuvem mais nova vence", JSON.parse(r1.gravar[K])[0].nome, "nuvem");
  const r2 = mesclar(local, [linha("a", f("a", "2026-11-04", { nome: "nuvem" }))], [], null);
  t("local mais nova fica", r2.gravar[K], undefined);
}

// Apagada em outro aparelho sai, salvo se editada aqui depois.
{
  const local = { [K]: JSON.stringify([f("a", "2026-11-01"), f("b", "2026-11-20")]) };
  const linhas = [
    linha("a", null, { apagado: true, atualizado_em: "2026-11-10T00:00:00Z" }),
    linha("b", null, { apagado: true, atualizado_em: "2026-11-10T00:00:00Z" }),
  ];
  t("apagada la sai, editada depois fica", ids(mesclar(local, linhas, [], null)), ["b"]);
}

// Apagada AQUI depois do último envio não volta.
{
  const retratoAntigo = { usuario: "u", fichas: { [K]: { a: "x", b: "y" } }, chaves: {} };
  const local = { [K]: JSON.stringify([f("a", "2026-11-01")]) };
  const r = mesclar(local, [linha("a", f("a", "2026-11-01")), linha("b", f("b", "2026-11-01"))], [], retratoAntigo);
  t("apagada aqui nao volta", r.gravar[K], undefined);
}

// Chaves inteiras.
{
  const antes = mesclar({ fm_x_v1: "1" }, [], [{ chave: "fm_x_v1", valor: "1" }], null).retrato;
  const retratoAntigo = { usuario: "u", ...antes };
  const r1 = mesclar({ fm_x_v1: "1" }, [], [{ chave: "fm_x_v1", valor: "2" }], retratoAntigo);
  t("chave parada aqui recebe a da nuvem", r1.gravar.fm_x_v1, "2");
  const r2 = mesclar({ fm_x_v1: "3" }, [], [{ chave: "fm_x_v1", valor: "2" }], retratoAntigo);
  t("chave mexida aqui fica", r2.gravar.fm_x_v1, undefined);
  const r3 = mesclar({}, [], [{ chave: "fm_y_v1", valor: "9" }], null);
  t("chave so da nuvem entra", r3.gravar.fm_y_v1, "9");
  const lista = (xs) => JSON.stringify(xs.map((id) => ({ id })));
  const r4 = mesclar({ afty_encontros_v1: lista(["e1"]) }, [], [{ chave: "afty_encontros_v1", valor: lista(["e2"]) }], null);
  t("lista com id une no primeiro login", JSON.parse(r4.gravar.afty_encontros_v1).map((x) => x.id), ["e1", "e2"]);
}

// Lista vazia gravada por uma visita não joga fora a lista da nuvem.
{
  const lista = (xs) => JSON.stringify(xs.map((id) => ({ id })));
  const r = mesclar({ afty_encontros_v1: "[]" }, [], [{ chave: "afty_encontros_v1", valor: lista(["e1", "e2"]) }], null);
  t("lista vazia recebe a da nuvem", JSON.parse(r.gravar.afty_encontros_v1).map((x) => x.id), ["e1", "e2"]);
  const r2 = mesclar({ [K]: "[]" }, [linha("a", f("a", "2026-11-01"))], [], null);
  t("inventario vazio recebe a ficha", ids(r2), ["a"]);
}

// Com conta já ligada, lista mexida aqui fica como está (não ressuscita apagado).
{
  const lista = (xs) => JSON.stringify(xs.map((id) => ({ id })));
  const antes = mesclar({}, [], [{ chave: "afty_encontros_v1", valor: lista(["e1", "e2"]) }], null).retrato;
  const r = mesclar({ afty_encontros_v1: lista(["e1"]) }, [], [{ chave: "afty_encontros_v1", valor: lista(["e1", "e2", "e3"]) }], { usuario: "u", cursor: "x", ...antes });
  t("lista mexida aqui fica", r.gravar.afty_encontros_v1, undefined);
}

// Leitura incremental: o que não veio continua no retrato.
{
  const retratoAntigo = { usuario: "u", cursor: "2026-11-10T00:00:00Z", fichas: { [K]: { a: "h1" } }, chaves: { fm_x_v1: "h2" } };
  const local = { [K]: JSON.stringify([f("a", "2026-11-01")]) };
  const r = mesclar(local, [linha("b", f("b", "2026-11-11"))], [], retratoAntigo);
  t("incremental acrescenta a nova", ids(r), ["a", "b"]);
  t("incremental conserva o retrato", Object.keys(r.retrato.fichas[K]).sort(), ["a", "b"]);
  t("incremental conserva as chaves", r.retrato.chaves.fm_x_v1, "h2");
  const r2 = mesclar(local, [linha("a", null, { apagado: true, atualizado_em: "2026-11-11T00:00:00Z" })], [], retratoAntigo);
  t("incremental apaga", ids(r2), []);
  t("incremental tira do retrato", Object.keys(r2.retrato.fichas[K]), []);
}

// A trava de apagamento (2026-11-28): build sem armazém vendo o inventário vazio nunca apaga a nuvem.
{
  const { _planejarEnvio: planejar } = await import(N + "nuvem-sync.js");
  const tres = { a: "h", b: "h", c: "h" };
  const retrato = {
    fichas: { [K]: tres },
    chaves: { afty_encontros_v1: "h", "fm_builder_draft_player_v1:a": "h", "fm_builder_draft_player_v1:b": "h",
      "fm_builder_draft_player_v1:c": "h", "fm_ficha_sessao_afty_v1:a": "h" },
  };
  const apagadas = (p) => p.subirFichas.filter((l) => l.apagado).map((l) => l.id);
  const lista = (...xs) => JSON.stringify(xs.map((id) => f(id, "2026-11-10")));
  const soSessao = { "fm_ficha_sessao_afty_v1:a": "x" };

  let p = planejar({ ...soSessao }, retrato, "u", "agora");
  t("trava: lista ausente nao apaga fichas", apagadas(p), []);
  t("trava: lista ausente fica no retrato", Object.keys(p.novo.fichas[K]).sort(), ["a", "b", "c"]);
  t("trava: encontro ausente nao apaga", p.apagarChaves.includes("afty_encontros_v1"), false);
  t("trava: encontro segue no retrato", "afty_encontros_v1" in p.novo.chaves, true);
  t("trava: familia de rascunhos inteira nao apaga", p.apagarChaves, []);

  p = planejar({ [K]: "[]", ...soSessao }, retrato, "u", "agora");
  t("trava: lista [] nao apaga fichas", apagadas(p), []);

  p = planejar({ [K]: lista("a", "b"), ...soSessao, "fm_builder_draft_player_v1:a": "x", "fm_builder_draft_player_v1:b": "x" },
    retrato, "u", "agora");
  t("apagar uma ficha ainda sobe", apagadas(p), ["c"]);
  t("rascunho de uma ficha ainda sai", p.apagarChaves, ["fm_builder_draft_player_v1:c"]);
  t("o retrato esquece a apagada", Object.keys(p.novo.fichas[K]).sort(), ["a", "b"]);

  p = planejar({ [K]: lista("novo"), ...soSessao }, retrato, "u", "agora");
  t("trava: ausente e uma nova nao apaga", apagadas(p), []);
  t("trava: a nova sobe", p.subirFichas.filter((l) => !l.apagado).map((l) => l.id), ["novo"]);
  t("trava: retrato guarda antigas e a nova", Object.keys(p.novo.fichas[K]).sort(), ["a", "b", "c", "novo"]);
  const p2 = planejar({ [K]: lista("novo"), ...soSessao }, { ...retrato, fichas: p.novo.fichas }, "u", "agora");
  t("trava: a nova nao sobe de novo", p2.subirFichas.length, 0);

  p = planejar({ [K]: "[]" }, { fichas: { [K]: { a: "h", b: "h" } }, chaves: {} }, "u", "agora");
  t("lista pequena esvaziada ainda apaga", apagadas(p).sort(), ["a", "b"]);
}

/* A nuvem cheia (2026-12-23): o banco recusa a linha com 22GNC. Ela segue como não enviada (sobe quando houver espaço, e a
   leitura não passa por cima da cópia daqui), os apagamentos vão antes, e o resto do lote sobe. */
{
  const { _planejarEnvio: planejar, _subirPlano: subir } = await import(N + "nuvem-sync.js");
  const cheia = { code: "22GNC", message: "Nuvem Cheia" };
  const local = { [K]: JSON.stringify(["a", "nova", "grande"].map((id) => f(id, "2026-12-23"))), afty_encontros_v1: "x", fm_folders_v1: "igual" };
  const antes = { fichas: { [K]: { a: "velho", grande: "velhoG", sai: "h" } }, chaves: { afty_encontros_v1: "velhoE", "fm_builder_draft_v1:z": "h", "fm_builder_draft_v1:y": "h" }, cursor: "c" };
  const plano = () => planejar(local, antes, "u", "agora");
  const mandadas = [];
  const banco = (recusa) => ({
    gravar: async (tabela, linhas) => { mandadas.push([tabela, linhas.map((l) => l.id ?? l.chave)]); return linhas.some(recusa) ? cheia : null; },
    apagar: async (chaves) => { mandadas.push(["apagar", chaves]); return null; },
  });
  const p = plano();
  const nova = p.novo.fichas[K].a;
  let r = await subir(banco((l) => l.id === "grande" || l.id === "nova" || l.chave === "afty_encontros_v1"), p, antes);
  t("cheia: conta e avisa", [r.recusadas, r.cheia], [3, true]);
  t("cheia: a recusada não fica como enviada, a aceita fica", [r.novo.fichas[K], r.novo.chaves.afty_encontros_v1], [{ a: nova, grande: "velhoG" }, "velhoE"]);
  t("cheia: apaga primeiro, depois o que já está lá, a nova por último", [mandadas[0][0], mandadas[1]], ["apagar", ["fichas", ["sai", "a", "grande", "nova"]]]);
  t("cheia: o envio seguinte manda de novo só as recusadas", planejar(local, r.novo, "u", "agora").subirFichas.map((l) => l.id).sort(), ["grande", "nova"]);
  // A leitura seguinte traz a versão velha da nuvem: a daqui não é trocada nem some.
  const lida = mesclar(local, [linha("grande", f("grande", "2026-11-01"))], [], r.novo);
  t("cheia: a leitura não passa por cima da cópia daqui", JSON.parse(lida.gravar?.[K] ?? local[K]).map((x) => [x.id, x.updatedAt]).sort(), [["a", "2026-12-23"], ["grande", "2026-12-23"], ["nova", "2026-12-23"]]);
  { // O mesmo com uma chave inteira (os Encontros): a leitura traz o texto velho, e o novo daqui fica e sobe.
    const E = "afty_encontros_v1";
    const base = mesclar({ [E]: "[1]" }, [], [{ chave: E, valor: "[1]" }], null).retrato;
    const s = await subir(banco((l) => l.chave === E), planejar({ [E]: "[1,2]" }, base, "u", "agora"), base);
    const depois = mesclar({ [E]: "[1,2]", fm_nova_v1: "minha" }, [], [{ chave: E, valor: "[1]" }], s.novo);
    t("cheia: a chave recusada também não é trocada pela velha", [s.cheia, depois.gravar, planejar({ [E]: "[1,2]" }, depois.retrato, "u", "agora").subirChaves.map((l) => l.valor)], [true, {}, ["[1,2]"]]);
  }
  r = await subir(banco(() => false), plano(), antes);
  t("com espaço: nada recusado", [r.recusadas, r.cheia, Object.keys(r.novo.fichas[K]).sort()], [0, false, ["a", "grande", "nova"]]);
  const muitas = { [K]: JSON.stringify(Array.from({ length: 200 }, (_, i) => f(`n${i}`, "2026-12-23"))) };
  mandadas.length = 0;
  r = await subir(banco((l) => !l.apagado), planejar(muitas, { fichas: {}, chaves: {} }, "u", "agora"), { fichas: {}, chaves: {} });
  t("cheia: duzentas novas não viram duzentos pedidos", [mandadas.length < 60, r.recusadas, Object.keys(r.novo.fichas[K]).length], [true, 200, 0]);
  const semRede = new Error("Failed to fetch");
  let subiu = null;
  try { await subir({ gravar: async () => semRede, apagar: async () => null }, plano(), antes); } catch (e) { subiu = e.message; }
  t("a falha de rede ainda sobe para tentar em 30 s", subiu, "Failed to fetch");
}

/* A chave que este build não conhece (2026-12-07): prefixo pesado de um build mais novo, vista por um build mais velho
   numa reversão ou numa aba antiga aberta. Nunca sai da nuvem, nunca sobe, o download não escreve por cima e o cursor
   não passa pela linha dela. Os dois caminhos são os que o Codex reproduziu na função real. */
{
  const { _planejarEnvio: planejar, _cursorDaLeitura: cursorDaLeitura } = await import(N + "nuvem-sync.js");
  const V = "afty_vtt_v1:";
  const outra = { fm_x_v1: "x" };

  // Caminho 1, reversão: o armazém deixou a família só no banco e a leitura não a lista.
  const dois = { fichas: {}, chaves: { [V + "a"]: "h1", [V + "b"]: "h2", fm_x_v1: "h3" } };
  let p = planejar({ ...outra }, dois, "u", "agora", new Set([V + "a", V + "b"]));
  t("reversao: familia de 2 nao sai da nuvem", p.apagarChaves, []);
  t("reversao: o retrato guarda as duas", [p.novo.chaves[V + "a"], p.novo.chaves[V + "b"]], ["h1", "h2"]);
  t("reversao: as duas ficam de fora", [...p.deFora].sort(), [V + "a", V + "b"]);
  t("reversao: a chave conhecida ainda sobe", p.subirChaves.map((l) => l.chave), ["fm_x_v1"]);
  p = planejar({ ...outra }, dois, "u", "agora");
  t("controle: sem a nota a familia de 2 sairia", [...p.apagarChaves].sort(), [V + "a", V + "b"]);
  p = planejar({ ...outra }, { fichas: {}, chaves: { [V + "a"]: "h1" } }, "u", "agora", new Set([V + "a"]));
  t("reversao: familia de 1 nao sai da nuvem", p.apagarChaves, []);
  p = planejar({ ...outra }, dois, "u", "agora", new Set([V + "a"]));
  t("reversao: a irma sem nota fica de fora com a familia", [p.apagarChaves, [...p.deFora].sort()], [[], [V + "a", V + "b"]]);

  // Caminho 2, aba antiga: a escrita da aba nova deixou a família listada e lida como nula. Vale para qualquer tamanho.
  const tres = { fichas: {}, chaves: { [V + "a"]: "h1", [V + "b"]: "h2", [V + "c"]: "h4", fm_x_v1: "h3" } };
  const nulas = { [V + "a"]: null, [V + "b"]: null, [V + "c"]: null };
  p = planejar({ ...outra, ...nulas }, tres, "u", "agora");
  t("aba antiga: familia listada nula nao sai da nuvem", p.apagarChaves, []);
  t("aba antiga: nada da familia sobe", p.subirChaves.map((l) => l.chave), ["fm_x_v1"]);
  t("aba antiga: o retrato segue igual", [V + "a", V + "b", V + "c"].map((k) => p.novo.chaves[k]), ["h1", "h2", "h4"]);
  t("aba antiga: nada travado, tudo de fora", [p.travadas, [...p.deFora].sort()], [[], [V + "a", V + "b", V + "c"]]);
  p = planejar({ ...outra, [V + "a"]: null }, { fichas: {}, chaves: { [V + "a"]: "h1", [V + "b"]: "h2" } }, "u", "agora");
  t("aba antiga: uma nula e uma ausente, nenhuma sai", p.apagarChaves, []);
  p = planejar({ ...outra, [V + "a"]: "{}" }, { fichas: {}, chaves: { [V + "a"]: "h1", [V + "b"]: "h2" } }, "u", "agora");
  t("controle: apagar uma de verdade ainda sai", p.apagarChaves, [V + "b"]);

  // O download também deixa a chave como está.
  const T0 = "2026-12-07T05:00:00.000000+00:00";
  const T1 = "2026-12-07T05:00:01.500123+00:00";
  const T2 = "2026-12-07T05:01:00.000000+00:00";
  const base = mesclar({}, [], [{ chave: V + "a", valor: "velha", atualizado_em: T0 }], null).retrato;
  const linhas = [{ chave: V + "a", valor: "nova", atualizado_em: T1 }, { chave: "fm_y_v1", valor: "y", atualizado_em: T2 }];
  let r = mesclar({}, [], linhas, null);
  t("controle: primeiro login sem a nota grava a chave", r.gravar[V + "a"], "nova");
  r = mesclar({}, [], linhas, null, new Set([V + "a"]));
  t("primeiro login: a desconhecida nao e gravada", Object.keys(r.gravar), ["fm_y_v1"]);
  t("primeiro login: a desconhecida fica fora do retrato", V + "a" in r.retrato.chaves, false);
  r = mesclar({ [V + "a"]: null }, [], linhas, { ...base, cursor: T0 });
  t("listada nula: o retrato guarda o que sabia", r.retrato.chaves[V + "a"], base.chaves[V + "a"]);
  t("listada nula: a nuvem nao escreve por cima", V + "a" in r.gravar, false);
  r = mesclar({}, [], [{ chave: V + "z", valor: "outra", atualizado_em: T1 }], { ...base, cursor: T0 }, new Set([V + "a"]));
  t("familia de fora: a irma nova de outro aparelho nao e gravada", r.gravar, {});
  t("familia de fora: a irma nova fica fora do retrato", V + "z" in r.retrato.chaves, false);

  // O cursor para antes da linha de fora, e o build que conhece a chave a lê de novo e a baixa.
  const fora = (chave) => chave === V + "a";
  const ida = mesclar({}, [], linhas, { ...base, cursor: T0 }, new Set([V + "a"]));
  t("ida: o retrato guarda a velha", ida.retrato.chaves[V + "a"], base.chaves[V + "a"]);
  const cursor = cursorDaLeitura(T0, linhas, fora);
  t("ida: o cursor para antes da linha de fora", cursor, "2026-12-07T05:00:01.499Z");
  const desde = Date.parse(cursor) - 10000;
  const relidas = linhas.filter((l) => Date.parse(l.atualizado_em) > desde);
  t("ida: a proxima leitura traz a linha de fora", relidas.map((l) => l.chave), [V + "a", "fm_y_v1"]);
  t("ida: a releitura no build antigo fica parada", cursorDaLeitura(cursor, relidas, fora), cursor);
  const volta = mesclar({ [V + "a"]: "velha", fm_y_v1: "y" }, [], relidas, { ...ida.retrato, cursor });
  t("volta: o build que conhece a chave baixa a nova", volta.gravar[V + "a"], "nova");
  t("volta: o cursor anda", cursorDaLeitura(cursor, relidas, () => false), T2);
  t("cursor: sem linha de fora e o da mais nova", cursorDaLeitura(T0, linhas, () => false), T2);
  t("cursor: linha de fora mais nova nao recua", cursorDaLeitura(T0, [...linhas].reverse(), (c) => c === "fm_y_v1"), T1);
  t("cursor: leitura vazia guarda o antigo", cursorDaLeitura(T0, [], fora), T0);
  t("cursor: primeira leitura vazia", cursorDaLeitura(null, [], fora), new Date(0).toISOString());
}

/* O armazém desligado num aparelho já migrado (2026-12-07): as chaves pesadas moram só no IndexedDB e a leitura não as
   enxerga. Nessa abertura nada sai da nuvem por apagamento, e o resto sobe. */
{
  const { _planejarEnvio: planejar, _armazemFaltandoNoMigrado: faltando } = await import(N + "nuvem-sync.js");
  const apagadas = (p) => p.subirFichas.filter((l) => l.apagado).map((l) => l.id);
  const D = "fm_builder_draft_player_v1:";
  const dois = { fichas: { [K]: { a: "h", b: "h" } }, chaves: { [D + "a"]: "h1", fm_x_v1: "h2" } };

  let p = planejar({ [K]: "[]" }, dois, "u", "agora", new Set(), true);
  t("sem armazem: lista pequena esvaziada nao apaga", apagadas(p), []);
  t("sem armazem: o retrato guarda as duas", Object.keys(p.novo.fichas[K]).sort(), ["a", "b"]);
  t("sem armazem: a lista fica retida", p.travadas.includes(K), true);
  t("sem armazem: rascunho de familia de 1 nao sai", p.apagarChaves, []);
  t("sem armazem: o retrato guarda o rascunho", p.novo.chaves[D + "a"], "h1");
  t("sem armazem: chave de lista ausente nao sai", p.apagarChaves.includes("fm_x_v1"), false);

  p = planejar({ [K]: JSON.stringify([f("a", "2026-12-07"), f("novo", "2026-12-07")]), fm_x_v1: "mudou" }, dois, "u", "agora", new Set(), true);
  t("sem armazem: uma ficha que saiu nao apaga", apagadas(p), []);
  t("sem armazem: a ficha nova e a mudada sobem", p.subirFichas.map((l) => l.id).sort(), ["a", "novo"]);
  t("sem armazem: a chave leve mudada sobe", p.subirChaves.map((l) => l.chave), ["fm_x_v1"]);
  t("sem armazem: o retrato guarda a que saiu e a nova", Object.keys(p.novo.fichas[K]).sort(), ["a", "b", "novo"]);

  p = planejar({ [K]: "[]" }, dois, "u", "agora");
  t("controle: com o armazem ligado a lista pequena ainda apaga", apagadas(p).sort(), ["a", "b"]);
  t("controle: e o rascunho de familia de 1 ainda sai", p.apagarChaves, [D + "a"]);

  // Quem decide: a marca de migrado no localStorage e a ponte do armazém.
  const guardado = { ls: globalThis.localStorage, ponte: globalThis.__fmArmazem };
  const memoria = new Map();
  globalThis.localStorage = { getItem: (k) => (memoria.has(k) ? memoria.get(k) : null) };
  try {
    t("decide: sem a marca, apaga como sempre", faltando(), false);
    memoria.set("armazem_migrado_aparelho_v1", "1");
    delete globalThis.__fmArmazem;
    t("decide: marca sem a ponte, nao apaga", faltando(), true);
    globalThis.__fmArmazem = { ligado: () => false };
    t("decide: marca e armazem desligado, nao apaga", faltando(), true);
    globalThis.__fmArmazem = { ligado: () => true };
    t("decide: marca e armazem ligado, apaga como sempre", faltando(), false);
    globalThis.localStorage = { getItem: () => { throw new Error("sem acesso"); } };
    t("decide: localStorage que falha, nao apaga", faltando(), true);
  } finally {
    globalThis.localStorage = guardado.ls;
    if (guardado.ponte === undefined) delete globalThis.__fmArmazem; else globalThis.__fmArmazem = guardado.ponte;
  }
}

if (bad.length) {
  console.error(bad.join("\n"));
  console.error(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

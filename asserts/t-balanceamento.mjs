import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
// A entrada do servidor prepara a resolução dos módulos do catálogo no Node.
import {
  LINHAS_POR_PAGINA, MAX_BYTES, TETO_RESPOSTA, obterAmostra, obterRelatorio, receberContribuicao, servicoSupabase,
} from "../server/balanceamento.js";
import {
  CHAVE_PREFERENCIA, INTERVALO_REENVIO_MS, atualizarFichasJaEnviadas, enviarResumoDaFicha, fichasParaAtualizar,
  fichasParaIncluir, incluirFichasJaSalvas,
} from "../src/systems/afty/balanceamento/coleta.js";

const R = await import("../src/systems/afty/balanceamento/resumo.js");
const { CATEGORIAS, AUTOMATICAS, VERSAO_RESUMO, VERSAO_ACEITE_LOTE, resumirFicha, resumirFichaV1, resumoValido } = R;
const { catalogoBasicoDaFamilia } = await import("../src/systems/afty/afty-addons.js");
const { deriveAfty } = await import("../src/systems/afty/afty-derive.js");
let ok = 0;
const t = (real, esperado) => { assert.deepEqual(real, esperado); ok += 1; };
const ficha = {
  id: "id-da-ficha-local",
  name: "Nome Privado",
  notes: "Anotações Privadas",
  rulesVersion: "player",
  core: { nd: 4, origem: { id: "herdado", cla: "cla_gojo", bonusAtributos: { forca: 1 } } },
  especializacoes: [{ id: "lutador", nivel: 3 }, { id: "conjurador", nivel: 1 }, { id: "addon:classe", nivel: 6 }],
  attrMethod: "fixos",
  attributes: { forca: 14, vazamento: 18 },
  pericias: { atletismo: "mestre", "pericia-privada": "treinado" },
  feiticos: [{ tipo: "dano", nivel: 1, nome: "Feitiço Privado" }, { tipo: "dano", nivel: 1 }],
};

/* ---------- Resumo 2 numa ficha pequena ---------- */
t(VERSAO_RESUMO, 2);
t(VERSAO_ACEITE_LOTE, 2);
const resumo = resumirFicha(ficha);
t(resumoValido(resumo), true);
t(resumoValido(resumo, 2), true);
t(resumoValido(resumo, 1), false);
t(resumoValido(resumo, 3), false);
t(resumo.escolhas.especializacoes, { lutador: 3, conjurador: 1 });
t(resumirFicha({ ...ficha, especializacoes: [{ id: "lutador", nivel: 1 }] }).escolhas.especializacoes, { lutador: 4 });
t(resumo.escolhas.feiticos, { "dano/1": 2 });
t(resumo.escolhas.pericias, { atletismo: 2 });
t(resumo.atributos.base, { forca: 14 });
t(resumo.atributos.origem.forca, 1);
t(typeof resumo.addons, "boolean");
t(resumo.criados.feiticos.length, 2);
t(Object.keys(resumo.criados.feiticos[0]).sort(), ["acao", "nivel", "tipo", "trocas"]);
t(/privad|id-da-ficha|addon:classe|vazamento/i.test(JSON.stringify(resumo)), false);
t(Object.keys(CATEGORIAS.habilidades).length > 100, true);
t(resumirFicha({ ...ficha, especializacoes: [] }), null);
t(resumirFicha({ ...ficha, edicaoDeRegras: "eclesiastes" }), null);
t(resumirFicha({ ...ficha, mesa: "eradeouro" }), null);
t(resumirFicha({ ...ficha, rulesVersion: "afty" }), null);
t(resumoValido({ ...resumo, name: ficha.name }), false);
t(resumoValido({ ...resumo, escolhas: { ...resumo.escolhas, talentos: { "fora-do-catalogo": 1 } } }), false);
t(servicoSupabase({}), null);

// Catálogo: nada do Eclesiastes, nenhuma automática entre as escolhíveis, nenhum id de Addon.
const habsDoLivro = catalogoBasicoDaFamilia("habilidades");
t(habsDoLivro.filter((h) => h.edicao).some((h) => Object.hasOwn(CATEGORIAS.habilidades, h.id)), false);
t(habsDoLivro.filter((h) => h.edicao).some((h) => Object.hasOwn(AUTOMATICAS, h.id)), false);
t(Object.keys(AUTOMATICAS).some((id) => Object.hasOwn(CATEGORIAS.habilidades, id)), false);
t(Object.values(CATEGORIAS).flatMap(Object.keys).some((id) => id.includes("__")), false);

// Id de Addon e texto livre não passam na validação, em nenhum bloco.
const comAddon = (grupo, valor) => ({ ...resumo, escolhas: { ...resumo.escolhas, [grupo]: valor } });
t(resumoValido(comAddon("habilidades", { "pacote__hab_privada": 1 })), false);
t(resumoValido({ ...resumo, elegiveis: { ...resumo.elegiveis, habilidades: ["pacote__hab_privada"] } }), false);
t(resumoValido({ ...resumo, concedidas: { ...resumo.concedidas, talentos: { "pacote__tal": 1 } } }), false);
t(resumoValido({ ...resumo, automaticas: { habilidades: { "pacote__base": 1 } } }), false);
const feiticoLivre = { ...resumo.criados.feiticos[0], tipo: "Feitiço Privado" };
t(resumoValido({ ...resumo, criados: { ...resumo.criados, feiticos: [feiticoLivre] } }), false);
t(resumoValido({ ...resumo, criados: { ...resumo.criados, feiticos: [{ ...resumo.criados.feiticos[0], nome: "x" }] } }), false);
const armaLivre = { classe: null, categoria: null, grupo: null, custo: 1, critico: 20, espacos: 1, propriedades: ["Texto Privado"] };
t(resumoValido({ ...resumo, criados: { ...resumo.criados, armas: [armaLivre] } }), false);
t(resumoValido({ ...resumo, criados: { ...resumo.criados, armas: [{ ...armaLivre, propriedades: [] }] } }), true);
t(resumoValido({ ...resumo, numeros: { ...resumo.numeros, pv: 1.5 } }), false);
t(resumoValido({ ...resumo, numeros: { ...resumo.numeros, extra: 1 } }), false);
t(resumoValido({ ...resumo, marcas: { ...resumo.marcas, ajusteManual: ["texto"] } }), false);
t(resumoValido({ ...resumo, elegiveis: { ...resumo.elegiveis, talentos: ["ambidestria", "ambidestria"] } }), false);

/* ---------- Resumo 1: a aba antiga continua aceita ---------- */
const resumo1 = resumirFichaV1(ficha);
t(resumoValido(resumo1, 1), true);
t(resumoValido(resumo1, 2), false);
t(resumoValido(resumo1), false);

/* ---------- O contexto dos requisitos sai do derive escondido ---------- */
const derivado = deriveAfty(ficha);
t(typeof derivado.contextoRequisitos?.nd, "number");
t(Object.keys(derivado).includes("contextoRequisitos"), false);
t(JSON.stringify(derivado).includes("Nome Privado"), false);

/* ---------- As fichas grandes versionadas no repositório ---------- */
const ler = (caminho) => JSON.parse(readFileSync(new URL(`../${caminho}`, import.meta.url), "utf8"));
const lerExport = (caminho) => ler(caminho).creatures[0];
const doFechamento = (nome) => Object.values(ler(".audit/fechamento-funcional-g2-20261020/fichas.json").fichas)
  .find((c) => c.name === nome);
const textosLivres = (x) => {
  const saida = [];
  const visitar = (no, chave) => {
    if (typeof no === "string") {
      if (["name", "nome", "narrativa", "texto", "descricao", "notes", "anotacoes", "titulo"].includes(chave) && no.trim().length >= 5) {
        saida.push(no.trim());
      }
      return;
    }
    if (Array.isArray(no)) return no.forEach((v) => visitar(v, chave));
    if (no && typeof no === "object") for (const [k, v] of Object.entries(no)) visitar(v, k);
  };
  for (const campo of ["name", "notes", "feiticos", "armasCustom", "forjas", "dominios", "votos", "invocacoes"]) visitar(x[campo], campo === "name" ? "name" : "");
  return saida;
};
const grandes = [lerExport("previas/satoru-gojo-player.json"), doFechamento("Minamoto no Flugel (Teste G2)"),
  doFechamento("Player 30 Volumoso (Teste G2)")];
t(grandes.every((c) => c?.rulesVersion === "player"), true);
for (const grande of grandes) {
  const r = resumirFicha(grande);
  const texto = JSON.stringify(r);
  t(resumoValido(r), true);
  t(texto.length < 20 * 1024, true);
  const livres = textosLivres(grande);
  t(livres.length > 0, true);
  t(livres.includes(grande.name.trim()), true);
  t(livres.filter((s) => texto.includes(s)), []);
  // A Volumoso já pegou quase tudo de Combatente e Conjurador: sobrar nada para ela é o certo.
  t(grande === grandes[2] || r.elegiveis.habilidades.length > 50, true);
  t(r.elegiveis.habilidades.some((id) => Object.hasOwn(r.escolhas.habilidades, id)), false);
  t(r.numeros.pv > 0 && r.numeros.defesa > 0, true);
  // A cópia em repouso: a bancada ligada não muda número nenhum do resumo.
  const emCombate = { ...grande, combate: { ...grande.combate, ativo: true, brutalidade: true, condicoes: ["abalado"] } };
  t(resumirFicha(emCombate).numeros, r.numeros);
  t(resumoValido(resumirFichaV1(grande), 1), true);
}

// O pior caso: tudo do catálogo marcado e os Criados no teto. Cabe com folga no limite de 32 KB do servidor.
const gojo = lerExport("previas/satoru-gojo-player.json");
const cheia = {
  ...gojo,
  habilidades: Object.keys(CATEGORIAS.habilidades),
  talentos: Object.keys(CATEGORIAS.talentos),
  aptidoesAmaldicoadas: Object.keys(CATEGORIAS.aptidoes),
  feiticos: Array.from({ length: 80 }, (_, i) => ({ tipo: "dano", nivel: i % 6, acao: "comum", nome: `Privado ${i}` })),
  armasCustom: Array.from({ length: 40 }, (_, i) => ({ id: `armc_${i}`, nome: `Privada ${i}`, classe: "simples", custo: 1 })),
};
const resumoCheio = resumirFicha(cheia);
t(resumoValido(resumoCheio), true);
t(resumoCheio.criados.feiticos.length, 60);
t(resumoCheio.criados.armas.length, 30);
t(JSON.stringify(resumoCheio).length < 32 * 1024, true);

/* ---------- Coleta no salvamento ---------- */
const armazenamento = new Map();
const envios = [];
const opcoes = {
  ativo: true,
  obterArmazenamento: () => ({ getItem: (key) => armazenamento.get(key), setItem: (key, valor) => armazenamento.set(key, valor) }),
  enviar: async (url, req) => envios.push({ url, req }),
};
const agora = Date.now();
const salvoEm = new Date(agora).toISOString();
await enviarResumoDaFicha(ficha, salvoEm, opcoes);
t(envios.length, 0);
armazenamento.set(CHAVE_PREFERENCIA, "ativa");
await enviarResumoDaFicha({ ...ficha, especializacoes: [] }, salvoEm, opcoes);
t(envios.length, 0);
await enviarResumoDaFicha(ficha, salvoEm, opcoes);
await enviarResumoDaFicha(ficha, salvoEm, opcoes);
const [primeiro, segundo] = envios.map(({ req }) => JSON.parse(req.body));
t(primeiro.chave, segundo.chave);
t(primeiro.versao, 2);
t(envios[0].req.credentials, "omit");
t(primeiro.resumo, resumo);
// O código por ficha segue na chave da versão 1: o resumo 2 substitui na amostra a linha antiga da mesma ficha.
t(armazenamento.get("balanceamento_ficha_id-da-ficha-local_aparelho_v1"), primeiro.chave);
await enviarResumoDaFicha({ ...ficha, id: "outra-ficha" }, salvoEm, opcoes);
t(JSON.parse(envios.at(-1).req.body).chave === primeiro.chave, false);
await enviarResumoDaFicha({ ...ficha, especializacoes: [] }, salvoEm, opcoes);
t(JSON.parse(envios.at(-1).req.body).resumo, null);
await enviarResumoDaFicha(ficha, salvoEm, { ...opcoes, enviar: async () => { throw new Error("offline"); } });
// Dois salvamentos seguidos da mesma ficha mandam um resumo só, o do mais novo.
const antes = envios.length;
const depois = new Date(agora + 1000).toISOString();
await Promise.all([enviarResumoDaFicha(ficha, salvoEm, opcoes), enviarResumoDaFicha(ficha, depois, opcoes)]);
t(envios.length, antes + 1);
t(JSON.parse(envios.at(-1).req.body).salvoEm, depois);
envios.pop();
armazenamento.set(CHAVE_PREFERENCIA, "desativada");
await enviarResumoDaFicha(ficha, salvoEm, opcoes);
t(envios.length, 4);

/* ---------- Incluir Fichas Já Salvas ---------- */
const navegador = new Map();
const local = {
  getItem: (key) => navegador.get(key) ?? null, setItem: (key, valor) => navegador.set(key, valor),
  removeItem: (key) => navegador.delete(key),
};
const fichasJaSalvas = [ficha, { ...ficha, id: "segunda-ficha" }, { ...ficha, id: "outra-edicao", edicaoDeRegras: "eclesiastes" }];
// Quem já incluiu no resumo 1 vê o convite de novo: a marca antiga não conta mais.
navegador.set("balanceamento_inclusao_id-da-ficha-local_aparelho_v1", "enviada");
navegador.set("balanceamento_inclusao_segunda-ficha_aparelho_v1", "enviada");
const enviosLote = [];
const opcoesLote = {
  ativo: true, obterArmazenamento: () => local,
  enviar: async (_url, req) => {
    enviosLote.push(JSON.parse(req.body));
    return enviosLote.length === 2 ? { ok: false, status: 429 } : { ok: true, status: 204 };
  },
};
t(fichasParaIncluir(fichasJaSalvas, local).length, 2);
t(enviosLote.length, 0);
t(await incluirFichasJaSalvas(fichasJaSalvas, opcoesLote), { estado: "limite", enviadas: 1 });
t(fichasParaIncluir(fichasJaSalvas, local).map((c) => c.id), ["segunda-ficha"]);
t(navegador.get("balanceamento_inclusao_id-da-ficha-local_aparelho_v2"), "enviada");
t(navegador.has("balanceamento_inclusao_id-da-ficha-local_aparelho_v1"), false);
t([...navegador.keys()].every((k) => k === CHAVE_PREFERENCIA || /_aparelho_v\d+$/.test(k)), true);
t(await incluirFichasJaSalvas(fichasJaSalvas, opcoesLote), { estado: "concluida", enviadas: 1 });
t(enviosLote.length, 3);
t(enviosLote[1].chave, enviosLote[2].chave);
t(enviosLote[0].salvoEm, enviosLote[1].salvoEm);
t(enviosLote[0].aceiteLote, 2);
t(enviosLote[0].versao, 2);
t(Object.keys(enviosLote[0]).sort(), ["aceiteLote", "chave", "resumo", "salvoEm", "versao"]);
t(enviosLote[0].resumo, resumo);
t(navegador.has(CHAVE_PREFERENCIA), false);
t(fichasParaIncluir(fichasJaSalvas, local), []);
await enviarResumoDaFicha(ficha, salvoEm, opcoesLote);
t(enviosLote.length, 3);
navegador.set(CHAVE_PREFERENCIA, "desativada");
t(await incluirFichasJaSalvas([{ ...ficha, id: "pendente" }], opcoesLote), { estado: "interrompida", enviadas: 0 });
t(enviosLote.length, 3);

const optOutNoEnvio = {
  ...opcoesLote,
  enviar: async () => {
    navegador.set(CHAVE_PREFERENCIA, "desativada");
    return { ok: true, status: 204 };
  },
};
navegador.set(CHAVE_PREFERENCIA, "ativa");
t(await incluirFichasJaSalvas([{ ...ficha, id: "pendente" }, { ...ficha, id: "terceira" }], optOutNoEnvio),
  { estado: "interrompida", enviadas: 1 });
t(fichasParaIncluir([{ ...ficha, id: "pendente" }, { ...ficha, id: "terceira" }], local).map((c) => c.id), ["terceira"]);

/* ---------- Servidor: contribuição ---------- */
const origem = "https://fichas.invalid";
const contribuicao = (dados, origin = origem) => new Request(`${origem}/api/balanceamento/contribuicao`, {
  method: "POST", body: JSON.stringify(dados), headers: { Origin: origin, "Content-Type": "application/json" },
});
let ultimaRpc;
const banco = {
  auth: { getUser: async (token) => token === "invalido" ? { error: { status: 401 } } : { data: { user: { id: token } } } },
  rpc: async (nome, params) => { ultimaRpc = { nome, params }; return { data: { total: 0, linhas: [] } }; },
};
t((await receberContribuicao(contribuicao(primeiro), banco, agora)).status, 204);
t(ultimaRpc.nome, "balanceamento_gravar");
t(ultimaRpc.params.p_chave.length, 64);
t(ultimaRpc.params.p_resumo, { ...resumo, versao: 2 });
t((await receberContribuicao(contribuicao({ ...primeiro, aceiteLote: 2 }), banco, agora)).status, 204);
t(ultimaRpc.params.p_resumo, { ...resumo, versao: 2, aceiteLote: { versao: 2, aceitoEm: salvoEm } });
t((await receberContribuicao(contribuicao({ ...primeiro, aceiteLote: 1 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, aceiteLote: 8 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, resumo: null, aceiteLote: 2 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, resumo: null }), banco, agora)).status, 204);
t(ultimaRpc.params.p_resumo, null);
// A aba antiga: resumo 1 com o aceite 1 entra. Resumo 1 dito 2, ou resumo 2 dito 1, não.
const antigo = { versao: 1, chave: randomUUID(), salvoEm, resumo: resumo1 };
t((await receberContribuicao(contribuicao(antigo), banco, agora)).status, 204);
t(ultimaRpc.params.p_resumo, { ...resumo1, versao: 1 });
t((await receberContribuicao(contribuicao({ ...antigo, aceiteLote: 1 }), banco, agora)).status, 204);
t((await receberContribuicao(contribuicao({ ...antigo, aceiteLote: 2 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...antigo, versao: 2 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, versao: 1 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, versao: 3 }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao(primeiro, "https://outro.invalid"), banco, agora)).status, 403);
t((await receberContribuicao(contribuicao({ ...primeiro, chave: randomUUID(), resumo: { ...resumo, id: ficha.id } }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, salvoEm: "2000-01-01T00:00:00.000Z" }), banco, agora)).status, 400);
t((await receberContribuicao(contribuicao({ ...primeiro, chave: randomUUID(), resumo: resumoCheio }), banco, agora)).status, 204);

/* ---------- Servidor: relatório antigo e amostra ---------- */
const painel = (rota, token, filtros = "") => new Request(`${origem}/api/balanceamento/${rota}${filtros}`, {
  headers: token ? { Authorization: `Bearer ${token}` } : {},
});
t((await obterRelatorio(painel("relatorio"), banco, "autor")).status, 401);
t((await obterRelatorio(painel("relatorio", "invalido"), banco, "autor")).status, 401);
t((await obterRelatorio(painel("relatorio", "visitante"), banco, "autor")).status, 403);
t((await obterRelatorio(painel("relatorio", "autor", "?dias=47"), banco, "autor")).status, 400);
const resposta = await obterRelatorio(painel("relatorio", "autor", "?dias=7&nivel=4&especializacao=lutador&addons=sem"), banco, "autor");
t(resposta.status, 200);
t(resposta.headers.get("cache-control"), "private, no-store");
t(ultimaRpc.params, { p_dias: 7, p_nivel: 4, p_origem: null, p_especializacao: "lutador", p_addons: false });

t((await obterAmostra(painel("amostra"), banco, "autor", agora)).status, 401);
t((await obterAmostra(painel("amostra", "visitante"), banco, "autor", agora)).status, 403);
t((await obterAmostra(painel("amostra", "autor"), banco, null, agora)).status, 404);
t((await obterAmostra(painel("amostra", "autor", "?dias=47"), banco, "autor", agora)).status, 400);
t((await obterAmostra(painel("amostra", "autor", "?pagina=-1"), banco, "autor", agora)).status, 400);
t((await obterAmostra(painel("amostra", "autor", "?pagina=1.5"), banco, "autor", agora)).status, 400);
t((await obterAmostra(painel("amostra", "autor", "?ate=ontem"), banco, "autor", agora)).status, 400);
t((await obterAmostra(painel("amostra", "autor", "?ate=2000-01-01T00:00:00.000Z"), banco, "autor", agora)).status, 400);
const amostra = await obterAmostra(painel("amostra", "autor", "?dias=90"), banco, "autor", agora);
t(amostra.status, 200);
t(amostra.headers.get("cache-control"), "private, no-store");
t(ultimaRpc.nome, "balanceamento_amostra");
t(ultimaRpc.params, { p_dias: 90, p_ate: new Date(agora).toISOString(), p_pagina: 0, p_limite: 120 });
const corpo = await amostra.json();
t(corpo, { total: 0, linhas: [], ate: new Date(agora).toISOString(), pagina: 0, porPagina: 120 });
// Uma página no pior caso cabe na resposta de uma função da Vercel.
t(LINHAS_POR_PAGINA * MAX_BYTES + 64 * 1024 < TETO_RESPOSTA, true);
await obterAmostra(painel("amostra", "autor", `?dias=30&pagina=2&ate=${corpo.ate}`), banco, "autor", agora + 60000);
t(ultimaRpc.params, { p_dias: 30, p_ate: corpo.ate, p_pagina: 2, p_limite: 120 });
// O deploy chegou antes do SQL: a função não existe, e o painel mostra "indisponível" em vez de um erro.
const semFuncao = { ...banco, rpc: async () => ({ error: { code: "PGRST202" } }) };
const comFalha = { ...banco, rpc: async () => ({ error: { code: "57014" } }) };
const silencio = console.error;
console.error = () => {};
t((await obterAmostra(painel("amostra", "autor"), semFuncao, "autor", agora)).status, 404);
t((await obterAmostra(painel("amostra", "autor"), comFalha, "autor", agora)).status, 503);
console.error = silencio;
/* ---------- Reenvio automático das fichas já enviadas (2026-12-16) ---------- */
{
  const mapa = new Map();
  const loja = { getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => mapa.set(k, v), removeItem: (k) => mapa.delete(k) };
  const ja = { ...ficha, id: "ja-enviada" }, outra = { ...ficha, id: "ja-enviada-2" }, nova = { ...ficha, id: "nunca-enviada" };
  const lista = [ja, outra, nova, { ...ficha, id: "eclesiastes", edicaoDeRegras: "eclesiastes" }];
  mapa.set("balanceamento_ficha_ja-enviada_aparelho_v1", randomUUID());
  mapa.set("balanceamento_ficha_ja-enviada-2_aparelho_v1", randomUUID());
  mapa.set("balanceamento_ficha_eclesiastes_aparelho_v1", randomUUID());
  // Só as que já têm o código por ficha: a nunca enviada e a de outra edição ficam de fora.
  t(fichasParaAtualizar(lista, loja).map((c) => c.id), ["ja-enviada", "ja-enviada-2"]);
  const mandados = [];
  const esperas = [];
  const base = { ativo: true, obterArmazenamento: () => loja, esperar: async (ms) => { esperas.push(ms); },
    enviar: async (_url, req) => { mandados.push(req); return { ok: true, status: 204 }; } };
  // Sem a coleta ativa neste navegador, nada sai (nem com a preferência ainda não decidida).
  t(await atualizarFichasJaEnviadas(lista, base), { estado: "interrompida", enviadas: 0 });
  mapa.set(CHAVE_PREFERENCIA, "ativa");
  t(await atualizarFichasJaEnviadas(lista, { ...base, ativo: false }), { estado: "interrompida", enviadas: 0 });
  t(mandados.length, 0);
  t(await atualizarFichasJaEnviadas(lista, base), { estado: "concluida", enviadas: 2 });
  const corpos = mandados.map((m) => JSON.parse(m.body));
  // O mesmo código de antes, sem aceite de lote, no resumo atual, e sem keepalive (segundo plano).
  t(corpos.map((c) => c.chave), [mapa.get("balanceamento_ficha_ja-enviada_aparelho_v1"), mapa.get("balanceamento_ficha_ja-enviada-2_aparelho_v1")]);
  t(corpos.every((c) => c.versao === 2 && !("aceiteLote" in c) && c.resumo), true);
  t(mandados.every((m) => m.keepalive === false && m.credentials === "omit"), true);
  t(esperas, [INTERVALO_REENVIO_MS]);
  t(INTERVALO_REENVIO_MS * 60 > 60_000, true);
  // A ficha nunca enviada não ganhou código, e o convite continua oferecendo só ela.
  t(mapa.has("balanceamento_ficha_nunca-enviada_aparelho_v1"), false);
  t(fichasParaIncluir(lista, loja).map((c) => c.id), ["nunca-enviada"]);
  // Uma vez só: na visita seguinte não há o que reenviar.
  t(fichasParaAtualizar(lista, loja), []);
  t(await atualizarFichasJaEnviadas(lista, base), { estado: "concluida", enviadas: 0 });
  t(mandados.length, 2);
  // O 429 para o lote e deixa o resto para a próxima visita.
  mapa.delete("balanceamento_inclusao_ja-enviada_aparelho_v2");
  mapa.delete("balanceamento_inclusao_ja-enviada-2_aparelho_v2");
  t(await atualizarFichasJaEnviadas(lista, { ...base, enviar: async () => ({ ok: false, status: 429 }) }), { estado: "limite", enviadas: 0 });
  t(fichasParaAtualizar(lista, loja).length, 2);
  // Desligar a coleta no meio para o reenvio.
  const meio = { ...base, enviar: async (_u, req) => { mandados.push(req); mapa.set(CHAVE_PREFERENCIA, "desativada"); return { ok: true, status: 204 }; } };
  t(await atualizarFichasJaEnviadas(lista, meio), { estado: "interrompida", enviadas: 1 });
  // O que o servidor recebe do reenvio passa na validação, com o salvoEm de agora.
  mapa.set(CHAVE_PREFERENCIA, "ativa");
  const reqs = [];
  await atualizarFichasJaEnviadas(lista, { ...base, enviar: async (url, req) => { reqs.push(new Request("https://fichafm.test" + url, { ...req, headers: { ...req.headers, Origin: "https://fichafm.test" } })); return { ok: true, status: 204 }; } });
  const gravados = [];
  const bancoReenvio = { rpc: async (nome, args) => { gravados.push({ nome, args }); return { error: null }; } };
  t((await receberContribuicao(reqs[0], bancoReenvio, Date.now())).status, 204);
  t(gravados[0].args.p_chave.length, 64);
}

console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

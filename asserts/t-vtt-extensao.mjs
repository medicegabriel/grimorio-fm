/* As extensões do VTT (T-47, E-22, 2026-12-22): seção 3.10 do plano, C-12 a C-14 e a decisão D-09.

   Módulos: encontros/vtt/extensoes.js (o pacote, os eventos, a biblioteca, o que ela põe na cena e a ponte do código isolado) e
   src/nuvem/sala-extensoes.js (a loja da Sala), contra um transporte de mentira que corta como a RLS do salas.sql.

   O corte de verdade e os dois Mestres com PV descontado uma vez estão em supabase/prova-extensoes-pglite.mjs. O isolamento do
   navegador (rede, armazenamento, origem) não se prova no Node: aqui o código roda no mesmo processo, só para a ponte. */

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
};
const SRC = new URL("../src/", import.meta.url).href;
const E = SRC + "systems/afty/encontros/";
await import(SRC + "systems/afty/afty-derive.js");
const X = await import(E + "vtt/extensoes.js");
const { CONDICAO_252_PARA_AFTY } = await import(E + "vtt/automacao/ataque.js");
const { normalizarCena } = await import(E + "vtt/contrato-cena.js");
const { normalizarLance } = await import(E + "vtt/contrato-sala.js");
const { acoesRegistradas } = await import(SRC + "nuvem/sala-vtt.js");
const S = await import(SRC + "nuvem/sala-extensoes.js");
const { ehChaveDoAparelho } = await import(SRC + "nuvem/nuvem-config.js");
const { readFileSync } = await import("node:fs");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const esperar = (ms = 5) => new Promise((r) => { setTimeout(r, ms); });
const REF = X.EXTENSAO_DE_REFERENCIA;
const com = (mudar) => { const p = clone(REF); mudar(p); return p; };
const aviso = (mudar) => { const r = X.prepararExtensao(com(mudar)); return [r.ok, r.aviso ?? null, r.faltam ?? null]; };

/* ---------------------------------------------------------------- 1. o pacote e as permissões */

const ref = X.prepararExtensao(REF).extensao;
t("a referência passa, por objeto e por texto", [!!ref, X.prepararExtensao(JSON.stringify(REF)).ok], [true, true]);
t("preparar é idempotente", X.prepararExtensao(ref).extensao, ref);
t("permissão desconhecida recusa, não some", aviso((p) => p.permissoes.push("lerFichas")), [false, "Permissão Desconhecida", ["lerFichas"]]);
t("macro de evento sem ouvirEventos", aviso((p) => { p.permissoes = ["desenhar", "criarMacros"]; }), [false, "Permissão Faltando", ["ouvirEventos"]]);
t("macro sem criarMacros", aviso((p) => { p.permissoes = ["desenhar", "ouvirEventos"]; }), [false, "Permissão Faltando", ["criarMacros"]]);
t("marcador e cena sem desenhar", aviso((p) => { p.permissoes = ["criarMacros", "ouvirEventos"]; }), [false, "Permissão Faltando", ["desenhar"]]);
t("macro inválida recusa o pacote", aviso((p) => { p.conteudo.mestre.macros[0].passos = [{ inventado: {} }]; }).slice(0, 2), [false, "Conteúdo Inválido"]);
t("marcador repetido recusa", aviso((p) => { p.conteudo.publico.marcadores.push({ id: "caido", nome: "Outro" }); }).slice(0, 2), [false, "Conteúdo Inválido"]);
t("soMarcados de macro que não existe", aviso((p) => { p.conteudo.mestre.soMarcados = ["outra"]; }).slice(0, 2), [false, "Conteúdo Inválido"]);
t("código que não é texto", aviso((p) => { p.conteudo.mestre.codigo = { a: 1 }; }).slice(0, 2), [false, "Conteúdo Inválido"]);
t("id com ponto", aviso((p) => { p.id = "a.b"; }).slice(0, 2), [false, "Extensão Inválida"]);
t("texto que não é JSON, vazio e nulo", ["{", "", null, []].map((x) => X.prepararExtensao(x).aviso), Array(4).fill("Extensão Inválida"));
t("código acima do teto", aviso((p) => { p.conteudo.mestre.codigo = "x".repeat(X.CODIGO_MAX + 1); }).slice(0, 2), [false, "Extensão Grande Demais"]);
t("__proto__ do arquivo não passa", Object.keys(X.prepararExtensao(JSON.stringify(REF).replace('"nome"', '"__proto__":{"a":1},"nome"')).extensao).includes("__proto__"), false);
t("campo desconhecido de terceiro não passa", "extra" in X.prepararExtensao({ ...clone(REF), extra: 1 }).extensao, false);

/* As três partes: o que o jogador lê não traz macro, código, marca nem cena modelo. */
const comCodigo = X.prepararExtensao(com((p) => { p.conteudo.mestre.codigo = "SEGREDO_DO_CODIGO"; })).extensao;
const partes = X.paraASala(comCodigo, { queimando: ["c_oculto"] });
const lidoPeloJogador = JSON.stringify([partes.manifesto, partes.publico]);
t("o manifesto só tem o que é dele", Object.keys(partes.manifesto), ["id", "nome", "versao", "autor", "permissoes"]);
t("o público não leva macro, código, marcado nem cena", ["Queimando", "SEGREDO", "c_oculto", "Tocha", "cenas"].filter((x) => lidoPeloJogador.includes(x)), []);
t("o do Mestre leva os quatro", [partes.mestre.macros.length, partes.mestre.codigo, partes.mestre.marcados, partes.mestre.cenas.length], [1, "SEGREDO_DO_CODIGO", { queimando: ["c_oculto"] }, 1]);
const linha = { extensao_id: ref.id, manifesto: partes.manifesto, conteudo_publico: partes.publico, ativa: true };
const { ativa: ligada, marcados, ...volta } = X.extensaoDaSala(linha, partes.mestre);
t("a ida e a volta pelo banco dão o mesmo pacote", [ligada, marcados, volta], [true, { queimando: ["c_oculto"] }, comCodigo]);
t("linha adulterada com permissão a menos não vale", X.extensaoDaSala({ ...linha, manifesto: { ...partes.manifesto, permissoes: [] } }, partes.mestre), null);
t("o jogador monta sem macro", X.extensaoDaSala(linha).conteudo.mestre.macros, []);

/* ---------------------------------------------------------------- 2. a referência */

const nomes = new Set([...Object.keys(CONDICAO_252_PARA_AFTY), ...Object.values(CONDICAO_252_PARA_AFTY)].map((c) => (typeof c === "string" ? c : c?.nome)));
t("cada marcador da referência é condição de um dos livros", ref.conteudo.publico.marcadores.map((m) => m.nome).filter((n) => !nomes.has(n)), []);
t("a tocha é a luz da cena modelo", X.luzesDaExtensao(ref).map((l) => [l.id, l.nome, l.luz.raioClaroM, l.luz.raioPenumbraM]), [["tocha:tocha", "Tocha", 6, 12]]);

/* ---------------------------------------------------------------- 3. a biblioteca */

const armazem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const bib = X.criarBiblioteca(armazem());
t("instala, troca pelo mesmo id e remove", [bib.instalar(REF).ok, bib.instalar({ ...clone(REF), versao: "1.1.0" }).ok, bib.ler().map((x) => x.versao), bib.remover(ref.id).ok, bib.ler()], [true, true, ["1.1.0"], true, []]);
for (let i = 0; i < X.EXTENSOES_MAX; i += 1) bib.instalar({ ...clone(REF), id: `e${i}` });
t("o teto da biblioteca", [bib.ler().length, bib.instalar({ ...clone(REF), id: "mais" }).aviso, bib.instalar({ ...clone(REF), id: "e0" }).ok], [X.EXTENSOES_MAX, "Limite de Extensões", true]);
t("a recusada não entra", bib.instalar({ id: "x" }).ok, false);
t("aparelho sem espaço avisa", X.criarBiblioteca({ getItem: () => null, setItem: () => { throw new Error("QuotaExceeded"); } }).instalar(REF), { ok: false, aviso: "Sem Espaço no Aparelho" });
t("guardado estragado lê vazio", X.criarBiblioteca({ getItem: () => "{", setItem() {} }).ler(), []);
t("a nuvem pessoal não sobe a biblioteca", ehChaveDoAparelho(X.CHAVE_DA_BIBLIOTECA), true);

/* ---------------------------------------------------------------- 4. os eventos do lance da Sala */

const lance = (op, antes, eventos) => normalizarLance({ opId: op, esperado: { versao: 3, ...antes }, documento: {}, sessoes: [], eventos });
const virada = lance("op1", { status: "ativo", rodada: 2, ativoId: "c_a" }, [
  { tipo: "rodada", dados: { rodada: 3 } }, { tipo: "turno", dados: { rodada: 3, combatente: "c_b" } },
]);
t("a virada: nova rodada, fim de quem saiu e início de quem entrou, com o id do banco",
  X.eventosParaMacro(virada).map((e) => [e.tipo, e.id, e.dados.combatente ?? null, e.dados.rodada]),
  [["novaRodada", "op1:rodada:0", null, 3], ["fimDoTurno", "op1:turno:1", "c_a", 2], ["inicioDoTurno", "op1:turno:1", "c_b", 3]]);
t("o Começar não encerra o turno de ninguém", X.eventosParaMacro(lance("op2", { status: "planejando", rodada: 1, ativoId: null }, [
  { tipo: "comecar", dados: { rodada: 1 } }, { tipo: "turno", dados: { rodada: 1, combatente: "c_a" } },
])).map((e) => e.tipo), ["comecar", "inicioDoTurno"]);
t("o lance que já traz fimDoTurno vale como está", X.eventosParaMacro(lance("op3", { status: "ativo", rodada: 1, ativoId: "c_a" }, [
  { tipo: "turno", dados: { rodada: 1, combatente: "c_b" } }, { tipo: "fimDoTurno", dados: { combatente: "c_a", rodada: 1 } },
])).map((e) => [e.tipo, e.id]), [["turno", "op3:turno:0"], ["fimDoTurno", "op3:fimDoTurno:1"]]);
/* A mesma tradução serve às macros do próprio Encontro (`eventosDaSala`, sala-macros.js), que na Sala não reagiam ao turno. */
const { eventosDaSala } = await import("../src/nuvem/sala-macros.js");
const macroDe = (gatilho) => ({ id: `m_${gatilho}`, nome: gatilho, versao: 1, gatilho, passos: [{ registrar: { texto: "x" } }] });
const chamadas = [];
const doEncontro = (extra = {}) => ({ id: "enc1", macros: { eventos: true, lista: ["fimDoTurno", "inicioDoTurno", "novaRodada", "manual"].map(macroDe), execucoes: [], ...extra } });
const rodarEventos = (enc) => { chamadas.length = 0; eventosDaSala(virada, enc, { conta: "a", papel: "mestre" }, { macro: (a) => chamadas.push(a) }); return chamadas.map((a) => [a.macro.gatilho, a.executor ?? null]); };
const esperados = X.eventosParaMacro(virada).filter((e) => ["fimDoTurno", "inicioDoTurno", "novaRodada"].includes(e.tipo)).map((e) => [e.tipo, e.dados.combatente ?? null]);
t("a macro do Encontro reage ao fim e ao início do turno na Sala, uma vez cada", [rodarEventos(doEncontro()), esperados.some(([x]) => x === "fimDoTurno")], [esperados, true]);
const jaFeita = `${chamadas[0].origem}#${chamadas[0].macro.id}@1`;
t("a execução já guardada não dispara de novo, e com os eventos desligados nada dispara", [
  rodarEventos(doEncontro({ execucoes: [{ idExecucao: jaFeita, passos: [] }] })).length, rodarEventos(doEncontro({ eventos: false })).length], [esperados.length - 1, 0]);
t("lance sem evento e nulo", [X.eventosParaMacro(lance("op4", { status: "ativo", rodada: 1, ativoId: "c_a" }, [])), X.eventosParaMacro(null)], [[], []]);

const naSala = (mudar = {}) => ({ ...ref, ativa: true, marcados: { queimando: ["c_a"] }, ...mudar });
const disparos = (x) => X.disparosDasExtensoes(X.eventosParaMacro(virada), [x]).map((d) => [d.macro.id, d.origem, d.combatente]);
t("dispara uma vez, para quem encerrou o turno", disparos(naSala()), [["luzes_e_condicoes.queimando", "op1:turno:1", "c_a"]]);
t("quem não está marcado não queima", disparos(naSala({ marcados: { queimando: ["c_b"] } })), []);
t("desativada não dispara", disparos(naSala({ ativa: false })), []);
t("sem ouvirEventos ou sem criarMacros não dispara", [["criarMacros"], ["ouvirEventos"]].map((permissoes) => disparos(naSala({ permissoes }))), [[], []]);
t("duas extensões com a mesma macro dão origens de execução diferentes",
  new Set(X.disparosDasExtensoes(X.eventosParaMacro(virada), [naSala(), naSala({ id: "outra" })]).map((d) => `${d.origem}#${d.macro.id}@${d.macro.versao}`)).size, 2);

/* ---------------------------------------------------------------- 5. a cena */

const cena0 = normalizarCena({ id: "cena", largura: 1000, altura: 800, pisos: [{ id: "p1", ordem: 0, luzes: [{ id: "minha", x: 1, y: 1, raioClaroM: 3, raioPenumbraM: 3 }] }, { id: "p2", ordem: 1 }],
  desenhos: [{ id: "meu", forma: "linha", pontos: [[0, 0], [9, 9]] }] });
const luzArgs = { extensaoId: ref.id, modelo: X.luzesDaExtensao(ref)[0], pisoId: "p1", token: "c_a" };
const comLuz = X.alternarLuz(cena0, luzArgs);
t("a luz entra presa ao token e é válida para o contrato", [comLuz.pisos[0].luzes.map((l) => l.presaA), normalizarCena(comLuz)], [[null, "c_a"], comLuz]);
t("a luz sai no segundo toque", X.alternarLuz(comLuz, luzArgs), cena0);
t("a luz sai mesmo com o token em outro piso", X.alternarLuz(comLuz, { ...luzArgs, pisoId: "p2" }), cena0);
const comDes = X.comDesenhos(comLuz, { extensaoId: ref.id, pisoId: "p1", posicaoDe: (id) => (id === "c_a" ? { x: 100, y: 50 } : null), formas: [
  { forma: "circulo", cor: "#ff0000", pontos: [[0, 0], [10, 0]], token: "c_a", camada: "publica", publico: "todos" },
  { forma: "linha", pontos: [[0, 0], [1, 1]], token: "c_oculto" }, null, { forma: "linha", pontos: [["x", NaN]] },
] });
t("o desenho se prende ao token, fica na camada do Mestre, e o inválido sai",
  comDes.desenhos.slice(1).map((d) => [d.camada, d.publico, d.pontos]), [["mestre", "mestre", [[100, 50], [110, 50]]]]);
t("desenhar de novo troca, e vazio limpa", [X.comDesenhos(comDes, { extensaoId: ref.id, pisoId: "p1", formas: [] }).desenhos.length,
  X.comDesenhos(cena0, { extensaoId: ref.id, pisoId: "p1", formas: Array(500).fill({ forma: "linha", pontos: [[0, 0], [1, 1]] }) }).desenhos.length], [1, 1 + X.DESENHOS_MAX]);
t("desativar não deixa resto e não toca no que é do Mestre", X.semRestoDaExtensao(comDes, ref.id), cena0);
t("limpar a cena sem resto devolve a mesma", X.semRestoDaExtensao(cena0, ref.id) === cena0, true);
t("uma extensão não limpa a outra", X.semRestoDaExtensao(comDes, "luzes") === comDes, true);

const delegado = { c_a: { rotulo: "Delegado", nome: "Rui", intervencao: false }, c_b: { rotulo: "Delegado", intervencao: true } };
t("a marca do token: a Condição que a extensão conhece, a macro marcada, e a da delegação continua",
  Object.entries(X.marcasDasExtensoes([{ ...ref, ativa: true, marcados: { queimando: ["c_c"] } }], { c_a: ["caido", "Inventada"], c_b: ["Cego"], c_d: [] }, delegado)).map(([id, m]) => [id, m.rotulo, m.intervencao]),
  [["c_a", "Delegado, Caído", false], ["c_b", "Intervenção, Cego", false], ["c_c", "Queimando", false]]);
t("as condições saem do derivado do Mestre e da linha que o jogador lê", [
  X.condicoesDosResumos({ a: { condicoes: ["Cego"] }, b: { condicoes: [] } }),
  X.condicoesDosResumos({ a: { combatente: "a", nome: "Lobo", publico: { condicoes: ["Cego"] } }, b: { publico: {} }, c: {} }),
  X.condicoesDosResumos(null),
], [{ a: ["Cego"] }, { a: ["Cego"] }, {}]);
t("desativada não marca nada, e a marca fica a mesma", X.marcasDasExtensoes([{ ...ref, ativa: false, marcados: {} }], { c_a: ["Caído"] }, delegado) === delegado, true);

/* ---------------------------------------------------------------- 6. o corte público do código */

const mesa = { rodada: 3, ativoId: "c_oculto", combatentes: [
  { id: "c_a", tipo: "personagem", nome: "Lia", dono: "conta-da-lia", ficha: { segredo: 1 }, flags: { lado: "jogador" } },
  { id: "c_b", tipo: "criatura", nome: "Lobo", visao: "barra", flags: { lado: "inimigo" } },
  { id: "c_oculto", tipo: "criatura", nome: "Assassino", visao: "oculta" }, { id: "c_sem", tipo: "criatura", nome: "SemVisao" },
] };
const publica = JSON.stringify(X.mesaPublica(mesa, { ...cena0, nome: "Covil Secreto" }));
t("a Oculta e a sem visão escrita não aparecem, nem na vez", [["Assassino", "c_oculto", "SemVisao", "Covil", "conta-da-lia", "segredo"].filter((x) => publica.includes(x)), X.mesaPublica(mesa).vez], [[], null]);
t("a mesa pública", X.mesaPublica(mesa).combatentes, [{ id: "c_a", nome: "Lia", lado: "jogador" }, { id: "c_b", nome: "Lobo", lado: "inimigo" }]);
t("evento da Oculta não sai", [X.eventoPublico({ tipo: "fimDoTurno", dados: { combatente: "c_oculto" } }, mesa), X.eventoPublico({ tipo: "fimDoTurno", dados: { combatente: "c_b", rodada: 3 } }, mesa)],
  [null, { tipo: "fimDoTurno", rodada: 3, combatente: { id: "c_b", nome: "Lobo", lado: "inimigo" } }]);

/* ---------------------------------------------------------------- 7. a ponte do código (a mesma do navegador, sem o iframe) */

/* Roda o prelúdio e o código com um `self` falso, no lugar do Worker. */
const montarFalso = (codigo, porta) => {
  const self = {};
  new Function("self", `${codigo}`)(self);
  porta.unref?.();
  self.onmessage({ ports: [porta] });
  return () => { montarFalso.tirados += 1; };
};
montarFalso.tirados = 0;
const saidas = [];
globalThis.anotar = (x) => saidas.push(x);
const pedidos = [];
const isolado = X.criarIsolado({
  codigo: `
    const g = self.grimorio;
    g.lerCena().then((v) => anotar(["leu", v]));
    g.desenhar([]).then(() => anotar("desenhou"), (e) => anotar(["erro", e.message]));
    g.ouvir("fimDoTurno", (e) => { anotar(["ouviu", e.combatente.id]); g.executarMacro("m", { evento: e }).catch((x) => anotar(["erro", x.message])); });
  `,
  permissoes: ["lerCena", "ouvirEventos"], atender: (metodo, args) => { pedidos.push(metodo); return { metodo, args }; }, montar: montarFalso,
});
await esperar();
isolado.emitir({ tipo: "fimDoTurno", combatente: { id: "c_b" } }, "r1");
isolado.emitir({ tipo: "novaRodada", combatente: null }, "r2");
await esperar();
t("a permissão é conferida a cada chamada, e só o evento pedido chega", saidas,
  [["leu", { metodo: "lerCena", args: {} }], ["erro", "Permissão Faltando"], ["ouviu", "c_b"], ["erro", "Permissão Faltando"]]);
t("o que faltou permissão nem chega ao site", pedidos, ["lerCena"]);
isolado.revogar();
isolado.revogar();
isolado.emitir({ tipo: "fimDoTurno", combatente: { id: "c_b" } }, "r3");
await esperar();
t("revogar: nada mais entra, e o iframe sai uma vez", [saidas.length, isolado.vivo(), montarFalso.tirados], [4, false, 1]);

let soltar;
const respostas = [];
globalThis.anotar = (x) => respostas.push(x);
const emVoo = X.criarIsolado({ codigo: "self.grimorio.lerCena().then(anotar);", permissoes: ["lerCena"], atender: () => new Promise((r) => { soltar = r; }), montar: montarFalso });
await esperar();
emVoo.revogar();
soltar("tarde");
await esperar();
t("a resposta em voo não chega depois de revogar", respostas, []);

let interrompido = null;
const cheio = X.criarIsolado({ codigo: "for (let i = 0; i < 5000; i += 1) self.grimorio.lerCena();", permissoes: ["lerCena"], atender: () => 1, aoInterromper: (a) => { interrompido = a; }, montar: montarFalso, agora: () => 1000 });
await esperar(30);
t("quem inunda a ponte é interrompido", [interrompido, cheio.vivo()], ["Extensão Interrompida", false]);
let crua;
const cru = X.criarIsolado({ codigo: "", permissoes: [], atender: () => "nunca", montar: (_c, porta) => { crua = porta; return () => {}; } });
const recebido = [];
crua.onmessage = ({ data }) => recebido.push(data);
for (const m of [null, "texto", { n: 1, metodo: "constructor" }, { n: 2, metodo: "__proto__" }, { n: 3, metodo: "rpc", args: 5 }]) crua.postMessage(m);
await esperar();
t("a mensagem crua fora da tabela só recebe erro", recebido.map((m) => m.erro), Array(5).fill("Ação Desconhecida"));
cru.revogar();
crua.close();
/* O iframe de verdade, num documento de mentira que fotografa o que valia na hora de entrar na página: o `sandbox` posto depois
   não vale para o documento que já carregou, e a CSP só vale se vier antes do script. */
const noDom = [];
const enviados = [];
const docFalso = {
  createElement: (tag) => {
    const el = {
      tag, atributos: {}, style: {}, setAttribute(k, v) { this.atributos[k] = String(v); }, addEventListener(_t, fn) { this.aoCarregar = fn; },
      contentWindow: { postMessage: (...a) => enviados.push(a) }, remove() { noDom.splice(noDom.indexOf(this), 1); },
    };
    return el;
  },
  body: { append(el) { el.aoEntrar = { sandbox: el.atributos.sandbox ?? null, srcdoc: el.srcdoc ?? "", src: el.src ?? el.atributos.src ?? null }; noDom.push(el); } },
};
const tirar = X.montarNoIframe("CODIGO_DE_FORA", "porta", docFalso);
const { sandbox, srcdoc, src } = noDom[0].aoEntrar;
const politica = /^<!doctype html><meta http-equiv="Content-Security-Policy" content="([^"]*)"><script>/.exec(srcdoc)?.[1] ?? "";
const regras = Object.fromEntries(politica.split(";").map((r) => r.trim().split(/\s+/)).map(([nome, ...fontes]) => [nome, fontes.join(" ")]));
t("o iframe entra na página só com allow-scripts, sem endereço", [noDom[0].tag, sandbox, src], ["iframe", "allow-scripts", null]);
t("a CSP está no documento, antes do script, e nega tudo menos o próprio código", regras, {
  "default-src": "'none'", "script-src": "'unsafe-inline' blob:", "worker-src": "blob:", "connect-src": "'none'", "base-uri": "'none'", "form-action": "'none'",
});
noDom[0].aoCarregar();
t("o código vai por mensagem com a porta, nunca dentro do documento", [srcdoc.includes("CODIGO_DE_FORA"), enviados], [false, [["CODIGO_DE_FORA", "*", ["porta"]]]]);
tirar();
t("e o iframe sai da página", noDom.length, 0);

/* ---------------------------------------------------------------- 8. a loja da Sala, com um banco de mentira */

function banco() {
  const linhas = new Map();
  const ouvintes = new Set();
  const b = { linhas, chamadas: [], cair: null };
  b.transporte = (papel) => ({
    async rpc(nome, a) {
      b.chamadas.push(nome);
      if (b.cair === nome) throw Object.assign(new Error("x"), { rede: true });
      if (nome === "emitir") { for (const fn of ouvintes) fn(a.p_evento, {}); return {}; }
      if (papel !== "mestre") throw Object.assign(new Error("Sem Permissão"), { codigo: "Sem Permissão" });
      if (nome === "ativar_extensao") linhas.set(a.p_extensao_id, { manifesto: clone(a.p_manifesto), publico: clone(a.p_conteudo_publico), mestre: clone(a.p_conteudo_mestre), ativa: true });
      if (nome === "desativar_extensao") linhas.get(a.p_extensao_id).ativa = false;
      return {};
    },
    async ler(tabela) {
      if (b.cair === tabela) throw Object.assign(new Error("x"), { rede: true });
      if (tabela === "salas") return [{ id: "s", epoca_todos: 1 }];
      if (tabela === "sala_cenas") return [{ cena_id: "cena" }, { cena_id: "outra" }];
      const vistas = [...linhas].filter(([, l]) => papel === "mestre" || l.ativa);
      if (tabela === "sala_extensoes_mestre") return papel === "mestre" ? vistas.map(([id, l]) => ({ extensao: id, conteudo_mestre: clone(l.mestre) })) : [];
      return vistas.map(([id, l]) => ({ id, extensao_id: id, manifesto: clone(l.manifesto), conteudo_publico: clone(l.publico), ativa: l.ativa }));
    },
    async ouvirEventos(_t, _e, fn) { ouvintes.add(fn); return () => ouvintes.delete(fn); },
  });
  return b;
}
const semRelogio = { aCada: () => () => {} };
function aparelhoDoMestre(b) {
  const ap = { cenas: { cena: cena0, outra: { ...cena0, id: "outra" } }, macros: [], isolados: [], mesa: clone(mesa) };
  ap.mesa.id = "enc";
  const mapa = {
    fonteVtt: { ler: () => ({ cenaAtiva: "cena", tokens: { c_a: { cenaId: "cena", piso: "p1", x: 5, y: 5 }, c_oculto: { cenaId: "cena", piso: "p1", x: 7, y: 7 } } }) },
    lojaDeCenas: { lerCena: (id) => ap.cenas[id] ?? null, editar: (id, passo) => { ap.cenas[id] = passo(ap.cenas[id]); return { ok: true }; } },
  };
  ap.ext = S.criarExtensoesDaSala({
    salaId: "s", papel: "mestre", transporte: b.transporte("mestre"), mapa, encontro: () => ap.mesa, relogio: semRelogio,
    acoes: () => ({ macro: (a) => { ap.macros.push(a); return { ok: true, avisos: ap.avisos ?? [] }; } }),
    isolar: (cfg) => { const i = { cfg, vivo: true, eventos: [], revogar() { i.vivo = false; }, emitir: (e, r) => i.eventos.push([e, r]) }; ap.isolados.push(i); return i; },
  });
  return ap;
}
t("as duas ações entram pelo registro da T-32", acoesRegistradas().filter((a) => a.endsWith("Extensao")), ["ativarExtensao", "desativarExtensao"]);
const b = banco();
const A1 = aparelhoDoMestre(b);
const A2 = aparelhoDoMestre(b);
const J = S.criarExtensoesDaSala({ salaId: "s", papel: "jogador", transporte: b.transporte("jogador"), relogio: semRelogio });
await Promise.all([A1.ext.pronto, A2.ext.pronto, J.pronto]);
t("ativar recusa o pacote sem permissão, sem chamar o banco", [(await A1.ext.ativar({ ...clone(REF), permissoes: [] })).aviso, b.chamadas], ["Permissão Faltando", []]);
const pacote = com((p) => { p.permissoes.push("lerCena"); p.conteudo.mestre.codigo = "SEGREDO_DO_CODIGO"; });
t("ativar", (await A1.ext.ativar(pacote)).ok, true);
await esperar();
t("o outro Mestre e o jogador recebem", [A2.ext.ler().extensoes.length, J.ler().extensoes.length], [1, 1]);
t("o jogador recebe só o público", ["queimando", "SEGREDO", "Tocha"].filter((x) => JSON.stringify(J.ler().extensoes).includes(x)), []);
t("o código liga nos aparelhos dos Mestres e em nenhum outro", [A1.isolados.length, A2.isolados.length], [1, 1]);
await A1.ext.marcar(ref.id, "queimando", "c_a");
await esperar();
await A2.ext.marcar(ref.id, "queimando", "c_b");
t("os dois Mestres marcam sem apagar um ao outro", A2.ext.ler().extensoes[0].marcados, { queimando: ["c_a", "c_b"] });
t("ativar de novo guarda as marcas", [(await A1.ext.ativar({ ...pacote, versao: "1.0.1" })).ok, A1.ext.ler().extensoes[0].marcados.queimando.length], [true, 2]);
t("versão nova troca o código que roda", A1.isolados.map((i) => i.vivo), [false, true]);
t("macro que não é de marcar", (await A1.ext.marcar(ref.id, "outra", "c_a")).aviso, "Macro Ausente");

const jaGravada = lance("op9", { status: "ativo", rodada: 3, ativoId: "c_a" }, [{ tipo: "turno", dados: { rodada: 3, combatente: "c_oculto" } }]);
await A1.ext.aoLance(jaGravada, A1.mesa);
t("quem gravou o lance executa, uma vez, no combatente que encerrou", [A1.macros.map((m) => [m.macro.id, m.origem, m.executor, m.contexto]), A2.macros.length],
  [[["luzes_e_condicoes.queimando", "op9:turno:0", "c_a", { token: "c_a", alvos: ["c_a"] }]], 0]);
await A1.ext.aoLance(jaGravada, A1.mesa);
t("duas ações num lance só não despacham duas vezes", A1.macros.length, 1);
const vivo = A1.isolados.at(-1);
A1.avisos = ["Tipo de Dano Desconhecido"];
await A1.ext.executar(ref.id, "queimando", { alvos: ["c_b"] });
t("a macro pelo clique não leva origem, e o passo que não valeu vira aviso", [A1.macros.at(-1).origem, A1.macros.at(-1).contexto, A1.ext.ler().aviso], [null, { alvos: ["c_b"] }, "Tipo de Dano Desconhecido"]);
A1.avisos = [];
A1.macros.pop();
A1.ext.limparAviso();
t("o código recebe o fim da Lia e não o início da Oculta", vivo.eventos.map(([e]) => [e.tipo, e.combatente.id]), [["fimDoTurno", "c_a"]]);
await A1.ext.aoLance(lance("op10", { status: "ativo", rodada: 3, ativoId: "sumiu" }, [{ tipo: "turno", dados: { rodada: 3, combatente: "c_b" } }]), A1.mesa);
t("quem saiu da mesa não recebe macro", A1.macros.length, 1);
t("lance sem evento não lê nada", (await A1.ext.aoLance(lance("op11", { status: "ativo", rodada: 3, ativoId: "c_a" }, []), A1.mesa)) ?? null, null);

/* O que o código pede. */
const pede = (metodo, args = {}) => { try { return vivo.cfg.atender(metodo, args); } catch (e) { return e.message; } };
const refDoFim = vivo.eventos[0][1];
t("lerCena dá a mesa pública", JSON.stringify(pede("lerCena")).includes("Assassino"), false);
t("macro do código sem evento, com evento inventado ou macro que não é dela", [pede("executarMacro", { macro: "queimando" }), pede("executarMacro", { macro: "queimando", evento: "op9:turno:0" }), pede("executarMacro", { macro: "x", evento: refDoFim })], Array(3).fill("Macro Ausente"));
await pede("executarMacro", { macro: "queimando", evento: refDoFim, alvos: ["c_b", "c_oculto"] });
t("macro do código: a origem do banco, e a Oculta fora dos alvos", [A1.macros.at(-1).origem, A1.macros.at(-1).contexto.alvos], ["op9:turno:0", ["c_b"]]);
pede("desenhar", { formas: [{ forma: "circulo", pontos: [[0, 0], [1, 0]], token: "c_a" }, { forma: "circulo", pontos: [[0, 0], [1, 0]], token: "c_oculto" }] });
t("o desenho do código não alcança a Oculta", A1.cenas.cena.desenhos.length, 2);
A1.ext.luz(ref.id, "tocha:tocha", "c_a");
t("a tocha na cena", A1.cenas.cena.pisos[0].luzes.length, 2);
A1.cenas.outra = { ...comLuz, id: "outra" }; // a luz que ficou para trás quando o token mudou de cena

/* Desativar. */
b.cair = "desativar_extensao";
t("a rede caiu ao desativar: segue ativa e o código volta", [(await A1.ext.desativar(ref.id)).aviso, A1.ext.ler().extensoes[0].ativa, A1.isolados.at(-1).vivo], ["Sem Conexão com a Sala", true, true]);
b.cair = null;
t("desativar", (await A2.ext.desativar(ref.id)).ok, true);
await esperar();
t("o código cai nos dois aparelhos", [A1, A2].map((a) => a.isolados.some((i) => i.vivo)), [false, false]);
t("nenhuma cena da Sala fica com resto", [A1.cenas.cena, A1.cenas.outra], [cena0, { ...cena0, id: "outra" }]);
t("o jogador deixa de receber", J.ler().extensoes, []);
t("o que o código velho pedir é recusado", pede("lerCena"), "Encontro Indisponível");
const quantas = A1.macros.length;
await A1.ext.aoLance(lance("op12", { status: "ativo", rodada: 4, ativoId: "c_a" }, [{ tipo: "turno", dados: { rodada: 4, combatente: "c_b" } }]), A1.mesa);
t("desativada não reage", A1.macros.length, quantas);
t("marcar não reativa a extensão que o outro desativou", [(await A1.ext.marcar(ref.id, "queimando", "c_a")).ok, b.linhas.get(ref.id).ativa], [false, false]);

/* A lista é relida antes de executar, mesmo sem o aviso ter chegado. */
await A1.ext.ativar(pacote);
b.linhas.get(ref.id).ativa = false;
await A1.ext.aoLance(lance("op13", { status: "ativo", rodada: 4, ativoId: "c_a" }, [{ tipo: "turno", dados: { rodada: 4, combatente: "c_b" } }]), A1.mesa);
t("desativada por outro sem o aviso chegar: não roda", A1.macros.length, quantas);
await A1.ext.ativar(pacote);
b.cair = "sala_extensoes";
await A1.ext.aoLance(lance("op14", { status: "ativo", rodada: 4, ativoId: "c_a" }, [{ tipo: "turno", dados: { rodada: 4, combatente: "c_b" } }]), A1.mesa);
t("sem conseguir reler: não roda e avisa", [A1.macros.length, A1.ext.ler().aviso], [quantas, "Sem Conexão com a Sala"]);
b.cair = null;
t("o jogador não ativa", (await J.ativar(pacote)).aviso, "Sem Permissão");
A1.ext.desligar();
t("sair da tela revoga o código", A1.isolados.some((i) => i.vivo), false);
A2.ext.desligar();
J.desligar();

/* ---------------------------------------------------------------- 9. os textos */

const fontes = ["systems/afty/encontros/vtt/extensoes.js", "nuvem/sala-extensoes.js"].map((f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"));
t("sem travessão", fontes.filter((x) => x.includes(String.fromCharCode(0x2014))).length, 0);
t("os avisos em Title Case", Object.values(X.AVISOS_DA_EXTENSAO).filter((a) => a.includes(";") || !a.split(" ").every((p) => ["de", "no"].includes(p) || /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(p))), []);

if (bad.length) {
  console.log(`${bad.length} FALHA(S) de ${ok + bad.length}:`);
  for (const x of bad) console.log(`  - ${x}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

/* O MAPA NA SALA (VTT, tarefa T-32, entrega E-18, 2026-12-22).

   `src/nuvem/sala-vtt.js` e as ligações dele, sem rede e sem banco. O aceite com o banco de verdade (o co-Mestre move, o que chega
   a cada jogador, dois pisos) está em supabase/prova-mapa-pglite.mjs. Aqui:
     1. o registro das ações: `sala-notas.js` (T-45) e `sala-extensoes.js` (T-47) entram por ele, e o papel é conferido;
     2. a cena que sobe: o tamanho da imagem na cena, os recortes de 512 px, nenhum bloco com geometria;
     3. a mesa em `documento.regras`: só o que mudou, a arte do mapa e o campo desconhecido ficam;
     4. a abertura: com o gancho a publicação leva a mesa, sem ele é a de antes, e o gancho que falha não impede nada;
     5. o Mestre: a mudança na hora, a recusa que volta atrás, sem rede o mesmo `op`, e a cena que sobe antes do token;
     6. o jogador: só a vista da conta, a época nova limpa na hora, a leitura atrasada da época velha é jogada fora, e o mapa
        desligado leva à Visão Compacta;
     7. a borda e os blocos concedidos, a cena montada só da área, e o tempo real que se religa no canal trocado por outra parte;
     8. a EncontroTela sem `sala` igual a antes, e nada pesado no topo. */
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
const V = await import("../src/nuvem/sala-vtt.js");
const SE = await import("../src/nuvem/sala-encontro.js");
const S_M = await import("../src/nuvem/sala-midia.js");
const { ErroDaSala } = await import("../src/nuvem/sala-rede.js");
const { arteDoMapa, comArteDoMapa } = await import("../src/nuvem/sala-arte.js");
const { manifestoDaImagem } = await import("../src/systems/afty/encontros/vtt/telas/mapas.js");
const { normalizarCena } = await import("../src/systems/afty/encontros/vtt/contrato-cena.js");
const { normalizarChaveVtt } = await import("../src/systems/afty/encontros/vtt/contrato-chave.js");
const { aplicarNoVtt } = await import("../src/systems/afty/encontros/usar-encontro.js");
const { passoDoVtt } = await import("../src/systems/afty/encontros/redutor.js");
const M = await import("../src/systems/afty/encontros/modelo.js");
const TK = await import("../src/systems/afty/encontros/vtt/tokens.js");
const LANCE = await import("../src/nuvem/sala-lance.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok += 1;
  else bad.push(`${nome}\n    real:     ${JSON.stringify(real)?.slice(0, 900)}\n    esperado: ${JSON.stringify(esperado)?.slice(0, 900)}`);
};
const avisos = [];
console.warn = (...a) => avisos.push(a.map(String).join(" "));
const fonte = (c) => readFileSync(new URL(`../src/${c}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const semComentario = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const respirar = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const S = "00000000-0000-4000-8000-000000000001";
const [LIA, RUI] = ["00000000-0000-4000-8000-0000000000b1", "00000000-0000-4000-8000-0000000000b2"];
const SHA = "a".repeat(64);
const erroDe = async (p) => { try { await p; return null; } catch (e) { return e.codigo ?? e.message; } };

/** O tempo na mão: `avancar(ms)` roda o que venceu e deixa as promessas andarem. */
function relogioFalso() {
  let agora = 1_000_000;
  let timers = [];
  const por = (fn, ms, cada) => { const x = { em: agora + ms, fn, cada }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; };
  return {
    agora: () => agora, depois: (fn, ms) => por(fn, ms, 0), aCada: (fn, ms) => por(fn, ms, ms),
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

/* ============================================================ */
/* 1. O registro das ações                                       */
/* ============================================================ */
{
  const nativas = V.acoesRegistradas();
  t("as ações nativas do mapa", nativas, ["abrirPorta", "apagarDesenho", "colocarToken", "gravarCena", "gravarDesenho", "gravarNevoa", "moverToken", "pedirMovimento", "ping", "responderMovimento", "tirarToken"]);
  const foi = [];
  const rpc = async (nome, args) => { foi.push([nome, args]); return { feito: true }; };
  V.registrarAcaoDaSala({ id: "gravarNota", rpc: "gravar_nota", papeis: ["mestre", "jogador"], corpo: (a) => ({ p_texto: a.texto }) });
  const jogador = V.criarAcoesDaSala({ salaId: S, rpc, papel: () => "jogador" });
  t("a ação de outro arquivo entra pelo registro", [await jogador.executar("gravarNota", { texto: "oi" }, { op: "op1" }), foi], [{ feito: true }, [["gravar_nota", { p_sala: S, p_op: "op1", p_texto: "oi" }]]]);
  t("o papel é conferido antes da viagem, e a ação que não existe é dita",
    [await erroDe(jogador.executar("gravarCena", {})), await erroDe(jogador.executar("nada", {})), jogador.tem("gravarCena"), jogador.tem("gravarNota"), foi.length], ["Sem Permissão", "Ação Indisponível", false, true, 1]);
  t("a ação torta não entra", [{ id: "", rpc: "x", corpo() {} }, { id: "x", corpo() {} }, { id: "x", rpc: "x" }].map((a) => { try { V.registrarAcaoDaSala(a); return "entrou"; } catch { return "recusada"; } }), ["recusada", "recusada", "recusada"]);
  const mestre = V.criarAcoesDaSala({ salaId: S, rpc });
  await mestre.executar("gravarCena", { cenaId: "c", versao: 2, dados: { nome: "x" } }, { op: "o" });
  t("gravar_cena nunca leva bloco: a geometria do bloco inteiro contaria o que a área esconde", foi.at(-1)[1].p_blocos, []);
  const [a, b] = [V.opDoMapa(), V.opDoMapa()];
  t("cada operação nasce com um id novo, no formato do banco", [a !== b, /^[A-Za-z0-9_:.-]{1,100}$/.test(a)], [true, true]);
}

/* ============================================================ */
/* 2. A cena que sobe                                            */
/* ============================================================ */
const cenaBase = normalizarCena({
  id: "c1", nome: "Taverna", largura: 2048, altura: 1024, grade: { celulaPx: 64, metrosPorCelula: 1.5 },
  pisos: [{ id: "p1", nome: "Térreo", ordem: 0, mapas: [{ id: "m1", midia: SHA, x: 0, y: 0, largura: 2048, altura: 1024 }], paredes: [], portas: [] }, { id: "p2", nome: "Porão", ordem: 1 }],
});
{
  const manifesto = manifestoDaImagem(2048, 1024);
  const { cenaId, dados, imagens } = V.materialDaCena(cenaBase, { [SHA]: manifesto });
  t("a cena sobe sem o id, com o tamanho da imagem, que o co-Mestre não tem no aparelho",
    [cenaId, "id" in dados, dados.pisos[0].mapas[0].imagem, imagens.length, imagens[0].piso], ["c1", false, { largura: 2048, altura: 1024 }, 1, "p1"]);
  t("sem a imagem no aparelho a cena sobe como está", V.materialDaCena(cenaBase, {}).imagens, []);
  const r = V.recortesDaImagem(imagens[0]);
  t("os recortes cobrem a imagem em blocos de 512 px, numerados de 8 em 8", [r.length, r[0].bloco, r[4].bloco, r.reduce((s, x) => s + x.largura * x.altura, 0)], [8, 0, 8, 2048 * 1024]);
  const torta = V.recortesDaImagem({ manifesto: manifestoDaImagem(700, 300), grade: { nivel: 0, colunas: 2, linhas: 1 } });
  t("o recorte da ponta é menor", torta.map((x) => [x.largura, x.altura]), [[512, 300], [188, 300]]);
  const enviados = [];
  const midia = { ligada: () => true, enviar: async (c) => { enviados.push(c); return enviados.length === 3 ? { ok: false, aviso: "Sala sem Espaço" } : { ok: true }; } };
  const deposito = { lerBloco: async () => new Blob(["x"]) };
  const envio = await V.enviarImagensDaCena({ salaId: S, cenaId: "c1", imagens, deposito, midia, recortar: async () => ({ ok: true, bytes: new Uint8Array(1) }) });
  t("a primeira recusa para o envio e vira aviso", [envio.aviso, enviados.length < 8], ["Sala sem Espaço", true]);
  t("sem o endereço da mídia nada sobe, e o aviso é um só", await V.enviarImagensDaCena({ salaId: S, cenaId: "c1", imagens, deposito, midia: { ligada: () => false } }), { enviados: 0, aviso: "Imagens do Mapa Não Enviadas" });
}

/* ============================================================ */
/* 3. A mesa em documento.regras                                 */
/* ============================================================ */
const chaveCheia = normalizarChaveVtt({
  encontroId: "enc1", cenaAtiva: "c1", movimento: { modo: "aprovacao", excecoes: { lobo: "livre" }, limitar: "sugerir" }, visao: { compartilhadaEntreJogadores: true },
  tokens: { lobo: { cenaId: "c1", piso: "p1", x: 1, y: 2, tamanhoManual: "grande" }, orc: { cenaId: "c1", piso: "p1", x: 3, y: 4 } },
});
{
  const regras = V.regrasComChave({ arteDoMapa: "aberto", deUmBuildNovo: 7 }, null, chaveCheia);
  t("a abertura leva a mesa inteira, sem posição nenhuma, e deixa o que não conhece",
    [regras.modo, regras.excecoes, regras.visao.compartilhadaEntreJogadores, regras.arteDoMapa, regras.deUmBuildNovo, regras.mesa.cenaAtiva, regras.mesa.movimento.limitar, regras.mesa.tokens],
    ["aprovacao", { lobo: "livre" }, true, "aberto", 7, "c1", "sugerir", { lobo: { tamanhoManual: "grande" } }]);
  const volta = V.chaveDaSala({ encontroId: "enc1", regras, tokens: Object.fromEntries(Object.entries(chaveCheia.tokens).map(([id, k]) => [id, { ...k, tamanhoManual: null }])) });
  t("a chave volta igual do banco", [volta.movimento, volta.visao, volta.cenaAtiva, volta.tokens], [chaveCheia.movimento, chaveCheia.visao, chaveCheia.cenaAtiva, chaveCheia.tokens]);
  const doOutro = { ...regras, mesa: { ...regras.mesa, avulsos: [{ id: "a1" }] } };
  const depois = normalizarChaveVtt({ ...chaveCheia, cenaAtiva: "c2" });
  const juntas = V.regrasComChave(doOutro, chaveCheia, depois);
  t("só a parte que mudou é trocada: a mudança do outro Mestre fica", [juntas.mesa.cenaAtiva, juntas.mesa.avulsos, juntas.modo], ["c2", [{ id: "a1" }], "aprovacao"]);
  t("o jsonb do banco conta os espaços", [V.cabemAsRegras({ x: "a".repeat(15_900) }), V.cabemAsRegras({ x: "a".repeat(16_100) })], [true, false]);

  mem.set("dev_vtt", "1");
  mem.set("afty_vtt_v1:enc1", JSON.stringify(chaveCheia));
  const e = SE.comRegrasDoVtt({ id: "enc1", regras }, globalThis.localStorage);
  t("republicar pela Sala Abrindo não apaga a mesa nem a arte do mapa", [e.regras.mesa.cenaAtiva, e.regras.arteDoMapa, e.regras.visao.compartilhadaEntreJogadores], ["c1", "aberto", true]);
  t("a escolha da arte feita nos Controles sobrevive à gravação da mesa",
    arteDoMapa({ regras: V.regrasComChave(comArteDoMapa({ regras }, "estrito").regras, chaveCheia, depois) }), "estrito");
}

/* T-61: os três campos de movimento de Configurações do Encontro chegam à Sala, e um não apaga o outro. */
{
  const { aplicarAcaoDoVtt } = await import("../src/systems/afty/encontros/redutor.js");
  let chave = chaveCheia;
  for (const movimento of [{ modo: "livre" }, { limitar: "automatico" }, { diagonal: "euclidiana" }]) chave = aplicarAcaoDoVtt(chave, { tipo: "CONFIGURAR_VTT", movimento }).chave;
  const regras = V.regrasComChave(V.regrasComChave({}, null, chaveCheia), chaveCheia, chave);
  const volta = V.chaveDaSala({ encontroId: "enc1", regras });
  t("T-61. modo, limite e diagonal vão às regras da Sala e voltam, com a exceção por token",
    [regras.modo, regras.mesa.movimento.limitar, regras.mesa.movimento.diagonal, volta.movimento.modo, volta.movimento.limitar, volta.movimento.diagonal, volta.movimento.excecoes],
    ["livre", "automatico", "euclidiana", "livre", "automatico", "euclidiana", { lobo: "livre" }]);
  const tela = readFileSync(new URL("../src/systems/afty/encontros/telas/EncontroTela.jsx", import.meta.url), "utf8");
  t("T-61. Configurações do Encontro manda o movimento pelo CONFIGURAR_VTT", /tipo: "CONFIGURAR_VTT", movimento: \{ \[campo\]: e\.target\.value \}/.test(tela), true);
}

/* ============================================================ */
/* 4. A abertura                                                 */
/* ============================================================ */
const mudos = { lojaDeCenas: { lerCena: (id) => (id === "c1" ? cenaBase : null) }, deposito: { manifestos: async () => ({}), lerBloco: async () => null }, midia: { ligada: () => false } };
{
  const ordem = [];
  const rpc = async (nome) => { ordem.push(nome); if (nome === "emitir") throw new ErroDaSala("Operação Inválida"); return { versao: 1 }; };
  const encontro = { id: "enc1", regras: { modo: "naVez" } };
  const pronto = await V.prepararMapaDaSala({ salaId: S, encontro, chave: chaveCheia, rpc, ...mudos });
  t("o gancho pergunta do mapa e sobe a cena", [ordem, pronto.regras.mesa.cenaAtiva], [["emitir", "gravar_cena"], "c1"]);
  const desligado = await V.prepararMapaDaSala({ salaId: S, encontro, chave: chaveCheia, ...mudos, rpc: async () => { throw new ErroDaSala("Mapa Desligado"); } });
  t("com o mapa desligado a mesa vai, e nenhuma cena", desligado.regras.mesa.cenaAtiva, "c1");
  const semRede = await V.prepararMapaDaSala({ salaId: S, encontro, chave: chaveCheia, ...mudos, rpc: async () => { throw new ErroDaSala("Sem Conexão", { rede: true }); } });
  t("sem rede a abertura segue", semRede.regras.mesa.cenaAtiva, "c1");
  t("sem chave do VTT o Encontro volta o mesmo objeto", await V.prepararMapaDaSala({ salaId: S, encontro, chave: null, rpc, ...mudos }) === encontro, true);
  mem.delete("dev_vtt");
  t("sem dev_vtt o gancho não faz nada", await SE.prepararMapaNaSala({ salaId: S, encontro }) === encontro, true);
  mem.set("dev_vtt", "1");

  const publicar = async (prepararMapa) => {
    const e = M.normalizarEncontro({ ...M.criarEncontro({ nome: "Mesa", grupo: "site", id: "enc1" }), combatentes: [{ id: "m1", tipo: "marcador", nome: "Guarda", iniciativa: { rolagem: 1, mod: 0, total: 1 } }] });
    const passos = [];
    let doc = null;
    const lista = { grupo: "site", encontros: [e], atualizar() {} };
    const redeVtt = {
      criarSala: async () => { passos.push("criar"); return { sala_id: S, codigo: "ABCD" }; }, modeloDaSala: async () => 2, segredoDaSala: async () => "s",
      gravarEncontro: async (_s, l) => { passos.push("publicar"); doc = l.documento; return { versao: 1 }; }, gravarFicha: async () => ({}),
    };
    await SE.abrirSalaDoEncontro({ lista, encontroId: "enc1", senha: "x", criarSala: null, redeVtt, lerSessaoLocal: () => null, ...(prepararMapa ? { prepararMapa: async (a) => { passos.push("mapa"); return prepararMapa(a); } } : {}) });
    return { passos, regras: doc.regras };
  };
  const sem = await publicar(null);
  const com = await publicar(async ({ encontro: x }) => ({ ...x, regras: { ...x.regras, mesa: { cenaAtiva: "c1" } } }));
  t("sem gancho a publicação é a de antes: sem mesa", [sem.passos, "mesa" in sem.regras], [["criar", "publicar"], false]);
  t("com gancho a cena sobe entre a criação da Sala e a publicação", [com.passos, com.regras.mesa], [["criar", "mapa", "publicar"], { cenaAtiva: "c1" }]);

  /* T-61: o código só aparece depois do envio. */
  const durante = [];
  let avisos = 0;
  const sair = SE.ouvirSalasAbrindo(() => { avisos++; });
  await publicar(async ({ encontro: x }) => { durante.push(SE.salaAbrindo("enc1"), SE.salaAbrindo("enc2")); return x; });
  t("T-61. a Sala está abrindo enquanto a cena sobe, só a deste Encontro, e deixa de estar depois", [durante, SE.salaAbrindo("enc1"), avisos], [[true, false], false, 2]);
  await publicar(async () => { throw new Error("caiu"); }).catch(() => {});
  t("T-61. a abertura que falha não fica abrindo", SE.salaAbrindo("enc1"), false);
  sair();
}

/* ---------- T-61: o bloco registrado cujo arquivo falta sobe de novo ---------- */
{
  const midiaDe = (status) => V.criarMidiaDaSala({
    salaId: S, rpc: async () => ({}), base: "http://m", token: async () => "tok",
    faltando: (a) => S_M.faltaNoWorker({ ...a, buscar: async () => { if (status === 0) throw new Error("rede"); return { status, body: { cancel: async () => {} } }; } }),
  });
  const caminho = `${S}/c1/p1/0.webp`;
  t("T-61. só o 404 diz que o arquivo falta", await Promise.all([404, 200, 401, 403, 503, 0].map((x) => midiaDe(x).falta(caminho))), [true, false, false, false, false, false]);

  const caminhoDe = (n) => `${S}/c1/p1/${n}.webp`;
  const todos = [0, 1, 2, 3, 8, 9, 10, 11].map(caminhoDe);
  const reenviados = async (falta) => {
    const b = bancoFalso();
    b.tabelas.sala_cenas = [{ cena_id: "c1", versao: 1, dados: V.materialDaCena(cenaBase, { [SHA]: manifestoDaImagem(2048, 1024) }).dados }];
    b.tabelas.sala_midia = todos.map((x) => ({ caminho: x }));
    const enviados = [];
    const mapa = V.criarMapaDaSala({
      salaId: S, encontroId: "enc1", transporte: b.transporte, aplicarNoVtt, relogio: relogioFalso(), lojaLocal: { lerCena: () => null, flush: async () => ({ ok: true }) },
      lista: { ler: () => ({ encontros: [{ id: "enc1", regras: {}, combatentes: [] }] }), ouvir: () => () => {}, atualizar() {} },
      deposito: { manifestos: async () => ({ [SHA]: manifestoDaImagem(2048, 1024) }), lerBloco: async () => new Blob(["x"]) },
      recortar: async () => ({ ok: true, bytes: new Uint8Array(1) }), papelDe: () => "mestre",
      midia: { ligada: () => true, baixar: async () => null, enviar: async (x) => { enviados.push(x); return { ok: true }; }, falta },
    });
    await mapa.pronto;
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
    mapa.desligar();
    return enviados;
  };
  t("T-61. ao abrir a Sala, o registrado sem arquivo sobe de novo, e só ele", await reenviados(async (x) => x === caminhoDe(9)), [caminhoDe(9)]);
  t("T-61. com todos os arquivos lá, nada sobe", await reenviados(async () => false), []);
}

/* ============================================================ */
/* 5. O lado do Mestre                                           */
/* ============================================================ */
function bancoFalso() {
  const b = {
    ligado: true, fora: false, recusar: null, recusas: {}, tentativas: [], rpcs: [], canais: [], epoca: 0,
    tabelas: { salas: [{ id: S, epoca_todos: 0 }], sala_cenas: [], sala_tokens: [], sala_nevoa: [], sala_movimentos: [], sala_pedidos_movimento: [], sala_midia: [], sala_vista_tokens: [], sala_vista_area: [], sala_acesso_blocos: [] },
  };
  b.transporte = {
    async rpc(nome, args) {
      b.tentativas.push([nome, args.p_op]);
      if (b.fora) throw new ErroDaSala("Sem Conexão", { rede: true });
      if (nome === "emitir" && args.p_evento === "sonda") throw new ErroDaSala(b.ligado ? "Operação Inválida" : "Mapa Desligado");
      b.rpcs.push([nome, args]);
      if (!b.ligado) throw new ErroDaSala("Mapa Desligado");
      if (b.recusas[nome]) throw new ErroDaSala(b.recusas[nome]);
      if (b.recusar) throw new ErroDaSala(b.recusar);
      if (nome === "gravar_cena") { b.tabelas.sala_cenas = [...b.tabelas.sala_cenas.filter((c) => c.cena_id !== args.p_cena_id), { cena_id: args.p_cena_id, versao: args.p_versao + 1, dados: args.p_dados }]; return { versao: args.p_versao + 1 }; }
      if (nome === "colocar_token" || nome === "mover_token") {
        const atual = b.tabelas.sala_tokens.find((x) => x.combatente === args.p_combatente);
        const linha = { ...atual, combatente: args.p_combatente, cena_id: args.p_cena_id ?? atual.cena_id, piso: args.p_piso ?? atual.piso, x: args.p_x, y: args.p_y, elevacao: 0, escondido: args.p_escondido ?? (nome === "mover_token" && atual.escondido), versao: (atual?.versao ?? 0) + 1, atualizado_em: "2026-12-22T00:00:00Z" };
        b.tabelas.sala_tokens = [...b.tabelas.sala_tokens.filter((x) => x !== atual), linha];
        return { versao: linha.versao };
      }
      return {};
    },
    async ler(tabela, colunas) { if (b.fora) throw new ErroDaSala("Sem Conexão", { rede: true }); await b.antesDeLer?.(tabela); void colunas; return b.tabelas[tabela].map((l) => ({ ...l })); },
    ouvirTabelas: async (topico, tabelas, _s, fn) => { const c = { topico, tabelas, fn }; b.canais.push(c); return () => { c.saiu = true; }; },
    ouvirEventos: async (topico, eventos, fn) => { const c = { topico, eventos, fn }; b.canais.push(c); return () => { c.saiu = true; }; },
  };
  return b;
}
{
  const b = bancoFalso();
  const relogio = relogioFalso();
  let encontro = { id: "enc1", regras: { modo: "livre", mesa: { cenaAtiva: null } }, combatentes: [{ id: "lobo", tipo: "marcador" }, { id: "orc", tipo: "marcador" }] };
  const lista = { ler: () => ({ encontros: [encontro] }), ouvir: () => () => {}, atualizar: (_id, fn) => { encontro = fn(encontro); } };
  const mapa = V.criarMapaDaSala({
    salaId: S, encontroId: "enc1", transporte: b.transporte, lista, aplicarNoVtt, relogio, lojaLocal: { lerCena: (id) => (id === "c1" ? cenaBase : null), flush: async () => ({ ok: true }) },
    deposito: { manifestos: async () => ({}), lerBloco: async () => null }, midia: { ligada: () => false, baixar: async () => null }, papelDe: () => "mestre",
  });
  await mapa.pronto;
  const gravar = (acao) => mapa.fonteVtt.gravar(passoDoVtt(acao), { agora: relogio.agora() });
  t("a leitura da chave devolve o mesmo objeto enquanto nada muda", mapa.fonteVtt.ler() === mapa.fonteVtt.ler(), true);

  /* O ping no tópico dos Mestres: quem projeta (tem contas com vista) repassa o de qualquer autor, e quem não projeta, nenhum. */
  const pings = async (contas, mensagem) => {
    const f = bancoFalso();
    const m = V.criarMapaDaSala({
      salaId: S, encontroId: "enc1", transporte: f.transporte, lista, aplicarNoVtt, relogio: relogioFalso(), lojaLocal: { lerCena: () => null, flush: async () => ({ ok: true }) },
      deposito: { manifestos: async () => ({}), lerBloco: async () => null }, midia: { ligada: () => false, baixar: async () => null }, contasComVista: () => contas,
    });
    await m.pronto;
    if (mensagem) m.receberPing(mensagem, "eu"); else m.ping({ cenaId: "c1", piso: "p1", x: 5, y: 6 });
    await new Promise((r) => setImmediate(r));
    const saida = [m.ler().pings.length, f.rpcs.filter(([n]) => n === "emitir").map(([, x]) => x.p_conta ?? x.p_publico)];
    m.desligar();
    return saida;
  };
  const doMestre = { autor: "outro", papel: "mestre", dados: { cenaId: "c1", piso: "p1", x: 5, y: 6 } };
  t("quem projeta repassa o ping do Mestre que não projeta, e o de quem joga menos a ele", [await pings([LIA, RUI], doMestre), await pings([LIA, RUI], { ...doMestre, autor: LIA, papel: "jogador" })], [[1, [LIA, RUI]], [1, [RUI]]]);
  t("quem não projeta mostra o ping e não repassa, e o próprio eco não volta", [await pings([], doMestre), await pings([LIA], { ...doMestre, autor: "eu" })], [[1, []], [0, []]]);
  t("o ping do Mestre vai aos outros Mestres e, se ele projeta, às contas", [await pings([], null), await pings([LIA], null)], [[1, ["mestres"]], [1, ["mestres", LIA]]]);
  t("o combatente que não está no Encontro não entra no mapa", gravar({ tipo: "COLOCAR_TOKEN", id: "fantasma", cenaId: "c1", piso: "p1", x: 1, y: 1 }).ok, false);
  gravar({ tipo: "COLOCAR_TOKEN", id: "lobo", cenaId: "c1", piso: "p1", x: 100, y: 100 });
  await relogio.avancar(500);
  t("a cena sobe antes do token, uma vez", b.rpcs.map((r) => r[0]), ["gravar_cena", "colocar_token"]);
  gravar({ tipo: "MOVER_TOKEN", id: "lobo", x: 200, y: 100 });
  t("o movimento aparece antes de o banco responder", mapa.fonteVtt.ler().tokens.lobo.x, 200);
  await relogio.avancar(500);
  b.recusar = "Movido por Outra Pessoa";
  gravar({ tipo: "MOVER_TOKEN", id: "lobo", x: 900, y: 100 });
  await relogio.avancar(500);
  t("a recusa volta o token e avisa", [mapa.fonteVtt.ler().tokens.lobo.x, mapa.ler().avisos], [200, ["Movido por Outra Pessoa"]]);
  mapa.limparAviso("Movido por Outra Pessoa");
  b.recusar = null;
  b.fora = true;
  b.rpcs.length = 0;
  b.tentativas.length = 0;
  gravar({ tipo: "MOVER_TOKEN", id: "lobo", x: 300, y: 100 });
  await relogio.avancar(500);
  const semRede = [mapa.fonteVtt.ler().tokens.lobo.x, mapa.ler().avisos];
  b.fora = false;
  await relogio.avancar(4_000);
  const ops = b.tentativas.filter(([n]) => n === "mover_token").map(([, op]) => op);
  t("sem rede o token fica onde a pessoa pôs, com aviso, e o aviso some quando ela volta", [semRede, mapa.ler().avisos], [[300, ["Sem Conexão com a Sala"]], []]);
  t("o mesmo op vai de novo até o banco receber a posição", [b.tabelas.sala_tokens[0].x, ops.length > 1, new Set(ops).size], [300, true, 1]);
  const r = gravar({ tipo: "CONFIGURAR_VTT", movimento: { modo: "aprovacao" } });
  t("a configuração anda pelo lance do Encontro", [r.ok, encontro.regras.modo, encontro.regras.mesa.cenaAtiva], [true, "aprovacao", null]);
  /* O token de quem acabou de entrar no Encontro chega antes do documento (gaveta, 2026-12-28). */
  b.recusas.colocar_token = "Combatente Ausente";
  gravar({ tipo: "COLOCAR_TOKEN", id: "orc", cenaId: "c1", piso: "p1", x: 500, y: 500 });
  await relogio.avancar(1_200);
  const esperando = [b.tabelas.sala_tokens.some((x) => x.combatente === "orc"), mapa.fonteVtt.ler().tokens.orc?.x, mapa.ler().avisos];
  delete b.recusas.colocar_token;
  await relogio.avancar(1_200);
  t("o token espera o documento chegar com o combatente, sem aviso", [esperando, b.tabelas.sala_tokens.some((x) => x.combatente === "orc"), mapa.ler().avisos], [[false, 500, []], true, []]);
  b.ligado = false;
  gravar({ tipo: "MOVER_TOKEN", id: "lobo", x: 400, y: 100 });
  await relogio.avancar(500);
  t("o mapa desligado no servidor tira a fonte: a tela volta à Visão Compacta", [mapa.ler().ligado, mapa.fonteVtt.ler()], [false, null]);
  mapa.desligar();
  t("sair larga o canal", b.canais.every((c) => c.saiu), true);

  /* LIGAR FICHA (2026-12-29): o personagem de quem joga assume o lugar do token. Fora do mapa ele é colocado, e no mesmo piso é um
     movimento sem caminho, que o banco aceita (`caminho_valido` deixa passar o nulo). */
  const ligar = async (doMarcador, doPersonagem, marcadorNoMapa = true) => {
    const f = bancoFalso();
    const rel = relogioFalso();
    const linha = (combatente, extra) => ({ combatente, cena_id: "c1", piso: "p1", x: 0, y: 0, elevacao: 0, escondido: false, versao: 4, atualizado_em: "2026-12-29T00:00:00Z", ...extra });
    f.tabelas.sala_cenas = [{ cena_id: "c1", versao: 1, dados: V.materialDaCena(cenaBase, {}).dados }];
    f.tabelas.sala_tokens = [...(marcadorNoMapa ? [linha("tk", { x: 640, y: 320 })] : []), ...(doPersonagem ? [linha("jog", doPersonagem)] : [])];
    let e = { id: "enc1", regras: { modo: "livre", mesa: { cenaAtiva: "c1" } }, status: "planejando", combatentes: [
      M.criarMarcador({ nome: "Serpente", id: "tk", ...doMarcador }), M.criarPersonagem({ id: "jog", name: "Megumi" }, { chave: "sala", id: "jog", dono: { conta: LIA, papel: "jogador" } }),
    ] };
    const m = V.criarMapaDaSala({
      salaId: S, encontroId: "enc1", transporte: f.transporte, aplicarNoVtt, relogio: rel, lojaLocal: { lerCena: () => null, flush: async () => ({ ok: true }) },
      lista: { ler: () => ({ encontros: [e] }), ouvir: () => () => {}, atualizar: (_id, fn) => { e = fn(e); } },
      deposito: { manifestos: async () => ({}), lerBloco: async () => null }, midia: { ligada: () => false, baixar: async () => null }, papelDe: () => "mestre",
    });
    await m.pronto;
    const acoes = { vtt: (passo) => m.fonteVtt.gravar(passo, { encontro: e }), ligarPersonagem: (id) => { e = { ...e, combatentes: e.combatentes.filter((c) => c.id !== id) }; return { ok: true }; } };
    const r = TK.ligarPersonagemNoToken(acoes, e, "tk", "jog");
    await rel.avancar(500);
    const rpcs = f.rpcs.filter(([n]) => /_token$/.test(n)).map(([n, a]) => [n, a.p_combatente]);
    const mandado = f.rpcs.find(([, a]) => a.p_combatente === "jog")?.[1] ?? {};
    const { x, y, escondido } = f.tabelas.sala_tokens.find((l) => l.combatente === "jog");
    const saida = { ok: r.ok, rpcs: rpcs.sort(), lugar: [x, y, escondido], caminho: mandado.p_caminho ?? null, avisos: m.ler().avisos, naTela: Object.keys(m.fonteVtt.ler().tokens).filter((id) => id !== "tk") };
    m.desligar();
    return saida;
  };
  t("na Sala, o personagem fora do mapa entra na posição do token, e o token sai", await ligar({ lado: "aliado" }, null),
    { ok: true, rpcs: [["colocar_token", "jog"], ["tirar_token", "tk"]], lugar: [640, 320, false], caminho: null, avisos: [], naTela: ["jog"] });
  t("no mesmo piso ele anda até lá sem inventar um caminho", await ligar({ lado: "aliado" }, { x: 10, y: 10 }),
    { ok: true, rpcs: [["mover_token", "jog"], ["tirar_token", "tk"]], lugar: [640, 320, false], caminho: null, avisos: [], naTela: ["jog"] });
  t("fora do mapa, o Escondido do token Oculto vai para o banco no mesmo pedido da posição", await ligar({ lado: "inimigo" }, null),
    { ok: true, rpcs: [["colocar_token", "jog"], ["tirar_token", "tk"]], lugar: [640, 320, true], caminho: null, avisos: [], naTela: ["jog"] });
  t("quem já estava à vista no mapa não fica Escondido no banco ao assumir o token Oculto", await ligar({ lado: "inimigo" }, { x: 10, y: 10 }),
    { ok: true, rpcs: [["mover_token", "jog"], ["tirar_token", "tk"]], lugar: [640, 320, false], caminho: null, avisos: [], naTela: ["jog"] });
  t("nem quem estava Escondido aparece", await ligar({ lado: "aliado" }, { x: 10, y: 10, escondido: true }),
    { ok: true, rpcs: [["mover_token", "jog"], ["tirar_token", "tk"]], lugar: [640, 320, true], caminho: null, avisos: [], naTela: ["jog"] });

  t("token fora do mapa: liga do mesmo jeito, e o personagem fica onde estava", await ligar({ lado: "inimigo" }, { x: 10, y: 10 }, false),
    { ok: true, rpcs: [], lugar: [10, 10, false], caminho: null, avisos: [], naTela: ["jog"] });

  const marcador = M.criarMarcador({ nome: "Serpente", id: "tk", arte: { midia: SHA, forma: "livre" } });
  const gob = { id: "gob", name: "Goblin", core: {}, attributes: {}, stats: { hpMax: 40, peMax: 1 }, saves: {}, features: [] };
  const goblin = { ...M.criarCriatura(gob, { chave: "fm_creatures_v1", motor: "252", id: "tk" }), arte: marcador.arte };
  t("a ficha e o resumo esperam o banco saber que o marcador virou outra coisa",
    [[goblin, "marcador"], [goblin, "criatura"], [marcador, "marcador"], [goblin, undefined]].map(([c, tipo]) => SE.aindaMarcadorNaSala(c, tipo && { tipo })), [true, false, false, false]);
  const enc = (c) => ({ ...M.criarEncontro({ id: "enc1", grupo: "site", agora: () => 1 }), combatentes: [c] });
  const lance = LANCE.montarLance({ opId: "op1", base: enc(marcador), novo: enc(goblin), versao: 3 });
  t("o lance da troca leva o tipo novo, a arte e a sessão que ainda não existe no banco",
    [lance.documento.combatentes.map((c) => [c.id, c.tipo, c.arte, Object.hasOwn(c, "snapshot")]), lance.sessoes.map((s) => [s.combatente, s.versaoEsperada, s.sessao.hpCurrent])],
    [[["tk", "criatura", { midia: SHA, forma: "livre" }, false]], [["tk", 0, 40]]]);
  t("e o outro Mestre lê a criatura com a arte do token", LANCE.encontroDoDocumento(lance.documento, { fichas: { tk: gob } }).combatentes[0].arte, { midia: SHA, forma: "livre" });

  const linhas = [
    { op_id: "desf:m1", combatente: "lobo", autor: LIA, de: { cenaId: "c1", piso: "p1", x: 2, y: 2 }, para: { cenaId: "c1", piso: "p1", x: 1, y: 1 }, em: "2026-12-22T00:00:02Z", modo: "livre" },
    { op_id: "m1", combatente: "lobo", autor: LIA, de: { cenaId: "c1", piso: "p1", x: 1, y: 1 }, para: { cenaId: "c1", piso: "p1", x: 2, y: 2 }, em: "2026-12-22T00:00:01Z", modo: "livre", custo_m: "3.0" },
  ];
  t("o Desfazer no banco vira a marca do movimento desfeito", V.trilhaDoBanco(linhas).map((m) => [m.opId, m.desfeito, m.custoM]), [["m1", true, 3]]);
}

/* ============================================================ */
/* 6. O lado do jogador                                          */
/* ============================================================ */
const areaDe = (x0, x1, extra = {}) => ({
  poligono: [[[x0, 0], [x1, 0], [x1, 1000], [x0, 1000]]], memoria: { celulaPx: 64, faixas: [] },
  elementos: {
    cabecalho: { cenaId: "c1", nome: "Taverna", piso: "p1", largura: 2048, altura: 1024, grade: { celulaPx: 64, metrosPorCelula: 1.5 }, ambiente: { luz: "plena" }, blocos: { x: 0, y: 0, pxPorBloco: 512, colunas: 4, linhas: 2 } },
    paredes: [{ a: [1024, 0], b: [1024, 500] }], portas: [{ id: "d1", a: [1024, 500], b: [1024, 600], estado: "fechada" }], regioes: [], luzes: [], notas: [],
  },
  ...extra,
});
{
  const b = bancoFalso();
  const relogio = relogioFalso();
  b.tabelas.sala_vista_tokens = [
    { combatente: "lia", cena_id: "c1", piso: "p1", x: "300", y: "300", elevacao: "0", versao: 4, lado: 1, nome: "Lia", barra: "inteira", retrato: null, epoca: 1 },
    { combatente: "sumiu", cena_id: null, piso: null, x: null, y: null, elevacao: null, versao: null, lado: null, nome: "Sumiu", barra: null, retrato: null, epoca: 1 },
  ];
  b.tabelas.sala_vista_area = [{ cena_id: "c1", piso: "p1", area: areaDe(0, 700), epoca: 1 }];
  b.tabelas.sala_acesso_blocos = [{ cena_id: "c1", piso: "p1", bloco: 0 }];
  const baixados = [];
  const armazem = { m: new Map(), getItem: (k) => armazem.m.get(k) ?? null, setItem: (k, v) => armazem.m.set(k, v), removeItem: (k) => armazem.m.delete(k) };
  let epoca = 1;
  const v = V.criarVistaDaSala({
    salaId: S, conta: LIA, papel: "jogador", epocaVista: () => epoca, transporte: b.transporte, armazem, relogio, completar: async (x) => x ?? new Blob([]),
    midia: { ligada: () => true, baixar: async (c) => { baixados.push(c); return null; } },
  });
  await v.pronto;
  t("a linha sem posição não vira token", v.ler().tokens.map((k) => k.id), ["lia"]);
  t("os tópicos do jogador são o da Sala e o dele", b.canais.map((c) => c.topico), [`sala:${S}:todos:0`, `sala:${S}:p:${LIA}:1`]);
  const vista = v.vistaDoPiso("c1", "p1");
  t("a cena do jogador só tem o que a área trouxe", [vista.cena.pisos.length, vista.cena.pisos[0].paredes.length, vista.cena.pisos[0].portas.map((p) => p.id), v.vistaDoPiso("c1", "p2")], [1, 1, ["d1"], null]);
  t("a área de build anterior não traz as regras do movimento", vista.regrasDeMovimento, null);
  t("o mesmo objeto enquanto a área não muda: a tela não refaz a cena", v.vistaDoPiso("c1", "p1") === vista, true);
  const mapas = vista.cena.pisos[0].mapas;
  t("o bloco concedido vem da cena, e o da borda do recorte da conta", mapas.map((m) => m.midia.split(":")[0]).sort(), ["bloco", "borda", "borda", "borda"]);
  for (const m of mapas) await v.lerBloco(m.midia);
  t("nenhum pedido de bloco inteiro fora da concessão", baixados.filter((c) => !c.includes("/vistas/")), [`${S}/c1/p1/0.webp`]);
  t("a borda é pedida no nome da própria conta", baixados.filter((c) => c.includes("/vistas/")).every((c) => c.includes(`/vistas/${LIA}/`)), true);
  const antes = mapas.map((m) => m.midia);
  v.receberEvento("mascara", { dados: { cenaId: "c1", piso: "p1", blocos: [1] } });
  const depois = v.vistaDoPiso("c1", "p1").cena.pisos[0].mapas.map((m) => m.midia);
  t("o aviso da borda refaz só o bloco dela", [depois.filter((k) => !antes.includes(k)).length, depois.length], [1, antes.length]);
  baixados.length = 0;
  v.receberEvento("mascara", { dados: { imagens: true } });
  const trocada = v.vistaDoPiso("c1", "p1").cena.pisos[0].mapas.map((m) => m.midia);
  for (const k of trocada) await v.lerBloco(k);
  t("a imagem do piso trocada refaz todos os blocos, no mesmo endereço", [trocada.filter((k) => depois.includes(k)), baixados.length, baixados.includes(`${S}/c1/p1/0.webp`)], [[], antes.length, true]);
  v.receberEvento("ping", { dados: { cenaId: "c1", piso: "p1", x: 5, y: 6 } });
  v.receberEvento("ping", { dados: { cenaId: "c1", piso: "p1", x: null, y: 6 } });
  t("o ping torto não entra", v.ler().pings.map((p) => [p.x, p.y]), [[5, 6]]);

  t("sem a versão o token não anda", (await v.mover({ id: "lia", versao: null }, { x: 1, y: 1 })).codigo, "Sem Permissão");
  b.recusas.mover_token = "Precisa de Aprovação";
  b.rpcs.length = 0;
  const pedido = await v.mover(v.ler().tokens[0], { x: 350, y: 300 }, { caminho: [[300, 300], [350, 300]], custoM: 1.5 });
  t("Com Aprovação o movimento vira pedido, com o mesmo corpo", [pedido.ok, b.rpcs.map((r) => [r[0], r[1].p_versao, r[1].p_x, r[1].p_custo_m])], [true, [["mover_token", 4, 350, 1.5], ["pedir_movimento", 4, 350, 1.5]]]);

  t("o aparelho guarda a vista da conta, com a época", (({ conta, papel, epoca: e, tokens }) => [conta, papel, e, tokens.length])(JSON.parse(armazem.getItem(V.CHAVE_DA_VISTA(S)))), [LIA, "jogador", 1, 1]);
  // A época anda no meio de uma leitura: o que chegou é de antes.
  b.antesDeLer = async (tab) => { if (tab === "sala_vista_area" && epoca === 1) { epoca = 2; b.antesDeLer = null; b.tabelas.sala_vista_tokens = []; b.tabelas.sala_vista_area = []; b.tabelas.sala_acesso_blocos = []; } };
  await v.reler();
  t("a leitura da época velha é jogada fora, e a nova limpa a tela, as imagens e o aparelho",
    [v.ler().tokens, v.ler().areas, Object.keys(v.manifestos), JSON.parse(armazem.getItem(V.CHAVE_DA_VISTA(S))).epoca], [[], {}, [], 2]);
  t("a época nova troca o tópico da conta", b.canais.filter((c) => !c.saiu).map((c) => c.topico), [`sala:${S}:todos:0`, `sala:${S}:p:${LIA}:2`]);
  epoca = 3;
  b.tabelas.sala_vista_tokens = [{ combatente: "lia", cena_id: "c1", piso: "p1", x: 1, y: 1, versao: 5, lado: 1, nome: "Lia", epoca: 3 }];
  v.conferirEpoca();
  t("perder o controle limpa antes de ler de novo", [v.ler().pronto, armazem.getItem(V.CHAVE_DA_VISTA(S))], [false, null]);
  await respirar();
  b.ligado = false;
  await relogio.avancar(V.SONDAR_MS + 2 * V.RELER_MS);
  t("mapa desligado com a Sala aberta: o jogador cai na Visão Compacta", v.ler().ligado, false);
  v.desligar();

  // O cache serve só à mesma conta, papel e época.
  const guardado = (extra) => JSON.stringify({ v: 1, conta: LIA, papel: "jogador", epoca: 3, tokens: [{ id: "x" }], areas: {}, blocos: {}, ...extra });
  const abrir = async (texto) => {
    armazem.setItem(V.CHAVE_DA_VISTA(S), texto);
    const f = bancoFalso();
    f.fora = true;
    const x = V.criarVistaDaSala({ salaId: S, conta: LIA, papel: "jogador", epocaVista: () => 3, transporte: f.transporte, armazem, relogio, midia: { ligada: () => false } });
    await x.pronto.catch(() => {});
    const n = x.ler().tokens.length;
    x.desligar();
    return n;
  };
  t("o cache só abre para a mesma conta, papel e época", [await abrir(guardado({})), await abrir(guardado({ conta: RUI })), await abrir(guardado({ papel: "espectador" })), await abrir(guardado({ epoca: 2 })), await abrir("{torto")], [1, 0, 0, 0, 0]);
  for (const p of ["vista", "retratos", "fila", "macros"]) armazem.setItem(`sala_cache_v1:${S}:${p}`, "x");
  V.esquecerMapa(S, armazem);
  t("a Sala que fechou leva a vista, os retratos e o lance parado, e deixa as macros", [...armazem.m.keys()], [`sala_cache_v1:${S}:macros`]);
}

/* ============================================================ */
/* 7. A borda, os lados e o tempo real                           */
/* ============================================================ */
{
  t("os blocos que tocam a área, sem o vizinho que só encosta", V.blocosQueTocam(areaDe(0, 512)).sort((a, b) => a - b), [0, 8]);
  t("a memória também conta", V.blocosQueTocam({ ...areaDe(0, 100), memoria: { celulaPx: 64, faixas: [[0, 24, 25]] } }).sort((a, b) => a - b), [0, 3, 8]);
  t("sem a grade no cabeçalho não há bloco", V.blocosQueTocam({ elementos: { cabecalho: {} } }), []);
  const lotes = [];
  const apoio = V.apoioDoProjetor({
    transporte: { rpc: async (n, a) => { lotes.push([n, a]); return { mandato: true }; } }, tokensDoMapa: ({ chave }) => Object.entries(chave.tokens).map(([id, k]) => ({ id, lado: k.tamanhoManual ? 3 : 1 })), tamanhoManual: (id) => (id === "lobo" ? "enorme" : null),
  });
  apoio.tokensDoMapa({ chave: { tokens: { lobo: {}, orc: {} } } });
  await apoio.transporte.rpc("gravar_vistas", { p_lote: [{ conta: LIA, cenaId: "c1", piso: "p1", area: areaDe(0, 100), tokens: [{ combatenteId: "lobo" }, { combatenteId: "orc" }] }] });
  t("a vista leva o lado de cada token, com o tamanho escolhido à mão", lotes[0][1].p_lote[0].tokens.map((x) => x.lado), [3, 1]);
  t("o ping só é repassado a quem tem o ponto na área", [apoio.contasComVista({ cenaId: "c1", piso: "p1", x: 50, y: 50 }), apoio.contasComVista({ cenaId: "c1", piso: "p1", x: 500, y: 50 }), apoio.contasComVista({ cenaId: "c1", piso: "p2", x: 50, y: 50 })], [[LIA], [], []]);

  // O canal pessoal é também das Reações, que o fecham e abrem: a escuta se religa sozinha.
  const canais = [];
  const novoCanal = (topico) => { const c = { topic: `realtime:${topico}`, ouvintes: [], on(_t, _f, fn) { c.ouvintes.push(fn); return c; }, subscribe() { c.aberto = true; return c; } }; canais.push(c); return c; };
  const sb = { realtime: { setAuth: async () => {} }, getChannels: () => canais, channel: novoCanal, removeChannel: async (c) => { canais.splice(canais.indexOf(c), 1); } };
  const guardados = [];
  const [setI, clearI] = [globalThis.setInterval, globalThis.clearInterval];
  globalThis.setInterval = (fn) => { guardados.push(fn); return guardados.length; };
  globalThis.clearInterval = (i) => { guardados[i - 1] = null; };
  const tr = V.transporteDoMapa({ cliente: async () => sb, rpc: async () => {} });
  const ouvidos = [];
  let religou = 0;
  novoCanal("sala:x:p:1");
  const sair = await tr.ouvirEventos("sala:x:p:1", ["ping"], (e, m) => ouvidos.push([e, m]), { aoReligar: () => { religou += 1; } });
  const sairDosMestres = await tr.ouvirEventos("sala:x:mestres:1", ["ping"], () => {}, { soExistente: true });
  t("o canal que já existe é aproveitado, e o dos Mestres não nasce aqui", canais.map((c) => [c.topic, c.aberto ?? false]), [["realtime:sala:x:p:1", false]]);
  canais.length = 0;
  novoCanal("sala:x:p:1");
  guardados.forEach((f) => f?.());
  canais[0].ouvintes.forEach((f) => f({ payload: { a: 1 } }));
  t("trocado o canal, a escuta passa para o novo e avisa", [ouvidos, religou], [[["ping", { a: 1 }]], 1]);
  sair();
  canais[0].ouvintes.forEach((f) => f({ payload: { a: 2 } }));
  sairDosMestres();
  t("depois de sair nada mais chega, o relógio para e o canal do outro fica", [ouvidos.length, guardados, canais.length], [1, [null, null], 1]);
  Object.assign(globalThis, { setInterval: setI, clearInterval: clearI });

  const sonda = (codigo, rede = false) => V.mapaLigado({ salaId: S, rpc: async () => { throw new ErroDaSala(codigo, { rede }); } });
  t("a sonda do mapa: ligado, desligado e banco sem o VTT", [await sonda("Operação Inválida"), await sonda("Mapa Desligado"), await sonda("Falha na Sala")], [true, false, false]);
  t("a sonda sem rede não diz desligado", await erroDe(sonda("Sem Conexão", true)), "Sem Conexão");
}

/* ============================================================ */
/* 8. As ligações                                                */
/* ============================================================ */
{
  const tela = semComentario(fonte("systems/afty/encontros/telas/EncontroTela.jsx"));
  const pagina = semComentario(fonte("nuvem/SalaPagina.jsx"));
  const mapa = semComentario(fonte("nuvem/sala-vtt.js"));
  t("a EncontroTela não importa o mapa da Sala: tudo chega por `sala`", /sala-(vtt|delegacao|arte)/.test(tela), false);
  t("sem `fonteVtt` a EncontroTela segue com o aparelho", [/const naSala = sala\?\.fonteVtt \? sala : null;/.test(tela), /naSala \? naSala\.fonteVtt\.ler\(\) : lerVttDoEncontro\(encontro\.id\)\.chave/.test(tela), /naSala\?\.fonteDeMidia\.lerBloco \?\? lerBlocoDoAparelho/.test(tela)], [true, true, true]);
  t("a página carrega o mapa e a delegação sob demanda", [/import\("\.\/sala-vtt"\)/.test(pagina), /^import .*sala-vtt/m.test(pagina), /^import .*MapaDoJogador/m.test(pagina), /^import .*sala-delegacao/m.test(pagina)], [true, false, false, false]);
  t("a página só liga o mapa com dev_vtt e no modelo 2", [/ligado: !!loja && vtt, local/.test(pagina), /const comMapa = modelo2 && vtt && /.test(pagina)], [true, true]);
  t("o ping dos Mestres usa o canal que a lista da Sala já abriu", /mestres:\$\{ep\}`, \["ping"\].*soExistente: true/s.test(pagina), true);
  t("o módulo do mapa só importa folhas: nem motor, nem tela", [...mapa.matchAll(/from "([^"]+)"/g)].map((m) => m[1]).filter((c) => /usar-encontro|redutor|afty-derive|supabase|nuvem-sync/.test(c)), []);
  const jogador = semComentario(fonte("nuvem/sala-ui/MapaDoJogador.jsx"));
  t("a tela do jogador não importa o recorte da borda nem tabela de Mestre", [/sala-mascara/.test(jogador), /sala_tokens|sala_cenas|sala_nevoa|sala_encontro/.test(jogador)], [false, false]);
  const lado = mapa.slice(mapa.indexOf("export const TABELAS_DO_JOGADOR"));
  t("o lado do jogador só lê o que é da conta", [...new Set([...lado.matchAll(/ler\("([a-z_]+)"/g)].map((m) => m[1]))].sort(), ["sala_acesso_blocos", "sala_pedidos_movimento", "sala_vista_area", "sala_vista_tokens", "salas"]);
}

/* T-61, os menores. */
{
  const FR = await import("../src/nuvem/sala-frases.js");
  const linha = (tipo, critico) => FR.fraseDaCompleta({ especie: "rolagem", dados: { combatente: "c", rolagem: { tipo, rotulo: "Adaga", total: 30, critico } } }, { combatentes: { c: "Lia" } });
  t("T-61. o Registro diz Crítico no dano, e não no teste nem sem crítico", [linha("dano", true), linha("dano", false), linha("teste", true)], ["Lia: Adaga 30 (Crítico).", "Lia: Adaga 30.", "Lia: Adaga 30."]);
  const tela = fonte("systems/afty/encontros/telas/EncontroTela.jsx");
  t("T-61. o Finalizado e o mapa do Mestre recebem os botões da Sala",
    [tela.includes("acoesSala={botoesDaSala} trilha={trilha} itensDoMapa={itensDoMapa} />;"), tela.includes("acoesDaSala={sala?.acoesTopo ?? acoesSala}"), tela.includes("acaoPrincipal={acaoPrincipal} acoesDaSala={acoesDaSala}")], [true, true, true]);
  t("T-61. quem perde o mapa sem Mestre é avisado, e a Sala que nunca teve cena não",
    fonte("nuvem/sala-ui/MapaDoJogador.jsx").includes("if (!teveCena || !avisoDaVisao) return null;"), true);
  t("T-61. o diálogo do ataque diz Crítico", fonte("systems/afty/encontros/vtt/telas/AtaqueNoMapa.jsx").includes('{ataque.critico || dano?.critico ? " · Crítico" : ""}'), true);
}

/* Revisão visual do VTT, etapa 7B: o lado do token na tela do jogador, e os retratos que não sobem de novo. */
{
  const token = (id) => ({ id, cenaId: "c1", piso: "p1", x: 1, y: 2, lado: 1, nome: id, barra: null, retrato: null, elevacao: 0, versao: 1 });
  const vistos = V.tokensDaVista([token("lia"), token("ogro"), token("novo")], {
    cenaId: "c1", piso: "p1", lados: { lia: "jogador", ogro: "inimigo" },
  });
  t("7B. o lado do token vem do resumo, sem cor, e sem lado conhecido fica nulo", vistos.map((x) => ["cor" in x, x.ladoDaMesa]), [[false, "jogador"], [false, "inimigo"], [false, null]]);
  t("7B. a vista do jogador não tem a marca de Oculto", vistos.some((x) => "oculto" in x || x.escondido), false);

  const feito = [];
  const armazem = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const abrir = () => V.criarRetratosDaSala({
    salaId: S, armazem, midia: { ligada: () => true, enviar: async () => { feito.push("enviar"); return { ok: true }; } },
    converter: async () => { feito.push("converter"); return { ok: true, bytes: new Uint8Array([1, 2, 3]) }; },
  });
  for (let i = 0; i < 2; i++) { const r = abrir(); r.atualizar({ lia: "data:image/png;base64,AAAA" }); await r.esperar(); }
  t("7B. retrato já guardado não converte nem sobe de novo", feito, ["converter", "enviar"]);
}

/* Revisão visual do VTT, etapa 14A: o mapa do jogador na página inteira, com uma barra só e nada preso embaixo dele. */
{
  const [tela, mapa, faixa, reacoes, moldura, ilhas, css] = [
    "nuvem/sala-ui/TelaDoJogador.jsx", "nuvem/sala-ui/MapaDoJogador.jsx", "systems/afty/encontros/telas/FaixaDaLuta.jsx", "nuvem/sala-ui/ReacoesDoJogador.jsx",
    "systems/afty/encontros/vtt/telas/MolduraDoMapa.jsx", "systems/afty/encontros/vtt/telas/usar-ilhas.js", "systems/afty/encontros/vtt/telas/vtt.css",
  ].map((f) => fonte(f).replaceAll("\r", ""));
  t("14A. a faixa, os avisos, as reações e o painel têm lugar por cima do mapa, e uma vez só cada", [
    (tela.match(/<FaixaDaLuta /g) ?? []).length, tela.includes("lugar={noMapa?.barra}"), tela.includes("createPortal(<div className=\"ec-avisos\">{avisos}</div>, noMapa.avisos)"),
    tela.includes("lugar={noMapa?.avisos}"), tela.includes("createPortal(painelDaSala, noMapa.painel)"), tela.includes("{!noMapa && painelDaSala && "),
  ], [1, true, true, true, true, true]);
  t("14A. a faixa se desenha na barra ou no lugar de sempre, nunca nos dois", faixa.includes('return lugar ? createPortal(faixa, lugar) : <div className="afty-ficha ec-faixa-raiz">{faixa}</div>;'), true);
  t("14A. mudar de lugar não remonta as reações, que perderiam a resposta em andamento", [/key=\{JSON\.stringify\(\[retrato\.eu\.conta, epoca, faixa\.rodada, [^\n]*\n[^\n]*lugar=/.test(tela), reacoes.includes("createPortal(")], [true, true]);
  t("14A. a barra só existe com as ilhas e o lugar da tela, e a página inteira só com a moldura flutuante", [
    moldura.includes("const comBarra = flutuante && Boolean(aoLugarDaBarra);"), mapa.includes('useLugar(visivel, moldura === "flutuante")'),
  ], [true, true]);
  t("14A. na barra não há segundo Voltar nem segundo Encerrar", [
    tela.includes("{!fichaAberta && !colega && !noMapa && ("), moldura.includes("const turno = flutuante && !comBarra && itensDoTurno("),
  ], [true, true]);
  t("14A. o painel da Sala divide o lugar e a camada do Voltar com o da direita", [
    moldura.includes("if (salaAberta) painelDaSala.fechar();"), moldura.includes('if (salaAberta && painelAberto) setPainelAberto("");'), tela.includes("useCamadaDeVoltar(painelAberto && !noMapa && !larga()"),
  ], [true, true, true]);
  t("14A. embaixo do mapa inteiro a página não recebe foco, e a ficha do colega fecha o mapa antes", [tela.includes('inert={noMapa ? "" : undefined}'), tela.includes("noMapa.fecharMapa(() => setColega(id))")], [true, true]);
  t("14A. a ilha de Piso não existe com um piso só, e conta como peça de cima", [
    mapa.includes("{pisos.length > 1 && ("), moldura.includes("{comBarra && (controles || portaNaIlha) && ("), ilhas.includes('[".vtt-piso", { lado: "cima" }]'),
  ], [true, true, true]);
  t("14A. o desenho da barra é só dela", css.includes(".vtt-barra") && !/^\.ec-faixa/m.test(css), true);
}

/* Revisão visual do VTT, etapa 14B: o botão na porta usa só o que a vista trouxe, e o pedido sai como antes. */
{
  const L = await import("../src/systems/afty/encontros/vtt/telas/lugar-das-portas.js").catch(() => ({ portasAoAlcance: () => null, nomesDasPortas: () => null }));
  const cabecalho = { cenaId: "c1", piso: "p1", nome: "Torre", largura: 700, altura: 700, grade: { celulaPx: 70, metrosPorCelula: 1.5 }, ambiente: { luz: "plena" } };
  // A secreta vem da projeção como parede. Aqui ela é a parede de x 400, colada no token.
  const cena = V.cenaDaVista({ elementos: {
    cabecalho, paredes: [{ a: [400, 300], b: [400, 370] }],
    portas: [{ id: "d1", a: [300, 400], b: [370, 400], estado: "fechada" }, { id: "d2", a: [270, 300], b: [270, 370], estado: "trancada" }, { id: "d3", a: [300, 180], b: [370, 180], estado: "fechada" }],
  } });
  const lia = { id: "lia", nome: "Lia", x: 335, y: 335 };
  const perto = L.portasAoAlcance(cena.pisos[0].portas, [lia], 70);
  t("14B. a secreta, a trancada e a que está a mais de uma casa não têm botão nem nome", [perto?.map((p) => p.id), Object.keys(L.nomesDasPortas(perto ?? [], 70) ?? {})], [["d1"], ["d1"]]);
  const mapa = semComentario(fonte("nuvem/sala-ui/MapaDoJogador.jsx"));
  t("14B. quem assiste não tem botão, e as duas molduras usam a mesma conta", [
    mapa.includes('papel === "jogador" ? vista.comMinhasPortas(atual.cenaId, atual.piso, cena.pisos[0].portas) : []'), mapa.split("portasAoAlcance(").length - 1, mapa.includes("{!ilhas && portas.map((p) => {"),
  ], [true, 1, true]);
  t("14B. o pedido leva a porta e o token dela, e a ação do banco é a de antes", [
    mapa.includes('vista.abrirPorta(id, p.por.id, { ...atual, aberta: p.estado !== "aberta" })'),
    fonte("nuvem/sala-vtt.js").includes('p_combatente: a.combatente ?? null, p_cena_id: a.cenaId, p_piso: a.piso, p_porta: a.porta, p_estado: a.estado'),
  ], [true, true]);
}

/* A porta que sai de vista ao ser fechada (2026-12-25): a projeção guarda o último estado visto, e o botão segue a resposta do banco. */
{
  const b = bancoFalso();
  let epoca = 1;
  const naVista = (estado, extra = []) => { b.tabelas.sala_vista_area = [{ cena_id: "c1", piso: "p1", epoca, area: { ...areaDe(0, 700), elementos: { ...areaDe(0, 700).elementos, portas: [{ id: "d1", a: [1024, 500], b: [1024, 600], estado }, ...extra] } } }]; };
  naVista("fechada");
  const v = V.criarVistaDaSala({ salaId: S, conta: LIA, papel: "jogador", epocaVista: () => epoca, transporte: b.transporte, armazem: null, relogio: relogioFalso(), midia: { ligada: () => false } });
  await v.pronto;
  const portas = () => v.comMinhasPortas("c1", "p1", v.vistaDoPiso("c1", "p1")?.cena.pisos[0].portas ?? []).map((p) => p.estado);
  const noMapa = () => v.vistaDoPiso("c1", "p1").cena.pisos[0].portas[0].estado;
  const acionar = async () => { const r = await v.abrirPorta("d1", "lia", { cenaId: "c1", piso: "p1", aberta: portas()[0] !== "aberta" }); await v.reler(); return r.ok; };
  const pedidos = () => b.rpcs.filter(([n]) => n === "abrir_porta").map(([, a]) => a.p_estado);
  b.recusas.abrir_porta = "Operação Inválida";
  t("porta só lembrada: a recusa não muda o botão", [await acionar(), portas()], [false, ["fechada"]]);
  delete b.recusas.abrir_porta;
  b.rpcs.length = 0;
  t("porta só lembrada: aberta, o botão passa a Fechar e o desenho segue o que a vista contou", [await acionar(), portas(), noMapa()], [true, ["aberta"], "fechada"]);
  await acionar();
  t("porta só lembrada: o segundo pedido fecha", [pedidos(), portas()], [["aberta", "fechada"], ["fechada"]]);
  await acionar();
  naVista("aberta");
  await v.reler();
  naVista("fechada");
  await v.reler();
  t("a vista que traz outro estado encerra a resposta, também quando volta ao de antes", portas(), ["fechada"]);
  await acionar();
  epoca = 2;
  naVista("fechada");
  await v.reler();
  t("a época nova esquece a resposta", portas(), ["fechada"]);
  v.desligar();
}

/* Só a porta que ele vê (autor, 2026-12-25): o botão sai da área que a projeção de verdade manda, e do caminho até o token. */
{
  const { projetarVista } = await import("../src/systems/afty/encontros/vtt/projecao.js");
  const L = await import("../src/systems/afty/encontros/vtt/telas/lugar-das-portas.js");
  const parede = (id, a, b, extra = {}) => ({ id, a, b, tipo: "parede", ...extra });
  const tok = (id, x, y, extra = {}) => ({ id, cenaId: "c", piso: "t", tipo: "personagem", dono: LIA, nome: id, x, y, elevacao: 0, pv: 9, pvMax: 9, ...extra });
  /* A porta `d` numa parede em pé, e a `v` do outro lado, encostada na quina dela. */
  const DUAS = { paredes: [parede("w1", [1216, 0], [1216, 896]), parede("w2", [1216, 960], [1216, 2048])], portas: [{ id: "d", a: [1216, 896], b: [1216, 960] }, { id: "v", a: [1216, 960], b: [1280, 960] }] };
  const vista = ({ tokens, estados = {}, luz = "plena", luzes = [], opcoes = {}, donos, ...piso }, antes = null) => {
    const base = { ...DUAS, ...piso };
    const cena = normalizarCena({ id: "c", nome: "T", largura: 2048, altura: 2048, grade: { celulaPx: 64, metrosPorCelula: 1.5 }, ambiente: { luz }, pisos: [{
      id: "t", nome: "T", ordem: 0, luzes, paredes: base.paredes, portas: base.portas.map((p) => ({ ...p, estado: estados[p.id] ?? "fechada" })),
    }] });
    return projetarVista({ cena, piso: "t", tokens, visoes: {}, donos }, { conta: LIA, papel: "jogador", controla: tokens.filter((x) => x.dono === LIA).map((x) => x.id) },
      { ...opcoes, memoriaAnterior: antes?.memoria ?? null, elementosAnteriores: antes?.elementos ?? null }).area;
  };
  const doPiso = (area) => V.cenaDaVista(area).pisos[0].portas;
  const botoes = (area, meus) => L.portasAoAlcance(doPiso(area), meus, 64, V.olharDasPortas?.(area, doPiso(area))).map((p) => `${p.id}:${p.estado}:${p.por.id}`);
  const lia = tok("lia", 1184, 928);
  const fechada = vista({ tokens: [lia] });
  t("porta vista: a fechada encostada tem botão, e a de trás, que só encosta na quina, não", [doPiso(fechada).map((p) => p.id), botoes(fechada, [lia])], [["d", "v"], ["d:fechada:lia"]]);
  const aberta = vista({ tokens: [lia], estados: { d: "aberta" } }, fechada);
  t("porta vista: aberta, ela segue com o botão, e a de trás aparece", botoes(aberta, [lia]), ["d:aberta:lia", "v:fechada:lia"]);
  t("porta vista: fechada de novo, a de trás some", botoes(vista({ tokens: [lia] }, aberta), [lia]), ["d:fechada:lia"]);
  const colada = tok("lia", 1217, 928);
  t("porta vista: a 1 px dela, de cima dela e do lado de lá", [colada, tok("lia", 1216, 928), tok("lia", 1248, 928)].map((x) => botoes(vista({ tokens: [x] }, aberta), [x]).filter((b) => b.startsWith("d:")).length), [1, 1, 1]);
  const viela = { paredes: [parede("w1", [600, 600], [700, 700]), parede("w2", [745, 745], [845, 845])], portas: [{ id: "g", a: [700, 700], b: [745, 745] }] };
  const [deCa, deLa] = [tok("lia", 745, 700), tok("lia", 700, 745)];
  t("porta vista: a diagonal, dos dois lados, fechada e aberta", [deCa, deLa].flatMap((x) => ["fechada", "aberta"].map((e) => botoes(vista({ ...viela, tokens: [x], estados: { g: e } }), [x]).length)), [1, 1, 1, 1]);
  const atras = { paredes: [parede("w1", [1216, 0], [1216, 2048])], portas: [{ id: "v", a: [1216, 960], b: [1280, 960] }] };
  const rui = tok("rui", 1248, 900, { dono: RUI });
  const junto = vista({ ...atras, tokens: [lia, rui], donos: { lia: LIA, rui: RUI }, opcoes: { visaoCompartilhada: true } });
  t("Visão Compartilhada: a porta que só o colega vê não ganha o botão de quem está atrás da parede", [doPiso(junto).map((p) => p.id), botoes(junto, [lia])], [["v"], []]);
  const lobo = tok("lobo", 1248, 928);
  const dois = vista({ ...atras, tokens: [lia, lobo] });
  t("dois tokens da conta: a porta fica com o que a vê, e não com o primeiro ao alcance", botoes(dois, [lia, lobo]), ["v:fechada:lobo"]);
  const janela = vista({ ...atras, paredes: [parede("w1", [1216, 0], [1216, 2048], { tipo: "janela" })], tokens: [lia] });
  t("porta vista: pela janela conta", botoes(janela, [lia]), ["v:fechada:lia"]);
  const escuro = { luz: "escuridao", luzes: [{ id: "l", x: 1400, y: 928, raioClaroM: 3, raioPenumbraM: 6, ligada: true }] };
  const claro = vista({ ...escuro, tokens: [lia], estados: { d: "aberta" } });
  const apagou = vista({ ...escuro, tokens: [lia] }, claro);
  t("no escuro: a luz que vinha pela porta mostra o botão, e sem ela não há área", [botoes(claro, [lia]).includes("d:aberta:lia"), apagou.poligono.length, doPiso(apagou).find((p) => p.id === "d").estado, botoes(apagou, [lia])], [true, 0, "aberta", []]);
  const noEscuro = tok("lia", 1184, 928, { sentidos: { visaoNoEscuro: 9 } });
  t("no escuro: quem tem Visão no Escuro vê a porta", botoes(vista({ ...escuro, tokens: [noEscuro] }), [noEscuro]), ["d:fechada:lia"]);

  /* Quem fechou a porta por onde vinha a luz continua podendo abri-la, enquanto não sai do lugar. */
  const b = bancoFalso();
  const naLinha = (x) => { b.tabelas.sala_vista_tokens = [{ combatente: "lia", cena_id: "c", piso: "t", x, y: 928, elevacao: 0, versao: 1, lado: 1, nome: "Lia", barra: null, retrato: null, epoca: 1 }]; };
  const mandar = (area) => { b.tabelas.sala_vista_area = [{ cena_id: "c", piso: "t", epoca: 1, area }]; };
  naLinha(1184);
  mandar(claro);
  // A vista nova chega antes da resposta do banco: o botão não pode sumir no meio.
  let noMeio = null;
  const rpc = async (nome, args) => { if (nome === "abrir_porta") { mandar(apagou); await v.reler(); noMeio = agora(); } return b.transporte.rpc(nome, args); };
  const v = V.criarVistaDaSala({ salaId: S, conta: LIA, papel: "jogador", epocaVista: () => 1, transporte: { ...b.transporte, rpc }, armazem: null, relogio: relogioFalso(), midia: { ligada: () => false } });
  await v.pronto;
  const agora = () => {
    const { area, cena } = v.vistaDoPiso("c", "t");
    const portas = v.comMinhasPortas("c", "t", cena.pisos[0].portas);
    return L.portasAoAlcance(portas, v.ler().tokens, 64, V.olharDasPortas?.(area, portas)).filter((p) => p.id === "d").map((p) => p.estado);
  };
  const mexer = (aberta) => v.abrirPorta("d", "lia", { cenaId: "c", piso: "t", aberta });
  await mexer(false);
  t("fechou e ficou no escuro: o botão não pisca, e passa a Abrir", [noMeio?.length, agora()], [1, ["fechada"]]);
  naLinha(1248);
  await v.reler();
  naLinha(1183);
  await v.reler();
  t("saiu do lugar: a porta que ele não vê perde o botão", agora(), []);
  v.desligar();
}

if (bad.length) { console.log(`${bad.length} FALHARAM, ${ok} passaram:\n` + bad.map((x) => "  - " + x).join("\n")); process.exit(1); }
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

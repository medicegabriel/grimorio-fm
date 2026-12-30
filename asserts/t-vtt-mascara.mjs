/* T-69 (2026-12-21, E-36, D-19 = A). A arte do mapa por participante na Sala: src/nuvem/sala-mascara.js e sala-arte.js.
   1 a 4: as peças puras, com a máscara conferida ponto a ponto por uma conta independente. 5: a inspeção da rede, com o
   projetor e a projeção de verdade contra um banco e um R2 de mentira que recusam o mesmo que os de verdade. O arquivo de mentira
   leva a lista dos quadrados que mostra, então dá para conferir o que cada GET entregaria. Os pixels de verdade foram
   conferidos no Chrome (docs/a-fazer.md, T-69). */
import { register } from "node:module";
import { readFileSync } from "node:fs";

register("data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.js'))return n(s+'.js',c);throw e}}", import.meta.url);

await import("../src/systems/afty/afty-derive.js");
const M = await import("../src/nuvem/sala-mascara.js");
const A = await import("../src/nuvem/sala-arte.js");
const P = await import("../src/nuvem/sala-projetor.js");
const S = await import("../src/nuvem/sala-midia.js");
const { manifestoDaImagem } = await import("../src/systems/afty/encontros/vtt/telas/mapas.js");

const bad = [];
let ok = 0;
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)?.slice(0, 600)} != ${JSON.stringify(esperado)?.slice(0, 600)}`);
};
console.warn = () => {};
const ler = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");

/* ---------- a conta independente: um ponto da cena está em A ∪ M? ---------- */
const emA = (poligono, x, y) => {
  let voltas = 0;
  for (const anel of poligono) for (let i = 0; i < anel.length; i++) {
    const [x1, y1] = anel[i];
    const [x2, y2] = anel[(i + 1) % anel.length];
    if ((y1 > y) !== (y2 > y) && x1 + ((y - y1) / (y2 - y1)) * (x2 - x1) > x) voltas++;
  }
  return voltas % 2 === 1;
};
const emM = (m, x, y) => m.faixas.some(([l, a, b]) => Math.floor(y / m.celulaPx) === l && Math.floor(x / m.celulaPx) >= a && Math.floor(x / m.celulaPx) <= b);
const dentroDe = (area, x, y) => emA(area.poligono, x, y) || emM(area.memoria, x, y);
const NADA = { celulaPx: 64, faixas: [] };
const quadro = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/* Cada quadrado aceito, em 11 por 11 pontos: quantos deles têm algum ponto fora, e quantos recusados não tinham motivo. */
function conferir(area, geo) {
  const q = M.quadradosDentro(area, geo);
  let vazam = 0;
  let sobram = 0;
  let aceitos = 0;
  for (let l = 0; l < q.linhas; l++) for (let c = 0; c < q.colunas; c++) {
    let tudo = true;
    for (let i = 0; i < 11 && tudo; i++) for (let j = 0; j < 11 && tudo; j++) {
      const u = c + (Math.min(c + 1, geo.fimX) - c) * (0.001 + (j * 0.998) / 10);
      const v = l + (Math.min(l + 1, geo.fimY) - l) * (0.001 + (i * 0.998) / 10);
      if (!dentroDe(area, geo.x + u * geo.qx, geo.y + v * geo.qy)) tudo = false;
    }
    const aceito = q.dentro[l * q.colunas + c] === 1;
    if (aceito) aceitos++;
    if (aceito && !tudo) vazam++;
    if (!aceito && tudo) sobram++;
  }
  return { aceitos, vazam, sobram };
}
const geoDe = (w, h, extra = {}) => M.geometriaDaArte({ x: 0, y: 0, largura: w, altura: h, rotacao: 0, ...extra }, manifestoDaImagem(w, h));

/* ================================================================ 1. o arquivo e o modo */
{
  const fontes = ["../src/nuvem/sala-mascara.js", "../src/nuvem/sala-arte.js", "../src/nuvem/sala-ui/ControlesDaSala.jsx", "./t-vtt-mascara.mjs"].map(ler);
  t("1. sem travessão", fontes.some((f) => f.includes(String.fromCharCode(0x2014))), false);
  t("1. a tela do jogador não baixa o recorte: sala-arte só importa a mídia", [...fontes[1].matchAll(/^import .* from "([^"]+)";$/gm)].map((m) => m[1]), ["./sala-midia.js"]);
  t("1. o encaixe tem o que o projetor chama", Object.keys(M.criarMascara({ salaId: "s", transporte: {}, base: null })).sort(), ["aviso", "ciclo", "desligar", "gravada", "ligar", "perdeu", "preparar"]);
  t("1. o Estrito é o padrão, e só o texto certo liga o Padrão", [null, {}, { regras: {} }, { regras: { arteDoMapa: "estrito" } }, { regras: { arteDoMapa: true } }, { regras: { arteDoMapa: "padrao" } }].map(A.arteDoMapa),
    ["estrito", "estrito", "estrito", "estrito", "estrito", "padrao"]);
  const semRegras = A.comArteDoMapa({ id: "e" }, "padrao");
  t("1. as regras que faltam entram com um modo que o banco aceita", semRegras, { id: "e", regras: { modo: "naVez", excecoes: {}, arteDoMapa: "padrao" } });
  const cheio = { id: "e", regras: { modo: "livre", excecoes: { a: 1 }, visao: { x: true } } };
  t("1. o resto das regras fica", A.comArteDoMapa(A.comArteDoMapa(cheio, "padrao"), "estrito"), cheio);
  t("1. sem mudança devolve o mesmo Encontro", [A.comArteDoMapa(cheio, "estrito") === cheio, A.comArteDoMapa(semRegras, "padrao") === semRegras], [true, true]);
  const uuid = (n) => `00000000-0000-4000-8000-00000000000${n}`;
  const caminho = A.caminhoMascarado({ sala: uuid(1), conta: uuid(2), cenaId: "c1", piso: "p", bloco: 9 });
  t("1. o caminho é fixo e o banco o lê como vista da conta", [caminho, S.lerCaminho(caminho)],
    [`${uuid(1)}/vistas/${uuid(2)}/c1/p/9-00000000.webp`, { tipo: "vista", sala: uuid(1), conta: uuid(2), cena: "c1", piso: "p", bloco: 9 }]);
  t("1. o vazio é um WebP limpo", [S.ehWebp(M.VAZIO_WEBP), S.webpLimpo(M.VAZIO_WEBP), M.VAZIO_WEBP.length], [true, true, 34]);
}

/* ================================================================ 2. os quadrados, ponto a ponto */
{
  const geo = geoDe(1024, 768);
  t("2. a cena toda: todos os quadrados e blocos inteiros", [conferir({ poligono: [quadro(0, 0, 1024, 768)], memoria: NADA }, geo), M.mascarasDosBlocos({ poligono: [quadro(0, 0, 1024, 768)], memoria: NADA }, geo).inteiros],
    [{ aceitos: 64 * 48, vazam: 0, sobram: 0 }, [0, 1, 8, 9]]);
  t("2. área nenhuma, nada", M.mascarasDosBlocos({ poligono: [], memoria: NADA }, geo), { inteiros: [], borda: {} });
  t("2. a borda no meio do quadrado arredonda para dentro", conferir({ poligono: [quadro(8, 8, 1000, 760)], memoria: NADA }, geo), { aceitos: 61 * 46, vazam: 0, sobram: 0 });

  // Uma cunha de sombra de 3 px que não pega canto nem centro de quadrado nenhum.
  const cunha = [[0, 0], [1024, 0], [1024, 768], [0, 768], [0, 101], [1020, 100], [0, 99]];
  const c = conferir({ poligono: [cunha], memoria: NADA }, geo);
  t("2. a cunha fina tira os quadrados por onde passa", [c.vazam, c.aceitos], [0, 64 * 48 - 64]);
  // Um buraco de 4 px dentro de um quadrado só (par e ímpar).
  t("2. o buraco dentro de um quadrado tira o quadrado", conferir({ poligono: [quadro(0, 0, 1024, 768), quadro(101, 101, 105, 105)], memoria: NADA }, geo).aceitos, 64 * 48 - 1);

  // Só a memória, e uma parte em cada uma.
  t("2. as células da memória valem inteiras", conferir({ poligono: [], memoria: { celulaPx: 64, faixas: [[0, 0, 3], [1, 2, 2]] } }, geo), { aceitos: 5 * 16, vazam: 0, sobram: 0 });
  t("2. A de um lado e M do outro do mesmo quadrado", conferir({ poligono: [quadro(0, 0, 70, 64)], memoria: { celulaPx: 70, faixas: [[0, 1, 1]] } }, geo).sobram, 0);
  t("2. com um fio entre os dois, não", conferir({ poligono: [quadro(0, 0, 69, 64)], memoria: { celulaPx: 70, faixas: [[0, 1, 1]] } }, geo).vazam, 0);

  // A ponta da imagem que não fecha 16 px.
  const torto = geoDe(1000, 700);
  t("2. o quadrado da ponta vale até onde a imagem vai", [conferir({ poligono: [quadro(0, 0, 1000, 700)], memoria: NADA }, torto), M.mascarasDosBlocos({ poligono: [quadro(0, 0, 1000, 700)], memoria: NADA }, torto).inteiros],
    [{ aceitos: 63 * 44, vazam: 0, sobram: 0 }, [0, 1, 8, 9]]);

  // Estrelas sorteadas (sem sorte de verdade: a semente é fixa), com memória, escala quebrada e o mapa fora da origem.
  let semente = 7;
  const sorte = () => { semente = (semente * 48271) % 2147483647; return semente / 2147483647; };
  let vazam = 0;
  let sobram = 0;
  let aceitos = 0;
  for (let caso = 0; caso < 24; caso++) {
    const largura = 700 + Math.floor(sorte() * 900);
    const manifesto = manifestoDaImagem(1024, 768);
    const g = M.geometriaDaArte({ x: Math.round(sorte() * 90) - 45, y: sorte() * 60, largura, altura: (largura * 768) / 1024, rotacao: 0 }, manifesto);
    const [cx, cy] = [sorte() * largura, sorte() * largura * 0.75];
    const anel = Array.from({ length: 60 }, (_, i) => { const r = 40 + sorte() * 500; const a = (i / 60) * 2 * Math.PI; return [Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))]; });
    const cel = 50 + Math.floor(sorte() * 40);
    const memoria = { celulaPx: cel, faixas: Array.from({ length: 8 }, (_, l) => { const a = Math.floor(sorte() * 8); return [l, a, a + Math.floor(sorte() * 6)]; }) };
    const r = conferir({ poligono: [anel], memoria }, g);
    vazam += r.vazam; sobram += r.sobram; aceitos += r.aceitos;
  }
  t("2. 24 áreas sorteadas: nenhum quadrado mostra ponto de fora", [vazam, aceitos > 10_000], [0, true]);
  t("2. e quase nenhum é recusado à toa (fio mais fino que a amostra)", sobram / aceitos < 0.01, true);

  const grande = M.geometriaDaArte({ x: 0, y: 0, largura: 8192, altura: 8192 }, manifestoDaImagem(8192, 8192));
  const anel = Array.from({ length: 1500 }, (_, i) => { const r = 1500 + (i % 7) * 300; const a = (i / 1500) * 2 * Math.PI; return [Math.round(4000 + r * Math.cos(a)), Math.round(4000 + r * Math.sin(a))]; });
  const area = { poligono: [anel], memoria: { celulaPx: 70, faixas: Array.from({ length: 60 }, (_, l) => [l, 5, 90]) } };
  M.quadradosDentro(area, grande);
  const antes = performance.now();
  M.quadradosDentro(area, grande);
  t("2. o mapa de 8192 px com 1.500 vértices cabe no fio da tela", performance.now() - antes < 400, true);
  if (process.env.MEDIR) console.log("quadradosDentro 8192:", (performance.now() - antes).toFixed(1), "ms");
}

/* ================================================================ 3. a grade que não serve, a máscara e o que apagar */
{
  const m = manifestoDaImagem(1024, 1024);
  const mapa = { x: 0, y: 0, largura: 1024, altura: 1024, rotacao: 0 };
  const serve = (x, man = m) => M.geometriaDaArte(x, man) !== null;
  t("3. girado, esticado, sem manifesto ou com recorte que parte o bloco: sem arte", [serve(mapa), serve({ ...mapa, rotacao: 360 }), serve({ ...mapa, rotacao: 90 }), serve({ ...mapa, altura: 900 }), serve({ ...mapa, altura: 1024.6 }), serve(mapa, null), serve(mapa, { ...m, lado: 700 })],
    [true, true, false, false, true, false, false]);
  const g8 = M.geometriaDaArte({ ...mapa, largura: 4096, altura: 4096 }, manifestoDaImagem(8192, 8192));
  t("3. a imagem de 8192 usa o nível dos jogadores", [g8.nivel, g8.qx, g8.fimX, g8.largura, g8.blocosPorTile], [1, 16, 256, 4096, 4]);

  const geo = geoDe(1000, 700);
  const { inteiros, borda } = M.mascarasDosBlocos({ poligono: [quadro(0, 0, 600, 40)], memoria: NADA }, geo);
  t("3. só a borda é mascarada", [inteiros, [...borda.keys()]], [[], [0, 1]]);
  t("3. a máscara do primeiro: duas linhas cheias e o resto vazio", [borda.get(0).slice(0, 24), borda.get(0).length], ["ffffffffffffffff00000000", 256]);
  const apagados = M.faixasAApagar(borda.get(1), 488, 512);
  const pinta = new Uint8Array(488 * 512).fill(1);
  for (const [x, y, w, h] of apagados) for (let l = y; l < Math.min(512, y + h); l++) for (let c = x; c < Math.min(488, x + w); c++) pinta[l * 488 + c] = 0;
  let sobrou = 0;
  let deFora = 0;
  pinta.forEach((v, i) => { if (v) { sobrou++; if (512 + (i % 488) >= 600 || Math.floor(i / 488) >= 40) deFora++; } });
  t("3. depois de apagar, só sobra o que é da área", [sobrou, deFora], [80 * 32, 0]);
}

/* ================================================================ 4. a porta recortada */
{
  const porta = (a, b) => ({ id: "d", a, b, estado: "fechada" });
  const area = { poligono: [quadro(0, 0, 500, 500)], memoria: NADA };
  t("4. dentro da área fica inteira", M.recortarPorta(porta([100, 100], [164, 100]), area), porta([100, 100], [164, 100]));
  t("4. na borda da área, de pé ou inclinada, fica", [M.recortarPorta(porta([500, 100], [500, 164]), area)?.b, M.recortarPorta(porta([501, 100], [500, 164]), area)?.b], [[500, 164], [500, 164]]);
  t("4. a que atravessa a borda fica só com o lado de dentro", M.recortarPorta(porta([460, 100], [560, 100]), area)?.b, [500, 100]);
  t("4. na ordem contrária também", M.recortarPorta(porta([560, 100], [460, 100]), area)?.a, [500, 100]);
  t("4. fora, some", M.recortarPorta(porta([600, 100], [664, 100]), area), null);
  t("4. que só encosta de ponta, some", M.recortarPorta(porta([500, 700], [500, 502]), area), null);
  t("4. na célula da memória, o trecho dela", M.recortarPorta(porta([600, 32], [700, 32]), { poligono: [], memoria: { celulaPx: 64, faixas: [[0, 10, 10]] } }), porta([640, 32], [700, 32]));
  t("4. dois trechos: o maior", M.recortarPorta(porta([0, 50], [400, 50]), { poligono: [quadro(0, 0, 60, 100), quadro(200, 0, 330, 100)], memoria: NADA }), porta([200, 50], [330, 50]));
  t("4. a borda partida em vários vértices vale inteira", M.recortarPorta(porta([500, 0], [500, 200]), { poligono: [[[0, 0], [500, 0], [500, 70], [500, 130], [500, 300], [0, 300]]], memoria: NADA })?.b, [500, 200]);
  t("4. as paredes e o resto da área passam como vieram", M.areaRecortada({ ...area, elementos: { paredes: [1], portas: [porta([600, 0], [700, 0])], x: 2 } }).elementos, { paredes: [1], portas: [], x: 2 });
}

/* ================================================================ 5. a inspeção da rede */

let noAr = 0;
const quieto = async () => { for (let n = 0; n < 6;) { await new Promise((r) => setImmediate(r)); n = noAr ? 0 : n + 1; } };
// O SHA-256 sai noutro fio: sem contar com ele o relógio de mentira andaria com um envio no meio.
const digest = crypto.subtle.digest.bind(crypto.subtle);
crypto.subtle.digest = async (...x) => { noAr++; try { return await digest(...x); } finally { noAr--; } };
const SALA = "00000000-0000-4000-8000-0000000000aa";
const LIA = "00000000-0000-4000-8000-0000000000b1";
const RUI = "00000000-0000-4000-8000-0000000000b2";
const SHA = "ab".repeat(32);

/* Um WebP de mentira que o site aceita, com um texto dentro. */
function webpCom(texto) {
  const dados = new TextEncoder().encode(texto);
  const n = dados.length + (dados.length & 1);
  const b = new Uint8Array(20 + n);
  b.set(new TextEncoder().encode("RIFF"), 0);
  b.set(new TextEncoder().encode("WEBPVP8L"), 8);
  new DataView(b.buffer).setUint32(4, 12 + n, true);
  new DataView(b.buffer).setUint32(16, dados.length, true);
  b.set(dados, 20);
  return b;
}
const conteudo = (b) => (b.length === M.VAZIO_WEBP.length && b.every((x, i) => x === M.VAZIO_WEBP[i]) ? { vazio: true } : JSON.parse(new TextDecoder().decode(b.subarray(20)).replace(/\0+$/, "")));

/* A cena: 1024 por 1024 px, uma imagem de 2048 (4 por 4 blocos de 256 px da cena) e uma parede de pé em x = 640, na linha da grade, com uma porta
   fechada no meio dela. */
function mundo({ base = "https://midia.test", cota = Infinity, girado = false, semImagem = false, atravessada = false } = {}) {
  let agora = 1_000_000;
  let timers = [];
  const relogio = {
    agora: () => agora,
    depois(fn, ms) { const x = { em: agora + ms, fn }; timers.push(x); return () => { timers = timers.filter((y) => y !== x); }; },
    pendentes: () => timers.length,
    async avancar(ms) {
      const ate = agora + ms;
      await quieto();
      for (;;) {
        const x = timers.filter((y) => y.em <= ate).sort((a, b) => a.em - b.em)[0];
        if (!x) break;
        timers = timers.filter((y) => y !== x);
        agora = Math.max(agora, x.em);
        x.fn();
        await quieto();
      }
      agora = ate;
    },
  };
  const parede = (id, x1, y1, x2, y2) => ({ id, a: [x1, y1], b: [x2, y2], tipo: "parede" });
  const s = {
    versao: 1, rede: [], registro: new Map(), maior: new Map(), semEnvios: false, r2: new Map(), ops: new Map(), vistas: new Map(), cota, mandato: true, r2Cai: false, naHora: null, noEnvio: null, recortes: 0, peso: 400, velhas: 0, demora: null, listaCai: false, listaPendura: false,
    tabelas: {
      sala_encontro: [{ versao: 1, documento: { combatentes: [["pj", "Lia"], ["px", "Rui"]].map(([id, nome]) => ({ id, tipo: "personagem", nome, iniciativa: {} })) } }],
      sala_cenas: [{ cena_id: "c1", versao: 1, dados: {
        largura: 1024, altura: 1024, grade: { celulaPx: 64, metrosPorCelula: 1.5 }, ambiente: { luz: "plena" },
        pisos: [{ id: "p", mapas: [{ midia: SHA, x: 0, y: 0, largura: 1024, altura: 1024, rotacao: girado ? 90 : 0 }],
          paredes: [parede("w1", 640, 0, 640, 480), parede("w2", 640, 544, 640, 1024)],
          portas: [{ id: "d1", a: [640, 480], b: [640, 544], estado: "fechada" }, ...(atravessada ? [{ id: "d2", a: [608, 1000], b: [704, 1000], estado: "fechada" }] : [])] }] } }],
      sala_tokens: [["pj", 200], ["px", 800]].map(([combatente, x]) => ({ combatente, cena_id: "c1", piso: "p", x, y: 512, elevacao: 0, escondido: false, versao: 1 })),
      sala_nevoa: [], sala_delegacoes: [], sala_memorias: [],
      sala_membros: [["m", "mestre", "M"], [LIA, "jogador", "Lia"], [RUI, "jogador", "Rui"]].map(([conta, papel, nome]) => ({ conta, papel, nome, epoca_vista: 1 })),
      sala_resumos: [["pj", LIA, "Lia"], ["px", RUI, "Rui"]].map(([combatente, dono, nome]) => ({ combatente, tipo: "personagem", dono, visao: null, nome, atualizado_em: "t1" })),
    },
  };
  const erro = (codigo) => Object.assign(new Error(codigo), { codigo });
  // Como em midia_recusa: cada caminho conta pelo maior tamanho que já teve, então o vazio por cima não devolve cota.
  const usado = (caminho, bytes) => [...s.maior].reduce((n, [c, b]) => n + (c === caminho ? 0 : b), 0) + Math.max(s.maior.get(caminho) ?? 0, bytes);
  const transporte = {
    async rpc(nome, args) {
      noAr++;
      try {
        await new Promise((r) => setImmediate(r));
        if (nome === "assumir_projetor") return { mandato: s.mandato, venceEm: new Date(agora + 10_000).toISOString(), versaoCanonica: s.versao };
        if (nome === "gravar_vistas") { // a versão canônica tem de ser a de agora, como no banco
          if (args.p_versao_canonica !== s.versao) { s.velhas++; throw erro("Vista Velha"); }
          for (const i of args.p_lote) { s.rede.push({ que: "vista", conta: i.conta, em: agora }); s.vistas.set(i.conta, i); }
          const resposta = { gravadas: args.p_lote.length, recusadas: [] };
          if (s.demora) { noAr--; await s.demora(); noAr++; }
          return resposta;
        }
        if (nome === "registrar_midia") { // o que o salas.sql faz: a operação repetida não refaz nada, e a cota não conta a linha trocada
          if (s.ops.has(args.p_op)) return s.ops.get(args.p_op);
          if (!S.lerCaminho(args.p_caminho) || args.p_sala !== SALA) throw erro("Operação Inválida");
          if (s.semEnvios) throw erro("Limite de Envios do Dia");
          if (usado(args.p_caminho, args.p_bytes) > s.cota) throw erro("Sala Sem Espaço");
          s.maior.set(args.p_caminho, Math.max(s.maior.get(args.p_caminho) ?? 0, args.p_bytes));
          s.registro.set(args.p_caminho, args);
          s.ops.set(args.p_op, {});
          return {};
        }
        if (nome === "emitir") { s.rede.push({ que: "evento", conta: args.p_conta, evento: args.p_evento, ...args.p_payload, em: agora }); return {}; }
        throw erro(nome);
      } finally { noAr--; }
    },
    async ler(tabela) { if (tabela === "sala_midia" && s.listaCai) throw erro("Falha na Sala"); if (tabela === "sala_midia" && s.listaPendura) return new Promise(() => {}); return structuredClone(tabela === "sala_midia" ? [...s.registro].map(([caminho, r]) => ({ caminho, bytes: r.p_bytes })) : s.tabelas[tabela]); },
    async ouvir(_t, _x, _s, fn, aoEntrar) { s.avisar = fn; aoEntrar?.(); return () => {}; },
  };
  const manifesto = manifestoDaImagem(2048, 2048);
  const ligar = () => {
    let projetor = null;
    const mascara = M.criarMascara({
      salaId: SALA, transporte, base, pedirCiclo: (o) => projetor?.pedir(o), token: async () => "tok",
      deposito: () => ({ manifestos: async () => (semImagem ? {} : { [SHA]: manifesto }) }),
      async recortar({ bloco, geo, mascara: m }) {
        s.recortes++;
        await s.naHora?.();
        return { bytes: webpCom(JSON.stringify({ bloco, m, apagado: M.faixasAApagar(m, 512, 512) }) + " ".repeat(s.peso)), largura: Math.min(512, geo.largura), altura: 512 };
      },
      async enviar(url, { method, body, headers }) { // o Worker: confere o registro pelo SHA-256
        const caminho = S.caminhoDoEndereco(url);
        if (s.r2Cai) throw new Error("Failed to fetch");
        if (method !== "PUT" || headers.Authorization !== "Bearer tok" || s.registro.get(caminho)?.p_sha256 !== await S.sha256Hex(body)) return { ok: false, status: 403 };
        await s.noEnvio?.(caminho, body);
        s.r2.set(caminho, body);
        s.rede.push({ que: "put", caminho, ...conteudo(body), em: agora });
        return { ok: true, status: 200 };
      },
    });
    const calcular = P.criarCalculador();
    projetor = P.criarProjetorDaSala({
      salaId: SALA, conta: "m", epoca: 1, transporte, relogio, armazem: null, mascara, lerManifestos: async () => (semImagem ? {} : { [SHA]: manifesto }),
      calculo: { calcular: async (p) => ({ vistas: calcular(structuredClone(p)), ms: 1 }), desligar() {} },
      tokensDoMapa: ({ encontro, chave }) => encontro.combatentes.map((c) => ({ id: c.id, ...chave.tokens[c.id], lado: 1 })),
      canonicoDaPrevia: ({ cena, piso, encontro, tokensDoPiso, sala }) => ({
        cena, piso, visoes: {}, donos: Object.fromEntries(encontro.combatentes.map((c) => [c.id, c.dono?.conta])), delegacoes: sala.delegacoes,
        tokens: tokensDoPiso.map((k) => ({ ...k, cenaId: "c1", piso, tipo: "personagem", nome: "N" })),
      }),
    });
    return { mascara, projetor };
  };
  const eu = {
    s, relogio, ...ligar(), religar: ligar,
    async mudar(fn) { s.versao++; fn?.(s.tabelas, s.versao); s.avisar("sala_tokens"); await relogio.avancar(200); },
    mover: (i, x, y = 512) => eu.mudar((tab, v) => { tab.sala_tokens[i] = { ...tab.sala_tokens[i], x, y, versao: v }; }),
    documento: (doc) => eu.mudar((tab, v) => { tab.sala_encontro = [{ versao: v, documento: { ...tab.sala_encontro[0].documento, ...doc } }]; }),
    /* O que um GET da conta entregaria agora: `{ bloco: conteúdo }`. */
    baixa: (conta) => Object.fromEntries([...s.r2].filter(([c]) => S.lerCaminho(c).conta === conta).map(([c, b]) => [S.lerCaminho(c).bloco, conteudo(b)])),
    puts: (de = 0) => s.rede.slice(de).filter((x) => x.que === "put"),
  };
  return eu;
}

/* Todo pixel que a conta pode baixar agora está em A ∪ M dela? Blocos concedidos inteiros mais o que o R2 tem no caminho dela. */
function vazamentos(w, conta) {
  const vista = w.s.vistas.get(conta);
  const geo = M.geometriaDaArte({ x: 0, y: 0, largura: 1024, altura: 1024, rotacao: 0 }, manifestoDaImagem(2048, 2048));
  let fora = 0;
  const testar = (bloco, mostra) => {
    const { coluna, linha } = S.posicaoDoBloco(bloco);
    for (let y = 3; y < 512; y += 8) for (let x = 3; x < 512; x += 8) {
      if (mostra(x, y) && !dentroDe(vista.area, ((coluna * 512 + x) / 16) * geo.qx, ((linha * 512 + y) / 16) * geo.qy)) fora++;
    }
  };
  for (const b of vista.blocos) testar(b, () => true);
  for (const [b, c] of Object.entries(w.baixa(conta))) if (!c.vazio) testar(Number(b), (x, y) => !c.apagado.some(([X, Y, W, H]) => x >= X && x < X + W && y >= Y && y < Y + H));
  return fora;
}
const LOCAL = { espacos: {}, resumos: {} };
const BORDA = [2, 10, 18, 26]; // a coluna de blocos por onde a parede passa (512 a 768 px da cena)
const nums = (o) => Object.keys(o).map(Number).sort((a, b) => a - b);

{
  const w = mundo();
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(400);
  const v = w.s.vistas.get(LIA);
  t("5. o bloco da borda não é concedido, só os inteiros", [v.blocos, w.s.vistas.get(RUI).blocos], [[0, 1, 8, 9, 16, 17, 24, 25], [3, 11, 19, 27]]);
  t("5. a grade vai com colunas e linhas", v.area.elementos.cabecalho.blocos ?? null, { x: 0, y: 0, pxPorBloco: 256, colunas: 4, linhas: 4 });
  t("5. a memória, a própria e as regras do movimento passam inteiras pela máscara", [JSON.stringify(v.area.memoria) === JSON.stringify(v.lembranca.propria.memoria), v.area.memoria.faixas.length > 0, v.area.regrasDeMovimento],
    [true, true, { diagonal: "chebyshev", limitarAoDeslocamento: "nao" }]);
  t("5. a borda sobe assim que o banco aceita a vista, e nunca antes dela", [LIA, RUI].map((c) => {
    const da = w.s.rede.map((x, i) => [x, i]).filter(([x]) => x.conta === c || x.caminho?.includes(c));
    const vista = da.find(([x]) => x.que === "vista");
    const puts = da.filter(([x]) => x.que === "put");
    return [puts.length, puts.every(([x, i]) => i > vista[1] && x.em === vista[0].em)];
  }), [[4, true], [4, true]]);
  t("5. a primeira conta é avisada sem esperar os blocos da segunda", w.s.rede.findIndex((x) => x.que === "evento") < w.s.rede.findLastIndex((x) => x.que === "put"), true);
  await w.relogio.avancar(1_000);
  t("5. a borda sobe, mascarada, no caminho de cada conta", [nums(w.baixa(LIA)), nums(w.baixa(RUI))], [BORDA, BORDA]);
  t("5. nenhum pixel fora de A ∪ M em nada que a conta baixa", [vazamentos(w, LIA), vazamentos(w, RUI)], [0, 0]);
  t("5. e a arte chega até perto da parede (menos de um quadrado)", w.baixa(LIA)[2].m.slice(0, 8), "0000ffff"); // 16 quadrados de 8 px: 512 a 640
  const segmentos = [...v.area.elementos.paredes, ...v.area.elementos.portas];
  t("5. nenhum segmento fora da área", segmentos.filter((x) => [x.a, x.b].some(([a]) => a > 640 + M.FOLGA_DA_PORTA_PX)), []);
  t("5. a porta fechada na borda continua à vista", v.area.elementos.portas.map((d) => [d.id, d.a, d.b]), [["d1", [640, 480], [640, 544]]]);
  t("5. cada conta é avisada, uma vez, no tópico dela", w.s.rede.filter((x) => x.que === "evento").map(({ em: _e, ...x }) => x).sort((a, b) => (a.conta < b.conta ? -1 : 1)),
    [LIA, RUI].map((conta) => ({ que: "evento", conta, evento: "mascara", cenaId: "c1", piso: "p", blocos: BORDA })));
  t("5. os blocos mascarados contam na cota", [...w.s.registro.values()].filter((r) => r.p_caminho.includes("/vistas/")).length, 8);

  // A área que não muda não manda nada.
  let n = w.s.rede.length;
  await w.relogio.avancar(30_000);
  await w.mover(0, 208);
  await w.relogio.avancar(2_000);
  t("5. parado, ou andando sem mudar a borda, a máscara não vai de novo", w.puts(n).length, 0);

  // Muda, muda de novo e volta: uma janela só, e o estado final certo.
  const { recortes } = w.s;
  const linhas = w.s.registro.size;
  n = w.s.rede.length;
  await w.mudar((tab, ver) => { const c = structuredClone(tab.sala_cenas[0]); c.versao = ver; c.dados.pisos[0].portas[0].estado = "aberta"; tab.sala_cenas = [c]; });
  t("5. a porta abriu: a borda nova chega na hora, depois da vista", [LIA, RUI].map((c) => {
    const novos = w.s.rede.slice(n);
    const vista = novos.findIndex((x) => x.que === "vista" && x.conta === c);
    const puts = novos.map((x, i) => [x, i]).filter(([x]) => x.que === "put" && !x.vazio && x.caminho.includes(c));
    return [puts.length > 0, puts.every(([x, i]) => i > vista && x.em === novos[vista].em), vazamentos(w, c)];
  }), [[true, true, 0], [true, true, 0]]);
  await w.relogio.avancar(1_500);
  t("5. a porta abriu: os caminhos são os mesmos, por cima", [w.puts(n).length > 0, w.puts(n).every((p) => p.caminho.endsWith("-00000000.webp")), vazamentos(w, LIA)], [true, true, 0]);
  t("5. e quem ganha blocos novos na borda ganha só esses", w.s.registro.size >= linhas, true);
  t("5. só o que mudou é recortado", w.s.recortes - recortes, w.puts(n).filter((p) => !p.vazio).length);

  // A Lia passa para o outro lado: a memória guarda o que viu, a borda antiga continua certa.
  n = w.s.rede.length;
  for (const x of [400, 500, 590, 660, 760, 850]) await w.mover(0, x);
  await w.relogio.avancar(1_500);
  t("5. andando seis vezes em 1,2 s, no máximo duas levas por bloco", Math.max(...Object.values(w.puts(n).filter((p) => p.caminho.includes(LIA)).reduce((o, p) => ({ ...o, [p.caminho]: (o[p.caminho] ?? 0) + 1 }), {}))) <= 2, true);
  t("5. só o primeiro passo vai na hora, o resto é juntado: os seis passos custam no máximo 8 envios", w.puts(n).length <= 8, true);
  const horas = Object.groupBy(w.puts(n).filter((p) => !p.vazio), (p) => p.caminho);
  t("5. e o mesmo bloco nunca vai duas vezes em menos de 1 s", Object.values(horas).every((l) => l.every((p, i) => !i || p.em - l[i - 1].em >= M.JUNTAR_ENVIOS_MS)), true);
  t("5. A ∪ M cobriu o bloco: vira compartilhado, e o arquivo dele fica vazio", [w.s.vistas.get(LIA).blocos.length, Object.values(w.baixa(LIA)).filter((x) => !x.vazio).length, vazamentos(w, LIA)], [16, 0, 0]);

  // Perder o que lembrava (época nova): o vazio, ou a máscara nova, nunca o arquivo velho com a vista nova.
  await w.mover(1, 900, 100);
  await w.relogio.avancar(1_500);
  const ruiTinha = Object.values(w.baixa(RUI)).filter((x) => !x.vazio).length;
  n = w.s.rede.length;
  await w.mudar((tab, ver) => {
    tab.sala_membros = tab.sala_membros.map((m) => (m.conta === "m" ? m : { ...m, epoca_vista: 2 }));
    const c = structuredClone(tab.sala_cenas[0]); c.versao = ver; c.dados.pisos[0].portas[0].estado = "fechada"; tab.sala_cenas = [c];
    tab.sala_tokens = tab.sala_tokens.map((k) => ({ ...k, x: 900, y: k.combatente === "px" ? 100 : 512, versao: ver }));
  });
  const depois = w.s.rede.slice(n);
  const vistaRui = depois.findIndex((x) => x.que === "vista" && x.conta === RUI);
  const apagouRui = depois.map((x, i) => [x, i]).filter(([x]) => x.que === "put" && x.caminho.includes(RUI)).map(([x, i]) => [x.vazio === true, i < vistaRui]);
  t("5. época nova: o que a conta não pode mais ver é apagado ANTES da vista nova", [ruiTinha > 0, apagouRui.some(([v2]) => v2), apagouRui.every(([v2, a]) => v2 === a)], [true, true, true]);
  t("5. e no meio do caminho nada vaza", [vazamentos(w, LIA), vazamentos(w, RUI)], [0, 0]);
  await w.relogio.avancar(1_500);
  t("5. a borda nova chega", [Object.values(w.baixa(LIA)).filter((x) => !x.vazio).length > 0, vazamentos(w, LIA), vazamentos(w, RUI)], [true, 0, 0]);

  // Sair da Sala: os arquivos da conta ficam vazios.
  await w.mudar((tab) => { tab.sala_membros = tab.sala_membros.filter((m) => m.conta !== RUI); });
  await w.relogio.avancar(1_500);
  t("5. quem saiu não deixa arte guardada", Object.values(w.baixa(RUI)).every((x) => x.vazio), true);

  // O Mestre troca o modo.
  n = w.s.rede.length;
  await w.documento({ regras: { modo: "naVez", excecoes: {}, arteDoMapa: "padrao" } });
  await w.relogio.avancar(1_500);
  t("5. Padrão: o bloco da borda é concedido inteiro, e o mascarado fica vazio", [BORDA.every((b) => w.s.vistas.get(LIA).blocos.includes(b)), Object.values(w.baixa(LIA)).every((x) => x.vazio)], [true, true]);
  t("5. Padrão: a geometria continua recortada", [...w.s.vistas.get(LIA).area.elementos.paredes, ...w.s.vistas.get(LIA).area.elementos.portas].filter((x) => [x.a, x.b].some(([a]) => a < 640 - M.FOLGA_DA_PORTA_PX)), []);
  await w.documento({ regras: { modo: "naVez", excecoes: {} } });
  t("5. de volta ao Estrito, a concessão sai na mesma gravação", [BORDA.some((b) => w.s.vistas.get(LIA).blocos.includes(b)), vazamentos(w, LIA)], [false, 0]);
  await w.relogio.avancar(1_500);
  t("5. e a máscara volta (A, B, A: a operação é nova a cada envio)", [Object.values(w.baixa(LIA)).filter((x) => !x.vazio).length > 0, vazamentos(w, LIA)], [true, 0]);

  // O mandato vai e volta: o que outro aparelho deixou no mesmo caminho é refeito.
  w.s.mandato = false;
  await w.relogio.avancar(5_000);
  const certo = w.baixa(LIA);
  for (const [caminho, corpo] of [...w.s.r2]) {
    if (!caminho.includes(LIA) || conteudo(corpo).vazio) continue;
    const outra = webpCom(JSON.stringify({ bloco: 0, m: "", apagado: [] }));
    w.s.r2.set(caminho, outra);
    w.s.registro.set(caminho, { ...w.s.registro.get(caminho), p_bytes: outra.length });
  }
  w.s.mandato = true;
  await w.relogio.avancar(8_000);
  t("5. de volta ao mandato, refaz o que outro aparelho trocou", w.baixa(LIA), certo);

  // Outro aparelho assume.
  w.s.mandato = false;
  await w.relogio.avancar(5_000);
  n = w.s.rede.length;
  await w.mover(0, 700);
  await w.relogio.avancar(5_000);
  t("5. sem o mandato nada sobe", w.s.rede.length - n, 0);
  w.projetor.desligar();
  await w.relogio.avancar(60_000);
  t("5. desligado, nenhum timer", w.relogio.pendentes(), 0);
  w.s.mandato = true;
  const outro = w.religar();
  await w.relogio.avancar(0);
  outro.projetor.receber(LOCAL);
  await w.relogio.avancar(2_000);
  t("5. o aparelho novo refaz o que achou no banco", [vazamentos(w, LIA), Object.values(w.baixa(LIA)).filter((x) => !x.vazio).length > 0], [0, true]);
  outro.projetor.desligar();
}
for (const [espera, andando] of [[100, false], [1_100, false], [100, true], [1_100, true]]) {
  // A conta perde a visão com o recorte ainda subindo: a vista nova espera o vazio que vai por cima dele.
  const w = mundo();
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(5_000);
  const porta = (estado, epoca) => w.mudar((tab, ver) => {
    const c = structuredClone(tab.sala_cenas[0]); c.versao = ver; c.dados.pisos[0].portas[0].estado = estado; tab.sala_cenas = [c];
    if (epoca) tab.sala_membros = tab.sala_membros.map((m) => (m.conta === "m" ? m : { ...m, epoca_vista: epoca }));
  });
  const soltar = [];
  w.s.noEnvio = (caminho, corpo) => (conteudo(corpo).vazio ? null : new Promise((r) => { soltar.push(r); }));
  await porta("aberta");
  // Andando, há um recorte subindo e outros juntados na fila quando a visão se perde.
  if (andando) for (const x of [232, 264, 296]) await w.mover(0, x);
  await w.relogio.avancar(espera);
  const presos = soltar.length;
  const n = w.s.rede.length;
  await porta("fechada", 2);
  const cedo = w.s.rede.slice(n).filter((x) => x.que === "vista").length;
  let pior = 0;
  for (let i = 0; i < 20; i++) { soltar.splice(0).forEach((f) => f()); await w.relogio.avancar(0); if (w.s.rede.slice(n).some((x) => x.que === "vista")) pior = Math.max(pior, vazamentos(w, LIA), vazamentos(w, RUI)); }
  w.s.noEnvio = null;
  t(`5. envio no meio (${espera} ms${andando ? ", andando" : ""}) e a conta perde a visão: a vista nova não passa na frente, e nada vaza`, [presos ? cedo : 0, pior, w.s.rede.slice(n).some((x) => x.que === "vista")], [0, 0, true]);
  await w.relogio.avancar(3_000);
  t("5. e a borda de agora chega", [Object.values(w.baixa(LIA)).some((x) => !x.vazio), vazamentos(w, LIA), vazamentos(w, RUI)], [true, 0, 0]);
  w.projetor.desligar();
}
{
  // Sala cheia: cabem dois blocos.
  const w = mundo({ cota: 4_000 });
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(1_500);
  t("5. sem espaço o bloco vai sem arte, nunca inteiro", [w.puts().length > 0 && w.puts().length < 8, w.s.vistas.get(LIA).blocos.some((b) => BORDA.includes(b)), w.projetor.ler().aviso], [true, false, "Sala Sem Espaço"]);
  let n = w.s.rede.length;
  await w.relogio.avancar(20_000);
  t("5. e não insiste a cada ciclo", w.s.rede.slice(n).filter((x) => x.que === "put").length, 0);
  // Com o arquivo velho mostrando, e a máscara nova sem caber: o velho fica vazio.
  w.s.cota = [...w.s.maior.values()].reduce((x, b) => x + b, 0);
  w.s.peso = 2_000;
  n = w.s.rede.length;
  await w.mudar((tab, ver) => { const c = structuredClone(tab.sala_cenas[0]); c.versao = ver; c.dados.pisos[0].portas[0].estado = "aberta"; tab.sala_cenas = [c]; });
  await w.relogio.avancar(1_500);
  t("5. o velho que não cabe trocar não segue mostrando", [vazamentos(w, LIA) + vazamentos(w, RUI), w.puts(n).length > 0, w.puts(n).every((x) => x.vazio)], [0, true, true]);
  w.s.cota = Infinity;
  await w.relogio.avancar(40_000);
  const toda = M.mascarasDosBlocos(w.s.vistas.get(LIA).area, M.geometriaDaArte({ x: 0, y: 0, largura: 1024, altura: 1024 }, manifestoDaImagem(2048, 2048))).borda;
  t("5. com espaço, a borda inteira chega e o aviso sai", [Object.entries(w.baixa(LIA)).filter(([, x]) => !x.vazio).map(([b, x]) => [Number(b), x.m]), w.projetor.ler().aviso, vazamentos(w, LIA)],
    [[...toda].sort(([a], [b]) => a - b), null, 0]);
  w.projetor.desligar();
}
{
  // O limite de envios do dia: a vista segue sem arte, o Mestre lê o motivo, e no dia seguinte acerta sozinho.
  const w = mundo();
  w.s.semEnvios = true;
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(1_500);
  t("5. sem envios no dia, a vista vai sem arte e com o aviso", [w.puts().length, w.s.vistas.get(LIA).blocos.some((b) => BORDA.includes(b)), w.projetor.ler().aviso], [0, false, "Limite de Envios do Dia"]);
  w.s.semEnvios = false;
  await w.relogio.avancar(40_000);
  t("5. no dia seguinte a borda sobe e o aviso sai", [w.puts().length > 0, w.projetor.ler().aviso], [true, null]);
  w.projetor.desligar();
}
{
  // O R2 fora do ar: a vista segue, o Mestre é avisado, e depois acerta.
  const w = mundo();
  w.s.r2Cai = true;
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(10_000);
  t("5. R2 fora: a vista chega sem a borda, com aviso", [w.s.vistas.get(LIA).blocos.length, w.s.r2.size, w.projetor.ler().aviso], [8, 0, "Falha no Envio"]);
  w.s.r2Cai = false;
  await w.relogio.avancar(40_000);
  t("5. R2 de volta: a borda chega e o aviso sai", [nums(w.baixa(LIA)), w.projetor.ler().aviso], [BORDA, null]);
  // Desligar no meio de um recorte.
  let soltar = null;
  w.s.naHora = () => new Promise((r) => { soltar = r; });
  await w.mudar((tab, ver) => { const c = structuredClone(tab.sala_cenas[0]); c.versao = ver; c.dados.pisos[0].portas[0].estado = "aberta"; tab.sala_cenas = [c]; });
  await w.relogio.avancar(1_100);
  const n = w.s.rede.length;
  w.projetor.desligar();
  soltar();
  await w.relogio.avancar(5_000);
  t("5. desligar no meio de um recorte não envia", [w.s.rede.length - n, w.relogio.pendentes()], [0, 0]);
}
{
  // A época muda com o projetor fora (revogar e recarregar a página): a área nova não pode reabrir o arquivo velho.
  const w = mundo();
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(2_000);
  const velhos = Object.values(w.baixa(LIA)).filter((x) => !x.vazio).length;
  w.projetor.desligar();
  w.s.versao++;
  w.s.tabelas.sala_membros = w.s.tabelas.sala_membros.map((m) => ({ ...m, epoca_vista: 2 }));
  w.s.tabelas.sala_tokens = w.s.tabelas.sala_tokens.map((k) => ({ ...k, x: 900, versao: w.s.versao }));
  const n = w.s.rede.length;
  w.s.listaCai = true;
  const novo = w.religar();
  await w.relogio.avancar(0);
  novo.projetor.receber(LOCAL);
  await w.relogio.avancar(900);
  t("5. sem saber o que está no R2 a vista não vai", w.s.rede.length - n, 0);
  w.s.listaCai = false;
  await w.relogio.avancar(6_000);
  const depois = w.s.rede.slice(n);
  const primeira = depois.findIndex((x) => x.que === "vista" && x.conta === LIA);
  t("5. ao assumir, todo arquivo velho é apagado antes da primeira vista", [velhos, primeira > 0, depois.slice(0, primeira).filter((x) => x.que === "put" && x.caminho.includes(LIA) && x.vazio).length], [4, true, 4]);
  t("5. e a borda de agora chega depois", [Object.values(w.baixa(LIA)).some((x) => !x.vazio), vazamentos(w, LIA)], [true, 0]);
  novo.projetor.desligar();
}
{
  // Coberto de novo pela névoa, na mesma época: o que saiu da memória é apagado antes da vista nova.
  const w = mundo();
  const nevoa = (passos) => w.mudar((tab, v) => { tab.sala_nevoa = [{ cena_id: "c1", piso: "p", versao: v, dados: { ligada: true, passos } }]; });
  const tudo = { modo: "revelar", forma: { tipo: "retangulo", pontos: [[0, 0], [1024, 1024]] } };
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(2_000);
  await nevoa([tudo]);
  await w.relogio.avancar(2_000);
  const n = w.s.rede.length;
  await nevoa([tudo, { modo: "cobrir", forma: { tipo: "retangulo", pontos: [[0, 0], [1024, 512]] } }]);
  const depois = w.s.rede.slice(n);
  const vista = depois.findIndex((x) => x.que === "vista" && x.conta === LIA);
  t("5. coberto de novo: os dois blocos de cima ficam vazios antes da vista", depois.slice(0, vista).filter((x) => x.que === "put" && x.vazio && x.caminho.includes(LIA)).map((x) => S.lerCaminho(x.caminho).bloco).sort((a, b) => a - b), [2, 10]);
  t("5. coberto de novo: nada vaza", [vazamentos(w, LIA), vazamentos(w, RUI)], [0, 0]);
  w.projetor.desligar();
}
for (const [nome, limite, preparar] of [["o R2 fora do ar", 9_000, (s) => { s.r2Cai = true; }], ["a lista da mídia pendurada", 25_000, (s) => { s.listaPendura = true; }], ["a lista da mídia recusada", 12_000, (s) => { s.listaCai = true; }]]) {
  // A mesa se mexe a cada 3 s, e a vista não pode congelar.
  const w = mundo();
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(2_000);
  w.projetor.desligar();
  preparar(w.s);
  const novo = w.religar();
  await w.relogio.avancar(0);
  novo.projetor.receber(LOCAL);
  const inicio = w.relogio.agora();
  const n = w.s.rede.length;
  let ultima = 0;
  for (let i = 0; i < 40; i++) { ultima = 150 + i * 8; await w.mover(0, ultima); await w.relogio.avancar(2_800); }
  const vistas = w.s.rede.slice(n).filter((x) => x.que === "vista" && x.conta === LIA);
  t(`5. com ${nome}, a vista solta em menos de ${limite / 1000} s e segue a mesa`, [vistas[0] ? vistas[0].em - inicio < limite : null, vistas.length >= 30, w.s.vistas.get(LIA).tokens.find((x) => x.combatenteId === "pj").x], [true, true, ultima]);
  t(`5. com ${nome}, o Mestre é avisado`, novo.projetor.ler().aviso, "Falha no Envio");
  Object.assign(w.s, { r2Cai: false, listaPendura: false, listaCai: false });
  await w.relogio.avancar(40_000);
  await w.mover(0, 200);
  await w.relogio.avancar(3_000);
  t(`5. depois de ${nome}, a borda se acerta e o aviso sai`, [nums(w.baixa(LIA)), Object.values(w.baixa(LIA)).some((x) => x.vazio), vazamentos(w, LIA), novo.projetor.ler().aviso], [BORDA, false, 0, null]);
  novo.projetor.desligar();
  await w.relogio.avancar(60_000);
  t(`5. depois de ${nome}, nenhum timer sobra`, w.relogio.pendentes(), 0);
}
{
  // O mandato se vai com a gravação no ar: o banco aceitou, mas quem envia a borda já é outro aparelho.
  const w = mundo();
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  let soltar = null;
  w.s.demora = () => new Promise((r) => { soltar = r; });
  await w.relogio.avancar(400);
  w.s.mandato = false;
  await w.relogio.avancar(5_000);
  const n = w.s.rede.length;
  soltar();
  await w.relogio.avancar(5_000);
  t("5. a gravação que volta depois do mandato não envia a borda", [soltar !== null, w.projetor.ler().fase, w.s.rede.length - n], [true, "reserva", 0]);
  w.projetor.desligar();
}
{
  // O recorte do navegador, com um canvas de mentira que guarda cada pixel: o que se codifica já saiu apagado.
  const nomes = ["OffscreenCanvas", "createImageBitmap"];
  const antes = nomes.map((x) => Object.getOwnPropertyDescriptor(globalThis, x));
  let abertas = 0;
  globalThis.createImageBitmap = async (b) => { abertas++; return { b, close() { abertas--; } }; };
  globalThis.OffscreenCanvas = class {
    constructor(largura, altura) { this.l = largura; this.a = altura; this.px = new Uint8Array(largura * altura); }
    getContext() {
      const c = this;
      return {
        drawImage(imagem, x, y) { c.origem = [imagem.b.nome, x, y]; c.px.fill(1); },
        clearRect(x, y, w, h) { for (let j = y; j < Math.min(c.a, y + h); j++) c.px.fill(0, j * c.l + x, j * c.l + Math.min(c.l, x + w)); },
      };
    }
    async convertToBlob() { // cada linha de 16 px como o primeiro e o último pixel pintados, e quantos são
      const linhas = [];
      for (let y = 0; y < this.a; y++) { const l = this.px.subarray(y * this.l, (y + 1) * this.l); linhas.push([l.indexOf(1), l.lastIndexOf(1), l.reduce((s, v) => s + v, 0)].join()); }
      return new Blob([webpCom(JSON.stringify({ origem: this.origem, linhas }))], { type: "image/webp" });
    }
  };
  const recortar = M.recorteDoNavegador(() => ({ lerBloco: async (sha, nome) => (sha === SHA ? { nome } : null) }));
  const geo = M.geometriaDaArte({ x: 0, y: 0, largura: 4096, altura: 2300 }, manifestoDaImagem(4096, 2300));
  // Bloco da coluna 5, linha 4: o recorte (1, 1) do depósito, na coluna 1 dele, com 252 px de altura.
  const area = { poligono: [quadro(2600, 2064, 2700, 2200)], memoria: NADA };
  const { borda } = M.mascarasDosBlocos(area, geo);
  const feito = await recortar({ midia: SHA, bloco: 37, geo, mascara: borda.get(37) });
  const { origem, linhas } = conteudo(feito.bytes);
  const pintadas = linhas.map((x, y) => [y, x]).filter(([, x]) => !x.endsWith(",0"));
  t("5. o recorte sai do lugar certo da imagem", [[...borda.keys()], origem, feito.largura, feito.altura], [[37], ["n0_1_1", -512, 0], 512, 252]);
  // x de 2600 a 2700 são 40 a 140 no bloco, e os quadrados inteiros vão de 48 a 127. y de 2064 a 2200 são 16 a 151, até 143.
  t("5. só os quadrados da máscara têm pixel no arquivo", [pintadas.length, pintadas[0]?.[0], pintadas.at(-1)?.[0], [...new Set(pintadas.map(([, x]) => x))]], [128, 16, 143, ["48,127,80"]]);
  t("5. sem a imagem no depósito, nada", await recortar({ midia: "outra", bloco: 0, geo, mascara: "ffffffff" }), null);
  recortar.soltar();
  await quieto();
  t("5. a imagem aberta é solta", abertas, 0);
  nomes.forEach((x, i) => { if (antes[i]) Object.defineProperty(globalThis, x, antes[i]); else delete globalThis[x]; });
}
for (const modo of ["estrito", "padrao"]) {
  const w = mundo({ atravessada: true });
  w.s.tabelas.sala_encontro[0].documento.regras = { modo: "naVez", excecoes: {}, arteDoMapa: modo };
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(400);
  t(`5. ${modo}: a porta que atravessa a parede chega só com o lado de cada um`, [LIA, RUI].map((c) => w.s.vistas.get(c).area.elementos.portas.filter((d) => d.id === "d2").map((d) => [d.a, d.b])), [[[[608, 1000], [640, 1000]]], [[[640, 1000], [704, 1000]]]]);
  w.projetor.desligar();
}
for (const [nome, opcoes, blocos] of [["sem o endereço do Worker", { base: null }, 8], ["mapa girado", { girado: true }, 0], ["aparelho sem a imagem", { semImagem: true }, 0]]) {
  const w = mundo(opcoes);
  await w.relogio.avancar(0);
  w.projetor.receber(LOCAL);
  await w.relogio.avancar(5_000);
  t(`5. ${nome}: a vista vai, a borda fica sem arte e nada sobe`, [w.s.vistas.get(LIA).blocos.length, w.s.vistas.get(LIA).blocos.some((b) => BORDA.includes(b)), w.puts().length, w.s.registro.size], [blocos, false, 0, 0]);
  w.projetor.desligar();
}

/* ---------------------------------------------------------------- o co-Mestre sem a imagem no aparelho (T-61) */
{
  const sha = "a".repeat(64);
  const cena = { pisos: [{ id: "p", mapas: [{ midia: sha, x: 0, y: 0, largura: 1024, altura: 1024, rotacao: 0 }] }] };
  const vista = { area: { poligono: [quadro(0, 0, 1024, 1024)], memoria: NADA }, blocos: [0, 1, 8, 9] };
  const daSala = { lado: 512, largura: 1024, altura: 1024, niveis: [{ colunas: 2, linhas: 2 }] }; // o manifesto de fonteDeMidia
  const blocos = async (manifestos) => {
    const mascara = M.criarMascara({ salaId: "s", transporte: {}, base: null, deposito: () => ({ manifestos: async () => manifestos, lerBloco: async () => null }) });
    return (await mascara.preparar({ conta: "c", epoca: 1, cena: { id: "c1", ...cena }, piso: "p", grade: { nivel: 0 }, vista })).blocos;
  };
  t("T-61. sem a imagem no aparelho a vista sai sem bloco, com o manifesto da Sala sai com eles", [await blocos({}), await blocos({ [sha]: daSala })], [[], [0, 1, 8, 9]]);
  t("T-61. o projetor entrega à máscara a fonte de imagens da Sala, não só o aparelho",
    /criarMascara\?\.\(\{[^\n]*deposito: \(\) => mapa\.fonteDeMidia/.test(ler("../src/nuvem/SalaPagina.jsx")), true);
}

/* ---------------------------------------------------------------- fim */

if (bad.length) {
  console.error(`${bad.length} FALHA(S):\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);
process.exit(0);

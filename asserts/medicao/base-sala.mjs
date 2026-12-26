/* A SALA DE MEDIÇÃO (VTT, T-36 e T-60). Carrega a primeira parte de supabase/prova-mapa-pglite.mjs (o Supabase de mentira, o
   salas.sql de verdade, os módulos de verdade e a abertura com duas Mestras e três contas) e entrega tudo ao script que mede.
   Não é assert: o `npm run asserts` só lê `asserts/t-*.mjs`. Nada toca o projeto real.

   A prova é lida e cortada no marcador do bloco 4. Se a T-32 mudar o marcador ou uma linha ancorada abaixo, o erro diz qual. */
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const PROVA = new URL("../../supabase/prova-mapa-pglite.mjs", import.meta.url);

/** `gatilhos` é o SQL que roda depois do salas.sql. Devolve o objeto da Sala, já assentada. */
export async function montarSala({ dist, gatilhos = "", extras = {} }) {
  let fonte = readFileSync(PROVA, "utf8").replace(/\r\n/g, "\n");
  const corte = fonte.indexOf("/* ---------------------------------------------------------------- 4. o fio */");
  if (corte < 0) throw new Error("marcador do bloco 4 não achado na prova-mapa");
  fonte = fonte.slice(0, corte);
  const trocar = (de, para) => {
    if (!fonte.includes(de)) throw new Error(`âncora ausente na prova-mapa: ${de}`);
    fonte = fonte.split(de).join(para);
  };
  const absoluto = (rel) => new URL(rel, PROVA).href;
  trocar("import.meta.url", JSON.stringify(PROVA.href));
  trocar('from "./prova-apoio.mjs"', `from ${JSON.stringify(absoluto("./prova-apoio.mjs"))}`);
  trocar('await import("../src/systems/afty/afty-derive.js");', `await import(${JSON.stringify(absoluto("../src/systems/afty/afty-derive.js"))});`);
  trocar('"../src/systems/afty/encontros/vtt/"', JSON.stringify(absoluto("../src/systems/afty/encontros/vtt/")));
  fonte = fonte.replace(/import\("(\.\.\/src\/[^"]+)"\)/g, (_, r) => `import(${JSON.stringify(absoluto(r))})`);
  const idsExtras = Object.entries(extras).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ");
  trocar('X: uid("f1") };', `X: uid("f1"), ${idsExtras} };`);
  trocar("const uid = (s) =>", `if (${JSON.stringify(!!gatilhos)}) await db.exec(${JSON.stringify(gatilhos)});\nconst uid = (s) =>`);
  trocar("async function como(conta, sql, params = []) {", "export let aoEscrever = null;\nexport const ligarAoEscrever = (f) => { aoEscrever = f; };\nasync function como(conta, sql, params = []) {\n  const r = await como0(conta, sql, params);\n  if (aoEscrever) await aoEscrever();\n  return r;\n}\nasync function como0(conta, sql, params = []) {");
  /* O modo Estrito é o padrão da Sala: o projetor de cada Mestre ganha a máscara da T-69, como na SalaPagina. O recorte e o
     Worker são de mentira, o registro na cota (`registrar_midia`) e o aviso à conta são os de verdade. */
  trocar("lerManifestos: mapa.manifestosDoProjetor,", "lerManifestos: mapa.manifestosDoProjetor,\n      mascara: (await import(" + JSON.stringify(absoluto("../src/nuvem/sala-mascara.js")) + ")).criarMascara({\n        salaId: S, transporte: apoio.transporte, base: \"https://midia.exemplo\", token: async () => \"jwt\", relogio, pedirCiclo: (o) => projetor?.pedir(o),\n        deposito: () => depositoDaMestra, recortar: async ({ geo, mascara }) => ({ bytes: webp(60 + (mascara.length % 40), [...mascara].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 251, 7)), largura: Math.min(512, geo.largura), altura: 512 }),\n        enviar: async () => { envios.total++; return { ok: true, status: 200 }; },\n      }),");
  trocar("const uid = (s) =>", "export const envios = { total: 0 };\nconst uid = (s) =>");
  fonte += "\nexport const H = { db, como, linhas, su, relogio, espalhar, assentar, redeDe, mestre, vista, listaDe, M, C, L, R, E, S, sala, U, V, P, canais, arquivos, J, bad, redeM, fio };\n";
  const dir = mkdtempSync(join(tmpdir(), "vtt-medicao-"));
  const alvo = join(dir, "sala.mjs");
  writeFileSync(alvo, fonte);
  process.argv[2] = dist;
  try {
    const m = await import(pathToFileURL(alvo).href);
    return { ...m.H, ligarAoEscrever: m.ligarAoEscrever, envios: m.envios };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

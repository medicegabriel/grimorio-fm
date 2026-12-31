/**
 * Lancador dos asserts do Afty.
 *
 *   npm run asserts                    roda todos
 *   npm run asserts -- addons          roda so os que casam com "addons" no nome
 *   npm run asserts -- --processos=4   troca quantos rodam ao mesmo tempo
 *                                      (ou a variavel ASSERTS_PROCESSOS=4)
 *
 * Nao usa laco de shell de proposito: script de package.json roda por cmd no
 * Windows, e o `for f in asserts/t-*.mjs` do LEIA.md quebraria la.
 *
 * Cada arquivo roda em processo PROPRIO, e nao importado aqui, por dois
 * motivos: eles mexem no mundo global dos Addons (aplicarAddons reescreve os
 * catalogos no lugar), e a ordem de importacao importa (ver o ciclo de
 * afty-combate.js anotado em docs/a-fazer.md).
 *
 * Os processos rodam varios de uma vez. As duas listas abaixo guardam quem nao
 * pode, com o motivo. Assert novo so entra nelas se dividir com outro algum
 * recurso fixo (porta, pasta, arquivo) ou cobrar tempo de relogio.
 */
import { readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const AQUI = dirname(fileURLToPath(import.meta.url));

/**
 * Um por vez ENTRE SI, junto com os demais. Os quatro sobem um Vite, que grava
 * o cache em node_modules/.vite, a mesma pasta para todos, e o t-olhinhos-lu-ui
 * ainda abre a porta fixa do Vite (24678).
 */
const FILA_DO_VITE = ["t-app-esqueleto.mjs", "t-olhinhos-lu-ui.mjs", "t-sala-telas.mjs", "t-vtt-telas.mjs"];

/**
 * SOZINHOS, depois de todos. Medem o tempo de uma conta e reprovam acima de um
 * limite. Com a maquina ocupada, a conta certa estoura o limite: os dois
 * reprovaram sem defeito nenhum numa prova com a maquina sobrecarregada.
 */
const FILA_DO_RELOGIO = [
  "t-balanceamento-painel.mjs", // 1,5 s por conta
  "t-g2-desempenho.mjs", // 45 ms por fatia
];

const args = process.argv.slice(2);
const filtro = args.filter((a) => !a.startsWith("-"));

const arquivos = readdirSync(AQUI)
  .filter((n) => n.startsWith("t-") && n.endsWith(".mjs"))
  .filter((n) => filtro.length === 0 || filtro.some((f) => n.includes(f)))
  .sort();

if (arquivos.length === 0) {
  console.error(filtro.length ? `Nenhum assert casa com ${filtro.join(", ")}` : "Nenhum assert em asserts/");
  process.exit(1);
}

/** O argumento vence a variavel. Sem nenhum dos dois, um sexto dos nucleos fica de folga. */
function quantosProcessos() {
  const arg = args.find((a) => /^--processos(=|$)/.test(a));
  const pedido = arg ? arg.slice("--processos=".length) : process.env.ASSERTS_PROCESSOS;
  if (arg === undefined && !pedido) {
    const nucleos = availableParallelism();
    return Math.max(1, nucleos - Math.ceil(nucleos / 6));
  }
  if (!/^[1-9]\d*$/.test(pedido)) {
    console.error(`Numero de processos invalido: "${pedido}". Use --processos=4 ou ASSERTS_PROCESSOS=4.`);
    process.exit(1);
  }
  return Number(pedido);
}

/** Roda um arquivo ate o fim e devolve o veredito. Nunca rejeita. */
function roda(nome) {
  return new Promise((resolve) => {
    // A entrada fica fechada: aberta, um assert que a lesse esperaria para sempre.
    const filho = spawn(process.execPath, [join(AQUI, nome)], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    filho.stdout.setEncoding("utf8").on("data", (d) => { stdout += d; });
    filho.stderr.setEncoding("utf8").on("data", (d) => { stderr += d; });
    const termina = (status) => {
      const saida = `${stdout}${stderr}`.trim();
      const passou = status === 0 && /TODOS OS \d+ ASSERTS PASSARAM/.test(saida);
      resolve({ nome, saida, passou, quantos: Number(saida.match(/TODOS OS (\d+) ASSERTS/)?.[1] ?? 0) });
    };
    // O processo que nem nasce tambem reprova.
    filho.on("error", (e) => { stderr += `\n${e.stack}`; termina(null); });
    // "close", e nao "exit": so nele a saida inteira ja chegou.
    filho.on("close", termina);
  });
}

const resultados = [];

/** Roda as filas, ate `quantas` ao mesmo tempo. Dentro de uma fila, um arquivo so comeca quando o anterior termina. */
async function esvazia(filas, quantas) {
  const espera = [...filas];
  const puxa = async () => {
    while (espera.length) {
      for (const nome of espera.shift()) {
        const r = await roda(nome);
        resultados.push(r);
        console.log(r.passou ? `ok   ${r.nome.padEnd(24)} ${r.quantos}` : `FALHOU ${r.nome}`);
      }
    }
  };
  await Promise.all(Array.from({ length: quantas }, puxa));
}

const processos = quantosProcessos();
const inicio = performance.now();
const doVite = arquivos.filter((n) => FILA_DO_VITE.includes(n));
const doRelogio = arquivos.filter((n) => FILA_DO_RELOGIO.includes(n));
const livres = arquivos.filter((n) => !doVite.includes(n) && !doRelogio.includes(n));
await esvazia([doVite, ...livres.map((n) => [n])], processos);
await esvazia([doRelogio], 1);
const segundos = Math.round((performance.now() - inicio) / 1000);

// As linhas acima saem na ordem em que cada um termina. O detalhe das falhas vem junto, no fim, por nome.
const quebrados = resultados.filter((r) => !r.passou).sort((a, b) => (a.nome < b.nome ? -1 : 1));
for (const r of quebrados) {
  console.log(`\n---- ${r.nome}`);
  console.log(r.saida.split("\n").map((l) => `       ${l}`).join("\n"));
}

console.log("");
console.log(`${segundos} s, ate ${processos} de cada vez.`);
if (quebrados.length) {
  console.log(`${quebrados.length} de ${arquivos.length} arquivos FALHARAM: ${quebrados.map((r) => r.nome).join(", ")}`);
  // exitCode, e nao exit(): sair na hora pode cortar a saida longa de uma falha num pipe.
  process.exitCode = 1;
} else {
  console.log(`${arquivos.length} arquivos, ${resultados.reduce((s, r) => s + r.quantos, 0)} asserts, todos passaram.`);
}

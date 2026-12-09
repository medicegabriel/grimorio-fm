// T-08: confere o que dá número ao relatório, sem navegador. node prototipos/vtt-render/confere.mjs
import { CELULA_MEMORIA, LADO, criarCenaDoBenchmark, segmentosDeVisao, sorteio, tokensDaCena } from "./src/cena.js";
import { alcanceDoRaio, criarIndice, faixasDoMapa, marcarCelulas, poligonoDeVisao, projetarCiclo } from "./src/visao.js";
import { AVISO_SEM_ACELERACAO, escolherDesenhista } from "./src/selecao.js";
import { contarElementos, normalizarCena } from "../../src/systems/afty/encontros/vtt/contrato-cena.js";

let passaram = 0;
let falharam = 0;
function t(nome, real, esperado) {
  if (JSON.stringify(real) === JSON.stringify(esperado)) passaram++;
  else {
    falharam++;
    console.log(`FALHOU ${nome}\n  esperado ${JSON.stringify(esperado)}\n  veio     ${JSON.stringify(real)}`);
  }
}

const cena = criarCenaDoBenchmark();
const piso = cena.pisos[0];
t("2.000 paredes e 20 luzes", [contarElementos(cena).paredes, contarElementos(cena).luzes], [2000, 20]);
t("60 tokens", tokensDaCena().length, 60);
t("imagem de 8192", [cena.largura, cena.altura], [8192, 8192]);
t("a cena passa pelo C-02 sem mudar", normalizarCena(cena), cena);
t("a mesma semente dá a mesma cena", criarCenaDoBenchmark(), cena);

// O raio pela grade de baldes contra a força bruta.
function bruto(segmentos, ox, oy, dx, dy, teto) {
  const duros = [];
  const limitados = [];
  for (let i = 0; i < segmentos.length; i += 5) {
    const sx = segmentos[i + 2] - segmentos[i];
    const sy = segmentos[i + 3] - segmentos[i + 1];
    const den = dx * sy - dy * sx;
    if (den === 0) continue;
    const wx = segmentos[i] - ox;
    const wy = segmentos[i + 1] - oy;
    const tr = (wx * sy - wy * sx) / den;
    const u = (wx * dy - wy * dx) / den;
    if (tr > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) (segmentos[i + 4] ? limitados : duros).push(tr);
  }
  limitados.sort((a, b) => a - b);
  return Math.min(teto, ...duros, limitados[1] ?? Infinity);
}

const segmentos = segmentosDeVisao(piso);
const indice = criarIndice(segmentos, LADO, LADO);
const r = sorteio(5);
let divergentes = 0;
for (let i = 0; i < 4000; i++) {
  const ox = 10 + r() * (LADO - 20);
  const oy = 10 + r() * (LADO - 20);
  const ang = r() * Math.PI * 2;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const teto = 3 * LADO;
  const a = alcanceDoRaio(indice, ox, oy, dx, dy, teto);
  if (Math.abs(a - bruto(segmentos, ox, oy, dx, dy, teto)) > 1e-6) divergentes++;
}
t("4.000 raios iguais aos da força bruta", divergentes, 0);

// Um quarto fechado: o polígono é o quarto, e a memória é a área dele.
const quarto = Float64Array.from([100, 100, 500, 100, 0, 500, 100, 500, 500, 0, 500, 500, 100, 500, 0, 100, 500, 100, 100, 0]);
const noQuarto = poligonoDeVisao(criarIndice(quarto, 1024, 1024), 300, 300);
let area = 0;
for (let i = 0; i < noQuarto.length; i += 2) {
  const j = (i + 2) % noQuarto.length;
  area += noQuarto[i] * noQuarto[j + 1] - noQuarto[j] * noQuarto[i + 1];
}
t("o quarto fechado tem a área do quarto", Math.round(Math.abs(area) / 2 / 100), 1600);
const mapa = marcarCelulas(new Uint8Array(16 * 16), noQuarto, 64, 16, 16);
t("a memória marca as células de dentro", faixasDoMapa(mapa, 16, 16), [[2, 2, 7], [3, 2, 7], [4, 2, 7], [5, 2, 7], [6, 2, 7], [7, 2, 7]]);

const tokens = tokensDaCena();
const lote = JSON.parse(projetarCiclo({ indice, piso, tokens, memorias: new Map(), celula: CELULA_MEMORIA }));
t("o ciclo projeta 8 participantes", lote.length, 8);
t("cada jogador recebe o próprio token", lote.slice(0, 7).every((v, i) => v.tokens.some((x) => x.combatenteId === `t${i}`)), true);

// A escolha do desenhista (D-07).
const acelerado = { contexto: true, semRessalva: true, nome: "ANGLE (AMD, AMD Radeon RX 6600)" };
const emCpu = { contexto: true, semRessalva: true, nome: "ANGLE (Google, Vulkan (SwiftShader Device))" };
const comRessalva = { contexto: true, semRessalva: false, nome: "ANGLE (qualquer)" };
const semWebgl = { contexto: false, semRessalva: false, nome: null };
t("automático com aceleração é PixiJS", escolherDesenhista("automatico", acelerado).nome, "pixijs");
t("automático em CPU é Canvas 2D", escolherDesenhista("automatico", emCpu).nome, "canvas2d");
t("automático com ressalva de desempenho é Canvas 2D", escolherDesenhista("automatico", comRessalva).nome, "canvas2d");
t("automático sem WebGL é Canvas 2D", escolherDesenhista("automatico", semWebgl).nome, "canvas2d");
t("manual Canvas 2D vale com aceleração", escolherDesenhista("canvas2d", acelerado).nome, "canvas2d");
t("manual PixiJS vale mesmo em CPU", escolherDesenhista("pixijs", emCpu), { nome: "pixijs", aviso: null });
t("manual PixiJS sem WebGL cai com aviso", escolherDesenhista("pixijs", semWebgl), { nome: "canvas2d", aviso: AVISO_SEM_ACELERACAO });

if (falharam) {
  console.log(`${falharam} FALHARAM, ${passaram} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${passaram} ASSERTS PASSARAM`);

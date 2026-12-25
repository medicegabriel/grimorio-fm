/* VTT, setinhas e WASD movem o token selecionado (autor, 2026-12-25). Rode: node asserts/t-vtt-andar.mjs */
import { readFileSync } from "node:fs";
import { ESPERA_PARA_REPETIR_MS, RITMO_MS, criarAndarNoTeclado, direcaoDaTecla } from "../src/systems/afty/encontros/vtt/telas/andar-no-teclado.js";

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else { bad.push(nome); console.log(`FALHOU ${nome}\n   real     ${JSON.stringify(real)}\n   esperado ${JSON.stringify(esperado)}`); }
};
const fonte = (n) => readFileSync(new URL(`../src/${n}`, import.meta.url), "utf8");

/* Uma mesa de mentira: um token, uma parede na coluna `parede` e um relógio na mão. `rede` segura a resposta. */
function mesa({ parede = null, rede = false, controla = true, borda = Infinity } = {}) {
  const m = { token: { id: "lia", x: 32, y: 32, versao: 1 }, ocupado: false, gravados: [], previas: 0, limpou: 0, relogios: new Map(), n: 0 };
  let pedido = null;
  m.andar = criarAndarNoTeclado(() => ({
    token: controla && !m.ocupado && !m.semVez ? m.token : null, vez: m.vez, ocupado: m.ocupado, celula: 64, dentro: (p) => p.x < borda, encaixar: (p) => p,
    regua: (_, p) => ({ para: parede !== null && p.x > parede }),
    mostrar: () => { m.previas++; }, limpar: () => { m.limpou++; },
    mover: (token, ponto) => {
      m.gravados.push([ponto.x, ponto.y, token.versao]);
      const barrado = parede !== null && ponto.x > parede;
      const chegar = () => { if (!barrado) m.token = { ...m.token, ...ponto, versao: m.token.versao + 1 }; m.ocupado = false; };
      if (rede) { m.ocupado = true; pedido = chegar; } else chegar();
    },
  }), { esperar: (f, ms) => { m.relogios.set(++m.n, { f, ms }); return m.n; }, parar: (id) => m.relogios.delete(id) });
  m.tempo = (vezes = 1) => { for (let i = 0; i < vezes; i++) { const [[id, r] = []] = m.relogios; if (!r) return; m.relogios.delete(id); m.ultimo = r.ms; r.f(); } };
  m.responder = () => { pedido?.(); pedido = null; m.andar.chegou(); };
  m.D = (repetida) => m.andar.apertar("KeyD", [1, 0], repetida);
  m.S = () => m.andar.apertar("KeyS", [0, 1]);
  return m;
}

const tecla = (key, code, extra) => direcaoDaTecla({ key, code, ...extra });
t("setinhas e WASD dão a direção, com o Caps Lock ligado também", [tecla("ArrowUp", "ArrowUp"), tecla("w", "KeyW"), tecla("A", "KeyA"), tecla("s", "KeyS"), tecla("d", "KeyD")], [[0, -1], [0, -1], [-1, 0], [0, 1], [1, 0]]);
t("vale o lugar da tecla: no teclado francês o Z do lugar do W sobe, e o W de outro lugar não", [tecla("z", "KeyW"), tecla("w", "KeyZ")], [[0, -1], null]);
t("com Ctrl, Alt ou Meta a tecla é do navegador", [{ ctrlKey: true }, { altKey: true }, { metaKey: true }].map((m) => tecla("s", "KeyS", m)), [null, null, null]);

{
  const m = mesa();
  t("um toque: a prévia anda ao descer e grava uma casa ao soltar", [m.D(), m.previas, m.gravados.length], [true, 1, 0]);
  m.andar.soltar("KeyD");
  t("e grava uma vez, com a versão do token", [m.gravados, m.limpou], [[[96, 32, 1]], 1]);
}
{
  const m = mesa();
  m.D();
  m.tempo();
  t("a primeira repetição demora mais do que as outras", m.ultimo, ESPERA_PARA_REPETIR_MS);
  m.tempo(4);
  for (let i = 0; i < 30; i++) m.D(true);
  t("segurar anda no ritmo daqui, e não no do teclado", [m.ultimo, m.previas, m.gravados.length], [RITMO_MS, 6, 0]);
  m.andar.soltar("KeyD");
  t("segurar é uma gravação só, com o trecho inteiro", m.gravados, [[32 + 6 * 64, 32, 1]]);
  t("depois de soltar nada mais corre", m.relogios.size, 0);
}
{
  const m = mesa({ parede: 200 });
  m.D();
  m.tempo(10);
  t("segurar para antes da parede", [m.previas, m.relogios.size], [2, 0]);
  m.andar.soltar("KeyD");
  t("e o que andou fica", m.gravados, [[160, 32, 1]]);
  m.andar.chegou();
  m.D();
  t("a primeira casa barrada vai ao mesmo pedido do arrasto, que é quem avisa, sem prévia", [m.gravados.at(-1), m.previas], [[224, 32, 2], 2]);
  m.andar.soltar("KeyD");
  t("e não vai de novo ao soltar", m.gravados.length, 2);
}
{
  const m = mesa({ rede: true });
  m.D(); m.andar.soltar("KeyD");
  for (let i = 0; i < 3; i++) { m.D(); m.andar.soltar("KeyD"); }
  t("na Sala, os toques de enquanto a resposta não vem ficam na fila", [m.gravados.length, m.D()], [1, true]);
  m.andar.soltar("KeyD");
  m.responder();
  t("e viram um trecho só, com a versão nova", m.gravados.at(-1), [96 + 4 * 64, 32, 2]);
  m.responder();
  t("sem nada na fila não grava", m.gravados.length, 2);
}
{
  const m = mesa();
  m.D(); m.S();
  t("mudar de direção grava o trecho, e o outro espera o token chegar", m.gravados, [[96, 32, 1]]);
  m.andar.chegou();
  m.andar.soltar("KeyD");
  t("soltar a tecla antiga não corta o trecho novo", m.gravados.length, 1);
  m.andar.soltar("KeyS");
  t("o trecho novo sai de onde o token está", m.gravados.at(-1), [96, 96, 2]);
}
{
  const m = mesa();
  m.D(); m.andar.largar();
  t("perder o foco grava o que andou", [m.gravados.length, m.andar.andando, m.relogios.size], [1, false, 0]);
  t("sem token que a pessoa mova, a tecla fica para a câmera", mesa({ controla: false }).D(), false);
}
{
  const m = mesa({ borda: 200 });
  m.D(); m.tempo(9);
  m.andar.soltar("KeyD");
  m.D(); m.andar.soltar("KeyD");
  t("segurar para na borda do mapa, e de lá não sai nada", m.gravados, [[160, 32, 1]]);
}
for (const [nome, mexer] of [
  ["ele deixa de ser de quem anda", (m) => { m.semVez = true; }],
  ["a vez dele passa", (m) => { m.vez = "ogro"; }],
  ["outro Mestre leva o token", (m) => { m.token = { ...m.token, x: 640, versao: 9 }; }],
  ["o token muda de piso", (m) => { m.token = { ...m.token, piso: "p2" }; }],
  ["o token sai da mesa", (m) => { m.token = null; }],
]) {
  const m = mesa();
  m.vez = "lia";
  m.D(); m.tempo(2);
  m.andar.conferir();
  const seguia = m.andar.andando;
  mexer(m);
  m.andar.conferir();
  const depois = [m.andar.andando, m.limpou, m.relogios.size];
  m.andar.soltar("KeyD");
  t(`segurando a tecla, ${nome}: a prévia sai na hora e nada é gravado`, [seguia, depois, m.gravados.length], [true, [false, 1, 0], 0]);
}
{
  const m = mesa();
  m.D(); m.tempo(2);
  m.token = { ...m.token, x: 640 };
  m.andar.soltar("KeyD");
  t("solta antes de a tela saber: também não grava", [m.gravados.length, m.limpou], [0, 1]);
}
{
  const [moldura, mestre, jogador] = ["systems/afty/encontros/vtt/telas/MolduraDoMapa.jsx", "systems/afty/encontros/telas/EncontroTela.jsx", "nuvem/sala-ui/MapaDoJogador.jsx"].map(fonte);
  t("as teclas só valem com o foco no mapa ou num token da lista dele", [/if \(e\.target !== palco\.current\) return;[\s\S]{0,700}andarOuCamera\(e\)/.test(moldura), (moldura.match(/andarOuCamera\(e\)/g) ?? []).length], [true, 2]);
  t("a régua diz onde parar nas duas telas, e a de quem joga olha a parede da vista", [mestre.includes("texto: plano.erro, para: true"), jogador.includes("bloqueioNoPiso({ a: [de.x, de.y], b: [ate.x, ate.y] }, cena.pisos[0]).movimento")], [true, true]);
  t("quem joga espera a resposta do banco", jogador.includes("movendo={!!estado.saindo}"), true);
}

console.log(bad.length ? `${bad.length} FALHARAM: ${bad.join(" | ")}` : `TODOS OS ${ok} ASSERTS PASSARAM`);
if (bad.length) process.exitCode = 1;

/* T-08: o motor das medidas. É o mesmo no computador (pelo roteiro do Playwright) e no celular (pelo
   botão Medir Tudo), com as mesmas cenas e as mesmas operações, tudo pela interface C-21. */

import { CELULA, criarCenaDoBenchmark, posicaoArrastada, pxDeMetros, tokensDaCena } from "./cena.js";
import { criarFonteDeBlocos, prepararMidia } from "./blocos.js";
import { criarDesenhistaComQueda, sondarAceleracao } from "./selecao.js";
import { faltasDoDesenhista, normalizarMedida } from "../../../src/systems/afty/encontros/vtt/contrato-desenhista.js";

export const OPERACOES = Object.freeze(["arrastar", "zoom", "token", "seguir"]);

const quadro = () => new Promise((ok) => requestAnimationFrame(ok));
const duas = (v) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);

function resumo(lista) {
  if (!lista.length) return null;
  const o = [...lista].sort((a, b) => a - b);
  const em = (q) => duas(o[Math.min(o.length - 1, Math.floor(o.length * q))]);
  return { mediana: em(0.5), p95: em(0.95), maximo: em(1) };
}

function criarPonte() {
  const worker = new Worker(new URL("./visao-worker.js", import.meta.url), { type: "module" });
  const esperando = new Map();
  let proximo = 0;
  worker.onmessage = ({ data }) => {
    esperando.get(data.id)(data);
    esperando.delete(data.id);
  };
  return {
    pedir: (mensagem) => new Promise((ok) => {
      const id = ++proximo;
      esperando.set(id, ok);
      worker.postMessage({ ...mensagem, id });
    }),
    encerrar: () => worker.terminate(),
  };
}

export async function abrirBancada({ elemento, preferencia = "automatico", origem = "blocos", vista = "perto", versao = "inteira", aoTrocar }) {
  const marcas = {};
  const marcar = (nome) => {
    marcas[nome] = Math.round(performance.now());
  };
  const sonda = sondarAceleracao();
  const midia = await prepararMidia();
  marcar("midia");
  const cena = criarCenaDoBenchmark(midia.manifesto.sha256);
  const piso = cena.pisos[0];
  let tokens = tokensDaCena();
  const ponte = criarPonte();
  const { luzes } = await ponte.pedir({ tipo: "cena", piso, tokens, largura: cena.largura, altura: cena.altura });
  marcar("luzes");

  const desenhista = criarDesenhistaComQueda({
    preferencia,
    sonda,
    aoTrocar,
    carregar: {
      canvas2d: () => import("./desenhista-canvas.js").then((m) => m.criarDesenhistaCanvas),
      pixijs: () => import("./desenhista-pixi.js").then((m) => m.criarDesenhistaPixi),
    },
  });
  await desenhista.montar(elemento, {});
  marcar("desenhista");
  const blocos = criarFonteDeBlocos({ manifesto: midia.manifesto, ler: midia.ler, origem, nivelMinimo: versao === "jogadores" ? 1 : 0 });
  desenhista.desenharCena({ cena, piso: piso.id, blocos });
  desenhista.desenharTokens(tokens);

  let memoria = null;
  const temposDeVisao = [];
  const mostrarVisao = (resposta, x, y) => {
    memoria = resposta.memoria;
    desenhista.desenharVisao({
      area: { poligono: resposta.poligono, luzes, visaoNoEscuro: { x, y, raio: pxDeMetros(9) } },
      memoria,
    });
  };
  const ver = async (x, y) => {
    const resposta = await ponte.pedir({ tipo: "visao", x, y });
    temposDeVisao.push(resposta.ms);
    mostrarVisao(resposta, x, y);
  };

  const enquadrar = (x, y, z) => {
    desenhista.camera.centrar(x, y);
    desenhista.camera.zoom(z / desenhista.camera.estado.z);
  };
  const zoomDoMapaInteiro = () => Math.min(elemento.clientWidth / cena.largura, elemento.clientHeight / cena.altura);
  if (vista === "inteiro") enquadrar(cena.largura / 2, cena.altura / 2, zoomDoMapaInteiro());
  else enquadrar(tokens[0].x, tokens[0].y, 0.75);

  const blocosProntos = async () => {
    await quadro();
    await quadro();
    while (blocos.pendentes() > 0) await quadro();
    await quadro();
    await quadro();
  };

  await ver(tokens[0].x, tokens[0].y);
  desenhista.desenharInterface({ regua: null, selecao: ["t0"], pings: [] });
  await blocosProntos();
  marcar("primeiraPintura");

  const moverToken = (x, y) => {
    tokens = tokens.map((t) => (t.id === "t0" ? { ...t, x, y } : t));
    desenhista.desenharTokens(tokens);
  };

  function passos(nome) {
    let ocupado = false;
    const arrastarToken = (t) => {
      const [x, y] = posicaoArrastada(t);
      moverToken(x, y);
      if (ocupado) return;
      ocupado = true;
      ver(x, y).then(() => {
        ocupado = false;
      });
    };
    if (nome === "arrastar") {
      return {
        preparar: () => enquadrar(4096, 4096, 0.75),
        passo: (t) => desenhista.camera.centrar(4096 + Math.sin((t * Math.PI * 2) / 6) * 1400, 4096 + Math.sin((t * Math.PI * 2) / 4) * 1000),
      };
    }
    if (nome === "zoom") {
      const menor = zoomDoMapaInteiro();
      return {
        preparar: () => enquadrar(3900, 3900, menor),
        passo: (t) => {
          const alvo = menor * (2 / menor) ** ((1 - Math.cos((t * Math.PI * 2) / 4)) / 2);
          desenhista.camera.zoom(alvo / desenhista.camera.estado.z);
        },
      };
    }
    if (nome === "token") return { preparar: () => enquadrar(4096, 4096, 0.5), passo: arrastarToken };
    return {
      preparar: () => {
        enquadrar(4096, 4096, 0.75);
        desenhista.camera.seguir("t0");
      },
      passo: (t) => {
        arrastarToken(t);
        const [x, y] = posicaoArrastada(t);
        desenhista.desenharInterface({
          selecao: ["t0"],
          regua: { de: [4096, 4096], ate: [x, y], texto: `${Math.round(Math.max(Math.abs(x - 4096), Math.abs(y - 4096)) / CELULA) * 1.5} m` },
          pings: [{ x: 4096, y: 4096, inicio: 0 }],
        });
      },
    };
  }

  return {
    sonda,
    manifesto: midia.manifesto,
    veioDaRede: midia.veioDaRede,
    marcas,
    desenhista,
    faltas: () => faltasDoDesenhista(desenhista),
    medida: () => normalizarMedida(desenhista.medir()),

    async operacao(nome, segundos = 6) {
      const { preparar, passo } = passos(nome);
      desenhista.desenharInterface({ regua: null, selecao: ["t0"], pings: [] });
      preparar();
      passo(0);
      await blocosProntos();
      desenhista.relogio.zerar();
      temposDeVisao.length = 0;
      const inicio = performance.now();
      let t = 0;
      // Janela oculta ou sem foco derruba o navegador a 1 quadro por segundo: a corrida diz se aconteceu.
      let oculta = false;
      let semFoco = false;
      while (t < segundos) {
        await quadro();
        oculta ||= document.visibilityState !== "visible";
        semFoco ||= !document.hasFocus();
        t = (performance.now() - inicio) / 1000;
        passo(t);
      }
      const { instantes, custos } = desenhista.relogio.amostras();
      const intervalos = instantes.slice(1).map((v, i) => v - instantes[i]);
      const duracao = (instantes[instantes.length - 1] - instantes[0]) / 1000;
      const visoes = [...temposDeVisao];
      desenhista.desenharInterface({ regua: null, selecao: ["t0"], pings: [] });
      return {
        oculta,
        semFoco,
        quadrosPorSegundo: intervalos.length ? duas(intervalos.length / duracao) : 0,
        intervaloMs: resumo(intervalos),
        quadrosAcimaDe33ms: intervalos.filter((v) => v > 33.5).length,
        custoNaTelaMs: resumo(custos),
        visoesPorSegundo: visoes.length ? duas(visoes.length / segundos) : null,
        visaoNoWorkerMs: resumo(visoes),
      };
    },

    medirVisao: (n = 200) => ponte.pedir({ tipo: "medirVisao", n }),
    medirProjecao: (n = 40) => ponte.pedir({ tipo: "medirProjecao", n }),

    async memoria() {
      const conta = desenhista.medir().memoriaMb;
      let agente = null;
      if (globalThis.crossOriginIsolated && performance.measureUserAgentSpecificMemory) {
        agente = (await performance.measureUserAgentSpecificMemory()).bytes / 1048576;
      }
      return {
        imagensDoDesenhistaMb: duas(conta),
        medidaDoNavegadorMb: duas(agente),
        heapJsMb: performance.memory ? duas(performance.memory.usedJSHeapSize / 1048576) : null,
      };
    },

    enquadrar,
    blocosProntos,
    desmontar() {
      desenhista.desmontar();
      blocos.limpar();
      ponte.encerrar();
    },
  };
}

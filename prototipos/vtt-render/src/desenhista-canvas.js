/* T-08: o Desenhista (C-21) em Canvas 2D. Um canvas na tela e dois fora dela, em meia resolução,
   para a luz (multiplicada sobre o mapa) e a névoa (por cima). Só desenha quando algo muda. */

import {
  COR_AMBIENTE, COR_MEMORIA, COR_VISAO_NO_ESCURO, ESCALA_DA_VISAO, LARGURA_PAREDE, OPACIDADE_GRADE, OPACIDADE_MEMORIA,
  blocosDaTela, criarCamera, criarRelogio, degrausDaLuz, dprDe, paredesPorCor, rgba, spriteDoToken, visiveis,
} from "./comum.js";

const caminhoDoPoligono = (pontos) => {
  const p = new Path2D();
  for (let i = 0; i < pontos.length; i += 2) {
    if (i === 0) p.moveTo(pontos[0], pontos[1]);
    else p.lineTo(pontos[i], pontos[i + 1]);
  }
  p.closePath();
  return p;
};

export function criarDesenhistaCanvas() {
  const relogio = criarRelogio();
  let elemento = null;
  let tela = null;
  let ctx = null;
  let luz = null;
  let ctxLuz = null;
  let nevoa = null;
  let ctxNevoa = null;
  let largura = 0;
  let altura = 0;
  let dpr = 1;
  let quadro = 0;
  let observador = null;
  let desligarFonte = null;

  let cena = null;
  let blocos = null;
  let grade = null;
  let paredes = [];
  let tokens = [];
  const sprites = new Map();
  let luzes = [];
  let luzesDeOrigem = null;
  let visivel = null;
  let visaoNoEscuro = null;
  let memoria = null;
  let memoriaDeOrigem = null;
  let interfaceAtual = { regua: null, selecao: [], pings: [] };

  const agendar = () => {
    if (!quadro && ctx) quadro = requestAnimationFrame(desenhar);
  };
  const camera = criarCamera({ aoMudar: agendar, posicaoDoToken: (id) => tokens.find((t) => t.id === id) });

  const noMundo = (c, escala) => {
    const { x, y, z } = camera.estado;
    c.setTransform(z * escala, 0, 0, z * escala, (largura / 2 - x * z) * escala, (altura / 2 - y * z) * escala);
  };

  function ajustar() {
    largura = elemento.clientWidth;
    altura = elemento.clientHeight;
    dpr = dprDe();
    tela.width = Math.round(largura * dpr);
    tela.height = Math.round(altura * dpr);
    for (const c of [luz, nevoa]) {
      c.width = Math.max(1, Math.round(largura * ESCALA_DA_VISAO));
      c.height = Math.max(1, Math.round(altura * ESCALA_DA_VISAO));
    }
    agendar();
  }

  function desenharLuz() {
    ctxLuz.setTransform(1, 0, 0, 1, 0, 0);
    ctxLuz.globalCompositeOperation = "source-over";
    ctxLuz.fillStyle = COR_AMBIENTE;
    ctxLuz.fillRect(0, 0, luz.width, luz.height);
    noMundo(ctxLuz, ESCALA_DA_VISAO);
    ctxLuz.globalCompositeOperation = "lighter";
    if (memoria) {
      ctxLuz.fillStyle = COR_MEMORIA;
      ctxLuz.fill(memoria);
    }
    const r = visiveis(camera, largura, altura);
    for (const l of luzes) {
      if (l.x + l.penumbra < r.x0 || l.x - l.penumbra > r.x1 || l.y + l.penumbra < r.y0 || l.y - l.penumbra > r.y1) continue;
      ctxLuz.fillStyle = l.gradiente;
      ctxLuz.fill(l.caminho);
    }
    if (visivel && visaoNoEscuro) {
      const { x, y, raio } = visaoNoEscuro;
      const g = ctxLuz.createRadialGradient(x, y, 0, x, y, raio);
      g.addColorStop(0, COR_VISAO_NO_ESCURO);
      g.addColorStop(0.85, COR_VISAO_NO_ESCURO);
      g.addColorStop(1, rgba(COR_VISAO_NO_ESCURO, 0));
      ctxLuz.fillStyle = g;
      ctxLuz.fill(visivel);
    }
  }

  function desenharNevoa() {
    ctxNevoa.setTransform(1, 0, 0, 1, 0, 0);
    ctxNevoa.globalCompositeOperation = "source-over";
    ctxNevoa.globalAlpha = 1;
    ctxNevoa.fillStyle = "#000000";
    ctxNevoa.fillRect(0, 0, nevoa.width, nevoa.height);
    noMundo(ctxNevoa, ESCALA_DA_VISAO);
    ctxNevoa.globalCompositeOperation = "destination-out";
    if (memoria) {
      ctxNevoa.globalAlpha = OPACIDADE_MEMORIA;
      ctxNevoa.fill(memoria);
    }
    ctxNevoa.globalAlpha = 1;
    if (visivel) ctxNevoa.fill(visivel);
  }

  function desenhar(agora) {
    quadro = 0;
    const inicio = performance.now();
    const z = camera.estado.z;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, tela.width, tela.height);
    if (cena && blocos) {
      noMundo(ctx, dpr);
      const emUso = new Set();
      for (const b of blocosDaTela(blocos.manifesto, camera, largura, altura, dpr, blocos.nivelMinimo)) {
        emUso.add(b.chave);
        const imagem = blocos.obter(b.chave);
        if (imagem) ctx.drawImage(imagem, b.x, b.y, b.lado, b.lado);
      }
      blocos.reter(emUso);
      ctx.strokeStyle = rgba("#ffffff", OPACIDADE_GRADE);
      ctx.lineWidth = 1 / z;
      ctx.stroke(grade);
      ctx.lineWidth = LARGURA_PAREDE;
      ctx.lineCap = "round";
      for (const [cor, caminho] of paredes) {
        ctx.strokeStyle = cor;
        ctx.stroke(caminho);
      }
      const celula = cena.grade.celulaPx;
      for (const t of tokens) {
        const sprite = sprites.get(t.id);
        ctx.drawImage(sprite, t.x - (t.lado * celula) / 2, t.y - (t.lado * celula) / 2);
      }
      if (memoria || visivel) {
        desenharLuz();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = "multiply";
        ctx.drawImage(luz, 0, 0, tela.width, tela.height);
        ctx.globalCompositeOperation = "source-over";
        desenharNevoa();
        ctx.drawImage(nevoa, 0, 0, tela.width, tela.height);
      }
      desenharPorCima(agora, z);
    }
    relogio.desenhou(inicio, performance.now());
    if (interfaceAtual.pings.length) agendar();
  }

  function desenharPorCima(agora, z) {
    noMundo(ctx, dpr);
    const { regua, selecao, pings } = interfaceAtual;
    ctx.lineWidth = 3 / z;
    ctx.strokeStyle = "#c9a6ff";
    for (const id of selecao) {
      const t = tokens.find((x) => x.id === id);
      if (!t) continue;
      ctx.beginPath();
      ctx.arc(t.x, t.y, (t.lado * cena.grade.celulaPx) / 2 + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (regua) {
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(...regua.de);
      ctx.lineTo(...regua.ate);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = `600 ${14 / z}px system-ui, sans-serif`;
      ctx.fillText(regua.texto, regua.ate[0] + 8 / z, regua.ate[1]);
    }
    ctx.strokeStyle = "#ffcc4d";
    for (const p of pings) {
      const fase = ((agora - p.inicio) % 1200) / 1200;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24 + fase * 96, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return {
    nome: "canvas2d",
    async montar(alvo) {
      elemento = alvo;
      tela = document.createElement("canvas");
      tela.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      elemento.appendChild(tela);
      ctx = tela.getContext("2d", { alpha: false });
      luz = document.createElement("canvas");
      ctxLuz = luz.getContext("2d");
      nevoa = document.createElement("canvas");
      ctxNevoa = nevoa.getContext("2d");
      observador = new ResizeObserver(ajustar);
      observador.observe(elemento);
      ajustar();
    },
    desenharCena({ cena: nova, piso, blocos: fonte }) {
      cena = nova;
      desligarFonte?.();
      blocos = fonte;
      desligarFonte = fonte.assinar({ aoChegar: agendar });
      const p = cena.pisos.find((x) => x.id === piso) ?? cena.pisos[0];
      grade = new Path2D();
      const passo = cena.grade.celulaPx;
      for (let x = 0; x <= cena.largura; x += passo) {
        grade.moveTo(x, 0);
        grade.lineTo(x, cena.altura);
      }
      for (let y = 0; y <= cena.altura; y += passo) {
        grade.moveTo(0, y);
        grade.lineTo(cena.largura, y);
      }
      paredes = [...paredesPorCor(p)].map(([cor, segmentos]) => {
        const caminho = new Path2D();
        for (const s of segmentos) {
          caminho.moveTo(...s.a);
          caminho.lineTo(...s.b);
        }
        return [cor, caminho];
      });
      agendar();
    },
    desenharTokens(lista) {
      tokens = lista;
      for (const t of lista) {
        if (!sprites.has(t.id)) sprites.set(t.id, spriteDoToken(t, cena.grade.celulaPx));
      }
      camera.acompanhar();
      agendar();
    },
    desenharVisao({ area, memoria: m }) {
      if (area?.luzes !== luzesDeOrigem) {
        luzesDeOrigem = area?.luzes;
        luzes = (area?.luzes ?? []).map((l) => {
          const gradiente = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.penumbra);
          for (const [em, a] of degrausDaLuz(l)) gradiente.addColorStop(em, rgba(l.cor, a));
          return { x: l.x, y: l.y, penumbra: l.penumbra, gradiente, caminho: caminhoDoPoligono(l.poligono) };
        });
      }
      visivel = area?.poligono ? caminhoDoPoligono(area.poligono) : null;
      visaoNoEscuro = area?.visaoNoEscuro ?? null;
      if (m !== memoriaDeOrigem) {
        memoriaDeOrigem = m;
        memoria = null;
        if (m) {
          memoria = new Path2D();
          for (const [linha, de, ate] of m.faixas) memoria.rect(de * m.celulaPx, linha * m.celulaPx, (ate - de + 1) * m.celulaPx, m.celulaPx);
        }
      }
      agendar();
    },
    desenharInterface({ regua = null, selecao = [], pings = [] }) {
      interfaceAtual = { regua, selecao, pings };
      agendar();
    },
    camera,
    relogio,
    medir() {
      let bytes = blocos?.bytes() ?? 0;
      for (const c of [tela, luz, nevoa, ...sprites.values()]) if (c) bytes += c.width * c.height * 4;
      return { quadrosPorSegundo: relogio.quadrosPorSegundo(), memoriaMb: bytes / 1048576 };
    },
    desmontar() {
      cancelAnimationFrame(quadro);
      quadro = 0;
      observador?.disconnect();
      desligarFonte?.();
      tela?.remove();
      sprites.clear();
      ctx = null;
    },
  };
}

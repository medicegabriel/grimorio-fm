/* T-08: o Desenhista (C-21) em PixiJS 8, só WebGL. A mesma ordem de camadas do Canvas 2D: mapa,
   grade, paredes e tokens no mundo, a luz multiplicada, a névoa por cima e a interface no fim. Luz e
   névoa são texturas de tela em meia resolução, refeitas a cada quadro como no outro. */

import { Application, Container, Graphics, ImageSource, Matrix, RenderTexture, Sprite, Text, Texture } from "pixi.js";
import {
  COR_AMBIENTE, COR_GRADE, COR_MEMORIA, COR_VISAO_NO_ESCURO, ESCALA_DA_VISAO, LARGURA_PAREDE, OPACIDADE_GRADE,
  OPACIDADE_MEMORIA, blocosDaTela, criarCamera, criarRelogio, degrausDaLuz, dprDe, paredesPorCor, spriteDoToken,
} from "./comum.js";

const LADO_DO_GRADIENTE = 256;

function texturaRadial(degraus) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LADO_DO_GRADIENTE;
  const c = canvas.getContext("2d");
  const m = LADO_DO_GRADIENTE / 2;
  const g = c.createRadialGradient(m, m, 0, m, m, m);
  for (const [em, a] of degraus) g.addColorStop(em, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, LADO_DO_GRADIENTE, LADO_DO_GRADIENTE);
  return new Texture({ source: new ImageSource({ resource: canvas }) });
}

/** O polígono preenchido com o gradiente centrado em (x, y), em coordenadas do mundo. */
function leque(grafico, pontos, textura, x, y, raio, cor) {
  const escala = (raio * 2) / LADO_DO_GRADIENTE;
  const matrix = new Matrix(escala, 0, 0, escala, x - raio, y - raio);
  grafico.poly(Array.from(pontos), true).fill({ texture: textura, color: cor, matrix, textureSpace: "global" });
}

export function criarDesenhistaPixi() {
  const relogio = criarRelogio();
  let app = null;
  let elemento = null;
  let quadro = 0;
  let observador = null;
  let desligarFonte = null;
  let aoPerderContexto = null;
  let largura = 0;
  let altura = 0;
  let dpr = 1;

  let cena = null;
  let blocos = null;
  let tokens = [];
  let luzesDeOrigem = null;
  let memoriaDeOrigem = null;
  let visaoAtual = false;
  let interfaceAtual = { regua: null, selecao: [], pings: [] };

  // Camadas do mundo e as duas cenas que viram textura.
  const mundo = new Container();
  const camadaBlocos = new Container();
  const grade = new Graphics();
  const paredes = new Graphics();
  const camadaTokens = new Container();
  const porCima = new Container();
  const traco = new Graphics();
  const textoDaRegua = new Text({ text: "", style: { fill: "#ffffff", fontSize: 14, fontWeight: "600", fontFamily: "system-ui, sans-serif" } });

  const cenaDeLuz = new Container();
  const fundoDeLuz = new Graphics();
  const mundoDeLuz = new Container();
  const luzDaMemoria = new Graphics();
  const camadaLuzes = new Container();
  const luzDeQuemVe = new Graphics();

  const cenaDeNevoa = new Container();
  const fundoDeNevoa = new Graphics();
  const mundoDeNevoa = new Container();
  const furoDaMemoria = new Graphics();
  const furoVisivel = new Graphics();

  let texturaDeLuz = null;
  let texturaDeNevoa = null;
  let spriteDeLuz = null;
  let spriteDeNevoa = null;

  const spritesDeBloco = new Map();
  const spritesDeToken = new Map();
  const gradientesDeLuz = new Map();
  let gradienteDeQuemVe = null;

  const agendar = () => {
    if (!quadro && app) quadro = requestAnimationFrame(desenhar);
  };
  const camera = criarCamera({ aoMudar: agendar, posicaoDoToken: (id) => tokens.find((t) => t.id === id) });

  const posicionar = (container, escala) => {
    const { x, y, z } = camera.estado;
    container.scale.set(z * escala);
    container.position.set((largura / 2 - x * z) * escala, (altura / 2 - y * z) * escala);
  };

  function ajustar() {
    largura = elemento.clientWidth;
    altura = elemento.clientHeight;
    dpr = dprDe();
    app.renderer.resize(largura, altura, dpr);
    const w = Math.max(1, Math.round(largura * ESCALA_DA_VISAO));
    const h = Math.max(1, Math.round(altura * ESCALA_DA_VISAO));
    texturaDeLuz.resize(w, h);
    texturaDeNevoa.resize(w, h);
    spriteDeLuz.setSize(largura, altura);
    spriteDeNevoa.setSize(largura, altura);
    fundoDeLuz.clear().rect(0, 0, w, h).fill(COR_AMBIENTE);
    fundoDeNevoa.clear().rect(0, 0, w, h).fill(0x000000);
    agendar();
  }

  function tirarBloco(chave) {
    const item = spritesDeBloco.get(chave);
    if (!item) return;
    item.sprite.destroy();
    item.textura.destroy(true);
    spritesDeBloco.delete(chave);
  }

  function atualizarBlocos() {
    const emUso = new Set();
    const tela = blocosDaTela(blocos.manifesto, camera, largura, altura, dpr, blocos.nivelMinimo);
    for (const b of tela) {
      emUso.add(b.chave);
      const imagem = blocos.obter(b.chave);
      if (!imagem || spritesDeBloco.has(b.chave)) continue;
      const textura = new Texture({ source: new ImageSource({ resource: imagem }) });
      const sprite = new Sprite(textura);
      sprite.position.set(b.x, b.y);
      sprite.setSize(b.lado, b.lado);
      // Nível mais reduzido por baixo do mais fino.
      sprite.zIndex = -b.nivel;
      camadaBlocos.addChild(sprite);
      spritesDeBloco.set(b.chave, { sprite, textura });
    }
    for (const [chave, item] of spritesDeBloco) item.sprite.visible = emUso.has(chave);
    blocos.reter(emUso);
  }

  function desenharPorCima(agora, z) {
    const { regua, selecao, pings } = interfaceAtual;
    traco.clear();
    for (const id of selecao) {
      const t = tokens.find((x) => x.id === id);
      if (t) traco.circle(t.x, t.y, (t.lado * cena.grade.celulaPx) / 2 + 6).stroke({ color: "#c9a6ff", width: 3 / z });
    }
    textoDaRegua.visible = Boolean(regua);
    if (regua) {
      traco.moveTo(...regua.de).lineTo(...regua.ate).stroke({ color: "#ffffff", width: 3 / z });
      textoDaRegua.text = regua.texto;
      textoDaRegua.scale.set(1 / z);
      textoDaRegua.position.set(regua.ate[0] + 8 / z, regua.ate[1] - 14 / z);
    }
    for (const p of pings) {
      const fase = ((agora - p.inicio) % 1200) / 1200;
      traco.circle(p.x, p.y, 24 + fase * 96).stroke({ color: "#ffcc4d", width: 3 / z });
    }
  }

  function desenhar(agora) {
    quadro = 0;
    const inicio = performance.now();
    if (cena && blocos) {
      atualizarBlocos();
      posicionar(mundo, 1);
      posicionar(porCima, 1);
      desenharPorCima(agora, camera.estado.z);
      spriteDeLuz.visible = visaoAtual;
      spriteDeNevoa.visible = visaoAtual;
      if (visaoAtual) {
        posicionar(mundoDeLuz, ESCALA_DA_VISAO);
        posicionar(mundoDeNevoa, ESCALA_DA_VISAO);
        app.renderer.render({ container: cenaDeLuz, target: texturaDeLuz, clear: true });
        app.renderer.render({ container: cenaDeNevoa, target: texturaDeNevoa, clear: true });
      }
    }
    app.renderer.render({ container: app.stage });
    relogio.desenhou(inicio, performance.now());
    if (interfaceAtual.pings.length) agendar();
  }

  return {
    nome: "pixijs",
    async montar(alvo) {
      elemento = alvo;
      const nova = new Application();
      await nova.init({
        width: alvo.clientWidth,
        height: alvo.clientHeight,
        resolution: dprDe(),
        autoDensity: true,
        antialias: true,
        preference: "webgl",
        background: 0x000000,
        autoStart: false,
      });
      app = nova;
      app.canvas.style.cssText = "position:absolute;inset:0;display:block";
      elemento.appendChild(app.canvas);
      aoPerderContexto = (e) => {
        e.preventDefault();
        this.aoPerder?.();
      };
      app.canvas.addEventListener("webglcontextlost", aoPerderContexto);

      texturaDeLuz = RenderTexture.create({ width: 1, height: 1 });
      texturaDeNevoa = RenderTexture.create({ width: 1, height: 1 });
      spriteDeLuz = new Sprite(texturaDeLuz);
      spriteDeLuz.blendMode = "multiply";
      spriteDeNevoa = new Sprite(texturaDeNevoa);

      camadaBlocos.sortableChildren = true;
      mundo.addChild(camadaBlocos, grade, paredes, camadaTokens);
      porCima.addChild(traco, textoDaRegua);
      app.stage.addChild(mundo, spriteDeLuz, spriteDeNevoa, porCima);
      app.stage.eventMode = "none";

      luzDaMemoria.blendMode = "add";
      camadaLuzes.blendMode = "add";
      luzDeQuemVe.blendMode = "add";
      mundoDeLuz.addChild(luzDaMemoria, camadaLuzes, luzDeQuemVe);
      cenaDeLuz.addChild(fundoDeLuz, mundoDeLuz);

      furoDaMemoria.blendMode = "erase";
      furoDaMemoria.alpha = OPACIDADE_MEMORIA;
      furoVisivel.blendMode = "erase";
      mundoDeNevoa.addChild(furoDaMemoria, furoVisivel);
      cenaDeNevoa.addChild(fundoDeNevoa, mundoDeNevoa);

      observador = new ResizeObserver(ajustar);
      observador.observe(elemento);
      ajustar();
    },
    desenharCena({ cena: nova, piso, blocos: fonte }) {
      cena = nova;
      desligarFonte?.();
      blocos = fonte;
      desligarFonte = fonte.assinar({ aoChegar: agendar, aoDescartar: tirarBloco });
      const p = cena.pisos.find((x) => x.id === piso) ?? cena.pisos[0];
      grade.clear();
      const passo = cena.grade.celulaPx;
      for (let x = 0; x <= cena.largura; x += passo) grade.moveTo(x, 0).lineTo(x, cena.altura);
      for (let y = 0; y <= cena.altura; y += passo) grade.moveTo(0, y).lineTo(cena.largura, y);
      grade.stroke({ color: COR_GRADE, alpha: OPACIDADE_GRADE, pixelLine: true });
      paredes.clear();
      for (const [cor, segmentos] of paredesPorCor(p)) {
        for (const s of segmentos) paredes.moveTo(...s.a).lineTo(...s.b);
        paredes.stroke({ color: cor, width: LARGURA_PAREDE, cap: "round" });
      }
      agendar();
    },
    desenharTokens(lista) {
      tokens = lista;
      const celula = cena.grade.celulaPx;
      for (const t of lista) {
        let sprite = spritesDeToken.get(t.id);
        if (!sprite) {
          sprite = new Sprite(Texture.from(spriteDoToken(t, celula)));
          spritesDeToken.set(t.id, sprite);
          camadaTokens.addChild(sprite);
        }
        sprite.position.set(t.x - (t.lado * celula) / 2, t.y - (t.lado * celula) / 2);
      }
      camera.acompanhar();
      agendar();
    },
    desenharVisao({ area, memoria }) {
      visaoAtual = Boolean(area || memoria);
      if (area?.luzes !== luzesDeOrigem) {
        luzesDeOrigem = area?.luzes;
        for (const g of camadaLuzes.removeChildren()) g.destroy();
        for (const l of area?.luzes ?? []) {
          const degraus = degrausDaLuz(l);
          const chave = JSON.stringify(degraus);
          if (!gradientesDeLuz.has(chave)) gradientesDeLuz.set(chave, texturaRadial(degraus));
          const g = new Graphics();
          g.blendMode = "add";
          leque(g, l.poligono, gradientesDeLuz.get(chave), l.x, l.y, l.penumbra, l.cor);
          camadaLuzes.addChild(g);
        }
      }
      furoVisivel.clear();
      luzDeQuemVe.clear();
      if (area?.poligono) {
        furoVisivel.poly(Array.from(area.poligono), true).fill(0xffffff);
        if (area.visaoNoEscuro) {
          gradienteDeQuemVe ??= texturaRadial([[0, 1], [0.85, 1], [1, 0]]);
          const { x, y, raio } = area.visaoNoEscuro;
          leque(luzDeQuemVe, area.poligono, gradienteDeQuemVe, x, y, raio, COR_VISAO_NO_ESCURO);
        }
      }
      if (memoria !== memoriaDeOrigem) {
        memoriaDeOrigem = memoria;
        luzDaMemoria.clear();
        furoDaMemoria.clear();
        if (memoria) {
          const c = memoria.celulaPx;
          for (const [linha, de, ate] of memoria.faixas) {
            luzDaMemoria.rect(de * c, linha * c, (ate - de + 1) * c, c);
            furoDaMemoria.rect(de * c, linha * c, (ate - de + 1) * c, c);
          }
          luzDaMemoria.fill(COR_MEMORIA);
          furoDaMemoria.fill(0xffffff);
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
      for (const s of spritesDeToken.values()) bytes += s.texture.width * s.texture.height * 4;
      if (app) bytes += app.canvas.width * app.canvas.height * 4;
      for (const t of [texturaDeLuz, texturaDeNevoa]) if (t) bytes += t.width * t.height * 4;
      return { quadrosPorSegundo: relogio.quadrosPorSegundo(), memoriaMb: bytes / 1048576 };
    },
    /** Fora do contrato: o teste da queda para o Canvas 2D derruba o contexto de propósito. */
    perderContexto() {
      app?.renderer.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
    desmontar() {
      cancelAnimationFrame(quadro);
      quadro = 0;
      observador?.disconnect();
      desligarFonte?.();
      for (const chave of [...spritesDeBloco.keys()]) tirarBloco(chave);
      if (app) {
        app.canvas.removeEventListener("webglcontextlost", aoPerderContexto);
        app.destroy(true, { children: true, texture: true });
        app = null;
      }
    },
  };
}

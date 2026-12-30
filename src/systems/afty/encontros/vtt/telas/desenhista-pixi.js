/* VTT dos Encontros, o Desenhista (C-21) em PixiJS 8, só WebGL. A mesma ordem de camadas do Canvas 2D, com
   luz e névoa em texturas de tela de resolução reduzida.
   Tarefa T-11, 2026-12-08, a partir do benchmark (T-08).

   ⚠ Este arquivo importa o `pixi.js`: ele só pode ser alcançado por `import()` (quem faz é a moldura), senão
   a biblioteca entra no pedaço de quem o importar. O assert `t-vtt-telas.mjs` confere.

   As texturas dos blocos usam a imagem da fonte sem tomar posse: destruir a textura não fecha o
   ImageBitmap, então o outro desenhista pode seguir com a mesma fonte depois de uma troca. */

import {
  Application, CanvasSource, Container, Graphics, ImageSource, Matrix, RenderTexture, Sprite, Text, Texture,
} from "pixi.js";
import {
  COR_MEMORIA, COR_VISAO_NO_ESCURO, DURACAO_DO_PING, FONTE_DO_MAPA, OPACIDADE_GRADE, OPACIDADE_MEMORIA,
  NOMES_DE_RESERVA, TEXTO_IMAGEM_AUSENTE, blocosDoQuadro, corDoAmbiente, criarCacheDeNomes, criarCacheDeSprites,
  criarDesenhista, criarFaixas, degrausDaLuz, faseDoPing, formasDaRegua, imagemDoNome, porCimaDaNevoa, inicioDoTexto, TEXTO_DA_REGUA, spriteDoToken,
} from "./desenho-comum.js";
import { BORDA_DA_BARRA, CLARO_DA_MARCA, CONTORNO, marcasDoToken } from "./medidas-do-token.js";
import { arteDoRetrato } from "./retrato-do-token.js";
import { ladoDoToken, linhasDaGrade, pontosDaForma, raioDoCirculo, tracejar } from "./geometria.js";

const LADO_DO_GRADIENTE = 256;
const LADOS_DO_CIRCULO = 64;

function texturaRadial(degraus) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LADO_DO_GRADIENTE;
  const c = canvas.getContext("2d");
  const m = LADO_DO_GRADIENTE / 2;
  const g = c.createRadialGradient(m, m, 0, m, m, m);
  for (const [em, a] of degraus) g.addColorStop(em, `rgba(255,255,255,${a})`);
  c.fillStyle = g;
  c.fillRect(0, 0, LADO_DO_GRADIENTE, LADO_DO_GRADIENTE);
  return new Texture({ source: new CanvasSource({ resource: canvas }) });
}

/** Cada anel cheio pintado, com os buracos dele cortados de uma vez (um `cut` só por preenchimento). */
function pintarAneis(grafico, cheios, estilo) {
  for (const { anel, buracos } of cheios) {
    grafico.poly(anel.flat(), true).fill(estilo);
    if (!buracos.length) continue;
    for (const b of buracos) grafico.poly(b.flat(), true);
    grafico.cut();
  }
}

/** O preenchimento com o gradiente centrado em (x, y), em coordenadas do mundo. */
function radial(textura, x, y, raio, cor) {
  const escala = (raio * 2) / LADO_DO_GRADIENTE;
  const matrix = new Matrix(escala, 0, 0, escala, x - raio, y - raio);
  return { texture: textura, color: cor, matrix, textureSpace: "global" };
}

const circuloEmPontos = (cx, cy, r) => Array.from({ length: LADOS_DO_CIRCULO }, (_, i) => {
  const a = (i / LADOS_DO_CIRCULO) * Math.PI * 2;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});

function texto(conteudo, tamanho, cor) {
  return new Text({
    text: conteudo,
    style: {
      fill: cor, fontSize: tamanho, fontWeight: "600", fontFamily: FONTE_DO_MAPA,
      stroke: { color: "#000000", width: tamanho * 0.22, join: "round" },
    },
  });
}

/* Um `Text` cujo canto é a linha de base, como o `fillText` do Canvas 2D. */
function rotulo(conteudo, x, y, tamanho, cor) {
  const t = texto(conteudo, tamanho, cor);
  t.position.set(x, y - tamanho * 0.95);
  return t;
}

/* Rótulo de tamanho fixo NA TELA: criado em px de tela e desescalado a cada quadro. */
function rotuloFixo(lista, conteudo, x, y, px, cor) {
  const t = texto(conteudo, px, cor);
  lista.push({ t, x, y, px });
  return t;
}

/* Destruir uma textura que já foi desenhada faz o PixiJS avisar que ela segue presa a um shader (o grupo
   guardado pelo lote, que nunca mais é usado). Solta a memória da placa, desliga o aviso e destrói. */
function largar(textura) {
  if (!textura || textura.destroyed) return;
  textura.source.unload();
  textura.source.removeAllListeners("change");
  textura.source.style?.removeAllListeners("change");
  textura.destroy(true);
}

const esvaziar = (container) => { for (const f of container.removeChildren()) f.destroy({ children: true }); };

function criarPintorPixi(aoPerder) {
  let s = null;
  let app = null;
  let aoPerderContexto = null;

  const mundo = new Container();
  const camadaMapas = new Container();
  const grade = new Graphics();
  const parte = { regioes: new Container(), desenhos: new Container(), areas: new Container() };
  const camadaTokens = new Container();
  const barras = new Graphics();
  const camadaNomes = new Container();

  /* A arte, a Vida e o nome do token de quem olha que a névoa cobriria. */
  const cima = new Container();
  const tokensDeCima = new Container();
  const barrasDeCima = new Graphics();
  const nomesDeCima = new Container();
  let deCima = new Set();
  const camadaNotas = new Container();
  const paredes = new Graphics();
  const desenhosDoMestre = new Container();
  const traco = new Graphics();
  const textosDaInterface = new Container();

  const cenaDeLuz = new Container();
  const fundoDeLuz = new Graphics();
  const mundoDeLuz = new Container();
  const luzDaMemoria = new Graphics();
  const camadaLuzes = new Container();
  const camadaNoEscuro = new Container();

  const cenaDeNevoa = new Container();
  const fundoDeNevoa = new Graphics();
  const mundoDeNevoa = new Container();
  const furoDaMemoria = new Graphics();
  const furoVisivel = new Graphics();

  let texturaDeLuz = null;
  let texturaDeNevoa = null;
  let spriteDeLuz = null;
  let spriteDeNevoa = null;

  const mapas = new Map(); // índice -> { assinatura, caixa, aviso }
  const spritesDeBloco = new Map(); // `${índice}|${chave}` -> Sprite
  const texturasDeBloco = new Map(); // chave -> Texture
  const gradientesDeLuz = new Map();
  let gradienteNoEscuro = null;
  let notasFixas = []; // rótulos de tamanho fixo na tela
  let ausentesFixos = [];
  let chaveDaGrade = null;
  let corDoFundoDeLuz = null;
  let larguraDasParedes = 0;
  let fonteDosBlocos = null;

  /* O WebGL recusa imagem de outro site que não deixa ler, e o quadro inteiro parava. Esse token fica com a inicial. */
  function imagemDoToken(t) {
    const pintar = (token) => spriteDoToken(token, s.modelo.celula, s.cores, s.camera.estado.z);
    const feito = pintar(t);
    if (!t.retrato || arteDoRetrato(t.retrato).legivel) return feito;
    try {
      feito.canvas.getContext("2d").getImageData(0, 0, 1, 1);
      return feito;
    } catch {
      return pintar({ ...t, retrato: null });
    }
  }

  let zoomDosSprites = null;
  let faltamSprites = false;
  const spritesDeToken = criarCacheDeSprites(
    (t) => {
      const feito = imagemDoToken(t);
      const textura = new Texture({ source: new CanvasSource({ resource: feito.canvas, autoGenerateMipmaps: true }) });
      const sprite = new Sprite(textura);
      sprite.anchor.set(0.5);
      sprite.setSize(feito.tamanho);
      camadaTokens.addChild(sprite);
      return { sprite, textura };
    },
    ({ sprite, textura }) => {
      sprite.destroy();
      largar(textura);
    },
  );

  const nomes = criarCacheDeNomes(
    (escrito, px, dpr) => {
      const { canvas, largura } = imagemDoNome(escrito, px, dpr);
      return { largura, dpr, textura: new Texture({ source: new CanvasSource({ resource: canvas }) }) };
    },
    ({ textura }) => largar(textura),
  );
  const faixasDoQuadro = criarFaixas();
  let faixas = new Map();
  let imagensDosNomes = []; // a imagem de cada um de `spritesDosNomes`, na ordem de pintar
  let spritesDosNomes = [];

  /* A barra de Vida e o nome, do mesmo tamanho na tela em qualquer zoom. Moram no mundo, embaixo da luz e da névoa. */
  function nomesEVidas(z) {
    const novas = faixasDoQuadro(s);
    if (novas === faixas) return;
    faixas = novas;
    barras.clear();
    barrasDeCima.clear();
    for (const { t, barra: b } of faixas.values()) {
      if (!b) continue;
      const e = BORDA_DA_BARRA;
      const onde = deCima.has(t.id) ? barrasDeCima : barras;
      onde.roundRect(t.x + (b.x - e) / z, t.y + (b.y - e) / z, (b.largura + e * 2) / z, (b.altura + e * 2) / z, (b.altura / 2 + e) / z)
        .fill(CONTORNO).stroke({ color: CLARO_DA_MARCA, alpha: 0.75, width: 0.9 / z });
      if (b.cheio > 0) onde.roundRect(t.x + b.x / z, t.y + b.y / z, b.cheio / z, b.altura / z, b.altura / 2 / z).fill(s.cores.pv);
    }
    const comNome = [...faixas.values()].filter((f) => f.nome);
    const imagens = comNome.map(({ nome }) => nomes.de(nome.texto, nome.px, s.dpr));
    // Dar zoom ou mover um token só muda o lugar dos nomes: os sprites são os mesmos.
    if (imagens.length !== imagensDosNomes.length || imagens.some((imagem, i) => imagem !== imagensDosNomes[i])) {
      esvaziar(camadaNomes);
      esvaziar(nomesDeCima);
      spritesDosNomes = imagens.map((imagem) => {
        const sprite = new Sprite(imagem.textura);
        sprite.roundPixels = true; // no ponto exato da tela, senão a letra pequena sai borrada
        return sprite;
      });
      imagensDosNomes = imagens;
      nomes.reter(new Set(imagens), NOMES_DE_RESERVA);
    }
    comNome.forEach(({ t, nome }, i) => {
      const sprite = spritesDosNomes[i];
      (deCima.has(t.id) ? nomesDeCima : camadaNomes).addChild(sprite); // na ordem de pintar
      sprite.scale.set(1 / (z * imagens[i].dpr));
      sprite.position.set(t.x - imagens[i].largura / 2 / z, t.y + nome.y / z);
    });
  }

  const posicionar = (container, escala) => {
    const { x, y, z } = s.camera.estado;
    container.scale.set(z * escala);
    container.position.set((s.largura / 2 - x * z) * escala, (s.altura / 2 - y * z) * escala);
  };

  function descartar(chave) {
    for (const [id, sprite] of spritesDeBloco) {
      if (!id.endsWith(`|${chave}`)) continue;
      sprite.destroy();
      spritesDeBloco.delete(id);
    }
    largar(texturasDeBloco.get(chave));
    texturasDeBloco.delete(chave);
  }

  function limparMapas() {
    for (const chave of [...texturasDeBloco.keys()]) descartar(chave);
    spritesDeBloco.clear();
    esvaziar(camadaMapas);
    mapas.clear();
    ausentesFixos = [];
  }

  function caixaDoMapa(indice, m, ausente) {
    const c = m.colocacao;
    const assinatura = JSON.stringify([m.midia, ausente, c]);
    const atual = mapas.get(indice);
    if (atual?.assinatura === assinatura) return atual.caixa;
    tirarCaixa(indice);
    const caixa = new Container();
    caixa.zIndex = indice;
    caixa.sortableChildren = true;
    caixa.position.set(c.cx, c.cy);
    caixa.rotation = c.angulo;
    if (ausente) {
      const fundo = new Graphics();
      const x = -c.largura / 2;
      const y = -c.altura / 2;
      fundo.rect(x, y, c.largura, c.altura).fill(s.cores.card).stroke({ color: s.cores.aviso, width: 2, pixelLine: true });
      const aviso = rotuloFixo(ausentesFixos, TEXTO_IMAGEM_AUSENTE, 0, 0, 16, s.cores.texto);
      aviso.anchor.set(0.5);
      caixa.addChild(fundo, aviso);
    } else {
      caixa.scale.set(c.sx, c.sy);
      caixa.pivot.set(c.largura / (2 * c.sx), c.altura / (2 * c.sy));
    }
    camadaMapas.addChild(caixa);
    mapas.set(indice, { assinatura, caixa });
    return caixa;
  }

  function tirarCaixa(indice) {
    const atual = mapas.get(indice);
    if (!atual) return;
    for (const [id, sprite] of spritesDeBloco) {
      if (!id.startsWith(`${indice}|`)) continue;
      sprite.destroy();
      spritesDeBloco.delete(id);
    }
    ausentesFixos = ausentesFixos.filter((r) => r.t.parent !== atual.caixa);
    atual.caixa.destroy({ children: true });
    mapas.delete(indice);
  }

  function atualizarMapas() {
    // Outra fonte é outra mesa: as texturas da antiga não voltam a ser pedidas.
    if (s.fonte !== fonteDosBlocos) {
      limparMapas();
      fonteDosBlocos = s.fonte;
    }
    const quadro = blocosDoQuadro(s.modelo, s.fonte, s.camera, s.dpr);
    for (const indice of [...mapas.keys()]) if (indice >= quadro.length) tirarCaixa(indice);
    const emTela = new Set();
    for (const { mapa: m, indice, ausente, blocos } of quadro) {
      const caixa = caixaDoMapa(indice, m, ausente);
      for (const b of blocos) {
        const id = `${indice}|${b.chave}`;
        emTela.add(id);
        if (spritesDeBloco.has(id)) continue;
        let textura = texturasDeBloco.get(b.chave);
        if (!textura) {
          textura = new Texture({ source: new ImageSource({ resource: b.imagem }) });
          texturasDeBloco.set(b.chave, textura);
        }
        const sprite = new Sprite(textura);
        sprite.position.set(b.x, b.y);
        sprite.setSize(b.largura, b.altura);
        sprite.zIndex = -b.nivel; // o nível mais reduzido por baixo do mais fino
        caixa.addChild(sprite);
        spritesDeBloco.set(id, sprite);
      }
    }
    for (const [id, sprite] of spritesDeBloco) sprite.visible = emTela.has(id);
  }

  function grafico(destino, f, z) {
    const largura = f.larguraNaTela ? (f.largura ?? 2) / z : f.largura ?? 2;
    if (f.tipo === "texto") {
      destino.addChild(rotulo(f.texto ?? "", f.pontos[0][0], f.pontos[0][1], f.tamanho ?? 14 / z, f.cor));
      return;
    }
    if (f.tipo === "etiqueta") {
      textoDaRegua(f.texto, f.pontos[0][0], f.pontos[0][1], z, f.lugar);
      return;
    }
    const g = new Graphics();
    const fechado = f.tipo !== "linha";
    const circulo = f.tipo === "circulo";
    const pontos = circulo
      ? circuloEmPontos(f.pontos[0][0], f.pontos[0][1], f.raioNaTela ? f.raioNaTela / z : raioDoCirculo(f.pontos))
      : pontosDaForma(f);
    if (f.preenchimento > 0) g.poly(pontos.flat(), true).fill({ color: f.cor, alpha: f.preenchimento });
    if (largura > 0 && pontos.length > 1) {
      const estilo = { color: f.cor, width: largura, cap: "round", join: "round" };
      if (f.tracejado) {
        for (const [a, b] of tracejar(pontos, fechado, largura * 3, largura * 2)) g.moveTo(a[0], a[1]).lineTo(b[0], b[1]);
        g.stroke(estilo);
      } else {
        g.poly(pontos.flat(), fechado).stroke(estilo);
      }
    }
    destino.addChild(g);
  }

  function refazerCena() {
    const m = s.modelo;
    chaveDaGrade = null;
    for (const nome of ["regioes", "desenhos"]) {
      esvaziar(parte[nome]);
      for (const f of m[nome]) grafico(parte[nome], f, s.camera.estado.z);
    }
    esvaziar(desenhosDoMestre);
    for (const f of m.desenhosDoMestre) grafico(desenhosDoMestre, f, s.camera.estado.z);

    larguraDasParedes = 0; // o próximo `atualizarParedes` refaz

    esvaziar(camadaNotas);
    notasFixas = [];
    for (const n of m.notas) {
      const ponto = new Graphics();
      ponto.circle(0, 0, 9).fill(s.cores.aviso).stroke({ color: "#000000", width: 2 });
      ponto.position.set(n.x, n.y);
      camadaNotas.addChild(ponto);
      notasFixas.push({ t: ponto, x: n.x, y: n.y, px: 0 });
      if (n.titulo) camadaNotas.addChild(rotuloFixo(notasFixas, n.titulo, n.x, n.y, 13, s.cores.texto));
    }
  }

  /* A parede tem pelo menos 2 px na tela, como no Canvas 2D. Só refaz quando a espessura muda de verdade. */
  function atualizarParedes(z) {
    const largura = Math.max(2 / z, s.modelo.celula * 0.06);
    if (larguraDasParedes && Math.abs(largura - larguraDasParedes) < larguraDasParedes * 0.15) return;
    larguraDasParedes = largura;
    paredes.clear();
    for (const [cor, segmentos] of s.modelo.paredes) {
      for (const [a, b] of segmentos) paredes.moveTo(a[0], a[1]).lineTo(b[0], b[1]);
      paredes.stroke({ color: cor, width: largura, cap: "round" });
    }
  }

  function atualizarGrade(z) {
    const { modelo } = s;
    const vista = modelo.limites ?? s.camera.visiveis();
    const linhas = linhasDaGrade(modelo.cena.grade, vista, modelo.limites, z);
    grade.visible = Boolean(linhas);
    if (!linhas) return;
    // Com limites a grade é uma só. Sem eles, acompanha a tela.
    const chave = [linhas.x0, linhas.y0, linhas.x1, linhas.y1].join(",");
    if (chave === chaveDaGrade) return;
    chaveDaGrade = chave;
    grade.clear();
    for (const x of linhas.verticais) grade.moveTo(x, linhas.y0).lineTo(x, linhas.y1);
    for (const y of linhas.horizontais) grade.moveTo(linhas.x0, y).lineTo(linhas.x1, y);
    grade.stroke({ color: s.cores.texto, alpha: OPACIDADE_GRADE, pixelLine: true });
  }

  function refazerVisao() {
    const { area, memoria, luzes, noEscuro } = s.visao;
    esvaziar(camadaLuzes);
    for (const l of luzes) {
      const degraus = degrausDaLuz(l);
      const chave = JSON.stringify(degraus);
      if (!gradientesDeLuz.has(chave)) gradientesDeLuz.set(chave, texturaRadial(degraus));
      const g = new Graphics();
      g.blendMode = "add";
      const estilo = radial(gradientesDeLuz.get(chave), l.x, l.y, l.penumbra, l.cor ?? "#ffffff");
      if (l.aneis) pintarAneis(g, l.aneis, estilo);
      else g.circle(l.x, l.y, l.penumbra).fill(estilo);
      camadaLuzes.addChild(g);
    }
    esvaziar(camadaNoEscuro);
    for (const { x, y, raio } of noEscuro) {
      gradienteNoEscuro ??= texturaRadial([[0, 1], [0.85, 1], [1, 0]]);
      const g = new Graphics();
      g.blendMode = "add";
      pintarAneis(g, area, radial(gradienteNoEscuro, x, y, raio, COR_VISAO_NO_ESCURO));
      camadaNoEscuro.addChild(g);
    }
    furoVisivel.clear();
    pintarAneis(furoVisivel, area, 0xffffff);
    luzDaMemoria.clear();
    furoDaMemoria.clear();
    if (memoria.length) {
      for (const [x, y, w, h] of memoria) {
        luzDaMemoria.rect(x, y, w, h);
        furoDaMemoria.rect(x, y, w, h);
      }
      luzDaMemoria.fill(COR_MEMORIA);
      furoDaMemoria.fill(0xffffff);
    }
  }

  /* A vez, a seleção e o alvo num token, em px da tela. */
  function marcas(id, z) {
    const t = s.tokens.find((x) => x.id === id);
    if (!t) return;
    const d = ladoDoToken(t, s.modelo.celula) * z;
    const { arcos, tracos = [], ponta } = marcasDoToken({
      d, vez: id === s.interface.vez, selecionado: s.interface.selecao.includes(id), alvo: id === s.interface.alvo,
      barra: faixas.get(id)?.barra, quadro: t.quadro,
    });
    for (const a of arcos) {
      const r = a.r / z;
      traco.moveTo(t.x + Math.cos(a.de) * r, t.y + Math.sin(a.de) * r).arc(t.x, t.y, r, a.de, a.ate)
        .stroke({ color: a.contorno ? CONTORNO : a.claro ? CLARO_DA_MARCA : s.cores.destaqueTexto, width: a.largura / z });
    }
    for (const l of tracos) {
      traco.poly(l.pontos.flatMap(([x, y]) => [t.x + x / z, t.y + y / z]), l.fechado)
        .stroke({ color: l.contorno ? CONTORNO : l.claro ? CLARO_DA_MARCA : s.cores.destaqueTexto, width: l.largura / z, join: "miter" });
    }
    if (!ponta) return;
    traco.poly(ponta.flatMap(([x, y]) => [t.x + x / z, t.y + y / z]), true)
      .stroke({ color: CONTORNO, width: 2.4 / z, join: "round" }).fill(s.cores.destaqueTexto);
  }

  function textoDaRegua(conteudo, x, y, z, lugar) {
    const { tamanho, margemX, margemY, cor, fundo, opacidade } = TEXTO_DA_REGUA;
    const t = new Text({ text: conteudo, style: { fill: cor, fontSize: tamanho, fontWeight: "600", fontFamily: FONTE_DO_MAPA } });
    t.anchor.set(0, 0.5);
    const inicio = inicioDoTexto(t.width, lugar);
    t.position.set(inicio.x, inicio.y);
    const caixa = new Graphics()
      .roundRect(inicio.x - margemX, inicio.y - tamanho / 2 - margemY, t.width + margemX * 2, tamanho + margemY * 2, 4).fill({ color: fundo, alpha: opacidade });
    const junto = new Container();
    junto.addChild(caixa, t);
    junto.position.set(x, y);
    junto.scale.set(1 / z);
    textosDaInterface.addChild(junto);
  }

  let interfacePintada = {};
  function interfaceDoMapa(agora, z) {
    const { regua, selecao, vez, alvo, pings, formas } = s.interface;
    // Arrastar o mapa não muda nada aqui. O ping pulsa, e pede o quadro mesmo assim.
    const p = interfacePintada;
    if (!s.sujo.cena && !s.sujo.tokens && p.dados === s.interface && p.z === z && p.faixas === faixas && !p.comPing) return;
    interfacePintada = { dados: s.interface, z, faixas, comPing: pings.length > 0 };
    esvaziar(parte.areas);
    for (const f of formas) if (f.camada === "areas") grafico(parte.areas, f, z);
    traco.clear();
    esvaziar(textosDaInterface);
    for (const id of new Set([...selecao, vez, alvo].filter(Boolean))) marcas(id, z);
    for (const f of formas) if (f.camada !== "areas") grafico(textosDaInterface, f, z);
    if (regua) {
      const pontos = regua.pontos ?? [regua.de, regua.ate];
      for (const f of formasDaRegua({ ...regua, pontos }, s.cores.texto)) grafico(textosDaInterface, f, z);
      const [x, y] = regua.rotulo ?? pontos[pontos.length - 1];
      if (regua.texto) textoDaRegua(regua.texto, x, y, z, regua.lugar);
    }
    for (const p of pings) {
      const idade = agora - p.inicio;
      if (idade < 0 || idade >= DURACAO_DO_PING) continue;
      const fase = faseDoPing(idade);
      traco.circle(p.x, p.y, (12 + fase * 48) / z).stroke({ color: p.cor ?? s.cores.aviso, width: 3 / z });
    }
  }

  function tamanhoFixo(z) {
    for (const r of notasFixas) {
      r.t.scale.set(1 / z);
      if (r.px) r.t.position.set(r.x + 14 / z, r.y + (5 - r.px * 0.95) / z);
    }
    for (const r of ausentesFixos) {
      const caixa = r.t.parent;
      if (caixa) r.t.scale.set(1 / (z * caixa.scale.x), 1 / (z * caixa.scale.y));
    }
  }

  return {
    async montar(elemento, estado) {
      s = estado;
      const nova = new Application();
      await nova.init({
        width: Math.max(1, elemento.clientWidth),
        height: Math.max(1, elemento.clientHeight),
        resolution: Math.min(2, globalThis.devicePixelRatio || 1),
        autoDensity: true,
        antialias: !estado.economico,
        preference: "webgl",
        background: estado.cores.fundo,
        autoStart: false,
      });
      app = nova;
      // O tamanho na tela é do CSS: o `autoDensity` só o reescreve quando o buffer muda, e sem isto a tela de
      // densidade alta mostrava o canvas no tamanho do buffer.
      app.canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      elemento.appendChild(app.canvas);
      aoPerderContexto = (e) => {
        e.preventDefault();
        aoPerder();
      };
      app.canvas.addEventListener("webglcontextlost", aoPerderContexto);

      // `dynamic`: sem ele o sprite não ouve a textura mudar de tamanho, e ao girar o aparelho a máscara ficava no tamanho velho.
      texturaDeLuz = RenderTexture.create({ width: 1, height: 1, dynamic: true });
      texturaDeNevoa = RenderTexture.create({ width: 1, height: 1, dynamic: true });
      spriteDeLuz = new Sprite(texturaDeLuz);
      spriteDeLuz.blendMode = "multiply";
      spriteDeNevoa = new Sprite(texturaDeNevoa);

      camadaMapas.sortableChildren = true;
      mundo.addChild(camadaMapas, grade, parte.regioes, parte.desenhos, parte.areas, camadaTokens, barras, camadaNomes);
      cima.addChild(tokensDeCima, barrasDeCima, nomesDeCima, camadaNotas, paredes, desenhosDoMestre, traco, textosDaInterface);
      app.stage.addChild(mundo, spriteDeLuz, spriteDeNevoa, cima);
      app.stage.eventMode = "none";

      luzDaMemoria.blendMode = "add";
      mundoDeLuz.addChild(luzDaMemoria, camadaLuzes, camadaNoEscuro);
      cenaDeLuz.addChild(fundoDeLuz, mundoDeLuz);

      furoDaMemoria.blendMode = "erase";
      furoDaMemoria.alpha = OPACIDADE_MEMORIA;
      furoVisivel.blendMode = "erase";
      mundoDeNevoa.addChild(furoDaMemoria, furoVisivel);
      cenaDeNevoa.addChild(fundoDeNevoa, mundoDeNevoa);
    },
    ajustar() {
      app.renderer.resize(s.largura, s.altura, s.dpr);
      const w = Math.max(1, Math.round(s.largura * s.escalaDaVisao));
      const h = Math.max(1, Math.round(s.altura * s.escalaDaVisao));
      texturaDeLuz.resize(w, h);
      texturaDeNevoa.resize(w, h);
      spriteDeLuz.setSize(s.largura, s.altura);
      spriteDeNevoa.setSize(s.largura, s.altura);
      corDoFundoDeLuz = null;
      fundoDeNevoa.clear().rect(0, 0, w, h).fill(0x000000);
    },
    quadro(agora) {
      mundo.visible = cima.visible = Boolean(s.modelo);
      if (!s.modelo) {
        spriteDeLuz.visible = spriteDeNevoa.visible = false;
        app.renderer.render({ container: app.stage });
        return false;
      }
      const z = s.camera.estado.z;
      if (s.sujo.cena) refazerCena();
      if (s.sujo.visao) refazerVisao();
      if (s.sujo.tokens || s.sujo.visao || s.sujo.cena) deCima = new Set(s.tokens.filter((t) => porCimaDaNevoa(t, s.modelo.celula, s.visao)).map((t) => t.id));
      if (s.sujo.tokens || s.sujo.visao || faltamSprites || z !== zoomDosSprites) {
        zoomDosSprites = z;
        faltamSprites = spritesDeToken.atualizar(s.tokens, s.modelo.celula, z);
        s.tokens.forEach((t, i) => {
          const { sprite } = spritesDeToken.de(t.id);
          sprite.position.set(t.x, t.y);
          sprite.zIndex = i;
          const camada = deCima.has(t.id) ? tokensDeCima : camadaTokens;
          if (sprite.parent !== camada) camada.addChild(sprite);
        });
        for (const camada of [camadaTokens, tokensDeCima]) {
          camada.sortableChildren = true;
          camada.sortChildren();
        }
      }
      atualizarMapas();
      atualizarGrade(z);
      atualizarParedes(z);
      posicionar(mundo, 1);
      posicionar(cima, 1);
      tamanhoFixo(z);
      nomesEVidas(z);
      interfaceDoMapa(agora, z);

      const ambiente = corDoAmbiente(s.modelo.cena.ambiente, s.visao.comVisao);
      spriteDeLuz.visible = Boolean(ambiente);
      spriteDeNevoa.visible = s.visao.comVisao;
      if (ambiente) {
        if (ambiente !== corDoFundoDeLuz) {
          corDoFundoDeLuz = ambiente;
          fundoDeLuz.clear().rect(0, 0, texturaDeLuz.width, texturaDeLuz.height).fill(ambiente);
        }
        posicionar(mundoDeLuz, s.escalaDaVisao);
        app.renderer.render({ container: cenaDeLuz, target: texturaDeLuz, clear: true });
      }
      if (s.visao.comVisao) {
        posicionar(mundoDeNevoa, s.escalaDaVisao);
        app.renderer.render({ container: cenaDeNevoa, target: texturaDeNevoa, clear: true });
      }
      app.renderer.render({ container: app.stage });
      return faltamSprites;
    },
    descartar,
    bytes() {
      let total = app ? app.canvas.width * app.canvas.height * 4 : 0;
      for (const t of [texturaDeLuz, texturaDeNevoa]) if (t) total += t.width * t.height * 4;
      for (const { textura } of [...spritesDeToken.valores(), ...nomes.valores()]) total += textura.width * textura.height * 4;
      return total;
    },
    desmontar() {
      if (!app) return;
      app.canvas.removeEventListener("webglcontextlost", aoPerderContexto);
      limparMapas();
      spritesDeToken.limpar();
      esvaziar(camadaNomes);
      esvaziar(nomesDeCima);
      nomes.limpar();
      for (const textura of [...gradientesDeLuz.values(), gradienteNoEscuro]) largar(textura);
      gradientesDeLuz.clear();
      gradienteNoEscuro = null;
      cenaDeLuz.destroy({ children: true });
      cenaDeNevoa.destroy({ children: true });
      spriteDeLuz.destroy();
      spriteDeNevoa.destroy();
      largar(texturaDeLuz);
      largar(texturaDeNevoa);
      app.destroy({ removeView: true }, { children: true });
      app = null;
    },
    /** Fora do contrato: o teste da queda para o Canvas 2D derruba o contexto de propósito. */
    perderContexto() {
      app?.renderer.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

export function criarDesenhistaPixi() {
  let desenhista = null;
  const pintor = criarPintorPixi(() => desenhista.aoPerder?.());
  desenhista = criarDesenhista("pixijs", pintor, { aoPerder: null, perderContexto: () => pintor.perderContexto() });
  return desenhista;
}

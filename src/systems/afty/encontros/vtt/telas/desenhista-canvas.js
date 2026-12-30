/* VTT dos Encontros, o Desenhista (C-21) em Canvas 2D. Um canvas na tela e dois fora dela, em resolução
   reduzida, para a luz (multiplicada sobre o mapa) e a névoa (por cima). Só desenha quando algo muda.
   Tarefa T-11, 2026-12-08, a partir do benchmark (T-08).

   Ordem das camadas (seção 3.3): Mapa, Grade, Regiões, Desenhos, Áreas, Tokens, Nome e Vida, Luz e Névoa, Notas,
   Camada do Mestre, Interface. */

import {
  COR_MEMORIA, COR_VISAO_NO_ESCURO, DURACAO_DO_PING, FONTE_DO_MAPA, OPACIDADE_GRADE, OPACIDADE_MEMORIA,
  NOMES_DE_RESERVA, TEXTO_IMAGEM_AUSENTE, blocosDoQuadro, corDoAmbiente, criarCacheDeNomes, criarCacheDeSprites,
  criarDesenhista, criarFaixas, degrausDaLuz, faseDoPing, formasDaRegua, imagemDoNome, porCimaDaNevoa, rgba, inicioDoTexto, TEXTO_DA_REGUA, spriteDoToken,
} from "./desenho-comum.js";
import { BORDA_DA_BARRA, CLARO_DA_MARCA, CONTORNO, marcasDoToken } from "./medidas-do-token.js";
import { ladoDoToken, linhasDaGrade, pontosDaForma, raioDoCirculo } from "./geometria.js";

const caminhoDe = (pontos, fechado, caminho = new Path2D()) => {
  pontos.forEach(([x, y], i) => (i === 0 ? caminho.moveTo(x, y) : caminho.lineTo(x, y)));
  if (fechado) caminho.closePath();
  return caminho;
};

/** Todos os anéis num caminho só: pintado com "evenodd", o buraco continua buraco. */
const caminhoDosAneis = (cheios) => {
  const caminho = new Path2D();
  for (const { anel, buracos } of cheios) for (const a of [anel, ...buracos]) caminhoDe(a, true, caminho);
  return caminho;
};

function criarPintorCanvas() {
  let s = null;
  let tela = null;
  let ctx = null;
  let luz = null;
  let ctxLuz = null;
  let nevoa = null;
  let ctxNevoa = null;
  let visivel = null; // Path2D, refeito quando a visão muda (o primeiro quadro sempre refaz)
  let memoria = null;
  let luzes = [];
  const sprites = criarCacheDeSprites((t) => spriteDoToken(t, s.modelo.celula, s.cores, s.camera.estado.z));
  let zoomDosSprites = null;
  let faltamSprites = false;
  const nomes = criarCacheDeNomes(imagemDoNome);
  const imagemDe = (nome) => nomes.de(nome.texto, nome.px, s.dpr);
  const faixasDoQuadro = criarFaixas();
  let faixas = new Map();
  let deCima = new Set(); // ids dos tokens de quem olha que a névoa cobriria

  const noMundo = (c, escala) => {
    const { x, y, z } = s.camera.estado;
    c.setTransform(z * escala, 0, 0, z * escala, (s.largura / 2 - x * z) * escala, (s.altura / 2 - y * z) * escala);
  };

  function rotulo(texto, x, y, tamanho, cor) {
    ctx.font = `600 ${tamanho}px ${FONTE_DO_MAPA}`;
    ctx.lineJoin = "round";
    ctx.lineWidth = tamanho * 0.22;
    ctx.strokeStyle = "#000000";
    ctx.strokeText(texto, x, y);
    ctx.fillStyle = cor;
    ctx.fillText(texto, x, y);
  }

  function forma(f, z) {
    const largura = f.larguraNaTela ? (f.largura ?? 2) / z : f.largura ?? 2;
    if (f.tipo === "texto") {
      rotulo(f.texto ?? "", f.pontos[0][0], f.pontos[0][1], f.tamanho ?? 14 / z, f.cor);
      return;
    }
    if (f.tipo === "etiqueta") {
      textoDaRegua(f.texto, f.pontos[0][0], f.pontos[0][1], z, f.lugar);
      return;
    }
    let caminho;
    if (f.tipo === "circulo") {
      caminho = new Path2D();
      caminho.arc(f.pontos[0][0], f.pontos[0][1], f.raioNaTela ? f.raioNaTela / z : raioDoCirculo(f.pontos), 0, Math.PI * 2);
    } else {
      caminho = caminhoDe(pontosDaForma(f), f.tipo !== "linha");
    }
    if (f.preenchimento > 0) {
      ctx.globalAlpha = f.preenchimento;
      ctx.fillStyle = f.cor;
      ctx.fill(caminho);
      ctx.globalAlpha = 1;
    }
    if (largura > 0) {
      ctx.strokeStyle = f.cor;
      ctx.lineWidth = largura;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      if (f.tracejado) ctx.setLineDash([largura * 3, largura * 2]);
      ctx.stroke(caminho);
      ctx.setLineDash([]);
    }
  }

  function mapa(z) {
    for (const { mapa: m, ausente, blocos } of blocosDoQuadro(s.modelo, s.fonte, s.camera, s.dpr)) {
      const c = m.colocacao;
      ctx.save();
      ctx.translate(c.cx, c.cy);
      ctx.rotate(c.angulo);
      ctx.translate(-c.largura / 2, -c.altura / 2);
      if (ausente) {
        ctx.fillStyle = s.cores.card;
        ctx.fillRect(0, 0, c.largura, c.altura);
        ctx.strokeStyle = s.cores.aviso;
        ctx.lineWidth = 2 / z;
        ctx.setLineDash([12 / z, 8 / z]);
        ctx.strokeRect(0, 0, c.largura, c.altura);
        ctx.setLineDash([]);
        ctx.textAlign = "center";
        rotulo(TEXTO_IMAGEM_AUSENTE, c.largura / 2, c.altura / 2, 16 / z, s.cores.texto);
        ctx.textAlign = "start";
      } else {
        ctx.scale(c.sx, c.sy);
        for (const b of blocos) ctx.drawImage(b.imagem, b.x, b.y, b.largura, b.altura);
      }
      ctx.restore();
    }
  }

  function grade(z) {
    const linhas = linhasDaGrade(s.modelo.cena.grade, s.camera.visiveis(), s.modelo.limites, z);
    if (!linhas) return;
    ctx.beginPath();
    for (const x of linhas.verticais) {
      ctx.moveTo(x, linhas.y0);
      ctx.lineTo(x, linhas.y1);
    }
    for (const y of linhas.horizontais) {
      ctx.moveTo(linhas.x0, y);
      ctx.lineTo(linhas.x1, y);
    }
    ctx.strokeStyle = rgba(s.cores.texto, OPACIDADE_GRADE);
    ctx.lineWidth = 1 / z;
    ctx.stroke();
  }

  function prepararTokens(z) {
    if (s.sujo.tokens || faltamSprites || z !== zoomDosSprites) faltamSprites = sprites.atualizar(s.tokens, s.modelo.celula, z);
    zoomDosSprites = z;
    if (s.sujo.tokens || s.sujo.visao || s.sujo.cena) deCima = new Set(s.tokens.filter((t) => porCimaDaNevoa(t, s.modelo.celula, s.visao)).map((t) => t.id));
    const antes = faixas;
    faixas = faixasDoQuadro(s);
    if (faixas !== antes) nomes.reter(new Set([...faixas.values()].filter((f) => f.nome).map((f) => imagemDe(f.nome))), NOMES_DE_RESERVA);
  }

  function tokens(emCima) {
    ctx.imageSmoothingQuality = "medium"; // a imagem do token tem o dobro da cena
    for (const t of s.tokens) {
      if (deCima.has(t.id) !== emCima) continue;
      const sprite = sprites.de(t.id);
      if (!sprite) continue;
      const { canvas, tamanho } = sprite;
      ctx.drawImage(canvas, t.x - tamanho / 2, t.y - tamanho / 2, tamanho, tamanho);
    }
    ctx.imageSmoothingQuality = "low";
  }

  /* A barra de Vida e o nome, do mesmo tamanho na tela em qualquer zoom. */
  function nomesEVidas(z, emCima) {
    const daqui = [...faixas.values()].filter(({ t }) => deCima.has(t.id) === emCima);
    for (const { t, barra: b } of daqui) {
      if (!b) continue;
      const e = BORDA_DA_BARRA;
      ctx.beginPath();
      ctx.roundRect(t.x + (b.x - e) / z, t.y + (b.y - e) / z, (b.largura + e * 2) / z, (b.altura + e * 2) / z, (b.altura / 2 + e) / z);
      ctx.fillStyle = CONTORNO;
      ctx.fill();
      ctx.lineWidth = 0.9 / z;
      ctx.strokeStyle = rgba(CLARO_DA_MARCA, 0.75);
      ctx.stroke();
      if (!(b.cheio > 0)) continue;
      ctx.beginPath();
      ctx.roundRect(t.x + b.x / z, t.y + b.y / z, b.cheio / z, b.altura / z, b.altura / 2 / z);
      ctx.fillStyle = s.cores.pv;
      ctx.fill();
    }
    // O nome cai no ponto exato da tela, senão a letra pequena sai borrada.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const { t, nome } of daqui) {
      if (!nome) continue;
      const imagem = imagemDe(nome);
      const p = s.camera.paraTela(t.x, t.y);
      ctx.drawImage(imagem.canvas, Math.round((p.x - imagem.largura / 2) * s.dpr), Math.round((p.y + nome.y) * s.dpr));
    }
    noMundo(ctx, s.dpr);
  }

  function refazerVisao() {
    const { area, memoria: faixas, luzes: origem } = s.visao;
    visivel = caminhoDosAneis(area);
    memoria = new Path2D();
    for (const [x, y, w, h] of faixas) memoria.rect(x, y, w, h);
    luzes = origem.map((l) => {
      const gradiente = ctxLuz.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.penumbra);
      for (const [em, a] of degrausDaLuz(l)) gradiente.addColorStop(em, rgba(l.cor ?? "#ffffff", a));
      let caminho;
      if (l.aneis) caminho = caminhoDosAneis(l.aneis);
      else {
        caminho = new Path2D();
        caminho.arc(l.x, l.y, l.penumbra, 0, Math.PI * 2);
      }
      return { x: l.x, y: l.y, penumbra: l.penumbra, gradiente, caminho };
    });
  }

  function pintarLuz(ambiente) {
    ctxLuz.setTransform(1, 0, 0, 1, 0, 0);
    ctxLuz.globalCompositeOperation = "source-over";
    ctxLuz.fillStyle = ambiente;
    ctxLuz.fillRect(0, 0, luz.width, luz.height);
    noMundo(ctxLuz, s.escalaDaVisao);
    ctxLuz.globalCompositeOperation = "lighter";
    if (s.visao.memoria.length) {
      ctxLuz.fillStyle = COR_MEMORIA;
      ctxLuz.fill(memoria);
    }
    const r = s.camera.visiveis();
    for (const l of luzes) {
      if (l.x + l.penumbra < r.x0 || l.x - l.penumbra > r.x1 || l.y + l.penumbra < r.y0 || l.y - l.penumbra > r.y1) continue;
      ctxLuz.fillStyle = l.gradiente;
      ctxLuz.fill(l.caminho, "evenodd");
    }
    for (const { x, y, raio } of s.visao.noEscuro) {
      const g = ctxLuz.createRadialGradient(x, y, 0, x, y, raio);
      g.addColorStop(0, COR_VISAO_NO_ESCURO);
      g.addColorStop(0.85, COR_VISAO_NO_ESCURO);
      g.addColorStop(1, rgba(COR_VISAO_NO_ESCURO, 0));
      ctxLuz.fillStyle = g;
      ctxLuz.fill(visivel, "evenodd");
    }
  }

  function pintarNevoa() {
    ctxNevoa.setTransform(1, 0, 0, 1, 0, 0);
    ctxNevoa.globalCompositeOperation = "source-over";
    ctxNevoa.globalAlpha = 1;
    ctxNevoa.fillStyle = "#000000";
    ctxNevoa.fillRect(0, 0, nevoa.width, nevoa.height);
    noMundo(ctxNevoa, s.escalaDaVisao);
    ctxNevoa.globalCompositeOperation = "destination-out";
    if (s.visao.memoria.length) {
      ctxNevoa.globalAlpha = OPACIDADE_MEMORIA;
      ctxNevoa.fill(memoria);
    }
    ctxNevoa.globalAlpha = 1;
    ctxNevoa.fill(visivel, "evenodd");
  }

  function luzENevoa() {
    const ambiente = corDoAmbiente(s.modelo.cena.ambiente, s.visao.comVisao);
    if (ambiente) {
      pintarLuz(ambiente);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(luz, 0, 0, tela.width, tela.height);
      ctx.globalCompositeOperation = "source-over";
    }
    if (s.visao.comVisao) {
      pintarNevoa();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(nevoa, 0, 0, tela.width, tela.height);
    }
    noMundo(ctx, s.dpr);
  }

  function anotacoes(z) {
    for (const n of s.modelo.notas) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, 9 / z, 0, Math.PI * 2);
      ctx.fillStyle = s.cores.aviso;
      ctx.fill();
      ctx.lineWidth = 2 / z;
      ctx.strokeStyle = "#000000";
      ctx.stroke();
      if (n.titulo) rotulo(n.titulo, n.x + 14 / z, n.y + 5 / z, 13 / z, s.cores.texto);
    }
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2 / z, s.modelo.celula * 0.06);
    for (const [cor, segmentos] of s.modelo.paredes) {
      ctx.beginPath();
      for (const [a, b] of segmentos) {
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      ctx.strokeStyle = cor;
      ctx.stroke();
    }
    for (const f of s.modelo.desenhosDoMestre) forma(f, z);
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
    ctx.lineCap = "butt";
    for (const a of arcos) {
      ctx.beginPath();
      ctx.arc(t.x, t.y, a.r / z, a.de, a.ate);
      ctx.lineWidth = a.largura / z;
      ctx.strokeStyle = a.contorno ? CONTORNO : a.claro ? CLARO_DA_MARCA : s.cores.destaqueTexto;
      ctx.stroke();
    }
    ctx.lineJoin = "miter";
    for (const l of tracos) {
      ctx.lineWidth = l.largura / z;
      ctx.strokeStyle = l.contorno ? CONTORNO : l.claro ? CLARO_DA_MARCA : s.cores.destaqueTexto;
      ctx.stroke(caminhoDe(l.pontos.map(([x, y]) => [t.x + x / z, t.y + y / z]), l.fechado));
    }
    if (!ponta) return;
    const triangulo = caminhoDe(ponta.map(([x, y]) => [t.x + x / z, t.y + y / z]), true);
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.4 / z;
    ctx.strokeStyle = CONTORNO;
    ctx.stroke(triangulo);
    ctx.fillStyle = s.cores.destaqueTexto;
    ctx.fill(triangulo);
  }

  function textoDaRegua(texto, px, py, z, lugar) {
    const { tamanho, margemX, margemY, cor, fundo, opacidade } = TEXTO_DA_REGUA;
    ctx.font = `600 ${tamanho / z}px ${FONTE_DO_MAPA}`;
    ctx.textAlign = "left";
    const largura = ctx.measureText(texto).width;
    const inicio = inicioDoTexto(largura * z, lugar);
    const [x, y] = [px + inicio.x / z, py + inicio.y / z];
    ctx.globalAlpha = opacidade;
    ctx.fillStyle = fundo;
    ctx.beginPath();
    ctx.roundRect(x - margemX / z, y - (tamanho / 2 + margemY) / z, largura + (margemX * 2) / z, (tamanho + margemY * 2) / z, 4 / z);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.textBaseline = "middle";
    ctx.fillStyle = cor;
    ctx.fillText(texto, x, y);
    ctx.textBaseline = "alphabetic";
  }

  function interfaceDoMapa(agora, z) {
    const { regua, selecao, vez, alvo, pings, formas } = s.interface;
    for (const id of new Set([...selecao, vez, alvo].filter(Boolean))) marcas(id, z);
    for (const f of formas) if (f.camada !== "areas") forma(f, z);
    if (regua) {
      const pontos = regua.pontos ?? [regua.de, regua.ate];
      for (const f of formasDaRegua({ ...regua, pontos }, s.cores.texto)) forma(f, z);
      const [x, y] = regua.rotulo ?? pontos[pontos.length - 1];
      if (regua.texto) textoDaRegua(regua.texto, x, y, z, regua.lugar);
    }
    for (const p of pings) {
      const idade = agora - p.inicio;
      if (idade < 0 || idade >= DURACAO_DO_PING) continue;
      const fase = faseDoPing(idade);
      ctx.beginPath();
      ctx.arc(p.x, p.y, (12 + fase * 48) / z, 0, Math.PI * 2);
      ctx.lineWidth = 3 / z;
      ctx.strokeStyle = p.cor ?? s.cores.aviso;
      ctx.stroke();
    }
  }

  return {
    async montar(elemento, estado) {
      s = estado;
      tela = document.createElement("canvas");
      tela.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      elemento.appendChild(tela);
      ctx = tela.getContext("2d", { alpha: false });
      luz = document.createElement("canvas");
      ctxLuz = luz.getContext("2d");
      nevoa = document.createElement("canvas");
      ctxNevoa = nevoa.getContext("2d");
    },
    ajustar() {
      tela.width = Math.round(s.largura * s.dpr);
      tela.height = Math.round(s.altura * s.dpr);
      for (const c of [luz, nevoa]) {
        c.width = Math.max(1, Math.round(s.largura * s.escalaDaVisao));
        c.height = Math.max(1, Math.round(s.altura * s.escalaDaVisao));
      }
    },
    quadro(agora) {
      const z = s.camera.estado.z;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = s.cores.fundo;
      ctx.fillRect(0, 0, tela.width, tela.height);
      if (!s.modelo) return false;
      if (s.sujo.visao) refazerVisao();
      ctx.imageSmoothingQuality = "low";
      noMundo(ctx, s.dpr);
      mapa(z);
      grade(z);
      for (const f of s.modelo.regioes) forma(f, z);
      for (const f of s.modelo.desenhos) forma(f, z);
      for (const f of s.interface.formas) if (f.camada === "areas") forma(f, z);
      prepararTokens(z);
      tokens(false);
      nomesEVidas(z, false);
      luzENevoa();
      tokens(true);
      nomesEVidas(z, true);
      anotacoes(z);
      interfaceDoMapa(agora, z);
      return faltamSprites;
    },
    bytes() {
      let total = 0;
      for (const c of [tela, luz, nevoa, ...[...sprites.valores(), ...nomes.valores()].map((v) => v.canvas)]) total += c.width * c.height * 4;
      return total;
    },
    desmontar() {
      sprites.limpar();
      nomes.limpar();
      tela?.remove();
      tela = ctx = luz = ctxLuz = nevoa = ctxNevoa = null;
    },
  };
}

export const criarDesenhistaCanvas = () => criarDesenhista("canvas2d", criarPintorCanvas());

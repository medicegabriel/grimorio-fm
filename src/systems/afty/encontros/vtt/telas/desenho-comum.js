/* VTT dos Encontros, o que os dois Desenhistas (C-21) dividem: o estado, o quadro sob demanda, a medida do
   elemento, o sprite de cada token, as cores e o relógio de `medir()`. Cada desenhista só traz o PINTOR.
   Tarefa T-11, 2026-12-08, a partir do benchmark (T-08).

   O QUE CADA MÉTODO RECEBE (o contrato fixa os nomes, isto fixa os dados):

     desenharCena({ cena, piso, blocos, papel, conta })
       `cena` de C-02, `piso` o id, `blocos` a fonte de `blocos.js` (ou null), `papel` mestre, jogador ou
       espectador (o corte de exibição), `conta` quem está olhando (para o público por conta).
     desenharTokens([{ id, x, y, lado, nome, vida, retrato, livre, quadro, abatido, escondido, oculto, proprio }])
       `livre` é o token de imagem inteira, e `quadro` a forma dele (`comQuadros` de ./retrato-do-token.js, que a moldura já aplicou).
       `proprio` é o token que quem joga controla: a névoa nunca cobre a arte dele.
       `x` e `y` no centro, em px da cena. `lado` em quadrados. `vida` de 0 a 1, ou null sem barra. `escondido` e `oculto` só vêm na vista do Mestre, e têm a mesma marca: os jogadores não veem aquele token.
     desenharVisao({ area, memoria })
       `area` null é "sem névoa". Senão `{ poligono: anéis, luzes?: [{ x, y, claro, penumbra, cor,
       intensidade, poligono? }], visaoNoEscuro?: { x, y, raio } ou lista }`, em px da cena. `memoria` é a
       de C-16. O desenhista não clareia nada por conta própria: quem manda a luz é o chamador.
     desenharInterface({ regua, selecao, vez, alvo, sobre, pings, formas })
       `selecao` são ids, `vez`, `alvo` (o marcado) e `sobre` (o token sob o mouse) um id ou null.
       `regua` `{ pontos }` ou `{ de, ate }`, com `texto`, e da ferramenta Medir também `{ pontas, rotulo, lugar }`: as
       bolinhas e onde fica o texto. `formas` são as de `primitivas.js`, com
       `camada: "areas"` para ficar por baixo dos tokens e `larguraNaTela: true` para o traço não escalar. */

import { criarCamera } from "./camera.js";
import {
  CELULA_DE_EXIBICAO, celulaDe, classificarAneis, ladoDoToken, pontoNoAnel, retangulosDaMemoria,
} from "./geometria.js";
import { blocosVisiveis, colocacaoDoMapa, limitesDaCena, pisoDaCena, retanguloNaImagem } from "./mapas.js";
import { primitivasDaCena } from "./primitivas.js";
import { chaveDoBloco } from "./blocos.js";
import { CASA_DE_PERTO, CLARO_DA_MARCA, CONTORNO, faixaDoToken, ladoDoPasso, naoVisto, passoDoZoom, tracejadoDoNaoVisto } from "./medidas-do-token.js";
import { MODO, arteDoRetrato, quadroDoToken } from "./retrato-do-token.js";

export const DPR_MAXIMO = 2;
export const ESCALA_DA_VISAO = 0.5; // névoa e luz em meia resolução de tela
export const ESCALA_DA_VISAO_ECONOMICA = 0.25; // sem aceleração gráfica
export const OPACIDADE_GRADE = 0.14;
export const OPACIDADE_MEMORIA = 0.6; // quanto da névoa preta a memória apaga
export const COR_MEMORIA = "#5a5a66";
export const COR_VISAO_NO_ESCURO = "#8f93a8";
export const TEXTO_IMAGEM_AUSENTE = "Imagem Ausente";
export const FONTE_DO_MAPA = "system-ui, sans-serif";
export const DURACAO_DO_PING = 3600;
export const PERIODO_DO_PING = 1200;

const poucoMovimento = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
/** Onde o pulso do ping está, de 0 a 1. Com movimento reduzido o anel fica parado (norma D-92). */
export const faseDoPing = (idade) => (poucoMovimento?.matches ? 0.5 : (idade % PERIODO_DO_PING) / PERIODO_DO_PING);

/* ---- cores ---- */

const RESERVA = Object.freeze({
  fundo: "#060910", card: "#0f172a", texto: "#f1f5f9", destaque: "#a855f7", destaqueTexto: "#d8b4fe",
  pv: "#f43f5e", aviso: "#fbbf24",
});
const VARIAVEL = Object.freeze({
  fundo: "--afty-fundo", card: "--afty-card", texto: "--afty-texto", destaque: "--afty-destaque",
  destaqueTexto: "--afty-destaque-texto", pv: "--afty-pv", aviso: "--afty-aviso",
});

/** Os tokens `--afty-*` do elemento, em `#rrggbb` (o PixiJS não lê `color-mix` nem `oklch`). */
function lerCores(elemento) {
  const estilo = getComputedStyle(elemento);
  const tela = document.createElement("canvas");
  tela.width = tela.height = 1;
  const c = tela.getContext("2d", { willReadFrequently: true });
  const hex = (n) => n.toString(16).padStart(2, "0");
  return Object.fromEntries(Object.entries(VARIAVEL).map(([nome, variavel]) => {
    const valor = estilo.getPropertyValue(variavel).trim();
    if (!valor) return [nome, RESERVA[nome]];
    c.fillStyle = RESERVA[nome];
    c.fillStyle = valor;
    c.clearRect(0, 0, 1, 1);
    c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    return [nome, `#${hex(r)}${hex(g)}${hex(b)}`];
  }));
}

export const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const BRILHO = Object.freeze({ plena: 1, penumbra: 0.55, escuridao: 0.09 });
const BRILHO_DO_MESTRE = Object.freeze({ plena: 1, penumbra: 0.7, escuridao: 0.42 }); // sem visão de ninguém

/**
 * A cor que multiplica o mapa, ou null quando a luz ambiente não muda nada. Quem não está olhando pelos
 * olhos de um token (o Mestre) vê a escuridão mais clara.
 */
export function corDoAmbiente(ambiente, comVisao) {
  const brilho = (comVisao ? BRILHO : BRILHO_DO_MESTRE)[ambiente?.luz] ?? 1;
  const cor = /^#[0-9a-f]{6}$/i.test(ambiente?.cor ?? "") ? ambiente.cor : "#ffffff";
  const n = parseInt(cor.slice(1), 16);
  const canal = (v) => Math.round(v * brilho).toString(16).padStart(2, "0");
  const final = `#${canal((n >> 16) & 255)}${canal((n >> 8) & 255)}${canal(n & 255)}`;
  return final === "#ffffff" ? null : final;
}

/** Os degraus do gradiente de uma luz: claro cheio até o raio claro, meia luz até a penumbra. */
export function degrausDaLuz(luz) {
  const claro = Math.min(0.98, Math.max(0, luz.claro / luz.penumbra));
  const a = luz.intensidade ?? 1;
  return [[0, a], [claro, a * 0.85], [Math.min(0.99, claro + 0.02), a * 0.45], [1, 0]];
}

/* ---- sprite do token ---- */

const LADO_MAXIMO_DO_SPRITE = 512;
const LADO_MINIMO_DO_SPRITE = 128;
const TRACOS_DA_MARCA = 14;
const FUNDO_DA_INICIAL = "#475569"; // neutro, e visto no mapa claro e no escuro
let proximoRetrato = 0;
const idsDeRetrato = new WeakMap();
const idDoRetrato = (r) => {
  if (!r) return 0;
  if (!idsDeRetrato.has(r)) idsDeRetrato.set(r, ++proximoRetrato);
  return idsDeRetrato.get(r);
};

const inicialDe = (t) => (String(t.nome ?? "").trim()[0] ?? "?").toUpperCase();
/** A arte que vai ao mapa, ou null: sem retrato, ou com um todo transparente, aparece a inicial. */
const arteDe = (t) => {
  const arte = arteDoRetrato(t.retrato);
  return arte && arte.modo !== MODO.VAZIA ? arte : null;
};
/* Só o tracejado precisa de largura mínima. A imagem dos outros tokens serve em qualquer zoom. */
const passoDe = (t, celula, z) => (naoVisto(t) ? passoDoZoom(ladoDoToken(t, celula) * z) : 0);

/* O que muda a imagem do token sem contar o zoom. */
const estadoDoToken = (t, celula) => JSON.stringify([
  arteDe(t) ? null : inicialDe(t), t.lado, Boolean(t.abatido), naoVisto(t),
  idDoRetrato(t.retrato), celula, Boolean(t.livre),
]);
/** Muda quando a imagem do token muda. A posição, o nome e a Vida não entram: mover, renomear e ferir não a redesenham. */
export const assinaturaDoToken = (t, celula, z = 1) => `${estadoDoToken(t, celula)}${passoDe(t, celula, z)}`;

/**
 * O token pronto (a arte ou a inicial) num canvas, igual nos dois desenhistas. O nome e a Vida são outra
 * camada, na escala da tela. `{ canvas, tamanho }`, com o lado do canvas em px da cena. O centro dele é o do token, e ele
 * sobra em volta: um espinho e um brilho da arte inteira passam do círculo.
 */
export function spriteDoToken(token, celula, cores, z = 1) {
  const mundo = ladoDoToken(token, celula);
  const passo = passoDe(token, celula, z);
  const d = ladoDoPasso(passo);
  const m = d / 2;
  const arte = arteDe(token);
  const quadro = quadroDoToken(token);
  const inteira = Boolean(quadro) || arte?.modo === MODO.INTEIRA;
  const { caixa } = arte ?? {};

  // A arte inteira: a caixa visível no centro, com o lado maior no lado do token. A imagem toda entra nessa escala.
  let desenho = null;
  if (inteira) {
    const e = d / Math.max(caixa.largura, caixa.altura);
    desenho = { x: -(caixa.x + caixa.largura / 2) * e, y: -(caixa.y + caixa.altura / 2) * e, largura: arte.largura * e, altura: arte.altura * e };
  }
  const passa = desenho ? Math.max(-desenho.x, -desenho.y, desenho.x + desenho.largura, desenho.y + desenho.altura) : 0;
  const meio = Math.max(m + 1, Math.min(passa, d * 0.85));

  const nitidez = passo ? LADO_MINIMO_DO_SPRITE : Math.max(LADO_MINIMO_DO_SPRITE, Math.min(LADO_MAXIMO_DO_SPRITE, Math.round(mundo * 2)));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.ceil((meio * 2 * nitidez) / d);
  const c = canvas.getContext("2d");
  const escala = canvas.width / (meio * 2);
  c.setTransform(escala, 0, 0, escala, canvas.width / 2, canvas.height / 2);
  c.imageSmoothingQuality = "high";
  const circulo = (r) => {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
  };
  /* A beira do token, `dentro` px para o meio dele: o círculo, ou o retângulo da imagem inteira. Volta o comprimento da linha. */
  const beira = (dentro) => {
    if (!quadro) {
      const r = Math.max(0, m - dentro); // raio negativo derruba o desenho
      circulo(r);
      return 2 * Math.PI * r;
    }
    const [x, y] = [quadro.x, quadro.y].map((q) => Math.max(0, m * q - dentro));
    c.beginPath();
    c.rect(-x, -y, x * 2, y * 2);
    return (x + y) * 4;
  };
  const anel = (dentro, largura, cor) => {
    c.lineWidth = largura;
    c.strokeStyle = cor;
    beira(dentro);
    c.stroke();
  };

  const pintarArte = () => {
    c.save();
    if (token.abatido) c.filter = "grayscale(1) brightness(0.6)";
    if (naoVisto(token)) c.globalAlpha = 0.55;
    if (desenho) c.drawImage(arte.imagem, desenho.x, desenho.y, desenho.largura, desenho.altura);
    else if (arte) {
      // A foto alta mostra o topo, onde fica o rosto, como no retrato que vai para a Sala.
      const corte = Math.min(caixa.largura, caixa.altura);
      circulo(m);
      c.clip();
      c.drawImage(arte.imagem, caixa.x + (caixa.largura - corte) / 2, caixa.y, corte, corte, -m, -m, d, d);
    } else {
      circulo(m);
      c.fillStyle = FUNDO_DA_INICIAL;
      c.fill();
      c.fillStyle = "#ffffff";
      c.strokeStyle = "#000000";
      c.lineJoin = "round";
      c.lineWidth = d * 0.05;
      c.font = `700 ${d * 0.42}px ${FONTE_DO_MAPA}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.strokeText(inicialDe(token), 0, d * 0.02);
      c.fillText(inicialDe(token), 0, d * 0.02);
    }
    c.restore();
  };

  pintarArte();
  // Quem os jogadores não veem tem um tracejado claro na beira, por cima da arte.
  if (naoVisto(token)) {
    // Na imagem estreita a linha é mais fina, para não cobrir a arte.
    const { largura, base } = tracejadoDoNaoVisto(quadro ? d * Math.max(0.5, Math.min(quadro.x, quadro.y)) : d);
    const traco = beira(base / 2) / TRACOS_DA_MARCA;
    anel(base / 2, base, CONTORNO);
    c.setLineDash([traco * 0.58, traco * 0.42]);
    anel(base / 2, largura, CLARO_DA_MARCA);
    c.setLineDash([]);
  }

  if (token.abatido) {
    const [x, y] = quadro ? [m * quadro.x * 0.7, m * quadro.y * 0.7] : [m * 0.52, m * 0.52];
    c.lineCap = "round";
    for (const [cor, largura] of [[CONTORNO, d * 0.11], [cores.pv, d * 0.07]]) {
      c.strokeStyle = cor;
      c.lineWidth = largura;
      c.beginPath();
      c.moveTo(-x, -y);
      c.lineTo(x, y);
      c.moveTo(x, -y);
      c.lineTo(-x, y);
      c.stroke();
    }
  }
  return { canvas, tamanho: (mundo * meio * 2) / d };
}

const QUADROS_DO_PASSO = 10; // com o zoom parado, em quantos quadros todas as imagens se refazem
const ATRASO_NO_ZOOM = 2; // passos (uma oitava de zoom) que a imagem espera enquanto o zoom ainda anda

/**
 * Guarda o que o pintor fez de cada token enquanto o desenho dele não muda. Token novo ou mudado (tamanho, Oculto, Abatido)
 * é refeito na hora. Quando só o `passo` do zoom mudou, a imagem de antes ainda serve por alguns quadros, e refazer a mesa
 * inteira de uma vez travava o zoom: vai um pouco por quadro, a mais antiga primeiro, e quase tudo depois que ele para.
 * `atualizar` devolve true enquanto falta.
 */
export function criarCacheDeSprites(fazer, desfazer = () => {}) {
  const itens = new Map(); // id -> { estado, passo, valor }, da imagem mais antiga para a mais nova
  let zoomDeAntes = null;
  const refazer = (t, estado, passo) => {
    const atual = itens.get(t.id);
    if (atual) desfazer(atual.valor);
    itens.delete(t.id);
    itens.set(t.id, { estado, passo, valor: fazer(t) });
  };
  return {
    atualizar(tokens, celula, z = 1) {
      const espera = z === zoomDeAntes ? 1 : ATRASO_NO_ZOOM;
      zoomDeAntes = z;
      const vivos = new Map();
      let falta = false;
      for (const t of tokens) {
        const passo = passoDe(t, celula, z);
        const estado = estadoDoToken(t, celula);
        vivos.set(t.id, { t, passo });
        if (itens.get(t.id)?.estado !== estado) refazer(t, estado, passo);
      }
      const atrasados = [];
      for (const [id, item] of itens) {
        const vivo = vivos.get(id);
        if (!vivo) {
          desfazer(item.valor);
          itens.delete(id);
        } else if (vivo.passo !== item.passo) {
          falta = true;
          if (Math.abs(vivo.passo - item.passo) >= espera) atrasados.push([vivo, item.estado]);
        }
      }
      const agora = Math.ceil(tokens.length / QUADROS_DO_PASSO);
      for (const [{ t, passo }, estado] of atrasados.slice(0, agora)) refazer(t, estado, passo);
      return falta;
    },
    de: (id) => itens.get(id)?.valor,
    valores: () => [...itens.values()].map((i) => i.valor),
    limpar() {
      for (const item of itens.values()) desfazer(item.valor);
      itens.clear();
    },
  };
}

/* ---- o nome e a Vida ---- */

const BORDA_DO_NOME = 3.2;

/** O nome branco com contorno, num canvas. `largura` e `altura` em px da tela. O topo do canvas é o topo da linha. */
export function imagemDoNome(texto, px, dpr) {
  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  const fonte = `600 ${px}px ${FONTE_DO_MAPA}`;
  c.font = fonte;
  canvas.width = Math.ceil((c.measureText(texto).width + BORDA_DO_NOME * 2) * dpr);
  canvas.height = Math.ceil(px * 1.5 * dpr);
  c.scale(dpr, dpr); // mudar o tamanho zerou o contexto
  c.font = fonte;
  c.lineJoin = "round";
  c.lineWidth = BORDA_DO_NOME;
  c.strokeStyle = "#000000";
  c.strokeText(texto, BORDA_DO_NOME, px * 1.05);
  c.fillStyle = "#ffffff";
  c.fillText(texto, BORDA_DO_NOME, px * 1.05);
  return { canvas, largura: canvas.width / dpr, altura: canvas.height / dpr };
}

/* Nomes fora da tela que ficam prontos: o zoom que passa e volta pela casa de perto refazia todos. */
export const NOMES_DE_RESERVA = 120;

/** As imagens de nome em uso. O que sai de `reter` é desfeito, do mais antigo para o mais novo, até sobrar `reserva`. */
export function criarCacheDeNomes(fazer, desfazer = () => {}) {
  const itens = new Map();
  return {
    de(texto, px, dpr) {
      const chave = JSON.stringify([texto, px, dpr]);
      if (!itens.has(chave)) itens.set(chave, fazer(texto, px, dpr));
      return itens.get(chave);
    },
    reter(valores, reserva = 0) {
      let sobra = itens.size - valores.size - reserva;
      for (const [chave, valor] of itens) {
        if (sobra <= 0) break;
        if (valores.has(valor)) continue;
        sobra--;
        desfazer(valor);
        itens.delete(chave);
      }
    },
    valores: () => [...itens.values()],
    limpar() {
      for (const valor of itens.values()) desfazer(valor);
      itens.clear();
    },
  };
}

/* Um token está à vista se o centro ou a borda dele cai na área. O nome fica fora do círculo, e de longe passa de uma casa:
   só a ordem de pintar não bastaria para o de um token coberto não sobrar no claro. */
const pontosDoToken = (t, celula) => {
  const r = (ladoDoToken(t, celula) / 2) * 0.9;
  if (t.quadro) {
    const [x, y] = [r * t.quadro.x, r * t.quadro.y];
    return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [t.x + i * x, t.y + j * y]));
  }
  return [[t.x, t.y], ...Array.from({ length: 8 }, (_, i) => [t.x + Math.cos((i * Math.PI) / 4) * r, t.y + Math.sin((i * Math.PI) / 4) * r])];
};
const naArea = (visao) => ([x, y]) => visao.area.some(({ anel, buracos }) => pontoNoAnel(x, y, anel) && !buracos.some((b) => pontoNoAnel(x, y, b)));
export function tokenAVista(t, celula, visao) {
  return !visao?.comVisao || Boolean(t.proprio) || pontosDoToken(t, celula).some(naArea(visao));
}

/**
 * O token de quem olha (`proprio`) que a névoa cobriria, no todo ou em parte: a arte, a Vida e o nome dele vão por cima dela
 * (autor, 2026-12-25). Inteiro na área ele fica com os outros, embaixo da luz.
 */
export function porCimaDaNevoa(t, celula, visao) {
  return Boolean(t.proprio && visao?.comVisao) && !pontosDoToken(t, celula).every(naArea(visao));
}

/* De longe o nome é mais largo que a casa e cobria a arte do token de baixo. Ali ele passa para cima da ponta, se em cima
   não houver token. `lista` só tem quem está à vista: o nome que muda de lugar não pode denunciar um token escondido. */
function desviarNomes(faixas, lista, celula, z) {
  if (celula * z >= CASA_DE_PERTO) return;
  for (const f of faixas.values()) {
    if (!f.nome) continue;
    const alto = f.nome.px * 1.25;
    const cobre = (y) => lista.some((o) => {
      const r = (ladoDoToken(o, celula) * z) / 2;
      const [dx, dy] = [(o.x - f.t.x) * z, (o.y - f.t.y) * z];
      const [rx, ry] = [r * (o.quadro?.x ?? 1), r * (o.quadro?.y ?? 1)];
      return o !== f.t && Math.abs(dx) < rx + f.meioNome && dy + ry > y && dy - ry < y + alto;
    });
    const emCima = -f.topo - alto - 1;
    if (cobre(f.nome.y) && !cobre(emCima)) f.nome = { ...f.nome, y: emCima };
  }
}

/** A barra e o nome de cada token à vista, por id, na ordem de pintar: quem está em foco por último. */
export function faixasDosTokens({ tokens, celula, z, visao, vez = null, selecao = [], sobre = null }) {
  const emFoco = (t) => t.id === vez || t.id === sobre || selecao.includes(t.id);
  const lista = tokens.filter((t) => tokenAVista(t, celula, visao));
  const faixas = new Map([...lista.filter((t) => !emFoco(t)), ...lista.filter(emFoco)].map((t) => [t.id, {
    t,
    ...faixaDoToken({
      d: ladoDoToken(t, celula) * z, casa: celula * z, nome: t.nome, vida: t.vida, abatido: t.abatido,
      vez: t.id === vez, selecionado: selecao.includes(t.id), sobre: t.id === sobre, quadro: t.quadro,
    }),
  }]));
  desviarNomes(faixas, lista, celula, z);
  return faixas;
}

/** As faixas do quadro. A mesma lista volta enquanto o zoom, os tokens, a visão e o foco não mudam: arrastar o mapa não a refaz. */
export function criarFaixas() {
  let chave = null;
  let faixas = new Map();
  return (s) => {
    const { vez, selecao, sobre } = s.interface;
    const nova = JSON.stringify([s.camera.estado.z, s.modelo.celula, vez, selecao, sobre]);
    if (nova !== chave || s.sujo.tokens || s.sujo.visao || s.sujo.cena) {
      chave = nova;
      faixas = faixasDosTokens({ tokens: s.tokens, celula: s.modelo.celula, z: s.camera.estado.z, visao: s.visao, vez, selecao, sobre });
    }
    return faixas;
  };
}

/* ---- relógio ---- */

function criarRelogio() {
  const instantes = [];
  const custos = [];
  return {
    desenhou(inicio, fim) {
      instantes.push(inicio);
      custos.push(fim - inicio);
      if (instantes.length > 4000) {
        instantes.shift();
        custos.shift();
      }
    },
    zerar() {
      instantes.length = 0;
      custos.length = 0;
    },
    quadrosPorSegundo() {
      const ultimos = instantes.slice(-60);
      return ultimos.length < 2 ? null : ((ultimos.length - 1) * 1000) / (ultimos[ultimos.length - 1] - ultimos[0]);
    },
    amostras: () => ({ instantes: [...instantes], custos: [...custos] }),
  };
}

/* ---- o que um quadro precisa ---- */

function prepararCena({ cena, piso, papel = "mestre", conta = null }, fonte) {
  if (!cena) return null;
  const oPiso = pisoDaCena(cena, piso);
  const celula = celulaDe(cena);
  const manifestoDe = (midia) => fonte?.manifestoDe(midia) ?? null;
  const mapas = (oPiso?.mapas ?? []).map((mapa) => {
    const manifesto = manifestoDe(mapa.midia);
    return { midia: mapa.midia, manifesto, colocacao: colocacaoDoMapa(mapa, manifesto) };
  }).filter((m) => m.colocacao);
  return {
    cena,
    celula: celula || CELULA_DE_EXIBICAO,
    papel,
    mapas,
    limites: limitesDaCena(cena, oPiso, manifestoDe),
    ...primitivasDaCena(cena, oPiso, { papel, conta, celula }),
  };
}

/**
 * Os blocos que o quadro pinta, por imagem do piso: `[{ mapa, indice, ausente, blocos: [{ chave, imagem,
 * x, y, largura, altura, nivel }] }]`, em px da imagem e na ordem de baixo para cima. Também pede à fonte o
 * que falta e devolve ao orçamento o que saiu da tela.
 */
export function blocosDoQuadro(modelo, fonte, camera, dpr) {
  const emUso = new Set();
  const vista = camera.visiveis();
  const lista = (modelo?.mapas ?? []).map((mapa, indice) => {
    const ausente = !fonte || fonte.ausente(mapa.midia);
    const blocos = [];
    if (!ausente) {
      const { colocacao, manifesto, midia } = mapa;
      const escala = camera.estado.z * dpr * Math.max(colocacao.sx, colocacao.sy);
      const r = retanguloNaImagem(colocacao, vista);
      for (const b of blocosVisiveis(manifesto, r, escala, fonte.nivelMinimoDe(midia))) {
        const chave = chaveDoBloco(midia, b.nome);
        emUso.add(chave);
        const imagem = fonte.obter(midia, b.nome);
        if (imagem) blocos.push({ ...b, chave, imagem });
      }
    }
    return { mapa, indice, ausente, blocos };
  });
  fonte?.reter(emUso);
  return lista;
}

/** A caixa escura do texto da régua e das etiquetas, em px da tela, e onde ela fica quando ninguém diz: à direita da ponta. */
export const TEXTO_DA_REGUA = Object.freeze({ tamanho: 16, x: 16, margemX: 6, margemY: 4, cor: CLARO_DA_MARCA, fundo: CONTORNO, opacidade: 0.88 });

/** Onde o texto começa, em px da tela a partir do ponto: `lugar` é `{ dx, dy, alinha }`, e `alinha` diz que lado dele fica no `dx`. */
export function inicioDoTexto(largura, { dx = TEXTO_DA_REGUA.x, dy = 0, alinha = "esquerda" } = {}) {
  return { x: dx - (alinha === "direita" ? largura : alinha === "centro" ? largura / 2 : 0), y: dy };
}

/** A linha da régua: clara sobre uma base escura, para aparecer em qualquer arte, e com `pontas` uma bolinha em cada ponto. */
export function formasDaRegua({ pontos, pontas }, cor) {
  const linha = (largura, tinta) => ({ tipo: "linha", pontos, cor: tinta, largura, larguraNaTela: true, preenchimento: 0 });
  const bola = (raioNaTela, tinta) => (p) => ({ tipo: "circulo", pontos: [p], raioNaTela, cor: tinta, largura: 0, preenchimento: 1 });
  return [
    linha(7, CONTORNO), ...(pontas ? pontos.map(bola(7.5, CONTORNO)) : []),
    linha(3, cor), ...(pontas ? pontos.map(bola(5, cor)) : []),
  ];
}

/* ---- o desenhista ---- */

const SEM_INTERFACE = Object.freeze({ regua: null, selecao: [], vez: null, alvo: null, sobre: null, pings: [], formas: [] });

/**
 * O Desenhista de C-21 em cima de um pintor `{ montar(elemento, estado), ajustar(), quadro(agora),
 * descartar(chave)?, bytes(), desmontar() }`. O pintor lê `estado` e refaz o que `estado.sujo` marcar. O `quadro` devolve
 * true quando ficou trabalho para o próximo.
 */
export function criarDesenhista(nome, pintor, extras = {}) {
  const relogio = criarRelogio();
  const estado = {
    camera: criarCamera(),
    economico: false,
    cores: RESERVA,
    elemento: null,
    largura: 0,
    altura: 0,
    dpr: 1,
    escalaDaVisao: ESCALA_DA_VISAO,
    modelo: null,
    fonte: null,
    tokens: [],
    visao: { comVisao: false, area: [], luzes: [], noEscuro: [], memoria: [] },
    interface: SEM_INTERFACE,
    sujo: { cena: true, tokens: true, visao: true },
  };
  let quadro = 0;
  let montado = false;
  let observador = null;
  let desligarFonte = null;
  let desligarCamera = null;
  let aoMedir = null;
  let aoPintar = null; // quadro pronto: a câmera de agora é a que está na tela
  let pedidoDeCena = null;

  const agendar = () => {
    if (!quadro && montado) quadro = requestAnimationFrame(desenhar);
  };

  function desenhar(agora) {
    quadro = 0;
    if (!montado || !(estado.largura > 0) || !(estado.altura > 0)) return;
    const inicio = performance.now();
    const falta = pintor.quadro(agora);
    // Sem cena o pintor não consumiu nada: o que está sujo continua sujo.
    if (estado.modelo) estado.sujo.cena = estado.sujo.tokens = estado.sujo.visao = false;
    relogio.desenhou(inicio, performance.now());
    aoPintar?.();
    // O ping pulsa sozinho: enquanto houver um vivo, o quadro se repete.
    if (falta || estado.interface.pings.some((p) => agora - p.inicio < DURACAO_DO_PING)) agendar();
  }

  function ajustar() {
    const { elemento } = estado;
    if (!montado || !elemento) return;
    estado.largura = elemento.clientWidth;
    estado.altura = elemento.clientHeight;
    estado.dpr = estado.economico ? 1 : Math.min(DPR_MAXIMO, globalThis.devicePixelRatio || 1);
    estado.camera.medida(estado.largura, estado.altura);
    if (estado.largura > 0 && estado.altura > 0) {
      pintor.ajustar();
      aoMedir?.();
      // Mudar o tamanho apaga o canvas: pinta já, sem esperar o próximo quadro.
      cancelAnimationFrame(quadro);
      desenhar(performance.now());
    }
  }

  const prepararDeNovo = () => {
    estado.modelo = prepararCena(pedidoDeCena ?? {}, estado.fonte);
    estado.sujo.cena = estado.sujo.tokens = true;
  };

  const desenhista = {
    nome,
    async montar(elemento, opcoes = {}) {
      estado.elemento = elemento;
      estado.economico = Boolean(opcoes.economico);
      estado.escalaDaVisao = estado.economico ? ESCALA_DA_VISAO_ECONOMICA : ESCALA_DA_VISAO;
      if (opcoes.camera) estado.camera = opcoes.camera;
      aoMedir = opcoes.aoMedir ?? null;
      aoPintar = opcoes.aoPintar ?? null;
      estado.cores = lerCores(elemento);
      await pintor.montar(elemento, estado);
      montado = true;
      desligarCamera = estado.camera.assinar(agendar);
      observador = new ResizeObserver(ajustar);
      observador.observe(elemento);
      ajustar();
    },
    desenharCena(pedido) {
      pedidoDeCena = pedido;
      const fonte = pedido?.blocos ?? null;
      if (fonte !== estado.fonte) {
        desligarFonte?.();
        estado.fonte = fonte;
        desligarFonte = fonte?.assinar({
          aoChegar: agendar,
          aoDescartar: (chave) => pintor.descartar?.(chave),
          aoFalhar: agendar,
        }) ?? null;
      }
      prepararDeNovo();
      agendar();
    },
    desenharTokens(lista) {
      estado.tokens = Array.isArray(lista) ? lista : [];
      estado.sujo.tokens = true;
      estado.camera.acompanhar((id) => estado.tokens.find((t) => t.id === id) ?? null);
      agendar();
    },
    desenharVisao({ area = null, memoria = null } = {}) {
      const noEscuro = area?.visaoNoEscuro;
      estado.visao = {
        comVisao: Boolean(area || memoria),
        area: classificarAneis(area?.poligono),
        luzes: (area?.luzes ?? [])
          .filter((l) => l.penumbra > 0)
          .map((l) => ({ ...l, aneis: l.poligono ? classificarAneis(l.poligono) : null })),
        noEscuro: (Array.isArray(noEscuro) ? noEscuro : noEscuro ? [noEscuro] : []).filter((v) => v.raio > 0),
        memoria: retangulosDaMemoria(memoria),
      };
      estado.sujo.visao = true;
      agendar();
    },
    desenharInterface(dados) {
      estado.interface = { ...SEM_INTERFACE, ...dados };
      agendar();
    },
    get camera() {
      return estado.camera;
    },
    relogio,
    medir() {
      return {
        quadrosPorSegundo: relogio.quadrosPorSegundo(),
        memoriaMb: ((estado.fonte?.bytes() ?? 0) + (montado ? pintor.bytes() : 0)) / 1048576,
      };
    },
    desmontar() {
      montado = false;
      cancelAnimationFrame(quadro);
      quadro = 0;
      observador?.disconnect();
      desligarCamera?.();
      desligarFonte?.();
      desligarFonte = null;
      estado.fonte = null;
      pintor.desmontar();
    },
    ...extras,
  };
  return desenhista;
}

/* A MÁSCARA DA ARTE POR PARTICIPANTE, o modo Estrito da Sala (VTT dos Encontros, T-69, entrega E-36, 2026-12-21).
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.5, 4.8 e 4.9, decisão D-19 = A. Entra pelo encaixe de `sala-projetor.js`.

   O QUE ELA FAZ, para cada vista com área:
     - o bloco de 512 px inteiramente dentro de A ∪ M continua concedido, compartilhado por todos;
     - o bloco da BORDA nunca é concedido. Ele vai recortado, só para a conta, em `caminhoMascarado`. Sem espaço, sem o
       endereço do Worker, sem WebP ou sem a imagem, ele fica SEM ARTE, nunca inteiro;
     - a porta sai recortada pela área nos dois modos (as paredes já vêm recortadas da projeção).
   No modo Padrão (`arteDoMapa`, sala-arte.js) o bloco da borda vai inteiro, pela concessão, e só a geometria é recortada.

   A MÁSCARA é feita em quadrados de 16 px da IMAGEM, arredondando para dentro: o quadrado só entra se cada ponto dele está em
   A (nenhuma aresta passa por dentro dele e o centro está em A) ou numa célula de M. Quadrado com uma parte em cada uma é
   conferido célula a célula. A e M são os que a conta recebe (px inteiros e células de C-16).

   O ENVIO (docs/a-fazer.md, T-33, saída A). O caminho é fixo por conta e bloco, então o arquivo novo vai por cima do velho:
     - sai de `gravada`, depois que o banco aceitou a vista e nunca antes. A primeira mudança depois de 1 s
       quieto vai na hora. As seguintes, enquanto a borda do lugar segue mudando (o token andando), são juntadas: 1 s depois da
       primeira delas, só com o estado final. O recorte igual não vai de novo;
     - o bloco que deixou de ser borda recebe um arquivo VAZIO na hora: o caminho continua legível pela conta, e nada na Sala
       aberta apaga arquivo. A cota do caminho segue pelo maior tamanho que ele já teve (trava de custo, 2026-12-23);
     - quando a conta PERDE o que lembrava (época nova, névoa que cobriu de novo), e na primeira vista de cada mandato, que não
       sabe o que o arquivo mostra, o vazio vai ANTES da vista nova, em `preparar`, com prazo. O prazo que venceu não é esperado
       de novo naquele lugar até os vazios chegarem: com o R2 fora, a vista não pode congelar. Passado o prazo a vista segue, e o vazio continua na fila;
     - recusa por teto (Sala, conta, site ou envios do dia): se o arquivo velho mostra algo, ele é trocado pelo vazio, e o bloco
       tenta de novo mais tarde. O Mestre lê qual teto foi;
     - o evento `EVENTO_DA_MASCARA` sai no tópico pessoal da conta quando os blocos dela terminam, sem esperar as outras contas.
   Sem o mandato (`perdeu`) a fila é jogada fora: quem conduz é que envia.

   ⚠ Mapa GIRADO, ou esticado mais num lado que no outro, não tem arte na Sala: a grade dos blocos (`gradeDaMidia`) ignora os
   dois, e o índice concederia outro lugar do mapa. */

import { nomeDoBloco } from "../systems/afty/encontros/vtt/telas/mapas.js";
import { depositoDoAparelho } from "../systems/afty/encontros/vtt/midia.js";
import { cliente } from "./nuvem-sync.js";
import { ARTE_DO_MAPA, arteDoMapa, caminhoMascarado, EVENTO_DA_MASCARA } from "./sala-arte.js";
import {
  AVISOS_MIDIA_SALA, BLOCOS_POR_LINHA, enviarMidia, gradeDaMidia, indiceDoBloco, LADO_DO_BLOCO, lerCaminho, paraWebp,
  posicaoDoBloco, RECUSAS_POR_TETO, TIPO_WEBP,
} from "./sala-midia.js";

/** O lado do quadrado da máscara, em px da imagem. */
export const LADO_DO_QUADRADO = 16;
const POR_BLOCO = LADO_DO_BLOCO / LADO_DO_QUADRADO;
export const JUNTAR_ENVIOS_MS = 1_000;
export const ESPERA_SEM_ESPACO_MS = 30_000;
const PRAZO_DO_VAZIO_MS = 5_000;
const PRAZO_DO_ENVIO_MS = 30_000;
const PRAZO_DA_LEITURA_MS = 5_000;
/* Quantas leituras da lista falham antes de a vista seguir sem ela. */
const FALHAS_DA_LISTA = 3;
const ENVIOS_JUNTOS = 4;
const ESPERAS_DE_ERRO = [2_000, 5_000, 15_000, 30_000];
/* Folga das contas em px de quadrado: só separa "encosta" de "passa por dentro". */
const E = 1e-9;

/** Um WebP transparente de 1 por 1 px, sem perda. Fixo, para o vazio sair também de navegador que não escreve WebP. */
export const VAZIO_WEBP = Uint8Array.from(atob("UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=="), (c) => c.charCodeAt(0));
/** O conteúdo de um caminho: o texto da máscara, vazio, ou desconhecido (outro aparelho, envio sem resposta). */
const VAZIO = "vazio";
const INCERTO = "incerto";

/* ============================================================ */
/* A GEOMETRIA DA IMAGEM                                         */
/* ============================================================ */

/**
 * Onde a imagem dos jogadores fica na cena: canto, lado do quadrado de 16 px em px da cena (`qx`, `qy`), quantos quadrados
 * ela tem (`fimX`, `fimY`, com fração) e o tamanho dela no nível dos blocos. Null quando a grade de blocos não corresponde à
 * imagem (sem manifesto, girada, esticada, bloco partido entre dois recortes do depósito).
 */
export function geometriaDaArte(mapa, manifesto) {
  const grade = gradeDaMidia(mapa, manifesto);
  if (!grade || !(mapa.altura > 0) || (Number(mapa.rotacao) || 0) % 360 !== 0 || !(manifesto.lado >= LADO_DO_BLOCO)
    || manifesto.lado % LADO_DO_BLOCO !== 0) return null;
  if (Math.abs(mapa.altura - (manifesto.altura * mapa.largura) / manifesto.largura) > 1) return null;
  const px = 2 ** grade.nivel * LADO_DO_QUADRADO; // px da imagem inteira por quadrado
  return {
    x: grade.x, y: grade.y, qx: (px * mapa.largura) / manifesto.largura, qy: (px * mapa.altura) / manifesto.altura,
    fimX: manifesto.largura / px, fimY: manifesto.altura / px,
    largura: Math.ceil(manifesto.largura / 2 ** grade.nivel), altura: Math.ceil(manifesto.altura / 2 ** grade.nivel),
    nivel: grade.nivel, blocosPorTile: manifesto.lado / LADO_DO_BLOCO,
  };
}

/* ============================================================ */
/* OS QUADRADOS DENTRO DE A ∪ M                                  */
/* ============================================================ */

/* A aresta passa por dentro do retângulo aberto? Encostar na borda não conta. */
function cruza([ax, ay, bx, by], x0, y0, x1, y1) {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  for (const [d, o, de, ate] of [[dx, ax, x0 + E, x1 - E], [dy, ay, y0 + E, y1 - E]]) {
    if (d === 0) { if (o <= de || o >= ate) return false; continue; }
    const a = (de - o) / d;
    const b = (ate - o) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
    if (t0 >= t1) return false;
  }
  return true;
}

/* As arestas de A em unidades de quadrado, separadas pela linha de quadrados que tocam. */
function arestasPorLinha(poligono, geo, linhas) {
  const porLinha = Array.from({ length: linhas }, () => []);
  for (const anel of poligono ?? []) {
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
      const a = [(anel[j][0] - geo.x) / geo.qx, (anel[j][1] - geo.y) / geo.qy, (anel[i][0] - geo.x) / geo.qx, (anel[i][1] - geo.y) / geo.qy];
      const de = Math.max(0, Math.floor(Math.min(a[1], a[3]) - E));
      const ate = Math.min(linhas - 1, Math.floor(Math.max(a[1], a[3]) + E));
      for (let l = de; l <= ate; l++) porLinha[l].push(a);
    }
  }
  return porLinha;
}

function pontoEmA(arestas, x, y) {
  let dentro = false;
  for (const [ax, ay, bx, by] of arestas) if ((ay <= y) !== (by <= y) && x < ax + ((y - ay) * (bx - ax)) / (by - ay)) dentro = !dentro;
  return dentro;
}

/* M para perguntar célula a célula. A memória começa na origem da cena. */
function celulasDaMemoria(memoria) {
  const porLinha = new Map();
  for (const [l, c0, c1] of memoria?.faixas ?? []) {
    if (!porLinha.has(l)) porLinha.set(l, []);
    porLinha.get(l).push([c0, c1]);
  }
  return (l, c) => !!porLinha.get(l)?.some(([a, b]) => c >= a && c <= b);
}

/**
 * Os quadrados de 16 px inteiramente em A ∪ M: `{ colunas, linhas, dentro }`, com `dentro` de zeros e uns. O quadrado da ponta
 * da imagem vale só até onde ela vai.
 */
export function quadradosDentro(area, geo) {
  const { fimX, fimY } = geo;
  const colunas = Math.ceil(fimX);
  const linhas = Math.ceil(fimY);
  const dentro = new Uint8Array(colunas * linhas);
  const porLinha = arestasPorLinha(area?.poligono, geo, linhas);
  const cel = area?.memoria?.celulaPx ?? 1;
  const naMemoria = celulasDaMemoria(area?.memoria);
  const temMemoria = (area?.memoria?.faixas ?? []).length > 0;
  const faixaDeCelulas = (de, ate) => [Math.floor(de / cel + E), Math.ceil(ate / cel - E) - 1];
  const celulasX = Array.from({ length: colunas }, (_, c) => faixaDeCelulas(geo.x + c * geo.qx, geo.x + Math.min(c + 1, fimX) * geo.qx));
  const cortadas = new Uint8Array(colunas);
  const centros = new Uint8Array(colunas);

  for (let l = 0; l < linhas; l++) {
    const arestas = porLinha[l];
    const y1 = Math.min(l + 1, fimY);
    const yc = (l + y1) / 2;
    cortadas.fill(0);
    centros.fill(0);
    const xs = [];
    for (const [ax, ay, bx, by] of arestas) {
      if ((ay <= yc) !== (by <= yc)) xs.push(ax + ((yc - ay) * (bx - ax)) / (by - ay));
      // O trecho da aresta nesta linha de quadrados, e as colunas por dentro das quais ele passa.
      let xa = Math.min(ax, bx);
      let xb = Math.max(ax, bx);
      if (ay === by) {
        if (ay <= l + E || ay >= y1 - E) continue;
      } else {
        const baixo = Math.max(Math.min(ay, by), l);
        const alto = Math.min(Math.max(ay, by), y1);
        if (alto - baixo <= E) continue;
        const em = (y) => ax + ((y - ay) * (bx - ax)) / (by - ay);
        const [p, q] = [em(baixo), em(alto)];
        xa = Math.min(p, q);
        xb = Math.max(p, q);
      }
      const ate = Math.min(colunas - 1, Math.ceil(xb - E) - 1);
      for (let c = Math.max(0, Math.floor(xa + E)); c <= ate; c++) if (xa < Math.min(c + 1, fimX) - E) cortadas[c] = 1;
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      for (let c = Math.max(0, Math.floor(xs[i]) - 1); c < colunas && c <= xs[i + 1]; c++) {
        const xc = (c + Math.min(c + 1, fimX)) / 2;
        if (xc > xs[i] && xc < xs[i + 1]) centros[c] = 1;
      }
    }
    const [m0, m1] = faixaDeCelulas(geo.y + l * geo.qy, geo.y + y1 * geo.qy);
    for (let c = 0; c < colunas; c++) {
      if (centros[c] && !cortadas[c]) { dentro[l * colunas + c] = 1; continue; }
      if (!temMemoria) continue;
      const [n0, n1] = celulasX[c];
      const fora = [];
      let total = 0;
      for (let m = m0; m <= m1; m++) for (let n = n0; n <= n1; n++) { total++; if (!naMemoria(m, n)) fora.push([m, n]); }
      if (fora.length === total) continue;
      // Uma parte em M: cada célula que falta tem de estar, no pedaço dela dentro do quadrado, inteira em A.
      const cheio = fora.every(([m, n]) => {
        const x0 = Math.max(c, (n * cel - geo.x) / geo.qx);
        const x1 = Math.min(c + 1, fimX, ((n + 1) * cel - geo.x) / geo.qx);
        const ya = Math.max(l, (m * cel - geo.y) / geo.qy);
        const yb = Math.min(y1, ((m + 1) * cel - geo.y) / geo.qy);
        return !arestas.some((a) => cruza(a, x0, ya, x1, yb)) && pontoEmA(arestas, (x0 + x1) / 2, (ya + yb) / 2);
      });
      if (cheio) dentro[l * colunas + c] = 1;
    }
  }
  return { colunas, linhas, dentro };
}

/**
 * Os blocos da imagem contra A ∪ M: `inteiros` são os que podem ir compartilhados, e `borda` é `Map(bloco -> máscara)`. A
 * máscara é o texto dos quadrados, oito hexadecimais por linha de 32: a mesma máscara é sempre o mesmo texto.
 */
export function mascarasDosBlocos(area, geo) {
  const { colunas, linhas, dentro } = quadradosDentro(area, geo);
  const inteiros = [];
  const borda = new Map();
  for (let bl = 0; bl * POR_BLOCO < linhas && bl < BLOCOS_POR_LINHA; bl++) {
    for (let bc = 0; bc * POR_BLOCO < colunas && bc < BLOCOS_POR_LINHA; bc++) {
      const w = Math.min(POR_BLOCO, colunas - bc * POR_BLOCO);
      const h = Math.min(POR_BLOCO, linhas - bl * POR_BLOCO);
      let quantos = 0;
      let texto = "";
      for (let l = 0; l < h; l++) {
        let bits = 0;
        const de = (bl * POR_BLOCO + l) * colunas + bc * POR_BLOCO;
        for (let c = 0; c < w; c++) if (dentro[de + c]) { bits |= 1 << c; quantos++; }
        texto += (bits >>> 0).toString(16).padStart(8, "0");
      }
      if (quantos === w * h) inteiros.push(indiceDoBloco(bc, bl));
      else if (quantos) borda.set(indiceDoBloco(bc, bl), texto);
    }
  }
  return { inteiros, borda };
}

const linhasDaMascara = (texto) => (texto.match(/.{8}/g) ?? []).map((h) => parseInt(h, 16));

/** Os retângulos a APAGAR de um bloco de `largura` por `altura` px, em px inteiros do bloco. */
export function faixasAApagar(texto, largura, altura) {
  const out = [];
  const linhas = linhasDaMascara(texto);
  for (let l = 0; l * LADO_DO_QUADRADO < altura; l++) {
    const bits = linhas[l] ?? 0;
    for (let c = 0; c * LADO_DO_QUADRADO < largura; c++) {
      if ((bits >>> c) & 1) continue;
      const de = c;
      while ((c + 1) * LADO_DO_QUADRADO < largura && !((bits >>> (c + 1)) & 1)) c++;
      out.push([de * LADO_DO_QUADRADO, l * LADO_DO_QUADRADO, (c + 1 - de) * LADO_DO_QUADRADO, LADO_DO_QUADRADO]);
    }
  }
  return out;
}

/* O conteúdo velho só mostra o que o novo mostra? */
function cabeEm(velho, novo) {
  if (velho === VAZIO) return true;
  if (!novo || velho === INCERTO) return false;
  const [origemVelha, a] = velho.split("|");
  const [origemNova, b] = novo.split("|");
  if (origemVelha !== origemNova) return false;
  const nova = linhasDaMascara(b);
  return linhasDaMascara(a).every((bits, i) => (bits & ~(nova[i] ?? 0)) === 0);
}

/* ============================================================ */
/* A PORTA RECORTADA                                             */
/* ============================================================ */

/* A porta fechada fica em cima da borda de A, que foi arredondada para px inteiros: até esta distância ela está na borda. */
export const FOLGA_DA_PORTA_PX = 1.5;

/**
 * A porta com o trecho dela que está em A ∪ M (com a borda), ou null. Quando sobra mais de um trecho fica o maior: o id da
 * porta é um só na vista.
 */
export function recortarPorta(porta, area) {
  const [ax, ay] = porta.a;
  const comprimento = Math.hypot(porta.b[0] - ax, porta.b[1] - ay);
  if (!(comprimento > 0)) return null;
  const ux = (porta.b[0] - ax) / comprimento;
  const uy = (porta.b[1] - ay) / comprimento;
  // No eixo da porta: `s` ao longo dela e `d` para o lado. As arestas saem como [d, s, d, s], que é o que `pontoEmA` lê.
  const noEixo = ([x, y]) => [-(x - ax) * uy + (y - ay) * ux, (x - ax) * ux + (y - ay) * uy];
  const arestas = (area.poligono ?? []).flatMap((anel) => anel.map((p, i) => [...noEixo(p), ...noEixo(anel[(i + 1) % anel.length])]));
  const trechos = [];
  const cortes = [0, comprimento];
  for (const [d0, s0, d1, s1] of arestas) {
    if ((d0 <= 0) !== (d1 <= 0)) cortes.push(s0 - (d0 * (s1 - s0)) / (d1 - d0));
    // O pedaço da aresta que corre colado na porta.
    let t0 = 0;
    let t1 = 1;
    if (d0 !== d1) {
      const p = (-FOLGA_DA_PORTA_PX - d0) / (d1 - d0);
      const q = (FOLGA_DA_PORTA_PX - d0) / (d1 - d0);
      t0 = Math.max(0, Math.min(p, q));
      t1 = Math.min(1, Math.max(p, q));
    } else if (Math.abs(d0) > FOLGA_DA_PORTA_PX) continue;
    if (t0 >= t1) continue;
    const [p, q] = [s0 + (s1 - s0) * t0, s0 + (s1 - s0) * t1];
    trechos.push([Math.max(0, Math.min(p, q)), Math.min(comprimento, Math.max(p, q))]);
  }
  cortes.sort((a, b) => a - b);
  for (let i = 0; i + 1 < cortes.length; i++) {
    const [de, ate] = [Math.max(0, cortes[i]), Math.min(comprimento, cortes[i + 1])];
    if (ate - de > E && pontoEmA(arestas, 0, (de + ate) / 2)) trechos.push([de, ate]);
  }
  const cel = area.memoria?.celulaPx ?? 1;
  for (const [l, c0, c1] of area.memoria?.faixas ?? []) {
    // Liang e Barsky na faixa de células, com as bordas.
    let t0 = 0;
    let t1 = comprimento;
    for (const [d, o, de, ate] of [[ux, ax, c0 * cel, (c1 + 1) * cel], [uy, ay, l * cel, (l + 1) * cel]]) {
      if (Math.abs(d) < E) { if (o < de || o > ate) t1 = -1; continue; }
      t0 = Math.max(t0, Math.min((de - o) / d, (ate - o) / d));
      t1 = Math.min(t1, Math.max((de - o) / d, (ate - o) / d));
    }
    if (t1 > t0) trechos.push([t0, t1]);
  }
  const unidos = [];
  for (const t of trechos.filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0])) {
    const ultimo = unidos[unidos.length - 1];
    if (ultimo && t[0] <= ultimo[1] + E) ultimo[1] = Math.max(ultimo[1], t[1]);
    else unidos.push([...t]);
  }
  const maior = unidos.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]) || p[0] - q[0])[0];
  if (!maior) return null;
  const ponto = (s) => [Math.round(ax + ux * s), Math.round(ay + uy * s)];
  const [a, b] = [ponto(maior[0]), ponto(maior[1])];
  return a[0] === b[0] && a[1] === b[1] ? null : { ...porta, a, b };
}

/** A área da vista com as portas recortadas. As paredes já saem recortadas de `projetarVista`. */
export function areaRecortada(area) {
  const portas = area.elementos?.portas ?? [];
  if (!portas.length) return area;
  return { ...area, elementos: { ...area.elementos, portas: portas.map((p) => recortarPorta(p, area)).filter(Boolean) } };
}

/* ============================================================ */
/* O RECORTE DOS PIXELS                                          */
/* ============================================================ */

/**
 * O recorte no navegador: `recortar({ midia, bloco, geo, mascara })` devolve `{ bytes, largura, altura }`, ou null sem a imagem.
 * Um por vez, com o último recorte do depósito aberto. O que está fora da máscara é apagado ANTES de codificar.
 */
export function recorteDoNavegador(deposito = depositoDoAparelho) {
  let fila = Promise.resolve();
  let aberto = null; // { chave, imagem }
  const fechar = () => { aberto?.imagem?.close?.(); aberto = null; };
  async function umBloco({ midia, bloco, geo, mascara }) {
    const { coluna, linha } = posicaoDoBloco(bloco);
    const nome = nomeDoBloco(geo.nivel, Math.floor(coluna / geo.blocosPorTile), Math.floor(linha / geo.blocosPorTile));
    const chave = `${midia}/${nome}`;
    if (aberto?.chave !== chave) {
      fechar();
      const blob = await deposito().lerBloco(midia, nome);
      if (!blob) return null;
      aberto = { chave, imagem: await createImageBitmap(blob) };
    }
    const largura = Math.min(LADO_DO_BLOCO, geo.largura - coluna * LADO_DO_BLOCO);
    const altura = Math.min(LADO_DO_BLOCO, geo.altura - linha * LADO_DO_BLOCO);
    const tela = new OffscreenCanvas(largura, altura);
    const ctx = tela.getContext("2d");
    ctx.drawImage(aberto.imagem, -(coluna % geo.blocosPorTile) * LADO_DO_BLOCO, -(linha % geo.blocosPorTile) * LADO_DO_BLOCO);
    for (const f of faixasAApagar(mascara, largura, altura)) ctx.clearRect(...f);
    const pronto = await paraWebp(tela, { codificar: (t, quality) => t.convertToBlob({ type: TIPO_WEBP, quality }) });
    if (!pronto.ok) throw Object.assign(new Error(pronto.aviso), { aviso: pronto.aviso });
    return { bytes: pronto.bytes, largura, altura };
  }
  const recortar = (pedido) => {
    const vez = fila.then(() => umBloco(pedido));
    fila = vez.catch(() => {});
    return vez;
  };
  recortar.soltar = () => { fila = fila.then(fechar); };
  return recortar;
}

/* ============================================================ */
/* A LIGAÇÃO                                                     */
/* ============================================================ */

const baseDoWorker = () => import.meta.env?.VITE_SALA_MIDIA_URL || null;
const tokenDaNuvem = async () => (await (await cliente())?.auth.getSession())?.data?.session?.access_token ?? null;
const enviarComPrazo = (url, opcoes) => fetch(url, { ...opcoes, signal: AbortSignal.timeout(PRAZO_DO_ENVIO_MS) });
const relogioDaPagina = { agora: () => Date.now(), depois(fn, ms) { const t = setTimeout(fn, ms); return () => clearTimeout(t); } };
const mapaDoPiso = (cena, pisoId) => (cena?.pisos?.find((p) => p.id === pisoId)?.mapas ?? []).find((m) => m?.largura > 0 && m?.altura > 0) ?? null;
const ondeDe = (conta, cenaId, piso) => JSON.stringify([conta, cenaId, piso]);

/* A memória nova deixou de ter alguma célula da velha? Com outra célula não dá para comparar, e conta como perda. */
function memoriaEncolheu(velha, nova) {
  if (!velha?.faixas?.length) return false;
  if (!nova || velha.celulaPx !== nova.celulaPx) return true;
  const tem = celulasDaMemoria(nova);
  return velha.faixas.some(([l, a, b]) => { for (let c = a; c <= b; c++) if (!tem(l, c)) return true; return false; });
}

/**
 * O objeto do encaixe `mascara` de `criarProjetorDaSala`. `transporte` é o do projetor. O resto tem padrão no navegador e é
 * trocado no assert.
 */
export function criarMascara({
  salaId, transporte, pedirCiclo = () => {}, deposito = depositoDoAparelho, base = baseDoWorker(), token = tokenDaNuvem, enviar = enviarComPrazo,
  recortar = recorteDoNavegador(deposito), novoId = () => crypto.randomUUID(),
}) {
  let relogio = relogioDaPagina;
  let aoMudar = () => {};
  let fora = false;
  let geracao = 0;
  let arte = ARTE_DO_MAPA.ESTRITO;
  let listados = null;              // a leitura de `sala_midia` deste mandato, e se ela chegou
  let listou = false;
  let falhasDaLista = 0;
  let valem = null;                 // as contas e os pisos que existem, do último ciclo
  const resultados = new WeakMap(); // vista -> o que `preparar` achou dela
  const contextos = new Map();      // conta, cena e piso -> a última vista gravada
  const feitos = new Map();         // caminho -> o conteúdo que está no R2
  const alvos = new Map();          // caminho -> o envio pendente
  const mudouEm = new Map();        // conta, cena e piso -> quando a borda mudou pela última vez
  const subindo = new Map();        // caminho -> o recorte que está indo ao R2 agora
  const venceram = new Set();       // conta, cena e piso em que o vazio não chegou no prazo
  const semEspaco = new Map();      // caminho -> o teto que o recusou
  let tetoDoVazio = null;           // o teto que recusou até um vazio (envios do dia, site)
  const semArte = new Set();        // conteúdo que este aparelho não consegue fazer
  let livreEm = 0;                  // até quando a Sala cheia não é tentada de novo
  let faltaWebp = false;
  let falhas = 0;                   // seguidas
  let rodando = false;
  let cancelar = null;
  let cancelarVolta = null;
  let esperas = [];
  let refeitas = 0;
  let avisoAtual = null;

  function conferirAviso() {
    const teto = [...semEspaco.values()][0] ?? tetoDoVazio;
    const novo = teto ? teto : faltaWebp ? AVISOS_MIDIA_SALA.SEM_WEBP
      : falhas >= 3 || (!listou && falhasDaLista >= FALHAS_DA_LISTA) ? AVISOS_MIDIA_SALA.FALHA_NO_ENVIO : null;
    if (novo === avisoAtual) return;
    avisoAtual = novo;
    aoMudar(novo);
  }

  /* ---------- o que cada caminho deve ter ---------- */

  function mirar(caminho, dados, quer, junta = true) {
    const tem = feitos.get(caminho);
    if (quer === VAZIO) semEspaco.delete(caminho);
    const mostra = tem !== undefined && tem !== VAZIO;
    const alvo = quer !== VAZIO && (faltaWebp || semArte.has(quer) || (semEspaco.has(caminho) && mostra)) ? VAZIO : quer;
    if (tem === alvo || (alvo === VAZIO && tem === undefined)) { alvos.delete(caminho); return; }
    const antes = alvos.get(caminho);
    if (antes?.conteudo === alvo) return;
    const agora = relogio.agora();
    // A janela é fixa a partir da primeira mudança: mudança atrás de mudança não adia sem fim.
    const espera = antes && antes.conteudo !== VAZIO ? antes.em : junta ? agora + JUNTAR_ENVIOS_MS : agora;
    const em = alvo === VAZIO ? agora : semEspaco.has(caminho) ? Math.max(espera, livreEm) : espera;
    alvos.set(caminho, { ...dados, conteudo: alvo, em, falhas: 0 });
  }

  const existe = (conta, cenaId, piso) => !valem || (valem.contas.has(conta) && valem.pisos.has(JSON.stringify([cenaId, piso])));

  /* Põe na fila o que falta para os caminhos ficarem como a última vista gravada de cada lugar. */
  function acertar(naHora = null) {
    if (fora || !base) return;
    for (const [onde, ctx] of contextos) if (!existe(ctx.conta, ctx.cenaId, ctx.piso)) contextos.delete(onde);
    for (const caminho of new Set([...feitos.keys(), ...alvos.keys(), ...semEspaco.keys()])) {
      const c = lerCaminho(caminho);
      const onde = ondeDe(c.conta, c.cena, c.piso);
      const ctx = contextos.get(onde);
      // Sem vista gravada neste mandato ainda não se sabe. O bloco da borda é tratado abaixo.
      if (existe(c.conta, c.cena, c.piso) && (!ctx || ctx.borda.has(c.bloco))) continue;
      mirar(caminho, { onde, conta: c.conta, cenaId: c.cena, piso: c.piso, bloco: c.bloco }, VAZIO);
    }
    for (const [onde, ctx] of contextos) {
      for (const [bloco, conteudo] of ctx.borda) {
        const caminho = caminhoMascarado({ sala: salaId, conta: ctx.conta, cenaId: ctx.cenaId, piso: ctx.piso, bloco });
        if (caminho) mirar(caminho, { onde, conta: ctx.conta, cenaId: ctx.cenaId, piso: ctx.piso, bloco, geo: ctx.geo, midia: ctx.midia }, conteudo, onde !== naHora);
      }
    }
    agendar();
  }

  /* A chamada sem resposta não pode segurar quem espera por ela. */
  const comPrazo = (fazer, ms) => new Promise((ok, falha) => {
    const desistir = relogio.depois(() => falha(new Error("Sem Resposta")), ms);
    Promise.resolve().then(fazer).then(ok, falha).finally(desistir);
  });

  /* O que já está no R2, de outro aparelho ou de antes de recarregar. */
  function listar() {
    if (!base || fora || listados || cancelarVolta) return;
    const g = geracao;
    listados = comPrazo(() => transporte.ler("sala_midia", "caminho,bytes", { igual: { sala_id: salaId }, ordem: "id" }), PRAZO_DA_LEITURA_MS).then((linhas) => {
      if (g !== geracao) return;
      for (const l of linhas) {
        if (lerCaminho(l.caminho)?.tipo !== "vista" || feitos.has(l.caminho)) continue;
        // O registro vem antes do envio, então a linha de tamanho vazio pode ter ficado com o arquivo velho por baixo.
        feitos.set(l.caminho, INCERTO);
      }
      listou = true;
      acertar();
      conferirAviso();
    }).catch(() => {
      if (g !== geracao) return;
      listados = null;
      // Tenta de novo no tempo dela, e não a cada conta que espera: as falhas contam tempo, e não chamadas.
      cancelarVolta = relogio.depois(() => {
        cancelarVolta = null;
        listar();
        if (falhasDaLista < FALHAS_DA_LISTA) pedirCiclo();
      }, ESPERAS_DE_ERRO[Math.min(falhasDaLista, ESPERAS_DE_ERRO.length - 1)]);
      falhasDaLista += 1;
      conferirAviso();
    });
  }

  /* Sem saber o que está no R2 a vista espera: o projetor segura a conta e a máscara pede outra volta. Depois de algumas
     leituras sem resposta a vista segue, e o que houver de velho é acertado quando a lista chegar. */
  async function esperarLista() {
    if (listou || falhasDaLista >= FALHAS_DA_LISTA) return;
    const g = geracao;
    listar();
    await listados;
    if (g === geracao && (listou || falhasDaLista >= FALHAS_DA_LISTA)) return;
    throw new Error("Falha na Lista da Mídia");
  }

  /* ---------- o envio ---------- */

  function agendar() {
    cancelar?.();
    cancelar = null;
    if (fora || rodando || !alvos.size) return;
    const em = Math.min(...[...alvos.values()].map((a) => a.em));
    cancelar = relogio.depois(() => { cancelar = null; escoar(); }, Math.max(0, em - relogio.agora()));
  }

  /* Na forma do `supabase.rpc`, que `enviarMidia` lê. */
  const rpc = (nome, args) => comPrazo(() => transporte.rpc(nome, args), PRAZO_DO_ENVIO_MS)
    .then((data) => ({ data, error: null }), (e) => ({ data: null, error: { message: e?.codigo ?? e?.message ?? String(e) } }));

  async function umEnvio(caminho, alvo, mudados) {
    const g = geracao;
    const vale = () => g === geracao && !fora && alvos.get(caminho) === alvo;
    const vazio = alvo.conteudo === VAZIO;
    let falhou = null;
    try {
      const feito = vazio ? { bytes: VAZIO_WEBP, largura: 1, altura: 1 }
        : await recortar({ midia: alvo.midia, bloco: alvo.bloco, geo: alvo.geo, mascara: alvo.conteudo.split("|")[1] });
      if (!vale()) return;
      if (!feito) { semArte.add(alvo.conteudo); alvos.delete(caminho); return; }
      const senha = await comPrazo(token, PRAZO_DO_ENVIO_MS);
      if (!vale()) return;
      if (!vazio) subindo.set(caminho, alvo.conteudo);
      const r = await enviarMidia({ rpc, enviar, base, token: senha, sala: salaId, opId: novoId(), caminho, ...feito });
      if (g !== geracao || fora) return;
      if (r.ok) {
        falhas = 0;
        tetoDoVazio = null;
        feitos.set(caminho, alvo.conteudo);
        if (!vazio) semEspaco.delete(caminho);
        if (alvos.get(caminho) === alvo) alvos.delete(caminho);
        if (![...alvos.values()].some((a) => a.onde === alvo.onde && a.conteudo === VAZIO)) venceram.delete(alvo.onde);
        if (!mudados.has(alvo.onde)) mudados.set(alvo.onde, { ...alvo, blocos: new Set() });
        mudados.get(alvo.onde).blocos.add(alvo.bloco);
        return;
      }
      if (RECUSAS_POR_TETO.includes(r.aviso)) {
        // O registro foi recusado, então o arquivo velho segue lá: se ele mostra algo, `acertar` põe o vazio por cima.
        if (vazio) tetoDoVazio = r.aviso; else semEspaco.set(caminho, r.aviso);
        livreEm = relogio.agora() + ESPERA_SEM_ESPACO_MS;
        alvo.em = livreEm;
        return;
      }
      feitos.set(caminho, INCERTO); // pode ter gravado sem a resposta chegar
      falhou = r.detalhe ?? r.aviso;
    } catch (e) {
      if (g !== geracao || fora) return;
      if (e?.aviso === AVISOS_MIDIA_SALA.SEM_WEBP) { faltaWebp = true; alvos.delete(caminho); return; }
      falhou = e?.message ?? e;
    } finally {
      subindo.delete(caminho);
    }
    falhas += 1;
    alvo.falhas += 1;
    alvo.em = relogio.agora() + ESPERAS_DE_ERRO[Math.min(alvo.falhas, ESPERAS_DE_ERRO.length) - 1];
    console.warn("[sala] bloco da borda não enviado", falhou);
  }

  async function escoar() {
    if (rodando || fora) return;
    rodando = true;
    const g = geracao;
    const mudados = new Map();
    // O caminho é sempre o mesmo, então a conta precisa ser avisada de que a arte mudou. Perdido, ela relê na próxima vista.
    const avisar = (onde) => {
      const m = mudados.get(onde);
      mudados.delete(onde);
      rpc("emitir", { p_sala: salaId, p_publico: "conta", p_conta: m.conta, p_evento: EVENTO_DA_MASCARA,
        p_payload: { cenaId: m.cenaId, piso: m.piso, blocos: [...m.blocos].sort((a, b) => a - b) } });
    };
    try {
      while (!fora && g === geracao) {
        const agora = relogio.agora();
        const prontos = [...alvos].filter(([, a]) => a.em <= agora)
          .sort(([, a], [, b]) => (a.conteudo === VAZIO ? 0 : 1) - (b.conteudo === VAZIO ? 0 : 1) || a.em - b.em || (a.onde < b.onde ? -1 : a.onde > b.onde ? 1 : a.bloco - b.bloco));
        if (!prontos.length) break;
        await Promise.all(prontos.slice(0, ENVIOS_JUNTOS).map(([caminho, a]) => umEnvio(caminho, a, mudados)));
        if (g !== geracao || fora) break;
        acertar();
        conferirEsperas();
        conferirAviso();
        // Quem não tem mais nada para agora é avisado já: a imagem dele não espera a dos outros.
        const faltam = new Set([...alvos.values()].filter((a) => a.em <= relogio.agora()).map((a) => a.onde));
        for (const onde of [...mudados.keys()]) if (!faltam.has(onde)) avisar(onde);
      }
    } finally {
      rodando = false;
      recortar.soltar?.();
      agendar();
    }
    for (const onde of [...mudados.keys()]) avisar(onde);
  }

  const conferirEsperas = () => {
    esperas = esperas.filter((e) => {
      if (![...e.caminhos].every((c) => feitos.get(c) === VAZIO)) return true;
      e.pronto();
      return false;
    });
  };

  /* Os arquivos do lugar que mostram, ou vão mostrar quando o envio terminar, algo fora da borda nova. */
  const quePassam = (onde, borda) => new Set([...feitos, ...subindo].filter(([caminho, tem]) => {
    const c = lerCaminho(caminho);
    return ondeDe(c.conta, c.cena, c.piso) === onde && !cabeEm(tem, borda.get(c.bloco));
  }).map(([caminho]) => caminho));

  /* A conta perdeu parte do que lembrava: o arquivo que mostra o que saiu fica vazio antes de a vista nova valer. */
  async function apagarAntes(onde, borda) {
    const caminhos = quePassam(onde, borda);
    // O recorte que estava a caminho cai fora por `vale`. O vazio que já está na fila fica com a espera dele.
    for (const [caminho, a] of alvos) if (a.onde === onde && a.conteudo !== VAZIO) alvos.delete(caminho);
    // A vista vai de novo ao banco mesmo se voltar ao que era, e com ela a borda.
    if (contextos.delete(onde)) refeitas += 1;
    if (!caminhos.size) return;
    for (const caminho of caminhos) {
      if (alvos.has(caminho)) continue;
      const c = lerCaminho(caminho);
      alvos.set(caminho, { onde, conta: c.conta, cenaId: c.cena, piso: c.piso, bloco: c.bloco, conteudo: VAZIO, em: relogio.agora(), falhas: 0 });
    }
    agendar();
    if (venceram.has(onde)) return;
    await new Promise((pronto) => {
      const espera = { caminhos, pronto() { desistir(); pronto(); } };
      const desistir = relogio.depois(() => {
        venceram.add(onde);
        esperas = esperas.filter((e) => e !== espera);
        pronto();
      }, PRAZO_DO_VAZIO_MS);
      esperas.push(espera);
    });
  }

  /* ---------- o que a vista tem ---------- */

  async function resultadoDe({ cena, piso, grade, vista }) {
    const mapa = grade ? mapaDoPiso(cena, piso) : null;
    const manifesto = mapa?.midia ? (await deposito().manifestos([mapa.midia]))?.[mapa.midia] : null;
    const geo = manifesto ? geometriaDaArte(mapa, manifesto) : null;
    const r = { geo, midia: mapa?.midia ?? null, area: areaRecortada(vista.area), borda: new Map(), blocos: [] };
    if (!geo) return r;
    if (arte === ARTE_DO_MAPA.PADRAO) return { ...r, blocos: vista.blocos };
    const { inteiros, borda } = mascarasDosBlocos(vista.area, geo);
    const permitidos = new Set(vista.blocos);
    for (const [bloco, texto] of borda) r.borda.set(bloco, `${mapa.midia}:${geo.nivel}|${texto}`);
    return { ...r, blocos: inteiros.filter((b) => permitidos.has(b)) };
  }

  function perdeu() {
    geracao += 1;
    for (const m of [contextos, feitos, alvos, mudouEm, venceram, semEspaco, semArte]) m.clear();
    for (const e of esperas) e.pronto();
    esperas = [];
    listados = null;
    listou = false;
    tetoDoVazio = null;
    falhas = falhasDaLista = 0;
    cancelar?.();
    cancelarVolta?.();
    cancelar = cancelarVolta = null;
    conferirAviso();
  }

  return {
    /** O relógio do projetor (o do Worker, que anda com a aba oculta) e quem ouve o aviso ao Mestre. */
    ligar(opcoes) { relogio = opcoes.relogio ?? relogio; aoMudar = opcoes.aoMudar ?? aoMudar; },

    /** O começo de um ciclo com o mandato. Devolve o modo da Sala, que entra na conta do que mudou. */
    ciclo({ documento, contas, cenas }) {
      arte = arteDoMapa(documento);
      valem = { contas: new Set(contas), pisos: new Set(cenas.flatMap((c) => c.cena.pisos.map((p) => JSON.stringify([c.id, p.id])))) };
      listar();
      acertar();
      return arte;
    },

    async preparar(contexto) {
      const { conta, epoca, cena, piso, vista } = contexto;
      const r = await resultadoDe(contexto);
      resultados.set(vista, r);
      const onde = ondeDe(conta, cena.id, piso);
      const antes = contextos.get(onde);
      if (base && antes && (antes.epoca !== epoca || memoriaEncolheu(antes.memoria, vista.area.memoria))) await apagarAntes(onde, r.borda);
      // A primeira vista deste mandato: a época pode ter mudado com o projetor fora, e a área nova reabriria o arquivo velho.
      if (base && !antes) {
        await esperarLista();
        if (quePassam(onde, r.borda).size) await apagarAntes(onde, r.borda);
      }
      return { blocos: r.blocos, area: r.area, assinatura: `${arte}:${r.midia}:${refeitas}` };
    },

    gravada({ conta, epoca, cena, piso, vista }) {
      const r = resultados.get(vista);
      const onde = ondeDe(conta, cena.id, piso);
      const borda = r?.borda ?? new Map();
      const antes = contextos.get(onde)?.borda;
      const agora = relogio.agora();
      const mudou = !antes || antes.size !== borda.size || [...borda].some(([bloco, conteudo]) => antes.get(bloco) !== conteudo);
      const quieto = agora - (mudouEm.get(onde) ?? -Infinity) >= JUNTAR_ENVIOS_MS;
      if (mudou) mudouEm.set(onde, agora);
      contextos.set(onde, {
        conta, cenaId: cena.id, piso, epoca, memoria: vista.area?.memoria ?? null, geo: r?.geo ?? null, midia: r?.midia ?? null, borda,
      });
      acertar(mudou && quieto ? onde : null);
    },

    /** O mandato se foi: outro aparelho pode ter enviado, e nada do que se sabia do R2 vale. */
    perdeu,

    aviso: () => avisoAtual,

    desligar() { perdeu(); fora = true; recortar.soltar?.(); },
  };
}

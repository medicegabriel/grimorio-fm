/* VTT dos Encontros, as imagens do mapa: blocos, níveis e a colocação de cada imagem na cena.
   Tarefa T-11, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 4.1 e 4.9, contrato C-02 (`pisos[].mapas[]`).

   FOLHA, zero imports.

   BLOCOS. A imagem grande fica no aparelho recortada em blocos de `lado` px, com níveis reduzidos pela metade
   até caber num bloco só. Quem recorta é a importação (T-09 e T-20), nunca a abertura da mesa. O manifesto é
   `{ lado, largura, altura, niveis: [{ colunas, linhas }] }` e o bloco se chama `n<nível>_<coluna>_<linha>`.
   O bloco da borda vem recortado no que sobra da imagem, nunca esticado.

   COLOCAÇÃO. `x` e `y` são o canto de cima à esquerda da imagem na cena, antes de girar. `largura` e `altura`
   nulas são as da imagem. A `rotacao` (graus, sentido do relógio) gira em torno do CENTRO da imagem. */

export const LADO_DO_BLOCO = 2048;
/** A Versão para Jogadores (seção 4.1): o lado mais fino que o celular e a Sala pedem. */
export const LADO_PARA_JOGADORES = 4096;

export function manifestoDaImagem(largura, altura, lado = LADO_DO_BLOCO) {
  if (!(largura >= 1) || !(altura >= 1) || !(lado >= 1)) return null;
  const niveis = [];
  for (let n = 0; ; n++) {
    const w = Math.ceil(largura / 2 ** n);
    const h = Math.ceil(altura / 2 ** n);
    niveis.push({ colunas: Math.ceil(w / lado), linhas: Math.ceil(h / lado) });
    if (w <= lado && h <= lado) break;
  }
  return { lado, largura, altura, niveis };
}

export const nomeDoBloco = (nivel, coluna, linha) => `n${nivel}_${coluna}_${linha}`;

/** O primeiro nível cujo lado maior cabe nos 4096 px. A imagem de 8192 dá 1, e a que já cabe dá 0. */
export function nivelDosJogadores(manifesto) {
  const maior = Math.max(manifesto.largura, manifesto.altura);
  let n = 0;
  while (n < manifesto.niveis.length - 1 && Math.ceil(maior / 2 ** n) > LADO_PARA_JOGADORES) n++;
  return n;
}

/** O nível para uma escala (px de tela, já com o DPR, por px da imagem), nunca mais fino que `nivelMinimo`. */
export function nivelParaEscala(manifesto, escala, nivelMinimo = 0) {
  const maior = manifesto.niveis.length - 1;
  const pedido = escala > 0 ? Math.floor(Math.log2(1 / escala)) : maior;
  return Math.min(maior, Math.max(0, nivelMinimo, pedido));
}

/**
 * Os blocos que a tela pede de uma imagem: sempre o nível mais reduzido (o fundo enquanto o resto chega) e,
 * por cima, os do nível certo para a escala. `r` é o retângulo visível em px da IMAGEM. A posição e o
 * tamanho de cada bloco também saem em px da imagem.
 */
export function blocosVisiveis(manifesto, r, escala, nivelMinimo = 0) {
  if (!r || r.x1 <= 0 || r.y1 <= 0 || r.x0 >= manifesto.largura || r.y0 >= manifesto.altura) return [];
  const maior = manifesto.niveis.length - 1;
  const nivel = nivelParaEscala(manifesto, escala, nivelMinimo);
  const lista = [];
  for (const n of nivel === maior ? [maior] : [maior, nivel]) {
    const { colunas, linhas } = manifesto.niveis[n];
    const passo = manifesto.lado * 2 ** n;
    const de = (v) => Math.max(0, Math.floor(v / passo));
    const ate = (v, total) => Math.min(total - 1, Math.floor(v / passo));
    for (let l = de(r.y0); l <= ate(r.y1, linhas); l++) {
      for (let c = de(r.x0); c <= ate(r.x1, colunas); c++) {
        const x = c * passo;
        const y = l * passo;
        lista.push({
          nome: nomeDoBloco(n, c, l), nivel: n, x, y,
          largura: Math.min(passo, manifesto.largura - x),
          altura: Math.min(passo, manifesto.altura - y),
        });
      }
    }
  }
  return lista;
}

/**
 * Onde a imagem fica na cena: centro, tamanho, ângulo e a escala de px da imagem para px da cena. Sem o
 * tamanho na cena e sem o manifesto não há como colocar, e volta null.
 */
export function colocacaoDoMapa(mapa, manifesto) {
  const largura = mapa.largura ?? manifesto?.largura ?? null;
  const altura = mapa.altura ?? manifesto?.altura ?? null;
  if (!(largura > 0) || !(altura > 0)) return null;
  return {
    cx: mapa.x + largura / 2,
    cy: mapa.y + altura / 2,
    largura,
    altura,
    angulo: ((mapa.rotacao ?? 0) * Math.PI) / 180,
    sx: largura / (manifesto?.largura ?? largura),
    sy: altura / (manifesto?.altura ?? altura),
  };
}

const cantos = (r) => [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];

const envolver = (pontos) => {
  const xs = pontos.map((p) => p[0]);
  const ys = pontos.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

/** O retângulo do mundo ocupado pela imagem, já girada. */
export function limitesDoMapa(c) {
  const cos = Math.cos(c.angulo);
  const sen = Math.sin(c.angulo);
  return envolver(cantos({ x0: -c.largura / 2, y0: -c.altura / 2, x1: c.largura / 2, y1: c.altura / 2 })
    .map(([x, y]) => [c.cx + x * cos - y * sen, c.cy + x * sen + y * cos]));
}

/** Um retângulo do mundo visto em px da imagem (o envoltório dele depois de desfazer o giro). */
export function retanguloNaImagem(c, vista) {
  const cos = Math.cos(c.angulo);
  const sen = Math.sin(c.angulo);
  return envolver(cantos(vista).map(([x, y]) => {
    const dx = x - c.cx;
    const dy = y - c.cy;
    return [(dx * cos + dy * sen + c.largura / 2) / c.sx, (-dx * sen + dy * cos + c.altura / 2) / c.sy];
  }));
}

/** O piso pedido, ou o primeiro pela `ordem` (o que `piso: null` quer dizer na cena). */
export function pisoDaCena(cena, pisoId) {
  const pisos = Array.isArray(cena?.pisos) ? cena.pisos : [];
  return pisos.find((p) => p.id === pisoId) ?? [...pisos].sort((a, b) => a.ordem - b.ordem)[0] ?? null;
}

/**
 * Os limites da cena: o tamanho dela, junto com as imagens do piso. Cena sem tamanho e sem imagem não tem
 * limite (volta null), e a grade segue sem fim (seção 2.2, Cena Vazia).
 */
export function limitesDaCena(cena, piso, manifestoDe = () => null) {
  const retangulos = [];
  if (cena?.largura > 0 && cena?.altura > 0) retangulos.push({ x0: 0, y0: 0, x1: cena.largura, y1: cena.altura });
  for (const mapa of piso?.mapas ?? []) {
    const c = colocacaoDoMapa(mapa, manifestoDe(mapa.midia));
    if (c) retangulos.push(limitesDoMapa(c));
  }
  if (!retangulos.length) return null;
  return envolver(retangulos.flatMap((r) => [[r.x0, r.y0], [r.x1, r.y1]]));
}

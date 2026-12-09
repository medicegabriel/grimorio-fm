/* VTT dos Encontros, a câmera do mapa (C-21: `centrar`, `zoom`, `seguir`).
   Tarefa T-11, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.2 e 4.1.

   FOLHA, zero imports. A câmera mora FORA dos desenhistas: a moldura cria uma e a entrega a quem desenha,
   então trocar o renderizador (escolha nas configurações ou contexto WebGL perdido) não perde o ponto de
   vista. `x` e `y` são o ponto do mundo (px da cena) no centro da tela, `z` é o zoom e `seguindo` é o
   token preso ao centro. */

export const ZOOM_MIN = 0.02; // um mapa de 16.384 px cabe num celular de 375 px
export const ZOOM_MAX = 4;

const finito = (v) => typeof v === "number" && Number.isFinite(v);
export const limitarZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

export function criarCamera() {
  const estado = { x: 0, y: 0, z: 1, seguindo: null };
  const ouvintes = new Set();
  let largura = 0;
  let altura = 0;
  let posicaoDoToken = () => null;

  const avisar = () => { for (const f of ouvintes) f(estado); };
  const acompanhar = (fonte) => {
    if (fonte) posicaoDoToken = fonte;
    const p = estado.seguindo === null ? null : posicaoDoToken(estado.seguindo);
    if (p && finito(p.x) && finito(p.y)) {
      estado.x = p.x;
      estado.y = p.y;
    }
  };

  /** Da tela (px a partir do canto do mapa) para o mundo (px da cena). */
  const paraMundo = (tx, ty) => ({ x: estado.x + (tx - largura / 2) / estado.z, y: estado.y + (ty - altura / 2) / estado.z });
  const paraTela = (x, y) => ({ x: (x - estado.x) * estado.z + largura / 2, y: (y - estado.y) * estado.z + altura / 2 });

  return {
    estado,
    acompanhar,
    paraMundo,
    paraTela,
    assinar(f) {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    /** O tamanho da área do mapa, em px de CSS. Quem informa é o desenhista, ao medir o elemento. */
    medida(w, h) {
      largura = w;
      altura = h;
    },
    tamanho: () => ({ largura, altura }),
    /** O retângulo do mundo que a tela mostra. */
    visiveis: () => ({
      x0: estado.x - largura / 2 / estado.z,
      y0: estado.y - altura / 2 / estado.z,
      x1: estado.x + largura / 2 / estado.z,
      y1: estado.y + altura / 2 / estado.z,
    }),
    centrar(x, y) {
      if (!finito(x) || !finito(y)) return;
      estado.seguindo = null;
      estado.x = x;
      estado.y = y;
      avisar();
    },
    zoom(fator) {
      if (!finito(fator) || fator <= 0) return;
      estado.z = limitarZoom(estado.z * fator);
      avisar();
    },
    /** Zoom que mantém parado o ponto da tela (a roda e a pinça). Seguindo um token, aproxima no centro. */
    zoomEm(fator, tx, ty) {
      if (!finito(fator) || fator <= 0 || !finito(tx) || !finito(ty)) return;
      const preso = paraMundo(tx, ty);
      estado.z = limitarZoom(estado.z * fator);
      if (estado.seguindo === null) {
        estado.x = preso.x - (tx - largura / 2) / estado.z;
        estado.y = preso.y - (ty - altura / 2) / estado.z;
      }
      avisar();
    },
    /** Arrasto em px da tela. Solta o token seguido. */
    mover(dx, dy) {
      if (!finito(dx) || !finito(dy)) return;
      estado.seguindo = null;
      estado.x -= dx / estado.z;
      estado.y -= dy / estado.z;
      avisar();
    },
    seguir(tokenId) {
      estado.seguindo = tokenId ?? null;
      acompanhar();
      avisar();
    },
    /** Põe o retângulo do mundo inteiro na tela. Sem tamanho medido, ou retângulo vazio, não mexe. */
    enquadrar(r, margem = 16) {
      if (!r || !(largura > 0) || !(altura > 0)) return false;
      const w = r.x1 - r.x0;
      const h = r.y1 - r.y0;
      if (!(w > 0) || !(h > 0)) return false;
      estado.seguindo = null;
      estado.z = limitarZoom(Math.min(Math.max(1, largura - margem * 2) / w, Math.max(1, altura - margem * 2) / h));
      estado.x = (r.x0 + r.x1) / 2;
      estado.y = (r.y0 + r.y1) / 2;
      avisar();
      return true;
    },
  };
}

/** A pinça: de dois pontos para dois pontos, o fator do zoom, o centro novo e quanto o centro andou. */
export function pinca(a0, b0, a1, b1) {
  const antes = Math.hypot(b0.x - a0.x, b0.y - a0.y);
  const depois = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  const centro = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
  return {
    fator: antes > 0 && depois > 0 ? depois / antes : 1,
    centro,
    dx: centro.x - (a0.x + b0.x) / 2,
    dy: centro.y - (a0.y + b0.y) / 2,
  };
}

/** O fator de um passo da roda. `deltaY` positivo afasta. Limitado, para um salto do touchpad não sumir com o mapa. */
export const fatorDaRoda = (deltaY) => Math.min(1.5, Math.max(1 / 1.5, Math.exp(-deltaY * 0.0015)));

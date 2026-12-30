/* VTT dos Encontros, a câmera do mapa (C-21: `centrar`, `zoom`, `seguir`).
   Tarefa T-11, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.2 e 4.1.

   FOLHA, zero imports. A câmera mora FORA dos desenhistas: a moldura cria uma e a entrega a quem desenha,
   então trocar o renderizador (escolha nas configurações ou contexto WebGL perdido) não perde o ponto de
   vista. `x` e `y` são o ponto do mundo (px da cena) no centro da tela, `z` é o zoom e `seguindo` é o
   token preso ao centro. */

export const ZOOM_MIN = 0.02; // um mapa de 16.384 px cabe num celular de 375 px
export const ZOOM_MAX = 4;

/** Quanto da tela a interface cobre de cada lado, em px. Só a moldura flutuante guarda outra (`guardarFolga`). */
export const SEM_FOLGA = Object.freeze({ cima: 0, direita: 0, baixo: 0, esquerda: 0 });

const finito = (v) => typeof v === "number" && Number.isFinite(v);
export const limitarZoom = (z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

export function criarCamera() {
  const estado = { x: 0, y: 0, z: 1, seguindo: null };
  const ouvintes = new Set();
  let largura = 0;
  let altura = 0;
  let posicaoDoToken = () => null;
  let folga = SEM_FOLGA;
  // Do centro da tela ao centro da área livre, em px da cena, no zoom de agora. Sem folga é zero, e nada muda.
  const desvio = () => ({ x: (folga.esquerda - folga.direita) / 2 / estado.z, y: (folga.cima - folga.baixo) / 2 / estado.z });
  const porNoMeio = (x, y) => {
    const d = desvio();
    estado.x = x - d.x;
    estado.y = y - d.y;
  };

  const avisar = () => { for (const f of ouvintes) f(estado); };
  const acompanhar = (fonte) => {
    if (fonte) posicaoDoToken = fonte;
    const p = estado.seguindo === null ? null : posicaoDoToken(estado.seguindo);
    if (p && finito(p.x) && finito(p.y)) porNoMeio(p.x, p.y);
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
    /** O ponto do mundo no meio do que as ilhas deixam à vista. */
    meioLivre: () => { const d = desvio(); return { x: estado.x + d.x, y: estado.y + d.y }; },
    /**
     * O que as ilhas cobrem agora. Daí em diante `centrar`, `seguir`, `mostrar`, `enquadrar` e o zoom dos botões usam o meio
     * da área livre. O mapa não anda, e ninguém é avisado (o aviso fecha o menu do token), a não ser que a câmera siga um
     * token: aí ele volta ao meio.
     */
    guardarFolga(nova) {
      const f = { ...SEM_FOLGA, ...nova };
      if (Object.keys(f).every((k) => f[k] === folga[k])) return;
      folga = Object.freeze(f);
      if (estado.seguindo === null) return;
      acompanhar();
      avisar();
    },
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
      porNoMeio(x, y);
      avisar();
    },
    /**
     * Traz o ponto do mundo para a vista SÓ SE PRECISAR (autor, 2026-12-24). Na área livre (a tela menos a `folga`), nada anda.
     * Fora dela, a câmera o põe no meio da área livre e para na borda de `limites` (o retângulo do mapa). O eixo em que o mapa
     * cabe inteiro fica no centro. O que tem de aparecer em volta do ponto é `raio` (px da cena) mais a `volta` de cada lado
     * (px da tela: o anel, a ponta da vez, a barra e o nome), e a borda do mapa cede só o que faltar para isso caber. Devolve
     * se andou.
     */
    mostrar(x, y, { raio = 0, volta = SEM_FOLGA, folga: pedida = folga, limites = null } = {}) {
      if (!finito(x) || !finito(y)) return false;
      const livre = { ...SEM_FOLGA, ...pedida };
      const emVolta = { ...SEM_FOLGA, ...volta };
      const eixo = (ponto, atual, tela, antes, depois, voltaAntes, voltaDepois, de, ate) => {
        const meia = Math.max(1, tela - antes - depois) / 2 / estado.z;
        const desvio = (antes - depois) / 2 / estado.z; // do centro da tela ao centro da área livre
        // Onde o centro da área livre pode ficar com o token inteiro à vista. O que não cabe fica no meio.
        let minimo = ponto + raio + voltaDepois / estado.z - meia;
        let maximo = ponto - raio - voltaAntes / estado.z + meia;
        if (minimo > maximo) minimo = maximo = (minimo + maximo) / 2;
        if (atual + desvio >= minimo - 1e-6 && atual + desvio <= maximo + 1e-6) return null;
        let centro = ponto;
        if (finito(de) && finito(ate)) {
          centro = ate - de <= meia * 2 ? (de + ate) / 2 : Math.min(ate - meia, Math.max(de + meia, ponto));
          // Token fora do mapa: a borda o deixaria de fora.
          if (Math.abs(ponto - centro) > meia) centro = ponto;
        }
        return Math.min(maximo, Math.max(minimo, centro)) - desvio;
      };
      const novoX = eixo(x, estado.x, largura, livre.esquerda, livre.direita, emVolta.esquerda, emVolta.direita, limites?.x0, limites?.x1);
      const novoY = eixo(y, estado.y, altura, livre.cima, livre.baixo, emVolta.cima, emVolta.baixo, limites?.y0, limites?.y1);
      const ficou = (novo, atual) => novo === null || Math.abs(novo - atual) < 1e-6;
      if (ficou(novoX, estado.x) && ficou(novoY, estado.y)) return false;
      estado.seguindo = null;
      estado.x = novoX ?? estado.x;
      estado.y = novoY ?? estado.y;
      avisar();
      return true;
    },
    /** O zoom dos botões e do teclado, que mantém parado o meio da área livre. */
    zoom(fator) {
      if (!finito(fator) || fator <= 0) return;
      const d = desvio();
      const [x, y] = [estado.x + d.x, estado.y + d.y];
      estado.z = limitarZoom(estado.z * fator);
      porNoMeio(x, y);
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
      } else acompanhar();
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
    /** Põe o retângulo do mundo inteiro na área livre da tela. Sem tamanho medido, ou retângulo vazio, não mexe. */
    enquadrar(r, margem = 16, pedida = folga) {
      if (!r || !(largura > 0) || !(altura > 0)) return false;
      const w = r.x1 - r.x0;
      const h = r.y1 - r.y0;
      if (!(w > 0) || !(h > 0)) return false;
      estado.seguindo = null;
      const { cima, direita, baixo, esquerda } = { ...SEM_FOLGA, ...pedida };
      estado.z = limitarZoom(Math.min(
        Math.max(1, largura - esquerda - direita - margem * 2) / w, Math.max(1, altura - cima - baixo - margem * 2) / h,
      ));
      estado.x = (r.x0 + r.x1) / 2 - (esquerda - direita) / 2 / estado.z;
      estado.y = (r.y0 + r.y1) / 2 - (cima - baixo) / 2 / estado.z;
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

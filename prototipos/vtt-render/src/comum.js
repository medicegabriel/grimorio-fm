/* T-08: o que os dois desenhistas dividem, para a medida comparar só o jeito de desenhar: a câmera
   de C-21, a escolha dos blocos da imagem, o sprite de cada token, as cores e o relógio de quadros. */

export const DPR_MAXIMO = 2;
export const ESCALA_DA_VISAO = 0.5; // névoa e luz em meia resolução de tela, nos dois
export const COR_AMBIENTE = "#16161f";
export const COR_MEMORIA = "#5a5a66";
export const OPACIDADE_MEMORIA = 0.6; // quanto da névoa preta a memória apaga
export const COR_GRADE = 0xffffff;
export const OPACIDADE_GRADE = 0.14;
export const LARGURA_PAREDE = 6;
export const CORES_PAREDE = Object.freeze({
  parede: "#e8d9ff",
  janela: "#7ec8e3",
  objeto: "#d9a066",
  objetoAlto: "#c98bdb",
  terreno: "#7fbf6a",
  invisivel: "#9a9aa8",
  porta: "#ffcc4d",
});

export const dprDe = () => Math.min(DPR_MAXIMO, globalThis.devicePixelRatio || 1);

export function paredesPorCor(piso) {
  const grupos = new Map();
  const por = (cor, s) => {
    if (!grupos.has(cor)) grupos.set(cor, []);
    grupos.get(cor).push(s);
  };
  for (const p of piso.paredes) por(CORES_PAREDE[p.tipo], p);
  for (const d of piso.portas) if (d.estado !== "aberta") por(CORES_PAREDE.porta, d);
  return grupos;
}

/** A câmera de C-21. `zoom(fator)` multiplica, e `seguir(tokenId)` prende o centro ao token. */
export function criarCamera({ aoMudar, posicaoDoToken }) {
  const estado = { x: 0, y: 0, z: 1, seguindo: null };
  const limitar = (z) => Math.min(4, Math.max(0.04, z));
  const acompanhar = () => {
    const p = estado.seguindo === null ? null : posicaoDoToken(estado.seguindo);
    if (p) {
      estado.x = p.x;
      estado.y = p.y;
    }
  };
  return {
    estado,
    acompanhar,
    centrar(x, y) {
      estado.seguindo = null;
      estado.x = x;
      estado.y = y;
      aoMudar();
    },
    zoom(fator) {
      estado.z = limitar(estado.z * fator);
      aoMudar();
    },
    seguir(tokenId) {
      estado.seguindo = tokenId ?? null;
      acompanhar();
      aoMudar();
    },
  };
}

/** O retângulo do mundo que a tela mostra. */
export function visiveis(camera, largura, altura) {
  const { x, y, z } = camera.estado;
  return { x0: x - largura / 2 / z, y0: y - altura / 2 / z, x1: x + largura / 2 / z, y1: y + altura / 2 / z };
}

/**
 * Os blocos da imagem que a tela pede: sempre o nível mais reduzido (o fundo, enquanto o resto
 * carrega) e, por cima, os do nível certo para o zoom. `nivelMinimo` 1 é a Versão para Jogadores
 * (lado de até 4096 px, seção 4.1), que serve à Sala e ao celular.
 */
export function blocosDaTela(manifesto, camera, largura, altura, dpr, nivelMinimo = 0) {
  const maior = manifesto.niveis.length - 1;
  const nivel = Math.min(maior, Math.max(nivelMinimo, Math.floor(Math.log2(1 / (camera.estado.z * dpr)))));
  const r = visiveis(camera, largura, altura);
  const lista = [];
  for (const n of nivel === maior ? [maior] : [maior, nivel]) {
    const { colunas, linhas } = manifesto.niveis[n];
    const passo = manifesto.lado * 2 ** n;
    const de = (v) => Math.max(0, Math.floor(v / passo));
    for (let l = de(r.y0); l <= Math.min(linhas - 1, Math.floor(r.y1 / passo)); l++) {
      for (let c = de(r.x0); c <= Math.min(colunas - 1, Math.floor(r.x1 / passo)); c++) {
        lista.push({ chave: `n${n}_${c}_${l}.webp`, x: c * passo, y: l * passo, lado: passo, nivel: n });
      }
    }
  }
  return lista;
}

const ALTURA_DO_NOME = 28;

/** O token pronto (retrato, aro, barra e nome) num canvas, igual nos dois desenhistas. */
export function spriteDoToken(token, celula) {
  const lado = token.lado * celula;
  const canvas = document.createElement("canvas");
  canvas.width = lado;
  canvas.height = lado + ALTURA_DO_NOME;
  const c = canvas.getContext("2d");
  const meio = lado / 2;
  const g = c.createRadialGradient(meio * 0.7, meio * 0.7, 4, meio, meio, meio);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, token.cor);
  g.addColorStop(1, "#1b1230");
  c.fillStyle = g;
  c.beginPath();
  c.arc(meio, meio, meio - 6, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = token.personagem ? "#c9a6ff" : "#e5e5ee";
  c.stroke();
  c.fillStyle = "#000000b0";
  c.fillRect(lado * 0.15, lado - 20, lado * 0.7, 10);
  c.fillStyle = token.vida > 0.5 ? "#4ade80" : "#fbbf24";
  c.fillRect(lado * 0.15, lado - 20, lado * 0.7 * token.vida, 10);
  c.font = "600 18px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 4;
  c.strokeStyle = "#000000";
  c.strokeText(token.nome, meio, lado + ALTURA_DO_NOME / 2, lado);
  c.fillStyle = "#ffffff";
  c.fillText(token.nome, meio, lado + ALTURA_DO_NOME / 2, lado);
  return canvas;
}

/** Os degraus do gradiente de uma luz: claro cheio até o raio claro, meia luz até a penumbra. */
export function degrausDaLuz(luz) {
  const claro = Math.min(0.98, Math.max(0, luz.claro / luz.penumbra));
  const a = luz.intensidade;
  return [[0, a], [claro, a * 0.85], [Math.min(0.99, claro + 0.02), a * 0.45], [1, 0]];
}

export const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/** Alcance da Visão no Escuro desenhada em volta de quem vê. */
export const COR_VISAO_NO_ESCURO = "#8f93a8";

/** O relógio de `medir()`: os últimos quadros desenhados e o custo de cada um na thread da tela. */
export function criarRelogio() {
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

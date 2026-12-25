/* VTT dos Encontros, as MEDIDAS do que o mapa desenha em volta do token: o aro do lado, os anéis da vez e da
   seleção, a ponta, a barra de Vida e o nome.
   Revisão visual do VTT, lote 2, 2026-12-24 (_revisao-visual-vtt-20261222/maquetes/final-arte).

   FOLHA, zero imports. Uma conta só para os dois desenhistas, para a imagem do token e para a câmera, que precisa saber
   quanto o token ocupa. Tudo em px da TELA, a partir do centro do token. `d` é o lado do token na tela. */

export const CONTORNO = "#020617"; // a base escura que separa o desenho do mapa, claro ou escuro
export const CLARO_DA_MARCA = "#f8fafc"; // o tracejado de quem os jogadores não veem

/* A cor de cada lado, pelo token do tema, no mapa do Mestre, no do jogador e na Prévia. Escolha do
   autor (2026-12-24), que dispensou no aro uma segunda pista além da cor: o lado continua escrito na Ordem. */
export const COR_DO_LADO = Object.freeze({ jogador: "--afty-destaque", aliado: "--afty-pe", inimigo: "--afty-pv" });

export const CASA_DE_PERTO = 40; // px da casa na tela: daqui para cima todo token mostra o nome
export const LETRAS_DO_NOME = 16;
export const LETRAS_DO_NOME_EM_FOCO = 18; // na vez, selecionado ou sob o mouse
export const BORDA_DA_BARRA = 1.75; // o fundo escuro em volta da Vida

const CIMA = -Math.PI / 2;
const BAIXO = Math.PI / 2;
const TRACOS_DA_VEZ = 8;
const CHEIO = 0.62; // quanto de cada pedaço da vez é traço

/** Escondido no mapa ou com a Visão Oculta: a marca é a mesma. */
export const naoVisto = (t) => Boolean(t.escondido || t.oculto);

const LADO_CHEIO = 60; // px: daqui para baixo as linhas do aro parariam de se ver, e passam a ter largura mínima

/* O aro mora na imagem guardada do token, que estica com o zoom. Token pequeno na tela a refaz a cada `passo`, meia oitava
   de zoom, para a linha não ficar abaixo do mínimo. De `LADO_CHEIO` para cima tudo é proporcional, e o passo é um só. */
const PASSO_MAXIMO = 12;
export const passoDoZoom = (d) => (d >= LADO_CHEIO ? 0 : Math.min(PASSO_MAXIMO, Math.ceil(2 * Math.log2(LADO_CHEIO / d) - 1e-9)));
/** O lado, em px da tela, em que a imagem do passo é desenhada: o menor que ela atende. */
export const ladoDoPasso = (passo) => LADO_CHEIO / 2 ** (passo / 2);

/**
 * O aro: `{ r, largura, base, fora }`. `r` é o raio do meio da linha e `base` a largura da base escura, que sobra dos dois
 * lados dela. A arte inteira fica por cima dele, e por isso ele passa um pouco do token. Na recortada e na inicial ele fica
 * dentro. `marca` é a de quem os jogadores não veem, no lugar do aro.
 */
export function aroDoToken({ d, inteira = false, marca = false }) {
  const n = ladoDoPasso(passoDoZoom(d)); // as contas são no lado do passo, e `f` as leva ao tamanho de agora
  const f = d / n;
  const borda = Math.max(n < 34 ? 1.5 : 2, n * 0.045);
  const r = inteira ? n / 2 + borda / 2 : Math.max(0, n / 2 - borda); // token de um ou dois px: raio negativo derruba o desenho
  const largura = marca ? Math.max(2.4, n * 0.075) : Math.max(2.2, n * 0.06);
  const escuro = Math.max(1.2, n * 0.02);
  const base = largura + escuro * 2;
  return { r: r * f, largura: largura * f, base: base * f, fora: Math.max(d / 2, (r + base / 2) * f) };
}

/** De perto todos mostram o nome. De longe, só quem importa agora. No celular o toque seleciona, e o nome aparece. */
export const mostraNome = ({ casa, vez = false, selecionado = false, sobre = false }) => casa >= CASA_DE_PERTO || vez || selecionado || sobre;

/** O nome em até `maximo` letras, com reticências no corte (norma D-44). */
export function nomeCurto(nome, maximo) {
  const letras = [...String(nome ?? "").trim()];
  return letras.length <= maximo ? letras.join("") : `${letras.slice(0, maximo - 1).join("").trimEnd()}…`;
}

/** A barra de Vida, embaixo do círculo: `{ x, y, largura, altura, cheio, topo, base }`, ou null. */
export function barraDoToken({ d, fora = d / 2, vida = null, abatido = false }) {
  if (typeof vida !== "number" || abatido) return null;
  const largura = Math.max(26, d);
  const altura = Math.max(4, d * 0.09);
  const y = d / 2 + 1.5 + (fora - d / 2) / 2;
  return {
    x: -largura / 2, y, largura, altura, cheio: largura * Math.min(1, Math.max(0, vida)),
    topo: y - BORDA_DA_BARRA, base: y + altura + BORDA_DA_BARRA,
  };
}

/* O arco sem o que passaria por cima da barra: a barra fica sob a luz e a névoa, e o anel é da interface, pintado depois.
   Contando de baixo para os lados, o anel entra na barra no ângulo `de` (zero quando ele não chega abaixo dela) e sai no `ate`. */
function semABarra(arco, barra) {
  if (!barra) return [arco];
  const angulo = (v) => Math.acos(Math.min(1, Math.max(0, v / arco.r)));
  const de = angulo(barra.base + 1.8);
  const ate = Math.min(angulo(barra.topo - 3.5), Math.asin(Math.min(1, (barra.largura / 2 + BORDA_DA_BARRA) / arco.r)));
  if (ate <= de) return [arco];
  const farelo = (arco.contorno ? 8.4 : 5) / arco.r; // o toco que sobra de um traço parece sujeira
  return [[arco.de, BAIXO - ate], [BAIXO - de, BAIXO + de], [BAIXO + ate, arco.ate]]
    .map(([a, b]) => ({ ...arco, de: Math.max(arco.de, a), ate: Math.min(arco.ate, b) })).filter((a) => a.ate - a.de > farelo);
}

const RISCOS_DO_ALVO = [-0.22, 0.22, 0.78, 1.22].map((v) => v * Math.PI); // nas diagonais, longe da ponta, da barra e do nome

/**
 * O que marca a vez, a seleção e o alvo, em arcos `{ r, de, ate, largura, contorno }` na ordem de pintar (`contorno` é a base
 * escura, o resto leva a cor de destaque) e a `ponta` da vez, três pontos `[x, y]`, ou null.
 *
 * A seleção é contínua e colada. A vez é tracejada, mais longe, com a ponta em cima. As duas juntas não se tocam.
 * O alvo são quatro riscos para fora, depois dos anéis: arcos curtos e grossos.
 * `fora` é o raio da borda de fora do token e `barra` a de `barraDoToken`, por onde o anel não passa. `alcance` é até onde os anéis vão, e `topo` inclui a ponta.
 */
export function marcasDoToken({ d, fora = d / 2, vez = false, selecionado = false, alvo = false, barra = null }) {
  const arcos = [];
  const por = (arco) => arcos.push(...semABarra(arco, barra));
  let alcance = fora;
  let topo = fora;
  let ponta = null;
  if (selecionado) {
    const r = fora + 3.5;
    for (const contorno of [true, false]) por({ r, de: CIMA, ate: CIMA + Math.PI * 2, largura: contorno ? 6.6 : 3.2, contorno });
    alcance = topo = fora + 7;
  }
  if (vez) {
    const r = fora + (selecionado ? 12 : 8);
    const passo = (Math.PI * 2) / TRACOS_DA_VEZ;
    const meio = (passo * CHEIO) / 2;
    for (const contorno of [true, false]) {
      for (let i = 0; i < TRACOS_DA_VEZ; i++) {
        const centro = CIMA + passo * (i + 0.5); // o vão fica embaixo da ponta
        const sobra = contorno ? 1.7 / r : 0;
        por({ r, de: centro - meio - sobra, ate: centro + meio + sobra, largura: contorno ? 7 : 3.6, contorno });
      }
    }
    alcance = r + 3.5;
    const q = Math.min(18, Math.max(6, d * 0.16));
    const base = -r - 4;
    ponta = [[-q, base - q * 1.25], [q, base - q * 1.25], [0, base]];
    topo = r + 4 + q * 1.25 + 1.2;
  }
  if (alvo) {
    const r = alcance + 8;
    for (const contorno of [true, false]) {
      const meio = (contorno ? 3.4 : 1.8) / r;
      for (const em of RISCOS_DO_ALVO) arcos.push({ r, de: em - meio, ate: em + meio, largura: contorno ? 13 : 10, contorno });
    }
  }
  return { arcos, ponta, alcance, topo };
}

/**
 * O que o token leva embaixo, em px da tela: a `barra`, o `nome` `{ texto, px, y }` (`y` é o topo da linha) e até onde o
 * conjunto vai, para baixo (`baixo`) e para os lados (`lados`). O nome começa depois dos anéis. `casa` é a célula na tela.
 * Com nome vêm também `topo`, até onde a ponta vai para cima, e `meioNome`, a metade da largura dele.
 */
export function faixaDoToken({ d, casa, fora = d / 2, nome = "", vida = null, abatido = false, vez = false, selecionado = false, sobre = false }) {
  const barra = barraDoToken({ d, fora, vida, abatido });
  const { alcance, topo } = marcasDoToken({ d, fora, vez, selecionado });
  let baixo = Math.max(alcance, barra?.base ?? 0);
  let lados = Math.max(alcance, barra ? barra.largura / 2 + BORDA_DA_BARRA : 0);
  const texto = mostraNome({ casa, vez, selecionado, sobre })
    ? nomeCurto(nome, vez || selecionado || sobre ? LETRAS_DO_NOME_EM_FOCO : LETRAS_DO_NOME) : "";
  if (!texto) return { barra, nome: null, baixo, lados };
  const px = casa >= CASA_DE_PERTO ? 13 : 12;
  const y = baixo + 1;
  baixo = y + px * 1.25;
  const meioNome = ([...texto].length * px * 0.6) / 2;
  lados = Math.max(lados, meioNome);
  return { barra, nome: { texto, px, y }, baixo, lados, topo, meioNome };
}

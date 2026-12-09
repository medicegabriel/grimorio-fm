/* T-08: a imagem de 8192 x 8192 do benchmark (JPEG de uns 6 MB) e os blocos de 2048 px com os níveis
   reduzidos, em WEBP. O roteiro gera uma vez no computador e grava na pasta do build, para todo
   aparelho medir exatamente os mesmos bytes. */

import { LADO, criarCenaDoBenchmark, sorteio } from "./cena.js";

const BLOCO = 2048;
const ALVO_MIN = 5.6 * 1048576;
const ALVO_MAX = 6.4 * 1048576;

const emBase64 = (blob) => new Promise((ok) => {
  const leitor = new FileReader();
  leitor.onload = () => ok(leitor.result.slice(leitor.result.indexOf(",") + 1));
  leitor.readAsDataURL(blob);
});

function pintar() {
  const canvas = new OffscreenCanvas(LADO, LADO);
  const c = canvas.getContext("2d");
  const r = sorteio(777);
  // Piso de pedra: um ladrilho de ruído repetido, depois manchas por sala.
  const ruido = new OffscreenCanvas(512, 512);
  const cr = ruido.getContext("2d");
  const dados = cr.createImageData(512, 512);
  for (let i = 0; i < dados.data.length; i += 4) {
    const v = 105 + Math.floor(r() * 46);
    dados.data[i] = v;
    dados.data[i + 1] = v - 6;
    dados.data[i + 2] = v - 12;
    dados.data[i + 3] = 255;
  }
  cr.putImageData(dados, 0, 0);
  c.fillStyle = c.createPattern(ruido, "repeat");
  c.fillRect(0, 0, LADO, LADO);
  for (let l = 0; l < 8; l++) {
    for (let col = 0; col < 8; col++) {
      c.fillStyle = `hsla(${Math.floor(r() * 360)}, 45%, 45%, 0.28)`;
      c.fillRect(col * 1024 + 24, l * 1024 + 24, 976, 976);
    }
  }
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.05 + r() * 0.15})`;
    c.beginPath();
    c.ellipse(r() * LADO, r() * LADO, 8 + r() * 60, 6 + r() * 40, r() * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = "#2a2018";
  c.lineWidth = 22;
  c.lineCap = "square";
  c.beginPath();
  for (const p of criarCenaDoBenchmark().pisos[0].paredes) {
    c.moveTo(...p.a);
    c.lineTo(...p.b);
  }
  c.stroke();
  return canvas;
}

export async function gerarMidia(salvar) {
  const canvas = pintar();
  let baixo = 0.3;
  let alto = 0.98;
  let jpeg = null;
  for (let i = 0; i < 8; i++) {
    const q = (baixo + alto) / 2;
    jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: q });
    if (jpeg.size < ALVO_MIN) baixo = q;
    else if (jpeg.size > ALVO_MAX) alto = q;
    else break;
  }
  const digest = await crypto.subtle.digest("SHA-256", await jpeg.arrayBuffer());
  const sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  await salvar("original.jpg", await emBase64(jpeg));

  const inteiro = await createImageBitmap(jpeg);
  const niveis = [];
  const arquivos = ["original.jpg"];
  let bytesDosBlocos = 0;
  for (let n = 0; BLOCO * 2 ** n <= LADO; n++) {
    const passo = BLOCO * 2 ** n;
    const lado = LADO / passo;
    niveis.push({ nivel: n, colunas: lado, linhas: lado });
    for (let l = 0; l < lado; l++) {
      for (let col = 0; col < lado; col++) {
        const bloco = new OffscreenCanvas(BLOCO, BLOCO);
        const c = bloco.getContext("2d");
        c.imageSmoothingQuality = "high";
        c.drawImage(inteiro, col * passo, l * passo, passo, passo, 0, 0, BLOCO, BLOCO);
        const webp = await bloco.convertToBlob({ type: "image/webp", quality: 0.85 });
        const nome = `n${n}_${col}_${l}.webp`;
        bytesDosBlocos += webp.size;
        arquivos.push(nome);
        await salvar(nome, await emBase64(webp));
      }
    }
  }
  inteiro.close();
  const manifesto = {
    sha256, largura: LADO, altura: LADO, lado: BLOCO, niveis, original: "original.jpg", arquivos,
    bytesDoOriginal: jpeg.size, bytesDosBlocos,
  };
  await salvar("manifesto.json", await emBase64(new Blob([JSON.stringify(manifesto)])));
  return manifesto;
}

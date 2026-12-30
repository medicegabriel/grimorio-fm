/* global Buffer */
import { CAMINHO_DA_IMAGEM } from "../src/systems/afty/encontros/vtt/imagem-de-fora.js";
import { entregarImagem } from "./imagem.js";

/* O dev e o preview do Vite não rodam as funções da Vercel: aqui o mesmo `/api/imagem` responde neles. */
function ligar(servidor) {
  servidor.middlewares.use(CAMINHO_DA_IMAGEM, async (req, res) => {
    const pedido = new Request(new URL(req.originalUrl, `http://${req.headers.host}`), { method: req.method, headers: req.headers });
    const resposta = await entregarImagem(pedido);
    res.statusCode = resposta.status;
    for (const [nome, valor] of resposta.headers) res.setHeader(nome, valor);
    res.end(Buffer.from(await resposta.arrayBuffer()));
  });
}

export const pluginDaImagem = () => ({ name: "fm-imagem-de-fora", configureServer: ligar, configurePreviewServer: ligar });

import { entregarImagem } from "../server/imagem.js";

export default {
  fetch(request) {
    return entregarImagem(request);
  },
};

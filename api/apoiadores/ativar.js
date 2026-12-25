import { ativarApoio, configuracao } from "../../server/apoiadores.js";

export default {
  fetch(request) {
    return ativarApoio(request, configuracao());
  },
};

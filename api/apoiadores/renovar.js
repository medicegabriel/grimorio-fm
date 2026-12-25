import { configuracao, renovarApoios } from "../../server/apoiadores.js";

export default {
  fetch(request) {
    return renovarApoios(request, configuracao());
  },
};

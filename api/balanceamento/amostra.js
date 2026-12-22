import process from "node:process";
import { obterAmostra, servicoSupabase } from "../../server/balanceamento.js";

export default {
  fetch(request) {
    return obterAmostra(request, servicoSupabase(), process.env.BALANCEAMENTO_ADMIN_ID);
  },
};

/* O Worker da mídia da Sala (VTT dos Encontros, T-33, 2026-12-09). Casca fina: a lógica toda mora em
   src/nuvem/sala-midia.js, provada pelo asserts/t-sala-midia.mjs e no PGlite. Publicar com `npx wrangler deploy`
   nesta pasta (o wrangler empacota o import). Os segredos vão por `npx wrangler secret put`, nunca neste arquivo. */
import { criarWorker } from "../../src/nuvem/sala-midia.js";

export default criarWorker();

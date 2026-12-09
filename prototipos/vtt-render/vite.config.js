/* global process */
// T-08: o build de produção do protótipo, separado do site. Sempre com --outDir fora do repositório.
// VTT_BENCH_DEPS é a pasta onde o PixiJS foi instalado (nada entra no package.json do site).
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

process.env.NODE_ENV = "production";

const deps = process.env.VTT_BENCH_DEPS;
const pixi = deps ? resolve(join(deps, "node_modules", "pixi.js", "lib", "index.mjs")) : null;
if (!pixi || !existsSync(pixi)) {
  throw new Error("Defina VTT_BENCH_DEPS com a pasta do npm install --prefix <pasta> pixi.js@8.23.0");
}

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  publicDir: false,
  envFile: false,
  resolve: { alias: { "pixi.js": pixi } },
  worker: { format: "es" },
});

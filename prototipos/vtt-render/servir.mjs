// T-08: serve a pasta do build com o isolamento de origem que a medida de memória do navegador pede.
// node prototipos/vtt-render/servir.mjs <pasta-do-build> [porta] [host]
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
};

export function servir(pasta, porta = 5391, host = "127.0.0.1") {
  const raiz = resolve(pasta);
  const servidor = createServer((pedido, resposta) => {
    const caminho = decodeURIComponent(new URL(pedido.url, "http://x").pathname);
    const arquivo = resolve(join(raiz, caminho === "/" ? "index.html" : caminho));
    let tamanho = null;
    if (arquivo.startsWith(raiz + sep)) {
      try {
        const info = statSync(arquivo);
        if (info.isFile()) tamanho = info.size;
      } catch {
        tamanho = null;
      }
    }
    if (tamanho === null) {
      resposta.writeHead(404).end();
      return;
    }
    resposta.writeHead(200, {
      "Content-Type": TIPOS[extname(arquivo)] ?? "application/octet-stream",
      "Content-Length": tamanho,
      "Cache-Control": caminho.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
      "Cross-Origin-Resource-Policy": "same-origin",
    });
    createReadStream(arquivo).pipe(resposta);
  });
  return new Promise((ok, erro) => {
    servidor.once("error", erro);
    servidor.listen(porta, host, () => ok(servidor));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [pasta, porta, host] = process.argv.slice(2);
  if (!pasta) {
    console.log("Uso: node prototipos/vtt-render/servir.mjs <pasta-do-build> [porta] [host]");
    process.exit(1);
  }
  await servir(pasta, Number(porta ?? 5391), host ?? "127.0.0.1");
  console.log(`Bancada em http://localhost:${porta ?? 5391}`);
}

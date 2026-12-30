import { siteAceito } from "../src/systems/afty/encontros/vtt/imagem-de-fora.js";

/* `/api/imagem?u=<endereço>`: entrega, pelo nosso endereço, o retrato de um site que não deixa o mapa ler a imagem
   (2026-12-30). Só os sites da lista, só imagem de pontos (SVG leva código), com teto e prazo, e só para páginas nossas. */

export const MAX_BYTES_DA_IMAGEM = 4 * 1024 * 1024; // a resposta de uma função da Vercel não passa de 4,5 MB
const PRAZO_MS = 8000;
const SALTOS = 3;
const TIPOS = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]);

const erro = (status) => new Response(null, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });

async function lerAteOTeto(resposta) {
  if (Number(resposta.headers.get("Content-Length")) > MAX_BYTES_DA_IMAGEM || !resposta.body) return null;
  const leitor = resposta.body.getReader();
  const pedacos = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES_DA_IMAGEM) {
      await leitor.cancel();
      return null;
    }
    pedacos.push(value);
  }
  const bytes = new Uint8Array(total);
  let onde = 0;
  for (const p of pedacos) {
    bytes.set(p, onde);
    onde += p.byteLength;
  }
  return bytes;
}

export async function entregarImagem(request, buscar = fetch) {
  if (request.method !== "GET") return erro(405);
  // O navegador diz de onde veio o pedido. Outro site usando o nosso endereço é recusado.
  const origem = request.headers.get("Sec-Fetch-Site");
  if (origem && origem !== "same-origin") return erro(403);
  let endereco = new URL(request.url).searchParams.get("u") ?? "";
  if (!siteAceito(endereco)) return erro(400);
  try {
    const signal = AbortSignal.timeout(PRAZO_MS);
    for (let salto = 0; salto <= SALTOS; salto += 1) {
      const resposta = await buscar(endereco, { redirect: "manual", signal, headers: { Accept: "image/*" } });
      if (resposta.status >= 300 && resposta.status < 400) {
        const destino = resposta.headers.get("Location");
        const proximo = destino ? new URL(destino, endereco).href : "";
        if (!siteAceito(proximo)) return erro(502);
        endereco = proximo;
        continue;
      }
      if (!resposta.ok) return erro(resposta.status === 404 ? 404 : 502);
      const tipo = (resposta.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
      if (!TIPOS.has(tipo)) return erro(415);
      const bytes = await lerAteOTeto(resposta);
      if (!bytes) return erro(413);
      return new Response(bytes, {
        headers: {
          "Content-Type": tipo,
          "Cache-Control": "public, max-age=86400, s-maxage=604800",
          "Content-Security-Policy": "default-src 'none'",
          "Cross-Origin-Resource-Policy": "same-origin",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    return erro(502);
  } catch {
    return erro(502);
  }
}

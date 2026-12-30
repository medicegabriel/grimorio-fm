/* O retrato de um site que não deixa o mapa ler passa pelo nosso endereço (2026-12-30). */
import { buscarImagem, peloSite, siteAceito } from "../src/systems/afty/encontros/vtt/imagem-de-fora.js";
import { MAX_BYTES_DA_IMAGEM, entregarImagem } from "../server/imagem.js";

let n = 0;
let ruins = 0;
function t(nome, real, esperado) {
  n += 1;
  if (JSON.stringify(real) === JSON.stringify(esperado)) return;
  ruins += 1;
  console.log(`FALHOU: ${nome}\n  veio    ${JSON.stringify(real)}\n  esperado ${JSON.stringify(esperado)}`);
}

const PIN = "https://i.pinimg.com/1200x/aa/bb/cc/retrato.jpg";

t("o Pinterest está na lista", siteAceito(PIN), true);
t("fora da lista, sem http, com porta ou com conta não passa", [
  "https://exemplo.com/a.jpg", "http://i.pinimg.com/a.jpg", "https://i.pinimg.com:8443/a.jpg", "https://eu@i.pinimg.com/a.jpg",
  "https://i.pinimg.com.exemplo.com/a.jpg", "https://127.0.0.1/a.jpg", "data:image/png;base64,AA", "blob:x", "",
].map(siteAceito), Array(9).fill(false));
t("o endereço pelo site leva o original codificado", peloSite(PIN), `/api/imagem?u=${encodeURIComponent(PIN)}`);
t("sem passagem não há reserva", peloSite("https://exemplo.com/a.jpg"), null);

/* ---------- o cliente ---------- */
const resposta = (ok, corpo) => ({ ok, blob: async () => corpo });
const pedidos = [];
const recusando = async (u) => {
  pedidos.push(u);
  if (u === PIN) throw new TypeError("Failed to fetch");
  return resposta(true, "pelo site");
};
t("a leitura recusada vai pelo nosso endereço", [await buscarImagem(PIN, recusando), pedidos], ["pelo site", [PIN, peloSite(PIN)]]);
t("a leitura aceita não passa por nós", await buscarImagem(PIN, async () => resposta(true, "direta")), "direta");
let erro = null;
await buscarImagem("https://exemplo.com/a.jpg", async () => { throw new TypeError("recusada"); }).catch((e) => { erro = e.message; });
t("fora da lista o erro sobe como antes", erro, "recusada");

/* ---------- o servidor ---------- */
const imagem = (tipo = "image/jpeg", bytes = 4, extra = {}) => new Response(new Uint8Array(bytes), { status: 200, headers: { "Content-Type": tipo, ...extra } });
const pedir = (u, cabecalhos = { "Sec-Fetch-Site": "same-origin" }, metodo = "GET") =>
  new Request(`https://site.test/api/imagem?u=${encodeURIComponent(u)}`, { method: metodo, headers: cabecalhos });
const estado = async (req, buscar = async () => imagem()) => (await entregarImagem(req, buscar)).status;

const boa = await entregarImagem(pedir(PIN), async () => imagem("image/jpeg; charset=x", 4));
t("entrega a imagem com o tipo dela e guardável", [boa.status, boa.headers.get("Content-Type"), boa.headers.get("Cache-Control").startsWith("public"), (await boa.arrayBuffer()).byteLength],
  [200, "image/jpeg", true, 4]);
t("sem o cabeçalho do navegador também entrega", await estado(pedir(PIN, {})), 200);
t("outro site, método, endereço de fora e vazio são recusados", [
  await estado(pedir(PIN, { "Sec-Fetch-Site": "cross-site" })), await estado(pedir(PIN, { "Sec-Fetch-Site": "none" })),
  await estado(pedir(PIN, undefined, "POST")), await estado(pedir("https://exemplo.com/a.jpg")), await estado(pedir("")),
], [403, 403, 405, 400, 400]);
let chamou = 0;
await estado(pedir("https://169.254.169.254/x"), async () => { chamou += 1; return imagem(); });
t("o endereço recusado nem é buscado", chamou, 0);
t("o que não é imagem de pontos não sai", [await estado(pedir(PIN), async () => imagem("text/html")), await estado(pedir(PIN), async () => imagem("image/svg+xml"))], [415, 415]);
t("o teto vale pelo cabeçalho e pelos bytes", [
  await estado(pedir(PIN), async () => imagem("image/png", 4, { "Content-Length": String(MAX_BYTES_DA_IMAGEM + 1) })),
  await estado(pedir(PIN), async () => imagem("image/png", MAX_BYTES_DA_IMAGEM + 1)),
], [413, 413]);
const salto = (destino) => async (u) => (u === PIN ? new Response(null, { status: 302, headers: { Location: destino } }) : imagem());
t("o redirecionamento só segue para site da lista", [
  await estado(pedir(PIN), salto("https://i.imgur.com/x.png")), await estado(pedir(PIN), salto("/outro.jpg")), await estado(pedir(PIN), salto("https://127.0.0.1/x")),
], [200, 200, 502]);
t("redirecionamento sem fim e site fora do ar", [
  await estado(pedir(PIN), async () => new Response(null, { status: 302, headers: { Location: PIN } })),
  await estado(pedir(PIN), async () => { throw new Error("rede"); }),
  await estado(pedir(PIN), async () => new Response(null, { status: 404 })),
], [502, 502, 404]);

if (ruins) {
  console.log(`${ruins} DE ${n} ASSERTS FALHARAM`);
  process.exit(1);
}
console.log(`TODOS OS ${n} ASSERTS PASSARAM`);

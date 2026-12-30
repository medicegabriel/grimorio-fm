/* VTT dos Encontros, a IMAGEM DE OUTRO SITE que não deixa ler (2026-12-30).

   A Ficha só exibe o retrato. O mapa precisa ler os pontos dele (o desenhista) e os bytes (a Sala), e isso o navegador só permite
   quando o site da imagem autoriza. O Pinterest não autoriza, e o token ficava com a inicial. Para esses sites a imagem é buscada
   pelo próprio endereço do site (`/api/imagem`, em server/imagem.js).

   FOLHA, zero imports: o servidor também lê a lista daqui. */

/* Só estes sites passam pelo nosso endereço: sem a lista, ele viraria um buscador de qualquer página, pago pelo site. */
const SITES = [
  "i.pinimg.com", "i.imgur.com", "cdn.discordapp.com", "media.discordapp.net", "static.wikia.nocookie.net", "pbs.twimg.com",
  "i.redd.it", "preview.redd.it", "files.catbox.moe", "i.postimg.cc", "i.ibb.co", "64.media.tumblr.com", "lh3.googleusercontent.com",
  "encrypted-tbn0.gstatic.com", "cdn.myanimelist.net", "static.zerochan.net",
];

export const CAMINHO_DA_IMAGEM = "/api/imagem";

export function siteAceito(endereco) {
  try {
    const u = new URL(endereco);
    return u.protocol === "https:" && !u.port && !u.username && SITES.includes(u.hostname);
  } catch {
    return false;
  }
}

/** O endereço da mesma imagem pelo nosso site, ou null quando ela não passa por ele. */
export const peloSite = (endereco) => (siteAceito(endereco) ? `${CAMINHO_DA_IMAGEM}?u=${encodeURIComponent(endereco)}` : null);

/** Aponta um `new Image()` para o endereço. Direto primeiro, e pelo nosso site só quando a leitura é recusada. */
export function apontarImagem(img, endereco) {
  if (/^https?:/i.test(endereco)) img.crossOrigin = "anonymous";
  const reserva = peloSite(endereco);
  if (reserva) {
    img.onerror = () => {
      img.onerror = null;
      img.src = reserva;
    };
  }
  img.src = endereco;
}

/** Os bytes da imagem, com a mesma reserva. */
export async function buscarImagem(endereco, buscar = fetch) {
  const reserva = peloSite(endereco);
  try {
    const direta = await buscar(endereco);
    if (direta.ok || !reserva) return await direta.blob();
  } catch (e) {
    if (!reserva) throw e;
  }
  const resposta = await buscar(reserva);
  if (!resposta.ok) throw new Error("Imagem Ausente");
  return resposta.blob();
}

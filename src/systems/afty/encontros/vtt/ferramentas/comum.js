/* VTT dos Encontros, o que as ferramentas de T-15 dividem: gravar na cena, ler o momento da `api` e as cores.
   Tarefa T-15, 2026-12-09.

   O CONTEXTO que as ferramentas leem (`api.contexto`, que a tela do Encontro monta em T-19), tudo opcional:
     editarCena(passo)  grava um passo na cena `{ ok, erro? }`. É o caminho da Sala (T-32 e T-45): sem ele, a edição
                        vai à loja de cenas do aparelho (`lojaDeCenasDoAparelho().editar`), que é o Mestre fora da Sala
     conta              o id da conta de quem olha, para `autor` de desenho e nota e para o público por conta
     diagonal           o modo diagonal da mesa (C-01), para a régua
     aoMarcarArea(r)    avisa quando um gabarito é fixado, com `{ tipo, tamanhoM, celulas }` (T-39 liga o alvo aqui)
     aoMedir(m)         a régua ou a mira de agora, para a Sala ver ao vivo, ou null. Só existe dentro da Sala (transmitir.js)
     mostrarMedida      "escolha" quando só sai com o botão Mostrar à Sala, que é o caso do Mestre
     medidas            `{ ler, ouvir }`, o que os outros medem agora, `[{ nome, medida }]` (ao-vivo.js)
     aoPing({ x, y })   emite o ping (evento efêmero da Sala, seção 4.9)
   Sem `editarCena` e com o mapa desligado na página, a loja recusa com "VTT Desligado" e a ferramenta mostra o aviso. */

import { lojaDeCenasDoAparelho, novoId } from "../cena-loja.js";
import { celulaDe } from "../telas/geometria.js";

export { novoId };

export const COR_DA_PREVIA = "#a855f7";

/** Grava o passo. Volta sempre `{ ok, erro? }`, nunca lança. */
export function editarCena(api, passo) {
  try {
    const pelaTela = api.contexto?.editarCena;
    const r = typeof pelaTela === "function" ? pelaTela(passo) : lojaDeCenasDoAparelho().editar(api.cena?.id, passo);
    return r && typeof r === "object" ? r : { ok: false, erro: "Cena Indisponível" };
  } catch (e) {
    return { ok: false, erro: typeof e?.message === "string" && e.message ? e.message : "Cena Indisponível" };
  }
}

export const celulaDaApi = (api) => celulaDe(api.cena);
export const contaDaApi = (api) => api.contexto?.conta ?? null;
export const pisoDaApi = (api) => api.piso?.id ?? null;

/** Quanto vale uma distância de tela, em px da cena (o zoom da câmera). */
export const emMundo = (api, pxDeTela) => pxDeTela / (api.camera?.estado?.z > 0 ? api.camera.estado.z : 1);

/** A espessura do traço do desenho, a mesma que `primitivasDaCena` usa para o desenho gravado. */
export const larguraDoTraco = (api) => Math.max(2, celulaDaApi(api) * 0.05);

/** O primeiro piso da cena (o de menor `ordem`), que é onde mora o desenho e a nota sem piso (C-06). */
export function primeiroPiso(cena) {
  return [...(cena?.pisos ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.id ?? null;
}

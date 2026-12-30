import { useEffect, useState } from "react";
import { garantirLeituraVtt } from "./nuvem-sync";

const PRAZO_MS = 2500; // o mesmo teto da leitura da abertura

/**
 * As chaves do mapa na nuvem, lidas ao ENTRAR nos Encontros (2026-12-28). No site a abertura não as lê fora dessas telas
 * (`paginaLeOMapa`), e sem isto o Encontro de outro aparelho abriria sem mapa, Duplicar perderia o mapa e Apagar iria sem a versão.
 *
 * `quer` é a tela de Encontro com o mapa ligado no grupo. Devolve true quando a tela pode aparecer: já leu, não há o que ler, ou o
 * prazo passou (sem rede o Encontro abre com o que há no aparelho). Não pendurar na lista, que o App monta no ocioso para toda conta.
 */
export function useMapaDaNuvem(quer) {
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    if (!quer || pronto) return undefined;
    let vivo = true;
    const fim = () => { if (vivo) setPronto(true); };
    const prazo = setTimeout(fim, PRAZO_MS);
    garantirLeituraVtt().then(fim, fim);
    return () => { vivo = false; clearTimeout(prazo); };
  }, [quer, pronto]);
  return !quer || pronto;
}

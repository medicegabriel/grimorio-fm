import { useEffect, useState } from "react";
import { depositoDoAparelho } from "../midia.js";

/* VTT dos Encontros, a miniatura de uma imagem do depósito deste aparelho, para a gaveta e os diálogos dela (2026-12-28). */

/* O endereço de cada miniatura vale para a página inteira: são poucas centenas de KB, e a gaveta abre e fecha muitas vezes. */
const enderecos = new Map();
const lerMiniatura = (sha) => {
  if (!enderecos.has(sha)) {
    enderecos.set(sha, depositoDoAparelho().original(sha).then((blob) => {
      if (!blob) enderecos.delete(sha); // Procurar Arquivo pode trazê-la depois
      return blob ? URL.createObjectURL(blob) : null;
    }));
  }
  return enderecos.get(sha);
};
/** O endereço da imagem do depósito: `undefined` enquanto lê, null quando este aparelho não a tem. */
export function useMiniatura(sha) {
  const [lida, setLida] = useState({ sha: null, url: undefined });
  useEffect(() => {
    if (!sha) return undefined;
    let vivo = true;
    lerMiniatura(sha).then((url) => vivo && setLida({ sha, url }));
    return () => { vivo = false; };
  }, [sha]);
  return !sha ? null : lida.sha === sha ? lida.url : undefined;
}

import { maximoDe, moverNivel, lerDado } from "../../afty/afty-niveis-dano";

export const limiteCombinacoesDoLutador = (nivel) => nivel > 0 ? Math.min(5, Math.ceil(nivel / 4)) : 0;

export function dadoBrigaEcl(nivel, tamanho) {
  const dado = nivel >= 20 ? "3d12" : nivel >= 17 ? "2d12" : nivel >= 13 ? "2d8"
    : nivel >= 9 ? "1d12" : nivel >= 5 ? "1d10" : "1d8";
  const passoTamanho = { minusculo: -1, grande: 1, enorme: 1, colossal: 2 }[tamanho] ?? 0;
  const passo = passoTamanho + Math.max(0, Math.floor((nivel - 17) / 4));
  const resultado = passo ? moverNivel(dado, passo) : null;
  return { dado: resultado?.texto ?? dado, max: resultado?.max ?? maximoDe(lerDado(dado)), fonte: "Briga" };
}

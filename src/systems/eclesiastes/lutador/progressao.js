import { maximoDe, moverNivel, lerDado } from "../../afty/afty-niveis-dano";

const LIMITES_PERFIL = {
  desarmado: [[3, 3], [7, 7], [9, 9], [11, 10], [12, 11], [13, 11]],
  combinacoes: [[3, 3], [7, 5], [9, 7], [11, 8], [12, 9], [13, 9]],
  defesa: [[2, 3], [3, 7], [5, 9], [6, 11], [7, 12], [7, 13]],
  dojo: [[3, 3], [7, 7], [9, 9], [10, 11], [11, 12], [11, 13]],
  bebado: [[3, 3], [5, 5], [7, 7], [9, 9], [10, 10], [11, 11]],
  mahou: [[3, 2], [5, 3], [7, 5], [9, 6], [10, 7], [11, 7]],
  barbaro: [[3, 2], [7, 4], [9, 6], [11, 7], [12, 8], [13, 8]],
};

const ETAPAS = [6, 10, 14, 18, 22, 26];
const metadePositiva = (valor) => Math.max(0, Math.floor(valor / 2));

export const limiteCombinacoesDoLutador = (nivel) => nivel > 0 ? Math.min(5, Math.ceil(nivel / 4)) : 0;

export function limitesDoLutadorEcl(nivel, bt, modTecnica, perfil) {
  const etapa = ETAPAS.findLastIndex((marco) => nivel >= marco);
  if (etapa < 0 || !Object.hasOwn(LIMITES_PERFIL, perfil)) return { acerto: 0, defesa: 0 };
  const geral = Math.min(3, metadePositiva(modTecnica))
    + (etapa >= 1 ? Math.min(4, metadePositiva(bt)) : 0)
    + (etapa >= 2 ? 2 : 0) + (etapa >= 3 ? 2 : 0)
    + (etapa >= 4 ? 1 : 0) + (etapa >= 5 ? 1 : 0);
  const [acerto, defesa] = LIMITES_PERFIL[perfil][etapa];
  return { acerto: Math.min(acerto, geral), defesa: Math.min(defesa, geral) };
}

export function dadoBrigaEcl(nivel, tamanho) {
  const dado = nivel >= 20 ? "3d12" : nivel >= 17 ? "2d12" : nivel >= 13 ? "2d8"
    : nivel >= 9 ? "1d12" : nivel >= 5 ? "1d10" : "1d8";
  const passo = { minusculo: -1, grande: 1, enorme: 1, colossal: 2 }[tamanho] ?? 0;
  const resultado = passo ? moverNivel(dado, passo) : null;
  return { dado: resultado?.texto ?? dado, max: resultado?.max ?? maximoDe(lerDado(dado)), fonte: "Briga" };
}

export function ajustarBonusEspecializacoesEcl(parcelas, teto, especializacaoDe) {
  const porClasse = new Map();
  for (const parcela of parcelas) {
    const esp = parcela.valor > 0 && especializacaoDe(parcela);
    if (esp) porClasse.set(esp, (porClasse.get(esp) ?? 0) + parcela.valor);
  }
  if (porClasse.has("lutador")) porClasse.set("lutador", Math.min(porClasse.get("lutador"), teto));
  return [...porClasse.values()].reduce((maior, valor) => Math.max(maior, valor), 0)
    - parcelas.reduce((total, parcela) => total + (parcela.valor > 0 && especializacaoDe(parcela) ? parcela.valor : 0), 0);
}

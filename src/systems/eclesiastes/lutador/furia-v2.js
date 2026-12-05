export const APRIMORAMENTOS_FURIA = [
  { id: "alma_de_bronze", custo: 0 },
  { id: "furia_da_savana", custo: 0 },
  { id: "furia_raivosa", custo: 0 },
  { id: "arremesso_violento", custo: 2, depende: "furia_da_savana" },
  { id: "espirito_inquebravel", custo: 0 },
  { id: "furia_bestial", custo: 2 },
  { id: "furia_elemental", custo: 0 },
  { id: "furia_fria", custo: 1, depende: "furia_raivosa" },
  { id: "sede_sanguinaria", custo: 1 },
  { id: "regeneracao_sobrenatural", custo: 0 },
  { id: "revide", custo: 0 },
  { id: "rigidez_selvagem", custo: 4 },
  { id: "furia_titanica", custo: 0 },
  { id: "furia_implacavel", custo: 0, depende: "alma_de_bronze" },
  { id: "furia_indomavel", custo: 0 },
];

export const cresceFuria = (nivel, minimo, intervalo = 4) => Math.max(0, Math.floor((nivel - minimo) / intervalo));
export const intensidadeMaximaFuria = (nivel) => 1 + cresceFuria(nivel, 2);
export const danoFixoFuria = (nivel) => 6 + 3 * cresceFuria(nivel, 2);
export const pvAlmaDeBronze = (nivel, modConstituicao) => Math.max(0, 10 + (modConstituicao ?? 0) + 5 * cresceFuria(nivel, 2));
export const curaSedeSanguinaria = (nivel) => 10 + 5 * cresceFuria(nivel, 9);
export const curaRegeneracaoSobrenatural = (nivel) => 5 + 5 * cresceFuria(nivel, 13);
export const danoIndomavel = (nivel) => 15 + 5 * cresceFuria(nivel, 17);

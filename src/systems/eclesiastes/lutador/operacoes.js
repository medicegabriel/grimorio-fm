import { COMBINACOES_LUTADOR, FONTES_CD_MAHOU } from "./combate";
import { ID_LUTADOR_ECL } from "./catalogo";

export const CONTEXTOS_LUTADOR = [
  ["finta_melhorada", "Dano após a própria Finta"],
  ["bracos_calejados", "Acrobacia para manter o equilíbrio"],
  ["sarado", "Persuasão para impressionar pelo físico"],
  ["convencido", "Resistir a medo"],
  ["determinacao_da_dor", "Manter Feitiço com Vontade"],
  ["supersticao", "Receber dano direto de Feitiço"],
  ["a_arte_da_alavanca", "Manobra por tamanho"],
  ["dominio_do_clinche", "Deslocar com alvo agarrado"],
  ["punhos_de_demolicao", "Objeto ou estrutura mundana"],
  ["punhos_da_ruina", "Objeto ou estrutura amaldiçoada"],
  ["quebrando_tudo", "Atacar com objeto improvisado"],
  ["arremesso_violento", "Arremessar em Fúria"],
  ["sede_sanguinaria", "Registrar crítico ou abate hostil"],
  ["golpe_concentrado", "Primeiro acerto desarmado do turno"],
  ["controlar_a_respiracao", "Controlar a Respiração"],
  ["seja_agua", "Mover em terreno difícil físico"],
];

export const ATAQUES_ADICIONAIS = [["golpe_relampago", 1], ["ataque_extra", 2], ["lutador_superior", 2]];
const emCombate = [
  ...ATAQUES_ADICIONAIS.map(([id]) => id), ...Object.keys(COMBINACOES_LUTADOR), ...FONTES_CD_MAHOU,
  "confluencia_marcial", "potencia_superior", "logica_alcoolica", "confianca_dos_ringues",
  "sequencia_defensiva", "ritmo_ininterrupto", "sequencia_perfeita",
];
const acoes = new Map([
  ...CONTEXTOS_LUTADOR.map(([id]) => [id, { acao: "usar", controle: "situacional", id }]),
  ...emCombate.map((id) => [id, { acao: "usar", controle: "lutador", id, combate: true }]),
  ["golpe_concentrado", { acao: "ativar", controle: "situacional", id: "golpe_concentrado" }],
  ["felicidade_engarrafada", { acao: "usar", controle: "lutador", id: "felicidade_engarrafada" }],
  ...["aquecimento", "danca_marcial"].map((id) => [id, { acao: "ativar", controle: "lutador", id, combate: true }]),
  ...["furia", "furia_raivosa", "furia_implacavel", "furia_indomavel"].map((id) => [id, { acao: "ativar", controle: "furia", id }]),
]);

export function operacaoLutador(id) {
  return id?.startsWith(ID_LUTADOR_ECL) ? acoes.get(id.slice(ID_LUTADOR_ECL.length)) : undefined;
}

import { COMBINACOES_LUTADOR, custoMaximoFuria, FONTES_CD_MAHOU, lerCombateLutador } from "./combate";
import { ID_LUTADOR_ECL } from "./catalogo";
import { bloqueioDeAcao } from "../../afty/ficha/ficha-acoes";
import { saldoParaUso, usandoEmMesa } from "../../afty/ficha/ficha-modo-mesa";
import { emCombateNaSessao, peTempTotal } from "../../afty/ficha/ficha-sessao";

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

export function operacaoLutadorAtiva(id, sessao) {
  const estado = sessao.lutadorEcl;
  switch (id) {
    case "ecl_lut_danca_marcial": return estado?.danca > 0;
    case "ecl_lut_aquecimento": return !!estado?.aquecimento;
    case "ecl_lut_golpe_concentrado": return !!estado?.golpeConcentrado;
    default: return false;
  }
}

export function bloqueioOperacaoLutador(id, sessao, derived) {
  const operacao = operacaoLutador(id);
  if (!operacao) return null;
  const { id: poder } = operacao;
  const estado = lerCombateLutador(sessao);
  const emMesa = usandoEmMesa(sessao);
  if (operacao.combate && !emCombateNaSessao(sessao)) return "Pede Em Combate";
  if (poder === "aquecimento" && !emMesa && sessao.rodada > 1) return "Pede o Primeiro Turno";
  if (["arremesso_violento", "sede_sanguinaria", "furia_raivosa", "furia_indomavel"].includes(poder)
    && !(estado.furia >= 2)) return "Requer Fúria Ativa";
  const acao = poder === "furia" ? "livre" : poder === "aquecimento" ? "completa"
    : ["danca_marcial", "golpe_concentrado", "controlar_a_respiracao", "felicidade_engarrafada"].includes(poder) ? "movimento" : null;
  const acaoBloqueada = acao && bloqueioDeAcao(sessao, derived, acao, { id });
  if (acaoBloqueada) return acaoBloqueada;
  const peFuria = Math.min(custoMaximoFuria(derived), Math.max(2, Number(estado.configFuria?.pe) || 2));
  const custo = poder === "furia" ? peFuria + (estado.configFuria?.bronzePersistente
    && derived.habilidades.efetivas.includes(ID_LUTADOR_ECL + "furia_implacavel") ? 2 : 0)
    : COMBINACOES_LUTADOR[poder] ?? ATAQUES_ADICIONAIS.find(([chave]) => chave === poder)?.[1]
      ?? (["danca_marcial", "golpe_concentrado"].includes(poder) ? 2 : 0);
  return saldoParaUso(sessao, (sessao.peAtual ?? 0) + peTempTotal(sessao)) < custo ? "PE Insuficiente" : null;
}

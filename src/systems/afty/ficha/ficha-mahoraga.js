import { girarAdaptacao } from "../afty-adaptacao";
import { FORCAR_GIRO } from "../../eclesiastes/mahoraga";
import { bloqueioDeUso, usa } from "./ficha-uso";
import { registraConjuracaoEcl, registraRolagem } from "./ficha-sessao";

const FEITICO = {
  id: FORCAR_GIRO.id, nome: FORCAR_GIRO.nome, acao: FORCAR_GIRO.acao,
  custo: { pe: FORCAR_GIRO.pe }, cobranca: "confirmada", energia: { feiticoEcl: true },
  recarga: { rodadas: FORCAR_GIRO.recarga },
};
const pedidoDeAcao = { registraAcao: true };

function acesso(sessao, derived) {
  const chave = derived?.mahoraga?.chave;
  if (!chave || !derived.adaptacoes?.some((c) => c.chave === chave)) return "Forçar Giro Indisponível";
  if (derived.nd < FORCAR_GIRO.nd) return `Requer ND ${FORCAR_GIRO.nd}`;
  if (derived.semEnergia) return "Feitiço Indisponível";
  if (derived.exaustaoTecnica) return derived.exaustaoTecnica.motivo;
  if (sessao.estagiosMahoraga?.aguardaTurno) return "Aguarda Despertar";
  if (sessao.adaptacoes?.[chave]?.primeiraRodada == null) return "Inicie a Roda";
  return null;
}

export function bloqueioForcarGiro(sessao, derived) {
  return acesso(sessao, derived) ?? bloqueioDeUso(sessao, derived, FEITICO, pedidoDeAcao);
}

export function usaForcarGiro(sessao, derived, opId) {
  const erro = acesso(sessao, derived);
  if (erro) return { sessao, aplicado: false, erro };
  const uso = usa(sessao, derived, FEITICO, { ...pedidoDeAcao, opId });
  if (!uso.aplicado) return uso;
  const girou = girarAdaptacao(uso.sessao, derived, derived.mahoraga.chave);
  return { ...uso, sessao: registraRolagem(registraConjuracaoEcl(girou, FORCAR_GIRO.id), {
    id: `${opId}:giro`, ts: Date.now(), tipo: "info", rotulo: FORCAR_GIRO.nome,
    detalhe: `Giro ${girou.adaptacoes[derived.mahoraga.chave].giros}`,
  }) };
}

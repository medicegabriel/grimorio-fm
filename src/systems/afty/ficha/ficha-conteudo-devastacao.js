// Livro p.76. Pilha por alvo vinculada a uma ativação própria no Encontro.
import { jaAplicada } from "./ficha-uso-estado";
import { bonusAcertoSituacionalCombatente, pilhaDevastacaoCombatente } from "../../eclesiastes/combatente/alvos";
import { combateCombatente, temPoderCombatente } from "../../eclesiastes/combatente/combate";
import { idCombatenteEcl } from "../../eclesiastes/combatente/catalogo";
import { posturaAtivaConteudo } from "./ficha-conteudo-posturas";

export function ativacaoDevastacao(sessao) {
  const estado = combateCombatente(sessao);
  if (estado.posturas?.includes(idCombatenteEcl("c133")) && estado.devastacaoAtivacao && sessao.rodada > 0) {
    return estado.devastacaoAtivacao;
  }
  const c = sessao?.combate;
  if (!c?.ativo || (c.postura !== "devastacao" && c.postura2 !== "devastacao")) return null;
  const id = sessao.uso?.ativos?.cmb_assumir_postura?.parametros?.operacaoId;
  return typeof id === "string" && id ? id : null;
}

export function devastacaoContra(sessao, derived, ataque, alvoId, linha = null) {
  const ativacaoId = ativacaoDevastacao(sessao);
  if (!ativacaoId || !alvoId || ataque?.contextoTurno?.devastacao !== ativacaoId) return null;
  const estado = combateCombatente(sessao);
  const ecl = ativacaoId === estado.devastacaoAtivacao && temPoderCombatente(derived, "c133")
    && !derived.habilidades.combatenteEcl?.incapacitado;
  if (!ecl && !posturaAtivaConteudo(sessao, derived, "devastacao")) return null;
  const anterior = sessao.log.find((r) => r.devastacao?.ativacaoId === ativacaoId && r.ataqueId
    && jaAplicada(sessao, "ataque-confirmado:" + r.ataqueId));
  const contagem = anterior?.ataque?.alvo?.id === alvoId ? anterior.devastacao.pilha : 0;
  if (ecl) {
    const resultado = pilhaDevastacaoCombatente(contagem, derived.habilidades.combatenteEcl.faixas.T);
    const acerto = bonusAcertoSituacionalCombatente(linha?.acertoCombatente, resultado.acerto ? [{
      origem: idCombatenteEcl("c133"), classe: "combatente", faixaCombatente: "T", valor: resultado.acerto,
    }] : []);
    return { ...resultado, ativacaoId, acerto };
  }
  const teto = Math.max(0, Math.trunc(derived.maestria));
  const pilha = Math.min(teto, Math.max(0, Math.trunc(Number(contagem) || 0)));
  return { ativacaoId, pilha, teto, acerto: pilha, ignoraRD: 2 * pilha };
}

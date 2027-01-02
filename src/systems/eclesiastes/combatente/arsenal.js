import { alteraPreparo, emCombateNaSessao, preparoDe, preparoTempDe } from "../../afty/ficha/ficha-sessao";
import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { combateCombatente, temPoderCombatente } from "./combate";

export function situacaoArremessosPotentes(sessao, derived) {
  const estado = combateCombatente(sessao);
  if (!emCombateNaSessao(sessao) || !temPoderCombatente(derived, "c052")) return null;
  const nivel = derived.habilidades.combatenteEcl.nivel;
  return {
    maximo: Math.floor(derived.maestria / 2),
    ignoraRD: 5 + 2 * Math.floor(Math.max(0, nivel - 2) / 4),
    anterior: estado.arremessosPotentes?.rodada === sessao.rodada ? estado.arremessosPotentes : null,
    disponivel: !estado.atacou && estado.arremessosPotentes?.rodada !== sessao.rodada,
  };
}

export function preparaArremessosPotentes(sessao, derived, armas, confirmouInicio) {
  const situacao = situacaoArremessosPotentes(sessao, derived);
  const ids = [...new Set(armas)];
  const validas = new Set(derived.dano?.entradas?.filter((linha) => linha.fonte === "arma").map((linha) => linha.id));
  const custo = ids.length + 1;
  if (!confirmouInicio || !situacao?.disponivel || !ids.length || ids.length > situacao.maximo
    || ids.some((id) => !validas.has(id))
    || preparoDe(sessao, derived.pontosPreparo) + preparoTempDe(sessao) < custo) return sessao;
  const paga = alteraPreparo(sessao, -custo, derived.pontosPreparo);
  return { ...paga, combatenteEcl: {
    ...combateCombatente(paga), arremessosPotentes: { rodada: sessao.rodada, ids, ignoraRD: situacao.ignoraRD },
  } };
}

export function rdArremessosPotentes(sessao, derived, arma) {
  const registro = situacaoArremessosPotentes(sessao, derived)?.anterior;
  return registro?.ids.includes(arma.id) ? registro.ignoraRD : 0;
}

export function registraTrocaArsenal(sessao, derived, arma) {
  const estado = combateCombatente(sessao);
  const anterior = estado.ultimoAtaqueArsenal;
  const ciclagem = temPoderCombatente(derived, "c125");
  if (!emCombateNaSessao(sessao) || !temPoderCombatente(derived, "c034") || !arma.grupo || !anterior
    || arma.fonte !== "arma" || anterior.grupo === arma.grupo || anterior.rodada + 1 < sessao.rodada
    || estado.trocaArsenal?.evento === anterior.evento) return sessao;
  const uso = ciclagem ? { sessao } : gastaAcao(sessao, derived, "livre", { id: "ecl_cmb_c034" });
  if (uso.erro) return sessao;
  return { ...uso.sessao, combatenteEcl: { ...estado, trocaArsenal: {
    id: arma.id, evento: anterior.evento, rodada: sessao.rodada, ciclagem,
  } } };
}

export function bonusTrocaArsenal(sessao, derived, arma) {
  const troca = combateCombatente(sessao).trocaArsenal;
  if (!troca || troca.id !== arma.id || troca.rodada + 1 < sessao.rodada || !temPoderCombatente(derived, "c034")) return null;
  const faces = Number(arma.dado?.slice(1)) || arma.gruposDano?.find((g) => g.dados > 0)?.faces;
  const faixaT = derived.habilidades.combatenteEcl.faixas?.T ?? 0;
  return {
    acerto: troca.ciclagem && troca.rodada === sessao.rodada && temPoderCombatente(derived, "c125") ? faixaT : 0,
    grupos: faces ? [{ nome: "Arsenal Cíclico", dados: 1, faces, momento: "durante", multiplica: true }] : [],
  };
}

export function registraAtaqueArsenal(sessao, derived, arma, resultado) {
  if (!resultado?.id || !arma.grupo || arma.fonte !== "arma" || !temPoderCombatente(derived, "c034")) return sessao;
  const estado = combateCombatente(sessao);
  return { ...sessao, combatenteEcl: { ...estado,
    ultimoAtaqueArsenal: { grupo: arma.grupo, rodada: sessao.rodada, evento: resultado.id },
    ...(estado.trocaArsenal?.ciclagem ? { trocaArsenal: { ...estado.trocaArsenal, ciclagem: false } } : {}),
  } };
}

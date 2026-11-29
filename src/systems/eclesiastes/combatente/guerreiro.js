import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { emCombateNaSessao, gastaPe, peTempTotal, situacaoDaTecnicaMaxima, usaTecnicaMaxima } from "../../afty/ficha/ficha-sessao";
import { pedidoAcertoDeFeitico, pedidoFeitico } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { travaDoFeitico } from "../../afty/ficha/abas-g2/rolagem-g2";
import { combateCombatente, temPoderCombatente } from "./combate";

export const fontesConjuracaoCombatente = {
  ataque: { nome: "Ataque Amaldiçoado", ref: "c192" },
  preparacao: { nome: "Preparação Veloz", ref: "c173" },
};

export function podeConjurarComoGuerreiro(sessao, derived, origem) {
  const fonte = fontesConjuracaoCombatente[origem];
  if (!fonte || !emCombateNaSessao(sessao) || !temPoderCombatente(derived, fonte.ref)) return false;
  const estado = combateCombatente(sessao);
  return origem === "ataque"
    ? estado.ataqueAmaldicoado?.fase === "acertou" && !!estado.ataqueAmaldicoado.alvo
    : sessao.rodada === 1 && !estado.usouPreparacao;
}

export function feiticosDeGuerreiroAmaldicoado(feiticos, origem) {
  return feiticos.filter((f) => {
    if (f.nivel == null || !Number.isFinite(f.custoPE) || f.custoPE < 0
      || f.bloqueiosDeConjuracao?.length || travaDoFeitico(f, f, 0)) return false;
    const propriedade = (id) => f.propriedades?.find((p) => p.id === id)?.valor ?? "";
    const pessoal = f.alcanceProprio ?? /^(pessoal|próprio|você)$/i.test(propriedade("alcance"));
    if (origem === "preparacao") return pessoal;
    if (origem !== "ataque" || pessoal) return false;
    return f.conjuracaoId
      ? ["comum", "movimento"].includes(f.conjuracaoId)
      : /^(ação comum|ação de movimento|movimento)$/i.test(propriedade("conjuracao"));
  });
}

export function preparaConjuracaoGuerreiro(sessao, derived, origem, feiticoId) {
  if (!podeConjurarComoGuerreiro(sessao, derived, origem)) return { erro: "Conjuração indisponível" };
  const f = feiticosDeGuerreiroAmaldicoado(derived.feiticos?.lista ?? [], origem).find((x) => x.id === feiticoId);
  if (!f) return { erro: "Escolha um Feitiço elegível" };
  if (sessao.peAtual + peTempTotal(sessao) < f.custoPE) return { erro: "PE insuficiente" };
  const tm = situacaoDaTecnicaMaxima(sessao, f);
  if (tm && !tm.disponivel) return { erro: tm.motivo };
  const acao = gastaAcao(sessao, derived, "livre", { id: "ecl-cmb-conjuracao-" + origem });
  if (acao.erro) return { erro: acao.erro };

  const estado = combateCombatente(sessao);
  const alvo = origem === "ataque" ? estado.ataqueAmaldicoado.alvo : null;
  const alvoId = origem === "ataque" ? estado.ataqueAmaldicoado.alvoId ?? null : null;
  const registro = { feiticoId: f.id, alvo, alvoId, rodada: sessao.rodada, rolagens: {} };
  const pago = tm ? usaTecnicaMaxima(acao.sessao, f) : gastaPe(acao.sessao, f.custoPE);
  return { sessao: {
    ...pago,
    combatenteEcl: {
      ...estado,
      ...(origem === "ataque" ? { ataqueAmaldicoado: { ...estado.ataqueAmaldicoado, fase: "resolvido" } } : { usouPreparacao: true }),
      ...(temPoderCombatente(derived, "c135") ? { fogoAco: { nivel: f.nivel, expira: sessao.rodada + 1 } } : {}),
      conjuracoes: { ...estado.conjuracoes, [origem]: registro },
    },
  } };
}

export function rolagensConjuracaoGuerreiro(sessao, derived, origem) {
  const registro = combateCombatente(sessao).conjuracoes?.[origem];
  if (!registro || registro.rodada !== sessao.rodada) return null;
  const f = derived.feiticos?.lista?.find((x) => x.id === registro.feiticoId);
  if (!f) return null;
  const detalheAlvo = registro.alvo ? "Alvo: " + registro.alvo : "Alcance próprio";
  const rolagens = f.rolagens ?? [];
  const comAlvo = (pedido) => ({
    ...pedido,
    detalhe: [pedido.detalhe, detalheAlvo].filter(Boolean).join(" · "),
  });
  return { registro, f, rolagens: [
    ...(f.acertoFeitico ? [{ id: "acerto", nome: "Acerto", pedido: comAlvo(pedidoAcertoDeFeitico(f)) }] : []),
    ...rolagens.flatMap((r, i) => /^Liberação Máxima/i.test(r.rotulo) ? [] : [{
      id: String(i), nome: r.rotulo || "Rolar efeito",
      pedido: comAlvo(pedidoFeitico(f, r, i, rolagens.length)),
    }]),
  ] };
}

export function marcaRolagemConjuracaoGuerreiro(sessao, origem, feiticoId, chave, rolagemId) {
  const estado = combateCombatente(sessao);
  const registro = estado.conjuracoes?.[origem];
  if (!registro || registro.rodada !== sessao.rodada || registro.feiticoId !== feiticoId
    || registro.rolagens?.[chave] || !rolagemId) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, conjuracoes: { ...estado.conjuracoes,
    [origem]: { ...registro, rolagens: { ...registro.rolagens, [chave]: rolagemId } },
  } } };
}

export function preparaApararTecnica(sessao, derived, arma, { cd, tr, fonte }) {
  if (!emCombateNaSessao(sessao) || !temPoderCombatente(derived, "c174") || !arma
    || combateCombatente(sessao).aparouTecnica) return { erro: "Aparar Técnica indisponível" };
  const inimigo = fonte?.trim();
  if (!inimigo || !Number.isInteger(cd) || cd <= 0 || !Number.isInteger(tr) || tr >= cd) {
    return { erro: "Informe a fonte, a CD e o resultado do TR que falhou" };
  }
  if (sessao.peAtual + peTempTotal(sessao) < 2) return { erro: "PE insuficiente" };
  const acao = gastaAcao(sessao, derived, "reacao", { id: "ecl-cmb-aparar" });
  if (acao.erro) return { erro: acao.erro };
  return {
    sessao: gastaPe(acao.sessao, 2),
    pedido: {
      tipo: "teste", bonus: arma.acerto, dados: arma.acertoDados, tipoTeste: "resistencia", cd, rotulo: "Aparar Técnica",
      detalhe: inimigo + " · TR original " + tr,
    },
    fonte: inimigo,
  };
}

export function resultadoApararTecnica(total, cd) {
  if (total >= cd + 10) return "refletiu";
  return total >= cd ? "resistiu" : "falhou";
}

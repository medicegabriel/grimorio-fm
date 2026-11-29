import { resolveAtaque, resolveTR, EFEITOS_DE_TR } from "../../afty/ficha/ficha-ataque";
import { aplicaDanoRecebido } from "../../afty/ficha/ficha-dano-recebido";
import { aplicarEfeitoEmAliado } from "../../afty/ficha/efeito-em-aliado";
import { rolarTeste } from "../../afty/ficha/ficha-rolagem";
import { registraRolagem } from "../../afty/ficha/ficha-sessao";
import { combateCombatente, temPoderCombatente } from "./combate";
import { preparaApararTecnica, resultadoApararTecnica } from "./guerreiro";

function lerEfeito(sessao, derived, origem, indice) {
  const registro = combateCombatente(sessao).conjuracoes?.[origem];
  if (!registro || registro.rodada !== sessao.rodada || registro.aplicadas?.[indice]) return null;
  const f = derived.feiticos?.lista?.find((linha) => linha.id === registro.feiticoId);
  const metadados = f?.resolucaoGuerreiro;
  const linha = f?.rolagens?.[Number(indice)];
  const id = registro.rolagens?.[indice];
  if (!linha || !id || !metadados || linha.continuacao || linha.tom !== metadados.tom
    || /^Liberação Máxima/i.test(linha.rotulo)) return null;
  const r = sessao.log?.find((x) => x.id === id && x.tipo === "dano" && x.tom === linha.tom);
  return r ? { registro, f, metadados, r } : null;
}

export function podeAplicarEfeitoGuerreiro(sessao, derived, origem, indice) {
  const dados = lerEfeito(sessao, derived, origem, indice);
  return !!dados && (origem === "ataque" ? !!dados.registro.alvoId : dados.metadados.tom === "cura");
}

function marcaAplicado(sessao, origem, indice, dados, detalhe) {
  const estado = combateCombatente(sessao);
  return registraRolagem({ ...sessao, combatenteEcl: { ...estado, conjuracoes: { ...estado.conjuracoes,
    [origem]: { ...dados.registro, aplicadas: { ...dados.registro.aplicadas, [indice]: detalhe } },
  } } }, {
    id: "ecl-guerreiro:" + dados.r.id, ts: Date.now(), tipo: "info",
    rotulo: dados.f.nome, detalhe, contextoConteudo: { alvoId: dados.registro.alvoId, feiticoId: dados.f.id },
  });
}

function aplicarCuraDoFeitico(sessao, derived, dados) {
  return aplicarEfeitoEmAliado(sessao, derived, dados.metadados.curaTemporaria
    ? { tipo: "pvTemporario", fonte: dados.f.id, valor: dados.r.total }
    : { tipo: "cura", valor: dados.r.total, externa: !!dados.registro.alvoId });
}

export function aplicaEfeitoProprioGuerreiro(sessao, derived, indice) {
  const dados = lerEfeito(sessao, derived, "preparacao", indice);
  if (!dados || dados.metadados.tom !== "cura") return { sessao, aplicado: false, erro: "Cura indisponível" };
  if (sessao.vital?.estado === "morto") return { sessao, aplicado: false, erro: "Corpo morto" };
  return { sessao: marcaAplicado(aplicarCuraDoFeitico(sessao, derived, dados), "preparacao", indice, dados, "Efeito aplicado em si"),
    aplicado: true };
}

function preparaResistencia(da, meta, rng) {
  const teste = da.testes?.resistencias?.find((r) => r.value === meta.resistenciaId);
  if (!teste || !Number.isFinite(meta.cd)) return { erro: "TR ou CD do Feitiço indisponível" };
  const rolagem = rolarTeste({
    rotulo: teste.nome ?? teste.label ?? "Teste de Resistência", tipoTeste: "resistencia",
    resistenciaId: meta.resistenciaId, bonus: teste.bonus, dados: teste.dadosExtras,
    margem: teste.margemCritico, cd: meta.cd, modo: meta.desvantagemTR ? "desvantagem" : "normal",
  }, rng);
  return { rolagem, tr: resolveTR({ cd: meta.cd, rolagem }) };
}

export function aplicaEfeitoGuerreiroComAlvo(sessao, derived, alvo, da, entrada = {}) {
  const recusa = (erro) => ({ sessao, aplicado: false, erro });
  const { indice, alvoId, emAlcance, efeitoTR, aparar, nomeOrigem, rng, cobertura, camuflagem, camuflagemD10, desempate } = entrada;
  const dados = lerEfeito(sessao, derived, "ataque", indice);
  if (!dados || !alvoId || dados.registro.alvoId !== alvoId || emAlcance !== true) return recusa("Confirme o alvo vinculado e o alcance");
  if (alvo.vital?.estado === "morto") return recusa("Alvo morto");
  if (dados.metadados.tom === "cura") return {
    aplicado: true,
    sessao: marcaAplicado(sessao, "ataque", indice, dados, "Cura aplicada em " + dados.registro.alvo),
    sessaoAlvo: aplicarCuraDoFeitico(alvo, da, dados),
  };

  const meta = dados.metadados;
  let alvoFinal = alvo;
  let tr = null;
  let desfecho = null;
  let acertou = true;
  const opId = "ecl-guerreiro:dano:" + dados.r.id;
  if (meta.ataque) {
    const acerto = sessao.log?.find((r) => r.id === dados.registro.rolagens.acerto);
    const r = resolveAtaque({ rolagem: acerto, categoria: "amaldicoado", alvo: { defesa: da.defesa, cobertura, camuflagem },
      margem: acerto?.margemCritico, camuflagemD10 });
    if (!r.ok || r.acertou == null) return recusa(r.erro ?? "Falta resolver o acerto do Feitiço");
    acertou = r.acertou;
    if (acertou && !!dados.r.critico !== !!r.critico) return recusa("Role o dano no modo do acerto do Feitiço");
  } else if (meta.resistenciaId) {
    if (!EFEITOS_DE_TR.includes(efeitoTR)) return recusa("Informe o efeito de um sucesso no TR");
    const teste = preparaResistencia(da, meta, rng);
    if (teste.erro || !teste.tr.ok) return recusa(teste.erro ?? teste.tr.erro);
    alvoFinal = registraRolagem(alvo, teste.rolagem);
    tr = { ...teste.tr, resistenciaId: meta.resistenciaId, efeito: efeitoTR };
    if (aparar && tr.resultado === "falha" && temPoderCombatente(da, "c174")) {
      const arma = (da.dano?.entradas ?? []).filter((a) => Number.isFinite(a.acerto))
        .reduce((melhor, a) => !melhor || a.acerto > melhor.acerto ? a : melhor, null);
      const preparada = preparaApararTecnica(alvoFinal, da, arma, { cd: meta.cd, tr: tr.total, fonte: nomeOrigem });
      if (!preparada.erro) {
        const nova = rolarTeste(preparada.pedido, rng);
        desfecho = resultadoApararTecnica(nova.total, meta.cd);
        alvoFinal = registraRolagem({ ...preparada.sessao, combatenteEcl: {
          ...combateCombatente(preparada.sessao), aparouTecnica: { resultado: desfecho, total: nova.total, cd: meta.cd, fonte: preparada.fonte },
        } }, nova);
        tr = { ...tr, resultado: desfecho === "falhou" ? "falha" : "sucesso" };
      }
    }
  }

  if (!acertou) return { aplicado: true, sessao: marcaAplicado(sessao, "ataque", indice, dados, "Feitiço errou"),
    sessaoAlvo: alvoFinal };
  const entradaDano = { fonte: "feitico", tipo: meta.tipoDano, total: dados.r.total, ataqueId: opId, desempate };
  if (desfecho === "refletiu") {
    const retorno = aplicaDanoRecebido(sessao, derived, entradaDano, { opId });
    if (!retorno.aplicado) return recusa(retorno.erro ?? "Reflexo indisponível");
    return { aplicado: true, sessao: marcaAplicado(retorno.sessao, "ataque", indice, dados, "Refletido contra a fonte"),
      sessaoAlvo: alvoFinal };
  }
  const dano = aplicaDanoRecebido(alvoFinal, da, { ...entradaDano, tr }, { opId });
  if (!dano.aplicado) return recusa(dano.erro ?? "Dano indisponível");
  return {
    aplicado: true, sessao: marcaAplicado(sessao, "ataque", indice, dados, "Dano em " + dados.registro.alvo + " · " + dano.calculo.final),
    sessaoAlvo: dano.sessao,
  };
}

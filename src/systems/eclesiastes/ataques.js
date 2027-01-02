import { CUSTO_ATAQUE_EXTRA_ECL, ID_TALENTO_ATAQUE_EXTRA_ECL } from "./pacotes-nativos";
import { combateCombatente, danoDuelo, registraAtaqueDevastacao, situacaoDevastacao, temPoderCombatente } from "./combatente/combate";
import { confirmaGolpePessoal, consomeDanoGolpePessoal, desferirGolpePessoal } from "./combatente/golpe-pessoal";
import { ID_LUTADOR_ECL } from "./lutador/catalogo";
import { aprimoramentoFuriaAtivo, lerCombateLutador } from "./lutador/combate";
import { bloqueioDeAcao, gastaAcao } from "../afty/ficha/ficha-acoes";
import { saldoParaUso } from "../afty/ficha/ficha-modo-mesa";
import { alteraPreparo, emCombateNaSessao, fontesPeElegiveis, gastaPe, peTempTotal } from "../afty/ficha/ficha-sessao";
import { pedidoDano } from "../afty/ficha/abas-g2/rolagens-acoes";
import { CUSTO_GOLPE_RELAMPAGO_ECL, OPCOES_CONCENTRACAO, consomeSurtoEcl, gruposConcentradosEcl,
  gruposFioDoVazioEcl, preparaConcentracaoEcl, temGolpeRelampagoEcl } from "./concentracao";
import { consomeCargaAmaldicoada, grupoCargaAmaldicoada, pagaDisparoPistoleiro, planejaDisparoPistoleiro,
  situacaoCargaAmaldicoada } from "./combatente/pistoleiro";
import { grupoMultiplicavel, multiplicadorCriticoDoGrupo } from "../afty/afty-dano";
import { bonusTrocaArsenal, rdArremessosPotentes, registraAtaqueArsenal } from "./combatente/arsenal";
import { dadosEscaramucador, registraCriticoBucaneiro } from "./combatente/bucaneiro";

export { CUSTO_GOLPE_RELAMPAGO_ECL, temGolpeRelampagoEcl };
export const CUSTO_REVIDE_ECL = 2;

export const ataqueCorpoACorpoEcl = (linha) => linha?.id === "basico" || linha?.escoposDano?.includes("atq:corpo");

export function executaRevideEcl(sessao, derived, linha, confirmouGatilho) {
  const estado = lerCombateLutador(sessao);
  const id = ID_LUTADOR_ECL + "revide";
  if (!confirmouGatilho || !ataqueCorpoACorpoEcl(linha) || !emCombateNaSessao(sessao) || !derived.eclesiastes
    || !aprimoramentoFuriaAtivo(estado, "revide") || estado.revideRodada === sessao.rodada
    || !derived.habilidades?.efetivas?.includes(id) || derived.habilidades.inacessiveis?.includes(id)) return sessao;
  if (saldoParaUso(sessao, sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) })) < CUSTO_REVIDE_ECL) return sessao;
  const reacao = gastaAcao(sessao, derived, "reacao", { id });
  if (reacao.erro) return sessao;
  return { ...gastaPe(reacao.sessao, CUSTO_REVIDE_ECL), lutadorEcl: { ...estado, revideRodada: sessao.rodada, manteveFuria: true } };
}

export function podeAtaqueExtraEcl(derived) {
  const talentos = derived?.talentos;
  return Boolean(derived?.eclesiastes && talentos?.escolhidas?.includes(ID_TALENTO_ATAQUE_EXTRA_ECL)
    && !talentos.inacessiveis?.includes(ID_TALENTO_ATAQUE_EXTRA_ECL));
}

export function executaAtaqueEcl(sessao, derived, linha, tipo = "atacar", { acaoPaga = false } = {}) {
  if (!linha || !emCombateNaSessao(sessao) || !derived.eclesiastes) return sessao;
  const estado = combateCombatente(sessao);
  if (estado.disparoUnico || estado.fioDoVazio) return sessao;
  const precedente = estado.acaoAtacar;
  const desarmado = linha.id === "basico";
  if (tipo === "atacar") {
    const acao = acaoPaga ? { sessao } : gastaAcao(sessao, derived, "comum");
    if (acao.erro) return sessao;
    return { ...acao.sessao, combatenteEcl: { ...estado, atacou: true, acaoAtacar: { desarmado } } };
  }
  if (!precedente || precedente[tipo]) return sessao;
  if (tipo === "blindada") {
    if (!desarmado || !estado.posturas?.includes("ecl_cmb_c128") || !temPoderCombatente(derived, "c128")
      || !derived.habilidades.combatenteEcl?.armaduraPesada) return sessao;
    return { ...sessao, combatenteEcl: { ...estado, atacou: true, acaoAtacar: { ...precedente, blindada: true } } };
  }
  if (tipo === "extra" ? !podeAtaqueExtraEcl(derived)
    : tipo !== "relampago" || !temGolpeRelampagoEcl(derived) || !precedente.desarmado || !desarmado) return sessao;
  const custo = tipo === "extra" ? CUSTO_ATAQUE_EXTRA_ECL : CUSTO_GOLPE_RELAMPAGO_ECL;
  if (saldoParaUso(sessao, sessao.peAtual + peTempTotal({ peTempFontes: fontesPeElegiveis(sessao) })) < custo) return sessao;
  return {
    ...gastaPe(sessao, custo),
    combatenteEcl: { ...estado, atacou: true, acaoAtacar: { ...precedente, [tipo]: true } },
  };
}

export function danoPendenteEcl(sessao, armaId) {
  const estado = combateCombatente(sessao);
  const golpe = estado.golpeEmCurso;
  return {
    duelo: estado.duelosPendentes?.[armaId] ?? null,
    golpe: golpe?.armaId === armaId && !golpe.danoRolado && golpe.acertou !== false ? golpe : null,
    ...(estado.ataqueEspecial?.armaId === armaId ? { especial: estado.ataqueEspecial } : {}),
  };
}

function realizaAtaqueEspecialEcl(sessao, derived, arma, { tipo, duelo, golpe, reforcar, alvo, plano, alcanceCurto }, resultado) {
  const estado = combateCombatente(sessao);
  if (estado.ataqueEspecial || estado.disparoUnico || (duelo && duelo !== estado.duelo)) return sessao;
  const fio = tipo === "fioDoVazio" ? estado.fioDoVazio : null;
  if (fio && bloqueioDeAcao(sessao, derived, "livre", { id: "fio-do-vazio" })) return sessao;
  const preparo = fio ? null : preparaConcentracaoEcl(sessao, derived, tipo, podeAtaqueExtraEcl(derived), arma);
  if (!fio && !preparo) return sessao;
  const acao = fio || golpe?.propriedades.lento ? { sessao } : gastaAcao(sessao, derived, "comum");
  if (acao.erro) return sessao;
  const desferiu = golpe ? desferirGolpePessoal(acao.sessao, derived, arma, { reforcar, acaoPaga: !!fio }) : acao.sessao;
  if (golpe && desferiu === acao.sessao) return sessao;
  let paga = preparo?.surto ? consomeSurtoEcl(desferiu, preparo.surto) : desferiu;
  if (preparo) paga = gastaPe(paga, preparo.custo);
  if (!duelo && estado.duelo) paga = alteraPreparo(paga, -1, derived.pontosPreparo);
  const acertou = resultado?.sucesso !== false;
  if (golpe && resultado) paga = confirmaGolpePessoal(paga, acertou, !!resultado.critico);
  const grupos = fio ? gruposFioDoVazioEcl(arma, fio)
    : gruposConcentradosEcl(arma, preparo.ataques, duelo ? danoDuelo(duelo.pe) : 0,
      temPoderCombatente(derived, "concentracao_potente"));
  const carga = situacaoCargaAmaldicoada(sessao, derived, arma);
  if (carga?.cargas) paga = consomeCargaAmaldicoada(paga, arma);
  const devastacao = situacaoDevastacao(sessao, derived, alvo);
  paga = registraAtaqueDevastacao(paga, devastacao, resultado?.sucesso);
  return { ...paga, combatenteEcl: {
    ...combateCombatente(paga), atacou: true,
    ...(fio ? { fioDoVazio: null, disparoUnico: true, acaoAtacar: null }
      : { acaoAtacar: { desarmado: arma.id === "basico", extra: !!preparo.escolha.extra, relampago: !!preparo.escolha.relampago } }),
    ataqueEspecial: acertou ? {
      armaId: arma.id, nome: fio ? fio.nome : "Ataque Concentrado",
      grupos: [...grupos, ...plano.extras,
        ...dadosEscaramucador(sessao, derived, arma, alcanceCurto)],
      critico: !!resultado?.critico, base: arma.gruposDano, impacto: plano.impacto, horizonte: plano.horizonte,
      ignoraRD: (devastacao?.ignoraRD ?? 0) + rdArremessosPotentes(sessao, derived, arma) + (plano.ignoraRD ?? 0),
    } : null,
    ...(acertou && duelo ? { duelosPendentes: { ...estado.duelosPendentes, [arma.id]: duelo } } : {}),
  } };
}

export function realizaAtaqueDaLinhaEcl(sessao, derived, arma, selecao = {}, resultado) {
  const disparo = planejaDisparoPistoleiro(sessao, derived, arma, selecao.disparo);
  if (!disparo) return sessao;
  const arsenal = bonusTrocaArsenal(sessao, derived, disparo.arma);
  const carga = situacaoCargaAmaldicoada(sessao, derived, arma);
  const plano = { ...disparo, extras: [...grupoCargaAmaldicoada(arma, carga?.cargas), ...disparo.extras, ...(arsenal?.grupos ?? [])] };
  const paga = pagaDisparoPistoleiro(sessao, derived, arma, plano);
  const atacou = resolveAtaqueDaLinhaEcl(paga, derived, plano.arma, { ...selecao, plano }, resultado);
  if (atacou === paga) return sessao;
  const resolve = registraAtaqueArsenal(registraCriticoBucaneiro(atacou, derived, resultado, selecao.hostil), derived, arma, resultado);
  const golpe = combateCombatente(resolve).golpeEmCurso;
  if (!selecao.golpe || !plano.impacto || !golpe) return resolve;
  return { ...resolve, combatenteEcl: { ...combateCombatente(resolve), golpeEmCurso: { ...golpe, impacto: plano.impacto } } };
}

function resolveAtaqueDaLinhaEcl(sessao, derived, arma, { tipo = "atacar", duelo = null, golpe = null,
  reforcar = false, alvo = "", plano, alcanceCurto = false }, resultado) {
  const estado = combateCombatente(sessao);
  const pendente = danoPendenteEcl(sessao, arma.id);
  if (!emCombateNaSessao(sessao) || estado.disparoUnico || estado.ataqueEspecial || pendente.duelo || pendente.golpe
    || (duelo && duelo !== estado.duelo) || (golpe && golpe !== estado.golpePessoal)) return sessao;
  if (estado.fioDoVazio && (estado.fioDoVazio.armaId !== arma.id || tipo !== "fioDoVazio")) return sessao;
  if (tipo === "fioDoVazio" || Object.hasOwn(OPCOES_CONCENTRACAO, tipo)) {
    return realizaAtaqueEspecialEcl(sessao, derived, arma, { tipo, duelo, golpe, reforcar, alvo, plano, alcanceCurto }, resultado);
  }
  const lentezaPaga = tipo === "atacar" && golpe?.propriedades.lento;
  let proxima = lentezaPaga ? desferirGolpePessoal(sessao, derived, arma, { reforcar }) : sessao;
  if (lentezaPaga && proxima === sessao) return sessao;
  const atacou = executaAtaqueEcl(proxima, derived, arma, tipo, { acaoPaga: lentezaPaga });
  if (atacou === proxima) return sessao;
  proxima = golpe && !lentezaPaga ? desferirGolpePessoal(atacou, derived, arma, { reforcar }) : atacou;
  if (golpe && !lentezaPaga && proxima === atacou) return sessao;
  const carga = situacaoCargaAmaldicoada(sessao, derived, arma);
  if (carga?.cargas) proxima = consomeCargaAmaldicoada(proxima, arma);
  const devastacao = situacaoDevastacao(sessao, derived, alvo);
  proxima = registraAtaqueDevastacao(proxima, devastacao, resultado?.sucesso);
  if ((carga?.cargas || resultado?.criticoPorDefesa) && resultado?.sucesso !== false) proxima = {
    ...proxima, combatenteEcl: { ...combateCombatente(proxima), ataqueEspecial: {
      armaId: arma.id, nome: carga?.cargas ? "Carga Amaldiçoada" : null, critico: !!resultado?.critico,
      ignoraRD: (devastacao?.ignoraRD ?? 0) + rdArremessosPotentes(sessao, derived, arma) + (plano.ignoraRD ?? 0),
      grupos: [...plano.extras, ...dadosEscaramucador(sessao, derived, arma, alcanceCurto)],
      base: arma.gruposDano, impacto: plano.impacto, horizonte: plano.horizonte,
    } },
  };
  if (golpe && resultado?.criticoPorDefesa) proxima = confirmaGolpePessoal(proxima, resultado.sucesso, resultado.critico);
  if (!estado.duelo || !temPoderCombatente(derived, "c004")) return proxima;
  if (!duelo) return alteraPreparo(proxima, -1, derived.pontosPreparo);
  if (resultado?.sucesso === false) return proxima;
  const depois = combateCombatente(proxima);
  return { ...proxima, combatenteEcl: { ...depois, duelosPendentes: { ...depois.duelosPendentes, [arma.id]: duelo } } };
}

export function pedidoDanoDaLinhaEcl(arma, modoDano, { duelo, golpe, especial }) {
  const pedido = pedidoDano(arma, modoDano);
  const grupos = [...(especial?.base ?? pedido.grupos ?? [])];
  if (duelo) grupos.push({ nome: "Duelo", dados: 0, faces: 0, fixo: danoDuelo(duelo.pe) });
  if (golpe?.propriedades.atroz) grupos.push({ nome: "Atroz", dados: 1, faces: 12, tipoDano: arma.tipoDano });
  if (especial) grupos.push(...especial.grupos);
  const ignoraRD = (arma.ignoraRD ?? 0) + (especial?.ignoraRD ?? 0) + 2 * Number(golpe?.propriedades.penetrante ?? 0);
  return {
    ...pedido, grupos: grupos.map((g) => ({ ...g,
      ...(especial?.horizonte && grupoMultiplicavel(g) ? { multiplicadorCritico: multiplicadorCriticoDoGrupo(g) + 1 } : {}),
      ...(especial?.impacto ? { fixoPorMaximo: especial.impacto } : {}),
    })), rotulo: [arma.nome, duelo && "Duelo", golpe && "Golpe Pessoal", especial?.nome].filter(Boolean).join(" · "),
    ...(golpe ? { golpePessoal: { tipoDano: arma.tipoDano, ignoraRD } } : {}),
    ...(!golpe && ignoraRD > 0 ? { ataqueEcl: { tipoDano: arma.tipoDano, ignoraRD } } : {}),
    ...(ignoraRD ? { detalhe: `Ignora ${ignoraRD} RD` } : {}),
  };
}

export function resolveDanoDaLinhaEcl(sessao, derived, armaId, pendente, { acertou = true, critico = false } = {}) {
  const atual = danoPendenteEcl(sessao, armaId);
  if ((!atual.duelo && !atual.golpe && !atual.especial) || atual.duelo !== pendente.duelo
    || atual.golpe !== pendente.golpe || atual.especial !== pendente.especial) return sessao;
  let proxima = atual.especial ? { ...sessao, combatenteEcl: { ...combateCombatente(sessao), ataqueEspecial: null } } : sessao;
  if (atual.golpe) {
    proxima = confirmaGolpePessoal(proxima, acertou, critico);
    if (acertou) proxima = consomeDanoGolpePessoal(proxima);
  }
  if (!atual.duelo) return proxima;
  const estado = combateCombatente(proxima);
  if (acertou && estado.duelo && (atual.duelo.id ? estado.duelo.id === atual.duelo.id
    : estado.duelo.alvo === atual.duelo.alvo && estado.duelo.pe === atual.duelo.pe)) {
    proxima = alteraPreparo(proxima, 1, derived.pontosPreparo);
  }
  const duelosPendentes = { ...estado.duelosPendentes };
  delete duelosPendentes[armaId];
  return { ...proxima, combatenteEcl: { ...combateCombatente(proxima), duelosPendentes } };
}

import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { emCombateNaSessao, gastaPe, peTempTotal } from "../../afty/ficha/ficha-sessao";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { COMBATENTE_ECL_POR_ID, ehModeloArmadilha } from "./catalogo";
import { combateCombatente, temPoderCombatente } from "./combate";

export const APRIMORAMENTOS_ARMADILHA = [
  ["dano", "Dano", 1], ["intensidade", "Intensidade", 3], ["integridade", "Integridade", 2],
  ["ampliacao", "Ampliação", 3], ["persistencia", "Persistência", 2],
];

export const GRAUS_ARMADILHA = ["4", "3", "2", "1", "Especial"];
const pvPorGrau = { 4: 20, 3: 40, 2: 100, 1: 150 };
const ref = (id) => id.slice(8);
const escala = (nivel, inicial) => Math.floor(Math.max(0, nivel - inicial) / 4);

export function custoInstalacaoArmadilha(bt, compras = {}, adicionais = 0) {
  if (!Number.isInteger(bt) || bt < 0 || !Number.isInteger(adicionais)) return null;
  const unidades = APRIMORAMENTOS_ARMADILHA.map(([id]) => compras[id] ?? 0);
  if (unidades.some((qtd) => !Number.isInteger(qtd) || qtd < 0)) return null;
  const total = unidades.reduce((soma, qtd) => soma + qtd, 0);
  const maximo = Math.floor(1.5 * bt);
  if (total > maximo || unidades.slice(0, 4).some((qtd) => qtd > bt) || unidades[4] > 2) return null;
  const dificuldades = APRIMORAMENTOS_ARMADILHA.map(([, , peso], i) => peso * unidades[i]);
  const maior = Math.max(...dificuldades);
  const soma = dificuldades.reduce((acumulado, valor) => acumulado + valor, 0);
  return { pe: 3 + bt + 2 * total, cd: 20 + bt + maior + Math.ceil((soma - maior) / 2) + adicionais, total, maximo };
}

export function calcularArmadilha(derived, { modelo, grau, compras = {}, minuciosa = false }) {
  if (!ehModeloArmadilha(modelo) || !temPoderCombatente(derived, ref(modelo))) return null;
  const bt = derived.maestria;
  const nivel = derived.habilidades.combatenteEcl.nivel;
  const tem = (id) => temPoderCombatente(derived, id);
  const custo = custoInstalacaoArmadilha(bt, compras);
  const maxExtras = tem("mecanismo_redundante") ? 2 : Number(tem("mecanismos_persistentes"));
  if (!custo || (custo.total > 0 && !tem("mecanismo_condutor")) || (compras.persistencia ?? 0) > maxExtras) return null;

  const tipo = ref(modelo);
  const quantidadeBase = tipo === "c028" ? Math.max(0, 2 * bt - 2) : tipo === "c029" ? 6 + 3 * escala(nivel, 2) : 0;
  const quadrada = tipo === "c028" || tipo === "c031";
  if ((!quantidadeBase && compras.dano) || (!quadrada && compras.ampliacao)) return null;
  const dadosDemolicao = quantidadeBase && tem("destruicao_calculada") ? bt : 0;
  const dados = quantidadeBase + dadosDemolicao + (compras.dano ?? 0);
  const faces = tem("mecanismos_devastadores") ? 10 : tem("mecanismos_potentes") ? 8 : 6;
  const pvBase = grau === "Especial" ? 200 + 50 * Math.max(0, bt - 6) : pvPorGrau[grau];
  const pvEstruturais = (tem("reforco_estrutural") ? 5 * bt : 0)
    + (tem("engenharia_resistente") ? 20 + 10 * escala(nivel, 5) : 0) + 10 * (compras.integridade ?? 0);
  const metadeBT = Math.floor(bt / 2);
  const bonusArmadilheiro = tem("c075") ? metadeBT : 0;
  return {
    ...custo, modelo, grau, cargas: 1 + (compras.persistencia ?? 0),
    pv: pvBase ? Math.floor((pvBase + pvEstruturais) * (tem("estrutura_reforcada") ? 1.5 : 1)) : null,
    rd: tem("engenharia_defensiva") ? bt + 2 * escala(nivel, 9) : 0,
    dados, faces, fixo: Math.floor(3.5 * (quantidadeBase + dadosDemolicao)),
    dadosComprados: compras.dano ?? 0,
    cdResistencia: derived.cd + bonusArmadilheiro + (compras.intensidade ?? 0),
    bonusInstalacao: bonusArmadilheiro + (minuciosa && tem("preparacao_minuciosa") ? bt : 0),
    resistenciaContidos: tem("engenharia_superior"), redundancia: tem("mecanismo_redundante") ? 10 * bt : 0,
    sucessosFuga: tem("prisao_perfeita") ? 2 : 1,
    lado: quadrada ? (tipo === "c028" ? 3 : 6) + 1.5 * (compras.ampliacao ?? 0) : null,
  };
}

export function instalaArmadilha(sessao, derived, pedido) {
  const { chave, local, resultado, preparoConfirmado, minuciosa = false, manual = false } = pedido;
  const estado = combateCombatente(sessao);
  if (!chave || !local?.trim() || !preparoConfirmado || !Number.isInteger(resultado)
    || estado.instalacoesArmadilha?.includes(chave)) return sessao;
  const calculo = calcularArmadilha(derived, pedido);
  if (!calculo?.pv || resultado + calculo.bonusInstalacao < calculo.cd
    || saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) < calculo.pe) return sessao;
  const emCombate = emCombateNaSessao(sessao);
  const acao = temPoderCombatente(derived, "instalacao_superior") ? "movimento"
    : temPoderCombatente(derived, "instalacao_combate") ? "comum"
      : temPoderCombatente(derived, "instalacao_rapida") ? "completa" : null;
  if (emCombate && (!acao || minuciosa)) return sessao;
  const uso = emCombate ? gastaAcao(sessao, derived, acao) : { sessao };
  if (uso.erro) return sessao;
  return {
    ...gastaPe(uso.sessao, calculo.pe),
    combatenteEcl: {
      ...estado, instalacoesArmadilha: [...(estado.instalacoesArmadilha ?? []), chave],
      armadilhas: [...(estado.armadilhas ?? []), {
        ...calculo, chave, local: local.trim(), nome: COMBATENTE_ECL_POR_ID[calculo.modelo].nome,
        pvAtual: calculo.pv, manual: !!manual && temPoderCombatente(derived, "gatilho_seletivo"),
      }],
    },
  };
}

export function registraAtivacaoArmadilha(sessao, chave, evento, alvo = "", capturado = false) {
  const estado = combateCombatente(sessao);
  const armadilha = estado.armadilhas?.find((item) => item.chave === chave);
  const nome = alvo.trim();
  if (!evento || !armadilha || armadilha.pvAtual === 0 || (armadilha.cargas ?? 1) <= 0
    || armadilha.ativacoes?.includes(evento) || (nome && armadilha.capturas?.some((item) => item.nome === nome))) return sessao;
  const capturaValida = capturado && nome && ["c028", "c030", "c031"].includes(armadilha.modelo?.slice(8));
  const atual = { ...armadilha, cargas: (armadilha.cargas ?? 1) - 1, ativacoes: [...(armadilha.ativacoes ?? []), evento],
    ...(capturaValida ? { capturas: [...(armadilha.capturas ?? []), { nome, sucessos: 0 }] } : {}) };
  return atualizaArmadilha(sessao, armadilha, atual);
}

function atualizaArmadilha(sessao, armadilha, atual) {
  const estado = combateCombatente(sessao);
  return { ...sessao, combatenteEcl: { ...estado, armadilhas: estado.armadilhas.map((item) => item === armadilha ? atual : item) } };
}

export function acionaArmadilhaRemota(sessao, derived, { chave, evento, distancia, alvo, capturado }) {
  const estado = combateCombatente(sessao);
  const armadilha = estado.armadilhas?.find((item) => item.chave === chave);
  if (!armadilha?.manual || !alvo.trim() || !Number.isFinite(distancia) || distancia < 0 || distancia > 3 * derived.maestria
    || estado.remotoArmadilhaRodada === sessao.rodada || !emCombateNaSessao(sessao)
    || !temPoderCombatente(derived, "acionamento_remoto")) return sessao;
  const uso = gastaAcao(sessao, derived, "livre", { id: "ecl_cmb_acionamento_remoto" });
  if (uso.erro) return sessao;
  const ativada = registraAtivacaoArmadilha(uso.sessao, chave, evento, alvo, capturado);
  return ativada === uso.sessao ? sessao
    : { ...ativada, combatenteEcl: { ...combateCombatente(ativada), remotoArmadilhaRodada: sessao.rodada } };
}

export function danificaArmadilha(sessao, { chave, evento, dano, fonteContida = false }) {
  const armadilha = combateCombatente(sessao).armadilhas?.find((item) => item.chave === chave);
  if (!armadilha?.pvAtual || !evento || !Number.isInteger(dano) || dano <= 0 || armadilha.danos?.includes(evento)) return sessao;
  const aposRD = Math.max(0, dano - armadilha.rd);
  const recebido = fonteContida && armadilha.resistenciaContidos ? Math.floor(aposRD / 2) : aposRD;
  const pvAtual = Math.max(0, armadilha.pvAtual - recebido);
  const redundante = !pvAtual && armadilha.redundancia > 0 && !armadilha.usouRedundancia && armadilha.cargas > 0;
  // A V16 mantém em aberto o teto da recuperação. Se as duas leituras divergem, o Narrador precisa resolver o evento.
  if (redundante && armadilha.redundancia > armadilha.pv) return sessao;
  return atualizaArmadilha(sessao, armadilha, { ...armadilha, danos: [...(armadilha.danos ?? []), evento],
    pvAtual: redundante ? armadilha.redundancia : pvAtual,
    ...(redundante ? { cargas: armadilha.cargas - 1, usouRedundancia: true } : {}),
    ...(!redundante && !pvAtual ? { cargas: 0, capturas: [] } : {}),
  });
}

export function registraFugaArmadilha(sessao, { chave, alvo, evento, sucesso }) {
  const armadilha = combateCombatente(sessao).armadilhas?.find((item) => item.chave === chave);
  const captura = armadilha?.capturas?.find((item) => item.nome === alvo);
  if (!captura || !evento || armadilha.fugas?.includes(evento)) return sessao;
  const sucessos = captura.sucessos + Number(sucesso === true);
  const capturas = armadilha.capturas.flatMap((item) => item !== captura ? [item]
    : sucessos >= (armadilha.sucessosFuga ?? 1) ? [] : [{ ...item, sucessos }]);
  return atualizaArmadilha(sessao, armadilha, { ...armadilha, capturas, fugas: [...(armadilha.fugas ?? []), evento] });
}

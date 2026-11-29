import { limiteCombinacoesDoLutador } from "./progressao";

const prefixo = "ecl_lut_";
export const FURIA_LUTADOR_CHAVE = "especializacao:ecl_lut_furia";
const tem = (derived, chave) => derived?.habilidades?.efetivas?.includes(prefixo + chave)
  && !derived.habilidades.inacessiveis?.includes(prefixo + chave);

export const COMBINACOES_LUTADOR = {
  combinacao_boca_do_estomago: 1,
  combinacao_chute_circular: 2,
  combinacao_chute_no_joelho: 1,
  combinacao_quebra_guarda: 1,
  combinacao_tecnica_de_sacrificio: 1,
  combinacao_um_dois: 1,
};

export const combinacoesDaFicha = (derived) => Object.keys(COMBINACOES_LUTADOR).filter((chave) => tem(derived, chave));

export const FONTES_CD_MAHOU = ["palma_mistica", "punho_dos_feiticos", "esplendor_vitorioso_inigualavel"];

export const bonusCdMahou = (derived, fontes) =>
  Math.min(5, 2 * FONTES_CD_MAHOU.filter((chave) => fontes.includes(chave) && tem(derived, chave)).length);
const FAIXAS_FURIA = [
  [26, 8, 5], [21, 7, 5], [18, 6, 5], [17, 6, 4], [14, 5, 4],
  [13, 5, 3], [10, 4, 3], [9, 4, 2], [6, 3, 2], [5, 3, 0], [2, 2, 0],
];

function limitesFuria(nivel, almaLivre) {
  if (almaLivre) return { custo: 2, acerto: 0 };
  const faixa = FAIXAS_FURIA.find(([minimo]) => nivel >= minimo);
  return { custo: faixa?.[1] ?? 0, acerto: faixa?.[2] ?? 0 };
}

export const custoMaximoFuria = (derived) => tem(derived, "furia")
  ? limitesFuria(derived.habilidades.lutadorEcl?.nivel ?? 0, derived.habilidades.almaLivre?.habilidadeId === prefixo + "furia").custo : 0;

const danoFixoFuria = (gasto, titanica) => gasto * (titanica ? 4 : 2);

export const bonusDanoFuria = (estado, derived) =>
  danoFixoFuria(Math.min(estado.furia ?? 0, custoMaximoFuria(derived)), tem(derived, "furia_titanica"));

export function pvAlmaDeBronze(nivel, modConstituicao) {
  const pv = nivel >= 17 ? 30 : nivel >= 13 ? 25 : nivel >= 9 ? 20 : nivel >= 5 ? 15 : 10;
  return pv + Math.max(0, Math.min(5, modConstituicao));
}

export function lerCombateLutador(sessao) {
  return sessao?.lutadorEcl ?? {};
}

export function registrarGatilhoFuria(sessao, derived) {
  const estado = lerCombateLutador(sessao);
  const acompanha = estado.furia >= 2 || (sessao.rodada > 0 && tem(derived, "furia"));
  if (!acompanha || estado.manteveFuria) return sessao;
  return { ...sessao, lutadorEcl: { ...estado, manteveFuria: true } };
}

export function furiaImpedeConcentracao(sessao, derived) {
  return lerCombateLutador(sessao).furia >= 2 && tem(derived, "furia") && !tem(derived, "furia_fria");
}

export function acertosDefensivos(estado, alvo) {
  return Object.hasOwn(estado.defensiva ?? {}, alvo) ? Number(estado.defensiva[alvo]) || 0 : 0;
}

export function espiritoInquebravelAtivo(sessao, derived) {
  return !!derived?.habilidades?.lutadorEcl?.espiritoInquebravel && lerCombateLutador(sessao).furia >= 2
    && sessao.vital?.estado === "morrendo" && (sessao.vital.saldo ?? 0) < derived.hp / 2;
}

export function limiteCombinacoesDaFicha(nivel, habilidades) {
  const alma = habilidades?.almaLivre?.habilidadeId;
  const limiteAlma = alma?.startsWith(prefixo + "combinacao_") && habilidades.efetivas.includes(alma) ? 2 : 0;
  return Math.max(limiteCombinacoesDoLutador(nivel), limiteAlma);
}

export const limiteCombinacoes = (derived) =>
  limiteCombinacoesDaFicha(derived?.habilidades?.lutadorEcl?.nivel ?? 0, derived?.habilidades);

export function contagemContra(estado, alvo, limite) {
  if (!alvo || !Object.hasOwn(estado.alvos ?? {}, alvo)) return 0;
  return Math.min(limite, Math.max(0, Math.trunc(Number(estado.alvos[alvo]?.contagem) || 0)));
}

export function custoManutencaoFuria(sessao, derived) {
  const estado = lerCombateLutador(sessao);
  return estado.furia >= 2 && estado.manterFuriaRaivosa && !estado.manteveFuria
    && tem(derived, "furia_raivosa") && !tem(derived, "furia_fria") ? 1 : 0;
}

export function virarRodadaLutador(sessao, derived, mantevePorRaiva = false) {
  const estado = lerCombateLutador(sessao);
  return {
    ...estado,
    furia: estado.manteveFuria || mantevePorRaiva || tem(derived, "furia_fria") ? estado.furia : 0,
    manteveFuria: false,
    manterFuriaRaivosa: false,
    alvos: Object.fromEntries(Object.entries(estado.alvos ?? {}).filter(([, alvo]) => alvo.acertou || alvo.preservou)
      .map(([id, alvo]) => [id, { ...alvo, acertou: false, preservou: false }])),
    usadas: [],
    pendente: null,
    ultimaCombinacao: null,
    ritmoIninterrupto: false,
    sequenciaPerfeita: false,
    passos: [],
    logicaAlcoolica: 0,
  };
}

export function encerrarCenaLutador(sessao) {
  const pvTempFontes = { ...sessao.pvTempFontes };
  const peTempFontes = { ...sessao.peTempFontes };
  delete pvTempFontes["Aquecimento"];
  delete pvTempFontes["Alma de Bronze"];
  delete peTempFontes["Felicidade Engarrafada"];
  delete peTempFontes["Confiança dos Ringues"];
  return { ...sessao, pvTempFontes, peTempFontes, lutadorEcl: preferenciasLutador(sessao) };
}

export function preferenciasLutador(sessao) {
  const { golesGastos, configFuria } = lerCombateLutador(sessao);
  return { golesGastos: golesGastos ?? 0, ...(configFuria ? { configFuria } : {}) };
}

export function pvTemporarioLutador(fontes, fonte, valor) {
  const { ["Aquecimento"]: aquecimento = 0, ["Alma de Bronze"]: bronze = 0, ...outras } = fontes ?? {};
  const deAquecimento = fonte === "Aquecimento";
  const concorrente = deAquecimento ? bronze : aquecimento;
  if (valor >= concorrente) return { ...outras, [fonte]: valor };
  return { ...outras, [deAquecimento ? "Alma de Bronze" : "Aquecimento"]: concorrente };
}

export function encerrarFuriaLutador(sessao) {
  const fontes = { ...sessao.pvTempFontes };
  if (!sessao.lutadorEcl?.bronzeNaCena) delete fontes["Alma de Bronze"];
  return { ...sessao, pvTempFontes: fontes, lutadorEcl: {
    ...lerCombateLutador(sessao), furia: 0, manterFuriaRaivosa: false,
  } };
}

export function iniciarCombinacao(estado, derived, chave, alvo, { emMesa = false } = {}) {
  const custo = COMBINACOES_LUTADOR[chave] ?? 0;
  if (!custo || !alvo || !tem(derived, chave) || estado.pendente || (!emMesa && estado.usadas?.includes(chave))) return null;
  return {
    ...estado,
    ...(!emMesa ? { usadas: [...(estado.usadas ?? []), chave] } : {}),
    pendente: { chave, alvo, antes: contagemContra(estado, alvo, limiteCombinacoes(derived)) },
    manteveFuria: true,
  };
}

export const podeUsarRitmoIninterrupto = (estado, derived) =>
  estado.pendente?.antes > 0 && !estado.ritmoIninterrupto && tem(derived, "ritmo_ininterrupto");

export const podeUsarSequenciaPerfeita = (estado, derived) =>
  !!estado.pendente && estado.pendente.antes === limiteCombinacoes(derived)
  && !estado.sequenciaPerfeita && tem(derived, "sequencia_perfeita");

export function resultadoDaCombinacao(estado, derived, acertou, aprimoramento = null) {
  if (!estado.pendente) return estado;
  const { alvo, chave, antes } = estado.pendente;
  const anterior = Object.hasOwn(estado.alvos ?? {}, alvo) ? estado.alvos[alvo] : null;
  const encerrado = { ...estado, pendente: null, ultimaCombinacao: null };
  if (!tem(derived, chave)) return encerrado;
  if (!acertou) {
    return aprimoramento === "ritmo" && podeUsarRitmoIninterrupto(estado, derived)
      ? { ...encerrado, ritmoIninterrupto: true, alvos: { ...estado.alvos, [alvo]: { ...anterior, preservou: true } } }
      : encerrado;
  }
  const aumento = tem(derived, "mestre_das_combinacoes") && anterior?.ultima && anterior.ultima !== chave ? 2 : 1;
  const limite = limiteCombinacoes(derived);
  const finalizar = aprimoramento === "sequencia" && podeUsarSequenciaPerfeita(estado, derived);
  const ultimaCombinacao = chave === "combinacao_boca_do_estomago" ? { dano: 2 * antes }
    : chave === "combinacao_chute_no_joelho" ? { penalidade: Math.min(antes, 3) } : null;
  return { ...encerrado, sequenciaPerfeita: estado.sequenciaPerfeita || finalizar,
    ultimaCombinacao: finalizar ? { ...ultimaCombinacao, dadosImpacto: Math.min(10, 2 * antes) } : ultimaCombinacao, alvos: {
    ...estado.alvos,
    [alvo]: { contagem: finalizar ? 0 : Math.min(limite, antes + aumento), ultima: chave, acertou: true },
  } };
}

export function variaveisCombateLutador(estado, habilidades, nivel) {
  const lista = habilidades.efetivas;
  const furia = lista.includes(prefixo + "furia") ? Math.trunc(Number(estado?.furia) || 0) : 0;
  const max = limitesFuria(nivel, habilidades.almaLivre?.habilidadeId === prefixo + "furia");
  const gastoFuria = furia >= 2 ? Math.min(furia, max.custo) : 0;
  const titanica = lista.includes(prefixo + "furia_titanica");
  const logica = lista.includes(prefixo + "logica_alcoolica") ? estado?.logicaAlcoolica : 0;
  const faixaLogica = nivel >= 17 ? 3 : nivel >= 9 ? 2 : nivel >= 6 ? 1 : 0;
  return {
    ecl_lut_furia: gastoFuria,
    ecl_lut_furia_dano: danoFixoFuria(gastoFuria, titanica),
    ecl_lut_furia_acerto: Math.min(gastoFuria, max.acerto),
    ecl_lut_furia_titanica: Number(titanica),
    ecl_lut_furia_arremesso: Number(lista.includes(prefixo + "furia_da_savana")),
    ecl_lut_furia_indomavel: Number(!!estado?.furiaIndomavel),
    ecl_lut_aquecimento: Number(!!estado?.aquecimento),
    ecl_lut_danca: Math.max(0, Math.min(Math.trunc(Number(estado?.danca) || 0),
      2 + [6, 11, 16].filter((marco) => nivel >= marco).length)),
    ecl_lut_logica_acerto: logica === 1 ? [0, 2, 3, 5][faixaLogica] : 0,
    ecl_lut_logica_dano: logica === 2 || (logica === 1 && faixaLogica === 0) ? [3, 3, 6, 10][faixaLogica] : 0,
    ecl_lut_logica_movimento: logica === 3 ? [3, 3, 4.5, 6][faixaLogica] : 0,
    ecl_lut_logica_defesa: logica === 4 ? [0, 2, 3, 5][faixaLogica] : 0,
    ecl_lut_logica_critico: logica === 5 ? [1, 1, 2, 2][faixaLogica] : 0,
    ecl_lut_logica_tr: logica === 6 || (logica === 4 && faixaLogica === 0) ? [2, 2, 3, 5][faixaLogica] : 0,
  };
}

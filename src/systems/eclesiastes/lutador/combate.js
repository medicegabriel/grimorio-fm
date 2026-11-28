const prefixo = "ecl_lut_";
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
export const custoMaximoFuria = (derived) => tem(derived, "furia")
  ? 2 + Math.floor((derived.habilidades.lutadorEcl?.nivel ?? 0) / 5) : 0;

export function lerCombateLutador(sessao) {
  return sessao?.lutadorEcl ?? {};
}

export function limiteCombinacoes(derived) {
  const alma = derived?.habilidades?.almaLivre?.habilidadeId;
  const limiteAlma = alma?.startsWith(prefixo + "combinacao_") && tem(derived, alma.slice(prefixo.length)) ? 2 : 0;
  return Math.max(derived?.habilidades?.lutadorEcl?.bc ?? 0, limiteAlma);
}

export function contagemContra(estado, alvo, limite) {
  if (!alvo || !Object.hasOwn(estado.alvos ?? {}, alvo)) return 0;
  return Math.min(limite, Math.max(0, Math.trunc(Number(estado.alvos[alvo]?.contagem) || 0)));
}

export function virarRodadaLutador(sessao, derived) {
  const estado = lerCombateLutador(sessao);
  return {
    ...estado,
    furia: estado.manteveFuria || tem(derived, "furia_fria") ? estado.furia : 0,
    manteveFuria: false,
    alvos: Object.fromEntries(Object.entries(estado.alvos ?? {}).filter(([, alvo]) => alvo.acertou || alvo.preservou)
      .map(([id, alvo]) => [id, { ...alvo, acertou: false, preservou: false }])),
    usadas: [],
    pendente: null,
    passos: [],
  };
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
  delete fontes["Alma de Bronze"];
  return { ...sessao, pvTempFontes: fontes, lutadorEcl: { ...lerCombateLutador(sessao), furia: 0 } };
}

export function iniciarCombinacao(estado, derived, chave, alvo) {
  const custo = COMBINACOES_LUTADOR[chave] ?? 0;
  if (!custo || !alvo || !tem(derived, chave) || estado.pendente || estado.usadas?.includes(chave)) return null;
  return {
    ...estado,
    usadas: [...(estado.usadas ?? []), chave],
    pendente: { chave, alvo, antes: contagemContra(estado, alvo, limiteCombinacoes(derived)) },
    manteveFuria: true,
  };
}

export function resultadoDaCombinacao(estado, derived, acertou) {
  if (!estado.pendente) return estado;
  const { alvo, chave, antes } = estado.pendente;
  if (!acertou || !tem(derived, chave)) return { ...estado, pendente: null };
  const anterior = Object.hasOwn(estado.alvos ?? {}, alvo) ? estado.alvos[alvo] : null;
  const aumento = tem(derived, "mestre_das_combinacoes") && anterior?.ultima && anterior.ultima !== chave ? 2 : 1;
  const limite = limiteCombinacoes(derived);
  return { ...estado, pendente: null, alvos: {
    ...estado.alvos,
    [alvo]: { contagem: Math.min(limite, antes + aumento), ultima: chave, acertou: true },
  } };
}

export function variaveisCombateLutador(estado, habilidades, nivel) {
  const lista = habilidades.efetivas;
  const furia = lista.includes(prefixo + "furia") ? Math.trunc(Number(estado?.furia) || 0) : 0;
  const max = 2 + Math.floor(nivel / 5);
  return {
    ecl_lut_furia: furia >= 2 ? Math.min(furia, max) : 0,
    ecl_lut_furia_titanica: Number(lista.includes(prefixo + "furia_titanica")),
    ecl_lut_aquecimento: Number(!!estado?.aquecimento),
    ecl_lut_danca: Math.max(0, Math.min(Math.trunc(Number(estado?.danca) || 0),
      2 + [6, 11, 16].filter((marco) => nivel >= marco).length)),
  };
}

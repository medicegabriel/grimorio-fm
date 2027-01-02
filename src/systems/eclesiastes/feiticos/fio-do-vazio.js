import { moverNivel } from "../../afty/afty-niveis-dano";

const DESCRICAO_ANTERIOR = "Você concentra sua Energia Amaldiçoada em um único disparo da Sniper. Você usa uma Ação Completa, consome um uso de Surto de Ação e abre mão de todos os Ataques Extras do turno. Em um acerto, aplique os Níveis de Dano durante o ataque e some o Dano Fixo e os dados do Feitiço após o ataque. O efeito termina ao disparar ou ao fim do turno.";
const DESCRICAO_FIO_ECL = "Você concentra sua Energia Amaldiçoada em um único disparo da Sniper. Use uma Ação Completa, consuma um uso de Surto de Ação e abra mão de todos os Ataques Extras do turno. Faça um único teste de ataque. Em um acerto, some cinco parcelas de dano-base da Sniper, contando o disparo. Dobre o dano adicional dos Níveis de Dano durante o disparo, o Dano Fixo do Feitiço e os dados de dano após o ataque. O efeito termina ao disparar ou ao fim do turno.";

export function migraFioDoVazioEcl(ficha) {
  const pacote = ficha.addons?.find((addon) => addon.id === "ciel-lucielus");
  const maxima = pacote?.acoesMotor?.find((acao) => acao.id === "maxima" && acao.armaId === "ciel-lucielus:sniper");
  if (!maxima) return ficha;
  const antiga = ficha.feiticosEcl?.find((f) => f.id === maxima.feiticoId && f.tecnicaMaxima);
  if (!antiga) return ficha;
  const semCompras = antiga.nd === 17 && !antiga.dano?.dados && !antiga.auxiliares?.length;
  const atualizaFeitico = semCompras || antiga.descricao === DESCRICAO_ANTERIOR;
  const atualizaAddon = semCompras || maxima.descricao === DESCRICAO_ANTERIOR;
  if (!atualizaFeitico && !atualizaAddon) return ficha;
  // Ciel, BT 8: 29 + 32 + 8 + 1 de Manifestação Refinada. O piso de uma
  // unidade por bônus gasta três pontos. Os outros 67 compram dados do Feitiço.
  const refeita = semCompras ? { ...antiga, nd: 29, acao: "completa", descricao: DESCRICAO_FIO_ECL,
    dano: { ...antiga.dano, tipo: "pf", dados: 67, resolucao: "ataque" },
    auxiliares: [
      { id: "fio-nivel", efeito: "nivelDano", sentido: "bonus", alvo: "proprio", duracao: "imediato", unidades: 1 },
      { id: "fio-fixo", efeito: "danoFixo", sentido: "bonus", alvo: "proprio", duracao: "imediato", unidades: 1 },
    ],
  } : { ...antiga, descricao: DESCRICAO_FIO_ECL };
  const novaMaxima = { ...maxima, descricao: DESCRICAO_FIO_ECL,
    ...(semCompras ? { dados: [], efeitos: [], consomeUso: undefined } : {}),
  };
  const migrado = { ...pacote, versao: semCompras ? "1.2.0" : pacote.versao,
    acoesMotor: pacote.acoesMotor.map((acao) => acao === maxima ? novaMaxima : acao),
  };
  return { ...ficha,
    addons: atualizaAddon ? ficha.addons.map((addon) => addon === pacote ? migrado : addon) : ficha.addons,
    feiticosEcl: atualizaFeitico ? ficha.feiticosEcl.map((f) => f === antiga ? refeita : f) : ficha.feiticosEcl,
  };
}

export function vinculoFioDoVazioEcl(acao, arma, calc) {
  if (!acao || !arma || !calc) return null;
  const niveis = calc.efeitos.find((efeito) => efeito.efeito === "nivelDano" && efeito.sentido === "bonus")?.valor ?? 0;
  const antes = moverNivel(arma.dano?.dado);
  const depois = antes && moverNivel(antes, niveis);
  const durante = (depois?.dados ?? []).flatMap(({ qtd, faces }) => {
    const dados = qtd - (antes?.dados.find((grupo) => grupo.faces === faces)?.qtd ?? 0);
    return dados > 0 ? [{ nome: acao.nome, dados, faces, fixo: 0, momento: "durante", multiplica: true, tipoDano: arma.dano.tipo }] : [];
  });
  const dano = calc.dano;
  const fixo = (dano?.fixo?.total ?? 0) + (dano?.porDado?.total ?? 0) * (dano?.dados ?? 0);
  const grupos = [...durante];
  if (dano?.dados) grupos.push({ nome: acao.nome, dados: dano.dados, faces: dano.faces, fixo: 0,
    momento: "apos", multiplica: false, tipoDano: dano.tipo });
  if (fixo) grupos.push({ nome: acao.nome, dados: 0, fixo, momento: "apos", multiplica: false, tipoDano: dano.tipo });
  return { armaId: acao.armaId, grupos };
}

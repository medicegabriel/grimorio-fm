import { ID_TALENTO_SURTO_ECL, CUSTO_ATAQUE_EXTRA_ECL, CHAVE_SURTO_ECL } from "./pacotes-nativos";
import { combateCombatente, temPoderCombatente } from "./combatente/combate";
import { emCombateNaSessao, gastaPe, marcaUso, peTempTotal, situacaoDaTecnicaMaxima, usaTecnicaMaxima, usosGastosDe } from "../afty/ficha/ficha-sessao";
import { gastaAcao } from "../afty/ficha/ficha-acoes";
import { saldoParaUso } from "../afty/ficha/ficha-modo-mesa";
import { ID_LUTADOR_ECL } from "./lutador/catalogo";

export const CUSTO_GOLPE_RELAMPAGO_ECL = 3;

export function temGolpeRelampagoEcl(derived) {
  const id = ID_LUTADOR_ECL + "briga";
  return Boolean(derived?.eclesiastes && derived.habilidades?.efetivas?.includes(id)
    && !derived.habilidades.inacessiveis?.includes(id));
}

const FONTES_COMUNS = {
  concentradoExtra: { extra: true, surto: false, extraDoSurto: false },
  concentradoSurto: { extra: false, surto: true, extraDoSurto: false },
  concentradoAmbos: { extra: true, surto: true, extraDoSurto: false },
  concentradoSurtoExtra: { extra: false, surto: true, extraDoSurto: true },
  concentradoCompleto: { extra: true, surto: true, extraDoSurto: true },
};

export const OPCOES_CONCENTRACAO = {
  ...FONTES_COMUNS,
  concentradoRelampago: { relampago: true },
  ...Object.fromEntries(Object.entries(FONTES_COMUNS).flatMap(([id, plano]) => [
    [`${id}Relampago`, { ...plano, relampago: true }],
    ...(plano.surto ? [
      [`${id}RelampagoDoSurto`, { ...plano, relampagoDoSurto: true }],
      [`${id}DoisRelampagos`, { ...plano, relampago: true, relampagoDoSurto: true }],
    ] : []),
  ])),
};

export function peDisponivelEcl(sessao) {
  return saldoParaUso(sessao, (Number(sessao.peAtual) || 0) + peTempTotal(sessao));
}

export function situacaoSurtoEcl(sessao, derived) {
  const talentos = derived.talentos;
  if (!derived.eclesiastes || !talentos?.escolhidas?.includes(ID_TALENTO_SURTO_ECL)
    || talentos.inacessiveis?.includes(ID_TALENTO_SURTO_ECL)) return null;
  const max = Math.floor(derived.maestria / 2);
  const restante = Math.max(0, max - usosGastosDe(sessao, CHAVE_SURTO_ECL));
  const custo = temPoderCombatente(derived, "c176") ? 10 : 12;
  const disponivel = restante > 0 && combateCombatente(sessao).surtoRodada !== sessao.rodada;
  return { max, restante, custo, disponivel };
}

export function consomeSurtoEcl(sessao, surto) {
  const marcado = marcaUso(sessao, { chave: CHAVE_SURTO_ECL, max: surto.max }, 1);
  return { ...marcado, combatenteEcl: { ...combateCombatente(marcado), surtoRodada: sessao.rodada } };
}

export function ativaSurtoEcl(sessao, derived) {
  const surto = situacaoSurtoEcl(sessao, derived);
  if (!sessao.combate?.ativo || !surto?.disponivel || peDisponivelEcl(sessao) < surto.custo) return sessao;
  const paga = gastaPe(consomeSurtoEcl(sessao, surto), surto.custo);
  const estado = paga.especializacaoSessao ?? {};
  return { ...paga, especializacaoSessao: { ...estado, acoesComuns: (Number(estado.acoesComuns) || 0) + 1 } };
}

export function preparaConcentracaoEcl(sessao, derived, tipo, temAtaqueExtra, arma) {
  const escolha = OPCOES_CONCENTRACAO[tipo];
  if (!escolha || !temPoderCombatente(derived, "c063") || !temAtaqueExtra) return null;
  const surto = escolha.surto ? situacaoSurtoEcl(sessao, derived) : null;
  if (escolha.surto && !surto?.disponivel) return null;
  const relampagos = Number(!!escolha.relampago) + Number(!!escolha.relampagoDoSurto);
  if (relampagos && (arma?.id !== "basico" || !temGolpeRelampagoEcl(derived)
    || !temPoderCombatente(derived, "concentracao_absoluta"))) return null;
  const extras = Number(!!escolha.extra) + Number(!!escolha.extraDoSurto);
  const custo = extras * CUSTO_ATAQUE_EXTRA_ECL + (surto?.custo ?? 0) + relampagos * CUSTO_GOLPE_RELAMPAGO_ECL;
  if (peDisponivelEcl(sessao) < custo) return null;
  return { escolha, surto, custo, ataques: extras + Number(!!escolha.surto) + relampagos };
}

export function intensidadesConcentracaoEcl(sessao, derived, temAtaqueExtra, arma) {
  if (!temAtaqueExtra || !temPoderCombatente(derived, "c063")) return [];
  const planos = Object.keys(OPCOES_CONCENTRACAO).flatMap((id) => {
    const plano = preparaConcentracaoEcl(sessao, derived, id, temAtaqueExtra, arma);
    return plano ? [{ id, ...plano }] : [];
  }).sort((a, b) => a.custo - b.custo);
  const maximo = Math.max(3, ...planos.map((plano) => plano.ataques));
  return Array.from({ length: maximo }, (_, i) => i + 1).map((vezes) => {
    const plano = planos.find((item) => item.ataques === vezes);
    if (!plano) return { vezes };
    const fontes = [plano.escolha.extra && "Ataque Extra", plano.surto && "Surto de Ação",
      plano.escolha.extraDoSurto && "Ataque Extra do Surto", plano.escolha.relampago && "Golpe Relâmpago",
      plano.escolha.relampagoDoSurto && "Golpe Relâmpago do Surto"].filter(Boolean);
    return { vezes, id: plano.id, legenda: `${plano.custo} PE · ${fontes.join(" + ")}` };
  });
}

export function gruposConcentradosEcl(arma, ataques, fixoDuelo, potente = false) {
  const grupos = (arma.gruposDano ?? []).filter((grupo) => grupo.nome === "Ataque" && !grupo.apenasCritico);
  const faces = arma.faces ?? grupos.find((grupo) => grupo.faces > 0)?.faces;
  return [
    ...grupos.map((grupo) => ({
      nome: "Ataque Concentrado", faces: grupo.faces, momento: "durante", multiplica: grupo.multiplica,
      dados: (grupo.dadosConcentraveis ?? grupo.dados ?? 0) * ataques, fixo: (grupo.fixo ?? 0) * ataques,
      ...(grupo.facesCritico ? { facesCritico: grupo.facesCritico } : {}),
    })),
    ...(potente && ataques >= 2 && faces ? [{
      nome: "Concentração Potente", faces, dados: ataques, momento: "durante", multiplica: true,
    }] : []),
    ...(fixoDuelo ? [{ nome: "Duelo · Ataque Concentrado", dados: 0, fixo: fixoDuelo * ataques }] : []),
  ];
}

export function gruposFioDoVazioEcl(arma, fio) {
  return [
    // A linha da arma já inclui a primeira das cinco parcelas.
    ...gruposConcentradosEcl(arma, 4),
    ...fio.grupos.map((grupo) => ({ ...grupo, dados: grupo.dados * 2, fixo: grupo.fixo * 2 })),
  ];
}

export function situacaoFioDoVazioEcl(sessao, derived, linha) {
  const viaArma = linha.tecnicaMaxima?.viaArma;
  if (!derived?.eclesiastes || !viaArma) return null;
  const estado = combateCombatente(sessao);
  const preparado = estado.fioDoVazio?.feiticoId === linha.id;
  const maxima = situacaoDaTecnicaMaxima(sessao, linha);
  const surto = situacaoSurtoEcl(sessao, derived);
  let motivo = maxima.motivo;
  if (!emCombateNaSessao(sessao)) motivo = "Fora de Combate";
  else if (!derived.dano?.entradas?.some((arma) => arma.id === viaArma.armaId)) motivo = "Sniper Não Equipada";
  else if (estado.disparoUnico || estado.ataqueEspecial || estado.fioDoVazio) motivo = "Já Há um Ataque Neste Turno";
  else if (!motivo && !surto?.disponivel) motivo = "Sem Uso de Surto de Ação";
  const acao = motivo ? null : gastaAcao(sessao, derived, "completa");
  return { preparado, motivo: motivo ?? acao?.erro, custo: maxima.custo, surto, acao };
}

export function preparaFioDoVazioEcl(sessao, derived, linha) {
  const fio = situacaoFioDoVazioEcl(sessao, derived, linha);
  if (!fio?.acao || fio.motivo) return sessao;
  const paga = usaTecnicaMaxima(consomeSurtoEcl(fio.acao.sessao, fio.surto), linha);
  return { ...paga, combatenteEcl: { ...combateCombatente(paga), acaoAtacar: null,
    fioDoVazio: { ...linha.tecnicaMaxima.viaArma, feiticoId: linha.id, nome: linha.nome },
  } };
}

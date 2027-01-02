import { gastaAcao } from "../../afty/ficha/ficha-acoes";
import { alteraPreparo, emCombateNaSessao, gastaPe, preparoDe, preparoTempDe } from "../../afty/ficha/ficha-sessao";
import { configuraArmaNaSessao, estadoDaArma } from "../../afty/afty-propriedades-armas";
import { maiorDadoDe, moverNivel } from "../../afty/afty-niveis-dano";
import { peDisponivelEcl } from "../concentracao";
import { combateCombatente, temPoderCombatente } from "./combate";

export const CUSTO_CARGA_AMALDICOADA = 3;

export function situacaoCargaAmaldicoada(sessao, derived, arma) {
  if (arma?.grupo !== "tiro" || !temPoderCombatente(derived, "c096") || !emCombateNaSessao(sessao)) return null;
  return {
    cargas: combateCombatente(sessao).cargasPistoleiro?.[arma.id] ?? 0,
    limite: Math.floor(derived.maestria / 2),
  };
}

export function preparaCargaAmaldicoada(sessao, derived, arma) {
  const situacao = situacaoCargaAmaldicoada(sessao, derived, arma);
  if (!situacao || situacao.cargas >= situacao.limite || peDisponivelEcl(sessao) < CUSTO_CARGA_AMALDICOADA) return sessao;
  const uso = gastaAcao(sessao, derived, "movimento", { id: "ecl_cmb_c096" });
  if (uso.erro) return sessao;
  const paga = gastaPe(uso.sessao, CUSTO_CARGA_AMALDICOADA);
  const estado = combateCombatente(paga);
  return { ...paga, combatenteEcl: {
    ...estado, cargasPistoleiro: { ...estado.cargasPistoleiro, [arma.id]: situacao.cargas + 1 },
  } };
}

const facesDaArma = (arma) => Number(arma.dado?.slice(1)) || arma.faces
  || arma.gruposDano?.find((grupo) => grupo.nome === "Ataque" && grupo.faces > 0)?.faces;

export function grupoCargaAmaldicoada(arma, cargas) {
  const faces = facesDaArma(arma);
  return cargas > 0 && faces ? [{ nome: "Carga Amaldiçoada", faces, dados: cargas, momento: "durante", multiplica: true }] : [];
}

export function consomeCargaAmaldicoada(sessao, arma) {
  const estado = combateCombatente(sessao);
  const { [arma.id]: cargas, ...restantes } = estado.cargasPistoleiro ?? {};
  return cargas ? { ...sessao, combatenteEcl: { ...estado, cargasPistoleiro: restantes } } : sessao;
}

const tem = (derived, ref) => temPoderCombatente(derived, ref);
const preparoDisponivel = (sessao, derived) => preparoDe(sessao, derived.pontosPreparo) + preparoTempDe(sessao);
export const ALVOS_MIRA_DESTRUTIVA = ["Olho", "Braço", "Perna", "Ferida Interna"];

export function situacaoDisparoEcl(sessao, derived, arma) {
  const pistoleiro = arma?.grupo === "tiro" && tem(derived, "c025");
  const destrutiva = (arma?.grupo === "tiro" || arma?.categoria === "distancia") && tem(derived, "c070");
  if ((!pistoleiro && !destrutiva) || !emCombateNaSessao(sessao)) return null;
  const mira = combateCombatente(sessao).mirasPorArma?.[arma.id] ?? null;
  const poder = (id) => pistoleiro && tem(derived, id);
  return {
    mira, destrutiva,
    avancado: poder("c118"), mestre: poder("c161"), calculado: poder("disparo_calculado"),
    ruptura: !!mira && poder("c160"), absoluto: !!mira && poder("disparo_absoluto"),
    horizonte: !!mira && poder("disparo_horizonte"), adjacente: poder("c117"),
    impacto: mira && poder("impacto_perfeito") ? (poder("apoteose_balistica") ? 2 : 1) : 0,
    emperrar: !arma.propriedades?.some((p) => p.id === "emperrar") ? 0
      : poder("sobrecarga_suprema") ? 2 * derived.maestria : poder("c118") ? 6 : poder("c071") ? 2 : 0,
  };
}

export function registraMiraEcl(sessao, derived, arma, reforcar = false, ferimento = "") {
  const situacao = situacaoDisparoEcl(sessao, derived, arma);
  if (!situacao || situacao.mira || (reforcar && (!situacao.mestre || preparoDisponivel(sessao, derived) < 3))
    || (ferimento && (!situacao.destrutiva || !ALVOS_MIRA_DESTRUTIVA.includes(ferimento)))) return sessao;
  const paga = reforcar ? alteraPreparo(sessao, -3, derived.pontosPreparo) : sessao;
  const estado = combateCombatente(paga);
  return { ...paga, combatenteEcl: { ...estado, mirasPorArma: {
    ...estado.mirasPorArma, [arma.id]: { margem: reforcar ? 1 : 0, ferimento },
  } } };
}

export function configuraArmaEcl(sessao, derived, arma, campo, valor) {
  if (campo !== "desemperrar" || !derived.eclesiastes || arma.grupo !== "tiro" || !emCombateNaSessao(sessao)) {
    return configuraArmaNaSessao(sessao, arma, campo, valor);
  }
  if (!estadoDaArma(sessao.propriedadesArmas, arma).emperrada) return sessao;
  const uso = gastaAcao(sessao, derived, tem(derived, "c161") ? "movimento" : "comum", { id: "desemperrar" });
  return uso.erro ? sessao : configuraArmaNaSessao(uso.sessao, arma, campo, valor);
}

export function planejaDisparoPistoleiro(sessao, derived, arma, selecao = {}) {
  const s = situacaoDisparoEcl(sessao, derived, arma);
  const { emperrar = 0, adjacente = false, ruptura = false, absoluto = false, horizonte = false } = selecao;
  if ((!s && (emperrar || adjacente || ruptura || absoluto || horizonte)) || (s && (
    !Number.isInteger(emperrar) || emperrar < 0 || emperrar > s.emperrar || emperrar % 2
    || (adjacente && !s.adjacente) || (ruptura && !s.ruptura) || (absoluto && !s.absoluto) || (horizonte && !s.horizonte)
  ))) return null;
  if (!s) return { arma, extras: [] };
  const pp = 3 * Number(absoluto) + 6 * Number(horizonte);
  const pe = ruptura ? 3 : 0;
  if (pp > preparoDisponivel(sessao, derived) || pe > peDisponivelEcl(sessao)) return null;
  const nivel = derived.habilidades.combatenteEcl.nivel;
  const passos = Number(adjacente) + (absoluto ? derived.maestria : 0)
    + (s.mira && s.calculado ? 3 + Math.floor((nivel - 9) / 3) : 0);
  const ajustada = ajustaBaseDisparo(arma, passos, !!s.mira && s.avancado);
  const faces = facesDaArma(arma);
  return {
    arma: ajustada, mira: s.mira, pe, pp, emperrar, horizonte,
    ignoraRD: ruptura ? 2 * derived.maestria : 0,
    impacto: s.impacto,
    extras: emperrar && faces ? [{ nome: "Sobrecarga", dados: emperrar / 2, faces, momento: "durante", multiplica: true }] : [],
  };
}

function ajustaBaseDisparo(arma, passos, dadoAvancado) {
  if (!passos && !dadoAvancado) return arma;
  const base = arma.gruposDano.filter((g) => g.nome === "Ataque" && !g.apenasCritico);
  const dadosBase = (g) => g.dadosBaseArma ?? g.dadosConcentraveis ?? g.dados;
  const dado = moverNivel({ dados: base.filter((g) => dadosBase(g)).map((g) => ({ qtd: dadosBase(g), faces: g.faces })),
    fixo: arma.fixoBase ?? 0 }, passos, { semTeto: true });
  const faces = maiorDadoDe(dado) || 4;
  const fixo = base.reduce((s, g) => s + (g.fixo ?? 0), 0) - (arma.fixoBase ?? 0) + dado.fixo;
  const novos = dado.dados.map(({ qtd, faces }, i) => ({ nome: "Ataque", dados: qtd, dadosConcentraveis: qtd,
    faces, fixo: i === 0 ? fixo : 0, momento: "durante", multiplica: true }));
  if (!novos.length && fixo) novos.push({ nome: "Ataque", dados: 0, faces, fixo });
  const extras = base.filter((g) => g.dados > dadosBase(g)).map((g) => ({ ...g, nome: "Dano Adicional",
    dados: g.dados - dadosBase(g), dadosConcentraveis: 0, fixo: 0 }));
  const avancado = dadoAvancado ? [{ nome: "Ataque", dados: 1, dadosConcentraveis: 1, faces, momento: "durante", multiplica: true }] : [];
  return { ...arma, dado: `d${faces}`, gruposDano: [...novos, ...avancado, ...extras, ...arma.gruposDano.filter((g) => !base.includes(g))] };
}

export function pagaDisparoPistoleiro(sessao, derived, arma, plano) {
  let paga = plano.pe ? gastaPe(sessao, plano.pe) : sessao;
  if (plano.pp) paga = alteraPreparo(paga, -plano.pp, derived.pontosPreparo);
  if (!plano.mira) return paga;
  const estado = combateCombatente(paga);
  const { [arma.id]: _mira, ...restantes } = estado.mirasPorArma;
  return { ...paga, combatenteEcl: { ...estado, mirasPorArma: restantes } };
}

import { emCombateNaSessao, gastaPe, peTempTotal } from "../../afty/ficha/ficha-sessao";
import { saldoParaUso } from "../../afty/ficha/ficha-modo-mesa";
import { rolarTeste } from "../../afty/ficha/ficha-rolagem";
import { testeComConsequencias } from "../../afty/ficha/ficha-conteudo-acesso";
import { combateCombatente, temPoderCombatente } from "./combate";

export function registraPercursoEscaramuca(sessao, derived, metros, evento) {
  const estado = combateCombatente(sessao);
  const percurso = estado.percursoEscaramuca;
  if (!emCombateNaSessao(sessao) || derived.habilidades?.combatenteEcl?.armaduraPesada || !Number.isFinite(metros)
    || metros <= 0 || !evento || percurso?.eventos.includes(evento)
    || !["c137", "passos_evasivos", "reflexos_acrobaticos"].some((id) => temPoderCombatente(derived, id))) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, percursoEscaramuca: {
    metros: (percurso?.metros ?? 0) + metros, eventos: [...(percurso?.eventos ?? []), evento],
  } } };
}

export function dadosEscaramucador(sessao, derived, arma, alcanceCurto) {
  if (!temPoderCombatente(derived, "c137") || derived.habilidades?.combatenteEcl?.armaduraPesada
    || (combateCombatente(sessao).percursoEscaramuca?.metros ?? 0) < 6
    || !(arma.id === "basico" || arma.escoposDano?.includes("atq:corpo") || alcanceCurto)) return [];
  return [{ nome: "Escaramuçador", dados: 1, faces: temPoderCombatente(derived, "c179") ? 12 : 8,
    momento: "durante", multiplica: true }];
}

export function preparaSucessoAtraiSucesso(sessao, derived) {
  const estado = combateCombatente(sessao);
  if (!emCombateNaSessao(sessao) || !temPoderCombatente(derived, "c095") || estado.sucessoAtraiSucesso
    || saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) < 6) return sessao;
  const paga = gastaPe(sessao, 6);
  return { ...paga, combatenteEcl: { ...estado, sucessoAtraiSucesso: "preparado" } };
}

export function registraCriticoBucaneiro(sessao, derived, resultado, hostil) {
  const estado = combateCombatente(sessao);
  if (!resultado?.critico || resultado.sucesso !== true || !hostil || estado.sucessoAtraiSucesso !== "preparado"
    || !temPoderCombatente(derived, "c095")) return sessao;
  return { ...sessao, combatenteEcl: { ...estado, sucessoAtraiSucesso: "ativo" } };
}

const temDoisPE = (sessao) => saldoParaUso(sessao, sessao.peAtual + peTempTotal(sessao)) >= 2;
const pericia = (d, id) => d.testes?.pericias?.find((p) => p.id === id);
export const periciaSemTreino = (p) => !!p && !["treinado", "mestre"].includes(p.prof);

export function pagaImproviso(sessao, derived, id) {
  return temPoderCombatente(derived, "improviso") && temDoisPE(sessao) && periciaSemTreino(pericia(derived, id))
    ? gastaPe(sessao, 2) : sessao;
}

export function testesDaSorte(sessao) {
  return (sessao.log ?? []).filter((r) => r.tipo === "teste" && r.periciaId && !r.desafiouSorte
    && r.tipoTeste !== "ataque" && !r.resistenciaId && r.sucesso !== true && !testeComConsequencias(r));
}

export function podeDesafiarSorte(sessao, derived, id, falhaConfirmada) {
  const teste = testesDaSorte(sessao).find((r) => r.id === id);
  return temPoderCombatente(derived, "c045") && temDoisPE(sessao) && teste && (teste.sucesso === false || falhaConfirmada);
}

export function desafiaSorte(sessao, derived, id, falhaConfirmada, rng = Math.random) {
  if (!podeDesafiarSorte(sessao, derived, id, falhaConfirmada)) return sessao;
  const teste = sessao.log.find((r) => r.id === id);
  const nova = rolarTeste({ rotulo: teste.rotulo, detalhe: teste.detalhe, bonus: teste.bonus,
    dados: teste.extras?.map(({ qtd, faces }) => ({ qtd, faces })), modo: teste.modo, cd: teste.cd,
    minimoNatural: teste.minimoNatural, margem: teste.margemCritico, periciaId: teste.periciaId,
    fontes: teste.fontes, contextoConteudo: teste.contextoConteudo, contextoTurno: teste.contextoTurno }, rng);
  return { ...gastaPe(sessao, 2), log: sessao.log.map((item) => item.id === id ? {
    ...nova, id, ts: teste.ts, desafiouSorte: true,
    rerrolagensClasse: [...(teste.rerrolagensClasse ?? []), { fonte: "Desafiar a Sorte", anterior: teste.total,
      novo: nova.total, manteveAnterior: false }],
  } : item) };
}

import { CONJURADOR_ECLESIASTES, BASE_MANIFESTACAO_REFINADA, idCj } from "../../eclesiastes/conjurador/catalogo";
import { TALENTO_SENTIDOS_AGUCADOS } from "../../eclesiastes/pacotes-nativos";
import { energiaDaSessao, usa } from "./ficha-uso";
import { jaAplicada, comOperacao, encerraAtivoNaSessao } from "./ficha-uso-estado";
import { gastaAcao, temCondicaoNaSessao } from "./ficha-acoes";
import { impedimentoParaAgirConteudo } from "./ficha-conteudo-acesso";
import {
  aplicaPeTemporario, defineCondicoes, normalizaConjuradorEcl, pagaCustoVida,
  PE_TEMP_CONJURADOR_ECL, registraConjuracaoEcl, registraFeiticoDano, registraRolagem, somaExaustaoEcl, somaFadigaEcl,
  temPoderConjuradorEcl,
} from "./ficha-sessao";
import { concentracaoParaCorrecaoEcl, corrigeConcentracaoEcl, rolaTesteDeConcentracao } from "./ficha-concentracao";
import { rolarDano, rolarTeste } from "./ficha-rolagem";
import { linhaSemMesaEcl } from "../../eclesiastes/feiticos/resumo";

const CJ = new Map([...CONJURADOR_ECLESIASTES, TALENTO_SENTIDOS_AGUCADOS].map((h) => [h.id, h]));
export const verbeteConjuradorEcl = (id) => CJ.get(id);
const inteiro = (n) => Number.isFinite(Number(n)) ? Math.trunc(Number(n)) : 0;
const bt = (d) => Math.max(1, inteiro(d.bt ?? d.maestria));
const metade = (d) => Math.floor(bt(d) / 2);
export const btConjuradorEcl = (d) => Math.max(2, inteiro(d.contextoDsl?.bt_conjurador));
const modTecnica = (d) => inteiro(d.contextoDsl?.mod_tecnica);
const estadoDe = (s) => s.conjuradorEcl ?? normalizaConjuradorEcl();
const comEstado = (s, campos) => ({ ...s, conjuradorEcl: { ...estadoDe(s), ...campos } });
const recusa = (sessao, erro, codigo = "conteudo-indisponivel") => ({ sessao, aplicado: false, erro, codigo });
const identidade = (s, p) => typeof p.opId !== "string" || !p.opId
  ? recusa(s, "Sem Identidade da Operação", "sem-opid")
  : jaAplicada(s, p.opId) ? { sessao: s, aplicado: false, repetida: true } : null;
const incapacitantes = ["Atordoado", "Inconsciente", "Paralisado", "Indefeso"];
const ganhaPe = (s, d, n) => ({ ...s, peAtual: Math.min(d.pe, s.peAtual + n) });
const faixa = (rotulo, max) => ({ rotulo, min: 1, max });
const cena = { por: "cena" }, rodada = { por: "rodada" };
const longa = () => 1;

export const USOS_CONJURADOR_ECL = Object.freeze({
  [BASE_MANIFESTACAO_REFINADA]: {},
  [idCj(3)]: {},
  [idCj(5)]: { acao: "reacao", longo: longa, recuperar: (d) => Math.max(1, metade(d)) },
  [idCj(6)]: { acao: "reacao", quantidade: faixa("PE", (d) => Math.min(3, metade(d))), pe: (_, v) => v, bonus: (_, v) => v },
  [idCj(7)]: {},
  [idCj(9)]: { limite: rodada, temporario: "zelo", valor: (d) => d.contextoDsl?.nivel_conjurador >= 13 ? 2 : 1 },
  [idCj(10)]: { pe: 1, limite: rodada, bonus: () => 1 },
  [idCj(13)]: { acao: "reacao", pe: 1, limite: rodada, bonus: () => 2 },
  [idCj(14)]: { acao: "reacao", pe: 1 },
  [idCj(15)]: { limite: rodada, quantidade: faixa("Aliados", metade), pe: (_, v) => v },
  [idCj(16)]: { acao: "livre", limite: cena, feitico: "primeiro" },
  [idCj(17)]: { limite: cena, teste: "familiar" },
  [idCj(19)]: {},
  [idCj(20)]: { acao: "reacao", limite: cena, pe: 3 },
  [idCj(23)]: {},
  [idCj(28)]: { limite: rodada, temporario: "soberania", quantidade: faixa("ND Base", () => Infinity), valor: (d, nd) => Math.min(bt(d), nd) },
  [idCj(33)]: { acao: "reacao", pe: 2, limite: (d) => ({ por: "cena", max: metade(d) }) },
  [idCj(34)]: { bonus: () => 2, resultado: true },
  [idCj(38)]: {}, [idCj(40)]: {}, [idCj(41)]: {},
  [idCj(42)]: { pe: 3, limite: rodada, consciente: true, teste: "remocao" },
  // A Ofensiva Irrestrita arma a RD ignorada da próxima conjuração de dano desta rodada (P6).
  [idCj(45)]: { acao: "movimento", ofensiva: true, bonus: (d) => 2 * bt(d) },
  [idCj(46)]: { limite: cena, vida: (d) => Math.floor(d.hp / 4), bonus: bt },
  [idCj(50)]: {},
  [idCj(51)]: { acao: "reacao", pe: 2 },
  [idCj(52)]: { quantidade: faixa("Criaturas Adicionais", metade), pe: (_, v) => 2 * v },
  [idCj(61)]: { acao: "livre", longo: longa, temporario: "ultimaReserva", valor: bt },
  [idCj(62)]: { acao: "comum" },
  [idCj(65)]: {},
  [idCj(70)]: { limite: rodada, pe: 1, teste: "concentracao", bonus: () => 2 },
  [idCj(71)]: {},
  [idCj(72)]: { longo: metade },
  [idCj(73)]: { limite: cena, teste: "correcao" },
  [idCj(74)]: { limite: cena },
  [idCj(75)]: { limite: cena },
  [idCj(79)]: { limite: cena, quantidade: faixa("Fadiga da Liberação", () => Infinity), refinaLiberacao: true },
  [idCj(81)]: { limite: cena, fadiga: 1, bonus: (d) => Math.floor(btConjuradorEcl(d) / 2) },
  [idCj(83)]: { limite: cena, vida: (d) => 2 * btConjuradorEcl(d), bonus: (d) => Math.floor(btConjuradorEcl(d) / 2) },
  [idCj(84)]: { longo: longa, exaustao: 1, bonus: btConjuradorEcl },
  [idCj(86)]: { acao: "bonus", pe: 2, duracao: { ate: "cena" }, arma: true },
  [idCj(87)]: { acao: "comum", acaoExtra: "bonus", limite: rodada, feitico: "imbuir", adicional: 2, ataque: true },
  [idCj(88)]: { acao: "bonus", pe: 2, limite: cena, feitico: "esgrimista", duracao: { ate: "cena" }, arma: true },
  [idCj(89)]: {},
  [idCj(95)]: { limite: rodada, bonus: () => 1 },
  [idCj(101)]: { acao: (d) => temPoderConjuradorEcl(d, idCj(107)) ? "bonus" : "comum", limite: cena, reserva: true },
  [idCj(102)]: { acao: "comum", longo: longa, recuperar: (d) => Math.max(1, bt(d) + Math.floor(modTecnica(d) / 2)), exaustao: 1 },
  [idCj(106)]: { acao: "comum", longo: longa, quantidade: faixa("PE a Recuperar", metade), sacrificio: true },
  [TALENTO_SENTIDOS_AGUCADOS.id]: { acao: "reacao", pe: 2, limite: rodada, duracao: { ate: "inicioDoProximoTurno" }, noAr: true },
});

export const USOS_TRATADOS_ECL = new Set([...Object.keys(USOS_CONJURADOR_ECL), ...[11, 21, 63, 104].map(idCj)]);

export function feiticosParaPoderEcl(derived, tipo) {
  return (derived.feiticos?.ecl ?? []).filter(({ calc }) => {
    const f = calc.feitico;
    if (f.natureza !== "ativo" || calc.bloqueios?.length) return false;
    if (tipo === "preparacao") return f.nd <= bt(derived);
    if (f.tipo !== "comum" || f.tecnicaMaxima) return false;
    if (tipo === "primeiro" || tipo === "esgrimista") {
      return calc.acao === "bonus" && f.alcance?.modo === "proprio" && (tipo === "primeiro" || (!calc.dano && !calc.cura && !calc.entrega?.area));
    }
    return tipo === "imbuir" && !!calc.dano && ["comum", "bonus"].includes(calc.acao)
      && f.alcance?.modo === "toque" && !calc.entrega?.area && !calc.entrega?.multiplos;
  });
}

export function testesParaFamiliarEcl(sessao) {
  return (sessao.log ?? []).filter((r) => r.tipo === "teste" && r.sucesso === false && !r.repetiuConjuradorEcl
    && ["ocultismo", "feiticaria", "percepcao"].includes(r.periciaId));
}

export function feiticosParaCorrecaoEcl(sessao, derived) {
  const ativos = concentracaoParaCorrecaoEcl(sessao)?.ativos ?? [];
  return (derived.feiticos?.ecl ?? []).filter(({ f }) => ativos.some((a) => a.origem === f.id));
}

export function custoDoPoderEcl(derived, id, valor, feiticoId, acertou = false) {
  const u = USOS_CONJURADOR_ECL[id];
  if (!u || (u.ataque && !acertou)) return 0;
  if (u.teste === "correcao") {
    return Math.ceil((derived.feiticos?.ecl?.find(({ f }) => f.id === feiticoId)?.calc.feitico.nd ?? 0) / 2);
  }
  const f = u.feitico && feiticosParaPoderEcl(derived, u.feitico).find(({ f }) => f.id === feiticoId);
  const custoF = f && derived.feiticos.lista?.find((x) => x.edicao === "eclesiastes" && x.id === feiticoId)?.custoPE;
  return (typeof u.pe === "function" ? u.pe(derived, valor) : u.pe ?? 0) + (custoF || f?.calc.pe?.total || 0) + (u.adicional ?? 0);
}

const CONDICOES_ADAPTACAO = new Set(["Agarrado", "Debilitado", "Enredado", "Envenenado", "Fraco", "Imóvel", "Lento", "Paralisado", "Petrificado"]);
export const condicoesParaOrganismoEcl = (sessao) => (sessao.condicoes ?? []).filter((c) => c?.id && CONDICOES_ADAPTACAO.has(c.nome));

function concedePeTemp(s, fonte, valor) {
  const id = PE_TEMP_CONJURADOR_ECL[fonte];
  const ganho = aplicaPeTemporario(s, [{ chave: id, valor }]);
  if (fonte === "soberania") return ganho;
  const turno = s.propriedadesArmas?.turno ?? 0;
  return comEstado(ganho, { peTempAteTurno: { ...estadoDe(s).peTempAteTurno, [id]: turno + (fonte === "zelo" ? 1 : 0) } });
}

function registra(s, pedido, verbete, detalhe, partes = {}) {
  const registro = { id: `${pedido.opId}:registro`, ts: Date.now(), tipo: "info", rotulo: verbete.nome, detalhe, ...partes };
  return { sessao: registraRolagem(s, registro), registro };
}

export function usaPoderEcl(sessao, derived, entrada = {}, pedido = {}) {
  const erro = identidade(sessao, pedido);
  if (erro) return erro;
  const id = entrada.id, u = USOS_CONJURADOR_ECL[id], verbete = CJ.get(id);
  if (!u || !temPoderConjuradorEcl(derived, id)) return recusa(sessao, "Poder Indisponível");
  const v = Number(entrada.valor ?? u.quantidade?.min ?? 0);
  if (u.quantidade && (!Number.isInteger(v) || v < u.quantidade.min || v > u.quantidade.max(derived))) {
    return recusa(sessao, `${u.quantidade.rotulo} Fora da Faixa`);
  }
  const feitico = u.feitico && feiticosParaPoderEcl(derived, u.feitico).find(({ f }) => f.id === entrada.feiticoId);
  if (u.feitico && !feitico && (!u.ataque || entrada.acertou)) return recusa(sessao, "Selecione o Feitiço");
  if ((u.arma || u.ataque) && !derived.tecnicasCombate?.armas?.includes(entrada.armaId)) return recusa(sessao, "Selecione uma Arma Escolhida");
  if (u.noAr && entrada.noAr !== true) return recusa(sessao, "Confirme Que Está no Ar");
  const correcao = u.teste === "correcao" && concentracaoParaCorrecaoEcl(sessao);
  if (u.teste === "correcao" && (!correcao || !feiticosParaCorrecaoEcl(sessao, derived).some(({ f }) => f.id === entrada.feiticoId))) {
    return recusa(sessao, "Selecione o Feitiço da Falha de Concentração");
  }
  if (id === idCj(16) && (sessao.rodada !== 1 || temCondicaoNaSessao(sessao, "Surpreso"))) return recusa(sessao, "Exige o Primeiro Turno Sem Surpresa");
  if (id === idCj(102) && sessao.peAtual * 2 >= derived.pe) return recusa(sessao, "Exige Menos da Metade dos PE");
  const estado = estadoDe(sessao);
  if (u.ofensiva && estado.ofensivaRodada === sessao.rodada) return recusa(sessao, "Ofensiva Já Preparada");
  const recupera = u.reserva ? estado.reservaEnergia : u.sacrificio ? v : u.recuperar?.(derived) ?? 0;
  if (u.reserva && !recupera) return recusa(sessao, "Reserva Vazia");
  const ganho = Math.max(0, Math.min(recupera, derived.pe - sessao.peAtual));
  if (recupera > 0 && !ganho) return recusa(sessao, "PE Já no Máximo");
  if (u.sacrificio && ganho !== v) return recusa(sessao, "PE Acima do Máximo");
  const vida = u.sacrificio ? 3 * v : u.vida?.(derived) ?? 0;
  if (vida && vida >= sessao.hpAtual) return recusa(sessao, "PV Insuficientes");
  const pe = custoDoPoderEcl(derived, id, v, entrada.feiticoId, entrada.acertou);
  const energia = feitico && (!u.ataque || entrada.acertou)
    ? { feiticoEcl: true, elemental: ["acido", "congelante", "chocante", "queimante", "sonico"].includes(feitico.calc.dano?.tipo) } : null;
  const acao = typeof u.acao === "function" ? u.acao(derived) : u.acao;
  const limite = typeof u.limite === "function" ? u.limite(derived) : u.limite;
  const idUso = id === idCj(83) ? idCj(81) : id;
  const original = u.teste === "familiar" && testesParaFamiliarEcl(sessao).find((t) => t.id === entrada.testeId);
  if (u.teste === "familiar" && (!estado.familiarPresente || !original)) return recusa(sessao, "Familiar ou Teste Indisponível");
  const remocao = u.teste === "remocao" && condicoesParaOrganismoEcl(sessao).find((c) => c.id === entrada.condicaoId);
  const tr = remocao && derived.testes?.resistencias?.find((r) => r.value === entrada.resistencia);
  const cd = Number(entrada.cd);
  if (u.teste === "remocao" && (!remocao || !tr || !Number.isInteger(cd) || cd < 1)) return recusa(sessao, "Selecione a Condição e o Teste de Remoção");
  const combateAmaldicoado = "combateAmaldicoado";
  let base = sessao;
  if (u.arma) {
    const anterior = id === idCj(86) ? idCj(88) : idCj(86);
    base = encerraAtivoNaSessao(sessao, anterior, "substituido");
  }
  const uso = usa(base, derived, {
    id: idUso, nome: verbete.nome, acao, limite, duracao: u.duracao, renova: !!u.duracao,
    acesso: impedimentoParaAgirConteudo,
    proibidoCom: u.consciente ? ["Inconsciente"] : incapacitantes,
    ...(u.longo ? { usos: derived.usosHabilidades?.[idUso] ?? { chave: `longo:uso:${idUso}`, max: u.longo(derived) } } : {}),
    emCombate: !!u.arma,
    ...(u.arma ? { efeitos: [{ tipo: "estado", id: combateAmaldicoado, valor: entrada.armaId, desliga: null }] } : {}),
    custo: { pe }, ...(energia ? { energia } : {}), cobranca: entrada.descontarPE ? "confirmada" : "manual",
  }, pedido);
  if (!uso.aplicado) return { ...uso, sessao };
  let s = uso.sessao;
  if (u.acaoExtra && entrada.acertou && pedido.registraAcao) {
    const extra = gastaAcao(s, derived, u.acaoExtra, { id });
    if (extra.erro) return recusa(sessao, extra.erro, extra.codigo);
    s = extra.sessao;
  }
  if (vida) s = pagaCustoVida(s, vida).sessao;
  if (u.sacrificio) s = comEstado(s, { pvSacrificados: estado.pvSacrificados + vida });
  if (ganho) s = ganhaPe(s, derived, ganho);
  if (u.reserva) s = comEstado(s, { reservaEnergia: estado.reservaEnergia - ganho });
  if (u.temporario) s = concedePeTemp(s, u.temporario, u.valor(derived, v));
  if (u.ofensiva) s = comEstado(s, { ofensivaRodada: s.rodada });
  if (u.fadiga) s = somaFadigaEcl(s, derived, u.fadiga);
  if (u.refinaLiberacao) s = somaFadigaEcl(s, derived, v - 1);
  if (u.exaustao) s = somaExaustaoEcl(s, derived, u.exaustao);
  if (u.resultado && entrada.nenhumFalhou === true) {
    s = defineCondicoes(s, [...s.condicoes.filter((c) => c?.id !== id), { id, nome: "Condenado", rodadas: null, ate: "cena", fonte: verbete.nome }]);
  }
  if (u.teste === "concentracao") {
    const r = rolaTesteDeConcentracao(s, derived, { bonusExtra: 2, opId: `${pedido.opId}:teste`, rng: entrada.rng });
    if (!r.aplicado) return recusa(sessao, r.erro, r.codigo);
    s = r.sessao;
  }
  if (correcao) s = corrigeConcentracaoEcl(s, derived, correcao, { rng: entrada.rng });
  if (original) {
    const nova = rolarTeste({ rotulo: original.rotulo, detalhe: original.detalhe, bonus: original.bonus, cd: original.cd,
      modo: original.modo, margem: original.margemCritico, dados: original.extras?.map(({ qtd, faces }) => ({ qtd, faces })) }, entrada.rng);
    s = { ...s, log: s.log.map((r) => r.id === original.id ? { ...r, ...nova, id: r.id, periciaId: r.periciaId, repetiuConjuradorEcl: true } : r) };
  }
  if (remocao) {
    const r = rolarTeste({ rotulo: tr.label, detalhe: remocao.nome, bonus: tr.bonus, dados: tr.dadosExtras, margem: tr.margemCritico, cd }, entrada.rng);
    if (r.sucesso) s = defineCondicoes(s, s.condicoes.filter((c) => c?.id !== remocao.id));
    s = registraRolagem(s, { ...r, consequenciasAplicadas: true });
  }
  if (energia) s = registraConjuracaoEcl(s, feitico.f.id);
  const bonus = u.bonus?.(derived, v);
  return { ...uso, ...registra(s, pedido, verbete, verbete.descricao.replace(/;\s*/g, ". "), { custo: uso.custo,
    fontes: [
      ...(bonus ? [{ label: "Bônus", valor: bonus }] : []),
      ...(ganho ? [{ label: "PE Recuperados", valor: ganho }] : []),
      ...(vida ? [{ label: "PV Sacrificados", valor: vida }] : []),
    ], feiticoId: feitico?.f.id, valor: v }) };
}

export function defineFamiliarPresenteEcl(sessao, derived, presente) {
  if (!temPoderConjuradorEcl(derived, idCj(11))) return sessao;
  return comEstado(sessao, { familiarPresente: presente === true });
}

export function usaFormaFamiliarEcl(sessao, derived, entrada, pedido = {}) {
  const erro = identidade(sessao, pedido);
  if (erro) return erro;
  const forma = derived.familiarEcl?.forma;
  const verbete = CJ.get(idCj(11));
  if (!temPoderConjuradorEcl(derived, verbete.id) || !estadoDe(sessao).familiarPresente
    || !derived.familiarEcl?.presente || !["corvo", "coruja"].includes(forma)) return recusa(sessao, "Familiar Indisponível");
  const alvo = entrada.alvo;
  const linha = forma === "corvo" && (alvo === "vontade"
    ? derived.testes?.resistencias?.find((r) => r.value === alvo) : derived.testes?.pericias?.find((p) => p.id === "ocultismo" && alvo === p.id));
  const toque = forma === "coruja" && (derived.feiticos?.ecl ?? []).find(({ f, calc }) => f.id === alvo
    && calc.feitico.natureza === "ativo" && calc.feitico.alcance?.modo === "toque" && !calc.bloqueios?.length);
  if (!linha && !toque) return recusa(sessao, "Selecione o Teste ou Feitiço");
  if (toque && !entrada.toqueOpcional) return recusa(sessao, "Confirme Que o Toque é Opcional");
  const uso = usa(sessao, derived, { id: `${verbete.id}:${forma}`, nome: verbete.nome, custo: { pe: 1 },
    cobranca: entrada.descontarPE ? "confirmada" : "manual", acesso: impedimentoParaAgirConteudo, proibidoCom: incapacitantes }, pedido);
  if (!uso.aplicado) return uso;
  let s = uso.sessao;
  if (linha) s = registraRolagem(s, rolarTeste({ rotulo: linha.label ?? linha.nome, modo: "vantagem", bonus: linha.bonus,
    dados: linha.dadosExtras, margem: linha.margemCritico, ...(alvo === "vontade" ? { resistenciaId: alvo } : { periciaId: alvo }) }, entrada.rng));
  const detalhe = linha ? linha.label ?? linha.nome : `${toque.f.nome} · Alcance 9 m`;
  return { ...uso, ...registra(s, pedido, verbete, detalhe, { custo: uso.custo, feiticoId: toque ? alvo : null }) };
}

export function preparaFeiticosEcl(sessao, derived, ids, pedido = {}) {
  const erro = identidade(sessao, pedido);
  if (erro) return erro;
  if (!temPoderConjuradorEcl(derived, idCj(104)) || !estadoDe(sessao).preparacaoDisponivel) return recusa(sessao, "Preparação Indisponível");
  const candidatos = feiticosParaPoderEcl(derived, "preparacao");
  if (ids.length !== 2 || new Set(ids).size !== 2 || ids.some((id) => !candidatos.some(({ f }) => f.id === id))) {
    return recusa(sessao, "Selecione Dois Feitiços Distintos");
  }
  const s = comEstado(comOperacao(sessao, { id: pedido.opId, tipo: "preparacao-feiticos-ecl" }), { preparacaoDisponivel: false, feiticosPreparados: [...ids] });
  return { ...registra(s, pedido, CJ.get(idCj(104)), candidatos.filter(({ f }) => ids.includes(f.id)).map(({ f }) => f.nome).join(", ")), aplicado: true };
}

export function feiticosParaInscricaoEcl(derived) {
  return (derived?.feiticos?.ecl ?? []).filter(({ calc }) => {
    const f = calc.feitico;
    return f.natureza === "ativo" && f.tipo === "comum" && !f.tecnicaMaxima && !calc.bloqueios?.length
      && ["comum", "bonus", "completa", "reacao"].includes(calc.acao)
      && !calc.duracao.sustentado && !calc.duracao.duradouro?.concentracao;
  });
}

export const inscricoesEclDe = (sessao) => estadoDe(sessao).inscricoes;
const nomeLimpo = (v) => typeof v === "string" ? v.trim() : "";

export function custoDaInscricaoEcl(derived, feitico) {
  const integral = feitico.calc.feitico.nd;
  const trabalho = temPoderConjuradorEcl(derived, idCj(64)) ? Math.max(1, Math.ceil(integral / 2)) : integral;
  return { pe: trabalho, dias: trabalho };
}

/** A origem externa traz sua própria ficha, seu pagamento e seus parâmetros de conjuração. */
export function inscreveFeiticoEcl(sessao, derived, entrada = {}, pedido = {}) {
  const erro = identidade(sessao, pedido);
  if (erro) return erro;
  if (!temPoderConjuradorEcl(derived, idCj(63))) return recusa(sessao, "Inscrição Indisponível");
  const objeto = nomeLimpo(entrada.objeto), inscricoes = inscricoesEclDe(sessao);
  if (!objeto) return recusa(sessao, "Informe o Objeto");
  if (inscricoes.some((i) => i.objeto.toLocaleLowerCase("pt-BR") === objeto.toLocaleLowerCase("pt-BR"))) return recusa(sessao, "Objeto Já Inscrito");
  const max = btConjuradorEcl(derived);
  if (inscricoes.length >= max) return recusa(sessao, "Limite de Inscrições Atingido");
  const origem = entrada.origem;
  const outro = !!origem;
  const transcendente = outro && temPoderConjuradorEcl(derived, idCj(68)) && entrada.transcendente === true;
  if (outro && (!nomeLimpo(origem.id) || !origem.sessao || !origem.derived || !temPoderConjuradorEcl(derived, idCj(67)))) {
    return recusa(sessao, "Ressonância Indisponível");
  }
  if (outro && inscricoes.filter((i) => i.conjuradorOriginal).length >= Math.floor(max / 2)) return recusa(sessao, "Limite de Inscrições de Terceiros Atingido");
  const designado = outro ? (transcendente ? null : origem.id) : nomeLimpo(entrada.designado) || null;
  if (!outro && designado && !temPoderConjuradorEcl(derived, idCj(66))) return recusa(sessao, "Inscrição Compartilhada Indisponível");
  const dOrigem = origem?.derived ?? derived;
  const feitico = feiticosParaInscricaoEcl(dOrigem).find(({ f }) => f.id === entrada.feiticoId);
  if (!feitico || entrada.liberacao || entrada.ritual) return recusa(sessao, "Feitiço Inelegível para Inscrição");
  // Congela sem os bônus de uma conjuração (Ciclagem, Esplendor, Supremacia, Ofensiva), que a Inscrição não leva (P6).
  const linha = linhaSemMesaEcl(dOrigem.feiticos.lista?.find((f) => f.edicao === "eclesiastes" && f.id === feitico.f.id));
  if (!linha) return recusa(sessao, "Parâmetros do Feitiço Indisponíveis");
  const custo = custoDaInscricaoEcl(derived, feitico);
  const pagadora = origem?.sessao ?? sessao;
  const verbete = CJ.get(idCj(63));
  if (energiaDaSessao(pagadora) < custo.pe) return recusa(sessao, "PE Insuficientes");
  const uso = usa(pagadora, dOrigem, { id: verbete.id, nome: verbete.nome, custo: { pe: custo.pe },
    cobranca: entrada.descontarPE ? "confirmada" : "manual", acesso: impedimentoParaAgirConteudo }, pedido);
  if (!uso.aplicado) return outro ? { ...uso, sessao } : uso;
  const calc = feitico.calc;
  const inscricao = structuredClone({
    id: pedido.opId, objeto, feiticoId: feitico.f.id, versao: feitico.f, designado, transcendente,
    conjuradorOriginal: origem?.id ?? null,
    parametros: {
      nd: calc.feitico.nd, acao: calc.acao, alcance: calc.entrega.alcance, duracao: calc.duracao, diasDeTrabalho: custo.dias,
      requisitos: calc.feitico.requisitos, fadiga: calc.feitico.fadiga, exaustao: calc.feitico.exaustao,
      bt: calc.bt, btConjurador: btConjuradorEcl(dOrigem), modTecnica: modTecnica(dOrigem), linha,
    },
  });
  const s = outro ? comOperacao(sessao, { id: pedido.opId, tipo: "inscricao-ecl" }) : uso.sessao;
  return { ...uso, ...registra(comEstado(s, { inscricoes: [...inscricoes, inscricao] }), pedido, verbete,
    `${objeto} · ${linha.nome}`, { custo: uso.custo }), inscricao, ...(outro ? { sessaoOrigem: uso.sessao } : {}) };
}

export function desfazInscricaoEcl(sessao, derived, inscricaoId, pedido = {}) {
  const erro = identidade(sessao, pedido);
  if (erro) return erro;
  const inscricoes = inscricoesEclDe(sessao);
  if (!derived?.eclesiastes || !inscricoes.some((i) => i.id === inscricaoId)) return recusa(sessao, "Inscrição Indisponível");
  const s = comEstado(sessao, { inscricoes: inscricoes.filter((i) => i.id !== inscricaoId) });
  return { aplicado: true, sessao: comOperacao(s, { id: pedido.opId, tipo: "desfaz-inscricao-ecl" }) };
}

/** O resultado da mesa só decide a resolução. Qualquer tentativa válida consome o objeto. */
export function liberaInscricaoEcl(sessao, derived, entrada = {}, pedido = {}) {
  const erro = identidade(sessao, pedido);
  if (erro) return erro;
  const inscricao = inscricoesEclDe(sessao).find((i) => i.id === entrada.inscricaoId);
  if (!derived?.eclesiastes || !inscricao) return recusa(sessao, "Inscrição Indisponível");
  const outro = !!inscricao.designado;
  const ativador = entrada.ativador;
  if (outro ? ativador?.id !== inscricao.designado || !ativador.sessao || !ativador.derived || ativador.derived.semEnergia : !!ativador) {
    return recusa(sessao, "Ativador Indisponível");
  }
  const p = inscricao.parametros;
  const verbete = CJ.get(idCj(63));
  const uso = usa(ativador?.sessao ?? sessao, ativador?.derived ?? derived, {
    id: `inscricao:${inscricao.id}`, nome: verbete.nome, acao: p.acao, acesso: impedimentoParaAgirConteudo, proibidoCom: incapacitantes,
  }, pedido);
  if (!uso.aplicado) return outro ? { ...uso, sessao } : uso;
  if (outro && !ativador.derived.eclesiastes) return recusa(sessao, "Ativador Indisponível");
  const sucesso = entrada.sucesso !== false && (!p.requisitos?.length || entrada.requisitosAtendidos === true);
  const dAtivador = ativador?.derived ?? derived;
  let liberada = somaExaustaoEcl(somaFadigaEcl(uso.sessao, dAtivador, p.fadiga), dAtivador, p.exaustao);
  const rolagens = [];
  if (sucesso && entrada.rolar !== false) {
    for (const r of p.linha.rolagens ?? []) {
      if (r.continuacao) continue;
      const vezes = Math.max(1, r.vezes ?? 1);
      for (let n = 0; n < vezes; n++) {
        const rolagem = rolarDano({ ...r, rotulo: p.linha.nome, detalhe: r.rotulo }, entrada.rng);
        rolagens.push(rolagem);
        liberada = registraRolagem(liberada, rolagem);
      }
    }
    if (rolagens.some((r) => r.tom === "dano")) liberada = registraFeiticoDano(liberada, inscricao.feiticoId, { conjuracao: false });
  }
  const registro = registra(liberada, pedido, verbete, `${inscricao.objeto} · ${p.linha.nome} · ${sucesso ? "Liberado" : "Falhou"}`);
  const s = outro ? comOperacao(sessao, { id: pedido.opId, tipo: "libera-inscricao-ecl" }) : registro.sessao;
  return { ...uso, registro: registro.registro, sessao: comEstado(s, { inscricoes: inscricoesEclDe(sessao).filter((i) => i.id !== inscricao.id) }),
    ...(outro ? { sessaoAtivadora: registro.sessao } : {}), inscricao, parametros: p, sucesso, rolagens };
}

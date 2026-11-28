/* ============================================================
   OS USOS DO SUPORTE DO ECLESIASTES (P4, 2026-11-28)
   ============================================================
   A Inspiração e os poderes do rework (catálogo em `src/systems/eclesiastes/suporte/catalogo.js`) na Ficha e no Encontro.
   Plano aprovado em `C:/Projetos/Grimorio/PLANO-APROVADO-SUPORTE-ECLESIASTES.md`, parte E e a coluna "Como entra".

   Tudo passa pelo contrato de uso (`usa`, ficha-uso.js): ação, custo, limite por rodada, turno ou cena, e o anel de operações.
   A cobrança é manual por padrão (`Descontar PE` liga a confirmada), como o resto do motor.

   ⚠ A INSPIRAÇÃO TEM DOIS LADOS NA SESSÃO DO SUPORTE:
     • o estado `inspiracaoAtiva` (afty-combate.js) com o bônus N, que o DSL lê como `inspiracao_ativa` e que a Inspiração
       Imponente e o Golpe Amaldiçoado exigem;
     • com a Inspiração de Batalha, o registro de Fonte Externa do próprio bônus (`rec`, `tipoFonte: "catalogo"`, origem
       `habilidade:sup_ecl_inspiracao`). É o MESMO formato que o aliado recebe pelo Encontro e pelo Pacote, então o Pacote do
       próprio Suporte não dobra (a regra "a mesma Habilidade vale uma vez" de `ficha-recebidos.js`), e o bônus vale fora de
       combate, onde a bancada zera os estados.
   O uso dura até o fim da cena (`duracao: { ate: "cena" }`): o fim do combate o encerra, e o registro do próprio bônus sai junto.
   No aliado, o registro sai no Descanso ou no Encerrar dele (autor, 2026-11-28, "Descanso ou Encerrar").

   ⚠ VOZ LÍMPIDA (autor, 2026-11-28): tira 1 PE de cada uso que afeta aliados, uma vez por uso, sem ficar abaixo de 0, e não
   mexe no que se baseia no PE pago (o bônus do Gritar Ordens e do Orgulho sai do PE declarado). Os usos marcados são os que
   miram aliado e as curas em aliado (Comunhão Vital e Cuidado de Reserva quando o alvo é aliado).

   ⚠ ALVO NO ENCONTRO. Sem posição: o Suporte escolhe quem está no alcance e confirma. O caminho do Encontro é o do P2
   (`operarComAlvo`, `operarComGrupo`): a função recebe a sessão viva do aliado e devolve `sessaoAlvo`/`sessoesAlvo` mais os
   efeitos serializáveis (`efeitosAlvo`, ficha/efeito-em-aliado.js). O que depende da sessão viva do aliado (repetir a rolagem
   dele, restaurar a Alma) devolve `soDireto: true`.
   ============================================================ */
import { usa } from "./ficha-uso";
import { jaAplicada, comOperacao, comUso, usoDe } from "./ficha-uso-estado";
import { rolarTeste, rolarDano, rolarDados } from "./ficha-rolagem";
import { registraRolagem, aplicaCura, aplicaPeTemporario, defineCondicoes, usosGastosDe, marcaUso, curaAlma } from "./ficha-sessao";
import { melhorRolagem } from "./ficha-ataque";
import { aplicarEfeitosEmAliado } from "./efeito-em-aliado";
import { impedimentoParaAgirConteudo, testeComConsequencias } from "./ficha-conteudo-acesso";
import { recursosDeEspecializacao } from "./ficha-especializacoes";
import { recursoDeCuraConteudo } from "../afty-cura";

const inteiro = (n) => Math.max(0, Math.floor(Number(n) || 0));
const recusa = (sessao, erro, codigo = "conteudo-indisponivel") => ({ sessao, aplicado: false, erro, codigo });
const identifica = (s, p) => typeof p?.opId !== "string" || !p.opId ? recusa(s, "Sem Identidade da Operação", "sem-opid")
  : jaAplicada(s, p.opId) ? { sessao: s, aplicado: false, repetida: true } : null;
const proibidoCom = ["Atordoado", "Inconsciente", "Paralisado", "Indefeso"];
const lista = (x) => (Array.isArray(x) ? x : []);

/* ============================================================ */
/* A FICHA                                                       */
/* ============================================================ */
/** O id efetivo (com o prefixo do addon, se houver) de um poder do rework que a ficha tem e alcança, ou null. */
export function habilidadeEcl(derived, id) {
  const fora = new Set(lista(derived?.habilidades?.inacessiveis));
  return lista(derived?.habilidades?.efetivas).find((h) => String(h).replace(/^.*__/, "") === id && !fora.has(h)) ?? null;
}
export const temEcl = (derived, id) => !!habilidadeEcl(derived, id);
/** A ficha tem algum poder do Suporte do Eclesiastes? */
export const ehSuporteEcl = (derived) => lista(derived?.habilidades?.efetivas).some((h) => String(h).replace(/^.*__/, "").startsWith("sup_ecl_"));

const btDe = (d) => inteiro(d?.contextoDsl?.bt ?? d?.maestria);
const modDe = (d, attr) => Math.trunc(Number(d?.contextoDsl?.[`mod_${attr}`] ?? d?.mods?.[attr]) || 0);
const nivelSuporteDe = (d) => inteiro(d?.contextoDsl?.nivel_suporte);
const modSuporteDe = (d) => Math.trunc(Number(d?.contextoDsl?.mod_suporte) || 0);

/** O alcance da Inspiração que o derive calculou, com as partes do hover. 9 m de referência numa ficha sem o derive novo. */
export const alcanceInspiracaoEcl = (derived) => derived?.alcanceInspiracao ?? { valor: 9, partes: [{ label: "Inspiração (Referência)", valor: 9 }] };

/* ============================================================ */
/* CUSTO E VOZ LÍMPIDA                                           */
/* ============================================================ */
/** O custo em PE com as partes do hover. `afeta`: o uso afeta aliados, e a Voz Límpida tira 1 (nunca abaixo de 0). */
export function custoComVozEcl(derived, partes, afeta) {
  const base = partes.reduce((s, p) => s + (Number(p.valor) || 0), 0);
  const voz = afeta && base > 0 && temEcl(derived, "sup_ecl_voz_limpida");
  const todas = voz ? [...partes, { label: "Voz Límpida", valor: -1 }] : partes;
  return { valor: Math.max(0, base - (voz ? 1 : 0)), partes: todas.filter((p) => p.valor !== 0 || p.texto) };
}

/* ============================================================ */
/* A INSPIRAÇÃO                                                  */
/* ============================================================ */
export const INSPIRACAO_ECL = "sup_ecl_inspiracao";
export const ORIGEM_INSPIRACAO_ECL = "habilidade:sup_ecl_inspiracao";
/** O registro do próprio bônus, com id fixo: reativar renova, e o Pacote do próprio Suporte disputa com ele pelo maior. */
export const REGISTRO_PROPRIO_INSPIRACAO = "inspiracao-ecl:proprio";
/* "Na primeira vez que você ativa Inspiração em cada combate": a chave `cena:` volta a zero no começo do combate (`iniciaCombate`). */
export const CHAVE_ESPIRITUOSA = "cena:inspiracao_espirituosa";
const CHAVE_APRESENTACAO = "cena:apresentacao_impactante";

/** "Para cada ponto de BT acima de +2, você pode gastar 2 PE adicionais [...] para aumentar esse bônus em +1." */
export const degrausMaxInspiracaoEcl = (derived) => Math.max(0, btDe(derived) - 2);
export const bonusInspiracaoEcl = (degraus) => 1 + inteiro(degraus);

/** 2 PE mais 2 PE por degrau, menos a Voz Límpida (a Inspiração afeta aliados). */
export function custoInspiracaoEcl(derived, degraus) {
  const d = inteiro(degraus);
  return custoComVozEcl(derived, [{ label: "Inspiração", valor: 2 }, { label: `Degraus (${d})`, valor: 2 * d }], true);
}

/**
 * O que a Inspiração de bônus N dá a quem está sob ela, pelos poderes do Suporte:
 *   `beneficios` no formato do registro de Fonte Externa (os canais do Pacote): perícias, acerto e TR, o dano (Marcial), a
 *   Defesa (Resoluta) e a CD (Poderosa)
 *   `pv` (Revigorante, 5 × N ao ativar) e `pe` (Espirituosa, N na primeira ativação do combate)
 *   `textos` da Antifeitiçaria, que a mesa resolve
 * O Invencível é um benefício (`ignoraPrimeiroDano`, P7): o primeiro dano da cena de quem está sob a Inspiração é zerado.
 */
export function beneficiosInspiracaoEcl(derived, n) {
  const tem = (id) => temEcl(derived, id);
  const beneficios = [
    { canal: "bonusPericia", valor: n }, { canal: "bonusAcerto", valor: n }, { canal: "bonusTR", valor: n },
    ...(tem("sup_ecl_inspiracao_marcial") ? [{ canal: "danoBonus", valor: n }] : []),
    ...(tem("sup_ecl_inspiracao_resoluta") ? [{ canal: "defesa", valor: n }] : []),
    ...(tem("sup_ecl_inspiracao_poderosa") && n >= 2 ? [{ canal: "cd", valor: Math.floor(n / 2) }] : []),
    ...(tem("sup_ecl_inspiracao_invencivel") ? [{ canal: "ignoraPrimeiroDano", valor: 1 }] : []),
  ];
  const textos = [
    ...(tem("sup_ecl_inspiracao_antifeiticaria") ? [{ label: "Inspiração Antifeitiçaria", texto: "Pode Repetir um TR Recém-Realizado Contra Efeitos Amaldiçoados" }] : []),
  ];
  return {
    beneficios,
    pv: tem("sup_ecl_inspiracao_revigorante") ? 5 * n : 0,
    pe: tem("sup_ecl_inspiracao_espirituosa") ? n : 0,
    textos,
  };
}

/** Os efeitos serializáveis que um receptor da Inspiração recebe. `proprio`: o Suporte com a Inspiração de Batalha. */
function efeitosDaInspiracao(derived, n, { emissorNome, emissorId, primeira, opId, proprio, alcance }) {
  const b = beneficiosInspiracaoEcl(derived, n);
  const sufixo = proprio ? "" : ` · ${emissorNome}`;
  const instancia = {
    id: proprio ? REGISTRO_PROPRIO_INSPIRACAO : `inspiracao-ecl:${emissorId ?? "emissor"}`,
    tipoFonte: "catalogo", origemId: ORIGEM_INSPIRACAO_ECL, origemNome: "Inspiração", somaPresumida: false,
    ...(proprio ? {} : { aplicadoPor: emissorNome }),
    beneficios: b.beneficios, rodadas: null, terminaNoDescanso: true,
  };
  const linha = { id: `${opId}:inspiracao:${proprio ? "proprio" : emissorId ?? "emissor"}`, ts: Date.now(), tipo: "info",
    rotulo: "Inspiração", detalhe: `+${n} em Perícias, Acerto e TR${sufixo}`,
    fontes: [{ label: "Inspiração", valor: n }, ...(alcance ? [{ label: "Alcance", texto: `${alcance} m` }] : []), ...b.textos] };
  return [
    { tipo: "buff", instancia },
    ...(b.pv ? [{ tipo: "pvTemporario", fonte: `Inspiração Revigorante${sufixo}`, valor: b.pv }] : []),
    ...(b.pe && primeira ? [{ tipo: "peTemporario", fonte: `Inspiração Espirituosa${sufixo}`, valor: b.pe }] : []),
    { tipo: "registro", linha },
  ];
}

/** A Inspiração está ativa na sessão do Suporte? Devolve o bônus N, ou 0. */
export function inspiracaoAtivaEcl(sessao) {
  const ativo = usoDe(sessao).ativos[INSPIRACAO_ECL] ?? Object.values(usoDe(sessao).ativos).find((a) => String(a.id).replace(/^.*__/, "") === INSPIRACAO_ECL);
  return ativo ? bonusInspiracaoEcl(ativo.parametros?.degraus) : 0;
}

/**
 * Ativa a Inspiração. `grupo` (Encontro) é a lista `[{ id, sessao, derived }]` do `operarComGrupo`, sem a origem.
 * entrada: `{ degraus, descontarPE, comoMovimento, todosEmAlcance, voceId, emissorNome, turnoEmCurso }`.
 */
export function usaInspiracaoEcl(sessao, derived, entrada = {}, pedido = {}, grupo = null) {
  const g = identifica(sessao, pedido); if (g) return g;
  const real = habilidadeEcl(derived, INSPIRACAO_ECL);
  if (!real) return recusa(sessao, "Inspiração Indisponível");
  const max = degrausMaxInspiracaoEcl(derived);
  const degraus = Number(entrada.degraus ?? 0);
  if (!Number.isInteger(degraus) || degraus < 0 || degraus > max) return recusa(sessao, "Degraus Fora do Limite");
  const aliados = lista(grupo).filter((a) => a.id !== entrada.voceId);
  if (aliados.length && entrada.todosEmAlcance !== true) return recusa(sessao, "Confirme os Aliados no Alcance");
  const batalha = temEcl(derived, "sup_ecl_inspiracao_de_batalha");
  const primeiraRodada = !!sessao.combate?.ativo && inteiro(sessao.rodada) <= 1;
  if (entrada.comoMovimento && !(batalha && primeiraRodada)) return recusa(sessao, "Ação de Movimento Só na Primeira Rodada com Inspiração de Batalha");
  const n = bonusInspiracaoEcl(degraus);
  const custo = custoInspiracaoEcl(derived, degraus);
  const uso = usa(sessao, derived, {
    id: real, nome: "Inspiração", acao: entrada.comoMovimento ? "movimento" : "comum", proibidoCom, acesso: impedimentoParaAgirConteudo,
    renova: true, duracao: { ate: "cena" }, custo: { pe: custo.valor }, cobranca: entrada.descontarPE ? "confirmada" : "manual",
    parametros: [{ id: "degraus", tipo: "faixa", min: 0, max, rotulo: "Degraus" }],
    efeitos: [{ tipo: "estado", id: "inspiracaoAtiva", valor: n }],
  }, { ...pedido, parametros: { degraus } });
  if (!uso.aplicado) return uso;
  let s = uso.sessao;
  const b = beneficiosInspiracaoEcl(derived, n);
  const primeira = b.pe > 0 && !usosGastosDe(s, CHAVE_ESPIRITUOSA);
  if (primeira) s = { ...s, usos: { ...(s.usos ?? {}), [CHAVE_ESPIRITUOSA]: 1 } };
  const alcance = alcanceInspiracaoEcl(derived).valor;
  const emissorNome = String(entrada.emissorNome || derived?.nome || "Suporte");
  const base = { emissorNome, emissorId: entrada.voceId ?? null, primeira, opId: pedido.opId, alcance };

  // O registro do Suporte, com a conta do custo no hover.
  s = registraRolagem(s, { id: `${pedido.opId}:registro`, ts: Date.now(), tipo: "info", rotulo: "Inspiração Ativa",
    detalhe: `+${n} · ${alcance} m${aliados.length ? ` · ${aliados.length} ${aliados.length === 1 ? "Aliado" : "Aliados"}` : ""}`,
    fontes: [...custo.partes.map((p) => ({ ...p, label: `Custo: ${p.label}` })), { label: "Bônus", valor: n }], custo: uso.custo });
  /* Apresentação Impactante: os inimigos rolam dois dados e usam o pior, uma vez por cena. Quem resolve é o narrador. */
  if (temEcl(derived, "sup_ecl_apresentacao_impactante") && !usosGastosDe(s, CHAVE_APRESENTACAO)) {
    s = registraRolagem({ ...s, usos: { ...(s.usos ?? {}), [CHAVE_APRESENTACAO]: 1 } }, { id: `${pedido.opId}:apresentacao`, ts: Date.now(),
      tipo: "info", rotulo: "Apresentação Impactante", detalhe: "Inimigos no Alcance: Pior de Dois Dados no Próximo Ataque ou TR da Cena",
      fontes: [{ label: "Apresentação Impactante", texto: "Uma Vez por Cena" }, { label: "Alcance", texto: `${alcance} m` }] });
  }
  // O próprio bônus, só com a Inspiração de Batalha. Sai com o uso (o encerramento desfaz o registro).
  if (batalha) {
    s = aplicarEfeitosEmAliado(s, derived, efeitosDaInspiracao(derived, n, { ...base, proprio: true }));
    s = comUso(s, (u) => (u.ativos[real]
      ? { ...u, ativos: { ...u.ativos, [real]: { ...u.ativos[real], efeitos: [...u.ativos[real].efeitos, { tipo: "buff", id: REGISTRO_PROPRIO_INSPIRACAO }] } } }
      : u));
  }
  const sessoesAlvo = Object.create(null), efeitosAlvo = Object.create(null);
  for (const a of aliados) {
    const efeitos = efeitosDaInspiracao(derived, n, base);
    efeitosAlvo[a.id] = efeitos;
    sessoesAlvo[a.id] = aplicarEfeitosEmAliado(a.sessao, a.derived, efeitos, { aplicadorId: entrada.voceId, turnoEmCurso: entrada.turnoEmCurso });
  }
  return { ...uso, sessao: s, bonus: n, custoPartes: custo.partes, ...(grupo ? { sessoesAlvo, efeitosAlvo } : {}) };
}

/* ============================================================ */
/* OS DEMAIS PODERES: a tabela                                   */
/* ============================================================ */
/*
 * Uma linha por poder com uso (coluna "U" e "N" do plano). Campos:
 *   acao        "comum", "bonus", "movimento", "reacao" ou "livre" (null: sem ação própria, o gatilho é de outro uso)
 *   pe          o custo, número ou `(derived, valores, alvos) => partes`
 *   afeta       afeta aliados: a Voz Límpida tira 1
 *   limite      { por: "rodada" | "turno" | "cena" }
 *   usos        (derived) => { chave, max }
 *   duracao     a do contrato de uso (o uso fica ativo, como o Xadrez de Batalha)
 *   destino     "aliado" (um, opcional) ou "grupo" (vários, opcional) no Encontro
 *   parametros  (derived) => [{ id, tipo: "faixa", min, max, rotulo }]
 *   exige       (sessao, derived, valores) => motivo ou null
 *   aplica      ({ s, derived, valores, entrada, pedido, alvos }) => { sessao, efeitosPorAlvo?, detalhe?, fontes?, rolagem?, soDireto? }
 *   detalhe     o texto curto do histórico, quando `aplica` não dá outro
 * Os poderes "N" só cobram, registram e mostram o texto: a resolução é da mesa. Os "G" usam as extensões do motor (P7).
 */
const pe = (valor, label = "Custo") => () => [{ label, valor }];
const ESTRATEGISTA_MAX = (d) => Math.max(1, modDe(d, "inteligencia"));
const testeDePericia = (derived, id) => derived?.testes?.pericias?.find((p) => p.id === id) ?? null;

/** O teste de uma perícia, para os poderes de Performance e a Guerra. */
function rolaPericia(derived, id, rotulo, cd, rng) {
  const p = testeDePericia(derived, id);
  return rolarTeste({ rotulo, detalhe: p?.nome ?? p?.label ?? null, bonus: p?.bonus ?? 0, dados: p?.dadosExtras ?? [],
    margem: p?.margemCritico ?? 20, cd, periciaId: id }, rng);
}
const performance = (base) => ({
  parametros: () => [{ id: "custoFeitico", tipo: "faixa", min: 0, max: 99, rotulo: "Custo do Feitiço" }],
  aplica: ({ derived, valores, entrada }) => {
    const cd = base + inteiro(valores.custoFeitico);
    const rolagem = rolaPericia(derived, "performance", "Performance", cd, entrada.rng);
    return { rolagem: { ...rolagem, consequenciasAplicadas: true }, detalhe: `Performance ${rolagem.total} Contra CD ${cd}: ${rolagem.sucesso ? "Passou" : "Falhou"}`,
      fontes: [{ label: "CD Base", valor: base }, { label: "Custo do Feitiço", valor: inteiro(valores.custoFeitico) }] };
  },
});

export const USOS_SUPORTE_ECL = {
  sup_ecl_xadrez_de_batalha: { acao: "movimento", pe: pe(3), duracao: { ate: "cena" }, detalhe: "Oponente Analisado Até o Fim da Cena" },
  sup_ecl_criar_oportunidade: { acao: null, pe: pe(1),
    aplica: ({ entrada }) => {
      const rolagem = rolarDano({ rotulo: "Criar Oportunidade", detalhe: "Dano Adicional", dados: 1, faces: 10 }, entrada.rng);
      return { rolagem, detalhe: null };
    } },
  sup_ecl_quebrar_o_ritmo: { acao: "reacao", pe: pe(3),
    aplica: ({ derived }) => ({ detalhe: `Vontade Contra CD ${inteiro(derived?.cd)}`, fontes: [{ label: "Sua CD", valor: inteiro(derived?.cd) }] }) },
  sup_ecl_lider_impiedoso: { acao: null, pe: pe(0),
    aplica: ({ s, derived }) => ({ sessao: { ...s, peAtual: Math.min(inteiro(derived?.pe), inteiro(s.peAtual) + 1) }, detalhe: "Recuperou 1 PE" }) },
  sup_ecl_liderar_pelo_exemplo: { acao: null, pe: pe(3), afeta: true, duracao: { ate: "inicioDoProximoTurno" },
    detalhe: "Aliados no Alcance Podem Usar o Seu Resultado" },
  sup_ecl_negacao_critica: { acao: "reacao", pe: pe(6), alcanceInspiracao: true,
    usos: (d) => ({ chave: "cena:sup_ecl_negacao_critica", max: 1 + Math.floor(btDe(d) / 2) }),
    detalhe: "Falha Crítica Negada" },
  sup_ecl_interferencia: { acao: "reacao", pe: pe(3), alcanceInspiracao: true, detalhe: "Inimigo Refaz o Teste e Usa o Menor" },
  sup_ecl_ordens_de_engajamento: { acao: null, pe: pe(3), afeta: true, limite: { por: "rodada" }, destino: "aliado",
    detalhe: "Aliado Pode Atacar a Criatura Analisada" },
  sup_ecl_operacoes_combinadas: { acao: null, pe: pe(3), detalhe: "Ataque Junto do Aliado" },
  sup_ecl_resposta_coordenada: { acao: "reacao", pe: pe(3), afeta: true, limite: { por: "cena" }, destino: "aliado",
    detalhe: "Aliado Realiza Outra Reação" },
  sup_ecl_dividir_impacto: { acao: "reacao", pe: pe(3), detalhe: "Metade do Dano do Aliado para Você" },
  sup_ecl_danca_das_laminas: { acao: null, pe: pe(3), limite: { por: "rodada" }, detalhe: "Ataque Corpo a Corpo como Ação Livre" },
  sup_ecl_punicao_amaldicoada: { acao: null, pe: pe(3), limite: { por: "rodada" }, detalhe: "Ataque como Ação Livre" },
  sup_ecl_instigar_violencia: { acao: null, pe: pe(3), afeta: true, destino: "aliado", limitePorAlvo: "rodada",
    detalhe: "Aliado Faz Mais um Ataque" },
  sup_ecl_inspirar_gloria: { acao: null, pe: pe(6), afeta: true, limite: { por: "rodada" }, destino: "aliado", limitePorAlvo: "cena",
    aplica: ({ alvos, pedido, entrada }) => ({
      detalhe: "Ação Comum Adicional no Próximo Turno do Aliado",
      efeitosPorAlvo: Object.fromEntries(alvos.map((a) => [a.id, [
        efeitoDeAcao("sup_ecl_inspirar_gloria", "Inspirar Glória", "acoesComuns", a.id, pedido.opId, entrada.emissorNome),
        { tipo: "registro", linha: { id: `${pedido.opId}:gloria:${a.id}`, ts: Date.now(), tipo: "info", rotulo: "Inspirar Glória",
          detalhe: "Ação Comum Adicional no Próximo Turno", fontes: [{ label: "Inspirar Glória", texto: "Uma Vez por Cena" }] } },
      ]])),
    }) },
  sup_ecl_feiticaria_performatica: { acao: null, pe: pe(0), ...performance(10) },
  sup_ecl_ressoar: { acao: null, pe: pe(3), ...performance(15) },
  sup_ecl_prestidigitacao: { acao: null, pe: pe(3), ...performance(15) },

  /* Reação Necessária: se já estiver sem reação, pode pagar 6 PE para realizar uma adicional. */
  sup_ecl_reacao_necessaria: { acao: null, pe: pe(6), limite: { por: "rodada" },
    exige: (s, d) => (recursosDeEspecializacao(s, d).reacoes > 0 ? "Ainda Tem Reação" : null),
    aplica: ({ s }) => {
      const e = s.especializacaoSessao ?? {};
      return { sessao: { ...s, especializacaoSessao: { ...e, reacoesExtras: inteiro(e.reacoesExtras) + 1 } }, detalhe: "Uma Reação Adicional" };
    } },

  /* Orgulho: "A cada 2 PE [...] o bônus aumenta em +1", limitado ao modificador de Presença. O bônus vai no teste escolhido. */
  sup_ecl_orgulho: { acao: null, logTeste: true,
    parametros: (d) => [{ id: "pe", tipo: "faixa", min: 2, max: Math.max(2, modDe(d, "presenca")), rotulo: "PE Gastos" }],
    pe: (_d, v) => [{ label: "PE Gastos", valor: inteiro(v.pe) }],
    exige: (_s, d, v) => (inteiro(v.pe) > modDe(d, "presenca") ? "Limitado ao Modificador de Presença" : null),
    aplica: ({ s, valores, entrada }) => somaNoTeste(s, entrada.testeId, Math.floor(inteiro(valores.pe) / 2), "Orgulho") },

  /* Gritar Ordens (+ Ordens Agressivas e Ordens Encorajadoras): o bônus é do PE DECLARADO, e a Voz Límpida não o reduz. */
  sup_ecl_gritar_ordens: { acao: null, afeta: true, destino: "grupo",
    parametros: (d) => [{ id: "pe", tipo: "faixa", min: 2, max: Math.max(2, modDe(d, "inteligencia")), rotulo: "PE Gastos" }],
    pe: (_d, v) => [{ label: "PE Gastos", valor: inteiro(v.pe) }],
    exige: (_s, d, v) => (inteiro(v.pe) > modDe(d, "inteligencia") ? "Limitado ao Modificador de Inteligência" : null),
    aplica: ({ derived, valores, alvos, pedido, entrada }) => {
      const bonus = Math.floor(inteiro(valores.pe) / 2);
      return { detalhe: `+${bonus} no Primeiro Teste de Perícia`,
        efeitosPorAlvo: Object.fromEntries(alvos.map((a) => [a.id, efeitosDeOrdens(derived, bonus, a.id, pedido.opId, entrada.emissorNome)])) };
    } },

  /* Estrategista (+ General): 2 PE por aliado, até o modificador de Inteligência, e a ação de movimento no próximo turno dele. */
  sup_ecl_estrategista: { acao: "comum", afeta: true, destino: "grupo",
    parametros: (d) => [{ id: "aliados", tipo: "faixa", min: 1, max: ESTRATEGISTA_MAX(d), rotulo: "Aliados" }],
    pe: (_d, v, alvos) => [{ label: `Aliados (${alvos.length || inteiro(v.aliados)})`, valor: 2 * (alvos.length || inteiro(v.aliados)) }],
    exige: (_s, d, v, alvos) => ((alvos.length || inteiro(v.aliados)) > Math.max(0, modDe(d, "inteligencia")) ? "Limitado ao Modificador de Inteligência" : null),
    aplica: ({ derived, alvos, pedido, entrada }) => {
      const general = temEcl(derived, "sup_ecl_general");
      return { detalhe: "Ação de Movimento no Próximo Turno dos Aliados",
        efeitosPorAlvo: Object.fromEntries(alvos.map((a) => {
          const d4 = general ? rolarDados(1, 4, entrada.rng)[0] : 0;
          return [a.id, [
            efeitoDeAcao("sup_ecl_estrategista", "Estrategista", "acoesMovimento", a.id, pedido.opId, entrada.emissorNome),
            ...(general ? efeitosDoGeneral(d4, a.id, pedido.opId, entrada.emissorNome) : []),
            { tipo: "registro", linha: { id: `${pedido.opId}:estrategista:${a.id}`, ts: Date.now(), tipo: "info", rotulo: "Estrategista",
              detalhe: `Ação de Movimento no Próximo Turno${general ? ` · ${d4} PE Temporários` : ""}`,
              fontes: [{ label: "Estrategista", texto: "Ação de Movimento" }, ...(general ? [{ label: "General (1d4)", valor: d4 }] : [])] } },
          ]];
        })) };
    } },

  /* Estrategista Inspirador: teste de Guerra no primeiro turno do combate, 1 PE temporário para cada 10 pontos, até o fim da cena. */
  sup_ecl_estrategista_inspirador: { acao: "comum", afeta: true, destino: "grupo", limite: { por: "cena" }, pe: pe(0),
    exige: (s, d) => (!testeDePericia(d, "guerra") ? "Perícia Guerra Indisponível"
      : s.combate?.ativo && inteiro(s.rodada) > 1 ? "Só no Primeiro Turno do Combate" : null),
    aplica: ({ s, derived, alvos, entrada }) => {
      const rolagem = { ...rolaPericia(derived, "guerra", "Guerra", null, entrada.rng), consequenciasAplicadas: true };
      const valor = Math.floor(Math.max(0, rolagem.total) / 10);
      const fonte = (nome) => `Estrategista Inspirador${nome ? ` · ${nome}` : ""}`;
      return { rolagem, detalhe: `Guerra ${rolagem.total}: ${valor} PE Temporários`,
        sessao: valor ? aplicaPeTemporario(s, [{ chave: fonte(null), valor }]) : s,
        efeitosPorAlvo: valor ? Object.fromEntries(alvos.map((a) => [a.id, [{ tipo: "peTemporario", fonte: fonte(entrada.emissorNome), valor }]])) : {} };
    } },

  /* Estandarte: no início da cena, PE temporário igual ao modificador de Presença (mínimo 1), para você e os aliados. */
  sup_ecl_estandarte: { acao: null, pe: pe(0), destino: "grupo", limite: { por: "cena" },
    aplica: ({ s, derived, alvos, entrada }) => {
      const valor = Math.max(1, modDe(derived, "presenca"));
      return { detalhe: `${valor} PE Temporários`, sessao: aplicaPeTemporario(s, [{ chave: "Estandarte", valor }]),
        efeitosPorAlvo: Object.fromEntries(alvos.map((a) => [a.id, [{ tipo: "peTemporario", fonte: `Estandarte · ${entrada.emissorNome}`, valor }]])) };
    } },

  /* Armadura da Honra (+ Honra Compartilhada): PV temporário igual ao nível mais o modificador de Presença, no início da cena. */
  sup_ecl_armadura_da_honra: { acao: null, pe: pe(0), limite: { por: "cena" },
    destino: (d) => (temEcl(d, "sup_ecl_honra_compartilhada") ? "grupo" : null),
    aplica: ({ s, derived, alvos, entrada }) => {
      const valor = Math.max(1, inteiro(derived?.nd) + modDe(derived, "presenca"));
      const fontes = { ...(s.pvTempFontes ?? {}) };
      if ((fontes["Armadura da Honra"] ?? 0) < valor) fontes["Armadura da Honra"] = valor;
      return { detalhe: `${valor} PV Temporários`, sessao: { ...s, pvTempFontes: fontes },
        fontes: [{ label: "Nível", valor: inteiro(derived?.nd) }, { label: "Modificador de Presença", valor: modDe(derived, "presenca") }],
        efeitosPorAlvo: Object.fromEntries(alvos.map((a) => [a.id, [{ tipo: "pvTemporario", fonte: `Honra Compartilhada · ${entrada.emissorNome}`, valor }]])) };
    } },

  /* Sacrifício: 5 PV por ponto de BT, +1d10 por ponto de BT no dano do ataque corpo a corpo. */
  sup_ecl_sacrificio: { acao: null, pe: pe(0), vida: (d) => 5 * btDe(d), limite: { por: "rodada" },
    aplica: ({ derived, entrada }) => ({ rolagem: rolarDano({ rotulo: "Sacrifício", detalhe: "Dano Adicional", dados: btDe(derived), faces: 10 }, entrada.rng),
      detalhe: null }) },

  /* Convicção Heroica: uma vez por cena, ao cair a 0 PV ou menos, 6 PE para recuperar 50 PV. */
  sup_ecl_conviccao_heroica: { acao: null, pe: pe(6), limite: { por: "cena" },
    exige: (s) => (Number(s.hpAtual) > 0 ? "Só com PV em 0 ou Menos" : null),
    aplica: ({ s, derived }) => ({ sessao: aplicaCura(s, 50, derived?.hp), detalhe: "Recuperou 50 PV" }) },

  /* Golpe Amaldiçoado: com a Inspiração ativa, +2 PE temporários cumulativos por acerto, até o nível em PE por cena. */
  sup_ecl_golpe_amaldicoado: { acao: null, pe: pe(0),
    exige: (s, d) => (!inspiracaoAtivaEcl(s) ? "Exige Inspiração Ativa"
      : usosGastosDe(s, CHAVE_GOLPE) >= inteiro(d?.nd) ? "Teto da Cena Atingido" : null),
    aplica: ({ s, derived }) => {
      const ganho = Math.min(2, inteiro(derived?.nd) - usosGastosDe(s, CHAVE_GOLPE));
      const atual = inteiro(s.peTempFontes?.["Golpe Amaldiçoado"]);
      const out = aplicaPeTemporario({ ...s, usos: { ...(s.usos ?? {}), [CHAVE_GOLPE]: usosGastosDe(s, CHAVE_GOLPE) + ganho } },
        [{ chave: "Golpe Amaldiçoado", valor: atual + ganho }]);
      return { sessao: out, detalhe: `+${ganho} PE Temporários`, fontes: [{ label: "Na Cena", valor: usosGastosDe(s, CHAVE_GOLPE) + ganho }, { label: "Teto (Nível)", valor: inteiro(derived?.nd) }] };
    } },

  /* Inspiração Curativa: no início do turno, 5 + Presença nos escolhidos sob a Inspiração. */
  sup_ecl_inspiracao_curativa: { acao: null, pe: pe(0), destino: "grupo", limite: { por: "turno" }, proprioOpcional: true,
    exige: (s) => (!inspiracaoAtivaEcl(s) ? "Exige Inspiração Ativa" : null),
    aplica: ({ s, derived, alvos, entrada, pedido }) => {
      const valor = 5 + modDe(derived, "presenca");
      const proprio = entrada.incluirVoce === true && temEcl(derived, "sup_ecl_inspiracao_de_batalha");
      return { detalhe: `Cura ${valor}`, sessao: proprio ? aplicaCura(s, valor, derived?.hp) : s,
        fontes: [{ label: "Base", valor: 5 }, { label: "Modificador de Presença", valor: modDe(derived, "presenca") }],
        efeitosPorAlvo: Object.fromEntries(alvos.map((a) => [a.id, [{ tipo: "cura", valor }, { tipo: "registro", linha: { id: `${pedido.opId}:curativa:${a.id}`,
          ts: Date.now(), tipo: "info", rotulo: "Inspiração Curativa", detalhe: `Cura: ${valor}`, fontes: [{ label: "Inspiração Curativa", valor }] } }]])) };
    } },

  /* Purificação da Alma: 50% da Integridade da Alma, usos iguais ao modificador de Presença. Depende da sessão viva do alvo. */
  sup_ecl_purificacao_da_alma: { acao: null, pe: pe(0), destino: "aliado", soDireto: true,
    usos: (d) => ({ chave: "hab:sup_ecl_purificacao_da_alma", max: Math.max(0, modDe(d, "presenca")) }),
    aplica: ({ s, derived, alvos }) => {
      const a = alvos[0];
      const sa = a ? a.sessao : s, da = a ? a.derived : derived;
      const valor = Math.floor(inteiro(da?.almaMax) / 2);
      const curada = curaAlma(sa, valor, da);
      return { detalhe: `Alma +${inteiro(curada.almaAtual) - inteiro(sa.almaAtual)}`, ...(a ? { sessoesDiretas: { [a.id]: curada } } : { sessao: curada }),
        fontes: [{ label: "Metade da Integridade da Alma", valor }] };
    } },
};
const CHAVE_GOLPE = "cena:golpe_amaldicoado";

/** Gritar Ordens no aliado: o bônus no primeiro teste de perícia, o dano (Ordens Agressivas) e o PV temporário (Ordens Encorajadoras). */
function efeitosDeOrdens(derived, bonus, alvoId, opId, emissorNome) {
  if (!bonus) return [];
  const agressivas = temEcl(derived, "sup_ecl_ordens_agressivas"), encorajadoras = temEcl(derived, "sup_ecl_ordens_encorajadoras");
  return [
    { tipo: "buff", instancia: { id: `gritar-ordens-ecl:${alvoId}:${opId}`, tipoFonte: "catalogo", origemId: "habilidade:sup_ecl_gritar_ordens",
      origemNome: "Gritar Ordens", aplicadoPor: emissorNome, somaPresumida: false, terminaNoDescanso: true, rodadas: 1,
      beneficios: [{ canal: "bonusPericia", valor: bonus }, ...(agressivas ? [{ canal: "danoBonus", valor: bonus }] : [])] } },
    ...(encorajadoras ? [{ tipo: "pvTemporario", fonte: `Ordens Encorajadoras · ${emissorNome}`, valor: 10 * bonus }] : []),
    { tipo: "registro", linha: { id: `${opId}:ordens:${alvoId}`, ts: Date.now(), tipo: "info", rotulo: "Gritar Ordens",
      detalhe: `+${bonus} no Primeiro Teste de Perícia${agressivas ? ` · +${bonus} no Dano` : ""}`,
      fontes: [{ label: "Gritar Ordens", valor: bonus }, ...(encorajadoras ? [{ label: "Ordens Encorajadoras", valor: 10 * bonus }] : [])] } },
  ];
}

/* A ação a mais no próximo turno do aliado (P7): um registro com `proximoTurno`, que o começo do turno DELE liga e o fim desse
   turno tira (`ficha-sessao.js`). Quem conta a ação é o `ficha-acoes.js`. */
function efeitoDeAcao(poder, nome, canal, alvoId, opId, emissorNome) {
  return { tipo: "buff", instancia: { id: `${poder}:${alvoId}:${opId}`, tipoFonte: "catalogo", origemId: `habilidade:${poder}`,
    origemNome: nome, aplicadoPor: emissorNome || "Suporte", somaPresumida: false, terminaNoDescanso: true, rodadas: null,
    proximoTurno: true, beneficios: [{ canal, valor: 1 }] } };
}

/* General: "Esses PE duram até o fim do turno do aliado". O prazo 1 Rodada da reserva por fonte do P3: o registro guarda a fonte em
   `reserva`, e quando ele sai, `semReservaOrfa` tira o que sobrou dela. */
function efeitosDoGeneral(valor, alvoId, opId, emissorNome) {
  const fonte = `General · ${emissorNome}`;
  return [
    { tipo: "buff", instancia: { id: `general-ecl:${alvoId}:${opId}`, tipoFonte: "catalogo", origemId: "habilidade:sup_ecl_general",
      origemNome: "General", aplicadoPor: emissorNome, somaPresumida: false, terminaNoDescanso: true, rodadas: 1, reserva: fonte,
      beneficios: [{ canal: "peTemporario", valor }] } },
    { tipo: "peTemporario", fonte, valor },
  ];
}

/** Soma um bônus a um teste já rolado (Orgulho), antes das consequências. */
function somaNoTeste(s, testeId, bonus, nome) {
  const r = s.log?.find((l) => l.id === testeId);
  if (!r || r.tipo !== "teste" || testeComConsequencias(r) || !bonus) return { erro: "Teste Indisponível" };
  const total = r.total + bonus;
  const nova = { ...r, total, bonus: r.bonus + bonus, sucesso: r.cd == null ? r.sucesso : total >= r.cd,
    fontes: [...(r.fontes ?? []), { label: nome, valor: bonus }], somasClasse: [...(r.somasClasse ?? []), { fonte: nome, valor: bonus }] };
  return { sessao: { ...s, log: s.log.map((l) => (l.id === testeId ? nova : l)) }, detalhe: `+${bonus} em ${r.rotulo}` };
}

/** Os testes de perícia que o Orgulho ainda alcança. */
export const testesParaOrgulho = (sessao) => lista(sessao?.log).filter((r) => r.tipo === "teste" && r.periciaId && !testeComConsequencias(r));

/** O destino de um poder: "aliado", "grupo" ou null. */
export const destinoDoUsoEcl = (id, derived) => {
  const d = USOS_SUPORTE_ECL[id]?.destino;
  return typeof d === "function" ? d(derived) : d ?? null;
};
/** Os parâmetros que a tela pede. */
export const parametrosDoUsoEcl = (id, derived) => USOS_SUPORTE_ECL[id]?.parametros?.(derived) ?? [];
/** O custo em PE de um poder, com as partes e a Voz Límpida. */
export function custoDoUsoEcl(id, derived, valores = {}, alvos = []) {
  const u = USOS_SUPORTE_ECL[id];
  if (!u) return { valor: 0, partes: [] };
  return custoComVozEcl(derived, u.pe ? u.pe(derived, valores, alvos) : [], !!u.afeta);
}

/**
 * Usa um poder da tabela. `alvos` (Encontro): `[{ id, sessao, derived }]`, um no destino "aliado", vários no "grupo".
 * entrada: `{ id, valores, descontarPE, testeId, incluirVoce, emissorNome, voceId, turnoEmCurso, rng }`.
 */
export function usaPoderEcl(sessao, derived, entrada = {}, pedido = {}, alvos = null) {
  const g = identifica(sessao, pedido); if (g) return g;
  const u = USOS_SUPORTE_ECL[entrada.id];
  const real = u && habilidadeEcl(derived, entrada.id);
  if (!real) return recusa(sessao, "Habilidade Indisponível");
  const destino = destinoDoUsoEcl(entrada.id, derived);
  const lista_ = lista(alvos).filter((a) => a.id !== entrada.voceId);
  if (lista_.length && !destino) return recusa(sessao, "Uso Sem Alvo");
  if (destino === "aliado" && lista_.length > 1) return recusa(sessao, "Escolha Um Aliado");
  const valores = { ...(entrada.valores ?? {}) };
  for (const p of parametrosDoUsoEcl(entrada.id, derived)) {
    const v = Number(valores[p.id] ?? p.min);
    if (!Number.isInteger(v) || v < p.min || v > p.max) return recusa(sessao, `${p.rotulo} Fora da Faixa`);
    valores[p.id] = v;
  }
  if (u.logTeste && !entrada.testeId) return recusa(sessao, "Selecione o Teste");
  const motivo = u.exige?.(sessao, derived, valores, lista_);
  if (motivo) return recusa(sessao, motivo);
  // Limite por aliado (Instigar Violência por rodada, Inspirar Glória por cena): a chave leva o id do aliado.
  if (u.limitePorAlvo && lista_.some((a) => usosGastosDe(sessao, `${u.limitePorAlvo}:uso:${real}:${a.id}`))) {
    return recusa(sessao, u.limitePorAlvo === "cena" ? "Já Usado Neste Aliado Nesta Cena" : "Já Usado Neste Aliado Nesta Rodada");
  }
  const custo = custoDoUsoEcl(entrada.id, derived, valores, lista_);
  const nome = nomeDoPoder(entrada.id);
  const uso = usa(sessao, derived, {
    id: real, nome, ...(u.acao ? { acao: u.acao } : {}), proibidoCom, acesso: impedimentoParaAgirConteudo,
    ...(u.limite ? { limite: u.limite } : {}), ...(u.usos ? { usos: u.usos(derived) } : {}), ...(u.duracao ? { duracao: u.duracao, renova: true } : {}),
    custo: { pe: custo.valor, ...(u.vida ? { vida: u.vida(derived) } : {}) }, cobranca: entrada.descontarPE ? "confirmada" : "manual",
  }, pedido);
  if (!uso.aplicado) return uso;
  let s = uso.sessao;
  if (u.limitePorAlvo) {
    s = { ...s, usos: { ...(s.usos ?? {}), ...Object.fromEntries(lista_.map((a) => [`${u.limitePorAlvo}:uso:${real}:${a.id}`, 1])) } };
  }
  const feito = u.aplica ? u.aplica({ s, derived, valores, entrada, pedido, alvos: lista_ }) : {};
  if (feito.erro) return recusa(sessao, feito.erro);
  if (feito.sessao) s = feito.sessao;
  if (feito.rolagem) s = registraRolagem(s, { ...feito.rolagem, id: feito.rolagem.id ?? `${pedido.opId}:rolagem` });
  const vida = uso.custo?.vida?.pedido ?? 0;
  const alcance = u.alcanceInspiracao ? [{ label: "Alcance", texto: `${alcanceInspiracaoEcl(derived).valor} m` }] : [];
  const registro = { id: `${pedido.opId}:registro`, ts: Date.now(), tipo: "info", rotulo: nome,
    detalhe: feito.detalhe ?? u.detalhe ?? (feito.rolagem ? `Total ${feito.rolagem.total}` : "Usado"),
    fontes: [...custo.partes.map((p) => ({ ...p, label: `PE: ${p.label}` })), ...alcance,
      ...(vida ? [{ label: "PV Sacrificados", valor: vida }] : []), ...(feito.fontes ?? [])],
    custo: uso.custo, ...(lista_.length ? { alvoIds: lista_.map((a) => a.id) } : {}) };
  s = registraRolagem(s, registro);
  if (!alvos) return { ...uso, sessao: s, registro, rolagem: feito.rolagem ?? null };
  // Encontro: a metade de cada aliado.
  const efeitosAlvo = Object.create(null), sessoesAlvo = Object.create(null);
  const ctx = { aplicadorId: entrada.voceId, turnoEmCurso: entrada.turnoEmCurso };
  for (const a of lista_) {
    const ef = feito.efeitosPorAlvo?.[a.id] ?? [{ tipo: "registro", linha: { ...registro, id: `${pedido.opId}:registro:${a.id}` } }];
    efeitosAlvo[a.id] = ef;
    sessoesAlvo[a.id] = feito.sessoesDiretas?.[a.id] ? registraRolagem(feito.sessoesDiretas[a.id], { ...registro, id: `${pedido.opId}:registro:${a.id}` })
      : aplicarEfeitosEmAliado(a.sessao, a.derived, ef, ctx);
  }
  const soDireto = !!u.soDireto && lista_.length > 0;
  const um = destino === "aliado" && lista_[0];
  return { ...uso, sessao: s, registro, rolagem: feito.rolagem ?? null, ...(soDireto ? { soDireto: true } : {}),
    ...(um ? { sessaoAlvo: sessoesAlvo[um.id], ...(soDireto ? {} : { efeitosAlvo: efeitosAlvo[um.id] }) }
      : { sessoesAlvo, ...(soDireto ? {} : { efeitosAlvo }) }) };
}

const NOMES = {
  sup_ecl_xadrez_de_batalha: "Xadrez de Batalha", sup_ecl_criar_oportunidade: "Criar Oportunidade", sup_ecl_quebrar_o_ritmo: "Quebrar o Ritmo",
  sup_ecl_lider_impiedoso: "Líder Impiedoso", sup_ecl_liderar_pelo_exemplo: "Liderar pelo Exemplo", sup_ecl_negacao_critica: "Negação Crítica",
  sup_ecl_interferencia: "Interferência", sup_ecl_ordens_de_engajamento: "Ordens de Engajamento", sup_ecl_operacoes_combinadas: "Operações Combinadas",
  sup_ecl_resposta_coordenada: "Resposta Coordenada", sup_ecl_dividir_impacto: "Dividir Impacto", sup_ecl_danca_das_laminas: "Dança das Lâminas",
  sup_ecl_punicao_amaldicoada: "Punição Amaldiçoada", sup_ecl_instigar_violencia: "Instigar Violência", sup_ecl_inspirar_gloria: "Inspirar Glória",
  sup_ecl_feiticaria_performatica: "Feitiçaria Performática", sup_ecl_ressoar: "Ressoar", sup_ecl_prestidigitacao: "Prestidigitação",
  sup_ecl_reacao_necessaria: "Reação Necessária", sup_ecl_orgulho: "Orgulho", sup_ecl_gritar_ordens: "Gritar Ordens", sup_ecl_estrategista: "Estrategista",
  sup_ecl_estrategista_inspirador: "Estrategista Inspirador", sup_ecl_estandarte: "Estandarte", sup_ecl_armadura_da_honra: "Armadura da Honra",
  sup_ecl_sacrificio: "Sacrifício", sup_ecl_conviccao_heroica: "Convicção Heroica", sup_ecl_golpe_amaldicoado: "Golpe Amaldiçoado",
  sup_ecl_inspiracao_curativa: "Inspiração Curativa", sup_ecl_purificacao_da_alma: "Purificação da Alma",
};
const nomeDoPoder = (id) => NOMES[id] ?? id;

/* ============================================================ */
/* INSPIRAR CONFIANÇA (a rerrolagem do Conceder Outra Chance)    */
/* ============================================================ */
/**
 * "Quando um aliado no alcance da sua Inspiração faz um teste, você pode gastar 3 PE para fazer com que ele possa rolar esse teste
 * novamente. Um mesmo teste só pode ser repetido uma vez por meio desta habilidade." Qualquer teste (autor, 2026-11-28), e fica o
 * melhor dos dois, como no Conceder Outra Chance. Só no caminho direto: depende da rolagem viva do aliado (`soDireto`).
 */
export function testesParaConfianca(sessaoAlvo) {
  return lista(sessaoAlvo?.log).filter((r) => r.tipo === "teste" && !testeComConsequencias(r) && r.sorte?.escolha !== null
    && !lista(r.rerrolagensClasse).some((x) => x.fonte === "Inspirar Confiança"));
}
export function usaInspirarConfiancaEcl(sessao, derived, entrada = {}, pedido = {}, alvo = null) {
  const g = identifica(sessao, pedido); if (g) return g;
  const real = habilidadeEcl(derived, "sup_ecl_inspirar_confianca");
  if (!real) return recusa(sessao, "Inspirar Confiança Indisponível");
  if (!alvo) return recusa(sessao, "Selecione o Aliado");
  if (entrada.emAlcance !== true) return recusa(sessao, "Confirme o Aliado no Alcance da Inspiração");
  const original = testesParaConfianca(alvo.sessao).find((r) => r.id === entrada.id);
  if (!original || jaAplicada(alvo.sessao, `ataque-confirmado:${original.id}`)) return recusa(sessao, "Teste Indisponível antes das Consequências");
  const custo = custoComVozEcl(derived, [{ label: "Inspirar Confiança", valor: 3 }], true);
  const uso = usa(sessao, derived, { id: real, nome: "Inspirar Confiança", acesso: impedimentoParaAgirConteudo,
    custo: { pe: custo.valor }, cobranca: entrada.descontarPE ? "confirmada" : "manual" }, pedido);
  if (!uso.aplicado) return uso;
  const nova = rolarTeste({ rotulo: original.rotulo, detalhe: original.detalhe, bonus: original.bonus,
    dados: original.extras?.map((e) => ({ qtd: e.qtd, faces: e.faces })), modo: original.modo,
    margem: original.margemCritico, minimoNatural: original.minimoNatural, cd: original.cd, tipoTeste: original.tipoTeste }, entrada.rng);
  const { escolhida } = melhorRolagem(original, nova);
  const rolagem = { ...escolhida, id: original.id, ts: original.ts,
    ...Object.fromEntries(["periciaId", "resistenciaId", "armaId", "chaveArma", "contextoConteudo", "contextoTurno", "fontes"].filter((k) => original[k] != null).map((k) => [k, original[k]])),
    rerrolagensClasse: [...(original.rerrolagensClasse ?? []), { fonte: "Inspirar Confiança", anterior: original.total, novo: nova.total, manteveAnterior: escolhida === original }] };
  const registro = { id: `${pedido.opId}:registro`, ts: Date.now(), tipo: "info", rotulo: "Inspirar Confiança",
    detalhe: `${original.rotulo}: ${original.total} para ${rolagem.total}`, alvoId: entrada.alvoId ?? null, custo: uso.custo,
    fontes: custo.partes.map((p) => ({ ...p, label: `PE: ${p.label}` })) };
  const sessaoAlvo = { ...alvo.sessao, log: alvo.sessao.log.map((r) => (r.id === original.id ? rolagem : r)) };
  return { ...uso, sessao: registraRolagem(uso.sessao, registro), sessaoAlvo, soDireto: true, rolagem };
}

/* ============================================================ */
/* RESOLUTO                                                      */
/* ============================================================ */
/**
 * "Você pode gastar 2 PE para refazer um teste de resistência contra uma condição [...] que esteja o afetando. O segundo teste recebe
 * um bônus igual à metade do seu BT. Se você passar, cancela o efeito. Você só pode usar esta habilidade uma vez por efeito."
 * A condição é a da própria sessão, e o sucesso a encerra.
 */
export const condicoesParaResoluto = (sessao) => lista(sessao?.condicoes).filter((c) => c && typeof c === "object" && c.id
  && !jaAplicada(sessao, `resoluto:${c.id}`));
export function usaResolutoEcl(sessao, derived, entrada = {}, pedido = {}) {
  const g = identifica(sessao, pedido); if (g) return g;
  const real = habilidadeEcl(derived, "sup_ecl_resoluto");
  if (!real) return recusa(sessao, "Resoluto Indisponível");
  const condicao = condicoesParaResoluto(sessao).find((c) => c.id === entrada.condicaoId);
  if (!condicao) return recusa(sessao, "Condição Indisponível");
  const tr = derived?.testes?.resistencias?.find((t) => t.value === entrada.resistencia);
  if (!tr) return recusa(sessao, "Selecione o Teste de Resistência");
  const cd = Number(entrada.cd);
  if (!Number.isInteger(cd) || cd < 1) return recusa(sessao, "Informe a CD");
  const uso = usa(sessao, derived, { id: real, nome: "Resoluto", acesso: impedimentoParaAgirConteudo,
    custo: { pe: 2 }, cobranca: entrada.descontarPE ? "confirmada" : "manual" }, pedido);
  if (!uso.aplicado) return uso;
  const extra = Math.floor(btDe(derived) / 2);
  const rolagem = { ...rolarTeste({ rotulo: tr.label, detalhe: `Resoluto: ${condicao.nome}`, bonus: tr.bonus + extra, dados: tr.dadosExtras,
    margem: tr.margemCritico, cd, resistenciaId: tr.value,
    fontes: [{ label: tr.label, valor: tr.bonus }, { label: "Resoluto (Metade do BT)", valor: extra }] }, entrada.rng), consequenciasAplicadas: true };
  let s = comOperacao(uso.sessao, { id: `resoluto:${condicao.id}`, tipo: "resoluto" });
  if (rolagem.sucesso) s = defineCondicoes(s, s.condicoes.filter((c) => c?.id !== condicao.id));
  s = registraRolagem(s, rolagem);
  return { ...uso, sessao: s, rolagem, encerrou: !!rolagem.sucesso };
}

/* ============================================================ */
/* AS CURAS: Comunhão Vital, Cuidado de Reserva e Sobrecura      */
/* ============================================================ */
/** As curas que o Suporte aplicou nesta rodada, as que os três poderes leem. */
export const curasRecentesEcl = (sessao) => lista(sessao?.log).filter((r) => r.tom === "cura" && Number(r.total) > 0
  && (r.contextoCura?.rodada == null || r.contextoCura.rodada === sessao.rodada));
const PV_TEMP = (s, fonte, valor) => {
  const fontes = { ...(s.pvTempFontes ?? {}) };
  if ((fontes[fonte] ?? 0) < valor) fontes[fonte] = valor;
  return { ...s, pvTempFontes: fontes };
};

/**
 * Comunhão Vital: "pagar +3 PE para que outra criatura no alcance da sua Inspiração (incluindo você mesmo) recupere [...] metade dos
 * PV da cura original." Cura em aliado: a Voz Límpida tira 1 (autor, 2026-11-28).
 * Cuidado de Reserva: "+3 PE para guardar metade dos PV que ela efetivamente recuperou." A reserva fica no Suporte até o fim da cena,
 * e o botão Aplicar Reserva cura o alvo quando ele usa a reação (autor, 2026-11-28, "Botão na ficha do Suporte").
 * Sobrecura: com a cura de toque, "converte o dobro do excedente em PV temporários, até duas vezes o nível de Suporte". Com o alvo já
 * cheio, um uso da cura de toque dá "PV temporários iguais a cinco vezes o modificador de Presença ou Sabedoria".
 */
export function usaCuraEcl(sessao, derived, entrada = {}, pedido = {}, alvo = null) {
  const g = identifica(sessao, pedido); if (g) return g;
  const id = entrada.id;
  const real = ["sup_ecl_comunhao_vital", "sup_ecl_cuidado_de_reserva", "sup_ecl_sobrecura"].includes(id) && habilidadeEcl(derived, id);
  if (!real) return recusa(sessao, "Habilidade Indisponível");
  const nome = { sup_ecl_comunhao_vital: "Comunhão Vital", sup_ecl_cuidado_de_reserva: "Cuidado de Reserva", sup_ecl_sobrecura: "Sobrecura" }[id];
  const cheio = id === "sup_ecl_sobrecura" && entrada.modo === "cheio";
  const original = cheio ? null : curasRecentesEcl(sessao).find((r) => r.id === entrada.curaId);
  if (!cheio && !original) return recusa(sessao, "Selecione a Cura");
  if (id === "sup_ecl_comunhao_vital" && entrada.emAlcance !== true) return recusa(sessao, "Confirme o Destinatário no Alcance da Inspiração");
  const sa = alvo?.sessao ?? sessao, da = alvo?.derived ?? derived;
  const recurso = recursoDeCuraConteudo("cura_suporte_em_combate", derived);
  if (cheio && (!recurso?.max || usosGastosDe(sessao, recurso.chave) >= recurso.max)) return recusa(sessao, "Sem Usos da Cura de Toque");
  if (cheio && inteiro(sa.hpAtual) < inteiro(da?.hp)) return recusa(sessao, "Alvo Sem PV Completos");
  if (id === "sup_ecl_sobrecura" && !cheio && original.contextoCura?.fonteId !== "cura_suporte_em_combate") return recusa(sessao, "Sobrecura Usa a Cura de Toque");
  const pe = id === "sup_ecl_sobrecura" ? 0 : 3;
  const custo = custoComVozEcl(derived, [{ label: nome, valor: pe }], !!alvo);
  const uso = usa(sessao, derived, { id: `${real}${cheio ? ":cheio" : ""}`, nome, acesso: impedimentoParaAgirConteudo,
    custo: { pe: custo.valor }, cobranca: entrada.descontarPE ? "confirmada" : "manual" }, pedido);
  if (!uso.aplicado) return uso;
  let s = uso.sessao, efeitos = [], detalhe = "", fontes = [];
  if (id === "sup_ecl_comunhao_vital") {
    const valor = Math.floor(inteiro(original.contextoCura?.valor ?? original.total) / 2);
    efeitos = [{ tipo: "cura", valor }];
    detalhe = `Cura: ${valor}`;
    fontes = [{ label: original.rotulo ?? "Cura Original", valor: inteiro(original.contextoCura?.valor ?? original.total) }, { label: nome, texto: "Metade da Cura" }];
  } else if (id === "sup_ecl_cuidado_de_reserva") {
    const recuperado = inteiro(original.contextoCura?.recuperado ?? original.total);
    const valor = Math.floor(recuperado / 2);
    if (!valor) return recusa(sessao, "Nada a Guardar");
    const chave = `${RESERVA_ECL}${entrada.alvoId ?? "voce"}`;
    s = comUso(s, (u) => ({ ...u, ativos: { ...u.ativos, [chave]: { id: chave, nome: "Cuidado de Reserva", origem: null, desde: inteiro(s.rodada),
      duracao: { tipo: "cena" }, manutencao: null, cobranca: "manual", emCombate: false, efeitos: [], concentracao: false,
      parametros: { valor, alvoId: entrada.alvoId ?? null, alvoNome: entrada.alvoNome ?? null } } } }));
    detalhe = `${valor} PV Guardados`;
    fontes = [{ label: "PV Recuperados", valor: recuperado }, { label: nome, texto: "Metade" }];
  } else if (cheio) {
    s = marcaUso(s, recurso, 1);
    const valor = 5 * modSuporteDe(derived);
    efeitos = valor > 0 ? [{ tipo: "pvTemporario", fonte: "Sobrecura", valor }] : [];
    detalhe = `${valor} PV Temporários`;
    fontes = [{ label: "Modificador de Presença ou Sabedoria × 5", valor }];
  } else {
    const excedente = Math.max(0, inteiro(original.contextoCura?.valor) - inteiro(original.contextoCura?.recuperado));
    const teto = 2 * nivelSuporteDe(derived);
    const valor = Math.min(2 * excedente, teto);
    if (!valor) return recusa(sessao, "Sem Excedente na Cura");
    efeitos = [{ tipo: "pvTemporario", fonte: "Sobrecura", valor }];
    detalhe = `${valor} PV Temporários`;
    fontes = [{ label: "Dobro do Excedente", valor: 2 * excedente }, { label: "Teto (2 × Nível de Suporte)", texto: String(teto) }];
  }
  const registro = { id: `${pedido.opId}:registro`, ts: Date.now(), tipo: "info", rotulo: nome, detalhe, alvoId: entrada.alvoId ?? null,
    curaId: original?.id ?? null, custo: uso.custo, fontes: [...custo.partes.filter((p) => p.valor).map((p) => ({ ...p, label: `PE: ${p.label}` })), ...fontes] };
  const linha = { tipo: "registro", linha: registro };
  if (!alvo) return { ...uso, sessao: registraRolagem(aplicarEfeitosEmAliado(s, derived, efeitos), registro), registro };
  const ef = [...efeitos, linha];
  return { ...uso, sessao: registraRolagem(s, registro), registro, efeitosAlvo: ef, sessaoAlvo: aplicarEfeitosEmAliado(alvo.sessao, alvo.derived, ef) };
}

/* A reserva do Cuidado de Reserva: um uso ativo por alvo ("Cada criatura pode ter uma reserva por vez"), até o fim da cena. */
const RESERVA_ECL = "sup_ecl_cuidado_de_reserva:reserva:";
export const reservasDoCuidadoEcl = (sessao) => Object.values(usoDe(sessao).ativos).filter((a) => String(a.id).startsWith(RESERVA_ECL));
/** Aplica a reserva guardada: cura o alvo (ou o próprio Suporte) e encerra a reserva. Sem custo, a reação é do alvo. */
export function aplicaReservaEcl(sessao, derived, entrada = {}, pedido = {}, alvo = null) {
  const g = identifica(sessao, pedido); if (g) return g;
  const reserva = reservasDoCuidadoEcl(sessao).find((r) => r.id === entrada.reservaId);
  if (!reserva) return recusa(sessao, "Reserva Indisponível");
  if ((reserva.parametros?.alvoId ?? null) !== (alvo ? entrada.alvoId : null)) return recusa(sessao, "A Reserva é de Outra Criatura");
  const valor = inteiro(reserva.parametros?.valor);
  const resto = { ...usoDe(sessao).ativos };
  delete resto[reserva.id];
  let s = comOperacao(comUso(sessao, (u) => ({ ...u, ativos: resto })), { id: pedido.opId, tipo: "cuidado-de-reserva" });
  const registro = { id: `${pedido.opId}:registro`, ts: Date.now(), tipo: "info", rotulo: "Cuidado de Reserva", detalhe: `Cura: ${valor}`,
    alvoId: entrada.alvoId ?? null, fontes: [{ label: "PV Guardados", valor }] };
  const efeitos = [{ tipo: "cura", valor }, { tipo: "registro", linha: registro }];
  if (!alvo) return { sessao: aplicarEfeitosEmAliado(s, derived, efeitos), aplicado: true };
  s = registraRolagem(s, registro);
  return { sessao: s, aplicado: true, efeitosAlvo: efeitos, sessaoAlvo: aplicarEfeitosEmAliado(alvo.sessao, alvo.derived, efeitos) };
}

/** Os ids que a tela trata (a Inspiração, a tabela e os três casos à parte). */
export const USOS_TRATADOS_ECL = new Set([INSPIRACAO_ECL, ...Object.keys(USOS_SUPORTE_ECL), "sup_ecl_inspirar_confianca", "sup_ecl_resoluto",
  "sup_ecl_comunhao_vital", "sup_ecl_cuidado_de_reserva", "sup_ecl_sobrecura"]);

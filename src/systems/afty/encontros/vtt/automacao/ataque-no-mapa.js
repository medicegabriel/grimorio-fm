/* VTT dos Encontros, AUTOMAÇÃO: a PONTE entre o mapa e o ataque (T-38, T-41 e T-42 com T-19, T-40 e T-14). 2026-12-21.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 1.6, 2.9 e 4.4 (C-19). Livro 2.5.2, fonte
   1d0713d52c818a9ab9f47b883d9887a0d227d174d30ffcce358874669a7a733a: p.293 (reação), p.294 (cobertura e camuflagem),
   p.295 (flanco), p.306 (alcance e desvantagem).

   Nenhum número de regra mora aqui. A ponte só MONTA o que os itens leem e chama cada um pelo registro:
   - O USO. Do Afty, a linha de ataque da Ficha (\`derivado.dano.entradas[]\`) vira a forma \`contexto.uso\` de ./ataque.js
     (\`usoDaLinhaAfty\`), espelhando \`confirmaAtaqueConteudo\` (ficha-conteudo-combate.js): a categoria (\`ataqueId\`, o
     arremesso como distância), o tipo base (\`tipoDano\` ou o escopo \`atq_tipo\`), as chaves do Raio Negro (\`raio_negro\` e
     \`abencoado_pelas_faiscas_negras\`, limiar 19). Da 2.5.2, \`usoDaAcao252\` de ./ataque.js.
   - O CONTEXTO DO MAPA. Tokens, cena, piso, diagonal, alcance do uso, os alcances corpo a corpo dos lados (flanco e
     desvantagem), os sentidos do atacante (luz) e a camuflagem da própria ficha do alvo (\`camuflagemPropria\`: a Aura
     Embaçada ligada, leve). A camuflagem que vale é a soma limitada a 75% entre ficha, luz e terreno (./cobertura.js).
   - A POSIÇÃO. A mesa confirma a sugestão de ./cobertura.js, e a ponte entrega a ./ataque.js só
     \`{ cobertura, camuflagem, flanqueado, ajusteDefesa }\`, com \`ajusteDefesa\` o ajuste à mão da mesa. O bônus de Defesa da
     cobertura e o -2 do flanco entram UMA vez, pelo \`resolveAtaque\` do CL1: a ponte nunca soma \`bonusDefesa\` no ajuste.
   - A DESVANTAGEM POR DISTÂNCIA (\`desvantagemPorDistancia\` de ./alcance.js) entra no MODO da rolagem antes de rolar,
     somada à da própria linha e à vantagem pela regra de \`modoCombinado\` (vantagem e desvantagem se anulam).
   - O BLOQUEIO. Alvo único sob Cobertura Total não pode ser alvo direto (p.294): \`bloqueio\` traz o aviso e a tela não rola.
     Além do alcance máximo é Fora de Alcance, exige exceção do Mestre.
   - AS REAÇÕES. \`semReacaoDoEncontro\` lê na Ficha do Afty quem já gastou a reação (\`bloqueioDeAcao\` de ficha-acoes.js,
     com uma identidade de sondagem que nunca é gravada). A 2.5.2 conta as ações em `acoesVtt` (m252-vital.js), que voltam no começo do turno da criatura. \`passoDeConsumirReacao\` gasta a reação no ACEITE do pedido (autor, 2026-12-21), com a mesma
     identidade do Golpe de Oportunidade da Ficha (\`golpe-oportunidade:<n>\`, ficha-conteudo-manobras.js).

   O id de cada uso (\`usosDoCombatente\`) só tem [A-Za-z0-9_:.-]: \`linha:<id da linha>[:<chave da arma>]\` no Afty e
   \`acao:<id da Ação>\` na 2.5.2. As macros (T-46) o citam como \`ataque:<id>\` e \`dano:<id>\`. */

/* O carregador dos itens entra PRIMEIRO: ele registra todos e traz o motor pela porta de ./ataque.js. */
import "./itens.js";
import {
  usoDaAcao252, rolarAtaqueDoUso, rolarDanoDoUso, rolarTRDoAlvo252, rolagemParaPasso, AVISO_COBERTURA_TOTAL,
} from "./ataque.js";
import { motor252 } from "../../motores/index";
import { acoesUsadas252, custoDaAcao252, emAcoesUsadas } from "../../motores/m252-vital";
import { combatenteDe, estadoDoCombatente, TIPO } from "../../modelo";
import { prepararPasso } from "./registro.js";
import {
  conferirAlcance, alcanceDoFeiticoAfty, alcanceDaLinhaAfty, alcanceDaAcao252, alcanceCorpoDaLinha, desvantagemPorDistancia, passoDoAlcance, passoDaLinhaDeVisao,
} from "./alcance.js";
import { passoDaCobertura, NIVEIS_DE_COBERTURA, NIVEIS_DE_CAMUFLAGEM } from "./cobertura.js";
import { pedidoFeitico } from "../../../ficha/abas-g2/rolagens-acoes";
import { situacaoDaTecnicaMaxima, usaTecnicaMaxima, pagaCustoVida, consomeEstadoCombate, finalizaRitual, registraRolagem, fontesPeElegiveis, gastaPe, peTempTotal } from "../../../ficha/ficha-sessao";
import { preparaOportunidadeConteudo } from "../../../ficha/ficha-conteudo-manobras";
import { bloqueioDeAcao, gastaAcao } from "../../../ficha/ficha-acoes";
import { aptidaoDeConteudoDisponivel, auraEmbacadaAtiva } from "../../../ficha/ficha-conteudo-acesso";
import { prepararRolagemEspecializacao, registrarAtaqueEspecializacao } from "../../../ficha/ficha-especializacoes";
import { ataqueSobProvocacao, provocacoesAtivas } from "../../../ficha/ficha-conteudo-provocar";
import { ativacaoDevastacao } from "../../../ficha/ficha-conteudo-devastacao";
import { usoDe } from "../../../ficha/ficha-uso-estado";
import { preparaRolagemArma, registraRolagemArma } from "../../../afty-propriedades-armas";
import { rolarDano, rolarTeste } from "../../../ficha/ficha-rolagem";
import { gruposDaLinha } from "../../../afty-dano";

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const ehNumero = (v) => typeof v === "number" && Number.isFinite(v);

/** Um pedaço de id na forma que o SQL da Sala aceita (T-46): [A-Za-z0-9_:.-]. */
const pedacoDeId = (v) => String(v ?? "").replace(/[^A-Za-z0-9_.-]/g, "_").slice(0, 48);
export const idDeUso = (prefixo, ...partes) => [prefixo, ...partes.filter((p) => p != null && p !== "").map(pedacoDeId)].join(":");

/* ============================================================ */
/* O USO DE UMA LINHA DE ATAQUE DO AFTY                          */
/* ============================================================ */

/** O Raio Negro do Afty: a Aptidão, e o 19 com Abençoado pelas Faíscas Negras (ficha-conteudo-combate.js). */
export function raioNegroAfty(derivado) {
  if (!derivado || !aptidaoDeConteudoDisponivel(derivado, "raio_negro")) return null;
  return { limiar: aptidaoDeConteudoDisponivel(derivado, "abencoado_pelas_faiscas_negras") ? 19 : 20 };
}

/** A categoria da jogada, como a Ficha: o \`ataqueId\` da linha, e o arremesso conta como distância. */
export const categoriaDaLinha = (linha) => linha?.ataqueId ?? (linha?.categoria === "arremesso" ? "distancia" : linha?.categoria ?? null);

/** O tipo base da linha, como a Ficha: \`tipoDano\`, ou o tipo publicado no escopo do Ataque Básico antigo. */
export const tipoBaseDaLinha = (linha) => linha?.tipoDano
  ?? (Array.isArray(linha?.escoposDano) ? linha.escoposDano.map((e) => /^atq_tipo:[^:]+:(.+)$/.exec(e)?.[1]).find(Boolean) : null) ?? null;

/**
 * A linha da Ficha do Afty na forma \`contexto.uso\` de ./ataque.js, ou null para linha sem jogada de ataque. Além do que o
 * ataque lê, leva \`alcance\` (a faixa da linha), \`categoriaDeAlcance\` (corpo, distancia ou arremesso, para a desvantagem
 * da p.306) e \`tiposMistos\` (grupo de dano com tipo diferente do base: a Ficha separa por tipo, o VTT ainda não).
 */
export function usoDaLinhaAfty(linha, derivado = null) {
  if (!ehObjeto(linha) || !ehNumero(linha.acerto)) return null;
  const tipo = tipoBaseDaLinha(linha);
  const grupos = gruposDaLinha(linha);
  const temDano = grupos.some((g) => (g?.dados ?? 0) > 0 || (g?.fixo ?? 0) !== 0);
  return {
    motor: "afty",
    id: idDeUso("linha", linha.id, linha.chaveArma !== linha.id ? linha.chaveArma : null),
    rotulo: linha.nome ?? "Ataque",
    ataque: {
      id: typeof linha.id === "string" ? linha.id : null,
      bonus: linha.acerto,
      margem: ehNumero(linha.margemCritico) ? linha.margemCritico : 20,
      ...(derivado?.eclesiastes ? { criticoPorDefesa: true } : {}),
      categoria: categoriaDaLinha(linha),
      dados: Array.isArray(linha.acertoDados) ? linha.acertoDados : null,
      // A vantagem e a desvantagem da própria linha, como a Ficha junta no modo (\`vantagemAtaque\`, \`armaPropriedades\`).
      vantagem: !!linha.vantagemAtaque?.vantagem,
      desvantagem: !!(linha.vantagemAtaque?.desvantagem || linha.armaPropriedades?.desvantagem),
    },
    tr: null,
    dano: temDano ? { grupos, fixo: 0, tipo } : null,
    custoPe: linha.custoPE ?? linha.custoPe ?? null,
    acao: linha.acao ?? "comum",
    chaveArma: linha.chaveArma ?? null,
    raioNegro: raioNegroAfty(derivado),
    alcance: alcanceDaLinhaAfty(linha),
    categoriaDeAlcance: linha.categoria ?? null,
    area: false,
    tiposMistos: grupos.some((g) => g?.tipoDano && g.tipoDano !== tipo),
  };
}

/**
 * Os usos de ataque de um combatente: \`[{ id, rotulo, uso, alcance, emArea }]\`. Afty: as linhas da Ficha com acerto.
 * 2.5.2: as Ações ao vivo com ataque, TR ou dano. Sem derivado, lista vazia.
 */
export function usosDoCombatente({ combatente, derivado = null, estado = null, espaco = null } = {}) {
  if (!combatente || !derivado || combatente.tipo === TIPO.MARCADOR) return [];
  if (combatente.motor === "252") {
    let acoes = [];
    try { acoes = motor252.acoesAoVivo(estado ?? {}, derivado) ?? []; } catch { acoes = []; }
    return acoes.flatMap((acao) => {
      const base = usoDaAcao252(acao, derivado);
      if (!base || (!base.ataque && !base.tr && !base.dano)) return [];
      const emArea = acao.attackType === "tr_area";
      const uso = { ...base, acao: acao.type ?? "comum", id: idDeUso("acao", base.id ?? base.rotulo), area: emArea, alcance: alcanceDaAcao252(acao, espaco), categoriaDeAlcance: base.ataque?.categoria ?? null };
      return [{ id: uso.id, rotulo: uso.rotulo, uso, alcance: uso.alcance, emArea }];
    });
  }
  const linhas = Array.isArray(derivado?.dano?.entradas) ? derivado.dano.entradas : [];
  const vistos = new Set();
  const armas = linhas.flatMap((linha) => {
    const uso = usoDaLinhaAfty(linha, derivado);
    if (!uso || vistos.has(uso.id)) return [];
    vistos.add(uso.id);
    return [{ id: uso.id, rotulo: uso.rotulo, uso, alcance: uso.alcance, emArea: false }];
  });
  const magias = (derivado.feiticos?.lista ?? []).flatMap((f) => {
    if (f.marcial || f.tipo === "passivo" || f.bloqueado) return [];
    const m = f.usoMapa ?? {};
    const alcance = alcanceDoFeiticoAfty(m, { derivado, espaco });
    return (f.rolagens ?? []).flatMap((r, i) => {
      if (r.tom === "cura" && !r.curaDoUsuario) return [];
      const pedido = pedidoFeitico(f, r, i, f.rolagens.length);
      const id = idDeUso("feitico", f.id, i);
      const rotulo = "Feitiço · " + f.nome + (f.rolagens.length > 1 ? " · " + r.rotulo : "");
      const uso = {
        id, rotulo, motor: "afty", feitico: f, pedido, alcance, area: !!m.area,
        custoPe: f.custoPE, acao: m.acao ?? "comum",
        ataque: f.acertoFeitico ? { ...f.acertoFeitico, categoria: "amaldicoado", margem: 20, id } : null,
        tr: !f.acertoFeitico && Number.isFinite(m.cd) && m.resolucao === "tr" ? { cd: m.cd, tipo: null, efeito: "metade" } : null,
        dano: { tipo: m.tipo ?? r.tipoDano ?? null, cura: r.tom === "cura", grupos: r.grupos, fixo: r.fixo ?? 0 },
      };
      return [{ id, rotulo, uso, alcance, emArea: uso.area }];
    });
  });
  return [...armas, ...magias];
}

/* ============================================================ */
/* O ENCONTRO: ALCANCES CORPO A CORPO, REAÇÕES E CAMUFLAGEM       */
/* ============================================================ */

/**
 * \`{ [id]: metros }\` do alcance corpo a corpo de cada combatente do Afty, pela linha escolhida (\`linhas[id]\`) ou, sem
 * escolha, pela linha do Ataque Básico. Linha escolhida a distância ou sem alcance fica null (o movimento não a troca pelo
 * valor base). Sem escolha e sem Ataque Básico, a chave fica de fora e vale o \`alcanceCorpoM\` do espaço (C-08). A 2.5.2
 * usa o do espaço até a escolha de uma ação corpo a corpo.
 */
export function armasCorpo(d, estado, espaco) {
  if (d?.snapshot) return usosDoCombatente({ combatente: { motor: "252" }, derivado: d, estado, espaco })
    .filter((u) => u.uso.ataque?.categoria === "corpo" && ehNumero(u.alcance?.curto)).map((u) => u.uso);
  return (d?.dano?.entradas ?? []).map((l) => usoDaLinhaAfty(l, d))
    .filter((u) => u?.ataque.categoria === "corpo" && u.ataque.id !== "basico" && ehNumero(u.alcance?.curto));
}

export function alcancesCorpoDoEncontro({ encontro, derivados = {}, linhas = {}, sessoes = {}, espacos = {} } = {}) {
  const out = {};
  for (const c of encontro?.combatentes ?? []) {
    if (c.tipo === TIPO.MARCADOR) continue;
    const d = derivados[c.id];
    if (!d) continue;
    if (Object.hasOwn(linhas, c.id) && linhas[c.id]) {
      const arma = armasCorpo(d, estadoDoCombatente(c, sessoes), espacos[c.id]).find((u) => u.id === linhas[c.id]);
      if (!arma && c.motor === "252") continue;
      out[c.id] = arma?.alcance.curto ?? alcanceCorpoDaLinha(d, linhas[c.id].startsWith("linha:") ? "basico" : linhas[c.id]);
      continue;
    }
    if (c.motor !== "afty") continue;
    const basico = alcanceCorpoDaLinha(d, "basico");
    if (ehNumero(basico)) out[c.id] = basico;
  }
  return out;
}

/* A identidade de sondagem: \`bloqueioDeAcao\` só pergunta, nada é gravado com ela. */
const SONDA_DE_REACAO = "vtt:sondagem";

/** \`{ [id]: true }\` de quem já não tem reação (gasta, condição, Portas da Morte, Ferida Interna). */
export function semReacaoDoEncontro({ encontro, sessoes = {}, derivados = {} } = {}) {
  const out = {};
  for (const c of encontro?.combatentes ?? []) {
    if (c.tipo === TIPO.MARCADOR || !derivados[c.id]) continue;
    if (c.motor === "252") {
      const s = estadoDoCombatente(c, sessoes);
      if (!disponivel252(s, derivados[c.id], "reacao", encontro.rodada)) out[c.id] = true;
      continue;
    }
    if (c.motor !== "afty") continue;
    const estado = estadoDoCombatente(c, sessoes);
    if (!estado) continue;
    try {
      const erro = bloqueioDeAcao(estado, derivados[c.id], "reacao", { id: SONDA_DE_REACAO });
      const d = derivados[c.id];
      const limite = temTalento(d, "tal_perceber_oportunidade") ? 2 : 1;
      if (erro || (estado.usos?.[USOS_DO_GOLPE] ?? 0) >= limite) out[c.id] = true;
    } catch { /* ficha que não responde não vira "sem reação" */ }
  }
  return out;
}

const USOS_DO_GOLPE = "rodada:uso:golpe-oportunidade";

function temTalento(d, id) {
  return d.talentos?.escolhidas?.includes(id) && !d.talentos.inacessiveis?.includes(id);
}

function disponivel252(s, d, tipo, rodada) {
  return custoDaAcao252(tipo).every((t) => acoesUsadas252(s, rodada, t) < (d.snapshot?.actions?.total?.[t] ?? 1));
}

export function consumirUso(s, d, uso, rodada, id, acaoPaga = false) {
  const tipo = uso.acao ?? "comum";
  if (typeof tipo !== "string") throw Error("Tipo de Ação Desconhecido");
  const pe = Math.max(0, Math.trunc(uso.custoPe ?? 0));
  if (uso.motor === "252") {
    if (pe > (s.peCurrent ?? 0)) throw Error("PE Insuficiente");
    const pago = pe ? motor252.gastarPe(s, d, pe) : s;
    if (tipo === "livre") return pago;
    if (!["comum", "bonus", "rapida", "reacao", "movimento", "completa"].includes(tipo)) throw Error("Tipo de Ação Desconhecido");
    if (!disponivel252(s, d, tipo, rodada)) throw Error(tipo === "reacao" ? "Reação Já Usada" : "Sem Ação Disponível");
    return custoDaAcao252(tipo).reduce((x, t) => emAcoesUsadas(x, rodada, t, acoesUsadas252(x, rodada, t) + 1), pago);
  }
  const f = uso.feitico;
  if (f?.ritual?.ativo && !f.ritual.podeRolarFeitico) throw Error("Ritual Pendente");
  const maxima = f && situacaoDaTecnicaMaxima(s, f);
  if (maxima && !maxima.disponivel) throw Error(maxima.motivo);
  if (pe > (s.peAtual ?? 0) + peTempTotal({ peTempFontes: fontesPeElegiveis(s) })) throw Error("PE Insuficiente");
  const r = acaoPaga ? { sessao: s } : gastaAcao(s, d, tipo, { id });
  if (r.erro) throw Error(r.erro);
  let pago = maxima ? usaTecnicaMaxima(r.sessao, f) : pe ? gastaPe(r.sessao, pe) : r.sessao;
  if (f?.custoVidaAtual > 0) {
    if (!f.custoVidaDisponivel) throw Error("Vida Insuficiente");
    pago = pagaCustoVida(pago, f.custoVidaAtual).sessao;
  }
  if (uso.pedido?.consomeEstado) pago = consomeEstadoCombate(pago, uso.pedido.consomeEstado);
  if (uso.pedido?.finalizaRitualId) pago = finalizaRitual(pago, uso.pedido.finalizaRitualId);
  return pago;
}

export function passoDeConsumirReacao(derivado, { motor = "afty", rodada, linha, alvoId, voceId, opId, alvo } = {}) {
  return (sessao) => {
    if (motor === "252") return consumirUso(sessao, derivado, { motor, acao: "reacao" }, rodada, opId);
    if (linha && (temTalento(derivado, "tal_perceber_oportunidade") || temTalento(derivado, "tal_tecnicas_do_sentinela"))) {
      const r = preparaOportunidadeConteudo(sessao, derivado, {
        armaId: linha.id, chaveArma: linha.chaveArma, alvoId, voceId, gatilhoValido: true, fonte: "sentinela",
      }, { opId, registraAcao: true }, alvo);
      if (!r.aplicado) throw Error(r.erro ?? "Golpe Indisponível");
      return r.sessao;
    }
    return consumirUso(sessao, derivado, { motor, acao: "reacao" }, rodada, "golpe-oportunidade:1");
  };
}

/** A camuflagem que a própria ficha do alvo dá (a Aura Embaçada ligada, leve: Livro p.175). Null sem nenhuma. */
export function camuflagemPropria(alvo) {
  if (alvo?.motor === "afty" && alvo.derivado && auraEmbacadaAtiva(alvo.derivado)) return "leve";
  return null;
}

/* ============================================================ */
/* A ANÁLISE DO ATAQUE NO MAPA                                   */
/* ============================================================ */

/** A regra de \`modoCombinado\` (afty-propriedades-armas.js): vantagem e desvantagem se anulam, e não acumulam. */
export function modoDaRolagem(modo = "normal", { vantagem = false, desvantagem = false } = {}) {
  const v = modo === "vantagem" || !!vantagem;
  const d = modo === "desvantagem" || !!desvantagem;
  if (v && d) return "normal";
  return v ? "vantagem" : d ? "desvantagem" : "normal";
}

/**
 * O contexto que os itens de alcance, cobertura e ataque leem. \`atacante\` e \`alvo\` são \`{ id, motor, derivado, estado,
 * espaco? }\`. \`posicaoDoAlvo\` (\`{ x, y, elevacao }\`) põe o alvo noutro ponto, como a \`saida\` do Ataque de Oportunidade.
 */
export function contextoDoAtaqueNoMapa({
  cena, pisoId = null, tokens = [], atacante, alvo, uso = null, diagonal = null, alcancesCorpoM = {}, posicaoDoAlvo = null,
  cacheDeVisao = null,
} = {}) {
  const lista = (Array.isArray(tokens) ? tokens : []).map((t) => (t?.id === alvo?.id && ehObjeto(posicaoDoAlvo)
    && ehNumero(posicaoDoAlvo.x) && ehNumero(posicaoDoAlvo.y)
    ? { ...t, x: posicaoDoAlvo.x, y: posicaoDoAlvo.y, elevacao: ehNumero(posicaoDoAlvo.elevacao) ? posicaoDoAlvo.elevacao : t.elevacao }
    : t));
  return {
    cena, pisoId, tokens: lista, diagonal, alcancesCorpoM, cacheDeVisao,
    atacante: { ...atacante },
    alvo: { ...alvo, camuflagemPropria: camuflagemPropria(alvo) },
    uso,
    alcance: uso?.alcance ?? null,
  };
}

/**
 * Antes de rolar: alcance, linha de visão, cobertura, desvantagem e bloqueio. Devolve
 * \`{ contexto, alcance, linhaDeVisao, cobertura, distanciaM, desvantagem, bloqueio, posicao }\`. \`posicao\` é a sugestão da
 * cobertura (\`null\` com o item Desligado ou em Manual), que a mesa confirma ou troca antes de \`posicaoParaAtaque\`.
 */
export function analisarAtaqueNoMapa({ chaveVtt = null, ...args } = {}) {
  const contexto = contextoDoAtaqueNoMapa(args);
  const base = { chaveVtt, contexto, usoId: contexto.uso?.id ?? null, motorDoAtacante: contexto.atacante?.motor ?? null, motorDoAlvo: contexto.alvo?.motor ?? null };
  const alcance = passoDoAlcance(base);
  const linhaDeVisao = passoDaLinhaDeVisao(base);
  const cobertura = passoDaCobertura(base);
  const distanciaM = alcance?.distanciaM ?? null;
  const ataque = contexto.uso?.ataque;
  const alcanceCorpoM = Object.hasOwn(contexto.alcancesCorpoM, contexto.alvo.id) ? contexto.alcancesCorpoM[contexto.alvo.id] : contexto.alvo.espaco?.alcanceCorpoM ?? null;
  const desvantagem = ataque
    ? desvantagemPorDistancia({ alcance: contexto.alcance, distanciaM, categoria: contexto.uso.categoriaDeAlcance ?? ataque.categoria, alcanceCorpoM })
    : { desvantagem: false, motivos: [] };
  const posicao = cobertura?.posicao ?? null;
  const fora = conferirAlcance(contexto).fora === true;
  const bloqueio = posicao?.cobertura === "total" && !contexto.uso?.area ? AVISO_COBERTURA_TOTAL : fora ? "Fora de Alcance" : null;
  return { contexto, fora, alcance, linhaDeVisao, cobertura, distanciaM, desvantagem, bloqueio, posicao };
}

/**
 * A posição confirmada pela mesa, na forma que ./ataque.js lê. Só os quatro campos: \`bonusDefesa\`, \`bonusReflexos\` e o
 * resto da sugestão ficam fora, e \`ajusteDefesa\` é só o ajuste à mão da mesa (o bônus da cobertura entra UMA vez, no CL1).
 */
export function posicaoParaAtaque({ chanceFalha = null, cobertura = null, camuflagem = null, flanqueado = false, ajusteDefesa = 0 } = {}) {
  return {
    ...(Number.isInteger(chanceFalha) && chanceFalha >= 0 ? { chanceFalha: Math.min(75, chanceFalha) } : {}),
    cobertura: NIVEIS_DE_COBERTURA.includes(cobertura) ? cobertura : null,
    camuflagem: NIVEIS_DE_CAMUFLAGEM.includes(camuflagem) ? camuflagem : null,
    flanqueado: flanqueado === true,
    ajusteDefesa: Number.isInteger(ajusteDefesa) ? ajusteDefesa : 0,
  };
}

/* ============================================================ */
/* AS ROLAGENS E OS PASSOS                                       */
/* ============================================================ */

/** O modo da jogada de ataque: o escolhido, a vantagem e a desvantagem da linha, e a desvantagem por distância. */
export function modoDoAtaque(uso, { modo = "normal", desvantagemPorDistancia: dist = false } = {}) {
  return modoDaRolagem(modo, { vantagem: !!uso?.ataque?.vantagem, desvantagem: !!uso?.ataque?.desvantagem || dist === true });
}

/** A jogada de ataque já com o modo da análise. */
export function rolarAtaqueNoMapa(uso, analise, { modo = "normal" } = {}, rng = Math.random) {
  return rolarAtaqueDoUso(uso, { modo: modoDoAtaque(uso, { modo, desvantagemPorDistancia: analise?.desvantagem?.desvantagem }) }, rng);
}

export function ataqueDaFicha({ atacante, alvoId, uso, modo, oportunidade, turno, distancia }, rng = Math.random) {
  const s = atacante.estado;
  const d = atacante.derivado;
  const linha = d.dano.entradas.find((l) => l.id === uso.ataque.id && (l.chaveArma ?? null) === uso.chaveArma);
  if (!linha) throw Error("Arma Indisponível");
  const perceber = oportunidade && temTalento(d, "tal_perceber_oportunidade");
  const reativo = oportunidade && usoDe(s).ops.some((o) => o.id === oportunidade);
  const desc = ataqueSobProvocacao({
    tipo: "teste", tipoTeste: "ataque", rotulo: linha.nome + " · Acerto", bonus: linha.acerto,
    dados: linha.acertoDados, margem: linha.margemCritico, modo,
    linhaArma: { ...linha, vantagemAtaque: { vantagem: perceber || uso.ataque.vantagem, desvantagem: distancia || uso.ataque.desvantagem } },
    contextoTurno: { emCurso: turno, devastacao: ativacaoDevastacao(s) },
    contextoConteudo: reativo ? { tipo: "golpeOportunidade", operacaoId: oportunidade, atacanteId: atacante.id,
      alvoId, rodada: s.rodada, turno: usoDe(s).acoes.turno } : null,
  }, provocacoesAtivas(s), alvoId);
  const preparada = prepararRolagemEspecializacao(desc, s, d);
  const pronta = preparada && preparaRolagemArma(preparada);
  if (!pronta) throw Error("Arma Indisponível");
  const ataque = rolarTeste(pronta, rng);
  return { ataque, registrar: (estado) => {
    const pago = consumirUso(estado, d, uso, turno?.rodada, ataque.id, !!oportunidade);
    return registrarAtaqueEspecializacao(registraRolagemArma(registraRolagem(pago, ataque), pronta, ataque), preparada, d);
  } };
}

export function danoDaFicha(s, d, uso, ataque, rng = Math.random) {
  const linha = d.dano.entradas.find((l) => l.id === ataque.armaId && (l.chaveArma ?? null) === ataque.chaveArma);
  if (!linha) throw Error("Arma Indisponível");
  const raio = uso.raioNegro && uso.ataque.categoria === "corpo" && ataque.natural >= uso.raioNegro.limiar;
  const desc = { tipo: "dano", rotulo: linha.nome + " · Dano", grupos: gruposDaLinha(linha), linhaArma: linha,
    modoDano: raio ? "raio_negro" : ataque.critico ? "critico" : "normal", detalharDados: true };
  const dano = rolarDano(desc, rng);
  return registraRolagemArma(registraRolagem(s, dano), desc, dano);
}

export { TIPOS_DANO } from "../../../afty-equipamentos";
export { rolarDanoDoUso };
/* As telas do VTT não importam o modelo do Encontro (assert t-vtt-telas): o diálogo lê o combatente por aqui. */
export { combatenteDe, estadoDoCombatente };
export { acoesAcimaDoLimite, avisoAcimaDoLimite, comAcaoContada } from "../../motores/m252-vital";

/** O TR do alvo, pelo motor dele: a 2.5.2 pelo painel, o Afty pela Resistência da Ficha. Null sem aquele teste. */
export function rolarTRDoAlvo(alvo, tipo, { modo = "normal" } = {}, rng = Math.random) {
  if (!alvo?.derivado || !tipo) return null;
  if (alvo.motor === "252") return rolarTRDoAlvo252(alvo.derivado, tipo, { modo }, rng);
  if (alvo.motor === "afty") {
    const r = (alvo.derivado.testes?.resistencias ?? []).find((x) => x?.value === tipo);
    if (!r) return null;
    return rolarTeste({ rotulo: r.label ?? tipo, bonus: r.bonus ?? 0, dados: r.dadosExtras ?? [], margem: r.margemCritico ?? 20, modo, resistenciaId: tipo }, rng);
  }
  return null;
}

/** Os itens do ataque, na ordem em que a tela os mostra, e a rolagem de cada um no passo. */
const ITENS_EM_ORDEM = Object.freeze([
  ["ataqueContraDefesa", "ataque", (u) => !!u?.ataque],
  ["critico", "dano", (u) => !!u?.ataque && !!u?.dano && !u.dano.cura],
  ["trDoAlvo", "tr", (u) => !!u?.tr],
  ["danoPorTipo", "dano", (u) => !!u?.dano && !u.dano.cura],
  ["danoECura", "dano", (u) => !!u?.dano],
  ["custosDePe", null, (u) => ehNumero(u?.custoPe) && u.custoPe > 0],
]);

/**
 * Os passos do ataque para um alvo, cada um pelo registro (modo da mesa, Pausa, Exceção por Ação). \`contexto\` é o da análise
 * com \`posicao\` (de \`posicaoParaAtaque\`) e \`rolagens\` (\`{ ataque, dano, tr, camuflagemD10 }\`). Devolve
 * \`[{ chave, passo, acao, modo, avisos, aviso, manualPorque }]\`.
 */
export function passosDoAtaque({ chaveVtt = null, contexto, rolagens = {}, posicao = null } = {}) {
  const uso = contexto?.uso;
  const ctx = { ...contexto, rolagens, posicao: posicao ?? contexto?.posicao ?? null };
  return ITENS_EM_ORDEM.filter(([, , vale]) => vale(uso)).map(([chave, rolagem]) => ({
    chave,
    ...prepararPasso({
      chave, chaveVtt, combatenteId: contexto?.atacante?.id ?? null,
      entrada: { usoId: uso?.id ?? null, alvos: contexto?.alvo?.id ? [contexto.alvo.id] : [], rolagem: rolagem ? rolagemParaPasso(rolagens[rolagem]) : null },
      motorDoAtacante: contexto?.atacante?.motor ?? null, motorDoAlvo: contexto?.alvo?.motor ?? null, contexto: ctx,
    }),
  }));
}

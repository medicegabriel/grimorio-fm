/* O ATAQUE E O PASSO DE QUEM JOGA, PELO MAPA (VTT, A0 e A35, 2026-12-22).

   O jogador escolhe o alvo no mapa, escolhe a arma do próprio personagem, vê a prévia, rola na sessão dele e manda o mesmo
   pedido de Dano do painel da Sala. Quem mede e aplica continua sendo o dono do alvo ou o Mestre, no aceite.

   ⚠ SÓ O QUE A CONTA RECEBEU. A prévia usa a cena, os tokens e os resumos da vista. A Defesa, o alcance corpo a corpo do alvo
   e quem flanqueia não chegam ao jogador, então a tela não diz se acertou nem se há flanco.

   ⚠ ALCANCE E COBERTURA AVISAM, NUNCA IMPEDEM (plano do VTT, seção 2.9 e DR-06). O pedido leva Fora de Alcance, Sem Linha de Visão e
   Cobertura Total para o Mestre confirmar. Com alvo de outra conta ele vai sem isso: o dono leria de onde veio o ataque, e o
   pedido leva só a marca `esperaMestre`. Nos dois casos o Aceitar Sozinho não vale (autor, 2026-12-22).

   ⚠ A ROLAGEM SAI UMA VEZ. A loja da sessão reaplica as edições pendentes quando chega uma versão nova, e rolar dentro da edição
   trocaria o dano depois do pedido enviado. Por isso a sessão nova é calculada fora e entra por `reaplicarSobre`.

   O PASSO (`planejarPassoDoJogador`) usa a conta do Mestre (`planejarMovimento`) com as regras da mesa que a vista trouxer. Sem
   elas devolve null, e a tela segue medindo como sempre. Paredes ficam com o banco, que já as confere. */

/* Os motores entram PRIMEIRO (ver o topo de encontros/modelo.js). */
import { espacoDoCombatente } from "../systems/afty/encontros/motores/index";
import { deriveAfty } from "../systems/afty/afty-derive";
import { idNovo } from "../systems/afty/encontros/modelo";
import { AVISOS_DO_PEDIDO } from "../systems/afty/encontros/operacoes";
import { reaplicarSobre } from "../systems/afty/encontros/usar-encontro";
import { ataqueDaFicha, danoDaFicha, modoDoAtaque, usosDoCombatente } from "../systems/afty/encontros/vtt/automacao/ataque-no-mapa";
import { AVISOS_DE_ALCANCE, conferirAlcance, desvantagemPorDistancia, temLinhaDeVisao } from "../systems/afty/encontros/vtt/automacao/alcance";
import { AVISOS_DE_COBERTURA, sugerirPosicao } from "../systems/afty/encontros/vtt/automacao/cobertura";
import { DIAGONAL, LIMITAR_DESLOCAMENTO, MODO_MOVIMENTO } from "../systems/afty/encontros/vtt/contrato-chave";
import { planejarMovimento } from "../systems/afty/encontros/vtt/movimento";
import { atualizar as atualizarNaLoja, ler as lerDaLoja } from "../systems/afty/ficha/sessao-loja";
import { mundoDoMeuPersonagem, turnoDoAliado } from "./sala-jogador";
import { alvosDePedido, pedidoDoJogador } from "./sala-telas";

export const MOTIVOS_DO_ATAQUE = Object.freeze({
  ALVO: "Alvo Indisponível",
  SEM_PERSONAGEM: "Sem Personagem Neste Piso",
  DELEGADO: "Personagem Delegado",
  SEM_FICHA: "Ficha Fora do Aparelho",
  FORA_DA_VEZ: "Fora da Vez",
});

/* ---------- o meu personagem ---------- */

/** A ficha, a sessão, o derivado e o espaço de um personagem. Com a ficha no aparelho a sessão é a da loja, que o espelho sobe. */
export function lerMeuPersonagem(retrato, id, { noAparelho = false } = {}) {
  const partes = retrato?.fichas?.[id];
  const ficha = partes?.ficha?.dados ?? null;
  const resumo = retrato?.resumos?.[id];
  if (!ficha || !resumo) return null;
  const sessao = noAparelho ? lerDaLoja(String(ficha.id), () => deriveAfty(ficha)) : partes.sessao?.dados ?? null;
  return sessao ? { id, ficha, resumo, sessao, noAparelho } : null;
}

/** O mesmo personagem com o derivado e o espaço (C-08), refeitos só quando a ficha ou a sessão mudam. */
export function criarLeitorDoPersonagem() {
  const guardados = new Map();
  return (retrato, id, opcoes) => {
    const base = lerMeuPersonagem(retrato, id, opcoes);
    if (!base) return null;
    const antes = guardados.get(id);
    if (antes && antes.ficha === base.ficha && antes.sessao === base.sessao && antes.noAparelho === base.noAparelho) return antes;
    const { combatente, ctx } = mundoDoMeuPersonagem(base);
    const derivado = ctx.derivados[combatente.id];
    const espaco = espacoDoCombatente(combatente, { ficha: base.ficha, estado: base.sessao, derivado });
    const pronto = { ...base, combatente, derivado, espaco, derivar: (estado) => ctx.derivar(combatente, estado) };
    guardados.set(id, pronto);
    return pronto;
  };
}

/** As armas da Ficha com jogada de ataque e dano. Feitiço e área ficam fora desta entrega. */
export const armasDoPersonagem = (meu) => (meu ? usosDoCombatente({ combatente: meu.combatente, derivado: meu.derivado, estado: meu.sessao, espaco: meu.espaco }) : [])
  .filter((u) => u.id.startsWith("linha:") && u.uso.dano && !u.emArea);

/* ---------- quem ataca e quem é alvo ---------- */

/** Os tokens deste piso que podem receber um pedido desta conta: a mesma lista do painel da Sala. */
export function alvosNoMapa(retrato, tokens) {
  const podem = new Set(alvosDePedido(retrato).map((a) => a.id));
  return tokens.filter((t) => podem.has(t.id));
}

/**
 * Quem desta conta pode atacar agora neste piso, com quem está na vez primeiro. `delegado(id)`: o personagem está com outra pessoa.
 * Devolve `{ ids, motivo }`, com o motivo de ninguém poder.
 */
export function atacantesNoMapa({ retrato, tokens, faixa, delegado = () => false, noAparelho = () => true }) {
  const meus = tokens.filter((t) => {
    const r = retrato.resumos?.[t.id];
    return r?.tipo === "personagem" && r.dono === retrato.eu?.conta;
  }).map((t) => t.id);
  if (retrato.eu?.papel !== "jogador" || !meus.length) return { ids: [], motivo: MOTIVOS_DO_ATAQUE.SEM_PERSONAGEM };
  const livres = meus.filter((id) => !delegado(id));
  if (!livres.length) return { ids: [], motivo: MOTIVOS_DO_ATAQUE.DELEGADO };
  const comFicha = livres.filter(noAparelho);
  if (!comFicha.length) return { ids: [], motivo: MOTIVOS_DO_ATAQUE.SEM_FICHA };
  const ids = faixa.ativa ? comFicha.filter((id) => id === faixa.vezId) : comFicha;
  return ids.length ? { ids, motivo: null } : { ids: [], motivo: MOTIVOS_DO_ATAQUE.FORA_DA_VEZ };
}

/* ---------- a prévia ---------- */

/**
 * A cena da vista com o que cada parede bloqueia e com as luzes da área. A cena do desenhista trata toda parede como cheia e não
 * leva luz, e com ela uma janela daria Cobertura Total e uma sala acesa daria Camuflagem.
 */
export function cenaDaPrevia(cena, elementos) {
  const piso = cena?.pisos?.[0];
  if (!piso) return null;
  const tipo = { sim: "parede", limitada: "terreno", nao: "janela" };
  return {
    ...cena,
    pisos: [{
      ...piso,
      paredes: (elementos?.paredes ?? []).map((p, i) => {
        const visao = Object.hasOwn(tipo, p.visao) ? p.visao : "sim";
        return { id: `parede-${i}`, a: p.a, b: p.b, tipo: tipo[visao], bloqueia: { movimento: true, visao, luz: visao } };
      }),
      luzes: (elementos?.luzes ?? []).map((l) => ({ ...l, ligada: true, escondida: false, bloqueadaPorParede: true })),
    }],
  };
}

/** Os avisos antes de rolar: distância, alcance, linha de visão, cobertura, camuflagem e a desvantagem por distância. */
export function previaDoAtaque({ cena, tokens, resumos = {}, meu, alvoId, uso, diagonal = null }) {
  const contexto = {
    cena, pisoId: null, diagonal, uso, alcance: uso?.alcance ?? null, alcancesCorpoM: {},
    tokens: tokens.map((t) => ({ ...t, marcador: resumos[t.id]?.tipo === "marcador" })),
    atacante: { id: meu.id, espaco: meu.espaco }, alvo: { id: alvoId },
  };
  const alcance = conferirAlcance(contexto);
  const achar = (id) => tokens.find((t) => t.id === id);
  const visao = temLinhaDeVisao({ cena, atacante: achar(meu.id), alvo: achar(alvoId) });
  const { avisos = [] } = sugerirPosicao(contexto);
  const distanciaM = alcance.distanciaM ?? null;
  const desvantagem = desvantagemPorDistancia({ alcance: uso?.alcance, distanciaM, categoria: uso?.categoriaDeAlcance });
  return {
    distanciaM,
    desvantagem: desvantagem.desvantagem === true,
    avisos: [
      ...(typeof alcance.faltaDado === "string" ? [alcance.faltaDado] : []),
      ...(alcance.fora === true ? [AVISOS_DE_ALCANCE.FORA_DE_ALCANCE] : []),
      ...(visao.ve === false ? [AVISOS_DE_ALCANCE.SEM_LINHA_DE_VISAO] : []),
      ...avisos.filter((a) => a !== AVISOS_DE_COBERTURA.FLANQUEADO),
      ...desvantagem.motivos.map((m) => `Desvantagem: ${m}`),
      ...(uso?.tiposMistos ? ["Dano de Vários Tipos"] : []),
    ],
  };
}

export const modoDaPrevia = (uso, previa, modo) => modoDoAtaque(uso, { modo, desvantagemPorDistancia: previa?.desvantagem });

/* ---------- rolar e pedir ---------- */

/**
 * Rola o ataque e o dano da arma, gasta a ação e grava na sessão do personagem. Devolve `{ ok, ataque, dano, pedido }`, com o
 * pedido pronto e de id fixo: mandar de novo não rola nem gasta outra vez, e o banco não o repete.
 */
export function rolarAtaqueDoJogador({ retrato, meu, uso, alvoId, modo = "normal", previa = null }, rng = Math.random) {
  if (!meu?.noAparelho) return { ok: false, erro: MOTIVOS_DO_ATAQUE.SEM_FICHA };
  // A sessão da hora, e não a do desenho da tela: com a de antes, a ação já gasta pagaria outro ataque.
  const antes = lerDaLoja(String(meu.ficha.id), () => meu.derivado);
  const derivado = antes === meu.sessao ? meu.derivado : meu.derivar(antes) ?? meu.derivado;
  let ataque;
  let dano;
  let depois;
  try {
    const ficha = ataqueDaFicha({
      atacante: { id: meu.id, estado: antes, derivado }, alvoId, uso, modo, oportunidade: null,
      turno: turnoDoAliado(retrato, meu.id, antes), distancia: previa?.desvantagem === true,
    }, rng);
    ataque = ficha.ataque;
    const comAtaque = ficha.registrar(antes);
    depois = danoDaFicha(comAtaque, meu.derivar(comAtaque) ?? derivado, uso, ataque, rng);
    const jaTinha = new Set((comAtaque.log ?? []).map((l) => l.id));
    dano = depois.log.find((l) => l.tipo === "dano" && !jaTinha.has(l.id));
    if (!dano) throw Error("Arma Indisponível");
  } catch (e) {
    return { ok: false, erro: e?.message || "Ataque Indisponível" };
  }
  atualizarNaLoja(String(meu.ficha.id), (atual) => reaplicarSobre(atual, antes, depois));
  // O tipo da arma vai junto para o aceite abater a RD certa. Dano de vários tipos segue sem tipo, para o Mestre julgar.
  const pedido = pedidoDoJogador({
    id: idNovo("op"), autor: { conta: retrato.eu?.conta, combatente: meu.id }, alvo: alvoId, tipo: "dano", valor: dano.total,
  });
  if (uso.dano.tipo && !uso.tiposMistos) pedido.entrada.tipoDano = uso.dano.tipo;
  const avisos = AVISOS_DO_PEDIDO.filter((a) => previa?.avisos.includes(a));
  if (avisos.length) {
    if (retrato.resumos?.[alvoId]?.dono) pedido.entrada.esperaMestre = true;
    else pedido.entrada.avisos = avisos;
  }
  return { ok: true, ataque, dano, pedido };
}

/* ---------- o passo com as regras da mesa ---------- */

const umDe = (v, lista, padrao) => (Object.values(lista).includes(v) ? v : padrao);

/** `{ diagonal, limitarAoDeslocamento }` da vista, ou null enquanto a Sala não as mandar. Valor desconhecido vira o padrão. */
export function regrasDoPasso(regras) {
  if (!regras || typeof regras !== "object") return null;
  return {
    diagonal: umDe(regras.diagonal, DIAGONAL, DIAGONAL.CHEBYSHEV),
    limitarAoDeslocamento: umDe(regras.limitarAoDeslocamento, LIMITAR_DESLOCAMENTO, LIMITAR_DESLOCAMENTO.NAO),
  };
}

export const vezDaFaixa = (faixa) => JSON.stringify([faixa.rodada, faixa.vezId]);

/**
 * O passo de um token da vista pela conta do Mestre: custo com Diagonal e Terreno Difícil, e o limite pelas ações da vez. `gasto` é o
 * que já andou nesta vez (`somarGasto`). Devolve null sem regras, senão o plano de `planejarMovimento`. Quando as ações que sobram não
 * cobrem o caminho (ou não é a vez dele), Sugerir não tem o que perguntar e recusa como o Automático.
 */
export function planejarPassoDoJogador({ regras, cena, tokens, token, ponto, espaco = null, faixa, gasto = null, usarAcoes = [] }) {
  if (!regras) return null;
  const piso = cena.pisos[0];
  const mpc = cena.grade?.metrosPorCelula > 0 ? cena.grade.metrosPorCelula : 1.5;
  const passos = gasto?.vez === vezDaFaixa(faixa) ? gasto.passos : [];
  const usadas = new Set(passos.flatMap((p) => p.acoes));
  const naVez = faixa.ativa && faixa.vezId === token.id;
  const plano = planejarMovimento({
    encontro: { status: faixa.ativa ? "ativo" : "planejando", ativoId: faixa.vezId, combatentes: tokens.map((t) => ({ id: t.id, tipo: "criatura", flags: {} })) },
    chave: {
      tokens: Object.fromEntries(tokens.map((t) => [t.id, { cenaId: cena.id, piso: piso.id, x: t.x, y: t.y, elevacao: t.elevacao ?? 0, versao: 0 }])),
      movimento: { modo: MODO_MOVIMENTO.LIVRE, limitar: regras.limitarAoDeslocamento, diagonal: regras.diagonal },
    },
    cena: { ...cena, pisos: [{ ...piso, paredes: [], portas: [] }] },
    espacos: Object.fromEntries(tokens.map((t) => [t.id, {
      metrosOcupados: (t.lado ?? 1) * mpc, ...(t.id === token.id ? { deslocamentoM: espaco?.deslocamentoM } : {}),
    }])),
    autor: { papel: "mestre" }, // quem pode mover, a vez e as paredes são do banco, e aqui só se mede
    turno: naVez ? {
      saldosM: Object.fromEntries(passos.map((p) => [p.tipo, p.saldoM])),
      acoes: ["movimento", "bonus", "comum"].filter((a) => !usadas.has(a)),
    } : null,
  }, { id: token.id, destino: ponto, opId: "passo", permitirOcupado: true, usarAcoes });
  const { sugeridas, faltamM } = plano.escolha ?? {};
  return plano.estado === "escolherAcao" && !(sugeridas.length * plano.deslocamentoM >= faltamM)
    ? { ...plano, estado: "recusado", erro: "Deslocamento Insuficiente" } : plano;
}

/** O gasto da vez com mais um passo aceito. Outra vez começa do zero. */
export function somarGasto(gasto, faixa, passo) {
  const vez = vezDaFaixa(faixa);
  return passo ? { vez, passos: [...(gasto?.vez === vez ? gasto.passos : []), passo] } : gasto;
}

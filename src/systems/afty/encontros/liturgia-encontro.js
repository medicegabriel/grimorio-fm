import { LITURGIA, temLiturgia, consumirEventoLiturgia } from "../afty-liturgia-modelos";
import { rolarTeste, rolarDano } from "../ficha/ficha-rolagem";
import { gastaPe, peTempTotal, aplicaCura, aplicaDano, registraRolagem } from "../ficha/ficha-sessao";
import { preparaRolagemCura } from "../afty-cura";

const lista = (x) => Array.isArray(x) ? x : [];
const achar = (e, id) => e.combatentes.find((c) => c.id === id);
const posicao = (p) => p && [p.x, p.y, p.z].every(Number.isFinite);
export const distanciaLiturgia = (a, b) => posicao(a) && posicao(b)
  ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) : Infinity;
const aliado = (a, b) => (a.flags?.lado === "inimigo") === (b.flags?.lado === "inimigo");
const valido = (c) => !!c?.ficha && !!c?.sessao && !c.flags?.abatido && !c.flags?.oculto;
const trocar = (e, id, fn) => ({ ...e, combatentes: e.combatentes.map((c) => c.id === id ? fn(c) : c) });
const sessao = (e, id, fn) => trocar(e, id, (c) => ({ ...c, sessao: fn(c.sessao) }));
const turno = (e, id) => Number(e.liturgiaTurnos?.[id]) || 0;
const podePagar = (s, n) => s.energiaEmVida
  ? s.hpAtual > n * s.energiaEmVida : s.peAtual + peTempTotal(s) >= n;
const nomeFonte = (chave) => `Liturgia: ${LITURGIA[chave].nome}`;

function registro(e, mensagem, id) {
  return { ...e, liturgiaAviso: null, log: [{ id: `liturgia-${Date.now()}-${e.log?.length ?? 0}`,
    ts: Date.now(), rodada: e.rodada, tipo: "acao", mensagem, combatenteId: id }, ...lista(e.log)].slice(0, 200) };
}

function retirarFonte(e, origem, chave, alvo = null) {
  return { ...e, combatentes: e.combatentes.map((c) => {
    if (!c.sessao || (alvo && c.id !== alvo)) return c;
    const manter = (b) => !(b.liturgia && (origem == null || b.origemId === origem) && b.habilidade === chave);
    return { ...c, sessao: { ...c.sessao, buffs: lista(c.sessao.buffs).filter(manter), condicoes: lista(c.sessao.condicoes).filter(manter) } };
  }) };
}

function efeito(e, origem, alvo, chave, canais, duracao = {}) {
  e = retirarFonte(e, null, chave, alvo);
  const entradas = canais.map(([canal, valor, destino]) => ({
    id: `liturgia:${origem}:${chave}:${canal}:${destino ?? ""}`,
    nome: nomeFonte(chave), canal, expr: String(valor), ...(destino ? { alvo: destino } : {}),
    liturgia: true, origemId: origem, habilidade: chave, ...duracao,
  }));
  return sessao(e, alvo, (s) => ({ ...s, buffs: [...lista(s.buffs), ...entradas] }));
}

const canaisTR = (v) => ["fortitude", "reflexos", "vontade", "astucia", "integridade"].map((id) => ["bonusTR", v, id]);

/** O resultado do TR vem da ficha destinatária, incluindo seus buffs atuais. */
function resistir(e, alvo, id, cd, derivar, rng) {
  const c = achar(e, alvo);
  const d = derivar(c);
  const tr = d?.testes?.resistencias?.find((r) => (r.value ?? r.id) === id);
  if (!tr) throw new Error(`Teste de ${id} indisponível para ${c.nome}`);
  const r = rolarTeste({ rotulo: `${c.nome}: ${tr.label ?? id}`, bonus: tr.bonus, dados: tr.dadosExtras, cd }, rng);
  if (d.condicoes?.falhas?.[id]?.length) r.sucesso = false;
  e = sessao(e, alvo, (s) => consumirEventoLiturgia(registraRolagem(s, r), { tipo: "teste", resistenciaId: id }));
  return { encontro: e, sucesso: r.sucesso };
}

function limparAura(e, origem) {
  e = retirarFonte(e, origem, "aurora");
  return sessao(e, origem, (s) => {
    const combate = { ...s.combate };
    for (const k of Object.keys(combate)) if (k.startsWith("sustentacaoFeitico") && combate[k] === s.liturgiaAura?.feiticoId) combate[k] = "";
    return { ...s, combate, liturgiaAura: null };
  });
}

/** Chamado após movimentos, remoções e alterações de sessão. Não reativa auras. */
export function sincronizarLiturgia(e, { limpar = false, inicioTurno = null } = {}) {
  if (!e?.combatentes) return e;
  if (inicioTurno) e = { ...e, liturgiaTurnos: { ...e.liturgiaTurnos, [inicioTurno]: turno(e, inicioTurno) + 1 } };
  for (const c of e.combatentes) {
    const a = c.sessao?.liturgiaAura;
    if (!a) continue;
    const possui = c.ficha?.feiticos?.some((f) => f.id === a.feiticoId && f.liturgia === "aurora");
    const sustentada = Object.entries(c.sessao.combate ?? {}).some(([k, v]) => k.startsWith("sustentacaoFeitico") && v === a.feiticoId);
    if (limpar || !valido(c) || !temLiturgia(c.ficha) || !possui || !sustentada || c.sessao.exaustaoTecnica?.restantes > 0) {
      e = limparAura(e, c.id);
      continue;
    }
    const alvo = achar(e, a.alvo);
    if (inicioTurno === c.id || !valido(alvo) || distanciaLiturgia(c.posicaoLiturgia, alvo?.posicaoLiturgia) > 6) e = retirarFonte(e, c.id, "aurora");
  }
  return { ...e, combatentes: e.combatentes.map((c) => {
    if (!c.sessao) return c;
    const manter = (b) => !b.liturgia || (!limpar
      && (b.expiraRodada == null || e.rodada < b.expiraRodada)
      && (b.expiraTurno == null || turno(e, b.origemId) < b.expiraTurno)
      && (b.habilidade !== "aurora" || !!achar(e, b.origemId)?.sessao?.liturgiaAura));
    const pvTempFontes = { ...c.sessao.pvTempFontes };
    if (limpar) for (const k of Object.keys(pvTempFontes)) if (k.startsWith("Liturgia:")) delete pvTempFontes[k];
    return { ...c, sessao: { ...c.sessao, buffs: lista(c.sessao.buffs).filter(manter),
      condicoes: lista(c.sessao.condicoes).filter(manter), pvTempFontes,
      ...(limpar ? { liturgiaPresenceRodada: null, liturgiaDanos: [] } : {}) } };
  }) };
}

/** Sustentação é paga uma vez na nova rodada, sem disparar a passiva. */
export function manterLiturgia(e, derivar) {
  for (const c of e.combatentes) {
    const a = c.sessao?.liturgiaAura;
    if (!a || a.pagaRodada >= e.rodada) continue;
    const f = derivar(c)?.feiticos?.lista?.find((x) => x.id === a.feiticoId);
    const custo = f?.liturgia?.calc?.upkeepPE;
    if (f?.bloqueado || !Number.isFinite(custo) || !podePagar(c.sessao, custo)) {
      e = registro(limparAura(e, c.id), `${c.nome}: Satz Aurora encerrada.`, c.id);
    } else {
      e = sessao(e, c.id, (s) => ({ ...gastaPe(s, custo), liturgiaAura: { ...s.liturgiaAura, pagaRodada: e.rodada } }));
      e = registro(e, `${c.nome}: sustentação de Satz Aurora, ${custo} PE.`, c.id);
    }
  }
  return sincronizarLiturgia(e);
}

/** Transação indivisível: qualquer erro mantém recursos e destinatários intactos. */
export function executarLiturgia(original, pedido, derivar, rng = Math.random) {
  let e = original;
  try {
    const c = achar(e, pedido.origem);
    if (pedido.tipo === "posicao") {
      if (!c || !posicao(pedido.posicao)) throw new Error("Posição inválida");
      return sincronizarLiturgia(trocar(e, c.id, (x) => ({ ...x, posicaoLiturgia: { ...pedido.posicao } })));
    }
    if (pedido.tipo === "dano") {
      const pendente = c?.sessao?.liturgiaDanos?.find((p) => p.id === pedido.id);
      if (!pendente || !Number.isFinite(pedido.valor) || pedido.valor < 0 || !Number.isInteger(pedido.valor)) throw new Error("Dano inválido");
      return registro(sessao(e, c.id, (s) => ({ ...aplicaDano(s, pedido.valor),
        liturgiaDanos: s.liturgiaDanos.filter((p) => p.id !== pedido.id) })), `${c.nome}: ${pedido.valor} de dano aplicado.`, c.id);
    }
    if (!valido(c) || !temLiturgia(c.ficha)) throw new Error("Liturgia indisponível");
    if (e.status !== "ativo" || !c.sessao.combate?.ativo) throw new Error("Fora de combate");
    if (pedido.tipo === "encerrar") return registro(limparAura(e, c.id), `${c.nome}: Satz Aurora encerrada.`, c.id);
    const f = derivar(c)?.feiticos?.lista?.find((x) => x.id === pedido.feitico);
    if (!f?.liturgia || f.bloqueado || f.avisos?.some((x) => /inacessível/i.test(x))) throw new Error("Feitiço indisponível");
    const { chave, eid, calc } = f.liturgia;
    const def = { ...LITURGIA[chave], alcance: calc?.alcance ?? LITURGIA[chave].alcance, raio: calc?.area ?? LITURGIA[chave].raio };
    if (pedido.tipo === "eid") {
      if (!def.eids.includes(pedido.eid)) throw new Error("Eid inválido");
      if (chave === "aurora" && c.sessao.liturgiaAura) throw new Error("Encerre a aura antes de trocar o Eid");
      return sessao(e, c.id, (s) => ({ ...s, combate: { ...s.combate, eids: { ...s.combate.eids, [f.id]: pedido.eid } } }));
    }
    if (!["conjurar", "aura"].includes(pedido.tipo)) throw new Error("Ação inválida");
    if (chave === "presence") throw new Error("Passiva exige uma conjuração");
    const renovar = pedido.tipo === "aura";
    if (renovar && (chave !== "aurora" || !c.sessao.liturgiaAura || c.sessao.liturgiaAura.turnoUsado === turno(e, c.id))) throw new Error("Aura já resolvida neste turno");
    if (!renovar && !podePagar(c.sessao, f.custoPE)) throw new Error("PE insuficiente");
    const alvo = achar(e, pedido.alvo);
    const benigno = eid !== "wille" || ["blume", "requiem"].includes(chave) && eid === "rein";
    const checar = (a, amigo, alcance, de = c) => {
      if (!valido(a) || aliado(c, a) !== amigo) throw new Error("Destinatário inválido");
      if (distanciaLiturgia(de.posicaoLiturgia, a.posicaoLiturgia) > alcance) throw new Error("Destinatário fora de alcance ou sem posição");
    };
    let afetados = [];
    if (def.raio) {
      if (!posicao(pedido.centro) || distanciaLiturgia(c.posicaoLiturgia, pedido.centro) > def.alcance) throw new Error("Centro fora de alcance ou sem posição");
      const candidatos = e.combatentes.filter((x) => valido(x) && aliado(c, x) === (eid === "rein"));
      if (candidatos.some((x) => !posicao(x.posicaoLiturgia))) throw new Error("Defina as posições dos combatentes");
      afetados = candidatos.filter((x) => distanciaLiturgia(x.posicaoLiturgia, pedido.centro) <= def.raio);
      if (!afetados.length) throw new Error("Nenhum destinatário na área");
    } else {
      checar(alvo, chave === "windhose" ? false : benigno, def.alcance);
      afetados = [alvo];
    }
    const parceiro = achar(e, pedido.aliado);
    if (chave === "windhose") { checar(parceiro, true, 6, alvo); checar(parceiro, true, def.alcance); }
    const d = derivar(c);
    const presence = d.feiticos.lista.some((x) => x.liturgia?.chave === "presence" && !x.bloqueado);
    const brilhar = !renovar && def.nivel >= 1 && presence && c.sessao.liturgiaPresenceRodada !== e.rodada && pedido.presence;
    const beneficiario = achar(e, pedido.presence);
    if (brilhar) checar(beneficiario, true, 6);
    if (chave === "aurora") {
      const vagas = (d.combate?.estadosExtras ?? []).filter((x) => x.id.startsWith("sustentacaoFeitico"));
      const vaga = vagas.find((x) => !c.sessao.combate[x.id] || c.sessao.combate[x.id] === f.id);
      if (!vaga) throw new Error("Sem vaga de sustentação");
      e = retirarFonte(e, c.id, "aurora");
      e = sessao(e, c.id, (s) => ({ ...s, combate: { ...s.combate, [vaga.id]: f.id },
        liturgiaAura: { feiticoId: f.id, eid, alvo: alvo.id, turnoUsado: turno(e, c.id), pagaRodada: e.rodada } }));
    }
    if (!renovar) e = sessao(e, c.id, (s) => gastaPe(s, f.custoPE));
    const cd = calc?.cd ?? d.cd;
    let rolagem = null;
    if (def.raio) {
      const desc = f.rolagens?.[0];
      if (!desc) throw new Error("Rolagem indisponível");
      rolagem = rolarDano(preparaRolagemCura({ ...desc, tipo: "dano", rotulo: `${f.nome}: ${eid}`, tom: eid === "rein" ? "cura" : "dano" }, d.efeitos), rng);
      e = sessao(e, c.id, (s) => registraRolagem(s, rolagem));
    }
    for (const a of afetados) {
      let sucesso = false;
      const precisaTR = def.raio ? eid !== "rein" : chave === "windhose" || eid === "wille";
      if (precisaTR) {
        const r = resistir(e, a.id, (def.raio || chave === "wind") ? "reflexos" : "vontade", cd, derivar, rng);
        e = r.encontro; sucesso = r.sucesso;
      }
      const expiraRodada = e.rodada + (chave === "alchimie" || chave === "melodie" || chave === "wind" ? 2 : 1);
      if (chave === "alchimie" && (!sucesso || eid !== "wille")) e = efeito(e, c.id, a.id, chave,
        eid === "rein" ? canaisTR(calc.valor) : [["bonusAcerto", calc.valor]], { expiraRodada, consumir: eid === "rein" ? "tr" : "ataque" });
      if (chave === "melodie") e = efeito(e, c.id, a.id, chave, ["ct", "im", "pf"].map((t) => ["rdTipo", calc.valor, t]), { expiraRodada });
      if (chave === "autosuggestion") e = efeito(e, c.id, a.id, chave, [["bonusAcerto", calc.valor]], { expiraRodada });
      if (chave === "wind" && !sucesso) {
        e = retirarFonte(e, null, chave, a.id);
        e = sessao(e, a.id, (s) => ({ ...s, condicoes: [...s.condicoes, { id: `liturgia:${c.id}:wind`, nome: "Lento", forca: "media", liturgia: true, origemId: c.id, habilidade: chave, expiraRodada }] }));
      }
      if (chave === "windhose") {
        const prejuizo = calc.efeitos.find((x) => x.efeito === "prejuizoRolagem").valor;
        const bonus = calc.efeitos.find((x) => x.efeito === "ataque").valor;
        e = efeito(e, c.id, a.id, chave, [["bonusAcerto", sucesso ? Math.ceil(prejuizo / 2) : prejuizo]], { expiraRodada, consumir: "ataque" });
        e = efeito(e, c.id, parceiro.id, chave, [["bonusAcerto", bonus]], { expiraRodada, consumir: "ataque" });
      }
      if (chave === "aurora") e = efeito(e, c.id, a.id, chave,
        [[eid === "rein" ? "defesa" : "bonusAcerto", eid === "wille" && sucesso ? Math.ceil(calc.valor / 2) : calc.valor]], { expiraTurno: turno(e, c.id) + 1 });
      if (def.raio && eid === "rein") {
        e = sessao(e, a.id, (s) => calc.ehTemporario
          ? { ...s, pvTempFontes: { ...s.pvTempFontes, [nomeFonte(chave)]: rolagem.total } }
          : aplicaCura(s, rolagem.total, derivar(achar(e, a.id)).hp, { externa: a.id !== c.id }));
      }
      if (def.raio && eid !== "rein") {
        const bruto = sucesso ? Math.floor(rolagem.total / 2) : rolagem.total;
        e = sessao(e, a.id, (s) => ({ ...s, liturgiaDanos: [...lista(s.liturgiaDanos), {
          id: `${rolagem.id}:${a.id}`, nome: f.nome, bruto, tipo: "im", origemId: c.id,
        }] }));
        if (eid === "wille" && !sucesso) {
          const p = a.posicaoLiturgia, centro = pedido.centro;
          const dist = distanciaLiturgia(p, centro);
          const fator = dist > 0 ? Math.min(def.nivel === 3 ? 3 : 6, dist) / dist : 0;
          e = trocar(e, a.id, (x) => ({ ...x, posicaoLiturgia: Object.fromEntries(["x", "y", "z"].map((k) => [k, p[k] + (centro[k] - p[k]) * fator])) }));
        }
      }
    }
    if (brilhar) {
      const canais = eid === "rein" ? canaisTR(1) : [[eid === "mut" ? "bonusAcerto" : "movimento", eid === "mut" ? 1 : 1.5]];
      e = efeito(e, c.id, beneficiario.id, "presence", canais, { expiraTurno: turno(e, c.id) + 1,
        ...(eid !== "wille" ? { consumir: eid === "rein" ? "tr" : "ataque" } : {}) });
      e = sessao(e, c.id, (s) => ({ ...s, liturgiaPresenceRodada: e.rodada }));
    }
    return registro(sincronizarLiturgia(e), `${c.nome}: ${f.nome} (${eid}), ${renovar ? 0 : f.custoPE} PE.`, c.id);
  } catch (erro) {
    return { ...original, liturgiaAviso: erro.message };
  }
}

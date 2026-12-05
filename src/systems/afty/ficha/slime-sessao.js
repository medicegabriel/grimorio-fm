import { estadoSlime, armasSlime, validarAtivacaoSlime, orcamentoOcupadoSlime } from "../afty-slime";
import { gastaPe, peTempTotal, aplicaCura } from "./ficha-sessao";

const falha = (sessao, erro) => ({ sessao, erro });
const gravar = (sessao, slime) => ({ sessao: { ...sessao, slime }, erro: null });
const pagar = (s, pe) => Number.isInteger(pe) && pe >= 0 && s.peAtual + peTempTotal(s) >= pe && !s.energiaEmVida;

/** Cobrança atômica. Não emite buffs fictícios nem rola ataques pelo jogador. */
export function ativarSlime(sessao, derived, pedido) {
  const ctx = derived.slime;
  if (!ctx || !sessao.combate?.ativo) return falha(sessao, "Inicie o combate para ativar");
  const anterior = estadoSlime(sessao);
  const adicionar = pedido.adicionar === true;
  const novas = Array.isArray(pedido.selecoes) ? pedido.selecoes.map((s) => ({ ...s })) : [];
  if (adicionar && (anterior.modo !== "completo" || novas.length !== 1 || !["corpo_borrado", "divisao_gelatinosa", "regeneracao_monstruosa"].includes(novas[0].id))) return falha(sessao, "Apenas Feitiços Biológicos podem ser adicionados à forma ativa");
  const modo = adicionar ? "completo" : pedido.modo;
  // Uma nova Divisão extingue o grupo anterior, mantendo somente uma parcela.
  const mantidas = adicionar ? anterior.ativos.filter((s) => !(novas[0].id === "divisao_gelatinosa" && s.id === "divisao_gelatinosa")) : [];
  const selecoes = [...mantidas, ...novas];
  const base = adicionar ? anterior : { ...anterior, ativos: [] };
  const config = adicionar ? anterior : pedido;
  const erro = validarAtivacaoSlime(ctx, base, modo, selecoes, config);
  if (erro) return falha(sessao, erro);
  const divisao = novas.some((s) => s.id === "divisao_gelatinosa");
  const regen = novas.some((s) => s.id === "regeneracao_monstruosa");
  if (divisao && (!Number.isInteger(pedido.slimes) || pedido.slimes < 3 || pedido.slimes > 6)) return falha(sessao, "Informe o resultado de 1d4+2 Slimes (3 a 6)");
  const vigor = Number(pedido.vigor ?? 0);
  if (!Number.isInteger(vigor) || vigor < 0 || vigor > (derived.maestria ?? 0)
    || (vigor > 0 && (adicionar || modo !== "completo" || !ctx.talentos.includes("vigor_monstruoso")))) return falha(sessao, "Gasto de Vigor inválido");
  const custo = (modo === "completo" && !adicionar ? 2 : 0) + vigor
    + novas.reduce((s, a) => s + ctx.capacidades.find((c) => c.id === a.id).custo, 0) + (regen ? 1 : 0);
  if (!pagar(sessao, custo)) return falha(sessao, "PE insuficiente ou reserva incompatível");
  const pago = gastaPe(sessao, custo);
  const slime = { ...anterior, modo, ativos: selecoes, tipoBase: config.tipoBase ?? "ct", garraBase: !!config.garraBase,
    regeneracaoUsada: anterior.regeneracaoUsada || regen,
    regenerado: regen ? 0 : anterior.regenerado,
    curaTurno: regen ? sessao.rodada : anterior.curaTurno,
    grupo: divisao ? pedido.slimes : selecoes.some((s) => s.id === "divisao_gelatinosa") ? anterior.grupo : 0,
    pePagos: anterior.pePagos + custo,
    acertos: adicionar ? anterior.acertos : [],
  };
  const fontes = { ...(pago.pvTempFontes ?? {}) };
  if (!adicionar) {
    delete fontes["slime:vigor"];
    if (vigor) fontes["slime:vigor"] = 3 * vigor;
  }
  return gravar({ ...pago, pvTempFontes: fontes }, slime);
}

export function encerrarSlime(sessao, id = null) {
  const e = estadoSlime(sessao);
  const ativos = id ? e.ativos.filter((a) => a.id !== id) : [];
  const fontes = { ...(sessao.pvTempFontes ?? {}) };
  if (!id) delete fontes["slime:vigor"];
  const slime = { ...e, ativos,
    modo: !id || (e.modo === "parcial" && !ativos.length) ? "nenhum" : e.modo,
    grupo: id && id !== "divisao_gelatinosa" ? e.grupo : 0, acertos: [],
  };
  return gravar({ ...sessao, pvTempFontes: fontes }, estadoSlime({ slime }));
}

export function registrarAcertoSlime(sessao, derived, { arma, alvo, evento }) {
  if (!derived.slime || !sessao.combate?.ativo) return falha(sessao, "Combate indisponível");
  const e = estadoSlime(sessao);
  const w = armasSlime(derived.slime, e).find((a) => a.id === arma);
  if (!w || !alvo?.trim() || !evento) return falha(sessao, "Informe arma, alvo e confirmação de acerto");
  if (e.acertos.some((a) => a.evento === evento)) return falha(sessao, "Acerto já registrado");
  return gravar(sessao, { ...e, acertos: [...e.acertos.filter((a) => a.rodada === sessao.rodada),
    { arma, alvo: alvo.trim(), evento, garra: !!w.garra, rodada: sessao.rodada }].slice(-50) });
}

export function dispararSlime(sessao, derived, { id, arma, alvo, confirmado, imune = false }) {
  const ctx = derived.slime;
  if (!ctx || !sessao.combate?.ativo) return falha(sessao, "Combate indisponível");
  const e = estadoSlime(sessao);
  const cap = ctx.capacidades.find((a) => a.id === id);
  if (!cap?.disponivel) return falha(sessao, cap?.bloqueio ?? "Capacidade inválida");
  if (e.usos[id] === sessao.rodada) return falha(sessao, "Já utilizada nesta rodada");
  if (!confirmado) return falha(sessao, "Confirme o gatilho na mesa");
  if (!armasSlime(ctx, e).some((a) => a.id === arma)) return falha(sessao, "Arma natural indisponível");
  const acertos = e.acertos.filter((a) => a.rodada === sessao.rodada && a.alvo === alvo);
  if (id === "dilacerar") {
    if (acertos.filter((a) => a.garra).length < 2) return falha(sessao, "Registre dois acertos com garras no mesmo alvo e rodada");
  } else {
    if (!["agarrar_aprimorado", "arma_natural_extra", "veneno_assimilado"].includes(id)) return falha(sessao, "Capacidade sem disparo pontual");
    const ativa = e.ativos.some((a) => a.id === id && (id === "arma_natural_extra" ? arma === "slime:extra" : a.arma === arma));
    if (!ativa) return falha(sessao, "Adaptação não está ativa nessa arma");
    if (id !== "arma_natural_extra" && !acertos.some((a) => a.arma === arma)) return falha(sessao, "Registre o acerto no alvo");
  }
  if (!pagar(sessao, 1)) return falha(sessao, "PE insuficiente");
  const resultado = id === "dilacerar" ? "2d8 Cortante, aplicação de mesa"
    : id === "veneno_assimilado" ? (imune ? "Veneno impedido pela imunidade" : "1d12 de perda de vida, aplicação de mesa")
      : id === "agarrar_aprimorado" ? "Tentativa de agarrar como ação livre, resolução de mesa" : "Ataque corpo a corpo adicional, resolução de mesa";
  return gravar(gastaPe(sessao, 1), { ...e, pePagos: e.pePagos + 1, usos: { ...e.usos, [id]: sessao.rodada }, resultado });
}

export function regenerarSlime(sessao, derived, confirmarInicioTurno) {
  const e = estadoSlime(sessao);
  if (!derived.slime || !sessao.combate?.ativo || !e.ativos.some((a) => a.id === "regeneracao_monstruosa")) return falha(sessao, "Regeneração inativa");
  if (!confirmarInicioTurno || e.curaTurno === sessao.rodada) return falha(sessao, "Confirme um novo início de turno");
  if (sessao.vital?.estado === "morto") return falha(sessao, "Regeneração não reverte morte");
  const cura = Math.min(5, 30 - e.regenerado, Math.max(0, derived.hp - sessao.hpAtual));
  const regenerado = e.regenerado + cura;
  const ativos = regenerado >= 30 ? e.ativos.filter((a) => a.id !== "regeneracao_monstruosa") : e.ativos;
  return gravar(aplicaCura(sessao, cura, derived.hp), { ...e, regenerado, ativos, curaTurno: sessao.rodada,
    modo: e.modo === "parcial" && !ativos.length ? "nenhum" : e.modo });
}

export function sacrificarSlime(sessao, derived, { dano, alcanceConfirmado }) {
  const e = estadoSlime(sessao);
  if (!derived.slime || !sessao.combate?.ativo || e.grupo < 1 || !e.ativos.some((a) => a.id === "divisao_gelatinosa")) return falha(sessao, "Grupo de Slimes indisponível");
  if (!alcanceConfirmado || !Number.isFinite(dano) || dano <= 0) return falha(sessao, "Confirme o Slime em alcance curto e o dano recebido");
  if (e.mitigacaoRodada === sessao.rodada) return falha(sessao, "Sacrifício já usado nesta rodada");
  const grupo = e.grupo - 1;
  const ativos = grupo ? e.ativos : e.ativos.filter((a) => a.id !== "divisao_gelatinosa");
  // Não decide arredondamento nem aplica dano ao dono fora do resolvedor nativo.
  return gravar(sessao, { ...e, grupo, ativos, mitigacaoRodada: sessao.rodada,
    modo: e.modo === "parcial" && !ativos.length ? "nenhum" : e.modo,
    resultado: `Dano reduzido à metade: ${dano / 2}. Aplicação de mesa` });
}

export function resumoSlime(sessao, derived) {
  const e = estadoSlime(sessao);
  return { ...e, ocupado: orcamentoOcupadoSlime(e), limite: derived.slime?.orcamento ?? 0, armas: armasSlime(derived.slime, e) };
}

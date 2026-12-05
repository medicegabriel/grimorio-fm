import { nivelDaFicha } from "./afty-addons";
// Slime v2: a Coleção Biológica preserva as escolhas antigas para revisão.
const lista = (v) => Array.isArray(v) ? v : [];
const TALENTO_PEQUENO_SLIME = "slime:pequeno_slime";
const pacoteSlime = (c) => lista(c?.addons).find((p) => p?.id === "slime");
export const CAPACIDADES_SLIME = [
  ["agarrar_aprimorado", "Agarrar Aprimorado", 1, "Condição Corporal", 1, true],
  ["arma_natural_extra", "Arma Natural Extra", 1, "Condição Corporal", 1],
  ["carapaca_espinhosa", "Carapaça Espinhosa", 1, "Condição Corporal", 1, false, true],
  ["tentaculos", "Tentáculos", 1, "Condição Corporal", 1, true, true],
  ["brutalidade_assimilada", "Brutalidade Assimilada", 4, "Condição Corporal", 1, true],
  ["orgao_elemental", "Órgão Elemental", 4, "Condição Corporal", 1, true, true],
  ["corpo_borrado", "Corpo Borrado", 4, "Feitiço Biológico", 2, false, true],
  ["dilacerar", "Dilacerar", 4, "Técnica Corporal", 1, true],
  ["veneno_assimilado", "Veneno Assimilado", 6, "Condição Corporal", 2, true, true],
  ["divisao_gelatinosa", "Divisão Gelatinosa", 6, "Feitiço Biológico", 1],
  ["regeneracao_monstruosa", "Regeneração Monstruosa", 10, "Feitiço Biológico", 1],
].map(([id, nome, nivel, categoria, custo, arma = false, repetivel = false]) => ({ id, nome, nivel, categoria, custo, arma, repetivel,
  acao: id === "divisao_gelatinosa" ? "Ação comum" : id === "dilacerar" ? "Após dois acertos com garras" : "Ação bônus" }));

export function temSlimeHibrido(c) {
  return ["afty", "player"].includes(c?.rulesVersion) && c?.core?.origem?.id === "slime:slime"
    && Number(String(pacoteSlime(c)?.versao).split(".")[0]) >= 2;
}

export function ajustarTalentoLegadoSlime(c) {
  const talentos = lista(c?.talentos);
  if (!talentos.includes(TALENTO_PEQUENO_SLIME)) return c;
  const origens = lista(pacoteSlime(c)?.acrescenta?.origens);
  const origem = origens.find((o) => o?.id === "slime" || o?.id === "slime:slime");
  if (!lista(origem?.caracteristicas).some((carac) => carac?.id === "pequeno_slime")) return c;
  return { ...c, talentos: talentos.filter((id) => id !== TALENTO_PEQUENO_SLIME) };
}

export function contextoSlime(c, talentosResolvidos = null, nd = nivelDaFicha(c), aparenciaAlterada = null) {
  if (!temSlimeHibrido(c)) return null;
  const adquiridos = new Set(lista(c.talentos));
  const inacessiveis = new Set(lista(talentosResolvidos?.inacessiveis));
  const catalogo = lista(pacoteSlime(c).acrescenta?.talentos).filter((t) => typeof t?.id === "string");
  const ids = new Set(catalogo.map((t) => t.id.replace(/^slime:/, "")));
  const talentos = [...ids].filter((id) => adquiridos.has(`slime:${id}`) && !inacessiveis.has(`slime:${id}`));
  const fontes = lista(c.slime?.fontes).filter((f) => f && typeof f.id === "string");
  const antigas = lista(c.escolhasTalento?.["slime:transformacao_monstruosa"]);
  const opcoes = catalogo
    .find((t) => t.id === "transformacao_monstruosa" || t.id === "slime:transformacao_monstruosa")?.escolha?.opcoes ?? [];
  return {
    nivel: Number(nd), talentos, orcamento: talentos.length, aparenciaAlterada,
    // Armas externas são atestadas pela mesa, com referência à fonte real.
    armas: lista(c.slime?.armas).filter((a) => a?.validada === true && a.id && a.nome?.trim() && a.fonte?.trim()),
    capacidades: CAPACIDADES_SLIME.map((a) => {
      const origens = fontes.filter((f) => f.validada === true && f.nome?.trim() && lista(f.adaptacoes).includes(a.id));
      const conhecida = origens.length > 0;
      const pendente = !conhecida && (antigas.some((id) => id === a.id || id === `slime:${a.id}`)
        || fontes.some((f) => lista(f.adaptacoes).includes(a.id)));
      const bloqueio = !talentos.includes("transformacao_monstruosa") ? "Requer Transformação Monstruosa"
        : Number(nd) < a.nivel ? `Requer nível ${a.nivel}` : !conhecida ? (pendente ? "Assimilação pendente de revisão" : "Não assimilada") : null;
      return { ...a, conhecida, pendente, disponivel: !bloqueio, bloqueio, fontes: origens.map((f) => ({ id: f.id, nome: f.nome })),
        descricao: opcoes.find((o) => o.id === a.id || o.id === `slime:${a.id}`)?.descricao ?? "" };
    }),
  };
}

export function slimeEmBranco() {
  return { modo: "nenhum", ativos: [], regeneracaoUsada: false, regenerado: 0, curaTurno: null, usos: {}, acertos: [], grupo: 0, mitigacaoRodada: null, pePagos: 0 };
}
export function estadoSlime(s) {
  const e = s?.slime;
  const ativos = lista(e?.ativos);
  const temArmaExtra = ativos.some((a) => a.id === "arma_natural_extra");
  // Uma adaptação vinculada à arma extra termina junto com a arma.
  const sustentados = temArmaExtra ? ativos : ativos.filter((a) =>
    a.arma !== "slime:extra" || !CAPACIDADES_SLIME.some((cap) => cap.id === a.id && cap.arma));
  return { ...slimeEmBranco(), ...(e && typeof e === "object" ? e : {}), ativos: sustentados, acertos: lista(e?.acertos), usos: e?.usos ?? {} };
}
export function orcamentoOcupadoSlime(e) {
  return lista(e.ativos).reduce((n, a) => n + (CAPACIDADES_SLIME.find((c) => c.id === a.id)?.custo ?? 0), 0);
}
export function armasSlime(ctx, e) {
  if (!ctx) return [];
  const armas = [...ctx.armas];
  const instinto = e.modo === "completo" && ctx.talentos.includes("instinto_monstruoso") ? 1 : 0;
  if (e.modo === "completo") armas.push({ id: "slime:base", nome: "Arma da Forma Monstruosa", tipo: e.tipoBase ?? "ct", garra: !!e.garraBase, dado: "1d6" });
  const extra = e.ativos.find((a) => a.id === "arma_natural_extra");
  if (extra) armas.push({ id: "slime:extra", nome: "Arma Natural Extra", tipo: extra.tipo ?? "ct", garra: !!extra.garra, dado: "1d6" });
  return armas.map((a) => ({ ...a,
    critico: (Number(a.critico) || 2) + instinto,
    tipo: e.ativos.some((x) => x.id === "tentaculos" && x.arma === a.id) ? "im" : a.tipo,
    alcanceExtra: e.ativos.some((x) => x.id === "tentaculos" && x.arma === a.id) ? 3 : 0,
    elemental: e.ativos.find((x) => x.id === "orgao_elemental" && x.arma === a.id)?.elemento ?? null,
  }));
}

export function validarAtivacaoSlime(ctx, anterior, modo, selecoes, { tipoBase = "ct", garraBase = false } = {}) {
  if (!ctx) return "Slime híbrido indisponível";
  if (!["parcial", "completo"].includes(modo)) return "Modo inválido";
  if (modo === "completo" && (!ctx.talentos.includes("forma_monstruosa") || ctx.nivel < 4)) return "Requer Forma Monstruosa e nível 4";
  if (modo === "parcial" && selecoes.length !== 1) return "Alteração Parcial exige uma sustentação";
  if (!["ct", "pf", "im"].includes(tipoBase)) return "Tipo físico inválido";
  const nova = { ...anterior, modo, ativos: selecoes, tipoBase, garraBase };
  const armas = armasSlime(ctx, nova);
  const contagem = {};
  for (const s of selecoes) {
    const a = ctx.capacidades.find((c) => c.id === s.id);
    if (!a || !a.disponivel) return a?.bloqueio ?? "Capacidade inválida";
    if (a.id === "dilacerar") return "Dilacerar é uma técnica instantânea";
    contagem[a.id] = (contagem[a.id] ?? 0) + 1;
    if (!a.repetivel && contagem[a.id] > 1) return "Esta capacidade não se repete";
    if (a.id === "corpo_borrado" && (contagem[a.id] > 2 || (modo !== "completo" && contagem[a.id] > 1))) return "Corpo Borrado duplo exige Forma Monstruosa";
    if (a.arma && !armas.some((w) => w.id === s.arma)) return "Requer arma natural válida";
    if (["tentaculos", "orgao_elemental", "veneno_assimilado"].includes(a.id)
      && selecoes.filter((x) => x.id === a.id && x.arma === s.arma).length > 1) return "Escolha armas naturais diferentes";
    if (a.id === "orgao_elemental" && !["acido", "chocante", "queimante", "congelante"].includes(s.elemento)) return "Escolha um elemento válido";
    if (a.id === "arma_natural_extra" && !["ct", "pf", "im"].includes(s.tipo ?? "ct")) return "Tipo físico inválido";
    if (a.id === "regeneracao_monstruosa" && anterior.regeneracaoUsada && !anterior.ativos.some((x) => x === s)) return "Regeneração já utilizada nesta cena";
  }
  if (modo === "completo" && orcamentoOcupadoSlime(nova) > ctx.orcamento) return "Orçamento de adaptações excedido";
  return null;
}

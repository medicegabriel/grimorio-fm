// Homebrew da Liturgia aprovado em 2026-11-07. Não altera tabelas gerais.
export const EIDS = { mut: "Mut", rein: "Rein", wille: "Wille" };
export const LITURGIA = {
  alchimie: { nome: "Alchimie Eid", nivel: 0, eids: ["mut", "rein", "wille"], alcance: 9 },
  presence: { nome: "Shining Presence", nivel: 2, eids: [], alcance: 6 },
  melodie: { nome: "Vertrauen Melodie", nivel: 2, eids: ["rein"], alcance: 18 },
  autosuggestion: { nome: "Autosuggestion", nivel: 2, eids: ["mut"], alcance: 18 },
  blume: { nome: "Blatt Blume", nivel: 3, eids: ["mut", "rein", "wille"], alcance: 24, raio: 9 },
  wind: { nome: "Wind Einfallen", nivel: 2, eids: ["wille"], alcance: 18 },
  windhose: { nome: "[Mod] Windhose", nivel: 3, eids: ["mut", "wille"], alcance: 24 },
  aurora: { nome: "Satz Aurora", nivel: 4, eids: ["mut", "rein", "wille"], alcance: 6 },
  requiem: { nome: "Requiem", nivel: 5, eids: ["mut", "rein", "wille"], alcance: 48, raio: 18 },
};
export const temLiturgia = (c) => ["afty", "player"].includes(c?.rulesVersion)
  && (c.addons ?? []).some((p) => p.permite?.includes("liturgiaRessonancia"));
export const chaveLiturgia = (f) => Object.hasOwn(LITURGIA, f?.liturgia) ? f.liturgia : null;

/** Modos compartilham id e vaga. Não são Variações de Liberação. */
export function feiticoNoEid(f, escolhido) {
  const chave = chaveLiturgia(f);
  if (!chave) return f;
  const def = LITURGIA[chave];
  const eid = def.eids.includes(escolhido) ? escolhido : def.eids[0];
  const base = { ...f, eid, nivel: def.nivel };
  const aux = (efeitoAux, extra = {}) => ({ ...base, tipo: "auxiliar", efeitoAux,
    duracaoAux: "imediata", acaoAux: "bonus", alvosAux: 1, umGolpe: false,
    multiplosAtivo: false, ...extra });
  if (chave === "presence") return { ...base, tipo: "passivo", efeitosPassivo: [] };
  if (chave === "alchimie") return aux(eid === "mut" ? "ataque" : eid === "rein" ? "tr" : "prejuizoRolagem");
  if (chave === "melodie") return aux("rd", { duracaoAux: "duradoura", rodadasDur: 2, tiposDanoExtra: 2, acaoAux: "comum" });
  if (chave === "autosuggestion") return aux("ataque");
  if (chave === "aurora") return aux(eid === "mut" ? "ataque" : eid === "rein" ? "defesa" : "prejuizoRolagem",
    { duracaoAux: "sustentada", acaoAux: "comum" });
  if (chave === "windhose") return aux("prejuizoRolagem", { multiplosAtivo: true,
    duracaoMult: "imediata", acaoMult: "comum", alvosMult: 1,
    efeitosMult: [{ efeito: "prejuizoRolagem", nivel: 2 }, { efeito: "ataque", nivel: 1 }] });
  if (chave === "wind") return { ...base, tipo: "dano", focoCondicao: true, alvo: "unico", acao: "comum",
    resolucao: "tr", condicoes: [{ nome: "Lento", forca: "media" }] };
  return { ...base, tipo: eid === "rein" ? "curativo" : "dano", alvo: "area", formaArea: "esfera",
    acao: "comum", resolucao: "tr", tipoDano: "impacto", remocao: "nenhuma", condicoes: [],
    trocas: { dados: 0, acerto: 0, cd: 0, alcance: 0, area: 0, empurraoDados: 0 } };
}

/** Exceções aprovadas conservam os calculadores nativos e suas demais fontes. */
export function ajustarCalculoLiturgia(f, calc) {
  if (!calc || !chaveLiturgia(f)) return calc;
  if (f.liturgia === "aurora" && f.eid === "mut") return { ...calc, valor: calc.valor - 2,
    notas: [...(calc.notas ?? []), "Liturgia: ajuste de -2 no bônus de ataque sustentado."] };
  return calc;
}

export function consumirEventoLiturgia(sessao, desc) {
  const evento = desc?.resistenciaId ? "tr" : (desc?.ataqueId || desc?.linhaArma || desc?.eventoLiturgia === "ataque") ? "ataque" : null;
  if (!evento || desc.tipo === "dano") return sessao;
  const buffs = (sessao.buffs ?? []).filter((b) => !(b.liturgia && b.consumir === evento));
  return buffs.length === sessao.buffs?.length ? sessao : { ...sessao, buffs };
}

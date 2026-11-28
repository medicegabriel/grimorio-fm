/**
 * ============================================================
 * O PADRÃO DO LIVRO, medido no próprio catálogo (2026-11-24)
 * ============================================================
 * O Criar Homebrew mostra "Acima do Padrão do Livro" quando um número passa do
 * maior que o livro usa no mesmo lugar (autor, 2026-11-24: aviso âmbar, sem
 * travar, a mesa decide).
 *
 * ⚠ NENHUM NÚMERO É INVENTADO AQUI. O teto sai do catálogo do livro que a tela
 * entrega (`catalogoBasicoDaFamilia` mais os mapas de `afty-efeitos-conteudo`),
 * então uma errata do livro move o teto junto. Quem não tem par no livro (um
 * canal que nenhum Talento usa, uma arma de classe nova) não ganha aviso.
 *
 * Só bônus CONSTANTE entra na conta. Fórmula depende da ficha, e um teto medido
 * em fórmula seria chute.
 *
 * Puro e sem import: os catálogos chegam por parâmetro.
 * ============================================================
 */

const NUMERO = /^-?\d+(\.\d+)?$/;
const constante = (ef) => (ef && NUMERO.test(String(ef.expr ?? "").trim()) ? Number(ef.expr) : null);
const lista = (x) => (Array.isArray(x) ? x : []);
const maior = (mapa, chave, valor) => {
  if (valor == null) return;
  if (mapa[chave] == null || valor > mapa[chave]) mapa[chave] = valor;
};

/** A média de um dado "XdY", que é o que dá para comparar entre dados diferentes. */
export function mediaDoDado(dado) {
  const m = /^(\d+)d(\d+)$/.exec(String(dado ?? "").trim());
  return m ? (Number(m[1]) * (Number(m[2]) + 1)) / 2 : null;
}

/**
 * Os tetos do livro.
 *   catalogos   { talentos, aptidoes, apices, melhoriasSuperiores, origens, treinamentos, armas, escudos, uniformes }
 *   efeitosPor  { talentos, aptidoes, apices, melhoriasSuperiores, origens }: mapas id -> efeitos
 */
export function medirPadrao(catalogos = {}, efeitosPor = {}) {
  const bonus = {};
  for (const familia of ["talentos", "aptidoes", "apices", "melhoriasSuperiores", "origens", "clas"]) {
    const tetos = {};
    for (const e of lista(catalogos[familia])) {
      const efeitos = [...lista(e?.efeitos), ...lista(efeitosPor[familia]?.[e?.id])];
      for (const ef of efeitos) if (ef && !ef.quando) maior(tetos, ef.canal, constante(ef));
    }
    bonus[familia] = tetos;
  }

  // Origem: o total de pontos de atributo, fixos mais os livres.
  let origemPontos = null;
  for (const o of lista(catalogos.origens)) {
    const fixos = Object.values(o?.bonusAtributos ?? {}).reduce((s, v) => s + (Number(v) || 0), 0);
    const livres = lista(o?.caracteristicas).reduce((s, c) => s + (Number(c?.bonus?.distribuir) || 0), 0);
    origemPontos = Math.max(origemPontos ?? 0, fixos + livres);
  }

  // Treinamento: o maior bônus de cada canal em cada etapa (o Completo é a 5).
  const treino = {};
  for (const linha of lista(catalogos.treinamentos)) {
    lista(linha?.etapas).forEach((et, i) => {
      const n = Number(et?.n) || i + 1;
      treino[n] ||= {};
      for (const ef of lista(et?.efeitos)) maior(treino[n], ef?.canal, constante(ef));
    });
    treino[5] ||= {};
    for (const ef of lista(linha?.completo?.efeitos)) maior(treino[5], ef?.canal, constante(ef));
  }

  // Arma: o melhor dado (pela média) e a margem de crítico mais larga, por classe e categoria.
  const armas = {};
  for (const a of lista(catalogos.armas)) {
    const k = `${a?.classe}|${a?.categoria}`;
    const t = (armas[k] ||= { dado: null, critico: null });
    const media = mediaDoDado(a?.dano?.dado);
    if (media != null && (t.dado == null || media > t.dado)) t.dado = media;
    const c = Number(a?.critico);
    if (Number.isFinite(c) && (t.critico == null || c < t.critico)) t.critico = c;
  }

  // Escudo e Uniforme: o maior valor do livro com o mesmo custo.
  const escudos = {};
  for (const e of lista(catalogos.escudos)) maior(escudos, Number(e?.custo), Number(e?.rdEscudo));
  const uniformes = {};
  for (const u of lista(catalogos.uniformes)) maior(uniformes, Number(u?.custo), Number(u?.defesa));

  return { bonus, origemPontos, treino, armas, escudos, uniformes };
}

const FAMILIA_DO_TIPO = { talento: "talentos", aptidao: "aptidoes", apice: "apices", melhoria: "melhoriasSuperiores", origem: "origens", cla: "clas" };

/**
 * Os avisos "Acima do Padrão do Livro" de um rascunho. Nunca impedem salvar.
 * `rotuloDoCanal` dá o nome curto do canal para o texto.
 */
export function avisosDePadrao(rascunho, padrao, rotuloDoCanal = (c) => c) {
  const out = [];
  if (!padrao) return out;
  const add = (item, t) => out.push({ chave: item.chave, texto: `${String(item.nome ?? "").trim() || "Item"}: Acima do Padrão do Livro (${t})` });
  const fmt = (n) => (n > 0 ? `+${n}` : String(n));
  const linhasAcima = (item, linhas, tetos) => {
    for (const l of lista(linhas)) {
      const v = Number(l?.valor);
      const teto = tetos?.[l?.canal];
      if (teto != null && Number.isFinite(v) && v > teto) add(item, `${rotuloDoCanal(l.canal)} até ${fmt(teto)}`);
    }
  };
  for (const item of lista(rascunho?.itens)) {
    const familia = FAMILIA_DO_TIPO[item.tipo];
    if (familia && item.bonus && !item.bonus.avancado) linhasAcima(item, item.bonus.linhas, padrao.bonus?.[familia]);
    /* O bônus da característica sai na raiz da Origem ou do Clã, então mede contra o mesmo teto. */
    for (const c of lista(item.caracteristicas)) {
      if (familia && c?.bonus && !c.bonus.avancado) linhasAcima(item, c.bonus.linhas, padrao.bonus?.[familia]);
    }
    if (item.tipo === "origem" && padrao.origemPontos != null) {
      const fixos = lista(item.fixos).reduce((s, f) => s + (Number(f?.valor) || 0), 0);
      const total = fixos + (Number(item.livres?.quantidade) || 0);
      if (total > padrao.origemPontos) add(item, `Atributos até ${padrao.origemPontos} Pontos`);
    }
    if (item.tipo === "treinamento") {
      lista(item.etapas).forEach((et, i) => {
        if (et?.bonus?.avancado) return;
        for (const l of lista(et?.bonus?.linhas)) {
          const teto = padrao.treino?.[i + 1]?.[l?.canal];
          if (teto != null && Number(l.valor) > teto) add(item, `Etapa ${i + 1}, ${rotuloDoCanal(l.canal)} até ${fmt(teto)}`);
        }
      });
      if (!item.completo?.bonus?.avancado) {
        for (const l of lista(item.completo?.bonus?.linhas)) {
          const teto = padrao.treino?.[5]?.[l?.canal];
          if (teto != null && Number(l.valor) > teto) add(item, `Completo, ${rotuloDoCanal(l.canal)} até ${fmt(teto)}`);
        }
      }
    }
    if (item.tipo === "arma") {
      const t = padrao.armas?.[`${item.classe}|${item.categoria}`];
      const media = mediaDoDado(item.dado);
      if (t?.dado != null && media != null && media > t.dado) add(item, "Dado de Dano");
      if (t?.critico != null && Number(item.critico) < t.critico) add(item, `Crítico até ${t.critico}`);
    }
    if (item.tipo === "escudo") {
      const teto = padrao.escudos?.[Number(item.custo)];
      if (teto != null && Number(item.rdEscudo) > teto) add(item, `RD do Escudo até ${teto}`);
    }
    if (item.tipo === "uniforme") {
      const teto = padrao.uniformes?.[Number(item.custo)];
      if (teto != null && Number(item.defesa) > teto) add(item, `Defesa até ${fmt(teto)}`);
    }
  }
  return out;
}

import {
  ATRIBUTOS, AUTOMATICAS, CATEGORIAS, CONCEDIDAS, DONOS_ESCOLHA_ORIGEM, ELEGIVEIS, HABILIDADE_ESPECIALIZACAO, NUMEROS,
  ROTULOS_CATEGORIAS, ROTULOS_NUMEROS, TIPO_DO_ENCANTAMENTO_ID,
} from "./resumo.js";

/* AS CONTAS DO PAINEL DE BALANCEAMENTO 2 (2026-12-16, decisão 1 do autor: o painel faz as contas). Puro, sem tela: o
   painel e o assert (`asserts/t-balanceamento-painel.mjs`) leem daqui. A amostra chega do servidor em páginas de resumos
   anônimos, cada um da versão 1 ou 2, e TODA métrica divide só pelas fichas que informam aquele bloco. Plano em
   PLANO-BALANCEAMENTO-2-20261216.md, seção 3. */

export const BASE_PEQUENA = 30;
export const QUASE_NINGUEM = 0.05;
export const QUASE_TODOS = 0.9;
const DIA = 24 * 60 * 60 * 1000;

// O que a linha do resumo 1 informa: as categorias dele, com as Gerais separadas das Habilidades pelo prefixo.
const CATEGORIAS_DO_V1 = new Set(["origens", "clas", "especializacoes", "metodos", "pericias", "talentos", "habilidades", "gerais",
  "aptidoes", "trilhas", "treinamentos", "treinosEspeciais", "feiticos"]);
export const CATEGORIA_AUTOMATICAS = "automaticas";
export const ROTULOS = { ...ROTULOS_CATEGORIAS, [CATEGORIA_AUTOMATICAS]: "Habilidades Automáticas" };
const CATALOGOS = { ...CATEGORIAS, [CATEGORIA_AUTOMATICAS]: AUTOMATICAS };

/* As famílias da aba Adesão, na ordem da tela. Cada uma diz como acha a BASE de uma opção:
   elegiveis: quem pegou mais quem podia pegar (a régua do criador, calculada no aparelho)
   todas: todas as fichas que informam a categoria
   ferramenta: as fichas com Ferramenta Amaldiçoada do tipo (decisão 3 do autor)
   linha: as fichas com a linha de Treinamento
   pai: as fichas que têm a Habilidade, o Talento, a Aptidão ou a escolha de Alto Nível de que a opção sai
   dono: as fichas com a Origem ou o Clã dono da escolha */
export const FAMILIAS_ADESAO = [
  ["habilidades", "elegiveis"], ["talentos", "elegiveis"], ["aptidoes", "elegiveis"], ["gerais", "elegiveis"],
  ["melhorias", "elegiveis"], ["lendarias", "elegiveis"], ["apice", "elegiveis"],
  ["internasHabilidades", "pai"], ["internasTalentos", "pai"], ["internasAptidoes", "pai"], ["internasAltoNivel", "pai"],
  ["internasOrigem", "dono"], ["pericias", "todas"], ["resistencias", "todas"], ["treinamentos", "todas"],
  ["alvosTreinamento", "linha"], ["treinosEspeciais", "todas"], ["trilhas", "todas"], ["feiticos", "todas"], ["catarse", "todas"],
  ["itens", "todas"], ["grausFerramenta", "ferramenta"], ["encantamentos", "ferramenta"],
  ["origens", "todas"], ["clas", "todas"], ["especializacoes", "todas"], ["metodos", "todas"],
];
const BASE_DA_FAMILIA = Object.fromEntries(FAMILIAS_ADESAO);
// De onde sai a opção de uma escolha interna: o `pai` do `pai>opcao` vive nestas categorias.
const PAIS = {
  internasHabilidades: ["habilidades", CATEGORIA_AUTOMATICAS], internasTalentos: ["talentos"], internasAptidoes: ["aptidoes"],
  internasAltoNivel: ["melhorias", "lendarias"],
};

const objeto = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const mapa = (v) => (objeto(v) ? v : {});
const lista = (v) => (Array.isArray(v) ? v : []);
const noCatalogo = (cat, id) => Object.hasOwn(CATALOGOS[cat] ?? {}, id);
export const nomeDaOpcao = (cat, id) => CATALOGOS[cat]?.[id] ?? id;
export const separarChave = (chave) => { const i = chave.indexOf(":"); return [chave.slice(0, i), chave.slice(i + 1)]; };

// Um mapa `{ id: n }` só com o que está no catálogo de HOJE (id que saiu do livro, ou do Eclesiastes no resumo 1, cai).
function limpo(cat, valores) {
  const saida = {};
  for (const [id, n] of Object.entries(mapa(valores))) if (noCatalogo(cat, id) && Number.isFinite(n) && n > 0) saida[id] = n;
  return saida;
}

/* Uma linha da amostra no formato do painel. A linha gravada antes do deploy do resumo 2 não tem `versao`: quem traz
   `elegiveis` é da 2. Devolve nulo para o que não é resumo. */
export function normalizarLinha(linha) {
  const r = linha?.resumo;
  if (!objeto(r) || !Number.isInteger(r.nivel) || !objeto(r.escolhas)) return null;
  const versao = r.versao === 2 || (r.versao == null && objeto(r.elegiveis)) ? 2 : 1;
  const esc = {};
  if (versao === 2) {
    for (const cat of Object.keys(CATEGORIAS)) esc[cat] = limpo(cat, r.escolhas[cat]);
  } else {
    for (const cat of CATEGORIAS_DO_V1) esc[cat] = {};
    for (const [cat, valores] of Object.entries(r.escolhas)) {
      for (const [id, n] of Object.entries(mapa(valores))) {
        const destino = cat === "habilidades" && id.startsWith("ger_") ? "gerais" : cat;
        if (CATEGORIAS_DO_V1.has(destino) && noCatalogo(destino, id) && n > 0) esc[destino][id] = n;
      }
    }
  }
  const especializacoes = Object.entries(esc.especializacoes ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (!especializacoes.length) return null;
  const recebidoEm = Date.parse(linha.recebidoEm);
  const v2 = versao === 2;
  const conc = v2 ? Object.fromEntries(CONCEDIDAS.map((cat) => [cat, limpo(cat, r.concedidas?.[cat])])) : null;
  const auto = v2 ? limpo(CATEGORIA_AUTOMATICAS, r.automaticas?.habilidades) : null;
  const eleg = v2 ? Object.fromEntries(ELEGIVEIS.map((cat) => [cat, new Set(lista(r.elegiveis?.[cat]).filter((id) =>
    noCatalogo(cat, id) && !esc[cat]?.[id]))])) : null;
  // O que a ficha TEM, para o filtro: escolhida, concedida ou automática.
  const tem = new Set();
  for (const [cat, valores] of Object.entries(esc)) for (const id of Object.keys(valores)) tem.add(`${cat}:${id}`);
  if (v2) {
    for (const [cat, valores] of Object.entries(conc)) for (const id of Object.keys(valores)) tem.add(`${cat}:${id}`);
    for (const id of Object.keys(auto)) tem.add(`${CATEGORIA_AUTOMATICAS}:${id}`);
  }
  return {
    versao, recebidoEm: Number.isFinite(recebidoEm) ? recebidoEm : 0, nivel: r.nivel, addons: r.addons === true || r.addons > 0,
    esc, conc, auto, eleg, tem,
    especializacoes, principal: especializacoes[0][0], combinacao: especializacoes.map(([id]) => id).sort().join("+"),
    numeros: v2 && objeto(r.numeros) ? r.numeros : null,
    marcas: v2 ? { ajusteManual: lista(r.marcas?.ajusteManual), orcamentoEstourado: lista(r.marcas?.orcamentoEstourado) } : null,
    criados: v2 && objeto(r.criados) ? r.criados : null,
    atributos: mapa(r.atributos),
  };
}

export function prepararAmostra(linhas) {
  return lista(linhas).map(normalizarLinha).filter(Boolean);
}

// A linha informa a categoria? As famílias que têm concessão só contam na 2, porque a 1 não diz o que a ficha recebeu.
export function informa(linha, cat) {
  if (linha.versao === 2) return cat === CATEGORIA_AUTOMATICAS || Object.hasOwn(linha.esc, cat);
  return Object.hasOwn(linha.esc, cat);
}
const informaPosse = (linha, cat) => (linha.versao === 2 || (!CONCEDIDAS.includes(cat) && cat !== CATEGORIA_AUTOMATICAS))
  && informa(linha, cat);

/* ---------- Filtros ---------- */
export const FILTROS_INICIAIS = Object.freeze({
  dias: 90, nivelMin: null, nivelMax: null, especializacao: "", espMin: null, espMax: null, origem: "", cla: "", addons: "",
  tem: [], naoTem: [],
});

export function filtrar(amostra, f, agora) {
  const desde = agora - f.dias * DIA;
  return amostra.filter((l) => {
    if (l.recebidoEm < desde) return false;
    if (f.nivelMin != null && l.nivel < f.nivelMin) return false;
    if (f.nivelMax != null && l.nivel > f.nivelMax) return false;
    if (f.especializacao) {
      const n = l.esc.especializacoes[f.especializacao] ?? 0;
      if (!n || (f.espMin != null && n < f.espMin) || (f.espMax != null && n > f.espMax)) return false;
    }
    if (f.origem && !l.esc.origens[f.origem]) return false;
    if (f.cla && !l.esc.clas[f.cla]) return false;
    if (f.addons === "com" && !l.addons) return false;
    if (f.addons === "sem" && l.addons) return false;
    for (const chave of f.tem) if (!informaPosse(l, separarChave(chave)[0]) || !l.tem.has(chave)) return false;
    for (const chave of f.naoTem) if (!informaPosse(l, separarChave(chave)[0]) || l.tem.has(chave)) return false;
    return true;
  });
}

/* ---------- Estatística ---------- */
// Percentil por interpolação linear (o tipo 7 das planilhas), sobre valores já ordenados.
export function percentil(ordenados, p) {
  if (!ordenados.length) return null;
  const pos = (ordenados.length - 1) * p;
  const baixo = Math.floor(pos);
  const resto = pos - baixo;
  return baixo + 1 < ordenados.length ? ordenados[baixo] + resto * (ordenados[baixo + 1] - ordenados[baixo]) : ordenados[baixo];
}
export const mediana = (valores) => percentil([...valores].sort((a, b) => a - b), 0.5);

/* As faixas de nível. Uma por nível até 40 níveis distintos de largura, senão blocos iguais (o nível vai até 10.000). */
export function faixasDeNivel(niveis) {
  if (!niveis.length) return [];
  const min = Math.min(...niveis), max = Math.max(...niveis);
  const largura = Math.max(1, Math.ceil((max - min + 1) / 40));
  const faixas = [];
  for (let de = min; de <= max; de += largura) {
    const ate = Math.min(max, de + largura - 1);
    faixas.push({ de, ate, rotulo: de === ate ? String(de) : `${de} a ${ate}` });
  }
  return faixas;
}
const faixaDe = (faixas, nivel) => faixas.find((f) => nivel >= f.de && nivel <= f.ate);

/* ---------- Visão Geral ---------- */
export function contarCategoria(linhas, cat) {
  const contagem = {};
  let base = 0;
  for (const l of linhas) {
    if (!informa(l, cat)) continue;
    base += 1;
    for (const id of Object.keys(l.esc[cat] ?? {})) contagem[id] = (contagem[id] ?? 0) + 1;
  }
  return Object.keys(CATALOGOS[cat]).map((id) => ({ id, nome: nomeDaOpcao(cat, id), fichas: contagem[id] ?? 0, base }))
    .sort((a, b) => b.fichas - a.fichas || a.nome.localeCompare(b.nome, "pt-BR"));
}

export function visaoGeral(linhas, amostraNoPeriodo) {
  const niveis = linhas.map((l) => l.nivel);
  const faixas = faixasDeNivel(niveis);
  const histograma = faixas.map((f) => ({ ...f, fichas: 0 }));
  for (const l of linhas) histograma[faixas.indexOf(faixaDe(faixas, l.nivel))].fichas += 1;
  const combinacoes = {};
  for (const l of linhas) if (l.especializacoes.length > 1) combinacoes[l.combinacao] = (combinacoes[l.combinacao] ?? 0) + 1;
  return {
    total: linhas.length,
    noPeriodo: amostraNoPeriodo,
    nivelMediano: mediana(niveis),
    multiclasse: linhas.filter((l) => l.especializacoes.length > 1).length,
    comAddons: linhas.filter((l) => l.addons).length,
    versao2: linhas.filter((l) => l.versao === 2).length,
    niveis: histograma,
    origens: contarCategoria(linhas, "origens"),
    clas: contarCategoria(linhas, "clas"),
    especializacoes: contarCategoria(linhas, "especializacoes"),
    metodos: contarCategoria(linhas, "metodos"),
    combinacoes: Object.entries(combinacoes).map(([id, fichas]) => ({
      id, nome: id.split("+").map((e) => nomeDaOpcao("especializacoes", e)).join(" + "), fichas,
    })).sort((a, b) => b.fichas - a.fichas || a.nome.localeCompare(b.nome, "pt-BR")),
  };
}

/* Atributos: a mediana de cada atributo em cada campo. `final` e `permanente` só existem no resumo 2. */
export function atributos(linhas, campo, atributo) {
  const comCampo = linhas.filter((l) => objeto(l.atributos[campo]));
  const valores = comCampo.map((l) => l.atributos[campo][atributo]).filter(Number.isInteger);
  const contagem = {};
  for (const v of valores) contagem[v] = (contagem[v] ?? 0) + 1;
  return {
    base: valores.length,
    medianas: Object.keys(ATRIBUTOS).map((id) => {
      const vs = comCampo.map((l) => l.atributos[campo][id]).filter(Number.isInteger);
      return { id, nome: ATRIBUTOS[id], mediana: mediana(vs), base: vs.length };
    }),
    distribuicao: Object.entries(contagem).map(([v, fichas]) => ({ valor: Number(v), fichas })).sort((a, b) => a.valor - b.valor),
  };
}

/* ---------- Adesão ---------- */
const tiposDe = (l) => new Set(Object.keys(l.esc.grausFerramenta ?? {}).map((k) => k.split(":")[0]));
/* A CHAVE DE BASE de uma opção: várias opções dividem a mesma (todos os Encantamentos de arma, todas as opções de uma
   Postura), então a conta passa uma vez por chave e não uma vez por opção. */
function chaveDeBase(cat, id, regra) {
  switch (regra) {
    case "ferramenta": return cat === "encantamentos" ? TIPO_DO_ENCANTAMENTO_ID[id] : id.split(":")[0];
    case "linha": case "pai": case "dono": return id.split(">")[0];
    default: return "";
  }
}
function linhaTemChave(l, cat, chave, regra) {
  switch (regra) {
    case "ferramenta": return tiposDe(l).has(chave);
    case "linha": return Boolean(l.esc.treinamentos?.[chave]);
    case "pai": return PAIS[cat].some((c) => l.tem.has(`${c}:${chave}`));
    case "dono": return (DONOS_ESCOLHA_ORIGEM[chave] ?? []).some((dono) => l.tem.has(dono));
    default: return true;
  }
}
// A base de UMA opção numa linha: a linha entra no denominador desta opção?
function naBase(l, cat, id, regra) {
  if (!informa(l, cat)) return false;
  if (regra === "elegiveis") return l.versao === 2 && (Boolean(l.esc[cat][id]) || l.eleg[cat].has(id));
  return linhaTemChave(l, cat, chaveDeBase(cat, id, regra), regra);
}

/** Uma opção no recorte: quantas fichas escolheram, sobre quantas formam a base. */
export function adesaoDe(linhas, cat, id) {
  const regra = BASE_DA_FAMILIA[cat] ?? "todas";
  let escolheram = 0, base = 0;
  for (const l of linhas) {
    if (!naBase(l, cat, id, regra)) continue;
    base += 1;
    if (l.esc[cat][id]) escolheram += 1;
  }
  return { escolheram, base, taxa: base ? escolheram / base : null };
}

/** A tabela da família: cada opção do catálogo com a adesão, a base e quantas recebem sem escolher. */
export function adesao(linhas, cat) {
  const regra = BASE_DA_FAMILIA[cat] ?? "todas";
  const escolheram = {}, base = {}, recebem = {};
  let baseTodas = 0, informamConcessao = 0;
  const ids = Object.keys(CATEGORIAS[cat]);
  const chaves = {};
  for (const id of ids) (chaves[chaveDeBase(cat, id, regra)] ??= []).push(id);
  for (const l of linhas) {
    if (!informa(l, cat)) continue;
    if (l.conc?.[cat]) {
      informamConcessao += 1;
      for (const id of Object.keys(l.conc[cat])) recebem[id] = (recebem[id] ?? 0) + 1;
    }
    // Na família dos elegíveis, a ficha do resumo 1 não entra nem no numerador: a base dela é só a 2.
    if (regra === "elegiveis" && l.versao !== 2) continue;
    baseTodas += 1;
    if (regra === "todas" || regra === "elegiveis") {
      for (const id of Object.keys(l.esc[cat])) escolheram[id] = (escolheram[id] ?? 0) + 1;
    }
    if (regra === "todas") continue;
    if (regra === "elegiveis") {
      for (const id of Object.keys(l.esc[cat])) base[id] = (base[id] ?? 0) + 1;
      for (const id of l.eleg[cat]) base[id] = (base[id] ?? 0) + 1;
    } else {
      // Só conta quem está na base, para a taxa nunca passar de 100% com uma escolha órfã.
      for (const [chave, doGrupo] of Object.entries(chaves)) {
        if (!linhaTemChave(l, cat, chave, regra)) continue;
        for (const id of doGrupo) {
          base[id] = (base[id] ?? 0) + 1;
          if (l.esc[cat][id]) escolheram[id] = (escolheram[id] ?? 0) + 1;
        }
      }
    }
  }
  return ids.map((id) => {
    const b = regra === "todas" ? baseTodas : base[id] ?? 0;
    const e = escolheram[id] ?? 0;
    return {
      id, nome: nomeDaOpcao(cat, id), escolheram: e, base: b, taxa: b ? e / b : null,
      recebem: CONCEDIDAS.includes(cat) ? recebem[id] ?? 0 : null, informamConcessao,
    };
  });
}

/** Destaques: o que quase ninguém pega e o que quase todos pegam, só com base de pelo menos `BASE_PEQUENA`. */
export function destaques(tabela) {
  const firmes = tabela.filter((x) => x.base >= BASE_PEQUENA);
  return {
    quaseNinguem: firmes.filter((x) => x.taxa < QUASE_NINGUEM).sort((a, b) => a.taxa - b.taxa || b.base - a.base),
    quaseTodos: firmes.filter((x) => x.taxa > QUASE_TODOS).sort((a, b) => b.taxa - a.taxa || b.base - a.base),
  };
}

/** As automáticas: quantas fichas do resumo 2 recebem cada uma. Sem adesão, porque ninguém escolhe. */
export function automaticas(linhas) {
  const v2 = linhas.filter((l) => l.versao === 2);
  return Object.keys(AUTOMATICAS).map((id) => ({
    id, nome: AUTOMATICAS[id], recebem: v2.filter((l) => l.auto[id]).length, base: v2.length,
    especializacao: HABILIDADE_ESPECIALIZACAO[id]?.especializacao ?? null,
  })).sort((a, b) => b.recebem - a.recebem || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** As concedidas de uma família: quantas fichas do resumo 2 recebem cada opção sem escolher. */
export function concedidas(linhas, cat) {
  const v2 = linhas.filter((l) => l.versao === 2);
  return Object.keys(CATEGORIAS[cat]).map((id) => ({
    id, nome: nomeDaOpcao(cat, id), recebem: v2.filter((l) => l.conc[cat][id]).length, base: v2.length,
  })).filter((x) => x.recebem > 0).sort((a, b) => b.recebem - a.recebem || a.nome.localeCompare(b.nome, "pt-BR"));
}

/* ---------- Detalhe da opção ---------- */
const MIN_JUNTOS = 5;

/** O que mais aparece junto: lift sobre o recorte, com a base de cada lado. Só para a opção aberta. */
export function coocorrencia(linhas, cat, id, limite = 12) {
  const chave = `${cat}:${id}`;
  // Quem escolheu E está na base, o mesmo numerador da adesão (a ficha do resumo 1 fica fora nas famílias de elegíveis).
  const regra = BASE_DA_FAMILIA[cat] ?? "todas";
  const com = linhas.filter((l) => l.esc[cat]?.[id] && naBase(l, cat, id, regra));
  if (!com.length) return [];
  const juntos = new Map();
  for (const l of com) {
    for (const [c, valores] of Object.entries(l.esc)) {
      for (const outro of Object.keys(valores)) {
        const k = `${c}:${outro}`;
        if (k !== chave) juntos.set(k, (juntos.get(k) ?? 0) + 1);
      }
    }
  }
  // Uma passada no recorte: quantas fichas informam cada categoria e quantas têm cada opção.
  const informam = {}, comInforma = {}, freq = new Map();
  for (const l of linhas) {
    for (const [c, valores] of Object.entries(l.esc)) {
      informam[c] = (informam[c] ?? 0) + 1;
      for (const outro of Object.keys(valores)) { const k = `${c}:${outro}`; freq.set(k, (freq.get(k) ?? 0) + 1); }
    }
  }
  for (const l of com) for (const c of Object.keys(l.esc)) comInforma[c] = (comInforma[c] ?? 0) + 1;
  const saida = [];
  for (const [k, n] of juntos) {
    if (n < MIN_JUNTOS) continue;
    const [c, outro] = separarChave(k);
    const tem = freq.get(k) ?? 0;
    if (!informam[c] || !tem || !comInforma[c]) continue;
    const entreQuemTem = n / comInforma[c], noRecorte = tem / informam[c];
    saida.push({ chave: k, cat: c, id: outro, nome: nomeDaOpcao(c, outro), juntos: n, base: comInforma[c], entreQuemTem, noRecorte,
      lift: entreQuemTem / noRecorte });
  }
  return saida.filter((x) => x.lift > 1).sort((a, b) => b.lift - a.lift || b.juntos - a.juntos).slice(0, limite);
}

/** A adesão por nível: na Especialização da Habilidade (o que o requisito lê), ou no nível do personagem. */
export function adesaoPorNivel(linhas, cat, id) {
  const regra = BASE_DA_FAMILIA[cat] ?? "todas";
  const meta = cat === "habilidades" ? HABILIDADE_ESPECIALIZACAO[id] : null;
  const nivelDe = (l) => (meta ? l.esc.especializacoes[meta.especializacao] ?? 0 : l.nivel);
  const naBaseDaOpcao = linhas.filter((l) => naBase(l, cat, id, regra));
  const faixas = faixasDeNivel(naBaseDaOpcao.map(nivelDe));
  const saida = faixas.map((f) => ({ ...f, escolheram: 0, base: 0 }));
  for (const l of naBaseDaOpcao) {
    const linha = saida[faixas.indexOf(faixaDe(faixas, nivelDe(l)))];
    linha.base += 1;
    if (l.esc[cat][id]) linha.escolheram += 1;
  }
  return { porEspecializacao: meta?.especializacao ?? null, nivelMinimo: meta?.nivel ?? null, faixas: saida };
}

export function detalhe(linhas, cat, id) {
  const geral = adesaoDe(linhas, cat, id);
  const v2 = linhas.filter((l) => l.versao === 2);
  return {
    cat, id, nome: nomeDaOpcao(cat, id), ...geral,
    recebem: CONCEDIDAS.includes(cat) ? v2.filter((l) => l.conc[cat][id]).length : null, baseRecebem: v2.length,
    porNivel: adesaoPorNivel(linhas, cat, id),
    juntos: coocorrencia(linhas, cat, id),
  };
}

/* ---------- Números ---------- */
export const NUMEROS_DO_PAINEL = [...NUMEROS, "tr.fortitude", "tr.reflexos", "tr.vontade", "tr.astucia", "tr.integridade"];
const ROTULO_TR = { fortitude: "Fortitude", reflexos: "Reflexos", vontade: "Vontade", astucia: "Astúcia", integridade: "Integridade" };
export const rotuloNumero = (k) => (k.startsWith("tr.") ? `TR de ${ROTULO_TR[k.slice(3)] ?? k.slice(3)}` : ROTULOS_NUMEROS[k] ?? k);
export const valorNumero = (l, k) => {
  if (!l.numeros) return null;
  const v = k.startsWith("tr.") ? l.numeros.tr?.[k.slice(3)] : l.numeros[k];
  return Number.isFinite(v) ? v : null;
};

function resumoEstatistico(valores) {
  const o = [...valores].sort((a, b) => a - b);
  return {
    n: o.length, min: o[0] ?? null, max: o.at(-1) ?? null, p10: percentil(o, 0.1), p25: percentil(o, 0.25),
    p50: percentil(o, 0.5), p75: percentil(o, 0.75), p90: percentil(o, 0.9),
  };
}

/** A curva de um número por nível: mediana, 25 a 75 e 10 a 90 por faixa de nível. `semEstouro` tira quem estourou orçamento. */
export function curva(linhas, k, { semEstouro = false } = {}) {
  const validas = linhas.filter((l) => valorNumero(l, k) != null && !(semEstouro && l.marcas.orcamentoEstourado.length));
  const faixas = faixasDeNivel(validas.map((l) => l.nivel));
  const grupos = faixas.map(() => []);
  for (const l of validas) grupos[faixas.indexOf(faixaDe(faixas, l.nivel))].push(l);
  return {
    base: validas.length,
    faixas: faixas.map((f, i) => ({ ...f, ...resumoEstatistico(grupos[i].map((l) => valorNumero(l, k))) })),
    grupos, faixasDef: faixas,
  };
}

/** Pequenos múltiplos: a mesma curva por Especialização principal (a de mais níveis). */
export function curvasPorEspecializacao(linhas, k, opcoes) {
  return Object.keys(CATEGORIAS.especializacoes).map((esp) => ({
    id: esp, nome: nomeDaOpcao("especializacoes", esp), ...curva(linhas.filter((l) => l.principal === esp), k, opcoes),
  })).filter((c) => c.base > 0);
}

/* Fora da curva: a cerca de Tukey a 3 intervalos interquartis, por faixa de nível com 8 fichas ou mais. Com poucas fichas
   por nível o percentil 99 seria só o maior valor, então a cerca usa a dispersão do meio. Intervalo zero vira 1. */
const MIN_FAIXA_FORA = 8;
export function foraDaCurva(linhas, k, opcoes, limite = 50) {
  const { faixas, grupos } = curva(linhas, k, opcoes);
  const saida = [];
  faixas.forEach((f, i) => {
    if (f.n < MIN_FAIXA_FORA) return;
    const iqr = Math.max(1, f.p75 - f.p25);
    for (const l of grupos[i]) {
      const v = valorNumero(l, k);
      const distancia = v > f.p75 ? (v - f.p75) / iqr : v < f.p25 ? (f.p25 - v) / iqr : 0;
      if (distancia <= 3) continue;
      saida.push({
        nivel: l.nivel, faixa: f.rotulo, baseFaixa: f.n, valor: v, mediana: f.p50, acima: v > f.p75, distancia,
        especializacoes: l.especializacoes.map(([e, n]) => `${nomeDaOpcao("especializacoes", e)} ${n}`).join(" + "),
        ajusteManual: l.marcas.ajusteManual.length > 0, orcamentoEstourado: l.marcas.orcamentoEstourado.length > 0,
      });
    }
  });
  return saida.sort((a, b) => b.distancia - a.distancia).slice(0, limite);
}

/* ---------- Combinações ---------- */
export function origemPorEspecializacao(linhas) {
  const origens = Object.keys(CATEGORIAS.origens), especializacoes = Object.keys(CATEGORIAS.especializacoes);
  const celulas = origens.map(() => especializacoes.map(() => 0));
  const totalOrigem = origens.map(() => 0);
  for (const l of linhas) {
    const i = origens.findIndex((o) => l.esc.origens[o]);
    if (i < 0) continue;
    totalOrigem[i] += 1;
    for (const [e] of l.especializacoes) celulas[i][especializacoes.indexOf(e)] += 1;
  }
  return {
    linhas: origens.map((id, i) => ({ id, nome: nomeDaOpcao("origens", id), total: totalOrigem[i], valores: celulas[i] })),
    colunas: especializacoes.map((id) => ({ id, nome: nomeDaOpcao("especializacoes", id) })),
  };
}

/* Os pares de maior lift entre as escolhas de Habilidade, Talento, Aptidão e Gerais. Só as opções com suporte, para a
   conta não crescer com o quadrado do catálogo. */
const FAMILIAS_PARES = ["habilidades", "talentos", "aptidoes", "gerais"];
export function paresFortes(linhas, { minimo = 10, limite = 20 } = {}) {
  const v2 = linhas.filter((l) => l.versao === 2);
  const freq = new Map();
  const chavesDe = (l) => FAMILIAS_PARES.flatMap((c) => Object.keys(l.esc[c] ?? {}).map((id) => `${c}:${id}`));
  for (const l of v2) for (const k of chavesDe(l)) freq.set(k, (freq.get(k) ?? 0) + 1);
  // Índice numérico por opção com suporte: o par vira um número só (i * total + j), sem montar texto por par.
  const comSuporte = [...freq].filter(([, n]) => n >= minimo).map(([k]) => k).sort();
  const indiceDe = new Map(comSuporte.map((k, i) => [k, i]));
  const m = comSuporte.length;
  const pares = new Map();
  for (const l of v2) {
    const ks = chavesDe(l).map((k) => indiceDe.get(k)).filter((i) => i !== undefined).sort((x, y) => x - y);
    for (let i = 0; i < ks.length; i += 1) {
      for (let j = i + 1; j < ks.length; j += 1) {
        const k = ks[i] * m + ks[j];
        pares.set(k, (pares.get(k) ?? 0) + 1);
      }
    }
  }
  const n = v2.length;
  const saida = [];
  for (const [k, juntos] of pares) {
    if (juntos < minimo) continue;
    const a = comSuporte[Math.floor(k / m)], b = comSuporte[k % m];
    const lift = (juntos * n) / (freq.get(a) * freq.get(b));
    if (lift <= 1) continue;
    const [ca, ia] = separarChave(a), [cb, ib] = separarChave(b);
    saida.push({ a, b, nomeA: nomeDaOpcao(ca, ia), nomeB: nomeDaOpcao(cb, ib), juntos, fichasA: freq.get(a), fichasB: freq.get(b),
      base: n, lift });
  }
  return saida.sort((x, y) => y.lift - x.lift || y.juntos - x.juntos).slice(0, limite);
}

/* ---------- Feitiços e Criações (resumo 2) ---------- */
function contarValores(valores) {
  const contagem = {};
  for (const v of valores) if (v != null) contagem[v] = (contagem[v] ?? 0) + 1;
  return contagem;
}
export function criacoes(linhas) {
  const v2 = linhas.filter((l) => l.versao === 2 && l.criados);
  const feiticos = v2.flatMap((l) => lista(l.criados.feiticos));
  const armas = v2.flatMap((l) => lista(l.criados.armas));
  const dominios = v2.flatMap((l) => lista(l.criados.dominios));
  const invocacoes = v2.flatMap((l) => lista(l.criados.invocacoes));
  const fichasCom = (f) => v2.filter(f).length;
  return {
    base: v2.length,
    feiticos: { total: feiticos.length, fichas: fichasCom((l) => lista(l.criados.feiticos).length > 0),
      porTipo: contarValores(feiticos.map((f) => f.tipo)), porNivel: contarValores(feiticos.map((f) => String(f.nivel))),
      porAcao: contarValores(feiticos.map((f) => f.acao ?? "sem")) },
    armas: { total: armas.length, fichas: fichasCom((l) => lista(l.criados.armas).length > 0),
      porClasse: contarValores(armas.map((a) => a.classe ?? "sem")), porCategoria: contarValores(armas.map((a) => a.categoria ?? "sem")),
      custo: resumoEstatistico(armas.map((a) => a.custo)), critico: resumoEstatistico(armas.map((a) => a.critico)) },
    dominios: { total: dominios.length, fichas: fichasCom((l) => lista(l.criados.dominios).length > 0),
      porVersao: contarValores(dominios.map((d) => d.versao ?? "sem")) },
    invocacoes: { total: invocacoes.length, fichas: fichasCom((l) => lista(l.criados.invocacoes).length > 0),
      porGrau: contarValores(invocacoes.map((x) => x.grau ?? "sem")) },
    outros: {
      habilidadesUnicas: fichasCom((l) => l.criados.habilidadesUnicas > 0),
      forjas: fichasCom((l) => lista(l.criados.forjas).length > 0),
      votos: fichasCom((l) => l.criados.votos.contratuais + l.criados.votos.mecanicos > 0),
      pacto: fichasCom((l) => l.criados.outros.pacto > 0), modificacoes: fichasCom((l) => l.criados.outros.modificacoes > 0),
      tita: fichasCom((l) => l.criados.outros.tita > 0), oficios: fichasCom((l) => l.criados.outros.oficios > 0),
    },
  };
}

/* ---------- Evolução (decisão 2 do autor: pela data do último envio) ---------- */
export function semanas(agora, dias) {
  const n = Math.ceil(dias / 7);
  return Array.from({ length: n }, (_, i) => {
    const ate = agora - (n - 1 - i) * 7 * DIA;
    return { de: ate - 7 * DIA, ate };
  });
}
export function evolucao(linhas, agora, dias, opcao = null) {
  return semanas(agora, dias).map((s) => {
    const daSemana = linhas.filter((l) => l.recebidoEm > s.de && l.recebidoEm <= s.ate);
    const adesaoDaSemana = opcao ? adesaoDe(daSemana, opcao.cat, opcao.id) : null;
    return { ...s, fichas: daSemana.length, adesao: adesaoDaSemana };
  });
}

/* ---------- Busca de opções (filtro Tem e Não Tem) ---------- */
let indice = null;
export function indiceDeOpcoes() {
  indice ??= Object.entries(CATALOGOS).flatMap(([cat, opcoes]) => Object.entries(opcoes).map(([id, nome]) => ({
    chave: `${cat}:${id}`, cat, id, nome, categoria: ROTULOS[cat] ?? cat,
    busca: `${nome} ${ROTULOS[cat] ?? cat}`.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
  })));
  return indice;
}
export const normalizarBusca = (texto) => String(texto ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function buscarOpcoes(texto, limite = 30) {
  const termos = normalizarBusca(texto).split(/\s+/).filter(Boolean);
  if (!termos.length) return [];
  return indiceDeOpcoes().filter((o) => termos.every((t) => o.busca.includes(t))).slice(0, limite);
}

/* ---------- Endereço da página ---------- */
const inteiroOuNulo = (v) => (v != null && v !== "" && /^\d+$/.test(v) ? Number(v) : null);
const chaveValida = (k) => { const [cat, id] = separarChave(k); return noCatalogo(cat, id); };

export function filtrosDaUrl(search) {
  const q = new URLSearchParams(search);
  const dias = Number(q.get("dias"));
  const daLista = (nome, cat) => (Object.hasOwn(CATEGORIAS[cat], q.get(nome) ?? "") ? q.get(nome) : "");
  return {
    filtros: {
      dias: [7, 30, 90].includes(dias) ? dias : 90,
      nivelMin: inteiroOuNulo(q.get("nmin")), nivelMax: inteiroOuNulo(q.get("nmax")),
      especializacao: daLista("esp", "especializacoes"), espMin: inteiroOuNulo(q.get("emin")), espMax: inteiroOuNulo(q.get("emax")),
      origem: daLista("origem", "origens"), cla: daLista("cla", "clas"),
      addons: ["com", "sem"].includes(q.get("addons")) ? q.get("addons") : "",
      tem: [...new Set(q.getAll("tem").filter(chaveValida))], naoTem: [...new Set(q.getAll("nao").filter(chaveValida))],
    },
    area: q.get("area") ?? "",
    familia: q.get("familia") ?? "",
    opcao: q.get("op") && chaveValida(q.get("op")) ? q.get("op") : "",
    numero: NUMEROS_DO_PAINEL.includes(q.get("num")) ? q.get("num") : "",
  };
}

export function urlDosFiltros({ filtros: f, area, familia, opcao, numero }) {
  const q = new URLSearchParams();
  if (f.dias !== 90) q.set("dias", f.dias);
  if (f.nivelMin != null) q.set("nmin", f.nivelMin);
  if (f.nivelMax != null) q.set("nmax", f.nivelMax);
  if (f.especializacao) q.set("esp", f.especializacao);
  if (f.especializacao && f.espMin != null) q.set("emin", f.espMin);
  if (f.especializacao && f.espMax != null) q.set("emax", f.espMax);
  if (f.origem) q.set("origem", f.origem);
  if (f.cla) q.set("cla", f.cla);
  if (f.addons) q.set("addons", f.addons);
  for (const k of f.tem) q.append("tem", k);
  for (const k of f.naoTem) q.append("nao", k);
  if (area) q.set("area", area);
  if (familia) q.set("familia", familia);
  if (opcao) q.set("op", opcao);
  if (numero) q.set("num", numero);
  const s = q.toString();
  return s ? `?${s}` : "";
}

/* ---------- CSV ---------- */
/* Separador ponto e vírgula e vírgula decimal, que é o que a planilha em português abre com dois cliques. O BOM diz UTF-8. */
const numeroCsv = (v) => (typeof v === "number" ? (Number.isInteger(v) ? String(v) : v.toFixed(4).replace(".", ",")) : v);
const celula = (v) => {
  const s = v == null ? "" : String(numeroCsv(v));
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function paraCsv(cabecalho, linhas) {
  return `\uFEFF${[cabecalho, ...linhas].map((l) => l.map(celula).join(";")).join("\r\n")}\r\n`;
}

/** O recorte, uma ficha por linha, só com o que o resumo já é: anônimo, sem chave. */
export function csvDoRecorte(linhas) {
  const cabecalho = ["Recebido Em", "Versão", "Nível", "Origem", "Clã", "Especializações", "Addons",
    ...NUMEROS_DO_PAINEL.map(rotuloNumero)];
  return paraCsv(cabecalho, linhas.map((l) => [
    new Date(l.recebidoEm).toISOString().slice(0, 10), l.versao, l.nivel,
    nomeDaOpcao("origens", Object.keys(l.esc.origens)[0] ?? ""), nomeDaOpcao("clas", Object.keys(l.esc.clas)[0] ?? ""),
    l.especializacoes.map(([e, n]) => `${nomeDaOpcao("especializacoes", e)} ${n}`).join(" + "), l.addons ? "Sim" : "Não",
    ...NUMEROS_DO_PAINEL.map((k) => valorNumero(l, k)),
  ]));
}

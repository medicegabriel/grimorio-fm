/**
 * ============================================================
 * O MERCADO DA GUILDA (autor, 2026-12-04)
 * ============================================================
 * A primeira aba da aba Propriedades do personagem da Guilda. Ela vende os
 * itens da tabela do autor, sobe o Grau de um Item Amaldiçoado e guarda o
 * Registro de Compras. Este módulo é o VERBO (o catálogo com preço, comprar,
 * subir grau, desfazer, filtrar o registro). A tela é `MercadoDaGuilda.jsx`.
 *
 * ------------------------------------------------------------
 * AS DECISÕES DO AUTOR (2026-12-04)
 * ------------------------------------------------------------
 * 1. **O registro é por ficha.** A compra sai da Carteira do personagem aberto,
 *    vira um Gasto do tipo Compra e o item entra no inventário dele. Não há
 *    registro da Guilda inteira, nem filtro de quem comprou.
 * 2. **O grau é cumulativo e pode pular.** Ir de um item comum ao 3° Grau custa
 *    o 4° mais o 3° (2500 + 3500). Do 4° ao 2°, o 3° mais o 2°.
 * 3. **O nome é o do catálogo.** Cinco nomes da tabela do autor diferem do
 *    catálogo ("Sem Revestimento" é o Uniforme Comum, "Brinco de Comunicação" é
 *    o Brinco da Comunicação, e três de "de"/"da"). A linha aponta para o id, e
 *    a tela mostra o nome do catálogo. O que o catálogo tem e a tabela não
 *    (Martelo Grande, Bazuca, Escopeta, Metralhadora, Rifle de Precisão,
 *    Talismã do Ápice, Pingente de Amaterasu) fica fora da venda.
 * 4. Sem dinheiro na Carteira o Comprar trava, e Desfazer devolve o dinheiro,
 *    tira o item e apaga o gasto.
 *
 * ------------------------------------------------------------
 * ⚠ O REGISTRO É A PRÓPRIA LISTA DE GASTOS
 * ------------------------------------------------------------
 * Não existe uma segunda lista de compras na ficha. Cada compra é um Gasto com
 * a marca `mercado`, e o Registro é o filtro desses gastos. Com duas listas,
 * apagar o gasto na Carteira deixaria a compra viva no registro com um dinheiro
 * que já voltou. Com uma, apagar o gasto na Carteira tira a linha do registro e
 * devolve o dinheiro, e o item fica no inventário (quem apagou foi a pessoa).
 *
 * ⚠ O PREÇO FICA GRAVADO NO GASTO, como a recompensa da Missão: mudar a tabela
 * não reescreve o que já foi pago.
 * ============================================================
 */

import {
  AFTY_GRAUS, FA_TIPOS_EQUIP, KITS_FERRAMENTAS, getEquipamento, novaEntradaEquip,
} from "../afty/afty-equipamentos";
import { createBlankGastoCarteira, resolveCarteira } from "../afty/afty-carteira";

/* ============================================================ */
/* O CATÁLOGO À VENDA                                            */
/* ============================================================ */
export const MERCADO_CATEGORIAS = Object.freeze([
  { id: "armasSimples", label: "Armas Simples", tipo: "arma" },
  { id: "armasComplexas", label: "Armas Complexas", tipo: "arma" },
  { id: "uniformes", label: "Uniformes", tipo: "uniforme" },
  { id: "escudos", label: "Escudos", tipo: "escudo" },
  { id: "kits", label: "Kits de Ferramenta", tipo: "kit" },
  { id: "itens", label: "Itens de Custo", tipo: "item" },
].map((c) => Object.freeze(c)));

/** A categoria do registro que não é item: a subida de grau. */
export const CATEGORIA_GRAU = Object.freeze({ id: "grau", label: "Grau de Item" });

/* [refId, preço] na ordem da tabela do autor. Preço `null` é item que aparece e não se compra. */
const TABELA = {
  armasSimples: [
    ["arm_adaga", 400], ["arm_bastao", 500], ["arm_clava", 700], ["arm_espada_curta", 400], ["arm_faixas", 200],
    ["arm_foice", 400], ["arm_lanca", 500], ["arm_leque", 400], ["arm_machado", 700], ["arm_mangual", 600],
    ["arm_manoplas", 500], ["arm_martelo", 700], ["arm_soco_ingles", 500], ["arm_tridente", 500],
    ["arm_arco_curto", 400], ["arm_besta_leve", 600], ["arm_pistola", 800], ["arm_azagaia", 400],
    ["arm_dardo", 200], ["arm_faca_de_arremesso", 400],
  ],
  armasComplexas: [
    ["arm_adagas_duplas", 600], ["arm_adaga_de_aparar", 200], ["arm_alabarda", 800], ["arm_chicote", 200],
    ["arm_chicote_de_corrente", 500], ["arm_chicote_espinhento", 500], ["arm_clava_pesada", 1000],
    ["arm_corrente_de_aco", 800], ["arm_espada_de_gancho", 600], ["arm_espada_longa", 700], ["arm_katana", 500],
    ["arm_espada_grande", 1000], ["arm_espada_colossal", 2000], ["arm_foice_grande", 700], ["arm_kusarigama", 500],
    ["arm_lanca_grande", 1000], ["arm_machado_grande", 800], ["arm_nunchaku", 600], ["arm_nunchaku_pesado", 1000],
    ["arm_rapieira", 600], ["arm_arco_longo", 800], ["arm_besta_pesada", 1000], ["arm_rifle", 2000],
    ["arm_chakram", 600], ["arm_kunai", 400], ["arm_rede", 400], ["arm_shuriken", 200],
  ],
  // "Sem Revestimento" na tabela do autor é o Uniforme Comum do catálogo.
  uniformes: [
    ["unif_comum", 100], ["unif_sob_medida", 800], ["unif_revestimento_leve", 400],
    ["unif_revestimento_medio", 800], ["unif_revestimento_robusto", 1000],
  ],
  escudos: [["esc_pequeno", 800], ["esc_leve", 600], ["esc_medio", 800], ["esc_pesado", 1000]],
  itens: [
    ["it_amuleto_do_vislumbre", 1500], ["it_aneis_do_conhecimento", 8000], ["it_antidoto_simples", 500],
    ["it_antidoto_intermediario", 1500], ["it_antidoto_superior", 3000], ["it_antidoto_absoluto", 6000],
    ["it_apanhador_de_saude", 2000], ["it_bracelete_da_forca", 7000], ["it_bracelete_do_vigor", 2500],
    ["it_brinco_da_comunicacao", 750], ["it_chaveiro_absorsor", 3000], ["it_chaveiro_canalizador", 1000],
    ["it_cinturao_do_inabalavel", 5000], ["it_conjunto_de_perolas_carregadas", 2500],
    ["it_dominio_simples_contido", null], ["it_elixir_da_vida", 8000], ["it_faixa_de_foco", 3000],
    ["it_faixas_celeres", 7000], ["it_injecao_de_adrenalina", 2500], ["it_injecao_estimulante", 500],
    ["it_laco_da_vida", 10000], ["it_lagrima_de_shinigami", 6000], ["it_mistura_profana", 4000],
    ["it_mix_energetico_grande", 5000], ["it_mix_energetico_medio", 2500], ["it_mix_energetico_pequeno", 1000],
    ["it_oleo_amolador", 500], ["it_oleo_flamejante", 500], ["it_ombreiras_do_vigor_superior", 5000],
    ["it_ornamento_fascinante", 7000], ["it_perola_carregada", 1000], ["it_pingente_do_intelecto", 7000],
    ["it_pulseira_magistral", 1500], ["it_pulseira_primacial", 3000], ["it_remedio_complexo", 3000],
    ["it_remedio_intermediario", 1500], ["it_remedio_simples", 500], ["it_simbolo_da_vida", 1000],
    ["it_simbolo_de_vida_absoluta", 9000], ["it_simbolo_de_vida_florescente", 5000],
    ["it_talisma_de_barreira", 1000], ["it_talisma_de_barreira_superior", 2000],
    ["it_terco_de_perolas_carregadas", 5000], ["it_veneno_debilitante", 500], ["it_veneno_desnorteante", 1500],
    ["it_veneno_intenso", 500], ["it_veneno_maldito", 4000],
  ],
};

/** O Kit é um preço só, e quem compra escolhe qual dos kits do catálogo leva. */
export const PRECO_DO_KIT = 600;

/** O texto da tabela do autor para o item que não se compra. */
export const SO_FABRICADO = "Apenas Fabricado por um Sem Técnica";

/** O preço de cada Grau de Item Amaldiçoado, pelo `value` de `AFTY_GRAUS`. */
export const PRECO_DO_GRAU = Object.freeze({ quarto: 2500, terceiro: 3500, segundo: 6000, primeiro: 8000, especial: 12000 });

/** O nome curto do grau na tela do Mercado, como na tabela do autor. */
export const ROTULO_DO_GRAU = Object.freeze({ quarto: "4° Grau", terceiro: "3° Grau", segundo: "2° Grau", primeiro: "1° Grau", especial: "Grau Especial" });

/**
 * As linhas à venda de uma categoria: `{ chave, categoria, tipo, refId, nome, custo, preco, vende, def }`.
 * O nome e o custo vêm do catálogo (decisão 3). Uma linha cujo id sumiu do catálogo não aparece.
 */
export function linhasDoMercado(categoriaId) {
  const cat = MERCADO_CATEGORIAS.find((c) => c.id === categoriaId);
  if (!cat) return [];
  if (cat.tipo === "kit") {
    return [{ chave: "kit", categoria: cat.id, tipo: "kit", refId: null, nome: "Kit de Ferramentas", custo: null, preco: PRECO_DO_KIT, vende: true, def: null }];
  }
  const out = [];
  for (const [refId, preco] of TABELA[cat.id] ?? []) {
    const def = getEquipamento(cat.tipo, refId);
    if (!def) continue;
    out.push({ chave: refId, categoria: cat.id, tipo: cat.tipo, refId, nome: def.nome, custo: def.custo ?? null, preco, vende: preco != null, def });
  }
  return out;
}

/** Os kits que o Kit de Ferramentas deixa escolher. */
export const kitsDoMercado = () => KITS_FERRAMENTAS.map((k) => ({ id: k.id, nome: k.nome }));

/* ============================================================ */
/* O GRAU                                                        */
/* ============================================================ */
const rankDoGrau = (value) => AFTY_GRAUS.find((g) => g.value === value)?.rank ?? 0;

/**
 * Quanto custa ir do grau `de` (null é o item comum) ao grau `para`: a soma dos
 * graus do caminho, sem o de partida (decisão 2). `null` quando não sobe.
 */
export function precoDoGrau(de, para) {
  const r0 = de ? rankDoGrau(de) : 0;
  const r1 = rankDoGrau(para);
  if (!r1 || r1 <= r0) return null;
  return AFTY_GRAUS.filter((g) => g.rank > r0 && g.rank <= r1).reduce((s, g) => s + PRECO_DO_GRAU[g.value], 0);
}

/** Os graus acima do atual, com o preço de cada um a partir dele. */
export const grausAcima = (de) =>
  AFTY_GRAUS.filter((g) => g.rank > (de ? rankDoGrau(de) : 0)).map((g) => ({ value: g.value, rotulo: ROTULO_DO_GRAU[g.value], preco: precoDoGrau(de, g.value) }));

/** As entradas do inventário que podem virar ou subir Item Amaldiçoado: arma, escudo e uniforme. */
export function itensComGrau(ficha) {
  const itens = Array.isArray(ficha?.equipamentos?.itens) ? ficha.equipamentos.itens : [];
  return itens
    .filter((e) => FA_TIPOS_EQUIP.includes(e?.tipo))
    .map((e) => ({ uid: e.uid, tipo: e.tipo, refId: e.refId, nome: getEquipamento(e.tipo, e.refId, ficha)?.nome ?? null, grau: e.fa?.grau ?? null }))
    .filter((e) => e.nome);
}

/* ============================================================ */
/* COMPRAR, SUBIR GRAU E DESFAZER                                */
/* ============================================================ */
const gastosDe = (ficha) => (Array.isArray(ficha?.carteira?.gastos) ? ficha.carteira.gastos : []);
const itensDe = (ficha) => (Array.isArray(ficha?.equipamentos?.itens) ? ficha.equipamentos.itens : []);

/** O dinheiro que a Carteira tem agora. */
export const saldoDaCarteira = (ficha) => resolveCarteira(ficha).atual;

const comMudancas = (ficha, { gastos, itens }) => ({
  ...ficha,
  carteira: { entradas: [], ...(ficha.carteira ?? {}), gastos },
  equipamentos: { ...(ficha.equipamentos ?? {}), itens },
});

const novoGasto = (nome, valor, marca) => ({ ...createBlankGastoCarteira(), nome, fonte: "Mercado", tipo: "compra", valor, mercado: marca });

/**
 * Compra uma linha do Mercado. Devolve `{ ficha, gasto }`, ou `{ erro }` sem
 * mexer em nada. `agora` é a data da compra em ISO (o teste fixa o relógio).
 *
 * ⚠ O ITEM ESPECIAL EMPILHA: comprar o segundo Antídoto Simples soma 1 na
 * quantidade da entrada que já existe, como a aba Equipamentos faz à mão. Arma,
 * escudo, uniforme e kit entram como entrada nova, porque cada arma pode ganhar
 * um grau próprio. A marca guarda qual dos dois aconteceu, para o Desfazer.
 */
export function comprar(ficha, linha, { kitId = null, agora = new Date().toISOString() } = {}) {
  if (!linha?.vende) return { erro: "Este Item Não Está à Venda" };
  const tipo = linha.tipo;
  const refId = tipo === "kit" ? kitId : linha.refId;
  const def = refId ? getEquipamento(tipo, refId, ficha) : null;
  if (!def) return { erro: tipo === "kit" ? "Escolha o Kit" : "Item Fora do Catálogo" };
  const preco = Number(linha.preco) || 0;
  if (saldoDaCarteira(ficha) < preco) return { erro: "Dinheiro Insuficiente" };

  const itens = itensDe(ficha);
  const pilha = tipo === "item" ? itens.find((e) => e?.tipo === "item" && e.refId === refId) : null;
  let uid;
  let novosItens;
  if (pilha) {
    uid = pilha.uid;
    novosItens = itens.map((e) => (e === pilha ? { ...e, qtd: Math.max(1, Math.trunc(Number(e.qtd) || 1)) + 1 } : e));
  } else {
    const entrada = novaEntradaEquip(tipo, refId, def);
    uid = entrada.uid;
    novosItens = [...itens, entrada];
  }
  const nome = tipo === "kit" ? def.nome : linha.nome;
  const gasto = novoGasto(nome, preco, {
    tipo: "item", categoria: linha.categoria, refTipo: tipo, refId, uid, data: agora, ...(pilha ? { empilhou: true } : {}),
  });
  return { ficha: comMudancas(ficha, { gastos: [...gastosDe(ficha), gasto], itens: novosItens }), gasto };
}

/** Sobe o Grau de uma entrada do inventário até `para`. Mesmo contrato do `comprar`. */
export function subirGrau(ficha, uid, para, { agora = new Date().toISOString() } = {}) {
  const itens = itensDe(ficha);
  const entrada = itens.find((e) => e?.uid === uid);
  if (!entrada || !FA_TIPOS_EQUIP.includes(entrada.tipo)) return { erro: "Item Sem Grau" };
  const de = entrada.fa?.grau ?? null;
  const preco = precoDoGrau(de, para);
  if (preco == null) return { erro: "Grau Abaixo do Atual" };
  if (saldoDaCarteira(ficha) < preco) return { erro: "Dinheiro Insuficiente" };
  const def = getEquipamento(entrada.tipo, entrada.refId, ficha);
  // O item comum vira Ferramenta Amaldiçoada com a mesma forma do botão da aba Equipamentos.
  const fa = entrada.fa ? { ...entrada.fa, grau: para } : { grau: para, encantamentos: [], habilidadeUnica: "" };
  const gasto = novoGasto(`${def?.nome ?? "Item"}, ${ROTULO_DO_GRAU[para]}`, preco, {
    tipo: "grau", categoria: CATEGORIA_GRAU.id, refTipo: entrada.tipo, refId: entrada.refId, uid, data: agora, grauDe: de, grauPara: para,
  });
  return {
    ficha: comMudancas(ficha, { gastos: [...gastosDe(ficha), gasto], itens: itens.map((e) => (e === entrada ? { ...e, fa } : e)) }),
    gasto,
  };
}

/**
 * Desfaz a compra do gasto `gastoId`: devolve o dinheiro (o gasto sai), e tira o
 * item ou volta o grau. Devolve `{ ficha }` ou `{ erro }`.
 *
 * ⚠ O GRAU SE DESFAZ DE CIMA PARA BAIXO. Desfazer a compra de uma arma que
 * ganhou grau depois, ou um grau que não é o último dela, deixaria um grau pago
 * num item que não existe, ou voltaria o item para um grau que ele já passou.
 * Os dois recusam e pedem o mais recente primeiro.
 *
 * ⚠ SE A PESSOA JÁ TIROU O ITEM NA ABA EQUIPAMENTOS, o desfazer só devolve o
 * dinheiro. O item não está mais lá para sair.
 */
export function desfazerCompra(ficha, gastoId) {
  const gastos = gastosDe(ficha);
  const gasto = gastos.find((g) => g?.id === gastoId);
  const marca = gasto?.mercado;
  if (!marca) return { erro: "Compra Não Encontrada" };
  const posteriores = gastos.filter((g) => g !== gasto && g?.mercado?.tipo === "grau" && g.mercado.uid === marca.uid
    && String(g.mercado.data) > String(marca.data));
  if (posteriores.length && (marca.tipo === "grau" || !marca.empilhou)) return { erro: "Desfaça o Grau Mais Recente Primeiro" };

  const itens = itensDe(ficha);
  let novosItens = itens;
  const entrada = itens.find((e) => e?.uid === marca.uid);
  if (entrada && marca.tipo === "item") {
    const qtd = Math.max(1, Math.trunc(Number(entrada.qtd) || 1));
    novosItens = marca.empilhou && qtd > 1
      ? itens.map((e) => (e === entrada ? { ...e, qtd: qtd - 1 } : e))
      : itens.filter((e) => e !== entrada);
  } else if (entrada && marca.tipo === "grau" && entrada.fa?.grau === marca.grauPara) {
    novosItens = itens.map((e) => {
      if (e !== entrada) return e;
      if (marca.grauDe) return { ...e, fa: { ...e.fa, grau: marca.grauDe } };
      const resto = { ...e };
      delete resto.fa;
      return resto;
    });
  }
  return { ficha: comMudancas(ficha, { gastos: gastos.filter((g) => g !== gasto), itens: novosItens }) };
}

/* ============================================================ */
/* O REGISTRO DE COMPRAS                                         */
/* ============================================================ */
export const ORDENS_DO_REGISTRO = Object.freeze([
  { id: "recentes", label: "Mais Recentes" },
  { id: "antigas", label: "Mais Antigas" },
  { id: "maiorValor", label: "Maior Valor" },
  { id: "menorValor", label: "Menor Valor" },
].map((o) => Object.freeze(o)));

const rotuloDaCategoria = (id) =>
  (id === CATEGORIA_GRAU.id ? CATEGORIA_GRAU.label : MERCADO_CATEGORIAS.find((c) => c.id === id)?.label ?? "");

const semAcento = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** As compras da ficha (os gastos com a marca do Mercado), na forma da tela. */
export const comprasDaFicha = (ficha) =>
  gastosDe(ficha)
    .filter((g) => g?.mercado && typeof g.mercado === "object")
    .map((g) => ({
      id: g.id, nome: String(g.nome ?? ""), valor: Math.max(0, Number(g.valor) || 0), data: String(g.mercado.data ?? ""),
      categoria: g.mercado.categoria, rotuloCategoria: rotuloDaCategoria(g.mercado.categoria), tipo: g.mercado.tipo,
    }));

/**
 * O registro filtrado e ordenado. A busca ignora acento e maiúscula e olha o
 * nome e a categoria. No empate da ordem por valor, a mais recente vem antes.
 */
export function filtrarRegistro(compras, { termo = "", categoria = "todas", ordem = "recentes" } = {}) {
  const q = semAcento(termo).trim();
  const lista = compras.filter((c) => (categoria === "todas" || c.categoria === categoria)
    && (!q || semAcento(`${c.nome} ${c.rotuloCategoria}`).includes(q)));
  const porData = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0);
  const cmp = {
    recentes: (a, b) => porData(b, a),
    antigas: porData,
    maiorValor: (a, b) => b.valor - a.valor || porData(b, a),
    menorValor: (a, b) => a.valor - b.valor || porData(b, a),
  }[ordem] ?? ((a, b) => porData(b, a));
  return [...lista].sort(cmp);
}

/** Sanidade da tabela contra o catálogo, no molde dos outros validadores. */
export function validarMercado() {
  const erros = [];
  for (const cat of MERCADO_CATEGORIAS) {
    if (cat.tipo === "kit") continue;
    for (const [refId, preco] of TABELA[cat.id] ?? []) {
      if (!getEquipamento(cat.tipo, refId)) erros.push(`${cat.label}: ${refId} fora do catálogo.`);
      if (preco != null && !(preco > 0)) erros.push(`${cat.label}: ${refId} sem preço.`);
    }
  }
  return erros;
}

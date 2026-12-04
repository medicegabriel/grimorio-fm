/* O Mercado da Guilda (aba Propriedades do personagem, 2026-12-04): o catálogo com preço, comprar, subir o Grau,
   desfazer e o Registro de Compras. */
import { register } from "node:module";
register(
  "data:text/javascript,export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith(\".\")&&!s.endsWith(\".js\"))return n(s+\".js\",c);throw e}}",
  import.meta.url,
);
const A = new URL("../src/systems/afty/", import.meta.url).href;
const E = new URL("../src/systems/eradeouro/", import.meta.url).href;
const { deriveAfty } = await import(A + "afty-derive.js");
const { createBlankAfty } = await import(A + "afty-schema.js");
const { resolveCarteira, normalizaGastoCarteira } = await import(A + "afty-carteira.js");
const M = await import(E + "mercado.js");

let ok = 0;
const bad = [];
const t = (nome, real, esperado) => {
  if (JSON.stringify(real) === JSON.stringify(esperado)) ok++;
  else bad.push(`${nome}: ${JSON.stringify(real)} != ${JSON.stringify(esperado)}`);
};

/* A tabela do autor bate com o catálogo, e o nome mostrado é o do catálogo. */
t("tabela válida contra o catálogo", M.validarMercado(), []);
const porCat = Object.fromEntries(M.MERCADO_CATEGORIAS.map((c) => [c.id, M.linhasDoMercado(c.id)]));
t("quantas linhas por categoria", Object.fromEntries(Object.entries(porCat).map(([k, v]) => [k, v.length])),
  { armasSimples: 20, armasComplexas: 27, uniformes: 5, escudos: 4, kits: 1, itens: 47 });
const acha = (cat, refId) => porCat[cat].find((l) => l.refId === refId);
t("Sem Revestimento é o Uniforme Comum", [acha("uniformes", "unif_comum").nome, acha("uniformes", "unif_comum").preco], ["Uniforme Comum", 100]);
t("os quatro de/da com o nome do catálogo", ["it_brinco_da_comunicacao", "it_cinturao_do_inabalavel", "it_simbolo_de_vida_absoluta", "it_simbolo_de_vida_florescente"].map((id) => acha("itens", id).nome),
  ["Brinco da Comunicação", "Cinturão do Inabalável", "Símbolo de Vida Absoluta", "Símbolo de Vida Florescente"]);
t("o Domínio Simples Contido aparece e não se vende", [acha("itens", "it_dominio_simples_contido").vende, acha("itens", "it_dominio_simples_contido").preco], [false, null]);
t("fora da tabela fica fora da venda", ["arm_martelo_grande", "arm_bazuca", "arm_escopeta", "arm_metralhadora", "arm_rifle_de_precisao"].some((id) => acha("armasComplexas", id)), false);
t("Talismã do Ápice e Pingente de Amaterasu fora", ["it_talisma_do_apice", "evento_yamata_pingente_amaterasu"].some((id) => acha("itens", id)), false);
t("preços de amostra", [acha("armasComplexas", "arm_espada_colossal").preco, acha("itens", "it_laco_da_vida").preco, acha("escudos", "esc_leve").preco, porCat.kits[0].preco], [2000, 10000, 600, 600]);
t("o custo do item vem do catálogo", acha("itens", "it_aneis_do_conhecimento").custo, 3);
t("sete kits para escolher", M.kitsDoMercado().length, 7);

/* O grau é cumulativo e pode pular (decisão 2). */
t("comum ao 4°", M.precoDoGrau(null, "quarto"), 2500);
t("comum ao 3°", M.precoDoGrau(null, "terceiro"), 6000);
t("4° ao 2°", M.precoDoGrau("quarto", "segundo"), 9500);
t("comum ao Especial", M.precoDoGrau(null, "especial"), 32000);
t("descer não tem preço", M.precoDoGrau("segundo", "terceiro"), null);
t("o mesmo grau não tem preço", M.precoDoGrau("primeiro", "primeiro"), null);
t("graus acima do 2°", M.grausAcima("segundo"), [{ value: "primeiro", rotulo: "1° Grau", preco: 8000 }, { value: "especial", rotulo: "Grau Especial", preco: 20000 }]);

/* Uma ficha com 5000 na Carteira. */
const base = () => {
  const f = createBlankAfty();
  f.rulesVersion = "player"; f.mesa = "eradeouro"; f.id = "p";
  f.carteira = { entradas: [{ id: "e1", nome: "Missão", xp: 0, dinheiro: 5000, interludios: 0, tipo: "" }], gastos: [] };
  return f;
};
const R1 = "2026-12-04T10:00:00.000Z";
const R2 = "2026-12-04T11:00:00.000Z";
const R3 = "2026-12-04T12:00:00.000Z";

const katana = acha("armasComplexas", "arm_katana");
const c1 = M.comprar(base(), katana, { agora: R1 });
t("comprar dá certo", !!c1.ficha && !c1.erro, true);
t("desconta da Carteira", resolveCarteira(c1.ficha).atual, 4500);
t("entra no inventário", c1.ficha.equipamentos.itens.map((e) => [e.tipo, e.refId, e.qtd]), [["arma", "arm_katana", 1]]);
t("vira Gasto do tipo Compra", [c1.gasto.nome, c1.gasto.fonte, c1.gasto.tipo, c1.gasto.valor], ["Katana", "Mercado", "compra", 500]);
t("a marca sobrevive ao saneador", normalizaGastoCarteira(c1.gasto).mercado.refId, "arm_katana");
t("a ficha derivada vê a Katana", deriveAfty(c1.ficha).equip.entradas.some((e) => e.refId === "arm_katana"), true);

t("sem dinheiro recusa", M.comprar(base(), acha("itens", "it_laco_da_vida")).erro, "Dinheiro Insuficiente");
t("item que não se vende recusa", M.comprar(base(), acha("itens", "it_dominio_simples_contido")).erro, "Este Item Não Está à Venda");
t("kit sem escolha recusa", M.comprar(base(), porCat.kits[0]).erro, "Escolha o Kit");
const ck = M.comprar(base(), porCat.kits[0], { kitId: M.kitsDoMercado()[0].id, agora: R1 });
t("kit escolhido entra com o nome dele", [ck.ficha.equipamentos.itens[0].tipo, ck.gasto.nome === M.kitsDoMercado()[0].nome, ck.gasto.valor], ["kit", true, 600]);

/* Item especial empilha, e o desfazer tira um. */
const antidoto = acha("itens", "it_antidoto_simples");
const a1 = M.comprar(base(), antidoto, { agora: R1 });
const a2 = M.comprar(a1.ficha, antidoto, { agora: R2 });
t("o segundo Antídoto empilha", a2.ficha.equipamentos.itens.map((e) => e.qtd), [2]);
const a2d = M.desfazerCompra(a2.ficha, a2.gasto.id);
t("desfazer o empilhado tira um", [a2d.ficha.equipamentos.itens.map((e) => e.qtd), resolveCarteira(a2d.ficha).atual], [[1], 4500]);
const a1d = M.desfazerCompra(a2d.ficha, a1.gasto.id);
t("desfazer o último tira a entrada", [a1d.ficha.equipamentos.itens.length, resolveCarteira(a1d.ficha).atual, a1d.ficha.carteira.gastos.length], [0, 5000, 0]);

/* Subir o grau da Katana: do comum ao 4° e depois ao 3°. */
const uid = c1.ficha.equipamentos.itens[0].uid;
t("a Katana aparece para o grau", M.itensComGrau(c1.ficha).map((i) => [i.nome, i.grau]), [["Katana", null]]);
t("grau caro demais recusa", M.subirGrau(c1.ficha, uid, "terceiro").erro, "Dinheiro Insuficiente");
const g1 = M.subirGrau(c1.ficha, uid, "quarto", { agora: R2 });
t("vira Item Amaldiçoado no 4°", [g1.ficha.equipamentos.itens[0].fa, resolveCarteira(g1.ficha).atual], [{ grau: "quarto", encantamentos: [], habilidadeUnica: "" }, 2000]);
t("o gasto do grau", [g1.gasto.nome, g1.gasto.valor, g1.gasto.mercado.grauDe, g1.gasto.mercado.grauPara], ["Katana, 4° Grau", 2500, null, "quarto"]);
t("o derive lê o grau", deriveAfty(g1.ficha).equip.entradas[0].fa?.grau, "quarto");
t("descer recusa", M.subirGrau(g1.ficha, uid, "quarto").erro, "Grau Abaixo do Atual");

/* O desfazer respeita a ordem: o item com grau pago não sai antes do grau. */
t("a Katana com grau não se desfaz antes do grau", M.desfazerCompra(g1.ficha, c1.gasto.id).erro, "Desfaça o Grau Mais Recente Primeiro");
const comMais = { ...g1.ficha, carteira: { ...g1.ficha.carteira, entradas: [...g1.ficha.carteira.entradas, { id: "e2", nome: "", xp: 0, dinheiro: 4000, interludios: 0, tipo: "" }] } };
const g2 = M.subirGrau(comMais, uid, "terceiro", { agora: R3 });
t("4° ao 3° cobra 3500", [g2.gasto.valor, g2.ficha.equipamentos.itens[0].fa.grau], [3500, "terceiro"]);
t("o grau do meio não se desfaz antes do último", M.desfazerCompra(g2.ficha, g1.gasto.id).erro, "Desfaça o Grau Mais Recente Primeiro");
const g2d = M.desfazerCompra(g2.ficha, g2.gasto.id);
t("desfazer o 3° volta ao 4°", [g2d.ficha.equipamentos.itens[0].fa.grau, resolveCarteira(g2d.ficha).atual], ["quarto", 6000]);
const g1d = M.desfazerCompra(g2d.ficha, g1.gasto.id);
t("desfazer o 4° volta ao item comum", ["fa" in g1d.ficha.equipamentos.itens[0], resolveCarteira(g1d.ficha).atual], [false, 8500]);
const c1d = M.desfazerCompra(g1d.ficha, c1.gasto.id);
t("e então a Katana sai", [c1d.ficha.equipamentos.itens.length, resolveCarteira(c1d.ficha).atual], [0, 9000]);
t("desfazer gasto que não é do Mercado recusa", M.desfazerCompra({ ...base(), carteira: { entradas: [], gastos: [{ id: "x", valor: 10 }] } }, "x").erro, "Compra Não Encontrada");

/* Item tirado à mão na aba Equipamentos: o desfazer só devolve o dinheiro. */
const semItem = { ...c1.ficha, equipamentos: { itens: [] } };
t("item já tirado: só devolve", resolveCarteira(M.desfazerCompra(semItem, c1.gasto.id).ficha).atual, 5000);

/* O Registro: só os gastos do Mercado, com busca, filtro e ordem. */
const reg = { ...g2.ficha, carteira: { ...g2.ficha.carteira, gastos: [...g2.ficha.carteira.gastos, { id: "manual", nome: "Aluguel", fonte: "", tipo: "outros", valor: 99 }] } };
const compras = M.comprasDaFicha(reg);
t("o registro ignora o gasto à mão", compras.map((c) => c.nome), ["Katana", "Katana, 4° Grau", "Katana, 3° Grau"]);
t("mais recentes primeiro", M.filtrarRegistro(compras).map((c) => c.valor), [3500, 2500, 500]);
t("mais antigas", M.filtrarRegistro(compras, { ordem: "antigas" }).map((c) => c.valor), [500, 2500, 3500]);
t("menor valor", M.filtrarRegistro(compras, { ordem: "menorValor" }).map((c) => c.valor), [500, 2500, 3500]);
t("filtro por categoria", M.filtrarRegistro(compras, { categoria: "grau" }).length, 2);
t("filtro por arma", M.filtrarRegistro(compras, { categoria: "armasComplexas" }).map((c) => c.rotuloCategoria), ["Armas Complexas"]);
t("busca sem acento e sem maiúscula", M.filtrarRegistro(compras, { termo: "GRAU DE ITEM" }).length, 2);
t("busca por nome", M.filtrarRegistro(compras, { termo: "3°" }).map((c) => c.nome), ["Katana, 3° Grau"]);

/* Sem travessão nem ponto e vírgula nos textos de tela. */
const textos = [...M.MERCADO_CATEGORIAS.map((c) => c.label), M.CATEGORIA_GRAU.label, M.SO_FABRICADO, ...Object.values(M.ROTULO_DO_GRAU), ...M.ORDENS_DO_REGISTRO.map((o) => o.label)];
t("textos limpos", textos.filter((s) => /[\u2014;]/.test(s)), []);

if (bad.length) {
  console.log(bad.join("\n"));
  console.log(`${bad.length} FALHARAM, ${ok} passaram`);
  process.exit(1);
}
console.log(`TODOS OS ${ok} ASSERTS PASSARAM`);

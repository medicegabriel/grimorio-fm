/* VTT dos Encontros, o ARRANJO da moldura flutuante: as contas que dizem que ilha aparece, com o quê e em que tamanho de
   mapa. Revisão visual, etapa 11, 2026-12-24.

   FOLHA, zero imports. Quem mede é ./usar-ilhas.js, e a medida é sempre a da raiz da moldura, nunca a da janela nem a de uma
   peça que muda de tamanho com o próprio arranjo. */

/** Abaixo destes tamanhos é celular: barra fixa embaixo, e uma folha só para o resto (etapa 16). */
export const CELULAR = Object.freeze({ largura: 640, altura: 560 });

/**
 * O que muda com o tamanho do mapa, em px. `dedo` é o ponteiro de toque.
 * - `leiaute`: "ilhas" ou "celular". No celular só valem os campos `deitado` e `cameraInteira`
 * - `deitado`: a folha vira um cartão à direita, e a barra e o turno dividem a linha de baixo
 * - `painel`: "lado", ou "baixo" (entre as duas colunas, até 40% da altura)
 * - `painelAcima`: o painel termina acima da ilha do turno, mesmo sem cruzar com ela
 * - `turnoInteiro`: Nova Rodada, Configurações do Encontro e Encerrar fora do Mais
 * - `trilhoInteiro`: Importar Mapa, Cenas Salvas, Regiões e Macros fora do Mais
 * - `cameraInteira`: Centralizar na Vez e Seguir Token na ilha da câmera. Com `semTurno` (quem joga) não há Mais que os guarde,
 *   fora do celular
 */
export function arranjar({ largura, altura, dedo = false, semTurno = false }) {
  const celular = largura < CELULAR.largura || altura < CELULAR.altura;
  const deitado = celular && altura < CELULAR.altura && largura > altura;
  return {
    leiaute: celular ? "celular" : "ilhas",
    deitado,
    painel: largura < 900 ? "baixo" : "lado",
    painelAcima: largura < 1240,
    duasColunas: largura >= 740 && largura < 900,
    turnoInteiro: largura >= 1360,
    salaInteira: largura >= 900,
    nomeDaCena: !celular && largura >= 700,
    trilhoInteiro: altura >= 660,
    cameraInteira: celular ? altura >= (deitado ? 320 : 460) : semTurno || altura >= (dedo ? 720 : 620),
  };
}

/** O arranjo como lista de palavras, para o CSS (`data-arranjo~="painel-baixo"`). */
export const marcasDoArranjo = (a) => (a.leiaute === "celular" ? [
  "celular", a.deitado ? "deitado" : "em-pe", !a.cameraInteira && "camera-curta",
] : [
  a.painel === "baixo" ? "painel-baixo" : "painel-lado",
  a.painelAcima && "painel-acima",
  a.duasColunas && "duas-colunas",
  !a.turnoInteiro && "medio",
  !a.cameraInteira && "camera-curta",
]).filter(Boolean).join(" ");

const DEPOIS_DA_CENA = 100; // o painel do lado esquerdo com esta ordem ou mais fica por último (os Livros)

/**
 * O trilho: Mover, Selecionar Vários (no dedo), as ferramentas e o Importar Mapa, depois as ações da cena, depois os Livros.
 * Devolve `{ grupos, mais }`, com itens `{ tipo, id, item }`. No dedo some o que só funciona no computador (seção 9.3 do plano
 * visual), e sem altura o que é `raro` vai para o Mais.
 */
export function itensDoTrilho({ ferramentas = [], paineis = [], acoes = [], podeSomar = false, dedo = false, inteiro = true }) {
  const como = (tipo) => (item) => ({ tipo, id: item.id, item });
  const cabe = (x) => !(dedo && x.item.soNoComputador);
  const daCena = acoes.filter((a) => a.lugar === "trilho").map(como("acao"));
  const grupos = [
    [
      ...(ferramentas.length ? [{ tipo: "mover", id: "mover", item: {} }] : []),
      ...(podeSomar ? [{ tipo: "somar", id: "somar", item: {} }] : []),
      ...ferramentas.map(como("ferramenta")),
      ...paineis.filter((p) => p.ordem < DEPOIS_DA_CENA).map(como("painel")),
    ],
    daCena,
    paineis.filter((p) => p.ordem >= DEPOIS_DA_CENA).map(como("painel")),
  ].map((g) => g.filter(cabe));
  const mais = inteiro ? [] : grupos.flat().filter((x) => x.item.raro);
  return { grupos: grupos.map((g) => g.filter((x) => !mais.includes(x))).filter((g) => g.length), mais };
}

const ORDEM_DA_PAUSA = 25; // entre Reforços e Nova Rodada
const DA_CAMERA = ["vez", "seguir"].map((id) => ({ tipo: "camera", id, item: {} })); // o que a ilha da câmera perde sem altura

/**
 * A ilha do turno, depois da ação principal: `{ itens, mais }`, com itens `{ tipo, id, item }`. Sem largura, o que é `raro` vai
 * para o Mais, e sem altura vão também os dois botões que a ilha da câmera perde. Um Mais de um item só não existe.
 */
export function itensDoTurno({ acoes = [], pausa = false, inteiro = true, cameraInteira = true }) {
  const todos = [
    ...acoes.filter((a) => a.lugar !== "trilho").map((item) => ({ tipo: "acao", id: item.id, item, ordem: item.ordemNaIlha ?? item.ordem })),
    ...(pausa ? [{ tipo: "pausa", id: "pausa", item: {}, ordem: ORDEM_DA_PAUSA }] : []),
  ].sort((a, b) => a.ordem - b.ordem);
  const raros = inteiro ? [] : todos.filter((x) => x.item.raro);
  const daCamera = cameraInteira ? [] : DA_CAMERA;
  if (raros.length + daCamera.length < 2) return { itens: todos, mais: [] };
  return { itens: todos.filter((x) => !raros.includes(x)), mais: [...daCamera, ...raros] };
}

/**
 * O celular: `{ barra, grupos }`, com itens `{ tipo, id, item }`. A barra tem Mover, Medir, a Ordem (no Mestre) ou o Ping, e o
 * Mais, que abre a folha com todo o resto em `grupos`, cada um `{ titulo, itens }`. `abas` são os painéis da direita. No dedo
 * some o que só funciona no computador, e na janela estreita com mouse ele fica no Mais.
 */
export function itensDoCelular({ ferramentas = [], paineis = [], abas = [], acoes = [], pausa = false, podeSomar = false, dedo = false, cameraInteira = true }) {
  const como = (tipo) => (item) => ({ tipo, id: item.id, item });
  const cabe = (x) => !(dedo && x.item.soNoComputador);
  const daBarra = (lista, tipo, id) => lista.filter((i) => i.id === id).map(como(tipo));
  const ordem = daBarra(abas, "aba", "mesa-ordem");
  const barra = [
    ...(ferramentas.length ? [{ tipo: "mover", id: "mover", item: {} }] : []),
    ...daBarra(ferramentas, "ferramenta", "medir"),
    ...(ordem.length ? ordem : daBarra(ferramentas, "ferramenta", "ping")),
  ].filter(cabe);
  const resto = (x) => cabe(x) && !barra.some((b) => b.id === x.id);
  const turno = itensDoTurno({ acoes, pausa }).itens;
  const grupos = [
    { titulo: "Ferramentas", itens: [
      ...ferramentas.map(como("ferramenta")),
      ...paineis.filter((p) => p.ordem < DEPOIS_DA_CENA).map(como("painel")),
      ...acoes.filter((a) => a.lugar === "trilho").map(como("acao")),
      ...paineis.filter((p) => p.ordem >= DEPOIS_DA_CENA).map(como("painel")),
      ...(cameraInteira ? [] : DA_CAMERA),
    ] },
    { titulo: "Luta", itens: [...turno, ...(podeSomar ? [{ tipo: "somar", id: "somar", item: {} }] : [])] },
    { titulo: "Painéis", itens: abas.map(como("aba")) },
  ].map((g) => ({ ...g, itens: g.itens.filter(resto) })).filter((g) => g.itens.length);
  return { barra: [...barra, { tipo: "mais", id: "mais", item: {} }], grupos };
}

/** Os índices das camadas abertas, da que abriu primeiro para a última. Quem já estava aberta não muda de lugar. */
export const ordemDasCamadas = (antes, abertas) => [
  ...antes.filter((i) => abertas[i]), ...abertas.flatMap((a, i) => (a && !antes.includes(i) ? [i] : [])),
];

export const VAO = 8; // entre duas peças
const TITULO = 27; // do alto do cartão ao meio do título dele

/** Quanto o cartão desce para o título ficar na altura do botão. `livre` é onde ele pode começar. O CSS o segura no fim. */
export const descidaDoCartao = (meioDoBotao, livre) => Math.max(0, Math.round(meioDoBotao - TITULO - livre));

/** Onde fica o bico do cartão, contado do alto dele, ou null quando o botão não está ao lado (trilho rolado). */
export const bicoDoCartao = (meioDoBotao, { top, bottom }) => (meioDoBotao >= top + 16 && meioDoBotao <= bottom - 16 ? Math.round(meioDoBotao - top) : null);

/** Se duas peças dividem a mesma faixa de largura, contando o vão entre elas. */
export const cruzaNaLargura = (a, b, vao = VAO) => a.left < b.right + vao && a.right > b.left - vao;

/** Abaixo disto a área livre não serve para nada, e o que é passageiro sai da conta. */
export const LIVRE_MINIMO = 160;

/**
 * Quanto as ilhas cobrem de cada lado: `{ cima, direita, baixo, esquerda }`, em px. `area` e cada ilha são
 * `{ left, top, right, bottom }`, no mesmo plano.
 *
 * O lado sai do lugar medido, e não do nome da peça: é aquele em que descontar a ilha custa a menor parte do eixo. Assim o
 * painel conta à direita, e embaixo quando desce. `cresce` é a peça que rola por dentro (o painel): vale até o chão, senão com
 * pouca coisa dentro ela contaria em cima. `lado` prende a peça ao lado dela, seja qual for a altura. `passageira` é o cartão da ferramenta, que sai da conta se em um dos
 * eixos sobrar menos de `LIVRE_MINIMO`.
 */
export function folgaDasIlhas(area, ilhas) {
  const largura = area.right - area.left;
  const altura = area.bottom - area.top;
  const contar = (lista) => {
    const folga = { cima: 0, direita: 0, baixo: 0, esquerda: 0 };
    for (const i of lista) {
      if (!(i.right > i.left) || !(i.bottom > i.top)) continue;
      const custos = [
        ["cima", (i.cresce ? area.bottom : i.bottom) - area.top, altura], ["baixo", area.bottom - i.top, altura],
        ["esquerda", i.right - area.left, largura], ["direita", area.right - i.left, largura],
      ];
      const [lado, custo] = custos.find(([l]) => l === i.lado) ?? custos.reduce((a, b) => (b[1] / b[2] < a[1] / a[2] ? b : a));
      folga[lado] = Math.max(folga[lado], Math.round(custo));
    }
    return folga;
  };
  const cabe = (f) => largura - f.esquerda - f.direita >= LIVRE_MINIMO && altura - f.cima - f.baixo >= LIVRE_MINIMO;
  const todas = contar(ilhas);
  return cabe(todas) ? todas : contar(ilhas.filter((i) => !i.passageira));
}

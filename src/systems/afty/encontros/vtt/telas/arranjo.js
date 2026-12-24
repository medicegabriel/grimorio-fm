/* VTT dos Encontros, o ARRANJO da moldura flutuante: as contas que dizem que ilha aparece, com o quê e em que tamanho de
   mapa. Revisão visual, etapa 11, 2026-12-24.

   FOLHA, zero imports. Quem mede é ./usar-ilhas.js, e a medida é sempre a da raiz da moldura, nunca a da janela nem a de uma
   peça que muda de tamanho com o próprio arranjo. */

/** Abaixo destes tamanhos é celular, que segue na moldura fixa até a etapa 16. */
export const CELULAR = Object.freeze({ largura: 640, altura: 560 });

/**
 * O que muda com o tamanho do mapa, em px. `dedo` é o ponteiro de toque.
 * - `leiaute`: "ilhas" ou "celular"
 * - `painel`: "lado", ou "baixo" (entre as duas colunas, até 40% da altura)
 * - `painelAcima`: o painel termina acima da ilha do turno, mesmo sem cruzar com ela
 * - `turnoInteiro`: Nova Rodada, Configurações do Encontro e Encerrar fora do Mais
 * - `trilhoInteiro`: Importar Mapa, Cenas Salvas, Regiões e Macros fora do Mais
 * - `cameraInteira`: Centralizar na Vez e Seguir Token na ilha da câmera
 */
export function arranjar({ largura, altura, dedo = false }) {
  return {
    leiaute: largura < CELULAR.largura || altura < CELULAR.altura ? "celular" : "ilhas",
    painel: largura < 900 ? "baixo" : "lado",
    painelAcima: largura < 1240,
    duasColunas: largura >= 740 && largura < 900,
    turnoInteiro: largura >= 1360,
    salaInteira: largura >= 900,
    nomeDaCena: largura >= 700,
    trilhoInteiro: altura >= 660,
    cameraInteira: altura >= (dedo ? 720 : 620),
  };
}

/** O arranjo como lista de palavras, para o CSS (`data-arranjo~="painel-baixo"`). */
export const marcasDoArranjo = (a) => [
  a.painel === "baixo" ? "painel-baixo" : "painel-lado",
  a.painelAcima && "painel-acima",
  a.duasColunas && "duas-colunas",
  !a.turnoInteiro && "medio",
  !a.cameraInteira && "camera-curta",
].filter(Boolean).join(" ");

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
  const daCamera = cameraInteira ? [] : ["vez", "seguir"].map((id) => ({ tipo: "camera", id, item: {} }));
  if (raros.length + daCamera.length < 2) return { itens: todos, mais: [] };
  return { itens: todos.filter((x) => !raros.includes(x)), mais: [...daCamera, ...raros] };
}

/** Se duas peças dividem a mesma faixa de largura, contando o vão entre elas. */
export const cruzaNaLargura = (a, b, vao = 8) => a.left < b.right + vao && a.right > b.left - vao;

/** Abaixo disto a área livre não serve para nada, e o que é passageiro sai da conta. */
export const LIVRE_MINIMO = 160;

/**
 * Quanto as ilhas cobrem de cada lado: `{ cima, direita, baixo, esquerda }`, em px. `area` e cada ilha são
 * `{ left, top, right, bottom }`, no mesmo plano.
 *
 * O lado sai do lugar medido, e não do nome da peça: é aquele em que descontar a ilha custa a menor parte do eixo. Assim o
 * painel conta à direita, e embaixo quando desce. `cresce` é a peça que rola por dentro (painel e cartão): vale até o chão,
 * senão com pouca coisa dentro ela contaria em cima. `passageira` é o cartão da ferramenta, que sai da conta se em um dos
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
      const [lado, custo] = custos.reduce((a, b) => (b[1] / b[2] < a[1] / a[2] ? b : a));
      folga[lado] = Math.max(folga[lado], Math.round(custo));
    }
    return folga;
  };
  const cabe = (f) => largura - f.esquerda - f.direita >= LIVRE_MINIMO && altura - f.cima - f.baixo >= LIVRE_MINIMO;
  const todas = contar(ilhas);
  return cabe(todas) ? todas : contar(ilhas.filter((i) => !i.passageira));
}

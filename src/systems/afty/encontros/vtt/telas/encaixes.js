/* VTT dos Encontros, os ENCAIXES da moldura do mapa (plano v1.2, seção 6.3).
   Tarefa T-11, 2026-12-08.

   FOLHA, zero imports. T-15, T-16, T-17, T-22 e T-45 entram na tela por aqui, cada um com arquivo próprio,
   sem abrir a moldura. Quem se registra faz isso ao ser avaliado, e a lista de arquivos está em
   `telas/paineis.js` (painéis e ações da barra) e `ferramentas/itens.js` (ferramentas).

   PAINEL      { id, titulo, icone, lado: "direito" | "esquerdo", ordem, papeis, soNoComputador, indisponivel?(api),
               carregar }
               `carregar: () => import("./MeuPainel.jsx")`, com o componente no `default`. Ele recebe
               { cena, piso, papel, camera, contexto, formas, fechar }. O `import()` mantém o painel fora
               do pedaço da moldura. Os painéis do lado direito viram abas de UM painel só (Ordem, Ficha e
               Registro entram assim). Na faixa estreita o lado esquerdo (a biblioteca) só abre para o Mestre, salvo com
               `naFaixaEstreita: true` (os Livros).
               `ferramentas: ["paredes"]` diz de quais ferramentas o painel é. Na moldura flutuante ele abre num cartão ao
               lado do trilho com a ferramenta, com `cartao: true`, em vez de um ícone da coluna. `aoEscolher(camera,
               avisar) => cancelar` avisa que algo foi escolhido no mapa, e o cartão fechado abre de novo.
               `soNoCartao: true` nunca é uma aba: só existe com a ferramenta em uso, e no celular mora na folha, ou à vista
               embaixo do mapa com `aVista: true`. `visivel?(consulta)` tira o painel da tela.
   AÇÃO        { id, rotulo, icone, ordem, papeis, soNoComputador, aoAcionar(api), ativa?(api),
               indisponivel?(api), visivel?(api) }. `indisponivel` devolve o motivo em Title Case, ou null.
               Na moldura flutuante (./arranjo.js) a ação tem lugar: `lugar: "turno"` (o padrão) é a ilha do turno, e
               `lugar: "trilho"` é a coluna das ferramentas. A do trilho não entra na barra da moldura fixa, onde quem usa
               o mapa a desenha por conta própria. `raro: true`, em ação ou painel do lado esquerdo, é o que vai para o Mais
               quando falta espaço. `ordemNaIlha` só existe quando a ordem da ilha não é a da barra.
   FERRAMENTA  { id, rotulo, icone, ordem, papeis, soNoComputador, criar(api) }. `criar` devolve
               { aoApertar(e) => bool, aoMover(e), aoSoltar(e), aoCancelar(), aoSair(), aoMudar(), aoTecla(evento) => bool,
               desmontar() }, tudo opcional. `aoSair` é o mouse deixando o mapa, e `aoMudar` é cena, piso, tokens ou
               seleção novos na `api`. `oculta: true` não tem botão: só um painel a liga (`escolherFerramenta`), e ela
               fica à vista num aviso com Cancelar. `aoApertar` devolvendo true toma o gesto, senão a câmera e os
               tokens seguem como sem ferramenta. O evento é { mundo: {x,y}, tela: {x,y}, tokenId, botao,
               shift, ctrl, alt, toque }.

   A `api` de ação e de ferramenta é
   { cena, piso, papel, camera, contexto, desenhar(formas), regua(regua), selecao, fechar() }, e na de ferramenta também
   `tokens` (os do piso), `focar()` (o teclado volta ao mapa) e `abrirPainel(id)`.

   `soLeitura: true` diz que a ferramenta ou o painel não grava nada, e assim continua ligado no mapa só de
   leitura (o Encontro Finalizado). Sem ele, apaga.

   `soNoComputador` apaga o controle no celular (estado Indisponível, sem texto), em ferramenta, painel e
   ação. `icone` é um componente do lucide-react. `papeis` ausente é só o Mestre. */

export const PAPEIS = Object.freeze(["mestre", "jogador", "espectador"]);
const SO_MESTRE = Object.freeze(["mestre"]);

const funcao = (v) => typeof v === "function";
const texto = (v) => typeof v === "string" && v.trim() !== "";

const FORMAS = {
  paineis: { campos: ["titulo"], funcoes: ["carregar"], padroes: { lado: "direito", soNoComputador: false } },
  acoes: { campos: ["rotulo"], funcoes: ["aoAcionar"], padroes: { soNoComputador: false, lugar: "turno" } },
  ferramentas: { campos: ["rotulo"], funcoes: ["criar"], padroes: { soNoComputador: false } },
};

export function criarEncaixes() {
  const listas = { paineis: new Map(), acoes: new Map(), ferramentas: new Map() };
  const prontas = { paineis: [], acoes: [], ferramentas: [] };
  const ouvintes = new Set();

  const refazer = (tipo) => {
    prontas[tipo] = [...listas[tipo].values()].sort((a, b) => a.ordem - b.ordem || a.id.localeCompare(b.id));
    for (const f of ouvintes) f();
  };

  /** Valida e guarda. Registrar o mesmo id de novo troca o anterior (o recarregamento do Vite). */
  function registrar(tipo, item) {
    const forma = FORMAS[tipo];
    if (!texto(item?.id) || !item.icone || forma.campos.some((c) => !texto(item[c])) || forma.funcoes.some((f) => !funcao(item[f]))) {
      throw new Error(`Encaixe Inválido: ${item?.id ?? "sem id"}`);
    }
    const pronto = Object.freeze({
      ordem: 100,
      ...forma.padroes,
      ...item,
      papeis: Array.isArray(item.papeis) ? item.papeis.filter((p) => PAPEIS.includes(p)) : SO_MESTRE,
    });
    listas[tipo].set(pronto.id, pronto);
    refazer(tipo);
    return () => {
      if (listas[tipo].get(pronto.id) !== pronto) return;
      listas[tipo].delete(pronto.id);
      refazer(tipo);
    };
  }

  return {
    registrarPainel: (item) => registrar("paineis", item),
    registrarAcaoDaBarra: (item) => registrar("acoes", item),
    registrarFerramenta: (item) => registrar("ferramentas", item),
    // A mesma lista até alguém registrar: serve direto ao useSyncExternalStore.
    paineis: () => prontas.paineis,
    acoes: () => prontas.acoes,
    ferramentas: () => prontas.ferramentas,
    assinar(f) {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
  };
}

export const doPapel = (lista, papel) => lista.filter((item) => item.papeis.includes(papel));

/**
 * O botão aceso do trilho, um só: a gaveta aberta (o id do painel), senão Selecionar Vários (`"somar"`), senão a ferramenta (o id
 * dela), senão Mover (`"mover"`).
 */
export const acesoNoTrilho = ({ gaveta = null, somando = false, ferramenta = null }) => gaveta ?? (somando ? "somar" : ferramenta ?? "mover");

const encaixes = criarEncaixes();
export const { registrarPainel, registrarAcaoDaBarra, registrarFerramenta, paineis, acoes, ferramentas, assinar } = encaixes;

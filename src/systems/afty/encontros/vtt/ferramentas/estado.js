/* VTT dos Encontros, o ESTADO que as ferramentas do mapa dividem com o painel de opções. Tarefa T-15, 2026-12-09.

   FOLHA, zero imports. A ferramenta do encaixe (telas/encaixes.js) não tem tela: ela recebe o gesto. As opções dela
   (qual gabarito, que cor, que público) moram no painel Ferramentas, e os dois conversam por este estado, que o
   painel lê com `useSyncExternalStore`. Nada daqui é gravado: é a escolha do momento, e o aparelho esquece ao recarregar.
   Só a visibilidade das camadas é preferência de aparelho (camadas.js). `ler()` devolve o MESMO objeto até algo mudar. */

export const FORMAS_DA_FERRAMENTA = Object.freeze([
  { id: "traco", rotulo: "Traço" },
  { id: "linha", rotulo: "Linha" },
  { id: "retangulo", rotulo: "Retângulo" },
  { id: "circulo", rotulo: "Círculo" },
  { id: "poligono", rotulo: "Polígono" },
  { id: "texto", rotulo: "Texto" },
  { id: "apagar", rotulo: "Apagar" },
]);

export const CORES_DO_DESENHO = Object.freeze(["#ffffff", "#f43f5e", "#fbbf24", "#34d399", "#38bdf8", "#a855f7", "#000000"]);

export const ESPACOS_DE_ORIGEM = Object.freeze([
  { lado: 1, rotulo: "Médio" },
  { lado: 2, rotulo: "Grande" },
  { lado: 3, rotulo: "Enorme" },
  { lado: 6, rotulo: "Colossal" },
]);

export const ESTADO_INICIAL = Object.freeze({
  /** Qual ferramenta de T-15 está ativa agora: "area", "desenhar", "prender-nota", "medir", "ping" ou null. */
  ativa: null,
  area: Object.freeze({ tipo: "cone", tamanhoM: 9, alturaM: 9, lado: 1 }),
  /** O último gabarito fixado: `{ tipo, tamanhoM, celulas, aviso, manual }` ou null. T-39 lê. */
  resultadoDaArea: null,
  desenho: Object.freeze({ forma: "traco", cor: "#ffffff", camada: "publica", texto: "" }),
  /** A nota aberta no painel Notas, a que espera o toque do Prender no Mapa, e o aviso de quando ele não gravou. */
  nota: Object.freeze({ selecionada: null, prendendo: null, recusa: null }),
  /** O aviso da última ação recusada, em Title Case, ou null. O painel o mostra com o ícone de aviso. */
  aviso: null,
});

export function criarEstado(inicial = ESTADO_INICIAL) {
  let atual = inicial;
  const ouvintes = new Set();
  return {
    ler: () => atual,
    /** Mistura o parcial. Os grupos (`area`, `desenho`, `nota`) se misturam por dentro, o resto troca. */
    mudar(parcial) {
      const novo = { ...atual };
      for (const [k, v] of Object.entries(parcial ?? {})) {
        novo[k] = v && typeof v === "object" && !Array.isArray(v) && atual[k] && typeof atual[k] === "object" && !Array.isArray(atual[k])
          ? { ...atual[k], ...v }
          : v;
      }
      if (JSON.stringify(novo) === JSON.stringify(atual)) return;
      atual = novo;
      for (const f of [...ouvintes]) f();
    },
    assinar(f) {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
  };
}

let doAparelho = null;
export const estadoDasFerramentas = () => (doAparelho ??= criarEstado());

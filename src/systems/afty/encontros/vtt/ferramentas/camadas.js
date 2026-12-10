/* VTT dos Encontros, as CAMADAS do mapa e o que o aparelho esconde. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 (a ordem das camadas) e norma S-37 (preferência de aparelho).

   FOLHA, zero imports. A ordem é a do plano, de baixo para cima: Mapa, Grade, Regiões, Desenhos, Áreas, Tokens, Luz e
   Névoa, Notas, Camada do Mestre, Interface. É a mesma ordem em que os dois desenhistas pintam (desenhista-canvas.js).

   ESCONDER É SÓ EXIBIÇÃO, neste aparelho: a chave termina em `_aparelho_v1`, que a nuvem pessoal nunca sobe, e nada
   disso entra na cena nem na chave do VTT. O corte do que cada um RECEBE é do banco (seção 4.9), nunca daqui.
   A Interface (régua, pings, seleção) não se esconde, e a Luz e Névoa e a Camada do Mestre são do Mestre: o jogador
   que apagasse a névoa não veria mais "o que o personagem vê".

   QUEM APLICA. `filtrarPrimitivas` corta a saída de `primitivasDaCena` (telas/primitivas.js) pelas camadas
   escondidas. Os desenhistas (T-11) chamam essa função e leem `ocultas()` para Mapa, Grade, Tokens e Luz e Névoa,
   que não passam por `primitivasDaCena`. Isso fica anotado em `docs/a-fazer.md`. */

export const CHAVE_DAS_CAMADAS = "afty_mapa_camadas_aparelho_v1";

export const CAMADAS = Object.freeze([
  Object.freeze({ id: "mapa", rotulo: "Mapa" }),
  Object.freeze({ id: "grade", rotulo: "Grade" }),
  Object.freeze({ id: "regioes", rotulo: "Regiões" }),
  Object.freeze({ id: "desenhos", rotulo: "Desenhos" }),
  Object.freeze({ id: "areas", rotulo: "Áreas" }),
  Object.freeze({ id: "tokens", rotulo: "Tokens" }),
  Object.freeze({ id: "luz", rotulo: "Luz e Névoa", soMestre: true }),
  Object.freeze({ id: "notas", rotulo: "Notas" }),
  Object.freeze({ id: "mestre", rotulo: "Camada do Mestre", soMestre: true }),
  Object.freeze({ id: "interface", rotulo: "Interface", fixa: true }),
]);

const IDS = CAMADAS.map((c) => c.id);

/** As camadas que o papel pode esconder, na ordem do plano. */
export const camadasDoPapel = (papel) => CAMADAS.filter((c) => !c.fixa && (!c.soMestre || papel === "mestre"));

/** Qual camada cada lista de `primitivasDaCena` pertence. */
export const CAMADA_DA_PRIMITIVA = Object.freeze({
  paredes: "mestre",
  desenhosDoMestre: "mestre",
  regioes: "regioes",
  desenhos: "desenhos",
  notas: "notas",
});

const doNavegador = () => (typeof window === "undefined" ? null : window.localStorage);

/** As camadas escondidas guardadas, só as que existem e não são fixas. Texto ilegível vira lista vazia. */
export function lerOcultas(armazem) {
  try {
    const bruto = JSON.parse((armazem ?? doNavegador())?.getItem(CHAVE_DAS_CAMADAS) ?? "[]");
    return new Set((Array.isArray(bruto) ? bruto : []).filter((id) => IDS.includes(id) && id !== "interface"));
  } catch {
    return new Set();
  }
}

/** Tudo visível é a falta da chave, para um build novo poder mudar a regra sem uma escolha antiga prender o aparelho. */
export function gravarOcultas(ocultas, armazem) {
  try {
    const alvo = armazem ?? doNavegador();
    if (ocultas.size) alvo?.setItem(CHAVE_DAS_CAMADAS, JSON.stringify(IDS.filter((id) => ocultas.has(id))));
    else alvo?.removeItem(CHAVE_DAS_CAMADAS);
  } catch {
    /* armazenamento bloqueado: a escolha vale até recarregar */
  }
}

/**
 * O estado das camadas escondidas, com quem acompanha. `ocultas()` devolve o MESMO conjunto até alguém mudar, para o
 * `useSyncExternalStore` não renderizar de novo à toa.
 */
export function criarCamadas({ armazem } = {}) {
  let ocultas = lerOcultas(armazem);
  const ouvintes = new Set();
  const mudou = (novo) => {
    ocultas = novo;
    gravarOcultas(ocultas, armazem);
    for (const f of ouvintes) f();
  };
  return {
    ocultas: () => ocultas,
    visivel: (id) => !ocultas.has(id),
    alternar(id) {
      if (!IDS.includes(id) || id === "interface") return;
      const novo = new Set(ocultas);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      mudou(novo);
    },
    mostrarTodas() {
      if (ocultas.size) mudou(new Set());
    },
    assinar(f) {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
  };
}

/**
 * A saída de `primitivasDaCena` sem as camadas escondidas. Lista de uma camada escondida vira vazia, e o resto passa
 * como veio. Sem camada escondida devolve o MESMO objeto.
 */
export function filtrarPrimitivas(primitivas, ocultas) {
  if (!primitivas || !ocultas?.size) return primitivas;
  const saida = { ...primitivas };
  for (const [lista, camada] of Object.entries(CAMADA_DA_PRIMITIVA)) {
    if (ocultas.has(camada) && Array.isArray(saida[lista])) saida[lista] = [];
  }
  return saida;
}

let doAparelho = null;
/** O estado deste aparelho, criado na primeira vez que alguém pede (nunca ao importar, o armazém pode não ter subido). */
export const camadasDoAparelho = () => (doAparelho ??= criarCamadas());

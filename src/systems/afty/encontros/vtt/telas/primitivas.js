/* VTT dos Encontros, o que a cena (C-02) manda desenhar, no formato que os dois desenhistas entendem.
   Tarefa T-11, 2026-12-08. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.3 (camadas) e 3.5.

   FOLHA, zero imports. Uma FORMA é
   `{ tipo: "linha" | "poligono" | "retangulo" | "circulo" | "texto" | "etiqueta", pontos, cor, preenchimento, largura,
      tracejado, texto }`, em px da cena. `preenchimento` é a opacidade (0 não pinta) e `largura` é a do traço. Com
   `larguraNaTela` o traço, e com `raioNaTela` o círculo, têm o mesmo tamanho em qualquer zoom.
   A "etiqueta" é um texto numa caixa escura junto do ponto, também do tamanho da tela, e só existe na interface: `{ pontos: [p],
   texto, lugar: { dx, dy, alinha: "esquerda" | "centro" | "direita" } }`.
   As ferramentas usam a mesma forma em `desenharInterface({ formas })`.

   O CORTE AQUI É SÓ DE EXIBIÇÃO. Na Sala quem corta o que cada um recebe é o banco (seção 4.9). Isto evita que
   a tela do Mestre, mostrada a um jogador no aparelho, desenhe a camada dele. */

export const CORES_DE_PAREDE = Object.freeze({
  parede: "#e8d9ff",
  janela: "#7ec8e3",
  objeto: "#d9a066",
  objetoAlto: "#c98bdb",
  terreno: "#7fbf6a",
  invisivel: "#9a9aa8",
  porta: "#ffcc4d",
});

const REGIOES = Object.freeze({
  terrenoDificil: { cor: "#d9a066", preenchimento: 0.14, tracejado: false },
  passagem: { cor: "#c9a6ff", preenchimento: 0.1, tracejado: true },
  escuridao: { cor: "#000000", preenchimento: 0.45, tracejado: false },
});

const publicoPermite = (publico, mestre, conta) => mestre
  || publico === "todos"
  || (Array.isArray(publico) && conta != null && publico.includes(conta));

const doPiso = (elemento, piso, primeiro) => (elemento.piso ?? primeiro) === piso?.id;
const primeiroPisoDe = (cena) => [...(cena?.pisos ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.id ?? null;

/** Os alfinetes que o papel vê no piso. A nota solta não tem lugar no mapa, só na lista do painel Notas. */
export function alfinetesDaCena(cena, piso, { papel = "mestre", conta = null } = {}) {
  const primeiro = primeiroPisoDe(cena);
  return (cena?.notas ?? [])
    .filter((n) => Number.isFinite(n.x) && Number.isFinite(n.y) && doPiso(n, piso, primeiro) && publicoPermite(n.publico, papel === "mestre", conta))
    .map((n) => ({ id: n.id, x: n.x, y: n.y, titulo: n.titulo }));
}

/**
 * `{ paredes, regioes, desenhos, desenhosDoMestre, notas }`. `paredes` vem agrupada por cor, só para o
 * Mestre. `piso` é o objeto do piso mostrado, `celula` o lado da célula em px (para a espessura do traço).
 */
export function primitivasDaCena(cena, piso, { papel = "mestre", conta = null, celula = 100 } = {}) {
  const mestre = papel === "mestre";
  const primeiro = primeiroPisoDe(cena);
  const traco = Math.max(2, celula * 0.05);

  const grupos = new Map();
  const por = (cor, s) => {
    if (!grupos.has(cor)) grupos.set(cor, []);
    grupos.get(cor).push([s.a, s.b]);
  };
  if (mestre) {
    for (const p of piso?.paredes ?? []) por(CORES_DE_PAREDE[p.tipo] ?? CORES_DE_PAREDE.parede, p);
    for (const d of piso?.portas ?? []) if (d.estado !== "aberta") por(CORES_DE_PAREDE.porta, d);
  }

  const regioes = (piso?.regioes ?? [])
    .filter((r) => mestre || r.visivelPara !== "mestre")
    .map((r) => {
      const estilo = REGIOES[r.comportamento] ?? REGIOES.terrenoDificil;
      return { tipo: r.forma.tipo, pontos: r.forma.pontos, largura: traco, ...estilo };
    });

  const desenhos = [];
  const desenhosDoMestre = [];
  for (const d of cena?.desenhos ?? []) {
    if (!doPiso(d, piso, primeiro)) continue;
    const doMestre = d.camada === "mestre" || d.publico === "mestre";
    if (doMestre ? !mestre : !publicoPermite(d.publico, mestre, conta)) continue;
    const forma = {
      tipo: d.forma === "traco" ? "linha" : d.forma,
      pontos: d.pontos,
      cor: d.cor,
      preenchimento: 0,
      largura: traco,
      tracejado: false,
      texto: d.texto ?? null,
      tamanho: celula * 0.35,
    };
    // Forma sem os pontos que a definem não se desenha (o círculo e o retângulo pedem dois).
    if ((forma.tipo === "circulo" || forma.tipo === "retangulo") && forma.pontos.length < 2) continue;
    (doMestre ? desenhosDoMestre : desenhos).push(forma);
  }

  return { paredes: [...grupos], regioes, desenhos, desenhosDoMestre, notas: alfinetesDaCena(cena, piso, { papel, conta }) };
}

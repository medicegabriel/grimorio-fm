/* VTT dos Encontros, a escolha do renderizador (decisão D-07 de 2026-12-08).
   Tarefa T-11, 2026-12-08, a partir do `selecao.js` do benchmark (prototipos/vtt-render, T-08).

   FOLHA, zero imports: quem carrega os dois desenhistas é o chamador, pelo `carregar`, e só o do PixiJS
   baixa o `pixi.js` (por `import()`).

   Automático usa PixiJS com aceleração gráfica e Canvas 2D sem ela. A escolha manual vale. O contexto WebGL
   perdido, ou o PixiJS que não monta, cai para o Canvas 2D sem perder a mesa, e FICA no Canvas 2D até a
   página recarregar (decisão de T-11).

   Só `failIfMajorPerformanceCaveat` não basta: o WebGL em CPU (SwiftShader, llvmpipe) passa por ele em
   alguns navegadores, então o NOME do renderizador também conta. */

export const AVISO_SEM_ACELERACAO = "Aceleração Gráfica Indisponível";
export const NOMES = Object.freeze({ canvas2d: "Canvas 2D", pixijs: "PixiJS" });

const DE_PROGRAMA = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Com aceleração: há contexto WebGL sem ressalva de desempenho e o nome não é de um desenho em CPU. */
export function temAceleracao({ contexto, semRessalva, nome }) {
  return Boolean(contexto && semRessalva && !DE_PROGRAMA.test(nome ?? ""));
}

export function sondarAceleracao(documento = globalThis.document) {
  try {
    const abrir = (opcoes) => {
      const canvas = documento.createElement("canvas");
      return canvas.getContext("webgl2", opcoes) || canvas.getContext("webgl", opcoes);
    };
    const rapido = abrir({ failIfMajorPerformanceCaveat: true });
    const gl = rapido || abrir({});
    if (!gl) return { contexto: false, semRessalva: false, nome: null };
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const nome = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return { contexto: true, semRessalva: Boolean(rapido), nome };
  } catch {
    return { contexto: false, semRessalva: false, nome: null };
  }
}

let contextoPerdido = false;
/** Só para os asserts. */
export const esquecerPerda = () => { contextoPerdido = false; };

/**
 * `{ nome, aviso, economico }`. `economico` é o aparelho sem aceleração: o desenhista baixa a resolução.
 * Manual sem aceleração, mas com WebGL em CPU, respeita a escolha. Sem WebGL nenhum, cai com aviso.
 */
export function escolherDesenhista(preferencia, sonda, perdeu = contextoPerdido) {
  const economico = !temAceleracao(sonda);
  if (preferencia === "canvas2d") return { nome: "canvas2d", aviso: null, economico };
  if (perdeu) return { nome: "canvas2d", aviso: AVISO_SEM_ACELERACAO, economico };
  if (preferencia === "pixijs") {
    return sonda.contexto
      ? { nome: "pixijs", aviso: null, economico }
      : { nome: "canvas2d", aviso: AVISO_SEM_ACELERACAO, economico };
  }
  return { nome: economico ? "canvas2d" : "pixijs", aviso: null, economico };
}

const METODOS_COM_DADO = ["desenharCena", "desenharTokens", "desenharVisao", "desenharInterface"];

/**
 * Um Desenhista de C-21 que troca de implementação por baixo. Guarda o último pedido de cada método (também
 * antes de montar) e os refaz no desenhista que entrar. `carregar` é `{ canvas2d, pixijs }`, cada um uma
 * função que devolve a Promise da fábrica. A `camera` é uma só e atravessa as trocas. `sonda` é o resultado
 * de `sondarAceleracao` ou a função que o dá: só é lida ao montar. Criar não toca em nada, e montar de
 * novo depois de desmontar funciona.
 */
export function criarDesenhistaComQueda({ preferencia, sonda, carregar, camera, aoTrocar }) {
  const ultimo = {};
  let escolha = null;
  let geracao = 0; // cada montar e desmontar abre uma: o que estava a caminho desiste
  let atual = null; // { desenhista, caixa }
  let elemento = null;
  let opcoes = null;
  let aviso = null;

  function soltar() {
    if (!atual) return;
    atual.desenhista.desmontar();
    atual.caixa.remove();
    atual = null;
  }

  async function usar(nome) {
    const minha = geracao;
    const criar = await carregar[nome]();
    if (minha !== geracao) return false;
    // Cada desenhista ganha a própria caixa: o que sai não leva o canvas do que entra.
    const caixa = elemento.ownerDocument.createElement("div");
    caixa.style.cssText = "position:absolute;inset:0;overflow:hidden";
    elemento.appendChild(caixa);
    const desenhista = criar();
    try {
      await desenhista.montar(caixa, { ...opcoes, camera, economico: escolha.economico });
    } catch (erro) {
      try { desenhista.desmontar(); } catch { /* montou pela metade */ }
      caixa.remove();
      throw erro;
    }
    if (minha !== geracao) {
      desenhista.desmontar();
      caixa.remove();
      return false;
    }
    atual = { desenhista, caixa };
    for (const metodo of METODOS_COM_DADO) if (ultimo[metodo]) desenhista[metodo](ultimo[metodo]);
    if (desenhista.nome === "pixijs") desenhista.aoPerder = () => void cair();
    return true;
  }

  async function cair() {
    if (atual?.desenhista.nome !== "pixijs") return;
    contextoPerdido = true;
    soltar();
    aviso = AVISO_SEM_ACELERACAO;
    if (await usar("canvas2d")) aoTrocar?.("canvas2d", aviso);
  }

  const repassar = (metodo) => (dado) => {
    ultimo[metodo] = dado;
    atual?.desenhista[metodo](dado);
  };

  return {
    async montar(alvo, extra) {
      elemento = alvo;
      opcoes = extra;
      geracao++;
      escolha = escolherDesenhista(preferencia, typeof sonda === "function" ? sonda() : sonda);
      aviso = escolha.aviso;
      try {
        await usar(escolha.nome);
      } catch (erro) {
        if (escolha.nome === "canvas2d") throw erro;
        aviso = AVISO_SEM_ACELERACAO;
        await usar("canvas2d");
      }
    },
    desenharCena: repassar("desenharCena"),
    desenharTokens: repassar("desenharTokens"),
    desenharVisao: repassar("desenharVisao"),
    desenharInterface: repassar("desenharInterface"),
    camera,
    medir: () => atual?.desenhista.medir() ?? { quadrosPorSegundo: null, memoriaMb: null },
    desmontar() {
      geracao++;
      soltar();
    },
    get nome() {
      return atual?.desenhista.nome ?? null;
    },
    get aviso() {
      return aviso;
    },
    get relogio() {
      return atual?.desenhista.relogio ?? null;
    },
    /** Fora do contrato: o teste da queda derruba o contexto de propósito. */
    perderContexto: () => atual?.desenhista.perderContexto?.(),
  };
}

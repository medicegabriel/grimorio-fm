/* T-08: a escolha do desenhista (decisão D-07 de 2026-12-08). Automático usa PixiJS com aceleração
   gráfica e Canvas 2D sem ela, a escolha manual vale nas configurações avançadas, e o contexto WebGL
   perdido cai para o Canvas 2D sem perder a mesa. A preferência é do aparelho, não da mesa. */

export const PREFERENCIAS = Object.freeze(["automatico", "canvas2d", "pixijs"]);
export const AVISO_SEM_ACELERACAO = "Aceleração Gráfica Indisponível";

const DE_PROGRAMA = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Com aceleração: há contexto WebGL sem ressalva de desempenho e o nome não é de um desenho em CPU. */
export function temAceleracao({ contexto, semRessalva, nome }) {
  return Boolean(contexto && semRessalva && !DE_PROGRAMA.test(nome ?? ""));
}

export function sondarAceleracao(documento = globalThis.document) {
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
}

/** Manual sem aceleração, mas com WebGL em CPU, respeita a escolha. Sem WebGL nenhum, cai com aviso. */
export function escolherDesenhista(preferencia, sonda) {
  if (preferencia === "canvas2d") return { nome: "canvas2d", aviso: null };
  if (preferencia === "pixijs") {
    return sonda.contexto ? { nome: "pixijs", aviso: null } : { nome: "canvas2d", aviso: AVISO_SEM_ACELERACAO };
  }
  return { nome: temAceleracao(sonda) ? "pixijs" : "canvas2d", aviso: null };
}

/**
 * Um Desenhista de C-21 que troca de implementação por baixo. Guarda o último pedido de cada método,
 * e refaz tudo no Canvas 2D quando o PixiJS não monta ou perde o contexto.
 */
export function criarDesenhistaComQueda({ preferencia, sonda, carregar, aoTrocar }) {
  const escolha = escolherDesenhista(preferencia, sonda);
  const ultimo = {};
  let atual = null;
  let elemento = null;
  let opcoes = null;
  let aviso = escolha.aviso;

  async function usar(nome) {
    const novo = (await carregar[nome]())();
    await novo.montar(elemento, opcoes);
    return novo;
  }

  async function cair() {
    const { x, y, z, seguindo } = atual.camera.estado;
    atual.desmontar();
    atual = await usar("canvas2d");
    aviso = AVISO_SEM_ACELERACAO;
    for (const metodo of ["desenharCena", "desenharTokens", "desenharVisao", "desenharInterface"]) {
      if (ultimo[metodo]) atual[metodo](ultimo[metodo]);
    }
    atual.camera.centrar(x, y);
    atual.camera.zoom(z / atual.camera.estado.z);
    atual.camera.seguir(seguindo);
    aoTrocar?.(atual.nome, aviso);
  }

  const repassar = (metodo) => (dado) => {
    ultimo[metodo] = dado;
    atual?.[metodo](dado);
  };

  return {
    async montar(alvo, extra) {
      elemento = alvo;
      opcoes = extra;
      try {
        atual = await usar(escolha.nome);
      } catch (erro) {
        if (escolha.nome === "canvas2d") throw erro;
        atual = await usar("canvas2d");
        aviso = AVISO_SEM_ACELERACAO;
      }
      if (atual.nome === "pixijs") atual.aoPerder = () => void cair();
    },
    desenharCena: repassar("desenharCena"),
    desenharTokens: repassar("desenharTokens"),
    desenharVisao: repassar("desenharVisao"),
    desenharInterface: repassar("desenharInterface"),
    camera: {
      get estado() {
        return atual.camera.estado;
      },
      centrar: (x, y) => atual.camera.centrar(x, y),
      zoom: (fator) => atual.camera.zoom(fator),
      seguir: (id) => atual.camera.seguir(id),
    },
    medir: () => atual.medir(),
    desmontar() {
      atual?.desmontar();
      atual = null;
    },
    get nome() {
      return atual?.nome ?? escolha.nome;
    },
    get aviso() {
      return aviso;
    },
    get relogio() {
      return atual.relogio;
    },
    perderContexto: () => atual?.perderContexto?.(),
  };
}

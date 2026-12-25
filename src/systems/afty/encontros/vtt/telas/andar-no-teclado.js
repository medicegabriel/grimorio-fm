/* VTT dos Encontros, ANDAR PELO TECLADO: setinhas e WASD movem o token selecionado, uma casa por vez (autor, 2026-12-25).

   FOLHA, zero imports. É o arrasto feito pela tecla: enquanto ela está apertada o token anda só na prévia, com a régua, e
   soltar grava o trecho UMA vez, pelo mesmo caminho do mouse. Segurar a tecla é uma gravação e um Desfazer, e não um por casa.

   O trecho é reto. Outra direção grava o que andou e começa outro. O trecho seguinte espera a posição nova do token chegar
   (na Sala, a resposta do banco), e as teclas apertadas nesse meio tempo ficam na fila. A casa que a régua recusa (parede, porta)
   para o trecho. Se era a primeira, o pedido sai mesmo assim, e o aviso é o do arrasto.

   `ler()` devolve o estado do momento:
   { token (o selecionado que a pessoa pode mover) ou null, ocupado, celula, encaixar(ponto, token), regua(token, ponto),
     mostrar(token, ponto, regua), limpar(), mover(token, ponto) }. A régua com `para` é a da casa em que não se entra. */

export const ESPERA_PARA_REPETIR_MS = 260;
export const RITMO_MS = 130;
const FILA_MAXIMA = 8;

const DIRECAO_DA_LETRA = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }; // o lugar da tecla, e não a letra
const DIRECAO_DA_SETA = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** `[x, y]` da tecla, ou null. Com Ctrl, Alt ou Meta a tecla é do navegador. */
export function direcaoDaTecla(e) {
  if (e.ctrlKey || e.altKey || e.metaKey) return null;
  return DIRECAO_DA_SETA[e.key] ?? DIRECAO_DA_LETRA[e.code] ?? null;
}

const igual = (a, b) => a[0] === b[0] && a[1] === b[1];

export function criarAndarNoTeclado(ler, { esperar = setTimeout, parar = clearTimeout } = {}) {
  let trecho = null; // { token, direcao, ponto, andou }
  let fila = [];
  let segurada = null; // { tecla, direcao }
  let relogio = null;
  let aguardando = false; // o trecho gravado ainda não voltou na lista de tokens

  const pararRelogio = () => {
    parar(relogio);
    relogio = null;
  };

  function passo() {
    const s = ler();
    const { token, direcao, ponto } = trecho;
    const alvo = { x: ponto.x + direcao[0] * s.celula, y: ponto.y + direcao[1] * s.celula };
    const destino = s.encaixar(alvo, token);
    const regua = s.regua(token, destino);
    if (regua?.para) {
      if (!trecho.andou) {
        trecho = null;
        aguardando = true;
        s.mover(token, destino);
      }
      return false;
    }
    trecho.ponto = destino;
    trecho.andou = true;
    s.mostrar(token, destino, regua);
    return true;
  }

  function gravar() {
    pararRelogio();
    if (!trecho) return;
    const { token, ponto, andou } = trecho;
    trecho = null;
    const s = ler();
    if (andou) {
      aguardando = true;
      s.mover(token, ponto);
    }
    s.limpar();
  }

  function repetir(ms) {
    relogio = esperar(() => {
      if (trecho && segurada && igual(segurada.direcao, trecho.direcao) && passo()) repetir(RITMO_MS);
    }, ms);
  }

  function continuar() {
    if (trecho || aguardando || !fila.length) return;
    const s = ler();
    if (s.ocupado) return;
    if (!s.token) {
      fila = [];
      return;
    }
    const direcao = fila.shift();
    trecho = { token: s.token, direcao, ponto: { x: s.token.x, y: s.token.y }, andou: false };
    let andando = passo();
    while (andando && fila.length && igual(fila[0], direcao)) {
      fila.shift();
      andando = passo();
    }
    if (!andando) fila = []; // bateu: o resto das teclas não vale mais
    if (!trecho) return;
    if (!fila.length && segurada && igual(segurada.direcao, direcao)) repetir(ESPERA_PARA_REPETIR_MS);
    else gravar();
  }

  return {
    /** A tecla desceu. Devolve true se havia token para andar. */
    apertar(tecla, direcao, repetida = false) {
      const s = ler();
      if (!s.token && !s.ocupado && !trecho && !aguardando) return false;
      if (repetida) return true; // o ritmo é o daqui, e não o do teclado
      segurada = { tecla, direcao };
      if (trecho) gravar();
      if (fila.length < FILA_MAXIMA) fila.push(direcao);
      continuar();
      return true;
    },
    soltar(tecla) {
      if (segurada?.tecla !== tecla) return;
      segurada = null;
      gravar();
    },
    /** Perdeu o foco ou o mouse entrou: o que andou fica gravado. */
    largar() {
      segurada = null;
      fila = [];
      gravar();
    },
    /** A lista de tokens de depois da gravação chegou. */
    chegou() {
      aguardando = false;
      continuar();
    },
    get andando() { return trecho !== null; },
    desmontar() {
      pararRelogio();
      trecho = null;
      fila = [];
    },
  };
}

/* VTT dos Encontros, ANDAR PELO TECLADO: setinhas e WASD movem o token selecionado, uma casa por vez (autor, 2026-12-25).

   FOLHA, zero imports. É o arrasto feito pela tecla: enquanto ela está apertada o token anda só na prévia, com a régua, e
   soltar grava o trecho UMA vez, pelo mesmo caminho do mouse. Segurar a tecla é uma gravação e um Desfazer, e não um por casa.

   O trecho é reto. Outra direção grava o que andou e começa outro. O trecho seguinte espera a posição nova do token chegar
   (na Sala, a resposta do banco), e as teclas apertadas nesse meio tempo ficam na fila. A casa que a régua recusa (parede, porta)
   para o trecho. Se era a primeira, o pedido sai mesmo assim, e o aviso é o do arrasto.

   POR QUE NÃO GRAVA A CADA CASA: cada gravação muda a visão e reenvia pedaços do mapa, e a conta do Mestre tem 5.000 envios por
   dia (2026-12-25). O que não foi gravado é só desenho desta tela. Se o token sai do lugar por outro caminho, muda de piso ou deixa
   de ser de quem anda (a vez passou), o trecho é largado e ele aparece onde está de verdade (`conferir`).

   `ler()` devolve o estado do momento:
   { token (o selecionado que a pessoa pode mover) ou null, vez (o id do token na vez), ocupado, celula, dentro(ponto) do mapa, encaixar(ponto, token), regua(token, ponto),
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

  /* O token do trecho ainda está onde ele começou, ainda é de quem anda, e a vez dele não acabou no meio. */
  const vale = (s) => s.token?.id === trecho.token.id && s.token.x === trecho.token.x && s.token.y === trecho.token.y
    && s.token.piso === trecho.token.piso && (trecho.vez !== trecho.token.id || s.vez === trecho.vez);

  function abandonar(s) {
    pararRelogio();
    trecho = null;
    fila = [];
    segurada = null;
    s.limpar();
  }

  function passo() {
    const s = ler();
    const { token, direcao, ponto } = trecho;
    const alvo = { x: ponto.x + direcao[0] * s.celula, y: ponto.y + direcao[1] * s.celula };
    const destino = s.encaixar(alvo, token);
    if (!s.dentro(destino) && s.dentro(ponto)) return false; // a borda do mapa, em silêncio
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
    const s = ler();
    if (!vale(s)) {
      abandonar(s);
      return;
    }
    const { token, ponto, andou } = trecho;
    trecho = null;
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
    trecho = { token: s.token, vez: s.vez, direcao, ponto: { x: s.token.x, y: s.token.y }, andou: false };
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
    /** A lista de tokens, o piso ou a vez mudou no meio do trecho. */
    conferir() {
      if (!trecho) return;
      const s = ler();
      if (!vale(s)) abandonar(s);
    },
    get andando() { return trecho !== null; },
    desmontar() {
      pararRelogio();
      trecho = null;
      fila = [];
    },
  };
}

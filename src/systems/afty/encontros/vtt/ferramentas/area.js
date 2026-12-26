/* VTT dos Encontros, a ferramenta ÁREA: Cone, Linha, Esfera, Cilindro e Quadrado no mapa. Tarefa T-15, 2026-12-09.
   Mira nova: autor, 2026-12-25. Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 e DR-02 a DR-05. A conta mora em `gabaritos.js`.

   Uma área por vez, com três momentos:
     parada     o mouse mostra o que vai acontecer: a origem do Cone e da Linha, ou a própria forma nos outros tipos
     mirando    Cone e Linha giram em volta da origem, com o eixo no cursor. O próximo clique confirma
     colocada   fica selecionada, com o contorno claro dos desenhos. Arrastar por dentro move, arrastar a alça da ponta gira,
                Delete e o botão Apagar tiram, e apertar fora começa outra
   Apertar, arrastar e soltar faz tudo num gesto só, e é o jeito do dedo. O tamanho é sempre o das opções: a mira só escolhe a
   direção ou o lugar. Shift trava o ângulo em passos de 15 graus.

   A ORIGEM do Cone e da Linha é o token selecionado quando a ferramenta liga, com o tamanho dele, e a mira já começa. Sem
   token, é o token ou a casa do primeiro clique. Marcar a área pode selecionar os alvos (`aoMarcarArea`), e essa seleção não
   troca a origem: quem conjura continua sendo quem era.

   A colocada vai para o estado (`resultadoDaArea`) e para `contexto.aoMarcarArea`, de onde T-39 escolhe os alvos, ao confirmar e
   ao soltar um ajuste, nunca na prévia. As casas são pintadas na camada Áreas, por baixo dos tokens, e o contorno por cima de
   tudo, para a mira aparecer no escuro. O gabarito nunca grava nada na cena, e some ao trocar de ferramenta. Na Sala a MIRA segue
   ao vivo para quem pode ver a área inteira (`transmitir.js`), e a colocada é só desta tela. */

import { Radius } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { textoMetros } from "../grade.js";
import { celulaDaApi, COR_DA_PREVIA, emMundo, pisoDaApi } from "./comum.js";
import { estadoDasFerramentas } from "./estado.js";
import {
  avisoDaGrade, celulasDoGabarito, faixasDasCelulas, formaEmPx, ladoDoQuadrado, origemDoPonto, TIPO_GABARITO,
} from "./gabaritos.js";
import { alca, alcanceDoClique, comBase, contornoClaro, etiqueta, lugarDaEtiqueta } from "./marcas.js";
import { criarTransmissao } from "./transmitir.js";

const COM_MIRA = new Set([TIPO_GABARITO.CONE, TIPO_GABARITO.LINHA]);
const TETO_DE_FAIXAS = 400;
const ARRASTO_MINIMO_PX = 6;
const PASSO_DO_ANGULO = Math.PI / 12;

/** As formas da área: as faixas de quadrados pintadas e o contorno, tracejado na mira e claro na `colocada`. */
export function formasDaArea(resultado, colocada = false) {
  if (!resultado?.ok) return [];
  const { celulaPx: t, deslocX: dx, deslocY: dy } = resultado;
  const faixas = faixasDasCelulas(resultado.celulas);
  const lista = [];
  if (faixas.length <= TETO_DE_FAIXAS) {
    for (const f of faixas) {
      lista.push({
        tipo: "retangulo",
        pontos: [[dx + f.c * t, dy + f.l * t], [dx + (f.c + f.n) * t, dy + (f.l + 1) * t]],
        cor: COR_DA_PREVIA, preenchimento: 0.3, largura: 0, tracejado: false, camada: "areas",
      });
    }
  }
  const contorno = formaEmPx(resultado);
  if (!contorno) return lista;
  if (faixas.length > TETO_DE_FAIXAS) lista.push({ ...contorno, cor: COR_DA_PREVIA, preenchimento: 0.2, largura: 0, camada: "areas" });
  return [...lista, ...(colocada ? contornoClaro(contorno) : comBase(contorno, COR_DA_PREVIA, { largura: 2.5, tracejado: true }))];
}

/** O que o estado e T-39 guardam do gabarito fixado. */
export function resumoDaArea(entrada, resultado) {
  return {
    tipo: entrada.tipo,
    tamanhoM: entrada.tamanhoM,
    alturaM: entrada.tipo === TIPO_GABARITO.CILINDRO ? entrada.alturaM : null,
    celulas: resultado.celulas,
    aviso: resultado.aviso,
    manual: resultado.manual,
  };
}

const meio = ([x0, y0], [x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];

/** O meio da ponta do Cone e da Linha, em px da cena: é onde fica a alça que gira. */
export const pontaDaArea = (forma) => (forma?.tipo === "poligono" && forma.pontos.length >= 3 ? meio(forma.pontos[1], forma.pontos[2]) : null);

/** Onde fica a etiqueta sem cursor por perto: a ponta do Cone e da Linha, ou o alto da forma. */
export function pontoDoRotulo(forma) {
  const [c, b] = forma.pontos;
  return pontaDaArea(forma) ?? (forma.tipo === "circulo" ? [c[0], c[1] - Math.hypot(b[0] - c[0], b[1] - c[1])] : meio(c, b));
}

/** O cursor levado ao passo de ângulo mais perto, à mesma distância do centro. */
export function travarAngulo(centro, ponto) {
  const [dx, dy] = [ponto.x - centro.x, ponto.y - centro.y];
  const angulo = Math.round(Math.atan2(dy, dx) / PASSO_DO_ANGULO) * PASSO_DO_ANGULO;
  const d = Math.hypot(dx, dy);
  return { x: centro.x + Math.cos(angulo) * d, y: centro.y + Math.sin(angulo) * d };
}

export const FERRAMENTA_AREA = registrarFerramenta({
  id: "area",
  rotulo: "Área",
  icone: Radius,
  ordem: 20,
  papeis: ["mestre", "jogador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    let fase = "parada";
    let origem = null; // o espaço de origem, `{ c, l, lado }`
    let ate = null; // para onde o Cone e a Linha apontam
    let gesto = null; // com o botão apertado: { tipo, de, tela, origem, ate, andou }
    let visto = null; // o último evento do mouse, para a prévia e a etiqueta
    let selecaoVista = null;
    let pisoVisto = pisoDaApi(api);
    let ancora = null; // o id do token de origem
    let usandoAncora = true;

    const opcoes = () => estado.ler().area;
    let opcoesVistas = opcoes();
    const comMira = () => COM_MIRA.has(opcoes().tipo);
    const grade = () => api.cena?.grade;
    const tokenDe = (id) => (api.tokens ?? []).find((t) => t.id === id) ?? null;
    const daAncora = () => (usandoAncora && ancora ? tokenDe(ancora) : null);
    const origemDoToken = (t) => origemDoPonto(t.x, t.y, grade(), Number.isInteger(t.lado) && t.lado > 0 ? t.lado : 1);
    /** O Quadrado é a própria origem: ele encaixa pelo lado dele. */
    const ladoLivre = () => (opcoes().tipo === TIPO_GABARITO.QUADRADO ? ladoDoQuadrado(opcoes().tamanhoM, grade()) : opcoes().lado);
    const origemEm = (x, y) => origemDoPonto(x, y, grade(), ladoLivre());
    const centroDe = (o) => {
      const { celulaPx: t, deslocX = 0, deslocY = 0 } = grade();
      return { x: deslocX + (o.c + o.lado / 2) * t, y: deslocY + (o.l + o.lado / 2) * t };
    };

    const publicar = (parcial = {}) => {
      const t = ancora ? tokenDe(ancora) : null;
      estado.mudar({ marcados: fase === "colocada" ? 1 : 0, origem: t && comMira() ? { nome: t.nome ?? "Token", usando: usandoAncora } : null, ...parcial });
    };

    /* ---- a conta e a prévia ---- */

    const calcular = (de = origem) => {
      const entrada = { ...opcoes(), origem: de, ate };
      return { entrada, resultado: celulasDoGabarito({ tipo: entrada.tipo, origem: de, ate, tamanhoM: entrada.tamanhoM }, grade()) };
    };
    const comMedida = (resultado) => {
      const forma = formaEmPx(resultado);
      if (!forma) return [];
      const texto = textoMetros(opcoes().tamanhoM);
      if (visto && (gesto || fase !== "colocada")) {
        return [etiqueta([visto.mundo.x, visto.mundo.y], texto, lugarDaEtiqueta(visto.tela, api.camera?.tamanho?.(), visto.toque))];
      }
      return [etiqueta(pontoDoRotulo(forma), texto, { dx: 0, dy: -24, alinha: "centro" })];
    };
    const transmissao = criarTransmissao(api);
    /* A direção vai como a ponta da própria área: o lugar exato do cursor, que pode estar onde os outros não veem, fica aqui. */
    const aoVivo = (de, resultado) => {
      if (!resultado?.ok) return transmissao.fim();
      const { tipo, tamanhoM } = opcoes();
      const ponta = comMira() ? pontaDaArea(formaEmPx(resultado)) : null;
      return transmissao.por({ tipo: "area", forma: tipo, tamanhoM, origem: de, ate: ponta && { x: ponta[0], y: ponta[1] } });
    };
    const apagar = () => { transmissao.fim(); api.desenhar([]); };
    function pintar() {
      if (avisoDaGrade(grade())) return apagar();
      if (fase === "colocada") {
        const { resultado } = calcular();
        const ponta = comMira() ? pontaDaArea(formaEmPx(resultado)) : null;
        aoVivo(origem, gesto?.andou ? resultado : null); // parada, é só desta tela
        return api.desenhar([...formasDaArea(resultado, true), ...(ponta ? alca(ponta) : []), ...comMedida(resultado)]);
      }
      if (fase === "parada") {
        if (!visto || visto.toque) return apagar();
        if (!comMira()) {
          const de = origemEm(visto.mundo.x, visto.mundo.y);
          const { resultado } = calcular(de);
          aoVivo(de, resultado);
          return api.desenhar([...formasDaArea(resultado), ...comMedida(resultado)]);
        }
      }
      const de = origem ?? origemDoEvento(visto);
      if (ate || !comMira()) {
        const { resultado } = calcular(de);
        aoVivo(de, resultado);
        if (resultado.ok) return api.desenhar([...formasDaArea(resultado), ...comMedida(resultado)]);
      } else transmissao.fim();
      // Ainda sem direção: só o espaço de onde ela sai.
      const { x, y } = centroDe(de);
      const m = (de.lado * celulaDaApi(api)) / 2;
      return api.desenhar(comBase({ tipo: "retangulo", pontos: [[x - m, y - m], [x + m, y + m]] }, COR_DA_PREVIA, { largura: 2.5 }));
    }

    /* ---- os momentos ---- */

    const origemDoEvento = (e) => {
      const t = e.tokenId ? tokenDe(e.tokenId) : null;
      return t ? origemDoToken(t) : origemEm(e.mundo.x, e.mundo.y);
    };
    /** Volta ao começo. Com o token de origem, o Cone e a Linha já ficam na mira. */
    function recomecar() {
      const t = comMira() ? daAncora() : null;
      fase = t ? "mirando" : "parada";
      origem = t ? origemDoToken(t) : null;
      ate = null;
      gesto = null;
      publicar({ resultadoDaArea: null });
    }
    function limpar() {
      recomecar();
      visto = null; // a prévia só volta quando o mouse andar
      apagar();
    }
    const mirar = (e) => {
      ate = e.shift ? travarAngulo(centroDe(origem), e.mundo) : { x: e.mundo.x, y: e.mundo.y };
    };

    function fixar(avisar = true, somar = false) {
      const { entrada, resultado } = calcular();
      if (!resultado.ok) {
        fase = origem && comMira() ? "mirando" : "parada";
        publicar({ resultadoDaArea: null, aviso: resultado.aviso });
        pintar();
        return;
      }
      fase = "colocada";
      const resumo = resumoDaArea(entrada, resultado);
      publicar({ resultadoDaArea: resumo, aviso: null });
      pintar();
      if (avisar) api.contexto?.aoMarcarArea?.(resumo, { somar });
    }

    /* Mudar o tipo ou o tamanho nas opções refaz a área que está no mapa, no mesmo lugar. */
    function mudouNasOpcoes() {
      const antes = opcoesVistas;
      opcoesVistas = opcoes();
      const presa = fase !== "parada" && daAncora() && comMira();
      if (origem && !presa && !avisoDaGrade(grade())) {
        const c = centroDe(origem);
        if (antes.lado !== opcoes().lado || antes.tipo !== opcoes().tipo || opcoes().tipo === TIPO_GABARITO.QUADRADO) origem = origemEm(c.x, c.y);
      }
      if (fase === "colocada" && (!comMira() || ate)) fixar(false);
      else if (antes.tipo !== opcoes().tipo) limpar();
      else pintar();
    }

    /* O token de origem é o único selecionado. A seleção que chega com a área colocada é a dos alvos dela, e não conta. */
    function lerSelecao() {
      const selecao = api.selecao ?? [];
      const chave = selecao.join("\n");
      if (chave === selecaoVista) return false;
      selecaoVista = chave;
      if (fase === "colocada" || gesto) return false;
      ancora = selecao.length === 1 ? selecao[0] : null;
      usandoAncora = true;
      return true;
    }

    const pararDeAtender = estado.atender((pedido, valor) => {
      if (pedido === "apagar") limpar();
      if (pedido === "origem") {
        usandoAncora = valor === "token";
        limpar();
      }
      api.focar?.();
    });
    const pararDeOuvir = estado.assinar(() => {
      if (JSON.stringify(opcoes()) !== JSON.stringify(opcoesVistas)) mudouNasOpcoes();
    });

    estado.mudar({ ativa: "area", aviso: avisoDaGrade(grade()) });
    lerSelecao();
    if (!avisoDaGrade(grade())) recomecar();

    /* Onde o aperto cai na área colocada: na alça da ponta, dentro dela, ou fora. */
    function parteNoPonto(e) {
      const { resultado } = calcular();
      const forma = formaEmPx(resultado);
      const ponta = comMira() ? pontaDaArea(forma) : null;
      if (ponta && Math.hypot(e.mundo.x - ponta[0], e.mundo.y - ponta[1]) <= emMundo(api, alcanceDoClique(e.toque))) return "girar";
      const o = origemDoPonto(e.mundo.x, e.mundo.y, grade(), 1);
      return resultado.celulas?.some((q) => q.c === o.c && q.l === o.l) ? "mover" : null;
    }

    /* Uma pinça no meio desfaz só o gesto: a área colocada volta ao lugar dela. */
    function cancelar() {
      if (!gesto) return;
      const { tipo, origem: o, ate: a } = gesto;
      gesto = null;
      if (tipo === "mover" || tipo === "girar") {
        origem = o;
        ate = a;
        pintar();
      } else limpar();
    }

    return {
      aoApertar(e) {
        const aviso = avisoDaGrade(grade());
        estado.mudar({ aviso });
        if (aviso) return true;
        visto = e;
        const comeca = (tipo) => { gesto = { tipo, de: e.mundo, tela: e.tela, origem, ate, andou: false }; };
        if (fase === "colocada") {
          const parte = parteNoPonto(e);
          if (parte) {
            comeca(parte);
            return true;
          }
          recomecar();
        }
        if (!comMira()) {
          origem = origemEm(e.mundo.x, e.mundo.y);
          comeca("por");
        } else if (fase === "mirando") {
          comeca("mirar");
          mirar(e);
        } else {
          origem = origemDoEvento(e);
          comeca("origem");
        }
        fase = "mirando";
        pintar();
        return true;
      },
      aoMover(e) {
        if (avisoDaGrade(grade())) return;
        visto = e;
        if (!gesto) {
          if (fase === "colocada") return;
          if (fase === "mirando") mirar(e);
          pintar();
          return;
        }
        gesto.andou ||= Math.hypot(e.tela.x - gesto.tela.x, e.tela.y - gesto.tela.y) >= ARRASTO_MINIMO_PX;
        if (gesto.tipo === "por") origem = origemEm(e.mundo.x, e.mundo.y);
        else if (gesto.tipo === "mirar" || gesto.andou) {
          if (gesto.tipo === "mover") {
            const t = celulaDaApi(api);
            const [dc, dl] = [Math.round((e.mundo.x - gesto.de.x) / t), Math.round((e.mundo.y - gesto.de.y) / t)];
            origem = { ...gesto.origem, c: gesto.origem.c + dc, l: gesto.origem.l + dl };
            ate = gesto.ate && { x: gesto.ate.x + dc * t, y: gesto.ate.y + dl * t };
          } else mirar(e);
        }
        pintar();
      },
      aoSoltar(e) {
        if (!gesto) return;
        const { tipo, andou } = gesto;
        gesto = null;
        // Shift trava o ângulo do Cone e da Linha. Nos outros tipos ele soma os alvos, como Ctrl faz em todos.
        const somar = Boolean(e?.ctrl || (e?.shift && !comMira()));
        if (tipo === "por" || tipo === "mirar" || andou) fixar(true, somar);
        else pintar(); // o clique que escolheu a origem espera o que confirma, e o clique parado na colocada não muda nada
      },
      aoSair() {
        visto = null;
        if (gesto || fase === "colocada") return;
        ate = null;
        apagar();
      },
      aoCancelar: cancelar,
      aoMudar() {
        if (avisoDaGrade(grade())) return;
        if (pisoDaApi(api) !== pisoVisto) {
          pisoVisto = pisoDaApi(api);
          selecaoVista = null;
          fase = "parada";
          lerSelecao();
          limpar();
          return;
        }
        if (lerSelecao()) limpar();
        else if (fase !== "colocada" && !gesto && comMira() && usandoAncora && ancora) {
          // O token de origem andou, ou saiu do mapa.
          const t = daAncora();
          if (!t) limpar();
          else if (JSON.stringify(origemDoToken(t)) !== JSON.stringify(origem)) {
            recomecar();
            pintar();
          }
        }
      },
      aoTecla(ev) {
        if (ev.key === "Delete" || ev.key === "Backspace") {
          if (fase !== "colocada") return false;
          limpar();
          return true;
        }
        if (ev.key !== "Escape") return false;
        if (gesto) {
          cancelar();
          return true;
        }
        if (fase === "parada") return false;
        // Na mira a partir do token selecionado, o Esc o larga. A colocada só sai, e a mira volta quando o mouse andar.
        if (fase === "mirando" && daAncora()) usandoAncora = false;
        limpar();
        return true;
      },
      desmontar() {
        pararDeAtender();
        pararDeOuvir();
        transmissao.desmontar();
        estado.mudar({ ativa: null, resultadoDaArea: null, aviso: null, marcados: 0, origem: null });
      },
    };
  },
});

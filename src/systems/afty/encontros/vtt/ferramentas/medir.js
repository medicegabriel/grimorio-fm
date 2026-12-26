/* VTT dos Encontros, a ferramenta MEDIR: a régua com pontos de passagem. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.2 e 3.3 (R-20), DR-01. A conta é a de `grade.js` (T-12), no modo diagonal da mesa
   (`contexto.diagonal`, Chebyshev quando a tela não diz).

   Todos, inclusive o espectador. Apertar, arrastar e soltar (autor, 2026-12-25): a linha vai do centro do token ou da casa onde
   o gesto começou ao centro da casa do cursor, com o texto junto do cursor, e some ao soltar. Soltar com Shift guarda um ponto de
   passagem, e a régua segue o cursor até soltar sem ele. Esc apaga a régua. Nada vai para a cena, e na Sala ela segue ao vivo para
   quem pode ver o trecho (`transmitir.js`). Sem grade calibrada o texto não aparece, e o aviso diz por quê. */

import { Ruler } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { celulaDoPonto, celulaHexDoPonto, centroDaCelula, centroDaCelulaHex, medirPixels, textoMetros } from "../grade.js";
import { estadoDasFerramentas } from "./estado.js";
import { pisoDaApi } from "./comum.js";
import { lugarDaEtiqueta } from "./marcas.js";
import { criarTransmissao } from "./transmitir.js";

export const AVISO_SEM_REGUA = "Cena Sem Calibração";

/** O texto da régua para o caminho, ou null sem medida. */
export function textoDaRegua(pontos, grade, diagonal) {
  const m = medirPixels(pontos, grade, { diagonal });
  return m ? textoMetros(m.metros) : null;
}

/** O centro da casa onde o ponto caiu. A grade livre não tem casas, e fica com o próprio ponto. */
export function centroDaCasa(x, y, grade) {
  const hex = grade?.tipo === "hexColunas" || grade?.tipo === "hexLinhas";
  if (!hex && (grade?.tipo ?? "quadrada") !== "quadrada") return [x, y];
  const c = hex ? celulaHexDoPonto(x, y, grade) : celulaDoPonto(x, y, grade);
  if (!c) return [x, y];
  const p = hex ? centroDaCelulaHex(c.q, c.r, grade) : centroDaCelula(c.c, c.l, grade);
  return [p.x, p.y];
}

/** O centro de um token de lado par cai entre casas, e a conta sai da casa dele que fica do lado do destino. */
function saidaDaConta([x, y], para, grade) {
  if ((grade?.tipo ?? "quadrada") !== "quadrada") return [x, y];
  return [x + Math.sign(para[0] - x), y + Math.sign(para[1] - y)];
}

/** O texto da régua inteira, da partida ao último ponto. */
export const medidaDaRegua = (pontos, grade, diagonal) => textoDaRegua([saidaDaConta(pontos[0], pontos[1], grade), ...pontos.slice(1)], grade, diagonal);

export const FERRAMENTA_MEDIR = registrarFerramenta({
  id: "medir",
  rotulo: "Medir",
  icone: Ruler,
  ordem: 10,
  papeis: ["mestre", "jogador", "espectador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "medir", aviso: null });
    let fixos = []; // a partida e os pontos de passagem, em px da cena
    let visivel = false; // um toque parado não mostra nada
    const grade = () => api.cena?.grade;
    const transmissao = criarTransmissao(api);
    const lugar = () => `${api.cena?.id} ${pisoDaApi(api)}`;
    let onde = lugar();

    const limpar = () => {
      fixos = [];
      visivel = false;
      api.regua(null);
      transmissao.fim();
    };
    function mostrar(e) {
      const ponta = centroDaCasa(e.mundo.x, e.mundo.y, grade());
      const [de] = fixos;
      visivel ||= fixos.length > 1 || ponta[0] !== de[0] || ponta[1] !== de[1];
      if (!visivel) return;
      const pontos = [...fixos, ponta];
      api.regua({
        pontos, texto: medidaDaRegua(pontos, grade(), api.contexto?.diagonal) ?? undefined,
        pontas: true, rotulo: [e.mundo.x, e.mundo.y], lugar: lugarDaEtiqueta(e.tela, api.camera?.tamanho?.(), e.toque),
      });
      transmissao.por({ tipo: "regua", pontos });
    }

    return {
      aoApertar(e) {
        estado.mudar({ aviso: grade()?.celulaPx > 0 ? null : AVISO_SEM_REGUA });
        if (!fixos.length) {
          const t = e.tokenId ? (api.tokens ?? []).find((x) => x.id === e.tokenId) : null;
          fixos = [t ? [t.x, t.y] : centroDaCasa(e.mundo.x, e.mundo.y, grade())];
        }
        mostrar(e);
        return true;
      },
      aoMover(e) {
        if (fixos.length) mostrar(e);
      },
      aoSoltar(e) {
        if (!fixos.length) return;
        if (!e?.shift || !visivel) return limpar();
        const ponto = centroDaCasa(e.mundo.x, e.mundo.y, grade());
        const [x, y] = fixos.at(-1);
        if (ponto[0] !== x || ponto[1] !== y) fixos = [...fixos, ponto];
      },
      aoCancelar: limpar,
      aoMudar() {
        if (lugar() === onde) return;
        onde = lugar();
        limpar(); // os pontos são da cena e do piso de antes
      },
      aoTecla(ev) {
        if (ev.key !== "Escape" || !fixos.length) return false;
        limpar();
        return true;
      },
      desmontar() {
        limpar();
        transmissao.desmontar();
        estado.mudar({ ativa: null, aviso: null });
      },
    };
  },
});

/* VTT dos Encontros, a ferramenta DESENHAR: Traço, Forma (Linha, Retângulo, Círculo e Polígono), Texto e Apagar.
   Tarefa T-15, 2026-12-09. Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 e C-06.

   Todos menos o espectador. O Mestre escolhe a camada (Pública ou do Mestre) no painel Ferramentas, o jogador só
   desenha na pública, e só apaga o que ele mesmo desenhou. Tudo passa por `edicao.js` (os tetos e o normalizador de
   C-06) e vai para a cena por `editarCena` (comum.js). Teto estourado vira aviso no painel, nunca corte calado.

   Traço: apertar, arrastar, soltar. Linha, Retângulo e Círculo: apertar num ponto, soltar no outro. Polígono: cada toque
   põe um vértice, Enter ou um toque perto do primeiro fecha, Backspace tira o último, Esc cancela. Texto: um toque, com o
   texto escrito antes no painel. Apagar: um toque sobre o desenho.

   A prévia fica no mapa até a cena chegar com o desenho (ou até o próximo gesto), para o traço não piscar. */

import { Pencil } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { CAMADA_DESENHO, PUBLICO } from "../contrato-cena.js";
import {
  celulaDaApi, contaDaApi, editarCena, emMundo, larguraDoTraco, novoId, pisoDaApi, primeiroPiso,
} from "./comum.js";
import {
  AVISOS_EDICAO, desenhoNoPonto, montarDesenho, passoAdicionarDesenho, passoApagarDesenhos, podeApagarDesenho,
} from "./edicao.js";
import { estadoDasFerramentas } from "./estado.js";

const DISTANCIA_MINIMA_PX = 3; // entre dois pontos do traço, na tela
const FECHAR_PERTO_PX = 14; // toque perto do primeiro vértice fecha o polígono
const ARRASTO_MINIMO_PX = 4; // forma menor que isto é toque sem querer

export const FERRAMENTA_DESENHAR = registrarFerramenta({
  id: "desenhar",
  rotulo: "Desenhar",
  icone: Pencil,
  ordem: 30,
  papeis: ["mestre", "jogador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "desenhar", aviso: null });
    let pontos = []; // o desenho em curso, em px da cena
    let cursor = null;
    let apertado = false;
    let ultima = null; // a prévia do que acabou de gravar

    const opcoes = () => estado.ler().desenho;
    const camada = () => (api.papel === "mestre" && opcoes().camada === CAMADA_DESENHO.MESTRE ? CAMADA_DESENHO.MESTRE : CAMADA_DESENHO.PUBLICA);

    /** A forma da prévia, na linguagem de `primitivas.js`. */
    const formaDaPrevia = (forma, lista, cor, texto = "") => {
      const base = { cor, preenchimento: 0, largura: larguraDoTraco(api), tracejado: false };
      if (forma === "texto") return { ...base, tipo: "texto", pontos: lista.slice(0, 1), texto, tamanho: celulaDaApi(api) * 0.35, largura: 0 };
      if (forma === "traco" || forma === "linha" || forma === "poligono") return { ...base, tipo: "linha", pontos: lista };
      return { ...base, tipo: forma, pontos: lista };
    };
    const pintar = () => {
      const o = opcoes();
      const forma = [];
      if (pontos.length) {
        const lista = o.forma === "poligono" && cursor ? [...pontos, cursor] : pontos;
        if (lista.length >= (o.forma === "texto" ? 1 : 2)) forma.push(formaDaPrevia(o.forma, lista, o.cor, o.texto));
        // Todo vértice do polígono aparece, e o primeiro maior, que é onde se fecha.
        if (o.forma === "poligono") {
          pontos.forEach((p, i) => forma.push({
            tipo: "circulo", pontos: [p, [p[0] + (i === 0 ? 6 : 3), p[1]]], cor: o.cor, preenchimento: 0.6, largura: 0, larguraNaTela: true,
          }));
        }
      }
      api.desenhar(ultima ? [...forma, ultima] : forma);
    };
    const recomecar = () => {
      pontos = [];
      cursor = null;
      apertado = false;
    };

    function gravar(forma, lista) {
      const o = opcoes();
      const r = montarDesenho({
        id: novoId("d-"), autor: contaDaApi(api), camada: camada(), forma, cor: o.cor, pontos: lista,
        publico: PUBLICO.TODOS, piso: pisoDaApi(api), texto: o.texto,
      });
      if (!r.ok) {
        estado.mudar({ aviso: r.aviso });
        return false;
      }
      const g = editarCena(api, passoAdicionarDesenho(r.desenho));
      if (!g.ok) {
        estado.mudar({ aviso: g.erro ?? AVISOS_EDICAO.DESENHO_INVALIDO });
        return false;
      }
      estado.mudar({ aviso: null });
      ultima = formaDaPrevia(forma, r.desenho.pontos, r.desenho.cor, r.desenho.texto ?? "");
      return true;
    }

    function apagarNo(ponto) {
      const conta = contaDaApi(api);
      const alvo = desenhoNoPonto(api.cena?.desenhos, ponto.x, ponto.y, {
        tolerancia: emMundo(api, 12), celula: celulaDaApi(api), piso: pisoDaApi(api), primeiroPiso: primeiroPiso(api.cena),
        pode: (d) => podeApagarDesenho(d, { papel: api.papel, conta }),
      });
      if (!alvo) return;
      const g = editarCena(api, passoApagarDesenhos([alvo.id]));
      estado.mudar({ aviso: g.ok ? null : g.erro ?? AVISOS_EDICAO.SEM_PERMISSAO });
    }

    function fecharPoligono() {
      const lista = pontos;
      recomecar();
      if (lista.length >= 3) gravar("poligono", lista);
      pintar();
    }

    return {
      aoApertar(e) {
        ultima = null;
        const o = opcoes();
        const p = [e.mundo.x, e.mundo.y];
        if (o.forma === "apagar") {
          apagarNo(e.mundo);
          api.desenhar([]);
          return true;
        }
        if (o.forma === "texto") {
          if (!o.texto.trim()) estado.mudar({ aviso: AVISOS_EDICAO.DESENHO_INVALIDO });
          else gravar("texto", [p]);
          pintar();
          return true;
        }
        if (o.forma === "poligono") {
          if (pontos.length >= 3 && Math.hypot(p[0] - pontos[0][0], p[1] - pontos[0][1]) <= emMundo(api, FECHAR_PERTO_PX)) {
            fecharPoligono();
            return true;
          }
          pontos = [...pontos, p];
          cursor = p;
          pintar();
          return true;
        }
        pontos = [p];
        cursor = p;
        apertado = true;
        pintar();
        return true;
      },
      aoMover(e) {
        const p = [e.mundo.x, e.mundo.y];
        const o = opcoes();
        if (o.forma === "poligono" && pontos.length) {
          cursor = p;
          pintar();
          return;
        }
        if (!apertado || !pontos.length) return;
        cursor = p;
        if (o.forma === "traco") {
          const ult = pontos[pontos.length - 1];
          if (Math.hypot(p[0] - ult[0], p[1] - ult[1]) >= emMundo(api, DISTANCIA_MINIMA_PX)) pontos = [...pontos, p];
        } else {
          pontos = [pontos[0], p];
        }
        pintar();
      },
      aoSoltar(e) {
        if (!apertado) return;
        const o = opcoes();
        const p = e?.mundo ? [e.mundo.x, e.mundo.y] : cursor;
        let lista = pontos;
        if (o.forma !== "traco" && p) lista = [pontos[0], p];
        else if (p) lista = [...pontos, p];
        recomecar();
        const [a, b] = [lista[0], lista[lista.length - 1]];
        const curto = !a || !b || Math.hypot(b[0] - a[0], b[1] - a[1]) < emMundo(api, ARRASTO_MINIMO_PX);
        if (!curto) gravar(o.forma, lista);
        pintar();
      },
      aoCancelar() {
        recomecar();
        ultima = null;
        api.desenhar([]);
      },
      aoTecla(ev) {
        const o = opcoes();
        if (o.forma === "poligono" && pontos.length) {
          if (ev.key === "Enter") {
            fecharPoligono();
            return true;
          }
          if (ev.key === "Backspace") {
            pontos = pontos.slice(0, -1);
            pintar();
            return true;
          }
        }
        if (ev.key === "Escape" && (pontos.length || ultima)) {
          recomecar();
          ultima = null;
          api.desenhar([]);
          return true;
        }
        return false;
      },
      desmontar() {
        estado.mudar({ ativa: null, aviso: null });
      },
    };
  },
});

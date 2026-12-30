/* VTT dos Encontros, a ferramenta DESENHAR: Selecionar, Traço, Forma (Linha, Retângulo, Círculo e Polígono) e Texto.
   Tarefa T-15, 2026-12-09. Selecionar, mover e desfazer: autor, 2026-12-25. Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 e C-06.

   Todos menos o espectador. O Mestre escolhe a camada (Pública ou do Mestre) nas opções, o jogador só desenha na pública, e só
   mexe no que ele mesmo desenhou. Tudo passa por `edicao.js` (os tetos e o normalizador de C-06) e vai para a cena por
   `editarCena` (comum.js). Teto estourado vira aviso, nunca corte calado.

   Traço: apertar, arrastar, soltar. Linha, Retângulo e Círculo: apertar num ponto, soltar no outro. Polígono: cada toque
   põe um vértice, Enter ou um toque perto do primeiro fecha, Backspace tira o último, Esc cancela. Texto: um toque, com o
   texto escrito antes nas opções.

   SELECIONAR. O clique escolhe o desenho mais perto, com folga (`alcanceDoClique`), e Shift soma ou tira. Arrastar move todos os
   escolhidos e grava uma vez só, ao soltar. Delete, Backspace e o botão Apagar apagam, e a cor das opções passa a ser a deles.

   DESFAZER (Ctrl+Z e o botão) volta o que ESTA ferramenta fez desde que foi ligada: desenhar, mover, mudar a cor e apagar.

   A prévia fica no mapa até a cena chegar com a mudança (`aoMudar`), para o desenho não piscar. */

import { Pencil } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { CAMADA_DESENHO, PUBLICO } from "../contrato-cena.js";
import { camadasDoAparelho } from "./camadas.js";
import {
  celulaDaApi, contaDaApi, editarCena, emMundo, larguraDoTraco, novoId, pisoDaApi, primeiroPiso,
} from "./comum.js";
import {
  AVISOS_EDICAO, caixaDoDesenho, desenhoNoPonto, montarDesenho, moverPontos, passoAdicionarDesenho, passoApagarDesenhos, passoEditarDesenhos,
  podeApagarDesenho,
} from "./edicao.js";
import { estadoDasFerramentas, MODO_SELECIONAR } from "./estado.js";
import { alcanceDoClique, contornoClaro } from "./marcas.js";

const DISTANCIA_MINIMA_PX = 3; // entre dois pontos do traço, na tela
const FECHAR_PERTO_PX = 14; // toque perto do primeiro vértice fecha o polígono
const ARRASTO_MINIMO_PX = 4; // forma ou arrasto menor que isto é toque sem querer
const MARGEM_DO_CONTORNO_PX = 7;
const PASSOS_GUARDADOS = 50;

export const FERRAMENTA_DESENHAR = registrarFerramenta({
  id: "desenhar",
  rotulo: "Desenhar",
  icone: Pencil,
  ordem: 30,
  papeis: ["mestre", "jogador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "desenhar", aviso: null, marcados: 0, corDosMarcados: null, desfazer: false });
    let pontos = []; // o desenho em curso, em px da cena
    let cursor = null;
    let apertado = false;
    let ultima = null; // a prévia do que acabou de gravar
    let marcados = []; // os ids selecionados
    let arrasto = null; // { de, ate, andou, noVazio } dos selecionados
    let postos = {}; // id -> pontos do que acabou de mover, até a cena chegar
    let feitos = []; // o que o Desfazer volta, do mais velho ao mais novo
    let cenaVista = api.cena;

    const opcoes = () => estado.ler().desenho;
    const selecionando = () => opcoes().forma === MODO_SELECIONAR.id;
    let formaVista = opcoes().forma;
    const camada = () => (api.papel === "mestre" && opcoes().camada === CAMADA_DESENHO.MESTRE ? CAMADA_DESENHO.MESTRE : CAMADA_DESENHO.PUBLICA);

    /* ---- o que se pode escolher ---- */

    const mexivel = (d) => podeApagarDesenho(d, { papel: api.papel, conta: contaDaApi(api) })
      && camadasDoAparelho().visivel(d.camada === CAMADA_DESENHO.MESTRE ? "mestre" : "desenhos");
    const escolhidos = () => {
      const piso = pisoDaApi(api);
      const primeiro = primeiroPiso(api.cena);
      return (api.cena?.desenhos ?? []).filter((d) => marcados.includes(d.id) && (d.piso ?? primeiro) === (piso ?? primeiro) && mexivel(d));
    };
    const andado = () => (arrasto?.andou ? [arrasto.ate[0] - arrasto.de[0], arrasto.ate[1] - arrasto.de[1]] : [0, 0]);
    const caixaComMargem = (d) => {
      const m = emMundo(api, MARGEM_DO_CONTORNO_PX) + larguraDoTraco(api) / 2;
      const [x0, y0, x1, y1] = caixaDoDesenho(d, { celula: celulaDaApi(api) });
      return [[x0 - m, y0 - m], [x1 + m, y1 + m]];
    };
    const marcar = (ids) => {
      marcados = ids;
      const cores = new Set(escolhidos().map((d) => d.cor));
      estado.mudar({ marcados: marcados.length, corDosMarcados: cores.size === 1 ? [...cores][0] : null });
    };

    /* ---- a prévia ---- */

    /** A forma da prévia, na linguagem de `primitivas.js`. */
    const formaDaPrevia = (forma, lista, cor, texto = "") => {
      const base = { cor, preenchimento: 0, largura: larguraDoTraco(api), tracejado: false };
      if (forma === "texto") return { ...base, tipo: "texto", pontos: lista.slice(0, 1), texto, tamanho: celulaDaApi(api) * 0.35, largura: 0 };
      if (forma === "traco" || forma === "linha") return { ...base, tipo: "linha", pontos: lista };
      return { ...base, tipo: forma, pontos: lista };
    };
    const daSelecao = () => {
      const [dx, dy] = andado();
      return escolhidos().flatMap((d) => {
        const mudado = arrasto?.andou || postos[d.id];
        const agora = mudado ? { ...d, pontos: moverPontos(postos[d.id] ?? d.pontos, dx, dy) } : d;
        return [
          ...(mudado ? [formaDaPrevia(d.forma, agora.pontos, d.cor, d.texto ?? "")] : []),
          ...contornoClaro({ tipo: "retangulo", pontos: caixaComMargem(agora) }),
        ];
      });
    };
    const emCurso = () => {
      const o = opcoes();
      const forma = [];
      if (!pontos.length) return forma;
      const lista = o.forma === "poligono" && cursor ? [...pontos, cursor] : pontos;
      // O polígono em curso ainda não fechou: a prévia dele é uma linha.
      if (lista.length >= (o.forma === "texto" ? 1 : 2)) forma.push(formaDaPrevia(o.forma === "poligono" ? "linha" : o.forma, lista, o.cor, o.texto));
      // Todo vértice do polígono aparece, e o primeiro maior, que é onde se fecha.
      if (o.forma === "poligono") {
        pontos.forEach((p, i) => forma.push({
          tipo: "circulo", pontos: [p], raioNaTela: i === 0 ? 6 : 3, cor: o.cor, preenchimento: 0.6, largura: 0,
        }));
      }
      return forma;
    };
    const pintar = () => api.desenhar([...(ultima ? [ultima] : []), ...(selecionando() ? daSelecao() : emCurso())]);
    const recomecar = () => {
      pontos = [];
      cursor = null;
      apertado = false;
      arrasto = null;
    };

    /* ---- gravar e desfazer ---- */

    /** Grava o passo e guarda como voltar dele. */
    function fazer(passo, volta) {
      const g = editarCena(api, passo);
      estado.mudar({ aviso: g.ok ? null : g.erro ?? AVISOS_EDICAO.SEM_PERMISSAO });
      if (!g.ok) return false;
      if (volta) feitos = [...feitos, volta].slice(-PASSOS_GUARDADOS);
      estado.mudar({ desfazer: feitos.length > 0 });
      return true;
    }

    function gravar(forma, lista) {
      const o = opcoes();
      const r = montarDesenho({
        id: novoId("d-"), autor: contaDaApi(api), camada: camada(), forma, cor: o.cor, pontos: lista,
        publico: PUBLICO.TODOS, piso: pisoDaApi(api), texto: o.texto,
      });
      if (!r.ok) {
        estado.mudar({ aviso: r.aviso });
        return;
      }
      if (fazer(passoAdicionarDesenho(r.desenho), { tipo: "criar", ids: [r.desenho.id] })) {
        ultima = formaDaPrevia(forma, r.desenho.pontos, r.desenho.cor, r.desenho.texto ?? "");
      }
    }

    function editar(mudancaDe) {
      const lista = escolhidos();
      if (!lista.length) return false;
      const antes = Object.fromEntries(lista.map((d) => [d.id, { cor: d.cor, pontos: d.pontos }]));
      return fazer(passoEditarDesenhos(Object.fromEntries(lista.map((d) => [d.id, mudancaDe(d)]))), { tipo: "editar", antes });
    }

    function apagar() {
      const lista = escolhidos();
      if (!lista.length || !fazer(passoApagarDesenhos(lista.map((d) => d.id)), { tipo: "apagar", desenhos: lista })) return;
      recomecar();
      postos = {};
      ultima = null;
      marcar([]);
      pintar();
    }

    /* Na Sala a linha do banco guarda quem desenhou. O desenho de outra pessoa que o Mestre apagou volta com id novo e em nome
       dele: com o id antigo, a linha seguiria sendo do jogador e a cópia do Mestre, e as duas brigariam. */
    const deVolta = (d) => (api.contexto?.naSala && (d.autor ?? null) !== contaDaApi(api) ? { ...d, id: novoId("d-"), autor: contaDaApi(api) } : d);
    const comIdsNovos = (volta, novos) => {
      const id = (x) => novos[x] ?? x;
      if (volta.tipo === "criar") return { ...volta, ids: volta.ids.map(id) };
      if (volta.tipo === "editar") return { ...volta, antes: Object.fromEntries(Object.entries(volta.antes).map(([k, v]) => [id(k), v])) };
      return volta;
    };

    function desfazer() {
      const volta = feitos.at(-1);
      if (!volta) return;
      let passo = null;
      let novos = {};
      if (volta.tipo === "criar") passo = passoApagarDesenhos(volta.ids);
      else if (volta.tipo === "editar") passo = passoEditarDesenhos(volta.antes);
      else {
        const lista = volta.desenhos.map(deVolta);
        novos = Object.fromEntries(volta.desenhos.map((d, i) => [d.id, lista[i].id]));
        passo = (cena) => lista.reduce((c, d) => passoAdicionarDesenho(d)(c), cena);
      }
      if (!fazer(passo, null)) return;
      feitos = feitos.slice(0, -1).map((v) => comIdsNovos(v, novos));
      estado.mudar({ desfazer: feitos.length > 0 });
      recomecar();
      ultima = null;
      postos = {};
      if (volta.tipo === "criar") marcar(marcados.filter((id) => !volta.ids.includes(id)));
      pintar();
    }

    function fecharPoligono() {
      const lista = pontos;
      recomecar();
      if (lista.length >= 3) gravar("poligono", lista);
      pintar();
    }

    /* ---- selecionar ---- */

    const dentroDaSelecao = (p) => escolhidos().some((d) => {
      const [[x0, y0], [x1, y1]] = caixaComMargem(d);
      return p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
    });

    function apertarNaSelecao(e, p) {
      const alvo = desenhoNoPonto(api.cena?.desenhos, p[0], p[1], {
        tolerancia: emMundo(api, alcanceDoClique(e.toque)) + larguraDoTraco(api) / 2, celula: celulaDaApi(api), piso: pisoDaApi(api),
        primeiroPiso: primeiroPiso(api.cena), pode: mexivel,
      });
      const junto = e.shift || e.ctrl;
      if (alvo && junto) marcar(marcados.includes(alvo.id) ? marcados.filter((id) => id !== alvo.id) : [...marcados, alvo.id]);
      else if (alvo && !marcados.includes(alvo.id)) marcar([alvo.id]);
      // Dentro do contorno também se arrasta: acertar a linha fina de novo seria difícil.
      if (alvo ? marcados.includes(alvo.id) : !junto && dentroDaSelecao(p)) arrasto = { de: p, ate: p, andou: false, noVazio: !alvo };
      else if (!alvo && !junto) marcar([]);
      pintar();
    }

    function soltarNaSelecao() {
      const { andou, noVazio } = arrasto;
      const [dx, dy] = andado();
      arrasto = null;
      if (andou) {
        const novos = Object.fromEntries(escolhidos().map((d) => [d.id, moverPontos(postos[d.id] ?? d.pontos, dx, dy)]));
        if (editar((d) => ({ pontos: novos[d.id] }))) postos = novos;
      } else if (noVazio) marcar([]);
      pintar();
    }

    /* ---- os botões das opções ---- */

    const pararDeAtender = estado.atender((pedido, valor) => {
      if (pedido === "apagar") apagar();
      else if (pedido === "desfazer") desfazer();
      else if (pedido === "cor" && editar(() => ({ cor: valor }))) estado.mudar({ corDosMarcados: valor });
      api.focar?.(); // o próximo Delete ou Ctrl+Z é do mapa
    });
    let zVisto = api.camera?.estado?.z;
    const pararDeSeguirOZoom = api.camera?.assinar?.(({ z }) => { // a folga do contorno é da tela
      if (z === zVisto) return;
      zVisto = z;
      if (marcados.length) pintar();
    });
    const pararDeOuvir = estado.assinar(() => {
      if (opcoes().forma === formaVista) return;
      formaVista = opcoes().forma;
      recomecar();
      if (marcados.length) marcar([]);
      pintar();
    });

    return {
      aoApertar(e) {
        ultima = null;
        const o = opcoes();
        const p = [e.mundo.x, e.mundo.y];
        if (selecionando()) {
          apertarNaSelecao(e, p);
          return true;
        }
        if (o.forma === "texto") {
          if (!o.texto.trim()) estado.mudar({ aviso: AVISOS_EDICAO.SEM_TEXTO });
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
        if (arrasto) {
          arrasto.ate = p;
          arrasto.andou ||= Math.hypot(p[0] - arrasto.de[0], p[1] - arrasto.de[1]) >= emMundo(api, ARRASTO_MINIMO_PX);
          if (arrasto.andou) pintar();
          return;
        }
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
        if (arrasto) {
          soltarNaSelecao();
          return;
        }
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
      /* A cena mudou: a prévia sai, e o que outra pessoa apagou deixa de estar selecionado. */
      aoMudar() {
        if (api.cena === cenaVista) return;
        cenaVista = api.cena;
        ultima = null;
        postos = {};
        const restam = escolhidos().map((d) => d.id);
        if (restam.length !== marcados.length) arrasto = null;
        marcar(marcados.filter((id) => restam.includes(id)));
        pintar();
      },
      aoCancelar() {
        recomecar();
        ultima = null;
        pintar();
      },
      aoTecla(ev) {
        const o = opcoes();
        if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key?.toLowerCase() === "z") {
          if (!pontos.length && !arrasto) desfazer();
          return true;
        }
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
        if ((ev.key === "Delete" || ev.key === "Backspace") && marcados.length) {
          if (!arrasto) apagar();
          return true;
        }
        if (ev.key !== "Escape") return false;
        // Com o botão apertado, o Esc devolve o desenho ao lugar. Depois, larga a seleção.
        if (arrasto?.andou) arrasto = null;
        else if (marcados.length) marcar([]);
        else if (!pontos.length && !ultima) return false;
        recomecar();
        ultima = null;
        pintar();
        return true;
      },
      desmontar() {
        pararDeAtender();
        pararDeOuvir();
        pararDeSeguirOZoom?.();
        estado.mudar({ ativa: null, aviso: null, marcados: 0, corDosMarcados: null, desfazer: false });
      },
    };
  },
});

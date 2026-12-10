/* VTT dos Encontros, a ferramenta NOTAS: o alfinete com texto no mapa. Tarefa T-15, 2026-12-09.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seção 3.3 e C-06, decisão D-15 (o jogador cria as próprias notas).

   Um toque no vazio põe a nota e a seleciona. Um toque sobre uma nota a seleciona, e arrastar a leva (só quem pode
   editá-la). Título, texto e público se editam no painel Ferramentas. Mestre, e o jogador nas próprias. O público da nota
   do jogador é só ele ou todos, e o corte do que cada um recebe é do banco (T-45), nunca da tela.

   A nota do jogador leva `autor` (a conta), campo que a C-06 não tem e o normalizador guarda como extra.
   Delete apaga a selecionada, Esc a solta. */

import { StickyNote } from "lucide-react";
import { registrarFerramenta } from "../telas/encaixes.js";
import { PUBLICO } from "../contrato-cena.js";
import { celulaDaApi, contaDaApi, editarCena, emMundo, novoId, pisoDaApi, primeiroPiso } from "./comum.js";
import {
  AVISOS_EDICAO, montarNota, notaVisivel, passoAdicionarNota, passoApagarNota, passoEditarNota, podeEditarNota, publicoDaNotaDoJogador,
} from "./edicao.js";
import { estadoDasFerramentas } from "./estado.js";

const ACERTO_PX = 16;

export const FERRAMENTA_NOTAS = registrarFerramenta({
  id: "notas",
  rotulo: "Notas",
  icone: StickyNote,
  ordem: 40,
  papeis: ["mestre", "jogador"],
  criar(api) {
    const estado = estadoDasFerramentas();
    estado.mudar({ ativa: "notas", aviso: null });
    let arrasto = null; // { id, x, y, moveu }

    const quem = () => ({ papel: api.papel, conta: contaDaApi(api) });
    const notasDoPiso = () => {
      const piso = pisoDaApi(api);
      const primeiro = primeiroPiso(api.cena);
      return (api.cena?.notas ?? []).filter((n) => (n.piso ?? primeiro) === (piso ?? primeiro) && notaVisivel(n, quem()));
    };
    const notaNoPonto = (x, y) => {
      const tol = Math.max(emMundo(api, ACERTO_PX), celulaDaApi(api) * 0.25);
      let achada = null;
      let menor = Infinity;
      for (const n of notasDoPiso()) {
        const d = Math.hypot(n.x - x, n.y - y);
        if (d <= tol && d <= menor) {
          menor = d;
          achada = n;
        }
      }
      return achada;
    };

    const anel = (x, y) => ({
      tipo: "circulo", pontos: [[x, y], [x + celulaDaApi(api) * 0.28, y]], cor: "#fbbf24",
      preenchimento: 0.15, largura: 2, larguraNaTela: true, tracejado: false,
    });
    const pintar = () => {
      const id = estado.ler().nota.selecionada;
      if (arrasto?.moveu) return api.desenhar([anel(arrasto.x, arrasto.y)]);
      const n = id ? (api.cena?.notas ?? []).find((x) => x.id === id) : null;
      return api.desenhar(n ? [anel(n.x, n.y)] : []);
    };

    function criarNaPosicao(x, y) {
      const escolha = estado.ler().nota.publico;
      const publico = api.papel === "mestre"
        ? (escolha === PUBLICO.TODOS ? PUBLICO.TODOS : PUBLICO.MESTRE)
        : publicoDaNotaDoJogador(escolha, contaDaApi(api));
      const r = montarNota({ id: novoId("n-"), x, y, titulo: "", texto: "", publico, piso: pisoDaApi(api), autor: contaDaApi(api) });
      if (!r.ok) return estado.mudar({ aviso: r.aviso });
      const g = editarCena(api, passoAdicionarNota(r.nota));
      if (!g.ok) return estado.mudar({ aviso: g.erro ?? AVISOS_EDICAO.NOTA_INVALIDA });
      return estado.mudar({ aviso: null, nota: { selecionada: r.nota.id } });
    }

    return {
      aoApertar(e) {
        const { x, y } = e.mundo;
        const nota = notaNoPonto(x, y);
        if (nota) {
          estado.mudar({ nota: { selecionada: nota.id }, aviso: null });
          arrasto = podeEditarNota(nota, quem()) ? { id: nota.id, x: nota.x, y: nota.y, moveu: false, de: [x, y] } : null;
        } else {
          criarNaPosicao(x, y);
        }
        pintar();
        return true;
      },
      aoMover(e) {
        if (!arrasto) return;
        const [x0, y0] = arrasto.de;
        const longe = Math.hypot(e.mundo.x - x0, e.mundo.y - y0) >= emMundo(api, 5);
        if (!longe && !arrasto.moveu) return;
        arrasto = { ...arrasto, moveu: true, x: e.mundo.x, y: e.mundo.y };
        pintar();
      },
      aoSoltar() {
        const a = arrasto;
        arrasto = null;
        if (a?.moveu) {
          const g = editarCena(api, passoEditarNota(a.id, { x: a.x, y: a.y }));
          estado.mudar({ aviso: g.ok ? null : g.erro ?? AVISOS_EDICAO.NOTA_INVALIDA });
        }
        pintar();
      },
      aoCancelar() {
        arrasto = null;
        pintar();
      },
      aoTecla(ev) {
        const id = estado.ler().nota.selecionada;
        if (!id) return false;
        if (ev.key === "Escape") {
          estado.mudar({ nota: { selecionada: null } });
          pintar();
          return true;
        }
        if (ev.key === "Delete") {
          const nota = (api.cena?.notas ?? []).find((n) => n.id === id);
          if (!nota || !podeEditarNota(nota, quem())) return false;
          const g = editarCena(api, passoApagarNota(id));
          estado.mudar({ aviso: g.ok ? null : g.erro ?? AVISOS_EDICAO.SEM_PERMISSAO, nota: { selecionada: g.ok ? null : id } });
          pintar();
          return true;
        }
        return false;
      },
      desmontar() {
        estado.mudar({ ativa: null, aviso: null, nota: { selecionada: null } });
      },
    };
  },
});

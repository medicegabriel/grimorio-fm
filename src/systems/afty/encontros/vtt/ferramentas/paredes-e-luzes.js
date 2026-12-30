import { LampDesk, PanelsTopLeft } from "lucide-react";
import { lojaDeCenasDoAparelho, novoId } from "../cena-loja.js";
import { METROS_POR_CELULA_PADRAO } from "../contrato-cena.js";
import { posicaoDaLuz } from "../paredes.js";
import { registrarFerramenta, registrarPainel } from "../telas/encaixes.js";
import { celulaDe } from "../telas/geometria.js";
import { vttLigado } from "../telas/preferencia.js";
import { CORES_DE_PAREDE } from "../telas/primitivas.js";
import { emMundo, larguraDoTraco } from "./comum.js";
import { passoDeGeometria } from "./edicao-paredes.js";
import { criarEstado } from "./estado.js";

const estados = new WeakMap();
export function estadoDaGeometria(camera) {
  if (!estados.has(camera)) estados.set(camera, criarEstado({
    ferramenta: null, tipo: "parede", selecionado: null, vincular: false, aviso: null, painelAberto: false,
    escolhas: 0, // sobe a cada clique em algo do mapa, mesmo no que já estava escolhido
  }));
  return estados.get(camera);
}

const escopo = (api) => ({ cenaId: api.cena?.id, pisoId: api.piso?.id });
const mesmoPiso = (api, alvo) => alvo?.cenaId === api.cena?.id && alvo?.pisoId === api.piso?.id;
export function selecaoDaGeometria(api, dados) {
  const alvo = dados.selecionado;
  if (!alvo || !mesmoPiso(api, alvo)) return null;
  const elemento = api.piso[alvo.grupo].find((item) => item.id === alvo.id);
  return elemento ? { ...alvo, elemento } : null;
}

/** Larga a escolha, e o Vincular armado, quando são de outro piso ou de outra cena. */
export function largarDeOutroPiso(estado, api) {
  const { selecionado } = estado.ler();
  if (selecionado && !mesmoPiso(api, selecionado)) estado.mudar({ selecionado: null, vincular: false });
}

/** Na Sala `editarCena` é o caminho autorizado pelo banco. A loja só recebe a cena local que ela entregou. */
export async function gravarGeometria(api, estado, passo) {
  const origem = escopo(api);
  let resultado;
  try {
    if (api.papel !== "mestre" || !vttLigado() || !origem.cenaId) throw new Error("Cena Indisponível");
    if (typeof api.contexto?.editarCena === "function") {
      resultado = await api.contexto.editarCena(passo);
    } else {
      const loja = lojaDeCenasDoAparelho();
      if (api.contexto?.naSala || loja.lerCena(origem.cenaId) !== api.cena) throw new Error("Cena Indisponível");
      resultado = loja.editar(origem.cenaId, passo);
    }
  } catch {
    resultado = { ok: false, erro: "Cena Indisponível" };
  }
  if (mesmoPiso(api, origem)) estado.mudar({ aviso: resultado?.ok ? resultado.aviso ?? null : resultado?.erro ?? "Cena Indisponível" });
  return resultado?.ok === true;
}

const par = ({ x, y }) => [x, y];
const distancia = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function distanciaAoSegmento(p, { a, b }) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return distancia(p, [a[0] + t * dx, a[1] + t * dy]);
}

const pontoDaLuz = (api, luz) => posicaoDaLuz(luz, api.contexto?.tokensDoPiso?.find((t) => t.id === luz.presaA));

function pegarElemento(api, ferramenta, ponto) {
  const grupos = ferramenta === "luzes" ? ["luzes"] : ["portas", "paredes"];
  let menor = emMundo(api, 8);
  let alvo = null;
  for (const grupo of grupos) {
    for (const elemento of api.piso[grupo]) {
      const fonte = grupo === "luzes" ? pontoDaLuz(api, elemento) : null;
      const d = grupo === "luzes" ? (fonte ? distancia(ponto, fonte) : Infinity) : distanciaAoSegmento(ponto, elemento);
      if (d < menor) {
        menor = d;
        alvo = { ...escopo(api), grupo, id: elemento.id };
      }
    }
  }
  return alvo;
}

const linha = (a, b, cor, largura, tracejado = false) => ({ tipo: "linha", pontos: [a, b], cor, largura, tracejado });
const circulo = (p, raio, cor, largura, tracejado = false) => ({
  tipo: "circulo", pontos: [p, [p[0] + raio, p[1]]], cor, largura, tracejado,
});

/** Usa as mesmas primitivas de interface para Canvas e Pixi. Os círculos mostram alcance de edição. */
export function formasDaGeometria(api, dados) {
  const { piso } = api;
  if (!piso || !dados.ferramenta || !dados.painelAberto) return [];
  const alvo = selecaoDaGeometria(api, dados);
  const largura = larguraDoTraco(api);
  if (dados.ferramenta === "paredes") {
    const formas = piso.portas.filter((d) => d.estado === "aberta" || d.secreta)
      .map((d) => linha(d.a, d.b, CORES_DE_PAREDE.porta, largura, true));
    if (alvo && alvo.grupo !== "luzes") {
      const { a, b } = alvo.elemento;
      formas.push(...[a, b].map((p) => circulo(p, emMundo(api, 5), "#ffffff", largura)));
    }
    return formas;
  }
  const raioDoMarcador = emMundo(api, 5);
  const formas = [];
  for (const luz of piso.luzes) {
    const p = pontoDaLuz(api, luz);
    if (!p) continue;
    formas.push(circulo(p, raioDoMarcador, luz.cor, largura, !luz.ligada));
    if (alvo?.grupo === "luzes" && luz.id === alvo.id) {
      const escala = celulaDe(api.cena) / (api.cena.grade?.metrosPorCelula ?? METROS_POR_CELULA_PADRAO);
      if (luz.raioClaroM > 0) formas.push(circulo(p, luz.raioClaroM * escala, luz.cor, largura));
      if (luz.raioPenumbraM > luz.raioClaroM) formas.push(circulo(p, luz.raioPenumbraM * escala, luz.cor, largura, true));
    }
  }
  return formas;
}

function criarFerramenta(api, ferramenta) {
  const estado = estadoDaGeometria(api.camera);
  const pintar = (previa = []) => api.desenhar([...formasDaGeometria(api, estado.ler()), ...previa]);
  estado.mudar({ ferramenta, selecionado: null, vincular: false, aviso: null });
  pintar();
  let gesto = null;
  let montada = true;
  let gravando = false;

  async function salvar(alvo, campos, criar = false) {
    gravando = true;
    try {
      const ok = await gravarGeometria(api, estado, passoDeGeometria({ ...alvo, campos, criar }));
      if (ok && montada && mesmoPiso(api, alvo)) estado.mudar({ selecionado: alvo, vincular: false });
    } finally {
      gravando = false;
      if (montada) pintar();
    }
  }

  return {
    aoApertar(ev) {
      if (!api.piso || ev.toque || ev.botao !== 0) return false;
      if (gravando) return true;
      const ponto = par(ev.mundo);
      const dados = estado.ler();
      const alvo = pegarElemento(api, ferramenta, ponto);
      const vincular = dados.vincular && selecaoDaGeometria(api, dados)?.grupo === "luzes";
      gesto = { ...escopo(api), ponto, alvo, tipo: dados.tipo, vincular };
      return true;
    },
    aoMover(ev) {
      if (!gesto || !mesmoPiso(api, gesto) || ferramenta !== "paredes") return;
      const cor = CORES_DE_PAREDE[gesto.tipo] ?? CORES_DE_PAREDE.porta;
      pintar([linha(gesto.ponto, par(ev.mundo), cor, larguraDoTraco(api), true)]);
    },
    aoSoltar(ev) {
      const inicio = gesto;
      gesto = null;
      if (!inicio || !mesmoPiso(api, inicio)) { pintar(); return; }
      const ponto = par(ev.mundo);
      if (inicio.vincular) {
        const alvo = estado.ler().selecionado;
        if (ev.tokenId && alvo?.grupo === "luzes" && mesmoPiso(api, alvo)) void salvar(alvo, { presaA: ev.tokenId });
        else estado.mudar({ aviso: "Token Indisponível" });
        return;
      }
      if (ferramenta === "paredes" && distancia(inicio.ponto, ponto) >= emMundo(api, 4)) {
        const porta = inicio.tipo === "porta" || inicio.tipo === "portaSecreta";
        const campos = { a: inicio.ponto, b: ponto, ...(porta ? { secreta: inicio.tipo === "portaSecreta" } : { tipo: inicio.tipo }) };
        void salvar({ ...escopo(api), grupo: porta ? "portas" : "paredes", id: novoId() }, campos, true);
        return;
      }
      if (ferramenta === "luzes" && !inicio.alvo) {
        void salvar({ ...escopo(api), grupo: "luzes", id: novoId() }, {
          x: ponto[0], y: ponto[1], raioClaroM: 3, raioPenumbraM: 6, cor: "#ffdf9e",
        }, true);
        return;
      }
      if (ferramenta === "luzes" && distancia(inicio.ponto, ponto) >= emMundo(api, 4)) {
        const luz = api.piso.luzes.find((l) => l.id === inicio.alvo.id);
        if (luz && !luz.presaA) { void salvar(inicio.alvo, { x: ponto[0], y: ponto[1] }); return; }
      }
      estado.mudar({ selecionado: inicio.alvo, aviso: null, escolhas: estado.ler().escolhas + (inicio.alvo ? 1 : 0) });
      pintar();
    },
    aoCancelar() { gesto = null; pintar(); },
    aoTecla(ev) {
      if (ev.key !== "Escape" || (!gesto && !estado.ler().vincular)) return false;
      gesto = null;
      estado.mudar({ vincular: false, aviso: null });
      pintar();
      return true;
    },
    desmontar() {
      montada = false;
      estado.mudar({ ferramenta: null, selecionado: null, vincular: false, aviso: null });
    },
  };
}

/** Chama `avisar` quando o Mestre clica em uma parede, uma porta ou uma luz do mapa. Devolve o cancelamento. */
export function assinarEscolha(camera, avisar) {
  const estado = estadoDaGeometria(camera);
  let antes = estado.ler().escolhas;
  return estado.assinar(() => {
    const agora = estado.ler().escolhas;
    if (agora === antes) return;
    antes = agora;
    avisar();
  });
}

registrarFerramenta({
  id: "paredes", rotulo: "Paredes", icone: PanelsTopLeft, ordem: 65, soNoComputador: true,
  criar: (api) => criarFerramenta(api, "paredes"),
});
registrarFerramenta({
  id: "luzes", rotulo: "Luzes", icone: LampDesk, ordem: 66, soNoComputador: true,
  criar: (api) => criarFerramenta(api, "luzes"),
});
registrarPainel({
  id: "paredes-e-luzes", titulo: "Paredes e Luzes", icone: PanelsTopLeft, ordem: 65, soNoComputador: true,
  ferramentas: ["paredes", "luzes"], aoEscolher: assinarEscolha,
  carregar: () => import("./PainelDeParedesELuzes.jsx"),
});

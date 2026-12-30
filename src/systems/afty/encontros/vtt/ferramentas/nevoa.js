/* VTT dos Encontros, a ferramenta NÉVOA: Revelar e Cobrir por Retângulo, Polígono e Pincel, por piso.
   Tarefa T-17, 2026-12-14. Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.3 e 3.5, contrato C-02 (`piso.nevoa`).

   A névoa manual é `{ ligada, passos: [{ modo, forma }] }`, e R (o revelado da seção 3.5) é o resultado dos passos na
   ordem: ../visao-worker.js (`aneisRevelados`) é quem calcula, aqui e no Worker. Cada gesto acrescenta passos. O Pincel
   acrescenta um círculo a cada meio raio do traço.

   COMPACTAÇÃO. Passados `LIMITE_DE_PASSOS`, o passo troca a lista inteira pelo R de agora escrito de novo: cada anel cheio
   vira um Revelar e cada buraco dele um Cobrir, do maior para o menor, o que reproduz R pela mesma regra do último passo.
   O texto da cena não cresce sem fim com o Pincel, e o que se vê não muda (fora o arredondamento a 1 px).

   GRAVAÇÃO pela de Paredes e Luzes (T-16, `gravarGeometria`): na Sala pelo `contexto.editarCena`, fora dela pela loja
   de cenas, só para a cena que a loja entregou. Só o Mestre, e só no computador. A Prévia de Jogador é de T-54. */

import { CloudFog } from "lucide-react";
import { MODO_NEVOA, versaoFutura } from "../contrato-cena.js";
import { registrarFerramenta, registrarPainel } from "../telas/encaixes.js";
import { classificarAneis } from "../telas/geometria.js";
import { aneisRevelados, arredondarAneis, caixaDoPiso, criarCacheDeIndices, pxPorMetroDa } from "../visao-worker.js";
import { COR_DA_PREVIA, emMundo, larguraDoTraco } from "./comum.js";
import { criarEstado } from "./estado.js";
import { gravarGeometria } from "./paredes-e-luzes.js";

export const LIMITE_DE_PASSOS = 64;
export const FORMAS_DA_NEVOA = Object.freeze({ retangulo: "Retângulo", poligono: "Polígono", pincel: "Pincel" });
export const MODOS_DA_NEVOA = Object.freeze({ revelar: "Revelar", cobrir: "Cobrir" });
export const RAIOS_DO_PINCEL = Object.freeze([0.75, 1.5, 3, 6]);

const COR_DO_REVELADO = "#38bdf8";

const estados = new WeakMap();
export function estadoDaNevoa(camera) {
  if (!estados.has(camera)) estados.set(camera, criarEstado({
    ferramenta: false, modo: MODO_NEVOA.REVELAR, forma: "retangulo", raioM: 1.5, aviso: null, painelAberto: false,
  }));
  return estados.get(camera);
}

/* ============================================================ */
/* OS PASSOS DA CENA                                             */
/* ============================================================ */

function exigirCena(cena, cenaId) {
  if (!cena || cena.id !== cenaId) throw new Error("Cena Indisponível");
  if (versaoFutura(cena)) throw new Error("Versão Não Suportada");
}

function comNevoa(cenaId, pisoId, mudar) {
  return (cena) => {
    exigirCena(cena, cenaId);
    const indice = cena.pisos.findIndex((p) => p.id === pisoId);
    if (indice < 0) throw new Error("Piso Indisponível");
    const piso = cena.pisos[indice];
    const nevoa = mudar(piso.nevoa, piso, cena);
    if (nevoa === piso.nevoa) return cena;
    const pisos = cena.pisos.slice();
    pisos[indice] = { ...piso, nevoa };
    return { ...cena, pisos };
  };
}

const anelDaCaixaDe = ({ x0, y0, x1, y1 }) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Os passos que reescrevem R: um Revelar por anel cheio e um Cobrir por buraco, do maior para o menor. */
export function passosDoRevelado(aneis) {
  const passos = [];
  for (const { anel, buracos } of classificarAneis(arredondarAneis(aneis))) {
    passos.push({ modo: MODO_NEVOA.REVELAR, forma: { tipo: "poligono", pontos: anel } });
    for (const b of buracos) passos.push({ modo: MODO_NEVOA.COBRIR, forma: { tipo: "poligono", pontos: b } });
  }
  return passos;
}

/** A névoa com os passos compactados, quando passam do limite. */
export function compactarNevoa(nevoa, piso, cena, limite = LIMITE_DE_PASSOS) {
  if (nevoa.passos.length <= limite) return nevoa;
  const caixa = caixaDoPiso(cena, piso);
  if (!caixa) return nevoa;
  const revelado = aneisRevelados({ ...piso, nevoa: { ...nevoa, ligada: true } }, caixa) ?? [];
  return { ...nevoa, passos: passosDoRevelado(revelado) };
}

/** Acrescenta passos (`[{ modo, forma }]`) à névoa do piso, compactando no limite. */
export function passoDaNevoa({ cenaId, pisoId, passos }) {
  const novos = (Array.isArray(passos) ? passos : [])
    .filter((p) => Object.values(MODO_NEVOA).includes(p?.modo) && p.forma)
    .map((p) => ({ modo: p.modo, forma: p.forma }));
  return comNevoa(cenaId, pisoId, (nevoa, piso, cena) => (novos.length
    ? compactarNevoa({ ...nevoa, passos: [...nevoa.passos, ...novos] }, piso, cena)
    : nevoa));
}

/** Liga ou desliga a névoa do piso, sem perder os passos. */
export const passoDeLigarNevoa = ({ cenaId, pisoId, ligada }) => comNevoa(cenaId, pisoId, (nevoa) => (nevoa.ligada === !!ligada
  ? nevoa : { ...nevoa, ligada: !!ligada }));

/** Revelar Tudo: um passo com a caixa do piso. Cobrir Tudo: nenhum passo. Os dois ligam a névoa. */
export const passoDeTudo = ({ cenaId, pisoId, modo }) => comNevoa(cenaId, pisoId, (nevoa, piso, cena) => {
  const caixa = caixaDoPiso(cena, piso);
  const passos = modo === MODO_NEVOA.REVELAR && caixa
    ? [{ modo: MODO_NEVOA.REVELAR, forma: { tipo: "poligono", pontos: anelDaCaixaDe(caixa) } }]
    : [];
  return { ...nevoa, ligada: true, passos };
});

/* ============================================================ */
/* A FERRAMENTA                                                  */
/* ============================================================ */

const escopo = (api) => ({ cenaId: api.cena?.id, pisoId: api.piso?.id });
const mesmoPiso = (api, alvo) => alvo?.cenaId === api.cena?.id && alvo?.pisoId === api.piso?.id;
const par = ({ x, y }) => [x, y];
const distancia = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Grava um passo da névoa pelo mesmo caminho de Paredes e Luzes (T-16). Volta true quando gravou. */
export const gravarNevoa = (api, estado, passo) => gravarGeometria(api, estado, passo);

const cacheDoRevelado = criarCacheDeIndices();

/** O contorno de R, para o Mestre ver onde a névoa está enquanto a ferramenta ou o painel estão abertos. */
export function formasDaNevoa(api, dados, previa = []) {
  const { cena, piso } = api;
  if (!cena || !piso || (!dados.ferramenta && !dados.painelAberto)) return previa;
  const formas = [];
  if (piso.nevoa?.ligada) {
    const caixa = caixaDoPiso(cena, piso);
    const aneis = caixa ? aneisRevelados(piso, caixa, cacheDoRevelado) ?? [] : [];
    for (const anel of arredondarAneis(aneis)) {
      formas.push({ tipo: "poligono", pontos: anel, cor: COR_DO_REVELADO, preenchimento: 0.08, largura: larguraDoTraco(api), tracejado: true });
    }
  }
  return [...formas, ...previa];
}

const raioEmPx = (api, raioM) => raioM * pxPorMetroDa(api.cena);

function formaDaPrevia(api, dados, gesto, ponto) {
  const cor = dados.modo === MODO_NEVOA.COBRIR ? "#94a3b8" : COR_DA_PREVIA;
  const largura = larguraDoTraco(api);
  if (dados.forma === "retangulo" && gesto?.inicio && ponto) {
    return [{ tipo: "retangulo", pontos: [gesto.inicio, ponto], cor, preenchimento: 0.15, largura, tracejado: true }];
  }
  if (dados.forma === "poligono" && gesto?.pontos?.length) {
    const pontos = ponto ? [...gesto.pontos, ponto] : gesto.pontos;
    return [{ tipo: pontos.length >= 3 ? "poligono" : "linha", pontos, cor, preenchimento: 0.15, largura, tracejado: true }];
  }
  if (dados.forma === "pincel") {
    const raio = raioEmPx(api, dados.raioM);
    const centros = gesto?.centros?.length ? gesto.centros : ponto ? [ponto] : [];
    return centros.map((c) => ({ tipo: "circulo", pontos: [c, [c[0] + raio, c[1]]], cor, preenchimento: 0.15, largura }));
  }
  return [];
}

function criarFerramenta(api) {
  const estado = estadoDaNevoa(api.camera);
  const pintar = (previa = []) => api.desenhar(formasDaNevoa(api, estado.ler(), previa));
  estado.mudar({ ferramenta: true, aviso: null });
  pintar();
  let gesto = null;
  let poligono = null; // os pontos do polígono em curso, entre cliques
  let montada = true;

  async function salvar(passos, origem) {
    if (!mesmoPiso(api, origem)) return;
    await gravarNevoa(api, estado, passoDaNevoa({ ...origem, passos }));
    if (montada) pintar();
  }

  function fecharPoligono() {
    const p = poligono;
    poligono = null;
    if (p && p.pontos.length >= 3) void salvar([{ modo: estado.ler().modo, forma: { tipo: "poligono", pontos: p.pontos } }], p);
    else pintar();
  }

  return {
    aoApertar(ev) {
      if (!api.piso || api.papel !== "mestre" || ev.toque || ev.botao !== 0) return false;
      const dados = estado.ler();
      const ponto = par(ev.mundo);
      if (dados.forma === "poligono") {
        if (poligono && !mesmoPiso(api, poligono)) poligono = null;
        if (poligono && poligono.pontos.length >= 3 && distancia(ponto, poligono.pontos[0]) <= emMundo(api, 10)) {
          fecharPoligono();
          return true;
        }
        poligono = poligono ?? { ...escopo(api), pontos: [] };
        poligono.pontos.push(ponto);
        pintar(formaDaPrevia(api, dados, poligono, null));
        return true;
      }
      gesto = { ...escopo(api), inicio: ponto, centros: dados.forma === "pincel" ? [ponto] : [] };
      pintar(formaDaPrevia(api, dados, gesto, ponto));
      return true;
    },
    aoMover(ev) {
      const dados = estado.ler();
      const ponto = par(ev.mundo);
      if (dados.forma === "poligono") {
        if (poligono && mesmoPiso(api, poligono)) pintar(formaDaPrevia(api, dados, poligono, ponto));
        return;
      }
      if (!gesto || !mesmoPiso(api, gesto)) return;
      if (dados.forma === "pincel") {
        const ultimo = gesto.centros[gesto.centros.length - 1];
        if (distancia(ultimo, ponto) >= raioEmPx(api, dados.raioM) / 2) gesto.centros.push(ponto);
      }
      pintar(formaDaPrevia(api, dados, gesto, ponto));
    },
    aoSoltar(ev) {
      const inicio = gesto;
      gesto = null;
      const dados = estado.ler();
      if (!inicio || !mesmoPiso(api, inicio)) { if (!poligono) pintar(); return; }
      const ponto = par(ev.mundo);
      if (dados.forma === "retangulo") {
        if (Math.abs(ponto[0] - inicio.inicio[0]) < emMundo(api, 4) || Math.abs(ponto[1] - inicio.inicio[1]) < emMundo(api, 4)) { pintar(); return; }
        void salvar([{ modo: dados.modo, forma: { tipo: "retangulo", pontos: [inicio.inicio, ponto] } }], inicio);
        return;
      }
      const raio = raioEmPx(api, dados.raioM);
      if (!(raio > 0)) { pintar(); return; }
      void salvar(inicio.centros.map((c) => ({ modo: dados.modo, forma: { tipo: "circulo", pontos: [c, [c[0] + raio, c[1]]] } })), inicio);
    },
    aoCancelar() { gesto = null; pintar(poligono ? formaDaPrevia(api, estado.ler(), poligono, null) : []); },
    aoTecla(ev) {
      if (ev.key === "Enter" && poligono) { fecharPoligono(); return true; }
      if (ev.key !== "Escape" || (!gesto && !poligono)) return false;
      gesto = null;
      poligono = null;
      estado.mudar({ aviso: null });
      pintar();
      return true;
    },
    desmontar() {
      montada = false;
      estado.mudar({ ferramenta: false, aviso: null });
    },
  };
}

registrarFerramenta({
  id: "nevoa", rotulo: "Névoa", icone: CloudFog, ordem: 67, soNoComputador: true,
  criar: (api) => criarFerramenta(api),
});
registrarPainel({
  id: "nevoa", titulo: "Névoa", icone: CloudFog, ordem: 67, soNoComputador: true, ferramentas: ["nevoa"],
  carregar: () => import("./PainelDaNevoa.jsx"),
});

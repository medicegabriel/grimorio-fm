/* VTT dos Encontros, o REGISTRO do painel Prévia de Jogador e as contas puras dele. Tarefa T-54, 2026-12-20.
   Plano: PLANO-VTT-GRIMORIO-v1.2, seções 3.5 e 4.9 (C-16).

   A prévia roda `projetarVista` (../projecao.js) no aparelho do Mestre, a mesma função do projetor da Sala, e mostra o
   que o participante escolhido recebe: o contorno de A, as células de M e a lista do que chegou. O componente só chega
   quando alguém abre o painel (`carregar`), e só o Mestre abre.

   O QUE O PAINEL LÊ DO `contexto` da moldura:
     contexto.mesa.encontro           os combatentes (tipo, nome, visao)
     contexto.mesa.derivado.resumos   a Vida de cada um (pv, pvMax)
     contexto.tokensDoPiso            os tokens do piso mostrado, na forma de `tokensDoMapa` (../tokens.js)
     contexto.previaDeJogador         opcional: `{ visaoCompartilhada, visaoNoEscuroEmEscuridaoMagica, sentidos, participantes }`.
                                      `sentidos` é `{ [id]: { visaoNoEscuro, percepcaoAsCegas } }` em metros e `participantes`
                                      a lista da Sala (`[{ id, rotulo, participante }]`, T-55). Sem ele, Visão Compartilhada
                                      Desligada (D-17), sem sentidos, e um participante por personagem no mapa mais o Espectador
   Fora da Sala não há contas: o participante local de um personagem controla só aquele personagem. */

import { Eye } from "lucide-react";
import { registrarPainel } from "./encaixes.js";
import { controlesDaVista } from "../projecao.js";

export const ID_PAINEL_PREVIA = "previa-de-jogador";

registrarPainel({
  id: ID_PAINEL_PREVIA,
  titulo: "Prévia de Jogador",
  icone: Eye,
  lado: "direito",
  ordem: 40,
  carregar: () => import("./PreviaDeJogador.jsx"),
});

const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const ESPECTADOR = "espectador";

/** Quem a prévia pode mostrar: a lista da Sala, ou um participante por personagem no mapa e o Espectador. */
export function participantesDaPrevia({ encontro, tokensDoPiso = [], participantes = null } = {}) {
  if (Array.isArray(participantes)) return participantes;
  const tipos = new Map((encontro?.combatentes ?? []).map((c) => [c.id, c.tipo]));
  const out = (tokensDoPiso ?? [])
    .filter((t) => t?.id && (tipos.get(t.id) ?? (t.personagem ? "personagem" : null)) === "personagem")
    .map((t) => ({ id: t.id, rotulo: t.nome ?? t.id, participante: { conta: t.id, papel: "jogador", controla: [t.id] } }));
  out.push({ id: ESPECTADOR, rotulo: "Espectador", participante: { conta: ESPECTADOR, papel: "espectador", controla: [] } });
  return out;
}

/** Uma conta por membro ativo. Uma Sala vazia não inventa participantes locais. */
export function participantesDaSala(membros) {
  return Object.values(membros ?? {}).filter((m) => m?.conta && !m.removido_em && ["jogador", "espectador"].includes(m.papel))
    .map(({ conta, nome, papel, epoca }) => ({ id: conta, rotulo: nome || "Participante", epoca,
      participante: { conta, papel, controla: [] } }));
}

/** Isola memória e portas também quando muda a autorização da conta. */
export function olharDaPrevia(escolhido, delegacoes = []) {
  const { conta, papel } = escolhido.participante;
  const ativas = delegacoes.filter((d) => d?.para === conta && d.encerradaEm == null && !d.intervencao)
    .map((d) => [d.id, d.combatente, d.escopo]);
  return JSON.stringify([conta, papel, escolhido.memoria ?? escolhido.epoca, ativas]);
}

const FRACAO = { inteira: 1, acima_da_metade: 0.75, ate_a_metade: 0.5, ate_um_quarto: 0.25, caida: 0 };

/**
 * Nunca reaproveita a barra exata do Mestre para representar uma faixa ou Só Nome. `previa` é `{ canonico, participante }`: o
 * token que o participante controla vai marcado (`proprio`) como na tela dele, e a névoa também não o cobre aqui.
 */
export function tokensDaPrevia(tokens, projetados = [], previa = null) {
  const { meus } = previa ? controlesDaVista(previa.canonico, previa.participante) : { meus: new Set() };
  const porId = new Map(tokens.map((t) => [t.id, t]));
  return projetados.map(({ combatenteId, nome, x, y, elevacao, barra }) => {
    const t = porId.get(combatenteId);
    const vida = barra?.pvMax > 0 ? barra.pv / barra.pvMax : FRACAO[barra?.faixa] ?? null;
    return { id: combatenteId, nome, x, y, elevacao, vida, lado: t.lado,
      personagem: t.personagem, retrato: t.retrato, ...(t.livre && { livre: true }), abatido: t.abatido, proprio: meus.has(combatenteId) };
  });
}

/** A entrada canônica de `projetarVista` a partir do Encontro local e dos tokens do piso mostrado. */
export function canonicoDaPrevia({ cena, cenaId = cena?.id, piso, encontro, tokensDoPiso = [], resumos = {}, sentidos = {}, sala = null } = {}) {
  const pisoId = ehObjeto(piso) ? piso.id : piso ?? null;
  const porId = new Map((encontro?.combatentes ?? []).map((c) => [c.id, c]));
  const tokens = [];
  const visoes = {};
  const donos = {};
  for (const t of tokensDoPiso ?? []) {
    if (!t?.id) continue;
    const c = porId.get(t.id);
    const tipo = c?.tipo ?? (t.personagem ? "personagem" : "criatura");
    if (sala && c?.dono?.conta) donos[t.id] = c.dono.conta;
    const r = resumos?.[t.id];
    tokens.push({
      id: t.id,
      cenaId: cenaId ?? null,
      piso: pisoId,
      x: t.x,
      y: t.y,
      elevacao: t.elevacao ?? 0,
      lado: t.lado ?? 1,
      escondido: t.escondido === true,
      abatido: t.abatido === true,
      tipo,
      nome: c?.nome ?? t.nome ?? null,
      pv: Number.isInteger(r?.pv) ? r.pv : null,
      pvMax: Number.isInteger(r?.pvMax) ? r.pvMax : null,
      sentidos: sentidos?.[t.id] ?? null,
      ...(sala?.vitaisOcultos?.includes(t.id) ? { vitaisOcultos: true } : {}),
    });
    if (tipo !== "personagem" && typeof c?.visao === "string") visoes[t.id] = c.visao;
  }
  return { cena, piso: pisoId, tokens, visoes, donos, delegacoes: sala?.delegacoes ?? [] };
}

/** O que chegou ao participante, para a lista do painel. */
export function resumoDaPrevia(vista) {
  const el = vista?.area?.elementos;
  return {
    tokens: (vista?.tokens ?? []).map((t) => t.nome ?? t.combatenteId),
    blocos: vista?.blocos?.length ?? 0,
    portas: el?.portas.length ?? 0,
    luzes: el?.luzes.length ?? 0,
    regioes: el?.regioes.length ?? 0,
    notas: el?.notas.length ?? 0,
    paredes: el?.paredes.length ?? 0,
  };
}

const COR_DA_AREA = "#c9a6ff";
const COR_DA_MEMORIA = "#7e8aa6";

/** O desenho da prévia, nas formas de telas/primitivas.js: o contorno de A e as células de M. */
export function formasDaPrevia(vista, celula = 100) {
  if (!vista?.area) return [];
  const largura = Math.max(2, celula * 0.04);
  const out = vista.area.poligono.map((anel) => ({ tipo: "poligono", pontos: anel, cor: COR_DA_AREA, preenchimento: 0.08, largura }));
  const m = vista.area.memoria;
  for (const [linha, c0, c1] of m?.faixas ?? []) {
    out.push({
      tipo: "retangulo",
      pontos: [[c0 * m.celulaPx, linha * m.celulaPx], [(c1 + 1) * m.celulaPx, (linha + 1) * m.celulaPx]],
      cor: COR_DA_MEMORIA,
      preenchimento: 0.12,
      largura: 0,
    });
  }
  return out;
}

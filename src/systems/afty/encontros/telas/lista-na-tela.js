import { useMemo, useState } from "react";
import { Flag, Swords, Trophy } from "lucide-react";
import { KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";

import { ENCONTRO_STATUS } from "../afty-encontro";
import { contagem } from "./pecas-dados";

/* O QUE AS DUAS TELAS DA LISTA DE ENCONTROS COMPARTILHAM (2026-12-28): a `ListaDeEncontros` (Era de Ouro e Eclesiastes) e a aba
   Encontros e Salas (`src/home/encontros-salas/`). Busca, estado, pasta, seleção de vários e a ordem por arrasto, sem desenho.
   Fora dos `.jsx` para o recarregamento rápido do Vite. */

export const STATUS = {
  planejando: { rotulo: "Planejando", icone: Flag, acao: "Abrir" },
  ativo: { rotulo: "Em Combate", icone: Swords, acao: "Retomar" },
  finalizado: { rotulo: "Finalizado", icone: Trophy, acao: "Ver Resumo" },
};
export const ORDEM_STATUS = [ENCONTRO_STATUS.PLANEJANDO, ENCONTRO_STATUS.ATIVO, ENCONTRO_STATUS.FINALIZADO];

export const TODOS = "__todos__";
export const TODAS = "__todas__";
export const SEM_PASTA = "__sem__";

/** "Há 3 h", "Há 2 Dias", e a data depois de uma semana. */
export const quando = (ts) => {
  if (!ts) return "";
  const min = Math.floor((Date.now() - ts) / 60000);
  if (min < 1) return "Agora";
  if (min < 60) return `Há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Há ${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `Há ${contagem(d, "Dia", "Dias")}`;
  return new Date(ts).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
};

/** Pasta que não existe mais conta como Sem Pasta. */
const semPasta = (e, pastasIds) => e.pastaId == null || !pastasIds.has(String(e.pastaId));

/** Quantos Encontros há em cada pasta, com `__sem__` para os sem pasta. */
export function contasDasPastas(encontros, pastas) {
  const ids = new Set(pastas.map((p) => p.id));
  const out = { [SEM_PASTA]: 0 };
  for (const e of encontros) {
    if (semPasta(e, ids)) out[SEM_PASTA] += 1;
    else out[e.pastaId] = (out[e.pastaId] ?? 0) + 1;
  }
  return out;
}

export function filtrarEncontros(encontros, pastas, { busca = "", status = TODOS, pasta = TODAS }) {
  const ids = new Set(pastas.map((p) => p.id));
  const q = busca.trim().toLowerCase();
  return encontros.filter((e) => {
    if (pasta === SEM_PASTA && !semPasta(e, ids)) return false;
    if (pasta !== TODAS && pasta !== SEM_PASTA && String(e.pastaId) !== pasta) return false;
    if (status !== TODOS && e.status !== status) return false;
    return !q || e.nome.toLowerCase().includes(q);
  });
}

/**
 * O estado da lista na tela. `encontros` é o trecho que a tela mostra (a aba nova tira os que já têm Sala aberta). A ordem nova
 * vai pelos ids do que está visível, e o `lista.reordenar` deixa o resto no lugar.
 */
export function useListaNaTela(lista, encontros = lista.encontros) {
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState(TODOS);
  const [pasta, setPasta] = useState(TODAS);
  const [selecionados, setSelecionados] = useState(() => new Set());
  const { pastas } = lista;

  const contas = useMemo(() => contasDasPastas(encontros, pastas), [encontros, pastas]);
  const porStatus = useMemo(() => {
    const out = {};
    for (const e of encontros) out[e.status] = (out[e.status] ?? 0) + 1;
    return out;
  }, [encontros]);
  const visiveis = useMemo(() => filtrarEncontros(encontros, pastas, { busca, status, pasta }), [encontros, pastas, busca, status, pasta]);

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const aoSoltar = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const ids = visiveis.map((e) => e.id);
    lista.reordenar(arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)));
  };

  return {
    busca, setBusca, status, setStatus, pasta, setPasta, contas, porStatus, visiveis, sensores, aoSoltar, selecionados,
    pastaEscolhida: pasta !== TODAS && pasta !== SEM_PASTA ? pasta : null,
    filtrando: !!busca || status !== TODOS || pasta !== TODAS,
    limparFiltros: () => { setBusca(""); setStatus(TODOS); setPasta(TODAS); },
    selVivos: visiveis.filter((e) => selecionados.has(e.id)).map((e) => e.id),
    selecionar: (id) => setSelecionados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    limparSelecao: () => setSelecionados(new Set()),
  };
}

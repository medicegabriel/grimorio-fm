import React, { useMemo, useState } from "react";

import CombatTracker from "../../../components/CombatTracker";
import { getOriginDefenseItems } from "../../../components/fm-origens";
import BandejaDeRolagens252 from "./BandejaDeRolagens252";
import { comExplosaoEmCadeia } from "./rolagem-252";
import { useRolagens252 } from "./usar-rolagens-252";

const imunidadeEspiritual = (item) => item?.source === "origin" && item.originKey === "imunidades_espirituais";

function fichaParaExibir(ficha) {
  const imunidades = ficha.defenses?.imunidades;
  const legada = (item) => imunidadeEspiritual(item) && item.tipo === "venenoso";
  if (!Array.isArray(imunidades) || !imunidades.some(legada)) return ficha;

  const atual = getOriginDefenseItems(ficha.core?.origin ?? {}, ficha.core).imunidades.find(imunidadeEspiritual);
  if (!atual) return ficha;
  return {
    ...ficha,
    defenses: {
      ...ficha.defenses,
      imunidades: imunidades.map((item) => legada(item) ? { ...item, tipo: atual.tipo } : item),
    },
  };
}

/**
 * A ficha da Criatura do `/` com rolagem (2026-11-23, feedback do lançamento).
 *
 * É a tela `tracker` do `App.jsx`, carregada sob demanda no lugar do `CombatTracker` puro. Ela passa o `onRolar` (a
 * exceção de Forma 1 no `CombatTracker` e no `CombatantPanel`, registrada no AGENTS.md, seção 6) e desenha a bandeja
 * com o resultado. Sem esta casca, a ficha da 2.5.2 segue exatamente como era: nenhum botão de rolar aparece.
 */
export default function CriaturaComRolagem252({ creature, onUpdate, ...props }) {
  const { rolagens, modo, setModo, rolar, limpar } = useRolagens252();
  // Na consulta ao compêndio, os ajustes do painel duram só até sair da ficha.
  const [consulta, setConsulta] = useState(null);
  const original = consulta ?? creature;
  const exibida = useMemo(() => fichaParaExibir(original), [original]);
  const atualizar = (patch) => {
    // O rótulo de origem vem do catálogo atual e pertence apenas à apresentação.
    (onUpdate ?? setConsulta)(patch.defenses === exibida.defenses && exibida !== original
      ? { ...patch, defenses: original.defenses }
      : patch);
  };
  return (
    <>
      <CombatTracker {...props} creature={exibida} onUpdate={atualizar} onRolar={(pedido) => rolar(comExplosaoEmCadeia(pedido, exibida))} />
      <BandejaDeRolagens252 rolagens={rolagens} modo={modo} onModo={setModo} onLimpar={limpar} />
    </>
  );
}

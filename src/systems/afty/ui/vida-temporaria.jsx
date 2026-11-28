import React, { useState } from "react";
import { X, AlertTriangle } from "lucide-react";

import {
  avisoDePvTemporarioManual, darPvTemporarioManual, pvTempManual, removePvTemporarioManual,
} from "../ficha/ficha-sessao";

/**
 * O controle de Vida Temporária à mão da Ficha Clássica (2026-11-27). A Ficha G2, o Encontro e a Sala usam o painel de
 * Vida (`ficha/efeitos/pecas.jsx`), que chama os mesmos verbos de `ficha-sessao.js`. Nada aqui calcula regra.
 */
export default function ControleVidaTemporaria({ sessao, hpMax, onSessao }) {
  const [valor, setValor] = useState("");
  /* O aviso vale enquanto o valor dado à mão for o do momento em que nasceu: um dano depois dele o apaga. */
  const [aviso, setAviso] = useState(null);
  const manual = pvTempManual(sessao);
  const n = Math.max(0, Math.trunc(Number(valor) || 0));
  const dar = () => {
    if (!n) return;
    const texto = avisoDePvTemporarioManual(sessao, n, hpMax);
    const marca = pvTempManual(darPvTemporarioManual(sessao, n, hpMax));
    setAviso(texto ? { texto, marca } : null);
    onSessao((s) => darPvTemporarioManual(s, n, hpMax));
    setValor("");
  };
  return (
    <div className="flex flex-wrap items-center gap-2 pb-2 text-sm">
      <label className="flex items-center gap-2">
        <span>Vida Temporária</span>
        <input
          className="afty-campo text-center" inputMode="numeric" placeholder="0" value={valor}
          style={{ width: "5rem", height: "2rem", borderRadius: "0.375rem", border: "1px solid var(--afty-borda-forte)", background: "var(--afty-poco)" }}
          onChange={(e) => { setValor(e.target.value.replace(/[^\d]/g, "")); setAviso(null); }}
          onKeyDown={(e) => { if (e.key === "Enter") dar(); }}
        />
      </label>
      <button type="button" className="afty-botao" disabled={!n} onClick={dar} aria-label="Dar Vida Temporária" title="Vale o maior valor dado à mão, até metade do PV máximo">Dar</button>
      {manual > 0 && (
        <button type="button" className="afty-botao" onClick={() => { setAviso(null); onSessao(removePvTemporarioManual); }} aria-label="Zerar o Ajuste Manual" title="Zerar o Ajuste Manual">
          <X className="w-4 h-4" aria-hidden="true" />Zerar {manual}
        </button>
      )}
      {aviso && aviso.marca === manual && (
        <span className="flex items-center gap-1" role="status" style={{ color: "var(--afty-aviso)" }}>
          <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden="true" />{aviso.texto}
        </span>
      )}
    </div>
  );
}

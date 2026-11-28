/**
 * Os campos pequenos do Criar Homebrew. Rótulo em cima, controle embaixo, e o
 * botão `afty-botao` do resto do criador.
 */
import { AlertTriangle, ChevronDown } from "lucide-react";

/* O mesmo campo do criador (`components/builder-controls.jsx`), escrito aqui porque a pasta
   `components/` é só leitura e o `afty-campo` só ganha borda dentro da Ficha. */
export const CAMPO = "hb-campo h-9 bg-slate-950 border border-slate-700 rounded-lg px-2 text-sm text-white focus:border-purple-500 transition-colors";

export function Rotulo({ children }) {
  return <span className="hb-rotulo">{children}</span>;
}

export function MensagemHomebrew({ children, erro = false, id }) {
  return (
    <span id={id} className="hb-mensagem" data-erro={erro || undefined}>
      <AlertTriangle aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

export function Texto({ rotulo, valor, onChange, maximo, largo = false, id, obrigatorio, erroId, onBlur }) {
  return (
    <label className={`flex flex-col gap-0.5 ${largo ? "flex-1 min-w-[12rem]" : "min-w-[9rem]"}`}>
      <Rotulo>{rotulo}{obrigatorio && <span aria-hidden="true"> *</span>}</Rotulo>
      <input
        id={id}
        type="text"
        className={CAMPO}
        required={obrigatorio}
        aria-invalid={erroId ? true : undefined}
        aria-describedby={erroId}
        value={valor ?? ""}
        maxLength={maximo}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
    </label>
  );
}

export function AreaTexto({ rotulo, valor, onChange, linhas = 3 }) {
  return (
    <label className="flex flex-col gap-0.5 w-full">
      <Rotulo>{rotulo}</Rotulo>
      <textarea
        rows={linhas}
        className="hb-campo w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-[13px] leading-relaxed text-white focus:border-purple-500 resize-y"
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

export function Numero({ rotulo, valor, onChange, min, max, step = 1 }) {
  return (
    <label className="flex flex-col gap-0.5">
      <Rotulo>{rotulo}</Rotulo>
      <input
        type="number" inputMode="numeric" min={min} max={max} step={step}
        className={`${CAMPO} w-20 tabular-nums`}
        value={valor ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
      />
    </label>
  );
}

export function Escolha({ rotulo, valor, onChange, opcoes }) {
  return (
    <label className="flex flex-col gap-0.5 min-w-[8rem]">
      <Rotulo>{rotulo}</Rotulo>
      <span className="hb-seletor">
        <select className={CAMPO} value={valor ?? ""} onChange={(e) => onChange(e.target.value)}>
          {opcoes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <ChevronDown aria-hidden="true" />
      </span>
    </label>
  );
}

export function Marcar({ rotulo, valor, onChange }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[12px] text-slate-300 min-h-[28px]">
      <input type="checkbox" checked={!!valor} onChange={(e) => onChange(e.target.checked)} />
      {rotulo}
    </label>
  );
}

/** Uma linha de campos que quebra no celular. */
export function Linha({ children }) {
  return <div className="flex flex-wrap items-end gap-2">{children}</div>;
}

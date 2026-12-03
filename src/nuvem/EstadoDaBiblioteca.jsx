import { AlertTriangle, Cloud, RefreshCw } from "lucide-react";

export default function EstadoDaBiblioteca({ leitura, onContinuar, conta }) {
  const falhou = leitura === "falhou";
  const Icone = falhou ? AlertTriangle : Cloud;
  return (
    <div className={onContinuar ? "min-h-[60vh] grid place-items-center p-6" : "mx-auto max-w-7xl px-4 py-3"}>
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100">
        <div role={falhou ? "alert" : "status"} className="flex items-center gap-2 text-sm font-semibold">
          <Icone className={falhou ? "size-5 shrink-0 text-amber-400" : "size-5 shrink-0 text-slate-400"} aria-hidden="true" />
          {falhou ? "Fichas da Nuvem Não Carregaram" : "Carregando Fichas da Nuvem"}
        </div>
        {falhou && (
          <button type="button" onClick={() => location.reload()}
            className="inline-flex items-center gap-2 min-h-11 px-3 rounded-lg bg-purple-800 hover:bg-purple-700 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-purple-500">
            <RefreshCw className="size-4" aria-hidden="true" />
            Tentar de Novo
          </button>
        )}
        {onContinuar ? (
          <button type="button" onClick={onContinuar}
            className="min-h-11 px-3 rounded-lg border border-slate-700 text-sm font-semibold text-slate-200 hover:text-white focus-visible:outline-2 focus-visible:outline-purple-500">
            Continuar no Aparelho
          </button>
        ) : <span className="text-sm text-slate-300">Fichas deste Aparelho</span>}
        {conta}
      </div>
    </div>
  );
}

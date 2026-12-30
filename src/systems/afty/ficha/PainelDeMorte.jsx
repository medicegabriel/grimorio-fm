import React, { useState } from "react";
import { AlertTriangle, Dices, HeartPulse } from "lucide-react";

import { CD_TESTE_DE_MORTE, FALHAS_PARA_MORRER, SUCESSOS_PARA_ESTABILIZAR, avisoDoVital } from "./ficha-vital";
import { estabilizaPorMedicina } from "./ficha-morte";
import { cdParaEstabilizar, medicinaDaFicha, podeRolarMorte, rolaMorteDaFicha, socorreAliado } from "./ficha-morte-mesa";
import { novaOperacao } from "./ficha-uso";
import { sinalDe } from "../ui/formato";

/**
 * AS PORTAS DA MORTE NA TELA (feedback do leer, 2026-12-23): o teste do turno e a Medicina com a CD à vista, na ficha de quem
 * caiu, e os aliados caídos na ficha de quem pode socorrer (só no Encontro, que entrega `cdMedicina` em cada alvo).
 * Some quando ninguém está caído. Compartilhado pela Ficha G2, a Clássica e o painel do Encontro.
 */
export default function PainelDeMorte({ sessao, derived, onSessao, modo = "normal", alvos = [], onOperacaoAlvo = null, soLeitura = false, className = "" }) {
  const [erro, setErro] = useState(null);
  const cd = cdParaEstabilizar(sessao);
  const caidos = onOperacaoAlvo && cd == null ? (alvos ?? []).filter((a) => a.cdMedicina != null) : [];
  const morto = sessao.vital?.estado === "morto";
  if (cd == null && !morto && !caidos.length) return null;
  const pedido = () => ({ opId: novaOperacao(), registraAcao: true });
  const aplica = (r) => { setErro(r?.erro ?? null); if (r?.aplicado) onSessao(() => r.sessao); };
  const medicina = medicinaDaFicha(derived);
  const pode = podeRolarMorte(sessao);
  const saldo = sessao.vital?.saldo ?? 0;
  return (
    <section className={`afty-card p-3 space-y-2 ${className}`} aria-label="Portas da Morte" data-afty-morte="">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
        <span className="inline-flex items-center gap-1 font-semibold" style={{ color: "var(--afty-aviso)" }}>
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
          {morto ? avisoDoVital(sessao.vital) : cd != null ? "Portas da Morte" : "Aliado nas Portas da Morte"}
        </span>
        {cd != null && (
          <>
            {saldo > 0 && <span><b className="afty-valor">{saldo}</b> PV Negativos</span>}
            <span>Sucessos <b className="afty-valor">{sessao.vital.sucessos}/{SUCESSOS_PARA_ESTABILIZAR}</b></span>
            <span>Falhas <b className="afty-valor">{sessao.vital.falhas}/{FALHAS_PARA_MORRER}</b></span>
          </>
        )}
      </div>
      {cd != null && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          <span className="inline-flex items-center gap-2">
            Teste de Morte <b className="afty-valor">CD {CD_TESTE_DE_MORTE}</b>
            {!soLeitura && (
              <button type="button" className="afty-botao" disabled={!pode} title={pode ? "Rolar Teste de Morte" : "Abre no Começo do Turno"}
                onClick={() => aplica(rolaMorteDaFicha(sessao, derived, { modo }, pedido()))}>
                <Dices className="w-4 h-4" aria-hidden="true" />Rolar
              </button>
            )}
          </span>
          <span className="inline-flex items-center gap-2">
            Medicina <b className="afty-valor">CD {cd}</b>
            {!soLeitura && (
              <button type="button" className="afty-botao" title="Um Aliado Passou no Teste de Medicina"
                onClick={() => aplica(estabilizaPorMedicina(sessao, derived, { sucesso: true }, pedido()))}>
                <HeartPulse className="w-4 h-4" aria-hidden="true" />Estabilizar
              </button>
            )}
          </span>
        </div>
      )}
      {caidos.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-2 text-[13px]" data-afty-caido={a.id}>
          <span className="font-semibold">{a.nome}</span>
          <span>Medicina <b className="afty-valor">CD {a.cdMedicina}</b></span>
          <button type="button" className="afty-botao" disabled={!medicina} title="Ação Comum, a 1,5 m" onClick={() => {
            const p = pedido();
            const r = onOperacaoAlvo(a.id, (s, d, sa, da) => socorreAliado(s, d, sa, da, { nome: a.nome, modo }, p));
            setErro(r?.erro ?? null);
          }}>
            <HeartPulse className="w-4 h-4" aria-hidden="true" />Estabilizar {medicina ? sinalDe(medicina.bonus) : ""}
          </button>
        </div>
      ))}
      {erro && <p className="flex items-center gap-1 text-[12px] m-0" role="alert" style={{ color: "var(--afty-aviso)" }}><AlertTriangle className="w-3 h-3" aria-hidden="true" />{erro}</p>}
    </section>
  );
}

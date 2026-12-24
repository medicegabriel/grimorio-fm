import React, { useState } from "react";
import { AlertTriangle, Dices } from "lucide-react";

import { gastaDadosDeVida } from "./ficha-dados-vida";
import { dadosVidaDoConteudo } from "./ficha-conteudo-uso";
import { usandoEmMesa } from "./ficha-modo-mesa";
import { novaOperacao } from "./ficha-uso";
import { sinalDe } from "../ui/formato";

/**
 * GASTAR DADOS DE VIDA (feedback do Pato, 2026-12-23): a pilha por Especialização e o gasto do descanso curto (p.335), junto da
 * Vida na Ficha G2 e na Clássica. A regra inteira é de `ficha-dados-vida.js`, e quem devolve os dados é o Descansar de sempre.
 * Sem pilha (o Eclesiastes, a criatura sem Especialização) não desenha nada.
 */
export default function DadosDeVida({ sessao, derived, onSessao, onCurou = null, className = "" }) {
  const [quantos, setQuantos] = useState({});
  const [retorno, setRetorno] = useState(null);
  const { pilha, modCon } = dadosVidaDoConteudo(sessao, derived);
  if (!pilha.length) return null;
  const emCombate = !usandoEmMesa(sessao) && !!sessao.combate?.ativo;
  const travado = emCombate || sessao.hpAtual >= derived.hp;
  const gastar = (classeId, quantidade) => {
    /* O sorteio sai antes: o `atualiza` pode rodar a função mais de uma vez, e as duas têm de dar o mesmo resultado. */
    const sorteio = Array.from({ length: quantidade }, () => Math.random());
    const pedido = { opId: novaOperacao() };
    const roda = (s) => {
      let i = 0;
      return gastaDadosDeVida(s, derived, { classeId, quantidade, treinamentos: { resistencia: derived.conteudoTreinos?.resistencia ?? 0 },
        rng: () => sorteio[i++] }, pedido);
    };
    const r = roda(sessao);
    setRetorno(r.aplicado ? { cura: r.cura } : { erro: r.erro });
    if (!r.aplicado) return;
    onSessao((s) => roda(s).sessao);
    onCurou?.(r.sessao.hpAtual - sessao.hpAtual);
    setQuantos((q) => ({ ...q, [classeId]: 1 }));
  };
  return (
    <section className={`text-[13px] ${className}`} aria-label="Dados de Vida" data-afty-dados-vida="">
      <div className="flex items-baseline justify-between gap-2">
        <span className="afty-rotulo">Dados de Vida</span>
        {retorno?.cura != null && <span role="status">Curou <b className="afty-valor">{retorno.cura}</b></span>}
      </div>
      {/* Uma grade só para todas as linhas: campo e botão caem nas mesmas colunas, com a largura do maior botão. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-1.5 gap-y-1.5 mt-1.5">
        {pilha.map((c) => {
          const n = Math.min(Math.max(1, quantos[c.id] ?? 1), Math.max(1, c.restantes));
          const fixo = n * modCon;
          return (
            <div key={c.id} className="contents" data-pilha={c.id}>
              <span className="min-w-0 leading-tight">{c.nome}<b className="afty-valor block whitespace-nowrap">{c.restantes}/{c.total} d{c.faces}</b></span>
              <input type="number" className="afty-campo text-center" min="1" max={c.restantes} value={n} disabled={travado || !c.restantes}
                aria-label={`Quantos Dados de ${c.nome}`}
                style={{ flex: "none", width: "3rem", height: "auto", alignSelf: "stretch", borderRadius: "0.375rem", border: "1px solid var(--afty-borda-forte)", background: "var(--afty-poco)" }}
                onChange={(e) => setQuantos((q) => ({ ...q, [c.id]: Math.trunc(Number(e.target.value)) || 1 }))} />
              <button type="button" className="afty-botao self-stretch justify-start! whitespace-nowrap" disabled={travado || !c.restantes} aria-label={`Gastar Dados de Vida de ${c.nome}`}
                onClick={() => gastar(c.id, n)}>
                <Dices className="w-4 h-4" aria-hidden="true" />Gastar {n}d{c.faces}{fixo ? sinalDe(fixo) : ""}
              </button>
            </div>
          );
        })}
      </div>
      {(retorno?.erro || emCombate) && (
        <div className="flex items-center gap-1 mt-1.5 text-[12px]" role={retorno?.erro ? "alert" : undefined} style={{ color: "var(--afty-aviso)" }}>
          <AlertTriangle className="w-3 h-3 flex-shrink-0" aria-hidden="true" />{retorno?.erro ?? "Pede Fora de Combate"}
        </div>
      )}
    </section>
  );
}

import { useState } from "react";
import { pedidoAcerto, pedidoDano, pedidoFeitico } from "../../afty/ficha/abas-g2/rolagens-acoes";
import { combateCombatente, temPoderCombatente } from "./combate";
import {
  PROPRIEDADES_PESSOAIS, ELEMENTOS_PESSOAIS, ajusteAcertoGolpePessoal, alcanceExtraGolpePessoal, confirmaGolpePessoal, conjuraGolpePessoal,
  consomeDanoGolpePessoal, consomeElementoGolpePessoal, custoGolpePessoal, desferirGolpePessoal, feiticosDoGolpePessoal, salvaGolpePessoal,
} from "./golpe-pessoal";

export default function PainelGolpePessoal({ derived, sessao, onSessao, rolar }) {
  const [rascunho, setRascunho] = useState(null);
  const [interludio, setInterludio] = useState(false);
  const [reforcar, setReforcar] = useState(false);
  if (!temPoderCombatente(derived, "c007")) return null;
  const estado = combateCombatente(sessao);
  const config = estado.golpePessoal;
  const golpe = estado.golpeEmCurso;
  const armas = derived.dano?.entradas ?? [];
  const arma = armas.find((a) => a.id === config?.armaId);
  const armaDoGolpe = armas.find((a) => a.id === golpe?.armaId);
  const feiticos = feiticosDoGolpePessoal(derived);
  const feitico = feiticos.find((f) => f.id === golpe?.feiticoId);
  const podeConfigurar = !config || derived.nd > config.nivel;
  const executar = (s) => desferirGolpePessoal(s, derived, arma, { reforcar });
  const conjurar = (s) => conjuraGolpePessoal(s, derived, feitico?.id);
  const iniciarConfiguracao = (porInterludio) => {
    setRascunho(config ?? { armaId: armas[0]?.id ?? "", propriedades: {}, elementos: {}, feiticoId: "" });
    setInterludio(porInterludio);
  };
  const salvar = () => {
    onSessao((s) => salvaGolpePessoal(s, derived, rascunho, { interludio }));
    setRascunho(null);
  };
  const executarGolpe = () => {
    const pedido = pedidoAcerto(arma);
    const { letal, preciso, amplo, longo } = config.propriedades;
    const alcanceExtra = alcanceExtraGolpePessoal(arma);
    rolar({ ...pedido, rotulo: "Golpe Pessoal", bonus: pedido.bonus + ajusteAcertoGolpePessoal(config),
      ...(letal ? { margem: Math.max(2, (pedido.margem ?? 20) - 1) } : {}),
      ...(preciso ? { modo: "vantagem" } : {}),
      detalhe: [amplo && "+1 alvo", longo && `+${alcanceExtra} m`].filter(Boolean).join(" · "),
    }, executar);
  };
  const rolarDanoDoGolpe = () => {
    const pedido = pedidoDano(armaDoGolpe, golpe.critico ? "critico" : "normal");
    const grupos = [...(pedido.grupos ?? [])];
    if (golpe.propriedades.atroz) grupos.push({ nome: "Atroz", dados: 1, faces: 12, tipoDano: armaDoGolpe.tipoDano });
    const ignoraRD = 2 * Number(golpe.propriedades.penetrante ?? 0);
    rolar({ ...pedido, rotulo: "Golpe Pessoal · Dano", grupos,
      golpePessoal: { tipoDano: armaDoGolpe.tipoDano, ignoraRD },
      detalhe: ignoraRD ? `Ignora ${ignoraRD} RD` : null,
    }, consomeDanoGolpePessoal);
  };
  const conjurarFeitico = () => {
    const rolagens = feitico.rolagens.filter((r) => !r.continuacao);
    if (!rolagens.length) {
      onSessao(conjurar);
      return;
    }
    const primeira = rolar(pedidoFeitico(feitico, rolagens[0], 0, rolagens.length), conjurar);
    if (primeira) rolagens.slice(1).forEach((r, i) => rolar(pedidoFeitico(feitico, r, i + 1, rolagens.length)));
  };
  return <section className="afty-card mb-3 space-y-2 p-3" aria-label="Golpe Pessoal">
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="m-0 text-sm font-semibold">Golpe Pessoal</h3>
      {arma && <span className="afty-chip">{arma.nome} · {custoGolpePessoal(config, arma)} PP</span>}
      {!rascunho && <button type="button" className="afty-botao" disabled={!armas.length}
        onClick={() => iniciarConfiguracao(!podeConfigurar)}>{podeConfigurar ? "Configurar" : "Reconstruir por interlúdio"}</button>}
    </div>
    {rascunho && <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm">Arma
        <select className="afty-input" value={rascunho.armaId} onChange={(e) => setRascunho({ ...rascunho, armaId: e.target.value })}>
          {armas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
      </label>
      {PROPRIEDADES_PESSOAIS.map((p) => p.repetivel ? (
        <label key={p.id} className="flex items-center gap-2 text-sm"
          title={p.acerto ? `${p.acerto} no Acerto e crédito de ${-p.custo} PP por aplicação` : undefined}>{p.nome}
          <input type="number" min="0" max={p.maximo} className="afty-input w-16" value={rascunho.propriedades[p.id] ?? 0}
            onChange={(e) => {
              const valor = e.target.value;
              const vezes = p.maximo == null || valor === "" ? valor : Math.max(0, Math.min(p.maximo, Math.trunc(Number(valor) || 0)));
              setRascunho({ ...rascunho, propriedades: { ...rascunho.propriedades, [p.id]: vezes } });
            }} />
        </label>
      ) : <button key={p.id} type="button" className="afty-botao" aria-pressed={!!rascunho.propriedades[p.id]}
        onClick={() => setRascunho({ ...rascunho, propriedades: { ...rascunho.propriedades, [p.id]: !rascunho.propriedades[p.id] } })}>{p.nome}</button>)}
      {Object.entries(ELEMENTOS_PESSOAIS).map(([id, nome]) => <label key={id} className="flex items-center gap-2 text-sm">{nome}
        <input type="number" min="0" className="afty-input w-16" value={rascunho.elementos[id] ?? 0}
          onChange={(e) => setRascunho({ ...rascunho, elementos: { ...rascunho.elementos, [id]: e.target.value } })} />
      </label>)}
      {rascunho.propriedades.conjurador && <label className="flex items-center gap-2 text-sm">Feitiço
        <select className="afty-input" value={rascunho.feiticoId} onChange={(e) => setRascunho({ ...rascunho, feiticoId: e.target.value })}>
          <option value="">Selecionar</option>
          {feiticos.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
        </select>
      </label>}
      <span className="afty-chip">{custoGolpePessoal(rascunho, armas.find((a) => a.id === rascunho.armaId))} PP</span>
      <button type="button" className="afty-botao" disabled={salvaGolpePessoal(sessao, derived, rascunho, { interludio }) === sessao}
        onClick={salvar}>{interludio ? "Confirmar interlúdio" : "Salvar"}</button>
      <button type="button" className="afty-botao" onClick={() => setRascunho(null)}>Cancelar</button>
    </div>}
    {arma && !rascunho && <div className="flex flex-wrap items-center gap-2">
      {temPoderCombatente(derived, "c190") && !estado.autossuficienteUsado
        && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reforcar}
          onChange={(e) => setReforcar(e.target.checked)} />Autossuficiente · 12 PP</label>}
      <button type="button" className="afty-botao" disabled={executar(sessao) === sessao} onClick={executarGolpe}>Desferir golpe</button>
    </div>}
    {golpe?.acertou === null && <div className="flex flex-wrap gap-2">
      <button type="button" className="afty-botao" onClick={() => onSessao((s) => confirmaGolpePessoal(s, true))}>Acertou</button>
      <button type="button" className="afty-botao" onClick={() => onSessao((s) => confirmaGolpePessoal(s, true, true))}>Crítico</button>
      <button type="button" className="afty-botao" onClick={() => onSessao((s) => confirmaGolpePessoal(s, false))}>Errou</button>
    </div>}
    {golpe?.acertou && <div className="flex flex-wrap gap-2">
      <button type="button" className="afty-botao" disabled={!armaDoGolpe || golpe.danoRolado} onClick={rolarDanoDoGolpe}>Dano do golpe</button>
      {golpe.danoRolado && Object.entries(ELEMENTOS_PESSOAIS).filter(([id]) => Number(golpe.elementos?.[id]) > 0)
        .map(([id, nome]) => <button key={id} type="button" className="afty-botao"
          disabled={golpe.elementosRolados?.includes(id)}
          onClick={() => rolar({ tipo: "dano", rotulo: `Elemental · ${nome}`, dados: Number(golpe.elementos[id]),
            faces: 12, golpePessoal: { tipoDano: id } }, (s) => consomeElementoGolpePessoal(s, id))}>{nome} · Elemental</button>)}
      {feitico && golpe.propriedades.conjurador && <button type="button" className="afty-botao"
        disabled={conjurar(sessao) === sessao} onClick={conjurarFeitico}>{feitico.nome} · {feitico.custoPE} PE</button>}
    </div>}
  </section>;
}

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { combateCombatente, temPoderCombatente } from "./combate";
import {
  PROPRIEDADES_PESSOAIS, ELEMENTOS_PESSOAIS, custoGolpePessoal, feiticosDoGolpePessoal, salvaGolpePessoal,
} from "./golpe-pessoal";
import "../controles-combate.css";
import "./golpe-pessoal.css";

export default function PainelGolpePessoal({ derived, sessao, onSessao }) {
  const [rascunho, setRascunho] = useState(null);
  const [interludio, setInterludio] = useState(false);
  if (!temPoderCombatente(derived, "c007")) return null;
  const estado = combateCombatente(sessao);
  const config = estado.golpePessoal;
  const armas = derived.dano?.entradas ?? [];
  const arma = armas.find((a) => a.id === config?.armaId);
  const feiticos = feiticosDoGolpePessoal(derived);
  const podeConfigurar = !config || derived.nd > config.nivel;
  const iniciarConfiguracao = (porInterludio) => {
    setRascunho(config ?? { armaId: armas[0]?.id ?? "", propriedades: {}, elementos: {}, feiticoId: "" });
    setInterludio(porInterludio);
  };
  const salvar = () => {
    onSessao((s) => salvaGolpePessoal(s, derived, rascunho, { interludio }));
    setRascunho(null);
  };
  return <details className="afty-card ecl-golpe-pessoal ecl-apoio" aria-label="Golpe Pessoal">
    <summary className="ecl-apoio-resumo">
      <ChevronDown aria-hidden="true" size={16} />
      <h3 className="afty-card-titulo m-0">Golpe Pessoal</h3>
      {arma && <span className="ecl-apoio-estado">
        <span className="min-w-0 truncate afty-rotulo">{arma.nome}</span>
        <span className="afty-valor text-xs whitespace-nowrap">{custoGolpePessoal(config, arma, derived)} PP</span>
      </span>}
    </summary>
    <div className="ecl-apoio-corpo">
      {!rascunho ? <button type="button" className="afty-botao" disabled={!armas.length}
        onClick={() => iniciarConfiguracao(!podeConfigurar)}>{podeConfigurar ? "Configurar" : "Reconstruir por Interlúdio"}</button>
        : <div className="grid gap-4">
          <label className="ecl-golpe-arma grid min-w-0 gap-1">
            <span className="afty-rotulo">Arma</span>
            <select className="afty-campo ecl-campo" value={rascunho.armaId}
              onChange={(e) => setRascunho({ ...rascunho, armaId: e.target.value })}>
              {armas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </label>
          <div className="ecl-golpe-grupos grid items-start gap-4">
            <fieldset className="min-w-0">
              <legend className="afty-card-titulo mb-2">Propriedades</legend>
              <div className="ecl-golpe-opcoes grid grid-cols-2 gap-2">
                {PROPRIEDADES_PESSOAIS.filter((p) => !p.repetivel).map((p) => (
                  <button key={p.id} type="button" className="afty-botao" aria-pressed={!!rascunho.propriedades[p.id]}
                    onClick={() => setRascunho({ ...rascunho,
                      propriedades: { ...rascunho.propriedades, [p.id]: !rascunho.propriedades[p.id] },
                    })}>{p.nome}</button>
                ))}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {PROPRIEDADES_PESSOAIS.filter((p) => p.repetivel).map((p) => (
                  <label key={p.id} className="grid min-w-0 gap-1"
                    title={p.acerto ? `${p.acerto} no Acerto e crédito de ${-p.custo} PP por aplicação` : undefined}>
                    <span className="afty-rotulo">{p.nome}</span>
                    <input type="number" min="0" max={p.maximo} inputMode="numeric" className="afty-campo ecl-campo"
                      value={rascunho.propriedades[p.id] ?? 0} onChange={(e) => {
                        const valor = e.target.value;
                        const vezes = p.maximo == null || valor === "" ? valor : Math.max(0, Math.min(p.maximo, Math.trunc(Number(valor) || 0)));
                        setRascunho({ ...rascunho, propriedades: { ...rascunho.propriedades, [p.id]: vezes } });
                      }} />
                  </label>
                ))}
              </div>
              {rascunho.propriedades.conjurador && <label className="mt-3 grid min-w-0 gap-1">
                <span className="afty-rotulo">Feitiço</span>
                <select className="afty-campo ecl-campo" value={rascunho.feiticoId}
                  onChange={(e) => setRascunho({ ...rascunho, feiticoId: e.target.value })}>
                  <option value="">Selecionar</option>
                  {feiticos.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
              </label>}
            </fieldset>
            <fieldset className="min-w-0">
              <legend className="afty-card-titulo mb-2">Dados Elementais</legend>
              <div className="ecl-golpe-elementos grid grid-cols-2 gap-2">
                {Object.entries(ELEMENTOS_PESSOAIS).map(([id, nome]) => (
                  <label key={id} className="grid min-w-0 gap-1">
                    <span className="afty-rotulo">{nome}</span>
                    <input type="number" min="0" inputMode="numeric" className="afty-campo ecl-campo"
                      value={rascunho.elementos[id] ?? 0}
                      onChange={(e) => setRascunho({ ...rascunho, elementos: { ...rascunho.elementos, [id]: e.target.value } })} />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <footer className="ecl-golpe-rodape flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-3">
            <div className="flex items-baseline gap-2">
              <span className="afty-rotulo">Custo</span>
              <output className="afty-valor">{custoGolpePessoal(rascunho, armas.find((a) => a.id === rascunho.armaId), derived)} PP</output>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="afty-botao" onClick={() => setRascunho(null)}>Cancelar</button>
              <button type="button" className="afty-botao" data-afty-tom="destaque"
                disabled={salvaGolpePessoal(sessao, derived, rascunho, { interludio }) === sessao}
                onClick={salvar}>{interludio ? "Confirmar Interlúdio" : "Salvar"}</button>
            </div>
          </footer>
        </div>}
    </div>
  </details>;
}

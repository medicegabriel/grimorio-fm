import { useState } from "react";
import { ajustesPercursoCombatente, limitePistasExplorador, pistasExplorador, registraPistaExplorador } from "./explorador";

export default function PainelPercursoCombatente({ derived, sessao, onSessao }) {
  const [base, setBase] = useState("");
  const [lugar, setLugar] = useState("");
  const [pista, setPista] = useState("");
  const [dominio, setDominio] = useState(true);
  const { corrida, investida } = ajustesPercursoCombatente(derived);
  const limite = limitePistasExplorador(derived, dominio);
  const podeRegistrarPistas = limitePistasExplorador(derived, true) > 0;
  if (!corrida && investida == null && !podeRegistrarPistas) return null;
  const pistas = pistasExplorador(sessao, lugar, dominio);
  return <section className="grid gap-2" aria-label="Percurso e Exploração">
    {investida != null && <output className="afty-rotulo">Bater e Correr · +{investida} m na Investida</output>}
    {corrida && <div className="flex flex-wrap gap-2 items-end">
      <label className="grid gap-1"><span className="afty-rotulo">Distância de Correr Sem o Bônus</span>
        <input className="afty-campo ecl-campo" type="number" min="0" step="any" value={base} onChange={(e) => setBase(e.target.value)} />
      </label>
      <output className="afty-rotulo">{base === "" ? `+${corrida.metros}` : Number(base) + corrida.metros} m · +{corrida.teste} no Teste
        {corrida.ignoraTerreno && " · Ignora Terreno Difícil"}</output>
    </div>}
    {podeRegistrarPistas && <details>
      <summary className="afty-rotulo">Pistas de Exploração</summary>
      <div className="grid gap-2 pt-2">
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={dominio} onChange={(e) => setDominio(e.target.checked)} />Domínio Inato</label>
        <label className="grid gap-1"><span className="afty-rotulo">Lugar</span>
          <input className="afty-campo ecl-campo" maxLength={120} value={lugar} onChange={(e) => setLugar(e.target.value)} />
        </label>
        {pistas.map((item) => <p key={item.evento} className="m-0 text-sm wrap-anywhere">{item.texto}</p>)}
        <label className="grid gap-1"><span className="afty-rotulo">Informação do Narrador</span>
          <input className="afty-campo ecl-campo" maxLength={500} value={pista} onChange={(e) => setPista(e.target.value)} />
        </label>
        <button type="button" className="afty-botao justify-self-start" disabled={!lugar.trim() || !pista.trim() || pistas.length >= limite}
          onClick={() => {
            const evento = globalThis.crypto.randomUUID();
            onSessao((s) => registraPistaExplorador(s, derived, lugar, dominio, pista, evento)); setPista("");
          }}>Registrar Pista · {pistas.length}/{limite}</button>
      </div>
    </details>}
  </section>;
}

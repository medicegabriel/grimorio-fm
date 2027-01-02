import GolpePessoalNaArma from "./combatente/GolpePessoalNaArma";
import { ALVOS_MIRA_DESTRUTIVA, CUSTO_CARGA_AMALDICOADA } from "./combatente/pistoleiro";
import "./controles-combate.css";

function OpcoesDisparo({ ataque }) {
  const p = ataque.opcoesDisparo;
  if (!p) return null;
  const mudar = (campo, valor) => ataque.setDisparo({ ...ataque.disparo, [campo]: valor });
  const opcoes = [[p.adjacente, "adjacente", "Alvo Adjacente"], [p.ruptura, "ruptura", "Ruptura · 3 PE"],
    [p.absoluto, "absoluto", "Disparo Absoluto · 3 PP"], [p.horizonte, "horizonte", "Horizonte · 6 PP"]];
  return <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mira e Disparo">
    {!p.mira ? <>
      {p.mestre && <label className="ecl-ataque-selecao">
        <input type="checkbox" checked={ataque.margemMira} onChange={(e) => ataque.setMargemMira(e.target.checked)} />
        Margem de Crítico · 3 PP
      </label>}
      {p.destrutiva && <select className="afty-campo ecl-campo" aria-label="Mira Destrutiva" value={ataque.ferimento}
        onChange={(e) => ataque.setFerimento(e.target.value)}>
        <option value="">Mira Destrutiva</option>
        {ALVOS_MIRA_DESTRUTIVA.map((nome) => <option key={nome}>{nome}</option>)}
      </select>}
      <button type="button" className="afty-botao" title="Registra uma ação Mirar já realizada"
        disabled={!ataque.podeMirar} onClick={ataque.registrarMira}>Confirmar Mira</button>
    </> : <span className="afty-chip">{p.mira.ferimento || "Mirando"}</span>}
    {p.emperrar > 0 && <select className="afty-campo ecl-campo" aria-label="Aumento de Emperrar"
      value={ataque.disparo.emperrar ?? 0} onChange={(e) => mudar("emperrar", Number(e.target.value))}>
      {Array.from({ length: Math.floor(p.emperrar / 2) + 1 }, (_, i) => 2 * i).map((valor) =>
        <option key={valor} value={valor}>Emperrar {valor ? `+${valor}` : "Padrão"}</option>)}
    </select>}
    {opcoes.filter(([disponivel]) => disponivel).map(([, campo, nome]) => <label key={campo} className="ecl-ataque-selecao">
      <input type="checkbox" checked={!!ataque.disparo[campo]} onChange={(e) => mudar(campo, e.target.checked)} />{nome}
    </label>)}
  </div>;
}

export default function PainelAtaquesEcl({ ataque, arma, combate, rolar, aoErrar }) {
  if (!ataque?.emCombate) return null;
  const { selecao, config, duelo, reforcoDisponivel } = ataque;
  const adicionais = ataque.opcoes.length > 1;
  const temExtras = ataque.golpeEmCurso?.danoRolado;
  return <div className="ecl-ataque-modos flex flex-wrap items-center gap-2" role="group" aria-label={`Opções de ${arma.nome}`}>
    {ataque.temPendente ? <>
      {ataque.pendente.duelo && <span className="afty-rotulo">Duelo · {ataque.pendente.duelo.alvo}</span>}
      {ataque.pendente.golpe && <span className="afty-rotulo">Golpe Pessoal</span>}
      {ataque.pendente.especial?.nome && <span className="afty-rotulo">{ataque.pendente.especial.nome}</span>}
      {!ataque.pendente.especial && ataque.pendente.golpe?.acertou !== true && <button type="button" className="afty-botao"
        onClick={() => { ataque.errar(); aoErrar(); }}>Errou</button>}
    </> : <>
      {adicionais && <select className="afty-campo ecl-campo" aria-label="Ação de Ataque"
        value={ataque.concentracao ? "atacar" : ataque.tipoAtivo} onChange={(e) => ataque.escolherTipo(e.target.value)}>
        {ataque.opcoes.map(({ id, nome }) => <option key={id} value={id}>{nome}</option>)}
      </select>}
      {ataque.intensidades.length > 0 && <div className="ecl-concentracao" role="group" aria-label="Ataque Concentrado">
        <span className="afty-rotulo">Ataque Concentrado</span>
        <div className="ecl-concentracao-escolhas">
          {ataque.intensidades.map(({ vezes, id, legenda }) => {
            const selecionado = ataque.concentracao?.vezes === vezes;
            return <button key={vezes} type="button" className="afty-botao" aria-pressed={selecionado}
              title={legenda} disabled={!id && !selecionado} data-afty-tom={selecionado ? "destaque" : undefined}
              onClick={() => ataque.escolherIntensidade(vezes)}>{vezes}×</button>;
          })}
        </div>
      </div>}
      {ataque.fio && <span className="afty-chip" data-afty-tom="destaque">{ataque.fio.nome} preparado</span>}
      {ataque.carga && <button type="button" className="afty-botao" disabled={!ataque.podePrepararCarga}
        title={`${CUSTO_CARGA_AMALDICOADA} PE · Ação de Movimento`} onClick={ataque.prepararCarga}>
        Carga Amaldiçoada · {ataque.carga.cargas}/{ataque.carga.limite}</button>}
      <OpcoesDisparo ataque={ataque} />
      {ataque.podeTrocarArsenal && <button type="button" className="afty-botao" onClick={ataque.registraTrocaArsenal}>
        Confirmar Troca de Grupo</button>}
      {ataque.confirmaAlcanceCurto && <label className="ecl-ataque-selecao">
        <input type="checkbox" checked={ataque.alcanceCurto} onChange={(e) => ataque.setAlcanceCurto(e.target.checked)} />Alcance Curto
      </label>}
      {ataque.confirmaHostil && <label className="ecl-ataque-selecao">
        <input type="checkbox" checked={ataque.hostil} onChange={(e) => ataque.setHostil(e.target.checked)} />Alvo Hostil
      </label>}
      <input type="number" step="1" aria-label="Defesa do Alvo" placeholder="Defesa do Alvo"
        className="afty-campo ecl-campo ecl-defesa-alvo" value={ataque.defesa} onChange={(e) => ataque.setDefesa(e.target.value)} />
      {ataque.devastacao && <label className="ecl-ataque-selecao">
        <input className="afty-campo ecl-campo" aria-label="Alvo da Devastação" placeholder="Alvo da Devastação"
          value={ataque.alvo} onChange={(e) => ataque.setAlvo(e.target.value)} maxLength={120} />
        {ataque.devastacao.acumulos > 0 && <span className="afty-rotulo">+{ataque.devastacao.acumulos} Acerto · Ignora {ataque.devastacao.ignoraRD} RD</span>}
      </label>}
      {ataque.surto && !ataque.especial && <button type="button" className="afty-botao" disabled={!ataque.podeAtivarSurto}
        title={`${ataque.surto.custo} PE · ${ataque.surto.restante}/${ataque.surto.max}`}
        onClick={ataque.ativarSurto}>Surto de Ação</button>}
      {duelo && <select className="afty-campo ecl-campo" aria-label="Alvo de Duelo"
        value={selecao.duelo ? "duelo" : "outro"} onChange={(e) => ataque.setDuelo(e.target.value === "duelo" ? duelo : null)}>
        <option value="outro">Outro Alvo · −1 PP</option>
        <option value="duelo">Duelo · {duelo.alvo}</option>
      </select>}
      {config && <label className="ecl-ataque-selecao">
        <input type="checkbox" checked={!!selecao.golpe} disabled={ataque.golpeUsado}
          onChange={(e) => ataque.setGolpe(e.target.checked ? config : null)} />
        <span>Golpe Pessoal</span>
      </label>}
      {selecao.golpe && reforcoDisponivel && <label className="ecl-ataque-selecao">
        <input type="checkbox" checked={selecao.reforcar} onChange={(e) => ataque.setReforcar(e.target.checked)} />
        <span>Autossuficiente · 12 PP</span>
      </label>}
      {ataque.concentracao?.legenda && <span className="afty-rotulo ecl-concentracao-legenda">{ataque.concentracao.legenda}</span>}
    </>}
    {temExtras && <GolpePessoalNaArma golpe={ataque.golpeEmCurso} arma={arma} rolar={rolar} {...combate} />}
  </div>;
}

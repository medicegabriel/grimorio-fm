import { useRef } from "react";
import { ArrowLeft, Grid3x3, ImagePlus, List, Upload } from "lucide-react";
import { useCelular } from "../../../../celular/usar-celular.js";
import { ABA, MAPAS_ACEITOS } from "../vtt/gaveta";
import GavetaDoMapa from "../vtt/telas/GavetaDoMapa";
import { useGuardados, useUsoDaSala } from "./usar-gaveta";
import { Trilha } from "./pecas-encontro";
import "../vtt/telas/vtt.css";

/* O ENCONTRO SEM CENA (2026-12-28): onde soltar o mapa, e os que já estão salvos. O arquivo solto na janela é de `EncontroTela`, que
   vale também na lista. No dedo a galeria é só para token, então o mapa sai
   dos salvos ou nasce em branco. */
export default function ConviteDeMapa({ nome, trilha, onVoltar, acoesSala, onLista, aoReceber, aoAbrir, onCenaEmBranco, criando, lerUso = null, revisao }) {
  const seletor = useRef(null);
  const noToque = useCelular("(pointer: coarse)");
  const { mapas } = useGuardados(revisao);
  const uso = useUsoDaSala(lerUso, revisao);
  return (
    <div className="ec-mapa vtt afty-ficha vtt-sem-cena">
      <header className="ec-topo">
        {!trilha && <button type="button" className="afty-botao ec-icone" onClick={onVoltar} aria-label="Voltar aos Encontros" title="Voltar aos Encontros"><ArrowLeft aria-hidden="true" /></button>}
        <div className="ec-topo-titulo"><Trilha itens={trilha} /><h1 className="ec-titulo" title={nome}>{nome}</h1></div>
        <div className="ec-topo-acoes">
          {acoesSala}
          <button type="button" className="afty-botao" onClick={onLista}><List aria-hidden="true" />Lista</button>
        </div>
      </header>
      <div className="vtt-convite">
        <div className="vtt-convite-alvo">
          <ImagePlus size={44} aria-hidden="true" />
          <strong>{!noToque ? "Solte um Mapa Aqui" : mapas.length ? "Escolha um Mapa" : "Nenhum Mapa"}</strong>
          <div>
            {!noToque && <button type="button" className="vtt-botao vtt-principal" onClick={() => seletor.current?.click()}><Upload size={18} aria-hidden="true" />Enviar Arquivo</button>}
            <button type="button" className={noToque ? "vtt-botao vtt-principal" : "vtt-botao"} disabled={criando} onClick={onCenaEmBranco}><Grid3x3 size={18} aria-hidden="true" />Cena em Branco</button>
          </div>
          {!noToque && <input ref={seletor} type="file" hidden accept={MAPAS_ACEITOS} data-envio="convite" onChange={(e) => {
            const arquivos = [...e.target.files];
            e.target.value = "";
            if (arquivos.length) aoReceber(arquivos);
          }} />}
        </div>
        {mapas.length > 0 && (
          <GavetaDoMapa soMapas aberta aba={ABA.MAPAS} aoEscolherAba={() => {}} aoMudar={() => {}} grupos={{ [ABA.MAPAS]: [{ pecas: mapas }] }} uso={uso} aoTocar={(p) => aoAbrir(p.cenaId)} />
        )}
      </div>
    </div>
  );
}

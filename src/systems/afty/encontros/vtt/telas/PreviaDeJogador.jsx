/* VTT dos Encontros, o painel PRÉVIA DE JOGADOR (T-54, 2026-12-20). Roda `projetarVista` (../projecao.js), a mesma
   função do projetor da Sala, para o participante escolhido, desenha o contorno de A e as células de M no mapa e lista o
   que chegou. A memória de cada participante segue de uma prévia para a outra enquanto o painel está aberto, como no
   projetor. O registro e as contas puras moram em ./previa-de-jogador.js. */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { medirVista } from "../contrato-vista.js";
import { criarCacheDaProjecao, projetarVista } from "../projecao.js";
import { canonicoDaPrevia, formasDaPrevia, olharDaPrevia, participantesDaPrevia, resumoDaPrevia } from "./previa-de-jogador.js";
import { celulaDe } from "./geometria.js";
import "../ferramentas/ferramentas.css";

function Aviso({ children }) {
  return <div className="vtt-aviso" role="status"><AlertTriangle size={16} aria-hidden="true" />{children}</div>;
}

/* O cache do lote e a memória de cada participante, enquanto o painel está aberto. Projetar de novo com a memória que
   a própria vista deixou dá a mesma vista, então o render dobrado do StrictMode não muda nada. */
function criarPrevia() {
  const cache = criarCacheDaProjecao();
  const anteriores = new Map();
  return {
    projetar(canonico, escolhido, cena, piso, opcoes) {
      const chave = JSON.stringify([olharDaPrevia(escolhido, canonico.delegacoes), cena?.id ?? null, piso.id]);
      const anterior = anteriores.get(chave);
      let v = null;
      try {
        v = projetarVista(canonico, escolhido.participante, {
          ...opcoes,
          memoriaAnterior: anterior?.memoria ?? null,
          elementosAnteriores: anterior?.elementos ?? null,
        }, cache);
      } catch {
        v = null;
      }
      if (v?.area) anteriores.set(chave, { memoria: v.area.memoria, elementos: v.area.elementos });
      return v;
    },
  };
}

function Numero({ rotulo, valor }) {
  return <span>{rotulo} <b>{valor}</b></span>;
}

export default function PreviaDeJogador({ cena, piso, papel, contexto, formas }) {
  const extra = contexto?.previaDeJogador ?? {};
  const encontro = contexto?.mesa?.encontro ?? null;
  const tokensDoPiso = contexto?.tokensDoPiso ?? null;
  const resumos = contexto?.mesa?.derivado?.resumos ?? null;
  const participantes = useMemo(
    () => participantesDaPrevia({ encontro, tokensDoPiso, participantes: extra.participantes }),
    [encontro, tokensDoPiso, extra.participantes],
  );
  const [escolhaId, setEscolhaId] = useState("");
  const escolhido = participantes.find((p) => p.id === escolhaId) ?? participantes[0] ?? null;
  const canonico = useMemo(
    () => canonicoDaPrevia({ cena, piso, encontro, tokensDoPiso, resumos: resumos ?? {}, sentidos: extra.sentidos ?? {}, sala: extra.sala }),
    [cena, piso, encontro, tokensDoPiso, resumos, extra.sentidos, extra.sala],
  );
  const previa = useState(criarPrevia)[0];
  const vista = useMemo(() => (escolhido && piso && papel === "mestre" ? previa.projetar(canonico, escolhido, cena, piso, {
    visaoCompartilhada: extra.visaoCompartilhada === true,
    visaoNoEscuroEmEscuridaoMagica: extra.visaoNoEscuroEmEscuridaoMagica === true,
  }) : null), [previa, canonico, escolhido, cena, piso, papel, extra.visaoCompartilhada, extra.visaoNoEscuroEmEscuridaoMagica]);

  useEffect(() => {
    formas(formasDaPrevia(vista, celulaDe(cena)));
  }, [vista, cena, formas]);
  useEffect(() => () => formas([]), [formas]);

  if (!cena || !piso || papel !== "mestre") return null;
  const resumo = resumoDaPrevia(vista);
  const medida = vista ? medirVista(vista) : null;

  return (
    <div className="vtt-fer">
      <label className="vtt-fer-campo">Participante
        <select className="vtt-previa-nome" title={escolhido?.rotulo} value={escolhido?.id ?? ""} onChange={(e) => setEscolhaId(e.target.value)} disabled={!participantes.length}>
          {participantes.map((p) => <option key={p.id} value={p.id}>{p.rotulo}</option>)}
        </select>
      </label>
      {!vista && <Aviso>Prévia Indisponível</Aviso>}
      {vista && !vista.area && <Aviso>Sem Presença Neste Piso</Aviso>}
      {medida && !medida.cabe && <Aviso>Vista Acima do Limite</Aviso>}
      {vista?.area && (
        <>
          <section className="vtt-fer-secao" aria-label="Tokens Recebidos">
            <h3 className="vtt-fer-titulo">Tokens Recebidos</h3>
            <div className="vtt-fer-resultado">
              {resumo.tokens.length ? resumo.tokens.map((nome, i) => <span className="vtt-previa-nome" title={nome} key={`${nome}-${i}`}>{nome}</span>) : <span>Nenhum</span>}
            </div>
          </section>
          <section className="vtt-fer-secao" aria-label="Elementos Recebidos">
            <h3 className="vtt-fer-titulo">Elementos Recebidos</h3>
            <div className="vtt-fer-resultado">
              <Numero rotulo="Blocos" valor={resumo.blocos} />
              <Numero rotulo="Paredes" valor={resumo.paredes} />
              <Numero rotulo="Portas" valor={resumo.portas} />
              <Numero rotulo="Luzes" valor={resumo.luzes} />
              <Numero rotulo="Regiões" valor={resumo.regioes} />
              <Numero rotulo="Notas" valor={resumo.notas} />
            </div>
          </section>
        </>
      )}
    </div>
  );
}

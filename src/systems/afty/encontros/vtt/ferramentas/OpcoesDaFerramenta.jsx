import { useSyncExternalStore } from "react";
import {
  AlertTriangle, BoxSelect, Circle, Cone, Cylinder, Pentagon, RectangleHorizontal, Slash, Spline, Square, Trash2, Type, Undo2,
} from "lucide-react";
import { LIMITES_DE_EDICAO } from "./edicao.js";
import { CORES_DO_DESENHO, ESPACOS_DE_ORIGEM, FORMAS_DA_FERRAMENTA, MODO_SELECIONAR, estadoDasFerramentas } from "./estado.js";
import { ROTULO_GABARITO, TIPO_GABARITO } from "./gabaritos.js";
import MostrarNaSala from "./MostrarNaSala.jsx";
import "./ferramentas.css";

/* VTT dos Encontros, as OPÇÕES da ferramenta em uso (Área, Desenhar e, no Mestre da Sala, a Régua). Autor, 2026-12-25: ficam junto da ferramenta, num cartão
   ao lado do trilho no computador e no tablet, e na folha do celular. Na moldura fixa entram no painel Ferramentas
   (`PainelDasFerramentas.jsx`), como sempre. As escolhas moram em `estado.js`, e os botões que mexem no mapa vão à ferramenta
   por `estado.mandar`. */

const NOMES_DE_COR = Object.freeze({
  "#ffffff": "Branco", "#f43f5e": "Vermelho", "#fbbf24": "Âmbar", "#34d399": "Verde", "#38bdf8": "Azul", "#a855f7": "Roxo", "#000000": "Preto",
});
const ICONES_DAS_FORMAS = { traco: Spline, linha: Slash, retangulo: RectangleHorizontal, circulo: Circle, poligono: Pentagon, texto: Type };

const ICONES_DOS_GABARITOS = { cone: Cone, linha: Slash, esfera: Circle, cilindro: Cylinder, quadrado: Square };
const MEDIDA_DO_GABARITO = { cone: "Comprimento em Metros", linha: "Comprimento em Metros", esfera: "Raio em Metros", cilindro: "Raio em Metros", quadrado: "Lado em Metros" };

const useEstado = (fonte) => useSyncExternalStore(fonte.assinar, fonte.ler);

/** O aviso da última ação recusada. Só a moldura fixa o mostra no painel: na flutuante ele sai com os avisos do mapa. */
export function AvisoDaFerramenta() {
  const { aviso } = useEstado(estadoDasFerramentas());
  return aviso && (
    <div className="vtt-aviso" role="status">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{aviso}</span>
    </div>
  );
}

function Escolhas({ rotulo, itens, atual, aoEscolher, emLinha = false }) {
  return (
    <div className="vtt-fer-tipos" data-em-linha={emLinha ? "sim" : undefined} role="group" aria-label={rotulo}>
      {itens.map(({ id, rotulo: nome, icone: Icone }) => (
        <button key={id} type="button" className="vtt-botao" aria-pressed={atual === id} onClick={() => aoEscolher(id)}>
          <Icone size={16} aria-hidden="true" />{nome}
        </button>
      ))}
    </div>
  );
}

/** Apagar o que está selecionado, com o mesmo botão nas opções das duas ferramentas. */
function BotaoDeApagar() {
  const estado = estadoDasFerramentas();
  const { marcados } = useEstado(estado);
  return (
    <button type="button" className="vtt-botao" disabled={!marcados} onClick={() => estado.mandar("apagar")}>
      <Trash2 size={16} aria-hidden="true" />Apagar
    </button>
  );
}

function Area({ estado, dados, naSala }) {
  const { area, resultadoDaArea: r, origem } = dados;
  const muda = (parcial) => estado.mudar({ area: parcial });
  const numero = (campo) => (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v > 0) muda({ [campo]: v });
  };
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo vtt-fer-repetido">Área</legend>
      <Escolhas
        rotulo="Tipo de Área" atual={area.tipo} aoEscolher={(tipo) => muda({ tipo })} emLinha
        itens={Object.values(TIPO_GABARITO).map((id) => ({ id, rotulo: ROTULO_GABARITO[id], icone: ICONES_DOS_GABARITOS[id] }))}
      />
      <label className="vtt-fer-campo">
        {MEDIDA_DO_GABARITO[area.tipo]}
        <input type="number" min="0.5" step="1.5" inputMode="decimal" value={area.tamanhoM} onChange={numero("tamanhoM")} />
      </label>
      {area.tipo === TIPO_GABARITO.CILINDRO && (
        <label className="vtt-fer-campo">
          Altura em Metros
          <input type="number" min="0.5" step="1.5" inputMode="decimal" value={area.alturaM} onChange={numero("alturaM")} />
        </label>
      )}
      {area.tipo !== TIPO_GABARITO.QUADRADO && (
        <label className="vtt-fer-campo">
          Espaço de Origem
          <select
            value={origem?.usando ? "token" : area.lado}
            onChange={(e) => {
              const doToken = e.target.value === "token";
              if (!doToken) muda({ lado: Number(e.target.value) });
              if (origem) estado.mandar("origem", doToken ? "token" : "livre");
            }}
          >
            {origem && <option value="token">{origem.nome}</option>}
            {ESPACOS_DE_ORIGEM.map((o) => <option key={o.lado} value={o.lado}>{o.rotulo}</option>)}
          </select>
        </label>
      )}
      {naSala && <MostrarNaSala classe="vtt-fer-modo" />}
      <div className="vtt-fer-acoes">
        <span className="vtt-fer-resultado" aria-live="polite">{r && !r.manual && <span><b>{r.celulas.length}</b> {r.celulas.length === 1 ? "Quadrado" : "Quadrados"}</span>}</span>
        <BotaoDeApagar />
      </div>
    </fieldset>
  );
}

function Desenho({ estado, dados, papel }) {
  const { desenho: o, marcados, corDosMarcados, desfazer } = dados;
  const muda = (parcial) => estado.mudar({ desenho: parcial });
  const selecionando = o.forma === MODO_SELECIONAR.id;
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo vtt-fer-repetido">Desenhar</legend>
      <button type="button" className="vtt-botao vtt-fer-modo" aria-pressed={selecionando} onClick={() => muda({ forma: MODO_SELECIONAR.id })}>
        <BoxSelect size={16} aria-hidden="true" />{MODO_SELECIONAR.rotulo}
      </button>
      <Escolhas
        rotulo="Forma" atual={o.forma} aoEscolher={(forma) => muda({ forma })}
        itens={FORMAS_DA_FERRAMENTA.map((f) => ({ ...f, icone: ICONES_DAS_FORMAS[f.id] }))}
      />
      {o.forma === "texto" && (
        <label className="vtt-fer-campo">
          Texto
          <input type="text" maxLength={LIMITES_DE_EDICAO.textoDoDesenho} value={o.texto} onChange={(e) => muda({ texto: e.target.value })} />
        </label>
      )}
      <div className="vtt-fer-cores" role="group" aria-label="Cor">
        {CORES_DO_DESENHO.map((cor) => (
          <button
            key={cor} type="button" className="vtt-fer-cor" style={{ background: cor }} disabled={selecionando && !marcados}
            aria-label={NOMES_DE_COR[cor] ?? cor} aria-pressed={(selecionando ? corDosMarcados : o.cor) === cor} title={NOMES_DE_COR[cor] ?? cor}
            onClick={() => (selecionando ? estado.mandar("cor", cor) : muda({ cor }))}
          />
        ))}
      </div>
      {papel === "mestre" && !selecionando && (
        <label className="vtt-fer-campo">
          Camada
          <select value={o.camada} onChange={(e) => muda({ camada: e.target.value })}>
            <option value="publica">Pública</option>
            <option value="mestre">Do Mestre</option>
          </select>
        </label>
      )}
      <div className="vtt-fer-acoes">
        <button type="button" className="vtt-botao" disabled={!desfazer} onClick={() => estado.mandar("desfazer")}>
          <Undo2 size={16} aria-hidden="true" />Desfazer
        </button>
        <BotaoDeApagar />
      </div>
    </fieldset>
  );
}

export default function OpcoesDaFerramenta({ papel = "mestre", contexto = null }) {
  const estado = estadoDasFerramentas();
  const dados = useEstado(estado);
  const naSala = contexto?.mostrarMedida === "escolha";
  if (dados.ativa === "medir") return naSala ? <div className="vtt-fer"><MostrarNaSala classe="vtt-fer-modo" /></div> : null;
  if (dados.ativa !== "area" && dados.ativa !== "desenhar") return null;
  return (
    <div className="vtt-fer">
      {dados.ativa === "area" ? <Area estado={estado} dados={dados} naSala={naSala} /> : <Desenho estado={estado} dados={dados} papel={papel} />}
    </div>
  );
}

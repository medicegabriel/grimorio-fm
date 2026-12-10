import { useSyncExternalStore } from "react";
import { AlertTriangle, Eye, EyeOff, Trash2 } from "lucide-react";
import { PUBLICO } from "../contrato-cena.js";
import { camadasDoPapel, camadasDoAparelho } from "./camadas.js";
import { editarCena } from "./comum.js";
import {
  AVISOS_EDICAO, LIMITES_DE_EDICAO, passoApagarNota, passoEditarNota, podeEditarNota, publicoDaNotaDoJogador,
} from "./edicao.js";
import { CORES_DO_DESENHO, ESPACOS_DE_ORIGEM, FORMAS_DA_FERRAMENTA, estadoDasFerramentas } from "./estado.js";
import { ROTULO_GABARITO, TIPO_GABARITO } from "./gabaritos.js";
import "./ferramentas.css";

/* VTT dos Encontros, o painel FERRAMENTAS: as camadas do mapa e as opções da ferramenta ativa.
   Tarefa T-15, 2026-12-09. Registrado por `painel.js`, que o carrega só quando alguém abre a aba.
   Recebe { cena, piso, papel, contexto } da moldura. As escolhas moram em `estado.js` (a ferramenta lê de lá). */

const NOMES_DE_COR = Object.freeze({
  "#ffffff": "Branco", "#f43f5e": "Vermelho", "#fbbf24": "Âmbar", "#34d399": "Verde", "#38bdf8": "Azul", "#a855f7": "Roxo", "#000000": "Preto",
});

const useEstado = (fonte) => useSyncExternalStore(fonte.assinar, fonte.ler);

function Camadas({ papel }) {
  const camadas = camadasDoAparelho();
  const ocultas = useSyncExternalStore(camadas.assinar, camadas.ocultas);
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo">Camadas</legend>
      <div className="vtt-fer-grade">
        {camadasDoPapel(papel).map((c) => {
          const visivel = !ocultas.has(c.id);
          const Icone = visivel ? Eye : EyeOff;
          return (
            <button
              key={c.id} type="button" className="vtt-botao" aria-pressed={visivel}
              onClick={() => camadas.alternar(c.id)}
            >
              <Icone size={16} aria-hidden="true" />{c.rotulo}
            </button>
          );
        })}
      </div>
      <button type="button" className="vtt-botao" disabled={ocultas.size === 0} onClick={() => camadas.mostrarTodas()}>
        Mostrar Todas
      </button>
    </fieldset>
  );
}

function Area({ estado, dados }) {
  const { area, resultadoDaArea: r } = dados;
  const muda = (parcial) => estado.mudar({ area: parcial });
  const numero = (campo) => (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v > 0) muda({ [campo]: v });
  };
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo">Área</legend>
      <div className="vtt-fer-grade" role="group" aria-label="Gabarito">
        {Object.values(TIPO_GABARITO).map((tipo) => (
          <button
            key={tipo} type="button" className="vtt-botao"
            aria-pressed={area.tipo === tipo} onClick={() => muda({ tipo })}
          >
            {ROTULO_GABARITO[tipo]}
          </button>
        ))}
      </div>
      <label className="vtt-fer-campo">
        {area.tipo === TIPO_GABARITO.ESFERA || area.tipo === TIPO_GABARITO.CILINDRO ? "Raio em Metros" : "Comprimento em Metros"}
        <input type="number" min="0.5" step="1.5" inputMode="decimal" value={area.tamanhoM} onChange={numero("tamanhoM")} />
      </label>
      {area.tipo === TIPO_GABARITO.CILINDRO && (
        <label className="vtt-fer-campo">
          Altura em Metros
          <input type="number" min="0.5" step="1.5" inputMode="decimal" value={area.alturaM} onChange={numero("alturaM")} />
        </label>
      )}
      <label className="vtt-fer-campo">
        Espaço de Origem
        <select value={area.lado} onChange={(e) => muda({ lado: Number(e.target.value) })}>
          {ESPACOS_DE_ORIGEM.map((o) => <option key={o.lado} value={o.lado}>{o.rotulo}</option>)}
        </select>
      </label>
      {r && !r.manual && (
        <div className="vtt-fer-resultado" aria-live="polite">
          <span><b>{r.celulas.length}</b> Quadrados</span>
        </div>
      )}
    </fieldset>
  );
}

function Desenho({ estado, dados, papel }) {
  const o = dados.desenho;
  const muda = (parcial) => estado.mudar({ desenho: parcial });
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo">Desenhar</legend>
      <div className="vtt-fer-grade" role="group" aria-label="Forma">
        {FORMAS_DA_FERRAMENTA.map((f) => (
          <button
            key={f.id} type="button" className="vtt-botao"
            aria-pressed={o.forma === f.id} onClick={() => muda({ forma: f.id })}
          >
            {f.rotulo}
          </button>
        ))}
      </div>
      {o.forma === "texto" && (
        <label className="vtt-fer-campo">
          Texto
          <input type="text" maxLength={LIMITES_DE_EDICAO.textoDoDesenho} value={o.texto} onChange={(e) => muda({ texto: e.target.value })} />
        </label>
      )}
      {o.forma !== "apagar" && (
        <div className="vtt-fer-cores" role="group" aria-label="Cor">
          {CORES_DO_DESENHO.map((cor) => (
            <button
              key={cor} type="button" className="vtt-fer-cor" style={{ background: cor }}
              aria-label={NOMES_DE_COR[cor] ?? cor} aria-pressed={o.cor === cor} title={NOMES_DE_COR[cor] ?? cor}
              onClick={() => muda({ cor })}
            />
          ))}
        </div>
      )}
      {papel === "mestre" && o.forma !== "apagar" && (
        <label className="vtt-fer-campo">
          Camada
          <select value={o.camada} onChange={(e) => muda({ camada: e.target.value })}>
            <option value="publica">Pública</option>
            <option value="mestre">Do Mestre</option>
          </select>
        </label>
      )}
    </fieldset>
  );
}

/** Um campo que só grava ao sair dele, para cada tecla não virar uma edição da cena. */
function CampoDaNota({ nota, campo, rotulo, multilinha, maximo, podeEditar, aoGravar }) {
  const comum = {
    defaultValue: nota[campo] ?? "", maxLength: maximo, disabled: !podeEditar,
    onBlur: (e) => { if (e.target.value !== (nota[campo] ?? "")) aoGravar({ [campo]: e.target.value }); },
    // Esc dentro do campo grava antes: a moldura trataria a tecla e soltaria a nota, e o texto digitado se perderia.
    onKeyDown: (e) => { if (e.key === "Escape") e.currentTarget.blur(); },
  };
  return (
    <label className="vtt-fer-campo">
      {rotulo}
      {multilinha ? <textarea {...comum} /> : <input type="text" {...comum} />}
    </label>
  );
}

function Notas({ estado, dados, cena, papel, contexto }) {
  const conta = contexto?.conta ?? null;
  const nota = dados.nota.selecionada ? (cena?.notas ?? []).find((n) => n.id === dados.nota.selecionada) : null;
  const podeEditar = Boolean(nota) && podeEditarNota(nota, { papel, conta });
  const api = { cena, contexto };
  const gravar = (passo) => {
    const r = editarCena(api, passo);
    estado.mudar({ aviso: r.ok ? null : r.erro ?? AVISOS_EDICAO.NOTA_INVALIDA });
    return r;
  };
  const soEu = papel === "mestre" ? "Só o Mestre" : "Só Eu";
  const escolhaDe = (n) => (n.publico === PUBLICO.TODOS ? PUBLICO.TODOS : PUBLICO.MESTRE);
  const publicoNovo = (v) => (papel === "mestre" ? v : publicoDaNotaDoJogador(v, conta));
  return (
    <fieldset className="vtt-fer-secao">
      <legend className="vtt-fer-titulo">Notas</legend>
      <label className="vtt-fer-campo">
        Público da Nota Nova
        <select value={dados.nota.publico} onChange={(e) => estado.mudar({ nota: { publico: e.target.value } })}>
          <option value={PUBLICO.MESTRE}>{soEu}</option>
          <option value={PUBLICO.TODOS}>Todos</option>
        </select>
      </label>
      {nota && (
        <div className="vtt-fer-secao" key={nota.id}>
          <CampoDaNota nota={nota} campo="titulo" rotulo="Título" maximo={LIMITES_DE_EDICAO.tituloDaNota} podeEditar={podeEditar} aoGravar={(m) => gravar(passoEditarNota(nota.id, m))} />
          <CampoDaNota nota={nota} campo="texto" rotulo="Texto" multilinha maximo={LIMITES_DE_EDICAO.textoDaNota} podeEditar={podeEditar} aoGravar={(m) => gravar(passoEditarNota(nota.id, m))} />
          <label className="vtt-fer-campo">
            Público
            <select
              value={escolhaDe(nota)} disabled={!podeEditar}
              onChange={(e) => gravar(passoEditarNota(nota.id, { publico: publicoNovo(e.target.value) }))}
            >
              <option value={PUBLICO.MESTRE}>{soEu}</option>
              <option value={PUBLICO.TODOS}>Todos</option>
            </select>
          </label>
          <button
            type="button" className="vtt-botao" disabled={!podeEditar}
            onClick={() => {
              if (gravar(passoApagarNota(nota.id)).ok) estado.mudar({ nota: { selecionada: null } });
            }}
          >
            <Trash2 size={16} aria-hidden="true" />Apagar Nota
          </button>
        </div>
      )}
    </fieldset>
  );
}

export default function PainelDasFerramentas({ cena = null, papel = "mestre", contexto = null }) {
  const estado = estadoDasFerramentas();
  const dados = useEstado(estado);
  return (
    <div className="vtt-fer">
      {dados.aviso && (
        <div className="vtt-aviso" role="status">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{dados.aviso}</span>
        </div>
      )}
      {dados.ativa === "area" && <Area estado={estado} dados={dados} />}
      {dados.ativa === "desenhar" && <Desenho estado={estado} dados={dados} papel={papel} />}
      {dados.ativa === "notas" && <Notas estado={estado} dados={dados} cena={cena} papel={papel} contexto={contexto} />}
      <Camadas papel={papel} />
    </div>
  );
}

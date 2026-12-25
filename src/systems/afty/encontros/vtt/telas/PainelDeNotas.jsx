import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, LocateFixed, MapPin, MapPinOff, Pencil, Plus, RotateCw, StickyNote, Trash2 } from "lucide-react";

import TextoRico from "../../../ui/TextoRico.jsx";
import { notaSolta, PUBLICO } from "../contrato-cena.js";
import { editarCena, novoId, primeiroPiso } from "../ferramentas/comum.js";
import {
  AVISOS_EDICAO, LIMITES_DE_EDICAO, montarNota, notaVisivel, passoAdicionarNota, passoApagarNota, passoEditarNota, podeEditarNota,
} from "../ferramentas/edicao.js";
import { estadoDasFerramentas } from "../ferramentas/estado.js";
import { PRENDER_NOTA } from "../ferramentas/notas.js";
import EscolhaDePublico from "./EscolhaDePublico.jsx";
import { MODO_DE_PUBLICO as M, modoDoPublico, publicoEscolhido, rotuloDoSo, textoDoPublico } from "./publico-da-mesa.js";
import "./notas.css";

/* VTT dos Encontros, o painel NOTAS (tarefa T-45, 2026-12-22). Registrado por `notas-e-materiais.js`.

   A nota nasce SOLTA, escrita aqui mesmo, e o Prender no Mapa lhe dá um alfinete quando o lugar importa (autor, 2026-12-25). A
   lista é a das soltas e a das presas no piso que está na tela, entre as que chegaram a este aparelho. A nota aberta mora em
   `estado.js`, e por isso o alfinete tocado no mapa abre aqui. Texto só por `TextoRico` (marcação, nunca HTML). Toda edição
   passa por `editarCena`: na Sala é a loja de `sala-notas.js`, fora dela a loja de cenas do aparelho. */

const semOuvir = () => () => {};
const SEM_SALA = Object.freeze({ pronto: true, erro: null, aviso: null });
const lerSemSala = () => SEM_SALA;
const semNome = () => "Participante";

function Formulario({ nota, nova = false, papel, conta, jogadores, autorEhJogador, aoSalvar, aoCancelar }) {
  const [titulo, setTitulo] = useState(nota.titulo ?? "");
  const [texto, setTexto] = useState(nota.texto ?? "");
  const [publico, setPublico] = useState(() => ({
    modo: modoDoPublico(nota.publico, nota.autor),
    contas: Array.isArray(nota.publico) ? nota.publico.filter((c) => c !== nota.autor) : [],
  }));
  const vazia = nova && !titulo.trim() && !texto.trim();
  const semNinguem = publico.modo === M.ESCOLHIDOS && publico.contas.length === 0;
  return (
    <form
      className="vtt-notas-formulario"
      onSubmit={(e) => {
        e.preventDefault();
        aoSalvar({ titulo, texto, publico: publicoEscolhido(publico, { papel, conta }) });
      }}
      // O Esc daqui cancela a edição, e não chega à moldura, que soltaria a nota e fecharia o painel com o texto.
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); aoCancelar(); } }}
    >
      <label className="vtt-notas-campo">
        Título
        <input type="text" value={titulo} maxLength={LIMITES_DE_EDICAO.tituloDaNota} onChange={(e) => setTitulo(e.target.value)} autoFocus />
      </label>
      <label className="vtt-notas-campo">
        Texto
        <textarea value={texto} maxLength={LIMITES_DE_EDICAO.textoDaNota} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <EscolhaDePublico
        valor={publico} aoMudar={setPublico} jogadores={papel === "mestre" ? jogadores.filter((j) => j.id !== nota.autor) : []}
        rotuloSo={rotuloDoSo({ papel, autorEhJogador, autor: nota.autor, conta })}
      />
      <div className="vtt-notas-botoes">
        <button type="submit" className="vtt-botao vtt-principal" disabled={semNinguem || vazia}>Salvar</button>
        <button type="button" className="vtt-botao" onClick={aoCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

export default function PainelDeNotas({ cena = null, piso = null, papel = "mestre", camera = null, contexto = null, escolherFerramenta = null, fechar }) {
  const sala = contexto?.notas ?? null;
  const daSala = useSyncExternalStore(sala?.ouvir ?? semOuvir, sala?.ler ?? lerSemSala);
  const ferramentas = estadoDasFerramentas();
  const dados = useSyncExternalStore(ferramentas.assinar, ferramentas.ler);
  const [rascunho, setRascunho] = useState(null); // a Nova Nota, que só existe na cena depois do Salvar
  const [editando, setEditando] = useState(null);
  const [apagando, setApagando] = useState(null);
  const [recusa, setRecusa] = useState(null);

  const conta = contexto?.conta ?? null;
  const jogadores = sala?.jogadores() ?? [];
  const ehJogador = (id) => !!id && (jogadores.some((j) => j.id === id) || (papel === "jogador" && id === conta));
  const primeiro = primeiroPiso(cena);
  const notas = (cena?.notas ?? [])
    .filter((n) => (notaSolta(n) || (n.piso ?? primeiro) === (piso?.id ?? primeiro)) && notaVisivel(n, { papel, conta }))
    .sort((a, b) => (a.titulo || "").localeCompare(b.titulo || "", "pt-BR") || a.id.localeCompare(b.id));
  const aberta = dados.nota.selecionada;

  const gravar = (passo) => {
    const r = editarCena({ cena, contexto }, passo);
    setRecusa(r.ok ? null : r.erro ?? AVISOS_EDICAO.NOTA_INVALIDA);
    return r.ok;
  };
  const abrir = (id) => {
    setEditando(null);
    setApagando(null);
    ferramentas.mudar({ nota: { selecionada: aberta === id ? null : id, recusa: null } });
  };
  const nova = () => {
    setEditando(null);
    setApagando(null);
    ferramentas.mudar({ nota: { selecionada: null, recusa: null } });
    setRascunho({ id: novoId("n-"), autor: conta, publico: papel === "mestre" || conta == null ? PUBLICO.MESTRE : [conta] });
  };
  const criar = (campos) => {
    const r = montarNota({ ...rascunho, ...campos, piso: piso?.id ?? primeiro });
    if (!r.ok) return setRecusa(r.aviso);
    if (!gravar(passoAdicionarNota(r.nota))) return undefined;
    setRascunho(null);
    return ferramentas.mudar({ nota: { selecionada: r.nota.id } });
  };
  const prender = (n) => {
    ferramentas.mudar({ nota: { selecionada: n.id, prendendo: n.id, recusa: null } });
    escolherFerramenta(PRENDER_NOTA);
  };
  const verNoMapa = (n, e) => {
    if (e.currentTarget.closest(".fm-folha")) fechar?.(); // a folha do celular cobre o mapa
    camera.centrar(n.x, n.y);
  };

  // A nota aberta pelo alfinete pode estar fora da parte da lista que se vê.
  const lista = useRef(null);
  useEffect(() => {
    lista.current?.querySelector("[data-aberta]")?.scrollIntoView({ block: "nearest" });
  }, [aberta]);
  const avisos = [
    recusa && [recusa, () => setRecusa(null)], dados.nota.recusa && [dados.nota.recusa, () => ferramentas.mudar({ nota: { recusa: null } })],
    daSala.aviso && [daSala.aviso, sala.limparAviso],
  ].filter(Boolean);

  return (
    <div className="vtt-notas">
      {avisos.map(([texto, limpar]) => (
        <div key={texto} className="vtt-aviso" role="status">
          <AlertTriangle size={16} aria-hidden="true" /><span>{texto}</span>
          <button type="button" className="vtt-botao" onClick={limpar}>Fechar Aviso</button>
        </div>
      ))}
      {daSala.erro && (
        <div className="vtt-aviso" role="alert">
          <AlertTriangle size={16} aria-hidden="true" /><span>{daSala.erro}</span>
          <button type="button" className="vtt-botao" onClick={() => sala.reler()}><RotateCw size={16} aria-hidden="true" />Tentar de Novo</button>
        </div>
      )}
      {papel !== "espectador" && !rascunho && (
        <button type="button" className="vtt-botao" onClick={nova}><Plus size={16} aria-hidden="true" />Nova Nota</button>
      )}
      {rascunho && (
        <Formulario
          key={rascunho.id} nota={rascunho} nova papel={papel} conta={conta} jogadores={jogadores} autorEhJogador={papel === "jogador"}
          aoCancelar={() => setRascunho(null)} aoSalvar={criar}
        />
      )}
      {!daSala.pronto && !daSala.erro && <div className="vtt-carregando" role="status">Carregando</div>}
      {daSala.pronto && notas.length === 0 && !rascunho && <p className="vtt-notas-vazio">{cena?.pisos?.length > 1 ? "Nenhuma Nota Neste Piso" : "Nenhuma Nota"}</p>}
      <ul ref={lista} className="vtt-notas-lista">
        {notas.map((n) => {
          const autorEhJogador = ehJogador(n.autor);
          const podeEditar = podeEditarNota(n, { papel, conta });
          const solta = notaSolta(n);
          const esta = aberta === n.id || editando === n.id; // o alfinete de outra nota não derruba o que está sendo escrito
          const Marca = solta ? StickyNote : MapPin;
          const Seta = esta ? ChevronDown : ChevronRight;
          const publico = textoDoPublico(n.publico, {
            autor: n.autor, nomeDe: sala?.nomeDe ?? semNome, rotuloSo: rotuloDoSo({ papel, autorEhJogador, autor: n.autor, conta }),
          });
          // Quem joga não vê o público da nota dos outros: o que chegou a ele já passou pelo corte do banco.
          const meta = papel === "mestre"
            ? [autorEhJogador ? sala.nomeDe(n.autor) : null, publico].filter(Boolean).join(" · ")
            : podeEditar ? publico : null;
          return (
            <li key={n.id} className="vtt-notas-item" data-aberta={aberta === n.id || undefined}>
              <button type="button" className="vtt-botao vtt-notas-titulo" aria-expanded={esta} onClick={() => abrir(n.id)}>
                <Seta size={16} aria-hidden="true" />
                <Marca size={16} aria-hidden="true" />
                <span className="vtt-notas-nome">{n.titulo || "Sem Título"}</span>
                {meta && <span className="vtt-notas-meta">{meta}</span>}
              </button>
              {esta && (editando === n.id && podeEditar ? (
                <Formulario
                  nota={n} papel={papel} conta={conta} jogadores={jogadores} autorEhJogador={autorEhJogador}
                  aoCancelar={() => setEditando(null)}
                  aoSalvar={(m) => { if (gravar(passoEditarNota(n.id, m))) setEditando(null); }}
                />
              ) : (
                <div className="vtt-notas-corpo">
                  {n.texto ? <TextoRico texto={n.texto} /> : <p className="vtt-notas-vazio">Sem Texto</p>}
                  {(podeEditar || !solta) && (
                    <div className="vtt-notas-botoes">
                      {!solta && camera && (
                        <button type="button" className="vtt-botao" onClick={(e) => verNoMapa(n, e)}><LocateFixed size={16} aria-hidden="true" />Ver no Mapa</button>
                      )}
                      {podeEditar && <button type="button" className="vtt-botao" onClick={() => setEditando(n.id)}><Pencil size={16} aria-hidden="true" />Editar</button>}
                      {podeEditar && solta && escolherFerramenta && (
                        <button type="button" className="vtt-botao" aria-pressed={dados.nota.prendendo === n.id} onClick={() => prender(n)}>
                          <MapPin size={16} aria-hidden="true" />Prender no Mapa
                        </button>
                      )}
                      {podeEditar && !solta && (
                        <button type="button" className="vtt-botao" onClick={() => gravar(passoEditarNota(n.id, { x: null, y: null }))}>
                          <MapPinOff size={16} aria-hidden="true" />Soltar do Mapa
                        </button>
                      )}
                      {podeEditar && (apagando === n.id ? (
                        <>
                          <button
                            type="button" className="vtt-botao vtt-notas-perigo"
                            onClick={() => { if (gravar(passoApagarNota(n.id))) ferramentas.mudar({ nota: { selecionada: null } }); setApagando(null); }}
                          >
                            Confirmar Apagar
                          </button>
                          <button type="button" className="vtt-botao" onClick={() => setApagando(null)}>Cancelar</button>
                        </>
                      ) : (
                        <button type="button" className="vtt-botao" onClick={() => setApagando(n.id)}><Trash2 size={16} aria-hidden="true" />Apagar</button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

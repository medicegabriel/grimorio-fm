import { useState, useSyncExternalStore } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, EyeOff, Pencil, Plus, RotateCw, Send, Users } from "lucide-react";

import { PUBLICO, TIPO_MATERIAL } from "../contrato-cena.js";
import { LIMITES_DE_EDICAO } from "../ferramentas/edicao.js";
import EscolhaDePublico from "./EscolhaDePublico.jsx";
import MaterialAberto from "./MaterialAberto.jsx";
import { MODO_DE_PUBLICO as M, textoDoPublico } from "./publico-da-mesa.js";
import "./notas.css";

/* VTT dos Encontros, o painel MATERIAIS (tarefa T-45, 2026-12-22): imagem ou texto que o Mestre mostra a todos ou a jogadores
   escolhidos, e que fica aqui até o fim do Encontro. Quem não é Mestre só vê o que o banco entregou. */

const semOuvir = () => () => {};
const SEM_SALA = Object.freeze({ pronto: false, erro: null, avisoDoMaterial: null, materiais: [], enviando: false });
const lerSemSala = () => SEM_SALA;

const paraForm = (publico) => (publico === PUBLICO.TODOS || !Array.isArray(publico)
  ? { modo: M.TODOS, contas: [] } : { modo: M.ESCOLHIDOS, contas: publico });
const paraGravar = (v) => (v.modo === M.TODOS ? PUBLICO.TODOS : v.contas);
const semNinguem = (v) => v.modo === M.ESCOLHIDOS && v.contas.length === 0;
const escondido = (publico) => Array.isArray(publico) && publico.length === 0;

function Formulario({ material, sala, jogadores, enviando, aoFechar }) {
  const [tipo, setTipo] = useState(material?.tipo ?? TIPO_MATERIAL.TEXTO);
  const [titulo, setTitulo] = useState(material?.titulo ?? "");
  const [texto, setTexto] = useState(material?.texto ?? "");
  const [arquivo, setArquivo] = useState(null);
  const [publico, setPublico] = useState(() => (material && !escondido(material.publico) ? paraForm(material.publico) : { modo: M.TODOS, contas: [] }));
  const imagem = tipo === TIPO_MATERIAL.IMAGEM;
  const atual = imagem && material?.tipo === TIPO_MATERIAL.IMAGEM ? material.midia : null;
  const falta = semNinguem(publico) || (imagem ? !arquivo && !atual : !texto.trim());
  const enviar = async (e) => {
    e.preventDefault();
    const r = await sala.mostrar({ id: material?.id ?? null, tipo, titulo, texto, arquivo: imagem ? arquivo : null, midia: atual, publico: paraGravar(publico) });
    if (r.ok) aoFechar();
  };
  return (
    <form
      className="vtt-notas-formulario" onSubmit={enviar}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); aoFechar(); } }}
    >
      <fieldset className="vtt-notas-publico" disabled={enviando}>
        <legend>Tipo</legend>
        <label className="vtt-notas-opcao">
          <input type="radio" checked={!imagem} onChange={() => setTipo(TIPO_MATERIAL.TEXTO)} />Texto
        </label>
        <label className="vtt-notas-opcao" title={sala.temImagem() ? undefined : "Imagens da Sala Indisponíveis"}>
          <input type="radio" checked={imagem} disabled={!sala.temImagem()} onChange={() => setTipo(TIPO_MATERIAL.IMAGEM)} />Imagem
        </label>
      </fieldset>
      <label className="vtt-notas-campo">
        Título
        <input type="text" value={titulo} maxLength={LIMITES_DE_EDICAO.tituloDaNota} disabled={enviando} onChange={(e) => setTitulo(e.target.value)} autoFocus />
      </label>
      {imagem && (
        <label className="vtt-notas-campo">
          Arquivo de Imagem
          <input type="file" accept="image/*" disabled={enviando} onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
        </label>
      )}
      <label className="vtt-notas-campo">
        {imagem ? "Legenda" : "Texto"}
        <textarea value={texto} maxLength={LIMITES_DE_EDICAO.textoDaNota} disabled={enviando} onChange={(e) => setTexto(e.target.value)} />
      </label>
      <EscolhaDePublico valor={publico} aoMudar={setPublico} jogadores={jogadores} desativado={enviando} />
      <div className="vtt-notas-botoes">
        <button type="submit" className="vtt-botao vtt-principal" disabled={falta || enviando}>
          <Send size={16} aria-hidden="true" />{enviando ? "Enviando" : "Mostrar"}
        </button>
        <button type="button" className="vtt-botao" disabled={enviando} onClick={aoFechar}>Cancelar</button>
      </div>
    </form>
  );
}

function TrocaDePublico({ material, sala, jogadores, enviando, aoFechar }) {
  const [publico, setPublico] = useState(() => paraForm(material.publico));
  return (
    <div className="vtt-notas-formulario">
      <EscolhaDePublico valor={publico} aoMudar={setPublico} jogadores={jogadores} desativado={enviando} />
      <div className="vtt-notas-botoes">
        <button
          type="button" className="vtt-botao vtt-principal" disabled={enviando || semNinguem(publico)}
          onClick={async () => { if ((await sala.publicar(material.id, paraGravar(publico))).ok) aoFechar(); }}
        >
          Salvar
        </button>
        <button type="button" className="vtt-botao" onClick={aoFechar}>Cancelar</button>
      </div>
    </div>
  );
}

export default function PainelDeMateriais({ papel = "mestre", contexto = null }) {
  const sala = contexto?.materiais ?? null;
  const estado = useSyncExternalStore(sala?.ouvir ?? semOuvir, sala?.ler ?? lerSemSala);
  const [aberto, setAberto] = useState(null);
  const [form, setForm] = useState(null); // "novo", { editar: id } ou { publico: id }
  if (!sala) return <p className="vtt-notas-vazio">Só na Sala</p>;

  const mestre = papel === "mestre";
  const jogadores = sala.jogadores();
  const nomes = new Map(jogadores.map((j) => [j.id, j.nome]));
  const nomeDe = (id) => nomes.get(id) ?? "Participante";
  const fecharForm = () => setForm(null);

  return (
    <div className="vtt-notas">
      {estado.avisoDoMaterial && (
        <div className="vtt-aviso" role="status">
          <AlertTriangle size={16} aria-hidden="true" /><span>{estado.avisoDoMaterial}</span>
          <button type="button" className="vtt-botao" onClick={sala.limparAviso}>Fechar Aviso</button>
        </div>
      )}
      {estado.erro && (
        <div className="vtt-aviso" role="alert">
          <AlertTriangle size={16} aria-hidden="true" /><span>{estado.erro}</span>
          <button type="button" className="vtt-botao" onClick={() => sala.reler()}><RotateCw size={16} aria-hidden="true" />Tentar de Novo</button>
        </div>
      )}
      {mestre && form !== "novo" && (
        <button type="button" className="vtt-botao" disabled={estado.enviando} onClick={() => setForm("novo")}>
          <Plus size={16} aria-hidden="true" />Novo Material
        </button>
      )}
      {mestre && form === "novo" && <Formulario sala={sala} jogadores={jogadores} enviando={estado.enviando} aoFechar={fecharForm} />}
      {!estado.pronto && !estado.erro && <div className="vtt-carregando" role="status">Carregando</div>}
      {estado.pronto && estado.materiais.length === 0 && <p className="vtt-notas-vazio">Nenhum Material Mostrado</p>}
      <ul className="vtt-notas-lista">
        {estado.materiais.map((m) => {
          const esta = aberto === m.id;
          const Seta = esta ? ChevronDown : ChevronRight;
          const meta = mestre ? (escondido(m.publico) ? "Escondido" : textoDoPublico(m.publico, { nomeDe })) : null;
          return (
            <li key={m.id} className="vtt-notas-item">
              <button type="button" className="vtt-botao vtt-notas-titulo" aria-expanded={esta} onClick={() => { setAberto(esta ? null : m.id); fecharForm(); }}>
                <Seta size={16} aria-hidden="true" />
                <span className="vtt-notas-nome">{m.titulo || (m.tipo === TIPO_MATERIAL.IMAGEM ? "Imagem Sem Título" : "Texto Sem Título")}</span>
                {meta && <span className="vtt-notas-meta">{meta}</span>}
              </button>
              {esta && (form?.editar === m.id ? (
                <Formulario material={m} sala={sala} jogadores={jogadores} enviando={estado.enviando} aoFechar={fecharForm} />
              ) : (
                <>
                  <MaterialAberto material={m} baixar={sala.imagem} />
                  {mestre && (form?.publico === m.id ? (
                    <TrocaDePublico material={m} sala={sala} jogadores={jogadores} enviando={estado.enviando} aoFechar={fecharForm} />
                  ) : (
                    <div className="vtt-notas-botoes">
                      {!escondido(m.publico) && (
                        <>
                          <button type="button" className="vtt-botao" disabled={estado.enviando} onClick={() => sala.publicar(m.id, m.publico, { deNovo: true })}>
                            <Send size={16} aria-hidden="true" />Mostrar de Novo
                          </button>
                          <button type="button" className="vtt-botao" disabled={estado.enviando} onClick={() => sala.publicar(m.id, [])}>
                            <EyeOff size={16} aria-hidden="true" />Esconder
                          </button>
                        </>
                      )}
                      <button type="button" className="vtt-botao" disabled={estado.enviando} onClick={() => setForm({ publico: m.id })}>
                        <Users size={16} aria-hidden="true" />Público
                      </button>
                      <button type="button" className="vtt-botao" disabled={estado.enviando} onClick={() => setForm({ editar: m.id })}>
                        <Pencil size={16} aria-hidden="true" />Editar
                      </button>
                    </div>
                  ))}
                </>
              ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

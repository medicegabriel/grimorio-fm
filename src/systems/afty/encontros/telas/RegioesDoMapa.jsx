import React, { useState } from "react";
import { COMPORTAMENTO_REGIAO, normalizarRegiao } from "../vtt/contrato-cena.js";
import { pisosOrdenados } from "../vtt/pisos.js";
import { Aviso, Confirmar, Dialogo } from "./pecas-encontro";

const ROTULOS = { terrenoDificil: "Terreno Difícil", passagem: "Passagem", escuridao: "Escuridão" };
const campoNumero = (rotulo, nome, valor) => (
  <label className="ec-rotulado">
    <span>{rotulo}</span>
    <input className="afty-campo" name={nome} type="number" inputMode="decimal" step="any" defaultValue={valor} required />
  </label>
);

export default function RegioesDoMapa({ cena, piso, loja, onFechar }) {
  const [editando, setEditando] = useState(null);
  const [confirma, setConfirma] = useState(null);
  const [comportamento, setComportamento] = useState(COMPORTAMENTO_REGIAO.TERRENO_DIFICIL);
  const [erro, setErro] = useState(null);
  const [gravando, setGravando] = useState(false);
  const outrosPisos = pisosOrdenados(cena).filter((p) => p.id !== piso.id);
  const alterar = async (passo) => {
    setGravando(true);
    setErro(null);
    try {
      const editada = loja.editar(cena.id, (c) => ({
        ...c, pisos: c.pisos.map((p) => p.id === piso.id ? { ...p, regioes: passo(p.regioes) } : p),
      }));
      if (!editada.ok) { setErro(editada.erro); return; }
      const gravada = await loja.flush(cena.id);
      if (gravada?.ok === false) setErro(gravada.erro);
      else setEditando(null);
    } finally { setGravando(false); }
  };
  const abrirEditor = (regiao) => {
    setEditando(regiao ?? {});
    setComportamento(regiao?.comportamento ?? COMPORTAMENTO_REGIAO.TERRENO_DIFICIL);
  };
  const gravar = (e) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    const forma = editando.forma && editando.forma.tipo !== "retangulo" ? editando.forma : {
      tipo: "retangulo",
      pontos: [[Number(dados.get("x1")), Number(dados.get("y1"))], [Number(dados.get("x2")), Number(dados.get("y2"))]],
    };
    const destino = comportamento === COMPORTAMENTO_REGIAO.PASSAGEM
      ? { cenaId: String(dados.get("cena")), piso: String(dados.get("piso") ?? "") || null, x: Number(dados.get("x")), y: Number(dados.get("y")) }
      : null;
    if (destino) {
      const local = loja.lerCena(destino.cenaId);
      if (!local || (destino.piso && !local.pisos.some((p) => p.id === destino.piso))
        || (local.id === cena.id && (!destino.piso || destino.piso === piso.id))) {
        setErro("Escolha Um Destino em Outro Piso ou Cena");
        return;
      }
    }
    const regiao = normalizarRegiao({
      ...editando, id: editando.id ?? globalThis.crypto.randomUUID(),
      forma, comportamento, destino, visivelPara: dados.get("publico"),
    });
    if (!regiao) { setErro("Região Inválida"); return; }
    alterar((lista) => editando.id ? lista.map((anterior) => anterior.id === regiao.id ? regiao : anterior) : [...lista, regiao]);
  };

  return (
    <Dialogo titulo="Regiões" onFechar={() => { if (!gravando) onFechar(); }}>
      {erro && <Aviso>{erro}</Aviso>}
      {!editando ? (
        <>
          <ul>
            {piso.regioes.map((r) => (
              <li key={r.id} className="vtt-controles-cena">
                <strong>{ROTULOS[r.comportamento]}</strong>
                <button type="button" className="afty-botao" onClick={() => abrirEditor(r)}>Editar</button>
                <button type="button" className="afty-botao" onClick={() => setConfirma(r.id)}>Apagar</button>
              </li>
            ))}
          </ul>
          <button type="button" className="afty-botao" onClick={() => abrirEditor(null)}>Criar Região</button>
        </>
      ) : (
        <form onSubmit={gravar}>
          <div className="vtt-controles-cena">
            <label className="ec-rotulado">Comportamento
              <select className="afty-campo" value={comportamento} onChange={(e) => setComportamento(e.target.value)}>
                {Object.entries(ROTULOS).map(([id, rotulo]) => <option value={id} key={id}>{rotulo}</option>)}
              </select>
            </label>
            <label className="ec-rotulado">Visibilidade
              <select className="afty-campo" name="publico" defaultValue={editando.visivelPara ?? "todos"}>
                <option value="todos">Todos</option><option value="mestre">Mestre</option>
              </select>
            </label>
          </div>
          {(!editando.forma || editando.forma.tipo === "retangulo") && (
            <div className="vtt-controles-cena">
              {campoNumero("Início X (px)", "x1", editando.forma?.pontos[0][0] ?? 0)}
              {campoNumero("Início Y (px)", "y1", editando.forma?.pontos[0][1] ?? 0)}
              {campoNumero("Fim X (px)", "x2", editando.forma?.pontos[1][0] ?? cena.grade.celulaPx)}
              {campoNumero("Fim Y (px)", "y2", editando.forma?.pontos[1][1] ?? cena.grade.celulaPx)}
            </div>
          )}
          {comportamento === COMPORTAMENTO_REGIAO.PASSAGEM && (
            <div className="vtt-controles-cena">
              <label className="ec-rotulado">ID da Cena de Chegada
                <input className="afty-campo" name="cena" defaultValue={editando.destino?.cenaId ?? cena.id} required />
              </label>
              <label className="ec-rotulado">ID do Piso de Chegada
                <input className="afty-campo" name="piso" list="vtt-pisos-de-chegada" defaultValue={editando.destino?.piso ?? ""} />
                <datalist id="vtt-pisos-de-chegada">{outrosPisos.map((p) => <option value={p.id} key={p.id}>{p.nome}</option>)}</datalist>
              </label>
              {campoNumero("Chegada X (px)", "x", editando.destino?.x ?? 0)}
              {campoNumero("Chegada Y (px)", "y", editando.destino?.y ?? 0)}
            </div>
          )}
          <div className="vtt-controles-cena">
            <button type="submit" className="afty-botao" data-afty-tom="destaque" disabled={gravando}>Salvar Região</button>
            <button type="button" className="afty-botao" disabled={gravando} onClick={() => setEditando(null)}>Cancelar</button>
          </div>
        </form>
      )}
      {confirma && (
        <Confirmar titulo="Apagar Região?" rotulo="Apagar" onCancelar={() => setConfirma(null)} onConfirmar={() => {
          alterar((lista) => lista.filter((r) => r.id !== confirma));
          setConfirma(null);
        }} />
      )}
    </Dialogo>
  );
}

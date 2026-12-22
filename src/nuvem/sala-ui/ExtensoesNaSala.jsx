import React, { useState } from "react";
import { Blocks, FileUp, Flame, Lightbulb, Play, Plus, Trash2 } from "lucide-react";

import { Aviso } from "../../systems/afty/encontros/telas/pecas-encontro";
import { AVISOS_DA_EXTENSAO, criarBiblioteca, EXTENSAO_DE_REFERENCIA, luzesDaExtensao } from "../../systems/afty/encontros/vtt/extensoes";

/* As extensões nos Controles da Sala (VTT, T-47): a biblioteca do aparelho e as ativas da Sala. Só o Mestre abre. */

const PERMISSAO = { lerCena: "Ler Cena", desenhar: "Desenhar", criarMacros: "Criar Macros", ouvirEventos: "Ouvir Eventos" };
const TETO_DO_ARQUIVO = 1_000_000;

function Fichas({ rotulo, icone: Icone, combatentes, ligados, aoTocar }) {
  return (
    <div role="group" aria-label={rotulo}>
      <span className="ec-config-rotulo"><Icone aria-hidden="true" />{rotulo}</span>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, padding: "4px 0" }}>
        {combatentes.map((c) => (
          <button key={c.id} type="button" className="afty-botao" aria-pressed={ligados.has(c.id)} data-afty-tom={ligados.has(c.id) ? "destaque" : undefined} onClick={() => aoTocar(c.id)}>
            {c.nome}
          </button>
        ))}
      </div>
    </div>
  );
}

function MacroManual({ macro, combatentes, aoExecutar }) {
  const [alvo, setAlvo] = useState("");
  return (
    <div className="ec-config-linha">
      <span className="ec-config-rotulo"><Play aria-hidden="true" />{macro.nome || macro.id}</span>
      <select className="ec-campo" aria-label={`Alvo de ${macro.nome || macro.id}`} value={alvo} onChange={(e) => setAlvo(e.target.value)}>
        <option value="">Sem Alvo</option>
        {combatentes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
      <button type="button" className="afty-botao" onClick={() => aoExecutar(alvo ? [alvo] : [])}>Executar</button>
    </div>
  );
}

/** `ext` é o que `useExtensoesDaSala` devolve, e `mapa` o do Mestre (a chave e as cenas). */
export default function ExtensoesNaSala({ ext, mapa }) {
  const { loja, estado, combatentes } = ext;
  const [biblioteca] = useState(() => criarBiblioteca());
  const [instaladas, setInstaladas] = useState(() => biblioteca.ler());
  const [erro, setErro] = useState(null);
  const [, redesenhar] = useState(0);
  const naSala = new Map(estado.extensoes.map((x) => [x.id, x]));
  const linhas = [...instaladas, ...estado.extensoes.filter((x) => x.ativa && !instaladas.some((y) => y.id === x.id))];
  const chave = mapa.fonteVtt.ler();
  const comToken = combatentes.filter((c) => chave?.tokens[c.id]);
  const acesaEm = (id, modelo) => new Set(comToken.filter((c) => mapa.lojaDeCenas.lerCena(chave.tokens[c.id].cenaId)?.pisos
    .some((p) => p.luzes.some((l) => l.id === `ext:${id}:luz:${modelo}:${c.id}`))).map((c) => c.id));

  const daBiblioteca = (r) => { setErro(r.ok ? null : r.aviso); setInstaladas(biblioteca.ler()); };
  const importar = async (arquivo) => {
    if (!arquivo) return;
    daBiblioteca(arquivo.size > TETO_DO_ARQUIVO ? { ok: false, aviso: AVISOS_DA_EXTENSAO.GRANDE } : biblioteca.instalar(await arquivo.text()));
  };

  return (
    <section className="ec-config-grupo" aria-label="Extensões">
      <h3 className="ec-config-titulo"><Blocks aria-hidden="true" />Extensões<small className="ec-contagem">{estado.extensoes.filter((x) => x.ativa).length}</small></h3>
      {(erro ?? estado.aviso) && <Aviso onFechar={() => { setErro(null); loja.limparAviso(); }}>{erro ?? estado.aviso}</Aviso>}
      {linhas.map((x) => {
        const ativa = naSala.get(x.id)?.ativa ? naSala.get(x.id) : null;
        const { macros, codigo, soMarcados } = (ativa ?? x).conteudo.mestre;
        return (
          <div key={x.id} style={{ paddingBottom: 8 }}>
            <div className="ec-config-linha">
              <span className="ec-config-rotulo" title={(ativa ?? x).permissoes.map((p) => PERMISSAO[p]).join(", ")}>
                {x.nome || x.id} {(ativa ?? x).versao}{codigo ? " (Código Externo)" : ""}
              </span>
              {!ativa && (
                <button type="button" className="afty-passo" aria-label={`Remover ${x.nome || x.id}`} title="Remover" onClick={() => daBiblioteca(biblioteca.remover(x.id))}><Trash2 aria-hidden="true" /></button>
              )}
              {ativa && instaladas.some((y) => y.id === x.id && y.versao !== ativa.versao) && (
                <button type="button" className="afty-botao" onClick={() => loja.ativar(x)}>Atualizar</button>
              )}
              <button type="button" role="switch" aria-checked={!!ativa} className="ec-interruptor" aria-label={x.nome || x.id} onClick={() => (ativa ? loja.desativar(x.id) : loja.ativar(x))}>
                <span className="ec-interruptor-bola" aria-hidden="true" />
              </button>
            </div>
            <p className="ec-fila-meta">{(ativa ?? x).permissoes.map((p) => PERMISSAO[p]).join(", ")}</p>
            {ativa && macros.filter((m) => soMarcados.includes(m.id)).map((m) => (
              <Fichas key={m.id} rotulo={m.nome || m.id} icone={Flame} combatentes={combatentes} ligados={new Set(ativa.marcados[m.id])} aoTocar={(c) => loja.marcar(x.id, m.id, c)} />
            ))}
            {ativa && luzesDaExtensao(ativa).map((l) => (
              <Fichas key={l.id} rotulo={l.nome} icone={Lightbulb} combatentes={comToken} ligados={acesaEm(x.id, l.id)} aoTocar={(c) => { loja.luz(x.id, l.id, c); redesenhar((n) => n + 1); }} />
            ))}
            {ativa && macros.filter((m) => m.gatilho === "manual").map((m) => (
              <MacroManual key={m.id} macro={m} combatentes={combatentes} aoExecutar={(alvos) => loja.executar(x.id, m.id, { alvos, executor: alvos[0] ?? null })} />
            ))}
          </div>
        );
      })}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        <label className="afty-botao">
          <FileUp aria-hidden="true" />Instalar Extensão
          <input type="file" accept="application/json,.json" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} onChange={(e) => { importar(e.target.files[0]); e.target.value = ""; }} />
        </label>
        {!linhas.some((x) => x.id === EXTENSAO_DE_REFERENCIA.id) && (
          <button type="button" className="afty-botao" onClick={() => daBiblioteca(biblioteca.instalar(EXTENSAO_DE_REFERENCIA))}><Plus aria-hidden="true" />{EXTENSAO_DE_REFERENCIA.nome}</button>
        )}
      </div>
    </section>
  );
}

import { useMemo, useState } from "react";
import { Wand2, Undo2, Play, Trash2 } from "lucide-react";
import { Aviso, Dialogo } from "../../telas/pecas-encontro";
import { macroExplosaoEmArea, TIPOS_DE_DANO_DA_MACRO as TIPOS } from "../macros";
import { macrosDoEncontro, ESTADO_EXECUCAO } from "../macros-execucoes";
import { normalizarMacro, GATILHO_MANUAL } from "../contrato-macro";
import { celulaDoPonto } from "../grade";

/* VTT dos Encontros, o PAINEL DE MACROS (T-46, 2026-12-21). Chega por `import()` de dentro do mapa do Mestre.

   A Explosão em Área com os valores do formulário (Dano, Tipo, Raio e CD) centrada num token do mapa, as macros do Encontro
   (as manuais rodam sobre a seleção, as de evento só com Macros de Evento ligado) e as execuções guardadas, com Retomar e
   Desfazer da execução inteira. A conta é toda do intérprete (../macros.js) e do registro (../macros-execucoes.js). */

const ROTULO_DO_ESTADO = {
  [ESTADO_EXECUCAO.CONCLUIDA]: "Concluída",
  [ESTADO_EXECUCAO.INTERROMPIDA]: "Interrompida",
  [ESTADO_EXECUCAO.DESFEITA]: "Desfeita",
};
const ROTULO_DO_GATILHO = {
  inicioDoTurno: "Início do Turno", fimDoTurno: "Fim do Turno", novaRodada: "Nova Rodada", tokenMovido: "Token Movido",
  tokenEntrouNaRegiao: "Token Entrou na Região", portaMudou: "Porta Mudou", operacaoAplicada: "Operação Aplicada",
  pedidoCriado: "Pedido Criado", cenaTrocada: "Cena Trocada",
};

function Campo({ rotulo, children }) {
  return (
    <label className="ec-rotulado ec-rotulado-linha">
      <span>{rotulo}</span>
      {children}
    </label>
  );
}

/* A caixa do Encontro. O rótulo em volta também marca. */
const Caixa = (props) => <span className="ec-caixa"><input type="checkbox" {...props} /></span>;

/* A célula de origem de um token: o canto de cima à esquerda do espaço dele (`lado` quadrados). */
function origemDoToken(token, grade) {
  if (!token || !grade?.celulaPx) return null;
  const meio = ((token.lado ?? 1) - 1) * grade.celulaPx / 2;
  const q = celulaDoPonto(token.x - meio, token.y - meio, grade);
  return q ? { c: q.c, l: q.l, lado: token.lado ?? 1 } : null;
}

const operacoesDe = (e) => e.passos.filter((p) => Array.isArray(p.resultado?.delta)).length;

export default function PainelDeMacros({ encontro, acoes, tokens = [], grade = null, selecao: selecionados = [], focoId: foco = null, compacto = false, onFechar }) {
  const [executor, escolher] = useState("");
  const [marcados, marcar] = useState([]);
  const opcoes = encontro.combatentes.filter((c) => c.tipo !== "marcador");
  const focoId = compacto ? (opcoes.find((c) => c.id === executor) ?? opcoes[0])?.id : foco;
  const selecao = compacto ? opcoes.filter((c) => marcados.includes(c.id)).map((c) => c.id) : selecionados;
  const macros = useMemo(() => macrosDoEncontro(encontro), [encontro]);
  const [dano, setDano] = useState("6d6");
  const [tipoDano, setTipoDano] = useState("queimante");
  const [raio, setRaio] = useState("6");
  const [cd, setCd] = useState("15");
  const [centro, setCentro] = useState(focoId ?? selecao[0] ?? tokens[0]?.id ?? "");
  const [texto, setTexto] = useState("");
  const [avisos, setAvisos] = useState([]);

  const nomeDe = (id) => encontro.combatentes.find((c) => c.id === id)?.nome ?? id;
  const cdNum = Math.trunc(Number(cd));
  const raioNum = Number(String(raio).replace(",", "."));
  const tokenCentro = tokens.find((t) => t.id === centro) ?? null;
  const origem = origemDoToken(tokenCentro, grade);
  const contextoBase = { tokens, grade, alvos: selecao, token: focoId ?? selecao[0] ?? null };

  const mostrar = (r) => {
    const porAlvo = (r?.linhas ?? []).filter((l) => !l.ok && !l.repetido && !l.pendente && l.erro).map((l) => (l.alvo ? `${l.erro}: ${nomeDe(l.alvo)}` : l.erro));
    const lista = [...new Set([...(r?.avisos ?? []), ...(r?.erro ? [r.erro] : []), ...porAlvo])];
    setAvisos(lista);
  };

  const explodir = () => {
    const macro = macroExplosaoEmArea({ dano: dano.trim(), tipoDano, raioM: raioNum });
    if (!macro) { setAvisos(["Macro Inválida"]); return; }
    mostrar(acoes.macro({ macro, parametros: { cd: cdNum }, contexto: { ...contextoBase, origem } }));
  };

  const importar = () => {
    let bruto = null;
    try { bruto = JSON.parse(texto); } catch { bruto = null; }
    const m = normalizarMacro(bruto);
    if (!m) { setAvisos(["Macro Inválida"]); return; }
    acoes.configurarMacros((atual) => ({ ...atual, lista: [...atual.lista.filter((x) => x.id !== m.id), m] }));
    setTexto("");
    setAvisos([]);
  };

  const prontaExplosao = !!dano.trim() && Number.isFinite(raioNum) && raioNum > 0 && /^\d+$/.test(String(cd).trim()) && !!origem;

  return (
    <Dialogo titulo="Macros" icone={Wand2} onFechar={onFechar} largura="32rem">
      {avisos.map((a) => <Aviso key={a} onFechar={() => setAvisos((l) => l.filter((x) => x !== a))}>{a}</Aviso>)}

      {compacto && <>
        <Campo rotulo="Executor"><select className="ec-campo" value={focoId ?? ""} onChange={(e) => escolher(e.target.value)}>
          {opcoes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select></Campo>
        <Campo rotulo="CD"><input className="ec-campo" type="number" value={cd} onChange={(e) => setCd(e.target.value)} /></Campo>
        <fieldset><legend>Alvos</legend>{opcoes.map((c) => <label key={c.id} className="ec-rotulado ec-rotulado-linha">
          <Caixa checked={selecao.includes(c.id)} onChange={(e) => marcar(e.target.checked ? [...selecao, c.id] : selecao.filter((id) => id !== c.id))} />{c.nome}
        </label>)}</fieldset>
      </>}
      {!compacto && <section aria-label="Explosão em Área" className="ec-secao">
        <h3 className="afty-rotulo m-0!">Explosão em Área</h3>
        <Campo rotulo="Dano"><input className="ec-campo" value={dano} onChange={(e) => setDano(e.target.value)} data-foco-inicial /></Campo>
        <Campo rotulo="Tipo de Dano">
          <select className="ec-campo" value={tipoDano} onChange={(e) => setTipoDano(e.target.value)}>
            {TIPOS.map(([chave, nome]) => <option key={chave} value={chave}>{nome}</option>)}
          </select>
        </Campo>
        <Campo rotulo="Raio (m)"><input className="ec-campo ec-campo-num" inputMode="decimal" value={raio} onChange={(e) => setRaio(e.target.value)} /></Campo>
        <Campo rotulo="CD"><input className="ec-campo ec-campo-num" inputMode="numeric" value={cd} onChange={(e) => setCd(e.target.value.replace(/[^\d]/g, ""))} /></Campo>
        <Campo rotulo="Centro">
          <select className="ec-campo" value={centro} onChange={(e) => setCentro(e.target.value)}>
            {tokens.map((t) => <option key={t.id} value={t.id}>{t.nome ?? nomeDe(t.id)}</option>)}
          </select>
        </Campo>
        <button type="button" className="afty-botao" data-afty-tom="destaque" disabled={!prontaExplosao} onClick={explodir}>
          <Play aria-hidden="true" />Executar
        </button>
      </section>}

      <section aria-label="Macros do Encontro" className="ec-secao">
        <h3 className="afty-rotulo m-0!">Macros do Encontro</h3>
        <label className="ec-rotulado ec-rotulado-linha">
          <Caixa checked={macros.eventos} onChange={(e) => acoes.configurarMacros((m) => ({ ...m, eventos: e.target.checked }))} />
          <span>Macros de Evento</span>
        </label>
        {macros.lista.map((m) => (
          <div key={m.id} className="ec-rotulado ec-rotulado-linha">
            <span>{m.nome || m.id}</span>
            <span className="afty-rotulo">{m.gatilho === GATILHO_MANUAL ? "Manual" : ROTULO_DO_GATILHO[m.gatilho] ?? m.gatilho}</span>
            {m.passos.map((p, i) => /^(ataque|dano):/.test(p.rolar?.uso) && (
              <label key={i} className="ec-rotulado ec-rotulado-linha">
                <Caixa checked={p.rolar.consumir !== false} onChange={(ev) => {
                  const consumir = ev.target.checked;
                  acoes.configurarMacros((atual) => ({ ...atual, lista: atual.lista.map((x) => x.id !== m.id ? x : {
                    ...x, versao: x.versao + 1, passos: x.passos.map((s, j) => i === j ? { rolar: { ...s.rolar, consumir } } : s),
                  }) }));
                }} />
                <span>Consumir Recursos no Passo {i + 1}</span>
              </label>
            ))}
            {m.gatilho === GATILHO_MANUAL && (
              <button type="button" className="afty-botao" onClick={() => mostrar(acoes.macro({ macro: m, executor: focoId, parametros: { cd: cdNum }, contexto: { ...contextoBase, origem } }))}>
                <Play aria-hidden="true" />Executar
              </button>
            )}
            <button type="button" className="afty-passo" aria-label={`Remover ${m.nome || m.id}`} title={`Remover ${m.nome || m.id}`}
              onClick={() => acoes.configurarMacros((atual) => ({ ...atual, lista: atual.lista.filter((x) => x.id !== m.id) }))}>
              <Trash2 aria-hidden="true" />
            </button>
          </div>
        ))}
        <Campo rotulo="Importar Macro">
          <textarea className="ec-campo" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} spellCheck={false} />
        </Campo>
        <button type="button" className="afty-botao" disabled={!texto.trim()} onClick={importar}>Importar</button>
      </section>

      {macros.execucoes.length > 0 && <section aria-label="Execuções" className="ec-secao">
        <h3 className="afty-rotulo m-0!">Execuções</h3>
        {macros.execucoes.map((e) => (
          <div key={e.idExecucao} className="ec-rotulado ec-rotulado-linha">
            <span>{e.nome || e.macroId}</span>
            <span className="afty-rotulo">{ROTULO_DO_ESTADO[e.estado]}, {operacoesDe(e)} {operacoesDe(e) === 1 ? "Operação" : "Operações"}</span>
            {e.estado === ESTADO_EXECUCAO.INTERROMPIDA && (
              <button type="button" className="afty-botao" onClick={() => mostrar(acoes.retomarMacro(e.idExecucao, { tokens, grade }))}>
                <Play aria-hidden="true" />Retomar
              </button>
            )}
            {!e.desfeita && operacoesDe(e) > 0 && (
              <button type="button" className="afty-botao" onClick={() => mostrar(acoes.desfazerMacro(e.idExecucao))}>
                <Undo2 aria-hidden="true" />Desfazer
              </button>
            )}
          </div>
        ))}
      </section>}
    </Dialogo>
  );
}

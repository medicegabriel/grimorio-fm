import React, { useMemo, useState } from "react";
import { Search, Plus, Minus, User, Users, Swords, UserPlus, X, Check, Link2 } from "lucide-react";

import { nivelDaFicha } from "../../afty-addons";
import { rotuloDoNivel, sistemaDaFicha } from "../../afty-sistema";
import { LADO } from "../afty-encontro";
import { Retrato, Vazio } from "./pecas-encontro";
import { LADO_PECA, contagem } from "./pecas-dados";

/**
 * ============================================================
 * ADICIONAR AO ENCONTRO: o inventário do grupo (etapa 6a)
 * ============================================================
 * Três abas, porque são três coisas diferentes: o PERSONAGEM entra ligado à ficha
 * dele (uma vez por Encontro), a CRIATURA entra como cópia (Goblin #1, #2, #3) e
 * o combatente SEM FICHA é só nome e iniciativa. A lista é o inventário da lista
 * de Encontros da rota (`inventarioDoGrupo`), já filtrado pela fronteira da chave.
 *
 * Serve ao planejamento e aos Reforços no meio da luta (`comIniciativa`).
 *
 * LIGAR FICHA (2026-12-29): com `aoLigar` a mesma lista ESCOLHE uma ficha para um token que já existe. Sem quantidade, sem a aba Sem
 * Ficha, e com `presentes` (os personagens que já estão no Encontro) na frente, que por isso saem da aba Personagens.
 * ============================================================
 */

const ABAS = [
  { id: "personagem", rotulo: "Personagens", icone: User },
  { id: "criatura", rotulo: "Criaturas", icone: Swords },
  { id: "marcador", rotulo: "Sem Ficha", icone: UserPlus },
];

const NO_ENCONTRO = { id: "presente", rotulo: "No Encontro", icone: Users };
const SEM_PRESENTES = [];

function nivelDe(entrada) {
  const f = entrada.ficha;
  if (entrada.semFicha) return "";
  if (entrada.motor === "252") return `ND ${f?.core?.nd ?? "?"}`;
  try { return `${rotuloDoNivel(sistemaDaFicha(f))} ${nivelDaFicha(f)}`; } catch { return ""; }
}

const livroDe = (entrada) => (entrada.motor === "252" ? "2.5.2" : entrada.tipo === "personagem" ? null : "Afty");

function Passo({ valor, onValor }) {
  return (
    <span className="ec-passo" role="group" aria-label="Quantidade">
      <button type="button" className="afty-passo" onClick={() => onValor(Math.max(1, valor - 1))} disabled={valor <= 1} aria-label="Uma a Menos" title="Uma a Menos"><Minus aria-hidden="true" /></button>
      <span className="ec-passo-num" aria-live="polite">{valor}</span>
      <button type="button" className="afty-passo" onClick={() => onValor(Math.min(20, valor + 1))} disabled={valor >= 20} aria-label="Uma a Mais" title="Uma a Mais"><Plus aria-hidden="true" /></button>
    </span>
  );
}

/* A mesma quantidade em pouco espaço: na linha estreita o menos, o mais e o Adicionar não cabem ao lado do nome. O
   `encontro-g2.css` mostra um dos dois, pela largura da lista. */
function Quantidade({ valor, onValor, nome }) {
  return (
    <select className="ec-campo ec-inv-qtd" value={valor} onChange={(e) => onValor(Number(e.target.value))} aria-label={`Quantidade de ${nome}`}>
      {Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
    </select>
  );
}

function LinhaDoInventario({ entrada, naLuta, onAdicionar, aoLigar = null }) {
  const [qtd, setQtd] = useState(1);
  const f = entrada.ficha;
  const ehPersonagem = entrada.tipo === "personagem";
  const livro = livroDe(entrada);
  return (
    <li className="ec-inv-linha">
      <Retrato url={f?.portraitUrl} foco={f?.portraitFocus} nome={f?.name} tamanho="sm" />
      <span className="ec-inv-texto">
        <span className="ec-inv-nome" title={f?.name}>{f?.name || "Sem Nome"}</span>
        <span className="ec-inv-meta">
          <span className="afty-base">{nivelDe(entrada)}</span>
          {livro && <span className="afty-chip">{livro}</span>}
        </span>
      </span>
      {!ehPersonagem && !aoLigar && <><Passo valor={qtd} onValor={setQtd} /><Quantidade valor={qtd} onValor={setQtd} nome={f?.name} /></>}
      {aoLigar ? (
        <button type="button" className="afty-botao ec-inv-botao" onClick={() => aoLigar(entrada)} aria-label={`Ligar ${f?.name}`} title="Ligar">
          <Link2 aria-hidden="true" /><span>Ligar</span>
        </button>
      ) : ehPersonagem && naLuta ? (
        <button type="button" className="afty-botao ec-inv-botao" disabled aria-label={`${f?.name} Já Está na Luta`} title="Na Luta">
          <Check aria-hidden="true" /><span>Na Luta</span>
        </button>
      ) : (
        <button type="button" className="afty-botao ec-inv-botao" onClick={() => { onAdicionar(entrada, { quantidade: qtd }); setQtd(1); }} aria-label={`Adicionar ${f?.name}`} title="Adicionar">
          <Plus aria-hidden="true" /><span>Adicionar</span>
        </button>
      )}
    </li>
  );
}

function SemFicha({ onAdicionar }) {
  const [nome, setNome] = useState("");
  const [mod, setMod] = useState("");
  const [lado, setLado] = useState(LADO.JOGADOR);
  const pronto = nome.trim().length > 0;
  const cria = () => {
    if (!pronto) return;
    onAdicionar({ nome: nome.trim(), mod: Math.trunc(Number(mod) || 0), lado });
    setNome(""); setMod("");
  };
  return (
    <div className="ec-semficha">
      <label className="ec-rotulado">
        <span>Nome</span>
        <input className="ec-campo" value={nome} onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") cria(); }} placeholder="Nome do Combatente" />
      </label>
      <div className="ec-semficha-linha">
        <label className="ec-rotulado">
          <span>Mod. Iniciativa</span>
          <input className="ec-campo ec-campo-num" inputMode="numeric" value={mod} onChange={(e) => setMod(e.target.value.replace(/[^\d+-]/g, ""))} onKeyDown={(e) => { if (e.key === "Enter") cria(); }} placeholder="0" data-largura="larga" />
        </label>
        <span className="ec-rotulado">
          <span>Lado</span>
          <span className="ec-segmentos" role="group" aria-label="Lado">
            {Object.values(LADO).map((l) => {
              const P = LADO_PECA[l];
              const Icone = P.icone;
              return (
                <button key={l} type="button" className="ec-segmento" aria-pressed={lado === l} onClick={() => setLado(l)}>
                  <Icone aria-hidden="true" />{P.rotulo}
                </button>
              );
            })}
          </span>
        </span>
      </div>
      <button type="button" className="afty-botao" onClick={cria} disabled={!pronto}><Plus aria-hidden="true" />Adicionar</button>
    </div>
  );
}

export default function AdicionarCombatentes({
  inventario, naLuta, onAdicionarFicha, onAdicionarMarcador, abaInicial = "personagem", iniciativa = null, aoLigar = null, presentes = SEM_PRESENTES,
}) {
  const [aba, setAba] = useState(abaInicial);
  const [busca, setBusca] = useState("");
  const porTipo = useMemo(() => {
    const out = { personagem: [], criatura: [], presente: presentes };
    for (const e of inventario?.fichas ?? []) (out[e.tipo] ?? out.criatura).push(e);
    if (aoLigar) out.personagem = out.personagem.filter((e) => !naLuta?.has(String(e.ficha.id)));
    return out;
  }, [inventario, presentes, naLuta, aoLigar]);
  const abas = aoLigar ? [...(presentes.length ? [NO_ENCONTRO] : []), ...ABAS.filter((a) => a.id !== "marcador")] : ABAS;
  const dePersonagem = aba !== "criatura";
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (porTipo[aba] ?? []).filter((e) => !q || String(e.ficha?.name ?? "").toLowerCase().includes(q));
  }, [porTipo, aba, busca]);

  return (
    <div className="ec-adicionar">
      {iniciativa}
      <div className="ec-abas-mini" role="tablist" aria-label={aoLigar ? "Ficha" : "O Que Adicionar"}>
        {abas.map((a) => {
          const Icone = a.icone;
          const n = a.id === "marcador" ? null : porTipo[a.id].length;
          return (
            <button key={a.id} type="button" role="tab" aria-selected={aba === a.id} className="ec-aba-mini" onClick={() => setAba(a.id)}>
              <Icone aria-hidden="true" />{a.rotulo}{n != null && <small>{n}</small>}
            </button>
          );
        })}
      </div>

      {aba === "marcador" ? (
        <SemFicha onAdicionar={onAdicionarMarcador} />
      ) : (
        <>
          <label className="ec-busca">
            <Search aria-hidden="true" />
            <input
              type="text" value={busca} onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape" && busca) { e.preventDefault(); setBusca(""); } }}
              placeholder={dePersonagem ? "Buscar Personagem" : "Buscar Criatura"}
              aria-label={dePersonagem ? "Buscar Personagem" : "Buscar Criatura"}
            />
            {busca && <button type="button" className="afty-passo" onClick={() => setBusca("")} aria-label="Limpar a Busca" title="Limpar a Busca"><X aria-hidden="true" /></button>}
          </label>
          {lista.length === 0 ? (
            <Vazio icone={dePersonagem ? User : Swords} titulo={
              porTipo[aba].length === 0
                ? (!dePersonagem ? "Nenhuma Criatura no Grimório" : aoLigar && naLuta?.size ? "Nenhum Personagem Fora do Encontro" : "Nenhum Personagem no Grimório")
                : "Nada com Esse Nome"
            } />
          ) : (
            <>
              <p className="ec-contagem">{contagem(lista.length, dePersonagem ? "Personagem" : "Criatura", dePersonagem ? "Personagens" : "Criaturas")}</p>
              <ul className="ec-inv-lista">
                {lista.map((e) => (
                  <LinhaDoInventario key={`${e.chave}:${e.ficha.id}`} entrada={e} naLuta={naLuta?.has(String(e.ficha.id))} onAdicionar={onAdicionarFicha} aoLigar={aoLigar} />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

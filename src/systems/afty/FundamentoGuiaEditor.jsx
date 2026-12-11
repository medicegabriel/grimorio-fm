import React, { useState } from "react";
import { FUNDAMENTOS_GUIA, BONUS_FUNDAMENTO, TERRENO_FUNDAMENTO, resolverFundamentoGuia, quantidadeItensFundamento, NIVEIS_APTIDAO_FUNDAMENTO } from "./afty-fundamentos-guia";
import { AFTY_PERICIAS, AFTY_ATAQUES } from "./afty-pericias-catalogo";
import { AFTY_RESISTENCIAS } from "./afty-schema";

const CAMPOS = {
  aptidao: ["Aptidão escolhida", "Pré-requisitos e benefício base"],
  nivelAptidao: ["Trilha de Aptidão", "Pré-requisitos e benefício base"],
  dominio: ["Domínio não letal", "Benefícios do Domínio"],
  itens: ["Item", "Efeito ao consumir"],
  shikigami: ["Shikigami de Técnica", "Vínculo obrigatório dos Feitiços"],
  equipamento: ["Equipamento de Técnica", "Feitiço passivo de nível 0"],
  oficio: ["Ofício", "Kit de Ofício"],
  acumulos: ["Recurso acumulado", "Limite de acúmulos", "Gatilho de ganho", "Gatilho de perda", "Feitiços ou propriedade que consomem acúmulos"],
  terreno: ["Terreno", "Característica 1", "Característica 2"],
  tipoDano: ["Tipo de dano"],
  condicao: ["Condição fraca", "Evolução média", "Evolução forte"],
  anularFisico: ["Gatilho específico", "Limite de usos", "Custo", "Exceções"],
  anularMental: ["Gatilho específico", "Limite de usos", "Custo", "Exceções"],
  copia: ["Gatilho de cópia", "Ação e rolagem", "Armazenamento"],
  aleatoriedade: ["Efeito", "Gatilho", "Fraqueza"],
  transformacao: ["Transformação", "Feitiços vinculados", "Característica de Feto"],
  invocacaoDefinitiva: ["Invocação Definitiva"],
  verAlma: ["Percepção da alma"],
  compreenderAlma: ["Aplicações na alma"],
  teletransporte: ["Movimento espacial", "Limites"],
};

const controle = "w-full min-w-0 rounded border border-slate-600 bg-slate-950 px-2 py-1.5 text-xs text-slate-100";
function Lista({ label, value, options, onChange }) {
  return <label className="block min-w-0 text-xs text-slate-300">{label}
    <select aria-label={label} className={`${controle} mt-1`} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      <option value="">Selecionar</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </label>;
}

export default function FundamentoGuiaEditor({ value, onChange, nivel, bt, fontesDano = [], tiposDano = {} }) {
  const [tipo, setTipo] = useState("");
  const escolhas = Array.isArray(value?.escolhas) ? value.escolhas : [];
  const resultado = resolverFundamentoGuia(value, nivel);
  const salvar = (novas) => onChange({ ...value, versao: 1, escolhas: novas });
  const patch = (indice, valores) => salvar(escolhas.map((e, i) => i === indice ? { ...e, ...valores } : e));
  const opcoesAlvo = (tipoAlvo) => {
    if (tipoAlvo === "pericia") return AFTY_PERICIAS.map((p) => ({ value: p.id, label: p.nome }));
    if (tipoAlvo === "ataque") return AFTY_ATAQUES.map((p) => ({ value: p.id, label: p.nome }));
    if (tipoAlvo === "tr") return AFTY_RESISTENCIAS;
    if (tipoAlvo === "tipoDano") return Object.entries(tiposDano).map(([value, label]) => ({ value, label }));
    return fontesDano;
  };
  const selecionado = FUNDAMENTOS_GUIA.find((d) => d.id === tipo);
  return <details className="my-3 rounded-lg border border-purple-800/60 bg-purple-950/10" open={escolhas.length > 0 || undefined}>
    <summary className="cursor-pointer p-3 text-sm font-semibold text-purple-200" title="Guia de Fundamentos Amaldiçoados, página 2. Prejuízos não concedem pontos adicionais.">
      Criação do Fundamento <span className="ml-2 tabular-nums">{resultado.pontos}/4 pontos</span>
    </summary>
    <div className="space-y-3 p-3 pt-0">
      {escolhas.map((e, i) => {
        const def = FUNDAMENTOS_GUIA.find((d) => d.id === e.tipo);
        const bonus = e.bonus ?? [];
        const qtd = e.tipo === "bonusInteiro" && e.dividir ? 2 : 1;
        return <div key={i} className="space-y-2 rounded border border-slate-700 p-3">
          <div className="flex items-start justify-between gap-2">
            <strong className="text-xs text-slate-200" title={`Guia de Fundamentos Amaldiçoados, página ${def?.pagina ?? 2}`}>{def?.nome ?? "Fundamento desconhecido"} · {def?.custo ?? "?"} ponto(s)</strong>
            <button type="button" aria-label={`Remover ${def?.nome ?? "fundamento"} ${i + 1}`} className="text-xs text-red-300" onClick={() => salvar(escolhas.filter((_, n) => n !== i))}>Remover</button>
          </div>
          {e.tipo?.startsWith("bonus") && <>
            {e.tipo === "bonusInteiro" && <label className="flex items-center gap-2 text-xs text-slate-300">
              <input type="checkbox" checked={!!e.dividir} onChange={(ev) => patch(i, { dividir: ev.target.checked, bonus: ev.target.checked ? [bonus[0] ?? {}, {}] : [bonus[0] ?? {}] })} />Dois benefícios de metade do BT
            </label>}
            {Array.from({ length: qtd }, (_, n) => {
              const b = bonus[n] ?? {};
              const regra = BONUS_FUNDAMENTO.find((r) => r.id === b.canal);
              const mudar = (v) => patch(i, { bonus: Array.from({ length: qtd }, (_, j) => j === n ? { ...b, ...v } : bonus[j] ?? {}) });
              return <div key={n} className="grid gap-2 sm:grid-cols-2">
                <Lista label={`Benefício ${n + 1}`} value={b.canal} options={BONUS_FUNDAMENTO.filter((r) => r.grupo === e.tipo).map((r) => ({ value: r.id, label: r.nome }))} onChange={(canal) => mudar({ canal, alvo: "" })} />
                {regra?.alvo && <Lista label={`Alvo ${n + 1}`} value={b.alvo} options={opcoesAlvo(regra.alvo)} onChange={(alvo) => mudar({ alvo })} />}
              </div>;
            })}
            <output className="block text-xs text-purple-200" title={qtd === 2 || e.tipo === "bonusMetade" ? "metade(BT)" : "BT"}>Bônus por benefício: +{qtd === 2 || e.tipo === "bonusMetade" ? Math.floor(bt / 2) : bt}</output>
          </>}
          {e.tipo === "critico" && <Lista label="Arma ou ataque desarmado" value={e.alvo} options={fontesDano.filter((o) => o.value !== "arma" && o.value !== "feitico" && !/^(cat|grupo|prop|tipo|feitico):/.test(o.value))} onChange={(alvo) => patch(i, { alvo })} />}
          {e.tipo === "critico" && <output className="block text-xs text-purple-200" title="Guia, página 2. Redução nos níveis 9 e 15.">Redução da margem: {Number(nivel >= 9) + Number(nivel >= 15)}</output>}
          {(CAMPOS[e.tipo] ?? []).map((campo) => <label key={campo} className="block text-xs text-slate-300">{campo}
            <input className={`${controle} mt-1`} aria-label={campo} value={e.parametros?.[campo] ?? ""} onChange={(ev) => {
              const parametros = { ...e.parametros, [campo]: ev.target.value };
              patch(i, { parametros, detalhes: Object.values(parametros).filter(Boolean).join("\n") });
            }} />
          </label>)}
          {e.tipo === "itens" && <output className="block text-xs text-purple-200" title="5 × BT, conforme decisão do autor e página 5 do guia">{quantidadeItensFundamento(bt)} itens</output>}
          {["aptidao", "nivelAptidao"].includes(e.tipo) && <output className="block text-xs text-purple-200" title="Progressão do guia, página 4, confirmada pelo autor">Níveis {NIVEIS_APTIDAO_FUNDAMENTO.join(" / ")}</output>}
          {e.tipo === "invocacaoDefinitiva" && <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={!!e.restricaoMecamaru} onChange={(ev) => patch(i, { restricaoMecamaru: ev.target.checked })} />Restrição do Mecamaru</label>}
          {e.tipo === "terreno" && (TERRENO_FUNDAMENTO[bt] ? <output className="block text-xs text-purple-200">Área {TERRENO_FUNDAMENTO[bt].area} m · Profundidade {TERRENO_FUNDAMENTO[bt].profundidade} m · {TERRENO_FUNDAMENTO[bt].pe} PE</output> : <p role="alert" className="text-xs text-amber-300">BT fora da tabela de terreno do guia</p>)}
          {e.tipo === "acumulos" && <output className="block text-xs text-purple-200" title="Guia, página 7. Gasto por efeito numérico.">Limite de gasto numérico: {Math.floor(bt / 2)}</output>}
          {e.tipo === "aleatoriedade" && <output className="block text-xs text-purple-200" title="Guia, página 11. Limite padrão, exceções dependem do fundamento.">Limite padrão: {bt} usos</output>}
          {e.tipo === "dominio" && <output className="block text-xs text-purple-200">Nível 4 · 10 PE · Domínio não letal</output>}
        </div>;
      })}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1"><Lista label="Benefício do Fundamento" value={tipo} options={FUNDAMENTOS_GUIA.map((d) => ({ value: d.id, label: `${d.nome} (${d.custo})` }))} onChange={setTipo} /></div>
        <button type="button" className="rounded bg-purple-800 px-3 py-2 text-xs text-white disabled:opacity-40" disabled={!selecionado || resultado.restantes < selecionado.custo} onClick={() => { salvar([...escolhas, { tipo, bonus: tipo.startsWith("bonus") ? [{}] : undefined }]); setTipo(""); }}>Adicionar benefício</button>
      </div>
      {resultado.avisos.map((aviso, i) => <p key={i} role="alert" className="text-xs text-amber-300">{aviso}</p>)}
    </div>
  </details>;
}

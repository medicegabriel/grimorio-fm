/**
 * O Bônus de um item do Criar Homebrew: linhas de Canal, Valor e Quando, e o
 * botão Avançado, que troca as linhas pelo editor do Motor do criador
 * (`renderMotor`, o mesmo `MotorEfeitosEditor` que a aba já recebe). Vale igual
 * em todo tipo: o efeito de Origem, Clã e Treinamento que lê a bancada desce ao
 * estágio principal do motor, então o "Quando" funciona lá também.
 */
import { Plus, Trash2 } from "lucide-react";
import { AFTY_ATTRS } from "../afty-schema";
import { AFTY_PERICIAS } from "../afty-pericias-catalogo";
import {
  BONUS_SIMPLES, QUANDO_SIMPLES, novaLinhaDeBonus, efeitosDasLinhas, linhasDosEfeitos,
} from "./homebrew-formas";
import { CAMPO, Escolha, Rotulo } from "./campos";

const ROTULO_QUANDO = Object.fromEntries(QUANDO_SIMPLES.map((q) => [q.id, q.rotulo]));

export default function BonusSimples({ bonus, onChange, estados = [], ctx, chaveDoEstado, renderMotor, titulo = "Bônus" }) {
  const b = bonus ?? { avancado: false, linhas: [], efeitos: [] };
  const linhas = b.linhas ?? [];
  const opcoesQuando = [
    ...QUANDO_SIMPLES.map((q) => ({ value: q.id, label: ROTULO_QUANDO[q.id] })),
    ...estados.map((e) => ({ value: `estado:${e.chave}`, label: e.nome || "Estado sem Nome" })),
  ];
  const mudaLinha = (i, parcial) => onChange({
    ...b,
    linhas: linhas.map((l, j) => {
      if (j !== i) return l;
      const nova = { ...l, ...parcial };
      if (parcial.canal !== undefined) nova.alvo = "";
      return nova;
    }),
  });
  const podeAvancado = typeof renderMotor === "function";
  const voltaSimples = b.avancado ? linhasDosEfeitos(b.efeitos, chaveDoEstado) : null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Rotulo>{titulo}</Rotulo>
        {podeAvancado && (
          <button
            type="button"
            className="ml-auto afty-botao px-2 py-0.5 text-[11px]"
            aria-pressed={b.avancado}
            disabled={b.avancado && !voltaSimples}
            onClick={() => (b.avancado
              ? onChange({ avancado: false, linhas: voltaSimples ?? [], efeitos: [] })
              : onChange({ avancado: true, linhas: [], efeitos: efeitosDasLinhas(linhas, ctx) }))}
          >
            {b.avancado ? "Simples" : "Avançado"}
          </button>
        )}
      </div>

      {b.avancado ? (
        renderMotor(b.efeitos ?? [], (efeitos) => onChange({ ...b, efeitos }))
      ) : (
        <>
          {linhas.map((l, i) => {
            const def = BONUS_SIMPLES.find((x) => x.canal === l.canal);
            return (
              <div key={i} className="flex flex-wrap items-end gap-1.5">
                <Escolha
                  rotulo="Canal" valor={l.canal} onChange={(canal) => mudaLinha(i, { canal })}
                  opcoes={BONUS_SIMPLES.map((x) => ({ value: x.canal, label: x.rotulo }))}
                />
                {def?.alvo === "atributo" && (
                  <Escolha
                    rotulo="Qual Atributo" valor={l.alvo} onChange={(alvo) => mudaLinha(i, { alvo })}
                    opcoes={[{ value: "", label: "Escolha" }, ...AFTY_ATTRS.map((a) => ({ value: a.key, label: a.label }))]}
                  />
                )}
                {def?.alvo === "pericia" && (
                  <Escolha
                    rotulo="Qual Perícia" valor={l.alvo} onChange={(alvo) => mudaLinha(i, { alvo })}
                    opcoes={[{ value: "", label: "Escolha" }, ...AFTY_PERICIAS.map((p) => ({ value: p.id, label: p.nome }))]}
                  />
                )}
                <label className="flex flex-col gap-0.5">
                  <Rotulo>Valor</Rotulo>
                  <input
                    type="number" inputMode="decimal" step="any"
                    className={`${CAMPO} w-20 tabular-nums`}
                    value={l.valor ?? ""}
                    onChange={(e) => mudaLinha(i, { valor: e.target.value === "" ? "" : Number(e.target.value) })}
                  />
                </label>
                {opcoesQuando.length > 1 && (
                  <Escolha rotulo="Quando" valor={l.quando || "sempre"} onChange={(quando) => mudaLinha(i, { quando })} opcoes={opcoesQuando} />
                )}
                <button
                  type="button"
                  className="afty-botao p-1.5 hover:text-rose-300"
                  aria-label="Remover Bônus" title="Remover Bônus"
                  onClick={() => onChange({ ...b, linhas: linhas.filter((_, j) => j !== i) })}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="afty-botao px-2 py-1 inline-flex items-center gap-1 text-[11px]"
            onClick={() => onChange({ ...b, linhas: [...linhas, novaLinhaDeBonus()] })}
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            Adicionar Bônus
          </button>
        </>
      )}
    </div>
  );
}

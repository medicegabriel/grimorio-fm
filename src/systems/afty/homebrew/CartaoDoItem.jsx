/**
 * Um item do Criar Homebrew: o cartão que recolhe, com os campos do tipo dele.
 * A forma de cada tipo (o que vira o quê no pacote) mora em `homebrew-formas.js`.
 * Aqui só se desenha e se devolve o item mudado.
 */
import { useState } from "react";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { AFTY_ATTRS } from "../afty-schema";
import { AFTY_PERICIAS } from "../afty-pericias-catalogo";
import BonusSimples from "./BonusSimples";
import { AreaTexto, Escolha, Linha, Marcar, MensagemHomebrew, Numero, Rotulo, Texto } from "./campos";
import {
  REQUISITOS_DO_TIPO, ROTULO_REQUISITO, novaCaracteristica, rotuloDoTipo,
} from "./homebrew-formas";

const ATRIBUTOS = AFTY_ATTRS.map((a) => ({ value: a.key, label: a.label }));

function novoRequisito(tipo) {
  switch (tipo) {
    case "nd": return { tipo, valor: 1 };
    case "atributo": return { tipo, attr: "forca", valor: 12 };
    case "pericia": return { tipo, pericia: "", nivel: "treinado" };
    case "trilha": return { tipo, trilha: "au", valor: 1 };
    default: return { tipo: "nota", texto: "" };
  }
}

function Requisitos({ tipoItem, lista, onChange, trilhas }) {
  const tipos = REQUISITOS_DO_TIPO[tipoItem] ?? [];
  const [novo, setNovo] = useState(tipos[0]);
  const muda = (i, parcial) => onChange(lista.map((r, j) => (j === i ? { ...r, ...parcial } : r)));
  return (
    <div className="space-y-1.5">
      <Rotulo>Pré-Requisitos</Rotulo>
      {lista.map((r, i) => (
        <Linha key={i}>
          <span className="text-[12px] text-slate-300 min-w-[7rem] pb-1.5">{ROTULO_REQUISITO[r.tipo]}</span>
          {r.tipo === "nd" && <Numero rotulo="Nível" valor={r.valor} min={1} onChange={(valor) => muda(i, { valor })} />}
          {r.tipo === "atributo" && (
            <>
              <Escolha rotulo="Atributo" valor={r.attr} opcoes={ATRIBUTOS} onChange={(attr) => muda(i, { attr })} />
              <Numero rotulo="Valor" valor={r.valor} min={1} onChange={(valor) => muda(i, { valor })} />
            </>
          )}
          {r.tipo === "pericia" && (
            <>
              <Escolha
                rotulo="Perícia" valor={r.pericia} onChange={(pericia) => muda(i, { pericia })}
                opcoes={[{ value: "", label: "Escolha" }, ...AFTY_PERICIAS.map((p) => ({ value: p.id, label: p.nome }))]}
              />
              <Escolha
                rotulo="Treino" valor={r.nivel} onChange={(nivel) => muda(i, { nivel })}
                opcoes={[{ value: "treinado", label: "Treinado" }, { value: "mestre", label: "Mestre" }]}
              />
            </>
          )}
          {r.tipo === "trilha" && (
            <>
              <Escolha rotulo="Aptidão" valor={r.trilha} onChange={(trilha) => muda(i, { trilha })}
                opcoes={trilhas.map((t) => ({ value: t.key, label: t.label }))} />
              <Numero rotulo="Nível" valor={r.valor} min={1} onChange={(valor) => muda(i, { valor })} />
            </>
          )}
          {r.tipo === "nota" && <Texto rotulo="Texto" valor={r.texto} largo onChange={(t) => muda(i, { texto: t })} />}
          <button
            type="button" className="afty-botao p-1.5 hover:text-rose-300" aria-label="Remover Requisito" title="Remover Requisito"
            onClick={() => onChange(lista.filter((_, j) => j !== i))}
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </Linha>
      ))}
      <Linha>
        <Escolha rotulo="Tipo de Requisito" valor={novo} onChange={setNovo}
          opcoes={tipos.map((t) => ({ value: t, label: ROTULO_REQUISITO[t] }))} />
        <button
          type="button" className="afty-botao px-2 py-1 inline-flex items-center gap-1 text-[11px]"
          onClick={() => onChange([...lista, novoRequisito(novo)])}
        >
          <Plus className="w-3 h-3" aria-hidden="true" />
          Adicionar Requisito
        </button>
      </Linha>
    </div>
  );
}

function Caracteristicas({ lista, onChange, bonusDe }) {
  const muda = (i, parcial) => onChange(lista.map((c, j) => (j === i ? { ...c, ...parcial } : c)));
  return (
    <div className="space-y-2">
      <Rotulo>Características</Rotulo>
      {lista.map((c, i) => (
        <div key={c.chave} className="space-y-1.5 border-l-2 border-slate-800 pl-2">
          <Linha>
            <Texto rotulo="Nome" valor={c.nome} largo onChange={(nome) => muda(i, { nome })} />
            <button
              type="button" className="afty-botao p-1.5 hover:text-rose-300" aria-label="Remover Característica" title="Remover Característica"
              onClick={() => onChange(lista.filter((_, j) => j !== i))}
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </Linha>
          <AreaTexto rotulo="Descrição" valor={c.descricao} onChange={(descricao) => muda(i, { descricao })} />
          {bonusDe?.(c.bonus, (bonus) => muda(i, { bonus }), "Bônus da Característica")}
        </div>
      ))}
      <button
        type="button" className="afty-botao px-2 py-1 inline-flex items-center gap-1 text-[11px]"
        onClick={() => onChange([...lista, novaCaracteristica()])}
      >
        <Plus className="w-3 h-3" aria-hidden="true" />
        Adicionar Característica
      </button>
    </div>
  );
}

/* As quatro etapas da Origem, uma por vez (autor, 2026-11-24: pode haver etapas). */
const ETAPAS_DA_ORIGEM = ["Identidade", "Atributos", "Características", "Bônus"];

function CamposDaOrigem({ item, muda, bonus, bonusDe }) {
  const [etapa, setEtapa] = useState(0);
  const livres = item.livres ?? { quantidade: 0, maximo: 1, entre: [] };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1" role="tablist">
        {ETAPAS_DA_ORIGEM.map((t, i) => (
          <button
            key={t} type="button" role="tab" aria-selected={etapa === i}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors ${etapa === i ? "bg-purple-700 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800/60"}`}
            onClick={() => setEtapa(i)}
          >
            {i + 1}. {t}
          </button>
        ))}
      </div>
      {etapa === 0 && <AreaTexto rotulo="Lore" valor={item.lore} linhas={4} onChange={(lore) => muda({ lore })} />}
      {etapa === 1 && (
        <div className="space-y-2">
          <Rotulo>Bônus Fixo</Rotulo>
          {(item.fixos ?? []).map((f, i) => (
            <Linha key={i}>
              <Escolha rotulo="Atributo" valor={f.attr} opcoes={ATRIBUTOS}
                onChange={(attr) => muda({ fixos: item.fixos.map((x, j) => (j === i ? { ...x, attr } : x)) })} />
              <Numero rotulo="Valor" valor={f.valor}
                onChange={(valor) => muda({ fixos: item.fixos.map((x, j) => (j === i ? { ...x, valor } : x)) })} />
              <button
                type="button" className="afty-botao p-1.5 hover:text-rose-300" aria-label="Remover Bônus Fixo" title="Remover Bônus Fixo"
                onClick={() => muda({ fixos: item.fixos.filter((_, j) => j !== i) })}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </Linha>
          ))}
          <button
            type="button" className="afty-botao px-2 py-1 inline-flex items-center gap-1 text-[11px]"
            onClick={() => muda({ fixos: [...(item.fixos ?? []), { attr: "forca", valor: 1 }] })}
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            Adicionar Bônus Fixo
          </button>
          <Linha>
            <Numero rotulo="Pontos Livres" valor={livres.quantidade} min={0}
              onChange={(quantidade) => muda({ livres: { ...livres, quantidade } })} />
            <Numero rotulo="Máximo por Atributo" valor={livres.maximo} min={1}
              onChange={(maximo) => muda({ livres: { ...livres, maximo } })} />
          </Linha>
          {Number(livres.quantidade) > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {AFTY_ATTRS.map((a) => (
                <Marcar key={a.key} rotulo={a.label} valor={(livres.entre ?? []).includes(a.key)}
                  onChange={(v) => muda({ livres: { ...livres, entre: v ? [...(livres.entre ?? []), a.key] : (livres.entre ?? []).filter((k) => k !== a.key) } })} />
              ))}
            </div>
          )}
        </div>
      )}
      {etapa === 2 && <Caracteristicas lista={item.caracteristicas ?? []} bonusDe={bonusDe} onChange={(caracteristicas) => muda({ caracteristicas })} />}
      {etapa === 3 && bonus}
    </div>
  );
}

function CamposDoTreinamento({ item, muda, bonusDe }) {
  const etapas = item.etapas ?? [];
  const mudaEtapa = (i, parcial) => muda({ etapas: etapas.map((e, j) => (j === i ? { ...e, ...parcial } : e)) });
  return (
    <div className="space-y-3">
      {etapas.map((et, i) => (
        <div key={i} className="space-y-1.5 border-l-2 border-slate-800 pl-2">
          <Linha>
            <span className="text-[12px] font-semibold text-slate-200 pb-1.5 min-w-[4.5rem]">Etapa {i + 1}</span>
            <Numero rotulo="Focos" valor={et.focos} min={0} onChange={(focos) => mudaEtapa(i, { focos })} />
          </Linha>
          <AreaTexto rotulo="Benefício" valor={et.beneficio} linhas={2} onChange={(beneficio) => mudaEtapa(i, { beneficio })} />
          {bonusDe(et.bonus, (b) => mudaEtapa(i, { bonus: b }))}
        </div>
      ))}
      <div className="space-y-1.5 border-l-2 border-purple-900 pl-2">
        <span className="text-[12px] font-semibold text-slate-200">Completo</span>
        <AreaTexto rotulo="Benefício" valor={item.completo?.beneficio} linhas={2}
          onChange={(beneficio) => muda({ completo: { ...item.completo, beneficio } })} />
        {bonusDe(item.completo?.bonus, (b) => muda({ completo: { ...item.completo, bonus: b } }))}
      </div>
    </div>
  );
}

const PROPRIEDADE_VAZIA = { dado: "1d6", tipo: "ct", numero: 1, alcance: [9, 18] };

function Propriedades({ props, onChange, catalogos, tiposDano }) {
  const lista = catalogos.armaPropriedades ?? [];
  const muda = (id, valor) => {
    const novo = { ...props };
    if (valor === false || valor == null) delete novo[id];
    else novo[id] = valor;
    onChange(novo);
  };
  return (
    <div className="space-y-1.5">
      <Rotulo>Propriedades</Rotulo>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {lista.map((p) => (
          <Marcar key={p.id} rotulo={p.nome} valor={props[p.id] != null}
            onChange={(v) => muda(p.id, v ? (p.param ? PROPRIEDADE_VAZIA[p.param] ?? true : true) : false)} />
        ))}
      </div>
      {lista.filter((p) => p.param && props[p.id] != null).map((p) => (
        <Linha key={p.id}>
          <span className="text-[12px] text-slate-300 min-w-[7rem] pb-1.5">{p.nome}</span>
          {p.param === "dado" && (
            <Escolha rotulo="Dado" valor={props[p.id]} onChange={(v) => muda(p.id, v)}
              opcoes={(catalogos.armaDadosProp ?? []).map((d) => ({ value: d, label: d }))} />
          )}
          {p.param === "tipo" && <Escolha rotulo="Tipo" valor={props[p.id]} onChange={(v) => muda(p.id, v)} opcoes={tiposDano} />}
          {p.param === "numero" && <Numero rotulo="Valor" valor={props[p.id]} onChange={(v) => muda(p.id, v)} />}
          {p.param === "alcance" && (
            <>
              <Numero rotulo="Curto" valor={props[p.id]?.[0]} onChange={(v) => muda(p.id, [v, props[p.id]?.[1] ?? 0])} />
              <Numero rotulo="Longo" valor={props[p.id]?.[1]} onChange={(v) => muda(p.id, [props[p.id]?.[0] ?? 0, v])} />
            </>
          )}
        </Linha>
      ))}
    </div>
  );
}

export default function CartaoDoItem({
  item, onChange, onRemover, itens, catalogos, ctx, chaveDoEstado, renderMotor, problemas = [], avisos = [], abertoDeInicio = false, idNome,
}) {
  const [aberto, setAberto] = useState(abertoDeInicio);
  const muda = (parcial) => onChange({ ...item, ...parcial });
  const estados = itens.filter((i) => i.tipo === "estado").map((i) => ({ chave: i.chave, nome: i.nome }));
  const origensDoPacote = itens.filter((i) => i.tipo === "origem");
  const tiposDoPacote = itens.filter((i) => i.tipo === "tipoDano");
  const bonusDe = (bonus, onBonus, titulo) => (
    <BonusSimples
      bonus={bonus} onChange={onBonus} estados={estados}
      ctx={ctx} chaveDoEstado={chaveDoEstado} renderMotor={renderMotor} titulo={titulo}
    />
  );
  const bonus = bonusDe(item.bonus, (b) => muda({ bonus: b }));
  const tiposDano = [
    ...Object.entries(catalogos.tiposDano ?? {}).map(([value, label]) => ({ value, label })),
    ...tiposDoPacote.map((t) => ({ value: `item:${t.chave}`, label: t.nome || "Tipo sem Nome" })),
  ];
  const trilhas = catalogos.aptidaoTrilhas ?? [];

  let campos = null;
  switch (item.tipo) {
    case "talento":
      campos = (
        <>
          <Linha>
            <Escolha rotulo="Grupo" valor={item.grupo} onChange={(grupo) => muda({ grupo })}
              opcoes={[{ value: "geral", label: "Geral" }, { value: "origem", label: "Origem" }]} />
            {item.grupo === "origem" && (
              <Escolha rotulo="Origem" valor={item.origem} onChange={(origem) => muda({ origem })}
                opcoes={[
                  { value: "", label: "Escolha" },
                  ...origensDoPacote.map((o) => ({ value: `item:${o.chave}`, label: o.nome || "Origem sem Nome" })),
                  ...(catalogos.origens ?? []).map((o) => ({ value: `livro:${o.value}`, label: o.label })),
                ]} />
            )}
          </Linha>
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
          <Requisitos tipoItem="talento" lista={item.requisitos ?? []} trilhas={trilhas} onChange={(requisitos) => muda({ requisitos })} />
          {bonus}
        </>
      );
      break;
    case "aptidao":
      campos = (
        <>
          <Escolha rotulo="Categoria" valor={item.categoria} onChange={(categoria) => muda({ categoria })}
            opcoes={(catalogos.aptidaoCategorias ?? []).map((c) => ({ value: c.id, label: c.tab ?? c.label }))} />
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
          <Requisitos tipoItem="aptidao" lista={item.requisitos ?? []} trilhas={trilhas} onChange={(requisitos) => muda({ requisitos })} />
          {bonus}
        </>
      );
      break;
    case "apice":
      campos = (
        <>
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
          <Requisitos tipoItem="apice" lista={item.requisitos ?? []} trilhas={trilhas} onChange={(requisitos) => muda({ requisitos })} />
          {bonus}
        </>
      );
      break;
    case "melhoria":
      campos = (
        <>
          <Numero rotulo="Máximo de Vezes" valor={item.maxVezes} min={1} onChange={(maxVezes) => muda({ maxVezes })} />
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
          {bonus}
        </>
      );
      break;
    case "arma":
      campos = (
        <>
          <Linha>
            <Escolha rotulo="Classe" valor={item.classe} onChange={(classe) => muda({ classe })}
              opcoes={[{ value: "simples", label: "Simples" }, { value: "complexa", label: "Complexa" }]} />
            <Escolha rotulo="Categoria" valor={item.categoria} onChange={(categoria) => muda({ categoria })} opcoes={catalogos.armaCategorias ?? []} />
            <Escolha rotulo="Grupo" valor={item.grupo} onChange={(grupo) => muda({ grupo })} opcoes={catalogos.armaGrupos ?? []} />
          </Linha>
          <Linha>
            <Escolha rotulo="Dado" valor={item.dado} onChange={(dado) => muda({ dado })}
              opcoes={(catalogos.armaDados ?? []).map((d) => ({ value: d, label: d }))} />
            <Escolha rotulo="Tipo de Dano" valor={item.tipoDano} onChange={(tipoDano) => muda({ tipoDano })} opcoes={tiposDano} />
            <Escolha rotulo="Crítico" valor={String(item.critico)} onChange={(c) => muda({ critico: Number(c) })}
              opcoes={(catalogos.armaCriticos ?? [20, 19, 18]).map((c) => ({ value: String(c), label: c === 20 ? "20" : `${c} a 20` }))} />
            <Numero rotulo="Espaços" valor={item.espacos} min={0} onChange={(espacos) => muda({ espacos })} />
            <Numero rotulo="Custo" valor={item.custo} min={0} onChange={(custo) => muda({ custo })} />
          </Linha>
          <Propriedades props={item.props ?? {}} onChange={(props) => muda({ props })} catalogos={catalogos}
            tiposDano={tiposDano.filter((t) => !t.value.startsWith("item:"))} />
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
        </>
      );
      break;
    case "escudo":
      campos = (
        <>
          <Linha>
            <Numero rotulo="RD do Escudo" valor={item.rdEscudo} min={0} onChange={(rdEscudo) => muda({ rdEscudo })} />
            <Numero rotulo="Penalidade" valor={item.penalidade} max={0} onChange={(penalidade) => muda({ penalidade })} />
            <Numero rotulo="Custo" valor={item.custo} min={0} onChange={(custo) => muda({ custo })} />
            <Numero rotulo="Espaços" valor={item.espacos} min={0} onChange={(espacos) => muda({ espacos })} />
          </Linha>
          <Marcar rotulo="Ocupa a Mão" valor={item.ocupaMao} onChange={(ocupaMao) => muda({ ocupaMao })} />
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
        </>
      );
      break;
    case "uniforme":
      campos = (
        <>
          <Linha>
            <Numero rotulo="Defesa" valor={item.defesa} min={0} onChange={(defesa) => muda({ defesa })} />
            <Numero rotulo="Penalidade" valor={item.penalidade} max={0} onChange={(penalidade) => muda({ penalidade })} />
            <Numero rotulo="Custo" valor={item.custo} min={0} onChange={(custo) => muda({ custo })} />
            <Numero rotulo="Espaços" valor={item.espacos} min={0} onChange={(espacos) => muda({ espacos })} />
          </Linha>
          <AreaTexto rotulo="Descrição" valor={item.descricao} onChange={(descricao) => muda({ descricao })} />
        </>
      );
      break;
    case "tipoDano":
      campos = (
        <Escolha rotulo="Categoria" valor={item.categoria} onChange={(categoria) => muda({ categoria })}
          opcoes={[{ value: "", label: "Nenhuma" }, ...(catalogos.categoriasDano ?? []).map((c) => ({ value: c.id, label: c.nome }))]} />
      );
      break;
    case "condicao":
      campos = (
        <Escolha rotulo="Força" valor={item.forca} onChange={(forca) => muda({ forca })}
          opcoes={(catalogos.condicaoForcas ?? []).map((f) => ({ value: f.value, label: f.label }))} />
      );
      break;
    case "treinamento":
      campos = <CamposDoTreinamento item={item} muda={muda} bonusDe={bonusDe} />;
      break;
    case "origem":
      campos = <CamposDaOrigem item={item} muda={muda} bonusDe={bonusDe} bonus={bonusDe(item.bonus, (b) => muda({ bonus: b }), "Bônus da Origem")} />;
      break;
    case "cla":
      campos = (
        <>
          <Escolha rotulo="Origem do Clã" valor={item.dono} onChange={(dono) => muda({ dono })}
            opcoes={[
              { value: "herdado", label: "Herdado" },
              ...origensDoPacote.map((o) => ({ value: `item:${o.chave}`, label: o.nome || "Origem sem Nome" })),
            ]} />
          <AreaTexto rotulo="Lore" valor={item.lore} onChange={(lore) => muda({ lore })} />
          <Caracteristicas lista={item.caracteristicas ?? []} bonusDe={bonusDe} onChange={(caracteristicas) => muda({ caracteristicas })} />
          {bonusDe(item.bonus, (b) => muda({ bonus: b }), "Bônus do Clã")}
        </>
      );
      break;
    default:
      break;
  }

  const Seta = aberto ? ChevronDown : ChevronRight;
  return (
    <div className="rounded-md border border-slate-800 bg-slate-950/40">
      <div className="flex items-center gap-2 px-2 py-1.5">
        <button
          type="button" className="hb-item-toggle flex-1 min-w-0 flex items-center gap-2 text-left min-h-[32px]"
          aria-expanded={aberto} onClick={() => setAberto((v) => !v)}
        >
          <Seta className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" aria-hidden="true" />
          <span className="min-w-0 leading-snug">
            <span className="text-[12px] font-semibold text-slate-400">{rotuloDoTipo(item.tipo)}</span>{" "}
            <span className="text-[13px] text-slate-100 break-words">{item.nome || "Sem Nome"}</span>
            {!aberto && problemas.length > 0 && <MensagemHomebrew erro>Com Pendências</MensagemHomebrew>}
            {!aberto && avisos.length > 0 && <MensagemHomebrew>Acima do Padrão do Livro</MensagemHomebrew>}
          </span>
        </button>
        <button
          type="button" className="hb-botao" data-tom="texto" aria-label="Remover Item" title="Remover Item"
          onClick={onRemover}
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
      {aberto && (
        <div className="space-y-2.5 px-3 pb-3 pt-1 border-t border-slate-800/80">
          <Texto id={idNome} rotulo="Nome" valor={item.nome} largo obrigatorio onChange={(nome) => muda({ nome })} />
          {campos}
          <div className="hb-mensagens">
            {problemas.map((t) => <MensagemHomebrew key={t} erro>{t}</MensagemHomebrew>)}
            {avisos.map((t) => <MensagemHomebrew key={t}>{t}</MensagemHomebrew>)}
          </div>
        </div>
      )}
    </div>
  );
}

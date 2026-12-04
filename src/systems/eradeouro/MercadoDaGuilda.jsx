import { useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowUpCircle, ChevronDown, ListOrdered, Search, ShoppingCart, Undo2, X } from "lucide-react";
import { BoolChip, Card } from "../afty/ui/primitivos";
import { quantiaBr } from "../afty/ui/formato";
import { MOEDA_ERA_DE_OURO } from "./era-de-ouro";
import {
  CATEGORIA_GRAU, MERCADO_CATEGORIAS, ORDENS_DO_REGISTRO, ROTULO_DO_GRAU, SO_FABRICADO,
  comprar, comprasDaFicha, desfazerCompra, filtrarRegistro, grausAcima, itensComGrau, kitsDoMercado,
  linhasDoMercado, saldoDaCarteira, subirGrau,
} from "./mercado";
import "./mercado.css";

/**
 * ============================================================
 * A ABA PROPRIEDADES DA GUILDA: O MERCADO E O REGISTRO
 * ============================================================
 * As regras moram em `mercado.js`. Aqui é só a tela, no molde da aba Carteira
 * (ladrilhos, chips do `BoolChip`, busca com contador).
 *
 * As AÇÕES seguem o padrão do site: toda compra pede confirmação na própria
 * linha, a última ação fica com um Desfazer logo abaixo da faixa, e o Registro
 * desfaz qualquer compra, também com confirmação. A ficha muda pelo `setDraft`
 * do criador, e daí ela grava e sincroniza pelo mesmo caminho de toda edição.
 * ============================================================
 */

const CABECALHO = "text-[9px] uppercase tracking-wider text-slate-500";
const CAMPO = "h-8 px-2 rounded border border-slate-800 bg-slate-950/70 text-[12px] text-slate-200 outline-none focus:border-purple-700";
const BOTAO = "inline-flex items-center justify-center gap-1.5 h-8 text-[12px] font-semibold px-2.5 rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed";
const BOTAO_FORTE = `${BOTAO} border-purple-700/70 bg-purple-950/40 text-purple-200 hover:bg-purple-900/50`;
const BOTAO_NEUTRO = `${BOTAO} border-slate-700 text-slate-300 hover:text-white hover:border-slate-600`;
const BOTAO_PERIGO = `${BOTAO} border-rose-800/80 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50`;

const dataBr = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function Ladrilho({ rotulo, valor, tom = "normal", children }) {
  return (
    <div className="min-w-0 bg-slate-950/50 border border-slate-800 rounded-lg px-3 py-2">
      <div className={`${CABECALHO} truncate`}>{rotulo}</div>
      <div className={`font-mono font-bold text-base tabular-nums whitespace-nowrap ${tom === "ruim" ? "text-rose-300" : "text-white"}`}>
        {valor}
      </div>
      {children}
    </div>
  );
}

function Seletor({ valor, opcoes, onChange, rotulo, className = "" }) {
  return (
    <div className={`relative min-w-0 ${className}`}>
      <select value={valor} onChange={(e) => onChange(e.target.value)} aria-label={rotulo} className={`${CAMPO} w-full pl-2 pr-7 appearance-none`}>
        {opcoes.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
    </div>
  );
}

function Busca({ termo, onTermo, rotulo, visiveis, total, onLimpar, podeLimpar }) {
  return (
    <div className="flex items-center gap-2 h-8 px-2.5 rounded-lg border border-slate-800 bg-slate-950/50 text-slate-500 min-w-0">
      <Search className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
      <input
        type="text"
        value={termo}
        onChange={(e) => onTermo(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") onLimpar(); }}
        placeholder="Buscar"
        aria-label={rotulo}
        className="flex-1 min-w-0 bg-transparent outline-none text-[12px] text-slate-200 placeholder:text-slate-600"
      />
      <span className="text-[11px] font-mono tabular-nums flex-shrink-0" aria-label="Resultados">{visiveis} / {total}</span>
      {podeLimpar && (
        <button type="button" onClick={onLimpar} aria-label="Limpar Filtros" className="p-0.5 rounded text-slate-500 hover:text-white">
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** O par Confirmar e Cancelar que toma o lugar do botão enquanto a ação espera o sim. */
function Confirmacao({ rotulo, onConfirmar, onCancelar, perigo = false }) {
  return (
    <span className="mercado-confirmar">
      <button type="button" className={perigo ? BOTAO_PERIGO : BOTAO_FORTE} onClick={onConfirmar} autoFocus>{rotulo}</button>
      <button type="button" className={BOTAO_NEUTRO} onClick={onCancelar}>Cancelar</button>
    </span>
  );
}

/* ============================================================ */
/* O MERCADO                                                     */
/* ============================================================ */
function Mercado({ draft, derived, trocarFicha, saldo, compras, onIrAoRegistro, ultima, setUltima }) {
  const [categoria, setCategoria] = useState(MERCADO_CATEGORIAS[0].id);
  const [termo, setTermo] = useState("");
  const [confirmando, setConfirmando] = useState(null);
  const [kitId, setKitId] = useState("");
  const [grauAlvo, setGrauAlvo] = useState({});
  const [erro, setErro] = useState(null);

  const kits = useMemo(() => kitsDoMercado(), []);
  const linhas = useMemo(() => (categoria === CATEGORIA_GRAU.id ? [] : linhasDoMercado(categoria)), [categoria]);
  const visiveis = useMemo(() => {
    const q = termo.trim().toLowerCase();
    return q ? linhas.filter((l) => l.nome.toLowerCase().includes(q)) : linhas;
  }, [linhas, termo]);
  const comGrau = useMemo(() => itensComGrau(draft), [draft]);
  const acessorios = derived?.equip?.acessorios ?? null;
  const gastoNoMercado = compras.reduce((s, c) => s + c.valor, 0);

  const executar = (resultado, rotulo) => {
    setConfirmando(null);
    if (resultado.erro) { setErro(resultado.erro); return; }
    setErro(null);
    trocarFicha(resultado.ficha);
    setUltima({ gastoId: resultado.gasto.id, rotulo });
  };

  const mudarCategoria = (id) => { setCategoria(id); setConfirmando(null); setErro(null); };

  return (
    <div className="mercado">
      <div className="mercado-faixa">
        <Ladrilho rotulo={MOEDA_ERA_DE_OURO} valor={quantiaBr(saldo)} tom={saldo < 0 ? "ruim" : "normal"} />
        <Ladrilho rotulo="Gasto no Mercado" valor={quantiaBr(gastoNoMercado)} />
        {acessorios?.limite != null && (
          <Ladrilho
            rotulo="Acessórios"
            valor={`${acessorios.vestidos} / ${acessorios.limite}`}
            tom={acessorios.vestidos > acessorios.limite ? "ruim" : "normal"}
          />
        )}
        <button type="button" className={`${BOTAO_NEUTRO} mercado-ir-registro`} onClick={onIrAoRegistro}>
          <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" /> Registro de Compras
          <span className="font-mono tabular-nums text-slate-500">{compras.length}</span>
        </button>
      </div>

      <div className="mercado-status" role="status" aria-live="polite">
        {ultima && (
          <>
            <span className="truncate">{ultima.rotulo}</span>
            <button
              type="button"
              className={BOTAO_NEUTRO}
              onClick={() => {
                const r = desfazerCompra(draft, ultima.gastoId);
                if (r.erro) { setErro(r.erro); return; }
                trocarFicha(r.ficha);
                setUltima(null);
              }}
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" /> Desfazer
            </button>
          </>
        )}
        {erro && (
          <span className="mercado-erro">
            <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" /> {erro}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Categorias do Mercado">
        {[...MERCADO_CATEGORIAS, CATEGORIA_GRAU].map((c) => (
          <BoolChip key={c.id} ativo={categoria === c.id} onToggle={() => mudarCategoria(c.id)}>{c.label}</BoolChip>
        ))}
      </div>

      {categoria !== CATEGORIA_GRAU.id && (
        <>
          {categoria !== "kits" && (
            <div className="mb-2">
              <Busca
                termo={termo}
                onTermo={setTermo}
                rotulo="Buscar no Mercado"
                visiveis={visiveis.length}
                total={linhas.length}
                podeLimpar={!!termo}
                onLimpar={() => setTermo("")}
              />
            </div>
          )}
          <ul className="mercado-lista">
            {visiveis.map((l) => {
              const semDinheiro = l.vende && saldo < l.preco;
              const precisaKit = l.tipo === "kit" && !kitId;
              return (
                <li key={l.chave} className="mercado-linha">
                  <span className="mercado-nome">
                    {l.tipo === "kit" ? (
                      <Seletor
                        valor={kitId}
                        onChange={setKitId}
                        rotulo="Escolher o Kit"
                        className="w-full"
                        opcoes={[{ id: "", label: "Escolher o Kit" }, ...kits.map((k) => ({ id: k.id, label: k.nome }))]}
                      />
                    ) : (
                      <>
                        <span className="mercado-nome-texto">{l.nome}</span>
                        {l.tipo === "item" && l.custo != null && <span className="afty-chip mercado-custo">Custo {l.custo}</span>}
                      </>
                    )}
                  </span>
                  {l.vende ? (
                    <>
                      <span className="mercado-preco">{quantiaBr(l.preco)}</span>
                      {confirmando === l.chave ? (
                        <Confirmacao
                          rotulo={`Pagar ${quantiaBr(l.preco)}`}
                          onCancelar={() => setConfirmando(null)}
                          onConfirmar={() => {
                            const nome = l.tipo === "kit" ? kits.find((k) => k.id === kitId)?.nome : l.nome;
                            executar(comprar(draft, l, { kitId }), `Comprou ${nome}`);
                          }}
                        />
                      ) : (
                        <button
                          type="button"
                          className={BOTAO_FORTE}
                          disabled={semDinheiro || precisaKit}
                          title={semDinheiro ? "Dinheiro Insuficiente" : precisaKit ? "Escolha o Kit" : undefined}
                          onClick={() => { setErro(null); setConfirmando(l.chave); }}
                        >
                          <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" /> Comprar
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="mercado-fabricado">{SO_FABRICADO}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {categoria === CATEGORIA_GRAU.id && (
        comGrau.length === 0 ? (
          <p className="m-0! text-[12px] text-slate-500">Nenhuma Arma, Escudo ou Uniforme no Inventário</p>
        ) : (
          <ul className="mercado-lista">
            {comGrau.map((it) => {
              const opcoes = grausAcima(it.grau);
              const alvo = opcoes.some((o) => o.value === grauAlvo[it.uid]) ? grauAlvo[it.uid] : opcoes[0]?.value;
              const preco = opcoes.find((o) => o.value === alvo)?.preco ?? null;
              const chave = `grau:${it.uid}`;
              return (
                <li key={it.uid} className="mercado-linha mercado-linha--grau">
                  <span className="mercado-nome">
                    <span className="truncate">{it.nome}</span>
                    <span className="afty-chip mercado-custo">{it.grau ? ROTULO_DO_GRAU[it.grau] : "Comum"}</span>
                  </span>
                  {opcoes.length === 0 ? (
                    <span className="mercado-fabricado">Grau Máximo</span>
                  ) : (
                    <>
                      <Seletor
                        valor={alvo}
                        onChange={(v) => { setGrauAlvo((g) => ({ ...g, [it.uid]: v })); setConfirmando(null); }}
                        rotulo={`Novo Grau de ${it.nome}`}
                        className="mercado-grau-alvo"
                        opcoes={opcoes.map((o) => ({ id: o.value, label: o.rotulo }))}
                      />
                      <span className="mercado-preco">{quantiaBr(preco)}</span>
                      {confirmando === chave ? (
                        <Confirmacao
                          rotulo={`Pagar ${quantiaBr(preco)}`}
                          onCancelar={() => setConfirmando(null)}
                          onConfirmar={() => executar(subirGrau(draft, it.uid, alvo), `${it.nome} Subiu para o ${ROTULO_DO_GRAU[alvo]}`)}
                        />
                      ) : (
                        <button
                          type="button"
                          className={BOTAO_FORTE}
                          disabled={saldo < preco}
                          title={saldo < preco ? "Dinheiro Insuficiente" : undefined}
                          onClick={() => { setErro(null); setConfirmando(chave); }}
                        >
                          <ArrowUpCircle className="w-3.5 h-3.5" aria-hidden="true" /> Subir Grau
                        </button>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )
      )}
    </div>
  );
}

/* ============================================================ */
/* O REGISTRO DE COMPRAS                                         */
/* ============================================================ */
function RegistroDeCompras({ draft, compras, trocarFicha, onDesfeito }) {
  const [termo, setTermo] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [ordem, setOrdem] = useState("recentes");
  const [confirmando, setConfirmando] = useState(null);
  const [erro, setErro] = useState(null);

  // Só as categorias que têm compra viram chip: uma categoria vazia seria um filtro que não mostra nada.
  const categorias = useMemo(() => {
    const ids = new Set(compras.map((c) => c.categoria));
    return [...MERCADO_CATEGORIAS, CATEGORIA_GRAU].filter((c) => ids.has(c.id));
  }, [compras]);
  const categoriaValida = categoria === "todas" || categorias.some((c) => c.id === categoria) ? categoria : "todas";
  const visiveis = useMemo(
    () => filtrarRegistro(compras, { termo, categoria: categoriaValida, ordem }),
    [compras, termo, categoriaValida, ordem],
  );
  const totalVisivel = visiveis.reduce((s, c) => s + c.valor, 0);
  const limpar = () => { setTermo(""); setCategoria("todas"); };

  if (!compras.length) return <p className="m-0! text-[12px] text-slate-500">Nenhuma Compra</p>;

  return (
    <div className="registro">
      <div className="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Filtrar por Categoria">
        <BoolChip ativo={categoriaValida === "todas"} onToggle={() => setCategoria("todas")}>Todas</BoolChip>
        {categorias.map((c) => (
          <BoolChip key={c.id} ativo={categoriaValida === c.id} onToggle={() => setCategoria(c.id)}>{c.label}</BoolChip>
        ))}
      </div>
      <div className="registro-controles">
        <Busca
          termo={termo}
          onTermo={setTermo}
          rotulo="Buscar no Registro"
          visiveis={visiveis.length}
          total={compras.length}
          podeLimpar={!!termo || categoriaValida !== "todas"}
          onLimpar={limpar}
        />
        <Seletor valor={ordem} onChange={setOrdem} rotulo="Ordenar o Registro" opcoes={ORDENS_DO_REGISTRO} className="registro-ordem" />
      </div>
      {erro && (
        <p className="mercado-erro m-0! mb-2!"><AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" /> {erro}</p>
      )}

      <div className="registro-linha registro-linha--cabecalho" aria-hidden="true">
        <span className={CABECALHO}>Data</span>
        <span className={CABECALHO}>Compra</span>
        <span className={CABECALHO}>Categoria</span>
        <span className={`${CABECALHO} text-right`}>{MOEDA_ERA_DE_OURO}</span>
        <span />
      </div>
      <ul className="registro-lista">
        {visiveis.map((c) => (
          <li key={c.id} className="registro-linha">
            <span className="registro-data">{dataBr(c.data)}</span>
            <span className="registro-nome">{c.nome}</span>
            <span className="registro-categoria">{c.rotuloCategoria}</span>
            <span className="registro-valor">{quantiaBr(c.valor)}</span>
            <span className="registro-acao">
              {confirmando === c.id ? (
                <Confirmacao
                  perigo
                  rotulo="Desfazer"
                  onCancelar={() => setConfirmando(null)}
                  onConfirmar={() => {
                    setConfirmando(null);
                    const r = desfazerCompra(draft, c.id);
                    if (r.erro) { setErro(r.erro); return; }
                    setErro(null);
                    trocarFicha(r.ficha);
                    onDesfeito(c.id);
                  }}
                />
              ) : (
                <button type="button" className={BOTAO_NEUTRO} onClick={() => { setErro(null); setConfirmando(c.id); }} aria-label={`Desfazer ${c.nome}`}>
                  <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="registro-acao-rotulo">Desfazer</span>
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <div className="registro-total">
        <span className={CABECALHO}>Total</span>
        <span className="font-mono tabular-nums text-white font-bold">{quantiaBr(totalVisivel)}</span>
      </div>
    </div>
  );
}

/* ============================================================ */
/* A ABA                                                         */
/* ============================================================ */
const SUBABAS = [{ id: "mercado", label: "Mercado" }];

export default function TabPropriedades({ draft, derived, trocarFicha }) {
  const [subaba, setSubaba] = useState("mercado");
  const [ultima, setUltima] = useState(null);
  const registroRef = useRef(null);
  const compras = useMemo(() => comprasDaFicha(draft), [draft]);
  const saldo = useMemo(() => saldoDaCarteira(draft), [draft]);
  // A última ação só segue desfazível enquanto o gasto dela existe.
  const ultimaViva = ultima && compras.some((c) => c.id === ultima.gastoId) ? ultima : null;

  return (
    <>
      <Card title="Propriedades">
        <div className="flex gap-1 border-b border-slate-800 pb-2 mb-3" role="tablist" aria-label="Propriedades">
          {SUBABAS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={subaba === s.id}
              onClick={() => setSubaba(s.id)}
              className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                subaba === s.id ? "bg-purple-700 text-white" : "text-slate-400 hover:text-white hover:bg-slate-800/60"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        {subaba === "mercado" && (
          <Mercado
            draft={draft}
            derived={derived}
            trocarFicha={trocarFicha}
            saldo={saldo}
            compras={compras}
            ultima={ultimaViva}
            setUltima={setUltima}
            onIrAoRegistro={() => registroRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          />
        )}
      </Card>
      {subaba === "mercado" && (
        <div ref={registroRef} className="scroll-mt-24">
          <Card title="Registro de Compras">
            <RegistroDeCompras
              draft={draft}
              compras={compras}
              trocarFicha={trocarFicha}
              onDesfeito={(id) => { if (ultima?.gastoId === id) setUltima(null); }}
            />
          </Card>
        </div>
      )}
    </>
  );
}

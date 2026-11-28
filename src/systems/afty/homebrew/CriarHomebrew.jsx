/**
 * ============================================================
 * CRIAR HOMEBREW (2026-11-24)
 * ============================================================
 * A seção da aba Addons que monta um addon por formulário, para quem não escreve
 * JSON. Um pacote com vários itens (autor, 2026-11-24), que sai pelo MESMO
 * caminho da colagem: `paraPacote` monta, `validarPacote` confere e
 * `instalarPacote` grava na biblioteca (quem chama é a aba, por `onSalvar`).
 *
 * ⚠ Esta tela nunca aplica o pacote no mundo. `aplicarAddons` reescreve os
 * catálogos globais, e rodar ele a cada tecla mexeria na ficha aberta. A conferência
 * ao vivo é só `validarPacote` e `problemasDoEfeito`, que são puros.
 *
 * O rascunho fica em `fm_homebrew_rascunho_aparelho_v1`, só no aparelho (S-37),
 * e só enquanto há alteração sem salvar. Trocar de aba, recarregar ou Fechar não
 * perde o trabalho: o próximo "Criar Homebrew" retoma de onde parou. Salvar
 * apaga o rascunho, porque o pacote já está na biblioteca.
 * ============================================================
 */
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, Plus, Save, X } from "lucide-react";
import { validarPacote, problemasDoEfeito, catalogoBasicoDaFamilia } from "../afty-addons";
import {
  TALENTO_EFEITOS, APTIDAO_EFEITOS, APICE_EFEITOS, MELHORIA_EFEITOS, ORIGEM_EFEITOS, CLA_EFEITOS,
} from "../afty-efeitos-conteudo";
import { CATEGORIAS_DE_ADDON } from "../afty-addons-lista";
import CartaoDoItem from "./CartaoDoItem";
import { Escolha, Texto } from "./campos";
import {
  CHAVE_RASCUNHO, TIPOS_DE_ITEM, BONUS_SIMPLES, novoItem, novoRascunho, paraPacote, problemasDoRascunho,
  categoriaSugerida, variavelDoEstado, proximaVersao,
} from "./homebrew-formas";
import { medirPadrao, avisosDePadrao } from "./homebrew-padrao";

const ROTULO_CANAL = Object.fromEntries(BONUS_SIMPLES.map((b) => [b.canal, b.rotulo]));
const RESUMO_TETO = 110;   // o teto da linha da lista (`t-addons-lista.mjs`)

function lerRascunho() {
  try {
    const cru = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) ?? "null");
    return cru && typeof cru === "object" && Array.isArray(cru.itens) ? cru : null;
  } catch {
    return null;
  }
}
function gravarRascunho(r) {
  try { localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(r)); } catch { /* sem espaço: segue só na memória */ }
}
function apagarRascunho() {
  try { localStorage.removeItem(CHAVE_RASCUNHO); } catch { /* nada a fazer */ }
}

function Aviso({ children }) {
  return (
    <p className="text-[11px] text-amber-400 flex items-start gap-1 m-0!">
      <AlertTriangle className="w-3 h-3 flex-shrink-0 mt-px" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/* O teto do livro não muda enquanto a tela está aberta: é o catálogo SEM addon. */
let padraoGuardado = null;
function padraoDoLivro() {
  padraoGuardado ||= medirPadrao({
    talentos: catalogoBasicoDaFamilia("talentos"),
    aptidoes: catalogoBasicoDaFamilia("aptidoes"),
    apices: catalogoBasicoDaFamilia("apices"),
    melhoriasSuperiores: catalogoBasicoDaFamilia("melhoriasSuperiores"),
    origens: catalogoBasicoDaFamilia("origens"),
    clas: catalogoBasicoDaFamilia("clas"),
    treinamentos: catalogoBasicoDaFamilia("treinamentos"),
    armas: catalogoBasicoDaFamilia("armas"),
    escudos: catalogoBasicoDaFamilia("escudos"),
    uniformes: catalogoBasicoDaFamilia("uniformes"),
  }, {
    talentos: TALENTO_EFEITOS, aptidoes: APTIDAO_EFEITOS, apices: APICE_EFEITOS,
    melhoriasSuperiores: MELHORIA_EFEITOS, origens: ORIGEM_EFEITOS, clas: CLA_EFEITOS,
  });
  return padraoGuardado;
}

export default function CriarHomebrew({ biblioteca = [], catalogos = {}, renderMotor, inicial = null, onSalvar, onFechar }) {
  const [r, setR] = useState(() => inicial ?? lerRascunho() ?? novoRascunho());
  /* Há alteração que ainda não foi para a biblioteca? O rascunho guardado é
     sempre alteração pendente, e o pacote aberto por "Editar Homebrew" não. */
  const [sujo, setSujo] = useState(() => !inicial && !!lerRascunho());
  const [confirmaNovo, setConfirmaNovo] = useState(false);
  const [tipoNovo, setTipoNovo] = useState("talento");
  const [abertoNovo, setAbertoNovo] = useState(null);
  const [retorno, setRetorno] = useState(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => { if (sujo) gravarRascunho(r); else apagarRascunho(); }, [r, sujo]);

  const { pacote, ids } = useMemo(() => paraPacote(r), [r]);
  const ctx = { ids, varPacote: pacote.id.replace(/-/g, "_") };
  const chaveDoEstado = (variavel) => r.itens.find((i) => i.tipo === "estado" && ids[i.chave]
    && variavelDoEstado(ctx.varPacote, ids[i.chave]) === variavel)?.chave ?? null;

  const problemas = useMemo(() => {
    const out = problemasDoRascunho(r);
    const outro = biblioteca.find((p) => p.id === pacote.id);
    if (pacote.id && outro && !r.id) out.push({ chave: null, texto: "Já Existe um Addon com Esse Nome" });
    if (r.nome.trim() && r.itens.length) {
      for (const t of validarPacote(pacote)) out.push({ chave: null, texto: t });
      for (const item of r.itens) {
        const blocos = [item.bonus, ...(item.etapas ?? []).map((e) => e.bonus), item.completo?.bonus,
          ...(item.caracteristicas ?? []).map((c) => c.bonus)].filter(Boolean);
        for (const b of blocos) {
          if (!b.avancado) continue;
          (b.efeitos ?? []).forEach((ef, n) => {
            for (const t of problemasDoEfeito(`${item.nome || "Item"}, efeito ${n + 1}`, ef)) out.push({ chave: item.chave, texto: t });
          });
        }
      }
    }
    return out;
  }, [r, pacote, biblioteca]);
  const avisos = useMemo(() => avisosDePadrao(r, padraoDoLivro(), (c) => ROTULO_CANAL[c] ?? c), [r]);
  const doItem = (lista, chave) => lista.filter((p) => p.chave === chave).map((p) => p.texto);
  const doPacoteTodo = problemas.filter((p) => !p.chave || !r.itens.some((i) => i.chave === p.chave));

  const muda = (parcial) => { setR((x) => ({ ...x, ...parcial })); setSujo(true); setRetorno(null); setConfirmaNovo(false); };
  const mudaItem = (chave, item) => muda({ itens: r.itens.map((i) => (i.chave === chave ? item : i)) });
  const adicionar = () => {
    const item = novoItem(tipoNovo);
    setAbertoNovo(item.chave);
    muda({ itens: [...r.itens, item] });
  };

  /* Salvar grava os ids novos de volta no rascunho, e daí eles não mudam mais:
     a ficha que usar o item guarda o id. A versão sobe a cada salvar de um
     pacote que já existia, para a ficha que o usa ver "Atualizar Pela Biblioteca". */
  const salvar = (ligar) => {
    if (problemas.length) return;
    const jaExistia = !!r.id && biblioteca.some((p) => p.id === r.id);
    const versao = jaExistia ? proximaVersao(r.versao) : r.versao || "1.0.0";
    const comIds = {
      ...r, id: pacote.id, versao,
      itens: r.itens.map((i) => ({
        ...i, id: ids[i.chave],
        ...(i.caracteristicas ? { caracteristicas: i.caracteristicas.map((c) => ({ ...c, id: ids[c.chave] })) } : {}),
      })),
    };
    const { pacote: final } = paraPacote(comIds);
    const res = onSalvar?.(final, { ligar }) ?? { ok: true, problemas: [] };
    if (!res.ok) { setRetorno({ ok: false, textos: res.problemas }); return; }
    setR({ ...comIds, versao });
    setSujo(false);
    setRetorno({ ok: true, textos: [ligar ? "Salvo e Ligado" : "Salvo na Biblioteca"] });
  };

  const copiar = () => {
    try {
      navigator.clipboard.writeText(JSON.stringify(pacote, null, 2));
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1500);
    } catch {
      setRetorno({ ok: false, textos: ["Não foi possível copiar. O navegador bloqueou o acesso à área de transferência."] });
    }
  };

  const fechar = () => onFechar?.();
  /* Começar outro homebrew descarta o que não foi salvo, então com alteração
     pendente o botão pede um segundo toque. */
  const novo = () => {
    if (sujo && !confirmaNovo) { setConfirmaNovo(true); return; }
    setR(novoRascunho()); setSujo(false); setRetorno(null); setConfirmaNovo(false);
  };
  const temConteudo = !!(r.id || r.nome.trim() || r.itens.length);
  const sugerida = categoriaSugerida(r);
  const pode = problemas.length === 0;

  return (
    <div className="space-y-3" data-homebrew>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-slate-100 m-0!">{r.id ? "Editar Homebrew" : "Criar Homebrew"}</h3>
        <span className="ml-auto flex items-center gap-1.5">
          {temConteudo && (
            <button type="button" className={`afty-botao px-2 py-1 text-[11px] ${confirmaNovo ? "text-amber-300" : ""}`} onClick={novo}>
              {confirmaNovo ? "Descartar Alterações" : "Novo Homebrew"}
            </button>
          )}
          <button type="button" className="afty-botao px-2 py-1 inline-flex items-center gap-1 text-[11px]" onClick={fechar}>
            <X className="w-3 h-3" aria-hidden="true" />
            Fechar
          </button>
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <Texto rotulo="Nome do Homebrew" valor={r.nome} largo onChange={(nome) => muda({ nome })} />
        <Texto rotulo="Autor" valor={r.autor} onChange={(autor) => muda({ autor })} />
        <Escolha
          rotulo="Categoria" valor={r.categoria || sugerida}
          onChange={(categoria) => muda({ categoria: categoria === sugerida ? "" : categoria })}
          opcoes={CATEGORIAS_DE_ADDON.map((c) => ({ value: c.value, label: c.label }))}
        />
      </div>
      <Texto rotulo="Resumo" valor={r.resumo} largo maximo={RESUMO_TETO} onChange={(resumo) => muda({ resumo })} />

      <div className="space-y-1.5">
        {r.itens.map((item) => (
          <CartaoDoItem
            key={item.chave}
            item={item}
            itens={r.itens}
            catalogos={catalogos}
            ctx={ctx}
            chaveDoEstado={chaveDoEstado}
            renderMotor={renderMotor}
            abertoDeInicio={abertoNovo === item.chave}
            problemas={doItem(problemas, item.chave)}
            avisos={doItem(avisos, item.chave)}
            onChange={(novoItemMudado) => mudaItem(item.chave, novoItemMudado)}
            onRemover={() => muda({ itens: r.itens.filter((i) => i.chave !== item.chave) })}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <Escolha rotulo="Tipo de Item" valor={tipoNovo} onChange={setTipoNovo}
          opcoes={TIPOS_DE_ITEM.map((t) => ({ value: t.id, label: t.rotulo }))} />
        <button type="button" className="afty-botao px-2.5 py-1.5 inline-flex items-center gap-1.5 text-[12px]" onClick={adicionar}>
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Adicionar
        </button>
      </div>

      {doPacoteTodo.length > 0 && (
        <div className="space-y-1">
          {doPacoteTodo.map((p) => <Aviso key={p.texto}>{p.texto}</Aviso>)}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-800/80">
        <button
          type="button" disabled={!pode} onClick={() => salvar(true)}
          className="px-2.5 py-1.5 rounded border border-purple-700 bg-purple-950/50 text-purple-200 hover:border-purple-500 text-[12px] inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          Salvar e Ligar
        </button>
        <button type="button" disabled={!pode} onClick={() => salvar(false)}
          className="afty-botao px-2.5 py-1.5 inline-flex items-center gap-1.5 text-[12px] disabled:opacity-50">
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          Salvar na Biblioteca
        </button>
        <button type="button" onClick={copiar} className="afty-botao px-2.5 py-1.5 inline-flex items-center gap-1.5 text-[12px]">
          {copiado ? <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
          Copiar JSON
        </button>
        {retorno?.ok && <span className="text-[11px] text-emerald-400">{retorno.textos[0]}</span>}
      </div>
      {retorno && !retorno.ok && (
        <div className="space-y-1">{retorno.textos.map((t) => <Aviso key={t}>{t}</Aviso>)}</div>
      )}
    </div>
  );
}

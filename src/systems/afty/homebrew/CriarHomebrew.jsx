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
 * O rascunho novo conserva a chave do aparelho (S-37). A edição de um pacote
 * tem sua própria chave. Salvar ou descartar limpa apenas o rascunho aberto.
 * ============================================================
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Copy, Plus, Save, X } from "lucide-react";
import { validarPacote, problemasDoEfeito, catalogoBasicoDaFamilia } from "../afty-addons";
import {
  TALENTO_EFEITOS, APTIDAO_EFEITOS, APICE_EFEITOS, MELHORIA_EFEITOS, ORIGEM_EFEITOS, CLA_EFEITOS,
} from "../afty-efeitos-conteudo";
import { CATEGORIAS_DE_ADDON } from "../afty-addons-lista";
import CartaoDoItem from "./CartaoDoItem";
import { Escolha, MensagemHomebrew, Texto } from "./campos";
import {
  CHAVE_RASCUNHO, TIPOS_DE_ITEM, BONUS_SIMPLES, novoItem, novoRascunho, paraPacote, problemasDoRascunho,
  categoriaSugerida, variavelDoEstado, proximaVersao,
} from "./homebrew-formas";
import { medirPadrao, avisosDePadrao } from "./homebrew-padrao";
import "./homebrew.css";

const ROTULO_CANAL = Object.fromEntries(BONUS_SIMPLES.map((b) => [b.canal, b.rotulo]));
const RESUMO_TETO = 110;   // o teto da linha da lista (`t-addons-lista.mjs`)

const chaveDeEdicao = (id) => `${CHAVE_RASCUNHO}:${id}`;

function lerRascunho(chave) {
  try {
    const cru = JSON.parse(localStorage.getItem(chave) ?? "null");
    return cru && typeof cru === "object" && Array.isArray(cru.itens) ? cru : null;
  } catch {
    return null;
  }
}
function gravarRascunho(chave, r) {
  try { localStorage.setItem(chave, JSON.stringify(r)); } catch { /* sem espaço: segue só na memória */ }
}
function apagarRascunho(chave) {
  try { localStorage.removeItem(chave); } catch { /* nada a fazer */ }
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

export default function CriarHomebrew({ biblioteca = [], catalogos = {}, renderMotor, inicial = null, onSalvar, onFechar, onNovo }) {
  const [chave, setChave] = useState(() => inicial?.id ? chaveDeEdicao(inicial.id) : CHAVE_RASCUNHO);
  const [rascunhoSalvo] = useState(() => lerRascunho(chave));
  const [r, setR] = useState(() => rascunhoSalvo ?? inicial ?? novoRascunho());
  const [sujo, setSujo] = useState(!!rascunhoSalvo);
  const [confirmaNovo, setConfirmaNovo] = useState(false);
  const [tipoNovo, setTipoNovo] = useState("talento");
  const [abertoNovo, setAbertoNovo] = useState(null);
  const [nomeTocado, setNomeTocado] = useState(false);
  const [retorno, setRetorno] = useState(null);
  const [copiando, setCopiando] = useState(false);
  const [removido, setRemovido] = useState(null);
  const idEditor = useId();
  const botaoAdicionar = useRef(null);

  useEffect(() => { if (sujo) gravarRascunho(chave, r); }, [chave, r, sujo]);
  useEffect(() => {
    if (abertoNovo) document.getElementById(`${idEditor}-${abertoNovo}`)?.focus();
  }, [abertoNovo, idEditor]);

  const { pacote, ids } = useMemo(() => paraPacote(r), [r]);
  const ctx = { ids, varPacote: pacote.id.replace(/-/g, "_") };
  const chaveDoEstado = (variavel) => r.itens.find((i) => i.tipo === "estado" && ids[i.chave]
    && variavelDoEstado(ctx.varPacote, ids[i.chave]) === variavel)?.chave ?? null;

  const problemas = useMemo(() => {
    const out = problemasDoRascunho(r);
    const outro = biblioteca.find((p) => p.id === pacote.id);
    if (pacote.id && outro && !r.id) out.push({ chave: null, campo: "nome", texto: "Já Existe um Addon com Esse Nome" });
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
  const problemasGerais = problemas.filter((p) => !p.campo && (!p.chave || !r.itens.some((i) => i.chave === p.chave)));
  const problemaNome = problemas.find((p) => p.campo === "nome");
  const erroNome = (nomeTocado || r.nome.trim()) && problemaNome?.texto;
  const idErroNome = `${idEditor}-erro-nome`;

  const muda = (parcial) => { setR((x) => ({ ...x, ...parcial })); setSujo(true); setRetorno(null); setConfirmaNovo(false); };
  const mudaItem = (chave, item) => muda({ itens: r.itens.map((i) => (i.chave === chave ? item : i)) });
  const adicionar = () => {
    const item = novoItem(tipoNovo);
    setAbertoNovo(item.chave);
    muda({ itens: [...r.itens, item] });
  };

  const remover = (item, indice) => {
    setRemovido({ item, indice });
    muda({ itens: r.itens.filter((i) => i.chave !== item.chave) });
    setAbertoNovo(null);
    botaoAdicionar.current?.focus();
  };

  const desfazerRemocao = () => {
    const { item, indice } = removido;
    muda({ itens: [...r.itens.slice(0, indice), item, ...r.itens.slice(indice)] });
    setRemovido(null);
    setAbertoNovo(item.chave);
    setRetorno({ ok: true, textos: ["Item Restaurado"] });
  };

  /* Salvar grava os ids novos de volta no rascunho, e daí eles não mudam mais:
     a ficha que usar o item guarda o id. A versão sobe a cada salvar de um
     pacote que já existia, para a ficha que o usa ver "Atualizar Pela Biblioteca". */
  const salvar = (ligar) => {
    if (problemas.length) return;
    const anterior = r.id && biblioteca.find((p) => p.id === r.id);
    const versao = anterior ? proximaVersao(anterior.versao) : r.versao || "1.0.0";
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
    apagarRascunho(chave);
    setChave(chaveDeEdicao(final.id));
    setR({ ...comIds, versao });
    setSujo(false);
    setRemovido(null);
    setRetorno({ ok: !res.aviso, textos: [res.aviso ?? (ligar ? "Salvo e Ligado na Ficha" : "Salvo na Biblioteca")] });
  };

  const copiar = async () => {
    setCopiando(true);
    setRetorno(null);
    try {
      await navigator.clipboard.writeText(JSON.stringify(pacote, null, 2));
      setRetorno({ ok: true, textos: ["JSON Copiado"] });
    } catch {
      setRetorno({ ok: false, textos: ["Não foi possível copiar. O navegador bloqueou o acesso à área de transferência."] });
    } finally {
      setCopiando(false);
    }
  };

  const fechar = () => onFechar?.();
  /* Começar outro homebrew descarta o que não foi salvo, então com alteração
     pendente o botão pede um segundo toque. */
  const novo = () => {
    if (sujo && !confirmaNovo) { setConfirmaNovo(true); return; }
    apagarRascunho(chave);
    if (inicial) { onNovo(); return; }
    const pendente = chave === CHAVE_RASCUNHO ? null : lerRascunho(CHAVE_RASCUNHO);
    setChave(CHAVE_RASCUNHO);
    setR(pendente ?? novoRascunho());
    setSujo(!!pendente);
    setRetorno(null);
    setConfirmaNovo(false);
    setNomeTocado(false);
    setTipoNovo("talento");
    setAbertoNovo(null);
    setRemovido(null);
    document.getElementById(`${idEditor}-nome`)?.focus();
  };
  const temConteudo = !!(r.id || sujo);
  const sugerida = categoriaSugerida(r);
  const categoriaAutomatica = CATEGORIAS_DE_ADDON.find((c) => c.value === sugerida)?.label;
  const pode = problemas.length === 0;

  return (
    <section data-homebrew aria-labelledby={`${idEditor}-titulo`}>
      <div className="hb-cabecalho">
        <h3 id={`${idEditor}-titulo`} className="hb-titulo">{r.id ? "Editar Homebrew" : "Criar Homebrew"}</h3>
        <div className="hb-cabecalho-acoes">
          {temConteudo && (
            <>
              <button type="button" className="hb-botao" data-tom={confirmaNovo ? "aviso" : "texto"} onClick={novo}>
                {confirmaNovo ? "Descartar Alterações" : "Novo Homebrew"}
              </button>
              {confirmaNovo && <button type="button" className="hb-botao" data-tom="texto" onClick={() => setConfirmaNovo(false)}>Cancelar</button>}
            </>
          )}
          <button type="button" className="hb-botao" data-tom="texto" onClick={fechar}>
            <X aria-hidden="true" />
            Fechar
          </button>
        </div>
      </div>

      <div className="hb-dados">
        <div>
          <Texto id={`${idEditor}-nome`} rotulo="Nome do Homebrew" valor={r.nome} obrigatorio
            erroId={erroNome ? idErroNome : undefined} onBlur={() => setNomeTocado(true)} onChange={(nome) => muda({ nome })} />
          <div aria-live="polite">
            {erroNome && <MensagemHomebrew id={idErroNome} erro>{erroNome}</MensagemHomebrew>}
          </div>
        </div>
        <Texto rotulo="Autor" valor={r.autor} onChange={(autor) => muda({ autor })} />
        <Escolha rotulo="Categoria" valor={r.categoria} onChange={(categoria) => muda({ categoria })}
          opcoes={[{ value: "", label: `Automática (${categoriaAutomatica})` }, ...CATEGORIAS_DE_ADDON.map((c) => ({ value: c.value, label: c.label }))]} />
        <div className="hb-resumo">
          <Texto rotulo="Resumo" valor={r.resumo} maximo={RESUMO_TETO} onChange={(resumo) => muda({ resumo })} />
        </div>
      </div>

      <section className="hb-itens" aria-labelledby={`${idEditor}-itens`}>
        <div className="hb-itens-topo">
          <h4 id={`${idEditor}-itens`} className="hb-subtitulo">Itens do Homebrew</h4>
          <span className="hb-contagem">{r.itens.length} {r.itens.length === 1 ? "Item" : "Itens"}</span>
        </div>
        {r.itens.map((item, indice) => (
          <CartaoDoItem
            key={item.chave}
            item={item}
            itens={r.itens}
            catalogos={catalogos}
            ctx={ctx}
            chaveDoEstado={chaveDoEstado}
            renderMotor={renderMotor}
            abertoDeInicio={abertoNovo === item.chave}
            idNome={`${idEditor}-${item.chave}`}
            problemas={doItem(problemas, item.chave)}
            avisos={doItem(avisos, item.chave)}
            onChange={(novoItemMudado) => mudaItem(item.chave, novoItemMudado)}
            onRemover={() => remover(item, indice)}
          />
        ))}
        <div className="hb-adicionar">
          <Escolha rotulo="Tipo de Item" valor={tipoNovo} onChange={setTipoNovo}
            opcoes={TIPOS_DE_ITEM.map((t) => ({ value: t.id, label: t.rotulo }))} />
          <button type="button" ref={botaoAdicionar} className="hb-botao" data-tom={r.itens.length ? undefined : "destaque"} onClick={adicionar}>
            <Plus aria-hidden="true" />
            Adicionar Item
          </button>
        </div>
        <div className="hb-desfazer">
          <span role="status">{removido && "Item Removido"}</span>
          {removido && <button type="button" className="hb-botao" data-tom="texto" onClick={desfazerRemocao}>Desfazer</button>}
        </div>
      </section>

      {problemasGerais.length > 0 && (
        <div className="hb-mensagens" aria-live="polite">
          {problemasGerais.map((p) => <MensagemHomebrew key={p.texto} erro>{p.texto}</MensagemHomebrew>)}
        </div>
      )}

      <div className="hb-rodape">
        <button type="button" className="hb-botao" data-tom={pode ? "destaque" : undefined} disabled={!pode} onClick={() => salvar(true)}>
          <Check aria-hidden="true" />
          Salvar e Ligar na Ficha
        </button>
        <button type="button" className="hb-botao" disabled={!pode} onClick={() => salvar(false)}>
          <Save aria-hidden="true" />
          Salvar na Biblioteca
        </button>
        <button type="button" className="hb-botao hb-copiar" data-tom="texto" disabled={!pode || copiando} onClick={copiar}>
          <Copy aria-hidden="true" />
          {copiando ? "Copiando JSON" : "Copiar JSON"}
        </button>
      </div>
      <div className="hb-retorno" role="status">
        {retorno?.ok && <span className="hb-sucesso">{retorno.textos[0]}</span>}
        {retorno && !retorno.ok && retorno.textos.map((t) => <MensagemHomebrew key={t}>{t}</MensagemHomebrew>)}
      </div>
    </section>
  );
}

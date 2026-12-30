import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Activity, ArrowDownToLine, ArrowUpDown, Check, ChevronLeft, Crosshair, Eye, EyeOff, FileText, HeartPulse, Maximize2,
  Swords, UserCog,
} from "lucide-react";
import { operarNoMapa, tamanhoTemPegada, TAMANHOS, VISAO_ORDEM, VISAO_ROTULO } from "../tokens.js";
import { assinarItensDoMenu, itensDoEncaixe } from "./itens.js";
import {
  camposDoItem, contextoDoMenu, montarMenu, MOTIVOS_DO_MENU, ROTULO_APLICAR, ROTULO_AUTOMATICO, ROTULO_DO_MENU, ROTULO_METROS, ROTULO_VOLTAR,
  ROTULOS_DE_TAMANHO, valoresDosCampos,
} from "./menu-do-token.js";
import "./menu.css";

/* VTT dos Encontros, o MENU DO TOKEN na tela. Tarefa T-13, 2026-12-09. Plano: seção 2.4.

   A moldura (telas/MolduraDoMapa.jsx, T-11) abre o menu no toque longo ou no botão direito e chama
   `renderMenuDoToken(id, fechar)`. Quem monta o mapa (T-19) devolve este componente ali, com o Encontro, o `vtt` e as
   `acoes` do gancho. Os itens que abrem um painel do Encontro (Abrir Ficha, Ações, Dano e Cura, Condições) e o Marcar
   Como Alvo chamam o que a tela mandar: uma função liga o item, um texto o apaga com aquele motivo (não dá agora), e sem nada ele
   não aparece (nunca vale ali). Sem nenhum item, a tela não o abre. Esconder, Elevação, Tamanho Manual e Tirar da
   Cena mudam só a chave do VTT, pelas ações do redutor. Visão e Dono são ações do Encontro.

   Os itens de fora (T-34) chegam pelo encaixe de ./itens.js. O que declara `campos` abre um submenu de escolhas aqui. */

const ICONES = Object.freeze({
  abrirFicha: FileText, marcarAlvo: Crosshair, acoes: Swords, danoECura: HeartPulse, condicoes: Activity, visao: Eye,
  dono: UserCog, esconder: EyeOff, elevacao: ArrowUpDown, tamanho: Maximize2, tirar: ArrowDownToLine,
});

function Item({ icone: Icone, rotulo, motivo = null, marcado, onClick }) {
  const radio = marcado !== undefined;
  return (
    <button
      type="button" className="vtt-menu-item" role={radio ? "menuitemradio" : "menuitem"} aria-checked={radio ? marcado : undefined}
      disabled={Boolean(motivo)} title={motivo ?? rotulo} onClick={onClick}
    >
      {Icone ? <Icone size={16} aria-hidden="true" /> : <span className="vtt-menu-vazio" aria-hidden="true" />}
      <span>{rotulo}</span>
      {marcado && <Check className="vtt-menu-marca" size={14} aria-hidden="true" />}
    </button>
  );
}

/* As setas andam pelos itens livres, como num menu. */
function teclar(e) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
  // Dentro de um campo (a Elevação) as setas, o Home e o End são dele.
  if (e.target.matches?.("input, textarea, select")) return;
  const itens = [...e.currentTarget.querySelectorAll("button:not(:disabled), input")];
  if (!itens.length) return;
  e.preventDefault();
  const i = itens.indexOf(document.activeElement);
  const alvo = e.key === "Home" ? 0 : e.key === "End" ? itens.length - 1
    : (Math.max(i, e.key === "ArrowDown" ? -1 : 0) + (e.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length;
  itens[alvo].focus();
}

export default function MenuDoToken({
  id, fechar, papel = "mestre", encontro, vtt = null, acoes, ehDono = false, naVez = false,
  aoAbrirFicha = null, aoMarcarAlvo = null, aoAbrirAcoes = null, aoDanoECura = null, aoCondicoes = null,
  opcoesDeDono = null, alvoMarcado = null, contexto = null,
}) {
  const extras = useSyncExternalStore(assinarItensDoMenu, itensDoEncaixe);
  const [sub, setSub] = useState(null);
  const caixa = useRef(null);
  const ctx = contextoDoMenu({
    id, papel, ehDono, naVez, encontro, vtt, contexto, opcoesDeDono, alvoMarcado, aoAbrirFicha, aoMarcarAlvo, aoAbrirAcoes, aoDanoECura, aoCondicoes,
  });
  const { combatente, token } = ctx;
  const [elevacao, setElevacao] = useState(() => String(token?.elevacao ?? 0));
  const [escolhas, setEscolhas] = useState({});

  const itens = combatente ? montarMenu(ctx, extras) : [];

  /* O submenu aberto. Se o item saiu do menu enquanto isso (a delegação acabou), volta a lista. */
  const deFora = sub ? itens.find((i) => i.id === sub && i.doEncaixe && !i.motivo)?.doEncaixe ?? null : null;
  const aberto = deFora || itens.some((i) => i.id === sub && !i.doEncaixe) ? sub : null;

  useEffect(() => {
    caixa.current?.querySelector("button:not(:disabled), input")?.focus();
  }, [aberto]);

  // Aberto, o último item pode sair (o alvo sumiu). Sem nenhum desde o começo, a tela nem abre.
  const vazio = Boolean(combatente) && itens.length === 0;
  useLayoutEffect(() => {
    if (vazio) fechar();
  });

  if (!combatente || vazio) return null;

  const mapa = (acao) => operarNoMapa(acoes, { ...acao, id });
  const feito = (f) => () => {
    f();
    fechar();
  };

  const agir = (item) => {
    if (item.motivo) return;
    if (item.submenu) {
      setEscolhas({});
      return setSub(item.id);
    }
    if (item.doEncaixe) return feito(() => item.doEncaixe.aoAcionar(ctx))();
    const fazer = {
      abrirFicha: () => aoAbrirFicha(id),
      marcarAlvo: () => aoMarcarAlvo(id),
      acoes: () => aoAbrirAcoes(id),
      danoECura: () => aoDanoECura(id),
      condicoes: () => aoCondicoes(id),
      esconder: () => mapa({ tipo: "AJUSTAR_TOKEN", campos: { escondido: !token?.escondido } }),
      tirar: () => mapa({ tipo: "TIRAR_TOKEN" }),
    }[item.id];
    if (fazer) feito(fazer)();
  };

  const voltar = <Item icone={ChevronLeft} rotulo={ROTULO_VOLTAR} onClick={() => setSub(null)} />;
  let corpo;
  if (deFora) {
    const campos = camposDoItem(deFora, ctx);
    const valores = valoresDosCampos(campos, escolhas);
    corpo = (
      <>
        {campos.map((c) => (
          <div key={c.id} className="vtt-menu-grupo" role="group" aria-label={c.rotulo}>
            <p>{c.rotulo}</p>
            {c.opcoes.map((o) => (
              <Item key={o.valor} rotulo={o.rotulo} marcado={valores[c.id] === o.valor}
                onClick={() => setEscolhas((v) => ({ ...v, [c.id]: o.valor }))} />
            ))}
          </div>
        ))}
        <button
          type="button" className="vtt-menu-item vtt-menu-aplicar" role="menuitem" disabled={campos.some((c) => valores[c.id] === null)}
          onClick={feito(() => deFora.aoAcionar(ctx, valores))}
        >
          <Check size={16} aria-hidden="true" />
          <span>{deFora.rotuloDoEnvio}</span>
        </button>
      </>
    );
  } else if (aberto === "visao") {
    corpo = VISAO_ORDEM.map((v) => (
      <Item key={v} rotulo={VISAO_ROTULO[v]} marcado={combatente.visao === v}
        onClick={feito(() => acoes.despachar({ tipo: "DEFINIR_VISAO", id, visao: v }))} />
    ));
  } else if (aberto === "dono") {
    corpo = (opcoesDeDono ?? []).map((o) => (
      <Item key={o.id ?? o.rotulo} rotulo={o.rotulo} marcado={!!o.atual}
        onClick={feito(() => acoes.despachar({ tipo: "DEFINIR_DONO", id, dono: o.dono }))} />
    ));
  } else if (aberto === "tamanho") {
    corpo = [null, ...TAMANHOS].map((t) => (
      <Item key={t ?? "automatico"} rotulo={t ? ROTULOS_DE_TAMANHO[t] : ROTULO_AUTOMATICO}
        marcado={(token?.tamanhoManual ?? null) === t}
        motivo={t && !tamanhoTemPegada(t) ? MOTIVOS_DO_MENU.SEM_PEGADA : null}
        onClick={feito(() => mapa({ tipo: "AJUSTAR_TOKEN", campos: { tamanhoManual: t } }))} />
    ));
  } else if (aberto === "elevacao") {
    const valor = Number(elevacao.replace(",", "."));
    const valido = elevacao.trim() !== "" && Number.isFinite(valor);
    corpo = (
      <form
        className="vtt-menu-elevacao"
        onSubmit={(e) => {
          e.preventDefault();
          if (valido) feito(() => mapa({ tipo: "AJUSTAR_TOKEN", campos: { elevacao: valor } }))();
        }}
      >
        <label>
          <span>{ROTULO_METROS}</span>
          <input type="number" inputMode="decimal" step="1.5" value={elevacao} onChange={(e) => setElevacao(e.target.value)} />
        </label>
        <button type="submit" className="vtt-menu-item vtt-menu-aplicar" disabled={!valido}>
          <Check size={16} aria-hidden="true" />
          <span>{ROTULO_APLICAR}</span>
        </button>
      </form>
    );
  } else {
    corpo = itens.map((item, i) => (
      <Fragment key={item.id}>
        {i > 0 && itens[i - 1].grupo !== item.grupo && <div className="vtt-menu-linha" role="separator" />}
        <Item icone={item.doEncaixe?.icone ?? ICONES[item.id]} rotulo={item.rotulo} motivo={item.motivo} onClick={() => agir(item)} />
      </Fragment>
    ));
  }

  const titulo = aberto ? itens.find((i) => i.id === aberto)?.rotulo : combatente.nome;
  return (
    <div ref={caixa} className="vtt-menu-token" aria-label={ROTULO_DO_MENU} onKeyDown={teclar}>
      <p className="vtt-menu-titulo" title={titulo}>{titulo}</p>
      {aberto && voltar}
      {corpo}
    </div>
  );
}

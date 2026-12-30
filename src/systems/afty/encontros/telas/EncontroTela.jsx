import { vttLigado } from "../vtt/telas/preferencia";
import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  Crosshair, ArrowLeft, Copy, Skull, RotateCcw, Trophy, ScrollText, Settings, Inbox, Sparkles, Map as IconeDoMapa, Grid3x3, FileUp,
  List, UserPlus, RotateCw, Flag, SkipForward, Play, ListOrdered, FileText, FolderOpen, Search, Shapes, Undo2, Wand2,
} from "lucide-react";

import "../../ficha/ficha.css";
import "../encontro-g2.css";
import useEncontro, { gravarVttDoEncontro, lerVttDoEncontro } from "../usar-encontro";
import { ENCONTRO_STATUS } from "../afty-encontro";
import { TIPO, MOTOR, combatenteDe, estadoDoCombatente, fichaDoCombatente } from "../modelo";
import { passoDoVtt } from "../redutor";
import {
  tokensDoMapa, separarTokens, pisosDosCombatentes, espacosDoEncontro, acoesComMapa,
} from "../vtt/tokens";
/* O catálogo da automação (T-37). `itens` é o carregador que registra cada item (decisão do autor de 2026-12-08). */
import { ITENS_DE_AUTOMACAO, EQUIVALENCIA_FUTURAS, MODO, ROTULOS_DE_MODO, comModoDaMesa, comPausa, automacaoPausada } from "../vtt/automacao/catalogo";
import { estadoNaMesa } from "../vtt/automacao/itens";
import { nomeDoArquivo, separarArquivos } from "../vtt/gaveta";
import { useSemSairDaPagina, useSoltarArquivos } from "../vtt/telas/soltar";
import { DIAGONAL, LIMITAR_DESLOCAMENTO, MODO_MOVIMENTO, PADRAO_MOVIMENTO } from "../vtt/contrato-chave";
import { passoDaArea, selecaoDaArea } from "../vtt/automacao/area";
import { desfazerMovimentoLocal, operarMovimentoLocal, planejarMovimento } from "../vtt/movimento";
import {
  enviarPedidoDeReacao, filaComPedidoTrocado, filaComPedidos, passoDasReacoes, responderPedidoDeReacao,
} from "../vtt/automacao/reacoes";
import { modoDasPassagens, modoEfetivoDasPassagens, passagemAoEntrar, passoDaPassagem, passoDaTrocaDeCena, pisosOrdenados } from "../vtt/pisos";
import { useVisaoDoMapa } from "../vtt/ferramentas/visao";
import { acoesDoRevelar, candidatosAoRevelar, prepararRevelar } from "../vtt/ferramentas/revelar-ao-ser-visto";
import { marcasSismicas } from "../vtt/visao-worker";
import { historicoDe, turnoEmCursoDe } from "../operacoes";
import { useCelular } from "../../../../celular/usar-celular.js";
import { Aviso, Dialogo, Confirmar, Retrato, RotuloLado, Trilha, Vazio } from "./pecas-encontro";
import { contagem } from "./pecas-dados";
import LinhasDoRegistro from "./LinhasDoRegistro";
import { aplicarRespostasDaSala, controladorAtual, enviarAoControlador } from "../../../../nuvem/sala-reacoes";
import { linhasDoFinalizado, pedidoComEfeito } from "../../../../nuvem/sala-telas";
import { mostrarParte } from "./parte-da-ficha";
import { apontarImagem } from "../vtt/imagem-de-fora";
import BotaoDeDescanso from "../../ficha/BotaoDeDescanso";
import Planejamento from "./Planejamento";
import LutaDoMestre, {
  ListaDoRegistro, ColunaOrdem, PainelDoEscolhido, ColunaRegistro, GrupoDoEncontro, DialogoDeReforcos, DialogoLigarFicha, ConfirmarRemocao, PedidosNoMapa,
} from "./LutaDoMestre";

/**
 * ============================================================
 * UM ENCONTRO NA TELA: o roteador por status (etapa 6a, 2026-11-17)
 * ============================================================
 * Planejando, Em Combate e Finalizado, mais as Configurações do Encontro e os
 * avisos de topo (falha de gravação fica até a pessoa ver, D-73). A raiz é
 * `.afty-ficha` sem tema (os tokens do padrão) mais `.ec-raiz`, que é onde os
 * diálogos entram por portal.
 *
 * O MAPA DO VTT (T-19, 2026-12-13, plano VTT 2.2 e 2.3). SEM CENA, o que abre é a
 * Visão Compacta, a tela de sempre. Com o mapa ligado no grupo (`vttLigado`), o cabeçalho
 * do Mestre ganha Criar Cena e Importar Mapa, e com cena um botão alterna Mapa e
 * Lista. Nada disso vai para o Encontro: a cena ativa mora na chave do VTT, e a
 * escolha de Mapa ou Lista só na memória da tela. O mapa, o menu do token e a loja
 * de cenas chegam por `import()`, então quem não usa o mapa não os baixa. Importar
 * Mapa abre a prévia de T-22 num diálogo, também por `import()`.
 * ============================================================
 */

/* A prévia de importação (T-22), que só baixa quando o Mestre aperta Importar Mapa. */
const PreviaImportacao = lazy(() => import("../vtt/telas/PreviaImportacao"));
/* O Encontro sem cena e o mapa solto nele (2026-12-28). */
const ConviteDeMapa = lazy(() => import("./ConviteDeMapa"));
const CalibrarMapa = lazy(() => import("../vtt/telas/CalibrarMapa"));

/* ---------- configurações ---------- */

function Interruptor({ ligado, onMudar, rotulo, desabilitado = false, chip = null }) {
  return (
    <div className="ec-config-linha" data-desabilitado={desabilitado ? "sim" : undefined}>
      <span className="ec-config-rotulo">{rotulo}{chip}</span>
      <button type="button" role="switch" aria-checked={!!ligado} className="ec-interruptor" disabled={desabilitado} onClick={() => onMudar?.(!ligado)} aria-label={rotulo}>
        <span className="ec-interruptor-bola" aria-hidden="true" />
      </button>
    </div>
  );
}

const MODOS_DA_MESA = [MODO.DESLIGADO, MODO.SUGERIR, MODO.AUTOMATICO];

/* Quem pode mover (D-13), o limite do deslocamento e a conta da diagonal (D-01). */
const CAMPOS_DE_MOVIMENTO = [
  ["modo", "Modo de Movimento", [[MODO_MOVIMENTO.LIVRE, "Livre"], [MODO_MOVIMENTO.NA_VEZ, "Só na Vez"], [MODO_MOVIMENTO.APROVACAO, "Com Aprovação"]]],
  ["limitar", "Limitar ao Deslocamento", [[LIMITAR_DESLOCAMENTO.NAO, "Desligado"], [LIMITAR_DESLOCAMENTO.SUGERIR, "Sugerir"], [LIMITAR_DESLOCAMENTO.AUTOMATICO, "Automático"]]],
  ["diagonal", "Diagonal", [[DIAGONAL.CHEBYSHEV, "Chebyshev"], [DIAGONAL.ALTERNADA, "Alternada"], [DIAGONAL.EUCLIDIANA, "Euclidiana"]]],
];

/* As automações são as do catálogo (T-37). Sem o VTT, as cinco linhas de antes, apagadas no lugar (o estado
   Indisponível). Com o VTT, o modo de cada item na mesa, gravado na chave do VTT. O item que ainda não tem arquivo
   fica Desligado e apagado. */
function Automacoes({ vtt, acoes }) {
  if (!vtt?.ativo) {
    return Object.keys(EQUIVALENCIA_FUTURAS).map((r) => (
      <Interruptor key={r} rotulo={r} ligado={false} desabilitado chip={<span className="afty-chip">Em Breve</span>} />
    ));
  }
  const travado = vtt.futura || vtt.ilegivel;
  return ITENS_DE_AUTOMACAO.map((item) => {
    const { modo, implementado } = estadoNaMesa(vtt.chave, item.chave);
    return (
      <div key={item.chave} className="ec-config-linha" data-desabilitado={implementado ? undefined : "sim"}>
        <span className="ec-config-rotulo">{item.rotulo}{!implementado && <span className="afty-chip">Em Breve</span>}</span>
        <select
          className="ec-campo" aria-label={item.rotulo} disabled={!implementado || travado}
          value={implementado ? modo : MODO.DESLIGADO}
          onChange={(e) => { const escolhido = e.target.value; acoes.vtt((chave) => comModoDaMesa(chave, item.chave, escolhido)); }}
        >
          {MODOS_DA_MESA.map((m) => <option key={m} value={m}>{ROTULOS_DE_MODO[m]}</option>)}
        </select>
      </div>
    );
  });
}

export function ConfiguracoesDoEncontro({ encontro, acoes, vtt = null, onFechar }) {
  return (
    <Dialogo titulo="Configurações do Encontro" icone={Settings} onFechar={onFechar} largura="30rem"
      rodape={<button type="button" className="afty-botao" onClick={onFechar} data-foco-inicial>Fechar</button>}>
      <section className="ec-config-grupo" aria-label="Pedidos">
        <h3 className="ec-config-titulo"><Inbox aria-hidden="true" />Pedidos</h3>
        <Interruptor rotulo="Aceitar Sozinho" ligado={encontro.config?.aceitarSozinho} onMudar={(v) => acoes.configurar("aceitarSozinho", v)} />
      </section>
      <section className="ec-config-grupo" aria-label="Automação">
        <h3 className="ec-config-titulo"><Sparkles aria-hidden="true" />Automação</h3>
        <Automacoes vtt={vtt} acoes={acoes} />
        {vtt?.ativo && (
          <div className="ec-config-linha">
            <span className="ec-config-rotulo">Passagens</span>
            <select
              className="ec-campo" aria-label="Passagens" disabled={vtt.futura || vtt.ilegivel}
              value={modoDasPassagens(vtt.chave)}
              onChange={(e) => acoes.vtt(passoDoVtt({
                tipo: "CONFIGURAR_VTT", automacao: { itens: { passagens: e.target.value } },
              }))}
            >
              {MODOS_DA_MESA.map((m) => <option key={m} value={m}>{ROTULOS_DE_MODO[m]}</option>)}
            </select>
          </div>
        )}
      </section>
      {vtt?.ativo && (
        <section className="ec-config-grupo" aria-label="Movimento">
          <h3 className="ec-config-titulo">Movimento</h3>
          {CAMPOS_DE_MOVIMENTO.map(([campo, rotulo, opcoes]) => (
            <div key={campo} className="ec-config-linha">
              <span className="ec-config-rotulo">{rotulo}</span>
              <select
                className="ec-campo" aria-label={rotulo} disabled={vtt.futura || vtt.ilegivel} value={vtt.chave?.movimento?.[campo] ?? PADRAO_MOVIMENTO[campo]}
                onChange={(e) => acoes.vtt(passoDoVtt({ tipo: "CONFIGURAR_VTT", movimento: { [campo]: e.target.value } }))}
              >
                {opcoes.map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
              </select>
            </div>
          ))}
        </section>
      )}
      {vtt?.ativo && (
        <section className="ec-config-grupo" aria-label="Visão do Mapa">
          <h3 className="ec-config-titulo">Visão do Mapa</h3>
          <Interruptor
            rotulo="Visão Compartilhada" ligado={vtt.chave?.visao?.compartilhadaEntreJogadores === true}
            onMudar={(ligado) => acoes.vtt((chave) => ({ ...chave, visao: { ...chave.visao, compartilhadaEntreJogadores: ligado } }))}
            desabilitado={vtt.futura || vtt.ilegivel}
          />
          <Interruptor
            rotulo="Visão no Escuro em Escuridão Mágica" ligado={vtt.chave?.visao?.visaoNoEscuroEmEscuridaoMagica === true}
            onMudar={(ligado) => acoes.vtt((chave) => ({ ...chave, visao: { ...chave.visao, visaoNoEscuroEmEscuridaoMagica: ligado } }))}
            desabilitado={vtt.futura || vtt.ilegivel}
          />
        </section>
      )}
    </Dialogo>
  );
}

/* ---------- finalizado ---------- */

function Finalizado({ estado, onVoltar, onDuplicar, acoesSala = null, trilha = null, itensDoMapa = [] }) {
  const { encontro, derivado, sessoes, acoes } = estado;
  // O Encontro Finalizado de quem esteve numa Sala como jogador ou espectador é só para ler: reabrir a luta é do Mestre.
  const soLeitura = !!encontro.sala?.papel && encontro.sala.papel !== "mestre";
  // O Encontro que veio de uma Sala guarda o Registro dela (com o chat), e é ele que se lê aqui.
  const linhasSala = linhasDoFinalizado(encontro);
  const fichas = encontro.combatentes.filter((c) => derivado.derivados[c.id]?.eclesiastes).map((c) => ({
    id: c.id, nome: c.nome, derived: derivado.derivados[c.id], sessao: estadoDoCombatente(c, sessoes),
  }));
  return (
    <div className="ec-plano-pagina">
      <header className="ec-topo">
        {!trilha && <button type="button" className="afty-botao ec-icone" onClick={onVoltar} aria-label="Voltar aos Encontros" title="Voltar aos Encontros"><ArrowLeft aria-hidden="true" /></button>}
        <div className="ec-topo-titulo">
          <Trilha itens={trilha} />
          <h1 className="ec-titulo" title={encontro.nome}>{encontro.nome}</h1>
          <p className="ec-subtitulo"><span>Finalizado</span>{encontro.sala?.codigo && <span>Sala {encontro.sala.codigo}</span>}<span>{contagem(encontro.rodada, "Rodada", "Rodadas")}</span><span>{contagem(derivado.abatidos, "Abatido", "Abatidos")}</span></p>
        </div>
        <div className="ec-topo-acoes">
          {acoesSala}
          <BotoesDoMapa itens={itensDoMapa} />
          <button type="button" className="afty-botao" onClick={onDuplicar}><Copy aria-hidden="true" />Duplicar</button>
          {!soLeitura && fichas.some((c) => c.sessao) && (
            <BotaoDeDescanso rotulo="Descansar Todos" combatentes={fichas}
              onDescansar={(marionetes, descanso) => acoes.emGrupo("descansar", 0, fichas.map((c) => c.id), { marionetes, descanso })} />
          )}
          {!soLeitura && <button type="button" className="afty-botao" onClick={acoes.levantarTodos} disabled={!derivado.abatidos}><Skull aria-hidden="true" />Levantar Todos</button>}
          {!soLeitura && <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={acoes.reabrir}><RotateCcw aria-hidden="true" />Reabrir</button>}
        </div>
      </header>
      <div className="ec-plano-caixa"><main className="ec-plano">
        <section className="afty-card ec-secao" aria-label="Resumo">
          <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><Trophy aria-hidden="true" />Resumo<small>{derivado.total}</small></h2></div>
          {derivado.total === 0 ? <Vazio titulo="Nenhum Combatente" /> : (
            <ul className="ec-esc-lista">
              {derivado.ordem.map((c) => {
                const r = derivado.resumos[c.id];
                const ficha = c.motor === MOTOR.M252 ? c.snapshot : c.ficha;
                return (
                  <li key={c.id} className="ec-esc-linha" data-fora={c.flags.abatido ? "abatido" : undefined}>
                    <div className="ec-esc-ident">
                      <Retrato url={ficha?.portraitUrl} foco={ficha?.portraitFocus} nome={c.nome} tamanho="sm" />
                      <span className="ec-esc-texto">
                        <span className="ec-esc-nome" title={c.nome}>{c.nome}</span>
                        <span className="ec-esc-meta"><RotuloLado lado={c.flags.lado} /></span>
                      </span>
                    </div>
                    <span className="ec-fim-estado afty-base">
                      {c.flags.abatido ? <span className="ec-estado"><Skull aria-hidden="true" />Abatido</span>
                        : r && c.tipo !== TIPO.MARCADOR ? <>PV <b className="afty-valor">{r.pv}</b><small>/{r.pvMax}</small></> : <span className="ec-esc-meta">Sem Ficha</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="afty-card ec-secao" aria-label="Registro">
          <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><ScrollText aria-hidden="true" />Registro<small>{linhasSala ? linhasSala.length : encontro.log.length}</small></h2></div>
          {linhasSala ? <LinhasDoRegistro linhas={linhasSala} /> : <ListaDoRegistro log={encontro.log} />}
        </section>
      </main></div>
    </div>
  );
}

/* ---------- o mapa (T-19) ---------- */

function BotoesDoMapa({ itens }) {
  return itens.map(({ rotulo, icone: Icone, onClick, desabilitado }) => (
    <button key={rotulo} type="button" className="afty-botao" onClick={onClick} disabled={desabilitado}><Icone aria-hidden="true" />{rotulo}</button>
  ));
}

/* A cena ativa do Encontro, lida da loja de cenas (T-10) e relida a cada gravação dela. A loja só chega quando há
   cena: abrir um Encontro sem cena não toca nela. Na Sala com mapa a loja é a dela (T-32), que fala com o banco. */
function useCenaDoEncontro(cenaId, lojaDaSala = null) {
  const [doAparelho, setLoja] = useState(null);
  const loja = lojaDaSala ?? doAparelho;
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    if (!cenaId || loja) return undefined;
    let vivo = true;
    import("../vtt/cena-loja")
      .then((m) => vivo && setLoja(m.lojaDeCenasDoAparelho()))
      .catch(() => vivo && setFalhou(true));
    return () => { vivo = false; };
  }, [cenaId, loja]);
  const assinar = useCallback((fn) => (loja && cenaId ? loja.ouvir(cenaId, fn) : () => {}), [loja, cenaId]);
  useSyncExternalStore(assinar, () => (loja && cenaId ? loja.ler(cenaId).cena : null));
  if (!cenaId) return { cena: null, loja, carregando: false, apagada: false, aviso: null };
  if (!loja) return { cena: null, loja, carregando: !falhou, apagada: false, aviso: falhou ? "Não Foi Possível Abrir o Mapa" : null };
  const lido = loja.ler(cenaId);
  const aviso = lido.erro ?? (lido.futura ? "Cena de Versão Mais Nova" : lido.ilegivel ? "Cena Ilegível" : null);
  return { cena: !aviso && lido.existe ? lido.cena : null, loja, carregando: false, apagada: !aviso && !lido.existe, aviso };
}

/* O retrato de cada combatente, já carregado (o desenhista recebe a imagem). O que não carregar fica com a inicial. A arte de um
   marcador (2026-12-28) é uma imagem do depósito deste aparelho, com o endereço `midia:<sha>` só aqui dentro. */
const DO_DEPOSITO = "midia:";
function useRetratos(combatentes, fichas) {
  const [imagens, setImagens] = useState({});
  const pedidas = useRef(new Set());
  const urls = combatentes.map((c) => [c.id, c.arte?.midia ? DO_DEPOSITO + c.arte.midia
    : (c.motor === MOTOR.M252 ? c.snapshot : fichaDoCombatente(c, fichas))?.portraitUrl || null]);
  const assinatura = JSON.stringify(urls);
  useEffect(() => {
    for (const [, url] of JSON.parse(assinatura)) {
      if (!url || pedidas.current.has(url)) continue;
      pedidas.current.add(url);
      const img = new Image();
      img.onload = () => setImagens((m) => ({ ...m, [url]: img }));
      if (url.startsWith(DO_DEPOSITO)) {
        doMapa.midia.depositoDoAparelho().original(url.slice(DO_DEPOSITO.length)).then((blob) => { if (blob) img.src = URL.createObjectURL(blob); });
      } else apontarImagem(img, url);
    }
  }, [assinatura]);
  return useMemo(
    () => Object.fromEntries(JSON.parse(assinatura).map(([id, url]) => [id, (url && imagens[url]) || null])),
    [assinatura, imagens],
  );
}

/* O mapa ocupa a área visível: ao lado da barra do app no computador, a tela toda no celular (plano, seção 2.3). Fica
   por cima do botão flutuante dos Livros (z-40), que cobria os controles da câmera, e abaixo dos diálogos (z-100). */
function useAreaDoMapa(raiz, ligado) {
  const [esquerda, setEsquerda] = useState(0);
  useLayoutEffect(() => {
    const pai = raiz.current?.parentElement;
    if (!ligado || !pai) return undefined;
    // O pai não muda de lugar quando a raiz vira `fixed`, por isso a medida é a dele.
    const medir = () => setEsquerda(Math.max(0, Math.round(pai.getBoundingClientRect().left)));
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(pai);
    window.addEventListener("resize", medir);
    return () => { observador.disconnect(); window.removeEventListener("resize", medir); };
  }, [raiz, ligado]);
  return ligado
    ? { position: "fixed", top: 0, right: 0, bottom: 0, left: esquerda, zIndex: 41, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }
    : undefined;
}

/* Os módulos do mapa, preenchidos pelo `import()` de baixo antes do primeiro desenho. */
let doMapa = null;

const TelaDoMapa = lazy(async () => {
  const [porta, paineis, menu, itensDoMenu, grade, geometria, mapas, midia, previa, ataque, telaDoAtaque, gaveta] = await Promise.all([
    import("../vtt/telas/MapaDoEncontro"),
    import("../vtt/telas/paineis"),
    import("../vtt/menu/MenuDoToken"),
    import("../vtt/menu/menu-do-token"),
    import("../vtt/grade"),
    import("../vtt/telas/geometria"),
    import("../vtt/telas/mapas"),
    import("../vtt/midia"),
    import("../vtt/telas/previa-de-jogador"),
    // T-38, T-41 e T-42: a ponte do ataque no mapa e o diálogo dele.
    import("../vtt/automacao/ataque-no-mapa"),
    import("../vtt/telas/AtaqueNoMapa"),
    import("./usar-gaveta"),
  ]);
  doMapa = { MapaDoEncontro: porta.default, MenuDoToken: menu.default, MOTIVOS_DO_MENU: itensDoMenu.MOTIVOS_DO_MENU, grade, geometria, mapas, midia, previa, ataque, AtaqueNoMapa: telaDoAtaque.default, useGaveta: gaveta.useGaveta };
  registrarNoMapa(paineis);
  return { default: MapaNoEncontro };
});

/* Os painéis Ordem, Ficha e Registro (seção 2.3) e as ações da barra de cima, pelos encaixes da moldura (T-11). Os
   dados chegam por `contexto.mesa`: sem ele (outra tela que use a moldura) eles não aparecem ou ficam apagados. */
function registrarNoMapa({ registrarPainel, registrarAcaoDaBarra }) {
  const mesaDe = (api) => api.contexto?.mesa ?? null;
  const painel = (id, titulo, icone, ordem, Componente, finalizadoTambem) => registrarPainel({
    id, titulo, icone, ordem, papeis: ["mestre"], carregar: async () => ({ default: Componente }),
    indisponivel: (api) => {
      const mesa = mesaDe(api);
      return mesa && (finalizadoTambem || mesa.status !== ENCONTRO_STATUS.FINALIZADO) ? null : titulo;
    },
  });
  painel("mesa-ordem", "Ordem", ListOrdered, 10, PainelDaOrdem, false);
  painel("mesa-ficha", "Ficha", FileText, 20, PainelDaFicha, false);
  painel("mesa-registro", "Registro", ScrollText, 30, PainelDoRegistro, true);
  const acao = (id, rotulo, icone, ordem, fazer, soNaLuta = false, naIlha = {}) => registrarAcaoDaBarra({
    id, rotulo, icone, ordem, papeis: ["mestre"], ...naIlha,
    visivel: (api) => !!mesaDe(api) && (!soNaLuta || mesaDe(api).status === ENCONTRO_STATUS.ATIVO),
    aoAcionar: (api) => mesaDe(api)?.[fazer]?.(),
  });
  acao("mesa-lista", "Lista", List, 10, "verLista");
  acao("mesa-reforcos", "Reforços", UserPlus, 20, "reforcos", true);
  acao("mesa-rodada", "Nova Rodada", RotateCw, 30, "novaRodada", true, { raro: true });
  acao("mesa-encerrar", "Encerrar", Flag, 40, "encerrar", true, { raro: true, ordemNaIlha: 60 });
  // As do trilho da moldura flutuante. Na fixa são os botões de `controlesDaCena`.
  const daCena = (id, rotulo, icone, ordem, fazer) => registrarAcaoDaBarra({
    id, rotulo, icone, ordem, papeis: ["mestre"], lugar: "trilho", raro: true,
    visivel: (api) => !!mesaDe(api)?.[fazer], aoAcionar: (api) => mesaDe(api)?.[fazer]?.(),
  });
  daCena("mesa-cenas", "Cenas Salvas", FolderOpen, 60, "cenasSalvas");
  daCena("mesa-grade", "Ajustar Grade", Grid3x3, 65, "ajustarGrade");
  daCena("mesa-regioes", "Regiões", Shapes, 70, "regioes");
  daCena("mesa-macros", "Macros", Wand2, 80, "macros");
  registrarAcaoDaBarra({
    id: "mesa-config", rotulo: "Configurações do Encontro", icone: Settings, ordem: 50, papeis: ["mestre"], raro: true,
    visivel: (api) => !!mesaDe(api),
    indisponivel: (api) => (mesaDe(api)?.status === ENCONTRO_STATUS.FINALIZADO ? "Encontro Finalizado" : null),
    aoAcionar: (api) => mesaDe(api)?.config(),
  });
}

function PainelDaOrdem({ contexto, lugarDoTopo = null }) {
  const m = contexto?.mesa;
  if (!m) return null;
  return (
    <ColunaOrdem
      encontro={m.encontro} derivado={m.derivado} focoId={m.focoId} selecionados={new Set(m.selecao)}
      outroPiso={m.outroPiso} lugarDoTopo={lugarDoTopo} fichas={m.mundo.fichas} onFocar={m.focar} onSelecionar={m.alternarSelecao} onSelecionarTodos={m.selecionarTodos}
    />
  );
}

/* A ficha embutida escolhe o leiaute pela largura da JANELA, e a coluna mais estreita em que a luta a mostra tem uns
   430 px (na Lista em 1280, 530). O painel da moldura tem 340, então ele alarga enquanto a Ficha estiver nele. */
const PAINEL_COM_FICHA = ".vtt-painel:has([data-ficha-do-mapa]){width:min(560px,100%)}";
const RegioesDoMapa = lazy(() => import("./RegioesDoMapa.jsx"));
/* O painel de macros (T-46): só baixa quando o Mestre o abre. */
const PainelDeMacros = lazy(() => import("../vtt/telas/PainelDeMacros.jsx"));

function PainelDaFicha({ contexto }) {
  const m = contexto?.mesa;
  const caixa = useRef(null);
  const parte = m?.parte ?? null; // o que o menu do token pediu: { parte }, um objeto novo a cada pedido
  const aoMostrar = useRef(null);
  const mostrando = useRef(null);
  useEffect(() => { aoMostrar.current = m?.aoMostrarParte ?? null; });
  useEffect(() => {
    if (!parte || !caixa.current) return undefined;
    aoMostrar.current?.(parte); // atendido uma vez: reabrir o painel não leva o foco de novo
    mostrando.current?.();
    mostrando.current = mostrarParte(caixa.current, parte.parte);
    return undefined;
  }, [parte]);
  useEffect(() => () => mostrando.current?.(), []);
  if (!m) return null;
  return (
    <section ref={caixa} className="ec-coluna ec-meio" data-afty-rolagem data-ficha-do-mapa aria-label="Combatente Escolhido">
      <style>{PAINEL_COM_FICHA}</style>
      {m.armas?.length > 0 && <label className="ec-rotulado ec-arma-corpo"><span>Arma Corpo a Corpo</span>
        <select className="ec-campo" value={m.linhaAtiva ?? ""} onChange={(ev) => m.escolherLinha(ev.target.value)}>
          <option value="">Ataque Básico</option>
          {m.armas.map((arma) => <option key={arma.id} value={arma.id}>{arma.rotulo} · {arma.alcance.curto} m</option>)}
        </select>
      </label>}
      <PainelDoEscolhido comTema c={m.escolhido} encontro={m.encontro} derivado={m.derivado} mundo={m.mundo} acoes={m.acoes} onRemover={() => m.remover(m.escolhido)} aoLigarFicha={m.ligarFicha} />
    </section>
  );
}

function PainelDoRegistro({ contexto }) {
  const m = contexto?.mesa;
  if (!m) return null;
  return <ColunaRegistro encontro={m.encontro} derivado={m.derivado} acoes={m.acoes} recolhivel={false} />;
}

/** O ponto de soltura na grade quadrada: centro da célula no lado ímpar, cruzamento no lado par (DR-10). */
function encaixarNaGrade(ponto, lado, cena) {
  if (cena.grade?.tipo && cena.grade.tipo !== "quadrada") return ponto;
  const grade = { celulaPx: doMapa.geometria.celulaDe(cena), deslocX: cena.grade?.deslocX ?? 0, deslocY: cena.grade?.deslocY ?? 0 };
  if (lado % 2 === 0) return doMapa.grade.cantoMaisProximo(ponto.x, ponto.y, grade) ?? ponto;
  const q = doMapa.grade.celulaDoPonto(ponto.x, ponto.y, grade);
  return q ? doMapa.grade.centroDaCelula(q.c, q.l, grade) : ponto;
}

/** O primeiro lugar livre a partir de `perto` (o meio do que a tela mostra), sem sair do mapa. */
function lugarLivre(cena, tokens, lado, pisoId, perto = null) {
  const celula = doMapa.geometria.celulaDe(cena);
  const limites = doMapa.mapas.limitesDaCena(cena, doMapa.mapas.pisoDaCena(cena, pisoId));
  const dentro = (v, a, b) => Math.max(a, Math.min(v, b));
  const meio = !limites ? perto ?? { x: 0, y: 0 }
    : perto ? { x: dentro(perto.x, limites.x0, limites.x1), y: dentro(perto.y, limites.y0, limites.y1) }
      : { x: (limites.x0 + limites.x1) / 2, y: (limites.y0 + limites.y1) / 2 };
  const livre = (p) => tokens.every((o) => Math.max(Math.abs(o.x - p.x), Math.abs(o.y - p.y)) >= ((o.lado + lado) / 2) * celula - 0.5);
  for (let anel = 0; anel <= 12; anel += 1) {
    for (let l = -anel; l <= anel; l += 1) {
      for (let c = -anel; c <= anel; c += 1) {
        if (Math.max(Math.abs(c), Math.abs(l)) !== anel) continue;
        const p = encaixarNaGrade({ x: meio.x + c * celula, y: meio.y + l * celula }, lado, cena);
        if (livre(p)) return p;
      }
    }
  }
  return encaixarNaGrade(meio, lado, cena);
}

/* As imagens da cena saem do depósito de mídia (T-09), e na Sala também dos blocos dela (`fonte`, T-32). Sem manifesto, a
   moldura mostra Imagem Ausente. */
function useManifestos(cena, revisaoMidia, fonte = null) {
  const shas = JSON.stringify([...new Set((cena.pisos ?? []).flatMap((p) => (p.mapas ?? []).map((m) => m.midia)).filter(Boolean))]);
  const [manifestos, setManifestos] = useState({});
  useEffect(() => {
    let vivo = true;
    const lista = JSON.parse(shas);
    if (lista.length) (fonte ?? doMapa.midia.depositoDoAparelho()).manifestos(lista).then((m) => vivo && setManifestos(m)).catch(() => {});
    return () => { vivo = false; };
  }, [shas, revisaoMidia, fonte]);
  return manifestos;
}

const lerBlocoDoAparelho = (midia, nome) => doMapa.midia.depositoDoAparelho().lerBloco(midia, nome);

const SEM_DELEGACOES = Object.freeze({ delegacoes: [] });
const semOuvirNotas = () => () => {};
const lerSemNotas = () => null;

const SEM_VINCULOS = Object.freeze({});

function MapaNoEncontro({ estado, sala, grupo, cena, loja, onVoltar, onVerLista, onConfig, onEncerrar, aoProcurarArquivo, aoAbrirBiblioteca, aoImportar, aoLigarFicha = null, noToque, revisaoMidia, portaDoPacote, acoesDaSala = null, aoLugarDosAvisos = null, avisosNoMapa = false }) {
  const { encontro, derivado, acoes, mundo, sessoes, fichas, inventario, vtt } = estado;
  const { MapaDoEncontro, MenuDoToken, MOTIVOS_DO_MENU, AtaqueNoMapa, useGaveta, ataque: ponteDoAtaque } = doMapa;
  const ativo = encontro.status === ENCONTRO_STATUS.ATIVO;
  const finalizado = encontro.status === ENCONTRO_STATUS.FINALIZADO;

  const [selecao, setSelecao] = useState([]);
  const [focoId, setFocoId] = useState(null);
  const [pings, setPings] = useState([]);
  const [reforcos, setReforcos] = useState(false);
  const [iniReforco, setIniReforco] = useState("");
  const [aRemover, setARemover] = useState(null);
  const [pisoVisto, setPisoVisto] = useState(null);
  const [avisoMapa, setAvisoMapa] = useState(null);
  const [passagem, setPassagem] = useState(null);
  const [areaPendente, setAreaPendente] = useState(null);
  const [escolhaDeMovimento, setEscolhaDeMovimento] = useState(null);
  const [gastos, setGastos] = useState({});
  const [escolhaPrevia, setPreviaVisao] = useState("");
  const [editarRegioes, setEditarRegioes] = useState(false);
  const [macrosAbertas, setMacrosAbertas] = useState(false);
  const [parteDaFicha, setParteDaFicha] = useState(null);
  const [mostrar, setMostrar] = useState(null); // quem a câmera vai mostrar: { id }
  const [alvoMarcado, setAlvoMarcado] = useState(null); // só desta tela, como o de quem joga: não vai à chave nem à Sala
  // T-38, T-41 e T-42: o diálogo do ataque no mapa e a fila dos pedidos de reação (fora de encontro.pedidos, ver reacoes.js).
  const [ataqueAberto, setAtaqueAberto] = useState(null);
  const [filaReacoes, setFilaReacoes] = useState([]);
  const pisos = pisosOrdenados(cena);
  const piso = doMapa.mapas.pisoDaCena(cena, pisoVisto);
  const pisoId = piso?.id ?? null;

  /* A vez mudou: o foco volta a ser de quem está na vez, como na luta. */
  const vezAnterior = useRef(encontro.ativoId);
  useEffect(() => {
    if (vezAnterior.current !== encontro.ativoId) { vezAnterior.current = encontro.ativoId; setFocoId(null); }
  }, [encontro.ativoId]);

  const existe = (id) => encontro.combatentes.some((c) => c.id === id);
  const selecaoViva = selecao.filter(existe);
  const focoEfetivo = focoId && existe(focoId) ? focoId : encontro.ativoId ?? derivado.ordem[0]?.id ?? null;
  const escolhido = encontro.combatentes.find((c) => c.id === focoEfetivo) ?? null;
  const selecionar = (ids) => { setSelecao(ids); if (ids.length === 1) setFocoId(ids[0]); };

  // O mapa da Sala (T-32). Fora dela, e na Sala sem `fonteVtt`, tudo é null e vale o aparelho.
  const naSala = sala?.fonteVtt ? sala : null;
  const notas = naSala?.notas ?? null;
  useSyncExternalStore(notas?.ouvir ?? semOuvirNotas, notas?.ler ?? lerSemNotas);
  const cenaDaTela = notas ? notas.cenaCom(cena) : cena;
  const manifestos = useManifestos(cena, revisaoMidia + (naSala?.revisaoDaMidia ?? 0), naSala?.fonteDeMidia ?? null);
  const retratos = useRetratos(encontro.combatentes, fichas);
  const espacos = useMemo(
    () => espacosDoEncontro({ encontro, sessoes, fichas, derivados: derivado.derivados }),
    [encontro, sessoes, fichas, derivado.derivados],
  );
  const tokens = useMemo(
    () => tokensDoMapa({ encontro, chave: vtt.chave, cena, pisoId, resumos: derivado.resumos, espacos, retratos }),
    [encontro, vtt.chave, cena, pisoId, derivado.resumos, espacos, retratos],
  );
  // Marcar Como Alvo (autor, 2026-12-25). Some no Finalizado, na Prévia de Jogador e com o token fora deste piso.
  const podeSerAlvo = (id) => !finalizado && !previaVisao && tokens.some((t) => t.id === id && !t.marcador);
  const compartilharVisao = vtt.chave?.visao?.compartilhadaEntreJogadores === true;
  const permitirVisaoNaMagia = vtt.chave?.visao?.visaoNoEscuroEmEscuridaoMagica === true;
  const { participantesDaSala, participantesDaPrevia, canonicoDaPrevia, olharDaPrevia, tokensDaPrevia } = doMapa.previa;
  const participantes = useMemo(() => participantesDaPrevia({
    encontro, tokensDoPiso: tokens,
    participantes: sala ? sala.previaDeJogador?.participantes ?? participantesDaSala(sala.membros) : null,
  }), [encontro, tokens, sala, participantesDaPrevia, participantesDaSala]);
  const participante = participantes.find((p) => p.id === escolhaPrevia);
  const previaVisao = participante?.id ?? "";
  const sentidos = useMemo(() => Object.fromEntries(tokens.map((t) => [t.id, espacos[t.id]?.sentidosM])), [tokens, espacos]);
  const salaPrevia = sala ? sala.previaDeJogador ?? SEM_DELEGACOES : null;
  const observadores = useMemo(() => tokens.filter((t) => t.personagem && !t.abatido)
    .map((t) => ({ ...t, sentidos: espacos[t.id]?.sentidosM })), [tokens, espacos]);
  const ocultos = useMemo(() => candidatosAoRevelar(
    encontro.combatentes, Object.fromEntries(tokens.map((t) => [t.id, t])),
  ), [encontro.combatentes, tokens]);
  const modoRevelar = estadoNaMesa(vtt.chave, "revelarAoSerVisto").modo;
  const pedidoVisao = useMemo(() => {
    if (participante) {
      const canonico = canonicoDaPrevia({ cenaId: cena.id, piso: pisoId, encontro, tokensDoPiso: tokens, resumos: derivado.resumos, sentidos, sala: salaPrevia });
      return {
        cena, pisoId, encontroId: encontro.id, olhar: olharDaPrevia(participante, canonico.delegacoes),
        previa: { canonico, participante: participante.participante, opcoes: {
          visaoCompartilhada: compartilharVisao, visaoNoEscuroEmEscuridaoMagica: permitirVisaoNaMagia,
        } },
      };
    }
    if (finalizado || modoRevelar === MODO.DESLIGADO || !ocultos.length) return null;
    return {
      cena, pisoId, tokens, observadores, candidatos: ocultos,
      encontroId: encontro.id, olhar: "revelar", visaoNoEscuroEmEscuridaoMagica: permitirVisaoNaMagia,
    };
  }, [cena, pisoId, tokens, observadores, ocultos, encontro, participante, compartilharVisao, permitirVisaoNaMagia,
    finalizado, modoRevelar, derivado.resumos, sentidos, salaPrevia, canonicoDaPrevia, olharDaPrevia]);
  const vistaDoPiso = useVisaoDoMapa(pedidoVisao);
  const vistos = useMemo(() => new Set(vistaDoPiso.projetados?.map((t) => t.combatenteId)), [vistaDoPiso.projetados]);
  const marcasDaSala = naSala?.marcas ?? null;
  const tokensComMarca = useMemo(() => (marcasDaSala
    ? tokens.map((t) => (marcasDaSala[t.id] ? { ...t, nome: `${t.nome} (${marcasDaSala[t.id].intervencao ? "Intervenção" : marcasDaSala[t.id].rotulo})` } : t))
    : tokens), [tokens, marcasDaSala]);
  const tokensVisiveis = previaVisao ? tokensDaPrevia(tokens, vistaDoPiso.projetados, pedidoVisao?.previa) : tokensComMarca;
  const [pulsoSismico, setPulsoSismico] = useState(null);
  useEffect(() => {
    const olhos = tokens.filter((t) => vistaDoPiso.observadores?.includes(t.id)).map((t) => ({ ...t, sentidos: sentidos[t.id] }));
    if (!previaVisao || !olhos.some((o) => o.sentidos?.sentidoSismico > 0)) return undefined;
    const quadro = requestAnimationFrame(() => {
      const agora = Date.now();
      const instante = performance.now();
      const movidos = new Map();
      for (const m of vtt.chave?.trilha ?? []) {
        if (!m.desfeito && agora - m.em < 3600 && !movidos.has(m.tokenId)) movidos.set(m.tokenId, m.em);
      }
      const posicoes = tokens.filter((t) => !t.escondido && (t.personagem || ["nome", "barra", "aberta"].includes(pedidoVisao.previa.canonico.visoes[t.id]))).map((t) => ({ ...t, seMoveu: movidos.has(t.id) && !vistos.has(t.id) }));
      const marcas = marcasSismicas({ cena, observadores: olhos, tokens: posicoes })
        .map((m) => ({ x: m.x, y: m.y, inicio: instante - (agora - movidos.get(m.combatenteId)) }));
      setPulsoSismico({ pedido: pedidoVisao, marcas });
    });
    return () => cancelAnimationFrame(quadro);
  }, [cena, previaVisao, pedidoVisao, tokens, vtt.chave?.trilha, vistos, sentidos, vistaDoPiso.observadores]);
  const passosDeRevelar = useMemo(() => {
    if (previaVisao || finalizado || !vistaDoPiso.vistos?.length) return [];
    const nomes = Object.fromEntries(encontro.combatentes.map((c) => [c.id, c.nome]));
    return vistaDoPiso.vistos.map((visto) => prepararRevelar({ chaveVtt: vtt.chave, visto, nomes })).filter(Boolean);
  }, [previaVisao, finalizado, vistaDoPiso.vistos, encontro.combatentes, vtt.chave]);
  useEffect(() => {
    for (const { acao, passo } of passosDeRevelar) {
      if (acao === "aplicar") for (const ordem of acoesDoRevelar(passo)) acoes.despachar(ordem);
    }
  }, [passosDeRevelar, acoes]);
  // Token numa cena apagada volta para a bandeja.
  const { bandeja } = separarTokens({ encontro, chave: vtt.chave, cenaExiste: (id) => id === cena.id || !!loja.ler(id).existe });

  const diagonal = vtt.chave?.movimento?.diagonal;
  // O alcance corpo a corpo de cada lado pela linha da Ficha (Ataque Básico), para o engajamento, o flanco e a desvantagem.
  const linhas = vtt.chave?.movimento?.armas ?? SEM_VINCULOS;
  const escolherVinculo = (campo, valor) => {
    const r = acoes.vtt((chave) => {
      const mapa = { ...chave.movimento[campo] };
      if (valor) mapa[focoEfetivo] = valor;
      else delete mapa[focoEfetivo];
      return { ...chave, movimento: { ...chave.movimento, [campo]: mapa } };
    });
    if (r?.erro) setAvisoMapa(r.erro);
  };
  const armas = escolhido && escolhido.tipo !== TIPO.MARCADOR && !finalizado
    ? ponteDoAtaque.armasCorpo(derivado.derivados[escolhido.id], estadoDoCombatente(escolhido, sessoes), espacos[escolhido.id]) : [];
  const alcancesCorpoM = useMemo(
    () => ponteDoAtaque.alcancesCorpoDoEncontro({ encontro, derivados: derivado.derivados, linhas, sessoes, espacos }),
    [ponteDoAtaque, encontro, derivado.derivados, linhas, sessoes, espacos],
  );
  const nomeDe = (id) => combatenteDe(encontro, id)?.nome ?? id;
  const clienteReacao = sala?.modelo2 && vttLigado(undefined, grupo) ? sala.cliente : null;
  const filaAtual = clienteReacao ? aplicarRespostasDaSala(filaReacoes, sala.retrato.operacoes).fila : filaReacoes;
  const enviarAoDono = (p) => {
    if (!clienteReacao || !p.destinatarios.length || p.estado !== "pendente") return;
    enviarAoControlador(clienteReacao, p).then((n) => { if (!n) setAvisoMapa("Pedido de Reação Não Enviado"); });
  };
  const trocarReacao = (pedido) => setFilaReacoes((f) => filaComPedidoTrocado(f, pedido));
  const enviarReacao = (pedido) => {
    const r = enviarPedidoDeReacao(pedido, { papel: "mestre" });
    if (r.ok) { trocarReacao(r.pedido); enviarAoDono(r.pedido); }
    else setAvisoMapa(r.erro);
  };
  /* O aceite gasta a reação na Ficha do Afty ou no estado da 2.5.2 e abre o golpe medido do ponto de saída. */
  const responderReacao = (pedido, aceitar) => {
    const r = responderPedidoDeReacao(pedido, { aceitar, autor: { papel: "mestre" } });
    if (!r.ok) { setAvisoMapa(r.erro); return; }
    if (r.consumir) {
      const c = combatenteDe(encontro, pedido.atacanteId);
      const d = derivado.derivados[pedido.atacanteId];
      if (!c || !d) { setAvisoMapa("Ficha Indisponível"); return; }
      const arma = ponteDoAtaque.armasCorpo(d, estadoDoCombatente(c, sessoes), espacos[c.id]).find((u) => u.id === linhas[c.id]);
      const linha = d.dano?.entradas?.find((l) => l.id === (arma?.ataque.id ?? "basico") && (!arma || (l.chaveArma ?? null) === arma.chaveArma));
      const alvo = combatenteDe(encontro, pedido.alvoId);
      {
        const gasto = acoes.sessao(pedido.atacanteId, ponteDoAtaque.passoDeConsumirReacao(d, {
          motor: c.motor, rodada: encontro.rodada, linha, alvoId: pedido.alvoId, voceId: c.id, opId: pedido.id,
          alvo: alvo?.motor === MOTOR.AFTY ? { sessao: ponteDoAtaque.estadoDoCombatente(alvo, sessoes) } : null,
        }));
        if (gasto?.ok === false && !gasto.semMudanca) { setAvisoMapa(gasto.erro); return; }
      }
      setAtaqueAberto({ oportunidade: pedido.id, arma: arma?.id ?? "linha:basico", atacanteId: pedido.atacanteId, alvoId: pedido.alvoId, posicaoDoAlvo: pedido.saida ?? null, titulo: pedido.rotulo });
    }
    trocarReacao(r.pedido);
    acoes.despachar({
      tipo: "REGISTRAR", tipoLog: "livre", combatenteId: pedido.atacanteId,
      mensagem: `${pedido.rotulo} ${aceitar ? "Aceito" : "Dispensado"}: ${nomeDe(pedido.atacanteId)} contra ${nomeDe(pedido.alvoId)}.`,
    });
  };
  const encaixar = (ponto, token) => encaixarNaGrade(ponto, token?.lado > 0 ? token.lado : 1, cena);
  const vez = JSON.stringify([encontro.rodada, encontro.ativoId]);
  const contextoMovimento = (id) => {
    const gasto = gastos[id];
    const antecedentes = gasto?.vez === vez ? gasto.passos : [];
    const saldosM = Object.fromEntries(antecedentes.map((p) => [p.tipo, p.saldoM]));
    const usadas = new Set(antecedentes.flatMap((p) => p.acoes));
    return {
      encontro, chave: vtt.chave, cena, espacos, autor: { papel: "mestre" }, alcancesCorpoM,
      controladores: clienteReacao ? Object.fromEntries(encontro.combatentes.map((c) => [c.id, [controladorAtual(sala.retrato, c.id)].filter(Boolean)])) : {},
      sessaoMovente: estadoDoCombatente(combatenteDe(encontro, id), sessoes),
      turno: ativo && id === encontro.ativoId
        ? { saldosM, acoes: ["movimento", "bonus", "comum"].filter((a) => !usadas.has(a)) } : null,
    };
  };
  const reguaDoArrasto = (token, de, para) => {
    const ate = encaixar(para, token);
    const plano = planejarMovimento(contextoMovimento(token.id), { id: token.id, destino: ate, opId: "previa", versaoEsperada: token.versao });
    if (plano.erro) return { de, ate, texto: plano.erro, para: true };
    const metros = plano.custoM ?? plano.metros;
    return Number.isFinite(metros) ? { de, ate, texto: doMapa.grade.textoMetros(metros) } : null;
  };
  const lerCena = (id) => loja.ler(id).cena;
  const atravessar = ({ id, proposta }) => {
    const movimento = { opId: globalThis.crypto.randomUUID(), custoM: 0, autor: { papel: "mestre" }, modo: "livre", em: Date.now() };
    const r = acoes.vtt(passoDaPassagem(id, proposta, { lerCena, papel: "mestre", movimento }));
    if (!r.ok) setAvisoMapa(r.erro);
    else if (proposta.destino.cenaId === cena.id) setPisoVisto(proposta.destino.piso);
  };
  const mover = (entrada) => {
    const contexto = contextoMovimento(entrada.id);
    const de = contexto.chave.tokens[entrada.id];
    // O item Reações decide o que vira pedido (modo, quem já gastou a reação), e a fila da tela guarda o pedido.
    // Os pedidos aparecem na fila (avisos com Enviar e Aceitar). O aviso do mapa fica para quem o item descartou e para o Manual.
    let avisoDasReacoes = null;
    const filtrarReacoes = (plano) => {
      const semReacao = ponteDoAtaque.semReacaoDoEncontro({ encontro, sessoes, derivados: derivado.derivados });
      const p = passoDasReacoes({ chaveVtt: vtt.chave, plano, contexto: { grade: cena.grade, emLuta: ativo, mestres: [], semReacao }, combatenteId: entrada.id });
      if (p?.pedidos?.length) { setFilaReacoes((f) => filaComPedidos(f, p.pedidos)); p.pedidos.forEach(enviarAoDono); }
      const descartes = (p?.descartados ?? []).map((d) => `${nomeDe(d.atacanteId)}: ${d.motivo}`);
      avisoDasReacoes = [...descartes, ...(!p?.pedidos?.length && p?.aviso ? [p.aviso] : [])].join(", ") || null;
      return p?.pedidos ?? [];
    };
    const r = operarMovimentoLocal(acoes, contexto, { ...entrada, andarSemAcoes: true }, null, filtrarReacoes);
    setAvisoMapa(r?.erro ?? r?.aviso ?? avisoDasReacoes);
    if (r?.estado === "escolherAcao") setEscolhaDeMovimento({ entrada, escolha: r.escolha });
    if (r?.estado !== "mover") return;
    if (r.gasto && entrada.id === encontro.ativoId) {
      setGastos((g) => ({
        ...g, [entrada.id]: { vez, passos: [...(g[entrada.id]?.vez === vez ? g[entrada.id].passos : []), { ...r.gasto, opId: entrada.opId }] },
      }));
    }
    setPassagem(null);
    const chaveAtual = naSala ? naSala.fonteVtt.ler() : lerVttDoEncontro(encontro.id).chave;
    const token = chaveAtual?.tokens[entrada.id];
    const proposta = passagemAoEntrar({ cena, de, token, lerCena, modo: modoEfetivoDasPassagens(chaveAtual), papel: "mestre" });
    if (proposta?.modo === MODO.AUTOMATICO) atravessar({ id: entrada.id, proposta });
    else if (proposta) setPassagem({ id: entrada.id, proposta });
  };
  const soltar = (id, ponto, token) => mover({
    id, destino: ponto, versaoEsperada: token.versao, opId: globalThis.crypto.randomUUID(), em: Date.now(),
  });
  const ultimoMovimento = vtt.chave?.trilha?.find((m) => !m.desfeito && m.para.cenaId === cena.id
    && (doMapa.mapas.pisoDaCena(cena, m.para.piso)?.id ?? null) === pisoId);
  const desfazer = () => {
    const r = desfazerMovimentoLocal(acoes, ultimoMovimento.opId);
    if (!r.ok) { setAvisoMapa(r.erro); return; }
    const id = ultimoMovimento.tokenId;
    setGastos((g) => {
      const anterior = g[id];
      if (anterior?.passos.at(-1)?.opId !== ultimoMovimento.opId) return g;
      return { ...g, [id]: { ...anterior, passos: anterior.passos.slice(0, -1) } };
    });
    setPassagem(null);
  };

  const editarCena = (passo) => (notas ? notas.editar(cena, passo, (p) => loja.editar(cena.id, p)) : loja.editar(cena.id, passo));
  const gaveta = useGaveta({
    ligada: !finalizado && !previaVisao, estado, sala: naSala, grupo, cena, pisoId, loja, tokens, espacos, bandeja, noToque,
    selecao: selecaoViva, selecionar, avisar: setAvisoMapa, encaixar, editarCena, aoImportar,
    lugarLivre,
    retratoDe: (c) => {
      const ficha = c.motor === MOTOR.M252 ? c.snapshot : fichaDoCombatente(c, fichas);
      const [daFicha, midia] = [ficha?.portraitUrl ?? null, c.arte?.midia ?? null];
      // Como no mapa: a arte do token vence o retrato da ficha.
      return { url: midia ? null : daFicha, foco: midia ? { x: 50, y: 0 } : ficha?.portraitFocus, midia, livre: Boolean(c.arte?.forma), daFicha };
    },
  });

  const trocarPiso = (id) => { setPassagem(null); setPisoVisto(id); };
  // Outro Piso: na Prévia de Jogador a tela é a do jogador, então nem nome, nem contagem, nem troca de piso.
  const pisosDeCadaUm = previaVisao ? null : pisosDosCombatentes({ encontro, chave: vtt.chave, cena });
  const focar = (id) => {
    selecionar([id]);
    const dele = pisosDeCadaUm?.de[id];
    if (!dele) return;
    if (dele.id !== pisoId) trocarPiso(dele.id);
    setMostrar({ id });
  };

  const alvo = podeSerAlvo(alvoMarcado) ? tokens.find((t) => t.id === alvoMarcado) : null;
  // Quem ataca pelo aviso do alvo: quem está na vez, senão o outro selecionado.
  const atacanteDoAlvo = alvo && [encontro.ativoId, ...selecaoViva].find((id) => id !== alvo.id && podeSerAlvo(id));

  const mesa = {
    encontro, derivado, mundo, acoes, status: encontro.status,
    focoId: focoEfetivo, selecao: selecaoViva, escolhido, armas, linhaAtiva: linhas[focoEfetivo],
    escolherLinha: (id) => escolherVinculo("armas", id),
    focar,
    outroPiso: Object.fromEntries(Object.entries(pisosDeCadaUm?.de ?? {}).filter(([, p]) => p.id !== pisoId).map(([id, p]) => [id, p.nome])),
    parte: parteDaFicha,
    aoMostrarParte: (p) => setParteDaFicha((atual) => (atual === p ? null : atual)),
    alternarSelecao: (id) => setSelecao((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id])),
    selecionarTodos: (sim) => setSelecao(sim ? derivado.ordem.filter((c) => c.tipo !== TIPO.MARCADOR).map((c) => c.id) : []),
    remover: setARemover,
    ligarFicha: aoLigarFicha,
    verLista: () => onVerLista(null),
    reforcos: () => setReforcos(true),
    novaRodada: acoes.novaRodada,
    encerrar: onEncerrar,
    config: onConfig,
    cenasSalvas: () => aoAbrirBiblioteca(selecaoViva),
    // Sem a função, o botão não aparece no trilho (o Finalizado não edita a cena).
    regioes: !finalizado && piso ? () => setEditarRegioes(true) : null,
    macros: finalizado ? null : () => setMacrosAbertas(true),
    ajustarGrade: gaveta.ajustarGrade,
  };
  const contexto = {
    mesa,
    // O Finalizado é só de leitura também para o que grava na cena (plano, seção 2.2).
    ...(finalizado ? { editarCena: () => ({ ok: false, erro: "Encontro Finalizado" }) }
      : naSala && { naSala: true, editarCena }),
    ...notas?.contexto,
    encontros: portaDoPacote,
    conta: naSala?.conta ?? null,
    delegacao: sala?.delegacao ?? null,
    diagonal,
    // A ferramenta de Paredes e Luzes (T-16) lê daqui onde está o token que carrega uma luz.
    tokensDoPiso: tokens,
    previaDeJogador: { visaoCompartilhada: compartilharVisao, visaoNoEscuroEmEscuridaoMagica: permitirVisaoNaMagia,
      sentidos, participantes, sala: salaPrevia },
    aoMarcarArea: (area, { somar = false } = {}) => {
      const passo = passoDaArea({ area, tokens, grade: cena.grade, chaveVtt: vtt.chave, combatenteId: focoEfetivo });
      if (passo?.acao === "aplicar") selecionar(selecaoDaArea(passo.passo.entrada.alvos, { atual: selecaoViva, somar }));
      // Sem alvo não há o que aplicar, e a janela só cobriria a área recém-posta.
      else if (passo?.acao === "previa" && passo.passo.entrada.alvos.length) setAreaPendente({ ...passo, somar });
    },
    // O token do menu ataca (o item Atacar de vtt/menu/item-atacar.js). O alvo inicial é o marcado, senão o outro selecionado.
    ...(!finalizado && { aoAtacar: (id) => setAtaqueAberto({ atacanteId: id, alvoId: [alvo?.id, ...selecaoViva].find((s) => s && s !== id) ?? null }) }),
    // O token sem ficha ganha uma (o item Ligar Ficha de vtt/menu/item-ligar-ficha.js). O diálogo é do EncontroTela, que serve a Lista também.
    ...(aoLigarFicha && { aoLigarFicha }),
    // Formato e Trocar Imagem, de vtt/menu/item-imagem.js. Falta no Finalizado e na Prévia.
    ...(gaveta.imagemDoToken && { imagemDoToken: gaveta.imagemDoToken }),
    // Na Sala, a Régua e a Área dos outros aparecem ao vivo, e as do Mestre só saem com Mostrar à Sala (vtt/ferramentas/transmitir.js).
    ...(naSala?.medidas && { medidas: previaVisao ? null : naSala.medidas, aoMedir: naSala.medidas.medir, mostrarMedida: "escolha" }),
    // O ping é efêmero e, fora da Sala, só deste aparelho.
    aoPing: naSala?.aoPing ? ({ x, y }) => naSala.aoPing({ cenaId: cena.id, piso: pisoId, x, y }) : ({ x, y }) => {
      const agora = performance.now();
      setPings((lista) => [...lista.filter((p) => agora - p.inicio < 3600), { x, y, inicio: agora }]);
    },
  };

  const noPiso = (p) => p.cenaId === cena.id && p.piso === pisoId;
  const pingsDaqui = naSala?.pings ? naSala.pings.filter(noPiso) : pings;

  // Cada item do menu abre o painel Ficha na parte dele, e o toque duplo no token abre do começo.
  const abrirParte = (parte, id, moldura) => { selecionar([id]); setParteDaFicha({ parte }); moldura?.abrirPainel("mesa-ficha"); };
  const abrirFicha = ativo ? (id, moldura) => abrirParte("abrirFicha", id, moldura) : null;
  // O menu diferencia o que ainda não dá (o motivo) do que nunca vale.
  const doMenu = (parte, moldura) => (ativo ? (id) => abrirParte(parte, id, moldura) : MOTIVOS_DO_MENU.ANTES_DA_LUTA);
  const menu = finalizado ? null : (id, fechar, moldura) => (
    <MenuDoToken
      id={id} fechar={fechar} papel="mestre" encontro={encontro} vtt={vtt} acoes={acoes} contexto={contexto}
      aoMarcarAlvo={podeSerAlvo(id) ? () => setAlvoMarcado(alvo?.id === id ? null : id) : null} alvoMarcado={alvo?.id ?? null}
      naVez={encontro.ativoId === id} aoAbrirFicha={doMenu("abrirFicha", moldura)} aoAbrirAcoes={doMenu("acoes", moldura)}
      aoDanoECura={doMenu("danoECura", moldura)} aoCondicoes={doMenu("condicoes", moldura)}
    />
  );

  const acaoPrincipal = ativo ? { rotulo: "Próximo Turno", icone: SkipForward, onClick: acoes.proximoTurno }
    : finalizado ? { rotulo: "Reabrir", icone: RotateCcw, onClick: acoes.reabrir }
      : { rotulo: "Começar", icone: Play, onClick: acoes.comecar, desabilitada: !derivado.validacao.valido };

  return (
    <div className="ec-mapa" style={{ flex: "1 1 0", minHeight: 0, "--vtt-altura": "100%" }}>
      <MapaDoEncontro
        cena={cenaDaTela} pisoId={pisoId} tokens={tokensVisiveis} papel="mestre" lerBloco={naSala?.fonteDeMidia.lerBloco ?? lerBlocoDoAparelho} manifestos={manifestos}
        somenteLeitura={finalizado ? "Encontro Finalizado" : null}
        acaoDoVazio={!finalizado && encontro.combatentes.length === 0
          ? { rotulo: "Adicionar Combatentes", icone: UserPlus, aoAcionar: () => onVerLista(null) } : null}
        visao={previaVisao ? vistaDoPiso.visao ?? { area: { poligono: [], luzes: [] }, memoria: null } : null}
        titulo={encontro.nome} subtitulo={cena.nome && cena.nome !== encontro.nome ? cena.nome : null}
        onVoltar={onVoltar} acaoPrincipal={acaoPrincipal} acoesDaSala={acoesDaSala}
        alvoTokenId={alvo?.id ?? null} vezTokenId={ativo ? encontro.ativoId : null} rodada={ativo ? encontro.rodada : null} vezNome={ativo ? derivado.ativo?.nome ?? null : null}
        selecao={selecaoViva} aoSelecionar={selecionar} ordemDoTeclado={derivado.ordem.map((c) => c.id)}
        aoSoltarToken={finalizado || previaVisao ? null : soltar} encaixar={encaixar} reguaDoArrasto={reguaDoArrasto}
        aoProcurarArquivo={() => aoProcurarArquivo(pisoId)}
        aoLugarDosAvisos={aoLugarDosAvisos}
        controlesDaCena={(ilhas) => (
          <div className="vtt-controles-cena">
            {pisos.length > 1 && (
              <select className="afty-campo" aria-label="Piso" value={pisoId ?? ""} onChange={(e) => trocarPiso(e.target.value)}>
                {pisos.map((p) => <option key={p.id} value={p.id}>{pisosDeCadaUm ? `${p.nome} (${pisosDeCadaUm.contagem[p.id]})` : p.nome}</option>)}
              </select>
            )}
            {!ilhas && (
              <>
                <button type="button" className="afty-botao" onClick={mesa.cenasSalvas}>Cenas Salvas</button>
                {mesa.ajustarGrade && <button type="button" className="afty-botao" onClick={mesa.ajustarGrade}>Ajustar Grade</button>}
                {mesa.regioes && <button type="button" className="afty-botao" onClick={mesa.regioes}>Regiões</button>}
                {mesa.macros && <button type="button" className="afty-botao" onClick={mesa.macros}>Macros</button>}
              </>
            )}
            {participantes.length > 0 && (
              <select className="afty-campo vtt-previa-nome" title={participante?.rotulo} aria-label="Prévia de Jogador" value={previaVisao} onChange={(e) => setPreviaVisao(e.target.value)}>
                <option value="">Visão do Mestre</option>
                {participantes.map((t) => <option value={t.id} key={t.id}>{t.rotulo}</option>)}
              </select>
            )}
            {!finalizado && ultimoMovimento && (ilhas
              ? <button type="button" className="vtt-botao" aria-label="Desfazer Movimento" title="Desfazer Movimento" onClick={desfazer}><Undo2 size={18} aria-hidden="true" /></button>
              : <button type="button" className="afty-botao" onClick={desfazer}>Desfazer Movimento</button>)}
          </div>
        )}
        avisosDaCena={(
          <>
            {/* A Sala sem rede (Onda 7, T-56): o mapa segue usável no aparelho e as ações saem quando a rede volta. */}
            {!avisosNoMapa && sala?.semConexao && !finalizado && <Aviso>Sem Conexão com a Sala</Aviso>}
            {!finalizado && naSala?.avisosDoMapa}
            {!finalizado && <PedidosNoMapa pedidos={derivado.pedidos} encontro={encontro} acoes={acoes} />}
            {avisoMapa && <Aviso onFechar={() => setAvisoMapa(null)}>{avisoMapa}</Aviso>}
            {alvo && !ataqueAberto && (
              <Aviso tom="neutro" icone={Crosshair} onFechar={() => setAlvoMarcado(null)} acao={atacanteDoAlvo && (
                <button type="button" className="afty-botao" title={`Atacar com ${nomeDe(atacanteDoAlvo)}`} onClick={() => setAtaqueAberto({ atacanteId: atacanteDoAlvo, alvoId: alvo.id })}>Atacar</button>
              )}>{`Alvo: ${alvo.nome}`}</Aviso>
            )}
            {vistaDoPiso.aviso && <Aviso>{vistaDoPiso.aviso}</Aviso>}
            {passosDeRevelar.filter((r) => r.acao === "previa").map(({ passo, avisos }) => {
              const id = passo.entrada.alvos[0];
              const texto = `${combatenteDe(encontro, id)?.nome ?? ""} (${avisos.join(", ")})`;
              return <Aviso key={id} acao={<button type="button" className="afty-botao" onClick={() => acoesDoRevelar(passo).forEach(acoes.despachar)}>Revelar</button>}>
                <span className="vtt-previa-nome" title={texto}>{texto}</span>
              </Aviso>;
            })}
            {!finalizado && filaAtual.filter((p) => p.estado === "previa" || p.estado === "pendente").map((p) => (
              <Aviso key={p.id} acao={(
                <>
                  {p.estado === "previa"
                    ? <button type="button" className="afty-botao" onClick={() => enviarReacao(p)}>Enviar</button>
                    : <button type="button" className="afty-botao" onClick={() => responderReacao(p, true)}>Aceitar</button>}
                  <button type="button" className="afty-botao" onClick={() => responderReacao(p, false)}>Dispensar</button>
                </>
              )}>
                {`${p.rotulo}: ${nomeDe(p.atacanteId)} contra ${nomeDe(p.alvoId)}`}
              </Aviso>
            ))}
            {!finalizado && clienteReacao && filaAtual.filter((p) => p.estado === "aceito" && filaReacoes.some((q) => q.id === p.id && q.estado === "pendente")).map((p) => (
              <Aviso key={p.id} acao={<button type="button" className="afty-botao" onClick={() => {
                trocarReacao(p);
                setAtaqueAberto({ oportunidade: p.id, arma: linhas[p.atacanteId] ?? "linha:basico", atacanteId: p.atacanteId,
                  alvoId: p.alvoId, posicaoDoAlvo: p.saida ?? null, titulo: p.rotulo });
              }}>Atacar</button>}>{p.rotulo} · {nomeDe(p.atacanteId)}</Aviso>
            ))}
            {passagem && !finalizado && (
              <Aviso onFechar={() => setPassagem(null)} acao={<button type="button" className="afty-botao" onClick={() => { atravessar(passagem); setPassagem(null); }}>Atravessar</button>}>
                {passagem.proposta.rotulo}
              </Aviso>
            )}
          </>
        )}
        mostrar={mostrar} aoAbrirFicha={previaVisao ? null : abrirFicha} renderMenuDoToken={previaVisao ? null : menu}
        pings={previaVisao ? (pulsoSismico?.pedido === pedidoVisao ? pulsoSismico.marcas : []) : pingsDaqui} contexto={contexto}
        regua={naSala?.regua && noPiso(naSala.regua) ? naSala.regua : null}
        pausa={finalizado ? null : {
          ativa: automacaoPausada(vtt.chave),
          aoAlternar: () => acoes.vtt((chave) => comPausa(chave, !automacaoPausada(chave))),
        }}
        barraDeGrupo={ativo ? (ids) => ids.length > 1 && (
          <GrupoDoEncontro
            ids={ids} escolhido={escolhido} encontro={encontro} derivado={derivado} mundo={mundo} acoes={acoes}
            onLimpar={() => setSelecao([])}
          />
        ) : null}
        gavetaDeBaixo={gaveta.gavetaDeBaixo} naMao={gaveta.naMao} preso={gaveta.preso} mapaRef={gaveta.mapaRef}
      />
      {gaveta.camadas}
      {ataqueAberto && !finalizado && (
        <AtaqueNoMapa
          encontro={encontro} derivados={derivado.derivados} sessoes={sessoes} espacos={espacos} tokens={tokens}
          cena={cena} pisoId={pisoId} chaveVtt={vtt.chave} diagonal={diagonal} alcancesCorpoM={alcancesCorpoM} acoes={acoes}
          atacanteId={ataqueAberto.atacanteId} alvoId={ataqueAberto.alvoId ?? null} posicaoDoAlvo={ataqueAberto.posicaoDoAlvo ?? null}
          turno={turnoEmCursoDe(mundo)} oportunidade={ataqueAberto.oportunidade} arma={ataqueAberto.arma} titulo={ataqueAberto.titulo ?? "Atacar"} onFechar={() => setAtaqueAberto(null)}
        />
      )}
      {macrosAbertas && !finalizado && (
        <Suspense fallback={null}>
          <PainelDeMacros
            encontro={encontro} acoes={acoes} tokens={tokens} grade={{ ...cena.grade, celulaPx: doMapa.geometria.celulaDe(cena) }}
            selecao={selecaoViva} focoId={focoEfetivo} onFechar={() => setMacrosAbertas(false)}
          />
        </Suspense>
      )}
      {editarRegioes && piso && !finalizado && (
        <Suspense fallback={null}><RegioesDoMapa cena={cena} piso={piso} loja={loja} onFechar={() => setEditarRegioes(false)} /></Suspense>
      )}
      {areaPendente && (
        <Dialogo titulo="Alvos do Gabarito" onFechar={() => setAreaPendente(null)} rodape={(
          <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={() => {
            selecionar(selecaoDaArea(areaPendente.passo.entrada.alvos.filter(existe), { atual: selecaoViva, somar: areaPendente.somar }));
            setAreaPendente(null);
          }}>Aplicar</button>
        )}>
          {areaPendente.passo.entrada.alvos.map((id) => <div key={id}>{combatenteDe(encontro, id)?.nome}</div>)}
          {areaPendente.avisos?.map((aviso) => <Aviso key={aviso}>{aviso}</Aviso>)}
        </Dialogo>
      )}
      {escolhaDeMovimento && (
        <Confirmar titulo="Usar Ações para Mover?" rotulo="Mover" onCancelar={() => setEscolhaDeMovimento(null)} onConfirmar={() => {
          const { entrada, escolha } = escolhaDeMovimento;
          setEscolhaDeMovimento(null);
          mover({ ...entrada, usarAcoes: escolha.sugeridas });
        }}>
          {escolhaDeMovimento.escolha.sugeridas.map((a) => ({ movimento: "Movimento", bonus: "Bônus", comum: "Comum" })[a]).join(", ")}
        </Confirmar>
      )}

      {reforcos && (
        <DialogoDeReforcos
          encontro={encontro} inventario={inventario} acoes={acoes}
          iniciativa={iniReforco} onIniciativa={setIniReforco} onFechar={() => setReforcos(false)}
        />
      )}
      {aRemover && (
        <ConfirmarRemocao
          combatente={aRemover}
          onCancelar={() => setARemover(null)}
          onConfirmar={() => { acoes.remover(aRemover.id); setARemover(null); }}
        />
      )}
    </div>
  );
}

/* ---------- a tela ---------- */

/* `sala` (etapa 7b): o Encontro ligado a uma Sala online. `{ fonte, autor, aoExecutar, aoEstado }` vão para o gancho, e
   `aoEstado(estado)` recebe o estado do gancho a cada render, para a ligação da Sala publicar o que mudou. Na 7c a `sala` leva
   também `acoesTopo` (o botão da Sala no cabeçalho), `avisos` (a Sala sem conexão, a escrita que desistiu) e `painel` (a aba Sala
   do Registro). `acoesSala` é o botão Abrir Sala de um Encontro que ainda não tem Sala, montado pelo `App.jsx`. */
/* `trilha` (rework, etapa 1): os links do cabeçalho (rota e lista), no lugar da seta de voltar. A Sala não passa trilha e
   fica com a seta. */
export default function EncontroTela({ encontroId, lista, onVoltar, onDuplicar, onAtualizarBiblioteca = null, namespaceDaBiblioteca = null, sala = null, acoesSala = null, trilha = null }) {
  const base = useEncontro(encontroId, lista, {
    onAtualizarBiblioteca, namespaceDaBiblioteca,
    ...(sala ? { fonte: sala.fonte, autor: sala.autor, aoExecutar: sala.aoExecutar, fonteVtt: sala.fonteVtt ?? null } : {}),
  });
  const [painelMacros, abrirMacros] = useState(false);
  const tratarAliado = sala?.tratarAliado;
  const comAliado = tratarAliado ? {
    ...base,
    acoes: {
      ...base.acoes,
      aceitar: (id) => pedidoComEfeito(base.encontro?.pedidos?.find((p) => p.id === id))
        ? tratarAliado({ tipo: "aceitar", pedido: id }) : base.acoes.aceitar(id),
      desfazer: (alvo, id) => {
        const sessao = estadoDoCombatente(combatenteDe(base.encontro, alvo), base.sessoes);
        return historicoDe(sessao).some((op) => op.id === id && op.entrada?.pedidoAliado)
          ? tratarAliado({ tipo: "desfazer", pedido: id, combatente: alvo }) : base.acoes.desfazer(alvo, id);
      },
    },
  } : base;
  // Encontro com mapa: tirar do Encontro grava a saída do token antes (C-01), e ligar uma ficha cuida do token antes, em qualquer botão.
  const estado = base.vtt?.chave ? {
    ...comAliado,
    acoes: acoesComMapa(comAliado.acoes, base.encontro),
  } : comAliado;
  const aoEstado = sala?.aoEstado;
  useEffect(() => { aoEstado?.(estado); });
  const [config, setConfig] = useState(false);
  const [encerrar, setEncerrar] = useState(false);
  const { encontro, acoes, aviso, limparAviso } = estado;

  /* O mapa é do Mestre com o VTT ligado neste aparelho. Na Sala sem `fonteVtt` (T-31) o VTT vem desligado. */
  const vtt = estado.vtt?.ativo ? estado.vtt : null;
  const soLeitura = !!encontro?.sala?.papel && encontro.sala.papel !== "mestre";
  const mapaDoMestre = !!vtt && !soLeitura && !!encontro;
  const finalizado = encontro?.status === ENCONTRO_STATUS.FINALIZADO;
  /* Ligar Ficha, do menu do token e do painel de quem está sem ficha. A Sala do modelo 1 não troca o tipo de um combatente que já
     está nela (`adicionar_combatente` só muda nome e lado), então ali não aparece. */
  const [ligando, setLigando] = useState(null);
  const aoLigarFicha = encontro && !finalizado && !soLeitura && (!sala || sala.modelo2) ? setLigando : null;
  const marcadorALigar = aoLigarFicha && ligando ? combatenteDe(encontro, ligando) : null;
  const cenaId = mapaDoMestre ? vtt.chave?.cenaAtiva ?? null : null;
  const portaDoPacote = {
    ler: (id) => lista.encontros.find((e) => e.id === id) ?? null,
    lerVtt: (id) => (sala?.fonteVtt && id === encontroId ? sala.fonteVtt.ler() : lerVttDoEncontro(id).chave),
    gravar: (e) => lista.importar(e, { exigirGravacao: true }),
    gravarVtt: (id, chave) => gravarVttDoEncontro(id, () => chave, { grupo: lista.grupo }),
    apagar: lista.remover,
  };
  const { cena, loja, carregando, apagada, aviso: avisoDaCena } = useCenaDoEncontro(cenaId, sala?.lojaDeCenas ?? null);
  const avisoDoMapa = mapaDoMestre ? avisoDaCena ?? (vtt.futura ? "Mapa de Versão Mais Nova" : vtt.ilegivel ? "Mapa Ilegível" : null) : null;
  const [vista, setVista] = useState({ encontro: encontroId, qual: "mapa", foco: null });
  const vistaAtual = vista.encontro === encontroId ? vista : { encontro: encontroId, qual: "mapa", foco: null };
  const [erroDaCena, setErroDaCena] = useState(null);
  const [criando, setCriando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [biblioteca, setBiblioteca] = useState(null);
  const [buscaCena, setBuscaCena] = useState("");
  const [exportados, setExportados] = useState(null);
  const [exportando, setExportando] = useState(false);
  const [revisaoMidia, setRevisaoMidia] = useState(0);
  const arquivoDaMidia = useRef(null);
  const pisoDaMidia = useRef(null);
  // Importar é só no computador, e segue o ponteiro (o `soNoComputador` da moldura).
  const noToque = useCelular("(pointer: coarse)");
  const larguraMedia = useCelular("(max-width: 1399px)");
  // Enquanto a prévia grava, o diálogo não fecha: a cena ficaria salva sem o Abrir Cena.
  const gravandoMapa = useRef(false);
  const aoOcuparImportacao = useCallback((ocupado) => { gravandoMapa.current = ocupado; }, []);
  const fecharImportacao = () => { if (!gravandoMapa.current) setImportando(false); };
  /* O mapa solto, ou escolhido, num Encontro sem cena: não há o que perguntar além da grade. */
  const [aCalibrar, setACalibrar] = useState(null); // { arquivo, ficha, nome }
  const receberMapa = async (arquivos) => {
    const { imagens, mapas } = separarArquivos(arquivos);
    setErroDaCena(null);
    if (mapas.length) { setImportando(mapas); return; }
    if (!imagens.length) { setErroDaCena("Arquivo Não Aceito"); return; }
    try {
      const { inspecionarMapa } = await import("../vtt/importar/imagem");
      const ficha = await inspecionarMapa(imagens[0]);
      if (ficha.ok) setACalibrar({ arquivo: imagens[0], ficha, nome: nomeDoArquivo(imagens[0].name, "Mapa") });
      else setErroDaCena(ficha.aviso ?? "Não Foi Possível Ler o Arquivo");
    } catch { setErroDaCena("Não Foi Possível Ler o Arquivo"); }
  };
  const gravarMapa = async (grade) => {
    const { arquivo, nome } = aCalibrar;
    setACalibrar(null);
    setCriando(true);
    try {
      const { importarImagem } = await import("../vtt/importar/imagem");
      const r = await importarImagem(arquivo, { grade, nome, grupo: lista.grupo });
      if (!r.ok) setErroDaCena(r.aviso ?? "Não Foi Possível Gravar a Imagem");
      else if (!abrirImportada(r.cenaId)) setErroDaCena("Não Foi Possível Abrir o Mapa");
    } catch { setErroDaCena("Não Foi Possível Gravar a Imagem"); } finally { setCriando(false); }
  };
  const verMapa = () => setVista({ encontro: encontroId, qual: "mapa", foco: null });
  const verLista = (foco) => setVista({ encontro: encontroId, qual: "lista", foco });
  const criarCena = async () => {
    setCriando(true);
    setErroDaCena(null);
    try {
      const { lojaDeCenasDoAparelho } = await import("../vtt/cena-loja");
      const { cenaEmBranco } = await import("../vtt/contrato-cena");
      const { CELULA_DE_EXIBICAO } = await import("../vtt/telas/geometria");
      // Sem o tamanho da célula a moldura não desenha a grade, e sem o da cena quem joga não vê nada em volta.
      const r = await lojaDeCenasDoAparelho().criar(cenaEmBranco({ nome: encontro.nome, grupo: lista.grupo, celulaPx: CELULA_DE_EXIBICAO }));
      if (!r.ok) setErroDaCena(r.erro);
      else if (acoes.vtt(passoDoVtt({ tipo: "TROCAR_CENA", cenaId: r.id }))?.ok) verMapa();
    } catch {
      setErroDaCena("Não Foi Possível Criar a Cena");
    } finally {
      setCriando(false);
    }
  };
  const abrirImportada = (cenaId) => {
    const abriu = !!acoes.vtt(passoDoVtt({ tipo: "TROCAR_CENA", cenaId }))?.ok;
    if (abriu) verMapa();
    return abriu;
  };
  const abrirBiblioteca = async (ids = []) => {
    setBuscaCena("");
    setBiblioteca({ ids, carregando: true, entradas: [] });
    try {
      const { lojaDeCenasDoAparelho } = await import("../vtt/cena-loja");
      const lojaLocal = lojaDeCenasDoAparelho();
      const r = await lojaLocal.listar();
      setBiblioteca((aberta) => aberta && { ids, loja: lojaLocal, entradas: r.entradas, erro: r.erro });
    } catch {
      setBiblioteca((aberta) => aberta && { ids, entradas: [], erro: "Não Foi Possível Abrir as Cenas Salvas" });
    }
  };
  const trocarCena = (id, modo) => {
    const r = acoes.vtt(passoDaTrocaDeCena({
      deCenaId: cenaId, cenaId: id, modo, ids: biblioteca.ids, lerCena: sala?.lojaDeCenas?.lerCena ?? biblioteca.loja.lerCena,
    }));
    if (!r.ok) { setErroDaCena(r.erro); return; }
    setBiblioteca(null);
    verMapa();
  };
  const restaurarMidia = async (arquivo) => {
    if (!arquivo) return;
    try {
      const [{ depositoDoAparelho, sha256De }, { inspecionarImagem }] = await Promise.all([
        import("../vtt/midia"), import("../vtt/importar/limites"),
      ]);
      const deposito = depositoDoAparelho();
      const mapas = cena.pisos.find((p) => p.id === pisoDaMidia.current)?.mapas ?? [];
      const faltantes = await deposito.faltando(mapas.map((m) => m.midia));
      const imagem = await inspecionarImagem(arquivo);
      if (!imagem.ok) { setErroDaCena(imagem.aviso ?? "Imagem Inválida"); return; }
      const esperado = await sha256De(await arquivo.arrayBuffer());
      if (!faltantes.includes(esperado)) { setErroDaCena("O Arquivo Não Corresponde à Imagem Ausente"); return; }
      const r = await deposito.guardar(arquivo, { largura: imagem.largura, altura: imagem.altura, nomeOriginal: arquivo.name, esperado });
      if (r.ok) { setErroDaCena(null); setRevisaoMidia((n) => n + 1); }
      else setErroDaCena("Não Foi Possível Gravar a Imagem");
    } catch { setErroDaCena("Não Foi Possível Ler a Imagem"); }
  };
  const exportarCena = async (id) => {
    const lojaLocal = biblioteca.loja;
    setExportando(true);
    try {
      const [{ depositoDoAparelho }, { exportarUvtt }] = await Promise.all([
        import("../vtt/midia"), import("../vtt/exportar/uvtt"),
      ]);
      const gravada = await lojaLocal.flush(id);
      if (gravada?.ok === false) throw new Error(gravada.erro);
      const r = await exportarUvtt(lojaLocal.lerCena(id), { deposito: depositoDoAparelho(), vtt: vtt.chave });
      if (r.ok) { setBiblioteca(null); setExportados(r); }
      else setErroDaCena(r.aviso ?? (r.calibrar ? "Calibre a Grade Antes de Exportar" : "Não Foi Possível Exportar UVTT"));
    } catch { setErroDaCena("Não Foi Possível Exportar UVTT"); }
    finally { setExportando(false); }
  };
  /* O pacote da cena (T-25). A cena que este Encontro usa sai com as outras dele, o Encontro e os tokens. As demais saem
     sozinhas. Sem a imagem neste aparelho o módulo recusa (Imagem Ausente), em vez de gerar um pacote sem ela. */
  const exportarDoPacote = async (id) => {
    const lojaLocal = biblioteca.loja;
    setExportando(true);
    try {
      const [{ depositoDoAparelho }, { exportarPacote }] = await Promise.all([import("../vtt/midia"), import("../vtt/pacote")]);
      const doEncontro = new Set([vtt.chave?.cenaAtiva, ...Object.values(vtt.chave?.tokens ?? {}).map((t) => t.cenaId)].filter(Boolean));
      const comEncontro = doEncontro.has(id);
      const cenas = [];
      for (const cada of comEncontro ? doEncontro : [id]) {
        const gravada = await lojaLocal.flush(cada);
        if (gravada?.ok === false) throw new Error(gravada.erro);
        const lida = sala?.lojaDeCenas?.lerCena(cada) ?? lojaLocal.lerCena(cada);
        if (lida) cenas.push(lida);
      }
      const r = await exportarPacote({
        cenas, encontro: comEncontro ? encontro : null, vtt: comEncontro ? vtt.chave : null, deposito: depositoDoAparelho(),
      });
      if (r.ok) { setBiblioteca(null); setExportados({ titulo: "Exportar Pacote", avisos: [], foraDoArquivo: [], arquivos: [r] }); }
      else setErroDaCena(r.aviso ?? (r.calibrar ? "Calibre a Grade Antes de Exportar" : "Não Foi Possível Exportar o Pacote"));
    } catch { setErroDaCena("Não Foi Possível Exportar o Pacote"); }
    finally { setExportando(false); }
  };
  const semCena = mapaDoMestre && !avisoDoMapa && !carregando && !finalizado && (!cenaId || apagada);
  /* A Sala nova abre no convite. Com gente no Encontro, ou fora da Sala, quem abre é a tela de sempre, e o convite é um botão. */
  const noConvite = semCena && (vistaAtual.qual === "convite"
    || (vistaAtual.qual === "mapa" && !!sala?.fonteVtt && encontro.status === ENCONTRO_STATUS.PLANEJANDO && !encontro.combatentes.length));
  useSemSairDaPagina();
  const arquivoPorCima = useSoltarArquivos(semCena && !noToque, receberMapa);
  let itensDoMapa = [];
  if (mapaDoMestre && !avisoDoMapa && !carregando) {
    if (cena) itensDoMapa = [{ rotulo: "Mapa", icone: IconeDoMapa, onClick: verMapa }];
    else if (!cenaId || apagada) {
      itensDoMapa = [
        ...(finalizado ? [] : [{ rotulo: "Mapa", icone: IconeDoMapa, onClick: () => setVista({ encontro: encontroId, qual: "convite", foco: null }) }]),
        { rotulo: "Criar Cena", icone: Grid3x3, onClick: criarCena, desabilitado: criando || finalizado },
        { rotulo: "Importar Mapa", icone: FileUp, onClick: () => setImportando(true), desabilitado: noToque || finalizado },
      ];
    }
    itensDoMapa.push({ rotulo: "Cenas Salvas", icone: FolderOpen, onClick: () => abrirBiblioteca() });
  }
  const noMapa = !!cena && vistaAtual.qual === "mapa";
  const raiz = useRef(null);
  const areaDoMapa = useAreaDoMapa(raiz, noMapa);
  // Na moldura flutuante do mapa os avisos desta tela moram na camada dele, e não em cima, onde empurrariam o mapa.
  const [lugarDosAvisos, setLugarDosAvisos] = useState(null);

  if (!encontro) {
    return (
      <div className="afty-ficha ec-raiz" data-tela="nao-encontrado">
        <div className="ec-centro">
          <Vazio icone={ScrollText} titulo="Encontro Não Encontrado">
            <button type="button" className="afty-botao" onClick={onVoltar}><ArrowLeft aria-hidden="true" />Voltar aos Encontros</button>
          </Vazio>
        </div>
      </div>
    );
  }

  const avisos = (
    <div className="ec-avisos">
      {lista.semGravar && <Aviso papel="alert">Não Foi Possível Gravar: o que mudar agora se perde ao recarregar</Aviso>}
      {lista.ilegivel && <Aviso papel="alert">A Lista de Encontros está ilegível e ficou só para leitura</Aviso>}
      {aviso && <Aviso onFechar={limparAviso}>{aviso.texto}</Aviso>}
      {avisoDoMapa && <Aviso>{avisoDoMapa}</Aviso>}
      {erroDaCena && <Aviso onFechar={() => setErroDaCena(null)}>{erroDaCena}</Aviso>}
      {sala?.avisos}
      {encontro?.fundamentosSemGravar?.length > 0 && (
        <Aviso>Perda do Fundamento Pendente na Biblioteca: {encontro.fundamentosSemGravar.map((f) => `${f.nome} (${f.motivo})`).join(", ")}</Aviso>
      )}
    </div>
  );

  const abrirConfig = () => setConfig(true);
  const macrosSala = sala?.modelo2 && vttLigado(undefined, lista.grupo) && encontro.status === ENCONTRO_STATUS.ATIVO;
  const botoesDaSala = macrosSala ? <>{sala.acoesTopo}<button type="button" className="afty-botao" onClick={() => abrirMacros(true)}>Macros</button></> : sala?.acoesTopo ?? acoesSala;
  let tela;
  if (mapaDoMestre && (carregando || noMapa)) {
    const espera = <div className="ec-centro" role="status">Carregando</div>;
    tela = carregando ? espera : (
      <Suspense fallback={espera}>
        <TelaDoMapa
          key={cena.id} estado={estado} sala={sala} grupo={lista.grupo} cena={cena} loja={loja} onVoltar={onVoltar} onVerLista={verLista}
          onConfig={abrirConfig} onEncerrar={() => setEncerrar(true)}
          aoAbrirBiblioteca={abrirBiblioteca} revisaoMidia={revisaoMidia} portaDoPacote={portaDoPacote} acoesDaSala={sala?.acoesTopo ?? acoesSala}
          aoImportar={setImportando} aoLigarFicha={aoLigarFicha} noToque={noToque} aoLugarDosAvisos={setLugarDosAvisos} avisosNoMapa={Boolean(lugarDosAvisos)}
          aoProcurarArquivo={(pisoId) => { pisoDaMidia.current = pisoId; arquivoDaMidia.current?.click(); }}
        />
      </Suspense>
    );
  } else if (noConvite) {
    tela = (
      <Suspense fallback={<div className="ec-centro" role="status">Carregando</div>}>
        <ConviteDeMapa
          nome={encontro.nome} trilha={trilha} onVoltar={onVoltar} acoesSala={botoesDaSala} onLista={() => verLista(null)} criando={criando}
          aoReceber={receberMapa} aoAbrir={abrirImportada} onCenaEmBranco={criarCena} lerUso={sala?.lerUso ?? null} revisao={revisaoMidia}
        />
      </Suspense>
    );
  } else if (encontro.status === ENCONTRO_STATUS.ATIVO) {
    tela = <LutaDoMestre estado={estado} onVoltar={onVoltar} onConfig={abrirConfig} onEncerrar={() => setEncerrar(true)} acoesSala={botoesDaSala} painelSala={sala?.painel ?? null} trilha={trilha} focoInicial={vistaAtual.foco} itensDoMapa={itensDoMapa} aoLigarFicha={aoLigarFicha} />;
  } else if (encontro.status === ENCONTRO_STATUS.FINALIZADO) {
    tela = <Finalizado estado={estado} onVoltar={onVoltar} onDuplicar={() => onDuplicar?.(encontro.id)} acoesSala={botoesDaSala} trilha={trilha} itensDoMapa={itensDoMapa} />;
  } else {
    // O Planejamento não muda (não é desta tarefa): os botões do mapa entram pelo lugar dos botões da Sala.
    const topo = itensDoMapa.length ? <>{botoesDaSala}<BotoesDoMapa itens={itensDoMapa} /></> : botoesDaSala;
    tela = <Planejamento estado={estado} onVoltar={onVoltar} onConfig={abrirConfig} acoesSala={topo} trilha={trilha} />;
  }

  return (
    <div ref={raiz} className="afty-ficha ec-raiz" data-status={encontro.status} data-mapa={noMapa ? "" : undefined}
      data-menu-do-site={noMapa || (encontro.status === "ativo" && larguraMedia) ? "icones" : undefined} style={areaDoMapa}>
      {lugarDosAvisos ? createPortal(avisos, lugarDosAvisos) : avisos}
      {tela}
      {arquivoPorCima && <div className="ec-solte" role="status"><strong><FileUp aria-hidden="true" />Solte um Mapa Aqui</strong></div>}
      {aCalibrar && semCena && (
        <Suspense fallback={null}>
          <CalibrarMapa arquivo={aCalibrar.arquivo} ficha={aCalibrar.ficha} nome={aCalibrar.nome} aoContinuar={gravarMapa} onFechar={() => setACalibrar(null)} />
        </Suspense>
      )}
      {macrosSala && painelMacros && <Suspense fallback={null}><PainelDeMacros compacto encontro={encontro} acoes={estado.acoes} onFechar={() => abrirMacros(false)} /></Suspense>}
      {noMapa && (
        <input hidden type="file" ref={arquivoDaMidia} accept="image/png,image/jpeg,image/webp" onChange={(e) => {
          const arquivo = e.target.files[0];
          e.target.value = "";
          restaurarMidia(arquivo);
        }} />
      )}
      {biblioteca && (
        <Dialogo titulo="Cenas Salvas" icone={FolderOpen} largura="36rem" onFechar={() => { if (!exportando) setBiblioteca(null); }}>
          <label className="ec-busca">
            <Search aria-hidden="true" />
            <input aria-label="Buscar Cena" placeholder="Buscar Cena" value={buscaCena} onChange={(e) => setBuscaCena(e.target.value)} />
          </label>
          {biblioteca.carregando && <span role="status">Carregando</span>}
          {biblioteca.erro && <Aviso>{biblioteca.erro}</Aviso>}
          {erroDaCena && <Aviso onFechar={() => setErroDaCena(null)}>{erroDaCena}</Aviso>}
          {!biblioteca.carregando && !biblioteca.erro && !biblioteca.entradas.length && <Vazio titulo="Nenhuma Cena Salva" />}
          <ul className="ec-cenas">
            {biblioteca.entradas.filter((e) => (e.nome || e.id).toLocaleLowerCase().includes(buscaCena.trim().toLocaleLowerCase())).map((e) => {
              const indisponivel = e.futura || e.ilegivel || exportando;
              // O Encontro Finalizado guarda a cena das posições finais: só a exportação continua.
              const semTroca = indisponivel || finalizado;
              return (
                <li key={e.id} className="ec-cena">
                  <strong className="ec-cena-nome" title={e.nome || e.id}>{e.nome || e.id}</strong>
                  {e.id !== cenaId && (cena ? (
                    <>
                      <button type="button" className="afty-botao" disabled={semTroca} onClick={() => trocarCena(e.id, "todos")}>Levar Todos</button>
                      <button type="button" className="afty-botao" disabled={semTroca || !biblioteca.ids.length} onClick={() => trocarCena(e.id, "selecionados")}>Levar Selecionados</button>
                    </>
                  ) : <button type="button" className="afty-botao" disabled={semTroca} onClick={() => { if (abrirImportada(e.id)) setBiblioteca(null); }}>Abrir Cena</button>)}
                  <button type="button" className="afty-botao" disabled={indisponivel || !e.mapas} onClick={() => exportarCena(e.id)}>Exportar UVTT</button>
                  <button type="button" className="afty-botao" disabled={indisponivel} onClick={() => exportarDoPacote(e.id)}>Exportar Pacote</button>
                </li>
              );
            })}
          </ul>
        </Dialogo>
      )}
      {exportados && (
        <Dialogo titulo={exportados.titulo ?? "Exportar UVTT"} onFechar={() => setExportados(null)}>
          {[...exportados.avisos, ...exportados.foraDoArquivo].map((aviso) => <Aviso key={aviso}>{aviso}</Aviso>)}
          {exportados.arquivos.map(({ nome, blob }) => (
            <button key={nome} type="button" className="afty-botao" onClick={() => {
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              link.href = url;
              link.download = nome;
              link.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}>{nome}</button>
          ))}
        </Dialogo>
      )}
      {importando && mapaDoMestre && (
        <Dialogo titulo="Importar Mapa" icone={FileUp} largura="36rem" onFechar={fecharImportacao}>
          <Suspense fallback={<span role="status">Carregando</span>}>
            <PreviaImportacao
              cena={null} contexto={{ grupo: lista.grupo, aoAbrirCena: abrirImportada, encontros: portaDoPacote }}
              arquivosIniciais={Array.isArray(importando) ? importando : null}
              fechar={fecharImportacao} aoOcupar={aoOcuparImportacao}
            />
          </Suspense>
        </Dialogo>
      )}
      {config && <ConfiguracoesDoEncontro encontro={encontro} acoes={acoes} vtt={estado.vtt} onFechar={() => setConfig(false)} />}
      {marcadorALigar?.tipo === TIPO.MARCADOR && (
        <DialogoLigarFicha
          key={ligando} marcador={marcadorALigar} encontro={encontro} inventario={estado.inventario} fichas={estado.fichas} acoes={acoes}
          onFechar={() => setLigando(null)}
        />
      )}
      {encerrar && (
        <Confirmar titulo="Encerrar o Encontro?" rotulo="Encerrar" onCancelar={() => setEncerrar(false)} onConfirmar={() => { setEncerrar(false); acoes.encerrar(); }}>
        </Confirmar>
      )}
    </div>
  );
}


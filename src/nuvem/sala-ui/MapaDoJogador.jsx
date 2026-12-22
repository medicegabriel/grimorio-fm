import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DoorClosed, DoorOpen, Map as IconeDoMapa } from "lucide-react";

import { useCamadaDeVoltar } from "../../celular/camadas";
import { Aviso } from "../../systems/afty/encontros/telas/pecas-encontro";
import { cantoMaisProximo, celulaDoPonto, centroDaCelula, medirPixels, textoMetros } from "../../systems/afty/encontros/vtt/grade";
import MenuDoToken from "../../systems/afty/encontros/vtt/menu/MenuDoToken";
import { celulaDe } from "../../systems/afty/encontros/vtt/telas/geometria";
import MapaDoEncontro from "../../systems/afty/encontros/vtt/telas/MapaDoEncontro";
import "../../systems/afty/encontros/vtt/telas/paineis";
import { AVISOS_DO_PROJETOR, semMestre } from "../sala-projetor";
import { baseDaMidia } from "../sala-recuperacao";
import { faixaDoJogador } from "../sala-telas";
import { tokenDaSessao } from "../sala-encontro";
import { transporteSupabase } from "../sala-lance";
import { cliente as clienteDaNuvem } from "../sala-rede";
import { criarMidiaDaSala, criarVistaDaSala, tokensDaVista, transporteDoMapa } from "../sala-vtt";

/**
 * ============================================================
 * O MAPA DE QUEM JOGA E DE QUEM ASSISTE (VTT, T-32, 2026-12-21)
 * ============================================================
 * Plano 2.8 e 4.9. A cena é montada SÓ do que o banco entregou a esta conta (`criarVistaDaSala`, sala-vtt.js): a área, os
 * elementos já recortados, os tokens da vista e os blocos concedidos. Nenhum corte acontece aqui.
 *
 * ONDE ELE FICA. Por cima da coluna principal da Tela do Jogador, e só dela: a faixa da luta (com o Encerrar Meu Turno), os
 * pedidos de reação e o painel da Sala continuam no lugar. Voltar mostra a Ficha e as listas, e o botão Mapa traz de volta. Sem
 * área em nenhum piso, ou com o mapa desligado no servidor, a tela é a de sempre (a Visão Compacta).
 *
 * MOVER. O token só anda se o banco mandou a versão dele, que é o que ele faz para quem controla. O movimento sai com ela, e o
 * que outra pessoa moveu antes volta como aviso, com o token no lugar do servidor.
 * ============================================================
 */

const SEM_DELEGACAO = Object.freeze({ marcas: {}, menu: null, aviso: null });
const semOuvir = () => () => {};
const lerSemDelegacao = () => SEM_DELEGACAO;
const SEM_VISTA = Object.freeze({ pronto: false, ligado: null, tokens: [], areas: {}, blocos: {}, pedido: null, aviso: null, pings: [], saindo: null });
const lerSemVista = () => SEM_VISTA;
const EDICAO_FORA = Object.freeze({ ok: false, erro: "Indisponível na Sala" });
const semEdicao = () => EDICAO_FORA;

/* A vista nasce no efeito e morre com a tela, com a conta e com o papel. */
function useVistaDaSala({ cliente, retrato, conta, papel, delegacao }) {
  const [vista, setVista] = useState(null);
  const loja = useRef(delegacao);
  useLayoutEffect(() => { loja.current = delegacao; });
  useEffect(() => {
    const { rpc } = transporteSupabase();
    const { salaId } = cliente;
    const v = criarVistaDaSala({
      salaId, conta, papel, epocaVista: () => Number(cliente.ler().membros?.[conta]?.epoca_vista) || 0,
      transporte: transporteDoMapa({ cliente: clienteDaNuvem, rpc }),
      midia: criarMidiaDaSala({ salaId, rpc, base: baseDaMidia(), token: tokenDaSessao }),
      comControle: (id, fn) => (loja.current ? loja.current.comControle(id, fn) : fn()),
    });
    setVista(v);
    return () => { v.desligar(); setVista(null); };
  }, [cliente, conta, papel]);
  const epoca = retrato.membros?.[conta]?.epoca_vista;
  useEffect(() => { vista?.conferirEpoca(); }, [vista, epoca]);
  // Remover alguém troca o tópico de todos: quem fica passa para o novo já, sem esperar a próxima releitura (T-68).
  const naSala = Object.values(retrato.membros ?? {}).filter((m) => !m.removido_em).length;
  useEffect(() => { vista?.reler().catch(() => {}); }, [vista, naSala]);
  return vista;
}

/* O lugar da coluna principal na janela. A página fica parada enquanto o mapa está aberto. */
function useLugar(aberto) {
  const [lugar, setLugar] = useState(null);
  useLayoutEffect(() => {
    if (!aberto) return undefined;
    const principal = document.querySelector(".sl-jogador .sl-principal");
    const raiz = document.documentElement;
    const [antes, rolagem] = [raiz.style.overflow, window.scrollY];
    raiz.style.overflow = "hidden";
    window.scrollTo(0, 0);
    const medir = () => {
      const r = principal?.getBoundingClientRect();
      setLugar(r ? { top: Math.max(0, Math.round(r.top)), left: Math.round(r.left), width: Math.round(r.width) } : { top: 0, left: 0, width: window.innerWidth });
    };
    medir();
    const observador = new ResizeObserver(medir);
    for (const el of [principal, ...(principal?.closest(".sl-jogador")?.children ?? [])]) if (el) observador.observe(el);
    window.addEventListener("resize", medir);
    return () => {
      observador.disconnect();
      window.removeEventListener("resize", medir);
      raiz.style.overflow = antes;
      window.scrollTo(0, rolagem);
    };
  }, [aberto]);
  return lugar;
}

/** A cor de cada lado em `#rrggbb` (o desenhista não entende `var()`), igual à do mapa do Mestre. */
function coresDosLados(elemento) {
  const estilo = getComputedStyle(elemento);
  const c = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const hex = (variavel) => {
    const valor = estilo.getPropertyValue(variavel).trim();
    if (!valor) return null;
    c.fillStyle = valor;
    c.clearRect(0, 0, 1, 1);
    c.fillRect(0, 0, 1, 1);
    return `#${[...c.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  };
  return { jogador: hex("--afty-destaque"), aliado: hex("--afty-pe"), inimigo: hex("--afty-pv") };
}

/** Os retratos concedidos, por SHA-256, só na memória. O que o banco não deixa mais ler fica com a inicial. */
function useRetratos(vista, tokens) {
  const [imagens, setImagens] = useState({});
  const pedidos = useRef(new Set());
  const shas = JSON.stringify([...new Set(tokens.map((t) => t.retrato).filter(Boolean))]);
  useEffect(() => {
    for (const sha of vista ? JSON.parse(shas) : []) {
      if (pedidos.current.has(sha)) continue;
      pedidos.current.add(sha);
      vista.baixarRetrato(sha).then((blob) => blob && createImageBitmap(blob))
        .then((img) => img && setImagens((m) => ({ ...m, [sha]: img })))
        .catch(() => pedidos.current.delete(sha));
    }
  }, [vista, shas]);
  return imagens;
}

const gradeDe = (cena) => ({ ...cena.grade, celulaPx: celulaDe(cena) });

/** O centro da célula no lado ímpar, o cruzamento no lado par (DR-10), como no mapa do Mestre. */
function encaixarNaCena(ponto, token, cena) {
  if (cena.grade?.tipo && cena.grade.tipo !== "quadrada") return ponto;
  const grade = gradeDe(cena);
  if ((token?.lado ?? 1) % 2 === 0) return cantoMaisProximo(ponto.x, ponto.y, grade) ?? ponto;
  const q = celulaDoPonto(ponto.x, ponto.y, grade);
  return q ? centroDaCelula(q.c, q.l, grade) : ponto;
}

const distanciaAoSegmento = (p, [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - ax - t * dx, p.y - ay - t * dy);
};

const lerSemNotas = () => null;

const mesmasMarcas = (marcas) => marcas;

export default function MapaDoJogador({ cliente, retrato, marcar = mesmasMarcas, delegacao = null, notas = null }) {
  const { conta, papel } = retrato.eu;
  const vista = useVistaDaSala({ cliente, retrato, conta, papel, delegacao });
  const estado = useSyncExternalStore(vista?.ouvir ?? semOuvir, vista?.ler ?? lerSemVista);
  const daDelegacao = useSyncExternalStore(delegacao?.ouvir ?? semOuvir, delegacao?.ler ?? lerSemDelegacao);
  useSyncExternalStore(notas?.ouvir ?? semOuvir, notas?.ler ?? lerSemNotas);
  const [aberto, setAberto] = useState(true);
  const [escolhido, setEscolhido] = useState(null);
  const [selecao, setSelecao] = useState([]);
  const [pedido, setPedido] = useState(null); // o que ESTA tela pediu, para o Recusado não voltar a cada recarga
  const [cores, setCores] = useState({});
  const aoMontar = useCallback((elemento) => { if (elemento) setCores(coresDosLados(elemento)); }, []);

  const resumos = retrato.resumos ?? {};
  const menuDaDelegacao = daDelegacao.menu;
  const controla = useCallback((id) => papel === "jogador"
    && (retrato.resumos?.[id]?.dono === conta || !!menuDaDelegacao?.escopoMeu?.(id)), [papel, conta, retrato.resumos, menuDaDelegacao]);

  /* O piso à mostra: o escolhido, senão o de um token que controlo, senão o primeiro com área. */
  const pisos = useMemo(() => Object.keys(estado.areas).sort().map((k) => {
    const [cenaId, piso] = JSON.parse(k);
    const doLugar = estado.tokens.filter((t) => t.cenaId === cenaId && t.piso === piso);
    const meus = doLugar.filter((t) => controla(t.id)).map((t) => t.nome);
    const nome = estado.areas[k].elementos?.cabecalho?.nome || "Cena";
    // Quem assiste não controla ninguém, e dois pisos da mesma cena só se distinguem pelos personagens que estão neles.
    const quem = meus.length ? meus : doLugar.filter((t) => retrato.resumos?.[t.id]?.tipo === "personagem").map((t) => t.nome);
    return { chave: k, cenaId, piso, meus, rotulo: quem.length ? `${nome}: ${quem.join(", ")}` : nome };
  }), [estado.areas, estado.tokens, controla, retrato.resumos]);
  const atual = pisos.find((p) => p.chave === escolhido) ?? pisos.find((p) => p.meus.length) ?? pisos[0] ?? null;
  const doPiso = atual && vista && estado.ligado !== false ? vista.vistaDoPiso(atual.cenaId, atual.piso) : null;
  const cenaDaVista = doPiso?.cena ?? null;
  const cena = cenaDaVista && notas ? notas.cenaCom(cenaDaVista) : cenaDaVista;
  const visivel = !!cena && aberto;
  // Quem tinha o mapa e ficou sem área (o delegado que perde a delegação) precisa saber por quê (T-61).
  const [teveCena, setTeveCena] = useState(false);
  if (cena && !teveCena) setTeveCena(true);

  const lugar = useLugar(visivel);
  const retratos = useRetratos(vista, estado.tokens);
  useCamadaDeVoltar(visivel, () => setAberto(false));

  const faixa = faixaDoJogador(retrato);
  const tokens = useMemo(() => {
    if (!atual) return [];
    const lista = tokensDaVista(estado.tokens, {
      cenaId: atual.cenaId, piso: atual.piso, retratos, cores,
      lados: Object.fromEntries(Object.values(retrato.resumos ?? {}).map((r) => [r.combatente, r.lado])),
      personagens: Object.fromEntries(Object.values(retrato.resumos ?? {}).map((r) => [r.combatente, r.tipo === "personagem"])),
    });
    const marcas = marcar(daDelegacao.marcas);
    return lista.map((t) => {
      const marca = marcas[t.id];
      const nome = marca ? `${t.nome} (${marca.intervencao ? "Intervenção" : marca.rotulo})` : t.nome;
      return estado.saindo?.id === t.id ? { ...t, nome, x: estado.saindo.x, y: estado.saindo.y } : { ...t, nome };
    });
  }, [atual, estado.tokens, estado.saindo, retratos, cores, retrato.resumos, daDelegacao.marcas, marcar]);

  if (!vista) return null;
  if (!cena) {
    if (!teveCena || !semMestre(retrato)) return null;
    return (
      <div className="afty-ficha ec-raiz" style={{ position: "fixed", left: 16, bottom: 16, zIndex: 41, minHeight: 0, background: "none" }}>
        <Aviso>{AVISOS_DO_PROJETOR.SEM_MESTRE}</Aviso>
      </div>
    );
  }
  if (!aberto) {
    return (
      <div className="afty-ficha ec-raiz" style={{ position: "fixed", left: 16, bottom: 16, zIndex: 41, minHeight: 0, background: "none" }}>
        <button type="button" className="afty-botao" data-afty-tom="destaque" onClick={() => setAberto(true)}><IconeDoMapa aria-hidden="true" />Mapa</button>
      </div>
    );
  }

  const podeMover = (t) => t.versao !== null && controla(t.id) && !estado.saindo && !daDelegacao.marcas[t.id]?.intervencao;
  const medir = (de, ate) => medirPixels([[de.x, de.y], [ate.x, ate.y]], gradeDe(cena), { diagonal: "chebyshev" });
  const soltar = async (id, ponto, token) => {
    if (ponto.x === token.x && ponto.y === token.y) return;
    const r = await vista.mover(token, ponto, { custoM: medir(token, ponto)?.custoM ?? null });
    if (r.ok) setPedido(r.resultado?.pedido === true);
  };
  const mostrar = (ponto) => {
    const ping = { cenaId: atual.cenaId, piso: atual.piso, x: ponto.x, y: ponto.y };
    vista.receberEvento("ping", { dados: ping });
    vista.ping(ping);
  };
  const meus = tokens.filter((t) => controla(t.id));
  const celula = celulaDe(cena);
  const portas = papel !== "jogador" ? [] : cena.pisos[0].portas.filter((p) => p.estado !== "trancada")
    .map((p) => ({ ...p, por: meus.find((t) => distanciaAoSegmento(t, p.a, p.b) <= celula)?.id ?? null })).filter((p) => p.por);

  const menu = (id, fechar) => {
    const t = tokens.find((x) => x.id === id);
    if (!t) return null;
    /* O menu grava pela chave do VTT. Aqui só a elevação do próprio token vai ao banco, e o resto não aparece para quem joga. */
    const acoes = {
      vtt: (passo) => {
        const antes = { cenaId: t.cenaId ?? atual.cenaId, piso: atual.piso, x: t.x, y: t.y, elevacao: t.elevacao, versao: t.versao };
        const depois = passo({ tokens: { [id]: antes }, trilha: [], removidos: {} }, {})?.tokens?.[id];
        if (!depois || depois.elevacao === antes.elevacao || !podeMover(t)) return { ok: false, erro: "Indisponível" };
        vista.mover(t, { x: t.x, y: t.y }, { elevacao: depois.elevacao }).then((r) => { if (r.ok) setPedido(r.resultado?.pedido === true); });
        return { ok: true, mudou: true };
      },
      despachar: () => EDICAO_FORA,
    };
    return (
      <MenuDoToken
        id={id} fechar={fechar} papel={papel} ehDono={resumos[id]?.dono === conta} naVez={faixa.vezId === id} acoes={acoes}
        encontro={{ combatentes: [{ id, nome: t.nome, tipo: resumos[id]?.tipo ?? "criatura", visao: resumos[id]?.visao ?? null }] }}
        vtt={{ tokens: { [id]: { elevacao: t.elevacao, escondido: false } } }} contexto={{ delegacao: menuDaDelegacao }}
      />
    );
  };

  const avisoDoPedido = !pedido || !estado.pedido ? null
    : { pendente: "Movimento Aguardando Aprovação", recusado: "Movimento Recusado", desatualizado: "Pedido Desatualizado" }[estado.pedido.estado] ?? null;

  return (
    <div
      ref={aoMontar} className="afty-ficha ec-raiz ec-mapa"
      style={{ position: "fixed", ...lugar, bottom: 0, zIndex: 30, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", "--vtt-altura": "100%" }}
    >
      <MapaDoEncontro
        cena={cena} pisoId={cena.pisos[0].id} tokens={tokens} papel={papel} conta={conta} naSala lerBloco={vista.lerBloco} manifestos={vista.manifestos}
        visao={doPiso.visao} titulo={retrato.sala?.nome ?? cena.nome} subtitulo={cena.nome || null} onVoltar={() => setAberto(false)}
        vezTokenId={faixa.ativa ? faixa.vezId : null} rodada={faixa.ativa ? faixa.rodada : null} vezNome={faixa.ativa ? resumos[faixa.vezId]?.nome ?? null : null}
        selecao={selecao.filter((id) => tokens.some((t) => t.id === id))} aoSelecionar={setSelecao} ordemDoTeclado={faixa.ordem.map((c) => c.id)}
        podeMover={podeMover} aoSoltarToken={papel === "jogador" ? soltar : null} encaixar={(p, t) => encaixarNaCena(p, t, cena)}
        reguaDoArrasto={(t, de, para) => {
          const ate = encaixarNaCena(para, t, cena);
          const metros = medir(de, ate)?.custoM;
          return Number.isFinite(metros) ? { de, ate, texto: textoMetros(metros) } : null;
        }}
        renderMenuDoToken={menu} pings={estado.pings.filter((p) => p.cenaId === atual.cenaId && p.piso === atual.piso)}
        contexto={{ naSala: true, conta, editarCena: notas ? (passo) => notas.editar(cenaDaVista, passo) : semEdicao, aoPing: mostrar, delegacao: menuDaDelegacao, ...notas?.contexto }}
        controlesDaCena={pisos.length > 1 || portas.length ? (
          <div className="vtt-controles-cena">
            {pisos.length > 1 && (
              <select className="afty-campo" aria-label="Piso" value={atual.chave} onChange={(e) => setEscolhido(e.target.value)}>
                {pisos.map((p) => <option key={p.chave} value={p.chave}>{p.rotulo}</option>)}
              </select>
            )}
            {portas.map((p) => {
              const aberta = p.estado === "aberta";
              const Icone = aberta ? DoorClosed : DoorOpen;
              return (
                <button key={p.id} type="button" className="afty-botao" onClick={() => vista.abrirPorta(p.id, p.por, { ...atual, aberta: !aberta })}>
                  <Icone aria-hidden="true" />{aberta ? "Fechar Porta" : "Abrir Porta"}
                </button>
              );
            })}
          </div>
        ) : null}
        avisosDaCena={(
          <>
            {semMestre(retrato) && <Aviso>{AVISOS_DO_PROJETOR.SEM_MESTRE}</Aviso>}
            {estado.aviso && <Aviso onFechar={vista.limparAviso}>{estado.aviso}</Aviso>}
            {daDelegacao.aviso && <Aviso onFechar={delegacao.limparAviso}>{daDelegacao.aviso}</Aviso>}
            {avisoDoPedido && <Aviso onFechar={() => setPedido(null)}>{avisoDoPedido}</Aviso>}
          </>
        )}
      />
    </div>
  );
}

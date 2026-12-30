import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Crosshair, DoorClosed, DoorOpen, Map as IconeDoMapa } from "lucide-react";

import { useCamadaDeVoltar } from "../../celular/camadas";
import { Aviso, BarraCurta, Confirmar } from "../../systems/afty/encontros/telas/pecas-encontro";
import { inventarioDoGrupo } from "../../systems/afty/encontros/listas";
import { cantoMaisProximo, celulaDoPonto, centroDaCelula, medirPixels, textoMetros } from "../../systems/afty/encontros/vtt/grade";
import { DIAGONAL } from "../../systems/afty/encontros/vtt/contrato-chave";
import { bloqueioNoPiso } from "../../systems/afty/encontros/vtt/paredes";
import MenuDoToken from "../../systems/afty/encontros/vtt/menu/MenuDoToken";
import { contextoDoMenu, montarMenu } from "../../systems/afty/encontros/vtt/menu/menu-do-token";
import { celulaDe } from "../../systems/afty/encontros/vtt/telas/geometria";
import { nomesDasPortas, portasAoAlcance } from "../../systems/afty/encontros/vtt/telas/lugar-das-portas";
import MapaDoEncontro from "../../systems/afty/encontros/vtt/telas/MapaDoEncontro";
import "../../systems/afty/encontros/vtt/telas/paineis";
import { lerMoldura } from "../../systems/afty/encontros/vtt/telas/preferencia";
import { AVISOS_DO_PROJETOR, semMestre } from "../sala-projetor";
import { AVISO_DA_VISAO_PARADA, vigiarVisao } from "../sala-visao";
import {
  alvosNoMapa, atacantesNoMapa, criarLeitorDoPersonagem, MOTIVOS_DO_ATAQUE, planejarPassoDoJogador, regrasDoPasso, somarGasto,
  vezDaFaixa,
} from "../sala-ataque";
import { baseDaMidia } from "../sala-recuperacao";
import { criarMedidasDaSala } from "../sala-medidas";
import { faixaDoJogador, meusNumeros, nomesDosMembros, pedidosDoJogador } from "../sala-telas";
import { tokenDaSessao } from "../sala-encontro";
import { transporteSupabase } from "../sala-lance";
import { cliente as clienteDaNuvem } from "../sala-rede";
import { criarMidiaDaSala, criarVistaDaSala, olharDasPortas, tokensDaVista, transporteDoMapa } from "../sala-vtt";
import AtaqueDoJogador from "./AtaqueDoJogador";
import { depoisDaCamada } from "./usar-barra-no-mapa";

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
 * NA MOLDURA FLUTUANTE (revisão visual, etapa 14A, 2026-12-24), fora do celular, ele cobre a página inteira. A faixa vira a barra de
 * cima do mapa, e os avisos, as reações e o painel da Sala se desenham por cima dele, nos lugares de `barra` (usar-barra-no-mapa.js).
 *
 * MOVER. O token só anda se o banco mandou a versão dele, que é o que ele faz para quem controla. O movimento sai com ela, e o
 * que outra pessoa moveu antes volta como aviso, com o token no lugar do servidor. Com as regras da mesa na vista
 * (`regrasDeMovimento`, A35), o custo segue a Diagonal e o Limitar ao Deslocamento vale na vez, como no mapa do Mestre.
 *
 * ATACAR (A0, 2026-12-22). O menu do alvo abre o ataque do próprio personagem (AtaqueDoJogador.jsx), que rola na sessão dele e
 * manda o pedido de Dano. O que dá para escolher é só o que o painel da Sala já deixa pedir.
 * ============================================================
 */

const SEM_DELEGACAO = Object.freeze({ marcas: {}, menu: null, aviso: null });
const semOuvir = () => () => {};
const lerSemDelegacao = () => SEM_DELEGACAO;
const SEM_VISTA = Object.freeze({ pronto: false, ligado: null, tokens: [], areas: {}, blocos: {}, pedido: null, aviso: null, pings: [], saindo: null });
const lerSemVista = () => SEM_VISTA;
const PAGINA_INTEIRA = Object.freeze({ inset: 0 });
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
    const transporte = transporteDoMapa({ cliente: clienteDaNuvem, rpc });
    const v = criarVistaDaSala({
      salaId, conta, papel, epocaVista: () => Number(cliente.ler().membros?.[conta]?.epoca_vista) || 0,
      transporte,
      midia: criarMidiaDaSala({ salaId, rpc, base: baseDaMidia(), token: tokenDaSessao }),
      comControle: (id, fn) => (loja.current ? loja.current.comControle(id, fn) : fn()),
      medidas: criarMedidasDaSala({
        salaId, conta, mestre: false, abrir: transporte.abrirMedida, membros: () => cliente.ler().membros, online: () => cliente.ler().online,
        nomeDe: (c) => nomesDosMembros(cliente.ler())[c] ?? "Participante",
      }),
    });
    setVista(v);
    return () => { v.desligar(); setVista(null); };
  }, [cliente, conta, papel]);
  const epoca = retrato.membros?.[conta]?.epoca_vista;
  useEffect(() => { vista?.conferirEpoca(); }, [vista, epoca]);
  // Remover alguém troca o tópico de todos: quem fica passa para o novo já, sem esperar a próxima releitura (T-68).
  // Quem vira ou deixa de ser Mestre troca o da medida ao vivo.
  const naSala = Object.values(retrato.membros ?? {}).filter((m) => !m.removido_em).map((m) => `${m.conta}${m.papel === "mestre" ? "!" : ""}`).sort().join();
  useEffect(() => { vista?.reler().catch(() => {}); }, [vista, naSala]);
  return vista;
}

/* Se o cálculo da visão parou com um Mestre na Sala. Só pergunta com o mapa em uso e a página à vista. */
function useVisaoParada(salaId, ativo) {
  const [parada, setParada] = useState(false);
  const [aVista, setAVista] = useState(() => document.visibilityState === "visible");
  const ultima = useRef(false);
  useEffect(() => {
    const f = () => setAVista(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  useEffect(() => {
    if (!ativo) ultima.current = false;
    if (!ativo || !aVista) return undefined;
    return vigiarVisao({
      rpc: transporteSupabase().rpc, salaId, parada: ultima.current,
      aoMudar: (v) => { ultima.current = v; setParada(v); },
    });
  }, [salaId, ativo, aVista]);
  if (!ativo && parada) setParada(false);
  return ativo && parada;
}

/* O lugar da coluna principal na janela, ou a página inteira. A página fica parada enquanto o mapa está aberto. */
function useLugar(aberto, inteira) {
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
  return inteira ? PAGINA_INTEIRA : lugar;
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

const lerSemNotas = () => null;

/* O PV e o PE no canto do mapa. Quem escolhe de quem são é `meusNumeros` (sala-telas.js), e aqui nada mais se lê da Sala. */
const Numeros = ({ numeros: { nome, pv, pe, comNome } }) => (
  <>
    <strong className={comNome ? undefined : "vtt-so-leitor"} title={comNome ? nome : undefined}>{nome}</strong>
    {pv.faixa
      ? <><BarraCurta tipo="pv" rotulo="PV" atual={Math.round(pv.fracao * 100)} max={100} semNumero /><span className="sl-faixa-vida">{pv.rotulo}</span></>
      : <BarraCurta tipo="pv" rotulo="PV" atual={pv.atual} max={pv.max} temp={pv.temp} />}
    {pe && <BarraCurta tipo="pe" rotulo="PE" atual={pe.atual} max={pe.max} temp={pe.temp} />}
  </>
);

const NOME_DA_ACAO = { movimento: "Movimento", bonus: "Bônus", comum: "Comum" };
const ESTADO_DO_PEDIDO = { pendente: "Aguardando Resposta", aceito: "Aceito", recusado: "Recusado" };

const mesmasMarcas = (marcas) => marcas;

export default function MapaDoJogador({ cliente, retrato, marcar = mesmasMarcas, delegacao = null, notas = null, barra }) {
  const { conta, papel } = retrato.eu;
  const vista = useVistaDaSala({ cliente, retrato, conta, papel, delegacao });
  const estado = useSyncExternalStore(vista?.ouvir ?? semOuvir, vista?.ler ?? lerSemVista);
  const daDelegacao = useSyncExternalStore(delegacao?.ouvir ?? semOuvir, delegacao?.ler ?? lerSemDelegacao);
  useSyncExternalStore(notas?.ouvir ?? semOuvir, notas?.ler ?? lerSemNotas);
  const { mapaAberto: aberto, setMapaAberto: setAberto } = barra;
  const [moldura, setMoldura] = useState(lerMoldura);
  const [escolhido, setEscolhido] = useState(null);
  const [selecao, setSelecao] = useState([]);
  const [pedido, setPedido] = useState(null); // o que ESTA tela pediu, para o Recusado não voltar a cada recarga
  const [ataque, setAtaque] = useState(null); // { alvoId, vez }: a janela do ataque, que fecha quando a vez passa
  const [alvoMarcado, setAlvoMarcado] = useState(null);
  const [rolado, setRolado] = useState(null); // o ataque rolado, com o pedido pronto, até ser enviado
  const [enviado, setEnviado] = useState(null);
  const [gastos, setGastos] = useState({}); // por token, o que já andou nesta vez (como na tela do Mestre)
  const [escolhaDoPasso, setEscolhaDoPasso] = useState(null);
  const [avisoDoPasso, setAvisoDoPasso] = useState(null);
  const [lerPersonagemDe] = useState(criarLeitorDoPersonagem);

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
  const mestreFora = semMestre(retrato);
  const visaoParada = useVisaoParada(cliente.salaId, !!vista && teveCena && !mestreFora && retrato.fase === "pronta" && estado.ligado !== false);
  const avisoDaVisao = (mestreFora && AVISOS_DO_PROJETOR.SEM_MESTRE) || (visaoParada && AVISO_DA_VISAO_PARADA) || null;

  const lugar = useLugar(visivel, moldura === "flutuante");
  const retratos = useRetratos(vista, estado.tokens);
  useCamadaDeVoltar(visivel, () => setAberto(false));

  const faixa = faixaDoJogador(retrato);
  const tokens = useMemo(() => {
    if (!atual) return [];
    const lista = tokensDaVista(estado.tokens, {
      cenaId: atual.cenaId, piso: atual.piso, retratos,
      lados: Object.fromEntries(Object.values(retrato.resumos ?? {}).map((r) => [r.combatente, r.lado])),
      personagens: Object.fromEntries(Object.values(retrato.resumos ?? {}).map((r) => [r.combatente, r.tipo === "personagem"])),
    });
    const marcas = marcar(daDelegacao.marcas);
    return lista.map((t) => {
      const marca = marcas[t.id];
      const nome = marca ? `${t.nome} (${marca.intervencao ? "Intervenção" : marca.rotulo})` : t.nome;
      const meu = { ...t, nome, proprio: controla(t.id) };
      return estado.saindo?.id === t.id ? { ...meu, x: estado.saindo.x, y: estado.saindo.y } : meu;
    });
  }, [atual, estado.tokens, estado.saindo, retratos, retrato.resumos, daDelegacao.marcas, marcar, controla]);

  /* As fichas desta conta que moram neste aparelho: só a sessão delas sobe pelo espelho. */
  const grupo = retrato.sala?.grupo;
  const idsDasFichas = JSON.stringify(Object.entries(retrato.fichas ?? {}).map(([id, f]) => [id, f?.ficha?.dados?.id ?? null]));
  const doAparelho = useMemo(() => {
    const locais = new Set(inventarioDoGrupo(grupo).fichas.map((x) => String(x.ficha.id)));
    return new Set(JSON.parse(idsDasFichas).filter(([, ficha]) => ficha !== null && locais.has(String(ficha))).map(([id]) => id));
  }, [grupo, idsDasFichas]);

  if (!vista) return null;
  if (!cena) {
    if (!teveCena || !avisoDaVisao) return null;
    return (
      <div className="afty-ficha ec-raiz" style={{ position: "fixed", left: 16, bottom: 16, zIndex: 41, minHeight: 0, background: "none" }}>
        <Aviso>{avisoDaVisao}</Aviso>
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
  const lerPersonagem = (id) => {
    const meu = resumos[id]?.dono === conta;
    return lerPersonagemDe(retrato, id, { noAparelho: meu && doAparelho.has(id) });
  };
  const regras = regrasDoPasso(doPiso.regrasDeMovimento);
  const diagonal = regras?.diagonal ?? DIAGONAL.CHEBYSHEV;
  // O pedido de movimento que o Mestre recusou devolve o que tinha gasto.
  const devolvido = ["recusado", "desatualizado"].includes(estado.pedido?.estado) ? estado.pedido.combatente : null;
  const gastoDe = (id) => (devolvido === id && gastos[id]?.passos.at(-1)?.pedido ? { ...gastos[id], passos: gastos[id].passos.slice(0, -1) } : gastos[id]);
  const planejar = (token, ponto, usarAcoes) => planejarPassoDoJogador({
    regras, cena, tokens, token, ponto, espaco: regras ? lerPersonagem(token.id)?.espaco : null, faixa, gasto: gastoDe(token.id), usarAcoes,
  });
  const medir = (de, ate) => medirPixels([[de.x, de.y], [ate.x, ate.y]], gradeDe(cena), { diagonal });
  const custoDe = (plano, de, ate) => (plano ? plano.custoM : medir(de, ate)?.custoM) ?? null;
  const soltar = async (id, ponto, token, usarAcoes = []) => {
    if (ponto.x === token.x && ponto.y === token.y) return;
    const plano = planejar(token, ponto, usarAcoes);
    setAvisoDoPasso(plano?.erro ?? null);
    if (plano?.erro) return;
    if (plano?.estado === "escolherAcao") { setEscolhaDoPasso({ id, ponto, token, sugeridas: plano.escolha.sugeridas, vez: vezDaFaixa(faixa) }); return; }
    const r = await vista.mover(token, ponto, { custoM: custoDe(plano, token, ponto) });
    if (!r.ok) return;
    setPedido(r.resultado?.pedido === true);
    if (plano?.gasto) setGastos({ ...gastos, [id]: somarGasto(gastoDe(id), faixa, { ...plano.gasto, pedido: r.resultado?.pedido === true }) });
  };
  const mostrar = (ponto) => {
    const ping = { cenaId: atual.cenaId, piso: atual.piso, x: ponto.x, y: ponto.y };
    vista.receberEvento("ping", { dados: ping });
    vista.ping(ping);
  };
  const meus = tokens.filter((t) => controla(t.id));
  const celula = celulaDe(cena);
  const quemAtaca = (lista) => atacantesNoMapa({
    retrato, tokens: lista, faixa, noAparelho: (id) => doAparelho.has(id), delegado: (id) => !!menuDaDelegacao?.ativa?.(id),
  });
  const combate = quemAtaca(tokens);
  const alvos = alvosNoMapa(retrato, tokens);
  const vezAgora = vezDaFaixa(faixa);
  const janelaAberta = !!ataque && (!!rolado || (ataque.vez === vezAgora && combate.ids.length > 0));
  const abrirAtaque = (alvoId) => depoisDaCamada(() => { setEnviado(null); setAtaque({ alvoId, vez: vezAgora }); });
  // Dano zero não vira pedido: o aceite não teria o que mudar.
  const fecharAtaque = () => { setAtaque(null); if (rolado && !rolado.pedido.entrada.valor) setRolado(null); };
  const alvoAtual = alvos.find((t) => t.id === alvoMarcado) ?? null;
  const enviar = async () => {
    if (!rolado || rolado.enviando) return;
    setRolado({ ...rolado, enviando: true, erro: null });
    try {
      // Repetida: a primeira tentativa chegou, e só a resposta se perdeu.
      await cliente.registrar("pedido", rolado.pedido).catch((e) => { if (e?.codigo !== "Operação Repetida") throw e; });
      setEnviado(rolado);
      setRolado(null);
      setAtaque(null);
      setAlvoMarcado(null);
    } catch (e) { setRolado({ ...rolado, enviando: false, erro: e?.codigo ?? "Falha ao Pedir" }); }
  };
  const numeros = meusNumeros(retrato, {
    selecao: selecao.filter((id) => tokens.some((t) => t.id === id)), delegado: (id) => !!menuDaDelegacao?.escopoMeu?.(id),
  });
  const doMapa = papel === "jogador" ? vista.comMinhasPortas(atual.cenaId, atual.piso, cena.pisos[0].portas) : [];
  const portas = portasAoAlcance(doMapa, meus, celula, olharDasPortas(doPiso.area, doMapa)); // só a que o personagem vê (autor, 2026-12-25)
  const nomes = nomesDasPortas(portas, celula, (t) => resumos[t.id]?.nome ?? t.nome); // o token do delegado leva a marca no nome
  const acionarPorta = (id) => {
    const p = portas.find((x) => x.id === id);
    return p && vista.abrirPorta(id, p.por.id, { ...atual, aberta: p.estado !== "aberta" });
  };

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
    const ehAlvo = alvos.some((a) => a.id === id);
    // O motivo é o deste token, e não o do grupo. Quem não é personagem desta conta nunca ataca por aqui.
    const { motivo } = quemAtaca([t]);
    const aoAbrirAcoes = motivo === MOTIVOS_DO_ATAQUE.SEM_PERSONAGEM ? null
      : motivo ?? (alvos.length ? () => abrirAtaque(alvoAtual?.id ?? null) : MOTIVOS_DO_ATAQUE.ALVO);
    const props = {
      id, papel, ehDono: resumos[id]?.dono === conta, naVez: faixa.vezId === id,
      encontro: { combatentes: [{ id, nome: t.nome, tipo: resumos[id]?.tipo ?? "criatura", visao: resumos[id]?.visao ?? null }] },
      vtt: { tokens: { [id]: { elevacao: t.elevacao, escondido: false } } },
      aoMarcarAlvo: ehAlvo ? setAlvoMarcado : null, aoAbrirAcoes,
      contexto: { delegacao: menuDaDelegacao, aoAtacarAlvo: ehAlvo ? abrirAtaque : null, motivoDoAtaque: () => combate.motivo },
    };
    return montarMenu(contextoDoMenu(props)).length ? <MenuDoToken {...props} fechar={fechar} acoes={acoes} /> : null;
  };

  const avisoDoPedido = !pedido || !estado.pedido ? null
    : { pendente: "Movimento Aguardando Aprovação", recusado: "Movimento Recusado", desatualizado: "Pedido Desatualizado" }[estado.pedido.estado] ?? null;

  const estadoDoEnviado = enviado && pedidosDoJogador(retrato).feitos.find((p) => p.id === enviado.pedido.id)?.estado;

  return (
    <div
      className="afty-ficha ec-raiz ec-mapa"
      style={{ position: "fixed", ...lugar, bottom: 0, zIndex: 30, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", "--vtt-altura": "100%" }}
    >
      <MapaDoEncontro
        cena={cena} pisoId={cena.pisos[0].id} tokens={tokens} papel={papel} conta={conta} naSala lerBloco={vista.lerBloco} manifestos={vista.manifestos}
        visao={doPiso.visao} titulo={retrato.sala?.nome ?? cena.nome} subtitulo={cena.nome || null} onVoltar={() => barra.fecharMapa()}
        aoMudarMoldura={setMoldura} aoLugarDaBarra={barra.aoLugarDaBarra} aoLugarDosAvisos={barra.aoLugarDosAvisos}
        painelDaSala={{ aberto: barra.painelAberto, fechar: () => barra.setPainelAberto(false) }} aoLugarDoPainel={barra.aoLugarDoPainel}
        vezTokenId={faixa.ativa ? faixa.vezId : null} rodada={faixa.ativa ? faixa.rodada : null} vezNome={faixa.ativa ? resumos[faixa.vezId]?.nome ?? null : null}
        selecao={selecao.filter((id) => tokens.some((t) => t.id === id))} aoSelecionar={setSelecao} ordemDoTeclado={faixa.ordem.map((c) => c.id)}
        podeMover={podeMover} aoSoltarToken={papel === "jogador" ? soltar : null} movendo={!!estado.saindo} encaixar={(p, t) => encaixarNaCena(p, t, cena)}
        reguaDoArrasto={(t, de, para) => {
          const ate = encaixarNaCena(para, t, cena);
          const plano = planejar(t, ate);
          if (plano?.erro) return { de, ate, texto: plano.erro, para: true };
          const metros = custoDe(plano, de, ate);
          // `barrado` só segura o passo do teclado: quem recusa a parede é o banco, como no arrasto.
          const barrado = bloqueioNoPiso({ a: [de.x, de.y], b: [ate.x, ate.y] }, cena.pisos[0]).movimento;
          return Number.isFinite(metros) || barrado ? { de, ate, texto: Number.isFinite(metros) ? textoMetros(metros) : "", para: barrado } : null;
        }}
        renderMenuDoToken={papel === "espectador" ? null : menu} pings={estado.pings.filter((p) => p.cenaId === atual.cenaId && p.piso === atual.piso)}
        contexto={{ naSala: true, conta, diagonal, editarCena: notas ? (passo) => notas.editar(cenaDaVista, passo) : semEdicao, aoPing: mostrar, medidas: vista.medidas, aoMedir: vista.medidas.medir, delegacao: menuDaDelegacao, ...notas?.contexto }}
        portas={portas.map((p) => ({ ...p, nome: nomes[p.id] }))} aoAcionarPorta={acionarPorta} numeros={numeros && <Numeros numeros={numeros} />}
        controlesDaCena={(ilhas) => (pisos.length > 1 || (!ilhas && portas.length) ? (
          <div className="vtt-controles-cena">
            {pisos.length > 1 && (
              <select className="afty-campo" aria-label="Piso" value={atual.chave} onChange={(e) => setEscolhido(e.target.value)}>
                {pisos.map((p) => <option key={p.chave} value={p.chave}>{p.rotulo}</option>)}
              </select>
            )}
            {!ilhas && portas.map((p) => {
              const aberta = p.estado === "aberta";
              const Icone = aberta ? DoorClosed : DoorOpen;
              return (
                <button key={p.id} type="button" className="afty-botao" onClick={() => acionarPorta(p.id)}>
                  <Icone aria-hidden="true" />{aberta ? "Fechar Porta" : "Abrir Porta"}
                </button>
              );
            })}
          </div>
        ) : null)}
        avisosDaCena={(
          <>
            {avisoDaVisao && <Aviso>{avisoDaVisao}</Aviso>}
            {estado.aviso && <Aviso onFechar={vista.limparAviso}>{estado.aviso}</Aviso>}
            {daDelegacao.aviso && <Aviso onFechar={delegacao.limparAviso}>{daDelegacao.aviso}</Aviso>}
            {avisoDoPedido && <Aviso onFechar={() => setPedido(null)}>{avisoDoPedido}</Aviso>}
            {avisoDoPasso && <Aviso onFechar={() => setAvisoDoPasso(null)}>{avisoDoPasso}</Aviso>}
            {alvoAtual && !janelaAberta && (
              <Aviso tom="neutro" icone={Crosshair} onFechar={() => setAlvoMarcado(null)} acao={(
                <button type="button" className="afty-botao" disabled={!!combate.motivo} title={combate.motivo ?? "Atacar"} onClick={() => { setEnviado(null); setAtaque({ alvoId: alvoAtual.id, vez: vezAgora }); }}>Atacar</button>
              )}>{`Alvo: ${alvoAtual.nome}`}</Aviso>
            )}
            {rolado && !janelaAberta && (
              <Aviso onFechar={() => setRolado(null)} acao={<button type="button" className="afty-botao" disabled={rolado.enviando} onClick={enviar}>Enviar</button>}>
                {`${rolado.erro ?? "Pedido Não Enviado"}: Dano ${rolado.pedido.entrada.valor} em ${rolado.alvoNome}`}
              </Aviso>
            )}
            {enviado && (
              <Aviso tom="info" onFechar={() => setEnviado(null)}>
                {`Dano ${enviado.pedido.entrada.valor} em ${enviado.alvoNome}: ${ESTADO_DO_PEDIDO[estadoDoEnviado] ?? ESTADO_DO_PEDIDO.pendente}`}
              </Aviso>
            )}
          </>
        )}
      />
      {janelaAberta && (
        <AtaqueDoJogador
          retrato={retrato} atacantes={combate.ids} lerPersonagem={lerPersonagem} alvos={alvos} alvoInicial={ataque.alvoId}
          cena={cena} elementos={doPiso.area?.elementos} tokens={tokens} diagonal={diagonal}
          rolado={rolado} aoRolar={setRolado} aoEnviar={enviar} aoFechar={fecharAtaque}
        />
      )}
      {escolhaDoPasso && escolhaDoPasso.vez === vezAgora && (
        <Confirmar titulo="Usar Ações para Mover?" rotulo="Mover" onCancelar={() => setEscolhaDoPasso(null)} onConfirmar={() => {
          setEscolhaDoPasso(null);
          soltar(escolhaDoPasso.id, escolhaDoPasso.ponto, escolhaDoPasso.token, escolhaDoPasso.sugeridas);
        }}>
          {escolhaDoPasso.sugeridas.map((a) => NOME_DA_ACAO[a]).join(", ")}
        </Confirmar>
      )}
    </div>
  );
}

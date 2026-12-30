/* A ROTA /Sala/<código> (Encontro Unificado, etapas 7b e 7c, 2026-11-18).

   Esta página só decide QUAL tela mostrar e é o único lugar que abre o cliente da Sala (`abrirCliente`) e liga o espelho. As
   telas moram em `sala-ui/`:

     sem conta              Login (Google ou Discord, a volta do login cai neste mesmo endereço)
     com conta, de fora     FormularioDeEntrada (senha e papel)
     Mestre que criou       o Encontro dele (as telas da 6a) com o botão Sala, os controles e a aba Sala do Registro
     criador sem Encontro   a leitura da Sala com o estado da sincronização e os controles da Sala
     jogador e espectador   TelaDoJogador (a Ficha G2 com a faixa da luta e o painel da Sala)
     Sala fechada           o Encontro Finalizado, com o Registro (o Mestre e quem estava presente já o têm na lista)

   Numa Sala do modelo 2 (VTT, T-31) o Encontro mora no banco: TODO Mestre (o que criou e o co-Mestre) conduz pela lista da
   Sala (`criarListaDaSala`, sala-lance.js), e enquanto o Encontro preparado não foi publicado a tela é Sala Abrindo. Com
   o mapa ligado no grupo da Sala (`vttLigado`), um dos aparelhos de Mestre projeta a vista de cada jogador (`useProjetorDaSala`, sala-projetor.js, T-55), o mapa
   do Mestre lê e grava no banco (`useMapaDaSala`, sala-vtt.js, T-32) e quem joga vê o dele por cima da Tela do Jogador
   (`MapaDoJogador`). A delegação (T-34) é uma loja só, para os dois lados.

   `/Sala/Nova?encontro=<id>&grupo=<grupo>` abre a janela Abrir Sala de um Encontro do Mestre (o botão do cabeçalho do Encontro
   é a porta de todo dia, e este endereço serve a quem chega por link). */

import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Users } from "lucide-react";

import { nuvemAtiva } from "./nuvem-config";
import { entrar, lerEstadoNuvem, ouvirNuvem } from "./nuvem-sync";
import * as rede from "./sala-rede";
import { abrirCliente, esquecerNoAparelho, esquecerOPerdido, FASE } from "./sala-cliente";
import { comRegrasDoVtt, finalizarDoCriador, prepararMapaNaSala, tokenDaSessao, useSalaDoEncontro } from "./sala-encontro";
import { AVISOS_DA_FILA, criarListaDaSala, locaisDoEncontro, redeDaSala, transporteSupabase } from "./sala-lance";
import { ARTE_DO_MAPA, arteDoMapa, comArteDoMapa } from "./sala-arte";
import { COTA_SALA_BYTES } from "./sala-midia";
import { nomesDosMembros } from "./sala-telas";
import { MODELO_SALA, RECUSAS } from "../systems/afty/encontros/vtt/contrato-sala";
import { definirGrupoDaPagina, vttLigado } from "../systems/afty/encontros/rota-encontros";
import { ler as lerDaLoja } from "../systems/afty/ficha/sessao-loja";
import { gravarFinalizadoDoMembro, idDoFinalizado, recuperarSalasFechadas } from "./sala-fechamento";
import useListaDeEncontros from "../systems/afty/encontros/usar-lista-encontros";
import EncontroTela from "../systems/afty/encontros/telas/EncontroTela";
import { Aviso, Vazio } from "../systems/afty/encontros/telas/pecas-encontro";
import { inventarioDoGrupo } from "../systems/afty/encontros/listas";
import { AbrirSalaDialogo } from "./sala-ui/AbrirSala";
import ControlesDaSala from "./sala-ui/ControlesDaSala";
import { FormularioDeEntrada, Login } from "./sala-ui/EntradaNaSala";
import { RegistroDaSala } from "./sala-ui/PainelDaSala";
import { AvisosDoMapa, RegistroDaDelegacao } from "./sala-ui/PecasDoMapa";
import { Casca, Presentes } from "./sala-ui/PecasSala";
import TelaDoJogador from "./sala-ui/TelaDoJogador";
import { PedidosDeVitais } from "./sala-ui/VitaisNaSala";
import useExtensoesDaSala from "./sala-ui/usar-extensoes";
import useBarraNoMapa from "./sala-ui/usar-barra-no-mapa";
import useNotasDaSala from "./sala-ui/usar-notas";

const MateriaisNaSala = lazy(() => import("./sala-ui/MateriaisNaSala"));

const MapaDoJogador = lazy(() => import("./sala-ui/MapaDoJogador"));

/* As notas (T-45) e as extensões (T-47) entram no registro das ações da Sala do próprio arquivo, sozinhas, quando existirem. */
const ACOES_DE_FORA = import.meta.glob(["./sala-notas.js", "./sala-extensoes.js"]);

const useRetrato = (cliente) => useSyncExternalStore(cliente.ouvir, cliente.ler);

const personagensDoGrupo = (grupo) => inventarioDoGrupo(grupo).fichas.filter((e) => e.tipo === "personagem").map((e) => e.ficha);

/* ---------- abrir uma Sala para um Encontro (o endereço /Sala/Nova) ---------- */

function NovaSala({ grupo, encontroId, onVoltar }) {
  const lista = useListaDeEncontros(grupo);
  return (
    <Casca titulo="Abrir Sala" onVoltar={onVoltar}>
      {encontroId ? <AbrirSalaDialogo lista={lista} encontroId={encontroId} onFechar={onVoltar} /> : <Aviso>Escolha o Encontro pelo Botão Abrir Sala</Aviso>}
    </Casca>
  );
}

/* ---------- o projetor da vista dos jogadores (VTT, T-55) ---------- */

/* Tudo do mapa chega por `import()`: a Sala sem o mapa ligado não baixa nada dele. O Worker é o próprio sala-projetor.js. */
async function abrirProjetor({ salaId, conta, epoca, mapa }) {
  const [modulo, { espacosDoEncontro, tokensDoMapa }, { canonicoDaPrevia }] = await Promise.all([
    import("./sala-projetor"),
    import("../systems/afty/encontros/vtt/tokens"),
    import("../systems/afty/encontros/vtt/telas/previa-de-jogador"),
  ]);
  const { rpc } = transporteSupabase();
  /* O que o projetor precisa saber da mesa (T-32): a pegada de cada token e, na volta, quem tem o ponto de um ping na área. */
  const apoio = mapa.apoioDoProjetor({
    transporte: modulo.transporteDoProjetor({ cliente: rede.cliente, rpc }), tokensDoMapa, tamanhoManual: mapa.tamanhoManual,
  });
  const { transporte } = apoio;
  /* O encaixe da máscara (T-69): o arquivo entra sozinho quando existir. Se ele existe e não carrega, o projetor não abre. */
  const carregarMascara = import.meta.glob("./sala-mascara.js")["./sala-mascara.js"];
  const { criarMascara } = carregarMascara ? await carregarMascara() : {};
  let projetor = null;
  /* O Mestre sem a imagem no aparelho (o co-Mestre) recorta dos blocos que a Sala já tem (T-61). */
  const mascara = criarMascara?.({ salaId, transporte, deposito: () => mapa.fonteDeMidia, pedirCiclo: (opcoes) => projetor?.pedir(opcoes) }) ?? null;
  projetor = modulo.criarProjetorDaSala({
    salaId, conta, epoca, transporte, tokensDoMapa: apoio.tokensDoMapa, canonicoDaPrevia, mascara,
    lerManifestos: mapa.manifestosDoProjetor,
    calculo: modulo.criarCalculo({ criarWorker: () => new Worker(new URL("./sala-projetor.js", import.meta.url), { type: "module" }) }),
  });
  return {
    ...projetor,
    receberEstado: (estado, retratos) => projetor.receber({ ...modulo.localDoEstado(estado, espacosDoEncontro), retratos }),
    contasComVista: apoio.contasComVista,
    olhos: apoio.olhos,
    participantesDoBanco: modulo.participantesDoBanco,
    AVISO_SEM_IMAGEM: modulo.AVISOS_DO_PROJETOR.SEM_IMAGEM,
    esquecer: () => modulo.esquecerProjetor(salaId),
  };
}

const SEM_PROJETOR = Object.freeze({ aviso: null, contas: [], semImagem: false, delegacoes: [] });
const semOuvir = () => () => {};
const lerSemProjetor = () => SEM_PROJETOR;

/* Liga o projetor no aparelho deste Mestre enquanto a tela está aberta. Devolve o que o Encontro recebe pela `sala`: o
   `aoEstado` que também alimenta o projetor, e quem a Prévia de Jogador mostra. */
function useProjetorDaSala({ cliente, retrato, ligado, aoEstado, mapa }) {
  const [projetor, setProjetor] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const conta = retrato.eu?.conta ?? null;
  useEffect(() => {
    if (!ligado || !conta || !mapa) return undefined;
    let vivo = true;
    let meu = null;
    abrirProjetor({ salaId: cliente.salaId, conta, epoca: cliente.ler().membros?.[conta]?.epoca_vista, mapa })
      .then((p) => {
        if (!vivo) { p.desligar(); return; }
        meu = p;
        setFalhou(false);
        setProjetor(p);
      })
      .catch((e) => { console.warn("[sala] projetor", e?.codigo ?? e); if (vivo) setFalhou(true); });
    return () => {
      vivo = false;
      meu?.desligar();
      if (cliente.ler().fase === FASE.FECHADA) meu?.esquecer();
      setProjetor(null);
    };
  }, [ligado, conta, cliente, mapa]);
  useEffect(() => { mapa?.ligarProjetor(projetor); }, [mapa, projetor]);

  const estado = useSyncExternalStore(projetor?.ouvir ?? semOuvir, projetor?.ler ?? lerSemProjetor);
  /* O Encontro chama a cada render: só o que muda a conta (o Encontro, as sessões, as fichas, o derivado) vai adiante. */
  const ultimo = useRef([]);
  const receber = useCallback((e) => {
    aoEstado?.(e);
    if (!projetor || !e?.encontro) return;
    const retratos = mapa?.retratosDe(e) ?? {};
    const partes = [projetor, e.encontro, e.sessoes, e.fichas, e.derivado, JSON.stringify(retratos)];
    if (partes.every((p, i) => p === ultimo.current[i])) return;
    ultimo.current = partes;
    projetor.receberEstado(e, retratos);
  }, [aoEstado, projetor, mapa]);
  const previaDeJogador = useMemo(
    () => (projetor ? {
      participantes: projetor.participantesDoBanco(retrato.membros, retrato.ordem?.memorias), delegacoes: estado.delegacoes,
      vitaisOcultos: Object.values(retrato.vitais ?? {}).filter((v) => v.estado === "oculto").map((v) => v.combatente),
    } : undefined),
    [projetor, retrato.membros, retrato.ordem?.memorias, estado.delegacoes, retrato.vitais],
  );
  const avisos = [
    falhou ? RECUSAS.ATUALIZE_A_PAGINA : estado.aviso,
    estado.semImagem ? projetor.AVISO_SEM_IMAGEM : null,
    ...estado.contas.map((c) => `${c.aviso}: ${c.nome}`),
  ].filter(Boolean);
  return { receber, previaDeJogador, avisos };
}

/* ---------- o mapa do Mestre e a delegação (VTT, T-32 e T-34) ---------- */

async function abrirMapa({ cliente, loja, encontroId, conta, local }) {
  const [vtt, { criarMedidasDaSala }, { aplicarNoVtt, lerVttDoEncontro }, cenas, { depositoDoAparelho }, { baseDaMidia }] = await Promise.all([
    import("./sala-vtt"),
    import("./sala-medidas"),
    import("../systems/afty/encontros/usar-encontro"),
    import("../systems/afty/encontros/vtt/cena-loja"),
    import("../systems/afty/encontros/vtt/midia"),
    import("./sala-recuperacao"),
    ...Object.values(ACOES_DE_FORA).map((carregar) => carregar().catch((e) => console.warn("[sala] ações", e))),
  ]);
  const { rpc } = transporteSupabase();
  const { salaId } = cliente;
  const transporte = vtt.transporteDoMapa({ cliente: rede.cliente, rpc });
  const midia = vtt.criarMidiaDaSala({ salaId, rpc, base: baseDaMidia(), token: tokenDaSessao });
  /* A arte de um marcador (2026-12-28) está no depósito deste aparelho, com o endereço `midia:<sha>`, e sobe pelo caminho dos retratos.
     O Mestre que não tem a imagem não a manda. */
  const retratos = vtt.criarRetratosDaSala({
    salaId, midia, aoFalhar: (aviso) => mapa.avisar(aviso),
    converter: async (url, forma) => {
      if (!url.startsWith("midia:")) return vtt.retratoNoNavegador(url, forma);
      const blob = await depositoDoAparelho().original(url.slice(6));
      return blob ? vtt.retratoNoNavegador(blob, forma) : { ok: false, aviso: "Imagem Ausente" };
    },
  });
  let projetor = null;
  let ultimoEstado = null;
  const mapa = vtt.criarMapaDaSala({
    salaId, encontroId, transporte, aplicarNoVtt, midia, lojaLocal: cenas.lojaDeCenasDoAparelho(), deposito: depositoDoAparelho(),
    lista: { ouvir: loja.ouvir, ler: loja.ler, atualizar: (id, fn) => loja.ler().atualizar(id, fn) },
    papelDe: (c) => cliente.ler().membros?.[c]?.papel ?? "jogador", contasComVista: (ponto) => projetor?.contasComVista(ponto) ?? [],
    jogadores: () => Object.values(cliente.ler().membros ?? {}).filter((m) => !m.removido_em && m.papel !== "mestre").map((m) => m.conta),
  });
  /* Os tokens que o aparelho de quem abriu a Sala já tinha no mapa. */
  if (local) mapa.semearTokens(lerVttDoEncontro(local.id).chave).catch((e) => console.warn("[sala] tokens da abertura", e?.codigo ?? e));
  /* Os pings entram no canal dos Mestres que a lista da Sala abriu, e trocam de época com ele (T-68). Remover alguém sobe também a
     época de todos: o mapa relê e troca a dele junto. */
  let sairDosPings = null;
  let desligado = false;
  /* A Régua e a Área ao vivo (sala-medidas.js), com a mesma época dos pings. Quem projeta filtra e repassa a cada jogador. */
  const medidas = criarMedidasDaSala({
    salaId, conta, mestre: true, abrir: transporte.abrirMedida, membros: () => cliente.ler().membros, online: () => cliente.ler().online,
    nomeDe: (c) => nomesDosMembros(cliente.ler())[c] ?? "Participante", olhos: () => projetor?.olhos ?? null,
  });
  const sairDosMembros = cliente.ouvir(() => medidas.ajustar());
  mapa.pronto.then(() => {
    if (desligado) return;
    sairDosPings = rede.seguirMestres({
      salaId, cliente, lerSala: redeDaSala().lerSala,
      abrir: (ep) => {
        medidas.ajustar(ep);
        return transporte.ouvirEventos(`sala:${salaId}:mestres:${ep}`, ["ping"], (_e, m) => mapa.receberPing(m, conta), { soExistente: true });
      },
      aoTrocar: () => { mapa.reler().catch(() => {}); },
    });
  }).catch((e) => console.warn("[sala] pings", e?.codigo ?? e));
  return {
    ...mapa,
    medidas,
    apoioDoProjetor: vtt.apoioDoProjetor,
    ligarProjetor(p) { projetor = p; },
    /* Só o retrato de quem está no mapa sobe. Quando um fica pronto, o projetor recebe o estado de novo. */
    retratosDe(estado) {
      ultimoEstado = estado;
      const noMapa = estado.vtt?.chave?.tokens ?? {};
      const enderecos = Object.fromEntries(estado.encontro.combatentes.filter((c) => noMapa[c.id])
        .map((c) => [c.id, vtt.enderecoDoRetrato(
          c.arte?.midia ? `midia:${c.arte.midia}` : (c.snapshot ?? c.ficha ?? estado.fichas?.[c.fichaRef?.id])?.portraitUrl, Boolean(c.arte?.forma),
        )]).filter(([, u]) => u));
      retratos.atualizar(enderecos, () => { if (!desligado && ultimoEstado) projetor?.receberEstado(ultimoEstado, { ...retratos.ler() }); });
      return { ...retratos.ler() };
    },
    /** O que as imagens desta Sala já usam do teto dela. */
    async lerUso() {
      const linhas = await transporte.ler("sala_midia", "caminho,bytes", { igual: { sala_id: salaId }, ordem: "id" });
      return { usado: linhas.reduce((s, l) => s + (Number(l.bytes) || 0), 0), teto: COTA_SALA_BYTES };
    },
    desligar() {
      desligado = true;
      sairDosPings?.();
      sairDosMembros();
      medidas.desligar();
      mapa.desligar();
    },
  };
}

const SEM_MAPA = Object.freeze({ pronto: false, ligado: null, avisos: [], pedidos: [], revisaoDaMidia: 0, pings: [] });
const lerSemMapa = () => SEM_MAPA;

/* O mapa da Sala no aparelho deste Mestre. Só devolve a `fonteVtt` com o mapa ligado no servidor: sem ela vale a Visão Compacta. */
function useMapaDaSala({ cliente, retrato, loja, encontroId, ligado, local }) {
  const [mapa, setMapa] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const conta = retrato.eu?.conta ?? null;
  const localRef = useRef(local);
  useEffect(() => {
    if (!ligado || !loja || !conta) return undefined;
    let vivo = true;
    let meu = null;
    abrirMapa({ cliente, loja, encontroId, conta, local: localRef.current })
      .then((m) => { if (!vivo) { m.desligar(); return; } meu = m; setMapa(m); })
      .catch((e) => { console.warn("[sala] mapa", e?.codigo ?? e); if (vivo) setFalhou(true); });
    return () => { vivo = false; meu?.desligar(); setMapa(null); };
  }, [ligado, loja, conta, cliente, encontroId]);
  const estado = useSyncExternalStore(mapa?.ouvir ?? semOuvir, mapa?.ler ?? lerSemMapa);
  return { mapa, estado, falhou };
}

const SEM_DELEGACAO = Object.freeze({ marcas: {}, registro: [], aviso: null, menu: null });
const lerSemDelegacao = () => SEM_DELEGACAO;

/* A delegação (T-34) da Sala do modelo 2, nos dois lados. */
function useDelegacaoDaSala(cliente, ligado) {
  const [loja, setLoja] = useState(null);
  useEffect(() => {
    if (!ligado) return undefined;
    let vivo = true;
    let minha = null;
    import("./sala-delegacao").then(({ criarLojaDaDelegacao, transporteDaDelegacao }) => {
      if (!vivo) return;
      minha = criarLojaDaDelegacao({ cliente, transporte: transporteDaDelegacao({ cliente: rede.cliente, rpc: transporteSupabase().rpc }) });
      setLoja(minha);
    }).catch((e) => console.warn("[sala] delegação", e));
    return () => { vivo = false; minha?.desligar(); setLoja(null); };
  }, [cliente, ligado]);
  const estado = useSyncExternalStore(loja?.ouvir ?? semOuvir, loja?.ler ?? lerSemDelegacao);
  return { loja, estado };
}

/* ---------- o Mestre ---------- */

function MestreNaSala({ cliente, lista, encontroId, onVoltar, loja = null, lerSessaoLocal = null, local = null }) {
  const { sala, fechar, retrato, falhas, tentarDeNovo } = useSalaDoEncontro({ cliente, lista, encontroId, loja, lerSessaoLocal });
  const [controles, setControles] = useState(false);
  const [vtt] = useState(() => vttLigado(undefined, lista.grupo));
  const { mapa, estado: noMapa, falhou } = useMapaDaSala({ cliente, retrato, loja, encontroId, ligado: !!loja && vtt, local });
  const delegacao = useDelegacaoDaSala(cliente, !!loja && vtt);
  const notas = useNotasDaSala(cliente, retrato, !!loja && vtt);
  const projetor = useProjetorDaSala({ cliente, retrato, ligado: !!loja && vtt, aoEstado: sala.aoEstado, mapa });
  const [pedidoVisto, setPedidoVisto] = useState(null);
  const encontroDaSala = lista.encontros.find((e) => e.id === encontroId) ?? null;
  const mapaPronto = mapa && noMapa.pronto && noMapa.ligado ? mapa : null;
  const extensoes = useExtensoesDaSala({
    cliente, retrato, ligado: !!loja && vtt, mapa: mapaPronto, loja, aoExecutar: sala.aoExecutar, aoEstado: projetor.receber,
  });

  /* Quem está com o Encontro aberto fica à vista, ao lado do botão da Sala (a contagem saiu do botão para os Presentes). */
  const acoesTopo = (
    <>
      <Presentes retrato={retrato} />
      <button type="button" className="afty-botao sl-botao-sala" onClick={() => setControles(true)} aria-haspopup="dialog" title={`Sala ${retrato.sala?.codigo ?? ""}`}>
        <Users aria-hidden="true" />Sala <b>{retrato.sala?.codigo ?? ""}</b>
      </button>
    </>
  );
  /* A fila do lance parada sem rede (Onda 7, T-56) e o cliente Sem Conexão são o mesmo aviso, que só some quando a rede volta.
     O uso no aparelho segue: as ações ficam na fila e saem na volta. */
  const filaParada = !!(loja && lista.semConexao);
  const semConexao = filaParada || retrato.fase === FASE.SEM_CONEXAO;
  const avisoDaFila = loja && lista.aviso && lista.aviso.codigo !== AVISOS_DA_FILA.SEM_CONEXAO ? lista.aviso : null;
  const avisos = (
    <>
      {semConexao && (
        <Aviso acao={filaParada ? <button type="button" className="afty-botao" onClick={loja.retomar}>Tentar de Novo</button> : null}>
          {AVISOS_DA_FILA.SEM_CONEXAO}
        </Aviso>
      )}
      {avisoDaFila && <Aviso onFechar={loja.limparAviso}>{avisoDaFila.codigo}</Aviso>}
      <PedidosDeVitais retrato={retrato} cliente={cliente} />
      {falhou && <Aviso>{RECUSAS.ATUALIZE_A_PAGINA}</Aviso>}
      {projetor.avisos.map((texto) => <Aviso key={texto}>{texto}</Aviso>)}
      {falhas.length > 0 && (
        <Aviso papel="alert" acao={<button type="button" className="afty-botao" onClick={tentarDeNovo}>Tentar de Novo</button>}>
          Não Foi Possível Gravar na Sala: {falhas.map((f) => f.onde).join(", ")}
        </Aviso>
      )}
    </>
  );
  const painel = (
    <>
      <RegistroDaDelegacao linhas={delegacao.estado.registro} />
      <RegistroDaSala retrato={retrato} cliente={cliente} podeEscrever comEscondida />
    </>
  );
  const doMapa = mapaPronto && (() => {
    const membros = nomesDosMembros(retrato);
    const tokens = mapaPronto.fonteVtt.ler()?.tokens ?? {};
    const pedidos = noMapa.pedidos.map((p) => ({ ...p, nome: retrato.resumos?.[p.combatente]?.nome ?? "Combatente", jogador: membros[p.autor] ?? "Participante" }));
    const visto = pedidos.find((p) => p.id === pedidoVisto);
    const de = visto ? tokens[visto.combatente] : null;
    return {
      fonteVtt: mapaPronto.fonteVtt, lojaDeCenas: mapaPronto.lojaDeCenas, fonteDeMidia: mapaPronto.fonteDeMidia, conta: retrato.eu?.conta ?? null,
      lerUso: mapaPronto.lerUso, revisaoDaMidia: noMapa.revisaoDaMidia, pings: noMapa.pings, aoPing: mapaPronto.ping, medidas: mapaPronto.medidas, marcas: extensoes.marcar(delegacao.estado.marcas),
      regua: visto?.para && de ? { de: { x: de.x, y: de.y }, ate: { x: visto.para.x, y: visto.para.y }, texto: visto.nome, cenaId: visto.para.cenaId, piso: visto.para.piso } : null,
      avisosDoMapa: (
        <AvisosDoMapa
          avisos={noMapa.avisos} onLimparAviso={mapaPronto.limparAviso} avisoDaDelegacao={delegacao.estado.aviso} onLimparDelegacao={delegacao.loja?.limparAviso}
          pedidos={pedidos} visto={pedidoVisto} onVer={setPedidoVisto} onResponder={mapaPronto.responderPedido}
        />
      ),
    };
  })();

  return (
    <>
      <EncontroTela
        encontroId={encontroId} lista={lista} onVoltar={onVoltar} onDuplicar={() => {}}
        sala={{
          ...sala, modelo2: !!loja, cliente, retrato, acoesTopo, avisos, painel, membros: retrato.membros, semConexao,
          aoEstado: projetor.receber, previaDeJogador: projetor.previaDeJogador, ...doMapa, delegacao: delegacao.estado.menu, notas,
          ...extensoes.daTela, // por cima do aoExecutar e do aoEstado, que ela chama
        }}
      />
      {controles && (
        <ControlesDaSala
          retrato={retrato} cliente={cliente} onFechar={() => setControles(false)} onFecharSala={fechar}
          extensoes={mapaPronto && extensoes.loja ? { ext: extensoes, mapa: mapaPronto } : null}
          arteDoMapa={mapaPronto && encontroDaSala ? {
            modo: arteDoMapa(encontroDaSala), mudar: async (modo) => { lista.atualizar(encontroId, (e) => comArteDoMapa(e, modo ?? ARTE_DO_MAPA.ESTRITO)); },
          } : null}
        />
      )}
    </>
  );
}

/* O Mestre numa Sala do modelo 2: a lista da Sala nasce no efeito (o StrictMode monta duas vezes) e morre com a tela. */
function MestreNaSalaDoBanco({ cliente, listaLocal, salaId, grupo, onVoltar }) {
  const [loja, setLoja] = useState(null);
  useEffect(() => {
    const local = listaLocal.encontros.find((e) => e.sala?.id === salaId) ?? null;
    const banco = redeDaSala();
    /* O tópico dos Mestres segue a época: rebaixar ou remover um deles troca o endereço, e quem fica troca junto (T-68). */
    const ouvirEncontro = (_sala, _epoca, fn) => rede.seguirMestres({
      salaId, cliente, lerSala: banco.lerSala, abrir: (ep) => banco.ouvirEncontro(salaId, ep, fn), aoTrocar: () => fn(null),
    });
    const l = criarListaDaSala({
      salaId, cliente, rede: { ...banco, ouvirEncontro }, grupo, locais: locaisDoEncontro(local), lerSessaoLocal: local ? lerDaLoja : null,
      macros: local?.macros ?? null,
    });
    // A lista da Sala é um sistema de fora (assina o banco), como o cliente logo abaixo.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoja(l);
    return () => { l.desligar(); };
    // A lista do aparelho só é lida ao abrir: o que vale depois é o banco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salaId, cliente, grupo]);
  if (!loja) return <Casca titulo="Sala" onVoltar={onVoltar}><Vazio titulo="Conectando" /></Casca>;
  return <MestreDaLoja loja={loja} cliente={cliente} listaLocal={listaLocal} salaId={salaId} onVoltar={onVoltar} />;
}

function MestreDaLoja({ loja, cliente, listaLocal, salaId, onVoltar }) {
  const vista = useSyncExternalStore(loja.ouvir, loja.ler);
  const local = listaLocal.encontros.find((e) => e.sala?.id === salaId) ?? null;
  const encontro = vista.encontros[0] ?? null;
  const [erro, setErro] = useState(null);
  const publicou = useRef(false);
  /* Sala Abrindo: o banco ainda não tem o Encontro. O Mestre que criou (o único com o Encontro preparado) publica de novo. */
  useEffect(() => {
    if (!vista.carregado || encontro || !local || publicou.current) return;
    publicou.current = true;
    // As cenas e os blocos sobem antes, como na abertura (T-32). Sem o mapa ligado ou sem cena, o gancho devolve o mesmo Encontro.
    prepararMapaNaSala({ salaId, encontro: comRegrasDoVtt(local), grupo: vista.grupo }).then((pronto) => loja.publicar(pronto))
      .catch((e) => setErro(e?.codigo ?? "Falha na Sala"));
  }, [vista.carregado, vista.grupo, encontro, local, loja, salaId]);
  if (!encontro) {
    return <Casca titulo="Sala" onVoltar={onVoltar}>{erro ? <Aviso>{erro}</Aviso> : <Vazio titulo="Sala Abrindo" />}</Casca>;
  }
  return <MestreNaSala cliente={cliente} lista={vista} encontroId={encontro.id} onVoltar={onVoltar} loja={loja} lerSessaoLocal={local ? lerDaLoja : null} local={local} />;
}

function MestreSemEncontro({ carregando, ...props }) {
  const { cliente, retrato } = props;
  const [controles, setControles] = useState(false);
  const aviso = carregando ? (
    <Aviso tom="info">Carregando o Encontro</Aviso>
  ) : (
    <Aviso acao={<button type="button" className="afty-botao" aria-haspopup="dialog" onClick={() => setControles(true)}><Users aria-hidden="true" />Controles da Sala</button>}>
      Encontro Indisponível Neste Aparelho
    </Aviso>
  );
  return (
    <>
      <TelaDoJogador {...props} avisoEncontroDoMestre={aviso} />
      {!carregando && controles && (
        <ControlesDaSala retrato={retrato} cliente={cliente} onFechar={() => setControles(false)} onFecharSala={cliente.fecharSala} />
      )}
    </>
  );
}

/* Quem joga ou assiste, com o mapa por cima da coluna principal, ou da página inteira na moldura flutuante. Sem o mapa ligado no grupo
   ou no modelo 1, a tela de sempre. */
function JogadorNaSala(props) {
  const { cliente, retrato, modelo2, grupo } = props;
  const [vtt] = useState(() => vttLigado(undefined, grupo));
  const comMapa = modelo2 && vtt && ["jogador", "espectador"].includes(retrato.eu.papel);
  const delegacao = useDelegacaoDaSala(cliente, comMapa);
  const extensoes = useExtensoesDaSala({ cliente, retrato, ligado: comMapa });
  const notas = useNotasDaSala(cliente, retrato, comMapa);
  const barra = useBarraNoMapa();
  return (
    <>
      <TelaDoJogador {...props} delegacao={delegacao.loja} barra={barra} />
      {notas && (
        <Suspense fallback={null}>
          <MateriaisNaSala loja={notas} />
        </Suspense>
      )}
      {comMapa && (
        <Suspense fallback={null}>
          <MapaDoJogador key={`${retrato.eu.conta}:${retrato.eu.papel}`} cliente={cliente} retrato={retrato} delegacao={delegacao.loja} marcar={extensoes.marcar} notas={notas} barra={barra} />
        </Suspense>
      )}
    </>
  );
}

/* ---------- a Sala fechada ---------- */

function SalaFechada({ retrato, lista, onVoltar }) {
  const salaId = retrato.sala?.id ?? retrato.salaId;
  const encontro = lista.encontros.find((e) => e.id === idDoFinalizado(salaId) || e.sala?.id === salaId) ?? null;
  if (encontro) return <EncontroTela encontroId={encontro.id} lista={lista} onVoltar={onVoltar} onDuplicar={() => {}} />;
  return (
    <Casca titulo={retrato.sala?.nome ?? "Sala"} onVoltar={onVoltar}>
      <Vazio titulo="Sala Fechada"><button type="button" className="afty-botao" onClick={onVoltar}>Voltar ao Grimório</button></Vazio>
    </Casca>
  );
}

/* Quem abre o link de uma Sala que já fechou (e não estava lá no fechamento): o Encontro Finalizado dele é recuperado agora, com o
   Registro, e aparece aqui. A recuperação é a mesma do login (`recuperarSalasFechadas`) e não repete o que já está na lista. */
/* A Sala que fechou não deixa a vista, os retratos nem o lance parado no aparelho (T-32). Vale em todo grupo, com ou sem mapa: a
   fila do lance é de toda Sala do modelo 2. */
const esquecerSala = (salaId) => {
  import("./sala-vtt").then((m) => m.esquecerMapa(salaId)).catch(() => {});
};

function SalaFechadaDeFora({ salaId, grupo, codigo, onVoltar }) {
  const lista = useListaDeEncontros(grupo);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let vivo = true;
    esquecerSala(salaId);
    recuperarSalasFechadas({ importarPorGrupo: { [grupo]: lista.importar } }).catch(() => {}).finally(() => { if (vivo) setPronto(true); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupo, salaId]);
  const encontro = lista.encontros.find((e) => e.id === idDoFinalizado(salaId) || e.sala?.id === salaId) ?? null;
  if (encontro) return <EncontroTela encontroId={encontro.id} lista={lista} onVoltar={onVoltar} onDuplicar={() => {}} />;
  return (
    <Casca titulo={`Sala ${codigo}`} onVoltar={onVoltar}>
      {pronto ? <Aviso tom="info">Sala Fechada</Aviso> : <Vazio titulo="Recuperando o Registro" />}
    </Casca>
  );
}

/* ---------- dentro da Sala ---------- */

function DentroDaSala({ salaId, grupo, carregandoEncontro, onVoltar }) {
  const aoFecharRef = useRef(null);
  /* O cliente nasce no efeito (e não num useMemo): o StrictMode do dev monta, desmonta e monta de novo, e o desligar do
     meio fecharia o cliente que a tela segue usando. */
  const [cliente, setCliente] = useState(null);
  useEffect(() => {
    const c = abrirCliente(salaId, { aoFechar: (x) => aoFecharRef.current?.(x) });
    setCliente(c);
    // Só no dev: o roteiro de prova (Playwright) lê o retrato por aqui.
    if (import.meta.env?.DEV) window.__salaCliente = c;
    return () => { c.desligar(); };
  }, [salaId]);
  const lista = useListaDeEncontros(grupo);
  const encontroDoMestre = lista.encontros.find((e) => e.sala?.id === salaId && e.sala?.segredo) ?? null;
  /* O modelo da Sala (T-31). Sem a coluna (o SQL do VTT ainda não colado) vale o legado. */
  const [modelo, setModelo] = useState(null);
  useEffect(() => {
    let vivo = true;
    redeDaSala().modeloDaSala(salaId).then((m) => { if (vivo) setModelo(m); }).catch(() => { if (vivo) setModelo(MODELO_SALA.LEGADO); });
    return () => { vivo = false; };
  }, [salaId]);

  /* O fechamento com o aparelho aberto. O Mestre que criou grava pelo `fechar` da ligação, o resto aqui. No modelo 2 o Mestre
     que criou recebe o Encontro do banco (`finalizarDoCriador`), e o resto segue com o do membro. */
  useLayoutEffect(() => {
    aoFecharRef.current = (c) => {
      const r = c.ler();
      if (modelo === MODELO_SALA.VTT && r.sala?.dono && r.sala.dono === r.eu?.conta) {
        finalizarDoCriador({ salaId, lista, retrato: r }).catch((e) => {
          console.warn("[sala] finalizado", e?.codigo ?? e);
          gravarFinalizadoDoMembro(r, grupo, { importar: lista.importar });
        });
        return;
      }
      if (encontroDoMestre) return;
      // Pela lista montada: gravar direto na chave seria regravado por ela depois.
      gravarFinalizadoDoMembro(c.ler(), grupo, { importar: lista.importar });
    };
  });

  if (!cliente || modelo === null) return <Casca titulo="Sala" onVoltar={onVoltar}><Vazio titulo="Conectando" /></Casca>;
  return <DentroDoCliente cliente={cliente} modelo={modelo} encontroDoMestre={encontroDoMestre} lista={lista} grupo={grupo} carregandoEncontro={carregandoEncontro} onVoltar={onVoltar} />;
}

function DentroDoCliente({ cliente, modelo, encontroDoMestre, lista, grupo, carregandoEncontro, onVoltar }) {
  const retrato = useRetrato(cliente);
  // As fichas do aparelho, relidas quando outra aba as grava (a Ficha editada sobe pelo espelho).
  const [versaoInv, setVersaoInv] = useState(0);
  useEffect(() => {
    const f = () => setVersaoInv((v) => v + 1);
    window.addEventListener("storage", f);
    return () => window.removeEventListener("storage", f);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const personagens = React.useMemo(() => personagensDoGrupo(grupo), [grupo, versaoInv]);
  /* O que a conta não pode mais ver sai do aparelho (T-68), e só o dela. A limpeza de quem sai da tela roda antes deste efeito: o
     projetor e o lance já pararam de gravar. */
  const { fase } = retrato;
  const papel = retrato.eu?.papel ?? null;
  useEffect(() => {
    if (fase === FASE.FECHADA) esquecerSala(cliente.salaId);
    esquecerOPerdido(cliente.ler());
  }, [fase, papel, cliente]);

  if (retrato.fase === FASE.ERRO) return <Casca titulo="Sala" onVoltar={onVoltar}><Aviso>{retrato.erro ?? "Falha na Sala"}</Aviso></Casca>;
  if (retrato.fase === FASE.REMOVIDO) return <Casca titulo="Sala" onVoltar={onVoltar}><Aviso>Removido da Sala</Aviso></Casca>;
  if (!retrato.eu?.papel) return <Casca titulo="Sala" onVoltar={onVoltar}><Vazio titulo="Conectando" /></Casca>;
  if (retrato.fase === FASE.FECHADA) return <SalaFechada retrato={retrato} lista={lista} onVoltar={onVoltar} />;
  if (modelo === MODELO_SALA.VTT && retrato.eu.papel === "mestre") {
    return <MestreNaSalaDoBanco cliente={cliente} listaLocal={lista} salaId={cliente.salaId} grupo={grupo} onVoltar={onVoltar} />;
  }
  if (retrato.eu.papel === "mestre" && encontroDoMestre) {
    return <MestreNaSala cliente={cliente} lista={lista} encontroId={encontroDoMestre.id} onVoltar={onVoltar} />;
  }
  const props = { modelo2: modelo === MODELO_SALA.VTT, cliente, retrato, grupo, personagens, onVoltar };
  if (retrato.eu.papel === "mestre" && retrato.sala?.dono === retrato.eu.conta) {
    return <MestreSemEncontro {...props} carregando={carregandoEncontro} />;
  }
  return <JogadorNaSala {...props} />;
}

/* ---------- a rota ---------- */

export default function SalaPagina({ codigo: codigoBruto, onVoltar }) {
  const nuvem = useSyncExternalStore(ouvirNuvem, lerEstadoNuvem);
  const codigo = String(codigoBruto ?? "").toUpperCase();
  const [info, setInfo] = useState(null); // { salaId, grupo, papel, trancada, nome, ausente, fechada, abrindo }
  const [erro, setErro] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const logado = !!nuvem.usuario;
  const novo = codigo === "NOVA";

  useEffect(() => {
    if (!logado || novo) return undefined;
    let vivo = true;
    (async () => {
      try {
        const ver = await rede.verSala(codigo);
        if (ver?.papel) {
          // A volta leva sempre o número do cliente (`p_build`), com ou sem o mapa ligado (Onda 7): o banco recusa o
          // Mestre de cliente velho no modelo 2, e o build atualizado sem o mapa conduz pela Visão Compacta.
          const r = await rede.entrarNaSala(codigo, null, ver.papel === "espectador" ? "espectador" : "jogador");
          if (vivo) setInfo({ salaId: r.sala_id, grupo: ver.grupo, papel: r.papel });
          return;
        }
        // De fora. Quem foi removido com o app fechado ainda tem aqui o que leu daquela Sala: sai agora (T-68).
        rede.salasDeQueSai().then((saidas) => { for (const { salaId, conta } of saidas) esquecerNoAparelho(salaId, { conta, tudo: true }); }).catch(() => {});
        if (ver) { if (vivo) setInfo({ grupo: ver.grupo, trancada: ver.trancada, nome: ver.nome }); return; }
        // Fechada (ou não existe): quem era membro vê que fechou.
        const minha = (await rede.minhasSalas()).find((s) => s.codigo === codigo);
        if (vivo) setInfo(minha ? { salaId: minha.sala_id, grupo: minha.grupo, fechada: true } : { ausente: true });
      } catch (e) {
        // O Encontro preparado ainda não foi publicado: Sala Abrindo, e tenta de novo sozinho.
        if (vivo && e?.codigo === "Sala em Preparo") { setInfo({ abrindo: true }); return; }
        if (vivo) setErro(e?.codigo ?? "Falha na Sala");
      }
    })();
    return () => { vivo = false; };
  }, [logado, codigo, novo, tentativa]);
  useEffect(() => {
    if (!info?.abrindo) return undefined;
    const t = setTimeout(() => { setInfo(null); setTentativa((n) => n + 1); }, 4000);
    return () => clearTimeout(t);
  }, [info]);

  /* O Voltar leva o GRUPO da Sala, para o App voltar à rota dele (`rotaDoGrupo`) e não sempre a `/Player`. As telas de baixo
     chamam `onVoltar()` sem argumento, e este envoltório completa. */
  const grupoDaSala = novo ? (new URLSearchParams(location.search).get("grupo") || "site") : info?.grupo;
  const voltar = () => onVoltar?.(grupoDaSala);
  /* As folhas do mapa perguntam o grupo da página no primeiro desenho delas, então ele é declarado aqui, no desenho do pai (num
     efeito chegaria tarde). Gravar o mesmo valor de novo não muda nada. */
  definirGrupoDaPagina(grupoDaSala);

  if (!nuvemAtiva) return <Casca titulo="Sala" onVoltar={voltar}><Aviso>Nuvem Desligada</Aviso></Casca>;
  if (!logado) {
    if (["sincronizando", "entrando"].includes(nuvem.fase)) return <Casca titulo="Sala" onVoltar={voltar}><Vazio titulo="Entrando" /></Casca>;
    return <Login codigo={novo ? null : codigo} onVoltar={voltar} entrar={entrar} />;
  }
  if (novo) {
    const q = new URLSearchParams(location.search);
    return <NovaSala grupo={grupoDaSala} encontroId={q.get("encontro")} onVoltar={voltar} />;
  }
  if (erro) return <Casca titulo="Sala" onVoltar={voltar}><Aviso>{erro}</Aviso></Casca>;
  if (!info) return <Casca titulo={`Sala ${codigo}`} onVoltar={voltar}><Vazio titulo="Procurando a Sala" /></Casca>;
  if (info.abrindo) return <Casca titulo={`Sala ${codigo}`} onVoltar={voltar}><Vazio titulo="Sala Abrindo" /></Casca>;
  if (info.ausente) return <Casca titulo={`Sala ${codigo}`} onVoltar={voltar}><Aviso>Sala Ausente</Aviso></Casca>;
  if (info.fechada) return <SalaFechadaDeFora salaId={info.salaId} grupo={info.grupo} codigo={codigo} onVoltar={voltar} />;
  if (!info.salaId) {
    return <FormularioDeEntrada codigo={codigo} nome={info.nome} trancada={info.trancada} onVoltar={voltar} onEntrou={(salaId) => setInfo({ ...info, salaId })} />;
  }
  return <DentroDaSala salaId={info.salaId} grupo={info.grupo} carregandoEncontro={nuvem.leituraInicial === "carregando"} onVoltar={voltar} />;
}

import { vttLigado } from "../../systems/afty/encontros/vtt/telas/preferencia";
import React, { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Crown, FileText, Swords, Users, X } from "lucide-react";

import { aplicarAddons, unirAddons } from "../../systems/afty/afty-addons";
import { Aviso, BarraCurta, Vazio } from "../../systems/afty/encontros/telas/pecas-encontro";
import FaixaDaLuta from "../../systems/afty/encontros/telas/FaixaDaLuta";
import { useFaixaDeLargura } from "../../systems/afty/encontros/telas/pecas-dados";
import AftyFicha from "../../systems/afty/ficha/AftyFicha";
import { atualizar, ler as lerDaLoja, ouvir as ouvirDaLoja } from "../../systems/afty/ficha/sessao-loja";
import useCreatureStorage from "../../components/useCreatureStorage";
import { FASE, meusCombatentes } from "../sala-cliente";
import { ligarEspelho } from "../sala-espelho";
import { acoesDa252, avisoDaPerda, controladasPorDelegacao, criarSessaoDelegada, motorDaFicha } from "../sala-ficha-delegada";
import { enviarFimDeTurno, prepararUsoEmAliados, turnoDoAliado } from "../sala-jogador";
import { alvosAliadosDaSala, colegasDaSala, criaturasDaSala, faixaDoJogador, nomesDosMembros, pedidosDoJogador, vitaisDoMestre } from "../sala-telas";
import EscolhaDeFichas from "./EscolhaDeFichas";
import PainelDaSala from "./PainelDaSala";
import { Avatar, PontoOnline, Presentes } from "./PecasSala";
import { ARMAZEM_DO_GRUPO, ROTULO_PAPEL, rotaDoGrupo } from "./sala-ui-dados";
import { PedidosDeVitais } from "./VitaisNaSala";
import { inventarioDoGrupo } from "../../systems/afty/encontros/listas";
import { useCamadaDeVoltar } from "../../celular/camadas";
import { useCelular } from "../../celular/usar-celular";
import { estaInstalado } from "../../celular/usar-instalacao";
import { pedirEdicao } from "../../celular/editar-pela-sala";

/**
 * ============================================================
 * A TELA DO JOGADOR E DO ESPECTADOR NA SALA (etapa 7c, 2026-11-18)
 * ============================================================
 * Plano, "Tela do jogador": a PRÓPRIA Ficha G2 do jogador, com a faixa da luta grudada em cima (rodada, de quem é a vez, a
 * ordem que a RLS deixou ele ler e o Encerrar Meu Turno, que só acende na vez dele) e o painel da Sala ao lado (Colegas,
 * Criaturas, Pedidos, Histórico e Registro com o chat). Sem ficha aberta, a página é a lista das fichas dele para pôr na Sala.
 * O Espectador é o jogador sem ficha: a faixa e o painel, e nada que escreva na luta.
 *
 * ⚠ A FICHA É A DE VERDADE. Ela lê e grava pela loja da sessão, e o espelho (`sala-espelho.js`) liga essa sessão à linha do
 * banco. A Ficha nunca ganha o Encerrar Meu Turno nem o Em Combate dela aqui (`naSala`): o turno é do Mestre.
 *
 * ⚠ A FICHA DE COLEGA É SÓ LEITURA. Abre pela G2 embutida com a sessão que o banco deu e uma função que não grava nada.
 *
 * ⚠ A FICHA DELEGADA (A6, 2026-12-22) é a de quem recebeu Mover e Agir. Usável, e grava pelas escritas da delegação
 * (`sala-ficha-delegada.js`), nunca pela loja da sessão. Perdido o controle, ela vira a leitura do colega ou some. `delegacao` é a
 * loja de `sala-delegacao.js`, e só vem na Sala modelo 2 com o mapa ligado no grupo.
 * ============================================================
 */

const AftyFichaG2 = lazy(() => import("../../systems/afty/ficha/AftyFichaG2"));

const naoGrava = () => {};
const larga = () => typeof window !== "undefined" && window.matchMedia?.("(min-width: 1180px)").matches;

function FichaDoColega({ retrato, combatente, minhas, onFechar }) {
  const dados = retrato.fichas?.[combatente];
  const ficha = dados?.ficha?.dados ?? null;
  const sessao = dados?.sessao?.dados ?? null;
  const nome = retrato.resumos?.[combatente]?.nome ?? ficha?.name ?? "Colega";
  const ref = useRef(null);
  const largura = useFaixaDeLargura(ref, [["estreita", 0], ["larga", 1120]]);
  // Os Addons da Ficha do colega entram junto com os meus (o registro é global): sem os meus, a minha Ficha mudaria de conta.
  useMemo(() => {
    if (!ficha) return;
    const { pacotes } = unirAddons([...minhas, ficha]);
    aplicarAddons(pacotes);
  }, [ficha, minhas]);
  return (
    <>
      <div className="afty-ficha ec-raiz sl-leitura">
        <FileText aria-hidden="true" /><span>Ficha de <b>{nome}</b></span><span className="afty-chip">Só Leitura</span>
        <button type="button" className="afty-botao" onClick={onFechar}><X aria-hidden="true" />Fechar a Ficha</button>
      </div>
      {ficha && sessao ? (
        <div ref={ref} className="ec-g2" data-largura={largura}>
          <Suspense fallback={null}>
            <AftyFichaG2 key={combatente} creature={ficha} sessao={sessao} onSessao={naoGrava} onVoltar={naoGrava} onEditar={naoGrava} semEfeito comTema />
          </Suspense>
        </div>
      ) : (
        <div className="afty-ficha ec-raiz sl-lobby"><Aviso>A Ficha de {nome} não chegou</Aviso></div>
      )}
    </>
  );
}

const PainelCriatura252 = lazy(() => import("../../systems/afty/encontros/telas/PainelCriatura252"));
const semOuvir = () => () => {};
const lerNada = () => null;

function FichaDelegada({ cliente, retrato, delegacao, controle, minhas, vezId, onErro, onFechar }) {
  const { id, combatente, nome } = controle;
  const ficha = retrato.fichas?.[combatente]?.ficha?.dados ?? null;
  const agora = useRef({ ficha, minhas, vezId, onErro });
  useLayoutEffect(() => { agora.current = { ficha, minhas, vezId, onErro }; });
  const [ligada, setLigada] = useState(null); // { sessao, acoes }
  const sessao = ligada?.sessao ?? null;
  const temFicha = !!ficha;
  useEffect(() => {
    if (!temFicha) return undefined;
    const s = criarSessaoDelegada({
      cliente, loja: delegacao, id, combatente, ficha: () => agora.current.ficha, minhas: () => agora.current.minhas, aoErro: (e) => agora.current.onErro(e),
    });
    // Nasce no efeito, e não no estado inicial, porque ela assina a Sala e o StrictMode monta duas vezes.
    setLigada({ sessao: s, acoes: acoesDa252(s, { combatente, vezId: () => agora.current.vezId, aoErro: (e) => agora.current.onErro(e) }) });
    return () => s.soltar();
  }, [cliente, delegacao, id, combatente, temFicha]);
  const vista = useSyncExternalStore(sessao?.ouvir ?? semOuvir, sessao?.ler ?? lerNada);
  const ref = useRef(null);
  const largura = useFaixaDeLargura(ref, [["estreita", 0], ["larga", 1120]]);
  // Como na ficha do colega: os Addons dela entram junto com os meus.
  useMemo(() => { if (ficha) aplicarAddons(unirAddons([...minhas, ficha]).pacotes); }, [ficha, minhas]);
  const da252 = ficha && motorDaFicha(ficha).motor === "252";
  const outros = Object.values(retrato.resumos ?? {}).map((r) => ({ id: r.combatente, nome: r.nome }));
  return (
    <>
      <div className="afty-ficha ec-raiz sl-leitura">
        <FileText aria-hidden="true" /><span>Ficha de <b>{nome}</b></span><span className="afty-chip">Delegado</span>
        <button type="button" className="afty-botao" onClick={onFechar}><X aria-hidden="true" />Fechar a Ficha</button>
      </div>
      {!ficha || !vista ? (
        <div className="afty-ficha ec-raiz sl-lobby"><Aviso>A Ficha de {nome} não chegou</Aviso></div>
      ) : da252 ? (
        <div className="afty-ficha ec-raiz sl-lobby">
          <Suspense fallback={null}>
            <PainelCriatura252
              combatente={{ id: combatente, nome, flags: { abatido: false } }} derivado={vista.derivado} estado={vista.estado}
              resumo={vista.derivado ? sessao.motor.resumo(vista.estado, vista.derivado) : null} combatentes={outros} acoes={ligada.acoes}
            />
          </Suspense>
        </div>
      ) : (
        <div ref={ref} className="ec-g2" data-largura={largura}>
          <Suspense fallback={null}>
            <AftyFichaG2 creature={ficha} sessao={vista.estado} onSessao={sessao.atualizar} onVoltar={naoGrava} onEditar={naoGrava} comTema />
          </Suspense>
        </div>
      )}
    </>
  );
}

const ReacoesDoJogador = lazy(() => import("./ReacoesDoJogador"));

export default function TelaDoJogador({ modelo2, cliente, retrato, grupo, personagens, onVoltar, avisoEncontroDoMestre = null, delegacao = null, barra = null }) {
  const papel = retrato.eu?.papel;
  const epoca = retrato.membros?.[retrato.eu?.conta]?.epoca_vista;
  const ehJogador = papel === "jogador";
  const storage = useCreatureStorage(ARMAZEM_DO_GRUPO[grupo] ?? ARMAZEM_DO_GRUPO.site);
  const [erro, setErro] = useState(null);
  const [aberta, setAberta] = useState(null);
  const [colega, setColega] = useState(null);
  const [painelAberto, setPainelAberto] = useState(larga);
  /* Na moldura flutuante o mapa cobre a página inteira: a faixa, os avisos e o painel passam a morar por cima dele. O painel de lá
     abre à parte, e começa fechado. */
  const noMapa = barra?.barra ? barra : null;
  const painelAVista = noMapa ? noMapa.painelAberto : painelAberto;
  if (noMapa && painelAberto && !larga()) setPainelAberto(false); // estreita, ele reabriria por cima da Ficha ao fechar o mapa
  const mudarPainel = noMapa ? noMapa.setPainelAberto : setPainelAberto;
  const [enviando, setEnviando] = useState(false);
  const [emPreparacao, setEmPreparacao] = useState(null);
  const [reenvio, setReenvio] = useState(null);
  const enviandoAliado = useRef(false);
  /* O que esta conta controla por delegação com Mover e Agir (T-34, A6). As escritas da delegação passam direto no que é dela, e no
     delegado trocam a recusa do banco por Controle Retomado. */
  const daDelegacao = useSyncExternalStore(delegacao?.ouvir ?? semOuvir, delegacao?.ler ?? lerNada);
  const escritor = useMemo(() => (delegacao ? { ...cliente, ...delegacao.escritas } : cliente), [cliente, delegacao]);
  const controladas = ehJogador ? controladasPorDelegacao(retrato, daDelegacao) : [];
  const delegadas = controladas.filter((d) => d.temFicha);
  const controle = delegadas.find((d) => d.combatente === colega) ?? null;
  const [sustento, setSustento] = useState(null); // a delegação da ficha aberta: { id, combatente }
  if (controle ? controle.id !== sustento?.id : sustento) {
    setSustento(controle && { id: controle.id, combatente: controle.combatente });
    if (!controle && sustento.combatente === colega) {
      // Acabou com a ficha aberta: ela segue só para leitura se o dono a compartilhou (ou a criatura é Aberta), senão some.
      const aindaLe = colegasDaSala(retrato).some((c) => c.id === colega && c.compartilhada)
        || criaturasDaSala(retrato).some((c) => c.id === colega && c.visao === "aberta");
      if (!aindaLe) setColega(null);
      setErro(avisoDaPerda(daDelegacao, sustento.id));
    }
  }
  /* EDITAR PELA SALA (etapa E7 do app, 2026-11-20). No computador o Editar abre a rota do grupo numa aba nova, e a Sala segue ao
     lado. No celular e no app instalado, aba nova é outro navegador: lá ele troca de página com um pedido (`editar-pela-sala.js`),
     e Salvar ou Cancelar no criador voltam para esta Sala. */
  const celular = useCelular();
  const editar = (id) => {
    if ((celular || estaInstalado()) && pedirEdicao({ id, volta: location.pathname })) {
      location.assign(rotaDoGrupo(grupo));
      return;
    }
    window.open(rotaDoGrupo(grupo), "_blank", "noopener");
  };
  /* O Voltar do aparelho fecha, nesta ordem, o painel da Sala aberto por cima (só a gaveta das telas estreitas: largo, ele é
     uma coluna), a ficha do colega e a minha ficha aberta, antes de sair da Sala. */
  useCamadaDeVoltar(!!aberta, () => setAberta(null));
  useCamadaDeVoltar(!!colega, () => setColega(null));
  useCamadaDeVoltar(painelAberto && !noMapa && !larga(), () => setPainelAberto(false));

  /* O espelho lê as fichas do aparelho NA HORA, direto do inventário (revisão final, 2026-11-18): pela referência da lista do React,
     o evento `storage` chegava ao espelho antes de a lista ser relida, e a ficha editada noutra aba não subia. A ligação não precisa
     ser refeita a cada leitura. */
  useEffect(() => {
    if (!ehJogador) return undefined;
    const fichasDoAparelho = () => inventarioDoGrupo(grupo).fichas.filter((x) => x.tipo === "personagem").map((x) => x.ficha);
    const e = ligarEspelho(cliente, { fichasDoAparelho, aoErro: (x) => setErro(x?.codigo ?? "Falha na Sala") });
    const sair = () => { e.descarregar(); };
    window.addEventListener("pagehide", sair);
    return () => { window.removeEventListener("pagehide", sair); e.desligar(); };
  }, [cliente, ehJogador, grupo]);

  const meusResumos = meusCombatentes(retrato).filter((r) => r.tipo === "personagem");
  const meus = meusResumos
    .map((resumo) => ({ resumo, ficha: personagens.find((f) => String(resumo.combatente).startsWith(`pj:${f.id}`)) }))
    .filter((m) => m.ficha);
  const faixa = faixaDoJogador(retrato);
  const pedidos = pedidosDoJogador(retrato).recebidos.length;
  const fichaAberta = aberta ? personagens.find((f) => String(f.id) === String(aberta)) : null;
  const meuAberto = fichaAberta ? meus.find((m) => String(m.ficha.id) === String(fichaAberta.id)) : null;
  const meuCombatente = meuAberto?.resumo.combatente ?? meus[0]?.resumo.combatente ?? null;
  const fichaId = fichaAberta ? String(fichaAberta.id) : null;
  const sessao = useSyncExternalStore((fn) => fichaId ? ouvirDaLoja(fichaId, fn) : naoGrava,
    () => fichaId ? lerDaLoja(fichaId) : null);
  const alvos = alvosAliadosDaSala(retrato, meuAberto?.resumo.combatente);
  const turnoEmCurso = turnoDoAliado(retrato, meuCombatente, sessao);
  const rascunho = sessao && emPreparacao?.id === fichaId && emPreparacao.turno === turnoEmCurso?.id
    && emPreparacao.rodada === faixa.rodada && emPreparacao.turnoMeu === sessao.uso?.acoes?.turno ? emPreparacao.rascunho : null;
  const sessaoComRascunho = rascunho ? {
    ...sessao, log: [rascunho.rolagem, ...sessao.log], uso: {
      ...sessao.uso, ops: rascunho.sessao.uso.ops, ativos: { ...sessao.uso.ativos, ...rascunho.sessao.uso.ativos },
    },
  } : null;

  const enviarPedidosAliados = async ({ origemDoPedido, pedidos: novos }) => {
    if (enviandoAliado.current) return;
    enviandoAliado.current = true;
    setErro(null);
    try {
      if (origemDoPedido) await cliente.registrar("rolagem", origemDoPedido);
      const envios = await Promise.allSettled(novos.map((p) => cliente.registrar("pedido", p)));
      const pendentes = novos.filter((_, i) => envios[i].status === "rejected");
      setReenvio(pendentes.length ? { pedidos: pendentes } : null);
      if (pendentes.length) setErro(envios.find((r) => r.status === "rejected").reason?.codigo ?? "Falha na Sala");
    } catch (err) {
      setReenvio({ origemDoPedido, pedidos: novos });
      setErro(err?.codigo ?? "Falha na Sala");
    } finally {
      enviandoAliado.current = false;
    }
  };

  const usarEmAliado = (ids, fn, emGrupo = false) => {
    if (enviandoAliado.current || reenvio) return { aplicado: false, erro: "Pedido em Andamento" };
    if (!meuAberto || cliente.ler().fase !== FASE.PRONTA) return { aplicado: false, erro: "Sem Conexão com a Sala" };
    let r;
    try {
      r = prepararUsoEmAliados(cliente.ler(), { meu: { ...meuAberto, sessao: lerDaLoja(fichaId) }, alvos: ids, fn, emGrupo, rascunho });
    } catch {
      return { aplicado: false, erro: "Uso Disponível no Mestre" };
    }
    if (r.rascunho) setEmPreparacao({ id: fichaId, turno: turnoEmCurso?.id, rodada: faixa.rodada, turnoMeu: sessao.uso?.acoes?.turno, rascunho: r.rascunho });
    if (r.pedidos) { setEmPreparacao(null); enviarPedidosAliados(r); }
    return r;
  };

  const encerrar = async () => {
    setEnviando(true);
    try { await enviarFimDeTurno(escritor, { combatente: faixa.vezId, rodada: faixa.rodada }); } catch (e) { setErro(e?.codigo ?? "Falha na Sala"); } finally { setTimeout(() => setEnviando(false), 1500); }
  };

  const botaoPainel = (
    <>
      {!fichaAberta && !colega && !noMapa && (
        <button type="button" className="afty-botao ec-icone" onClick={onVoltar} aria-label="Voltar ao Grimório" title="Voltar ao Grimório"><ArrowLeft aria-hidden="true" /></button>
      )}
      <Presentes retrato={retrato} />
      <button type="button" className="afty-botao sl-botao-sala" aria-pressed={painelAVista} onClick={() => mudarPainel((v) => !v)} aria-controls="painel-da-sala">
        <Users aria-hidden="true" />Sala{pedidos > 0 && <small title="Pedidos Pendentes">{pedidos}</small>}
      </button>
    </>
  );

  const trocar = meus.length + delegadas.length > 1 && (
    <div className="afty-ficha ec-raiz sl-trocar" role="group" aria-label="Minhas Fichas">
      {meus.map((m) => (
        <button key={m.resumo.combatente} type="button" className="ec-segmento" aria-pressed={!colega && String(m.ficha.id) === fichaId} onClick={() => { setColega(null); setAberta(String(m.ficha.id)); }}>
          <span>{m.resumo.nome}</span>
        </button>
      ))}
      {delegadas.map((d) => (
        <button key={d.combatente} type="button" className="ec-segmento" aria-pressed={d.combatente === colega} title={`${d.nome} (Delegado)`} onClick={() => setColega(d.combatente)}>
          <span>{d.nome} (Delegado)</span>
        </button>
      ))}
    </div>
  );

  const principal = (() => {
    if (controle) {
      return (
        <>
          {trocar}
          <FichaDelegada
            key={controle.id} cliente={cliente} retrato={retrato} delegacao={delegacao} controle={controle} minhas={personagens}
            vezId={faixa.vezId} onErro={setErro} onFechar={() => setColega(null)}
          />
        </>
      );
    }
    if (colega) return <FichaDoColega retrato={retrato} combatente={colega} minhas={personagens} onFechar={() => setColega(null)} />;
    if (fichaAberta) {
      return (
        <>
          {trocar}
          <AftyFicha
            key={fichaAberta.id}
            creature={fichaAberta}
            naSala
            {...(meuAberto && {
              alvos, voceId: meuCombatente, turnoEmCurso,
              onOperacaoAlvo: (id, fn) => usarEmAliado([id], fn),
              onOperacaoGrupo: (ids, fn) => usarEmAliado(ids, fn, true),
            })}
            {...(rascunho && { sessao: sessaoComRascunho, onSessao: (fn) => atualizar(fichaId, fn) })}
            onVoltar={() => setAberta(null)}
            // A rota do grupo: a ficha de um jogador da Guilda mora em /EraDeOuro, e não em /Player.
            onEditar={() => editar(fichaAberta.id)}
            onSalvarTema={(aparencia) => storage.update(fichaAberta.id, { aparencia })}
            onSalvarInvocacoes={(invocacoes) => storage.update(fichaAberta.id, { invocacoes })}
            onSalvarEspinho={(espinho) => storage.update(fichaAberta.id, { espinho })}
            onSalvarFundamentosPerdidos={(fundamentosPerdidos) => storage.update(fichaAberta.id, { fundamentosPerdidos })}
            onSalvarPreferencias={(preferenciasFicha) => storage.update(fichaAberta.id, { preferenciasFicha })}
            onSalvarRecursoProprio={(recursoProprio) => storage.update(fichaAberta.id, { recursoProprio })}
            onSalvarPrimeiroKokusen={(primeiroKokusen) => storage.update(fichaAberta.id, { primeiroKokusen })}
            onSalvarPacotesAliados={(pacotesAliados) => storage.update(fichaAberta.id, { pacotesAliados })}
            onSalvarRecebidos={(pacotesRecebidos) => storage.update(fichaAberta.id, { pacotesRecebidos })}
          />
          {rascunho && <button type="button" className="afty-botao" onClick={() => setEmPreparacao(null)}>Cancelar Rolagem</button>}
        </>
      );
    }
    return (
      <div className="afty-ficha ec-raiz sl-lobby">
        {ehJogador ? (
          <section className="afty-card ec-secao" aria-label="Minhas Fichas">
            <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><Users aria-hidden="true" />Minhas Fichas<small>{meus.length}</small></h2></div>
            <EscolhaDeFichas retrato={retrato} cliente={cliente} personagens={personagens} meus={meusResumos} onAbrirFicha={setAberta} onErro={setErro} />
          </section>
        ) : (
          <NaLuta faixa={faixa} />
        )}
        {delegadas.length > 0 && (
          <section className="afty-card ec-secao" aria-label="Fichas Delegadas">
            <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><FileText aria-hidden="true" />Fichas Delegadas<small>{delegadas.length}</small></h2></div>
            <ul className="sl-cartoes">
              {delegadas.map((d) => (
                <li key={d.combatente} className="sl-cartao" data-vez={d.combatente === faixa.vezId ? "sim" : undefined}>
                  <div className="sl-cartao-topo">
                    <span className="sl-cartao-texto"><span className="sl-cartao-nome" title={d.nome}>{d.nome}</span></span>
                    <button type="button" className="afty-botao" onClick={() => setColega(d.combatente)}><FileText aria-hidden="true" />Abrir Ficha</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Participantes retrato={retrato} />
      </div>
    );
  })();

  const avisos = (avisoEncontroDoMestre || erro || reenvio || retrato.fase === FASE.SEM_CONEXAO || vitaisDoMestre(retrato).some((v) => v.estado === "pedido")) && (
    <>
      {avisoEncontroDoMestre}
      <PedidosDeVitais retrato={retrato} cliente={cliente} />
      {retrato.fase === FASE.SEM_CONEXAO && <Aviso>Sem Conexão com a Sala</Aviso>}
      {reenvio ? (
        <Aviso acao={<button type="button" className="afty-botao" onClick={() => enviarPedidosAliados(reenvio)}>Tentar de Novo</button>}>
          {erro ?? "Pedido Pendente"}
        </Aviso>
      ) : erro && <Aviso onFechar={() => setErro(null)}>{erro}</Aviso>}
    </>
  );
  // A ficha do colega abre na coluna principal, embaixo do mapa: ele fecha antes.
  const abrirColega = (id) => {
    if (noMapa) noMapa.fecharMapa(() => setColega(id));
    else {
      setColega(id);
      if (!larga()) setPainelAberto(false);
    }
  };
  const painelDaSala = painelAVista && (
    <PainelDaSala
      retrato={retrato} cliente={escritor} meus={meus} meuCombatente={controle?.combatente ?? meuCombatente} podePedir={ehJogador}
      abas={ehJogador ? ["colegas", "criaturas", "pedidos", "historico", "registro"] : ["colegas", "criaturas", "registro"]}
      onAbrirColega={abrirColega} onFechar={() => mudarPainel(false)} onSair={noMapa ? onVoltar : null}
    />
  );
  // O que a tela desenha dentro do mapa sobe até aqui pelo React, e não pela moldura dele.
  const teclar = (e) => {
    if (e.key === "Escape" && noMapa?.painelAberto && !e.target.closest("form")) noMapa.setPainelAberto(false);
  };

  return (
    <div className="ec-com-faixa sl-jogador" onKeyDown={teclar}>
      {modelo2 && papel === "jogador" && epoca && vttLigado(undefined, grupo) && <Suspense fallback={null}>
        <ReacoesDoJogador key={JSON.stringify([retrato.eu.conta, epoca, faixa.rodada, meus.map((m) => m.resumo.combatente)])}
          cliente={cliente} retrato={retrato} meus={meus} epoca={epoca} conta={retrato.eu.conta} lugar={noMapa?.avisos} />
      </Suspense>}
      <FaixaDaLuta dados={avisoEncontroDoMestre ? { ...faixa, minhas: [] } : { ...faixa, minhas: [...faixa.minhas, ...controladas.map((d) => d.combatente)] }} onEncerrar={encerrar} enviando={enviando} semTurno={!ehJogador} acoes={botaoPainel} lugar={noMapa?.barra} />
      {avisos && (noMapa?.avisos ? createPortal(<div className="ec-avisos">{avisos}</div>, noMapa.avisos) : <div className="afty-ficha ec-raiz sl-avisos">{avisos}</div>)}
      {noMapa?.painel && painelDaSala && createPortal(painelDaSala, noMapa.painel)}
      {/* Embaixo do mapa inteiro a página não recebe foco. */}
      <div className="sl-corpo" data-painel={painelAberto ? "aberto" : "fechado"} inert={noMapa ? "" : undefined}>
        <div className="sl-principal" data-ficha={fichaAberta || colega ? "sim" : undefined}>{principal}</div>
        {!noMapa && painelDaSala && <div className="afty-ficha ec-raiz sl-painel-raiz" id="painel-da-sala">{painelDaSala}</div>}
      </div>
    </div>
  );
}

/* Quem não tem ficha (o Espectador) vê a ordem da luta no meio da página: a posição, o nome e a barra que o Mestre deixou ver. */
function NaLuta({ faixa }) {
  return (
    <section className="afty-card ec-secao" aria-label="Na Luta">
      <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><Swords aria-hidden="true" />Na Luta<small>{faixa.ordem.length}</small></h2></div>
      {faixa.ordem.length === 0 ? <Vazio icone={Swords} titulo="Ninguém na Luta Ainda" /> : (
        <ol className="sl-cartoes" aria-label="Ordem">
          {faixa.ordem.map((c) => (
            <li key={c.id} className="sl-cartao" data-vez={c.id === faixa.vezId ? "sim" : undefined}>
              <div className="sl-cartao-topo">
                <span className="ec-ini afty-valor" title="Posição na Ordem">{c.posicao}</span>
                <span className="sl-cartao-texto"><span className="sl-cartao-nome" title={c.nome}>{c.nome}</span></span>
                {c.id === faixa.vezId && <span className="afty-chip" data-afty-tom="destaque">Vez</span>}
              </div>
              {c.barra && c.barra.faixa == null && <BarraCurta tipo="pv" rotulo="PV" atual={c.barra.atual} max={c.barra.max} temp={c.barra.temp} />}
              {c.barra && c.barra.faixa != null && (
                <div className="sl-cartao-barras"><BarraCurta tipo="pv" rotulo="PV" atual={Math.round(c.barra.fracao * 100)} max={100} semNumero /><span className="sl-faixa-vida">{c.barra.rotulo}</span></div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Participantes({ retrato }) {
  const nomes = nomesDosMembros(retrato);
  const online = new Set(retrato.online ?? []);
  const ordem = { mestre: 0, jogador: 1, espectador: 2 };
  const membros = Object.values(retrato.membros ?? {}).filter((m) => !m.removido_em)
    .sort((a, b) => (ordem[a.papel] ?? 3) - (ordem[b.papel] ?? 3) || String(nomes[a.conta]).localeCompare(String(nomes[b.conta]), "pt-BR"));
  return (
    <section className="afty-card ec-secao" aria-label="Participantes">
      <div className="ec-secao-topo"><h2 className="afty-card-titulo" data-afty-linha><Users aria-hidden="true" />Participantes<small>{membros.length}</small></h2></div>
      <ul className="sl-membros">
        {membros.map((m) => (
          <li key={m.conta} className="sl-membro">
            <Avatar url={m.avatar} nome={m.nome} />
            <span className="sl-membro-texto">
              <span className="ec-fila-nome" title={m.nome}>{m.nome}{m.conta === retrato.eu?.conta ? " (Você)" : ""}</span>
              <span className="ec-fila-meta">
                {m.papel === "mestre" ? <span className="ec-estado"><Crown aria-hidden="true" />Mestre</span> : <span>{ROTULO_PAPEL[m.papel]}</span>}
                <PontoOnline online={online.has(m.conta)} />
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

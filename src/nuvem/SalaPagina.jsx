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
   `dev_vtt`, um dos aparelhos de Mestre projeta a vista de cada jogador (`useProjetorDaSala`, sala-projetor.js, T-55).

   `/Sala/Nova?encontro=<id>&grupo=<grupo>` abre a janela Abrir Sala de um Encontro do Mestre (o botão do cabeçalho do Encontro
   é a porta de todo dia, e este endereço serve a quem chega por link). */

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Users } from "lucide-react";

import { nuvemAtiva } from "./nuvem-config";
import { entrar, lerEstadoNuvem, ouvirNuvem } from "./nuvem-sync";
import * as rede from "./sala-rede";
import { abrirCliente, FASE } from "./sala-cliente";
import { comRegrasDoVtt, finalizarDoCriador, useSalaDoEncontro } from "./sala-encontro";
import { AVISOS_DA_FILA, criarListaDaSala, locaisDoEncontro, redeDaSala, transporteSupabase } from "./sala-lance";
import { MODELO_SALA, RECUSAS } from "../systems/afty/encontros/vtt/contrato-sala";
import { vttLigado } from "../systems/afty/encontros/vtt/telas/preferencia";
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
import { Casca, Presentes } from "./sala-ui/PecasSala";
import TelaDoJogador from "./sala-ui/TelaDoJogador";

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

/* Tudo do mapa chega por `import()`: a Sala sem `dev_vtt` não baixa nada dele. O Worker é o próprio sala-projetor.js. */
async function abrirProjetor({ salaId, conta, epoca }) {
  const [modulo, { espacosDoEncontro, tokensDoMapa }, { canonicoDaPrevia }, { depositoDoAparelho }] = await Promise.all([
    import("./sala-projetor"),
    import("../systems/afty/encontros/vtt/tokens"),
    import("../systems/afty/encontros/vtt/telas/previa-de-jogador"),
    import("../systems/afty/encontros/vtt/midia"),
  ]);
  const { rpc } = transporteSupabase();
  const transporte = modulo.transporteDoProjetor({ cliente: rede.cliente, rpc });
  /* O encaixe da máscara (T-69): o arquivo entra sozinho quando existir. Se ele existe e não carrega, o projetor não abre. */
  const carregarMascara = import.meta.glob("./sala-mascara.js")["./sala-mascara.js"];
  const { criarMascara } = carregarMascara ? await carregarMascara() : {};
  let projetor = null;
  const mascara = criarMascara?.({ salaId, transporte, pedirCiclo: (opcoes) => projetor?.pedir(opcoes) }) ?? null;
  projetor = modulo.criarProjetorDaSala({
    salaId, conta, epoca, transporte, tokensDoMapa, canonicoDaPrevia, mascara,
    lerManifestos: (shas) => depositoDoAparelho().manifestos(shas),
    calculo: modulo.criarCalculo({ criarWorker: () => new Worker(new URL("./sala-projetor.js", import.meta.url), { type: "module" }) }),
  });
  return {
    ...projetor,
    receberEstado: (estado) => projetor.receber(modulo.localDoEstado(estado, espacosDoEncontro)),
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
function useProjetorDaSala({ cliente, retrato, ligado, aoEstado }) {
  const [projetor, setProjetor] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const conta = retrato.eu?.conta ?? null;
  useEffect(() => {
    if (!ligado || !conta) return undefined;
    let vivo = true;
    let meu = null;
    abrirProjetor({ salaId: cliente.salaId, conta, epoca: cliente.ler().membros?.[conta]?.epoca_vista })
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
  }, [ligado, conta, cliente]);

  const estado = useSyncExternalStore(projetor?.ouvir ?? semOuvir, projetor?.ler ?? lerSemProjetor);
  /* O Encontro chama a cada render: só o que muda a conta (o Encontro, as sessões, as fichas, o derivado) vai adiante. */
  const ultimo = useRef([]);
  const receber = useCallback((e) => {
    aoEstado?.(e);
    if (!projetor || !e?.encontro) return;
    const partes = [projetor, e.encontro, e.sessoes, e.fichas, e.derivado];
    if (partes.every((p, i) => p === ultimo.current[i])) return;
    ultimo.current = partes;
    projetor.receberEstado(e);
  }, [aoEstado, projetor]);
  const previaDeJogador = useMemo(
    () => (projetor ? { participantes: projetor.participantesDoBanco(retrato.membros), delegacoes: estado.delegacoes } : undefined),
    [projetor, retrato.membros, estado.delegacoes],
  );
  const avisos = [
    falhou ? RECUSAS.ATUALIZE_A_PAGINA : estado.aviso,
    estado.semImagem ? projetor.AVISO_SEM_IMAGEM : null,
    ...estado.contas.map((c) => `${c.aviso}: ${c.nome}`),
  ].filter(Boolean);
  return { receber, previaDeJogador, avisos };
}

/* ---------- o Mestre ---------- */

function MestreNaSala({ cliente, lista, encontroId, onVoltar, loja = null, lerSessaoLocal = null }) {
  const { sala, fechar, retrato, falhas, tentarDeNovo } = useSalaDoEncontro({ cliente, lista, encontroId, loja, lerSessaoLocal });
  const [controles, setControles] = useState(false);
  const [vtt] = useState(() => vttLigado());
  const projetor = useProjetorDaSala({ cliente, retrato, ligado: !!loja && vtt, aoEstado: sala.aoEstado });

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
      {projetor.avisos.map((texto) => <Aviso key={texto}>{texto}</Aviso>)}
      {falhas.length > 0 && (
        <Aviso papel="alert" acao={<button type="button" className="afty-botao" onClick={tentarDeNovo}>Tentar de Novo</button>}>
          Não Foi Possível Gravar na Sala: {falhas.map((f) => f.onde).join(", ")}
        </Aviso>
      )}
    </>
  );
  const painel = <RegistroDaSala retrato={retrato} cliente={cliente} podeEscrever comEscondida />;

  return (
    <>
      <EncontroTela
        encontroId={encontroId} lista={lista} onVoltar={onVoltar} onDuplicar={() => {}}
        sala={{
          ...sala, modelo2: !!loja, cliente, retrato, acoesTopo, avisos, painel, membros: retrato.membros, semConexao,
          aoEstado: projetor.receber, previaDeJogador: projetor.previaDeJogador,
        }}
      />
      {controles && <ControlesDaSala retrato={retrato} cliente={cliente} onFechar={() => setControles(false)} onFecharSala={fechar} />}
    </>
  );
}

/* O Mestre numa Sala do modelo 2: a lista da Sala nasce no efeito (o StrictMode monta duas vezes) e morre com a tela. */
function MestreNaSalaDoBanco({ cliente, listaLocal, salaId, grupo, onVoltar }) {
  const [loja, setLoja] = useState(null);
  useEffect(() => {
    const local = listaLocal.encontros.find((e) => e.sala?.id === salaId) ?? null;
    const l = criarListaDaSala({
      salaId, cliente, rede: redeDaSala(), grupo, locais: locaisDoEncontro(local), lerSessaoLocal: local ? lerDaLoja : null,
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
    loja.publicar(comRegrasDoVtt(local)).catch((e) => setErro(e?.codigo ?? "Falha na Sala"));
  }, [vista.carregado, encontro, local, loja]);
  if (!encontro) {
    return <Casca titulo="Sala" onVoltar={onVoltar}>{erro ? <Aviso>{erro}</Aviso> : <Vazio titulo="Sala Abrindo" />}</Casca>;
  }
  return <MestreNaSala cliente={cliente} lista={vista} encontroId={encontro.id} onVoltar={onVoltar} loja={loja} lerSessaoLocal={local ? lerDaLoja : null} />;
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
function SalaFechadaDeFora({ salaId, grupo, codigo, onVoltar }) {
  const lista = useListaDeEncontros(grupo);
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let vivo = true;
    recuperarSalasFechadas({ importarPorGrupo: { [grupo]: lista.importar } }).catch(() => {}).finally(() => { if (vivo) setPronto(true); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grupo]);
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
  return <TelaDoJogador {...props} />;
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
          // A volta leva sempre o número do cliente (`p_build`), com ou sem `dev_vtt` (Onda 7): o banco recusa o Mestre de
          // cliente velho no modelo 2, e o build atualizado sem a chave conduz pela Visão Compacta.
          const r = await rede.entrarNaSala(codigo, null, ver.papel === "espectador" ? "espectador" : "jogador");
          if (vivo) setInfo({ salaId: r.sala_id, grupo: ver.grupo, papel: r.papel });
          return;
        }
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

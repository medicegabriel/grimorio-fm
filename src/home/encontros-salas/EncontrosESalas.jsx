import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DoorOpen } from "lucide-react";

import "../../systems/afty/ficha/ficha.css";
import "../../systems/afty/encontros/encontro-g2.css";
import "./encontros-salas.css";
import { nuvemAtiva } from "../../nuvem/nuvem-config";
import { lerEstadoNuvem, ouvirNuvem } from "../../nuvem/nuvem-sync";
import { AVISOS_RECUPERACAO, dispensarAviso, estadoDaRecuperacao, ouvirRecuperacao } from "../../nuvem/sala-recuperacao";
import { CHAVE_LISTA, lerListaCrua } from "../../systems/afty/encontros/listas";
import { guardarOrigemDaSala } from "../../systems/afty/encontros/rota-encontros";
import { contagem } from "../../systems/afty/encontros/telas/pecas-dados";
import { Aviso, Confirmar } from "../../systems/afty/encontros/telas/pecas-encontro";
import CriarSala from "./CriarSala";
import { MinhasSalas, SalasSemConta } from "./SecaoDeSalas";
import SecaoDeEncontros, { MoverParaPasta } from "./SecaoDeEncontros";
import { lerRascunho } from "./criar-sala";
import { fecharPelaAba, recuperarPelaAba } from "./fechar-sala";
import { emMb, encontroDaSala, encontrosSemSala, montarSalas } from "./minhas-salas";
import { Uso } from "./pecas";
import { useMinhasSalas } from "./usar-minhas-salas";

/**
 * ============================================================
 * ENCONTROS E SALAS (2026-12-28, composição B aprovada pelo autor)
 * ============================================================
 * A aba única do site para os dois: as Salas da conta em cima, os Encontros sem Sala embaixo. Vale em /Jogador, /Criatura e /Afty. A
 * Era de Ouro e o Eclesiastes seguem na `ListaDeEncontros`.
 *
 * As Salas são da CONTA (todas as rotas somam no mesmo limite) e os Encontros são da ROTA. O cartão da Sala aberta mostra o Encontro
 * dela, e por isso ele sai da lista de baixo.
 * ============================================================
 */

const MINUTO = 60000;
const ENTRANDO = new Set(["sincronizando", "entrando"]);

function useAgora() {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), MINUTO); return () => clearInterval(t); }, []);
  return agora;
}

function UsoDaConta({ conta }) {
  const { usado, limite, emAbertas, emFechadas } = conta;
  return (
    <Uso rotulo="Armazenamento da Conta" usado={usado} limite={limite} fatias={[{ bytes: emAbertas, tom: "aberta" }, { bytes: emFechadas, tom: "fechada" }]}>
      {usado > 0 && (
        <p className="es-legenda">
          {emAbertas > 0 && <span><i data-tom="aberta" />Abertas {emMb(emAbertas)}</span>}
          {emFechadas > 0 && <span><i data-tom="fechada" />Fechadas {emMb(emFechadas)}</span>}
        </p>
      )}
    </Uso>
  );
}

export default function EncontrosESalas({ lista, onAbrir }) {
  const nuvem = useSyncExternalStore(ouvirNuvem, lerEstadoNuvem);
  const recuperacoes = useSyncExternalStore(ouvirRecuperacao, estadoDaRecuperacao);
  const usuario = nuvemAtiva ? nuvem.usuario : null;
  const entrando = nuvemAtiva && !usuario && ENTRANDO.has(nuvem.fase);
  const salas = useMinhasSalas(usuario?.id ?? null);
  const agora = useAgora();
  const { encontros, grupo } = lista;

  const montadas = useMemo(() => {
    // As outras rotas, lidas do aparelho: a Sala delas também ocupa uma vaga da conta.
    const listas = { [grupo]: encontros };
    for (const [g, chave] of Object.entries(CHAVE_LISTA)) if (g !== grupo) listas[g] = lerListaCrua(chave) ?? [];
    return montarSalas({ ...salas.dados, conta: usuario?.id ?? null, acharEncontro: (id, g) => encontroDaSala(listas, id, g) });
  }, [salas.dados, usuario?.id, encontros, grupo]);
  const semSala = useMemo(() => encontrosSemSala(encontros, montadas.abertas), [encontros, montadas.abertas]);

  /* ---------- os diálogos ---------- */
  const [criando, setCriando] = useState(null); // { nome, encontroId }
  const [movendo, setMovendo] = useState(null); // ids
  const [aApagar, setAApagar] = useState(null); // { encontro, sala } ou { varios, depois }
  const [aFechar, setAFechar] = useState(null); // a Sala
  const [lutando, setLutando] = useState(null); // a Sala que não fechou porque há combate
  const [falha, setFalha] = useState(null);
  const [recuperando, setRecuperando] = useState(null);
  const [motivos, setMotivos] = useState({});

  // De volta do login, o Criar Sala reabre com o que já estava escrito.
  const logado = !!usuario;
  useEffect(() => {
    if (!logado) return;
    const rascunho = lerRascunho(grupo);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (rascunho) setCriando((atual) => atual ?? rascunho);
  }, [logado, grupo]);

  // Quem a recuperação automática trouxe de volta muda a lista de Salas Fechadas.
  const { recarregar } = salas;
  const { rodando } = recuperacoes;
  const trazidas = recuperacoes.recuperados.length;
  useEffect(() => { if (trazidas && !rodando) recarregar(); }, [trazidas, rodando, recarregar]);

  const entrarNaSala = (codigo) => { guardarOrigemDaSala(codigo, location.pathname); location.assign(`/Sala/${codigo}`); };
  const acoes = {
    abrirEncontro: onAbrir,
    novoEncontro: (pastaId) => { const novo = lista.criar({ pastaId }); if (novo) onAbrir(novo.id); },
    mover: setMovendo,
    duplicar: lista.duplicar,
    apagar: (encontro, sala = null) => setAApagar({ encontro, sala }),
    apagarVarios: (varios, depois) => setAApagar({ varios, depois }),
    abrirSala: (e) => setCriando({ nome: e.nome, encontroId: e.id }),
    entrarNaSala,
    fecharSala: setAFechar,
  };
  const fechar = async (sala) => {
    setAFechar(null);
    setFalha(null);
    try {
      await fecharPelaAba({ sala, lista: () => lista });
    } catch (e) {
      if (e?.codigo === "Luta em Andamento") setLutando(sala); else setFalha(e?.codigo ?? "Falha ao Fechar");
    }
    recarregar();
  };
  const recuperar = async (sala) => {
    setRecuperando(sala.id);
    setMotivos((m) => ({ ...m, [sala.id]: null }));
    const motivo = await recuperarPelaAba({ sala, lista: () => lista });
    setMotivos((m) => ({ ...m, [sala.id]: motivo }));
    setRecuperando(null);
    recarregar();
  };

  const recusados = lista.migracao?.recusados?.length ?? 0;
  const motivosDasSalas = { ...Object.fromEntries(recuperacoes.aRecuperar.map((r) => [r.salaId, r.motivo])), ...motivos };
  // A Sala do Encontro pode estar aberta e a tela ainda não saber (sem conta, sem rede, ou ainda lendo).
  const temSala = (e) => nuvemAtiva && !!e.sala?.id && !e.sala.fechadaEm && !salas.lida;

  return (
    <div className="afty-ficha ec-raiz es-raiz" data-tela="lista">
      <main className="es-conteudo">
        <header className="es-topo">
          <h1>Encontros e Salas</h1>
          {montadas.conta && <UsoDaConta conta={montadas.conta} />}
        </header>

        <div className="es-avisos">
          {recuperacoes.recuperados.map(({ salaId, nome }) => (
            <Aviso key={salaId} tom="neutro" icone={DoorOpen} onFechar={() => dispensarAviso(salaId)}>{AVISOS_RECUPERACAO.RECUPERADO} ({nome})</Aviso>
          ))}
          {falha && <Aviso papel="alert" onFechar={() => setFalha(null)}>{falha}</Aviso>}
          {lutando && (
            <Aviso papel="alert" onFechar={() => setLutando(null)} acao={<button type="button" className="es-b" onClick={() => entrarNaSala(lutando.codigo)}>Entrar na Sala</button>}>
              Luta em Andamento ({lutando.nome})
            </Aviso>
          )}
          {lista.semGravar && <Aviso papel="alert">Não Foi Possível Gravar: o que mudar agora se perde ao recarregar</Aviso>}
          {lista.ilegivel && <Aviso papel="alert">A Lista de Encontros está ilegível e ficou só para leitura</Aviso>}
          {recusados > 0 && <Aviso>{contagem(recusados, "Ficha de Outro Grimório Ficou", "Fichas de Outro Grimório Ficaram")} Fora dos Encontros Trazidos</Aviso>}
        </div>

        {nuvemAtiva && (usuario || entrando ? (
          <MinhasSalas
            salas={montadas} estado={{ ...salas, carregando: salas.carregando || entrando }} agora={agora} daListaAtual={(s) => s.encontroGrupo === grupo && !lista.ilegivel}
            recuperacao={{ salaId: recuperando, motivos: motivosDasSalas, recuperar }} acoes={acoes} onCriar={() => setCriando({})}
          />
        ) : <SalasSemConta onCriar={() => setCriando({})} />)}

        <SecaoDeEncontros lista={lista} encontros={semSala} acoes={acoes} temSala={temSala} podeAbrirSala={nuvemAtiva ? !(salas.lida && montadas.limite) && !lista.ilegivel : null} />
      </main>

      {criando && (
        <CriarSala
          key={criando.encontroId ?? "nova"} lista={lista} inicial={criando} logado={logado} abertas={montadas.abertas.length} limite={montadas.limiteAbertas}
          encontros={semSala.filter((e) => e.status !== "finalizado" && !temSala(e))} onFechar={() => setCriando(null)} onFalha={recarregar}
        />
      )}
      {movendo && <MoverParaPasta lista={lista} ids={movendo} onFechar={() => setMovendo(null)} />}
      {aFechar && (
        <Confirmar titulo={`Fechar ${aFechar.nome}?`} rotulo="Fechar Sala" onCancelar={() => setAFechar(null)} onConfirmar={() => fechar(aFechar)}>
          <p className="ec-texto">O link para de abrir. O Encontro fica Finalizado na lista de todos, com o Registro.</p>
        </Confirmar>
      )}
      {aApagar && (
        <Confirmar
          titulo={aApagar.varios ? `Apagar ${contagem(aApagar.varios.length, "Encontro", "Encontros")}?` : `Apagar ${aApagar.encontro.nome}?`} rotulo="Apagar"
          onCancelar={() => setAApagar(null)}
          onConfirmar={() => {
            if (aApagar.varios) { lista.removerVarios(aApagar.varios); aApagar.depois(); } else lista.remover(aApagar.encontro.id);
            setAApagar(null);
          }}
        >
          <p className="ec-texto">
            {aApagar.varios ? "Os Encontros somem com o Registro deles." : `${contagem(aApagar.encontro.combatentes.length, "Combatente", "Combatentes")} e o Registro somem.`}
            {aApagar.sala && " A Sala continua aberta."}
          </p>
        </Confirmar>
      )}
    </div>
  );
}

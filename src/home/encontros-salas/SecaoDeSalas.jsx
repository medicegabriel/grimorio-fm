import { useRef, useState } from "react";
import {
  Clock, Copy, DoorClosed, DoorOpen, Eye, FolderInput, LogIn, MonitorOff, Pencil, Plus, Trash2, Crown, UserRound, CopyPlus,
} from "lucide-react";

import { entrar } from "../../nuvem/nuvem-sync";
import { ROTULO_PAPEL, codigoDoTexto, copiarTexto, linkDaSala } from "../../nuvem/sala-ui/sala-ui-dados";
import { guardarOrigemDaSala } from "../../systems/afty/encontros/rota-encontros";
import { cheio, emMb, fechaEmTexto, someEmTexto } from "./minhas-salas";
import { AvisoCurto, BotaoDeCopiar, MenuDoCartao, MetaDoEncontro, Uso, Vagas } from "./pecas";

const irParaASala = (codigo) => { guardarOrigemDaSala(codigo, location.pathname); location.assign(`/Sala/${codigo}`); };

const ICONE_DO_PAPEL = { mestre: Crown, jogador: UserRound, espectador: Eye };
const FORA = "Encontro Fora Deste Aparelho";

function BotaoCriar({ grande = false, ...resto }) {
  return <button type="button" className={`es-b${grande ? " es-b-grande" : ""}`} data-tom="principal" {...resto}><Plus aria-hidden="true" />Criar Sala</button>;
}

/* ---------- a Sala aberta ---------- */

function SalaAberta({ sala, daLista, agora, acoes }) {
  const { encontro } = sala;
  const semEspaco = cheio(sala.usado, sala.limite);
  const fecha = fechaEmTexto(sala.fechaEm, agora);
  /* Na Sala com mapa o Encontro de verdade é o do banco: o que se mexesse na cópia do aparelho se perderia no fechamento. */
  const itens = [
    ...(encontro && daLista ? [
      sala.modelo !== 2 && { rotulo: "Preparar Encontro", Icone: Pencil, onClick: () => acoes.abrirEncontro(encontro.id) },
      { rotulo: "Mover para Pasta", Icone: FolderInput, onClick: () => acoes.mover([encontro.id]) },
      { rotulo: "Duplicar Encontro", Icone: CopyPlus, onClick: () => acoes.duplicar(encontro.id) },
      "-",
    ].filter(Boolean) : []),
    { rotulo: "Fechar Sala", Icone: DoorClosed, onClick: () => acoes.fecharSala(sala) },
    encontro && daLista ? { rotulo: "Apagar Encontro", Icone: Trash2, onClick: () => acoes.apagar(encontro, sala) } : null,
  ];
  return (
    <article className="es-caixa es-cartao es-sala" aria-label={sala.nome}>
      <div className="es-cartao-topo">
        <h3 className="es-nome" title={sala.nome}>{sala.nome}</h3>
        <MenuDoCartao nome={sala.nome} itens={itens} />
        {encontro ? <MetaDoEncontro encontro={sala.luta ?? encontro} /> : <p className="es-meta"><span><MonitorOff aria-hidden="true" />{FORA}</span></p>}
      </div>
      <div className="es-codigo-linha">
        <span className="es-codigo" aria-label={`Código ${sala.codigo}`}>{sala.codigo}</span>
        {fecha && <p className="es-meta"><span><Clock aria-hidden="true" />{fecha}</span></p>}
      </div>
      {sala.usado != null && sala.limite > 0 && <Uso rotulo="Armazenamento" usado={sala.usado} limite={sala.limite} fatias={[{ bytes: sala.usado, tom: semEspaco ? "aviso" : "aberta" }]} />}
      {semEspaco && <AvisoCurto>Sala sem Espaço</AvisoCurto>}
      <div className="es-acoes">
        <button type="button" className="es-b" data-tom="escolhido" onClick={() => irParaASala(sala.codigo)}><DoorOpen aria-hidden="true" />Entrar na Sala</button>
        <BotaoDeCopiar Icone={Copy} copiar={() => copiarTexto(linkDaSala(sala.codigo))}>Copiar Convite</BotaoDeCopiar>
      </div>
    </article>
  );
}

/* ---------- as fechadas e as de outros Mestres ---------- */

function SalaFechada({ sala, agora, motivo, ocupada, onRecuperar }) {
  const some = someEmTexto(sala.apagaEm, agora);
  return (
    <li className="es-linha">
      <div>
        <strong title={sala.nome}>{sala.nome}</strong>
        <p className="es-meta">
          {sala.usado != null && <span>{emMb(sala.usado)}</span>}
          {some && <span><Clock aria-hidden="true" />{some}</span>}
          {sala.apagando && <span>Apagando Imagens</span>}
        </p>
        {!sala.encontro && <p className="es-meta"><span><MonitorOff aria-hidden="true" />{FORA}</span></p>}
        {motivo && <AvisoCurto papel="alert">{motivo}</AvisoCurto>}
      </div>
      {sala.recuperavel && <button type="button" className="es-b" disabled={!!ocupada} onClick={() => onRecuperar(sala)}>{ocupada === sala.id ? "Recuperando" : "Recuperar"}</button>}
    </li>
  );
}

function SalaDeOutro({ sala }) {
  const Icone = ICONE_DO_PAPEL[sala.papel] ?? UserRound;
  return (
    <li className="es-linha">
      <div>
        <strong title={sala.nome}>{sala.nome}</strong>
        <p className="es-meta"><span><Icone aria-hidden="true" />{ROTULO_PAPEL[sala.papel] ?? "Jogador"}</span><span className="es-codigo-curto">{sala.codigo}</span></p>
      </div>
      <button type="button" className="es-b" data-tom="escolhido" onClick={() => irParaASala(sala.codigo)} aria-label={`Entrar em ${sala.nome}`}>Entrar</button>
    </li>
  );
}

/* ---------- entrar com código ---------- */

function EntrarComCodigo() {
  const campo = useRef(null);
  const [invalido, setInvalido] = useState(false);
  const entrarNela = (ev) => {
    ev.preventDefault();
    const codigo = codigoDoTexto(campo.current.value);
    if (codigo) { irParaASala(codigo); return; }
    setInvalido(true);
    campo.current.focus();
  };
  return (
    <form className="es-caixa es-entrar" onSubmit={entrarNela}>
      <label htmlFor="es-codigo">Entrar com Código ou Link</label>
      <div>
        <input id="es-codigo" ref={campo} className="es-campo" placeholder="Ex. K7QX2M" autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go"
          aria-invalid={invalido || undefined} aria-describedby={invalido ? "es-codigo-erro" : undefined} onChange={() => setInvalido(false)} />
        <button type="submit" className="es-b">Continuar</button>
      </div>
      {invalido && <AvisoCurto id="es-codigo-erro" papel="alert">Código ou Link Inválido</AvisoCurto>}
    </form>
  );
}

/* ---------- a seção ---------- */

/** Sem conta: o Criar Sala, o login e o código. */
export function SalasSemConta({ onCriar }) {
  return (
    <section className="es-secao" aria-label="Salas">
      <div className="es-duas">
        <div className="es-caixa es-conta">
          <BotaoCriar grande onClick={() => onCriar()} />
          <p className="es-precisa"><DoorOpen aria-hidden="true" />Salas Precisam de Conta</p>
          <div className="es-acoes">
            <button type="button" className="es-b" onClick={() => entrar("google")}><LogIn aria-hidden="true" />Entrar com Google</button>
            <button type="button" className="es-b" onClick={() => entrar("discord")}><LogIn aria-hidden="true" />Entrar com Discord</button>
          </div>
        </div>
        <EntrarComCodigo />
      </div>
    </section>
  );
}

export function MinhasSalas({ salas, estado, daListaAtual, agora, recuperacao, acoes, onCriar }) {
  const { abertas, fechadas, jogo, limite, limiteAbertas } = salas;
  const semVaga = estado.lida && limite;
  return (
    <section className="es-secao" aria-labelledby="es-minhas-salas" aria-busy={estado.carregando || undefined}>
      <div className="es-titulo">
        <h2 id="es-minhas-salas">Minhas Salas</h2>
        {estado.lida && <Vagas abertas={abertas.length} limite={limiteAbertas} />}
        {estado.carregando && <p className="es-suave" role="status">Carregando</p>}
      </div>
      {estado.erro && (
        <div className="es-titulo">
          <AvisoCurto papel="alert">{estado.erro}</AvisoCurto>
          <button type="button" className="es-b" onClick={estado.recarregar}>Tentar de Novo</button>
        </div>
      )}
      {semVaga && <div className="es-titulo es-cheio"><AvisoCurto>Limite de Salas Abertas</AvisoCurto><BotaoCriar disabled /></div>}
      <div className="es-duas" data-so-criar={abertas.length ? undefined : "sim"}>
        {abertas.map((s) => <SalaAberta key={s.id} sala={s} daLista={daListaAtual(s)} agora={agora} acoes={acoes} />)}
        {!semVaga && <div className="es-vaga"><BotaoCriar grande onClick={() => onCriar()} /></div>}
      </div>
      {(fechadas.length > 0 || jogo.length > 0) && (
        <div className="es-duas">
          {fechadas.length > 0 && (
            <div className="es-caixa es-coluna">
              <h2>Salas Fechadas <small>{fechadas.length}</small></h2>
              <ul>{fechadas.map((s) => <SalaFechada key={s.id} sala={s} agora={agora} motivo={recuperacao.motivos[s.id]} ocupada={recuperacao.salaId} onRecuperar={recuperacao.recuperar} />)}</ul>
            </div>
          )}
          {jogo.length > 0 && (
            <div className="es-caixa es-coluna">
              <h2>Salas em que Jogo <small>{jogo.length}</small></h2>
              <ul>{jogo.map((s) => <SalaDeOutro key={s.id} sala={s} />)}</ul>
            </div>
          )}
        </div>
      )}
      <EntrarComCodigo />
    </section>
  );
}

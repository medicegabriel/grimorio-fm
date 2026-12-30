import { useEffect, useId, useRef, useState } from "react";
import { DoorOpen, Eye, EyeOff, LogIn, Plus } from "lucide-react";

import { entrar } from "../../nuvem/nuvem-sync";
import * as rede from "../../nuvem/sala-rede";
import { abrirSalaDoEncontro } from "../../nuvem/sala-encontro";
import { guardarOrigemDaSala } from "../../systems/afty/encontros/rota-encontros";
import { Aviso, Dialogo } from "../../systems/afty/encontros/telas/pecas-encontro";
import { NOME_PADRAO, SENHA_MAXIMA, SENHA_MINIMA, criarSalaEmUmPasso, esquecerRascunho, guardarRascunho, senhaValida } from "./criar-sala";
import { Escolha, Vagas } from "./pecas";

const abrir = (args) => abrirSalaDoEncontro({ ...args, criarSala: rede.criarSala, verSala: rede.verSala });

/**
 * O diálogo Criar Sala: nome, senha e o Encontro opcional, e a pessoa entra direto na Sala. Sem conta, a senha dá lugar ao login, e o
 * diálogo volta aberto depois dele com o nome e o Encontro. `encontros` são os que podem ganhar Sala.
 */
export default function CriarSala({ lista, encontros, inicial, logado, abertas, limite, onFechar, onFalha }) {
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [encontroId, setEncontroId] = useState(() => (encontros.some((e) => e.id === inicial.encontroId) ? inicial.encontroId : ""));
  const [senha, setSenha] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState(null);
  const [criando, setCriando] = useState(false);
  const trava = useRef(false);
  const pendente = useRef({});
  const nomeEscrito = useRef(!!inicial.nome);
  const viva = useRef(lista);
  useEffect(() => { viva.current = lista; });
  const id = useId();

  const fechar = () => { if (trava.current) return; esquecerRascunho(); onFechar(); };
  const escolherEncontro = (novo) => {
    setEncontroId(novo);
    const e = encontros.find((x) => x.id === novo);
    if (e) { setNome(e.nome); nomeEscrito.current = false; } else if (!nomeEscrito.current) setNome("");
  };
  const comConta = (provedor) => {
    guardarRascunho({ nome, encontroId: encontroId || null, grupo: lista.grupo });
    entrar(provedor);
  };
  const criar = async (ev) => {
    ev.preventDefault();
    if (!logado || !senhaValida(senha) || trava.current) return;
    trava.current = true;
    setCriando(true);
    setErro(null);
    try {
      const r = await criarSalaEmUmPasso({
        lista: viva.current, nome, senha, encontroId: encontroId || null, pendente: pendente.current, abrir, fechar: rede.fecharSala,
      });
      esquecerRascunho();
      guardarOrigemDaSala(r.codigo, location.pathname);
      location.assign(`/Sala/${r.codigo}`);
    } catch (e) {
      trava.current = false;
      setCriando(false);
      setErro(e?.codigo ?? "Falha ao Criar");
      onFalha();
    }
  };

  return (
    <Dialogo
      titulo="Criar Sala" onFechar={fechar} largura="460px"
      rodape={logado ? (
        <>
          <Vagas abertas={abertas} limite={limite} />
          <button type="button" className="es-b" onClick={fechar} disabled={criando}>Cancelar</button>
          <button type="submit" form={`${id}-form`} className="es-b" data-tom="principal" disabled={!senhaValida(senha) || criando}>
            <Plus aria-hidden="true" />{criando ? "Criando" : "Criar Sala"}
          </button>
        </>
      ) : (
        <>
          <button type="button" className="es-b" data-tom="principal" onClick={() => comConta("google")}><LogIn aria-hidden="true" />Entrar com Google</button>
          <button type="button" className="es-b" onClick={() => comConta("discord")}><LogIn aria-hidden="true" />Entrar com Discord</button>
        </>
      )}
    >
      {erro && <Aviso papel="alert" onFechar={() => setErro(null)}>{erro}</Aviso>}
      <form id={`${id}-form`} className="es-form" onSubmit={criar}>
        <div className="es-cp">
          <label htmlFor={`${id}-nome`}>Nome</label>
          <input id={`${id}-nome`} className="es-campo" value={nome} maxLength={80} autoComplete="off" placeholder={NOME_PADRAO} data-foco-inicial={inicial.encontroId && logado ? undefined : ""}
            disabled={criando} onChange={(e) => { nomeEscrito.current = true; setNome(e.target.value); }} />
        </div>
        {logado && (
          <div className="es-cp">
            <span className="es-cp-topo"><label htmlFor={`${id}-senha`}>Senha</label><small id={`${id}-minimo`}>Mínimo de {SENHA_MINIMA} Caracteres</small></span>
            <span className="es-senha">
              <input id={`${id}-senha`} className="es-campo" type={mostrar ? "text" : "password"} value={senha} maxLength={SENHA_MAXIMA} autoComplete="new-password"
                aria-describedby={`${id}-minimo`} data-foco-inicial={inicial.encontroId ? "" : undefined} disabled={criando} onChange={(e) => setSenha(e.target.value)} />
              <button type="button" className="es-b es-b-icone" onClick={() => setMostrar((v) => !v)} aria-pressed={mostrar}
                aria-label={mostrar ? "Esconder a Senha" : "Mostrar a Senha"} title={mostrar ? "Esconder a Senha" : "Mostrar a Senha"}>
                {mostrar ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </span>
          </div>
        )}
        <div className="es-cp">
          <span className="es-cp-topo"><span>Encontro</span><small>Opcional</small></span>
          <Escolha rotulo="Encontro" value={encontroId} disabled={criando} onChange={(e) => escolherEncontro(e.target.value)}>
            <option value="">{NOME_PADRAO}</option>
            {encontros.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </Escolha>
        </div>
        {!logado && <p className="es-precisa"><DoorOpen aria-hidden="true" />Salas Precisam de Conta</p>}
      </form>
    </Dialogo>
  );
}

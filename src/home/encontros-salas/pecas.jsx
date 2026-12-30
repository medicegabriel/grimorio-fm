import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, MoreVertical } from "lucide-react";

import FolhaInferior from "../../celular/FolhaInferior";
import { useCelular } from "../../celular/usar-celular";
import { LADO_PECA, contagem } from "../../systems/afty/encontros/telas/pecas-dados";
import { STATUS } from "../../systems/afty/encontros/telas/lista-na-tela";
import { emMb, fatia, ladosDoEncontro } from "./minhas-salas";

/* As peças da aba Encontros e Salas (2026-12-28). Cor só pelos `--central-*` do site. */

export const CONSULTA_ESTREITA = "(max-width: 760px)";

export function AvisoCurto({ children, papel, id }) {
  return <p className="es-aviso" id={id} role={papel}><AlertTriangle aria-hidden="true" />{children}</p>;
}

/** O rótulo, o usado de quanto cabe e a barra. `fatias` é `[{ bytes, tom }]`. */
export function Uso({ rotulo, usado, limite, fatias, children }) {
  return (
    <div className="es-uso">
      <p className="es-uso-linha"><span>{rotulo}</span><b>{emMb(usado)} de {emMb(limite)}</b></p>
      <div className="es-barra" role="img" aria-label={`${emMb(usado)} de ${emMb(limite)}`}>
        {fatias.map(({ bytes, tom }) => (bytes > 0 ? <i key={tom} data-tom={tom} style={{ width: `${fatia(bytes, limite)}%` }} /> : null))}
      </div>
      {children}
    </div>
  );
}

/** As vagas de Sala e "1 de 2 Salas Abertas". Sem o limite do banco, só a contagem. */
export function Vagas({ abertas, limite }) {
  if (limite == null) return <p className="es-contagem">{contagem(abertas, "Sala Aberta", "Salas Abertas")}</p>;
  return (
    <p className="es-contagem">
      {limite <= 8 && <span className="es-vagas" aria-hidden="true">{Array.from({ length: limite }, (_, i) => <i key={i} data-cheia={i < abertas ? "sim" : undefined} />)}</span>}
      {abertas} de {contagem(limite, "Sala Aberta", "Salas Abertas")}
    </p>
  );
}

/** Estado, rodada e quantos de cada lado. */
export function MetaDoEncontro({ encontro, children }) {
  const s = STATUS[encontro.status] ?? STATUS.planejando;
  const Icone = s.icone;
  const lados = ladosDoEncontro(encontro);
  return (
    <p className="es-meta">
      <span><Icone aria-hidden="true" />{s.rotulo}</span>
      {encontro.status === "ativo" && <span>Rodada {encontro.rodada}</span>}
      {lados.length ? lados.map(([lado, n]) => <span key={lado}>{contagem(n, LADO_PECA[lado].rotulo, LADO_PECA[lado].plural)}</span>) : <span>Sem Combatentes</span>}
      {children}
    </p>
  );
}

/** Um `select` do aparelho com o desenho do site. */
export function Escolha({ rotulo, children, ...resto }) {
  return <span className="es-escolha"><select className="es-campo" aria-label={rotulo} title={rotulo} {...resto}>{children}</select><ChevronDown aria-hidden="true" /></span>;
}

/* ---------- o menu do cartão ---------- */

const ITENS = '[role="menuitem"]:not(:disabled)';

function ListaDoMenu({ itens, aoEscolher }) {
  return itens.map((item) => {
    if (!item) return null;
    if (item === "-") return <hr key="separador" />;
    const { rotulo, Icone, onClick, desabilitado } = item;
    return (
      <button key={rotulo} type="button" role="menuitem" disabled={desabilitado} onClick={() => aoEscolher(onClick)}>
        <Icone aria-hidden="true" />{rotulo}
      </button>
    );
  });
}

function Suspenso({ itens, rotulo, onFechar, aoEscolher, botao }) {
  const caixa = useRef(null);
  const fechar = useRef(onFechar);
  useEffect(() => { fechar.current = onFechar; });
  useEffect(() => {
    const el = caixa.current;
    el.querySelector(ITENS)?.focus();
    const fora = (e) => { if (!el.contains(e.target) && !botao.current?.contains(e.target)) fechar.current(); };
    const tecla = (e) => {
      if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); botao.current?.focus(); fechar.current(); return; }
      const alvos = [...el.querySelectorAll(ITENS)];
      const passo = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      const i = alvos.indexOf(document.activeElement);
      const proximo = passo ? alvos[(i + passo + alvos.length) % alvos.length] : { Home: alvos[0], End: alvos.at(-1) }[e.key];
      if (proximo) { e.preventDefault(); proximo.focus(); }
    };
    document.addEventListener("pointerdown", fora);
    document.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fora); document.removeEventListener("keydown", tecla); };
  }, [botao]);
  return <div ref={caixa} className="es-menu" role="menu" aria-label={rotulo}><ListaDoMenu itens={itens} aoEscolher={aoEscolher} /></div>;
}

/** O botão de três pontos. `itens` é `[{ rotulo, Icone, onClick }]`, com "-" para o traço. No celular abre na folha de baixo. */
export function MenuDoCartao({ nome, itens }) {
  const [aberto, setAberto] = useState(false);
  const estreita = useCelular(CONSULTA_ESTREITA);
  const botao = useRef(null);
  const fechar = () => setAberto(false);
  /* A folha do celular é uma entrada do histórico, e o que ela abre (um diálogo) também. O diálogo espera a da folha sair, senão ela
     ficaria morta por baixo e pediria um Voltar a mais. */
  const escolher = (acao) => {
    fechar();
    if (!estreita) { acao(); return; }
    let feito = false;
    const seguir = () => { if (feito) return; feito = true; window.removeEventListener("popstate", seguir); acao(); };
    window.addEventListener("popstate", seguir);
    setTimeout(seguir, 200);
  };
  const rotulo = `Mais Ações de ${nome}`;
  return (
    <div className="es-menu-caixa">
      <button ref={botao} type="button" className="es-b es-b-icone" aria-label={rotulo} title="Mais Ações" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <MoreVertical aria-hidden="true" />
      </button>
      {aberto && !estreita && <Suspenso itens={itens} rotulo={rotulo} onFechar={fechar} aoEscolher={escolher} botao={botao} />}
      {estreita && (
        <FolhaInferior aberta={aberto} onFechar={fechar} titulo={nome} dentro={aberto ? document.querySelector(".es-raiz") : null} classe="es-folha">
          <div role="menu" aria-label={rotulo}><ListaDoMenu itens={itens} aoEscolher={escolher} /></div>
        </FolhaInferior>
      )}
    </div>
  );
}

/** Um botão que diz "Copiado" por um instante. */
export function BotaoDeCopiar({ copiar, Icone, children }) {
  const [copiado, setCopiado] = useState(false);
  const espera = useRef(null);
  useEffect(() => () => clearTimeout(espera.current), []);
  return (
    <button type="button" className="es-b" onClick={async () => { await copiar(); setCopiado(true); clearTimeout(espera.current); espera.current = setTimeout(() => setCopiado(false), 1500); }}>
      {copiado ? <Check aria-hidden="true" /> : <Icone aria-hidden="true" />}<span role="status">{copiado ? "Copiado" : children}</span>
    </button>
  );
}

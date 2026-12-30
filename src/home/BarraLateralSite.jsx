import { lazy, Suspense, useId, useRef, useState } from "react";
import { ArrowUpRight, BookMarked, Crown, DoorOpen, Ghost, Heart, Home, LibraryBig, Menu, MessagesSquare, Swords, UserRound, X } from "lucide-react";
import { nuvemAtiva } from "../nuvem/nuvem-config";
import MarcaFichaFm from "./MarcaFichaFm";
import LogoApoiase from "./LogoApoiase";
import "./barra-lateral-site.css";

const ContaNuvem = lazy(() => import("../nuvem/ContaNuvem"));

const CAMPANHA_NA_APOIASE = "https://apoia.se/fichafm";

/* `guilda` (2026-12-05): na Era de Ouro a barra leva a própria mesa no lugar de Jogador e Criatura, que são outros produtos.
   Encontros e Salas são um item só (2026-12-28). A Era de Ouro ficou como estava, com os dois. O `#salas` da página inicial segue
   valendo. `grimorio`: no /Afty, a volta para a biblioteca dele, que não está no menu do site. */
export default function BarraLateralSite({ atual, inicio = "/", encontros = "/Criatura/Encontros", onEncontros, guilda = null, grimorio = null }) {
  const [aberto, setAberto] = useState(false);
  const botao = useRef(null);
  const id = useId();
  const inicioDasSecoes = atual === "inicio" ? "" : inicio;
  const grupos = [
    [
      { id: "inicio", rotulo: "Início", href: inicio, Icone: Home },
      ...(guilda ? [{ id: "eradeouro", rotulo: "Era de Ouro", href: guilda.href, Icone: Crown, onIr: guilda.onIr }] : [
        { id: "player", rotulo: "Jogador", href: "/Jogador", Icone: UserRound },
        { id: "criatura", rotulo: "Criatura", href: "/Criatura", Icone: Ghost },
        ...(grimorio ? [{ id: "grimorio", rotulo: "Grimório", href: grimorio.href, Icone: BookMarked, onIr: grimorio.onIr }] : []),
      ]),
      { id: "encontros", rotulo: guilda ? "Encontros" : "Encontros e Salas", href: encontros, Icone: Swords, onIr: onEncontros },
    ],
    [
      ...(guilda ? [{ id: "salas", rotulo: "Salas", href: inicioDasSecoes + "#salas", Icone: DoorOpen }] : []),
      { id: "livros", rotulo: "Livros e Regras", href: inicioDasSecoes + "#livros-e-regras", Icone: LibraryBig },
      { id: "comunidade", rotulo: "Comunidade", href: "/Comunidade", Icone: MessagesSquare },
      { id: "apoio" },
    ],
  ];

  function fecharComEscape(evento) {
    if (!aberto || evento.key !== "Escape") return;
    setAberto(false);
    botao.current?.focus();
  }

  function seguirLink(evento, onIr) {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    setAberto(false);
    if (!onIr) return;
    evento.preventDefault();
    onIr();
  }

  return (
    <aside className="barra-lateral-site" onKeyDown={fecharComEscape}>
      <MarcaFichaFm href={inicio} />
      <button type="button" className="barra-lateral-menu" ref={botao} aria-expanded={aberto} aria-controls={id}
        onClick={() => setAberto((valor) => !valor)}>
        {aberto ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />} Menu
      </button>
      <div id={id} className="barra-lateral-acessos" data-aberto={aberto}>
        <nav className="barra-lateral-navegacao" aria-label="Menu Principal">
          {grupos.map((grupo) => (
            <div className="barra-lateral-grupo" key={grupo[0].id}>
              {grupo.map(({ id: destino, rotulo, href, Icone, onIr }) => destino === "apoio" ? (
                /* O apoio ao site (2026-12-24), no lugar do antigo "Catarse". Abre a campanha em outra aba: nada da conta vai junto. */
                <a key={destino} className="barra-lateral-apoio" href={CAMPANHA_NA_APOIASE} target="_blank" rel="noopener noreferrer"
                  title="Apoie o Projeto" aria-label="Apoie o Projeto na APOIA.se (abre em outra aba)" onClick={() => setAberto(false)}>
                  <Heart aria-hidden="true" /><span>Apoie no <LogoApoiase /><ArrowUpRight aria-hidden="true" /></span>
                </a>
              ) : (
                <a key={destino} href={href} title={rotulo} aria-current={atual === destino ? "page" : undefined}
                  onClick={(evento) => seguirLink(evento, onIr)}>
                  <Icone aria-hidden="true" /><span>{rotulo}</span>
                </a>
              ))}
            </div>
          ))}
        </nav>
        {nuvemAtiva && (
          <div className="barra-lateral-conta">
            <Suspense fallback={null}><ContaNuvem lateral /></Suspense>
          </div>
        )}
      </div>
    </aside>
  );
}

import React, { useEffect, useMemo, useRef, useState } from "react";

/* ============================================================
   A LISTA DE ENCONTROS SEM O MOTOR NA ABERTURA (etapa E10 do app Era de Ouro, 2026-11-20)
   ============================================================
   O gancho da lista (`usar-lista-encontros.js`) entra pelo `modelo` e pelos motores, e com ele vinha o motor do Afty
   inteiro no pacote de abertura. Aqui o App recebe a lista por uma ponte sob demanda (`PonteDaLista.jsx`), que só baixa
   quando `quer` fica true (uma tela de Encontro, ou a busca das Salas fechadas com conta). O App nunca volta `quer` para
   false, para a lista não voltar a ser a de espera ao sair dos Encontros. Até a ponte chegar, a lista é a de espera abaixo:
   vazia, com `pronto` em false e as ações sem efeito.
   As telas que mexem na lista (a lista de Encontros e o Encontro) esperam o `pronto` com o Carregando.

   Devolve `[lista, ponte]`. A ponte é um elemento que o App desenha uma vez, em qualquer lugar.
   ============================================================ */

const PonteDaLista = React.lazy(() => import("../systems/afty/encontros/PonteDaLista"));
const AvisosDaRecuperacao = React.lazy(() => import("../nuvem/sala-ui/AvisosDaRecuperacao.jsx"));

const semEfeito = () => {};
const semResultado = () => null;

/** A lista enquanto a ponte não chega (e na rota da Sala, onde ela fica desligada). */
export function listaDeEspera(grupo) {
  return Object.freeze({
    grupo,
    pronto: false,
    encontros: [],
    pastas: [],
    ilegivel: false,
    pastasIlegiveis: false,
    migracao: null,
    semGravar: false,
    criar: semResultado,
    atualizar: semEfeito,
    importar: semEfeito,
    remover: semEfeito,
    removerVarios: semEfeito,
    duplicar: semResultado,
    moverParaPasta: semEfeito,
    moverVarios: semEfeito,
    reordenar: semEfeito,
    criarPasta: semResultado,
    renomearPasta: semEfeito,
    removerPasta: semEfeito,
  });
}

export function useListaAdiada(grupo, { ativo = true, quer = false } = {}) {
  const [viva, setViva] = useState(null);
  const espera = useMemo(() => listaDeEspera(grupo), [grupo]);
  const lista = ativo && viva?.grupo === grupo ? viva : espera;
  /* A RECUPERAÇÃO DO MODELO 2 (VTT, T-66): com a lista viva, o Encontro que o co-Mestre fechou volta para o aparelho do criador
     com cena e mídia, se o grupo da Sala tem o mapa ligado. Sob demanda, o módulo puxa o cliente da Sala. Uma vez por
     página (o módulo guarda a rodada), e a gravação lê a lista viva de agora. A Sala pode ser de outro grupo, então quem
     decide se há aviso é a rodada (`estadoDaRecuperacao`), e não a rota. */
  const vivaAgora = useRef(null);
  const daRota = ativo && viva?.grupo === grupo ? viva : null;
  useEffect(() => { vivaAgora.current = daRota; });
  const vivaPronta = !!daRota?.pronto;
  const [temAviso, setTemAviso] = useState(false);
  useEffect(() => {
    if (!vivaPronta) return undefined;
    let vivo = true;
    let sair = null;
    import("../nuvem/sala-recuperacao")
      .then(({ recuperarAoAbrirALista, ouvirRecuperacao, estadoDaRecuperacao }) => {
        if (vivo) {
          const conferir = () => { const s = estadoDaRecuperacao(); setTemAviso(s.recuperados.length + s.aRecuperar.length > 0); };
          sair = ouvirRecuperacao(conferir);
          conferir();
        }
        return recuperarAoAbrirALista({ lista: () => vivaAgora.current });
      })
      .catch(() => {});
    return () => { vivo = false; sair?.(); };
  }, [vivaPronta]);
  const comAvisos = useMemo(() => temAviso ? {
    ...lista,
    avisosRecuperacao: React.createElement(React.Suspense, { fallback: null }, React.createElement(AvisosDaRecuperacao, { lista })),
  } : lista, [lista, temAviso]);
  // Sem JSX de propósito: o arquivo é `.js`, e assim o recarregar do Vite (que pede só componentes num `.jsx`) não reclama.
  const ponte = ativo && quer
    ? React.createElement(React.Suspense, { fallback: null }, React.createElement(PonteDaLista, { grupo, aoMudar: setViva }))
    : null;
  return [comAvisos, ponte];
}

/** Chama `fn` quando o navegador estiver ocioso (no máximo em `prazo` ms). Devolve o cancelar. */
export function quandoOcioso(fn, prazo = 8000) {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(fn, { timeout: prazo });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 3000);
  return () => clearTimeout(id);
}

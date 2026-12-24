import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";

/* ⚠ A ORDEM DAS TRÊS FOLHAS: `ficha.css` primeiro (ver o comentário de `AftyFicha.jsx`), depois a do Encontro, que veste
   a G2 embutida (`.ec-g2`, `data-afty-embutida`), e por último a desta página. */
import "../../systems/afty/ficha/ficha.css";
import "../../systems/afty/encontros/encontro-g2.css";
import "./ficha-por-link.css";
import { useFaixaDeLargura } from "../../systems/afty/encontros/telas/pecas-dados";
import EsqueletoDaFicha from "../../systems/afty/ficha/EsqueletoDaFicha";
import { telaSobDemanda } from "../../celular/sob-demanda";
import { ESTADOS_VISITANTE, TEXTOS, tokenValido } from "../link-contrato.js";
import { lerFichaPorLink } from "../link-leitura.js";

/**
 * ============================================================
 * A FICHA POR LINK, A PÁGINA DO VISITANTE (etapa 2, 2026-12-02)
 * ============================================================
 * `/Ficha/<token>`. Guia: docs/fichas-por-link.md. A ficha de outra pessoa, só leitura, sem conta: a G2 embutida com a
 * Vida e a Energia atuais do dono (o resto da sessão fica em branco) e funções que não gravam nada, no molde do `FichaDoColega` da `TelaDoJogador.jsx`. Recarregar mostra a
 * última versão sincronizada.
 *
 * ⚠ ESTA PÁGINA NÃO É O APP. Nada aqui lê ou grava inventário, nuvem pessoal, loja da sessão ou tema do aparelho, e o
 * `asserts/t-link-leitura.mjs` confere o grafo de imports.
 *
 * ⚠ O MOTOR NÃO ENTRA PELOS IMPORTS DO TOPO. Link inválido não paga o download dele. Quem o pede é `carregarMotor`, e o
 * `afty-derive` vai PRIMEIRO e sozinho: é a porta que abre o ciclo do motor na ordem certa (CLAUDE.md, "Ordem de módulos").
 * ============================================================
 */

const { CARREGANDO, PRONTA, INDISPONIVEL, SEM_CONEXAO, VERSAO_NOVA } = ESTADOS_VISITANTE;
const T = TEXTOS.visitante;

const AftyFichaG2 = telaSobDemanda(() => import("../../systems/afty/ficha/AftyFichaG2"));

const naoGrava = () => {};

async function carregarMotor() {
  const { deriveAfty } = await import("../../systems/afty/afty-derive");
  const [{ mesclaFichaAfty }, addons, compostos, { normalizaSessao }, { temaEmBranco }] = await Promise.all([
    import("../../systems/afty/afty-schema"),
    import("../../systems/afty/afty-addons"),
    import("../../systems/afty/afty-addons-compostos"),
    import("../../systems/afty/ficha/ficha-sessao"),
    import("../../systems/afty/ficha/ficha-tema"),
  ]);
  return {
    deriveAfty, mesclaFichaAfty, normalizaSessao, temaEmBranco,
    aplicarAddons: addons.aplicarAddons, unirAddons: addons.unirAddons,
    fontesCompostas: compostos.fontesCompostas, removerFonteComposta: compostos.removerFonteComposta,
  };
}

/* A ficha desenhada e a sessão dela, a partir da projeção que o banco mandou. */
function montarFicha(motor, projecao, token, sessaoDoDono) {
  /* NADA DO APARELHO DO VISITANTE MUDA A FICHA. Quem tem a fonte de um addon composto instalada a veria refazer a cópia
     que a ficha carrega, com outros números. Sai só da memória desta página, sem gravar. */
  for (const fonte of motor.fontesCompostas()) motor.removerFonteComposta(fonte.id, { persistir: false });
  const ficha = {
    ...projecao,
    // O banco não manda o id. A G2 precisa de uma chave estável.
    id: `link:${token.slice(0, 8)}`,
    // Sem `aparencia`, o `carregarTema` cairia no tema guardado no aparelho de quem abriu.
    aparencia: projecao.aparencia ?? motor.temaEmBranco(),
  };
  // Os addons antes de derivar (S-44, S-45).
  motor.aplicarAddons(motor.unirAddons([ficha]).pacotes);
  /* A sessão do primeiro uso, como a G2 a monta, sobre o derive da ficha mesclada. Por cima entram a Vida e a Energia que o
     banco mandou (só elas). Sem sessão na nuvem, os recursos saem cheios. */
  const sessao = motor.normalizaSessao(sessaoDoDono, motor.deriveAfty(motor.mesclaFichaAfty(ficha)));
  return { ficha, sessao };
}

function dataEmPortugues(iso) {
  const data = new Date(iso ?? "");
  if (Number.isNaN(data.getTime())) return null;
  return data.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/* As marcas do `<head>` desta rota (D10). Os cabeçalhos do `vercel.json` dizem o mesmo, e aqui vale também no preview. A
   `referrer` impede que um retrato de endereço externo receba o endereço da página, com o token, mesmo sem o cabeçalho. */
function useMarcasDaRota() {
  useEffect(() => {
    const marcas = [["robots", "noindex, nofollow"], ["referrer", "no-referrer"]].map(([nome, valor]) => {
      const meta = document.createElement("meta");
      meta.name = nome;
      meta.content = valor;
      document.head.appendChild(meta);
      return meta;
    });
    return () => marcas.forEach((m) => m.remove());
  }, []);
}

function Aviso({ texto, children }) {
  return (
    <div className="afty-ficha ec-raiz fl-estado">
      <main className="fl-aviso">
        <AlertTriangle aria-hidden="true" className="fl-aviso-icone" />
        <h1 className="fl-aviso-titulo" role="alert">{texto}</h1>
        {children}
      </main>
    </div>
  );
}

const irParaOSite = <a className="afty-botao fl-botao" data-afty-tom="destaque" href="/">{T.abrirFichaFM}</a>;
const botaoDeNovo = (aoTocar) => (
  <button type="button" className="afty-botao fl-botao" data-afty-tom="destaque" onClick={aoTocar}>{T.tentarDeNovo}</button>
);

function Abrindo() {
  return (
    <>
      <div className="afty-ficha ec-raiz fl-faixa"><span role="status">{T.carregando}</span></div>
      <EsqueletoDaFicha />
    </>
  );
}

/* ⚠ A CERCA É DESTA PÁGINA. Sem ela, uma ficha que quebra a tela cairia no `ErrorBoundary` do site, que grava o endereço
   (com o token) no aparelho de quem abriu e oferece apagar os rascunhos DELE. */
class Cerca extends React.Component {
  constructor(props) {
    super(props);
    this.state = { quebrou: false };
  }

  static getDerivedStateFromError() {
    return { quebrou: true };
  }

  render() {
    return this.state.quebrou ? <Aviso texto={T.indisponivel}>{irParaOSite}</Aviso> : this.props.children;
  }
}

function FichaAberta({ ficha, sessao, atualizadoEm }) {
  const ref = useRef(null);
  const largura = useFaixaDeLargura(ref, [["estreita", 0], ["larga", 1120]]);
  const nome = String(ficha.name ?? "").trim() || "Sem Nome";
  const data = useMemo(() => dataEmPortugues(atualizadoEm), [atualizadoEm]);
  useEffect(() => { document.title = `${nome} · FichaFM`; }, [nome]);
  return (
    <>
      <div className="afty-ficha ec-raiz fl-faixa">
        <span className="fl-nome">Ficha de <b>{nome}</b></span>
        <span className="fl-selo">
          <span className="afty-chip">{T.soLeitura}</span>
          {data && <span className="fl-data">{T.atualizadaEm} {data}</span>}
        </span>
        <a className="afty-botao fl-sair" href="/">{T.abrirFichaFM}</a>
      </div>
      <div ref={ref} className="ec-g2 fl-ficha" data-largura={largura}>
        <Suspense fallback={<EsqueletoDaFicha />}>
          <AftyFichaG2 key={ficha.id} creature={ficha} sessao={sessao} onSessao={naoGrava} onVoltar={naoGrava} onEditar={naoGrava} soLeitura />
        </Suspense>
      </div>
    </>
  );
}

function Leitura({ token }) {
  const [tentativa, setTentativa] = useState(0);
  const [leitura, setLeitura] = useState({ estado: CARREGANDO });

  useEffect(() => {
    let vivo = true;
    const corte = new AbortController();
    const publica = (proxima) => { if (vivo) setLeitura(proxima); };
    // O motor desce junto do pedido, e só quando o endereço tem um token de verdade.
    const motor = tokenValido(token) ? carregarMotor() : null;
    motor?.catch(() => {});
    (async () => {
      const { estado, dados } = await lerFichaPorLink(token, { sinal: corte.signal });
      if (estado !== PRONTA) { publica({ estado }); return; }
      let pronto;
      try {
        pronto = await motor;
      } catch {
        // Pedaço que não chegou fica marcado como falho no navegador: só recarregar a página o pede de novo.
        publica({ estado: SEM_CONEXAO, recarregar: true });
        return;
      }
      if (!vivo) return;
      try {
        publica({ estado, ...montarFicha(pronto, dados.ficha, token, dados.sessao), atualizadoEm: dados.atualizadoEm });
      } catch (erro) {
        console.error("[FichaPorLink]", erro);
        publica({ estado: INDISPONIVEL });
      }
    })();
    return () => { vivo = false; corte.abort(); };
  }, [token, tentativa]);

  useEffect(() => { if (leitura.estado !== PRONTA) document.title = "FichaFM"; }, [leitura.estado]);

  const refazer = () => {
    if (leitura.recarregar) { location.reload(); return; }
    setLeitura({ estado: CARREGANDO });
    setTentativa((n) => n + 1);
  };

  if (leitura.estado === PRONTA) return <FichaAberta ficha={leitura.ficha} sessao={leitura.sessao} atualizadoEm={leitura.atualizadoEm} />;
  if (leitura.estado === SEM_CONEXAO) return <Aviso texto={T.sem_conexao}>{botaoDeNovo(refazer)}</Aviso>;
  if (leitura.estado === VERSAO_NOVA) return <Aviso texto={T.versao_nova}>{botaoDeNovo(() => location.reload())}</Aviso>;
  if (leitura.estado === INDISPONIVEL) return <Aviso texto={T.indisponivel}>{irParaOSite}</Aviso>;
  return <Abrindo />;
}

export default function FichaPorLink({ token }) {
  useMarcasDaRota();
  return (
    <div className="fl-pagina">
      <Cerca>
        <Leitura token={token} />
      </Cerca>
    </div>
  );
}

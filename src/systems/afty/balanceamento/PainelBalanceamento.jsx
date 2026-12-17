import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft, BarChart3, ChevronDown, Download, Gift, Grid3x3, LayoutDashboard, LineChart, ListChecks, RefreshCw, SlidersHorizontal,
  Sparkles, TrendingUp, X,
} from "lucide-react";
import ContaNuvem from "../../../nuvem/ContaNuvem.jsx";
import { cliente, lerEstadoNuvem, ouvirNuvem } from "../../../nuvem/nuvem-sync.js";
import { coletaLigada } from "./coleta.js";
import { CATEGORIAS, MAX_NIVEL, PERIODOS } from "./resumo.js";
import {
  FILTROS_INICIAIS, ROTULOS, csvDoRecorte, filtrar, filtrosDaUrl, mediana, nomeDaOpcao, prepararAmostra, separarChave,
  urlDosFiltros,
} from "./painel-dados.js";
import { carregarAmostra } from "./painel-carga.js";
import { ComBase } from "./painel-graficos.jsx";
import { baixarArquivo, fmtInteiro, num } from "./painel-formato.js";
import {
  Adesao, BuscaDeOpcao, Combinacoes, ConcedidasEAutomaticas, Criacoes, Evolucao, Numeros, Seletor, VisaoGeral,
} from "./painel-areas.jsx";
import "./painel.css";

/* O PAINEL DE BALANCEAMENTO 2 (2026-12-16). Carrega a amostra anônima dos 90 dias em páginas e faz todas as contas aqui
   (painel-dados.js). Filtros, área, família, opção aberta e número escolhido moram no endereço da página, para voltar ao
   mesmo recorte. Nenhuma chave nova no aparelho. */

const AREAS = [
  ["visao", "Visão Geral", LayoutDashboard], ["adesao", "Adesão", ListChecks], ["concedidas", "Concedidas e Automáticas", Gift],
  ["numeros", "Números", LineChart], ["combinacoes", "Combinações", Grid3x3], ["criacoes", "Feitiços e Criações", Sparkles],
  ["evolucao", "Evolução", TrendingUp],
];
const AREA_PADRAO = "visao";

function estadoInicial() {
  const lido = filtrosDaUrl(typeof location === "undefined" ? "" : location.search);
  return {
    filtros: lido.filtros,
    area: AREAS.some(([id]) => id === lido.area) ? lido.area : AREA_PADRAO,
    familia: Object.hasOwn(CATEGORIAS, lido.familia) ? lido.familia : "habilidades",
    opcao: lido.opcao,
    numero: lido.numero || "pv",
  };
}

const inteiroDoCampo = (v) => (v === "" ? null : Math.max(1, Math.min(MAX_NIVEL, Math.floor(Number(v)) || 1)));

function CampoNumero({ titulo, value, onChange, disabled }) {
  return (
    <label className="bal-campo bal-campo-curto">
      <span>{titulo}</span>
      <input type="number" inputMode="numeric" min={1} max={MAX_NIVEL} value={value ?? ""} placeholder="Todos" disabled={disabled}
        onChange={(e) => onChange(inteiroDoCampo(e.target.value))} />
    </label>
  );
}

function Opcoes({ cat, vazio }) {
  return <>
    <option value="">{vazio}</option>
    {Object.entries(CATEGORIAS[cat]).sort((a, b) => a[1].localeCompare(b[1], "pt-BR")).map(([id, nome]) =>
      <option key={id} value={id}>{nome}</option>)}
  </>;
}

function Filtros({ filtros, setFiltros }) {
  const campo = (id) => (valor) => setFiltros((f) => ({ ...f, [id]: valor }));
  const sujo = JSON.stringify(filtros) !== JSON.stringify(FILTROS_INICIAIS);
  const condicao = (chave, valor) => setFiltros((f) => ({
    ...f, tem: valor === "tem" ? [...new Set([...f.tem, chave])] : f.tem.filter((k) => k !== chave),
    naoTem: valor === "naoTem" ? [...new Set([...f.naoTem, chave])] : f.naoTem.filter((k) => k !== chave),
  }));
  const tirar = (chave) => setFiltros((f) => ({ ...f, tem: f.tem.filter((k) => k !== chave), naoTem: f.naoTem.filter((k) => k !== chave) }));
  const condicoes = [...filtros.tem.map((k) => [k, "Tem"]), ...filtros.naoTem.map((k) => [k, "Não Tem"])];
  // No celular os campos começam recolhidos: abertos, eles ocupam a primeira tela inteira.
  const [aberto, setAberto] = useState(() => typeof matchMedia === "undefined" || !matchMedia("(max-width: 560px)").matches);
  const ativos = ["nivelMin", "nivelMax", "espMin", "espMax"].filter((k) => filtros[k] != null).length
    + ["especializacao", "origem", "cla", "addons"].filter((k) => filtros[k]).length + (filtros.dias !== 90 ? 1 : 0);
  return (
    <section className="bal-filtros" aria-label="Filtros do Recorte">
      <div className="bal-filtros-topo">
        <h2>
          <button type="button" className="bal-alternar" aria-expanded={aberto} aria-controls="bal-filtros-campos"
            onClick={() => setAberto(!aberto)}>
            <SlidersHorizontal size={15} aria-hidden="true" /> Recorte
            {ativos > 0 && <span className="bal-base-texto">{ativos} {ativos === 1 ? "Filtro" : "Filtros"}</span>}
            <ChevronDown size={15} aria-hidden="true" className={aberto ? "bal-girado" : undefined} />
          </button>
        </h2>
        {sujo && <button type="button" className="bal-link" onClick={() => setFiltros(FILTROS_INICIAIS)}>Limpar Filtros</button>}
      </div>
      <div className="bal-filtros-campos" id="bal-filtros-campos" hidden={!aberto}>
        <Seletor titulo="Período" value={String(filtros.dias)} onChange={(v) => campo("dias")(Number(v))}>
          {PERIODOS.map((d) => <option key={d} value={d}>Últimos {d} Dias</option>)}
        </Seletor>
        <CampoNumero titulo="Nível Mín." value={filtros.nivelMin} onChange={campo("nivelMin")} />
        <CampoNumero titulo="Nível Máx." value={filtros.nivelMax} onChange={campo("nivelMax")} />
        <Seletor titulo="Especialização" value={filtros.especializacao}
          onChange={(v) => setFiltros((f) => ({ ...f, especializacao: v, ...(v ? {} : { espMin: null, espMax: null }) }))}>
          <Opcoes cat="especializacoes" vazio="Todas" />
        </Seletor>
        <CampoNumero titulo="Nível Nela Mín." value={filtros.espMin} onChange={campo("espMin")} disabled={!filtros.especializacao} />
        <CampoNumero titulo="Nível Nela Máx." value={filtros.espMax} onChange={campo("espMax")} disabled={!filtros.especializacao} />
        <Seletor titulo="Origem" value={filtros.origem} onChange={campo("origem")}><Opcoes cat="origens" vazio="Todas" /></Seletor>
        <Seletor titulo="Clã" value={filtros.cla} onChange={campo("cla")}><Opcoes cat="clas" vazio="Todos" /></Seletor>
        <Seletor titulo="Addons" value={filtros.addons} onChange={campo("addons")}>
          <option value="">Todos</option><option value="com">Com Addons</option><option value="sem">Sem Addons</option>
        </Seletor>
        <BuscaDeOpcao rotulo="Tem ou Não Tem" acoes={[["Tem", "tem"], ["Não Tem", "naoTem"]]} aoEscolher={condicao} />
      </div>
      {condicoes.length > 0 && (
        <ul className="bal-condicoes" aria-label="Condições do Recorte">
          {condicoes.map(([k, tipo]) => {
            const [cat, id] = separarChave(k);
            return (
              <li key={`${tipo}/${k}`} className="bal-etiqueta">
                <strong>{tipo}</strong> {nomeDaOpcao(cat, id)} <span className="bal-base-texto">{ROTULOS[cat]}</span>
                <button type="button" aria-label={`Tirar ${tipo} ${nomeDaOpcao(cat, id)}`} onClick={() => tirar(k)}>
                  <X size={13} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Indicadores({ linhas, noPeriodo, total, aoExportar }) {
  const n = linhas.length;
  const multiclasse = linhas.filter((l) => l.especializacoes.length > 1).length;
  const comAddons = linhas.filter((l) => l.addons).length;
  const v2 = linhas.filter((l) => l.versao === 2).length;
  return (
    <section className="bal-indicadores-faixa" aria-label="Indicadores do Recorte">
      <dl className="bal-indicadores">
      <div className="bal-indicador-principal">
        <dt>Fichas no Recorte</dt>
        <dd><strong>{fmtInteiro.format(n)}</strong><span className="bal-base-texto">de {fmtInteiro.format(noPeriodo)} no período, {fmtInteiro.format(total)} em 90 dias</span></dd>
      </div>
      <div><dt>Nível Mediano</dt><dd><strong>{num(mediana(linhas.map((l) => l.nivel)))}</strong></dd></div>
      <div><dt>Multiclasse</dt><dd><ComBase taxa={n ? multiclasse / n : null} escolheram={multiclasse} base={n} /></dd></div>
      <div><dt>Com Addons</dt><dd><ComBase taxa={n ? comAddons / n : null} escolheram={comAddons} base={n} /></dd></div>
      <div><dt>Com Resumo 2</dt><dd><ComBase taxa={n ? v2 / n : null} escolheram={v2} base={n} /></dd></div>
      </dl>
      <button type="button" className="bal-botao-icone bal-exportar" onClick={aoExportar} disabled={!n}>
        <Download size={15} aria-hidden="true" /> Exportar Recorte
      </button>
    </section>
  );
}

async function tokenDaSessao() {
  const sb = await cliente();
  const { data } = await sb.auth.getSession();
  return data?.session?.access_token ?? null;
}

function Painel() {
  const [estado, setEstado] = useState(estadoInicial);
  const { filtros, area, familia, opcao, numero } = estado;
  const mudar = (campo) => (valor) => setEstado((e) => ({ ...e, [campo]: typeof valor === "function" ? valor(e[campo]) : valor }));
  const setFiltros = mudar("filtros");
  const [revisao, setRevisao] = useState(0);
  const [carga, setCarga] = useState({ status: "carregando", feitas: 0, total: 0 });

  useEffect(() => {
    const controle = new AbortController();
    (async () => {
      const token = await tokenDaSessao();
      if (!token) return { status: 401 };
      return carregarAmostra({ token, signal: controle.signal,
        aoProgredir: (feitas, total) => setCarga((c) => ({ ...c, feitas, total })) });
    })().then((r) => {
      if (controle.signal.aborted) return;
      if (r.status !== 200) return setCarga({ status: r.status, feitas: 0, total: 0 });
      // A amostra nova troca a anterior de uma vez: durante a recarga a tela segue com a de antes, apagada.
      setCarga({ status: 200, amostra: prepararAmostra(r.linhas), total: r.total, agora: Date.parse(r.ate) || Date.now() });
    }).catch(() => { if (!controle.signal.aborted) setCarga({ status: 503, feitas: 0, total: 0 }); });
    return () => controle.abort();
  }, [revisao]);

  useEffect(() => {
    const destino = `${location.pathname}${urlDosFiltros(estado)}`;
    if (destino !== `${location.pathname}${location.search}`) history.replaceState(history.state, "", destino);
  }, [estado]);

  const recarregar = () => {
    setCarga((c) => ({ ...c, recarregando: true }));
    setRevisao((r) => r + 1);
  };
  const amostra = carga.amostra ?? null;
  const agora = carga.agora ?? 0;
  const noPeriodo = useMemo(() => (amostra ? filtrar(amostra, { ...FILTROS_INICIAIS, dias: filtros.dias }, agora).length : 0),
    [amostra, agora, filtros.dias]);
  const linhas = useMemo(() => (amostra ? filtrar(amostra, filtros, agora) : []), [amostra, agora, filtros]);

  if (!amostra) {
    if (carga.status === "carregando") {
      return (
        <div className="bal-painel bal-carregando" role="status">
          <span>{carga.total ? `Carregando ${fmtInteiro.format(carga.feitas)} de ${fmtInteiro.format(carga.total)} Fichas` : "Carregando Amostra"}</span>
          <div className="bal-progresso" aria-hidden="true"><span style={{ inlineSize: carga.total ? `${(carga.feitas / carga.total) * 100}%` : "8%" }} /></div>
        </div>
      );
    }
    return (
      <div className="bal-estado" role="status">
        {carga.status === 403 ? "Esta conta não tem acesso ao painel."
          : carga.status === 401 ? "Entre com a conta autorizada para consultar o painel."
            : carga.status === 404 ? "O painel está indisponível."
              : "Não foi possível carregar a amostra."}
        {carga.status >= 500 && <button type="button" className="bal-acao" onClick={() => {
          setCarga({ status: "carregando", feitas: 0, total: 0 });
          setRevisao((r) => r + 1);
        }}>Tentar Novamente</button>}
      </div>
    );
  }

  const aoFiltrar = (tipo, chave) => setFiltros((f) => ({
    ...f, tem: tipo === "tem" ? [...new Set([...f.tem, chave])] : f.tem.filter((k) => k !== chave),
    naoTem: tipo === "naoTem" ? [...new Set([...f.naoTem, chave])] : f.naoTem.filter((k) => k !== chave),
  }));
  const vazio = linhas.length === 0;
  const props = { linhas };
  return (
    <div className="bal-quadro">
      <nav className="bal-navegacao" aria-label="Áreas do Painel">
        {AREAS.map(([id, nome, Icone]) => (
          <button key={id} type="button" aria-current={area === id ? "page" : undefined} onClick={() => mudar("area")(id)}>
            <Icone size={16} aria-hidden="true" /> {nome}
          </button>
        ))}
        <button type="button" className="bal-recarregar" disabled={carga.recarregando} onClick={recarregar}>
          <RefreshCw size={15} aria-hidden="true" /> Recarregar
        </button>
      </nav>
      <div className="bal-principal" aria-busy={carga.recarregando ? "true" : undefined}>
        <Filtros filtros={filtros} setFiltros={setFiltros} />
        <Indicadores linhas={linhas} noPeriodo={noPeriodo} total={amostra.length}
          aoExportar={() => baixarArquivo("recorte-balanceamento.csv", csvDoRecorte(linhas))} />
        {vazio ? (
          <section className="bal-painel bal-vazio" aria-label="Recorte Vazio">
            <BarChart3 size={23} aria-hidden="true" />
            <h2>Nenhuma Ficha neste Recorte</h2>
            {JSON.stringify(filtros) !== JSON.stringify(FILTROS_INICIAIS) && (
              <button type="button" className="bal-acao bal-acao-secundaria" onClick={() => setFiltros(FILTROS_INICIAIS)}>Limpar Filtros</button>
            )}
          </section>
        ) : (
          <>
            {area === "visao" && <VisaoGeral {...props} noPeriodo={noPeriodo} />}
            {area === "adesao" && <Adesao {...props} familia={familia} setFamilia={mudar("familia")} opcao={opcao}
              setOpcao={mudar("opcao")} aoFiltrar={aoFiltrar} />}
            {area === "concedidas" && <ConcedidasEAutomaticas {...props} />}
            {area === "numeros" && <Numeros {...props} numero={numero} setNumero={mudar("numero")} />}
            {area === "combinacoes" && <Combinacoes {...props} />}
            {area === "criacoes" && <Criacoes {...props} />}
            {area === "evolucao" && <Evolucao {...props} agora={agora} dias={filtros.dias} opcao={opcao} setOpcao={mudar("opcao")} />}
          </>
        )}
      </div>
    </div>
  );
}

export default function PainelBalanceamento() {
  const { usuario, fase } = useSyncExternalStore(ouvirNuvem, lerEstadoNuvem);
  return (
    <div className="bal-pagina">
      <header className="bal-cabecalho">
        <a href="/Jogador"><ArrowLeft size={16} aria-hidden="true" /> Jogador</a>
        <h1>Balanceamento</h1>
        {coletaLigada && <ContaNuvem />}
      </header>
      <main className="bal-conteudo">
        {!coletaLigada ? <p className="bal-estado">O painel está indisponível.</p>
          : usuario ? <Painel key={usuario.id} />
            : <p className="bal-estado" role="status">{fase === "sincronizando" ? "Verificando Sessão…"
              : "Entre com a conta autorizada para consultar o painel."}</p>}
      </main>
    </div>
  );
}

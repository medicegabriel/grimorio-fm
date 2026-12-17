import { useDeferredValue, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Filter, FilterX, Search, X } from "lucide-react";
import { ATRIBUTOS, CAMPOS_ATRIBUTOS_V2, CATEGORIAS, CONCEDIDAS, HABILIDADE_ESPECIALIZACAO, ROTULOS_LISTAS } from "./resumo.js";
import {
  BASE_PEQUENA, FAMILIAS_ADESAO, NUMEROS_DO_PAINEL, ROTULOS, adesao, atributos, automaticas, buscarOpcoes, concedidas,
  criacoes, curva, curvasPorEspecializacao, destaques, detalhe, evolucao, foraDaCurva, nomeDaOpcao, normalizarBusca,
  origemPorEspecializacao, paraCsv, paresFortes, rotuloNumero, separarChave, visaoGeral,
} from "./painel-dados.js";
import { BasePequena, Barras, Cartao, ComBase, Colunas, Faixas, GradeDeCalor, Linha } from "./painel-graficos.jsx";
import { baixarArquivo, fmtInteiro, num, pct } from "./painel-formato.js";

function BotaoCsv({ nome, gerar, rotulo = "Exportar CSV" }) {
  return (
    <button type="button" className="bal-botao-icone" onClick={() => baixarArquivo(nome, gerar())}>
      <Download size={15} aria-hidden="true" /> {rotulo}
    </button>
  );
}

export function Seletor({ titulo, value, onChange, children, className = "" }) {
  return (
    <label className={`bal-campo ${className}`}>
      <span>{titulo}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </label>
  );
}

/* ---------- Visão Geral ---------- */
export function VisaoGeral({ linhas, noPeriodo }) {
  const v = useMemo(() => visaoGeral(linhas, noPeriodo), [linhas, noPeriodo]);
  const [campo, setCampo] = useState("final");
  const [atributo, setAtributo] = useState("forca");
  const a = useMemo(() => atributos(linhas, campo, atributo), [linhas, campo, atributo]);
  const multiclasse = v.combinacoes.slice(0, 10);
  const outras = v.combinacoes.slice(10).reduce((s, c) => s + c.fichas, 0);
  if (outras) multiclasse.push({ id: "outras", nome: "Outras Combinações", fichas: outras });
  const rotuloCampo = { base: "Base", nivel: "Pontos de Nível", origem: "Bônus de Origem", final: "Final", permanente: "Permanente" };
  return (
    <div className="bal-grade-areas">
      <Cartao titulo="Níveis" base={v.total} className="bal-largo"
        tabela={{ rotulo: "Níveis", colunas: ["Nível", "Fichas"], linhas: v.niveis.map((n) => [n.rotulo, fmtInteiro.format(n.fichas)]) }}>
        <Colunas dados={v.niveis.map((n) => ({ rotulo: n.rotulo, valor: n.fichas }))} rotuloEixo="Fichas por Nível"
          formatarY={fmtInteiro.format}
          dica={(d) => <><strong>{fmtInteiro.format(d.valor)}</strong> <span>Nível {d.rotulo}</span></>} />
      </Cartao>
      <Cartao titulo="Especializações">
        <Barras rotulo="Especializações" itens={v.especializacoes} />
      </Cartao>
      <Cartao titulo="Origens">
        <Barras rotulo="Origens" itens={v.origens} />
      </Cartao>
      <Cartao titulo="Multiclasse" base={v.multiclasse}>
        {multiclasse.length ? <Barras rotulo="Multiclasse" itens={multiclasse} porBase={false} />
          : <p className="bal-vazio-curto">Nenhuma Ficha Multiclasse</p>}
      </Cartao>
      <Cartao titulo="Clãs e Métodos">
        <Barras titulo rotulo="Clãs" itens={v.clas.filter((c) => c.fichas)} />
        <Barras titulo rotulo="Métodos de Atributos" itens={v.metodos} />
      </Cartao>
      <Cartao titulo="Atributos" base={a.base} className="bal-largo"
        acoes={<>
          <Seletor titulo="Campo" value={campo} onChange={setCampo}>
            {CAMPOS_ATRIBUTOS_V2.map((c) => <option key={c} value={c}>{rotuloCampo[c]}</option>)}
          </Seletor>
          <Seletor titulo="Atributo" value={atributo} onChange={setAtributo}>
            {Object.entries(ATRIBUTOS).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </Seletor>
        </>}
        tabela={{ rotulo: "Atributos", colunas: ["Valor", "Fichas"],
          linhas: a.distribuicao.map((d) => [String(d.valor), fmtInteiro.format(d.fichas)]) }}>
        <div className="bal-atributos">
          <Colunas dados={a.distribuicao.map((d) => ({ rotulo: String(d.valor), valor: d.fichas }))} formatarY={fmtInteiro.format}
            rotuloEixo={`${ATRIBUTOS[atributo]} ${rotuloCampo[campo]}`}
            dica={(d) => <><strong>{fmtInteiro.format(d.valor)}</strong> <span>Valor {d.rotulo}</span></>} />
          <dl className="bal-medianas">
            {a.medianas.map((m) => (
              <div key={m.id} className={m.id === atributo ? "bal-ativa" : undefined}>
                <dt>{m.nome}</dt><dd>{num(m.mediana)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Cartao>
    </div>
  );
}

/* ---------- Tabela de opções, ordenável e pesquisável ---------- */
const POR_PAGINA = 25;
function TabelaDeOpcoes({ itens, colunas, rotulo, aoAbrir, aberta, csv }) {
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState({ coluna: colunas.find((c) => c.padrao)?.id ?? colunas[1].id, desc: true });
  const [pagina, setPagina] = useState(0);
  const termo = normalizarBusca(useDeferredValue(busca));
  const coluna = colunas.find((c) => c.id === ordem.coluna);
  const filtrados = itens.filter((i) => !termo || normalizarBusca(i.nome).includes(termo));
  const ordenados = [...filtrados].sort((a, b) => {
    const va = coluna.valor(a), vb = coluna.valor(b);
    const d = typeof va === "string" ? va.localeCompare(vb, "pt-BR") : (va ?? -1) - (vb ?? -1);
    return (ordem.desc ? -d : d) || a.nome.localeCompare(b.nome, "pt-BR");
  });
  const ultima = Math.max(0, Math.ceil(ordenados.length / POR_PAGINA) - 1);
  const atual = Math.min(pagina, ultima);
  const visiveis = ordenados.slice(atual * POR_PAGINA, (atual + 1) * POR_PAGINA);
  const ordenar = (id) => setOrdem((o) => ({ coluna: id, desc: o.coluna === id ? !o.desc : id !== "nome" }));
  return (
    <div className="bal-tabela-opcoes">
      <div className="bal-ferramentas">
        <label className="bal-busca">
          <Search size={15} aria-hidden="true" />
          <input type="search" value={busca} placeholder="Buscar" aria-label={`Buscar em ${rotulo}`}
            onChange={(e) => { setBusca(e.target.value); setPagina(0); }} />
        </label>
        <span className="bal-base-texto">{fmtInteiro.format(filtrados.length)} opções</span>
        {csv && <BotaoCsv nome={csv.nome} gerar={() => paraCsv(colunas.map((c) => c.nome),
          ordenados.map((i) => colunas.map((c) => c.csv?.(i) ?? c.valor(i))))} />}
      </div>
      <div className="bal-tabela-rolagem">
        <table className="bal-tabela" aria-label={rotulo}>
          <thead>
            <tr>
              {colunas.map((c) => (
                <th key={c.id} scope="col" className={[c.id === "nome" || c.texto ? "" : "bal-num", c.largo ? "bal-so-largo" : ""].join(" ").trim() || undefined}
                  aria-sort={ordem.coluna === c.id ? (ordem.desc ? "descending" : "ascending") : undefined}>
                  <button type="button" className="bal-ordenar" onClick={() => ordenar(c.id)}>
                    {c.nome}
                    {ordem.coluna === c.id && (ordem.desc ? <ArrowDown size={13} aria-hidden="true" /> : <ArrowUp size={13} aria-hidden="true" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((i) => (
              <tr key={i.id} className={aberta === i.id ? "bal-linha-aberta" : undefined}>
                {colunas.map((c) => c.id === "nome" ? (
                  <th key={c.id} scope="row">
                    {aoAbrir ? <button type="button" className="bal-link-opcao" onClick={() => aoAbrir(i.id)}>{i.nome}</button> : i.nome}
                    {i.sub && <span className="bal-base-texto bal-bloco">{i.sub}</span>}
                  </th>
                ) : <td key={c.id} className={[c.texto ? "" : "bal-num", c.largo ? "bal-so-largo" : ""].join(" ").trim() || undefined}>{c.render ? c.render(i) : c.valor(i)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {ultima > 0 && (
        <div className="bal-paginacao">
          <span aria-live="polite">{fmtInteiro.format(atual * POR_PAGINA + 1)} a {fmtInteiro.format(atual * POR_PAGINA + visiveis.length)} de {fmtInteiro.format(ordenados.length)}</span>
          <button type="button" className="bal-botao-icone" aria-label="Página Anterior" disabled={atual === 0} onClick={() => setPagina(atual - 1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button type="button" className="bal-botao-icone" aria-label="Próxima Página" disabled={atual === ultima} onClick={() => setPagina(atual + 1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

function BarraDeTaxa({ taxa, escolheram, base }) {
  return (
    <span className="bal-taxa">
      <span className="bal-barra-trilho" aria-hidden="true"><span style={{ inlineSize: `${(taxa ?? 0) * 100}%` }} /></span>
      <ComBase taxa={taxa} escolheram={escolheram} base={base} />
    </span>
  );
}

/* ---------- Adesão ---------- */
const GRUPOS_FAMILIA = [
  ["Escolhas", ["habilidades", "talentos", "aptidoes", "gerais", "melhorias", "lendarias", "apice"]],
  ["Escolhas Internas", ["internasHabilidades", "internasTalentos", "internasAptidoes", "internasAltoNivel", "internasOrigem"]],
  ["Treino e Perícia", ["pericias", "resistencias", "treinamentos", "alvosTreinamento", "treinosEspeciais", "trilhas", "feiticos", "catarse"]],
  ["Equipamento", ["itens", "grausFerramenta", "encantamentos"]],
  ["Personagem", ["origens", "clas", "especializacoes", "metodos"]],
];
const FAMILIAS = new Set(FAMILIAS_ADESAO.map(([f]) => f));

export function OpcoesDeFamilia() {
  return GRUPOS_FAMILIA.map(([grupo, ids]) => (
    <optgroup key={grupo} label={grupo}>
      {ids.filter((id) => FAMILIAS.has(id)).map((id) => <option key={id} value={id}>{ROTULOS[id]}</option>)}
    </optgroup>
  ));
}

export function Adesao({ linhas, familia, setFamilia, opcao, setOpcao, aoFiltrar }) {
  const [especializacao, setEspecializacao] = useState("");
  // A Habilidade leva a Especialização e o nível que pede: há nomes iguais em Especializações diferentes.
  const tabela = useMemo(() => adesao(linhas, familia).map((i) => {
    const meta = familia === "habilidades" ? HABILIDADE_ESPECIALIZACAO[i.id] : null;
    return meta ? { ...i, sub: `${nomeDaOpcao("especializacoes", meta.especializacao)} ${meta.nivel}` } : i;
  }), [linhas, familia]);
  const itens = familia === "habilidades" && especializacao
    ? tabela.filter((i) => HABILIDADE_ESPECIALIZACAO[i.id]?.especializacao === especializacao) : tabela;
  const { quaseNinguem, quaseTodos } = destaques(itens);
  const [catAberta, idAberto] = opcao ? separarChave(opcao) : [null, null];
  const comConcessao = CONCEDIDAS.includes(familia);
  const colunas = [
    { id: "nome", nome: "Opção", valor: (i) => i.nome },
    { id: "taxa", nome: "Adesão", padrao: true, valor: (i) => i.taxa, csv: (i) => (i.taxa == null ? "" : i.taxa * 100),
      render: (i) => <BarraDeTaxa taxa={i.taxa} escolheram={i.escolheram} base={i.base} /> },
    { id: "escolheram", nome: "Escolheram", largo: true, valor: (i) => i.escolheram },
    { id: "base", nome: "Base", largo: true, valor: (i) => i.base },
    ...(comConcessao ? [{ id: "recebem", nome: "Recebem sem Escolher", valor: (i) => i.recebem }] : []),
  ];
  return (
    <div className="bal-area-coluna">
      <div className="bal-ferramentas bal-ferramentas-area">
        <Seletor titulo="Família" value={familia} onChange={(f) => { setFamilia(f); setEspecializacao(""); }}>
          <OpcoesDeFamilia />
        </Seletor>
        {familia === "habilidades" && (
          <Seletor titulo="Especialização" value={especializacao} onChange={setEspecializacao}>
            <option value="">Todas</option>
            {Object.entries(CATEGORIAS.especializacoes).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
          </Seletor>
        )}
        <span className="bal-legenda"><BasePequena base={0} /> <span>menos de {BASE_PEQUENA} fichas</span></span>
      </div>
      {opcao && catAberta === familia && (
        <DetalheDaOpcao linhas={linhas} cat={catAberta} id={idAberto} aoFechar={() => setOpcao("")} aoFiltrar={aoFiltrar} />
      )}
      <div className="bal-destaques">
        <ListaDestaque titulo="Quase Ninguém Pega" itens={quaseNinguem} aoAbrir={(id) => setOpcao(`${familia}:${id}`)} />
        <ListaDestaque titulo="Quase Todos Pegam" itens={quaseTodos} aoAbrir={(id) => setOpcao(`${familia}:${id}`)} />
      </div>
      <section className="bal-painel bal-cartao" aria-label={ROTULOS[familia]}>
        <TabelaDeOpcoes key={`${familia}/${especializacao}`} itens={itens} colunas={colunas} rotulo={ROTULOS[familia]}
          aberta={catAberta === familia ? idAberto : null} aoAbrir={(id) => setOpcao(`${familia}:${id}`)}
          csv={{ nome: `adesao-${familia}.csv` }} />
      </section>
    </div>
  );
}

function ListaDestaque({ titulo, itens, aoAbrir }) {
  return (
    <section className="bal-painel bal-cartao bal-destaque" aria-label={titulo}>
      <div className="bal-cartao-topo"><h2>{titulo}</h2><span className="bal-base-texto">{fmtInteiro.format(itens.length)}</span></div>
      {itens.length ? (
        <ul>
          {itens.slice(0, 8).map((i) => (
            <li key={i.id}>
              <span>
                <button type="button" className="bal-link-opcao" onClick={() => aoAbrir(i.id)}>{i.nome}</button>
                {i.sub && <span className="bal-base-texto"> {i.sub}</span>}
              </span>
              <ComBase taxa={i.taxa} escolheram={i.escolheram} base={i.base} />
            </li>
          ))}
        </ul>
      ) : <p className="bal-vazio-curto">Nenhuma Opção</p>}
    </section>
  );
}

function DetalheDaOpcao({ linhas, cat, id, aoFechar, aoFiltrar }) {
  const d = useMemo(() => detalhe(linhas, cat, id), [linhas, cat, id]);
  const porNivel = d.porNivel;
  const tituloNivel = porNivel.porEspecializacao
    ? `Adesão por Nível de ${nomeDaOpcao("especializacoes", porNivel.porEspecializacao)}` : "Adesão por Nível";
  const dados = porNivel.faixas.map((f) => ({ rotulo: f.rotulo, valor: f.base ? f.escolheram / f.base : null, base: f.base,
    escolheram: f.escolheram }));
  return (
    <section className="bal-painel bal-detalhe" aria-label={`Detalhe de ${d.nome}`}>
      <div className="bal-detalhe-topo">
        <div>
          <span className="bal-base-texto">{ROTULOS[cat]}{porNivel.nivelMinimo ? ` · ${nomeDaOpcao("especializacoes", porNivel.porEspecializacao)} ${porNivel.nivelMinimo}` : ""}</span>
          <h2>{d.nome}</h2>
        </div>
        <div className="bal-cartao-acoes">
          <button type="button" className="bal-botao-icone" onClick={() => aoFiltrar("tem", `${cat}:${id}`)}>
            <Filter size={15} aria-hidden="true" /> Filtrar Tem
          </button>
          <button type="button" className="bal-botao-icone" onClick={() => aoFiltrar("naoTem", `${cat}:${id}`)}>
            <FilterX size={15} aria-hidden="true" /> Filtrar Não Tem
          </button>
          <button type="button" className="bal-botao-icone" aria-label="Fechar Detalhe" onClick={aoFechar}><X size={16} aria-hidden="true" /></button>
        </div>
      </div>
      <dl className="bal-indicadores bal-indicadores-detalhe">
        <div><dt>Adesão</dt><dd><ComBase taxa={d.taxa} escolheram={d.escolheram} base={d.base} /></dd></div>
        {d.recebem != null && <div><dt>Recebem sem Escolher</dt><dd><ComBase taxa={d.baseRecebem ? d.recebem / d.baseRecebem : null}
          escolheram={d.recebem} base={d.baseRecebem} /></dd></div>}
      </dl>
      <div className="bal-grade-areas">
        <Cartao titulo={tituloNivel} base={d.base}
          tabela={{ rotulo: tituloNivel, colunas: ["Nível", "Adesão", "Escolheram", "Base"],
            linhas: dados.map((x) => [x.rotulo, pct(x.valor), fmtInteiro.format(x.escolheram), fmtInteiro.format(x.base)]) }}>
          {dados.length ? <Colunas dados={dados} porcentagem formatarY={pct} rotuloEixo={tituloNivel}
            dica={(x) => <><strong>{pct(x.valor)}</strong> <span>Nível {x.rotulo}</span>
              <span>{fmtInteiro.format(x.escolheram)} de {fmtInteiro.format(x.base)}{x.base < BASE_PEQUENA ? " · Base Pequena" : ""}</span></>} />
            : <p className="bal-vazio-curto">Sem Base</p>}
        </Cartao>
        <Cartao titulo="Aparece Junto">
          {d.juntos.length ? (
            <div className="bal-tabela-rolagem">
              <table className="bal-tabela" aria-label="Aparece Junto">
                <thead><tr><th scope="col">Opção</th><th scope="col" className="bal-num">Entre Quem Tem</th>
                  <th scope="col" className="bal-num bal-so-largo">No Recorte</th><th scope="col" className="bal-num">Vezes Mais</th></tr></thead>
                <tbody>
                  {d.juntos.map((j) => (
                    <tr key={j.chave}>
                      <th scope="row">{j.nome}<span className="bal-base-texto bal-bloco">{ROTULOS[j.cat]}</span></th>
                      <td className="bal-num"><ComBase taxa={j.entreQuemTem} escolheram={j.juntos} base={j.base} /></td>
                      <td className="bal-num bal-so-largo">{pct(j.noRecorte)}</td>
                      <td className="bal-num">{num(j.lift)}x</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="bal-vazio-curto">Sem Combinação Frequente</p>}
        </Cartao>
      </div>
    </section>
  );
}

/* ---------- Concedidas e Automáticas ---------- */
export function ConcedidasEAutomaticas({ linhas }) {
  const [familia, setFamilia] = useState("habilidades");
  const auto = useMemo(() => automaticas(linhas), [linhas]);
  const conc = useMemo(() => concedidas(linhas, familia), [linhas, familia]);
  const base = auto[0]?.base ?? 0;
  const colunasAuto = [
    { id: "nome", nome: "Habilidade", valor: (i) => i.nome },
    { id: "especializacao", nome: "Especialização", texto: true, valor: (i) => (i.especializacao ? nomeDaOpcao("especializacoes", i.especializacao) : "") },
    { id: "recebem", nome: "Recebem", padrao: true, valor: (i) => i.recebem, csv: (i) => i.recebem,
      render: (i) => <BarraDeTaxa taxa={i.base ? i.recebem / i.base : null} escolheram={i.recebem} base={i.base} /> },
  ];
  const colunasConc = [
    { id: "nome", nome: "Opção", valor: (i) => i.nome },
    { id: "recebem", nome: "Recebem", padrao: true, valor: (i) => i.recebem, csv: (i) => i.recebem,
      render: (i) => <BarraDeTaxa taxa={i.base ? i.recebem / i.base : null} escolheram={i.recebem} base={i.base} /> },
  ];
  return (
    <div className="bal-grade-areas">
      <Cartao titulo="Habilidades Automáticas" base={base} className="bal-largo">
        <TabelaDeOpcoes itens={auto} colunas={colunasAuto} rotulo="Habilidades Automáticas" csv={{ nome: "automaticas.csv" }} />
      </Cartao>
      <Cartao titulo="Concedidas" base={base} className="bal-largo"
        acoes={<Seletor titulo="Família" value={familia} onChange={setFamilia}>
          {CONCEDIDAS.map((c) => <option key={c} value={c}>{ROTULOS[c]}</option>)}
        </Seletor>}>
        {conc.length ? <TabelaDeOpcoes key={familia} itens={conc} colunas={colunasConc} rotulo={`${ROTULOS[familia]} Concedidas`}
          csv={{ nome: `concedidas-${familia}.csv` }} /> : <p className="bal-vazio-curto">Nenhuma Concessão</p>}
      </Cartao>
    </div>
  );
}

/* ---------- Números ---------- */
export function Numeros({ linhas, numero, setNumero }) {
  const [semEstouro, setSemEstouro] = useState(false);
  const c = useMemo(() => curva(linhas, numero, { semEstouro }), [linhas, numero, semEstouro]);
  const porEsp = useMemo(() => curvasPorEspecializacao(linhas, numero, { semEstouro }), [linhas, numero, semEstouro]);
  const fora = useMemo(() => foraDaCurva(linhas, numero, { semEstouro }), [linhas, numero, semEstouro]);
  const todas = porEsp.flatMap((e) => e.faixas.filter((f) => f.n));
  const dominio = [Math.min(0, ...todas.map((f) => f.p10)), Math.max(1, ...todas.map((f) => f.p90))];
  const linhasTabela = (faixas) => faixas.filter((f) => f.n).map((f) => [f.rotulo, fmtInteiro.format(f.n), num(f.p10), num(f.p25),
    num(f.p50), num(f.p75), num(f.p90)]);
  const colunasTabela = ["Nível", "Fichas", "10", "25", "Mediana", "75", "90"];
  const rotulo = rotuloNumero(numero);
  return (
    <div className="bal-area-coluna">
      <div className="bal-ferramentas bal-ferramentas-area">
        <Seletor titulo="Número" value={numero} onChange={setNumero}>
          {NUMEROS_DO_PAINEL.map((k) => <option key={k} value={k}>{rotuloNumero(k)}</option>)}
        </Seletor>
        <label className="bal-caixa">
          <input type="checkbox" checked={semEstouro} onChange={(e) => setSemEstouro(e.target.checked)} />
          Sem Orçamento Estourado
        </label>
        <BotaoCsv nome={`curva-${numero}.csv`} gerar={() => paraCsv(colunasTabela, c.faixas.filter((f) => f.n)
          .map((f) => [f.rotulo, f.n, f.p10, f.p25, f.p50, f.p75, f.p90]))} />
      </div>
      <Cartao titulo={`${rotulo} por Nível`} base={c.base}
        tabela={{ rotulo: `${rotulo} por Nível`, colunas: colunasTabela, linhas: linhasTabela(c.faixas) }}>
        {c.base ? <>
          <Faixas faixas={c.faixas} rotuloEixo={`${rotulo} por Nível`} />
          <ul className="bal-chaves" aria-hidden="true">
            <li><span className="bal-chave-linha" />Mediana</li>
            <li><span className="bal-chave-veu bal-medio" />25 a 75</li>
            <li><span className="bal-chave-veu" />10 a 90</li>
          </ul>
        </> : <p className="bal-vazio-curto">Sem Fichas do Resumo 2</p>}
      </Cartao>
      {porEsp.length > 1 && (
        <section className="bal-painel bal-cartao" aria-label={`${rotulo} por Especialização Principal`}>
          <div className="bal-cartao-topo"><h2>Por Especialização Principal</h2></div>
          <div className="bal-multiplos">
            {porEsp.map((e) => (
              <Cartao key={e.id} titulo={e.nome} base={e.base} className="bal-multiplo"
                tabela={{ rotulo: `${rotulo} de ${e.nome}`, colunas: colunasTabela, linhas: linhasTabela(e.faixas) }}>
                <Faixas faixas={e.faixas} altura={170} dominio={dominio} rotuloEixo={`${rotulo} de ${e.nome} por Nível`} />
              </Cartao>
            ))}
          </div>
        </section>
      )}
      <Cartao titulo="Fora da Curva" base={fora.length}>
        {fora.length ? (
          <div className="bal-tabela-rolagem">
            <table className="bal-tabela" aria-label="Fora da Curva">
              <thead><tr><th scope="col">Especializações</th><th scope="col" className="bal-num">Nível</th>
                <th scope="col" className="bal-num">Valor</th><th scope="col" className="bal-num">Mediana do Nível</th>
                <th scope="col" className="bal-so-largo">Marcas</th></tr></thead>
              <tbody>
                {fora.map((f, i) => (
                  <tr key={i}>
                    <th scope="row">{f.especializacoes}
                      {marcas(f) && <span className="bal-base-texto bal-bloco bal-so-estreito">{marcas(f)}</span>}</th>
                    <td className="bal-num">{f.nivel}</td>
                    <td className="bal-num">{f.acima ? <ArrowUp size={13} aria-label="Acima" /> : <ArrowDown size={13} aria-label="Abaixo" />} {num(f.valor)}</td>
                    <td className="bal-num">{num(f.mediana)} <span className="bal-base-texto bal-bloco-estreito">de {f.baseFaixa} <BasePequena base={f.baseFaixa} curto /></span></td>
                    <td className="bal-so-largo">{marcas(f)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="bal-vazio-curto">Nenhuma Ficha Fora da Curva</p>}
      </Cartao>
    </div>
  );
}

const marcas = (f) => [f.ajusteManual && "Ajuste Manual", f.orcamentoEstourado && "Orçamento Estourado"].filter(Boolean).join(", ");

/* ---------- Combinações ---------- */
export function Combinacoes({ linhas }) {
  const grade = useMemo(() => origemPorEspecializacao(linhas), [linhas]);
  const pares = useMemo(() => paresFortes(linhas), [linhas]);
  const [modo, setModo] = useState("fichas");
  const v = useMemo(() => visaoGeral(linhas, linhas.length), [linhas]);
  const valor = modo === "fichas" ? (l, j) => l.valores[j] : (l, j) => (l.total ? l.valores[j] / l.total : 0);
  return (
    <div className="bal-grade-areas">
      <Cartao titulo="Origem e Especialização" className="bal-largo"
        acoes={<Seletor titulo="Mostrar" value={modo} onChange={setModo}>
          <option value="fichas">Fichas</option><option value="taxa">% da Origem</option>
        </Seletor>}>
        <GradeDeCalor linhas={grade.linhas.filter((l) => l.total)} colunas={grade.colunas} rotulo="Origem e Especialização"
          valor={valor} formatar={modo === "fichas" ? fmtInteiro.format : pct} />
      </Cartao>
      <Cartao titulo="Multiclasse" base={v.multiclasse}>
        {v.combinacoes.length ? <Barras rotulo="Multiclasse" porBase={false} itens={v.combinacoes.slice(0, 15)} />
          : <p className="bal-vazio-curto">Nenhuma Ficha Multiclasse</p>}
      </Cartao>
      <Cartao titulo="Pares Mais Ligados">
        {pares.length ? (
          <div className="bal-tabela-rolagem">
            <table className="bal-tabela" aria-label="Pares Mais Ligados">
              <thead><tr><th scope="col">Par</th><th scope="col" className="bal-num">Juntos</th><th scope="col" className="bal-num">Vezes Mais</th></tr></thead>
              <tbody>
                {pares.map((p) => (
                  <tr key={`${p.a}|${p.b}`}>
                    <th scope="row">{p.nomeA} <span className="bal-base-texto">e</span> {p.nomeB}</th>
                    <td className="bal-num">{fmtInteiro.format(p.juntos)} <span className="bal-base-texto">de {fmtInteiro.format(p.base)}</span></td>
                    <td className="bal-num">{num(p.lift)}x</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="bal-vazio-curto">Sem Par Frequente</p>}
      </Cartao>
    </div>
  );
}

/* ---------- Feitiços e Criações ---------- */
function deContagem(contagem, rotulos, base) {
  return Object.entries(contagem).map(([id, n]) => ({ id, nome: rotulos?.[id] ?? (id === "sem" ? "Sem Definir" : id), fichas: n, base }))
    .sort((a, b) => b.fichas - a.fichas);
}
export function Criacoes({ linhas }) {
  const c = useMemo(() => criacoes(linhas), [linhas]);
  const niveis = ["0", "1", "2", "3", "4", "5", "max"].map((n) => ({ rotulo: n === "max" ? "Máx" : n, valor: c.feiticos.porNivel[n] ?? 0 }));
  const outros = [
    ["habilidadesUnicas", "Habilidade Única de Ferramenta"], ["forjas", "Forjas"], ["votos", "Votos"], ["pacto", "Pacto"],
    ["modificacoes", "Modificações Corporais"], ["tita", "Titã"], ["oficios", "Ofícios"],
  ].map(([id, nome]) => ({ id, nome, fichas: c.outros[id], base: c.base }));
  return (
    <div className="bal-grade-areas">
      <Cartao titulo="Feitiços por Tipo" base={c.feiticos.fichas}>
        <Barras rotulo="Feitiços por Tipo" porBase={false} itens={deContagem(c.feiticos.porTipo, ROTULOS_LISTAS.tipoFeitico)} />
      </Cartao>
      <Cartao titulo="Feitiços por Nível" base={c.feiticos.fichas}
        tabela={{ rotulo: "Feitiços por Nível", colunas: ["Nível", "Feitiços"], linhas: niveis.map((n) => [n.rotulo, fmtInteiro.format(n.valor)]) }}>
        <Colunas dados={niveis} formatarY={fmtInteiro.format} rotuloEixo="Feitiços por Nível"
          dica={(d) => <><strong>{fmtInteiro.format(d.valor)}</strong> <span>Nível {d.rotulo}</span></>} />
      </Cartao>
      <Cartao titulo="Feitiços por Ação" base={c.feiticos.fichas}>
        <Barras rotulo="Feitiços por Ação" porBase={false} itens={deContagem(c.feiticos.porAcao, ROTULOS_LISTAS.acao)} />
      </Cartao>
      <Cartao titulo="Armas Criadas" base={c.armas.fichas}>
        <Barras titulo rotulo="Armas por Classe" porBase={false} itens={deContagem(c.armas.porClasse, ROTULOS_LISTAS.classeArma)} />
        <Barras titulo rotulo="Armas por Categoria" porBase={false} itens={deContagem(c.armas.porCategoria, ROTULOS_LISTAS.categoriaArma)} />
        <dl className="bal-medianas">
          <div><dt>Custo Mediano</dt><dd>{num(c.armas.custo.p50)}</dd></div>
          <div><dt>Crítico Mediano</dt><dd>{num(c.armas.critico.p50)}</dd></div>
        </dl>
      </Cartao>
      <Cartao titulo="Domínios e Invocações" base={c.base}>
        <Barras titulo rotulo="Domínios por Versão" porBase={false} itens={deContagem(c.dominios.porVersao, ROTULOS_LISTAS.versaoDominio)} />
        <Barras titulo rotulo="Invocações por Grau" porBase={false} itens={deContagem(c.invocacoes.porGrau, ROTULOS_LISTAS.grauInvocacao)} />
      </Cartao>
      <Cartao titulo="Fichas com Criações" base={c.base}>
        <Barras rotulo="Fichas com Criações" itens={outros} />
      </Cartao>
    </div>
  );
}

/* ---------- Evolução ---------- */
const dataCurta = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });
export function Evolucao({ linhas, agora, dias, opcao, setOpcao }) {
  const [cat, id] = opcao ? separarChave(opcao) : [null, null];
  const semanas = useMemo(() => evolucao(linhas, agora, dias, opcao ? { cat, id } : null), [linhas, agora, dias, opcao, cat, id]);
  const dados = semanas.map((s) => ({ rotulo: dataCurta.format(new Date(s.ate)), valor: s.fichas, adesao: s.adesao }));
  return (
    <div className="bal-area-coluna">
      <Cartao titulo="Fichas Recebidas por Semana" base={linhas.length}
        tabela={{ rotulo: "Fichas Recebidas por Semana", colunas: ["Semana Até", "Fichas"], linhas: dados.map((d) => [d.rotulo, fmtInteiro.format(d.valor)]) }}>
        <Colunas dados={dados} formatarY={fmtInteiro.format} rotuloEixo="Fichas por Semana"
          dica={(d) => <><strong>{fmtInteiro.format(d.valor)}</strong> <span>Semana até {d.rotulo}</span></>} />
      </Cartao>
      <div className="bal-ferramentas bal-ferramentas-area">
        <BuscaDeOpcao rotulo="Opção" aoEscolher={(k) => setOpcao(k)} />
        {opcao && <span className="bal-etiqueta">{ROTULOS[cat]} · {nomeDaOpcao(cat, id)}
          <button type="button" aria-label="Tirar Opção" onClick={() => setOpcao("")}><X size={13} aria-hidden="true" /></button></span>}
      </div>
      {opcao && (
        <Cartao titulo={`Adesão a ${nomeDaOpcao(cat, id)} por Semana`}
          tabela={{ rotulo: "Adesão por Semana", colunas: ["Semana Até", "Adesão", "Escolheram", "Base"],
            linhas: dados.map((d) => [d.rotulo, pct(d.adesao.taxa), fmtInteiro.format(d.adesao.escolheram),
              `${fmtInteiro.format(d.adesao.base)}${d.adesao.base < BASE_PEQUENA ? " · Base Pequena" : ""}`]) }}>
          <Linha dados={dados.map((d) => ({ rotulo: d.rotulo, valor: d.adesao.taxa, base: d.adesao.base, escolheram: d.adesao.escolheram }))}
            rotuloEixo="Adesão por Semana"
            dica={(d) => <><strong>{pct(d.valor)}</strong> <span>Semana até {d.rotulo}</span>
              <span>{fmtInteiro.format(d.escolheram)} de {fmtInteiro.format(d.base)}{d.base < BASE_PEQUENA ? " · Base Pequena" : ""}</span></>} />
        </Cartao>
      )}
    </div>
  );
}

/* ---------- Busca de opção (Tem e Não Tem, Evolução) ---------- */
export function BuscaDeOpcao({ rotulo, aoEscolher, acoes }) {
  const [texto, setTexto] = useState("");
  const termo = useDeferredValue(texto);
  const resultados = useMemo(() => buscarOpcoes(termo, 12), [termo]);
  const id = `bal-busca-${rotulo.replace(/\W/g, "")}`;
  return (
    <div className="bal-busca-opcao">
      <label className="bal-campo">
        <span>{rotulo}</span>
        <span className="bal-busca">
          <Search size={15} aria-hidden="true" />
          <input type="search" value={texto} placeholder="Buscar Opção" aria-controls={id} aria-autocomplete="list"
            onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setTexto(""); }} />
        </span>
      </label>
      {texto.trim() && (
        <ul className="bal-resultados" id={id} aria-label={`Resultados de ${rotulo}`}>
          {resultados.length ? resultados.map((r) => (
            <li key={r.chave}>
              <span className="bal-resultado-nome">{r.nome}<span className="bal-base-texto bal-bloco">{r.categoria}</span></span>
              {acoes ? acoes.map(([nome, valor]) => (
                <button key={valor} type="button" className="bal-botao-icone" onClick={() => { aoEscolher(r.chave, valor); setTexto(""); }}>{nome}</button>
              )) : <button type="button" className="bal-botao-icone" onClick={() => { aoEscolher(r.chave); setTexto(""); }}>Escolher</button>}
            </li>
          )) : <li className="bal-vazio-curto">Nenhuma Opção</li>}
        </ul>
      )}
    </div>
  );
}


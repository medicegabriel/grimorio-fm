import { useId, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, Table2 } from "lucide-react";
import { BASE_PEQUENA } from "./painel-dados.js";
import { fmtInteiro, marcasDoEixo, num, pct } from "./painel-formato.js";

/* OS GRÁFICOS DO PAINEL 2, em SVG e CSS próprios (sem biblioteca, o painel é a única tela que os carrega). Regras da skill
   dataviz: uma cor para a série (validada no fundo do painel), marcas finas, grade em traço fino, valor escrito no hover,
   no foco do teclado e na tabela de cada gráfico, que é o par acessível de todos eles. */


export function BasePequena({ base, curto = false }) {
  if (base >= BASE_PEQUENA) return null;
  return (
    <span className="bal-base-pequena" title={curto ? "Base Pequena" : undefined}>
      <AlertTriangle size={13} aria-hidden="true" />{curto ? <span className="bal-sr">Base Pequena</span> : "Base Pequena"}
    </span>
  );
}

/** A porcentagem sempre com a base ao lado: "42% de 118". */
export function ComBase({ taxa, escolheram, base }) {
  return (
    <span className="bal-com-base">
      <strong>{pct(taxa)}</strong>
      <span className="bal-base-texto">{fmtInteiro.format(escolheram)} de {fmtInteiro.format(base)}</span>
      <BasePequena base={base} curto />
    </span>
  );
}

function useLargura() {
  const ref = useRef(null);
  const [largura, setLargura] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const medir = () => setLargura(Math.floor(el.getBoundingClientRect().width));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, largura];
}

/** O cartão de um gráfico: título, contagem e o botão da tabela, que troca o desenho pelos números. */
export function Cartao({ titulo, base, acoes, tabela, children, className = "" }) {
  const [verTabela, setVerTabela] = useState(false);
  const id = useId();
  return (
    <section className={`bal-painel bal-cartao ${className}`} aria-labelledby={id}>
      <div className="bal-cartao-topo">
        <h2 id={id}>{titulo}</h2>
        <div className="bal-cartao-acoes">
          {base != null && <span className="bal-base-texto">{fmtInteiro.format(base)} {base === 1 ? "ficha" : "fichas"}</span>}
          {acoes}
          {tabela && (
            <button type="button" className="bal-botao-icone" aria-pressed={verTabela} onClick={() => setVerTabela(!verTabela)}>
              <Table2 size={15} aria-hidden="true" /> {verTabela ? "Ver Gráfico" : "Ver Tabela"}
            </button>
          )}
        </div>
      </div>
      {verTabela && tabela ? <TabelaSimples {...tabela} /> : children}
    </section>
  );
}

export function TabelaSimples({ colunas, linhas, rotulo }) {
  return (
    <div className="bal-tabela-rolagem">
      <table className="bal-tabela" aria-label={rotulo}>
        <thead><tr>{colunas.map((c, i) => <th key={c} scope="col" className={i ? "bal-num" : undefined}>{c}</th>)}</tr></thead>
        <tbody>
          {linhas.map((l, i) => (
            <tr key={i}>{l.map((v, j) => (j === 0 ? <th key={j} scope="row">{v}</th> : <td key={j} className="bal-num">{v}</td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* O plano de um gráfico de faixas ao longo de X (colunas, faixas por nível, linha). Cada posição de X tem uma área de toque
   do tamanho da banda inteira, com foco de teclado, e a dica mostra os valores dela. */
function Plano({ n, rotulos, dominio, altura = 220, formatarY = num, rotuloEixo, dica, rotuloDaPosicao, children }) {
  const [ref, largura] = useLargura();
  const [ativo, setAtivo] = useState(null);
  const margem = { topo: 12, direita: 12, baixo: 30, esquerda: 44 };
  const w = Math.max(0, largura - margem.esquerda - margem.direita);
  const h = altura - margem.topo - margem.baixo;
  const marcas = marcasDoEixo(dominio[0], dominio[1]);
  const [y0, y1] = [Math.min(dominio[0], marcas[0]), Math.max(dominio[1], marcas.at(-1))];
  const y = (v) => margem.topo + h - ((v - y0) / (y1 - y0 || 1)) * h;
  const banda = n ? w / n : 0;
  const x = (i) => margem.esquerda + banda * i + banda / 2;
  // Rótulos de X: espaçados para não colidirem (cerca de 34 px por rótulo).
  const salto = Math.max(1, Math.ceil(34 / Math.max(banda, 1)));
  const escalas = { x, y, banda, topo: margem.topo, base: margem.topo + h, ativo };
  const mover = (i) => setAtivo(Math.max(0, Math.min(n - 1, i)));
  return (
    <div className="bal-plano" ref={ref} style={{ blockSize: altura }} onPointerLeave={() => setAtivo(null)}>
      {largura > 0 && (
        <svg width={largura} height={altura} role="group" aria-label={rotuloEixo}>
          {marcas.map((m) => (
            <g key={m}>
              <line className="bal-grade" x1={margem.esquerda} x2={margem.esquerda + w} y1={y(m)} y2={y(m)} />
              <text className="bal-eixo" x={margem.esquerda - 8} y={y(m)} dy="0.32em" textAnchor="end">{formatarY(m)}</text>
            </g>
          ))}
          <line className="bal-linha-base" x1={margem.esquerda} x2={margem.esquerda + w} y1={y(y0)} y2={y(y0)} />
          {rotulos.map((r, i) => (i % salto === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= salto) ? (
            <text key={i} className="bal-eixo" x={x(i)} y={altura - 10} textAnchor="middle">{r}</text>
          ) : null)}
          {ativo != null && <line className="bal-cruz" x1={x(ativo)} x2={x(ativo)} y1={margem.topo} y2={margem.topo + h} />}
          {children(escalas)}
          {rotulos.map((r, i) => (
            <rect key={i} className="bal-toque" x={margem.esquerda + banda * i} y={margem.topo} width={banda} height={h}
              tabIndex={0} aria-label={rotuloDaPosicao(i)}
              onPointerMove={() => setAtivo(i)} onFocus={() => setAtivo(i)} onBlur={() => setAtivo(null)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") { e.preventDefault(); mover(i + 1); e.currentTarget.nextSibling?.focus(); }
                if (e.key === "ArrowLeft") { e.preventDefault(); mover(i - 1); e.currentTarget.previousSibling?.focus?.(); }
              }} />
          ))}
        </svg>
      )}
      {ativo != null && largura > 0 && (
        <div className="bal-dica" role="presentation"
          style={{ insetInlineStart: Math.min(Math.max(x(ativo), 90), largura - 90), insetBlockStart: 4 }}>
          {dica(ativo)}
        </div>
      )}
    </div>
  );
}

/** Colunas: contagens ou taxas por posição. Coluna de base pequena sai apagada, e a dica e a tabela dizem por quê. */
export function Colunas({ dados, formatarY = num, altura, rotuloEixo, dica, porcentagem = false }) {
  const max = Math.max(porcentagem ? 0.05 : 1, ...dados.map((d) => d.valor ?? 0));
  return (
    <Plano n={dados.length} rotulos={dados.map((d) => d.rotulo)} dominio={[0, porcentagem ? Math.min(1, max) : max]}
      altura={altura} formatarY={formatarY} rotuloEixo={rotuloEixo} dica={(i) => dica(dados[i])}
      rotuloDaPosicao={(i) => `${dados[i].rotulo}: ${formatarY(dados[i].valor ?? 0)}`}>
      {({ x, y, banda, base, ativo }) => dados.map((d, i) => {
        if (!d.valor) return null;
        const larg = Math.min(24, Math.max(2, banda - 2));
        const topo = y(d.valor);
        const alt = Math.max(1, base - topo);
        const r = Math.min(4, larg / 2, alt);
        const x0 = x(i) - larg / 2;
        const caminho = `M${x0},${base}V${topo + r}Q${x0},${topo} ${x0 + r},${topo}H${x0 + larg - r}Q${x0 + larg},${topo} ${x0 + larg},${topo + r}V${base}Z`;
        const fraca = d.base != null && d.base < BASE_PEQUENA;
        return <path key={i} d={caminho} className={`bal-coluna${fraca ? " bal-fraca" : ""}${ativo === i ? " bal-ativa" : ""}`} />;
      })}
    </Plano>
  );
}

/** Faixas por nível: 10 a 90 e 25 a 75 em véu, mediana em linha. `dominio` fixo serve aos pequenos múltiplos. */
export function Faixas({ faixas, altura = 240, dominio, rotuloEixo, formatarY = num }) {
  const comDados = faixas.filter((f) => f.n > 0);
  const dom = dominio ?? [Math.min(0, ...comDados.map((f) => f.p10)), Math.max(1, ...comDados.map((f) => f.p90))];
  const caminhoDe = (pts) => pts.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join("");
  return (
    <Plano n={faixas.length} rotulos={faixas.map((f) => f.rotulo)} dominio={dom} altura={altura} formatarY={formatarY}
      rotuloEixo={rotuloEixo}
      rotuloDaPosicao={(i) => {
        const f = faixas[i];
        return f.n ? `Nível ${f.rotulo}: mediana ${num(f.p50)}, de ${num(f.p25)} a ${num(f.p75)}, ${f.n} fichas` : `Nível ${f.rotulo}: sem fichas`;
      }}
      dica={(i) => {
        const f = faixas[i];
        return (
          <>
            <strong>{f.n ? num(f.p50) : "·"}</strong> <span>Mediana · Nível {f.rotulo}</span>
            {f.n > 0 && <span>{num(f.p25)} a {num(f.p75)} (25 a 75)</span>}
            {f.n > 0 && <span>{num(f.p10)} a {num(f.p90)} (10 a 90)</span>}
            <span>{fmtInteiro.format(f.n)} fichas{f.n > 0 && f.n < BASE_PEQUENA ? " · Base Pequena" : ""}</span>
          </>
        );
      }}>
      {({ x, y, ativo }) => {
        const pontos = faixas.map((f, i) => [i, f]).filter(([, f]) => f.n > 0);
        const veu = (a, b) => `${caminhoDe(pontos.map(([i, f]) => [x(i), y(f[a])]))}${pontos.slice().reverse()
          .map(([i, f]) => `L${x(i)},${y(f[b])}`).join("")}Z`;
        return (
          <g>
            {pontos.length > 1 && <path className="bal-veu-largo" d={veu("p90", "p10")} />}
            {pontos.length > 1 && <path className="bal-veu-medio" d={veu("p75", "p25")} />}
            {pontos.length > 1 && <path className="bal-mediana" d={caminhoDe(pontos.map(([i, f]) => [x(i), y(f.p50)]))} />}
            {pontos.map(([i, f]) => (
              <circle key={i} className={`bal-ponto${f.n < BASE_PEQUENA ? " bal-fraca" : ""}`} cx={x(i)} cy={y(f.p50)}
                r={ativo === i ? 5 : 4} />
            ))}
          </g>
        );
      }}
    </Plano>
  );
}

/** Linha de taxa por posição, com lacuna onde não há base. */
export function Linha({ dados, altura = 200, rotuloEixo, dica }) {
  const max = Math.max(0.05, ...dados.map((d) => d.valor ?? 0));
  return (
    <Plano n={dados.length} rotulos={dados.map((d) => d.rotulo)} dominio={[0, Math.min(1, max)]} altura={altura}
      formatarY={pct} rotuloEixo={rotuloEixo} dica={(i) => dica(dados[i])}
      rotuloDaPosicao={(i) => `${dados[i].rotulo}: ${dados[i].valor == null ? "sem base" : pct(dados[i].valor)}`}>
      {({ x, y, ativo }) => {
        const trechos = [];
        let atual = [];
        dados.forEach((d, i) => {
          if (d.valor == null) { if (atual.length) trechos.push(atual); atual = []; } else atual.push([x(i), y(d.valor)]);
        });
        if (atual.length) trechos.push(atual);
        return (
          <g>
            {trechos.filter((t) => t.length > 1).map((t, k) => (
              <path key={k} className="bal-mediana" d={t.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join("")} />
            ))}
            {dados.map((d, i) => d.valor == null ? null : (
              <circle key={i} className={`bal-ponto${d.base < BASE_PEQUENA ? " bal-fraca" : ""}`} cx={x(i)} cy={y(d.valor)}
                r={ativo === i ? 5 : 4} />
            ))}
          </g>
        );
      }}
    </Plano>
  );
}

/** Barras horizontais em HTML, para listas curtas com rótulo longo (Origens, Especializações). */
export function Barras({ itens, rotulo, porBase = true, titulo = false }) {
  const max = Math.max(1, ...itens.map((i) => (porBase ? (i.base ? i.fichas / i.base : 0) : i.fichas)));
  const lista = (
    <ul className="bal-barras" aria-label={rotulo}>
      {itens.map((i) => {
        const taxa = i.base ? i.fichas / i.base : 0;
        const valor = porBase ? taxa : i.fichas;
        return (
          <li key={i.id}>
            <span className="bal-barra-nome">{i.nome}</span>
            <span className="bal-barra-trilho" aria-hidden="true"><span style={{ inlineSize: `${(valor / max) * 100}%` }} /></span>
            <span className="bal-barra-valor">
              {porBase ? <ComBase taxa={taxa} escolheram={i.fichas} base={i.base} /> : <strong>{fmtInteiro.format(i.fichas)}</strong>}
            </span>
          </li>
        );
      })}
    </ul>
  );
  return titulo ? <div className="bal-subgrupo"><h3 className="bal-subtitulo">{rotulo}</h3>{lista}</div> : lista;
}

/* A grade de calor: rampa de uma tonalidade, escura no menor valor da grade (o fundo é escuro) e clara no maior. O
   número fica escrito em toda célula, então a cor só reforça a comparação entre elas. */
const RAMPA = ["#0e3d7e", "#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7"];
export function GradeDeCalor({ linhas, colunas, rotulo, valor = (l, j) => l.valores[j], formatar = fmtInteiro.format }) {
  const valores = linhas.flatMap((l) => colunas.map((_, j) => valor(l, j))).filter((v) => v > 0);
  const piso = Math.min(...valores), teto = Math.max(...valores);
  const passoDe = (v) => (teto > piso ? Math.min(RAMPA.length - 1, Math.floor(((v - piso) / (teto - piso)) * RAMPA.length)) : 2);
  return (
    <div className="bal-tabela-rolagem">
      <table className="bal-tabela bal-calor" aria-label={rotulo}>
        <thead><tr><th scope="col" />{colunas.map((c) => <th key={c.id} scope="col" className="bal-num">{c.nome}</th>)}</tr></thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id}>
              <th scope="row">{l.nome}</th>
              {colunas.map((c, j) => {
                const v = valor(l, j);
                const passo = v ? passoDe(v) : -1;
                return (
                  <td key={c.id} className={`bal-num${passo >= 3 ? " bal-calor-claro" : ""}`}
                    style={passo >= 0 ? { background: RAMPA[passo] } : undefined}>{v ? formatar(v) : "·"}</td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

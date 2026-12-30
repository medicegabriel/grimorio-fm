import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, FileUp } from "lucide-react";
import { LUZ_AMBIENTE } from "../contrato-cena.js";
import { lojaDeCenasDoAparelho } from "../cena-loja.js";
import { nomeDoArquivo } from "../gaveta.js";
import { comImagemDecodificada } from "../importar/limites.js";
import { depositoDoAparelho } from "../midia.js";
import CalibrarMapa from "./CalibrarMapa.jsx";
import { CORES_DE_PAREDE } from "./primitivas.js";
import {
  ELEMENTOS_DA_PREVIA, EXTENSOES_ACEITAS, METROS_MINIMOS, PORTAL, aplicarEscolhas, comCenaAtiva, contagensDaCena,
  escolhasIniciais, importarPrevia, metrosValidos, textoDaContagem,
} from "./importacao-dados.js";
import "../ferramentas/ferramentas.css";
import "./vtt.css"; // `.vtt-botao`, `.vtt-aviso` e `.vtt-opcao`, também quando o painel abre sem a moldura
import "./importacao.css";

/* VTT dos Encontros, o painel IMPORTAR MAPA: a Prévia de Importação (seção 3.6, passos 13 e 14). Tarefa T-22,
   2026-12-14. Entra pelo encaixe de painel de T-11 (registro em ./importacao.js).

   O arquivo é lido num Worker (T-20), e nada é gravado antes do botão Importar. A imagem da prévia é reduzida
   na fila de uma decodificação por vez (T-59), nunca o original inteiro num canvas.

   PROPRIEDADES DE FORA, para quem montar o painel sem cena na tela (o botão Importar Mapa do cabeçalho):
   `cena` pode faltar, `contexto.grupo` é a lista da biblioteca e `contexto.aoAbrirCena(id)` abre a cena
   importada, devolvendo falso quando não abriu. `arquivosIniciais` são os que alguém soltou no mapa: a leitura começa sozinha. Dentro do mapa, sem essas duas, valem a lista da cena aberta e
   a troca de cena do Encontro (`contexto.mesa.acoes`). `aoOcupar(sim)` avisa que a gravação está em curso. */

const LADO_DA_PREVIA = 1280;
const SEM_LEITURA = "Não Foi Possível Ler o Arquivo";
const SEM_IMPORTACAO = "Não Foi Possível Importar";
const AMBIENTES = [[LUZ_AMBIENTE.PLENA, "Plena"], [LUZ_AMBIENTE.PENUMBRA, "Penumbra"], [LUZ_AMBIENTE.ESCURIDAO, "Escuridão"]];
const RESPOSTAS = [[PORTAL.JANELA, "Janela"], [PORTAL.ABERTA, "Porta Aberta"]];

/* Cada elemento tem cor e traço próprios, para a cor nunca ser a única pista (norma D-32). */
const TRACOS = {
  paredes: { cor: CORES_DE_PAREDE.parede, largura: 2.5 },
  objetos: { cor: CORES_DE_PAREDE.objetoAlto, largura: 2.5, tracejado: "2 4" },
  janelas: { cor: CORES_DE_PAREDE.janela, largura: 3, tracejado: "7 4" },
  portas: { cor: CORES_DE_PAREDE.porta, largura: 5 },
  abertas: { cor: CORES_DE_PAREDE.porta, largura: 2, tracejado: "3 5" },
  luzes: { cor: "#ffdf9e", largura: 1.5, tracejado: "4 4" },
};

function Aviso({ children, papel = "status" }) {
  return (
    <div className="vtt-aviso" role={papel}>
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

/* A imagem em tamanho de tela. O original só passa pela decodificação, e o bitmap dele é fechado pela fila. */
function useImagemReduzida(midia) {
  const [feita, setFeita] = useState(null);
  useEffect(() => {
    let vivo = true;
    let bitmap = null;
    const fator = Math.min(1, LADO_DA_PREVIA / Math.max(midia.largura, midia.altura));
    comImagemDecodificada(midia.blob, (imagem) => createImageBitmap(imagem, 0, 0, imagem.width, imagem.height, {
      resizeWidth: Math.max(1, Math.round(imagem.width * fator)),
      resizeHeight: Math.max(1, Math.round(imagem.height * fator)),
      resizeQuality: "medium",
    })).then((r) => {
      if (!r.ok) throw new Error("Imagem Recusada");
      if (!vivo) {
        r.valor.close();
        return;
      }
      bitmap = r.valor;
      setFeita({ sha256: midia.sha256, bitmap });
    }).catch(() => vivo && setFeita({ sha256: midia.sha256, falhou: true }));
    return () => {
      vivo = false;
      bitmap?.close();
    };
  }, [midia]);
  return feita?.sha256 === midia.sha256 ? feita : null;
}

const segmento = ({ a, b }) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;
const circulo = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/* Um caminho por tipo de elemento, para 20.000 paredes não virarem 20.000 nós. O traço não escala com o mapa. */
function caminhos(cena) {
  const por = { paredes: "", objetos: "", janelas: "", portas: "", abertas: "", luzes: "", focos: "" };
  const pxPorMetro = cena.grade.celulaPx / cena.grade.metrosPorCelula;
  for (const piso of cena.pisos) {
    for (const p of piso.paredes) {
      const grupo = p.tipo === "janela" ? "janelas" : p.tipo === "objetoAlto" || p.tipo === "objeto" ? "objetos" : "paredes";
      por[grupo] += segmento(p);
    }
    for (const porta of piso.portas) por[porta.estado === "aberta" ? "abertas" : "portas"] += segmento(porta);
    for (const luz of piso.luzes) {
      // Um traço de comprimento zero com ponta redonda é um ponto do tamanho da tela.
      por.focos += `M${luz.x} ${luz.y}h0`;
      if (luz.raioPenumbraM > 0) por.luzes += circulo(luz.x, luz.y, luz.raioPenumbraM * pxPorMetro);
    }
  }
  return por;
}

function Caminho({ d, cor, largura, tracejado }) {
  if (!d) return null;
  const comum = { d, fill: "none", vectorEffect: "non-scaling-stroke", strokeDasharray: tracejado };
  return (
    <>
      <path {...comum} stroke="#000000" strokeOpacity="0.65" strokeWidth={largura + 2} />
      <path {...comum} stroke={cor} strokeWidth={largura} />
    </>
  );
}

function MapaDaPrevia({ midia, cena, destaque, rotulo }) {
  const imagem = useImagemReduzida(midia);
  const tela = useRef(null);
  useEffect(() => {
    const el = tela.current;
    if (!el || !imagem?.bitmap) return;
    el.width = imagem.bitmap.width;
    el.height = imagem.bitmap.height;
    el.getContext("2d").drawImage(imagem.bitmap, 0, 0);
  }, [imagem]);

  const d = useMemo(() => caminhos(cena), [cena]);
  if (imagem?.falhou) return <Aviso papel="alert">Não Foi Possível Mostrar a Imagem</Aviso>;
  return (
    <div
      className="vtt-imp-mapa" role="img" aria-label={rotulo} aria-busy={!imagem}
      style={{ aspectRatio: `${midia.largura} / ${midia.altura}`, width: `min(100%, calc(48dvh * ${midia.largura / midia.altura}))` }}
    >
      <canvas ref={tela} aria-hidden="true" />
      <svg viewBox={`0 0 ${midia.largura} ${midia.altura}`} aria-hidden="true">
        <Caminho d={d.paredes} {...TRACOS.paredes} />
        <Caminho d={d.objetos} {...TRACOS.objetos} />
        <Caminho d={d.janelas} {...TRACOS.janelas} />
        <Caminho d={d.abertas} {...TRACOS.abertas} />
        <Caminho d={d.portas} {...TRACOS.portas} />
        <Caminho d={d.luzes} {...TRACOS.luzes} />
        {d.focos && (
          <>
            <path d={d.focos} stroke="#000000" strokeWidth="11" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={d.focos} stroke={TRACOS.luzes.cor} strokeWidth="7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </>
        )}
        {destaque && (
          <path d={segmento(destaque)} className="vtt-imp-destaque" fill="none" vectorEffect="non-scaling-stroke" data-destaque="" />
        )}
      </svg>
    </div>
  );
}

/* A legenda: o mesmo traço do mapa ao lado da contagem. */
function Amostra({ tipo }) {
  const { cor, largura, tracejado } = TRACOS[tipo];
  return (
    <svg className="vtt-imp-amostra" viewBox="0 0 22 10" width="22" height="10" aria-hidden="true">
      {tipo === "luzes"
        ? <circle cx="11" cy="5" r="4" fill={cor} />
        : <line x1="1" y1="5" x2="21" y2="5" stroke={cor} strokeWidth={largura} strokeDasharray={tracejado} />}
    </svg>
  );
}

function Portais({ ambiguos, respostas, aoEscolher, aoDestacar }) {
  const [aberto, setAberto] = useState(false);
  const dadas = ambiguos.map((p) => respostas[p.id]);
  const todas = dadas.every((r) => r === dadas[0]) ? dadas[0] : null;
  const emTodas = (valor) => aoEscolher(Object.fromEntries(ambiguos.map((p) => [p.id, valor])));
  return (
    <fieldset className="vtt-imp-grupo">
      <legend>Porta Aberta ou Janela ({ambiguos.length})</legend>
      <div className="vtt-imp-linha">
        {RESPOSTAS.map(([valor, rotulo]) => (
          <label key={valor} className="vtt-opcao">
            <input type="radio" name="vtt-imp-portais" checked={todas === valor} onChange={() => emTodas(valor)} />
            {rotulo}
          </label>
        ))}
      </div>
      {ambiguos.length > 1 && (
        <details onToggle={(e) => setAberto(e.currentTarget.open)}>
          <summary>Uma a Uma</summary>
          {aberto && (
            <div className="vtt-imp-uma-a-uma">
              {ambiguos.map((p, i) => (
                <label
                  key={p.id} className="vtt-fer-campo"
                  onMouseEnter={() => aoDestacar(p.porta)} onMouseLeave={() => aoDestacar(null)}
                >
                  Abertura {i + 1}
                  <select
                    value={respostas[p.id]} onFocus={() => aoDestacar(p.porta)} onBlur={() => aoDestacar(null)}
                    onChange={(e) => aoEscolher({ ...respostas, [p.id]: e.target.value })}
                  >
                    {RESPOSTAS.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
        </details>
      )}
    </fieldset>
  );
}

function PreviaDaCena({ lote, indice, escolha, aoMudar }) {
  const [destaque, setDestaque] = useState(null);
  const [indicePiso, setIndicePiso] = useState(0);
  const lida = lote.cenas[indice];
  const previa = lote.previas[indice];
  // Só as escolhas refazem a cena: o destaque de uma abertura não recalcula milhares de paredes.
  const cena = useMemo(() => aplicarEscolhas(lida, previa, escolha), [lida, previa, escolha]);
  const piso = cena.pisos[indicePiso] ?? cena.pisos[0];
  const cenaDoPiso = useMemo(() => ({ ...cena, pisos: [piso] }), [cena, piso]);
  const midia = lote.midias.find((m) => m.sha256 === piso.mapas[0]?.midia);
  const contagens = contagensDaCena(cenaDoPiso);
  const [porX, porY] = previa.escalaPx;
  const idsDoPiso = new Set([...piso.paredes, ...piso.portas].map((p) => p.id));
  const ambiguos = previa.escolhas.portais.filter((p) => idsDoPiso.has(p.id));

  return (
    <>
      {cena.pisos.length > 1 && (
        <label className="vtt-fer-campo">Piso
          <select aria-label="Piso da Prévia" value={indicePiso} onChange={(e) => { setIndicePiso(Number(e.target.value)); setDestaque(null); }}>
            {cena.pisos.map((p, i) => <option key={p.id} value={i}>{p.nome}</option>)}
          </select>
        </label>
      )}
      <MapaDaPrevia midia={midia} cena={cenaDoPiso} destaque={destaque} rotulo={`Prévia de ${lida.nome}`} />

      <div className="vtt-imp-medidas">
        <span>{Math.round(lida.largura / porX)} x {Math.round(lida.altura / porY)} Células</span>
        <span>{Math.round(lida.grade.celulaPx * 100) / 100} px por Célula</span>
        {lida.origem?.produtor && <span>{lida.origem.produtor}</span>}
      </div>

      <ul className="vtt-imp-contagens" aria-label="Contagens">
        {ELEMENTOS_DA_PREVIA.map(([tipo, um, varios]) => (
          <li key={tipo}><Amostra tipo={tipo} />{textoDaContagem(contagens[tipo], um, varios)}</li>
        ))}
      </ul>

      {previa.avisos.length > 0 && (
        <ul className="vtt-imp-avisos" aria-label="Avisos">
          {previa.avisos.map((aviso) => (
            <li key={aviso}><AlertTriangle size={16} aria-hidden="true" />{aviso}</li>
          ))}
        </ul>
      )}

      {ambiguos.length > 0 && (
        <Portais
          ambiguos={ambiguos} respostas={escolha.portais} aoDestacar={setDestaque}
          aoEscolher={(portais) => aoMudar({ portais })}
        />
      )}
      {previa.escolhas.objetos.length > 0 && (
        <label className="vtt-opcao">
          <span className="ec-caixa">
            <input type="checkbox" checked={escolha.objetosBloqueiam} onChange={(e) => aoMudar({ objetosBloqueiam: e.target.checked })} />
          </span>
          Objetos Bloqueiam Movimento
        </label>
      )}
      <div className="vtt-imp-campos">
        <label className="vtt-fer-campo">Luz Ambiente
          <select value={escolha.luz} onChange={(e) => aoMudar({ luz: e.target.value })}>
            {AMBIENTES.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo}</option>)}
          </select>
        </label>
        <label className="vtt-fer-campo">Metros por Célula
          <input
            type="number" inputMode="decimal" min={METROS_MINIMOS} step="any"
            value={escolha.metrosTexto ?? String(escolha.metrosPorCelula)}
            aria-invalid={!metrosValidos(escolha.metrosPorCelula)}
            onChange={(e) => aoMudar({ metrosTexto: e.target.value, metrosPorCelula: Number(e.target.value) })}
          />
        </label>
      </div>
      {!metrosValidos(escolha.metrosPorCelula) && <Aviso papel="alert">Metros por Célula Inválido</Aviso>}
    </>
  );
}

/* UVTT ou Foundry sem escala. A imagem solta não passa por aqui: ela é marcada em CalibrarMapa, com as casas à vista. */
function Calibrar({ arquivo, aoContinuar, aoCancelar }) {
  const enviar = (e) => {
    e.preventDefault();
    const valor = Number(new FormData(e.currentTarget).get("celula"));
    if (valor > 0) aoContinuar(valor);
  };
  return (
    <form className="vtt-imp-bloco" onSubmit={enviar}>
      <Aviso papel="alert">Escala da Grade Ausente: {arquivo}</Aviso>
      <label className="vtt-fer-campo">Pixels por Célula
        <input name="celula" type="number" inputMode="decimal" min="1" step="any" required />
      </label>
      <div className="vtt-imp-linha">
        <button type="submit" className="vtt-botao">Continuar</button>
        <button type="button" className="vtt-botao" onClick={aoCancelar}>Cancelar</button>
      </div>
    </form>
  );
}

const VAZIO = Object.freeze({ qual: "vazio" });

export default function PreviaImportacao({ cena, contexto, fechar, aoOcupar, arquivosIniciais = null }) {
  const [fase, setFase] = useState(VAZIO);
  const [gravando, setGravando] = useState(false);
  const [avisoDeCota, setAvisoDeCota] = useState(null);
  const trabalho = useRef(null);
  const pedido = useRef(0);
  const regiao = useRef(null);
  const seletor = useRef(null);
  const grupo = contexto?.grupo ?? cena?.grupo ?? null;

  const parar = () => {
    pedido.current += 1;
    trabalho.current?.terminate();
    trabalho.current = null;
  };
  useEffect(() => parar, []);
  useEffect(() => {
    aoOcupar?.(gravando);
    return () => aoOcupar?.(false);
  }, [gravando, aoOcupar]);

  // O botão que estava com o foco some a cada fase: o foco fica no painel, e o Esc continua fechando.
  const faseAnterior = useRef(fase.qual);
  useEffect(() => {
    if (faseAnterior.current === fase.qual) return;
    faseAnterior.current = fase.qual;
    regiao.current?.focus({ preventScroll: true });
  }, [fase.qual]);

  useEffect(() => {
    if (fase.qual !== "previa") return undefined;
    let vivo = true;
    depositoDoAparelho().avisoDeCota().then((a) => vivo && setAvisoDeCota(a)).catch(() => {});
    return () => { vivo = false; };
  }, [fase.qual]);

  const ler = (arquivos, calibracoes = [], tipo = "uvtt", imagens = {}) => {
    parar();
    const id = pedido.current;
    setFase({ qual: "lendo" });
    const receber = (resultado) => {
      if (id !== pedido.current) return;
      parar();
      if (resultado?.ok) {
        setFase({
          qual: "previa", lote: resultado, atual: 0, erro: null,
          escolhas: resultado.cenas.map((c, i) => escolhasIniciais(c, resultado.previas[i])),
        });
      } else if (resultado?.calibrar) {
        setFase({ qual: "calibrar", arquivos, calibracoes, indice: resultado.indice, tipo, imagens });
      } else if (tipo === "foundry" && resultado?.imagemSeparada) {
        setFase({ qual: "imagem-separada", arquivos, calibracoes, indice: resultado.indice ?? 0, imagens });
      } else if (tipo === "uvtt" && arquivos.every((f) => /\.json$/i.test(f.name))) {
        ler(arquivos, calibracoes, "foundry");
      } else {
        setFase({ qual: "erro", aviso: resultado?.aviso ?? SEM_LEITURA, arquivo: arquivos[resultado?.indice]?.name ?? null });
      }
    };
    try {
      const worker = tipo === "foundry"
        ? new Worker(new URL("../importar/foundry-da.js", import.meta.url), { type: "module" })
        : new Worker(new URL("../importar/uvtt.js", import.meta.url), { type: "module" });
      trabalho.current = worker;
      worker.onmessage = ({ data }) => { if (data?.id === id) receber(data.resultado); };
      worker.onerror = () => receber({ ok: false, aviso: SEM_LEITURA });
      const entradas = tipo === "foundry" ? arquivos.map((json, i) => ({ json, imagem: imagens[i] })) : undefined;
      worker.postMessage({ id, arquivos, entradas, opcoes: { grupo, calibracoes } });
    } catch {
      receber({ ok: false, aviso: SEM_LEITURA });
    }
  };

  const descartar = () => {
    parar();
    setFase(VAZIO);
  };

  const concluirArquivo = async (arquivo, { grade, pacote = false, decisoes } = {}) => {
    setGravando(true);
    setFase({ qual: "gravando" });
    try {
      const loja = lojaDeCenasDoAparelho();
      const deposito = depositoDoAparelho();
      let r;
      if (pacote) {
        const { importarPacote } = await import("../pacote.js");
        r = await importarPacote(arquivo, { grupo, loja, deposito, decisoes, encontros: contexto?.encontros });
      } else {
        const { importarImagem } = await import("../importar/imagem.js");
        r = await importarImagem(arquivo, { grupo, loja, deposito, grade });
      }
      if (r.perguntar) setFase({ qual: "conflitos", arquivo, conflitos: r.conflitos });
      else if (r.ok) {
        const cenas = pacote ? r.cenas : [{ id: r.cenaId }];
        setFase({
          qual: "importado",
          cenas: cenas.map(({ id }) => ({ id, nome: loja.lerCena(id)?.nome ?? id })),
          aviso: r.encontroPendente ? "O Encontro do Pacote Precisa Ser Importado pela Lista" : null,
        });
      } else setFase({ qual: "erro", aviso: r.aviso ?? SEM_IMPORTACAO, arquivo: arquivo.name });
    } catch {
      setFase({ qual: "erro", aviso: SEM_IMPORTACAO, arquivo: arquivo.name });
    } finally { setGravando(false); }
  };

  /* A imagem comum passa pela mesma calibração da gaveta e do convite. Só o cabeçalho é lido aqui. */
  const marcarImagem = async (arquivo) => {
    parar();
    const id = pedido.current;
    setFase({ qual: "lendo" });
    let ficha;
    try {
      const { inspecionarMapa } = await import("../importar/imagem.js");
      ficha = await inspecionarMapa(arquivo);
    } catch { ficha = { ok: false }; }
    if (id !== pedido.current) return;
    setFase(ficha.ok ? { qual: "calibrar-imagem", arquivo, ficha } : { qual: "erro", aviso: ficha.aviso ?? SEM_LEITURA, arquivo: arquivo.name });
  };

  const escolher = (arquivos) => {
    const primeiro = arquivos[0];
    if (!primeiro) return;
    const arquivoAvulso = (f) => /\.(grimorio-cena|png|jpe?g|webp)$/i.test(f.name);
    if (arquivos.length > 1 && arquivos.some(arquivoAvulso)) {
      setFase({ qual: "erro", aviso: "Escolha Uma Imagem ou Um Pacote por Vez" });
    } else if (/\.grimorio-cena$/i.test(primeiro.name)) {
      setFase({ qual: "pacote", arquivo: primeiro });
    } else if (arquivoAvulso(primeiro)) {
      marcarImagem(primeiro);
    } else ler(arquivos);
  };

  const comecar = useRef(null);
  useEffect(() => { comecar.current = () => escolher(arquivosIniciais); });
  useEffect(() => { if (arquivosIniciais?.length) comecar.current(); }, [arquivosIniciais]);

  const mudarEscolha = (mudancas) => setFase((f) => ({
    ...f, erro: null, escolhas: f.escolhas.map((e, i) => (i === f.atual ? { ...e, ...mudancas } : e)),
  }));

  const importar = async () => {
    const { lote, escolhas } = fase;
    setGravando(true);
    setFase((f) => ({ ...f, erro: null }));
    try {
      const feito = await importarPrevia({ lote, escolhas, midias: depositoDoAparelho(), loja: lojaDeCenasDoAparelho() });
      if (feito.ok) setFase({ qual: "importado", cenas: lote.cenas.map((c) => ({ id: c.id, nome: c.nome })) });
      else setFase((f) => ({ ...f, erro: feito.aviso ?? SEM_IMPORTACAO }));
    } catch {
      setFase((f) => ({ ...f, erro: SEM_IMPORTACAO }));
    } finally {
      setGravando(false);
    }
  };

  const mesa = contexto?.mesa;
  const abrirCena = contexto?.aoAbrirCena ?? (mesa?.acoes?.vtt && mesa.status !== "finalizado"
    ? (cenaId) => mesa.acoes.vtt(comCenaAtiva(cenaId))?.ok
    : null);
  const abrir = (id) => {
    if (abrirCena(id) !== false) fechar?.();
  };

  const escolherArquivos = (rotulo) => (
    <button type="button" className="vtt-botao" onClick={() => seletor.current?.click()}>
      <FileUp size={18} aria-hidden="true" />{rotulo}
    </button>
  );
  const invalido = fase.qual === "previa" && fase.escolhas.some((e) => !metrosValidos(e.metrosPorCelula));

  return (
    <div ref={regiao} className="vtt-imp" tabIndex={-1} data-fase={fase.qual}>
      <input
        ref={seletor} type="file" hidden multiple accept={EXTENSOES_ACEITAS}
        onChange={(e) => {
          const arquivos = [...e.target.files];
          e.target.value = "";
          escolher(arquivos);
        }}
      />

      {fase.qual === "vazio" && (
        <div className="vtt-imp-bloco">
          <span className="vtt-imp-vazio">Nenhum Arquivo Escolhido</span>
          {escolherArquivos("Escolher Arquivo")}
        </div>
      )}

      {fase.qual === "lendo" && (
        <div className="vtt-imp-bloco">
          <span role="status">Lendo</span>
          <button type="button" className="vtt-botao" onClick={descartar}>Cancelar</button>
        </div>
      )}

      {fase.qual === "calibrar" && (
        <Calibrar
          key={fase.indice} arquivo={fase.arquivos[fase.indice]?.name} aoCancelar={descartar}
          aoContinuar={(valor) => {
            const calibracoes = [...fase.calibracoes];
            // O Worker do Foundry lê a calibração como grade, e o do UVTT como número.
            calibracoes[fase.indice] = fase.tipo === "foundry" ? { celulaPx: valor } : valor;
            ler(fase.arquivos, calibracoes, fase.tipo, fase.imagens);
          }}
        />
      )}
      {fase.qual === "imagem-separada" && (
        <>
          <Aviso>Imagem Separada Necessária</Aviso>
          <label className="vtt-fer-campo">Escolher Imagem de {fase.arquivos[fase.indice]?.name}
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
              const imagem = e.target.files[0];
              if (imagem) ler(fase.arquivos, fase.calibracoes, "foundry", { ...fase.imagens, [fase.indice]: imagem });
            }} />
          </label>
        </>
      )}
      {fase.qual === "calibrar-imagem" && (
        <CalibrarMapa
          arquivo={fase.arquivo} ficha={fase.ficha} nome={nomeDoArquivo(fase.arquivo.name, "Mapa")}
          aoContinuar={(grade) => concluirArquivo(fase.arquivo, { grade })} onFechar={descartar}
        />
      )}
      {fase.qual === "gravando" && <span role="status">Importando</span>}
      {fase.qual === "pacote" && (
        <div className="vtt-imp-bloco">
          <strong>{fase.arquivo.name}</strong>
          <button type="button" className="vtt-botao" onClick={() => concluirArquivo(fase.arquivo, { pacote: true })}>Importar Pacote</button>
          <button type="button" className="vtt-botao" onClick={descartar}>Cancelar</button>
        </div>
      )}
      {fase.qual === "conflitos" && (
        <div className="vtt-imp-bloco">
          {fase.conflitos.map((c) => <Aviso key={c.id}>{c.nome}</Aviso>)}
          <button type="button" className="vtt-botao" disabled={fase.conflitos.some((c) => !c.podeSubstituir)}
            onClick={() => concluirArquivo(fase.arquivo, { pacote: true, decisoes: "substituir" })}>Substituir</button>
          <button type="button" className="vtt-botao" onClick={() => concluirArquivo(fase.arquivo, { pacote: true, decisoes: "copia" })}>Importar Como Cópia</button>
          <button type="button" className="vtt-botao" onClick={descartar}>Cancelar</button>
        </div>
      )}

      {fase.qual === "erro" && (
        <div className="vtt-imp-bloco">
          <Aviso papel="alert">{fase.arquivo ? `${fase.aviso}: ${fase.arquivo}` : fase.aviso}</Aviso>
          {escolherArquivos("Escolher Outro Arquivo")}
        </div>
      )}

      {fase.qual === "previa" && (
        <>
          {avisoDeCota && <Aviso>{avisoDeCota}</Aviso>}
          {fase.lote.cenas.length > 1 && (
            <label className="vtt-fer-campo">Cena
              <select value={fase.atual} disabled={gravando} onChange={(e) => setFase({ ...fase, atual: Number(e.target.value) })}>
                {fase.lote.cenas.map((c, i) => <option key={c.id} value={i}>{`${i + 1} de ${fase.lote.cenas.length}: ${c.nome}`}</option>)}
              </select>
            </label>
          )}
          <strong className="vtt-imp-nome" title={fase.lote.cenas[fase.atual].nome}>{fase.lote.cenas[fase.atual].nome}</strong>
          <fieldset className="vtt-imp-cena" disabled={gravando}>
            <PreviaDaCena
              key={fase.lote.cenas[fase.atual].id} lote={fase.lote} indice={fase.atual}
              escolha={fase.escolhas[fase.atual]} aoMudar={mudarEscolha}
            />
          </fieldset>
          {fase.erro && <Aviso papel="alert">{fase.erro}</Aviso>}
          <div className="vtt-imp-acoes">
            <button type="button" className="vtt-botao" onClick={importar} disabled={gravando || invalido}>
              {gravando ? "Importando" : fase.lote.cenas.length > 1 ? `Importar ${fase.lote.cenas.length} Cenas` : "Importar"}
            </button>
            <button type="button" className="vtt-botao" onClick={descartar} disabled={gravando}>Cancelar</button>
          </div>
        </>
      )}

      {fase.qual === "importado" && (
        <div className="vtt-imp-bloco">
          {fase.aviso && <Aviso>{fase.aviso}</Aviso>}
          <strong role="status">{textoDaContagem(fase.cenas.length, "Cena Importada", "Cenas Importadas")}</strong>
          <ul className="vtt-imp-feitas">
            {fase.cenas.map((c) => (
              <li key={c.id}>
                <span title={c.nome}>{c.nome}</span>
                {abrirCena && (
                  <button type="button" className="vtt-botao" onClick={() => abrir(c.id)} aria-label={`Abrir ${c.nome}`}>Abrir Cena</button>
                )}
              </li>
            ))}
          </ul>
          {escolherArquivos("Importar Outro Mapa")}
        </div>
      )}
    </div>
  );
}

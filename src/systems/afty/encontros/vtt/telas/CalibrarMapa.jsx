import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, X } from "lucide-react";
import { useCamadaDeVoltar } from "../../../../../celular/camadas.js";
import { casasDaMarca, marcaDasCasas, marcaInicial, marcasAConferir } from "../gaveta.js";
import { arredondar2 } from "../grade.js";
import { MARCAR, ajustarMarca, gradeDaMarca, marcaDoArrasto, marcaPelasLinhas, refinarMarcaNoArquivo } from "../importar/imagem.js";
import { comImagemDecodificada } from "../importar/limites.js";
import { TIPO_GRADE, normalizarGrade } from "../contrato-cena.js";
import "./gaveta.css";

/* VTT dos Encontros, MARCAR UMA CASA: a grade da imagem solta no mapa (2026-12-28).

   A conta é toda de `importar/imagem.js` e de `gaveta.js`. A imagem entra reduzida, pela fila de uma decodificação por vez, e a mesma
   cópia serve à lupa. Tudo que se marca é em px da imagem ORIGINAL. Depois de um arrasto a marca encosta nas linhas desenhadas.

   A mesma tela reabre um mapa já na cena (Ajustar Grade), com a marca de agora em `inicial`. Sem o arquivo neste aparelho (o
   co-Mestre da Sala), `arquivo` é null: Casas e Metros por Casa seguem valendo. */

const LADO_DA_COPIA = 2560;
const LINHAS_DEMAIS = 400;

function useCopia(arquivo) {
  const [copia, setCopia] = useState(null);
  useEffect(() => {
    if (!arquivo) return undefined;
    let vivo = true;
    let bitmap = null;
    comImagemDecodificada(arquivo, (imagem) => {
      const f = Math.min(1, LADO_DA_COPIA / Math.max(imagem.width, imagem.height));
      return createImageBitmap(imagem, 0, 0, imagem.width, imagem.height, {
        resizeWidth: Math.max(1, Math.round(imagem.width * f)), resizeHeight: Math.max(1, Math.round(imagem.height * f)), resizeQuality: "high",
      });
    }).then((r) => {
      if (!r.ok) throw new Error("Imagem Recusada");
      if (!vivo) { r.valor.close(); return; }
      bitmap = r.valor;
      setCopia({ bitmap });
    }).catch(() => vivo && setCopia({ falhou: true }));
    return () => { vivo = false; bitmap?.close(); };
  }, [arquivo]);
  return copia;
}

function linhasDaGrade({ largura, altura }, marca) {
  const celula = marca.lado / marca.n;
  if ((largura + altura) / celula > LINHAS_DEMAIS) return "";
  let d = "";
  for (let x = ((marca.x % celula) + celula) % celula; x <= largura; x += celula) d += `M${x} 0V${altura}`;
  for (let y = ((marca.y % celula) + celula) % celula; y <= altura; y += celula) d += `M0 ${y}H${largura}`;
  return d;
}

const QUINAS = [["Esquerda de Cima", 0, 0], ["Direita de Cima", 1, 0], ["Direita de Baixo", 1, 1], ["Esquerda de Baixo", 0, 1]];

/* A lupa em volta da marca. A vista só anda quando o gesto acaba, senão o quadrado fugiria do cursor. */
function Lupa({ copia, ficha, marca, aoMudar, aoSoltar }) {
  const caixa = useRef(null);
  const tela = useRef(null);
  const gesto = useRef(null);
  const [tamanho, setTamanho] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState(null);
  useLayoutEffect(() => {
    const observador = new ResizeObserver(([e]) => setTamanho({ w: e.contentRect.width, h: e.contentRect.height }));
    observador.observe(caixa.current);
    return () => observador.disconnect();
  }, []);
  const doMeio = { x: marca.x + marca.lado / 2, y: marca.y + marca.lado / 2, z: (0.46 * Math.min(tamanho.w, tamanho.h || 1)) / marca.lado };
  const v = vista ?? doMeio;
  const naLupa = (x, y) => [(x - v.x) * v.z + tamanho.w / 2, (y - v.y) * v.z + tamanho.h / 2];
  useLayoutEffect(() => {
    const el = tela.current;
    if (!el || !copia?.bitmap || !tamanho.w) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = Math.round(tamanho.w * dpr);
    el.height = Math.round(tamanho.h * dpr);
    const c = el.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.imageSmoothingQuality = "high";
    c.drawImage(copia.bitmap, tamanho.w / 2 - v.x * v.z, tamanho.h / 2 - v.y * v.z, ficha.largura * v.z, ficha.altura * v.z);
  }, [copia, ficha, tamanho, v.x, v.y, v.z]);

  const apertar = (e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const quina = e.target.dataset.quina;
    gesto.current = { x: e.clientX, y: e.clientY, marca, quina: quina ? QUINAS[Number(quina)] : null };
    setVista(v);
  };
  const mover = (e) => {
    const g = gesto.current;
    if (!g) return;
    const [dx, dy] = [(e.clientX - g.x) / v.z, (e.clientY - g.y) / v.z];
    if (!g.quina) { aoMudar({ ...g.marca, x: g.marca.x + dx, y: g.marca.y + dy }); return; }
    const [, qx, qy] = g.quina;
    const cresce = ((qx ? dx : -dx) + (qy ? dy : -dy)) / 2;
    const lado = Math.max(4 * g.marca.n, g.marca.lado + cresce);
    aoMudar({ ...g.marca, lado, x: qx ? g.marca.x : g.marca.x + g.marca.lado - lado, y: qy ? g.marca.y : g.marca.y + g.marca.lado - lado });
  };
  const soltar = () => {
    if (!gesto.current) return;
    gesto.current = null;
    setVista(null);
    aoSoltar();
  };
  const teclar = (e) => {
    const anda = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!anda) return;
    e.preventDefault();
    aoMudar(ajustarMarca(marca, e.shiftKey ? { dLado: anda[0] - anda[1] } : { dx: anda[0], dy: anda[1] }));
  };
  const [esquerda, topo] = naLupa(marca.x, marca.y);
  const lado = marca.lado * v.z;
  return (
    <div
      ref={caixa} className="vtt-lupa" tabIndex={0} role="group" aria-label="Casa Marcada"
      onPointerDown={apertar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={teclar}
    >
      <canvas ref={tela} aria-hidden="true" />
      {tamanho.w > 0 && (
        <div className="vtt-lupa-mira" style={{ left: esquerda, top: topo, width: lado, height: lado }}>
          {QUINAS.map(([nome, x, y], i) => (
            <i key={nome} data-quina={i} style={{ left: `calc(${x * 100}% - 9px)`, top: `calc(${y * 100}% - 9px)`, cursor: x === y ? "nwse-resize" : "nesw-resize" }} />
          ))}
        </div>
      )}
    </div>
  );
}

/* A tela cobre tudo, então o Tab dá a volta dentro dela. */
function prenderOFoco(e) {
  const lista = [...e.currentTarget.querySelectorAll("button:not(:disabled), input, [tabindex='0']")];
  const [primeiro, ultimo] = [lista[0], lista[lista.length - 1]];
  const [de, para] = e.shiftKey ? [primeiro, ultimo] : [ultimo, primeiro];
  if (document.activeElement !== de && document.activeElement !== e.currentTarget) return;
  e.preventDefault();
  para?.focus();
}

/** `aoContinuar(grade)` recebe a grade pronta para a cena. Sem grade, ela é a Livre, e a casa só diz o tamanho dos tokens. */
export default function CalibrarMapa({ arquivo, ficha, nome, metros = 1.5, inicial = null, rotulo = "Continuar", aoContinuar, onFechar }) {
  const copia = useCopia(arquivo);
  const [marca, setMarca] = useState(() => inicial ?? marcaInicial(ficha, arquivo?.name));
  const [textoDasCasas, setTextoDasCasas] = useState(null);
  const [textoDosMetros, setTextoDosMetros] = useState(String(metros).replace(".", ","));
  const [arrasto, setArrasto] = useState(null);
  const tela = useRef(null);
  const raiz = useRef(null);
  const pedido = useRef(0);
  useCamadaDeVoltar(true, onFechar);
  useEffect(() => { raiz.current?.focus({ preventScroll: true }); }, []);
  /* A grade desenhada na imagem, se houver, vence o palpite pelo tamanho. Só enquanto a pessoa não mexeu. */
  useEffect(() => {
    if (inicial || !arquivo) return undefined;
    let vivo = true;
    const meu = pedido.current;
    marcaPelasLinhas(arquivo, ficha, marcasAConferir(ficha, arquivo.name)).then((achada) => {
      if (vivo && achada && meu === pedido.current) setMarca({ ...achada, lado: achada.lado / achada.n, n: 1 });
    });
    return () => { vivo = false; };
  }, [arquivo, ficha, inicial]);
  useLayoutEffect(() => {
    const el = tela.current;
    if (!el || !copia?.bitmap) return;
    el.width = copia.bitmap.width;
    el.height = copia.bitmap.height;
    el.getContext("2d").drawImage(copia.bitmap, 0, 0);
  }, [copia]);

  const mudar = (nova) => { pedido.current += 1; setTextoDasCasas(null); setMarca(nova); };
  /* Encosta nas linhas desenhadas, e só se a pessoa não mexeu de novo enquanto isso. */
  const encostar = (qual) => {
    const meu = (pedido.current += 1);
    refinarMarcaNoArquivo(arquivo, qual, ficha).then((r) => { if (r.ajustada && meu === pedido.current) setMarca(r.marca); });
  };
  const ponto = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * ficha.largura, y: ((e.clientY - r.top) / r.height) * ficha.altura };
  };
  const nova = arrasto && marcaDoArrasto(arrasto.a, arrasto.b, MARCAR.UMA);
  const visivel = nova ?? marca;
  const m = Number(textoDosMetros.replace(",", "."));
  const metrosBons = m >= 0.1 && m <= 1000;
  const pronta = metrosBons ? gradeDaMarca(marca, { metrosPorCelula: m }) : null;
  const emMetros = (px) => String(arredondar2(Math.round(px / (marca.lado / marca.n)) * m)).replace(".", ",");
  const semGrade = () => aoContinuar(normalizarGrade({
    tipo: TIPO_GRADE.LIVRE, celulaPx: Math.round((marca.lado / marca.n) * 100) / 100, metrosPorCelula: metrosBons ? m : metros,
  }));

  return createPortal(
    <div
      ref={raiz} className="vtt-calibrar vtt afty-ficha" role="dialog" aria-modal="true" aria-label={`Marcar a Grade de ${nome}`} tabIndex={-1}
      // Nenhuma tecla daqui chega à janela de baixo nem ao mapa: o Tab e o Esc delas puxariam o foco ou fechariam as duas.
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") { e.preventDefault(); onFechar(); }
        if (e.key === "Tab") prenderOFoco(e);
      }}
    >
      <div className="vtt-calibrar-mapa">
        {!arquivo || copia?.falhou ? (
          <div className="vtt-aviso" role="alert"><AlertTriangle size={16} aria-hidden="true" />{arquivo ? "Não Foi Possível Mostrar a Imagem" : "Imagem Ausente Neste Aparelho"}</div>
        ) : (
          <div
            className="vtt-calibrar-imagem" aria-busy={!copia}
            style={{ aspectRatio: `${ficha.largura} / ${ficha.altura}`, width: `min(100cqw, calc(100cqh * ${ficha.largura / ficha.altura}))` }}
            onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); const p = ponto(e); setArrasto({ a: p, b: p }); }}
            onPointerMove={(e) => { if (arrasto) setArrasto({ a: arrasto.a, b: ponto(e) }); }}
            onPointerUp={(e) => {
              if (!arrasto) return;
              const feita = marcaDoArrasto(arrasto.a, ponto(e), MARCAR.UMA);
              setArrasto(null);
              // O clique sem arrasto leva a marca até ali, na mesma grade.
              if (feita) { mudar(feita); encostar(feita); return; }
              const celula = marca.lado / marca.n;
              const levar = (v, de) => de + Math.floor((v - de) / celula) * celula;
              mudar({ x: levar(arrasto.a.x, marca.x), y: levar(arrasto.a.y, marca.y), lado: celula, n: 1 });
            }}
            onPointerCancel={() => setArrasto(null)}
          >
            <canvas ref={tela} aria-hidden="true" />
            <svg className="vtt-calibrar-grade" viewBox={`0 0 ${ficha.largura} ${ficha.altura}`} aria-hidden="true">
              {!arrasto && <path d={linhasDaGrade(ficha, marca)} opacity="0.75" />}
              <rect x={visivel.x} y={visivel.y} width={visivel.lado} height={visivel.lado} />
            </svg>
          </div>
        )}
      </div>
      <div className="vtt-calibrar-lado">
        <Lupa copia={copia} ficha={ficha} marca={marca} aoMudar={mudar} aoSoltar={() => encostar(marca)} />
        <form className="vtt-calibrar-campos" onSubmit={(e) => { e.preventDefault(); if (pronta) aoContinuar(pronta); }}>
          <header>
            <strong>Marque Uma Casa</strong>
            <button type="button" className="vtt-botao" aria-label="Fechar" title="Fechar" onClick={onFechar}><X size={18} aria-hidden="true" /></button>
          </header>
          <div>
            <label className="ec-rotulado"><span>Casas</span>
              <input
                className="ec-campo" value={textoDasCasas ?? casasDaMarca(ficha, marca)}
                onChange={(e) => {
                  const texto = e.target.value.replace(/[^\dx ]/gi, "");
                  const feita = marcaDasCasas(ficha, texto, marca);
                  if (feita) mudar(feita);
                  setTextoDasCasas(texto);
                }}
                onBlur={() => setTextoDasCasas(null)}
              />
            </label>
            <label className="ec-rotulado"><span>Metros por Casa</span>
              <input className="ec-campo" inputMode="decimal" value={textoDosMetros} aria-invalid={!metrosBons} onChange={(e) => setTextoDosMetros(e.target.value.replace(/[^\d.,]/g, ""))} />
            </label>
          </div>
          <p className="vtt-calibrar-tamanho">
            <span>Tamanho do Mapa</span>
            <output>{metrosBons ? `${emMetros(ficha.largura)} x ${emMetros(ficha.altura)} m` : ""}</output>
          </p>
          <div>
            <button type="button" className="afty-botao" onClick={semGrade}>Usar Sem Grade</button>
            <button type="submit" className="afty-botao" data-afty-tom="destaque" disabled={!pronta}><Check aria-hidden="true" />{rotulo}</button>
          </div>
        </form>
      </div>
    </div>,
    document.querySelector(".ec-raiz") ?? document.body,
  );
}

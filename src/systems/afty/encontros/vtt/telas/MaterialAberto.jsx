import { useEffect, useState } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";

import TextoRico from "../../../ui/TextoRico.jsx";
import { TIPO_MATERIAL } from "../contrato-cena.js";
import "./notas.css";

/* VTT dos Encontros, o conteúdo de UM material (tarefa T-45), usado pelo painel Materiais e pela janela da Sala. A imagem só
   existe na memória desta tela: o endereço dela é solto quando o material sai do público ou a tela fecha. */

/* O pedido é de quem tem a chave `sha:tentativa`: a resposta de outro material nunca aparece neste. */
function Imagem({ sha, nome, baixar }) {
  const [tentativa, setTentativa] = useState(0);
  const chave = `${sha}:${tentativa}`;
  const [resposta, setResposta] = useState({ chave: null, url: null });
  useEffect(() => {
    let vivo = true;
    let url = null;
    Promise.resolve(baixar(sha)).catch(() => null).then((blob) => {
      if (!vivo) return;
      url = blob ? URL.createObjectURL(blob) : null;
      setResposta({ chave: `${sha}:${tentativa}`, url });
    });
    return () => {
      vivo = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [sha, tentativa, baixar]);
  if (resposta.chave !== chave) return <div className="vtt-carregando" role="status">Carregando Imagem</div>;
  if (!resposta.url) {
    return (
      <div className="vtt-aviso" role="alert">
        <AlertTriangle size={16} aria-hidden="true" /><span>Imagem Indisponível</span>
        <button type="button" className="vtt-botao" onClick={() => setTentativa((n) => n + 1)}><RotateCw size={16} aria-hidden="true" />Tentar de Novo</button>
      </div>
    );
  }
  return <img className="vtt-notas-imagem" src={resposta.url} alt={nome} />;
}

export default function MaterialAberto({ material, baixar }) {
  return (
    <div className="vtt-notas-corpo">
      {material.tipo === TIPO_MATERIAL.IMAGEM && <Imagem sha={material.midia} nome={material.titulo || "Imagem do Material"} baixar={baixar} />}
      {material.texto && <TextoRico texto={material.texto} />}
    </div>
  );
}

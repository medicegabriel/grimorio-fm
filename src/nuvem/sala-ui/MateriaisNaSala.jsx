import React, { useState, useSyncExternalStore } from "react";
import { ImageIcon } from "lucide-react";

import { Dialogo } from "../../systems/afty/encontros/telas/pecas-encontro";
import { TIPO_MATERIAL } from "../../systems/afty/encontros/vtt/contrato-cena";
import MaterialAberto from "../../systems/afty/encontros/vtt/telas/MaterialAberto";
import "../../systems/afty/encontros/vtt/telas/vtt.css";

/**
 * A janela do material (VTT, T-45): abre sozinha em quem está no público quando o Mestre mostra, com ou sem área no mapa, e o
 * botão Materiais a traz de volta até o fim do Encontro. Quem sai do público perde a janela, o botão e a imagem na mesma leitura.
 * O `Dialogo` do Encontro prende o foco, fecha no Esc e no Voltar do aparelho e devolve o foco a quem o abriu.
 */

const nomeDo = (m) => m.titulo || (m.tipo === TIPO_MATERIAL.IMAGEM ? "Imagem Sem Título" : "Texto Sem Título");

export default function MateriaisNaSala({ loja }) {
  const sala = loja.contexto.materiais;
  const estado = useSyncExternalStore(sala.ouvir, sala.ler);
  const [aberto, setAberto] = useState(null); // "lista", o id de um material ou null
  const { materiais, chegaram } = estado;

  if (loja.papel === "mestre" || !materiais.length) return null;

  const escolhido = aberto === "lista" || materiais.some((m) => m.id === aberto) ? aberto : null;
  const mostrando = escolhido ?? chegaram[0] ?? null;
  const material = materiais.find((m) => m.id === mostrando) ?? null;
  const fechar = () => {
    if (material) loja.vi(material.id);
    setAberto(null);
  };

  return (
    <>
      {/* Fica montado por baixo do véu da janela: é a ele que o foco volta quando ela fecha. */}
      <div className="afty-ficha ec-raiz vtt-notas-flutuante" style={{ position: "fixed", left: 16, bottom: 72, zIndex: 41, minHeight: 0, background: "none" }}>
        <button type="button" className="afty-botao" aria-haspopup="dialog" onClick={() => setAberto(materiais.length === 1 ? materiais[0].id : "lista")}>
          <ImageIcon aria-hidden="true" />Materiais
        </button>
      </div>
      {mostrando && (
        <Dialogo key={mostrando} titulo={material ? nomeDo(material) : "Materiais"} onFechar={fechar} icone={ImageIcon} largura="40rem">
          {material ? <MaterialAberto material={material} baixar={sala.imagem} /> : (
            <ul className="vtt-notas-lista">
              {materiais.map((m) => (
                <li key={m.id}>
                  <button type="button" className="afty-botao" onClick={() => setAberto(m.id)}>{nomeDo(m)}</button>
                </li>
              ))}
            </ul>
          )}
        </Dialogo>
      )}
    </>
  );
}

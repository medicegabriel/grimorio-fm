/* VTT dos Encontros, o painel da NÉVOA (T-17, 2026-12-14): modo, forma, raio do Pincel, ligar e as ações do piso.
   O gesto é da ferramenta Névoa (./nevoa.js), e os dois conversam pelo estado da câmera (`estadoDaNevoa`). */

import { useEffect, useState, useSyncExternalStore } from "react";
import { AlertTriangle } from "lucide-react";
import { MODO_NEVOA } from "../contrato-cena.js";
import {
  FORMAS_DA_NEVOA, MODOS_DA_NEVOA, RAIOS_DO_PINCEL, estadoDaNevoa, formasDaNevoa, gravarNevoa, passoDeLigarNevoa, passoDeTudo,
} from "./nevoa.js";
import "./ferramentas.css";

const metros = (m) => `${String(m).replace(".", ",")} m`;

/* `valores` são pares na ordem da tela. Num objeto, a chave inteira (3, 6) passaria na frente de 0.75. */
function Grupo({ rotulo, valores, valor, aoEscolher, desligado }) {
  return (
    <div className="vtt-fer-secao" role="group" aria-label={rotulo}>
      <span className="vtt-fer-campo">{rotulo}</span>
      <div className="vtt-fer-grade">
        {valores.map(([id, texto]) => (
          <button key={id} type="button" className="vtt-botao" aria-pressed={valor === id} disabled={desligado}
            onClick={() => aoEscolher(id)}>{texto}</button>
        ))}
      </div>
    </div>
  );
}

export default function PainelDaNevoa({ cena, piso, papel, camera, contexto, formas, cartao = false }) {
  const estado = estadoDaNevoa(camera);
  const dados = useSyncExternalStore(estado.assinar, estado.ler, estado.ler);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    estado.mudar({ painelAberto: true });
    return () => {
      estado.mudar({ painelAberto: false });
      if (!estado.ler().ferramenta) formas([]);
    };
  }, [estado, formas]);

  useEffect(() => {
    formas(formasDaNevoa({ cena, piso, camera, contexto }, dados));
  }, [cena, piso, camera, contexto, dados, formas]);

  if (!cena || !piso || papel !== "mestre") return null;
  const api = { cena, piso, papel, camera, contexto };
  const ligada = piso.nevoa?.ligada === true;

  async function salvar(passo) {
    setSalvando(true);
    try { return await gravarNevoa(api, estado, passo); }
    finally { setSalvando(false); }
  }
  const alvo = { cenaId: cena.id, pisoId: piso.id };

  const tudo = (
    <div className="vtt-fer-grade">
      <button type="button" className="vtt-botao" disabled={salvando}
        onClick={() => void salvar(passoDeTudo({ ...alvo, modo: MODO_NEVOA.REVELAR }))}>Revelar Tudo</button>
      <button type="button" className="vtt-botao" disabled={salvando}
        onClick={() => void salvar(passoDeTudo({ ...alvo, modo: MODO_NEVOA.COBRIR }))}>Cobrir Tudo</button>
    </div>
  );

  return (
    <div className="vtt-fer">
      <label className="vtt-opcao">
        <span className="ec-caixa">
          <input type="checkbox" checked={ligada} disabled={salvando}
            onChange={(e) => void salvar(passoDeLigarNevoa({ ...alvo, ligada: e.target.checked }))} />
        </span>
        Névoa Ligada
      </label>
      <Grupo rotulo="Modo" valores={Object.entries(MODOS_DA_NEVOA)} valor={dados.modo} aoEscolher={(modo) => estado.mudar({ modo, aviso: null })} />
      <Grupo rotulo="Forma" valores={Object.entries(FORMAS_DA_NEVOA)} valor={dados.forma} aoEscolher={(forma) => estado.mudar({ forma, aviso: null })} />
      {dados.forma === "pincel" && (
        <Grupo rotulo="Raio do Pincel" valores={RAIOS_DO_PINCEL.map((r) => [String(r), metros(r)])}
          valor={String(dados.raioM)} aoEscolher={(r) => estado.mudar({ raioM: Number(r) })} />
      )}
      {cartao ? <div className="vtt-fer-secao" role="group" aria-label="Mapa Inteiro"><span className="vtt-fer-campo">Mapa Inteiro</span>{tudo}</div> : tudo}
      {dados.aviso && <div className="vtt-aviso" role="status"><AlertTriangle size={16} aria-hidden="true" />{dados.aviso}</div>}
    </div>
  );
}

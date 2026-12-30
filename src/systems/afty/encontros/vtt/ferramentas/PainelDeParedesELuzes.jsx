import { useEffect, useState, useSyncExternalStore } from "react";
import { AlertTriangle, LampDesk, PanelsTopLeft } from "lucide-react";
import { BLOQUEIO_PADRAO } from "../contrato-cena.js";
import { passoDaLuzAmbiente, passoDeGeometria } from "./edicao-paredes.js";
import { estadoDaGeometria, formasDaGeometria, gravarGeometria, largarDeOutroPiso, selecaoDaGeometria } from "./paredes-e-luzes.js";
import "./ferramentas.css";

const TIPOS = {
  parede: "Parede", janela: "Janela", objeto: "Objeto", objetoAlto: "Objeto Alto",
  terreno: "Terreno", invisivel: "Invisível",
};
const TRACOS = { ...TIPOS, porta: "Porta", portaSecreta: "Porta Secreta" };
const PORTAS = { aberta: "Aberta", fechada: "Fechada", trancada: "Trancada" };
const BLOQUEIOS = { nao: "Livre", sim: "Bloqueado", limitada: "Limitado" };
const AMBIENTE = { plena: "Plena", penumbra: "Penumbra", escuridao: "Escuridão" };
const opcoes = (rotulos) => Object.entries(rotulos).map(([id, rotulo]) => <option key={id} value={id}>{rotulo}</option>);

function Escolha({ rotulo, valores, ...props }) {
  return <label className="vtt-fer-campo">{rotulo}<select {...props}>{opcoes(valores)}</select></label>;
}

function Marca({ rotulo, ...props }) {
  return <label className="vtt-opcao"><span className="ec-caixa"><input type="checkbox" {...props} /></span>{rotulo}</label>;
}

function Numero({ rotulo, ...props }) {
  return <label className="vtt-fer-campo">{rotulo}<input type="number" min="0" step="0.01" required {...props} /></label>;
}

function CamposDaParede({ parede }) {
  const [tipo, setTipo] = useState(parede.tipo);
  const bloqueia = tipo === parede.tipo ? parede.bloqueia : BLOQUEIO_PADRAO[tipo];
  return (
    <>
      <Escolha rotulo="Tipo de Parede" name="tipo" valores={TIPOS} value={tipo} onChange={(e) => setTipo(e.target.value)} />
      <div key={tipo} className="vtt-fer-secao">
        <Escolha rotulo="Visão" name="visao" valores={BLOQUEIOS} defaultValue={bloqueia.visao} />
        <Escolha rotulo="Luz" name="luz" valores={BLOQUEIOS} defaultValue={bloqueia.luz} />
        <Marca rotulo="Bloquear Movimento" name="movimento" defaultChecked={bloqueia.movimento} />
      </div>
    </>
  );
}

function CamposDaPorta({ porta }) {
  return (
    <>
      <Escolha rotulo="Estado da Porta" name="estado" valores={PORTAS} defaultValue={porta.estado} />
      <Marca rotulo="Porta Secreta" name="secreta" defaultChecked={porta.secreta} />
      <Marca rotulo="Porta Solta" name="solta" defaultChecked={porta.solta} />
    </>
  );
}

function CamposDaLuz({ luz }) {
  return (
    <>
      <div className="vtt-fer-grade">
        <Numero rotulo="Raio Claro (m)" name="raioClaroM" defaultValue={luz.raioClaroM} />
        <Numero rotulo="Raio de Penumbra (m)" name="raioPenumbraM" defaultValue={luz.raioPenumbraM} />
        <Numero rotulo="Intensidade" name="intensidade" max="1" defaultValue={luz.intensidade} />
        <label className="vtt-fer-campo">Cor<input type="color" name="cor" defaultValue={luz.cor} /></label>
      </div>
      <Marca rotulo="Luz Ligada" name="ligada" defaultChecked={luz.ligada} />
      <Marca rotulo="Esconder Luz" name="escondida" defaultChecked={luz.escondida} />
      <Marca rotulo="Conceder Visão Compartilhada" name="visaoCompartilhada" defaultChecked={luz.visaoCompartilhada} />
      <Marca rotulo="Bloquear por Paredes" name="bloqueadaPorParede" defaultChecked={luz.bloqueadaPorParede} />
    </>
  );
}

function mudancasDoFormulario(alvo, form) {
  const { grupo, elemento } = alvo;
  const d = new FormData(form);
  const campos = grupo === "portas"
    ? { estado: d.get("estado"), secreta: d.has("secreta"), solta: d.has("solta") }
    : grupo === "luzes"
      ? { raioClaroM: Number(d.get("raioClaroM")), raioPenumbraM: Number(d.get("raioPenumbraM")),
          intensidade: Number(d.get("intensidade")), cor: d.get("cor"), ligada: d.has("ligada"),
          escondida: d.has("escondida"), visaoCompartilhada: d.has("visaoCompartilhada"), bloqueadaPorParede: d.has("bloqueadaPorParede") }
      : { tipo: d.get("tipo") };
  const mudancas = Object.fromEntries(Object.entries(campos).filter(([k, v]) => v !== elemento[k]));
  if (grupo === "paredes") {
    const bloqueia = { movimento: d.has("movimento"), visao: d.get("visao"), luz: d.get("luz") };
    const base = mudancas.tipo ? BLOQUEIO_PADRAO[mudancas.tipo] : elemento.bloqueia;
    const mudaram = Object.fromEntries(Object.entries(bloqueia).filter(([k, v]) => v !== base[k]));
    if (Object.keys(mudaram).length) mudancas.bloqueia = mudaram;
  }
  return mudancas;
}

export default function PainelDeParedesELuzes({ cena, piso, papel, camera, contexto, formas, escolherFerramenta = null, cartao = false }) {
  const estado = estadoDaGeometria(camera);
  const dados = useSyncExternalStore(estado.assinar, estado.ler, estado.ler);
  const [salvando, setSalvando] = useState(false);
  const api = { cena, piso, papel, camera, contexto };
  const alvo = selecaoDaGeometria(api, dados);

  useEffect(() => {
    estado.mudar({ painelAberto: true });
    return () => {
      estado.mudar({ painelAberto: false, vincular: false });
      if (estado.ler().ferramenta) formas([]);
    };
  }, [estado, formas]);

  // Trocar de piso ou de cena larga a escolha. Senão, na volta, um clique num token ainda prenderia a luz de antes.
  useEffect(() => { largarDeOutroPiso(estado, { cena, piso }); }, [estado, cena, piso]);

  useEffect(() => {
    if (dados.ferramenta) formas(formasDaGeometria({ cena, piso, camera, contexto }, dados));
  }, [cena, piso, camera, contexto, dados, formas]);

  if (!cena || papel !== "mestre") return null;

  async function salvar(passo) {
    setSalvando(true);
    try { return await gravarGeometria(api, estado, passo); }
    finally { setSalvando(false); }
  }

  const editar = (campos) => salvar(passoDeGeometria({ ...alvo, campos }));

  function enviar(e) {
    e.preventDefault();
    const mudancas = mudancasDoFormulario(alvo, e.currentTarget);
    if (Object.keys(mudancas).length) void editar(mudancas);
  }

  const ambiente = (
    <Escolha rotulo="Luz Ambiente" valores={AMBIENTE} value={cena.ambiente.luz} disabled={salvando}
      onChange={(e) => void salvar(passoDaLuzAmbiente(cena.id, e.target.value))} />
  );
  const ambienteDepois = cartao && dados.ferramenta === "paredes"; // no cartão das Paredes o Novo Segmento vem antes

  return (
    <div className="vtt-fer">
      {!ambienteDepois && ambiente}
      {piso && !dados.ferramenta && !piso.paredes.length && !piso.portas.length && !piso.luzes.length && (
        <div className="vtt-fer-secao">
          <p className="vtt-fer-vazio" role="status">Nenhuma Parede ou Luz no Piso</p>
          {escolherFerramenta && (
            <div className="vtt-fer-grade">
              <button type="button" className="vtt-botao" onClick={() => escolherFerramenta("paredes")}><PanelsTopLeft size={16} aria-hidden="true" />Paredes</button>
              <button type="button" className="vtt-botao" onClick={() => escolherFerramenta("luzes")}><LampDesk size={16} aria-hidden="true" />Luzes</button>
            </div>
          )}
        </div>
      )}
      {dados.ferramenta === "paredes" && (
        <Escolha rotulo="Novo Segmento" valores={TRACOS} value={dados.tipo}
          onChange={(e) => estado.mudar({ tipo: e.target.value, aviso: null })} />
      )}
      {ambienteDepois && ambiente}
      {dados.ferramenta === "luzes" && piso?.luzes.length > 0 && (
        <label className="vtt-fer-campo">Luz do Piso
          <select value={alvo?.id ?? ""} onChange={(e) => {
            const selecionado = e.target.value ? { cenaId: cena.id, pisoId: piso.id, grupo: "luzes", id: e.target.value } : null;
            estado.mudar({ selecionado, vincular: false, aviso: null });
          }}>
            <option value="">Selecionar Luz</option>
            {piso.luzes.map((l, i) => <option key={l.id} value={l.id}>{`Luz ${i + 1}${l.presaA ? " (No Token)" : ""}`}</option>)}
          </select>
        </label>
      )}
      {alvo && (
        <form key={JSON.stringify([alvo.cenaId, alvo.pisoId, alvo.elemento])} className="vtt-fer-secao" onSubmit={enviar}>
          <fieldset className="vtt-fer-secao" disabled={salvando}>
            {alvo.grupo === "paredes" && <CamposDaParede parede={alvo.elemento} />}
            {alvo.grupo === "portas" && <CamposDaPorta porta={alvo.elemento} />}
            {alvo.grupo === "luzes" && <CamposDaLuz luz={alvo.elemento} />}
            {alvo.grupo === "luzes" && (
              <div className="vtt-fer-grade">
                <button type="button" className="vtt-botao" aria-pressed={dados.vincular}
                  onClick={() => estado.mudar({ vincular: !dados.vincular, aviso: null })}>
                  {dados.vincular ? "Selecionar Token" : "Vincular ao Token"}
                </button>
                {alvo.elemento.presaA && <button type="button" className="vtt-botao" onClick={() => void editar({ presaA: null })}>Soltar do Token</button>}
              </div>
            )}
            <div className="vtt-fer-grade">
              <button type="submit" className="vtt-botao">Salvar Alterações</button>
              <button type="button" className="vtt-botao" onClick={async () => {
                if (await editar(null) && estado.ler().selecionado?.id === alvo.id) estado.mudar({ selecionado: null, vincular: false });
              }}>Excluir</button>
            </div>
          </fieldset>
        </form>
      )}
      {dados.aviso && <div className="vtt-aviso" role="status"><AlertTriangle size={16} aria-hidden="true" />{dados.aviso}</div>}
    </div>
  );
}

/* O corpo do menu da Conta: entrar com Google ou Discord, ver o estado da
   sincronização e sair. Extraído de ContaNuvem.jsx em 2026-11-19, porque o mesmo
   corpo serve ao menu suspenso do computador e à folha de baixo do celular (e, na
   casca da Guilda, ao menu Mais). */

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Cloud, CloudOff, Download, Heart, LogOut, RefreshCw } from "lucide-react";
import { useInstalacao } from "../celular/usar-instalacao";
import { cliente, entrar, sair } from "./nuvem-sync";
import { ROTULO_FASE } from "./conta-rotulos";
import { avisoDoApoio, resumoDoArmazenamento } from "./armazenamento";
import { ativarApoio } from "./apoio-ativar";

/* Sem as chaves da APOIA.se na Vercel o botão não aparece: a variável é ligada junto com elas. */
const APOIO_AUTOMATICO = import.meta.env.VITE_APOIASE_ATIVO === "1";

function IconeGoogle() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}
function IconeDiscord() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path fill="#5865F2" d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2.1c-.7-.3-1.4-.6-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.7zM8.3 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4zm7.4 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4z" />
    </svg>
  );
}

export function IconeEstado({ fase }) {
  if (fase === "erro") return <CloudOff className="w-4 h-4 shrink-0 text-amber-400" />;
  if (fase === "cheia") return <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />;
  if (fase === "enviando" || fase === "sincronizando" || fase === "entrando")
    return <RefreshCw className="w-4 h-4 shrink-0 animate-spin text-slate-300" />;
  return <Cloud className="w-4 h-4 shrink-0 text-emerald-400" />;
}

/* "Instalar o App" sempre à mão (etapa E4): só na Era de Ouro, no navegador, quando o Chrome já entregou o pedido. */
function ItemInstalar({ classe, aoFechar }) {
  const { temPedido, instalado, instalar } = useInstalacao();
  const naGuilda = typeof location !== "undefined" && /^\/eradeouro\/?$/i.test(location.pathname);
  if (!naGuilda || instalado || !temPedido) return null;
  return (
    <button type="button" role="menuitem" className={classe} onClick={() => { aoFechar?.(); instalar(); }}>
      <Download className="w-4 h-4 shrink-0" />
      Instalar o App
    </button>
  );
}

/* O vínculo automático com a APOIA.se. O clique não fecha o menu, para o resultado aparecer. */
function BotaoDoApoio({ temFaixa, grande, aoAtivar }) {
  const [indo, setIndo] = useState(false);
  const [estado, setEstado] = useState(null);
  const aviso = avisoDoApoio(estado);
  const Icone = indo ? RefreshCw : Heart;
  const clicar = async () => {
    setIndo(true);
    setEstado(null);
    const novo = await ativarApoio();
    setEstado(novo);
    setIndo(false);
    if (novo === "ativo") aoAtivar();
  };
  return (
    <div className="border-b border-slate-800 pb-1 mb-1">
      <button type="button" role="menuitem" disabled={indo} onClick={clicar}
        className={`w-full flex items-center gap-2 px-3 text-left text-sm text-slate-200 hover:bg-slate-800 rounded disabled:opacity-60 ${grande ? "min-h-11" : "py-2"}`}>
        <Icone className={`w-4 h-4 shrink-0 ${indo ? "animate-spin" : ""}`} />
        {temFaixa ? "Verificar Apoio" : "Ativar Meu Apoio"}
      </button>
      {aviso && (
        <div role="status" className={`flex items-center gap-1.5 px-3 pb-1 text-xs ${aviso.certo ? "text-emerald-400" : "text-amber-400"}`}>
          {aviso.certo ? <Check className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
          {aviso.texto}
        </div>
      )}
    </div>
  );
}

/* O apoio e o espaço das Salas. Pergunta ao banco quando o menu abre e depois de ativar. Sem resposta, só o botão. */
function EspacoDasSalas({ grande }) {
  const [resposta, setResposta] = useState(null);
  const [volta, setVolta] = useState(0);
  useEffect(() => {
    let vivo = true;
    cliente()
      .then((sb) => sb?.rpc("meu_armazenamento"))
      .then((r) => { if (vivo && r && !r.error) setResposta(r.data); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [volta]);

  const resumo = resumoDoArmazenamento(resposta);
  return (
    <>
      {resumo && <Espaco resumo={resumo} />}
      {APOIO_AUTOMATICO && <BotaoDoApoio temFaixa={!!resumo?.faixa} grande={grande} aoAtivar={() => setVolta((v) => v + 1)} />}
    </>
  );
}

function Espaco({ resumo }) {
  return (
    <div className="px-3 py-2 border-b border-slate-800 mb-1 text-xs text-slate-400">
      {resumo.faixa && (
        <div className="flex justify-between gap-2 mb-1.5">
          <span className="font-semibold text-slate-200">{resumo.faixa}</span>
          <span>{resumo.validade}</span>
        </div>
      )}
      <div>Imagens das Salas</div>
      <div className="text-slate-200">{resumo.uso}</div>
      <div className="h-1 mt-1 rounded-sm bg-slate-800 overflow-hidden">
        <div className={`h-full ${resumo.aviso ? "bg-amber-400" : "bg-purple-500"}`} style={{ width: `${resumo.porcento}%` }} />
      </div>
      {resumo.aviso && (
        <div className="flex items-center gap-1.5 mt-1 text-amber-400">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {resumo.aviso}
        </div>
      )}
    </div>
  );
}

/* `grande`: itens de 44 px, para o dedo (a folha de baixo do celular). */
export default function PainelDaConta({ estado, aoFechar, grande = false }) {
  const { usuario, fase } = estado;
  const item = `w-full flex items-center gap-2 px-3 text-left text-sm text-slate-200 hover:bg-slate-800 rounded ${grande ? "min-h-11" : "py-2"}`;

  if (usuario) {
    return (
      <>
        <div className="px-3 py-2 border-b border-slate-800 mb-1">
          <div className="text-sm font-semibold text-white truncate">{usuario.nome}</div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
            <IconeEstado fase={fase} />
            {ROTULO_FASE[fase] ?? ""}
          </div>
          {fase === "cheia" && <div className="text-xs text-amber-400 mt-1">Parte dos Dados Ficou só neste Aparelho</div>}
        </div>
        <EspacoDasSalas key={usuario.id} grande={grande} />
        <button type="button" role="menuitem" className={item} onClick={() => { aoFechar?.(); sair(); }}>
          <LogOut className="w-4 h-4 shrink-0" />
          Sair
        </button>
        <ItemInstalar classe={item} aoFechar={aoFechar} />
      </>
    );
  }
  return (
    <>
      <button type="button" role="menuitem" className={item} onClick={() => entrar("google")}>
        <IconeGoogle />
        Entrar com Google
      </button>
      <button type="button" role="menuitem" className={item} onClick={() => entrar("discord")}>
        <IconeDiscord />
        Entrar com Discord
      </button>
      <ItemInstalar classe={item} aoFechar={aoFechar} />
      {fase === "erro" && (
        <div className="px-3 py-2 text-xs text-amber-400">Falha ao Entrar</div>
      )}
    </>
  );
}
